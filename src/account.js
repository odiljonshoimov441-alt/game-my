// Elements: Battle - the game server: where it is, and the player's saved account.
import { P, pack, adopt, forget, onSave, save, cleanKey } from './profile.js';
import { useRules, cleanRules } from './maps.js';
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
export async function push() { clearTimeout(t); dirty = false; if (params.get('net') === '0') return; const r = await api('/api/save', { uid: P.code, key: P.key, profile: pack() }); if (r.err && r.err !== 'kalit') dirty = true; }
onSave(() => { dirty = true; clearTimeout(t); t = setTimeout(push, 2500); });
setInterval(() => { if (dirty && A.base) push(); }, 60000);
document.addEventListener('visibilitychange', () => { if (document.hidden && dirty && A.base) push(); });
/** at start: news from the player's other computer */
export async function pull() { if (params.get('net') === '0') return; const r = await api('/api/login', { key: P.key }); if (r.uid) { const s = JSON.stringify(P); if (r.profile) adopt(r.uid, P.key, r.profile); if (r.creator && !P.creator) { P.creator = true; save(true); } else if (!r.creator && P.creator) { if (P.ccode) enlist(P.ccode, P.nick); else { P.creator = false; save(true); } } if (JSON.stringify(P) === s) return; push(); return true; } if (r.err === 'kalit') { await push(); if (P.creator && P.ccode) enlist(P.ccode, P.nick); } }
const WHY = { kalit: 'Bunday hisob topilmadi. Kalitni tekshiring', google: 'Google bu kirishni tasdiqlamadi', aloqa: 'Serverga ulanib bo‘lmadi. Internetni tekshiring', 'yo‘q': 'O‘yin serveri hozir topilmadi', kod: 'Yaratuvchi kodi noto‘g‘ri', nik: 'Bu kod boshqa nikka tegishli', huquq: 'Bu ish faqat yaratuvchi uchun', xarita: 'Xarita topilmadi yoki yopilgan', rasm: 'Bu rasmni saqlab bo‘lmadi. Boshqa rasm tanlang', joy: 'Serverda joy qolmadi', 'ko‘p': 'Bitta o‘yinchi 10 tagacha xarita saqlay oladi. Avval eskisini o‘chiring' };
const why = (e) => WHY[e] || 'Serverda xato, birozdan keyin urinib ko‘ring';
export async function login(text) { const key = cleanKey(text); if (key.length !== 20) return 'Hisob kaliti 20 ta belgidan iborat'; const r = await api('/api/login', { key }); if (!r.uid) return why(r.err); adopt(r.uid, key, r.profile); P.creator = !!r.creator; save(true); return ''; }
/** returns { err } or { old }: old means a saved player came back */
export async function google(credential) { const r = await api('/api/google', { credential, uid: P.code, key: P.key, profile: pack() }); if (!r.uid) return { err: why(r.err) }; adopt(r.uid, r.key, r.profile, r.name); if (r.old) { P.creator = !!r.creator; save(true); } push(); return { old: !!r.old }; }
/** leaves this account; it is stored on the server first, so the key can always bring it back */
export async function leave() { const r = await api('/api/save', { uid: P.code, key: P.key, profile: pack() }); if (r.err) return why(r.err); clearTimeout(t); dirty = false; forget(); return ''; }
export const showKey = (k) => k.replace(/(.{4})(?=.)/g, '$1-');

// ------------------------------------------------ creators
export const CREATOR_NICK = 'shoimovvv'; const CREATOR = 'ed19b356d35a623c284ad1db7be303152616e82a2ff9e857e4dba6f87c54a8e3';
export const cleanCreator = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
/** does this text look like the creator's code? Only its fingerprint is known here. */
export async function isCreatorCode(text) { const c = cleanCreator(text); if (c.length !== 16 || !window.crypto || !crypto.subtle) return false; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('elements:' + c)); return Array.from(new Uint8Array(b), (v) => v.toString(16).padStart(2, '0')).join('') === CREATOR; }
/** tells the server that this player is the creator; without a server the tools still work on this computer */
export async function enlist(code, nick) { const c = cleanCreator(code); if (nick.toLowerCase() !== CREATOR_NICK) return WHY.nik; if (!(await isCreatorCode(c))) return WHY.kod; P.creator = true; P.ccode = c; save(); if (await find()) { const r = await api('/api/creator', { uid: P.code, key: P.key, code: c, nick }); if (r.err && r.err !== 'aloqa') return why(r.err); } return ''; }
const mineToo = (o) => ({ uid: P.code, key: P.key, ...o }), ask = async (path, o) => { const r = await api(path, mineToo(o)); return r.err ? { err: why(r.err) } : r; };
export const listMaps = () => ask('/api/maps', {}), getMap = (id) => ask('/api/map', { id }), saveMap = (map, pub) => ask('/api/mapsave', { map, pub }), delMap = (id) => ask('/api/mapdel', { id });
export const savePic = (data) => ask('/api/picsave', { data });
export async function saveLook(look) { const r = await ask('/api/look', { look }); if (!r.err) A.look = r.look || {}; return r; }
export async function saveRules(rules) { const r = await ask('/api/rules', { rules: cleanRules(rules) }); if (!r.err) { A.rules = cleanRules(r.rules); useRules(A.rules); } return r; }
