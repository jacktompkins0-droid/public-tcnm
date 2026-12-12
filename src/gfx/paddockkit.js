// Paddock kit: the working things you see in a real Formula 1 paddock, at real size (metres; front is +z, origin on
// the ground under the middle). Each returns a list of parts for mergeParts (so a whole paddock merges into one mesh),
// or a Group when the thing moves.
//   scooterParts({ color, accent })      a paddock e-scooter (1.17 m long, bars 1.18 m up, 10-inch wheels), no wheels
//   buildScooter({ color, accent })      the same as a Group with two wheels that turn -> { group, wheels, length }
//   bikeParts({ color })                 a team bicycle (1.75 m long, 28-inch wheels), standing on its kickstand
//   tvCameraParts({ color })             a broadcast camera on a fluid head and tripod: lens 1.45 m up, facing +z
//   handCameraParts()                    a photographer's camera with a long lens (held at the eye; lens along +z)
//   tyreParts(compound, { r, w })        an F1 18-inch tyre on its rim, axle along x (r 0.36, 0.38 wide), coloured band
//   tyreMachineParts({ color })          a tyre fitting machine: cabinet, turntable, tower, mounting head (0.95 m deep)
//   tyreRackParts(compounds, { bays })   a steel rack of tyres, three shelves, one compound per bay
//   flightCaseParts(w, h, d, color)      a freight flight case: panels, aluminium edges, corners, two handles, a stencil
//   coffeeCartParts({ color, accent })   a barista cart: counter, espresso machine, cups, menu board, canopy on posts
// Geometry is cached by its options, so any number of them costs little.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const TOR = (r, t, rs = 12, ts = 32) => new THREE.TorusGeometry(r, t, rs, ts);
const DK = 0x1d1f23, STEEL = 0x8a9099, ALU = 0xc4c8cd, RUB = 0x17181b;
const _geo = new Map();
export const cachedParts = (key, make) => { if (!_geo.has(key)) _geo.set(key, mergeParts(make())); return _geo.get(key); };

// the tyre compounds' colours (Pirelli's: red soft, yellow medium, white hard, green intermediate, blue wet)
export const COMPOUND = { S: 0xe8322b, M: 0xf2c12e, H: 0xf4f4f4, I: 0x2bb24c, W: 0x1f6fd8 };

// ---------------------------------------------------------------- the paddock e-scooter
// deck 0.62 x 0.17 m at 0.16 m, the stem raked back a little, T-bar 0.5 m wide at 1.18 m, a lamp on the stem, a mudguard
// over each wheel. Wheels are left out (buildScooter adds them so they turn; scooterParts(… , { wheels: true }) bakes them).
export function scooterParts({ color = 0x1d1f23, accent = 0xe10600, wheels = false } = {}) {
  const p = [];
  const R = 0.127;
  p.push({ geo: B(0.17, 0.06, 0.66), color, y: 0.16, z: -0.02 });                 // deck (battery inside)
  p.push({ geo: B(0.15, 0.012, 0.6), color: 0x2b2d31, y: 0.196, z: -0.02 });       // grip tape
  p.push({ geo: B(0.172, 0.02, 0.64), color: accent, y: 0.13, z: -0.02 });          // a stripe along the deck's side
  p.push({ geo: B(0.05, 0.05, 0.26), color, y: 0.17, z: -0.43, rx: -0.25 });        // rear fork / fender stay
  p.push({ geo: B(0.13, 0.015, 0.3), color: DK, y: 0.27, z: -0.5, rx: 0.12 });      // rear mudguard
  p.push({ geo: B(0.05, 0.05, 0.22), color, y: 0.18, z: 0.36, rx: 0.5 });           // the neck up from the deck
  // the stem, raked back 12 degrees, from the front wheel to the bars
  const rake = 0.21, L = 1.06;
  p.push({ geo: CY(0.024, 0.026, L, 16), color: STEEL, y: 0.13 + L / 2, z: 0.47 - Math.sin(rake) * L / 2, rx: -rake });
  p.push({ geo: CY(0.034, 0.034, 0.3, 16), color, y: 0.32, z: 0.46, rx: -rake });  // the fork's lower leg
  p.push({ geo: B(0.13, 0.015, 0.26), color: DK, y: 0.27, z: 0.49, rx: -0.15 });    // front mudguard
  const top = 0.13 + L, zt = 0.47 - Math.sin(rake) * L;
  p.push({ geo: CY(0.016, 0.016, 0.5, 14), color: DK, y: top, z: zt, rz: Math.PI / 2 });   // the T-bar
  for (const s of [-1, 1]) p.push({ geo: CY(0.019, 0.019, 0.11, 14), color: RUB, x: s * 0.2, y: top, z: zt, rz: Math.PI / 2 });   // grips
  p.push({ geo: B(0.08, 0.035, 0.05), color: 0x2b2d31, y: top + 0.02, z: zt + 0.01 });     // the little display
  p.push({ geo: B(0.07, 0.03, 0.002), color: 0x7fd6ff, y: top + 0.04, z: zt + 0.036 });
  p.push({ geo: CY(0.03, 0.03, 0.03, 14), color: 0xfff6d8, y: top - 0.22, z: zt + 0.07, rx: Math.PI / 2 });   // headlamp
  p.push({ geo: B(0.05, 0.02, 0.01), color: 0xd0021b, y: 0.27, z: -0.66 });          // tail lamp
  if (wheels) for (const z of [-0.47, 0.47]) p.push(...wheelParts(R, 0.06, z));
  return p;
}
function wheelParts(R, w, z, hub = ALU) {
  return [{ geo: CY(R, R, w, 22), color: RUB, y: R, z, rz: Math.PI / 2 }, { geo: CY(R * 0.62, R * 0.62, w + 0.01, 18), color: hub, y: R, z, rz: Math.PI / 2 }];
}
export function buildScooter(o = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(cachedParts('scooter|' + (o.color ?? 0) + '|' + (o.accent ?? 0), () => scooterParts(o)), PART_MAT);
  body.castShadow = true; group.add(body);
  const wg = cachedParts('scooterwheel', () => wheelParts(0.127, 0.06, 0).map((q) => ({ ...q, y: 0 })));
  const wheels = [-0.47, 0.47].map((z) => { const m = new THREE.Mesh(wg, PART_MAT); m.position.set(0, 0.127, z); m.userData.r = 0.127; group.add(m); return m; });
  return { group, wheels, length: 1.17, barY: 1.19, barZ: 0.47 - Math.sin(0.21) * 1.06, deckY: 0.2 };
}

// ---------------------------------------------------------------- a team bicycle on its kickstand
export function bikeParts({ color = 0xf4f4f4, accent = 0x1d1f23 } = {}) {
  const p = [], R = 0.34, wb = 1.04, lean = 0.08;
  for (const z of [-wb / 2, wb / 2]) {
    p.push({ geo: TOR(R, 0.018, 10, 36), color: RUB, y: R, z, ry: Math.PI / 2 });
    p.push({ geo: TOR(R - 0.03, 0.008, 6, 36), color: ALU, y: R, z, ry: Math.PI / 2 });
    p.push({ geo: CY(0.035, 0.035, 0.1, 12), color: ALU, y: R, z, rz: Math.PI / 2 });
    for (let k = 0; k < 8; k++) p.push({ geo: B(0.004, R * 2 - 0.06, 0.004), color: ALU, y: R, z, rx: k * Math.PI / 8 });   // spokes
  }
  const bb = [0, 0.3, -0.02], seat = [0, 0.95, -0.2], head = [0, 0.9, 0.38];
  const tube = (a, b, r, c) => { const dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dy, dz); p.push({ geo: CY(r, r, L, 10), color: c, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, rx: Math.atan2(dz, dy) }); };
  tube(bb, seat, 0.017, color); tube(bb, head, 0.02, color); tube(seat, head, 0.016, color);
  tube(bb, [0, R, -wb / 2], 0.012, color); tube(seat, [0, R, -wb / 2], 0.011, color);
  tube(head, [0, R, wb / 2], 0.014, accent);                                   // the fork
  p.push({ geo: B(0.13, 0.05, 0.26), color: DK, y: 1.0, z: -0.22 });         // saddle
  p.push({ geo: CY(0.012, 0.012, 0.56, 10), color: DK, y: 1.04, z: 0.34, rz: Math.PI / 2 });   // bars
  p.push({ geo: B(0.04, 0.3, 0.03), color: DK, y: 0.15, x: -0.12, z: -0.1, rz: -0.35 });   // kickstand
  p.push({ geo: CY(0.08, 0.08, 0.02, 14), color: accent, y: 0.3, x: 0.06, z: -0.02, rz: Math.PI / 2 });   // chainring
  return p.map((q) => ({ ...q, rz: (q.rz || 0) + lean, x: (q.x || 0) + (q.y || 0) * Math.sin(lean) }));
}

// ---------------------------------------------------------------- a broadcast camera on its tripod
// tripod legs splayed to a 1.1 m circle, a spreader, the fluid head at 1.25 m, the camera body (0.45 m), the long zoom lens
// in front with its hood, a viewfinder on the left, the pan bar out the back. Lens axis is +z, 1.45 m up.
export function tvCameraParts({ color = 0x2b2d31, tag = 0xe10600 } = {}) {
  const p = [], H = 1.25;
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + Math.PI / 6, r = 0.52, L = Math.hypot(r, H);
    p.push({ geo: CY(0.018, 0.022, L, 10), color: DK, x: Math.sin(a) * r / 2, y: H / 2, z: Math.cos(a) * r / 2, rx: Math.cos(a) * Math.atan2(r, H) * -1, rz: Math.sin(a) * Math.atan2(r, H) });
    p.push({ geo: B(0.012, 0.012, r * 0.9), color: STEEL, x: Math.sin(a) * r * 0.25, y: 0.3, z: Math.cos(a) * r * 0.25, ry: a });   // the spreader
  }
  p.push({ geo: CY(0.08, 0.1, 0.12, 18), color: DK, y: H + 0.04 });          // the bowl and fluid head
  p.push({ geo: B(0.2, 0.08, 0.28), color: 0x3a3d42, y: H + 0.12 });
  p.push({ geo: B(0.2, 0.26, 0.46), color, y: H + 0.29, z: -0.04 });         // the camera body
  p.push({ geo: B(0.205, 0.04, 0.2), color: tag, y: H + 0.3, z: -0.1 });     // the broadcaster's stripe
  p.push({ geo: CY(0.075, 0.075, 0.42, 20), color: 0xe8e8e8, y: H + 0.24, z: 0.38, rx: Math.PI / 2 });   // the big white zoom lens
  p.push({ geo: CY(0.1, 0.085, 0.12, 20), color: DK, y: H + 0.24, z: 0.64, rx: Math.PI / 2 });          // its hood
  p.push({ geo: CY(0.07, 0.07, 0.005, 20), color: 0x1a3550, y: H + 0.24, z: 0.701, rx: Math.PI / 2 });  // the glass
  p.push({ geo: B(0.16, 0.12, 0.14), color: DK, x: -0.17, y: H + 0.4, z: 0.08 });   // viewfinder
  p.push({ geo: B(0.012, 0.09, 0.11), color: 0x203040, x: -0.254, y: H + 0.4, z: 0.08 });
  for (const s of [-1, 1]) p.push({ geo: CY(0.012, 0.012, 0.6, 8), color: DK, x: s * 0.13, y: H + 0.05, z: -0.42, rx: 1.25 });   // pan bars
  p.push({ geo: B(0.06, 0.05, 0.04), color: 0xff2a2a, y: H + 0.44, z: 0.12 });     // the red tally light
  return p;
}

// a photographer's camera with a long lens, as held up to the eye (origin at the camera's back, lens along +z)
export function handCameraParts() {
  return [{ geo: B(0.15, 0.11, 0.08), color: DK, z: 0.04 }, { geo: CY(0.04, 0.04, 0.22, 16), color: 0xe9e6dd, y: -0.005, z: 0.19, rx: Math.PI / 2 },
    { geo: CY(0.05, 0.045, 0.06, 16), color: DK, y: -0.005, z: 0.32, rx: Math.PI / 2 }, { geo: B(0.07, 0.05, 0.05), color: DK, y: 0.07, z: 0.03 }];
}

// ---------------------------------------------------------------- an F1 tyre on its rim (axle along x)
// 18-inch: 0.72 m across, 0.375 m wide at the front (0.405 at the back). The coloured band is the compound on the sidewall.
export function tyreParts(compound = 'M', { r = 0.36, w = 0.38, rim = true, x = 0, y = null, z = 0 } = {}) {
  const yy = y ?? r, col = COMPOUND[compound] ?? compound;
  const p = [{ geo: CY(r, r, w, 28), color: RUB, x, y: yy, z, rz: Math.PI / 2 }];
  for (const s of [-1, 1]) {
    p.push({ geo: TOR(r * 0.78, 0.011, 6, 32), color: col, x: x + s * (w / 2 + 0.002), y: yy, z, ry: Math.PI / 2 });
    p.push({ geo: CY(r * 0.64, r * 0.64, 0.006, 24), color: rim ? 0x2b2d31 : RUB, x: x + s * (w / 2 + 0.001), y: yy, z, rz: Math.PI / 2 });
  }
  if (rim) p.push({ geo: CY(0.08, 0.08, w + 0.04, 14), color: ALU, x, y: yy, z, rz: Math.PI / 2 });
  return p;
}

// ---------------------------------------------------------------- a tyre fitting machine
// a cabinet (1.0 x 0.95 x 0.75 m), a turntable on top that grips the rim, a tower at the back with an arm and the
// mounting head, a foot pedal bar, the bead pressing arm at the side. Origin: floor, under the turntable's middle.
export function tyreMachineParts({ color = 0xd0021b } = {}) {
  const p = [];
  p.push({ geo: B(1.0, 0.75, 0.95), color, y: 0.375, z: -0.08 });
  p.push({ geo: B(1.02, 0.06, 0.97), color: DK, y: 0.03, z: -0.08 });
  p.push({ geo: B(0.7, 0.06, 0.06), color: DK, y: 0.06, z: 0.42 });          // foot pedals
  p.push({ geo: CY(0.34, 0.34, 0.05, 28), color: STEEL, y: 0.78 });         // the turntable
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; p.push({ geo: B(0.06, 0.06, 0.16), color: DK, x: Math.sin(a) * 0.27, y: 0.83, z: Math.cos(a) * 0.27, ry: a }); }   // clamps
  p.push({ geo: B(0.16, 1.2, 0.16), color, y: 1.35, z: -0.48 });            // the tower
  p.push({ geo: B(0.12, 0.12, 0.6), color: STEEL, y: 1.86, z: -0.2 });      // the arm out over the table
  p.push({ geo: B(0.07, 0.55, 0.07), color: STEEL, y: 1.55, z: 0.05 });     // the column down
  p.push({ geo: B(0.12, 0.1, 0.1), color: DK, y: 1.25, z: 0.08 });          // the mounting head
  p.push({ geo: B(0.1, 0.55, 0.1), color, x: 0.6, y: 0.5, z: -0.2, rz: -0.2 });    // the bead breaker arm
  p.push({ geo: B(0.04, 0.2, 0.2), color: DK, x: 0.66, y: 0.28, z: 0.05 });
  p.push({ geo: CY(0.05, 0.05, 0.12, 14), color: 0x9aa0a8, x: -0.42, y: 1.1, z: -0.42 });   // the air gauge
  p.push({ geo: CY(0.04, 0.04, 0.005, 14), color: 0xf4f4f4, x: -0.42, y: 1.1, z: -0.355, rx: Math.PI / 2 });
  return p;
}

// a steel rack of tyres: `bays` bays 0.8 m wide, three shelves (0.1, 0.95, 1.8 m), four tyres per bay lying on their
// tread, one compound per bay from `compounds` (cycled). Origin: floor at the middle, front +z.
export function tyreRackParts(compounds = ['S', 'M', 'H'], { bays = 4, full = 1 } = {}) {
  const p = [], W = bays * 0.8, D = 0.8;
  for (let k = 0; k <= bays; k++) for (const s of [-1, 1]) p.push({ geo: B(0.05, 2.5, 0.05), color: 0x2f5fa8, x: -W / 2 + k * 0.8, y: 1.25, z: s * D / 2 });
  for (const y of [0.1, 0.95, 1.8]) { for (const s of [-1, 1]) p.push({ geo: B(W, 0.06, 0.05), color: 0xf07a1a, y, z: s * D / 2 }); p.push({ geo: B(W, 0.02, D), color: 0x6b7079, y: y + 0.03 }); }
  for (let b = 0; b < bays; b++) for (const [k, y] of [0.1, 0.95, 1.8].entries()) {
    if (((b * 7 + k * 3) % 10) / 10 >= full) continue;
    const c = COMPOUND[compounds[(b + k) % compounds.length]], x = -W / 2 + 0.4 + b * 0.8;
    for (let j = 0; j < 2; j++) {                                              // two tyres lying flat, one on the other
      const yy = y + 0.06 + 0.19 + j * 0.38;
      p.push({ geo: CY(0.34, 0.34, 0.37, 24), color: RUB, x, y: yy });
      p.push({ geo: TOR(0.27, 0.011, 6, 28), color: c, x, y: yy + 0.186, rx: Math.PI / 2 });
      p.push({ geo: CY(0.22, 0.22, 0.375, 18), color: 0x2b2d31, x, y: yy });
    }
  }
  return p;
}

// ---------------------------------------------------------------- a freight flight case
// plywood panels in the team colour, aluminium edge strips and ball corners, two recessed handles each end, castors when
// it is a wheeled one. Origin: floor at the middle.
export function flightCaseParts(w = 1.2, h = 0.8, d = 0.8, color = 0x1d1f23, { castors = false, stencil = 0xf4f4f4 } = {}) {
  const p = [], y0 = castors ? 0.12 : 0, e = 0.025;
  p.push({ geo: B(w, h, d), color, y: y0 + h / 2 });
  for (const sy of [0, h]) for (const sz of [-1, 1]) p.push({ geo: B(w + 0.01, e, e), color: ALU, y: y0 + sy, z: sz * d / 2 });
  for (const sy of [0, h]) for (const sx of [-1, 1]) p.push({ geo: B(e, e, d + 0.01), color: ALU, x: sx * w / 2, y: y0 + sy });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push({ geo: B(e, h, e), color: ALU, x: sx * w / 2, y: y0 + h / 2, z: sz * d / 2 });
  for (const sx of [-1, 1]) for (const sy of [0, h]) for (const sz of [-1, 1]) p.push({ geo: new THREE.SphereGeometry(0.03, 8, 6), color: ALU, x: sx * w / 2, y: y0 + sy, z: sz * d / 2 });
  p.push({ geo: B(w + 0.01, 0.02, 0.01), color: ALU, y: y0 + h * 0.72, z: d / 2 + 0.005 });   // the lid line
  for (const sx of [-1, 1]) p.push({ geo: B(0.012, 0.06, 0.18), color: ALU, x: sx * (w / 2 + 0.008), y: y0 + h * 0.6 });   // handles
  p.push({ geo: B(w * 0.5, 0.1, 0.004), color: stencil, y: y0 + h * 0.4, z: d / 2 + 0.006 });   // the stencilled label
  if (castors) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { p.push({ geo: B(0.06, 0.06, 0.06), color: DK, x: sx * (w / 2 - 0.08), y: 0.09, z: sz * (d / 2 - 0.08) }); p.push({ geo: CY(0.05, 0.05, 0.03, 12), color: RUB, x: sx * (w / 2 - 0.08), y: 0.05, z: sz * (d / 2 - 0.08), rz: Math.PI / 2 }); }
  return p;
}

// ---------------------------------------------------------------- a barista cart
// 2.0 m counter, 1.0 deep, 1.05 high, the espresso machine, a grinder, stacks of cups, a menu board and a flat canopy on
// four posts (2.4 m). Origin: floor at the middle; the customers' side is +z.
export function coffeeCartParts({ color = 0x1d1f23, accent = 0xf2c12e, canopy = 0xf4f4f4 } = {}) {
  const p = [];
  p.push({ geo: B(2.0, 1.0, 1.0), color, y: 0.5 });
  p.push({ geo: B(2.04, 0.05, 1.04), color: 0xd8d2c4, y: 1.03 });            // the counter top
  p.push({ geo: B(2.01, 0.12, 1.01), color: accent, y: 0.82 });              // a band round it
  p.push({ geo: B(0.6, 0.42, 0.45), color: 0xb9bec5, x: -0.4, y: 1.27, z: -0.15 });   // espresso machine
  p.push({ geo: B(0.62, 0.05, 0.47), color: accent, x: -0.4, y: 1.5, z: -0.15 });
  for (const s of [-1, 1]) p.push({ geo: CY(0.025, 0.025, 0.1, 10), color: DK, x: -0.4 + s * 0.14, y: 1.12, z: 0.1 });   // the group heads
  p.push({ geo: CY(0.08, 0.06, 0.3, 14), color: DK, x: 0.2, y: 1.2, z: -0.2 });       // grinder
  p.push({ geo: CY(0.09, 0.07, 0.14, 14), color: 0x5a3a22, x: 0.2, y: 1.41, z: -0.2 });
  for (let k = 0; k < 4; k++) p.push({ geo: CY(0.045, 0.035, 0.36, 12), color: 0xf4f4f4, x: 0.55 + (k % 2) * 0.12, y: 1.24, z: 0.1 - Math.floor(k / 2) * 0.12 });   // cup stacks
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push({ geo: CY(0.03, 0.03, 2.4, 10), color: STEEL, x: sx * 1.0, y: 1.2, z: sz * 0.55 });
  p.push({ geo: B(2.4, 0.08, 1.5), color: canopy, y: 2.42 });
  p.push({ geo: B(2.42, 0.22, 0.04), color: accent, y: 2.3, z: 0.75 });
  p.push({ geo: B(0.7, 0.5, 0.04), color: 0x23262b, x: 0.65, y: 1.62, z: -0.45 });    // the menu board behind
  for (const s of [-1, 1]) p.push({ geo: CY(0.11, 0.11, 0.03, 16), color: RUB, x: s * 0.75, y: 0.11, z: 0.52, rx: Math.PI / 2 });   // wheels
  return p;
}
