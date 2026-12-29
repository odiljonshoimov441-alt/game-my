// node build.mjs            -> dist/index.html (one self-contained file)
// node build.mjs viewer     -> dist/viewer.html (looks at one model: ?m=fire&anim=run)
import { build } from 'esbuild';
import fs from 'node:fs';
const IDS = ['fire', 'water', 'earth', 'air', 'avatar', 'golem', 'wolf', 'spider', 'wyvern', 'armor', 'heal', 'core', 'crate'], TYPES = ['glb', 'fbx'];
const models = { name: 'models', setup(b) {
  b.onResolve({ filter: /^virtual:models$/ }, () => ({ path: 'models', namespace: 'vm' }));
  b.onLoad({ filter: /.*/, namespace: 'vm' }, () => {
    const list = [], drop = fs.existsSync('models') ? fs.readdirSync('models') : [];
    for (const id of IDS) {
      const own = drop.find((f) => TYPES.some((t) => f.toLowerCase() === `${id}.${t}`)), p = own ? 'models/' + own : id === 'earth' ? 'src/Soldier.glb' : `src/models/${id}.glb`;
      if (fs.existsSync(p)) list.push({ id, type: p.split('.').pop().toLowerCase(), external: !!own, path: p });
      for (const f of drop) { const m = f.toLowerCase().match(new RegExp(`^${id}@(\\w+)\\.(glb|fbx)$`)); if (m) list.push({ id, clip: m[1], type: m[2], external: true, path: 'models/' + f }); }
      if (own) console.log('using your model for', id + ':', own);
    }
    const fbx = list.some((f) => f.type === 'fbx');
    return { resolveDir: process.cwd(), loader: 'js', contents: `${fbx ? "import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';" : ''}\nexport const FBX = ${fbx ? 'FBXLoader' : 'null'};\nexport const files = ${JSON.stringify(list.map((f) => ({ ...f, path: undefined, data: fs.readFileSync(f.path).toString('base64') })))};` };
  });
} };
const viewer = process.argv[2] === 'viewer';
const r = await build({ entryPoints: [viewer ? 'tools/viewer.js' : 'src/br.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020', legalComments: 'none', plugins: [models] });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), conf = fs.readFileSync('src/config.txt', 'utf8');
const art = () => `:root{${fs.readdirSync('src/art').map((f) => `--a-${f.split('.')[0]}:url(data:image/jpeg;base64,${fs.readFileSync('src/art/' + f).toString('base64')})`).join(';')}}`;
const html = viewer ? `<!doctype html><meta charset=utf-8><style>body{margin:0;background:#888}canvas{width:100vw;height:100vh;display:block}</style><canvas id=c></canvas><script>window.CONFIG={${conf}}</script><script>${js}</script>`
  : fs.readFileSync('src/template.html', 'utf8').replace('@ART@', art).replace('@CONFIG@', () => conf).replace('@SERVER@', () => (fs.existsSync('server.txt') ? fs.readFileSync('server.txt', 'utf8').trim().replace(/[^\w.:/-]/g, '') : '')).replace('@DATE@', new Date().toISOString().slice(0, 10)).replace('@BUNDLE@', () => js);
fs.mkdirSync('dist', { recursive: true }); const out = viewer ? 'dist/viewer.html' : 'dist/index.html'; fs.writeFileSync(out, html);
console.log('built', out, (html.length / 1048576).toFixed(2) + ' MB');
