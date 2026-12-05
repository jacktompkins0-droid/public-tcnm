// dev/alaska-check.mjs — load the game once in a private headless Chrome, note what the load cost, then run a
// list of steps in the page (each step: some JavaScript, then an optional screenshot). Written for checking the
// Alaska region, but the steps file can do anything.
//
//   python3 -m http.server 8921 --bind 127.0.0.1                (in the repo root, in another terminal)
//   node dev/alaska-check.mjs --steps dev/alaska-steps.mjs --shots /tmp/shots --out /tmp/alaska.json
//
// A steps file is a module whose default export is an array of
//   { name, js, shot, wait }
//     js    an expression run in the page (T = window.TCNM is NOT predefined: write window.TCNM). Promises are awaited.
//     shot  file name (inside --shots) for a PNG taken after the step
//     wait  milliseconds to let the game run on its own before the screenshot (default 0)
// Options: --url (default http://127.0.0.1:8921/), --gfx (medium), --debug-port (9521), --width/--height/--dpr,
//          --no-steps (only measure the load).
// Only one game tab is ever open, and Chrome is closed at the end.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, sleep } from './perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const opt = {
  url: arg('url', 'http://127.0.0.1:8921/'), gfx: arg('gfx', 'medium'), out: arg('out', null), steps: arg('steps', null),
  shots: arg('shots', null), width: +arg('width', 1280), height: +arg('height', 800), dpr: +arg('dpr', 1), debugPort: +arg('debug-port', 9521),
};
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);
const MB = (n) => Math.round((n || 0) / 1048576);

const out = { when: new Date().toISOString(), opt, load: null, errors: [], console: [], steps: [] };
const chrome = await launchChrome({ width: opt.width, height: opt.height, headless: true, debugPort: opt.debugPort });
try {
  const page = await chrome.newPage();
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Performance.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: opt.dpr, mobile: false });
  const probe = fs.readFileSync(path.join(here, 'perf', 'probe.js'), 'utf8');
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__PERF_OPTS={};\n${probe}` });
  page.on('Runtime.exceptionThrown', (p) => out.errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  page.on('Runtime.consoleAPICalled', (p) => {
    if (p.type !== 'error' && p.type !== 'warning') return;
    out.console.push({ type: p.type, text: p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400) });
  });

  const url = opt.url + (opt.url.includes('?') ? '&' : '?') + 'gfx=' + opt.gfx + '&fresh';
  log('loading', url);
  await page.send('Page.navigate', { url });
  for (let i = 0; i < 600; i++) { await sleep(100); if (await page.eval('!!(window.__perf && window.__perf.marks.menu)').catch(() => false)) break; }
  await sleep(1000);
  await page.eval('__perf.clickSolo()');
  let last = '';
  for (let i = 0; i < 900; i++) {
    await sleep(1000);
    const s = await page.eval(`({ ff: __perf.marks.firstFrame || 0, msg: __perf.status.length ? __perf.status[__perf.status.length - 1].msg : '', err: __perf.errors.slice(-3) })`, { timeout: 120000 }).catch(() => null);
    if (!s) continue;
    if (s.msg !== last) { last = s.msg; log('  ' + s.msg.replace(/\s+\d+%$/, '')); }
    if (s.err.length && /Could not start/.test(s.msg)) { out.failed = s.err; break; }
    if (s.ff) break;
  }
  const perf = await page.eval(`({ marks: __perf.marks, errors: __perf.errors })`);
  out.errors.push(...perf.errors);
  await sleep(3000);
  await page.send('HeapProfiler.collectGarbage');
  await sleep(1000);
  const { metrics } = await page.send('Performance.getMetrics');
  const heap = (metrics.find((m) => m.name === 'JSHeapUsedSize') || {}).value;
  const proc = chrome.memory(), foot = chrome.footprint();
  const scene = await page.eval(`(() => { const r = window.TCNM.renderer; return { geometries: r.info.memory.geometries, textures: r.info.memory.textures, children: window.TCNM.scene.children.length, trains: window.TCNM.trains.length }; })()`);
  out.load = {
    firstFrameMs: Math.round(perf.marks.firstFrame - perf.marks.click),
    heapMB: MB(heap), rendererRssMB: MB(proc.renderer), gpuRssMB: MB(proc.gpu),
    rendererFootprintMB: MB(foot.renderer), gpuFootprintMB: MB(foot.gpu), scene,
  };
  log('load', JSON.stringify(out.load));

  if (opt.steps) {
    if (opt.shots) fs.mkdirSync(opt.shots, { recursive: true });
    const steps = (await import(pathToFileURL(path.resolve(opt.steps)).href)).default;
    for (const st of steps) {
      const row = { name: st.name };
      try {
        if (st.js) row.result = await page.eval(st.js, { timeout: 900000 });
        if (st.wait) await sleep(st.wait);
        if (st.mem) {                              // memory after this step, garbage collected first
          await page.send('HeapProfiler.collectGarbage');
          await sleep(800);
          const { metrics } = await page.send('Performance.getMetrics');
          const foot = chrome.footprint();
          row.mem = { heapMB: MB((metrics.find((m) => m.name === 'JSHeapUsedSize') || {}).value), rendererFootprintMB: MB(foot.renderer), gpuFootprintMB: MB(foot.gpu) };
        }
        if (st.shot && opt.shots) {
          const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
          const file = path.join(opt.shots, st.shot);
          fs.writeFileSync(file, Buffer.from(data, 'base64'));
          row.shot = file;
        }
      } catch (e) { row.error = String(e && e.message || e); }
      row.errorsSoFar = out.errors.length;
      out.steps.push(row);
      log('step', st.name, row.error ? 'ERROR ' + row.error : JSON.stringify(row.result ?? null).slice(0, 600), row.mem ? JSON.stringify(row.mem) : '');
    }
  }
  out.errors.push(...(await page.eval('__perf.errors')).filter((e) => !out.errors.includes(e)));
} catch (e) {
  out.error = String(e && e.stack || e); log('ERROR', out.error);
} finally {
  await chrome.close();
}
if (opt.out) { fs.writeFileSync(opt.out, JSON.stringify(out, null, 1)); log('wrote', opt.out); }
console.log(JSON.stringify({ load: out.load, errors: out.errors, console: out.console.slice(0, 40), failed: out.failed, error: out.error }, null, 1));
