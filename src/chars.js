// Elements: Battle - the fighters. One body per element (plus the Avatar), sharing one skeleton and one set of clips.
import { THREE, CHEAP, lazy } from './engine.js';
import { ELCOL } from './elements.js';
import { lib } from './models.js';
import { paintMat } from './skinmat.js';
import { EMOTES, HABITS } from './emotes.js';
import { TRICKS } from './tricks.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
const G = THREE;
export const FACE = Math.PI; // the built-in models face -Z in their own space; game yaw 0 means +Z
function makeSkin(id, variant) {
  const src = lib[id] || lib.earth, model = SkeletonUtils.clone(src.scene), own = !src.external; model.rotation.y = own ? FACE : 0;
  const mats = [], lods = [[], []]; let paint = null;
  model.traverse((o) => {
    if (!o.isMesh) return; o.castShadow = !CHEAP; o.receiveShadow = !CHEAP; o.frustumCulled = false;
    if (o.geometry.attributes._pbr) { paint = paint || paintMat(100); o.material = paint; lods[/lod1/.test(o.name) ? 1 : 0].push(o); if (!mats.includes(paint)) mats.push(paint); }
    else { o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (/visor/i.test(m.name + o.name)) { m.emissive.set(ELCOL.earth); m.emissiveIntensity = 2.2; } else if (id === 'earth' && own) m.color.set(0xffffff).lerp(new G.Color(ELCOL.earth), 0.22); mats.push(m); }); if (/_lod\d$/.test(o.name)) lods[/lod1$/.test(o.name) ? 1 : 0].push(o); }
  });
  if (paint && variant) paint.userData.u.uTint.value.setHSL((variant * 0.137) % 1, 0.22, 0.82 + (variant % 3) * 0.06).multiplyScalar(1.1);
  const mixer = new G.AnimationMixer(model), acts = {}; for (const k in src.clips) if (src.clips[k]) acts[k] = mixer.clipAction(src.clips[k]);
  for (const n of ['idle', 'walk', 'run']) if (acts[n]) { acts[n].play(); acts[n].setEffectiveWeight(n === 'idle' ? 1 : 0); }
  const bone = (n) => model.getObjectByName('mixamorig' + n) || model.getObjectByName('mixamorig:' + n), B = {};
  for (const [k, n] of Object.entries({ rHand: 'RightHand', lHand: 'LeftHand', rArm: 'RightArm', lArm: 'LeftArm', rFore: 'RightForeArm', lFore: 'LeftForeArm', spine: 'Spine1', waist: 'Spine', head: 'Head', rUp: 'RightUpLeg', lUp: 'LeftUpLeg', rLeg: 'RightLeg', lLeg: 'LeftLeg', rFoot: 'RightFoot', lFoot: 'LeftFoot', hips: 'Hips' })) B[k] = bone(n);
  const fin = []; for (const s of ['Left', 'Right']) for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i < 4; i++) { const b = bone(s + 'Hand' + f + i); if (b) { b.fist = b.userData.fist ? new G.Quaternion().fromArray(b.userData.fist) : FIST; fin.push(b); } }
  return { id, model, mats, lods, mixer, acts, B, fin };
}
/* Fighting moves. A pose is: right arm, right forearm, left arm, left forearm (directions, +z = forward, +x = left),
   then torso twist, hip drop, left foot z, right foot z, lean, kick (1 right leg, -1 left leg). A move plays poses at the given moments (0..1). */
const po = (a, b, c, d, tw = 0, dr = 0.07, lz = 0.24, rz = -0.24, ln = 0.05, kick = 0) => Float32Array.of(...a, ...b, ...c, ...d, tw, dr, lz, rz, ln, kick);
const mirror = (p) => { const q = p.slice(); for (const [i, j] of [[0, 6], [3, 9]]) for (let k = 0; k < 3; k++) { q[i + k] = p[j + k] * (k ? 1 : -1); q[j + k] = p[i + k] * (k ? 1 : -1); } q[12] = -p[12]; q[14] = p[15]; q[15] = p[14]; q[17] = -p[17]; return q; };
const GUARD = po([-0.35, -0.8, 0.4], [0.12, 0.45, 0.9], [0.4, -0.65, 0.6], [-0.25, 0.4, 0.9], -0.2);
const PO = {
  chamberR: po([-0.45, -0.55, -0.6], [-0.1, 0.05, 1], [0.15, -0.1, 1], [-0.1, 0.25, 1], -0.6, 0.1),
  punchR: po([-0.05, 0, 1], [0.05, 0.02, 1], [0.5, -0.6, -0.5], [0.1, 0, 1], 0.6, 0.14, 0.38, -0.36, 0.14),
  palmsIn: po([-0.5, -0.5, -0.2], [0.1, 0.5, 0.8], [0.5, -0.5, -0.2], [-0.1, 0.5, 0.8], 0, 0.16, 0.2, -0.3, -0.06), palmsOut: po([-0.12, 0.05, 1], [0.05, 0.1, 1], [0.12, 0.05, 1], [-0.05, 0.1, 1], 0, 0.14, 0.42, -0.38, 0.2),
  kickUp: po([-0.6, -0.5, -0.3], [0, 0.4, 0.9], [0.5, -0.3, 0.7], [-0.2, 0.6, 0.7], -0.3, 0.06, -0.05, 0, -0.05, 0.45), kick: po([-0.8, -0.3, -0.5], [-0.3, 0.2, 0.9], [0.6, -0.2, 0.6], [-0.1, 0.7, 0.6], 0.3, 0.05, -0.1, 0, -0.2, 1),
  sweepA: po([-0.95, 0.15, -0.1], [-0.6, 0.5, 0.5], [-0.2, -0.3, 0.9], [-0.8, 0.1, 0.5], -0.8, 0.12), sweepB: po([0.35, 0.05, 0.95], [0.7, 0.05, 0.7], [0.75, -0.2, 0.4], [0.7, 0.2, 0.6], 0.6, 0.12, 0.34, -0.3, 0.08),
  overA: po([-0.4, 0.9, -0.1], [0.3, 0.8, 0.1], [0.4, 0.9, -0.1], [-0.3, 0.8, 0.1], 0, 0.03, 0.2, -0.2, -0.12), overB: po([-0.15, -0.15, 1], [0.05, -0.1, 1], [0.15, -0.15, 1], [-0.05, -0.1, 1], 0, 0.2, 0.42, -0.36, 0.3),
  lowA: po([-0.35, -0.9, 0.15], [-0.1, -0.7, 0.7], [0.35, -0.9, 0.15], [0.1, -0.7, 0.7], 0, 0.32, 0.3, -0.26, 0.42), lift: po([-0.35, 0.35, 0.85], [0.1, 0.95, 0.35], [0.35, 0.35, 0.85], [-0.1, 0.95, 0.35], 0, 0.1, 0.3, -0.28, -0.08),
  wideA: po([-1, 0.1, 0.1], [-0.6, 0.6, 0.5], [1, 0.1, 0.1], [0.6, 0.6, 0.5], 0, 0.1, 0.25, -0.25, -0.05), cross: po([0.4, -0.1, 0.9], [0.8, 0.1, 0.5], [-0.4, -0.05, 0.9], [-0.8, 0.15, 0.5], 0, 0.15, 0.35, -0.32, 0.16),
  ground: po([-0.15, -0.8, 0.6], [0, -0.95, 0.35], [0.6, -0.2, -0.7], [0.2, 0.2, -0.8], 0.5, 0.42, 0.42, -0.34, 0.55), upA: po([-0.4, -0.85, 0.1], [0.05, -0.35, 0.9], [0.4, -0.3, 0.8], [-0.2, 0.5, 0.8], -0.5, 0.3, 0.26, -0.24, 0.2), upB: po([-0.12, 0.55, 0.8], [0.12, 0.98, 0.15], [0.45, -0.6, 0.2], [-0.2, 0.3, 0.9], 0.55, 0.02, 0.3, -0.2, -0.1), hookA: po([-0.95, -0.15, -0.25], [-0.1, 0.35, 0.95], [0.2, -0.3, 0.95], [-0.15, 0.5, 0.85], -0.75, 0.14, 0.26, -0.28, 0.04), hookB: po([-0.35, 0.1, 0.95], [0.95, 0.1, 0.35], [0.5, -0.6, 0.1], [-0.25, 0.55, 0.8], 0.8, 0.17, 0.36, -0.34, 0.12),
  pushA: po([-0.5, -0.8, -0.35], [-0.25, -0.35, 0.9], [0.45, 0.35, 0.8], [-0.15, 0.7, 0.7], -0.55, 0.22, 0.22, -0.3, 0.1), pushB: po([-0.1, 0.2, 1], [0, 0.35, 0.95], [0.6, -0.55, -0.35], [0.15, -0.5, 0.85], 0.65, 0.1, 0.4, -0.34, 0.06), stompA: po([-0.7, 0.55, 0.3], [0.2, 0.9, 0.3], [0.7, 0.55, 0.3], [-0.2, 0.9, 0.3], 0, 0.02, 0, 0.1, -0.12, 0.4), stompB: po([-0.45, -0.45, 0.85], [0.1, 0.1, 1], [0.45, -0.45, 0.85], [-0.1, 0.1, 1], 0, 0.32, 0.26, -0.3, 0.2), highR: po([-0.35, 0.9, 0.1], [0.1, 0.95, -0.1], [0.4, -0.3, 0.8], [-0.1, 0.2, 1], -0.4, 0.02, 0.2, -0.2, -0.12),
};
for (const k of ['chamber', 'punch']) PO[k + 'L'] = mirror(PO[k + 'R']); for (const k of ['sweepA', 'sweepB', 'kickUp', 'kick', 'upA', 'upB', 'hookA', 'hookB', 'pushA', 'pushB']) PO[k + 'L'] = mirror(PO[k]);
/** a rock over the head, and the fists one sees all the time in first person */
const HOLD = po([-0.42, 0.88, 0.1], [0.12, 0.98, 0.05], [0.42, 0.88, 0.1], [-0.12, 0.98, 0.05], 0, 0.1, 0.24, -0.24, -0.04), HOLDF = po([-0.3, -0.3, 0.9], [0, 0.62, 0.8], [0.3, -0.3, 0.9], [0, 0.62, 0.8], 0, 0), FPG = po([-0.3, -0.72, 0.62], [0.16, 0.3, 0.95], [0.32, -0.66, 0.68], [-0.16, 0.28, 0.95], 0, 0);
const settle = (p) => p.map((v, i) => (i === 12 ? v * 1.18 : i === 13 ? v + 0.03 : v + (GUARD[i] - v) * (i === 17 ? 0.75 : 0.16)));
const mv = (dur, hit, src, a, b, o = {}) => ({ dur, hit, src, k: [[0, null], [hit / dur * 0.8, PO[a]], [Math.min(0.55, hit / dur * 1.25 + 0.06), PO[b]], [0.68, settle(PO[b])], [1, GUARD]], ...o }); // wind up, strike, follow through, back on guard
/** src: which limb the shot leaves from. 0 right hand, 1 left hand, 2 between both, 3 right foot, 4 left foot */
export const MOVES = {
  fire: [mv(0.5, 0.1, 0, 'chamberR', 'punchR'), mv(0.5, 0.1, 1, 'chamberL', 'punchL'), mv(0.62, 0.13, 2, 'palmsIn', 'palmsOut'), mv(0.66, 0.15, 3, 'kickUp', 'kick', { stand: true }), mv(0.6, 0.14, 0, 'upA', 'upB'), mv(0.52, 0.11, 1, 'hookAL', 'hookBL'), mv(0.52, 0.11, 0, 'hookA', 'hookB'), mv(0.66, 0.15, 4, 'kickUpL', 'kickL', { stand: true })],
  water: [mv(0.42, 0.05, 0, 'sweepA', 'sweepB'), mv(0.42, 0.05, 1, 'sweepAL', 'sweepBL'), mv(0.5, 0.07, 2, 'overA', 'overB'), mv(0.6, 0.12, 2, 'sweepAL', 'palmsOut', { spin: 1 }), mv(0.46, 0.06, 0, 'pushA', 'pushB'), mv(0.46, 0.06, 1, 'pushAL', 'pushBL'), mv(0.52, 0.08, 2, 'lowA', 'lift')],
  earth: [mv(1, 0.2, 0, 'chamberR', 'punchR', { rock: true }), mv(1, 0.24, 2, 'lowA', 'palmsOut', { rock: true }), mv(1, 0.22, 1, 'chamberL', 'punchL', { rock: true }), mv(1, 0.24, 2, 'overA', 'overB', { rock: true }), mv(1, 0.24, 3, 'kickUp', 'kick', { rock: true, stand: true }), mv(1, 0.24, 2, 'stompA', 'stompB', { rock: true, stand: true }), mv(1, 0.22, 0, 'upA', 'upB', { rock: true }), mv(1, 0.22, 1, 'hookAL', 'hookBL', { rock: true })],
  air: [mv(0.36, 0.05, 0, 'sweepA', 'sweepB'), mv(0.36, 0.05, 1, 'sweepAL', 'sweepBL'), mv(0.44, 0.06, 2, 'wideA', 'cross'), mv(0.5, 0.07, 2, 'wideA', 'palmsOut', { spin: 1 }), mv(0.52, 0.1, 3, 'kickUp', 'kick', { stand: true }), mv(0.4, 0.06, 0, 'pushA', 'pushB'), mv(0.4, 0.06, 1, 'pushAL', 'pushBL'), mv(0.52, 0.1, 4, 'kickUpL', 'kickL', { stand: true })],
  fireE: [mv(0.9, 0.22, 2, 'overA', 'lowA')], waterE: [mv(1.1, 0.2, 2, 'lowA', 'lift')], earthE: [mv(1, 0.2, 2, 'lowA', 'lift')], airE: [mv(0.9, 0.2, 2, 'wideA', 'lift', { spin: 1 })],
  fireQ: [mv(1, 0.26, 2, 'overA', 'palmsOut')], waterQ: [mv(1.1, 0.26, 2, 'lowA', 'palmsOut')], earthQ: [mv(1.2, 0.3, 0, 'highR', 'ground')], airQ: [mv(0.9, 0.12, 2, 'cross', 'wideA', { spin: 2 })],
};
export { EMOTES };
const MIX = new Float32Array(18);
export function makeChar(el, variant = 0) {
  const root = lazy(new G.Group()), body = new G.Group(); root.add(body);
  const skins = {}, hands = [new G.Group(), new G.Group()]; hands.forEach((h, i) => { h.position.set(i ? 0.3 : -0.3, 1.2, 0.3); root.add(h); });
  const ch = { root, body, hands, el: null, cur: null, w: [1, 0, 0], cast: 0, die: 0, flash: 0, far: false, swimW: 0, v: new G.Vector3(), mv: null, mvW: 0, combo: 0, airW: 0, lead: 1, land: 0, landA: 0, crW: 0, flip: 0, vy: 0, em: null, roll: 0, hit: 0, hitS: 1, idleT: 0, idleN: Math.random() * 6, lean: 0, dieK: 0, tk: null, mvA: 0, back: false, acc: 0, spd: 0, ft: [new G.Vector3(), new G.Vector3()], fist: 0 };
  /** start the next fighting move of a set; returns it so the shot can leave at the right moment */
  ch.play = (set, still, n) => { const L = MOVES[set]; let i = n ?? ch.combo++ % L.length; if (L[i].stand && !still) i = ch.combo++ % L.length; if (L[i].stand && !still) i = 0; ch.mv = { m: L[i], t: 0, i }; ch.em = ch.tk = null; return ch.mv; };
  /** a close-range technique; hold = the moment at which it waits for the ground */
  /** first person: one does not see one's own head */
  ch.noHead = (v) => { const h = ch.cur.B.head; if (h && (v || h.userData.off)) { h.scale.setScalar(v ? 0.001 : 1); h.userData.off = v; } };
  ch.trick = (id) => { ch.idleT = 0; ch.em = ch.mv = null; ch.tk = TRICKS[id] ? { n: id, t: 0, tk: true, hold: 0 } : null; };
  /** where the feet are, in the fighter's own space */
  ch.feet = () => { root.updateMatrixWorld(true); return ['rFoot', 'lFoot'].map((n, i) => { const v = ch.ft[i], b = ch.cur.B[n]; if (b) root.worldToLocal(b.getWorldPosition(v)); return v; }); };
  ch.emote = (n) => { ch.idleT = 0; ch.em = EMOTES[n] ? { n, t: 0 } : null; };
  ch.setEl = (e) => { // e: an element, or 'avatar'
    ch.el = e; if (!skins[e]) { skins[e] = makeSkin(e, variant); lazy(skins[e].model); body.add(skins[e].model); ch.dark = null; }
    for (const k in skins) skins[k].model.visible = k === e; ch.cur = skins[e]; ch.setLod(ch.far, true);
  };
  ch.setLod = (far, force) => { if (ch.far === far && !force) return; ch.far = far; const L = ch.cur.lods; if (L[1].length) { L[0].forEach((m) => { m.visible = !far; }); L[1].forEach((m) => { m.visible = far; }); } };
  /** whether the body throws a shadow: far ones need not */
  ch.shade = (on) => { if (ch.dark === on) return; ch.dark = on; for (const k in skins) skins[k].model.traverse((o) => { if (o.isMesh) o.castShadow = on && !CHEAP; }); };
  ch.dispose = () => { for (const k in skins) { skins[k].mixer.stopAllAction(); skins[k].mats.forEach((m) => m.dispose()); skins[k].model.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); } };
  ch.setEl(el);
  /** st: speed (m/s), air, glide, crouch, dead, t, cast, swim, sw (0..1 element switch progress, 0 = none), avatar */
  ch.update = (dt, st) => {
    if (ch.flash >= 1 && !(ch.hit > 0.7)) { ch.hit = 1; ch.hitS = Math.random() < 0.5 ? -1 : 1; } ch.hit = Math.max(0, ch.hit - dt / 0.38); if (st.dead && !ch.die) ch.dieK = Math.random() * 3 | 0;
    const { mixer, acts, B, mats } = ch.cur, TK = ch.tk && !st.dead && !st.swim ? ch.tk : (ch.tk = null), sp = st.air || st.swim || TK ? 0 : st.speed;
    const run = G.MathUtils.smoothstep(sp, 3.2, 5.8), walk = G.MathUtils.smoothstep(sp, 0.25, 1.6) * (1 - run), idle = 1 - walk - run;
    const k = 1 - Math.exp(-12 * dt); ch.w[0] += (idle - ch.w[0]) * k; ch.w[1] += (walk - ch.w[1]) * k; ch.w[2] += (run - ch.w[2]) * k;
    // sideways and backward steps: the hips turn toward the way of travel, the chest keeps facing ahead
    const dirA = sp > 0.4 && st.dir !== undefined ? st.dir : 0, aA = Math.abs(dirA); if (aA > 1.85) ch.back = true; else if (aA < 1.45) ch.back = false; const way = ch.back ? -1 : 1; ch.mvA += ((ch.back ? dirA - Math.sign(dirA) * Math.PI : dirA) - ch.mvA) * (1 - Math.exp(-11 * dt));
    const spd = st.speed || 0, ac = (spd - ch.spd) / Math.max(dt, 1e-3); ch.spd = spd; ch.acc += (G.MathUtils.clamp(ac, -30, 30) * way - ch.acc) * (1 - Math.exp(-9 * dt)); const run2 = G.MathUtils.smoothstep(sp, 7.5, 9.6); ch.spr = (ch.spr || 0) + (run2 - (ch.spr || 0)) * (1 - Math.exp(-6 * dt));
    if (acts.idle) acts.idle.setEffectiveWeight(ch.w[0]); if (acts.walk) { acts.walk.setEffectiveWeight(ch.w[1]); acts.walk.timeScale = G.MathUtils.clamp(sp / 2, 0.7, 1.8) * way; } if (acts.run) { acts.run.setEffectiveWeight(ch.w[2]); acts.run.timeScale = G.MathUtils.clamp(sp / 6, 0.8, 1.6) * way; }
    mixer.update(st.air ? dt * 0.25 : dt);
    ch.cast = Math.max(0, ch.cast - dt * 3); ch.flash = Math.max(0, ch.flash - dt * 5); mats.forEach((m) => { if (m.userData.u) { m.userData.u.uFlash.value = ch.flash * 0.16; m.userData.u.uGlow.value = 1.4 + Math.sin(st.t * 3) * 0.4; } });
    ch.nkW = (ch.nkW || 0) + ((st.nok && !st.dead ? 1 : 0) - (ch.nkW || 0)) * (1 - Math.exp(-7 * dt)); ch.swimW += ((st.swim ? 1 : 0) - ch.swimW) * (1 - Math.exp(-7 * dt));
    const mv = st.swim ? Math.min(1, st.speed / 2.2) : 0, sW = ch.swimW, sway = Math.sin(st.t * 1.7) * 0.06, ez = (r) => 1 - Math.exp(-r * dt), free = !st.dead && !st.swim && !st.nok && !(st.sw > 0);
    // --- what the body is doing besides the walk cycle
    const air = st.air && !st.swim; if (air && !ch.wasAir) { ch.lead = -ch.lead; ch.land = 0; } if (!air && ch.wasAir && !st.swim) { ch.land = 1; ch.landA = clamp01(-ch.vy / 12) * 0.85 + 0.15; if (ch.vy < -12.5 && (st.speed || 0) > 3) { ch.roll = 0.001; ch.land = 0; } } if (ch.roll > 0) { ch.roll += dt / 0.6; if (ch.roll >= 1 || air || st.dead) ch.roll = 0; } ch.wasAir = air; if (air) ch.vy = st.vy || 0;
    ch.airW += ((air && !st.glide ? 1 : 0) - ch.airW) * ez(air ? 20 : 14); ch.land = Math.max(0, ch.land - dt / (0.24 + ch.landA * 0.2)); ch.crW += ((st.crouch && free && !air ? 1 : 0) - ch.crW) * ez(12);
    if (st.jumps > 1 && ch.jumps < 2 && st.el === 'air') ch.flip = 0.001; ch.jumps = st.jumps || 0; if (ch.flip > 0) { ch.flip += dt / 0.55; if (ch.flip >= 1 || !air) ch.flip = 0; }
    if (TK) { if (!(TK.hold > 0 && TK.t >= TK.hold && st.air)) TK.t += dt; if (TK.t >= DEF(TK.n)[1]) ch.tk = null; ch.mvW = 0; } let M = null; if (ch.mv) { ch.mv.t += dt / ch.mv.m.dur; if (ch.mv.t >= 1) ch.mv = null; else M = ch.mv; } ch.mvW += ((M || st.hold ? 1 : st.fp && !TK ? 1 : st.cast > 0 && free && !TK ? 0.85 : 0) - ch.mvW) * ez(M ? 30 : 9); if (!free) ch.mvW = 0;
    const W = ch.mvW, pose = MIX; if (W > 0.01) { const rest = st.hold ? (st.fp ? HOLDF : HOLD) : st.fp ? FPG : GUARD; pose.set(rest); if (M) { const K = M.m.k; let q = 1; while (q < K.length - 1 && M.t > K[q][0]) q++; const a = K[q - 1], b = K[q], v0 = clamp01((M.t - a[0]) / (b[0] - a[0])), u = q === 2 ? 1 - (1 - v0) ** 3 : sm01(v0), A = a[1] || rest, B2 = q === K.length - 1 ? rest : b[1]; for (let n = 0; n < 18; n++) pose[n] = A[n] + (B2[n] - A[n]) * u; } }
    const still = 1 - smooth(st.speed || 0, 0.4, 2), stance = W * still * (air || (M && M.m.spin) ? 0 : 1), spin = M && M.m.spin ? M.m.spin * Math.PI * 2 * sm01(M.t * 1.7) : 0, land = ch.land > 0 ? ch.landA * (ch.land > 0.72 ? (1 - ch.land) / 0.28 : sm01(ch.land / 0.72)) : 0;
    const bored = free && !air && !M && !(st.cast > 0) && !st.crouch && !st.lite && !TK && (st.speed || 0) < 0.2 && !ch.em; ch.idleT = bored ? ch.idleT + dt : 0; if (ch.idleT > 6 + ch.idleN) { const hb = Object.keys(HABITS); ch.em = { n: hb[Math.random() * hb.length | 0], t: 0, own: true }; ch.idleN = Math.random() * 6; }
    if (ch.em) { ch.em.t += dt; if (ch.em.t > DEF(ch.em.n)[1] || (ch.em.own && (st.cast > 0 || st.crouch)) || (st.speed || 0) > 0.6 || air || M || !free) ch.em = null; } const E = ch.tk || ch.em, eW = E ? sm01(E.tk ? Math.min(1, E.t * 16, (DEF(E.n)[1] - E.t) * 7) : Math.min(1, E.t * 4, (DEF(E.n)[1] - E.t) * 4)) : 0, X = E ? DEF(E.n)[2](E.t) : null;
    let drop = pose[13] * stance + land * (0.05 + 0.29 * still) + ch.crW * 0.34; if (X) drop += eW * (X.drop || 0); const rk = ch.roll > 0 ? Math.sin(ch.roll * Math.PI) ** 0.6 : 0; drop += rk * 0.5;
    const up01 = clamp01(ch.vy / 7), dn01 = clamp01(-ch.vy / 9), aW = ch.airW * (ch.flip > 0 ? 0 : 1);
    if (st.dead) { ch.die = Math.min(1, ch.die + dt * 2.4); const e = 1 - (1 - ch.die) ** 2, h = e * Math.PI / 2 * 0.96; body.rotation.set(ch.dieK === 0 ? -h : ch.dieK === 1 ? h : 0, ch.dieK === 2 ? e * 0.8 : 0, ch.dieK === 2 ? h : 0); body.position.set(0, e * (ch.dieK === 2 ? 0.26 : 0.14), 0); }
    else {
      ch.die = 0; const jet = air && st.boost > 0, tl = st.nok ? 1.22 : E && E.tk ? eW * X.tilt : st.swim ? 0.3 + mv * 1.02 : st.glide ? (st.el === 'water' ? 0.12 : 0.62) : jet ? 0.75 : air ? 0.05 + up01 * 0.16 * Math.min(1, st.speed / 4) - dn01 * 0.06 : pose[16] * W * 0.6 + ch.crW * 0.24 + land * 0.22 + (X ? eW * (X.tilt || 0) : 0) - Math.sin(ch.hit * Math.PI) * 0.16 + (free && !air ? G.MathUtils.clamp(ch.acc * 0.012, -0.2, 0.16) * (1 - W * 0.6) + ch.spr * 0.13 : 0);
      ch.tilt = (ch.tilt || 0) + (tl - (ch.tilt || 0)) * ez(E && E.tk ? 30 : M || land ? 16 : 9);
      const fl = ch.flip > 0 ? sm01(ch.flip) * Math.PI * 2 : ch.roll > 0 ? sm01(ch.roll) * Math.PI * 2 : X ? X.flip || 0 : 0, tr = angD(root.rotation.y, ch.ry ?? root.rotation.y) / Math.max(dt, 1e-3); ch.ry = root.rotation.y; ch.lean += (Math.max(-0.22, Math.min(0.22, -tr * 0.06)) * smooth(sp, 3, 6) - ch.lean) * ez(7); body.rotation.set(ch.tilt + fl, (st.sw > 0 ? st.sw * st.sw * Math.PI * 4 : 0) + spin + (X && X.yaw ? yawBack(X.yaw, eW, E.t) : 0), mv * Math.sin(st.t * 4.2) * 0.16 + ch.lean + (X ? (X.roll || 0) * eW : 0));
      const nk = ch.nkW; body.position.y = nk * 0.17 + sW * (mv * 1.12 + sway) + (st.sw > 0 ? Math.sin(st.sw * Math.PI) * 0.35 : 0) - drop + (fl ? 0.95 * (1 - Math.cos(fl)) : 0) + (X ? (X.y || 0) * eW : 0); body.position.z = -sW * mv * 0.75 - (fl ? 0.95 * Math.sin(fl) : 0) - Math.sin(ch.tilt) * 0.93 * Math.min(1, nk + ch.crW * 0.75 + W * 0.45 + land * 2 + (E ? E.tk ? 1 : 0.9 : 0)); body.position.x = 0;
    }
    if (!st.dead && !st.lite && B.rArm) {
      const LL = B.rLeg && B.rFoot ? legLen(ch) : null, legs = (s, y, z, w, x = 0.1) => { if (LL && w > 0.02) legIK(ch, s > 0 ? B.lUp : B.rUp, s > 0 ? B.lLeg : B.rLeg, s > 0 ? B.lFoot : B.rFoot, LL, s * x, y, z, w); };
      const F = LL ? LL.a + LL.b : 0.85, stand = -F * 0.995 + drop + 0.93 * (1 - Math.cos(ch.tilt)), hz = body.position.z + Math.sin(ch.tilt) * 0.93;
      const gW = free && !air && !E && ch.roll <= 0 && ch.crW < 0.5 ? ch.w[2] + ch.w[1] * 0.75 : 0; if (gW > 0.02) stride(ch, gW, W, ch.w[2]);
      const trickLegs = () => { SPACE = _sp.setFromEuler(_eu.set(0, body.rotation.y, 0)); for (const s of [1, -1]) { const g = (s > 0 ? X.L : X.R) || [0.12, 0, s * 0.05]; legs(s, stand + g[1], g[2] - (X.yaw ? 0 : hz), eW, g[0]); } SPACE = null; };
      if (ch.nkW > 0.05) { // on hands and knees
        const p = (ch.cr = (ch.cr || 0) + dt * (st.speed || 0) * 4.2), k = ch.nkW, m2 = Math.min(1, st.speed || 0);
        for (const s of [1, -1]) { const a = Math.sin(p + (s > 0 ? 0 : Math.PI)) * m2, lift2 = Math.max(0, Math.cos(p + (s > 0 ? 0 : Math.PI))) * m2; aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.28, -0.85 + lift2 * 0.25, 0.25 + a * 0.45, k); aimBone(ch, s > 0 ? B.lFore : B.rFore, s * 0.05, -0.75 + lift2 * 0.3, 0.55 + a * 0.2, k); aimBone(ch, s > 0 ? B.lUp : B.rUp, s * 0.16, -0.95, 0.2 - a * 0.45, k); aimBone(ch, s > 0 ? B.lLeg : B.rLeg, s * 0.08, -0.12 + lift2 * 0.12, -1, k); }
        if (B.head) aimBone(ch, B.head, 0, 0.55, 0.9, k * 0.8);
      } else if (sW > 0.05) { // front crawl when moving, treading water when still
        const a = st.t * 4.2, tr = st.t * 3;
        for (const s of [1, -1]) { // s = 1 left
          const ph = a + (s > 0 ? 0 : Math.PI), arm = s > 0 ? B.lArm : B.rArm, fore = s > 0 ? B.lFore : B.rFore, up = s > 0 ? B.lUp : B.rUp, leg = s > 0 ? B.lLeg : B.rLeg;
          const over = Math.sin(ph) > 0, dx = lerp(0.85, 0.22, mv), dy = lerp(-0.35 + Math.sin(tr) * 0.12, Math.sin(ph) * 0.8, mv), dz = lerp(0.45 + Math.cos(tr) * 0.4, Math.cos(ph), mv);
          aimBone(ch, arm, s * dx, dy, dz, sW); aimBone(ch, fore, s * lerp(0.35, over ? 0.05 : 0.1, mv), lerp(-0.3, over ? dy * 0.4 - 0.25 : dy, mv), lerp(0.8, over ? dz + 0.5 : dz, mv), sW);
          const kick = Math.sin(st.t * lerp(4, 11, mv) + (s > 0 ? 0 : Math.PI)); aimBone(ch, up, s * 0.1, lerp(-1, kick * 0.17, mv), lerp(0.25 + kick * 0.35, -1, mv), sW); aimBone(ch, leg, s * 0.08, lerp(-1, kick * 0.1 - 0.08, mv), lerp(-0.3 + kick * 0.3, -1, mv), sW);
        }
        if (B.head) aimBone(ch, B.head, 0, 0.9, 0.5 * mv + 0.12, sW * 0.8);
      } else if ((air && ch.flip > 0) || ch.roll > 0 || (X && X.flip && Math.abs(X.flip) < 6.2)) { // somersault or roll: tucked in
        const p2 = ch.flip > 0 ? ch.flip : ch.roll > 0 ? ch.roll : Math.abs(X.flip) / (Math.PI * 2), k2 = Math.sin(Math.min(1, p2) * Math.PI) ** 0.6, a = ch.tilt + (ch.flip > 0 || ch.roll > 0 ? sm01(p2) * Math.PI * 2 : X.flip), C = Math.cos(a), Q = Math.sin(a), R = (y, z) => [y * C - z * Q, y * Q + z * C];
        for (const s of [1, -1]) { const [uy, uz] = R(0.25, 0.95), [ly, lz] = R(-0.75, -0.55), [ay, az] = R(-0.45, 0.8), [fy, fz] = R(-0.7, 0.5); aimBone(ch, s > 0 ? B.lUp : B.rUp, s * 0.12, uy, uz, k2); aimBone(ch, s > 0 ? B.lLeg : B.rLeg, s * 0.06, ly, lz, k2); aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.35, ay, az, k2); aimBone(ch, s > 0 ? B.lFore : B.rFore, -s * 0.3, fy, fz, k2); }
      } else if (E && E.tk) trickLegs(); else if (air && st.boost > 0) for (const s of [1, -1]) { aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.45, -0.55, -0.75, aW); aimBone(ch, s > 0 ? B.lFore : B.rFore, s * 0.3, -0.7, -0.65, aW); legs(s, -F * (s === ch.lead ? 0.8 : 0.93), s === ch.lead ? -0.1 : -0.42, aW); }
      else if (aW > 0.02) { // leap: one knee drives up, the other leg trails; on the way down both reach for the ground
        const run = Math.min(1, st.speed / 5), mid = Math.max(0, 1 - up01 - dn01);
        for (const s of [1, -1]) {
          const L = s === ch.lead, y = -F * (L ? up01 * 0.62 + mid * 0.68 + dn01 * 0.9 : up01 * 0.95 + mid * 0.8 + dn01 * 0.95), z = L ? up01 * (0.3 + run * 0.16) + mid * (0.24 + run * 0.12) + dn01 * (0.16 + run * 0.14) : -(up01 * (0.12 + run * 0.34) + mid * (0.1 + run * 0.34) + dn01 * (0.04 + run * 0.12)); legs(s, y, z, aW);
          const arm = s > 0 ? B.lArm : B.rArm, fore = s > 0 ? B.lFore : B.rFore, fw = L ? -1 : 1; // arms swing against the legs, then spread for balance
          if (W < 0.4) { const g = 1 - dn01; aimBone(ch, arm, s * lerp(0.85, 0.32, g), lerp(-0.12, fw > 0 ? 0.05 : -0.72, g), lerp(0.1, fw * (0.55 + run * 0.35), g), aW * 0.9); aimBone(ch, fore, s * lerp(0.55, 0.05, g), lerp(0.25, fw > 0 ? 0.75 : -0.35, g), lerp(0.55, fw > 0 ? 0.7 : 0.35, g), aW * 0.9); }
        }
      } else if (st.glide) { if (st.el === 'water') for (const s of [1, -1]) legs(s, -F * 0.8, s * 0.34, 1, 0.06); else for (const s of [1, -1]) legs(s, -F * 0.94, s > 0 ? -0.42 : -0.28, 1); }
      else if (X && (X.R || X.L || X.drop || X.yaw)) trickLegs();
      else if (ch.crW > 0.03 && still < 0.6) { const ph = (ch.cr = (ch.cr || 0) + dt * st.speed * 3.1); for (const s of [1, -1]) { const q = ph + (s > 0 ? 0 : Math.PI); legs(s, stand + Math.max(0, Math.sin(q)) * 0.13, Math.cos(q) * -0.3 + 0.04 - hz, ch.crW); } }
      else { const w = Math.max(stance, ch.crW, Math.min(1, land * 9) * still); if (w > 0.03) { const kk = pose[17] * stance, lz = lerp(0.14, stance > 0.05 ? pose[14] : 0.26, Math.max(stance, ch.crW)) - hz, rz = lerp(-0.1, stance > 0.05 ? pose[15] : -0.22, Math.max(stance, ch.crW)) - hz; const kr = Math.max(0, kk), kl = Math.max(0, -kk); legs(1, lerp(stand, 0.02, kl), lerp(lz, F * 0.96, kl), Math.max(w, kl), 0.12); legs(-1, lerp(stand, 0.02, kr), lerp(rz, F * 0.96, kr), Math.max(w, kr), 0.12); } }
      if (ch.hit > 0 && B.spine) { const k = Math.sin(ch.hit * Math.PI); turnY(ch, B.spine, ch.hitS * 0.55 * k); if (B.head) aimBone(ch, B.head, -ch.hitS * 0.35, 1, -0.3, k * 0.7); if (W < 0.3 && !E) for (const s of [1, -1]) aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.8, -0.45, 0.45, k * 0.6); }
      if (ch.roll > 0) { /* arms are tucked already */ } else if (st.sw > 0) { const c = Math.min(1, st.sw * 5), q = st.t * 6; for (const s of [1, -1]) { aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.8, 0.35 + 0.5 * st.sw, 0.35 + Math.sin(q) * 0.15, c); aimBone(ch, s > 0 ? B.lFore : B.rFore, s * (0.5 - st.sw * 0.8), 0.9, 0.2, c); } }
      else if (W > 0.02) { const c = Math.cos(spin), n = Math.sin(spin), A = (b, i) => { const x = pose[i], z = pose[i + 2]; aimBone(ch, b, x * c + z * n, pose[i + 1], z * c - x * n, W); }; if (B.spine) turnY(ch, B.spine, pose[12] * W * 0.8); A(B.rArm, 0); A(B.rFore, 3); A(B.lArm, 6); A(B.lFore, 9); if (B.head) aimBone(ch, B.head, 0, 1, 0.12, W * 0.6); }
      else if (st.glide) { const e = st.el === 'water' ? -0.25 : 0.12; aimBone(ch, B.rArm, -1, e, 0.1, 1); aimBone(ch, B.lArm, 1, e, 0.1, 1); aimBone(ch, B.rFore, -1, e + 0.1, 0.25, 1); aimBone(ch, B.lFore, 1, e + 0.1, 0.25, 1); }
      else if (E) {
        SPACE = _sp.setFromEuler(_eu.set(X.flip || 0, body.rotation.y, 0)); const arm = (a, u, f) => { if (a) { aimBone(ch, u, a[0], a[1], a[2], eW); aimBone(ch, f, a[3], a[4], a[5], eW); } };
        if (X.tw && B.spine) turnY(ch, B.spine, X.tw * eW); arm(X.r, B.rArm, B.rFore); arm(X.l, B.lArm, B.lFore); if (X.h && B.head) aimBone(ch, B.head, ...X.h, eW); SPACE = null;
      } else if (ch.crW > 0.05) for (const s of [1, -1]) { aimBone(ch, s > 0 ? B.lArm : B.rArm, s * 0.35, -0.75, 0.5, ch.crW * 0.8); aimBone(ch, s > 0 ? B.lFore : B.rFore, -s * 0.15, 0.1, 1, ch.crW * 0.8); }
    }
    if (!st.lite && !st.dead && ch.cur.fin.length) { const want = E && E.tk ? (DEF(E.n).fist ? 1 : 0) : W > 0.3 ? (st.el === 'fire' || st.el === 'earth' ? 1 : 0) : ch.w[2] * (st.el === 'fire' || st.el === 'earth' ? 0.9 : 0.25); ch.fist += (want - ch.fist) * ez(16); if (ch.fist > 0.03) for (const b of ch.cur.fin) b.quaternion.slerp(b.fist, ch.fist * 0.96); }
    if (!st.lite) { root.updateMatrixWorld(true); [B.rHand, B.lHand].forEach((b, i) => { if (!b) return; b.getWorldPosition(ch.v); root.worldToLocal(ch.v); hands[i].position.copy(ch.v); }); }
  };
  return ch;
}
const lerp = (a, b, t) => a + (b - a) * t, DEF = (n) => TRICKS[n] || EMOTES[n] || HABITS[n], angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** turn of the body in a dance; fades in from zero and unwinds the short way at the end */
const yawBack = (y, w, t) => (t < 0.5 ? y * w : angD(y, 0) * w + (y - angD(y, 0)));
let SPACE = null; const _sp = new G.Quaternion(), _eu = new G.Euler();
// Point a bone so that its limb (toward its first child) heads along a direction given in the character's space.
const _a = new G.Vector3(), _b = new G.Vector3(), _d = new G.Vector3(), _q = new G.Quaternion(), _pq = new G.Quaternion(), _rq = new G.Quaternion();
export function aimBone(ch, bone, x, y, z, amt) {
  const child = bone && bone.children.find((c) => c.isBone && !/Eye|Jaw/.test(c.name)); if (!child) return;
  bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false); _a.setFromMatrixPosition(bone.matrixWorld); _b.setFromMatrixPosition(child.matrixWorld).sub(_a).normalize();
  ch.root.getWorldQuaternion(_rq); _d.set(x, y, z).normalize(); if (SPACE) _d.applyQuaternion(SPACE); _d.applyQuaternion(_rq);
  _q.setFromUnitVectors(_b, _d); // world-space turn
  bone.parent.getWorldQuaternion(_pq);
  const local = _pq.clone().invert().multiply(_q).multiply(_pq).multiply(bone.quaternion);
  bone.quaternion.slerp(local, Math.min(1, amt)); bone.updateMatrix();
}
const clamp01 = (v) => Math.max(0, Math.min(1, v)), sm01 = (v) => { v = clamp01(v); return v * v * (3 - 2 * v); }, smooth = (v, a, b) => sm01((v - a) / (b - a));
function legLen(ch) { // real lengths of this model's legs, measured once
  const c = ch.cur; if (c.legs) return c.legs; const p = [c.B.rUp, c.B.rLeg, c.B.rFoot].map((b) => { b.updateWorldMatrix(true, false); return new G.Vector3().setFromMatrixPosition(b.matrixWorld); });
  return (c.legs = { a: p[0].distanceTo(p[1]), b: p[1].distanceTo(p[2]) });
}
/** two-bone leg: put the ankle at (x, y, z) from the hip joint, knee forward, sole level */
function legIK(ch, up, leg, foot, L, x, y, z, w) {
  let d = Math.hypot(x, y, z) || 1; const m = (L.a + L.b) * 0.998; if (d > m) { x *= m / d; y *= m / d; z *= m / d; d = m; } const ux = x / d, uy = y / d, uz = z / d, ca = Math.max(-1, Math.min(1, (L.a * L.a + d * d - L.b * L.b) / (2 * L.a * d))), sa = Math.sqrt(1 - ca * ca);
  let kx = -ux * uz, ky = -uy * uz, kz = 1 - uz * uz; if (kz < 0.08) { kx = -ux * uy; ky = 1 - uy * uy; kz = -uz * uy; } const kl = Math.hypot(kx, ky, kz) || 1, tx = ux * ca + kx / kl * sa, ty = uy * ca + ky / kl * sa, tz = uz * ca + kz / kl * sa;
  aimBone(ch, up, tx, ty, tz, w); aimBone(ch, leg, x - tx * L.a, y - ty * L.a, z - tz * L.a, w); aimBone(ch, foot, x * 0.3, -0.5, 0.87, w * 0.9);
}
const UP = new G.Vector3(0, 1, 0);
function turnY(ch, bone, a) { bone.updateWorldMatrix(true, false); _q.setFromAxisAngle(UP, a); bone.parent.getWorldQuaternion(_pq); bone.quaternion.premultiply(_pq.clone().invert().multiply(_q).multiply(_pq)); bone.updateMatrix(); }
const FIST = new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 0, 1), 1.4), _f = new G.Vector3(), _g = new G.Vector3();
/** how each element runs. out: elbows away from the body, swing: how far the arms go, bend: 1 = forearms up, twist: chest turn, bob: weight, trail: arms streaming behind in a sprint */
const GAIT = { fire: { out: 0.24, swing: 0.95, bend: 1, twist: 0.26, trail: 0 }, water: { out: 0.42, swing: 0.7, bend: 0.55, twist: 0.32, trail: 0.25 }, earth: { out: 0.55, swing: 0.75, bend: 0.8, twist: 0.36, trail: 0 }, air: { out: 0.38, swing: 0.6, bend: 0.4, twist: 0.18, trail: 1 } };
/** walking and running on top of the clips: arms and chest answer the legs, hips turn toward the way of travel */
function stride(ch, w, fight, run) {
  const B = ch.cur.B, g = GAIT[ch.el] || GAIT.fire; if (!B.lFoot || !B.rFoot) return;
  if (Math.abs(ch.mvA) > 0.02 && B.hips && B.waist) { turnY(ch, B.hips, ch.mvA * w); turnY(ch, B.waist, -ch.mvA * w * 0.5); turnY(ch, B.spine, -ch.mvA * w * 0.5); }
  B.lFoot.updateWorldMatrix(true, false); B.rFoot.updateWorldMatrix(true, false); _f.setFromMatrixPosition(B.lFoot.matrixWorld); _g.setFromMatrixPosition(B.rFoot.matrixWorld); _f.sub(_g).applyQuaternion(ch.root.getWorldQuaternion(_rq).invert());
  const k = Math.max(-1, Math.min(1, (_f.x * Math.sin(ch.mvA) + _f.z * Math.cos(ch.mvA)) / lerp(0.55, 0.8, run))); // 1: left foot ahead, so the right arm is ahead
  const dk = k - (ch.kp ?? k); ch.kp = k; ch.kt = performance.now(); if (Math.abs(dk) > 0.004) { const s = Math.sign(dk); if (ch.ks && s !== ch.ks && Math.abs(k) > 0.25) ch.foot = (ch.foot || 0) + 1; ch.ks = s; } // the feet turn back at the moment one lands
  if (B.spine) turnY(ch, B.spine, k * g.twist * lerp(0.5, 1, run) * w * (1 - fight * 0.7)); if (fight > 0.6) return; const a = w * (1 - fight) * lerp(0.45, 0.8, run), tr = g.trail * ch.spr;
  for (const s of [1, -1]) {
    const f = -s * k * g.swing, up = Math.max(0, f), bk = Math.max(0, -f), out = lerp(0.16, g.out, run), bend = g.bend * run;
    aimBone(ch, s > 0 ? B.lArm : B.rArm, s * lerp(out, 0.42, tr), lerp(-0.92 + up * 0.25, -0.35, tr), lerp(f * lerp(0.5, 0.85, run) - 0.08 * run, -0.9 + f * 0.12, tr), a);
    aimBone(ch, s > 0 ? B.lFore : B.rFore, s * lerp(lerp(0.08, 0.1 - up * 0.5, bend), 0.3, tr), lerp(lerp(-0.92, -0.25 + up * 0.95 - bk * 0.3, bend), -0.28, tr), lerp(lerp(0.3 + f * 0.45, 0.85, bend), -0.95, tr), a);
  }
  if (B.head) aimBone(ch, B.head, 0, 1, 0.14 + ch.spr * 0.1, w * 0.45);
}
