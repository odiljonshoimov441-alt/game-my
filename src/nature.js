// Elements: Battle - how the outdoors looks: surface textures, sky and weather, water, trees, grass, rain.
import { THREE, CHEAP, clamp, lerp, view } from './engine.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const G = THREE;
let _s = 4411; const R = () => { _s = (_s + 0x6D2B79F5) | 0; let t = Math.imul(_s ^ (_s >>> 15), _s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, rr = (a, b) => a + (b - a) * R();
const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const SUN = new G.Vector3(-0.5, 0.72, 0.42).normalize();
// ------------------------------------------------ tileable textures (rgb = tone, a = height)
const TS = CHEAP ? 128 : 512;
function tn(u, v, p, s) { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), m = (k) => ((k % p) + p) % p, A = hash(m(i), m(j), s), B = hash(m(i + 1), m(j), s), C = hash(m(i), m(j + 1), s), D = hash(m(i + 1), m(j + 1), s); return A + (B - A) * f + (C - A) * g + (A - B - C + D) * f * g; }
const tf = (u, v, p, s, o) => { let r = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { r += a * tn(u, v, p, s + i); n += a; a *= 0.5; p *= 2; } return r / n; };
function tc(u, v, p, s) { const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let k = -1; k < 2; k++) for (let l = -1; l < 2; l++) { const X = i + k, Y = j + l, mx = ((X % p) + p) % p, my = ((Y % p) + p) % p, d = Math.hypot(X + hash(mx, my, s) - x, Y + hash(mx, my, s + 7) - y); if (d < a) { b = a; a = d; id = hash(mx, my, s + 3); } else if (d < b) b = d; } return [a, b, id]; }
function tex(fn) { const d = new Uint8Array(TS * TS * 4); for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) { const c = fn(i / TS, j / TS), k = (j * TS + i) * 4; for (let q = 0; q < 4; q++) d[k + q] = clamp(c[q], 0, 1) * 255; } const t = new G.DataTexture(d, TS, TS, G.RGBAFormat); t.wrapS = t.wrapT = G.RepeatWrapping; t.magFilter = G.LinearFilter; t.minFilter = G.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
export const TEX = {};
export function makeTextures() {
  TEX.grass = tex((u, v) => { const a = tf(u, v, 8, 1, 6), b = tn(u, v, 128, 9), s = tn(u * 1, v, 64, 21) * 0.5 + tn(u, v, 200, 31) * 0.5, h = a * 0.45 + b * 0.25 + s * 0.3, g = 0.28 + h * 0.5; return [g * 1.03 + (a - 0.5) * 0.12, g * 1.02, g * 0.9, h]; });
  TEX.dirt = tex((u, v) => { const a = tf(u, v, 6, 41, 6), c = tc(u, v, 22, 5), p = c[2] > 0.62 ? clamp(1 - c[0] * 2.4, 0, 1) : 0, h = a * 0.6 + p * 0.45, g = 0.3 + a * 0.38 + p * 0.16; return [g * 1.02, g, g * 0.96, h]; });
  TEX.rock = tex((u, v) => { const w = tf(u, v, 5, 61, 4) * 0.16, c = tc(u + w, v + w * 0.6, 5, 12), e = clamp((c[1] - c[0]) * 5, 0, 1), a = tf(u, v, 10, 71, 6), st = tf(u, v * 1, 40, 81, 3), h = 0.35 * e + a * 0.5 + st * 0.15, g = 0.2 + h * 0.52; return [g * 1.01, g, g * 0.985, h]; });
  TEX.sand = tex((u, v) => { const w = tf(u, v, 4, 91, 3), r = Math.sin((v * 22 + w * 3.2) * Math.PI * 2) * 0.5 + 0.5, f = tn(u, v, 256, 95), h = r * 0.45 + f * 0.3 + w * 0.25, g = 0.4 + r * 0.08 + f * 0.14; return [g, g, g, h]; });
  TEX.plaster = tex((u, v) => { const a = tf(u, v, 6, 101, 6), s = tf(u, v, 3, 111, 3), g = 0.42 + (a - 0.5) * 0.2 + (s - 0.5) * 0.24; const br = s > 0.63 ? clamp((s - 0.63) * 9, 0, 1) : 0, y = v * 24, x = u * 10 + (Math.floor(y) % 2) * 0.5, m = Math.min(y % 1, 1 - y % 1) < 0.1 || Math.min(x % 1, 1 - x % 1) < 0.05 ? 0 : 1; const b = [0.4 + 0.1 * hash(Math.floor(x), Math.floor(y), 4), 0.27, 0.2].map((q) => (m ? q : 0.33)); return [lerp(g, b[0], br), lerp(g, b[1], br), lerp(g, b[2], br), a * 0.5 + 0.4 - br * 0.4 + br * m * 0.25]; });
  TEX.wood = tex((u, v) => { const pl = Math.floor(u * 8), e = Math.min((u * 8) % 1, 1 - (u * 8) % 1), a = tf(u * 1, v, 4, 120 + pl, 2), g0 = Math.sin((u * 60 + a * 5) * Math.PI) * 0.5 + 0.5, f = tn(u, v, 128, 131), t = hash(pl, 1, 9), gap = e < 0.035 ? 0 : 1, g = (0.3 + 0.12 * g0 + 0.1 * f + 0.14 * t) * (gap ? 1 : 0.35); return [g * 1.06, g, g * 0.93, gap * (0.5 + g0 * 0.3 + f * 0.2)]; });
  TEX.tile = tex((u, v) => { const y = v * 12, r = Math.floor(y), x = u * 14 + (r % 2) * 0.5, fx = x % 1, fy = y % 1, c = Math.sqrt(Math.max(0, 1 - (fx * 2 - 1) ** 2)), id = hash(Math.floor(x) % 14, r, 3), h = c * 0.6 + (1 - fy) * 0.4, g = (0.27 + 0.2 * id + 0.1 * tf(u, v, 20, 141, 3)) * (0.55 + 0.45 * Math.min(1, c * 1.6)) * (fy < 0.07 ? 0.5 : 1); return [g, g, g, h]; });
  TEX.stone = tex((u, v) => { const y = v * 6, r = Math.floor(y), x = u * 4 + (r % 2) * 0.5, e = Math.min(x % 1, 1 - x % 1) * 1.5, q = Math.min(y % 1, 1 - y % 1), m = clamp(Math.min(e, q) * 14, 0, 1), a = tf(u, v, 8, 151, 6), id = hash(Math.floor(x) % 4, r, 6), g = (0.32 + 0.14 * id + 0.24 * (a - 0.5)) * (0.6 + 0.4 * m) + 0.06; return [g, g, g * 0.98, m * 0.6 + a * 0.4]; });
  const wave = (() => { const n = CHEAP ? 128 : 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = tf(i / n, j / n, 5, 161, 5) + 0.5 * (1 - Math.abs(tf(i / n, j / n, 9, 171, 3) * 2 - 1)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n], b = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i], k = (j * n + i) * 4, l = Math.hypot(a * 5, b * 5, 1); d[k] = (-a * 5 / l * 0.5 + 0.5) * 255; d[k + 1] = (-b * 5 / l * 0.5 + 0.5) * 255; d[k + 2] = h[j * n + i] / 1.5 * 255; d[k + 3] = 255; } const t = new G.DataTexture(d, n, n); t.wrapS = t.wrapT = G.RepeatWrapping; t.magFilter = G.LinearFilter; t.minFilter = G.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; })(); TEX.wave = wave;
}
export const U = { t: { value: 0 }, wet: { value: 0 }, wind: { value: 0.5 }, light: { value: 1 }, me: { value: new G.Vector3() } };
const BUMP = 'vec3 bumpN(vec3 n, float H){ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy,n), r2 = cross(n,sx); float det = dot(sx,r1); vec3 g = sign(det)*(dFdx(H)*r1 + dFdy(H)*r2); return normalize(abs(det)*n - g); }';
/** standard material with a world-space texture on all sides (walls, rocks, crates, stone) */
export function surface(t, scale, depth, o = {}) {
  const m = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { sT: { value: TEX[t] }, wet: U.wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP, wN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 mm = modelMatrix; 
      #ifdef USE_INSTANCING
        mm = modelMatrix*instanceMatrix;
      #endif
      wP = (mm*vec4(position,1.)).xyz; wN = mat3(mm)*normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP, wN; uniform sampler2D sT; uniform float wet; ${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tw = pow(abs(normalize(wN)), vec3(5.)); tw /= tw.x+tw.y+tw.z; vec3 sp = wP*${scale.toFixed(3)};
        vec4 tx = texture2D(sT, sp.zy)*tw.x + texture2D(sT, sp.xz)*tw.y + texture2D(sT, sp.xy)*tw.z; diffuseColor.rgb *= tx.rgb*2.35*(1.-.35*wet);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness*(1.-.45*wet);').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n float bf = 1.-smoothstep(25.,70.,length(vViewPosition)); if (bf>0.) normal = bumpN(normal, tx.a*${depth.toFixed(3)}*bf);`);
  };
  m.customProgramCacheKey = () => 'surf' + t + scale + depth; return m;
}
/** terrain: grass / dirt / rock / sand mixed by per-vertex weights */
export function groundMat() {
  const m = new G.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gA: { value: TEX.grass }, gB: { value: TEX.dirt }, gC: { value: TEX.rock }, gD: { value: TEX.sand }, wet: U.wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wts; varying vec4 vW; varying vec3 wP, wN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = wts; wP = position; wN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vW; varying vec3 wP, wN; uniform sampler2D gA,gB,gC,gD; uniform float wet; ${BUMP}
        vec4 two(sampler2D t, vec2 p, float s){ vec4 a = texture2D(t, p*s), b = texture2D(t, p.yx*s*.173+.37); return vec4(a.rgb*(.55+b.rgb), a.a); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 A = two(gA, wP.xz, .34), B = two(gB, wP.xz, .27), D = two(gD, wP.xz, .21); vec3 aw = pow(abs(normalize(wN)), vec3(4.)); aw /= aw.x+aw.y+aw.z;
        vec4 C = vec4(0.); if (vW.z > .01) C = two(gC, wP.zy, .16)*aw.x + two(gC, wP.xz, .16)*aw.y + two(gC, wP.xy, .16)*aw.z;
        vec4 hw = vW*(vec4(A.a,B.a,C.a,D.a)+.25); float mx = max(max(hw.x,hw.y),max(hw.z,hw.w)); hw = max(hw-mx+.14, 0.); hw /= hw.x+hw.y+hw.z+hw.w;
        vec4 gt = A*hw.x + B*hw.y + C*hw.z + D*hw.w; diffuseColor.rgb *= gt.rgb*2.25*(1.-.4*wet); float shore = 1.-smoothstep(.02,.55,wP.y); diffuseColor.rgb *= 1.-.38*shore;`)
      .replace('#include <roughnessmap_fragment>', 'float puddle = wet*smoothstep(.55,.3,gt.a)*smoothstep(.93,.985,normalize(wN).y); float roughnessFactor = mix(.96, .2, max(puddle, shore*.55)); roughnessFactor = mix(roughnessFactor, .6, wet*.4);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n float bf = 1.-smoothstep(14.,55.,length(vViewPosition)); if (bf>0.) normal = bumpN(normal, gt.a*(.05*hw.x+.07*hw.y+.16*hw.z+.035*hw.w)*bf*(1.-puddle));');
  };
  return m;
}
// ------------------------------------------------ sky + clouds
export function makeSkyDome() {
  const mat = new G.ShaderMaterial({ side: G.BackSide, depthWrite: false, fog: false, uniforms: { t: U.t, sun: { value: SUN }, cover: { value: 0.35 }, storm: { value: 0 }, flash: { value: 0 }, disc: { value: 1 } },
    vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float t,cover,storm,flash,disc; uniform vec3 sun; varying vec3 vp;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<6;i++){ s+=a*n(p); p=m*p; a*=.5; } return s; }
      void main(){ vec3 d = normalize(vp); float y = max(d.y,0.), sd = max(dot(d,sun),0.);
        vec3 zen = vec3(.09,.24,.6), hor = vec3(.56,.72,.88); vec3 c = mix(hor, zen, pow(y,.5)); c += vec3(1.,.72,.42)*pow(sd,8.)*.16 + vec3(1.,.85,.6)*pow(sd,90.)*.5; c += vec3(1.,.93,.8)*smoothstep(.99955,.9998,sd)*22.*disc*(1.-storm);
        vec3 grey = mix(vec3(.4,.44,.48), vec3(.2,.23,.27), pow(y,.6)); c = mix(c, grey, storm*.92);
        if (d.y > .015) { vec2 p = d.xz/(d.y+.09)*1.35 + t*vec2(.008,.004); float w = fb(p*.7+3.); float q = fb(p + w*.6), lit = fb(p + w*.6 + sun.xz*.16);
          float cv = mix(.62,.18,cover), a = smoothstep(cv, cv+.32, q)*smoothstep(.015,.16,d.y); float sh = clamp((q-lit)*2.2+.62,0.,1.);
          vec3 cl = mix(vec3(.46,.53,.64), vec3(1.25,1.2,1.12), sh); cl += vec3(1.,.8,.55)*pow(sd,12.)*.5*(1.-a*.6); cl = mix(cl, mix(vec3(.16,.18,.21), vec3(.42,.45,.48), sh), storm); c = mix(c, cl, a*.95); }
        if (d.y < 0.) c = mix(c, vec3(.3,.36,.38)*(1.-.5*storm), smoothstep(0.,-.12,d.y));
        c += flash*vec3(.7,.78,1.); gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new G.Mesh(new G.SphereGeometry(1500, 32, 24), mat); m.renderOrder = -10; m.frustumCulled = false; return m;
}
// ------------------------------------------------ water
export function makeWater(hTex, span) {
  const m = new G.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0, transparent: true, envMapIntensity: 1.25 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { nT: { value: TEX.wave }, hT: { value: hTex }, t: U.t, storm: U.wind });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n wP = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 wP; uniform sampler2D nT,hT; uniform float t,storm;`)
      .replace('#include <color_fragment>', `
        vec2 hu = wP.xz/${span.toFixed(1)}+.5; float in1 = step(0.,hu.x)*step(hu.x,1.)*step(0.,hu.y)*step(hu.y,1.); float bed = mix(-16., texture2D(hT, hu).r, in1), dep = max(wP.y-bed, 0.);
        vec4 a = texture2D(nT, wP.xz*.085+t*vec2(.021,.012)), b = texture2D(nT, wP.zx*.21-t*vec2(.017,.026)), c = texture2D(nT, wP.xz*.017+t*vec2(.004,.006));
        vec2 wn = (a.xy-.5)*.55 + (b.xy-.5)*.4 + (c.xy-.5)*.7; wn *= (.45+storm*.75)*mix(.35,1.,smoothstep(0.,2.5,dep));
        vec3 deep = vec3(.008,.055,.085), shal = vec3(.05,.25,.25); vec3 wc = mix(shal, deep, 1.-exp(-dep*.32));
        float lap = sin(dep*7. - t*1.6 + a.z*5.)*.5+.5, foam = smoothstep(.55,.0,dep)*smoothstep(.42,.75, b.z*.6+lap*.55) + smoothstep(.13,.0,dep)*.55; foam += smoothstep(.8,.95,(a.z+b.z)*.5*(.75+storm*.35))*smoothstep(3.,9.,dep)*.35; foam = clamp(foam,0.,.92);
        diffuseColor.rgb = mix(wc, vec3(.86,.9,.92), foam); vec3 vd = normalize(cameraPosition-wP); float fr = pow(1.-max(vd.y,0.),4.); diffuseColor.a = clamp(max(1.-exp(-dep*.95), max(foam, fr*.9)) * smoothstep(0.,.07,dep), 0., .985);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.07,.7,foam);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(wn.x*(1.-fr*.6), 1., wn.y*(1.-fr*.6), 0.)).xyz);');
  };
  const w = new G.Mesh(new G.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), m); w.position.y = -0.05; w.renderOrder = 2; return w;
}
// ------------------------------------------------ trees
function leafTex(kind) {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.scale(2, 2); g.lineCap = 'round';
  const leaf = (x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.35, -w, l, 0); g.quadraticCurveTo(l * 0.35, w, 0, 0); g.fill(); g.strokeStyle = 'rgba(230,240,170,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.9, 0); g.stroke(); g.restore(); };
  if (kind === 'pine') { const twig = (x, y, a, l, d) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = '#4a3a28'; g.lineWidth = 1 + d * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); for (let i = 0; i < l * 3; i++) { const t = i / (l * 3), s = i % 2 ? 1 : -1, px = x + (ex - x) * t, py = y + (ey - y) * t, na = a + s * rr(0.35, 1.15), nl = rr(8, 17) * (1 - t * 0.35); g.strokeStyle = `hsl(${rr(84, 128)},${rr(24, 40)}%,${rr(17, 42)}%)`; g.lineWidth = rr(0.7, 1.5); g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); g.stroke(); } if (d > 0) for (let i = 1; i < 7; i++) for (const s of [-1, 1]) twig(x + (ex - x) * i / 7.5, y + (ey - y) * i / 7.5, a + s * rr(0.6, 0.95), l * 0.42 * (1.1 - i / 9), 0); }; twig(128, 252, -Math.PI / 2, 236, 1); }
  else for (let b = 0; b < 9; b++) { const a = -Math.PI / 2 + rr(-1.25, 1.25), l = rr(70, 125), x = 128, y = 190, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = '#54432c'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); for (let i = 0; i < 17; i++) { const t = 0.15 + 0.9 * i / 17, k = R(); leaf(x + (ex - x) * t + rr(-8, 8), y + (ey - y) * t + rr(-8, 8), a + rr(-1.5, 1.5), rr(24, 40), rr(7, 12), kind === 'birch' ? `hsl(${62 + k * 26},${38 + k * 16}%,${28 + k * 22}%)` : `hsl(${78 + k * 30},${32 + k * 18}%,${19 + k * 20}%)`); } }
  // give transparent texels leaf colour so edges do not darken
  const im = g.getImageData(0, 0, n, n), d = im.data, av = kind === 'birch' ? [96, 104, 42] : kind === 'pine' ? [44, 66, 36] : [62, 84, 34]; for (let i = 0; i < d.length; i += 4) { const al = d[i + 3] / 255; if (al < 0.98) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * al + av[k] * (1 - al); }
  const t = new G.DataTexture(new Uint8Array(d.buffer.slice(0)), n, n); t.colorSpace = G.SRGBColorSpace; t.flipY = false; t.magFilter = G.LinearFilter; t.minFilter = G.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const colr = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new G.Color(c); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute('color', new G.BufferAttribute(a, 3)); return g; };
function tube(pts, radii, seg, col) { // pts: Vector3[]
  const P = [], N = [], I = [], up = new G.Vector3(0.31, 0.2, 0.93), t = new G.Vector3(), a = new G.Vector3(), b = new G.Vector3();
  pts.forEach((p, i) => { t.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); a.crossVectors(t, up).normalize(); b.crossVectors(t, a); for (let k = 0; k <= seg; k++) { const w = k / seg * Math.PI * 2, c = Math.cos(w), s = Math.sin(w); const n = [a.x * c + b.x * s, a.y * c + b.y * s, a.z * c + b.z * s], r = radii[i]; P.push(p.x + n[0] * r, p.y + n[1] * r, p.z + n[2] * r); N.push(...n); } });
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < seg; k++) { const q = i * (seg + 1) + k, r = q + seg + 1; I.push(q, q + 1, r, q + 1, r + 1, r); }
  const g = new G.BufferGeometry(); g.setAttribute('position', new G.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new G.Float32BufferAttribute(N, 3)); g.setIndex(I); return colr(g, col);
}
function cards(list, centre, squash) { // list: { p, u (axis along the card), s, w }
  const P = [], N = [], UV = [], C = [], I = [], a = new G.Vector3(), n = new G.Vector3();
  list.forEach((c) => { a.set(rr(-1, 1), rr(-0.4, 0.4), rr(-1, 1)).cross(c.u).normalize().multiplyScalar(c.s * (c.w || 1) * 0.5); const b = P.length / 3, sh = c.sh ?? 1; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([x, y]) => { const px = c.p.x + a.x * x + c.u.x * c.s * y, py = c.p.y + a.y * x + c.u.y * c.s * y, pz = c.p.z + a.z * x + c.u.z * c.s * y; P.push(px, py, pz); n.set(px - centre.x, (py - centre.y) * squash + 0.35, pz - centre.z).normalize(); N.push(n.x, n.y, n.z); UV.push(x * 0.5 + 0.5, 1 - y); C.push(sh, sh, sh); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  const g = new G.BufferGeometry(); g.setAttribute('position', new G.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new G.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new G.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new G.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
function growBroad(h, crown, bark) {
  const wood = [], leaves = [], c = new G.Vector3(0, h * 0.72, 0);
  const branch = (p, dir, len, r, lvl) => { const n = lvl ? 4 : 7, pts = [p.clone()], rad = [r * (lvl ? 1 : 1.75)], d = dir.clone(); for (let i = 1; i <= n; i++) { d.x += rr(-0.2, 0.2) * (lvl ? 1.2 : 0.5); d.z += rr(-0.2, 0.2) * (lvl ? 1.2 : 0.5); d.y += lvl ? 0.1 : 0.05; d.normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, len / n)); rad.push(r * (1 - i / n * (lvl ? 0.8 : 0.62))); } wood.push(tube(pts, rad, lvl === 0 ? 9 : lvl === 1 ? 5 : 3, bark));
    const kids = lvl === 0 ? 9 : lvl === 1 ? 4 : 0; for (let k = 0; k < kids; k++) { const f = lvl ? rr(0.35, 1) : rr(0.42, 1), at = pts[Math.min(n, Math.round(f * n))], a = k * 2.4 + rr(-0.4, 0.4), out = new G.Vector3(Math.cos(a), lvl ? rr(-0.1, 0.7) : rr(0.25, 0.9), Math.sin(a)).normalize(); if (lvl) out.lerp(d, 0.35).normalize(); branch(at, out, lvl ? len * rr(0.45, 0.6) : crown * rr(0.75, 1.1) * (1.25 - f * 0.5), rad[Math.min(n, Math.round(f * n))] * 0.62, lvl + 1); }
    if (lvl) for (let k = 0; k < (lvl === 1 ? 4 : 5); k++) { const q = pts[1 + ((R() * n) | 0)], u = new G.Vector3(rr(-1, 1), rr(-0.35, 1), rr(-1, 1)).normalize(), s = crown * rr(0.42, 0.62), dist = q.distanceTo(c) / crown; leaves.push({ p: q.clone().addScaledVector(u, -s * 0.25), u, s, sh: clamp(0.5 + dist * 0.42, 0.5, 1.1) * rr(0.88, 1.1) }); } };
  branch(new G.Vector3(0, -0.4, 0), new G.Vector3(rr(-0.08, 0.08), 1, rr(-0.08, 0.08)).normalize(), h * 0.8, h * 0.028, 0); return { wood: mergeGeometries(wood), leaves: cards(leaves, c, 0.9), h: h * 1.12, w: crown * 2.5 };
}
function growPine(h) {
  const pts = [], rad = [], wood = [], leaves = []; for (let i = 0; i <= 8; i++) { pts.push(new G.Vector3(Math.sin(i * 0.8) * 0.05, -0.4 + (h + 0.4) * i / 8, Math.cos(i) * 0.05)); rad.push(h * 0.021 * (1 - i / 8.4) * (i ? 1 : 1.5)); } wood.push(tube(pts, rad, 8, 0x6b5442));
  const rows = Math.round(h * 1.7); for (let j = 0; j < rows; j++) { const t = j / rows, y = h * (0.13 + 0.85 * t), len = h * 0.235 * Math.pow(1 - t, 0.75) + 0.25, n = Math.round(lerp(8, 4, t)); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + j * 1.3 + rr(-0.25, 0.25), l = len * rr(0.8, 1.12), dr = lerp(-0.28, 0.35, t) + rr(-0.1, 0.1), u = new G.Vector3(Math.cos(a), dr, Math.sin(a)).normalize(), p = new G.Vector3(0, y, 0); if (l > 0.9 && k % 2 === 0) wood.push(tube([p, p.clone().addScaledVector(u, l * 0.8)], [0.035, 0.008], 3, 0x5c4736)); leaves.push({ p: p.clone(), u, s: l * 1.1, w: 0.78, sh: lerp(0.72, 1.12, t) * rr(0.86, 1.12) }); if (l > 1.1) leaves.push({ p: p.clone().addScaledVector(u, l * 0.35), u: new G.Vector3(Math.cos(a + 0.45), dr - 0.12, Math.sin(a + 0.45)).normalize(), s: l * 0.75, w: 0.8, sh: 0.85 }); } }
  leaves.push({ p: new G.Vector3(0, h * 0.93, 0), u: new G.Vector3(0, 1, 0), s: h * 0.1, w: 0.7 }); return { wood: mergeGeometries(wood), leaves: cards(leaves, new G.Vector3(0, h * 0.35, 0), 0.4), h: h * 1.04, w: h * 0.58 };
}
const windV = (amp) => `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 ip = instanceMatrix[3].xyz; float ph = ip.x*.13 + ip.z*.17, k = max(0., position.y-1.)*${amp};
    transformed.x += (sin(t*1.15+ph)*.6 + sin(t*2.7+ph*2.+position.y)*.25)*k*uW; transformed.z += cos(t*.9+ph)*k*.5*uW; LEAF
  #endif`;
function leafMat(map) {
  const m = new G.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, side: G.DoubleSide, roughness: 0.78 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { t: U.t, uW: U.wind, sunV: { value: SUN } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t,uW;').replace('#include <begin_vertex>', windV('.012').replace('LEAF', 'transformed += vec3(sin(t*6.+position.x*5.+ph),sin(t*7.+position.z*5.),cos(t*5.+position.y*4.))*.028*uW;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 sunV;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n vec3 sv = (viewMatrix*vec4(sunV,0.)).xyz; float back = pow(max(dot(normalize(vViewPosition), -sv),0.),2.5); totalEmissiveRadiance += diffuseColor.rgb*vec3(.9,1.,.35)*back*.55;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n { float nd = length(vViewPosition), h = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.99,78.23)))*43758.5); if (nd < 1.4 + 2.6*h) discard; }'); };
  return m;
}
function barkMat() { const m = surface('rock', 0.9, 0.05, { roughness: 0.95 }), f = m.onBeforeCompile; m.onBeforeCompile = (s) => { f(s); Object.assign(s.uniforms, { t: U.t, uW: U.wind }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t,uW;').replace('#include <begin_vertex>', windV('.012').replace('LEAF', '')); }; m.customProgramCacheKey = () => 'bark'; return m; }
export const NEAR = { value: CHEAP ? 30 : 78 }; // up to here trees have real leaves; further on they are pictures
/** trees: [{x,y,z,s,r,k}] with k = species index. Real geometry near the player, pictures of the same trees far away. */
export function makeForest(root, renderer, trees, room = 0) { // room: how many trees may be added later with set()
  const T = { oak: leafTex('oak'), birch: leafTex('birch'), pine: leafTex('pine') }, M = { oak: leafMat(T.oak), birch: leafMat(T.birch), pine: leafMat(T.pine) }, bark = barkMat();
  const kinds = [{ ...growBroad(7.6, 2.7, 0x8a7560), m: 'oak' }, { ...growBroad(6.4, 2.9, 0x7d6a55), m: 'oak' }, { ...growBroad(8.2, 1.9, 0xd8d4c8), m: 'birch' }, { ...growPine(10.5), m: 'pine' }, { ...growPine(8), m: 'pine' }], max = 260;
  const bs = new G.Scene(), bl = new G.DirectionalLight(0xfff0d8, 4.2), cam = new G.OrthographicCamera(-1, 1, 1, -1, 0.1, 100); bl.position.set(-0.45, 0.8, 0.75); bs.add(bl, new G.HemisphereLight(0xcfe0ff, 0x6f7348, 3.1));
  kinds.forEach((k, i) => {
    k.near = [new G.InstancedMesh(k.wood, bark, max), new G.InstancedMesh(k.leaves, M[k.m], max)]; k.near.forEach((m) => { m.count = 0; m.receiveShadow = !CHEAP; m.frustumCulled = false; root.add(m); }); k.near[0].instanceMatrix = k.near[1].instanceMatrix;
    // a second set only throws shadows: it is empty while the picture itself is drawn
    k.dark = CHEAP ? [] : [new G.InstancedMesh(k.wood, bark, max), new G.InstancedMesh(k.leaves, M[k.m], max)]; k.dark.forEach((m) => { m.count = 0; m.nS = 0; m.castShadow = true; m.frustumCulled = false; m.onBeforeShadow = () => { m.count = m.nS; }; m.onAfterShadow = () => { m.count = 0; }; root.add(m); }); if (k.dark.length) k.dark[0].instanceMatrix = k.dark[1].instanceMatrix;
    // photograph the tree once
    const a = new G.Mesh(k.wood, new G.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), b = new G.Mesh(k.leaves, new G.MeshStandardMaterial({ map: T[k.m], vertexColors: true, alphaTest: 0.35, side: G.DoubleSide, roughness: 1 })); b.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); }; b.material.customProgramCacheKey = () => 'bakeleaf';
    bs.add(a, b); const hw = Math.max(k.w, k.h) / 2; cam.left = -hw; cam.right = hw; cam.top = hw; cam.bottom = -hw; cam.position.set(0, hw, 40); cam.lookAt(0, hw, 0); cam.updateProjectionMatrix();
    const rt = new G.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: G.LinearMipmapLinearFilter, type: G.HalfFloatType }), cc = renderer.getClearColor(new G.Color()), ca = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(k.m === 'birch' ? 0x3a4020 : 0x1c2812, 0); renderer.clear(); renderer.render(bs, cam); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); bs.remove(a, b);
    const list = trees.filter((t) => t.k === i), q = new G.PlaneGeometry(hw * 2, hw * 2).translate(0, hw, 0), im = new G.InstancedMesh(q, new G.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.4 }), Math.max(1, room, list.length)), m4 = new G.Matrix4(), c = new G.Color();
    im.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, { me: U.me, uL: U.light, nearR: NEAR }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 me; uniform float nearR;').replace('#include <project_vertex>', `vec4 ce = modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float sc = length(instanceMatrix[1].xyz), dm = distance(ce.xz, me.xz); vec2 to = normalize(cameraPosition.xz-ce.xz+1e-4); vec3 wp = ce.xyz + (vec3(to.y,0.,-to.x)*transformed.x + vec3(0.,transformed.y,0.))*sc*step(nearR, dm); vec4 mvPosition = viewMatrix*vec4(wp,1.); gl_Position = projectionMatrix*mvPosition;`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uL;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= uL;'); };
    k.far = (list) => { list.forEach((t, j) => { m4.makeScale(t.s, t.s, t.s).setPosition(t.x, t.y, t.z); im.setMatrixAt(j, m4); const v = 0.86 + hash(j, i, 5) * 0.28; im.setColorAt(j, c.setRGB(v * (0.94 + hash(j, i, 6) * 0.14), v, v * 0.95)); }); im.count = list.length; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }; if (room) im.setColorAt(0, c.setRGB(1, 1, 1)); k.far(list); im.frustumCulled = false; root.add(im);
  });
  const m4 = new G.Matrix4(), q = new G.Quaternion(), e = new G.Euler(), v = new G.Vector3(), s3 = new G.Vector3(), c = new G.Color(), near = []; let lx = 1e9, lz = 1e9, lr = 0, seen = 0;
  return { set(list) { trees.splice(0, 1e9, ...list); kinds.forEach((k, i) => k.far(trees.filter((t) => t.k === i))); lx = 1e9; }, update(x, z) {
    if (Math.hypot(x - lx, z - lz) >= 5 || lr !== NEAR.value) {
      lx = x; lz = z; lr = NEAR.value; U.me.value.set(x, 0, z); near.length = 0; const n = kinds.map(() => 0);
      trees.forEach((t, j) => { const d = Math.hypot(t.x - x, t.z - z); if (d >= lr) return; const w = 0.86 + hash(j, 1, 5) * 0.28; near.push(t); if (!t.m) { e.set(0, t.r, 0); t.m = new G.Matrix4().compose(v.set(t.x, t.y, t.z), q.setFromEuler(e), s3.setScalar(t.s)); t.c = [w * (0.94 + hash(j, 1, 6) * 0.14), w, w * 0.95]; } if (d < 50 && kinds[t.k].dark.length && n[t.k] < max) kinds[t.k].dark[1].setMatrixAt(n[t.k]++, t.m); });
      kinds.forEach((k, i) => k.dark.forEach((m, a) => { m.nS = n[i]; if (a) m.instanceMatrix.needsUpdate = true; })); seen = -1;
    }
    let sum = 1; const n = kinds.map(() => 0); for (let j = 0; j < near.length; j++) { const t = near[j], h = kinds[t.k].h * t.s; t.on = view.sees(t.x, t.y + h * 0.5, t.z, h * 0.75); if (t.on) sum = (Math.imul(sum, 31) + j + 1) | 0; }
    if (sum === seen) return; seen = sum;
    for (const t of near) if (t.on && n[t.k] < max) { const im = kinds[t.k].near[1], i = n[t.k]++; im.setMatrixAt(i, t.m); im.setColorAt(i, c.setRGB(...t.c)); }
    kinds.forEach((k, i) => { k.near.forEach((im) => { im.count = n[i]; }); const im = k.near[1]; if (!n[i]) return; im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n[i] * 16); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) { im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n[i] * 3); im.instanceColor.needsUpdate = true; } });
  } };
}
// ------------------------------------------------ grass carpet that follows the player
export function makeGrass(root, sample) { // sample(x, z) -> { y, g (0..1 grass), c: [r,g,b] }
  if (CHEAP) return { update() {}, reset() {} };
  const N = 128, S = 0.6, FADE = 67.2, TC = 16, TN = N / TC, blades = []; for (let i = 0; i < 7; i++) { const a = rr(0, 6.28), l = rr(0.24, 0.52), w = rr(0.011, 0.019), bx = rr(-0.22, 0.22), bz = rr(-0.22, 0.22), ln = rr(0.08, 0.24), P = [], C = [], nn = [], I = [0, 1, 2, 1, 3, 2, 2, 3, 4]; [[0, 1], [0.5, 0.8], [1, 0]].forEach(([t, k]) => (k ? [-1, 1] : [0]).forEach((s) => { P.push(bx + Math.cos(a) * w * s * k + Math.sin(a) * ln * t * t, l * t, bz - Math.sin(a) * w * s * k + Math.cos(a) * ln * t * t); const b = 0.38 + t * 0.95; C.push(b, b, b * 0.92); nn.push(Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25); })); const g = new G.BufferGeometry(); g.setAttribute('position', new G.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new G.Float32BufferAttribute(nn, 3)); g.setAttribute('color', new G.Float32BufferAttribute(C, 3)); g.setIndex(I); blades.push(g); }
  const mat = new G.MeshStandardMaterial({ vertexColors: true, side: G.DoubleSide, roughness: 0.85 }); mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, { t: U.t, uW: U.wind, me: U.me2 }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t,uW; uniform vec3 me;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz; float d = distance(ip.xz, me.xz); transformed.y *= 1.-smoothstep(${(FADE * 0.36).toFixed(1)}, ${(FADE * 0.49).toFixed(1)}, d); float g1 = sin(t*1.7+ip.x*.35+ip.z*.22)*.5+.5, bend = (g1*.16+.03*sin(t*7.+ip.x*3.))*uW*position.y*2.; transformed.x += bend; transformed.z += bend*.5;
      vec2 aw = ip.xz-me.xz; float cl = 1.-smoothstep(.15,.8,d); transformed.xz += normalize(aw+.001)*cl*position.y*.7; transformed.y *= 1.-cl*.5;`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;'); };
  // 8 x 8 square pieces around the player. A piece is planted again only when it moves to the other side, and pieces behind the camera are not drawn
  const geo = mergeGeometries(blades), m4 = new G.Matrix4(), c = new G.Color(1, 1, 1), q = new G.Quaternion(), v = new G.Vector3(), s3 = new G.Vector3(), up = new G.Vector3(0, 1, 0), W = TC * S, tiles = [];
  for (let k = 0; k < TN * TN; k++) { const im = new G.InstancedMesh(geo, mat, TC * TC); im.count = 0; im.receiveShadow = true; im.setColorAt(0, c); im.boundingSphere = new G.Sphere(new G.Vector3(), W); tiles.push(im); root.add(im); }
  const plant = (im, ti, tj) => {
    im.ti = ti; im.tj = tj; let n = 0, y = 0, lo = 1e9, hi = -1e9;
    for (let o = 0; o < TC * TC; o++) { const p = (o * 97) % (TC * TC), i = ti * TC + p % TC, j = tj * TC + ((p / TC) | 0), px = (i + hash(i, j, 1) * 0.95) * S, pz = (j + hash(i, j, 2) * 0.95) * S, g = sample(px, pz); if (g.g <= 0.3 + hash(i, j, 3) * 0.45) continue;
      const s = (0.6 + hash(i, j, 4) * 0.7) * g.g; y = g.y; lo = Math.min(lo, y); hi = Math.max(hi, y); m4.compose(v.set(px, y - 0.02, pz), q.setFromAxisAngle(up, hash(i, j, 5) * 6.28), s3.set(1, s, 1)); im.setMatrixAt(n, m4); const w = 0.62 + hash(i, j, 6) * 0.3; im.setColorAt(n, c.setRGB(g.c[0] * w * (1 + hash(i, j, 7) * 0.3), g.c[1] * w * 1.06, g.c[2] * w)); n++; }
    im.full = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; if (n) { im.boundingSphere.center.set((ti + 0.5) * W, (lo + hi) / 2, (tj + 0.5) * W); im.boundingSphere.radius = W * 0.75 + (hi - lo) / 2 + 1; }
  };
  return { thick: 1, reset() { tiles.forEach((im) => { im.ti = 1e9; }); this.all = true; }, all: true, update(x, z) {
    U.me2.value.set(x, 0, z); const ci = Math.round(x / W), cj = Math.round(z / W); let left = this.all || Math.hypot(ci - this.ci, cj - this.cj) > 2 ? 1e9 : 1; this.all = false; this.ci = ci; this.cj = cj;
    for (let b = 0; b < TN; b++) for (let a = 0; a < TN; a++) { const im = tiles[b * TN + a], i = ci - TN / 2 + ((((a - ci + TN / 2) % TN) + TN) % TN), j = cj - TN / 2 + ((((b - cj + TN / 2) % TN) + TN) % TN); if ((im.ti !== i || im.tj !== j) && left-- > 0) plant(im, i, j); const far = Math.hypot(Math.max(Math.abs(x - (im.ti + 0.5) * W) - W / 2, 0), Math.max(Math.abs(z - (im.tj + 0.5) * W) - W / 2, 0)); im.count = far > 33 ? 0 : Math.ceil(im.full * this.thick); im.visible = im.count > 0; } } };
}
U.me2 = { value: new G.Vector3() };
// ------------------------------------------------ rain
export function makeRain(root) {
  const n = CHEAP ? 400 : 5200, P = new Float32Array(n * 6), E = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = R(), y = R(), z = R(); P.set([x, y, z, x, y, z], i * 6); E[i * 2 + 1] = 1; }
  const g = new G.BufferGeometry(); g.setAttribute('position', new G.BufferAttribute(P, 3)); g.setAttribute('e', new G.BufferAttribute(E, 1));
  const m = new G.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, a: { value: 0 }, wind: U.wind }, vertexShader: 'attribute float e; uniform float t,wind; varying float v; void main(){ vec3 b = vec3(34.,22.,34.), o = position*b; o.y -= t*(19.+position.x*5.); o.x += t*wind*3.; vec3 p = mod(o-cameraPosition, b)-b*.5; p.y += e*.55; p.x -= e*wind*.09; v = (1.-e*.8)*smoothstep(17.,8.,length(p.xz)); gl_Position = projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.); }', fragmentShader: 'uniform float a; varying float v; void main(){ gl_FragColor = vec4(.72,.8,.88, v*a*.38); }' });
  const l = new G.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 6; l.visible = false; root.add(l); return l;
}
