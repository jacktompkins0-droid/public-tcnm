// freightcars.js — the freight cars every freight train in the game is made of:
// boxcar, gondola, covered hopper, open coal hopper, tank car, log car, caboose.
// Each is built to the shape of the real thing (ribbed sides, sliding doors, slope
// sheets and outlet bays, a tank on saddles with a dome and walkway, a cupola) and
// carries a car number but no railroad name.
import * as THREE from 'three';
import { addRealBogie, couplerParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, YELLOW = 0xf2c12e;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};
const lum = (c) => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
const ink = (c) => (lum(c) > 0.6 ? '#1a1c20' : '#f1f3f5');           // lettering that shows on this paint

const HW = 1.3;            // half width of a car body
const Y_SILL = 1.08;       // bottom of the body

// ---- parts every car has ----
function underframe(parts, len, truckZ) {
  parts.push({ geo: B(0.5, 0.3, len - 0.3), color: IRON, y: Y_SILL - 0.2 });                          // centre sill
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2 - 0.1, 0.24, 0.5), color: IRON, y: Y_SILL - 0.16, z: e * truckZ });     // bolster
    parts.push({ geo: B(HW * 2 - 0.2, 0.3, 0.12), color: IRON2, y: Y_SILL - 0.12, z: e * (len / 2 - 0.06) });   // end sill
    couplerParts(parts, e * (len / 2 - 0.3), e, { y: 0.92 });
  }
  parts.push({ geo: C(0.17, 0.9, 12), color: IRON2, x: 0.5, y: 0.78, z: 0.6, rx: Math.PI / 2 });      // air reservoir
  parts.push({ geo: C(0.12, 0.5, 10), color: IRON2, x: -0.5, y: 0.8, z: -0.5, rx: Math.PI / 2 });     // brake cylinder
}
function ladder(parts, x, z, y0, y1, along) {
  const w = 0.42;
  for (const k of [-1, 1]) parts.push({ geo: B(0.035, y1 - y0, 0.035), color: STEEL, x: x + (along ? 0 : k * w / 2), y: (y0 + y1) / 2, z: z + (along ? k * w / 2 : 0) });
  for (let y = y0 + 0.12; y < y1; y += 0.34) parts.push({ geo: along ? B(0.03, 0.03, w) : B(w, 0.03, 0.03), color: STEEL, x, y, z });
}
function brakeWheel(parts, z, e, y = 2.5) {
  parts.push({ geo: C(0.24, 0.035, 18), color: 0x2a2d31, y, z: z + e * 0.1, rx: Math.PI / 2 });
  parts.push({ geo: C(0.05, 0.12, 8), color: STEEL, y, z: z + e * 0.05, rx: Math.PI / 2 });
  parts.push({ geo: B(0.3, 0.42, 0.06), color: IRON2, y: y - 0.05, z: z + e * 0.03 });
}
function trucks(group, wheels, z) {
  addRealBogie(group, wheels, z, 0.36, { style: 'freight' });
  addRealBogie(group, wheels, -z, 0.36, { style: 'freight' });
}
// what every painted side gets at the end: yellow reflective strips, road dirt, rust streaks
function weather(g, { X, Y, M, W, H, rect }, z0, z1, y0, seed0 = 7) {
  g.fillStyle = hex(YELLOW);
  for (let z = z0 + 0.3; z < z1 - 0.4; z += 1.25) { const [x, y] = rect(z, z + 0.42, y0 + 0.05, y0 + 0.13); g.fillRect(x, y, 0.42 * M, 0.08 * M); }
  const dirt = g.createLinearGradient(0, H * 0.55, 0, H);
  dirt.addColorStop(0, 'rgba(30,24,16,0)'); dirt.addColorStop(1, 'rgba(30,24,16,0.34)');
  g.fillStyle = dirt; g.fillRect(0, H * 0.55, W, H * 0.45);
  let seed = seed0;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 46; i++) {
    g.fillStyle = `rgba(${rnd() < 0.6 ? '70,40,20' : '10,10,12'},${0.03 + rnd() * 0.06})`;
    g.fillRect(rnd() * W, 0, 2 + rnd() * 5, 40 + rnd() * H * 0.7);
  }
}
const number = (g, text, x, y, px, color) => {
  g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.font = `800 ${px}px "Helvetica Neue", Arial, sans-serif`;
  g.fillText(text, x, y);
};
// vertical ribs (side posts), drawn as a light edge and a shadow edge
function posts(g, { X, Y }, zs, y0, y1) {
  for (const z of zs) {
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(X(z) - 4, Y(y1), 3, Y(y0) - Y(y1));
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X(z) + 1, Y(y1), 4, Y(y0) - Y(y1));
  }
}
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-6; v += step) out.push(v); return out; };

// =============================== boxcar ===============================
const BOX = { z: 4.3, y1: 3.62, peak: 3.84 };
function boxSpec(color, num) {
  return {
    key: 'boxcar|' + color + '|' + num, z0: -BOX.z, z1: BOX.z, y0: Y_SILL, y1: BOX.y1, px: 1024, noLining: true,
    paint(g, api) {
      const { X, Y, M, W, H, rect } = api;
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      posts(g, api, range(-BOX.z + 0.55, -1.3, 0.62).concat(range(1.3, BOX.z - 0.5, 0.62)), Y_SILL, BOX.y1);
      // the sliding door: its panels, lock rods and handle; the tracks it runs on
      const [dx, dy, dw, dh] = rect(-1.05, 1.05, Y_SILL + 0.1, BOX.y1 - 0.14);
      g.fillStyle = hex(mix(color, 0x000000, 0.1)); g.fillRect(dx, dy, dw, dh);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(dx, dy, dw, dh);
      g.lineWidth = 2;
      for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(dx, dy + dh * k / 5); g.lineTo(dx + dw, dy + dh * k / 5); g.stroke(); }
      g.strokeStyle = 'rgba(210,214,220,0.8)'; g.lineWidth = 3;
      for (const k of [0.36, 0.64]) { g.beginPath(); g.moveTo(dx + dw * k, dy + 6); g.lineTo(dx + dw * k, dy + dh - 6); g.stroke(); }
      g.fillStyle = '#d9dde2'; g.fillRect(dx + dw * 0.44, dy + dh * 0.52, dw * 0.12, 6);
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(...rect(-1.1, 3.3, BOX.y1 - 0.13, BOX.y1 - 0.07));
      g.fillRect(...rect(-1.1, 3.3, Y_SILL + 0.04, Y_SILL + 0.1));
      // car number and the small data panel
      number(g, num, 0.75 * M, Y(3.05), 40, ink(color));                  // (same place on both sides of the car)
      g.fillStyle = ink(color);
      for (let i = 0; i < 4; i++) g.fillRect(W - 2.1 * M, Y(2.0) + i * 9, 0.9 * M * (i % 2 ? 0.7 : 1), 3);
      weather(g, api, -BOX.z, BOX.z, Y_SILL, 7 + (color & 31));
    },
  };
}
let boxSeq = 0;
export function buildBoxcar(color = 0x7a3b2e) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const num = String(40100 + ((color >> 3) % 800) + (boxSeq++ % 4) * 0);
  const inside = new THREE.Vector3(0, 2.4, 0);
  const roofC = mix(color, 0x3a3d42, 0.55);
  addPaintedSides(group, boxSpec(color, num), HW);
  const roof = [[HW, BOX.y1], [HW - 0.02, BOX.y1 + 0.06], [0, BOX.peak], [-(HW - 0.02), BOX.y1 + 0.06], [-HW, BOX.y1]];
  parts.push({ geo: sweepGeo(roof, -BOX.z, BOX.z, inside), color: roofC });
  const slope = Math.atan2(BOX.peak - BOX.y1 - 0.06, HW);
  for (const z of range(-BOX.z + 0.3, BOX.z - 0.3, 0.615)) for (const s of [-1, 1]) {
    parts.push({ geo: B(HW + 0.02, 0.035, 0.07), color: mix(roofC, 0x000000, 0.25), x: s * HW / 2, y: (BOX.y1 + 0.06 + BOX.peak) / 2 + 0.02, z, rz: -s * slope });
  }
  parts.push({ geo: B(0.5, 0.03, BOX.z * 2), color: STEEL, y: BOX.peak + 0.03 });                       // running board
  // ends: a wall with pressed ribs, ladders, the brake wheel at one end
  for (const e of [-1, 1]) {
    const sh = new THREE.Shape();
    [[-HW, Y_SILL], [HW, Y_SILL], [HW, BOX.y1 + 0.06], [0, BOX.peak], [-HW, BOX.y1 + 0.06]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const g = new THREE.ShapeGeometry(sh);
    if (e < 0) g.rotateY(Math.PI);
    parts.push({ geo: g, color, z: e * BOX.z });
    for (let y = 1.4; y < 3.5; y += 0.36) parts.push({ geo: B(HW * 2 - 0.3, 0.16, 0.06), color: mix(color, 0x000000, 0.14), y, z: e * (BOX.z + 0.02) });
    ladder(parts, -0.95 * e, e * (BOX.z + 0.06), 1.2, 3.5, false);
    for (const s of [-1, 1]) ladder(parts, s * (HW + 0.05), e * (BOX.z - 0.3), 1.2, 3.5, true);
  }
  brakeWheel(parts, -BOX.z, -1, 2.9);
  parts.push({ geo: B(HW * 2 - 0.1, 0.1, BOX.z * 2), color: IRON, y: Y_SILL - 0.03 });                  // floor
  underframe(parts, 9, 3.0);
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, 3.0);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: BOX.peak };
}

// =============================== gondola ===============================
const GON = { z: 4.3, y1: 2.42 };
function gonSpec(color, num) {
  return {
    key: 'gondola|' + color + '|' + num, z0: -GON.z, z1: GON.z, y0: Y_SILL, y1: GON.y1, px: 1024, lining: hex(mix(color, 0x3a2a1a, 0.5)),
    paint(g, api) {
      const { X, Y, M, W, H, rect } = api;
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      posts(g, api, range(-GON.z + 0.5, GON.z - 0.4, 0.66), Y_SILL, GON.y1);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(...rect(-GON.z, GON.z, GON.y1 - 0.1, GON.y1));   // top chord
      number(g, num, 0.7 * M, Y(1.95), 34, ink(color));
      weather(g, api, -GON.z, GON.z, Y_SILL, 11);
    },
  };
}
export function buildGondola(color = 0x3d4a5c) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  addPaintedSides(group, gonSpec(color, '65238'), HW);
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2 - 0.06, GON.y1 - Y_SILL, 0.08), color, y: (GON.y1 + Y_SILL) / 2, z: e * GON.z });   // (inside the painted sides)
    for (const s of [-1, 1]) ladder(parts, s * (HW + 0.05), e * (GON.z - 0.3), 1.2, 2.3, true);
  }
  for (const s of [-1, 1]) parts.push({ geo: B(0.1, 0.08, GON.z * 2), color: mix(color, 0x000000, 0.3), x: s * HW, y: GON.y1 });
  brakeWheel(parts, -GON.z, -1, 2.0);
  parts.push({ geo: B(HW * 2 - 0.1, 0.1, GON.z * 2), color: IRON, y: Y_SILL - 0.03 });
  // a load of scrap and gravel heaped inside
  let seed = 5;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  parts.push({ geo: B(HW * 2 - 0.2, 0.7, GON.z * 2 - 0.2), color: 0x6f6a62, y: Y_SILL + 0.4 });
  for (let i = 0; i < 26; i++) {
    const c = [0x7d776d, 0x8a8378, 0x5f5a53, 0x8c5a3a, 0x6a6e76][Math.floor(rnd() * 5)];
    parts.push({ geo: B(0.5 + rnd() * 0.7, 0.3 + rnd() * 0.3, 0.6 + rnd() * 0.9), color: c, x: (rnd() - 0.5) * 1.6, y: Y_SILL + 0.82 + rnd() * 0.22, z: (rnd() - 0.5) * 7.6, ry: rnd() * 3, rz: (rnd() - 0.5) * 0.5 });
  }
  underframe(parts, 9, 3.0);
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, 3.0);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 2.7 };
}

// =============================== hoppers ===============================
// A hopper is a box whose floor slopes down at each end to outlet bays between the trucks.
const HOP = { z: 3.8, y1: 3.25, bay: 0.62 };
function hopSpec(color, num, covered, len) {
  const z = len / 2 - 0.3;
  return {
    key: ['hopper', color, num, covered, len].join('|'), z0: -z, z1: z, y0: HOP.bay, y1: HOP.y1, px: 1024, noLining: covered, lining: hex(mix(color, 0x000000, 0.45)),
    // the ends are cut away under the slope sheets, and between the outlet bays
    cut(g, { X, Y, rect }) {
      for (const e of [-1, 1]) {
        g.beginPath(); g.moveTo(X(e * z * 1.02), Y(HOP.bay - 0.05)); g.lineTo(X(e * z * 1.02), Y(2.2)); g.lineTo(X(e * (z - 1.75)), Y(HOP.bay - 0.05)); g.closePath(); g.fill();
      }
      const n = len > 8.5 ? 3 : 2, w = (z - 1.75) * 2 / n;
      for (let i = 1; i < n; i++) {
        const c = -(z - 1.75) + i * w;
        g.beginPath(); g.moveTo(X(c - 0.3), Y(HOP.bay - 0.05)); g.lineTo(X(c), Y(1.3)); g.lineTo(X(c + 0.3), Y(HOP.bay - 0.05)); g.closePath(); g.fill();
      }
    },
    paint(g, api) {
      const { X, Y, M, W, H, rect } = api;
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      posts(g, api, range(-z + 0.45, z - 0.4, covered ? 0.72 : 0.6), 1.3, HOP.y1);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(...rect(-z, z, HOP.y1 - 0.1, HOP.y1));
      g.fillRect(...rect(-z, z, 1.28, 1.36));                                         // side sill
      number(g, num, 0.7 * M, Y(2.75), 36, ink(color));
      g.fillStyle = ink(color);
      for (let i = 0; i < 3; i++) g.fillRect(W - 1.9 * M, Y(1.9) + i * 9, 110 * (i % 2 ? 0.7 : 1), 3);
      weather(g, api, -z + 1.2, z - 1.2, 1.3, 13 + (color & 15));
    },
  };
}
function hopper(color, num, covered, len, load) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const z = len / 2 - 0.3, tz = len / 2 - 1.3;
  const inside = new THREE.Vector3(0, 2.4, 0);
  addPaintedSides(group, hopSpec(color, num, covered, len), HW);
  // slope sheets at the ends, the end frames and ladders
  for (const e of [-1, 1]) {
    const run = 1.75, rise = 2.2 - HOP.bay, a = Math.atan2(rise, run), l = Math.hypot(run, rise);
    parts.push({ geo: B(HW * 2 - 0.06, 0.06, l), color: mix(color, 0x000000, 0.2), y: (2.2 + HOP.bay) / 2, z: e * (z - run / 2), rx: e * a });
    parts.push({ geo: B(HW * 2 - 0.06, HOP.y1 - 2.2, 0.08), color, y: (HOP.y1 + 2.2) / 2, z: e * z });   // (3 cm inside the painted sides, not level with them)
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.07, HOP.y1 - Y_SILL, 0.07), color: mix(color, 0x000000, 0.25), x: s * (HW - 0.04), y: (HOP.y1 + Y_SILL) / 2, z: e * (z + 0.1) });   // end posts
      ladder(parts, s * (HW + 0.05), e * (z - 0.25), 1.4, 3.15, true);
    }
    parts.push({ geo: B(HW * 2, 0.07, 0.07), color: mix(color, 0x000000, 0.25), y: 2.2, z: e * (z + 0.1) });
    parts.push({ geo: B(HW * 2 - 0.2, 0.05, 0.6), color: IRON2, y: Y_SILL + 0.02, z: e * (z - 0.1) });      // end platform
  }
  brakeWheel(parts, -z - 0.1, -1, 2.75);
  // outlet bays under the middle
  const n = len > 8.5 ? 3 : 2, w = (z - 1.75) * 2 / n;
  for (let i = 0; i < n; i++) {
    const c = -(z - 1.75) + (i + 0.5) * w;
    parts.push({ geo: B(1.3, 0.14, 0.5), color: IRON2, y: HOP.bay - 0.04, z: c });                          // outlet gate
    for (const k of [-1, 1]) parts.push({ geo: B(HW * 2 - 0.08, 0.05, 0.75), color: mix(color, 0x000000, 0.25), y: 0.98, z: c + k * (w / 2 - 0.3), rx: k * 0.95 });
  }
  if (covered) {
    // a rounded roof with a walkway and loading hatches
    const top = [[HW, HOP.y1], [HW - 0.06, HOP.y1 + 0.16], [HW - 0.4, HOP.y1 + 0.3], [0, HOP.y1 + 0.34]];
    parts.push({ geo: sweepGeo([...top, ...top.slice().reverse().map(([x, y]) => [-x, y])], -z, z, inside), color: mix(color, 0x3a3d42, 0.3) });
    parts.push({ geo: B(0.55, 0.03, z * 2), color: STEEL, y: HOP.y1 + 0.4 });
    for (let i = 0; i < n + 1; i++) parts.push({ geo: C(0.3, 0.1, 16), color: mix(color, 0x000000, 0.2), y: HOP.y1 + 0.38, z: -z + 1.1 + i * (z * 2 - 2.2) / n, x: 0.0 });
  } else if (load != null) {
    // heaped to the brim
    parts.push({ geo: B(HW * 2 - 0.12, 0.3, z * 2 - 0.2), color: load, y: HOP.y1 - 0.2 });
    for (let i = 0; i < 7; i++) parts.push({ geo: C(0.95, 0.5, 10), color: mix(load, 0x000000, (i % 3) * 0.08), y: HOP.y1 - 0.02, z: -z + 0.9 + i * (z * 2 - 1.8) / 6, sy: 0.6, sz: 1.2 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.1, 0.08, z * 2), color: mix(color, 0x000000, 0.3), x: s * HW, y: HOP.y1 });
  }
  parts.push({ geo: B(0.5, 0.3, len - 0.3), color: IRON, y: Y_SILL - 0.2 });
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2 - 0.1, 0.24, 0.5), color: IRON, y: Y_SILL - 0.16, z: e * tz });
    couplerParts(parts, e * (len / 2 - 0.3), e, { y: 0.92 });
  }
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, tz);
  return { group, wheels, length: len, bogieSpacing: tz * 2, topY: covered ? HOP.y1 + 0.4 : HOP.y1 + 0.2 };
}
export const buildCoveredHopper = (color = 0x9aa0a8, num = '48211', len = 8) => hopper(color, num, true, len, null);
export const buildOpenHopper = (color = 0x26262b, num = '71560', len = 8, load = 0x15161a) => hopper(color, num, false, len, load);

// =============================== tank car ===============================
export function buildTankCar(color = 0x1b1d21) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const R = 1.1, YC = 2.34, ZT = 3.55;
  const tank = new THREE.CylinderGeometry(R, R, ZT * 2, 28, 1, true);
  parts.push({ geo: tank, color, y: YC, rx: Math.PI / 2 });
  for (const e of [-1, 1]) {
    const head = new THREE.SphereGeometry(R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    parts.push({ geo: head, color, y: YC, z: e * ZT, rx: e * Math.PI / 2, sy: 0.5 });
    parts.push({ geo: B(2.3, 0.5, 0.6), color: IRON, y: 1.22, z: e * 3.0 });                            // saddle over the truck
    parts.push({ geo: B(HW * 2, 0.06, 0.9), color: IRON2, y: Y_SILL + 0.02, z: e * 4.02 });             // end platform
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.035, 0.9, 0.035), color: STEEL, x: s * (HW - 0.03), y: Y_SILL + 0.5, z: e * 4.4 });
      parts.push({ geo: B(0.035, 0.035, 0.9), color: STEEL, x: s * (HW - 0.03), y: Y_SILL + 0.95, z: e * 4.02 });
    }
    parts.push({ geo: B(HW * 2 - 0.06, 0.035, 0.035), color: STEEL, y: Y_SILL + 0.95, z: e * 4.4 });
  }
  // bands round the tank, a reflective stripe down each side, warning placards
  for (const z of [-2.4, -0.8, 0.8, 2.4]) parts.push({ geo: new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.07, 28, 1, true), color: mix(color, 0x9aa0a8, 0.25), y: YC, z, rx: Math.PI / 2 });
  for (const s of [-1, 1]) {
    for (let z = -3.0; z <= 3.01; z += 1.2) parts.push({ geo: B(0.02, 0.09, 0.45), color: YELLOW, x: s * (R + 0.005), y: YC - 0.05, z });
    for (const z of [-2.9, 2.9]) parts.push({ geo: B(0.02, 0.34, 0.34), color: 0xe8641e, x: s * (R - 0.08), y: YC - 0.62, z, rx: Math.PI / 4 });
    parts.push({ geo: B(0.02, 0.26, 0.9), color: 0xf1f3f5, x: s * (R - 0.02), y: YC + 0.42, z: -1.6 });      // stencil panel
    ladder(parts, s * (R + 0.06), 0, 1.2, YC + R - 0.1, true);
    parts.push({ geo: B(0.06, 0.06, 7.6), color: IRON, x: s * 1.05, y: Y_SILL + 0.05 });                // side sill / walkway edge
  }
  // dome, valves and the platform round them
  parts.push({ geo: C(0.4, 0.36, 20), color, y: YC + R + 0.12 });
  parts.push({ geo: C(0.44, 0.06, 20), color: mix(color, 0x9aa0a8, 0.3), y: YC + R + 0.32 });
  for (const k of [-1, 1]) parts.push({ geo: C(0.06, 0.2, 8), color: 0xb3261e, x: k * 0.16, y: YC + R + 0.44 });
  parts.push({ geo: B(1.7, 0.04, 1.6), color: STEEL, y: YC + R + 0.02 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) parts.push({ geo: B(0.035, 0.6, 0.035), color: STEEL, x: s * 0.82, y: YC + R + 0.32, z: k * 0.77 });
  for (const s of [-1, 1]) parts.push({ geo: B(0.035, 0.035, 1.58), color: STEEL, x: s * 0.82, y: YC + R + 0.62 });
  for (const k of [-1, 1]) parts.push({ geo: B(1.66, 0.035, 0.035), color: STEEL, y: YC + R + 0.62, z: k * 0.77 });
  brakeWheel(parts, -4.4, -1, 1.9);
  parts.push({ geo: B(0.5, 0.3, 8.7), color: IRON, y: Y_SILL - 0.2 });
  for (const e of [-1, 1]) couplerParts(parts, e * 4.2, e, { y: 0.92 });
  parts.push({ geo: C(0.17, 0.9, 12), color: IRON2, x: 0.5, y: 0.78, z: 0.6, rx: Math.PI / 2 });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, 3.0);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: YC + R + 0.1 };
}

// =============================== log car ===============================
export function buildLogCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  parts.push({ geo: B(HW * 2, 0.16, 8.6), color: 0x4a3526, y: Y_SILL + 0.05 });                           // timber deck
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2, 2.0, 0.12), color: 0x5a2a1e, y: Y_SILL + 1.1, z: e * 4.24 });             // bulkheads
    for (let y = 1.5; y < 3.0; y += 0.42) parts.push({ geo: B(HW * 2 + 0.04, 0.1, 0.14), color: 0x45201a, y, z: e * 4.24 });
  }
  for (const s of [-1, 1]) for (const z of [-3.0, -1.0, 1.0, 3.0]) parts.push({ geo: B(0.1, 1.9, 0.12), color: IRON2, x: s * (HW - 0.05), y: Y_SILL + 1.05, z });   // stakes
  // three layers of logs, each with a pale sawn end
  let seed = 9;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const layers = [[-0.86, -0.29, 0.29, 0.86], [-0.58, 0, 0.58], [-0.3, 0.3]];
  let y = Y_SILL + 0.14;
  for (const xs of layers) {
    y += 0.3;
    for (const x of xs) {
      const r = 0.25 + rnd() * 0.05, len = 7.6 + rnd() * 0.5, bark = [0x5a4030, 0x64452f, 0x4f3828][Math.floor(rnd() * 3)];
      parts.push({ geo: C(r, len, 12), color: bark, x, y, z: (rnd() - 0.5) * 0.2, rx: Math.PI / 2 });
      for (const e of [-1, 1]) parts.push({ geo: C(r * 0.92, 0.03, 12), color: 0xd9b98a, x, y, z: e * (len / 2 + 0.005) + 0, rx: Math.PI / 2 });
    }
    y += 0.24;
  }
  for (const z of [-2.0, 2.0]) parts.push({ geo: B(HW * 2 - 0.3, 0.03, 0.06), color: 0x9aa0a8, y: y + 0.06, z });   // chains over the top
  brakeWheel(parts, -4.3, -1, 2.3);
  underframe(parts, 9, 3.0);
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, 3.0);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.1 };
}

// =============================== caboose ===============================
const CAB = { z: 2.5, y1: 3.2, peak: 3.42 };
function cabooseSpec(color, num) {
  return {
    key: 'caboose|' + color + '|' + num, z0: -CAB.z, z1: CAB.z, y0: Y_SILL, y1: CAB.y1, px: 1024, lining: '#b9a98c',
    paint(g, api) {
      const { X, Y, W, H, rect, window } = api;
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      // tongue-and-groove boards
      g.strokeStyle = 'rgba(0,0,0,0.14)'; g.lineWidth = 1.5;
      for (let z = -CAB.z; z < CAB.z; z += 0.16) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }
      g.fillStyle = hex(YELLOW); g.fillRect(...rect(-CAB.z, CAB.z, 1.5, 1.6));
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f1f3f5';
      g.font = '800 44px "Helvetica Neue", Arial, sans-serif';
      g.fillText(num, X(0), Y(1.95));
      for (const z of [-1.5, 1.5]) window(z - 0.32, z + 0.32, 2.3, 2.95, 0.04);
      weather(g, api, -CAB.z, CAB.z, Y_SILL, 17);
    },
  };
}
export function buildCaboose(color = 0xb3261e) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [], inner = [];
  const inside = new THREE.Vector3(0, 2.2, 0);
  const roofC = mix(color, 0x202226, 0.6);
  addPaintedSides(group, cabooseSpec(color, '1947'), HW - 0.04);
  const roof = [[HW + 0.06, CAB.y1], [HW - 0.2, CAB.y1 + 0.14], [0, CAB.peak], [-(HW - 0.2), CAB.y1 + 0.14], [-(HW + 0.06), CAB.y1]];
  parts.push({ geo: sweepGeo(roof, -3.4, 3.4, inside), color: roofC });                                   // the roof runs out over both platforms
  parts.push({ geo: B(0.45, 0.03, 6.8), color: 0x6e4a30, y: CAB.peak + 0.03 });                           // running board
  // cupola: the lookout on the roof, glass all round
  parts.push({ geo: B(1.7, 0.62, 1.5), color, y: CAB.peak + 0.26 });
  parts.push({ geo: sweepGeo([[0.95, CAB.peak + 0.57], [0.7, CAB.peak + 0.68], [0, CAB.peak + 0.74], [-0.7, CAB.peak + 0.68], [-0.95, CAB.peak + 0.57]], -0.85, 0.85, inside), color: roofC });
  for (const s of [-1, 1]) for (const z of [-0.36, 0.36]) parts.push({ geo: B(0.03, 0.34, 0.5), color: 0x0a1118, x: s * 0.86, y: CAB.peak + 0.3, z });
  for (const e of [-1, 1]) for (const x of [-0.42, 0.42]) parts.push({ geo: B(0.6, 0.34, 0.03), color: 0x0a1118, x, y: CAB.peak + 0.3, z: e * 0.76 });
  // end walls with a door, the platforms with their railings and steps
  for (const e of [-1, 1]) {
    const sh = new THREE.Shape();
    [[-(HW - 0.04), Y_SILL], [HW - 0.04, Y_SILL], [HW - 0.04, CAB.y1], [0, CAB.peak - 0.02], [-(HW - 0.04), CAB.y1]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const g = new THREE.ShapeGeometry(sh);
    if (e < 0) g.rotateY(Math.PI);
    parts.push({ geo: g, color, z: e * CAB.z });
    const back = g.clone(); back.rotateY(Math.PI);
    inner.push({ geo: back, color: 0xb9a98c, z: e * (CAB.z - 0.03) });
    parts.push({ geo: B(0.7, 1.85, 0.04), color: mix(color, 0x000000, 0.22), y: Y_SILL + 0.95, z: e * (CAB.z + 0.02) });   // door
    parts.push({ geo: B(0.4, 0.5, 0.05), color: 0x0a1118, y: 2.55, z: e * (CAB.z + 0.03) });
    parts.push({ geo: B(HW * 2 - 0.1, 0.08, 0.95), color: 0x4a3526, y: Y_SILL - 0.02, z: e * (CAB.z + 0.47) });           // platform
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.04, 0.95, 0.04), color: YELLOW, x: s * (HW - 0.1), y: Y_SILL + 0.48, z: e * (CAB.z + 0.9) });
      parts.push({ geo: B(0.04, 0.95, 0.04), color: YELLOW, x: s * 0.42, y: Y_SILL + 0.48, z: e * (CAB.z + 0.9) });
      parts.push({ geo: B(HW - 0.5, 0.04, 0.04), color: YELLOW, x: s * (HW + 0.32) / 2, y: Y_SILL + 0.95, z: e * (CAB.z + 0.9) });
      parts.push({ geo: B(0.04, 2.0, 0.04), color: YELLOW, x: s * (HW - 0.1), y: Y_SILL + 1.0, z: e * (CAB.z + 0.06) });   // grab by the steps
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.4, 0.04, 0.5), color: STEEL, x: s * (HW - 0.12), y: Y_SILL - 0.14 - i * 0.26, z: e * (CAB.z + 0.5) });
    }
    parts.push({ geo: C(0.07, 0.07, 10), color: e > 0 ? 0xfff6cc : 0xb3261e, x: 0.9, y: 3.0, z: e * (CAB.z + 0.05), rx: Math.PI / 2 });   // marker lamps
    parts.push({ geo: C(0.07, 0.07, 10), color: e > 0 ? 0xfff6cc : 0xb3261e, x: -0.9, y: 3.0, z: e * (CAB.z + 0.05), rx: Math.PI / 2 });
  }
  brakeWheel(parts, -CAB.z - 0.9, -1, 2.15);
  parts.push({ geo: C(0.09, 0.6, 10), color: 0x15171a, x: 0.7, y: CAB.peak + 0.3, z: 1.7 });              // stove pipe
  parts.push({ geo: C(0.14, 0.05, 10), color: 0x15171a, x: 0.7, y: CAB.peak + 0.62, z: 1.7 });
  // inside: floor, benches, the stove
  inner.push({ geo: B(HW * 2 - 0.2, 0.05, CAB.z * 2 - 0.1), color: 0x6e4a30, y: Y_SILL + 0.03 });
  inner.push({ geo: B(HW * 2 - 0.2, 0.04, CAB.z * 2 - 0.1), color: 0xcfc3a6, y: CAB.y1 - 0.04 });
  for (const s of [-1, 1]) inner.push({ geo: B(0.5, 0.45, 1.6), color: 0x3d6b52, x: s * 0.95, y: Y_SILL + 0.28, z: -1.2 });
  inner.push({ geo: C(0.22, 0.7, 12), color: 0x15171a, x: 0.7, y: Y_SILL + 0.4, z: 1.7 });
  inner.push({ geo: B(0.9, 0.05, 0.6), color: 0x8a6242, x: -0.75, y: Y_SILL + 0.72, z: 1.5 });            // the conductor's desk
  parts.push({ geo: B(HW * 2 - 0.1, 0.1, CAB.z * 2), color: IRON, y: Y_SILL - 0.03 });
  parts.push({ geo: B(0.5, 0.3, 6.6), color: IRON, y: Y_SILL - 0.2 });
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2 - 0.1, 0.24, 0.5), color: IRON, y: Y_SILL - 0.16, z: e * 2.2 });
    couplerParts(parts, e * 3.25, e, { y: 0.92 });
  }
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.7, 3.8), color: 0xffffff, x: s * (HW - 0.07), y: 2.62 }))), COACH_GLASS));
  addRealBogie(group, wheels, 2.2, 0.36, { style: 'freight' });
  addRealBogie(group, wheels, -2.2, 0.36, { style: 'freight' });
  return { group, wheels, length: 7, bogieSpacing: 4.4, topY: CAB.peak, seat: { x: 0, y: 1.27, z: -3.5 } };
}

// =============================== flat car ===============================
// A plank deck on a steel frame with stake pockets down both sides, and one of several loads
// tied down on it: crates, two short containers, two automobiles, or one big round tank.
export function buildFlatCar({ deck = 0x6b4f2e, load = null, loadColor = 0x888888, length = 9, bogieSpacing = 6 } = {}) {
  if (load === 'logs') return buildLogCar();
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const Z = (length - 0.4) / 2, yD = 1.3, n = Math.round(Z * 7), tz = bogieSpacing / 2;
  underframe(parts, length, tz);
  parts.push({ geo: B(HW * 2 - 0.1, 0.16, Z * 2), color: IRON2, y: yD - 0.13 });
  for (let i = 0; i < n; i++) parts.push({ geo: B(HW * 2 - 0.08, 0.05, Z * 2 / n - 0.014), color: i % 3 ? deck : mix(deck, 0x000000, 0.16), y: yD - 0.025, z: -Z + (i + 0.5) * Z * 2 / n });
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.08, 0.3, Z * 2), color: 0x4a2f24, x: s * (HW - 0.02), y: yD - 0.17 });                                        // side sill
    for (let z = -Z + 0.45; z < Z; z += 0.86) parts.push({ geo: B(0.07, 0.2, 0.14), color: IRON, x: s * (HW + 0.05), y: yD - 0.13, z });  // stake pockets
    for (let z = -Z + 0.3; z < Z - 0.4; z += 1.25) parts.push({ geo: B(0.02, 0.08, 0.42), color: YELLOW, x: s * (HW + 0.025), y: yD - 0.26, z: z + 0.21 });
  }
  brakeWheel(parts, -Z - 0.03, -1, 1.95);
  let top = yD + 0.1;
  const strap = (z, w, h) => {                                 // a chain or strap over a load, down to the deck edge
    parts.push({ geo: B(w + 0.06, 0.03, 0.05), color: 0x23262a, y: yD + h + 0.015, z });
    for (const s of [-1, 1]) parts.push({ geo: B(0.03, h, 0.05), color: 0x23262a, x: s * (w / 2 + 0.03), y: yD + h / 2, z });
  };
  if (load === 'crates') {
    for (const [z, w, h, d] of [[-2.7, 1.9, 1.5, 2.1], [0, 2.0, 1.25, 2.2], [2.7, 1.8, 1.6, 2.0]]) {
      parts.push({ geo: B(w, h, d), color: loadColor, y: yD + h / 2, z });
      for (const e of [-1, 1]) for (const k of [-1, 1]) parts.push({ geo: B(0.09, h + 0.02, 0.09), color: mix(loadColor, 0x000000, 0.3), x: k * (w / 2), y: yD + h / 2, z: z + e * (d / 2) });   // corner battens
      for (const yy of [0.2, h - 0.2]) for (const s of [-1, 1]) parts.push({ geo: B(0.04, 0.1, d), color: mix(loadColor, 0x000000, 0.22), x: s * (w / 2 + 0.01), y: yD + yy, z });               // side battens
      parts.push({ geo: B(w + 0.04, 0.04, d + 0.04), color: mix(loadColor, 0x000000, 0.18), y: yD + h + 0.02, z });
      strap(z, w, h + 0.04);
      top = Math.max(top, yD + h + 0.1);
    }
  } else if (load === 'containers') {
    for (const [z, c] of [[-2.1, loadColor], [2.1, 0x1f5fd6]]) {
      const w = 2.36, h = 2.3, d = 3.9;
      parts.push({ geo: B(w, h, d), color: c, y: yD + h / 2, z });
      for (let k = -d / 2 + 0.2; k < d / 2 - 0.1; k += 0.26) for (const s of [-1, 1]) parts.push({ geo: B(0.03, h - 0.3, 0.1), color: mix(c, 0x000000, 0.16), x: s * (w / 2 + 0.012), y: yD + h / 2, z: z + k });   // corrugations
      for (const s of [-1, 1]) for (const yy of [0.07, h - 0.07]) parts.push({ geo: B(0.05, 0.14, d + 0.02), color: mix(c, 0x000000, 0.3), x: s * (w / 2 + 0.01), y: yD + yy, z });                                // top and bottom rails
      const e = z < 0 ? -1 : 1;                                 // doors face outwards, toward the car ends
      for (const k of [-0.75, -0.3, 0.3, 0.75]) parts.push({ geo: B(0.04, h - 0.3, 0.05), color: 0xc9cdd4, x: k, y: yD + h / 2, z: z + e * (d / 2 + 0.03) });
      parts.push({ geo: B(0.04, h - 0.1, 0.05), color: IRON, y: yD + h / 2, z: z + e * (d / 2 + 0.03) });
      for (const s of [-1, 1]) for (const ee of [-1, 1]) for (const yy of [0.08, h - 0.08]) parts.push({ geo: B(0.16, 0.16, 0.16), color: IRON2, x: s * (w / 2 - 0.06), y: yD + yy, z: z + ee * (d / 2 - 0.06) });
      top = yD + h + 0.05;
    }
  } else if (load === 'cars') {
    for (const [z, c] of [[-2.2, loadColor], [2.2, mix(loadColor, 0xffffff, 0.25)]]) {
      const y = yD + 0.3;
      parts.push({ geo: B(1.62, 0.5, 3.5), color: c, y: y + 0.27, z });                                         // body
      parts.push({ geo: B(1.5, 0.12, 1.2), color: c, y: y + 0.56, z: z + 1.05, rx: 0.12 });                     // bonnet falls away
      parts.push({ geo: B(1.44, 0.46, 1.7), color: 0x10161d, y: y + 0.76, z: z - 0.25 });                       // glasshouse
      parts.push({ geo: B(1.46, 0.06, 1.5), color: c, y: y + 1.01, z: z - 0.25 });                              // roof
      for (const s of [-1, 1]) {
        for (const k of [-1.1, 1.1]) {
          parts.push({ geo: C(0.3, 0.2, 14), color: 0x121315, x: s * 0.74, y: y + 0.02, z: z + k, rz: Math.PI / 2 });
          parts.push({ geo: C(0.16, 0.21, 10), color: 0xb9bec5, x: s * 0.745, y: y + 0.02, z: z + k, rz: Math.PI / 2 });
          parts.push({ geo: B(0.3, 0.12, 0.16), color: 0x8a6a3a, x: s * 0.74, y: yD + 0.06, z: z + k + 0.36 });  // wheel chocks
          parts.push({ geo: B(0.3, 0.12, 0.16), color: 0x8a6a3a, x: s * 0.74, y: yD + 0.06, z: z + k - 0.36 });
        }
        parts.push({ geo: B(0.05, 0.1, 0.24), color: 0xfff6cc, x: s * 0.6, y: y + 0.36, z: z + 1.76 });           // lamps
        parts.push({ geo: B(0.05, 0.1, 0.2), color: 0xb3261e, x: s * 0.6, y: y + 0.38, z: z - 1.76 });
      }
      top = Math.max(top, y + 1.1);
    }
  } else if (load === 'dome') {
    parts.push({ geo: C(1.22, 1.5, 24), color: loadColor, y: yD + 0.95 });
    parts.push({ geo: new THREE.SphereGeometry(1.22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), color: loadColor, y: yD + 1.7, sy: 0.7 });
    for (const yy of [0.35, 1.5]) parts.push({ geo: C(1.24, 0.07, 24), color: mix(loadColor, 0x000000, 0.3), y: yD + yy });
    for (const z of [-1.0, 1.0]) parts.push({ geo: B(2.5, 0.2, 0.3), color: 0x8a6a3a, y: yD + 0.1, z });         // timber cradle
    for (const z of [-1.5, 1.5]) { parts.push({ geo: B(0.04, 0.04, 1.6), color: 0x23262a, x: 0.9, y: yD + 0.9, z: z * 1.2, rx: z > 0 ? 0.85 : -0.85 }); parts.push({ geo: B(0.04, 0.04, 1.6), color: 0x23262a, x: -0.9, y: yD + 0.9, z: z * 1.2, rx: z > 0 ? 0.85 : -0.85 }); }
    top = yD + 2.6;
  }
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  trucks(group, wheels, tz);
  return { group, wheels, length, bogieSpacing, topY: top };
}

// A coil car: a flat car with steel coils in timber cradles, eye to the side, each held down by two steel bands. The coils
// are one mesh of their own, so a train can show the car loaded or empty: car.setLoaded(true | false).
export function buildCoilCar({ deck = 0x3a3d42, length = 9, coils = 3, steel = 0x9aa2aa } = {}) {
  const car = buildFlatCar({ deck, length, bogieSpacing: Math.min(6, length - 3) });
  const parts = [], yD = 1.3, Z = (length - 0.4) / 2, R = 0.82, W = 1.25;
  for (let i = 0; i < coils; i++) {
    const z = -Z + (i + 0.5) * (2 * Z / coils);
    parts.push({ geo: B(2.3, 0.2, 1.5), color: 0x8a6a3a, y: yD + 0.1, z });                                          // the cradle's sill
    for (const s of [-1, 1]) parts.push({ geo: B(0.34, 0.3, 1.5), color: 0x7a5a2e, x: s * 0.6, y: yD + 0.3, z, rz: s * 0.62 });   // its two wedges
    const yc = yD + 0.2 + R * 0.86;
    parts.push({ geo: new THREE.CylinderGeometry(R, R, W, 28), color: steel, y: yc, z, rz: Math.PI / 2 });           // the coil, its eye across the car
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.CylinderGeometry(R * 0.38, R * 0.38, 0.02, 20), color: 0x3b3f44, x: s * (W / 2 + 0.005), y: yc, z, rz: Math.PI / 2 });   // the dark eye
      parts.push({ geo: new THREE.TorusGeometry(R * 0.68, 0.025, 6, 28), color: mix(steel, 0x000000, 0.25), x: s * (W / 2 + 0.006), y: yc, z, ry: Math.PI / 2 });   // a wrap line on the face
    }
    for (const dx of [-0.36, 0.36]) parts.push({ geo: new THREE.TorusGeometry(R + 0.012, 0.018, 4, 28), color: 0x2a2d31, x: dx, y: yc, z, ry: Math.PI / 2 });   // the bands round it
  }
  const m = new THREE.Mesh(mergeParts(parts), TRAIN_MAT); m.castShadow = true; m.name = 'coil-load';
  car.group.add(m);
  car.load = m; car.setLoaded = (b) => { m.visible = !!b; };
  car.topY = yD + 0.2 + R * 1.86;
  return car;
}

// =============================== well car with two containers ===============================
// A double-stack car: the lower container sits down in a well between the trucks, the
// upper one is locked on top of it. Containers are ribbed steel boxes with doors at one end.
const BOXES = [0x2d6dbb, 0xb5261e, 0xf07818, 0x3f7d3a, 0xc9cdd4, 0x1f5d46, 0x7a3b2e, 0xe4d6a8, 0x245a8a, 0x8a2f24];
const CON = { z: 4.8, hw: 1.22, h: 2.3 };
function conSpec(color, y0, id) {
  return {
    key: 'container|' + color + '|' + y0 + '|' + id, z0: -CON.z, z1: CON.z, y0, y1: y0 + CON.h, px: 1024, noLining: true,
    paint(g, { X, Y, M, W, H, rect }) {
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      for (let x = 6; x < W - 6; x += 13) {                                          // corrugations
        g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x, 8, 3, H - 16);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x + 6, 8, 4, H - 16);
      }
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);     // frame rails and corner posts
      number(g, id, 0.5 * M, H * 0.24, 30, ink(color));
      g.fillStyle = ink(color);
      for (let i = 0; i < 3; i++) g.fillRect(W - 1.6 * M, H * 0.2 + i * 9, 90 * (i % 2 ? 0.7 : 1), 3);
      const dirt = g.createLinearGradient(0, H * 0.5, 0, H);
      dirt.addColorStop(0, 'rgba(30,24,16,0)'); dirt.addColorStop(1, 'rgba(30,24,16,0.25)');
      g.fillStyle = dirt; g.fillRect(0, H * 0.5, W, H * 0.5);
    },
  };
}
export function buildWellCar(variant = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const c1 = BOXES[variant % BOXES.length], c2 = BOXES[(variant + 3) % BOXES.length];
  const yA = 0.66, yB2 = yA + CON.h + 0.03;
  addPaintedSides(group, conSpec(c1, yA, String(458210 + variant * 37)), CON.hw);
  addPaintedSides(group, conSpec(c2, yB2, String(731400 + variant * 53)), CON.hw);
  for (const [c, y0, doorEnd] of [[c1, yA, 1], [c2, yB2, -1]]) {
    parts.push({ geo: B(CON.hw * 2 - 0.06, 0.06, CON.z * 2), color: mix(c, 0x000000, 0.2), y: y0 + CON.h - 0.03 });   // roof (3 cm inside the painted sides: level with them, the two flicker)
    parts.push({ geo: B(CON.hw * 2 - 0.04, 0.06, CON.z * 2), color: IRON, y: y0 + 0.03 });                            // floor
    for (const e of [-1, 1]) {
      parts.push({ geo: B(CON.hw * 2 - 0.06, CON.h, 0.06), color: e === doorEnd ? mix(c, 0x000000, 0.12) : c, y: y0 + CON.h / 2, z: e * CON.z });
      if (e === doorEnd) {
        for (const k of [-0.75, -0.3, 0.3, 0.75]) parts.push({ geo: B(0.04, CON.h - 0.3, 0.05), color: 0xc9cdd4, x: k, y: y0 + CON.h / 2, z: e * (CON.z + 0.04) });   // lock rods
        parts.push({ geo: B(0.04, CON.h - 0.1, 0.05), color: IRON, y: y0 + CON.h / 2, z: e * (CON.z + 0.035) });                                                   // where the two doors meet
      } else {
        for (let y = y0 + 0.3; y < y0 + CON.h - 0.2; y += 0.3) parts.push({ geo: B(CON.hw * 2 - 0.2, 0.12, 0.05), color: mix(c, 0x000000, 0.14), y, z: e * (CON.z + 0.02) });
      }
      for (const s of [-1, 1]) for (const yy of [y0 + 0.08, y0 + CON.h - 0.08]) parts.push({ geo: B(0.16, 0.16, 0.16), color: IRON2, x: s * (CON.hw - 0.06), y: yy, z: e * (CON.z - 0.06) });   // corner castings
    }
  }
  // the car: deep side sills round the well, a platform over each truck
  for (const s of [-1, 1]) parts.push({ geo: B(0.12, 0.62, CON.z * 2 + 0.5), color: 0x8a2f24, x: s * (CON.hw + 0.09), y: 0.86 });
  parts.push({ geo: B(CON.hw * 2 + 0.1, 0.08, CON.z * 2 + 0.4), color: IRON, y: 0.58 });
  for (const e of [-1, 1]) {
    parts.push({ geo: B(CON.hw * 2 + 0.3, 0.3, 1.1), color: 0x8a2f24, y: 1.06, z: e * 5.35 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.035, 0.9, 0.035), color: STEEL, x: s * 1.2, y: 1.66, z: e * 5.8 });
    parts.push({ geo: B(2.4, 0.035, 0.035), color: STEEL, y: 2.1, z: e * 5.8 });
    couplerParts(parts, e * 5.72, e, { y: 0.92 });
  }
  brakeWheel(parts, -5.86, -1, 1.7);
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  addRealBogie(group, wheels, 4.2, 0.36, { style: 'freight' });
  addRealBogie(group, wheels, -4.2, 0.36, { style: 'freight' });
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: yB2 + CON.h };
}
