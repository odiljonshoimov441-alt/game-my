// Elements: Battle - the workspace: an empty island where a creator shapes the ground and puts things on it.
import { THREE, clamp, input } from './engine.js';
import { H, WATER, loadMap, fillMap, reshapeMap } from './world.js';
import { KIND, RULE, LAND, MAX_OBJ, MAX_HILL, BEASTS, GOODS, cleanMap, cleanTitle, keepDraft } from './maps.js';
import { ELNAME, ELCOL, EL } from './elements.js';
import { A, saveMap } from './account.js';
import { P } from './profile.js';
import * as ui from './ui.js';
const G = THREE, { el, btn } = ui, r1 = (v) => Math.round(v * 10) / 10, $ = (id) => document.getElementById(id);
const LANDS = { up: ['Tepalik', 'Yerni ko‘taradi. Bosib turing'], down: ['Chuqur / ko‘l', 'Yerni pasaytiradi, chuqurlashsa suv chiqadi'], flat: ['Tekislash', 'Bosgan joyingiz balandligida tekislaydi'] };
const SIZE = { house: [8, 7], villa: [12, 9], store: [20, 12], wall: [8, 1] };
/** ctx: { scene, camera, canvas, mesh(kind), beast(kind), play(map), exit() } */
export function makeEditor(ctx) {
  const E = { on: false, m: null, key: '', pub: false, tool: 'up', rot: 0, size: 18, x: 0, z: 30, yaw: Math.PI, pitch: -0.75, dist: 90 }, at = new G.Vector3(), ray = new G.Raycaster(), mouse = { x: 0, y: 0, over: false, turn: false, press: false, lx: 0, ly: 0 }, marks = new G.Group(), shown = new Map(); let undo = [], brushT = 0, level = 0, changedLand = false, dirtyT = 0, saving = false, count = null, hint = null;
  const line = (n, color, w = 1) => { const g = new G.BufferGeometry(); g.setAttribute('position', new G.BufferAttribute(new Float32Array(n * 3), 3)); const l = new G.Line(g, new G.LineBasicMaterial({ color, transparent: true, opacity: w, depthTest: false })); l.frustumCulled = false; l.renderOrder = 9; marks.add(l); return l; };
  marks.visible = false; ctx.scene.add(marks); const ring = line(65, 0xffd24a), zone = line(129, 0xffffff, 0.8), things = new G.Group(); marks.add(things);
  const lay = (l, pts) => { const p = l.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const q = pts[Math.min(i, pts.length - 1)]; p.setXYZ(i, q[0], Math.max(H(q[0], q[1]), WATER) + 0.25, q[1]); } p.needsUpdate = true; };
  const circle = (x, z, r, n) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r]);
  const drawZone = () => lay(zone, circle(0, 0, E.m.zone, 128));
  // ---- loot, monsters and starting points are drawn as signs while editing
  function signs() {
    const want = new Set(E.m.objs.map((o) => o.join())); for (const [k, s] of shown) if (!want.has(k)) { things.remove(s.o); if (s.end) s.end(); shown.delete(k); }
    for (const o of E.m.objs) { const k = o.join(); let s = shown.get(k); if (!s) { const [n] = o; if (GOODS.includes(n)) s = { o: ctx.mesh(n) }; else if (BEASTS.includes(n)) { const b = ctx.beast(n); s = { o: b.root, end: () => b.dispose(), b }; } else if (n === 'blue' || n === 'red') { const m = new G.Mesh(new G.CylinderGeometry(0.9, 0.9, 7, 20, 1, true), new G.MeshBasicMaterial({ color: n === 'blue' ? 0x3f8cff : 0xff5a4a, transparent: true, opacity: 0.55, side: G.DoubleSide })); m.position.y = 3.5; const g = new G.Group(); g.add(m); s = { o: g, end: () => { m.geometry.dispose(); m.material.dispose(); } }; } else continue; things.add(s.o); shown.set(k, s); } s.o.position.set(o[1], Math.max(H(o[1], o[2]), WATER - 0.1) + (o[0] === 'wyvern' ? 3 : 0), o[2]); s.o.rotation.y = -o[3] * 1.5708; }
  }
  const snap = () => { undo.push(JSON.stringify([E.m.hills, E.m.objs])); if (undo.length > 60) undo.shift(); };
  const changed = () => { dirtyT = 1; if (count) count.textContent = `${E.m.objs.length}/${MAX_OBJ} narsa · ${E.m.hills.length}/${MAX_HILL} yer ishlovi`; };
  const rebuild = () => { fillMap(E.m); signs(); drawZone(); changed(); };
  function back() { const s = undo.pop(); if (!s) return ui.note('Ortga qaytariladigan ish yo‘q', [], 2); const [h, o] = JSON.parse(s), land = JSON.stringify(h) !== JSON.stringify(E.m.hills); E.m.hills = h; E.m.objs = o; if (land) loadMap(E.m); rebuild(); }
  const draft = () => { if (!keepDraft({ ...E.m, key: E.key, pub: E.pub })) ui.note('Brauzer xaritani saqlab qola olmadi', [], 4); };
  // ---- what the mouse points at
  function aim() {
    if (!mouse.over) return false; ray.setFromCamera(mouse, ctx.camera); const o = ray.ray.origin, d = ray.ray.direction; let t = 1;
    for (let i = 0; i < 500 && t < 1200; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, h = Math.max(H(x, z), WATER), gap = y - h; if (gap < 0.05) { at.set(x, h, z); return Math.hypot(x, z) < LAND - 1; } t += Math.max(0.04, gap * 0.4); } return false;
  }
  const near = () => { let b = -1, bd = 1e9; E.m.objs.forEach((o, i) => { const d = Math.hypot(o[1] - at.x, o[2] - at.z); if (d < KIND[o[0]].r + 1 && d < bd) { bd = d; b = i; } }); return b; };
  function stroke() {
    const m = E.m, type = E.tool === 'flat' ? 1 : 0, r = E.size, last = m.hills[m.hills.length - 1], d = last ? Math.hypot(last[1] - at.x, last[2] - at.z) : 1e9, add = (E.tool === 'up' ? 1 : -1) * Math.max(0.5, r * 0.045);
    if (last && last[0] === type && last[3] === r && d < r * (type ? 0.35 : 0.25) && changedLand) { if (type) return; last[4] = r1(clamp(last[4] + add, -30, 60)); reshapeMap(m, last[1], last[2], r); }
    else { if (m.hills.length >= MAX_HILL) { mouse.press = false; return ui.note('Yer ishlovi chegaraga yetdi. Kattaroq cho‘tka bilan ishlang yoki ortga qayting', [], 4); } m.hills.push([type, r1(at.x), r1(at.z), r, r1(type ? level : add)]); reshapeMap(m, at.x, at.z, r); }
    changedLand = true; changed();
  }
  function act() {
    if (LANDS[E.tool]) { snap(); changedLand = false; level = at.y; mouse.press = true; brushT = 0; return; }
    if (E.tool === 'erase') { const i = near(); if (i < 0) return; snap(); E.m.objs.splice(i, 1); return rebuild(); }
    if (E.m.objs.length >= MAX_OBJ) return ui.note(`Bitta xaritaga ${MAX_OBJ} tagacha narsa sig‘adi`, [], 4); snap(); E.m.objs.push([E.tool, r1(at.x), r1(at.z), E.rot]); rebuild();
  }
  // ---- mouse
  const c = ctx.canvas, put = (e) => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; };
  c.addEventListener('pointerdown', (e) => { if (!E.on) return; if (document.activeElement && document.activeElement !== c) document.activeElement.blur(); put(e); mouse.over = true; if (e.button !== 0) { mouse.turn = true; mouse.lx = e.clientX; mouse.ly = e.clientY; } else if (aim()) act(); try { c.setPointerCapture(e.pointerId); } catch { /* a synthetic click */ } });
  c.addEventListener('pointermove', (e) => { if (!E.on) return; put(e); mouse.over = true; if (mouse.turn) { E.yaw -= (e.clientX - mouse.lx) * 0.005; E.pitch = clamp(E.pitch - (e.clientY - mouse.ly) * 0.004, -1.5, -0.12); mouse.lx = e.clientX; mouse.ly = e.clientY; } });
  c.addEventListener('pointerleave', () => { mouse.over = false; });
  addEventListener('pointerup', () => { if (!E.on) return; mouse.turn = false; if (mouse.press) { mouse.press = false; if (changedLand) rebuild(); else undo.pop(); } });
  // ---- the panel
  function panel() {
    const L = $('edtools'), R = $('edset'); L.textContent = ''; R.textContent = ''; const all = [], pick = (t) => { E.tool = t; all.forEach(([b, k]) => b.classList.toggle('on', k === t)); size.style.display = LANDS[t] ? 'grid' : 'none'; hint.textContent = LANDS[t] ? LANDS[t][1] : t === 'erase' ? 'O‘chiriladigan narsani bosing' : t === 'torch' ? `Bosib qo‘ying. R: unsurni almashtirish (${ELNAME[EL[E.rot]]})` : 'Bosib qo‘ying. R: burish'; };
    const add = (box, k, n) => { const b = btn(n, () => pick(k)); all.push([b, k]); box.append(b); }, group = (n) => { L.append(el('h5', '', n)); const d = el('div', 'edg'); L.append(d); return d; };
    const land = group('Yer'); for (const k in LANDS) add(land, k, LANDS[k][0]); const size = el('label', 'eds'), si = el('input'), so = el('b', '', E.size + ' m'); si.type = 'range'; Object.assign(si, { min: 6, max: 70, step: 2 }); si.value = E.size; si.addEventListener('input', () => { E.size = +si.value; so.textContent = E.size + ' m'; }); size.append(el('span', '', 'Cho‘tka'), si, so); L.append(size);
    for (const g of new Set(Object.values(KIND).map((k) => k.g))) { const d = group(g); for (const k in KIND) if (KIND[k].g === g) add(d, k, KIND[k].n); } const er = group('Tuzatish'); add(er, 'erase', 'O‘chirish'); er.append(btn('Ortga (Ctrl+Z)', back));
    hint = $('edhint'); E.pick = pick; pick(E.tool);
    const name = el('input'); name.value = E.m.name; name.maxLength = 28; name.addEventListener('change', () => { E.m.name = cleanTitle(name.value); name.value = E.m.name; changed(); }); const f = (n, x) => { const l = el('label', 'edf'); l.append(el('span', '', n), x); R.append(l); return l; }; f('Xarita nomi', name);
    const rule = el('select'); for (const k in RULE) { const o = el('option', '', RULE[k]); o.value = k; rule.append(o); } rule.value = E.m.rule; f('O‘yin turi', rule);
    const num = (k, n, min, max) => { const i = el('input'), b = el('b', '', E.m[k]); i.type = 'range'; Object.assign(i, { min, max, step: 1 }); i.value = E.m[k]; i.addEventListener('input', () => { E.m[k] = +i.value; b.textContent = i.value; if (k === 'zone') drawZone(); changed(); }); const l = f(n, i); l.append(b); l.classList.add('rng'); return l; };
    const bots = num('bots', 'Botlar', 0, 60); num('lvl', 'Boshlang‘ich daraja', 1, 8); num('zone', 'Zona kattaligi (m)', 30, 280); const about = el('p', 'hintp'); R.append(about);
    const showRule = () => { const k = E.m.rule; bots.style.display = k === 'free' || k === 'last' ? '' : 'none'; about.textContent = { free: 'Vaqt va g‘olib yo‘q. Yiqilgan jangchi 4 soniyada qaytadi.', last: 'Hamma osmondan tushadi, zona torayadi, oxirgi tirik jangchi yutadi.', team: '5 ga 5, 30 ochkogacha. Ko‘k va qizil boshlanish joylarini qo‘ying.', wave: 'Botlarsiz, 10 ta to‘lqin.' }[k]; }; rule.addEventListener('change', () => { E.m.rule = rule.value; showRule(); changed(); }); showRule();
    count = el('p', 'hintp'); R.append(count); const pub = el('input'); pub.type = 'checkbox'; pub.checked = E.pub; const pl = f('Hammaga ko‘rinsin', pub); pl.classList.add('chk'); pub.addEventListener('change', () => { E.pub = pub.checked; changed(); });
    R.append(btn('Sinab ko‘rish', () => { draft(); ctx.play(cleanMap(E.m)); }, 'gold wide'), btn('Saqlash', save, 'wide'), btn('Workspace dan chiqish', () => { draft(); ctx.exit(); }, 'wide')); changed(); dirtyT = 0;
  }
  async function save() {
    if (saving) return; saving = true; const m = cleanMap(E.m), key = E.key; draft(); const r = await saveMap(m, E.pub); saving = false;
    if (r.err) return ui.note(`Xarita shu brauzerda saqlandi, lekin saytga chiqmadi: ${r.err}`, [], 7);
    if (E.key === key) { E.m.id = r.id; draft(); } else keepDraft({ ...m, id: r.id, key, pub: E.pub }); ui.note(E.pub ? 'Saqlandi. Endi xarita hammaga ko‘rinadi' : 'Saqlandi. Hozircha faqat sizga ko‘rinadi', [], 5);
  }
  return {
    E, get map() { return E.m; },
    open(m) { if (m) { E.m = cleanMap(m); E.key = m.key || Math.random().toString(36).slice(2, 12); E.pub = !!m.pub; undo = []; } loadMap(E.m); E.on = true; input.free = true; marks.visible = true; rebuild(); panel(); mouse.press = mouse.turn = false; },
    close() { E.on = false; input.free = false; marks.visible = false; mouse.press = false; },
    get focus() { return { x: E.x, z: E.z }; },
    step(dt) {
      const k = (c) => (input.held(c) ? 1 : 0), ctrl = k('ControlLeft') || k('ControlRight'), v = E.dist * (k('ShiftLeft') ? 1.7 : 0.75) * dt, f = ctrl ? 0 : k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'), s = ctrl ? 0 : k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'); E.x += (Math.sin(E.yaw) * f - Math.cos(E.yaw) * s) * v; E.z += (Math.cos(E.yaw) * f + Math.sin(E.yaw) * s) * v; const q = Math.hypot(E.x, E.z); if (q > LAND) { E.x *= LAND / q; E.z *= LAND / q; }
      E.yaw += (k('KeyQ') - k('KeyE')) * 1.6 * dt; if (input.wheel) { E.dist = clamp(E.dist * Math.pow(1.13, input.wheel), 14, 420); input.wheel = 0; } if (input.pressed('KeyR')) { E.rot = (E.rot + 1) % 4; E.pick(E.tool); } if (input.pressed('KeyX') || input.pressed('Delete')) E.pick('erase'); if (ctrl && input.pressed('KeyZ')) back();
      if (mouse.press && (brushT -= dt) <= 0) { brushT = 0.07; if (aim()) stroke(); } if (dirtyT > 0 && (dirtyT -= dt) <= 0) draft();
    },
    draw(dt, t) {
      const cy = Math.max(H(E.x, E.z), WATER), c = ctx.camera, h = Math.cos(E.pitch); c.fov = 55; c.position.set(E.x - Math.sin(E.yaw) * h * E.dist, cy - Math.sin(E.pitch) * E.dist, E.z - Math.cos(E.yaw) * h * E.dist); c.position.y = Math.max(c.position.y, H(c.position.x, c.position.z) + 1.5, 1); c.lookAt(E.x, cy, E.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
      for (const s of shown.values()) if (s.b) s.b.update(dt, { speed: 0, t, atk: 0, move: '', dead: false });
      ring.visible = aim(); if (!ring.visible) return; let x = at.x, z = at.z, n = E.tool, rot = E.rot; ring.material.color.set(n === 'erase' ? 0xff5a4a : n === 'torch' ? ELCOL[EL[rot]] : 0xffd24a); if (n === 'erase') { const i = near(); if (i >= 0) [n, x, z, rot] = E.m.objs[i]; }
      if (SIZE[n]) { let [w, d] = SIZE[n]; if (rot & 1) [w, d] = [d, w]; w /= 2; d /= 2; const p = [], cs = [[-w, -d], [w, -d], [w, d], [-w, d], [-w, -d]]; for (let i = 0; i < 4; i++) for (let k = 0; k < 14; k++) p.push([x + cs[i][0] + (cs[i + 1][0] - cs[i][0]) * k / 14, z + cs[i][1] + (cs[i + 1][1] - cs[i][1]) * k / 14]); p.push([x - w, z - d]); if (n !== 'wall') { const [a, b] = [[0, -1], [1, 0], [0, 1], [-1, 0]][rot]; p.push([x, z], [x + a * (w + 3), z + b * (d + 3)]); } lay(ring, p); }
      else lay(ring, circle(x, z, LANDS[n] ? E.size : n === 'erase' ? 1 : KIND[n].r, 64));
    },
  };
}
