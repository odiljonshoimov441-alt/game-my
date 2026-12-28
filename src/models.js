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
// The soldier's file stands on a rotated root; a Mixamo file does not. Only the hips track has to be converted.
function retarget(clip, scene) {
  const hips = scene.getObjectByName('mixamorigHips'); if (!clip || !hips) return clip;
  const fix = new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 1, 0), Math.PI).multiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(1, 0, 0), -Math.PI / 2)), k = hips.position.y / 106.13, q = new G.Quaternion(), v = new G.Vector3();
  const tracks = clip.tracks.filter((t) => !/scale$/.test(t.name) && (/quaternion$/.test(t.name) || /Hips\.position$/.test(t.name)) && scene.getObjectByName(t.name.split('.')[0])).map((t) => { t = t.clone(); if (/Hips\.quat/.test(t.name)) for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).premultiply(fix).toArray(t.values, i); if (/Hips\.pos/.test(t.name)) for (let i = 0; i < t.values.length; i += 3) v.fromArray(t.values, i).applyQuaternion(fix).multiplyScalar(k).toArray(t.values, i); return t; });
  return new G.AnimationClip(clip.name, clip.duration, tracks);
}
const HEIGHT = { golem: 3.1, wolf: 1.35, spider: 1.3, wyvern: 2.2 };
function normalise(m) {
  // downloaded clips often travel forward: keep the hips over the feet
  for (const k in m.clips) { const t = m.clips[k].tracks.find((x) => /Hips\.position$/.test(x.name)); if (t) for (let i = 0; i < t.values.length; i += 3) { t.values[i] = t.values[0]; t.values[i + 2] = t.values[2]; } }
  m.scene.updateMatrixWorld(true); const b = new G.Box3().setFromObject(m.scene), h = b.max.y - b.min.y, s = (HEIGHT[m.id] || 1.8) / (h || 1), w = new G.Group(); m.scene.scale.multiplyScalar(s); m.scene.position.y -= b.min.y * s; w.add(m.scene); m.scene = w;
}
