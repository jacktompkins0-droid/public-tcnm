// woodcoach.js — the old wooden passenger cars that run behind the steam engines:
// a clerestory roof (the raised strip of little windows down the middle), tall narrow
// windows, open platforms at both ends with iron railings and steps, truss rods under
// the floor. Also the open-air excursion car: low sides, benches facing out, a roof
// on posts. Car numbers only, no lettering.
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
const HW = 1.25, Y0 = 1.1, Y1 = 3.12, FLOOR = 1.22, CEIL = 3.08;

function sideSpec(o, zb) {
  const n = Math.max(4, Math.floor((zb * 2 - 0.9) / 0.78)), pitch = (zb * 2 - 0.9) / n;
  return {
    key: ['wood', o.color, o.trim, o.number, zb].join('|'), z0: -zb, z1: zb, y0: Y0, y1: Y1, px: 2048, lining: '#b98f5e',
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
  const spec = sideSpec({ color, trim: o.trim || GOLD, number: o.number || '212' }, zb);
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
    parts.push({ geo: B(HW * 2, Y1 - Y0 + 0.3, 0.07), color, y: (Y1 + Y0) / 2 + 0.15, z: e * zb });
    parts.push({ geo: B(0.62, 1.78, 0.04), color: mix(color, 0x000000, 0.25), y: FLOOR + 0.9, z: e * (zb + 0.04) });
    parts.push({ geo: B(0.36, 0.56, 0.05), color: 0x0a1118, y: 2.5, z: e * (zb + 0.05) });
    inner.push({ geo: B(HW * 2 - 0.1, CEIL - FLOOR, 0.04), color: 0xb98f5e, y: (CEIL + FLOOR) / 2, z: e * (zb - 0.05) });
    parts.push({ geo: B(HW * 2 - 0.06, 0.1, zp - zb), color: 0x4a3526, y: FLOOR - 0.07, z: e * (zb + zp) / 2 });   // platform
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.04, 0.95, 0.04), color: IRON, x: s * (HW - 0.06), y: FLOOR + 0.48, z: e * (zp - 0.03) });
      parts.push({ geo: B(0.04, 0.95, 0.04), color: IRON, x: s * 0.4, y: FLOOR + 0.48, z: e * (zp - 0.03) });
      parts.push({ geo: B(HW - 0.46, 0.04, 0.04), color: IRON, x: s * (HW + 0.34) / 2, y: FLOOR + 0.95, z: e * (zp - 0.03) });
      parts.push({ geo: B(HW - 0.46, 0.04, 0.04), color: IRON, x: s * (HW + 0.34) / 2, y: FLOOR + 0.5, z: e * (zp - 0.03) });
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.42, 0.05, zp - zb - 0.15), color: 0x4a3526, x: s * (HW - 0.1), y: FLOOR - 0.2 - i * 0.26, z: e * (zb + zp) / 2 });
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
  for (let z = -zb + 1.0; z < zb - 1.2; z += 0.82) for (const s of [-1, 1]) {
    inner.push({ geo: B(0.84, 0.1, 0.42), color: 0x8a2f24, x: s * 0.78, y: FLOOR + 0.44, z });
    inner.push({ geo: B(0.84, 0.44, 0.07), color: 0x8a6242, x: s * 0.78, y: FLOOR + 0.7, z: z - 0.2 });
    inner.push({ geo: B(0.07, 0.44, 0.4), color: 0x2a2d31, x: s * 0.36, y: FLOOR + 0.22, z });
    seats.push({ x: s * 0.78, z });
  }
  inner.push({ geo: C(0.2, 0.75, 12), color: 0x15171a, x: 0.9, y: FLOOR + 0.4, z: zb - 1.0 });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.78, zb * 2 - 0.8), color: 0xffffff, x: s * (HW - 0.03), y: 2.43 }))), COACH_GLASS));
  const tz = o.bogieSpacing / 2;
  addRealBogie(group, wheels, tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  addRealBogie(group, wheels, -tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  return {
    group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: Y1 + 0.69,
    seat: { x: 0.78, y: FLOOR + 0.44, z: zb - 1.2 },
    interior: { floorY: FLOOR, halfW: 0.28, zMin: -zb + 0.25, zMax: zb - 0.25, seats, gangway: false, eye: 1.48, ceilY: CEIL },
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
    parts.push({ geo: B(HW * 2, 2.12 - Y0, 0.06), color, y: (2.12 + Y0) / 2, z: e * zb });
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
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  const tz = o.bogieSpacing / 2;
  addRealBogie(group, wheels, tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  addRealBogie(group, wheels, -tz, 0.36, { style: 'heritage', wheelbase: 1.7 });
  return {
    group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY: 3.6,
    seat: { x: 0.3, y: FLOOR + 0.44, z: -zb + 1.0 },
    interior: { floorY: FLOOR, halfW: 0.85, zMin: -zb + 0.3, zMax: zb - 0.3, seats, gangway: false, eye: 1.48, ceilY: 3.3 },
  };
}

// ---- the cars the game uses ----
export const buildCoach = (bodyColor = 0x1e5631) => buildWoodCoach({ length: 12, bogieSpacing: 8.4, color: bodyColor, number: '212' });
export const buildOldCoach = () => buildWoodCoach({ length: 9, bogieSpacing: 6, color: 0xd9a520, roof: 0x5a3a26, number: '4' });
export const buildDSCoach = () => buildWoodCoach({ length: 11, bogieSpacing: 7.6, color: 0xd9911e, roof: 0x26282c, number: '330' });
export const buildDSOpenAir = () => buildOpenAirCar({ length: 11, bogieSpacing: 7.6, color: 0xd9911e, roof: 0x26282c, number: '411' });
