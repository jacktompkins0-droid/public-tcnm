// goose.js — the Rio Grande Southern's "Galloping Goose" (No. 5 as rebuilt with a Wayne bus body).
//
// A home-made railbus: a motor-car hood and radiator with a little pilot under it, a bus body for the passengers,
// and a freight box hinged on behind, the whole thing on three small trucks (the middle one driven) and painted
// aluminium. Sizes are the real one's, a little under 14 m long in life and 10 m here like the model it replaces.
import * as THREE from 'three';
import { addRealBogie, couplerParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { sweepGeo } from './coachkit.js';
import { strut, label, lettering } from './steamer.js';

const ALU = 0xc9cdd2, ALU_DK = 0xa7acb3, IRON = 0x1b1c1f, IRON2 = 0x2a2c30, GLASS = 0x0d151c, LAMP = 0xfff6cc, STEEL = 0x8a9098, RED = 0xb3261e;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);

// a body section: upright sides, tumble-home into an arched roof; closed at both ends
function shell(parts, { hw, y0, yEave, yRoof, z0, z1, color, roof }) {
  const inside = new THREE.Vector3(0, (y0 + yEave) / 2, (z0 + z1) / 2);
  const arc = [];
  for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; arc.push([hw * Math.cos(a), yEave + (yRoof - yEave) * Math.pow(Math.sin(a), 0.6)]); }
  parts.push({ geo: sweepGeo(arc, z0, z1, inside), color: roof });
  for (const s of [1, -1]) parts.push({ geo: sweepGeo([[s * hw, y0], [s * hw, yEave]], z0, z1, inside, true), color });
  const end = new THREE.Shape([[-hw, y0], [hw, y0], ...arc].map(([x, y]) => new THREE.Vector2(x, y)));
  parts.push({ geo: new THREE.ShapeGeometry(end), color, z: z1 });
  parts.push({ geo: new THREE.ShapeGeometry(end), color, z: z0, ry: Math.PI });
  parts.push({ geo: B(hw * 2, 0.06, z1 - z0), color: IRON2, y: y0, z: (z0 + z1) / 2 });
}

export function buildGoose() {
  const group = new THREE.Group();
  const wheels = [], parts = [];
  const Y0 = 1.02;                                              // floor
  // ---- frames: the bus half and the freight half, joined by a pin over the middle truck ----
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.1, 0.22, 5.4), color: IRON, x: s * 0.55, y: 0.86, z: 2.0 });
    parts.push({ geo: B(0.1, 0.22, 4.6), color: IRON, x: s * 0.6, y: 0.86, z: -2.55 });
  }
  parts.push({ geo: C(0.16, 0.2, 12), color: IRON2, y: 0.9, z: -0.35 });

  // ---- hood: a tapered motor-car bonnet with a tall radiator, mudguards and lamps ----
  const zH0 = 3.25, zH1 = 4.55;
  {
    const inside = new THREE.Vector3(0, 1.5, 3.9);
    const sec = (w, h) => { const p = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; p.push([w * Math.cos(a) * (0.9 + 0.1 * Math.abs(Math.cos(a))), Y0 + 0.05 + h * (0.55 + 0.45 * Math.pow(Math.sin(a), 0.5))]); } return [[w, Y0 - 0.1], ...p, [-w, Y0 - 0.1]]; };
    const a = sec(0.62, 0.98), b = sec(0.5, 0.9), pos = [], idx = [];
    a.forEach(([x, y], i) => { pos.push(x, y, zH0, b[i][0], b[i][1], zH1); });
    for (let i = 0; i + 1 < a.length; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    // face outward
    const P = g.attributes.position, ix = g.index.array, va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
    for (let i = 0; i < ix.length; i += 3) { va.fromBufferAttribute(P, ix[i]); vb.fromBufferAttribute(P, ix[i + 1]); vc.fromBufferAttribute(P, ix[i + 2]); n.subVectors(vb, va).cross(m.subVectors(vc, va)); m.addVectors(va, vb).add(vc).multiplyScalar(1 / 3).sub(inside); if (n.dot(m) < 0) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
    g.computeVertexNormals();
    parts.push({ geo: g, color: ALU });
    // radiator shell and core, cap, the hood's side louvres and centre hinge
    const rad = new THREE.Shape(b.map(([x, y]) => new THREE.Vector2(x * 1.04, Y0 - 0.1 + (y - Y0 + 0.1) * 1.03)));
    parts.push({ geo: new THREE.ExtrudeGeometry(rad, { depth: 0.1, bevelEnabled: false }), color: ALU_DK, z: zH1 - 0.02 });
    parts.push({ geo: B(0.74, 0.78, 0.03), color: 0x1a1d21, y: Y0 + 0.47, z: zH1 + 0.085 });
    for (let k = -3; k <= 3; k++) parts.push({ geo: B(0.02, 0.76, 0.02), color: 0x6c7076, x: k * 0.1, y: Y0 + 0.47, z: zH1 + 0.1 });
    parts.push({ geo: C(0.05, 0.08, 10), color: STEEL, y: Y0 + 1.0, z: zH1 + 0.03 });
    parts.push({ geo: B(0.03, 0.02, zH1 - zH0), color: STEEL, y: Y0 + 0.99, z: (zH0 + zH1) / 2, rx: 0.06 });
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) parts.push({ geo: B(0.02, 0.34, 0.03), color: ALU_DK, x: s * (0.6 - k * 0.011), y: Y0 + 0.42, z: zH0 + 0.2 + k * 0.11 });
    for (const s of [-1, 1]) {
      // mudguard over the leading truck, headlamp on a stalk
      const mg = []; for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; mg.push([Math.cos(t) * 0.62, Math.sin(t) * 0.26]); }
      for (let i = 0; i + 1 < mg.length; i++) strut(parts, [s * 0.92, Y0 - 0.12 + mg[i][1], 3.95 + mg[i][0]], [s * 0.92, Y0 - 0.12 + mg[i + 1][1], 3.95 + mg[i + 1][0]], 0.34, 0.03, IRON);
      parts.push({ geo: C(0.02, 0.3, 6), color: IRON2, x: s * 0.72, y: Y0 + 0.5, z: zH1 - 0.1 });
      parts.push({ geo: new THREE.SphereGeometry(0.15, 14, 10), color: ALU_DK, x: s * 0.72, y: Y0 + 0.72, z: zH1 - 0.12, sz: 1.2 });
      parts.push({ geo: C(0.13, 0.03, 14), color: LAMP, x: s * 0.72, y: Y0 + 0.72, z: zH1 + 0.04, rx: Math.PI / 2 });
      parts.push({ geo: B(0.3, 0.04, 2.4), color: IRON, x: s * 1.0, y: 0.62, z: 2.4 });                 // running board / step
    }
    // the little wedge pilot, the bell on the hood, the horn
    for (let i = -5; i <= 5; i++) { const t = i / 5; strut(parts, [t * 0.9, 0.82, zH1 + 0.12 + 0.06 * (1 - Math.abs(t))], [t * 0.86, 0.2, zH1 + 0.16 + 0.42 * (1 - Math.abs(t))], 0.045, 0.03, IRON); }
    for (const s of [-1, 1]) { strut(parts, [s * 0.86, 0.2, zH1 + 0.16], [0, 0.2, zH1 + 0.58], 0.06, 0.07, IRON); strut(parts, [s * 0.9, 0.82, zH1 + 0.12], [0, 0.82, zH1 + 0.18], 0.06, 0.09, IRON); }
    parts.push({ geo: B(1.9, 0.2, 0.14), color: IRON, y: 0.88, z: zH1 + 0.05 });
    parts.push({ geo: new THREE.LatheGeometry([[0.13, 0], [0.11, 0.03], [0.08, 0.1], [0.06, 0.17], [0.0001, 0.19]].map(([r, y]) => new THREE.Vector2(r, y)), 12), color: 0xb9982f, x: 0.3, y: Y0 + 1.05, z: 3.75 });
    parts.push({ geo: new THREE.CylinderGeometry(0.03, 0.08, 0.36, 10), color: STEEL, x: -0.34, y: Y0 + 1.06, z: 3.7, rx: Math.PI / 2 });
    parts.push({ geo: C(0.035, 0.7, 8), color: IRON2, x: -0.7, y: 0.75, z: 3.2, rx: Math.PI / 2 });       // exhaust pipe
  }

  // ---- bus body: windscreen, door, a row of windows ----
  const bz0 = -0.3, bz1 = 3.3, bhw = 1.12, bEave = 2.72, bRoof = 3.02;
  shell(parts, { hw: bhw, y0: Y0, yEave: bEave, yRoof: bRoof, z0: bz0, z1: bz1, color: ALU, roof: ALU_DK });
  for (const s of [-1, 1]) {                                     // windscreen: two panes, a centre post, a visor
    parts.push({ geo: B(0.92, 0.66, 0.04), color: GLASS, x: s * 0.52, y: 2.3, z: bz1 + 0.012 });
    parts.push({ geo: B(0.03, 0.4, 0.03), color: IRON, x: s * 0.4, y: 2.22, z: bz1 + 0.05, rz: s * 0.5 });
  }
  parts.push({ geo: B(2.2, 0.04, 0.3), color: ALU_DK, y: 2.68, z: bz1 + 0.14, rx: 0.25 });
  parts.push({ geo: C(0.12, 0.14, 14), color: ALU_DK, y: bRoof + 0.02, z: bz1 - 0.12, rx: Math.PI / 2 });   // roof headlight
  parts.push({ geo: C(0.1, 0.03, 14), color: LAMP, y: bRoof + 0.02, z: bz1 - 0.04, rx: Math.PI / 2 });
  for (const s of [-1, 1]) {
    const x = s * (bhw + 0.012);
    parts.push({ geo: B(0.03, 1.72, 0.74), color: ALU_DK, x, y: Y0 + 0.92, z: 2.78 });                     // door
    parts.push({ geo: B(0.04, 0.6, 0.54), color: GLASS, x, y: 2.3, z: 2.78 });
    parts.push({ geo: C(0.015, 0.5, 6), color: STEEL, x: x + s * 0.03, y: 1.75, z: 2.36 });
    for (let k = 0; k < 4; k++) {
      const z = 1.92 - k * 0.68;
      parts.push({ geo: B(0.04, 0.58, 0.56), color: GLASS, x, y: 2.3, z });
      for (const e of [-1, 1]) parts.push({ geo: B(0.045, 0.03, 0.6), color: ALU_DK, x, y: 2.3 + e * 0.3, z });
    }
    parts.push({ geo: B(0.03, 0.05, bz1 - bz0), color: ALU_DK, x, y: 1.9, z: (bz0 + bz1) / 2 });           // belt rail
    parts.push({ geo: B(0.03, 0.04, bz1 - bz0), color: RED, x, y: 1.82, z: (bz0 + bz1) / 2 });             // the red line
    parts.push({ geo: B(0.02, 0.34, 0.04), color: IRON, x: s * (bhw + 0.14), y: 2.36, z: bz1 - 0.05 });    // mirror
    parts.push({ geo: B(0.14, 0.02, 0.02), color: IRON, x: s * (bhw + 0.07), y: 2.5, z: bz1 - 0.05 });
  }
  parts.push({ geo: B(bhw * 2 - 0.1, 1.5, bz1 - bz0 - 0.1), color: 0x14171b, y: 1.85, z: (bz0 + bz1) / 2 });   // dark inside

  // ---- freight box: plank sides, a sliding door each side, a roof walk ----
  const fz0 = -4.7, fz1 = -0.5, fhw = 1.2, fEave = 2.86, fRoof = 3.14;
  shell(parts, { hw: fhw, y0: Y0, yEave: fEave, yRoof: fRoof, z0: fz0, z1: fz1, color: ALU, roof: ALU_DK });
  for (const s of [-1, 1]) {
    const x = s * (fhw + 0.012);
    for (let z = fz0 + 0.3; z < fz1; z += 0.3) parts.push({ geo: B(0.012, fEave - Y0 - 0.1, 0.012), color: ALU_DK, x, y: (fEave + Y0) / 2, z });   // plank seams
    parts.push({ geo: B(0.05, fEave - Y0 - 0.25, 1.3), color: ALU, x: x + s * 0.02, y: (fEave + Y0) / 2 - 0.03, z: -1.5 });                           // door
    parts.push({ geo: B(0.04, 0.05, 2.7), color: IRON2, x: x + s * 0.03, y: fEave - 0.12, z: -1.9 });                                                   // its track
    parts.push({ geo: B(0.04, 0.2, 0.05), color: IRON2, x: x + s * 0.05, y: 1.9, z: -1.0 });
    parts.push({ geo: B(0.03, 0.04, fz1 - fz0), color: RED, x, y: 1.82, z: (fz0 + fz1) / 2 });
    for (let k = 0; k < 4; k++) parts.push({ geo: B(0.03, 0.03, 0.4), color: IRON2, x: x + s * 0.02, y: 1.5 + k * 0.36, z: fz0 + 0.3 });                 // ladder at the back corner
  }
  parts.push({ geo: B(0.5, 0.04, fz1 - fz0 - 0.4), color: 0x6a5a48, y: fRoof + 0.03, z: (fz0 + fz1) / 2 });
  // canvas bellows between the two halves; tail lamp, coupler
  parts.push({ geo: B(1.7, 1.6, fz1 - bz0 + 0.3), color: 0x2a2c30, y: 1.9, z: (fz1 + bz0) / 2 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.06, 0.05, 10), color: RED, x: s * 0.9, y: 1.4, z: fz0 - 0.03, rx: Math.PI / 2 });
  couplerParts(parts, 4.72, 1, { y: 0.92 });
  couplerParts(parts, -4.82, -1, { y: 0.92 });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  // lettering as on the real car
  for (const s of [-1, 1]) {
    const t = lettering('RIO GRANDE SOUTHERN', '#15171a', 2.1, 0.2);
    t.position.set(s * (fhw + 0.05), 2.42, -3.2); t.rotation.y = s * Math.PI / 2; group.add(t);
    const n = label('5', '#15171a', 0.5, 0.3);
    n.position.set(s * (bhw + 0.03), 1.5, 1.0); n.rotation.y = s * Math.PI / 2; group.add(n);
    const gg = lettering('GALLOPING GOOSE', '#b3261e', 1.5, 0.15);
    gg.position.set(s * (fhw + 0.05), 1.55, -3.2); gg.rotation.y = s * Math.PI / 2; group.add(gg);
  }

  addRealBogie(group, wheels, 3.95, 0.3, { style: 'freight', wheelbase: 1.1 });
  addRealBogie(group, wheels, 0.2, 0.34, { style: 'freight', wheelbase: 1.3 });
  addRealBogie(group, wheels, -3.3, 0.3, { style: 'freight', wheelbase: 1.2 });
  return {
    group, wheels, length: 10, bogieSpacing: 6.8, topY: 3.3,
    stack: new THREE.Vector3(-0.7, 0.8, 2.9), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.5, 2.7),
  };
}
