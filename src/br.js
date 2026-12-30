// Elements: Battle - rules and flow. Logic runs on a fixed step; all gameplay randomness uses rng().
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'; import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { THREE, CHEAP, params, tune, setSeed, rng, rr, clamp, lerp, angLerp, angDiff, fx, fr, createRenderer, glow, view, Particles, audio, input, installInput } from './engine.js';
import { EL, ELNAME, ELCOL, ELDEF, ELJUMP, SUPER, LEVELS, BEAST } from './elements.js';
import { createFx } from './fx.js';
import { openWorld, hasWorld, loadMap, WORLD, BIG, LAKES, H, resolve, solidAt, dyn, lootPts, SITES, ISL, ARENA, MAP_SPAN, WATER, stepAt } from './world.js';
import { loadModels, lib } from './models.js';
import { makeChar } from './chars.js';
import { NEAR, U as NU, burnGrass } from './nature.js';
import { makeBeast } from './beasts.js';
import { paintMat } from './skinmat.js';
import { renderSounds } from './sound.js';
import { initShots, shotMesh, stone, tornado, scorch, waveMesh, comet, cracks, crown, ribbon, burnt, stream, waterBall, handFx, pebble, rockM } from './shots.js';
import { LESSONS } from './tutor.js';
import { rankInfo, badge } from './rank.js';
import { P, save, addMatch, cleanName } from './profile.js';
import * as net from './net.js';
import * as ui from './ui.js';
import { MODES, modeOf } from './modes.js';
import { A, find } from './account.js';
import { cleanMap, mapMode, cleanRules, useRules, BEASTS } from './maps.js';
import { makeEditor } from './editor.js';
import { initCreator } from './creator.js';
import { menuPicture } from './look.js';
import { MOVES, EMOTES } from './chars.js';
import { TRICKS, TKEY } from './tricks.js';
import { pic } from './skillart.js';
import { Props, plank } from './props.js';
import * as PK from './park.js';
const { N } = net;
import { Sprites, Debris, KIND } from './sprites.js';
const G = THREE, STEP = 1 / 60, $ = (id) => document.getElementById(id), hex = (c) => '#' + c.toString(16).padStart(6, '0');
const V3 = () => new G.Vector3();

const canvas = $('c'), renderer = createRenderer(canvas), scene = new G.Scene(), camera = new G.PerspectiveCamera(70, 1, 0.3, 2500);
installInput(canvas);
const glowP = new Particles(scene, 5000, true), solidP = new Particles(scene, 1200, false), SP = new Sprites(scene), FX = createFx(scene, glowP, solidP, SP); let debris = null;
let world = null, isle = null, mapImg = null, ready = false;
/** changes the island; the second one is built when it is first needed */
function enterWorld(kind) { isle = openWorld(kind, scene, renderer); world = isle.world; mapImg = isle.map; }

const ICON = {
  fire: '<path d="M12 2c.8 3.8 5.2 6 5.2 11a5.2 5.2 0 0 1-10.4 0c0-2 .9-3.6 2.2-4.8.1 1.9 1 2.900 2 3.100-.6-3.200-.4-6 1-9.300z"/>',
  water: '<path d="M12 2.3c3.6 4.6 6.2 7.7 6.2 11.2a6.2 6.2 0 0 1-12.4 0c0-3.5 2.6-6.6 6.2-11.2z"/>',
  earth: '<path d="M12 2.6l7.4 4.2v8.4L12 21.4l-7.4-6.2V6.8z"/>',
  air: '<path d="M3.5 9h10.2a3 3 0 1 0-3-3M3.5 14h14.6a3 3 0 1 1-3 3M3.5 19h6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
};
ICON.poison = '<path d="M12 3a7 7 0 0 0-7 7c0 2.600 1.300 4.300 3 5.400V19h8v-3.600c1.700-1.100 3-2.800 3-5.400a7 7 0 0 0-7-7z"/>';
const icon = (el, sz = 24) => `<svg viewBox="0 0 24 24" width="${sz}" height="${sz}" style="color:${hex(ELCOL[el])};fill:${hex(ELCOL[el])}">${ICON[el]}</svg>`;
/** Z, Y, U: three more moves of every element, how long each has to rest, and what the touch buttons say */
const MOVES3 = { fire: ['Olov izi', 'Meteor', 'Olov purkash'], water: ['To‘lqinda uchish', 'Geyzer', 'Suv yig‘ish'], earth: ['Yer ostiga kirish', 'Katta tosh', 'Tosh uloqtirish'], air: ['Shamolda uchish', 'Osmon quyuni', 'Osmon zarbasi'] };
const MCD = { fire: [9, 18, 10], water: [10, 12, 8], earth: [13, 14, 6], air: [12, 20, 11] }, MTB = { fire: ['OLOV IZI', 'METEOR', 'PURKASH'], water: ['TO‘LQIN', 'GEYZER', 'SUV'], earth: ['YER OSTI', 'TOSH', 'ULOQTIR'], air: ['UCHISH', 'QUYUN', 'ZARBA+'] };
const ABIL = { fire: 'Olov maydoni', water: 'Shifo pufagi', earth: 'Tosh devor', air: 'Quyun' };
const NAMES = ['Sardor', 'Jasur', 'Kamola', 'Bekzod', 'Nodira', 'Temur', 'Aziz', 'Lola', 'Sherali', 'Dilnoza', 'Ulugbek', 'Zarina', 'Farrux', 'Malika', 'Otabek', 'Gulnora', 'Rustam', 'Madina', 'Islom', 'Shahzoda', 'Anvar', 'Sevara', 'Davron', 'Nilufar', 'Jahon', 'Umida', 'Bobur', 'Feruza', 'Kamron', 'Ozoda', 'Ibrohim', 'Xurshid', 'Mohira', 'Sarvar', 'Barno', 'Doniyor', 'Laylo', 'Asad', 'Zuhra', 'Mirzo', 'Robiya', 'Shoxrux', 'Iroda', 'Behruz', 'Komila', 'Diyor', 'Munisa', 'Sanjar', 'Dildora', 'Akmal', 'Yulduz', 'Javohir', 'Nargiza', 'Elyor', 'Azamat', 'Bahrom', 'Charos', 'Dostonbek', 'Eldor', 'Fotima', 'Gavhar', 'Hasan', 'Husan', 'Ilhom', 'Jamshid', 'Kumush', 'Lazizbek', 'Maftuna', 'Nurbek', 'Oybek', 'Parizod', 'Qodir', 'Ravshan', 'Sitora', 'Tohir', 'Ulmas', 'Vali', 'Xolida', 'Yoqub', 'Zafar', 'Abror', 'Botir', 'Dilshod', 'Erkin', 'Farida', 'Gulbahor', 'Hamid', 'Ikrom', 'Jahongir', 'Kamol', 'Muqaddas', 'Navruz', 'Odil', 'Oydin', 'Po‘lat', 'Rayhon', 'Saodat', 'Shavkat', 'To‘lqin', 'Umar', 'Vohid', 'Yusuf', 'Ziyoda', 'G‘ayrat', 'Asal'];
const zs = () => S.md.zones, zNow = () => zs()[Math.min(Z.i, zs().length - 1)], still = () => !zs(); // still: a mode whose circle never moves

function playNow() {
  if (!ready || S.scene !== 'lobby') return; const mode = N.party ? N.party.mode : S.lobbyMode || 'br'; if (mode === 'park') { if (N.party && !net.isLead()) return ui.note('Parkka guruh boshlig‘i olib kiradi', [], 3); const l = N.party ? N.party.m.map((m) => m.pid) : []; if (N.party) net.go({ mode: 'park', near: l }); return goPark(l); } const map = mode === 'map' ? S.map : null; if (mode === 'map' && !map) return ui.show('maps'); if (!N.party) { net.unqueue(); return begin({ mode, map }); }
  if (!net.isLead()) return ui.note('O‘yinni guruh boshlig‘i boshlaydi', [], 3);
  if (mode === 'duel' && N.party.m.length !== 2) return ui.note('1v1 uchun guruhda aynan ikki kishi bo‘lishi kerak', [], 4);
  const busy = N.party.m.find((m) => m.pid !== P.code && (!net.online(m.pid) || N.links.get(m.pid).st === 'match')); if (busy) return ui.note(`${busy.nick} hali tayyor emas`, [], 3);
  const o = { mode, map, ffa: !!N.party.pub, rules: A.rules, seed: 1 + (Math.random() * 2e9 | 0), bots: modeOf(mode).bots ?? (+params.get('bots') || tune.bots), players: N.party.m.map((m) => (m.pid === P.code ? net.me() : m)).map((m) => ({ pid: m.pid, nick: m.nick, el: m.el })), hostPid: P.code, ranked: net.ranked() }; net.go(o); begin({ ...o, host: true });
}
// ------------------------------------------------------------------ state ----------------------------
const S = { md: MODES[0], scene: 'loading', t: 0, matchT: 0, alive: 0, kills: 0, place: 0, over: false, overT: 0, won: false, shake: 0, ads: false, hitT: 0, bannerT: 0, toastT: 0, vig: 0, bigMap: false, sprintOn: false, pick: 'fire' };
const Z = { x: 0, z: 0, r: 620, sx: 0, sz: 0, sr: 620, tx: 0, tz: 0, tr: 380, i: 0, t: 0, state: 'wait' };
const C = { yaw: 0, pitch: -0.12, dist: 4.2, shoulder: 0.85 };
let units = [], mons = [], targets = [], me = null, projs = [], hazards = [], walls = [], pillars = [], loot = [], uid = 0;
const events = [];
const ev = (type, d) => { events.push({ t: +S.t.toFixed(2), type, ...d }); if (events.length > 400) events.shift(); };

let rx = 0; // above zero while a message from a friend's computer is being applied
let sendG = () => {}; // sends a game message to the party; does nothing when playing alone
// ------------------------------------------------------------------ units ------------------------------
function groundAt(x, z) {
  let g = Math.max(H(x, z), stepAt(x, z));
  for (const p of pillars) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) g = Math.max(g, p.base + p.h);
  return g;
}
const SWIM = 1.28; // deeper than this and you swim
/** what a body stands on: the ground, or the water line once it is too deep to wade */
const floorAt = (x, z) => Math.max(groundAt(x, z), WATER - SWIM);
const depthAt = (u) => (groundAt(u.x, u.z) < WATER ? WATER - groundAt(u.x, u.z) : 0);
/** whose ears: yours, or the teammate's you are watching */
const ears = () => (!me.alive && !(S.specT > 0) && S.spec && S.spec.alive ? S.spec : me);
const hear = (x, z, y) => { if (!me) return {}; const q = ears(), dx = x - q.x, dz = z - q.z, dy = (y ?? Math.min(q.y, Math.max(groundAt(x, z), WATER) + 3)) - q.y, h = Math.hypot(dx, dz), sy = Math.sin(C.yaw), cy = Math.cos(C.yaw); return { dist: Math.hypot(h, dy), pan: h > 1 ? (-cy * dx + sy * dz) / h * 0.8 : 0, back: h > 2 ? Math.max(0, -(sy * dx + cy * dz) / h) : 0 }; };
const snd = (name, x, z, vol = 0.6, rate = 1, far = 0) => audio.play(name, { ...hear(x, z), vol, rate, far });
/** one step each time a foot of the drawn body lands; bodies that are not drawn step by the metre. True when it sounded. */
function footstep(u, v, dt) {
  const c = u.ch, seen = performance.now() - (c.kt || -999) < 120 && !u.swim && !u.crouch, run = v > 5, landed = seen && c.foot !== u.foot; u.step += v * dt; u.foot = c.foot;
  if (!(landed ? u.step > 0.5 : u.step > (seen ? 4 : u.swim ? 2.5 : run ? 2.35 : 1.35))) return false;
  u.step = 0; const own = u === ears(), pal = me.team && u.team === me.team, vol = (own ? 0.3 : pal ? 0.36 : 0.62) * (u.crouch ? 0.3 : run ? 1 : 0.6);
  snd(u.swim ? 'swim' : depthAt(u) > 0.12 ? 'stepWater' : stepAt(u.x, u.z) > -99 || SITES.some((q) => Math.hypot(q.x - u.x, q.z - u.z) < q.r * 0.4) ? 'stepStone' : 'step', u.x, u.z, vol, run ? 1 : 0.92, u.crouch ? 12 : run ? 0 : 26); return true;
}
// levels: experience from monsters and fighters makes a fighter tougher and opens new powers
const LV = { max: 8, need: (l) => 45 + 35 * l, hp: (u) => tune.hp + 12 * (u.lvl - 1), dmg: (u) => 1 + 0.06 * (u.lvl - 1) + (u.lvl >= 7 ? 0.12 : 0), cd: (u) => (u.lvl >= 5 ? 0.6 : 1), cost: (u) => (u.lvl >= 6 ? 0.7 : 1) };
function gainXp(u, n) {
  if (!u || u.isMon || !u.alive) return; u.xp += n;
  while (u.lvl < LV.max && u.xp >= LV.need(u.lvl)) { u.xp -= LV.need(u.lvl); u.lvl++; u.hp = Math.min(LV.hp(u), u.hp + 35); if (u.isPlayer) { banner(`${u.lvl}-DARAJA`, LEVELS[u.lvl], 2.6); audio.play('level', { vol: 0.55 }); FX.pillar(u.x, u.z, 0xffe08a, 9, 1.2, 0.9, u.y); FX.colorBurst(0xffe08a, u.x, u.y + 1, u.z, 50, 4, 1.1, 0.25, -1); ev('level', { l: u.lvl }); } }
  if (u.lvl >= LV.max) u.xp = 0;
}
/** the Avatar opens after more than ten defeated enemies (monsters count too), then again after six more */
const score = (u) => u.kills + u.mkills, avPct = (u) => u.isPlayer && P.creator ? 100 : clamp((score(u) - u.avFrom) / (u.avNeed - u.avFrom) * 100, 0, 100);
function newUnit(name, el, isPlayer, human = isPlayer) {
  const ch = makeChar(el, isPlayer || human ? 0 : uid + 1); scene.add(ch.root);
  return { id: ++uid, name, el, isPlayer, human, remote: false, pid: null, team: 0, q: [], ch, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, vx: 0, vy: 0, vz: 0, yaw: 0, face: 0, hp: tune.hp, armor: 0, alive: true, kills: 0, energy: 100, idle: 1, fireCd: 0, abCd: 3, state: 'ground', onGround: true, jumps: 0, glide: 0, gliding: false, jetCd: 0, pillarCd: 0, burn: 0, burnBy: null, wet: 0, heal: 0, crouch: false, deadT: 0, lastHitBy: null, fallTop: 0, comet: null, avatar: 0, avRun: false, avFrom: 0, avNeed: tune.avatarKills + 1, own: el, els: [el], stolen: null, lvl: 1, xp: 0, mkills: 0, sw: 0, swTo: null, swCd: 0, supCd: 0, tk: null, tkCd: [0, 0, 0], ecd: [0, 0, 0], ecm: [1, 1, 1], xa: null, ea: null, hold: null, big: null, swim: false, slow: 0, step: 0, hurtT: 9, ai: { think: 0, tx: 0, tz: 0, foe: null, strafe: 1, stuck: 0, px: 0, pz: 0, seeT: 0, lootI: -1 } };
}
function cometFor(u) { const g = comet(u.el, u.isPlayer); scene.add(g); return g; }

// ------------------------------------------------------------------ match setup ----------------------
function clearMatch() {
  PK.closePark(); S.parkAt = null;
  mons.forEach((m) => { scene.remove(m.b.root); m.b.dispose(); }); mons = [];
  units.forEach((u) => { earthClear(u); xEnd(u); scene.remove(u.ch.root); u.ch.dispose(); if (u.comet) scene.remove(u.comet); }); units = []; me = null;
  projs.forEach((p) => scene.remove(p.mesh)); projs = [];
  hazards.forEach((h) => scene.remove(h.mesh)); hazards = []; skies = []; while (scars.length) dropScar(0);
  walls.forEach((w) => scene.remove(w.mesh)); walls = []; dyn.length = 0;
  pillars.forEach((p) => scene.remove(p.mesh)); pillars = []; mendThings();
  loot.forEach((l) => scene.remove(l.mesh)); loot = [];
  FX.clear(); glowP.clear(); solidP.clear(); SP.clear(); if (debris) debris.clear(); $('feed').innerHTML = ''; $('kcard').classList.remove('show'); S.row = 0; S.rowT = -99; S.spec = null; S.vic1 = S.vic2 = false; S.va = undefined; S.out = S.out0 = null; S.near = null; $('hud').classList.remove('fin', 'watch'); $('vict').classList.remove('show'); $('nums').innerHTML = '';
}
const LOOTK = { heal: { c: 0x7dff9a, label: '+45 salomatlik' }, armor: { c: 0xffffff, label: '+50 zirh' }, core: { c: 0xd6b0ff, label: '+30 tajriba va to‘liq quvvat' } };
let propMat = null;
function propMesh(kind) { // the real object, lying where it was dropped
  const m = new G.Group(); lib[kind].scene.traverse((o) => { if (o.isMesh) { const far = /lod1/.test(o.name), g = new G.Mesh(o.geometry, propMat); g.castShadow = g.receiveShadow = !CHEAP; g.userData.far = far; g.visible = !far; m.add(g); } }); return m;
}
function placeLoot(x, z, kind, extra = {}) {
  const m = propMesh(kind), y = Math.max(groundAt(x, z), WATER - 0.12), e = 0.5; m.position.set(x, y, z);
  const n = new G.Vector3(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize(), q = new G.Quaternion().setFromUnitVectors(new G.Vector3(0, 1, 0), n), yaw = new G.Quaternion().setFromAxisAngle(new G.Vector3(0, 1, 0), (x * 7.3 + z * 3.1) % 6.28); m.quaternion.copy(q).multiply(yaw);
  if (kind === 'armor') { m.quaternion.multiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(1, 0, 0), -1.42)); m.position.y += 0.14; } if (kind === 'heal') { m.quaternion.multiply(new G.Quaternion().setFromAxisAngle(new G.Vector3(1, 0, 0), -0.12)); m.position.y -= 0.02; }
  scene.add(m); const l = { x, z, y, kind, mesh: m, taken: false, ...extra }; l.id = 'l' + lootId++; loot.push(l); return l;
}
let lootId = 0;
function spawnLoot() { lootPts.forEach((p, i) => placeLoot(p.x, p.z, p.k ? p.k : i % 7 === 0 ? 'core' : i % 2 ? 'armor' : 'heal')); }
function landSpot() {
  if (S.md.id === 'fast') { for (let k = 0; k < 40; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * Z.r * 0.85, x = Z.x + Math.cos(a) * d, z = Z.z + Math.sin(a) * d; if (H(x, z) > 2) return [x, z]; } return [Z.x, Z.z]; }
  if (rng() < 0.5) { const s = SITES[(rng() * SITES.length) | 0], a = rng() * 6.28, d = rng() * s.r * 0.9; return [s.x + Math.cos(a) * d, s.z + Math.sin(a) * d]; }
  for (let k = 0; k < 20; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * ISL * 0.75, x = Math.cos(a) * d, z = Math.sin(a) * d; if (H(x, z) > 2.5) return [x, z]; }
  return [0, 0];
}
/** o: { mode: 'br' | 'duel', skip, seed, bots, host, players: [{ pid, nick, el }] }. Every computer in a party builds the same match from the same seed. */
function startMatch(o = {}) {
  S.md = o.map ? mapMode(o.map) : modeOf(o.mode === 'map' ? 'br' : o.mode); const md = S.md, field = md.id === 'team' || md.id === 'wave' || md.id === 'free' || md.id === 'tut' || md.id === 'park', park = md.id === 'park';
  const players = o.players || [{ pid: P.code, nick: P.nick, el: S.pick }], skip = !!o.skip, duel = o.mode === 'duel';
  setSeed(o.seed || +params.get('seed') || (params.has('manual') ? 7 : (Date.now() & 0x7fffffff)));
  clearMatch(); uid = 0; lootId = 0; world.setWeather(params.get('weather') || 'clear', true); if (md.map || (!duel && !field)) spawnLoot();
  Object.assign(S, { ranked: o.ranked ?? net.ranked(), mode: md.id, ffa: !!o.ffa, hard: !!(o.ffa || o.hard), net: players.length > 1 || !!o.park, host: o.host !== false, matchT: 0, kills: 0, place: 0, over: false, won: false, overT: 0, shake: 0, vig: 0, freeze: 0, spec: null, specT: 0, saved: false, vic: false, seed: o.seed || 1, mark: null, hostPid: o.hostPid || P.code });
  Z.x = Z.z = Z.sx = Z.sz = 0; Z.r = Z.sr = md.start || 620; Z.i = 0; Z.t = 0; Z.state = 'wait';
  if (md.id === 'fast' && !md.map) { const q = SITES[1 + (rng() * (SITES.length - 1) | 0)]; Z.x = Z.sx = q.x * 0.9; Z.z = Z.sz = q.z * 0.9; } if (field && md.map) Object.assign(Z, { tx: 0, tz: 0, r: md.map.zone, sr: md.map.zone, tr: md.map.zone }); else if (field) setField(md.id === 'team' ? 88 : 95); else if (!duel) nextZoneTarget();
  players.forEach((p, i) => {
    if (park) uid = 99 + (p.s || 0); const mine = p.pid === P.code, u = newUnit(p.nick || 'Siz', p.el, mine, true); u.pid = p.pid; u.remote = !mine; u.team = park ? 0 : field ? (o.ffa && md.id === 'team' ? 1 + i % 2 : 1) : !duel && !o.ffa && players.length > 1 ? 1 : 0; u.slot = i; units.push(u); if (mine) me = u;
    u.state = duel || field ? 'ground' : 'drop'; u.x = -40 + (i % 2) * 6 * (i > 1 ? -1 : 1); u.z = 150 + (i > 1 ? 6 : 0); u.y = md.world === 'big' ? 620 : 430; u.yaw = u.face = Math.PI; if (md.id === 'fast') { u.x += Z.x + 40; u.z += Z.z - 150; u.y = 260; } if (o.ffa) u.x += (i >> 1) * 9 * (i & 1 ? 1 : -1); if (!duel && !field) u.comet = cometFor(u);
  });
  C.yaw = Math.PI; C.pitch = -0.45;
  if (duel) {
    if (players.length < 2) { const b = newUnit(NAMES[(rng() * NAMES.length) | 0] + ' (bot)', EL[(rng() * 4) | 0], false); b.slot = 1; b.state = 'ground'; units.push(b); }
    Object.assign(DU, { n: 0, wins: units.map(() => 0), phase: '', t: 0 }); setScene('play'); duelRound(1, DU.wins); ev('start', { mode: 'duel' }); return;
  }
  if (md.id === 'tut') return startTut(); if (park) return startPark(o); if (field) return startField();
  const n = (o.bots ?? md.bots ?? (+params.get('bots') || tune.bots)) - (players.length - 1), names = NAMES.slice();
  for (let i = 0; i < n; i++) {
    const nm = names.splice((rng() * names.length) | 0, 1)[0] || 'Bot ' + i, u = newUnit(nm, EL[i % 4], false); u.remote = S.net && !S.host;
    const [tx, tz] = landSpot(); u.ai.tx = tx; u.ai.tz = tz; u.state = 'drop'; u.x = tx + rr(-90, 90); u.z = tz + rr(-90, 90); u.y = rr(330, 520); u.armor = rng() < 0.3 ? 30 : 0; u.comet = cometFor(u); units.push(u); if (md.id === 'fast') u.y = rr(200, 300);
  }
  if (md.lvl || S.hard) units.forEach((u) => { u.lvl = (md.lvl || 1) + hardUp(u); u.hp = LV.hp(u); if (hardUp(u)) u.armor = 45; });
  if (skip) { units.forEach((u) => { const [x, z] = u.human ? [30 + (u.slot || 0) * 2, 45] : [u.ai.tx, u.ai.tz]; u.x = x; u.z = z; u.y = floorAt(x, z); land(u, true); }); C.yaw = Math.PI; C.pitch = -0.1; }
  if (S.host) { spawnMonsters(); mapBeasts(); } S.alive = units.length; setScene('play'); banner(me.state === 'drop' ? 'UNSUR KOMETASI' : 'JANG BOSHLANDI', me.state === 'drop' ? "WASD — yo'nalish · Shift — sho'ng'ish · M — xarita" : '', 3.5); ev('start', { mode: md.id });
}
// ------------------------------------------------------------------ team battle and monster waves: one open field, a circle that stays, and falling is not the end ----
const F = { sc: [0, 0], n: 0, phase: '', t: 0, left: 0 };
/** an open, dry and fairly flat place */
function setField(r) {
  let best = [0, 60], bs = -1e9; for (let k = 0; k < 160; k++) { const a = rng() * 6.28, d = 60 + rng() * ISL * 0.45, x = Math.cos(a) * d, z = Math.sin(a) * d; let lo = 1e9, hi = -1e9, w = 0; for (let i = 0; i < 24; i++) { const b = i * 2.4, q = r * 0.9 * Math.sqrt(i / 24), px = x + Math.cos(b) * q, pz = z + Math.sin(b) * q, h = H(px, pz); lo = Math.min(lo, h); hi = Math.max(hi, h); if (solidAt(px, h + 1, pz)) w++; } const v = -(hi - lo) - w * 3 - (lo < 1.5 ? 60 : 0); if (v > bs) { bs = v; best = [x, z]; } }
  Object.assign(Z, { x: best[0], z: best[1], sx: best[0], sz: best[1], tx: best[0], tz: best[1], r, sr: r, tr: r });
}
/** monsters a creator put on the map; only the host has them, the others hear about them */
function mapBeasts() { if (S.md.map && S.mode !== 'wave') for (const [k, x, z] of S.md.map.objs) if (BEASTS.includes(k)) addMonster(k, x, z); }
function fieldSpot(u, near = 0) {
  if (S.mode === 'park') { if (!u.human) return [rr(-0.8, 0.8) * PK.HALF, rr(-0.8, 0.8) * PK.HALF]; return [rr(-6, 6), PK.HALF + 14 + rr(0, 5)]; }
  if (S.md.map) { const c = S.mode === 'team' && u.team === 2 ? 'red' : 'blue', p = u.human || S.mode === 'team' ? S.md.map.objs.filter((o) => o[0] === c) : []; if (p.length) { const q = p[(rng() * p.length) | 0]; for (let k = 0; k < 12; k++) { const x = q[1] + rr(-3, 3), z = q[2] + rr(-3, 3); if (!solidAt(x, H(x, z) + 0.6, z)) return [x, z]; } return [q[1], q[2]]; } }
  if (S.mode === 'free' && !u.human) { for (let k = 0; k < 40; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * Z.r * 0.85, x = Z.x + Math.cos(a) * d, z = Z.z + Math.sin(a) * d, h = H(x, z); if (h > 0.5 && !solidAt(x, h + 0.6, z)) return [x, z]; } }
  const a0 = S.mode === 'team' ? (u.team === 1 ? 0 : Math.PI) : 0; for (let k = 0; k < 40; k++) { const a = S.mode === 'team' ? a0 + rr(-0.6, 0.6) : rng() * 6.28, d = S.mode === 'team' ? rr(0.6, 0.85) * Z.r : near + rng() * 9, x = Z.x + Math.cos(a) * d, z = Z.z + Math.sin(a) * d, h = H(x, z); if (h > 0.5 && !solidAt(x, h + 0.6, z)) return [x, z]; } return [Z.x, Z.z]; }
/** puts a fighter on the field, new or fallen */
function rise(u, x, z) {
  const y = floorAt(x, z), back = !u.alive; Object.assign(u, { x, z, ox: x, oz: z, y, oy: y, vx: 0, vy: 0, vz: 0, state: 'ground', alive: true, deadT: 0, armor: 25, energy: 100, burn: 0, poison: 0, wet: 0, slow: 0, heal: 0, avatar: 0, sw: 0, q: [], crouch: false, onGround: true, jumps: 0, landedAt: S.matchT - 8, lastHitBy: null, nt: null, fallTop: y, safe: S.matchT + 2, nok: 0, nokN: 0, lift: 0, liftOf: null, kx: 0, kz: 0, heavy: 0 });
  u.hp = LV.hp(u); u.face = u.yaw = Math.atan2(Z.x - x, Z.z - z); u.ch.root.rotation.y = u.face; u.ch.mv = null; u.ch.setEl(u.el); u.ai.foe = null; u.ai.tx = Z.x; u.ai.tz = Z.z; if (back) { S.alive++; FX.pillar(x, z, ELCOL[u.el], 12, 1.2, 0.8, y); FX.ring(x, z, 0.5, 4, ELCOL[u.el], 0.6, y + 0.2); }
  if (u.isPlayer) { C.yaw = u.face; C.pitch = -0.08; S.spec = null; S.specT = 0; }
}
const hardUp = (u) => (S.hard && !u.human ? 2 : 0); // in online matches the computer fighters start two levels higher
function startField() {
  const md = S.md; Object.assign(F, { sc: [0, 0], n: 0, phase: 'rest', t: 0, left: 0 }); if (md.id === 'team') { const names = NAMES.slice(); for (const team of [1, 2]) while (units.filter((u) => u.team === team).length < md.size) { const u = newUnit(names.splice((rng() * names.length) | 0, 1)[0], EL[(rng() * 4) | 0], false); u.team = team; u.remote = S.net && !S.host; units.push(u); } }
  if (md.id === 'free') { const names = NAMES.slice(); for (let i = 0; i < md.bots; i++) { const u = newUnit(names.splice((rng() * names.length) | 0, 1)[0], EL[i % 4], false); u.remote = S.net && !S.host; units.push(u); } }
  for (const u of units) { u.lvl = md.lvl + hardUp(u); const [x, z] = fieldSpot(u, 3); rise(u, x, z); } S.alive = units.length;
  if (S.host) mapBeasts(); if (md.id === 'team' && !(md.map && loot.length)) for (let i = 0; i < 9; i++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * Z.r * 0.7; placeLoot(Z.x + Math.cos(a) * d, Z.z + Math.sin(a) * d, ['heal', 'armor', 'core'][i % 3]); }
  setScene('play'); banner(md.name.toUpperCase(), md.id === 'team' ? `Siz ${me.team === 2 ? 'QIZILLAR' : 'KO‘KLAR'} jamoasidasiz. ${md.goal} ochkogacha` : md.id === 'free' ? 'Erkin sayr. Yiqilsangiz 4 soniyada qaytasiz' : 'Birinchi to‘lqin 8 soniyadan keyin', 3.5); ev('start', { mode: md.id });
}
const mine = (u) => !u.remote; // this computer decides about the fighter
// ------------------------------------------------------------------ the park: always open, people come and go; blows count only on the square (park.js) ----
/* The server says who is in the park. The first of them is the host: it moves the bots and keeps the list of those who signed up for a duel.
   K.q: ids of those who signed up, K.d: the duel now { n, a, b }, K.t: when it began on this computer */
const K = { q: [], d: null, n: 0, t: 0, wait: 0, say: 0, out: 0, draw: 0, want: null };
const inDuel = (u) => !!K.d && !!u && (u.id === K.d.a || u.id === K.d.b);
/** may by hurt t? Both stand on the square, and those who fight one against one touch only each other */
const parkOk = (t, by) => PK.inside(t) && (!by || by === t || ((rx > 0 || PK.inside(by)) && inDuel(t) === inDuel(by)));
function goPark(near = []) {
  if (!ready || S.scene !== 'lobby') return; ui.show(''); if (net.park(near)) return ui.note('Parkka kiryapsiz…', [], 3);
  ui.note('Server bilan aloqa yo‘q. Park hozircha faqat botlar bilan ochildi', [], 6); begin({ mode: 'park', map: PK.MAP });
}
/** news from the server: who is in the park now */
function parkNews(d) {
  K.want = d; if (!ready) return; const slot = d.m.find((q) => q.pid === P.code).s; if (S.scene !== 'lobby' && S.mode === 'park' && S.parkAt === d.id && me && me.id === 100 + slot) return parkPeople(d);
  if (S.scene !== 'lobby') { if (S.mode !== 'park') return; } let h = 7; for (const c of d.id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  begin({ mode: 'park', map: PK.MAP, park: d.id, seed: h || 1, players: d.m, host: d.lead === P.code, hostPid: d.lead, ranked: false });
}
function parkPeople(d) {
  for (const p of d.m) if (!units.some((u) => u.pid === p.pid)) { uid = 99 + p.s; const u = newUnit(p.nick, p.el, false, true); uid = 1000 + (S.frame || 0); u.pid = p.pid; u.remote = true; u.slot = p.s; u.lvl = S.md.lvl; u.alive = false; units.push(u); rise(u, 0, PK.HALF + 16); parkLine(`${p.nick} parkka kirdi`); }
  for (const u of units.slice()) if (u.human && u !== me && !d.m.some((p) => p.pid === u.pid)) { parkLine(`${u.name} parkdan chiqdi`); earthClear(u); xEnd(u); u.alive = false; u.gone = true; scene.remove(u.ch.root); u.ch.dispose(); units.splice(units.indexOf(u), 1); }
  S.alive = units.length; if (S.hostPid !== d.lead) { S.hostPid = d.lead; S.host = d.lead === P.code; if (S.host) K.n += 1; for (const q of units) if (!q.human) { q.remote = !S.host; if (S.host) { q.ai.tx = q.x; q.ai.tz = q.z; q.fallTop = q.y; } else q.nt = null; } }
}
function parkLine(t) { const e = ui.el('div', 'pkl', t); e.dataset.die = S.t + 5; $('feed').append(e); }
function startPark(o) {
  Object.assign(K, { q: [], d: null, n: 0, t: 0, wait: 0, say: 0, out: 0, draw: 0, sq: false }); S.parkAt = o.park || ''; uid = 0; PK.BOTS.forEach(([n, el]) => { const u = newUnit(n, el, false); u.remote = S.net && !S.host; units.push(u); }); uid = 1000; PK.openPark(scene);
  for (const u of units) { u.lvl = S.md.lvl; const [x, z] = fieldSpot(u); rise(u, x, z); } S.alive = units.length; setScene('play'); banner('PARK', 'Jang faqat o‘rtadagi to‘rtburchak maydonda. Tashqarisi tinch', 4.5); parkBoards(); ev('start', { mode: 'park' }); if (o.park && K.want && K.want.id === o.park) parkPeople(K.want);
}
/** puts the two on the square, face to face; for three seconds they only look at each other */
function duelUp() {
  K.t = S.matchT; K.out = 0; const { a, b } = K.d; [a, b].forEach((i, k) => { const u = byId(i); if (!u || !mine(u)) return; earthClear(u); xEnd(u); u.tk = null; const x = k ? 15 : -15; rise(u, x, 0); u.safe = S.matchT + 3; u.face = u.yaw = k ? -Math.PI / 2 : Math.PI / 2; if (u.isPlayer) C.yaw = u.face; else u.ai.foe = byId(k ? a : b); sendG('rs', { i, x, z: 0 }); });
  const [A1, B1] = [byId(a), byId(b)]; if (A1 && B1) banner(`${A1.name} — ${B1.name}`, inDuel(me) ? 'Raqibingizga 3 soniyadan keyin zarba yetadi. Maydondan chiqsangiz, yutqazasiz' : '1 ga 1 jang boshlandi', 3.2); audio.play('level', { vol: 0.4 }); K.draw = 0;
}
const parkSend = (r) => { sendG('ps', { q: K.q, d: K.d, n: K.n, r: r || 0, w: units.map((u) => [u.id, u.kills]) }); K.say = 2; };
/** r: [winner, loser], or [0, 0] when nobody won */
function duelOver(r) { K.d = null; K.draw = 0; const w = byId(r[0]), l = byId(r[1]); banner(w ? `${w.name} YUTDI` : 'DURANG', w && l ? `${l.name} ustidan g‘alaba` : '', 3); if (w === me) audio.sfx('win'); }
const duelEnd = (w, l) => { const r = [w ? w.id : 0, l ? l.id : 0]; duelOver(r); K.wait = 0; parkSend(r); };
function parkSign(id, on) { const u = byId(id); if (!u || !u.human || inDuel(u)) return; K.q = K.q.filter((i) => i !== id); if (on) K.q.push(id); K.wait = 0; K.draw = 0; parkSend(); }
function parkJoin() { if (S.mode !== 'park' || S.scene !== 'play') return; if (inDuel(me)) return toast('Siz hozir jangdasiz', '#ffd24a'); const on = !K.q.includes(me.id); toast(on ? '1 ga 1 jangga yozildingiz' : 'Ro‘yxatdan chiqdingiz', '#ffd24a'); if (!S.net || S.host) parkSign(me.id, on); else sendG('pq', { i: me.id, on: on ? 1 : 0 }); }
function parkTick(dt) {
  PK.tickPark(S.t); const boss = !S.net || S.host; S.alive = units.length;
  for (const u of units) { if (!mine(u) || !u.alive) continue; const sq = PK.inside(u); if (!sq) { u.burn = u.poison = u.slow = 0; if (u.hurtT > 4) u.hp = Math.min(LV.hp(u), u.hp + 14 * dt); } if (inDuel(u)) { u.offT = sq ? 0 : (u.offT || 0) + dt; if (u.isPlayer && !sq && u.offT < 0.1) toast('Maydonga qayting, aks holda yutqazasiz!', '#ff9a8a'); if (u.offT > 3) { u.offT = 0; kill(u, byId(u.id === K.d.a ? K.d.b : K.d.a)); } } }
  { const sq = me.alive && PK.inside(me); if (sq !== K.sq) { K.sq = sq; if (!inDuel(me) && S.matchT > 1) toast(sq ? 'Jang maydoni: bu yerda zarba yetadi' : 'Tinch hudud: bu yerda hech kim zarar bermaydi', sq ? '#ff9a8a' : '#7dff9a'); } }
  if (boss) {
    const live = K.q.filter((i) => byId(i)); if (live.length !== K.q.length) { K.q = live; K.draw = 0; }
    if (K.d) { const a = byId(K.d.a), b = byId(K.d.b), t = S.matchT - K.t; if (!a || !b) duelEnd(a || b, null); else if (t > 1.5 && (!a.alive || !b.alive)) duelEnd(a.alive ? a : b.alive ? b : null, a.alive ? b : a); else if (t > 120) duelEnd(null, null); }
    else { K.wait += dt; const up = K.q.filter((i) => byId(i).alive); if (K.wait > 4 && (up.length > 1 || (up.length && K.wait > 12))) { const a = up[0], bot = units.find((u) => !u.human && u.alive), b = up[1] || (bot && bot.id); if (b) { K.q = K.q.filter((i) => i !== a && i !== b); K.d = { n: ++K.n, a, b }; duelUp(); parkSend(); } } }
    if (S.net && (K.say -= dt) < 0) parkSend();
  }
  if ((K.draw -= dt) < 0) { K.draw = 1; parkBoards(); }
}
/** what the host says about the list, the duel and the wins */
function parkHeard(d) {
  K.q = (Array.isArray(d.q) ? d.q : []).slice(0, 12).filter(Number.isInteger); K.n = d.n | 0; for (const [i, w] of (Array.isArray(d.w) ? d.w : []).slice(0, 20)) { const u = byId(i); if (u && u !== me) u.kills = Math.max(u.kills, w | 0); }
  if (Array.isArray(d.r) && K.d) duelOver(d.r.map(n0)); const q = d.d; if (!q) K.d = null; else if (!K.d || K.d.n !== q.n) { K.d = { n: q.n | 0, a: q.a | 0, b: q.b | 0 }; duelUp(); } K.draw = 0;
}
const parkBest = () => (N.pk && N.pk.top && N.pk.top.length ? N.pk.top : units.filter((u) => u.kills > 0).sort((a, b) => b.kills - a.kills).slice(0, 10).map((u) => [u.name, u.kills, u === me]));
function parkBoards() {
  const all = !!(N.pk && N.pk.top && N.pk.top.length), best = parkBest(), q = K.q.map(byId).filter(Boolean).map((u) => [u.name, u === me]), d = K.d && byId(K.d.a) && byId(K.d.b), now = d ? `Hozir jangda: ${byId(K.d.a).name} — ${byId(K.d.b).name}` : isTouch ? 'Yozilish uchun chapdagi tugmani bosing' : 'Yozilish uchun I tugmasini bosing', key = JSON.stringify([all, best, q, now, me.kills, N.srv, K.q.includes(me.id)]);
  if (key === K.key && $('park').children.length) return; K.key = key; PK.drawBoards(best, all ? `Hamma vaqt bo‘yicha. Sizda: ${N.pk.my || 0} ta g‘alaba` : 'Hozirgi parkdagi g‘alabalar', q, now);
  const b = $('park'), s = K.q.includes(me.id), go = ui.el('button', s ? 'on' : '', s ? 'Ro‘yxatdan chiqish' : '1 ga 1 jangga yozilish'); b.textContent = ''; go.type = 'button'; if (!isTouch) go.append(ui.el('kbd', '', 'I')); go.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); parkJoin(); }); b.append(go);
  if (S.net && !N.srv) b.append(ui.el('small', 'bad', 'Aloqa uzildi, qayta ulanyapmiz…')); b.append(ui.el('small', '', d ? now : q.length ? `Navbatda: ${q.map((x) => x[0]).join(', ')}` : 'Navbat bo‘sh. Yozilsangiz, raqib topiladi')); b.append(ui.el('h4', '', all ? 'Eng ko‘p yutganlar' : 'Shu parkda yutganlar')); if (!best.length) b.append(ui.el('small', '', 'Hali hech kim yutmadi')); best.slice(0, 5).forEach(([n, w, m], i) => { const r = ui.el('div', m ? 'me' : ''); r.append(ui.el('i', '', i + 1), ui.el('span', '', n), ui.el('b', '', w)); b.append(r); });
}
function fieldTick(dt) {
  const md = S.md, boss = !S.net || S.host; if (md.id === 'park') parkTick(dt);
  if (md.id === 'team' || md.id === 'free' || md.id === 'park') {
    for (const u of units) if (!u.alive && mine(u) && !u.gone && u.deadT > 4) { const [x, z] = fieldSpot(u); rise(u, x, z); sendG('rs', { i: u.id, x: r2(x), z: r2(z) }); }
    if (md.id === 'team' && boss && (F.sc[0] >= md.goal || F.sc[1] >= md.goal || S.matchT > md.limit)) { const w = F.sc[0] > F.sc[1] ? 1 : F.sc[1] > F.sc[0] ? 2 : 0; sendG('en', { w, v: F.sc }); fieldEnd(w); }
    return;
  }
  F.t += dt; if (F.phase === 'rest') for (const u of units) if (!u.alive && mine(u) && !u.gone && u.deadT > 1.5) { const [x, z] = fieldSpot(u, 3); rise(u, x, z); sendG('rs', { i: u.id, x: r2(x), z: r2(z) }); }
  if (!boss) return; if (F.phase === 'rest' && F.t > 8) return waveOut();
  if (F.phase === 'fight') { const live = mons.filter((m) => m.alive); if (live.length !== F.left) { F.left = live.length; sendWave(); }
    if (!live.length && F.t > 1) { if (F.n >= md.waves) { sendG('en', { w: 1, v: [F.n, 0] }); return fieldEnd(1); } Object.assign(F, { phase: 'rest', t: 0 }); const l = [], np = units.length; for (let i = 0; i < 2 + np; i++) { const a = i * 2.4 + F.n, d = 4 + i * 1.5; l.push([r2(Z.x + Math.cos(a) * d), r2(Z.z + Math.sin(a) * d), i < np ? 'heal' : i === np ? 'armor' : F.n % 3 ? 'core' : 'crate', EL[(rng() * 4) | 0]]); } sendWave(l); restLoot(l); restSay(); }
    else if (F.t > 45 && (F.stir = (F.stir || 0) - dt) < 0) { F.stir = 8; for (const m of live) { const u = units.find((q) => q.alive); if (u && !units.some((q) => q.alive && Math.hypot(q.x - m.x, q.z - m.z) < 26)) { const [x, z] = ringSpot(26); m.x = m.ox = x; m.z = m.oz = z; m.y = H(x, z) + (m.d.fly || 0); } } } } // whoever got lost behind a rock comes closer
}
const sendWave = (l) => sendG('wv', { n: F.n, f: F.left, ph: F.phase, l: l || 0 });
const restSay = () => { banner(`${F.n}-TO‘LQIN YENGILDI`, 'Narsalarni yig‘ing, keyingisi 8 soniyadan keyin', 3); audio.play('level', { vol: 0.5 }); }, waveSay = () => { banner(`${F.n}-TO‘LQIN`, F.n % 5 ? '' : 'Ulkan golem keldi!', 2.4); audio.play('roar', { vol: 0.45, rate: 0.8 }); };
function restLoot(l) { l.forEach(([x, z, k, el], i) => { if (k !== 'crate' && !LOOTK[k]) return; placeLoot(n0(x), n0(z), k, k === 'crate' ? { el: EL.includes(el) ? el : 'fire', who: 'To‘lqin' } : {}).id = `w${F.n}_${i}`; }); }
function ringSpot(r0) { for (let k = 0; k < 30; k++) { const a = rng() * 6.28, d = r0 + rng() * 14, x = Z.x + Math.cos(a) * d, z = Z.z + Math.sin(a) * d, h = H(x, z); if (h > 0.5 && !solidAt(x, h + 0.8, z)) return [x, z]; } return [Z.x + 30, Z.z]; }
function waveOut() {
  F.n++; F.phase = 'fight'; F.t = 0; const n = F.n, np = units.filter((u) => u.human && !u.gone).length, k = Math.min(24, Math.round((2 + n * 1.5) * (0.75 + 0.25 * np))), kinds = n < 2 ? ['wolf'] : n < 3 ? ['wolf', 'spider'] : n < 4 ? ['wolf', 'spider', 'golem'] : ['wolf', 'spider', 'wolf', 'golem', 'wyvern'];
  for (let i = 0; i < k; i++) { const [x, z] = ringSpot(52), m = addMonster(kinds[i % kinds.length], x, z); m.hunt = true; m.hx = Z.x; m.hz = Z.z; m.hp = m.d.hp * (0.7 + 0.09 * n) * (0.8 + 0.2 * np); }
  if (n % 5 === 0) { const [x, z] = ringSpot(50), m = addMonster('golem', x, z); m.hunt = true; m.hx = Z.x; m.hz = Z.z; giant(m); m.hp = m.d.hp * 4 * (0.6 + 0.4 * np) * (n / 5); }
  F.left = mons.filter((m) => m.alive).length; waveSay(); sendWave();
}
function giant(m) { m.big = true; const q = m.d, up = (a) => (a ? { ...a, range: a.range * 1.6, dmg: a.dmg * 1.5 } : a); m.d = { ...q, name: 'Ulkan golem', r: q.r * 1.8, tall: q.tall * 1.8, speed: q.speed * 0.95, xp: q.xp * 4, melee: up(q.melee) }; m.name = 'Ulkan golem'; m.b.root.scale.setScalar(1.8); }
function fieldEnd(w) { if (S.over) return; S.won = w === me.team; S.draw = w === 0; S.place = S.won ? 1 : 2; S.over = true; S.overT = 0; audio.sfx(S.won ? 'win' : 'lose'); if (S.won) FX.pillar(me.x, me.z, 0xffe08a, 40, 3, 2, me.y); }
const fieldText = () => { if (S.mode === 'park') { const a = K.d && byId(K.d.a), b = K.d && byId(K.d.b); return a && b ? `${a.name}  1 GA 1  ${b.name}` : `PARK     ${units.filter((u) => u.human).length} o‘yinchi`; } if (S.mode === 'free') return S.md.name; const left = Math.max(0, S.md.limit - S.matchT); return S.mode === 'team' ? `KO‘KLAR ${F.sc[0]}  :  ${F.sc[1]} QIZILLAR     ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` : F.phase === 'rest' ? `${F.n + 1}/${S.md.waves}-to‘lqin ${Math.max(0, Math.ceil(8 - F.t))} soniyadan keyin` : `${F.n}/${S.md.waves}-to‘lqin     ${F.left} ta maxluq qoldi`; };
// ------------------------------------------------------------------ the training arena: one lesson after another (tutor.js) ----
const T = { i: 0, n: 0, t: 0, x: 0, z: 0, wait: 0, foes: [], base: 0, was: null }, inArena = () => S.mode === 'duel' || S.mode === 'tut', lesson = () => LESSONS[T.i];
const arenaSpot = (min, max) => { for (let k = 0; k < 40; k++) { const a = rng() * 6.28, d = rr(min, max), x = ARENA.x + Math.cos(a) * d, z = ARENA.z + Math.sin(a) * d; if (!solidAt(x, floorAt(x, z) + 0.6, z)) return [x, z]; } return [ARENA.x, ARENA.z]; };
function startTut() {
  Object.assign(Z, { x: ARENA.x, z: ARENA.z, sx: ARENA.x, sz: ARENA.z, tx: ARENA.x, tz: ARENA.z, r: 34, sr: 34, tr: 34 }); me.team = 1; me.lvl = 3; me.els = [...EL]; rise(me, ARENA.x, ARENA.z + 19);
  for (let i = 0; i < 3; i++) { const u = newUnit(['Shogird', 'Mashqchi', 'Raqib'][i], EL[i], false); u.team = 2; u.weak = true; u.alive = false; u.ch.root.visible = false; units.push(u); } T.foes = units.filter((u) => u.weak);
  S.alive = 1; setScene('play'); T.i = -1; tutNext(); ev('start', { mode: 'tut' });
}
function tutNext() {
  T.i++; const q = lesson(); if (!q) return tutDone(); Object.assign(T, { n: 0, t: 0, wait: 0, was: null }); me.mkills = me.mkills || 0; if (T.i) { audio.play('level', { vol: 0.4 }); FX.ring(me.x, me.z, 0.5, 4, 0xffd24a, 0.6, me.y + 0.2); }
  if (q.el && me.avatar <= 0) { if (me.el !== q.el) FX.burst(q.el, me.x, me.y + 1, me.z, 60, 6); me.el = q.el; me.sw = 0; me.ch.setEl(q.el); markEl(q.el); } me.abCd = me.supCd = me.swCd = 0; me.tkCd.fill(0); me.energy = 100;
  if (q.id === 'go') { T.x = ARENA.x; T.z = ARENA.z + 4; } const dummy = !!q.el, d = T.foes[0]; for (const f of T.foes) if (!(dummy && f === d && f.alive && f.ai.dummy)) tutAway(f);
  if (dummy && !(d.alive && d.ai.dummy)) { tutFoe(d, ARENA.x, ARENA.z - 4); d.ai.dummy = true; }
  if (q.id === 'loot') { me.hp = 60; me.armor = 0; ['heal', 'armor', 'core'].forEach((k, i) => { const a = i * 2.1 + 0.5; placeLoot(ARENA.x + Math.cos(a) * 9, ARENA.z + Math.sin(a) * 9, k).tut = true; }); }
  if (q.kinds) q.kinds.forEach((k) => { const [x, z] = arenaSpot(12, 18), m = addMonster(k, x, z); m.hp *= 0.55; m.weak = true; m.foe = me; m.wake = 12; });
  T.base = me.mkills; if (q.id === 'kill') { T.base = me.kills; me.avFrom = score(me); me.avNeed = me.avFrom + 10; me.avSaid = false; } if (q.id === 'av') T.base = me.kills; tutDraw();
}
const tutAway = (f) => { if (f.alive) S.alive--; f.alive = false; f.deadT = 9; f.ai.dummy = false; f.ch.root.visible = false; f.y = f.oy = -50; f.x = f.ox = ARENA.x + 60; };
function tutFoe(f, x, z) { if (!f.alive) S.alive++; f.alive = true; f.el = f.own = EL[(rng() * 4) | 0]; f.ch.root.visible = true; rise(f, x, z); f.hp = 45; f.armor = 0; f.lvl = 1; f.safe = 0; f.fireCd = 2; f.landedAt = S.matchT - 8.5; f.ai.dummy = false; f.tk = null; FX.ring(x, z, 0.5, 3, ELCOL[f.el], 0.5, f.y + 0.2); }
/** a lesson is done when its deed is seen, never by waiting */
function tutTick(dt) {
  const q = lesson(); if (!q) return; T.t += dt; if (T.wait > 0) { if ((T.wait -= dt) <= 0) tutNext(); return; } const n0 = T.n, w = T.was || { ab: me.abCd, sup: me.supCd, tk: me.tk, el: me.el, vy: me.vy, hits: S.hits || 0, got: 0 };
  if (!me.alive) { if (me.deadT > 1.5) { const [x, z] = arenaSpot(14, 20); rise(me, x, z); me.lvl = Math.max(3, me.lvl); if (S.over) S.over = false; } return; }
  if (q.id !== 'kill' && me.avatar <= 0 && q.id !== 'R') { me.avFrom = score(me); me.avNeed = me.avFrom + 10; } const d = T.foes[0]; if (d.ai.dummy) { d.hp = 100; d.burn = 0; d.face = Math.atan2(me.x - d.x, me.z - d.z); if (Math.hypot(d.x - ARENA.x, d.z - ARENA.z) > 14) { d.x = ARENA.x; d.z = ARENA.z - 4; } }
  const did = me.tk && me.tk !== w.tk ? me.tk.s : -1;
  if (q.id === 'go') { S.mark = { x: T.x, y: ARENA.h + 0.3, z: T.z, who: 'Shu yerga', till: S.t + 0.5 }; if ((T.beam = (T.beam || 0) - dt) < 0) { T.beam = 0.8; FX.pillar(T.x, T.z, 0xffd24a, 14, 1.1, 0.7, ARENA.h + 0.3); FX.ring(T.x, T.z, 0.4, 2.6, 0xffd24a, 0.8, ARENA.h + 0.5); } if (Math.hypot(me.x - T.x, me.z - T.z) < 2.4) T.n = 1; }
  else if (q.id === 'jump') { if (me.vy - w.vy > 3) T.n++; } else if (q.id === 'hit' || q.id === 'aim') { const h = (S.hits || 0) - w.hits; if (h > 0 && (q.id === 'hit' || me.grip || S.matchT < (me.gripAt || 0) + 1.5)) T.n += h; }
  else if (q.id === 'E') { if (me.abCd > w.ab + 1) T.n = 1; } else if (q.id === 'Q') { if (me.supCd > w.sup + 1) T.n = 1; } else if ('FHN'.includes(q.id)) { if (did === 'FHN'.indexOf(q.id)) T.n = 1; }
  else if (q.id === 'swap') { if (me.el !== w.el) T.n = 1; } else if (q.id === 'loot') T.n = loot.filter((l) => l.tut && l.taken).length; else if (q.id === 'mon') T.n = me.mkills - T.base;
  else if (q.id === 'R') { if (me.avatar > 0) T.n = 1; } else if (q.id === 'kill' || q.id === 'av') {
    T.n = me.kills - T.base; if (q.id === 'av' && me.avatar <= 0) T.n = q.need; const left = (q.need || 1) - T.n; let up = T.foes.filter((f) => f.alive).length; for (const f of T.foes) if (!f.alive && f.deadT > 2 && up < Math.min(left, 3)) { up++; const [x, z] = arenaSpot(10, 21); tutFoe(f, x, z); }
  }
  T.was = { ab: me.abCd, sup: me.supCd, tk: me.tk, el: me.el, vy: me.vy, hits: S.hits || 0 }; if (T.n !== n0) tutDraw(); if (T.n >= (q.need || 1)) { T.wait = q.id === 'av' ? 1.5 : 0.9; $('tut').classList.add('ok'); }
}
function tutDraw() { const q = lesson(), p = $('tut'), n = q.need || 0; p.classList.remove('ok'); $('tutn').textContent = `${T.i + 1}/${LESSONS.length}`; $('tuth').textContent = q.t; $('tutd').innerHTML = isTouch && q.m ? q.m : q.d; $('tuts').textContent = q.say || ''; $('tutc').textContent = n ? `${Math.min(T.n, n)}/${n}` : ''; $('tutp').style.width = (T.i + (n ? Math.min(1, T.n / n) : 0)) / LESSONS.length * 100 + '%'; }
function tutDone() { const first = !P.tut; if (first) { P.tut = true; P.xp += 150; save(); } toLobby(); audio.sfx('win'); ui.show('tutdone'); if (first) ui.note('+150 tajriba', [], 5); }
function tutorial() { if (!ready || S.scene !== 'lobby') return; if (N.party) return ui.note('O‘quv arenasiga yakka kiriladi. Avval guruhdan chiqing', [], 5); net.unqueue(); ui.show(''); begin({ mode: 'tut' }); }

// ------------------------------------------------------------------ duel: one against one, first to forty points; after every point both start again ----
const DU = { n: 0, wins: [], phase: '', t: 0, need: +params.get('need') || 40 };
function duelRound(n, wins) {
  DU.n = n; DU.wins = wins.slice(); DU.phase = 'count'; DU.t = 0; S.freeze = n > 1 ? 1 : 3.2; S.alive = units.length; S.over = false;
  projs.forEach((p) => scene.remove(p.mesh)); projs = []; hazards.forEach((h) => scene.remove(h.mesh)); hazards = []; skies = []; units.forEach(xEnd); walls.forEach((w) => scene.remove(w.mesh)); walls = []; dyn.length = 0; pillars.forEach((p) => scene.remove(p.mesh)); pillars = []; loot.forEach((l) => scene.remove(l.mesh)); loot = [];
  units.forEach((u, i) => {
    const a = Math.PI * i + (n % 2 ? 0 : Math.PI), x = ARENA.x + Math.cos(a) * 19, z = ARENA.z + Math.sin(a) * 19;
    Object.assign(u, { x, z, ox: x, oz: z, y: floorAt(x, z), oy: floorAt(x, z), vx: 0, vy: 0, vz: 0, lvl: 5 + hardUp(u), xp: 0, alive: true, deadT: 0, armor: 50, energy: 100, burn: 0, poison: 0, wet: 0, slow: 0, heal: 0, fireCd: 0, abCd: 0, supCd: 0, tk: null, tkCd: [0, 0, 0], avatar: 0, sw: 0, q: [], crouch: false, onGround: true, jumps: 0, landedAt: -99, lastHitBy: null, nt: null, tele: S.t });
    u.fallTop = u.y; u.hp = LV.hp(u); u.face = u.yaw = Math.atan2(ARENA.x - x, ARENA.z - z); u.ch.root.rotation.y = u.face; u.ch.mv = null; u.ai.foe = null; if (u.isPlayer) { C.yaw = u.face; C.pitch = -0.08; }
  });
  Object.assign(Z, { x: ARENA.x, z: ARENA.z, tx: ARENA.x, tz: ARENA.z, r: 34, tr: 5, sr: 34, i: 0, t: 0, state: 'wait' }); placeLoot(ARENA.x, ARENA.z, 'heal');
  if (n < 2) banner('1 GA 1', `${DU.need} ochkogacha`, 2); markEl(me.el);
}
const duelScore = () => units.map((u, i) => `${u.name} ${DU.wins[i]}`).join('   :   ');
function duelTick(dt) {
  DU.t += dt;
  if (DU.phase === 'count') { const was = Math.ceil(S.freeze - 0.2); S.freeze -= dt; const now = Math.ceil(S.freeze - 0.2); if (DU.n < 2 && now !== was && now > 0 && now < 4) { banner(String(now), duelScore(), 1); audio.sfx('ui'); } if (S.freeze <= 0) { S.freeze = 0; DU.phase = 'fight'; DU.t = 0; banner('JANG!', '', 0.7); audio.play('shift', { vol: 0.6 }); } }
  else if (DU.phase === 'fight') { if (DU.t > 45) { if (Z.state !== 'shrink') { Z.state = 'shrink'; banner('MAYDON TORAYMOQDA', 'O‘rtaga boring', 2); } Z.r = lerp(34, 5, Math.min(1, (DU.t - 45) / 45)); } }
  else if (DU.phase === 'end' && DU.t > 1.7 && (!S.net || S.host)) { // the host counts the points, so both players see the same score
    const live = units.findIndex((u) => u.alive), w = DU.wins.slice(); if (live >= 0) w[live]++; const fin = w.some((q) => q >= DU.need); sendG('rn', { n: DU.n + 1, w, f: fin ? 1 : 0 }); duelNext(DU.n + 1, w, fin);
  }
}
function duelNext(n, w, fin) { if (!fin) return duelRound(n, w); DU.wins = w; DU.phase = 'over'; const mine = units.indexOf(me); S.won = w[mine] >= DU.need; S.place = S.won ? 1 : 2; S.over = true; S.overT = S.won ? 0 : 1.4; audio.sfx(S.won ? 'win' : 'lose'); }
function land(u, quiet) {
  u.state = 'ground'; u.landedAt = S.matchT; u.vx = u.vy = u.vz = 0; u.y = floorAt(u.x, u.z); u.onGround = true; u.fallTop = u.y;
  if (u.comet) { scene.remove(u.comet); u.comet = null; }
  resolve(u, 0.5, u.y);
  if (quiet) return;
  const c = ELCOL[u.el]; FX.ring(u.x, u.z, 1, 9, c, 0.7, u.y + 0.2); FX.burst(u.el, u.x, u.y + 0.5, u.z, u.isPlayer ? 120 : 40, 13); FX.pillar(u.x, u.z, c, 14, 0.8, 1.6, u.y); snd(u.el + 'Hit', u.x, u.z, 0.8); snd('earthHit', u.x, u.z, 0.5);
  if (u.isPlayer) { S.shake = 1; toast('Qo\'ndingiz! Narsalarni yig\'ing va omon qoling', '#fff'); }
  for (const o of units) if (o !== u && o.alive && o.state === 'ground' && Math.hypot(o.x - u.x, o.z - u.z) < 6 && Math.abs(o.y - u.y) < 4) damageUnit(o, 22, u, u.el);
  ev('land', { n: u.name });
}

// ------------------------------------------------------------------ damage -----------------------------
/** burning and poison: the one who suffers counts it */
function dot(t, dmg, by, el) { rx++; damageUnit(t, dmg, by, el); rx--; }
// ---- weight: a blow gives a fighter speed of its own (kx, kz), apart from walking; it slides off on the ground, carries far in the air and hurts against a wall
const MASS = { fire: 1, water: 0.95, air: 0.85, earth: 1.35 };
function shove(t, x, z) {
  if (t.isMon) { t.vx += x; t.vz += z; return; } const k = 0.8 / ((MASS[t.el] || 1) * (t.avatar > 0 ? 1.35 : 1)); t.kx = (t.kx || 0) + x * k; t.kz = (t.kz || 0) + z * k; const v = Math.hypot(t.kx, t.kz); if (v > 19) { t.kx *= 19 / v; t.kz *= 19 / v; }
}
/** after a step: how much of the flight is left, and whether a wall stopped it */
function weigh(u, dt, px, pz) {
  const v = Math.hypot(u.kx, u.kz); if (v > 6.5) {
    const nx = u.kx / v, nz = u.kz / v, went = ((u.x - px) * nx + (u.z - pz) * nz) / dt, want = v + u.vx * nx + u.vz * nz;
    if (went < want - v * 0.6 && S.matchT - (u.slamT || -9) > 0.6) { u.slamT = S.matchT; u.kx *= -0.22; u.kz *= -0.22; u.ch.flash = 1; const y = u.y + 1; if (nearCam(u.x, u.z, 60)) { for (let i = 0; i < 9; i++) SP.emit(KIND.dust, u.x + nx * 0.4, y + fr(-0.6, 0.6), u.z + nz * 0.4, fr(-2, 2) - nx * 2, fr(0, 2), fr(-2, 2) - nz * 2, 0xb5a78c, fr(0.4, 0.8), 0.16, 0.7, 0, 2.4); debris.throw(u.x + nx * 0.3, y, u.z + nz * 0.3, 4, 2.5, 0.07, -nx * 2, -nz * 2); } snd('body', u.x, u.z, 1, 0.7); if (u.isPlayer) S.shake = Math.max(S.shake, 0.45); if (S.mode !== 'tut') dot(u, Math.min(14, v * 0.8), u.lastHitBy && u.lastHitBy.alive ? u.lastHitBy : null, u.hitEl || 'earth'); return; }
  }
  const f = Math.exp(-(u.swim ? 6 : u.onGround ? 4.2 : 1.5) * dt); u.kx *= f; u.kz *= f; if (v < 0.15) u.kx = u.kz = 0;
}
// ---- crates that break and barrels that roll
let props = null, planks = null;
function mendThings() {
  if (planks) planks.clear(); const c = world && world.crates; if (c) c.mend(); if (!props) return;
  const l = []; if (c) c.list.forEach((q, i) => { for (let k = 0; k < (i % 3 === 0 ? 2 : i % 3); k++) { const a = i * 2.4 + k * 1.1, x = q.x + Math.cos(a) * 1.5, z = q.z + Math.sin(a) * 1.5; if (!solidAt(x, H(x, z) + 0.4, z) && H(x, z) > WATER) l.push({ x, z }); } }); props.set(l);
}
function splinters(x, y, z, n, dx = 0, dz = 0) { if (!nearCam(x, z, 80)) return; planks.throw(x, y, z, n, 5, 0.26, dx, dz); for (let i = 0; i < 6; i++) SP.emit(KIND.dust, x + fr(-0.4, 0.4), y, z + fr(-0.4, 0.4), fr(-1.5, 1.5), fr(0.4, 1.8), fr(-1.5, 1.5), 0xa58a63, fr(0.4, 0.8), 0.2, 0.8, 0, 2); snd('body', x, z, 0.9, 1.5); snd('earthHit', x, z, 0.4, 1.7); }
function breakCrate(i, tell) { const c = world.crates && world.crates.smash(i); if (!c) return; splinters(c.x, c.y + c.s * 0.5, c.z, 13); if (tell) sendG('cb', { n: i }); }
/** a blow at a point moves and breaks the things around it; own = this computer decides, and tells the others which crates broke */
function blowThings(x, y, z, r, power, hurt, own, dx, dz) {
  props.blast(x, y, z, r, power, hurt, dx, dz); if (!own || !hurt || !world.crates) return;
  world.crates.list.forEach((c, i) => { if (c.gone) return; const d = Math.hypot(c.x - x, c.y + c.s * 0.5 - y, c.z - z) - c.s * 0.6; if (d > r * 0.8) return; c.hp -= hurt * (1 - 0.6 * Math.max(0, d) / r); if (c.hp <= 0) breakCrate(i, true); });
}
/** side effects of a hit (fire, wet, slow, push). They travel to the computer that moves the victim */
function affect(t, by, e) {
  if (by && by.remote && !rx) return; if (by && by !== t && by.team && by.team === t.team) return; if (!t.alive && !t.isMon && (e.kx || e.kz)) return S.mode === 'park' && !parkOk(t, by) ? undefined : shove(t, (e.kx || 0) * 1.3, (e.kz || 0) * 1.3); if (S.mode === 'park' && !t.isMon && !parkOk(t, by)) return; if (t.remote) { const o = { i: t.id, by: by ? by.id : 0 }; for (const k in e) if (e[k]) o[k] = r2(e[k]); sendG('e', o); return; }
  if (by && by !== t && t.ea) return;
  if (e.burn) { t.burn = e.burn; t.burnBy = by; } if (e.wet) t.wet = Math.max(t.wet, e.wet); if (e.slow) t.slow = e.slow; if (e.poison) { t.poison = e.poison; t.poisonBy = by; } if (e.kx || e.kz) shove(t, e.kx || 0, e.kz || 0); if (e.up && !t.isMon) { t.vy = e.up; t.onGround = false; }
}
/** a creator's powers in a match */
const AD = { god: false, fly: false, fast: false, power: false, forever: false }, god = () => params.get('god') === '1' || (P.creator && AD.god);
function damageUnit(t, dmg, by, el, head, raw) {
  if (S.mode === 'park' && !parkOk(t, by)) return;
  if (!t.alive || t.state === 'drop' || S.won || S.freeze > 0 || t.safe > S.matchT) return;
  if (by && by !== t && under(t)) return; if (by && by.isMon && t.isMon) return; if (by && by.remote && !rx) return; if (by && by !== t && by.team && by.team === t.team) return;
  if (!raw && by && !by.human && !by.isMon && by !== t) dmg *= t.isMon ? 0.8 : tune.botDmg * (S.hard && t.human ? 1.35 : 1);
  if (!raw && by && !by.human && !by.isMon && !t.human && !t.isMon) dmg *= S.mode === 'team' ? 1.6 : Z.r < 150 ? 1 : 0.35; // bots wear each other down slowly, so fifty last a while
  if (by && !raw) dmg *= tune.dmgScale * (by.avatar > 0 ? 1.6 : 1) * (by.isMon ? (t.isPlayer ? 1 : 0.6) : LV.dmg(by)) * (head ? 1.5 : 1);
  if (by && by.weak && t.isPlayer) dmg *= 0.35; if (t.isPlayer && god()) dmg = 0;
  t.hurtT = 0; if (by && by !== t && dmg > 2) { const b = t.isMon ? t.b : t.ch; b.flash = 1; }
  if (t.remote) { if (by && by.isPlayer) hitMark(t, dmg, head, el); if (by) sendG('d', { i: t.id, by: by.id, g: r2(dmg), el, h: head ? 1 : 0 }); return; }
  if (t.sw > 0 && by && by !== t && dmg > 0.5) cancelSwitch(t);
  if (t.isMon) { t.hp -= dmg; if (by && by !== t) { t.foe = by; t.wake = 12; } if (by && by.isPlayer) hitMark(t, dmg, head, el); if (t.hp <= 0) killMon(t, by); return; }
  if (riding(t) && by) dmg *= 0.3; /* the stone takes most of it */ let rest = t.nok ? dmg * 0.6 : dmg; if (t.armor > 0 && !t.nok) { const a = Math.min(t.armor, dmg * 0.65); t.armor -= a; rest -= a; }
  t.hp -= rest; if (by && by !== t) { t.lastHitBy = by; t.hitEl = el; t.hitHead = !!head; }
  if (by && by !== t && !t.human) t.ai.foe = by;
  if (by && by.isPlayer && by !== t && !raw) hitMark(t, dmg, head, el);
  if (t.isPlayer && dmg > 0) { S.vig = Math.min(1, S.vig + dmg / 40); S.shake = Math.max(S.shake, Math.min(0.5, dmg / 60)); if (by) showDir(by.x, by.z); if (dmg > 4) { audio.play('body', { vol: 0.7 }); audio.play('hurt', { vol: 0.32 }); } }
  if (t.hp <= 0) kill(t, by || t.lastHitBy);
}
function hitMark(t, dmg, head, el) { S.hits = (S.hits || 0) + 1; if (dmg >= 1 || S.hitT <= 0) { S.hitT = 0.16; if (dmg >= 1) { { const h = hear(t.x, t.z); audio.play(head ? 'head' : 'body', { ...h, dist: Math.min(h.dist, 12), vol: head ? 0.8 : 0.6 }); } /* your own hit is always confirmed */ dmgNum(t.x, t.y + (t.isMon ? t.d.tall * 0.8 : 2.1), t.z, Math.round(dmg), head); } } ev('hit', { el, dmg: Math.round(dmg) }); }
// ---- knocked down: with a teammate still standing a fighter does not go out at once, but crawls and can be lifted
const NOK_T = () => (S.mode === 'team' ? 20 : 40), full = (u) => (u.nok ? 100 : LV.hp(u)), standing = (t) => units.some((q) => q !== t && q.alive && !q.nok && !q.gone && q.team === t.team);
const canNok = (t) => !!t.team && !t.isMon && !t.nok && !t.gone && !S.over && t.state === 'ground' && !['duel', 'tut', 'free'].includes(S.mode) && standing(t);
function down(t, by) {
  if (!t.alive || t.nok) return; Object.assign(t, { nok: 1, nokN: (t.nokN || 0) + 1, nokAt: S.matchT, nokBy: by && by !== t ? by : null, hp: 100, tk: null, sw: 0, q: [], heal: 0, burn: 0, poison: 0, crouch: false, lift: 0, rv: 0, rvT: -9, gliding: false }); if (t.avatar > 0) { t.avatar = 0; t.ch.setEl(t.el); }
  feed(t.nokBy, t, true); FX.colorBurst(ELCOL[t.el], t.x, t.y + 0.8, t.z, 22, 4, 0.7, 0.3, 4); snd('body', t.x, t.z, 0.9, 0.7); ev('knock', { who: t.name, by: by ? by.name : '' });
  if (t.isPlayer) { audio.sfx('lose'); S.vig = 1; banner('YIQILDINGIZ', 'Sherigingiz sizni turg‘izishi mumkin. Pana joyga emaklang', 3); } else if (me.team && t.team === me.team) { audio.play('hurt', { vol: 0.6 }); toast(`${t.name} yiqildi! Yoniga borib, F ni bosib turing`, '#ff9a8a'); }
}
function liftUp(u) { if (!u.nok) return; Object.assign(u, { nok: 0, rv: 0, hp: 35, safe: S.matchT + 1.5, nokAt: S.matchT }); FX.ring(u.x, u.z, 0.4, 3, 0x7dff9a, 0.7, u.y + 0.2); FX.pillar(u.x, u.z, 0x7dff9a, 6, 0.8, 0.7, u.y); snd('level', u.x, u.z, 0.6); if (u.isPlayer) toast('Oyoqqa turdingiz!', '#7dff9a'); else if (me.team && u.team === me.team) toast(`${u.name} oyoqqa turdi`, '#7dff9a'); ev('lift', { who: u.name }); }
const nokMate = (u, r) => { let b = null, bd = r; for (const o of units) if (o !== u && o.nok && o.alive && u.team && o.team === u.team) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < bd && (r > 5 || Math.abs(o.y - u.y) < 2.5)) { bd = d; b = o; } } return b; };
/** u kneels by t and lifts them; true while it goes on */
function lifting(u, t, dt, want) {
  if (!want || !t || (u.liftOf && u.liftOf !== t)) { if (u.lift > 0) { u.lift = 0; u.crouch = false; } u.liftOf = null; return false; }
  u.liftOf = t; u.lift = (u.lift || 0) + dt / 4.5; u.crouch = true; u.face = angLerp(u.face, Math.atan2(t.x - u.x, t.z - u.z), 1 - Math.exp(-10 * dt)); t.rv = u.lift; t.rvT = S.matchT; if (fx() < 0.3) glowP.emit(t.x + fr(-0.5, 0.5), t.y + 0.2, t.z + fr(-0.5, 0.5), 0, 1.4, 0, 0x7dff9a, 0.7, 0.16, 0.03, 0, 0);
  if (t.remote && ((u.liftS = (u.liftS || 0) - dt) < 0 || u.lift >= 1)) { u.liftS = 0.2; sendG('rv', { i: t.id, by: u.id, p: r2(u.lift) }); }
  if (u.lift >= 1) { u.lift = 0; u.liftOf = null; u.crouch = false; if (!t.remote) { liftUp(t); sendG('up', { i: t.id }); } } return true;
}
/** life of the knocked one runs out slowly, faster every time; nobody left standing means the end */
function nokTick(u, dt) { if (!standing(u)) return kill(u, u.nokBy); if (S.matchT - u.rvT < 0.4) return; u.rv = 0; if (!(u.isPlayer && god())) u.hp -= 100 / NOK_T() * (1 + 0.4 * (u.nokN - 1)) * dt; if (u.hp <= 0) kill(u, u.nokBy); }
/** a bot leaves what it does for a fallen friend, if nobody stands closer */
function botHelp(u, dt) {
  const t = nokMate(u, 34), ai = u.ai; if (!t) { lifting(u, null, dt, false); return false; } const d = Math.hypot(t.x - u.x, t.z - u.z), f = ai.foe;
  if (f && f.alive && Math.hypot(f.x - u.x, f.z - u.z) < (t.human ? 5 : 8) && !(u.lift > 0.3) || units.some((q) => q !== u && !q.nok && q.alive && q.team === u.team && !q.isPlayer && (q.liftOf === t || Math.hypot(q.x - t.x, q.z - t.z) < d - 0.5))) { lifting(u, null, dt, false); return false; }
  if (d < 1.7) { ai.stuck = 0; lifting(u, t, dt, true); moveUnit(u, dt, 0, 0, 0, false); return true; } lifting(u, null, dt, false); const wx = (t.x - u.x) / d, wz = (t.z - u.z) / d; u.face = angLerp(u.face, Math.atan2(wx, wz), 1 - Math.exp(-9 * dt)); if (u.onGround && Math.hypot(u.vx, u.vz) < 1 && rng() < 0.04) jump(u); moveUnit(u, dt, wx, wz, tune.run, false); return true;
}
function kill(t, by) { if (!t.alive) return; if (canNok(t)) { sendG('nk', { i: t.id, by: by && by !== t ? by.id : 0 }); return down(t, by); } if (t.nok && t.nokBy) by = t.nokBy; sendG('k', { i: t.id, by: by && by !== t ? by.id : 0, el: t.hitEl, h: t.hitHead ? 1 : 0 }); fall(t, by); }
/** a fighter is out: runs on every computer of the party */
function fall(t, by) { t.tk = null; t.nok = 0; S.out = t;
  t.alive = false; t.hp = 0; t.deadT = 0; const place = S.alive; S.alive--; const duel = S.mode === 'duel';
  if (by && by !== t) { by.kills++; if (by.isPlayer) { S.kills++; audio.play('level', { vol: 0.2, rate: 1.5 }); } if (!by.isMon && !by.remote && !duel) { if (S.mode !== 'park') { steal(by, t.own, t.name); gainXp(by, 40); } checkAvatar(by); } }
  if (S.mode === 'park') { K.draw = 0; if (t === me && by && by !== me && by.human) net.parkLost(by.pid); } feed(by && by !== t ? by : null, t); t.falls = (t.falls || 0) + 1; if (S.mode === 'team' && !t.gone && !S.over && (!S.net || S.host)) { F.sc[t.team === 1 ? 1 : 0]++; sendG('sc', { v: F.sc }); }
  FX.colorBurst(ELCOL[t.el], t.x, t.y + 1, t.z, 40, 7, 1, 0.4, 4); FX.burst(t.el, t.x, t.y + 1, t.z, 30, 6); if (!duel && S.mode !== 'park') { const c = placeLoot(t.x + 0.9, t.z + 0.5, 'crate', { el: t.own, who: t.name }); c.id = 'c' + t.id + '_' + t.falls; }
  ev('kill', { who: t.name, by: by ? by.name : 'zona' });
  if (duel) { if (DU.phase === 'fight') { DU.phase = 'end'; DU.t = 0; const w = units.find((u) => u.alive); banner(w === me ? 'OCHKO SIZNIKI!' : w ? 'OCHKO RAQIBNIKI' : 'DURANG', '', 1.5); } return; }
  const mates = me.team ? units.filter((u) => u !== me && u.team === me.team && u.alive) : [];
  if (S.mode === 'tut') { if (t.isPlayer) toast('Hechqisi yo‘q, yana urinib ko‘ring', '#ffd24a'); return; }
  if (t.isPlayer && still()) { audio.sfx('lose'); S.specT = 2.4; toast(S.mode === 'team' || S.mode === 'free' || S.mode === 'park' ? '4 soniyadan keyin qaytasiz' : mates.length ? 'Keyingi to‘lqinda qaytasiz' : 'Yiqildingiz', '#ffd24a'); } else if (t.isPlayer) { audio.sfx('lose'); if (mates.length) { S.specT = 2.4; toast('Do‘stingiz hali tirik! Uni kuzatyapsiz', '#ffd24a'); } }
  if (S.over || S.mode === 'team' || S.mode === 'free' || S.mode === 'park') return; if (S.mode === 'wave') { if (!units.some((u) => u.alive)) fieldEnd(2); return; }
  if (!me.alive && !mates.length) { S.place = place; S.over = true; S.overT = 0; }
  else if (!units.some((u) => u.alive && u !== me && !(me.team && u.team === me.team))) { S.place = 1; S.won = true; S.over = true; S.overT = 0; audio.sfx('win'); const v = viewed(); FX.pillar(v.x, v.z, 0xffe08a, 40, 3, 2, v.y); }
}
/** whom the camera follows: you, or a living friend after you fall */
const watchable = () => (me.team ? units.filter((u) => u !== me && u.team === me.team && u.alive && !u.gone) : []);
function viewed() { if (me.alive || S.specT > 0) return me; if (!S.spec || !S.spec.alive) S.spec = watchable().sort((a, b) => (b.human ? 1 : 0) - (a.human ? 1 : 0) || (a.nok || 0) - (b.nok || 0))[0] || null; return S.spec || me; }
/** a defeated fighter's element: you may carry just one besides your own */
function steal(u, el, from, force) {
  if (el === u.own || u.els.includes(el) || (u.stolen && !force)) return false;
  if (u.stolen) { u.els = [u.own]; if (u.el === u.stolen) { u.el = u.own; if (u.avatar <= 0) u.ch.setEl(u.own); } }
  u.stolen = el; u.els.push(el);
  if (u.isPlayer) { toast(`${ELNAME[el]} unsuri sizniki! Tugma: ${EL.indexOf(el) + 1}`, hex(ELCOL[el])); audio.play('shift', { vol: 0.4, rate: 1.3 }); FX.burst(el, u.x, u.y + 1, u.z, 40, 4); markEl(u.el); ev('steal', { el }); }
  return true;
}
const AVCOL = [0xa8481c, 0x2a6f96, 0x8a6a2c, 0x6f9a8e]; // the avatar is circled by four thin threads, one for each element
function checkAvatar(u) { if (u.avatar <= 0 && score(u) >= u.avNeed && !u.avSaid) { u.avSaid = true; if (u.isPlayer) { banner('AVATAR OCHILDI', 'R tugmasini bosing', 3); audio.sfx('roar'); } } }
function takeLoot(u, l) {
  if (l.kind === 'heal') { if (u.hp >= LV.hp(u)) return false; u.hp = Math.min(LV.hp(u), u.hp + 45); }
  else if (l.kind === 'armor') { if (u.armor >= 100) return false; u.armor = Math.min(100, u.armor + 50); }
  else if (l.kind === 'core') { u.energy = 100; gainXp(u, 30); }
  else { u.hp = Math.min(LV.hp(u), u.hp + 30); u.armor = Math.min(100, u.armor + 30); u.energy = 100; }
  l.taken = true; scene.remove(l.mesh); if (!u.remote) sendG('t', { id: l.id });
  if (u.isPlayer) { toast(l.kind === 'crate' ? "Sandiq: salomatlik, zirh va kuch" : LOOTK[l.kind].label, l.kind === 'crate' ? '#ffd24a' : hex(LOOTK[l.kind].c)); audio.play('loot', { vol: 0.6 }); ev('loot', { k: l.kind }); }
  return true;
}

// ------------------------------------------------------------------ shooting ---------------------------
function projMesh(el, r) { const g = shotMesh(el, r); scene.add(g); return g; }
function muzzle(u, v, src = 0) {
  const H2 = u.ch.hands, a = H2[0].position, b = (H2[1] || H2[0]).position; if (src === 1) v.copy(b); else if (src === 2) v.copy(a).add(b).multiplyScalar(0.5); else if (src >= 3) v.set(src === 3 ? -0.12 : 0.12, 1.05, 0.75); else v.copy(a);
  v.applyAxisAngle(UPV, u.ch.root.rotation.y); v.x += u.x + Math.sin(u.face) * 0.35; v.y += u.y; v.z += u.z + Math.cos(u.face) * 0.35; if (v.y < u.y + 0.7) v.y = u.y + 1.35; return v;
}
const UPV = new G.Vector3(0, 1, 0);
function launch(o, m, v, el, d, dmg = d.dmg) { const mesh = projMesh(el, d.r); mesh.position.copy(m); const p = { mesh, x: m.x, y: m.y, z: m.z, vx: v.x, vy: v.y, vz: v.z, el, d, dmg, owner: o, life: d.life || 3.2, hit: new Set(), pierce: d.pierce || 0, spin: fr(0, 6) }; projs.push(p); if (!o.remote) sendG('p', { i: o.id, m: [r2(m.x), r2(m.y), r2(m.z)], v: [r2(v.x), r2(v.y), r2(v.z)], el, d, g: r2(dmg) }); return p; }
const r2 = (n) => Math.round(n * 100) / 100;
/** the speed that carries a shot from m through the point to, its fall included */
function arc(m, to, d) {
  const v = V3().copy(to).sub(m), y = v.y; let t = v.length() / d.spd; for (let i = 0; i < 3; i++) { v.y = y + 0.5 * d.grav * t * t; t = Math.min(2.5, v.length() / d.spd); } return v.normalize().multiplyScalar(d.spd);
}
/** to: the place where the enemy stands at the moment of the attack. The shot goes there and nowhere else: it does not scatter and does not follow anybody */
function shoot(u, to, el, free = false) {
  const d = ELDEF[el];
  if (!free) { const c = d.cost * LV.cost(u); if (u.energy < c) return false; u.energy -= c; u.idle = 0; }
  if (u.avatar > 0 && !u.avRun) { u.avRun = true; if (u.isPlayer) toast('Avatar vaqti boshlandi: ' + tune.avatarTime + ' soniya', '#fff'); }
  const still = Math.hypot(u.vx, u.vz) < 1.2 && u.onGround, mv = u.ch.play(el, still); u.ch.cast = 1; sendG('m', { i: u.id, s2: el, n: mv.i }); if (mv.m.rock) liftRock(u, mv.m.hit); if (el === 'water') drawWater(u, u.isPlayer ? 1 : 0.6);
  u.q.push({ t: mv.m.hit, el, to: to.clone(), src: mv.m.src, n: mv.i, extra: u.lvl >= 4 && !free });
  return true;
}
/** earth: a rock breaks out of the ground and rises to the fist before it flies */
function liftRock(u, hit) {
  const f = u.face, x = u.x + Math.sin(f) * 0.95, z = u.z + Math.cos(f) * 0.95, y = groundAt(x, z), m = stone(0.5, 0.46, 0.5); if (Math.hypot(x - camera.position.x, z - camera.position.z) > 60) return; m.position.set(x, y - 0.4, z);
  FX.add2(m, hit, (p) => { m.position.set(u.x + Math.sin(u.face) * 0.95, lerp(y - 0.45, u.y + 1.25, p * p * (3 - 2 * p)), u.z + Math.cos(u.face) * 0.95); m.rotation.set(p * 2, p * 3, 0); }); debris.throw(x, y + 0.1, z, 7, 3, 0.09); for (let k = 0; k < 5; k++) SP.emit(KIND.dust, x + fr(-0.3, 0.3), y + 0.1, z + fr(-0.3, 0.3), fr(-0.8, 0.8), fr(0.5, 1.5), fr(-0.8, 0.8), 0x9c8a6c, fr(0.7, 1.2), 0.25, 0.9, -0.2, 2);
}
/** the move reaches its striking moment: the element leaves the hand (or the foot) */
const STYLE = { // for every move: shots as [place beside the hand, damage share, size]
  fire: [[[0, 1, 1]], [[0, 1, 1]], [[0, 1.3, 1.35]], [[-0.11, 0.42, 0.75], [0, 0.5, 0.85], [0.11, 0.42, 0.75]], [[0, 1.2, 1.25]]], water: [[[0, 1, 1]], [[0, 1, 1]], [[0, 1.35, 1.5]], [[-0.07, 0.6, 1], [0.07, 0.6, 1]]],
  earth: [[[0, 1, 1]], [[0, 1.15, 1.2]], [[0, 1, 1]], [[-0.07, 0.42, 0.62], [0, 0.45, 0.68], [0.07, 0.42, 0.62]], [[0, 1.1, 1.1]]], air: [[[0, 1, 1]], [[0, 1, 1]], [[-0.035, 0.6, 1], [0.035, 0.6, 1]], [[-0.2, 0.22, 0.8], [-0.1, 0.25, 0.9], [0, 0.3, 1], [0.1, 0.25, 0.9], [0.2, 0.22, 0.8]], [[0, 1.15, 1.3]]],
};
function releaseShots(u, dt) {
  for (let i = u.q.length - 1; i >= 0; i--) {
    const q = u.q[i]; if ((q.t -= dt) > 0) continue; u.q.splice(i, 1); if (!u.alive || u.sw > 0) continue; const el = q.el, d = ELDEF[el], m = muzzle(u, V3(), q.src), v = arc(m, q.to, d), l = Math.hypot(v.x, v.z) || 1;
    const side = (a) => V3().set(m.x + v.z / l * a * 2.4, m.y, m.z - v.x / l * a * 2.4), go = (a, dd, dmg) => { const from = a ? side(a) : m; launch(u, from, a ? arc(from, q.to, d) : v, el, dd, dmg); }; // several shots at once leave side by side and meet at the same place
    for (const [a, k, z] of STYLE[el][q.n] || STYLE[el][0]) go(a, z === 1 ? d : { ...d, r: d.r * z }, d.dmg * k);
    if (q.extra) go((S.alt = -(S.alt || 1)) * 0.12, d, d.dmg * 0.4);
    puff(el, m, v, u.isPlayer ? 1 : 0.5); snd(el, m.x, m.z, el === 'water' ? 0.38 : el === 'air' ? 0.45 : 0.6, q.n === 2 ? 0.85 : 1);
  }
}
/** what bursts from the hand at that moment */
function puff(el, m, v, k = 1) {
  const l = Math.hypot(v.x, v.y, v.z) || 1, x = v.x / l, y = v.y / l, z = v.z / l; if (Math.hypot(m.x - camera.position.x, m.z - camera.position.z) > 60) return;
  if (el === 'fire') { for (let i = 0; i < 9 * k; i++) { const s = fr(2, 9); SP.emit(KIND.flame, m.x, m.y, m.z, x * s + fr(-0.8, 0.8), y * s + fr(-0.4, 1), z * s + fr(-0.8, 0.8), 0xffffff, fr(0.18, 0.42), 0.16, fr(0.35, 0.6), -1, 3); } for (let i = 0; i < 6 * k; i++) SP.emit(KIND.ember, m.x, m.y, m.z, x * fr(3, 10) + fr(-2, 2), y * 6 + fr(-1, 3), z * fr(3, 10) + fr(-2, 2), 0xffffff, fr(0.3, 0.8), 0.035, 0.01, 4, 1); }
  else if (el === 'water') for (let i = 0; i < 5 * k; i++) { const s = fr(2, 9); SP.emit(i % 2 ? KIND.drop : KIND.spray, m.x, m.y, m.z, x * s + fr(-1.2, 1.2), y * s + fr(0, 1.6), z * s + fr(-1.2, 1.2), 0x6aa6bc, fr(0.25, 0.5), i % 2 ? 0.04 : 0.1, i % 2 ? 0.03 : 0.35, 9, 1); }
  else if (el === 'earth') { for (let i = 0; i < 6 * k; i++) SP.emit(KIND.dust, m.x, m.y, m.z, x * fr(1, 5) + fr(-1, 1), y * 2 + fr(0, 1), z * fr(1, 5) + fr(-1, 1), 0x9c8a6c, fr(0.6, 1.1), 0.2, 0.8, 0.3, 2.4); debris.throw(m.x, m.y, m.z, 4 * k, 2.4, 0.07, x * 3, z * 3); }
  else for (let i = 0; i < 6 * k; i++) { const s = fr(6, 16); SP.emit(KIND.wisp, m.x, m.y + fr(-0.2, 0.2), m.z, x * s + fr(-2, 2), y * s + fr(-1, 1), z * s + fr(-2, 2), 0xe4f4f0, fr(0.2, 0.4), 0.12, 0.3, 0, 2); }
}
const nearCam = (x, z, d = 75) => (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < d * d;
/** a mark on the ground that stays for a while */
function decal(x, z, r, hot, secs = 9) { if (!nearCam(x, z) || H(x, z) < WATER || stepAt(x, z) > -50) return; const m = cracks(x, z, r, H, hot); FX.add(m, secs, (p) => { m.material.uniforms.a.value = Math.min(1, (1 - p) * 3); m.material.uniforms.hot.value = hot * Math.max(0, 1 - p * 2.6); if (p >= 1) m.geometry.dispose(); }); }
function explode(p) {
  const el = p.el, d = p.d, big = el === 'fire' || el === 'earth';
  snd(el === 'poison' ? 'waterHit' : el + 'Hit', p.x, p.z, big ? 0.85 : 0.42, d.big ? 0.75 : 1); if (p.y < WATER + 0.4 && H(p.x, p.z) < WATER - 0.3) { FX.burst('water', p.x, WATER + 0.1, p.z, 34, 7); snd('waterHit', p.x, p.z, 0.6); }
  { const k = d.big ? 2.2 : 1; blowThings(p.x, p.y, p.z, (d.splash || 0.9) + 0.5, { fire: 7, earth: 9, air: 6, water: 2.5 }[el] * k || 2, { fire: 1.7, earth: 3.2, air: 0.9, water: 0.35 }[el] * k || 0.4, !p.owner.remote, p.vx * 0.05 * k, p.vz * 0.05 * k); }
  if (nearCam(p.x, p.z, 130)) {
    const gy = groundAt(p.x, p.z), low = p.y - gy < 1.6, k = Math.min(1.8, Math.max(0.6, d.r / (ELDEF[el] ? ELDEF[el].r : d.r))); FX.burst(el, p.x, p.y, p.z, el === 'fire' ? 46 * k : el === 'earth' ? 30 : 10, el === 'fire' ? 8.5 * k : 6);
    if (el === 'fire') { for (let n = 0; n < 9 * k; n++) SP.emit(KIND.smoke, p.x + fr(-0.7, 0.7), p.y + fr(0.2, 1.2), p.z + fr(-0.7, 0.7), fr(-1.6, 1.6), fr(1.2, 3), fr(-1.6, 1.6), fx() < 0.5 ? 0x2c2623 : 0x4a423c, fr(1.2, 2.3), fr(0.5, 0.8) * k, fr(1.6, 2.6) * k, -0.5, 1.3); if (low) { if (d.big) decal(p.x, p.z, 2.1 * k, 1); scar(p.x, p.z, d.big ? d.splash * 0.62 : 1.45, d.big ? 45 : 24); } }
    else if (el === 'earth') { debris.throw(p.x, p.y + 0.2, p.z, 14 * k, 6.5, 0.16 * k); if (low) decal(p.x, p.z, 2.5 * k, 0); }
    else if (el === 'water' && d.big) { for (const [q, w, e] of [[0, 0, 1.4], [1.3, 0.7, 0.8], [-1.1, 0.9, 0.8], [0.1, -1.4, 0.8]]) splash(p.x + q, Math.max(gy, WATER), p.z + w, e); FX.burst('water', p.x, p.y + 0.5, p.z, 60, 9); FX.ring(p.x, p.z, 0.5, 6, ELCOL.water, 0.5, Math.max(gy, WATER) + 0.12); cool(p.x, p.z, 4); } else if (el === 'water' && low) { if (fx() < 0.5) splash(p.x, gy, p.z, 0.5); cool(p.x, p.z, 0.4); }
  }
  if (big) { FX.ring(p.x, p.z, 0.5, d.splash, ELCOL[el], 0.4, groundAt(p.x, p.z) + 0.15); if (me) { const dm = Math.hypot(p.x - me.x, p.z - me.z); if (dm < 25) S.shake = Math.max(S.shake, 0.45 * (1 - dm / 25)); } }
  if (d.splash) for (const u of targets) { if (!u.alive || u.state === 'drop' || p.hit.has(u.id)) continue; const dist = Math.hypot(u.x - p.x, u.y + 0.9 - p.y, u.z - p.z); if (dist < d.splash + 0.5) { const k = u === p.owner ? 0.2 : 1 - 0.6 * clamp(dist / d.splash, 0, 1); damageUnit(u, p.dmg * 0.7 * k, p.owner, el); if (u !== p.owner) affect(u, p.owner, { burn: d.burn ? 2.5 : 0, slow: el === 'poison' ? 3 : 0, poison: el === 'poison' ? 4 : 0, wet: el === 'water' && d.big ? 3 : 0, ...(() => { const f = ({ fire: 5.5, earth: 9, water: 7, air: 7 }[el] || 0) * (d.big ? 1.6 : 1) * k, h = Math.hypot(u.x - p.x, u.z - p.z) || 1; return { kx: (u.x - p.x) / h * f, kz: (u.z - p.z) / h * f, up: dist < d.splash * 0.55 && (d.big || el === 'earth') ? (d.big ? 6.5 : 3.6) : 0 }; })() }); } }
}
function splash(x, y, z, k) { const m = crown(); m.position.set(x, y - 0.05, z); FX.add2(m, 0.42, (p) => { const o = Math.sin(Math.min(1, p * 1.05) * Math.PI); m.scale.set(k * (0.5 + p * 1.1), Math.max(0.02, k * 1.5 * o), k * (0.5 + p * 1.1)); }); }
const KICK = { fire: 0.09, water: 0.014, earth: 0.24, air: 0.045 }; // how much of a shot's speed passes to the one it hits
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; let dead = false; p.life -= dt;
    for (let s = 0; s < 2 && !dead; s++) {
      const h = dt / 2; p.vy -= p.d.grav * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
      for (const u of targets) {
        if (!u.alive || u === p.owner || u.state === 'drop' || p.hit.has(u.id) || (p.owner.isMon && u.isMon) || under(u)) continue;
        const tall = u.isMon ? u.d.tall : u.swim ? 1.75 : u.crouch ? 1.35 : 1.85; if (p.y < u.y - 0.2 || p.y > u.y + tall + p.d.r) continue;
        if (Math.hypot(u.x - p.x, u.z - p.z) < (u.isMon ? u.d.r : riding(u) ? 1.2 : 0.48) + p.d.r) {
          p.hit.add(u.id); damageUnit(u, p.dmg, p.owner, p.el, p.y > u.y + tall - 0.33);
          affect(u, p.owner, { wet: p.el === 'water' ? 1 : 0, burn: p.d.burn ? 3 : 0, kx: p.vx * (KICK[p.el] || 0), kz: p.vz * (KICK[p.el] || 0) });
          if (p.pierce > 0) p.pierce--; else { dead = true; break; }
        }
      }
      if (!dead && (p.y < groundAt(p.x, p.z) || p.y < WATER - 0.35 || solidAt(p.x, p.y, p.z))) dead = true;
    }
    if (p.life <= 0) dead = true;
    p.mesh.position.set(p.x, p.y, p.z); p.spin += dt * 9;
    if (p.mesh.userData.aim) { p.mesh.rotation.set(0, 0, 0); p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); if (p.el === 'air') p.mesh.rotateZ(Math.sin(p.spin) * 0.5); } else p.mesh.rotation.set(p.spin, p.spin * 0.7, 0);
    if (nearCam(p.x, p.z, 110)) {
      if (p.el === 'poison') glowP.emit(p.x, p.y, p.z, fr(-0.5, 0.5), fr(-1, 0.5), fr(-0.5, 0.5), 0x9fdc40, 0.45, 0.5, 0.1, 3, 0);
      else if (p.el === 'fire') { const r = p.d.r; for (let k = 0; k < 2; k++) SP.emit(KIND.flame, p.x - p.vx * dt * k * 0.5 + fr(-0.12, 0.12), p.y + fr(-0.12, 0.12), p.z - p.vz * dt * k * 0.5 + fr(-0.12, 0.12), p.vx * 0.22 + fr(-0.7, 0.7), p.vy * 0.22 + fr(0, 1.2), p.vz * 0.22 + fr(-0.7, 0.7), 0xffffff, fr(0.22, 0.42), r * 1.15, r * 0.5, -1.5, 1.5); if (fx() < 0.35) SP.emit(KIND.ember, p.x, p.y, p.z, p.vx * 0.3 + fr(-2, 2), p.vy * 0.3 + fr(-1, 2), p.vz * 0.3 + fr(-2, 2), 0xffffff, fr(0.4, 0.9), 0.04, 0.01, 3, 1); if (fx() < 0.25) SP.emit(KIND.smoke, p.x, p.y, p.z, fr(-0.4, 0.4), 0.8, fr(-0.4, 0.4), 0x3a332e, 0.9, r * 0.6, r * 1.8, -0.4, 1); }
      else if (p.el === 'water') { SP.emit(fx() < 0.6 ? KIND.drop : KIND.spray, p.x, p.y, p.z, p.vx * 0.3 + fr(-0.8, 0.8), p.vy * 0.3 + fr(-0.4, 0.8), p.vz * 0.3 + fr(-0.8, 0.8), 0x6aa6bc, fr(0.25, 0.5), fr(0.04, 0.1), fr(0.03, 0.25), 8, 0.6); }
      else if (p.el === 'earth') { if (fx() < 0.7) SP.emit(KIND.dust, p.x, p.y, p.z, fr(-0.5, 0.5), fr(-0.3, 0.5), fr(-0.5, 0.5), 0xa08d6e, fr(0.5, 0.9), p.d.r * 0.5, p.d.r * 1.4, 0.2, 1); if (fx() < 0.15) debris.throw(p.x, p.y, p.z, 1, 1.2, 0.06, p.vx * 0.2, p.vz * 0.2); }
      else if (fx() < 0.7) SP.emit(KIND.wisp, p.x + fr(-0.4, 0.4), p.y + fr(-0.15, 0.15), p.z + fr(-0.4, 0.4), p.vx * 0.18, p.vy * 0.18, p.vz * 0.18, 0xe4f4f0, 0.3, 0.14, 0.3, 0, 1);
    }
    if (dead) { explode(p); scene.remove(p.mesh); projs.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ abilities ---------------------------
function ability(u, aimPoint) {
  if (!u.remote && (u.abCd > 0 || u.tk || u.state !== 'ground' || !u.alive || u.sw > 0)) return false;
  if (!u.remote) sendG('a', { i: u.id, x: r2(aimPoint.x), y: r2(aimPoint.y), z: r2(aimPoint.z) });
  const el = u.el; u.abCd = u.avatar > 0 ? 4 : tune.abilityCd * LV.cd(u); u.ch.cast = 1; u.ch.play(el + 'E', true, 0); if (u.avatar > 0) u.avRun = true;
  const dx = aimPoint.x - u.x, dz = aimPoint.z - u.z, d = Math.hypot(dx, dz) || 1, cd = Math.min(d, 28), tx = u.x + dx / d * cd, tz = u.z + dz / d * cd, ty = Math.max(groundAt(tx, tz), WATER);
  if (el === 'fire' || el === 'air') {
    const air = el === 'air', m = air ? tornado() : scorch(tx, tz, 5.6, H);
    m.position.set(tx, ty, tz); scene.add(m); hazards.push({ x: tx, z: tz, y: ty, r: air ? 6 : 5, el, owner: u, life: air ? 5 : 6, tick: 0, mesh: m });
    if (!air) scar(tx, tz, 5, 45); FX.ring(tx, tz, 0.5, air ? 7 : 6, ELCOL[el], 0.6, ty + 0.2); audio.sfx(el);
  } else if (el === 'water') { u.heal = 4; drawWater(u, 2.5); const w = ribbon(); FX.add2(w, 4, (p) => { w.position.set(u.x, u.y + 0.95, u.z); w.rotation.y = p * 26; const k = Math.min(1, p * 9, (1 - p) * 7) * (0.72 + 0.06 * Math.sin(p * 40)); w.scale.set(k, 0.9, k); }); FX.ring(u.x, u.z, 0.5, 4, ELCOL.water, 0.6, u.y + 0.2); FX.burst('water', u.x, u.y + 1, u.z, 50, 5); audio.sfx('water'); }
  else {
    const f = Math.atan2(dx, dz), wx = u.x + Math.sin(f) * 3.2, wz = u.z + Math.cos(f) * 3.2, px = Math.cos(f), pz = -Math.sin(f), base = groundAt(wx, wz), m = new G.Group(), cols = [];
    for (let k = -2; k <= 2; k++) { const s = stone(1.0, 2.3 - Math.abs(k) * 0.2 + fr(-0.15, 0.25), 0.72); s.position.set(wx + px * k * 1.25, H(wx + px * k * 1.25, wz + pz * k * 1.25), wz + pz * k * 1.25); s.rotation.set(fr(-0.06, 0.06), f + fr(-0.2, 0.2), fr(-0.09, 0.09)); s.userData.h = s.scale.y; m.add(s); const c = { x: s.position.x, z: s.position.z, r: 0.8, top: base + 3.3 }; dyn.push(c); cols.push(c); }
    scene.add(m); walls.push({ mesh: m, cols, t: 0, life: 10 }); for (let k = -2; k <= 2; k++) { const x = wx + px * k * 1.25, z = wz + pz * k * 1.25; FX.burst('earth', x, H(x, z) + 0.3, z, 14, 5); debris.throw(x, H(x, z) + 0.2, z, 6, 5, 0.13); } audio.sfx('slam'); if (u.isPlayer) S.shake = Math.max(S.shake, 0.3);
  }
  if (el === 'fire') snd('fireHit', tx, tz, 0.6);
  if (u.isPlayer) toast(ABIL[el], hex(ELCOL[el])); ev('ability', { el, who: u.name });
  return true;
}
/** Q: the second power, opened by level three */
function superPower(u, dir) {
  if (!u.remote && u.lvl < 3) { if (u.isPlayer) toast('Ikkinchi kuch 3-darajada ochiladi. Maxluqlarni yenging!', '#ddd'); return false; }
  if (!u.remote && (u.supCd > 0 || u.tk || u.state !== 'ground' || !u.alive || u.sw > 0)) { if (u.isPlayer && u.supCd > 0) toast(`${SUPER[u.el]}: ${Math.ceil(u.supCd)} soniya`, '#ddd'); return false; }
  const el = u.el, f = Math.atan2(dir.x, dir.z), fx1 = Math.sin(f), fz1 = Math.cos(f), m = muzzle(u, V3()); u.supCd = 20 * LV.cd(u); u.ch.cast = 1; u.ch.play(el + 'Q', true, 0); u.face = f; if (!u.remote) sendG('q', { i: u.id, x: r2(dir.x), y: r2(dir.y), z: r2(dir.z) }); puff(el, m, dir, 2); if (u.avatar > 0) u.avRun = true;
  if (el === 'fire') { if (!u.remote) launch(u, m, dir.clone().normalize().multiplyScalar(30), 'fire', { dmg: 48, splash: 7.5, spd: 30, grav: 1.5, r: 1.15, burn: true, big: true }); snd('fireHit', u.x, u.z, 0.7, 1.2); }
  else if (el === 'water') { drawWater(u, 2.5, 0.8); const w = waveMesh(); w.rotation.y = f; scene.add(w); hazards.push({ x: u.x + fx1 * 2, z: u.z + fz1 * 2, y: u.y, r: 4, el: 'wave', owner: u, life: 2, tick: 0, mesh: w, vx: fx1 * 17, vz: fz1 * 17, hit: new Set(), t: 0 }); snd('waterHit', u.x, u.z, 1, 0.6); }
  else if (el === 'earth') { hazards.push({ x: u.x, z: u.z, y: u.y, r: 2.6, el: 'spikes', owner: u, life: 3.4, tick: 0, mesh: new G.Group(), vx: fx1, vz: fz1, hit: new Set(), n: 0, t: 0 }); scene.add(hazards[hazards.length - 1].mesh); snd('earthHit', u.x, u.z, 1, 0.8); }
  else { if (!u.remote) for (let k = 0; k < 14; k++) { const a = f + k / 14 * Math.PI * 2; launch(u, m, new G.Vector3(Math.sin(a) * 38, 0, Math.cos(a) * 38), 'air', { dmg: 26, splash: 0, spd: 38, grav: 0, r: 0.55, pierce: 3, life: 0.9 }); } u.vy = 9; u.onGround = false; u.jumps = 1; FX.ring(u.x, u.z, 1, 9, ELCOL.air, 0.6, u.y + 0.3); for (let k = 0; k < 40; k++) { const a = fx() * 6.28; SP.emit(k % 3 ? KIND.wisp : KIND.dust, u.x + Math.cos(a), u.y + fr(0.1, 1.2), u.z + Math.sin(a), Math.cos(a) * 14 - Math.sin(a) * 8, fr(0, 3), Math.sin(a) * 14 + Math.cos(a) * 8, k % 3 ? 0xe4f4f0 : 0xb8ab90, fr(0.4, 0.8), 0.25, 0.9, 0, 2); } snd('airHit', u.x, u.z, 1, 0.7); }
  if (u.isPlayer) { toast(SUPER[el], hex(ELCOL[el])); S.shake = Math.max(S.shake, 0.5); } ev('super', { el, who: u.name }); return true;
}
// ---- the row of skill buttons: a picture of the move, its key below, a ring in the colour of the element (purple for Avatar); on a phone the same pictures are on the touch buttons
const SKK = ['E', 'Q', ...TKEY, 'Z', 'Y', 'U', 'R'], AVRING = '#d68bff', sks = []; let skOn = '';
function makeSkills() {
  const row = $('right'); SKK.forEach((k) => { const w = ui.el('div', 'sk'), d = ui.el('div', 'd'), t = document.querySelector(`.tb[data-code=Key${k}]`); w.append(d, ui.el('b', '', k)); if (k === 'R') w.id = 'avbtn'; row.append(w); if (t) t.classList.add('skt');
    sks.push({ k, w, max: 0, last: '', spots: [d, t].filter(Boolean).map((e) => { const p = ui.el('i'), n = ui.el('em'), s = t && e === t ? ui.el('small', '', t.textContent) : null; p.style.cssText = 'position:absolute;inset:0'; e.textContent = ''; e.append(p, n); if (s) e.append(s); return { e, p, n, s }; }) }); });
}
function skills() {
  const el = me.el, av = me.avatar > 0, on = el + av;
  if (on !== skOn) { skOn = on; const ec = av ? AVRING : hex(ELCOL[el]), names = [ABIL[el], SUPER[el], ...TKEY.map((k) => TRICKS[el + k].n), ...MOVES3[el], 'Avatar'];
    sks.forEach((q, i) => { q.w.title = names[i]; q.w.style.setProperty('--ec', q.k === 'R' ? AVRING : ec); for (const o of q.spots) { o.e.style.setProperty('--ec', q.k === 'R' ? AVRING : ec); o.p.innerHTML = pic(q.k === 'R' ? 'avatar' : el + q.k); if (o.s && i > 4 && i < 8) o.s.textContent = MTB[el][i - 5]; } }); }
  sks.forEach((q, i) => {
    let c = 0, txt = '', live = false, lock = false, left = 0;
    if (i === 8) { const p = avPct(me); live = av; left = av ? 1 - me.avatar / tune.avatarTime : 1 - p / 100; lock = !av && p < 100; txt = av ? Math.ceil(me.avatar) + 's' : p >= 100 ? '' : `${score(me) - me.avFrom}/${me.avNeed - me.avFrom}`; }
    else {
      c = i === 0 ? me.abCd : i === 1 ? me.supCd : i < 5 ? me.tkCd[i - 2] : me.ecd[i - 5]; if (i === 1 && me.lvl < 3) { lock = true; txt = '3-dar.'; }
      if (i > 4) live = i === 6 ? el === 'earth' && (!!me.big || riding(me)) : i === 7 ? !!me.hold || (!!me.xa && me.xa.k === 'spray') : under(me) || (!!me.xa && me.xa.k !== 'spray');
      if (c > q.max) q.max = c; if (c <= 0) q.max = 0; if (!lock && !live && c > 0) { txt = String(Math.ceil(c)); left = c / q.max; }
    }
    const rdy = !lock && !live && !txt, now = `${txt}|${Math.round(left * 60)}|${rdy}|${live}|${lock}`; if (now === q.last) return; q.last = now;
    q.w.className = 'sk' + (rdy ? ' rdy' : '') + (live ? ' live on' : '') + (lock ? ' lock' : ''); for (const o of q.spots) { o.n.textContent = txt; o.n.className = txt.length > 2 ? 's' : ''; o.e.style.setProperty('--c', left * 100 + '%'); if (o.s) o.e.classList.toggle('live', live); }
  });
}
/** F, H, N: close-range techniques (tricks.js). s = which of the three, yaw = where it goes */
function trick(u, s, yaw, v) {
  const base = u.el + TKEY[s]; if (!u.remote) { u.tkV = u.tkV || [0, 0, 0]; v = TRICKS[base + '2'] ? u.tkV[s] % 2 : 0; }
  const id = v && TRICKS[base + '2'] ? base + '2' : base, d = TRICKS[id];
  if (!u.remote) { if (u.tk || u.tkCd[s] > 0 || u.state !== 'ground' || !u.alive || u.sw > 0 || u.swim || S.freeze > 0) return false; sendG('x', { i: u.id, n: s, f: r2(yaw), v }); u.tkV[s]++; }
  u.tkCd[s] = d.cd * LV.cd(u) * (u.avatar > 0 ? 0.5 : 1); u.crouch = false; u.q.length = 0; u.face = yaw; u.tk = { d, s, el: u.el, t: 0, n: 0, f: yaw, hit: new Set(), up: false, down: false, wait: 0, sp: d.leap && d.dash && !u.remote ? leapTo(u, d, yaw) : 1 }; u.ch.cast = 1; u.ch.trick(id); u.ch.tk.hold = d.hit.reduce((a, h) => (h.land ? h.t : a), 0);
  if (u.avatar > 0) u.avRun = true; snd(u.el, u.x, u.z, 0.5, 1.15); if (u.isPlayer && !(S.tkSeen ||= {})[id]) { S.tkSeen[id] = 1; toast(d.n, hex(ELCOL[u.el])); } ev('trick', { id, who: u.name }); return true;
}
/** one moment of a technique: returns the way to go; strikes when the pose strikes */
function trickStep(u, dt) {
  const k = u.tk, d = k.d, sn = Math.sin(k.f), cs = Math.cos(k.f), el = k.el, near = nearCam(u.x, u.z, 60); u.face = k.f;
  const h0 = d.hit[k.n], held = h0 && h0.land && k.t + dt >= h0.t && !u.onGround && k.wait < 1.5; if (held) k.wait += dt; else k.t += dt;
  if (d.leap && !k.up && k.t >= d.at) { k.up = true; if (!u.remote) { if (u.onGround || !d.slam) { u.vy = d.leap; u.onGround = false; u.jumps = 1; } u.fallTop = u.y; } if (near) for (let i = 0; i < 10; i++) { const a = i * 0.63; SP.emit(KIND.dust, u.x, u.y + 0.1, u.z, Math.cos(a) * 2.6, 0.6, Math.sin(a) * 2.6, 0xa3916f, fr(0.5, 0.9), 0.16, 0.6, 0, 2.6); } }
  if (d.slam && !k.down && k.t >= d.slam) { k.down = true; if (!u.remote && !u.onGround) u.vy = Math.min(u.vy, -24); }
  if (d.slam && !u.remote) u.fallTop = Math.min(u.fallTop, u.y + 1);
  const run = d.dash && k.t >= d.dash[0] && k.t < d.dash[1];
  if (run && d.sweep && !u.remote) strikeAt(u, d.sweep, u.x + sn * 0.9, u.z + cs * 0.9, k.f, el, k.hit);
  if (near) trickTrail(u, k, run, sn, cs);
  while (d.hit[k.n] && k.t >= d.hit[k.n].t && !(d.hit[k.n].land && !u.onGround && k.wait < 1.5)) { const h = d.hit[k.n++]; if (!u.remote) strikeAt(u, h, u.x, u.z, k.f, el, new Set()); trickFx(u, d.id, k.n - 1, h, sn, cs); }
  if (k.t >= d.dur) { u.tk = null; u.fireCd = Math.max(u.fireCd, 0.08); }
  if (!run) return [0, 0, 0]; if (!u.remote) { const q = 1 - Math.exp(-22 * dt), sp = d.dash[2] * k.sp * (u.slow > 0 ? 0.6 : 1) * (d.sweep || !blocked(u, sn, cs) ? 1 : 0); u.vx += (sn * sp - u.vx) * q; u.vz += (cs * sp - u.vz) * q; } return [sn, cs, d.dash[2] * k.sp];
}
/** a leap at an enemy who stands close is made shorter, so that it comes down on them */
function leapTo(u, d, yaw) {
  const full = (d.dash[1] - d.dash[0]) * d.dash[2], sn = Math.sin(yaw), cs = Math.cos(yaw); let best = full;
  for (const o of targets) { if (o === u || !o.alive || (u.team && o.team === u.team) || Math.abs(o.y - u.y) > 3) continue; const dx = o.x - u.x, dz = o.z - u.z, a = dx * sn + dz * cs; if (a > 0 && a < best + 1 && Math.abs(dx * cs - dz * sn) < 1.6) best = Math.max(0.5, a - 1); }
  return Math.min(1, best / full);
}
/** an enemy right in front stops the rush, so the blows land on them and not behind them */
const blocked = (u, sn, cs) => targets.some((o) => { if (o === u || !o.alive || (u.team && o.team === u.team) || Math.abs(o.y - u.y) > 2) return false; const dx = o.x - u.x, dz = o.z - u.z, a = dx * sn + dz * cs; return a > 0 && a < 1.15 + (o.isMon ? o.d.r : 0) && Math.abs(dx * cs - dz * sn) < 0.9 + (o.isMon ? o.d.r : 0); });
function strikeAt(u, h, x, z, f, el, done) {
  if (h.d > 4 && !(S.t - (u.blowT ?? -9) < 0.2 && S.t >= u.blowT)) { u.blowT = S.t; const b = h.arc ? 1.1 : 0; blowThings(x + Math.sin(f) * b, (h.y ?? u.y) + 0.7, z + Math.cos(f) * b, h.arc ? Math.min(h.r, 2.4) : h.r, 3 + (h.push || 0) * 0.6, h.d / 11, !u.remote, 0, 0); }
  for (const o of targets) {
    if (o === u || !o.alive || o.state === 'drop' || done.has(o.id) || (u.team && o.team === u.team)) continue; const dx = o.x - x, dz = o.z - z, dd = Math.hypot(dx, dz), dy = o.y - (h.y ?? u.y);
    if (dd > h.r + (o.isMon ? o.d.r : 0.4) || dy > 3 || dy < -(3 + (o.isMon ? o.d.tall : 0))) continue;
    if (h.arc && dd > 1.2 && Math.abs(angDiff(Math.atan2(dx, dz), f)) > h.arc * Math.PI / 360) continue; if (dd > 2 && !h.far && !o.isMon && !sees(u, o)) continue;
    done.add(o.id); const wx = o.x - (h.far ? x : u.x), wz = o.z - (h.far ? z : u.z), wl = Math.hypot(wx, wz) || 1; damageUnit(o, h.d, u, el);
    affect(o, u, { burn: h.burn, wet: h.wet, slow: h.slow, kx: h.push ? wx / wl * h.push : 0, kz: h.push ? wz / wl * h.push : 0, up: h.up });
    FX.burst(el, o.x, o.y + (o.isMon ? o.d.tall * 0.5 : 1.1), o.z, el === 'water' ? 6 : 10, 4); snd('body', o.x, o.z, 0.6); if (u.isPlayer) S.shake = Math.max(S.shake, 0.22);
  }
}
/** the element streams from the limbs that strike */
function trickTrail(u, k, run, sn, cs) {
  const el = k.el, id = k.d.id.replace('2', ''), a = u.ch.root.rotation.y, c = Math.cos(a), s = Math.sin(a), at = (p) => [u.x + p.x * c + p.z * s, u.y + p.y, u.z - p.x * s + p.z * c], limbs = /^(fire|air)H$/.test(id) || k.d.feet ? u.ch.feet() : u.ch.hands.map((h) => h.position);
  for (const p of limbs) { const [x, y, z] = at(p); if (el === 'fire') SP.emit(KIND.flame, x, y, z, fr(-0.4, 0.4), fr(0.2, 1), fr(-0.4, 0.4), 0xffffff, fr(0.14, 0.26), 0.18, 0.3, -1, 1); else if (el === 'water') { if (fx() < 0.3) SP.emit(KIND.spray, x, y, z, fr(-0.5, 0.5), 0.2, fr(-0.5, 0.5), 0x4f8fae, 0.24, 0.07, 0.2, 5, 1); SP.emit(KIND.drop, x, y, z, fr(-1, 1), fr(0, 1), fr(-1, 1), 0x8fd8ec, 0.4, 0.05, 0.03, 9, 0.6); } else if (el === 'air') SP.emit(KIND.wisp, x, y, z, fr(-0.6, 0.6), 0.1, fr(-0.6, 0.6), 0xe4f4f0, 0.32, 0.14, 0.36, 0, 2); else if (fx() < 0.5) SP.emit(KIND.dust, x, y, z, fr(-0.4, 0.4), 0.2, fr(-0.4, 0.4), 0x9c8a6c, 0.5, 0.12, 0.4, 0.4, 1); }
  if (!run) return; const bx = u.x - sn * 0.5, bz = u.z - cs * 0.5;
  if (id === 'waterH') for (let i = 0; i < 3; i++) { const q = fr(-0.8, 0.8); SP.emit(i % 3 ? KIND.spray : KIND.drop, u.x + cs * q + sn * 0.6, u.y + 0.15, u.z - sn * q + cs * 0.6, cs * q * 3 + sn * 5, fr(1, 3.6), -sn * q * 3 + cs * 5, 0x5f98b0, fr(0.3, 0.5), i ? 0.06 : 0.14, i ? 0.04 : 0.45, 9, 0.6); }
  else if (id === 'earthH') { for (let i = 0; i < 3; i++) SP.emit(KIND.dust, bx + fr(-0.5, 0.5), u.y + fr(0.1, 0.6), bz + fr(-0.5, 0.5), fr(-1, 1), fr(0.4, 1.4), fr(-1, 1), 0xa08d6e, fr(0.7, 1.2), 0.4, 1.3, 0, 2); if (fx() < 0.4) debris.throw(bx, u.y + 0.2, bz, 1, 3.4, 0.1); }
  else if (id === 'airH' || id === 'fireH') SP.emit(el === 'fire' ? KIND.flame : KIND.wisp, bx, u.y + 0.8, bz, -sn * 3, 0.2, -cs * 3, el === 'fire' ? 0xffffff : 0xe4f4f0, 0.24, 0.18, 0.42, 0, 1.5);
}
/** the picture and sound of a strike */
function trickFx(u, id, n, h, sn, cs) {
  id = id.replace('2', ''); const el = id.slice(0, -1), kind = id.slice(-1), c = ELCOL[el], x = u.x, y = u.y, z = u.z, px = x + sn * 1.3, pz = z + cs * 1.3, gy = Math.max(groundAt(x, z), WATER), big = kind === 'N';
  snd(el + 'Hit', x, z, big ? 0.9 : 0.55, big ? 0.8 : 1.15 + n * 0.08); if (u.isPlayer) S.shake = Math.max(S.shake, big ? 0.6 : 0.14 + h.d * 0.006); if (!nearCam(x, z, 90)) return; u.ch.cast = 1;
  if (kind === 'F') { const m = new G.Vector3(px, y + 1.2, pz); puff(el, m, new G.Vector3(sn, 0.1, cs), el === 'fire' ? 0.8 : 1.4); FX.cut(el, x, y + 1.15, z, u.face, h.r, h.arc + 30, n % 2 ? -1 : 1); if (h.d > 13) { FX.burst(el, px + sn, y + 1, pz + cs, el === 'water' ? 8 : 14, 6); } if (id === 'waterF') for (let i = 0; i < 34; i += 2) { const a = u.face + (i / 33 - 0.5) * 1.9 * (n ? -1 : 1), r = h.r * (0.35 + 0.62 * i / 33); SP.emit(i % 3 ? KIND.spray : KIND.drop, x + Math.sin(a) * r, y + 1.15 + Math.sin(i * 0.5) * 0.15, z + Math.cos(a) * r, Math.sin(a) * 3, fr(0, 1), Math.cos(a) * 3, 0x5f98b0, fr(0.25, 0.42), i % 3 ? 0.05 : 0.12, i % 3 ? 0.04 : 0.32, 7, 1); } if (id === 'earthF' && n) { decal(px + sn, pz + cs, 2.2, 0, 7); debris.throw(px + sn, gy + 0.2, pz + cs, 12, 5.5, 0.14); FX.ring(px + sn, pz + cs, 0.4, 4, c, 0.45, gy + 0.1); } return; }
  if (kind === 'H') { FX.cut(el, x, y + 1.1, z, u.face, h.r, h.arc || 200, 1, 0.45); FX.burst(el, px, y + 1.2, pz, 24, 8); FX.ring(px, pz, 0.4, 4.2, c, 0.45, gy + 0.1); return; }
  FX.ring(x, z, 0.6, h.r * 1.15, c, 0.65, gy + 0.12); if (id !== 'airN') { FX.ring(x, z, 0.3, h.r * 0.7, 0xffffff, 0.4, gy + 0.16, 0.5); FX.burst(el, x, gy + 0.4, z, el === 'water' ? 22 : 60, 10); }
  if (id === 'fireN') { decal(x, z, 3.4, 1, 8); scar(x, z, 3, 30); FX.pillar(x, z, c, 9, 0.6, 1.6, gy); for (let i = 0; i < 44; i++) { const a = i * 0.1428; SP.emit(KIND.flame, x + Math.cos(a), gy + 0.4, z + Math.sin(a), Math.cos(a) * 11, fr(0.5, 2), Math.sin(a) * 11, 0xffffff, fr(0.35, 0.7), 0.5, 1.3, -1, 2.4); } }
  else if (id === 'waterN') { for (let q = 0; q < 6; q++) { const a = q * 1.047 + u.face, gx = x + Math.sin(a) * h.r * 0.6, gz = z + Math.cos(a) * h.r * 0.6, g = Math.max(groundAt(gx, gz), WATER); splash(gx, g, gz, 0.5); for (let i = 0; i < 12; i++) SP.emit(i % 3 === 0 ? KIND.spray : KIND.drop, gx + fr(-0.3, 0.3), g + 0.1, gz + fr(-0.3, 0.3), fr(-1.2, 1.2), fr(5, 12), fr(-1.2, 1.2), 0x5f98b0, fr(0.6, 1), i % 3 ? 0.07 : 0.2, i % 3 ? 0.05 : 0.6, 12, 0.3); } }
  else if (id === 'earthN') { decal(x, z, 4.6, 0, 9); debris.throw(x, gy + 0.2, z, 22, 7, 0.16); const g = new G.Group(); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + fr(-0.15, 0.15), r = h.r * (i % 2 ? 0.8 : 0.5), sx = x + Math.sin(a) * r, sz = z + Math.cos(a) * r, st = stone(0.45, fr(1, 1.9), 0.45, true); st.position.set(sx, groundAt(sx, sz), sz); st.rotation.set(Math.cos(a) * 0.4, fr(0, 6), -Math.sin(a) * 0.4); st.userData.h = st.scale.y; g.add(st); } FX.add2(g, 1.6, (p) => g.children.forEach((q) => { q.scale.y = q.userData.h * Math.max(0.02, Math.min(1, p * 14) * Math.min(1, (1 - p) * 4)); })); }
  else { const last = n === 3; for (let i = 0; i < 36; i++) { const a = fx() * 6.28, r = fr(0.8, 2.6); SP.emit(i % 4 ? KIND.wisp : KIND.dust, x + Math.cos(a) * r, gy + fr(0.1, 2.4), z + Math.sin(a) * r, -Math.sin(a) * 9 + Math.cos(a) * (last ? 13 : 3), fr(0.5, 3), Math.cos(a) * 9 + Math.sin(a) * (last ? 13 : 3), i % 4 ? 0xe4f4f0 : 0xb8ab90, fr(0.35, 0.7), 0.22, 0.8, 0, 1.6); } if (!n) { const w = tornado(); FX.add2(w, 1, (p) => { const q = Math.min(1, p * 6, (1 - p) * 4); w.position.set(u.x, u.y, u.z); w.rotation.y = p * 20; w.scale.set(q * 0.75, 0.55 * q + 0.02, q * 0.75); }); } }
}
function movingHazard(h, dt) {
  h.t += dt; const strike = (x, z, r, dmg, el, push, up) => { for (const u of targets) if (u.alive && u !== h.owner && u.state !== 'drop' && !h.hit.has(u.id) && Math.hypot(u.x - x, u.z - z) < r + (u.isMon ? u.d.r : 0.4) && u.y < h.y + 4) { h.hit.add(u.id); damageUnit(u, dmg, h.owner, el); affect(u, h.owner, { kx: h.vx * push, kz: h.vz * push, up, wet: el === 'water' ? 2 : 0 }); } };
  if (h.el === 'wave') {
    h.x += h.vx * dt; h.z += h.vz * dt; h.y = Math.max(groundAt(h.x, h.z), WATER); const k = Math.min(1, h.t * 4) * Math.min(1, h.life * 2.5); h.mesh.position.set(h.x, h.y - 0.15, h.z); h.mesh.scale.set(1, 0.05 + k * 0.95, 0.6 + k * 0.4); const px = h.vz / 17, pz = -h.vx / 17;
    for (let i = 0; i < 7; i++) { const o = fr(-3.4, 3.4); SP.emit(i % 3 ? KIND.spray : KIND.drop, h.x + px * o + h.vx * 0.05, h.y + fr(0.9, 2.2) * k, h.z + pz * o + h.vz * 0.05, h.vx * 0.7 + fr(-1.4, 1.4), fr(1, 4.4), h.vz * 0.7 + fr(-1.4, 1.4), 0x7fb0c0, fr(0.45, 0.9), i % 3 ? 0.3 : 0.07, i % 3 ? 0.95 : 0.04, 9, 0.6); } for (const o of [-2.6, 0, 2.6]) strike(h.x + px * o, h.z + pz * o, 1.9, 34, 'water', 0.75, 6);
  } else { const n = Math.floor(h.t * 13); while (h.n < Math.min(n, 9)) { const d = 2.6 + h.n * 1.75, x = h.x + h.vx * d + fr(-0.4, 0.4), z = h.z + h.vz * d + fr(-0.4, 0.4), y = groundAt(x, z); for (let k = 0; k < 3; k++) { const s = stone(0.5, k ? fr(0.9, 1.5) : fr(1.7, 2.3), 0.5, true); s.position.set(x + (k ? fr(-1.1, 1.1) : 0), y, z + (k ? fr(-1.1, 1.1) : 0)); s.rotation.set(fr(-0.35, 0.35), fr(0, 6), fr(-0.35, 0.35)); s.userData = { b: h.t, h: s.scale.y }; h.mesh.add(s); } FX.burst('earth', x, y + 0.3, z, 16, 5); debris.throw(x, y + 0.2, z, 8, 6, 0.14); if (h.n % 2 === 0) decal(x, z, 2.4, 0, 7); strike(x, z, 2, 40, 'earth', 3, 8); snd('earth', x, z, 0.5); h.n++; } h.mesh.children.forEach((s) => { const a = h.t - s.userData.b, k = Math.min(1, a * 9) * Math.min(1, Math.max(0, h.life) * 2); s.scale.y = s.userData.h * Math.max(0.02, k); }); }
}
function updateHazards(dt) {
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i]; h.life -= dt; h.tick -= dt;
    if (h.vx !== undefined) { movingHazard(h, dt); if (h.life <= 0) { scene.remove(h.mesh); hazards.splice(i, 1); } continue; }
    if (h.sky) skyHazard(h, dt); else if (h.small) { const s = Math.min(1, h.life); for (let k = 0; k < 2; k++) SP.emit(KIND.flame, h.x + fr(-1, 1), h.y + 0.35, h.z + fr(-1, 1), fr(-0.2, 0.2), fr(1, 2.4), fr(-0.2, 0.2), 0xffffff, fr(0.4, 0.7), 0.4 * s, 0.75 * s, -1, 0.4); }
    else if (h.el === 'fire') { const s = Math.min(1, h.life * 0.8); for (let k = 0; k < 5; k++) { const a = fx() * 6.28, d = Math.sqrt(fx()) * h.r * 0.92, x = h.x + Math.cos(a) * d, z = h.z + Math.sin(a) * d, q = 1.25 - d / h.r * 0.6; SP.emit(KIND.flame, x, groundAt(x, z) + 0.55 * q, z, fr(-0.3, 0.3), fr(1.4, 3.2) * q, fr(-0.3, 0.3), 0xffffff, fr(0.5, 0.95), fr(0.45, 0.8) * q * s, fr(0.7, 1.15) * q * s, -1, 0.4); } if (fx() < 0.4) SP.emit(KIND.ember, h.x + fr(-3, 3), h.y + 0.6, h.z + fr(-3, 3), fr(-1, 1), fr(2, 5), fr(-1, 1), 0xffffff, fr(0.8, 1.7), 0.045, 0.01, -1, 0.6); if (fx() < 0.22) SP.emit(KIND.smoke, h.x + fr(-2.5, 2.5), h.y + 1.8, h.z + fr(-2.5, 2.5), fr(-0.4, 0.4), fr(1.4, 2.4), fr(-0.4, 0.4), 0x332c28, 2.4, 0.8, 2.6, -0.2, 0.4); }
    else { const k0 = Math.min(1, h.life * 2) * Math.min(1, (5 - h.life) * 2.5); h.mesh.scale.set(k0, 0.3 + 0.7 * k0, k0); for (let k = 0; k < 2; k++) { const a = S.t * 6 + fx() * 6.28, y = fx() * 6.5, rad = 1 + y * 0.42, low = y < 2; SP.emit(low ? KIND.dust : KIND.wisp, h.x + Math.cos(a) * rad, h.y + y, h.z + Math.sin(a) * rad, -Math.sin(a) * 9, low ? 1.4 : 2.5, Math.cos(a) * 9, low ? 0xa8987c : 0xe4f4f0, fr(0.4, 0.8), 0.3, low ? 1.2 : 0.55, 0, 1); } if (fx() < 0.12) debris.throw(h.x + fr(-1, 1), h.y + 0.3, h.z + fr(-1, 1), 1, 7, 0.09); }
    const tick = h.tick <= 0; if (tick) h.tick = 0.25;
    for (const u of targets) {
      if (!u.alive || u.state === 'drop' || u === h.owner || u.ea) continue; const dx = h.x - u.x, dz = h.z - u.z, d = Math.hypot(dx, dz); if (d > h.r || u.y > h.y + (h.sky ? 14 : 8) || (h.sky && (h.t < 1.1 || (u.team && h.owner && u.team === h.owner.team)))) continue;
      if (h.el === 'air' && d > 0.6 && !u.remote) { u.x += dx / d * 5 * dt; u.z += dz / d * 5 * dt; if (u.y < h.y + (h.sky ? 6 : 3) && !u.isMon) { u.vy = Math.max(u.vy, 2.5); u.onGround = false; } }
      if (tick) { damageUnit(u, h.small ? 3 : h.sky ? 5 : h.el === 'fire' ? 5.5 : 4, h.owner, h.el); if (h.el === 'fire') affect(u, h.owner, { burn: 2 }); }
    }
    if (h.life <= 0) { scene.remove(h.mesh); hazards.splice(i, 1); }
  }
  for (let i = walls.length - 1; i >= 0; i--) { const w = walls[i]; w.t += dt; const up = Math.min(1, w.t * 6) * Math.min(1, Math.max(0, w.life - w.t) * 2); w.mesh.children.forEach((s) => { s.scale.y = s.userData.h * Math.max(0.02, up); s.position.y = groundAt(s.position.x, s.position.z) + s.userData.h * (up * 0.62 - 0.2); }); if (w.t >= w.life) { scene.remove(w.mesh); w.cols.forEach((c) => dyn.splice(dyn.indexOf(c), 1)); walls.splice(i, 1); } }
  for (let i = pillars.length - 1; i >= 0; i--) {
    const p = pillars[i]; p.t += dt; p.h = p.t < 0.28 ? p.top * (p.t / 0.28) : p.t < 3.6 ? p.top : p.top * Math.max(0, 1 - (p.t - 3.6) / 0.6);
    p.mesh.position.y = p.base + p.h - 4.15; if (p.t > 4.2) { scene.remove(p.mesh); pillars.splice(i, 1); }
  }
}

// ------------------------------------------------------------------ more of earth: Z under the ground, Y a big stone to raise and ride, U a rock to throw
const EAKEY = ['Z', 'Y', 'U'], under = (u) => !!u.ea && u.ea.k === 'dig', riding = (u) => !!u.ea && u.ea.k === 'ball', RIDE = 1.35;
const eaFree = (u) => u.alive && !u.nok && u.state === 'ground' && u.sw <= 0 && !u.tk && !u.ea && S.freeze <= 0, eaWait = (u, i) => { if (u.isPlayer && u.ecd[i] > 0) toast(`${MOVES3[u.el][i]}: ${Math.ceil(u.ecd[i])} soniya`, '#ddd'); return u.ecd[i] > 0; };
const eaSay = (u, t) => { if (u.isPlayer) toast(t, hex(ELCOL[u.el])); }, dryAt = (x, z) => groundAt(x, z) > WATER - 0.35, eaSend = (u, n, x = u.x, z = u.z, f = 0) => { if (!u.remote) sendG('er', { i: u.id, n, x: r2(x), z: r2(z), f: r2(f) }); };
function dirt(x, z, k = 1) { if (!nearCam(x, z, 100)) return; const y = groundAt(x, z); FX.burst('earth', x, y + 0.3, z, 26 * k, 6); debris.throw(x, y + 0.2, z, 12 * k, 6, 0.14); for (let i = 0; i < 12 * k; i++) { const a = fx() * 6.28; SP.emit(KIND.dust, x + Math.cos(a) * 0.6, y + 0.2, z + Math.sin(a) * 0.6, Math.cos(a) * fr(1, 4), fr(0.6, 2.6), Math.sin(a) * fr(1, 4), 0x9c8a6c, fr(0.7, 1.3), 0.35, 1.3, 0, 2); } }
/** removes everything of this kind that belongs to a fighter */
function earthClear(u, all = true) { gripOff(u); if (u.ea) { scene.remove(u.ea.mesh); u.ea = null; } if (u.hold) { scene.remove(u.hold.mesh); u.hold = null; } if (all) dropBig(u); }
function dropBig(u) { const b = u.big; if (!b) return; scene.remove(b.mesh); const i = dyn.indexOf(b.col); if (i >= 0) dyn.splice(i, 1); u.big = null; }
const bigStone = () => { const g = new G.Group(), m = stone(1.42, 1.36, 1.42); g.add(m); for (let i = 0; i < 5; i++) { const s = stone(0.42, 0.36, 0.42), a = i * 1.26, y = Math.sin(i * 2.1) * 0.7; s.position.set(Math.cos(a) * 1.05, y, Math.sin(a) * 1.05); g.add(s); } return g; };
/** Z: into the ground. Nobody sees or hits you there; you come out with a blow */
function digIn(u) {
  if (!u.remote) { if (!eaFree(u) || eaWait(u, 0)) return false; if (!u.onGround || u.swim || !dryAt(u.x, u.z)) { eaSay(u, 'Yer ostiga faqat quruqlikda kiriladi'); return false; } mvCd(u, 0); }
  earthClear(u, false); const m = new G.Group(); for (let i = 0; i < 6; i++) { const s = stone(fr(0.24, 0.42), fr(0.14, 0.22), fr(0.24, 0.42)), a = i * 1.05; s.position.set(Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5); s.rotation.y = a; m.add(s); }
  scene.add(m); u.ea = { k: 'dig', t: 0, dur: 4.5, mesh: m, up: 0.02 }; u.crouch = false; u.q.length = 0; u.burn = 0; u.poison = 0; dirt(u.x, u.z); decal(u.x, u.z, 1.8, 0, 6); snd('earthHit', u.x, u.z, 0.8, 0.8); eaSend(u, 1); eaSay(u, 'Yer ostidasiz. Chiqib zarba berish: ' + (isTouch ? 'OTISH' : 'chap tugma yoki Z')); ev('dig', { who: u.name }); return true;
}
function digOut(u) {
  if (!under(u)) return; earthClear(u, false); dirt(u.x, u.z, 1.5); decal(u.x, u.z, 2.8, 0, 8); FX.ring(u.x, u.z, 0.5, 4.4, ELCOL.earth, 0.5, u.y + 0.15); snd('earthHit', u.x, u.z, 1, 0.75); u.ch.play('earthE', true, 0); eaSend(u, 2);
  if (!u.remote) { strikeAt(u, { r: 3.5, d: 32, up: 8, push: 5 }, u.x, u.z, 0, 'earth', new Set()); u.vy = 7.5; u.onGround = false; u.jumps = 1; u.fallTop = u.y; u.fireCd = Math.max(u.fireCd, 0.35); } if (u.isPlayer) S.shake = Math.max(S.shake, 0.5);
}
/** Y: a big stone breaks out of the ground where you look; near it, Y again takes you inside */
function raiseBig(u, x, z, life = 16, quiet = false) {
  if (!u.remote && !quiet) { if (!eaFree(u) || eaWait(u, 1)) return false; const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, q = clamp(d, 3.2, 13); x = u.x + dx / d * q; z = u.z + dz / d * q; if (!dryAt(x, z) || Math.abs(groundAt(x, z) - u.y) > 7) { eaSay(u, 'Bu yerdan tosh chiqmaydi'); return false; } mvCd(u, 1); }
  dropBig(u); const y = groundAt(x, z), m = bigStone(); m.position.set(x, y - 1.6, z); m.rotation.y = x * 3 + z; scene.add(m); dirt(x, z, 1.4); decal(x, z, 2.7, 0, 9); snd('earthHit', x, z, 0.9, 0.7);
  if (!quiet) { u.ch.cast = 1; u.ch.play('earthE', true, 0); eaSend(u, 3, x, z); if (!u.remote) strikeAt(u, { r: 2.3, d: 26, up: 9, push: 3 }, x, z, 0, 'earth', new Set()); eaSay(u, `Tosh tayyor. Ichiga kirish: ${isTouch ? 'TOSH' : 'Y'}`); }
  const col = { x, z, r: 1.3, top: y + 2.5 }; dyn.push(col); u.big = { x, y, z, t: 0, life, mesh: m, col }; if (u.isPlayer) S.shake = Math.max(S.shake, 0.3); return true;
}
function ballIn(u) {
  const b = u.big; if (!u.remote) { if (!eaFree(u)) return false; if (!b || Math.hypot(b.x - u.x, b.z - u.z) > 7.5) { eaSay(u, 'Toshingizga yaqinroq boring'); return false; } } if (!b) return false; const m = b.mesh; dropBig(u); earthClear(u, false); scene.add(m);
  u.ea = { k: 'ball', t: 0, dur: 8, mesh: m, up: 1.28, hit: new Set(), hitT: 0, fx: u.x, fz: u.z, tx: b.x, tz: b.z, wx: 0, wz: 0 }; u.crouch = false; u.q.length = 0; u.heal = 0; dirt(b.x, b.z, 0.7); snd('earth', b.x, b.z, 0.8, 0.7); eaSend(u, 4); eaSay(u, `Tosh ichidasiz. Boshqaring, uloqtirish: ${isTouch ? 'OTISH' : 'chap tugma'}, chiqish: ${isTouch ? 'SAKRA' : 'Space'}`); return true;
}
/** how: 0 the stone is thrown, 1 it stays where it is, 2 it falls to pieces */
function ballOut(u, how) {
  if (!riding(u)) return; const x = u.x, z = u.z; earthClear(u, false); eaSend(u, 5 + how); u.fireCd = Math.max(u.fireCd, 0.45); u.ch.cast = 1;
  if (how === 0) { u.ch.play('earth', false, 3); if (!u.remote) { const from = V3().set(u.x, u.y + 2.2, u.z), v = heave(u, from, 34, 12); from.addScaledVector(v, 0.03); launch(u, from, v, 'earth', { dmg: 62, splash: 6, spd: 34, grav: 12, r: 1.25, big: true }); } }
  else if (how === 1) raiseBig(u, x, z, 9, true); else { dirt(x, z, 1.6); FX.ring(x, z, 0.4, 4, ELCOL.earth, 0.5, u.y + 0.15); }
  snd('earthHit', x, z, 0.9, how ? 0.9 : 0.7); if (!u.remote) { u.vy = how === 1 ? 9 : 5.5; u.onGround = false; u.jumps = 1; u.fallTop = u.y; } if (u.isPlayer) S.shake = Math.max(S.shake, 0.4);
}
/** the speed a stone needs to come down where the thrower looks (a computer fighter: where the foe stands) */
function heave(u, from, spd, grav) { const f = u.ai.foe, d = (u.isPlayer ? shotPoint() : f ? new G.Vector3(f.x, f.y + 0.6, f.z) : new G.Vector3(u.x + Math.sin(u.face) * 20, u.y, u.z + Math.cos(u.face) * 20)).sub(from), t = Math.min(2.2, d.length() / spd); d.y += 0.5 * grav * t * t; return d.normalize().multiplyScalar(spd); }
/** U: a rock is torn out of the ground and held over the head; a click throws it */
function liftBig(u) {
  if (!u.remote) { if (!eaFree(u) || eaWait(u, 2)) return false; if (u.hold) return throwBig(u); if (!u.onGround || u.swim || !dryAt(u.x, u.z)) { eaSay(u, 'Toshni quruq yerdan olasiz'); return false; } }
  if (u.hold) scene.remove(u.hold.mesh); const m = stone(0.82, 0.7, 0.76); scene.add(m); u.hold = { t: 0, mesh: m, gy: groundAt(u.x + Math.sin(u.face) * 1.1, u.z + Math.cos(u.face) * 1.1) }; u.q.length = 0; dirt(u.x + Math.sin(u.face) * 1.1, u.z + Math.cos(u.face) * 1.1, 0.6); snd('earth', u.x, u.z, 0.8, 0.75); u.ch.play('earthE', true, 0); eaSend(u, 8); eaSay(u, `Tosh qo‘lingizda. Uloqtirish: ${isTouch ? 'OTISH' : 'chap tugma'}`); return true;
}
function throwBig(u) {
  const h = u.hold, wet = h && h.el === 'water', el = wet ? 'water' : 'earth'; if (!h || (!u.remote && h.t < (wet ? 0.75 : 0.45))) return false; scene.remove(h.mesh); u.hold = null; mvCd(u, 2); u.ch.cast = 1; u.ch.play(el, false, 3); u.fireCd = Math.max(u.fireCd, 0.5); eaSend(u, 9); snd(el, u.x, u.z, 0.9, wet ? 0.6 : 0.8);
  if (!u.remote) { const from = V3().set(u.x + Math.sin(u.face) * 0.5, u.y + 2.35, u.z + Math.cos(u.face) * 0.5), v = heave(u, from, 40, 14); launch(u, from, v, el, wet ? { dmg: h.lake ? 50 : 40, splash: h.lake ? 5.5 : 4.6, spd: 40, grav: 14, r: 0.62, big: true } : { dmg: 44, splash: 4.2, spd: 40, grav: 14, r: 0.72, big: true }); } if (u.isPlayer) S.shake = Math.max(S.shake, 0.25); return true;
}
/** every step, for everybody: what is raised, ridden or held grows, rolls and ends */
function earthTick(u, dt) {
  xTick(u, dt);
  for (let i = 0; i < 3; i++) u.ecd[i] = Math.max(0, u.ecd[i] - dt); const b = u.big, a = u.ea, h = u.hold;
  if (b) { b.t += dt; const k = Math.min(1, b.t * 5), out = b.life - b.t; b.mesh.position.y = b.y - 1.6 + 2.75 * k * (2 - k) - (out < 0.5 ? (0.5 - out) * 5 : 0); if (out <= 0 || !u.alive) { dirt(b.x, b.z, 0.6); dropBig(u); } }
  if (!a && !h) return; if (!u.alive || u.nok || u.state !== 'ground' || S.freeze > 0 || S.over) return earthClear(u, false);
  if (h && h.el === 'water') { h.t += dt; if (h.t < 0.8 && (h.n = (h.n || 0) + 1) % 7 === 1) { drawWater(u, 1.6, 2.4); if (!h.lake) snd('stepWater', u.x, u.z, 0.4, 1); } if (fx() < 0.3) SP.emit(KIND.drop, h.mesh.position.x + fr(-0.5, 0.5), h.mesh.position.y - 0.5, h.mesh.position.z + fr(-0.5, 0.5), 0, -0.5, 0, 0x8fd8ec, 0.5, 0.05, 0.03, 9, 0); if (h.t > (u.remote ? 12 : 9)) { splash(u.x, u.y, u.z, 1); scene.remove(h.mesh); u.hold = null; if (!u.remote) mvCd(u, 2, 0.4); } }
  else if (h) { h.t += dt; if (u.swim || (!u.remote && h.t > 9) || h.t > 12) { dirt(u.x, u.z, 0.4); scene.remove(h.mesh); u.hold = null; if (!u.remote) mvCd(u, 2, 0.35); } }
  if (!a) return; a.t += dt; const v = Math.hypot(u.vx, u.vz), wet = u.swim || !dryAt(u.x, u.z);
  if (u.remote) { if (a.t > a.dur + 1 || (a.t > 0.9 && u.nt && !(u.nt.fl & 3072))) earthClear(u, false); }
  else if (a.k === 'dig') { if (a.t > a.dur || wet) digOut(u); } else if (a.t > a.dur || wet) ballOut(u, 2); if (!u.ea) return;
  if (a.k === 'dig') { if (v > 1 && nearCam(u.x, u.z, 60)) { for (let i = 0; i < 2; i++) SP.emit(KIND.dust, u.x + fr(-0.6, 0.6), u.y + 0.12, u.z + fr(-0.6, 0.6), fr(-0.6, 0.6), fr(0.5, 1.6), fr(-0.6, 0.6), 0x9c8a6c, fr(0.5, 1), 0.25, 0.9, 0.2, 1.6); if (fx() < 0.25) debris.throw(u.x, u.y + 0.1, u.z, 1, 2.6, 0.09); if ((a.d = (a.d || 0) + v * dt) > 2.6) { a.d = 0; decal(u.x, u.z, 1.2, 0, 4); if (nearCam(u.x, u.z, 30)) snd('stepStone', u.x, u.z, 0.35, 0.7); } } return; }
  if (!u.remote && a.t < 0.28) { const k = a.t / 0.28; u.x = lerp(a.fx, a.tx, k); u.z = lerp(a.fz, a.tz, k); u.vx = u.vz = 0; u.y = floorAt(u.x, u.z); return; }
  if (v > 0.2) { a.mesh.rotateOnWorldAxis(AXV.set(u.vz / v, 0, -u.vx / v), v * dt / RIDE); if (nearCam(u.x, u.z, 70)) { if (fx() < v * 0.07) SP.emit(KIND.dust, u.x - u.vx * 0.1 + fr(-0.7, 0.7), u.y + 0.15, u.z - u.vz * 0.1 + fr(-0.7, 0.7), fr(-0.6, 0.6), fr(0.4, 1.4), fr(-0.6, 0.6), 0x9c8a6c, fr(0.6, 1.2), 0.4, 1.4, 0, 1.6); if ((a.d = (a.d || 0) + v * dt) > 3) { a.d = 0; snd('stepStone', u.x, u.z, 0.7, 0.6); if (u.onGround) debris.throw(u.x, u.y + 0.2, u.z, 2, 2.4, 0.1); } } }
  if ((a.hitT += dt) > 0.9) { a.hitT = 0; a.hit.clear(); } if (!u.remote && v > 3.5) { const n = a.hit.size; strikeAt(u, { r: 1.75, d: 14 + v * 1.6, push: 8, up: 5.5 }, u.x, u.z, 0, 'earth', a.hit); if (a.hit.size > n) { snd('earthHit', u.x, u.z, 0.8, 1.1); dirt(u.x, u.z, 0.4); } }
}
const AXV = new G.Vector3();
/** the player under the ground or inside the stone: only walking, coming out and throwing are possible */
function earthDrive(u, dt, wx, wz) {
  const go = input.pressed('Mouse0') || input.pressed('KeyJ'), out = input.pressed('Space'), z = input.pressed('KeyZ'), y = input.pressed('KeyY'); for (const c of ['KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyH', 'KeyN', 'KeyC', 'KeyU', 'ControlLeft']) input.hit.delete(c); u.aimT = 0; const a = u.ea;
  if (wx || wz) u.face = angLerp(u.face, Math.atan2(wx, wz), 1 - Math.exp(-9 * dt)); if (a.k === 'dig') { moveUnit(u, dt, wx, wz, 10.5, false); if (a.t > 0.35 && (go || out || z)) digOut(u); return; }
  if (a.t < 0.28) return; const k = 1 - Math.exp(-2.6 * dt); a.wx += (wx - a.wx) * k; a.wz += (wz - a.wz) * k; moveUnit(u, dt, a.wx, a.wz, 13.5, false); if (go) { u.face = C.yaw; ballOut(u, 0); } else if (out || y) ballOut(u, 1);
}
/** the three keys; the first press of Y raises the stone, the next one takes you in */
function earthKeys(u) {
  for (let i = 0; i < 3; i++) if (input.pressed('Key' + EAKEY[i])) useMove(u, i, aimPoint());
}
/** computer fighters use them too. True while the usual behaviour has to wait */
function botEarth(u, dt) {
  const ai = u.ai, f = ai.foe && ai.foe.alive ? ai.foe : null, d = f ? Math.hypot(f.x - u.x, f.z - u.z) : 99;
  if (under(u)) { const s = f && u.hp < 45 ? -1 : 1, x = f ? (f.x - u.x) / (d || 1) * s : 0, z = f ? (f.z - u.z) / (d || 1) * s : 0; moveUnit(u, dt, x, z, 8.5, false); if (u.ea && u.ea.t > 0.6 && ((s > 0 && d < 1.8) || u.ea.t > 3.4)) digOut(u); return true; }
  if (u.xa || u.el !== 'earth') return botMove(u, dt, f, d); if (!f || u.tk || S.mode === 'tut' || S.matchT - (u.landedAt || 0) < 10) return false; if (u.hold) { if (u.hold.t > 0.8) throwBig(u); return false; } if (ai.seeT < 0.8) return false; const p = S.hard ? 1.6 : 1;
  if (u.ecd[0] <= 0 && u.onGround && d < 14 && rng() < (u.hp < 40 ? 0.02 : 0.002) * p) return digIn(u); if (u.ecd[1] <= 0 && !u.big && d > 3.5 && d < 12 && rng() < 0.006 * p) raiseBig(u, f.x, f.z, 8); else if (u.ecd[2] <= 0 && u.onGround && d > 7 && d < 30 && rng() < 0.008 * p) liftBig(u); return false;
}
function earthHeard(u, n, x, z, f) { if (n > 9) return moveHeard(u, n, x, z, f); if (n === 1) digIn(u); else if (n === 2) digOut(u); else if (n === 3) raiseBig(u, x, z); else if (n === 4) ballIn(u); else if (n > 4 && n < 8) ballOut(u, n - 5); else if (n === 8) liftBig(u); else if (n === 9) throwBig(u); }

// ------------------------------------------------------------------ Z, Y, U of fire, water and wind; burnt ground; where water comes from ----------------
/** fire leaves the ground black: it glows for a moment, smokes, and only much later the green comes back */
let scars = [], burnT = 0;
function scar(x, z, r, secs = 24) {
  if (CHEAP || H(x, z) < WATER + 0.05 || stepAt(x, z) > -50) return; const old = scars.find((s) => Math.hypot(s.x - x, s.z - z) < s.r * 0.55 && s.r > r * 0.75); if (old) { old.t = Math.min(old.t, 0.4); old.life = Math.max(old.life, secs); return; }
  if (!nearCam(x, z, 160)) return; const max = P.set.quality === 'low' ? 16 : 40; while (scars.length >= max) dropScar(0); const m = burnt(x, z, r, H); scene.add(m); scars.push({ x, z, r, t: 0, life: secs, mesh: m }); burnT = 0;
}
function dropScar(i) { const s = scars[i]; scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); scars.splice(i, 1); burnT = 0; }
/** water puts the glow out, with a hiss of steam */
function cool(x, z, r) { for (const s of scars) if (s.t < 5 && Math.hypot(s.x - x, s.z - z) < s.r + r) { s.t = 5; for (let i = 0; i < 8; i++) SP.emit(KIND.smoke, s.x + fr(-s.r, s.r) * 0.6, H(s.x, s.z) + 0.2, s.z + fr(-s.r, s.r) * 0.6, fr(-0.3, 0.3), fr(1, 2.4), fr(-0.3, 0.3), 0xdfe6e8, fr(1, 1.8), 0.3, 1.3, -0.3, 0.8); } }
function updateScars(dt) {
  for (let i = scars.length - 1; i >= 0; i--) { const s = scars[i], v = s.mesh.material.uniforms; s.t += dt; if (s.t >= s.life) { dropScar(i); continue; } v.a.value = Math.min(1, s.t * 5, (s.life - s.t) / (s.life * 0.3)); v.hot.value = Math.max(0, 1 - s.t / 5); s.k = v.a.value;
    if (s.t < 9 && fx() < 0.05 * s.r && nearCam(s.x, s.z, 50)) SP.emit(KIND.smoke, s.x + fr(-s.r, s.r) * 0.5, H(s.x, s.z) + 0.15, s.z + fr(-s.r, s.r) * 0.5, fr(-0.15, 0.15), fr(0.5, 1.2), fr(-0.15, 0.15), 0x4a433e, fr(1.4, 2.4), 0.15, 0.8, -0.1, 0.3); }
  if ((burnT -= dt) <= 0) { burnT = 0.25; burnGrass(scars, camera.position.x, camera.position.z); }
}
/** the open water nearest to a fighter, or null; looked for once a second */
function spring(u) {
  if (S.t - (u.spT ?? -9) < 1) return u.sp; u.spT = S.t; u.sp = null; if (groundAt(u.x, u.z) < WATER - 0.25) return (u.sp = { x: u.x + Math.sin(u.face) * 1.6, z: u.z + Math.cos(u.face) * 1.6 });
  for (const r of [3, 6, 10, 15]) for (let i = 0; i < 12; i++) { const a = u.face + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.524, x = u.x + Math.sin(a) * r, z = u.z + Math.cos(a) * r; if (groundAt(x, z) < WATER - 0.3) return (u.sp = { x, z }); } return null;
}
/** water flows to the fighter: a stream out of the river or the sea when it is near, otherwise dew out of the ground and the air. up: the height it goes to */
function drawWater(u, k = 1, up = 1.25) {
  if (!nearCam(u.x, u.z, 60)) return; const s = spring(u), tx = u.x + Math.sin(u.face) * 0.5, ty = u.y + up, tz = u.z + Math.cos(u.face) * 0.5;
  if (s && S.t - (u.stT ?? -9) > 0.45) {
    u.stT = S.t; const m = stream(s.x, WATER, s.z, tx, ty, tz, 0.09 + 0.05 * k), n = m.geometry.index.count; FX.add2(m, 0.6, (p) => { const a = Math.max(0, p * 1.7 - 0.7), b = Math.min(1, p * 1.9), i = Math.floor(a * n / 30) * 30; m.geometry.setDrawRange(i, Math.max(0, Math.floor(b * n / 30) * 30 - i)); if (p >= 1) m.geometry.dispose(); }); splash(s.x, WATER, s.z, 0.35 + 0.2 * k);
    for (let i = 0; i < 10 * k; i++) { const T = fr(0.35, 0.6), q = fr(0, 0.7), x = lerp(s.x, tx, q) + fr(-0.2, 0.2), z = lerp(s.z, tz, q) + fr(-0.2, 0.2), y = lerp(WATER, ty, q) + Math.sin(q * Math.PI) * 1.4; SP.emit(i % 3 ? KIND.drop : KIND.spray, x, y, z, (tx - x) / T, (ty - y) / T + 4.5 * T, (tz - z) / T, 0x7fc4da, T, i % 3 ? 0.05 : 0.14, 0.04, 9, 0); }
  } else if (!s) for (let i = 0; i < 11 * k; i++) { const T = fr(0.28, 0.5), a = fx() * 6.28, r = fr(0.8, 2.6), x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r, y = i % 3 ? groundAt(x, z) + 0.05 : u.y + fr(0.6, 2.6); SP.emit(i % 4 ? KIND.drop : KIND.spray, x, y, z, (tx - x) / T, (ty - y) / T + 1.5 * T, (tz - z) / T, 0x8fd8ec, T, i % 4 ? 0.045 : 0.12, 0.03, 3, 0); }
}
const XDUR = { dash: 1.5, surf: 2.4, fly: 3.4, spray: 1.7 }, XSPD = { dash: 17, surf: 14.5, fly: 13, spray: 4.2 };
let skies = [];
const mvCd = (u, i, k = 1) => { u.ecd[i] = u.ecm[i] = MCD[u.el][i] * LV.cd(u) * (u.avatar > 0 ? 0.5 : 1) * k; };
const reach = (u, x, z, max) => { const dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz) || 1, q = clamp(d, 3, max); return [u.x + dx / d * q, u.z + dz / d * q]; };
function xEnd(u) { const a = u.xa; if (!a) return; u.xa = null; if (a.mesh) scene.remove(a.mesh); if (u.remote) return; u.fallTop = u.y; if (a.k === 'fly') u.vy = Math.max(u.vy, -2); }
/** moves that last: running on fire, riding a wave, flying on the wind, breathing fire. n: the number other players hear */
function xGo(u, k, n, say) {
  if (!u.remote) { if (!eaFree(u) || u.xa || eaWait(u, k === 'spray' ? 2 : 0)) return false; mvCd(u, k === 'spray' ? 2 : 0); } if (u.xa) xEnd(u); if (u.hold) { scene.remove(u.hold.mesh); u.hold = null; }
  u.xa = { k, t: 0, dur: XDUR[k], hit: new Set(), tick: 0, lx: u.x, lz: u.z, mesh: null }; u.crouch = false; u.q.length = 0; u.ch.cast = 1; u.ch.play(u.el + 'E', true, 0); eaSend(u, n); eaSay(u, say);
  if (k === 'surf') { u.burn = 0; const m = waveMesh(); m.scale.set(0.42, 0.01, 0.6); scene.add(m); u.xa.mesh = m; drawWater(u, 3, 0.3); snd('waterHit', u.x, u.z, 0.9, 0.7); } else if (k === 'fly') { const m = tornado(); m.scale.setScalar(0.01); scene.add(m); u.xa.mesh = m; FX.ring(u.x, u.z, 0.5, 5, ELCOL.air, 0.5, u.y + 0.15); snd('airHit', u.x, u.z, 0.9, 0.8); } else snd('fireHit', u.x, u.z, 0.8, k === 'spray' ? 1.3 : 1.1);
  if (!u.remote && k !== 'spray' && k !== 'fly') { u.vx += Math.sin(u.face) * 8; u.vz += Math.cos(u.face) * 8; } return true;
}
/** what comes from above or below after a short warning: meteor, geyser, blow of the wind */
function skyGo(u, k, n, x, z) {
  const slot = k === 'gust' ? 2 : 1; if (!u.remote) { if (!eaFree(u) || u.xa || eaWait(u, slot)) return false; [x, z] = reach(u, x, z, k === 'meteor' ? 45 : 30); mvCd(u, slot); } eaSend(u, n, x, z);
  u.ch.cast = 1; u.ch.play(u.el + 'Q', true, 0); const at = { meteor: 1.5, geyser: 0.6, gust: 0.6 }[k], y = Math.max(groundAt(x, z), WATER); skies.push({ k, u, x, y, z, t: 0, at, tick: 0 });
  if (k === 'geyser') { drawWater(u, 1.5); FX.ring(x, z, 2.8, 0.4, ELCOL.water, at, y + 0.12); } else if (k === 'gust') FX.ring(x, z, 6, 1, ELCOL.air, at, y + 0.15); else { FX.ring(x, z, 6.5, 1, ELCOL.fire, at, y + 0.15); FX.pillar(x, z, ELCOL.fire, 40, at, 0.7, y); } snd(u.el, u.x, u.z, 0.8, 0.7); return true;
}
/** a whirlwind that comes down out of a dark cloud and wanders on */
function skyTornado(u, x, z, f) {
  if (!u.remote) { if (!eaFree(u) || u.xa || eaWait(u, 1)) return false; [x, z] = reach(u, x, z, 32); f = Math.atan2(x - u.x, z - u.z); mvCd(u, 1); } eaSend(u, 18, x, z, f); u.ch.cast = 1; u.ch.play('airQ', true, 0); const y = Math.max(groundAt(x, z), WATER), m = tornado(); m.scale.set(2.3, 2.5, 2.3); m.position.set(x, y + 26, z); scene.add(m);
  hazards.push({ x, z, y, r: 6.5, el: 'air', sky: true, owner: u, life: 8, t: 0, tick: 1.1, mesh: m, gx: Math.sin(f) * 2.6, gz: Math.cos(f) * 2.6 }); snd('air', x, z, 1, 0.5); snd('thunder', x, z, 0.35, 1.2, 60); eaSay(u, 'Osmondan quyun tushmoqda'); return true;
}
function skyHazard(h, dt) {
  h.t += dt; const k = Math.min(1, h.t / 1.1), e = 1 - (1 - k) * (1 - k), out = Math.min(1, h.life * 1.4); if (k >= 1) { h.x += h.gx * dt; h.z += h.gz * dt; h.y = lerp(h.y, Math.max(groundAt(h.x, h.z), WATER), 0.1); if (!h.down) { h.down = true; FX.ring(h.x, h.z, 1, 10, ELCOL.air, 0.7, h.y + 0.15); dirt(h.x, h.z, 1.2); snd('airHit', h.x, h.z, 1, 0.6); if (me && Math.hypot(me.x - h.x, me.z - h.z) < 30) S.shake = Math.max(S.shake, 0.4); } }
  h.mesh.position.set(h.x, h.y + (1 - e) * 25 + (1 - out) * 14, h.z); h.mesh.scale.set(2.3 * out, 2.5, 2.3 * out); if (!nearCam(h.x, h.z, 130)) return;
  if (h.life > 1 && fx() < 0.8) { const a = fx() * 6.28, r = fr(1, 10); SP.emit(KIND.smoke, h.x + Math.cos(a) * r, h.y + 20 + fr(-1, 2), h.z + Math.sin(a) * r, -Math.sin(a) * 4, 0, Math.cos(a) * 4, 0x3d464e, fr(1.4, 2.6), 3, 6, 0, 0.3); }
  if (fx() < 0.5) { const y = fr(1, 18), a = fx() * 6.28, r = 1 + y * 0.3; SP.emit(KIND.smoke, h.x + Math.cos(a) * r, h.y + (1 - e) * 25 + y, h.z + Math.sin(a) * r, -Math.sin(a) * 9, 1, Math.cos(a) * 9, 0x737b80, fr(0.5, 0.9), 0.8 + y * 0.06, 1.8 + y * 0.12, 0, 1); }
  for (let i = 0; i < 2; i++) { const a = S.t * 6 + fx() * 6.28, y = fx() * 20, r = 1.2 + y * 0.24; SP.emit(KIND.wisp, h.x + Math.cos(a) * r, h.y + (1 - e) * 25 + y, h.z + Math.sin(a) * r, -Math.sin(a) * 12, 1.5, Math.cos(a) * 12, 0xe4f4f0, fr(0.4, 0.8), 0.35, 0.7, 0, 1); }
  if (k >= 1) { const a = fx() * 6.28, r = fr(0.6, 5); SP.emit(KIND.dust, h.x + Math.cos(a) * r, h.y + 0.3, h.z + Math.sin(a) * r, -Math.sin(a) * 8 - Math.cos(a) * 4, fr(1, 3), Math.cos(a) * 8 - Math.sin(a) * 4, 0xa8987c, fr(0.6, 1.1), 0.5, 1.8, 0, 1); if (fx() < 0.15) debris.throw(h.x + fr(-2, 2), h.y + 0.3, h.z + fr(-2, 2), 1, 9, 0.1); }
}
function updateSkies(dt) {
  for (let i = skies.length - 1; i >= 0; i--) {
    const s = skies[i], u = s.u, { x, y, z } = s, near = nearCam(x, z, 100); s.t += dt; const p = Math.min(1, s.t / s.at), mine = !u.remote && u.alive;
    if (s.k === 'meteor') { if (s.t > 0.45 && !s.go) { s.go = true; if (mine) { const a = Math.atan2(x - u.x, z - u.z), m = V3().set(x - Math.sin(a) * 16, y + 48, z - Math.cos(a) * 16), v = V3().set(x, y, z).sub(m).normalize().multiplyScalar(48); launch(u, m, v, 'fire', { dmg: 60, splash: 6.5, spd: 48, grav: 0, r: 1.5, burn: true, big: true }); } snd('fire', x, z, 0.9, 0.5); } }
    else if (s.k === 'geyser') { if (p < 1) { if (near) for (let q = 0; q < 2; q++) SP.emit(q ? KIND.drop : KIND.spray, x + fr(-1.4, 1.4) * p, y + 0.1, z + fr(-1.4, 1.4) * p, fr(-0.4, 0.4), fr(1, 4) * p, fr(-0.4, 0.4), 0x6aa6bc, 0.4, q ? 0.05 : 0.2, q ? 0.03 : 0.5, 8, 0.4); }
      else { if (!s.go) { s.go = true; if (mine) strikeAt(u, { r: 2.9, d: 30, up: 11, wet: 3, y, far: true }, x, z, 0, 'water', new Set()); for (const [q, w, e] of [[0, 0, 1.2], [0.8, 0.5, 0.7], [-0.7, 0.6, 0.7], [0.1, -0.9, 0.7]]) splash(x + q, y, z + w, e); FX.ring(x, z, 0.5, 5, ELCOL.water, 0.5, y + 0.12); snd('waterHit', x, z, 1, 0.55); cool(x, z, 3); if (me && Math.hypot(me.x - x, me.z - z) < 18) S.shake = Math.max(S.shake, 0.35); }
        if (near && s.t < s.at + 0.8) for (let q = 0; q < 9; q++) { const a = fx() * 6.28, r = fx() * 0.7; SP.emit(q % 3 ? KIND.spray : KIND.drop, x + Math.cos(a) * r, y + fr(0, 1), z + Math.sin(a) * r, Math.cos(a) * fr(0.2, 1.8), fr(9, 15), Math.sin(a) * fr(0.2, 1.8), 0x5f98b0, fr(0.7, 1.2), q % 3 ? 0.35 : 0.08, q % 3 ? 1.1 : 0.05, 13, 0.2); } } }
    else if (p < 1) { if (near) for (let q = 0; q < 5; q++) { const a = fx() * 6.28, r = Math.sqrt(fx()) * 4.6; SP.emit(KIND.wisp, x + Math.cos(a) * r, y + fr(14, 26), z + Math.sin(a) * r, 0, -46, 0, 0xe4f4f0, fr(0.3, 0.5), 0.3, 0.5, 0, 0); } }
    else if (!s.go) { s.go = true; if (mine) strikeAt(u, { r: 5.6, d: 32, push: 13, up: 4, y, far: true }, x, z, 0, 'air', new Set()); FX.ring(x, z, 0.6, 9.5, ELCOL.air, 0.6, y + 0.15); FX.pillar(x, z, 0x6f918a, 26, 0.5, 2.6, y); snd('airHit', x, z, 1, 0.55); if (near) for (let q = 0; q < 46; q++) { const a = q * 0.1366, w = fr(8, 17); SP.emit(q % 3 ? KIND.dust : KIND.wisp, x + Math.cos(a), y + 0.25, z + Math.sin(a), Math.cos(a) * w, fr(0.2, 2), Math.sin(a) * w, q % 3 ? 0xb8ab90 : 0xe4f4f0, fr(0.5, 1), 0.4, 1.5, 0, 2.2); } if (me && Math.hypot(me.x - x, me.z - z) < 22) S.shake = Math.max(S.shake, 0.5); }
    if (s.t > s.at + 1 || !scene) skies.splice(i, 1);
  }
}
/** every step while a lasting move runs */
function xTick(u, dt) {
  const a = u.xa; if (!a) return; a.t += dt; const mine = !u.remote, near = nearCam(u.x, u.z, 80), v = Math.hypot(u.vx, u.vz), sn = Math.sin(u.face), cs = Math.cos(u.face); if (!u.alive || u.nok || u.state !== 'ground' || S.freeze > 0 || S.over || u.sw > 0 || a.t > a.dur) return xEnd(u);
  const went = Math.hypot(u.x - a.lx, u.z - a.lz) > 2.1; if (went) { a.lx = u.x; a.lz = u.z; }
  if (a.k === 'dash') { if (u.swim) return xEnd(u); if (went && u.onGround) { scar(u.x, u.z, 1.35, 20); if (hazards.length < 40) { const m = new G.Group(); scene.add(m); hazards.push({ x: u.x, z: u.z, y: u.y, r: 1.4, el: 'fire', small: true, owner: u, life: 3, tick: 0.2, mesh: m }); } }
    if (near) for (let i = 0; i < 4; i++) SP.emit(KIND.flame, u.x - sn * fr(0, 0.7) + fr(-0.3, 0.3), u.y + fr(0.1, 1.3), u.z - cs * fr(0, 0.7) + fr(-0.3, 0.3), -u.vx * 0.15, fr(0.4, 2), -u.vz * 0.15, 0xffffff, fr(0.25, 0.5), 0.35, 0.6, -1, 1); if (mine) strikeAt(u, { r: 1.6, d: 16, burn: 2.5, push: 4 }, u.x, u.z, 0, 'fire', a.hit); }
  else if (a.k === 'surf') { const k = Math.min(1, a.t * 5, (a.dur - a.t) * 4); a.mesh.scale.set(0.42, 0.62 * k, 0.7); if (near) for (let i = 0; i < 4; i++) { const q = fr(0.7, 1.6) * (i & 1 ? 1 : -1), w = i === 0; SP.emit(w ? KIND.spray : KIND.drop, u.x + cs * q + sn * 0.6, u.y + 0.2, u.z - sn * q + cs * 0.6, u.vx * 0.8 + cs * q * 1.6, fr(0.8, 2.6), u.vz * 0.8 - sn * q * 1.6, 0x6aa6bc, fr(0.25, 0.45), w ? 0.12 : 0.06, w ? 0.4 : 0.04, 9, 0.5); } if (went) cool(u.x, u.z, 1.5); if (mine) strikeAt(u, { r: 2.1, d: 18, push: 9, up: 5, wet: 2 }, u.x, u.z, 0, 'water', a.hit); }
  else if (a.k === 'fly') { const k = Math.min(1, a.t * 4, (a.dur - a.t) * 3) * 0.42; a.mesh.scale.set(k, k * 0.62, k); a.mesh.rotation.y -= dt * 5; if (near) { const q = S.t * 9 + fx() * 6.28; SP.emit(KIND.wisp, u.x + Math.cos(q) * 1.1, u.y + fr(-1, 1.4), u.z + Math.sin(q) * 1.1, -Math.sin(q) * 7, 0.6, Math.cos(q) * 7, 0xe4f4f0, 0.4, 0.2, 0.4, 0, 1); } }
  else { const b = u.isPlayer ? camDir() : null, py = b ? clamp(b.y, -0.45, 0.5) : 0, m = muzzle(u, V3()); if (near) for (let i = 0; i < 6; i++) { const s = fr(12, 19), w = fr(-0.2, 0.2), dx = sn * Math.cos(w) + cs * Math.sin(w), dz = cs * Math.cos(w) - sn * Math.sin(w); SP.emit(i < 5 ? KIND.flame : KIND.ember, m.x + dx * 0.3, m.y + fr(-0.1, 0.1), m.z + dz * 0.3, dx * s + u.vx, py * s + fr(-1, 1.4), dz * s + u.vz, 0xffffff, fr(0.4, 0.7), i < 5 ? 0.3 : 0.05, i < 5 ? 1.5 : 0.02, -1.5, 0.9); }
    if ((a.tick -= dt) < 0) { a.tick = 0.2; if (mine) strikeAt(u, { r: 9, arc: 46, d: 8, burn: 2.5 }, u.x, u.z, u.face, 'fire', new Set()); a.n = (a.n || 0) + 1; if (a.n % 2) { const d = 3 + (a.n % 3) * 2.2; scar(u.x + sn * d, u.z + cs * d, 1.5, 22); } snd('fire', u.x, u.z, 0.35, 0.8 + fx() * 0.3); } }
}
/** water gathered over the head: it grows while the streams run in, a click throws it */
function gather(u) {
  if (!u.remote) { if (u.hold) return throwBig(u); if (!eaFree(u) || u.xa || eaWait(u, 2)) return false; } if (u.hold) scene.remove(u.hold.mesh); const m = waterBall(); m.scale.setScalar(0.05); scene.add(m); u.hold = { el: 'water', t: 0, mesh: m, gy: u.y, lake: !!spring(u) }; u.q.length = 0; u.ch.play('waterE', true, 0); snd('water', u.x, u.z, 0.9, 0.6); eaSend(u, 15);
  eaSay(u, `${u.hold.lake ? 'Daryodan suv oqib kelmoqda' : 'Yerdan va havodan suv yig‘ilmoqda'}. Uloqtirish: ${isTouch ? 'OTISH' : 'chap tugma'}`); return true;
}
/** Z, Y, U of the element in use */
function useMove(u, i, p) {
  const e = u.el; if (e === 'earth') { if (i === 0) digIn(u); else if (i === 1) { if (u.big) ballIn(u); else raiseBig(u, p.x, p.z); } else if (u.hold) throwBig(u); else liftBig(u); return; }
  if (e === 'fire') { if (i === 0) xGo(u, 'dash', 10, 'Olov izi: yo‘lingiz yonadi'); else if (i === 1) skyGo(u, 'meteor', 11, p.x, p.z); else xGo(u, 'spray', 12, 'Olov purkash'); }
  else if (e === 'water') { if (i === 0) xGo(u, 'surf', 13, 'To‘lqin ustidasiz'); else if (i === 1) skyGo(u, 'geyser', 14, p.x, p.z); else gather(u); }
  else if (i === 0) xGo(u, 'fly', 17, `Shamolda uchyapsiz. Balandroq: ${isTouch ? 'SAKRA' : 'Space'}`); else if (i === 1) skyTornado(u, p.x, p.z); else skyGo(u, 'gust', 19, p.x, p.z);
}
function botMove(u, dt, f, d) {
  const ai = u.ai, a = u.xa; if (a && a.k !== 'spray') { const s = f && u.hp < 40 ? -1 : 1, x = f ? (f.x - u.x) / (d || 1) * s : Math.sin(u.face), z = f ? (f.z - u.z) / (d || 1) * s : Math.cos(u.face); u.face = Math.atan2(x, z); flyStep(u, dt, false); moveUnit(u, dt, x, z, XSPD[a.k], false); return true; }
  if (a && f) u.face = Math.atan2(f.x - u.x, f.z - u.z); if (!f || a || u.tk || S.mode === 'tut' || S.matchT - (u.landedAt || 0) < 10) return false; if (u.hold) { if (u.hold.t > 1) throwBig(u); return false; } if (ai.seeT < 0.8) return false; const p = S.hard ? 1.6 : 1;
  if (u.ecd[0] <= 0 && d < 16 && rng() < (u.hp < 40 ? 0.02 : 0.0025) * p) { useMove(u, 0, f); return false; } if (u.ecd[1] <= 0 && d > 6 && d < 32 && rng() < 0.004 * p) useMove(u, 1, f); else if (u.ecd[2] <= 0 && (u.el === 'fire' ? d < 8 : d > 5 && d < 28) && rng() < 0.008 * p) useMove(u, 2, f); return false;
}
/** the wind carries: up at first, then slowly down; higher while the jump key is held */
function flyStep(u, dt, up) { const a = u.xa; if (!a || a.k !== 'fly') return; const h = u.y - Math.max(groundAt(u.x, u.z), WATER); u.vy = tune.gravity * dt + (a.t < 0.45 ? 10 : a.dur - a.t < 0.7 ? -5 : up && h < 13 ? 5 : h > 5 ? -1.2 : 0.4); u.onGround = false; u.fallTop = u.y; u.jumps = 1; }
function moveHeard(u, n, x, z, f) { if (n === 10) xGo(u, 'dash', n); else if (n === 11) skyGo(u, 'meteor', n, x, z); else if (n === 12) xGo(u, 'spray', n); else if (n === 13) xGo(u, 'surf', n); else if (n === 14) skyGo(u, 'geyser', n, x, z); else if (n === 15) gather(u); else if (n === 17) xGo(u, 'fly', n); else if (n === 18) { if (hazards.length < 60) skyTornado(u, x, z, f); } else if (n === 19) skyGo(u, 'gust', n, x, z); }

// ------------------------------------------------------------------ right button: the element is held in the air and moved by looking ----------------
/** far: how far in front it hangs; k, c: how quickly it follows (a rock is heavy, the wind is light); r: size; d: damage of a swing, more when it is fast; thr: the throw */
const GRIP = {
  earth: { far: 5.6, k: 46, c: 9, r: 0.8, d: 9, v: 0.85, push: 13, up: 3.5, thr: { dmg: 40, splash: 3.8, spd: 38, grav: 14, r: 0.72, big: true } },
  water: { far: 6.4, k: 62, c: 8, r: 0.72, d: 5, v: 0.5, push: 11, up: 3, wet: 3, thr: { dmg: 30, splash: 4.2, spd: 46, grav: 8, r: 0.6, big: true } },
  fire: { far: 6, k: 84, c: 12, r: 0.72, d: 6, v: 0.5, push: 5, burn: 2.5, thr: { dmg: 34, splash: 4.2, spd: 44, grav: 3, r: 0.75, burn: true, big: true } },
  air: { far: 6.4, k: 105, c: 14, r: 0.95, d: 4, v: 0.45, push: 9, up: 7.5, thr: { dmg: 28, splash: 3.4, spd: 58, grav: 0, r: 0.8, big: true } },
};
const GRIPMAX = 7, GRIPCOST = 14, gripEl = (u) => (u.avatar > 0 ? 'avatar' : u.el), gripDef = (g) => GRIP[g.el === 'avatar' ? EL[g.n % 4] : g.el];
function gripMesh(el) {
  const g = new G.Group(); if (el === 'avatar') { EL.forEach((e) => { const m = gripMesh(e); m.scale.setScalar(0.5); g.add(m); }); return g; }
  if (el === 'earth') { g.add(stone(0.8, 0.72, 0.76)); for (let i = 0; i < 6; i++) { const s = stone(0.17, 0.14, 0.16); s.userData.o = i; g.add(s); } } else if (el === 'water') { const m = waterBall(); m.scale.setScalar(0.6); g.add(m); const w = ribbon(); w.scale.set(0.85, 0.5, 0.85); g.add(w); } else if (el === 'fire') g.add(shotMesh('fire', 0.72)); else { const t = tornado(); t.scale.set(0.36, 0.26, 0.36); t.position.y = -1.1; g.add(t); }
  return g;
}
/** where the held element wants to be: a little under the crosshair, never behind a wall or in the ground */
function gripAim(u, far, r) {
  const d = camDir(), ox = u.x, oy = u.y + (u.crouch ? 1.2 : 1.6), oz = u.z; let t = 1.2; for (; t < far; t += 0.4) if (solidAt(ox + d.x * t, oy + d.y * t - 0.4, oz + d.z * t)) break; t = Math.min(far, t) - (t < far ? 0.5 : 0);
  const x = ox + d.x * t, z = oz + d.z * t; return [x, Math.max(oy + d.y * t - 0.75, Math.max(groundAt(x, z), WATER) + r * 0.75), z];
}
function gripOn(u, el, x, y, z) {
  if (u.grip) gripOff(u); const m = gripMesh(el); m.scale.setScalar(0.05); scene.add(m); u.grip = { el, mesh: m, t: 0, n: 0, x, y, z, vx: 0, vy: 0, vz: 0, tx: x, ty: y, tz: z, hit: new Map(), net: 0, seen: 0, drop: false };
  if (el === 'earth' || el === 'avatar') { dirt(x, z, 0.6); decal(x, z, 1.3, 0, 6); } if (el === 'water' || el === 'avatar') drawWater(u, 1.6); u.ch.cast = 1; u.ch.play((el === 'avatar' ? 'air' : el) + 'E', true, 0); snd(el === 'avatar' ? 'fire' : el, x, z, 0.7, 0.75);
}
function gripOff(u) { if (u.grip) { scene.remove(u.grip.mesh); u.grip = null; } }
/** the player presses the button */
function gripTake(u) {
  if (!eaFree(u) || u.hold || u.xa || u.grip) return; if (S.matchT < (u.gripAt || 0)) return; const el = gripEl(u);
  if (u.energy < GRIPCOST) { toast('Unsur quvvati tugadi, biroz kuting', '#ff9a8a'); return; } const f = C.yaw, x = u.x + Math.sin(f) * 2.4, z = u.z + Math.cos(f) * 2.4; if (el === 'earth' && !dryAt(x, z)) { eaSay(u, 'Toshni quruq yerdan olasiz'); return; }
  u.energy -= GRIPCOST; u.idle = 0; if (u.avatar > 0) u.avRun = true; gripOn(u, el, x, Math.max(groundAt(x, z), WATER) + 0.2, z); gripTell(u, 1); ev('grip', { el });
}
const gripTell = (u, n) => { const g = u.grip; sendG('gr', { i: u.id, n, el: g.el, x: r2(g.x), y: r2(g.y), z: r2(g.z) }); };
/** let go: it flies where the player looks */
function gripThrow(u) {
  const g = u.grip; if (!g) return; gripTell(u, 3); const to = shotPoint(), pow = 0.75 + 0.25 * Math.min(1, g.t), l = g.el === 'avatar' ? EL : [g.el];
  l.forEach((e, i) => { const d = GRIP[e].thr, a = l.length > 1 ? i * 1.571 + g.t * 3 : 0, r = l.length > 1 ? 0.8 : 0, from = V3().set(g.x + Math.cos(C.yaw) * Math.cos(a) * r, g.y + Math.sin(a) * r, g.z - Math.sin(C.yaw) * Math.cos(a) * r), k = l.length > 1 ? 0.5 : 1; launch(u, from, arc(from, to, d), e, { ...d, dmg: d.dmg * k * pow, splash: d.splash * (k < 1 ? 0.8 : 1) }); });
  snd(g.el === 'avatar' ? 'fire' : g.el, g.x, g.z, 0.9, 0.85); gripOff(u); u.gripAt = S.matchT + 0.9; u.fireCd = Math.max(u.fireCd, 0.35); u.ch.cast = 1; u.ch.play(l.length > 1 ? 'air' : l[0], false, 3); S.shake = Math.max(S.shake, 0.2);
}
/** every step, for everybody who holds something */
function gripTick(u, dt) {
  const g = u.grip; if (!g) return; g.t += dt; g.seen += dt; const mine = !u.remote; if (!u.alive || u.nok || u.state !== 'ground' || u.sw > 0 || u.tk || u.ea || S.over || S.freeze > 0 || (mine && (gripEl(u) !== g.el || u.xa || u.hold)) || (!mine && g.seen > 1.5)) { if (mine) { gripTell(u, 4); u.gripAt = S.matchT + 0.9; } FX.burst(g.el === 'avatar' ? 'air' : g.el, g.x, g.y, g.z, 12, 3); return gripOff(u); }
  if (mine) {
    const D = gripDef(g); u.idle = 0; u.energy = Math.max(0, u.energy - 5 * dt); [g.tx, g.ty, g.tz] = gripAim(u, D.far, D.r);
    for (const q of ['x', 'y', 'z']) { const v = 'v' + q, own = q === 'y' ? 0 : u[v]; g[v] += ((g['t' + q] - g[q]) * D.k - (g[v] - own) * D.c) * dt; g[q] += g[v] * dt; }
    const low = Math.max(groundAt(g.x, g.z), WATER) + D.r * 0.6; if (g.y < low) { g.y = low; if (g.vy < 0) g.vy = 0; } gripHit(u, g, D); if ((g.net -= dt) < 0) { g.net = net.relayed() ? 0.14 : 0.08; gripTell(u, 2); }
    if (g.t > 0.32 && (g.drop || g.t > GRIPMAX || u.energy <= 0)) return gripThrow(u);
  } else { const k = 1 - Math.exp(-14 * dt), x = g.x, z = g.z; g.x += (g.tx - g.x) * k; g.y += (g.ty - g.y) * k; g.z += (g.tz - g.z) * k; g.vx = (g.x - x) / dt; g.vz = (g.z - z) / dt; }
  gripLook(u, g, dt);
}
/** a quick swing strikes everybody it passes through and carries them along */
function gripHit(u, g, D) {
  const vx = g.vx - u.vx, vz = g.vz - u.vz, v = Math.hypot(vx, g.vy, vz); if (g.t < 0.25 || v < 5) return; const el = g.el === 'avatar' ? EL[g.n % 4] : g.el, w = Math.min(v, 24), h = Math.hypot(vx, vz) || 1;
  for (const o of targets) {
    if (o === u || !o.alive || o.state === 'drop' || under(o) || (u.team && o.team === u.team) || S.matchT - (g.hit.get(o.id) ?? -9) < 0.7) continue; const tall = o.isMon ? o.d.tall : 1.85; if (g.y + D.r < o.y || g.y - D.r > o.y + tall || Math.hypot(o.x - g.x, o.z - g.z) > D.r + (o.isMon ? o.d.r : 0.45)) continue;
    g.hit.set(o.id, S.matchT); g.n++; damageUnit(o, D.d + w * D.v, u, el); affect(o, u, { burn: D.burn, wet: D.wet, up: D.up, kx: vx / h * D.push * w / 14, kz: vz / h * D.push * w / 14 });
    FX.burst(el, g.x, g.y, g.z, 14, 5); snd(el + 'Hit', g.x, g.z, 0.6, 1.1); snd('body', o.x, o.z, 0.7); if (u.isPlayer) S.shake = Math.max(S.shake, 0.25);
  }
  if (S.matchT - (g.blow ?? -9) > 0.15) { g.blow = S.matchT; blowThings(g.x, g.y, g.z, D.r + 0.5, 3 + w * 0.2, w * 0.05, true, vx * 0.15, vz * 0.15); }
}
function gripLook(u, g, dt) {
  const m = g.mesh, k = Math.min(1, g.t / 0.32), v = Math.hypot(g.vx, g.vz), near = nearCam(g.x, g.z, 70); m.position.set(g.x, g.y, g.z); m.scale.setScalar(0.05 + 0.95 * k * (2 - k));
  const one = (e, o, x, y, z) => {
    if (e === 'earth') { o.children[0].rotation.set(g.t * 0.7, g.t * 1.1 + v * 0.02, 0); for (const c of o.children) if (c.userData.o !== undefined) { const a = c.userData.o * 1.05 + g.t * 2.4; c.position.set(Math.cos(a) * 1.15, Math.sin(a * 2) * 0.3, Math.sin(a) * 1.15); } } else if (e === 'water') { o.rotation.y = g.t * 5; o.children[0].scale.set(0.6, 0.6 + 0.05 * Math.sin(g.t * 11), 0.6); } else if (e === 'air') o.rotation.y = -g.t * 7; if (!near) return;
    if (e === 'fire') { for (let i = 0; i < 2; i++) SP.emit(KIND.flame, x + fr(-0.3, 0.3), y + fr(-0.2, 0.3), z + fr(-0.3, 0.3), g.vx * 0.15, fr(0.6, 2), g.vz * 0.15, 0xffffff, fr(0.25, 0.5), 0.4, 0.75, -1, 1); if (fx() < 0.3) SP.emit(KIND.ember, x, y, z, fr(-2, 2) + g.vx * 0.3, fr(0, 3), fr(-2, 2) + g.vz * 0.3, 0xffffff, fr(0.4, 0.9), 0.04, 0.01, 4, 1); if (v > 7 && y - groundAt(x, z) < 1.7 && (g.sc = (g.sc || 0) - dt) < 0) { g.sc = 0.14; scar(x, z, 1.1, 18); } }
    else if (e === 'water') { if (fx() < 0.3 + v * 0.05) SP.emit(fx() < 0.5 ? KIND.spray : KIND.drop, x + fr(-0.4, 0.4), y + fr(-0.4, 0.3), z + fr(-0.4, 0.4), g.vx * 0.25, fr(-0.5, 0.6), g.vz * 0.25, 0x6aa6bc, fr(0.3, 0.6), 0.1, 0.25, 8, 0.6); }
    else if (e === 'earth') { if (fx() < 0.15 + v * 0.04) SP.emit(KIND.dust, x + fr(-0.4, 0.4), y - 0.4, z + fr(-0.4, 0.4), g.vx * 0.1, -0.4, g.vz * 0.1, 0x9c8a6c, fr(0.5, 0.9), 0.2, 0.7, 0.5, 1.5); }
    else { const a = fx() * 6.28; SP.emit(KIND.wisp, x + Math.cos(a) * 0.9, y + fr(-0.8, 0.9), z + Math.sin(a) * 0.9, -Math.sin(a) * 7 + g.vx * 0.3, 0.5, Math.cos(a) * 7 + g.vz * 0.3, 0xe4f4f0, 0.35, 0.16, 0.35, 0, 1); }
  };
  if (g.el === 'avatar') m.children.forEach((o, i) => { const a = i * 1.571 + g.t * 3, x = Math.cos(a) * 0.95, z = Math.sin(a) * 0.95; o.position.set(x, 0, z); one(EL[i], o, g.x + x, g.y, g.z + z); }); else one(g.el, m, g.x, g.y, g.z);
}
/** news about what another player holds */
function gripHeard(u, d) {
  const n = d.n | 0, el = GRIP[d.el] || d.el === 'avatar' ? d.el : null, x = n0(d.x), y = n0(d.y), z = n0(d.z); if (n > 2) { if (n === 4 && u.grip) FX.burst(u.grip.el === 'avatar' ? 'air' : u.grip.el, u.grip.x, u.grip.y, u.grip.z, 12, 3); return gripOff(u); }
  if (!el || Math.hypot(x - u.x, z - u.z) > 25) return; if (!u.grip || u.grip.el !== el) gripOn(u, el, x, y, z); const g = u.grip; g.tx = x; g.ty = y; g.tz = z; g.seen = 0;
}

// ------------------------------------------------------------------ jumping, four styles ----------------
function jump(u) {
  if (u.tk && !u.remote) return;
  if (!u.remote && u.human) sendG('j', { i: u.id });
  if (u.sw > 0) return; if (u.swim && u.onGround) { u.onGround = false; u.jumps = 1; u.vy = tune.jumpV * (u.el === 'water' ? 1.25 : 0.75); FX.burst('water', u.x, WATER, u.z, 40, 5); snd('stepWater', u.x, u.z, 0.7); return; }
  const el = u.el, av = u.avatar > 0;
  if (u.onGround) {
    u.onGround = false; u.jumps = 1; u.vy = tune.jumpV;
    if (el === 'fire' || av) { FX.ring(u.x, u.z, 0.4, 2.4, ELCOL.fire, 0.35, u.y + 0.1); FX.burst('fire', u.x, u.y + 0.2, u.z, 24, 4); }
    if (el === 'water' || av) { u.vy = tune.jumpV * 1.22; FX.ring(u.x, u.z, 0.4, 3.2, ELCOL.water, 0.5, u.y + 0.1); FX.burst('water', u.x, u.y + 0.3, u.z, 46, 6); }
    if (el === 'earth' && u.pillarCd <= 0) {
      const top = av ? 8 : 5, m = stone(1.95, 5, 1.95); m.position.set(u.x, u.y - 4, u.z); scene.add(m);
      pillars.push({ x: u.x, z: u.z, r: 1.45, base: H(u.x, u.z), top, h: 0, t: 0, mesh: m }); u.pillarCd = av ? 2 : 5; u.vy = 6; u.fallTop = u.y + top; FX.burst('earth', u.x, u.y + 0.3, u.z, 36, 6); FX.ring(u.x, u.z, 0.5, 3.5, ELCOL.earth, 0.4, u.y + 0.1); if (u.isPlayer) { audio.sfx('slam'); S.shake = Math.max(S.shake, 0.35); }
    } else if (el === 'air' || av) { FX.ring(u.x, u.z, 0.3, 2.6, ELCOL.air, 0.35, u.y + 0.1); FX.burst('air', u.x, u.y + 0.2, u.z, 18, 5); }
    if (u.isPlayer && el !== 'earth') audio.play(el === 'water' ? 'water' : el === 'fire' ? 'fire' : 'air', { vol: 0.4 });
    return;
  }
  const fwd = Math.hypot(u.vx, u.vz) > 1 ? Math.atan2(u.vx, u.vz) : u.face;
  if ((el === 'fire' || av) && u.jetCd <= 0 && (u.jumps < 2 || av)) {
    u.jumps++; u.vy = 11.5; u.vx += Math.sin(fwd) * 10; u.vz += Math.cos(fwd) * 10; u.jetCd = av ? 0.3 : 3; u.boost = 0.55;
    FX.ring(u.x, u.z, 0.5, 4, ELCOL.fire, 0.45, u.y); FX.burst('fire', u.x, u.y, u.z, 60, 8); if (u.isPlayer) audio.sfx('fire');
    for (const o of units) if (o !== u && o.alive && o.state === 'ground' && Math.hypot(o.x - u.x, o.z - u.z) < 3.5 && u.y - o.y < 4) damageUnit(o, 14, u, 'fire');
  } else if ((el === 'air' && u.jumps < 2) || (av && u.jumps < 6)) {
    u.jumps++; u.vy = tune.jumpV * 1.05; u.vx += Math.sin(fwd) * 4; u.vz += Math.cos(fwd) * 4; FX.ring(u.x, u.z, 0.3, 2.8, ELCOL.air, 0.4, u.y); FX.burst('air', u.x, u.y, u.z, 30, 7); if (u.isPlayer) audio.sfx('air');
  }
}
/** vertical motion, gliding/surfing, landing effects; holdJump = the jump button is held */
function vertical(u, dt, holdJump) {
  u.jetCd -= dt; u.pillarCd -= dt; u.boost = Math.max(0, (u.boost || 0) - dt);
  const gliderEl = u.el === 'water' || u.el === 'air' || u.avatar > 0, maxG = u.avatar > 0 ? 9 : u.el === 'air' ? 5 : 3.5;
  u.gliding = false;
  if (!u.onGround) {
    u.vy = Math.max(-46, u.vy - tune.gravity * (u.vy < 0 && !u.xa ? 1.4 : 1) * dt); // falling is quicker than rising: bodies have weight
    if (holdJump && gliderEl && u.vy < -0.5 && u.glide < maxG && u.y - groundAt(u.x, u.z) > 0.6) { u.gliding = true; u.glide += dt; u.vy = Math.max(u.vy, u.el === 'air' ? -1.6 : -2.2); }
  }
  u.y += u.vy * dt; u.fallTop = Math.max(u.fallTop, u.y);
  const gr = floorAt(u.x, u.z), wasAir = !u.onGround;
  if (u.y <= gr + (u.onGround && u.vy <= 0 ? 0.45 : 0) && u.vy <= 0.01) {
    const fell = u.fallTop - gr; if (wasAir && fell > 0.6 && !u.swim) { const hard = Math.min(1, -u.vy / 24); if (u.isPlayer) S.dipV = -1 - hard * 4.2; if (hard > 0.55) { u.heavy = 0.12 + hard * 0.14; if (u.isPlayer) S.shake = Math.max(S.shake, hard * 0.4); if (nearCam(u.x, u.z, 50) && depthAt(u) < 0.1) { debris.throw(u.x, gr + 0.1, u.z, 5, 2.4, 0.06); snd('body', u.x, u.z, 0.7, 0.6); } props.blast(u.x, gr + 0.4, u.z, 2.2, 3 * hard); } }
    if (!u.onGround) {
      if (u.el === 'earth' && fell > 3.5) { FX.ring(u.x, u.z, 0.6, 6, ELCOL.earth, 0.5, gr + 0.15); FX.burst('earth', u.x, gr + 0.2, u.z, 50, 8); if (u.isPlayer) { S.shake = 0.7; audio.sfx('slam'); } for (const o of units) if (o !== u && o.alive && o.state === 'ground' && Math.hypot(o.x - u.x, o.z - u.z) < 5) damageUnit(o, 20, u, 'earth'); }
      else if (u.el === 'water' && fell > 2) { FX.ring(u.x, u.z, 0.5, 4.5, ELCOL.water, 0.5, gr + 0.15); FX.burst('water', u.x, gr + 0.2, u.z, 30, 6); for (const o of units) if (o !== u && o.alive && o.state === 'ground' && Math.hypot(o.x - u.x, o.z - u.z) < 3.5) { damageUnit(o, 8, u, 'water'); o.wet = 1; } }
      else if (fell > 0.8 && nearCam(u.x, u.z) && depthAt(u) < 0.1) for (let k = 0; k < 7; k++) { const a = k * 0.9 + fx(); SP.emit(KIND.dust, u.x, gr + 0.08, u.z, Math.cos(a) * 1.9, 0.4, Math.sin(a) * 1.9, 0xa3916f, fr(0.5, 0.9), 0.14, 0.55, 0, 2.6); }
    }
    if (wasAir && fell > 0.7) { if (depthAt(u) > 0.25) { FX.burst('water', u.x, WATER + 0.05, u.z, 60, 6); FX.ring(u.x, u.z, 0.3, 3, 0x9fc4cc, 0.8, WATER, 0.5); snd('waterHit', u.x, u.z, 0.7); } else snd('step', u.x, u.z, 0.6, 0.8); }
    u.y = gr; u.vy = 0; u.onGround = true; u.jumps = 0; u.glide = Math.max(0, u.glide - dt * 3); u.fallTop = gr;
  } else if (u.y > gr + 0.45) u.onGround = false;
  else if (u.y < gr) u.y = gr;
  if (u.gliding) { if (u.el === 'water') { for (let k = 0; k < 3; k++) SP.emit(k ? KIND.spray : KIND.drop, u.x + fr(-0.5, 0.5), u.y - 0.1, u.z + fr(-0.5, 0.5), fr(-1, 1), fr(-3, 0), fr(-1, 1), 0x7fb8cc, 0.6, k ? 0.28 : 0.06, k ? 0.7 : 0.03, 4, 0); } else SP.emit(KIND.wisp, u.x + fr(-1, 1), u.y + fr(0, 1.2), u.z + fr(-1, 1), -u.vx * 0.4, 0.3, -u.vz * 0.4, 0xe4f4f0, 0.4, 0.15, 0.3, 0, 0); }
  if (u.boost > 0) for (let k = 0; k < 3; k++) SP.emit(KIND.flame, u.x + fr(-0.15, 0.15), u.y + 0.1, u.z + fr(-0.15, 0.15), fr(-0.8, 0.8), fr(-7, -3), fr(-0.8, 0.8), 0xffffff, fr(0.25, 0.45), 0.25, 0.7, 0, 1.5);
}
/** shared by the player and bots: move toward the wished velocity, collide, stay out of walls and cliffs */
function moveUnit(u, dt, wx, wz, speed, holdJump) {
  if (u.tk) { [wx, wz, speed] = trickStep(u, dt); holdJump = false; }
  const surf = u.xa && u.xa.k === 'surf'; u.swim = !surf && groundAt(u.x, u.z) < WATER - SWIM + 0.02 && u.y < WATER - SWIM + 0.7; if (u.swim) speed = Math.min(speed * 0.5, tune.swim * (speed > 9 ? 1.4 : 1) * (u.el === 'water' ? 1.35 : 1)); if (u.sw > 0) speed *= 0.35;
  const slow = (u.wet > 0 ? 0.8 : 1) * (u.slow > 0 ? 0.55 : 1), dp = depthAt(u), water = surf ? 1 : 1 - 0.4 * clamp(dp / SWIM, 0, 1), k = 1 - Math.exp(-(u.onGround ? 12 : 2.2) * dt), sp = speed * slow * water * (u.gliding ? 1.35 : 1) * (u.swim ? 1.667 : 1) * (u.avatar > 0 ? 1.2 : 1);
  if (u.onGround || wx || wz) { u.vx += (wx * sp - u.vx) * k; u.vz += (wz * sp - u.vz) * k; }
  if (u.heavy > 0) { u.heavy -= dt; const f = Math.exp(-7 * dt); u.vx *= f; u.vz *= f; } const px = u.x, pz = u.z, blown = !!(u.kx || u.kz); u.x += (u.vx + (u.kx || 0)) * dt; u.z += (u.vz + (u.kz || 0)) * dt;
  resolve(u, riding(u) ? 1.1 : 0.45, u.y + 0.3);
  if (u.onGround && H(u.x, u.z) - u.y > 0.55 && !pillars.length) { u.x = px; u.z = pz; u.vx *= 0.3; u.vz *= 0.3; }
  else if (!u.onGround && H(u.x, u.z) > u.y + 0.8) { u.x = px; u.z = pz; u.vx = u.vz = 0; }
  if (inArena()) { const dx = u.x - ARENA.x, dz = u.z - ARENA.z, d = Math.hypot(dx, dz), m = ARENA.r - 0.6; if (d > m) { u.x = ARENA.x + dx / d * m; u.z = ARENA.z + dz / d * m; } }
  if (blown) weigh(u, dt, px, pz); if (props && nearCam(u.x, u.z, 60)) props.touch(u);
  const r = Math.hypot(u.x, u.z); if (!inArena() && r > ISL * 1.02) { u.x *= ISL * 1.02 / r; u.z *= ISL * 1.02 / r; }
  vertical(u, dt, holdJump);
  // footsteps, wading and strokes
  const v = Math.hypot(u.vx, u.vz), ear = me && ears(), away = me ? Math.hypot(u.x - ear.x, u.z - ear.z) : 99;
  if (u.onGround && v > 0.8 && away < 46) {
    const wade = !u.swim && dp > 0.12;
    if (footstep(u, v, dt) && away < 30) { if (wade || u.swim) FX.ring(u.x, u.z, 0.2, 1.8, 0x88a8b0, 1, WATER, 0.35); else if (v > 5 && !world.weather.wet) SP.emit(KIND.dust, u.x, u.y + 0.08, u.z, fr(-0.4, 0.4), 0.5, fr(-0.4, 0.4), 0x9c8a68, 0.7, 0.12, 0.5, 0, 1); }
    if ((wade || u.swim) && away < 30 && fx() < 0.5) SP.emit(fx() < 0.5 ? KIND.drop : KIND.spray, u.x + fr(-0.5, 0.5) + Math.sin(u.face) * 0.7, WATER + 0.05, u.z + fr(-0.5, 0.5) + Math.cos(u.face) * 0.7, u.vx * 0.3 + fr(-0.7, 0.7), fr(0.8, 2), u.vz * 0.3 + fr(-0.7, 0.7), 0x8fa8ae, 0.45, 0.05, 0.2, 8, 0);
  }
}
function tickUnit(u, dt) {
  if (u.nok) return nokTick(u, dt);
  u.fireCd -= dt; u.abCd -= dt; u.supCd -= dt; u.idle += dt; u.hurtT += dt; u.wet = Math.max(0, u.wet - dt); u.slow = Math.max(0, u.slow - dt); u.swCd = Math.max(0, u.swCd - dt); for (let i = 0; i < 3; i++) u.tkCd[i] = Math.max(0, u.tkCd[i] - dt);
  if (u.lvl >= 2 && u.hurtT > 5) u.hp = Math.min(LV.hp(u), u.hp + 2.5 * dt);
  if (u.poison > 0) { u.poison -= dt; if (fx() < 0.25) glowP.emit(u.x + fr(-0.3, 0.3), u.y + fr(0.5, 1.7), u.z + fr(-0.3, 0.3), 0, 0.8, 0, 0x9fdc40, 0.7, 0.25, 0.05, 0, 0); dot(u, 2.6 * dt, u.poisonBy, 'poison'); u.hurtT = 0; }
  if (u.sw > 0) switchStep(u, dt); if (u.q.length) releaseShots(u, dt);
  if (world.weather.rain > 0.5 && u.burn > 1) u.burn = 1; if (u.swim) u.burn = 0;
  if (u.idle > 0.45) u.energy = Math.min(100, u.energy + tune.energyRegen * (u.avatar > 0 ? 3 : 1) * dt);
  if (u.heal > 0) { u.heal -= dt; u.hp = Math.min(LV.hp(u), u.hp + 11 * dt); if (fx() < 0.3) SP.emit(KIND.drop, u.x + fr(-0.7, 0.7), u.y + fr(0, 1.6), u.z + fr(-0.7, 0.7), 0, 1.4, 0, 0x8fd8ec, 0.7, 0.05, 0.02, 0, 0); }
  if (u.burn > 0) { u.burn -= dt; if (fx() < 0.4) SP.emit(KIND.flame, u.x + fr(-0.25, 0.25), u.y + fr(0.4, 1.6), u.z + fr(-0.25, 0.25), u.vx * 0.5, 1.6, u.vz * 0.5, 0xffffff, 0.4, 0.22, 0.4, -1, 0); dot(u, 3.5 * dt, u.burnBy, 'fire'); }
  if (u.avatar > 0) { if (u.avRun && !(u.isPlayer && P.creator && AD.forever)) u.avatar -= dt; if (!(u.isPlayer && eyes())) for (let k = 0; k < 4; k++) { const a = S.t * 2.8 + k * 1.57, r = 0.68 + Math.sin(S.t * 1.3 + k * 2) * 0.06; glowP.emit(u.x + Math.cos(a) * r, u.y + 1 + Math.sin(S.t * 1.7 + k * 1.57) * 0.45, u.z + Math.sin(a) * r, 0, 0.12, 0, AVCOL[k], 0.5, 0.1, 0.015, 0, 0); } if (u.avatar <= 0) { u.avatar = 0; u.ch.setEl(u.el); EL.forEach((e) => FX.burst(e, u.x, u.y + 1, u.z, 20, 5)); if (u.isPlayer) toast('Avatar holati tugadi', '#fff'); } }
}
function goAvatar(u) {
  if (u.avatar > 0 || !u.alive || u.sw > 0 || u.state !== 'ground') return;
  if (!u.remote && !(u.isPlayer && P.creator) && score(u) < u.avNeed) { if (u.isPlayer) toast(`Avatar uchun yana ${u.avNeed - score(u)} ta raqibni yenging`, '#ddd'); return; }
  u.avFrom = score(u); u.avNeed = u.avFrom + 6; u.avSaid = false; u.avRun = false; u.ch.setEl('avatar'); u.avatar = tune.avatarTime; u.energy = 100; u.abCd = 0; u.hp = Math.min(LV.hp(u), u.hp + 30);
  EL.forEach((e, i) => { FX.ring(u.x, u.z, 0.5, 5 + i * 2.2, ELCOL[e], 0.5 + i * 0.15, u.y + 0.2 + i * 0.1); FX.burst(e, u.x, u.y + 1, u.z, 40, 9); });
  FX.pillar(u.x, u.z, 0xffffff, 22, 0.8, 0.9, u.y);
  for (const o of targets) if (o !== u && o.alive && o.state === 'ground') { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < 9) { damageUnit(o, 20, u, u.el); affect(o, u, { kx: (o.x - u.x) / (d || 1) * 16, kz: (o.z - u.z) / (d || 1) * 16, up: 5 }); } }
  if (u.isPlayer) { S.avatars = (S.avatars || 0) + 1; S.shake = 1; banner('AVATAR HOLATI', "To'rt unsur birlashdi. Vaqt birinchi otishdan boshlanadi", 3); audio.sfx('roar'); } ev('avatar', { who: u.name });
}

// ------------------------------------------------------------------ comet drop --------------------------
function dropStep(u, dt, wx, wz, dive) {
  const spd = dive ? 48 : 22, hs = dive ? 48 : 32;
  u.vx += (wx * hs - u.vx) * (1 - Math.exp(-3 * dt)); u.vz += (wz * hs - u.vz) * (1 - Math.exp(-3 * dt)); u.vy += (-spd - u.vy) * (1 - Math.exp(-2.5 * dt));
  u.x += u.vx * dt; u.y += u.vy * dt; u.z += u.vz * dt;
  const r = Math.hypot(u.x, u.z); if (r > ISL) { u.x *= ISL / r; u.z *= ISL / r; }
  if (u.isPlayer && u.el !== 'earth') FX.spark(u.el, u.x + fr(-1, 1), u.y + fr(0, 2), u.z + fr(-1, 1), 1, 2); const c = ELCOL[u.el], n = u.isPlayer ? 1 : 1; for (let k = 0; k < n; k++) glowP.emit(u.x + fr(-1.2, 1.2), u.y + fr(0.5, 3), u.z + fr(-1.2, 1.2), fr(-2, 2), fr(4, 12), fr(-2, 2), c, u.isPlayer ? fr(0.25, 0.5) : fr(0.8, 1.4), u.isPlayer ? fr(0.3, 0.7) : fr(1.6, 2.8), 0.1, 0, 0.5);
  if (u.y <= floorAt(u.x, u.z) + 1.2) land(u);
}

// ------------------------------------------------------------------ player -------------------------------
const camDir = () => new G.Vector3(Math.sin(C.yaw) * Math.cos(C.pitch), Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch));
function aimPoint() {
  const o = camera.position, d = camDir(); let t = 6; S.onFoe = false; S.foe = null;
  for (; t < 130; t += 2) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < H(x, z) || y < WATER || solidAt(x, y, z)) break; let hit = false; for (const u of targets) if (u !== me && u.alive && u.state === 'ground' && !under(u) && Math.hypot(u.x - x, u.z - z) < (u.isMon ? u.d.r + 0.5 : 1.1) && y > u.y - 0.2 && y < u.y + (u.isMon ? u.d.tall : 2)) { hit = true; S.onFoe = u.isMon || !me.team || u.team !== me.team; S.foe = u; break; } if (hit) break; }
  return new G.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
}
/** where the player's shot goes: the enemy under or right beside the crosshair, as he stands now; with nobody there, the crosshair itself */
function shotPoint() {
  const p = aimPoint(), o = camera.position, d = camDir(); let f = S.onFoe ? S.foe : null, best = isTouch ? 0.17 : 0.11;
  if (!f && !S.foe) for (const u of targets) {
    if (u === me || !u.alive || u.state !== 'ground' || under(u) || (!u.isMon && me.team && u.team === me.team) || (S.mode === 'park' && !parkOk(u, me))) continue;
    const x = u.x - o.x, y = u.y + (u.isMon ? u.d.tall * 0.55 : 1.1) - o.y, z = u.z - o.z, l = Math.hypot(x, y, z); if (l > 85 || x * d.x + y * d.y + z * d.z <= 0) continue;
    const a = Math.acos(clamp((x * d.x + y * d.y + z * d.z) / l, -1, 1)); if (a >= best || (l > 22 && a * l > 3.2) || !sees(me, u)) continue; best = a; f = u;
  }
  if (!f) return p; const tall = f.isMon ? f.d.tall : f.crouch ? 1.35 : 1.85, k = Math.hypot(f.x - o.x, f.z - o.z) / (Math.hypot(d.x, d.z) || 1);
  return p.set(f.x, S.onFoe ? clamp(o.y + d.y * k, f.y + 0.35, f.y + tall - 0.1) : f.y + tall * 0.6, f.z);
}
function wish() {
  let iz = (input.held('KeyW') ? 1 : 0) - (input.held('KeyS') ? 1 : 0) + input.axisZ, ix = (input.held('KeyD') ? 1 : 0) - (input.held('KeyA') ? 1 : 0) + input.axisX;
  const fx_ = Math.sin(C.yaw), fz_ = Math.cos(C.yaw), wx = fx_ * iz - fz_ * ix, wz = fz_ * iz + fx_ * ix, l = Math.hypot(wx, wz);
  return l > 0.08 ? [wx / Math.max(1, l), wz / Math.max(1, l), iz] : [0, 0, 0];
}
/** the creator starts every match with everything open: top level, all four elements, no wait between them */
function openAll(u) { if (u.lvl < LV.max) { u.lvl = LV.max; u.xp = 0; if (u.alive) u.hp = LV.hp(u); } if (u.els.length < 4) u.els = [u.own, ...EL.filter((e) => e !== u.own)]; u.swCd = 0; }
function updatePlayer(dt) {
  if (P.creator) openAll(me);
  const u = me;
  // look
  const sen = tune.sens * P.set.sens; if (P.set.invert) input.dy = -input.dy;
  C.yaw -= input.dx * sen + ((input.held('ArrowRight') ? 1 : 0) - (input.held('ArrowLeft') ? 1 : 0)) * 2.2 * dt;
  C.pitch = clamp(C.pitch - input.dy * sen + ((input.held('ArrowUp') ? 1 : 0) - (input.held('ArrowDown') ? 1 : 0)) * 1.3 * dt, -1.2, 0.9); input.dx = input.dy = 0;
  if (!u.alive) { if (S.specT <= 0 && !S.over) { const l = watchable(), i = l.indexOf(viewed()), go = (input.pressed('Mouse0') || input.pressed('KeyD') || input.pressed('ArrowRight') ? 1 : 0) - (input.pressed('Mouse2') || input.pressed('KeyA') || input.pressed('ArrowLeft') ? 1 : 0); if (go && l.length > 1) { S.spec = l[(i + go + l.length) % l.length]; audio.sfx('ui'); } } return; }
  if (u.nok) { const [mx, mz] = wish(); tickUnit(u, dt); if (!u.alive) return; for (const c of ['Space', 'KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyH', 'KeyN', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4']) input.hit.delete(c); u.aimT = 0; const held = S.matchT - u.rvT < 0.4; if (mx || mz) u.face = angLerp(u.face, Math.atan2(mx, mz), 1 - Math.exp(-7 * dt)); if (input.pressed('KeyG')) { mark(u.x, u.y, u.z, P.nick); sendG('pg', { x: r2(u.x), y: r2(u.y), z: r2(u.z) }); } return moveUnit(u, dt, held ? 0 : mx, held ? 0 : mz, 1.5, false); }
  for (let i = 0; i < 4; i++) if (input.pressed('Digit' + (i + 1))) setEl(EL[i]);
  if (input.wheel) { if (u.els.length > 1) setEl(u.els[(u.els.indexOf(u.el) + 1) % u.els.length]); input.wheel = 0; }
  let [wx, wz, fw] = S.freeze > 0 ? [0, 0, 0] : wish();
  if (S.freeze > 0) { for (const c of ['Space', 'KeyE', 'KeyQ', 'KeyR', 'KeyF', 'KeyH', 'KeyN', 'KeyJ', 'Mouse0']) input.hit.delete(c); }
  if (u.state === 'drop') { const dive = input.held('ShiftLeft') || input.held('ShiftRight') || input.held('Space'); dropStep(u, dt, wx, wz, dive); u.face = u.yaw = C.yaw; return; }
  tickUnit(u, dt); if (!u.alive) return;
  const fallen = u.team && !u.tk && u.sw <= 0 ? nokMate(u, 2.6) : null; S.near = fallen; if (fallen) { input.hit.delete('KeyF'); if (lifting(u, fallen, dt, input.held('KeyF'))) { u.aimT = 0; return moveUnit(u, dt, 0, 0, 0, false); } } else lifting(u, null, dt, false);
  if (!(P.creator && AD.fly) && (input.pressed('KeyC') || input.pressed('ControlLeft'))) u.crouch = !u.crouch; if (u.swim) u.crouch = false;
  if (u.ea) return earthDrive(u, dt, wx, wz); earthKeys(u); if (u.ea) return;
  if (u.xa) { if (u.xa.k === 'fly') input.hit.delete('Space'); else if (u.xa.k !== 'spray' && !wx && !wz) { wx = Math.sin(u.face); wz = Math.cos(u.face); } flyStep(u, dt, input.held('Space')); }
  if (input.pressed('Space') && !(P.creator && AD.fly)) { u.crouch = false; jump(u); }
  if (input.pressed('KeyR')) goAvatar(u); if (input.pressed('KeyG')) { const p = aimPoint(); mark(p.x, p.y, p.z, P.nick); sendG('pg', { x: r2(p.x), y: r2(p.y), z: r2(p.z) }); }
  if (input.pressed('Mouse2')) gripTake(u); if (u.grip) { if (!input.held('Mouse2') || input.pressed('Mouse0') || input.pressed('KeyJ')) u.grip.drop = true; }
  const firing = S.freeze <= 0 && (input.held('Mouse0') || input.held('KeyJ')) && u.sw <= 0 && !u.tk && !u.hold && !u.grip && !(u.xa && u.xa.k === 'spray');
  const sprint = (input.held('ShiftLeft') || input.held('ShiftRight') || S.sprintOn) && fw > 0 && !firing && !u.grip && !u.crouch;
  const pow = P.creator ? AD : {}, speed = u.xa ? XSPD[u.xa.k] : (u.crouch ? tune.crouch : sprint ? tune.sprint : tune.run) * (u.hold ? 0.75 : 1) * (pow.fast ? 2.4 : 1);
  if (pow.power) { u.energy = 100; u.abCd = Math.min(u.abCd, 0); u.supCd = Math.min(u.supCd, 0); u.swCd = 0; u.tkCd.fill(0); } if (pow.fly) { u.vy = tune.gravity * dt + (input.held('Space') ? 11 : input.held('KeyC') ? -11 : 0); u.fallTop = u.y; if (input.held('Space')) u.onGround = false; }
  moveUnit(u, dt, wx, wz, speed, input.held('Space'));
  if (firing || u.grip || eyes()) u.face = C.yaw; else if (wx || wz) u.face = angLerp(u.face, Math.atan2(wx, wz), 1 - Math.exp(-14 * dt));
  u.aimT = firing || u.grip || (u.xa && u.xa.k === 'spray') ? 0.6 : Math.max(0, (u.aimT || 0) - dt); if (u.aimT > 0) u.face = C.yaw; if (u.tk) u.face = u.tk.f;
  if (u.hold) { u.aimT = 0.6; if (input.pressed('Mouse0') || input.pressed('KeyJ')) throwBig(u); }
  else if (firing && u.fireCd <= 0) {
    const el = u.avatar > 0 ? EL[(S.shot = (S.shot || 0) + 1) % 4] : u.el, d = ELDEF[el];
    if (shoot(u, shotPoint(), el)) { u.fireCd = 1 / (d.rate * (u.avatar > 0 ? 1.4 : 1)); S.kick = (S.kick || 0) + (el === 'earth' ? 0.03 : el === 'fire' ? 0.016 : 0.004); }
    else if (!S.dryT || S.t - S.dryT > 0.8) { S.dryT = S.t; toast('Unsur quvvati tugadi, biroz kuting', '#ff9a8a'); }
  }
  if (input.pressed('KeyQ')) superPower(u, shotPoint().sub(muzzle(u, V3())));
  const box = loot.find((l) => !l.taken && l.kind === 'crate' && l.el && l.el !== u.own && !u.els.includes(l.el) && Math.hypot(l.x - u.x, l.z - u.z) < 3); u.nearBox = box || loot.find((l) => l.taken && l.el && l.el !== u.own && !u.els.includes(l.el) && Math.hypot(l.x - u.x, l.z - u.z) < 3); if (u.nearBox && input.pressed('KeyF')) { steal(u, u.nearBox.el, u.nearBox.who, true); u.nearBox.el = null; input.hit.delete('KeyF'); }
  for (let i = 0; i < 3; i++) if (input.pressed('Key' + TKEY[i]) && !trick(u, i, trickYaw(u)) && !u.tk && u.tkCd[i] > 0) toast(`${TRICKS[u.el + TKEY[i]].n}: ${Math.ceil(u.tkCd[i])} soniya`, '#ddd');
  // while the player shoots at somebody near, a technique comes by itself now and then
  if (firing && P.set.auto && S.mode !== 'tut' && !u.tk && (S.autoT = (S.autoT ?? 1.5) - dt) < 0) { const o = nearFoe(u, 10.5), l = !o ? [] : o.d < 3.2 ? [0, 2, 1] : o.d < 5.4 ? [2, 1] : [1], s = l.find((i) => u.tkCd[i] <= 0); if (o && s !== undefined && trick(u, s, o.a)) S.autoT = fr(3, 5.5); else S.autoT = 0.3; }
  if (input.pressed('KeyE')) { if (!ability(u, aimPoint()) && u.abCd > 0) toast(`${ABIL[u.el]}: ${Math.ceil(u.abCd)} soniya`, '#ddd'); }
  for (const l of loot) if (!l.taken && (l.x - u.x) ** 2 + (l.z - u.z) ** 2 < 3.2 && Math.abs(l.y - u.y) < 2.5) takeLoot(u, l);
}
/** a technique goes where the camera looks, and turns by itself to an enemy who is close to that line */
const trickYaw = (u) => { const o = nearFoe(u, 9); return o ? o.a : C.yaw; };
function nearFoe(u, bd) { let best = null; for (const o of targets) { if (o === u || !o.alive || o.state === 'drop' || under(o) || (u.team && o.team === u.team)) continue; const d = Math.hypot(o.x - u.x, o.z - u.z), a = Math.atan2(o.x - u.x, o.z - u.z); if (d < bd && Math.abs(o.y - u.y) < 3 && Math.abs(angDiff(a, C.yaw)) < 0.6) { bd = d; best = { a, d }; } } return best; }
/** changing element is a short ritual: a hit breaks it, and it can be done again after 30 seconds */
function setEl(el) {
  const u = me; if (!u || u.el === el || !u.alive || u.sw > 0 || u.tk || u.ea || u.xa) return; if (u.hold) { scene.remove(u.hold.mesh); u.hold = null; }
  if (u.avatar > 0) return toast('Avatar holatida to‘rttala unsur birga ishlaydi', '#ddd');
  if (!u.els.includes(el)) return toast(`${ELNAME[el]} yopiq: shu unsurli o‘yinchini yenging`, '#ddd');
  if (u.state !== 'ground') return; if (u.swCd > 0) return toast(`Almashtirish: ${Math.ceil(u.swCd)} soniyadan keyin`, '#ddd');
  u.sw = 0.001; u.swTo = el; audio.play('shift', { vol: 0.6 }); ev('switch', { el });
}
function switchStep(u, dt) {
  u.sw += dt / tune.switchTime; const p = Math.min(1, u.sw), a = p * 15, rad = 1.25 * (1 - p * 0.55);
  for (let k = 0; k < 6; k++) { const w = a + k * Math.PI / 3, e = k % 2 ? u.swTo : u.el, c = ELCOL[e]; const kk = k % 2 ? 0.12 + p * 0.3 : 0.4 - p * 0.28; SP.emit({ fire: KIND.flame, water: KIND.spray, earth: KIND.dust, air: KIND.wisp }[e], u.x + Math.cos(w) * rad, u.y + 0.2 + p * 1.9 + Math.sin(a * 0.7 + k) * 0.25, u.z + Math.sin(w) * rad, -Math.sin(w) * 3, 1.2, Math.cos(w) * 3, e === 'fire' || e === 'air' ? 0xffffff : e === 'water' ? 0x6aa6bc : 0x9c8a6c, 0.45, kk, kk * 1.5, 0, 1); }
  if (u.sw < 1) return; const el = u.swTo; u.sw = 0; u.el = el; u.swCd = tune.switchCd; u.ch.setEl(el);
  FX.burst(el, u.x, u.y + 1, u.z, 70, 7); FX.pillar(u.x, u.z, ELCOL[el], 5, 0.6, 0.8, u.y); snd(el + 'Hit', u.x, u.z, 0.55, 1.1); if (u.isPlayer) { markEl(el); toast(ELJUMP[el], hex(ELCOL[el])); S.shake = Math.max(S.shake, 0.25); } ev('el', { el });
}
function cancelSwitch(u) { u.sw = 0; u.swTo = null; u.swCd = tune.switchCd; FX.colorBurst(0xffffff, u.x, u.y + 1.2, u.z, 24, 4, 0.4, 0.3, 4); if (u.isPlayer) { toast('Almashtirish buzildi! 30 soniyadan keyin urinib ko‘ring', '#ff9a8a'); audio.play('airHit', { vol: 0.6 }); } ev('switchCancel', {}); }
const markEl = (el) => { document.querySelectorAll('.elbtn,.pick').forEach((b) => b.classList.toggle('on', b.dataset.el === el)); };

// ------------------------------------------------------------------ bots ---------------------------------
function sees(a, b) {
  const ay = a.y + 1.6, by = b.y + 1.2, d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(d / 3));
  for (let i = 1; i < n; i++) { const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = ay + (by - ay) * t; if (H(x, z) > y || solidAt(x, y, z)) return false; }
  return true;
}
function botThink(u) {
  const ai = u.ai, sight = tune.botSight * (S.hard ? 1.25 : 1);
  let best = null, bd = 1e9;
  if (S.mode === 'park') { ai.goZone = !PK.inside(u, 3); if (ai.goZone || Math.hypot(ai.tx - u.x, ai.tz - u.z) < 3 || ai.stuck > 2 || !PK.inside({ x: ai.tx, z: ai.tz }, 3)) { ai.stuck = 0; ai.tx = rr(-0.7, 0.7) * PK.HALF; ai.tz = rr(-0.7, 0.7) * PK.HALF; } }
  for (const o of targets) { if (S.mode === 'park' && !parkOk(o, u)) continue; if (o === u || !o.alive || o.state === 'drop' || under(o) || (u.team && o.team === u.team) || (o.nok && Math.hypot(o.x - u.x, o.z - u.z) > 5) || (o.isMon && o.foe !== u && Math.hypot(o.x - u.x, o.z - u.z) > 24)) continue; const d = Math.hypot(o.x - u.x, o.z - u.z); const lim = o === ai.foe ? sight * 1.5 : sight * (o.crouch ? 0.6 : 1); if (d < lim && d < bd && sees(u, o)) { best = o; bd = d; } }
  if (best !== ai.foe) ai.seeT = 0; ai.foe = best; if (S.mode === 'park') return;
  if (S.mode === 'duel') { ai.goZone = Z.state === 'shrink' && Math.hypot(u.x - Z.x, u.z - Z.z) > Z.r - 4; ai.tx = ARENA.x + rr(-5, 5); ai.tz = ARENA.z + rr(-5, 5); return; }
  const out = Math.hypot(u.x - Z.tx, u.z - Z.tz) > Z.tr * 0.85 && (Z.state === 'shrink' || Z.t > 12) || Math.hypot(u.x - Z.x, u.z - Z.z) > Z.r - 6;
  if (out) { ai.tx = Z.tx + rr(-0.5, 0.5) * Z.tr; ai.tz = Z.tz + rr(-0.5, 0.5) * Z.tr; ai.goZone = true; return; }
  ai.goZone = false;
  if (Math.hypot(ai.tx - u.x, ai.tz - u.z) < 3 || ai.stuck > 2) {
    ai.stuck = 0; let l = null, ld = 55 * 55;
    for (const it of loot) { if (it.taken || (it.kind === 'heal' && u.hp > 85) || H(it.x, it.z) < -0.8 || (it.kind === 'armor' && u.armor > 70)) continue; const d = (it.x - u.x) ** 2 + (it.z - u.z) ** 2; if (d < ld && rng() < 0.6) { l = it; ld = d; } }
    if (S.mode === 'team' && (!l || rng() < 0.5)) { let e = null, ed = 1e9; for (const o of units) if (o.alive && o.team !== u.team) { const d = Math.hypot(o.x - u.x, o.z - u.z); if (d < ed) { ed = d; e = o; } } if (e) { ai.tx = e.x + rr(-12, 12); ai.tz = e.z + rr(-12, 12); return; } }
    if (l) { ai.tx = l.x; ai.tz = l.z; } else { const a = rng() * 6.28, d = 20 + rng() * 70; ai.tx = u.x + Math.cos(a) * d; ai.tz = u.z + Math.sin(a) * d; if (H(ai.tx, ai.tz) < 1 || Math.hypot(ai.tx - Z.tx, ai.tz - Z.tz) > Z.tr) { ai.tx = Z.tx + rr(-0.6, 0.6) * Z.tr; ai.tz = Z.tz + rr(-0.6, 0.6) * Z.tr; } }
  }
}
function updateBot(u, dt) {
  const ai = u.ai; if (S.freeze > 0) return; if (ai.dummy) { tickUnit(u, dt); return moveUnit(u, dt, 0, 0, 0, false); }
  if (u.nok) { tickUnit(u, dt); if (!u.alive) return; const q = units.find((o) => o !== u && o.alive && !o.nok && o.team === u.team), d = q ? Math.hypot(q.x - u.x, q.z - u.z) : 0, go = d > 3 && S.matchT - u.rvT > 0.4; if (go) u.face = angLerp(u.face, Math.atan2(q.x - u.x, q.z - u.z), 1 - Math.exp(-5 * dt)); return moveUnit(u, dt, go ? (q.x - u.x) / d : 0, go ? (q.z - u.z) / d : 0, 1.1, false); }
  if (u.state === 'drop') { const dx = ai.tx - u.x, dz = ai.tz - u.z, d = Math.hypot(dx, dz) || 1; dropStep(u, dt, d > 3 ? dx / d : 0, d > 3 ? dz / d : 0, false); u.face = Math.atan2(dx, dz); return; }
  tickUnit(u, dt); if (!u.alive) return;
  ai.think -= dt; if (ai.think <= 0) { ai.think = 0.35 + rng() * 0.25; botThink(u); if (Math.hypot(u.x - ai.px, u.z - ai.pz) < 0.6) ai.stuck++; else ai.stuck = 0; ai.px = u.x; ai.pz = u.z; if (rng() < 0.15) ai.strafe = -ai.strafe; if (ai.stuck > 1 && u.onGround) jump(u); }
  if (botEarth(u, dt)) return; if (u.team && !u.tk && u.onGround && !ai.goZone && botHelp(u, dt)) return;
  const f = ai.foe && ai.foe.alive ? ai.foe : null; let wx = 0, wz = 0, speed = tune.run * 0.85;
  if (f) {
    const dx = f.x - u.x, dz = f.z - u.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d; ai.seeT += dt; u.face = angLerp(u.face, Math.atan2(dx, dz), 1 - Math.exp(-9 * dt));
    const close = u.tkCd[0] <= 0 || u.tkCd[2] <= 0; ai.rush = Math.max(0, (ai.rush || 0) - dt); if (!close) ai.rush = 0; else if (!ai.rush && d < 21 && u.hp > 35 && rng() < (S.hard ? 0.01 : 0.006)) ai.rush = 3.5;
    const want = u.el === 'earth' ? 22 : 16, rad = ai.rush > 0 ? (d > 2.4 ? 1 : 0) : d > want + 6 ? 1 : d < want - 6 ? -0.8 : 0; wx = nx * rad - nz * ai.strafe * 0.8; wz = nz * rad + nx * ai.strafe * 0.8; speed = tune.run * 0.7;
    if (ai.goZone) { const zx = ai.tx - u.x, zz = ai.tz - u.z, zl = Math.hypot(zx, zz) || 1; wx = zx / zl; wz = zz / zl; speed = tune.run; }
    if (ai.seeT > (S.hard ? 0.45 : 0.9) && u.fireCd <= 0 && !u.tk && S.matchT - (u.landedAt || 0) > 10) {
      const d0 = ELDEF[u.el], err = Math.min(0.45, tune.botAim * (S.hard ? 0.6 : 1) * (0.6 + d / 60) * d); // where he stands now, not where he runs to
      const to = new G.Vector3(f.x + rr(-err, err), f.y + (f.isMon ? f.d.tall * 0.55 : 1.1) + rr(-err, err) * 0.4, f.z + rr(-err, err));
      if (shoot(u, to, u.el)) u.fireCd = 1 / (d0.rate * (S.hard ? 0.6 : 0.42)) + rng() * 0.3; else u.fireCd = 1;
    }
    if (!u.tk && ai.seeT > 0.6 && Math.abs(f.y - u.y) < 2.5 && S.matchT - (u.landedAt || 0) > 10) { const y = Math.atan2(dx, dz), p = S.hard ? 0.07 : 0.035; if (d < 3 && rng() < p) trick(u, 0, y); else if (d < 5.2 && rng() < p * 0.6) trick(u, 2, y); else if (d > 4 && d < 8.5 && rng() < p * 0.5) trick(u, 1, y); }
    if (u.abCd <= 0 && d < 28 && ai.seeT > 1.2 && rng() < (S.hard ? 0.04 : 0.02)) { if (u.el !== 'water' || u.hp < 70) ability(u, new G.Vector3(f.x, f.y, f.z)); }
    if (u.lvl >= 3 && u.supCd <= 0 && d < 20 && ai.seeT > 1.5 && rng() < (S.hard ? 0.025 : 0.01)) superPower(u, new G.Vector3(dx, f.y - u.y, dz));
    if (u.onGround && rng() < 0.006) jump(u); else if (!u.onGround && u.vy < 1 && rng() < 0.03) jump(u);
  } else {
    const dx = ai.tx - u.x, dz = ai.tz - u.z, d = Math.hypot(dx, dz); if (d > 1) { wx = dx / d; wz = dz / d; u.face = angLerp(u.face, Math.atan2(wx, wz), 1 - Math.exp(-8 * dt)); }
    if (u.el === 'water' && u.hp < 55 && u.abCd <= 0) ability(u, new G.Vector3(u.x + 1, u.y, u.z));
  }
  if (score(u) >= u.avNeed && f && u.avatar <= 0) goAvatar(u);
  moveUnit(u, dt, wx, wz, speed, !u.onGround && u.vy < 0 && (u.el === 'air' || u.el === 'water'));
  for (const l of loot) if (!l.taken && (l.x - u.x) ** 2 + (l.z - u.z) ** 2 < 2.6) takeLoot(u, l);
}

// ------------------------------------------------------------------ monsters ----------------------------
function addMonster(kind, x, z) {
  const d = BEAST[kind], b = makeBeast(kind); scene.add(b.root);
  const m = { id: ++uid, isMon: true, kind, d, b, name: d.name, el: d.el, x, z, y: Math.max(H(x, z), WATER - 0.4) + (d.fly || 0), ox: x, oz: z, oy: 0, vx: 0, vy: 0, vz: 0, hx: x, hz: z, tx: x, tz: z, face: rng() * 6.28, hp: d.hp, alive: true, state: 'ground', foe: null, wake: 0, think: rng(), atk: 0, move: '', cdM: 0, cdR: 2 + rng() * 2, deadT: 0, burn: 0, wet: 0, slow: 0, kills: 0, id2: 0, sayT: 4 + rng() * 9, avatar: 0 };
  mons.push(m); return m;
}
function monSpot(min, max, far = 0) { for (let k = 0; k < 40; k++) { const a = rng() * 6.28, r = Math.sqrt(rng()) * ISL * 0.78, x = Math.cos(a) * r, z = Math.sin(a) * r, h = H(x, z); if (h > min && h < max && !solidAt(x, h + 0.5, z) && (!far || Math.hypot(x - me.x, z - me.z) > far)) return [x, z]; } return [60, 60]; }
function spawnMonsters() { const n = S.md.monsters ?? tune.monsters; for (let i = 0; mons.length < n; i++) { const k = ['wolf', 'golem', 'spider', 'wyvern'][i % 4], [x, z] = monSpot(k === 'golem' ? 9 : 2.5, k === 'spider' ? 24 : 60); addMonster(k, x, z); if (k === 'wolf' && mons.length < n) addMonster(k, x + 3, z + 2); } S.monT = 40; }
function killMon(m, by) { if (!m.alive) return; const k = rng() < 0.7 ? (m.kind === 'golem' ? 'armor' : rng() < 0.5 ? 'heal' : 'core') : ''; sendG('mk', { i: m.id, by: by ? by.id : 0, l: k }); monFall(m, by, k); }
function monFall(m, by, k) {
  m.alive = false; m.hp = 0; m.deadT = 0; m.atk = 0; snd(m.kind, m.x, m.z, 0.8, 0.8); FX.colorBurst(ELCOL[m.el], m.x, m.y + m.d.tall * 0.5, m.z, 50, 6, 1, 0.5, 3); FX.colorBurst(0x4a4038, m.x, m.y + 0.6, m.z, 14, 3, 1.4, 1.6, -0.5, true);
  if (by && !by.isMon) { by.mkills++; if (by.isPlayer) { S.mkills = by.mkills; toast(`${m.name} yengildi!  +${m.d.xp} tajriba`, '#ffd24a'); } if (!by.remote) { gainXp(by, m.d.xp); checkAvatar(by); } } if (k) placeLoot(m.x + 1, m.z + 0.6, k).id = 'm' + m.id; ev('monster', { kind: m.kind, by: by ? by.name : '' });
}
function monHit(m, a) { // the moment an attack lands
  const f = m.foe, d = m.d, sx = Math.sin(m.face), sz = Math.cos(m.face);
  if (m.move === 'melee') {
    const x = m.x + sx * a.range * 0.55, z = m.z + sz * a.range * 0.55, gy = H(x, z); snd(m.kind === 'golem' ? 'earthHit' : 'bite', x, z, 0.9);
    if (m.kind === 'golem') { FX.ring(x, z, 0.8, a.area * 1.15, ELCOL.earth, 0.6, gy + 0.15); FX.burst('earth', x, gy + 0.3, z, 50, 9); FX.colorBurst(0x7d6c55, x, gy + 0.4, z, 24, 5, 1.4, 1.7, -0.4, true); if (me) S.shake = Math.max(S.shake, 0.8 * (1 - Math.hypot(me.x - x, me.z - z) / 26)); }
    for (const u of units) if (u.alive && u.state === 'ground' && Math.hypot(u.x - x, u.z - z) < a.area && Math.abs(u.y - (m.fly ? u.y : m.y)) < 3) { damageUnit(u, a.dmg, m, d.el); const k = m.kind === 'golem' ? 9 : 5, l = Math.hypot(u.x - m.x, u.z - m.z) || 1; if (!u.remote) shove(u, (u.x - m.x) / l * k, (u.z - m.z) / l * k); if (m.kind === 'golem') { u.vy = 5; u.onGround = false; } if (m.kind === 'wolf') { u.burn = 1.5; u.burnBy = m; } if (m.kind === 'spider') { u.poison = 3; u.poisonBy = m; } }
  } else if (f) {
    const o = new G.Vector3(m.x + sx * 0.9, m.y + (m.kind === 'golem' ? 2.9 : m.kind === 'wyvern' ? 1.9 : 0.8), m.z + sz * 0.9), P = { golem: { dmg: 26, splash: 3.6, spd: 27, grav: 14, r: 0.75 }, spider: { dmg: 9, splash: 2, spd: 24, grav: 9, r: 0.3 }, wyvern: { dmg: 12, splash: 0, spd: 44, grav: 0, r: 0.42 } }[m.kind], dist = Math.hypot(f.x - o.x, f.z - o.z), t = dist / P.spd;
    const v = new G.Vector3(f.x - o.x, 0, f.z - o.z).normalize().multiplyScalar(P.spd); v.y = (f.y + 0.9 - o.y) / Math.max(0.05, t) + 0.5 * P.grav * t; const el = m.kind === 'spider' ? 'poison' : d.el;
    for (const s of m.kind === 'wyvern' ? [-0.12, 0, 0.12] : [0]) launch(m, o, v.clone().applyAxisAngle(new G.Vector3(0, 1, 0), s), el, P); snd(m.kind === 'spider' ? 'water' : d.el, m.x, m.z, 0.7, 0.8);
  }
}
function updateMon(m, dt) {
  const d = m.d; m.cdM -= dt; m.cdR -= dt; m.think -= dt; m.wake -= dt; m.slow = Math.max(0, m.slow - dt); if (m.burn > 0 && d.el !== 'fire') { m.burn -= dt; dot(m, 3 * dt, m.burnBy, 'fire'); if (!m.alive) return; if (fx() < 0.4) glowP.emit(m.x + fr(-0.5, 0.5), m.y + fr(0.3, d.tall), m.z + fr(-0.5, 0.5), 0, 2, 0, 0xff6a1a, 0.45, 0.5, 0.05, -1, 0); }
  if (d.el === 'fire' && fx() < 0.3) glowP.emit(m.x + fr(-0.3, 0.3), m.y + fr(0.7, 1.2), m.z + fr(-0.3, 0.3), 0, fr(0.6, 1.6), 0, fx() < 0.5 ? 0xff6a1a : 0xffa040, 0.6, 0.14, 0.03, -1, 0);
  if (m.think <= 0) {
    m.think = 0.3 + rng() * 0.2; let best = null, bd = 1e9; for (const u of units) { if (!u.alive || u.state !== 'ground' || under(u)) continue; const q = Math.hypot(u.x - m.x, u.z - m.z), lim = (u === m.foe ? 1.7 : 1) * d.sight * (u.crouch ? 0.6 : 1) * (m.wake > 0 ? 1.8 : 1); if ((m.hunt || q < lim) && q < bd && (m.hunt || sees({ x: m.x, y: m.y, z: m.z }, u))) { best = u; bd = q; } }
    if (!m.hunt && Math.hypot(m.x - m.hx, m.z - m.hz) > 95 && m.wake <= 0) best = null; if (best && !m.foe) { snd(m.kind, m.x, m.z, 0.9); if (best.isPlayer) S.monWarn = S.t; } m.foe = best;
    if (!best && (Math.hypot(m.tx - m.x, m.tz - m.z) < 2 || rng() < 0.03)) { const a = rng() * 6.28, r = rng() * 22; m.tx = m.hx + Math.cos(a) * r; m.tz = m.hz + Math.sin(a) * r; m.rest = rng() * 4; }
  }
  if (m.foe && (m.sayT -= dt) < 0) { m.sayT = 5 + fx() * 7; snd(m.kind, m.x, m.z, 0.6); }
  let wx = 0, wz = 0, sp = d.speed * 0.3, alt = d.fly || 0; const f = m.foe && m.foe.alive ? m.foe : null;
  if (m.atk > 0) {
    const a = d[m.move], was = m.atk; m.atk += dt / a.dur; if (f && m.atk < a.hit) m.face = angLerp(m.face, Math.atan2(f.x - m.x, f.z - m.z), 1 - Math.exp(-5 * dt)); if (was < a.hit && m.atk >= a.hit) monHit(m, a);
    if (a.leap && m.atk < a.hit + 0.1 && (!f || Math.hypot(f.x - m.x, f.z - m.z) > 1.5)) { wx = Math.sin(m.face); wz = Math.cos(m.face); sp = a.leap; } if (a.dive) { alt = lerp(d.fly, 0.5, Math.sin(Math.min(1, m.atk) * Math.PI)); wx = Math.sin(m.face); wz = Math.cos(m.face); sp = 12; } if (m.atk >= 1) { m.atk = 0; m.move = ''; }
  } else if (f) {
    const dx = f.x - m.x, dz = f.z - m.z, q = Math.hypot(dx, dz) || 1; m.face = angLerp(m.face, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt)); const R = d.range, M = d.melee;
    if (q < M.range && m.cdM <= 0) { m.atk = 0.001; m.move = 'melee'; m.cdM = M.cd + M.dur; if (d.fly || m.kind === 'golem') snd(m.kind, m.x, m.z, 0.6, 1.1); } else if (R && q > R.min && q < R.max && m.cdR <= 0) { m.atk = 0.001; m.move = 'range'; m.cdR = R.cd + R.dur; }
    const want = d.fly ? 14 : M.range * 0.55; const k = q > want ? 1 : d.fly ? -0.4 : 0, s = d.fly ? 0.7 * (m.id % 2 ? 1 : -1) : 0; wx = dx / q * k - dz / q * s; wz = dz / q * k + dx / q * s; sp = d.speed;
  } else if ((m.rest -= dt) < 0) { const dx = m.tx - m.x, dz = m.tz - m.z, q = Math.hypot(dx, dz); if (q > 1.5) { wx = dx / q; wz = dz / q; m.face = angLerp(m.face, Math.atan2(wx, wz), 1 - Math.exp(-3 * dt)); } }
  sp *= (m.slow > 0 ? 0.5 : 1) * (m.wet > 0 ? 0.8 : 1); m.wet = Math.max(0, m.wet - dt); const k = 1 - Math.exp(-7 * dt); m.vx += (wx * sp - m.vx) * k; m.vz += (wz * sp - m.vz) * k; const px = m.x, pz = m.z; m.x += m.vx * dt; m.z += m.vz * dt;
  if (!d.fly) { resolve(m, Math.min(d.r, 0.9), m.y + 0.4); if (H(m.x, m.z) < WATER - 0.9 || H(m.x, m.z) - m.y > 1.1) { m.x = px; m.z = pz; m.vx = m.vz = 0; m.tx = m.hx; m.tz = m.hz; } for (const o of mons) if (o !== m && o.alive && !o.d.fly) { const dx = m.x - o.x, dz = m.z - o.z, q = Math.hypot(dx, dz), w = d.r + o.d.r; if (q < w && q > 0.01) { m.x += dx / q * (w - q) * 0.3; m.z += dz / q * (w - q) * 0.3; } } }
  const R1 = Math.hypot(m.x, m.z); if (R1 > ISL * 0.95) { m.x *= ISL * 0.95 / R1; m.z *= ISL * 0.95 / R1; } const gy = Math.max(H(m.x, m.z), d.fly ? WATER : -9) + alt; m.y += (gy - m.y) * (1 - Math.exp(-(d.fly ? 3.5 : 16) * dt));
}
function updateMons(dt) {
  for (let i = mons.length - 1; i >= 0; i--) { const m = mons[i]; if (m.alive) { if (m.remote) glide(m, dt); else updateMon(m, dt); } else { m.deadT += dt; const g = H(m.x, m.z); m.y = m.d.fly && m.deadT < 1.2 ? Math.max(g, m.y - 9 * dt) : m.deadT > 5 ? m.y - 0.5 * dt : Math.max(g, m.y - 9 * dt); if (m.deadT > 8) { scene.remove(m.b.root); m.b.dispose(); mons.splice(i, 1); } } }
  if ((!S.net || S.host) && (S.monT -= dt) < 0) { S.monT = 22; if (mons.length < (S.md.monsters ?? tune.monsters) && me) { const k = ['wolf', 'spider', 'golem', 'wyvern'][(rng() * 4) | 0], [x, z] = monSpot(2.5, 60, 70); if (Math.hypot(x - Z.x, z - Z.z) < Z.r) addMonster(k, x, z); } }
}

// ------------------------------------------------------------------ zone --------------------------------
let zoneMesh = null, nextRing = null;
function makeZoneVisuals() {
  const mat = new G.ShaderMaterial({ transparent: true, depthWrite: false, side: G.DoubleSide, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 vu; varying vec3 wp; void main(){ vu = uv; wp = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }',
    fragmentShader: 'uniform float t; varying vec2 vu; varying vec3 wp; void main(){ float stripe = 0.5+0.5*sin(wp.y*0.55 - t*3.0 + vu.x*400.0); float base = smoothstep(60.0, 0.0, wp.y); gl_FragColor = vec4(0.25,0.55,1.0, 0.07 + base*0.2 + stripe*0.05); }' });
  zoneMesh = new G.Mesh(new G.CylinderGeometry(1, 1, 300, 96, 1, true), mat); zoneMesh.position.y = 100; zoneMesh.frustumCulled = false; zoneMesh.renderOrder = 4; scene.add(zoneMesh);
  nextRing = new G.Mesh(new G.CylinderGeometry(1, 1, 90, 96, 1, true), new G.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, side: G.DoubleSide, depthWrite: false })); nextRing.position.y = 30; nextRing.frustumCulled = false; scene.add(nextRing);
}
function nextZoneTarget() {
  const s = zNow(); let x = 0, z = 0;
  for (let k = 0; k < 24; k++) { const a = rng() * 6.28, d = Math.sqrt(rng()) * Math.max(0, Math.min(Z.r, ISL * 0.8) - s.r); x = Z.x + Math.cos(a) * d; z = Z.z + Math.sin(a) * d; if (H(x, z) > 3 && Math.hypot(x, z) < ISL * 0.65) break; }
  Z.tx = x; Z.tz = z; Z.tr = s.r;
}
function updateZone(dt) {
  if (S.mode === 'duel') return zoneHurt(dt, DU.phase === 'fight' ? 9 : 0); if (still()) return zoneHurt(dt, 8);
  if (S.net && !S.host) { if (Z.state === 'shrink') { Z.t += dt * tune.zonePace; const q = Math.min(1, Z.t / zNow().shrink); Z.x = lerp(Z.sx, Z.tx, q); Z.z = lerp(Z.sz, Z.tz, q); Z.r = lerp(Z.sr, Z.tr, q); } else Z.t += dt * tune.zonePace; return zoneHurt(dt, zNow().dmg); }
  if (units.some((u) => u.state === 'drop' && u.isPlayer)) return;
  const s = zNow(); Z.t += dt * tune.zonePace;
  if (Z.state === 'wait' && Z.t >= s.wait) { Z.state = 'shrink'; Z.t = 0; Z.sx = Z.x; Z.sz = Z.z; Z.sr = Z.r; banner('ZONA TORAYMOQDA', 'Oq doira ichiga boring', 2.2); audio.play('roar', { vol: 0.35, rate: 0.7 }); ev('zone', { i: Z.i }); }
  else if (Z.state === 'shrink') { const p = Math.min(1, Z.t / s.shrink); Z.x = lerp(Z.sx, Z.tx, p); Z.z = lerp(Z.sz, Z.tz, p); Z.r = lerp(Z.sr, Z.tr, p); if (p >= 1 && Z.i < zs().length - 1) { Z.i++; Z.state = 'wait'; Z.t = 0; nextZoneTarget(); } }
  zoneHurt(dt, zNow().dmg);
}
function zoneHurt(dt, dmg) {
  if (S.mode === 'park') return;
  for (const u of units) if (u.alive && !u.remote && u.state === 'ground' && Math.hypot(u.x - Z.x, u.z - Z.z) > Z.r) { u.zoneT = (u.zoneT || 0) + dt; if (u.zoneT >= 0.5) { u.zoneT = 0; u.hp -= dmg * 0.5; if (u.isPlayer) { if (god()) u.hp = LV.hp(u); S.vig = Math.max(S.vig, 0.45); } if (u.hp <= 0) kill(u, u.lastHitBy); } }
}

// ------------------------------------------------------------------ HUD ----------------------------------
function banner(h, p, secs) { $('bh').textContent = h; $('bp').textContent = p || ''; $('banner').classList.add('show'); S.bannerT = secs; }
function toast(t, col) { const e = $('toast'); e.textContent = t; e.style.color = col || '#fff'; e.classList.add('show'); S.toastT = 1.8; }
function feed(by, t, nk) {
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, side = (u) => (u.isPlayer ? 'you' : u.isMon ? 'mon' : me && me.team && u.team === me.team ? 'pal' : u.human ? 'foe' : ''), el = (t.hitEl in ICON && t.hitEl) || (by && by.el in ICON && by.el) || null;
  const mineKill = by && by.isPlayer, d = mk('div', (nk ? 'nk ' : '') + 'kf' + (mineKill ? ' me' : t.isPlayer ? ' lost' : '')); d.style.setProperty('--k', el && by ? hex(ELCOL[el]) : '#9fb0c8');
  if (by) { const n = mk('b', side(by), by.name), w = mk('span', 'kw'); if (el) w.innerHTML = icon(el, 18); if (t.hitHead) w.append(mk('em', '', 'BOSHGA')); d.append(n); if (nk) w.append(mk('em', '', 'YIQITDI')); if (!nk && !by.isMon && by.kills > 1) d.append(mk('u', '', String(by.kills))); d.append(w, mk('b', side(t) + ' out', t.name)); } else d.append(mk('b', side(t), t.name), mk('i', '', t.gone ? 'chiqib ketdi' : nk || still() ? 'yiqildi' : 'zonada qoldi'));
  $('feed').prepend(d); while ($('feed').children.length > 5) $('feed').lastChild.remove(); d.dataset.die = S.t + 6; t.hitEl = null; t.hitHead = false;
  if (mineKill && nk) { const c = $('kcard'), r = mk('span', 'kc'); c.style.setProperty('--k', d.style.getPropertyValue('--k')); c.textContent = ''; if (el) r.innerHTML = icon(el, 34); c.append(r, mk('b', '', 'YIQITILDI'), mk('small', '', t.name)); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); return; }
  if (mineKill) { const c = $('kcard'); S.row = S.t - (S.rowT ?? -99) < 12 ? (S.row || 0) + 1 : 1; S.rowT = S.t; c.style.setProperty('--k', d.style.getPropertyValue('--k')); c.textContent = ''; const r = mk('span', 'kc'); if (el) r.innerHTML = icon(el, 34); c.append(r, mk('b', '', S.row > 1 ? `${S.row} TA KETMA-KET` : 'YO‘Q QILINDI'), mk('small', '', t.name)); c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); }
}
const v3 = new G.Vector3();
function dmgNum(x, y, z, n, head) {
  if (!P.set.nums) return;
  v3.set(x, y, z).project(camera); if (v3.z > 1) return;
  const d = document.createElement('div'); d.className = 'num' + (head ? ' head' : ''); d.textContent = n; d.style.left = ((v3.x * 0.5 + 0.5) * innerWidth + fr(-18, 18)) + 'px'; d.style.top = (-v3.y * 0.5 + 0.5) * innerHeight + 'px'; d.addEventListener('animationend', () => d.remove()); $('nums').appendChild(d);
}
function showDir(x, z) { const a = Math.atan2(x - me.x, z - me.z), rel = -(a - C.yaw); const e = $('dir'); e.style.transform = `translate(-50%,-50%) rotate(${rel}rad)`; e.style.opacity = 1; S.dirT = 0.8; }
function mapDraw(cv, big) {
  const g = cv.getContext('2d'), w = cv.width, view = big ? MAP_SPAN : 320, cx = big ? 0 : me.x, cz = big ? 0 : me.z, k = w / view;
  const X = (x) => (x - cx) * k + w / 2, Y = (z) => (z - cz) * k + w / 2;
  g.fillStyle = '#285f7d'; g.fillRect(0, 0, w, w); g.imageSmoothingEnabled = true; g.drawImage(mapImg, X(-MAP_SPAN / 2), Y(-MAP_SPAN / 2), MAP_SPAN * k, MAP_SPAN * k);
  g.fillStyle = '#fff'; g.font = `bold ${big ? 14 : 11}px sans-serif`; g.textAlign = 'center';
  SITES.forEach((s) => { g.fillStyle = 'rgba(60,45,30,.55)'; g.beginPath(); g.arc(X(s.x), Y(s.z), s.r * k * 0.7, 0, 6.29); g.fill(); if (big) { g.fillStyle = '#fff'; g.fillText(s.name, X(s.x), Y(s.z) - s.r * k * 0.8); } });
  if (S.mode !== 'park') { g.lineWidth = 2; g.strokeStyle = '#3f8cff'; g.beginPath(); g.arc(X(Z.x), Y(Z.z), Z.r * k, 0, 6.29); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(X(Z.tx), Y(Z.tz), Z.tr * k, 0, 6.29); g.stroke();
  if (Math.hypot(me.x - Z.tx, me.z - Z.tz) > Z.tr) { g.setLineDash([5, 5]); g.beginPath(); g.moveTo(X(me.x), Y(me.z)); g.lineTo(X(Z.tx), Y(Z.tz)); g.stroke(); g.setLineDash([]); } }
  g.fillStyle = '#ff5a3a'; for (const m of mons) if (m.alive && (Math.hypot(m.x - me.x, m.z - me.z) < 75)) { g.beginPath(); g.arc(X(m.x), Y(m.z), big ? 4 : 3.5, 0, 6.29); g.fill(); }
  for (const u of units) if (me.team && u !== me && u.team === me.team && u.alive) { g.fillStyle = mateCol(u); g.strokeStyle = '#000'; g.beginPath(); g.arc(X(clamp(u.x, cx - view / 2, cx + view / 2)), Y(clamp(u.z, cz - view / 2, cz + view / 2)), big ? 6 : 5, 0, 6.29); g.fill(); g.stroke(); }
  if (S.mode === 'park') { const a = X(-PK.HALF), c = Y(-PK.HALF), s = PK.HALF * 2 * k; g.fillStyle = 'rgba(255,190,70,.35)'; g.strokeStyle = '#ffc83d'; g.lineWidth = 2; g.fillRect(a, c, s, s); g.strokeRect(a, c, s, s); for (const u of units) if (u !== me && u.alive) { g.fillStyle = u.human ? '#fff' : '#9fb2c8'; g.beginPath(); g.arc(X(u.x), Y(u.z), big ? 5 : 3.5, 0, 6.29); g.fill(); } }
  if (S.mode === 'team') { g.fillStyle = '#ff5a4a'; for (const u of units) if (u.alive && u.team !== me.team && Math.hypot(u.x - me.x, u.z - me.z) < 60) { g.beginPath(); g.arc(X(u.x), Y(u.z), 4.5, 0, 6.29); g.fill(); } }
  if (S.mark && S.t < S.mark.till) { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(X(clamp(S.mark.x, cx - view / 2, cx + view / 2)), Y(clamp(S.mark.z, cz - view / 2, cz + view / 2)), big ? 6 : 4, 0, 6.29); g.fill(); }
  g.save(); g.translate(X(me.x), Y(me.z)); g.rotate(Math.PI - C.yaw); g.fillStyle = '#ffd24a'; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(0, 3); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function compass() {
  const cv = $('compass'), g = cv.getContext('2d'), w = cv.width, hd = ((180 - C.yaw * 180 / Math.PI) % 360 + 360) % 360, names = { 0: 'Sh', 45: 'ShShq', 90: 'Shq', 135: 'JShq', 180: 'J', 225: 'JG‘', 270: 'G‘', 315: 'ShG‘' };
  g.clearRect(0, 0, w, cv.height); g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(255,255,255,.7)';
  for (let a = 0; a < 360; a += 15) { const d = ((a - hd + 540) % 360) - 180; if (Math.abs(d) > 75) continue; const x = w / 2 + d * (w / 150); g.globalAlpha = 1 - Math.abs(d) / 80; g.beginPath(); g.moveTo(x, 22); g.lineTo(x, names[a] ? 30 : 27); g.stroke(); g.font = names[a] ? 'bold 14px sans-serif' : '11px sans-serif'; g.fillText(names[a] || a, x, 17); }
  g.globalAlpha = 1; g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(w / 2, 31); g.lineTo(w / 2 - 5, 39); g.lineTo(w / 2 + 5, 39); g.fill();
}
const zNow2 = () => (still() ? { wait: 0, shrink: 0 } : zNow());
let hudSlow = 0;
/** the ring of lifting, and the line that says whom you watch */
function nokHud() {
  const t = me.alive && !me.nok ? S.near : null, up = me.nok && S.matchT - me.rvT < 0.4 ? me.rv : me.lift > 0 ? me.lift : 0, b = $('liftbox'), on = me.alive && !S.over && (t || me.nok); b.style.display = on ? 'block' : 'none';
  if (on) { b.firstChild.innerHTML = me.nok ? (up ? 'Sherigingiz sizni turg‘izyapti' : 'Yiqildingiz. Yordam kuting') : up ? `${t.name} turg‘izilyapti` : `<b>${isTouch ? 'ZARBA' : 'F'}</b> ${t.name}ni turg‘izish (bosib turing)`; b.lastChild.firstChild.style.width = up * 100 + '%'; b.classList.toggle('bad', !!me.nok && !up); }
  const w = !me.alive && S.specT <= 0 && !S.over ? viewed() : me, sp = $('spec'); sp.style.display = w !== me ? 'flex' : 'none'; $('hud').classList.toggle('watch', !me.alive); if (w !== me) { $('specn').textContent = w.name; $('speci').textContent = `${w.kills} urdi · ${w.nok ? 'yiqilgan' : Math.ceil(w.hp) + ' jon'}`; const n = watchable().length; $('spech').textContent = n > 1 ? (isTouch ? 'Almashtirish uchun yozuvni bosing' : 'Sichqoncha tugmasi: boshqa sherik') : 'Jamoadoshingiz o‘ynayapti'; }
}
function updateHud(dt) {
  S.bannerT -= dt; if (S.bannerT <= 0) $('banner').classList.remove('show');
  S.toastT -= dt; if (S.toastT <= 0) $('toast').classList.remove('show');
  S.hitT -= dt; $('hitx').style.opacity = S.hitT > 0 ? 1 : 0;
  S.dirT = (S.dirT || 0) - dt; if (S.dirT <= 0) $('dir').style.opacity = 0;
  S.vig = Math.max(0, S.vig - dt * 1.1); $('vig').style.opacity = Math.max(S.vig, me && me.alive && me.hp < 28 ? 0.45 : 0);
  const d = me.state === 'drop';
  $('dropinfo').style.display = d ? 'block' : 'none'; $('bottom').style.display = d ? 'none' : 'flex'; $('cross').style.display = d || !me.alive ? 'none' : 'block';
  if (d) $('alt').textContent = Math.max(0, Math.round(me.y - H(me.x, me.z))) + ' m';
  $('hpfill').style.width = clamp(me.hp / full(me) * 100, 0, 100) + '%'; $('arfill').style.width = me.armor + '%'; $('hpnum').textContent = Math.max(0, Math.ceil(me.hp)); $('hpfill').classList.toggle('low', !!me.nok || me.hp < LV.hp(me) * 0.3); nokHud();
  document.querySelectorAll('#elbar .elbtn').forEach((b) => { const e = b.dataset.el, on = me.avatar > 0 || me.els.includes(e), act = e === me.el || me.avatar > 0; b.classList.toggle('lock', !on); b.classList.toggle('on', act); b.classList.toggle('dim', me.avatar > 0 && e !== EL[(S.shot || 0) % 4]); b.style.setProperty('--e', act ? me.energy + '%' : '0%'); b.style.setProperty('--ec', hex(ELCOL[e])); b.querySelector('i').textContent = on && !act && me.swCd > 0 ? Math.ceil(me.swCd) : ''; });
  $('lvl').textContent = P.creator ? 99 : me.lvl; $('xpfill').style.width = (me.lvl >= LV.max ? 100 : me.xp / LV.need(me.lvl) * 100) + '%';
  const nb = me.nearBox && me.nearBox.el; $('pickup').style.display = nb ? 'block' : 'none'; if (nb) $('pickup').innerHTML = `<b>F</b> ${ELNAME[nb]} unsurini olish${me.stolen ? ' (' + ELNAME[me.stolen] + ' o‘rniga)' : ''}`;
  skills();
  { const e = me.avatar > 0 && me.alive ? EL[(S.shot || 0) % 4] : ''; if (e !== S.avEl) { S.avEl = e; const b = $('avel'); b.style.display = e ? 'flex' : 'none'; if (e) { b.style.setProperty('--ec', hex(ELCOL[e])); b.innerHTML = icon(e, 26); b.append(ui.el('span', '', ELNAME[e])); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } } }
  $('hud').classList.toggle('inpark', S.mode === 'park'); $('hud').classList.toggle('lesson', S.mode === 'tut'); $('duelbar').style.display = still() && S.mode !== 'tut' ? 'block' : 'none'; if (still()) $('duelbar').textContent = S.mode === 'duel' ? duelScore() : fieldText(); $('alive').textContent = S.alive; $('kills').textContent = S.kills;
  const spread = 10 + (S.kick || 0) * 300; { const c = $('cross'); c.style.setProperty('--g', (spread * 0.55 - 2).toFixed(1) + 'px'); c.classList.toggle('hit', S.hitT > 0); S.onT = (S.onT || 0) - dt; if (S.onT <= 0) { S.onT = 0.1; aimPoint(); c.classList.toggle('on', S.onFoe); } } $('cross').style.setProperty('--c', hex(ELCOL[me.el]));
  for (const c of [...$('feed').children]) if (S.t > +c.dataset.die) c.remove(); else if (S.t > c.dataset.die - 0.35) c.classList.add('bye');
  hudSlow -= dt; if (hudSlow <= 0) {
    hudSlow = 0.08; mapDraw($('minimap'), false); compass(); if (S.bigMap) mapDraw($('bigcv'), true);
    const s = zNow2(), left = Math.max(0, ((Z.state === 'wait' ? s.wait : s.shrink) - Z.t) / tune.zonePace), out = Math.hypot(me.x - Z.x, me.z - Z.z) > Z.r;
    if (S.mode === 'duel') { $('zonetxt').textContent = DU.phase === 'fight' ? (DU.t < 45 ? `Maydon torayishiga ${Math.ceil(45 - DU.t)} soniya` : 'Maydon toraymoqda!') : `${DU.need} ochkogacha`; $('zonetxt').classList.toggle('out', out); return; } if (still()) { $('zonetxt').textContent = S.mode === 'park' ? (PK.inside(me) ? 'Jang maydoni' : 'Tinch hudud') : out ? 'Maydonga qayting!' : S.mode === 'tut' ? 'O‘quv arenasi' : S.mode === 'free' ? 'Erkin sayr' : S.mode === 'team' ? (me.team === 2 ? 'Qizillar jamoasi' : 'Ko‘klar jamoasi') : 'Maydonni himoya qiling'; $('zonetxt').classList.toggle('out', out); return; }
    $('zonetxt').textContent = d ? 'Tushish' : out ? `ZONADAN TASHQARIDASIZ (${Math.ceil(Math.hypot(me.x - Z.x, me.z - Z.z) - Z.r)} m)` : `Zona ${Z.i + 1} · ${Z.state === 'wait' ? 'torayishga' : 'torayyapti'} ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    $('zonetxt').classList.toggle('out', out && !d);
  }
}

/** draws the four heroes once, behind the loading screen, for the buttons in the menu */
function portraits() {
  const W = 132, HH = 96, sc = new G.Scene(), cam = new G.PerspectiveCamera(15, W / HH, 0.1, 30), px = renderer.getPixelRatio(), key = new G.DirectionalLight(0xfff0dd, 3.2), rim = new G.DirectionalLight(0xffffff, 2.6); key.position.set(2, 3, 4); rim.position.set(-3, 3, -3); sc.add(key, rim, new G.HemisphereLight(0xcfe2ff, 0x40382e, 1.6)); sc.environment = scene.environment; cam.position.set(0.35, 1.55, 2.6); cam.lookAt(0, 1.47, 0);
  const full = renderer.getSize(new G.Vector2());
  try { for (const e of EL) { const c = makeChar(e); c.update(0.4, { speed: 0, air: false, t: 1, dead: false }); c.root.rotation.y = 0.3; sc.add(c.root); sc.background = new G.Color(ELCOL[e]).multiplyScalar(0.16); renderer.setViewport(0, full.y - HH, W, HH); renderer.setScissor(0, full.y - HH, W, HH); renderer.setScissorTest(true); renderer.render(sc, cam); const o = document.querySelector(`.pick[data-el=${e}] canvas`); o.width = W * px; o.height = HH * px; o.getContext('2d').drawImage(canvas, 0, 0, o.width, o.height, 0, 0, o.width, o.height); sc.remove(c.root); c.dispose(); } } catch (x) { console.warn('portraits', x); }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, full.x, full.y);
}
// ------------------------------------------------------------------ scenes -------------------------------
function setScene(n) {
  S.scene = n; $('edit').classList.toggle('show', n === 'edit'); if (n !== 'play') admOpen(false); $('mute').style.display = n === 'edit' ? 'none' : '';
  for (const id of ['loading', 'lobby', 'pause', 'over']) $(id).classList.toggle('show', id === n);
  $('hud').classList.toggle('show', n === 'play' || n === 'pause' || n === 'over'); $('touch').classList.toggle('show', n === 'play' && isTouch);
  N.where = n === 'lobby' ? 'lobby' : 'match'; if (n === 'lobby' || n === 'play') net.refresh(); for (const id of ['chatbar', 'chat', 'chatfly']) $(id).classList.toggle('play', n !== 'lobby'); $('mute').classList.toggle('lob', n === 'lobby'); if (n === 'play') $('chat').classList.remove('open'); if (n !== 'lobby') $('modewin').classList.remove('show'); $('chatbar').classList.toggle('show', n === 'lobby' || (S.net && n !== 'loading')); if (n !== 'lobby') ui.show(''); $('tags').textContent = ''; tags.clear();
  if (n !== 'play') { S.bigMap = false; $('bigmap').classList.remove('show'); if (document.pointerLockElement) document.exitPointerLock(); input.hadLock = false; input.down.clear(); }
}
let lobbyChar = null, lobbyAt = null;
/** a dry, treeless spot on a lake shore, with the sun on the fighter's face */
function findLobby() { let best = null, bs = -1e9; for (let a = 0; a < 6.28; a += 0.1) for (const [lx, lz, lr] of BIG ? LAKES.map((l) => [l.x, l.z, l.r * 0.7]) : [[-150, -130, 50], [150, -175, 62], [-100, 250, 40]]) for (let r = lr * 0.3; r < lr * 2; r += 1.5) { const dx = Math.cos(a), dz = Math.sin(a), x = lx + dx * r, z = lz + dz * r, h = H(x, z); if (h < 0.7 || h > 2.4) continue; const ch = H(x + dx * 5.5, z + dz * 5.5); let s = dx * world.sunDir.x * 1.6 + dz * world.sunDir.z * 1.6 - Math.abs(ch - h - 0.4) * 0.8 - Math.abs(h - 1.2) * 0.4; for (const o of [-2, -1, 1, 2]) s -= Math.abs(H(x - dz * o, z + dx * o) - h) * 1.6; for (const k of [3, 7.4]) s -= Math.max(0, Math.abs(H(x + dx * k, z + dz * k) - h) - 0.35) * 1.5; for (let k = -5; k < 7; k += 1.5) for (const o of [-2, 0, 2]) if (solidAt(x + dx * k - dz * o, h + 1, z + dz * k + dx * o)) s -= 2; if (world.treeAt(x + dx * 2.5, z + dz * 2.5, 8.5)) s -= 9; if (s > bs) { bs = s; best = { x, z, dx, dz }; } break; } return best || { x: 30, z: 30, dx: 0, dz: 1 }; }
function toLobby() {
  if (S.net) { sendG('by', {}); S.net = false; } if (N.party && N.party.pub && S.scene !== 'loading') net.leave(); clearMatch(); if (S.editing) return openEditor(); if (WORLD === 'work') enterWorld('small'); useRules(A.rules); setScene('lobby'); world.setWeather('clear', true); lobbyAt = isle.lobby = isle.lobby || findLobby(); const { x, z } = lobbyAt; if (!lobbyChar) { lobbyChar = makeChar(S.pick); scene.add(lobbyChar.root); }
  lobbyChar.root.visible = true; lobbyChar.setEl(S.pick); lobbyChar.root.position.set(x, H(x, z), z); markEl(S.pick); ui.draw();
}
function begin(o = {}) { if (!ready) return; if (o.mode === 'park') o.map = PK.MAP; if (lobbyChar) lobbyChar.root.visible = false; for (const q of mates.values()) q.ch.root.visible = false; audio.start(); audio.sfx('ui'); const kind = o.map ? 'work' : o.mode === 'map' ? 'small' : modeOf(o.mode).world, run = () => { if (kind !== WORLD) enterWorld(kind); if (o.map) mapImg = loadMap(o.map).map; useRules(o.rules || A.rules); applySet(); startMatch(o); markEl(me.el); }; withWorld(kind, run);
}
/** builds the island first if this is the first visit, and says so */
function withWorld(kind, run) {
  if (hasWorld(kind) || manual) return run(); // the first visit takes a few seconds: say so, then build
  ready = false; $('loadtxt').textContent = kind === 'work' ? 'Xarita tayyorlanmoqda…' : 'Ulkan orol qurilmoqda, bir necha soniya kuting…'; $('loading').classList.add('show'); setTimeout(() => { enterWorld(kind); ready = true; $('loading').classList.remove('show'); last = 0; run(); }, 80);
}
// ------------------------------------------------------------------ creators -----------------------------
let editor = null;
/** opens the workspace: with a map from the list, or the one being worked on after a test */
function openEditor(m) {
  if (!ready) return; net.unqueue(); if (N.party && !S.editing) return ui.note('Workspace ga kirish uchun avval guruhdan chiqing', [], 5); ui.show(''); if (lobbyChar) lobbyChar.root.visible = false; for (const q of mates.values()) q.ch.root.visible = false;
  withWorld('work', () => { if (WORLD !== 'work') enterWorld('work'); applySet(); world.setWeather('clear', true); S.editing = true; me = null; editor = editor || makeEditor({ scene, camera, canvas, mesh: propMesh, beast: makeBeast, play: (map) => { editor.close(); begin({ mode: 'map', map }); }, exit: () => { S.editing = false; editor.close(); toLobby(); } }); setScene('edit'); editor.open(m); });
}
const leaveEdit = () => { if (!S.editing) return; S.editing = false; if (editor.E.on) editor.close(); };
function admOpen(on) { const p = $('adm'); if (p.classList.contains('show') === on) return; p.classList.toggle('show', on); if (on) { admDraw(); if (document.pointerLockElement) { input.hadLock = false; document.exitPointerLock(); } input.down.clear(); } }
function admDraw() {
  const p = $('adm'), boss = !S.net || S.host; p.textContent = ''; p.append(ui.el('h4', '', 'Yaratuvchi kuchlari')); const g = ui.el('div', 'edg'); p.append(g);
  const sw = (k, n, f) => g.append(ui.btn(n, () => { AD[k] = !AD[k]; if (f) f(AD[k]); admDraw(); }, AD[k] ? 'on' : '')), go = (n, f) => g.append(ui.btn(n, () => { if (me && me.alive) f(); admOpen(false); }));
  go('Avatar bo‘lish', () => goAvatar(me)); sw('forever', 'Avatar tugamasin'); sw('god', 'O‘lmaslik'); sw('power', 'Cheksiz quvvat'); sw('fast', 'Tez yugurish'); sw('fly', 'Uchish'); go('To‘liq jon va zirh', () => { me.hp = LV.hp(me); me.armor = 100; });
  if (boss) { if (S.mode !== 'duel') for (const [k, n] of [['wolf', 'Bo‘ri chaqirish'], ['spider', 'O‘rgimchak chaqirish'], ['golem', 'Golem chaqirish'], ['wyvern', 'Ajdar chaqirish']]) go(n, () => { if (mons.length < 60) addMonster(k, me.x + Math.sin(C.yaw) * 14, me.z + Math.cos(C.yaw) * 14); }); go('Botlarni yengish', () => { for (const u of units.slice()) if (!u.human && u.alive && !u.remote && !(u.team && u.team === me.team)) kill(u, me); }); for (const [k, n] of [['clear', 'Ochiq havo'], ['cloudy', 'Bulutli'], ['rain', 'Yomg‘ir']]) go(n, () => world.setWeather(k)); }
  p.append(ui.el('p', '', AD.fly ? 'Uchish: Space tepaga, C pastga. Yopish: B' : 'Yopish: B. Keyin ekranni bosing.'));
}
/** how fast time runs: the last blow of a won match is seen slowly */
const slowmo = () => (S.scene === 'play' && S.over && S.won ? (S.overT < 0.45 ? 0.2 : S.overT < 0.8 ? lerp(0.2, 1, (S.overT - 0.45) / 0.35) : 1) : 1);
/** the winning moment: black bars, the title, gold rain around the winner */
function victory(dt) {
  const v = viewed(); if (!S.vic1) { S.vic1 = true; S.out0 = S.out && S.out !== me && Math.hypot(S.out.x - v.x, S.out.z - v.z) < 60 ? S.out : null; $('hud').classList.add('fin'); $('touch').classList.remove('show'); audio.play('roar', { vol: 0.35, rate: 0.55 }); S.shake = Math.max(S.shake, 0.5); }
  if (S.overT > 0.75 && !S.vic2) { S.vic2 = true; $('vict').classList.add('show'); $('victs').textContent = S.mode === 'team' ? 'Jamoangiz yutdi' : S.mode === 'duel' ? duelScore() : S.mode === 'wave' ? 'Hamma to‘lqin yengildi' : `#1  ·  ${S.kills} raqib`; audio.play('level', { vol: 0.6, rate: 0.8 }); FX.pillar(v.x, v.z, 0xffd24a, 30, 1.6, 1.4, v.y); FX.ring(v.x, v.z, 0.6, 9, 0xffd24a, 1, v.y + 0.2); EL.forEach((e, k) => FX.burst(e, v.x + Math.cos(k * 1.57) * 2.4, v.y + 0.6, v.z + Math.sin(k * 1.57) * 2.4, 26, 6)); }
  if (S.overT > 0.75 && fx() < 0.75) { const a = fx() * 6.28, d = Math.sqrt(fx()) * 7; glowP.emit(v.x + Math.cos(a) * d, v.y + 6.5, v.z + Math.sin(a) * d, fr(-0.6, 0.6), -1.2, fr(-0.6, 0.6), [0xffd24a, 0xfff1b8, ELCOL[me.el]][fx() * 3 | 0], 3.4, 0.13, 0.05, 0.6, 0.5); }
  if (S.scene === 'over' && v.alive && v.onGround && !v.ch.em && (S.cheer = (S.cheer || 0) - dt) < 0) { S.cheer = 1.6; v.ch.emote(['cheer', 'flex', 'lazgi'][fx() * 3 | 0]); }
}
/** a number that runs up to its value */
function runUp(e, to, ms, make = (v) => String(v)) { const t0 = performance.now(), f = () => { const q = Math.min(1, (performance.now() - t0) / ms); e.textContent = make(Math.round(to * (1 - (1 - q) ** 3))); if (q < 1 && S.scene === 'over') requestAnimationFrame(f); else e.textContent = make(to); }; if (manual) e.textContent = make(to); else f(); }
function showOver() {
  setScene('over'); $('hud').classList.add('fin'); $('vict').classList.remove('show'); const won = S.won, m = Math.floor(S.matchT / 60), s = String(Math.floor(S.matchT % 60)).padStart(2, '0'), solo = !['duel', 'team', 'wave'].includes(S.mode), o = $('over'); o.classList.toggle('won', !!won);
  $('ovmode').textContent = S.md.name + (WORLD === 'work' || S.mode === 'tut' ? '' : S.ranked ? ' · Ranked' : ' · Unranked'); $('ovh').textContent = won ? 'G‘ALABA!' : S.draw ? 'DURANG' : solo ? `#${S.place} O‘RIN` : 'YUTQAZDINGIZ';
  $('ovp').textContent = S.mode === 'duel' ? duelScore() : S.mode === 'team' ? `Ko‘klar ${F.sc[0]} : ${F.sc[1]} Qizillar` : S.mode === 'wave' ? (won ? 'Hamma to‘lqinga bardosh berdingiz' : `${F.n}-to‘lqingacha yetdingiz`) : won ? (me.team && !me.alive ? 'Jamoangiz oxirigacha tirik qoldi' : 'Oxirgi tirik jangchi siz') : `${units.length} jangchi ichida`;
  if (!S.saved) {
    S.saved = true; const r = addMatch({ ranked: S.ranked, mode: S.mode, name: WORLD === 'work' ? S.md.name : '', wave: F.n, total: units.length, won, kills: S.kills, mons: me ? me.mkills : 0, place: S.place, time: S.matchT, avatars: S.avatars || 0 }); S.avatars = 0; net.refresh();
    $('ovxp').textContent = `+${r.xp} tajriba${r.up ? `   Yangi daraja: ${r.up}!` : ''}`; const g = $('ovgot'); g.textContent = ''; r.got.forEach((q, k) => { const d = ui.el('div', '', 'Yutuq: ' + q[1]); d.style.animationDelay = 1.3 + k * 0.18 + 's'; g.append(d); }); r.days.forEach((q, k) => { const d = ui.el('div', '', `Topshiriq: ${q.text} · +${q.xp}`); d.style.animationDelay = 1.5 + k * 0.18 + 's'; g.append(d); }); rankShow(r.rank);
  }
  const best = units.slice().sort((a, b) => b.kills - a.kills).slice(0, 5); $('ovtop').innerHTML = S.mode === 'duel' || S.mode === 'wave' ? '' : 'Eng kuchlilar: ' + best.map((u) => `<b>${u.name}</b> ${u.kills}`).join(' · ');
  const box = $('ovstats'), cards = [S.mode === 'wave' ? ['To‘lqin', F.n, (v) => `${v}/${S.md.waves}`] : S.mode === 'team' ? ['Yiqildingiz', me.falls || 0] : ['O‘rin', S.place, (v) => '#' + v], ['Raqiblar', S.kills], ['Maxluqlar', me ? me.mkills : 0], ['Daraja', me ? me.lvl : 1], ['Vaqt', 0, () => `${m}:${s}`]]; box.textContent = '';
  cards.forEach(([n, v, f], k) => { const d = ui.el('div'), b = ui.el('b'); d.style.animationDelay = 0.35 + k * 0.1 + 's'; d.append(ui.el('span', '', n), b); box.append(d); runUp(b, v, 700 + k * 130, f); }); $('replayBtn').style.display = N.party || S.ffa || S.md.map ? 'none' : '';
}
/** the rank line: the old points run to the new ones; a new step gets its own flash */
function rankShow(r) {
  const b = $('ovrank'); b.style.display = r ? 'grid' : 'none'; if (!r) return; const to = r.was + r.d, up = rankInfo(to).step > rankInfo(r.was).step, down = rankInfo(to).step < rankInfo(r.was).step, put = (v) => { const q = rankInfo(v, P.conq); if ($('ovbadge').dataset.s !== q.name) { $('ovbadge').dataset.s = q.name; $('ovbadge').innerHTML = badge(v, 74, P.conq); } $('ovrn').textContent = q.name; $('ovrn').style.color = q.col; $('ovrx').textContent = `${q.score} ochko · ${q.x}/100`; const f = $('ovrf'); f.style.width = q.x + '%'; f.style.background = q.col; }, sg = (v) => (v >= 0 ? '+' : '−') + Math.abs(v);
  $('ovpts').textContent = r.saved ? `Himoya ishladi: daraja tushmadi. Mavsumda yana ${r.shield} ta himoya qoldi` : `Natija ${sg(r.place)}${r.kills ? ` · Raqiblar ${sg(r.kills)}` : ''}`;
  $('ovrd').textContent = sg(r.d); $('ovrd').className = r.d >= 0 ? 'plus' : 'minus'; b.classList.remove('up'); const end = () => { put(to); if (up) { b.classList.add('up'); $('ovrn').textContent = `${rankInfo(to).name}: yangi pog‘ona!`; audio.sfx('win'); } else if (down) $('ovrn').textContent = `${rankInfo(to, P.conq).name}: pog‘ona tushdi`; }; put(r.was); if (manual) return end();
  const t0 = performance.now() + 900, f = () => { if (S.scene !== 'over') return; const q = clamp((performance.now() - t0) / 1300, 0, 1); put(r.was + r.d * (1 - (1 - q) ** 2)); if (q < 1) requestAnimationFrame(f); else end(); }; f();
}

// ------------------------------------------------------------------ camera + render ----------------------
/** after a win: first toward the last blow, then slowly around the winner; on the results the winner stands at the right side */
function winCamera(alpha, dt) {
  const u = viewed(), x = lerp(u.ox, u.x, alpha), y = lerp(u.oy, u.y, alpha), z = lerp(u.oz, u.z, alpha); if (S.overT < 0.75 || u.nok || !u.alive) { if (S.out0) C.yaw = angLerp(C.yaw, Math.atan2(S.out0.x - x, S.out0.z - z), 1 - Math.exp(-14 * dt)); return false; }
  if (S.va === undefined) S.va = u.face - 0.55; S.va += dt * (S.scene === 'over' ? 0.1 : 0.42); const over = S.scene === 'over', r = over ? 3.7 : 4.3, dx = Math.sin(S.va), dz = Math.cos(S.va), side = over && innerWidth > 900 ? 1.15 : 0; let q = r; for (let t = 1; t <= r; t += 0.3) if (solidAt(x + dx * t, y + 1.4, z + dz * t)) { q = Math.max(1.6, t - 0.4); break; }
  camera.position.set(x + dx * q, Math.max(y + 1.15, H(x + dx * q, z + dz * q) + 0.45), z + dz * q); camera.lookAt(x - dz * side, y + (over ? 1.05 : 1.62), z + dx * side); camera.fov += (46 - camera.fov) * (1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); return true;
}
/** first person: only on foot and awake, everything else is seen from behind */
const eyes = () => !!(P.set.fp && me && S.scene !== 'lobby' && !S.over && viewed() === me && me.alive && me.state === 'ground' && !me.nok && !me.swim && !me.gliding && !me.tk && !me.ea && !(me.ch.em && !me.ch.em.own) && S.mode !== 'tut');
function placeCamera(alpha, dt) { NU.thin.value = eyes() ? 0 : 1;
  if (S.over && S.won && winCamera(alpha, dt)) return;
  const u = viewed(), x = lerp(u.ox, u.x, alpha), z = lerp(u.oz, u.z, alpha); let y = lerp(u.oy, u.y, alpha);
  const kick = S.kick || 0, pitch = C.pitch + kick; S.kick = kick * Math.exp(-9 * dt);
  { const h = Math.min(dt, 0.03); S.dipV = (S.dipV || 0) + (-(S.dip || 0) * 190 - (S.dipV || 0) * 21) * h; S.dip = (S.dip || 0) + S.dipV * h; y += S.dip * Math.min(1, P.set.shake * 2); } // the knees give when you land
  const d = new G.Vector3(Math.sin(C.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(C.yaw) * Math.cos(pitch)), right = new G.Vector3(-Math.cos(C.yaw), 0, Math.sin(C.yaw));
  const drop = u.state === 'drop', dist = drop ? 15 : !u.alive ? 8 : tune.camDist * (riding(u) ? 1.75 : u.gliding || u.avatar > 0 || under(u) ? 1.3 : 1), sh = drop ? 0 : 0.85;
  if (eyes()) {
    C.dist = 0.6; C.eye = lerp(C.eye || 1.66, u.crouch ? 1.2 : 1.66, 1 - Math.exp(-12 * dt)); const go = u.onGround ? Math.min(1, Math.hypot(u.vx, u.vz) / 7) : 0; C.step = (C.step || 0) + dt * (6 + go * 6);
    camera.position.set(x + Math.sin(C.yaw) * 0.16, y + C.eye + Math.sin(C.step * 2) * 0.022 * go * P.set.shake, z + Math.cos(C.yaw) * 0.16).addScaledVector(right, Math.sin(C.step) * 0.016 * go * P.set.shake);
    if (S.shake > 0.01 && P.set.shake > 0) { S.shake = Math.min(S.shake, P.set.shake); camera.position.x += fr(-1, 1) * S.shake * 0.06; camera.position.y += fr(-1, 1) * S.shake * 0.05; }
    camera.lookAt(camera.position.x + d.x * 40, camera.position.y + d.y * 40, camera.position.z + d.z * 40); const f = tune.fov + 6 + (go > 0.98 && Math.hypot(u.vx, u.vz) > 8.5 ? 6 : 0); camera.fov += (f - camera.fov) * (1 - Math.exp(-10 * dt)); camera.updateProjectionMatrix(); return;
  }
  C.dist += (dist - C.dist) * (1 - Math.exp(-10 * dt));
  const pivot = new G.Vector3(x, y + (u.nok ? 0.95 : riding(u) ? 2.3 : u.crouch ? 1.25 : u.swim ? 1.75 : 1.68) + (drop ? 1.5 : 0), z).addScaledVector(right, sh);
  let back = C.dist;
  for (let t = 0.6; t <= C.dist; t += 0.35) { const px = pivot.x - d.x * t, py = pivot.y - d.y * t, pz = pivot.z - d.z * t; if (py < H(px, pz) + 0.35 || solidAt(px, py, pz)) { back = Math.max(0.6, t - 0.35); break; } }
  if (back < 1.4) pivot.addScaledVector(right, 0.12);
  camera.position.copy(pivot).addScaledVector(d, -back); camera.position.y = Math.max(camera.position.y, H(camera.position.x, camera.position.z) + 0.3, WATER + 0.28);
  camera.lookAt(pivot.x + d.x * 40, pivot.y + d.y * 40, pivot.z + d.z * 40);
  if (S.shake > 0.01 && P.set.shake > 0) { S.shake = Math.min(S.shake, P.set.shake); camera.position.x += fr(-1, 1) * S.shake * 0.18; camera.position.y += fr(-1, 1) * S.shake * 0.14; camera.position.z += fr(-1, 1) * S.shake * 0.18; }
  const fov = drop ? 84 : tune.fov + (Math.hypot(u.vx, u.vz) > 8.5 ? 7 : 0); camera.fov += (fov - camera.fov) * (1 - Math.exp(-10 * dt)); camera.updateProjectionMatrix();
}
function syncUnits(alpha, dt) {
  for (const u of units) {
    const x = lerp(u.ox, u.x, alpha), y = lerp(u.oy, u.y, alpha), z = lerp(u.oz, u.z, alpha);
    const dist = camera.position.distanceTo(u.ch.root.position);
    const own = u.isPlayer && eyes(); if (own) { u.ch.root.rotation.y = u.face; C.arms = lerp(C.arms || 0, u.ch.mv ? 0.66 : 0.48, 1 - Math.exp(-14 * dt)); } const up = own ? C.arms : 0; /* the hands come into sight */ const ride = u.xa && u.xa.k === 'surf' ? 1.35 * u.xa.mesh.scale.y / 0.62 : 0; if (u.xa && u.xa.mesh) { const m = u.xa.mesh; if (ride) { m.position.set(x, y, z); m.rotation.y = u.face; } else m.position.set(x, y - 2.6, z); } u.ch.root.position.set(x + Math.sin(u.face) * 0.12 * up, y + 0.24 * up + ride, z + Math.cos(u.face) * 0.12 * up); u.ch.root.rotation.y = angLerp(u.ch.root.rotation.y, u.face, 1 - Math.exp(-18 * dt));
    u.ch.root.visible = (u.isPlayer || (dist < 240 && (dist < 9 || view.sees(x, y + 1, z, 2.6)))) && (u.alive || u.deadT < 6) && !(u.ea && u.ea.t > (riding(u) ? 0.24 : 0.12)); u.ch.shade(u.isPlayer || dist < 42);
    if (u.comet) { u.comet.position.set(x, y + 1, z); u.comet.rotation.y = S.t * 3; u.comet.visible = true; }
    if (u.ea) { const m = u.ea.mesh, k = riding(u) ? 0 : Math.min(1, u.ea.t * 6); if (riding(u) && u.ea.t < 0.28) m.position.set(u.ea.tx, groundAt(u.ea.tx, u.ea.tz) + u.ea.up, u.ea.tz); else m.position.set(x, y + u.ea.up + k * 0.1, z); if (k) { m.scale.setScalar(k * (1 + 0.06 * Math.sin(S.t * 30))); m.rotation.y += Math.hypot(u.vx, u.vz) * dt * 0.8; } }
    if (u.hold && u.hold.el === 'water') { const h = u.hold, k = Math.min(1, h.t / 0.8), r = own ? 1.75 : 0.15; h.mesh.position.set(x + Math.sin(u.face) * r, y + (own ? 3 : 2.75), z + Math.cos(u.face) * r); h.mesh.scale.setScalar((0.08 + 0.72 * k * (2 - k)) * (1 + 0.04 * Math.sin(S.t * 14))); }
    else if (u.hold) { const h = u.hold, k = Math.min(1, h.t / 0.45), q = k * k * (3 - 2 * k), s = Math.sin(u.face), c = Math.cos(u.face), r = lerp(1.1, own ? 1.75 : 0.12, q); h.mesh.position.set(x + s * r, lerp(h.gy - 0.3, y + (own ? 3.0 : 2.4), q), z + c * r); h.mesh.rotation.set(q * 1.4, u.face, 0); }
    if (!u.ch.root.visible) continue;
    u.ch.setLod(!u.isPlayer && dist > 26); const slow = u.isPlayer || dist < 45 ? 1 : dist < 90 ? 2 : 4; if (slow > 1 && (u.id + S.frame) % slow) continue; // far bots animate less often
    u.ch.update(dt * slow, { speed: Math.hypot(u.vx, u.vz), dir: angDiff(u.ch.root.rotation.y, Math.atan2(u.vx, u.vz)), air: !u.onGround && u.state !== 'drop', vy: u.vy, jumps: u.jumps, boost: u.boost || 0, el: u.avatar > 0 ? 'air' : u.el, glide: u.gliding, nok: !!u.nok, crouch: u.crouch, swim: u.swim && u.onGround, sw: u.sw, lite: !u.isPlayer && dist > 55, dead: !u.alive, t: S.t + u.id, avatar: u.avatar > 0, hold: !!u.hold && u.hold.t > 0.2, fp: own, cast: u.nok ? 0 : u.aimT > 0 || own ? 0.6 : (!u.human && u.ai.foe && u.ai.seeT > 0.5 ? 0.6 : 0) }); if (u.isPlayer) u.ch.noHead(own);
    const show = u.alive && u.state === 'ground' && dist < 20 && !u.swim, hot = show && (u.ch.cast > 0.2 || u.aimT > 0) ? 1 : show ? 0.4 : 0;
    if (show || u.hfx) u.ch.hands.forEach((h, i) => { // the element lives in the hands
      const el = u.avatar > 0 ? EL[i * 2 + ((S.t * 0.8 | 0) & 1)] : u.el; u.hfx = u.hfx || []; let g = u.hfx[i]; if (!g || g.userData.el !== el) { if (g) u.ch.root.remove(g); g = u.hfx[i] = handFx(el); g.userData.k = 0; u.ch.root.add(g); }
      const k = (g.userData.k += (hot - g.userData.k) * (1 - Math.exp(-10 * dt))); g.visible = k > 0.03; if (!g.visible) return; g.position.copy(h.position); g.scale.setScalar(k); if (el !== 'fire') g.rotation.set(S.t * (el === 'air' ? 1 : 2.1), S.t * (el === 'air' ? 9 : 3), 0);
      if (hot === 1 && fx() < 0.35) { const a = u.ch.root.rotation.y, c = Math.cos(a), s = Math.sin(a), p = h.position; FX.spark(el === 'earth' ? 'air' : el, x + p.x * c + p.z * s, y + p.y, z - p.x * s + p.z * c, el === 'earth' || el === 'air' ? 0 : 1, 0.3); }
    });
  }
  for (const m of mons) { const r = m.b.root, x = lerp(m.ox, m.x, alpha), z = lerp(m.oz, m.z, alpha), dist = Math.hypot(camera.position.x - x, camera.position.z - z); r.visible = dist < 220 && (dist < 12 || view.sees(x, m.y + 1.5, z, 5)); if (!r.visible) continue; r.position.set(x, lerp(m.oy, m.y, alpha), z); r.rotation.y = angLerp(r.rotation.y, m.face, 1 - Math.exp(-12 * dt)); m.b.setLod(dist > 38); m.b.update(dt, { speed: Math.hypot(m.vx, m.vz), t: S.t + m.id * 3, atk: m.atk, move: m.move, dead: !m.alive }); }
}
// The drawing buffer keeps one size for the whole session (making a new one stops the game for 0.1 s). To draw less, only its
// lower left part is used and the canvas is stretched, which costs nothing.
let fps = 60, fpsT = 2, paceHold = 0, RS = 1, slowT = 0;
function drawSize(k) { k = clamp(k, 0.5, 1); if (Math.abs(k - RS) < 0.004 && canvas.style.transform) return; RS = k; canvas.style.transformOrigin = '0 100%'; canvas.style.transform = k > 0.995 ? 'none' : `scale(${1 / k})`; }
function fitView() { const w = innerWidth * RS, h = innerHeight * RS; renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(RS < 0.995); }
/** keeps the picture smooth: draws fewer dots when frames come late, more when there is room */
function pace(dt) {
  if (dt <= 0 || manual || CHEAP) return; fps += (1 / dt - fps) * 0.04; if (P.set.showFps) $('fps').textContent = Math.round(fps) + ' kadr/s'; if (P.set.quality !== 'auto') return;
  slowT += dt > 0.021 ? 1 : 0; if ((fpsT -= dt) > 0) return; const late = slowT; slowT = 0; fpsT = 0.7; paceHold -= 0.7;
  if (late > 5 && RS > 0.5) { drawSize(RS * (late > 16 ? 0.86 : 0.94)); paceHold = 14; try { localStorage.setItem('kometa-rs', RS.toFixed(3)); } catch { /* private window */ } }
  else if (!late && paceHold <= 0 && RS < 1) { drawSize(RS * 1.03); paceHold = 3; }
}
/** builds every shader behind the loading screen, so that nothing has to be built in a fight */
async function warm() {
  const g = new G.Group(), put = (o) => { if (o) g.add(o); }; FX.keep.forEach(put); for (const e of EL) { put(handFx(e)); put(shotMesh(e, 0.3)); put(comet(e)); } put(shotMesh('poison', 0.3)); put(crown()); put(ribbon()); put(tornado()); put(waveMesh()); put(stone(1, 1, 1)); put(cracks(0, 0, 1, () => 0)); put(scorch(0, 0, 1, () => 0)); put(burnt(0, 0, 1, () => 0)); for (const k in LOOTK) put(propMesh(k));
  for (const k of KM) for (const far of [false, true]) { const b = makeBeast(k); b.setLod(far); put(b.root); }
  for (const e of [...EL, 'avatar']) { const c = makeChar(e); c.update(0.1, { speed: 0, air: false, t: 0, dead: false }); put(c.root); }
  g.traverse((o) => { o.frustumCulled = false; }); g.position.y = -400; scene.add(g); try { world.update(S.t, camera, 0.016, { x: 0, z: 0 }, false); /* the light of the sky is part of every shader */ if (!post) await renderer.compileAsync(scene, camera); for (let i = 0; i < 2; i++) { g.traverse((o) => { o.receiveShadow = !i; }); renderer.shadowMap.needsUpdate = true; paint(); } } catch (e) { console.warn(e); } scene.remove(g);
}
/** High graphics only: flames, lightning and the sun shed light around them */
let post = null;
const RAYS = { uniforms: { tDiffuse: { value: null }, sp: { value: new G.Vector2() }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 sp; uniform float k; varying vec2 v; /* light between the trees, then a calmer, deeper picture */
    void main(){ vec3 c = texture2D(tDiffuse, v).rgb; if (k > .01) { vec2 d = (sp-v)*.096; float w = 1., s = 0.; vec2 p = v + d*fract(sin(dot(gl_FragCoord.xy, vec2(12.99,78.23)))*43758.5); for (int i = 0; i < 8; i++) { vec3 q = texture2D(tDiffuse, p).rgb; s += clamp(dot(q, vec3(.3,.5,.2))-.62, 0., 1.4)*w; w *= .88; p += d; } c += vec3(1.,.86,.58)*s*.085*k; }
      float l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, .9); c = mix(c*vec3(.94,1.,1.04), c*vec3(1.05,1.01,.92), smoothstep(.04,.6,l)); vec2 e = v-.5; c *= 1.-dot(e,e)*.38; gl_FragColor = vec4(max(c, 0.), 1.); }` }, sunV = new G.Vector3();
function glowOn(on) {
  if (!on) { if (post) { post.c.dispose(); post.t.dispose(); post = null; } return; } if (post || CHEAP) return;
  const t = new G.WebGLRenderTarget(4, 4, { type: G.HalfFloatType, samples: 4 }), c = new EffectComposer(renderer, t), bl = new UnrealBloomPass(new G.Vector2(4, 4), 0.32, 0.55, 0.92); bl.materialHighPassFilter.fragmentShader = bl.materialHighPassFilter.fragmentShader.replace(/vec4 texel = texture2D\( ?tDiffuse, ?vUv ?\);/, 'vec4 texel = texture2D(tDiffuse, vUv); texel = any(isnan(texel)) || any(isinf(texel)) ? vec4(0.0) : clamp(texel, 0.0, 60.0);'); /* one broken pixel must not blacken the whole picture */ c.addPass(new RenderPass(scene, camera)); c.addPass(bl); const ray = new ShaderPass(RAYS); c.addPass(ray); c.addPass(new OutputPass()); t.samples = 0; /* the world is drawn into renderTarget2; only that one needs smooth edges */ post = { c, t, bl, ray, w: 0, h: 0 };
}
function paint() {
  if (!post) { fitView(); return renderer.render(scene, camera); }
  const w = innerWidth, h = innerHeight; if (post.w !== w || post.h !== h) { post.w = w; post.h = h; post.c.setPixelRatio(renderer.getPixelRatio()); post.c.setSize(w, h); } sunV.copy(camera.position).addScaledVector(world ? world.sunDir : sunV, 500).project(camera); const off = Math.max(Math.abs(sunV.x), Math.abs(sunV.y)); post.ray.uniforms.sp.value.set(sunV.x * 0.5 + 0.5, sunV.y * 0.5 + 0.5); post.ray.uniforms.k.value = sunV.z < 1 && world ? clamp(2.1 - off, 0, 1) * (1 - world.weather.storm) : 0;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); post.c.readBuffer = post.c.renderTarget2; post.c.writeBuffer = post.c.renderTarget1; post.c.render();
}
function resize() {
  const w = innerWidth, h = innerHeight, pr = renderer.getPixelRatio(); if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  const sc = canvas.height * RS / (2 * Math.tan(camera.fov * Math.PI / 360)); glowP.mat.uniforms.scale.value = sc; solidP.mat.uniforms.scale.value = sc;
}
function render(alpha, dt) {
  if (!ready) return; resize(); S.frame = (S.frame || 0) + 1; { const c = !!P.set.clean && S.scene === 'play' && S.mode !== 'tut' && !S.over; if (c !== S.cl) { S.cl = c; document.body.classList.toggle('clean', c); } }
  if (!manual) { renderer.shadowMap.autoUpdate = false; if (S.frame & 1 || fps > 57) renderer.shadowMap.needsUpdate = true; }
  const fo = S.scene === 'lobby' ? lobbyChar.root.position : S.scene === 'edit' ? editor.focus : me || { x: 0, z: 0 }; world.update(S.t, camera, S.scene === 'pause' ? 0 : dt, fo, S.scene === 'lobby' || S.scene === 'edit' || params.has('weather')); pace(dt); if (world.weather.thunder) audio.play('thunder', { vol: 0.85, delay: world.weather.thunder, wet: 0.5 });
  if (S.scene === 'edit') {
    if (editor.E.on) editor.draw(dt, S.t); const f = editor.focus, y = H(f.x, f.z), sn = world.sun; sn.position.copy(world.sunDir).multiplyScalar(130); sn.position.x += f.x; sn.position.y += y; sn.position.z += f.z; sn.target.position.set(f.x, y, f.z); sn.target.updateMatrixWorld(); scene.fog.density = 0.0005; zoneMesh.visible = nextRing.visible = false;
  } else if (S.scene === 'lobby') {
    const p = lobbyChar.root.position, narrow = innerWidth < 800; const { dx, dz } = lobbyAt, sx = Math.sin(S.t * 0.15) * 0.4, bk = N.party ? 7.4 : 4.9, cx = p.x + dx * bk + dz * sx, cz = p.z + dz * bk - dx * sx, o = narrow ? 0 : N.party ? 0.16 : 0.12; camera.fov = 40; camera.position.set(cx, Math.max(p.y + 1.25, H(cx, cz) + 0.5), cz); camera.lookAt(p.x + dz * o, p.y + (narrow ? 0.75 : N.party ? 0.62 : 0.66), p.z - dx * o); camera.updateProjectionMatrix(); const sn = world.sun; sn.position.copy(world.sunDir).multiplyScalar(130).add(p); sn.target.position.copy(p); sn.target.updateMatrixWorld(); scene.fog.density = 0.0016;
    lobbyChar.root.rotation.y = Math.atan2(dx, dz) + Math.sin(S.t * 0.5) * (N.party ? 0.12 : 0.35); lobbyChar.update(dt, { speed: 0, air: false, t: S.t, dead: false }); lobbyMates(dt, dx, dz);
  } else if (me) {
    placeCamera(alpha, dt); view.set(camera); syncUnits(alpha, dt); updateHud(dt); matchTags(alpha);
    for (const l of loot) if (!l.taken) { l.mesh.visible = Math.abs(l.x - me.x) < 140 && Math.abs(l.z - me.z) < 140; if (!l.mesh.visible) continue; const q = Math.hypot(l.x - me.x, l.z - me.z), far = q > 18; if (l.far !== far) { l.far = far; l.mesh.children.forEach((c) => { c.visible = c.userData.far === far; }); } if (q < 45 && fx() < 0.05) glowP.emit(l.x + fr(-0.3, 0.3), l.y + fr(0.2, 0.6), l.z + fr(-0.3, 0.3), 0, 0.35, 0, l.kind === 'crate' ? 0xffd080 : LOOTK[l.kind].c, 0.9, 0.09, 0.02, 0, 0); }
    const sun = world.sun; sun.position.copy(world.sunDir).multiplyScalar(130); sun.position.x += me.x; sun.position.y += H(me.x, me.z); sun.position.z += me.z; sun.target.position.set(me.x, H(me.x, me.z), me.z); sun.target.updateMatrixWorld();
    zoneMesh.scale.set(Z.r, 1, Z.r); zoneMesh.position.set(Z.x, 100, Z.z); zoneMesh.material.uniforms.t.value = S.t; zoneMesh.visible = Z.r < (S.md.start || 1e4) * 0.97; nextRing.scale.set(Z.tr, 1, Z.tr); nextRing.position.set(Z.tx, 30, Z.tz); nextRing.visible = me.state !== 'drop';
    scene.fog.density = (me.state === 'drop' ? 0.0006 : 0.0016) * world.fogMul;
  }
  const pic = S.scene === 'lobby' ? menuPicture(innerWidth, innerHeight) : null; if (!pic) return paint(); fitView();
  const hid = world.root.children.filter((c) => c.visible && !c.isLight), bg = scene.background; for (const c of hid) c.visible = false; scene.background = pic; renderer.render(scene, camera); scene.background = bg; for (const c of hid) c.visible = true; // the creator's own menu background
}

// ------------------------------------------------------------------ playing with friends ------------------
/* Each computer moves its own fighter. The party's host also moves bots, monsters and the zone. Whoever strikes decides the hit;
   whoever owns the victim takes the damage. The island is the same everywhere because the seed is the same. */
const byId = (i) => units.find((u) => u.id === i) || mons.find((m) => m.id === i) || null, KM = ['golem', 'wolf', 'spider', 'wyvern'], n0 = (v) => (Number.isFinite(+v) ? +v : 0);
sendG = (k, d) => { if (S.net) net.cast({ t: 'g', k, s: S.seed, ...d }); };
const pack = (u) => [u.id, r2(u.x), r2(u.y), r2(u.z), r2(u.vx), r2(u.vy), r2(u.vz), r2(u.face), (u.onGround && u.state !== 'drop' ? 1 : 0) | (u.gliding ? 2 : 0) | (u.crouch ? 4 : 0) | (u.swim ? 8 : 0) | (u.state === 'drop' ? 16 : 0) | (u.boost > 0 ? 32 : 0) | (u.aimT > 0 || (!u.human && u.ai.foe && u.ai.seeT > 0.5) ? 64 : 0) | (u.sw > 0 ? 128 : 0) | (u.jumps > 1 ? 256 : 0) | (u.nok ? 512 : 0) | (under(u) ? 1024 : 0) | (riding(u) ? 2048 : 0), EL.indexOf(u.el), Math.ceil(u.hp), Math.round(u.armor), u.avatar > 0 ? 1 : 0, u.lvl];
let tMe = 0, tFar = 0, tZ = 0;
function sync(dt) {
  const slow1 = net.relayed(), pk = S.mode === 'park'; if ((tMe -= dt) < 0) { tMe = pk ? (Math.hypot(me.vx, me.vz) + Math.abs(me.vy) > 0.3 || me.hurtT < 1 || me.aimT > 0 || me.sw > 0 ? 0.1 : 0.5) : slow1 ? 0.075 : 0.05; if (me.alive) net.cast({ t: 'g', k: 's', s: S.seed, u: [pack(me)] }); }
  if (!S.host || S.mode === 'duel') return; tFar++;
  if (tFar % (pk ? 14 : slow1 ? 10 : 6) === 0) { const guests = units.filter((u) => u.human && u.remote), slow = tFar % 60 === 0 || S.md.start === undefined, seen = (q, d) => slow || guests.some((g) => Math.hypot(g.x - q.x, g.z - q.z) < d); const U1 = units.filter((u) => !u.human && u.alive && seen(u, 170)), M1 = mons.filter((m) => m.alive && seen(m, 150)); if (U1.length) net.cast({ t: 'g', k: 's', s: S.seed, u: U1.map(pack) }); if (M1.length) net.cast({ t: 'g', k: 'M', s: S.seed, m: M1.map((m) => [m.id, KM.indexOf(m.kind), r2(m.x), r2(m.y), r2(m.z), r2(m.vx), r2(m.vz), r2(m.face), Math.ceil(m.hp), m.move === 'range' ? 2 : m.atk > 0 ? 1 : 0, r2(m.atk), m.big ? 1 : 0]) }); }
  if ((tZ -= dt) < 0) { tZ = 1; sendG('z', { z: [Z.x, Z.z, Z.r, Z.tx, Z.tz, Z.tr, Z.sx, Z.sz, Z.sr, Z.i, Z.t].map(r2), st: Z.state, w: world.weather.name }); }
}
/** move someone else's fighter smoothly toward the last news about them */
function glide(u, dt) {
  const n = u.nt; if (!n) return; n.age += dt; const a = Math.min(n.age, 0.3), x = n.x + n.vx * a, z = n.z + n.vz * a, y = u.isMon ? n.y : n.fl & 1 ? floorAt(x, z) + clamp(n.y - floorAt(n.x, n.z), -0.3, 6) : n.y + n.vy * a, far = Math.hypot(x - u.x, z - u.z) > 9, k = far ? 1 : 1 - Math.exp(-15 * dt);
  u.x += (x - u.x) * k; u.y += (y - u.y) * (Math.abs(y - u.y) > 9 ? 1 : k); u.z += (z - u.z) * k; if (far) { u.ox = u.x; u.oy = u.y; u.oz = u.z; } u.vx = n.vx; u.vz = n.vz; u.face = angLerp(u.face, n.face, 1 - Math.exp(-16 * dt)); if (u.isMon && u.atk > 0) { u.atk += dt / u.d[u.move].dur; if (u.atk >= 1) u.atk = 0; }
}
function follow(u, dt) {
  const n = u.nt; if (!n) return; glide(u, dt); const f = n.fl, was = u.onGround; u.vy = n.vy; if (u.state === 'drop' && !(f & 16)) { u.x = n.x; u.z = n.z; land(u); }
  if (u.tk) trickStep(u, dt); if (f & 512) { if (!u.nok) down(u, null); if (S.matchT - u.rvT > 0.5) u.rv = 0; } else if (u.nok && S.matchT - u.nokAt > 1.2) liftUp(u);
  if (u.state === 'drop') { if (fx() < 0.6) glowP.emit(u.x + fr(-1.2, 1.2), u.y + fr(0.5, 3), u.z + fr(-1.2, 1.2), fr(-2, 2), fr(4, 12), fr(-2, 2), ELCOL[u.el], fr(0.8, 1.4), fr(1.6, 2.8), 0.1, 0, 0.5); return; }
  u.onGround = !!(f & 1); u.gliding = !!(f & 2); u.crouch = !!(f & 4); u.swim = !!(f & 8); u.boost = f & 32 ? 0.2 : 0; u.aimT = f & 64 ? 0.6 : 0; u.jumps = u.onGround ? 0 : f & 256 ? 2 : 1; if (!was && u.onGround && nearCam(u.x, u.z, 40)) { snd('step', u.x, u.z, 0.6, 0.8); for (let k = 0; k < 6; k++) SP.emit(KIND.dust, u.x, u.y + 0.08, u.z, fr(-1.8, 1.8), 0.4, fr(-1.8, 1.8), 0xa3916f, 0.7, 0.14, 0.55, 0, 2.6); }
  u.sw = f & 128 ? Math.min(0.95, u.sw + dt / tune.switchTime) : 0; if (u.sw > 0 && fx() < 0.5) FX.spark(u.el, u.x + Math.cos(S.t * 12) * 0.8, u.y + 1 + u.sw, u.z + Math.sin(S.t * 12) * 0.8, 1, 0.5);
  const v = Math.hypot(u.vx, u.vz); if (u.onGround && v > 0.8 && nearCam(u.x, u.z, 52)) footstep(u, v, dt);
}
const own = (u, from) => !!u && u.remote && (u.isMon || !u.human ? from === S.hostPid : u.pid === from);
function heard(from, d) {
  if (!S.net || d.s !== S.seed) return; const u = d.i !== undefined ? byId(d.i) : null, v3 = (a) => new G.Vector3(n0(a[0]), n0(a[1]), n0(a[2]));
  if (d.k === 's') { for (const a of d.u) { const q = byId(a[0]); if (!own(q, from) || q.isMon || a.length < 14) continue; for (let i = 1; i < 14; i++) a[i] = n0(a[i]); const first = !q.nt; q.nt = { x: a[1], y: a[2], z: a[3], vx: a[4], vy: a[5], vz: a[6], face: a[7], fl: a[8], age: 0 }; if (first) { q.x = q.ox = a[1]; q.y = q.oy = a[2]; q.z = q.oz = a[3]; } const el = EL[a[9]] || q.el; if (el !== q.el) { q.el = el; if (!a[12]) { q.ch.setEl(el); FX.burst(el, q.x, q.y + 1, q.z, 50, 6); } } q.hp = a[10]; q.armor = a[11]; if (a[12] && q.avatar <= 0) goAvatar(q); if (!a[12] && q.avatar > 0) { q.avatar = 0; q.ch.setEl(q.el); } else if (a[12]) q.avatar = 1; q.lvl = a[13]; } }
  else if (d.k === 'M') { if (from !== S.hostPid) return; for (const a of d.m) { for (let i = 0; i < 12; i++) a[i] = n0(a[i]); let m = mons.find((q) => q.id === a[0]); if (!m) { if (!KM[a[1]] || units.some((q) => q.id === a[0])) continue; const keep = uid; m = addMonster(KM[a[1]], a[2], a[4]); uid = keep; m.id = a[0]; m.remote = true; if (a[11]) giant(m); } if (!m.alive) continue; m.nt = { x: a[2], y: a[3], z: a[4], vx: a[5], vy: 0, vz: a[6], face: a[7], fl: 0, age: 0 }; m.hp = a[8]; if (a[9] && m.atk <= 0 && a[10] < 0.5) { m.move = a[9] === 2 && m.d.range ? 'range' : 'melee'; m.atk = Math.max(0.01, a[10]); if (fx() < 0.4) snd(m.kind, m.x, m.z, 0.8); } } }
  else if (d.k === 'z') { if (from !== S.hostPid || S.mode === 'duel') return; if (still()) { if (['clear', 'cloudy', 'rain'].includes(d.w) && world.weather.name !== d.w) world.setWeather(d.w); return; } const z = d.z.map(n0), st = d.st === 'shrink' ? 'shrink' : 'wait'; if (st === 'shrink' && Z.state === 'wait') { banner('ZONA TORAYMOQDA', 'Oq doira ichiga boring', 2.2); audio.play('roar', { vol: 0.35, rate: 0.7 }); } [Z.x, Z.z, Z.r, Z.tx, Z.tz, Z.tr, Z.sx, Z.sz, Z.sr, Z.i, Z.t] = z; Z.i = clamp(Z.i | 0, 0, zs() ? zs().length - 1 : 0); Z.state = st; if (['clear', 'cloudy', 'rain'].includes(d.w) && world.weather.name !== d.w) world.setWeather(d.w); }
  else if (d.k === 'p') { if (!own(u, from) || !u.alive || !(d.el in ELCOL)) return; const q = d.d || {}, m = v3(d.m), v = v3(d.v); launch(u, m, v, d.el, { dmg: n0(q.dmg), splash: n0(q.splash), spd: n0(q.spd), grav: n0(q.grav), r: clamp(n0(q.r), 0.1, 2), burn: q.burn, big: q.big, pierce: n0(q.pierce), life: n0(q.life) || undefined }, n0(d.g)); if (!u.isMon && !q.big) { puff(d.el, m, v, 0.5); snd(d.el, m.x, m.z, 0.5); } else if (u.isMon) snd(d.el === 'poison' ? 'water' : d.el, m.x, m.z, 0.6, 0.8); }
  else if (d.k === 'm') { if (own(u, from) && !u.isMon && EL.includes(d.s2) && MOVES[d.s2][d.n]) { const mv = u.ch.play(d.s2, false, d.n | 0); u.ch.cast = 1; if (mv.m.rock) liftRock(u, mv.m.hit); if (d.s2 === 'water') drawWater(u, 0.6); } }
  else if (d.k === 'a') { if (own(u, from)) ability(u, new G.Vector3(n0(d.x), n0(d.y), n0(d.z))); }
  else if (d.k === 'q') { if (own(u, from)) superPower(u, new G.Vector3(n0(d.x), n0(d.y), n0(d.z))); }
  else if (d.k === 'x') { if (own(u, from) && !u.isMon && u.alive && [0, 1, 2].includes(d.n)) trick(u, d.n, n0(d.f), d.v ? 1 : 0); }
  else if (d.k === 'ps') { if (from === S.hostPid && S.mode === 'park') parkHeard(d); }
  else if (d.k === 'pq') { if (u && u.pid === from && S.host && S.mode === 'park') parkSign(u.id, !!d.on); }
  else if (d.k === 'cb') { if (Number.isInteger(d.n)) breakCrate(d.n, false); }
  else if (d.k === 'gr') { if (own(u, from) && !u.isMon && u.alive) gripHeard(u, d); }
  else if (d.k === 'er') { if (own(u, from) && !u.isMon && u.alive) earthHeard(u, d.n | 0, n0(d.x), n0(d.z), n0(d.f)); }
  else if (d.k === 'j') { if (own(u, from)) { u.sw = 0; jump(u); } }
  else if (d.k === 'd') { const by = byId(d.by); if (u && !u.remote && own(by, from) && (d.el in ELCOL)) { rx++; damageUnit(u, clamp(n0(d.g), 0, 400), by, d.el, !!d.h, true); rx--; } }
  else if (d.k === 'e') { const by = byId(d.by); if (u && !u.remote && own(by, from)) { const o = {}; for (const k of ['burn', 'wet', 'slow', 'poison', 'kx', 'kz', 'up']) if (d[k]) o[k] = clamp(n0(d[k]), -40, 40); rx++; affect(u, by, o); rx--; } }
  else if (d.k === 'k') { if (own(u, from) && !u.isMon && u.alive) { u.hitEl = d.el in ELCOL ? d.el : null; u.hitHead = !!d.h; fall(u, byId(d.by)); } }
  else if (d.k === 'nk') { if (own(u, from) && !u.isMon) down(u, byId(d.by)); }
  else if (d.k === 'up') { if (own(u, from) && !u.isMon) liftUp(u); }
  else if (d.k === 'rv') { const by = byId(d.by); if (u && u.nok && u.alive && own(by, from) && by.team === u.team && Math.hypot(by.x - u.x, by.z - u.z) < 5) { u.rv = clamp(n0(d.p), 0, 1); u.rvT = S.matchT; if (u.rv >= 1 && !u.remote) { liftUp(u); sendG('up', { i: u.id }); } } }
  else if (d.k === 'mk') { if (from === S.hostPid && u && u.isMon && u.alive) monFall(u, byId(d.by), LOOTK[d.l] ? d.l : ''); }
  else if (d.k === 't') { const l = loot.find((q) => q.id === d.id); if (l && !l.taken) { l.taken = true; scene.remove(l.mesh); } }
  else if (d.k === 'rn') { if (from === S.hostPid && S.mode === 'duel') duelNext(d.n | 0, d.w.map(n0), !!d.f); }
  else if (d.k === 'rs') { if (own(u, from) && !u.isMon) rise(u, n0(d.x), n0(d.z)); }
  else if (d.k === 'sc') { if (from === S.hostPid) F.sc = [n0(d.v[0]), n0(d.v[1])]; }
  else if (d.k === 'wv') { if (from !== S.hostPid) return; const was = F.phase, n = F.n; F.n = d.n | 0; F.left = d.f | 0; F.phase = d.ph === 'fight' ? 'fight' : 'rest'; if (was !== F.phase || n !== F.n) { F.t = 0; if (F.phase === 'fight') waveSay(); else { restLoot(Array.isArray(d.l) ? d.l.slice(0, 12) : []); restSay(); } } }
  else if (d.k === 'en') { if (from === S.hostPid) { if (S.mode === 'team') F.sc = [n0(d.v[0]), n0(d.v[1])]; fieldEnd(d.w | 0); } }
  else if (d.k === 'em') { if (own(u, from) && EMOTES[d.n]) u.ch.emote(d.n); }
  else if (d.k === 'pg') { const w = units.find((q) => q.pid === from); if (w) { mark(n0(d.x), n0(d.y), n0(d.z), w.name); } }
  else if (d.k === 'by') leftMatch(from);
}
/** a friend closed the game or went back to the lobby in the middle of a match */
function leftMatch(pid) {
  if (!S.net || S.scene === 'lobby' || S.mode === 'park') return; const u = units.find((q) => q.pid === pid); if (!u || u.gone) return; u.gone = true; if (!S.over && (u.alive || !S.ffa)) toast(`${u.name} o‘yindan chiqdi`, '#ffd24a');
  if (S.mode === 'duel') { if (!S.over) { const w = DU.wins.slice(); w[units.indexOf(me)] = DU.need; S.host = true; duelNext(DU.n, w, true); } return; }
  if (pid === S.hostPid) { const next = units.find((q) => q.human && !q.gone); if (next) { S.hostPid = next.pid; if (next === me) { S.host = true; S.monT = 20; for (const q of units) if (!q.human) { q.remote = false; q.ai.tx = q.x; q.ai.tz = q.z; q.landedAt = S.matchT; q.fallTop = q.y; } mons.forEach((m) => { m.remote = false; m.hx = m.x; m.hz = m.z; }); } } }
  if (u.alive) fall(u, null);
}
const EMN = Object.keys(EMOTES), EMK = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyZ', 'KeyX', 'KeyC', 'KeyV'], emUnit = () => (S.scene === 'lobby' ? null : me), emOk = () => (S.scene === 'lobby' ? !!lobbyChar : S.scene === 'play' && !!me && me.alive && me.state === 'ground');
/** T opens the list of gestures; its keys lie on the keyboard as they lie on the screen */
function emotePanel(on = !$('emotes').classList.contains('show')) {
  const b = $('emotes'); if (on && !b.children.length) EMN.forEach((n, i) => { const e = document.createElement('button'), k = document.createElement('kbd'); k.textContent = EMK[i].slice(-1); e.type = 'button'; e.append(k, EMOTES[n][0]); e.addEventListener('click', () => { emotePanel(false); if (emOk()) emote(emUnit(), n); }); b.append(e); });
  b.classList.toggle('show', on && emOk());
}
function emoteKeys() {
  if (input.pressed('KeyT')) emotePanel(); const open = $('emotes').classList.contains('show'); if (open && !emOk()) return emotePanel(false);
  if (open) { if (input.pressed('Escape') || input.pressed('Space')) return emotePanel(false); for (let i = 0; i < EMK.length; i++) if (input.pressed(EMK[i])) { EMK.forEach((c) => { input.hit.delete(c); input.down.delete(c); }); emotePanel(false); emote(emUnit(), EMN[i]); return; } }
  else if (emOk()) for (let i = 0; i < 4; i++) if (input.pressed('Digit' + (i + 5))) emote(emUnit(), EMN[i]);
}
function emote(u, n) { const c = u ? u.ch : lobbyChar; c.emote(n); if (u) sendG('em', { i: u.id, n }); else net.cast({ t: 'g', k: 'le', n }); }
function mark(x, y, z, who) { S.mark = { x, y, z, who, till: S.t + 9 }; FX.pillar(x, z, 0xffd24a, 16, 1.6, 0.5, y); audio.play('loot', { vol: 0.35, rate: 1.4 }); }
// ---- friends standing next to you in the lobby, names over heads
const mates = new Map(), tags = new Map(), tp = new G.Vector3();
function tag(id, x, y, z, name, sub, col, hp, no, edge) {
  let t = tags.get(id); if (!t) { t = document.createElement('div'); t.className = 'tag'; t.append(document.createElement('span'), document.createElement('small')); if (hp !== undefined) { const h = document.createElement('div'); h.className = 'hb'; h.append(document.createElement('i')); t.append(h); } $('tags').append(t); tags.set(id, t); }
  tp.set(x, y, z).project(camera); t.style.display = tp.z > 1 || Math.abs(tp.x) > 1.05 ? 'none' : 'block'; if (edge) { let X = tp.x, Y = tp.y; const back = tp.z > 1; if (back) { X = -X; Y = -Math.abs(Y) - 0.2; } const m = Math.max(Math.abs(X) / 0.95, Y > 0 ? Y / 0.82 : -Y / 0.62), off = back || m > 1; if (off) { X /= m || 1; Y /= m || 1; t.style.display = 'block'; t.style.setProperty('--r', Math.atan2(X * innerWidth, Y * innerHeight).toFixed(2) + 'rad'); tp.x = X; tp.y = Y; } t.classList.toggle('edge', off); } t.style.left = (tp.x * 0.5 + 0.5) * innerWidth + 'px'; t.style.top = (-tp.y * 0.5 + 0.5) * innerHeight + 'px'; t.used = S.frame; const [a, b, c] = t.children; if (a.textContent !== name) a.textContent = name; if (b.textContent !== sub) b.textContent = sub; a.style.color = col; if (no) { if (t.dataset.no !== no) { t.dataset.no = no; t.classList.add('ally'); t.style.setProperty('--n', col); } t.classList.toggle('far', name === ''); } if (c) c.firstChild.style.width = clamp(hp, 0, 100) + '%';
}
const sweep = () => { for (const [k, t] of tags) if (t.used !== S.frame) { t.remove(); tags.delete(k); } };
function lobbyMates(dt, dx, dz) {
  const list = N.party ? N.party.m.filter((m) => m.pid !== P.code) : []; for (const [k, q] of mates) if (!list.some((m) => m.pid === k)) { scene.remove(q.ch.root); q.ch.dispose(); mates.delete(k); }
  const p = lobbyChar.root.position; if (N.party) tag('me', p.x, p.y + 2.08, p.z, (net.isLead() ? '★ ' : '') + (P.nick || 'Siz'), N.mic ? 'mikrofon yoniq' : 'siz', '#ffd24a');
  list.forEach((m, i) => {
    let q = mates.get(m.pid); if (!q) { q = { ch: makeChar(m.el), el: m.el }; scene.add(q.ch.root); mates.set(m.pid, q); FX.burst(m.el, p.x, p.y + 1, p.z, 40, 5); q.ch.emote('wave'); } if (q.el !== m.el) { q.el = m.el; q.ch.setEl(m.el); const o = q.ch.root.position; FX.burst(m.el, o.x, o.y + 1, o.z, 40, 4); }
    const s = [-1.02, 1.02, -0.52][i], b = [-0.25, -0.3, -1.5][i], x = p.x - dz * s + dx * b, z = p.z + dx * s + dz * b, y = H(x, z); q.ch.root.visible = true; q.ch.root.position.set(x, y, z); q.ch.root.rotation.y = Math.atan2(dx, dz) + Math.sin(S.t * 0.45 + i * 2 + 1) * 0.12; q.ch.update(dt, { speed: 0, air: false, t: S.t + i * 3 + 1, dead: false });
    const l = N.links.get(m.pid); tag(m.pid, x, y + 2.08, z, (N.party.lead === m.pid ? '★ ' : '') + m.nick, net.speaking(m.pid) ? '🔊 gapiryapti' : l && l.st === 'match' ? 'jangda' : `${ELNAME[m.el]} · ${m.lvl}-daraja`, hex(ELCOL[m.el]));
  }); sweep();
}
let mateT = 0;
// every teammate has a number and a colour: the same on the list, over the head and on the map
const MATE = ['#ffc83d', '#ff8f45', '#57b6ff', '#6be08f', '#c993ff', '#ff86b4', '#7fe6e0', '#d9d36a'], mateNo = (u) => units.filter((q) => q.team === me.team).indexOf(u), mateCol = (u) => MATE[mateNo(u) % MATE.length], rows = new Map();
function squadPanel() {
  if ((mateT -= 1) >= 0) return; mateT = 8; const box = $('mates'), list = me.team && S.mode !== 'tut' ? units.filter((u) => u.team === me.team && u !== me && !u.gone) : [];
  for (const [u, r] of rows) if (!list.includes(u)) { r.d.remove(); rows.delete(u); }
  for (const u of list) {
    let r = rows.get(u); if (!r) { const d = ui.el('div', 'mate'), pic = ui.el('div', 'mpic'), cv = ui.el('canvas'), lv = ui.el('small'), no = ui.el('b', 'mno', String(mateNo(u) + 1)), t = ui.el('div', 'mtx'), nm = ui.el('span', 'mnm'), st = ui.el('span', 'mst'), ar = ui.el('i', 'mar'), bar = ui.el('div', 'mbar'), f = ui.el('i'); d.style.setProperty('--n', mateCol(u)); pic.append(cv, lv); bar.append(f); t.append(nm, st, ar, bar); d.append(no, pic, t); box.append(d); rows.set(u, r = { d, cv, lv, nm, st, ar, f, el: '' }); }
    const el = u.avatar > 0 ? 'avatar' : u.el, hp = u.alive ? clamp(u.hp / full(u) * 100, 0, 100) : 0, d = Math.hypot(u.x - me.x, u.z - me.z), a = Math.atan2(u.x - me.x, u.z - me.z), talk = net.speaking(u.pid);
    if (r.el !== el) { r.el = el; const from = document.querySelector(`.pick[data-el=${u.el}] canvas`); if (from) { r.cv.width = from.width; r.cv.height = from.height; r.cv.getContext('2d').drawImage(from, 0, 0); } r.d.classList.toggle('av', el === 'avatar'); }
    r.nm.textContent = u.name; r.lv.textContent = u.lvl; r.st.textContent = !u.alive ? 'jangdan chiqdi' : u.nok ? (S.matchT - u.rvT < 0.4 ? `${Math.round(u.rv * 100)}%` : `YORDAM ${Math.round(d)} m`) : talk ? '🔊' : u.avatar > 0 ? 'AVATAR' : `${Math.round(d)} m`; r.ar.style.display = u.alive ? '' : 'none'; r.ar.style.transform = `rotate(${(-angDiff(C.yaw, a)).toFixed(2)}rad)`; r.f.style.width = hp + '%'; r.d.classList.toggle('dead', !u.alive); r.d.classList.toggle('nok', !!u.nok && u.alive); r.d.classList.toggle('low', hp < 30); r.d.classList.toggle('talk', talk);
  }
}
function matchTags(alpha) {
  // teammates are always shown: over the head when in sight, otherwise at the edge of the screen with an arrow
  if (me.team && !S.over && S.mode !== 'tut') for (const u of units) if (u !== me && u.team === me.team && u.alive && !u.gone && u.state !== 'drop') { const d = Math.hypot(u.x - me.x, u.z - me.z); tag('u' + u.id, lerp(u.ox, u.x, alpha), lerp(u.oy, u.y, alpha) + (u.crouch ? 1.75 : 2.15), lerp(u.oz, u.z, alpha), d > 90 ? '' : u.name, (net.speaking(u.pid) ? '🔊 ' : '') + (u.nok ? 'YIQILDI ' : '') + Math.round(d) + ' m', mateCol(u), u.hp / full(u) * 100, String(mateNo(u) + 1), true); }
  if (S.net && !S.over) for (const u of units) if (u.human && u !== me && u.alive && !under(u) && !(u.team && u.team === me.team) && ((nearCam(u.x, u.z, 60) && (S.mode === 'duel' || ((u.tagV = (S.frame + u.id) % 12 ? u.tagV : sees(me, u))))))) { const d = Math.hypot(u.x - me.x, u.z - me.z); tag(u.pid, lerp(u.ox, u.x, alpha), lerp(u.oy, u.y, alpha) + (u.crouch ? 1.75 : 2.15), lerp(u.oz, u.z, alpha), u.team && d > 70 ? '' : u.name, (net.speaking(u.pid) ? '🔊 ' : '') + (S.mode === 'duel' ? '' : u.nok && u.team ? 'YIQILDI' : Math.round(d) + ' m'), u.team ? mateCol(u) : '#ff9a8a', u.hp / full(u) * 100, u.team ? String(mateNo(u) + 1) : ''); }
  if (S.mode === 'team' && !S.over) for (const u of units) if (!u.human && u.alive && !under(u) && u.team !== me.team) { const d = Math.hypot(u.x - me.x, u.z - me.z), al = false; if (al || (d < 45 && ((u.tagV = (S.frame + u.id) % 12 ? u.tagV : sees(me, u))))) tag('u' + u.id, lerp(u.ox, u.x, alpha), lerp(u.oy, u.y, alpha) + 2.15, lerp(u.oz, u.z, alpha), al && d > 70 ? '' : u.name, al ? (u.nok ? 'YIQILDI' : Math.round(d) + ' m') : u.nok ? 'yiqildi' : '', al ? mateCol(u) : '#ff7a6a', u.hp / full(u) * 100, al ? String(mateNo(u) + 1) : ''); }
  if (S.mark && S.t < S.mark.till) tag('mark', S.mark.x, S.mark.y + 0.8, S.mark.z, '▼', `${S.mark.who} · ${Math.round(Math.hypot(S.mark.x - me.x, S.mark.z - me.z))} m`, '#ffd24a'); sweep();
  squadPanel();
}
/** a hidden tab gets no frames; in a match with friends the game must go on, so a small timer drives it */
function keepAlive() { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),40)']))); w.onmessage = () => { if (!document.hidden || !S.net || !ready || manual) return; const now = performance.now(); let d = Math.min(0.5, (now - (last || now)) / 1000); last = now; while (d > 0) { step(STEP); d -= STEP; } }; } catch { /* then the match waits while the tab is hidden */ } }
function applySet() {
  const q = P.set.quality; CONFIG.fov.value = P.set.fov; CONFIG.volume.value = P.set.vol; audio.setVolume(); audio.musicVol = P.set.music; net.voiceVol(); $('fps').style.display = P.set.showFps ? 'block' : 'none'; if (CHEAP) return; SP.q = q === 'low' ? 0.45 : q === 'mid' ? 0.75 : 1; if (world) { world.sun.castShadow = q !== 'low'; world.grass.thick = q === 'low' ? 0.4 : q === 'mid' ? 0.7 : 1; if (world.grass.under) world.grass.under.amount = q === 'low' ? 0.3 : q === 'mid' ? 0.65 : 1; } NEAR.value = q === 'low' ? 42 : q === 'mid' ? 58 : 70;
  const top = renderer.getPixelRatio(); if (q !== 'auto') drawSize(q === 'low' ? 0.6 / top : q === 'mid' ? 0.85 / top : 1); else { let k = 1; try { k = +localStorage.getItem('kometa-rs') || 1; } catch { /* private window */ } drawSize(k); } glowOn(q === 'high');
}

// ------------------------------------------------------------------ step ---------------------------------
/** O: everything on the screen goes away except health, the map and the letter that brings it all back */
function cleanView() { P.set.clean = !P.set.clean; save(); if (!P.set.clean) toast('Hamma belgilar qaytdi', '#fff'); }
const releaseNext = new Set();
function step(dt) {
  if (!ready) return; S.t += dt; emoteKeys();
  if (input.pressed('KeyV')) ui.toggleMic(); if (S.scene === 'play' && !$('emotes').classList.contains('show') && input.pressed('KeyX')) { P.set.fp = !P.set.fp; save(); toast(P.set.fp ? 'Kamera: 1-litso' : 'Kamera: 3-litso', '#fff'); }
  if (S.scene === 'play' && S.mode !== 'tut' && !$('emotes').classList.contains('show') && input.pressed('KeyO')) cleanView();
  if (input.pressed('KeyL')) { audio.setMuted(!audio.muted); $('mute').classList.toggle('off', audio.muted); }
  audio.music(dt, S.scene === 'lobby' || S.scene === 'loading'); if (input.pressed('KeyK')) $('keys').classList.toggle('show'); ambience(dt);
  if (S.scene === 'lobby') {
    for (let i = 0; i < 4; i++) if (input.pressed('Digit' + (i + 1))) pick(EL[i]);
    if (input.pressed('Enter') && !ui.windowOpen()) playNow();
    if (lobbyChar) { const p = lobbyChar.root.position; if ((S.ringT = (S.ringT || 0) - dt) < 0) { S.ringT = 2.6; FX.ring(p.x, p.z, 0.5, 2.3, ELCOL[S.pick], 1.7, p.y + 0.06, 0.55); } if (fx() < 0.22) { const a = fx() * 6.28, r = fr(1, 2.6); glowP.emit(p.x + Math.cos(a) * r, p.y + 0.05, p.z + Math.sin(a) * r, 0, fr(0.4, 1), 0, ELCOL[S.pick], fr(1.4, 2.6), 0.05, 0.02, 0, 0); } }
    glowP.update(dt); solidP.update(dt); SP.update(dt); debris.update(dt); planks.update(dt); props.update(dt); FX.update(dt);
  } else if (S.scene === 'edit') { editor.step(dt); glowP.update(dt); solidP.update(dt); SP.update(dt); FX.update(dt); flamesTick(editor.focus);
  } else if (S.scene === 'play' || S.scene === 'over' || (S.scene === 'pause' && S.net)) {
    if (S.scene === 'pause') { if (input.pressed('KeyP') || input.pressed('Escape')) { setScene('play'); input.endStep(); return; } }
    else if (S.scene === 'play') {
      if (input.pressed('Enter')) { ui.chatOpen(true); input.endStep(); return; }
      if (input.pressed('KeyP') || input.pressed('Escape')) { setScene('pause'); input.endStep(); return; }
      if (S.mode === 'park' && input.pressed('KeyI')) parkJoin();
      if (P.creator && input.pressed('KeyB')) admOpen(!$('adm').classList.contains('show'));
      if (input.pressed('KeyM')) { S.bigMap = !S.bigMap; $('bigmap').classList.toggle('show', S.bigMap); hudSlow = 0; if (S.bigMap && document.pointerLockElement) { input.hadLock = false; document.exitPointerLock(); } }
    } else if (input.pressed('Enter')) { toLobby(); input.endStep(); return; }
    targets = units.concat(mons); for (const u of targets) { u.ox = u.x; u.oy = u.y; u.oz = u.z; }
    if (!S.over) S.matchT += dt; if (S.mode === 'duel' && !S.over) duelTick(dt); if (S.mode === 'tut') tutTick(dt); if (S.scene === 'lobby') { input.endStep(); return; } if (!S.over && (S.mode === 'team' || S.mode === 'wave' || S.mode === 'free' || S.mode === 'park')) fieldTick(dt); if (S.specT > 0) S.specT -= dt;
    updatePlayer(dt);
    for (const u of units) { if (u.isPlayer || !u.alive) continue; if (u.remote) follow(u, dt); else updateBot(u, dt); }
    for (const u of units) { earthTick(u, dt); gripTick(u, dt); } updateSkies(dt); updateScars(dt);
    if (S.net) sync(dt);
    for (const u of units) if (!u.alive) { u.deadT += dt; u.vx = u.vz = 0; if (u.kx || u.kz) { if (u.deadT < 3) { const p = { x: u.x + u.kx * dt, z: u.z + u.kz * dt }, air = u.y > groundAt(u.x, u.z) + 0.1; if (resolve(p, 0.4, u.y + 0.3)) { u.kx *= 0.3; u.kz *= 0.3; } if (H(p.x, p.z) - u.y < 0.8) { u.x = p.x; u.z = p.z; } const f = Math.exp(-(air ? 0.6 : 4.2) * dt); u.kx *= f; u.kz *= f; } else u.kx = u.kz = 0; } const g = Math.max(H(u.x, u.z), WATER - 0.35); if (u.y < g) u.y = Math.min(g, u.y + dt); if (u.y > g) { u.vy -= 22 * dt; u.y = Math.max(g, u.y + u.vy * dt); } }
    if (S.mode !== 'duel') updateMons(dt); updateProjs(dt); updateHazards(dt); templeFire(); updateZone(dt);
    if (S.won && !S.vic && S.overT > 0.35 && me.alive && me.onGround && Math.hypot(me.vx, me.vz) < 0.5) { S.vic = true; emote(me, ['cheer', 'flex', 'lazgi', 'salto'][fx() * 4 | 0]); }
    if (S.ffa && S.over && S.net && !still() && S.overT > 1) { sendG('by', {}); S.net = false; net.leave(); } // out of an online match: the others play on without this computer
    if (S.over && S.scene === 'play') { S.overT += dt; if (S.won) victory(dt); if (S.overT > (S.won ? 4 : 2.2)) showOver(); } else if (S.scene === 'over' && S.won) { S.overT += dt; victory(dt); }
    S.shake = Math.max(0, S.shake - dt * 2.4); FX.update(dt); glowP.update(dt); solidP.update(dt); SP.update(dt); debris.update(dt); planks.update(dt); props.update(dt);
    if (S.scene === 'play' && !S.bigMap && input.hadLock && !input.locked && !S.over && !ui.typing()) setScene('pause');
  } else if (S.scene === 'pause') { if (input.pressed('KeyP') || input.pressed('Escape') || input.pressed('Enter')) { setScene('play'); } }
  input.endStep(); releaseNext.forEach((c) => input.down.delete(c)); releaseNext.clear();
}
const amb = { wind: 0, leaves: 0, rain: 0, shore: 0, fire: 0 }; let ambT = 0, birdT = 3;
function ambience(dt) { // wind, leaves, rain, water edge and birds follow the place and the weather
  if ((ambT -= dt) > 0) return; ambT = 0.25; const w = world.weather, lob = S.scene === 'lobby', x = lob ? lobbyAt.x : me ? me.x : 0, z = lob ? lobbyAt.z : me ? me.z : 0, high = me && me.state === 'drop' && !lob, quiet = S.scene === 'pause' ? 0.3 : 1;
  let wet = 0; for (let k = 0; k < 8; k++) { const a = k * 0.785, h = H(x + Math.cos(a) * 9, z + Math.sin(a) * 9); if (h < WATER) wet += 0.09; if (H(x + Math.cos(a) * 26, z + Math.sin(a) * 26) < WATER) wet += 0.03; }
  const T = inArena() && !lob ? ARENA : SITES[0] || { x: 1e5, z: 1e5 }, td = Math.hypot(x - T.x, z - T.z); amb.wind = (high ? 0.75 : 0.1 + w.wind * 0.16) * quiet; amb.leaves = high ? 0 : 0.03 + w.wind * 0.06; amb.rain = w.rain * 0.42 * quiet; amb.shore = high ? 0 : Math.min(0.55, wet) * quiet; amb.fire = Math.max(0, 0.4 * (1 - td / 24)) + (hazards.some((h) => h.el === 'fire' && Math.hypot(h.x - x, h.z - z) < 16) ? 0.4 : 0); audio.ambience(amb);
  if ((birdT -= 0.25) < 0) { birdT = 2.5 + fx() * 6; if (w.rain < 0.2 && !high) audio.play(fx() < 0.6 ? 'bird1' : 'bird2', { vol: 0.07 + fx() * 0.07, pan: fr(-0.9, 0.9), dist: 0, rate: fr(0.85, 1.25), wet: 0.8 }); }
}
const templeFire = () => { if (me) flamesTick(); };
function flamesTick(o) { for (const f of world.flames) { if ((o ? Math.hypot(f.x - o.x, f.z - o.z) > 120 : !nearCam(f.x, f.z, 95)) || fx() < 0.5) continue; if (f.el === 'earth') { if (fx() < 0.4) solidP.emit(f.x + fr(-0.4, 0.4), f.y + fr(0, 0.8), f.z + fr(-0.4, 0.4), fr(-0.4, 0.4), fr(0.4, 1.4), fr(-0.4, 0.4), 0xa58a60, 1, 0.16, 0.08, 1, 1); } else FX.spark(f.el, f.x + fr(-0.25, 0.25), f.y, f.z + fr(-0.25, 0.25), 1, 0.5); } }
function pick(el) { S.pick = el; if (P.el !== el) { P.el = el; save(); net.refresh(); ui.draw(); } markEl(el); if (lobbyChar) { lobbyChar.setEl(el); const p = lobbyChar.root.position; FX.burst(el, p.x, p.y + 1, p.z, 18, 4); } $('heroname').textContent = document.querySelector(`.pick[data-el=${el}] b`).textContent; $('jumpdesc').textContent = ELJUMP[el]; audio.play(el, { vol: 0.4 }); }

// ------------------------------------------------------------------ touch controls -----------------------
input.axisX = 0; input.axisZ = 0;
const isTouch = ('ontouchstart' in window) || params.get('touch') === '1';
function setupTouch() {
  const stick = $('stick'), knob = $('knob'), look = $('look'); let sid = null, lid = null, lx = 0, ly = 0;
  const move = (e) => { const r = stick.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), m = r.width / 2, l = Math.hypot(dx, dy), k = l > m ? m / l : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; input.axisX = dx * k / m; input.axisZ = -dy * k / m; S.sprintOn = dy < -m * 1.3; };
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; stick.setPointerCapture(sid); audio.start(); move(e); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); });
  const stop = () => { sid = null; input.axisX = input.axisZ = 0; S.sprintOn = false; knob.style.transform = ''; };
  stick.addEventListener('pointerup', stop); stick.addEventListener('pointercancel', stop);
  const lookOn = (el) => { el.addEventListener('pointerdown', (e) => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; el.setPointerCapture(lid); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === lid) { input.dx += (e.clientX - lx) * 2.2; input.dy += (e.clientY - ly) * 2.2; lx = e.clientX; ly = e.clientY; } }); el.addEventListener('pointerup', () => { lid = null; }); };
  lookOn(look);
  document.querySelectorAll('[data-code]').forEach((b) => {
    const c = b.dataset.code;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); audio.start(); input.down.add(c); input.hit.add(c); });
    if (c === 'Mouse0' || c === 'Mouse2') lookOn(b); const up = () => input.down.delete(c); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
  });
}

// ------------------------------------------------------------------ boot ---------------------------------
let acc = 0, last = 0; const manual = params.get('manual') === '1';
function frame(now) {
  // on a slow computer the browser favours drawing and lets network messages wait for many seconds; a timer in between gives them their turn
  if (last && now - last > 45 && (N.party || S.net) && !((S.frame || 0) & 3)) setTimeout(() => requestAnimationFrame(frame), 0); else requestAnimationFrame(frame); if (manual || !ready) return;
  if (!last) last = now; const d = Math.min(0.1, (now - last) / 1000); last = now; const sl = slowmo(); acc += d * sl; let n = 0;
  while (acc >= STEP && n++ < 5) { step(STEP); acc -= STEP; } if (acc > STEP * 5) acc = 0; render(acc / STEP, d * sl);
}
window.game = {
  get scene() { return S.scene; },
  get state() { return { scene: S.scene, t: +S.t.toFixed(2), alive: S.alive, kills: S.kills, place: S.place, won: S.won, hp: me ? Math.round(me.hp) : 0, armor: me ? Math.round(me.armor) : 0, el: me ? me.el : S.pick, energy: me ? Math.round(me.energy) : 0, phase: me ? me.state : null, x: me ? +me.x.toFixed(1) : 0, y: me ? +me.y.toFixed(1) : 0, z: me ? +me.z.toFixed(1) : 0, zone: Math.round(Z.r), lvl: me ? me.lvl : 1, xp: me ? Math.round(me.xp) : 0, els: me ? me.els.slice() : [], sw: me ? +me.sw.toFixed(2) : 0, swCd: me ? +me.swCd.toFixed(1) : 0, swim: !!(me && me.swim), score: me ? score(me) : 0, mons: mons.filter((m) => m.alive).length, fps: Math.round(fps), weather: world ? world.weather.name : '', avRun: !!(me && me.avRun), avatar: me ? +me.avatar.toFixed(1) : 0 }; },
  press(c) { input.down.add(c); input.hit.add(c); releaseNext.add(c); },
  hold(c, on = true) { if (on) input.down.add(c); else input.down.delete(c); },
  step(n = 1) { for (let i = 0; i < n; i++) step(STEP); render(1, STEP); },
  events,
  net: N, dev: params.get('dev') === '1' ? { gl: renderer, scene, cam: camera, sets: P.set, mate: () => { const q = units.find((u) => u.remote && u.human); return q; }, run: (n) => { while (n-- > 0 && S.scene === 'play') step(STEP); return S.scene; }, prof: (n) => { const t = {}; for (const [k, f] of [['step', () => step(STEP)], ['sync', () => syncUnits(1, STEP)], ['hud', () => updateHud(STEP)]]) { const a = performance.now(); for (let i = 0; i < n; i++) f(); t[k] = r2((performance.now() - a) / n); } return { ...t, calls: renderer.info.render.calls, tri: renderer.info.render.triangles }; }, raw: () => units, hit: (t, d) => damageUnit(t, d, me, me.el), units: () => units.map((u) => ({ n: u.name, el: u.el, x: u.x, y: u.y, z: u.z, hp: u.hp, a: u.alive })), face: (y, p = 0.05) => { C.yaw = y; C.pitch = p; }, tp(x, z) { me.x = me.ox = x; me.z = me.oz = z; me.y = me.oy = floorAt(x, z); me.fallTop = me.y; me.vx = me.vy = me.vz = 0; }, H, me: () => me, mons: () => mons, addMonster, steal: (el) => steal(me, el, 'test'), kill: (i) => { const t = units[i]; if (t !== me) kill(t, me); return [t.own, t.name]; }, hurt: (d) => { rx++; damageUnit(me, d, units.find((u) => !u.human && u.alive), 'fire', false, true); rx--; }, killMon: (k) => killMon(k, me), weather: (n) => world.setWeather(n, true), world: () => world, info: () => renderer.info.render, clearBots: () => units.forEach((u) => { if (!u.isPlayer) { u.x = u.ox = 480; u.z = u.oz = 0; } }), look(yaw, pitch) { C.yaw = yaw; C.pitch = pitch; }, meter() { me.mkills += me.avNeed; checkAvatar(me); }, near(n = 3, d = 12) { units.filter((u) => !u.isPlayer && u.alive).slice(0, n).forEach((u, i) => { const a = C.yaw + (i - (n - 1) / 2) * 0.35; u.x = u.ox = me.x + Math.sin(a) * d; u.z = u.oz = me.z + Math.cos(a) * d; u.y = u.oy = H(u.x, u.z); if (u.state === 'drop') land(u, true); }); } } : undefined,
};
(async function boot() {
  $('loading').classList.add('show');
  if (params.get('net') !== '0') find(); try {
    $('loadtxt').textContent = 'Qahramonlar tayyorlanmoqda…'; await loadModels(); $('loadtxt').textContent = 'Orol tayyorlanmoqda…'; await new Promise((ok) => requestAnimationFrame(() => ok())); propMat = paintMat(1); renderSounds();
    enterWorld('small'); initShots(); debris = new Debris(scene, pebble(), rockM(), groundAt, 170, solidAt); planks = new Debris(scene, plank(), new G.MeshStandardMaterial({ color: 0x9a7446, roughness: 0.85 }), groundAt, 90, null); props = new Props(scene, (x, z) => Math.max(groundAt(x, z), WATER - 0.25), resolve, (o) => splinters(o.x, o.y, o.z, 9, o.vx * 0.4, o.vz * 0.4)); makeZoneVisuals(); applySet(); await warm();
  } catch (e) { $('loadtxt').textContent = "Yuklashda xato: " + e.message; throw e; }
  document.querySelectorAll('[data-ic]').forEach((e) => { e.insertAdjacentHTML('afterbegin', icon(e.dataset.ic, +e.dataset.sz || 26)); });
  makeSkills(); $('startBtn').addEventListener('click', () => playNow());
  document.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => pick(b.dataset.el)));
  document.querySelectorAll('#elbar .elbtn').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (S.scene === 'play') setEl(b.dataset.el); }));
  $('resumeBtn').addEventListener('click', () => setScene('play'));
  $('tutx').addEventListener('click', () => { if (S.scene === 'play' && S.mode === 'tut') tutNext(); });
  $('spec').addEventListener('pointerdown', () => { input.hit.add('KeyD'); });
  $('quitBtn').addEventListener('click', () => toLobby());
  $('againBtn').addEventListener('click', () => toLobby()); $('replayBtn').addEventListener('click', () => { toLobby(); playNow(); });
  $('mute').addEventListener('click', () => { audio.setMuted(!audio.muted); $('mute').classList.toggle('off', audio.muted); });
  A.busy = () => S.scene !== 'lobby' && S.scene !== 'loading'; initCreator({ edit: (m) => openEditor(m), choose: (m) => { S.map = m; S.lobbyMode = 'map'; net.setMode('map'); ui.draw(); } });
  $('cleankey').addEventListener('click', () => cleanView()); setupTouch(); S.pick = EL.includes(P.el) ? P.el : 'fire';
  ui.init({ park: () => goPark(), quiet: params.has('manual') || params.has('scene') || params.has('quiet'), play: () => playNow(), alone: (mode) => { if (ready && S.scene === 'lobby' && !N.party) begin({ mode, hard: true }); }, mode: () => S.lobbyMode || 'br', map: () => S.map, setMode: (m) => { S.lobbyMode = m; }, account: () => { applySet(); if (S.scene === 'lobby') pick(EL.includes(P.el) ? P.el : 'fire'); }, tutorial, first: () => tutorial(), emotes: () => emotePanel(), inMatch: () => S.scene !== 'lobby', toLobby: () => { leaveEdit(); if (S.scene !== 'lobby') toLobby(); }, sound: (n) => audio.play(n, { vol: 0.35 }), apply: applySet, unlock: () => { input.hadLock = false; input.down.clear(); }, lock: () => { if (S.scene === 'play' && canvas.requestPointerLock && !isTouch) { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch { /* a click will do it */ } } },
    net: { park: parkNews, parktop: () => { K.draw = 0; }, parkoff: () => { if (S.scene !== 'lobby') return; ui.note('Server parkni ochmadi. Hozircha faqat botlar bilan', [], 6); begin({ mode: 'park', map: PK.MAP }); }, go: (o) => { leaveEdit(); if (S.scene !== 'lobby') toLobby(); if (o.mode === 'park') return goPark((Array.isArray(o.near) ? o.near : []).map(String).slice(0, 8)); begin({ mode: modeOf(o.mode).id, map: o.map ? cleanMap(o.map) : null, rules: cleanRules(o.rules), seed: o.seed >>> 0 || 1, bots: clamp(o.bots | 0, 0, 100), ffa: !!o.ffa, ranked: o.ranked !== false, players: o.players.slice(0, 8).map((q) => ({ pid: String(q.pid), nick: cleanName(q.nick) || 'Jangchi', el: EL.includes(q.el) ? q.el : 'fire' })), host: false, hostPid: String(o.hostPid) }); }, start: () => playNow(), game: (c, d) => { if (d.k === 'le') { const q = mates.get(c); if (q && EMOTES[d.n]) q.ch.emote(d.n); } else heard(c, d); }, left: leftMatch } });
  applySet(); keepAlive();
  ready = true; if (!manual || params.has('faces')) portraits(); toLobby(); pick(EL.includes(params.get('el')) ? params.get('el') : S.pick);
  if (params.get('scene') === 'play') { begin({ skip: params.get('skipdrop') === '1', mode: params.get('mode') || 'br' }); }
  render(1, STEP); requestAnimationFrame(frame);
})();
