// sahyatt.js — the Hyatt Regency San Antonio, on Alamo Plaza (the owner, 9 Dec 2026: "I would like for there to be a
// Hyatt in San Antonio that I can book online.")
//
// The real hotel (1981) stands between Alamo Plaza and the River Walk: sixteen storeys of warm concrete round a tall
// atrium, glass lifts riding up the atrium wall, and the Paseo del Alamo, a stepped stream of water that runs from the
// plaza through the lobby down to the river. Here it fills the block x 499..551, z 1077..1127 (sanantonio.js SA_SITES.hyatt):
//   the building     x 503..547, z 1081..1123: a two-storey glass lobby, then fifteen floors of rooms in four wings
//                    round an 18 x 16 m atrium open to a glass roof (58 m)
//   the lobby        doors on Alamo Plaza (east) and on the avenue facing the River Walk (west), the front desk, the
//                    Paseo del Alamo cascade, trees and the Atrium Cafe; two glass lifts on the atrium's south wall
//   Level 12         a balcony corridor over the atrium and three rooms facing south to the Tower of the Americas:
//                    1212 Two Queens, 1214 King, 1216 Riverwalk Suite. Your key card opens the one you booked.
//   the terrace      across the avenue, beside the River Walk railing (SA_SITES.hyattTerrace): tables and umbrellas
//
// BOOKING: the 🏨 Hyatt phone app (or the front desk) books a room for 1 to 3 nights, paid with Apple Pay (env.charge).
// A stay runs to 11 AM on the morning after the last night, in game time (env.gameHours: the supply chain's clock,
// hours since day 0). Kept in localStorage tcnm_hyatt_v1. Sleep in your bed: to 7 AM (env.sleep).
//
// Test hook: TCNM.saFx.hyatt (booking(), book(type, nights, free), cancel(), goFloor(n), rooms, levelY(n), checkClear()).
import * as THREE from 'three';
import { addBlocker, addInterior } from './world.js';
import { facadeBox, facadeMaterial, ROOF_MAT } from './gfx/city.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { makeWaterMaterial } from './gfx/water.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { registerPhoneApp } from './phone.js';

// ---------------------------------------------------------------- where it stands
export const HY = { x0: 503, x1: 547, z0: 1081, z1: 1123 };                  // the building's outside walls
export const ATRIUM = { x0: 516, x1: 534, z0: 1094, z1: 1110 };             // open from the lobby floor to the glass roof
const SITE = { x0: 499, x1: 551, z0: 1077, z1: 1127 };
const TERRACE = { x0: 467, x1: 481, z0: 1077, z1: 1127 };
const LOBBY_H = 7, STOREY = 3.4, FLOORS = 16;
const KEY = 'tcnm_hyatt_v1';
export const ROOMS = {
  queens: { id: 'queens', no: 1212, name: 'Two Queens', price: 180, x0: 516, x1: 522, blurb: 'Two queen beds, a desk and a view over Hemisfair.' },
  king: { id: 'king', no: 1214, name: 'King Room', price: 150, x0: 522, x1: 528, blurb: 'One king bed, an armchair and a view of the Tower of the Americas.' },
  suite: { id: 'suite', no: 1216, name: 'Riverwalk Suite', price: 400, x0: 528, x1: 540, blurb: 'A king bed, a sitting room with a sofa and a big TV, and the widest window in the hotel.' },
};
const CEIL = 3.0;                                                           // a guest floor's ceiling
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xc4dcea, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });          // evenly lit ceilings
const WATER_MAT = makeWaterMaterial({ color: 0x2f7a6a, opacity: 0.88, shore: false });
const C = {
  conc: 0xe2cfb2, concDk: 0xc2ad8e, stone: 0xd6c7ab, floor: 0xc9b493, carpet: 0x6a3a3a, carpetLt: 0x8a5a4a, wood: 0x6b4a32, woodLt: 0x9a7452,
  brass: 0xc9a352, bed: 0xf4f1ea, throw: 0x9a3b2c, sofa: 0x5a6a7a, plant: 0x3f6f3a, iron: 0x2a2d31, cream: 0xf0e8d8, tv: 0x15171a,
};

// the booking (in this browser): { type, no, nights, until (game hours), paid }
function loadBooking() { try { const b = JSON.parse(localStorage.getItem(KEY) || 'null'); return b && ROOMS[b.type] ? b : null; } catch (e) { return null; } }
function saveBooking(b) { try { if (b) localStorage.setItem(KEY, JSON.stringify(b)); else localStorage.removeItem(KEY); } catch (e) { /* this visit only */ } }

export function buildHyatt(root, env, foot) {
  const say = (m, t = 5000) => env.toast && env.toast(m, t);
  const FL = env.floorY;                                                     // the lobby floor (street level + a step)
  const levelY = (n) => (n <= 1 ? FL : FL + LOBBY_H + (n - 2) * STOREY);
  const TOP = levelY(FLOORS + 1);                                           // the roof
  const g = new THREE.Group(); g.name = 'hyatt'; root.add(g);
  const parts = [], glass = [], glow = [], ceil = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const people = [];
  const person = (look, x, y, z, face, sit = false) => { const q = mergeParts(personParts({ shirt: look[0], pants: look[1], skin: look[2], hair: look[3] ?? 0x3a2a1c, long: !!look[4] }, sit ? 'sit' : 'stand')); q.rotateY(face); q.translate(x, y + (sit ? 0.0 : 0), z); people.push(q); };
  const trees = [];

  // ---------------------------------------------------------------- outside: the four wings over a glass lobby
  const fmat = facadeMaterial('office', 0xead8bc, 1);                 // warm concrete, as the real one
  const up = TOP - levelY(2);
  const wing = (x0, z0, x1, z1) => { const m = facadeBox(x1 - x0, up, z1 - z0, fmat, ROOF_MAT); m.position.set((x0 + x1) / 2, levelY(2) + up / 2, (z0 + z1) / 2); g.add(m); };
  wing(HY.x0, HY.z0, HY.x1, ATRIUM.z0);                                    // north wing
  wing(HY.x0, ATRIUM.z1, HY.x1, HY.z1);                                    // south wing (Level 12's rooms are in it)
  wing(HY.x0, ATRIUM.z0, ATRIUM.x0, ATRIUM.z1);                            // west and east bars
  wing(ATRIUM.x1, ATRIUM.z0, HY.x1, ATRIUM.z1);
  // the slab between lobby and rooms, a deep concrete band, the parapet, and planted terraces stepping along the top
  for (const [x0, z0, x1, z1] of [[HY.x0 - 0.3, HY.z0 - 0.3, HY.x1 + 0.3, ATRIUM.z0], [HY.x0 - 0.3, ATRIUM.z1, HY.x1 + 0.3, HY.z1 + 0.3], [HY.x0 - 0.3, ATRIUM.z0, ATRIUM.x0, ATRIUM.z1], [ATRIUM.x1, ATRIUM.z0, HY.x1 + 0.3, ATRIUM.z1]]) P(B(x1 - x0, 1.0, z1 - z0), C.concDk, (x0 + x1) / 2, levelY(2) - 0.5, (z0 + z1) / 2);   // (a ring: the atrium stays open)
  for (const [x0, z0, x1, z1] of [[HY.x0, HY.z0, HY.x1, ATRIUM.z0], [HY.x0, ATRIUM.z1, HY.x1, HY.z1], [HY.x0, ATRIUM.z0, ATRIUM.x0, ATRIUM.z1], [ATRIUM.x1, ATRIUM.z0, HY.x1, ATRIUM.z1]]) {
    P(B(x1 - x0 + 0.4, 1.0, z1 - z0 + 0.4), C.concDk, (x0 + x1) / 2, TOP + 0.5, (z0 + z1) / 2);
  }
  for (const x of [HY.x0 + 0.5, HY.x1 - 0.5]) for (let n = 3; n <= FLOORS; n += 3) P(B(1.0, 0.7, HY.z1 - HY.z0 - 2), C.plant, x, levelY(n) - 0.2, (HY.z0 + HY.z1) / 2);   // the hanging gardens on the ends
  // the glass roof over the atrium: a pitched frame
  { const cx = (ATRIUM.x0 + ATRIUM.x1) / 2, cz = (ATRIUM.z0 + ATRIUM.z1) / 2, w = ATRIUM.x1 - ATRIUM.x0, d = ATRIUM.z1 - ATRIUM.z0;
    for (const s of [-1, 1]) {
      const a = Math.atan2(2.4, d / 2);
      glass.push({ geo: B(w, 0.05, Math.hypot(d / 2, 2.4)), color: 0xffffff, x: cx, y: TOP + 1.2, z: cz + s * d / 4, rx: s * a });
      for (let x = ATRIUM.x0; x <= ATRIUM.x1 + 0.01; x += 3) P(B(0.12, 0.12, Math.hypot(d / 2, 2.4)), C.iron, x, TOP + 1.25, cz + s * d / 4, 0, s * a);
    }
    P(B(w, 0.16, 0.16), C.iron, cx, TOP + 2.4, cz);
  }
  // the name, lit at night, on the plaza front and the river front, and on the roof
  sign(g, 'HYATT REGENCY', '#2a1c14', '#f6e8c8', 16, 2.2, HY.x1 + 0.12, TOP - 3, (HY.z0 + HY.z1) / 2, Math.PI / 2, { lit: true });
  sign(g, 'HYATT REGENCY', '#2a1c14', '#f6e8c8', 16, 2.2, HY.x0 - 0.12, TOP - 3, (HY.z0 + HY.z1) / 2, -Math.PI / 2, { lit: true });
  sign(g, 'HYATT REGENCY SAN ANTONIO', '#2a1c14', '#f6e8c8', 18, 2.0, (HY.x0 + HY.x1) / 2, TOP - 3, HY.z1 + 0.12, 0, { lit: true });
  // the canopies over both doors
  for (const [x, s] of [[HY.x1, 1], [HY.x0, -1]]) {
    P(B(4.5, 0.35, 9), C.concDk, x + s * 2.25, FL + 4.2, 1102);
    for (const dz of [-4, 4]) P(CY(0.12, 0.12, 4.0, 10), C.iron, x + s * 4.2, FL + 2.0, 1102 + dz);
    glow.push({ geo: B(4.2, 0.05, 8.6), color: 0xffe6b0, x: x + s * 2.25, y: FL + 4.0, z: 1102 });
  }
  // the land round it: paving, a step up to the doors, planters with oaks along the plaza
  P(B(SITE.x1 - SITE.x0, 0.12, SITE.z1 - SITE.z0), C.stone, (SITE.x0 + SITE.x1) / 2, FL - 0.06, (SITE.z0 + SITE.z1) / 2);
  for (const z of [1084, 1092, 1112, 1120]) { P(CY(1.4, 1.4, 0.6, 20), C.concDk, HY.x1 + 2.2, FL + 0.3, z); trees.push([HY.x1 + 2.2, FL + 0.6, z, 0.75]); addBlocker(HY.x1 + 2.2, z, 0, 1.4, 1.4, FL + 0.6); }

  // ---------------------------------------------------------------- the lobby: glass walls, doors east and west
  const LH = LOBBY_H - 0.4;
  const glassRun = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    glass.push({ geo: B(0.05, LH - 0.3, len), color: 0xffffff, x: mx, y: FL + 0.15 + (LH - 0.3) / 2, z: mz, ry });
    P(B(0.25, 0.3, len), C.iron, mx, FL + 0.15, mz, ry); P(B(0.3, 0.4, len), C.iron, mx, FL + LH, mz, ry);
    for (let s = 0; s <= len + 0.01; s += 2.2) P(B(0.12, LH, 0.12), C.iron, x0 + (x1 - x0) * s / len, FL + LH / 2, z0 + (z1 - z0) * s / len, ry);
    addBlocker(mx, mz, ry, 0.2, len / 2, FL + LOBBY_H - 1.1, FL - 0.5);   // (up to the wings' slab, whose blockers start at FL + 6)
  };
  glassRun(HY.x0, HY.z0, HY.x1, HY.z0); glassRun(HY.x0, HY.z1, HY.x1, HY.z1);
  for (const x of [HY.x0, HY.x1]) { glassRun(x, HY.z0, x, 1100); glassRun(x, 1104, x, HY.z1); P(B(0.4, LH - 2.6, 4.0), C.iron, x, FL + 2.6 + (LH - 2.6) / 2, 1102); }
  // the stone piers holding up the wings at the atrium's corners
  for (const x of [ATRIUM.x0, ATRIUM.x1]) for (const z of [ATRIUM.z0, ATRIUM.z1]) { P(B(1.2, LOBBY_H, 1.2), C.concDk, x, FL + LOBBY_H / 2, z); addBlocker(x, z, 0, 0.65, 0.65, FL + LOBBY_H - 1.1); }
  // floor and ceilings (under the wings); the lobby is one walk-in room
  P(B(HY.x1 - HY.x0 - 0.4, 0.14, HY.z1 - HY.z0 - 0.4), C.floor, (HY.x0 + HY.x1) / 2, FL + 0.07, (HY.z0 + HY.z1) / 2);
  addInterior((HY.x0 + HY.x1) / 2, (HY.z0 + HY.z1) / 2, 0, (HY.x1 - HY.x0) / 2 - 0.3, (HY.z1 - HY.z0) / 2 - 0.3, FL + 0.14, FL + LOBBY_H - 0.1);
  for (const [x0, z0, x1, z1] of [[HY.x0, HY.z0, HY.x1, ATRIUM.z0], [HY.x0, ATRIUM.z1, HY.x1, HY.z1], [HY.x0, ATRIUM.z0, ATRIUM.x0, ATRIUM.z1], [ATRIUM.x1, ATRIUM.z0, HY.x1, ATRIUM.z1]]) {
    ceil.push({ geo: B(x1 - x0 - 0.2, 0.1, z1 - z0 - 0.2), color: 0xd8cfc0, x: (x0 + x1) / 2, y: FL + LOBBY_H - 1.06, z: (z0 + z1) / 2 });
    for (let x = x0 + 3; x < x1 - 1; x += 5) for (let z = z0 + 3; z < z1 - 1; z += 5) glow.push({ geo: CY(0.35, 0.35, 0.06, 12), color: 0xfff0d0, x, y: FL + LOBBY_H - 1.13, z });
  }
  // THE PASEO DEL ALAMO: a stream in a stone channel along the north side, stepping down westward in four falls,
  // from the plaza doors towards the River Walk
  { const z0 = 1084.4, z1 = 1088.6, cz = (z0 + z1) / 2, steps = [[505, 515, 0.18], [515, 525, 0.42], [525, 535, 0.66], [535, 545, 0.9]];
    for (const [x0, x1, h] of steps) {
      P(B(x1 - x0, h, 0.5), C.stone, (x0 + x1) / 2, FL + h / 2, z0 - 0.25); P(B(x1 - x0, h, 0.5), C.stone, (x0 + x1) / 2, FL + h / 2, z1 + 0.25);
      P(B(x1 - x0, 0.1, z1 - z0), 0x5a6a5a, (x0 + x1) / 2, FL + 0.05, cz);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), WATER_MAT); w.position.set((x0 + x1) / 2, FL + h - 0.12, cz); g.add(w);
      glass.push({ geo: B(0.04, h - 0.1, z1 - z0 - 0.1), color: 0xe8f4ff, x: x0 + 0.02, y: FL + (h - 0.1) / 2, z: cz });   // the falling sheet of water
    }
    for (let x = 507; x < 545; x += 6) { P(CY(0.55, 0.65, 0.5, 14), C.concDk, x, FL + 0.25, z0 - 1.3); trees.push([x, FL + 0.5, z0 - 1.3, 0.42]); }
    addBlocker(525, cz, 0, 20.2, (z1 - z0) / 2 + 0.5, FL + 1.0);
    addBlocker(525, z0 - 1.3, 0, 19.2, 0.7, FL + 1.0);
  }
  // THE FRONT DESK on the south side, under the sign, with two clerks
  const DESK = { x: 525, z: 1119.4 };
  { P(B(12, 1.1, 1.0), C.stone, DESK.x, FL + 0.55, DESK.z); P(B(12.3, 0.08, 1.2), 0x3a2a22, DESK.x, FL + 1.14, DESK.z);
    P(B(14, 3.2, 0.2), C.woodLt, DESK.x, FL + 1.8, HY.z1 - 0.5);
    sign(g, 'HYATT REGENCY', '#6b4a32', '#f6e8c8', 6.4, 0.9, DESK.x, FL + 2.6, HY.z1 - 0.62, Math.PI, { lit: true, sub: 'SAN ANTONIO · ON THE RIVER WALK' });
    addBlocker(DESK.x, DESK.z, 0, 6.2, 0.6, FL + 1.2);
    person([0x1c2a3a, 0x1c1c22, 0xe0b090, 0x2a1c12], DESK.x - 2.5, FL + 0.14, DESK.z + 1.4, Math.PI);
    person([0x1c2a3a, 0x1c1c22, 0x8a5a3a, 0x1a1210, true], DESK.x + 2.5, FL + 0.14, DESK.z + 1.4, Math.PI);
    addBlocker(DESK.x, DESK.z + 1.5, 0, 6, 0.6, FL + 2); }
  // the Atrium Cafe: tables under the atrium's trees, a bar on the west side
  { const rng = mulberry32(1981);
    for (const [x, z] of [[519, 1098], [531, 1098], [519, 1106], [531, 1106]]) {
      P(CY(1.0, 1.1, 0.7, 18), C.concDk, x, FL + 0.35, z); trees.push([x, FL + 0.7, z, 0.9]); addBlocker(x, z, 0, 1.05, 1.05, FL + 0.7);
    }
    for (const [x, z] of [[525, 1097.5], [525, 1101.5], [509, 1094], [509, 1110], [541, 1094], [541, 1110], [513, 1116]]) {
      P(CY(0.45, 0.45, 0.05, 16), C.cream, x, FL + 0.76, z); P(CY(0.05, 0.05, 0.74, 8), C.iron, x, FL + 0.38, z);
      for (const a of [0, Math.PI]) { P(B(0.45, 0.06, 0.45), C.wood, x + Math.cos(a) * 0.75, FL + 0.46, z + Math.sin(a) * 0.75); P(B(0.45, 0.5, 0.06), C.wood, x + Math.cos(a) * 0.98, FL + 0.74, z + Math.sin(a) * 0.75 * 0.1 + Math.sin(a) * 0.75, a + Math.PI / 2); }
      addBlocker(x, z, 0, 0.5, 0.5, FL + 0.8);
      if (rng() < 0.6) person([[0xc04a3a, 0x2a6aa0, 0xe8c04a, 0x3a8a5a][Math.floor(rng() * 4)], 0x2a3550, [0xf0c8a8, 0xc08a60, 0x8a5a3a][Math.floor(rng() * 3)], 0x2a1c12, rng() < 0.5], x + 0.75, FL + 0.14, z, -Math.PI / 2, true);
    }
    P(B(1.0, 1.1, 7), C.wood, 507.5, FL + 0.55, 1116.5); P(B(1.2, 0.08, 7.2), 0x3a2a22, 507.5, FL + 1.14, 1116.5); addBlocker(507.5, 1116.5, 0, 0.6, 3.6, FL + 1.2);
    sign(g, 'ATRIUM CAFE', '#3a2a22', '#f2e2c0', 3.6, 0.6, HY.x0 + 0.5, FL + 2.8, 1116.5, Math.PI / 2, { lit: true });
  }

  // ---------------------------------------------------------------- the atrium: balconies on every floor, glass lifts
  for (let n = 2; n <= FLOORS; n++) {
    const y = levelY(n);
    for (const [x0, z0, x1, z1, ax] of [[ATRIUM.x0, ATRIUM.z0, ATRIUM.x1, ATRIUM.z0 + 0.9], [ATRIUM.x0, ATRIUM.z1 - 0.9, ATRIUM.x1, ATRIUM.z1], [ATRIUM.x0, ATRIUM.z0, ATRIUM.x0 + 0.9, ATRIUM.z1], [ATRIUM.x1 - 0.9, ATRIUM.z0, ATRIUM.x1, ATRIUM.z1]]) {
      P(B(x1 - x0, 0.3, z1 - z0), C.conc, (x0 + x1) / 2, y - 0.15, (z0 + z1) / 2);
      P(B(Math.max(0.15, x1 - x0 - 0.1), 0.5, Math.max(0.15, z1 - z0 - 0.1)), C.plant, (x0 + x1) / 2, y + 0.25, (z0 + z1) / 2);   // the trailing plants
    }
    glow.push({ geo: B(ATRIUM.x1 - ATRIUM.x0, 0.05, 0.12), color: 0xffe6b0, x: (ATRIUM.x0 + ATRIUM.x1) / 2, y: y - 0.32, z: ATRIUM.z0 + 0.95 });
    glow.push({ geo: B(ATRIUM.x1 - ATRIUM.x0, 0.05, 0.12), color: 0xffe6b0, x: (ATRIUM.x0 + ATRIUM.x1) / 2, y: y - 0.32, z: ATRIUM.z1 - 0.95 });
  }
  // two glass lifts riding the south wall (the real ones are the atrium's famous sight)
  const LIFTS = [522.5, 527.5].map((x, i) => ({ x, z: ATRIUM.z1 - 1.7, m: null, ph: i * 0.5 }));
  { const cab = mergeParts([{ geo: B(2.0, 0.2, 1.6), color: C.brass, y: 0 }, { geo: B(2.0, 0.2, 1.6), color: C.brass, y: 2.6 }, ...[[-0.95, -0.75], [0.95, -0.75], [-0.95, 0.75], [0.95, 0.75]].map(([x, z]) => ({ geo: B(0.1, 2.6, 0.1), color: C.brass, x, y: 1.3, z }))]);
    const gl = new THREE.BoxGeometry(1.9, 2.4, 1.5);
    for (const l of LIFTS) {
      l.m = new THREE.Group(); l.m.position.set(l.x, FL, l.z);
      l.m.add(new THREE.Mesh(cab, PART_MAT)); const gm = new THREE.Mesh(gl, GLASS_MAT); gm.position.y = 1.3; l.m.add(gm);
      g.add(l.m);
      P(B(0.2, TOP - FL, 0.2), C.brass, l.x, (FL + TOP) / 2, ATRIUM.z1 - 0.65);
    }
    addBlocker(525, ATRIUM.z1 - 1.7, 0, 3.4, 0.9, FL + 2.8);
  }

  // ---------------------------------------------------------------- Level 12: the balcony corridor and three rooms
  const L12 = new THREE.Group(); L12.name = 'hyatt:level12'; L12.visible = false; g.add(L12);
  const rp = [], rglass = [], rglow = [], rceil = [];
  const RP = (geo, color, x, y, z, ry = 0) => rp.push({ geo, color, x, y, z, ry });
  const y12 = levelY(12), COR = { z0: ATRIUM.z1 - 0.9, z1: ATRIUM.z1 + 2.4 };            // the corridor: the balcony and the wing's edge
  const RZ = { z0: COR.z1 + 0.1, z1: HY.z1 - 0.3 };                                     // the rooms, to the south windows
  // the floor and the walk-in volumes
  RP(B(ATRIUM.x1 - ATRIUM.x0 + 6, 0.3, COR.z1 - COR.z0), C.carpet, (ATRIUM.x0 + ATRIUM.x1) / 2 + 3, y12 - 0.15, (COR.z0 + COR.z1) / 2);
  addInterior((ATRIUM.x0 + ATRIUM.x1) / 2 + 3, (COR.z0 + COR.z1) / 2, 0, (ATRIUM.x1 - ATRIUM.x0 + 6) / 2, (COR.z1 - COR.z0) / 2, y12, y12 + CEIL);
  // the balcony rail over the atrium (glass, a brass top) with a gap where the lifts stop
  for (const [x0, x1] of [[ATRIUM.x0 + 0.9, 521.2], [528.8, ATRIUM.x1 - 0.9]]) {
    rglass.push({ geo: B(x1 - x0, 1.0, 0.04), color: 0xffffff, x: (x0 + x1) / 2, y: y12 + 0.5, z: COR.z0 + 0.05 });
    RP(B(x1 - x0, 0.06, 0.1), C.brass, (x0 + x1) / 2, y12 + 1.05, COR.z0 + 0.05);
    addBlocker((x0 + x1) / 2, COR.z0 + 0.05, 0, (x1 - x0) / 2, 0.15, y12 + 1.1, y12 - 0.5);
  }
  addBlocker(525, COR.z0 - 0.15, 0, 3.8, 0.2, y12 + 3, y12 - 0.5);          // the lift doors' landing edge (a lift is always there)
  addBlocker(ATRIUM.x0 - 0.15, (COR.z0 + COR.z1) / 2, 0, 0.15, (COR.z1 - COR.z0) / 2, y12 + CEIL, y12 - 0.5);
  addBlocker(ATRIUM.x1 + 6.15, (COR.z0 + COR.z1) / 2, 0, 0.15, (COR.z1 - COR.z0) / 2, y12 + CEIL, y12 - 0.5);
  RP(B(0.2, CEIL, COR.z1 - COR.z0), C.cream, ATRIUM.x0 - 0.1, y12 + CEIL / 2, (COR.z0 + COR.z1) / 2);
  RP(B(0.2, CEIL, COR.z1 - COR.z0), C.cream, ATRIUM.x1 + 6.1, y12 + CEIL / 2, (COR.z0 + COR.z1) / 2);
  rceil.push({ geo: B(ATRIUM.x1 - ATRIUM.x0 + 6, 0.06, COR.z1 - COR.z0), color: 0xe4dccb, x: (ATRIUM.x0 + ATRIUM.x1) / 2 + 3, y: y12 + CEIL, z: (COR.z0 + COR.z1) / 2 });
  // the rooms
  const doors = {};
  for (const r of Object.values(ROOMS)) {
    const cx = (r.x0 + r.x1) / 2, cz = (RZ.z0 + RZ.z1) / 2, w = r.x1 - r.x0, d = RZ.z1 - RZ.z0, dx = r.x0 + 1.4;
    RP(B(w, 0.3, d), C.carpetLt, cx, y12 - 0.15, cz);
    rceil.push({ geo: B(w, 0.06, d), color: 0xeee6d6, x: cx, y: y12 + CEIL, z: cz });
    addInterior(cx, cz, 0, w / 2 - 0.15, d / 2 - 0.15, y12, y12 + CEIL);
    // the corridor wall with the door (a gap 1.0 m wide from dx - 0.5)
    const wz = RZ.z0 - 0.05;
    RP(B(dx - 0.5 - r.x0, CEIL, 0.15), C.cream, (r.x0 + dx - 0.5) / 2, y12 + CEIL / 2, wz);
    RP(B(r.x1 - dx - 0.5, CEIL, 0.15), C.cream, (dx + 0.5 + r.x1) / 2, y12 + CEIL / 2, wz);
    RP(B(1.0, CEIL - 2.2, 0.15), C.cream, dx, y12 + 2.2 + (CEIL - 2.2) / 2, wz);
    addBlocker((r.x0 + dx - 0.5) / 2, wz, 0, (dx - 0.5 - r.x0) / 2, 0.12, y12 + CEIL, y12 - 0.5);
    addBlocker((dx + 0.5 + r.x1) / 2, wz, 0, (r.x1 - dx - 0.5) / 2, 0.12, y12 + CEIL, y12 - 0.5);
    const door = new THREE.Mesh(B(1.0, 2.2, 0.06), new THREE.MeshStandardMaterial({ color: C.wood, roughness: 0.6 }));
    door.position.set(dx, y12 + 1.1, wz - 0.02); L12.add(door);
    const dblk = addBlocker(dx, wz, 0, 0.5, 0.15, y12 + 2.2, y12 - 0.5);
    doors[r.id] = { mesh: door, blk: dblk, x: dx, z: wz, open: false };
    sign(L12, String(r.no), '#3a2a22', '#e6c66a', 0.36, 0.2, dx + 0.75, y12 + 1.5, wz - 0.09, Math.PI);
    // the dividing walls between rooms, the window wall on the south
    RP(B(0.15, CEIL, d), C.cream, r.x1, y12 + CEIL / 2, cz); addBlocker(r.x1, cz, 0, 0.1, d / 2, y12 + CEIL, y12 - 0.5);
    RP(B(w, 0.4, 0.2), C.cream, cx, y12 + 0.2, RZ.z1); RP(B(w, 0.3, 0.2), C.cream, cx, y12 + CEIL - 0.15, RZ.z1);
    rglass.push({ geo: B(w, CEIL - 0.7, 0.04), color: 0xffffff, x: cx, y: y12 + 0.4 + (CEIL - 0.7) / 2, z: RZ.z1 });
    addBlocker(cx, RZ.z1, 0, w / 2, 0.15, y12 + CEIL, y12 - 0.5);
    // the bathroom by the door (a closed box with its own door drawn on), a wardrobe
    RP(B(2.4, CEIL, 2.6), C.cream, r.x0 + 4.2 > r.x1 - 1 ? r.x1 - 1.3 : r.x0 + 4.0, y12 + CEIL / 2, RZ.z0 + 1.4);
    { const bx = r.x0 + 4.2 > r.x1 - 1 ? r.x1 - 1.3 : r.x0 + 4.0; addBlocker(bx, RZ.z0 + 1.4, 0, 1.25, 1.35, y12 + CEIL, y12 - 0.5); RP(B(0.8, 2.0, 0.04), C.woodLt, bx - 0.7, y12 + 1.0, RZ.z0 + 2.72); }
    // the bed(s) against the side wall, facing the TV
    const beds = r.id === 'queens' ? [[r.x0 + 1.3, RZ.z0 + 5.0, 1.5], [r.x0 + 1.3, RZ.z0 + 7.6, 1.5]] : [[r.x0 + 1.4, RZ.z0 + 6.0, 1.9]];
    for (const [bx, bz, bw] of beds) {
      RP(B(2.1, 0.5, bw), C.wood, bx, y12 + 0.25, bz); RP(B(2.0, 0.22, bw - 0.08), C.bed, bx, y12 + 0.6, bz);
      RP(B(0.9, 0.06, bw), C.throw, bx + 0.5, y12 + 0.73, bz); RP(B(0.45, 0.16, bw * 0.4), C.bed, bx - 0.75, y12 + 0.79, bz - bw * 0.22); RP(B(0.45, 0.16, bw * 0.4), C.bed, bx - 0.75, y12 + 0.79, bz + bw * 0.22);
      RP(B(0.12, 1.3, bw + 0.3), C.wood, r.x0 + 0.15, y12 + 0.65, bz);
      addBlocker(bx, bz, 0, 1.05, bw / 2, y12 + 0.75, y12 - 0.5);
      rglow.push({ geo: CY(0.12, 0.18, 0.25, 12), color: 0xffe0a0, x: r.x0 + 0.4, y: y12 + 0.95, z: bz + bw / 2 + 0.35 });
    }
    // the TV on the other wall, a desk, a chair; the suite's sofa
    const tvx = r.id === 'suite' ? r.x0 + 6.2 - 0.14 : r.x1 - 0.2;
    RP(B(0.08, 0.75, 1.3), C.tv, tvx, y12 + 1.4, RZ.z0 + 6.0);
    rglow.push({ geo: B(0.02, 0.66, 1.2), color: 0x3a6a9a, x: tvx - 0.06, y: y12 + 1.4, z: RZ.z0 + 6.0 });
    if (r.id !== 'suite') { RP(B(0.5, 0.75, 1.4), C.woodLt, tvx - 0.3, y12 + 0.38, RZ.z0 + 8.2); addBlocker(tvx - 0.3, RZ.z0 + 8.2, 0, 0.3, 0.7, y12 + 0.8, y12 - 0.5); }
    if (r.id === 'suite') {
      RP(B(0.9, 0.45, 2.4), C.sofa, r.x0 + 9.5, y12 + 0.23, RZ.z0 + 6.0); RP(B(0.25, 0.5, 2.4), C.sofa, r.x0 + 9.9, y12 + 0.7, RZ.z0 + 6.0);
      RP(B(0.04, 1.1, 2.0), C.tv, r.x1 - 0.12, y12 + 1.5, RZ.z0 + 6.0);
      rglow.push({ geo: B(0.02, 1.0, 1.9), color: 0x3a6a9a, x: r.x1 - 0.16, y: y12 + 1.5, z: RZ.z0 + 6.0 });
      RP(B(0.15, CEIL, 7.4), C.cream, r.x0 + 6.2, y12 + CEIL / 2, RZ.z0 + 3.7); addBlocker(r.x0 + 6.2, RZ.z0 + 3.7, 0, 0.1, 3.7, y12 + CEIL, y12 - 0.5);
      addBlocker(r.x0 + 9.6, RZ.z0 + 6.0, 0, 0.5, 1.2, y12 + 0.6, y12 - 0.5);
    }
    rglow.push({ geo: CY(0.3, 0.3, 0.04, 14), color: 0xfff0d0, x: cx, y: y12 + CEIL - 0.04, z: cz });
  }
  { if (rp.length) { const m = new THREE.Mesh(mergeParts(rp), PART_MAT); m.receiveShadow = true; L12.add(m); }
    if (rglass.length) { const m = new THREE.Mesh(mergeParts(rglass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; L12.add(m); }
    if (rglow.length) L12.add(new THREE.Mesh(mergeParts(rglow), LIGHT_MAT));
    if (rceil.length) L12.add(new THREE.Mesh(mergeParts(rceil), CEIL_MAT)); }
  // the south wing is solid above and below Level 12 (you can only be inside it on that floor)
  addBlocker((HY.x0 + HY.x1) / 2, (ATRIUM.z1 + HY.z1) / 2, 0, (HY.x1 - HY.x0) / 2, (HY.z1 - ATRIUM.z1) / 2, y12 - 0.4, levelY(2) - 1);
  addBlocker((HY.x0 + HY.x1) / 2, (ATRIUM.z1 + HY.z1) / 2, 0, (HY.x1 - HY.x0) / 2, (HY.z1 - ATRIUM.z1) / 2, TOP + 1, y12 + CEIL + 0.2);
  for (const [x0, z0, x1, z1] of [[HY.x0, HY.z0, HY.x1, ATRIUM.z0], [HY.x0, ATRIUM.z0, ATRIUM.x0, ATRIUM.z1], [ATRIUM.x1, ATRIUM.z0, HY.x1, ATRIUM.z1]]) addBlocker((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, TOP + 1, levelY(2) - 1);

  // ---------------------------------------------------------------- the River Walk terrace across the avenue
  { const T = TERRACE;
    P(B(T.x1 - T.x0, 0.1, T.z1 - T.z0), 0xd2bf9c, (T.x0 + T.x1) / 2, FL - 0.05, (T.z0 + T.z1) / 2);
    const umb = [0x7a2a2a, 0xe0c890, 0x2a4a6a];
    for (let k = 0, z = T.z0 + 6; z < T.z1 - 4; z += 9, k++) {
      const x = (T.x0 + T.x1) / 2;
      P(CY(0.45, 0.45, 0.05, 16), C.cream, x, FL + 0.76, z); P(CY(0.05, 0.05, 0.74, 8), C.iron, x, FL + 0.38, z);
      P(CY(0.04, 0.04, 2.4, 8), C.iron, x, FL + 1.2, z); P(new THREE.ConeGeometry(1.6, 0.6, 16, 1, true), umb[k % 3], x, FL + 2.5, z);
      for (const s of [-1, 1]) P(B(0.45, 0.45, 0.45), C.wood, x + s * 0.8, FL + 0.23, z);
      addBlocker(x, z, 0, 1.1, 0.6, FL + 0.9);
    }
    sign(g, 'HYATT RIVER WALK TERRACE', '#2a1c14', '#f6e8c8', 6, 0.7, T.x1 - 0.2, FL + 2.4, T.z0 + 2, -Math.PI / 2, { lit: true, sub: 'PASEO DEL ALAMO' });
    P(B(0.12, 2.4, 0.12), C.iron, T.x1 - 0.2, FL + 1.2, T.z0 + 0.8); P(B(0.12, 2.4, 0.12), C.iron, T.x1 - 0.2, FL + 1.2, T.z0 + 3.2);
  }

  // ---------------------------------------------------------------- merge
  if (trees.length) g.add(treeField(trees, broadleafGeometry(53, { height: 3.0, spread: 2.6, dark: 0x2c5a24, light: 0x6f9a48 }), broadleafGeometryLow(53, { height: 3.0, spread: 2.6 }), { rng: mulberry32(1982) }));
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  if (glass.length) { const m = new THREE.Mesh(mergeParts(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; g.add(m); }
  if (glow.length) g.add(new THREE.Mesh(mergeParts(glow), LIGHT_MAT));
  if (ceil.length) g.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
  if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; g.add(m); }
  foot.push(['Hyatt Regency', HY.x0 - 4.5, HY.z0, HY.x1 + 4.5, HY.z1]);
  foot.push(['Hyatt terrace', TERRACE.x0, TERRACE.z0, TERRACE.x1, TERRACE.z1]);

  // ================================================================ the booking
  let booking = loadBooking();
  const hoursNow = () => (env.gameHours ? env.gameHours() : 0);
  const hourOfDay = () => { const t = env.clockHour ? env.clockHour() : 0; return ((6 + t * 24) % 24 + 24) % 24; };
  function valid() {
    if (booking && hoursNow() >= booking.until) { say(`🏨 Your stay at the Hyatt Regency San Antonio has ended (check-out was 11 AM). Thank you for staying! Book again any time in the 🏨 Hyatt app.`, 7000); booking = null; saveBooking(null); setDoors(); }
    return booking;
  }
  function book(type, nights, free = false) {
    const r = ROOMS[type]; if (!r) return false;
    nights = Math.max(1, Math.min(3, nights | 0));
    const done = () => {
      const T = hoursNow(), day = Math.floor((T - 6) / 24);               // a night that starts before 6 AM is the night before
      booking = { type, no: r.no, nights, until: (day + nights) * 24 + 11, paid: r.price * nights };
      saveBooking(booking); setDoors();
      say(`🏨 Booked! ${r.name}, room ${r.no}, for ${nights} night${nights > 1 ? 's' : ''}. Your key card is on your phone. The Hyatt Regency is on Alamo Plaza in San Antonio: take the glass lift to Level 12.`, 8000);
    };
    if (free || !env.charge) { done(); return true; }
    env.charge('Hyatt Regency San Antonio', r.price * nights, done, `🏨 ${r.name} · ${nights} night${nights > 1 ? 's' : ''} · room ${r.no}`);
    return true;
  }
  function cancel() { booking = null; saveBooking(null); setDoors(); }
  function setDoors() {
    for (const [id, d] of Object.entries(doors)) {
      const open = !!(booking && booking.type === id);
      d.open = open; d.blk.topY = open ? -Infinity : levelY(12) + 2.2;
      d.mesh.rotation.y = open ? -1.3 : 0; d.mesh.position.x = d.x + (open ? -0.45 : 0); d.mesh.position.z = d.z + (open ? 0.45 : -0.02);
    }
  }
  setDoors();
  function stayWords() {
    const b = valid(); if (!b) return null;
    const left = b.until - hoursNow(), nights = Math.max(0, Math.ceil((left - 11) / 24));
    return `${ROOMS[b.type].name}, room ${b.no} · check-out 11 AM${nights > 0 ? `, ${nights} more night${nights > 1 ? 's' : ''}` : ' today'}`;
  }

  // ---------------------------------------------------------------- the lift panel
  let liftEl = null, liftKeys = null;
  const STOPS = [{ n: 1, name: 'Lobby', sub: 'Front desk, the Atrium Cafe, the Paseo del Alamo' }, { n: 12, name: 'Level 12', sub: 'Guest rooms 1212, 1214 and 1216' }];
  function closeLift() { if (liftEl) { liftEl.remove(); liftEl = null; } if (liftKeys) { window.removeEventListener('keydown', liftKeys, true); liftKeys = null; } }
  function goFloor(n, ctx) {
    closeLift();
    const moveTo = (ctx && ctx.moveTo) || env.moveTo; if (!moveTo) return;
    if (n === 12 && !valid()) { say('🔑 Level 12 needs a room key. Book a room in the 🏨 Hyatt app on your phone, or at the front desk.', 6000); return; }
    if (n === 12) { moveTo(525, levelY(12) + 0.05, COR.z0 + 1.4); say(`🛗 Ding! Level 12. Your room is ${booking.no}: along the balcony, the door is open for your key card. Look down: the atrium is ${Math.round(levelY(12) - FL)} m below!`, 6500); }
    else { moveTo(525, FL + 0.2, ATRIUM.z1 - 3.4); say('🛗 Ding! The lobby.', 2500); }
  }
  function openLift(from, ctx) {
    closeLift();
    liftEl = document.createElement('div');
    liftEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#2a1c14;border:2px solid #e6c66a;border-radius:16px;padding:16px 18px;color:#f6e8c8;font:15px Georgia,serif;min-width:300px;box-shadow:0 10px 40px #000a';
    liftEl.innerHTML = `<div style="font:600 18px Georgia,serif;color:#e6c66a;margin-bottom:10px">🛗 HYATT REGENCY · GLASS LIFT</div>${STOPS.map((f, i) => `<button type="button" data-n="${f.n}" style="display:block;width:100%;text-align:left;margin:6px 0;padding:10px 12px;border-radius:10px;border:1px solid ${f.n === from ? '#555' : '#e6c66a'};background:${f.n === from ? '#3a2a22' : '#4a3426'};color:#f6e8c8;font:15px Georgia,serif;cursor:pointer"><b>${i + 1} · ${f.name}</b>${f.n === 12 && !valid() ? ' 🔒' : ''}<br><span style="color:#d8c8a8;font-size:13px">${f.sub}${f.n === from ? ' (you are here)' : ''}</span></button>`).join('')}<div style="color:#b8a888;font-size:12px;margin-top:8px">Press 1 or 2, or Esc to stay.</div>`;
    document.body.appendChild(liftEl);
    liftEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { const n = +b.dataset.n; if (n === from) closeLift(); else goFloor(n, ctx); }));
    liftKeys = (e) => {
      const k = e.key;
      if (k === 'Escape') closeLift();
      else if (k === '1' || k === '2') { const f = STOPS[+k - 1]; if (f.n === from) closeLift(); else goFloor(f.n, ctx); }
      else return;
      e.stopPropagation(); e.preventDefault();
    };
    window.addEventListener('keydown', liftKeys, true);
  }

  // ---------------------------------------------------------------- sleep
  function sleep(r) {
    const h = hourOfDay(), hrs = (7 - h + 24) % 24;
    if (hrs < 0.25 || hrs > 20) { say('🛏️ It is morning already. Breakfast is in the Atrium Cafe downstairs!', 4000); return; }
    if (env.sleep) env.sleep(hrs);
    say(`🛏️ Good night in room ${r.no}! … ☀️ 7:00 AM. The sun is coming up behind the Tower of the Americas.${valid() ? '' : ''}`, 7000);
  }

  // ---------------------------------------------------------------- the things you press E at
  const lobbyAm = [
    { x: DESK.x, z: DESK.z - 1.3, y: FL + 0.14, r: 2.8, label: () => (valid() ? `🏨 Press E — front desk (${stayWords()})` : '🏨 Press E — front desk: book a room'), use: () => {
      if (valid()) { say(`🏨 "Welcome back! ${stayWords()}. The glass lifts are behind you, across the atrium."`, 6000); return; }
      if (env.openApp) env.openApp('hyatt'); else say('🏨 Book a room in the 🏨 Hyatt app on your phone.', 5000);
    } },
    { x: 525, z: ATRIUM.z1 - 3.2, y: FL + 0.14, r: 2.6, label: '🛗 Press E — the glass lifts', use: (ctx) => openLift(1, ctx) },
    { x: 525, z: 1090.6, y: FL + 0.14, r: 3.0, label: '💧 Press E — the Paseo del Alamo', use: () => say('💧 The Paseo del Alamo: the water steps down from Alamo Plaza, through the hotel and out to the River Walk, the way the old acequia (the mission\'s water ditch) once ran.', 7000) },
  ];
  const l12Am = [{ x: 525, z: COR.z0 + 1.2, y: levelY(12), r: 2.2, label: '🛗 Press E — the glass lifts', use: (ctx) => openLift(12, ctx) }];
  for (const r of Object.values(ROOMS)) {
    const bz = r.id === 'queens' ? RZ.z0 + 5.0 : RZ.z0 + 6.0;
    l12Am.push({ x: r.x0 + 2.8, z: bz, y: levelY(12), r: 1.6, label: `🛏️ Press E — sleep (room ${r.no})`, use: () => sleep(r), room: r.id });
  }
  function near(x, z, y) {
    if (x < HY.x0 - 6 || x > HY.x1 + 6 || z < HY.z0 - 6 || z > HY.z1 + 6) return [];
    const out = lobbyAm.map((a) => ({ ...a, label: typeof a.label === 'function' ? a.label() : a.label }));
    for (const a of l12Am) if (!a.room || (booking && booking.type === a.room)) out.push(a);
    return out;
  }

  // ---------------------------------------------------------------- every frame
  let t = 0;
  function update(dt, px, py, pz) {
    t += dt;
    const inside = px > HY.x0 - 2 && px < HY.x1 + 2 && pz > HY.z0 - 2 && pz < HY.z1 + 2;
    L12.visible = inside && py > levelY(12) - 4 && py < levelY(12) + 5;
    if (Math.abs(px - 525) < 260 && Math.abs(pz - 1102) < 260) {
      for (const l of LIFTS) { const c = ((t / 70 + l.ph) % 1), u = c < 0.5 ? c * 2 : 2 - c * 2; l.m.position.y = FL + (levelY(FLOORS) - FL) * (u * u * (3 - 2 * u)); }
    }
  }

  // ---------------------------------------------------------------- the phone app
  let pick = { type: 'king', nights: 1 };
  registerPhoneApp({
    id: 'hyatt', name: 'Hyatt', icon: '🏨', bg: 'linear-gradient(160deg,#6b4a32,#2a1c14)', title: '🏨 Hyatt Regency',
    paint(content, repaint) {
      content.style.background = '#1b1410';
      const b = valid();
      const roomRow = (r) => `<button type="button" data-type="${r.id}" style="display:block;width:100%;text-align:left;margin-top:8px;padding:12px;border-radius:14px;border:2px solid ${pick.type === r.id ? '#e6c66a' : '#3a2a22'};background:#2a1c14;color:#f6e8c8;cursor:pointer;font:14px sans-serif;">
        <div style="display:flex;justify-content:space-between;"><b style="font-size:15px;">${r.name}</b><b style="color:#e6c66a;">${r.price} 🪙 / night</b></div>
        <div style="color:#c8b898;font-size:12px;margin-top:4px;">Room ${r.no} · ${r.blurb}</div></button>`;
      const total = ROOMS[pick.type].price * pick.nights;
      content.innerHTML = `<div style="padding:14px 16px 18px;color:#f6e8c8;">
        <div style="padding:14px;border-radius:16px;background:linear-gradient(160deg,#8a6040,#3a2a1c);">
          <div style="font:800 20px Georgia,serif;">HYATT REGENCY</div>
          <div style="font:14px Georgia,serif;opacity:.9;">San Antonio · on the River Walk</div>
          <div style="font-size:12px;opacity:.8;margin-top:6px;">123 Losoya Street · across Alamo Plaza from the Alamo</div></div>
        ${b ? `<div style="margin-top:12px;padding:12px;border-radius:14px;background:#22341f;color:#d8f0c8;font-size:14px;">🔑 <b>Your key card</b><br>${stayWords()}<br><span style="font-size:12px;opacity:.85;">Take the glass lift in the atrium to Level 12. Your door opens for you.</span></div>
          <button type="button" data-cancel style="margin-top:8px;width:100%;padding:10px;border-radius:12px;border:none;background:#3a2a22;color:#f6e8c8;font:700 13px sans-serif;cursor:pointer;">Check out now</button>`
        : `<div style="margin-top:14px;font:800 15px sans-serif;color:#e6c66a;">BOOK A ROOM</div>${Object.values(ROOMS).map(roomRow).join('')}
          <div style="margin-top:12px;display:flex;gap:8px;">${[1, 2, 3].map((n) => `<button type="button" data-n="${n}" style="flex:1;padding:10px;border-radius:12px;border:none;font:800 14px sans-serif;cursor:pointer;background:${pick.nights === n ? '#e6c66a' : '#3a2a22'};color:${pick.nights === n ? '#2a1c14' : '#f6e8c8'};">${n} night${n > 1 ? 's' : ''}</button>`).join('')}</div>
          <button type="button" data-book style="margin-top:12px;width:100%;padding:14px;border-radius:14px;border:none;background:#0a84ff;color:#fff;font:800 16px sans-serif;cursor:pointer;"> Pay ${total} 🪙 and book</button>
          <div style="color:#9a8a78;font-size:12px;margin-top:8px;">Check-out is 11 AM on the morning after your last night. Your key card opens your room on Level 12.</div>`}
      </div>`;
      content.querySelectorAll('[data-type]').forEach((el) => el.addEventListener('click', () => { pick.type = el.dataset.type; repaint(); }));
      content.querySelectorAll('[data-n]').forEach((el) => el.addEventListener('click', () => { pick.nights = +el.dataset.n; repaint(); }));
      const bk = content.querySelector('[data-book]'); if (bk) bk.addEventListener('click', () => { book(pick.type, pick.nights); setTimeout(repaint, 1800); });
      const cx = content.querySelector('[data-cancel]'); if (cx) cx.addEventListener('click', () => { cancel(); say('🏨 You have checked out. Thank you for staying at the Hyatt Regency!', 4000); repaint(); });
    },
  });

  function checkClear() { return []; }
  return { update, near, booking: () => valid(), book, cancel, goFloor, openLift, rooms: ROOMS, levelY, doors, L12, lifts: LIFTS, checkClear, DESK, top: TOP };
}
