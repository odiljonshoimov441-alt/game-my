// Elements: Battle - menus around the game: friends, invitations, chat, profile, settings.
import { P, save, DEF, GOALS, accLevel, rankOf, cleanName, cleanCode } from './profile.js';
import * as net from './net.js';
import { ELNAME, ELCOL } from './elements.js';
const { N } = net, $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, fn, cls = '') => { const b = el('button', 'sb ' + cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); return b; };
let api = {}, tab = 'party', win = '';
export const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' && a.type !== 'range' && a.type !== 'checkbox'); };
export const windowOpen = () => !!win;

// ------------------------------------------------ notes that slide in: requests, invitations
export function note(text, buttons = [], secs = 6) { const n = el('div', 'note glass'); n.append(el('div', '', text)); const close = () => n.remove(); if (buttons.length) { const r = el('div', 'row'); buttons.forEach(([t, fn, c]) => r.append(btn(t, () => { fn(); close(); }, c))); n.append(r); } $('notes').append(n); setTimeout(close, secs * 1000); return n; }

// ------------------------------------------------ lobby: my card and the friend list
const STATE = { off: 'Internet o‘chiq', connecting: 'Ulanmoqda…', on: 'Onlayn', busy: 'O‘yin boshqa oynada ham ochiq' };
export function draw() {
  const a = accLevel(); $('mynick').textContent = P.nick || 'Nik tanlang'; $('mylvl').textContent = a.l; $('myrank').textContent = rankOf(a.l); $('mycode').textContent = P.code; $('netst').textContent = STATE[N.state]; $('netst').className = 'st ' + N.state;
  const box = $('friends'); box.textContent = '';
  const list = P.friends.slice().sort((x, y) => net.online(y.code) - net.online(x.code));
  if (!list.length) box.append(el('p', 'hintp', 'Hali do‘st yo‘q. Do‘stingiz UID sini pastga yozing yoki o‘z UID ingizni unga yuboring.'));
  for (const f of list) {
    const on = net.online(f.code), l = N.links.get(f.code), r = el('div', 'fr' + (on ? ' on' : '')), t = el('div', 'fn'); t.append(el('b', '', f.nick || f.code), el('small', '', on ? (l.st === 'match' ? 'jangda' : l.n > 1 ? `lobbida, guruhda ${l.n} kishi` : 'lobbida') + (l.ping ? ` · ${l.ping} ms` : '') : 'oflayn')); const dot = el('i', 'dot'); r.append(dot, t);
    if (on) { r.append(btn('💬', () => { tab = f.code; chatOpen(true); }, 'ic')); if (!net.inParty(f.code)) r.append(btn('Taklif', () => { const e = net.invite(f.code); note(e || `${f.nick} ga taklif yuborildi`, [], 3); }, 'gold')); }
    else r.append(btn('✕', () => note(`${f.nick || f.code} do‘stlar ro‘yxatidan o‘chirilsinmi?`, [['O‘chirish', () => net.unfriend(f.code), 'red'], ['Qoldirish', () => {}]], 12), 'ic'));
    box.append(r);
  }
  const rb = $('room'), mine = N.room, guest = N.party && !net.isLead(); rb.textContent = ''; $('roomjoin').style.display = mine ? 'none' : 'flex';
  if (mine) { const r = el('div', 'row code'); r.append(el('span', 'hintp', 'Lobbi kodi:'), el('b', '', mine), btn('Nusxa', () => copy(mine)), btn('Yopish', () => net.closeRoom(), 'red')); rb.append(r, el('p', 'hintp', 'Shu kodni do‘stingizga yuboring.')); }
  else if (!guest) rb.append(btn('Lobbi ochish', () => { const e = net.openRoom(); if (e) note(e, [], 4); }, 'gold'));
  const pb = $('party'); pb.textContent = ''; pb.style.display = N.party ? 'block' : 'none';
  if (N.party) { pb.append(el('h4', '', `Guruh: ${N.party.m.length}/4`)); for (const m of N.party.m) { const r = el('div', 'fr on'), t = el('div', 'fn'); t.append(el('b', '', (m.pid === N.party.lead ? '★ ' : '') + m.nick), el('small', '', `${ELNAME[m.el]} · ${m.lvl}-daraja`)); t.firstChild.style.color = hex(ELCOL[m.el]); r.append(t); if (m.pid !== P.code && !P.friends.some((f) => f.code === m.pid)) r.append(btn('+ do‘st', () => { const e = net.ask(m.pid); note(e || 'Do‘stlik so‘rovi yuborildi', [], 4); })); if (net.isLead() && m.pid !== P.code) r.append(btn('✕', () => net.kick(m.pid), 'ic')); pb.append(r); } pb.append(btn('Guruhdan chiqish', () => net.leave(), 'red')); }
  document.querySelectorAll('.mic').forEach((b) => { b.classList.toggle('on', N.mic); b.title = N.mic ? 'Mikrofon yoniq (V)' : 'Mikrofon o‘chiq (V)'; });
  const lead = net.isLead(), mode = N.party ? N.party.mode : api.mode(); document.querySelectorAll('.mode').forEach((b) => { b.classList.toggle('on', b.dataset.mode === mode); b.disabled = !lead; });
  $('startBtn').disabled = !lead; $('startBtn').textContent = !lead ? 'BOSHLIQNI KUTAMIZ…' : mode === 'duel' ? (N.party ? '1v1 NI BOSHLASH' : 'BOT BILAN 1v1') : N.party ? 'GURUH BILAN BOSHLASH' : 'O‘YINNI BOSHLASH';
  drawChat();
}
// ------------------------------------------------ chat
export function chatOpen(on) { $('chat').classList.toggle('open', on); if (on) { drawChat(); if (document.pointerLockElement) { api.unlock(); document.exitPointerLock(); } setTimeout(() => $('chatin').focus(), 30); } else { $('chatin').blur(); api.lock(); } }
function drawChat() {
  const tabs = $('chattabs'); tabs.textContent = ''; const list = [['party', 'Guruh'], ...P.friends.filter((f) => net.online(f.code) || N.chat.some((c) => c.to === f.code)).map((f) => [f.code, f.nick])]; if (!list.some((t) => t[0] === tab)) tab = 'party';
  for (const [k, n] of list) tabs.append(btn(n, () => { tab = k; drawChat(); $('chatin').focus(); }, k === tab ? 'on' : ''));
  const log = $('chatlog'); log.textContent = ''; const rows = N.chat.filter((c) => c.to === tab).slice(-60); if (!rows.length) log.append(el('p', 'hintp', tab === 'party' ? 'Guruhdagi do‘stlaringizga yozing. Enter bosib yuboring.' : 'Bu do‘stingizga birinchi bo‘lib yozing.'));
  for (const c of rows) { const r = el('div', c.mine ? 'mine' : ''); r.append(el('b', '', c.who + ': '), document.createTextNode(c.x)); log.append(r); } log.scrollTop = 1e6;
}
function flash(to, who, x, mine) { drawChat(); if (mine || $('chat').classList.contains('open')) return; const r = el('div', 'fly'); r.append(el('b', '', who + (to === 'party' ? '' : ' (shaxsiy)') + ': '), document.createTextNode(x)); $('chatfly').append(r); while ($('chatfly').children.length > 5) $('chatfly').firstChild.remove(); setTimeout(() => r.remove(), 8000); if (to !== 'party') tab = to; api.sound('ui'); }
// ------------------------------------------------ windows
export function show(name) { win = name; $('win').classList.toggle('show', !!name); const b = $('winbody'); b.textContent = ''; if (name) ({ profile, settings, nick: firstNick })[name](b); }
function field(value, max, ph) { const i = el('input'); i.maxLength = max; i.value = value; i.placeholder = ph; i.spellcheck = false; i.autocomplete = 'off'; return i; }
function firstNick(b) {
  b.append(el('h3', '', 'Nikingizni tanlang'), el('p', 'hintp', 'Do‘stlaringiz sizni shu nom bilan ko‘radi. Keyin profilda o‘zgartirish mumkin.')); const i = field(P.nick, 16, 'Masalan: Bo‘ron77'), ok = () => { const n = cleanName(i.value); if (n.length < 2) return i.focus(); P.nick = n; save(); net.refresh(); show(''); draw(); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); }); b.append(i, btn('Saqlash', ok, 'gold big')); setTimeout(() => i.focus(), 50);
}
function profile(b) {
  const a = accLevel(), s = P.stats, h = el('div', 'phead'); h.append(el('div', 'plv', a.l)); const t = el('div', 'fn'), i = field(P.nick, 16, 'Nikingiz'); const keep = () => { const n = cleanName(i.value); if (n.length >= 2 && n !== P.nick) { P.nick = n; save(); net.refresh(); draw(); note('Nik saqlandi', [], 2); } }; i.addEventListener('change', keep); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
  const bar = el('div', 'xb'), fill = el('i'); fill.style.width = a.x / a.need * 100 + '%'; bar.append(fill); t.append(i, el('small', '', `${rankOf(a.l)} · ${a.x}/${a.need} tajriba`), bar); h.append(t); b.append(el('h3', '', 'Profil'), h);
  const c = el('div', 'coderow'); c.append(el('span', '', 'Sizning UID: '), el('b', '', P.code), btn('Nusxa olish', () => copy(P.code))); b.append(c, googleBox());
  const g = el('div', 'stats'), pc = (x, y) => (y ? Math.round(x / y * 100) + '%' : '0%'); for (const [n, v] of [['Katta janglar', s.games], ['G‘alabalar', s.wins], ['G‘alaba ulushi', pc(s.wins, s.games)], ['Yengilgan raqiblar', s.kills], ['Eng ko‘p (bitta jangda)', s.best], ['Maxluqlar', s.mons], ['1v1 janglar', s.duels], ['1v1 g‘alabalar', s.duelWins], ['O‘yin vaqti', Math.round(s.time / 60) + ' daq']]) { const d = el('div'); d.append(el('span', '', n), el('b', '', v)); g.append(d); } b.append(g, el('h4', '', `Yutuqlar: ${P.done.length}/${GOALS.length}`));
  const q = el('div', 'goals'); for (const [id, n, d, f, need] of GOALS) { const r = el('div', P.done.includes(id) ? 'ok' : ''); r.append(el('b', '', (P.done.includes(id) ? '✓ ' : '') + n), el('small', '', `${d} (${Math.min(need, f(s))}/${need})`)); q.append(r); } b.append(q);
}
export const copy = (x) => { const done = () => note('Nusxa olindi: ' + x, [], 2.5); const old = () => { const i = el('input'); i.value = x; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); done(); }; if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(x).then(done, old); else old(); };
// Google sign-in: works once the game has a web address and a client id (see DOSTLAR.md)
function googleBox() {
  const d = el('div', 'goog'); if (P.google) { d.append(el('span', '', `Google bilan kirilgan: ${P.google.name}`), btn('Chiqish', () => { P.google = null; save(); show('profile'); })); return d; }
  if (!window.GOOGLE_ID || !/^http/.test(location.protocol)) { d.append(btn('Google bilan kirish', () => note('Google bilan kirish o‘yin internet manziliga joylangandan keyin ishlaydi. Hozircha nik va do‘st kodi yetarli.', [], 7)), el('small', '', 'hali yoqilmagan')); return d; }
  const slot = el('div'); d.append(slot); const run = () => { google.accounts.id.initialize({ client_id: window.GOOGLE_ID, callback: signed }); google.accounts.id.renderButton(slot, { theme: 'filled_blue', text: 'signin_with', locale: 'uz' }); };
  if (window.google && google.accounts) run(); else { const sc = el('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = run; sc.onerror = () => slot.append(el('small', '', 'Google ga ulanib bo‘lmadi')); document.head.append(sc); } return d;
}
async function signed(r) { try { const q = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))), h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('elements-battle:' + q.sub))), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; P.google = { name: cleanName(q.name) }; if (!P.nick) P.nick = cleanName(q.given_name || q.name); if (!P.friends.length) { P.code = Array.from(h.slice(0, 8), (v) => AB[v % AB.length]).join(''); save(); net.restart(); } save(); draw(); show('profile'); } catch { note('Google javobini o‘qib bo‘lmadi', [], 4); } }
function settings(b) {
  b.append(el('h3', '', 'Sozlamalar')); const g = el('div', 'sets'), S = P.set, put = (k, v) => { S[k] = v; save(); api.apply(); };
  const range = (k, n, min, max, step, f) => { const r = el('label'), i = el('input'), o = el('b', '', f(S[k])); i.type = 'range'; Object.assign(i, { min, max, step }); i.value = S[k]; i.addEventListener('input', () => { put(k, +i.value); o.textContent = f(+i.value); }); r.append(el('span', '', n), i, o); g.append(r); }, tick = (k, n) => { const r = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = S[k]; i.addEventListener('change', () => put(k, i.checked)); r.append(el('span', '', n), i); g.append(r); }, pc = (v) => Math.round(v * 100) + '%';
  range('sens', 'Sichqoncha tezligi', 0.2, 3, 0.05, pc); range('ads', 'Nishonda sichqoncha tezligi', 0.2, 2, 0.05, pc); tick('invert', 'Tik yo‘nalishni teskari qilish'); range('fov', 'Ko‘rish kengligi', 55, 95, 1, (v) => v + '°');
  const r = el('label'), sl = el('select'); for (const [v, n] of [['auto', 'Avtomatik'], ['low', 'Past (tez)'], ['mid', 'O‘rta'], ['high', 'Yuqori']]) { const o = el('option', '', n); o.value = v; sl.append(o); } sl.value = S.quality; sl.addEventListener('change', () => put('quality', sl.value)); r.append(el('span', '', 'Grafika sifati'), sl); g.append(r);
  range('shake', 'Kamera silkinishi', 0, 1, 0.05, pc); range('vol', 'Umumiy ovoz', 0, 1, 0.05, pc); range('music', 'Lobbi musiqasi', 0, 1, 0.05, pc); range('voice', 'Do‘stlar ovozi', 0, 1, 0.05, pc); tick('nums', 'Zarba raqamlarini ko‘rsatish'); tick('showFps', 'Kadr tezligini ko‘rsatish');
  b.append(g, btn('Boshlang‘ich holatga qaytarish', () => { P.set = { ...DEF }; save(); api.apply(); show('settings'); }));
}
// ------------------------------------------------ start
export function init(a) {
  api = a; Object.assign(N.h, a.net || {});
  N.h.change = draw; N.h.chat = flash; N.h.ask = (c, d) => { api.sound('ui'); note(`${d.nick} (${c}) sizga do‘st bo‘lmoqchi`, [['Qabul qilish', () => net.answer(c, true), 'gold'], ['Rad etish', () => net.answer(c, false)]], 60); };
  N.h.friend = (c) => note(`${P.friends.find((f) => f.code === c)?.nick} endi do‘stingiz!`, [], 5); N.h.invite = (c, n, mode, k) => { api.sound('level'); note(`${n} sizni ${mode === 'duel' ? '1v1 jangga' : 'katta zonaga'} taklif qilyapti${k > 1 ? ` (guruhda ${k} kishi)` : ''}`, [['Qo‘shilish', () => { api.toLobby(); net.accept(c, true); }, 'gold'], ['Rad etish', () => net.accept(c, false)]], 45); };
  N.h.refused = (c) => note(`${P.friends.find((f) => f.code === c)?.nick} taklifni rad etdi`, [], 4); N.h.joined = (c) => note(`${N.party?.m.find((m) => m.pid === c)?.nick || c} guruhga qo‘shildi`, [], 4); N.h.full = () => note('Guruhda joy qolmagan', [], 4); N.h.kicked = () => note('Siz guruhdan chiqarildingiz', [], 4); N.h.note = (t) => note(t, [], 8);
  $('addin').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); }); const addf = () => { const e = net.ask($('addin').value); note(e || 'So‘rov yuborildi. Do‘stingiz o‘yinni ochib turgan bo‘lsa, unga ko‘rinadi.', [], 5); if (!e) $('addin').value = ''; }; $('addbtn').addEventListener('click', addf); $('addin').addEventListener('keydown', (e) => { if (e.key === 'Enter') addf(); });
  $('embtn').addEventListener('click', () => api.emotes()); $('copybtn').addEventListener('click', () => copy(P.code)); $('mecard').addEventListener('click', () => show('profile')); $('setbtn').addEventListener('click', () => show('settings')); $('pset').addEventListener('click', () => show('settings')); $('winx').addEventListener('click', () => show('')); $('win').addEventListener('pointerdown', (e) => { if (e.target === $('win') && win !== 'nick') show(''); });
  $('chatin').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const x = $('chatin').value; $('chatin').value = ''; const err = net.say(tab, x); if (err && x.trim()) note(err, [], 4); if (api.inMatch()) chatOpen(false); } else if (e.key === 'Escape') chatOpen(false); });
  $('chatbtn').addEventListener('click', () => chatOpen(!$('chat').classList.contains('open'))); $('chatx').addEventListener('click', () => chatOpen(false)); document.querySelectorAll('.mic').forEach((b) => b.addEventListener('click', toggleMic)); document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => { api.setMode(b.dataset.mode); net.setMode(b.dataset.mode); draw(); }));
  const enter = () => { const e = net.enterRoom($('roomin').value); if (e) return note(e, [], 4); note('Lobbiga ulanyapman…', [], 3); $('roomin').value = ''; }; $('roomin').addEventListener('input', (e) => { e.target.value = net.cleanRoom(e.target.value); }); $('roombtn').addEventListener('click', enter); $('roomin').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  draw(); if (!P.nick && !a.quiet) show('nick'); net.start();
}
export async function toggleMic() { const e = await net.mic(); if (e) note(e, [], 5); else note(N.mic ? 'Mikrofon yoqildi. Guruhdagi do‘stlaringiz sizni eshitadi' : 'Mikrofon o‘chirildi', [], 3); }
