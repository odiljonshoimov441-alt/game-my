// Elements: Battle - the game server: where it is, and the player's saved account.
import { P, pack, adopt, forget, onSave, save, cleanKey, cleanName } from './profile.js';
import { useRules, cleanRules, cleanMap, drafts, keepDraft, dropDraft, draftTimes, onDraft } from './maps.js';
import { params } from './engine.js';
/** base: address of the server, '' while unknown. google: client id for Google sign-in. */
export const A = { base: '', google: '', known: false, rules: {}, look: {}, site: String(window.SERVER || '').replace(/\/+$/, '') };
const places = [params.get('server'), /^https?:$/.test(location.protocol) ? location.origin : '', A.site].filter(Boolean).map((s) => s.replace(/\/+$/, ''));
let looking = null;
/** asks each possible address once; without a server the game still works, computer to computer */
export function find() {
  if (A.base) return Promise.resolve(A.base); if (looking) return looking;
  looking = (async () => { for (const b of places) { try { const r = await fetch(b + '/api/config', { signal: AbortSignal.timeout(8000) }), d = r.ok ? await r.json() : null; if (d && d.game === 'elements') { A.base = b; A.google = d.google || ''; A.rules = cleanRules(d.rules); A.look = d.look || {}; window.applyLook(A.look, b); if (!A.busy || !A.busy()) useRules(A.rules); break; } } catch { /* the next one */ } } A.known = true; looking = null; return A.base; })(); return looking;
}
async function api(path, body) { if (!(await find())) return { err: 'yo‘q' }; try { const r = await fetch(A.base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) }); return await r.json(); } catch { return { err: 'aloqa' }; } }
let t = 0, dirty = false;
/** sends the player's record to the server, a little after the last change */
export async function push() { clearTimeout(t); dirty = false; if (params.get('net') === '0') return; const uid = P.code, r = await api('/api/save', { uid, key: P.key, profile: pack() }); if (r.err && r.err !== 'kalit') dirty = true; if (r.ok && uid === P.code) heardSave(r); }
/** what the server says back: whether this player is a Conqueror, and that a nickname already belongs to somebody else */
let nickLost = () => {}; export const onNickLost = (f) => { nickLost = f; };
function heardSave(r) { if (P.conq !== !!r.conq) { P.conq = !!r.conq; save(true); } if (r.taken && r.taken === P.nick && !P.creator) { P.nick = cleanName(r.nick); save(true); nickLost(r.taken, cleanName(r.free)); } }
/** asks for a nickname; { ok } or { err, free }. Without a server the name is taken for now and checked at the next save */
export async function askNick(nick) { if (P.creator && nick.toLowerCase() === CREATOR_NICK) return { ok: 1 }; const r = await api('/api/nick', { uid: P.code, key: P.key, nick }); return r.err === 'band' ? { err: 'Bunday nik mavjud', free: cleanName(r.free) } : { ok: 1 }; }
onSave(() => { dirty = true; clearTimeout(t); t = setTimeout(push, 2500); });
setInterval(() => { if (dirty && A.base) push(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.hidden && dirty && A.base) push(); });
/** unfinished maps: takes what is newer in the account, gives what is newer here */
let td = 0, syncing = null;
export function syncDrafts() { if (params.get('net') === '0') return Promise.resolve(''); return syncing || (syncing = (async () => { const have = draftTimes(), uid = P.code, r = await api('/api/drafts', { uid, key: P.key, have }); if (r.err || uid !== P.code) return r.err || '';
  for (const q of r.list) { const m = q.data && cleanMap(q.data); if (m) keepDraft({ ...m, key: q.k, pub: !!q.data.pub, at: q.at }, true); else if (!q.data) dropDraft(q.k, true); }
  const l = drafts(); let err = ''; for (const k of r.want) { const d = l.find((q) => q.key === k), { own, key: _, at, ...data } = d || {}; if (uid !== P.code) break; const a = await api('/api/draftsave', { uid, key: P.key, k, at: d ? at : have[k], data: d ? data : null }); err = a.err || err; } return err; })().finally(() => { syncing = null; })); }
onDraft(() => { clearTimeout(td); td = setTimeout(syncDrafts, 6000); });
export const listTop = () => ask('/api/top', {});
export const listGames = (before) => ask('/api/games', { before });
/** at start: news from the player's other computer */
export async function pull() { if (params.get('net') === '0') return; const r = await api('/api/login', { key: P.key }); if (r.uid) { const s = JSON.stringify(P); if (r.profile) adopt(r.uid, P.key, r.profile); if (r.creator && !P.creator) { P.creator = true; save(true); } else if (!r.creator && P.creator) { if (P.ccode) enlist(P.ccode, P.nick); else { P.creator = false; save(true); } } syncDrafts(); const L = new Set(((r.profile || {}).log || []).map((g) => g.at)), last = Math.min(...L); if (!r.profile || (r.profile.at || 0) < P.at || P.log.some((g) => !L.has(g.at) && (L.size < 50 || g.at > last))) push(); return JSON.stringify(P) !== s; } if (r.err === 'kalit') { await push(); syncDrafts(); if (P.creator && P.ccode) enlist(P.ccode, P.nick); } }
const WHY = { kalit: 'Bunday hisob topilmadi. Kalitni tekshiring', google: 'Google bu kirishni tasdiqlamadi', aloqa: 'Serverga ulanib bo‘lmadi. Internetni tekshiring', 'yo‘q': 'O‘yin serveri hozir topilmadi', kod: 'Yaratuvchi kodi noto‘g‘ri', nik: 'Bu kod boshqa nikka tegishli', huquq: 'Bu ish faqat yaratuvchi uchun', xarita: 'Xarita topilmadi yoki yopilgan', rasm: 'Bu rasmni saqlab bo‘lmadi. Boshqa rasm tanlang', joy: 'Serverda joy qolmadi', 'ko‘p': 'Bitta o‘yinchi 10 tagacha xarita saqlay oladi. Avval eskisini o‘chiring' };
const why = (e) => WHY[e] || 'Serverda xato, birozdan keyin urinib ko‘ring';
export async function login(text) { const key = cleanKey(text); if (key.length !== 20) return 'Hisob kaliti 20 ta belgidan iborat'; const r = await api('/api/login', { key }); if (!r.uid) return why(r.err); adopt(r.uid, key, r.profile); P.creator = !!r.creator; save(true); return ''; }
/** returns { err } or { old }: old means a saved player came back */
export async function google(credential) { const r = await api('/api/google', { credential, uid: P.code, key: P.key, profile: pack() }); if (!r.uid) return { err: why(r.err) }; adopt(r.uid, r.key, r.profile, r.name); if (r.old) { P.creator = !!r.creator; save(true); } push(); return { old: !!r.old }; }
/** leaves this account; it is stored on the server first, so the key can always bring it back */
export async function leave() { await syncDrafts(); const r = await api('/api/save', { uid: P.code, key: P.key, profile: pack() }); if (r.err) return why(r.err); clearTimeout(t); dirty = false; forget(); return ''; }
// ------------------------------------------------ the old address of the game
export const HOME = 'https://uzzheroesbattle.uzzheroes-battle.workers.dev', OLD = params.get('old') || 'https://game-my.uzzheroes-battle.workers.dev';
const far = async (base, path, body) => { try { const r = await fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); return await r.json(); } catch { return { err: 'aloqa' }; } };
export const atOld = () => location.origin === OLD;
/** leaves for the new address; the account key travels behind #, which browsers never send to a server */
export async function moveOut() { await syncDrafts(); await push(); if (dirty) return WHY.aloqa; location.href = HOME + '/' + location.search + '#hisob=' + P.key; return ''; }
export const movingKey = () => { const m = /^#hisob=([A-Z0-9]{20})$/.exec(location.hash); if (m) history.replaceState(null, '', location.pathname + location.search); return m && m[1] !== P.key ? m[1] : ''; };
/** the player's account from the old address: record, matches and unfinished maps */
export async function moveIn(key) {
  const here = await api('/api/login', { key }); if (here.uid) { adopt(here.uid, key, here.profile); P.creator = !!here.creator; }
  const r = await far(OLD, '/api/login', { key }); if (!r.uid) { if (here.uid) { save(true); return ''; } return why(r.err); } if (!here.uid) adopt(r.uid, key, r.profile); save(); await push();
  if (r.uid === P.code) { const d = await far(OLD, '/api/drafts', { uid: r.uid, key, have: draftTimes() }); for (const q of d.list || []) { const m = q.data && cleanMap(q.data); if (m) keepDraft({ ...m, key: q.k, pub: !!q.data.pub, at: q.at }, true); } await syncDrafts(); } return '';
}
/** the creator copies everything from the old address; say(text) tells how far it is */
export async function moveAll(text, say) {
  const code = cleanCreator(text || P.ccode); if (!(await isCreatorCode(code))) return WHY.kod; if (!(await find())) return WHY['yo‘q']; if (A.base === OLD) return 'Bu tugma yangi manzilda bosiladi'; const got = {};
  for (const [kind, name] of [['acc', 'hisob'], ['maps', 'xarita'], ['drafts', 'qoralama']]) { let after = ''; got[kind] = 0; do { const r = await far(OLD, '/api/export', { code, kind, after }); if (r.err) return r.err === 'yo‘q' ? 'Eski manzilda hali o‘yinning yangi versiyasi yo‘q. Avval push qiling' : why(r.err); if (r.list.length) { const w = await far(A.base, '/api/import', { code, kind, list: r.list }); if (w.err) return why(w.err); got[kind] += w.n; } after = r.next; say(`${got[kind]} ta ${name} ko‘chirildi…`); } while (after); }
  say(`Tayyor: ${got.acc} ta hisob, ${got.maps} ta xarita, ${got.drafts} ta qoralama ko‘chdi`); return '';
}
export const showKey = (k) => k.replace(/(.{4})(?=.)/g, '$1-');

// ------------------------------------------------ creators
export const CREATOR_NICK = 'shoimovvv'; const CREATOR = 'ed19b356d35a623c284ad1db7be303152616e82a2ff9e857e4dba6f87c54a8e3', CREATOR2 = 'ded5131b8212da0fdf6710b9638a80c53c9c01ff91b61592b97d6d3d5fca61df'; // each code belongs to one nickname
export const CREATOR_NICK2 = 'anvar';
export const cleanCreator = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** does this text look like the creator's code? Only its fingerprint is known here. */
export const isCreatorCode = async (text) => (await codeKind(text)) > 0;
/** 1: the owner's code, 2: the second creator's code, 0: neither */
export async function codeKind(text) { const c = cleanCreator(text); if (c.length !== 16 || !window.crypto || !crypto.subtle) return 0; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('elements:' + c)), h = Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join(''); return h === CREATOR ? 1 : h === CREATOR2 ? 2 : 0; }
/** tells the server that this player is the creator; without a server the tools still work on this computer */
export async function enlist(code, nick) { const c = cleanCreator(code), kind = await codeKind(c), was = P.creator; if (!kind) return WHY.kod; if (nick.toLowerCase() !== (kind === 1 ? CREATOR_NICK : CREATOR_NICK2)) return WHY.nik; P.creator = true; P.ccode = c; save(); if (await find()) { const r = await api('/api/creator', { uid: P.code, key: P.key, code: c, nick }); if (r.err && r.err !== 'aloqa') { if (kind === 2) { P.creator = was; save(); } return why(r.err); } } return ''; }
const mineToo = (o) => ({ uid: P.code, key: P.key, ...o }), ask = async (path, o) => { const r = await api(path, mineToo(o)); return r.err ? { err: why(r.err) } : r; };
export const listMaps = async () => { const [r] = await Promise.all([ask('/api/maps', {}), syncDrafts()]); return r; }, getMap = (id) => ask('/api/map', { id }), saveMap = (map, pub) => ask('/api/mapsave', { map, pub }), delMap = (id) => ask('/api/mapdel', { id });
export const savePic = (data) => ask('/api/picsave', { data });
export async function saveLook(look) { const r = await ask('/api/look', { look }); if (!r.err) A.look = r.look || {}; return r; }
export async function saveRules(rules) { const r = await ask('/api/rules', { rules: cleanRules(rules) }); if (!r.err) { A.rules = cleanRules(r.rules); useRules(A.rules); } return r; }
