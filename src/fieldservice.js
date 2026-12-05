// fieldservice.js — the ground crew at the little airfields (airports.js): a small refueller and a baggage tug with
// two carts, parked in a painted equipment bay at the edge of the apron.
//
// When an aeroplane has stood still at the gate or on one of the apron pads for a while, the refueller drives out,
// comes along the aeroplane's side well outboard of the wingtip (it never goes under a wing), stops level with the
// wing, runs its hose up to the tank for half a minute and drives on past the tail and home. The tug does the same on
// the other side and stands while its crew loads the bags. Before a vehicle sets off, its whole route is checked
// against every aeroplane standing on the field (and the apron's edges, the pilot, the other vehicle and its bay): if
// any part of the vehicle would come within 1.5 m, it stays home. It waits while an aeroplane is moving near it, and
// stops for you if you walk in front of it.
//
// The vehicles are baggage.js's (the big airports' trucks and tugs, the same `makePath` paths). Everything is in the
// field's own frame (x across the field toward the apron, z along the runway), inside one group per field.
// The field is laid out at scale S (airports.js): apron 24S ± 11S across, ± 14S along.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, mulberry32 } from './util.js';
import { makePath, buildTug, buildCart, buildFuelTruck, setHose, bagCaseGeo } from './baggage.js';

const HITCH = 2.3, PITCH = 3.5, NCART = 2;
const CLEAR = 1.5;                                                                   // the closest a vehicle may come to an aeroplane (m)
const F = 0.26;                                                                      // the apron's surface above the field's ground level
const BAGCOL = [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x1d2738, 0x8e44ad, 0xd98e2b, 0x3f8f8a];
// the height of the fuelling point (the wing) above the ground, by light-plane type (gfx/lightplane.js)
const WING_Y = { high: 2.55, utility: 2.85, twin: 2.75, biplane: 2.6, low: 1.05, jet: 1.0, delta: 1.45, wing: 1.35 };

// an aeroplane's box in its own frame (front +z), measured once with it standing level at the origin
const _bx = new THREE.Box3();
function planeBox(plane) {
  if (plane.userData.svcBox) return plane.userData.svcBox;
  const p = plane.position.clone(), r = plane.rotation.clone(), par = plane.parent;
  plane.position.set(0, 0, 0); plane.rotation.set(0, 0, 0); if (par) par.updateMatrixWorld(false);
  plane.updateMatrixWorld(true);
  _bx.makeEmpty();
  plane.traverse((o) => { if (o.isMesh && o.geometry && o.visible !== false && !o.isSprite) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (b.max.x - b.min.x < 60) _bx.union(b); } });
  plane.position.copy(p); plane.rotation.copy(r); plane.updateMatrixWorld(true);
  const b = { x0: _bx.min.x, x1: _bx.max.x, z0: _bx.min.z, z1: _bx.max.z, y1: _bx.max.y };
  if (!isFinite(b.x0)) { b.x0 = -6; b.x1 = 6; b.z0 = -5; b.z1 = 5; b.y1 = 3; }
  plane.userData.svcBox = b;
  return b;
}

// is the rectangle (centre x, z, heading h, half width hw, half length hl) within d of the oriented box?
// (checked at the rectangle's corners and edge midpoints, against the box grown by d: enough at these sizes)
function rectHitsBox(x, z, h, hw, hl, bx, d) {
  const s = Math.sin(h), c = Math.cos(h);
  for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0], [-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) {
    const px = x + u * hw * c + v * hl * s, pz = z - u * hw * s + v * hl * c;
    const lx = (px - bx.x) * bx.c - (pz - bx.z) * bx.s, lz = (px - bx.x) * bx.s + (pz - bx.z) * bx.c;          // into the box's frame
    if (lx > bx.x0 - d && lx < bx.x1 + d && lz > bx.z0 - d && lz < bx.z1 + d) return true;
  }
  // and the box's corners inside the rectangle (a small aeroplane beside a long truck)
  for (const [lx, lz] of [[bx.x0, bx.z0], [bx.x1, bx.z0], [bx.x0, bx.z1], [bx.x1, bx.z1]]) {
    const px = bx.x + lx * bx.c + lz * bx.s, pz = bx.z - lx * bx.s + lz * bx.c, dx = px - x, dz = pz - z;
    const a = dx * c - dz * s, b = dx * s + dz * c;
    if (Math.abs(a) < hw + d && Math.abs(b) < hl + d) return true;
  }
  return false;
}

// ap: the field (airports.js), gy: its ground, S: its scale, fleet(): the aeroplanes that live here, all(): every light
// aeroplane in the game; crew: the pilot's spot (world), jet: the field keeps a jet (its truck carries Jet A-1)
export function buildFieldService(scene, ap, gy, S, o = {}) {
  const yaw = ap.yaw;
  const group = new THREE.Group(); group.position.set(ap.x, gy, ap.z); group.rotation.y = yaw; scene.add(group); group.updateMatrixWorld(true);
  const rng = mulberry32(7000 + Math.round(ap.x * 3 + ap.z));
  const AX0 = 24 * S - 11 * S + 2, AX1 = 24 * S + 11 * S - 2, AZ = 14 * S - 2;       // the apron, less a 2 m margin
  // ---- the equipment bay: two painted boxes in two rows at the apron's south edge, between the gate and the pads.
  //      Both vehicles face +x: they leave forward (east, then north) and come home round the back, from the west ----
  const BZ = -(14 * S - 4), TRUCK_L = 6.2;
  const TBAY = { x: 24 * S - 8, z: BZ }, UBAY = { x: 24 * S - 4, z: BZ + 4.5 };      // the truck's and the tug's spots
  const EXIT_X = 24 * S + 4;
  const paint = [], PY = F + 0.006, YEL = 0xf2c12e;
  const outline = (x0, z0, x1, z1) => { const w = 0.15; paint.push({ geo: new THREE.BoxGeometry(x1 - x0, 0.012, w), color: YEL, x: (x0 + x1) / 2, y: PY, z: z0 }, { geo: new THREE.BoxGeometry(x1 - x0, 0.012, w), color: YEL, x: (x0 + x1) / 2, y: PY, z: z1 }, { geo: new THREE.BoxGeometry(w, 0.012, z1 - z0), color: YEL, x: x0, y: PY, z: (z0 + z1) / 2 }, { geo: new THREE.BoxGeometry(w, 0.012, z1 - z0), color: YEL, x: x1, y: PY, z: (z0 + z1) / 2 }); };
  outline(TBAY.x - TRUCK_L / 2 - 1, TBAY.z - 2, TBAY.x + TRUCK_L / 2 + 1, TBAY.z + 2);
  outline(UBAY.x - 1.6 - HITCH - PITCH * NCART - 0.6, UBAY.z - 1.4, UBAY.x + 1.9, UBAY.z + 1.4);
  group.add(new THREE.Mesh(mergeParts(paint), PART_MAT));

  // ---- the vehicles ----
  const truck = buildFuelTruck(o.jet ? { L: TRUCK_L, fuel: 'JET A-1', band: 0x1d2738 } : { L: TRUCK_L, fuel: 'AVGAS 100LL', band: 0xc0392b });
  group.add(truck);
  const tug = buildTug(); group.add(tug);
  const carts = []; for (let k = 0; k < NCART; k++) { const c = buildCart(); group.add(c); carts.push(c); }
  // a few cases on the carts (instanced, moved with them)
  const NB = 7, bagMesh = new THREE.InstancedMesh(bagCaseGeo(), new THREE.MeshLambertMaterial(), NB);
  bagMesh.castShadow = true; bagMesh.frustumCulled = false; group.add(bagMesh);
  for (let k = 0; k < NB; k++) bagMesh.setColorAt(k, new THREE.Color(BAGCOL[Math.floor(rng() * BAGCOL.length)]));
  const SLOT = [[-0.36, -0.95], [0.36, -0.95], [-0.36, 0], [0.36, 0], [-0.36, 0.95], [0.36, 0.95]];
  const vt = { kind: 'truck', obj: truck, hw: 1.08, hl: TRUCK_L / 2 + 0.2, bay: TBAY, s: 0, v: 0, path: null, state: 'home', t: 0, plane: null, dwell: 32 };
  const vu = { kind: 'tug', obj: tug, hw: 0.8, hl: 1.45, bay: UBAY, s: 0, v: 0, path: null, state: 'home', t: 0, plane: null, dwell: 26 };
  const VEH = [vt, vu];
  const pose = { x: 0, z: 0, h: 0 };
  const put = (v) => {
    if (!v.path) { v.obj.position.set(v.bay.x, F, v.bay.z); v.obj.rotation.y = Math.PI / 2; }
    else { v.path.at(v.s, pose); v.obj.position.set(pose.x, F, pose.z); v.obj.rotation.y = pose.h; }
    if (v === vu) for (let k = 0; k < NCART; k++) {
      if (!v.path) { carts[k].position.set(v.bay.x - HITCH - PITCH * k, F, v.bay.z); carts[k].rotation.y = Math.PI / 2; }
      else { v.path.at(v.s - HITCH - PITCH * k, pose); carts[k].position.set(pose.x, F, pose.z); carts[k].rotation.y = pose.h; }
    }
  };
  put(vt); put(vu);
  const placeBags = () => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (let k = 0; k < NCART && n < NB; k++) {
      const c = carts[k], h = c.rotation.y, sn = Math.sin(h), cs = Math.cos(h), cnt = k === 0 ? 4 : 3;
      for (let j = 0; j < cnt && n < NB; j++) {
        const [sx, sz] = SLOT[j]; e.set(0, h + Math.PI / 2 + (j % 2) * 0.15, 0); q.setFromEuler(e);
        p.set(c.position.x + sx * cs + sz * sn, F + 0.84, c.position.z - sx * sn + sz * cs); m.compose(p, q, sc); bagMesh.setMatrixAt(n++, m);
      }
    }
    bagMesh.count = n; bagMesh.instanceMatrix.needsUpdate = true; if (bagMesh.instanceColor) bagMesh.instanceColor.needsUpdate = true;
  };
  placeBags();

  // ---- the aeroplanes on the field ----
  const _v = new THREE.Vector3();
  const seen = new Map();                                                            // plane -> { x, z, still, last, moving }
  const known = () => { const out = []; for (const p of o.all()) { if (!p || !p.parent) continue; group.worldToLocal(_v.copy(p.position)); if (Math.abs(_v.x - 24 * S) < 26 * S && Math.abs(_v.z) < 40 * S) out.push({ p, x: _v.x, y: p.position.y - gy, z: _v.z }); } return out; };
  const slotsLocal = (o.slots || []).map((s) => { group.worldToLocal(_v.set(s.x, 0, s.z)); return { x: _v.x, z: _v.z }; }).filter((s) => s.x < AX1 + 2);   // (the gate and the apron pads, not the hangar)
  const boxOf = (e) => { const b = planeBox(e.p), h = e.p.rotation.y - yaw; return { ...b, x: e.x, z: e.z, h, s: Math.sin(h), c: Math.cos(h) }; };
  // static things on the apron: the pilot by the gate (a 1 m post), the other vehicle at home in its bay
  const pilot = o.crew ? (group.worldToLocal(_v.set(o.crew.x, 0, o.crew.z)), { x: _v.x, z: _v.z }) : null;
  const pilotBox = pilot && { x0: -0.6, x1: 0.6, z0: -0.6, z1: 0.6, x: pilot.x, z: pilot.z, s: 0, c: 1 };
  // (a box turned a quarter, s = 1 and c = 0: its own z runs along the field's x, the way the parked vehicles face)
  const bayBox = (v) => (v === vu ? { x0: -1, x1: 1, z0: -(HITCH + PITCH * NCART + 1.2), z1: 1.6, x: UBAY.x, z: UBAY.z, s: 1, c: 0 } : { x0: -1.1, x1: 1.1, z0: -TRUCK_L / 2, z1: TRUCK_L / 2, x: TBAY.x, z: TBAY.z, s: 1, c: 0 });

  // A route for vehicle v to serve aeroplane e on side sd (+1: its left, -1: its right), or null if none fits.
  // The vehicle runs along a line beside the aeroplane, lat out from its middle (so 1.0 m more than CLEAR off the
  // wingtip), from A at one end past the stop P to B at the other; dir +1 is tail to nose. Several ways from the bay to
  // A and from B home are tried (along the bay row, by the lane north of the bays, straight across); the first whose
  // every step is CLEAR of everything is used.
  const LANE_Z = BZ + 16;
  const tidy = (pts) => pts.filter((q, k) => k === 0 || Math.hypot(q.x - pts[k - 1].x, q.z - pts[k - 1].z) > 1.2);
  function clearPath(v, pth, lead, b, obst, why) {
    for (let s = -lead; s <= pth.L; s += 0.7) {
      pth.at(Math.max(0, s), pose);
      if (s < 0) { const h = pose.h; pose.x += Math.sin(h) * s; pose.z += Math.cos(h) * s; }
      if (pose.x < AX0 - 6 || pose.x > AX1 + 2 || Math.abs(pose.z) > AZ + 1) { if (why) why.push(`off the apron at ${pose.x.toFixed(0)}, ${pose.z.toFixed(0)}`); return false; }
      for (const ob of obst) if (rectHitsBox(pose.x, pose.z, pose.h, v.hw, v.hl, ob, CLEAR)) { if (why) why.push(`too near something at ${ob.x.toFixed(0)}, ${ob.z.toFixed(0)} from ${pose.x.toFixed(0)}, ${pose.z.toFixed(0)}`); return false; }
      if (rectHitsBox(pose.x, pose.z, pose.h, v.hw, v.hl, b, CLEAR)) { if (why) why.push(`too near the aeroplane at ${pose.x.toFixed(0)}, ${pose.z.toFixed(0)}`); return false; }
    }
    return true;
  }
  function route(v, e, sd, others, why) {
    const b = boxOf(e), half = Math.max(-b.x0, b.x1), lat = half + CLEAR + v.hw + 1.0;
    const seat = e.p.userData.pilotSeat, wz = clamp(seat && isFinite(seat.z) ? seat.z - 0.4 : (b.z0 + b.z1) * 0.55, b.z0 + 1, b.z1 - 1);
    const L2W = (lx, lz) => ({ x: b.x + lx * b.c + lz * b.s, z: b.z - lx * b.s + lz * b.c });
    const obst = others.map(boxOf); if (pilotBox) obst.push(pilotBox);
    const other = VEH.find((w) => w !== v); if (other.state === 'home') obst.push(bayBox(other));
    const bay = { x: v.bay.x, z: v.bay.z }, backX = v === vu ? 24 * S - 30 : 24 * S - 24, inX = v.bay.x - (v === vu ? 13 : 9), trail = v === vu ? HITCH + PITCH * NCART : 0;
    const park = makePath([{ x: inX, z: v.bay.z }, bay]);
    for (const dir of [1, -1]) {
      // (the truck stops with its hose cabinet level with the wing; the tug a little short of it)
      const stopZ = v === vu ? wz - dir * 1.5 : wz - dir * (TRUCK_L / 2 - 1.6);
      const A = L2W(sd * lat, dir > 0 ? b.z0 - 9 : b.z1 + 9), P = L2W(sd * lat, stopZ), Bp = L2W(sd * lat, dir > 0 ? b.z1 + 7 : b.z0 - 7);
      const gos = [
        [bay, { x: A.x, z: bay.z, r: 5 }, P],
        [bay, { x: EXIT_X, z: bay.z, r: 3 }, { x: EXIT_X, z: LANE_Z, r: 4 }, { x: A.x, z: LANE_Z, r: 5 }, { ...A, r: 5 }, P],
        [bay, { x: EXIT_X, z: bay.z, r: 3 }, { x: EXIT_X, z: LANE_Z, r: 4 }, { ...A, r: 6 }, P],
      ];
      const backs = [
        [P, { ...Bp, r: 6 }, { x: backX, z: Bp.z, r: 5 }, { x: backX, z: v.bay.z, r: 3 }, { x: inX, z: v.bay.z }],
        [P, { ...Bp, r: 6 }, { x: backX, z: LANE_Z, r: 5 }, { x: backX, z: v.bay.z, r: 3 }, { x: inX, z: v.bay.z }],
      ];
      let go = null, back = null;
      for (const g of gos) {
        if (g.length === 3 && (dir < 0 || A.x < bay.x + 8 || b.c < 0.999 || P.z - bay.z < 6)) continue;      // (the bay-row way only for an aeroplane standing square, east of the bay)
        const pth = makePath(tidy(g)); if (clearPath(v, pth, 0, b, obst, why)) { go = pth; break; }
      }
      if (!go) continue;
      for (const k of backs) { const pth = makePath(tidy(k)); if (clearPath(v, pth, trail, b, obst, why)) { back = pth; break; } }
      if (!back || !clearPath(v, park, trail, b, obst, why)) continue;
      return { go, back, park, wz, lat, stopZ, sd, dir };
    }
    return null;
  }

  // ---- each frame ----
  let now = 0, nextLook = 4 + rng() * 6, lastOut = null;
  const lastFuel = new WeakMap(), lastBags = new WeakMap(), retry = new WeakMap();
  function drive(v, dt, target, vmax, viewerL) {
    const rem = target - v.s;
    if (rem <= 0.02) { v.v = 0; return true; }
    let vt2 = Math.min(vmax, Math.sqrt(2 * 1.4 * rem) + 0.25);
    if (viewerL) { const pz = v.obj.position, fx = Math.sin(v.obj.rotation.y), fz = Math.cos(v.obj.rotation.y), dx = viewerL.x - pz.x, dz = viewerL.z - pz.z, al = dx * fx + dz * fz; if (al > -1.5 && al < v.hl + 5 && Math.abs(dx * fz - dz * fx) < v.hw + 1.2) vt2 = 0; }
    if (v.wait) vt2 = 0;
    v.v += clamp(vt2 - v.v, -4 * dt, 1.8 * dt);
    v.s = Math.min(target, v.s + Math.max(0, v.v) * dt);
    return false;
  }
  function update(dt, viewer) {
    if (!viewer) return;
    const d = Math.hypot(viewer.x - ap.x, viewer.z - ap.z);
    group.visible = d < 1400;
    if (d > 900) return;                                                             // (nobody sees it: everything waits where it is)
    dt = Math.min(dt, 0.1); now += dt;
    const viewerL = d < 400 ? group.worldToLocal(_v.set(viewer.x, 0, viewer.z)).clone() : null;
    const list = known();
    // which aeroplanes are standing still, and which are moving on the ground near the vehicles
    for (const e of list) {
      let st = seen.get(e.p); if (!st) { st = { x: e.x, z: e.z, still: 0 }; seen.set(e.p, st); }
      const moved = Math.hypot(e.x - st.x, e.z - st.z) > 0.03 * Math.max(1, dt * 60);
      st.moving = moved && e.y < 12; st.still = moved || e.y > 1.2 ? 0 : st.still + dt; st.x = e.x; st.z = e.z;
    }
    for (const v of VEH) {
      if (v.state === 'home') continue;
      v.wait = list.some((e) => seen.get(e.p).moving && e.p !== v.plane && Math.hypot(e.x - v.obj.position.x, e.z - v.obj.position.z) < 45);
    }
    // a job: a still aeroplane on a slot that has not been seen to for ten minutes; the truck first, the tug a little after
    if (now > nextLook) {
      nextLook = now + 3;
      for (const v of (lastOut === vt ? [vu, vt] : VEH)) {                          // (they take turns: the one that did not go last looks first)
        if (v.state !== 'home') continue;
        const served = v === vt ? lastFuel : lastBags;
        const cand = list.filter((e) => seen.get(e.p).still > (v === vt ? 12 : 20) && slotsLocal.some((s) => Math.hypot(s.x - e.x, s.z - e.z) < 4) && now > (served.get(e.p) ?? -1e9) + 600 && now > (retry.get(e.p) ?? 0));
        for (const e of cand) {
          const others = list.filter((x) => x !== e && x.y < 3);
          const otherV = VEH.find((w) => w !== v);
          const busySide = otherV.plane === e.p ? otherV.route.sd : 0;
          let r = null;
          for (const sd of busySide ? [-busySide] : v === vt ? [-1, 1] : [1, -1]) { r = route(v, e, sd, others); if (r) break; }   // (coming up from behind the tail, the truck's hose side is the aeroplane's right)
          if (!r) { retry.set(e.p, now + 45); continue; }
          // and keep clear of everywhere the other vehicle has still to go while it is out (4.2 m between the middles
          // of the two paths: the bay rows are 4.5 m apart)
          if (otherV.state !== 'home' && otherV.route) {
            const R2 = otherV.route, rest = otherV.state === 'go' ? [[R2.go, otherV.s], [R2.back, 0], [R2.park, 0]] : otherV.state === 'work' ? [[R2.go, R2.go.L - 12], [R2.back, 0], [R2.park, 0]] : otherV.state === 'back' ? [[R2.back, otherV.s - 12], [R2.park, 0]] : [[R2.back, R2.back.L - 12], [R2.park, otherV.s]];
            const theirs = []; for (const [pth, s0] of rest) for (let s2 = Math.max(0, s0); s2 <= pth.L; s2 += 1.5) { pth.at(s2, pose); theirs.push(pose.x, pose.z); }
            let clash = false;
            for (const pth of [r.go, r.back, r.park]) for (let s1 = 0; s1 <= pth.L && !clash; s1 += 1.5) { pth.at(s1, pose); for (let k = 0; k < theirs.length; k += 2) if (Math.hypot(pose.x - theirs[k], pose.z - theirs[k + 1]) < 4.2) { clash = true; break; } }
            if (clash) continue;
          }
          lastOut = v; v.plane = e.p; v.route = r; v.path = r.go; v.s = 0; v.v = 0; v.state = 'go'; v.t = 0; v.home = { x: e.x, z: e.z };
          // the hose: from the reel to the tank 1.4 m in from the wingtip, at the wing's height (the truck faces the tail,
          // so the aeroplane is on its +x side when it is on the aeroplane's left)
          // (dir +1: the truck faces the nose, so the aeroplane is on its +x side when the truck is on the aeroplane's right)
          if (v === vt) { const bb = boxOf(e); setHose(truck, -r.dir * r.sd * (r.lat - (Math.max(-bb.x0, bb.x1) - 1.4)), (WING_Y[e.p.userData.planeType] ?? 1.4) - F, r.dir * (r.wz - r.stopZ)); }
          break;
        }
      }
    }
    for (const v of VEH) {
      if (v.state === 'home') continue;
      const gone = !v.plane || !v.plane.parent || Math.hypot(v.plane.position.x - group.localToWorld(_v.set(v.home.x, 0, v.home.z)).x, v.plane.position.z - _v.z) > 0.8;
      if (v.state === 'go') {
        if (drive(v, dt, v.path.L, 5.5, viewerL)) { v.state = 'work'; v.t = 0; if (v === vt) truck.userData.hose.visible = !gone; }
      } else if (v.state === 'work') {
        v.t += dt;
        if (v.t > v.dwell || gone) { if (v === vt) truck.userData.hose.visible = false; (v === vt ? lastFuel : lastBags).set(v.plane, now); v.state = 'back'; v.path = v.route.back; v.s = 0; v.v = 0; }
      } else if (v.state === 'back') {
        if (drive(v, dt, v.path.L, 5.5, viewerL)) { v.state = 'park'; v.path = v.route.park; v.s = 0; v.v = 0; }
      } else if (v.state === 'park') {
        if (drive(v, dt, v.path.L, 2.2, viewerL)) { v.state = 'home'; v.path = null; v.plane = null; v.route = null; }
      }
      put(v);
    }
    if (vu.state !== 'home') placeBags();
  }
  // (for tests) every aeroplane on the field: where it is, how long it has stood, and whether each vehicle could reach it
  const probe = () => known().map((e) => { const st = seen.get(e.p) || {}, others = known().filter((x) => x.p !== e.p && x.y < 3), out = { name: e.p.userData.planeName, x: +e.x.toFixed(1), z: +e.z.toFixed(1), y: +e.y.toFixed(2), still: st.still, slot: slotsLocal.some((s2) => Math.hypot(s2.x - e.x, s2.z - e.z) < 4), box: planeBox(e.p), h: +(e.p.rotation.y - yaw).toFixed(3) };
    for (const v of VEH) for (const sd of [1, -1]) { const why = []; out[v.kind + sd] = route(v, e, sd, others, why) ? 'ok' : why[0]; } return out; });
  return { group, update, vehicles: VEH, probe, slots: slotsLocal, get now() { return now; } };
}
