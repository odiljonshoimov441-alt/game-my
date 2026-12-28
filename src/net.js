// Elements: Battle - friends. Computers talk to each other directly (WebRTC); a free public broker only helps them find each other by code.
import { Peer } from 'peerjs';
import { P, save, cleanName, cleanText, cleanCode, accLevel } from './profile.js';
import { params } from './engine.js';
const PRE = 'elbattle-v2-', ROOM = 'elbattle-v2-room-', AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', EL = ['fire', 'water', 'earth', 'air'], MAX = 4;
/** links: code -> live connection. party: null or { lead, mode, m: [{ pid, nick, el, lvl }] } */
export const N = { state: 'off', links: new Map(), party: null, invites: new Map(), where: 'lobby', chat: [], mic: false, stream: null, calls: new Map(), voices: new Map(), talk: new Map(), h: {} };
const fire = (e, ...a) => { const f = N.h[e]; if (f) f(...a); }, friend = (c) => P.friends.find((f) => f.code === c), sent = new Set(), asked = new Map();
let peer = null, retry = 0, room = null, joining = null;
function options() { const o = { debug: 0 }; if (params.get('broker')) { const [host, port] = params.get('broker').split(':'); Object.assign(o, { host, port: +port, path: '/', secure: false }); } return o; }
// ---- lobby code: a second address that only tells a visitor who the owner is
export const cleanRoom = (s) => cleanCode(s).slice(0, 6);
export function openRoom() {
  if (N.room) return ''; if (N.state !== 'on') return 'Hozir internetga ulanmagan'; if (!isLead()) return 'Siz boshqa odamning lobbisidasiz. Avval chiqing'; const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => AB[v % AB.length]).join(''), r = new Peer(ROOM + code, options()); room = r;
  r.on('open', () => { if (room === r) { N.room = code; fire('change'); } });
  r.on('connection', (c) => { c.on('open', () => { c.send({ uid: P.code }); setTimeout(() => c.close(), 4000); }); });
  r.on('error', () => { if (room === r) { closeRoom(); fire('note', 'Lobbi ochilmadi, yana bir marta bosing'); } });
  r.on('disconnected', () => { if (room === r && !r.destroyed) setTimeout(() => { try { if (room === r && !r.destroyed && r.disconnected) r.reconnect(); } catch { /* next time */ } }, 3000); });
  return '';
}
export function closeRoom() { const r = room; room = null; N.room = ''; if (r) r.destroy(); fire('change'); }
export function enterRoom(text) {
  const code = cleanRoom(text); if (code.length !== 6) return 'Lobbi kodi 6 ta belgidan iborat'; if (code === N.room) return 'Bu o‘zingizning lobbingiz. Kodni do‘stingizga yuboring'; if (N.state !== 'on') return 'Hozir internetga ulanmagan'; if (N.where === 'match') return 'Avval jangdan chiqing';
  closeRoom(); leave(); const j = (joining = { code, uid: '', sent: false }), conn = peer.connect(ROOM + code, { reliable: true, serialization: 'json' });
  conn.on('data', (d) => { const id = cleanCode(d && d.uid); if (joining !== j || id.length !== 8) return; conn.close(); if (id === P.code) { joining = null; return fire('note', 'Bu o‘zingizning lobbingiz'); } j.uid = id; N.want = id; if (online(id)) knock(); else open(id); });
  setTimeout(() => { if (joining !== j) return; joining = null; N.want = null; fire('note', j.uid ? 'Lobbi topildi, lekin ikki kompyuter bog‘lana olmadi. Ikkalangiz boshqa internetni (masalan boshqa Wi-Fi) sinab ko‘ring' : 'Bunday lobbi topilmadi. Kodni tekshiring, do‘stingiz o‘yinni yopmagan bo‘lsin'); }, 15000);
  return '';
}
function knock() { const j = joining; if (j && j.uid && !j.sent && online(j.uid)) { j.sent = true; send(j.uid, { t: 'rj', key: j.code, ...me() }); } }
export const me = () => ({ pid: P.code, nick: P.nick || 'Jangchi', el: P.el, lvl: accLevel().l });
const card = (d) => ({ nick: cleanName(d.nick) || 'Jangchi', el: EL.includes(d.el) ? d.el : 'fire', lvl: Math.min(999, Math.max(1, d.lvl | 0)) });
export const inParty = (c) => !!(N.party && N.party.m.some((m) => m.pid === c));
export const isLead = () => !N.party || N.party.lead === P.code;
export const online = (c) => N.links.has(c) && N.links.get(c).hi;
export function send(c, m) { const l = N.links.get(c); if (l && l.conn.open) { try { l.conn.send(m); } catch { /* closing */ } return true; } return false; }
export const cast = (m) => { if (N.party) for (const q of N.party.m) if (q.pid !== P.code) send(q.pid, m); };
const set = (s) => { if (N.state !== s) { N.state = s; fire('change'); } };

export function start() {
  if (peer || params.get('net') === '0') return; set('connecting');
  peer = new Peer(PRE + P.code, options());
  peer.on('open', () => { retry = 0; set('on'); poll(); });
  peer.on('connection', (c) => { const id = cleanCode(c.peer.replace(PRE, '')); if (c.peer !== PRE + id) return c.close(); wire(id, c); });
  peer.on('call', (c) => { const id = c.peer.replace(PRE, ''); if (!inParty(id) && !friend(id)) return c.close(); c.answer(); c.on('stream', (s) => hear(id, s)); c.on('close', () => deaf(id)); });
  peer.on('disconnected', () => { if (peer && !peer.destroyed) { set('connecting'); setTimeout(() => { try { if (peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch { /* next time */ } }, Math.min(20000, 2000 * ++retry)); } });
  peer.on('error', (e) => { if (e.type === 'peer-unavailable') { if (String(e.message).includes(ROOM)) { if (joining) { joining = null; N.want = null; fire('note', 'Bunday lobbi topilmadi. Kodni tekshiring, do‘stingiz o‘yinni yopmagan bo‘lsin'); } return; } const c = String(e.message).split(PRE)[1]; if (c) { N.links.has(c) && !N.links.get(c).hi && N.links.delete(c); fire('away', cleanCode(c)); } return; } if (e.type === 'unavailable-id') { set('busy'); stop(); setTimeout(start, 15000); } else if (e.type === 'network' || e.type === 'server-error' || e.type === 'socket-error') set('connecting'); });
}
export function stop() { closeRoom(); const p = peer; peer = null; if (p) p.destroy(); N.links.clear(); }
/** a new code means a new address */
export function restart() { leave(); stop(); N.state = 'off'; start(); }
function open(c) { if (!peer || !peer.open || c === P.code || N.links.has(c)) return; const conn = peer.connect(PRE + c, { reliable: true, serialization: 'json' }); if (conn) wire(c, conn); }
function wire(c, conn) {
  const l = { conn, hi: false, t: Date.now(), ping: 0, nick: '', el: 'fire', lvl: 1, st: 'lobby', n: 1, born: Date.now() }, old = N.links.get(c); if (!old || !old.conn.open) N.links.set(c, l);
  conn.on('open', () => { const cur = N.links.get(c); if (cur && cur !== l && !cur.conn.open) N.links.set(c, l); else if (!cur) N.links.set(c, l); conn.send({ t: 'hi', ...me(), st: N.where, n: N.party ? N.party.m.length : 1 }); if (sent.has(c)) conn.send({ t: 'fr', ...me() }); });
  conn.on('data', (d) => { l.t = Date.now(); if (d && typeof d === 'object') { try { got(c, d, l, conn); } catch (e) { console.warn('message', d.t, e); } } });
  const end = () => { if (N.links.get(c) === l) { N.links.delete(c); lost(c); } }; conn.on('close', end); conn.on('error', end);
}
function lost(c) { deaf(c); fire('gone', c); if (inParty(c)) drop(c); N.invites.delete(c); fire('change'); }
function drop(c) { const p = N.party; p.m = p.m.filter((q) => q.pid !== c); fire('left', c); if (p.lead === c) p.lead = p.m[0].pid; if (p.m.length < 2) N.party = null; else if (p.lead === P.code) share(); hush(); }
const share = () => { cast({ t: 'pt', lead: P.code, mode: N.party.mode, m: N.party.m }); fire('change'); };
function got(c, d, l, conn) {
  const F = friend(c);
  switch (d.t) {
    case 'hi': { Object.assign(l, card(d), { hi: true, st: d.st === 'match' ? 'match' : 'lobby', n: d.n | 0 }); if (N.links.get(c) !== l && !N.links.get(c)?.hi) N.links.set(c, l); if (F) { F.nick = l.nick; F.el = l.el; F.lvl = l.lvl; save(); } if (inParty(c) && N.party.lead === P.code) { Object.assign(N.party.m.find((q) => q.pid === c), card(d)); share(); } fire('change'); knock(); return; }
    case 'rj': { if (!N.room || d.key !== N.room) return void conn.send({ t: 'rx' }); if (!N.party) N.party = { lead: P.code, mode: N.mode || 'br', m: [me()] }; if (N.party.lead !== P.code) return void conn.send({ t: 'rx' }); if (!inParty(c)) { if (N.party.m.length >= MAX) return void conn.send({ t: 'fu' }); N.party.m.push({ pid: c, ...card(d) }); } share(); if (N.mic) dial(); fire('joined', c); return; }
    case 'rx': if (joining && joining.uid === c) { joining = null; N.want = null; fire('note', 'Bu lobbi yopilgan'); } return;
    case 'fu': if (N.want === c) { joining = null; N.want = null; fire('full'); } return;
    case 'pi': conn.send({ t: 'po', s: d.s }); return;
    case 'po': l.ping = Math.max(0, Math.round(performance.now() - d.s)); return;
    case 'fr': if (F) { conn.send({ t: 'fo', ...me() }); return; } if (sent.has(c)) { befriend(c, d); conn.send({ t: 'fo', ...me() }); return; } if (!asked.has(c) || Date.now() - asked.get(c).at > 20000) { asked.set(c, { ...card(d), at: Date.now() }); fire('ask', c, card(d)); } return;
    case 'fo': if (sent.has(c)) { sent.delete(c); befriend(c, d); fire('friend', c); } return;
    case 'pt': { if (c !== d.lead || !(N.want === c || (N.party && N.party.lead === c) || (N.party && inParty(c)))) return; const m = (Array.isArray(d.m) ? d.m : []).slice(0, MAX).map((q) => ({ pid: cleanCode(q.pid), ...card(q) })); if (!m.some((q) => q.pid === P.code)) { if (N.party) { N.party = null; hush(); fire('kicked'); fire('change'); } return; } N.want = null; joining = null; N.party = { lead: c, mode: d.mode === 'duel' ? 'duel' : 'br', m }; m.forEach((q) => open(q.pid)); if (N.mic) dial(); fire('change'); return; }
  }
  const mate = inParty(c); if (!F && !mate) return; // strangers can only ask to be friends
  switch (d.t) {
    case 'iv': N.invites.set(c, Date.now()); fire('invite', c, l.nick || F?.nick, d.mode === 'duel' ? 'duel' : 'br', d.n | 0); return;
    case 'no': fire('refused', c); return;
    case 'jn': if (!N.out || !N.out.has(c) || Date.now() - N.out.get(c) > 90000) return; N.out.delete(c); if (!N.party) N.party = { lead: P.code, mode: N.mode || 'br', m: [me()] }; if (N.party.lead !== P.code) return; if (N.party.m.length >= MAX) { conn.send({ t: 'fu' }); return; } if (!inParty(c)) N.party.m.push({ pid: c, ...card(l) }); share(); if (N.mic) dial(); fire('joined', c); return;
    case 'lv': if (mate) drop(c); fire('change'); return;
    case 'ct': { const x = cleanText(d.x); if (!x) return; const to = d.dm ? c : 'party'; if (!d.dm && !mate) return; add(to, l.nick || F?.nick || c, x, false); return; }
    case 'mi': N.talk.set(c, { ...(N.talk.get(c) || {}), on: !!d.on }); if (!d.on) deaf(c); fire('change'); return;
    case 'go': if (mate && N.party.lead === c) fire('go', d.o || {}); return;
    case 'g': if (mate) fire('game', c, d); return;
  }
}
function befriend(c, d) { asked.delete(c); if (!friend(c)) { P.friends.push({ code: c, ...card(d) }); save(); } sent.delete(c); fire('change'); }
// ---- friends
export function ask(code) { const c = cleanCode(code); if (c.length !== 8) return 'Kod 8 ta belgidan iborat bo‘ladi'; if (c === P.code) return 'Bu sizning kodingiz. Do‘stingizning kodini yozing'; if (friend(c)) return 'Bu odam allaqachon do‘stingiz'; if (N.state !== 'on') return 'Hozir internetga ulanmagan'; sent.add(c); if (!send(c, { t: 'fr', ...me() })) open(c); setTimeout(() => { if (sent.has(c) && !online(c)) fire('note', `${c}: ulanib bo‘lmadi. Do‘stingiz o‘yinni ochiq tutganini va kodni tekshiring`); }, 14000); return ''; }
export const answer = (c, yes) => { const d = asked.get(c); asked.delete(c); if (!yes || !d) return; befriend(c, d); send(c, { t: 'fo', ...me() }); };
export function unfriend(c) { P.friends = P.friends.filter((f) => f.code !== c); save(); if (!inParty(c)) { const l = N.links.get(c); if (l) l.conn.close(); N.links.delete(c); } fire('change'); }
// ---- party
export function invite(c) { if (!isLead()) return 'Faqat guruh boshlig‘i taklif qila oladi'; if (N.party && N.party.m.length >= MAX) return 'Guruhda 4 kishi bor, joy yo‘q'; (N.out = N.out || new Map()).set(c, Date.now()); return send(c, { t: 'iv', mode: N.mode || 'br', n: N.party ? N.party.m.length : 1 }) ? '' : 'Do‘stingiz hozir o‘yinda emas'; }
export function accept(c, yes) { N.invites.delete(c); if (!yes) return send(c, { t: 'no' }); leave(); N.want = c; send(c, { t: 'jn' }); }
export function leave() { N.want = null; if (!N.party) return; cast({ t: 'lv' }); N.party = null; hush(); fire('change'); }
export function kick(c) { if (!N.party || !isLead()) return; const rest = N.party.m.filter((q) => q.pid !== c); send(c, { t: 'pt', lead: P.code, mode: 'br', m: rest }); N.party.m = rest; deaf(c); if (rest.length < 2) N.party = null; else share(); fire('change'); }
export function setMode(m) { N.mode = m; if (N.party && isLead()) { N.party.mode = m; share(); } }
/** nickname, fighter or place changed */
export function refresh() { for (const c of N.links.keys()) send(c, { t: 'hi', ...me(), st: N.where, n: N.party ? N.party.m.length : 1 }); if (N.party) { const q = N.party.m.find((m) => m.pid === P.code); if (q) Object.assign(q, me()); } }
export const go = (o) => cast({ t: 'go', o });
// ---- text
function add(to, who, x, mine) { N.chat.push({ to, who, x, mine, t: Date.now() }); if (N.chat.length > 300) N.chat.shift(); fire('chat', to, who, x, mine); }
export function say(to, text) { const x = cleanText(text); if (!x) return ''; if (to === 'party') { if (!N.party) return 'Hozir guruhda hech kim yo‘q'; cast({ t: 'ct', x }); } else if (!send(to, { t: 'ct', x, dm: 1 })) return 'Do‘stingiz hozir o‘yinda emas'; add(to, me().nick, x, true); return ''; }
// ---- voice
export async function mic(on = !N.mic) {
  if (!on) { N.mic = false; cast({ t: 'mi', on: 0 }); for (const k of N.calls.values()) k.close(); N.calls.clear(); if (N.stream) N.stream.getTracks().forEach((t) => t.stop()); N.stream = null; fire('change'); return ''; }
  try { N.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return e && e.name === 'NotAllowedError' ? 'Brauzer mikrofonga ruxsat bermadi' : 'Mikrofon topilmadi'; }
  N.mic = true; dial(); fire('change'); return '';
}
function dial() { if (!N.party || !peer || !N.stream) return; for (const q of N.party.m) if (q.pid !== P.code && !N.calls.has(q.pid)) { const k = peer.call(PRE + q.pid, N.stream); if (k) { N.calls.set(q.pid, k); k.on('close', () => { if (N.calls.get(q.pid) === k) N.calls.delete(q.pid); }); } } cast({ t: 'mi', on: 1 }); }
function hear(c, s) { deaf(c); const a = new Audio(); a.srcObject = s; a.autoplay = true; a.volume = P.set.voice; a.play().catch(() => { addEventListener('pointerdown', () => a.play().catch(() => {}), { once: true }); }); N.voices.set(c, a); let an = null; try { const ac = (N.ac = N.ac || new AudioContext()), src = ac.createMediaStreamSource(s); an = ac.createAnalyser(); an.fftSize = 512; src.connect(an); } catch { /* only the little light is missing */ } N.talk.set(c, { on: true, an }); fire('change'); }
function deaf(c) { const a = N.voices.get(c); if (a) { a.pause(); a.srcObject = null; N.voices.delete(c); } N.talk.delete(c); const k = N.calls.get(c); if (k) { k.close(); N.calls.delete(c); } }
function hush() { for (const c of [...N.voices.keys(), ...N.calls.keys()]) if (!inParty(c)) deaf(c); }
export const voiceVol = () => { for (const a of N.voices.values()) a.volume = P.set.voice; };
const buf = new Uint8Array(256);
/** is this friend speaking right now? */
export function speaking(c) { const q = N.talk.get(c); if (!q || !q.an) return false; q.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); if (m > 7) q.last = Date.now(); return Date.now() - (q.last || 0) < 350; }
// ---- upkeep
function poll() { if (!peer || !peer.open) return; for (const f of P.friends) open(f.code); for (const c of sent) open(c); if (N.party) for (const q of N.party.m) open(q.pid); }
setInterval(poll, 9000);
setInterval(() => { const now = Date.now(); for (const [c, l] of [...N.links]) { if (l.conn.open) { try { l.conn.send({ t: 'pi', s: performance.now() }); } catch { /* closing */ } } if (now - l.t > (l.hi ? 15000 : 12000)) { l.conn.close(); if (N.links.get(c) === l) { N.links.delete(c); if (l.hi) lost(c); } } } }, 2500);
addEventListener('pagehide', () => { if (peer) { cast({ t: 'lv' }); peer.destroy(); } });
