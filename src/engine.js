// Elements - engine helpers: seeded rng, toon + outline materials, particles, audio, input.
import * as THREE from 'three';
import { audio } from './sound.js';
export { THREE, audio };

export const params = new URLSearchParams(location.search);
export const CHEAP = params.get('render') === 'cheap';
export const tune = new Proxy({}, { get: (_, k) => window.CONFIG[k].value });

// ---- seeded rng (mulberry32): every gameplay random call goes through rng() ----------------
let seed = 1;
export function setSeed(s) { seed = s | 0; }
export function rng() {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rr = (a, b) => a + (b - a) * rng();
// cosmetic randomness (particles, shake, audio noise) has its own stream: it never moves play
let fxs = 12345;
export const fx = () => { fxs = (Math.imul(fxs, 1664525) + 1013904223) >>> 0; return fxs / 4294967296; };
export const fr = (a, b) => a + (b - a) * fx();
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angLerp(a, b, t) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}
export const angDiff = (a, b) => ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;

// ---- renderer ----------------------------------------------------------------------------
export function createRenderer(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !CHEAP, powerPreference: 'high-performance' });
  r.setPixelRatio(CHEAP ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  r.debug.checkShaderErrors = new URLSearchParams(location.search).get('dev') === '1' && new URLSearchParams(location.search).has('shaders'); // asking for the log makes the browser stop and wait
  r.shadowMap.enabled = !CHEAP;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  return r;
}

/** what the camera sees this frame */
export const view = { f: new THREE.Frustum(), m: new THREE.Matrix4(), s: new THREE.Sphere(),
  set(cam) { cam.updateMatrixWorld(); this.f.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); },
  sees(x, y, z, r) { this.s.center.set(x, y, z); this.s.radius = r; return this.f.intersectsSphere(this.s); } };
/** a hidden body does not work out the places of its bones */
export const lazy = (o) => { const f = o.updateMatrixWorld; o.updateMatrixWorld = function (x) { if (this.visible) f.call(this, x); }; return o; };
/** one big crowd of copies becomes many small ones by place, so that those out of sight are not drawn */
export function splitCrowd(im, cell, into) {
  const by = new Map(), m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); p.setFromMatrixPosition(m); const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(m.clone()); }
  for (const l of by.values()) { const q = new THREE.InstancedMesh(im.geometry, im.material, l.length); l.forEach((a, i) => q.setMatrixAt(i, a)); q.castShadow = im.castShadow; q.receiveShadow = im.receiveShadow; q.computeBoundingSphere(); into.add(q); }
  im.dispose();
}

/** An unlit glowing mesh (energy, eyes, runes). */
export function glow(geo, color, o = {}) {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: o.opacity ?? 1, depthWrite: false,
    blending: o.add === false ? THREE.NormalBlending : THREE.AdditiveBlending, side: o.side ?? THREE.FrontSide,
  }));
  m.castShadow = false; return m;
}

// ---- particles: one Points object, pooled ----------------------------------------------------
export class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.head = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.mlife = new Float32Array(max);
    this.grav = new Float32Array(max); this.drag = new Float32Array(max); this.s0 = new Float32Array(max); this.s1 = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 500 } }, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute float size; attribute float alpha; uniform float scale; varying vec3 vc; varying float va, vs, vz;
        void main(){ vc = color; va = alpha; vs = float(gl_VertexID)*1.37; vz = size; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*scale/max(0.1,-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vc; varying float va, vs, vz;
        float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec2 q = gl_PointCoord-0.5; float d = length(q), big = smoothstep(.25,.55,vz); if (big>0.) { float c = cos(vs), s = sin(vs); vec2 r = mat2(c,-s,s,c)*q; float w = n(r*5.+vs)*.6+n(r*11.+vs*2.)*.4; d += (w-.45)*.34*big; } float a = smoothstep(0.5,0.05,d)*va; if(a<0.01) discard;
        gl_FragColor = vec4(pow(vc, vec3(0.8)), a); }`,
    });
    this.mat.vertexColors = true;
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    scene.add(this.points); this.g = g; this._c = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, color, life, s0, s1, grav = 0, drag = 0) {
    const i = this.head; this.head = (i + 1) % this.max; const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z;
    this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this._c.set(color); this.col[k] = this._c.r; this.col[k + 1] = this._c.g; this.col[k + 2] = this._c.b;
    this.life[i] = this.mlife[i] = life; this.s0[i] = s0; this.s1[i] = s1; this.grav[i] = grav; this.drag[i] = drag;
    this.size[i] = s0; this.alpha[i] = 1;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.size[i] = 0; this.alpha[i] = 0; continue; }
      const k = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[k + 1] -= this.grav[i] * dt;
      this.vel[k] *= d; this.vel[k + 1] *= d; this.vel[k + 2] *= d;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      const t = 1 - this.life[i] / this.mlife[i];
      this.size[i] = lerp(this.s0[i], this.s1[i], t); this.alpha[i] = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true;
    this.g.attributes.size.needsUpdate = true; this.g.attributes.alpha.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.size.fill(0); this.alpha.fill(0); }
}

// ---- input: keys by position, mouse buttons as Mouse0 / Mouse2, wheel, pointer lock mouse-look -----
export const input = {
  down: new Set(), hit: new Set(), dx: 0, dy: 0, wheel: 0, hadLock: false, locked: false, noLock: false, free: false, // free: the mouse is a pointer, not a camera
  pressed(c) { return this.hit.has(c); }, held(c) { return this.down.has(c); },
  endStep() { this.hit.clear(); },
};
export function installInput(canvas) {
  addEventListener('keydown', (e) => {
    audio.start(); const f = e.target; if (f && (f.tagName === 'SELECT' || (f.tagName === 'INPUT' && f.type !== 'range' && f.type !== 'checkbox'))) return; // typing, not playing
    if (!e.repeat) { input.down.add(e.code); input.hit.add(e.code); }
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', (e) => input.down.delete(e.code));
  addEventListener('blur', () => input.down.clear());
  canvas.addEventListener('pointerdown', (e) => {
    audio.start(); if (input.free) return; const c = 'Mouse' + (e.button === 2 ? 2 : 0);
    input.down.add(c); input.hit.add(c);
    if (!input.locked && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { input.noLock = true; }); } catch (_) { input.noLock = true; } }
  });
  addEventListener('pointerup', (e) => input.down.delete('Mouse' + (e.button === 2 ? 2 : 0)));
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // without pointer lock (embedded page), dragging the mouse turns the camera; arrow keys always do
  addEventListener('mousemove', (e) => { if (input.locked || (input.noLock && e.buttons)) { input.dx += e.movementX; input.dy += e.movementY; } });
  document.addEventListener('pointerlockerror', () => { input.noLock = true; });
  addEventListener('wheel', (e) => { if (e.target && e.target.closest && e.target.closest('#chat,#win,#side,#edtools,#edset,#adm')) return; input.wheel += Math.sign(e.deltaY); }, { passive: true });
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === canvas; if (input.locked) input.hadLock = true;
  });
}
