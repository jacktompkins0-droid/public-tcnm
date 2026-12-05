// dev/perf/measure.mjs — load the game once in a private headless Chrome and write what it cost to a JSON file.
//
//   python3 -m http.server 8917 --bind 127.0.0.1            (in the repo root, in another terminal)
//   node dev/perf/measure.mjs --gfx ultra --out /tmp/ultra.json
//
// Options
//   --url <u>        page to load            (default http://127.0.0.1:8917/)
//   --gfx <level>    ultra | high | medium   (passed as ?gfx=, the game's own switch)
//   --mem            also tally canvases, WebGL allocations and walk the scene at every loading step
//                    (slows the load a little: use a run WITHOUT --mem for timings)
//   --profile        record a CPU profile of the load and total it by file and by function
//   --trace          record a V8 trace from the click to the start of main.js (compile / evaluate split)
//   --spots          after loading, time frames at the four test spots (see SPOTS below)
//   --frameprofile   with --spots: CPU-profile 90 frames at the station and in the cab (ms per frame by function)
//   --watch <sec>    after loading, leave the game alone for this long and log the frame rate and the resolution
//                    its own governor picks, every 10 s
//   --soak <sec>     then let the game play for this long, reading memory every 30 s
//   --whatif         then free texture canvases and mesh CPU copies in the page and see what memory comes back
//   --eval <file>    then run this file's JavaScript in the page and print what it returns
//   --stop-at-menu   stop once the menu is up
//   --width/--height/--dpr   viewport (default 1440 x 900 at 2x, a 14" laptop)
//   --headful        show the window
// Only one game tab is ever open, and Chrome is closed at the end.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchChrome, sleep } from './cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const opt = {
  url: arg('url', 'http://127.0.0.1:8917/'), gfx: arg('gfx', 'ultra'), out: arg('out', null),
  mem: !!arg('mem', false), profile: !!arg('profile', false), trace: !!arg('trace', false), spots: !!arg('spots', false), frameprofile: !!arg('frameprofile', false),
  soak: +arg('soak', 0), watch: +arg('watch', 0), whatif: !!arg('whatif', false), evalFile: arg('eval', null), stopAtMenu: !!arg('stop-at-menu', false),
  width: +arg('width', 1440), height: +arg('height', 900), dpr: +arg('dpr', 2), headful: !!arg('headful', false),
  debugPort: +arg('debug-port', 9477),
};
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);
const MB = (n) => Math.round(n / 1048576);

// Where frames are timed. Each `go` runs in the page with T = window.TCNM and must leave the camera there.
const SPOTS = [
  { id: 'station', what: 'on foot at the first station (where a new game starts)',
    go: `T.setMode('walk'); T.player.spawn(T.stations[0].x, T.stations[0].z);` },
  { id: 'austin', what: 'on foot in downtown Austin (middle of the street grid)',
    go: `T.setMode('walk'); T.player.spawn(1840, 530);` },
  { id: 'canyon', what: 'on foot beside the Durango & Silverton High Line (cliff ledge above the river)',
    go: `T.setMode('walk'); { const p = T.dsRail.at(4700); T.player.spawn(p[0] + 4, p[2] + 4); }` },
  { id: 'cab-yard', what: 'in the cab of a main-line train as it starts away from its yard (many parked trains in view)',
    go: `{ const e = T.trains.find(e => e.train && e.train.table === T.tableWB && !e.train.loco.mini) || T.trains[0];
          window.__perfCab = e; T.enterDrive(e); e.train.throttleNotch = 8; e.train.v = Math.max(e.train.v, 15); }` },
  { id: 'cab-line', what: 'the same cab a minute later, out on the line at speed',
    go: `{ const e = window.__perfCab; window.__tcnmDt = 1 / 20; window.__tcnmNoRender = true; for (let i = 0; i < 1200; i++) { e.train.throttleNotch = 8; T.scene.updateMatrixWorld(true); T.step(); } window.__tcnmNoRender = false; window.__tcnmDt = 1 / 60; }` },
];

const out = { when: new Date().toISOString(), opt, chrome: null, gpu: null, marks: null, phases: [], memory: {}, network: null };
const chrome = await launchChrome({ width: opt.width, height: opt.height, headless: !opt.headful, debugPort: opt.debugPort });
out.chrome = chrome.version.Browser;
let samples = [], sampling = true;
(async () => { while (sampling) { const m = chrome.memory(); samples.push({ t: Date.now(), renderer: m.renderer, gpu: m.gpu }); await sleep(1000); } })();

try {
  const page = await chrome.newPage();
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Performance.enable'); await page.send('Network.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: opt.dpr, mobile: false });
  const probe = fs.readFileSync(path.join(here, 'probe.js'), 'utf8');
  const popts = { canvas: opt.mem, gl: opt.mem, walk: opt.mem, canvasWho: opt.mem && !!opt.evalFile };
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__PERF_OPTS=${JSON.stringify(popts)};\n${probe}` });

  // network bookkeeping from the browser's side (bytes on the wire, protocol, cache)
  const reqs = new Map();
  page.on('Network.requestWillBeSent', (p) => reqs.set(p.requestId, { url: p.request.url, t0: p.timestamp, initiator: p.initiator && p.initiator.type }));
  page.on('Network.responseReceived', (p) => { const r = reqs.get(p.requestId); if (r) { r.status = p.response.status; r.protocol = p.response.protocol; r.mime = p.response.mimeType; r.enc = p.response.headers['content-encoding'] || p.response.headers['Content-Encoding'] || ''; r.cache = p.response.headers['cache-control'] || p.response.headers['Cache-Control'] || ''; r.fromCache = !!p.response.fromDiskCache; } });
  page.on('Network.loadingFinished', (p) => { const r = reqs.get(p.requestId); if (r) { r.t1 = p.timestamp; r.wire = p.encodedDataLength; } });
  page.on('Network.dataReceived', (p) => { const r = reqs.get(p.requestId); if (r) r.body = (r.body || 0) + p.dataLength; });
  const consoleErrors = [];
  page.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));

  const url = opt.url + (opt.url.includes('?') ? '&' : '?') + 'gfx=' + opt.gfx + '&fresh';
  log('loading', url);
  const navT = Date.now();
  await page.send('Page.navigate', { url });
  // ---- menu -------------------------------------------------------------------------------------
  for (let i = 0; i < 600; i++) { await sleep(100); if (await page.eval('!!(window.__perf && window.__perf.marks.menu)').catch(() => false)) break; }
  const menu = await page.eval(`(() => { const n = performance.getEntriesByType('navigation')[0]; return { menu: __perf.marks.menu, responseEnd: n.responseEnd, domContentLoaded: n.domContentLoadedEventEnd, loadEvent: n.loadEventEnd, heap: performance.memory.usedJSHeapSize }; })()`);
  out.menu = menu;
  log(`menu after ${Math.round(menu.menu)} ms`);
  await sleep(1500);
  out.gpu = await page.eval(`(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return c ? { renderer: e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER), maxTex: c.getParameter(c.MAX_TEXTURE_SIZE), dpr: devicePixelRatio, w: innerWidth, h: innerHeight } : null; })()`);
  log('gpu', JSON.stringify(out.gpu));
  await page.send('HeapProfiler.collectGarbage');
  out.memory.menu = { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() };
  out.networkMenu = netSummary(reqs);
  if (opt.stopAtMenu) throw { done: true };

  // ---- the load ---------------------------------------------------------------------------------
  if (opt.profile) { await page.send('Profiler.enable'); await page.send('Profiler.setSamplingInterval', { interval: 1000 }); await page.send('Profiler.start'); }
  let traceEvents = null, traceDone = null;
  if (opt.trace) {
    traceEvents = [];
    page.on('Tracing.dataCollected', (p) => traceEvents.push(...p.value));
    traceDone = new Promise((r) => page.on('Tracing.tracingComplete', r));
    await page.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['v8', 'v8.compile', 'devtools.timeline', 'loading', 'disabled-by-default-v8.compile'] } });
  }
  samples = [];
  await page.eval('__perf.clickSolo()');
  log('clicked Private Game');
  let lastMsg = '', tracing = opt.trace;
  for (let i = 0; i < 1800; i++) {
    await sleep(1000);
    const s = await page.eval(`({ ff: __perf.marks.firstFrame || 0, ms: __perf.marks.mainStart || 0, msg: __perf.status.length ? __perf.status[__perf.status.length - 1].msg : '', err: __perf.errors.slice(-3) })`, { timeout: 120000 }).catch(() => null);
    if (!s) continue;
    if (tracing && s.ms) { tracing = false; await page.send('Tracing.end'); await traceDone; }
    if (s.msg !== lastMsg) { lastMsg = s.msg; log('  ' + s.msg.replace(/\s+\d+%$/, '')); }
    if (s.err.length && /Could not start/.test(s.msg)) { out.failed = s.err; break; }
    if (s.ff) break;
  }
  if (opt.profile) {
    const { profile } = await page.send('Profiler.stop');
    out.profile = summarizeProfile(profile);
  }
  if (traceEvents) out.trace = summarizeTrace(traceEvents);
  const perf = await page.eval(`({ marks: __perf.marks, status: __perf.status, overhead: __perf.overhead, errors: __perf.errors })`);
  out.marks = perf.marks; out.errors = perf.errors.concat(consoleErrors); out.probeOverheadMs = perf.overhead;
  out.phases = phases(perf.status, perf.marks);
  out.peak = { renderer: Math.max(...samples.map(s => s.renderer)), gpu: Math.max(...samples.map(s => s.gpu)), both: Math.max(...samples.map(s => s.renderer + s.gpu)) };
  out.memory.firstFrameRaw = { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() };
  out.network = netSummary(reqs);
  log(`first frame ${Math.round(perf.marks.firstFrame - perf.marks.click)} ms after the click; peak RSS renderer ${MB(out.peak.renderer)} MB + GPU process ${MB(out.peak.gpu)} MB`);

  await sleep(3000);
  await page.send('HeapProfiler.collectGarbage');
  await sleep(1000);
  out.memory.firstFrame = { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() };
  out.scene = await page.eval(`(() => { const T = window.TCNM, r = T.renderer; const t = __perf.sceneTotals(true); return {
      info: { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs.length },
      totals: t, byChild: __perf.sceneByChild().sort((a, b) => (b.geoBytes + b.texBytes) - (a.geoBytes + a.texBytes)).slice(0, 60),
      byStep: Object.values(__perf.sceneByChild().reduce((m, c) => { const k = c.step || '(not recorded: run with --mem)'; const e = m[k] = m[k] || { step: k, children: 0, objects: 0, tris: 0, geoBytes: 0, texBytes: 0 }; e.children++; e.objects += c.objects; e.tris += c.tris; e.geoBytes += c.geoBytes; e.texBytes += c.texBytes; return m; }, {})).sort((a, b) => (b.geoBytes + b.texBytes) - (a.geoBytes + a.texBytes)),
      children: T.scene.children.length, shadow: T.sun.shadow.mapSize.x, drawBuffer: [r.domElement.width, r.domElement.height], pixelRatio: r.getPixelRatio(),
      canvas: __perf.canvasTally(), canvasSizes: __perf.canvasSizes(), gl: { ...__perf.gl }, lateAdds: __perf.lateAdds, trains: T.trains.length, roster: T.ROSTER.length }; })()`, { timeout: 180000 });

  // ---- left alone at the starting station: what does the game's own governor settle on? -----------
  if (opt.watch) {
    out.watch = await page.eval(`__perf.watch(${opt.watch * 1000}, 10000)`, { timeout: opt.watch * 1000 + 60000 });
    for (const w of out.watch) log(`  watch ${w.at}s: ${w.fps} fps, resolution ${w.resolution} of ${w.ofMax}, occlusion ${w.occlusion}, buffer ${w.buffer}`);
  }
  // ---- frame cost at the test spots -------------------------------------------------------------
  if (opt.spots) {
    out.spots = [];
    for (const s of SPOTS) {
      try {
        await page.eval(`(() => { const T = window.TCNM; window.__tcnmFreeze = true; window.__tcnmDt = 1 / 60; ${s.go}; for (let i = 0; i < 90; i++) T.step(); return 1; })()`, { timeout: 300000 });
        await sleep(500);
        const b = await page.eval(`__perf.bench(120, 60, 'full')`, { timeout: 300000 });   // the level's full resolution, occlusion on
        const f = await page.eval(`__perf.bench(120, 30, 'floor')`, { timeout: 300000 });  // the lowest the game's governor goes
        const v = await page.eval(`(() => { const e = window.__perfCab; return e ? Math.round(e.train.speedMph()) : null; })()`).catch(() => null);
        let fp = null;
        if (opt.frameprofile && (s.id === 'station' || s.id === 'cab-yard')) {   // where does a frame's CPU time go?
          await page.send('Profiler.enable'); await page.send('Profiler.setSamplingInterval', { interval: 500 }); await page.send('Profiler.start');
          await page.eval(`__perf.bench(90, 5, 'full')`, { timeout: 300000 });
          fp = summarizeProfile((await page.send('Profiler.stop')).profile, 90);
        }
        out.spots.push({ id: s.id, what: s.what, ...b, floor: f, mph: v, frameProfile: fp });
        log(`  ${s.id}: full ${b.totMed.toFixed(1)} ms a frame at ${b.buffer} (cpu ${b.cpuMed.toFixed(1)}), ${b.calls} draw calls, ${(b.tris / 1e6).toFixed(2)} M triangles; floor ${f.totMed.toFixed(1)} ms at ${f.buffer}, ${f.calls} draw calls`);
      } catch (e) { out.spots.push({ id: s.id, error: e.message }); log('  ' + s.id + ' failed: ' + e.message); }
    }
    await page.send('HeapProfiler.collectGarbage');
    out.memory.afterSpots = { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() };
    out.sceneAfterSpots = await page.eval(`(() => { const r = TCNM.renderer, t = __perf.sceneTotals(false); return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, geoBytes: t.geoBytes, texBytes: t.texBytes, tris: t.tris, objects: t.objects, gl: { ...__perf.gl }, canvas: __perf.canvasTally() }; })()`, { timeout: 180000 });
  }
  // ---- a few minutes of play --------------------------------------------------------------------
  if (opt.soak) {
    await page.eval(`(window.__tcnmFreeze = false, window.__tcnmDt = 0, 1)`);
    out.soak = [];
    for (let t = 0; t < opt.soak; t += 30) {
      await sleep(30000);
      const m = { t: t + 30, ...(await pageMem(page)), proc: chrome.memory() };
      out.soak.push(m);
      log(`  soak ${t + 30}s: heap ${MB(m.heapUsed)} MB, renderer RSS ${MB(m.proc.renderer)} MB, GPU RSS ${MB(m.proc.gpu)} MB`);
    }
    await page.send('HeapProfiler.collectGarbage');
    out.memory.afterSoak = { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() };
    out.sceneAfterSoak = await page.eval(`(() => { const r = TCNM.renderer, t = __perf.sceneTotals(false); return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, geoBytes: t.geoBytes, texBytes: t.texBytes, tris: t.tris, objects: t.objects, gl: { ...__perf.gl }, canvas: __perf.canvasTally() }; })()`, { timeout: 180000 });
  }
  // ---- what-if experiments, done in the loaded page (no game file is changed) ----------------------
  //  1. give back the pixels of every canvas a texture was drawn on (the picture is already on the GPU)
  //  2. give back the CPU copy of every mesh's vertex data (also already on the GPU)
  if (opt.whatif) {
    const snap = async () => { await page.send('HeapProfiler.collectGarbage'); await sleep(6000); return { ...(await pageMem(page)), proc: chrome.memory(), footprint: chrome.footprint() }; };
    await page.eval(`(window.__tcnmFreeze = true, 1)`);
    out.whatif = { before: await snap() };
    out.whatif.canvasFreed = await page.eval(`(() => { const seen = new Set(); let n = 0, bytes = 0;
      const each = (m) => { const look = (v) => { if (v && v.isTexture && !(v.userData && v.userData.late) && v.image && !seen.has(v.image) && /canvas/i.test(v.image.tagName || v.image.constructor.name)) { seen.add(v.image); n++; bytes += v.image.width * v.image.height * 4; v.image.width = 0; v.image.height = 0; } };
        for (const k in m) look(m[k]); if (m.uniforms) for (const k in m.uniforms) look(m.uniforms[k] && m.uniforms[k].value); };
      TCNM.scene.traverse((o) => { const m = o.material; if (m) for (const mm of (Array.isArray(m) ? m : [m])) each(mm); });
      return { canvases: n, bytes }; })()`, { timeout: 300000 });
    out.whatif.afterCanvas = await snap();
    out.whatif.geoFreed = await page.eval(`(() => { const seen = new Set(); let n = 0, bytes = 0;
      TCNM.scene.traverse((o) => { const g = o.geometry; if (!g || !g.attributes || seen.has(g)) return; seen.add(g);
        if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox();
        const drop = (a) => { if (a && a.array && a.array.byteLength && !a.isInterleavedBufferAttribute) { bytes += a.array.byteLength; a.array = new a.array.constructor(0); } };
        for (const k in g.attributes) drop(g.attributes[k]); drop(g.index); n++; });
      return { geometries: n, bytes }; })()`, { timeout: 300000 });
    out.whatif.afterGeo = await snap();
    const w = out.whatif, d = (a, b, k) => MB((a.footprint[k] || 0) - (b.footprint[k] || 0));
    log(`  what-if: freeing ${w.canvasFreed.canvases} canvases (${MB(w.canvasFreed.bytes)} MB of pixels) cut the tab by ${d(w.before, w.afterCanvas, 'renderer')} MB and the GPU process by ${d(w.before, w.afterCanvas, 'gpu')} MB`);
    log(`  what-if: freeing ${w.geoFreed.geometries} meshes' CPU copies (${MB(w.geoFreed.bytes)} MB) cut the tab by ${d(w.afterCanvas, w.afterGeo, 'renderer')} MB and the GPU process by ${d(w.afterCanvas, w.afterGeo, 'gpu')} MB`);
  }
  if (opt.evalFile) {
    const r = await page.eval(fs.readFileSync(opt.evalFile, 'utf8'), { timeout: 600000 });
    out.eval = r; console.log(JSON.stringify(r, null, 1));
  }
} catch (e) {
  if (!e.done) { out.error = String(e && e.stack || e); log('ERROR', out.error); }
} finally {
  sampling = false;
  await chrome.close();
}
if (opt.out) { fs.writeFileSync(opt.out, JSON.stringify(out, null, 1)); log('wrote', opt.out); }
else console.log(JSON.stringify({ menu: out.menu, marks: out.marks, phases: out.phases, peak: out.peak, memory: out.memory, spots: out.spots }, null, 1));

// ---------------------------------------------------------------------------------------------------
async function pageMem(page) {
  const { metrics } = await page.send('Performance.getMetrics').catch(async () => { await page.send('Performance.enable'); return page.send('Performance.getMetrics'); });
  const m = Object.fromEntries(metrics.map(x => [x.name, x.value]));
  const extra = await page.eval(`(() => ({ canvas: window.__perf ? __perf.canvasTally() : null, gl: window.__perf ? { ...__perf.gl } : null }))()`).catch(() => ({}));
  return { heapUsed: m.JSHeapUsedSize, heapTotal: m.JSHeapTotalSize, nodes: m.Nodes, ...extra };
}

function netSummary(reqs) {
  const list = [...reqs.values()].filter(r => r.t1 != null && /^https?:/.test(r.url));
  const sum = (k) => list.reduce((a, r) => a + (r[k] || 0), 0);
  const byType = {};
  for (const r of list) { const k = /\.js(\?|$)/.test(r.url) ? 'js' : /\.(jpg|png|webp|ico)(\?|$)/.test(r.url) ? 'image' : /\.html?(\?|$)|\/(\?|$)/.test(r.url) ? 'html' : 'other'; (byType[k] = byType[k] || { n: 0, wire: 0, body: 0 }); byType[k].n++; byType[k].wire += r.wire || 0; byType[k].body += r.body || 0; }
  const t0 = Math.min(...list.map(r => r.t0)), t1 = Math.max(...list.map(r => r.t1));
  return {
    requests: list.length, wire: sum('wire'), body: sum('body'), byType,
    hosts: Object.fromEntries([...new Set(list.map(r => new URL(r.url).host))].map(h => [h, list.filter(r => new URL(r.url).host === h).length])),
    other: list.filter(r => new URL(r.url).host !== new URL(opt.url).host).map(r => ({ url: r.url.slice(0, 120), wire: r.wire })), spanMs: Math.round((t1 - t0) * 1000),
    protocols: [...new Set(list.map(r => r.protocol))], encodings: Object.fromEntries([...new Set(list.map(r => r.enc))].map(e => [e || 'none', list.filter(r => r.enc === e).length])),
    cacheControl: [...new Set(list.map(r => r.cache))], fromCache: list.filter(r => r.fromCache).length,
    largest: list.slice().sort((a, b) => (b.wire || 0) - (a.wire || 0)).slice(0, 15).map(r => ({ url: r.url.replace(/^https?:\/\/[^/]+/, ''), wire: r.wire, body: r.body, ms: Math.round((r.t1 - r.t0) * 1000) })),
  };
}

// one row per loading-screen message: how long until the next one, and what memory did meanwhile
function phases(status, marks) {
  const rows = [];
  const st = status.filter(s => s.t >= (marks.click || 0));
  for (let i = 0; i < st.length; i++) {
    const s = st[i], msg = s.msg.replace(/\s+\d+%$/, '');
    const end = i + 1 < st.length ? st[i + 1].t : (marks.firstFrame || s.t);
    const nxt = st[i + 1] || null;
    const last = rows[rows.length - 1];
    const d = { ms: end - s.t };
    if (last && last.msg === msg) { last.ms += d.ms; last.end = nxt; continue; }
    rows.push({ msg, ms: d.ms, start: s, end: nxt });
  }
  return rows.map(r => {
    const a = r.start, b = r.end, o = { msg: r.msg, ms: Math.round(r.ms) };
    if (b) {
      if (a.heap != null) o.heapDelta = b.heap - a.heap;
      if (a.canvas) { o.canvasDelta = b.canvas.bytes - a.canvas.bytes; o.canvasMade = b.canvas.made - a.canvas.made; }
      if (a.gl) { o.glBuf = b.gl.bufBytes - a.gl.bufBytes; o.glTex = b.gl.texBytes - a.gl.texBytes; }
      if (a.scene && b.scene) { o.geoDelta = b.scene.geoBytes - a.scene.geoBytes; o.texDelta = b.scene.texBytes - a.scene.texBytes; o.trisDelta = b.scene.tris - a.scene.tris; o.objDelta = b.scene.objects - a.scene.objects; }
      o.heapAfter = b.heap;
    }
    return o;
  });
}

// CPU profile -> time by file (self) and by function (self and with everything it called)
function summarizeProfile(profile, perFrames = 1) {
  const nodes = new Map(profile.nodes.map(n => [n.id, n]));
  const self = new Map();
  const dts = profile.timeDeltas, smp = profile.samples;
  for (let i = 0; i < smp.length; i++) self.set(smp[i], (self.get(smp[i]) || 0) + (dts[i] || 0) / 1000);
  const parent = new Map();
  for (const n of profile.nodes) for (const c of (n.children || [])) parent.set(c, n.id);
  const short = (u) => (u || '').replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '');
  const byFile = {}, bySelfFn = {}, byTotalFn = {}, byMainLine = {};
  let total = 0;
  for (const [id, ms] of self) {
    const n = nodes.get(id), cf = n.callFrame, file = short(cf.url) || cf.functionName || '(native)';
    total += ms;
    byFile[file] = (byFile[file] || 0) + ms;
    const key = `${cf.functionName || '(anonymous)'}  ${short(cf.url)}:${cf.lineNumber + 1}`;
    bySelfFn[key] = (bySelfFn[key] || 0) + ms;
    // inclusive: credit every distinct function on the stack once
    const seen = new Set(); let top = null, topChild = null;
    for (let p = id; p != null; p = parent.get(p)) {
      const q = nodes.get(p), f = q.callFrame;
      const k = `${f.functionName || '(anonymous)'}  ${short(f.url)}:${f.lineNumber + 1}`;
      if (!seen.has(k)) { seen.add(k); byTotalFn[k] = (byTotalFn[k] || 0) + ms; }
      if (short(f.url) === 'src/main.js' && !f.functionName) { top = q; }
      if (parent.get(p) != null && nodes.get(parent.get(p)).callFrame.url && short(nodes.get(parent.get(p)).callFrame.url) === 'src/main.js' && !nodes.get(parent.get(p)).callFrame.functionName) topChild = q;
    }
    // what main.js's top-level code called directly (the build functions)
    if (topChild) { const f = topChild.callFrame; const k = `${f.functionName || '(anonymous)'}  ${short(f.url)}:${f.lineNumber + 1}`; byMainLine[k] = (byMainLine[k] || 0) + ms; }
    else if (top) byMainLine['(main.js top-level code itself)'] = (byMainLine['(main.js top-level code itself)'] || 0) + ms;
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ k, ms: perFrames > 1 ? +(v / perFrames).toFixed(2) : Math.round(v) }));
  return { totalMs: Math.round(total), byFile: top(byFile, 60), bySelfFn: top(bySelfFn, 60), byTotalFn: top(byTotalFn, 120), calledFromMain: top(byMainLine, 120) };
}

function summarizeTrace(events) {
  const byName = {};
  for (const e of events) { if (e.ph !== 'X' || !e.dur) continue; (byName[e.name] = byName[e.name] || { n: 0, ms: 0 }); byName[e.name].n++; byName[e.name].ms += e.dur / 1000; }
  const mods = events.filter(e => e.ph === 'X' && /v8\.(compileModule|evaluateModule)|EvaluateScript|v8\.compile$/i.test(e.name))
    .map(e => ({ name: e.name, ms: +(e.dur / 1000).toFixed(1), url: (e.args?.data?.url || e.args?.fileName || '').replace(/^https?:\/\/[^/]+\//, '') }))
    .sort((a, b) => b.ms - a.ms).slice(0, 40);
  return { byName: Object.entries(byName).sort((a, b) => b[1].ms - a[1].ms).slice(0, 50).map(([k, v]) => ({ k, n: v.n, ms: Math.round(v.ms) })), modules: mods };
}
