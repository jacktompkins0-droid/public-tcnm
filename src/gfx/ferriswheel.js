// gfx/ferriswheel.js — an observation wheel at real size, for any fair, pier or fan zone.
//
//   buildFerrisWheel({ radius, cabins, rim, frame, cabin, roof, seed })
//     -> { group, wheel, mounts, hubY, boardY, footprint: { hx, hz }, update(dt) }
//
// The group's origin is on the ground under the hub; the wheel turns in the x-y plane (its axle runs along z), so
// turn the group to face the wheel where you want it. Real proportions: a 40 m wheel (radius 19 to the cabin
// pivots) like the big fair and fan-zone wheels, its hub on two A-frames of steel tubes, two rims tied together,
// cable spokes from both ends of the hub, and closed glass cabins for six on a hanger that keeps them upright.
// Cabins: 2.3 m across, 2.6 m long, a floor 2.9 m under the pivot; the lowest cabin's floor is level with the
// boarding platform (boardY, 1.2 m) so you step straight in.
//
// mounts are the cabins (Object3D that stay upright as the wheel turns): main.js boardRide() parents the player to
// the nearest one, so `{ mounts, seat: { x: 0, y: SEAT_Y, z: 0 } }` makes it a ride.
// Everything static is one merged mesh; the turning wheel is one more; each cabin is two meshes sharing geometry.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
// a round tube from one point to another, as a part for mergeParts
function rod(x0, y0, z0, x1, y1, z1, r, color, seg = 10) {
  _a.set(x0, y0, z0); _b.set(x1, y1, z1);
  const len = _a.distanceTo(_b), g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
  _q.setFromUnitVectors(_up, _b.clone().sub(_a).normalize());
  g.applyQuaternion(_q);
  return { geo: g, color, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 };
}

const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xbfe0f0, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
export const CABIN_SEAT_Y = -2.45;            // where a rider sits, below the cabin's pivot
const HANG = 2.9;                             // pivot to cabin floor

const cabinGeoCache = new Map();
function cabinGeometry(cabCol, roofCol) {
  const key = cabCol + '|' + roofCol;
  if (cabinGeoCache.has(key)) return cabinGeoCache.get(key);
  const R = 1.15, Lc = 2.6, yF = -HANG;
  const p = [];
  // the hanger: a yoke from the pivot down to both ends of the roof
  p.push({ geo: new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12), color: 0x55595f, rx: Math.PI / 2 });
  for (const s of [-1, 1]) p.push(rod(0, 0, s * 0.2, 0, yF + 2.45, s * (Lc / 2 - 0.25), 0.07, 0x55595f, 8));
  // floor pan, roof cap and the two solid ends; the band between them is glass (the second mesh)
  // the cabin lies along z: a tube with rounded ends. Built standing (axis y), then laid down.
  const lay = (geo) => { geo.rotateX(Math.PI / 2); return geo; };
  p.push({ geo: lay(new THREE.CylinderGeometry(R, R, Lc, 10, 1, true, Math.PI * 0.62, Math.PI * 0.76)), color: cabCol, y: yF + R });     // the lower shell
  p.push({ geo: lay(new THREE.CylinderGeometry(R * 1.01, R * 1.01, Lc + 0.04, 6, 1, true, -Math.PI * 0.17, Math.PI * 0.34)), color: roofCol, y: yF + R });   // the roof strip
  for (const s of [-1, 1]) {
    const cap = new THREE.SphereGeometry(R, 20, 5, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.32, 1); lay(cap); if (s < 0) cap.rotateY(Math.PI);
    p.push({ geo: cap, color: cabCol, y: yF + R, z: s * Lc / 2 });
  }
  p.push({ geo: new THREE.BoxGeometry(1.9, 0.08, Lc - 0.1), color: 0x3a3d42, y: yF + 0.32 });                       // the floor inside
  for (const s of [-1, 1]) p.push({ geo: new THREE.BoxGeometry(1.6, 0.42, 0.42), color: 0x2b4a7a, y: yF + 0.55, z: s * 0.85 });   // two benches
  const solid = mergeParts(p);
  const glass = new THREE.CylinderGeometry(R * 0.995, R * 0.995, Lc - 0.02, 6, 1, true, Math.PI * 0.17 + 0.02, Math.PI * 0.45 - 0.04);
  const glass2 = new THREE.CylinderGeometry(R * 0.995, R * 0.995, Lc - 0.02, 6, 1, true, Math.PI * 1.38 + 0.02, Math.PI * 0.45 - 0.04);
  for (const g of [glass, glass2]) { g.rotateX(Math.PI / 2); g.translate(0, yF + R, 0); }
  const out = { solid, glass: [glass, glass2] };
  cabinGeoCache.set(key, out);
  return out;
}

export function buildFerrisWheel(o = {}) {
  const { radius = 19, cabins = 18, rim = 0xc8102e, frame = 0xe9ecef, cabin = 0xf4f4f4, roof = rim, width = 4.2 } = o;
  const R = radius, hubY = R + HANG + 1.2, W2 = width / 2;
  const group = new THREE.Group();
  // ---- the stand: two A-frames of steel tubes, braced, on a concrete pad; the axle; the boarding platform ----
  const st = [];
  const legX = R * 0.62, legZ = W2 + 2.6;
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) st.push(rod(sx * legX, 0.5, sz * legZ, 0, hubY, sz * (W2 + 0.9), 0.55, frame, 16));
    for (const t of [0.3, 0.62]) { const y = 0.5 + (hubY - 0.5) * t, x = legX * (1 - t); st.push(rod(-x, y, sz * (legZ - (legZ - W2 - 0.9) * t), x, y, sz * (legZ - (legZ - W2 - 0.9) * t), 0.22, frame, 10)); }
    st.push({ geo: new THREE.BoxGeometry(3.2, 0.5, 2.4), color: 0xa9aaa6, x: -legX, y: 0.25, z: sz * legZ }, { geo: new THREE.BoxGeometry(3.2, 0.5, 2.4), color: 0xa9aaa6, x: legX, y: 0.25, z: sz * legZ });
    st.push({ geo: new THREE.CylinderGeometry(1.1, 1.1, 1.0, 20), color: 0x8d939a, y: hubY, z: sz * (W2 + 0.9), rx: Math.PI / 2 });   // bearing housings
  }
  st.push({ geo: new THREE.CylinderGeometry(0.55, 0.55, width + 2.6, 20), color: 0x6e7480, y: hubY, rx: Math.PI / 2 });     // the axle
  // the boarding platform under the lowest cabin, with steps up from the front (+x) and a rail round it
  const boardY = 1.2, PX = 3.4, PZ = 2.2;
  st.push({ geo: new THREE.BoxGeometry(PX * 2, boardY, PZ * 2 + 1.2), color: 0xb9bbbf, y: boardY / 2 });
  for (let k = 0; k < 6; k++) st.push({ geo: new THREE.BoxGeometry(0.32, boardY * (k + 1) / 7, 3.0), color: 0xa4a7ab, x: PX + 0.16 + (5 - k) * 0.32, y: boardY * (k + 1) / 14 });
  for (const sz of [-1, 1]) { st.push(rod(-PX, boardY + 1.0, sz * (PZ + 0.5), PX, boardY + 1.0, sz * (PZ + 0.5), 0.04, 0xd9dadc, 8)); for (const x of [-PX, 0, PX]) st.push(rod(x, boardY, sz * (PZ + 0.5), x, boardY + 1.0, sz * (PZ + 0.5), 0.04, 0xd9dadc, 8)); }
  st.push(rod(-PX, boardY + 1.0, -PZ - 0.5, -PX, boardY + 1.0, PZ + 0.5, 0.04, 0xd9dadc, 8));
  const stand = new THREE.Mesh(mergeParts(st), PART_MAT); stand.castShadow = true; stand.receiveShadow = true; group.add(stand);

  // ---- the wheel: two rims, a ring part way in, cable spokes, cross ties at every cabin ----
  const wheel = new THREE.Group(); wheel.position.y = hubY; group.add(wheel);
  const wp = [];
  for (const sz of [-1, 1]) {
    wp.push({ geo: new THREE.TorusGeometry(R, 0.32, 10, 120), color: rim, z: sz * W2 });
    wp.push({ geo: new THREE.TorusGeometry(R * 0.93, 0.16, 8, 120), color: rim, z: sz * W2 });
    wp.push({ geo: new THREE.TorusGeometry(R * 0.5, 0.14, 8, 72), color: frame, z: sz * W2 * 0.75 });
    wp.push({ geo: new THREE.CylinderGeometry(1.5, 1.5, 0.5, 24), color: frame, z: sz * (W2 + 0.3), rx: Math.PI / 2 });   // hub flange
  }
  const NS = cabins * 2;
  for (let i = 0; i < NS; i++) {
    const t = i / NS * Math.PI * 2, t2 = t + Math.PI * 2 / NS * 0.5, c = Math.cos(t), s = Math.sin(t);
    // cable spokes, each from one hub flange to the far rim, so they cross (as on the real wheels)
    for (const sz of [-1, 1]) wp.push(rod(Math.cos(t2) * 1.4, Math.sin(t2) * 1.4, sz * (W2 + 0.3), c * R * 0.93, s * R * 0.93, -sz * W2, 0.045, 0xd9dadc, 6));
    // trusses between the outer and inner rim
    for (const sz of [-1, 1]) wp.push(rod(c * R, s * R, sz * W2, Math.cos(t + Math.PI / NS) * R * 0.93, Math.sin(t + Math.PI / NS) * R * 0.93, sz * W2, 0.08, rim, 6));
  }
  for (let i = 0; i < cabins; i++) { const t = i / cabins * Math.PI * 2; wp.push(rod(Math.cos(t) * R, Math.sin(t) * R, -W2, Math.cos(t) * R, Math.sin(t) * R, W2, 0.18, frame, 10)); }
  const wm = new THREE.Mesh(mergeParts(wp), PART_MAT); wm.castShadow = true; wheel.add(wm);

  // ---- the cabins, in turn the colours given ----
  const cols = Array.isArray(cabin) ? cabin : [cabin];
  const mounts = [];
  for (let i = 0; i < cabins; i++) {
    const t = i / cabins * Math.PI * 2, cg = cabinGeometry(cols[i % cols.length], roof);
    const g = new THREE.Group(); g.position.set(Math.cos(t) * R, Math.sin(t) * R, 0);
    const m = new THREE.Mesh(cg.solid, PART_MAT); m.castShadow = true; g.add(m);
    for (const gg of cg.glass) g.add(new THREE.Mesh(gg, GLASS));
    wheel.add(g); mounts.push(g);
  }
  // start with a cabin at the bottom, level with the platform
  wheel.rotation.z = -Math.PI / 2;
  const turnRate = o.rpm != null ? o.rpm * Math.PI * 2 / 60 : 0.042;    // about 2.5 minutes a turn
  function update(dt) {
    wheel.rotation.z += turnRate * dt;
    for (const g of mounts) g.rotation.z = -wheel.rotation.z;
  }
  update(0);
  return { group, wheel, mounts, hubY, boardY, seatY: CABIN_SEAT_Y, platform: { hx: PX, hz: PZ + 0.6 }, footprint: { hx: legX + 1.6, hz: legZ + 1.2 }, update };
}
