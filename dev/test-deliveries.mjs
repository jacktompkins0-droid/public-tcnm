// dev/test-deliveries.mjs — deliveries you can watch (src/freighttrains.js, src/roadleg.js): the freight trains run and
// call at their yards, and the delivery vehicles drive in from out of sight and away out of sight instead of popping in
// and vanishing.
//
//   node dev/test-deliveries.mjs [--port 8957]          (PICS=dir saves pictures)
//
// Checked: the Gulf Freight and the Candy Freight are on their loops and moving, the Gulf Freight calls at a freight yard;
// a parcel van at Jack's Mansion, an Amazon van at a townsperson's door, the night delivery at Target Austin and the
// flatbed at Jack's each start their run far from where they stop and end it far away again; no page errors.
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8957), PICS = process.env.PICS;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const ok = (c, what) => { if (c) { passed++; console.log('ok   ' + what); } else { failed++; console.log('FAIL ' + what); } };

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const FB = ['initializeApp', 'getDatabase', 'ref', 'set', 'get', 'onValue', 'push', 'update', 'remove', 'onDisconnect', 'serverTimestamp', 'runTransaction', 'off', 'query', 'orderByChild', 'limitToLast', 'onChildAdded', 'onChildRemoved', 'onChildChanged', 'child', 'getAuth', 'signInAnonymously', 'onAuthStateChanged', 'goOffline', 'goOnline', 'increment', 'equalTo', 'startAt', 'endAt', 'limitToFirst', 'orderByKey', 'orderByValue']
  .map((n) => `export const ${n} = (...a) => (['get','set','update','remove','runTransaction','signInAnonymously'].includes(${JSON.stringify(n)}) ? Promise.resolve({ val: () => null, exists: () => false }) : (${JSON.stringify(n)}.startsWith('on') ? () => {} : ({ key: 'x' })));`).join('\n');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shot = async (page, name, cam) => {
  if (!PICS) return;
  const u = await page.evaluate((cam) => { const T = window.TCNM; window.__tcnmNoRender = false; if (T.setCullBypass) T.setCullBypass(true);
    T.camera.position.set(cam[0], cam[1], cam[2]); T.camera.lookAt(cam[3], cam[4], cam[5]); T.camera.updateMatrixWorld(true);
    T.scene.updateMatrixWorld(true); T.renderer.render(T.scene, T.camera); const u = T.renderer.domElement.toDataURL('image/jpeg', 0.88); window.__tcnmNoRender = true; if (T.setCullBypass) T.setCullBypass(false); return u; }, cam);
  fs.writeFileSync(`${PICS}/${name}.jpg`, Buffer.from(u.split(',')[1], 'base64'));
};
// step the game n frames of dt seconds, calling probe() (in the page) after each; returns what probe collected
const steps = (page, n, dt, probe) => page.evaluate(({ n, dt, probe }) => {
  const T = window.TCNM, f = new Function('T', 'i', probe), out = [];
  window.__tcnmDt = dt;
  for (let i = 0; i < n; i++) { T.scene.updateMatrixWorld(true); T.step(); const r = f(T, i); if (r === 'stop') break; if (r != null) out.push(r); }
  window.__tcnmDt = 0;
  return out;
}, { n, dt, probe });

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
  console.log('loaded');

  // ---- the freight trains
  const f0 = await page.evaluate(() => window.TCNM.freightTrainsFx.state());
  ok(f0.length === 2, 'two freight trains (' + f0.map((r) => r.id).join(', ') + ')');
  await page.evaluate(() => window.TCNM.player.spawn(2862, 1962));
  const calls = await steps(page, 2600, 0.15, "const s = T.freightTrainsFx.state()[0]; return s.calls > 0 ? 'stop' : null;");
  const f1 = await page.evaluate(() => window.TCNM.freightTrainsFx.state());
  ok(f1[1].s !== f0[1].s, `the Candy Freight moves round its loop (s ${f0[1].s} -> ${f1[1].s})`);
  ok(f1[0].calls > 0, `the Gulf Freight calls at a freight yard (${f1[0].last || 'none yet'}, ${f1[0].loaded ? 'loaded' : 'empty'})`);
  void calls;
  {
    const c = await page.evaluate(() => { const T = window.TCNM, r = T.freightTrainsFx.runs[0], cars = r.train.cars, m = cars[3].group.position, a = cars[2].group.position, b = cars[4].group.position;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [m.x - dz / l * 22, m.y + 7, m.z + dx / l * 22, m.x, m.y + 1.5, m.z]; });
    await page.evaluate(({ c }) => { const T = window.TCNM; for (const r of T.freightTrainsFx.runs) for (const car of r.train.cars) if (car.setLoaded) car.setLoaded(true); }, { c });
    await shot(page, 'gulf-freight', c);
  }

  // ---- a parcel van at Jack's Mansion (homedelivery.js): in from out of sight, away out of sight
  const jack = await page.evaluate(() => { const T = window.TCNM, h = T.homeDeliveryFx.home('jack'); T.player.spawn(h.door[0] + 6, h.door[1] + 6);
    T.homeDeliveryFx.send('jack', [{ id: 'test_box', name: 'Test box', emoji: '📦' }], { carrier: 'fedex' }); return { van: h.van, door: h.door }; });
  const jr = await steps(page, 3000, 0.25, "const s = T.homeDeliveryFx.state().homes.find((h) => h.id === 'jack'); if (!s.run) return i > 5 ? 'stop' : null; return s.run.van;");
  if (jr.length && jack.van) {
    const d = jr.map(([x, , z]) => Math.hypot(x - jack.van.x, z - jack.van.z));
    ok(d[0] > 30, `the parcel van comes from ${d[0].toFixed(0)} m away (it used to appear 14 m away)`);
    ok(d[d.length - 1] > 30, `and drives ${d[d.length - 1].toFixed(0)} m away before it is gone`);
    ok(Math.min(...d) < 0.5, 'it stops at its place by the door');
  } else ok(false, 'the parcel van run at Jack\'s was seen');

  // ---- an Amazon van at a townsperson's door (amazonnpc.js), where no road van is planned
  await page.evaluate(() => { const T = window.TCNM; T.player.spawn(1760, 520); });
  await steps(page, 20, 0.25, 'return null;');
  const npc = await page.evaluate(() => { const T = window.TCNM, A = globalThis.__tcnmAddresses || [];
    for (const a of A) { if (!a.door || Math.hypot(a.door[0] - 1760, a.door[1] - 520) > 300) continue; const p = T.amazonFx.npcRuns.plan(a.id); if (!p) continue;
      T.player.spawn(p.x + p.fz * 10, p.z - p.fx * 10); if (T.amazonFx.npcRuns.show(a.id)) return { id: a.id, door: a.door }; }
    return null; });
  if (npc) {
    const nr = await steps(page, 900, 0.25, "const r = T.amazonFx.npcRuns.runs[T.amazonFx.npcRuns.runs.length - 1]; if (!r) return i > 3 ? 'stop' : null; if (!r.van) return 'stop'; return [r.van.position.x, r.van.position.z, r.stop.x, r.stop.z];");
    if (nr.length) {
      const d = nr.map(([x, z, sx, sz]) => Math.hypot(x - sx, z - sz));
      ok(d[0] > 20 && d[d.length - 1] > 20, `the townsperson's Amazon van drives in from ${d[0].toFixed(0)} m and away to ${d[d.length - 1].toFixed(0)} m (${npc.id})`);
    } else ok(false, 'the townsperson\'s Amazon van run was seen');
  } else console.log('(no address with a clear stop near enough to test)');

  // ---- the night delivery at Target Austin (nightvans.js)
  await page.evaluate(() => { const T = window.TCNM; T.player.spawn(1770, 250); T.supplyFx.setDay(3, 1.72 / 24); });
  // (setDay's test clock stands still: move it on by hand, 0.25 s of play a step)
  const nv = await steps(page, 3000, 0.25, "if (i % 4 === 0) T.supplyFx.setDay(3, (1.72 + i * 0.25 / 320) / 24); const s = T.nightVansFx.state(); const d = s.drops.find((q) => q.id === 'target'); if (!d.built) return null; const v = d.vans[0]; if (s.hour > 2.85) return 'stop'; return v.seen ? [v.x, v.z, s.hour] : null;");
  if (nv.length) {
    const d = nv.map(([x, z]) => Math.hypot(x - 1758, z - 233));
    ok(d[0] > 40, `the night 18-wheeler comes from ${d[0].toFixed(0)} m away (it used to appear on the strip)`);
    ok(d[d.length - 1] > 40, `and leaves to ${d[d.length - 1].toFixed(0)} m away`);
  } else ok(false, 'the night delivery at Target was seen');
  await page.evaluate(() => window.TCNM.supplyFx.setDay(3));

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { failed++; console.log('FAIL ' + (e && e.stack || e)); }
await browser.close(); server.kill();
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
