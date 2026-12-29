// Elements: Battle - living matter: flames, smoke, spray, dust, wind and thrown stones. Particles are flown by the graphics card.
import { THREE as G, CHEAP, fx, fr } from './engine.js';
import { SUN } from './nature.js';
export const KIND = { flame: 0, smoke: 1, spray: 2, dust: 3, wisp: 4, ember: 5, drop: 6 };
const NZ = 'float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n(p)*.55+n(p*2.1+3.7)*.29+n(p*4.3+9.1)*.16; }';
export class Sprites {
  constructor(scene, max = 3200) {
    this.max = max; this.head = 0; this.t = { value: 0 }; this.lo = 1e9; this.hi = -1; this.dead = new Float32Array(max);
    const g = new G.InstancedBufferGeometry(); g.setAttribute('position', new G.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = ['pA', 'pB', 'pC', 'pD'].map((k) => { const b = new G.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(G.DynamicDrawUsage); g.setAttribute(k, b); return b; }); for (let i = 0; i < max; i++) this.a[0].array[i * 4 + 3] = -1e4;
    const m = new G.ShaderMaterial({ transparent: true, depthWrite: false, blending: G.CustomBlending, blendSrc: G.OneFactor, blendDst: G.OneMinusSrcAlphaFactor, uniforms: { t: this.t, sun: { value: SUN }, light: { value: 1 } },
      vertexShader: `attribute vec4 pA, pB, pC, pD; uniform float t; varying vec2 q; varying vec4 vC; varying vec2 vI; varying float vZ;
        void main(){ float age = t-pA.w, life = pB.w, p = age/life; q = position.xy; vC = vec4(pD.rgb, 1.); vI = vec2(p, pD.a);
          if (p < 0. || p >= 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
          float kind = floor(pD.a), grav = pC.z, drag = pC.w, s = mix(pC.x, pC.y, 1.-pow(1.-p,1.7)); float e = drag > .01 ? (1.-exp(-drag*age))/drag : age; vec3 w = pA.xyz + pB.xyz*e; w.y -= .5*grav*age*age*(drag > .01 ? 1./(1.+drag*age*.5) : 1.);
          vec4 mv = viewMatrix*vec4(w,1.); vec3 vel = pB.xyz*exp(-drag*age); vel.y -= grav*age; vec2 d = (viewMatrix*vec4(vel,0.)).xy; float sp = length(d); vec2 c = position.xy; float a = fract(pD.a)*6.283;
          if (kind == 4. || kind == 5. || kind == 6.) { vec2 u = sp > .01 ? d/sp : vec2(0.,1.); float len = kind == 4. ? 1.+min(5.,sp*.28) : 1.+min(4., sp*.16); c = u*position.y*len + vec2(-u.y,u.x)*position.x*(kind == 4. ? .32 : 1.); }
          else { if (kind == 0.) { a = (fract(pD.a)-.5)*1.1; } else a += p*(fract(pD.a*7.)-.5)*2.; c = mat2(cos(a),sin(a),-sin(a),cos(a))*c; if (kind == 0.) c.y *= 1.3; }
          mv.xy += c*s; vZ = -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `precision highp float; uniform float t, light; uniform vec3 sun; varying vec2 q; varying vec4 vC; varying vec2 vI; varying float vZ; ${NZ}
        void main(){ float p = vI.x, kind = floor(vI.y), sd = fract(vI.y)*91.7, d = length(q); if (d > 1.) discard; float near = smoothstep(.35, 1.3, vZ);
          if (kind == 0.) { vec2 u = q*vec2(1.5,1.05); u.x += (fb(vec2(q.x*2.+sd, q.y*1.6-t*2.6+sd))-.5)*.9; float f = fb(vec2(u.x*2.1+sd, u.y*1.7-t*3.6+sd*2.)), body = 1.-length(vec2(u.x*(1.+max(0.,q.y)*.9), u.y*.92+.12)), v = body*1.35+(f-.5)*1.5-p*.95, k = smoothstep(.0,.5,v)*smoothstep(1.,.8,d);
            vec3 c = mix(vec3(.42,.025,.0), vec3(1.05,.17,.012), smoothstep(.05,.5,v)); c = mix(c, vec3(1.5,.5,.05), smoothstep(.45,.95,v)); c = mix(c, vec3(1.8,1.05,.35), smoothstep(1.,1.5,v)); c *= mix(vec3(1.), vC.rgb*1.4, .25); float fade = k*(1.-p*p)*near; gl_FragColor = vec4(c*fade*.82, fade*.6); }
          else if (kind == 1. || kind == 3.) { float f = fb(q*1.7+sd+vec2(0.,-p*1.2)), v = smoothstep(.95,.1,d+(f-.5)*1.1), a = v*(1.-p)*smoothstep(0.,.12,p)*(kind == 1. ? .5 : .62)*near; vec2 g = vec2(fb(q*1.7+sd+vec2(.18,-p*1.2)), fb(q*1.7+sd+vec2(0.,.18-p*1.2)))-f; float lit = clamp(.62+dot(g, vec2(-1.6,2.2))*1.6+q.y*.18, .25, 1.25); gl_FragColor = vec4(vC.rgb*lit*light*a, a); }
          else if (kind == 2.) { float f = n(q*3.3+sd+p), f2 = n(q*8.5+sd*2.-p*2.), v = smoothstep(.52+p*.28,.8,f*.62+f2*.5+(1.-d)*.32), a = v*smoothstep(1.,.55,d)*(1.-p*p)*near; float hl = smoothstep(.66,.9,f2); vec3 c = mix(vC.rgb*.8, vec3(.93,.98,1.), .35+hl*.6)*light; gl_FragColor = vec4(c*a*.92+hl*a*.25, a*.8); }
          else if (kind == 4.) { float e = smoothstep(1.,.0,abs(q.x))*smoothstep(1.,.2,abs(q.y)), s = .45+.55*n(vec2(q.x*5.+sd, q.y*2.-t*3.)); float a = e*e*s*(1.-p)*smoothstep(0.,.15,p)*.34*near; gl_FragColor = vec4(mix(vC.rgb,vec3(1.),.5)*a*light, a*.55); }
          else if (kind == 5.) { float a = smoothstep(1.,.0,d)*(1.-p); float fl = .6+.4*sin(t*31.+sd); gl_FragColor = vec4(mix(vec3(1.5,.28,.02), vec3(2.4,1.3,.4), (1.-p)*fl)*a*a*1.4, a*.15); }
          else { float z = sqrt(max(0.,1.-d*d)); vec3 nn = vec3(q, z); float spc = pow(max(dot(nn, normalize(vec3(-.4,.7,.6))),0.),24.), rim = pow(1.-z,2.); float a = smoothstep(1.,.85,d)*(1.-p*p)*near; gl_FragColor = vec4((vC.rgb*(.35+.5*rim)*light + spc*1.4)*a, a*(.38+.5*rim)); }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    this.mesh = new G.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; g.instanceCount = max; scene.add(this.mesh); this.m = m; this.c = new G.Color(); this.q = 1;
  }
  emit(kind, x, y, z, vx, vy, vz, color, life, s0, s1, grav = 0, drag = 0) {
    if (CHEAP || (this.q < 1 && fx() > this.q)) return; const i = this.head; this.head = (i + 1) % this.max; const [A, B, C, D] = this.a, k = i * 4; this.c.set(color);
    A.array[k] = x; A.array[k + 1] = y; A.array[k + 2] = z; A.array[k + 3] = this.t.value; B.array[k] = vx; B.array[k + 1] = vy; B.array[k + 2] = vz; B.array[k + 3] = life; C.array[k] = s0; C.array[k + 1] = s1; C.array[k + 2] = grav; C.array[k + 3] = drag; D.array[k] = this.c.r; D.array[k + 1] = this.c.g; D.array[k + 2] = this.c.b; D.array[k + 3] = kind + fx() * 0.98;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
  }
  update(dt) { this.t.value += dt; if (this.hi < 0) return; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
  clear() { const A = this.a[0].array; for (let i = 0; i < this.max; i++) A[i * 4 + 3] = -1e4; this.lo = 0; this.hi = this.max - 1; }
}
/** real broken stones that fly, bounce and roll to a stop */
export class Debris {
  constructor(scene, geo, mat, ground, max = 170, solid = null) { this.max = max; this.head = 0; this.ground = ground; this.solid = solid; this.p = Array.from({ length: max }, () => ({ l: 0 })); this.mesh = new G.InstancedMesh(geo, mat, max); this.mesh.castShadow = !CHEAP; this.mesh.frustumCulled = false; this.m = new G.Matrix4(); this.e = new G.Euler(); this.q = new G.Quaternion(); this.v = new G.Vector3(); this.s = new G.Vector3(); this.m.makeScale(0, 0, 0); for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.m); scene.add(this.mesh); this.live = false; }
  throw(x, y, z, n, spd, size = 0.14, dx = 0, dz = 0) { if (CHEAP) return; for (let k = 0; k < n; k++) { const a = fx() * 6.283, s = fr(0.35, 1) * spd, o = this.p[this.head]; this.head = (this.head + 1) % this.max; Object.assign(o, { x, y, z, vx: Math.cos(a) * s * 0.7 + dx, vy: fr(0.5, 1.2) * spd, vz: Math.sin(a) * s * 0.7 + dz, a: fx() * 6, b: fx() * 6, ra: fr(-12, 12), rb: fr(-12, 12), s: size * fr(0.4, 1.3), l: fr(2.2, 4.4), rest: 0 }); } this.live = true; }
  update(dt) {
    if (!this.live) return; let any = false;
    for (let i = 0; i < this.max; i++) { const o = this.p[i]; if (o.l <= 0) { if (o.on) { o.on = 0; this.m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, this.m); any = true; } continue; }
      any = true; o.on = 1; o.l -= dt; if (o.rest && o.l > 0.34) continue; /* lies still: nothing to work out */ o.vy -= 20 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const v2 = o.vx * o.vx + o.vz * o.vz; if (v2 > 9 && this.solid && this.solid(o.x, o.y, o.z)) { o.x -= o.vx * dt; o.z -= o.vz * dt; o.vx *= -0.4; o.vz *= -0.4; } const g0 = this.ground(o.x, o.z), g = g0 + o.s * 0.5; if (o.y < g) { o.y = g; if (o.vy < -1.5) { o.vy *= -0.38; o.vx *= 0.72; o.vz *= 0.72; } else { o.vy = 0; const f = Math.max(0, 1 - 2.6 * dt), sx = (this.ground(o.x + 0.35, o.z) - g0) / 0.35, sz = (this.ground(o.x, o.z + 0.35) - g0) / 0.35; /* down the slope */ o.vx = o.vx * f - sx * 13 * dt; o.vz = o.vz * f - sz * 13 * dt; if (v2 < 0.05 && Math.abs(sx) + Math.abs(sz) < 0.25) o.rest = 1; } const r = 1 / Math.max(0.05, o.s * 0.6); o.ra = Math.max(-16, Math.min(16, o.vz * r)); o.rb = Math.max(-16, Math.min(16, -o.vx * r)); } o.a += o.ra * dt; o.b += o.rb * dt; const k = o.s * Math.min(1, o.l * 3); this.m.compose(this.v.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(o.a, 0, o.b)), this.s.set(k, k * 0.8, k * 0.9)); this.mesh.setMatrixAt(i, this.m); }
    this.mesh.instanceMatrix.needsUpdate = true; this.live = any;
  }
  clear() { this.p.forEach((o) => { o.l = 0; }); this.live = true; }
}
