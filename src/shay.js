// shay.js — the Lima Shay geared logging engine (a two-truck Class B).
//
// What makes a Shay a Shay, all on the engineer's (right) side: three upright cylinders bolted to the boiler just ahead
// of the cab, driving a crankshaft that carries on fore and aft as a jointed line shaft; a little bevel pinion on the
// shaft at every axle turns a ring gear on the face of the wheel. So every wheel is driven, and the boiler sits to the
// left of the middle to balance the engine. The shaft, its joints, the cranks and the gears turn with the wheels.
import * as THREE from 'three';
import { couplerParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { sweepGeo } from './coachkit.js';
import { strut, turned, spokedWheel, label, lettering } from './steamer.js';

const IRON = 0x1b1c1f, IRON2 = 0x2a2c30, GRAPHITE = 0x55585c, BRASS = 0xb9982f, STEEL = 0x8a9098, LAMP = 0xfff6cc, GLASS = 0x0a1118;
const TIMBER = 0x5a4632, OXIDE = 0x6e2a22;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);
const GAUGE = 0.72, R = 0.42;

let gearWheelGeo = null, shaftGeos = null;
// a right-hand wheel: the spoked wheel with the ring gear bolted to its outer face
function gearWheel() {
  if (gearWheelGeo) return gearWheelGeo;
  const parts = [{ geo: spokedWheel(R), color: 0xffffff }];
  parts.push({ geo: new THREE.CylinderGeometry(R - 0.05, R - 0.1, 0.07, 28, 1, true), color: 0xffffff, x: -0.105, rz: Math.PI / 2 });
  parts.push({ geo: new THREE.RingGeometry(R - 0.19, R - 0.05, 28), color: 0xffffff, x: -0.14, ry: -Math.PI / 2 });
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; parts.push({ geo: B(0.05, 0.05, 0.035), color: 0xffffff, x: -0.15, y: Math.cos(a) * (R - 0.085), z: Math.sin(a) * (R - 0.085), rx: a }); }
  return (gearWheelGeo = mergeParts(parts));
}
// The line shaft, drawn with its axis along local x (the holder turns it to lie along the engine): for one truck, a
// shaft with a pinion at each axle and a universal joint at the inner end; for the middle, the crankshaft with three
// throws a third of a turn apart and a joint at each end.
function shaftParts() {
  if (shaftGeos) return shaftGeos;
  const joint = (parts, x) => {
    parts.push({ geo: B(0.2, 0.2, 0.2), color: 0xffffff, x });
    parts.push({ geo: B(0.12, 0.26, 0.09), color: 0xffffff, x: x - 0.12 });
    parts.push({ geo: B(0.12, 0.09, 0.26), color: 0xffffff, x: x + 0.12 });
  };
  const pinion = (parts, x) => {
    parts.push({ geo: new THREE.CylinderGeometry(0.1, 0.15, 0.14, 14), color: 0xffffff, x, rz: Math.PI / 2 });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; parts.push({ geo: B(0.14, 0.04, 0.04), color: 0xffffff, x, y: Math.cos(a) * 0.135, z: Math.sin(a) * 0.135, rx: a }); }
  };
  const mkTruck = (e) => {                                                   // e: which end faces the engine (local +x is forward)
    const truck = [];
    truck.push({ geo: C(0.055, 2.3, 8), color: 0xffffff, rz: Math.PI / 2 });
    pinion(truck, -0.65 + 0.19); pinion(truck, 0.65 + 0.19);
    joint(truck, 1.2); joint(truck, -1.2);
    truck.push({ geo: B(0.5, 0.11, 0.11), color: 0xffffff, x: e * 1.5 });    // the square sliding sleeve
    return mergeParts(truck);
  };
  const crank = [];
  crank.push({ geo: C(0.07, 0.5, 8), color: 0xffffff, x: -1.0, rz: Math.PI / 2 });
  crank.push({ geo: C(0.07, 0.5, 8), color: 0xffffff, x: 1.0, rz: Math.PI / 2 });
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3, x = (k - 1) * 0.56, cy = Math.cos(a) * 0.15, cz = Math.sin(a) * 0.15;
    for (const e of [-1, 1]) crank.push({ geo: B(0.07, 0.46, 0.17), color: 0xffffff, x: x + e * 0.15, y: cy * 0.5, z: cz * 0.5, rx: a });   // webs
    crank.push({ geo: C(0.06, 0.26, 8), color: 0xffffff, x, y: cy, z: cz, rz: Math.PI / 2 });                                               // crank pin
    crank.push({ geo: C(0.07, 0.2, 8), color: 0xffffff, x: x + 0.28, rz: Math.PI / 2 });                                                    // main journals between
  }
  return (shaftGeos = { front: mkTruck(-1), rear: mkTruck(1), crank: mergeParts(crank) });
}

export function buildShay(o = {}) {
  const group = new THREE.Group();
  const wheels = [], rods = [], parts = [];
  const cabCol = o.cab ?? 0x33312d, number = o.number || '7';
  const xB = 0.3, rB = 0.62, yB = 2.08, yTop = yB + rB;          // the boiler, left of the middle
  const zSmoke = 3.75, sbLen = 1.05, zCab = -1.3, zCabBack = -3.0, zTank = -4.15;
  const zT = [2.3, -2.3], wb = 0.65, xS = -(GAUGE + 0.3);        // trucks; the line shaft's x
  const inside = new THREE.Vector3(0, 2.4, 0);

  // ---- frame: two deep side sills, cross timbers, heavy wooden end beams with footboards ----
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.12, 0.3, 8.3), color: IRON, x: s * 0.98, y: 1.05 });
    parts.push({ geo: B(0.2, 0.04, 8.3), color: IRON, x: s * 0.98, y: 1.21 });
  }
  parts.push({ geo: B(2.0, 0.06, 8.3), color: IRON2, y: 1.2 });
  for (const e of [-1, 1]) {
    parts.push({ geo: B(2.5, 0.42, 0.3), color: TIMBER, y: 1.0, z: e * 4.2 });
    for (const sx of [-1, 1]) { parts.push({ geo: B(0.9, 0.05, 0.3), color: TIMBER, x: sx * 0.7, y: 0.36, z: e * 4.42 }); parts.push({ geo: B(0.05, 0.5, 0.05), color: IRON2, x: sx * 1.05, y: 0.6, z: e * 4.36 }); parts.push({ geo: B(0.05, 0.5, 0.05), color: IRON2, x: sx * 0.35, y: 0.6, z: e * 4.36 }); }
    couplerParts(parts, e * 4.3, e, { y: 0.92 });
  }

  // ---- boiler: smokebox, barrel with bands, firebox into the cab ----
  const lathe = (pts, color, z) => parts.push({ geo: new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24), color, x: xB, y: yB, z, rx: Math.PI / 2 });
  lathe([[rB, 0], [rB, zSmoke - sbLen - zCab]], IRON, zCab);
  lathe([[rB + 0.03, 0], [rB + 0.03, sbLen], [rB * 0.86, sbLen + 0.03], [0.0001, sbLen + 0.05]], GRAPHITE, zSmoke - sbLen);
  for (let i = 0; i <= 4; i++) parts.push({ geo: new THREE.CylinderGeometry(rB + 0.012, rB + 0.012, 0.05, 24, 1, true), color: IRON2, x: xB, y: yB, z: zCab + 0.2 + (zSmoke - sbLen - zCab - 0.2) * i / 4, rx: Math.PI / 2 });
  // smokebox door, hinges, number plate
  const rd = rB * 0.76;
  parts.push({ geo: new THREE.LatheGeometry([[rd, 0], [rd, 0.05], [rd * 0.8, 0.1], [rd * 0.4, 0.14], [0.0001, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 24), color: GRAPHITE, x: xB, y: yB, z: zSmoke + 0.02, rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; parts.push({ geo: B(0.05, 0.09, 0.06), color: IRON2, x: xB + Math.cos(a) * rd, y: yB + Math.sin(a) * rd, z: zSmoke + 0.06, rz: a - Math.PI / 2 }); }
  for (const k of [-0.2, 0.2]) parts.push({ geo: B(rd * 0.9, 0.05, 0.04), color: IRON2, x: xB - rd * 0.55, y: yB + k, z: zSmoke + 0.11, ry: 0.1 });
  parts.push({ geo: C(0.15, 0.03, 16), color: BRASS, x: xB, y: yB, z: zSmoke + 0.17, rx: Math.PI / 2 });
  parts.push({ geo: C(0.12, 0.035, 16), color: 0x7a1a16, x: xB, y: yB, z: zSmoke + 0.171, rx: Math.PI / 2 });
  // saddle under the smokebox, and the firebox's legs under the cab front
  parts.push({ geo: B(1.0, yB - rB * 0.8 - 1.2, 0.8), color: IRON, x: xB, y: (yB - rB * 0.8 + 1.2) / 2, z: zSmoke - sbLen / 2 });
  parts.push({ geo: B(1.1, yB - 1.2, 1.5), color: IRON, x: xB, y: (yB + 1.2) / 2, z: zCab - 0.6 });
  // the spark-arresting stack of a woods engine: a tall waisted funnel (the diamond stack)
  const zStack = zSmoke - sbLen / 2;
  turned(parts, [[0.28, 0], [0.2, 0.07], [0.15, 0.2], [0.15, 0.6], [0.2, 0.76], [0.38, 1.06], [0.39, 1.13], [0.25, 1.33], [0.25, 1.4], [0.2, 1.4], [0.2, 1.28]], IRON, yTop - 0.06, zStack, 20, xB);
  // headlight on a bracket ahead of the stack
  parts.push({ geo: B(0.4, 0.05, 0.42), color: IRON, x: xB, y: yTop + 0.04, z: zSmoke - 0.02 });
  parts.push({ geo: C(0.19, 0.32, 16), color: IRON, x: xB, y: yTop + 0.27, z: zSmoke - 0.02, rx: Math.PI / 2 });
  parts.push({ geo: C(0.21, 0.05, 16), color: IRON, x: xB, y: yTop + 0.27, z: zSmoke + 0.14, rx: Math.PI / 2 });
  parts.push({ geo: C(0.16, 0.04, 16), color: LAMP, x: xB, y: yTop + 0.27, z: zSmoke + 0.155, rx: Math.PI / 2 });
  // domes: sand (front) and steam (with the safety valves and whistle), the bell between
  const dome = (z, r, h, c) => { const pts = [[r + 0.13, 0], [r + 0.05, 0.05], [r, 0.14], [r, h]]; for (let j = 1; j <= 6; j++) { const a = j / 6 * Math.PI / 2; pts.push([r * Math.cos(a), h + r * 0.7 * Math.sin(a)]); } turned(parts, pts, c, yTop - 0.12, z, 20, xB); };
  dome(1.95, 0.27, 0.34, IRON); dome(0.25, 0.3, 0.42, IRON);
  for (const kx of [-0.09, 0.09]) parts.push({ geo: C(0.04, 0.2, 8), color: BRASS, x: xB + kx, y: yTop + 0.52, z: 0.2 });
  parts.push({ geo: C(0.045, 0.3, 8), color: BRASS, x: xB + 0.05, y: yTop + 0.2, z: -0.55 });
  turned(parts, [[0.065, 0], [0.065, 0.1], [0.04, 0.13]], BRASS, yTop + 0.35, -0.55, 10, xB + 0.05);
  turned(parts, [[0.17, 0], [0.15, 0.03], [0.11, 0.1], [0.09, 0.2], [0.04, 0.27], [0.0001, 0.28]], BRASS, yTop + 0.16, 1.15, 14, xB);
  for (const s of [-1, 1]) strut(parts, [xB + s * 0.27, yTop - 0.05, 1.15], [xB + s * 0.21, yTop + 0.43, 1.15], 0.04, 0.04, IRON2);
  parts.push({ geo: C(0.018, 0.46, 6), color: IRON2, x: xB, y: yTop + 0.43, z: 1.15, rz: Math.PI / 2 });
  // sand pipes, hand rail and running board on the left; the air pump and its tank
  for (const dz of [-0.08, 0.08]) { const g = new THREE.TorusGeometry(rB + 0.03, 0.015, 5, 10, 1.5); g.rotateZ(0.2); parts.push({ geo: g, color: IRON2, x: xB, y: yB, z: 1.95 + dz }); }
  parts.push({ geo: C(0.02, zSmoke - zCab - 0.3, 6), color: STEEL, x: xB + rB + 0.06, y: yB + 0.25, z: (zSmoke + zCab) / 2, rx: Math.PI / 2 });
  parts.push({ geo: B(0.42, 0.05, 4.6), color: IRON2, x: 1.03, y: 1.62, z: 1.1 });
  for (const z of [-0.9, 1.1, 3.1]) parts.push({ geo: B(0.05, 0.4, 0.05), color: IRON2, x: 1.1, y: 1.42, z });
  parts.push({ geo: C(0.13, 0.55, 12), color: IRON2, x: 1.02, y: 1.95, z: 2.2 });
  parts.push({ geo: C(0.1, 0.26, 12), color: IRON2, x: 1.02, y: 2.36, z: 2.2 });
  parts.push({ geo: C(0.15, 1.3, 12), color: IRON2, x: 1.02, y: 1.42, z: 0.6, rx: Math.PI / 2 });

  // ---- the engine: three upright cylinders on the right, their valve chests, the frame down to the crankshaft ----
  const zE = [0.04, 0.6, 1.16], xE = -0.66, yCrank = R + 0.02;
  for (const z of zE) {
    parts.push({ geo: C(0.2, 0.72, 16), color: IRON, x: xE, y: 2.2, z });                                    // cylinder
    parts.push({ geo: C(0.23, 0.05, 16), color: 0x3d4045, x: xE, y: 2.58, z });                              // head
    parts.push({ geo: C(0.23, 0.05, 16), color: 0x3d4045, x: xE, y: 1.83, z });
    parts.push({ geo: C(0.1, 0.6, 10), color: IRON, x: xE - 0.27, y: 2.2, z });                              // valve chest
    parts.push({ geo: C(0.03, 0.5, 6), color: STEEL, x: xE, y: 1.6, z });                                    // piston rod
    parts.push({ geo: B(0.16, 0.12, 0.16), color: STEEL, x: xE, y: 1.36, z });                               // crosshead
    strut(parts, [xE, 1.34, z], [xS, yCrank + 0.16, z], 0.05, 0.07, STEEL);                                  // connecting rod (drawn at mid stroke)
    parts.push({ geo: C(0.016, 0.9, 5), color: STEEL, x: xE - 0.27, y: 1.5, z });                            // valve rod down to the eccentrics
  }
  parts.push({ geo: C(0.07, 1.5, 8), color: IRON, x: xE - 0.05, y: 2.66, z: 0.6, rx: Math.PI / 2 });          // steam pipe along the heads
  strut(parts, [xE - 0.05, 2.66, 0.25], [xB - 0.1, yTop + 0.25, 0.25], 0.06, null, IRON);                    // from the steam dome
  // the cast engine frame: uprights between the cylinders, tied to the boiler and the sill
  for (const z of [zE[0] - 0.3, (zE[0] + zE[1]) / 2, (zE[1] + zE[2]) / 2, zE[2] + 0.3]) {
    parts.push({ geo: B(0.5, 0.95, 0.07), color: IRON2, x: xE - 0.02, y: 1.38, z });
    parts.push({ geo: B(0.28, 0.5, 0.09), color: IRON2, x: xS + 0.05, y: yCrank + 0.05, z });               // crankshaft bearing
  }
  parts.push({ geo: B(0.08, 0.1, 1.8), color: IRON2, x: xE - 0.26, y: 1.84, z: 0.6 });
  parts.push({ geo: B(0.5, 0.1, 1.8), color: IRON2, x: xE - 0.02, y: 0.9, z: 0.6 });
  strut(parts, [xE + 0.1, 2.3, 0.6], [xB - rB + 0.02, yB - 0.1, 0.6], 0.5, 0.3, IRON);                        // bracket to the boiler

  // ---- cab (wood, arched roof), and the water tank and fuel bunker behind ----
  const hw = 1.25, yFloor = 1.24, yEave = 3.0, yRoof = 3.26, zc = (zCab + zCabBack) / 2, cabLen = zCab - zCabBack;
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.07, yEave - yFloor, cabLen), color: cabCol, x: s * hw, y: (yEave + yFloor) / 2, z: zc });
    for (let k = 0; k < 8; k++) parts.push({ geo: B(0.012, yEave - yFloor - 0.9, 0.012), color: 0x15161a, x: s * (hw + 0.037), y: yFloor + 0.45, z: zCabBack + 0.1 + k * (cabLen - 0.2) / 7 });   // board seams below the windows
    for (const k of [-0.36, 0.36]) {
      parts.push({ geo: B(0.08, 0.6, 0.56), color: GLASS, x: s * (hw + 0.005), y: 2.45, z: zc + k });
      for (const e of [-1, 1]) { parts.push({ geo: B(0.05, 0.05, 0.64), color: OXIDE, x: s * (hw + 0.03), y: 2.45 + e * 0.3, z: zc + k }); parts.push({ geo: B(0.05, 0.64, 0.05), color: OXIDE, x: s * (hw + 0.03), y: 2.45, z: zc + k + e * 0.3 }); }
    }
    parts.push({ geo: B(0.4, 0.04, 0.4), color: STEEL, x: s * (hw - 0.15), y: 0.82, z: zCabBack + 0.3 });
    parts.push({ geo: B(0.4, 0.04, 0.4), color: STEEL, x: s * (hw - 0.15), y: 0.5, z: zCabBack + 0.3 });
    parts.push({ geo: C(0.02, 1.2, 6), color: STEEL, x: s * (hw + 0.05), y: yFloor + 0.75, z: zCabBack - 0.03 });
  }
  parts.push({ geo: B(hw * 2, yEave - yFloor, 0.07), color: cabCol, y: (yEave + yFloor) / 2, z: zCab });
  for (const sx of [-1, 1]) parts.push({ geo: B(0.42, 0.5, 0.08), color: GLASS, x: sx * 0.85 + (sx > 0 ? 0.1 : 0), y: 2.55, z: zCab + 0.005 });
  parts.push({ geo: B(hw * 2, 0.08, cabLen), color: IRON2, y: yFloor, z: zc });
  parts.push({ geo: B(1.1, 1.0, 0.3), color: IRON, x: xB, y: yFloor + 0.55, z: zCab - 0.2 });                   // backhead
  parts.push({ geo: C(0.18, 0.05, 14), color: IRON2, x: xB, y: yFloor + 0.45, z: zCab - 0.36, rx: Math.PI / 2 });
  for (const [gx, gy] of [[-0.25, 0.9], [0.1, 0.95]]) parts.push({ geo: C(0.07, 0.04, 12), color: BRASS, x: xB + gx, y: yFloor + gy, z: zCab - 0.36, rx: Math.PI / 2 });
  parts.push({ geo: B(0.42, 0.1, 0.42), color: 0x5a3324, x: -(hw - 0.32), y: yFloor + 0.55, z: zCabBack + 0.5 });
  {
    const arc = [], hwR = hw + 0.16;
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([hwR * Math.cos(a), yEave + (yRoof - yEave) * Math.pow(Math.sin(a), 0.75)]); }
    parts.push({ geo: sweepGeo(arc, zCabBack - 0.35, zCab + 0.25, inside), color: OXIDE });
    parts.push({ geo: sweepGeo(arc.map(([x, y]) => [x * 0.985, y - 0.05]).reverse(), zCabBack - 0.35, zCab + 0.25, new THREE.Vector3(0, 9, 0)), color: 0x4a3a2a });
  }
  // tank: water round three sides, fuel in the middle
  const tH = 2.45, tz = (zCabBack + zTank) / 2 - 0.02, tL = zCabBack - zTank - 0.06;
  parts.push({ geo: B(2.5, tH - 1.24, tL), color: IRON, y: (tH + 1.24) / 2, z: tz });
  for (const s of [-1, 1]) { parts.push({ geo: B(0.05, 0.3, tL), color: IRON, x: s * 1.26, y: tH + 0.13, z: tz, rz: -s * 0.14 }); parts.push({ geo: C(0.02, tL, 5), color: IRON, x: s * 1.255, y: tH - 0.03, z: tz, rx: Math.PI / 2 }); }
  parts.push({ geo: B(2.5, 0.3, 0.05), color: IRON, y: tH + 0.13, z: zTank + 0.04 });
  {
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let r = 0; r < 4; r++) for (let lay = 0; lay < 2; lay++) parts.push({ geo: C(0.1 + rnd() * 0.03, 1.9 - rnd() * 0.3, 7), color: [0x7a5636, 0x6a4a30, 0x8a6240][Math.floor(rnd() * 3)], x: (rnd() - 0.5) * 0.1, y: tH + 0.1 + lay * 0.19, z: zTank + 0.25 + r * 0.24 + lay * 0.1, rz: Math.PI / 2 });
  }
  turned(parts, [[0.2, 0], [0.2, 0.1], [0.0001, 0.12]], IRON2, tH, zCabBack - 0.25, 12, 0.85);                 // water filler
  parts.push({ geo: C(0.12, 0.12, 12), color: IRON, y: tH - 0.35, z: zTank - 0.02, rx: Math.PI / 2 });        // back-up lamp
  parts.push({ geo: C(0.09, 0.04, 12), color: LAMP, y: tH - 0.35, z: zTank - 0.09, rx: Math.PI / 2 });

  // ---- trucks: arch-bar frames; on the right the shaft's bearings hang from each ----
  for (const z0 of zT) {
    parts.push({ geo: B(1.9, 0.26, 0.4), color: IRON, y: R + 0.34, z: z0 });                                   // bolster
    for (const dz of [-wb, wb]) parts.push({ geo: C(0.06, GAUGE * 2, 8), color: IRON2, y: R, z: z0 + dz, rz: Math.PI / 2 });
    for (const s of [-1, 1]) {
      const x = s * (GAUGE + 0.16);
      strut(parts, [x, R + 0.2, z0 - wb - 0.22], [x, R + 0.2, z0 + wb + 0.22], 0.07, 0.07, IRON);
      strut(parts, [x, R - 0.06, z0 - wb], [x, R - 0.3, z0 - 0.25], 0.07, 0.05, IRON); strut(parts, [x, R - 0.06, z0 + wb], [x, R - 0.3, z0 + 0.25], 0.07, 0.05, IRON);
      strut(parts, [x, R - 0.3, z0 - 0.25], [x, R - 0.3, z0 + 0.25], 0.07, 0.05, IRON);
      for (const dz of [-wb, wb]) parts.push({ geo: B(0.14, 0.22, 0.24), color: IRON2, x: x + s * 0.01, y: R + 0.04, z: z0 + dz });
      for (const dz of [-0.14, 0.14]) parts.push({ geo: C(0.07, 0.34, 8), color: 0x33312f, x, y: R + 0.0, z: z0 + dz });   // springs
      for (const dz of [-wb, wb]) parts.push({ geo: B(0.1, 0.26, 0.09), color: IRON2, x: s * GAUGE, y: R * 0.9, z: z0 + dz + (dz < 0 ? 1 : -1) * (R + 0.06) });   // brake shoes
    }
    for (const dz of [-wb - 0.42, 0, wb + 0.42]) parts.push({ geo: B(0.2, 0.3, 0.12), color: IRON2, x: xS + 0.04, y: R + 0.12, z: z0 + dz });   // line shaft bearings
  }

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  // ---- wheels (the right-hand ones carry the ring gear) and the turning shaft ----
  for (const z0 of zT) for (const dz of [-wb, wb]) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(s < 0 ? gearWheel() : spokedWheel(R), WHEEL_MAT);
    w.position.set(s * GAUGE, R, z0 + dz);
    w.castShadow = true;
    group.add(w);
    wheels.push({ mesh: w, r: R });
  }
  const SG = shaftParts(), ratio = 2.2;                         // the shaft turns about twice for each turn of the wheels
  const addShaft = (geo, z) => {
    const hold = new THREE.Group();
    hold.position.set(xS, R + 0.02, z);
    hold.rotation.y = -Math.PI / 2;                              // local x -> the engine's +z
    const m = new THREE.Mesh(geo, ROD_MAT);
    m.castShadow = true;
    hold.add(m); group.add(hold);
    wheels.push({ mesh: m, r: R / ratio });
  };
  addShaft(SG.front, zT[0]); addShaft(SG.crank, zE[1]); addShaft(SG.rear, zT[1]);

  // lettering: the company's name on the tank, the number on the cab
  for (const s of [-1, 1]) {
    const t = lettering(o.name || 'NORTHWOODS LUMBER CO.', '#e6c84c', 1.56, 0.16);
    t.position.set(s * (hw + 0.045), 1.82, zc); t.rotation.y = s * Math.PI / 2; group.add(t);
    const n = label(number, '#e6c84c', 0.8, 0.3);
    n.position.set(s * 1.262, 1.9, tz); n.rotation.y = s * Math.PI / 2; group.add(n);
  }
  { const n = label(number, '#e9c865', 0.2, 0.08); n.position.set(xB, yB, zSmoke + 0.192); group.add(n); }

  return {
    group, wheels, rods, length: 9, bogieSpacing: 4.6, topY: yTop + 1.35,
    stack: new THREE.Vector3(xB, yTop + 1.35, zStack), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, yFloor + 1.45, zc),
  };
}
