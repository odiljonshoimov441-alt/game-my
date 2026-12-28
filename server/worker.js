// Elements Battle - the game's own server (Cloudflare Worker + one Durable Object).
//  1. finds friends by lobby code or UID and carries their messages when two computers cannot reach each other directly
//  2. keeps accounts, so a player can continue on another computer (secret account key, or Google)
import { DurableObject } from 'cloudflare:workers';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
const AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => AB[v % AB.length]).join('');
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
const isUid = (s) => typeof s === 'string' && /^[A-Z0-9]{8}$/.test(s), isKey = (s) => typeof s === 'string' && /^[A-Z0-9]{20}$/.test(s), isRoom = (s) => typeof s === 'string' && /^[A-Z0-9]{6}$/.test(s);
const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('elements:' + s))), (b) => b.toString(16).padStart(2, '0')).join('');
// The creator's code itself is written nowhere: only this fingerprint, from which the code cannot be worked out. 16 random signs.
const CREATOR = 'ed19b356d35a623c284ad1db7be303152616e82a2ff9e857e4dba6f87c54a8e3', CREATOR_NICK = 'shoimovvv';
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
    if (path === '/api/config') { let rules = {}; try { rules = await hub.rules(); } catch (e) { console.error(e); } return json({ game: 'elements', google: env.GOOGLE_ID || '', rules }); }
    if (!path.startsWith('/api/') || req.method !== 'POST') return json({ err: 'yo‘q' }, 404);
    const text = await req.text(); if (text.length > 60000) return json({ err: 'katta' }, 413);
    let d; try { d = JSON.parse(text); } catch { return json({ err: 'xato' }, 400); }
    try {
      if (path === '/api/save') return json(await hub.save(d.uid, d.key, d.profile));
      if (path === '/api/login') return json(await hub.login(d.key));
      if (path === '/api/creator') return json(await hub.creator(d.uid, d.key, d.code, d.nick));
      if (path === '/api/rules') return json(await hub.setRules(d.uid, d.key, d.rules));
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
    this.sql.exec('CREATE TABLE IF NOT EXISTS acc (uid TEXT PRIMARY KEY, profile TEXT, at INTEGER); CREATE TABLE IF NOT EXISTS keys (h TEXT PRIMARY KEY, uid TEXT); CREATE TABLE IF NOT EXISTS goog (sub TEXT PRIMARY KEY, uid TEXT); CREATE TABLE IF NOT EXISTS creators (uid TEXT PRIMARY KEY); CREATE TABLE IF NOT EXISTS maps (id TEXT PRIMARY KEY, uid TEXT, name TEXT, rule TEXT, pub INTEGER, n INTEGER, at INTEGER, data TEXT); CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT);');
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    this.on = new Map(); this.rooms = new Map(); // uid -> socket, lobby code -> uid; rebuilt after a nap
    for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.uid) { this.on.set(a.uid, ws); if (a.room) this.rooms.set(a.room, a.uid); } }
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  // ---- accounts. Only a hash of the key is kept, so the list is useless to a thief.
  async owns(uid, key) { if (!isUid(uid) || !isKey(key)) return false; const r = this.one('SELECT uid FROM keys WHERE h = ?', await hash(key)); return !!r && r.uid === uid; }
  /** the first computer that shows a UID owns it */
  async claim(uid, key) { if (!isUid(uid) || !isKey(key)) return false; const h = await hash(key), r = this.one('SELECT uid FROM keys WHERE h = ?', h); if (r) return r.uid === uid; if (this.one('SELECT uid FROM keys WHERE uid = ?', uid)) return false; this.sql.exec('INSERT INTO keys VALUES (?, ?)', h, uid); return true; }
  async save(uid, key, profile) { if (!(await this.claim(uid, key))) return { err: 'kalit' }; if (!profile || typeof profile !== 'object') return { err: 'xato' }; this.sql.exec('INSERT OR REPLACE INTO acc VALUES (?, ?, ?)', uid, JSON.stringify(profile), Date.now()); return { ok: 1 }; }
  async login(key) { if (!isKey(key)) return { err: 'kalit' }; const r = this.one('SELECT uid FROM keys WHERE h = ?', await hash(key)); if (!r) return { err: 'kalit' }; const a = this.one('SELECT profile FROM acc WHERE uid = ?', r.uid); return { uid: r.uid, key, creator: this.isCreator(r.uid), profile: a ? JSON.parse(a.profile) : null }; }
  // ---- creators: maps for everyone and the rules of the game
  isCreator(uid) { return !!this.one('SELECT uid FROM creators WHERE uid = ?', uid); }
  async allowed(uid, key) { return (await this.owns(uid, key)) && this.isCreator(uid); }
  async creator(uid, key, code, nick) { if (!isUid(uid) || typeof code !== 'string' || code.length > 40 || (await hash(code)) !== CREATOR) return { err: 'kod' }; if (String(nick).toLowerCase() !== CREATOR_NICK) return { err: 'nik' }; if (!(await this.claim(uid, key))) return { err: 'kalit' }; this.sql.exec('INSERT OR IGNORE INTO creators VALUES (?)', uid); return { ok: 1 }; }
  rules() { const r = this.one("SELECT v FROM kv WHERE k = 'rules'"); return r ? JSON.parse(r.v) : {}; }
  async setRules(uid, key, rules) { if (!(await this.allowed(uid, key))) return { err: 'huquq' }; const o = {}; for (const [k, v] of Object.entries(rules && typeof rules === 'object' ? rules : {}).slice(0, 40)) if (/^\w{1,20}$/.test(k) && Number.isFinite(v)) o[k] = v; this.sql.exec("INSERT OR REPLACE INTO kv VALUES ('rules', ?)", JSON.stringify(o)); return { ok: 1, rules: o }; }
  async maps(uid, key) { const me = (await this.owns(uid, key)) ? uid : ''; return { maps: this.sql.exec('SELECT id, uid, name, rule, pub, n, at FROM maps WHERE pub = 1 OR uid = ? ORDER BY at DESC LIMIT 200', me).toArray().map(({ uid: u, ...m }) => ({ ...m, mine: u === me })) }; }
  async map(id, uid, key) { const r = isUid(id) ? this.one('SELECT uid, pub, data FROM maps WHERE id = ?', id) : null; if (!r || (!r.pub && !(r.uid === uid && (await this.owns(uid, key))))) return { err: 'xarita' }; return { map: { ...JSON.parse(r.data), id } }; }
  async mapSave(uid, key, m, pub) {
    if (!(await this.allowed(uid, key))) return { err: 'huquq' }; if (!m || typeof m !== 'object' || !Array.isArray(m.objs)) return { err: 'xato' };
    const was = isUid(m.id) ? this.one('SELECT uid FROM maps WHERE id = ?', m.id) : null; if (was && was.uid !== uid) return { err: 'huquq' }; if (!was && this.one('SELECT COUNT(*) AS n FROM maps').n >= 300) return { err: 'joy' };
    const id = was ? m.id : rnd(8), data = JSON.stringify({ ...m, id }); this.sql.exec('INSERT OR REPLACE INTO maps VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, uid, String(m.name || '').slice(0, 28), String(m.rule || '').slice(0, 8), pub ? 1 : 0, m.objs.length, Date.now(), data); return { ok: 1, id };
  }
  async mapDel(uid, key, id) { if (!(await this.allowed(uid, key)) || !isUid(id)) return { err: 'huquq' }; this.sql.exec('DELETE FROM maps WHERE id = ? AND uid = ?', id, uid); return { ok: 1 }; }
  /** known Google account: its saved player comes back. New one: the player on this computer is tied to it. */
  async google(sub, name, uid, key, profile) {
    const g = this.one('SELECT uid FROM goog WHERE sub = ?', sub);
    if (g) { const k = rnd(20), a = this.one('SELECT profile FROM acc WHERE uid = ?', g.uid); this.sql.exec('INSERT INTO keys VALUES (?, ?)', await hash(k), g.uid); return { uid: g.uid, key: k, name, old: 1, creator: this.isCreator(g.uid), profile: a ? JSON.parse(a.profile) : null }; }
    if (!(await this.claim(uid, key))) return { err: 'kalit' }; let u = uid, k = key, fresh = 0;
    if (this.one('SELECT sub FROM goog WHERE uid = ?', uid)) { u = rnd(8); k = rnd(20); fresh = 1; await this.claim(u, k); } // this player already belongs to someone else's Google
    this.sql.exec('INSERT INTO goog VALUES (?, ?)', sub, u); if (!fresh && profile) await this.save(u, k, profile); return { uid: u, key: k, name, fresh };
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
      const out = JSON.stringify({ t: 'm', from: a.uid, d: d.d }), off = []; for (const u of (Array.isArray(d.to) ? d.to : [d.to]).slice(0, 8)) { const w = this.on.get(u); if (w) { try { w.send(out); } catch { off.push(u); } } else off.push(u); } if (off.length) this.send(ws, { t: 'off', u: off });
    } else if (d.t === 'who') this.send(ws, { t: 'who', on: (Array.isArray(d.u) ? d.u : []).slice(0, 200).filter((u) => this.on.has(u)) });
    else if (d.t === 'room') { if (a.room && this.rooms.get(a.room) === a.uid) this.rooms.delete(a.room); const own = isRoom(d.code) ? this.rooms.get(d.code) : 0, ok = isRoom(d.code) && (!own || own === a.uid || !this.on.has(own)); if (ok) this.rooms.set(d.code, a.uid); ws.serializeAttachment({ uid: a.uid, room: ok ? d.code : '' }); this.send(ws, { t: 'room', code: d.code || '', ok }); }
    else if (d.t === 'find') { const u = this.rooms.get(d.code); this.send(ws, { t: 'found', code: d.code, uid: u && this.on.has(u) ? u : '' }); }
  }
  drop(ws) { const a = ws.deserializeAttachment(); if (!a || !a.uid || this.on.get(a.uid) !== ws) return; this.on.delete(a.uid); if (a.room && this.rooms.get(a.room) === a.uid) this.rooms.delete(a.room); }
  webSocketClose(ws) { this.drop(ws); try { ws.close(); } catch { /* closed */ } }
  webSocketError(ws) { this.drop(ws); }
}
