// Elements: Battle - who you are: nickname, friend code, statistics, settings, friends. Kept in this browser only.
import { params } from './engine.js';
const KEY = 'elements-battle' + (params.get('slot') ? '-' + params.get('slot') : ''), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => AB[v % AB.length]).join('');
/** only letters, digits and simple signs, so a name can never carry page code */
export const cleanName = (s) => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 16);
export const cleanText = (s) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const DEF = { sens: 1, ads: 1, fov: 70, invert: false, vol: 0.7, music: 0.6, voice: 1, quality: 'auto', shake: 1, showFps: false, nums: true };
const fresh = () => ({ nick: '', code: rnd(8), el: 'fire', xp: 0, stats: { games: 0, wins: 0, kills: 0, deaths: 0, mons: 0, duels: 0, duelWins: 0, best: 0, time: 0, avatars: 0 }, done: [], friends: [], set: { ...DEF }, google: null });
export const P = fresh();
try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { const f = fresh(); Object.assign(P, f, d, { stats: { ...f.stats, ...d.stats }, set: { ...DEF, ...d.set }, friends: (d.friends || []).filter((q) => q && cleanCode(q.code)) }); P.nick = cleanName(P.nick); } } catch { /* private window: nothing is kept */ }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* the same */ } }
save();
// account level and rank
export const accLevel = (xp = P.xp) => { let l = 1, need = 200, x = xp; while (x >= need) { x -= need; l++; need = 200 + (l - 1) * 80; } return { l, x: Math.floor(x), need }; };
const RANKS = [[1, 'Yangi jangchi'], [3, 'Shogird'], [6, 'Jangchi'], [10, 'Usta'], [15, 'Katta usta'], [22, 'Unsur sohibi'], [30, 'Afsona']];
export const rankOf = (l) => RANKS.reduce((a, r) => (l >= r[0] ? r[1] : a), RANKS[0][1]);
export const GOALS = [
  ['first', 'Birinchi g‘alaba', 'Bitta jangda g‘olib bo‘ling', (s) => s.wins, 1], ['k50', 'Kuchli qo‘l', '50 ta raqibni yenging', (s) => s.kills, 50], ['k300', 'Bo‘ron', '300 ta raqibni yenging', (s) => s.kills, 300], ['m40', 'Maxluq ovchisi', '40 ta maxluqni yenging', (s) => s.mons, 40],
  ['g25', 'Tinmas', '25 ta jang o‘ynang', (s) => s.games, 25], ['d10', 'Duel ustasi', '10 ta 1v1 da yuting', (s) => s.duelWins, 10], ['b8', 'Zo‘r jang', 'Bitta jangda 8 ta raqibni yenging', (s) => s.best, 8], ['a3', 'To‘rt unsur', '3 marta Avatar bo‘ling', (s) => s.avatars, 3],
];
/** adds a finished match; returns the experience earned and the goals reached */
export function addMatch(r) {
  const s = P.stats; if (r.mode === 'duel') { s.duels++; if (r.won) s.duelWins++; } else { s.games++; if (r.won) s.wins++; s.best = Math.max(s.best, r.kills); } s.kills += r.kills; s.mons += r.mons; s.time += Math.round(r.time); s.avatars += r.avatars || 0; if (!r.won) s.deaths++;
  const xp = r.mode === 'duel' ? (r.won ? 120 : 50) : 40 + r.kills * 25 + r.mons * 8 + (r.won ? 250 : Math.max(0, Math.round((50 - r.place) * 2))), was = accLevel().l; P.xp += xp;
  const got = GOALS.filter((g) => !P.done.includes(g[0]) && g[3](s) >= g[4]); got.forEach((g) => P.done.push(g[0])); save(); return { xp, up: accLevel().l > was ? accLevel().l : 0, got };
}
