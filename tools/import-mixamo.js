// Runs in a browser: turns a Mixamo FBX (50 MB, 4096 px pictures) into a small GLB for the game, with a light copy of the body for far away.
import * as T from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as MS } from 'meshoptimizer';
const TYPE = 'image/webp';
function shrink(tex, size, srgb, px) {
  if (!tex || !tex.image) return null; const i = tex.image, k = Math.min(1, size / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
  let clear = 0; const d = g.getImageData(0, 0, c.width, c.height); for (let n = 0; n < d.data.length; n += 4) { if (d.data[n + 3] < 200) clear++; if (px) px(d.data, n, (n / 4 % c.width) / c.width, Math.floor(n / 4 / c.width) / c.height); } if (px) g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.flipY = tex.flipY; t.userData.mimeType = TYPE; t.clear = clear / (d.data.length / 4); return t;
}
function part(g, groups, drop, bones) { // one material's share of the body, with doubled vertices joined
  const o = new T.BufferGeometry(), src = g.index, ids = []; for (const q of groups) for (let i = 0; i < q.count; i++) ids.push(src ? src.getX(q.start + i) : q.start + i);
  if (drop) { const keep = []; for (let i = 0; i < ids.length; i += 3) { const t = ids.slice(i, i + 3); let best = 0; for (let k = 1; k < 4; k++) if (g.attributes.skinWeight.getComponent(t[0], k) > g.attributes.skinWeight.getComponent(t[0], best)) best = k; if (!drop.test(bones[g.attributes.skinIndex.getComponent(t[0], best)].name)) keep.push(...t); } ids.splice(0, ids.length, ...keep); }
  const count = ids.length;
  for (const n of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const a = g.attributes[n], A = new Float32Array(count * a.itemSize); for (let i = 0; i < count; i++) for (let k = 0; k < a.itemSize; k++) A[i * a.itemSize + k] = a.getComponent(ids[i], k); o.setAttribute(n, new T.BufferAttribute(A, a.itemSize));
  } return mergeVertices(o, 1e-4);
}
function lighter(g, tris) {
  const idx = new Uint32Array(g.index.array), P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, n = P.length / 3; if (idx.length / 3 <= tris) return g;
  const at = new Float32Array(n * 5); for (let i = 0; i < n; i++) at.set([N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2] * 2, U[i * 2 + 1] * 2], i * 5);
  const [r] = MS.simplifyWithAttributes(idx, P, 3, at, 5, [0.4, 0.4, 0.4, 1, 1], null, tris * 3, 0.05, []); const map = new Map(), out = []; for (const i of r) { if (!map.has(i)) map.set(i, map.size); out.push(map.get(i)); }
  const o = new T.BufferGeometry(); for (const k in g.attributes) { const a = g.attributes[k], A = new a.array.constructor(map.size * a.itemSize); for (const [f, t] of map) for (let c = 0; c < a.itemSize; c++) A[t * a.itemSize + c] = a.array[f * a.itemSize + c]; o.setAttribute(k, new T.BufferAttribute(A, a.itemSize)); } o.setIndex(out); return o;
}
function pack(g) { // small numbers for joints and weights
  const n = g.attributes.position.count, J = new Uint8Array(n * 4), W = new Uint8Array(n * 4), j = g.attributes.skinIndex.array, w = g.attributes.skinWeight.array;
  for (let i = 0; i < n; i++) { let s = 0, best = 0; const t = w[i * 4] + w[i * 4 + 1] + w[i * 4 + 2] + w[i * 4 + 3] || 1; for (let k = 0; k < 4; k++) { const q = i * 4 + k; W[q] = Math.round(w[q] / t * 255); J[q] = W[q] ? j[q] : 0; s += W[q]; if (W[q] > W[i * 4 + best]) best = k; } W[i * 4 + best] += 255 - s; }
  g.setAttribute('skinIndex', new T.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(W, 4, true)); return g;
}
// Olivia comes in a white lab suit: the mask is taken off, the suit becomes wind green and the boots and gloves leather
const LOOK = { air: {
  Ch11_body1: { drop: /Head|Neck/, paint: (d, n) => { const l = (d[n] + d[n + 1] + d[n + 2]) / 765, k = d[n + 2] > d[n] + 40 ? 1.25 : 1; d[n] = 150 * l * k; d[n + 1] = 112 * l * k; d[n + 2] = 78 * l * k; } },
  Ch11_body: { paint: (d, n, u, v) => { const a = Math.max(d[n], d[n + 1], d[n + 2]), b = Math.min(d[n], d[n + 1], d[n + 2]); if (a - b > 22 || Math.hypot(Math.abs(u - 0.793) - 0.129, v - 0.403) < 0.045) return; d[n] *= 0.46; d[n + 1] *= 0.66; d[n + 2] *= 0.62; } } } };
window.convert = async (file, id, near, far, size) => {
  await MS.ready; const lm = new T.LoadingManager(), wait = new Promise((r) => { lm.onLoad = r; setTimeout(r, 20000); }), s = new FBXLoader(lm).parse(await (await fetch(file)).arrayBuffer(), ''); await wait; s.updateMatrixWorld(true); const log = [], body = [];
  s.traverse((o) => { if (o.isSkinnedMesh) body.push(o); }); const all = body.reduce((q, o) => q + (o.geometry.index || o.geometry.attributes.position).count / 3, 0);
  for (const o of body) {
    const g = o.geometry, mats = [].concat(o.material), byMat = new Map(); for (const q of g.groups.length ? g.groups : [{ start: 0, count: (g.index || g.attributes.position).count, materialIndex: 0 }]) byMat.set(q.materialIndex, [...(byMat.get(q.materialIndex) || []), q]);
    for (const [mi, groups] of byMat) {
      const m = mats[mi], look = LOOK[id]?.[m.name] || {}, count = groups.reduce((a, q) => a + q.count, 0);
      const map = shrink(m.map, size, true, look.paint), nm = shrink(m.normalMap, size, false), rm = shrink(m.specularMap, size / 2, false, (d, n) => { const l = Math.max(d[n], d[n + 1], d[n + 2]) / 255; d[n] = 255; d[n + 1] = 255 * (0.88 - 0.5 * l); d[n + 2] = 0; d[n + 3] = 255; });
      const mat = new T.MeshStandardMaterial({ name: m.name, map, normalMap: nm, roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: rm ? 1 : 0 }); if (map && map.clear > 0.002) { mat.alphaTest = 0.45; mat.side = T.DoubleSide; }
      const base = part(g, groups, look.drop, o.skeleton.bones), share = count / 3 / all, forms = [lighter(base, Math.round(near * share)), lighter(base, Math.round(far * share))]; log.push([m.name, 'clear ' + (map?.clear || 0).toFixed(3), base.index.count / 3, ...forms.map((f) => f.index.count / 3 + '/' + f.attributes.position.count)].join(' '));
      forms.forEach((f, i) => { const k = new T.SkinnedMesh(pack(f), mat); k.name = `${id}_${mi}_lod${i}`; o.parent.add(k); k.position.copy(o.position); k.quaternion.copy(o.quaternion); k.scale.copy(o.scale); k.updateMatrixWorld(true); k.bind(o.skeleton, o.bindMatrix); });
    }
    o.removeFromParent();
  }
  const buf = await new GLTFExporter().parseAsync(s, { binary: true, onlyVisible: false, maxTextureSize: size }); await fetch('/out/' + id + '.glb', { method: 'POST', body: buf }); return id + ' ' + Math.round(buf.byteLength / 1024) + ' KB | ' + log.join(' | ');
};
