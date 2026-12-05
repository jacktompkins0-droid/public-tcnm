// dev/shot.mjs — load the game in a private headless Chrome, go to places, and save a picture of each.
//
//   python3 -m http.server 8917 --bind 127.0.0.1                    (in the repo root, in another terminal)
//   node dev/shot.mjs --shots my-shots.mjs --out /tmp/pics [--gfx medium] [--url http://127.0.0.1:8917/]
//
// The shots file default-exports a list: [{ name: '01-durango-depot', go: `T.setMode('walk'); T.player.spawn(x, z);`,
// frames: 120 }]. `go` runs in the page with T = window.TCNM and must leave the camera where the picture is wanted;
// `frames` game frames are then stepped so the place settles. A `go` may return a value: it is printed.
// If `go` sets window.__look = [x, heightAboveGround, z, targetX, targetHeightAboveGround, targetZ], one frame is then drawn
// from that fixed camera instead of the player's view. `sky: 'night'` (or any of the game's sky modes) sets the time of day;
// the menus are hidden and the sky is held at day otherwise.
// Page errors are printed at the end, and the exit code is 1 if there were any.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome, sleep } from './perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1]; };
const opt = { url: arg('url', 'http://127.0.0.1:8917/'), gfx: arg('gfx', 'medium'), out: arg('out', '.'), shots: arg('shots', null),
  width: +arg('width', 1440), height: +arg('height', 900), debugPort: +arg('debug-port', 9478) };
if (!opt.shots) { console.error('need --shots <file.mjs>'); process.exit(2); }
const shots = (await import(pathToFileURL(path.resolve(opt.shots)).href)).default;
fs.mkdirSync(opt.out, { recursive: true });
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);

const chrome = await launchChrome({ width: opt.width, height: opt.height, debugPort: opt.debugPort });
const errors = [];
try {
  const page = await chrome.newPage();
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: 1, mobile: false });
  const probe = fs.readFileSync(path.join(here, 'perf', 'probe.js'), 'utf8');
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__PERF_OPTS={};\n${probe}` });
  page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push('console.error: ' + p.args.map(a => a.value ?? a.description ?? '').join(' ')); });
  const url = opt.url + (opt.url.includes('?') ? '&' : '?') + 'gfx=' + opt.gfx + '&fresh';
  log('loading', url);
  await page.send('Page.navigate', { url });
  for (let i = 0; i < 600; i++) { await sleep(100); if (await page.eval('!!(window.__perf && window.__perf.marks.menu)').catch(() => false)) break; }
  await page.eval('__perf.clickSolo()');
  let last = '';
  for (let i = 0; i < 900; i++) {
    await sleep(1000);
    const s = await page.eval(`({ ff: __perf.marks.firstFrame || 0, msg: __perf.status.length ? __perf.status[__perf.status.length - 1].msg : '', err: __perf.errors.slice(-3) })`, { timeout: 120000 }).catch(() => null);
    if (!s) continue;
    if (s.msg !== last) { last = s.msg; log('  ' + s.msg); }
    if (s.err.length && /Could not start/.test(s.msg)) { errors.push(...s.err); throw new Error('the game could not start'); }
    if (s.ff) break;
  }
  log('first frame');
  // pictures show the world, not the menus: hide everything but the game's canvas, and hold the sky at day unless a shot says otherwise
  await page.eval(`(() => { const st = document.createElement('style'); st.textContent = 'body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}'; document.head.appendChild(st); try { TCNM.weatherFx.setSky('day'); } catch (e) {} return 1; })()`);
  for (const s of shots) {
    const ret = await page.eval(`(() => { const T = window.TCNM; window.__tcnmFreeze = false; window.__tcnmDt = 1 / 60; ${s.sky ? `T.weatherFx.setSky(${JSON.stringify(s.sky)});` : ''} const r = (() => { ${s.go} })(); for (let i = 0; i < ${s.frames || 120}; i++) T.step();
      const L = window.__look; window.__look = null;
      if (L) { window.__tcnmFreeze = true; T.camera.position.set(L[0], T.heightAt(L[0], L[2]) + L[1], L[2]); T.camera.lookAt(L[3], T.heightAt(L[3], L[5]) + L[4], L[5]); T.camera.updateMatrixWorld(true); T.settleCull(); T.renderer.render(T.scene, T.camera); }
      return r === undefined ? null : r; })()`, { timeout: 600000 });
    await sleep(s.wait || 1500);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(opt.out, s.name + '.png');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    log('saved', file, ret === null ? '' : JSON.stringify(ret));
  }
  const perfErr = await page.eval('__perf.errors').catch(() => []);
  for (const e of perfErr) if (!errors.includes(e)) errors.push(e);
} catch (e) { errors.push(String(e && e.stack || e)); }
finally { await chrome.close(); }
if (errors.length) { console.error('PAGE ERRORS (' + errors.length + '):'); for (const e of [...new Set(errors)].slice(0, 30)) console.error('  ' + String(e).slice(0, 600)); process.exit(1); }
log('no page errors');
