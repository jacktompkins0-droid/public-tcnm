// dev/perf/import-graph.mjs — static look at what the browser must fetch before the game can start.
//
//   node dev/perf/import-graph.mjs            (run from the repo root; prints a summary and a table)
//   node dev/perf/import-graph.mjs --json     (the same numbers as JSON)
//   node dev/perf/import-graph.mjs --preload  (write src/preload.js: the files the menu page fetches ahead of the click)
//
// It follows `import` statements from src/boot.js (the menu) and src/main.js (the game), resolving the
// bare name `three` through the importmap in index.html, and reports for each graph: how many files,
// how many bytes raw / gzip / brotli, and how deep the chain is. Depth is the number of network round
// trips a browser needs with no preload hints: it cannot ask for a module until the one that imports
// it has arrived and been scanned.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mapText = (html.match(/<script type="importmap">([\s\S]*?)<\/script>/) || [])[1] || '{}';
const importMap = (JSON.parse(mapText).imports) || {};

function resolve(spec, from) {
  if (importMap[spec]) return path.normalize(path.join(root, importMap[spec]));
  for (const k of Object.keys(importMap)) {
    if (k.endsWith('/') && spec.startsWith(k)) return path.normalize(path.join(root, importMap[k] + spec.slice(k.length)));
  }
  if (spec.startsWith('.') || spec.startsWith('/')) return path.normalize(path.join(path.dirname(from), spec));
  return null;
}

const STATIC = /(?:^|[\n;])\s*(?:import|export)\s+(?:[^'"()]*?\sfrom\s+)?['"]([^'"]+)['"]/g;
const DYNAMIC = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;
const cache = new Map();
function info(file) {
  if (cache.has(file)) return cache.get(file);
  const buf = fs.readFileSync(file);
  const src = buf.toString('utf8');
  const stat = [], dyn = [];
  for (const m of src.matchAll(STATIC)) { const r = resolve(m[1], file); if (r) stat.push(r); }
  for (const m of src.matchAll(DYNAMIC)) { const r = resolve(m[1], file); if (r) dyn.push(r); }
  const rec = {
    file, raw: buf.length,
    gzip: zlib.gzipSync(buf, { level: 9 }).length,
    br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
    stat: [...new Set(stat)], dyn: [...new Set(dyn)],
  };
  cache.set(file, rec);
  return rec;
}

// breadth-first over static imports: depth[file] = the earliest round trip in which it can be requested
function graph(entry) {
  const depth = new Map([[entry, 0]]);
  let frontier = [entry];
  while (frontier.length) {
    const next = [];
    for (const f of frontier) {
      for (const d of info(f).stat) {
        if (!depth.has(d)) { depth.set(d, depth.get(f) + 1); next.push(d); }
      }
    }
    frontier = next;
  }
  return depth;
}

function summarize(name, depth, skip = new Set()) {
  const files = [...depth.keys()].filter(f => !skip.has(f));
  const sum = (k) => files.reduce((a, f) => a + info(f)[k], 0);
  const perLevel = {};
  for (const f of files) perLevel[depth.get(f)] = (perLevel[depth.get(f)] || 0) + 1;
  return {
    name, files: files.length, raw: sum('raw'), gzip: sum('gzip'), br: sum('br'),
    maxDepth: Math.max(...files.map(f => depth.get(f))), perLevel,
    largest: files.map(f => ({ file: path.relative(root, f), depth: depth.get(f), raw: info(f).raw, gzip: info(f).gzip, br: info(f).br }))
      .sort((a, b) => b.raw - a.raw).slice(0, 25),
  };
}

const boot = path.join(root, 'src/boot.js');
const main = path.join(root, 'src/main.js');
const bootDepth = graph(boot);
const mainDepth = graph(main);
const out = {
  indexHtml: { raw: Buffer.byteLength(html), gzip: zlib.gzipSync(html).length, br: zlib.brotliCompressSync(html).length },
  menu: summarize('menu (index.html -> src/boot.js)', bootDepth),
  game: summarize('game (src/main.js and everything it imports, less what the menu already loaded)', mainDepth, new Set(bootDepth.keys())),
};

// every other file a deploy carries
function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc); else acc.push(p);
  }
  return acc;
}
const used = new Set([...bootDepth.keys(), ...mainDepth.keys()]);
const srcAll = [...walk(path.join(root, 'src')), ...walk(path.join(root, 'lib'))].filter(f => f.endsWith('.js'));
out.unreached = srcAll.filter(f => !used.has(f)).map(f => ({ file: path.relative(root, f), raw: fs.statSync(f).size }))
  .sort((a, b) => b.raw - a.raw);
out.assets = walk(path.join(root, 'assets')).map(f => ({ file: path.relative(root, f), raw: fs.statSync(f).size }))
  .sort((a, b) => b.raw - a.raw);

// --preload: write src/preload.js, the list the menu page uses to fetch the game's files while the player reads the menu
if (process.argv.includes('--preload')) {
  const skip = new Set(bootDepth.keys());
  const mods = [...mainDepth.keys()].filter(f => !skip.has(f)).sort((a, b) => mainDepth.get(a) - mainDepth.get(b) || info(b).raw - info(a).raw)
    .map(f => './' + path.relative(root, f).split(path.sep).join('/'));
  // the ground and water photos are loaded by THREE.TextureLoader (cross-origin "anonymous"); the surface detail by a plain Image
  const pics = out.assets.filter(a => /^assets\/textures\/.*\.(jpg|jpeg|png|webp)$/i.test(a.file.split(path.sep).join('/')))
    .map(a => a.file.split(path.sep).join('/')).sort().map(f => ['./' + f, /\/surface\//.test(f) ? 0 : 1]);
  const js = `// GENERATED by \`node dev/perf/import-graph.mjs --preload\` (run from the repo root). Do not edit by hand.
//
// While the player reads the menu, fetch every file the game will import and the ground photos, so the click on
// Private Game finds them already here. Without this nothing is downloaded until the click, and the modules then
// arrive in four rounds (a module cannot be asked for until the one that imports it has arrived).
// A list that has gone stale breaks nothing: a file missing from it loads at the click as before, and a file that no
// longer exists is one wasted request. Run the command again after adding or removing modules.
(function () {
  var MODULES = ${JSON.stringify(mods)};
  var PHOTOS = ${JSON.stringify(pics)};
  function go() {
    var c = navigator.connection;
    if (location.protocol === 'file:' || (c && c.saveData) || /[?&]nopreload\\b/.test(location.search)) return;   // ?nopreload: for measuring without it
    for (var i = 0; i < MODULES.length; i++) { var l = document.createElement('link'); l.rel = 'modulepreload'; l.href = MODULES[i]; document.head.appendChild(l); }
    window.__preloadedPhotos = PHOTOS.map(function (p) { var im = new Image(); if (p[1]) im.crossOrigin = 'anonymous'; im.src = p[0]; return im; });
  }
  function soon() { if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1200 }); else setTimeout(go, 300); }
  if (document.readyState === 'complete') soon(); else window.addEventListener('load', soon);
})();
`;
  fs.writeFileSync(path.join(root, 'src/preload.js'), js);
  console.log(`src/preload.js: ${mods.length} modules, ${pics.length} photos`);
  process.exit(0);
}

if (process.argv.includes('--json')) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

const kb = (n) => (n / 1024).toFixed(0).padStart(6) + ' KB';
console.log(`index.html  raw ${kb(out.indexHtml.raw)}  gzip ${kb(out.indexHtml.gzip)}  br ${kb(out.indexHtml.br)}`);
for (const g of [out.menu, out.game]) {
  console.log(`\n${g.name}`);
  console.log(`  files ${g.files}   raw ${kb(g.raw)}   gzip ${kb(g.gzip)}   brotli ${kb(g.br)}   import depth ${g.maxDepth}`);
  console.log('  files first requestable at each depth: ' + Object.entries(g.perLevel).map(([d, n]) => `${d}:${n}`).join('  '));
  console.log('  largest:');
  for (const f of g.largest.slice(0, 15)) console.log(`    ${kb(f.raw)} raw ${kb(f.gzip)} gz ${kb(f.br)} br  d${f.depth}  ${f.file}`);
}
console.log(`\nJS files under src/ and lib/ that neither graph reaches: ${out.unreached.length} (${kb(out.unreached.reduce((a, f) => a + f.raw, 0))})`);
for (const f of out.unreached.slice(0, 12)) console.log(`    ${kb(f.raw)}  ${f.file}`);
console.log(`\nassets/: ${out.assets.length} files, ${kb(out.assets.reduce((a, f) => a + f.raw, 0))}`);
for (const f of out.assets.slice(0, 8)) console.log(`    ${kb(f.raw)}  ${f.file}`);
