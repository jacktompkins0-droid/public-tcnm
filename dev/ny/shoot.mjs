// dev/ny/shoot.mjs — load the game (or a lab page) in a private headless Chrome, run steps in the page and
// save a picture after each one. Used to check New York (docs/new-york.md).
//
//   python3 -m http.server 8924 --bind 127.0.0.1          (in the repo root)
//   node dev/ny/shoot.mjs --steps dev/ny/audit.mjs --out /tmp/ny
//
// A steps file exports `default`: an array of { name, js, lab?, wait? }.
//   js    runs in the page (may be async). Its return value is printed.
//   name  a picture <name>.png is written after the step (leave it out for no picture)
// Options: --lab <url>   open this page instead of the game (no menu, no loading)
//          --copy <dir>  also copy every picture there
//          --width / --height (1440 x 900)
// Page helpers (window.NYS) are defined in PAGE below. Chrome is always closed at the end.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChrome, sleep } from '../perf/cdp.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const opt = { steps: arg('steps'), out: arg('out', '/tmp/ny'), lab: arg('lab', null), copy: arg('copy', null), width: +arg('width', 1440), height: +arg('height', 900), port: +arg('port', 8924) };
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);
fs.mkdirSync(opt.out, { recursive: true });
if (opt.copy) fs.mkdirSync(opt.copy, { recursive: true });
const steps = (await import(pathToFileURL(path.resolve(opt.steps)).href)).default;

// helpers that live in the page
const PAGE = `
window.NYS = (() => {
  const T = () => window.TCNM;
  const NY = { x: 12500, z: -7200 };
  return {
    NY,
    // walk the player to a spot in New York (local metres from the city's centre) and let the game run
    go(lx, lz, frames = 40) {
      const t = T(); window.__tcnmFreeze = false;
      if (t.setMode) t.setMode('walk');
      t.player.spawn(NY.x + lx, NY.z + lz);
      window.__tcnmDt = 1 / 30;
      for (let i = 0; i < frames; i++) t.step();
      window.__tcnmDt = 0;
    },
    run(frames = 30, dt = 1 / 30) { const t = T(); window.__tcnmFreeze = false; window.__tcnmDt = dt; for (let i = 0; i < frames; i++) t.step(); window.__tcnmDt = 0; },
    sky(m) { T().weatherFx.setSky(m); this.run(8); },
    // hide (or show) everything on the page except the game's picture
    hud(on) { for (const el of document.body.children) { if (el.tagName === 'CANVAS' || (el.querySelector && el.querySelector('canvas') && el.id !== 'hud')) continue; el.style.visibility = on ? '' : 'hidden'; } },
    // a picture through the game's own renderer (shadows, post-processing) from any viewpoint, local metres
    view(px, py, pz, tx, ty, tz, fov = 55) {
      const t = T(), c = t.camera; window.__tcnmFreeze = true;
      c.position.set(NY.x + px, py, NY.z + pz); c.fov = fov; c.updateProjectionMatrix();
      c.up.set(0, 1, 0); c.lookAt(NY.x + tx, ty, NY.z + tz); c.updateMatrixWorld(true);
      t.settleCull(); t.gfx.update(0); t.gfx.render(0);
    },
    top(lx, lz, half = 150) { T().settleCull(); T().gfx.topDown(NY.x + lx, NY.z + lz, half); },
    info() { const r = T().renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geos: r.memory.geometries, tex: r.memory.textures }; },
  };
})();`;

const chrome = await launchChrome({ width: opt.width, height: opt.height, debugPort: 9484 });
const errors = [];
let failed = false;
try {
  const page = await chrome.newPage();
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: 1, mobile: false });
  page.on('Runtime.exceptionThrown', (p) => errors.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 400)));
  page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push('console.error: ' + p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)); });
  const url = opt.lab ? `http://127.0.0.1:${opt.port}/${opt.lab}` : `http://127.0.0.1:${opt.port}/?gfx=medium&fresh`;
  log('loading', url);
  await page.send('Page.navigate', { url });
  if (opt.lab) await sleep(4000);
  else {
    for (let i = 0; i < 600; i++) { await sleep(200); if (await page.eval(`!!document.querySelector('[data-act="solo"]')`).catch(() => false)) break; }
    await sleep(800);
    await page.eval(`document.querySelector('[data-act="solo"]').click()`);
    const t0 = Date.now();
    for (let i = 0; i < 900; i++) {
      await sleep(1000);
      const s = await page.eval(`({ done: !document.getElementById('loading') && !!window.TCNM, msg: (document.getElementById('loading') || {}).innerText || '' })`, { timeout: 120000 }).catch(() => null);
      if (s && /Could not start/.test(s.msg)) throw new Error('game did not start: ' + s.msg.slice(0, 300));
      if (s && s.done) break;
    }
    log(`game loaded in ${Math.round((Date.now() - t0) / 1000)} s; errors so far: ${errors.length}`);
    await sleep(1500);
    await page.eval(PAGE);
  }
  for (const st of steps) {
    try {
      if (st.gc) { await page.send('HeapProfiler.enable').catch(() => {}); await page.send('HeapProfiler.collectGarbage'); }   // gc: true — collect garbage first, for honest heap figures
      const r = await page.eval(`(async () => { ${st.js || ''} })()`, { timeout: 300000 });
      if (r !== undefined) console.log(`[${st.name || 'step'}]`, typeof r === 'string' ? r : JSON.stringify(r));
    } catch (e) { failed = true; errors.push(`step ${st.name}: ${e.message.slice(0, 500)}`); log('STEP FAILED', st.name, e.message.slice(0, 300)); continue; }
    if (st.wait) await sleep(st.wait);
    if (st.name && !st.noshot) {
      await sleep(250);
      const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
      const f = path.join(opt.out, st.name + '.png');
      fs.writeFileSync(f, Buffer.from(data, 'base64'));
      if (opt.copy) fs.copyFileSync(f, path.join(opt.copy, st.name + '.png'));
      log('saved', f);
    }
  }
} catch (e) { failed = true; log('FAILED', e.message); }
finally { await chrome.close(); }
console.log('ERRORS ' + errors.length); for (const e of errors) console.log('  ' + e);
process.exit(failed ? 1 : 0);
