// christmas.js — the trains of "Christmas on the Rails" (16 to 26 December; events.js).
//
// Asked for on 1 Dec 2026: a Christmas event whose big prize is a reindeer train, then a Santa Charger, two more of
// the builder's choosing, and at the bottom a Christmas shunter and a Christmas New York Hudson.
// The owner pointed at another game's reindeer train and at a famous red-nosed reindeer; this one is the game's own
// design and its own reindeer: Dasher, from the old poem, with a gold star lamp.
//
// Every train here is one of the shared builders (steamer.js, charger.js, roaddiesel.js, centercab.js, woodcoach.js,
// superchief.js, freightcars.js) in Christmas paint, plus trimmings added on top by deco(): antlers, bells, wreaths,
// strings of lights, presents, trees. Lights are their own unlit mesh so they glow at night.
//
//   xmas<Name>Consist()   the six whole trains, for ROSTER in main.js
//   xmasDasher() ...      single cars, with no arguments, for dev/lab.html?m=train&k=xmasDasher
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildSteamer, buildSteamTender } from './steamer.js';
import { buildCharger } from './charger.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildCenterCab } from './centercab.js';
import { buildWoodCoach } from './woodcoach.js';
import { buildCoachIn } from './superchief.js';
import { buildBoxcar, buildFlatCar, buildTankCar, buildCaboose, buildGondola } from './freightcars.js';

const RED = 0xc8102e, GREEN = 0x1f6b3a, DKGREEN = 0x14532d, WHITE = 0xf6f4ee, GOLD = 0xe2b33c, BROWN = 0x8a5a32, DKBROWN = 0x5e3d22, TAN = 0xc9a070;
const GINGER = 0xb5743c, ICING = 0xfff6ea, BLACK = 0x1b1d21, PINK = 0xff7eb6, BLUE = 0x2f7fd6;
const BULBS = [0xff3b30, 0x34c759, 0xffcc00, 0x3a8dff, 0xff7eb6];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);
const S = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, n - 4));
const T = (r, t, n = 18) => new THREE.TorusGeometry(r, t, 8, n);
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// add trimmings to a car: `parts` painted like the rest of the train, `glow` drawn unlit (lamps and bulbs)
function deco(car, parts, glow = []) {
  if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; car.group.add(m); }
  if (glow.length) car.group.add(new THREE.Mesh(mergeParts(glow), GLOW));
  return car;
}
// ---- trimmings ----
// a string of coloured bulbs along both sides at height y, from z0 to z1, x = ±hw
const lights = (glow, hw, y, z0, z1, step = 0.45) => { let k = 0; for (let z = z0; z <= z1 + 1e-6; z += step, k++) for (const s of [-1, 1]) glow.push({ geo: S(0.055, 8), color: BULBS[(k + (s > 0 ? 2 : 0)) % BULBS.length], x: s * hw, y: y - Math.abs(Math.sin(k * 1.3)) * 0.05, z }); };
// a wreath facing forward (+z) with a red bow
const wreath = (parts, x, y, z, r = 0.42, ry = 0) => { parts.push({ geo: T(r, r * 0.26), color: GREEN, x, y, z, ry }); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.4; parts.push({ geo: S(r * 0.11, 8), color: RED, x: x + Math.cos(a) * r * Math.cos(ry), y: y + Math.sin(a) * r, z: z + 0.06 * Math.cos(ry) - Math.cos(a) * r * Math.sin(ry) }); }
  parts.push({ geo: B(r * 0.7, r * 0.3, 0.08), color: RED, x, y: y - r, z: z + 0.05, ry }, { geo: B(r * 0.22, r * 0.5, 0.08), color: RED, x: x - r * 0.2, y: y - r * 1.25, z: z + 0.05, ry, rz: 0.3 }, { geo: B(r * 0.22, r * 0.5, 0.08), color: RED, x: x + r * 0.2, y: y - r * 1.25, z: z + 0.05, ry, rz: -0.3 }); };
// a wrapped present with a ribbon both ways and a bow
const present = (parts, x, y, z, w, h, d, col, rib = GOLD) => { parts.push({ geo: B(w, h, d), color: col, x, y: y + h / 2, z }, { geo: B(w + 0.02, h + 0.02, d * 0.16), color: rib, x, y: y + h / 2, z }, { geo: B(w * 0.16, h + 0.02, d + 0.02), color: rib, x, y: y + h / 2, z }, { geo: S(Math.min(w, d) * 0.16, 8), color: rib, x, y: y + h + 0.04, z }); };
// a Christmas tree: three tiers, a trunk, a star, baubles (and bulbs if `glow` is given)
const tree = (parts, glow, x, y, z, h = 2.4) => { const r = h * 0.3; parts.push({ geo: C(0.09, 0.11, h * 0.18, 8), color: DKBROWN, x, y: y + h * 0.09, z });
  for (let k = 0; k < 3; k++) parts.push({ geo: C(0.02, r * (1 - k * 0.24), h * 0.36, 12), color: k % 2 ? 0x237a44 : GREEN, x, y: y + h * (0.32 + k * 0.24), z });
  (glow || parts).push({ geo: new THREE.OctahedronGeometry(0.13), color: 0xffe066, x, y: y + h * 1.02, z });
  for (let k = 0; k < 9; k++) { const a = k * 2.4, t = 0.2 + (k % 3) * 0.24, rr = r * (1 - (t - 0.14) * 1.02) * 0.92; (glow || parts).push({ geo: S(0.06, 8), color: BULBS[k % BULBS.length], x: x + Math.cos(a) * rr, y: y + h * (t + 0.1), z: z + Math.sin(a) * rr }); } };
// a candy cane standing up, hooked toward +x
const cane = (parts, x, y, z, h = 1.1, ry = 0) => { const n = 8; for (let k = 0; k < n; k++) parts.push({ geo: C(0.05, 0.05, h / n + 0.004, 8), color: k % 2 ? RED : WHITE, x, y: y + (k + 0.5) * h / n, z });
  for (let k = 0; k < 5; k++) { const a = Math.PI - k / 4 * Math.PI; parts.push({ geo: S(0.055, 8), color: k % 2 ? WHITE : RED, x: x + (0.14 + Math.cos(a) * 0.14) * Math.cos(ry), y: y + h + Math.sin(a) * 0.14, z: z - (0.14 + Math.cos(a) * 0.14) * Math.sin(ry) }); } };
// one antler rising from (x, y, z), leaning out to side s
const antler = (parts, s, x, y, z, k = 1) => { const col = 0xa8794a;
  const seg = (x0, y0, x1, y1, r) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); parts.push({ geo: C(r * 0.8, r, L, 8), color: col, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, rz: -Math.atan2(dx, dy) }); parts.push({ geo: S(r * 0.82, 8), color: col, x: x1, y: y1, z }); };
  seg(x, y, x + s * 0.28 * k, y + 0.7 * k, 0.07 * k); seg(x + s * 0.28 * k, y + 0.7 * k, x + s * 0.7 * k, y + 1.25 * k, 0.06 * k);
  seg(x + s * 0.16 * k, y + 0.4 * k, x + s * 0.6 * k, y + 0.62 * k, 0.05 * k); seg(x + s * 0.28 * k, y + 0.7 * k, x + s * 0.06 * k, y + 1.15 * k, 0.05 * k); seg(x + s * 0.5 * k, y + 1.0 * k, x + s * 0.92 * k, y + 1.05 * k, 0.045 * k); };
// sleigh bells on a red strap round a boiler of radius r at height yB
const bellStrap = (parts, r, yB, z) => { for (let k = -5; k <= 5; k++) { const a = k / 5 * 1.25; parts.push({ geo: B(0.13, 0.03, 0.16), color: RED, x: Math.sin(a) * (r + 0.02), y: yB + Math.cos(a) * (r + 0.02), z, rz: -a }); if (k % 2 === 0) parts.push({ geo: S(0.085, 10), color: GOLD, x: Math.sin(a) * (r + 0.1), y: yB + Math.cos(a) * (r + 0.1), z }); } };
// snow lying on a roof: a soft white cap from z0 to z1 at height y, half width hw
const snow = (parts, hw, y, z0, z1) => { parts.push({ geo: B(hw * 1.5, 0.09, z1 - z0), color: 0xfbfdff, y: y + 0.03, z: (z0 + z1) / 2 }); for (let z = z0 + 0.3; z < z1; z += 0.7) parts.push({ geo: S(0.2, 8), color: 0xfbfdff, x: Math.sin(z * 3.1) * hw * 0.5, y: y + 0.02, z, }); };

// the inside of a coach: a green garland with bulbs along both sides under the ceiling, bows on it, a wreath on each
// end wall and a little tree with presents at one end. hw: half the inside width; y: garland height; half: half length
const inside = (p, g, hw, y, half, floor) => {
  for (const s of [-1, 1]) { p.push({ geo: C(0.045, 0.045, half * 2, 8), color: GREEN, x: s * hw, y, z: 0, rx: Math.PI / 2 }); for (let z = -half + 0.3, k = 0; z <= half - 0.3; z += 0.42, k++) { g.push({ geo: S(0.045, 8), color: BULBS[(k + (s > 0 ? 2 : 0)) % 5], x: s * (hw - 0.03), y: y - 0.07, z }); if (k % 5 === 2) p.push({ geo: B(0.05, 0.16, 0.22), color: RED, x: s * (hw - 0.02), y: y - 0.02, z }); } }
  for (const e of [-1, 1]) wreath(p, 0, y - 0.25, e * (half - 0.06), 0.22, e > 0 ? Math.PI : 0);
  tree(p, g, hw - 0.42, floor, -half + 0.7, 1.25); present(p, hw - 0.5, floor, -half + 1.25, 0.3, 0.24, 0.3, RED); present(p, hw - 0.85, floor, -half + 0.75, 0.26, 0.2, 0.26, BLUE, WHITE);
};

// ============================================================ 1. THE DASHER EXPRESS: the big one
// A big chestnut steam engine dressed as a reindeer: antlers and ears on the smokebox, a face on its door with a gold
// star lamp for a nose, a red harness of sleigh bells along the boiler; then presents, a tree, coaches and a sleigh.
const DASH = { rB: 1.02, yB: 2.65 };
export function xmasDasher() {
  const e = buildSteamer({
    length: 15.4, bogieSpacing: 9.6, rB: DASH.rB, yB: DASH.yB, zSmoke: 5.5, zCab: -5.2, cabLen: 2.2, fireLen: 2.3, smokeLen: 1.6,
    drivers: { r: 0.8, zs: [-2.5, -0.85, 0.8, 2.45], main: 1, style: 'boxpok' }, lead: { r: 0.38, zs: [4.2, 5.1] }, trail: { r: 0.42, zs: [-3.95, -4.8] }, tyres: true,
    stack: 'capped', stackH: 0.55, domes: [{ z: 2.6, r: 0.36, h: 0.42, brass: true }, { z: 0.4, r: 0.4, h: 0.5, brass: true }],
    pilot: 'cow', headlight: 'none', colors: { boiler: BROWN, cab: DKBROWN, smokebox: TAN, roof: RED, trim: GOLD, band: GOLD, wheels: 'red' }, number: '25', numberColor: '#ffe9a8',
  });
  const p = [], g = [], top = DASH.yB + DASH.rB, zF = 5.7;                     // zF: the front of the smokebox door (zSmoke 5.5 + the dished door)
  for (const s of [-1, 1]) {
    antler(p, s, s * 0.34, top - 0.12, 5.3, 1.15);
    p.push({ geo: S(0.2, 10), color: BROWN, x: s * 0.86, y: top - 0.22, z: 5.3 }, { geo: S(0.12, 8), color: 0xf2c9b0, x: s * 0.88, y: top - 0.22, z: 5.42 });   // ears
    p.push({ geo: S(0.2, 12), color: 0xffffff, x: s * 0.4, y: DASH.yB + 0.36, z: zF - 0.06 }, { geo: S(0.11, 10), color: 0x1b1d21, x: s * 0.4, y: DASH.yB + 0.34, z: zF + 0.07 }, { geo: S(0.04, 6), color: 0xffffff, x: s * 0.43, y: DASH.yB + 0.4, z: zF + 0.15 });   // eyes
    p.push({ geo: S(0.11, 8), color: 0xf2a6a0, x: s * 0.66, y: DASH.yB - 0.1, z: zF - 0.05 });                                                    // rosy cheeks
  }
  g.push({ geo: new THREE.OctahedronGeometry(0.3), color: 0xffe066, y: DASH.yB - 0.12, z: zF + 0.12 });                                           // the gold star lamp
  for (let k = -3; k <= 3; k++) p.push({ geo: S(0.035, 6), color: DKBROWN, x: k * 0.1, y: DASH.yB - 0.55 - (1 - (k / 3) ** 2) * 0.12, z: zF + 0.02 });   // a smile
  for (const z of [4.3, 1.5, -1.3]) bellStrap(p, DASH.rB, DASH.yB, z);
  p.push({ geo: C(0.045, 0.045, 9.6, 8), color: RED, x: -1.06, y: DASH.yB + 0.2, z: 0.4, rx: Math.PI / 2 }, { geo: C(0.045, 0.045, 9.6, 8), color: RED, x: 1.06, y: DASH.yB + 0.2, z: 0.4, rx: Math.PI / 2 });   // the reins
  lights(g, 1.36, 3.5, -6.9, -4.6);
  return deco(e, p, g);
}
export function xmasDasherTender() {
  const t = buildSteamTender({ length: 8.4, bogieSpacing: 5.2, color: BROWN, top: DKBROWN, stripe: [GOLD, 1.9, 1.98], load: 'coal', number: '25', height: 3.0 });
  const p = [], g = []; p.push({ geo: S(0.42, 12), color: WHITE, y: 2.6, z: -4.15 });                         // a white tail
  lights(g, 1.5, 3.06, -3.9, 3.9);
  return deco(t, p, g);
}
export function xmasGiftCar() {
  const f = buildFlatCar({ deck: 0x7a4a2a, length: 10, bogieSpacing: 6.6 }), p = [], g = [];
  const cols = [RED, GREEN, BLUE, WHITE, PINK, 0x7a3fb0, GOLD];
  let k = 0; for (let z = -4.0; z <= 4.0; z += 1.15) for (const x of [-0.68, 0.68]) { const w = 0.9 + (k % 3) * 0.12, h = 0.7 + ((k * 7) % 5) * 0.2; present(p, x, 1.3, z, w, h, 0.95, cols[k % cols.length], cols[(k + 3) % cols.length] === cols[k % cols.length] ? GOLD : (k % 2 ? GOLD : WHITE)); k++; }
  for (let z = -3.4; z <= 3.4; z += 2.3) present(p, 0, 2.25, z, 0.8, 0.6, 0.8, cols[(k++ + 2) % cols.length]);
  lights(g, 1.38, 1.42, -4.6, 4.6, 0.5);
  return deco(f, p, g);
}
export function xmasTreeCar() {
  const f = buildFlatCar({ deck: 0x7a4a2a, length: 10, bogieSpacing: 6.6 }), p = [], g = [];
  tree(p, g, 0, 1.3, 0, 3.6); for (const z of [-3.3, 3.3]) tree(p, g, 0, 1.3, z, 2.2);
  for (const [x, z] of [[-0.8, -1.5], [0.8, 1.5], [-0.75, 1.7], [0.75, -1.7]]) present(p, x, 1.3, z, 0.6, 0.5, 0.6, [RED, BLUE, PINK, WHITE][Math.abs(Math.round(x * 3 + z)) % 4]);
  for (const s of [-1, 1]) for (const z of [-4.5, 4.5]) cane(p, s * 1.2, 1.3, z, 1.2, s > 0 ? Math.PI : 0);
  lights(g, 1.38, 1.42, -4.6, 4.6, 0.5);
  return deco(f, p, g);
}
const sleighCoach = (number) => { const c = buildWoodCoach({ length: 11, bogieSpacing: 7.6, color: RED, roof: DKGREEN, number }), p = [], g = []; inside(p, g, 1.1, 3.05, 4.2, 1.28); lights(g, 1.3, 3.18, -4.9, 4.9); snow(p, 1.2, 3.86, -5.0, 5.0); for (const s of [-1, 1]) wreath(p, s * 1.29, 2.2, 0, 0.34, s * Math.PI / 2); return deco(c, p, g); };
export function xmasSleighCoach() { return sleighCoach('25'); }
export function xmasSleigh() {
  // the last car: a great red sleigh on a flat car, its sack of toys behind the seat
  const f = buildFlatCar({ deck: 0x7a4a2a, length: 10, bogieSpacing: 6.6 }), p = [], g = [], y = 1.3;
  for (const s of [-1, 1]) { p.push({ geo: B(0.1, 0.12, 7.6), color: GOLD, x: s * 0.95, y: y + 0.12, z: 0 }); for (let k = 0; k < 6; k++) { const a = k / 5 * 1.4; p.push({ geo: B(0.1, 0.12, 0.42), color: GOLD, x: s * 0.95, y: y + 0.12 + (1 - Math.cos(a)) * 0.9, z: 3.8 + Math.sin(a) * 0.9, rx: -a }); }
    for (const z of [-2.6, 0, 2.6]) p.push({ geo: B(0.08, 0.5, 0.08), color: GOLD, x: s * 0.95, y: y + 0.42, z });
    p.push({ geo: B(0.12, 1.3, 6.6), color: RED, x: s * 1.02, y: y + 1.3, z: -0.3 }, { geo: B(0.14, 0.12, 6.7), color: GOLD, x: s * 1.02, y: y + 1.98, z: -0.3 }); }
  p.push({ geo: B(2.1, 0.16, 6.6), color: 0x8f1322, y: y + 0.72, z: -0.3 }, { geo: B(2.1, 2.3, 0.14), color: RED, y: y + 1.8, z: -3.6 }, { geo: B(2.2, 0.14, 0.2), color: GOLD, y: y + 2.98, z: -3.6 });
  p.push({ geo: B(2.1, 1.5, 0.14), color: RED, y: y + 1.4, z: 3.0, rx: 0.5 }, { geo: B(1.9, 0.5, 0.9), color: DKGREEN, y: y + 1.1, z: 1.3 }, { geo: B(1.9, 0.9, 0.2), color: DKGREEN, y: y + 1.6, z: 0.85 });   // dash and seat
  p.push({ geo: S(1.0, 14), color: 0x9b6a3c, y: y + 1.7, z: -1.9 }, { geo: C(0.3, 0.55, 0.5, 12), color: 0x9b6a3c, y: y + 2.75, z: -1.9 }, { geo: T(0.3, 0.05, 12), color: GOLD, y: y + 2.56, z: -1.9, rx: Math.PI / 2 });   // the sack
  present(p, -0.35, y + 2.6, -1.6, 0.5, 0.4, 0.5, BLUE); present(p, 0.4, y + 2.55, -2.2, 0.45, 0.45, 0.45, PINK); p.push({ geo: S(0.2, 8), color: 0xb9682f, x: 0.1, y: y + 3.0, z: -1.8 });
  lights(g, 1.1, y + 2.06, -3.5, 2.8, 0.5);
  return deco(f, p, g);
}
export const xmasDasherConsist = () => [xmasDasher(), xmasDasherTender(), xmasGiftCar(), sleighCoach('25'), sleighCoach('24'), xmasTreeCar(), xmasSleigh()];

// ============================================================ 2. THE SANTA CHARGER
// The Siemens Charger in Santa's suit: red, white fur arcs, a black belt with a gold buckle, snowflakes; a hat over
// the cab, a wreath on the nose, lights along the roof; red and white coaches with green roofs.
const flake = (g, x, y, r) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = Math.max(2, r * 0.14); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } };
export function xmasSantaCharger() {
  const e = buildCharger({
    key: 'santa', number: '1225', colors: { BLUE: 0xc8102e, MIDNIGHT: 0x9b0d22, RED: 0xc8102e, WHITE: 0xf6f4ee },
    decor(g, { X, Y, rect }) {
      { const [x, y, w, h] = rect(-7, 5, 1.52, 1.86); g.fillStyle = '#17181b'; g.fillRect(x, y, w, h); }                       // the belt
      { const [x, y, w, h] = rect(0.2, 1.0, 1.42, 1.96); g.fillStyle = '#e2b33c'; g.fillRect(x, y, w, h); const [x2, y2, w2, h2] = rect(0.36, 0.84, 1.56, 1.82); g.fillStyle = '#17181b'; g.fillRect(x2, y2, w2, h2); }
      { const [x, y, w, h] = rect(-7, 5, 1.05, 1.2); g.fillStyle = '#f6f4ee'; g.fillRect(x, y, w, h); }                        // fur along the hem
      for (const [z, yy, r] of [[-5.9, 2.2, 26], [-4.4, 2.05, 18], [-2.2, 2.25, 22], [-0.6, 2.1, 16], [1.9, 2.2, 22], [2.6, 2.75, 14], [-3.3, 3.3, 14], [-6.6, 3.3, 14], [1.8, 3.3, 14]]) flake(g, X(z), Y(yy), r);
    },
  });
  const p = [], g = [];
  p.push({ geo: C(0.02, 0.52, 1.25, 14), color: RED, y: 4.5, z: 3.5, rx: -0.35 }, { geo: T(0.52, 0.13, 16), color: WHITE, y: 3.98, z: 3.72, rx: Math.PI / 2 }, { geo: S(0.2, 10), color: WHITE, y: 5.04, z: 3.08 });   // the hat
  wreath(p, 0, 1.75, 6.98, 0.44);
  lights(g, 1.0, 3.9, -6.7, 2.2);
  return deco(e, p, g);
}
const santaCoach = () => { const c = buildCoachIn({ body: RED, stripe: 0xf6f4ee, roof: DKGREEN }), p = [], g = []; inside(p, g, 1.16, 3.1, c.length / 2 - 1.2, 1.3); lights(g, 1.32, 3.42, -c.length / 2 + 0.5, c.length / 2 - 0.5, 0.6); return deco(c, p, g); };
export const xmasSantaCoach = santaCoach;
export const xmasSantaConsist = () => [xmasSantaCharger(), santaCoach(), santaCoach(), santaCoach(), santaCoach()];

// ============================================================ 3. THE GINGERBREAD LIMITED
// A gingerbread engine and three gingerbread-house coaches: white icing lines, gumdrops along the roofs, candy canes.
export function xmasGingerEngine() {
  const e = buildSteamer({
    length: 11.6, bogieSpacing: 6.8, rB: 0.86, yB: 2.3, zSmoke: 4.1, zCab: -3.6, cabLen: 2.0, fireLen: 1.8,
    drivers: { r: 0.7, zs: [-1.6, -0.1, 1.4], main: 1 }, lead: { r: 0.34, zs: [3.3] }, stack: 'balloon', domes: [{ z: 2.0, r: 0.32, h: 0.4 }, { z: 0.3, r: 0.36, h: 0.46 }],
    headlight: 'box', pilot: 'cow', colors: { boiler: GINGER, cab: 0x9c5f2c, smokebox: 0x7a4a22, roof: ICING, trim: ICING, band: ICING, wheels: 'red' }, number: '12', numberColor: '#fff6ea',
  });
  const p = [], g = [];
  for (const [z, col] of [[2.0, RED], [0.3, 0x34c759]]) p.push({ geo: S(0.2, 10), color: col, y: 2.3 + 0.86 + 0.52, z });            // gumdrops on the domes
  for (const s of [-1, 1]) { cane(p, s * 0.95, 1.3, 5.2, 1.3, s > 0 ? Math.PI : 0); for (let z = -3; z <= 3.6; z += 0.55) p.push({ geo: S(0.07, 8), color: BULBS[Math.round(z * 4 + 20) % 5], x: s * 0.62, y: 2.3 + 0.62, z }); }
  lights(g, 1.3, 3.3, -5.4, -3.2);
  return deco(e, p, g);
}
const gingerCoach = (number) => {
  const c = buildWoodCoach({ length: 11, bogieSpacing: 7.6, color: GINGER, roof: ICING, number }), p = [], g = []; inside(p, g, 1.1, 3.05, 4.2, 1.28);
  for (let z = -4.8, k = 0; z <= 4.8; z += 0.6, k++) p.push({ geo: S(0.15, 10), color: [RED, 0x34c759, 0xffcc00, PINK, 0x7a3fb0][k % 5], y: 3.92, z });       // gumdrops along the ridge
  for (const s of [-1, 1]) for (let z = -4.6; z <= 4.6; z += 0.46) p.push({ geo: S(0.07, 8), color: ICING, x: s * 1.28, y: 3.22, z });                          // icing dots under the eaves
  for (const s of [-1, 1]) for (const z of [-5.2, 5.2]) cane(p, s * 0.9, 1.25, z, 1.2, s > 0 ? Math.PI : 0);
  lights(g, 1.3, 1.36, -4.9, 4.9, 0.6);
  return deco(c, p, g);
};
export function xmasGingerCoach() { return gingerCoach('12'); }
export const xmasGingerConsist = () => [xmasGingerEngine(), buildSteamTender({ length: 5.6, bogieSpacing: 3.2, color: GINGER, top: 0x7a4a22, stripe: [ICING, 1.7, 1.8], load: 'wood', number: '12', height: 2.6 }), gingerCoach('12'), gingerCoach('13'), gingerCoach('14')];

// ============================================================ 4. THE NORTH POLE FREIGHT
// A green and red road diesel with the toy workshop's freight: present box cars, a candy-cane tank car, a gondola of
// toys, a tree car, a red caboose.
export function xmasPoleDiesel() {
  const e = buildRoadDiesel({ cab: 'standard', axles: 4, color: DKGREEN, accent: RED, roof: 0x0f3d22, stripe: true, number: '1224' }), p = [], g = [];
  wreath(p, 0, 2.2, e.length / 2 - 0.02, 0.4);
  lights(g, 1.45, 1.62, -e.length / 2 + 0.6, e.length / 2 - 0.6, 0.55);
  return deco(e, p, g);
}
const presentBox = (col, rib) => { const c = buildBoxcar(col), p = []; for (const s of [-1, 1]) p.push({ geo: B(0.03, 2.5, 0.7), color: rib, x: s * 1.47, y: 2.5, z: 0 }, { geo: B(0.03, 0.5, 11.6), color: rib, x: s * 1.47, y: 2.5, z: 0 });
  p.push({ geo: B(0.7, 0.04, 11.8), color: rib, y: 3.98, z: 0 }, { geo: B(2.9, 0.04, 0.7), color: rib, y: 3.99, z: 0 }, { geo: S(0.36, 10), color: rib, x: -0.3, y: 4.2, z: 0 }, { geo: S(0.36, 10), color: rib, x: 0.3, y: 4.2, z: 0 }, { geo: S(0.2, 8), color: rib, y: 4.12, z: 0 }); return deco(c, p); };
export function xmasPresentBox() { return presentBox(RED, GOLD); }
export function xmasCaneTank() { const c = buildTankCar(WHITE), p = []; for (let z = -4.2; z <= 4.2; z += 1.2) p.push({ geo: T(1.07, 0.09, 22), color: RED, y: 2.45, z, rx: 0, ry: 0, rz: 0.35 }); return deco(c, p); }
export function xmasToyGondola() { const c = buildGondola(0x1f5d8f), p = []; const cols = [RED, 0xffcc00, 0x34c759, PINK, WHITE, 0x7a3fb0]; for (let z = -4.6, k = 0; z <= 4.6; z += 0.75, k++) { const x = (k % 3 - 1) * 0.7; if (k % 4 === 0) p.push({ geo: S(0.36, 10), color: 0xb9682f, x, y: 2.5, z }, { geo: S(0.24, 10), color: 0xb9682f, x, y: 2.95, z }, { geo: S(0.09, 8), color: 0xb9682f, x: x - 0.17, y: 3.14, z }, { geo: S(0.09, 8), color: 0xb9682f, x: x + 0.17, y: 3.14, z }); else if (k % 4 === 1) p.push({ geo: S(0.38, 12), color: cols[k % 6], x, y: 2.5, z }); else present(p, x, 2.15, z, 0.6, 0.55, 0.6, cols[k % 6]); } return deco(c, p); }
export const xmasPoleConsist = () => { const cab = buildCaboose(RED), g = []; lights(g, 1.45, 3.3, -3.6, 3.6, 0.5); deco(cab, [], g); return [xmasPoleDiesel(), presentBox(RED, GOLD), presentBox(0x2f7fd6, WHITE), xmasCaneTank(), xmasToyGondola(), xmasTreeCar(), cab]; };

// ============================================================ 5. THE YULETIDE HUDSON (a New York Central Hudson, dressed for Christmas)
// The classic unstreamlined 4-6-4 in dark green with gold lines, a wreath on the smokebox, lights round the cab.
export function xmasHudson() {
  const e = buildSteamer({
    length: 14.5, bogieSpacing: 9.2, rB: 1.0, yB: 2.6, zSmoke: 5.35, zCab: -5.0, cabLen: 2.1, fireLen: 2.3, smokeLen: 1.6,
    drivers: { r: 0.87, zs: [-1.29, 0.57, 2.43], main: 1, style: 'boxpok' }, lead: { r: 0.36, zs: [3.6, 5.1] }, trail: { r: 0.42, zs: [-4.9, -3.55] }, tyres: true,
    stack: 'capped', stackH: 0.36, domes: [{ z: 2.6, r: 0.38, h: 0.3, flat: 0.55 }, { z: 0.3, r: 0.4, h: 0.36, flat: 0.6, valves: true }], bellZ: 3.4, pilot: 'cow', headlight: 'center',
    colors: { boiler: DKGREEN, cab: DKGREEN, smokebox: 0x23262a, roof: 0x0f3d22, trim: GOLD, band: GOLD }, number: '5344', numberColor: '#ffe9a8',
  });
  const p = [], g = [];
  wreath(p, 0, 2.6, 5.62, 0.6);
  for (const z of [3.8, 1.0]) bellStrap(p, 1.0, 2.6, z);
  lights(g, 1.36, 3.46, -6.6, -4.4); lights(g, 1.06, 2.9, -3.6, 4.8, 0.6);
  return deco(e, p, g);
}
export const xmasHudsonConsist = () => { const t = buildSteamTender({ length: 8.5, bogieSpacing: 5.2, color: DKGREEN, top: 0x0f3d22, stripe: [GOLD, 1.9, 1.98], load: 'coal', number: '5344', height: 3.0 }), g = []; lights(g, 1.5, 3.06, -3.9, 3.9); deco(t, [], g);
  const coach = () => { const c = buildCoachIn({ body: DKGREEN, stripe: GOLD, roof: 0x7a1020 }), p2 = [], g2 = []; inside(p2, g2, 1.16, 3.1, c.length / 2 - 1.2, 1.3); lights(g2, 1.32, 3.42, -c.length / 2 + 0.5, c.length / 2 - 0.5, 0.6); return deco(c, p2, g2); };
  return [xmasHudson(), t, coach(), coach(), coach()]; };

// ============================================================ 6. THE JINGLE SHUNTER (the little one)
// A centre-cab switcher in red with green hoods' trim and candy canes at the corners, shunting two present wagons.
export function xmasShunter() {
  const e = buildCenterCab({ color: RED, accent: WHITE, roof: DKGREEN, number: '25' }), p = [], g = [], h = e.length / 2;
  for (const s of [-1, 1]) for (const z of [-h + 0.5, h - 0.5]) cane(p, s * 1.2, 1.3, z, 1.25, s > 0 ? Math.PI : 0);
  wreath(p, 0, 2.3, h - 0.66, 0.36); wreath(p, 0, 2.3, -h + 0.66, 0.36, Math.PI);
  p.push({ geo: C(0.02, 0.36, 0.8, 12), color: RED, y: 4.25, z: 0, rx: -0.3 }, { geo: T(0.36, 0.09, 14), color: WHITE, y: 3.92, z: 0.1, rx: Math.PI / 2 }, { geo: S(0.14, 8), color: WHITE, y: 4.6, z: -0.26 });   // a little hat on the cab
  lights(g, 1.36, 1.5, -h + 0.4, h - 0.4, 0.45);
  return deco(e, p, g);
}
export const xmasShunterConsist = () => [xmasShunter(), presentBox(0x1f6b3a, GOLD), xmasGiftCar()];
