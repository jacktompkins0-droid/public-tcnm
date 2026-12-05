// dev/test-missions.mjs — the 🎯 mission board (missions.js, phonemissions.js, missiontrains.js) in the real game.
//
//   node dev/test-missions.mjs [--port 8953]      (PICS=dir saves pictures of the app and the beacon)
//
// Loads the game headless (solo, no network) and checks: the Missions app is on the home screen and draws every
// section; today's challenges are three and the same when rolled again; a timetable run picks a station, shows the
// light and the banner, and pays when the train you drive gets there; a delivery run hands out a freight job and pays
// the bonus on delivery; race day pays for 2nd place; a taxi shift brings a car, puts a waving passenger at the kerb,
// and pays three fares; a photo hunt picks three places and E near one takes its picture; the goals pay their tiers and
// unlock the special trains; the secret agent slot says "coming soon" until registerAgent fills it; every special
// train builds; nothing throws. About three minutes.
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
  await page.addInitScript(() => { try { localStorage.setItem('tcnm_coins', '100'); } catch (e) {} });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low`, { timeout: 120000 });
  await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
  await page.click('[data-act="solo"]');
  await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { window.__tcnmNoRender = true; const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });
  await page.waitForFunction(() => !!window.__tcnm_openApp, null, { timeout: 60000 });
  console.log('loaded');
  const PICS = process.env.PICS;
  const shot = async (name) => { if (PICS) await page.locator('#phone-overlay > div').screenshot({ path: `${PICS}/${name}.png`, timeout: 60000 }).catch((e) => console.log('     (picture failed: ' + e.message.split('\n')[0] + ')')); };
  const steps = (n, dt = 1 / 30) => page.evaluate(([n, dt]) => { window.__tcnmDt = dt; for (let i = 0; i < n; i++) { window.TCNM.scene.updateMatrixWorld(true); window.TCNM.step(); } }, [n, dt]);
  const coins = () => page.evaluate(() => window.TCNM.coins);
  const M = (f, a) => page.evaluate(f, a);

  // ---- the app ----
  await M(() => window.__tcnm_togglePhone());
  const icons = await M(() => [...document.querySelectorAll('#phone-content .ph-app')].map((b) => b.dataset.app));
  ok(icons.includes('missions'), 'the home screen has Missions (' + icons.join(', ') + ')');
  await page.click('#phone-content .ph-app[data-app="missions"]');
  await sleep(200);
  const txt = await M(() => document.getElementById('phone-content').innerText);
  const realAgent = await M(() => !!(window.TCNM.agentJob && window.TCNM.agentJob.status));
  ok(/Pick a mission/.test(txt) && /Today's challenges/.test(txt) && /Goals/.test(txt) && /Secret agent/.test(txt) && (realAgent ? /Level 1/.test(txt) : /Coming soon/.test(txt)),
    'the app shows the missions, challenges, goals and the secret agent slot (' + (realAgent ? 'the real agent job\'s levels' : 'coming soon') + ')');
  if (realAgent) console.log('     agent levels: ' + (txt.match(/Level \d[^\n]*/g) || []).join(' | '));
  await shot('missions-app');
  await M(() => window.__tcnm_closePhone());

  // ---- daily challenges ----
  const d = await M(() => { const B = window.TCNM.missions; const a = B.daily.map((x) => x.text); B._test.rollDaily(true); const b = B.daily.map((x) => x.text); return { a, b }; });
  ok(d.a.length === 3 && new Set(d.a).size === 3 && d.a.join() === d.b.join(), 'three different daily challenges, the same when rolled again: ' + d.a.join(' | '));

  // ---- timetable run (a train the player drives) ----
  const tt = await M(() => {
    const T = window.TCNM;
    const st = T.stations ? T.stations[0] : null;
    const B = T.missions;
    const ok1 = B.start('timetable');
    return { ok1, A: B.active && { title: B.active.title, to: B.active.to, limit: B.active.limit }, beacon: B._test.beacon.visible };
  });
  ok(tt.ok1 && tt.A && tt.beacon, `timetable run starts: "${tt.A && tt.A.title}", ${tt.A && tt.A.limit} s, the light is on`);
  await steps(10);
  const ban = await M(() => { const e = document.getElementById('mb-banner'); return e ? e.innerText : ''; });
  ok(/Timetable run/.test(ban) && /⏱/.test(ban), 'banner: ' + ban.replace(/\s+/g, ' '));
  // drive a real train: spawn the first roster train at the nearest pad and take its controls
  const drove = await M(() => {
    const T = window.TCNM;
    try { if (T.autoSpawnTrain) T.autoSpawnTrain(); } catch (e) { return 'spawn: ' + e.message; }
    const e = (T.trains || []).find((x) => x && x.train && x.train.loco);
    if (!e) return 'no train';
    try { T.enterDrive(e); } catch (er) { return 'enterDrive: ' + er.message; }
    return 'ok';
  });
  console.log('     drive: ' + drove);
  if (drove === 'ok') {
    const before = await coins();
    await M(() => { const T = window.TCNM, B = T.missions; const e = T.trains.find((x) => x && x.train && x.train.loco); const p = e.train.loco.group.position; B.active.to = { x: p.x, z: p.z, name: B.active.to.name }; });
    await steps(3);
    const after = await coins();
    const r = await M(() => ({ active: !!window.TCNM.missions.active, ontime: window.TCNM.missions.counts.ontime || 0, hist: window.TCNM.missions.history[0] }));
    ok(!r.active && r.ontime === 1 && after > before, `the train got there on time: paid ${after - before} coins (${r.hist && r.hist.title})`);
    await M(() => { try { window.TCNM.setMode('walk'); } catch (e) {} });
  }

  // ---- race day ----
  {
    const before = await coins();
    await M(() => { const B = window.TCNM.missions; B.start('race', { venue: 'nb' }); window.TCNM.kartFx.venue.onFinish(2, 40); });
    const after = await coins();
    const r = await M(() => ({ active: !!window.TCNM.missions.active, h: window.TCNM.missions.history[0] }));
    ok(!r.active && after - before >= 40 && /New Braunfels/.test(r.h.title), `race day at New Braunfels, 2nd place: +${after - before}`);
  }

  // ---- delivery run ----
  {
    const before0 = await coins();
    const s = await M(() => { const T = window.TCNM, B = T.missions; const ok1 = B.start('delivery'); return { ok1, job: T.getActiveJob && T.getActiveJob() }; });
    ok(s.ok1 && s.job && s.job.toName, `delivery run hands out a freight job: ${s.job && s.job.cargo} to ${s.job && s.job.toName}`);
    const drv = await M(() => { const T = window.TCNM; const e = T.trains.find((x) => x && x.train && x.train.loco); if (!e) return false; T.enterDrive(e); const j = T.getActiveJob(); const p = e.train.loco.group.position; j.toX = p.x; j.toZ = p.z; return true; });
    if (drv) {
      const before = before0;      // (taking the controls already runs the delivery check once)
      await steps(3);
      const after = await coins();
      const r = await M(() => ({ active: !!window.TCNM.missions.active, job: window.TCNM.getActiveJob(), jobs: window.TCNM.missions.counts.jobs, mode: window.TCNM.mode }));
      ok(!r.active && !r.job && r.jobs === 1 && after - before >= 20, `delivered by train: +${after - before} (job pay + 20 bonus)`);
      await M(() => { try { window.TCNM.setMode('walk'); } catch (e) {} });
    }
  }

  // ---- taxi shift ----
  {
    const s = await M(() => {
      const T = window.TCNM, B = T.missions;
      const st = T.stations.find((x) => /Austin/.test(x.name)) || T.stations[0];
      T.player.spawn(st.x + 3, st.z + 7);
      for (let i = 0; i < 5; i++) { T.scene.updateMatrixWorld(true); T.step(); }
      const ok1 = B.start('fare');
      return { ok1, car: T.carGame.active };
    });
    ok(s.ok1 && s.car, 'taxi shift brings a car and you are driving it');
    await steps(5);
    const f = await M(() => { const B = window.TCNM.missions, A = B.active; return A && A.plan ? { pick: A.plan.pick, ride: A.plan.ride, step: A.step } : null; });
    const car = await M(() => window.TCNM.carGame.state());
    ok(!!f, f ? `first passenger ${Math.round(Math.hypot(f.pick.x - car.x, f.pick.z - car.z))} m away, ride ${Math.round(f.ride)} m` : 'no fare planned');
    if (PICS) {
      await M(() => { const T = window.TCNM, A = T.missions.active; window.__tcnmNoRender = false; T.camera.position.set(A.plan.pick.x - 9, T.missions._test.beacon.position.y + 4, A.plan.pick.z - 9); T.camera.lookAt(A.plan.pick.x, T.missions._test.beacon.position.y + 1.5, A.plan.pick.z); });
      const url = await M(() => { const T = window.TCNM; T.renderer.render(T.scene, T.camera); return T.renderer.domElement.toDataURL('image/jpeg', 0.85); });
      const fs = await import('node:fs'); fs.writeFileSync(`${PICS}/passenger.jpg`, Buffer.from(url.split(',')[1], 'base64'));
      await M(() => { window.__tcnmNoRender = true; });
    }
    let paid = 0;
    for (let k = 0; k < 3; k++) {
      const before = await coins();
      for (const leg of ['pick', 'drop']) {
        // the car "arrives": put the stop where the car is (the arrival test in update() is the real one)
        await M((leg) => { const T = window.TCNM, A = T.missions.active; if (!A || !A.plan) return; const c = T.carGame.state(); A.plan[leg] = { x: c.x, z: c.z, face: 0 }; }, leg);
        await steps(2);
      }
      paid += (await coins()) - before;
    }
    const r = await M(() => ({ active: !!window.TCNM.missions.active, fares: window.TCNM.missions.counts.fare }));
    ok(!r.active && r.fares === 3 && paid > 30, `three fares driven, shift over: +${paid} coins`);
    await M(() => { const T = window.TCNM; try { T.carGame.exit(); } catch (e) {} });
  }

  // ---- photo hunt ----
  {
    const s = await M(() => { const B = window.TCNM.missions; const ok1 = B.start('photo'); return { ok1, spots: B.active && B.active.spots.map((x) => x.name) }; });
    ok(s.ok1 && s.spots && s.spots.length === 3, 'photo hunt picks 3 places: ' + (s.spots || []).join(', '));
    await M(() => { window.__tcnm_openApp('missions'); });
    await sleep(200);
    await shot('missions-on-photo-hunt');
    await M(() => window.__tcnm_closePhone());
    let got = 0;
    for (let i = 0; i < 3; i++) {
      const label = await M((i) => { const T = window.TCNM, A = T.missions.active; if (!A) return 'none'; const sp = A.spots[i]; T.scene.add(T.player.group); T.player.spawn(sp.x, sp.z + 4); T.setMode('walk'); for (let k = 0; k < 4; k++) { T.scene.updateMatrixWorld(true); T.step(); } const g = T.player.group.position; return ((document.getElementById('hud-prompt') || {}).innerText || '') + ` | mode ${T.mode} at ${g.x.toFixed(0)},${g.z.toFixed(0)} spot ${sp.x.toFixed(0)},${sp.z.toFixed(0)} scan ${JSON.stringify(T.missions.scan(g.x, g.z, 99) && 1)} near ${T.nearestAction && T.nearestAction.label} world ${(() => { const v = new T.scene.position.constructor(); T.player.worldPos(v); return v.x.toFixed(0) + ',' + v.z.toFixed(0); })()} parent ${T.player.group.parent && T.player.group.parent.type} locked ${!!document.pointerLockElement}`; }, i);
      if (/photo/.test(label)) {   // (label is the HUD prompt, or E's action from the hook)
        await M(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e', bubbles: true })));
        await M(() => document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE', key: 'e', bubbles: true })));
        await steps(1);
        got++;
      } else console.log(`     spot ${i}: prompt was "${label}"`);
    }
    const r = await M(() => ({ active: window.TCNM.missions.active, hunts: window.TCNM.missions.counts.photohunt || 0 }));
    ok(got === 3 && !r.active && r.hunts === 1, `E took all three pictures (${got}) and the hunt paid out`);
  }

  // ---- goals and special trains ----
  {
    const r = await M(() => {
      const B = window.TCNM.missions;
      for (let i = 0; i < 7; i++) B.note('fare', 1);       // 3 already + 7 = 10: the Yellow Cab Flyer tier
      const u = JSON.parse(localStorage.getItem('tcnm_unlocks') || '[]');
      return { fare: B.counts.fare, paid: B.tiersPaid.fare, cab: u.includes('mb_cabbie') };
    });
    ok(r.fare === 10 && r.paid === 2 && r.cab, `10 fares: tiers paid ${r.paid}, Yellow Cab Flyer unlocked ${r.cab}`);
    const built = await M(() => {
      const out = [];
      for (const def of window.TCNM.ROSTER.filter((x) => x.id.startsWith('mb_'))) {
        try { const cars = def.make(); out.push(`${def.id}:${cars.length}`); } catch (e) { out.push(`${def.id}:ERR ${e.message}`); }
      }
      return out;
    });
    ok(built.length === 7 && built.every((x) => !/ERR/.test(x)), 'all 7 special trains build: ' + built.join(' '));
  }

  // ---- the Secret Agent job's own hook (window.TCNM.agentJob, a stand-in here) ----
  {
    const r = await M(() => {
      const T = window.TCNM, B = T.missions; let started = null;
      const real = T.agentJob;
      T.agentJob = { status: () => [1, 2, 3, 4, 5].map((n) => ({ level: n, code: 'OP' + n, place: 'Place ' + n, gadget: 'Gadget ' + n, reward: n * 50, train: n === 2 ? 'agent_shadowrunner' : null, open: n <= 2, done: n === 1, stars: n === 1 ? 2 : 0 })), start: (lv) => { started = lv; } };
      window.__tcnm_openApp('missions');
      const t = document.getElementById('phone-content').innerText;
      const dis = [...document.querySelectorAll('[data-mb^="start:agent"]')].filter((b) => b.disabled).length;
      window.__tcnm_closePhone();
      const locked = B.start('agent', { level: 4 });
      const go = B.start('agent', { level: 2 });
      const before = B.done;
      window.dispatchEvent(new CustomEvent('tcnm:agent', { detail: { level: 2, stars: 3, coins: 100, train: 'agent_shadowrunner' } }));
      const res = { shows: /Level 2: OP2/.test(t) && /⭐⭐ Level 1/.test(t), dis, locked, go, started, counted: B.done - before, active: !!B.active };
      if (real) T.agentJob = real; else delete T.agentJob;
      return res;
    });
    ok(r.shows && r.dis === 3 && !r.locked && r.go && r.started === 2 && r.counted === 1 && !r.active, 'TCNM.agentJob levels show on the phone (3 locked), level 2 starts it, its tcnm:agent event finishes the mission ' + JSON.stringify(r));
  }

  // ---- the secret agent slot ----
  {
    const r = await M(() => {
      const B = window.TCNM.missions; let started = null; B.quit();
      const before = B.done;
      B.registerAgent({ title: 'Test Agent', blurb: 'a stand-in', levels: [{ id: 1, name: 'Level 1' }, { id: 2, name: 'Level 2' }], start: (lv) => { started = lv; } });
      window.__tcnm_openApp('missions');
      const shown = /Level 2/.test(document.getElementById('phone-content').innerText);
      window.__tcnm_closePhone();
      B.start('agent', { level: 2 });
      const on = B.active && B.active.kind === 'agent';
      B.note('agent', 1);
      return { started, shown, on, after: B.done - before, active: !!B.active };
    });
    ok(r.shown && r.started === 2 && r.on && r.after === 1 && !r.active, 'registerAgent fills the slot: its levels show, Level 2 starts it, a win counts as a mission');
  }

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} finally {
  await browser.close();
  server.kill();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
