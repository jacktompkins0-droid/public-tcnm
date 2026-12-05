// gfx/flyingcar.js — a two-seat electric "flying car" (an eVTOL air taxi) for show: a smooth teardrop cabin with a
// bubble canopy, four ducted fans on short booms, a V tail, landing skids. About the size of the real ones shown at
// motor shows: 5.6 m long, 5.2 m across the fans, 1.9 m tall on its skids. Display only: it never flies.
// buildFlyingCar({ body, accent }) -> { group, props: [Object3D], length, width, height }. Nose to +z, skids on y = 0.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x14202c, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.62, clearcoat: 1, depthWrite: false });
const LAMP = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// the cabin's side outline, nose (+z) to tail: [z, radius]
const PROFILE = [[2.75, 0.0], [2.68, 0.28], [2.5, 0.52], [2.1, 0.74], [1.5, 0.86], [0.6, 0.9], [-0.4, 0.86], [-1.3, 0.7], [-2.1, 0.42], [-2.75, 0.16], [-2.85, 0.0]];

function hull(rx, ry) {
  const pts = PROFILE.map(([z, r]) => new THREE.Vector2(Math.max(r, 0.001), z));
  const g = new THREE.LatheGeometry(pts, 32);           // round the y axis: lay it along z, then flatten
  g.rotateX(Math.PI / 2); g.scale(rx, ry, 1);
  return g;
}

export function buildFlyingCar({ body = 0xf4f5f7, accent = 0x1b6fd8 } = {}) {
  const group = new THREE.Group(), parts = [], lamps = [];
  const SKID = 0.55;                                    // the cabin's belly is this far above the ground
  const cy = SKID + 0.62;                               // the cabin's middle
  parts.push({ geo: hull(1.0, 0.72), color: body, x: 0, y: cy, z: 0 });
  // a coloured band low along each side, the seam line, and the step
  parts.push({ geo: hull(1.012, 0.25), color: accent, x: 0, y: cy - 0.3, z: -0.05 });
  // the bubble canopy over the two seats (front and back, like a glider)
  const can = new THREE.SphereGeometry(0.7, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2); can.scale(0.92, 0.75, 2.2);
  const glass = new THREE.Mesh(can, GLASS); glass.position.set(0, cy + 0.28, 0.7); glass.renderOrder = 2; group.add(glass);
  parts.push({ geo: new THREE.TorusGeometry(0.66, 0.035, 8, 40), color: 0x2b2d31, x: 0, y: cy + 0.3, z: 0.7, rx: Math.PI / 2, sx: 0.98, sy: 2.25 });
  // seats seen through the glass
  for (const z of [1.15, 0.15]) { parts.push({ geo: new THREE.BoxGeometry(0.62, 0.12, 0.55), color: 0x2b2f36, x: 0, y: cy + 0.05, z }, { geo: new THREE.BoxGeometry(0.62, 0.7, 0.12), color: 0x2b2f36, x: 0, y: cy + 0.38, z: z - 0.3, rx: -0.15 }); }
  // the V tail
  for (const s of [-1, 1]) {
    const fin = new THREE.BoxGeometry(0.05, 0.9, 0.7); fin.translate(0, 0.45, 0); fin.rotateZ(s * 0.6);
    parts.push({ geo: fin, color: accent, x: s * 0.12, y: cy + 0.25, z: -2.45 });
  }
  // booms out to four ducted fans, two forward, two back
  const props = [];
  const FAN = [[2.05, 1.35], [-2.05, 1.35], [2.05, -1.45], [-2.05, -1.45]], R = 0.78;
  const duct = new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.32, 40, 1, true);
  for (const [fx, fz] of FAN) {
    const yb = cy + 0.25;
    const len = Math.hypot(fx, fz * 0.2) - R + 0.1, boom = new THREE.CylinderGeometry(0.09, 0.11, len, 14); boom.rotateZ(Math.PI / 2);
    parts.push({ geo: boom, color: 0xd9dbe0, x: fx / 2 + Math.sign(fx) * 0.25, y: yb, z: fz * 0.9, ry: -Math.atan2(fz * 0.2, Math.abs(fx)) * Math.sign(fx) });
    parts.push({ geo: duct, color: body, x: fx, y: yb, z: fz });
    parts.push({ geo: new THREE.TorusGeometry(R + 0.1, 0.07, 10, 40), color: accent, x: fx, y: yb + 0.16, z: fz, rx: Math.PI / 2 });
    parts.push({ geo: new THREE.TorusGeometry(R + 0.1, 0.05, 10, 40), color: 0x2b2d31, x: fx, y: yb - 0.16, z: fz, rx: Math.PI / 2 });
    for (let k = 0; k < 4; k++) { const st = new THREE.BoxGeometry(R * 2, 0.03, 0.05); parts.push({ geo: st, color: 0x5a5f66, x: fx, y: yb - 0.1, z: fz, ry: k * Math.PI / 4 + Math.PI / 8 }); }
    parts.push({ geo: new THREE.CylinderGeometry(0.13, 0.15, 0.22, 16), color: 0x3a3d42, x: fx, y: yb - 0.02, z: fz });
    // the rotor: five blades round a spinner (its own mesh, turned slowly while on show)
    const rp = [];
    for (let k = 0; k < 5; k++) { const bl = new THREE.BoxGeometry(0.11, 0.02, R - 0.12); bl.translate(0, 0, (R - 0.12) / 2 + 0.08); bl.rotateZ(0.25); bl.rotateY(k * Math.PI * 2 / 5); rp.push({ geo: bl, color: 0x23262b, x: 0, y: 0, z: 0 }); }
    rp.push({ geo: new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: accent, x: 0, y: 0.01, z: 0 });
    const rotor = new THREE.Mesh(mergeParts(rp), PART_MAT); rotor.position.set(fx, yb + 0.09, fz); rotor.castShadow = true; group.add(rotor); props.push(rotor);
    // a nav light on each fan's outer edge: red left, green right, white at the back
    lamps.push({ geo: new THREE.SphereGeometry(0.05, 10, 6), color: fz < 0 ? 0xffffff : fx > 0 ? 0xff2a1a : 0x2bd46a, x: fx + Math.sign(fx) * (R + 0.18), y: yb, z: fz });
  }
  // the landing skids: two tubes on four struts
  for (const s of [-1, 1]) {
    const skid = new THREE.CylinderGeometry(0.05, 0.05, 3.4, 12); skid.rotateX(Math.PI / 2);
    parts.push({ geo: skid, color: 0x5a5f66, x: s * 0.72, y: 0.05, z: 0.05 });
    for (const z of [1.0, -0.9]) { const st = new THREE.CylinderGeometry(0.045, 0.045, SKID + 0.15, 10); st.rotateZ(s * 0.35); parts.push({ geo: st, color: 0x5a5f66, x: s * 0.6, y: (SKID + 0.15) / 2, z }); }
    for (const z of [1.75, -1.65]) { const tip = new THREE.SphereGeometry(0.05, 10, 6); parts.push({ geo: tip, color: 0x5a5f66, x: s * 0.72, y: 0.05, z }); }
  }
  // head lamps in the nose, a light strip round the back
  for (const s of [-1, 1]) lamps.push({ geo: new THREE.BoxGeometry(0.28, 0.05, 0.05), color: 0xeaf4ff, x: s * 0.24, y: cy - 0.12, z: 2.55, ry: s * 0.4 });
  lamps.push({ geo: new THREE.BoxGeometry(0.5, 0.05, 0.05), color: 0xff2a1a, x: 0, y: cy + 0.02, z: -2.7 });
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  group.add(new THREE.Mesh(mergeParts(lamps), LAMP));
  return { group, props, length: 5.6, width: 2 * (2.05 + R + 0.17), height: cy + 1.0 };
}
