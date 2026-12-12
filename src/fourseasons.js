// fourseasons.js — the Four Seasons Hotel, downtown Austin, on the lakeside block between Congress Avenue's next two
// avenues east and the street along Lady Bird Lake (asked for by the owner, 5 Dec 2026). It is three things at once:
//
//   YOUR HOME          you live on Level 16 in Apartment 44: living room over the lake, kitchen, bedroom (E on the bed:
//                      sleep until 6:45 the next morning, which is the next day of the race weekend), bathroom, your own
//                      helmet on the shelf. Other residents live behind the other doors of Level 16.
//   THE DRIVERS' HOTEL the F1 drivers stay here for the race weekend: Level 18 is the Drivers' Floor (a suite for each
//                      team, name plates on the doors, "quiet please" at night), the lobby board shows where the drivers
//                      are, and they eat breakfast in the restaurant at 6:30 before the shuttle to TX Speedway at 7:30. Their
//                      times come from cotaFx.weekend (cotaweekend.js, the race weekend thread): `drivers` is
//                      'hotel' | 'toCircuit' | 'circuit' | 'toHotel'. Without that hook a plain day is used.
//   A LUXURY HOTEL     the lobby (reception, concierge, lobby lounge, flowers, guests), the MAIL ROOM, LAKESIDE (the
//                      breakfast restaurant, 6:30 to 11:00, free for residents) and on Level 20 the FOUR SEASONS F1 LOUNGE.
//
// The MAIL ROOM: things you order on the phone (📦 Orders app: the TX Speedway Paddock Pass and the TX Speedway stores' things) come
// here about 20 game minutes later. E at the mail room counter hands you every parcel that has come; they go into the
// backpack. The Paddock Pass then opens the paddock gates at TX Speedway (paddockpass.js hasPaddockPass, read by the paddock's gates).
//
// The F1 LOUNGE asks allLoungeAccess (loungepass.js: BONO or the All-Lounge Pass) first, then the Paddock Pass, then
// the lounge's own membership card (bought at the lift with Phone Pay).
//
// Floors are joined by the lifts (E at the lift doors, then pick a floor). Only the floors with something to see
// have insides; each is drawn only while you are on it. Measures: 1 unit = 1 m; lobby 6 m high, other floors 3.5 m.
// Test hook: TCNM.fourSeasons.
import * as THREE from 'three';
import { helmetParts } from './gfx/helmet.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addInterior } from './world.js';
import { CityBatch } from './gfx/city.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { personParts, mergeColored } from './terminal.js';
import { buildF1Car } from './gfx/f1car.js';
import { addLamp } from './gfx/nightlights.js';
import { TEAMS } from './cotarace.js';
import { DRIVE } from './cotaweekend.js';
import { extendShop, SHOP_ITEMS, COTA_STORES } from './shop.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { ITEM_CATALOG } from './items.js';
import { shelfUnit, kioskParts, addDisplayRoom, fillOrder, wallRun } from './displayroom.js';

// ---------------------------------------------------------------- where it stands
export const FS = { x0: 1923, x1: 1987, z0: 671, z1: 713 };          // the whole block, sidewalk to sidewalk (austin.js KEEP)
const G = 2.0;                                                       // Austin's street level
const FY = G + 0.3;                                                  // the lobby floor
const LOBBY_H = 6.0, STOREY = 3.5, CEIL = 3.2;
const P0 = { x0: 1925, x1: 1985, z0: 674, z1: 711 };                 // the podium (lobby floor): 60 x 37 m
const T0 = { x0: 1935, x1: 1975, z0: 680, z1: 704 };                 // the tower: 40 x 24 m, Levels 2 to 20
const TOP = 20;
export const levelY = (n) => (n <= 1 ? FY : FY + LOBBY_H + (n - 2) * STOREY);
const ROOF = levelY(TOP) + STOREY;                                   // 74.8 m: the top of the glass
const CX = 1955, CZ = 692;                                           // the tower's middle (and the lift core's)
const CORE = { x0: 1951, x1: 1959, z0: 686, z1: 690.5 };             // the lift core on the upper floors
const COR = { z0: 690.5, z1: 693.5 };                                // the corridor on the upper floors
const LIFT_UP = { x: CX, z: 691.7 };                                 // where you stand at the lifts upstairs
const LIFT_LOBBY = { x: CX, z: 684.6 };                              // …and in the lobby (the core's north face)
export const HOME = { level: 16, apt: 44, x0: 1948, x1: 1962, z0: COR.z1, z1: T0.z1 - 0.3 };

// ---------------------------------------------------------------- the things you can order and hold
export const PADDOCK_PASS = 'fs_paddock_pass';
export const LOUNGE_CARD = 'fs_f1_lounge_card';
export const RIDE_PASS = 'fs_driver_ride_pass';                     // ride in the drivers' team cars and buses (driverrides.js)
const PASS_PRICE = 300, CARD_PRICE = 500, RIDE_PRICE = PASS_PRICE;   // (Michael, 9 Dec 2026: the same price as a Paddock Pass)
const ORD_KEY = 'tcnm_fs_orders';
export const DELIVERY_S = 20 * 5.33;                                 // 20 game minutes (1 game minute = 5.33 s)
const FS_STORE = {
  id: 'fourseasons', name: 'FOUR SEASONS CONCIERGE', col: 0x17181b, fg: '#d9b13b',
  items: [
    { id: PADDOCK_PASS, name: 'TX Speedway Paddock Pass · Race Weekend', emoji: '🎟️', price: PASS_PRICE, look: 'card', c: 0xc8102e, a: 0xf2f2f2, pass: true, sub: 'Opens the paddock gates at TX Speedway: the team motorhomes, the garages\' back doors, the drivers.' },
    { id: LOUNGE_CARD, name: 'Four Seasons F1 Lounge Card', emoji: '💳', price: CARD_PRICE, look: 'card', c: 0x17181b, a: 0xd9b13b, pass: true, sub: 'Opens the F1 Lounge on Level 20 of the Four Seasons, Austin.' },
    { id: RIDE_PASS, name: 'Driver Ride Pass · Race Weekend', emoji: '🎫', price: RIDE_PRICE, look: 'card', c: 0x17181b, a: 0xff8000, pass: true, sub: 'Ride with the F1 drivers in any team car or bus between the Four Seasons and TX Speedway, and ask them questions on the way.' },
  ],
};
extendShop({ stores: [FS_STORE] });

// ---- a Paddock Pass is good for ONE race weekend (Friday to Sunday). Michael: "every weekend I have to get a new paddock
// pass delivered". The pass is stamped with the weekend it is picked up in (cotaweekend.js W.weekendNo, Race Weekend
// 1, 2, 3 ...); from the next Friday it is out of date: the gates turn it away and a new one is ordered on the phone.
// BONO still opens everything (paddockpass.js). With no race weekend clock (tests) any pass is good.
const PASS_WK_KEY = 'tcnm_fs_pass_wk', PASS_TOLD_KEY = 'tcnm_fs_pass_told';
// the Driver Ride Pass is stamped the same way, under its own key
const WK_KEYS = { [PADDOCK_PASS]: PASS_WK_KEY, [RIDE_PASS]: 'tcnm_fs_ride_wk' };
const PASS_NAMES = { [PADDOCK_PASS]: 'TX Speedway Paddock Pass', [RIDE_PASS]: 'Driver Ride Pass' };
let passEnv = null;
export function weekendNow() {
  const w = passEnv && passEnv.weekend && passEnv.weekend();
  return w && Number.isFinite(w.weekendNo) ? w.weekendNo : null;
}
export function passWeekend(id = PADDOCK_PASS) {
  try { const n = parseInt(localStorage.getItem(WK_KEYS[id]), 10); return Number.isFinite(n) ? n : null; } catch (e) { return null; }
}
function stampPass(n, id = PADDOCK_PASS) {
  try { if (n == null) localStorage.removeItem(WK_KEYS[id]); else localStorage.setItem(WK_KEYS[id], String(n)); } catch (e) { /* this visit only */ }
  labelPass(id);
}
// a weekend pass (the Paddock Pass or the Driver Ride Pass) that is good now
export function weekendPassValid(owns, id) {
  if (!(owns && owns(id))) return false;
  const now = weekendNow(); if (now == null) return true;
  let p = passWeekend(id);
  if (p == null) { stampPass(now, id); p = now; }           // a pass picked up before passes had a weekend: this weekend's
  return p >= now;
}
export function weekendPassExpired(owns, id) {
  const now = weekendNow(), p = passWeekend(id);
  return !!(owns && owns(id)) && now != null && p != null && p < now;
}
export function paddockPassValid(owns) { return weekendPassValid(owns, PADDOCK_PASS); }
// owned, but for a weekend that is over
export function paddockPassExpired(owns) { return weekendPassExpired(owns, PADDOCK_PASS); }
export function ridePassValid(owns) { return weekendPassValid(owns, RIDE_PASS); }
export function ridePassExpired(owns) { return weekendPassExpired(owns, RIDE_PASS); }
// the name and words on the pass in the backpack say which weekend it is for
function labelPass(id = PADDOCK_PASS) {
  const c = ITEM_CATALOG[id]; if (!c) return;
  const p = passWeekend(id), now = weekendNow(), nm = PASS_NAMES[id];
  if (p == null) { c.name = `${nm} · Race Weekend`; return; }
  const old = now != null && p < now;
  c.name = `${nm} · Race Weekend ${p}${old ? ' (expired)' : ''}`;
  c.desc = old ? `This pass was for Race Weekend ${p}, which is over. Order this weekend's pass in the 📦 Orders app on your phone.`
    : id === RIDE_PASS ? `Good for Race Weekend ${p}, Friday to Sunday: ride with the drivers in any team car or bus between the Four Seasons and TX Speedway.`
    : `Good for Race Weekend ${p}, Friday to Sunday: the paddock gates at TX Speedway, the Paddock Club and the Four Seasons F1 Lounge.`;
}

// ---------------------------------------------------------------- little helpers
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xc9dbe4, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const C = {
  stone: 0xefe5d2, stoneDk: 0xcabda3, marble: 0xf7f3ea, marbleDk: 0xc9bfae, walnut: 0x5a3b26, oak: 0x9a7450, brass: 0xc9a45a,
  gold: 0xd9b13b, black: 0x17181b, cream: 0xf4efe4, carpet: 0x3a3f4a, carpet2: 0x6b2730, leather: 0x4a2e22, linen: 0xf6f3ec,
  sage: 0x8fa58a, navy: 0x1d2738, red: 0xc8102e, plant: 0x3f6f3a, steel: 0x9aa0a8, white: 0xf7f7f5,
};
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c, 0x9a9a9a];

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData.canvas = c; return t;
}
// a lettered board facing +z of its own frame, turned `ry`
function board(parent, tex, w, h, x, y, z, ry, lit = true) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
}
const serif = (px, bold = false) => `${bold ? '600 ' : ''}${px}px Georgia, "Times New Roman", serif`;
function wordsTex(lines, { w = 1024, h = 256, bg = '#17181b', fg = '#d9b13b', sizes = null, border = true } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = fg; g.lineWidth = Math.max(2, h * 0.02); g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((t, i) => { const s = sizes ? sizes[i] : Math.round(h * 0.42 / n * (i === 0 ? 1.25 : 0.9)); g.font = serif(s, i === 0); g.fillText(t, w / 2, h * (i + 0.5) / n, w * 0.92); });
  });
}
// the hotel's mark: a tree in a ring and the name (an original drawing, not a copy of the real logo)
function logoTex(bg = '#17181b', fg = '#d9b13b', w = 1024, h = 256) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const r = h * 0.3, cx = h * 0.55, cy = h / 2;
    g.strokeStyle = fg; g.lineWidth = h * 0.025; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.fillStyle = fg; g.fillRect(cx - h * 0.015, cy - r * 0.1, h * 0.03, r * 0.85);
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cx + Math.cos(k * 1.26 - 1.57) * r * 0.35, cy - r * 0.2 + Math.sin(k * 1.26 - 1.57) * r * 0.35, r * 0.28, r * 0.18, k * 1.26, 0, Math.PI * 2); g.fill(); }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = serif(h * 0.34, true); g.fillText('FOUR SEASONS', h * 1.05, cy - h * 0.06, w - h * 1.15);
    g.font = serif(h * 0.13); g.fillText('H O T E L   ·   A U S T I N', h * 1.07, cy + h * 0.25, w - h * 1.15);
  });
}

// ---------------------------------------------------------------- one level of the building
// Each part list is merged into one mesh: `parts` (painted, shaded), `glass`, `glow` (lamps, screens' frames), `ceil`
// (ceilings: unshaded, so rooms are never black under their own slab)
function level(root, name) {
  const g = new THREE.Group(); g.name = 'fourseasons:' + name; root.add(g);
  const L = { g, parts: [], glass: [], glow: [], ceil: [] };
  L.box = (w, h, d, color, x, y, z, ry = 0) => L.parts.push({ geo: B(w, h, d), color, x, y, z, ry });
  L.geo = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => L.parts.push({ geo, color, x, y, z, ry, rx, rz });
  L.finish = () => {
    if (L.parts.length) { const m = new THREE.Mesh(mergeParts(L.parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    if (L.glass.length) { const m = new THREE.Mesh(mergeParts(L.glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; g.add(m); }
    if (L.glow.length) g.add(new THREE.Mesh(mergeParts(L.glow), LIGHT_MAT));
    if (L.ceil.length) g.add(new THREE.Mesh(mergeParts(L.ceil), CEIL_MAT));
    L.parts = L.glass = L.glow = L.ceil = null;
  };
  return L;
}
// a wall from (x0, z0) to (x1, z1) on one floor, with doorway gaps [from, to] measured along it; solid unless open
function wall(L, x0, z0, x1, z1, y, h, color, gaps = [], o = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ry = Math.atan2(ux, uz), t = o.t ?? 0.2;
  let a = 0;
  const run = (s0, s1) => {
    if (s1 - s0 < 0.05) return;
    const m = (s0 + s1) / 2, x = x0 + ux * m, z = z0 + uz * m;
    L.parts.push({ geo: B(t, h, s1 - s0), color, x, y: y + h / 2, z, ry });
    if (!o.noBlock) addBlocker(x, z, ry, t / 2 + 0.05, (s1 - s0) / 2, y + h, y - 0.2);
  };
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    run(a, g0);
    const m = (g0 + g1) / 2, x = x0 + ux * m, z = z0 + uz * m;
    if (o.lintel !== false && h > 2.5) L.parts.push({ geo: B(t, h - 2.4, g1 - g0), color, x, y: y + 2.4 + (h - 2.4) / 2, z, ry });   // over the doorway
    a = g1;
  }
  run(a, len);
}
// an outside wall of a room: a sill, a strip of glass to 2.7 m, a head; blocks you to its full height
function windowWall(L, x0, z0, x1, z1, y, h, color, o = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ry = Math.atan2(ux, uz);
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, sill = o.sill ?? 0.35, head = o.head ?? 2.75;
  L.parts.push({ geo: B(0.25, sill, len), color, x: mx, y: y + sill / 2, z: mz, ry });
  L.parts.push({ geo: B(0.25, h - head, len), color, x: mx, y: y + head + (h - head) / 2, z: mz, ry });
  L.glass.push({ geo: B(0.04, head - sill, len), color: 0xffffff, x: mx, y: y + (sill + head) / 2, z: mz, ry });
  for (let s = 0; s <= len + 0.01; s += o.bay ?? 1.6) L.parts.push({ geo: B(0.12, head - sill, 0.08), color: o.mullion ?? 0x2f3236, x: x0 + ux * s, y: y + (sill + head) / 2, z: z0 + uz * s, ry });
  addBlocker(mx, mz, ry, 0.2, len / 2, y + h, y - 0.2);
}
// a person who never moves: low-poly merged crowd parts (terminal.js), one mesh per level
function crowdPerson(list, look, x, y, z, face, sit = false, scale = 0.63) {
  const k = scale / 0.63, g = mergeParts(personParts({ shirt: look.shirt, pants: look.pants, skin: look.skin, hair: look.hair ?? 0x3a2a1c, long: !!look.dress }, sit ? 'sit' : 'stand'));
  g.scale(k, k, k); g.rotateY(face); g.translate(x, y + (sit ? 0.47 - 0.48 * k : 0), z); list.push(g);
}
function flush(L, list) { if (list.length) { const m = new THREE.Mesh(mergeColored(list), PART_MAT); m.castShadow = true; L.g.add(m); } list.length = 0; }
// a person you meet face to face: the full rig (gfx/human.js)
function rigPerson(parent, look, x, y, z, face, sit = null, scale = 0.64) {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  if (sit != null) seat(rig, sit, scale);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h);
  return { rig, g: h };
}
function seat(rig, sit, scale) {
  for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.45; l.userData.knee.rotation.x = 1.45; }
  rig.armL.rotation.x = rig.armR.rotation.x = -0.35;
  rig.root.position.y = sit - 1.385 * scale;
}
function stand(rig) {
  for (const l of [rig.legL, rig.legR]) { l.rotation.x = 0; l.userData.knee.rotation.x = 0; }
  rig.armL.rotation.x = rig.armR.rotation.x = 0; rig.root.position.y = 0;
}
const guestLook = (rng) => ({
  shirt: [0xf4f4f4, 0x1d2738, 0x8a2432, 0x6f8fa8, 0x3b5fa0, 0x2f4f3f, 0x17181b, 0x7a3f6a][Math.floor(rng() * 8)],
  pants: [0x23262a, 0x35415c, 0xc9bfa8, 0x4b3a2c][Math.floor(rng() * 4)], skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)],
  shoes: 0x2b2b30, dress: rng() < 0.22,
});
const STAFF = (skin, hair) => ({ shirt: 0x17181b, pants: 0x17181b, skin, hair, shoes: 0x111111, shortSleeve: false });

// furniture, all from the same few shapes
function armchair(L, x, y, z, ry, col = C.leather) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  L.box(0.8, 0.42, 0.8, col, x, y + 0.21, z, ry);
  { const [px, pz] = P(0, -0.34); L.box(0.8, 0.5, 0.14, col, px, y + 0.66, pz, ry); }
  for (const sd of [-1, 1]) { const [px, pz] = P(sd * 0.36, 0); L.box(0.12, 0.22, 0.8, col, px, y + 0.53, pz, ry); }
}
function sofa(L, x, y, z, ry, len = 2.2, col = C.cream) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  L.box(len, 0.42, 0.9, col, x, y + 0.21, z, ry);
  { const [px, pz] = P(0, -0.38); L.box(len, 0.5, 0.16, col, px, y + 0.67, pz, ry); }
  for (const sd of [-1, 1]) { const [px, pz] = P(sd * (len / 2 - 0.08), 0); L.box(0.16, 0.24, 0.9, col, px, y + 0.54, pz, ry); }
  for (let k = 0; k < 3; k++) { const [px, pz] = P((k - 1) * len * 0.3, -0.25); L.box(0.4, 0.34, 0.12, [C.gold, C.sage, C.navy][k], px, y + 0.62, pz, ry + 0.06 * (k - 1)); }
}
function roundTable(L, x, y, z, r = 0.45, h = 0.75, top = C.marble) {
  L.geo(CY(r, r, 0.04, 20), top, x, y + h, z); L.geo(CY(0.05, 0.05, h - 0.04, 8), C.brass, x, y + (h - 0.04) / 2, z); L.geo(CY(0.25, 0.28, 0.03, 16), C.brass, x, y + 0.015, z);
}
function chair(L, x, y, z, ry, col = C.oak, pad = C.cream) {
  const c = Math.cos(ry), s = Math.sin(ry), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  L.box(0.46, 0.06, 0.46, pad, x, y + 0.46, z, ry);
  for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) { const [px, pz] = P(lx, lz); L.box(0.04, 0.44, 0.04, col, px, y + 0.22, pz, ry); }
  { const [px, pz] = P(0, -0.21); L.box(0.44, 0.48, 0.05, col, px, y + 0.72, pz, ry); }
}
function plant(L, x, y, z, h = 1.6) {
  L.geo(CY(0.28, 0.22, 0.55, 14), C.stoneDk, x, y + 0.275, z);
  for (let k = 0; k < 5; k++) L.geo(new THREE.IcosahedronGeometry(0.32 + (k % 2) * 0.08, 0), C.plant, x + Math.sin(k * 2.4) * 0.18, y + 0.7 + k * (h - 0.8) / 5, z + Math.cos(k * 2.4) * 0.18);
}
function flowers(L, x, y, z) {
  L.geo(CY(0.9, 0.9, 0.78, 28), C.walnut, x, y + 0.39, z);
  L.geo(CY(0.22, 0.16, 0.5, 16), C.white, x, y + 1.03, z);
  const cols = [0xf2f2f2, 0xe8b4c0, 0xd4344e, 0xf6d26b, 0xc6a2d8];
  for (let k = 0; k < 26; k++) { const a = k * 2.399, r = 0.1 + (k % 7) * 0.07; L.geo(new THREE.IcosahedronGeometry(0.11, 0), cols[k % 5], x + Math.cos(a) * r, y + 1.35 + (k % 5) * 0.12 + r * 0.6, z + Math.sin(a) * r); }
  for (let k = 0; k < 10; k++) { const a = k * 0.63; L.geo(B(0.04, 0.5, 0.14), C.plant, x + Math.cos(a) * 0.32, y + 1.4, z + Math.sin(a) * 0.32, a, 0.5); }
}
// a little round thing for food, helmets: the game forces THREE.SphereGeometry to 728+ triangles, so a small own one
function ball(r, ws = 12, hs = 8, phiLen = Math.PI) {
  const g = new THREE.BufferGeometry(), pos = [], idx = [];
  for (let j = 0; j <= hs; j++) { const v = j / hs, th = v * phiLen; for (let i = 0; i <= ws; i++) { const u = i / ws * Math.PI * 2; pos.push(-r * Math.cos(u) * Math.sin(th), r * Math.cos(th), r * Math.sin(u) * Math.sin(th)); } }
  for (let j = 0; j < hs; j++) for (let i = 0; i < ws; i++) { const a = j * (ws + 1) + i, b = a + ws + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a race helmet on a shelf: the shared smooth helmet (gfx/helmet.js), c2 as the brow and band, c3 as a stripe over the top
function helmet(L, x, y, z, ry, c1, c2, c3 = null) {
  for (const p of helmetParts({ r: 0.16, color: c1, stripes: c3 != null ? [c3] : null, stripeW: 0.2, brow: c2, band: c2, detail: 'lo' })) L.geo(p.geo, p.color, x, y + 0.11, z, ry);
}

// ================================================================== the hotel
export function buildFourSeasons(scene) {
  const root = new THREE.Group(); root.name = 'fourseasons'; scene.add(root);
  const rng = mulberry32(0x4f5e5a);
  const amenities = [];                                     // E prompts: { x, y, z, r, label, use(ctx) }
  const foot = [];                                          // footprints [name, x0, z0, x1, z1, level] for checkClear()
  const fp = (name, x0, z0, x1, z1, lv = 1) => foot.push([name, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), lv]);
  const env = { raceScreen: null, toast: null, sleep: null, clockHour: null, weekend: null, charge: null, owns: null, give: null, openOrders: null, dayCycle: 1600 };
  const say = (m, t = 5000) => env.toast && env.toast(m, t);
  passEnv = env;

  // ---------------- outside: the tower, the podium, the forecourt (always drawn)
  const out = level(root, 'outside');
  {
    const CB = new CityBatch();
    // the tower's glass, warm-tinted, Levels 2 to 20, and its limestone frame: corner piers, a fin every 3.2 m, a band each floor
    const th = ROOF - levelY(2);
    CB.facade('glass', 1, T0.x1 - T0.x0, th, T0.z1 - T0.z0, CX, levelY(2), CZ, { tint: 0xf2e6cf, roof: null });
    root.add(CB.build());
    const w = T0.x1 - T0.x0, d = T0.z1 - T0.z0, ym = (levelY(2) + ROOF) / 2;
    for (const [x, z] of [[T0.x0, T0.z0], [T0.x1, T0.z0], [T0.x0, T0.z1], [T0.x1, T0.z1]]) out.box(1.6, th + 1.2, 1.6, C.stone, x, ym + 0.6, z);
    for (let x = T0.x0 + 3.2; x < T0.x1 - 1; x += 3.2) for (const z of [T0.z0 - 0.15, T0.z1 + 0.15]) out.box(0.35, th, 0.5, C.stone, x, ym, z);
    for (let z = T0.z0 + 3.2; z < T0.z1 - 1; z += 3.2) for (const x of [T0.x0 - 0.15, T0.x1 + 0.15]) out.box(0.5, th, 0.35, C.stone, x, ym, z);
    for (let n = 2; n <= TOP + 1; n++) { const y = levelY(n) - 0.15; out.box(w + 0.7, 0.3, 0.7, C.stoneDk, CX, y, T0.z0); out.box(w + 0.7, 0.3, 0.7, C.stoneDk, CX, y, T0.z1); out.box(0.7, 0.3, d + 0.7, C.stoneDk, T0.x0, y, CZ); out.box(0.7, 0.3, d + 0.7, C.stoneDk, T0.x1, y, CZ); }
    // the crown: a stone parapet, a recessed lantern of glass (the plant room), and the name on all four sides, lit at night
    out.box(w + 1.6, 2.4, d + 1.6, C.stone, CX, ROOF + 1.2, CZ);
    out.box(w - 6, 4.5, d - 6, C.stoneDk, CX, ROOF + 2.25 + 2.2, CZ);
    out.glow.push({ geo: B(w - 5.6, 0.3, d - 5.6), color: 0xfff1d0, x: CX, y: ROOF + 6.6, z: CZ });
    const lg = logoTex('#17181b', '#e6c66a', 1024, 256);
    for (const [x, z, ry, len] of [[CX, T0.z0 - 0.82, Math.PI, 20], [CX, T0.z1 + 0.82, 0, 20], [T0.x0 - 0.82, CZ, -Math.PI / 2, 14], [T0.x1 + 0.82, CZ, Math.PI / 2, 14]]) board(root, lg, len, len / 4, x, ROOF + 1.2, z, ry);
    // a red light on the top for aircraft (the city's beacons blink with setCityNight)
    out.glow.push({ geo: ball(0.35), color: 0xff3020, x: CX, y: ROOF + 7.1, z: CZ });
    // the podium: limestone, 6 m, a cornice; glass storefronts north (the way in) and south (the restaurant over the lake)
    const PH = LOBBY_H, py = FY;
    out.box(P0.x1 - P0.x0 + 1.2, 0.6, P0.z1 - P0.z0 + 1.2, C.stone, CX, py + PH + 0.3, (P0.z0 + P0.z1) / 2);     // the roof slab and cornice
    out.box(P0.x1 - P0.x0 + 0.4, 0.3, P0.z1 - P0.z0 + 0.4, C.stoneDk, CX, py + PH + 0.75, (P0.z0 + P0.z1) / 2);
    out.box(P0.x1 - P0.x0 + 2, 0.28, P0.z1 - P0.z0 + 2, C.stoneDk, CX, G + 0.14, (P0.z0 + P0.z1) / 2);           // the plinth the podium stands on
    // a roof garden on the podium round the tower: lawn and planters (seen from the rooms above)
    out.box(P0.x1 - P0.x0 - 2, 0.12, P0.z1 - P0.z0 - 2, 0x6f9a4f, CX, py + PH + 0.95, (P0.z0 + P0.z1) / 2);
    for (let k = 0; k < 14; k++) { const x = P0.x0 + 3 + k * 4.2; for (const z of [P0.z0 + 2.4, P0.z1 - 2.4]) { out.box(2.6, 0.6, 1.1, C.stoneDk, x, py + PH + 1.3, z); out.geo(new THREE.IcosahedronGeometry(0.7, 0), C.plant, x, py + PH + 1.9, z); } }
    // the forecourt: paving, two planters, the canopy over the doors, flags
    out.box(30, 0.04, 3, 0xd9d1c0, CX, G + 0.3, 672.5);
    for (const x of [CX - 9, CX + 9]) { out.box(4, 0.7, 1.4, C.stone, x, G + 0.65, 672.4); out.geo(new THREE.IcosahedronGeometry(0.75, 1), C.plant, x - 1, G + 1.4, 672.4); out.geo(new THREE.IcosahedronGeometry(0.75, 1), C.plant, x + 1, G + 1.4, 672.4); addBlocker(x, 672.4, 0, 2.0, 0.7, G + 1.0); fp('planter', x - 2, 671.7, x + 2, 673.1); }
    out.box(12, 0.35, 5.4, C.black, CX, FY + 4.4, 673.2);                                    // the canopy (out over the forecourt, not the street)
    out.glow.push({ geo: B(11.4, 0.04, 5.0), color: 0xfff0cf, x: CX, y: FY + 4.21, z: 673.2 });
    board(root, logoTex(), 10, 2.5 * 0.55, CX, FY + 5.15, 670.48, Math.PI);
    out.box(10.4, 1.5, 0.12, C.black, CX, FY + 5.15, 670.55);
    for (const x of [CX - 5.6, CX + 5.6]) { out.geo(CY(0.06, 0.06, 3.9, 10), C.brass, x, FY + 1.95, 671.3); addBlocker(x, 671.3, 0, 0.12, 0.12, FY + 4.2); fp('canopy post', x - 0.1, 671.2, x + 0.1, 671.4); }
    for (const [k, x] of [[0, CX - 14], [1, CX + 14]]) { out.geo(CY(0.05, 0.07, 9, 10), 0xdddddd, x, G + 4.5, 672); out.box(0.03, 1.2, 1.9, [0xb22234, 0x17181b][k], x, G + 8.3, 672.98); addBlocker(x, 672, 0, 0.12, 0.12, G + 9); fp('flag pole', x - 0.1, 671.9, x + 0.1, 672.1); }
    // the drivers' shuttle stop on the forecourt
    { const x = CX + 13, z = 672.0; out.geo(CY(0.05, 0.05, 2.6, 8), C.black, x, G + 1.3, z); board(root, wordsTex(['DRIVERS\' SHUTTLE', 'to TX Speedway · 7:30 AM (Sunday 7:00)'], { w: 512, h: 256, bg: '#c8102e', fg: '#ffffff' }), 1.0, 0.5, x, G + 2.4, z - 0.03, Math.PI); out.box(1.04, 0.54, 0.04, C.black, x, G + 2.4, z + 0.01); addBlocker(x, z, 0, 0.1, 0.1, G + 2.7); fp('shuttle sign', x - 0.1, z - 0.1, x + 0.1, z + 0.1); }
    // the doorman under the canopy
    rigPerson(out.g, { shirt: C.black, pants: C.black, skin: SKIN[2], hair: HAIR[0], shoes: 0x111111, hatStyle: 'cap', hatColor: C.black, shortSleeve: false }, CX - 3.6, G + 0.3, 672.6, Math.PI);
    fp('doorman', CX - 3.9, 672.3, CX - 3.3, 672.9);
    addLamp(CX, FY + 4.1, 673.2, { ground: G + 0.3 });
    out.finish();
  }

  // ---------------- the lobby floor: walls, reception, concierge, lifts, mail room, LAKESIDE, the lobby lounge
  const lob = level(root, 'lobby');
  const lobbyCrowd = [], breakfastCrowd = [];
  const breakfastG = new THREE.Group(); lob.g.add(breakfastG);
  {
    const y = FY, H = LOBBY_H, zm = (P0.z0 + P0.z1) / 2, W = P0.x1 - P0.x0, D = P0.z1 - P0.z0;
    addInterior(CX, zm, 0, W / 2 - 0.2, D / 2 - 0.2, y, y + H - 0.1);
    // floor: cream marble with a darker border and a compass star in front of the lifts
    lob.box(W, 0.3, D, C.marble, CX, y - 0.15, zm);
    lob.box(W - 1.2, 0.02, D - 1.2, C.marbleDk, CX, y + 0.005, zm); lob.box(W - 1.8, 0.02, D - 1.8, C.marble, CX, y + 0.012, zm);
    lob.geo(CY(3.2, 3.2, 0.02, 40), C.marbleDk, CX, y + 0.02, 680); lob.geo(CY(2.9, 2.9, 0.02, 40), C.cream, CX, y + 0.027, 680);
    for (let k = 0; k < 8; k++) lob.geo(B(0.3, 0.02, 2.6), k % 2 ? C.gold : C.walnut, CX + Math.sin(k * Math.PI / 4) * 1.2, y + 0.034, 680 + Math.cos(k * Math.PI / 4) * 1.2, k * Math.PI / 4);
    lob.ceil.push({ geo: B(W - 0.4, 0.04, D - 0.4), color: 0xf3ede2, x: CX, y: y + H - 0.04, z: zm });
    // the walls: glass on the street (doors in the middle) and on the lake, stone at the ends
    const gx0 = CX - 2.2, gx1 = CX + 2.2;
    for (const [a, b] of [[P0.x0, gx0], [gx1, P0.x1]]) {
      lob.glass.push({ geo: B(b - a, H - 0.4, 0.05), color: 0xffffff, x: (a + b) / 2, y: y + (H - 0.4) / 2, z: P0.z0 });
      for (let x = a; x <= b + 0.01; x += 2.4) lob.box(0.14, H, 0.2, C.black, x, y + H / 2, P0.z0);
      addBlocker((a + b) / 2, P0.z0, 0, (b - a) / 2, 0.2, y + H, G - 1);
    }
    lob.box(4.4, H - 3.0, 0.3, C.black, CX, y + 3.0 + (H - 3.0) / 2, P0.z0);              // over the doors
    for (const x of [gx0 + 0.55, gx1 - 0.55]) lob.glass.push({ geo: B(1.0, 2.8, 0.04), color: 0xffffff, x, y: y + 1.4, z: P0.z0 - 0.6 });   // the doors stand open
    lob.box(4.4, 0.03, 3, 0x6b2730, CX, y + 0.02, P0.z0 + 1.6);                            // a mat in the doorway
    windowWall(lob, P0.x0, P0.z1, P0.x1, P0.z1, y, H, C.stone, { sill: 0.1, head: H - 0.6, bay: 2.4, mullion: C.black });
    wall(lob, P0.x0, P0.z0, P0.x0, P0.z1, y, H, C.stone, [], { t: 0.4 });
    wall(lob, P0.x1, P0.z0, P0.x1, P0.z1, y, H, C.stone, [], { t: 0.4 });
    for (let z = P0.z0 + 4; z < P0.z1 - 2; z += 5) for (const x of [P0.x0 + 0.22, P0.x1 - 0.22]) lob.glow.push({ geo: B(0.05, 0.5, 0.3), color: 0xffe6b0, x, y: y + 2.6, z });   // wall lights
    fp('podium', P0.x0, P0.z0, P0.x1, P0.z1);
    // chandeliers: brass rings with lit drops
    for (const [x, z] of [[CX - 12, 680], [CX + 12, 680], [CX, 680]]) {
      lob.geo(new THREE.TorusGeometry(1.1, 0.04, 8, 32).rotateX(Math.PI / 2), C.brass, x, y + H - 1.4, z);
      lob.geo(CY(0.02, 0.02, 1.2, 6), C.brass, x, y + H - 0.7, z);
      for (let k = 0; k < 12; k++) lob.glow.push({ geo: ball(0.08, 8, 6), color: 0xfff1cf, x: x + Math.cos(k * 0.52) * 1.1, y: y + H - 1.55, z: z + Math.sin(k * 0.52) * 1.1 });
      addLamp(x, y + H - 1.6, z, { floor: y });
    }
    // ---- the lift core: three lifts on its north face, brass doors, the floor numbers over them
    lob.box(CORE.x1 - CORE.x0, H, 6, C.stone, CX, y + H / 2, 689);
    addBlocker(CX, 689, 0, 4.05, 3.05, y + H, G - 1); fp('lift core', CORE.x0, 686, CORE.x1, 692);
    for (const x of [CX - 2.6, CX, CX + 2.6]) {
      lob.box(1.3, 2.3, 0.06, C.brass, x, y + 1.15, 685.97); lob.box(0.02, 2.3, 0.07, 0x5a4a2a, x, y + 1.15, 685.96);
      lob.box(1.6, 0.12, 0.1, C.walnut, x, y + 2.42, 685.95);
      lob.glow.push({ geo: B(0.5, 0.14, 0.03), color: 0xffd27a, x, y: y + 2.7, z: 685.93 });
    }
    board(lob.g, wordsTex(['LIFTS', 'All floors · Level 16 Residences · Level 18 Drivers\' Floor · Level 20 F1 Lounge'], { w: 1536, h: 256, sizes: [86, 40] }), 6.4, 1.06, CX, y + 4.1, 685.94, Math.PI);
    // the race weekend banner over the lifts, and the board of where the drivers are
    board(lob.g, wordsTex(['OFFICIAL DRIVERS\' HOTEL', 'UNITED STATES GRAND PRIX · CIRCUIT OF THE AMERICAS'], { w: 2048, h: 256, bg: '#c8102e', fg: '#ffffff', sizes: [110, 56] }), 7.8, 0.98, CX, y + 5.25, 685.93, Math.PI);
    // ---- reception (west of the doors) and the concierge (east)
    const recX = 1933.5;
    lob.box(1.1, 1.1, 8, C.walnut, recX, y + 0.55, 681); lob.box(1.3, 0.06, 8.2, C.marble, recX, y + 1.13, 681);
    lob.box(0.04, 0.8, 7.6, C.gold, recX + 0.56, y + 0.55, 681);
    addBlocker(recX, 681, 0, 0.65, 4.1, y + 1.2); fp('reception desk', recX - 0.65, 677, recX + 0.65, 685);
    lob.box(0.3, 3.2, 9, C.walnut, P0.x0 + 0.5, y + 1.6, 681);
    board(lob.g, logoTex('#5a3b26', '#e6c66a', 1024, 256), 6, 1.5, P0.x0 + 0.66, y + 2.3, 681, Math.PI / 2);
    for (const [k, z] of [[0, 679], [1, 683]]) crowdPerson(lobbyCrowd, STAFF(SKIN[k * 2], HAIR[k]), recX - 1.2, y, z, Math.PI / 2);
    amenities.push({ x: recX + 1.2, z: 681, y, r: 3.2, label: '🛎️ Press E — reception', use: () => say(`🛎️ "Welcome home! You live in Apartment ${HOME.apt} on Level ${HOME.level}. The lifts are straight ahead. Your parcels wait in the Mail Room (past the lifts, on the right), breakfast is at Lakeside from 6:30, and the F1 Lounge is on Level 20."`, 9000) });
    const conX = 1976.5;
    lob.box(1.1, 1.1, 5, C.walnut, conX, y + 0.55, 681); lob.box(1.3, 0.06, 5.2, C.marble, conX, y + 1.13, 681);
    addBlocker(conX, 681, 0, 0.65, 2.6, y + 1.2); fp('concierge desk', conX - 0.65, 678.4, conX + 0.65, 683.6);
    board(lob.g, wordsTex(['CONCIERGE'], { w: 512, h: 128 }), 2.0, 0.5, conX - 0.57, y + 0.7, 681, -Math.PI / 2);
    crowdPerson(lobbyCrowd, STAFF(SKIN[1], HAIR[3]), conX + 1.2, y, 681, -Math.PI / 2);
    amenities.push({ x: conX - 1.2, z: 681, y, r: 3.0, label: '🗝️ Press E — the concierge (order a Paddock Pass)', use: () => { say('🗝️ "Paddock passes, team shirts, caps, models: order them on your phone in 📦 Orders, and they come to the Mail Room. I have opened it for you."', 7000); if (env.openOrders) env.openOrders(); } });
    // ---- the lobby lounge: sofas, armchairs, flowers, guests
    flowers(lob, CX - 9, y, 682); addBlocker(CX - 9, 682, 0, 0.95, 0.95, y + 1.6); fp('flowers', CX - 9.9, 681.1, CX - 8.1, 682.9);
    flowers(lob, CX + 9, y, 682); addBlocker(CX + 9, 682, 0, 0.95, 0.95, y + 1.6); fp('flowers', CX + 8.1, 681.1, CX + 9.9, 682.9);
    for (const [x0, z0] of [[1940, 691], [1971, 704.5]]) {
      sofa(lob, x0, y, z0 - 1.6, 0); sofa(lob, x0, y, z0 + 1.6, Math.PI); armchair(lob, x0 - 2.0, y, z0, Math.PI / 2); armchair(lob, x0 + 2.0, y, z0, -Math.PI / 2);
      lob.box(1.6, 0.4, 0.8, C.walnut, x0, y + 0.2, z0); lob.geo(ball(0.12), 0xe8b4c0, x0 + 0.3, y + 0.5, z0);
      addBlocker(x0, z0, 0, 2.45, 2.1, y + 0.9); fp('lobby lounge', x0 - 2.45, z0 - 2.1, x0 + 2.45, z0 + 2.1);
      crowdPerson(lobbyCrowd, guestLook(rng), x0 - 0.5, y, z0 - 1.7, 0, true); crowdPerson(lobbyCrowd, guestLook(rng), x0 + 2.0, y, z0, -Math.PI / 2, true);
    }
    for (const [x, z] of [[P0.x0 + 1.2, 676], [P0.x1 - 1.2, 676], [P0.x0 + 1.2, 688], [P0.x1 - 1.2, 688], [CX - 5, 685.4], [CX + 5, 685.4]]) { plant(lob, x, y, z); addBlocker(x, z, 0, 0.3, 0.3, y + 1.6); fp('plant', x - 0.3, z - 0.3, x + 0.3, z + 0.3); }
    // guests: checking in, waiting with suitcases, crossing to the lifts
    for (const [x, z, f] of [[recX + 1.0, 679.6, -Math.PI / 2], [recX + 1.1, 682.6, -Math.PI / 2], [recX + 2.0, 682.4, -Math.PI / 2], [CX + 3, 683.4, Math.PI], [CX - 2.6, 683.6, Math.PI], [1946, 678, 0.4], [1966, 690, -1.2], [1962, 677, 2.6]]) {
      crowdPerson(lobbyCrowd, guestLook(rng), x, y, z, f); fp('guest', x - 0.3, z - 0.3, x + 0.3, z + 0.3);
    }
    for (const [x, z] of [[recX + 2.6, 682.0], [CX + 3.6, 683.0], [1946.6, 678.5]]) { lob.box(0.45, 0.65, 0.26, [C.navy, 0x8a2432, C.black][Math.floor(rng() * 3)], x, y + 0.36, z); lob.box(0.03, 0.4, 0.03, C.steel, x, y + 0.9, z); addBlocker(x, z, 0, 0.25, 0.15, y + 0.7); }
    // ---- the drivers' board in front of the lifts: where the drivers are (redrawn as the day goes on)
    const dbX = CX + 4.6, dbZ = 680;
    lob.box(0.12, 2.4, 0.12, C.brass, dbX - 0.8, y + 1.2, dbZ); lob.box(0.12, 2.4, 0.12, C.brass, dbX + 0.8, y + 1.2, dbZ);
    lob.box(1.8, 1.25, 0.08, C.black, dbX, y + 1.75, dbZ);
    addBlocker(dbX, dbZ, 0, 0.95, 0.15, y + 2.5); fp('drivers board', dbX - 0.95, dbZ - 0.15, dbX + 0.95, dbZ + 0.15);
    var driversBoard = canvasTex(640, 448, () => {});
    board(lob.g, driversBoard, 1.7, 1.19, dbX, y + 1.75, dbZ - 0.045, Math.PI);
    board(lob.g, driversBoard, 1.7, 1.19, dbX, y + 1.75, dbZ + 0.045, 0);
    amenities.push({ x: dbX, z: dbZ - 1.2, y, r: 2.0, label: '🏁 Press E — where are the drivers?', use: () => say(driversWords(), 8000) });
    // ---- the MAIL ROOM: east side, a counter, a clerk, the residents' lockers and parcel shelves
    const MR = { x0: 1972, x1: P0.x1 - 0.2, z0: 690, z1: 700 };
    wall(lob, MR.x0, MR.z0, MR.x0, MR.z1, y, 3.6, C.stone, [[3.6, 5.6]]);
    wall(lob, MR.x0, MR.z0, MR.x1, MR.z0, y, 3.6, C.stone);
    wall(lob, MR.x0, MR.z1, MR.x1, MR.z1, y, 3.6, C.stone);
    lob.box(MR.x1 - MR.x0, 0.2, MR.z1 - MR.z0, C.stoneDk, (MR.x0 + MR.x1) / 2, y + 3.7, (MR.z0 + MR.z1) / 2);
    lob.ceil.push({ geo: B(MR.x1 - MR.x0 - 0.4, 0.03, MR.z1 - MR.z0 - 0.4), color: 0xf7f2e8, x: (MR.x0 + MR.x1) / 2, y: y + 3.58, z: (MR.z0 + MR.z1) / 2 });
    board(lob.g, wordsTex(['MAIL ROOM', 'Residents\' parcels and deliveries'], { w: 1024, h: 256, sizes: [96, 44] }), 2.8, 0.7, MR.x0 - 0.12, y + 3.0, 694.6, -Math.PI / 2);
    // the lockers along the back wall: brass doors, one with 44 on it
    const lockTex = canvasTex(1024, 512, (g, w, h) => {
      g.fillStyle = '#8a6d3b'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
        const x = i * w / 8, yy = j * h / 4, n = 1 + j * 8 + i + (j > 1 ? 8 : 0) + (j > 0 ? 32 : 0);   // rows: 1-8, 41-48 (Level 16), 49-56, …
        g.fillStyle = n === HOME.apt ? '#f2d27a' : '#c9a45a'; g.fillRect(x + 6, yy + 6, w / 8 - 12, h / 4 - 12);
        g.fillStyle = n === HOME.apt ? '#c8102e' : '#3a2a14'; g.font = 'bold 26px Georgia'; g.textAlign = 'center'; g.fillText(String(n), x + w / 16, yy + 36);
        g.fillRect(x + w / 16 - 10, yy + h / 4 - 30, 20, 6);
      }
    });
    board(lob.g, lockTex, 7.0, 3.0, MR.x1 - 0.25, y + 1.6, 695, -Math.PI / 2, false);
    lob.box(0.3, 3.2, 7.4, 0x5a4a2a, MR.x1 - 0.1, y + 1.6, 695);
    // parcel shelves and parcels
    for (let k = 0; k < 3; k++) { lob.box(0.6, 0.04, 3.4, C.walnut, MR.x0 + 3.0 + k * 0, y + 0.5 + k * 0.6, 691.5); }
    lob.box(0.6, 1.8, 0.05, C.walnut, MR.x0 + 3.0, y + 0.9, 689.85); lob.box(0.6, 1.8, 0.05, C.walnut, MR.x0 + 3.0, y + 0.9, 693.15);
    for (let k = 0; k < 9; k++) lob.box(0.3 + (k % 3) * 0.1, 0.22 + (k % 2) * 0.12, 0.35 + (k % 4) * 0.08, [0xb38a5a, 0xc89c64, 0xd9c7a0, 0x8a6d3b][k % 4], MR.x0 + 3.0, y + 0.64 + Math.floor(k / 3) * 0.6, 690.5 + (k % 3) * 1.0);
    addBlocker(MR.x0 + 3.0, 691.5, 0, 0.35, 1.75, y + 1.8); fp('parcel shelves', MR.x0 + 2.65, 689.75, MR.x0 + 3.35, 693.25);
    // the counter, across the middle of the room, and the clerk behind it
    const cnX = 1979.4;
    lob.box(0.9, 1.05, 4.2, C.walnut, cnX, y + 0.525, 696.6); lob.box(1.1, 0.06, 4.4, C.marble, cnX, y + 1.08, 696.6);
    addBlocker(cnX, 696.6, 0, 0.55, 2.2, y + 1.1); fp('mail counter', cnX - 0.55, 694.4, cnX + 0.55, 698.8);
    crowdPerson(lobbyCrowd, { shirt: 0x2f4f3f, pants: 0x23262a, skin: SKIN[3], hair: HAIR[1], shoes: 0x111111, shortSleeve: false }, cnX + 1.3, y, 696.6, -Math.PI / 2);
    // parcels waiting on the counter (one per parcel that has come for you, up to six)
    var counterParcels = [];
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(B(0.34, 0.2 + (k % 2) * 0.1, 0.28), new THREE.MeshLambertMaterial({ color: k === 0 ? 0xc8102e : 0xc89c64 })); m.position.set(cnX + 0.05, y + 1.2 + (k % 2) * 0.05, 695.0 + k * 0.62); m.visible = false; lob.g.add(m); counterParcels.push(m); }
    amenities.push({ x: cnX - 1.2, z: 696.6, y, r: 2.4, get label() { const n = arrived().length, w = waiting().length; return n ? `📦 Press E — collect ${n} parcel${n > 1 ? 's' : ''} for Apartment ${HOME.apt}` : w ? `📦 Mail Room — ${w} parcel${w > 1 ? 's are' : ' is'} on the way (E)` : '📦 Press E — Mail Room: anything for Apartment 44?'; }, use: (ctx) => collect(ctx) });
    // ---- LAKESIDE: the breakfast restaurant along the glass over the lake
    const R0 = { x0: P0.x0 + 0.2, x1: 1966, z0: 698, z1: P0.z1 - 0.2 };
    wall(lob, R0.x0, R0.z0, R0.x1, R0.z0, y, 3.8, C.stone, [[11, 14.5], [27.5, 31]]);
    wall(lob, R0.x1, R0.z0, R0.x1, R0.z1, y, 3.8, C.stone, [[5.5, 8.5]]);
    board(lob.g, wordsTex(['LAKESIDE', 'Breakfast 6:30 – 11:00 AM'], { w: 1024, h: 256, bg: '#f4efe4', fg: '#5a3b26', sizes: [100, 46] }), 3.0, 0.75, R0.x0 + 12.75, y + 3.0, R0.z0 - 0.12, Math.PI);
    lob.box(R0.x1 - R0.x0, 0.03, R0.z1 - R0.z0, 0x8a6a4a, (R0.x0 + R0.x1) / 2, y + 0.02, (R0.z0 + R0.z1) / 2);      // a wooden floor
    // the buffet along the inside of the wall: cold (fruit, pastries) and hot (pancakes, eggs), juice
    const buf = [[R0.x0 + 2.5, 8, 'cold'], [R0.x0 + 16.5, 8, 'hot']];
    for (const [bx, len, kind] of buf) {
      const bz = R0.z0 + 0.9, mx = bx + len / 2;
      lob.box(len, 0.95, 0.9, C.walnut, mx, y + 0.475, bz); lob.box(len + 0.1, 0.05, 1.0, C.marble, mx, y + 0.97, bz);
      lob.glass.push({ geo: B(len, 0.03, 0.6), color: 0xffffff, x: mx, y: y + 1.45, z: bz }); lob.box(0.04, 0.5, 0.04, C.brass, bx + 0.1, y + 1.2, bz); lob.box(0.04, 0.5, 0.04, C.brass, bx + len - 0.1, y + 1.2, bz);
      for (let k = 0; k < Math.floor(len / 0.8); k++) {
        const fx = bx + 0.45 + k * 0.8;
        lob.box(0.6, 0.07, 0.45, C.steel, fx, y + 1.03, bz);
        const food = kind === 'cold' ? [0xd4344e, 0xf6d26b, 0x7fb24a, 0xe89a3c, 0xd9a56a][k % 5] : [0xe8c27a, 0xf6e27a, 0x8a4a2a, 0xd9a56a, 0xf2f0e6][k % 5];
        for (let q = 0; q < 5; q++) lob.geo(ball(0.07, 8, 5), food, fx - 0.2 + q * 0.1, y + 1.09, bz + (q % 2 ? 0.08 : -0.08));
      }
      addBlocker(mx, bz, 0, len / 2 + 0.05, 0.5, y + 1.1, G - 1); fp('buffet', bx, bz - 0.5, bx + len, bz + 0.5);
    }
    // the juice and coffee station by the east wall
    { const jx = R0.x1 - 0.7, jz = 704; lob.box(0.9, 0.95, 3, C.walnut, jx, y + 0.475, jz); lob.box(1.0, 0.05, 3.1, C.marble, jx, y + 0.97, jz);
      for (const [k, col] of [[0, 0xf2932e], [1, 0xd4344e], [2, 0xf6e27a]]) lob.geo(CY(0.13, 0.13, 0.42, 14), col, jx, y + 1.2, jz - 0.9 + k * 0.45);
      lob.box(0.45, 0.55, 0.4, C.steel, jx, y + 1.27, jz + 0.9); addBlocker(jx, jz, 0, 0.5, 1.55, y + 1.1); fp('juice bar', jx - 0.5, jz - 1.55, jx + 0.5, jz + 1.55); }
    // tables for two and four, white cloths, chairs, set places
    var tableSpots = [];
    const rows = [701.6, 704.8, 708.2];
    for (const tz of rows) for (let tx = R0.x0 + 2.4; tx < R0.x1 - 2.6; tx += 4.2) {
      if (tz === rows[2] && tx > 1941 && tx < 1955) continue;                   // the drivers' long table goes here
      lob.geo(CY(0.55, 0.55, 0.04, 22), C.linen, tx, y + 0.75, tz); lob.geo(CY(0.56, 0.5, 0.25, 22), C.linen, tx, y + 0.62, tz); lob.geo(CY(0.05, 0.05, 0.5, 8), C.brass, tx, y + 0.25, tz);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.3, cx = tx + Math.sin(a) * 0.85, cz = tz + Math.cos(a) * 0.85; chair(lob, cx, y, cz, a + Math.PI); lob.geo(CY(0.12, 0.12, 0.015, 16), C.white, tx + Math.sin(a) * 0.36, y + 0.775, tz + Math.cos(a) * 0.36); }
      lob.geo(CY(0.03, 0.04, 0.16, 8), 0xcfe3f2, tx, y + 0.85, tz); lob.geo(ball(0.05, 6, 4), 0xd4344e, tx, y + 0.95, tz);
      addBlocker(tx, tz, 0, 0.62, 0.62, y + 0.8); fp('table', tx - 1.2, tz - 1.2, tx + 1.2, tz + 1.2);
      tableSpots.push({ x: tx, z: tz });
    }
    // breakfast guests at some tables (only drawn during breakfast)
    tableSpots.forEach((t, i) => { if (i % 3 === 1) return; for (let k = 0; k < (i % 2 ? 1 : 2); k++) { const a = k * Math.PI / 2 + 0.3; crowdPerson(breakfastCrowd, guestLook(rng), t.x + Math.sin(a) * 0.85, y, t.z + Math.cos(a) * 0.85, a + Math.PI, true); } });
    // the drivers' long table, by the window: a reserved card and a team-colour runner
    { const lx = 1948, lz = rows[2] + 0.2;
      lob.box(7.2, 0.05, 1.2, C.linen, lx, y + 0.76, lz); lob.box(7.2, 0.02, 0.3, C.red, lx, y + 0.79, lz); for (const sx of [-3.4, 3.4]) for (const sz of [-0.5, 0.5]) lob.box(0.08, 0.74, 0.08, C.walnut, lx + sx, y + 0.37, lz + sz);
      for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { chair(lob, lx - 3 + k * 1.2, y, lz + sd * 0.95, sd < 0 ? 0 : Math.PI); lob.geo(CY(0.12, 0.12, 0.015, 16), C.white, lx - 3 + k * 1.2, y + 0.79, lz + sd * 0.35); }
      board(lob.g, wordsTex(['RESERVED', 'F1 Drivers'], { w: 512, h: 256, bg: '#f4efe4', fg: '#c8102e' }), 0.3, 0.15, lx, y + 0.9, lz, 0, false);
      addBlocker(lx, lz, 0, 3.65, 0.65, y + 0.8); fp('drivers table', lx - 3.7, lz - 1.3, lx + 3.7, lz + 1.3);
      env.drvTable = { x: lx, z: lz };
    }
    // the hostess, and the breakfast itself (E at her stand)
    { const hx = R0.x0 + 12.75, hz = R0.z0 + 2.1;
      lob.box(0.8, 1.15, 0.5, C.walnut, hx + 2.6, y + 0.575, hz - 0.3); addBlocker(hx + 2.6, hz - 0.3, 0, 0.45, 0.3, y + 1.2); fp('host stand', hx + 2.15, hz - 0.6, hx + 3.05, hz);
      crowdPerson(lobbyCrowd, { shirt: C.white, pants: C.black, skin: SKIN[0], hair: HAIR[2], shoes: 0x111111, dress: true }, hx + 3.4, y, hz - 0.3, -Math.PI / 2);
      amenities.push({ x: hx + 1.6, z: hz - 0.4, y, r: 2.6, get label() { return breakfastOpen() ? '🥞 Press E — breakfast at Lakeside (free for residents)' : '🥞 Lakeside — breakfast is 6:30 to 11:00 AM'; }, use: (ctx) => breakfast(ctx) });
      for (const b of buf) amenities.push({ x: b[0] + b[1] / 2, z: R0.z0 + 1.9, y, r: 2.4, get label() { return breakfastOpen() ? `🍳 Press E — help yourself at the ${b[2]} buffet` : `🍳 The ${b[2]} buffet opens at 6:30 AM`; }, use: (ctx) => breakfast(ctx, b[2]) });
    }
    addLamp(1945, y + 3.5, 704, { floor: y }); addLamp(1930, y + 3.5, 704, { floor: y }); addLamp(1960, y + 3.5, 704, { floor: y });
    // a plate in front of you after you have had breakfast (moves to the table you sat at)
    var myPlate = new THREE.Group();
    { const pm = new THREE.MeshLambertMaterial({ color: 0xffffff }); const p = new THREE.Mesh(CY(0.14, 0.14, 0.02, 20), pm); myPlate.add(p);
      for (const [dx, dz, c, r] of [[0, 0, 0xe8c27a, 0.09], [-0.05, 0.05, 0xf6e27a, 0.05], [0.06, -0.04, 0xd4344e, 0.035], [0.07, 0.05, 0x3b5fd4, 0.03]]) { const b = new THREE.Mesh(ball(r, 8, 5), new THREE.MeshLambertMaterial({ color: c })); b.position.set(dx, 0.02, dz); b.scale.y = 0.45; myPlate.add(b); }
      const j = new THREE.Mesh(CY(0.035, 0.03, 0.12, 10), new THREE.MeshLambertMaterial({ color: 0xf2932e })); j.position.set(0.2, 0.06, 0.06); myPlate.add(j);
      myPlate.visible = false; lob.g.add(myPlate); }
    flush(lob, lobbyCrowd);
    const bc = new THREE.Mesh(mergeColored(breakfastCrowd), PART_MAT); bc.castShadow = true; breakfastG.add(bc); breakfastCrowd.length = 0;
    lob.finish();
  }

  // ---------------- the upper floors: the shared shell of a floor (slabs, outer walls with windows, core, corridor)
  function floorShell(n, name, o = {}) {
    const L = level(root, name), y = levelY(n);
    L.n = n; L.y = y;
    L.g.visible = false;
    addInterior(CX, CZ, 0, (T0.x1 - T0.x0) / 2 - 0.3, (T0.z1 - T0.z0) / 2 - 0.3, y, y + CEIL);
    L.box(T0.x1 - T0.x0 - 0.2, 0.3, T0.z1 - T0.z0 - 0.2, 0x8a8a86, CX, y - 0.15, CZ);
    L.ceil.push({ geo: B(T0.x1 - T0.x0 - 0.6, 0.04, T0.z1 - T0.z0 - 0.6), color: o.ceil ?? 0xf6f1e6, x: CX, y: y + CEIL - 0.02, z: CZ });
    const ix0 = T0.x0 + 0.3, ix1 = T0.x1 - 0.3, iz0 = T0.z0 + 0.3, iz1 = T0.z1 - 0.3, wc = o.wall ?? C.cream;
    windowWall(L, ix0, iz0, ix1, iz0, y, CEIL, wc); windowWall(L, ix0, iz1, ix1, iz1, y, CEIL, wc);
    windowWall(L, ix0, iz0, ix0, iz1, y, CEIL, wc); windowWall(L, ix1, iz0, ix1, iz1, y, CEIL, wc);
    // the lift core and its three brass doors facing the corridor
    L.box(CORE.x1 - CORE.x0, CEIL, CORE.z1 - CORE.z0, C.stone, CX, y + CEIL / 2, (CORE.z0 + CORE.z1) / 2);
    addBlocker(CX, (CORE.z0 + CORE.z1) / 2, 0, (CORE.x1 - CORE.x0) / 2 + 0.05, (CORE.z1 - CORE.z0) / 2 + 0.05, y + CEIL, y - 0.2);
    for (const x of [CX - 2.6, CX, CX + 2.6]) { L.box(1.3, 2.3, 0.06, C.brass, x, y + 1.15, CORE.z1 + 0.03); L.box(0.02, 2.3, 0.07, 0x5a4a2a, x, y + 1.15, CORE.z1 + 0.04); L.glow.push({ geo: B(0.5, 0.14, 0.03), color: 0xffd27a, x, y: y + 2.6, z: CORE.z1 + 0.06 }); }
    board(L.g, wordsTex([`LEVEL ${n}`, o.sub || ''], { w: 1024, h: 256, sizes: [96, 44] }), 2.4, 0.6, CX + 3.9 + 0.01, y + 1.8, CORE.z1 + 0.03, 0);
    return L;
  }
  // a corridor's two walls along the tower, with doors drawn on them; `open` is a doorway you can walk through
  function corridor(L, doors, carpet = C.carpet, open = []) {
    const y = L.y, ix0 = T0.x0 + 0.3, ix1 = T0.x1 - 0.3;
    L.box(ix1 - ix0, 0.025, COR.z1 - COR.z0, carpet, CX, y + 0.012, (COR.z0 + COR.z1) / 2);
    L.box(ix1 - ix0, 0.026, 0.5, C.gold, CX, y + 0.013, (COR.z0 + COR.z1) / 2);
    const gapsN = [[CORE.x0 - ix0, CORE.x1 - ix0]], gapsS = [];
    for (const d of open) (d.side < 0 ? gapsN : gapsS).push([d.x - 0.8 - ix0, d.x + 0.8 - ix0]);
    wall(L, ix0, COR.z0, ix1, COR.z0, y, CEIL, C.cream, gapsN, { lintel: true });
    wall(L, ix0, COR.z1, ix1, COR.z1, y, CEIL, C.cream, gapsS, { lintel: true });
    for (const d of doors) {
      const z = d.side < 0 ? COR.z0 + 0.11 : COR.z1 - 0.11, ry = d.side < 0 ? 0 : Math.PI, f = d.side < 0 ? 1 : -1;
      if (!d.open) { L.box(1.0, 2.2, 0.05, d.col ?? C.walnut, d.x, y + 1.1, z + f * 0.02); L.box(0.04, 0.04, 0.12, C.brass, d.x + 0.38, y + 1.05, z + f * 0.06); }
      L.box(1.2, 2.32, 0.03, C.walnut, d.x, y + 1.16, z);                                // the frame
      board(L.g, wordsTex(d.plate, { w: 512, h: 256, bg: d.bg || '#17181b', fg: d.fg || '#d9b13b', sizes: d.sizes }), 0.5, 0.25, d.x + 0.85, y + 1.55, z + f * 0.03, ry);
      L.glow.push({ geo: B(0.3, 0.05, 0.08), color: 0xffe6b0, x: d.x, y: y + 2.5, z: z + f * 0.05 });
    }
    for (let x = ix0 + 3; x < ix1 - 2; x += 6) L.glow.push({ geo: B(0.6, 0.03, 0.6), color: 0xfff1d6, x, y: y + CEIL - 0.06, z: (COR.z0 + COR.z1) / 2 });
    addLamp(CX - 12, y + 2.9, CZ, { floor: y }); addLamp(CX + 12, y + 2.9, CZ, { floor: y });
  }

  // ---------------- Level 16: the residences, and Apartment 44, your home
  const L16 = floorShell(16, 'level16', { sub: 'Residences' });
  {
    const L = L16, y = L.y;
    const doors = [
      { x: 1942, side: -1, plate: ['41'] }, { x: 1966, side: -1, plate: ['43'] }, { x: 1971, side: -1, plate: ['45'] },
      { x: 1940, side: 1, plate: ['42'] }, { x: CX, side: 1, plate: ['44', 'HOME'], open: true, bg: '#c8102e', fg: '#ffffff', sizes: [120, 60] }, { x: 1968, side: 1, plate: ['46'] },
    ];
    corridor(L, doors, C.carpet, [{ x: CX, side: 1 }]);
    // residents in the corridor: a couple walking to the lift, a housekeeper with her cart
    const crowd = [];
    crowdPerson(crowd, guestLook(rng), 1945, y, 692.2, Math.PI / 2); crowdPerson(crowd, guestLook(rng), 1945.2, y, 691.4, Math.PI / 2);
    crowdPerson(crowd, { shirt: 0xe9e4d8, pants: 0x23262a, skin: SKIN[2], hair: HAIR[0], dress: true }, 1969.5, y, 691.2, -Math.PI / 2);
    L.box(1.2, 1.0, 0.6, C.steel, 1968.2, y + 0.5, 691.1); L.box(1.0, 0.3, 0.45, C.linen, 1968.2, y + 1.15, 691.1); addBlocker(1968.2, 691.1, 0, 0.65, 0.35, y + 1.2, y - 0.2);
    fp('housekeeping cart', 1967.5, 690.7, 1968.9, 691.5, 16);
    flush(L, crowd);
    // a console table with flowers opposite the lifts
    L.box(1.6, 0.8, 0.4, C.walnut, CX - 4.6, y + 0.4, COR.z1 - 0.32); L.geo(CY(0.1, 0.08, 0.3, 12), C.white, CX - 4.6, y + 0.95, COR.z1 - 0.32);
    for (let k = 0; k < 8; k++) L.geo(ball(0.07, 6, 4), [0xf2f2f2, 0xe8b4c0, 0xd4344e][k % 3], CX - 4.6 + Math.sin(k) * 0.12, y + 1.15 + (k % 3) * 0.06, COR.z1 - 0.32 + Math.cos(k) * 0.1);
    addBlocker(CX - 4.6, COR.z1 - 0.32, 0, 0.85, 0.25, y + 1.0, y - 0.2);
    // ----- Apartment 44
    const A = HOME, ax0 = A.x0, ax1 = A.x1, az0 = A.z0, az1 = A.z1;
    wall(L, ax0, az0, ax0, az1, y, CEIL, C.cream, [], { t: 0.25 });
    wall(L, ax1, az0, ax1, az1, y, CEIL, C.cream, [], { t: 0.25 });
    // the bedroom and bathroom behind a partition at x 1957.5; bathroom at the corridor end, bedroom over the lake
    const px = 1957.5;
    wall(L, px, az0, px, az1, y, CEIL, C.cream, [[1.2, 2.6], [4.3, 5.7]], { t: 0.15 });
    wall(L, px, 697.2, ax1, 697.2, y, CEIL, C.cream, [], { t: 0.15 });
    // floors: oak in the living room and bedroom, marble in the bathroom
    L.box(px - ax0, 0.03, az1 - az0, C.oak, (ax0 + px) / 2, y + 0.015, (az0 + az1) / 2);
    L.box(ax1 - px, 0.03, az1 - 697.2, 0x8a6a4a, (px + ax1) / 2, y + 0.015, (697.2 + az1) / 2);
    L.box(ax1 - px, 0.03, 697.2 - az0, C.marble, (px + ax1) / 2, y + 0.015, (az0 + 697.2) / 2);
    L.box(1.5, 0.02, 0.8, C.red, CX, y + 0.035, az0 + 0.6);                                                                   // the doormat
    board(L.g, wordsTex(['WELCOME HOME'], { w: 512, h: 128, bg: '#c8102e', fg: '#ffffff', border: false }), 1.3, 0.32, CX, y + 0.05, az0 + 0.6, 0).rotation.x = -Math.PI / 2;
    // kitchen along the west wall: cabinets, worktop, a fridge, an island with stools
    L.box(0.65, 0.9, 4.5, C.white, ax0 + 0.45, y + 0.45, 696.3); L.box(0.7, 0.04, 4.6, C.black, ax0 + 0.45, y + 0.92, 696.3);
    L.box(0.4, 0.8, 4.5, C.white, ax0 + 0.33, y + 2.0, 696.3);
    L.box(0.75, 2.05, 0.8, 0xd8dadd, ax0 + 0.5, y + 1.02, 699.1); L.box(0.03, 0.6, 0.03, C.steel, ax0 + 0.89, y + 1.3, 698.85);
    L.geo(CY(0.18, 0.18, 0.04, 16), C.black, ax0 + 0.45, y + 0.95, 695.4); L.geo(CY(0.18, 0.18, 0.04, 16), C.black, ax0 + 0.45, y + 0.95, 696.1);
    addBlocker(ax0 + 0.6, 697.2, 0, 0.38, 3.0, y + 2.4, y - 0.2); fp('kitchen', ax0, 694.0, ax0 + 0.9, 699.6, 16);
    L.box(2.2, 0.9, 0.9, C.walnut, 1952, y + 0.45, 696.4); L.box(2.4, 0.05, 1.1, C.marble, 1952, y + 0.92, 696.4);
    for (const sx of [-0.6, 0.6]) { L.geo(CY(0.18, 0.18, 0.06, 14), C.black, 1952 + sx, y + 0.72, 697.3); L.geo(CY(0.03, 0.03, 0.7, 8), C.steel, 1952 + sx, y + 0.35, 697.3); }
    L.geo(ball(0.1, 10, 6), 0xf2932e, 1951.6, y + 1.0, 696.3); L.geo(ball(0.09, 10, 6), 0xd4344e, 1951.8, y + 1.0, 696.5); L.geo(ball(0.08, 10, 6), 0x7fb24a, 1951.5, y + 1.0, 696.55);
    addBlocker(1952, 696.4, 0, 1.2, 0.55, y + 1.0, y - 0.2); fp('kitchen island', 1950.8, 695.85, 1953.2, 696.95, 16);
    // the living room by the window: a sofa facing the TV on the west wall, a coffee table, a rug, a lamp
    L.box(4.2, 0.02, 3.0, 0xd9cdb8, 1951.2, y + 0.04, 701.3);
    sofa(L, 1953.2, y, 701.3, -Math.PI / 2, 2.6, 0x3a4250);
    L.box(1.2, 0.38, 0.7, C.walnut, 1951.5, y + 0.19, 701.3, Math.PI / 2);
    L.box(0.42, 0.03, 0.3, C.red, 1951.5, y + 0.395, 701.1, 0.3);                   // a race programme on the table
    addBlocker(1953.2, 701.3, 0, 0.5, 1.35, y + 0.9, y - 0.2); addBlocker(1951.5, 701.3, 0, 0.4, 0.65, y + 0.45, y - 0.2); fp('sofa', 1952.7, 699.9, 1953.7, 702.7, 16);
    L.box(0.4, 0.5, 2.4, C.walnut, ax0 + 0.35, y + 0.25, 701.3);                    // the TV stand…
    L.box(0.08, 1.15, 2.0, C.black, ax0 + 0.2, y + 1.45, 701.3);                    // …and the TV on the wall
    var tvTex = canvasTex(640, 360, () => {});
    board(L.g, tvTex, 1.9, 1.07, ax0 + 0.25, y + 1.45, 701.3, Math.PI / 2);
    addBlocker(ax0 + 0.35, 701.3, 0, 0.25, 1.2, y + 0.6, y - 0.2); fp('tv', ax0, 700.1, ax0 + 0.6, 702.5, 16);
    L.geo(CY(0.03, 0.03, 1.5, 8), C.brass, 1954.8, y + 0.75, 703.0); L.geo(CY(0.12, 0.22, 0.3, 14), C.cream, 1954.8, y + 1.6, 703.0); L.glow.push({ geo: CY(0.1, 0.1, 0.02, 10), color: 0xffe6b0, x: 1954.8, y: y + 1.46, z: 703.0 });
    // the dining table for two by the glass
    roundTable(L, 1949.6, y, 702.6, 0.5); chair(L, 1949.6, y, 703.35, Math.PI); chair(L, 1949.6, y, 701.85, 0); addBlocker(1949.6, 702.6, 0, 0.55, 0.9, y + 0.8, y - 0.2);
    // the shelf on the partition: YOUR helmet (red, white and light blue, 16), a model train, a trophy, a photo
    { const sx = px - 0.25, sy = y + 1.3;
      for (const k of [0, 0.6]) L.box(0.3, 0.04, 3.0, C.walnut, sx, sy + k, 700.6);
      helmet(L, sx, sy + 0.02, 699.6, -Math.PI / 2, 0xf4f4f4, 0xd4141e, 0x8fc8ee);
      board(L.g, wordsTex(['16'], { w: 128, h: 128, bg: '#f4f4f4', fg: '#d4141e', border: false }), 0.09, 0.09, sx - 0.155, sy + 0.2, 699.6, -Math.PI / 2);
      L.box(0.12, 0.1, 0.5, 0x1c3d82, sx, sy + 0.08, 700.7); L.box(0.12, 0.08, 0.35, 0xc8102e, sx, sy + 0.07, 701.25); L.box(0.14, 0.02, 1.1, 0x5a5f66, sx, sy + 0.03, 700.9);   // the little train
      L.geo(CY(0.05, 0.08, 0.25, 12), C.gold, sx, sy + 0.73, 699.8); L.geo(ball(0.09, 10, 6), C.gold, sx, sy + 0.92, 699.8);       // a trophy
      L.box(0.03, 0.3, 0.4, C.black, sx, sy + 0.8, 700.9);
      board(L.g, wordsTex(['T RACING', 'Houston · 2026'], { w: 512, h: 384, bg: '#c4c9cf', fg: '#d4141e', sizes: [100, 50] }), 1.2, 0.9, px - 0.09, y + 2.25, 701.9, -Math.PI / 2, false);
      addBlocker(sx, 700.6, 0, 0.18, 1.5, y + 2.0, y - 0.2);
    }
    // the bedroom: a big bed, side tables, lamps, a wardrobe; the bathroom: basin, a glass shower
    { const bx = 1960.4, bz = 700.6;
      L.box(2.1, 0.45, 2.0, C.walnut, bx, y + 0.225, bz); L.box(2.0, 0.22, 1.9, C.linen, bx, y + 0.56, bz); L.box(1.2, 0.04, 1.95, 0x1d2738, bx - 0.3, y + 0.68, bz);
      L.box(0.12, 1.2, 2.2, C.walnut, ax1 - 0.2, y + 0.6, bz); for (const sd of [-0.5, 0.5]) L.box(0.4, 0.16, 0.6, C.white, ax1 - 0.55, y + 0.74, bz + sd);
      for (const sd of [-1.4, 1.4]) { L.box(0.5, 0.55, 0.45, C.walnut, ax1 - 0.4, y + 0.275, bz + sd); L.geo(CY(0.1, 0.16, 0.28, 12), C.cream, ax1 - 0.4, y + 0.75, bz + sd); }
      addBlocker(bx, bz, 0, 1.1, 1.05, y + 0.7, y - 0.2); fp('bed', bx - 1.05, bz - 1.0, bx + 1.05, bz + 1.0, 16);
      L.box(2.4, 2.4, 0.6, C.oak, 1960.0, y + 1.2, 697.6); addBlocker(1960.0, 697.6, 0, 1.2, 0.3, y + 2.4, y - 0.2);
      amenities.push({ x: 1959.0, z: 700.6, y, r: 1.8, get label() { return `🛏️ Press E — go to sleep (wake at 6:45 AM${env.weekend && env.weekend() ? ', ' + nextDayName() : ''})`; }, use: () => sleep() });
      // bathroom
      L.box(1.2, 0.85, 0.5, C.white, 1959.6, y + 0.425, az0 + 0.45); L.geo(CY(0.2, 0.15, 0.1, 16), C.white, 1959.6, y + 0.9, az0 + 0.45);
      L.box(0.9, 0.9, 0.04, 0xcfe3f2, 1959.6, y + 1.6, az0 + 0.2);
      L.glass.push({ geo: B(0.04, 2.1, 1.3), color: 0xffffff, x: 1960.6, y: y + 1.05, z: 696.4 });
      L.box(1.3, 0.05, 1.3, C.marbleDk, 1961.3, y + 0.04, 696.4);
      addBlocker(1959.6, az0 + 0.45, 0, 0.6, 0.3, y + 1.0, y - 0.2); addBlocker(1961.3, 696.4, 0, 0.72, 0.7, y + 2.1, y - 0.2);
    }
    // display shelves (displayroom.js) on the corridor wall between the kitchen and the front door: E at the stand by the
    // sofa puts everything you have bought on show here
    { const sx = 1951.6, sz = az0 + 0.18, sw = 3.5;
      const slots = shelfUnit(L.parts, L.glow, { x: sx, z: sz, y, yaw: 0, width: sw, rows: [0.32, 0.82, 1.32, 1.82], height: 2.35,
        colors: { frame: C.walnut, shelf: C.white, back: C.cream, glow: 0xffe6b0 } });
      addBlocker(sx, sz + 0.25, 0, sw / 2, 0.2, y + 2.35, y - 0.2); fp('display shelves', sx - sw / 2, sz, sx + sw / 2, sz + 0.45, 16);
      const kiosk = { x: 1955.5, z: 699.6, y, yaw: 0 };
      kioskParts(L.parts, L.glow, kiosk, { body: C.walnut, top: C.red, glow: 0xffe6b0 }); addBlocker(kiosk.x, kiosk.z, 0, 0.4, 0.3, y + 1.1, y - 0.2); fp('display stand', kiosk.x - 0.4, kiosk.z - 0.3, kiosk.x + 0.4, kiosk.z + 0.3, 16);
      addDisplayRoom({ id: 'fourseasons_apt44', name: 'Apartment 44', slots: fillOrder(slots), walls: [wallRun({ x: sx, z: sz + 0.05, y: y + 2.42, yaw: 0, len: sw, h: 0.7 })], kiosk, center: { x: 1955, z: 698.6 }, radius: 7 }); }
    L.ceil.push({ geo: B(ax1 - ax0 - 0.3, 0.03, az1 - az0 - 0.3), color: 0xfbf7ee, x: (ax0 + ax1) / 2, y: y + CEIL - 0.05, z: (az0 + az1) / 2 });
    addLamp(1952, y + 2.9, 699, { floor: y }); addLamp(1960, y + 2.9, 700, { floor: y });
    amenities.push({ x: 1950.6, z: 701.3, y, r: 1.6, label: '📺 Press E — watch the race on TV', use: () => say(tvWords(), 7000) });
    amenities.push({ x: ax0 + 1.3, z: 699.1, y, r: 1.3, label: '🧃 Press E — the fridge', use: () => say('🧃 Orange juice, yoghurt, strawberries and a cold lemonade. You grab the lemonade.', 4500) });
    L.finish();
  }

  // ---------------- Level 18: the Drivers' Floor
  const L18 = floorShell(18, 'level18', { sub: 'Drivers\' Floor', ceil: 0xf2efe8 });
  const suiteDoors = [];
  {
    const L = L18, y = L.y, staffList = [];
    const xs = { n: [1938.5, 1943.0, 1947.4, 1962.8, 1967.3, 1971.7], s: [1938.0, 1944.4, 1950.8, 1957.2, 1963.6, 1970.0] };
    const spots = [...xs.n.map((x) => ({ x, side: -1 })), ...xs.s.map((x) => ({ x, side: 1 }))];
    const hx = (c) => '#' + c.toString(16).padStart(6, '0');
    const doors = TEAMS.map((t, i) => ({ ...spots[i], col: t.c[0] === 0xf4f4f4 || t.c[0] === 0xf2f2f2 ? 0xd8d8d8 : t.c[0], plate: [t.name.toUpperCase(), t.drivers.map((d) => d[0].split(' ').pop()).join(' · ')], bg: hx(t.c[0]), fg: t.c[0] === 0xf4f4f4 || t.c[0] === 0xf2f2f2 || t.c[0] === 0xc8ccd0 || t.c[0] === 0xb9bfc7 ? '#17181b' : '#ffffff', sizes: [60, 44] }));
    corridor(L, doors, 0x2b2d31);
    doors.forEach((d) => suiteDoors.push(d));
    // a chequered stripe down the corridor, the security desk by the lifts, the floor's sign
    for (let x = T0.x0 + 1; x < T0.x1 - 1; x += 0.5) L.box(0.25, 0.028, 0.25, ((x * 2) | 0) % 2 ? C.white : C.black, x, y + 0.03, (COR.z0 + COR.z1) / 2 + 0.6);
    board(L.g, wordsTex(['DRIVERS\' FLOOR', 'Race weekend · Quiet please'], { w: 1024, h: 256, bg: '#c8102e', fg: '#ffffff', sizes: [96, 50] }), 3.2, 0.8, CX - 4.6, y + 2.3, COR.z1 - 0.12, Math.PI);
    L.box(1.6, 1.05, 0.6, C.black, CX - 4.6, y + 0.525, COR.z1 - 0.45); addBlocker(CX - 4.6, COR.z1 - 0.45, 0, 0.85, 0.35, y + 1.1, y - 0.2);
    crowdPerson(staffList, { shirt: C.black, pants: C.black, skin: SKIN[3], hair: HAIR[0], shoes: 0x111111, shortSleeve: false }, CX - 4.6, y, COR.z1 - 1.05, 0);
    amenities.push({ x: CX - 4.6, z: 691.4, y, r: 1.8, label: '🛡️ Press E — talk to security', use: () => say(drivers() === 'hotel' && hourNow() >= 21.5 ? '🛡️ "Shh! The drivers are asleep. Big day tomorrow. You can look, but please be quiet."' : drivers() === 'hotel' ? '🛡️ "The drivers are back from the track. They have their team suites on this floor all weekend. Please do not knock!"' : '🛡️ "The drivers are at TX Speedway right now. They will be back this evening. Every team has a suite on this floor."', 6500) });
    // DO NOT DISTURB hangers, lit at night when the drivers sleep
    var dndMat = new THREE.MeshBasicMaterial({ color: 0xc8102e, toneMapped: false });
    for (const d of doors) { const z = d.side < 0 ? COR.z0 + 0.17 : COR.z1 - 0.17; const m = new THREE.Mesh(B(0.12, 0.25, 0.01), dndMat); m.position.set(d.x + 0.38, y + 1.25, z); L.g.add(m); }
    flush(L, staffList);
    L.finish();
  }

  // ---------------- Level 20: the FOUR SEASONS F1 LOUNGE
  const L20 = floorShell(20, 'level20', { sub: 'Four Seasons F1 Lounge', wall: 0x3a3632, ceil: 0xd9cdb6 });
  {
    const L = L20, y = L.y, staffList = [];
    // dark walnut floor with a chequered inlay, a red carpet from the lifts to the car
    L.box(T0.x1 - T0.x0 - 0.6, 0.03, T0.z1 - T0.z0 - 0.6, 0x6a4a32, CX, y + 0.015, CZ);
    for (let x = T0.x0 + 2; x < T0.x1 - 2; x += 0.6) for (const z of [T0.z0 + 1.6, T0.z1 - 1.6]) L.box(0.3, 0.032, 0.3, ((x / 0.6) | 0) % 2 ? C.white : C.black, x, y + 0.03, z);
    L.box(14, 0.034, 2.4, C.red, CX - 6, y + 0.035, 692);
    // the show car on a turntable plinth, under a light ring
    { const cx = 1946.2, cz = 692.4;
      L.geo(CY(3.4, 3.4, 0.3, 48), C.black, cx, y + 0.15, cz); L.geo(CY(3.45, 3.45, 0.05, 48), C.gold, cx, y + 0.31, cz);
      const car = buildF1Car({ base: 0xc4c9cf, accent: 0xd4141e, style: 2, number: 16, helmet: 0xd4141e, wheels: 'fixed' });
      car.position.set(cx, y + 0.33, cz); car.rotation.y = Math.PI / 2 + 0.35; L.g.add(car); env.loungeCar = car;
      L.glow.push({ geo: new THREE.TorusGeometry(3.0, 0.06, 8, 48).rotateX(Math.PI / 2), color: 0xfff1d6, x: cx, y: y + CEIL - 0.1, z: cz });
      addBlocker(cx, cz, 0, 3.4, 3.4, y + 1.4, y - 0.2); fp('show car', cx - 3.4, cz - 3.4, cx + 3.4, cz + 3.4, 20);
      board(L.g, wordsTex(['T RACING TR-26', 'Houston\'s own team · No. 16'], { w: 1024, h: 256, sizes: [80, 50] }), 1.6, 0.4, cx + 3.47, y + 0.25, cz, Math.PI / 2);
      amenities.push({ x: cx + 4.2, z: cz, y, r: 1.8, label: '🏎️ Press E — the show car', use: () => say('🏎️ The T Racing TR-26, Houston\'s own team, in silver and red, number 16. Look, but do not touch!', 5000) });
    }
    // the bar along the north wall, east of the lifts, a bartender, stools
    { const bx0 = 1962, bx1 = 1973.5, bz = 682.2;
      L.box(bx1 - bx0, 1.1, 0.8, C.black, (bx0 + bx1) / 2, y + 0.55, bz); L.box(bx1 - bx0 + 0.2, 0.06, 1.0, C.gold, (bx0 + bx1) / 2, y + 1.13, bz);
      L.box(bx1 - bx0, 2.0, 0.3, C.walnut, (bx0 + bx1) / 2, y + 1.3, T0.z0 + 0.5);
      for (let k = 0; k < 18; k++) L.geo(CY(0.04, 0.045, 0.26, 8), [0xf2932e, 0xd4344e, 0x7fb24a, 0xf6e27a, 0x8fc8ee][k % 5], bx0 + 0.6 + k * 0.6, y + 1.55 + (k % 2) * 0.55, T0.z0 + 0.6);
      for (let k = 0; k < 7; k++) { const sx = bx0 + 0.9 + k * 1.6; L.geo(CY(0.2, 0.2, 0.06, 14), C.red, sx, y + 0.78, bz + 0.85); L.geo(CY(0.03, 0.03, 0.75, 8), C.brass, sx, y + 0.38, bz + 0.85); }
      addBlocker((bx0 + bx1) / 2, bz, 0, (bx1 - bx0) / 2 + 0.05, 0.45, y + 1.2, y - 0.2); fp('lounge bar', bx0, bz - 0.45, bx1, bz + 0.45, 20);
      board(L.g, wordsTex(['PIT WALL BAR'], { w: 1024, h: 160, bg: '#17181b', fg: '#d9b13b' }), 4, 0.62, (bx0 + bx1) / 2, y + 2.65, T0.z0 + 0.67, 0);
      crowdPerson(staffList, { shirt: C.white, pants: C.black, skin: SKIN[1], hair: HAIR[0], shoes: 0x111111, shortSleeve: false }, 1967.5, y, bz - 0.8, 0);
      amenities.push({ x: 1967.5, z: bz + 1.4, y, r: 2.0, label: '🍹 Press E — the Pit Wall Bar', use: () => say('🍹 "One Box Box Lemonade, with a chequered straw!" (Mocktails only, and they are on the house.)', 5000) });
    }
    // the host's desk by the lifts
    { const hx = 1960.5, hz = 692.0; L.box(1.4, 1.1, 0.6, C.black, hx, y + 0.55, hz); L.box(1.5, 0.05, 0.7, C.gold, hx, y + 1.12, hz); addBlocker(hx, hz, 0, 0.75, 0.35, y + 1.2, y - 0.2); fp('lounge host desk', hx - 0.75, hz - 0.35, hx + 0.75, hz + 0.35, 20);
      board(L.g, logoTex('#17181b', '#e6c66a', 1024, 256), 1.36, 0.34, hx, y + 0.65, hz + 0.31, 0);
      crowdPerson(staffList, { shirt: C.black, pants: C.black, skin: SKIN[0], hair: HAIR[2], shoes: 0x111111, dress: true }, hx + 0.2, y, hz - 0.75, 0); }
    // armchairs in fours by the lake windows, a sofa wall, guests
    const crowd = [];
    for (const x0 of [1946, 1953, 1960, 1967]) {
      const z0 = 700.6; L.geo(CY(0.5, 0.5, 0.42, 22), C.gold, x0, y + 0.21, z0);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, ax = x0 + Math.sin(a) * 1.25, az = z0 + Math.cos(a) * 1.25; armchair(L, ax, y, az, a + Math.PI, k % 2 ? C.leather : C.black); if ((k + x0) % 3) crowdPerson(crowd, guestLook(rng), ax, y, az, a + Math.PI, true); }
      addBlocker(x0, z0, 0, 1.75, 1.75, y + 0.9, y - 0.2); fp('lounge chairs', x0 - 1.75, z0 - 1.75, x0 + 1.75, z0 + 1.75, 20);
    }
    // the screen on the west wall: live timing from TX Speedway
    var screenTex = canvasTex(1024, 576, () => {});
    L.box(0.15, 3.0, 5.2, C.black, T0.x0 + 0.5, y + 1.7, CZ); board(L.g, screenTex, 5.0, 2.81, T0.x0 + 0.58, y + 1.7, CZ, Math.PI / 2);
    for (const sd of [-1, 1]) { sofa(L, T0.x0 + 4.2, y, CZ + sd * 2.0, -Math.PI / 2, 2.4, 0x2b2d31); addBlocker(T0.x0 + 4.2, CZ + sd * 2.0, 0, 0.5, 1.25, y + 0.9, y - 0.2); crowdPerson(crowd, guestLook(rng), T0.x0 + 4.1, y, CZ + sd * 2.0, -Math.PI / 2, true); }
    fp('screen sofas', T0.x0 + 3.6, CZ - 3.3, T0.x0 + 4.8, CZ + 3.3, 20);
    amenities.push({ x: T0.x0 + 5.6, z: CZ, y, r: 2.4, label: '📺 Press E — live timing from TX Speedway', use: () => say(tvWords(), 7000) });
    // the helmet wall: the eleven teams' helmets on lit shelves, west of the lifts on the north wall
    { const wz = T0.z0 + 0.55; L.box(12, 2.6, 0.3, C.walnut, 1942.5, y + 1.5, wz - 0.1);
      TEAMS.forEach((t, i) => { const hx = 1937.5 + (i % 6) * 2.0, hy = y + (i < 6 ? 1.0 : 2.0); L.box(1.4, 0.05, 0.45, C.gold, hx, hy, wz + 0.1); helmet(L, hx, hy + 0.03, wz + 0.15, 0, t.helmet, t.c[0], t.c[1]); L.glow.push({ geo: B(1.2, 0.02, 0.05), color: 0xfff1d6, x: hx, y: hy + 0.6, z: wz + 0.1 }); });
      addBlocker(1942.5, wz + 0.35, 0, 6.05, 0.22, y + 2.8, y - 0.2); fp('helmet wall', 1936.5, wz - 0.35, 1948.5, wz + 0.45, 20);
      board(L.g, wordsTex(['THE GRID · 2026'], { w: 1024, h: 128 }), 3.0, 0.38, 1942.5, y + 2.6, wz + 0.07, 0); }
    // the chandelier: rings of light like a starting grid
    for (let k = 0; k < 5; k++) L.glow.push({ geo: B(0.5, 0.06, 0.5), color: k < 5 ? 0xd4141e : 0xffffff, x: 1951 + k * 1.0, y: y + CEIL - 0.25, z: 686 + 9.5 });
    flush(L, crowd); flush(L, staffList);
    addLamp(1945, y + 2.9, 696, { floor: y }); addLamp(1965, y + 2.9, 696, { floor: y });
    L.finish();
  }
  // every floor's lift prompt (the lifts' own E), and the floor picker
  const FLOORS = [
    { n: 1, name: 'Lobby', sub: 'Reception · Mail Room · Lakeside breakfast' },
    { n: 16, name: 'Level 16', sub: `Residences · Apartment ${HOME.apt}, your home` },
    { n: 18, name: 'Level 18', sub: 'Drivers\' Floor' },
    { n: 20, name: 'Level 20', sub: 'Four Seasons F1 Lounge' },
  ];
  for (const f of FLOORS) {
    const p = f.n === 1 ? LIFT_LOBBY : LIFT_UP, y = levelY(f.n);
    amenities.push({ x: p.x, z: p.z, y, r: 2.4, label: `🛗 Press E — the lifts (${f.name})`, use: (ctx) => openLift(ctx, f.n) });
  }

  // ================================================================== what goes on
  // ---- the clock and the race weekend
  const weekend = () => (env.weekend ? env.weekend() : null);
  function hourNow() { const w = weekend(); if (w && Number.isFinite(w.hour)) return w.hour; const t = env.clockHour ? env.clockHour() : 0; return ((6 + t * 24) % 24 + 24) % 24; }
  function drivers() {                                     // where the drivers are: 'hotel' | 'toCircuit' | 'circuit' | 'toHotel'
    const w = weekend(); if (w && w.drivers) return w.drivers;
    const h = hourNow(); return h < 7.5 || h >= 19 ? 'hotel' : h < 8 ? 'toCircuit' : h < 18.5 ? 'circuit' : 'toHotel';
  }
  const dayName = () => { const w = weekend(); return w && w.dayName ? w.dayName : ''; };
  function nextDayName() { const w = weekend(); if (!w || !w.day) return 'tomorrow'; const names = ['Friday', 'Saturday', 'Sunday']; const h = hourNow(); return h < 6.75 && h >= 6 ? names[(w.day - 1) % 3] : names[w.day % 3]; }
  const fmtH = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const ap = hh >= 12 && hh < 24 ? 'PM' : 'AM'; return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${ap}`; };
  const breakfastOpen = () => { const h = hourNow(); return h >= 6.5 && h < 11; };
  function driversWords() {
    const w = weekend(), d = drivers(), h = hourNow(), day = dayName();
    const sess = w && w.schedule ? w.schedule.filter((s) => s.day === w.day && s.from > h).map((s) => `${s.name} at ${fmtH(s.from)}`) : [];
    const next = sess.length ? ` Next at TX Speedway: ${sess.join(', ')}.` : '';
    if (d === 'hotel') return h >= 21.5 || h < 6.4 ? `🏁 ${day ? day + ' night' : 'Night'}: the drivers are asleep upstairs on Level 18. Breakfast is at 6:30, the shuttle to TX Speedway at 7:30.` : h < 7.5 ? `🏁 ${day || 'Today'}: the drivers are having breakfast at Lakeside. The shuttle to TX Speedway leaves at 7:30.${next}` : `🏁 The drivers are back from TX Speedway and relaxing in the hotel (some are up in the F1 Lounge on Level 20).${next}`;
    if (d === 'toCircuit') return `🏁 The drivers have just left for TX Speedway on the shuttle.${next}`;
    if (d === 'toHotel') return '🏁 The drivers are on their way back from TX Speedway.';
    return `🏁 The drivers are at TX Speedway, Texas Speedway.${next} They come back this evening.`;
  }
  function tvWords() {
    const w = weekend(), R = env.race && env.race();
    if (w && w.session && w.session !== 'none') return `📺 LIVE from TX Speedway: ${w.sessionName || w.session}${R && R.state === 'race' && R.lap ? `, lap ${R.lap} of ${R.laps}` : ''}. ${leaders(R)}`;
    return `📺 ${w && w.schedule ? 'No session on track right now. ' + driversWords().replace('🏁 ', '') : 'The race weekend highlights: ' + leaders(R)}`;
  }
  function leaders(R) {
    if (!R || !R.cars) return '';
    const top = R.cars.filter((c) => c.pos).slice().sort((a, b) => a.pos - b.pos).slice(0, 3);
    return top.length ? 'Top three: ' + top.map((c) => `P${c.pos} ${c.name || c.code || ''}`).join(', ') + '.' : '';
  }

  // ---- the drivers you meet in the hotel: six rigs, moved between the breakfast table, the lounge and their floor
  const crew = [];
  {
    const picks = [[1, 0], [1, 1], [0, 0], [2, 0], [3, 0], [5, 1]];             // (team, driver): a few you will know
    picks.forEach(([ti, di], i) => {
      const t = TEAMS[ti], d = t.drivers[di];
      const look = { shirt: t.c[0], pants: 0x23262a, skin: SKIN[i % 4], hair: HAIR[i % 4], shoes: 0xf2f2f2, hatStyle: i % 2 ? 'cap' : 'none', hatColor: t.c[1], shortSleeve: true };
      const P = rigPerson(root, look, 0, 0, 0, 0, null, 0.65);
      P.g.visible = false;
      crew.push({ ...P, name: d[0], team: t.name, num: d[2], at: null });
    });
  }
  const lines = (c) => {
    const h = hourNow();
    if (h < 7.5) return [`"Morning! I'm ${c.name}, ${c.team}. Pancakes first, then the shuttle to TX Speedway at 7:30."`, `"${dayName() === 'Sunday' ? 'Race day! Lights out at 10.' : dayName() === 'Saturday' ? 'Qualifying today. Wish me luck!' : 'Practice today. I need to learn the bumps in Turn 1 again.'}"`];
    return [`"Hi! ${c.name}, car ${c.num}. Long day at the track. This lounge is the best place to watch the replays."`, '"Got your Paddock Pass? Come and say hi at the motorhomes tomorrow."'];
  };
  for (const c of crew) amenities.push({ get x() { return c.g.visible ? c.g.position.x : 1e9; }, get z() { return c.g.position.z; }, get y() { return c.g.position.y; }, r: 1.8, label: `💬 Press E — talk to ${c.name}`, use: () => { c.k = ((c.k || 0) + 1) % 2; say(`🏎️ ${lines(c)[c.k]}`, 6000); } });
  function placeCrew(where) {
    crew.forEach((c, i) => {
      if (where === c.at) return;
      c.g.visible = !!where;
      if (!where) { c.at = null; return; }
      if (where === 'breakfast') { const sd = i % 2 ? 1 : -1, x = env.drvTable.x - 3 + Math.floor(i / 2) * 1.2 * 2 + (i % 2) * 1.2, z = env.drvTable.z + sd * 0.95; seat(c.rig, 0.47, 0.65); c.g.position.set(x, FY, z); c.g.rotation.y = sd < 0 ? 0 : Math.PI; }
      else if (where === 'lounge') { const spots = [[1945.1, 1, 0], [1946.9, 1, Math.PI], [1953, 2, 0], [1959.1, 1, 0], [1960.9, 1, Math.PI], [1966.9, 2, Math.PI]]; const [x, k, f] = spots[i]; stand(c.rig); c.g.position.set(x, levelY(20), 696.5 + k * 0.3); c.g.rotation.y = f; }
      c.at = where;
    });
  }

  // ---- the mail room: orders, parcels, collecting
  let orders = []; try { orders = JSON.parse(localStorage.getItem(ORD_KEY) || '[]'); } catch (e) { orders = []; }
  const saveOrders = () => { try { localStorage.setItem(ORD_KEY, JSON.stringify(orders)); } catch (e) { /* this visit only */ } };
  const arrived = () => orders.filter((o) => o.left <= 0);
  const waiting = () => orders.filter((o) => o.left > 0);
  // more things to order from other files' stores (main.js: the Big Mart and Red Store die-casts, bigboxgoods.js)
  const online = [];
  function addOnlineItems(title, list) { online.push({ title, list: list.filter((x) => x && x.id && SHOP_ITEMS[x.id]) }); }
  function catalog() {
    const shop = Object.values(COTA_STORES).flatMap((s) => s.items).filter((x) => x && x.id && SHOP_ITEMS[x.id]);
    return [FS_STORE.items[0], FS_STORE.items[2], FS_STORE.items[1], ...shop, ...online.flatMap((o) => o.list)];
  }
  function order(id, opt = {}) {                          // opt: { merchant, price } when another app sells it (the Rosso Racing app)
    const item = SHOP_ITEMS[id]; if (!item) return false;
    const wkPass = id === PADDOCK_PASS || id === RIDE_PASS, have = wkPass ? weekendPassValid(env.owns, id) : !!(env.owns && env.owns(id));
    if (item.pass && (have || orders.some((o) => o.id === id))) { say(`${item.emoji} You already have ${wkPass && have ? `your ${PASS_NAMES[id]} for Race Weekend ${passWeekend(id) ?? ''}`.trim() : 'the ' + item.name}${have ? '' : ' on its way'}.`, 4000); return false; }
    // where it is made and who brings it (supplyworks.js). A works that is out of a material makes it when the ship's load comes in.
    const plan = env.supply ? env.supply.orderPlan(item) : null;
    // where it goes: the address picked in the Orders app (homedelivery.js), or the Mail Room. Passes are signed for at the
    // hotel desk, so they always come to the Mail Room (the pass is stamped for the race weekend when you collect it).
    const home = !item.pass && env.homes ? env.homes.home(opt.to || env.homes.address()) : null, to = home && !home.mailRoom ? home : null;
    const carrier = plan && plan.recipe ? plan.recipe.carrier : undefined;
    const dest = to ? `${to.name}: the courier brings it ${to.how} and leaves it by the front door` : 'the Four Seasons Mail Room';
    const go = () => { orders.push({ id, name: item.name, emoji: item.emoji, left: DELIVERY_S, ...(to ? { to: to.id, toName: to.short } : {}), ...(carrier ? { carrier } : {}), ...(plan ? { via: plan.via, until: plan.until || undefined, why: plan.why || undefined } : {}) }); saveOrders();
      const words = plan ? (to ? plan.words.replace(/the (Four Seasons )?Mail Room/g, to.short) : plan.words) : '';
      say(plan && plan.until ? `📦 Ordered: ${item.emoji} ${item.name}. ${words}` : `📦 Ordered: ${item.emoji} ${item.name}. ${words ? words + ' ' : ''}It comes to ${dest} in about 20 minutes.${to ? '' : ' Pick it up at the counter in the lobby.'}`, plan && plan.until ? 10000 : 7000); };
    if (env.charge) env.charge(opt.merchant || (item.store === 'target_austin' ? 'Red Store.com' : online.some((o) => o.list.includes(item)) ? 'Big Mart.com' : 'Four Seasons Concierge'), opt.price ?? item.price, go, `${item.emoji} ${item.name}`); else go();
    return true;
  }
  // a parcel another company has already brought to the Mail Room (amazon.js: an River Shop van at the kerb): ready to collect
  function receive(list, from = 'a courier') {
    for (const x of list) if (SHOP_ITEMS[x.id]) orders.push({ id: x.id, name: x.name, emoji: x.emoji, left: 0, via: `Delivered by ${from}` });
    saveOrders();
  }
  function collect(ctx) {
    const got = arrived();
    if (!got.length) { const w = waiting().filter((o) => !o.to); say(w.length ? `📦 "Nothing yet for Apartment ${HOME.apt}. ${w.map((o) => o.emoji + ' ' + o.name).join(', ')} ${w.length > 1 ? 'are' : 'is'} on the way: about ${Math.max(1, Math.round(Math.max(...w.map((o) => o.left)) / 5.33))} minutes."` : `📦 "No parcels for Apartment ${HOME.apt} today. Order on your phone (📦 Orders) and it comes here."`, 6000); return; }
    const pass = got.some((o) => o.id === PADDOCK_PASS), ride = got.some((o) => o.id === RIDE_PASS);
    if (pass && env.take) env.take(PADDOCK_PASS);             // last weekend's pass is handed back for the new one
    if (ride && env.take) env.take(RIDE_PASS);
    for (const o of got) (ctx.give || env.give)(o.id);
    orders = waiting(); saveOrders();
    const wk = weekendNow();
    if (pass) { stampPass(wk); try { localStorage.removeItem(PASS_TOLD_KEY); } catch (e) { /* ok */ } }
    if (ride) stampPass(wk, RIDE_PASS);
    say(`📦 "Here you are, Apartment ${HOME.apt}!" ${got.map((o) => o.emoji + ' ' + o.name).join(', ')} ${got.length > 1 ? 'are' : 'is'} in your backpack.${pass ? ` Your Paddock Pass is for ${wk != null ? `Race Weekend ${wk}, ` : 'this race weekend, '}Friday to Sunday: show it at the paddock gate at TX Speedway, at the foot of the big red footbridge. Next weekend you need a new one.` : ''}${ride ? ` Your Driver Ride Pass is for ${wk != null ? `Race Weekend ${wk}` : 'this race weekend'}: the team cars wait outside the hotel from about ${fmtH(DRIVE.depart[1] - 0.5)} (the drivers leave at ${fmtH(DRIVE.depart[1])}, Sunday ${fmtH(DRIVE.depart[3])}), and outside the TX Speedway paddock gate in the evening. Walk up to any team car or bus and press E.` : ''}`, 9000);
  }
  function paintPhone(el, repaint) {
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const owns = (id) => !!(env.owns && env.owns(id));
    const list = catalog(), wkNow = weekendNow();
    const mine = orders.map((o) => `<div style="padding:8px 12px;margin:6px 12px;border-radius:12px;background:#2c2c2e;font:600 14px sans-serif">${o.emoji} ${esc(o.name)}<br><span style="color:${o.left > 0 ? '#ffd60a' : '#30d158'};font-weight:500;font-size:13px">${o.left > 0 ? (o.until && env.supply && env.supply.now() < o.until ? `Waiting · ${esc(o.why || 'the works is out of material')}` : `On the way · about ${Math.max(1, Math.round(o.left / 5.33))} min`) : 'Arrived · collect it at the Mail Room'}</span>${o.to ? `<br><span style="color:#30d158;font-weight:500;font-size:12px">🚚 To ${esc(o.toName || o.to)}</span>` : ''}${o.via ? `<br><span style="color:#8e8e93;font-weight:500;font-size:12px">${esc(o.via)}</span>` : ''}</div>`).join('');
    el.innerHTML = `<div style="padding:14px 14px 6px"><div style="font:600 20px Georgia,serif;color:#e6c66a">FOUR SEASONS · AUSTIN</div><div style="color:#8e8e93;font-size:13px;margin-top:4px">Order here; it is delivered in about 20 minutes to the Mail Room in the hotel lobby (you live in Apartment ${HOME.apt}, Level ${HOME.level}) or to one of your mansions. Passes always come to the Mail Room.</div></div>
      ${env.homes ? env.homes.pickerHTML() : ''}
      ${mine ? `<h4 style="margin:10px 14px 4px;color:#c7c7cc">Your deliveries</h4>${mine}` : ''}
      <h4 style="margin:12px 14px 4px;color:#c7c7cc">Order</h4>
      ${list.map((x, i) => {
        const head = online.find((o) => o.list[0] === x);
        const isPass = x.id === PADDOCK_PASS || x.id === RIDE_PASS, mineNow = isPass ? weekendPassValid(owns, x.id) : owns(x.id);
        const has = x.pass && (mineNow || orders.some((o) => o.id === x.id));
        const note = has ? (isPass && mineNow ? `✓ yours for Race Weekend ${passWeekend(x.id) ?? wkNow}` : mineNow ? '✓ yours' : '✓ on its way')
          : isPass ? `Good for one race weekend, Friday to Sunday${wkNow != null ? `: this is Race Weekend ${wkNow}` : ''}.${weekendPassExpired(owns, x.id) ? ` Your pass for Race Weekend ${passWeekend(x.id)} has expired.` : ''}` : '';
        return `${head ? `<h4 style="margin:14px 14px 4px;color:#c7c7cc">${esc(head.title)}</h4>` : ''}<button type="button" class="ph-row" data-i="${i}" ${has ? 'disabled style="opacity:.5"' : ''}><b>${x.emoji} ${esc(x.name)}</b> · ${x.price}🪙${x.sub ? `<br><span>${esc(x.sub)}</span>` : ''}${note ? `<br><span>${esc(note)}</span>` : ''}</button>`; }).join('').replace(/class="ph-row"/g, 'class="ph-row" style="margin:0 12px 8px;width:calc(100% - 24px)"')}`;
    el.querySelectorAll('.ph-row[data-i]').forEach((b) => b.addEventListener('click', () => { if (b.disabled) return; order(list[+b.dataset.i].id); setTimeout(repaint, 50); }));
    if (env.homes) env.homes.bindPicker(el, repaint);
  }

  // ---- breakfast
  function breakfast(ctx) {
    const h = hourNow();
    if (!breakfastOpen()) { say(`🥞 "Good ${h < 12 && h >= 5 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}! Breakfast is served from 6:30 to 11:00 AM. It is ${fmtH(h)} now."`, 6000); return; }
    // sit at the nearest free table to the buffet you are at, and a plate comes
    const P = ctx.player && ctx.player.group.position, spots = (tableSpotsRef || []).slice();
    if (!P || !spots.length) { say('🥞 Pancakes, berries, scrambled eggs and fresh orange juice. Delicious!', 5000); return; }
    spots.sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z));
    const t = spots[(breakfastNo++) % Math.min(3, spots.length)];
    const sx = t.x + 0.85 * Math.sin(0.3 + Math.PI), sz = t.z + 0.85 * Math.cos(0.3 + Math.PI);
    myPlate.position.set(t.x - Math.sin(0.3) * 0.36, FY + 0.78, t.z - Math.cos(0.3) * 0.36); myPlate.visible = true; plateT = 600;
    if (ctx.moveTo) ctx.moveTo(sx - Math.sin(0.3) * 0.5, FY, sz - Math.cos(0.3) * 0.5);
    say(`🥞 You sit by the window over Lady Bird Lake: pancakes with maple syrup, strawberries, blueberries, scrambled eggs and fresh orange juice.${drivers() === 'hotel' && h < 7.5 ? ' The drivers are at the long table by the window!' : ''} (Free for residents of Apartment ${HOME.apt}.)`, 8000);
  }
  let breakfastNo = 0, plateT = 0;
  const tableSpotsRef = tableSpots;

  // ---- sleep: until 6:45 the next morning
  function sleep() {
    const h = hourNow();
    let hrs = (6.75 - h + 24) % 24;
    if (hrs < 0.25) { say('🛏️ It is morning already. Breakfast is downstairs at Lakeside!', 4000); return; }
    if (env.sleep) env.sleep(hrs);
    say(`🛏️ Good night! … ☀️ 6:45 AM${weekend() ? ', ' + (dayName() || 'a new day') : ''}. The sun is up over Lady Bird Lake. Breakfast is served downstairs at Lakeside${weekend() ? ', and the drivers leave for TX Speedway at 7:30' : ''}.`, 8000);
  }

  // ---- the lift: a small panel of floors
  let liftEl = null, liftKeys = null;
  function closeLift() { if (liftEl) { liftEl.remove(); liftEl = null; } if (liftKeys) { window.removeEventListener('keydown', liftKeys, true); liftKeys = null; } }
  function loungeAccess() {
    const owns = env.owns || (() => false);
    const why = allLoungeAccess(owns);
    if (why) return accessWords(why);
    if (paddockPassValid(owns)) return 'your Paddock Pass';
    if (owns(LOUNGE_CARD)) return 'your F1 Lounge Card';
    return null;
  }
  function goFloor(ctx, n) {
    closeLift();
    if (n === 20) {
      const why = loungeAccess();
      if (!why) {
        say(`🔒 The F1 Lounge is for members. Show the All-Lounge Pass, a Paddock Pass, or buy the F1 Lounge Card (${CARD_PRICE}🪙) now.`, 6500);
        if (env.charge) env.charge('Four Seasons F1 Lounge', CARD_PRICE, () => { (ctx.give || env.give)(LOUNGE_CARD); travel(ctx, 20, 'your new F1 Lounge Card'); }, '💳 Four Seasons F1 Lounge Card');
        return;
      }
      travel(ctx, 20, why); return;
    }
    travel(ctx, n);
  }
  function travel(ctx, n, why) {
    const p = n === 1 ? { x: LIFT_LOBBY.x, z: LIFT_LOBBY.z - 1.2 } : { x: LIFT_UP.x, z: LIFT_UP.z + 0.7 };
    ctx.moveTo(p.x, levelY(n) + 0.05, p.z);
    const f = FLOORS.find((q) => q.n === n);
    say(n === 20 ? `🛗 Ding! Level 20. The doors open for ${why}: the FOUR SEASONS F1 LOUNGE. The show car, the Pit Wall Bar, live timing from TX Speedway.` : n === 16 ? `🛗 Ding! Level 16. Apartment ${HOME.apt}, your home, is straight across the corridor (the red door).` : n === 18 ? '🛗 Ding! Level 18, the Drivers\' Floor. Each team has a suite. Quiet please!' : `🛗 Ding! ${f.name}. ${f.sub}.`, 6000);
  }
  function openLift(ctx, from) {
    closeLift();
    liftEl = document.createElement('div');
    liftEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#17181b;border:2px solid #d9b13b;border-radius:16px;padding:16px 18px;color:#f4efe4;font:15px Georgia,serif;min-width:300px;box-shadow:0 10px 40px #000a';
    liftEl.innerHTML = `<div style="font:600 18px Georgia,serif;color:#e6c66a;margin-bottom:10px">🛗 FOUR SEASONS · LIFT</div>${FLOORS.map((f, i) => `<button type="button" data-n="${f.n}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:10px;border:1px solid ${f.n === from ? '#555' : '#d9b13b'};background:${f.n === from ? '#2b2d31' : '#24262b'};color:#f4efe4;font:15px Georgia,serif;cursor:pointer"><b>${i + 1} · ${f.name}</b>${f.n === 20 && !loungeAccess() ? ' 🔒' : ''}<br><span style="color:#b9b2a2;font-size:13px">${f.sub}${f.n === from ? ' (you are here)' : ''}</span></button>`).join('')}<div style="color:#8e8e93;font-size:12px;margin-top:8px">Press 1–4, or Esc to stay. The other floors are guests' rooms.</div>`;
    document.body.appendChild(liftEl);
    liftEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { const n = +b.dataset.n; if (n === from) closeLift(); else goFloor(ctx, n); }));
    liftKeys = (e) => {
      const k = e.key;
      if (k === 'Escape') closeLift();
      else if (/^[1-4]$/.test(k)) { const f = FLOORS[+k - 1]; if (f.n === from) closeLift(); else goFloor(ctx, f.n); }
      else return;
      e.stopPropagation(); e.preventDefault();
    };
    window.addEventListener('keydown', liftKeys, true);
  }

  // ---- drawing the boards and screens
  function paintBoard() {
    const c = driversBoard.userData.canvas, g = c.getContext('2d'), W = c.width, H = c.height, d = drivers(), h = hourNow();
    g.fillStyle = '#17181b'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9b13b'; g.lineWidth = 4; g.strokeRect(8, 8, W - 16, H - 16);
    g.fillStyle = '#e6c66a'; g.textAlign = 'center'; g.font = serif(40, true); g.fillText('THE DRIVERS TODAY', W / 2, 60);
    g.font = serif(26); g.fillStyle = '#b9b2a2'; g.fillText(`${dayName() ? dayName() + ' · ' : ''}${fmtH(h)}`, W / 2, 100);
    const where = { hotel: h >= 21.5 || h < 6.4 ? 'ASLEEP · Level 18' : h < 7.5 ? 'BREAKFAST · Lakeside' : 'IN THE HOTEL', toCircuit: 'ON THE WAY TO TX Speedway', circuit: 'AT TX Speedway', toHotel: 'ON THE WAY BACK' }[d] || '';
    g.fillStyle = d === 'circuit' ? '#30d158' : '#ffffff'; g.font = serif(44, true); g.fillText(where, W / 2, 175);
    g.font = serif(26); g.fillStyle = '#f4efe4'; g.textAlign = 'left';
    const w = weekend();
    const rows = [['6:30 AM', 'Breakfast, Lakeside'], ['7:30 AM', 'Shuttle to TX Speedway'], ...(w && w.schedule ? w.schedule.filter((s) => s.day === w.day).map((s) => [fmtH(s.from), s.name]) : [['All day', 'At the circuit']]), ['Evening', 'Back to the hotel']];
    rows.slice(0, 6).forEach(([a, b], i) => { g.fillStyle = '#d9b13b'; g.fillText(a, 40, 235 + i * 36); g.fillStyle = '#f4efe4'; g.fillText(b, 200, 235 + i * 36, W - 240); });
    driversBoard.needsUpdate = true;
  }
  function paintScreen(tex, tv = false) {
    const c = tex.userData.canvas, g = c.getContext('2d'), W = c.width, H = c.height, w = weekend(), R = env.race && env.race();
    // a race on track: the live TV pictures (racescreen.js), redrawn often by update()
    if (env.raceScreen && env.raceScreen.live()) { env.raceScreen.paint(g, W, H, { title: tv ? 'F1 TV · APARTMENT 44' : 'FOUR SEASONS F1 LOUNGE' }); tex.needsUpdate = true; return true; }
    g.fillStyle = '#0d0f14'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, W, H * 0.14);
    g.fillStyle = '#fff'; g.font = `bold ${Math.round(H * 0.07)}px "Segoe UI", sans-serif`; g.textAlign = 'left';
    g.fillText(`LIVE · ${w && w.session && w.session !== 'none' ? (w.sessionName || w.session).toUpperCase() : 'UNITED STATES GRAND PRIX'}`, W * 0.03, H * 0.095);
    g.textAlign = 'right'; g.fillText(`${dayName() ? dayName().toUpperCase() + ' ' : ''}${fmtH(hourNow())}`, W * 0.97, H * 0.095);
    const cars = R && R.cars ? R.cars.filter((x) => x.pos).slice().sort((a, b) => a.pos - b.pos).slice(0, 10) : [];
    g.textAlign = 'left'; g.font = `${Math.round(H * 0.058)}px "Segoe UI", sans-serif`;
    if (cars.length) cars.forEach((x, i) => { const yy = H * (0.22 + i * 0.075); g.fillStyle = i % 2 ? '#1a1d24' : '#151820'; g.fillRect(W * 0.03, yy - H * 0.05, W * 0.94, H * 0.07); g.fillStyle = '#ffd23b'; g.fillText(String(x.pos), W * 0.05, yy); g.fillStyle = '#' + ((x.colors && x.colors[0]) || 0xffffff).toString(16).padStart(6, '0'); g.fillRect(W * 0.11, yy - H * 0.04, W * 0.012, H * 0.05); g.fillStyle = '#fff'; g.fillText(`${x.name || x.code || ''}`, W * 0.14, yy); g.fillStyle = '#8e8e93'; g.textAlign = 'right'; g.fillText(x.team || '', W * 0.95, yy); g.textAlign = 'left'; });
    else { g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('Texas Speedway · Austin, Texas', W / 2, H * 0.5); }
    if (tv) { g.fillStyle = '#d9b13b'; g.font = `bold ${Math.round(H * 0.05)}px "Segoe UI", sans-serif`; g.textAlign = 'left'; g.fillText('F1 TV', W * 0.03, H * 0.96); }
    tex.needsUpdate = true;
  }

  // ================================================================== every frame
  let paintT = 0, saveT = 0, passT = 0, lastWhere = undefined;
  function update(dt, px, py, pz) {
    // parcels on their way (wherever you are)
    let changed = false;
    for (const o of orders) if (o.left > 0) { if (o.until && env.supply && env.supply.now() < o.until) continue;      // still waiting for the material
      o.left -= dt; changed = true;
      if (o.left <= 0 && o.to && env.homes && env.homes.home(o.to)) { o.gone = true; env.homes.send(o.to, [o], { carrier: o.carrier }); }    // the van takes it on to the mansion
      else if (o.left <= 0) say(`📦 Your ${o.emoji} ${o.name} has arrived at the Four Seasons Mail Room. Pick it up at the counter in the lobby.`, 7000); }
    if (orders.some((o) => o.gone)) { orders = orders.filter((o) => !o.gone); saveOrders(); }
    if (changed && (saveT -= dt) < 0) { saveT = 3; saveOrders(); }
    if ((passT -= dt) < 0) {                                   // a new race weekend: last weekend's pass has run out
      passT = 2; labelPass(); labelPass(RIDE_PASS);
      if (paddockPassExpired(env.owns)) {
        let told = null; try { told = localStorage.getItem(PASS_TOLD_KEY); } catch (e) { /* ok */ }
        if (told !== String(passWeekend())) { try { localStorage.setItem(PASS_TOLD_KEY, String(passWeekend())); } catch (e) { /* ok */ } say(`🎟️ It is Race Weekend ${weekendNow()}! Your Paddock Pass was for Race Weekend ${passWeekend()} and has run out. Order this weekend's pass in the 📦 Orders app; it comes to the Four Seasons mail room.`, 8000); }
      }
    }
    const dx = px - CX, dz = pz - CZ, near = dx * dx + dz * dz < 420 * 420;
    lob.g.visible = near && py < levelY(2) - 1;
    const inTower = Math.abs(dx) < (T0.x1 - T0.x0) / 2 + 1 && Math.abs(dz) < (T0.z1 - T0.z0) / 2 + 1;
    for (const L of [L16, L18, L20]) L.g.visible = inTower && Math.abs(py - L.y) < 2.4;
    if (!near) { if (crew[0].at) placeCrew(null); lastWhere = undefined; return; }
    const d = drivers(), h = hourNow();
    breakfastG.visible = h >= 6.5 && h < 11;
    const wk = weekend(), dep = (DRIVE.depart[(wk && wk.day) || 1] ?? 7.5) - 0.4;      // (at dep the drivers walk out to their cars: driverrides.js)
    const want = d === 'hotel' ? (h >= 6 && h < dep ? 'breakfast' : h >= 17 && h < 21.5 ? 'lounge' : null) : null;
    if (want !== lastWhere) { placeCrew(want); lastWhere = want; }
    // (a driver out for the evening, at the Rosso Racing Lounge's dinner: ferrarilounge.js sets env.away(name))
    if (want === 'lounge' && env.away) for (const c of crew) { const off = !!env.away(c.name); if (c.g.visible === off) c.g.visible = !off; }
    if (L18.g.visible) dndMat.color.setHex(d === 'hotel' && (h >= 21.5 || h < 6.4) ? 0xff2a40 : 0x6b1a22);
    for (let k = 0; k < counterParcels.length; k++) counterParcels[k].visible = k < arrived().length;
    if (plateT > 0 && (plateT -= dt) <= 0) myPlate.visible = false;
    if ((paintT -= dt) < 0) { paintT = 2.5; if (lob.g.visible) paintBoard(); if (L20.g.visible && paintScreen(screenTex)) paintT = 0.1; if (L16.g.visible && paintScreen(tvTex, true)) paintT = 0.1; }
    if (env.raceScreen && env.raceScreen.live() && (L20.g.visible || L16.g.visible)) env.raceScreen.want();   // (keep the race feed drawing while a TV is in view)
  }

  // ---- checks: footprints on one floor that run into each other
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) {
      const a = foot[i], b = foot[j];
      if (a[5] !== b[5] || a[0] === 'podium' || b[0] === 'podium') continue;
      if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${a[0]} × ${b[0]} (level ${a[5]})`);
    }
    for (const f of foot) if (f[1] < FS.x0 - 0.01 || f[3] > FS.x1 + 0.01 || f[2] < FS.z0 - 0.01 || f[4] > FS.z1 + 0.01) bad.push(`${f[0]} outside the block`);
    return bad;
  }

  return {
    group: root, update, amenities, env, foot, checkClear, levelY, HOME, FLOORS,
    near: (x, z) => (Math.abs(x - CX) < 60 && Math.abs(z - CZ) < 50 ? amenities : []),
    orders: () => orders.map((o) => ({ ...o })), order, receive, collect, catalog, addOnlineItems, paintPhone, openLift, closeLift, goFloor, drivers, hourNow, breakfastOpen,
    crew, levels: { lobby: lob.g, 16: L16.g, 18: L18.g, 20: L20.g }, suiteDoors,
    places: [{ name: 'Four Seasons Hotel, Austin', x: CX, z: 668, kind: 'stop' }],
  };
}
