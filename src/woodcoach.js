// woodcoach.js — the old wooden passenger cars that run behind the steam engines:
// a clerestory roof (the raised strip of little windows down the middle), tall narrow
// windows, open platforms at both ends with iron railings and steps, truss rods under
// the floor. Also the open-air excursion car: low sides, benches facing out, a roof
// on posts. Car numbers only, no lettering.
//
// You can walk the whole train: out of the end door onto the platform, over the drop plate above the coupler
// to the next car's platform and in at its door (`interior.gangway`, with `interior.halfWAt(z)` giving the
// room to either side at each point: narrow in the aisle and the doorway, wide on the platform).
// `kind: 'snack'` fits the car out as the concession car: a counter with shelves, stools, a menu board.
import * as THREE from 'three';
import { addRealBogie, couplerParts, brakeGearParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, GOLD = '#d9b23c';
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};
// Cars built with the same options share one set of merged meshes: a ten-car train of the same coach holds its
// geometry once, not ten times.
const sharedGeo = new Map();
const shared = (key, make) => { let g = sharedGeo.get(key); if (!g) { g = make(); sharedGeo.set(key, g); } return g; };
const HW = 1.25, Y0 = 1.1, Y1 = 3.12, FLOOR = 1.22, CEIL = 3.08;

function sideSpec(o, zb) {
  const n = Math.max(4, Math.floor((zb * 2 - 0.9) / 0.78)), pitch = (zb * 2 - 0.9) / n;
  return {
    key: ['wood', o.color, o.trim, o.number, o.legend, zb].join('|'), z0: -zb, z1: zb, y0: Y0, y1: Y1, px: 2048, lining: '#b98f5e',
    paint(g, { X, Y, M, W, H, rect, window }) {
      g.fillStyle = hex(o.color); g.fillRect(0, 0, W, H);
      // narrow vertical boards below the windows, a letterboard above them
      g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1.5;
      for (let z = -zb; z < zb; z += 0.11) { g.beginPath(); g.moveTo(X(z), Y(1.95)); g.lineTo(X(z), Y(Y0)); g.stroke(); }
      g.fillStyle = hex(mix(o.color, 0x000000, 0.12)); g.fillRect(...rect(-zb, zb, 2.84, Y1));
      // gold lining: along the belt rail, the letterboard and the sill
      g.fillStyle = o.trim;
      for (const y of [1.97, 2.86, 3.07, 1.13]) g.fillRect(...rect(-zb, zb, y, y + 0.025));
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 30px Georgia, "Times New Roman", serif';
      g.fillText(o.number, X(0), Y(1.6));
      if (o.legend) { g.font = '700 26px Georgia, "Times New Roman", serif'; g.fillText(o.legend.split('').join('\u200a'), X(0), Y(2.965)); }
      for (let i = 0; i < n; i++) { const c = -zb + 0.45 + (i + 0.5) * pitch; window(c - pitch * 0.34, c + pitch * 0.34, 2.06, 2.8, 0.1); }
      const dirt = g.createLinearGradient(0, Y(1.6), 0, Y(Y0));
      dirt.addColorStop(0, 'rgba(30,24,16,0)'); dirt.addColorStop(1, 'rgba(30,24,16,0.3)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.6), W, Y(Y0) - Y(1.6));
    },
  };
}

// o = { length, bogieSpacing, color, roof, number, trim }
export function buildWoodCoach(o) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [], inner = [], seats = [];
  const L = o.length, zb = L / 2 - 1.05, zp = L / 2 - 0.3;         // end of the body, end of the platform
  const color = o.color, roof = o.roof ?? 0x2a2c30;
  const inside = new THREE.Vector3(0, 2.2, 0);
  const spec = sideSpec({ color, trim: o.trim || GOLD, number: o.number || '212', legend: o.legend }, zb);
  addPaintedSides(group, spec, HW);
  // roof: two low side roofs and the raised clerestory between them, running out over the platforms
  for (const s of [-1, 1]) {
    parts.push({ geo: sweepGeo([[s * (HW + 0.08), Y1], [s * (HW - 0.25), Y1 + 0.2], [s * 0.62, Y1 + 0.3]], -zp, zp, inside), color: roof });
    parts.push({ geo: B(0.04, 0.26, zb * 2 - 0.3), color, x: s * 0.62, y: Y1 + 0.43 });                      // clerestory wall
    for (let z = -zb + 0.6; z < zb - 0.4; z += 0.8) parts.push({ geo: B(0.05, 0.14, 0.5), color: 0x0a1118, x: s * 0.625, y: Y1 + 0.43, z });
  }
  parts.push({ geo: sweepGeo([[0.7, Y1 + 0.56], [0.4, Y1 + 0.66], [0, Y1 + 0.69], [-0.4, Y1 + 0.66], [-0.7, Y1 + 0.56]], -zb - 0.1, zb + 0.1, inside), color: roof });
  for (const e of [-1, 1]) {
    parts.push({ geo: B(1.36, 0.32, 0.05), color, y: Y1 + 0.42, z: e * (zb + 0.1) });                          // end of the clerestory
    parts.push({ geo: B(1.3, 0.05, zp - zb + 0.1), color: roof, y: Y1 + 0.3, z: e * (zb + zp) / 2 });          // hood over the platform
  }
  parts.push({ geo: C(0.07, 0.4, 8), color: IRON, x: 0.9, y: Y1 + 0.4, z: zb - 1.0 });                        // stove pipe
  for (let z = -zb + 1.6; z < zb - 1.2; z += 2.6) {                                                           // lamp vents along the top of the clerestory
    parts.push({ geo: C(0.05, 0.14, 8), color: IRON, y: Y1 + 0.74, z });
    parts.push({ geo: C(0.09, 0.03, 8), color: IRON, y: Y1 + 0.82, z });
  }
  brakeGearParts(parts, { y: Y0 - 0.3, z: 0, reach: o.bogieSpacing * 0.7 });
  // end walls with a door; platforms, railings, steps, brake staff
  for (const e of [-1, 1]) {
    // the end wall with its doorway standing open (the door is swung back against the wall inside)
    const DW = 0.34, dTop = FLOOR + 1.86, wTop = Y1 + 0.3;
    for (const s of [-1, 1]) {
      parts.push({ geo: B(HW - DW, wTop - Y0, 0.07), color, x: s * (HW + DW) / 2, y: (wTop + Y0) / 2, z: e * zb });
      inner.push({ geo: B(HW - DW - 0.05, CEIL - FLOOR, 0.04), color: 0xb98f5e, x: s * (HW + DW - 0.05) / 2, y: (CEIL + FLOOR) / 2, z: e * (zb - 0.05) });
      parts.push({ geo: B(0.05, dTop - FLOOR, 0.1), color: mix(color, 0x000000, 0.3), x: s * DW, y: (dTop + FLOOR) / 2, z: e * zb });        // door frame
    }
    parts.push({ geo: B(DW * 2, wTop - dTop, 0.07), color, y: (wTop + dTop) / 2, z: e * zb });
    parts.push({ geo: B(DW * 2, FLOOR - Y0, 0.07), color, y: (FLOOR + Y0) / 2, z: e * zb });
    inner.push({ geo: B(DW * 2, CEIL - dTop, 0.04), color: 0xb98f5e, y: (CEIL + dTop) / 2, z: e * (zb - 0.05) });
    inner.push({ geo: B(0.04, 1.78, 0.6), color: mix(color, 0x000000, 0.25), x: DW + 0.05, y: FLOOR + 0.9, z: e * (zb - 0.38) });
    inner.push({ geo: B(0.05, 0.56, 0.34), color: 0x0a1118, x: DW + 0.05, y: 2.5, z: e * (zb - 0.38) });
    inner.push({ geo: B(DW * 2, 0.03, 0.2), color: 0x8a6a3a, y: FLOOR + 0.005, z: e * zb });                                                  // brass threshold
    parts.push({ geo: B(HW * 2 - 0.06, 0.1, zp - zb), color: 0x4a3526, y: FLOOR - 0.07, z: e * (zb + zp) / 2 });   // platform
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.04, 0.95, 0.04), color: IRON, x: s * (HW - 0.06), y: FLOOR + 0.48, z: e * (zp - 0.03) });
      parts.push({ geo: B(0.04, 0.95, 0.04), color: IRON, x: s * 0.4, y: FLOOR + 0.48, z: e * (zp - 0.03) });
      parts.push({ geo: B(HW - 0.46, 0.04, 0.04), color: IRON, x: s * (HW + 0.34) / 2, y: FLOOR + 0.95, z: e * (zp - 0.03) });
      parts.push({ geo: B(HW - 0.46, 0.04, 0.04), color: IRON, x: s * (HW + 0.34) / 2, y: FLOOR + 0.5, z: e * (zp - 0.03) });
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.42, 0.05, zp - zb - 0.15), color: 0x4a3526, x: s * (HW - 0.1), y: FLOOR - 0.2 - i * 0.26, z: e * (zb + zp) / 2 });
    }
    // the drop plate over the coupler (it meets the next car's), a chain down each side of it, and a chain
    // across the top of each set of steps
    parts.push({ geo: B(0.76, 0.04, 0.84), color: 0x34383e, y: FLOOR - 0.04, z: e * (zp + 0.4) });
    parts.push({ geo: C(0.03, 0.76, 6), color: IRON, y: FLOOR - 0.03, z: e * (zp - 0.01), rz: Math.PI / 2 });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.03, 0.03, 0.27), color: 0x8a9098, x: s * 0.4, y: FLOOR + 0.84 - [0.03, 0.08, 0.1][i], z: e * (zp + 0.13 + i * 0.26), rx: e * [0.25, 0.1, 0][i] });
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.03, 0.03, (zp - zb) / 3 + 0.02), color: 0x8a9098, x: s * (HW - 0.06), y: FLOOR + 0.86 - [0.02, 0.09, 0.02][i], z: e * (zb + (zp - zb) * (i + 0.5) / 3) });
    }
    parts.push({ geo: C(0.02, 1.25, 6), color: IRON, x: 0.75 * e, y: FLOOR + 0.62, z: e * (zp - 0.06) });        // brake staff
    parts.push({ geo: C(0.17, 0.03, 14), color: IRON, x: 0.75 * e, y: FLOOR + 1.26, z: e * (zp - 0.06) });
    couplerParts(parts, e * (L / 2 - 0.28), e, { y: 0.92 });
  }
  // under the floor: sills, truss rods on queen posts
  parts.push({ geo: B(HW * 2 - 0.1, 0.16, zb * 2), color: 0x3a2a1e, y: Y0 - 0.06 });
  for (const s of [-1, 1]) {
    const h = 0.42, half = zb - 1.4, run = half - 0.8, a = Math.atan2(h, run), l = Math.hypot(h, run);
    parts.push({ geo: B(0.04, 0.04, 1.6), color: IRON, x: s * 0.8, y: Y0 - 0.14 - h });
    for (const e of [-1, 1]) {
      parts.push({ geo: B(0.04, 0.04, l), color: IRON, x: s * 0.8, y: Y0 - 0.14 - h / 2, z: e * (0.8 + run / 2), rx: -e * a });
      parts.push({ geo: B(0.07, h, 0.07), color: IRON2, x: s * 0.8, y: Y0 - 0.14 - h / 2, z: e * 0.8 });
    }
  }
  // inside: floor, ceiling, wooden seats with an aisle, a stove
  inner.push({ geo: B(HW * 2 - 0.1, 0.05, zb * 2 - 0.1), color: 0x6e4a30, y: FLOOR - 0.02 });
  inner.push({ geo: B(1.2, 0.04, zb * 2 - 0.1), color: 0xd9c9a4, y: Y1 + 0.52 });
  for (const s of [-1, 1]) inner.push({ geo: B(0.64, 0.04, zb * 2 - 0.1), color: 0xd9c9a4, x: s * 0.92, y: CEIL + 0.02 });
  const snack = o.kind === 'snack';
  const zc0 = -1.9, zc1 = 1.9;                               // the counter runs between these
  if (snack) {
    const WOOD = 0x6e4a30, DARK = 0x4a3020;
    // the counter down one side with a brass rail, the staff's space and stocked shelves behind it
    inner.push({ geo: B(0.42, 1.0, zc1 - zc0), color: WOOD, x: 0.56, y: FLOOR + 0.5 });
    inner.push({ geo: B(0.5, 0.05, zc1 - zc0 + 0.1), color: DARK, x: 0.56, y: FLOOR + 1.02 });
    inner.push({ geo: C(0.018, zc1 - zc0, 6), color: 0xb9982f, x: 0.3, y: FLOOR + 0.2, rx: Math.PI / 2 });
    for (const e of [-1, 1]) {
      inner.push({ geo: B(0.9, 1.0, 0.06), color: WOOD, x: 0.8, y: FLOOR + 0.5, z: e * zc1 });                  // counter ends, back to the wall
      inner.push({ geo: B(0.08, CEIL - FLOOR, 0.08), color: DARK, x: 0.36, y: (CEIL + FLOOR) / 2, z: e * zc1 });   // posts of the serving hatch
    }
    inner.push({ geo: B(0.08, 0.34, zc1 - zc0), color: DARK, x: 0.36, y: CEIL - 0.17 });                         // its header board
    for (const y of [1.28, 1.6]) inner.push({ geo: B(0.2, 0.03, zc1 - zc0 - 0.2), color: WOOD, x: 1.1, y: FLOOR + y });   // shelves on the wall, between the windows' sills and heads
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 26; i++) {
      const z = zc0 + 0.25 + (i % 13) * ((zc1 - zc0 - 0.5) / 12), y = FLOOR + (i < 13 ? 1.3 : 1.62), k = Math.floor(rnd() * 4);
      if (k === 0) inner.push({ geo: C(0.035, 0.2, 6), color: [0x2f6b3a, 0x8a4a1e, 0xb3261e][i % 3], x: 1.1, y: y + 0.1, z });            // bottles
      else if (k === 1) inner.push({ geo: B(0.12, 0.16, 0.1), color: [0xd9483b, 0xf2c12e, 0x2b6cb0][i % 3], x: 1.1, y: y + 0.08, z });     // boxes
      else if (k === 2) inner.push({ geo: C(0.05, 0.12, 8), color: 0xf2efe6, x: 1.1, y: y + 0.06, z });                                    // cups
      else inner.push({ geo: B(0.14, 0.1, 0.16), color: 0xc98a3a, x: 1.1, y: y + 0.05, z });                                               // loaves and pies
    }
    // on the counter: the popcorn machine (lit), a jar, plates of pie, the till
    inner.push({ geo: B(0.3, 0.42, 0.4), color: 0xcfe6f2, x: 0.58, y: FLOOR + 1.26, z: -1.1 });
    inner.push({ geo: B(0.24, 0.16, 0.34), color: 0xf2c12e, x: 0.58, y: FLOOR + 1.14, z: -1.1 });
    inner.push({ geo: B(0.34, 0.08, 0.44), color: 0xb3261e, x: 0.58, y: FLOOR + 1.5, z: -1.1 });
    inner.push({ geo: B(0.2, 0.03, 0.3), color: 0xfff2bf, x: 0.58, y: FLOOR + 1.44, z: -1.1 });
    inner.push({ geo: C(0.09, 0.24, 10), color: 0xcfe6f2, x: 0.56, y: FLOOR + 1.17, z: -0.3 });
    for (const z of [0.3, 0.7]) { inner.push({ geo: C(0.11, 0.015, 10), color: 0xfbfaf4, x: 0.56, y: FLOOR + 1.055, z }); inner.push({ geo: C(0.08, 0.05, 8), color: 0xc98a3a, x: 0.56, y: FLOOR + 1.085, z }); }
    inner.push({ geo: B(0.26, 0.2, 0.3), color: 0x2a2d31, x: 0.6, y: FLOOR + 1.15, z: 1.3 });
    inner.push({ geo: B(0.2, 0.1, 0.24), color: 0xb9982f, x: 0.6, y: FLOOR + 1.3, z: 1.3 });
    for (const z of [-1.2, 0, 1.2]) {                                                                                                      // lamps hanging over the counter
      inner.push({ geo: C(0.01, 0.3, 5), color: IRON, x: 0.5, y: CEIL - 0.15, z });
      inner.push({ geo: new THREE.CylinderGeometry(0.05, 0.14, 0.12, 10), color: 0xfff2bf, x: 0.5, y: CEIL - 0.36, z });
    }
    // across the aisle: a standing ledge along the windows with stools, and the menu board at one end
    inner.push({ geo: B(0.26, 0.04, zc1 - zc0), color: WOOD, x: -1.08, y: FLOOR + 1.02 });
    for (let i = 0; i < 4; i++) {
      const z = zc0 + 0.5 + i * ((zc1 - zc0 - 1) / 3);
      inner.push({ geo: C(0.15, 0.06, 10), color: 0x8a2f24, x: -0.74, y: FLOOR + 0.66, z });
      inner.push({ geo: C(0.03, 0.64, 6), color: IRON, x: -0.74, y: FLOOR + 0.32, z });
      seats.push({ x: -0.74, z });
    }
    inner.push({ geo: B(0.04, 0.7, 0.9), color: 0x1d2a22, x: -(HW - 0.1), y: FLOOR + 1.9, z: zc1 + 0.7 });
    for (let i = 0; i < 5; i++) inner.push({ geo: B(0.05, 0.03, 0.3 + (i * 37 % 4) * 0.12), color: 0xe8e2d2, x: -(HW - 0.12), y: FLOOR + 2.14 - i * 0.12, z: zc1 + 0.7 });
  }
  for (let z = -zb + 1.0; z < zb - 1.2; z += 0.82) for (const s of [-1, 1]) {
    if (snack && z > zc0 - 0.7 && z < zc1 + 0.7) continue;
    inner.push({ geo: B(0.84, 0.1, 0.42), color: 0x8a2f24, x: s * 0.78, y: FLOOR + 0.44, z });
    inner.push({ geo: B(0.84, 0.44, 0.07), color: 0x8a6242, x: s * 0.78, y: FLOOR + 0.7, z: z - 0.2 });
    inner.push({ geo: B(0.07, 0.44, 0.4), color: 0x2a2d31, x: s * 0.36, y: FLOOR + 0.22, z });
    seats.push({ x: s * 0.78, z });
  }
  inner.push({ geo: C(0.2, 0.75, 12), color: 0x15171a, x: 0.9, y: FLOOR + 0.4, z: zb - 1.0 });
  const gk = 'coach|' + JSON.stringify(o);
  const body = new THREE.Mesh(shared(gk + '|body', () => mergeParts(parts)), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(shared(gk + '|inner', () => mergeParts(inner)), INTERIOR_MAT));
  group.add(new THREE.Mesh(shared(gk + '|glass', () => mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.78, zb * 2 - 0.8), color: 0xffffff, x: s * (HW - 0.03), y: 2.43 })))), COACH_GLASS));
  const tz = o.bogieSpacing / 2;
  addRealBogie(group, wheels, tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  addRealBogie(group, wheels, -tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  return {
    group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: Y1 + 0.69,
    seat: { x: 0.78, y: FLOOR + 0.44, z: zb - 1.2 },
    // the aisle, the doorway, the platform (wide: you can stand at the rail), the drop plate
    interior: {
      floorY: FLOOR, halfW: 0.28, zMin: -(zp + 0.72), zMax: zp + 0.72, seats, gangway: true, eye: 1.48, ceilY: CEIL,
      halfWAt: (z) => { const a = Math.abs(z); return a < zb - 0.2 ? 0.28 : a < zb + 0.12 ? 0.24 : a < zp - 0.14 ? HW - 0.32 : 0.3; },
    },
    snack: snack ? { x: 0.1, z: 0, r: 2.2 } : null,          // where you stand to be served
  };
}

// The open-air excursion car: low sides, benches facing outward, a roof on posts.
export function buildOpenAirCar(o) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [], seats = [];
  const L = o.length, zb = L / 2 - 0.45, color = o.color, roof = o.roof ?? 0x2a2c30;
  const inside = new THREE.Vector3(0, 2.2, 0);
  addPaintedSides(group, {
    key: ['openair', color, o.number, zb].join('|'), z0: -zb, z1: zb, y0: Y0, y1: 2.12, px: 1024, lining: hex(mix(color, 0x000000, 0.2)),
    paint(g, { X, Y, W, H, rect }) {
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1.5;
      for (let z = -zb; z < zb; z += 0.12) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(...rect(-zb, zb, 2.04, 2.12));
      g.fillStyle = o.trim || GOLD; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 28px Georgia, "Times New Roman", serif';
      g.fillText(o.number || '411', X(0), Y(1.6));
    },
  }, HW);
  for (const e of [-1, 1]) {
    // the end wall with a gateway in the middle, a drop plate over the coupler to the next car and a chain each side of it
    const GW = 0.36;
    for (const s of [-1, 1]) {
      parts.push({ geo: B(HW - GW, 2.12 - Y0, 0.06), color, x: s * (HW + GW) / 2, y: (2.12 + Y0) / 2, z: e * zb });
      parts.push({ geo: B(0.06, 2.2 - FLOOR, 0.08), color: mix(color, 0x000000, 0.3), x: s * GW, y: (2.2 + FLOOR) / 2, z: e * zb });
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.03, 0.03, 0.32), color: 0x8a9098, x: s * GW, y: FLOOR + 0.84 - [0.03, 0.08, 0.1][i], z: e * (zb + 0.16 + i * 0.3), rx: e * [0.25, 0.1, 0][i] });
    }
    parts.push({ geo: B(GW * 2, FLOOR - Y0, 0.06), color, y: (FLOOR + Y0) / 2, z: e * zb });
    parts.push({ geo: B(0.76, 0.04, 0.96), color: 0x34383e, y: FLOOR - 0.04, z: e * (zb + 0.47) });
    couplerParts(parts, e * (L / 2 - 0.28), e, { y: 0.92 });
  }
  parts.push({ geo: B(HW * 2 - 0.06, 0.12, zb * 2), color: 0x6e4a30, y: FLOOR - 0.06 });                      // floor
  // roof on posts
  for (const s of [-1, 1]) {
    for (let z = -zb + 0.1; z <= zb - 0.09; z += (zb * 2 - 0.2) / 5) parts.push({ geo: B(0.07, 3.3 - 2.12, 0.07), color: mix(color, 0x000000, 0.3), x: s * (HW - 0.04), y: (3.3 + 2.12) / 2, z });
    parts.push({ geo: B(0.07, 0.07, zb * 2), color: mix(color, 0x000000, 0.3), x: s * (HW - 0.04), y: 3.3 });
  }
  parts.push({ geo: sweepGeo([[HW + 0.15, 3.32], [HW - 0.3, 3.5], [0, 3.6], [-(HW - 0.3), 3.5], [-(HW + 0.15), 3.32]], -zb - 0.15, zb + 0.15, inside), color: roof });
  // two long benches back to back down the middle, facing the scenery
  parts.push({ geo: B(0.12, 0.6, zb * 2 - 1.2), color: 0x8a6242, y: FLOOR + 0.6 });
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.44, 0.08, zb * 2 - 1.2), color: 0x8a6242, x: s * 0.3, y: FLOOR + 0.44 });
    for (let z = -zb + 1.0; z < zb - 0.9; z += 0.7) seats.push({ x: s * 0.3, z });
  }
  const body = new THREE.Mesh(shared('open|' + JSON.stringify(o), () => mergeParts(parts)), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  const tz = o.bogieSpacing / 2;
  addRealBogie(group, wheels, tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  addRealBogie(group, wheels, -tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  return {
    group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: 3.6,
    seat: { x: 0.3, y: FLOOR + 0.44, z: -zb + 1.0 },
    interior: {
      floorY: FLOOR, halfW: 0.85, zMin: -(zb + 0.87), zMax: zb + 0.87, seats, gangway: true, eye: 1.48, ceilY: 3.3,
      halfWAt: (z) => (Math.abs(z) < zb - 0.25 ? 0.85 : 0.3),
    },
  };
}

// ---- the cars the game uses ----
export const buildCoach = (bodyColor = 0x1e5631) => buildWoodCoach({ length: 12, bogieSpacing: 8.4, color: bodyColor, number: '212' });
export const buildOldCoach = () => buildWoodCoach({ length: 9, bogieSpacing: 6, color: 0xd9a520, roof: 0x5a3a26, number: '4' });
export const buildDSCoach = () => buildWoodCoach({ length: 11, bogieSpacing: 7.6, color: 0xd9911e, roof: 0x26282c, number: '330' });
export const buildDSOpenAir = () => buildOpenAirCar({ length: 11, bogieSpacing: 7.6, color: 0xd9911e, roof: 0x26282c, number: '411' });
// the concession car that runs in the middle of a train of these coaches
export const buildSnackCar = (bodyColor = 0x1e5631) => buildWoodCoach({ length: 12, bogieSpacing: 8.4, color: bodyColor, number: '250', legend: 'CONCESSION CAR', kind: 'snack' });
export const buildOldSnackCar = () => buildWoodCoach({ length: 9, bogieSpacing: 6, color: 0xd9a520, roof: 0x5a3a26, number: '9', legend: 'REFRESHMENTS', kind: 'snack' });
export const buildDSSnackCar = () => buildWoodCoach({ length: 11, bogieSpacing: 7.6, color: 0xd9911e, roof: 0x26282c, number: '212', legend: 'CONCESSION CAR', kind: 'snack' });
