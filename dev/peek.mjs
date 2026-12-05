// dev/peek.mjs — load the game in headless Chrome and run a script inside the page; print what it returns as JSON.
//   node dev/peek.mjs <script.js> [--out file.json] [--port 8951]
// The script is the body of an async function: it can use window.TCNM and `await import('/src/...')`, and returns a value.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, sleep } from './perf/cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8951), DEBUG = PORT + 1000, OUT = arg('out', null), SCRIPT = process.argv[2];
const log = (...a) => console.error(new Date().toISOString().slice(11, 19), ...a);
const CHROME = process.env.CHROME || '/opt/pw-browsers/chromium';
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tcnm-peek-'));
const chrome = spawn(CHROME, [`--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, '--headless=new', '--no-first-run', '--mute-audio',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--ignore-gpu-blocklist', '--window-size=1280,800',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
const done = (code) => { try { chrome.kill('SIGKILL'); } catch (e) {} try { server.kill(); } catch (e) {} try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {} process.exit(code); };
try {
  let list = null;
  for (let i = 0; i < 100 && !list; i++) { await sleep(200); try { list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json(); } catch (e) {} }
  const t = list && list.find((x) => x.type === 'page');
  const page = await connect(t.webSocketDebuggerUrl);
  await page.send('Page.enable'); await page.send('Runtime.enable'); await page.send('Inspector.enable').catch(() => {}); await page.send('Fetch.enable', { patterns: [{ urlPattern: 'https://www.gstatic.com/*' }] });
  const FB = ['initializeApp', 'getDatabase', 'ref', 'set', 'get', 'onValue', 'push', 'update', 'remove', 'onDisconnect', 'serverTimestamp', 'runTransaction', 'off', 'query', 'orderByChild', 'limitToLast', 'onChildAdded', 'onChildRemoved', 'onChildChanged', 'child', 'goOffline', 'goOnline']
    .map((n) => `export const ${n} = (...a) => (${JSON.stringify(n)} === 'get' || ${JSON.stringify(n)} === 'set' || ${JSON.stringify(n)} === 'update' || ${JSON.stringify(n)} === 'remove' || ${JSON.stringify(n)} === 'runTransaction' ? Promise.resolve({ val: () => null, exists: () => false }) : (${JSON.stringify(n)}.startsWith('on') ? () => {} : { remove() {}, set() {}, key: 'k' }));`).join('\n');
  page.on('Fetch.requestPaused', (p) => page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from(FB).toString('base64') }).catch(() => {}));
  const errors = [];
  page.on('Runtime.exceptionThrown', (p) => errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text));
  page.on('Runtime.consoleAPICalled', (p) => { if (!process.env.PEEK_LOG) return; const t = p.args.map((a) => a.value ?? a.description).join(' '); if (process.env.PEEK_LOG === '1' || t.includes(process.env.PEEK_LOG)) console.error('[page]', t); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__tcnmTrace = true;' });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  log('loading the game');
  await page.send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?gfx=low&fresh` });
  for (let i = 0; i < 600; i++) { await sleep(200); if (await page.eval(`!!document.querySelector('[data-act="solo"]')`).catch(() => false)) break; }
  await page.eval(`document.querySelector('[data-act="solo"]').click()`);
  for (let i = 0; i < 900; i++) {
    await sleep(1000);
    const s = await page.eval(`({ done: !document.getElementById('loading') && !!window.TCNM, msg: (document.getElementById('loading') || {}).innerText || '' })`, { timeout: 120000 }).catch(() => null);
    if (s && /Could not start/.test(s.msg)) throw new Error('the game did not start: ' + s.msg);
    if (s && s.done) break;
  }
  // a returned { images: { name: dataURL } } is saved as name.png beside --out (or in --imgdir)
  const run = async (file, out) => {
    const src = fs.readFileSync(file, 'utf8');
    errors.length = 0;
    let rep;
    try { rep = await page.eval(`(async () => { ${src} })()`, { timeout: 900000 }); } catch (e) { rep = { error: String(e && e.message || e) }; }
    const dir = arg('imgdir', out ? path.dirname(out) : '.');
    if (rep && rep.images) { for (const [n, u] of Object.entries(rep.images)) fs.writeFileSync(path.join(dir, n + '.png'), Buffer.from(String(u).split(',')[1], 'base64')); rep.images = Object.keys(rep.images); }
    const res = { result: rep, pageErrors: errors.slice() };
    if (out) fs.writeFileSync(out, JSON.stringify(res)); else console.log(JSON.stringify(res, null, 1));
  };
  if (SCRIPT === '--serve') {
    // keep the game open: run every <name>.js dropped into the queue folder, write <name>.json beside it
    const Q = arg('queue', '/tmp/peekq'); fs.mkdirSync(Q, { recursive: true });
    log('serving ' + Q);
    for (;;) {
      const f = fs.readdirSync(Q).filter((n) => n.endsWith('.js')).sort()[0];
      if (!f) { await sleep(300); continue; }
      const js = path.join(Q, f), work = js + '.run'; fs.renameSync(js, work);
      log('running ' + f); await run(work, js.replace(/\.js$/, '.json')); log('done ' + f);
      if (fs.existsSync(path.join(Q, 'STOP'))) break;
    }
  } else { log('loaded; running ' + SCRIPT); await run(SCRIPT, OUT); }
  done(0);
} catch (e) { console.error(e); done(2); }
