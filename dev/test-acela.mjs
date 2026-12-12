// dev/test-acela.mjs — the 🚆 Train Store app and the Acela Display Hall (acelahall.js) in the real game.
//
//   node dev/test-acela.mjs [--port 8953]      (PICS=dir saves pictures of the app)
//
// Loads the game headless and checks: the Train Store icon is on the phone; the app offers the NextGen Acela for 600;
// Buy charges 600 to "Train Store" (Apple Pay stubbed); the hall's consoles say to buy first, then the delivery fills
// track 1; a console spawns on an empty track; the big console fills all ten; a full track's console puts an 11-car
// nextgenacela train on the line and frees the track; the Acela is never in a station's spawn menu; the G-menu place
// lands at the hall; after a reload the hall is as it was left. About three minutes.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8953);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else failed++; console.log((cond ? 'ok   ' : 'FAIL ') + what); };
const FB = ['initializeApp', 'getDatabase', 'ref', 'set', 'get', 'onValue', 'push', 'update', 'remove', 'onDisconnect', 'serverTimestamp', 'runTransaction', 'off', 'query', 'orderByChild', 'limitToLast', 'onChildAdded', 'onChildRemoved', 'onChildChanged', 'child', 'goOffline', 'goOnline', 'getAuth', 'signInAnonymously', 'onAuthStateChanged']
  .map((n) => `export const ${n} = (...a) => (['get','set','update','remove','runTransaction','signInAnonymously'].includes(${JSON.stringify(n)}) ? Promise.resolve({ val: () => null, exists: () => false }) : (${JSON.stringify(n)}.startsWith('on') ? () => {} : { remove() {}, set() {}, key: 'k' }));`).join('\n');

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://www.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: FB }));
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  const load = async (url) => {
    await page.goto(url, { timeout: 120000 });
    await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
    await page.click('[data-act="solo"]');
    await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
    await page.evaluate(() => { window.__tcnmNoRender = true; const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });
    await page.waitForFunction(() => !!window.__tcnm_openApp, null, { timeout: 60000 });
  };
  await load(`http://127.0.0.1:${PORT}/?gfx=low&fresh`);
  console.log('loaded');
  const PICS = process.env.PICS;
  const shot = async (name) => { if (PICS) await page.locator('#phone-overlay > div').screenshot({ path: `${PICS}/${name}.png`, timeout: 60000 }).catch((e) => console.log('     (picture failed: ' + e.message.split('\n')[0] + ')')); };
  const step = (n) => page.evaluate((n) => { const T = window.TCNM; window.__tcnmDt = 0.05; for (let i = 0; i < n; i++) { T.scene.updateMatrixWorld(true); T.step(); } window.__tcnmDt = 0; }, n);

  // the phone
  await page.evaluate(() => window.__tcnm_togglePhone()); await sleep(200);
  const icons = await page.evaluate(() => [...document.querySelectorAll('#phone-content .ph-app')].map((b) => b.dataset.app));
  ok(icons.includes('trainstore'), 'the Train Store is on the phone');
  await page.evaluate(() => window.__tcnm_openApp('trainstore')); await sleep(300);
  const app = await page.evaluate(() => document.getElementById('phone-content').innerText);
  ok(/NextGen Acela/.test(app) && /600/.test(app), 'the app offers the NextGen Acela for 600');
  await shot('trainstore');
  const charged = [];
  await page.exposeFunction('__acelaCharged', (m, n) => charged.push([m, n]));
  await page.evaluate(() => { window.TCNM.acelaHallFx.env.charge = (m, n, okk) => { window.__acelaCharged(m, n); okk(); }; });
  const lbl0 = await page.evaluate(() => window.TCNM.acelaHallFx.amenities[0].label);
  ok(/buy/i.test(lbl0), 'before buying, a console says to buy first (' + lbl0 + ')');
  await page.click('#phone-content [data-buy]'); await sleep(400);
  ok(charged.length === 1 && charged[0][0] === 'Train Store' && charged[0][1] === 600, 'Buy charges 600 to the Train Store (' + JSON.stringify(charged) + ')');
  ok(await page.evaluate(() => window.TCNM.acelaHallFx.state().coming > 0), 'the Acela is on its way');
  await shot('trainstore-ordered');
  await page.evaluate(() => window.__tcnm_togglePhone());

  // the hall
  await page.evaluate(() => window.TCNM.places.go('Acela Display Hall')); await step(20);
  const at = await page.evaluate(() => { const p = window.TCNM.player.group.position, s = window.TCNM.acelaHallFx.site; return Math.hypot(p.x - s.x, p.z - s.z); });
  ok(at < 140, 'the G-menu place lands at the hall (' + at.toFixed(0) + ' m from its middle)');
  await page.evaluate(() => window.TCNM.acelaHallFx.finishNow()); await step(5);
  let st = await page.evaluate(() => window.TCNM.acelaHallFx.state());
  ok(st.owned && st.tracks[0] && st.shown[0], 'delivered: owned, on track 1');
  await page.evaluate(() => window.TCNM.acelaHallFx.amenities[3].use()); await step(5);
  st = await page.evaluate(() => window.TCNM.acelaHallFx.state());
  ok(st.tracks[3] && st.shown[3], 'the track 4 console spawns an Acela on track 4');
  await page.evaluate(() => window.TCNM.acelaHallFx.amenities[10].use()); await step(5);
  st = await page.evaluate(() => window.TCNM.acelaHallFx.state());
  ok(st.tracks.every(Boolean) && st.shown.every(Boolean), 'the big console fills all ten tracks');
  const out = await page.evaluate(() => { const T = window.TCNM, n0 = T.trains.length; T.acelaHallFx.amenities[5].use(); const e = T.trains[T.trains.length - 1]; return { n0, n1: T.trains.length, id: e.def.id, cars: e.train.cars.length, track: T.acelaHallFx.state().tracks[5] }; });
  ok(out.n1 === out.n0 + 1 && out.id === 'nextgenacela' && out.cars === 11 && !out.track, 'taking track 6 out puts an 11-car Acela on the line and frees the track (' + JSON.stringify(out) + ')');
  const inMenu = await page.evaluate(() => [...document.querySelectorAll('[data-id], .train-card')].some((b) => /NextGen Acela/.test(b.textContent)));
  ok(!inMenu, 'the Acela is not in the station spawn menus');

  // after a reload
  await load(`http://127.0.0.1:${PORT}/?gfx=low`);
  st = await page.evaluate(() => window.TCNM.acelaHallFx.state());
  ok(st.owned && st.tracks.filter(Boolean).length === 9 && !st.tracks[5], 'after a reload the hall is as it was left (' + st.tracks.map((t) => (t ? 1 : 0)).join('') + ')');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { failed++; console.log('FAIL ' + (e && e.stack || e)); }
await browser.close(); server.kill();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
