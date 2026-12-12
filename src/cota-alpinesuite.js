// cota-alpinesuite.js — the ALPINE HOSPITALITY SUITE at TX Speedway, the Blue Pink Racing app, and the Blue Pink Racing Peaks livery weekends.
//
// The owner asked for it on 11 Dec 2026: "At Cota I would like to add an Blue Pink Racing hospitality suite. In order to get into the
// Blue Pink Racing suite you can pay 300 coins to get a suite pass. You also have to download the Blue Pink Racing app on your phone. In the
// Blue Pink Racing Hospitality suite there is a display car, a store with exclusive water bottles and jackets, a special look at an
// Blue Pink Racing one in 10 races livery (like racing bulls), and a good view of turn 19-20. The Blue Pink Racing app also has an exclusive 10
// percent off all merch ordered in app. There should also be an Blue Pink Racing warehouse near Aspen." (The warehouse is
// supplyworks.js ALPINE_HUB; every Blue Pink Racing thing goes through it, supplychain.js HUBS.alpine.)
//
// Where: outside the circuit on the run from Turn 19 to Turn 20 (cotalayout.js ALPINE_SUITE, lap s 8710, the glass front
// 48 m out from the lap; the outer fence is ~37 m out). The frame: x runs in from the glass front (x 0, facing the track) to
// the back wall (x 22), z along the track (+z toward Turn 19, -z toward Turn 20). Taken: lap s 8680..8740, lat -42..-86.
//
//   the front:  floor-to-ceiling glass facing Turns 19 and 20; sofas and the view bar along it, the race on a big TV
//   left:       the DISPLAY CAR: the Blue Pink Racing A526, Pierre Driver Three's number 10, on a plinth behind a rope
//   right:      the ALPINE PEAKS car on a turntable: the game's own special livery, which the Alpines race in one race
//               weekend in ten (alpinePeaksWeekend; cota.js swaps the race cars, like the Junior Bull' gold Blue Card cars);
//               a board says when it races next
//   back left:  the ALPINE SUITE STORE: exclusive water bottles and jackets (only sold here), a jacket on a mannequin
//   back:       the glass doors and the host's pass reader outside them, on the forecourt where you arrive
//   right side: the stairs up to the ROOF DECK: bleachers along the front edge, tables, the best view of 19 and 20
//   entry:      BONO or the All-Lounge Pass (loungepass.js: every lounge, nothing else asked); otherwise BOTH the Blue Pink Racing app
//               (free, from the 📲 App Store, appstore.js) AND the suite pass, 300 coins (Phone Pay), bought at the door or
//               in the app. The pass is kept for good (PASS_ONE_WEEKEND = false; true makes it one race weekend).
//   the app:    🏔️ Blue Pink Racing: the suite (pass, the Peaks weekends, go there) and the shop: Blue Pink Racing merch at 10% off, delivered
//               like the Rosso Racing app's (fourseasons.js order: the Four Seasons Mail Room or a mansion), through the warehouse.
import * as THREE from 'three';
import { lapPoint, ALPINE_SUITE } from './cotalayout.js';
import { addBlocker } from './world.js';
import { sign } from './terminal.js';
import { extendShop, buildStore } from './shop.js';
import { siteXY, person, SKIN, FLOOR, chair } from './cotafans.js';
import { makeRig, dressRig } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { registerLayerPrint } from './teamwear.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { registerPhoneApp } from './phone.js';
import { addStoreApp } from './appstore.js';
import { mulberry32 } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg);
const BLUE = 0x0090ff, PINK = 0xff87bc, NAVY = 0x0b1f45, SNOW = 0xf6f8fc, BLK = 0x17181b, STEEL = 0x8a8f96;

export const PASS_PRICE = 300, APP_OFF = 0.1;
export const APP_KEY = 'tcnm_alpine_app', PASS_KEY = 'tcnm_alpine_suite_pass';
export const PASS_ONE_WEEKEND = false;
// the Blue Pink Racing Peaks weekends: one race weekend in ten, five weekends after the Junior Bull' gold Blue Card ones (?alpinepeaks forces it)
export const alpinePeaksWeekend = (n) => (typeof location !== 'undefined' && /[?&]alpinepeaks/.test(location.search)) || (n > 0 && n % 10 === 5);
export const weekendsToPeaks = (n) => (((5 - n) % 10) + 10) % 10;

// ---------------------------------------------------------------- the jackets' prints
const peaksBand = (g, x0, y0, w, h, cols) => {                     // a row of little mountains, white with a pink edge
  const n = 6, step = w / n;
  g.fillStyle = cols[0]; g.beginPath(); g.moveTo(x0, y0 + h); for (let k = 0; k <= n * 2; k++) g.lineTo(x0 + k * step / 2, y0 + (k % 2 ? 0 : h * 0.7)); g.lineTo(x0 + w, y0 + h); g.closePath(); g.fill();
  g.fillStyle = cols[1]; g.beginPath(); g.moveTo(x0, y0 + h); for (let k = 0; k <= n * 2; k++) g.lineTo(x0 + k * step / 2, y0 + (k % 2 ? h * 0.22 : h * 0.8)); g.lineTo(x0 + w, y0 + h); g.closePath(); g.fill();
};
registerLayerPrint('alpine_suite', {
  front(g, W, H) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.font = 'italic 900 58px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', W * 0.72, H * 0.36);
    g.fillStyle = '#ff87bc'; g.fillRect(W * 0.52, H * 0.5, W * 0.4, 7);
    g.fillStyle = '#ffffff'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillText('HOSPITALITY · TX Speedway', W * 0.72, H * 0.62);
    peaksBand(g, W * 0.12, H * 0.24, W * 0.26, H * 0.3, ['#ff87bc', '#ffffff']);
  },
  back(g, W, H) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
    g.font = 'italic 900 112px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', W / 2, H * 0.38);
    peaksBand(g, W * 0.16, H * 0.58, W * 0.68, H * 0.16, ['#ff87bc', '#ffffff']);
    g.fillStyle = '#ff87bc'; g.font = 'bold 28px "Segoe UI", Verdana, sans-serif'; g.fillText('TURNS 19 · 20 · AUSTIN', W / 2, H * 0.86);
  },
});
registerLayerPrint('alpine_peaks', {
  front(g, W, H) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0b1f45';
    g.font = 'italic 900 56px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', W * 0.72, H * 0.34);
    g.fillStyle = '#0090ff'; g.font = 'italic 800 34px "Segoe UI", Verdana, sans-serif'; g.fillText('PEAKS', W * 0.72, H * 0.56);
    peaksBand(g, W * 0.1, H * 0.22, W * 0.3, H * 0.34, ['#ff87bc', '#0090ff']);
  },
  back(g, W, H) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0b1f45';
    g.font = 'italic 900 104px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', W / 2, H * 0.34);
    peaksBand(g, W * 0.1, H * 0.52, W * 0.8, H * 0.22, ['#ff87bc', '#0090ff']);
    g.fillStyle = '#0b1f45'; g.font = 'bold 28px "Segoe UI", Verdana, sans-serif'; g.fillText('PEAKS EDITION · ONE RACE IN TEN', W / 2, H * 0.88);
  },
});

// ---------------------------------------------------------------- what is sold
const jacket = (id, name, price, body, panel, trim, print, sub) => ({
  id, name, emoji: '🧥', price, look: 'teamjacket', c: body, a: panel, o: { team: 'Blue Pink Racing', print }, team: 'Blue Pink Racing', print,
  layer: { kind: 'jacket', body, panel, trim }, sub, exclusive: true, alpine: true,
});
const bottle = (id, name, price, c, a, sub) => ({ id, name, emoji: '🧴', price, look: 'bottle', c, a, sub, exclusive: true, alpine: true, notFood: true });
// (exclusive: sold only in the suite's store; notFood: an empty bottle to drink from, made at the toy works, not the kitchens)
export const SUITE_SHOP = {
  id: 'alpine_suite', name: 'ALPINE SUITE STORE', col: BLUE, fg: '#ffffff', clerk: NAVY,
  blurb: 'Only in the Blue Pink Racing Hospitality Suite at TX Speedway: the suite water bottles and jackets.',
  items: [
    bottle('alpine_suite_bottle_blue', 'Blue Pink Racing Suite Water Bottle · Blue', 18, BLUE, PINK, 'Blue Pink Racing Hospitality Suite exclusive · steel, keeps water cold all day'),
    bottle('alpine_suite_bottle_pink', 'Blue Pink Racing Suite Water Bottle · Pink', 18, PINK, NAVY, 'Blue Pink Racing Hospitality Suite exclusive · the team\'s pink'),
    bottle('alpine_suite_bottle_peaks', 'Blue Pink Racing Peaks Water Bottle · Snow White', 24, SNOW, BLUE, 'Blue Pink Racing Hospitality Suite exclusive · the Peaks livery\'s mountains round it'),
    jacket('alpine_suite_jacket', 'Blue Pink Racing Suite Jacket · Blue & Pink', 95, NAVY, BLUE, PINK, 'alpine_suite', 'Blue Pink Racing Hospitality Suite exclusive · navy, blue shoulders, pink piping · wear it over any shirt'),
    jacket('alpine_peaks_jacket', 'Blue Pink Racing Peaks Jacket · Snow White', 110, SNOW, BLUE, PINK, 'alpine_peaks', 'Blue Pink Racing Hospitality Suite exclusive · in the Blue Pink Racing Peaks livery · wear it over any shirt'),
    jacket('alpine_suite_jacket_pink', 'Blue Pink Racing Suite Jacket · Pink', 95, PINK, NAVY, SNOW, 'alpine_suite', 'Blue Pink Racing Hospitality Suite exclusive · pink with navy shoulders · wear it over any shirt'),
  ],
};
// the Blue Pink Racing app's own shop (everything here is 10% off when ordered in the app)
const f1 = (id, name, price, o, sub) => ({ id, name, emoji: '🏎️', price, look: 'f1', c: BLUE, a: PINK, o: { size: 0.8, style: 0, ...o }, sub: `Blue Pink Racing app · ${sub}`, alpine: true });
export const APP_SHOP = {
  id: 'alpine_online', name: 'ALPINE STORE (APP)', col: BLUE, fg: '#ffffff', clerk: NAVY,
  blurb: 'The Blue Pink Racing app\'s shop: team merch delivered to you, 10% off.',
  items: [
    f1('alpine_app_a526_gas', 'A526 Pierre Driver Three #10 · 1:18', 90, { number: 10, helmet: 0x1f55c8 }, '2026 · Pierre Driver Three'),
    f1('alpine_app_a526_col', 'A526 Franco Colapinto #43 · 1:18', 90, { number: 43, helmet: 0x8fc6f5 }, '2026 · Franco Colapinto'),
    f1('alpine_app_a526_peaks', 'A526 Blue Pink Racing Peaks #10 · 1:18', 110, { model: 'alpinepeaks', number: 10, helmet: 0x1f55c8 }, 'the special livery, one race in ten'),
    { id: 'alpine_app_cap', name: 'Blue Pink Racing Team Cap', emoji: '🧢', price: 25, look: 'cap', c: NAVY, a: BLUE, sub: 'Blue Pink Racing app · navy, blue peak', alpine: true },
    { id: 'alpine_app_tee', name: 'Blue Pink Racing Team Tee', emoji: '👕', price: 30, look: 'shirt', c: BLUE, a: PINK, sub: 'Blue Pink Racing app · blue with a pink band', alpine: true },
    { id: 'alpine_app_helmet_gas', 'name': 'Mini Pierre Driver Three Helmet', emoji: '⛑️', price: 30, look: 'drhelmet', c: 0x1f55c8, a: PINK, o: { k: 0.8, stripes: [PINK, SNOW, PINK], band: PINK }, sub: 'Blue Pink Racing app · half size · Pierre Driver Three', alpine: true },
    { id: 'alpine_app_flag', name: 'Blue Pink Racing Fan Flag', emoji: '🏁', price: 12, look: 'flag', c: BLUE, a: PINK, sub: 'Blue Pink Racing app · wave it at Turn 19', alpine: true },
  ],
};
extendShop({ stores: [SUITE_SHOP, APP_SHOP] });

const DOOR_MAT = new THREE.MeshPhysicalMaterial({ color: 0xcfe4ee, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const TV_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const BOARD_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

// env: { weekend() -> cotaweekend.js state or null, labels, and from main.js: charge(merchant, n, onPaid, label) (Phone Pay),
//        owns(id), give(id), toast(m, t), openApp(id), goTo(name), order(id, { merchant, price }) (fourseasons.js), homes }
export function buildAlpineSuite(root, env = {}) {
  const group = new THREE.Group(); root.add(group);
  const amen = [];
  const L = ALPINE_SUITE, o = lapPoint(L.s, L.lat);
  const ry = Math.atan2(o.nz, -o.nx), gy = L.y;                    // x runs away from the track (-n), z along it (toward Turn 19)
  const S = siteXY(group, o.x, gy, o.z, ry);
  const D = L.D, W = L.W, H = 4.6, RT = FLOOR + H + 0.4;              // the roof deck is the top of the roof slab
  const P = (geo, color, x, y, z, op = {}) => S.parts.push({ geo, color, x, y, z, ...op });
  const amenAt = (x, z, r, kind, label, use, y = FLOOR) => { const [wx, wz] = S.W(x, z); const a = { x: wx, z: wz, y: gy + y, r, kind, use }; if (typeof label === 'function') Object.defineProperty(a, 'label', { get: label }); else a.label = label; amen.push(a); return a; };
  const toLocal = (wx, wz) => { const dx = wx - o.x, dz = wz - o.z, c = Math.cos(ry), s = Math.sin(ry); return [dx * c - dz * s, dx * s + dz * c]; };
  const sitSpot = (x, y, z, face, words, eyeUp = 1.1) => {
    const mount = new THREE.Group(); mount.position.set(x, y, z); mount.rotation.y = face; S.detail.add(mount);
    const [bx, bz] = S.W(x + Math.sin(face) * 0.9, z + Math.cos(face) * 0.9);
    const ride = { name: 'the Blue Pink Racing suite', emoji: '🛋️', board: { x: bx, z: bz, y: gy + y + 0.02 }, mounts: [mount], seat: { x: 0, y: 0, z: 0 }, eye: new THREE.Vector3(0, eyeUp, 0.05), quiet: true };
    amenAt(x + Math.sin(face) * 0.7, z + Math.cos(face) * 0.7, 1.0, 'alpinesit', `🛋️ Press E — ${words}`, (c) => { if (c.boardRide) { c.boardRide(ride); c.toast('🛋️ Ahh. Press E to get up.', 3000); } }, y);
    return ride;
  };

  // ================================================================ the shell
  const WALL = 0xeef0f3, BASE = 0x2b3140, FLOORC = 0x2a2f3a;
  S.floor.push({ geo: B(D, FLOOR, W), color: FLOORC, x: D / 2, y: FLOOR / 2, z: 0 });
  S.walk(D / 2, 0, D / 2, W / 2, FLOOR);
  S.room(D / 2, 0, D / 2 - 0.3, W / 2 - 0.3, FLOOR + H);
  // the forecourt behind (where you arrive), paved, and a strip of paving along the glass front
  S.floor.push({ geo: B(14, 0.18, W + 6), color: 0xc9c4b8, x: D + 7, y: 0.09, z: 0 });
  for (let z = -W / 2 - 2; z <= W / 2 + 2; z += 4) P(B(14, 0.012, 0.08), 0xa9a49a, D + 7, 0.185, z);
  S.walk(D + 7, 0, 7, W / 2 + 3, 0.18);
  S.floor.push({ geo: B(4, 0.14, W + 6), color: 0xc9c4b8, x: -2, y: 0.07, z: 0 });
  const solid = (x, z, w, d) => { P(B(w, H, d), WALL, x, FLOOR + H / 2, z); S.block(x, z, w / 2, d / 2, FLOOR + H); };
  const glassRun = (axis, fixed, a0, a1) => {                         // a glass wall with slim mullions every ~3.3 m
    const len = a1 - a0, n = Math.max(1, Math.round(len / 3.3)), mid = (a0 + a1) / 2;
    if (axis === 'z') { S.glass.push({ geo: B(0.06, H - 0.2, len), color: 0xffffff, x: fixed, y: FLOOR + (H - 0.2) / 2, z: mid }); S.block(fixed, mid, 0.12, len / 2, FLOOR + H); for (let k = 0; k <= n; k++) P(B(0.14, H, 0.14), BASE, fixed, FLOOR + H / 2, a0 + len * k / n); }
    else { S.glass.push({ geo: B(len, H - 0.2, 0.06), color: 0xffffff, x: mid, y: FLOOR + (H - 0.2) / 2, z: fixed }); S.block(mid, fixed, len / 2, 0.12, FLOOR + H); for (let k = 0; k <= n; k++) P(B(0.14, H, 0.14), BASE, a0 + len * k / n, FLOOR + H / 2, fixed); }
  };
  glassRun('z', 0, -W / 2, W / 2);                                    // the whole front is glass: the view of Turns 19 and 20
  P(B(0.3, 0.3, W + 0.3), BASE, 0, 0.15, 0);                          // its sill
  glassRun('x', -W / 2, 0, 6); solid(14, -W / 2, 16, 0.3);            // the left side: glass at the front corner, then wall
  glassRun('x', W / 2, 0, 5); solid(13.5, W / 2, 17, 0.3);            // the right side the same
  solid(D, -11.1, 0.3, 17.8); solid(D, 11.1, 0.3, 17.8);              // the back wall either side of its doors (z -2.2..2.2)
  P(B(0.3, H - 3.2, 4.4), WALL, D, FLOOR + 3.2 + (H - 3.2) / 2, 0);    // over the doors
  P(B(D + 0.6, 0.4, W + 0.6), 0xb9bcc2, D / 2, FLOOR + H + 0.2, 0);    // the roof slab
  for (const [x, z, w, d] of [[D / 2, -W / 2, D + 0.7, 0.32], [D / 2, W / 2, D + 0.7, 0.32], [0, 0, 0.32, W + 0.7], [D, 0, 0.32, W + 0.7]]) {
    P(B(w, 0.34, d), BLUE, x, FLOOR + H + 0.05, z); P(B(w + 0.01, 0.1, d + 0.01), PINK, x, FLOOR + H - 0.17, z);   // the blue band, a pink line under it
  }
  for (const [x, z, w, d] of [[D / 2, -W / 2, D, 0.34], [D / 2, W / 2, D, 0.34], [D, 0, 0.34, W]]) P(B(w, 0.3, d), BASE, x, 0.15, z);
  // the canopy over the doors at the back, the name on it and the name along the top of the glass front
  P(B(5.0, 0.3, 14), NAVY, D + 2.3, FLOOR + 4.3, 0); P(B(0.3, 0.55, 14.2), BLUE, D + 4.8, FLOOR + 4.3, 0);
  for (const z of [-6.6, 6.6]) { P(CY(0.12, 0.12, 4.3, 16), BASE, D + 4.4, FLOOR + 2.15, z); S.block(D + 4.4, z, 0.15, 0.15, FLOOR + 4.3); }
  sign(S.group, 'ALPINE HOSPITALITY SUITE', '#0b1f45', '#ffffff', 13.6, 0.52, D + 4.97, FLOOR + 4.3, 0, Math.PI / 2, { lit: true, px: 2048 });
  sign(S.group, 'ALPINE', '#0090ff', '#ffffff', 9, 1.0, -0.2, FLOOR + H - 0.6, -9, -Math.PI / 2, { lit: true, px: 2048, sub: 'HOSPITALITY SUITE · TURNS 19 & 20' });
  sign(S.group, 'ALPINE', '#0090ff', '#ffffff', 9, 1.0, -0.2, FLOOR + H - 0.6, 9, -Math.PI / 2, { lit: true, px: 2048, sub: 'HOSPITALITY SUITE · TURNS 19 & 20' });
  // inside: the ceiling and its lights, the walls evenly lit
  S.ceil.push({ geo: B(D - 0.4, 0.04, W - 0.4), color: 0xffffff, x: D / 2, y: FLOOR + H - 0.03, z: 0 });
  for (let x = 2.5; x < D - 1; x += 3.5) S.lights.push({ geo: B(0.2, 0.05, W - 3), color: 0xfff6e0, x, y: FLOOR + H - 0.07, z: 0 });
  for (const sd of [-1, 1]) S.ceil.push({ geo: B(D - 6.6, H - 0.3, 0.03), color: 0xffffff, x: (D + 6) / 2, y: FLOOR + H / 2, z: sd * (W / 2 - 0.2) });
  for (const sd of [-1, 1]) P(B(D - 6.6, 0.5, 0.04), BLUE, (D + 6) / 2, FLOOR + H - 0.6, sd * (W / 2 - 0.22));   // a blue band round the walls
  P(B(0.04, 0.5, W - 0.6), BLUE, D - 0.2, FLOOR + H - 0.6, 0);
  // a navy carpet down the middle from the doors, the Blue Pink Racing blue rug in front of the glass
  P(B(14, 0.015, 3), NAVY, D - 7, FLOOR + 0.008, 0); P(B(5.5, 0.016, W - 2), 0x1f3a6e, 3.2, FLOOR + 0.008, 0);

  // ================================================================ the doors: sliding glass at the back (z -2..2)
  const leaves = [];
  for (const sd of [-1, 1]) { const m = new THREE.Mesh(B(0.05, 3.0, 1.95), DOOR_MAT); m.position.set(D, FLOOR + 1.5, sd); m.renderOrder = 2; S.group.add(m); leaves.push({ m, sd }); }
  P(B(0.2, 0.25, 4.3), BASE, D, FLOOR + 3.1, 0);
  const gate = (() => { const [wx, wz] = S.W(D, 0); return addBlocker(wx, wz, ry, 0.15, 2.0, gy + FLOOR + H); })(), GATE_TOP = gate.topY;
  let openT = 0, slide = 0;
  const openDoor = (secs = 6) => { openT = secs; gate.topY = -Infinity; };

  // ---- who may go in: BONO or the All-Lounge Pass, or the Blue Pink Racing app AND the suite pass
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* this visit only */ } return null; };
  const owns = (id) => !!(env.owns && env.owns(id));
  const weekendNow = () => { const w = env.weekend && env.weekend(); return w && Number.isFinite(w.weekendNo) ? w.weekendNo : null; };
  const appInstalled = () => ls(APP_KEY) === '1';
  const passValid = () => { const v = ls(PASS_KEY); if (v == null) return false; if (!PASS_ONE_WEEKEND) return true; const now = weekendNow(); return now == null || +v >= now; };
  function access() { const l = allLoungeAccess(owns); if (l) return l; return appInstalled() && passValid() ? 'pass' : null; }
  const passWords = () => (PASS_ONE_WEEKEND ? `the Blue Pink Racing suite for ${weekendNow() != null ? 'Race Weekend ' + weekendNow() : 'this race weekend'}` : 'the Blue Pink Racing Hospitality Suite, for good');
  function buyPass(after) {
    if (passValid()) { if (after) after(); return true; }
    const done = () => { ls(PASS_KEY, String(weekendNow() ?? 0)); say(`🏔️ Suite pass bought: ${passWords()}. Bienvenue!`, 6000); if (after) after(); };
    if (env.charge) env.charge('Blue Pink Racing Hospitality Suite', PASS_PRICE, done, '🏔️ Blue Pink Racing suite pass'); else done();
    return true;
  }
  function installApp(quiet) {
    if (!appInstalled()) { ls(APP_KEY, '1'); if (!quiet) say('📲 The Blue Pink Racing app is on your phone: the suite pass, the Blue Pink Racing Peaks weekends, and the shop with 10% off everything.', 6500); }
    registerAlpineApp();
  }
  const say = (m, t) => { if (env.toast) env.toast(m, t); };
  const checkIn = (c) => {
    const why = access();
    if (why) {
      openDoor();
      const how = why === 'pass' ? 'your Blue Pink Racing app and suite pass' : accessWords(why);
      c.toast(`🏔️ "Bienvenue! ${how[0].toUpperCase() + how.slice(1)} ${why === 'pass' ? 'get' : 'gets'} you in. Up the stairs for the best view of Turns 19 and 20." The doors slide open.`, 6500);
      return;
    }
    if (!appInstalled()) {
      c.toast('🏔️ "Welcome to the Blue Pink Racing Hospitality Suite! To come in you need two things: the Blue Pink Racing app on your phone (free, from the 📲 App Store) and a suite pass, 300 coins. Get the app first!"', 9000);
      if (env.openApp) env.openApp('appstore');
      return;
    }
    buyPass(() => { openDoor(); c.toast('🏔️ "Your app, and your suite pass. Bienvenue!" The doors slide open.', 5000); });
  };
  amenAt(D + 1.6, 0, 2.0, 'alpinedoor', () => (access() ? '🏔️ Press E — check in at the Blue Pink Racing Hospitality Suite' : appInstalled() ? `🏔️ Press E — buy a suite pass, ${PASS_PRICE} coins` : '🏔️ Press E — check in at the Blue Pink Racing Hospitality Suite'), checkIn, 0.18);
  amenAt(D - 1.5, 0, 1.3, 'alpinedoor', '🚪 Press E — open the doors', (c) => { openDoor(4); c.toast('🚪 À bientôt! The doors slide open.', 2500); });
  // the pass reader and the host outside, the sign on two posts that says how to get in
  P(B(0.6, 1.05, 0.9), NAVY, D + 2.4, 0.18 + 0.525, -3.4); P(B(0.66, 0.05, 0.96), BLUE, D + 2.4, 0.18 + 1.07, -3.4); S.block(D + 2.4, -3.4, 0.35, 0.5, 1.3);
  S.lights.push({ geo: B(0.02, 0.18, 0.26), color: 0x9fe6ff, x: D + 2.72, y: 1.2, z: -3.4 });
  { const r = person(S, { shirt: NAVY, pants: BLK, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x111111, shortSleeve: false, hatStyle: 'cap', hatColor: BLUE }, D + 1.7, -3.6, Math.PI / 2, 0.64); r.root.parent.position.y = 0.18; }
  for (const sd of [-1, 1]) P(B(0.12, 2.6, 0.12), BASE, D + 8, 1.3, 6 + sd * 2.3);
  P(B(0.08, 1.0, 4.9), NAVY, D + 8, 2.3, 6); sign(S.group, 'ALPINE APP + SUITE PASS', '#0090ff', '#ffffff', 4.8, 0.46, D + 8.05, 2.5, 6, Math.PI / 2, { lit: true, sub: `GET THE APP · PASS ${PASS_PRICE} COINS · BONO · ALL-LOUNGE PASS` });
  S.block(D + 8, 6, 0.1, 2.5, 2.6);

  // ================================================================ the front: the view, the sofas, the bar, the TV
  {
    for (const z of [-15.5, -8.5, 8.5]) {                                       // sofas facing the glass
      P(B(0.9, 0.45, 3.0), NAVY, 3.6, FLOOR + 0.225, z); P(B(0.25, 0.55, 3.0), NAVY, 4.0, FLOOR + 0.7, z); P(B(0.92, 0.12, 3.0), BLUE, 3.6, FLOOR + 0.5, z);
      for (const e of [-1, 1]) P(B(0.9, 0.62, 0.2), NAVY, 3.6, FLOOR + 0.31, z + e * 1.6);
      P(B(0.6, 0.38, 1.4), 0xd8d4cc, 2.2, FLOOR + 0.19, z); S.block(3.7, z, 0.5, 1.7, FLOOR + 1.0); S.block(2.2, z, 0.3, 0.7, FLOOR + 0.45);
    }
    sitSpot(3.4, FLOOR + 0.5, -8.5, -Math.PI / 2, 'sit on the sofa and watch Turns 19 and 20', 1.05);
    // the view bar: a long high counter right against the glass, stools, a barman behind the back counter
    P(B(0.6, 1.05, 10), SNOW, 1.0, FLOOR + 0.525, 0); P(B(0.66, 0.05, 10.06), BLUE, 1.0, FLOOR + 1.08, 0); S.block(1.0, 0, 0.32, 5.0, FLOOR + 1.1);
    for (let z = -4.2; z <= 4.21; z += 1.4) { P(CY(0.2, 0.2, 0.06, 18), NAVY, 1.75, FLOOR + 0.78, z); P(CY(0.03, 0.03, 0.76, 8), STEEL, 1.75, FLOOR + 0.38, z); }
    for (let k = 0; k < 6; k++) P(CY(0.035, 0.035, 0.2, 10), [0x9fd3ff, PINK, 0x9fd3ff][k % 3], 1.0, FLOOR + 1.2, -3.6 + k * 1.45);   // glasses of water and pink lemonade
    sign(S.group, 'THE VIEW BAR', '#0b1f45', '#ffffff', 3.0, 0.42, 1.0, FLOOR + 3.6, 0, -Math.PI / 2, { lit: true, sub: 'TURN 20 ⟵   ⟶ TURN 19' });
    P(B(0.04, 1.2, 0.04), STEEL, 1.0, FLOOR + 4.15, -1.4); P(B(0.04, 1.2, 0.04), STEEL, 1.0, FLOOR + 4.15, 1.4);
    let views = 0;
    amenAt(2.2, 0, 2.2, 'alpineview', '👀 Press E — look out at Turns 19 and 20', (c) => {
      const L2 = [
        '👀 To your right the cars turn left into Turn 19 and run straight at you. To your left they brake for Turn 20, the last corner, and power onto the main straight. The best seat at TX Speedway!',
        '👀 Watch the exit of Turn 20: a good one means a fast run down the main straight to Turn 1. The Alpines are blue and pink, number 10 and 43.',
        '🥤 The barman slides you a pink lemonade. "On the house, for our suite guests."',
      ];
      c.toast(L2[views % L2.length], 8000); views++;
    });
    // the TV on the left wall by the glass: the race live when one is on (racefeed.js), otherwise the Blue Pink Racing screen
    const tvC = document.createElement('canvas'); tvC.width = 512; tvC.height = 288; const tvTex = new THREE.CanvasTexture(tvC); tvTex.colorSpace = THREE.SRGBColorSpace;
    { const g = tvC.getContext('2d'); g.fillStyle = '#0b1f45'; g.fillRect(0, 0, 512, 288); peaksBand(g, 0, 200, 512, 88, ['#ff87bc', '#f6f8fc']);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = 'italic 900 70px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', 256, 110);
      g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillStyle = '#ff87bc'; g.fillText('THE RACE IS SHOWN HERE LIVE', 256, 160); tvTex.needsUpdate = true; }
    TV_MAT.map = tvTex;
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), TV_MAT); tv.position.set(9.5, FLOOR + 2.6, -W / 2 + 0.22); S.group.add(tv);
    P(B(3.4, 2.0, 0.08), BLK, 9.5, FLOOR + 2.6, -W / 2 + 0.17);
    var tvState = { tex: tvTex };   // (read by update below)
  }

  // ================================================================ the DISPLAY CAR: the A526, number 10 (left)
  {
    const CX = 11.5, CZ = -12;
    P(B(2.9, 0.25, 6.6), NAVY, CX, FLOOR + 0.125, CZ); P(B(2.96, 0.04, 6.66), BLUE, CX, FLOOR + 0.27, CZ);
    const car = buildF1Car({ base: BLUE, accent: PINK, style: 1, number: 10, helmet: 0x1f55c8, team: 'Blue Pink Racing', wheels: 'fixed' });
    car.position.set(CX, FLOOR + 0.29, CZ); car.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.detail.add(car);
    S.block(CX, CZ, 1.45, 3.3, FLOOR + 1.3);
    for (const z of [CZ - 3.6, CZ - 1.2, CZ + 1.2, CZ + 3.6]) { P(CY(0.04, 0.04, 0.95, 12), 0xc9cdd3, CX - 2.2, FLOOR + 0.48, z); P(CY(0.16, 0.18, 0.04, 16), 0xc9cdd3, CX - 2.2, FLOOR + 0.02, z); }
    for (const [z0, z1] of [[CZ - 3.6, CZ - 1.2], [CZ + 1.2, CZ + 3.6]]) { P(B(0.05, 0.05, z1 - z0), PINK, CX - 2.2, FLOOR + 0.85, (z0 + z1) / 2); S.block(CX - 2.2, (z0 + z1) / 2, 0.1, (z1 - z0) / 2, FLOOR + 0.95); }
    sign(S.group, 'ALPINE A526 · 2026', '#0b1f45', '#ffffff', 5, 0.8, CX, FLOOR + 3.1, -W / 2 + 0.24, 0, { lit: true, px: 2048, sub: 'PIERRE GASLY · NUMBER 10 · THE CAR THAT RACES AT TX Speedway' });
    const LINES = [
      '🏎️ The Blue Pink Racing A526, this year\'s car. Pierre Driver Three drives number 10, Franco Colapinto number 43. Blue in front, pink behind.',
      '🏎️ The 2026 cars are shorter and narrower than last year\'s, with a simpler front wing. Look at the halo over the cockpit: it protects the driver\'s head.',
      '🔧 An Blue Pink Racing engineer: "Turn 19 and 20 are all about the exit. We set the car up so the rear tyres grip when Pierre gets back on the power."',
    ];
    let k = 0;
    amenAt(CX - 2.9, CZ, 1.6, 'alpinecar', '🏎️ Press E — the Blue Pink Racing A526', (c) => { c.toast(LINES[k % LINES.length], 8000); k++; });
    person(S, { shirt: NAVY, pants: BLK, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x111111, shortSleeve: false }, CX + 2.0, CZ - 4.3, -Math.PI * 0.75, 0.64);   // the engineer
  }

  // ================================================================ the ALPINE PEAKS car on its turntable (right)
  const turn = new THREE.Group(); let board = null;
  {
    const TX = 11.5, TZ = 7.5;
    P(CY(3.9, 4.0, 0.22, 48), NAVY, TX, FLOOR + 0.11, TZ); S.block(TX, TZ, 3.4, 3.4, FLOOR + 1.3);
    turn.position.set(TX, FLOOR + 0.22, TZ); S.detail.add(turn);
    const disc = new THREE.Mesh(CY(3.7, 3.7, 0.06, 48), new THREE.MeshStandardMaterial({ color: SNOW, roughness: 0.4, metalness: 0.2 })); disc.position.y = 0.03; turn.add(disc);
    const car = buildF1Car({ model: 'alpinepeaks', number: 10, code: 'GAS', helmet: 0x1f55c8, wheels: 'fixed' }); car.position.y = 0.06; car.traverse((m) => { if (m.isMesh) m.castShadow = true; }); turn.add(car);
    for (let a = 0; a < 8; a++) { const t = a / 8 * Math.PI * 2; S.lights.push({ geo: B(0.18, 0.03, 0.18), color: a % 2 ? PINK : 0x9fe6ff, x: TX + Math.cos(t) * 4.05, y: FLOOR + 0.23, z: TZ + Math.sin(t) * 4.05 }); }
    S.lights.push({ geo: CY(0.5, 0.5, 0.04, 24), color: 0xfff6e0, x: TX, y: FLOOR + H - 0.09, z: TZ });
    // the board: the livery, and when it races next (redrawn when the weekend changes)
    const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.03), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(16.4, FLOOR + 2.2, TZ); m.rotation.y = -Math.PI / 2; S.group.add(m);
    P(B(0.12, 2.2, 3.8), NAVY, 16.5, FLOOR + 2.2, TZ); for (const sd of [-1, 1]) P(B(0.1, 1.1, 0.1), STEEL, 16.5, FLOOR + 0.55, TZ + sd * 1.6); S.block(16.5, TZ, 0.1, 1.9, FLOOR + 3.3);
    board = { c, tex, last: null };
    let k = 0;
    amenAt(TX - 4.6, TZ, 1.8, 'alpinepeaks', '🏔️ Press E — the Blue Pink Racing Peaks livery', (cc) => {
      const n = weekendNow(), now = n != null && alpinePeaksWeekend(n), w = n != null ? weekendsToPeaks(n) : null;
      const when = now ? 'The Alpines are racing in it THIS weekend! Look for the white cars with blue mountains.' : w != null ? `It races next on Race Weekend ${n + w}, ${w === 1 ? 'next weekend' : `${w} race weekends from now`}.` : 'It races one race weekend in ten.';
      const LINES = [
        `🏔️ The Blue Pink Racing Peaks livery: snow white on top, the team's blue rising from below in a line of mountain peaks edged in pink. The Alpines race in it one race weekend in ten. ${when}`,
        `🏔️ Why mountains? Blue Pink Racing is named after the Alps, the mountains where the first Blue Pink Racing cars won rallies. ${when}`,
        `🧴 The Peaks water bottle and the Peaks jacket are in the Blue Pink Racing Suite Store, at the back. Only here! ${when}`,
      ];
      cc.toast(LINES[k % LINES.length], 9000); k++;
    });
  }
  function drawBoard() {
    const n = weekendNow(), now = n != null && alpinePeaksWeekend(n), key = `${n}|${now}`;
    if (!board || key === board.last) return; board.last = key;
    const g = board.c.getContext('2d'), w = 1024, h = 576;
    g.fillStyle = '#f6f8fc'; g.fillRect(0, 0, w, h); peaksBand(g, 0, 380, w, 196, ['#ff87bc', '#0090ff']);
    g.fillStyle = '#0b1f45'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 96px "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE PEAKS', w / 2, 92);
    g.font = 'bold 38px "Segoe UI", Verdana, sans-serif'; g.fillText('A SPECIAL LIVERY · ONE RACE WEEKEND IN TEN', w / 2, 170);
    const wk = n != null ? weekendsToPeaks(n) : null;
    g.fillStyle = now ? '#e6007e' : '#0090ff'; g.fillRect(140, 218, w - 280, 110);
    g.fillStyle = '#ffffff'; g.font = '900 52px "Segoe UI", Verdana, sans-serif';
    g.fillText(now ? 'RACING THIS WEEKEND!' : wk != null ? `NEXT: RACE WEEKEND ${n + wk}` : 'ONE RACE IN TEN', w / 2, 274);
    board.tex.needsUpdate = true;
  }

  // ================================================================ the ALPINE SUITE STORE (back left) and the jacket on show
  {
    const st = buildStore(SUITE_SHOP, { x0: D - 6.2, x1: D - 0.15, z0: -W / 2 + 0.35, z1: -4.2 }, { group: S.group, P: S.P, box: S.box, block: S.block, lights: S.lights, ceil: S.ceil, glass: S.glass });
    const [cx, cz] = S.W(st.center.x, st.center.z), where = { def: SUITE_SHOP, x: cx, z: cz, r: 12 };
    for (const pr of st.products) {
      const [x, z] = S.W(pr.x, pr.z);
      amen.push({ x, z, y: gy + FLOOR, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return env.labels && env.labels.item ? env.labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, SUITE_SHOP, where) });
    }
    const [tx, tz] = S.W(st.till.x, st.till.z);
    amen.push({ x: tx, z: tz, y: gy + FLOOR, r: 1.7, kind: 'shoptill', store: st, get label() { return env.labels && env.labels.till ? env.labels.till(SUITE_SHOP) : `🧾 Press E — ${SUITE_SHOP.name}`; }, use: (c) => c.shop.checkout(SUITE_SHOP, where) });
    // the Peaks jacket on a mannequin in front of the store, on a little plinth under a spotlight
    const MX = 14.2, MZ = -17.2, PEAKS = SUITE_SHOP.items[4];
    P(CY(0.6, 0.65, 0.2, 40), NAVY, MX, FLOOR + 0.1, MZ); P(CY(0.62, 0.62, 0.03, 40), PINK, MX, FLOOR + 0.21, MZ); S.block(MX, MZ, 0.6, 0.6, FLOOR + 2.0);
    const man = makeRig(); dressRig(man, { shirt: 0xd8d8d8, pants: 0x2b2d31, skin: 0xd8d8d8, hair: 0xd8d8d8, shoes: 0x2b2d31, shortSleeve: false, layer: { ...PEAKS.layer } });
    man.root.scale.setScalar(0.66); man.root.position.set(MX, FLOOR + 0.23, MZ); man.root.rotation.y = -Math.PI / 2; man.root.traverse((mm) => { if (mm.isMesh) mm.castShadow = true; }); S.detail.add(man.root);
    S.lights.push({ geo: CY(0.3, 0.3, 0.04, 24), color: 0xfff1c8, x: MX, y: FLOOR + H - 0.09, z: MZ });
    amenAt(MX - 1.3, MZ, 1.4, 'alpinejacket', '🧥 Press E — the Blue Pink Racing Peaks jacket', (c) => c.shop.add(PEAKS, SUITE_SHOP, where));
    sign(S.group, 'SUITE EXCLUSIVES', '#0090ff', '#ffffff', 3.0, 0.42, D - 6.42, FLOOR + 2.66, -12, -Math.PI / 2, { lit: true, sub: 'WATER BOTTLES · JACKETS · ONLY HERE' });
  }
  // a welcome desk inside, right of the doors: the host tells you what is where
  {
    P(B(1.0, 1.05, 3.2), NAVY, D - 2.6, FLOOR + 0.525, 5.4); P(B(1.06, 0.06, 3.26), BLUE, D - 2.6, FLOOR + 1.08, 5.4); S.block(D - 2.6, 5.4, 0.55, 1.65, FLOOR + 1.1);
    person(S, { shirt: BLUE, pants: BLK, skin: SKIN[1], hair: 0xd8b36a, shoes: 0x1c1c20, shortSleeve: false }, D - 1.6, 5.4, -Math.PI / 2, 0.64);
    amenAt(D - 3.6, 5.4, 1.5, 'alpinedesk', '💁 Press E — ask at the welcome desk', (c) => c.toast('💁 "Bienvenue to the Blue Pink Racing Hospitality Suite! The A526 is on your left, the Blue Pink Racing Peaks car on the turntable on your right, the store with the suite\'s own water bottles and jackets behind you, and the View Bar at the glass. Take the stairs on the right up to the roof deck: the best view of Turns 19 and 20 at TX Speedway."', 11000));
    // a few guests
    const rg = mulberry32(1920);
    for (const [x, z, f] of [[3.6, -15.5, -Math.PI / 2], [3.6, 8.5, -Math.PI / 2], [7.4, 12.6, Math.PI * 0.9]]) {
      const r = makeRig(); dressRig(r, { shirt: [BLUE, PINK, NAVY, SNOW][Math.floor(rg() * 4)], pants: 0x2b3a55, skin: SKIN[Math.floor(rg() * 4)], hair: [0x1a1a1e, 0x6b3a1e, 0xd8b36a][Math.floor(rg() * 3)], shoes: 0x1c1c20 });
      r.root.scale.setScalar(0.62); const h = new THREE.Group(); h.add(r.root); h.position.set(x, FLOOR, z); h.rotation.y = f; S.detail.add(h);
      if (x < 5) { for (const l of [r.legL, r.legR]) { l.rotation.x = -1.45; if (l.userData.knee) l.userData.knee.rotation.x = 1.45; } r.root.position.y = 0.46 - 0.92 * 0.62 + 0.04; }
    }
  }

  // ================================================================ the stairs up to the roof (right side, x 6..17.5)
  const stair = { x0: 6.0, x1: 17.5, z0: 17.4, z1: 19.75, n: 33 };
  {
    const { x0, x1, z0, z1, n } = stair, tread = (x1 - x0) / n, rise = (RT - FLOOR) / n, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2;
    for (let k = 0; k < n; k++) {
      const x = x0 + (k + 0.5) * tread, top = FLOOR + rise * (k + 1);
      P(B(tread + 0.01, 0.05, z1 - z0), STEEL, x, top - 0.025, zc); P(B(0.02, rise, z1 - z0), 0x5a5f66, x - tread / 2, top - rise / 2, zc);
      S.walk(x, zc, tread / 2, hz, top);
    }
    P(B(D - 0.15 - x1, 0.12, z1 - z0), STEEL, (x1 + D - 0.15) / 2, RT - 0.06, zc); S.walk((x1 + D - 0.15) / 2, zc, (D - 0.15 - x1) / 2, hz, RT, RT - 1.5);   // the landing at the top
    for (let k = 0; k < 6; k++) {                                                     // the side under the stair, closed in, a step at a time
      const a = x0 + (x1 - x0) * k / 6, b = x0 + (x1 - x0) * (k + 1) / 6, topB = FLOOR + rise * n * (k + 1) / 6;
      P(B(b - a, topB - FLOOR, 0.12), WALL, (a + b) / 2, FLOOR + (topB - FLOOR) / 2, z0 - 0.06); S.block((a + b) / 2, z0 - 0.06, (b - a) / 2, 0.1, topB + 1.0);
    }
    { const len = Math.hypot(x1 - x0, RT - FLOOR), ang = Math.atan2(RT - FLOOR, x1 - x0); P(B(len, 0.05, 0.05), 0xc8ccd0, (x0 + x1) / 2, (FLOOR + RT) / 2 + 0.95, z0 - 0.06, { rz: ang }); }
    sign(S.group, 'ROOF DECK ↑', '#0090ff', '#ffffff', 2.6, 0.45, x0 - 0.02, FLOOR + 2.5, zc, -Math.PI / 2, { lit: true });
  }

  // ================================================================ the ROOF DECK
  {
    const RB = (x, z, hx, hz, top) => S.block(x, z, hx, hz, top, RT - 0.1), RW = (x, z, hx, hz, top) => S.walk(x, z, hx, hz, top, RT - 1.5);
    const y = RT, hole = { x0: 5.6, z0: 17.1 };
    RW(D / 2, (-W / 2 + hole.z0) / 2, D / 2, (hole.z0 + W / 2) / 2, y);
    RW(hole.x0 / 2, (hole.z0 + W / 2) / 2, hole.x0 / 2, (W / 2 - hole.z0) / 2, y);
    S.floor.push({ geo: B(D - 0.4, 0.04, W - 0.4), color: 0x8a6e52, x: D / 2, y: y - 0.01, z: 0 });
    for (let x = 1; x < D; x += 1.2) P(B(0.03, 0.005, W - 0.6), 0x6e563f, x, y + 0.012, 0);
    const rail = (x, z, w, d) => { S.glass.push({ geo: B(Math.max(w, 0.04), 1.0, Math.max(d, 0.04)), color: 0xffffff, x, y: y + 0.52, z }); P(B(Math.max(w, 0.08), 0.06, Math.max(d, 0.08)), 0x9aa1aa, x, y + 1.05, z); RB(x, z, Math.max(w, 0.1) / 2, Math.max(d, 0.1) / 2, y + 1.1); };
    rail(D / 2, -W / 2 + 0.1, D, 0); rail(D / 2, W / 2 - 0.1, D, 0); rail(0.1, 0, 0, W); rail(D - 0.1, 0, 0, W);
    // the stair house over the top of the stairs: glass, a roof, its opening facing the deck at the back end
    const sh = { x0: hole.x0, x1: D - 0.1, z0: hole.z0 - 0.3, z1: W / 2 - 0.1 }, shH = 2.7, open = D - 2.6;
    S.glass.push({ geo: B(0.05, shH, sh.z1 - sh.z0), color: 0xffffff, x: sh.x0, y: y + shH / 2, z: (sh.z0 + sh.z1) / 2 }); RB(sh.x0, (sh.z0 + sh.z1) / 2, 0.1, (sh.z1 - sh.z0) / 2, y + shH);
    S.glass.push({ geo: B(open - sh.x0, shH, 0.05), color: 0xffffff, x: (sh.x0 + open) / 2, y: y + shH / 2, z: sh.z0 }); RB((sh.x0 + open) / 2, sh.z0, (open - sh.x0) / 2, 0.1, y + shH);
    P(B(sh.x1 - sh.x0 + 0.4, 0.15, sh.z1 - sh.z0 + 0.4), NAVY, (sh.x0 + sh.x1) / 2, y + shH + 0.07, (sh.z0 + sh.z1) / 2);
    for (const [x, z] of [[sh.x0, sh.z0], [open, sh.z0], [sh.x1, sh.z0]]) P(B(0.12, shH, 0.12), BASE, x, y + shH / 2, z);
    sign(S.group, 'STAIRS DOWN', '#0b1f45', '#ffffff', 2.0, 0.36, open + 1.2, y + shH - 0.35, sh.z0 - 0.04, Math.PI, { lit: true });
    // bleachers along the track edge, three steps up away from the glass, seats facing the track
    for (let r = 0; r < 3; r++) {
      const x = 1.6 + r * 1.3, top = 0.42 * (r + 1);
      P(B(1.3, top, 30), 0x9aa1aa, x, y + top / 2, -1); RW(x, -1, 0.65, 15, y + top);
      for (let z = -15.6; z < 13.7; z += 0.6) P(B(0.42, 0.08, 0.46), (Math.floor((z + 16) / 0.6) % 2) ? BLUE : PINK, x - 0.15, y + top + 0.04, z);
    }
    sitSpot(2.9 + 0.1, y + 0.84 + 0.05, -1, -Math.PI / 2, 'sit on the roof deck and watch Turns 19 and 20', 1.05);
    // tables under blue and pink umbrellas
    const rT = mulberry32(1920);
    for (let k = 0; k < 6; k++) {
      const x = 9 + (k % 3) * 4.2 + rT() * 0.8, z = -13 + Math.floor(k / 3) * 13 + rT() * 1.2;
      P(CY(0.55, 0.55, 0.05, 28), SNOW, x, y + 0.75, z); P(CY(0.04, 0.05, 0.75, 10), STEEL, x, y + 0.37, z); P(CY(0.04, 0.04, 2.4, 10), 0xe8e8e8, x, y + 1.2, z);
      P(new THREE.ConeGeometry(1.5, 0.55, 16, 1, true), k % 2 ? BLUE : PINK, x, y + 2.55, z);
      for (let a = 0; a < 4; a++) { const ca = Math.cos(a * Math.PI / 2 + 0.4), sa = Math.sin(a * Math.PI / 2 + 0.4); P(B(0.44, 0.05, 0.44), NAVY, x + ca * 0.9, y + 0.45, z + sa * 0.9); P(B(0.05, 0.45, 0.05), STEEL, x + ca * 0.9, y + 0.22, z + sa * 0.9); }
      RB(x, z, 0.55, 0.55, y + 0.8);
    }
    amenAt(5.6, -1, 3.0, 'alpineview', '👀 Press E — look out over Turns 19 and 20', (c) => c.toast('👀 Up here you see the whole run: the cars sweep left through Turn 19, straight past you, then brake hard and turn left into Turn 20, the last corner, before the main straight. Sit on the bleachers to watch!', 7500), y);
  }

  S.finish();
  // ================================================================ the Blue Pink Racing app
  let appTab = 'suite', appOn = false;
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const priceOf = (item) => Math.max(1, Math.round(item.price * (1 - APP_OFF)));
  const appItems = () => [...APP_SHOP.items, ...(env.teamwear ? env.teamwear() : [])];
  function shipOrder(id) {
    const x = appItems().find((i) => i.id === id); if (!x) return false;
    if (!env.order) { say('📦 Deliveries cannot be taken right now.', 3000); return false; }
    return env.order(id, { merchant: 'Blue Pink Racing Store (app)', price: priceOf(x) });
  }
  function suitePage() {
    const why = allLoungeAccess(owns), pass = passValid(), n = weekendNow(), wk = n != null ? weekendsToPeaks(n) : null, now = n != null && alpinePeaksWeekend(n);
    const card = (inner, border = '#2c3e66') => `<div style="margin-top:10px;padding:12px;border-radius:14px;background:#13213f;border:1px solid ${border};">${inner}</div>`;
    return `<div style="padding:12px 16px 16px;">
      <div style="border-radius:14px;padding:14px;background:linear-gradient(120deg,#0b1f45,#0090ff);"><div style="font:italic 900 22px 'Segoe UI',sans-serif;">ALPINE HOSPITALITY SUITE</div><div style="color:#ffc2dd;font:700 13px sans-serif;">TX Speedway · TURNS 19 &amp; 20</div></div>
      ${card(why ? `<b>✅ You may go straight in</b><br><span style="color:#c7d3ea;font-size:13px;">${esc(accessWords(why))} opens every lounge.</span>`
        : pass ? `<b>✅ Suite pass</b><br><span style="color:#c7d3ea;font-size:13px;">${PASS_ONE_WEEKEND ? `Good for ${n != null ? 'Race Weekend ' + n : 'this race weekend'}.` : 'Yours for good.'} Show your phone at the door.</span>`
          : `<b>🎫 Suite pass · ${PASS_PRICE} coins</b><br><span style="color:#c7d3ea;font-size:13px;">With the app on your phone, the pass opens the suite: the A526, the Blue Pink Racing Peaks car, the suite's own store and the roof deck over Turns 19 and 20.</span>
            <button type="button" data-pass style="display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;border:none;background:#0090ff;color:#fff;font:800 15px sans-serif;cursor:pointer;">Buy the suite pass · ${PASS_PRICE} coins</button>`, why || pass ? '#30d158' : '#2c3e66')}
      ${card(`<b>🏔️ Blue Pink Racing Peaks</b><br><span style="color:#c7d3ea;font-size:13px;">Our special livery, snow white with blue mountains. We race in it one race weekend in ten. ${now ? '<b style="color:#ff87bc;">This weekend!</b>' : wk != null ? `Next: Race Weekend ${n + wk}.` : ''} See it on the turntable in the suite.</span>`)}
      ${card(`<b>🛍️ 10% off in the app</b><br><span style="color:#c7d3ea;font-size:13px;">Everything in the Shop tab is 10% off, only when you order in the app.</span>`)}
      <button type="button" data-go style="display:block;width:100%;margin-top:12px;padding:12px;border-radius:12px;border:none;background:#2c3e66;color:#fff;font:700 15px sans-serif;cursor:pointer;">Go to the Blue Pink Racing suite</button></div>`;
  }
  function shopPage() {
    const row = (x) => `<div style="display:flex;align-items:center;gap:10px;padding:10px;margin-top:8px;border-radius:14px;background:#13213f;">
        <div style="font-size:26px;width:34px;text-align:center;">${x.emoji}</div>
        <div style="flex:1;min-width:0;"><div style="font:700 14px sans-serif;">${esc(x.name)}</div><div style="color:#9fb0cf;font-size:12px;">${esc(String(x.sub || '').replace(/^Blue Pink Racing app · /, ''))}</div></div>
        <button type="button" data-buy="${x.id}" style="flex:none;padding:8px 10px;border-radius:10px;border:none;background:#0090ff;color:#fff;font:800 13px sans-serif;cursor:pointer;"><s style="opacity:.6;">${x.price}</s> ${priceOf(x)} 🪙</button></div>`;
    const homeLine = env.homes && !env.homes.home(env.homes.address()).mailRoom ? `Delivered to <b style="color:#fff;">${esc(env.homes.home(env.homes.address()).name || 'your home')}</b>` : 'Delivered to the <b style="color:#fff;">Four Seasons Mail Room</b>';
    return `<div style="padding:12px 16px 16px;">
      ${env.homes ? `<div style="margin:0 -12px 8px;">${env.homes.pickerHTML()}</div>` : ''}
      <div style="padding:12px;border-radius:14px;background:linear-gradient(120deg,#e6007e,#ff87bc);color:#fff;font:800 14px sans-serif;">10% OFF EVERYTHING · APP ONLY</div>
      <div style="margin-top:8px;padding:10px 12px;border-radius:14px;background:#13213f;color:#c7d3ea;font-size:13px;">📦 ${homeLine}. Every Blue Pink Racing thing comes through the Blue Pink Racing Warehouse near Aspen.</div>
      ${appItems().map(row).join('')}
      <p style="color:#8e8e93;font-size:12px;">The suite's water bottles and jackets are only sold in the suite itself.</p></div>`;
  }
  function registerAlpineApp() {
    if (appOn) return; appOn = true;
    registerPhoneApp({
      id: 'alpine', name: 'Blue Pink Racing', icon: '🏔️', bg: 'linear-gradient(160deg,#0090ff,#0b1f45)', title: '🏔️ Blue Pink Racing', live: true,
      paint(content, repaint) {
        content.style.background = '#0a1328';
        const tabs = `<div style="display:flex;gap:8px;padding:12px 16px 0;">${[['suite', '🏔️ Suite'], ['shop', '🛍️ Shop']].map(([k, l]) => `<button type="button" data-tab="${k}" style="flex:1;padding:10px;border-radius:12px;border:none;font:800 14px sans-serif;cursor:pointer;background:${appTab === k ? '#0090ff' : '#13213f'};color:#fff;">${l}</button>`).join('')}</div>`;
        content.innerHTML = tabs + (appTab === 'shop' ? shopPage() : suitePage());
        content.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { appTab = b.dataset.tab; repaint(); }));
        if (appTab === 'shop') {
          content.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { shipOrder(b.dataset.buy); setTimeout(repaint, 60); }));
          if (env.homes) env.homes.bindPicker(content, repaint);
          return;
        }
        const p = content.querySelector('[data-pass]'); if (p) p.addEventListener('click', () => { buyPass(); setTimeout(repaint, 60); });
        content.querySelector('[data-go]').addEventListener('click', () => { if (env.goTo) env.goTo(PLACE_NAME); });
      },
    });
  }
  addStoreApp({ id: 'alpine', name: 'Blue Pink Racing', icon: '🏔️', bg: 'linear-gradient(160deg,#0090ff,#0b1f45)', blurb: 'The Blue Pink Racing Hospitality Suite at TX Speedway, and 10% off Blue Pink Racing merch',
    note: 'Free. The suite needs the app and a 300-coin suite pass.', installed: appInstalled, install: () => installApp(false), open: () => env.openApp && env.openApp('alpine') });
  if (appInstalled()) registerAlpineApp();

  // ================================================================ every frame
  const center = (() => { const [x, z] = S.W(D / 2, 0); return { x, z, y: gy }; })();
  let feed = null;
  function update(dt, cam) {
    if (openT > 0) { openT -= dt; if (openT <= 0) { openT = 0; gate.topY = GATE_TOP; } }
    const want = openT > 0 ? 1 : 0;
    if (slide !== want) { slide = want > slide ? Math.min(1, slide + dt * 2.2) : Math.max(0, slide - dt * 2.2); for (const lf of leaves) lf.m.position.z = lf.sd * (1 + slide * 1.8); }
    const near = !cam || Math.hypot(cam.x - center.x, cam.z - center.z) < 160;
    if (!near) return;
    turn.rotation.y += dt * 0.2;
    drawBoard();
    const live = feed && feed.live && feed.live(), map = live ? feed.texture : tvState.tex;
    if (TV_MAT.map !== map) { TV_MAT.map = map; TV_MAT.needsUpdate = true; }
  }
  const PLACE_NAME = '🏔️ TX Speedway Blue Pink Racing Hospitality Suite';
  const spot = (() => { const [x, z] = S.W(D + 10, -4); return { x, z }; })();
  const inside = (() => { const [x, z] = S.W(10, 0); return { x, z, y: gy + FLOOR }; })();
  const nearList = (px, pz) => (Math.hypot(px - center.x, pz - center.z) < 90 ? amen : []);
  return {
    group, amenities: amen, near: nearList, update, spot, inside, center, env, gate, openDoor, access, buyPass, installApp, appInstalled, passValid, priceOf, shipOrder, appItems,
    placeName: PLACE_NAME, frame: { toLocal, W: S.W, gy, ry, RT },
    setFeed(f) { feed = f; },
    wantsFeed(px, pz) { if (!feed || !feed.live || !feed.live()) return false; const [lx, lz] = toLocal(px, pz); return lx > -2 && lx < D && lz > -W / 2 && lz < W / 2; },
  };
}
