// speeder.js — the one-man track car ("speeder", "motorcar", "pop car") that railroads sent out
// ahead of and behind their trains: a tiny four-wheel car with a little engine under the seat, a
// windshield and a roof, light enough for its driver to lift off the rails by the handles at each
// end. The Durango & Silverton still runs one behind every steam train to put out fires started by
// sparks, so the "fire" kind tows a small water tank on a trailer.
import * as THREE from 'three';
import { TRAIN_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { sweepGeo } from './coachkit.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const CAP = (r, len) => new THREE.CapsuleGeometry(r, len, 5, 10);
const S = (r) => new THREE.SphereGeometry(r, 14, 10);
const GAUGE = 0.745;                       // half the distance between the rails, as the trains' wheels are set

function wheelSet(group, wheels, z, r) {
  const g = new THREE.CylinderGeometry(r, r, 0.07, 18); g.rotateZ(Math.PI / 2);
  const fl = new THREE.CylinderGeometry(r + 0.035, r + 0.035, 0.02, 18); fl.rotateZ(Math.PI / 2);
  const ax = new THREE.CylinderGeometry(0.03, 0.03, GAUGE * 2, 8); ax.rotateZ(Math.PI / 2);
  const parts = [{ geo: ax, color: 0x2a2c30 }];
  for (const s of [-1, 1]) {
    parts.push({ geo: g, color: 0x26282c, x: s * GAUGE });
    parts.push({ geo: fl, color: 0x1c1d20, x: s * (GAUGE - 0.045) });
    parts.push({ geo: (() => { const h = new THREE.CylinderGeometry(0.07, 0.07, 0.09, 10); h.rotateZ(Math.PI / 2); return h; })(), color: 0x8a9098, x: s * (GAUGE + 0.01) });
  }
  const m = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  m.position.set(0, r, z); m.castShadow = true;
  group.add(m);
  wheels.push({ mesh: m, r });
}

// the driver, sitting: hard hat, bright vest, hands on the control handle. Smooth limbs, front is +z.
function driverParts(parts, x, ySeat, z, look = {}) {
  const skin = look.skin ?? 0xe0b184, vest = look.vest ?? 0xf26a1b, shirt = look.shirt ?? 0x3d5a80, pants = look.pants ?? 0x2f3a4f, hat = look.hat ?? 0xf4f1e8;
  const yH = ySeat + 0.1;                                                                        // hips
  parts.push({ geo: CAP(0.15, 0.3), color: vest, x, y: yH + 0.3, z: z - 0.03, rx: -0.08 });      // body
  parts.push({ geo: B(0.31, 0.05, 0.02), color: 0xf6e23c, x, y: yH + 0.33, z: z + 0.125 });      // bright band across the vest
  parts.push({ geo: C(0.05, 0.08, 10), color: skin, x, y: yH + 0.56, z: z - 0.04 });             // neck
  parts.push({ geo: S(0.125), color: skin, x, y: yH + 0.7, z: z - 0.03, sy: 1.06 });             // head
  for (const s of [-1, 1]) {
    parts.push({ geo: S(0.02), color: 0x1c140e, x: x + s * 0.045, y: yH + 0.72, z: z + 0.085 });                    // eyes
    parts.push({ geo: CAP(0.052, 0.24), color: shirt, x: x + s * 0.2, y: yH + 0.36, z: z + 0.07, rx: -0.75 });      // upper arm, reaching forward
    parts.push({ geo: CAP(0.045, 0.22), color: skin, x: x + s * 0.18, y: yH + 0.26, z: z + 0.3, rx: -1.25, ry: -s * 0.15 });
    parts.push({ geo: S(0.05), color: skin, x: x + s * 0.15, y: yH + 0.22, z: z + 0.43 });                          // hand
    parts.push({ geo: CAP(0.075, 0.3), color: pants, x: x + s * 0.1, y: yH + 0.02, z: z + 0.2, rx: Math.PI / 2 });  // thigh
    parts.push({ geo: CAP(0.062, 0.32), color: pants, x: x + s * 0.1, y: yH - 0.22, z: z + 0.42, rx: 0.12 });       // shin
    parts.push({ geo: CAP(0.06, 0.12), color: 0x3a2a1c, x: x + s * 0.1, y: yH - 0.44, z: z + 0.5, rx: Math.PI / 2 });   // boot
  }
  parts.push({ geo: B(0.07, 0.012, 0.02), color: 0x8a3f38, x, y: yH + 0.655, z: z + 0.09 });                        // mouth
  // hard hat: a dome with a brim
  parts.push({ geo: new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), color: hat, x, y: yH + 0.75, z: z - 0.03 });
  parts.push({ geo: C(0.165, 0.016, 16), color: hat, x, y: yH + 0.752, z: z });
  parts.push({ geo: B(0.03, 0.03, 0.26), color: hat, x, y: yH + 0.88, z: z - 0.03 });
}

// kind: 'patrol' (runs ahead, looking for anything wrong with the track) | 'fire' (follows, with a water trailer)
export function buildSpeeder(o = {}) {
  const fire = o.kind === 'fire';
  const color = o.color ?? (fire ? 0xd4301f : 0xf2b417), trim = 0x25282c, number = o.number;
  const group = new THREE.Group();
  const wheels = [], parts = [];
  const r = 0.2, yF = 0.36, half = 1.1;                 // wheel radius, top of the frame, half length of the car
  // --- frame: two long rails, cross members, a plank deck, lifting handles sticking out of each end ---
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.07, 0.09, half * 2), color: trim, x: s * 0.62, y: yF - 0.045 });
    parts.push({ geo: B(0.05, 0.12, half * 2), color: trim, x: s * 0.78, y: yF - 0.03 });
    for (const e of [-1, 1]) parts.push({ geo: C(0.02, 0.5, 8), color: 0xb9bec5, x: s * 0.56, y: yF - 0.03, z: e * (half + 0.2), rx: Math.PI / 2 });
    parts.push({ geo: B(0.1, 0.12, 0.2), color: 0x3a3e44, x: s * 0.66, y: r + 0.02, z: 0.62 });         // axle boxes
    parts.push({ geo: B(0.1, 0.12, 0.2), color: 0x3a3e44, x: s * 0.66, y: r + 0.02, z: -0.62 });
  }
  for (const zz of [-half + 0.04, -0.5, 0.5, half - 0.04]) parts.push({ geo: B(1.58, 0.07, 0.07), color: trim, y: yF - 0.04, z: zz });
  parts.push({ geo: B(1.58, 0.03, half * 2 - 0.02), color: 0x6b5236, y: yF + 0.012 });
  for (let k = -4; k <= 4; k++) parts.push({ geo: B(0.012, 0.032, half * 2 - 0.04), color: 0x4f3c27, x: k * 0.175, y: yF + 0.013 });
  // --- the engine box in the middle (the seat is its lid), a tool tray each side ---
  parts.push({ geo: B(0.62, 0.42, 1.0), color, y: yF + 0.23, z: -0.12 });
  parts.push({ geo: B(0.66, 0.06, 1.04), color: 0x2a2018, y: yF + 0.47, z: -0.12 });                    // seat cushion
  parts.push({ geo: B(0.62, 0.34, 0.06), color: 0x2a2018, y: yF + 0.66, z: -0.62, rx: 0.12 });           // seat back
  for (let k = 0; k < 5; k++) parts.push({ geo: B(0.02, 0.2, 0.03), color: 0x1a1c1f, x: 0.315, y: yF + 0.24, z: -0.42 + k * 0.12 });   // cooling slots
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.3, 0.1, 0.9), color: trim, x: s * 0.5, y: yF + 0.07, z: -0.1 });
    parts.push({ geo: B(0.3, 0.012, 0.9), color: 0x3a3e44, x: s * 0.5, y: yF + 0.125, z: -0.1 });
  }
  // tools in the trays: a shovel and a bar on one side, a fuel can and a jack on the other
  parts.push({ geo: C(0.015, 1.0, 6), color: 0x8a6a45, x: 0.52, y: yF + 0.15, z: -0.1, rx: Math.PI / 2 });
  parts.push({ geo: B(0.16, 0.012, 0.2), color: 0x8a9098, x: 0.52, y: yF + 0.15, z: 0.45 });
  parts.push({ geo: C(0.013, 0.95, 6), color: 0x3a3e44, x: 0.42, y: yF + 0.15, z: -0.12, rx: Math.PI / 2 });
  parts.push({ geo: B(0.18, 0.24, 0.26), color: 0xb3261e, x: -0.5, y: yF + 0.25, z: -0.34 });
  parts.push({ geo: C(0.02, 0.05, 8), color: 0x1a1c1f, x: -0.5, y: yF + 0.39, z: -0.28 });
  parts.push({ geo: B(0.12, 0.2, 0.12), color: 0x8a9098, x: -0.5, y: yF + 0.23, z: 0.1 });
  // --- the cab: sheet-metal sides to waist height behind an open doorway, a sloping front with a
  // two-pane windshield, a back wall with a window, a gently arched roof with a gutter all round ---
  const yR = yF + 1.66, HW = 0.8, lean = 0.1;                                                           // roof height, half width, how far the front leans back
  const zFront = (y) => half - 0.05 - (y - yF) * lean;
  parts.push({ geo: B(HW * 2, 0.6, 0.05), color, y: yF + 0.3, z: zFront(yF + 0.3), rx: -lean });         // front panel
  parts.push({ geo: B(HW * 2, 0.09, 0.03), color: 0x15171a, y: yF + 0.1, z: zFront(yF + 0.1) + 0.03, rx: -lean });   // bumper strip
  for (let k = -3; k <= 3; k++) parts.push({ geo: B(0.1, 0.085, 0.012), color: 0xf6e23c, x: k * 0.22, y: yF + 0.1, z: zFront(yF + 0.1) + 0.05, rz: 0.6 });
  for (const sx of [-1, 0, 1]) parts.push({ geo: B(0.05, 0.76, 0.05), color, x: sx * (HW - 0.025), y: yF + 0.96, z: zFront(yF + 0.96), rx: -lean });    // windshield posts
  parts.push({ geo: B(HW * 2, 0.06, 0.05), color, y: yF + 1.34, z: zFront(yF + 1.34), rx: -lean });      // header over the glass
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.035, 0.58, 1.02), color, x: s * HW, y: yF + 0.29, z: -half + 0.55 });          // side sheet, back half
    parts.push({ geo: B(0.045, 0.045, 1.02), color: trim, x: s * HW, y: yF + 0.6, z: -half + 0.55 });
    parts.push({ geo: B(0.035, 0.58, 0.26), color, x: s * HW, y: yF + 0.29, z: half - 0.2 });            // and a short piece by the front
    parts.push({ geo: B(0.05, 1.62, 0.05), color, x: s * (HW - 0.025), y: yF + 0.83, z: -half + 0.05 }); // rear corner posts
    parts.push({ geo: B(0.05, 1.06, 0.05), color, x: s * (HW - 0.025), y: yF + 1.1, z: 0.08 });          // door post
    parts.push({ geo: C(0.016, 0.5, 6), color: 0xd9dde2, x: s * (HW + 0.03), y: yF + 0.72, z: 0.08 });   // grab handle by the doorway
    parts.push({ geo: B(0.06, 0.03, 0.34), color: trim, x: s * (HW + 0.02), y: yF - 0.12, z: 0.42 });    // step
    for (const dz of [-0.14, 0.14]) parts.push({ geo: B(0.03, 0.16, 0.03), color: trim, x: s * (HW + 0.02), y: yF - 0.05, z: 0.42 + dz });
    // a red flag in its holder on each front corner
    parts.push({ geo: C(0.01, 0.5, 6), color: 0x8a6a45, x: s * (HW + 0.04), y: yF + 0.85, z: half - 0.2, rz: -s * 0.35 });
    parts.push({ geo: B(0.24, 0.17, 0.008), color: 0xd6281e, x: s * (HW + 0.24), y: yF + 0.98, z: half - 0.2, rz: -s * 0.35 });
  }
  parts.push({ geo: B(HW * 2, 0.62, 0.04), color, y: yF + 0.31, z: -half + 0.05 });                      // back wall
  parts.push({ geo: B(HW * 2, 0.5, 0.04), color, y: yF + 1.4, z: -half + 0.05 });
  for (const sx of [-1, 1]) parts.push({ geo: B(0.3, 0.56, 0.04), color, x: sx * (HW - 0.15), y: yF + 0.9, z: -half + 0.05 });
  // the roof: arched across the car, a gutter rail along each edge, the ceiling under it
  {
    const prof = [[HW + 0.1, yR - 0.03], [HW - 0.1, yR + 0.035], [0.4, yR + 0.075], [0, yR + 0.085], [-0.4, yR + 0.075], [-HW + 0.1, yR + 0.035], [-HW - 0.1, yR - 0.03]];
    parts.push({ geo: sweepGeo(prof, -half - 0.12, half + 0.14, new THREE.Vector3(0, 1, 0)), color: 0xe9ebee });
    parts.push({ geo: B(HW * 2 + 0.2, 0.03, half * 2 + 0.26), color: 0xcfd3d8, y: yR - 0.045, z: 0.01 });
    for (const sx of [-1, 1]) parts.push({ geo: B(0.03, 0.05, half * 2 + 0.26), color: 0xb9bec5, x: sx * (HW + 0.1), y: yR - 0.03, z: 0.01 });
    for (const e of [-1, 1]) parts.push({ geo: B(HW * 2 + 0.2, 0.09, 0.03), color: 0xe9ebee, y: yR + 0.0, z: e > 0 ? half + 0.14 : -half - 0.12 });
  }
  for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.4, 0.02), color: 0x15171a, x: s * 0.36, y: yF + 0.92, z: zFront(yF + 0.92) + 0.04, rx: -lean, rz: s * 0.35 });   // wipers
  // lamps: headlight and a red marker each end, an amber beacon on the roof
  parts.push({ geo: C(0.085, 0.07, 14), color: 0xfff6cc, y: yF + 0.36, z: half - 0.04, rx: Math.PI / 2 });
  parts.push({ geo: C(0.105, 0.08, 14), color: 0xb9bec5, y: yF + 0.36, z: half - 0.07, rx: Math.PI / 2 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.04, 0.04, 10), color: 0xd6281e, x: s * 0.5, y: yF + 0.3, z: -half + 0.035, rx: Math.PI / 2 });
  parts.push({ geo: C(0.06, 0.05, 12), color: 0x2a2c30, y: yR + 0.1, z: 0.2 });
  parts.push({ geo: new THREE.SphereGeometry(0.065, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xf29a1c, y: yR + 0.12, z: 0.2, sy: 1.3 });
  parts.push({ geo: C(0.01, 0.6, 6), color: 0x15171a, x: -0.5, y: yR + 0.3, z: -0.6 });                  // radio whip
  // the control handle and the brake lever in front of the seat
  parts.push({ geo: C(0.015, 0.5, 6), color: 0x15171a, x: 0.0, y: yF + 0.6, z: 0.5, rx: 0.5 });
  parts.push({ geo: S(0.03), color: 0x15171a, y: yF + 0.82, z: 0.38 });
  parts.push({ geo: C(0.015, 0.6, 6), color: 0xb3261e, x: 0.38, y: yF + 0.42, z: 0.2, rx: -0.3 });
  // road number on a plate at the front
  if (number) { parts.push({ geo: B(0.3, 0.16, 0.012), color: 0x15171a, x: -0.45, y: yF + 0.4, z: half - 0.05 }); }
  driverParts(parts, 0, yF + 0.5, -0.2, o.driver);

  let length = half * 2, bogie = 1.24;
  wheelSet(group, wheels, 0.62, r);
  wheelSet(group, wheels, -0.62, r);
  if (fire) {
    // the water trailer: a tank on a tiny two-axle cart, a hand pump and a coil of hose, coupled close behind
    const z0 = -half - 1.15;
    for (const s of [-1, 1]) parts.push({ geo: B(0.07, 0.08, 1.7), color: trim, x: s * 0.6, y: yF - 0.04, z: z0 });
    parts.push({ geo: B(1.3, 0.03, 1.7), color: 0x6b5236, y: yF + 0.012, z: z0 });
    parts.push({ geo: C(0.42, 1.25, 18), color: 0xe9ebee, y: yF + 0.47, z: z0 - 0.08, rx: Math.PI / 2 });
    for (const k of [-0.4, 0.4]) parts.push({ geo: C(0.428, 0.06, 18), color: color, y: yF + 0.47, z: z0 - 0.08 + k, rx: Math.PI / 2 });
    parts.push({ geo: C(0.08, 0.06, 10), color: 0x2a2c30, y: yF + 0.9, z: z0 - 0.08 });
    parts.push({ geo: new THREE.TorusGeometry(0.2, 0.04, 8, 16), color: 0x2f6b3a, x: 0.0, y: yF + 0.24, z: z0 + 0.72, ry: Math.PI / 2 });    // hose
    parts.push({ geo: C(0.02, 0.5, 6), color: 0xb3261e, x: 0.45, y: yF + 0.3, z: z0 + 0.7, rx: 0.4 });                                     // pump handle
    parts.push({ geo: B(0.05, 0.05, 0.36), color: trim, y: yF - 0.04, z: -half - 0.14 });                                                  // drawbar
    wheelSet(group, wheels, z0 + 0.5, r);
    wheelSet(group, wheels, z0 - 0.5, r);
    length = half * 2 + 2.0; bogie = 2.4;
    group.userData.trailer = true;
  }
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  const glass = new THREE.Mesh(B(1.52, 0.7, 0.02), COACH_GLASS);                // the windshield, leaning back with the front
  glass.position.set(0, yF + 0.96, half - 0.05 - 0.96 * 0.1); glass.rotation.x = -0.1;
  body.add(glass);
  const back = new THREE.Mesh(B(0.98, 0.54, 0.02), COACH_GLASS);                // the back window
  back.position.set(0, yF + 0.9, -half + 0.05);
  body.add(back);
  if (fire) body.position.z = 1.0;                       // keep the car and its trailer centred on the pair
  group.add(body);
  if (fire) for (const w of wheels) w.mesh.position.z += 1.0;
  return { group, wheels, length, bogieSpacing: bogie, topY: yF + 1.8, isLoco: true, isSpeeder: true, smokeType: 'none', cabPos: new THREE.Vector3(0, 1.4, 0) };
}
