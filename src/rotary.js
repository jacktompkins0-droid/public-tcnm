// rotary.js — a steam rotary snowplow of the Colorado narrow gauge (the Rio Grande's "OY" is the model).
//
// A wooden car body with a boiler and engine inside it (so it has its own stack, dome and whistle on the roof),
// and on the front a square hood round a great bladed wheel that cuts the drift and throws it out of a chute on
// top. It does not move itself: an engine pushes it. The wheel turns as the train moves.
import * as THREE from 'three';
import { addRealBogie, couplerParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { sweepGeo } from './coachkit.js';
import { strut, turned, lettering, label } from './steamer.js';

const IRON = 0x1b1c1f, IRON2 = 0x2a2c30, GLASS = 0x0d151c, STEEL = 0x8a9098, BRASS = 0xb9982f, LAMP = 0xfff6cc;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);
let wheelGeo = null;
// the cutting wheel, axis along local x: a hub, ten scoop blades set at an angle, a rim
function cutter() {
  if (wheelGeo) return wheelGeo;
  const p = [], Rw = 1.36;
  p.push({ geo: C(0.3, 0.5, 14), color: 0x3a3c40, rz: Math.PI / 2 });
  p.push({ geo: new THREE.ConeGeometry(0.3, 0.4, 14), color: 0x3a3c40, x: 0.42, rz: -Math.PI / 2 });
  p.push({ geo: new THREE.CylinderGeometry(Rw, Rw, 0.34, 28, 1, true), color: 0x8a1f1a, rz: Math.PI / 2 });
  p.push({ geo: C(Rw - 0.02, 0.04, 28), color: 0x26282c, x: -0.16, rz: Math.PI / 2 });
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, g = new THREE.BoxGeometry(0.05, Rw - 0.3, 0.42);
    g.translate(0, (Rw + 0.3) / 2, 0); g.rotateY(0.9); g.rotateX(a);                 // a blade from hub to rim, twisted to scoop
    p.push({ geo: g, color: i % 2 ? 0xb3261e : 0x9a201a, x: 0.02 });
  }
  return (wheelGeo = mergeParts(p));
}

export function buildPlow() {
  const group = new THREE.Group();
  const wheels = [], parts = [];
  const RED = 0x7a2a22, ROOF = 0x2a2c30, HW = 1.3, Y0 = 1.17, yEave = 3.25, yRoof = 3.6, z0 = -3.75, z1 = 1.35;
  const inside = new THREE.Vector3(0, 2.2, -1.2);
  parts.push({ geo: B(2.4, 0.3, 7.6), color: IRON, y: 1.02 });
  // ---- the car body: plank sides, windows, doors, an arched roof ----
  for (const s of [1, -1]) {
    parts.push({ geo: sweepGeo([[s * HW, Y0], [s * HW, yEave]], z0, z1, inside, true), color: RED });
    const x = s * (HW + 0.012);
    for (let z = z0 + 0.25; z < z1; z += 0.25) parts.push({ geo: B(0.012, yEave - Y0, 0.012), color: 0x561c17, x, y: (yEave + Y0) / 2, z });
    for (const z of [-2.7, -1.5, 0.5]) {
      parts.push({ geo: B(0.04, 0.7, 0.62), color: GLASS, x, y: 2.55, z });
      for (const e of [-1, 1]) { parts.push({ geo: B(0.05, 0.05, 0.72), color: 0xe6dfcc, x, y: 2.55 + e * 0.36, z }); parts.push({ geo: B(0.05, 0.74, 0.05), color: 0xe6dfcc, x, y: 2.55, z: z + e * 0.33 }); }
    }
    parts.push({ geo: B(0.05, 1.9, 0.8), color: 0x6a241d, x: x + s * 0.01, y: Y0 + 0.98, z: -0.5 });       // side door
    parts.push({ geo: B(0.04, 0.4, 0.4), color: GLASS, x: x + s * 0.02, y: 2.6, z: -0.5 });
    for (let i = 0; i < 3; i++) parts.push({ geo: B(0.36, 0.04, 0.7), color: STEEL, x: s * (HW + 0.05), y: 1.0 - i * 0.27, z: -0.5 });
    parts.push({ geo: C(0.016, 1.2, 6), color: STEEL, x: s * (HW + 0.05), y: 2.0, z: -0.02 });
    parts.push({ geo: B(0.03, 0.1, z1 - z0), color: 0xe6dfcc, x, y: 1.95, z: (z0 + z1) / 2 });              // the white line
  }
  {
    const arc = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([(HW + 0.12) * Math.cos(a), yEave + (yRoof - yEave) * Math.pow(Math.sin(a), 0.7)]); }
    parts.push({ geo: sweepGeo(arc, z0 - 0.15, z1 + 0.1, inside), color: ROOF });
    const end = new THREE.Shape([[-HW, Y0], [HW, Y0], ...arc.map(([x, y]) => [x * HW / (HW + 0.12), y])].map(([x, y]) => new THREE.Vector2(x, y)));
    parts.push({ geo: new THREE.ShapeGeometry(end), color: RED, z: z1 });
    parts.push({ geo: new THREE.ShapeGeometry(end), color: RED, z: z0, ry: Math.PI });
  }
  parts.push({ geo: B(0.8, 1.9, 0.05), color: 0x6a241d, y: Y0 + 0.98, z: z0 - 0.02 });                      // end door
  parts.push({ geo: B(0.4, 0.4, 0.06), color: GLASS, y: 2.6, z: z0 - 0.03 });
  parts.push({ geo: B(HW * 2 - 0.1, 1.9, z1 - z0 - 0.1), color: 0x121417, y: 2.2, z: (z0 + z1) / 2 });      // dark inside
  // lookout windows over the hood, either side
  for (const s of [-1, 1]) { parts.push({ geo: B(0.7, 0.5, 0.05), color: GLASS, x: s * 0.72, y: 3.0, z: z1 + 0.012 }); parts.push({ geo: B(0.78, 0.05, 0.06), color: 0xe6dfcc, x: s * 0.72, y: 2.73, z: z1 + 0.02 }); }
  // on the roof: the boiler's stack, steam dome with safety valves, whistle, bell, headlight
  turned(parts, [[0.36, 0], [0.28, 0.06], [0.24, 0.2], [0.23, 0.9], [0.29, 0.95], [0.29, 1.0], [0.19, 1.0], [0.19, 0.7]], IRON, yRoof - 0.06, -0.9, 18);
  { const r = 0.34, h = 0.3, pts = [[r + 0.13, 0], [r + 0.04, 0.06], [r, 0.14], [r, h]]; for (let j = 1; j <= 6; j++) { const a = j / 6 * Math.PI / 2; pts.push([r * Math.cos(a), h + r * 0.7 * Math.sin(a)]); } turned(parts, pts, IRON, yRoof - 0.08, -2.3, 18); }
  for (const kx of [-0.1, 0.1]) parts.push({ geo: C(0.045, 0.2, 8), color: BRASS, x: kx, y: yRoof + 0.55, z: -2.3 });
  parts.push({ geo: C(0.045, 0.34, 8), color: BRASS, x: 0.5, y: yRoof + 0.1, z: -1.6 });
  turned(parts, [[0.16, 0], [0.14, 0.03], [0.1, 0.1], [0.08, 0.2], [0.0001, 0.27]], BRASS, yRoof + 0.14, 0.1, 14);
  for (const s of [-1, 1]) strut(parts, [s * 0.24, yRoof - 0.05, 0.1], [s * 0.2, yRoof + 0.4, 0.1], 0.04, 0.04, IRON2);
  parts.push({ geo: C(0.016, 0.44, 6), color: IRON2, y: yRoof + 0.4, z: 0.1, rz: Math.PI / 2 });
  parts.push({ geo: C(0.2, 0.34, 16), color: IRON, y: yRoof + 0.2, z: z1 - 0.2, rx: Math.PI / 2 });
  parts.push({ geo: C(0.165, 0.04, 16), color: LAMP, y: yRoof + 0.2, z: z1 - 0.02, rx: Math.PI / 2 });
  parts.push({ geo: B(0.4, 0.06, 0.4), color: IRON, y: yRoof + 0.0, z: z1 - 0.2 });

  // ---- the hood round the wheel: square in front with rounded corners, drawn in to the body behind ----
  const zW = 3.25, HH = 1.6, yC = 1.95, zF = 3.55;                 // wheel plane, half size of the opening, centre height, front lip
  {
    const sq = (h, rc) => { const p = []; for (let q = 0; q < 4; q++) for (let i = 0; i <= 4; i++) { const a = q * Math.PI / 2 + i / 4 * Math.PI / 2; p.push([Math.sign(Math.cos(a) || 1) * (h - rc) + Math.cos(a) * rc, Math.sign(Math.sin(a) || 1) * (h - rc) + Math.sin(a) * rc]); } p.push(p[0]); return p; };
    const front = sq(HH, 0.5), back = sq(1.22, 0.3), pos = [], idx = [];
    front.forEach(([x, y], i) => { pos.push(back[i][0], yC + 0.25 + back[i][1] * 0.82, z1, x, yC + y, zW - 0.3, x, yC + y, zF); });
    for (let i = 0; i + 1 < front.length; i++) { const k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const gi = g.clone(); gi.index.array.reverse(); gi.computeVertexNormals();                                 // the inside face
    parts.push({ geo: g.toNonIndexed(), color: IRON }); parts.push({ geo: gi.toNonIndexed(), color: 0x26282c });
    parts.push({ geo: C(1.5, 0.05, 28), color: 0x1f2124, y: yC, z: zW - 0.32, rx: Math.PI / 2 });              // the back plate behind the wheel
    // the chute on top that throws the snow to one side, and its hood
    strut(parts, [0, yC + HH - 0.05, zW - 0.05], [0.25, yC + HH + 0.55, zW - 0.05], 1.0, 0.5, IRON);
    parts.push({ geo: B(1.2, 0.06, 0.62), color: IRON, x: 0.75, y: yC + HH + 0.72, z: zW - 0.05, rz: -0.5 });
    // side wings, flanger blades down at the rails, stays back to the body
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.06, 2.4, 0.7), color: IRON, x: s * (HH + 0.16), y: yC - 0.1, z: zF - 0.15, ry: -s * 0.5 });
      parts.push({ geo: B(0.9, 0.3, 0.06), color: IRON2, x: s * 0.62, y: 0.2, z: zF - 0.2, ry: s * 0.35 });
      strut(parts, [s * 1.25, yEave - 0.2, z1 - 0.2], [s * (HH - 0.2), yC + HH - 0.1, zW - 0.4], 0.03, null, IRON2);
    }
  }
  couplerParts(parts, 3.75, 1, { y: 0.92 });
  couplerParts(parts, -3.95, -1, { y: 0.92 });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  // the wheel, turning
  {
    const hold = new THREE.Group();
    hold.position.set(0, yC, zW);
    hold.rotation.y = -Math.PI / 2;                                // local x -> forward
    const m = new THREE.Mesh(cutter(), TRAIN_MAT);
    m.castShadow = true;
    hold.add(m); group.add(hold);
    wheels.push({ mesh: m, r: 0.55 });
  }
  for (const s of [-1, 1]) {
    const t = lettering('ROTARY', '#e6dfcc', 4.2, 0.39); t.position.set(s * (HW + 0.03), 1.55, -2.1); t.rotation.y = s * Math.PI / 2; group.add(t);
    const n = label('OY', '#e6dfcc', 0.9, 0.34); n.position.set(s * (HW + 0.03), 1.55, 0.55); n.rotation.y = s * Math.PI / 2; group.add(n);
  }
  addRealBogie(group, wheels, 2.4, 0.36, { style: 'freight', wheelbase: 1.5 });
  addRealBogie(group, wheels, -2.4, 0.36, { style: 'freight', wheelbase: 1.5 });
  return { group, wheels, length: 8, bogieSpacing: 4.8, topY: 4.6 };
}
