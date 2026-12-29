// Elements: Battle - monster bodies and how they move. Built-in ones are posed by code; a Mixamo file uses its own clips.
import { THREE as G, CHEAP, lazy } from './engine.js';
import { lib } from './models.js';
import { paintMat } from './skinmat.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
const q = new G.Quaternion(), ax = new G.Vector3(), cl = (v) => Math.max(0, Math.min(1, v)), sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export function makeBeast(kind) {
  const src = lib[kind], root = lazy(new G.Group()), body = new G.Group(), model = SkeletonUtils.clone(src.scene), lods = [[], []], mats = []; root.add(body); body.add(model);
  const paint = paintMat(1); let own = false;
  model.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = !CHEAP; o.frustumCulled = false; if (o.geometry.attributes._pbr) { own = true; o.material = paint; lods[/lod1/.test(o.name) ? 1 : 0].push(o); } });
  mats.push(paint); const B = {}; model.traverse((o) => { if (o.isBone || o.parent) B[o.name] = B[o.name] || o; });
  const rest = B.hips ? B.hips.position.clone() : new G.Vector3(), b = { root, body, kind, far: null, die: 0, flash: 0, sp: 0, ph: 0 };
  const set = (n, x = 0, y = 0, z = 0) => { const o = B[n]; if (o) o.rotation.set(x, y, z); };
  const mixer = own ? null : new G.AnimationMixer(model), acts = {}; if (mixer) for (const k in src.clips) acts[k] = mixer.clipAction(src.clips[k]); let cur = null;
  const playClip = (k, once) => { const a = acts[k] || acts.idle; if (!a || cur === a) return; a.reset(); if (once) { a.setLoop(G.LoopOnce); a.clampWhenFinished = true; } a.fadeIn(0.2).play(); if (cur) cur.fadeOut(0.2); cur = a; };
  b.setLod = (far) => { if (b.far === far) return; b.far = far; lods[0].forEach((m) => { m.visible = !far; }); lods[1].forEach((m) => { m.visible = far; }); };
  b.dispose = () => { mats.forEach((m) => m.dispose()); model.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); };
  /** st: speed, t, atk (0..1 through an attack, 0 = none), move ('melee' | 'range'), dead */
  b.update = (dt, st) => {
    b.flash = Math.max(0, b.flash - dt * 5); paint.userData.u.uFlash.value = b.flash * 0.16; paint.userData.u.uGlow.value = st.dead ? Math.max(0, 1 - b.die) * 1.5 : 1.7 + Math.sin(st.t * 2.4) * 0.5 + (st.atk > 0 ? 1.5 : 0);
    b.sp += (st.speed - b.sp) * (1 - Math.exp(-8 * dt)); b.die = st.dead ? Math.min(1, b.die + dt * 1.6) : 0;
    if (mixer) { playClip(st.dead ? 'death' : st.atk > 0 ? 'attack' : b.sp > 3 ? (acts.run ? 'run' : 'walk') : b.sp > 0.3 ? 'walk' : 'idle', st.dead); mixer.update(dt); return; }
    const t = st.t, a = st.atk || 0, D = 1 - (1 - b.die) ** 2;
    if (kind === 'golem') {
      b.ph += dt * (2 + b.sp * 1.5); const w = Math.min(1, b.sp / 1.6), s = Math.sin(b.ph), c = Math.cos(b.ph), up = a ? sm(0, 0.45, a) * (1 - sm(0.52, 0.62, a)) : 0, dn = a ? sm(0.52, 0.62, a) * (1 - sm(0.75, 1, a)) : 0, thr = st.move === 'range';
      B.hips.position.y = rest.y + Math.abs(s) * 0.05 * w - dn * 0.25 + Math.sin(t * 1.4) * 0.012 - D * 0.95; B.hips.rotation.set(dn * 0.25 + D * 0.5, s * 0.08 * w, s * 0.05 * w);
      set('spine', 0.08 + dn * 0.35 - up * 0.2 + D * 0.4, -s * 0.1 * w); set('chest', Math.sin(t * 1.4) * 0.02 + dn * 0.3 + D * 0.4, 0, -s * 0.05 * w); set('head', -0.12 + dn * -0.3 + D * 0.5, Math.sin(t * 0.6) * 0.25 * (1 - w)); set('jaw', (up + dn) * 0.5);
      set('L_leg', -s * 0.55 * w - dn * 0.4 - D * 1.3, 0, 0.05); set('L_shin', Math.max(0, c) * 0.8 * w + dn * 0.6 + D * 1.9); set('L_foot', -Math.max(0, c) * 0.25 * w - D * 0.5); set('R_leg', s * 0.55 * w - dn * 0.4 - D * 1.3, 0, -0.05); set('R_shin', Math.max(0, -c) * 0.8 * w + dn * 0.6 + D * 1.9); set('R_foot', -Math.max(0, -c) * 0.25 * w - D * 0.5);
      const LA = thr ? 0.25 : 1; set('L_arm', s * 0.4 * w - (up * 2.7 + dn * 0.95) * LA, 0, 0.12 + Math.sin(t * 1.4) * 0.02 - up * 0.3); set('L_fore', -0.35 - up * 0.5 * LA); set('R_arm', -s * 0.4 * w - up * 2.7 - dn * 0.95, 0, -0.12 - Math.sin(t * 1.4) * 0.02 + up * 0.3); set('R_fore', -0.35 - up * 0.5);
    } else if (kind === 'wolf') {
      b.ph += dt * (3 + b.sp * 1.35); const w = Math.min(1, b.sp / 2), g = sm(3.5, 6, b.sp), p = b.ph, leap = a ? Math.sin(cl(a) * Math.PI) : 0;
      const leg = (n, ph, front) => { const s = Math.sin(p + ph), l = Math.max(0, Math.cos(p + ph)), amp = (0.45 + g * 0.35) * w; if (front) { set(n + '_arm', -s * amp - leap * 0.9 + D * 0.5, 0, D * 0.3 * (n === 'L' ? 1 : -1)); set(n + '_fore', -l * 0.9 * w + leap * 0.4); set(n + '_paw', l * 0.7 * w); } else { set(n + '_leg', -s * amp + leap * 0.7 - D * 0.4); set(n + '_shin', l * 0.6 * w - leap * 0.3 + D * 0.5); set(n + '_hock', -l * 0.7 * w + leap * 0.5); set(n + '_foot', l * 0.4 * w); } };
      leg('L', 0, true); leg('R', Math.PI * (1 - g * 0.8), true); leg('L', Math.PI * (1 - g * 0.15), false); leg('R', g * Math.PI * 1.1, false);
      B.hips.position.y = rest.y + Math.sin(p * (2 - g)) * 0.03 * w + Math.sin(t * 2) * 0.008 + leap * 0.25 - D * 0.72; B.hips.rotation.set(-leap * 0.3 + g * Math.sin(p) * 0.12, 0, D * 1.45);
      set('spine', -g * Math.sin(p) * 0.16 * w); set('chest', g * Math.sin(p + 0.6) * 0.1 * w); set('neck', 0.12 + w * 0.12 - leap * 0.2 + Math.sin(t * 2) * 0.02, Math.sin(t * 0.7) * 0.3 * (1 - w)); set('head', -0.05 + leap * 0.25 + w * -0.05); set('jaw', 0.1 + Math.abs(Math.sin(t * 5)) * 0.09 + (a ? sm(0.1, 0.4, a) * (1 - sm(0.55, 0.65, a)) * 0.75 : 0));
      set('tail1', 0.2 + Math.sin(p) * 0.08 * w - leap * 0.4, Math.sin(t * 2.2) * 0.22); set('tail2', 0.1, Math.sin(t * 2.2 - 0.8) * 0.3);
    } else if (kind === 'spider') {
      b.ph += dt * (1 + b.sp * 3.2); const w = Math.min(1, b.sp / 1.2), rear = a ? Math.sin(cl(a) * Math.PI) : 0; let i = 0;
      for (const s of [1, -1]) for (let k = 0; k < 4; k++, i++) {
        const an = (62 - k * 42) * Math.PI / 180, c = Math.cos(an) * s, d = Math.sin(an), n = (s > 0 ? 'L' : 'R') + k, ph = b.ph * 2 + ((k + (s > 0 ? 0 : 1)) % 2) * Math.PI, lift = Math.max(0, Math.cos(ph)) * 0.4 * w, fr = k === 0 ? rear : 0, idle = Math.sin(t * 1.3 + i * 1.7) * 0.03;
        const A = B[n + 'a'], F = B[n + 'b'], T = B[n + 'c']; ax.set(-d, 0, c); A.quaternion.setFromAxisAngle(ax, lift + idle + fr * 0.95 + D * 0.55).premultiply(q.setFromAxisAngle(G.Object3D.DEFAULT_UP, -Math.sin(ph) * 0.3 * w * s)); F.quaternion.setFromAxisAngle(ax, -lift * 0.35 + fr * 0.5 - D * 1.5); T.quaternion.setFromAxisAngle(ax, lift * 0.25 - D * 1.1);
      }
      B.hips.position.y = rest.y + Math.sin(t * 1.6) * 0.025 + rear * 0.12 - D * 0.35; B.hips.rotation.set(-rear * 0.35, 0, D * 2.9); set('abdomen', 0.1 + Math.sin(t * 1.6) * 0.04 + (st.move === 'range' ? rear * 0.6 : 0)); set('head', -rear * 0.2); set('L_fang', -rear * 0.7 - Math.abs(Math.sin(t * 3)) * 0.08, 0, 0.1 + rear * 0.3); set('R_fang', -rear * 0.7 - Math.abs(Math.cos(t * 3)) * 0.08, 0, -0.1 - rear * 0.3);
    } else {
      b.ph += dt * (6.2 + b.sp * 0.25); const f = Math.sin(b.ph), f2 = Math.sin(b.ph - 0.8), dive = st.move === 'melee' && a ? Math.sin(cl(a) * Math.PI) : 0, sp = st.move === 'range' && a ? a : 0;
      B.hips.position.y = rest.y - f * 0.1 - D * 0.75; B.hips.rotation.set(-0.28 + Math.min(0.35, b.sp * 0.05) + dive * 0.6 + D * 0.3, 0, D * 1.2); set('chest', -0.1);
      set('neck1', 0.15 - sp * 0.4 + sm(0.45, 0.6, sp) * 0.7, Math.sin(t * 0.8) * 0.15); set('neck2', 0.1 + f * 0.05, Math.sin(t * 0.8 - 0.4) * 0.15); set('head', 0.12 + f * 0.05 + sm(0.45, 0.6, sp) * 0.2); set('jaw', 0.05 + (sp ? sm(0.3, 0.5, sp) * (1 - sm(0.7, 0.95, sp)) * 0.7 : 0) + dive * 0.5);
      ['tail1', 'tail2', 'tail3'].forEach((n, i) => set(n, 0.12 + Math.sin(b.ph - 1 - i * 0.7) * 0.1, Math.sin(t * 1.4 - i * 0.8) * 0.2));
      const fold = dive * 0.5 + D * 0.9; for (const [n, s] of [['L', 1], ['R', -1]]) { set(n + '_wing1', 0, s * fold * 0.5, s * (f * 0.55 + 0.15 - fold * 0.2)); set(n + '_wing2', 0, s * fold * 0.6, s * (f2 * 0.42 - 0.05)); set(n + '_wing3', 0, s * fold * 0.7, s * (Math.sin(b.ph - 1.5) * 0.35 - 0.08)); set(n + '_leg', 0.6 - dive * 1.4); set(n + '_shin', 0.5 - dive * 0.4); set(n + '_foot', 0.3 + dive * 0.4); }
    }
  };
  b.setLod(false); return b;
}
