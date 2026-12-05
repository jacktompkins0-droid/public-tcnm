// dev/airport/session.mjs — keep ONE headless Chrome with the game loaded and run scripts in it.
//
//   node dev/airport/session.mjs start            serve this folder on 127.0.0.1:8925, start Chrome, load the game
//                                                 (?gfx=medium&fresh), click Private Game, wait for the first frame
//   node dev/airport/session.mjs js <file.js>     run a file in the page (it may be an async expression) and print its value
//   node dev/airport/session.mjs run  "<js>"      the same for a one-line expression
//   node dev/airport/session.mjs shot <out.png>   screenshot of the game as it is now (draws one frame first)
//   node dev/airport/session.mjs reload           reload the page (same profile, so localStorage is kept) and start again
//   node dev/airport/session.mjs errors           every page error and console.error seen so far
//   node dev/airport/session.mjs stop             close Chrome and the web server. ALWAYS do this when a check is done.
//
// The game takes several GB while it loads: never run two of these at once.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from '../perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const STATE = path.join(os.tmpdir(), 'tcnm-airport-session.json');
const PORT = 8925, DEBUG = +(process.env.TCNM_DEBUG_PORT || 9525);
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const URL = `http://127.0.0.1:${PORT}/?gfx=medium&fresh`;
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);

// collected in the page, so a later script can read what an earlier one caused
const HOOK = `(() => {
  const E = window.__errs = window.__errs || [];
  window.addEventListener('error', (e) => E.push('error: ' + String(e.message || e) + (e.filename ? ' @ ' + e.filename.replace(/^.*\\//, '') + ':' + e.lineno : '')));
  window.addEventListener('unhandledrejection', (e) => E.push('rejection: ' + String(e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  const ce = console.error; console.error = function (...a) { try { E.push('console.error: ' + a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 600)); } catch (_) {} return ce.apply(this, a); };
})();`;

async function page() {
  const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
  const t = list.find((x) => x.type === 'page' && x.url.includes(`:${PORT}`)) || list.find((x) => x.type === 'page');
  if (!t) throw new Error('no page: run start first');
  return connect(t.webSocketDebuggerUrl);
}

async function waitLoaded(p) {
  for (let i = 0; i < 600; i++) { await sleep(200); if (await p.eval(`!!document.querySelector('[data-act="solo"]')`).catch(() => false)) break; }
  await p.eval(`document.querySelector('[data-act="solo"]').click()`);
  log('clicked Private Game');
  let last = '';
  for (let i = 0; i < 1500; i++) {
    await sleep(1000);
    const s = await p.eval(`({ done: !document.getElementById('loading') && !!window.TCNM, msg: (document.getElementById('loading') || {}).innerText || '', errs: (window.__errs || []).length })`, { timeout: 120000 }).catch(() => null);
    if (!s) continue;
    const m = s.msg.replace(/\s+/g, ' ').slice(0, 90);
    if (m !== last) { last = m; log('  ' + m); }
    if (/Could not start/.test(s.msg)) throw new Error('the game did not start: ' + s.msg);
    if (s.done) break;
  }
  await sleep(1500);
  log('loaded; errors so far:', JSON.stringify(await p.eval('window.__errs || []')));
}

const cmd = process.argv[2];
if (cmd === 'start') {
  if (fs.existsSync(STATE)) { console.error('a session is already recorded in ' + STATE + ': run stop first'); process.exit(1); }
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore', detached: true });
  server.unref();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcnm-airport-'));
  const args = [
    `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--headless=new',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--window-size=1440,900', '--mute-audio', 'about:blank',
  ];
  const chrome = spawn(CHROME, args, { stdio: 'ignore', detached: true });
  chrome.unref();
  fs.writeFileSync(STATE, JSON.stringify({ server: server.pid, chrome: chrome.pid, profile }));
  let version = null;
  for (let i = 0; i < 100 && !version; i++) { await sleep(150); try { version = await (await fetch(`http://127.0.0.1:${DEBUG}/json/version`)).json(); } catch (e) {} }
  if (!version) throw new Error('Chrome did not start');
  const p = await page();
  await p.send('Page.enable'); await p.send('Runtime.enable');
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
  log('loading', URL);
  await p.send('Network.enable'); await p.send('Network.setCacheDisabled', { cacheDisabled: true });   // (a module changed on disk must not come from Chrome's cache)
  await p.send('Page.navigate', { url: URL });
  await waitLoaded(p);
  p.close();
} else if (cmd === 'reload') {
  const p = await page();
  await p.send('Page.enable');
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
  await p.send('Network.enable'); await p.send('Network.setCacheDisabled', { cacheDisabled: true });   // (a module changed on disk must not come from Chrome's cache)
  await p.send('Page.navigate', { url: URL });
  await waitLoaded(p);
  p.close();
} else if (cmd === 'js' || cmd === 'run') {
  const src = cmd === 'js' ? fs.readFileSync(process.argv[3], 'utf8') : process.argv[3];
  const p = await page();
  try {
    const r = await p.eval(src, { timeout: +(process.env.TCNM_TIMEOUT || 900000) });
    console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
  } catch (e) { console.log('FAILED: ' + e.message); process.exitCode = 1; }
  p.close();
} else if (cmd === 'shot') {
  const p = await page();
  await sleep(300);
  const r = await p.send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(path.resolve(process.argv[3])), { recursive: true });
  fs.writeFileSync(process.argv[3], Buffer.from(r.data, 'base64'));
  console.log('wrote ' + process.argv[3]);
  p.close();
} else if (cmd === 'errors') {
  const p = await page();
  console.log(JSON.stringify(await p.eval('window.__errs || []'), null, 1));
  p.close();
} else if (cmd === 'stop') {
  if (!fs.existsSync(STATE)) { console.log('no session'); process.exit(0); }
  const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  try { const v = await (await fetch(`http://127.0.0.1:${DEBUG}/json/version`)).json(); const b = await connect(v.webSocketDebuggerUrl); await b.send('Browser.close').catch(() => {}); } catch (e) {}
  await sleep(600);
  for (const pid of [s.chrome, s.server]) { try { process.kill(-pid, 'SIGKILL'); } catch (e) {} try { process.kill(pid, 'SIGKILL'); } catch (e) {} }
  try { fs.rmSync(s.profile, { recursive: true, force: true }); } catch (e) {}
  fs.rmSync(STATE, { force: true });
  console.log('stopped');
} else {
  console.log('usage: session.mjs start | js <file> | run "<js>" | shot <png> | reload | errors | stop');
}
process.exit(process.exitCode || 0);
