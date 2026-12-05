// gfx/jetbridge.js — a jet bridge you walk down to the aeroplane: the fixed tunnel from the gate door, the round drum it
// turns on, the telescoping tunnel and the cab with its rubber canopy at the aeroplane's door. Everything is hollow (a
// floor, glass sides and a roof), so you walk inside it, and the far end goes up or down to meet each type's door: a
// regional jet's sill is 2.3 m off the apron, a jumbo's 5.5 m (setCab()).
//
//   buildJetBridge({ AX, dz, rx, cabX, cabZ, yIn, yRot }) -> { group, setCab(yFloor), cabFloor, doorAt, steps, walls }
//
// In the terminal's own frame (terminal.js / concourse.js): AX the gate face, dz the door's z, rx the drum's x, cabX/cabZ
// the cab's centre; the aeroplane parks with its front left door on the cab's +z face. bigairports.js puts the walk
// floors, ceilings and walls into the world (register()) and moves them with the cab.
import * as THREE from 'three';
import { mergeParts } from '../util.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x5b6b7a, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
const SKIN = 0xdfe2e6, INNER = 0xcfd2d6, FLOORC = 0x55606e, CARPET = 0x3e4757, RUBBER = 0x22252b, STEEL = 0x8a8f96, YELLOW = 0xf2c12e;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// a box lined up between two points on the floor of a tunnel: offset (ox along the width, oy up) in the tunnel's frame
function onLine(list, glass, a, b, w, h, d, ox, oy, color, isGlass) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz), hl = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, hl);
  const m = new THREE.Matrix4().makeTranslation((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    .multiply(new THREE.Matrix4().makeRotationY(yaw)).multiply(new THREE.Matrix4().makeRotationX(pitch)).multiply(new THREE.Matrix4().makeTranslation(ox, oy, 0));
  const g = B(w, h, d == null ? len : d); g.applyMatrix4(m);
  (isGlass ? glass : list).push({ geo: g, color });
}
// a hollow tunnel from a to b (floor points): floor, roof, two walls with a glass band, ribs every 2 m
function tunnel(list, glass, a, b, W, H, color) {
  onLine(list, glass, a, b, W + 0.2, 0.12, null, 0, -0.06, color);                // floor plate (underside)
  onLine(list, glass, a, b, W, 0.02, null, 0, 0.012, CARPET);                    // carpet runner
  onLine(list, glass, a, b, W + 0.2, 0.12, null, 0, H + 0.06, color);           // roof
  for (const s of [-1, 1]) {
    onLine(list, glass, a, b, 0.1, 0.95, null, s * (W / 2 + 0.05), 0.475, color);
    onLine(list, glass, a, b, 0.04, 0.95, null, s * (W / 2 + 0.05), 1.42, 0, true);
    onLine(list, glass, a, b, 0.1, H - 1.9, null, s * (W / 2 + 0.05), (H + 1.9) / 2, color);
    onLine(list, glass, a, b, 0.03, 0.05, null, s * (W / 2 - 0.02), 0.95, STEEL);   // handrail
  }
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(len / 2));
  for (let k = 0; k <= n; k++) {
    const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const q = [p[0] + (b[0] - a[0]) * 0.01, p[1] + (b[1] - a[1]) * 0.01, p[2] + (b[2] - a[2]) * 0.01];
    for (const s of [-1, 1]) onLine(list, glass, p, q, 0.14, H + 0.1, 0.12, s * (W / 2 + 0.1), H / 2, color);
    onLine(list, glass, p, q, W + 0.3, 0.14, 0.12, 0, H + 0.12, color);
  }
}

export function buildJetBridge({ AX, dz, rx, cabX, cabZ, yIn, yRot }) {
  const group = new THREE.Group(); group.name = 'jetbridge';
  const fixed = new THREE.Group(), arm = new THREE.Group(); group.add(fixed, arm);
  const fRot = yRot + 0.3;                                                // the drum's floor
  const W = 2.5, H = 2.45;
  // ---- the fixed part: tunnel from the door, the drum and its pillar (built once) ----
  {
    const p = [], g = [];
    tunnel(p, g, [AX - 0.1, yIn, dz], [rx + 2.1, fRot, dz], W, H, SKIN);
    // the drum: a round floor and roof, a wall all round with an opening each way
    const R = 2.3, seg = 20;
    p.push({ geo: new THREE.CylinderGeometry(R, R, 0.14, seg), color: SKIN, x: rx, y: fRot - 0.07, z: dz });
    p.push({ geo: new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.02, seg), color: CARPET, x: rx, y: fRot + 0.01, z: dz });
    p.push({ geo: new THREE.CylinderGeometry(R, R, 0.14, seg), color: SKIN, x: rx, y: fRot + H + 0.07, z: dz });
    for (let k = 0; k < seg; k++) {
      const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
      const cx = Math.cos(am), cz = Math.sin(am);
      if (cx > 0.82 || cx < -0.7) continue;                               // the two openings (to the door, +x; to the moving tunnel, -x)
      const w = 2 * R * Math.sin((a1 - a0) / 2) + 0.02;
      p.push({ geo: B(w, H, 0.1), color: SKIN, x: rx + cx * R, y: fRot + H / 2, z: dz + cz * R, ry: -am + Math.PI / 2 });
    }
    p.push({ geo: new THREE.CylinderGeometry(0.45, 0.6, fRot - 0.1, 12), color: STEEL, x: rx, y: (fRot - 0.1) / 2, z: dz });
    const m = new THREE.Mesh(mergeParts(p), MAT); m.castShadow = true; m.receiveShadow = true; fixed.add(m);
    const gm = new THREE.Mesh(mergeParts(g), GLASS); gm.renderOrder = 2; gm.userData.noAO = true; fixed.add(gm);
  }
  // the moving part runs from the drum's far opening to the back of the cab
  const A0 = [rx - 2.0, dz + 0.1], A1 = [cabX + 1.75, cabZ - 0.2];
  let armMesh = null, armGlass = null, cabFloor = null;
  function setCab(yFloor) {
    if (cabFloor != null && Math.abs(yFloor - cabFloor) < 0.01) return false;
    cabFloor = yFloor;
    const p = [], g = [];
    const mid = [(A0[0] + A1[0]) / 2, 0, (A0[1] + A1[1]) / 2];
    const fy = (x) => fRot + (yFloor - fRot) * (A0[0] - x) / (A0[0] - A1[0]);
    // the outer section, then the inner one telescoped out of it (a touch smaller)
    tunnel(p, g, [A0[0], fRot, A0[1]], [mid[0] - 0.4, fy(mid[0] - 0.4), mid[2]], W + 0.2, H + 0.15, SKIN);
    tunnel(p, g, [mid[0] + 0.4, fy(mid[0] + 0.4), mid[2]], [A1[0], yFloor, A1[1]], W, H, 0xd3d6da);
    // the cab: floor, roof, back and far walls, a window looking along the aeroplane, the rubber canopy round the door
    const cx = cabX, cz = cabZ, cw = 3.4, cd = 2.8, ch = H + 0.1;
    p.push({ geo: B(cw, 0.14, cd), color: SKIN, x: cx, y: yFloor - 0.07, z: cz });
    p.push({ geo: B(cw - 0.1, 0.02, cd - 0.1), color: FLOORC, x: cx, y: yFloor + 0.01, z: cz });
    for (let k = -3; k <= 3; k++) p.push({ geo: B(cw - 0.2, 0.005, 0.04), color: 0x6c7785, x: cx, y: yFloor + 0.022, z: cz + k * 0.35 });   // tread strips
    p.push({ geo: B(cw, 0.14, cd), color: SKIN, x: cx, y: yFloor + ch + 0.07, z: cz });
    p.push({ geo: B(cw, ch, 0.1), color: SKIN, x: cx, y: yFloor + ch / 2, z: cz - cd / 2 });                                  // back
    p.push({ geo: B(0.1, 1.0, cd), color: SKIN, x: cx - cw / 2, y: yFloor + 0.5, z: cz });                                    // far side: a low wall
    g.push({ geo: B(0.04, ch - 1.4, cd - 0.1), color: 0, x: cx - cw / 2, y: yFloor + 1.0 + (ch - 1.4) / 2, z: cz });            // and glass above it
    p.push({ geo: B(0.1, 0.4, cd), color: SKIN, x: cx - cw / 2, y: yFloor + ch - 0.2, z: cz });
    p.push({ geo: B(0.1, ch, 0.7), color: SKIN, x: cx + cw / 2, y: yFloor + ch / 2, z: cz + cd / 2 - 0.35 });                  // near side, beside the tunnel
    // the front (+z): open where the door meets it, with the black rubber bellows round the opening
    const fz = cz + cd / 2;
    p.push({ geo: B(cw, 0.35, 0.5), color: RUBBER, x: cx, y: yFloor + ch - 0.17, z: fz + 0.2 });
    for (const s of [-1, 1]) p.push({ geo: B(0.9, ch, 0.5), color: RUBBER, x: cx + s * (cw / 2 - 0.45), y: yFloor + ch / 2, z: fz + 0.2 });
    p.push({ geo: B(1.6, 0.06, 0.55), color: 0x3a3d44, x: cx, y: yFloor - 0.02, z: fz + 0.2 });                               // the sill plate
    p.push({ geo: B(1.4, 0.03, 0.06), color: YELLOW, x: cx, y: yFloor + 0.025, z: fz - 0.05 });                               // mind the gap
    p.push({ geo: B(0.5, 0.3, 0.35), color: 0x30343c, x: cx - cw / 2 + 0.4, y: yFloor + 1.05, z: cz + 0.6 });                  // the driver's console
    for (const s of [-1, 1]) p.push({ geo: B(0.06, 0.03, 0.03), color: s < 0 ? 0x3ad06a : 0xe03a2a, x: cx - cw / 2 + 0.3 + s * 0.08, y: yFloor + 1.22, z: cz + 0.6 });
    // the drive unit under the inner tunnel: two legs on a wheeled bogie, standing on the apron
    const legX = cabX + 4.5, legZ = cabZ - 0.9 + (A0[1] - A1[1]) * (legX - A1[0]) / (A0[0] - A1[0]) * 0, top = fy(legX) - 0.15;
    for (const s of [-1, 1]) p.push({ geo: B(0.32, top - 0.6, 0.32), color: STEEL, x: legX, y: 0.6 + (top - 0.6) / 2, z: legZ + s * 0.9 });
    p.push({ geo: B(0.25, 0.3, 2.1), color: STEEL, x: legX, y: top - 0.15, z: legZ });
    p.push({ geo: B(0.7, 0.5, 2.6), color: YELLOW, x: legX, y: 0.55, z: legZ });
    for (const s of [-1, 1]) p.push({ geo: new THREE.CylinderGeometry(0.42, 0.42, 0.35, 16), color: 0x15161a, x: legX, y: 0.42, z: legZ + s * 1.1, rz: Math.PI / 2 });
    if (armMesh) { arm.remove(armMesh, armGlass); armMesh.geometry.dispose(); armGlass.geometry.dispose(); }
    armMesh = new THREE.Mesh(mergeParts(p), MAT); armMesh.castShadow = true; armMesh.receiveShadow = true;
    armGlass = new THREE.Mesh(mergeParts(g), GLASS); armGlass.renderOrder = 2; armGlass.userData.noAO = true;
    arm.add(armMesh, armGlass);
    // keep the walk floors in step
    for (const s of steps) s.top = s.at < 0 ? fRot : s.at > 1.5 ? yFloor : fRot + (yFloor - fRot) * s.at;
    return true;
  }
  // where you walk (in the terminal's frame): the drum, then steps down the moving tunnel, then the cab floor
  const steps = [{ x: rx, z: dz, yaw: 0, hw: 1.9, hl: 1.9, at: -1, top: fRot }];
  {
    const n = 14, yaw = Math.atan2(A1[0] - A0[0], A1[1] - A0[1]), len = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; steps.push({ x: A0[0] + (A1[0] - A0[0]) * t, z: A0[1] + (A1[1] - A0[1]) * t, yaw, hw: W / 2 - 0.05, hl: len / n / 2 + 0.03, at: t, top: 0 }); }
    steps.push({ x: cabX, z: cabZ, yaw: 0, hw: 3.4 / 2 - 0.1, hl: 2.8 / 2 + 0.1, at: 2, top: 0, cab: true });
  }
  // the walls (blockers) of the moving tunnel and the cab, in the same frame; the 'door' one is open while an aeroplane is on
  const walls = [];
  {
    const yaw = Math.atan2(A1[0] - A0[0], A1[1] - A0[1]), len = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]);
    const nx = Math.cos(yaw), nz = -Math.sin(yaw);                        // across the tunnel
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4, x = A0[0] + (A1[0] - A0[0]) * t, z = A0[1] + (A1[1] - A0[1]) * t;
      for (const s of [-1, 1]) walls.push({ x: x + s * nx * (W / 2 + 0.35), z: z + s * nz * (W / 2 + 0.35), yaw, hw: 0.12, hl: len / 8 + 0.05, at: t });
    }
    walls.push({ x: cabX, z: cabZ - 1.4 - 0.25, yaw: 0, hw: 1.7, hl: 0.12, at: 2 });                     // cab back
    walls.push({ x: cabX - 1.7 - 0.25, z: cabZ, yaw: 0, hw: 0.12, hl: 1.4, at: 2 });                     // cab far side
    walls.push({ x: cabX + 1.7 + 0.25, z: cabZ + 1.05, yaw: 0, hw: 0.12, hl: 0.35, at: 2 });            // cab near side, beside the tunnel
    for (const s of [-1, 1]) walls.push({ x: cabX + s * 1.25, z: cabZ + 1.4 + 0.25, yaw: 0, hw: 0.45, hl: 0.12, at: 2 });   // the front either side of the door
    walls.push({ x: cabX, z: cabZ + 1.4 + 0.3, yaw: 0, hw: 0.85, hl: 0.12, at: 2, door: true });          // the door gap itself
    // the drum's wall, left and right of the way through
    for (const s of [-1, 1]) walls.push({ x: rx, z: dz + s * (2.3 + 0.2), yaw: 0, hw: 2.0, hl: 0.15, at: -1 });
  }
  return {
    group, setCab, steps, walls,
    get cabFloor() { return cabFloor; },
    doorAt: { x: cabX, z: cabZ + 1.4 + 0.5 },                               // just outside the cab, where the aeroplane's door is
    stepIn: { x: cabX, z: cabZ + 0.6 },                                     // where you stand in the cab when you step off an aeroplane
    fRot,
    fixed: { x0: AX, x1: rx + 2.1, z: dz, y0: yIn, y1: fRot },
  };
}
