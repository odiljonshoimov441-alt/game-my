// Elements: Battle - ranks. Points grow with good places and wins and fall with bad ones; three steps of 100 points in every rank.
export const TIERS = [['Bronza', '#cf8f5e'], ['Kumush', '#c5d2de'], ['Oltin', '#ffc83d'], ['Platina', '#57d0c2'], ['Olmos', '#6fb4ff'], ['Toj', '#c993ff'], ['Afsona', '#ff6f52']], TOP = 1800;
/** name, colour and how far the next step is */
export function rankInfo(rp) {
  rp = Math.max(0, Math.round(+rp || 0)); if (rp >= TOP) return { t: 6, d: 0, name: 'Afsona', col: TIERS[6][1], x: rp - TOP, need: 0, step: 18 };
  const t = Math.floor(rp / 300), d = 3 - Math.floor(rp % 300 / 100); return { t, d, name: `${TIERS[t][0]} ${'I'.repeat(d)}`, col: TIERS[t][1], x: rp % 100, need: 100, step: Math.floor(rp / 100) };
}
/** points for a finished match, or null where nothing is at stake (free walk, own maps, lessons) */
export function rankGain(r, rp) {
  const t = rankInfo(rp).t, k = Math.min(r.kills, 12); let g;
  if (['br', 'big', 'fast'].includes(r.mode)) { const n = Math.max(2, r.total); g = 34 - 58 * (r.place - 1) / (n - 1) + k * 2 + (r.won ? 16 : 0); }
  else if (r.mode === 'duel') g = r.won ? 26 : -16; else if (r.mode === 'team') g = (r.won ? 20 : -14) + Math.min(k, 10); else if (r.mode === 'wave') g = r.wave * 3 - 8 + (r.won ? 16 : 0); else return null;
  if (g < 0) g *= 0.6 + t * 0.12; else g *= 1.15 - t * 0.07; if (t === 0) g = Math.max(4, g); return Math.max(-rp, Math.round(g));
}
/** the shield of a rank, drawn */
export function badge(rp, size = 40) {
  const r = rankInfo(rp), c = r.col, star = (x, y, s) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * 0.45 : s; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L')}Z" fill="#fff"/>`;
  const wings = r.t > 1 ? `<path d="M12 20 L${r.t > 3 ? 0 : 4} 14 L6 30 L14 38Z M52 20 L${r.t > 3 ? 64 : 60} 14 L58 30 L50 38Z" fill="${c}" opacity=".75"/>` : '', crown = r.t > 4 ? `<path d="M20 9 L18 0 L26 5 L32 -2 L38 5 L46 0 L44 9Z" fill="${r.t === 6 ? '#ffc83d' : c}"/>` : '';
  const n = r.t === 6 ? 1 : 4 - r.d, stars = n === 1 ? star(32, 30, r.t === 6 ? 13 : 8) : n === 2 ? star(25, 30, 7) + star(39, 30, 7) : star(32, 23, 7) + star(24, 36, 7) + star(40, 36, 7);
  return `<svg class="rbadge" width="${size}" height="${size}" viewBox="-2 -4 68 68">${wings}<path d="M32 7 L53 15 V34 C53 46 44 55 32 61 C20 55 11 46 11 34 V15Z" fill="${c}"/><path d="M32 12 L48.500 18.500 V34 C48.500 43 42 50.500 32 55.500 C22 50.500 15.500 43 15.500 34 V18.500Z" fill="#101a29"/><path d="M32 12 L48.500 18.500 V34 C48.500 43 42 50.500 32 55.500Z" fill="${c}" opacity=".28"/>${stars}${crown}</svg>`;
}
