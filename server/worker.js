// Elements Battle - the game's own server (Cloudflare Worker + one Durable Object).
//  1. finds friends by lobby code or UID and carries their messages when two computers cannot reach each other directly
//     and puts players who want an online match together, by game mode
//  2. keeps accounts, so a player can continue on another computer (secret account key, or Google)
//  3. is the game's database: accounts, every finished match, workspace maps and their drafts, the creator's rules and look.
// The database lives in the Durable Object, not in the files of the site: a new version of the game never touches it. When this file changes:
//  only ADD tables or columns (CREATE TABLE IF NOT EXISTS), never drop or rename them, and never rename the class Hub, the object 'hub' or the project.
import { DurableObject } from 'cloudflare:workers';
import { upRank, season, seasonStart, ACE, CONQ, RV } from '../src/rank.js';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => AB[v % AB.length]).join('');
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
/** the form of a nickname that must be unique */
const LIKE = { а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ё: 'e' }, nickKey = (s) => { const t = String(s ?? '').normalize('NFKC').toLowerCase(), q = t.replace(/[\s‘’ʻʼ´_.\-\u200b-\u200f\u2060\ufeff]/g, '').replace(/[авекмнорстухіё]/g, (c) => LIKE[c]); return (q || t.trim()).slice(0, 24); };
const isUid = (s) => typeof s === 'string' && /^[A-Z0-9]{8}$/.test(s), isKey = (s) => typeof s === 'string' && /^[A-Z0-9]{20}$/.test(s), isRoom = (s) => typeof s === 'string' && /^[A-Z0-9]{6}$/.test(s);
const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('elements:' + s))), (b) => b.toString(16).padStart(2, '0')).join('');
// The creator's code itself is written nowhere: only this fingerprint, from which the code cannot be worked out. 16 random signs.
const CREATOR = 'ed19b356d35a623c284ad1db7be303152616e82a2ff9e857e4dba6f87c54a8e3', CREATOR_NICK = 'shoimovvv';
// The second creator's code: the same tools under the nickname below, but not the copying of all players (owner).
const CREATOR_NICK2 = 'anvar', CREATOR2 = 'ded5131b8212da0fdf6710b9638a80c53c9c01ff91b61592b97d6d3d5fca61df';
const CAPS = { br: 8, big: 8, fast: 8, team: 8, wave: 4, duel: 2, test: 8, testduel: 2 }; // players in one online match; test, testduel: the small test version, which meets only itself
const PARK = 12; // players in one park; when it is full the next one opens
const WAIT = 60000; // how long the first player waits; after that computer fighters take the empty places
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** checks a Google sign-in: signature, sender, receiver and time. Returns { sub, name } or null. */
let certs = null;
async function google(token, env) {
  const [h, p, s] = String(token).split('.'); if (!s || !env.GOOGLE_ID) return null;
  const head = JSON.parse(new TextDecoder().decode(b64(h))), body = JSON.parse(new TextDecoder().decode(b64(p))); if (head.alg !== 'RS256') return null;
  if (!certs || Date.now() - certs.at > 36e5 || !certs.keys.some((k) => k.kid === head.kid)) certs = { at: Date.now(), keys: (await (await fetch(env.GOOGLE_CERTS || 'https://www.googleapis.com/oauth2/v3/certs')).json()).keys };
  const jwk = certs.keys.find((k) => k.kid === head.kid); if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64(s), new TextEncoder().encode(h + '.' + p)))) return null;
  const now = Date.now() / 1000; if (body.aud !== env.GOOGLE_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss) || !(body.exp > now - 60) || !body.sub) return null;
  return { sub: String(body.sub), name: String(body.given_name || body.name || '').slice(0, 24) };
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname; if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const hub = env.HUB.get(env.HUB.idFromName('hub'));
    if (path === '/ws') return req.headers.get('upgrade') === 'websocket' ? hub.fetch(req) : json({ err: 'ws' }, 426);
    if (path === '/api/config') { let c = {}; try { c = await hub.config(); } catch (e) { console.error(e); } return json({ game: 'elements', google: env.GOOGLE_ID || '', rules: {}, look: {}, ...c }); }
    if (path.startsWith('/api/pic/') && req.method === 'GET') { const b = await hub.pic(path.slice(9)); return b ? new Response(b, { headers: { ...CORS, 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } }) : json({ err: 'yo‘q' }, 404); }
    if (!path.startsWith('/api/') || req.method !== 'POST') return json({ err: 'yo‘q' }, 404);
    const text = await req.text(); if (text.length > (path === '/api/import' ? 8e6 : path === '/api/picsave' ? 900000 : 60000)) return json({ err: 'katta' }, 413);
    let d; try { d = JSON.parse(text); } catch { return json({ err: 'xato' }, 400); }
    try {
      if (path === '/api/save') return json(await hub.save(d.uid, d.key, d.profile));
      if (path === '/api/nick') return json(await hub.nick(d.uid, d.key, d.nick));
      if (path === '/api/games') return json(await hub.games(d.uid, d.key, d.before));
      if (path === '/api/top') return json(await hub.top(d.uid, d.key));
      if (path === '/api/export') return json(await hub.takeOut(d.code, d.kind, d.after));
      if (path === '/api/import') return json(await hub.putIn(d.code, d.kind, d.list));
      if (path === '/api/drafts') return json(await hub.drafts(d.uid, d.key, d.have));
      if (path === '/api/draftsave') return json(await hub.draftSave(d.uid, d.key, d.k, d.at, d.data));
      if (path === '/api/login') return json(await hub.login(d.key));
      if (path === '/api/creator') return json(await hub.creator(d.uid, d.key, d.code, d.nick));
      if (path === '/api/rules') return json(await hub.setRules(d.uid, d.key, d.rules));
      if (path === '/api/look') return json(await hub.setLook(d.uid, d.key, d.look));
      if (path === '/api/picsave') return json(await hub.setPic(d.uid, d.key, d.data));
      if (path === '/api/maps') return json(await hub.maps(d.uid, d.key));
      if (path === '/api/map') return json(await hub.map(d.id, d.uid, d.key));
      if (path === '/api/mapsave') return json(await hub.mapSave(d.uid, d.key, d.map, d.pub));
      if (path === '/api/mapdel') return json(await hub.mapDel(d.uid, d.key, d.id));
      if (path === '/api/google') { const g = await google(d.credential, env); return g ? json(await hub.google(g.sub, g.name, d.uid, d.key, d.profile)) : json({ err: 'google' }, 401); }
    } catch (e) { console.error(e); return json({ err: 'server' }, 500); }
    return json({ err: 'yo‘q' }, 404);
  },
};

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS acc (uid TEXT PRIMARY KEY, profile TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS keys (h TEXT PRIMARY KEY, uid TEXT); CREATE TABLE IF NOT EXISTS goog (sub TEXT PRIMARY KEY, uid TEXT); CREATE TABLE IF NOT EXISTS creators (uid TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS maps (id TEXT PRIMARY KEY, uid TEXT, name TEXT, rule TEXT, pub INTEGER, n INTEGER, at INTEGER, data TEXT); CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT); CREATE TABLE IF NOT EXISTS pics (id TEXT PRIMARY KEY, at INTEGER, data BLOB); CREATE TABLE IF NOT EXISTS moved (old TEXT PRIMARY KEY, uid TEXT); CREATE TABLE IF NOT EXISTS ranks (uid TEXT PRIMARY KEY, nick TEXT, rp INTEGER, at INTEGER); CREATE INDEX IF NOT EXISTS ranks_rp ON ranks (rp DESC); CREATE TABLE IF NOT EXISTS nicks (k TEXT PRIMARY KEY, uid TEXT, at INTEGER); CREATE INDEX IF NOT EXISTS nicks_uid ON nicks (uid); CREATE TABLE IF NOT EXISTS games (uid TEXT, at INTEGER, data TEXT, PRIMARY KEY (uid, at)) WITHOUT ROWID; CREATE TABLE IF NOT EXISTS drafts (uid TEXT, k TEXT, at INTEGER, data TEXT, PRIMARY KEY (uid, k)) WITHOUT ROWID;');
    this.sql.exec('CREATE TABLE IF NOT EXISTS park (uid TEXT PRIMARY KEY, nick TEXT, w INTEGER, l INTEGER, at INTEGER); CREATE INDEX IF NOT EXISTS park_w ON park (w DESC)'); this.beat = new Map();
    this.renew();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.on = new Map(); this.rooms = new Map(); // uid -> socket, lobby code -> uid; rebuilt after a nap
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.uid) { this.on.set(a.uid, ws); if (a.room) this.rooms.set(a.room, a.uid); } }
  }
  /** once, for a database from before unique nicknames and the new ranks: the older account keeps a shared nickname, points are counted the new way */
  renew() {
    if (this.one("SELECT v FROM kv WHERE k = 'renew2'")) return; const done = new Set();
    this.sql.exec('SELECT keys.uid AS uid, acc.profile AS profile FROM keys JOIN acc ON acc.uid = keys.uid ORDER BY keys.rowid').toArray().forEach((r) => {
      if (done.has(r.uid)) return; done.add(r.uid); let p; try { p = JSON.parse(r.profile); } catch { return; } const k = nickKey(p.nick); if (k && (k !== nickKey(CREATOR_NICK) || this.isCreator(r.uid))) this.sql.exec('INSERT OR IGNORE INTO nicks VALUES (?, ?, ?)', k, r.uid, Date.now()); this.place(r.uid);
    }); this.sql.exec("INSERT OR REPLACE INTO kv VALUES ('renew2', '1')");
  }
  // ---- nicknames: one player, one name. Capitals, spaces and look-alike letters make no difference.
  nickOf(k) { const r = this.one('SELECT uid FROM nicks WHERE k = ?', k); return r ? r.uid : ''; }
  /** takes a nickname for a player and gives back the old one; false when somebody else has it */
  takeNick(uid, nick) {
    const k = nickKey(nick); if (!k || (k === nickKey(CREATOR_NICK) && !this.isCreator(uid))) return false; const o = this.nickOf(k); if (o && o !== uid) return false;
    if (!o) { this.sql.exec('DELETE FROM nicks WHERE uid = ?', uid); this.sql.exec('INSERT INTO nicks VALUES (?, ?, ?)', k, uid, Date.now()); } return true;
  }
  freeNick(nick) { const b = String(nick).trim().slice(0, 13); for (let i = 0; i < 40; i++) { const n = b + (i < 20 ? 10 + Math.floor(Math.random() * 90) : 100 + Math.floor(Math.random() * 900)); if (!this.nickOf(nickKey(n))) return n; } return ''; }
  async nick(uid, key, nick) { nick = String(nick || '').trim().slice(0, 16); if (nick.length < 2) return { err: 'xato' }; if (!(await this.claim(uid, key))) return { err: 'kalit' }; return this.takeNick(uid, nick) ? { ok: 1 } : { err: 'band', free: this.freeNick(nick) }; }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  // ---- accounts. Only a hash of the key is kept, so the list is useless to a thief.
  async owns(uid, key) { if (!isUid(uid) || !isKey(key)) return false; const r = this.one('SELECT uid FROM keys WHERE h = ?', await hash(key)); return !!r && r.uid === uid; }
  /** the first computer that shows a UID owns it */
  async claim(uid, key) { if (!isUid(uid) || !isKey(key)) return false; const h = await hash(key), r = this.one('SELECT uid FROM keys WHERE h = ?', h); if (r) return r.uid === uid; if (this.one('SELECT uid FROM keys WHERE uid = ?', uid)) return false; this.sql.exec('INSERT INTO keys VALUES (?, ?)', h, uid); return true; }
  async save(uid, key, profile) { if (!(await this.claim(uid, key))) return { err: 'kalit' }; if (!profile || typeof profile !== 'object') return { err: 'xato' }; const { log, ...p } = profile; this.addGames(uid, log);
    const a = this.one('SELECT profile FROM acc WHERE uid = ?', uid), was = a ? JSON.parse(a.profile) : null, o = was ? this.merge(was, p) : upRank(p); let taken = '', free = '';
    if (o.nick && !this.takeNick(uid, o.nick)) { taken = String(o.nick).slice(0, 16); free = this.freeNick(taken); o.nick = was && was.nick && nickKey(was.nick) !== nickKey(taken) && this.takeNick(uid, was.nick) ? was.nick : ''; }
    this.sql.exec('INSERT OR REPLACE INTO acc VALUES (?, ?, ?)', uid, JSON.stringify(o), Date.now()); this.place(uid); return { ok: 1, conq: this.isConq(uid, o.rp) ? 1 : 0, ...(taken ? { taken, free, nick: o.nick } : {}) }; }
  isConq(uid, rp) { return rp >= ACE && this.sql.exec('SELECT uid FROM ranks WHERE at >= ? ORDER BY rp DESC, at LIMIT ?', seasonStart(season()), CONQ).toArray().some((r) => r.uid === uid); }
  /** the list of the best is a small table of its own; it is written only when something in it changed */
  place(uid) { const p = this.profile(uid); if (!p) return; const rp = upRank(p).rp, nick = String(p.nick || '').slice(0, 16), l = this.one('SELECT nick, rp, at FROM ranks WHERE uid = ?', uid); if (l ? l.rp !== rp || l.nick !== nick || l.at < seasonStart(season()) : rp > 0) this.sql.exec('INSERT OR REPLACE INTO ranks VALUES (?, ?, ?, ?)', uid, nick, rp, Date.now()); }
  async top(uid, key) { const from = seasonStart(season()), l = this.sql.exec('SELECT uid, nick, rp FROM ranks WHERE at >= ? ORDER BY rp DESC, at LIMIT 100', from).toArray(), me = (await this.owns(uid, key)) ? this.one('SELECT rp FROM ranks WHERE uid = ? AND at >= ?', uid, from) : null; return { list: l.map((r, i) => ({ nick: r.nick, rp: r.rp, c: r.rp >= ACE && i < CONQ ? 1 : 0, me: me && r.uid === uid ? 1 : 0 })), n: this.one('SELECT COUNT(*) AS n FROM ranks WHERE at >= ?', from).n, my: me ? this.one('SELECT COUNT(*) AS n FROM ranks WHERE at >= ? AND rp > ?', from, me.rp).n + 1 : 0 }; }
  /** two records of one player: names and settings of the later one; what was earned only ever grows, so an old page or an old copy of the game cannot wipe it */
  merge(old, now) {
    // a page opened before the new ranks counts points the old way: once the account is counted the new way, its points are left out
    if (old.rv === RV && now.rv !== RV) now = { ...now, rp: old.rp, rpBest: old.rpBest, rv: RV, sn: old.sn, shield: old.shield, last: old.last }; old = upRank({ ...old }); now = upRank({ ...now });
    const o = (now.at || 0) >= (old.at || 0) ? { ...old, ...now } : { ...now, ...old }, top = (a, b) => Math.max(+a || 0, +b || 0), s = {}; for (const k of Object.keys({ ...old.stats, ...now.stats }).slice(0, 60)) s[k] = top((old.stats || {})[k], (now.stats || {})[k]);
    return { ...o, xp: top(old.xp, now.xp), rpBest: top(old.rpBest, now.rpBest), at: top(old.at, now.at), stats: s, done: [...new Set([...(Array.isArray(old.done) ? old.done : []), ...(Array.isArray(now.done) ? now.done : [])])].slice(0, 200) };
  }
  // ---- finished matches, one row each; the newest 1000 of a player are kept
  addGames(uid, log) {
    if (!Array.isArray(log)) return; let n = 0; const t = Date.now() + 864e5;
    for (const g of log.slice(0, 60)) { if (!g || !Number.isSafeInteger(g.at) || g.at < 1e12 || g.at > t) continue; const o = { m: String(g.m || '').slice(0, 8), n: String(g.n || '').slice(0, 28), w: g.w ? 1 : 0 }; for (const k of ['k', 'b', 'p', 't', 's', 'x', 'v']) o[k] = Math.max(0, Math.min(1e6, Math.round(+g[k]) || 0)); n += this.sql.exec('INSERT OR IGNORE INTO games VALUES (?, ?, ?)', uid, g.at, JSON.stringify(o)).rowsWritten; }
    if (n) this.sql.exec('DELETE FROM games WHERE uid = ? AND at < (SELECT at FROM games WHERE uid = ? ORDER BY at DESC LIMIT 1 OFFSET 999)', uid, uid);
  }
  log(uid, before = 9e15, n = 50) { return this.sql.exec('SELECT at, data FROM games WHERE uid = ? AND at < ? ORDER BY at DESC LIMIT ?', uid, before, n).toArray().map((r) => ({ ...JSON.parse(r.data), at: r.at })); }
  async games(uid, key, before) { if (!(await this.owns(uid, key))) return { err: 'kalit' }; return { list: this.log(uid, Number.isFinite(before) ? before : 9e15), n: this.one('SELECT COUNT(*) AS n FROM games WHERE uid = ?', uid).n }; }
  profile(uid) { const a = this.one('SELECT profile FROM acc WHERE uid = ?', uid), log = this.log(uid); return a ? { ...JSON.parse(a.profile), log } : null; }
  // ---- unfinished maps, seen only by their owner. A deleted one stays as an empty row, so another computer does not bring it back.
  async drafts(uid, key, have) {
    if (!(await this.owns(uid, key))) return { err: 'kalit' }; const h = have && typeof have === 'object' ? have : {}, rows = this.sql.exec('SELECT k, at, data FROM drafts WHERE uid = ?', uid).toArray(), at = new Map(rows.map((r) => [r.k, r.at]));
    return { list: rows.filter((r) => r.at > (+h[r.k] || 0) && (r.data || h[r.k])).map((r) => ({ k: r.k, at: r.at, data: r.data ? JSON.parse(r.data) : null })), want: Object.keys(h).slice(0, 300).filter((k) => +h[k] > (at.get(k) || 0)) };
  }
  async draftSave(uid, key, k, at, data) {
    if (!(await this.claim(uid, key))) return { err: 'kalit' }; if (typeof k !== 'string' || !/^[\w-]{1,40}$/.test(k) || !Number.isSafeInteger(at) || at < 1 || at > Date.now() + 864e5 || (data && (typeof data !== 'object' || !Array.isArray(data.objs)))) return { err: 'xato' };
    const was = this.one('SELECT at FROM drafts WHERE uid = ? AND k = ?', uid, k); if (was && was.at >= at) return { ok: 1 }; if (!was && this.one('SELECT COUNT(*) AS n FROM drafts WHERE uid = ?', uid).n >= 200) return { err: 'joy' };
    this.sql.exec('INSERT OR REPLACE INTO drafts VALUES (?, ?, ?, ?)', uid, k, at, data ? JSON.stringify(data) : null); return { ok: 1 };
  }
  async login(key) { if (!isKey(key)) return { err: 'kalit' }; const r = this.one('SELECT uid FROM keys WHERE h = ?', await hash(key)); if (!r) return { err: 'kalit' }; return { uid: r.uid, key, creator: this.isCreator(r.uid), profile: this.profile(r.uid) }; }
  // ---- creators: maps for everyone and the rules of the game
  isCreator(uid) { return !!this.one('SELECT uid FROM creators WHERE uid = ?', uid); }
  async allowed(uid, key) { return (await this.owns(uid, key)) && this.isCreator(uid); }
  async creator(uid, key, code, nick) { if (!isUid(uid) || typeof code !== 'string' || code.length > 40 ) return { err: 'kod' }; const h = await hash(code), extra = !!CREATOR2 && h === CREATOR2; if (h !== CREATOR && !extra) return { err: 'kod' }; nick = String(nick || '').trim().slice(0, 16); if (nick.toLowerCase() !== (extra ? CREATOR_NICK2 : CREATOR_NICK)) return { err: 'nik' }; if (!(await this.claim(uid, key))) return { err: 'kalit' }; if (extra && this.nickOf(nickKey(nick)) !== uid) { this.sql.exec('DELETE FROM nicks WHERE k = ?', nickKey(nick)); this.takeNick(uid, nick); } /* another player who has the name is asked for a new one at the next save */ this.sql.exec('INSERT OR IGNORE INTO creators VALUES (?)', uid); return { ok: 1 }; }
  rules() { const r = this.one("SELECT v FROM kv WHERE k = 'rules'"); return r ? JSON.parse(r.v) : {}; }
  // ---- the look: words and backgrounds of the entry screen and the menu
  config() { const r = this.one("SELECT v FROM kv WHERE k = 'look'"); return { rules: this.rules(), look: r ? JSON.parse(r.v) : {} }; }
  async setLook(uid, key, l) {
    if (!(await this.allowed(uid, key))) return { err: 'huquq' }; l = l && typeof l === 'object' ? l : {}; const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : ''), h = l.h && typeof l.h === 'object' ? l.h : {}, o = { n: str(l.n, 20), s: str(l.s, 24), b: str(l.b, 40), c: /^[a-z]{1,8}$/.test(l.c) ? l.c : '', t: (Array.isArray(l.t) ? l.t : []).slice(0, 5).map((x) => str(x, 90)), h: {}, p: isUid(l.p) ? l.p : '', m: isUid(l.m) ? l.m : '', v: isUid(l.v) ? l.v : '' };
    for (const e of ['fire', 'water', 'earth', 'air']) o.h[e] = str(h[e], 12); this.sql.exec("INSERT OR REPLACE INTO kv VALUES ('look', ?)", JSON.stringify(o)); this.sql.exec('DELETE FROM pics WHERE id NOT IN (?, ?, ?)', o.p, o.m, o.v); return { ok: 1, look: o };
  }
  async setPic(uid, key, data) {
    if (!(await this.allowed(uid, key))) return { err: 'huquq' }; let b; try { b = b64(String(data)); } catch { return { err: 'rasm' }; } if (b.length < 100 || b.length > 6e5 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return { err: 'rasm' };
    if (this.one('SELECT COUNT(*) AS n FROM pics').n >= 12) return { err: 'joy' }; const id = rnd(8); this.sql.exec('INSERT INTO pics VALUES (?, ?, ?)', id, Date.now(), b.buffer); return { ok: 1, id };
  }
  pic(id) { const r = isUid(id) ? this.one('SELECT data FROM pics WHERE id = ?', id) : null; return r ? r.data : null; }
  async setRules(uid, key, rules) { if (!(await this.allowed(uid, key))) return { err: 'huquq' }; const o = {}; for (const [k, v] of Object.entries(rules && typeof rules === 'object' ? rules : {}).slice(0, 40)) if (/^\w{1,20}$/.test(k) && Number.isFinite(v)) o[k] = v; this.sql.exec("INSERT OR REPLACE INTO kv VALUES ('rules', ?)", JSON.stringify(o)); return { ok: 1, rules: o }; }
  async maps(uid, key) { const me = (await this.owns(uid, key)) ? uid : ''; return { maps: this.sql.exec('SELECT id, uid, name, rule, pub, n, at, uid IN (SELECT uid FROM creators) AS top FROM maps WHERE pub = 1 OR uid = ? ORDER BY uid = ? DESC, top DESC, at DESC LIMIT 200', me, me).toArray().map(({ uid: u, ...m }) => ({ ...m, mine: u === me })) }; }
  async map(id, uid, key) { const r = isUid(id) ? this.one('SELECT uid, pub, data FROM maps WHERE id = ?', id) : null; if (!r || (!r.pub && !(r.uid === uid && (await this.owns(uid, key))))) return { err: 'xarita' }; return { map: { ...JSON.parse(r.data), id } }; }
  async mapSave(uid, key, m, pub) {
    if (!(await this.claim(uid, key))) return { err: 'kalit' }; if (!m || typeof m !== 'object' || !Array.isArray(m.objs)) return { err: 'xato' };
    const was = isUid(m.id) ? this.one('SELECT uid FROM maps WHERE id = ?', m.id) : null; if (was && was.uid !== uid) return { err: 'huquq' }; if (!was) { if (!this.isCreator(uid) && this.one('SELECT COUNT(*) AS n FROM maps WHERE uid = ?', uid).n >= 10) return { err: 'ko‘p' }; if (this.one('SELECT COUNT(*) AS n FROM maps').n >= 3000) return { err: 'joy' }; }
    const id = was ? m.id : rnd(8), data = JSON.stringify({ ...m, id }); this.sql.exec('INSERT OR REPLACE INTO maps VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, uid, String(m.name || '').slice(0, 28), String(m.rule || '').slice(0, 8), pub ? 1 : 0, m.objs.length, Date.now(), data); return { ok: 1, id };
  }
  /** a player deletes their own map; the creator may delete anyone's */
  async mapDel(uid, key, id) { if (!isUid(id) || !(await this.owns(uid, key))) return { err: 'huquq' }; const r = this.one('SELECT uid FROM maps WHERE id = ?', id); if (r && r.uid !== uid && !this.isCreator(uid)) return { err: 'huquq' }; this.sql.exec('DELETE FROM maps WHERE id = ?', id); return { ok: 1 }; }
  /** known Google account: its saved player comes back. New one: the player on this computer is tied to it. */
  async google(sub, name, uid, key, profile) {
    const g = this.one('SELECT uid FROM goog WHERE sub = ?', sub);
    if (g) { const k = rnd(20); this.sql.exec('INSERT INTO keys VALUES (?, ?)', await hash(k), g.uid); return { uid: g.uid, key: k, name, old: 1, creator: this.isCreator(g.uid), profile: this.profile(g.uid) }; }
    if (!(await this.claim(uid, key))) return { err: 'kalit' }; let u = uid, k = key, fresh = 0;
    if (this.one('SELECT sub FROM goog WHERE uid = ?', uid)) { u = rnd(8); k = rnd(20); fresh = 1; await this.claim(u, k); } // this player already belongs to someone else's Google
    this.sql.exec('INSERT INTO goog VALUES (?, ?)', sub, u); if (!fresh && profile) await this.save(u, k, profile); return { uid: u, key: k, name, fresh };
  }
  // ---- moving house: the owner of the game copies the players of an old address into a new one. Both ends ask for the creator's code.
  // Nothing is deleted at the old address, and doing it twice changes nothing: records are merged, rows that exist stay.
  async owner(code) { return typeof code === 'string' && code.length <= 40 && (await hash(code)) === CREATOR; }
  async takeOut(code, kind, after) {
    if (!(await this.owner(code))) return { err: 'kod' }; after = String(after || ''); const all = (q, ...a) => this.sql.exec(q, ...a).toArray();
    if (kind === 'acc') {
      const l = all('SELECT uid FROM (SELECT uid FROM keys UNION SELECT uid FROM acc) WHERE uid > ? ORDER BY uid LIMIT 10', after).map((r) => r.uid);
      return { list: l.map((uid) => { const a = this.one('SELECT profile FROM acc WHERE uid = ?', uid); return { uid, profile: a ? JSON.parse(a.profile) : null, keys: all('SELECT h FROM keys WHERE uid = ?', uid).map((r) => r.h), goog: all('SELECT sub FROM goog WHERE uid = ?', uid).map((r) => r.sub), creator: this.isCreator(uid), games: all('SELECT at, data FROM games WHERE uid = ?', uid) }; }), next: l.length === 10 ? l[9] : '' };
    }
    if (kind !== 'maps' && kind !== 'drafts') return { err: 'xato' };
    const id = kind === 'maps' ? 'id' : "uid || ' ' || k", out = []; let next = after, size = 0;
    for (;;) { const r = this.one(`SELECT *, ${id} AS pos FROM ${kind} WHERE ${id} > ? ORDER BY ${id} LIMIT 1`, next); if (!r) return { list: out, next: '' }; const { pos, ...row } = r; size += (row.data || '').length + 200; if (out.length && size > 3e6) return { list: out, next }; out.push(row); next = pos; if (out.length >= 50) return { list: out, next }; }
  }
  async putIn(code, kind, list) {
    if (!(await this.owner(code))) return { err: 'kod' }; if (!Array.isArray(list) || list.length > 50) return { err: 'xato' }; let n = 0; const to = (uid) => (this.one('SELECT uid FROM moved WHERE old = ?', uid) || { uid }).uid, num = (v) => (Number.isSafeInteger(v) ? v : 0);
    for (const q of list) {
      if (!q || !isUid(q.uid)) continue;
      if (kind === 'acc') {
        const keys = (Array.isArray(q.keys) ? q.keys : []).filter((h) => /^[0-9a-f]{64}$/.test(h)), subs = (Array.isArray(q.goog) ? q.goog : []).map(String); let uid = to(q.uid);
        for (const s of subs) { const g = this.one('SELECT uid FROM goog WHERE sub = ?', s); if (g) { uid = g.uid; break; } } // the same Google already plays here: both records become one
        const same = keys.some((h) => (this.one('SELECT uid FROM keys WHERE h = ?', h) || {}).uid === uid); if (uid === q.uid && !same && this.one('SELECT uid FROM keys WHERE uid = ?', uid)) continue; // this UID belongs to somebody else here
        if (uid !== q.uid) this.sql.exec('INSERT OR REPLACE INTO moved VALUES (?, ?)', q.uid, uid);
        for (const h of keys) this.sql.exec('INSERT OR IGNORE INTO keys VALUES (?, ?)', h, uid); for (const s of subs) this.sql.exec('INSERT OR IGNORE INTO goog VALUES (?, ?)', s, uid); if (q.creator === true) this.sql.exec('INSERT OR IGNORE INTO creators VALUES (?)', uid);
        if (q.profile && typeof q.profile === 'object') { const a = this.one('SELECT profile FROM acc WHERE uid = ?', uid), v = JSON.stringify(a ? this.merge(JSON.parse(a.profile), q.profile) : q.profile); if (!a || a.profile !== v) this.sql.exec('INSERT OR REPLACE INTO acc VALUES (?, ?, ?)', uid, v, Date.now()); this.place(uid); }
        for (const g of (Array.isArray(q.games) ? q.games : []).slice(0, 1000)) if (g && num(g.at) && typeof g.data === 'string') this.sql.exec('INSERT OR IGNORE INTO games VALUES (?, ?, ?)', uid, g.at, g.data);
      } else if (kind === 'maps') { if (!isUid(q.id) || typeof q.data !== 'string') continue; const was = this.one('SELECT at FROM maps WHERE id = ?', q.id); if (was && was.at >= num(q.at)) continue; this.sql.exec('INSERT OR REPLACE INTO maps VALUES (?, ?, ?, ?, ?, ?, ?, ?)', q.id, to(q.uid), String(q.name || ''), String(q.rule || ''), q.pub ? 1 : 0, num(q.n), num(q.at), q.data); }
      else if (kind === 'drafts') { const uid = to(q.uid), was = this.one('SELECT at FROM drafts WHERE uid = ? AND k = ?', uid, String(q.k)); if (was && was.at >= num(q.at)) continue; this.sql.exec('INSERT OR REPLACE INTO drafts VALUES (?, ?, ?, ?)', uid, String(q.k), num(q.at), typeof q.data === 'string' ? q.data : null); }
      else return { err: 'xato' };
      n++;
    }
    return { ok: 1, n };
  }
  // ---- live messages
  fetch() { const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); return new Response(null, { status: 101, webSocket: a }); }
  send(ws, o) { try { ws.send(JSON.stringify(o)); } catch { /* gone */ } }
  async webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > 65536) return; let d; try { d = JSON.parse(text); } catch { return; } const a = ws.deserializeAttachment() || {};
    if (d.t === 'in') {
      if (!(await this.claim(d.uid, d.key))) { this.send(ws, { t: 'no' }); return ws.close(4003, 'key'); }
      const old = this.on.get(d.uid); if (old && old !== ws) { this.send(old, { t: 'dup' }); this.drop(old); try { old.close(4001, 'dup'); } catch { /* gone */ } }
      ws.serializeAttachment({ uid: d.uid }); this.on.set(d.uid, ws); return this.send(ws, { t: 'ok' });
    }
    if (!a.uid || this.on.get(a.uid) !== ws) return;
    if (d.t === 'm') { // to one friend, or to the whole party at once
      const out = JSON.stringify({ t: 'm', from: a.uid, d: d.d }), off = []; for (const u of (Array.isArray(d.to) ? d.to : [d.to]).slice(0, 16)) { const w = this.on.get(u); if (w) { try { w.send(out); } catch { off.push(u); } } else off.push(u); } if (off.length) this.send(ws, { t: 'off', u: off });
    } else if (d.t === 'who') this.send(ws, { t: 'who', on: (Array.isArray(d.u) ? d.u : []).slice(0, 200).filter((u) => this.on.has(u)) });
    else if (d.t === 'room') { if (a.room && this.rooms.get(a.room) === a.uid) this.rooms.delete(a.room); const own = isRoom(d.code) ? this.rooms.get(d.code) : 0, ok = isRoom(d.code) && (!own || own === a.uid || !this.on.has(own)); if (ok) this.rooms.set(d.code, a.uid); ws.serializeAttachment({ ...a, room: ok ? d.code : '' }); this.send(ws, { t: 'room', code: d.code || '', ok }); }
    else if (d.t === 'q' || d.t === 'uq') this.queue(ws, a, d);
    else if (d.t === 'pk') this.parkIn(ws, a, d);
    else if (d.t === 'pkx') this.parkOut(ws);
    else if (d.t === 'pkl') this.parkLoss(a, d);
    else if (d.t === 'find') { const u = this.rooms.get(d.code); this.send(ws, { t: 'found', code: d.code, uid: u && this.on.has(u) ? u : '' }); }
  }
  // ---- online match: everybody who waits for the same mode. The place in the queue is kept on the socket, so a nap of the server loses nothing.
  waiting() { const l = []; for (const [uid, ws] of this.on) { const a = ws.deserializeAttachment(); if (a && a.q) l.push({ uid, ws, a, ...a.q }); } return l.sort((x, y) => x.at - y.at); }
  queue(ws, a, d) {
    if (d.t === 'uq') { if (a.q) ws.serializeAttachment({ ...a, q: null }); return; }
    const mode = String(d.mode), cap = CAPS[mode.replace(/_u$/, '')]; /* _u: unranked, waits apart from ranked */ if (!cap) return; const c = d.c && typeof d.c === 'object' ? d.c : {}, card = { nick: String(c.nick || '').slice(0, 24), el: String(c.el || '').slice(0, 8), lvl: c.lvl | 0 };
    if (!a.q || a.q.mode !== mode) ws.serializeAttachment({ ...a, q: { mode, at: Date.now(), card } });
    if (d.now) { const b = ws.deserializeAttachment(); ws.serializeAttachment({ ...b, q: { ...b.q, now: 1 } }); }
    const all = this.waiting(), l = all.filter((q) => q.mode === mode).slice(0, cap);
    const left = l.length ? WAIT - (Date.now() - l[0].at) : WAIT;
    if (l.length >= cap || left <= 0 || l.some((q) => q.now)) { // full, a minute has passed, or somebody does not want to wait
      if (l.length < 2) { ws.serializeAttachment({ ...a, q: null }); return this.send(ws, { t: 'solo', mode }); }
      const m = { t: 'mt', id: rnd(8), mode, lead: l[0].uid, m: l.map((q) => ({ pid: q.uid, ...q.card })) }; for (const q of l) { q.ws.serializeAttachment({ ...q.a, q: null }); this.send(q.ws, m); } return;
    }
    const n = {}; for (const q of all) if (q.mode.startsWith('test') === mode.startsWith('test')) n[q.mode] = (n[q.mode] || 0) + 1; this.send(ws, { t: 'q', mode, n: l.length, cap, left, all: n, on: this.on.size });
  }
  // ---- the park: one open place, or several when many people come. Who is where is kept on the sockets, so a nap of the server loses nothing.
  parkOf(id) { const l = []; for (const [uid, ws] of this.on) { const a = ws.deserializeAttachment(); if (a && a.pk && (!id || a.pk.id === id)) l.push({ uid, ws, ...a.pk }); } return l.sort((x, y) => x.at - y.at); }
  parkTell(id) { const l = this.parkOf(id); if (!l.length) return; const m = { t: 'pk', id, lead: l[0].uid, m: l.map((q) => ({ pid: q.uid, s: q.s, ...q.card })) }; for (const q of l) this.send(q.ws, m); }
  parkIn(ws, a, d) {
    const c = d.c && typeof d.c === 'object' ? d.c : {}, card = { nick: String(c.nick || '').slice(0, 24), el: String(c.el || '').slice(0, 8), lvl: c.lvl | 0 }, rooms = new Map(), f = new Set(Array.isArray(d.f) ? d.f.slice(0, 60) : []);
    if (a.pk) { this.parkOut(ws); a = ws.deserializeAttachment(); } for (const q of this.parkOf()) { if (!rooms.has(q.id)) rooms.set(q.id, []); rooms.get(q.id).push(q); }
    const free = [...rooms].filter(([, l]) => l.length < PARK), rank = ([id, l]) => (id === d.id ? 1e6 : 0) + l.filter((q) => f.has(q.uid)).length * 100 + l.length; free.sort((x, y) => rank(y) - rank(x));
    const [id, l] = free[0] || [rnd(8), []], used = new Set(l.map((q) => q.s)); let s = 0; while (used.has(s)) s++; ws.serializeAttachment({ ...a, q: null, pk: { id, s, at: Date.now(), card } }); this.parkTell(id); this.parkTop([{ uid: a.uid, ws }]);
  }
  parkOut(ws) { const a = ws.deserializeAttachment(); if (!a || !a.pk) return; const id = a.pk.id; ws.serializeAttachment({ ...a, pk: null }); this.parkTell(id); }
  parkTop(to) { const l = this.sql.exec('SELECT uid, nick, w FROM park WHERE w > 0 ORDER BY w DESC, at LIMIT 10').toArray(); for (const q of to) { const m = this.one('SELECT w FROM park WHERE uid = ?', q.uid); this.send(q.ws, { t: 'pkt', list: l.map((r) => [r.nick, r.w, r.uid === q.uid ? 1 : 0]), my: m ? m.w : 0 }); } }
  /** the beaten player reports who won; both have to be in the same park, and the same two cannot do it endlessly */
  parkLoss(a, d) {
    if (!a.pk || !isUid(d.by) || d.by === a.uid) return; const w = this.on.get(d.by), b = w && w.deserializeAttachment(); if (!b || !b.pk || b.pk.id !== a.pk.id) return; const now = Date.now(), pair = [a.uid, d.by].join(), last = this.beat.get(a.uid) || 0, p = this.beat.get(pair) || { n: 0, at: now }; if (now - last < 3000) return; if (now - p.at > 36e5) { p.n = 0; p.at = now; } if (++p.n > 40) return; if (this.beat.size > 5000) this.beat.clear(); this.beat.set(a.uid, now); this.beat.set(pair, p);
    const add = (uid, card, win) => { const nick = this.nickOf(nickKey(card.nick)) === uid || !this.nickOf(nickKey(card.nick)) ? card.nick.slice(0, 16) || 'Jangchi' : 'Jangchi'; this.sql.exec('INSERT INTO park VALUES (?, ?, ?, ?, ?) ON CONFLICT (uid) DO UPDATE SET nick = excluded.nick, w = w + excluded.w, l = l + excluded.l, at = excluded.at', uid, nick, win ? 1 : 0, win ? 0 : 1, now); };
    add(d.by, b.pk.card, true); add(a.uid, a.pk.card, false); this.parkTop(this.parkOf(a.pk.id));
  }
  drop(ws) { const a = ws.deserializeAttachment(); if (!a || !a.uid || this.on.get(a.uid) !== ws) return; this.on.delete(a.uid); if (a.pk) { try { ws.serializeAttachment({ ...a, pk: null }); } catch { /* closed */ } this.parkTell(a.pk.id); } if (a.room && this.rooms.get(a.room) === a.uid) this.rooms.delete(a.room); }
  webSocketClose(ws) { this.drop(ws); try { ws.close(); } catch { /* closed */ } }
  webSocketError(ws) { this.drop(ws); }
}
