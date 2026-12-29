// Elements: Battle - friends. The game server finds friends by code and can carry every message, so any internet works;
// inside a party computers also try to talk directly (WebRTC), which is faster. Without the server a free public broker does the finding.
import { Peer } from 'peerjs';
import { P, save, cleanName, cleanText, cleanCode, accLevel } from './profile.js';
import { params } from './engine.js';
import { A, find, pull } from './account.js';
import { modeOf } from './modes.js';
const PRE = 'elbattle-v3-', ROOM = 'elbattle-v3-room-', AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', EL = ['fire', 'water', 'earth', 'air'], MAX = 4, MANY = 8, PARK = 12, P2P = params.get('p2p') !== '0';
/** links: code -> { conn: direct line or null, srv: reachable through the server, ... }. party: null or { lead, mode, m: [{ pid, nick, el, lvl }] } */
export const N = { state: 'off', srv: false, links: new Map(), party: null, invites: new Map(), where: 'lobby', chat: [], mic: false, stream: null, calls: new Map(), voices: new Map(), talk: new Map(), h: {} };
const fire = (e, ...a) => { const f = N.h[e]; if (f) f(...a); }, friend = (c) => P.friends.find((f) => f.code === c), sent = new Set(), asked = new Map();
let peer = null, retry = 0, room = null, joining = null, running = false;
function options() { const o = { debug: 0 }; if (params.get('broker')) { const [host, port] = params.get('broker').split(':'); Object.assign(o, { host, port: +port, path: '/', secure: false }); } return o; }
// ---- the line to the game server
let ws = null, wsTry = 0, wsHeard = 0;
const up = () => !!ws && N.srv && ws.readyState === 1, tell = (o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
async function line() {
  if (!running || ws) return; const base = await find(); if (!base || !running || ws) { if (!base && running) setTimeout(line, 45000); return; }
  const w = (ws = new WebSocket(base.replace(/^http/, 'ws') + '/ws')); wsHeard = Date.now();
  w.onopen = () => { if (ws === w) tell({ t: 'in', uid: P.code, key: P.key }); };
  w.onmessage = (e) => { if (ws !== w) return; wsHeard = Date.now(); if (e.data === 'pong') return; let d; try { d = JSON.parse(e.data); } catch { return; } try { heard(d, w); } catch (x) { console.warn('server message', d.t, x); } };
  w.onclose = () => { if (ws !== w) return; ws = null; N.srv = false; status(); if (running) setTimeout(line, w.wait || Math.min(20000, 800 * 2 ** Math.min(5, wsTry++))); };
}
function heard(d, w) {
  if (d.t === 'ok') { N.srv = true; wsTry = 0; status(); if (N.pk) askPark(); if (N.room) tell({ t: 'room', code: N.room }); if (joining && !joining.uid) joining.srv = 0; who(); }
  else if (d.t === 'dup') { w.wait = 15000; set('busy'); }
  else if (d.t === 'no') w.wait = 120000; // this UID belongs to another key: the direct way still works
  else if (d.t === 'm') { const c = cleanCode(d.from); if (c.length !== 8 || c === P.code || !d.d || typeof d.d !== 'object') return; const l = N.links.get(c) || link(c); l.srv = true; l.miss = 0; l.t = Date.now(); got(c, d.d, l); }
  else if (d.t === 'who') { const on = new Set(d.on); for (const c of near()) { const l = N.links.get(c); if (on.has(c)) { if (l) { l.miss = 0; if (!l.srv || !l.hi) greet(c, l); } else greet(c, link(c)); } else if (l && l.srv && ++l.miss > 1) { l.srv = false; gone(c, l); } } }
  else if (d.t === 'off') for (const c of d.u) { const l = N.links.get(c); if (l && l.srv && !l.hi) { l.srv = false; gone(c, l); } }
  else if (d.t === 'found') { const j = joining; if (!j || d.code !== j.code || j.uid) return; if (d.uid) met(j, d.uid); else j.srv = 2; }
  else if (d.t === 'q') { if (N.q && qKey() === d.mode) { Object.assign(N.q, { n: d.n | 0, cap: d.cap | 0, on: d.on | 0, all: d.all && typeof d.all === 'object' ? d.all : {} }); if (!N.q.now) N.q.end = Date.now() + Math.max(0, Math.min(60000, +d.left || 0)); fire('queue'); } }
  else if (d.t === 'solo') { if (N.q && qKey() === d.mode) alone(); }
  else if (d.t === 'mt') matched(d);
  else if (d.t === 'pk') parked(d);
  else if (d.t === 'pkt') { if (N.pk) { N.pk.top = (Array.isArray(d.list) ? d.list : []).slice(0, 10).map((q) => [cleanName(q[0]) || 'Jangchi', q[1] | 0, !!q[2]]); N.pk.my = d.my | 0; fire('parktop'); } }
  else if (d.t === 'room' && !d.ok && d.code && d.code === N.room) { closeRoom(); openRoom(); }
}
const link = (c) => { const l = { conn: null, srv: false, hi: false, miss: 0, t: Date.now(), ping: 0, nick: '', el: 'fire', lvl: 1, st: 'lobby', n: 1, born: Date.now(), tried: 0 }; N.links.set(c, l); return l; };
const hello = (r) => ({ t: 'hi', r, ...me(), st: N.where, n: N.party ? N.party.m.length : 1 });
function greet(c, l) { l.srv = true; tell({ t: 'm', to: c, d: hello(1) }); if (sent.has(c)) tell({ t: 'm', to: c, d: { t: 'fr', ...me() } }); }
/** nothing leads to this friend any more */
function gone(c, l) { if (l.srv || (l.conn && l.conn.open) || N.links.get(c) !== l) return; N.links.delete(c); if (l.hi) lost(c); }
const near = () => new Set([...P.friends.map((f) => f.code), ...sent, ...N.links.keys(), ...(N.party ? N.party.m.map((q) => q.pid) : []), ...(joining && joining.uid ? [joining.uid] : [])].filter((c) => c !== P.code));
function who() { const u = [...near()]; if (up() && u.length) tell({ t: 'who', u }); }
let wish = false; // the lobby button was pressed before the line was ready
const status = () => { if (N.state !== 'busy' || N.srv) set(N.srv || (peer && peer.open) ? 'on' : running ? 'connecting' : 'off'); if (wish && N.state === 'on') { wish = false; openRoom(); } };
// ---- online match with strangers: the server puts players together, the first one starts the match
export function queue(mode) { if (N.party) return 'Avval guruhdan chiqing. Guruh bilan bo‘lsa, “Guruh bilan boshlash”ni bosing'; if (!up()) return N.state === 'connecting' ? 'Serverga ulanmoqda, bir ozdan keyin yana bosing' : 'O‘yin serveriga ulanib bo‘lmadi'; closeRoom(); joining = null; N.want = null; N.q = { mode: modeOf(mode).id, r: ranked() ? 1 : 0, n: 1, cap: 0, on: 0, all: {}, end: Date.now() + 60000, now: false }; askMatch(); return ''; }
export function unqueue() { if (!N.q) return; N.q = null; tell({ t: 'uq' }); }
const qKey = () => N.q.mode + (N.q.r ? '' : '_u');
const askMatch = () => { if (N.q) tell({ t: 'q', mode: qKey(), c: me(), now: N.q.now ? 1 : 0 }); };
const alone = () => { if (!N.q) return; const m = N.q.mode; unqueue(); fire('alone', m); }; // nobody came: computer fighters
setInterval(() => { if (!N.q) return; if (Date.now() > N.q.end + (N.q.now ? 0 : 6000)) alone(); else askMatch(); }, 2000); // the server says when; without its answer the game starts by itself
/** do not wait any longer: play with whoever has been found */
export function startNow() { if (!N.q || N.q.now) return; N.q.now = true; N.q.end = Date.now() + 4000; askMatch(); }
const again = (mode) => { const e = queue(mode); if (e) fire('note', e); fire('queue'); };
function matched(d) {
  if (!N.q || N.party) return; const id = String(d.id), mk = String(d.mode), r = mk.endsWith('_u') ? 0 : 1, mode = modeOf(mk.replace(/_u$/, '')).id, lead = cleanCode(d.lead), m = (Array.isArray(d.m) ? d.m : []).slice(0, MANY).map((q) => ({ pid: cleanCode(q.pid), ...card(q) })); if (m.length < 2 || !m.some((q) => q.pid === P.code) || !m.some((q) => q.pid === lead)) return;
  N.q = null; if (N.mic) mic(false); N.party = { lead, mode, r, m, pub: true, id, ready: new Set([P.code]), go: false }; for (const q of m) if (q.pid !== P.code) Object.assign(N.links.get(q.pid) || link(q.pid), { nick: q.nick, el: q.el, lvl: q.lvl, srv: true, hi: true, st: 'lobby', miss: 0 }); fire('found', m.length); fire('change');
  const t0 = Date.now(), here = () => N.party && N.party.id === id && !N.party.go, tick = setInterval(() => {
    if (!here()) return clearInterval(tick); const p = N.party, late = Date.now() - t0;
    if (p.lead !== P.code) { send(p.lead, { t: 'rd', id }); if (late > 14000) { clearInterval(tick); leave(); again(mode); } return; }
    if (p.lead !== lead || (p.m.some((q) => !p.ready.has(q.pid)) && late < 5000)) { if (late > 14000) { clearInterval(tick); leave(); again(mode); } return; }
    clearInterval(tick); p.m = p.m.filter((q) => p.ready.has(q.pid)); if (p.m.length < 2) { N.party = null; return again(mode); } share(); p.go = true; fire('start');
  }, 400);
}
// ---- the park: a place that is always open. The server says who is in it; everything else goes between the players as in a match
const askPark = () => tell({ t: 'pk', c: me(), id: N.pk.id, f: N.pk.f });
/** near: whom to be put together with, if there is room */
export function park(near = []) {
  const f = [...new Set([...near, ...(N.party && !N.party.park ? N.party.m.map((q) => q.pid) : []), ...P.friends.map((q) => q.code)])].filter((c) => c !== P.code).slice(0, 60); unqueue(); closeRoom(); joining = null; leave(); if (N.mic) mic(false); if (!up()) return false;
  const k = (N.pk = { id: '', f, top: null, my: 0 }); askPark(); setTimeout(() => { if (N.pk === k && !k.id) { N.pk = null; tell({ t: 'pkx' }); fire('parkoff'); } }, 5000); return true;
}
function parked(d) {
  if (!N.pk) return void tell({ t: 'pkx' }); const m = (Array.isArray(d.m) ? d.m : []).slice(0, PARK).map((q) => ({ pid: cleanCode(q.pid), s: Math.min(PARK - 1, Math.max(0, q.s | 0)), ...card(q) })), lead = cleanCode(d.lead); if (!m.some((q) => q.pid === P.code) || !m.some((q) => q.pid === lead)) return;
  const was = N.party && N.party.park ? N.party.m : []; N.pk.id = String(d.id); N.party = { lead, mode: 'park', r: 0, m, pub: true, park: true, id: N.pk.id, ready: new Set(), go: true };
  for (const q of m) if (q.pid !== P.code) Object.assign(N.links.get(q.pid) || link(q.pid), { srv: true, hi: true, miss: 0, nick: q.nick, el: q.el, lvl: q.lvl }); for (const q of was) if (!m.some((o) => o.pid === q.pid)) { deaf(q.pid); if (!friend(q.pid)) N.links.delete(q.pid); }
  fire('park', { id: N.pk.id, lead, m }); fire('change');
}
/** this player was beaten by that one: only the beaten side tells, so nobody can praise themselves */
export const parkLost = (by) => { if (N.pk && N.pk.id) tell({ t: 'pkl', by }); };
// ---- lobby code
export const cleanRoom = (s) => cleanCode(s).slice(0, 6);
export function openRoom() {
  if (N.room) return ''; if (N.state === 'connecting') { wish = true; return 'Serverga ulanmoqda, kod hozir chiqadi…'; } if (N.state !== 'on') return 'Hozir internetga ulanmagan'; if (!isLead()) return 'Siz boshqa odamning lobbisidasiz. Avval chiqing'; N.room = Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => AB[v % AB.length]).join('');
  tell({ t: 'room', code: N.room }); fire('change'); if (!P2P) return '';
  const r = new Peer(ROOM + N.room, options()); room = r; // the same code through the public broker, for the time the server is away
  r.on('connection', (c) => { c.on('open', () => { c.send({ uid: P.code }); setTimeout(() => c.close(), 4000); }); });
  r.on('error', () => { if (room === r) { room = null; r.destroy(); if (!up()) { closeRoom(); fire('note', 'Lobbi ochilmadi, yana bir marta bosing'); } } });
  r.on('disconnected', () => { if (room === r && !r.destroyed) setTimeout(() => { try { if (room === r && !r.destroyed && r.disconnected) r.reconnect(); } catch { /* next time */ } }, 3000); });
  return '';
}
export function closeRoom() { const r = room; room = null; if (N.room) tell({ t: 'room', code: '' }); N.room = ''; if (r) r.destroy(); fire('change'); }
const NOROOM = 'Bunday lobbi topilmadi. Kodni tekshiring, do‘stingiz o‘yinni va lobbini yopmagan bo‘lsin';
export function enterRoom(text) {
  const code = cleanRoom(text); if (code.length !== 6) return 'Lobbi kodi 6 ta belgidan iborat'; if (code === N.room) return 'Bu o‘zingizning lobbingiz. Kodni do‘stingizga yuboring'; if (!['on', 'connecting'].includes(N.state)) return 'Hozir internetga ulanmagan'; if (N.where === 'match') return 'Avval jangdan chiqing';
  unqueue(); closeRoom(); leave(); const j = (joining = { code, uid: '', sent: false, srv: 0, p2p: 0 }); // srv, p2p: 0 not asked, 1 asked, 2 not found there
  const step = () => {
    if (joining !== j) return clearInterval(look); if (j.uid) { if (!online(j.uid)) { who(); open(j.uid); } return; }
    if (!j.srv && up()) { j.srv = 1; tell({ t: 'find', code }); }
    if (!j.p2p && peer && peer.open) { j.p2p = 1; const conn = peer.connect(ROOM + code, { reliable: true, serialization: 'json' }); if (conn) conn.on('data', (d) => { const id = cleanCode(d && d.uid); if (id.length === 8) met(j, id); conn.close(); }); }
    if ((j.srv === 2 && (j.p2p === 2 || !peer || !peer.open)) || (j.p2p === 2 && A.known && !A.base)) { joining = null; N.want = null; clearInterval(look); fire('note', NOROOM); }
  }, look = setInterval(step, 700); step();
  setTimeout(() => { if (joining !== j) return; joining = null; N.want = null; fire('note', !j.uid ? NOROOM : up() ? 'Lobbi topildi, lekin do‘stingiz javob bermadi. U o‘yinni yopib qayta ochsin, keyin yana urinib ko‘ring' : 'Lobbi topildi, lekin ikki kompyuter to‘g‘ridan-to‘g‘ri bog‘lana olmadi. O‘yinni ikkalangiz ham internetdagi saytdan oching'); }, 22000);
  return '';
}
function met(j, id) { if (joining !== j || j.uid) return; if (id === P.code) { joining = null; return fire('note', 'Bu o‘zingizning lobbingiz'); } j.uid = id; N.want = id; if (online(id)) return knock(); if (up()) greet(id, N.links.get(id) || link(id)); open(id); }
function knock() { const j = joining; if (j && j.uid && !j.sent && online(j.uid)) { j.sent = true; send(j.uid, { t: 'rj', key: j.code, ...me() }); } }
export const me = () => ({ pid: P.code, nick: P.nick || 'Jangchi', el: P.el, lvl: accLevel().l });
const card = (d) => ({ nick: cleanName(d.nick) || 'Jangchi', el: EL.includes(d.el) ? d.el : 'fire', lvl: Math.min(999, Math.max(1, d.lvl | 0)) });
export const inParty = (c) => !!(N.party && N.party.m.some((m) => m.pid === c));
export const isLead = () => !N.party || N.party.lead === P.code;
export const online = (c) => N.links.has(c) && N.links.get(c).hi;
const direct = (l) => !!(l.conn && l.conn.open), old = (m) => m.t === 'g' && (m.k === 's' || m.k === 'M') && ws && ws.bufferedAmount > 40000; // positions may be skipped on a slow line, the next ones follow
export function send(c, m) { const l = N.links.get(c); if (!l) return false; if (direct(l)) { try { l.conn.send(m); return true; } catch { /* closing */ } } if (l.srv && up()) { if (!old(m)) tell({ t: 'm', to: c, d: m }); return true; } return false; }
export const cast = (m) => { if (!N.party) return; const far = []; for (const q of N.party.m) { if (q.pid === P.code) continue; const l = N.links.get(q.pid); if (l && !direct(l) && l.srv) far.push(q.pid); else send(q.pid, m); } if (far.length && up() && !old(m)) tell({ t: 'm', to: far, d: m }); };
/** is any party member reached through the server? then positions go out a little less often */
export const relayed = () => !!N.party && N.party.m.some((q) => { const l = N.links.get(q.pid); return l && !direct(l); });
const set = (s) => { if (N.state !== s) { N.state = s; fire('change'); } };

export function start() {
  if (running || params.get('net') === '0') return; running = true; set('connecting'); line(); pull().then((ch) => { if (ch) { fire('account'); fire('change'); } }); if (!P2P) return;
  peer = new Peer(PRE + P.code, options());
  peer.on('open', () => { retry = 0; status(); poll(); });
  peer.on('connection', (c) => { const id = cleanCode(c.peer.replace(PRE, '')); if (c.peer !== PRE + id) return c.close(); wire(id, c); });
  peer.on('call', (c) => { const id = c.peer.replace(PRE, ''); if (!inParty(id) && !friend(id)) return c.close(); c.answer(); c.on('stream', (s) => hear(id, s)); c.on('close', () => deaf(id)); });
  peer.on('disconnected', () => { if (peer && !peer.destroyed) { status(); setTimeout(() => { try { if (peer && peer.disconnected && !peer.destroyed) peer.reconnect(); } catch { /* next time */ } }, Math.min(20000, 2000 * ++retry)); } });
  peer.on('error', (e) => { if (e.type === 'peer-unavailable') { if (String(e.message).includes(ROOM)) { if (joining) joining.p2p = 2; return; } const c = cleanCode(String(e.message).split(PRE)[1]), l = N.links.get(c); if (l) { l.conn = null; gone(c, l); } return; } if (e.type === 'unavailable-id') { const p = peer; peer = null; p.destroy(); if (!N.srv) set('busy'); setTimeout(() => { if (running && !peer) { running = false; start(); } }, 15000); } else if (['network', 'server-error', 'socket-error'].includes(e.type)) status(); });
}
export function stop() { unqueue(); closeRoom(); running = false; const p = peer, w = ws; peer = null; ws = null; N.srv = false; if (p) p.destroy(); if (w) w.close(); N.links.clear(); }
/** a new code means a new address */
export function restart() { leave(); stop(); N.state = 'off'; start(); }
/** a direct line: always tried without the server, with it only inside a party (the smaller code calls) */
function open(c) {
  if (N.party && N.party.pub && !friend(c)) return; // strangers never learn each other's address: everything goes through the server
  if (c === P.code || !peer || !peer.open) return; let l = N.links.get(c); if (l && (l.conn || Date.now() - l.tried < 40000 && l.srv)) return; if (up() && (!inParty(c) || c < P.code)) return;
  l = l || link(c); l.tried = Date.now(); const conn = peer.connect(PRE + c, { reliable: true, serialization: 'json' }); if (conn) wire(c, conn);
}
function wire(c, conn) {
  const l = N.links.get(c) || link(c); if (!l.conn) l.conn = conn; const begun = Date.now(); l.direct = begun;
  conn.on('open', () => { if (l.conn !== conn && !direct(l)) l.conn = conn; if (N.links.get(c) !== l && !N.links.has(c)) N.links.set(c, l); conn.send(hello(0)); if (sent.has(c)) conn.send({ t: 'fr', ...me() }); if (N.mic && inParty(c)) setTimeout(dial, 500); });
  conn.on('data', (d) => { l.t = l.direct = Date.now(); if (d && typeof d === 'object') { try { got(c, d, l); } catch (e) { console.warn('message', d.t, e); } } });
  const end = () => { if (l.conn === conn) { l.conn = null; const k = N.calls.get(c); if (k) { k.close(); N.calls.delete(c); } gone(c, l); } }; conn.on('close', end); conn.on('error', end);
}
function lost(c) { if (N.party && N.party.park) return; deaf(c); fire('gone', c); if (inParty(c)) drop(c); N.invites.delete(c); fire('change'); }
function drop(c) { const p = N.party; if (p.park) return; p.m = p.m.filter((q) => q.pid !== c); fire('left', c); if (p.lead === c) p.lead = p.m[0].pid; if (p.m.length < 2) N.party = null; else if (p.lead === P.code) share(); hush(); }
/** does this match change the rank points? The head of the party decides */
export const ranked = () => (N.party && (N.party.pub || N.party.lead !== P.code) ? N.party.r !== 0 : P.set.ranked !== false);
export function setRanked(v) { if (N.party && (N.party.pub || !isLead())) return; P.set.ranked = !!v; save(); if (N.party) share(); fire('change'); }
const share = () => { if (N.party && N.party.park) return; cast({ t: 'pt', r: ranked() ? 1 : 0, lead: P.code, mode: N.party.mode, m: N.party.m }); fire('change'); };
function got(c, d, l) {
  const F = friend(c);
  switch (d.t) {
    case 'hi': { Object.assign(l, card(d), { hi: true, st: d.st === 'match' ? 'match' : 'lobby', n: d.n | 0 }); if (F) { F.nick = l.nick; F.el = l.el; F.lvl = l.lvl; save(); } if (inParty(c) && N.party.lead === P.code) { Object.assign(N.party.m.find((q) => q.pid === c), card(d)); share(); } fire('change'); if (d.r) send(c, hello(0)); knock(); if (inParty(c)) open(c); return; }
    case 'rj': { if (!N.room || d.key !== N.room) return void send(c, { t: 'rx' }); if (!N.party) N.party = { lead: P.code, mode: N.mode || 'br', m: [me()] }; if (N.party.lead !== P.code) return void send(c, { t: 'rx' }); if (!inParty(c)) { if (N.party.m.length >= MAX) return void send(c, { t: 'fu' }); N.party.m.push({ pid: c, ...card(d) }); } share(); if (N.mic) dial(); fire('joined', c); return; }
    case 'rx': if (joining && joining.uid === c) { joining = null; N.want = null; fire('note', 'Bu lobbi yopilgan'); } return;
    case 'fu': if (N.want === c) { joining = null; N.want = null; fire('full'); } return;
    case 'pi': send(c, { t: 'po', s: d.s }); return;
    case 'po': l.ping = Math.max(0, Math.round(performance.now() - d.s)); return;
    case 'fr': if (F) { send(c, { t: 'fo', ...me() }); return; } if (sent.has(c)) { befriend(c, d); send(c, { t: 'fo', ...me() }); return; } if (!asked.has(c) || Date.now() - asked.get(c).at > 20000) { asked.set(c, { ...card(d), at: Date.now() }); fire('ask', c, card(d)); } return;
    case 'fo': if (sent.has(c)) { sent.delete(c); befriend(c, d); fire('friend', c); } return;
    case 'pt': { if (N.pk || c !== d.lead || !(N.want === c || (N.party && N.party.lead === c) || (N.party && inParty(c)))) return; const was = N.party && N.party.pub ? { pub: true, id: N.party.id, go: N.party.go, ready: N.party.ready } : {}, m = (Array.isArray(d.m) ? d.m : []).slice(0, was.pub ? MANY : MAX).map((q) => ({ pid: cleanCode(q.pid), ...card(q) })); if (!m.some((q) => q.pid === P.code)) { if (N.party) { N.party = null; hush(); fire('kicked'); fire('change'); } return; } N.want = null; joining = null; N.party = { ...was, lead: c, r: d.r === 0 ? 0 : 1, mode: modeOf(d.mode).id, m }; who(); m.forEach((q) => open(q.pid)); if (N.mic) dial(); fire('change'); return; }
  }
  const mate = inParty(c); if (!F && !mate) return; // strangers can only ask to be friends
  switch (d.t) {
    case 'iv': N.invites.set(c, Date.now()); fire('invite', c, l.nick || F?.nick, modeOf(d.mode).id, d.n | 0); return;
    case 'no': fire('refused', c); return;
    case 'jn': if ((N.party && N.party.pub) || !N.out || !N.out.has(c) || Date.now() - N.out.get(c) > 90000) return; N.out.delete(c); if (!N.party) N.party = { lead: P.code, mode: N.mode || 'br', m: [me()] }; if (N.party.lead !== P.code) return; if (N.party.m.length >= MAX) { send(c, { t: 'fu' }); return; } if (!inParty(c)) N.party.m.push({ pid: c, ...card(l) }); share(); if (N.mic) dial(); fire('joined', c); return;
    case 'lv': if (mate) drop(c); fire('change'); return;
    case 'ct': { const x = cleanText(d.x); if (!x) return; const to = d.dm ? c : 'party'; if (!d.dm && !mate) return; add(to, l.nick || F?.nick || c, x, false); return; }
    case 'mi': N.talk.set(c, { ...(N.talk.get(c) || {}), on: !!d.on }); if (!d.on) deaf(c); fire('change'); return;
    case 'go': if (mate && N.party.lead === c) { N.party.go = true; fire('go', d.o || {}); } return;
    case 'rd': if (mate && N.party.pub && d.id === N.party.id) N.party.ready.add(c); return;
    case 'g': if (mate) fire('game', c, d); return;
    case 'au': if (mate) play(c, d.a); return;
  }
}
function befriend(c, d) { asked.delete(c); if (!friend(c)) { P.friends.push({ code: c, ...card(d) }); save(); } sent.delete(c); fire('change'); }
// ---- friends
export function ask(code) { const c = cleanCode(code); if (c.length !== 8) return 'Kod 8 ta belgidan iborat bo‘ladi'; if (c === P.code) return 'Bu sizning kodingiz. Do‘stingizning kodini yozing'; if (friend(c)) return 'Bu odam allaqachon do‘stingiz'; if (N.state !== 'on') return 'Hozir internetga ulanmagan'; sent.add(c); if (!send(c, { t: 'fr', ...me() })) { who(); open(c); } setTimeout(() => { if (sent.has(c) && !online(c)) fire('note', `${c}: ulanib bo‘lmadi. Do‘stingiz o‘yinni ochiq tutganini va kodni tekshiring`); }, 14000); return ''; }
export const answer = (c, yes) => { const d = asked.get(c); asked.delete(c); if (!yes || !d) return; befriend(c, d); send(c, { t: 'fo', ...me() }); };
export function unfriend(c) { P.friends = P.friends.filter((f) => f.code !== c); save(); if (!inParty(c)) { const l = N.links.get(c); N.links.delete(c); if (l && l.conn) l.conn.close(); } fire('change'); }
// ---- party
export function invite(c) { if (!isLead()) return 'Faqat guruh boshlig‘i taklif qila oladi'; if (N.party && N.party.m.length >= MAX) return 'Guruhda 4 kishi bor, joy yo‘q'; (N.out = N.out || new Map()).set(c, Date.now()); return send(c, { t: 'iv', mode: N.mode || 'br', n: N.party ? N.party.m.length : 1 }) ? '' : 'Do‘stingiz hozir o‘yinda emas'; }
export function accept(c, yes) { N.invites.delete(c); if (!yes) return send(c, { t: 'no' }); unqueue(); leave(); N.want = c; send(c, { t: 'jn' }); }
export function leave() { N.want = null; if (N.pk) { N.pk = null; tell({ t: 'pkx' }); } if (!N.party) return; cast({ t: 'lv' }); const p = N.party; N.party = null; if (p.pub) for (const q of p.m) if (!friend(q.pid)) N.links.delete(q.pid); hush(); fire('change'); }
export function kick(c) { if (!N.party || !isLead()) return; const rest = N.party.m.filter((q) => q.pid !== c); send(c, { t: 'pt', lead: P.code, mode: 'br', m: rest }); N.party.m = rest; deaf(c); if (rest.length < 2) N.party = null; else share(); fire('change'); }
export function setMode(m) { N.mode = m; if (N.party && isLead()) { N.party.mode = m; share(); } }
/** nickname, fighter or place changed */
export function refresh() { for (const c of N.links.keys()) send(c, hello(0)); if (N.party) { const q = N.party.m.find((m) => m.pid === P.code); if (q) Object.assign(q, me()); } }
export const go = (o) => cast({ t: 'go', o });
// ---- text
function add(to, who, x, mine) { N.chat.push({ to, who, x, mine, t: Date.now() }); if (N.chat.length > 300) N.chat.shift(); fire('chat', to, who, x, mine); }
export function say(to, text) { const x = cleanText(text); if (!x) return ''; if (to === 'party') { if (!N.party) return 'Hozir guruhda hech kim yo‘q'; cast({ t: 'ct', x }); } else if (!send(to, { t: 'ct', x, dm: 1 })) return 'Do‘stingiz hozir o‘yinda emas'; add(to, me().nick, x, true); return ''; }
// ---- voice
export async function mic(on = !N.mic) {
  if (!on) { N.mic = false; cast({ t: 'mi', on: 0 }); for (const k of N.calls.values()) k.close(); N.calls.clear(); if (N.stream) N.stream.getTracks().forEach((t) => t.stop()); N.stream = null; if (rec) { rec.forEach((n) => n.disconnect()); rec = null; } fire('change'); return ''; }
  try { N.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch (e) { return e && e.name === 'NotAllowedError' ? 'Brauzer mikrofonga ruxsat bermadi' : 'Mikrofon topilmadi'; }
  N.mic = true; dial(); record(); fire('change'); return '';
}
function dial() { if (!N.party || !N.stream) return; for (const q of N.party.m) if (q.pid !== P.code && peer && N.links.get(q.pid) && direct(N.links.get(q.pid)) && !N.calls.has(q.pid)) { const k = peer.call(PRE + q.pid, N.stream); if (k) { N.calls.set(q.pid, k); k.on('close', () => { if (N.calls.get(q.pid) === k) N.calls.delete(q.pid); }); } } cast({ t: 'mi', on: 1 }); }
// friends without a direct line hear you through the server: small 12 kHz pieces, only while you speak
const RATE = 12000, mu = (x) => { const a = Math.min(1, Math.abs(x)); return Math.round(Math.sign(x) * Math.log(1 + 255 * a) / 5.545 * 127) + 128; }, un = (b) => { const y = (b - 128) / 127; return Math.sign(y) * (Math.exp(Math.abs(y) * 5.545) - 1) / 255; };
let rec = null, loud = 0;
function record() {
  if (rec || !N.stream) return; try {
    const ac = (N.ac = N.ac || new AudioContext()), src = ac.createMediaStreamSource(N.stream), low = ac.createBiquadFilter(), node = ac.createScriptProcessor(4096, 1, 1), step = ac.sampleRate / RATE; low.type = 'lowpass'; low.frequency.value = 5000; ac.resume();
    node.onaudioprocess = (e) => { const far = N.party ? N.party.m.filter((q) => q.pid !== P.code && !N.calls.has(q.pid) && N.links.get(q.pid)?.srv).map((q) => q.pid) : []; if (!N.mic || !far.length || !up()) return; const x = e.inputBuffer.getChannelData(0); let m = 0; for (let i = 0; i < x.length; i += 4) m += x[i] * x[i]; if (Math.sqrt(m * 4 / x.length) > 0.006) loud = Date.now(); if (Date.now() - loud > 400) return; let o = ''; for (let i = 0; i < x.length; i += step) o += String.fromCharCode(mu(x[i | 0])); tell({ t: 'm', to: far, d: { t: 'au', a: btoa(o) } }); };
    src.connect(low); low.connect(node); node.connect(ac.destination); rec = [src, low, node];
  } catch { /* only direct lines carry the voice then */ }
}
function play(c, a) {
  if (typeof a !== 'string' || a.length > 9000 || N.voices.has(c)) return; const ac = (N.ac = N.ac || new AudioContext()), b = atob(a); if (!b.length) return; if (ac.state !== 'running') ac.resume(); const buf = ac.createBuffer(1, b.length, RATE), x = buf.getChannelData(0); let m = 0; for (let i = 0; i < b.length; i++) { x[i] = un(b.charCodeAt(i)); m = Math.max(m, Math.abs(x[i])); }
  const q = N.talk.get(c) || {}; q.on = true; if (m > 0.05) q.last = Date.now(); if (!q.next || q.next < ac.currentTime || q.next > ac.currentTime + 1) q.next = ac.currentTime + 0.16; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = P.set.voice; s.connect(g); g.connect(ac.destination); s.start(q.next); q.next += buf.duration; q.got = (q.got || 0) + 1; N.talk.set(c, q);
}
function hear(c, s) { deaf(c); const a = new Audio(); a.srcObject = s; a.autoplay = true; a.volume = P.set.voice; a.play().catch(() => { addEventListener('pointerdown', () => a.play().catch(() => {}), { once: true }); }); N.voices.set(c, a); let an = null; try { const ac = (N.ac = N.ac || new AudioContext()), src = ac.createMediaStreamSource(s); an = ac.createAnalyser(); an.fftSize = 512; src.connect(an); } catch { /* only the little light is missing */ } N.talk.set(c, { on: true, an }); fire('change'); }
function deaf(c) { const a = N.voices.get(c); if (a) { a.pause(); a.srcObject = null; N.voices.delete(c); } N.talk.delete(c); const k = N.calls.get(c); if (k) { k.close(); N.calls.delete(c); } }
function hush() { for (const c of [...N.voices.keys(), ...N.calls.keys()]) if (!inParty(c)) deaf(c); }
export const voiceVol = () => { for (const a of N.voices.values()) a.volume = P.set.voice; };
const buf = new Uint8Array(256);
/** is this friend speaking right now? */
export function speaking(c) { const q = N.talk.get(c); if (!q) return false; if (q.an) { q.an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); if (m > 7) q.last = Date.now(); } return Date.now() - (q.last || 0) < 350; }
// ---- upkeep
function poll() { who(); if (!peer || !peer.open) return; for (const c of near()) if (!up() || inParty(c)) open(c); }
setInterval(poll, 6000);
setInterval(() => { if (!ws) return; if (Date.now() - wsHeard > 45000) { const w = ws; w.close(); if (ws === w) w.onclose(); } else if (ws.readyState === 1) ws.send('ping'); }, 15000);
let beat = 0;
setInterval(() => {
  const now = Date.now(); beat++;
  for (const [c, l] of [...N.links]) {
    if (direct(l) || (l.srv && beat % 4 === 0)) send(c, { t: 'pi', s: performance.now() });
    if (l.conn && now - l.direct > (direct(l) ? 12000 : 15000)) { const k = l.conn; l.conn = null; k.close(); gone(c, l); } // the direct line is dead: the server takes over
    if (l.srv && !l.conn && !friend(c) && !inParty(c) && !sent.has(c) && now - l.t > 60000) N.links.delete(c);
  }
}, 2500);
addEventListener('pagehide', () => { cast({ t: 'lv' }); if (peer) peer.destroy(); if (ws) ws.close(); });
