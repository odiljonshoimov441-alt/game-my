// Elements: Battle - maps made in the workspace: what a map is, what may stand on it, and the rules a creator can change for everyone.
import { clamp } from './engine.js';
import { cleanName, P } from './profile.js';
import { modeOf } from './modes.js';
/** what can be placed. r: rough size, used by the editor to pick things up; g: group in the palette */
export const KIND = {
  house: { n: 'Uy', r: 4, g: 'Binolar' }, villa: { n: 'Katta uy', r: 6, g: 'Binolar' }, store: { n: 'Ombor', r: 9, g: 'Binolar' }, tower: { n: 'Minora', r: 3, g: 'Binolar' }, wall: { n: 'Tosh devor', r: 3, g: 'Binolar' }, column: { n: 'Ustun', r: 1.5, g: 'Binolar' }, crate: { n: 'Quti', r: 1.2, g: 'Binolar' }, torch: { n: 'Mash‘ala', r: 1.5, g: 'Binolar' },
  oak: { n: 'Daraxt', r: 1.6, g: 'Tabiat' }, birch: { n: 'Qayin', r: 1.6, g: 'Tabiat' }, pine: { n: 'Archa', r: 1.6, g: 'Tabiat' }, rock: { n: 'Tosh', r: 2, g: 'Tabiat' }, cliff: { n: 'Katta tosh', r: 4, g: 'Tabiat' },
  heal: { n: 'Salomatlik', r: 1.2, g: 'Narsalar' }, armor: { n: 'Zirh', r: 1.2, g: 'Narsalar' }, core: { n: 'Tajriba', r: 1.2, g: 'Narsalar' },
  wolf: { n: 'Bo‘ri', r: 1.5, g: 'Maxluqlar' }, spider: { n: 'O‘rgimchak', r: 1.5, g: 'Maxluqlar' }, golem: { n: 'Golem', r: 2, g: 'Maxluqlar' }, wyvern: { n: 'Ajdar', r: 2, g: 'Maxluqlar' },
  blue: { n: 'Ko‘klar boshlanishi', r: 1.5, g: 'Boshlanish joyi' }, red: { n: 'Qizillar boshlanishi', r: 1.5, g: 'Boshlanish joyi' },
};
export const BEASTS = ['wolf', 'spider', 'golem', 'wyvern'], GOODS = ['heal', 'armor', 'core'];
export const RULE = { free: 'Erkin sayr', last: 'Oxirgi tirik', team: 'Jamoaviy jang', wave: 'Maxluqlar to‘lqini' };
export const LAND = 285, MAX_OBJ = 500, MAX_HILL = 250; // the workspace island's usable radius and the limits of one map
const num = (v, a, b, d) => (Number.isFinite(+v) ? clamp(+v, a, b) : d), r1 = (v) => Math.round(v * 10) / 10;
export const freshMap = () => ({ id: '', name: 'Yangi xarita', rule: 'free', bots: 10, lvl: 1, zone: 150, hills: [], objs: [] });
/** never trust a map that came from somewhere else: every value is checked */
export function cleanMap(d) {
  if (!d || typeof d !== 'object') return null; const on = (x, z) => Math.hypot(x, z) <= LAND;
  return { id: /^[A-Z0-9]{8}$/.test(d.id) ? d.id : '', name: cleanTitle(d.name), rule: Object.hasOwn(RULE, d.rule) ? d.rule : 'free', bots: Math.round(num(d.bots, 0, 60, 10)), lvl: Math.round(num(d.lvl, 1, 8, 1)), zone: Math.round(num(d.zone, 30, 280, 150)),
    hills: (Array.isArray(d.hills) ? d.hills : []).slice(0, MAX_HILL).map((h) => (Array.isArray(h) ? [h[0] === 1 ? 1 : 0, r1(num(h[1], -LAND, LAND, 0)), r1(num(h[2], -LAND, LAND, 0)), r1(num(h[3], 4, 80, 10)), r1(num(h[4], -30, 60, 0))] : null)).filter((h) => h && on(h[1], h[2])),
    objs: (Array.isArray(d.objs) ? d.objs : []).slice(0, MAX_OBJ).map((o) => (Array.isArray(o) && Object.hasOwn(KIND, o[0]) ? [o[0], r1(num(o[1], -LAND, LAND, 0)), r1(num(o[2], -LAND, LAND, 0)), num(o[3], 0, 3, 0) | 0] : null)).filter((o) => o && on(o[1], o[2])) };
}
export const cleanTitle = (s) => String(s ?? '').replace(/[<>&"`\\\u0000-\u001f]/g, '').trim().slice(0, 28) || 'Nomsiz xarita';
/** the game mode a map is played with */
export function mapMode(m) {
  const base = { name: m.name, world: 'work', map: m, monsters: 0, lvl: m.lvl, about: RULE[m.rule] };
  if (m.rule === 'park') return { ...modeOf('park'), map: m }; // only the built-in park has this rule
  if (m.rule === 'last') return { ...base, id: 'fast', start: m.zone, bots: m.bots, zones: [[0.6, 25, 25, 4], [0.34, 20, 20, 7], [0.14, 15, 20, 11], [0.012, 12, 25, 16]].map(([k, wait, shrink, dmg]) => ({ r: Math.max(2, m.zone * k), wait, shrink, dmg })) };
  if (m.rule === 'team') return { ...base, id: 'team', goal: 30, size: 5, limit: 420 };
  if (m.rule === 'wave') return { ...base, id: 'wave', bots: 0, waves: 10 };
  return { ...base, id: 'free', bots: m.bots };
}
// ---- drafts: kept in this browser at once and in the player's account on the server a little later (account.js)
const KEY = 'elements-battle-maps', GONE = KEY + '-gone', read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let told = () => {}; export const onDraft = (f) => { told = f; };
const every = () => { const l = read(KEY, []); return Array.isArray(l) ? l.map((q) => ({ ...cleanMap(q), key: String(q.key || ''), pub: !!q.pub, at: +q.at || 1, own: String(q.own || '') })).filter((q) => q.key) : []; }, mine = (q) => !q.own || q.own === P.code;
export const drafts = () => every().filter(mine);
/** quiet: the draft came from the server and keeps its time */
export function keepDraft(m, quiet) { const l = every().filter((q) => q.key !== m.key), n = { ...m, own: P.code, at: quiet ? m.at : Date.now() }; l.unshift(n); const my = l.filter(mine).slice(0, 60), ok = write(KEY, [...my, ...l.filter((q) => !mine(q))]); if (!quiet) told(); return ok; }
export function dropDraft(key, quiet) { write(KEY, every().filter((q) => q.key !== key)); if (quiet) return; const g = read(GONE, {}); g[P.code + key] = Date.now(); write(GONE, g); told(); }
/** what this computer has, for the server: key -> time of the last change; deleted ones too */
export function draftTimes() { const h = {}, g = read(GONE, {}); for (const k in g) if (k.startsWith(P.code)) h[k.slice(P.code.length)] = g[k]; for (const q of drafts()) h[q.key] = Math.max(h[q.key] || 0, q.at); return h; }

// ---- the numbers of the game a creator may change for all players
export const RULES = [['hp', 'Salomatlik'], ['run', 'Yugurish tezligi'], ['sprint', 'Shift bilan tezlik'], ['jumpV', 'Sakrash kuchi'], ['gravity', 'Tortishish kuchi'], ['dmgScale', 'Zarba kuchi'], ['botDmg', 'Botlar zarbasi'], ['bots', 'Katta zonada botlar soni'], ['monsters', 'Maxluqlar soni'], ['energyRegen', 'Quvvat tiklanishi'], ['abilityCd', 'E kuchini kutish (soniya)'], ['switchCd', 'Unsur almashtirishni kutish'], ['avatarKills', 'Avatar uchun g‘alabalar'], ['avatarTime', 'Avatar vaqti (soniya)'], ['zonePace', 'Zona tezligi']];
const base = {}; for (const [k] of RULES) base[k] = window.CONFIG[k].value;
export const baseRule = (k) => base[k];
export function cleanRules(o) { const r = {}; if (o && typeof o === 'object') for (const [k] of RULES) if (Number.isFinite(o[k])) { const c = window.CONFIG[k], v = clamp(o[k], c.min, c.max); if (v !== base[k]) r[k] = v; } return r; }
export function useRules(o) { const r = cleanRules(o); for (const [k] of RULES) window.CONFIG[k].value = r[k] ?? base[k]; }
