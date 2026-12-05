// dev/test-tpsearch.mjs — the 🔎 search box in the G teleport menu, in the real game with a real keyboard.
//
//   node dev/test-tpsearch.mjs [--port 8951]
//
// Loads the game headless (Playwright, SwiftShader), presses G while walking, then types into the box with
// page.keyboard (the same key events a person makes). Checks: the box is there and has the keyboard; each word
// filters the cards live; today's places are found (airports, Shop Street's airport, LEGOLAND once visited,
// COTA, Alaska towns, Durango and Silverton); typing w, e, g, m, 1 and space moves nothing and opens nothing;
// Enter teleports to the top card; Esc clears, a second Esc closes. Takes about two minutes.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');   // works where playwright is installed globally too

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const PORT = +arg('port', 8951);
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
  // LEGOLAND is on the list once it has been visited, like every other "discover" place: mark it visited
  await page.addInitScript(() => { try { localStorage.setItem('tcnm_discovered', JSON.stringify(['place:LEGOLAND Houston'])); } catch (e) {} });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) break; } catch (e) {} await sleep(200); }
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low`, { timeout: 120000 });
  await page.waitForSelector('[data-act="solo"]', { timeout: 180000 });
  await page.click('[data-act="solo"]');
  await page.waitForFunction(() => !document.getElementById('loading') && !!window.TCNM, null, { timeout: 300000, polling: 1000 });
  await page.evaluate(() => { window.__tcnmNoRender = true; });
  console.log('loaded');

  const pos = () => page.evaluate(() => { const p = window.TCNM.player; const o = (p.group || p.body || p.obj || p).position || p.pos; return o ? { x: +o.x.toFixed(2), z: +o.z.toFixed(2) } : null; });
  const state = () => page.evaluate(() => ({
    open: document.getElementById('tp-menu').style.display !== 'none',
    focused: document.activeElement && document.activeElement.id,
    value: document.getElementById('tp-search').value,
    shown: [...document.querySelectorAll('#tp-list .tp-item')].filter((c) => c.style.display !== 'none').map((c) => c.querySelector('b').textContent),
    total: document.querySelectorAll('#tp-list .tp-item').length,
    none: document.getElementById('tp-none').style.display !== 'none',
    count: document.getElementById('tp-count').textContent,
    phone: !!document.querySelector('#phone, .phone') && getComputedStyle(document.querySelector('#phone, .phone')).display !== 'none',
    mapBig: !!(window.TCNM && window.TCNM.mapEnlarged && window.TCNM.mapEnlarged()),
  }));

  await page.keyboard.press('KeyG');
  await sleep(300);
  let s = await state();
  ok(s.open, 'G opens the teleport menu');
  ok(s.focused === 'tp-search', 'the search box has the keyboard straight away (focused: ' + s.focused + ')');
  ok(s.total > 40 && s.shown.length === s.total, `every card shows before typing (${s.total})`);
  console.log('     count line: ' + s.count);

  const p0 = await pos();
  const typeQ = async (q) => {
    await page.evaluate(() => { const i = document.getElementById('tp-search'); i.value = ''; i.dispatchEvent(new Event('input')); });
    await page.keyboard.type(q, { delay: 20 }); await sleep(120); return state();
  };
  // game keys typed into the box: walking (w a s d), E, G, M, 1, space, [ ]
  s = await typeQ('wasd egm1 []');
  await page.evaluate(() => { for (let i = 0; i < 30; i++) window.TCNM.step && window.TCNM.step(1 / 30); });
  const p1 = await pos();
  ok(s.open && s.value === 'wasd egm1 []', 'game keys type into the box and the menu stays open');
  ok(p0 && p1 && Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.05, `typing w a s d does not walk (${JSON.stringify(p0)} → ${JSON.stringify(p1)})`);
  ok(s.none && s.shown.length === 0, 'nothing matches that, and the "No places match" line shows');

  const finds = [
    ['galveston', /Galveston/i], ['austin bergstrom', /Austin/i], ['lego', /LEGOLAND/i], ['cota', /Circuit of the Americas/i],
    ['silverton', /Silverton Town/i], ['four seasons', /Four Seasons Hotel/i], ['hotel', /Four Seasons Hotel/i], ['durango', /Durango/i], ['anchorage', /Alaska Railroad/i], ['fairbanks', /Fairbanks/i],
    ['seward', /Seward/i], ['jacks mansion', /Jack.s Mansion/i], ['new york', /New York/i], ['SAN ANTONIO', /San Antonio/i],
  ];
  for (const [q, re] of finds) {
    s = await typeQ(q);
    ok(s.shown.length > 0 && re.test(s.shown[0]), `"${q}" → first card "${s.shown[0] || '(none)'}" of ${s.shown.length}`);
  }
  if (process.env.MENUSHOT) {   // a picture of the menu with "air" typed
    await page.evaluate(() => { const h = document.getElementById('howto'); if (h) h.style.display = 'none'; });   // the first-visit help card sits on top
    await typeQ('air');
    await page.locator('#tp-menu .menu-card').screenshot({ path: process.env.MENUSHOT, timeout: 60000 }).catch((e) => console.log('     (menu picture failed: ' + e.message.split('\n')[0] + ')'));
  }
  s = await typeQ('air');
  ok(s.shown.length > 0 && !s.shown.some((n) => /Fairbanks|Cookie/.test(n)), '"air" matches word starts only (not Fairbanks or the fairgrounds)');
  s = await typeQ('big airport');
  ok(s.shown.length >= 5, `"big airport" (the small line) finds the big airports: ${s.shown.join(', ')}`);

  // Esc once clears, Esc twice closes
  s = await typeQ('silverton');
  await page.keyboard.press('Escape'); await sleep(100);
  s = await state();
  ok(s.open && s.value === '' && s.shown.length === s.total, 'Esc clears the box and keeps the menu open');
  await page.keyboard.press('Escape'); await sleep(100);
  s = await state();
  ok(!s.open, 'a second Esc closes the menu');

  // Enter teleports to the top card
  await page.keyboard.press('KeyG'); await sleep(300);
  s = await typeQ('durango town');
  const before = await pos();
  await page.keyboard.press('Enter'); await sleep(1500);
  const after = await pos();
  s = await state();
  ok(!s.open, 'Enter picks the top card and the menu closes');
  ok(before && after && Math.hypot(after.x - before.x, after.z - before.z) > 100, `Enter on "durango town" moved the player (${JSON.stringify(before)} → ${JSON.stringify(after)})`);

  // Silverton Town (new entry): Enter takes you there, standing on open ground; a picture is saved to look at
  await page.keyboard.press('KeyG'); await sleep(300);
  s = await typeQ('silverton');
  await page.keyboard.press('Enter'); await sleep(1500);
  const sv = await pos();
  const near = await page.evaluate(() => { const S = window.TCNM.dsFx && window.TCNM.dsFx.towns && window.TCNM.dsFx.towns.silvertonSpawn; return S; });
  ok(sv && near && Math.hypot(sv.x - near.x, sv.z - near.z) < 3, `Enter on "silverton" puts you in Silverton (${JSON.stringify(sv)})`);
  if (process.env.SHOT) {
    const png = await page.evaluate(async () => {
      window.__tcnmNoRender = false;
      for (let i = 0; i < 90; i++) { window.TCNM.step && window.TCNM.step(1 / 30); await new Promise((r) => setTimeout(r, 0)); }
      return window.TCNM.gfx.renderer ? window.TCNM.gfx.renderer.domElement.toDataURL('image/jpeg', 0.85) : document.querySelector('canvas').toDataURL('image/jpeg', 0.85);
    });
    (await import('node:fs')).writeFileSync(process.env.SHOT, Buffer.from(png.split(',')[1], 'base64'));
    await page.evaluate(() => { window.__tcnmNoRender = true; });
  }

  // the Four Seasons (your home) is always listed, visited or not; Enter takes you to its door
  await page.keyboard.press('KeyG'); await sleep(300);
  s = await typeQ('four seasons');
  await page.keyboard.press('Enter'); await sleep(1500);
  const fs = await pos();
  ok(fs && Math.hypot(fs.x - 1955, fs.z - 680) < 40, `Enter on "four seasons" puts you at the hotel (${JSON.stringify(fs)})`);
  if (process.env.SHOT2) {
    const png = await page.evaluate(async () => {
      window.__tcnmNoRender = false;
      for (let i = 0; i < 90; i++) { window.TCNM.step && window.TCNM.step(1 / 30); await new Promise((r) => setTimeout(r, 0)); }
      return document.querySelector('canvas').toDataURL('image/jpeg', 0.85);
    });
    (await import('node:fs')).writeFileSync(process.env.SHOT2, Buffer.from(png.split(',')[1], 'base64'));
    await page.evaluate(() => { window.__tcnmNoRender = true; });
  }

  // ↓ then Enter picks the second card
  await page.keyboard.press('KeyG'); await sleep(300);
  s = await typeQ('airport');
  const second = s.shown[1];
  await page.keyboard.press('ArrowDown'); await sleep(50);
  const hi = await page.evaluate(() => [...document.querySelectorAll('#tp-list .tp-item')].filter((c) => c.style.display !== 'none').findIndex((c) => c.style.borderColor));
  ok(hi === 1, `↓ moves the highlight to the second card (${second})`);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await sleep(100);

  // after the menu closes the game keys work again (G opens it once more)
  await page.keyboard.press('KeyG'); await sleep(300);
  ok((await state()).open, 'G works again after closing');
  await page.evaluate(() => document.getElementById('tp-close').click());

  ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
} catch (e) { console.error(e); failed++; }
finally { await browser.close(); server.kill(); }
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
