// dev/test-homedelivery.mjs — deliveries to the mansions (src/homedelivery.js) in the real game.
//
//   node dev/test-homedelivery.mjs [--port 8953] [--home collection]      (PICS=dir saves the phone and the porch)
//
// Loads the game headless, opens the 📦 Orders app and checks the "Deliver to" chooser lists the homes; picks one;
// orders a cap (Apple Pay is skipped); checks the order is addressed there; runs the clock until the parcel is ready,
// watches the carrier's van and courier bring it to the door (the courier must reach the door and stand on what is
// walkable all the way), checks the parcel waits by the door, takes it in with the door's E and checks it is yours.
// Then checks a pass still goes to the Mail Room. About three minutes.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8953), HOME = arg('home', 'collection'), PICS = process.env.PICS;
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
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low&fresh`, { timeout: 120000 });
  await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
  await page.click('[data-act="solo"]');
  await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { window.__tcnmNoRender = true; const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });
  await page.waitForFunction(() => !!window.__tcnm_openApp, null, { timeout: 60000 });
  console.log('loaded');

  // the chooser in the Orders app
  await page.evaluate(() => window.__tcnm_togglePhone());
  await page.evaluate(() => window.__tcnm_openApp('orders')); await sleep(300);
  const pick = await page.evaluate(() => { const s = document.querySelector('#phone-content .hd-select'); return s ? { ids: [...s.options].map((o) => o.value), picked: s.value } : null; });
  ok(!!pick, 'the Orders app has a "Deliver to" chooser');
  for (const id of ['fourseasons', 'jack', 'collection', 'aspen', 'sky', 'glass_0']) ok(pick && pick.ids.includes(id), `  it lists ${id}`);
  ok(pick && pick.picked === 'fourseasons', 'the Mail Room is the address to start with');
  await page.selectOption('#phone-content .hd-select', HOME); await sleep(300);
  ok(await page.evaluate(() => window.TCNM.homeDeliveryFx.address()) === HOME, `picking ${HOME} keeps it as the address`);
  ok(await page.evaluate(() => localStorage.getItem('tcnm_ship_to_v1')) === HOME, '  and it is saved');
  if (PICS) await page.locator('#phone-overlay > div').screenshot({ path: `${PICS}/orders-deliver-to.png`, timeout: 60000 }).catch(() => {});
  await page.evaluate(() => window.__tcnm_closePhone());

  // order a cap, then run the clock
  const order = await page.evaluate((home) => {
    const T = window.TCNM, fs = T.fourSeasons, h = T.homeDeliveryFx.home(home);
    fs.env.charge = (m, n, okPay) => okPay();
    const item = fs.catalog().find((x) => !x.pass && x.price < 400);
    T.player.spawn(h.door[0] + 6, h.door[1] + 6);
    fs.order(item.id);
    return { item: item.id, rec: fs.orders().slice(-1)[0] };
  }, HOME);
  ok(order.rec && order.rec.to === HOME, `the order for ${order.item} is addressed to ${HOME} (${order.rec && order.rec.toName})`);
  const run = await page.evaluate(async (home) => {
    const T = window.TCNM, fx = T.homeDeliveryFx, W = await import('/src/world.js');
    window.__tcnmDt = 0.5;
    let started = null, landedAt = null, worst = 0, seen = 0, vanSeen = false, maxT = 0, last = null;
    for (let i = 0; i < 1100; i++) {
      T.scene.updateMatrixWorld(true); T.step();
      const s = fx.state().homes.find((q) => q.id === home);
      if (s.run) {
        if (started == null) started = i;
        maxT = s.run.t; if (s.run.van) vanSeen = true;
        if (s.run.landed && landedAt == null) landedAt = i;
        if (s.run.courier) { seen++; const [x, y, z] = s.run.courier; const g = W.groundHeightAt(x, z, y + 0.9); worst = Math.max(worst, Math.abs(g - y)); last = s.run.courier; }
      } else if (started != null) break;
    }
    window.__tcnmDt = 0;
    const h = fx.home(home), s = fx.state().homes.find((q) => q.id === home);
    return { started, landedAt, worst, seen, vanSeen, maxT, porch: s.porch, near: fx.near(h.door[0], h.door[1]).map((a) => a.label), last, door: h.door };
  }, HOME);
  ok(run.started != null, `the van run started (${run.started != null ? (run.started * 0.5).toFixed(0) + ' s' : 'never'} after the order)`);
  ok(run.vanSeen, 'the carrier\'s van was there');
  ok(run.seen > 10, `the courier was seen walking (${run.seen} frames)`);
  ok(run.landedAt != null, 'the courier set the parcel down by the door');
  ok(run.worst < 0.6, `the courier stood on the ground or the floor all the way (worst ${run.worst.toFixed(2)} m off)`);
  ok(run.porch === 1, 'one parcel waits by the door');
  ok(run.near.length === 1 && /take in your parcel/.test(run.near[0]), 'the door offers E: ' + (run.near[0] || 'nothing'));
  if (PICS) {
    const pic = await page.evaluate((home) => { const T = window.TCNM, h = T.homeDeliveryFx.home(home), y = T.homeDeliveryFx.state().homes.find((q) => q.id === home).y;
      window.__tcnmNoRender = false; T.camera.position.set(h.door[0] - 4, y + 2.4, h.door[1] - 5); T.camera.lookAt(h.door[0], y + 0.4, h.door[1]); T.camera.updateMatrixWorld(true);
      T.renderer.render(T.scene, T.camera); const u = T.renderer.domElement.toDataURL('image/jpeg', 0.85); window.__tcnmNoRender = true; return u; }, HOME);
    (await import('node:fs')).writeFileSync(`${PICS}/porch-${HOME}.jpg`, Buffer.from(pic.split(',')[1], 'base64'));
  }
  // take it in with E
  const got = await page.evaluate(({ home, id }) => { const T = window.TCNM, fx = T.homeDeliveryFx, h = fx.home(home);
    const a = fx.near(h.door[0], h.door[1])[0]; if (a) a.use(); return { porch: fx.porch(home).length, owns: T.fourSeasons.env.owns(id) }; }, { home: HOME, id: order.item });
  ok(got.porch === 0 && got.owns, 'E takes the parcel in and the cap is yours');
  // a pass still goes to the Mail Room
  const pass = await page.evaluate(() => { const fs = window.TCNM.fourSeasons; const n = fs.orders().length; fs.order('fs_paddock_pass'); const r = fs.orders(); return r.length > n ? r[r.length - 1] : null; });
  ok(pass && !pass.to, 'a Paddock Pass still goes to the Four Seasons Mail Room');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { failed++; console.log('FAIL ' + (e && e.stack || e)); }
finally { await browser.close(); server.kill(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
