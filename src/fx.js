// Elements - visual effects: slash arcs, ground rings, element particle presets. Cosmetic only.
import { THREE, fx, fr } from './engine.js';
import { ELCOL } from './elements.js';
import { KIND } from './sprites.js';
const G = THREE;

const PAL = {
  fire: [0xff6a2b, 0xffb347, 0xffe08a, 0xff3d1a],
  water: [0x2bb8ff, 0x8fe3ff, 0xffffff, 0x1a7be0],
  earth: [0xd1a24a, 0x8a6a3d, 0xf0d08a, 0x5a4a35],
  air: [0x9fe8d0, 0xffffff, 0xc8fff0, 0x6fd0b8],
  poison: [0x9fdc40, 0x5f8f20, 0xd0ff80, 0x3f6010],
};
const pick = (el) => { const p = PAL[el]; return p[(fx() * p.length) | 0]; };

const waveGeo = new G.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shaftGeo = new G.CylinderGeometry(1, 1, 1, 24, 1, true), base = { transparent: true, depthWrite: false, blending: G.AdditiveBlending, side: G.DoubleSide, fog: false };
const NZ = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }';
const waveMat = (c) => new G.ShaderMaterial({ ...base, uniforms: { c: { value: new G.Color(c) }, a: { value: 0 }, p: { value: 0 }, seed: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 c; uniform float a,p,seed; varying vec2 v; ${NZ} void main(){ float r = length(v), an = atan(v.y,v.x), w = n(vec2(an*3.+seed, r*4.-p*3.))*.6+n(vec2(an*9.+seed, r*9.))*.4; float d = r + (w-.5)*.22, k = smoothstep(.45,.8,d)*smoothstep(.92,.8,d) + .22*smoothstep(.8,.1,d)*(1.-p); gl_FragColor = vec4(c*(.7+w), k*a*(.4+w)); }` });
const shaftMat = (c) => new G.ShaderMaterial({ ...base, uniforms: { c: { value: new G.Color(c) }, a: { value: 0 } }, vertexShader: 'varying vec2 v; varying float f; void main(){ v = uv; vec3 n = normalize(normalMatrix*normal), e = normalize(-(modelViewMatrix*vec4(position,1.)).xyz); f = abs(dot(n,e)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 c; uniform float a; varying vec2 v; varying float f; ${NZ} void main(){ float w = n(vec2(v.x*14., v.y*3.)); gl_FragColor = vec4(c, a*pow(max(f,0.),2.2)*smoothstep(1.,.25,v.y)*(.5+w)); }` });

const cutMat = (c) => new G.ShaderMaterial({ ...base, uniforms: { c: { value: new G.Color(c) }, a: { value: 0 }, p: { value: 0 }, half1: { value: 1 }, rg: { value: 1 }, dir: { value: 1 }, seed: { value: 0 } }, vertexShader: 'varying vec2 v; uniform float rg; void main(){ v = position.xy/rg; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 c; uniform float a,p,half1,dir,seed; varying vec2 v; ${NZ} void main(){ float r = length(v), k = atan(v.y,v.x)/half1*.5*dir+.5, head = p*1.5, d = head-k; float tail = smoothstep(0.,.05,d)*(1.-smoothstep(.1,.75,d)), side = smoothstep(.45,.82,r)*(1.-smoothstep(.93,1.,r)), w = n(vec2(k*9.+seed-p*4.,r*13.)); float f = tail*side*(.35+.9*w)*smoothstep(0.,.06,k)*(1.-smoothstep(.94,1.,k)); gl_FragColor = vec4(mix(c,vec3(1.),smoothstep(.6,1.,f)*.8),f*a); }` });

export function createFx(scene, glowP, solidP, SP) {
  const list = [], geoCache = new Map();
  const ringGeo = (a, b, seg, start = 0, len = Math.PI * 2) => {
    const k = [a, b, seg, start, len].join('|');
    if (!geoCache.has(k)) geoCache.set(k, new G.RingGeometry(a, b, seg, 1, start, len));
    return geoCache.get(k);
  };
  const amat = (c, o) => new G.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: G.AdditiveBlending, side: G.DoubleSide });
  function add(obj, dur, upd) { scene.add(obj); list.push({ obj, t: 0, dur, upd }); }

  const api = {
    /** one of each kind of effect, kept for ever: the graphics card then never has to build them again in a fight */
    keep: [new G.Mesh(waveGeo, waveMat(0)), new G.Mesh(waveGeo, shaftMat(0)), new G.Mesh(waveGeo, cutMat(0)), new G.Mesh(waveGeo, amat(0, 0.5))],
    add,
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i]; f.t += dt; const p = Math.min(1, f.t / f.dur);
        if (f.upd) f.upd(p, f.obj);
        if (p >= 1) { scene.remove(f.obj); if (!f.keep) f.obj.traverse((o) => { if (o.material) o.material.dispose(); }); list.splice(i, 1); }
      }
    },
    clear() { list.forEach((f) => { scene.remove(f.obj); }); list.length = 0; },
    /** for objects made from shared materials */
    add2(obj, dur, upd) { scene.add(obj); list.push({ obj, t: 0, dur, upd, keep: true }); },
    /** arc slash on the ground in front of the hero */
    slash(el, x, y, z, yaw, range, angDeg) {
      const ang = angDeg * Math.PI / 180, pivot = new G.Group(); pivot.position.set(x, y, z); pivot.rotation.y = yaw - Math.PI / 2;
      const m = new G.Mesh(ringGeo(range * 0.4, range, 28, -ang / 2, ang), amat(ELCOL[el], 0.85)); m.rotation.x = -Math.PI / 2; pivot.add(m);
      const m2 = new G.Mesh(ringGeo(range * 0.78, range * 0.98, 28, -ang / 2, ang), amat(0xffffff, 0.8)); m2.rotation.x = -Math.PI / 2; m2.position.y = 0.02; pivot.add(m2);
      add(pivot, 0.28, (p) => { const s = 0.75 + p * 0.4; pivot.scale.set(s, 1, s); m.material.opacity = 0.85 * (1 - p); m2.material.opacity = 0.8 * (1 - p * p); });
      // particles along the arc
      for (let i = 0; i < 18; i++) {
        const a = (yaw - ang / 2) + fx() * ang, r = range * (0.45 + fx() * 0.55);
        api.spark(el, x + Math.sin(a) * r, y + fr(0, 0.5), z + Math.cos(a) * r, 1);
      }
    },
/** the trace of a blow: a thin arc of the element that runs along the swing and fades. lean tips the arc, dir: 1 or -1 */
    cut(el, x, y, z, yaw, range, angDeg, dir = 1, lean = 0.25) {
      const half = Math.min(170, angDeg) * Math.PI / 360, g = new G.Group(), m = new G.Mesh(ringGeo(range * 0.4, range, 40, -half, half * 2), cutMat(ELCOL[el])), u = m.material.uniforms; g.position.set(x, y, z); g.rotation.y = yaw - Math.PI / 2; m.rotation.set(-Math.PI / 2 + lean * dir, 0, 0); g.add(m); u.half1.value = half; u.dir.value = dir; u.seed.value = fx() * 40; u.rg.value = range;
      add(g, 0.42, (p) => { u.p.value = p; u.a.value = 1.15 * (1 - p * p); });
    },
    ring(x, z, r0, r1, color, dur, y = 0.06, op = 0.8) {
      const m = new G.Mesh(waveGeo, waveMat(color)); m.position.set(x, y + 0.12, z); m.renderOrder = 4; const u = m.material.uniforms; u.seed.value = fx() * 50;
      add(m, dur * 1.25, (p) => { const r = (r0 + (r1 - r0) * (1 - Math.pow(1 - p, 2.4))) * 1.25; m.scale.set(r, 1, r); u.a.value = op * 0.62 * (1 - p) * (1 - p); u.p.value = p; });
    },
    /** a soft shaft of light that thins out */
    pillar(x, z, color, h, dur, w = 0.8, y = 0) {
      const m = new G.Mesh(shaftGeo, shaftMat(color)); m.position.set(x, y + h / 2, z); m.scale.set(w * 1.6, h, w * 1.6); const u = m.material.uniforms;
      add(m, dur, (p) => { m.scale.x = m.scale.z = w * 1.6 * (1 - p * 0.55); u.a.value = 0.5 * (1 - p) ** 1.5; });
    },
    /** one element-coloured particle */
    spark(el, x, y, z, n = 1, spd = 1) {
      for (let i = 0; i < n; i++) {
        const c = pick(el), vx = fr(-1, 1) * spd, vz = fr(-1, 1) * spd;
        if (el === 'fire') SP.emit(KIND.flame, x, y, z, vx * 0.6, fr(1, 2.6), vz * 0.6, 0xffffff, fr(0.4, 0.8), fr(0.25, 0.4), fr(0.4, 0.75), -1, 0.6);
        else if (el === 'water') SP.emit(fx() < 0.5 ? KIND.drop : KIND.spray, x, y, z, vx * 1.5, fr(1, 3.4), vz * 1.5, 0x5f9fb8, fr(0.4, 0.8), fr(0.05, 0.18), fr(0.04, 0.4), 9, 0.4);
        else if (el === 'earth') solidP.emit(x, y, z, vx * 3, fr(2, 6), vz * 3, c, fr(0.5, 0.9), fr(0.22, 0.4), 0.1, 14, 0.3);
        else SP.emit(KIND.wisp, x, y, z, vx * 5, fr(-0.4, 1), vz * 5, 0xd8f0ea, fr(0.3, 0.6), fr(0.12, 0.25), fr(0.3, 0.5), 0, 2.4);
      }
    },
    burst(el, x, y, z, n, spd = 4) {
      for (let i = 0; i < n; i++) {
        const a = fx() * Math.PI * 2, e = fr(-0.2, 1), s = fr(0.4, 1) * spd, c = pick(el);
        const vx = Math.cos(a) * s, vz = Math.sin(a) * s, vy = e * s * 0.9;
        if (el === 'fire') { if (i % 3 === 0) SP.emit(KIND.ember, x, y, z, vx * 1.3, vy + 2, vz * 1.3, 0xffffff, fr(0.5, 1.2), fr(0.03, 0.07), 0.01, 5, 1); else SP.emit(KIND.flame, x + vx * 0.03, y + vy * 0.03, z + vz * 0.03, vx * 0.75, vy * 0.75 + 0.8, vz * 0.75, 0xffffff, fr(0.3, 0.75), fr(0.3, 0.55), fr(0.7, 1.35), -2, 2.4); continue; }
        if (el === 'water') { const k = i % 5; SP.emit(k < 3 ? KIND.spray : KIND.drop, x, y, z, vx, vy + 1.6, vz, 0x6aa6bc, fr(0.4, 0.9), k < 3 ? fr(0.18, 0.35) : fr(0.04, 0.09), k < 3 ? fr(0.55, 1.05) : 0.03, 10, 0.7); continue; }
        if (el === 'air') { SP.emit(i % 4 ? KIND.wisp : KIND.dust, x, y, z, vx * 1.4, vy * 0.5, vz * 1.4, i % 4 ? 0xe4f4f0 : 0xb8ab90, fr(0.35, 0.8), fr(0.15, 0.3), fr(0.5, 1), 0, 2.6); continue; }
        if (el === 'earth') { if (i % 2) SP.emit(KIND.dust, x, y, z, vx * 0.6, vy * 0.4 + 0.8, vz * 0.6, i % 4 === 1 ? 0x8f7c60 : 0xa8967a, fr(0.8, 1.7), fr(0.35, 0.6), fr(1.1, 2), -0.3, 2); else solidP.emit(x, y, z, vx, vy + 3, vz, c, fr(0.5, 1), fr(0.06, 0.14), 0.05, 16, 0.2); }
        else glowP.emit(x, y, z, vx, vy, vz, c, fr(0.35, 0.8), fr(0.4, 0.8), 0.05, el === 'water' ? 6 : el === 'fire' ? -1.5 : 0, el === 'air' ? 2.5 : 1);
      }
    },
    /** generic coloured burst (enemy deaths, impacts) */
    colorBurst(color, x, y, z, n, spd, life = 0.6, size = 0.5, grav = 3, solid = false) {
      for (let i = 0; i < n; i++) {
        const a = fx() * Math.PI * 2, e = fr(-0.3, 1), s = fr(0.3, 1) * spd;
        if (solid) SP.emit(color === 0x3a302a || color === 0x4a4038 ? KIND.smoke : KIND.dust, x, y, z, Math.cos(a) * s, e * s, Math.sin(a) * s, color, fr(life * 0.9, life * 1.6), size * 0.5, size * 1.25, Math.min(0, grav), 1.6);
        else glowP.emit(x, y, z, Math.cos(a) * s, e * s, Math.sin(a) * s, color, fr(life * 0.6, life), fr(size * 0.6, size), 0.05, grav, 0.8);
      }
    },
    trail(el, x, y, z) { api.spark(el, x, y, z, 2, 0.6); },
  };
  return api;
}
