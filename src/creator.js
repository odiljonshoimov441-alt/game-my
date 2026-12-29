// Elements: Battle - windows for creators and for the maps they made: the maps list, the creator's section, the powers in a match.
import * as ui from './ui.js';
import { A, find, listMaps, getMap, delMap, saveRules, enlist, isCreatorCode, CREATOR_NICK, moveAll, atOld } from './account.js';
import { RULE, RULES, baseRule, cleanMap, drafts, dropDraft, freshMap } from './maps.js';
import { P, save, cleanName } from './profile.js';
import * as net from './net.js';
import { lookWin } from './look.js';
const { el, btn, field, note, show, addWin } = ui; let api = {};
const about = (m) => `${RULE[m.rule] || ''}${m.n !== undefined ? ` · ${m.n} narsa` : ''}`;
/** a: { edit(map), choose(map) } */
export function initCreator(a) {
  api = a; addWin('maps', mapsWin); addWin('creator', creatorWin); addWin('look', lookWin); addWin('cnick', nickWin); ui.onCode(async (text) => { if (!(await isCreatorCode(text))) return false; code = text; show('cnick'); return true; });
  const b = btn('Yaratuvchi', () => show('creator'), 'gold'); b.id = 'creatorbtn'; document.getElementById('topbar').prepend(b);
}
let code = '';
function nickWin(b) {
  const i = field(P.nick, 16, 'Nikingiz'), go = async () => { const n = cleanName(i.value); if (n.toLowerCase() !== CREATOR_NICK) return note('Bu nik yaratuvchiniki emas. Nikni tekshirib, qayta yozing', [], 5); const e = await enlist(code, n); if (e) return note(e, [], 6); P.nick = n; save(); net.refresh(); ui.draw(); show('creator'); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); b.append(el('h3', '', 'Kod to‘g‘ri'), el('p', 'hintp', 'Endi yaratuvchi nikini yozing.'), i, btn('Davom etish', go, 'gold big')); setTimeout(() => i.focus(), 50);
}
function mapRow(m, buttons) { const r = el('div', 'fr on map'), t = el('div', 'fn'); t.append(el('b', '', m.name), el('small', '', about(m))); r.append(t, ...buttons); return r; }
async function open(id) { const r = await getMap(id), m = r.err ? null : cleanMap(r.map); if (!m) note(r.err || 'Xarita ochilmadi', [], 5); return m; }
const pick = async (m) => { const q = m.data || await open(m.id); if (q) { api.choose(q); show(''); if (!net.N.party) return document.getElementById('startBtn').click(); note(`Xarita tanlandi: ${q.name}. Endi guruh bilan boshlang`, [], 4); } };
/** the player's own maps: drafts of this browser together with what the server keeps */
function myMaps(box, server, back) {
  box.textContent = ''; const mine = drafts().filter((d) => !server.some((m) => m.id === d.id && !m.mine)), rest = server.filter((m) => m.mine && !mine.some((d) => d.id === m.id));
  for (const m of mine) { const s = server.find((q) => q.id === m.id); box.append(mapRow({ ...m, name: m.name + (s && s.pub ? ' · hammaga ochiq' : ''), n: m.objs.length }, [btn('O‘ynash', () => pick({ data: cleanMap(m) }), 'gold'), btn('Tahrirlash', () => api.edit(m)), btn('✕', () => kill(m, back), 'ic')])); }
  for (const m of rest) box.append(mapRow({ ...m, name: m.name + (m.pub ? ' · hammaga ochiq' : '') }, [btn('O‘ynash', () => pick(m), 'gold'), btn('Tahrirlash', async () => { const q = await open(m.id); if (q) api.edit({ ...q, pub: !!m.pub }); }), btn('✕', () => kill(m, back), 'ic')]));
  if (!box.children.length) box.append(el('p', 'hintp', 'Siz hali xarita yaratmagansiz.'));
}
const kill = (m, back) => note(`«${m.name}» butunlay o‘chirilsinmi? Qaytarib bo‘lmaydi.`, [['O‘chirish', async () => { if (m.id) { const r = await delMap(m.id); if (r.err) return note(r.err, [], 5); } if (m.key) dropDraft(m.key); show(back); }, 'red'], ['Qoldirish', () => {}]], 15);
const newMap = () => btn('+ O‘zim yarataman', () => api.edit(freshMap()), 'gold big');
function mapsWin(b) {
  const all = el('div', 'maps'), my = el('div', 'maps'); all.append(el('p', 'hintp', 'Yuklanmoqda…'));
  b.append(el('h3', '', 'Workspace'), el('p', 'hintp', 'Tayyor xaritani tanlang yoki o‘zingiz yarating. Do‘stlaringiz bilan ham o‘ynasa bo‘ladi.'), newMap(), el('h4', '', 'Hamma uchun xaritalar'), all, el('h4', '', 'Mening xaritalarim'), my); myMaps(my, [], 'maps');
  listMaps().then((r) => { all.textContent = ''; const list = r.maps || []; for (const m of list) if (m.pub && !m.mine) all.append(mapRow({ ...m, name: (m.top ? '★ ' : '') + m.name }, [btn('O‘ynash', () => pick(m), 'gold'), ...(P.creator ? [btn('✕', () => kill(m, 'maps'), 'ic')] : [])])); if (!all.children.length) all.append(el('p', 'hintp', r.err || 'Hozircha xarita yo‘q. Birinchi bo‘lib yarating!')); myMaps(my, list, 'maps'); });
}
function creatorWin(b) {
  if (!P.creator) return b.append(el('h3', '', 'Bu bo‘lim yaratuvchi uchun')); b.append(el('h3', '', 'Siz yaratuvchi bo‘limidasiz'), el('p', 'hintp', 'Jangda B tugmasi yaratuvchi kuchlarini ochadi. Avatar uchun R ni istagan payt bosing. Darajangiz 99, to‘rttala unsur va hamma kuch ochiq.'));
  const w = el('div', 'acc'), box = el('div', 'maps'); w.append(el('h4', '', 'Workspace: xaritalarim'), newMap(), box, el('p', 'hintp', 'Boshqa o‘yinchilarning yomon xaritasini Workspace oynasidagi ✕ bilan o‘chira olasiz.')); b.append(w); myMaps(box, [], 'creator'); listMaps().then((r) => { if (r.maps) myMaps(box, r.maps, 'creator'); });
  const lk = el('div', 'acc'); lk.append(el('h4', '', 'Fon va so‘zlar'), el('p', 'hintp', 'O‘yin nomi, kirish oynasi, menyu foni va qahramonlar ismi.'), btn('O‘zgartirish', () => show('look'), 'gold')); b.append(lk);
  const mv = el('div', 'acc'), st = el('p', 'hintp', atOld() ? 'Bu eski manzil. Ko‘chirish tugmasi yangi manzildagi shu bo‘limda.' : 'Eski manzildagi (game-my) hamma hisob, o‘yinlar tarixi, xarita va qoralamani shu yerga nusxalaydi. Eski manzilda hech narsa o‘chmaydi, qayta bosish ham zararsiz.'); mv.append(el('h4', '', 'Eski manzildan ko‘chirish'), st);
  if (!atOld()) { const c = P.ccode ? null : field('', 24, 'Yaratuvchi kodi'), go = btn('Ko‘chirishni boshlash', async () => { go.disabled = true; const e = await moveAll(c ? c.value : '', (t) => { st.textContent = t; }); if (e) st.textContent = e; go.disabled = false; }, 'gold'); if (c) mv.append(c); mv.append(go); } b.append(mv);
  const g = el('div', 'acc'), s = el('div', 'sets'), v = {}; g.append(el('h4', '', 'O‘yin sozlamalari (hamma o‘yinchi uchun)'), s);
  for (const [k, n] of RULES) { const c = window.CONFIG[k], l = el('label'), i = el('input'), o = el('b'); v[k] = A.rules[k] ?? baseRule(k); i.type = 'range'; Object.assign(i, { min: c.min, max: c.max, step: c.step }); i.value = v[k]; const say = () => { o.textContent = +v[k].toFixed(2); o.style.color = v[k] === baseRule(k) ? '' : '#ffc83d'; }; i.addEventListener('input', () => { v[k] = +i.value; say(); }); say(); l.append(el('span', '', n), i, o); s.append(l); }
  const send = async (o, t) => { const r = await saveRules(o); note(r.err || t, [], 5); if (!r.err) show('creator'); }, row = el('div', 'row wrap'); row.append(btn('Hammaga qo‘llash', () => send(v, 'Saqlandi. Yangi janglar shu sozlamalar bilan boshlanadi'), 'gold'), btn('Asl holatga qaytarish', () => send({}, 'Asl sozlamalar qaytdi'))); g.append(row); b.append(g);
}
