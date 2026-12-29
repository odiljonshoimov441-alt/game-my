// Elements: Battle - ranks, built like the well-known battle games: five steps (V to I) of 100 points in every rank, then Ace with stars.
// Used by the game and by the server, so nothing here may touch the page.
export const TIERS = [['Bronza', '#cf8f5e'], ['Kumush', '#c5d2de'], ['Oltin', '#ffc83d'], ['Platina', '#57d0c2'], ['Olmos', '#6fb4ff'], ['Toj', '#c993ff'], ['As', '#ff8a4a'], ['As Master', '#ff5f6d'], ['As Dominator', '#ff4fa8'], ['Conqueror', '#ffdf6b']];
/** rp counts from 0; players see BASE + rp. ACE: the first point of Ace. CONQ: how many of the best Aces are Conquerors. SHIELD: how often a season a rank is kept */
export const BASE = 1200, ACE = 3000, CONQ = 10, SHIELD = 3, RV = 2;
const FLOORS = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000], ROM = ['V', 'IV', 'III', 'II', 'I'], num = (v) => Math.max(0, Math.min(99999, Math.round(+v || 0)));
/** name, colour and how far the next step is */
export function rankInfo(rp, conq = false) {
  rp = num(rp); let t = 0; while (t < 8 && rp >= FLOORS[t + 1]) t++; const step = Math.floor(rp / 100), x = rp % 100, k = Math.floor((rp - FLOORS[t]) / 100), score = BASE + rp;
  if (t < 6) return { t, d: 5 - k, rom: ROM[k], stars: 0, name: `${TIERS[t][0]} ${ROM[k]}`, col: TIERS[t][1], x, step, score };
  if (conq) t = 9; return { t, d: 0, rom: '', stars: step - 30 + 1, name: TIERS[t][0], col: TIERS[t][1], x, step, score };
}
/** points of the first match-lost ranks are mild, of the high ones hard; wins the other way round */
const UP = [1.4, 1.25, 1.1, 1, 0.9, 0.8, 0.7, 0.62, 0.55], DOWN = [0.35, 0.5, 0.7, 0.9, 1.05, 1.2, 1.35, 1.5, 1.6];
/** points for a finished match, { place, kills, d }, or null where nothing is at stake (free walk, own maps, lessons) */
export function rankGain(r, rp) {
  const t = rankInfo(rp).t; let g, k = Math.min(r.kills, 12) * 2.5;
  if (['br', 'big', 'fast'].includes(r.mode)) { const n = Math.max(2, r.total); g = 32 - 60 * (r.place - 1) / (n - 1) + (r.won ? 14 : 0); }
  else if (r.mode === 'duel') { g = r.won ? 26 : -20; k = 0; } else if (r.mode === 'team') { g = r.won ? 22 : -20; k *= 0.6; } else if (r.mode === 'wave') { g = r.wave * 3 - 12 + (r.won ? 16 : 0); k = 0; } else return null;
  const place = Math.round(g * (g < 0 ? DOWN : UP)[t]), kills = Math.round(k * UP[t]); return { place, kills, d: Math.max(-num(rp), place + kills) || 0 };
}
/** seasons of two months; the first one lasts until 1 March 2027 */
export const season = (t = Date.now()) => { const d = new Date(t); return Math.max(1, Math.floor(((d.getUTCFullYear() - 2027) * 12 + d.getUTCMonth()) / 2) + 1); };
export const seasonStart = (n) => (n <= 1 ? 0 : Date.UTC(2027, (n - 1) * 2, 1)), seasonEnd = (n) => Date.UTC(2027, n * 2, 1);
/** where a player starts the next season: about one rank and a half lower, never above Diamond */
export const reset = (rp) => Math.min(2000, Math.round(num(rp) * 0.6));
/** brings a saved record up to date: the old count (300 points a rank) into the new one, and an old season into the present one */
export function upRank(p, now = Date.now()) {
  if (p.rv !== RV) { const c = (v) => { v = num(v); return v < 1800 ? Math.round(v * 5 / 3) : ACE + v - 1800; }; p.rp = c(p.rp); p.rpBest = c(p.rpBest); p.rv = RV; p.sn = season(now); p.shield = SHIELD; p.last = null; }
  p.rp = num(p.rp); p.rpBest = Math.max(p.rp, num(p.rpBest)); if (!Number.isInteger(p.shield) || p.shield < 0 || p.shield > SHIELD) p.shield = SHIELD; if (!Number.isInteger(p.sn) || p.sn < 1) p.sn = season(now);
  for (const n = season(now); p.sn < n; p.sn++) { p.last = { n: p.sn, rp: p.rp }; p.rp = reset(p.rp); p.shield = SHIELD; } return p;
}
/** plays a result into the record: a loss stops at the floor of the rank while protections last. Returns what the result screen shows */
export function rankPlay(p, r) {
  upRank(p); const g = rankGain(r, p.rp); if (!g) return null; const was = p.rp, fl = FLOORS[rankInfo(was).t]; let d = g.d, saved = false;
  if (was + d < fl && p.shield > 0) { d = fl - was; p.shield--; saved = true; } p.rp = was + d; p.rpBest = Math.max(p.rpBest, p.rp); return { was, d: d || 0, place: g.place, kills: g.kills, saved, shield: p.shield };
}
/** the shield of a rank, drawn */
export function badge(rp, size = 40, conq = false) {
  const r = rankInfo(rp, conq), c = r.col, t = r.t, star = (x, y, s, f = '#fff') => `<path d="M${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? s * 0.45 : s; return `${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('L')}Z" fill="${f}"/>`;
  const wing = (y, w) => `<path d="M12 ${y} L${12 - w} ${y - 7} L${14 - w * 0.8} ${y + 7} L14 ${y + 13}Z M52 ${y} L${52 + w} ${y - 7} L${50 + w * 0.8} ${y + 7} L50 ${y + 13}Z" fill="${c}" opacity=".8"/>`;
  const wings = (t > 1 ? wing(20, t > 3 ? 13 : 8) : '') + (t > 4 ? wing(33, 11) : '') + (t > 7 ? wing(8, 12) : ''), crown = t > 4 ? `<path d="M20 9 L18 0 L26 5 L32 -3 L38 5 L46 0 L44 9Z" fill="${t > 5 ? '#ffc83d' : c}"/>` : '';
  const mid = r.rom ? `<text x="32" y="${t > 4 ? 40 : 39}" text-anchor="middle" font-family="Bahnschrift,'DIN Alternate','Segoe UI',sans-serif" font-weight="700" font-size="${r.rom === 'III' ? 19 : 21}" fill="#fff">${r.rom}</text>` : t === 9 ? star(32, 32, 15, '#ffc83d') + star(32, 32, 7) : t === 6 ? star(32, 32, 13) : t === 7 ? star(24, 33, 8.5) + star(40, 33, 8.5) : star(32, 24, 8) + star(24, 38, 8) + star(40, 38, 8);
  return `<svg class="rbadge" width="${size}" height="${size}" viewBox="-2 -4 68 68">${wings}<path d="M32 7 L53 15 V34 C53 46 44 55 32 61 C20 55 11 46 11 34 V15Z" fill="${c}"/><path d="M32 12 L48.500 18.500 V34 C48.500 43 42 50.500 32 55.500 C22 50.500 15.500 43 15.500 34 V18.500Z" fill="#101a29"/><path d="M32 12 L48.500 18.500 V34 C48.500 43 42 50.500 32 55.500Z" fill="${c}" opacity=".28"/>${mid}${crown}</svg>`;
}
