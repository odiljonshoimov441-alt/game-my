// Elements: Battle - who you are: nickname, friend code, statistics, settings, friends. Kept in this browser only.
import { params } from './engine.js';
import { rankPlay, upRank } from './rank.js';
const KEY = 'elements-battle' + (params.get('slot') ? '-' + params.get('slot') : ''), AB = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (v) => AB[v % AB.length]).join('');
/** only letters, digits and simple signs, so a name can never carry page code */
export const cleanName = (s) => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, 16);
export const cleanText = (s) => String(s ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200);
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
export const DEF = { sens: 1, ads: 1, fov: 70, invert: false, vol: 0.7, music: 0.6, voice: 1, quality: 'auto', shake: 1, showFps: false, nums: true, auto: true, ranked: true, fp: false };
export const cleanKey = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
const LOG = 50, cleanLog = (l) => (Array.isArray(l) ? l : []).filter((g) => g && Number.isSafeInteger(g.at)).map((g) => { const o = { at: g.at, m: String(g.m || ''), n: cleanName2(g.n), w: g.w ? 1 : 0 }; for (const k of ['k', 'b', 'p', 't', 's', 'x', 'v']) o[k] = Math.max(0, +g[k] || 0); return o; });
const cleanName2 = (s) => String(s ?? '').replace(/[<>&"`\\\u0000-\u001f]/g, '').trim().slice(0, 28);
const fresh = () => ({ nick: '', code: rnd(8), key: rnd(20), at: 0, el: 'fire', xp: 0, stats: { games: 0, wins: 0, kills: 0, deaths: 0, mons: 0, duels: 0, duelWins: 0, best: 0, time: 0, avatars: 0, wave: 0, bigWins: 0, teamWins: 0 }, done: [], friends: [], set: { ...DEF }, log: [], tut: false, rp: 0, rpBest: 0, rv: 2, sn: 0, shield: 3, last: null, day: null, google: null, creator: false, ccode: '' });
export const P = fresh();
try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { const f = fresh(); Object.assign(P, f, d, { stats: { ...f.stats, ...d.stats }, set: { ...DEF, ...d.set }, log: cleanLog(d.log), friends: (d.friends || []).filter((q) => q && cleanCode(q.code)) }); P.nick = cleanName(P.nick); P.rv = d.rv; } } catch { /* private window: nothing is kept */ }
upRank(P); /** one of the best Aces: only the server knows */ P.conq = P.conq === true;
const hooks = []; export const onSave = (f) => hooks.push(f);
/** quiet: the change came from the server, so it need not go back there */
export function save(quiet) { if (!quiet) { P.at = Date.now(); hooks.forEach((f) => f()); } try { localStorage.setItem(KEY, JSON.stringify(P)); } catch { /* the same */ } }
save(true);
/** what the server keeps: everything but the secret key */
export const pack = () => { const { key, creator, ccode, conq, ...o } = P; return o; };
/** takes over a saved player. The same player: names and settings of the later record; experience, statistics, goals, matches and friends of both are kept */
export function adopt(uid, key, d, name) {
  const same = uid === P.code, f = fresh(), old = { ...P }; if (!same) Object.assign(P, f, { set: old.set }); P.code = uid; P.key = key; d = d && typeof d === 'object' ? upRank({ ...d, log: d.log }) : null;
  if (d) { const newer = !same || (d.at || 0) > (old.at || 0), top = (a, b) => Math.max(0, +a || 0, same ? +b || 0 : 0), fr = [...(Array.isArray(d.friends) ? d.friends : []), ...(same ? old.friends : [])].filter((q, i, a) => q && cleanCode(q.code).length === 8 && a.findIndex((x) => x && x.code === q.code) === i);
    if (newer) { P.nick = cleanName(d.nick) || (same ? old.nick : ''); if (['fire', 'water', 'earth', 'air'].includes(d.el)) P.el = d.el; P.set = { ...DEF, ...(d.set || {}) }; P.at = +d.at || 0; P.rp = d.rp; P.day = d.day && typeof d.day === 'object' ? { d: String(d.day.d), c: { ...d.day.c }, got: Array.isArray(d.day.got) ? d.day.got.map(String) : [] } : null; P.sn = d.sn; P.shield = d.shield; P.last = d.last && typeof d.last === 'object' ? { n: d.last.n | 0, rp: +d.last.rp || 0 } : null; } P.rpBest = top(d.rpBest, old.rpBest);
    P.xp = top(d.xp, old.xp); P.stats = { ...f.stats }; for (const k in f.stats) P.stats[k] = top((d.stats || {})[k], old.stats[k]); P.done = [...new Set([...(Array.isArray(d.done) ? d.done : []).map(String), ...(same ? old.done : [])])];
    P.log = [...cleanLog(d.log), ...(same ? old.log : [])].filter((g, i, a) => a.findIndex((x) => x.at === g.at) === i).sort((a, b) => b.at - a.at).slice(0, LOG); P.friends = fr.map((q) => ({ code: cleanCode(q.code), nick: cleanName(q.nick), el: q.el, lvl: q.lvl | 0 })); P.tut = !!d.tut || (same && old.tut); if (d.google) P.google = { name: cleanName(d.google.name) }; }
  if (name !== undefined) P.google = { name: cleanName(name) || 'Google' }; if (!P.nick && name) P.nick = cleanName(name); save(true);
}
/** forgets the player on this browser and starts a new one; the settings of this computer stay */
export function forget() { const set = P.set; Object.assign(P, fresh(), { set, conq: false }); upRank(P); save(true); }
// account level and rank
/** the creator is always at the top; the real experience is still counted underneath */
export const accLevel = (xp = P.xp) => { if (P.creator) return { l: 99, x: 1, need: 1 }; let l = 1, need = 200, x = xp; while (x >= need) { x -= need; l++; need = 200 + (l - 1) * 80; } return { l, x: Math.floor(x), need }; };
const RANKS = [[1, 'Yangi jangchi'], [3, 'Shogird'], [6, 'Jangchi'], [10, 'Usta'], [15, 'Katta usta'], [22, 'Unsur sohibi'], [30, 'Afsona']];
export const rankOf = (l) => RANKS.reduce((a, r) => (l >= r[0] ? r[1] : a), RANKS[0][1]);
export const GOALS = [
  ['first', 'Birinchi g‘alaba', 'Bitta jangda g‘olib bo‘ling', (s) => s.wins, 1], ['k50', 'Kuchli qo‘l', '50 ta raqibni yenging', (s) => s.kills, 50], ['k300', 'Bo‘ron', '300 ta raqibni yenging', (s) => s.kills, 300], ['m40', 'Maxluq ovchisi', '40 ta maxluqni yenging', (s) => s.mons, 40],
  ['g25', 'Tinmas', '25 ta jang o‘ynang', (s) => s.games, 25], ['d10', 'Duel ustasi', '10 ta 1v1 da yuting', (s) => s.duelWins, 10], ['b8', 'Zo‘r jang', 'Bitta jangda 8 ta raqibni yenging', (s) => s.best, 8], ['a3', 'To‘rt unsur', '3 marta Avatar bo‘ling', (s) => s.avatars, 3],
  ['big1', 'Ulkan orol egasi', '100 bot orasida g‘olib bo‘ling', (s) => s.bigWins, 1], ['w10', 'To‘lqin yenguvchi', '10-to‘lqinni yenging', (s) => s.wave, 10], ['t5', 'Jamoa yuragi', '5 ta jamoaviy jangda yuting', (s) => s.teamWins, 5],
];
/** small tasks for one day: three out of these, chosen by the date */
const DAYS = [['g', '3 ta jang o‘ynang', 3, 80], ['k', '8 ta raqibni yenging', 8, 120], ['k2', '15 ta raqibni yenging', 15, 180], ['m', '6 ta maxluqni yenging', 6, 90], ['w', '1 ta jangda g‘olib bo‘ling', 1, 150], ['r', '2 ta Ranked jang o‘ynang', 2, 100], ['a', '1 marta Avatar bo‘ling', 1, 130], ['t', '15 daqiqa jang qiling', 15, 90]];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function dayTasks() {
  const d = today(); if (!P.day || P.day.d !== d) P.day = { d, c: {}, got: [] }; const [y, m, n] = d.split('-').map(Number); let s = (y * 372 + m * 31 + n) * 7919 % 2147483647; const l = DAYS.slice(), out = [];
  while (out.length < 3) { s = s * 48271 % 2147483647; const q = l.splice(s % l.length, 1)[0]; if (out.some((o) => o.id[0] === q[0][0])) continue; out.push({ id: q[0], text: q[1], need: q[2], xp: q[3], n: Math.min(q[2], Math.floor(+P.day.c[q[0][0]] || 0)) }); } return out;
}
function dayPlay(r) { dayTasks(); const c = P.day.c; for (const [k, v] of [['g', 1], ['k', r.kills], ['m', r.mons], ['w', r.won ? 1 : 0], ['r', r.ranked === false ? 0 : 1], ['a', r.avatars || 0], ['t', r.time / 60]]) c[k] = (+c[k] || 0) + v; return dayTasks().filter((q) => q.n >= q.need && !P.day.got.includes(q.id)).map((q) => { P.day.got.push(q.id); return q; }); }
/** adds a finished match; returns the experience earned and the goals reached */
export function addMatch(r) {
  const s = P.stats; if (r.mode === 'duel') { s.duels++; if (r.won) s.duelWins++; } else { s.games++; if (r.won) s.wins++; s.best = Math.max(s.best, r.kills); if (r.mode === 'wave') s.wave = Math.max(s.wave, r.won ? r.wave : r.wave - 1); if (r.won && r.mode === 'big') s.bigWins++; if (r.won && r.mode === 'team') s.teamWins++; } s.kills += r.kills; s.mons += r.mons; s.time += Math.round(r.time); s.avatars += r.avatars || 0; if (!r.won) s.deaths++;
  const xp = r.mode === 'duel' ? (r.won ? 200 : 40) + r.kills * 5 : 40 + r.kills * 25 + r.mons * 8 + (r.mode === 'wave' ? r.wave * 18 + (r.won ? 120 : 0) : r.mode === 'team' ? (r.won ? 140 : 50) : r.won ? (r.mode === 'big' ? 400 : r.mode === 'fast' ? 130 : 250) : Math.max(0, Math.round((1 - r.place / Math.max(2, r.total)) * 100))), was = accLevel().l, days = dayPlay(r); P.xp += xp + days.reduce((a, q) => a + q.xp, 0);
  P.log.unshift({ at: Date.now(), m: r.mode, n: cleanName2(r.name), w: r.won ? 1 : 0, k: r.kills, b: r.mons, p: r.place | 0, t: r.total | 0, s: Math.round(r.time), x: xp, v: r.mode === 'wave' ? r.wave : 0 }); P.log.length = Math.min(P.log.length, LOG);
  const rank = r.ranked === false ? null : rankPlay(P, r);
  const got = GOALS.filter((g) => !P.done.includes(g[0]) && g[3](s) >= g[4]); got.forEach((g) => P.done.push(g[0])); save(); return { xp, up: accLevel().l > was ? accLevel().l : 0, got, rank, days };
}
