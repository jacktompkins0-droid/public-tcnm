// dev/test-phoneapps.mjs — the phone's 🗺️ Maps and 🚆 Trains apps (phonemaps.js, phonetrains.js) in the real game.
//
//   node dev/test-phoneapps.mjs [--port 8952]      (PICS=dir saves pictures of both apps)
//
// Loads the game headless, opens each app, types with a real keyboard and checks: the home screen has both icons; the
// map has pins and railways; "silverton" finds Silverton Town, Enter picks it, Teleport takes you there and closes
// the phone; typing w/a/s/d in a search box does not walk; Trains lists running trains with their next stops, the
// Durango & Silverton, and Alaska; its search narrows the list. About two and a half minutes.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // works where playwright is installed globally too

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8952);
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
  await page.addInitScript(() => { try { localStorage.setItem('tcnm_discovered', JSON.stringify(['place:LEGOLAND Houston'])); } catch (e) {} });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low`, { timeout: 120000 });
  await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
  await page.click('[data-act="solo"]');
  await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { window.__tcnmNoRender = true; });
  console.log('loaded');

  const pos = () => page.evaluate(() => { const g = window.TCNM.player.group.position; return { x: +g.x.toFixed(2), z: +g.z.toFixed(2) }; });
  const PICS = process.env.PICS;
  const shot = async (name) => { if (PICS) await page.locator('#phone-overlay > div').screenshot({ path: `${PICS}/${name}.png`, timeout: 60000 }).catch((e) => console.log('     (picture failed: ' + e.message.split('\n')[0] + ')')); };
  await page.evaluate(() => { const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });
  await page.waitForFunction(() => !!window.__tcnm_openApp, null, { timeout: 60000 });

  // home screen
  await page.evaluate(() => window.__tcnm_togglePhone());
  await sleep(200);
  const icons = await page.evaluate(() => [...document.querySelectorAll('#phone-content .ph-app')].map((b) => b.dataset.app));
  ok(icons.includes('maps') && icons.includes('trains'), 'the home screen has Maps and Trains (' + icons.join(', ') + ')');
  await shot('home');

  // Maps
  await page.click('#phone-content .ph-app[data-app="maps"]');
  await sleep(300);
  const m = await page.evaluate(() => {
    const P = window.TCNM.places; const items = P.items(); const c = P.coords();
    return { items: items.length, pinned: items.filter((it) => c.has(it.name)).length, unpinned: items.filter((it) => !c.has(it.name)).map((it) => it.name), title: document.getElementById('phone-title').textContent, canvas: !!document.getElementById('mp-map') };
  });
  ok(m.canvas && /Maps/.test(m.title), 'Maps opens with its map');
  ok(m.items > 60 && m.pinned > 50, `${m.pinned} of ${m.items} places have a pin`);
  console.log('     no pin: ' + m.unpinned.join(', '));
  const p0 = await pos();
  await page.click('#mp-q');
  await page.keyboard.type('wasd', { delay: 20 });
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.TCNM.step && window.TCNM.step(1 / 30); });
  const p1 = await pos();
  ok(Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.05, 'typing w a s d in the Maps search does not walk');
  ok(await page.evaluate(() => document.getElementById('phone-overlay').style.display !== 'none'), 'the phone stays open while typing');
  await page.evaluate(() => { const q = document.getElementById('mp-q'); q.value = ''; q.dispatchEvent(new Event('input')); });
  await page.keyboard.type('silverton', { delay: 20 });
  await sleep(150);
  const res = await page.evaluate(() => [...document.querySelectorAll('#mp-list .ph-row')].map((b) => b.textContent.trim().split('\n')[0]));
  ok(res.length >= 1 && /Silverton Town/.test(res[0]), '"silverton" lists Silverton Town first (' + res.join(' | ') + ')');
  await shot('maps-search');
  await page.keyboard.press('Enter');
  await sleep(200);
  const card = await page.evaluate(() => (document.querySelector('#mp-card') || {}).textContent || '');
  ok(/Silverton Town/.test(card) && /Teleport here/.test(card), 'Enter picks it and shows its card with Teleport here');
  await shot('maps-picked');
  await page.evaluate(() => document.getElementById('mp-go').click());
  await sleep(1500);
  const sv = await pos();
  const want = await page.evaluate(() => window.TCNM.dsFx.towns.silvertonSpawn);
  ok(Math.hypot(sv.x - want.x, sv.z - want.z) < 3, `Teleport here took you to Silverton (${JSON.stringify(sv)})`);
  ok(await page.evaluate(() => document.getElementById('phone-overlay').style.display === 'none'), 'the phone closed for the teleport');

  // tapping a pin: open Maps again, zoom out a little and tap the Four Seasons pin
  await page.evaluate(() => window.__tcnm_openApp('maps'));
  await sleep(300);
  await page.evaluate(() => { const q = document.getElementById('mp-q'); q.focus(); });
  await page.keyboard.type('four seasons'); await page.keyboard.press('Enter'); await sleep(200);
  const fsCard = await page.evaluate(() => document.querySelector('#mp-card').textContent);
  ok(/Four Seasons Hotel/.test(fsCard), 'the hotel is on Maps too');
  const tap = await page.evaluate(() => {
    const cv = document.getElementById('mp-map'), r = cv.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };      // picked places are centred
  });
  await page.mouse.click(tap.x + 1, tap.y + 1);
  await sleep(150);
  ok(/Four Seasons Hotel/.test(await page.evaluate(() => document.querySelector('#mp-card').textContent)), 'tapping its pin keeps it picked');
  await page.evaluate(() => window.__tcnm_closePhone());

  // Directions: from Silverton? Too far for a picture; stand 160 m south of the hotel first, then ask Maps the way
  await page.evaluate(() => { const T = window.TCNM; T.player.spawn(1955, 430); });
  await page.evaluate(() => window.__tcnm_openApp('maps')); await sleep(300);
  await page.evaluate(() => document.getElementById('mp-q').focus());
  await page.keyboard.type('four seasons'); await page.keyboard.press('Enter'); await sleep(200);
  ok(await page.evaluate(() => !!document.getElementById('mp-dir')), 'the card has a Directions button');
  await page.evaluate(() => document.getElementById('mp-dir').click()); await sleep(400);
  const dir = await page.evaluate(() => ({ phone: document.getElementById('phone-overlay').style.display, banner: document.getElementById('dir-banner').style.display, text: document.getElementById('dir-banner').textContent, t: window.__tcnm_directions.target() }));
  ok(dir.phone === 'none' && dir.banner === 'flex', 'Directions closes the phone and shows the banner');
  ok(/Four Seasons/.test(dir.text) && /\d+ m/.test(dir.text), 'the banner names the place and the distance: ' + dir.text.replace(/\s+/g, ' ').trim());
  if (PICS) {
    // look toward the hotel and draw a game frame (the beacon and the arrows)
    const png = await page.evaluate(async () => {
      const T = window.TCNM; window.__tcnmNoRender = false;
      if (T.rig) { T.rig.yaw = Math.PI; T.rig.pitch = 0.08; } for (let i = 0; i < 5; i++) T.step(); { const f = new T.camera.position.constructor(); T.camera.getWorldDirection(f); if (f.z < 0) T.rig.yaw = 0; }
      for (let i = 0; i < 60; i++) { T.step(); await new Promise((r) => setTimeout(r, 0)); }
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.85);
    });
    (await import('node:fs')).writeFileSync(`${PICS}/directions.jpg`, Buffer.from(png.split(',')[1], 'base64'));
    await page.evaluate(() => { window.__tcnmNoRender = true; });
  }
  // walk up to it (put the player 10 m off): "You have arrived", the banner goes
  await page.evaluate(() => { const T = window.TCNM; T.player.spawn(1958, 665); window.__tcnm_directions.tick(); });
  await sleep(300);
  ok(await page.evaluate(() => document.getElementById('dir-banner').style.display === 'none' && !window.__tcnm_directions.target()), 'arriving ends the directions');

  // Trains: let the automatic trains run a while first
  const spawned = await page.evaluate(() => { const T = window.TCNM; let n = 0; for (let i = 0; i < 3; i++) { try { const st = T.stations[i * 2], pad = T.pads.find((p) => p.station === st) || T.pads[i]; T.spawnConsist(T.ROSTER[i], 1, pad.station || st, pad); n++; } catch (e) { console.log('spawn failed', e && e.message); } } return T.trains.length; });
  console.log('     trains in the world: ' + spawned);
  await page.evaluate(async () => { window.__tcnmDt = 0.1; for (let i = 0; i < 600; i++) { window.TCNM.step && window.TCNM.step(0.1); if (i % 50 === 0) await new Promise((r) => setTimeout(r, 0)); } window.__tcnmDt = undefined; });
  await page.evaluate(() => window.__tcnm_openApp('trains'));
  await sleep(300);
  const t = await page.evaluate(() => { const d = window.TCNM.trainTimes(); return { main: d.main.length, withStops: d.main.filter((x) => x.stops.length).length, ds: d.ds && d.ds.trains.length, alaskaBuilt: d.alaskaBuilt, clock: d.clock, title: document.getElementById('phone-title').textContent, cards: document.querySelectorAll('#tt-body > div[style*="border-left"]').length, text: document.getElementById('tt-body').textContent }; });
  ok(/Train times/.test(t.title), 'Trains opens');
  ok(t.main > 0 && t.withStops > 0, `${t.main} main-line trains, ${t.withStops} with stops ahead`);
  ok(t.ds > 0 && /Durango & Silverton/.test(t.text), `${t.ds} Durango & Silverton trains listed`);
  ok(/Alaska Railroad/.test(t.text), 'the Alaska section is there (' + (t.alaskaBuilt ? 'built' : 'asks you to visit first') + ')');
  await shot('trains');
  const before = t.cards;
  const firstStop = await page.evaluate(() => { const d = window.TCNM.trainTimes(); const x = d.main.find((y) => y.stops.length); return x ? x.stops[0].name : ''; });
  await page.click('#tt-q');
  await page.keyboard.type(firstStop.split(' ')[0], { delay: 20 });
  await sleep(150);
  const after = await page.evaluate(() => document.querySelectorAll('#tt-body > div[style*="border-left"]').length);
  ok(after > 0 && after <= before, `searching "${firstStop.split(' ')[0]}" keeps ${after} of ${before} cards`);
  await sleep(5500);   // the 5-second refresh must not wipe what you typed
  ok(await page.evaluate(() => document.getElementById('tt-q').value.length > 0 && document.activeElement && document.activeElement.id === 'tt-q'), 'the refresh keeps the search text and the keyboard');
  await shot('trains-search');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await sleep(100);
  ok(await page.evaluate(() => document.getElementById('phone-overlay').style.display === 'none'), 'Esc lets go of the box, a second Esc closes the phone');

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { console.error(e); failed++; }
finally { await browser.close(); server.kill(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
