// The park: an open place where anybody may walk in at any time. Fighting works only on the stone square in the middle.
import { THREE as G, CHEAP } from './engine.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './nature.js';
import { solidBox } from './world.js';
/** half of the square's side, and the height of its floor */
export const HALF = 30, FLOOR = 6;
export const inside = (u, m = 0) => Math.abs(u.x) < HALF - m && Math.abs(u.z) < HALF - m;
export const BOTS = [['Rustam (bot)', 'fire'], ['Barno (bot)', 'water'], ['Botir (bot)', 'earth'], ['Laylo (bot)', 'air']];
const ring = (n, r, kinds, o = 0) => Array.from({ length: n }, (_, i) => { const a = (i + o) / n * 6.2832, d = r + ((i * 37) % 11) - 5; return [kinds[i % kinds.length], Math.round(Math.cos(a) * d * 10) / 10, Math.round(Math.sin(a) * d * 10) / 10, i % 4]; });
export const MAP = { id: '', name: 'Park', rule: 'park', plaza: HALF, bots: 4, lvl: 3, zone: 200, hills: [[1, 0, 0, 105, FLOOR], [0, 150, -60, 60, 14], [0, -150, -80, 70, 18], [0, -130, 110, 55, 10], [0, 140, 120, 60, 12]],
  objs: [...[[-1, -1, 0], [1, -1, 1], [1, 1, 2], [-1, 1, 3]].map(([x, z, e]) => ['torch', x * (HALF + 2.5), z * (HALF + 2.5), e]), ...[-1, 1].flatMap((s) => [['column', s * 4.5, HALF + 4, 0], ['column', s * 4.5, -HALF - 4, 0], ['column', HALF + 4, s * 4.5, 0], ['column', -HALF - 4, s * 4.5, 0]]),
    ...ring(26, 72, ['oak', 'birch', 'oak']).filter((o) => Math.abs(o[1]) > 9), ...ring(44, 98, ['pine', 'oak', 'birch', 'pine'], 0.5), ...ring(40, 122, ['pine', 'oak'], 0.2), ['house', 88, 40, 3], ['villa', -90, 30, 1], ['house', -84, -46, 1], ['tower', 92, -52, 0], ['rock', 58, 58, 1], ['rock', -60, 56, 2]] };
const col = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new G.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new G.BufferAttribute(a, 3)); return g; };
const box = (w, h, d, x, y, z, hex) => col(new G.BoxGeometry(w, h, d).translate(x, y, z), hex);
let made = null;
/** the floor, the glowing border, the benches and the two boards; built once, shown only in the park */
function build() {
  const root = new G.Group(), stone = [], wood = [], y = FLOOR, T = 5, N = HALF * 2 / T;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -HALF + (i + 0.5) * T, z = -HALF + (j + 0.5) * T, k = (i + j) & 1; stone.push(col(new G.PlaneGeometry(T, T).rotateX(-Math.PI / 2).translate(x, y, z), k ? 0xb9b0a0 : 0x9d9586)); }
  for (const s of [-1, 1]) { stone.push(box(HALF * 2 + 1.2, 0.5, 0.6, 0, y - 0.1, s * (HALF + 0.3), 0x7f776a), box(0.6, 0.5, HALF * 2, s * (HALF + 0.3), y - 0.1, 0, 0x7f776a)); }
  stone.push(col(new G.RingGeometry(5.4, 6, 48).rotateX(-Math.PI / 2).translate(0, y + 0.012, 0), 0x5c564c)); // the middle
  for (const [w, d, x, z] of [[7, 10, 0, HALF + 5.6], [7, 10, 0, -HALF - 5.6], [10, 7, HALF + 5.6, 0], [10, 7, -HALF - 5.6, 0]]) stone.push(col(new G.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y + 0.02, z), 0xa49b8b)); // the ways in
  const seat = (x, z, turn) => { const w = turn ? 0.6 : 2.6, d = turn ? 2.6 : 0.6, s = (turn ? x : z) > 0 ? 1 : -1; wood.push(box(w, 0.1, d, x, y + 0.5, z, 0x8a5f38), turn ? box(0.09, 0.5, d, x + s * 0.3, y + 0.85, z, 0x7a5230) : box(w, 0.5, 0.09, x, y + 0.85, z + s * 0.3, 0x7a5230)); for (const q of [-1, 1]) stone.push(turn ? box(0.5, 0.45, 0.2, x, y + 0.22, z + q, 0x6b655b) : box(0.2, 0.45, 0.5, x + q, y + 0.22, z, 0x6b655b)); solidBox(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + 0.5); };
  for (const s of [-1, 1]) for (const o of [-20, -12, 12, 20]) { seat(o, s * (HALF + 6), false); seat(s * (HALF + 6), o, true); }
  const boards = [];
  for (const x of [-13, 13]) { const z = -HALF - 13; for (const s of [-1, 1]) wood.push(box(0.35, 7.4, 0.35, x + s * 5.2, y + 3.7, z, 0x5d4024)); wood.push(box(10.8, 5.4, 0.2, x, y + 4.6, z, 0x4a3320), box(11.4, 0.3, 0.7, x, y + 7.5, z, 0x6b4a2b)); solidBox(x - 5.5, x + 5.5, z - 0.3, z + 0.3, y + 7);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const t = new G.CanvasTexture(c); t.colorSpace = G.SRGBColorSpace; t.anisotropy = 4; const m = new G.Mesh(new G.PlaneGeometry(10.2, 5.1), new G.MeshBasicMaterial({ map: t, toneMapped: false, fog: false })); m.position.set(x, y + 4.6, z + 0.12); root.add(m); boards.push({ c, t }); }
  const add = (l, mat) => { const m = new G.Mesh(mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), mat); m.receiveShadow = !CHEAP; m.castShadow = !CHEAP; root.add(m); };
  add(stone, surface('stone', 0.4, 0.06, { roughness: 0.9 })); add(wood, surface('wood', 0.8, 0.03, { roughness: 0.8 }));
  const wall = mergeGeometries([0, 1, 2, 3].map((i) => new G.PlaneGeometry(HALF * 2, 2.2).translate(0, 1.1, HALF).rotateY(i * Math.PI / 2))), u = { t: { value: 0 } };
  const glow = new G.Mesh(wall, new G.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: G.DoubleSide, vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float t; varying vec2 q; void main(){ float k = clamp(1.0 - q.y, 0.0, 1.0); float a = k * k * (0.42 + 0.08 * sin(q.x * 60.0 + t * 2.0)) + (1.0 - smoothstep(0.0, 0.06, q.y)) * 0.5; gl_FragColor = vec4(vec3(1.0, 0.3, 0.02) * 1.6, min(a * 1.25, 0.95)); }' }));
  glow.position.y = y; root.add(glow); return { root, boards, u };
}
export function openPark(scene) { if (made) closePark(); made = build(); scene.add(made.root); }
export function closePark() { if (!made) return; made.root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); if (o.material.map || o.material.isShaderMaterial) o.material.dispose(); } }); made.root.removeFromParent(); made = null; }
export const tickPark = (t) => { if (made) made.u.t.value = t; };
function sheet(b, title, rows, foot) {
  const g = b.c.getContext('2d'); g.fillStyle = '#101a2a'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#ffc83d'; g.lineWidth = 8; g.strokeRect(8, 8, 1008, 496); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#ffc83d'; g.font = 'bold 52px sans-serif'; g.fillText(title, 512, 56); g.font = 'bold 36px sans-serif';
  rows.forEach(([a, c, hot], i) => { const x = i < 5 ? 48 : 548, y = 132 + (i % 5) * 62; g.fillStyle = hot ? '#ffc83d' : '#eaf1fa'; g.textAlign = 'left'; g.fillText(a, x, y, 340); g.textAlign = 'right'; g.fillText(c, x + 428, y); });
  g.textAlign = 'center'; g.fillStyle = '#9fb2c8'; g.font = '30px sans-serif'; g.fillText(foot, 512, 468, 960); b.t.needsUpdate = true;
}
/** best: [[name, wins, isMe]] of all time, queue: names of those who signed up, now: text about the duel */
export function drawBoards(best, note, queue, now) { if (!made) return; sheet(made.boards[0], 'ENG KO‘P YUTGANLAR', best.slice(0, 10).map(([n, w, m], i) => [`${i + 1}. ${n}`, String(w), m]), note); sheet(made.boards[1], '1 GA 1 JANGGA YOZILGANLAR', queue.slice(0, 10).map(([n, m], i) => [`${i + 1}. ${n}`, '', m]), now); }
