// Elements: Battle - the island. Terrain, forests, villages, temple, water, collision grid.
import { THREE, clamp, lerp, CHEAP, glow, fx } from './engine.js';
import { makeTextures, surface, groundMat, makeSkyDome, makeWater, makeForest, makeGrass, makeRain, U as SKYU, SUN } from './nature.js';
import { ELCOL, EL } from './elements.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const G = THREE;
export const ISL = 520;

// ---- deterministic noise (own stream: world generation never touches the gameplay rng) ----------
let _s = 90210;
const wr = () => { _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ (_s >>> 15), _s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (ix, iz) => { let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function vn(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz); const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, o) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vn(x * f, z * f); n += a; f *= 2; a *= 0.5; } return s / n; }

export const SITES = [
  { id: 'temple', name: 'Unsur ibodatxonasi', x: 30, z: -20, r: 62, n: 0 },
  { id: 'bazaar', name: 'Bozor', x: 270, z: 40, r: 58, n: 10 },
  { id: 'port', name: 'Port', x: -30, z: 335, r: 54, n: 9 },
  { id: 'west', name: "G'arbiy qishloq", x: -300, z: -50, r: 52, n: 9 },
  { id: 'north', name: "Shimol qal'asi", x: -80, z: -310, r: 48, n: 8 },
  { id: 'factory', name: 'Zavod', x: 225, z: 255, r: 54, n: 6 },
  { id: 'hill', name: "Tog' ovuli", x: -225, z: 235, r: 44, n: 7 },
];
const LAKES = [{ x: 150, z: -175, r: 62, depth: 22 }, { x: -150, z: -130, r: 86, depth: 34 }];

function H0(x, z) {
  const d = Math.hypot(x, z) / ISL;
  const n = fbm(x * 0.0032 + 7.3, z * 0.0032 + 3.1, 5), n2 = fbm(x * 0.011 + 1.7, z * 0.011 + 9.4, 3);
  let h = 12 + (n - 0.5) * 78 + (n2 - 0.5) * 9;
  const mask = 1 - sm(0.68, 0.97, d);
  h = h * mask + (1 - mask) * -16;
  for (const l of LAKES) { const dd = Math.hypot(x - l.x, z - l.z) / l.r; if (dd < 1.4) h -= l.depth * (1 - sm(0.35, 1.4, dd)); }
  return h;
}
SITES.forEach((s) => { s.h = Math.max(5.5, H0(s.x, s.z)); });
/** the duel arena: a stone ring on its own small island, far out at sea */
export const ARENA = { x: 425, z: -425, r: 27, h: 5 };
export function H(x, z) {
  const ax = x - ARENA.x, az = z - ARENA.z, ad = ax * ax + az * az; if (ad < 8100) { const d = Math.sqrt(ad); return d < 44 ? ARENA.h : lerp(ARENA.h, -16, sm(44, 90, d + (vn(x * 0.07, z * 0.07) - 0.5) * 14 * sm(44, 50, d))); }
  let h = H0(x, z);
  for (const s of SITES) { const dd = Math.hypot(x - s.x, z - s.z); if (dd < s.r * 1.5) h = lerp(h, s.h, 1 - sm(s.r * 0.85, s.r * 1.5, dd)); }
  return h;
}
/** solid floors that are not terrain: the temple's round steps */
export function stepAt(x, z) { if (x > 380 && z < -380) return Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 1.5 ? ARENA.h + 0.3 : -1e9; const T = SITES[0], d = Math.hypot(x - T.x, z - T.z); return d < 4.9 ? T.h + 2.1 : d < 7.6 ? T.h + 1.4 : d < 10.1 ? T.h + 0.7 : -1e9; }
export const WATER = -0.05;
const slopeAt = (x, z) => Math.hypot(H(x + 2, z) - H(x - 2, z), H(x, z + 2) - H(x, z - 2)) / 4;
const siteDist = (x, z) => { let m = 1e9; for (const s of SITES) m = Math.min(m, Math.hypot(x - s.x, z - s.z) / s.r); return m; };

// ---- collision grid -----------------------------------------------------------------------------
const CELL = 12, grid = new Map();
const key = (i, j) => i * 100003 + j;
function addCollider(c) {
  const x0 = Math.floor(c.x0 / CELL), x1 = Math.floor(c.x1 / CELL), z0 = Math.floor(c.z0 / CELL), z1 = Math.floor(c.z1 / CELL);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
}
const circ = (x, z, r, top) => addCollider({ t: 0, x, z, r, top, x0: x - r, x1: x + r, z0: z - r, z1: z + r });
const aabb = (x0, x1, z0, z1, top) => addCollider({ t: 1, x0, x1, z0, z1, top });
export const dyn = []; // temporary circles: earth walls { x, z, r, top, until }
const near = [];
function collect(x, z) { near.length = 0; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = grid.get(key(i, j)); if (a) for (const c of a) if (!near.includes(c)) near.push(c); } return near; }
/** push a circle out of everything solid; returns true if it moved */
export function resolve(p, r, y) {
  let hit = false;
  for (const c of collect(p.x, p.z)) {
    if (y > c.top) continue;
    if (c.t === 0) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m) { const k = d > 1e-4 ? (m - d) / d : 0; p.x += dx * k; p.z += d > 1e-4 ? dz * k : m; hit = true; } }
    else { const qx = clamp(p.x, c.x0, c.x1), qz = clamp(p.z, c.z0, c.z1), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz); if (d < r) { if (d > 1e-4) { p.x += dx / d * (r - d); p.z += dz / d * (r - d); } else { const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b); if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r; } hit = true; } }
  }
  for (const c of dyn) { if (y > c.top) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); hit = true; } }
  return hit;
}
/** is a point inside something solid? (projectiles) */
export function solidAt(x, y, z) {
  for (const c of collect(x, z)) { if (y > c.top) continue; if (c.t === 0) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true; } else if (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1) return true; }
  for (const c of dyn) if (y < c.top && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) return true;
  return false;
}

// ---- geometry helpers -------------------------------------------------------------------------
const colorize = (geo, hex, jitter = 0) => {
  const c = new G.Color(hex); if (jitter) { c.offsetHSL(0, 0, (wr() - 0.5) * jitter); }
  const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new G.BufferAttribute(a, 3)); return geo;
};
const box = (w, h, d, x, y, z, hex, jit = 0.06, ry = 0) => { const g = new G.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return colorize(g.toNonIndexed(), hex, jit); };
const cyl = (r0, r1, h, seg, x, y, z, hex, jit = 0.05) => { const g = new G.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); return colorize(g.toNonIndexed(), hex, jit); };
const stdMat = (o = {}) => new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, flatShading: true, ...o });

export const lootPts = [];
export function buildWorld(scene, renderer) {
  makeTextures();
  _s = 90210; grid.clear(); lootPts.length = 0;
  const root = new G.Group(); scene.add(root);
  // ---- sky + light
  const sky = makeSkyDome(); root.add(sky);
  const hemi = new G.HemisphereLight(0xcfe3ff, 0x5a5236, 0.35); root.add(hemi);
  const sun = new G.DirectionalLight(0xffecc8, 3.4); sun.position.copy(SUN).multiplyScalar(130);
  if (!CHEAP) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 10; c.far = 300; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.16; }
  root.add(sun); root.add(sun.target);
  scene.fog = new G.FogExp2(0xb4c8da, 0.0016);
  const pm = new G.PMREMGenerator(renderer), envScene = new G.Scene(); envScene.add(new G.Mesh(sky.geometry, sky.material)); let env = null;
  const bakeEnv = () => { sky.material.uniforms.disc.value = 0; const n = pm.fromScene(envScene, 0.02, 1, 3000); sky.material.uniforms.disc.value = 1; if (env) env.dispose(); env = n; scene.environment = n.texture; };

  // ---- terrain
  const SIZE = 1260, SEG = CHEAP ? 160 : 420, geo = new G.PlaneGeometry(SIZE, SIZE, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) pos.setY(i, H(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals(); const nor = geo.attributes.normal, wts = new Float32Array(pos.count * 4), hgt = new Float32Array(pos.count);
  const C = (h) => new G.Color(h), sand = C(0xc4b184), seabed = C(0x8a8263), g1 = C(0x4a6428), g2 = C(0x6d8238), dry = C(0x8f8648), rock = C(0x837b70), dirt = C(0x7d6446), tmp = new G.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nor.getY(i);
    if (y < -0.1) tmp.copy(seabed).lerp(C(0x4b5a55), clamp(-y / 10, 0, 1));
    else if (y < 1.6) tmp.copy(sand).lerp(g1, sm(1.0, 1.7, y) * 0.0);
    else { tmp.copy(g1).lerp(g2, vn(x * 0.05, z * 0.05)); tmp.lerp(dry, sm(0.55, 0.8, vn(x * 0.021 + 40, z * 0.021)) * 0.7); tmp.lerp(sand, 1 - sm(1.6, 3.2, y)); }
    const rk = Math.max(Math.hypot(x - ARENA.x, z - ARENA.z) < 46 ? 1 : 0, sm(38, 52, y) * 0.85, sm(0.1, 0.26, slope)), sd = siteDist(x, z), pt = sm(0.56, 0.72, vn(x * 0.09 + 11, z * 0.09)) * 0.75, di = clamp(Math.max(sd < 0.95 ? (1 - sm(0.5, 0.95, sd)) * (0.55 + vn(x * 0.13, z * 0.13)) : 0, y > 3 ? pt : 0), 0, 1), sa = 1 - sm(1.3, 3, y + (vn(x * 0.2, z * 0.2) - 0.5) * 1.6);
    tmp.lerp(dirt, di * 0.8); tmp.lerp(rock, rk); { const g = (1 - sa) * (1 - di) * (1 - rk); wts.set([g, (1 - sa) * di * (1 - rk), rk, sa * (1 - rk)], i * 4); } hgt[i] = y;
    const j = 0.88 + 0.24 * vn(x * 0.35, z * 0.35); col[i * 3] = tmp.r * j; col[i * 3 + 1] = tmp.g * j; col[i * 3 + 2] = tmp.b * j;
  }
  geo.setAttribute('color', new G.BufferAttribute(col, 3));
  geo.setAttribute('wts', new G.BufferAttribute(wts, 4));
  const terrain = new G.Mesh(geo, groundMat()); terrain.receiveShadow = !CHEAP; root.add(terrain);
  const W1 = SEG + 1, hf = new Uint16Array(pos.count); for (let i = 0; i < pos.count; i++) hf[i] = G.DataUtils.toHalfFloat(hgt[i]);
  const hTex = new G.DataTexture(hf, W1, W1, G.RedFormat, G.HalfFloatType); hTex.magFilter = hTex.minFilter = G.LinearFilter; hTex.needsUpdate = true;
  const water = makeWater(hTex, SIZE * W1 / SEG); root.add(water);
  const gs = { y: 0, g: 0, c: [0, 0, 0] }, sample = (x, z) => { const u = clamp((x / SIZE + 0.5) * SEG, 0, SEG - 1.001), v = clamp((z / SIZE + 0.5) * SEG, 0, SEG - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W1 + i, p = hgt[k], q = hgt[k + 1], r = hgt[k + W1], t = hgt[k + W1 + 1]; gs.y = a + b < 1 ? p + (q - p) * a + (r - p) * b : t + (r - t) * (1 - a) + (q - t) * (1 - b); const n = (b > 0.5 ? k + W1 : k) + (a > 0.5 ? 1 : 0); gs.g = wts[n * 4] * (siteDist(x, z) < 0.5 ? 0.7 : 1); gs.c[0] = col[n * 3]; gs.c[1] = col[n * 3 + 1]; gs.c[2] = col[n * 3 + 2]; return gs; };

  // ---- houses (merged by material)
  const walls = [], roofs = [], trims = [], floors = [], glass = [], base = [];
  const WALLC = [0xd8c7a4, 0xc9b690, 0xe0d6c0, 0xb9a98a, 0xcfc4b0], ROOFC = [0x9a4a38, 0x7b3f33, 0x5f6a74, 0x8a5a3a, 0x6d4a44];
  function house(cx, cz, w, d, hgt, door, big) {
    const y0 = H(cx, cz), t = 0.35, top = y0 + hgt, wc = WALLC[(wr() * WALLC.length) | 0], rc = ROOFC[(wr() * ROOFC.length) | 0], dw = 2.0;
    const seg = (x0, x1, z0, z1) => { walls.push(box(x1 - x0, hgt, z1 - z0, (x0 + x1) / 2, y0 + hgt / 2, (z0 + z1) / 2, wc, 0.04)); aabb(x0, x1, z0, z1, top); };
    const hx = w / 2, hz = d / 2;
    const side = (axis, sign, len) => { // wall along an axis, with a door gap if this is the door side
      const isDoor = door === (axis === 'x' ? (sign > 0 ? 1 : 3) : (sign > 0 ? 2 : 0));
      const c = axis === 'x' ? cz : cx, half = len / 2, a = c - half, b = c + half, gap0 = c - dw / 2 + (wr() - 0.5) * (len - dw - 3), gap1 = gap0 + dw;
      const place = (s0, s1) => axis === 'x' ? seg(cx + sign * hx - t / 2, cx + sign * hx + t / 2, s0, s1) : seg(s0, s1, cz + sign * hz - t / 2, cz + sign * hz + t / 2);
      if (!isDoor) { place(a, b); if (len > 5) { const wx = (a + b) / 2; const wy = y0 + 1.6; for (const o of len > 7.5 ? [-0.24, 0.24] : [0]) { const q = wx + o * len, f = sign * ((axis === 'x' ? hx : hz) + t / 2), pt = (w1, h1, a1, dy, dq, c) => (axis === 'x' ? box(a1, h1, w1, cx + f, wy + dy, q + dq, c, 0.05) : box(w1, h1, a1, q + dq, wy + dy, cz + f, c, 0.05)); glass.push(pt(1.2, 1.0, 0.05, 0, 0, 0x1c2a33)); trims.push(pt(1.46, 0.13, 0.17, 0.56, 0, 0x8a6a48), pt(1.56, 0.12, 0.3, -0.56, 0, 0x8a6a48), pt(0.13, 1.1, 0.17, 0, 0.66, 0x8a6a48), pt(0.13, 1.1, 0.17, 0, -0.66, 0x8a6a48), pt(0.06, 1.0, 0.12, 0, 0, 0x8a6a48), pt(1.2, 0.05, 0.12, 0.05, 0, 0x8a6a48), pt(0.52, 1.06, 0.09, 0, 1.0, rc), pt(0.52, 1.06, 0.09, 0, -1.0, rc)); } } }
      else { place(a, gap0); place(gap1, b); const m = (gap0 + gap1) / 2; walls.push(axis === 'x' ? box(t, 0.8, dw, cx + sign * hx, y0 + hgt - 0.4, m, wc, 0.04) : box(dw, 0.8, t, m, y0 + hgt - 0.4, cz + sign * hz, wc, 0.04)); trims.push(axis === 'x' ? box(0.12, 2.1, dw, cx + sign * (hx + 0.02), y0 + 1.05, m, 0x4a3524, 0.05) : box(dw, 2.1, 0.12, m, y0 + 1.05, cz + sign * (hz + 0.02), 0x4a3524, 0.05)); }
    };
    side('x', 1, d); side('x', -1, d); side('z', 1, w); side('z', -1, w);
    for (const [px, pz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) trims.push(box(0.46, hgt + 0.05, 0.46, cx + px * hx, y0 + hgt / 2, cz + pz * hz, 0x7a5a3c, 0.06));
    for (const p of [-1, 1]) { base.push(box(w + 0.5, 0.75, 0.5, cx, y0 - 0.1, cz + p * hz, 0x9a9184, 0.05), box(0.5, 0.75, d + 0.5, cx + p * hx, y0 - 0.1, cz, 0x9a9184, 0.05)); if (!big) trims.push(box(w + 1.5, 0.16, 0.16, cx, top + 0.02, cz + p * (hz + 0.7), 0x6a4c32, 0.05), box(0.16, 0.16, d + 1.5, cx + p * (hx + 0.7), top + 0.02, cz, 0x6a4c32, 0.05)); }
    floors.push(box(w - 0.4, 0.12, d - 0.4, cx, y0 + 0.06, cz, 0x6b5238, 0.08));
    const roof = big ? box(w + 0.8, 0.5, d + 0.8, cx, top + 0.25, cz, 0x6c6c70, 0.04) : (() => { const g = new G.ConeGeometry(1, 1, 4, 1); g.rotateY(Math.PI / 4); g.scale((w + 1.6) / 1.4142, 2.2, (d + 1.6) / 1.4142); g.translate(cx, top + 1.1, cz); return colorize(g.toNonIndexed(), rc, 0.05); })();
    roofs.push(roof);
    if (!big && wr() < 0.5) trims.push(box(0.8, 2.2, 0.8, cx + hx * 0.4, top + 1.6, cz - hz * 0.3, 0x7a6a5a, 0.05));
    // loot inside + crates outside
    lootPts.push({ x: cx + (wr() - 0.5) * (w - 3), z: cz + (wr() - 0.5) * (d - 3) }); if (big || wr() < 0.4) lootPts.push({ x: cx + (wr() - 0.5) * (w - 3), z: cz + (wr() - 0.5) * (d - 3) });
    for (let k = 0; k < 2 && wr() < 0.7; k++) { const a = wr() * 6.28, rx = cx + Math.cos(a) * (hx + 2.2), rz = cz + Math.sin(a) * (hz + 2.2); crates.push({ x: rx, z: rz, y: H(rx, rz), s: 0.8 + wr() * 0.5, r: wr() * 3 }); circ(rx, rz, 0.65, H(rx, rz) + 1.2); }
  }
  const crates = [], placed = [];
  const free = (x, z, m) => placed.every((p) => Math.hypot(p.x - x, p.z - z) > m);
  SITES.forEach((s) => {
    if (s.id === 'temple') return;
    let tries = 0, n = 0; while (n < s.n && tries++ < 200) {
      const a = wr() * 6.28, rr = 12 + wr() * s.r * 0.78, x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr, big = s.id === 'factory' && n < 2;
      const w = big ? 20 : 7 + wr() * 3.5, d = big ? 12 : 6 + wr() * 3; if (!free(x, z, Math.max(w, d) + 7)) continue; placed.push({ x, z });
      house(x, z, w, d, big ? 5.2 : 3.2, (wr() * 4) | 0, big); n++;
    }
  });
  // factory chimney
  { const f = SITES.find((s) => s.id === 'factory'); trims.push(cyl(1.3, 1.6, 22, 10, f.x + 25, f.h + 11, f.z - 22, 0x5a4a44)); circ(f.x + 25, f.z - 22, 1.7, f.h + 22); }
  const mk = (list, mat) => { const m = new G.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = !CHEAP; root.add(m); return m; };
  mk(walls, surface('plaster', 0.3, 0.05)); mk(roofs, surface('tile', 0.42, 0.09, { flatShading: true, roughness: 0.8 })); mk(trims, surface('wood', 0.55, 0.03, { roughness: 0.75 })); mk(floors, surface('wood', 0.35, 0.03)); mk(base, surface('stone', 0.45, 0.08)); mk(glass, new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.2, envMapIntensity: 1.3 }));

  // ---- temple of the four elements
  const T = SITES[0], tg = [], flames = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.28, x = T.x + Math.cos(a) * 24, z = T.z + Math.sin(a) * 24; tg.push(cyl(1.0, 1.2, 9.5, 20, x, T.h + 4.75, z, 0xc4bcab, 0.08)); tg.push(cyl(1.45, 1.6, 0.6, 20, x, T.h + 0.3, z, 0xaaa294), cyl(1.4, 1.1, 0.5, 20, x, T.h + 9.2, z, 0xaaa294)); tg.push(box(2.8, 0.7, 2.8, x, T.h + 9.8, z, 0xa39c90, 0.05, a)); circ(x, z, 1.25, T.h + 10); }
  tg.push(cyl(10, 10.2, 0.7, 48, T.x, T.h + 0.35, T.z, 0xaaa396, 0.04), cyl(7.5, 7.7, 0.7, 48, T.x, T.h + 1.05, T.z, 0xb4ada0, 0.04), cyl(4.8, 5, 0.7, 40, T.x, T.h + 1.75, T.z, 0xc0b9ac, 0.04));
  tg.push((() => { const g = new G.TorusGeometry(24, 0.62, 6, 14); g.rotateX(Math.PI / 2); g.translate(T.x, T.h + 10.5, T.z); return colorize(g.toNonIndexed(), 0xb4ab9b, 0.04); })());
  EL.forEach((e, i) => { const a = i * Math.PI / 2 + Math.PI / 4, x = T.x + Math.cos(a) * 14, z = T.z + Math.sin(a) * 14; tg.push(cyl(0.75, 1.1, 1.4, 20, x, T.h + 0.7, z, 0x6e675d), cyl(0.2, 0.2, 0.2, 6, x, T.h + 1.5, z, 0x222222)); circ(x, z, 1.2, T.h + 1.5); flames.push({ x, y: T.h + 1.6, z, el: e }); const l = new G.PointLight(ELCOL[e], 6, 22, 2); l.position.set(x, T.h + 3, z); root.add(l); });
  const mT = new G.Mesh(mergeGeometries(tg), surface('stone', 0.3, 0.08)); mT.castShadow = !CHEAP; mT.receiveShadow = !CHEAP; root.add(mT);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; lootPts.push({ x: T.x + Math.cos(a) * 18, z: T.z + Math.sin(a) * 18 }); }

  // ---- crates
  if (crates.length) { const cm = new G.InstancedMesh(mergeGeometries([box(0.94, 0.94, 0.94, 0, 0, 0, 0xa8834f, 0), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [box(1, 0.12, 0.12, 0, a * 0.45, b * 0.45, 0x7d5c36, 0), box(0.12, 1, 0.12, a * 0.45, 0, b * 0.45, 0x7d5c36, 0), box(0.12, 0.12, 1, a * 0.45, b * 0.45, 0, 0x7d5c36, 0)]))]), surface('wood', 0.8, 0.03, { roughness: 0.8 }), crates.length); const m4 = new G.Matrix4(), q = new G.Quaternion(), e = new G.Euler(); crates.forEach((c, i) => { e.set(0, c.r, 0); q.setFromEuler(e); m4.compose(new G.Vector3(c.x, c.y + c.s * 0.5, c.z), q, new G.Vector3(c.s, c.s, c.s)); cm.setMatrixAt(i, m4); }); cm.castShadow = !CHEAP; cm.receiveShadow = !CHEAP; root.add(cm); }

  // ---- trees (two instanced kinds) and rocks
  const trees = [];
  const step = CHEAP ? 12 : 6.5;
  for (let gx = -ISL; gx < ISL; gx += step) for (let gz = -ISL; gz < ISL; gz += step) {
    const x = gx + wr() * step, z = gz + wr() * step, d = Math.hypot(x, z); if (d > ISL * 0.93) continue;
    const y = H(x, z); if (y < 2.2 || y > 46) continue; if (siteDist(x, z) < 1.12) continue;
    const f = fbm(x * 0.011 + 50, z * 0.011 - 20, 3), p = sm(0.42, 0.62, f) * 0.62 + 0.015; if (wr() > p) continue; if (slopeAt(x, z) > 0.7) continue;
    const pn = wr() < (y > 22 ? 0.85 : 0.35), t = { x, y: y - 0.05, z, s: 0.75 + wr() * 0.65, r: wr() * 6.28, k: pn ? 3 + ((wr() * 2) | 0) : wr() < 0.22 ? 2 : (wr() * 2) | 0 }; trees.push(t); circ(x, z, 0.32 * t.s, y + 6);
  }
  const forest = makeForest(root, renderer, trees), grass = makeGrass(root, sample), rain = makeRain(root);
  const rockG = (() => { const g = new G.IcosahedronGeometry(1, CHEAP ? 1 : 4), p = g.attributes.position, v = new G.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let d = 1 + (vn(v.x * 1.6 + 9, v.z * 1.6 + v.y * 2.1) - 0.5) * 0.75; for (const [a, b, c, k] of [[0.8, 0.5, 0.2, 0.72], [-0.6, 0.6, 0.5, 0.7], [0.1, 0.3, -0.95, 0.74], [-0.3, 0.95, -0.1, 0.62], [0.2, 0.1, 0.97, 0.75]]) { const e = (v.x * a + v.y * b + v.z * c) * d; if (e > k) d *= k / e * 0.85 + 0.15; } d += (vn(v.x * 5 + 3, v.z * 5 + v.y * 6) - 0.5) * 0.12; v.multiplyScalar(d); p.setXYZ(i, v.x, v.y, v.z); } const m = mergeVertices((g.deleteAttribute('uv'), g.deleteAttribute('normal'), g), 1e-4); m.computeVertexNormals(); return colorize(m, 0x9a9184, 0); })();
  const rocks = []; for (let i = 0; i < 700; i++) { const a = wr() * 6.28, d = Math.sqrt(wr()) * ISL * 0.9, x = Math.cos(a) * d, z = Math.sin(a) * d, y = H(x, z); if (y < 0.5 || siteDist(x, z) < 1.0) continue; rocks.push({ x, y, z, s: 0.5 + Math.pow(wr(), 2) * 3.2, r: wr() * 6 }); }
  { const im = new G.InstancedMesh(rockG, surface('rock', 0.35, 0.12, { roughness: 0.95 }), rocks.length), m4 = new G.Matrix4(), q = new G.Quaternion(), e = new G.Euler(); rocks.forEach((r, i) => { e.set((wr() - 0.5) * 0.7, r.r, (wr() - 0.5) * 0.7); q.setFromEuler(e); m4.compose(new G.Vector3(r.x, r.y + r.s * 0.12, r.z), q, new G.Vector3(r.s * 1.2, r.s * 0.8, r.s)); im.setMatrixAt(i, m4); if (r.s > 1.3) circ(r.x, r.z, r.s * 0.95, r.y + r.s * 0.9); }); im.castShadow = !CHEAP; im.receiveShadow = !CHEAP; root.add(im); }
  // scattered loot
  for (let i = 0; i < 60; i++) { const a = wr() * 6.28, d = Math.sqrt(wr()) * ISL * 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d; if (H(x, z) > 2.5) lootPts.push({ x, z }); }

  // ---- duel arena
  {
    const A = ARENA, y = A.h, g = [], cloth = [], at = (a, d) => [A.x + Math.cos(a) * d, A.z + Math.sin(a) * d], RI = 6.28318;
    g.push(cyl(28.6, 29, 0.5, 72, A.x, y + 0.05, A.z, 0xb0a898, 0.03), cyl(20.5, 20.5, 0.03, 64, A.x, y + 0.302, A.z, 0x8f8778, 0.03), cyl(19.6, 19.6, 0.03, 64, A.x, y + 0.312, A.z, 0xb9b1a1, 0.03), cyl(7, 7, 0.03, 48, A.x, y + 0.322, A.z, 0x7f776a, 0.03), cyl(6.3, 6.3, 0.03, 48, A.x, y + 0.332, A.z, 0xc4bcab, 0.03));
    for (let i = 0; i < 40; i++) { const a = i / 40 * RI, [x, z] = at(a, 28.2); g.push(box(0.8, 1.5, 4.5, x, y + 0.9, z, 0xa79f90, 0.07, -a)); circ(x, z, 1.5, y + 30); } // parapet
    for (let t = 0; t < 4; t++) for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * RI, gate = Math.abs(Math.sin(a * 2)) < 0.1; if (gate) continue; const d = 31.5 + t * 2.5, [x, z] = at(a, d); g.push(box(2.6, 1.1 + t * 1.05, d * RI / 48 + 0.05, x, y + (1.1 + t * 1.05) / 2, z, t % 2 ? 0x9f978a : 0xb2aa9b, 0.08, -a)); } // seats
    for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * RI, [x, z] = at(a, 41.6); g.push(cyl(0.75, 0.9, 9, 16, x, y + 4.5, z, 0xc4bcab, 0.07), cyl(1.2, 1.0, 0.5, 16, x, y + 9.1, z, 0xa39c90)); const b = (i + 1) / 16 * RI, [u, v] = at(b, 41); g.push(box(1.7, 0.8, 16.3, u, y + 9.7, v, 0xaaa294, 0.05, -b)); cloth.push(colorize(new G.BoxGeometry(0.06, 4.6, 2.6).rotateY(-b).translate(u - Math.cos(b) * 0.95, y + 7, v - Math.sin(b) * 0.95).toNonIndexed(), [0xa83a1e, 0x1d5f8f, 0x8c6a2a, 0x3f8f7c][i % 4])); }
    for (const [a, d, w, h, l] of [[0.79, 11, 1.1, 1.5, 4.2], [2.36, 11, 1.1, 1.5, 4.2], [3.93, 11, 1.1, 1.5, 4.2], [5.5, 11, 1.1, 1.5, 4.2]]) { const [x, z] = at(a, d); g.push(box(w, h, l, x, y + 0.3 + h / 2, z, 0x9c9486, 0.05, -a), box(w + 0.25, 0.2, l + 0.25, x, y + 0.35 + h, z, 0xb8b0a1, 0.05, -a)); for (const k of [-1.5, -0.5, 0.5, 1.5]) circ(x - Math.sin(a) * k, z + Math.cos(a) * k, 0.72, y + 0.5 + h); }
    for (const a of [0, 1.5708, 3.1416, 4.7124]) { const [x, z] = at(a, 13.5); if (a % 3.1416 > 1) { g.push(cyl(1, 1.15, 4.6, 20, x, y + 2.6, z, 0xc0b8a8, 0.06), cyl(1.35, 1.1, 0.4, 20, x, y + 5, z, 0xa39c90)); circ(x, z, 1.15, y + 5.2); } }
    EL.forEach((e, i) => { const a = i * Math.PI / 2 + Math.PI / 4, [x, z] = at(a, 24.6); g.push(cyl(0.7, 1, 1.5, 20, x, y + 1, z, 0x6e675d), cyl(0.95, 0.75, 0.3, 20, x, y + 1.8, z, 0x544d45)); circ(x, z, 1.1, y + 1.9); flames.push({ x, y: y + 2, z, el: e }); });
    const m = new G.Mesh(mergeGeometries(g), surface('stone', 0.32, 0.07)); m.castShadow = m.receiveShadow = !CHEAP; root.add(m); root.add(new G.Mesh(mergeGeometries(cloth), new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })));
  }
  // ---- weather: sunny -> cloudy -> rain with thunder -> sunny ... (never snow)
  const KINDS = { clear: { cover: 0.32, storm: 0, rain: 0, wind: 0.45, dur: 95 }, cloudy: { cover: 0.85, storm: 0.38, rain: 0, wind: 0.85, dur: 45 }, rain: { cover: 1, storm: 1, rain: 1, wind: 1.35, dur: 70 } }, ORDER = ['clear', 'cloudy', 'rain', 'cloudy'];
  const w = { name: 'clear', cover: 0.32, storm: 0, rain: 0, wind: 0.45, wet: 0, flash: 0, next: 9, thunder: 0, i: 0, left: 95 }; let baked = -1, bakeT = 0; const FC = new G.Color(0xb4c8da), FS = new G.Color(0x59646e);
  const world = {
    root, sun, hemi, water, flames, sunDir: SUN, weather: w, forest,
    setWeather(n, now) { w.name = n; w.i = ORDER.indexOf(n); w.left = KINDS[n].dur; if (now) { Object.assign(w, { cover: KINDS[n].cover, storm: KINDS[n].storm, rain: KINDS[n].rain, wind: KINDS[n].wind, wet: KINDS[n].rain }); } },
    update(t, cam, dt, focus, hold) {
      SKYU.t.value = t; const k = KINDS[w.name]; if (!hold && (w.left -= dt) < 0) { w.i = (w.i + 1) % ORDER.length; w.name = ORDER[w.i]; w.left = k.dur * (0.8 + fx() * 0.4); }
      const e = 1 - Math.exp(-dt / 5); for (const q of ['cover', 'storm', 'wind']) w[q] += (k[q] - w[q]) * e; w.rain += ((w.storm > 0.75 ? k.rain : 0) - w.rain) * e; w.wet += ((w.rain > 0.3 ? 1 : 0) - w.wet) * (1 - Math.exp(-dt / (w.rain > 0.3 ? 9 : 26)));
      w.flash = Math.max(0, w.flash - dt * 3.5); w.thunder = 0; if (w.rain > 0.6 && (w.next -= dt) < 0) { w.next = 11 + fx() * 16; w.flash = 1; w.thunder = 0.6 + fx() * 1.8; }
      const fl = w.flash > 0.75 || (w.flash > 0.3 && w.flash < 0.5) ? w.flash : 0, u = sky.material.uniforms; u.cover.value = w.cover; u.storm.value = w.storm; u.flash.value = fl * 0.5;
      SKYU.wet.value = w.wet; SKYU.wind.value = w.wind; sun.intensity = lerp(3.4, 0.55, w.storm) + fl * 2; hemi.intensity = lerp(0.35, 0.5, w.storm) + fl; SKYU.light.value = lerp(1, 0.4, w.storm) + fl * 0.5;
      scene.fog.color.copy(FC).lerp(FS, w.storm); world.fogMul = 1 + w.storm * 0.9 + w.rain * 0.7; rain.visible = w.rain > 0.02; rain.material.uniforms.a.value = w.rain;
      bakeT -= dt; if (baked < 0 || (Math.abs(w.storm - baked) > 0.12 && bakeT < 0)) { baked = w.storm; bakeT = 1.5; bakeEnv(); } scene.environmentIntensity = 0.85;
      sky.position.copy(cam.position); water.position.x = Math.round(cam.position.x / 50) * 50; water.position.z = Math.round(cam.position.z / 50) * 50; forest.update(focus.x, focus.z); grass.update(focus.x, focus.z);
    },
  };
  world.trees = trees.length; world.treeAt = (x, z, r) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < r); world.woods = () => { let b = trees[0], n = -1; for (let i = 0; i < trees.length; i += 9) { const t = trees[i], c = trees.filter((q) => Math.hypot(q.x - t.x, q.z - t.z) < 26).length; if (c > n) { n = c; b = t; } } return [b.x + 3.5, b.z]; };
  return world;
}
export function renderMapImage(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), im = g.createImageData(size, size), span = ISL * 2.2;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i / size - 0.5) * span, z = (j / size - 0.5) * span, h = H(x, z), sl = H(x + 8, z + 8) - h; let r, gr, b;
    if (h < -0.1) { const k = clamp(-h / 14, 0, 1); r = 40 - 20 * k; gr = 110 - 40 * k; b = 150 - 30 * k; } else if (h < 1.8) { r = 205; gr = 192; b = 150; } else { const k = clamp(h / 45, 0, 1); r = 86 + 70 * k; gr = 124 + 20 * k - 30 * k * k; b = 54 + 70 * k; }
    const sh = 1 + clamp(sl * 0.05, -0.25, 0.25), o = (j * size + i) * 4; im.data[o] = r * sh; im.data[o + 1] = gr * sh; im.data[o + 2] = b * sh; im.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
export const MAP_SPAN = ISL * 2.2;
