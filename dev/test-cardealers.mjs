// dev/test-cardealers.mjs — the Porsche, Lamborghini and McLaren apps, the flatbed delivery to a mansion and the Drive menu
// (src/cardealers.js, src/dealercat.js).
//
//   node dev/test-cardealers.mjs [--port 8955] [--home jack]        (PICS=dir saves pictures of the spots and the delivery)
//
// First the pure part (dealercat.js: buying, slots, what you own). Then the real game, headless: each make's phone app
// lists its cars, eight paints and the homes; every home has room for at least one car; a Porsche bought for a home you are
// near comes on the flatbed (which stays on the ground), rolls off into its place and is a drivable car there; the model
// is then in the Drive menu and can be spawned again and again; a Lamborghini for a far home is simply there; a fifth car
// for one home takes the oldest one's place; every model builds; and after a reload the cars are still standing where they were left.
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8955), HOME = arg('home', 'jack'), PICS = process.env.PICS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else failed++; console.log((cond ? 'ok   ' : 'FAIL ') + what); };

// ---- the pure part
{
  const C = await import(pathToFileURL(path.join(root, 'src/dealercat.js')).href);
  let saved = null; const store = { get: () => saved && JSON.parse(saved), set: (o) => { saved = JSON.stringify(o); } };
  const g = C.createGarage(store);
  ok(C.carsOf('porsche').length === 5 && C.carsOf('lamborghini').length === 3 && C.carsOf('mclaren').length === 3 && C.DEALER_CARS.every((p) => p.price > 0 && p.model), '5 Porsches, 3 Lamborghinis, 3 McLarens, each with a price and a model');
  ok(!C.PAINTS.some((c) => /python|snake|viper|cobra|adder|mamba/i.test(c.name)) && !C.DEALER_CARS.some((c) => /python|snake|viper|cobra|mamba/i.test(c.name)), 'no paint or car is named after a snake');
  ok(new Set(C.PAINTS.map((p) => p.id)).size === C.PAINTS.length, 'every paint id is its own');
  ok(g.buy('nope', 'guards', 'jack') === null && g.buy('p911', 'pink', 'jack') === null && g.buy('p911', 'papaya', 'jack') === null, 'a car, a paint not sold, or another make\'s paint is refused');
  const a = g.buy('p911', 'guards', 'jack');
  ok(a && g.pending().length === 1 && !g.owns('p911'), 'a bought car is on its way, not yours to drive yet');
  ok(g.nextSlot('jack', 4) === 0, 'the first car takes slot 0');
  g.delivered(a.n, 0);
  ok(g.owns('p911') && g.owned()[0].paint === 'guards' && g.pending().length === 0, 'once delivered the 911 is yours (in Guards Red)');
  for (const [id, pt] of [['taycan', 'miami'], ['urus', 'mantis'], ['w1', 'papaya']]) { const o = g.buy(id, pt, 'jack'); g.delivered(o.n, g.nextSlot('jack', 4)); }
  ok(g.parked('jack').map((c) => c.slot).sort().join() === '0,1,2,3', 'four cars of three makes fill the four slots');
  const d = g.buy('p918', 'racingyellow', 'jack'), k = g.nextSlot('jack', 4); const r = g.delivered(d.n, k);
  ok(k === 0 && r.gone.length === 1 && r.gone[0].id === 'p911' && g.parked('jack').length === 4, 'a fifth takes the oldest one\'s place (the 911)');
  ok(g.owns('p911'), '  and the 911 is still yours to drive from the menu');
  const g2 = C.createGarage(store);
  ok(g2.parked('jack').length === 4 && g2.owned().length === 5 && g2.owned('mclaren').length === 1, 'it is all saved');
}

// ---- the game
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const FB = ['initializeApp', 'getDatabase', 'ref', 'set', 'get', 'onValue', 'push', 'update', 'remove', 'onDisconnect', 'serverTimestamp', 'runTransaction', 'off', 'query', 'orderByChild', 'limitToLast', 'onChildAdded', 'onChildRemoved', 'onChildChanged', 'child', 'goOffline', 'goOnline', 'getAuth', 'signInAnonymously', 'onAuthStateChanged']
  .map((n) => `export const ${n} = (...a) => (['get','set','update','remove','runTransaction','signInAnonymously'].includes(${JSON.stringify(n)}) ? Promise.resolve({ val: () => null, exists: () => false }) : (${JSON.stringify(n)}.startsWith('on') ? () => {} : { remove() {}, set() {}, key: 'k' }));`).join('\n');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shot = async (page, name, cam) => {
  if (!PICS) return;
  const u = await page.evaluate((cam) => { const T = window.TCNM; window.__tcnmNoRender = false; if (T.setCullBypass) T.setCullBypass(true);
    T.camera.position.set(cam[0], cam[1], cam[2]); T.camera.lookAt(cam[3], cam[4], cam[5]); T.camera.updateMatrixWorld(true);
    T.scene.updateMatrixWorld(true); T.renderer.render(T.scene, T.camera); const u = T.renderer.domElement.toDataURL('image/jpeg', 0.88); window.__tcnmNoRender = true; return u; }, cam);
  fs.writeFileSync(`${PICS}/${name}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
};
async function load(page, fresh) {
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low${fresh ? '&fresh' : ''}`, { timeout: 120000 });
  await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
  await page.click('[data-act="solo"]');
  await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { window.__tcnmNoRender = true; const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });
  await page.waitForFunction(() => !!window.__tcnm_openApp, null, { timeout: 60000 });
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://www.gstatic.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: FB }));
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  await load(page, true);
  console.log('loaded');

  // the apps
  await page.evaluate(() => window.__tcnm_togglePhone());
  for (const [app, n] of [['porsche', 5], ['lamborghini', 3], ['mclarencars', 3]]) {
    await page.evaluate((a) => window.__tcnm_openApp(a), app); await sleep(300);
    const r = await page.evaluate(() => { const c = document.querySelector('#phone-content'); const s = c.querySelector('.dc-home');
      return { cars: c.querySelectorAll('[data-car]').length, paints: c.querySelectorAll('[data-col]').length, homes: s ? [...s.options].map((o) => o.value) : [], buy: !!c.querySelector('[data-buy]') }; });
    ok(r.cars === n && r.paints === 8 && r.buy, `the ${app} app shows ${n} cars, 8 paints and a Buy button (${r.cars}, ${r.paints})`);
    if (app === 'porsche') {
      for (const id of ['jack', 'collection', 'aspen', 'sky', 'glass_0']) ok(r.homes.includes(id), `  it delivers to ${id}`);
      ok(!r.homes.includes('fourseasons'), '  not to the hotel mail room (a car does not fit in a mail room)');
    }
    if (PICS) await page.locator('#phone-overlay > div').screenshot({ path: `${PICS}/app-${app}.png`, timeout: 60000 }).catch(() => {});
  }
  await page.evaluate(() => window.__tcnm_closePhone());
  // every model builds as its own road car
  const built = await page.evaluate(async () => { const m = await import('/src/cars.js'), C = await import('/src/dealercat.js'); return C.DEALER_CARS.filter((c) => { try { const g = m.buildCarModel(c.model, 0xc8102e); return !(g.userData.spec && g.userData.spec.name === c.model); } catch (e) { return true; } }).map((c) => c.id); });
  ok(built.length === 0, 'every one of the 11 models builds as its own road car' + (built.length ? ': not ' + built.join(', ') : ''));

  // room at every home
  const spots = await page.evaluate(() => { const T = window.TCNM; return T.dealersFx.homes.map((h) => { const s = T.dealersFx.spots(h.id); return { id: h.id, n: s.slots.length, run: s.run, at: s.slots[0] ? [s.slots[0].x, s.slots[0].y, s.slots[0].z, s.slots[0].yaw] : null }; }); });
  for (const s of spots) ok(s.n >= 1, `${s.id}: ${s.n} spot${s.n === 1 ? '' : 's'}${s.run ? ', the flatbed can back in' : ', no run for the flatbed (the car is just there)'}`);

  // buy one for a home you are standing near: the flatbed brings it
  const near = await page.evaluate((home) => {
    const T = window.TCNM, fx = T.dealersFx, s = fx.spots(home).slots[0];
    T.player.spawn(s.x + s.fz * 12, s.z - s.fx * 12);
    let paid = 0; const n0 = T.carsFx ? T.carsFx.cars.length : 0;
    fx.env.charge = (m, n, okPay) => okPay();
    fx.order('p911', 'guards', home);
    return { s, paid };
  }, HOME);
  const run = await page.evaluate(async (home) => {
    const T = window.TCNM, fx = T.dealersFx, W = await import('/src/world.js');
    window.__tcnmDt = 0.25;
    let started = null, worst = 0, deck = 0, frames = 0;
    for (let i = 0; i < 400; i++) {
      T.scene.updateMatrixWorld(true); T.step();
      const st = fx.state();
      if (st.run) { if (started == null) started = i; frames++; const [x, y, z] = st.run.truck; worst = Math.max(worst, Math.abs(W.meshHeightAt(x, z) - y)); }
      else if (started != null) break;
      if (window.__dealerShot == null && st.run && st.run.t > 16) { window.__dealerShot = st.run.truck; break; }
    }
    return { started, worst, frames, mid: window.__dealerShot || null };
  }, HOME);
  ok(run.started != null, 'the flatbed came (you were near)');
  if (run.mid) await shot(page, `delivery-${HOME}`, [near.s.x + near.s.fz * 9 - near.s.fx * 4, near.s.y + 4, near.s.z - near.s.fx * 9 - near.s.fz * 4, near.s.x + near.s.fx * 5, near.s.y + 0.6, near.s.z + near.s.fz * 5]);
  const after = await page.evaluate(() => { const T = window.TCNM; window.__tcnmDt = 0.25; for (let i = 0; i < 200 && T.dealersFx.state().run; i++) { T.scene.updateMatrixWorld(true); T.step(); } window.__tcnmDt = 0; return T.dealersFx.state(); });
  ok(run.worst < 0.35, `the flatbed stayed on the ground (worst ${run.worst.toFixed(2)} m)`);
  const p = after.parked.find((c) => c.id === 'p911');
  ok(p && p.home === HOME && p.at && Math.hypot(p.at[0] - near.s.x, p.at[2] - near.s.z) < 0.2, `the 911 stands in its place at ${HOME}`);
  ok(after.owned.some((o) => o.id === 'p911'), 'the 911 is now yours');
  await shot(page, `parked-${HOME}`, [near.s.x + near.s.fz * 7 + near.s.fx * 7, near.s.y + 2.6, near.s.z - near.s.fx * 7 + near.s.fz * 7, near.s.x, near.s.y + 0.5, near.s.z]);
  const drive = await page.evaluate(() => { const T = window.TCNM, o = T.dealersFx.driveOptions(), pw = T.player.group.position, c = T.carsFx.cars.length;
    const a = T.carsFx.spawnCarNear(pw.x, pw.z, o[0]), b = T.carsFx.spawnCarNear(pw.x, pw.z, o[0]);
    const r = { opts: o.map((x) => x.model), more: T.carsFx.cars.length - c, model: a && a.model, same: a && b && a !== b };
    T.carsFx.removeCar(a); T.carsFx.removeCar(b); return r; });
  ok(drive.opts.length === 1 && drive.opts[0] === 'p911', 'the Drive menu offers your 911');
  ok(drive.more === 2 && drive.model === 'p911' && drive.same, 'it can be spawned again and again (two new 911s)');
  // the Drive button's own picker shows it
  const picker = await page.evaluate(() => { const b = document.getElementById('hud-drive-car'); if (!b) return null; b.click(); const p = document.getElementById('drive-picker'); const t = p ? p.textContent : ''; if (p) p.remove(); return t; });
  ok(picker && /Porsche 911 Carrera S/.test(picker), 'the 🚗 Drive picker lists the Porsche 911 Carrera S');

  // far away: the car is just there (a Lamborghini this time)
  const far = await page.evaluate(() => { const T = window.TCNM; T.dealersFx.order('revuelto', 'orion', 'aspen'); T.player.spawn(2000, 700);
    window.__tcnmDt = 0.25; for (let i = 0; i < 4; i++) { T.scene.updateMatrixWorld(true); T.step(); } window.__tcnmDt = 0; return T.dealersFx.state(); });
  ok(far.parked.some((c) => c.id === 'revuelto' && c.home === 'aspen') && !far.run, 'a Revuelto for Aspen Lodge (far away) is simply there');
  // a fifth car for one home takes the oldest one's place
  const four = await page.evaluate((home) => { const T = window.TCNM; for (const [id, pt] of [['cayenne', 'jet'], ['gt3rs', 'jet'], ['m750s', 'onyx'], ['artura', 'ludus']]) { T.dealersFx.order(id, pt, home); window.__tcnmDt = 0.25; for (let i = 0; i < 4; i++) { T.scene.updateMatrixWorld(true); T.step(); } }
    window.__tcnmDt = 0; const st = T.dealersFx.state(); return { here: st.parked.filter((c) => c.home === home).map((c) => c.id), slots: T.dealersFx.spots(home).slots.length, cars: T.carsFx.cars.filter((c) => c.dealerN).length }; }, HOME);
  ok(four.here.length === Math.min(4, four.slots) && !four.here.includes(four.slots >= 4 ? 'p911' : 'nothing'), `${HOME} keeps ${four.here.length} (${four.here.join(', ')}); the oldest made room`);
  ok(four.cars === four.here.length + 1, `  and the cars standing in the world match (${four.cars})`);

  // pictures of where cars stand at a few homes (from above and behind the run the flatbed comes along)
  if (PICS) for (const h of ['jack', 'collection', 'aspen', 'sky', 'glass_0', 'glass_5']) {
    const s = await page.evaluate((h) => { const sl = window.TCNM.dealersFx.spots(h).slots; return sl[0] ? { ...sl[0], n: sl.length } : null; }, h);
    if (s) await shot(page, `spots-${h}`, [s.x + s.fx * 30 + s.fz * 10, s.y + 16, s.z + s.fz * 30 - s.fx * 10, s.x, s.y, s.z]);
  }
  // reload: still there
  const before = await page.evaluate(() => window.TCNM.dealersFx.state().parked.map((c) => c.n).sort().join());
  await load(page, false);
  const again = await page.evaluate(() => { const T = window.TCNM; window.__tcnmDt = 0.25; T.scene.updateMatrixWorld(true); T.step(); window.__tcnmDt = 0; const st = T.dealersFx.state(); return { parked: st.parked.map((c) => c.n).sort().join(), standing: st.parked.filter((c) => c.at).length, owned: st.owned.length }; });
  ok(again.parked === before && again.standing === before.split(',').length, `after a reload the cars are still standing (${again.standing})`);
  ok(again.owned === 6, 'and all six models bought are yours to drive');
  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  if (PICS) fs.writeFileSync(`${PICS}/spots.json`, JSON.stringify(spots));
} catch (e) { failed++; console.log('FAIL ' + (e && e.stack || e)); }
finally { await browser.close(); server.kill(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
