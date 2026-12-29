// Shape kit: smooth solids -> clean triangle mesh -> skin weights -> .glb. Space: metres, Y up, facing +Z, left = +X.
import { MeshoptSimplifier } from 'meshoptimizer';
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
const hash = (x, y, z) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = x - i, b = y - j, c = z - k, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c); const L = (z0) => lerp(lerp(hash(i, j, z0), hash(i + 1, j, z0), u), lerp(hash(i, j + 1, z0), hash(i + 1, j + 1, z0), u), v); return lerp(L(k), L(k + 1), w) * 2 - 1; }
export const fbm = (x, y, z, o = 3) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };
/** cell noise: [nearest, second nearest] distances - cracked rock, scales */
export function cell(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const X = i + p, Y = j + q, Z = k + r, d = Math.hypot(X + hash(X, Y, Z) - x, Y + hash(X + 31, Y, Z) - y, Z + hash(X, Y + 57, Z) - z); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [a, b]; }
export const sph = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const ell = (c, r) => { const m = Math.min(...r); return (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -m : k0 * (k0 - 1) / k1; }; };
/** tapered capsule */
export const cap = (a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / l2, 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t); }; };
/** chain of tapered capsules through [x,y,z,r] points */
export const chain = (pts, k = 0.02) => { const s = []; for (let i = 0; i + 1 < pts.length; i++) s.push(cap(pts[i], pts[i + 1], pts[i][3], pts[i + 1][3])); return U(k, ...s); };
export const box = (c, h, r = 0.005, ry = 0, rx = 0) => { const co = Math.cos(ry), si = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; let X = co * x - si * z, Z = si * x + co * z; const Y = cx * y + sx * Z; Z = -sx * y + cx * Z; const a = Math.abs(X) - h[0] + r, b = Math.abs(Y) - h[1] + r, d = Math.abs(Z) - h[2] + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r; }; };
/** elliptical tube along Y: rows [y, cx, cz, rx, rz], smoothly interpolated; p = squareness */
export const loft = (rows, p = 2) => { const n = rows.length; return (x, y, z) => {
  let i = 0; while (i < n - 2 && y > rows[i + 1][0]) i++;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n - 1, i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1);
  const cr = (k) => { const m0 = (c[k] - a[k]) * (c[0] - b[0]) / Math.max(1e-6, c[0] - a[0]), m1 = (d[k] - b[k]) * (c[0] - b[0]) / Math.max(1e-6, d[0] - b[0]), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[k] + (t3 - t2) * m1; };
  const rx = cr(3), rz = cr(4), X = Math.abs(x - cr(1)) / rx, Z = Math.abs(z - cr(2)) / rz, q = p === 2 ? Math.hypot(X, Z) : Math.pow(Math.pow(X, p) + Math.pow(Z, p), 1 / p), side = (q - 1) * Math.min(rx, rz), end = Math.max(rows[0][0] - y, y - rows[n - 1][0]);
  return smax(side, end, 0.012); }; };
export const U = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z); d = k > 0 ? smin(d, e, k) : Math.min(d, e); } return d; };
export const sub = (a, b, k = 0.005) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const and = (a, b, k = 0.005) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const mir = (f) => (x, y, z) => f(Math.abs(x), y, z);
export const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
/** a cloth-like shell around f */
export const shell = (f, off, th) => (x, y, z) => Math.abs(f(x, y, z) - off) - th;
export const bump = (f, g) => (x, y, z) => { const d = f(x, y, z); return d > 0.06 || d < -0.06 ? d : d - g(x, y, z); };

/** surface nets on a grid, vertices pulled onto the true surface */
export function polygonise(f, lo, hi, h) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, D = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => i + nx * (j + ny * k), B = 6;
  // coarse blocks first: skip space that is far from the surface
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), far = Math.abs(d) > h * B * 2.2;
    for (let c = k; c < Math.min(nz, k + B); c++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[id(a, b, c)] = far ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h);
  }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, sx = 0, sy = 0, sz = 0, n = 0; const v = []; for (let c = 0; c < 8; c++) { const d = D[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(d); if (d < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    for (let c = 0; c < 8; c++) for (let e = 0; e < 3; e++) { const o = c ^ (1 << e); if (o < c || (v[c] < 0) === (v[o] < 0)) continue; const t = v[c] / (v[c] - v[o]); sx += (c & 1) + (e === 0 ? t : 0); sy += (c >> 1 & 1) + (e === 1 ? t : 0); sz += (c >> 2) + (e === 2 ? t : 0); n++; }
    vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / n) * h, lo[1] + (j + sy / n) * h, lo[2] + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== D[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== D[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  const N = new Float32Array(P.length), e = h * 0.35;
  for (let i = 0; i < P.length; i += 3) for (let it = 0; it < 3; it++) {
    const x = P[i], y = P[i + 1], z = P[i + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    if (it < 2) { const g = l / (2 * e), s = clamp(f(x, y, z) / Math.max(0.4, g), -h * 0.6, h * 0.6); P[i] -= a * s; P[i + 1] -= b * s; P[i + 2] -= c * s; } else { N[i] = a; N[i + 1] = b; N[i + 2] = c; }
  }
  return { P: new Float32Array(P), N, I: new Uint32Array(I) };
}
/** layers: { f, lo, hi, h, tris, col(x,y,z,n)->[r,g,b] 0..1 srgb, rough, metal, kind, bones, glow, hide } */
export async function buildMesh(layers, bones, lodRatio = 0.28) {
  await MeshoptSimplifier.ready; const out = [[], []];
  for (const L of layers) {
    if (L.cards) { // ready-made ribbons (hair): never simplified; far away every third one, three times as wide
      for (let lod = 0; lod < 2; lod++) { const vs = [], ix = [], J = [], W = []; L.cards.forEach((c, q) => { if (lod && q % 3) return; const base = vs.length, n = c.length; c.forEach((r, k) => { for (const e of [-1, 1]) { const g = e * r.w * (lod ? 1.9 : 1); vs.push({ p: r.p.map((v, a) => v + r.t[a] * g), n: r.n.map((v, a) => v * 0.9 + r.t[a] * e * 0.44), c: [...r.c, L.seed(q)], m: [e * 0.5 + 0.5, k / (n - 1), L.kind] }); const b = r.b || [[bones.find((x) => x.name === 'Head').i, 1]]; for (let i = 0; i < 4; i++) { J.push(b[i] ? b[i][0] : 0); W.push(b[i] ? Math.round(b[i][1] * 255) : 0); } } if (k) { const a = base + k * 2; ix.push(a - 2, a - 1, a, a, a - 1, a + 1); if (L.both) ix.push(a - 2, a, a - 1, a, a + 1, a - 1); } }); }); out[lod].push({ vs, ix, J, W, m: [0, 0, L.kind] }); }
      continue;
    }
    let m = polygonise(L.f, L.lo, L.hi, L.h); if (!m.I.length) { console.log('  empty layer', L.name); continue; }
    if (L.under) { const keep = []; for (let i = 0; i < m.I.length; i += 3) { let hid = true; for (let c = 0; c < 3; c++) { const v = m.I[i + c] * 3; if (L.under(m.P[v], m.P[v + 1], m.P[v + 2]) > -0.012) { hid = false; break; } } if (!hid) keep.push(m.I[i], m.I[i + 1], m.I[i + 2]); } m.I = new Uint32Array(keep); }
    const nv = m.P.length / 3, C = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) { const c = L.col(m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2], [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]]); C[v * 4] = c[0]; C[v * 4 + 1] = c[1]; C[v * 4 + 2] = c[2]; C[v * 4 + 3] = c[3] || 0; }
    const at = new Float32Array(nv * 7); for (let v = 0; v < nv; v++) { at.set(m.N.subarray(v * 3, v * 3 + 3), v * 7); at.set(C.subarray(v * 4, v * 4 + 4), v * 7 + 3); }
    for (let lod = 0; lod < 2; lod++) {
      const target = Math.max(24, Math.floor(L.tris * (lod ? lodRatio : 1))) * 3; let I = m.I;
      if (I.length > target) I = MeshoptSimplifier.simplifyWithAttributes(m.I, m.P, 3, at, 7, [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 0.6], null, target, lod ? 0.2 : 0.06, [])[0];
      const map = new Map(), vs = [], ix = []; for (const i of I) { if (!map.has(i)) { map.set(i, vs.length); vs.push(i); } ix.push(map.get(i)); }
      const J = [], W = []; for (const v of vs) { const x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2], c = []; for (const b of bones) { if (L.bones && !L.bones.includes(b.name)) continue; const d = Math.max(1e-3, b.d(x, y, z)); c.push([b.i, Math.pow(1 / d, L.pow || 5)]); } c.sort((p, q) => q[1] - p[1]); c.length = Math.min(4, c.length); const s = c.reduce((p, q) => p + q[1], 0); let left = 255; const w = c.map((q) => { const k = Math.round(q[1] / s * 255); left -= k; return k; }); w[0] += left; for (let i = 0; i < 4; i++) { J.push(c[i] ? c[i][0] : 0); W.push(w[i] || 0); } }
      out[lod].push({ vs: vs.map((v) => ({ p: [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], n: [m.N[v * 3], m.N[v * 3 + 1], m.N[v * 3 + 2]], c: [...C.subarray(v * 4, v * 4 + 4)] })), ix, J, W, m: [L.rough ?? 0.8, L.metal ?? 0, L.kind ?? 0.25] });
    }
  }
  return out;
}
/** writes a skinned .glb; conv maps kit space to the skeleton's own mesh space */
export function writeGlb({ nodes, rootNode, joints, ibm, lods, conv = (p) => p, meshNodeParent }) {
  const chunks = [], views = [], acc = []; let off = 0;
  const push = (buf, target) => { while (off % 4) { chunks.push(Buffer.alloc(1)); off++; } views.push({ buffer: 0, byteOffset: off, byteLength: buf.byteLength, ...(target ? { target } : {}) }); chunks.push(Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength)); off += buf.byteLength; return views.length - 1; };
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), json = { asset: { version: '2.0', generator: 'elements tools' }, nodes: nodes.map((n) => ({ ...n })), meshes: [], materials: [{ name: 'body', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.8 } }], skins: [{ joints, skeleton: rootNode }] };
  lods.forEach((parts, l) => {
    const n = parts.reduce((s, p) => s + p.vs.length, 0), P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4), I = []; let v = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of parts) { const base = v; for (const i of p.ix) I.push(base + i); p.vs.forEach((q, i) => { const a = conv(q.p, true), b = conv(q.n, false); for (let k = 0; k < 3; k++) { P[v * 3 + k] = a[k]; mn[k] = Math.min(mn[k], a[k]); mx[k] = Math.max(mx[k], a[k]); N[v * 4 + k] = Math.round(clamp(b[k], -1, 1) * 127); C[v * 4 + k] = Math.round(Math.sqrt(lin(clamp(q.c[k], 0, 1))) * 255); M[v * 4 + k] = Math.round((q.m || p.m)[k] * 255); } C[v * 4 + 3] = 255; M[v * 4 + 3] = Math.round(clamp(q.c[3], 0, 1) * 255); for (let k = 0; k < 4; k++) { J[v * 4 + k] = p.J[i * 4 + k]; W[v * 4 + k] = p.W[i * 4 + k]; } v++; }); }
    const A = (view, componentType, type, count, x = {}) => { acc.push({ bufferView: view, componentType, type, count, ...x }); return acc.length - 1; }, attr = (b, stride) => { const i = push(b, 34962); views[i].byteStride = stride; return i; }, ix = n > 65535 ? new Uint32Array(I) : new Uint16Array(I);
    json.meshes.push({ name: 'lod' + l, primitives: [{ material: 0, attributes: { POSITION: A(attr(P, 12), 5126, 'VEC3', n, { min: mn, max: mx }), NORMAL: A(attr(N, 4), 5120, 'VEC3', n, { normalized: true }), COLOR_0: A(attr(C, 4), 5121, 'VEC4', n, { normalized: true }), _PBR: A(attr(M, 4), 5121, 'VEC4', n, { normalized: true }), JOINTS_0: A(attr(J, 4), 5121, 'VEC4', n), WEIGHTS_0: A(attr(W, 4), 5121, 'VEC4', n, { normalized: true }) }, indices: A(push(ix, 34963), n > 65535 ? 5125 : 5123, 'SCALAR', I.length) }] });
    json.nodes.push({ name: 'lod' + l, mesh: l, skin: 0 }); json.nodes[meshNodeParent].children = [...(json.nodes[meshNodeParent].children || []), json.nodes.length - 1];
    console.log(`  lod${l}: ${n} verts, ${I.length / 3} tris`);
  });
  acc.push({ bufferView: push(new Float32Array(ibm)), componentType: 5126, type: 'MAT4', count: joints.length }); json.skins[0].inverseBindMatrices = acc.length - 1;
  json.scenes = [{ nodes: [meshNodeParent] }]; json.scene = 0; json.accessors = acc; json.bufferViews = views; json.buffers = [{ byteLength: off }];
  json.extensionsUsed = ['KHR_mesh_quantization']; json.extensionsRequired = ['KHR_mesh_quantization'];
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); let bin = Buffer.concat(chunks); bin = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const h = Buffer.alloc(20), h2 = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.writeUInt32LE(0x4e4f534a, 16); h2.writeUInt32LE(bin.length, 0); h2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, js, h2, bin]);
}
