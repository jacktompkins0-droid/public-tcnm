// gfx/trainkit.js — shared detail parts that make the rolling stock read as
// real railway equipment instead of boxes on discs:
//   • addRealBogie(): a proper truck — profiled steel wheelsets (tread, flange,
//     brake discs, turning with the train), side frames, axle boxes, coil
//     springs, bolster, dampers and brake cylinders
//   • part helpers for couplers + hoses, underbody equipment, stainless
//     fluting, roof fans, grab irons, louvres and panel seams
// Everything returns/extends the same {geo, color, x, y, z, rx, ry, rz} part
// lists the builders already use, so it merges into one mesh per car.
import * as THREE from 'three';
import { mergeParts } from '../util.js';
import { TRAIN_MAT } from './materials.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);

const IRON = 0x202226;      // truck frames, underframe gear (reads as dark steel)
const IRON2 = 0x2c2f33;
const STEELC = 0x8a9098;    // bright bare steel
const RUBBER = 0x141416;

// --- wheelsets -------------------------------------------------------------------
const WHEEL_STEEL = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.36 });
const wheelsets = new Map();

// one axle with both wheels, lathed around the axle (which runs along X)
function wheelsetGeo(r, plain = false) {
  const key = Math.round(r * 100) + (plain ? 1000 : 0);
  if (wheelsets.has(key)) return wheelsets.get(key);
  // half profile, [radius, x] from the axle centre outward; mirrored below
  // (plain: no brake discs on the axle, for trucks braked by shoes on the wheel treads)
  const half = [
    ...(plain ? [[0.085, 0.0]] : [[0.085, 0.0], [0.085, 0.10], [r * 0.72, 0.10], [r * 0.72, 0.135], [0.1, 0.135]]),   // brake disc
    [0.1, 0.285], [r * 0.5, 0.30], [r * 0.96, 0.30],                                  // wheel back
    [r * 1.17, 0.305], [r * 1.17, 0.345], [r * 1.02, 0.375],                          // flange
    [r, 0.57], [r * 0.95, 0.585],                                                     // tread (slightly coned)
    [r * 0.86, 0.585], [r * 0.8, 0.555], [r * 0.5, 0.555], [r * 0.42, 0.60],          // dished wheel face
    [0.13, 0.60], [0.13, 0.69], [0, 0.69],                                            // hub + journal
  ];
  const pts = [];
  for (let i = half.length - 1; i >= 0; i--) pts.push(new THREE.Vector2(half[i][0], -half[i][1]));
  for (let i = 1; i < half.length; i++) pts.push(new THREE.Vector2(half[i][0], half[i][1]));
  const g = new THREE.LatheGeometry(pts, plain ? 20 : 30);
  g.rotateZ(Math.PI / 2);
  // colour: polished tread & flange, darker web, rusty-dark axle
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const rad = Math.hypot(p.getY(i), p.getZ(i));
    const ax = Math.abs(p.getX(i));
    let v = 0.035;                                              // web / axle
    if (rad > r * 0.93 && ax > 0.29) v = 0.55;                  // running surface
    else if (ax < 0.14 && rad > 0.12) v = 0.3;                  // brake disc
    // a few darker "spokes" painted on the wheel face so the spin is visible
    const a = Math.atan2(p.getZ(i), p.getY(i));
    if (ax > 0.5 && rad > r * 0.45 && rad < r * 0.85 && Math.cos(a * 5) > 0.55) v = 0.012;
    col[i * 3] = v; col[i * 3 + 1] = v * 0.98; col[i * 3 + 2] = v * 0.95;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  wheelsets.set(key, g);
  return g;
}

// A truck at local z: two axles, or three with opts.axles = 3 (big road diesels).
// `wheels` gets {mesh, r} entries the Train spins.
//   opts.style 'freight'   a three-piece freight truck: cast side frames with the spring nest showing in the
//                          middle window, the bolster end, roller-bearing caps, brake beams and shoes
//              'heritage'  the equalised passenger truck of the steam age: pedestal frame, journal boxes with
//                          lids, drop equaliser bars carrying coil springs, a leaf-sprung swing bolster,
//                          clasp brake shoes on every wheel (opts.leaf: leaf springs over the boxes, European)
//              (none)      the modern disc-braked, air-sprung truck
export function addRealBogie(group, wheels, z, wheelR = 0.4, opts = {}) {
  if (opts.style === 'freight' || opts.style === 'heritage') return addClassicBogie(group, wheels, z, wheelR, opts);
  const heavy = !!opts.heavy;                 // locomotive truck: motors + sand pipes
  const half = opts.wheelbase ? opts.wheelbase / 2 : 0.75;
  const axleZ = opts.axles === 3 ? [-half, 0, half] : [-half, half];
  const y0 = wheelR;
  const parts = [];
  for (const s of [-1, 1]) {
    // side frame: a deep centre section with raised ends over the axle boxes
    parts.push({ geo: B(0.13, 0.26, half * 2 + 0.7), color: IRON, x: s * 0.76, y: y0 + 0.2, z });
    parts.push({ geo: B(0.15, 0.2, 0.9), color: IRON2, x: s * 0.77, y: y0 + 0.02, z });
    for (const dz of axleZ) {
      parts.push({ geo: B(0.2, 0.3, 0.34), color: IRON2, x: s * 0.78, y: y0, z: z + dz });                       // axle box
      parts.push({ geo: C(0.105, 0.07, 12), color: STEELC, x: s * 0.895, y: y0, z: z + dz, rz: Math.PI / 2 });   // bearing cap
      parts.push({ geo: C(0.065, 0.2, 8), color: RUBBER, x: s * 0.78, y: y0 + 0.25, z: z + dz - 0.11 });         // primary coil springs
      parts.push({ geo: C(0.065, 0.2, 8), color: RUBBER, x: s * 0.78, y: y0 + 0.25, z: z + dz + 0.11 });
      parts.push({ geo: C(0.07, 0.34, 8), color: IRON2, x: s * 0.6, y: y0 + 0.02, z: z + dz * 1.42, rx: Math.PI / 2 }); // brake cylinder
    }
    // secondary suspension (air spring) + vertical damper + lateral bump stop
    parts.push({ geo: C(0.2, 0.22, 14), color: RUBBER, x: s * 0.72, y: y0 + 0.46, z });
    parts.push({ geo: C(0.035, 0.5, 6), color: STEELC, x: s * 0.86, y: y0 + 0.28, z: z + 0.42, rx: 0.5 });
    parts.push({ geo: C(0.045, 0.32, 6), color: 0xb89a2a, x: s * 0.86, y: y0 + 0.2, z: z + 0.5, rx: 0.5 });
  }
  parts.push({ geo: B(1.7, 0.2, 0.46), color: IRON, y: y0 + 0.4, z });                   // bolster
  parts.push({ geo: B(1.4, 0.14, 0.12), color: IRON2, y: y0 + 0.12, z: z - 0.36 });      // transoms
  parts.push({ geo: B(1.4, 0.14, 0.12), color: IRON2, y: y0 + 0.12, z: z + 0.36 });
  if (heavy) {
    for (const dz of [-half, half]) {
      parts.push({ geo: B(0.74, 0.5, 0.62), color: IRON, y: y0 + 0.02, z: z + dz * 0.42 });                        // traction motor
      for (const s of [-1, 1]) {
        parts.push({ geo: C(0.03, 0.5, 6), color: STEELC, x: s * 0.62, y: y0 - 0.02, z: z + dz * 1.5, rx: dz > 0 ? -0.5 : 0.5 }); // sand pipe
      }
    }
    // the working parts you can see on a locomotive truck from track side
    for (const s of [-1, 1]) {
      for (const dz of axleZ) {
        for (const k of [-0.23, 0.23]) parts.push({ geo: B(0.17, 0.36, 0.07), color: IRON, x: s * 0.78, y: y0 + 0.03, z: z + dz + k });          // pedestal legs round the axle box
        for (const k of [-1, 1]) {
          parts.push({ geo: B(0.1, 0.26, 0.07), color: 0x3a2f2a, x: s * 0.715, y: y0 + 0.02, z: z + dz + k * (wheelR + 0.05) });                  // brake shoe on the tread
          parts.push({ geo: B(0.05, 0.3, 0.05), color: IRON2, x: s * 0.715, y: y0 + 0.26, z: z + dz + k * (wheelR + 0.07) });                     // its hanger
        }
        for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; parts.push({ geo: B(0.035, 0.035, 0.035), color: 0x34383e, x: s * 0.93, y: y0 + Math.sin(a) * 0.06, z: z + dz + Math.cos(a) * 0.06 }); }   // cap bolts
      }
      for (const e of [-1, 1]) {
        parts.push({ geo: C(0.05, 0.56, 8), color: 0xb89a2a, x: s * 0.89, y: y0 + 0.3, z: z + e * half * 0.5, rx: e * 0.38 });                    // damper
        parts.push({ geo: C(0.1, 0.32, 10), color: IRON2, x: s * 0.9, y: y0 + 0.4, z: z + e * (half + 0.14), rx: Math.PI / 2 });                  // brake cylinder on the end of the frame
        parts.push({ geo: C(0.03, 0.2, 6), color: STEELC, x: s * 0.9, y: y0 + 0.4, z: z + e * (half - 0.1), rx: Math.PI / 2 });                   // its piston rod
        parts.push({ geo: B(0.05, 0.4, 0.05), color: STEELC, x: s * 0.9, y: y0 + 0.22, z: z + e * (half + 0.32), rx: e * 0.2 });                  // the brake lever
        parts.push({ geo: B(0.06, 0.12, 0.2), color: IRON2, x: s * 0.84, y: y0 + 0.42, z: z + e * (half + 0.34) });                               // frame end lug
      }
      parts.push({ geo: B(0.05, 0.06, half * 2 + 0.5), color: 0x34383e, x: s * 0.86, y: y0 + 0.36, z });                                          // a rib along the top of the frame
    }
    parts.push({ geo: C(0.035, 0.46, 6), color: RUBBER, x: 0.99, y: y0 + 0.16, z: z + (axleZ[0] || 0), rx: 0.3, rz: 0.5 });                       // speed-sensor cable on one axle end
  }
  const frame = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  frame.castShadow = true;
  group.add(frame);
  for (const dz of axleZ) {
    const ws = new THREE.Mesh(wheelsetGeo(wheelR), WHEEL_STEEL);
    ws.position.set(0, wheelR, z + dz);
    ws.castShadow = true;
    group.add(ws);
    wheels.push({ mesh: ws, r: wheelR });
  }
}

const RUST = 0x3a2f2a, SPRING = 0x33312f;
const classicFrames = new Map();
function addClassicBogie(group, wheels, z, wheelR, opts) {
  const freight = opts.style === 'freight';
  const half = opts.wheelbase ? opts.wheelbase / 2 : (freight ? 0.84 : 1.05);
  const axleZ = opts.axles === 3 ? [-half, 0, half] : [-half, half];
  const y0 = wheelR, X = 0.8;
  const key = [opts.style, half, axleZ.length, wheelR, !!opts.leaf].join('|');
  let geo = classicFrames.get(key);
  if (!geo) {
    const parts = [];
    const bar = (x, ya, za, yb, zb, w, h, color) => {          // a bar between two points in the y-z plane
      const len = Math.hypot(yb - ya, zb - za);
      parts.push({ geo: B(w, h, len), color, x, y: (ya + yb) / 2, z: (za + zb) / 2, rx: -Math.atan2(yb - ya, zb - za) });
    };
    for (const s of [-1, 1]) {
      const x = s * X;
      if (freight) {
        // cast side frame: top chord, two diagonals down to the spring seat, the window columns
        parts.push({ geo: B(0.13, 0.13, half * 2 + 0.36), color: IRON, x, y: y0 + 0.25 });
        for (const e of [-1, 1]) {
          bar(x, y0 + 0.14, e * (half - 0.16), y0 - 0.17, e * 0.36, 0.13, 0.11, IRON);
          parts.push({ geo: B(0.13, 0.42, 0.09), color: IRON, x, y: y0 + 0.03, z: e * 0.33 });
          parts.push({ geo: B(0.17, 0.2, 0.27), color: IRON2, x: s * (X + 0.01), y: y0 + 0.06, z: e * half });                    // bearing adapter under the frame end
          parts.push({ geo: C(0.115, 0.1, 14), color: 0x565b62, x: s * (X + 0.1), y: y0, z: e * half, rz: Math.PI / 2 });          // roller bearing end cap
          for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; parts.push({ geo: B(0.03, 0.035, 0.035), color: STEELC, x: s * (X + 0.155), y: y0 + Math.sin(a) * 0.06, z: e * half + Math.cos(a) * 0.06 }); }
          parts.push({ geo: B(0.09, 0.24, 0.07), color: RUST, x: s * 0.715, y: y0 - 0.02, z: e * (half - wheelR - 0.05) });        // brake shoe on the inside of each wheel
        }
        parts.push({ geo: B(0.15, 0.08, 0.76), color: IRON, x, y: y0 - 0.2 });                                                     // spring seat
        for (const dz of [-0.18, 0, 0.18]) for (const dx of [-0.045, 0.045]) parts.push({ geo: C(0.05, 0.24, 8), color: SPRING, x: x + dx * 1.2, y: y0 - 0.04, z: dz });   // the spring nest
        parts.push({ geo: B(0.24, 0.17, 0.44), color: IRON2, x: s * (X + 0.02), y: y0 + 0.15 });                                   // bolster end over the springs
        parts.push({ geo: B(0.04, 0.1, 0.3), color: 0x4a4d52, x: s * (X + 0.14), y: y0 + 0.15 });                                  // friction wedge / wear plate
      } else {
        // pedestal frame: a top rail with jaws either side of each journal box and a tie bar under them
        parts.push({ geo: B(0.1, 0.15, half * 2 + 0.86), color: IRON, x, y: y0 + 0.33 });
        for (const dz of axleZ) {
          for (const k of [-0.2, 0.2]) parts.push({ geo: B(0.1, 0.5, 0.06), color: IRON, x, y: y0 + 0.04, z: dz + k });
          parts.push({ geo: B(0.06, 0.05, 0.5), color: IRON2, x, y: y0 - 0.22, z: dz });
          parts.push({ geo: B(0.2, 0.27, 0.3), color: IRON2, x: s * (X + 0.03), y: y0, z: dz });                                   // journal box
          parts.push({ geo: B(0.04, 0.22, 0.24), color: 0x3b3e43, x: s * (X + 0.145), y: y0 - 0.01, z: dz, rz: -s * 0.2 });        // its lid, sloped
          parts.push({ geo: B(0.05, 0.03, 0.1), color: STEELC, x: s * (X + 0.16), y: y0 + 0.11, z: dz });                          // lid hinge
          for (const k of [-1, 1]) {
            parts.push({ geo: B(0.09, 0.26, 0.07), color: RUST, x: s * 0.715, y: y0, z: dz + k * (wheelR + 0.045) });              // clasp brake shoes, both sides of the wheel
            bar(s * 0.715, y0 + 0.02, dz + k * (wheelR + 0.07), y0 + 0.36, dz + k * (wheelR + 0.02), 0.04, 0.04, IRON2);          // their hangers
          }
          if (opts.leaf) {
            for (let i = 0; i < 4; i++) parts.push({ geo: B(0.09, 0.022, 0.86 - i * 0.17), color: SPRING, x: s * (X + 0.03), y: y0 + 0.16 + i * 0.024, z: dz });   // leaf spring over the box
            for (const k of [-0.42, 0.42]) parts.push({ geo: B(0.05, 0.14, 0.05), color: IRON2, x: s * (X + 0.03), y: y0 + 0.22, z: dz + k });
          }
        }
        if (!opts.leaf) {
          // drop equaliser: from the top of one journal box down, along, and up to the next; coil springs stand on it
          const xe = s * (X - 0.08);
          for (let i = 0; i + 1 < axleZ.length; i++) {
            const a = axleZ[i], b = axleZ[i + 1];
            bar(xe, y0 + 0.15, a, y0 - 0.1, a + 0.34, 0.06, 0.1, IRON2);
            bar(xe, y0 - 0.1, b - 0.34, y0 + 0.15, b, 0.06, 0.1, IRON2);
            parts.push({ geo: B(0.06, 0.1, b - a - 0.66), color: IRON2, x: xe, y: y0 - 0.1, z: (a + b) / 2 });
            for (const q of [0.3, 0.7]) parts.push({ geo: C(0.075, 0.32, 8), color: SPRING, x: xe, y: y0 + 0.1, z: a + (b - a) * q });
          }
        }
        // swing bolster on a stack of leaf springs, seen in the middle of the truck
        if (axleZ.length === 2) {
          for (let i = 0; i < 5; i++) parts.push({ geo: B(0.11, 0.024, 0.92 - i * 0.15), color: SPRING, x: s * (X + 0.02), y: y0 + 0.02 + i * 0.026 });
          for (let i = 0; i < 5; i++) parts.push({ geo: B(0.11, 0.024, 0.92 - i * 0.15), color: SPRING, x: s * (X + 0.02), y: y0 - 0.03 - i * 0.026 });
          parts.push({ geo: B(0.16, 0.12, 0.3), color: IRON, x: s * (X + 0.02), y: y0 + 0.2 });
          for (const k of [-0.5, 0.5]) parts.push({ geo: B(0.05, 0.42, 0.05), color: IRON2, x: s * (X + 0.02), y: y0 + 0.08, z: k });   // swing hangers
        }
      }
    }
    parts.push({ geo: B(1.72, 0.2, freight ? 0.4 : 0.34), color: IRON, y: y0 + (freight ? 0.17 : 0.22) });                        // bolster
    parts.push({ geo: C(0.2, 0.08, 14), color: IRON2, y: y0 + 0.36 });                                                             // centre plate
    for (const e of [-1, 1]) {
      const zb = freight ? e * (half - wheelR - 0.1) : e * (half + wheelR + 0.1);
      parts.push({ geo: B(1.5, 0.07, 0.07), color: IRON2, y: y0 - 0.03, z: zb });                                                  // brake beam
      if (!freight) parts.push({ geo: B(1.62, 0.12, 0.08), color: IRON, y: y0 + 0.3, z: e * (half + 0.4) });                        // end transom
    }
    parts.push({ geo: C(0.025, half * 2 - 0.3, 6), color: STEELC, x: 0.2, y: y0 + 0.02, rx: Math.PI / 2 });                         // brake pull rod
    geo = mergeParts(parts);
    classicFrames.set(key, geo);
  }
  const frame = new THREE.Mesh(geo, TRAIN_MAT);
  frame.position.z = z;
  frame.castShadow = true;
  group.add(frame);
  for (const dz of axleZ) {
    const ws = new THREE.Mesh(wheelsetGeo(wheelR, true), WHEEL_STEEL);
    ws.position.set(0, wheelR, z + dz);
    ws.castShadow = true;
    group.add(ws);
    wheels.push({ mesh: ws, r: wheelR });
  }
}

// --- part helpers ------------------------------------------------------------------

// knuckle coupler, draft gear, air hoses and (optionally) HEP jumper cables at a car end.
// zEnd = the car body's end face; e = +1 front / -1 rear.
export function couplerParts(parts, zEnd, e, { y = 0.92, hep = false } = {}) {
  parts.push({ geo: B(0.5, 0.3, 0.3), color: IRON, y, z: zEnd - e * 0.1 });               // draft gear pocket
  parts.push({ geo: B(0.2, 0.2, 0.42), color: IRON2, y, z: zEnd + e * 0.16 });            // shank
  parts.push({ geo: B(0.3, 0.26, 0.16), color: IRON, y, z: zEnd + e * 0.36 });            // coupler head
  parts.push({ geo: B(0.1, 0.26, 0.12), color: IRON2, x: 0.13, y, z: zEnd + e * 0.46 });  // knuckle
  parts.push({ geo: B(0.09, 0.3, 0.1), color: IRON, x: -0.13, y, z: zEnd + e * 0.45 });   // guard arm
  parts.push({ geo: C(0.035, 0.3, 8), color: STEELC, x: 0.09, y, z: zEnd + e * 0.4 });    // knuckle pin
  parts.push({ geo: B(0.66, 0.08, 0.1), color: IRON2, y: y - 0.2, z: zEnd + e * 0.02 });  // coupler carrier
  parts.push({ geo: C(0.02, 1.1, 5), color: STEELC, x: -0.6, y: y + 0.22, z: zEnd + e * 0.2, rz: Math.PI / 2 }); // cut lever, out to the side of the car
  parts.push({ geo: C(0.02, 0.24, 5), color: STEELC, x: -1.14, y: y + 0.11, z: zEnd + e * 0.2 });                // its handle
  parts.push({ geo: C(0.018, 0.2, 5), color: STEELC, x: -0.06, y: y + 0.2, z: zEnd + e * 0.3, rx: 0.5 * e });    // lifting link to the lock
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.035, 0.42, 6), color: RUBBER, x: s * 0.42, y: y - 0.12, z: zEnd + e * 0.12, rx: -e * 0.7 }); // brake hoses, hanging from the angle cock out toward the next car
    parts.push({ geo: B(0.07, 0.07, 0.1), color: STEELC, x: s * 0.42, y: y - 0.29, z: zEnd + e * 0.27 });             // glad hand
    parts.push({ geo: C(0.05, 0.06, 6), color: s > 0 ? 0xb3261e : STEELC, x: s * 0.42, y: y + 0.05, z: zEnd + e * 0.02, rx: Math.PI / 2 }); // angle cock
    parts.push({ geo: B(0.03, 0.1, 0.03), color: s > 0 ? 0xb3261e : STEELC, x: s * 0.42, y: y + 0.12, z: zEnd + e * 0.02 });  // its handle
  }
  if (hep) {
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      parts.push({ geo: C(0.05, 0.5, 6), color: RUBBER, x: s * (0.82 + k * 0.16), y: y + 0.06, z: zEnd + e * 0.1, rx: e * 0.55 });
      parts.push({ geo: B(0.12, 0.16, 0.1), color: 0xb89a2a, x: s * (0.82 + k * 0.16), y: y + 0.3, z: zEnd - e * 0.02 });
    }
  }
}

// equipment slung under a passenger car: tanks, battery & electrical boxes, HVAC
export function underbodyParts(parts, { y = 0.62, z0 = -2.6, z1 = 2.6, w = 2.3 } = {}) {
  const span = z1 - z0;
  parts.push({ geo: C(0.3, span * 0.34, 14), color: IRON2, x: 0.55, y, z: z0 + span * 0.2, rx: Math.PI / 2 });      // water tank
  parts.push({ geo: C(0.2, span * 0.3, 12), color: 0x3a3d42, x: -0.62, y: y + 0.08, z: z0 + span * 0.2, rx: Math.PI / 2 }); // air reservoir
  parts.push({ geo: B(0.9, 0.58, span * 0.24), color: IRON, x: -0.6, y, z: z0 + span * 0.6 });                     // battery box
  parts.push({ geo: B(0.92, 0.06, span * 0.24 + 0.04), color: STEELC, x: -0.6, y: y + 0.12, z: z0 + span * 0.6 });
  parts.push({ geo: B(0.8, 0.5, span * 0.2), color: IRON2, x: 0.62, y: y + 0.02, z: z0 + span * 0.62 });            // electrical locker
  parts.push({ geo: B(0.82, 0.05, 0.05), color: 0xb89a2a, x: 0.62, y: y + 0.1, z: z0 + span * 0.62 - span * 0.1 - 0.02 });
  parts.push({ geo: B(w * 0.7, 0.42, span * 0.16), color: IRON, y: y + 0.04, z: z0 + span * 0.9 });                 // HVAC condenser
  for (let i = 0; i < 4; i++) parts.push({ geo: B(w * 0.7 + 0.02, 0.04, 0.03), color: STEELC, y: y + 0.04, z: z0 + span * 0.9 - span * 0.06 + i * span * 0.04 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.035, span * 1.25, 6), color: IRON2, x: s * 0.2, y: y + 0.3, z: (z0 + z1) / 2, rx: Math.PI / 2 }); // brake pipes
  brakeGearParts(parts, { y: y + 0.1, z: z0 + span * 0.42, reach: span * 0.75 });
}

// the brake gear under any car: cylinder, its piston rod and levers, the pull rods out toward both trucks,
// the control (triple) valve with its small reservoir, and a hand-brake chain
export function brakeGearParts(parts, { y = 0.7, z = 0, reach = 3, x = 0.34 } = {}) {
  parts.push({ geo: C(0.15, 0.5, 12), color: IRON2, x, y, z, rx: Math.PI / 2 });                               // brake cylinder
  parts.push({ geo: C(0.17, 0.04, 12), color: 0x3a3d42, x, y, z: z + 0.25, rx: Math.PI / 2 });
  parts.push({ geo: C(0.03, 0.34, 6), color: STEELC, x, y, z: z + 0.44, rx: Math.PI / 2 });                    // piston rod
  parts.push({ geo: B(0.9, 0.035, 0.07), color: 0x3a3d42, x: x - 0.4, y, z: z + 0.62, ry: 0.28 });             // cylinder lever
  parts.push({ geo: B(0.9, 0.035, 0.07), color: 0x3a3d42, x: x - 0.4, y, z: z - 0.5, ry: -0.28 });             // floating lever
  parts.push({ geo: C(0.018, 1.1, 5), color: STEELC, x: x - 0.4, y, z: z + 0.06, rx: Math.PI / 2 });           // tie rod between them
  for (const e of [-1, 1]) parts.push({ geo: C(0.02, reach / 2, 5), color: 0x4a4d52, x: x - 0.82, y, z: z + e * (reach / 4 + 0.56), rx: Math.PI / 2 });   // pull rods to the trucks
  parts.push({ geo: B(0.2, 0.24, 0.2), color: IRON, x: -x, y: y + 0.02, z: z + 0.1 });                         // control valve
  parts.push({ geo: C(0.12, 0.5, 10), color: 0x3a3d42, x: -x - 0.3, y: y + 0.04, z: z + 0.1, rx: Math.PI / 2 });   // its reservoir
  parts.push({ geo: C(0.016, 0.5, 5), color: STEELC, x: 0, y: y + 0.04, z: z + 0.1, rz: Math.PI / 2 });        // pipe from valve to cylinder
}

// the corridor connection on a car end: a pleated bellows round the doorway, a face plate that meets the next
// car's, its buffer springs at the bottom and the foot plate. zEnd = the end wall; e = +1 front / -1 rear.
// reach: how far it stands out (two cars' bellows meet in the gap between them)
export function diaphragmParts(parts, zEnd, e, { floor = 1.2, w = 1.06, h = 1.98, reach = 0.47, color = 0x15161a, plate = IRON2 } = {}) {
  const folds = 4, d = (reach - 0.05) / folds;
  for (let i = 0; i < folds; i++) {
    const k = i % 2 ? 0.045 : 0, zc = zEnd + e * (d * (i + 0.5));
    for (const s of [-1, 1]) parts.push({ geo: B(0.1 + k, h + 0.06, d * 0.92), color: i % 2 ? color : 0x0c0d0f, x: s * (w / 2 + 0.02 + k / 2), y: floor + h / 2, z: zc });
    parts.push({ geo: B(w + 0.14 + k * 2, 0.1 + k, d * 0.92), color: i % 2 ? color : 0x0c0d0f, y: floor + h + 0.05 + k / 2, z: zc });
  }
  const zf = zEnd + e * (reach - 0.025);
  for (const s of [-1, 1]) parts.push({ geo: B(0.14, h + 0.12, 0.05), color: plate, x: s * (w / 2 + 0.03), y: floor + h / 2 + 0.02, z: zf });   // face plate
  parts.push({ geo: B(w + 0.2, 0.14, 0.05), color: plate, y: floor + h + 0.07, z: zf });
  parts.push({ geo: B(w + 0.1, 0.05, reach), color: 0x3a3d42, y: floor - 0.02, z: zEnd + e * reach / 2 });                                     // foot plate
  for (const s of [-1, 1]) parts.push({ geo: C(0.05, reach, 8), color: IRON, x: s * 0.38, y: floor - 0.12, z: zEnd + e * reach / 2, rx: Math.PI / 2 });   // buffer stems under it
}

// roof ventilators in a row along a car roof ('torpedo' on older cars, low 'box' on newer ones)
export function roofVentParts(parts, { y, zs, x = 0, kind = 'torpedo', color = IRON2 }) {
  for (const z of zs) {
    if (kind === 'torpedo') {
      parts.push({ geo: C(0.045, 0.14, 8), color, x, y: y + 0.05, z });
      parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.1, 0.3, 10), color, x, y: y + 0.14, z: z + 0.02, rx: Math.PI / 2 });
    } else {
      parts.push({ geo: B(0.34, 0.09, 0.5), color, x, y: y + 0.035, z });
      parts.push({ geo: B(0.26, 0.02, 0.42), color: 0x101113, x, y: y + 0.085, z });
    }
  }
}

// a marker or tail lamp on a bracket: body, lens (lit colours glow), bracket. face: +1 / -1 along z
export function markerLampParts(parts, x, y, z, face = 1, lens = 0xfff2bf, body = IRON) {
  parts.push({ geo: C(0.075, 0.16, 10), color: body, x, y, z });
  parts.push({ geo: C(0.03, 0.06, 6), color: body, x, y: y + 0.1, z });
  parts.push({ geo: C(0.055, 0.03, 10), color: lens, x, y, z: z + face * 0.075, rx: Math.PI / 2 });
  parts.push({ geo: B(0.04, 0.03, 0.14), color: body, x, y: y - 0.09, z: z - face * 0.06 });
}


// horizontal fluting (corrugated stainless) down a car side
export function flutingParts(parts, { s, x, y0, y1, len, n = 6, color = 0xd7dade, z = 0 }) {
  for (let i = 0; i < n; i++) {
    const y = y0 + (y1 - y0) * ((i + 0.5) / n);
    parts.push({ geo: C(0.035, len, 6), color, x: s * x, y, z, rx: Math.PI / 2 });
  }
}

// a grille of horizontal louvres on a car side (x = side plane)
export function louvreParts(parts, { s, x, y, z, w, h, n = 6, frame = IRON2, slat = 0x4a4f57 }) {
  parts.push({ geo: B(0.06, h, w), color: 0x191b1e, x: s * x, y, z });
  for (let i = 0; i < n; i++) {
    parts.push({ geo: B(0.09, h / n * 0.45, w), color: slat, x: s * (x + 0.012), y: y - h / 2 + (i + 0.5) * (h / n), z, rz: s * 0.5 });
  }
  parts.push({ geo: B(0.1, 0.05, w + 0.08), color: frame, x: s * x, y: y + h / 2, z });
  parts.push({ geo: B(0.1, 0.05, w + 0.08), color: frame, x: s * x, y: y - h / 2, z });
}

// a roof fan: shroud ring, dark well, hub and guard bars
export function roofFanParts(parts, x, y, z, r = 0.55) {
  parts.push({ geo: C(r, 0.16, 20), color: 0x6e737a, x, y, z });
  parts.push({ geo: C(r * 0.86, 0.17, 20), color: 0x121315, x, y: y + 0.005, z });
  parts.push({ geo: C(r * 0.22, 0.2, 10), color: 0x4a4f57, x, y: y + 0.01, z });
  for (let i = 0; i < 3; i++) parts.push({ geo: B(r * 1.8, 0.03, 0.035), color: 0x8a9098, x, y: y + 0.095, z, ry: i * Math.PI / 3 });
}

// vertical grab iron / handrail standing off a surface
export function grabParts(parts, x, y, z, h, color = 0xd9dde2) {
  parts.push({ geo: C(0.022, h, 6), color, x, y, z });
  parts.push({ geo: B(0.07, 0.03, 0.03), color, x: x - Math.sign(x) * 0.03, y: y + h / 2 - 0.02, z });
  parts.push({ geo: B(0.07, 0.03, 0.03), color, x: x - Math.sign(x) * 0.03, y: y - h / 2 + 0.02, z });
}

// thin vertical panel seams along a car side
export function seamParts(parts, { s, x, y, h, zs, color = 0x000000 }) {
  for (const z of zs) parts.push({ geo: B(0.012, h, 0.03), color, x: s * x, y, z });
}

// three-chime air horn cluster on a roof
export function hornParts(parts, x, y, z) {
  parts.push({ geo: B(0.14, 0.14, 0.2), color: 0x8a9098, x, y, z });
  for (const [dx, len] of [[-0.12, 0.5], [0, 0.62], [0.12, 0.42]]) {
    parts.push({ geo: new THREE.CylinderGeometry(0.075, 0.03, len, 10), color: 0xc9cdd4, x: x + dx, y: y + 0.08, z: z + len / 2, rx: Math.PI / 2 });
  }
}

// stepwell ladder below a door
export function stepParts(parts, s, x, yTop, z, n = 3, color = IRON2) {
  for (let i = 0; i < n; i++) {
    parts.push({ geo: B(0.3, 0.04, 0.62), color: 0x8a9098, x: s * (x + 0.06), y: yTop - 0.3 * (i + 0.5), z });
  }
  for (const dz of [-0.33, 0.33]) parts.push({ geo: B(0.04, n * 0.3, 0.04), color, x: s * (x + 0.18), y: yTop - n * 0.15, z: z + dz });
}

// European side buffers on a buffer beam or car end: guide, stem and round head. reach: how far the heads stand out
export function bufferParts(parts, zEnd, e, { x = 0.87, y = 1.06, reach = 0.48, color = IRON } = {}) {
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.3, 0.3, 0.06), color, x: s * x, y, z: zEnd + e * 0.03 });
    parts.push({ geo: C(0.1, reach * 0.55, 12), color, x: s * x, y, z: zEnd + e * reach * 0.3, rx: Math.PI / 2 });
    parts.push({ geo: C(0.065, reach * 0.5, 10), color: STEELC, x: s * x, y, z: zEnd + e * reach * 0.72, rx: Math.PI / 2 });
    parts.push({ geo: C(0.22, 0.05, 18), color, x: s * x, y, z: zEnd + e * (reach - 0.025), rx: Math.PI / 2 });
  }
}

// the hook and screw coupling that goes with buffers, with the brake and steam-heat hoses beside it
export function screwCouplingParts(parts, zEnd, e, { y = 1.02 } = {}) {
  parts.push({ geo: B(0.34, 0.4, 0.06), color: IRON2, y, z: zEnd + e * 0.03 });                                     // draw plate
  parts.push({ geo: B(0.07, 0.14, 0.26), color: IRON, y, z: zEnd + e * 0.16 });                                     // hook shank
  parts.push({ geo: B(0.07, 0.22, 0.08), color: IRON, y: y + 0.05, z: zEnd + e * 0.3 });                            // hook
  for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.05, 0.36), color: STEELC, x: s * 0.07, y: y - 0.16, z: zEnd + e * 0.2, rx: e * 0.9 });   // the hanging link
  parts.push({ geo: C(0.03, 0.26, 6), color: STEELC, y: y - 0.3, z: zEnd + e * 0.1, rz: Math.PI / 2 });             // screw and its tommy bar
  parts.push({ geo: C(0.02, 0.2, 5), color: STEELC, x: 0.1, y: y - 0.38, z: zEnd + e * 0.1 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.035, 0.44, 6), color: RUBBER, x: s * 0.4, y: y - 0.2, z: zEnd + e * 0.12, rx: -e * 0.6 });
    parts.push({ geo: C(0.05, 0.06, 6), color: s > 0 ? 0xb3261e : 0xd9c23c, x: s * 0.4, y: y - 0.02, z: zEnd + e * 0.02, rx: Math.PI / 2 });
  }
}
