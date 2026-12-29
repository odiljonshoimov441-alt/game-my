// Elements: Battle - close-range techniques: F a series of blows, H a leaping or rushing attack, N a blow to the ground.
// Every element has its own three. Each one is a row of key poses (what an animator sets on a timeline) plus the moments at
// which it strikes. A pose is written like the gestures in emotes.js. tw > 0 brings the right shoulder forward.
const { sin, cos, PI, max, min, abs, sign } = Math;
const arms = (r, l) => ({ r, l }), swap = (a) => a.map((v, i) => (i % 3 ? v : -v)), other = (p) => ({ ...p, r: p.l && swap(p.l), l: p.r && swap(p.r), R: p.L, L: p.R, tw: -(p.tw || 0), roll: -(p.roll || 0) });
const G = { r: [-0.35, -0.8, 0.4, 0.12, 0.45, 0.9], l: [0.4, -0.65, 0.6, -0.25, 0.4, 0.9], R: [0.15, 0, -0.27], L: [0.15, 0, 0.27], h: [0, 1, 0.12], drop: 0.1, tw: -0.2, tilt: 0.05, roll: 0, y: 0, yaw: 0, flip: 0 }, p = (o) => ({ ...G, ...o });
// building blocks
const COIL = p({ r: [-0.5, -0.6, -0.65, -0.1, 0.1, 1], l: [0.2, -0.15, 1, -0.15, 0.35, 1], tw: -0.75, drop: 0.17, R: [0.17, 0, -0.36], L: [0.15, 0, 0.3] }), PUNCH = p({ r: [-0.04, 0.04, 1, 0.06, 0.04, 1], l: [0.5, -0.6, -0.5, 0.05, 0.25, 1], tw: 0.8, drop: 0.2, tilt: 0.16, R: [0.14, 0.05, -0.34], L: [0.14, 0, 0.45] });
const LOW = p({ r: [-0.4, -0.9, 0, 0.05, -0.4, 0.9], l: [0.4, -0.3, 0.8, -0.2, 0.5, 0.8], tw: -0.7, drop: 0.34, tilt: 0.24, R: [0.17, 0, -0.3], L: [0.17, 0, 0.32] }), UPPER = p({ r: [-0.14, 0.6, 0.75, 0.12, 1, 0.12], l: [0.5, -0.65, -0.1, -0.2, 0.2, 0.9], tw: 0.75, drop: 0, y: 0.1, tilt: -0.12, R: [0.12, 0.1, 0.05], L: [0.12, 0, 0.1], h: [0, 1, -0.15] });
const HIGH = p({ ...arms([-0.35, 0.95, -0.25, 0.35, 0.75, -0.5], [0.35, 0.95, -0.25, -0.35, 0.75, -0.5]), tw: 0, tilt: -0.22, drop: 0, h: [0, 1, 0.3] }), SLAM = p({ ...arms([-0.22, -0.55, 0.85, 0.12, -0.85, 0.5], [0.22, -0.55, 0.85, -0.12, -0.85, 0.5]), tw: 0, tilt: 0.5, drop: 0.44, R: [0.22, 0, -0.36], L: [0.2, 0, 0.34], h: [0, 0.9, 0.6] });
const WHIP = p({ r: [-0.75, 0.7, -0.5, -0.3, 0.9, -0.35], l: [0.7, -0.1, 0.6, 0.1, 0.35, 0.9], tw: -0.85, drop: 0.12, tilt: -0.1 }), LASH = p({ r: [0.35, -0.15, 0.95, 0.75, -0.25, 0.7], l: [0.8, -0.15, -0.35, 0.65, 0.25, 0.1], tw: 0.85, drop: 0.24, tilt: 0.2, R: [0.15, 0.04, -0.4], L: [0.17, 0, 0.42] });
const PALMR = p({ r: [-0.1, 0.05, 1, 0.02, 0.12, 1], l: [0.6, -0.5, -0.1, -0.1, 0.15, 1], tw: 0.55, drop: 0.12, tilt: 0.1 }), PALML = p(other(PALMR)), WIDE = p({ ...arms([-1, 0.12, -0.15, -0.9, 0.3, 0.1], [1, 0.12, -0.15, 0.9, 0.3, 0.1]), tw: 0 }), BOTH = p({ ...arms([-0.14, 0.08, 1, 0.05, 0.14, 1], [0.14, 0.08, 1, -0.05, 0.14, 1]), tw: 0, drop: 0.2, tilt: 0.2, L: [0.15, 0, 0.45], R: [0.15, 0.04, -0.38] });
const GATHER = p({ ...arms([-0.35, -0.9, 0.2, -0.05, -0.6, 0.8], [0.35, -0.9, 0.2, 0.05, -0.6, 0.8]), tw: 0, drop: 0.42, tilt: 0.38, R: [0.24, 0, -0.16], L: [0.24, 0, 0.16], h: [0, 0.9, 0.5] }), RISE = p({ ...arms([-0.4, 0.75, 0.55, -0.12, 1, 0.25], [0.4, 0.75, 0.55, 0.12, 1, 0.25]), tw: 0, drop: 0.02, tilt: -0.14, R: [0.22, 0, -0.14], L: [0.22, 0, 0.14], h: [0, 1, -0.2] });
/** dur, pose. dash: [from, to, speed]. leap: upward speed, slam: the moment the fall begins. hit: t, r reach, arc (degrees, 360 when left out),
    d damage, push, up, burn, wet, slow. sweep: strikes everything passed during the dash. cd: seconds until it is ready again */
const T = {
  fireF: { n: 'Olov mushtlari', cd: 5, dur: 0.98, fist: 1, dash: [0.02, 0.68, 4.5], hit: [{ t: 0.13, r: 3.2, arc: 80, d: 9 }, { t: 0.35, r: 3.4, arc: 80, d: 11, burn: 1.5 }, { t: 0.65, r: 3.6, arc: 110, d: 18, burn: 2.5, push: 7, up: 5 }],
    pose: [[0, G], [0.07, p(other(COIL))], [0.13, p(other(PUNCH))], [0.2, p(other(PUNCH))], [0.28, COIL], [0.35, PUNCH], [0.43, PUNCH], [0.55, LOW], [0.65, UPPER], [0.78, UPPER], [0.98, G]] },
  fireH: { n: 'Olov aylanma tepish', cd: 8, dur: 0.86, fist: 1, dash: [0.1, 0.52, 12.5], leap: 6.2, at: 0.1, hit: [{ t: 0.42, r: 3.8, arc: 200, d: 28, burn: 2.5, push: 12, up: 4 }],
    pose: [[0, G], [0.1, p({ ...LOW, tw: 0.6 })], [0.24, p({ ...WIDE, r: [-0.6, -0.2, 0.7, 0.1, 0.3, 1], l: [0.6, -0.1, 0.7, -0.1, 0.4, 0.9], yaw: PI * 0.8, R: [0.12, 0.5, 0.12], L: [0.1, 0.12, -0.1], drop: 0 })], [0.38, p({ ...WIDE, yaw: PI * 1.72, R: [0.22, 0.9, 0.85], L: [0.06, 0.2, -0.2], roll: 0.3, tilt: -0.2, drop: 0 })], [0.52, p({ ...WIDE, yaw: PI * 2.05, R: [0.1, 0.72, 0.8], L: [0.06, 0.12, -0.12], roll: 0.18, drop: 0 })], [0.66, p({ yaw: PI * 2, drop: 0.24 })], [0.86, p({ yaw: PI * 2 })]] },
  fireN: { n: 'Olov portlashi', cd: 14, dur: 1.12, fist: 1, leap: 9, at: 0.08, slam: 0.42, hit: [{ t: 0.44, land: 1, r: 6.2, d: 32, burn: 3, push: 11, up: 7 }],
    pose: [[0, G], [0.08, p({ ...GATHER, drop: 0.36 })], [0.26, p({ ...HIGH, R: [0.13, 0.42, -0.2], L: [0.13, 0.5, 0.18] })], [0.42, p({ ...HIGH, tilt: -0.34, R: [0.14, 0.5, -0.32], L: [0.14, 0.55, 0.05] })], [0.51, SLAM], [0.84, p({ ...SLAM, drop: 0.4 })], [1.12, G]] },
  waterF: { n: 'Suv qamchisi', cd: 5, dur: 1.02, dash: [0.1, 0.6, 2.5], hit: [{ t: 0.27, r: 6.2, arc: 110, d: 16, wet: 2, push: 3 }, { t: 0.63, r: 6.6, arc: 120, d: 19, wet: 2, slow: 1.2, push: 6 }],
    pose: [[0, G], [0.16, WHIP], [0.27, LASH], [0.36, p({ ...LASH, tw: 0.95 })], [0.52, p({ ...other(WHIP), yaw: 0 })], [0.63, p(other(LASH))], [0.78, p(other(LASH))], [1.02, G]] },
  waterH: { n: 'To‘lqin sirpanishi', cd: 8, dur: 0.92, dash: [0.08, 0.6, 14.5], sweep: { r: 2.1, d: 24, wet: 2, push: 5, up: 7 }, hit: [],
    pose: [[0, G], [0.1, p({ ...LOW, drop: 0.3 })], [0.2, p({ r: [-0.5, -0.35, -0.85, -0.2, -0.75, -0.5], l: [0.75, 0.25, 0.3, 0.35, 0.75, 0.4], tw: -0.4, tilt: -0.62, drop: 0.56, L: [0.12, 0.13, 0.86], R: [0.2, 0.07, 0.26], h: [0, 1, 0.65] })], [0.6, p({ r: [-0.55, -0.4, -0.8, -0.25, -0.75, -0.5], l: [0.8, 0.35, 0.2, 0.4, 0.8, 0.3], tw: -0.4, tilt: -0.66, drop: 0.58, L: [0.1, 0.16, 0.86], R: [0.2, 0.07, 0.26], h: [0, 1, 0.65] })], [0.74, p({ ...LOW, drop: 0.28 })], [0.92, G]] },
  waterN: { n: 'Geyzer', cd: 14, dur: 1.25, hit: [{ t: 0.52, r: 6.5, d: 26, wet: 3, slow: 1.5, up: 10, push: 2 }],
    pose: [[0, G], [0.24, GATHER], [0.38, GATHER], [0.54, RISE], [0.9, p({ ...RISE, tilt: -0.18 })], [1.25, G]] },
  earthF: { n: 'Tosh bolg‘a', cd: 5, dur: 1.12, fist: 1, dash: [0.12, 0.7, 3.5], hit: [{ t: 0.28, r: 3.2, arc: 100, d: 16, push: 4 }, { t: 0.72, r: 4, arc: 130, d: 28, slow: 1.5, push: 5, up: 3 }],
    pose: [[0, G], [0.15, COIL], [0.28, p({ r: [-0.5, 0.05, 0.9, 0.95, 0.05, 0.15], l: [0.5, -0.7, -0.3, 0, 0.2, 1], tw: 0.95, drop: 0.24, tilt: 0.16, R: [0.15, 0.03, -0.3], L: [0.16, 0, 0.5] })], [0.36, p({ r: [-0.5, 0.05, 0.9, 0.95, 0.05, 0.15], l: [0.5, -0.7, -0.3, 0, 0.2, 1], tw: 1, drop: 0.24, tilt: 0.18, R: [0.15, 0.03, -0.3], L: [0.16, 0, 0.5] })], [0.56, p({ ...HIGH, r: [-0.12, 0.98, -0.15, 0.2, 0.75, -0.6], l: [0.12, 0.98, -0.15, -0.2, 0.75, -0.6], y: 0.06 })], [0.72, p({ ...SLAM, r: [-0.12, -0.35, 0.95, 0.12, -0.6, 0.8], l: [0.12, -0.35, 0.95, -0.12, -0.6, 0.8], drop: 0.36, tilt: 0.46 })], [0.88, p({ ...SLAM, r: [-0.12, -0.35, 0.95, 0.12, -0.6, 0.8], l: [0.12, -0.35, 0.95, -0.12, -0.6, 0.8], drop: 0.34, tilt: 0.42 })], [1.12, G]] },
  earthH: { n: 'Qoya yelkasi', cd: 9, dur: 0.95, fist: 1, dash: [0.14, 0.6, 13.5], sweep: { r: 2.1, d: 30, push: 15, up: 3, slow: 1 }, hit: [], run: [0.14, 0.62],
    pose: [[0, G], [0.14, p({ ...COIL, drop: 0.3, tilt: 0.1 })], [0.24, p({ r: [-0.35, -0.75, 0.55, 0.85, 0.35, 0.4], l: [0.5, -0.6, -0.65, 0.1, -0.2, -0.95], tw: 1, drop: 0.24, tilt: 0.42, h: [0, 0.95, 0.4] })], [0.6, p({ r: [-0.35, -0.75, 0.55, 0.85, 0.35, 0.4], l: [0.5, -0.6, -0.65, 0.1, -0.2, -0.95], tw: 1, drop: 0.24, tilt: 0.45, h: [0, 0.95, 0.4] })], [0.7, p({ ...SLAM, tilt: 0.22, drop: 0.3, L: [0.16, 0, 0.5] })], [0.95, G]] },
  earthN: { n: 'Zilzila', cd: 14, dur: 1.2, fist: 1, hit: [{ t: 0.46, r: 7.5, d: 32, up: 8, push: 4, slow: 1.2 }],
    pose: [[0, G], [0.3, p({ ...HIGH, tilt: -0.16, R: [0.2, 0.62, 0.42], L: [0.1, 0, 0] })], [0.37, p({ ...HIGH, tilt: -0.18, R: [0.22, 0.68, 0.42], L: [0.1, 0, 0] })], [0.46, p({ ...arms([-0.75, -0.55, 0.35, -0.35, -0.85, 0.45], [0.75, -0.55, 0.35, 0.35, -0.85, 0.45]), tw: 0, drop: 0.4, tilt: 0.24, R: [0.32, 0, 0.26], L: [0.3, 0, -0.1] })], [0.82, p({ ...arms([-0.7, -0.6, 0.4, -0.3, -0.85, 0.5], [0.7, -0.6, 0.4, 0.3, -0.85, 0.5]), tw: 0, drop: 0.36, tilt: 0.2, R: [0.32, 0, 0.26], L: [0.3, 0, -0.1] })], [1.2, G]] },
  airF: { n: 'Shamol kaftlari', cd: 5, dur: 0.92, dash: [0.02, 0.6, 5], hit: [{ t: 0.1, r: 4.6, arc: 70, d: 7 }, { t: 0.22, r: 4.6, arc: 70, d: 7 }, { t: 0.34, r: 4.6, arc: 70, d: 7 }, { t: 0.58, r: 5.5, arc: 100, d: 16, push: 14, up: 4 }],
    pose: [[0, G], [0.1, PALML], [0.22, PALMR], [0.34, PALML], [0.48, p({ ...WIDE, tilt: -0.1, drop: 0.12 })], [0.58, BOTH], [0.74, BOTH], [0.92, G]] },
  airH: { n: 'Havo saltosi', cd: 8, dur: 0.98, leap: 7.6, at: 0.08, dash: [0.08, 0.6, 11.5], hit: [{ t: 0.6, r: 4, arc: 150, d: 28, push: 9, slow: 0.8 }], flip: [0.1, 0.5],
    pose: [[0, G], [0.08, p({ ...GATHER, drop: 0.3 })], [0.3, p({ ...WIDE, drop: 0 })], [0.5, p({ ...WIDE, tilt: -0.24, drop: 0, R: [0.08, 1.15, 0.62], L: [0.1, 0.2, -0.15] })], [0.6, p({ ...WIDE, tilt: 0.16, drop: 0.12, R: [0.1, 0.2, 0.72], L: [0.12, 0.06, -0.2] })], [0.74, p({ ...LOW, tw: 0, drop: 0.32, R: [0.13, 0, 0.36], L: [0.15, 0, -0.26] })], [0.98, G]] },
  airN: { n: 'Uyurma aylanishi', cd: 13, dur: 1.3, hit: [{ t: 0.28, r: 5.2, d: 8, push: 3 }, { t: 0.52, r: 5.4, d: 8, push: 3 }, { t: 0.76, r: 5.6, d: 8, push: 3 }, { t: 1, r: 6, d: 14, push: 16, up: 6 }],
    pose: [[0, G], [0.16, p({ ...COIL, drop: 0.32, yaw: -0.7 })], [0.36, p({ ...WIDE, drop: 0.36, yaw: PI * 1.1, R: [0.72, 0.16, 0.1], L: [0.08, 0, 0], tilt: 0.12 })], [0.84, p({ ...WIDE, drop: 0.36, yaw: PI * 5, R: [0.72, 0.18, 0.1], L: [0.08, 0, 0], tilt: 0.12 })], [1.02, p({ ...WIDE, r: [-0.8, 0.5, 0.2, -0.6, 0.8, 0.2], l: [0.8, 0.5, 0.2, 0.6, 0.8, 0.2], drop: 0.05, y: 0.1, yaw: PI * 6, R: [0.16, 0, -0.1], L: [0.16, 0, 0.1] })], [1.3, p({ yaw: PI * 6 })]] },
};
const lin = (q, a, b) => max(0, min(1, (q - a) / (b - a)));
// Between the key poses every joint follows a smooth curve that never overshoots a key, the way Blender's "auto clamped" keys do.
const F = [['r', 6], ['l', 6], ['R', 3], ['L', 3], ['h', 3], ['drop'], ['tw'], ['tilt'], ['roll'], ['y'], ['yaw']], flat = (o) => F.flatMap(([k, n]) => (n ? o[k] : [o[k]]));
function curve(pose) {
  const T = pose.map((k) => k[0]), V = pose.map((k) => flat(k[1])), n = T.length, w = V[0].length, D = V.map(() => new Array(w).fill(0));
  for (let j = 0; j < w; j++) for (let i = 1; i < n - 1; i++) { const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], a = (V[i][j] - V[i - 1][j]) / h0, b = (V[i + 1][j] - V[i][j]) / h1; if (a * b > 0) { const m = (a * h1 + b * h0) / (h0 + h1); D[i][j] = sign(m) * min(abs(m), 3 * abs(a), 3 * abs(b)); } }
  return (q) => {
    q = max(0, min(T[n - 1], q)); let i = 1; while (i < n - 1 && q > T[i]) i++; const h = T[i] - T[i - 1], u = (q - T[i - 1]) / h, u2 = u * u, u3 = u2 * u, a = V[i - 1], b = V[i], da = D[i - 1], db = D[i], o = {}; let j = 0;
    const at = () => { const v = a[j] * (2 * u3 - 3 * u2 + 1) + da[j] * h * (u3 - 2 * u2 + u) + b[j] * (3 * u2 - 2 * u3) + db[j] * h * (u3 - u2); j++; return v; };
    for (const [k, m] of F) o[k] = m ? Array.from({ length: m }, at) : at(); return o;
  };
}
/** the same table the gestures use: name, seconds, pose at a moment */
export const TRICKS = {};
for (const id in T) { const d = T[id], c = curve(d.pose); d.id = id; TRICKS[id] = Object.assign([d.n, d.dur, (q) => {
  const X = c(q); if (d.flip) { const u = lin(q, ...d.flip), s = u * u * (3 - 2 * u); X.flip = s < 1 ? s * PI * 2 : 0; }
  if (d.run && q > d.run[0] && q < d.run[1]) { const a = q * 24, w = min(1, (q - d.run[0]) * 12, (d.run[1] - q) * 12), leg = (f) => [0.12, max(0, sin(f)) * 0.3, cos(f) * -0.5 + 0.02]; X.R = leg(a).map((v, i) => v * w + X.R[i] * (1 - w)); X.L = leg(a + PI).map((v, i) => v * w + X.L[i] * (1 - w)); } return X;
}], d); }
export const TKEY = ['F', 'H', 'N'];
