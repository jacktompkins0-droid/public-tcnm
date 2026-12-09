// gfx/crane.js — a ship-to-shore container gantry crane for the port.
// Portal legs on rail trucks, a long boom reaching out over the water held by
// an A-frame and tie rods, a machinery house, ladders and walkways, and a
// working trolley that shuttles a container between the quay and the ship.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const RED = 0xb3261e, WHITE = 0xe9ecef, DARK = 0x26282c, YELLOW = 0xf2c12e, RAIL = 0xb9bdc2;

// a straight beam between two points
function beam(parts, a, b, t, color) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  parts.push({ geo: B(t, len, t), color, x: m.x, y: m.y, z: m.z, rx: e.x, ry: e.y, rz: e.z });
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Local frame: y = 0 is the quay deck, −x is out over the water, the quay runs along z.
export function buildGantryCrane() {
  const group = new THREE.Group();
  const p = [];
  const H = 25, GX = 5, GZ = 7;                 // boom height, half rail gauge, half leg spacing
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.push({ geo: B(1.1, H, 1.1), color: RED, x: sx * GX, y: H / 2 + 0.9, z: sz * GZ });        // leg
      p.push({ geo: B(1.5, 0.5, 1.5), color: DARK, x: sx * GX, y: 1.1, z: sz * GZ });             // leg foot
      p.push({ geo: B(1.3, 0.9, 3.2), color: DARK, x: sx * GX, y: 0.5, z: sz * GZ });             // rail truck
      for (const k of [-1, 0, 1]) p.push({ geo: new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14), color: 0x8a9098, x: sx * GX, y: 0.34, z: sz * GZ + k * 1.05, rz: Math.PI / 2 });
    }
    p.push({ geo: B(0.9, 1.0, GZ * 2 + 1.1), color: RED, x: sx * GX, y: 9, z: 0 });                // portal beam
    p.push({ geo: B(0.9, 1.0, GZ * 2 + 1.1), color: RED, x: sx * GX, y: H + 0.4, z: 0 });          // top beam
    beam(p, V(sx * GX, 9.5, -GZ), V(sx * GX, H, GZ), 0.4, RED);                                    // X bracing
    beam(p, V(sx * GX, 9.5, GZ), V(sx * GX, H, -GZ), 0.4, RED);
    p.push({ geo: B(0.24, 0.16, 60), color: RAIL, x: sx * GX, y: 0.05, z: 0 });                    // crane rail on the quay
  }
  for (const sz of [-1, 1]) {
    p.push({ geo: B(GX * 2, 0.9, 0.9), color: RED, y: 9, z: sz * GZ });
    beam(p, V(-GX, 9.5, sz * GZ), V(GX, H, sz * GZ), 0.38, RED);
  }
  // the boom: twin box girders + cross ties + walkway railings
  const X0 = -42, X1 = 15;
  for (const sz of [-1, 1]) {
    p.push({ geo: B(X1 - X0, 1.5, 0.9), color: WHITE, x: (X0 + X1) / 2, y: H + 1.6, z: sz * 2.4 });
    p.push({ geo: B(X1 - X0, 0.06, 0.06), color: YELLOW, x: (X0 + X1) / 2, y: H + 3.4, z: sz * 3.0 });   // handrail
    for (let x = X0; x <= X1; x += 3) p.push({ geo: B(0.05, 1.0, 0.05), color: YELLOW, x, y: H + 2.9, z: sz * 3.0 });
    p.push({ geo: B(X1 - X0, 0.08, 0.7), color: 0x8a9098, x: (X0 + X1) / 2, y: H + 2.38, z: sz * 2.9 }); // walkway
    p.push({ geo: B(X1 - X0, 0.16, 0.2), color: RAIL, x: (X0 + X1) / 2, y: H + 0.72, z: sz * 2.0 });     // trolley rail (its top 10 cm under the top beams', not level with them)
  }
  for (let x = X0; x <= X1; x += 6) p.push({ geo: B(0.5, 0.6, 5.6), color: WHITE, x, y: H + 2.0, z: 0 });
  // A-frame + tie rods
  const apex = V(-GX, H + 15, 0);
  for (const sz of [-1, 1]) {
    beam(p, V(-GX, H + 1, sz * GZ), apex, 0.7, RED);
    beam(p, V(GX, H + 1, sz * GZ), V(-GX + 1, H + 13.5, 0), 0.55, RED);
    beam(p, apex, V(-22, H + 2.3, sz * 2.4), 0.22, DARK);
    beam(p, apex, V(-39, H + 2.3, sz * 2.4), 0.22, DARK);
    beam(p, apex, V(13, H + 2.3, sz * 2.4), 0.22, DARK);
  }
  p.push({ geo: B(1.6, 0.5, 1.6), color: DARK, x: apex.x, y: apex.y + 0.2, z: 0 });
  // machinery house with windows + vents, sitting on the back of the boom
  p.push({ geo: B(9, 4.6, 6.6), color: WHITE, x: 8, y: H + 5.0, z: 0 });
  p.push({ geo: B(9.3, 0.3, 6.9), color: DARK, x: 8, y: H + 7.4, z: 0 });
  p.push({ geo: B(9.05, 0.8, 6.65), color: RED, x: 8, y: H + 3.2, z: 0 });
  for (const sz of [-1, 1]) for (let i = -1; i <= 1; i++) p.push({ geo: B(1.4, 1.1, 0.08), color: 0x27303c, x: 8 + i * 2.6, y: H + 5.6, z: sz * 3.32 });
  // access ladder up one leg with landings
  for (let y = 1.5; y < H; y += 0.45) p.push({ geo: B(0.05, 0.05, 0.6), color: YELLOW, x: GX + 0.75, y, z: GZ });
  for (const dz of [-0.3, 0.3]) p.push({ geo: B(0.06, H - 1, 0.06), color: YELLOW, x: GX + 0.75, y: H / 2 + 0.6, z: GZ + dz });
  for (const y of [9.6, 17, H + 0.9]) p.push({ geo: B(1.6, 0.08, 1.8), color: 0x8a9098, x: GX + 1.1, y, z: GZ });
  const frame = new THREE.Mesh(mergeParts(p), PART_MAT);
  frame.castShadow = true; frame.receiveShadow = true;
  group.add(frame);

  // lights: floodlights under the boom + a red beacon on the apex
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffe6b0, emissiveIntensity: 1.2 });
  const lamps = [];
  for (let x = X0 + 3; x <= 0; x += 9) for (const sz of [-1, 1]) lamps.push({ geo: B(0.7, 0.2, 0.5), color: 0xffffff, x, y: H + 0.7, z: sz * 3.0 });
  group.add(new THREE.Mesh(mergeParts(lamps), lampMat));
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x400000, emissive: 0xff2010, emissiveIntensity: 2 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), beaconMat);
  beacon.position.copy(apex).y += 0.9;
  group.add(beacon);

  // trolley with operator cab
  const trolley = new THREE.Group();
  trolley.position.set(0, H + 0.5, 0);
  const tp = [
    { geo: B(3.4, 0.6, 5.0), color: YELLOW, y: 0 },
    { geo: B(2.3, 2.3, 2.3), color: WHITE, x: 1.4, y: -1.7, z: 3.4 },                  // operator cab hangs off the side
    { geo: B(2.35, 1.2, 2.35), color: 0x27303c, x: 1.4, y: -1.5, z: 3.4 },
    { geo: B(0.5, 0.5, 1.6), color: DARK, x: 1.4, y: -0.3, z: 3.0 },
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) tp.push({ geo: new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12), color: 0x8a9098, x: sx * 1.2, y: 0.25, z: sz * 2.0, rx: Math.PI / 2 });
  const tm = new THREE.Mesh(mergeParts(tp), PART_MAT); tm.castShadow = true;
  trolley.add(tm);
  group.add(trolley);
  // hoist cables (scaled in y as the spreader moves)
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.6, metalness: 0.6 });
  const cableGeo = new THREE.BoxGeometry(0.06, 1, 0.06); cableGeo.translate(0, -0.5, 0);
  const cables = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(cableGeo, cableMat);
    c.position.set(sx * 1.0, -0.3, sz * 2.6);
    trolley.add(c); cables.push(c);
  }
  // spreader + the container it carries
  const spreader = new THREE.Group();
  const sp = [
    { geo: B(2.5, 0.35, 6.3), color: YELLOW, y: 0 },
    { geo: B(1.2, 0.5, 1.6), color: DARK, y: 0.35 },
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) sp.push({ geo: B(0.25, 0.4, 0.25), color: DARK, x: sx * 1.15, y: -0.3, z: sz * 3.0 });
  const sm = new THREE.Mesh(mergeParts(sp), PART_MAT); sm.castShadow = true;
  spreader.add(sm);
  const boxColors = [0x2d6dbb, 0xc0392b, 0x27845e, 0xb8742d, 0x53428a];
  const boxes = boxColors.map((col) => {
    const cp = [{ geo: B(2.44, 2.6, 6.06), color: col, y: -1.85 }];
    for (let i = -9; i <= 9; i++) for (const sx of [-1, 1]) cp.push({ geo: B(0.05, 2.4, 0.16), color: col, x: sx * 1.24, y: -1.85, z: i * 0.31 });   // corrugation
    cp.push({ geo: B(2.3, 2.4, 0.05), color: 0x8a9098, y: -1.85, z: 3.04 });
    const m = new THREE.Mesh(mergeParts(cp), PART_MAT); m.castShadow = true; m.visible = false;
    spreader.add(m);
    return m;
  });
  trolley.add(spreader);

  // work cycle: pick up on the quay → hoist → travel out → lower onto the ship → return empty
  const QUAY_X = 0, SHIP_X = -27, HI = -4, LO_QUAY = -(H - 3.6), LO_SHIP = -(H - 9);
  let n = 0;
  const ease = (t) => t * t * (3 - 2 * t);
  // (the port of Whittier works its crane box by box) pose(x, y): the trolley x metres from the quay track
  // (negative: out over the water), the spreader y below it. After the first call update() only blinks the beacon.
  let manual = false;
  function pose(x, y, box = -1) {                  // box: which container hangs under the spreader (-1: none)
    manual = true;
    trolley.position.x = x; spreader.position.y = y; spreader.rotation.z = 0;
    for (const c of cables) c.scale.y = -y - 0.3;
    boxes.forEach((b, i) => { b.visible = box >= 0 && i === box % boxes.length; });
  }
  function update(time) {
    if (manual) { beaconMat.emissiveIntensity = 1.2 + Math.sin(time * 3) * 1.0; return; }
    const T = 26, ph = (time % T) / T;
    const cyc = Math.floor(time / T);
    if (cyc !== n) n = cyc;
    let x, y, loaded;
    if (ph < 0.12) { x = QUAY_X; y = THREE.MathUtils.lerp(HI, LO_QUAY, ease(ph / 0.12)); loaded = false; }
    else if (ph < 0.16) { x = QUAY_X; y = LO_QUAY; loaded = true; }
    else if (ph < 0.3) { x = QUAY_X; y = THREE.MathUtils.lerp(LO_QUAY, HI, ease((ph - 0.16) / 0.14)); loaded = true; }
    else if (ph < 0.5) { x = THREE.MathUtils.lerp(QUAY_X, SHIP_X, ease((ph - 0.3) / 0.2)); y = HI; loaded = true; }
    else if (ph < 0.62) { x = SHIP_X; y = THREE.MathUtils.lerp(HI, LO_SHIP, ease((ph - 0.5) / 0.12)); loaded = true; }
    else if (ph < 0.66) { x = SHIP_X; y = LO_SHIP; loaded = false; }
    else if (ph < 0.78) { x = SHIP_X; y = THREE.MathUtils.lerp(LO_SHIP, HI, ease((ph - 0.66) / 0.12)); loaded = false; }
    else { x = THREE.MathUtils.lerp(SHIP_X, QUAY_X, ease((ph - 0.78) / 0.22)); y = HI; loaded = false; }
    trolley.position.x = x;
    spreader.position.y = y;
    spreader.rotation.z = Math.sin(time * 0.9) * 0.012;
    for (const c of cables) c.scale.y = -y - 0.3;
    boxes.forEach((b, i) => { b.visible = loaded && i === n % boxes.length; });
    beaconMat.emissiveIntensity = 1.2 + Math.sin(time * 3) * 1.0;
  }
  update(0);
  return { group, update, pose, H };
}
