// f1lift.js — the F1 Hall at Jack's Collection Mansion (collectionmansion.js), and the car lift that brings a
// life-size grand prix car up to it from Jack's road in the canyon.
//
// The mansion stands on the level top, 38 m above Jack's road, with the canyon wall in between, so a delivery cannot
// drive to the hall. Instead the flatbed (f1delivery.js) comes up Jack's road as it does for the Durango garage, backs
// up to a glass lift tower at the foot of the wall and rolls the car onto the lift's platform. The platform rises to
// the top, turns the car round, and a robot dolly carries it across a bridge to the level top, along the drive to the
// F1 Hall (buildDisplayGarage, eight bays) and backs it into its bay, nose out.
//
//   LIFT                     where the lift's door is (x, z, the way it faces) and the bridge's top end
//   buildCarLiftHome(parent, { toast })  -> a "home" in the form f1delivery.js expects of a garage:
//     site (the lift door: the truck backs up to it), width, slots (every slot is the lift platform, the car goes on to
//     its own bay from there), setCar(i, car), openDoor(i, open), amenities, update; plus hall (the F1 Hall itself)
//     and info() for tests.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { buildDisplayGarage } from './f1garages.js';
import { buildF1Car } from './gfx/f1car.js';
import { sign } from './terminal.js';
import { showNow } from './gfx/cull.js';
import { drapeStrip } from './collectionmansion.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const GLASS = new THREE.MeshLambertMaterial({ color: 0xcfeaf6, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const RED = 0xd3101c, WHITE = 0xf6f6f2, DARK = 0x1c1e22, STEEL = 0x8a9097, CONC = 0xb9bab5, LBLUE = 0x7fd0f5;

// The lift's door faces Jack's road (the road runs west here, toward Jack's Station). The truck's lane is 13 m out from
// the door line (f1delivery.js garageArrival). route.js FLAT_PADS cuts the canyon wall level behind it.
export const LIFT = { x: -6289.42, z: -2165.49, yaw: -2.807, from: -1, road: { x: -6293.10, z: -2176.07 } };
// the F1 Hall: north of the mansion, its doors facing the canyon (north), on the mansion's pad
export const F1_HALL = { x: -6300, z: -2062, y: 93.5, yaw: Math.PI };

export function buildCarLiftHome(parent, { toast = () => {} } = {}) {
  const root = new THREE.Group(); root.name = 'f1-car-lift'; parent.add(root);
  const c = Math.cos(LIFT.yaw), s = Math.sin(LIFT.yaw);
  const toW = (u, v) => [LIFT.x + u * c + v * s, LIFT.z - u * s + v * c];
  const lowY = heightAt(LIFT.x, LIFT.z);
  // the top: the level ground behind the wall (sampled out along the lift's back); the bridge ends where the land is that high
  const back = (t) => toW(0, -t);
  let topY = -Infinity; for (let t = 50; t <= 58; t += 2) { const [x, z] = back(t); topY = Math.max(topY, heightAt(x, z)); }
  topY += 0.05;
  let tL = 40; for (let t = 12; t < 70; t += 0.5) { const [x, z] = back(t); if (heightAt(x, z) >= topY - 0.25) { tL = t; break; } }
  const Ht = topY - lowY;                                   // how far the platform rises
  const HW = 4.2, Z0 = -0.4, Z1 = -9.4, ZC = -4.9, H = Ht + 5.2;   // tower half width, front and back face, middle, height

  const grp = new THREE.Group(); grp.position.set(LIFT.x, lowY, LIFT.z); grp.rotation.y = LIFT.yaw; root.add(grp);
  const parts = [], lit = [];
  const P = (geo, color, x, y, z, list = parts) => list.push({ geo, color, x, y, z });
  // the base, the pit floor, the apron to the road
  P(B(2 * HW + 1.2, 1.2, Z0 - Z1 + 1.4), CONC, 0, -0.6, ZC);
  P(B(2 * HW - 0.6, 0.04, Z0 - Z1 - 0.6), 0x3a3d42, 0, 0.02, ZC);
  // four red columns, glass sides and front, steel rings every 6 m
  for (const x of [-HW, HW]) for (const z of [Z0, Z1]) P(B(0.5, H, 0.5), RED, x, H / 2, z);
  for (let y = 4.2; y < H - 0.5; y += 6) { for (const x of [-HW, HW]) P(B(0.24, 0.3, Z0 - Z1), STEEL, x, y, ZC); P(B(2 * HW, 0.3, 0.24), STEEL, 0, y, Z0); P(B(2 * HW, 0.3, 0.24), STEEL, 0, y, Z1); }
  for (const x of [-HW, HW]) { const g = new THREE.Mesh(B(0.06, H - 0.4, Z0 - Z1 - 0.5), GLASS); g.position.set(x, H / 2, ZC); grp.add(g); }
  { const g = new THREE.Mesh(B(2 * HW - 0.5, H - 4.2, 0.06), GLASS); g.position.set(0, 4.0 + (H - 4.2) / 2, Z0); grp.add(g); }
  // the back: concrete up to the bridge, then open to it
  P(B(2 * HW, Ht - 0.4, 0.4), CONC, 0, (Ht - 0.4) / 2, Z1 - 0.1);
  // the guide rails and the machine house on top with the name
  for (const x of [-3.7, 3.7]) P(B(0.18, H - 1, 0.3), DARK, x, (H - 1) / 2, ZC);
  P(B(2 * HW + 0.8, 0.5, Z0 - Z1 + 0.8), WHITE, 0, H + 0.25, ZC); P(B(2 * HW + 1.0, 0.2, Z0 - Z1 + 1.0), RED, 0, H, ZC);
  P(B(4.6, 2.2, 5.0), WHITE, 0, H + 1.6, ZC); P(B(4.7, 0.25, 5.1), RED, 0, H + 2.7, ZC);
  P(B(2 * HW + 0.6, 0.06, 0.06), LBLUE, 0, H - 0.2, Z0 + 0.3, lit);
  P(B(6.4, 0.08, 0.1), 0xfff3cf, 0, 3.9, Z0 + 0.25, lit);                              // a light over the door
  for (let y = 6; y < H - 2; y += 6) P(B(0.08, 1.2, 0.08), 0xfff3cf, -HW + 0.4, y, Z0 + 0.05, lit);
  sign(grp, "COLLECTION MANSION · CAR LIFT", '#1c1e22', '#f6f6f2', 7.6, 0.9, 0, H - 1.0, Z0 + 0.32, 0, { lit: true });
  // the road apron in front of the door
  P(B(7, 0.06, 3.2), 0x55575c, 0, 0.03, 1.4);
  // the bridge from the top of the tower to the level top: a deck, glass railings on red posts, piers to the ground
  const bLen = tL - (-Z1) + 0.3, bMid = -(-Z1 + bLen / 2) + 0.15;
  P(B(6.6, 0.5, bLen), WHITE, 0, Ht - 0.25, bMid); P(B(6.8, 0.12, bLen), RED, 0, Ht - 0.56, bMid);
  P(B(5.6, 0.03, bLen), 0x55575c, 0, Ht + 0.015, bMid);
  for (const x of [-3.25, 3.25]) {
    P(B(0.12, 0.1, bLen), RED, x, Ht + 1.1, bMid);
    for (let k = 0; k <= Math.round(bLen / 3); k++) P(B(0.1, 1.1, 0.1), DARK, x, Ht + 0.55, -(-Z1) - k * (bLen / Math.round(bLen / 3)));
    const g = new THREE.Mesh(B(0.04, 1.0, bLen), GLASS); g.position.set(x, Ht + 0.55, bMid); grp.add(g);
  }
  for (let t = -Z1 + 6; t < tL - 2; t += 8) {
    const [x, z] = toW(0, -t), gy = heightAt(x, z) - lowY;
    if (gy > Ht - 2) continue;
    const h = Ht - 0.5 - gy + 0.6;
    for (const px of [-2.2, 2.2]) P(B(0.7, h, 0.7), CONC, px, gy - 0.6 + h / 2, -t);
  }
  // a glass gate where the bridge meets the shaft (you can look, not fall)
  { const g = new THREE.Mesh(B(6.0, 1.2, 0.06), GLASS); g.position.set(0, Ht + 0.6, Z1 - 0.3); grp.add(g); P(B(6.1, 0.1, 0.1), RED, 0, Ht + 1.2, Z1 - 0.3); }
  const pm = new THREE.Mesh(mergeParts(parts), PART_MAT); pm.castShadow = true; pm.receiveShadow = true; grp.add(pm);
  grp.add(new THREE.Mesh(mergeParts(lit), LIT));
  // solid: the tower; the bridge deck is walkable with railings
  { const [x, z] = toW(0, ZC); addBlocker(x, z, LIFT.yaw, HW + 0.3, (Z0 - Z1) / 2 + 0.3, lowY + H + 0.6); }
  { const [x, z] = toW(0, bMid); addWalkable(x, z, LIFT.yaw, 3.3, bLen / 2, topY);
    for (const u of [-3.25, 3.25]) { const [bx, bz] = toW(u, bMid); addBlocker(bx, bz, LIFT.yaw, 0.1, bLen / 2, topY + 1.2, topY - 0.6); } }

  // the platform (it moves) and the bottom door (it slides up)
  const platform = new THREE.Group(); grp.add(platform);
  { const pp = [];
    pp.push({ geo: B(6.6, 0.3, 8.0), color: 0x2a2c30, x: 0, y: -0.15, z: 0 });
    for (const x of [-3.2, 3.2]) pp.push({ geo: B(0.2, 0.32, 8.0), color: RED, x, y: -0.15, z: 0 });
    pp.push({ geo: new THREE.CylinderGeometry(2.9, 2.9, 0.04, 40), color: 0x3a3d42, x: 0, y: 0.02, z: 0 });
    const m = new THREE.Mesh(mergeParts(pp), PART_MAT); m.receiveShadow = true; platform.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.92, 0.04, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: LBLUE, toneMapped: false })); ring.position.y = 0.05; platform.add(ring); }
  const PLAT0 = 0.32;                                       // the platform's top at the bottom
  platform.position.set(0, PLAT0, ZC);
  const door = new THREE.Mesh(B(6.6, 3.8, 0.08), GLASS); door.position.set(0, 1.95, Z0 + 0.1); grp.add(door);
  const doorState = { open: 0, hold: false };
  root.traverse((o) => { if (o.isMesh) o.userData.noCull = true; });

  // ---- the F1 Hall and the drive to it ----
  const hall = buildDisplayGarage(root, { x: F1_HALL.x, z: F1_HALL.z, y: F1_HALL.y, yaw: F1_HALL.yaw, bays: 8, name: "JACK'S COLLECTION MANSION · F1 HALL" });
  const [lx, lz] = back(tL + 1.5);
  const front = (i) => ({ x: hall.slots[i].x, z: F1_HALL.z - 13 });
  root.add(drapeStrip([[lx, lz], back(tL + 12), [F1_HALL.x + 12, F1_HALL.z - 16], [F1_HALL.x, F1_HALL.z - 15]], 3.2, 0x5b5d62, 0.06));
  root.add(drapeStrip([[F1_HALL.x - hall.width / 2 - 2, F1_HALL.z - 9], [F1_HALL.x + hall.width / 2 + 2, F1_HALL.z - 9]], 8.6, 0x6a6c71, 0.05));

  // ---- the delivery's last part: up, round, across and into the bay ----
  const platW = toW(0, ZC);
  const slots = Array.from({ length: 8 }, () => ({ x: platW[0], z: platW[1], y: lowY + PLAT0 + 0.14, yaw: LIFT.yaw, u: 0 }));
  let live = false, job = null;                              // job: { i, car, obj, phase, t, path, s }
  const _p = {};
  function mkPath(pts) {
    const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][2] - pts[k - 1][2]));
    return { pts, cum, L: cum[cum.length - 1], at(sv, o) {
      sv = Math.max(0, Math.min(this.L, sv)); let k = 1; while (k < cum.length - 1 && cum[k] < sv) k++;
      const a = pts[k - 1], b = pts[k], f = (sv - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1);
      o.x = a[0] + (b[0] - a[0]) * f; o.z = a[2] + (b[2] - a[2]) * f; o.y = a[1] + (b[1] - a[1]) * f; o.hx = b[0] - a[0]; o.hz = b[2] - a[2]; return o; } };
  }
  const groundAt = (x, z) => {
    // on the bridge: the deck; on the drive: the ground; on the hall's slab: its floor
    const dx = x - F1_HALL.x, dz = z - F1_HALL.z;
    if (Math.abs(dx) < hall.width / 2 + 0.6 && dz > -0.6 && dz < 9.6) return F1_HALL.y + 0.06;
    return heightAt(x, z) + 0.03;
  };
  function makeCarObj(car) {
    const g = new THREE.Group();
    const dolly = new THREE.Mesh(mergeParts([{ geo: B(2.0, 0.12, 4.4), color: 0x2a2c30, y: 0.06 }, { geo: B(2.06, 0.03, 0.1), color: LBLUE, y: 0.1, z: 2.2 }, { geo: B(2.06, 0.03, 0.1), color: RED, y: 0.1, z: -2.2 }]), PART_MAT);
    g.add(dolly);
    const m = buildF1Car({ ...car.build, wheels: 'fixed' }); m.position.y = 0.12; m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.noCull = true; } }); g.add(m);
    root.add(g); showNow(g);
    return g;
  }
  function start(i, car) {
    hall.setCar(i, null);
    const obj = makeCarObj(car);
    job = { i, car, obj, phase: 'up', t: 0, yaw: LIFT.yaw };
    doorState.hold = false;
  }
  function update(dt, px, pz) {
    hall.update(dt, px, pz);
    live = true;
    // the bottom door
    const want = doorState.hold || (job && job.phase === 'wait') ? 1 : 0;
    if (doorState.open !== want) { doorState.open = Math.max(0, Math.min(1, doorState.open + (want ? 1 : -1) * dt * 0.7)); door.position.y = 1.95 + doorState.open * 3.6; door.scale.y = 1 - doorState.open * 0.85; }
    if (!job) {
      if (platform.position.y > PLAT0) platform.position.y = Math.max(PLAT0, platform.position.y - dt * 2.2);   // empty: back down
      return;
    }
    job.t += dt;
    const o = job.obj;
    if (job.phase === 'up') {
      platform.position.y = Math.min(PLAT0 + Ht, PLAT0 + job.t * 1.6);
      o.position.set(platW[0], lowY + platform.position.y, platW[1]); o.rotation.y = LIFT.yaw;
      if (platform.position.y >= PLAT0 + Ht - 1e-3 && job.t > 2) { job.phase = 'turn'; job.t = 0; }
    } else if (job.phase === 'turn') {
      const k = Math.min(1, job.t / 4), e = k * k * (3 - 2 * k);
      o.rotation.y = LIFT.yaw + Math.PI * e; platform.rotation.y = Math.PI * e;
      if (k >= 1) {
        platform.rotation.y = 0;
        // across the bridge (on the deck's height), then along the drive to the front of the bay
        const f = front(job.i), pts = [[o.position.x, topY + 0.02, o.position.z]];
        for (let t = -ZC + 1; t <= tL; t += 3) { const [x, z] = back(t); pts.push([x, topY + 0.02, z]); }
        const curve = [back(tL + 6), back(tL + 12), [F1_HALL.x + 12, F1_HALL.z - 18], [f.x + Math.sign(F1_HALL.x + 12 - f.x) * 6, f.z - 3], [f.x, f.z]];
        let last = pts[pts.length - 1];
        for (const [x, z] of curve) {
          const n = Math.max(1, Math.ceil(Math.hypot(x - last[0], z - last[2]) / 2));
          for (let k2 = 1; k2 <= n; k2++) { const xx = last[0] + (x - last[0]) * k2 / n, zz = last[2] + (z - last[2]) * k2 / n; pts.push([xx, groundAt(xx, zz), zz]); }
          last = pts[pts.length - 1];
        }
        job.path = mkPath(pts); job.s = 0; job.phase = 'drive'; job.t = 0;
      }
    } else if (job.phase === 'drive') {
      const L = job.path.L, v = Math.min(3, 0.6 + job.t * 0.8, Math.sqrt(2 * 0.8 * Math.max(0, L - job.s)) + 0.2);
      job.s = Math.min(L, job.s + v * dt);
      job.path.at(job.s, _p);
      o.position.set(_p.x, _p.y, _p.z);
      if (Math.hypot(_p.hx, _p.hz) > 1e-3) { const want = Math.atan2(_p.hx, _p.hz); let d = want - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * 3); }
      if (job.s >= L - 0.02) { job.phase = 'face'; job.t = 0; job.yaw0 = o.rotation.y; hall.openDoor(job.i, true); }
    } else if (job.phase === 'face') {
      const k = Math.min(1, job.t / 4), e = k * k * (3 - 2 * k), sl = hall.slots[job.i];
      let d = sl.yaw - job.yaw0; d = Math.atan2(Math.sin(d), Math.cos(d));
      o.rotation.y = job.yaw0 + d * e;
      if (k >= 1) { job.phase = 'in'; job.t = 0; job.from = o.position.clone(); }
    } else if (job.phase === 'in') {
      const sl = hall.slots[job.i], dist = Math.hypot(sl.x - job.from.x, sl.z - job.from.z), dur = Math.max(4, dist / 1.4), k = Math.min(1, job.t / dur), e = k * k * (3 - 2 * k);
      const x = job.from.x + (sl.x - job.from.x) * e, z = job.from.z + (sl.z - job.from.z) * e;
      o.position.set(x, groundAt(x, z), z);
      if (k >= 1) {
        root.remove(o); hall.setCar(job.i, job.car); hall.openDoor(job.i, false);
        toast(`🏎 Your ${job.car.name} is in bay ${job.i + 1} of the F1 Hall at Jack's Collection Mansion.`, 6000);
        job = null;
      }
    }
  }
  return {
    root, hall, slots, width: 7, site: { x: LIFT.x, z: LIFT.z, y: lowY, yaw: LIFT.yaw, from: LIFT.from },
    cars: hall.cars, lift: { lowY, topY, tL, platform },
    setCar(i, car) {
      if (!car) { hall.setCar(i, null); return; }
      if (!live) { hall.setCar(i, car); return; }               // already delivered before this visit: straight into its bay
      if (job) { root.remove(job.obj); hall.setCar(job.i, job.car); job = null; }   // (a second car while one is still on its way: the first jumps home)
      start(i, car);
    },
    openDoor(i, open) { doorState.hold = !!open; },
    amenities: (px, pz) => hall.amenities(px, pz),
    update,
    info: () => ({ job: job && { phase: job.phase, bay: job.i, car: job.car.id, s: job.path ? Math.round(job.s) : null, L: job.path ? Math.round(job.path.L) : null }, platformY: +(lowY + platform.position.y).toFixed(2), lowY: +lowY.toFixed(2), topY: +topY.toFixed(2), bridge: +tL.toFixed(1) }),
    finishNow() { if (job) { root.remove(job.obj); hall.setCar(job.i, job.car); hall.openDoor(job.i, false); job = null; } platform.position.y = PLAT0; },
  };
}
