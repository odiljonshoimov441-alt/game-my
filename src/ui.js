// Elements: Battle - menus around the game: friends, invitations, chat, profile, settings.
import { MODES, modeOf } from './modes.js';
import { A, find, login, google as googleIn, showKey, leave, cleanCreator, CREATOR_NICK } from './account.js';
import { P, save, cleanKey, DEF, GOALS, accLevel, rankOf, cleanName, cleanCode } from './profile.js';
import * as net from './net.js';
import { ELNAME, ELCOL } from './elements.js';
const { N } = net, $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const btn = (text, fn, cls = '') => { const b = el('button', 'sb ' + cls, text); b.type = 'button'; b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); }); return b; };
let api = {}, tab = 'party', win = '';
export const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' && a.type !== 'range' && a.type !== 'checkbox'); };
export const windowOpen = () => !!win;

// ------------------------------------------------ notes that slide in: requests, invitations
export function note(text, buttons = [], secs = 6) { const n = el('div', 'note glass'); n.append(el('div', '', text)); const close = () => n.remove(); if (buttons.length) { const r = el('div', 'row'); buttons.forEach(([t, fn, c]) => r.append(btn(t, () => { fn(); close(); }, c))); n.append(r); } $('notes').append(n); setTimeout(close, secs * 1000); return n; }

// ------------------------------------------------ lobby: my card and the friend list
const STATE = { off: 'Internet o‘chiq', connecting: 'Ulanmoqda…', on: 'Onlayn', busy: 'O‘yin boshqa oynada ham ochiq' };
export function draw() {
  const a = accLevel(); $('mynick').textContent = P.nick || 'Nik tanlang'; $('mylvl').textContent = a.l; $('myxp').style.width = a.x / a.need * 100 + '%'; $('myrank').textContent = P.creator ? 'Yaratuvchi' : rankOf(a.l); if ($('creatorbtn')) $('creatorbtn').style.display = P.creator ? '' : 'none'; $('mycode').textContent = P.code; $('netst').textContent = STATE[N.state]; $('netst').className = 'st ' + N.state;
  const box = $('friends'); box.textContent = '';
  const list = P.friends.slice().sort((x, y) => net.online(y.code) - net.online(x.code));
  $('frn').textContent = list.length ? `${list.filter((f) => net.online(f.code)).length}/${list.length} onlayn` : ''; if (!list.length) box.append(el('p', 'hintp', 'Hali do‘st yo‘q. Do‘stingizning UID sini pastga yozing.'));
  for (const f of list) {
    const on = net.online(f.code), l = N.links.get(f.code), r = el('div', 'fr' + (on ? ' on' : '')), t = el('div', 'fn'); t.append(el('b', '', f.nick || f.code), el('small', '', on ? (l.st === 'match' ? 'jangda' : l.n > 1 ? `lobbida, guruhda ${l.n} kishi` : 'lobbida') + (l.ping ? ` · ${l.ping} ms` : '') : 'oflayn')); const dot = el('i', 'dot'); r.append(dot, t);
    if (on) { r.append(btn('💬', () => { tab = f.code; chatOpen(true); }, 'ic')); if (!net.inParty(f.code)) r.append(btn('Taklif', () => { const e = net.invite(f.code); note(e || `${f.nick} ga taklif yuborildi`, [], 3); }, 'gold')); }
    else r.append(btn('✕', () => note(`${f.nick || f.code} do‘stlar ro‘yxatidan o‘chirilsinmi?`, [['O‘chirish', () => net.unfriend(f.code), 'red'], ['Qoldirish', () => {}]], 12), 'ic'));
    box.append(r);
  }
  const rb = $('room'), mine = N.room, guest = N.party && !net.isLead(); rb.textContent = ''; $('roomjoin').style.display = mine ? 'none' : 'block';
  if (mine) { const c = el('div', 'cells'); for (const x of mine) c.append(el('b', '', x)); c.title = 'Nusxa olish'; c.addEventListener('click', () => copy(mine)); const r = el('div', 'row wrap'); r.append(btn('Koddan nusxa', () => copy(mine)), btn('Taklif matni', () => copy(inviteText(mine), 'Taklif matnidan nusxa olindi')), btn('Yopish', () => net.closeRoom(), 'red')); rb.append(el('p', 'hintp', 'Shu kodni do‘stingizga yuboring. U kodni yozsa, darhol shu yerda paydo bo‘ladi.'), c, r); }
  else if (!guest) rb.append(btn('Lobbi ochish va kod olish', () => { const e = net.openRoom(); if (e) note(e, [], 4); }, 'gold'));
  const pb = $('party'); pb.textContent = ''; pb.style.display = N.party ? 'block' : 'none';
  if (N.party) { pb.append(el('h4', '', `Guruh: ${N.party.m.length}/4`)); for (const m of N.party.m) { const r = el('div', 'fr on'), t = el('div', 'fn'); t.append(el('b', '', (m.pid === N.party.lead ? '★ ' : '') + m.nick), el('small', '', `${ELNAME[m.el]} · ${m.lvl}-daraja`)); t.firstChild.style.color = hex(ELCOL[m.el]); r.append(t); if (m.pid !== P.code && !P.friends.some((f) => f.code === m.pid)) r.append(btn('+ do‘st', () => { const e = net.ask(m.pid); note(e || 'Do‘stlik so‘rovi yuborildi', [], 4); })); if (net.isLead() && m.pid !== P.code) r.append(btn('✕', () => net.kick(m.pid), 'ic')); pb.append(r); } for (let i = N.party.m.length; i < 4; i++) pb.append(el('div', 'slot', 'Bo‘sh joy')); pb.append(btn('Guruhdan chiqish', () => net.leave(), 'red')); }
  document.querySelectorAll('.mic').forEach((b) => { b.classList.toggle('on', N.mic); b.title = N.mic ? 'Mikrofon yoniq (V)' : 'Mikrofon o‘chiq (V)'; });
  const lead = net.isLead(), mode = N.party ? N.party.mode : api.mode(); document.querySelectorAll('.mode').forEach((b) => { b.classList.toggle('on', b.dataset.mode === mode); b.disabled = !lead; });
  $('startBtn').disabled = !lead; $('startBtn').textContent = !lead ? 'BOSHLIQNI KUTAMIZ…' : mode === 'duel' ? (N.party ? '1 GA 1 NI BOSHLASH' : 'BOT BILAN 1 GA 1') : N.party ? 'GURUH BILAN BOSHLASH' : 'O‘YINNI BOSHLASH'; $('modetxt').textContent = mode === 'map' && lead && api.map() ? `Tanlangan xarita: ${api.map().name}` : modeOf(mode).about;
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
export function show(name) { win = name; $('win').classList.toggle('show', !!name); const b = $('winbody'); b.textContent = ''; if (name) (WINS[name])(b); }
const WINS = { profile, settings, nick: firstNick, leave: leaving }; let tryCode = async () => false;
export const addWin = (name, f) => { WINS[name] = f; }, onCode = (f) => { tryCode = f; };
/** a nickname box also takes the creator's code; returns the reason why a name cannot be used */
const codeLike = (t) => cleanCreator(t).length === 16 && /^[A-Z0-9\s-]+$/.test(t.trim()), nickBad = (n) => (n.toLowerCase() === CREATOR_NICK && !P.creator ? 'Bu nik yaratuvchi uchun band' : '');
export function field(value, max, ph) { const i = el('input'); i.maxLength = max; i.value = value; i.placeholder = ph; i.spellcheck = false; i.autocomplete = 'off'; return i; }
function firstNick(b) {
  b.append(el('h3', '', 'Nikingizni tanlang'), el('p', 'hintp', 'Do‘stlaringiz sizni shu nom bilan ko‘radi. Keyin profilda o‘zgartirish mumkin.')); const i = field(P.nick, 24, 'Masalan: Bo‘ron77'), ok = async () => { if (codeLike(i.value)) { if (!(await tryCode(i.value))) note('Bu kod noto‘g‘ri', [], 4); return; } const n = cleanName(i.value); if (n.length < 2) return i.focus(); if (nickBad(n)) return note(nickBad(n), [], 5); P.nick = n; save(); net.refresh(); show(''); draw(); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); }); b.append(i, btn('Saqlash', ok, 'gold big'), accountBox(true)); setTimeout(() => i.focus(), 50);
}
function profile(b) {
  const a = accLevel(), s = P.stats, h = el('div', 'phead'); h.append(el('div', 'plv', a.l)); const t = el('div', 'fn'), i = field(P.nick, 24, 'Nikingiz'); const keep = async () => { if (codeLike(i.value)) { if (!(await tryCode(i.value))) note('Bu kod noto‘g‘ri', [], 4); return; } const n = cleanName(i.value); if (nickBad(n)) { i.value = P.nick; return note(nickBad(n), [], 5); } if (n.length >= 2 && n !== P.nick) { P.nick = n; save(); net.refresh(); draw(); note('Nik saqlandi', [], 2); } }; i.addEventListener('change', keep); i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
  const bar = el('div', 'xb'), fill = el('i'); fill.style.width = a.x / a.need * 100 + '%'; bar.append(fill); t.append(i, el('small', '', `${rankOf(a.l)} · ${a.x}/${a.need} tajriba`), bar); h.append(t); b.append(el('h3', '', 'Profil'), h);
  const c = el('div', 'coderow'); c.append(el('span', '', 'Sizning UID: '), el('b', '', P.code), btn('Nusxa olish', () => copy(P.code))); b.append(c, accountBox(), btn('Hisobdan chiqish', () => show('leave'), 'wide'));
  const g = el('div', 'stats'), pc = (x, y) => (y ? Math.round(x / y * 100) + '%' : '0%'); for (const [n, v] of [['Janglar', s.games], ['G‘alabalar', s.wins], ['G‘alaba ulushi', pc(s.wins, s.games)], ['Yengilgan raqiblar', s.kills], ['Eng ko‘p (bitta jangda)', s.best], ['Maxluqlar', s.mons], ['Eng uzoq to‘lqin', s.wave], ['1 ga 1 g‘alabalar', `${s.duelWins}/${s.duels}`], ['Jamoa g‘alabalari', s.teamWins], ['O‘yin vaqti', Math.round(s.time / 60) + ' daq']]) { const d = el('div'); d.append(el('span', '', n), el('b', '', v)); g.append(d); } b.append(g, el('h4', '', `Yutuqlar: ${P.done.length}/${GOALS.length}`));
  const q = el('div', 'goals'); for (const [id, n, d, f, need] of GOALS) { const r = el('div', P.done.includes(id) ? 'ok' : ''); r.append(el('b', '', (P.done.includes(id) ? '✓ ' : '') + n), el('small', '', `${d} (${Math.min(need, f(s))}/${need})`)); q.append(r); } b.append(q);
}
const inviteText = (code) => `Elements Battle o‘ynaymizmi? ${/^https?:/.test(location.protocol) && !/localhost|127\./.test(location.host) ? location.origin + '/?lobbi=' + code : A.site ? A.site + '/?lobbi=' + code : ''}\nLobbi kodi: ${code}`;
export const copy = (x, msg) => { const done = () => note(msg || 'Nusxa olindi: ' + x, [], 2.5); const old = () => { const i = el('input'); i.value = x; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); done(); }; if (navigator.clipboard && isSecureContext) navigator.clipboard.writeText(x).then(done, old); else old(); };
// ---- the account: Google, or a secret key that opens the same player on another computer
function changed(text) { net.restart(); api.account(); draw(); show(''); note(text, [], 6); if (!P.nick) show('nick'); }
function leaving(b) {
  const k = showKey(P.key), out = btn('Hisobdan chiqish', async () => { out.disabled = true; const e = await leave(); out.disabled = false; if (e) return note(`Hisob saqlanmadi, shuning uchun chiqilmadi. ${e}`, [], 7); changed('Hisobdan chiqdingiz. Yangi nik yozing yoki boshqa hisobni oching'); }, 'red wide');
  b.append(el('h3', '', 'Hisobdan chiqasizmi?'), el('p', 'hintp', P.google ? 'Bu hisob Google bilan bog‘langan. Keyin shu Google bilan yoki quyidagi kalit bilan qaytasiz.' : 'Avval kalitni saqlab qo‘ying. Bu hisobga faqat shu kalit bilan qaytasiz.'));
  const r = el('div', 'row wrap'); r.append(el('code', '', k), btn('Kalitdan nusxa olish', () => copy(k, 'Hisob kalitidan nusxa olindi'), 'gold')); b.append(r, el('p', 'hintp', 'Daraja, yutuqlar va do‘stlar hisobda saqlanib qoladi.'), out, btn('Qolish', () => show('profile'), 'wide'));
}
function accountBox(first) {
  const d = el('div', 'acc'); d.append(el('h4', '', first ? 'Eski hisobingiz bormi?' : 'Hisob'));
  const g = el('div', 'row'); d.append(g); if (P.google && !first) g.append(el('span', 'ok2', `✓ Google bilan bog‘langan: ${P.google.name}. Boshqa kompyuterda ham shu Google bilan kiring.`));
  else { g.append(el('small', '', 'Server tekshirilmoqda…')); find().then(() => { g.textContent = ''; if (!A.base) g.append(el('small', '', 'O‘yin serveriga ulanmagan. Hisob hozir faqat shu brauzerda saqlanadi.')); else if (!A.google) g.append(el('small', '', 'Google bilan kirish hali yoqilmagan, hisob kaliti ishlaydi.')); else if (!/^http/.test(location.protocol)) g.append(btn('Google bilan kirish', () => open(A.base)), el('small', '', 'saytda ochiladi')); else googleButton(g); }); }
  if (!first) { const r = el('div', 'row'), k = el('code', '', '•••• •••• •••• •••• ••••'); r.append(el('span', '', 'Hisob kaliti:'), k, btn('Ko‘rsatish', () => { k.textContent = showKey(P.key); }), btn('Nusxa', () => copy(showKey(P.key), 'Hisob kalitidan nusxa olindi'))); d.append(r, el('p', 'hintp', 'Bu kalit bilan boshqa kompyuterda shu hisobni ochasiz. Uni yashirin saqlang: kim bilsa, hisobingizga kira oladi.')); }
  const r = el('div', 'row'), i = field('', 26, 'Hisob kaliti'), go = async () => { if (cleanKey(i.value) === P.key) return note('Bu shu hisobning o‘z kaliti', [], 4); const e = await login(i.value); if (e) return note(e, [], 5); changed(`Hisob ochildi. Xush kelibsiz, ${P.nick || 'jangchi'}!`); }; i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); r.append(i, btn('Hisobni ochish', go)); d.append(r); return d;
}
function googleButton(box) {
  const slot = el('div'); box.append(slot); const run = () => { google.accounts.id.initialize({ client_id: A.google, callback: async (r) => { const q = await googleIn(r.credential); if (q.err) return note(q.err, [], 5); changed(q.old ? `Eski hisobingiz qaytdi: ${P.nick}` : 'Hisobingiz Google bilan bog‘landi'); } }); google.accounts.id.renderButton(slot, { theme: 'filled_blue', text: 'signin_with', locale: 'uz' }); };
  if (window.google && google.accounts) run(); else { const sc = el('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = run; sc.onerror = () => slot.append(el('small', '', 'Google ga ulanib bo‘lmadi')); document.head.append(sc); }
}
function settings(b) {
  b.append(el('h3', '', 'Sozlamalar')); const g = el('div', 'sets'), S = P.set, put = (k, v) => { S[k] = v; save(); api.apply(); };
  const range = (k, n, min, max, step, f) => { const r = el('label'), i = el('input'), o = el('b', '', f(S[k])); i.type = 'range'; Object.assign(i, { min, max, step }); i.value = S[k]; i.addEventListener('input', () => { put(k, +i.value); o.textContent = f(+i.value); }); r.append(el('span', '', n), i, o); g.append(r); }, tick = (k, n) => { const r = el('label'), i = el('input'); i.type = 'checkbox'; i.checked = S[k]; i.addEventListener('change', () => put(k, i.checked)); r.append(el('span', '', n), i); g.append(r); }, pc = (v) => Math.round(v * 100) + '%';
  range('sens', 'Sichqoncha tezligi', 0.2, 3, 0.05, pc); range('ads', 'Nishonda sichqoncha tezligi', 0.2, 2, 0.05, pc); tick('invert', 'Tik yo‘nalishni teskari qilish'); range('fov', 'Ko‘rish kengligi', 55, 95, 1, (v) => v + '°');
  const r = el('label'), sl = el('select'); for (const [v, n] of [['auto', 'Avtomatik'], ['low', 'Past (tez)'], ['mid', 'O‘rta'], ['high', 'Yuqori']]) { const o = el('option', '', n); o.value = v; sl.append(o); } sl.value = S.quality; sl.addEventListener('change', () => put('quality', sl.value)); r.append(el('span', '', 'Grafika sifati'), sl); g.append(r);
  range('shake', 'Kamera silkinishi', 0, 1, 0.05, pc); range('vol', 'Umumiy ovoz', 0, 1, 0.05, pc); range('music', 'Lobbi musiqasi', 0, 1, 0.05, pc); range('voice', 'Do‘stlar ovozi', 0, 1, 0.05, pc); tick('nums', 'Zarba raqamlarini ko‘rsatish'); tick('showFps', 'Kadr tezligini ko‘rsatish');
  b.append(g, btn('Boshlang‘ich holatga qaytarish', () => { P.set = { ...DEF }; save(); api.apply(); show('settings'); }));
}
const MIC = { map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>', zone: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>', island: '<path d="M2 18c3-2 5 2 8 0s5 2 8 0 3 0 4 0M5 15c2-4 5-6 8-6s5 2 6 6M12 9c0-3 1-5 3-6M15 3c2 0 4 1 5 3M15 3c-2-1-4 0-5 2"/>', bolt: '<path d="M13 2 5 14h6l-1 8 9-13h-6z"/>', team: '<circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500M15.500 14c3.500-.4 6.500 1.800 6.500 6"/>', beast: '<path d="M4 4l4 4h8l4-4v9c0 5-4 8-8 8s-8-3-8-8zM9 13h.01M15 13h.01M9 17l1.500-1 1.500 1 1.500-1 1.500 1"/>', duel: '<path d="M4 4l13 13M20 4 7 17M14 20l6-6M4 14l6 6M17 17l3 3M7 17l-3 3"/>' };
// ------------------------------------------------ start
export function init(a) {
  api = a; Object.assign(N.h, a.net || {}); N.h.account = () => api.account();
  for (const m of MODES) { const b = el('button', 'mode'), t = el('span', '', m.name); b.type = 'button'; b.dataset.mode = m.id; b.innerHTML = `<svg viewBox="0 0 24 24">${MIC[m.icon]}</svg>`; b.append(t, el('small', '', m.sub)); $('modes').append(b); }
  $('keysbtn').addEventListener('click', () => $('keys').classList.toggle('show')); $('keys').addEventListener('click', () => $('keys').classList.remove('show')); $('fullbtn').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); });
  N.h.change = draw; N.h.chat = flash; N.h.ask = (c, d) => { api.sound('ui'); note(`${d.nick} (${c}) sizga do‘st bo‘lmoqchi`, [['Qabul qilish', () => net.answer(c, true), 'gold'], ['Rad etish', () => net.answer(c, false)]], 60); };
  N.h.friend = (c) => note(`${P.friends.find((f) => f.code === c)?.nick} endi do‘stingiz!`, [], 5); N.h.invite = (c, n, mode, k) => { api.sound('level'); note(`${n} sizni «${modeOf(mode).name}» rejimiga taklif qilyapti${k > 1 ? ` (guruhda ${k} kishi)` : ''}`, [['Qo‘shilish', () => { api.toLobby(); net.accept(c, true); }, 'gold'], ['Rad etish', () => net.accept(c, false)]], 45); };
  N.h.refused = (c) => note(`${P.friends.find((f) => f.code === c)?.nick} taklifni rad etdi`, [], 4); N.h.joined = (c) => note(`${N.party?.m.find((m) => m.pid === c)?.nick || c} guruhga qo‘shildi`, [], 4); N.h.full = () => note('Guruhda joy qolmagan', [], 4); N.h.kicked = () => note('Siz guruhdan chiqarildingiz', [], 4); N.h.note = (t) => note(t, [], 8);
  $('addin').addEventListener('input', (e) => { e.target.value = cleanCode(e.target.value); }); const addf = () => { const e = net.ask($('addin').value); note(e || 'So‘rov yuborildi. Do‘stingiz o‘yinni ochib turgan bo‘lsa, unga ko‘rinadi.', [], 5); if (!e) $('addin').value = ''; }; $('addbtn').addEventListener('click', addf); $('addin').addEventListener('keydown', (e) => { if (e.key === 'Enter') addf(); });
  $('embtn').addEventListener('click', () => api.emotes()); $('copybtn').addEventListener('click', () => copy(P.code)); $('mecard').addEventListener('click', () => show('profile')); $('setbtn').addEventListener('click', () => show('settings')); $('pset').addEventListener('click', () => show('settings')); $('winx').addEventListener('click', () => show('')); $('win').addEventListener('pointerdown', (e) => { if (e.target === $('win') && win !== 'nick') show(''); });
  $('chatin').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const x = $('chatin').value; $('chatin').value = ''; const err = net.say(tab, x); if (err && x.trim()) note(err, [], 4); if (api.inMatch()) chatOpen(false); } else if (e.key === 'Escape') chatOpen(false); });
  $('chatbtn').addEventListener('click', () => chatOpen(!$('chat').classList.contains('open'))); $('chatx').addEventListener('click', () => chatOpen(false)); document.querySelectorAll('.mic').forEach((b) => b.addEventListener('click', toggleMic)); document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => { if (b.dataset.mode === 'map') return show('maps'); api.setMode(b.dataset.mode); net.setMode(b.dataset.mode); draw(); }));
  const enter = () => { const e = net.enterRoom($('roomin').value); if (e) return note(e, [], 4); note('Lobbiga ulanyapman…', [], 4); $('roomin').value = ''; }; $('roomin').addEventListener('input', (e) => { e.target.value = net.cleanRoom(e.target.value); }); $('roombtn').addEventListener('click', enter); $('roomin').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter(); });
  draw(); if (!P.nick && !a.quiet) show('nick'); net.start();
  const code = net.cleanRoom(new URLSearchParams(location.search).get('lobbi') || ''); if (code.length === 6) { history.replaceState(null, '', location.pathname); const t0 = Date.now(), go = setInterval(() => { if (N.state !== 'off' && !win) { clearInterval(go); $('roomin').value = code; enter(); } else if (Date.now() - t0 > 120000) clearInterval(go); }, 500); } // opened from an invitation link
}
export async function toggleMic() { const e = await net.mic(); if (e) note(e, [], 5); else note(N.mic ? 'Mikrofon yoqildi. Guruhdagi do‘stlaringiz sizni eshitadi' : 'Mikrofon o‘chirildi', [], 3); }
