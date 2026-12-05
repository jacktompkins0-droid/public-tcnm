// dev/ds-watch.mjs — run the real game for a long simulated time and report anything that would make a
// Durango & Silverton train disappear. See docs/ds-trains-disappearing.md.
//
//   node dev/ds-watch.mjs --plan "go=lead,run=1500,census,shot=lead-after/steam" --out /tmp/ds.json --shots /tmp/pics
//
// It serves this folder itself on 127.0.0.1:8923 (unless --no-serve), loads index.html?gfx=medium&fresh in a
// private headless Chrome, puts dev/ds-watch.js in the page, then follows the plan. One Chrome, closed at the end;
// the server is stopped at the end.
//
// The plan is a comma-separated list:
//   go=<spot>            put the player somewhere: durango | lead | yard | rockwood | cascade | needleton | highline |
//                        silverton | wye | far (the first station, a long way off) | ride:<train> | beside:<train>
//                        (<train> is steam | diesel | third | special | early | freight | mixed)
//   run=<seconds>        run the game that many simulated seconds, without drawing (about 100 to 300 times real speed)
//   until=<js>;<max>     run until the expression is true in the page, at most <max> seconds (no commas in it),
//                        e.g. until=DSW.nose('steam').x<-10380;2500
//   draw=<frames>        draw that many real frames (lets the far-object culler and level of detail settle)
//   census               print every D&S train: cars, cars with no position, parts not drawn
//   state                print where the dispatcher says each train is
//   shot=<name>          save a picture from the game's own camera
//   shot=<name>/<train>  save a picture looking along that train (…/<back>/<side>/<up> metres moves the camera)
//   js=<expression>      run a line of JavaScript in the page and print what it returns
//   eval=<file>          run a file of JavaScript in the page (dev/ds-stall-check.js checks the two-minute rule)
// Options: --dt 0.1 (step, seconds)  --physics realistic|simple  --port 8923  --debug-port 9483  --headful
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchChrome, sleep } from './perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here);
const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const opt = {
  plan: String(arg('plan', 'go=durango,run=600,census')), out: arg('out', null), shots: arg('shots', null), dt: +arg('dt', 0.1),
  physics: arg('physics', null), port: +arg('port', 8923), debugPort: +arg('debug-port', 9483), headful: !!arg('headful', false), serve: !arg('no-serve', false),
  width: +arg('width', 1280), height: +arg('height', 720),
};
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);

let server = null, chrome = null;
const result = { when: new Date().toISOString(), opt, steps: [], loadConsole: [] };
try {
  if (opt.serve) {
    server = spawn('python3', ['-m', 'http.server', String(opt.port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
    await sleep(700);
  }
  chrome = await launchChrome({ width: opt.width, height: opt.height, headless: !opt.headful, debugPort: opt.debugPort });
  const page = await chrome.newPage();
  await page.send('Page.enable'); await page.send('Runtime.enable');
  // A page that dies (out of memory, say) never answers: say so and stop, instead of waiting for ever.
  let died = null;
  await page.send('Inspector.enable').catch(() => {});
  page.on('Inspector.targetCrashed', () => { died = 'the page crashed'; });
  const rawEval = page.eval.bind(page);
  page.eval = (expr, o = {}) => new Promise((res, rej) => {
    const limit = (o.timeout || 60000) + 30000;
    const t = setInterval(() => { if (died) { clearInterval(t); clearTimeout(k); rej(new Error(died)); } }, 500);
    const k = setTimeout(() => { clearInterval(t); rej(new Error(`the page did not answer in ${limit / 1000} s`)); }, limit);
    rawEval(expr, o).then((v) => { clearInterval(t); clearTimeout(k); res(v); }, (e) => { clearInterval(t); clearTimeout(k); rej(e); });
  });
  await page.send('Emulation.setDeviceMetricsOverride', { width: opt.width, height: opt.height, deviceScaleFactor: 1, mobile: false });
  page.on('Runtime.exceptionThrown', (p) => result.loadConsole.push('EXCEPTION ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text).slice(0, 400)));
  page.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error' || p.type === 'warning') result.loadConsole.push(p.type + ' ' + p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)); });
  if (opt.physics) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('tcnm_train_physics', ${JSON.stringify(opt.physics)}); } catch (e) {}` });
  const url = `http://127.0.0.1:${opt.port}/index.html?gfx=medium&fresh`;
  log('loading', url);
  await page.send('Page.navigate', { url });
  for (let i = 0; i < 900; i++) { await sleep(200); if (await page.eval(`!!document.querySelector('[data-act="solo"]')`).catch(() => false)) break; }
  await sleep(800);
  await page.eval(`document.querySelector('[data-act="solo"]').click()`);
  log('clicked Private Game');
  const t0 = Date.now();
  for (let i = 0; i < 1800; i++) {
    await sleep(1000);
    const ok = await page.eval(`!!(window.TCNM && window.TCNM.dsFx && !document.getElementById('loading'))`, { timeout: 120000 }).catch(() => false);
    if (ok) break;
    if (i === 1799) throw new Error('the game did not finish loading');
  }
  result.loadSeconds = Math.round((Date.now() - t0) / 1000);
  log(`loaded in ${result.loadSeconds} s`);
  await sleep(2500);
  result.physics = await page.eval(`(async () => (await import('./src/trainphysics.js')).PHYS.mode)()`).catch((e) => 'unknown: ' + e.message);
  log('train physics:', result.physics);
  log(await page.eval(fs.readFileSync(path.join(here, 'ds-watch.js'), 'utf8'), { timeout: 120000 }));
  log(await page.eval('DSW.ready'));

  const shot = async (name) => {
    if (!opt.shots) return null;
    fs.mkdirSync(opt.shots, { recursive: true });
    const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(opt.shots, name.endsWith('.png') ? name : name + '.png');
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  };
  for (const step of opt.plan.split(',').map((s) => s.trim()).filter(Boolean)) {
    const eq = step.indexOf('='), cmd = eq < 0 ? step : step.slice(0, eq), val = eq < 0 ? '' : step.slice(eq + 1);
    let res = null;
    if (cmd === 'go') res = await page.eval(`DSW.go(${JSON.stringify(val)})`);
    else if (cmd === 'run') {
      let left = +val, last = Date.now();
      const w0 = Date.now();
      while (left > 0.05) {
        const r = await page.eval(`DSW.advance(${left}, ${opt.dt}, 6000)`, { timeout: 120000 });
        left -= r.ran;
        if (Date.now() - last > 30000) { last = Date.now(); log(`  … ${Math.round(+val - left)} of ${val} s, D&S clock ${r.now}, ${r.phase}, day ${r.day}, heap ${r.heapMB} MB, so far ${JSON.stringify(await page.eval('DSW.summary()'))}`); }
      }
      res = { ran: +val, wallSeconds: Math.round((Date.now() - w0) / 1000), summary: await page.eval('DSW.summary()') };
    } else if (cmd === 'until') {
      // until=<expression>;<most seconds>  run until the expression is true in the page (no commas in it)
      const [expr, max] = val.split(';');
      let ran = 0, hit = false;
      while (ran < (+max || 3000)) {
        if (await page.eval(`!!(${expr})`)) { hit = true; break; }
        const r = await page.eval(`DSW.advance(2, ${opt.dt}, 6000)`, { timeout: 120000 });
        ran += r.ran;
      }
      res = { hit, ran: Math.round(ran), state: await page.eval('DSW.state()') };
    } else if (cmd === 'draw') res = await page.eval(`DSW.draw(${+val || 30})`, { timeout: 300000 });
    else if (cmd === 'census') res = await page.eval('DSW.census()');
    else if (cmd === 'state') res = await page.eval('DSW.state()');
    else if (cmd === 'js') res = await page.eval(val, { timeout: 300000 });
    else if (cmd === 'eval') res = await page.eval(fs.readFileSync(path.resolve(root, val), 'utf8'), { timeout: 600000 });
    else if (cmd === 'shot') {
      const [name, train, back, side, up] = val.split('/');
      await page.eval('DSW.hud(false)');
      await page.eval('DSW.draw(60, 1 / 30, true)', { timeout: 300000 });
      if (train) {
        const v = await page.eval(`DSW.viewOf(${JSON.stringify(train)}, ${+back || 50}, ${+side || 34}, ${+up || 24})`);
        if (v) await page.eval(`DSW.look(${JSON.stringify(v.from)}, ${JSON.stringify(v.at)})`);
        res = { view: v };
      }
      await sleep(400);
      res = { ...(res || {}), file: await shot(name) };
      await page.eval('DSW.afterShot()');
    } else res = 'unknown step';
    result.steps.push({ step, res });
    log(step, '->', cmd === 'census' ? '\n' + res.map((r) => '    ' + JSON.stringify(r)).join('\n') : JSON.stringify(res));
  }
  result.report = await page.eval('DSW.report()', { timeout: 120000 });
  const by = {};
  for (const e of result.report.events) (by[e.kind] = by[e.kind] || []).push(e);
  log(`ran ${result.report.sim} simulated seconds in ${result.report.frames} frames; worst "too far" lag ${result.report.worstFarFrames} frames; longest a car had no position ${result.report.worstNanSeconds} s`);
  for (const [kind, list] of Object.entries(by)) {
    log(`${kind}: ${list.reduce((a, e) => a + e.n, 0)} in ${list.length} kinds`);
    for (const e of list.slice(0, 6)) log(`    x${e.n}  ${e.key.slice(0, 150)}\n        first ${JSON.stringify(e.first).slice(0, 420)}${e.stack ? '\n        stack ' + e.stack.slice(0, 700) : ''}`);
  }
} catch (e) {
  result.error = String((e && e.stack) || e);
  log('ERROR', result.error);
} finally {
  if (chrome) await chrome.close();
  if (server) server.kill('SIGTERM');
}
if (opt.out) { fs.writeFileSync(opt.out, JSON.stringify(result, null, 1)); log('wrote', opt.out); }
process.exit(result.error ? 1 : 0);
