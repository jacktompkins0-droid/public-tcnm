// superliner.js — National Passenger's two-level long-distance cars, at their real proportions.
//
// The real car is 85 ft long, 10 ft 2 in wide and 16 ft 2 in tall: a little taller
// than the engine in front of it, not half as tall again (the old model here was
// 6.2 m high because a 2.2 m player had to stand up inside it). Squeezed the same
// way as every engine in the game it comes out 13.4 m × 2.7 m × 4.35 m.
// What makes a Superliner a Superliner:
//   · two levels; the long row of windows is upstairs, the floor of the middle part
//     hangs low between the trucks and the ends sit high over them
//   · one door on each side, downstairs in the middle of the car
//   · you walk from car to car upstairs
//   · bare stainless steel with one dark blue stripe under the upper windows, two
//     thin red lines on white above it, and a red reflective line along the bottom
// Four kinds: coach, sleeper, diner and Sightseer lounge (tall windows that carry
// on up into the roof). Each carries a car number but no lettering and no logo.
//
// Inside is real size too, so the game shows it in first person (interior.eye).
import * as THREE from 'three';
import { addRealBogie, couplerParts, grabParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

const STEEL = 0xbcc1c7, STEEL_DK = 0x9aa0a8, BLUE = 0x12336b, RED = 0xc8102e, WHITE = 0xf1f3f5;
const IRON = 0x202226, RUBBER = 0x101113, GLASS = 0x0a1118;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// --- size (metres, rail top = 0, +z = front) ---
const HW = 1.35, Z = 6.7;
const Y_BOT = 0.5;            // bottom of the side between the trucks
const Y_END = 1.04;           // bottom of the body over the trucks
const CUT_Z = 3.55;           // the low middle part runs from -CUT_Z to CUT_Z
const Y_LOW = 0.62;           // downstairs floor
const Y_UP = 2.3;             // upstairs floor
const Y_CEIL = 4.1;           // upstairs ceiling
const Y_SIDE1 = 3.96;         // top of the flat side
const Y_ROOF = 4.35;
const ROOF_FLAT = 0.92;       // half width of the flat middle of the roof
const DOOR = 0.46;            // half width of the side door

// rows of windows: n windows `w` wide, `pitch` apart, centred on the car
const row = (n, pitch, w) => Array.from({ length: n }, (_, i) => { const c = (i - (n - 1) / 2) * pitch; return [c - w / 2, c + w / 2]; });
const KINDS = {
  coach: { num: '34042', upper: row(9, 1.25, 1.03), uy: [3.0, 3.66], lower: [[-2.75, -1.95], [-1.75, -0.95], [0.95, 1.75], [1.95, 2.75]] },
  sleeper: { num: '32081', upper: row(10, 1.13, 0.8), uy: [3.02, 3.62], lower: [[-3.05, -2.4], [-2.2, -1.55], [-1.35, -0.7], [0.7, 1.35], [1.55, 2.2], [2.4, 3.05]] },
  diner: { num: '38030', upper: row(8, 1.42, 1.18), uy: [3.0, 3.66], lower: [] },
  lounge: { num: '33017', upper: row(8, 1.42, 1.22), uy: [2.84, 3.9], lower: [[-2.6, -1.6], [1.6, 2.6]], roofGlass: true },
};

// the roof's edge: a quarter of an ellipse from the top of the side to the flat top
const SHOULDER = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * Math.PI / 2;
  return [ROOF_FLAT + (HW - ROOF_FLAT) * Math.cos(a), Y_SIDE1 + (Y_ROOF - Y_SIDE1) * Math.sin(a)];
});

// ---------- the painted sides ----------
function sideSpec(kind) {
  const K = KINDS[kind];
  return {
    key: 'superliner-' + kind, z0: -Z, z1: Z, y0: Y_BOT, y1: Y_SIDE1, px: 2048, lining: '#d5cfc2',
    // the body stops higher up over the trucks: nothing there below Y_END
    cut(g, { rect }) {
      g.fillRect(...rect(-Z - 0.1, -CUT_Z, Y_BOT - 0.1, Y_END));
      g.fillRect(...rect(CUT_Z, Z + 0.1, Y_BOT - 0.1, Y_END));
    },
    paint(g, { X, Y, M, W, H, rect, window }) {
      // bare stainless steel: a little darker toward the bottom, faint brushed streaks
      const steel = g.createLinearGradient(0, 0, 0, H);
      steel.addColorStop(0, '#c6cbd1'); steel.addColorStop(0.55, '#bcc1c7'); steel.addColorStop(1, '#a9aeb5');
      g.fillStyle = steel; g.fillRect(0, 0, W, H);
      let seed = 41;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,46,54'},${0.02 + rnd() * 0.035})`;
        g.fillRect(rnd() * W, rnd() * H, 30 + rnd() * 260, 1);
      }
      // ribbed bands: over the upper windows and along the lower body
      const ribs = (y0, y1) => {
        const [x, y, w, h] = rect(-Z, Z, y0, y1);
        for (let yy = y; yy < y + h; yy += 7) {
          g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, yy, w, 2);
          g.fillStyle = 'rgba(20,26,34,0.2)'; g.fillRect(x, yy + 4, w, 2);
        }
      };
      ribs(3.72, 3.93);
      ribs(Y_BOT + 0.04, 1.02);
      ribs(1.92, 2.3);
      // panel seams
      g.strokeStyle = 'rgba(20,26,34,0.2)'; g.lineWidth = 1.5;
      for (let z = -Z + 0.7; z < Z; z += 1.34) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }

      // the stripes: dark blue under the upper windows, two thin red lines on white above it
      g.fillStyle = hex(WHITE); g.fillRect(...rect(-Z, Z, 2.7, 2.85));
      g.fillStyle = hex(RED);
      g.fillRect(...rect(-Z, Z, 2.735, 2.765));
      g.fillRect(...rect(-Z, Z, 2.787, 2.817));
      g.fillStyle = hex(BLUE); g.fillRect(...rect(-Z, Z, 2.36, 2.7));
      // red reflective line along the bottom of the body
      g.fillStyle = hex(RED); g.fillRect(...rect(-Z, Z, Y_END + 0.02, Y_END + 0.075));

      // the door, downstairs in the middle: frame, kick plate, handle
      g.fillStyle = '#b3b8be'; g.fillRect(...rect(-DOOR, DOOR, Y_LOW, 2.24));
      g.strokeStyle = 'rgba(10,14,20,0.75)'; g.lineWidth = 4; g.strokeRect(...rect(-DOOR, DOOR, Y_LOW, 2.24));
      g.fillStyle = '#8f959c'; g.fillRect(...rect(-DOOR + 0.05, DOOR - 0.05, Y_LOW + 0.04, Y_LOW + 0.4));
      g.fillStyle = '#e8eaee'; { const [x, y] = rect(DOOR - 0.14, DOOR - 0.08, 1.2, 1.36); g.fillRect(x, y, 0.06 * M, 0.16 * M); }
      // a small sign light over the door
      g.fillStyle = '#fff3c4'; g.fillRect(...rect(-0.16, 0.16, 2.27, 2.33));

      // equipment lockers with louvres in the high ends
      const locker = (z0, z1) => {
        const [x, y, w, h] = rect(z0, z1, 1.2, 2.2);
        g.strokeStyle = 'rgba(10,14,20,0.55)'; g.lineWidth = 2.5; g.strokeRect(x, y, w, h);
        g.fillStyle = '#7d848c'; g.fillRect(x + w * 0.14, y + h * 0.16, w * 0.72, h * 0.4);
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
        for (let yy = y + h * 0.16 + 4; yy < y + h * 0.56; yy += 7) { g.beginPath(); g.moveTo(x + w * 0.14, yy); g.lineTo(x + w * 0.86, yy); g.stroke(); }
        g.fillStyle = 'rgba(30,34,40,0.9)'; g.fillRect(x + w - 0.13 * M, y + h * 0.7, 0.06 * M, 0.06 * M);
      };
      for (const e of [-1, 1]) { locker(e * 4.0 - 0.36, e * 4.0 + 0.36); locker(e * 5.0 - 0.42, e * 5.0 + 0.42); locker(e * 6.0 - 0.36, e * 6.0 + 0.36); }

      // car number, in blue below the stripe near each end
      g.fillStyle = hex(BLUE); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 30px "Helvetica Neue", Arial, sans-serif';
      g.fillText(K.num, X(-3.15), Y(2.12)); g.fillText(K.num, X(3.15), Y(2.12));

      // windows: the long row upstairs, the small ones downstairs, one in the door
      for (const [a, b] of K.upper) window(a, b, K.uy[0], K.uy[1], 0.1);
      for (const [a, b] of K.lower) window(a, b, 1.3, 1.82, 0.08);
      window(-0.2, 0.2, 1.42, 1.96, 0.05);

      // road dirt along the bottom, rain streaks down from the roof
      const dirt = g.createLinearGradient(0, Y(1.5), 0, Y(Y_BOT));
      dirt.addColorStop(0, 'rgba(30,26,20,0)'); dirt.addColorStop(1, 'rgba(30,26,20,0.3)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.5), W, Y(Y_BOT) - Y(1.5));
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(30,34,40,${0.02 + rnd() * 0.04})`;
        g.fillRect(rnd() * W, 0, 2 + rnd() * 4, 30 + rnd() * 160);
      }
    },
  };
}
const SPECS = {};

// ---------- what is inside, upstairs ----------
const FAB = 0x3f629a, FAB_DK = 0x2f4f85, HEAD = 0x8a96a8, WOOD = 0x8a6242, CLOTH = 0xf2efe8;
function coachSeats(parts, seats) {
  for (let r = 0; r < 9; r++) {
    const z = (r - 4) * 1.25 - 0.1;
    for (const s of [-1, 1]) {
      if (r === 4 && s < 0) continue;                                   // the stairs come up here
      const x = s * 0.79;
      parts.push({ geo: B(0.94, 0.14, 0.5), color: FAB, x, y: Y_UP + 0.42, z });
      parts.push({ geo: B(0.94, 0.3, 0.46), color: 0x3a3f47, x, y: Y_UP + 0.2, z });
      parts.push({ geo: B(0.94, 0.6, 0.11), color: FAB_DK, x, y: Y_UP + 0.76, z: z - 0.27, rx: -0.14 });
      for (const k of [-0.24, 0.24]) parts.push({ geo: B(0.36, 0.17, 0.12), color: HEAD, x: x + k, y: Y_UP + 1.1, z: z - 0.32, rx: -0.14 });
      parts.push({ geo: B(0.05, 0.2, 0.44), color: 0x2a2d31, x: s * 0.31, y: Y_UP + 0.56, z });      // aisle armrest
      seats.push({ x, z });
    }
  }
  // the stairwell: a half-height wall round the opening, the top steps going down
  parts.push({ geo: B(0.05, 0.95, 1.1), color: 0xb9bec6, x: -0.33, y: Y_UP + 0.48, z: -0.1 });
  parts.push({ geo: B(0.92, 0.95, 0.05), color: 0xb9bec6, x: -0.79, y: Y_UP + 0.48, z: 0.45 });
  for (let i = 0; i < 3; i++) parts.push({ geo: B(0.86, 0.05, 0.26), color: 0x4a4f57, x: -0.8, y: Y_UP - 0.1 - i * 0.2, z: 0.2 - i * 0.27 });
  for (const s of [-1, 1]) parts.push({ geo: B(0.4, 0.04, 11.6), color: 0xb9bec6, x: s * 1.08, y: 3.84 });   // luggage racks
}
function sleeperRooms(parts, seats) {
  // rooms both sides of the aisle: a wall between each pair, a made-up bed in every room
  for (let r = 0; r < 10; r++) {
    const z = (r - 4.5) * 1.13;
    for (const s of [-1, 1]) {
      const x = s * 0.8;
      parts.push({ geo: B(0.98, 1.74, 0.05), color: WOOD, x, y: Y_UP + 0.87, z: z - 0.55 });            // wall to the next room
      parts.push({ geo: B(0.05, 1.74, 0.34), color: 0xb9bec6, x: s * 0.33, y: Y_UP + 0.87, z: z - 0.37 }); // door post by the aisle
      parts.push({ geo: B(0.9, 0.28, 0.98), color: 0x4a4f57, x, y: Y_UP + 0.2, z });                       // bed base
      parts.push({ geo: B(0.86, 0.12, 0.94), color: CLOTH, x, y: Y_UP + 0.4, z });                         // mattress and sheet
      parts.push({ geo: B(0.86, 0.06, 0.6), color: 0x24457c, x, y: Y_UP + 0.48, z: z + 0.16 });            // blanket
      parts.push({ geo: B(0.5, 0.1, 0.26), color: 0xffffff, x, y: Y_UP + 0.5, z: z - 0.32 });              // pillow
      parts.push({ geo: B(0.9, 0.06, 0.9), color: 0x8f959c, x, y: Y_UP + 1.62, z });                       // upper bunk, folded up
      seats.push({ x, z, bed: true });
    }
  }
}
function dinerTables(parts, seats) {
  for (let r = 0; r < 6; r++) {
    const z = (r - 2.5) * 1.9;
    for (const s of [-1, 1]) {
      const x = s * 0.8;
      parts.push({ geo: B(0.9, 0.05, 0.62), color: CLOTH, x, y: Y_UP + 0.72, z });                         // table with a cloth
      parts.push({ geo: B(0.08, 0.7, 0.08), color: 0x8f959c, x, y: Y_UP + 0.35, z });
      parts.push({ geo: B(0.12, 0.14, 0.12), color: 0xf2c12e, x: s * 1.1, y: Y_UP + 0.82, z });            // little lamp by the window
      for (const k of [-0.2, 0.2]) parts.push({ geo: B(0.2, 0.02, 0.2), color: 0xffffff, x: x + k, y: Y_UP + 0.76, z });   // plates
      for (const e of [-1, 1]) {
        const bz = z + e * 0.62;
        parts.push({ geo: B(0.92, 0.14, 0.42), color: 0x7a2630, x, y: Y_UP + 0.42, z: bz });               // bench
        parts.push({ geo: B(0.92, 0.3, 0.38), color: 0x3a3f47, x, y: Y_UP + 0.2, z: bz });
        parts.push({ geo: B(0.92, 0.62, 0.1), color: 0x64202a, x, y: Y_UP + 0.78, z: bz + e * 0.23 });
        seats.push({ x, z: bz });
      }
    }
  }
}
function loungeChairs(parts, seats) {
  // chairs turned to face the big windows, a low table between every pair
  for (let r = 0; r < 8; r++) {
    const z = (r - 3.5) * 1.42;
    for (const s of [-1, 1]) {
      const x = s * 0.72;
      parts.push({ geo: B(0.5, 0.14, 0.56), color: 0x2f6f73, x, y: Y_UP + 0.42, z });
      parts.push({ geo: B(0.12, 0.3, 0.12), color: 0x8f959c, x, y: Y_UP + 0.2, z });                       // swivel post
      parts.push({ geo: B(0.1, 0.56, 0.56), color: 0x265a5e, x: x - s * 0.27, y: Y_UP + 0.74, z });        // back, toward the aisle
      seats.push({ x, z });
      if (r % 2 === 0) parts.push({ geo: B(0.3, 0.04, 0.4), color: WOOD, x: s * 1.05, y: Y_UP + 0.56, z: z + 0.71 });
    }
  }
  parts.push({ geo: B(0.9, 1.0, 1.3), color: 0xb9bec6, x: -0.8, y: Y_UP + 0.5, z: 5.3 });                   // snack counter at one end
  parts.push({ geo: B(0.94, 0.05, 1.34), color: WOOD, x: -0.8, y: Y_UP + 1.02, z: 5.3 });
}
const FIT = { coach: coachSeats, sleeper: sleeperRooms, diner: dinerTables, lounge: loungeChairs };

// kind: 'coach' | 'sleeper' | 'diner' | 'lounge'
export function buildSuperliner(kind = 'coach') {
  const K = KINDS[kind] || KINDS.coach;
  if (!KINDS[kind]) kind = 'coach';
  const group = new THREE.Group();
  const wheels = [];
  const inside = new THREE.Vector3(0, 2.6, 0);
  const parts = [];             // outside: painted and shiny
  const inner = [];             // inside: lit by the car's own lights

  // --- roof: rounded edges, a flat ribbed top ---
  const full = [...SHOULDER, ...SHOULDER.slice().reverse().map(([x, y]) => [-x, y])];
  if (K.roofGlass) {
    // Sightseer lounge: over every window the glass carries on up round the edge of the roof
    const lowArc = SHOULDER.slice(0, 6), topArc = SHOULDER.slice(5);
    let z = -Z;
    const solid = (a, b) => { if (b - a > 0.01) for (const s of [1, -1]) parts.push({ geo: sweepGeo(lowArc.map(([x, y]) => [s * x, y]), a, b, inside), color: STEEL }); };
    for (const [a, b] of K.upper) {
      solid(z, a);
      for (const s of [1, -1]) parts.push({ geo: sweepGeo(lowArc.map(([x, y]) => [s * x, y]), a, b, inside), color: GLASS });
      z = b;
    }
    solid(z, Z);
    parts.push({ geo: sweepGeo([...topArc, ...topArc.slice().reverse().map(([x, y]) => [-x, y])], -Z, Z, inside), color: STEEL });
  } else {
    parts.push({ geo: sweepGeo(full, -Z, Z, inside), color: STEEL });
  }
  for (let z = -6.3; z <= 6.31; z += 0.6) parts.push({ geo: B(ROOF_FLAT * 2, 0.022, 0.05), color: STEEL_DK, y: Y_ROOF + 0.004, z });
  for (const z of [-4.4, 4.4]) parts.push({ geo: B(0.7, 0.07, 1.1), color: STEEL_DK, y: Y_ROOF + 0.03, z });     // low vents

  // --- floors, ceilings, the walls where the low middle meets the high ends ---
  inner.push({ geo: B(HW * 2 - 0.1, 0.08, Z * 2 - 0.1), color: 0x566074, y: Y_UP - 0.04 });                       // upstairs floor
  inner.push({ geo: B(2.3, 0.04, Z * 2 - 0.1), color: 0xe6e2d6, y: Y_CEIL + 0.02 });                              // upstairs ceiling
  // the curve where the wall turns into the ceiling (in the lounge it is left open
  // over the windows, so you look up through the glass in the roof)
  {
    const cove = (a, b) => {
      if (b - a < 0.01) return;
      for (const sd of [1, -1]) {
        inner.push({ geo: sweepGeo([[sd * (HW - 0.05), Y_SIDE1 - 0.08], [sd * (HW - 0.07), Y_SIDE1 + 0.04], [sd * 1.22, Y_CEIL - 0.02], [sd * 1.13, Y_CEIL]], a, b, new THREE.Vector3(sd * 6, 4, 0)), color: 0xe6e2d6 });
      }
    };
    if (K.roofGlass) {
      let z = -Z + 0.05;
      for (const [a, b] of K.upper) { cove(z, a); z = b; }
      cove(z, Z - 0.05);
    } else cove(-Z + 0.05, Z - 0.05);
  }
  for (const s of [-1, 1]) inner.push({ geo: B(0.26, 0.03, Z * 2 - 0.8), color: 0xfff2bf, x: s * 0.5, y: Y_CEIL - 0.005 });   // light strips
  inner.push({ geo: B(HW * 2 - 0.1, 0.06, CUT_Z * 2), color: 0x4a515c, y: Y_LOW - 0.03 });                        // downstairs floor
  parts.push({ geo: B(HW * 2 - 0.02, 0.08, CUT_Z * 2), color: IRON, y: Y_BOT - 0.02 });                           // belly
  for (const e of [-1, 1]) {
    parts.push({ geo: B(HW * 2 - 0.04, Y_UP - Y_BOT, 0.08), color: STEEL_DK, y: (Y_UP + Y_BOT) / 2, z: e * CUT_Z });               // step in the underside
    parts.push({ geo: B(HW * 2 - 0.04, 0.08, Z - CUT_Z), color: IRON, y: Y_END - 0.02, z: e * (Z + CUT_Z) / 2 });                 // floor of the high end
    // equipment under the high ends, inboard of the trucks
    parts.push({ geo: B(1.9, 0.34, 0.5), color: 0x2a2d31, y: Y_END - 0.22, z: e * (CUT_Z + 0.32) });
  }
  // downstairs: a few seats you can see through the small windows
  if (K.lower.length) for (const [a, b] of K.lower) for (const s of [-1, 1]) {
    inner.push({ geo: B(0.8, 0.5, 0.5), color: FAB_DK, x: s * 0.86, y: Y_LOW + 0.3, z: (a + b) / 2 });
    inner.push({ geo: B(0.8, 0.5, 0.1), color: FAB, x: s * 0.86, y: Y_LOW + 0.78, z: (a + b) / 2 - 0.24 });
  }

  // --- ends: a wall with the doorway upstairs, and the rubber diaphragm round it ---
  for (const e of [-1, 1]) {
    const sh = new THREE.Shape();
    const outline = [[-HW, Y_END], [HW, Y_END], ...SHOULDER, ...SHOULDER.slice().reverse().map(([x, y]) => [-x, y])];
    outline.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const door = new THREE.Path();
    door.moveTo(-0.42, Y_UP); door.lineTo(-0.42, Y_UP + 1.74); door.lineTo(0.42, Y_UP + 1.74); door.lineTo(0.42, Y_UP); door.closePath();
    sh.holes.push(door);
    const cap = new THREE.ShapeGeometry(sh);
    if (e < 0) cap.rotateY(Math.PI);
    parts.push({ geo: cap, color: STEEL_DK, z: e * Z });
    const back = cap.clone(); back.rotateY(Math.PI);                                                               // its inside face
    inner.push({ geo: back, color: 0xd5cfc2, z: e * (Z - 0.03) });
    for (const s of [-1, 1]) parts.push({ geo: B(0.1, 1.84, 0.3), color: RUBBER, x: s * 0.5, y: Y_UP + 0.9, z: e * (Z + 0.13) });
    parts.push({ geo: B(1.1, 0.1, 0.3), color: RUBBER, y: Y_UP + 1.8, z: e * (Z + 0.13) });
    parts.push({ geo: B(0.9, 0.05, 0.36), color: 0x2c2f33, y: Y_UP - 0.02, z: e * (Z + 0.13) });                   // floor plate between cars
    for (const s of [-1, 1]) {
      parts.push({ geo: new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), color: 0xb3261e, x: s * 1.02, y: 3.6, z: e * (Z + 0.02), rx: Math.PI / 2 });   // marker lights
      grabParts(parts, s * 1.12, 1.9, e * (Z + 0.04), 1.4);
    }
  }

  // --- by the doors: grab irons, a step, a light ---
  for (const s of [-1, 1]) {
    grabParts(parts, s * (HW + 0.045), 1.5, -DOOR - 0.1, 1.3);
    grabParts(parts, s * (HW + 0.045), 1.5, DOOR + 0.1, 1.3);
    parts.push({ geo: B(0.24, 0.04, DOOR * 2), color: 0x8a9098, x: s * (HW + 0.1), y: Y_BOT + 0.02 });
  }

  // --- upstairs fittings ---
  const seats = [];
  FIT[kind](inner, seats);
  const room = new THREE.Mesh(mergeParts(inner), INTERIOR_MAT);
  group.add(room);

  for (const e of [-1, 1]) couplerParts(parts, e * 6.62, e, { y: 0.95, hep: true });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  addPaintedSides(group, SPECS[kind] || (SPECS[kind] = sideSpec(kind)), HW);

  // tinted glass in the window rows (one long sheet per row per side, just inside the wall)
  const span = K.upper[K.upper.length - 1][1] - K.upper[0][0];
  const glass = [];
  for (const s of [-1, 1]) {
    glass.push({ geo: B(0.03, K.uy[1] - K.uy[0], span), color: 0xffffff, x: s * (HW - 0.025), y: (K.uy[0] + K.uy[1]) / 2 });
    if (K.lower.length) glass.push({ geo: B(0.03, 0.56, CUT_Z * 2 - 0.4), color: 0xffffff, x: s * (HW - 0.025), y: 1.6 });
  }
  group.add(new THREE.Mesh(mergeParts(glass), COACH_GLASS));

  addRealBogie(group, wheels, 5.0, 0.42);
  addRealBogie(group, wheels, -5.0, 0.42);
  return {
    group, wheels, length: 14, bogieSpacing: 10, topY: Y_ROOF,
    kind,
    seat: { x: 0.79, y: Y_UP + 0.42, z: 5.0 },
    interior: { floorY: Y_UP, halfW: 0.3, zMin: -6.2, zMax: 6.2, seats, gangway: true, eye: 1.46, ceilY: Y_CEIL },
  };
}

// the Texas Eagle's sleeper: a sleeper whose head-end bed takes you to the private room
export function buildEagleSleeper() {
  const car = buildSuperliner('sleeper');
  car.sleeper = true;
  car.berthZ = -5.08;            // the first room at the back of the car
  return car;
}
