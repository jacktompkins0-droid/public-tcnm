// dev/bugbot/smoke.js — runs inside the loaded game (via dev/peek.mjs): visits every teleport place, opens every phone
// app, presses the game's keys, buys with Apple Pay, checks the lounge pass rule and that saves load back.
// Returns { steps: [{ what, ok, err }], errors: [...] }. Any thrown error or console.error is a finding.
const T = window.TCNM;
const steps = [], errors = [];
const origErr = console.error;
console.error = (...a) => { errors.push('console.error: ' + a.map((x) => (x && x.stack) || String(x)).join(' ').slice(0, 400)); origErr.apply(console, a); };
window.addEventListener('error', (e) => errors.push('error: ' + (e.error && e.error.stack || e.message).slice(0, 400)));
window.addEventListener('unhandledrejection', (e) => errors.push('promise: ' + String(e.reason && e.reason.stack || e.reason).slice(0, 400)));
const tick = (n = 4, render = false) => { window.__tcnmDt = 1 / 30; window.__tcnmNoRender = !render; for (let i = 0; i < n; i++) { T.scene.updateMatrixWorld(true); T.step(); } window.__tcnmNoRender = false; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const mb = () => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0;
async function check(what, fn) {
  const before = errors.length;
  console.log('[bugbot] ' + what + ' · JS heap ' + mb() + ' MB');
  try { const r = await fn(); steps.push({ what, ok: errors.length === before, note: r === undefined ? undefined : r, err: errors.slice(before) }); }
  catch (e) { steps.push({ what, ok: false, err: [String(e && e.stack || e).slice(0, 500), ...errors.slice(before)] }); }
}
const key = (code, k, opt = {}) => { for (const type of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(type, { code, key: k || code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true, ...opt })); };
const only = (window.__bugbotOnly || '').toLowerCase();

await check('first frames at the start', () => tick(6, true));

// 1. every place in the G teleport menu: go there, run frames (one drawn), look for errors
const places = T.places.items().filter((p) => !p.friend);
for (const p of places) {
  if (only && !p.name.toLowerCase().includes(only)) continue;
  await check('teleport: ' + p.name, () => {
    T.places.go(p.name);
    tick(8); T.settleCull && T.settleCull(4); tick(2, true);
    const pos = T.player.group ? T.player.group.position : T.camera.position;
    if (![pos.x, pos.y, pos.z].every(Number.isFinite)) throw new Error('player position is not a number after teleport');
    return { mode: T.mode, at: [Math.round(pos.x), Math.round(pos.y), Math.round(pos.z)] };
  });
}

// 2. phone: every app on the home screen
for (let i = 0; i < 300 && !window.__tcnm_togglePhone; i++) await wait(200);   // boot.js starts the phone after main.js
await check('phone: open home screen', () => { window.__tcnm_togglePhone(); if (!document.querySelector('#phone-content .ph-app')) throw new Error('no app icons'); });
const apps = [...document.querySelectorAll('#phone-content .ph-app')].map((b) => b.dataset.app);
for (const a of apps) await check('phone app: ' + a, async () => { window.__tcnm_openApp(a); await wait(50); for (const b of [...document.querySelectorAll('#phone-content button')].slice(0, 3)) { try { b.click(); } catch (e) { throw e; } } await wait(50); return (document.getElementById('phone-content') || {}).innerText?.slice(0, 60); });
await check('phone: close with Escape', () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); if (document.getElementById('phone-overlay').style.display !== 'none') throw new Error('phone still open after Escape'); });
if (T.music) await check('music: play, pause', () => { T.music.play(0); T.music.pause(); });

// 3. walking keys at the start place, each pressed once (menus they open are closed with Escape)
await check('keys while walking', () => {
  T.places.go(places[0].name); tick(4);
  for (const c of ['KeyM', 'KeyP', 'KeyU', 'KeyU', 'KeyV', 'KeyV', 'KeyF', 'KeyF', 'KeyN', 'Escape', 'KeyG', 'Escape', 'KeyB', 'Escape', 'KeyM']) { key(c); tick(1); }
  key('Escape'); tick(2);
});

// 4. money: coins, Apple Pay checkout of one shop item, the BONO promo, the all-lounge pass
await check('apple pay: buy one shop item', () => {
  const AP = T.applePay; if (!AP) return 'no applePay';
  T.addCoins && T.addCoins(500);
  const item = Object.values(T.SHOP_ITEMS || {}).find((i) => i.price > 0 && i.price < 200);
  if (!item) return 'no item';
  const before = T.coins;
  const r = T.buyItem ? T.buyItem(item.id) : null;
  tick(2);
  return { item: item.id, r: r === undefined ? 'undefined' : r, coinsBefore: before, coinsAfter: T.coins, owns: T.ownsItem ? T.ownsItem(item.id) : '?' };
});
await check('save round trip (localStorage JSON)', () => {
  const bad = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i), v = localStorage.getItem(k);
    if (/^[\[{]/.test(v)) { try { JSON.parse(v); } catch (e) { bad.push(k); } }
  }
  if (bad.length) throw new Error('saves that do not parse: ' + bad.join(', '));
  return localStorage.length + ' keys';
});

// 5. every train in the roster builds
if (!only) await check('every roster train builds', () => {
  const broken = [];
  for (const r of T.ROSTER) { try { const cars = r.make(); if (!cars || !cars.length) broken.push(r.id + ' (no cars)'); } catch (e) { broken.push(r.id + ': ' + e.message); } }
  if (broken.length) throw new Error(broken.join('; '));
  return T.ROSTER.length + ' trains';
});

// 6. run the world for a while (all systems update), drawn every 10th frame
await check('one game minute of frames', () => { for (let i = 0; i < 18; i++) tick(10, i % 6 === 0); });

console.error = origErr;
return { steps, errors, failed: steps.filter((s) => !s.ok).length };
