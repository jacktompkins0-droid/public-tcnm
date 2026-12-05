// dev/overlap-check.mjs — load the whole game in a headless Chrome and list everything that stands in something else.
//
//   node dev/overlap-check.mjs [--out report.json] [--port 8941] [--keep]
//
// What it checks (dev/overlap/check.js runs in the page, see the top of that file):
//   solids    two solid things from different builders inside each other (each named by file:line)
//   rails     open track running through a solid building
//   roads     a road centre line running through a solid building
//   airports  airports, big or small, closer than 60 m to each other
//   cylinders a CYL(radius, height, segments) call in a file whose CYL is (top, bottom, height, segments): the "height"
//             is then the segment count, which made 6–16 m cones stick out of shops and roofs (static, no browser)
// Known, deliberate overlaps are listed with a reason in dev/overlap/allow.json and are left out of the report.
// Exit code: 0 when nothing new is found, 1 otherwise. Takes about two minutes (the game takes ~60 s to load).
//
// Chrome: set CHROME to its path. On Linux it falls back to /opt/pw-browsers/chromium, with SwiftShader for WebGL.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from './perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8941), DEBUG = PORT + 1000, OUT = arg('out', null);
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);

// ---- static: swapped cylinder arguments ----
function cylinderScan() {
  const hits = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) scan(p); } };
  const scan = (file) => {
    const s = fs.readFileSync(file, 'utf8');
    for (const name of ['CYL', 'CY']) {
      const m = s.match(new RegExp('const ' + name + '\\s*=\\s*\\(([^)]*)\\)\\s*=>'));
      if (!m || m[1].split(',').length !== 4) continue;                  // only files whose helper is (top, bottom, height, segments)
      const re = new RegExp('\\b' + name + '\\(\\s*([0-9.]+)\\s*,\\s*([0-9.]+)\\s*,\\s*([0-9.]+)\\s*\\)', 'g');
      let q;
      while ((q = re.exec(s))) {
        const [a, b, c] = q.slice(1).map(Number);
        if (c === Math.round(c) && c >= 6 && c > 3 * Math.max(a, b) && Math.min(a, b) > 0.03) hits.push(`${path.relative(root, file)}:${s.slice(0, q.index).split('\n').length}: ${q[0]} is ${c} m tall (radius, height, segments were meant?)`);
      }
    }
  };
  walk(path.join(root, 'src'));
  return hits;
}

const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/opt/pw-browsers/chromium');
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcnm-overlap-'));
const gl = process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'];
const chrome = spawn(CHROME, [`--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--mute-audio',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--ignore-gpu-blocklist', '--window-size=1280,800', ...gl, 'about:blank'], { stdio: 'ignore' });
const done = (code) => { try { chrome.kill('SIGKILL'); } catch (e) {} try { server.kill(); } catch (e) {} try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(code); };

try {
  let list = null;
  for (let i = 0; i < 100 && !list; i++) { await sleep(200); try { list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json(); } catch (e) {} }
  const t = list && list.find((x) => x.type === 'page');
  if (!t) throw new Error('Chrome did not start (set CHROME to its path)');
  const page = await connect(t.webSocketDebuggerUrl);
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Fetch.enable', { patterns: [{ urlPattern: 'https://www.gstatic.com/*' }] });
  // no network for Firebase: hand the game an empty stand-in so it starts solo
  const FB = ['initializeApp', 'getDatabase', 'ref', 'set', 'get', 'onValue', 'push', 'update', 'remove', 'onDisconnect', 'serverTimestamp', 'runTransaction', 'off', 'query', 'orderByChild', 'limitToLast', 'onChildAdded', 'onChildRemoved', 'onChildChanged', 'child', 'goOffline', 'goOnline']
    .map((n) => `export const ${n} = (...a) => (${JSON.stringify(n)} === 'get' || ${JSON.stringify(n)} === 'set' || ${JSON.stringify(n)} === 'update' || ${JSON.stringify(n)} === 'remove' || ${JSON.stringify(n)} === 'runTransaction' ? Promise.resolve({ val: () => null, exists: () => false }) : (${JSON.stringify(n)}.startsWith('on') ? () => {} : { remove() {}, set() {}, key: 'k' }));`).join('\n');
  page.on('Fetch.requestPaused', (p) => page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(FB).toString('base64') }).catch(() => {}));
  const errors = [];
  page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__tcnmTrace = true;' });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  log('loading the game');
  await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?gfx=low&fresh` });
  for (let i = 0; i < 600; i++) { await sleep(200); if (await page.eval(`!!document.querySelector('[data-act="solo"]')`).catch(() => false)) break; }
  if (!(await page.eval(`!!document.querySelector('[data-act="solo"]')`))) throw new Error('no start screen at ' + (await page.eval('location.href')));
  await page.eval(`document.querySelector('[data-act="solo"]').click()`);
  for (let i = 0; i < 900; i++) {
    await sleep(1000);
    const s = await page.eval(`({ done: !document.getElementById('loading') && !!window.TCNM, msg: (document.getElementById('loading') || {}).innerText || '' })`, { timeout: 120000 }).catch(() => null);
    if (s && /Could not start/.test(s.msg)) throw new Error('the game did not start: ' + s.msg);
    if (s && s.done) break;
  }
  log("loaded; checking");
  const src = fs.readFileSync(path.join(here, 'overlap', 'check.js'), 'utf8');
  const allow = JSON.parse(fs.readFileSync(path.join(here, 'overlap', 'allow.json'), 'utf8'));
  await page.eval(`window.__overlapOpts = ${JSON.stringify({ ignore: allow.map((a) => a.match) })}; 1`);
  const rep = await page.eval(`(async () => { ${src} })()`, { timeout: 600000 });
  rep.cylinders = cylinderScan();
  rep.pageErrors = errors;
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(rep, null, 1));
  const sec = (name, lines) => { console.log(`\n${name} (${lines.length})`); for (const l of lines) console.log('  ' + l); };
  sec('Solid things inside each other', rep.solids); sec('Buildings on open track', rep.rails); sec('Roads through buildings', rep.roads);
  sec('Airports too close', rep.airports); sec('Swapped cylinder sizes', rep.cylinders); sec('Page errors', rep.pageErrors);
  console.log('\n' + JSON.stringify(rep.summary));
  const bad = rep.solids.length + rep.rails.length + rep.roads.length + rep.airports.length + rep.cylinders.length;
  done(bad ? 1 : 0);
} catch (e) { console.error(e); done(2); }
