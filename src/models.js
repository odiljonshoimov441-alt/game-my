// Loads every embedded model. Files dropped in /models (Mixamo .fbx or .glb) replace the built-in ones; see MIXAMO.md.
import { THREE as G } from './engine.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { files, FBX } from 'virtual:models';
export const PEOPLE = ['fire', 'water', 'earth', 'air', 'avatar'], BEASTS = ['golem', 'wolf', 'spider', 'wyvern'], PROPS = ['armor', 'heal', 'core', 'crate'];
export const lib = {};
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
const parse = (f) => (f.type === 'fbx' ? Promise.resolve(new FBX().parse(bytes(f.data), '')).then((scene) => ({ scene, animations: scene.animations || [] })) : new Promise((ok, no) => new GLTFLoader().parse(bytes(f.data), '', ok, no)));
const KEYS = { idle: /idle|breath/i, walk: /walk/i, run: /run|jog|sprint/i, swim: /swim/i, attack: /attack|punch|cast|spell|bite|swipe/i, death: /death|dying|die/i, jump: /jump/i };
export async function loadModels(ids = [...PEOPLE, ...BEASTS, ...PROPS]) {
  await Promise.all(ids.map(async (id) => {
    const f = files.find((x) => x.id === id && !x.clip); if (!f) return;
    const g = await parse(f), clips = {}; g.animations.forEach((a) => { for (const k in KEYS) if (KEYS[k].test(a.name) && !clips[k]) clips[k] = a; });
    if (g.animations.length === 1 && f.external && !Object.keys(clips).length) clips.idle = g.animations[0];
    for (const x of files.filter((q) => q.id === id && q.clip)) { const c = (await parse(x)).animations[0]; if (c) { c.name = x.clip; clips[x.clip] = c; } }
    lib[id] = { id, scene: g.scene, clips, external: !!f.external };
  }));
  if (!lib.earth) return;
  for (const id of PEOPLE) { const m = lib[id]; if (!m) continue; for (const k of ['idle', 'walk', 'run']) if (!m.clips[k]) m.clips[k] = m.external ? retarget(lib.earth.clips[k], m.scene) : lib.earth.clips[k]; }
  for (const id in lib) if (lib[id].external) normalise(lib[id]);
}
// Moves the soldier's clips onto another Mixamo body. Bones may rest at other angles there, so each bone copies how far the
// soldier's bone has turned from its rest pose, not the raw numbers. Limbs are first laid along the soldier's.
const TURN = new G.Quaternion().setFromRotationMatrix(new G.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1)), UNTURN = TURN.clone().invert();
function rest(scene) {
  let sk = null; scene.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; }); const R = {}, m = new G.Matrix4(), one = new G.Vector3();
  sk.bones.forEach((b, i) => { const q = new G.Quaternion(), p = new G.Vector3(); m.copy(sk.boneInverses[i]).invert().decompose(p, q, one); R[b.name] = { b, q, p }; }); return R;
}
function retarget(clip, scene) {
  if (!clip || !scene.getObjectByName('mixamorigHips')) return clip;
  const S = rest(lib.earth.scene), D = rest(scene), top = scene.getObjectByName('mixamorigHeadTop_End'); if (top && D.mixamorigHead) top.position.set(0, top.position.length(), 0).applyQuaternion(D.mixamorigHead.q.clone().invert()); // the head is aimed by this point: keep it straight above
  const names = [], walk = (o) => { if (o.isBone && D[o.name]) names.push(o.name); o.children.forEach(walk); }; walk(scene);
  for (const n of names) { const m = n.match(/(Left|Right)Hand(Index|Middle|Ring|Pinky)[123]$/), up = m && D[D[n].b.parent.name]; if (up) D[n].b.userData.fist = up.q.clone().invert().multiply(D[n].q).multiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 0, m[1] === 'Left' ? -1 : 1).applyQuaternion(D[n].q.clone().invert()), 1.4)).toArray(); } // how a finger closes on this body
  const lay = {}, dir = (R, n) => { const c = R[n].b.children.find((k) => k.isBone && R[k.name]); return c && R[c.name].p.clone().sub(R[n].p).normalize(); };
  for (const n of names) { lay[n] = new G.Quaternion(); if (S[n] && /Arm$|UpLeg$|Leg$/.test(n)) { const a = dir(D, n), b = dir(S, n); if (a && b) lay[n].setFromUnitVectors(a, b.applyQuaternion(TURN)); } }
  const tr = {}; clip.tracks.forEach((t) => { const [n, k] = t.name.split('.'); if (k === 'quaternion') tr[n] = t.createInterpolant(); else if (k === 'position' && /Hips$/.test(n)) tr.pos = t.createInterpolant(); });
  const N = Math.max(2, Math.round(clip.duration * 30) + 1), times = new Float32Array(N), out = {}; names.forEach((n) => { out[n] = new Float32Array(N * 4); }); const pos = new Float32Array(N * 3), k = D.mixamorigHips.p.y / S.mixamorigHips.p.z, v = new G.Vector3();
  for (let i = 0; i < N; i++) {
    const t = times[i] = clip.duration * i / (N - 1), W = {}, src = (n) => { if (W[n]) return W[n]; const b = S[n].b, up = S[b.parent.name] ? src(b.parent.name) : null, q = tr[n] ? new G.Quaternion().fromArray(tr[n].evaluate(t)) : b.quaternion.clone(); return (W[n] = up ? q.premultiply(up) : q); }, w = {};
    for (const n of names) {
      const par = D[n].b.parent.name, up = w[par], q = S[n] ? TURN.clone().multiply(src(n)).multiply(S[n].q.clone().invert()).multiply(UNTURN).multiply(lay[n]).multiply(D[n].q) : up ? up.clone().multiply(D[par].q.clone().invert()).multiply(D[n].q) : D[n].q.clone();
      w[n] = q; (up ? up.clone().invert().multiply(q) : q).toArray(out[n], i * 4);
    }
    if (tr.pos) v.fromArray(tr.pos.evaluate(t)).applyQuaternion(TURN).multiplyScalar(k).toArray(pos, i * 3);
  }
  const tracks = names.map((n) => new G.QuaternionKeyframeTrack(n + '.quaternion', times, out[n])); if (tr.pos) tracks.push(new G.VectorKeyframeTrack('mixamorigHips.position', times, pos)); return new G.AnimationClip(clip.name, clip.duration, tracks);
}
const HEIGHT = { golem: 3.1, wolf: 1.35, spider: 1.3, wyvern: 2.2 };
function normalise(m) {
  // downloaded clips often travel forward: keep the hips over the feet
  for (const k in m.clips) { const t = m.clips[k].tracks.find((x) => /Hips\.position$/.test(x.name)); if (t) for (let i = 0; i < t.values.length; i += 3) { t.values[i] = t.values[0]; t.values[i + 2] = t.values[2]; } }
  m.scene.updateMatrixWorld(true); const b = new G.Box3().setFromObject(m.scene), h = b.max.y - b.min.y, s = (HEIGHT[m.id] || 1.8) / (h || 1), w = new G.Group(); m.scene.scale.multiplyScalar(s); m.scene.position.y -= b.min.y * s; w.add(m.scene); m.scene = w;
}
