// Elements: Battle - sound. Every effect is modelled sample by sample (bubbles for water, crackle for fire, grains for
// rock, resonant gusts for air), then played with distance, direction and outdoor echo. No audio files.
import { fx, fr, tune } from './engine.js';
const SR = 32000, TAU = Math.PI * 2, exp = Math.exp, sin = Math.sin;
const buf = (s) => new Float32Array((s * SR) | 0), nz = () => fx() * 2 - 1;
/** state-variable filter; f may change per sample */
const svf = () => { let l = 0, b = 0; return (x, f, q = 0.7, m = 0) => { const g = 2 * sin(Math.PI * Math.min(0.16, f / SR / 1)), d = 1 / q; for (let i = 0; i < 2; i++) { l += g * b * 0.5; const h = x - l - d * b; b += g * h * 0.5; } return m === 0 ? l : m === 1 ? b : x - l - d * b; }; };
const noise = (d, o) => { const F = svf(), F2 = svf(), n = d.length, { v = 1, f0 = 1000, f1 = f0, q = 0.7, m = 0, a = 0.005, k = 5, t0 = 0, am = 0, amf = 20 } = o; let s = 0, tg = 0; for (let i = (t0 * SR) | 0; i < n; i++) { const t = i / SR - t0, p = t / (n / SR - t0); if (i % ((SR / amf) | 0) === 0) tg = nz(); s += (tg - s) * 0.004; const f = f0 * Math.pow(f1 / f0, p), x = F(nz(), f, q, m); d[i] += (m === 1 ? F2(x, f, q, 1) * 1.4 : F2(x, f, q, m)) * v * Math.min(1, t / a) * exp(-k * p) * (1 + am * s * 2.5); } return d; };
const sub = (d, f0, f1, v, k, t0 = 0, drive = 1) => { let ph = 0; for (let i = (t0 * SR) | 0; i < d.length; i++) { const t = i / SR - t0; ph += TAU * (f1 + (f0 - f1) * exp(-t * k * 2.2)) / SR; d[i] += Math.tanh(sin(ph) * drive) * v * Math.min(1, t / 0.003) * exp(-t * k); } return d; };
/** one air bubble: a short sine whose pitch climbs as it nears the surface */
const bubble = (d, t0, f, v, k = 0) => { const n = Math.min(d.length, ((t0 + 0.09 + 60 / f) * SR) | 0), dec = 0.13 * f + 0.0072 * Math.pow(f, 1.5) * 0.35 + k; let ph = fr(0, 6); for (let i = Math.max(0, (t0 * SR) | 0); i < n; i++) { const t = i / SR - t0; ph += TAU * f * (1 + dec * 0.1 * t) / SR; d[i] += sin(ph) * v * exp(-dec * 0.25 * t) * Math.min(1, t * 900); } };
const bubbles = (d, n, t0, t1, fa, fb, v) => { for (let i = 0; i < n; i++) { const f = fa * Math.pow(fb / fa, fx() ** 1.4); bubble(d, t0 + (t1 - t0) * fx() ** 1.6, f, v * fr(0.25, 1) * Math.sqrt(fa / f)); } return d; };
const crackle = (d, n, t0, t1, v) => { for (let c = 0; c < n; c++) { const s = ((t0 + (t1 - t0) * fx()) * SR) | 0, k = fr(500, 2600), a = v * fx() ** 2.4, F = svf(), f = fr(1200, 4800); for (let i = 0; i < 260 && s + i < d.length; i++) d[s + i] += F(nz(), f, 2, 1) * a * exp(-i / SR * k) * 3; } return d; };
/** loose stones: short damped knocks */
const grains = (d, n, t0, t1, fa, fb, v, pw = 1.8) => { for (let c = 0; c < n; c++) { const t = t0 + (t1 - t0) * fx() ** pw, s = (t * SR) | 0, f = fr(fa, fb), a = v * fr(0.2, 1) * (1 - (t - t0) / (t1 - t0) * 0.7), k = f * fr(0.09, 0.16), f2 = f * fr(1.5, 1.9); for (let i = 0; i < 2600 && s + i < d.length; i++) { const q = i / SR; d[s + i] += (sin(TAU * f * q) + 0.6 * sin(TAU * f2 * q) + nz() * 0.7 * exp(-q * 700)) * a * exp(-q * k); } } return d; };
const voice = (d, fa, fb, v, form, rough, br, sh = (p) => Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 0.6) => { const F = form.map(() => svf()); let ph = 0, j = 0; const n = d.length; for (let i = 0; i < n; i++) { const p = i / n; if (i % 160 === 0) j += (nz() * rough - j) * 0.35; ph += (fa + (fb - fa) * p) * (1 + j) / SR; const s = ((ph % 1) * 2 - 1) * (0.6 + 0.4 * sin(TAU * ph * 0.5)) + nz() * br; let o = 0; form.forEach(([f, q, g], k) => { o += F[k](s, f * (1 + 0.12 * sin(p * 5)), q, 1) * g; }); d[i] += Math.tanh(o * 1.6) * v * sh(p); } return d; };
const norm = (d, peak = 0.9) => { let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); if (m > 0) for (let i = 0; i < d.length; i++) d[i] *= peak / m; const e = Math.min(600, d.length); for (let i = 0; i < e; i++) d[d.length - 1 - i] *= i / e; return d; };
const loop = (d, x = 0.5) => { const n = (x * SR) | 0, o = d.slice(0, d.length - n); for (let i = 0; i < n; i++) { const t = i / n; o[i] = d[i] * Math.sqrt(t) + d[d.length - n + i] * Math.sqrt(1 - t); } return o; };
const R = {
  fire: () => crackle(noise(noise(buf(0.75), { f0: 420, f1: 170, v: 1.5, k: 3.6, a: 0.03, am: 1.1, amf: 28 }), { f0: 2400, f1: 700, m: 1, q: 0.8, v: 0.5, k: 5, a: 0.012, am: 0.9, amf: 45 }), 14, 0.03, 0.6, 0.16),
  fireHit: () => crackle(noise(noise(sub(buf(1.5), 120, 34, 1.3, 5.5, 0, 2), { f0: 1500, f1: 90, v: 1.7, k: 6.5, a: 0.002 }), { f0: 300, f1: 60, v: 1.6, k: 3.4, a: 0.02, am: 0.8, amf: 18 }), 46, 0.05, 1.2, 0.55),
  water: () => bubbles(noise(noise(buf(0.55), { f0: 900, f1: 2600, m: 1, q: 0.7, v: 0.55, k: 5, a: 0.02, am: 0.6, amf: 60 }), { f0: 500, f1: 260, v: 0.5, k: 7 }), 26, 0, 0.35, 420, 2600, 0.32),
  waterHit: () => bubbles(noise(noise(sub(buf(0.95), 160, 70, 0.55, 14), { f0: 3800, f1: 1100, m: 1, q: 0.6, v: 1.1, k: 6.5, a: 0.002, am: 0.5, amf: 70 }), { f0: 700, f1: 240, v: 0.9, k: 8, a: 0.004 }), 60, 0.02, 0.75, 350, 3400, 0.42),
  earth: () => grains(noise(sub(buf(0.8), 95, 42, 1.1, 8, 0, 1.6), { f0: 420, f1: 120, v: 1.3, k: 5, a: 0.02, am: 0.9, amf: 34 }), 16, 0, 0.5, 170, 900, 0.32),
  earthHit: () => grains(noise(noise(sub(buf(1.4), 85, 30, 1.6, 6, 0, 2.4), { f0: 2600, f1: 300, v: 1.1, k: 11, a: 0.001 }), { f0: 260, f1: 90, v: 1.3, k: 4, a: 0.01, am: 0.9, amf: 26 }), 42, 0.02, 1.15, 210, 1700, 0.42),
  air: () => noise(noise(buf(0.6), { f0: 700, f1: 2100, m: 1, q: 3.2, v: 0.9, k: 4.2, a: 0.05, am: 0.35, amf: 14 }), { f0: 3200, f1: 5200, m: 1, q: 0.8, v: 0.3, k: 6, a: 0.02 }),
  airHit: () => noise(noise(sub(buf(0.5), 190, 80, 0.5, 18), { f0: 5200, f1: 900, m: 1, q: 1, v: 1, k: 9, a: 0.001 }), { f0: 1200, f1: 420, m: 1, q: 3, v: 0.7, k: 5, a: 0.01 }),
  body: () => noise(noise(sub(buf(0.32), 150, 58, 1.2, 17, 0, 1.8), { f0: 900, f1: 180, v: 1.1, k: 11, a: 0.001 }), { f0: 2600, f1: 1500, m: 1, q: 0.8, v: 0.25, k: 16, a: 0.001 }),
  head: () => noise(sub(grains(buf(0.42), 3, 0, 0.02, 320, 620, 0.9), 170, 60, 1.1, 15, 0, 2), { f0: 3600, f1: 500, v: 0.9, k: 12, a: 0.001 }),
  hurt: () => noise(voice(buf(0.38), 165, 112, 0.7, [[620, 5, 1], [1150, 6, 0.6], [2500, 7, 0.25]], 0.05, 0.25), { f0: 700, f1: 160, v: 1, k: 13, a: 0.001 }),
  // heel, then the sole rolling down 50 ms later, with a little grass
  step: () => { const t = fr(0.045, 0.06), d = noise(sub(sub(buf(0.26), 118, 62, 0.42, 46, 0, 1.4), 92, 58, 0.18, 48, t), { f0: 1100, f1: 260, v: 1.5, k: 13, a: 0.002 }); return crackle(noise(d, { f0: 2300, f1: 1100, m: 1, q: 0.6, v: 0.75, k: 7, a: 0.014, t0: t, am: 0.8, amf: 70 }), 4, t, 0.16, 0.1); },
  stepStone: () => { const t = fr(0.04, 0.055); return grains(noise(noise(sub(buf(0.22), 150, 84, 0.4, 48, 0, 1.5), { f0: 2400, f1: 520, v: 1.5, k: 16, a: 0.001 }), { f0: 3000, f1: 1500, m: 1, q: 0.8, v: 0.7, k: 11, a: 0.004, t0: t }), 3, t, 0.12, 600, 1500, 0.1); },
  stepWater: () => bubbles(noise(buf(0.42), { f0: 1500, f1: 600, m: 1, q: 0.6, v: 0.6, k: 6, a: 0.02, am: 0.7, amf: 60 }), 22, 0, 0.3, 450, 2400, 0.35),
  swim: () => bubbles(noise(buf(0.85), { f0: 500, f1: 1100, m: 1, q: 0.6, v: 0.7, k: 4, a: 0.12, am: 0.7, amf: 36 }), 34, 0.05, 0.7, 300, 1700, 0.3),
  shift: () => noise(noise(sub(buf(1.5), 60, 120, 0.4, 1.8), { f0: 260, f1: 3400, m: 1, q: 2.4, v: 0.8, k: 0.6, a: 0.7, am: 0.4, amf: 16 }), { f0: 180, f1: 700, v: 0.7, k: 1, a: 0.5, am: 0.6, amf: 11 }),
  loot: () => grains(noise(buf(0.4), { f0: 1300, f1: 600, m: 1, q: 0.7, v: 0.5, k: 6, a: 0.02, am: 0.8, amf: 60 }), 6, 0.02, 0.18, 900, 2600, 0.3),
  ui: () => grains(buf(0.12), 2, 0, 0.012, 700, 1100, 0.6),
  golem: () => grains(voice(buf(1.7), 52, 38, 1, [[210, 3, 1], [480, 4, 0.5], [900, 5, 0.18]], 0.16, 0.22), 18, 0.1, 1.4, 120, 520, 0.28, 1),
  wolf: () => voice(buf(1.05), 92, 74, 1, [[420, 3, 1], [980, 4, 0.6], [2300, 4, 0.35]], 0.24, 0.3),
  spider: () => { const d = noise(buf(0.9), { f0: 3800, f1: 5200, m: 1, q: 1.6, v: 0.8, k: 1.4, a: 0.05, am: 1.1, amf: 70 }); return crackle(d, 60, 0, 0.8, 0.6); },
  wyvern: () => voice(buf(1.25), 520, 270, 0.9, [[1100, 3, 1], [2300, 4, 0.7], [3600, 4, 0.4]], 0.17, 0.55),
  bite: () => grains(noise(sub(buf(0.3), 200, 80, 0.7, 20), { f0: 2600, f1: 500, m: 1, q: 0.8, v: 0.8, k: 10, a: 0.001 }), 4, 0.02, 0.09, 700, 1900, 0.6),
  thunder: () => { const d = buf(5.5), F = svf(), G = svf(); let e = 0; const pk = [0, 0.16, 0.5, 0.95, 1.6, 2.3, 3.1].map((t) => [t + fx() * 0.15, fr(0.5, 1) * exp(-t * 0.45)]); for (let i = 0; i < d.length; i++) { const t = i / SR; let g = 0; for (const [a, v] of pk) if (t > a) g = Math.max(g, v * exp(-(t - a) * 1.7)); e += (g - e) * 0.002; d[i] = (F(nz(), 95 + 170 * e, 0.8) * 2.4 + G(nz(), 1900 * e * exp(-t * 2.4) + 60, 0.7) * exp(-t * 2.5)) * e; } return d; },
  level: () => { const d = buf(1.9); [261.6, 392, 523.3, 784].forEach((f, k) => { for (const [h, v] of [[1, 1], [2.01, 0.4], [3.02, 0.16], [5.4, 0.06]]) { const s = (k * 0.11 * SR) | 0; for (let i = s; i < d.length; i++) { const t = (i - s) / SR; d[i] += sin(TAU * f * h * t) * v * 0.25 * exp(-t * (2 + h)) * Math.min(1, t * 300); } } }); return d; },
  roar: () => noise(voice(sub(buf(2.2), 70, 38, 0.9, 1.6, 0, 2), 120, 70, 0.8, [[380, 3, 1], [900, 4, 0.5], [2000, 5, 0.2]], 0.12, 0.3), { f0: 200, f1: 2600, m: 1, q: 1, v: 0.8, k: 1.5, a: 0.5, am: 0.5, amf: 12 }),
  bird1: () => { const d = buf(0.9); for (let c = 0; c < 4; c++) { const s = (c * 0.17 * SR) | 0; let ph = 0; for (let i = 0; i < 0.09 * SR; i++) { const p = i / (0.09 * SR); ph += TAU * (3600 + 1500 * sin(p * 9) - 700 * p) / SR; d[s + i] += sin(ph) * sin(Math.PI * p) ** 2 * (1 - c * 0.15); } } return d; },
  bird2: () => { const d = buf(1.1); let ph = 0; for (let i = 0; i < d.length; i++) { const p = i / d.length; ph += TAU * (p < 0.45 ? 2900 - 300 * p : 2350 + 180 * sin(p * 70)) / SR; d[i] = sin(ph) * (sin(Math.PI * Math.min(1, p / 0.42)) ** 2 * (p < 0.42 ? 1 : 0) + (p > 0.5 ? sin(Math.PI * (p - 0.5) * 2) ** 2 : 0)); } return d; },
  L_wind: () => { const d = buf(9), F = svf(), G = svf(); let a = 0, tg = 0, b = 0, tb = 0; for (let i = 0; i < d.length; i++) { if (i % 14000 === 0) { tg = fx(); tb = fx(); } a += (tg - a) * 0.00007; b += (tb - b) * 0.00009; d[i] = F(nz(), 150 + 330 * a, 0.9) * (0.35 + a) * 1.5 + G(nz(), 420 + 700 * b, 2.4, 1) * b * b * 0.55; } return loop(d, 1.5); },
  L_leaves: () => { const d = buf(7), F = svf(); let a = 0, tg = 0; for (let i = 0; i < d.length; i++) { if (i % 7000 === 0) tg = fx() ** 1.6; a += (tg - a) * 0.00022; d[i] = F(nz(), 3300, 0.6, 1) * (0.12 + a) * 0.6; } return loop(crackle(d, 500, 0, 6.9, 0.14), 1); },
  L_rain: () => { const d = buf(6), F = svf(), G = svf(); for (let i = 0; i < d.length; i++) d[i] = F(nz(), 4200, 0.5, 1) * 0.42 + G(nz(), 900, 0.6, 1) * 0.16; return loop(bubbles(crackle(d, 2600, 0, 5.9, 0.4), 420, 0, 5.8, 900, 5200, 0.1), 1); },
  L_shore: () => { const d = buf(10), F = svf(); for (let i = 0; i < d.length; i++) { const t = i / SR, w = Math.max(0, sin(TAU * t / 4.5)) ** 2 * 0.7 + Math.max(0, sin(TAU * t / 3.1 + 2)) ** 3 * 0.5; d[i] = F(nz(), 500 + 1500 * w, 0.6, 1) * (0.1 + w) * 0.8; } return loop(bubbles(d, 330, 0, 9.8, 350, 1900, 0.09), 1.5); },
  L_fire: () => { const d = buf(4), F = svf(); let a = 0, tg = 0; for (let i = 0; i < d.length; i++) { if (i % 1400 === 0) tg = fx(); a += (tg - a) * 0.0012; d[i] = F(nz(), 240 + 260 * a, 0.7) * (0.5 + a); } return loop(crackle(d, 110, 0, 3.9, 0.5), 0.5); },
};
const VARS = { fire: 3, water: 3, earth: 3, air: 3, fireHit: 2, waterHit: 3, earthHit: 2, airHit: 2, body: 3, step: 5, stepStone: 4, stepWater: 4, swim: 3, golem: 2, wolf: 2, spider: 2, wyvern: 2, thunder: 2 }, raw = {};
export function renderSounds() { for (const k in R) if (!raw[k]) raw[k] = Array.from({ length: VARS[k] || 1 }, () => norm(R[k](), 0.9)); }
const SPAT = { slam: 'earthHit' };
// how each kind of sound carries: [metres at which it is half as loud, metres past which it is silent]
const STEP = [7, 46], HIT = [14, 190], CAST = [12, 140], BLOW = [8, 75], BEAST = [12, 120], CARRY = { step: STEP, stepStone: STEP, stepWater: STEP, swim: [6, 36], fireHit: HIT, waterHit: HIT, earthHit: HIT, airHit: HIT, fire: CAST, water: CAST, earth: CAST, air: CAST, body: BLOW, head: BLOW, bite: BLOW, hurt: BLOW, golem: BEAST, wolf: BEAST, spider: BEAST, wyvern: BEAST };
/** loudness left after d metres: falls smoothly to exactly nothing at the edge */
export const carry = (name, d, far) => { const [half, end] = CARRY[name] || [10, 150], e = far || end; return d >= e ? 0 : (1 - (d / e) ** 2) / (1 + (d / half) ** 1.25); };
export const audio = {
  ctx: null, master: null, muted: false, bufs: {}, loops: {}, musicT: 0, beat: 0, live: 0,
  start() {
    if (!this.ctx) {
      try {
        const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)(); this.ctx = ac; this.master = ac.createGain();
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; this.master.connect(comp); comp.connect(ac.destination);
        const n = (ac.sampleRate * 1.9) | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; l += (nz() - l) * (0.55 * exp(-t * 2.2) + 0.04); d[i] = l * exp(-t * 3.1) * (t < 0.02 ? 0 : 1); } for (const t of [0.031, 0.057, 0.093, 0.151]) d[((t + c * 0.006) * ac.sampleRate) | 0] += 0.5 * exp(-t * 6); }
        this.rev = ac.createConvolver(); this.rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.5; this.rev.connect(rg); rg.connect(this.master);
        renderSounds(); for (const k in raw) this.bufs[k] = raw[k].map((d) => { const b = ac.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; });
        for (const k of ['wind', 'leaves', 'rain', 'shore', 'fire']) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.bufs['L_' + k][0]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.master); s.start(0, fx() * 3); this.loops[k] = g; }
        this.mus = ac.createGain(); this.mus.gain.value = 0; this.mus.connect(this.master); this.mus.connect(this.rev);
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 480; lp.connect(this.mus); this.pads = [0, 1, 2].map((i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = 110; o.detune.value = [7, -7, 0][i]; g.gain.value = 0.07; o.connect(g); g.connect(lp); o.start(); return o; }); this.setVolume();
      } catch (e) { this.ctx = null; return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  setVolume() { if (this.master) this.master.gain.value = this.muted ? 0 : tune.volume; },
  setMuted(m) { this.muted = m; this.setVolume(); },
  /** o: vol, dist (m), pan -1..1, back 0..1 (behind you), far (silent past, m), rate, delay, wet (echo) */
  play(name, o = {}) {
    const v = this.bufs[SPAT[name] || name]; if (!this.ctx || !v) return; const ac = this.ctx, d = o.dist || 0, id = SPAT[name] || name, vol = (o.vol ?? 0.6) * carry(id, d, o.far); if (vol < 0.0025 || (this.live > 30 && vol < 0.06)) return;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + (o.delay || 0) + d / 340; s.buffer = v[(fx() * v.length) | 0]; s.playbackRate.value = (o.rate || 1) * fr(0.94, 1.06); g.gain.value = vol; let n = s;
    if (d > 6) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 15000 / (1 + d / 14) * (1 - 0.45 * (o.back || 0)); n.connect(f); n = f; } n.connect(g);
    let out = g; if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, o.pan)); g.connect(p); out = p; } out.connect(this.master); const w = ac.createGain(); w.gain.value = o.wet ?? 0.25 + Math.min(0.5, d / 80); g.connect(w); w.connect(this.rev); this.live++; s.onended = () => { this.live--; }; s.start(t);
  },
  sfx(name) { const M = { slam: ['earthHit', 0.75], win: ['level', 0.7], lose: ['roar', 0.35], ui: ['ui', 0.4], fire: ['fire', 0.6], water: ['water', 0.6], earth: ['earth', 0.6], air: ['air', 0.6], hurt: ['hurt', 0.55], roar: ['roar', 0.8] }[name] || [name, 0.6]; this.play(M[0], { vol: M[1] }); },
  ambience(a) { if (!this.ctx) return; const n = this.ctx.currentTime; for (const k in this.loops) this.loops[k].gain.setTargetAtTime(a[k] || 0, n, 0.4); },
  /** lobby music only: a slow pad with soft plucks. Call music(dt, false) to fade it out. */
  music(dt, on) {
    if (!this.ctx) return; const now = this.ctx.currentTime; this.mus.gain.setTargetAtTime(on ? 0.62 * (this.musicVol ?? 1) : 0, now, on ? 0.8 : 0.35); if (!on) return; this.musicT += dt;
    const ch = [[110, 164.8, 220], [87.3, 130.8, 174.6], [98, 146.8, 196], [82.4, 123.5, 164.8]][Math.floor(this.musicT / 5) % 4]; this.pads.forEach((p, i) => p.frequency.setTargetAtTime(ch[i], now, 0.5));
    if (this.musicT - this.beat > 0.417) { this.beat = this.musicT; const k = Math.round(this.musicT / 0.417); if (![1, 4, 6].includes(k % 8)) { const sc = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], f = sc[(k * 5 + ((k / 8) | 0) * 3) % 8]; for (const [h, v] of [[1, 0.16], [2, 0.05], [3.01, 0.02]]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = f * h; g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(v, now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5 / h); o.connect(g); g.connect(this.mus); o.start(now); o.stop(now + 1.6); } } if (k % 8 === 0) this.play('body', { vol: 0.16, rate: 0.55, wet: 0.6 }); }
  },
};
