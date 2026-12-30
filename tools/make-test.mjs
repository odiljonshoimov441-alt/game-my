// node tools/make-test.mjs -> test/UZ-Heroes-Battle-TEST.html
// A small taste of the game for the Telegram channel: the lobby with friends, one short battle and 1 against 1. Fire and
// water, the wolves, one island place. No accounts, Workspace, Avatar, earth, air or other modes: their files are left out.
// Test players meet only test players: the full game has other islands and fighters, so the two never share a match.
// The game in src/ is not changed; if a line that is adapted here changes there, this script stops and names it.
import { build } from 'esbuild';
import fs from 'node:fs';
const swap = (name, s, list) => { for (const [a, b] of list) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${name}: "${a.slice(0, 70)}" topildi: ${n} marta (1 bo'lishi kerak)`); s = s.replace(a, () => b); } return s; };
const CHANNEL = 'https://t.me/UZZHEROES', PLACE = +process.env.PLACE || 1;

// ---- parts that are left out
const STUB = {
  account: `export const A = { base: '', google: '', known: false, rules: {}, look: {}, site: String(window.SERVER || '').replace(/\\/+$/, '') }; let looking = null;
export function find() { if (A.base) return Promise.resolve(A.base); return looking || (looking = (async () => { for (let i = 0; i < 4 && !A.base; i++) try { const r = await fetch(A.site + '/api/config', { signal: AbortSignal.timeout(8000) }), d = r.ok ? await r.json() : null; if (d && d.game === 'elements') A.base = A.site; } catch { await new Promise((f) => setTimeout(f, 700)); /* building the island can hold the answer up: ask again */ } A.known = true; looking = null; return A.base; })()); }
export const pull = async () => {}, login = async () => '', google = login, leave = login, showKey = () => '', cleanCreator = () => '', CREATOR_NICK = 'shoimovvv', askNick = async () => ({ ok: 1 }), onNickLost = () => {}, listGames = async () => ({ list: [] }), listTop = listGames, atOld = () => false, moveOut = async () => '', moveIn = moveOut, movingKey = () => '', push = async () => {};`,
  editor: 'export const makeEditor = () => null;', creator: 'export const initCreator = () => {};', look: 'export const menuPicture = () => null;',
};
// ---- what works differently in the test
const EDIT = {
  'engine.js': [['export const params = new URLSearchParams(location.search)', "export const params = new URLSearchParams('slot=test')"]],
  'modes.js': [["name: 'Tez jang', sub: '24 jangchi, 4 daqiqa'", "name: 'Test versiya', sub: ''"], ['bots: 23, monsters: 4, lvl: 3', 'bots: 13, monsters: 5, lvl: 3'],
    ['Kichik zona, hamma 3-darajadan boshlaydi. Zona tez torayadi.', 'Orolga tushing va oxirgi tirik jangchi bo‘ling. Do‘stlaringiz bilan bitta jamoasiz.'],
    ['export const modeOf =', "MODES.splice(0, MODES.length, ...MODES.filter((m) => m.id === 'fast' || m.id === 'duel'));\nexport const modeOf ="]],
  'net.js': [
    ["const PRE = 'elbattle-v3-', ROOM = 'elbattle-v3-room-'", "const V = 'test2', QO = { fast: 'test', duel: 'testduel' }, QI = { test: 'fast', testduel: 'duel' }, PRE = 'elbattle-test-', ROOM = 'elbattle-test-room-'"],
    ["{ t: 'q', mode: qKey(),", "{ t: 'q', mode: qKey().replace(/^[a-z]+/, (k) => QO[k]),"],
    ["export const ranked = () => (N.party && (N.party.pub || N.party.lead !== P.code) ? N.party.r !== 0 : P.set.ranked !== false);", "export const ranked = () => false; // ranks and accounts are only in the full game"],
    ["function heard(d, w) {", "function heard(d, w) {\n  const plain = (k) => String(k).replace(/^(testduel|test)(?=_u$|$)/, (q) => QI[q]); if (/^test/.test(d.mode)) d.mode = plain(d.mode); if (d.t === 'q') d.all = Object.fromEntries(Object.entries(d.all || {}).filter(([k]) => /^test/.test(k)).map(([k, n]) => [plain(k), n]));"],
    ["{ nick: q.nick, el: q.el, lvl: q.lvl, srv: true, hi: true,", "{ nick: q.nick, el: q.el, lvl: q.lvl, v: V, srv: true, hi: true,"],
    ["export const me = () => ({ pid: P.code,", "export const me = () => ({ v: V, pid: P.code,"],
    ["&& N.links.get(c).hi;", "&& N.links.get(c).hi && N.links.get(c).v === V;"],
    ["  const F = friend(c);\n  switch (d.t) {", "  if (d.t === 'hi') l.v = d.v; else if (d.t === 'rj' && d.v !== V) return void send(c, { t: 'rx' }); else if (l.v !== V && d.t !== 'rj' && d.t !== 'rx') return; // a player of the full game\n  const F = friend(c);\n  switch (d.t) {"],
  ],
  'ui.js': [
    ["function accountBox(first) {", "function accountBox(first) { return el('span');"],
    ["'Erkin o‘yin: daraja ochkosi o‘zgarmaydi'", "'Do‘stlar va boshqa test o‘yinchilari bilan'"],
    [", btn('Hisobdan chiqish', () => show('leave'), 'wide')", ''],
    ["if (!net.inParty(f.code)) r.append(", "if (!N.party && l.st !== 'match') r.append(btn('1 ga 1', () => { api.setMode('duel'); net.setMode('duel'); draw(); const e = net.invite(f.code); note(e || `${f.nick} ni 1 ga 1 jangga chaqirdingiz. Qo‘shilsa, boshlash tugmasini bosing`, [], 6); })); if (!net.inParty(f.code)) r.append("],
    ["o‘ynaymizmi? ${/^https?:/.test(location.protocol) && !/localhost|127\\.|itch/.test(location.host) ? location.origin + '/?lobbi=' + code : A.site ? A.site + '/?lobbi=' + code : ''}\\nLobbi kodi: ${code}`", "o‘ynaymizmi? Test versiya fayli shu yerda: CHANNEL_URL\\nFaylni oching va lobbi kodini yozing: ${code}`"],
  ],
  'br.js': [
    ["['wolf', 'golem', 'spider', 'wyvern'][i % 4]", "'wolf'"],
    ["|| 'Bot ' + i, u = newUnit(nm, EL[i % 4], false); u.remote = S.net && !S.host;\n    const [tx", "|| 'Bot ' + i, u = newUnit(nm, EL[(i + 1) % 2], false); u.remote = S.net && !S.host;\n    const [tx"],
    ['SITES[1 + (rng() * (SITES.length - 1) | 0)]', `SITES[${PLACE}]`],
    [": S.ranked ? ' · Ranked' : ' · Unranked')", ": '')"],
    ['function checkAvatar(u) {', 'function checkAvatar(u) { return;'],
    ['function goAvatar(u) {', "function goAvatar(u) { if (u.isPlayer) toast('Avatar to‘liq o‘yinda ochiladi', '#ffd24a'); return;"],
    ['if (!u.els.includes(el)) return toast(', "if (el === 'earth' || el === 'air') return toast(`${ELNAME[el]} unsuri to‘liq o‘yinda`, '#ffd24a'); if (!u.els.includes(el)) return toast("],
    ['+ \' (bot)\', EL[(rng() * 4) | 0], false)', "+ ' (bot)', EL[(rng() * 2) | 0], false)"],
    ['for (const e of EL) { const c = makeChar(e);', "for (const e of ['fire', 'water']) { const c = makeChar(e);"],
    ["for (const e of [...EL, 'avatar']) { const c = makeChar(e);", "for (const e of ['fire', 'water']) { const c = makeChar(e);"], ['for (const k of KM) for (const far of', "for (const k of ['wolf']) for (const far of"],
    ['first: () => tutorial(),', 'first: () => {}, /* the training arena teaches earth, air and Avatar too */'],
    ['function pick(el) {', "function pick(el) { if (el !== 'fire' && el !== 'water') return ui.note(`${ELNAME[el]} qahramoni to‘liq o‘yinda`, [], 3);"],
    ["el: EL.includes(q.el) ? q.el : 'fire' })), host: false", "el: q.el === 'water' ? 'water' : 'fire' })), host: false"],
    ['function toLobby() {', "const grab = () => { if (!isTouch && canvas.requestPointerLock) { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch { /* a click will do it */ } } };\n/** a match alone or against computers starts again at once; after a match with people the lobby opens */\nfunction again() { const alone = !S.net && !S.ffa && !N.party; toLobby(); if (alone) { playNow(); grab(); } }\nfunction toLobby() {"],
    ["$('resumeBtn').addEventListener('click', () => setScene('play'))", "$('resumeBtn').addEventListener('click', () => { setScene('play'); grab(); })"],
    ["$('againBtn').addEventListener('click', () => toLobby())", "$('againBtn').addEventListener('click', () => again())"],
    ["else if (input.pressed('Enter')) { toLobby(); input.endStep(); return; }", "else if (input.pressed('Enter')) { again(); input.endStep(); return; }"],
    ["S.pick = EL.includes(P.el) ? P.el : 'fire';", "S.pick = P.el = P.el === 'water' ? 'water' : 'fire';"],
  ],
};
// ---- the soldier's file is only needed for its walking and running: the body and pictures are dropped, one empty triangle holds the bones
function motionOnly(buf) {
  const len = buf.readUInt32LE(12), j = JSON.parse(buf.subarray(20, 20 + len).toString()), bin = buf.subarray(28 + len), parts = [], views = [], acc = []; let at = 0; const seen = new Map();
  const keep = (i) => { if (seen.has(i)) return seen.get(i); const a = { ...j.accessors[i] }, v = j.bufferViews[a.bufferView], size = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type] * 4 * a.count; if (a.componentType !== 5126 || (v.byteStride && v.byteStride !== size / a.count) || a.sparse) throw new Error('Soldier.glb: kutilmagan format'); const o = (v.byteOffset || 0) + (a.byteOffset || 0); parts.push(bin.subarray(o, o + size)); views.push({ buffer: 0, byteOffset: at, byteLength: size }); at += size; delete a.byteOffset; a.bufferView = views.length - 1; acc.push(a); seen.set(i, acc.length - 1); return acc.length - 1; };
  const animations = j.animations.filter((a) => /idle|walk|run/i.test(a.name)).map((a) => ({ ...a, samplers: a.samplers.map((s) => ({ ...s, input: keep(s.input), output: keep(s.output) })) }));
  const put = (data, type, componentType, more) => { parts.push(data); views.push({ buffer: 0, byteOffset: at, byteLength: data.length }); at += data.length; acc.push({ bufferView: views.length - 1, componentType, count: 3, type, ...more }); return acc.length - 1; };
  const w = Buffer.alloc(48); for (let i = 0; i < 3; i++) w.writeFloatLE(1, i * 16);
  const attributes = { POSITION: put(Buffer.alloc(36), 'VEC3', 5126, { min: [0, 0, 0], max: [0, 0, 0] }), JOINTS_0: put(Buffer.alloc(12), 'VEC4', 5121), WEIGHTS_0: put(w, 'VEC4', 5126) };
  const body = j.nodes.findIndex((n) => n.skin !== undefined), skins = [{ ...j.skins[j.nodes[body].skin], inverseBindMatrices: keep(j.skins[j.nodes[body].skin].inverseBindMatrices) }];
  const nodes = j.nodes.map(({ mesh, skin, ...n }, i) => (i === body ? { ...n, mesh: 0, skin: 0 } : n)), out = { asset: j.asset, scene: j.scene, scenes: j.scenes, nodes, skins, meshes: [{ primitives: [{ attributes }] }], animations, accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] };
  let t = Buffer.from(JSON.stringify(out)); t = Buffer.concat([t, Buffer.alloc((4 - t.length % 4) % 4, 32)]); const h = Buffer.alloc(20), b = Buffer.alloc(8); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + t.length + at, 8); h.writeUInt32LE(t.length, 12); h.write('JSON', 16); b.writeUInt32LE(at); b.write('BIN\0', 4); return Buffer.concat([h, t, b, ...parts]);
}
const MODELS = ['fire', 'water', 'wolf', 'armor', 'heal', 'core', 'crate'];
const plug = { name: 'test', setup(b) {
  b.onResolve({ filter: /^\.\/(account|editor|creator|look)\.js$/ }, (a) => ({ path: a.path.slice(2, -3), namespace: 'stub' }));
  b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ loader: 'js', contents: STUB[a.path] }));
  b.onLoad({ filter: /[\\/]src[\\/](engine|modes|br|net|ui)\.js$/ }, (a) => { const n = a.path.split(/[\\/]/).pop(); return { loader: 'js', contents: swap(n, fs.readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n'), EDIT[n]).replace(/\|\| 'br'/g, "|| 'fast'").replace('CHANNEL_URL', CHANNEL) }; });
  b.onResolve({ filter: /^virtual:models$/ }, () => ({ path: 'models', namespace: 'vm' }));
  b.onLoad({ filter: /.*/, namespace: 'vm' }, () => ({ loader: 'js', contents: `export const FBX = null; export const files = ${JSON.stringify([...MODELS.map((id) => { const own = fs.existsSync(`models/${id}.glb`); return { id, type: 'glb', external: own, data: fs.readFileSync(`${own ? '' : 'src/'}models/${id}.glb`).toString('base64') }; }), { id: 'earth', type: 'glb', external: false, data: motionOnly(fs.readFileSync('src/Soldier.glb')).toString('base64') }])};` }));
} };
const r = await build({ entryPoints: ['src/br.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none', plugins: [plug] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// ---- the page
const cut = (s, from, to, put = '') => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error('template.html: topilmadi ' + from); return s.slice(0, a) + put + s.slice(b); };
let t = fs.readFileSync('src/template.html', 'utf8').replace(/\r\n/g, '\n');
t = cut(t, '<button class="pick" data-el="earth">', '</div>');
t = cut(t, '  if (web && !/[?&]net=0/', '})();');
t = cut(t, '<div id="edit">', '<div id="adm"', '<div id="edit"></div>\n');
t = cut(t, '<div id="keys">', '<div id="pause"', `<div id="keys"><div><h3>Tugmalar</h3><dl>
<dt>W A S D</dt><dd>yurish</dd><dt>Shift</dt><dd>yugurish</dd><dt>Sichqoncha</dt><dd>qarash</dd><dt>Chap tugma</dt><dd>otish</dd><dt>O‘ng tugma</dt><dd>bosib turing: olov yoki suvni havoda surish; qo‘yib yuboring: otish</dd><dt>Space</dt><dd>sakrash</dd><dt>E</dt><dd>birinchi kuch</dd><dt>Q</dt><dd>ikkinchi kuch</dd><dt>F</dt><dd>yaqin jang zarbalari (sandiq yonida: unsurni olish)</dd><dt>H</dt><dd>sakrab yoki yugurib hamla</dd><dt>N</dt><dd>atrofga kuchli zarba</dd><dt>Z</dt><dd>olov: yonuvchi iz bilan yugurish; suv: to‘lqin ustida uchish</dd><dt>Y</dt><dd>olov: meteor; suv: geyzer</dd><dt>U</dt><dd>olov: olov purkash; suv: suv yig‘ish, chap tugma bilan otish</dd><dt>X</dt><dd>kamera: 1-litso yoki 3-litso</dd><dt>O</dt><dd>toza ekran: faqat jon va xarita qoladi</dd><dt>G</dt><dd>do‘stga belgi qo‘yish</dd><dt>1 2</dt><dd>unsurni almashtirish</dd><dt>C</dt><dd>cho‘kish</dd><dt>M</dt><dd>xarita</dd><dt>T</dt><dd>harakat va raqslar</dd><dt>V</dt><dd>do‘stlar bilan ovozli gaplashish</dd><dt>Enter</dt><dd>chat</dd><dt>L</dt><dd>ovozni o‘chirish</dd><dt>P</dt><dd>pauza</dd><dt>K</dt><dd>shu oynani yopish</dd></dl></div></div>\n`);
t = t.replaceAll('<em>UNSURLAR JANGI</em>', '<em>TEST VERSIYA</em>');
t = swap('template.html', t, [
  ["s: 'UNSURLAR JANGI', b:", "s: 'TEST VERSIYA', b:"], ["'10 tadan ko‘p raqibni yenging va Avatar bo‘ling'", "'Oxirgi tirik jangchi bo‘lsangiz, g‘olib siz'"],
  ["if (window.LOOK.title === D.n + ': ' + D.s) document.title = window.LOOK.title = 'UZ Heroes Battle: Unsurlar jangi';", "document.title = 'UZ Heroes Battle: test versiya';"], ['<title>UZ Heroes Battle: Unsurlar jangi</title>', '<title>UZ Heroes Battle: test versiya</title>'],
  ['<div class="ovb"><button id="againBtn"', '<div class="full"><b>Bu o‘yinning kichik bir qismi, xolos</b>To‘liq o‘yinda: 4 ta unsur va Avatar, Ranked darajalari, 50 va 100 kishilik janglar, jamoaviy jang, golem, ajdar va o‘z xaritangizni yaratish.</div><div class="ovb"><button id="againBtn"'],
  ['<button id="replayBtn" class="btn">YANA O‘YNASH</button>', `<button id="replayBtn" class="btn">YANA O‘YNASH</button><a class="btn" href="${CHANNEL}" target="_blank" rel="noopener">TELEGRAM KANAL</a>`],
  ['</style>', `#parkbtn,#avbtn,#accbtn,#creatorbtn,#rkcard,#rktab,#daycard,#topbtn,#histbtn,#wsbtn,#tutbtn{display:none!important}#modecard,#modetxt{background:rgba(9,16,27,.78)!important}#modetxt{padding:6px 12px}.full{max-width:640px;margin:14px 0;font-size:17px;line-height:1.45;color:#dbe4ee}.full b{display:block;color:#ffd24a;font-size:20px;margin-bottom:4px}a.btn{display:inline-block;text-decoration:none}\n#testtag{position:fixed;left:14px;top:236px;z-index:5;pointer-events:none;font:700 13px "Segoe UI",sans-serif;letter-spacing:.08em;padding:4px 10px;border-radius:6px;background:#ffd24a;color:#221700}#clickme{position:fixed;left:50%;top:285px;transform:translateX(-50%);z-index:5;pointer-events:none;font:700 19px "Segoe UI",sans-serif;padding:11px 20px;border-radius:10px;background:rgba(8,14,24,.86);border:1px solid #ffd24a;color:#fff;display:none}\n</style>`],
  ['</body>', `<div id="testtag">TEST VERSIYA</div><div id="clickme">Sichqoncha bilan qarash uchun ekranni bosing</div>
<script>addEventListener('pointerdown', function () { window.clicked = 1; });
setInterval(function () { var g = window.game; document.getElementById('testtag').style.display = g && g.scene === 'play' ? 'block' : 'none'; var on = g && g.scene === 'play' && !window.clicked && !document.pointerLockElement && !document.body.classList.contains('touch'); document.getElementById('clickme').style.display = on ? 'block' : 'none'; }, 250);</script>
</body>`],
]);
t = t.replace('@CONFIG@', () => fs.readFileSync('src/config.txt', 'utf8')).replace('@SERVER@', () => process.env.SERVER || fs.readFileSync('server.txt', 'utf8').trim().replace(/[^\w.:/-]/g, '')).replace('@DATE@', new Date().toISOString().slice(0, 10)).replace('@BUNDLE@', () => js);
const out = process.env.OUT || 'test/UZ-Heroes-Battle-TEST.html'; fs.mkdirSync('test', { recursive: true }); fs.writeFileSync(out, t); console.log('tayyor: ' + out, (Buffer.byteLength(t) / 1048576).toFixed(2) + ' MB');
