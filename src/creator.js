// Elements: Battle - windows for creators and for the maps they made: the maps list, the creator's section, the powers in a match.
import * as ui from './ui.js';
import { A, find, listMaps, getMap, delMap, saveRules, enlist, isCreatorCode, CREATOR_NICK } from './account.js';
import { RULE, RULES, baseRule, cleanMap, drafts, dropDraft, freshMap } from './maps.js';
import { P, save, cleanName } from './profile.js';
import * as net from './net.js';
const { el, btn, field, note, show, addWin } = ui; let api = {};
const about = (m) => `${RULE[m.rule] || ''}${m.n !== undefined ? ` · ${m.n} narsa` : ''}`;
/** a: { edit(map), choose(map) } */
export function initCreator(a) {
  api = a; addWin('maps', mapsWin); addWin('creator', creatorWin); addWin('cnick', nickWin); ui.onCode(async (text) => { if (!(await isCreatorCode(text))) return false; code = text; show('cnick'); return true; });
  const b = btn('Yaratuvchi', () => show('creator'), 'gold'); b.id = 'creatorbtn'; document.getElementById('topbar').prepend(b);
}
let code = '';
function nickWin(b) {
  const i = field(P.nick, 16, 'Nikingiz'), go = async () => { const n = cleanName(i.value); if (n.toLowerCase() !== CREATOR_NICK) return note('Bu nik yaratuvchiniki emas. Nikni tekshirib, qayta yozing', [], 5); const e = await enlist(code, n); if (e) return note(e, [], 6); P.nick = n; save(); net.refresh(); ui.draw(); show('creator'); };
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); b.append(el('h3', '', 'Kod to‘g‘ri'), el('p', 'hintp', 'Endi yaratuvchi nikini yozing.'), i, btn('Davom etish', go, 'gold big')); setTimeout(() => i.focus(), 50);
}
function mapRow(m, buttons) { const r = el('div', 'fr on map'), t = el('div', 'fn'); t.append(el('b', '', m.name), el('small', '', about(m))); r.append(t, ...buttons); return r; }
async function open(id) { const r = await getMap(id), m = r.err ? null : cleanMap(r.map); if (!m) note(r.err || 'Xarita ochilmadi', [], 5); return m; }
function mapsWin(b) {
  b.append(el('h3', '', 'Yaratilgan xaritalar'), el('p', 'hintp', 'Xaritani tanlang, keyin lobbida o‘yinni boshlang. Do‘stlaringiz bilan ham o‘ynasa bo‘ladi.')); const box = el('div', 'maps'); box.append(el('p', 'hintp', 'Yuklanmoqda…')); b.append(box);
  const pick = async (m) => { const q = m.data || await open(m.id); if (q) { api.choose(q); show(''); note(`Xarita tanlandi: ${q.name}`, [], 3); } };
  listMaps().then((r) => { box.textContent = ''; const list = (r.maps || []).filter((m) => m.pub); for (const m of list) box.append(mapRow(m, [btn('Tanlash', () => pick(m), 'gold')])); if (P.creator) for (const d of drafts()) if (!list.some((m) => m.id === d.id)) box.append(mapRow({ ...d, name: d.name + ' (faqat sizda)', n: d.objs.length }, [btn('Tanlash', () => pick({ data: cleanMap(d) }), 'gold')])); if (!box.children.length) box.append(el('p', 'hintp', r.err || 'Hali ochiq xarita yo‘q.')); });
}
function creatorWin(b) {
  if (!P.creator) return b.append(el('h3', '', 'Bu bo‘lim yaratuvchi uchun')); b.append(el('h3', '', 'Siz yaratuvchi bo‘limidasiz'), el('p', 'hintp', 'Jangda B tugmasi yaratuvchi kuchlarini ochadi. Avatar uchun R ni istagan payt bosing.'));
  const w = el('div', 'acc'); w.append(el('h4', '', 'Workspace: xaritalarim'), btn('+ Yangi xarita yaratish', () => api.edit(freshMap()), 'gold')); const box = el('div', 'maps'); w.append(box); b.append(w);
  const draw = (server) => {
    box.textContent = ''; const mine = drafts(), rest = server.filter((m) => m.mine && !mine.some((d) => d.id === m.id));
    const kill = (m) => note(`«${m.name}» butunlay o‘chirilsinmi? Qaytarib bo‘lmaydi.`, [['O‘chirish', async () => { if (m.id) { const r = await delMap(m.id); if (r.err) return note(r.err, [], 5); } if (m.key) dropDraft(m.key); show('creator'); }, 'red'], ['Qoldirish', () => {}]], 15);
    for (const m of mine) { const s = server.find((q) => q.id === m.id); box.append(mapRow({ ...m, name: m.name + (s && s.pub ? ' · hammaga ochiq' : ''), n: m.objs.length }, [btn('Tahrirlash', () => api.edit(m), 'gold'), btn('✕', () => kill(m), 'ic')])); }
    for (const m of rest) box.append(mapRow({ ...m, name: m.name + (m.pub ? ' · hammaga ochiq' : '') }, [btn('Tahrirlash', async () => { const q = await open(m.id); if (q) api.edit({ ...q, pub: !!m.pub }); }, 'gold'), btn('✕', () => kill(m), 'ic')])); if (!box.children.length) box.append(el('p', 'hintp', 'Hali xarita yo‘q.'));
  }; draw([]); listMaps().then((r) => { if (r.maps) draw(r.maps); });
  const g = el('div', 'acc'), s = el('div', 'sets'), v = {}; g.append(el('h4', '', 'O‘yin sozlamalari (hamma o‘yinchi uchun)'), s);
  for (const [k, n] of RULES) { const c = window.CONFIG[k], l = el('label'), i = el('input'), o = el('b'); v[k] = A.rules[k] ?? baseRule(k); i.type = 'range'; Object.assign(i, { min: c.min, max: c.max, step: c.step }); i.value = v[k]; const say = () => { o.textContent = +v[k].toFixed(2); o.style.color = v[k] === baseRule(k) ? '' : '#ffc83d'; }; i.addEventListener('input', () => { v[k] = +i.value; say(); }); say(); l.append(el('span', '', n), i, o); s.append(l); }
  const send = async (o, t) => { const r = await saveRules(o); note(r.err || t, [], 5); if (!r.err) show('creator'); }, row = el('div', 'row wrap'); row.append(btn('Hammaga qo‘llash', () => send(v, 'Saqlandi. Yangi janglar shu sozlamalar bilan boshlanadi'), 'gold'), btn('Asl holatga qaytarish', () => send({}, 'Asl sozlamalar qaytdi'))); g.append(row); b.append(g);
}
