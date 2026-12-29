// Elements: Battle - the look of the game: name, words and backgrounds of the entry screen and the menu, set by the creator for everyone.
import { THREE } from './engine.js';
import { P } from './profile.js';
import { A, savePic, saveLook } from './account.js';
import * as ui from './ui.js';
const { el, btn, field, note, show } = ui, D = window.LOOK0, NAMES = { fire: 'Olov qahramoni', water: 'Suv qahramoni', earth: 'Yer qahramoni', air: 'Shamol qahramoni' }, COLORS = [['', 'Shom'], ['tun', 'Tun'], ['muz', 'Muz'], ['orman', 'O‘rmon'], ['lava', 'Lava']];
// ---- the picture behind the hero in the menu
let tex = null, from = '';
/** the menu picture cut to the window's shape, or null when the 3D shore is shown */
export function menuPicture(w, h) {
  const url = window.LOOK ? window.LOOK.menu : ''; if (url !== from) { from = url; if (tex) tex.dispose(); tex = null; if (url) new THREE.TextureLoader().setCrossOrigin('anonymous').load(url, (t) => { if (from !== url) return t.dispose(); t.colorSpace = THREE.SRGBColorSpace; tex = t; }); }
  if (tex) { const k = (w / h) / (tex.image.width / tex.image.height); tex.repeat.set(Math.min(1, k), Math.min(1, 1 / k)); tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2); } return tex;
}
/** any picture file becomes a JPEG of at most 1600 points and 450 KB */
async function shrink(file) {
  const url = URL.createObjectURL(file); try { const im = new Image(); im.src = url; await im.decode(); let side = 1600; for (let q = 0.85; ; q -= 0.12) { const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = el('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const g = c.getContext('2d'); g.fillStyle = '#0a101d'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', q); if (d.length < 6e5) return d; if (q < 0.5) { q = 0.85; side *= 0.7; } } } finally { URL.revokeObjectURL(url); }
}
// ---- the creator's window
let draft = null;
export function lookWin(b) {
  if (!P.creator) return; const v = (draft = draft || JSON.parse(JSON.stringify(A.look || {}))), g = el('div', 'acc looks'), base = A.base; b.append(el('h3', '', 'Fon va so‘zlar'), el('p', 'hintp', 'Bo‘sh qolgan joyda asl so‘z turadi. “Ko‘rib chiqish” faqat sizga ko‘rsatadi, “Hammaga qo‘llash” esa hamma o‘yinchiga chiqaradi.'));
  const line = (box, n, max, def, get, set) => { const l = el('label'), i = field(get() || '', max, def); i.addEventListener('input', () => set(i.value.trim())); l.append(el('span', '', n), i); box.append(l); };
  const words = el('div', 'acc looks'); words.append(el('h4', '', 'So‘zlar')); line(words, 'O‘yin nomi', 20, D.n, () => v.n, (x) => { v.n = x; }); line(words, 'Nom ostidagi so‘z', 24, D.s, () => v.s, (x) => { v.s = x; }); line(words, 'Pastki yozuv', 40, D.b, () => v.b, (x) => { v.b = x; });
  for (let k = 0; k < 5; k++) line(words, `${k + 1}-maslahat`, 90, D.t[k], () => (v.t || [])[k], (x) => { v.t = v.t || []; while (v.t.length < 5) v.t.push(''); v.t[k] = x; }); for (const e in NAMES) line(words, NAMES[e], 12, D.h[e], () => (v.h || {})[e], (x) => { v.h = { ...v.h, [e]: x }; });
  g.append(el('h4', '', 'Fonlar')); const cs = el('div', 'row wrap'); cs.append(el('span', '', 'Kirish oynasi rangi:')); const all = COLORS.map(([k, n]) => { const q = btn(n, () => { v.c = k; mark(); }); cs.append(q); return [k, q]; }), mark = () => all.forEach(([k, q]) => q.classList.toggle('gold', (v.c || '') === k)); mark(); g.append(cs);
  const pic = (key, n, none) => { const r = el('div', 'row wrap'), im = el('img'), f = el('input'); f.type = 'file'; f.accept = 'image/png,image/jpeg,image/webp'; f.hidden = true; const see = () => { const x = v[key]; im.style.display = x ? '' : 'none'; if (x) im.src = x.startsWith('data:') ? x : base + '/api/pic/' + x; off.style.display = x ? '' : 'none'; st.textContent = x ? '' : none; }, st = el('small'), off = btn('Rasmni olib tashlash', () => { v[key] = ''; see(); }, 'red'); f.addEventListener('change', async () => { if (!f.files[0]) return; try { v[key] = await shrink(f.files[0]); see(); } catch { note('Bu rasm ochilmadi. JPG yoki PNG tanlang', [], 5); } f.value = ''; }); r.append(el('span', '', n), im, st, btn('Rasm tanlash', () => f.click()), off, f); g.append(r); see(); };
  pic('p', 'Kirish oynasi rasmi:', 'rang turibdi'); pic('v', 'Kirish rasmi, telefon tik turganda:', 'yuqoridagi rasm turibdi'); pic('m', 'Menyu foni rasmi:', '3D sohil turibdi'); b.append(g, words);
  const row = el('div', 'row wrap'); let busy = false;
  const send = async (o) => { if (busy) return; busy = true; note('Saqlanmoqda…', [], 2); const q = { ...o }; for (const k of ['p', 'v', 'm']) if (q[k] && q[k].startsWith('data:')) { const r = await savePic(q[k].slice(q[k].indexOf(',') + 1)); if (r.err) { busy = false; return note(r.err, [], 6); } q[k] = r.id; } const r = await saveLook(q); busy = false; if (r.err) return note(r.err, [], 6); draft = null; window.applyLook(A.look, A.base); ui.draw(); show('look'); note('Saqlandi. Endi hamma o‘yinchiga shunday ko‘rinadi', [], 5); };
  row.append(btn('Ko‘rib chiqish', () => { window.applyLook(v, base); show(''); const l = document.getElementById('loading'); l.classList.add('show'); setTimeout(() => { l.classList.remove('show'); note('Menyu ham yangi ko‘rinishda. Hozircha faqat sizga', [['Davom etish', () => show('look'), 'gold'], ['Bekor qilish', () => { draft = null; window.applyLook(A.look, A.base); }]], 40); }, 4000); }), btn('Hammaga qo‘llash', () => send(v), 'gold'), btn('Asl holatga qaytarish', () => note('Hamma so‘z va fonlar aslidagidek bo‘lsinmi? Siz yozganlaringiz o‘chadi.', [['Ha, qaytarish', () => { draft = null; send({}); }, 'red'], ['Yo‘q', () => {}]], 15))); b.append(row);
}
