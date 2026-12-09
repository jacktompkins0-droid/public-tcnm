// Warehouse kit: the things that move goods by hand and by pallet. Real sizes, in metres; front is +z.
//   buildForklift({ color })     a counterbalance fork-lift truck (3.6 m with its forks, 1.15 m wide, guard 2.15 m up)
//       -> { group, wheels, forks, mount, setLift(y), length }   mount: put a pallet here; setLift(0..2.6): fork height
//   cartonPallet(tint)           a wooden pallet (1.2 x 1.0 m) with three layers of cartons, wrapped: one Mesh, origin under it
//   carton(k)                    one cardboard carton
//   buildHandTruck(boxes)        a courier's dolly: two wheels, a toe plate, a tall frame, 0..4 cartons on it
//       -> { group, tilt(a), setBoxes(n) }                       origin: on the ground under the axle; pushed from behind (-z)
//   addOperator(forklift, look)  seats a driver (the shared person, legs folded, hands on the wheel) on a fork-lift
//   forkliftPlan(start, steps)   a fork-lift's round as a list of steps, read from a clock: -> { total, at(t) }
//   createForkliftRun(o)         a fork-lift with its driver and a pallet that works a round by itself (and blocks the way)
//   rackGeometry / rackPalletGeometry   pallet racking and a plain wrapped pallet for its shelves (instanced)
// One merged mesh for each rigid part (PART_MAT); geometry is cached, so any number of them costs little.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';
import { makeRig, dressRig, animateHuman } from './human.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const DK = 0x24262a, STEEL = 0x6b7079, TYRE = 0x1b1c1f, WOOD = 0xc9a26a, CARD = 0xb98a56;
const _geo = new Map();
const cached = (key, make) => { if (!_geo.has(key)) _geo.set(key, mergeParts(make())); return _geo.get(key); };

// ------------------------------------------------------------------ a pallet of cartons
export function cartonPallet(tint = 0xc8102e) {
  const geo = cached('pallet|' + tint, () => {
    const P = [];
    for (const x of [-0.55, 0, 0.55]) P.push({ geo: B(0.1, 0.09, 1.0), color: 0xb08a58, x, y: 0.045 });
    for (let k = 0; k < 7; k++) P.push({ geo: B(1.2, 0.022, 0.1), color: WOOD, y: 0.101, z: -0.45 + k * 0.15 });
    // three layers of four cartons, each layer turned a little so it reads as stacked by hand; a band of tape on each
    for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 0.29 : -0.29), z = (i < 2 ? -0.24 : 0.24), y = 0.112 + 0.2 + l * 0.4;
      P.push({ geo: B(0.56, 0.4, 0.46), color: (l + i) % 2 ? CARD : 0xc2955f, x, y, z });
      P.push({ geo: B(0.57, 0.05, 0.06), color: 0xe9dcc0, x, y: y + 0.1, z });
    }
    // the wrapper's coloured band round the top layer, a label on two faces
    P.push({ geo: B(1.17, 0.12, 0.95), color: tint, y: 0.112 + 1.02 });
    for (const s of [1, -1]) P.push({ geo: B(0.3, 0.2, 0.01), color: 0xf6f6f2, x: -0.2, y: 0.62, z: s * 0.476 });
    return P;
  });
  const m = new THREE.Mesh(geo, PART_MAT); m.castShadow = true; return m;
}
export const PALLET = { w: 1.2, d: 1.0, h: 1.32 };

// ------------------------------------------------------------------ the fork-lift truck
export function buildForklift({ color = 0xf2b21a } = {}) {
  const group = new THREE.Group(), wheels = [];
  const body = cached('forklift|' + color, () => {
    const P = [];
    // the chassis, the engine hood under the seat, the rounded counterweight at the back
    P.push({ geo: B(1.05, 0.5, 1.75), color, y: 0.62, z: -0.3 });
    P.push({ geo: B(0.95, 0.34, 1.0), color, y: 1.02, z: -0.55 });
    P.push({ geo: CY(0.575, 0.575, 0.62, 20), color: DK, y: 0.66, z: -1.02, sz: 0.62 });
    P.push({ geo: B(1.15, 0.62, 0.32), color: DK, y: 0.66, z: -1.02 });
    P.push({ geo: B(1.1, 0.1, 1.5), color: DK, y: 0.36, z: -0.25 });
    // mudguards over the front wheels, the floor, the dash and the steering column and wheel
    for (const s of [1, -1]) P.push({ geo: B(0.2, 0.08, 0.8), color, x: s * 0.5, y: 0.78, z: 0.48 });
    P.push({ geo: B(0.9, 0.5, 0.16), color, y: 0.98, z: 0.42 });
    P.push({ geo: CY(0.025, 0.025, 0.5, 8), color: DK, y: 1.32, z: 0.3, rx: -0.5 });
    P.push({ geo: new THREE.TorusGeometry(0.17, 0.022, 8, 20), color: DK, y: 1.53, z: 0.19, rx: Math.PI / 2 - 0.5 });
    // the seat and its back
    P.push({ geo: B(0.48, 0.1, 0.46), color: 0x33363b, y: 1.24, z: -0.42 });
    P.push({ geo: B(0.46, 0.5, 0.09), color: 0x33363b, y: 1.52, z: -0.66, rx: -0.12 });
    // the overhead guard: four posts and a slatted roof
    for (const [x, z, lean] of [[-0.5, 0.52, 0.1], [0.5, 0.52, 0.1], [-0.5, -0.92, 0], [0.5, -0.92, 0]]) P.push({ geo: B(0.06, 1.42, 0.06), color: DK, x, y: 1.48, z: z - lean * 0.6, rx: lean });
    P.push({ geo: B(1.1, 0.05, 0.06), color: DK, y: 2.17, z: 0.4 }); P.push({ geo: B(1.1, 0.05, 0.06), color: DK, y: 2.17, z: -0.92 });
    for (const s of [1, -1]) P.push({ geo: B(0.06, 0.05, 1.36), color: DK, x: s * 0.52, y: 2.17, z: -0.26 });
    for (let k = 0; k < 5; k++) P.push({ geo: B(0.98, 0.025, 0.04), color: DK, y: 2.17, z: 0.18 - k * 0.22 });
    // lamps, the amber beacon, the gas bottle lying on the counterweight
    for (const s of [1, -1]) { P.push({ geo: CY(0.06, 0.06, 0.05, 12), color: 0xfff2cc, x: s * 0.46, y: 2.08, z: 0.46, rx: Math.PI / 2 }); P.push({ geo: B(0.1, 0.08, 0.03), color: 0xd0202e, x: s * 0.42, y: 0.92, z: -1.36 }); }
    P.push({ geo: CY(0.06, 0.06, 0.1, 12), color: 0xff9a1a, y: 2.25, z: -0.8 });
    P.push({ geo: CY(0.15, 0.15, 0.62, 14), color: 0xd8dadc, y: 1.2, z: -1.08, rz: Math.PI / 2 });
    // the mast: two channels, cross bars, the lift chains
    for (const s of [1, -1]) P.push({ geo: B(0.09, 2.05, 0.12), color: DK, x: s * 0.36, y: 1.14, z: 0.74 });
    for (const y of [0.3, 1.2, 2.12]) P.push({ geo: B(0.8, 0.08, 0.06), color: DK, y, z: 0.71 });
    for (const s of [1, -1]) P.push({ geo: B(0.02, 1.9, 0.02), color: STEEL, x: s * 0.12, y: 1.15, z: 0.76 });
    return P;
  });
  const bm = new THREE.Mesh(body, PART_MAT); bm.castShadow = true; group.add(bm);
  // wheels: big drive wheels at the front, small steer wheels under the counterweight
  const tyre = (r, w) => cached(`flwheel|${r}|${w}`, () => [{ geo: CY(r, r, w, 20), color: TYRE, rz: Math.PI / 2 }, { geo: CY(r * 0.55, r * 0.55, w + 0.02, 14), color: 0xd9a514, rz: Math.PI / 2 }]);
  for (const [x, z, r, w] of [[-0.5, 0.42, 0.3, 0.2], [0.5, 0.42, 0.3, 0.2], [-0.46, -0.98, 0.23, 0.16], [0.46, -0.98, 0.23, 0.16]]) {
    const m = new THREE.Mesh(tyre(r, w), PART_MAT); m.position.set(x, r, z); m.userData.r = r; group.add(m); wheels.push(m);
  }
  // the carriage that rides up the mast: the backrest and the two forks
  const forks = new THREE.Group(); group.add(forks);
  forks.add(new THREE.Mesh(cached('flforks', () => {
    const P = [];
    P.push({ geo: B(0.92, 0.36, 0.05), color: DK, y: 0.24, z: 0.83 });
    for (let k = 0; k < 6; k++) P.push({ geo: B(0.03, 0.9, 0.03), color: DK, x: -0.4 + k * 0.16, y: 0.78, z: 0.83 });
    P.push({ geo: B(0.92, 0.04, 0.04), color: DK, y: 1.23, z: 0.83 });
    for (const s of [1, -1]) { P.push({ geo: B(0.1, 0.4, 0.045), color: STEEL, x: s * 0.28, y: 0.2, z: 0.87 }); P.push({ geo: B(0.1, 0.04, 1.07), color: STEEL, x: s * 0.28, y: 0.02, z: 1.4 }); }
    return P;
  }), PART_MAT));
  const mount = new THREE.Group(); mount.position.set(0, 0.045, 1.42); forks.add(mount);
  const setLift = (y = 0) => { forks.position.y = 0.06 + Math.max(0, Math.min(2.6, y)); };
  setLift(0);
  return { group, wheels, forks, mount, setLift, length: 3.6 };
}

// ------------------------------------------------------------------ the courier's hand truck (a dolly)
const CARTON = { w: 0.46, h: 0.34, d: 0.36 };
// one carton (0.46 x 0.34 x 0.36 m), origin at its middle
export function carton(k = 0) { return new THREE.Mesh(cached('carton|' + (k % 2), () => [{ geo: B(CARTON.w, CARTON.h, CARTON.d), color: k % 2 ? 0xc2955f : CARD }, { geo: B(CARTON.w + 0.006, 0.05, 0.06), color: 0xe9dcc0, y: 0.08 }]), PART_MAT); }
export function buildHandTruck(boxes = 3) {
  const group = new THREE.Group(), tip = new THREE.Group(); tip.position.y = 0.13; group.add(tip);
  // (tip turns about the axle: upright when it stands, leant back when it is pushed)
  const frame = new THREE.Mesh(cached('handtruck', () => {
    const P = [];
    for (const s of [1, -1]) { P.push({ geo: CY(0.016, 0.016, 1.18, 8), color: 0xc8102e, x: s * 0.17, y: 0.55, z: 0 }); P.push({ geo: CY(0.13, 0.13, 0.05, 16), color: TYRE, x: s * 0.24, y: 0, z: -0.02, rz: Math.PI / 2 }); P.push({ geo: CY(0.06, 0.06, 0.06, 12), color: 0xd0d3d6, x: s * 0.24, y: 0, z: -0.02, rz: Math.PI / 2 }); }
    for (const y of [0.25, 0.6, 0.95]) P.push({ geo: B(0.34, 0.03, 0.016), color: 0xc8102e, y, z: 0 });
    P.push({ geo: CY(0.016, 0.016, 0.4, 8), color: DK, y: 1.16, z: -0.04, rz: Math.PI / 2 });          // the handle
    P.push({ geo: B(0.4, 0.012, 0.24), color: STEEL, y: -0.1, z: 0.13 });                               // the toe plate
    P.push({ geo: CY(0.012, 0.012, 0.5, 8), color: DK, y: 0, z: -0.02, rz: Math.PI / 2 });              // the axle
    return P;
  }), PART_MAT);
  tip.add(frame);
  const load = [];
  for (let k = 0; k < 4; k++) { const m = carton(k); m.position.set(0, -0.09 + CARTON.h / 2 + k * CARTON.h, 0.2); tip.add(m); load.push(m); }
  const setBoxes = (n) => { load.forEach((m, k) => { m.visible = k < n; }); };
  setBoxes(boxes);
  return { group, tilt: (a) => { tip.rotation.x = -a; }, setBoxes };
}

// ------------------------------------------------------------------ the driver
export function addOperator(fl, look = {}) {
  const rig = makeRig();
  dressRig(rig, { skin: 0xe0b184, hair: 0x3a2a1c, shoes: 0x1c1c20, shortSleeve: true, pants: 0x2b3a55, shirt: 0xf2c21c, hatStyle: 'cap', hatColor: 0xc8102e, ...look });
  animateHuman(rig, { speed: 0 }, 0);
  const K = 0.63;
  rig.root.scale.setScalar(K); rig.root.position.set(0, 1.3 - 1.385 * K + 0.06, -0.47);
  // seated: thighs forward, shins down, hands out to the wheel
  for (const leg of [rig.legL, rig.legR]) { leg.rotation.set(-1.42, 0, 0); leg.userData.knee.rotation.x = 1.3; leg.userData.ankle.rotation.x = 0.1; }
  for (const arm of [rig.armL, rig.armR]) { arm.rotation.set(-0.95, 0, arm === rig.armL ? -0.06 : 0.06); arm.userData.elbow.rotation.x = -0.55; }
  fl.group.add(rig.root);
  return rig;
}

// ------------------------------------------------------------------ a round, as steps
// start: { x, z, yaw } (yaw as three.js rotation.y: 0 looks along +z). steps:
//   ['go', x, z]  drive forward to    ['back', x, z]  reverse to    ['turn', yaw]  spin on the spot
//   ['lift', h]   forks to h metres   ['load', true | false]  a pallet on or off the forks   ['wait', seconds]
// at(t) -> { x, z, yaw, lift, load, v }   (v: metres a second along its nose, for the wheels)
export function forkliftPlan(start, steps, { speed = 1.5, back = 1.1, turn = 0.95, liftSpeed = 0.4 } = {}) {
  const segs = []; let x = start.x, z = start.z, yaw = start.yaw, lift = start.lift || 0, load = !!start.load, t = 0;
  for (const st of steps) {
    const a = { t0: t, x0: x, z0: z, yaw0: yaw, lift0: lift, load, x1: x, z1: z, yaw1: yaw, lift1: lift, v: 0 };
    if (st[0] === 'go' || st[0] === 'back') { a.x1 = st[1]; a.z1 = st[2]; const L = Math.hypot(a.x1 - x, a.z1 - z), sp = st[0] === 'go' ? speed : back; a.d = L / sp + 0.6; a.v = (st[0] === 'go' ? 1 : -1) * L / a.d; x = a.x1; z = a.z1; }
    else if (st[0] === 'turn') { let d = st[1] - yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; a.yaw1 = yaw + d; a.d = Math.abs(d) / turn + 0.3; yaw = a.yaw1; }
    else if (st[0] === 'lift') { a.lift1 = st[1]; a.d = Math.abs(st[1] - lift) / liftSpeed + 0.3; lift = st[1]; }
    else if (st[0] === 'load') { load = !!st[1]; a.load = load; a.d = 0.5; }
    else a.d = st[1] || 1;
    t += a.d; a.t1 = t; segs.push(a);
  }
  const ease = (k) => k * k * (3 - 2 * k);
  function at(time) {
    const tt = ((time % t) + t) % t; let a = segs[0];
    for (const q of segs) if (tt >= q.t0 && tt < q.t1) { a = q; break; }
    const u = (tt - a.t0) / a.d, k = ease(u);
    return { x: a.x0 + (a.x1 - a.x0) * k, z: a.z0 + (a.z1 - a.z0) * k, yaw: a.yaw0 + (a.yaw1 - a.yaw0) * k, lift: a.lift0 + (a.lift1 - a.lift0) * k, load: a.load, v: a.v * 6 * u * (1 - u) };
  }
  return { total: t, at, segs };
}

// a working fork-lift: o = { parent (a Group in whose frame the round is given), y, start, steps, tint, color, look,
//   toWorld(x, z) -> [wx, wz], yaw0 (the parent's turn), addBlocker(cx, cz, yaw, hw, hl, top, bot) -> blocker, topY }
// update(dt, working): it drives its round while `working`; when not, it finishes at the round's start and waits there.
export function createForkliftRun(o) {
  const fl = buildForklift({ color: o.color }), plan = forkliftPlan(o.start, o.steps, o.pace);
  addOperator(fl, o.look);
  const pal = cartonPallet(o.tint); fl.mount.add(pal);
  o.parent.add(fl.group);
  let t = (o.phase || 0) * plan.total, blocker = null;
  if (o.addBlocker) blocker = o.addBlocker(0, 0, 0, 0.75, 1.5, o.topY, o.botY);
  function put() {
    const q = plan.at(t);
    fl.group.position.set(q.x, o.y, q.z); fl.group.rotation.y = q.yaw; fl.setLift(q.lift); pal.visible = q.load;
    if (blocker && o.toWorld) { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), [wx, wz] = o.toWorld(q.x + s * 0.3, q.z + c * 0.3), y = q.yaw + (o.yaw0 || 0); blocker.cx = wx; blocker.cz = wz; blocker.cos = Math.cos(y); blocker.sin = Math.sin(y); }
    return q;
  }
  function update(dt, working = true) {
    if (!working && t % plan.total < 0.05) { put(); return; }                       // parked at the start of its round
    const before = t; t += dt; if (!working && Math.floor(t / plan.total) > Math.floor(before / plan.total)) t = Math.ceil(before / plan.total) * plan.total;
    const q = put();
    for (const w of fl.wheels) w.rotation.x += q.v * dt / w.userData.r;
  }
  put();
  return { fl, plan, update, state: () => ({ t: +(t % plan.total).toFixed(1), total: +plan.total.toFixed(1), ...plan.at(t) }), set(tt) { t = tt; put(); }, blocker };
}

// ------------------------------------------------------------------ pallet racking
// one run of racking along x: bays 2.8 m wide and 1.1 m deep, beams at each level (heights of the beam tops, metres).
// Origin: on the floor at the middle of the run. One merged geometry (blue frames, orange beams).
export function rackGeometry(bays = 6, levels = [1.9, 3.7], top = 5.2) {
  return cached(`rack|${bays}|${levels.join()}|${top}`, () => {
    const P = [], L = bays * 2.8, x0 = -L / 2;
    for (let k = 0; k <= bays; k++) for (const z of [-0.5, 0.5]) { P.push({ geo: B(0.09, top, 0.07), color: 0x2f5fa8, x: x0 + k * 2.8, y: top / 2, z });  }
    for (let k = 0; k <= bays; k++) for (let j = 0; j < 4; j++) P.push({ geo: B(0.04, 0.04, 1.0), color: 0x2f5fa8, x: x0 + k * 2.8, y: 0.3 + j * (top - 0.6) / 3, z: 0 });
    for (const y of levels) for (const z of [-0.5, 0.5]) P.push({ geo: B(L, 0.12, 0.05), color: 0xf07a1a, x: 0, y: y - 0.06, z });
    return P;
  });
}
// a wrapped pallet for a rack shelf, drawn with few sides (they are far up and there are many): origin under it
export function rackPalletGeometry() {
  return cached('rackpallet', () => [{ geo: B(1.2, 0.12, 1.0), color: 0xb08a58, y: 0.06 }, { geo: B(1.14, 1.05, 0.94), color: 0xffffff, y: 0.12 + 0.525 }, { geo: B(1.16, 0.14, 0.96), color: 0xffffff, y: 1.0 }]);
}
