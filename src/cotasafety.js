// cotasafety.js — safety at the TX Speedway Grand Prix (the owner's ask, 9 Dec 2026): the Safety Car and its bay at the end of
// the pit lane, the marshals' walkway inside the catch fence all round the lap with its three gates (Turn 1, Turn 15 and
// the back straight) and their compounds outside, the marshals at their posts, the crane truck that lifts a crashed car
// away, the debris a hit car leaves on the track, and a ride in the Safety Car (10,000 coins, race weekend, if you are
// there before it goes out).
//
// The race itself (when the Safety Car comes out, for how long, the red flag, which bits come off) is cotarace.js: this
// file only draws it. Everything is placed along the lap with race.at(s, lat) (s along the lap, lat to the side, the same
// measure the cars use), so nothing is put down by raw x and z.
//   buildCotaSafety(group, o) -> { update(dt, near, cam), carPose(c), amenities(px, pz), ride, sc, exits, gates, walkway }
//   o: { race, extras (cotacircuit: fences.offAt / keptAt / ground), A (cotalayout at(a, n)), YAW, trackY, applePay? }
import * as THREE from 'three';
import { mergeParts } from './util.js';
import { addBlocker } from './world.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildCraneTruck } from './gfx/cranetruck.js';
import { f1WheelGeometry, F1_WHEELS } from './gfx/f1car.js';
import { sign } from './terminal.js';
import { mulberry32 } from './util.js';

// the marshals' gates in the catch fence (cota.js cuts the fence for them): s along the lap, the side of the track
export const MARSHAL_EXITS = [
  { id: 'mx-t1', name: 'Turn 1', s: 820, side: -1 },
  { id: 'mx-t15', name: 'Turn 15', s: 7820, side: 1 },
  { id: 'mx-back', name: 'the back straight', s: 5420, side: 1 },
];
// the Paddock Shuttle's own two gates (paddockbus.js, 9 Dec 2026): the bus from the main paddock comes out of the drivers'
// tunnel on the fan zone side, goes in by the Turn 1 braking zone and runs round the marshals' walkway on the outside of
// the lap to the Turn 15 Paddock (cota-paddock3.js). No compound, no crane truck: just the gate.
export const BUS_GATES = [
  { id: 'bx-fan', name: 'Paddock Shuttle', s: 470, side: -1, bus: true, half: 7.5 },
  { id: 'bx-t15', name: 'Paddock Shuttle', s: 7160, side: -1, bus: true, half: 7.5 },
];
const ALL_GATES = [...MARSHAL_EXITS, ...BUS_GATES];
export const EXIT_HALF = 5;                  // the gate is 10 m wide (a crane truck and a marshals' car side by side)
export const SC_RIDE_PRICE = 10000;
const WALK_W = 4.2, WALK_IN = 0.6;           // the walkway: 4.2 m of concrete, 0.6 m in from the fence
const POST_EVERY = 400;                      // a marshals' post every 400 m along each side
const ORANGE = 0xff6a13;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cy = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n);
const LIT = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

export function buildCotaSafety(group, o) {
  const { race, extras } = o, fences = extras.fences, L = race.L;
  const wrap = (s) => ((s % L) + L) % L;
  const ground = (x, z) => fences.ground(x, z);
  // a point beside the track (world), with the ground (or the track, whichever is higher) under it
  const P = (s, lat) => { const p = race.at(s, lat); return { ...p, gy: Math.max(ground(p.x, p.z), p.y - 0.4) }; };
  const walkLat = (side, s) => side * (fences.offAt(side, s) - WALK_IN - WALK_W / 2);   // the middle of the walkway
  const out = { exits: MARSHAL_EXITS, gates: [], posts: [] };
  const detail = new THREE.Group(); group.add(detail);

  // ---- the walkway: a strip of concrete inside the fence, both sides, all the way round where the fence stands ----
  {
    const pos = [], col = [], idx = [];
    const cConc = new THREE.Color(0x9b9a94), cLine = new THREE.Color(ORANGE);
    const isGate = (side, s) => ALL_GATES.some((e) => e.side === side && Math.abs(((s - e.s + L * 1.5) % L) - L / 2) <= (e.half || EXIT_HALF) + 1);
    for (const side of [-1, 1]) {
      let prev = false;
      for (let s = 0; s <= L + 0.1; s += 5) {
        const on = fences.keptAt(side, s) || isGate(side, s);
        if (!on) { prev = false; continue; }
        const off = fences.offAt(side, s);
        const lats = [side * (off - WALK_IN - WALK_W), side * (off - WALK_IN - WALK_W + 0.28), side * (off - WALK_IN - WALK_W + 0.28), side * (off - WALK_IN)];
        const cols = [cLine, cLine, cConc, cConc];
        const v0 = pos.length / 3;
        for (let k = 0; k < 4; k++) { const p = P(s, lats[k]); pos.push(p.x, p.gy + 0.05, p.z); col.push(cols[k].r, cols[k].g, cols[k].b); }
        if (prev) for (const [a, b] of [[0, 1], [2, 3]]) {
          const p0 = v0 - 4 + a, p1 = v0 - 4 + b, q0 = v0 + a, q1 = v0 + b;
          if (side > 0) idx.push(p0, q0, p1, p1, q0, q1); else idx.push(p0, p1, q0, p1, q1, q0);
        }
        prev = true;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true; group.add(m); out.walkway = m;
  }

  // ---- the marshals' posts: a small orange shelter with a flag board on the walkway's outer edge ----
  const postParts = [];
  {
    for (const side of [-1, 1]) for (let s = side > 0 ? 120 : 320; s < L; s += POST_EVERY) {
      if (!fences.keptAt(side, s) || !fences.keptAt(side, s - 6) || !fences.keptAt(side, s + 6)) continue;
      if (ALL_GATES.some((e) => Math.abs(((s - e.s + L * 1.5) % L) - L / 2) < 30)) continue;
      const off = fences.offAt(side, s), lat = side * (off - WALK_IN - 0.55), p = P(s, lat), y = p.gy + 0.05;
      const ry = p.yaw;
      const put = (geo, color, dx, dy, dl) => { const x = p.x + p.tx * dl + p.tz * side * dx, z = p.z + p.tz * dl - p.tx * side * dx; postParts.push({ geo, color, x, y: y + dy, z, ry }); };
      put(B(1.0, 0.08, 1.6), 0x4a4d52, 0, 2.3, 0);                                   // the roof
      for (const [dx, dl] of [[-0.4, -0.7], [-0.4, 0.7], [0.4, -0.7], [0.4, 0.7]]) put(B(0.07, 2.3, 0.07), 0x6b6e73, dx, 1.15, dl);
      put(B(0.04, 1.0, 1.6), ORANGE, 0.48, 1.6, 0);                                  // the back panel, orange
      put(B(0.9, 0.06, 0.5), 0x8a8d92, 0, 0.95, 0);                                  // the flag shelf
      for (const [c, k] of [[0xffd400, 0], [0x1fa33a, 1], [0xd11a1a, 2], [0x1a5fd1, 3]]) put(B(0.05, 0.28, 0.28), c, 0.0, 1.15 + k * 0.0, -0.55 + k * 0.36);   // flags rolled on the shelf
      out.posts.push({ s, side, lat, x: p.x, z: p.z, y, yaw: ry });
    }
    if (postParts.length) { const m = new THREE.Mesh(mergeParts(postParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.castShadow = true; group.add(m); }
  }

  // ---- the gates and the compounds outside them: a hut, a pad and the crane truck parked ready ----
  const trucks = [];
  {
    const parts = [];
    for (const e of ALL_GATES) {
      const off = fences.offAt(e.side, e.s), f = P(e.s, e.side * off), ry = f.yaw;
      const outward = [f.tz * e.side, -f.tx * e.side];
      const at = (dl, dv) => ({ x: f.x + f.tx * dl + outward[0] * dv, z: f.z + f.tz * dl + outward[1] * dv });
      // the pad: 26 m along, 16 m out
      if (!e.bus) { const c = at(0, 9); const y = ground(c.x, c.z); parts.push({ geo: B(16, 0.2, 26), color: 0x8e8d88, x: c.x, y: y + 0.0, z: c.z, ry: ry + Math.PI / 2 * 0 }); e.padY = y + 0.1; }
      // the hut (a portable cabin): 6 x 2.5 m, 2.6 m high, at the back of the pad
      if (!e.bus) { const c = at(-8, 13.5), y = ground(c.x, c.z) + 0.1;
        parts.push({ geo: B(2.5, 2.6, 6), color: 0xeeeeea, x: c.x, y: y + 1.3, z: c.z, ry }, { geo: B(2.7, 0.12, 6.2), color: 0x55585e, x: c.x, y: y + 2.66, z: c.z, ry },
          { geo: B(2.52, 0.35, 6.02), color: ORANGE, x: c.x, y: y + 2.2, z: c.z, ry });
        addBlocker(c.x, c.z, ry, 1.3, 3.1, y + 2.7);
        sign(detail, 'MARSHALS · ' + e.name.toUpperCase(), '#ff6a13', '#ffffff', 4.2, 0.5, c.x - outward[0] * 1.27, y + 1.9, c.z - outward[1] * 1.27, Math.atan2(-outward[0], -outward[1]), { px: 1024 }); }
      // the gate: two steel mesh leaves, closed to everyone but the marshals' vehicles (a blocker that never lifts for the player)
      const H = e.half || EXIT_HALF, g0 = P(e.s - H, e.side * fences.offAt(e.side, e.s - H)), g1 = P(e.s + H, e.side * fences.offAt(e.side, e.s + H));
      const len = Math.hypot(g1.x - g0.x, g1.z - g0.z), gy = Math.max(g0.gy, g1.gy), yawG = Math.atan2(g1.x - g0.x, g1.z - g0.z);
      const leaves = [];
      for (const [h, sgn] of [[g0, 1], [g1, -1]]) {
        const hinge = new THREE.Group(); hinge.position.set(h.x, gy, h.z); hinge.rotation.y = yawG + (sgn < 0 ? Math.PI : 0); detail.add(hinge);
        const leaf = new THREE.Mesh(mergeParts([
          { geo: B(0.06, 2.4, 0.06), color: 0x50545a, y: 1.2, z: 0.05 }, { geo: B(0.06, 2.4, 0.06), color: 0x50545a, y: 1.2, z: len / 2 - 0.05 },
          { geo: B(0.06, 0.06, len / 2), color: 0x50545a, y: 0.1, z: len / 4 }, { geo: B(0.06, 0.06, len / 2), color: 0x50545a, y: 2.38, z: len / 4 },
          { geo: B(0.02, 2.2, len / 2 - 0.1), color: 0xb9bec4, y: 1.22, z: len / 4 },
          { geo: B(0.03, 0.5, 1.6), color: ORANGE, y: 1.5, z: len / 4 },
        ]), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5, transparent: true, opacity: 0.92 }));
        hinge.add(leaf); leaves.push({ hinge, base: hinge.rotation.y, sgn });
      }
      sign(detail, e.bus ? 'SHUTTLE BUS ONLY' : 'MARSHALS ONLY', '#ff6a13', '#ffffff', 2.2, 0.36, (g0.x + g1.x) / 2 + outward[0] * 0.1, gy + 2.75, (g0.z + g1.z) / 2 + outward[1] * 0.1, Math.atan2(outward[0], outward[1]), { px: 512 });
      const blk = addBlocker((g0.x + g1.x) / 2, (g0.z + g1.z) / 2, yawG, 0.35, len / 2 + 0.3, gy + 3.2);
      const gate = { ...e, leaves, open: 0, holdT: 0, blk, home: at(4, 9), homeYaw: Math.atan2(-outward[0], -outward[1]), off };
      out.gates.push(gate);
      if (e.bus) continue;
      // the crane truck, parked on the pad facing the gate
      const ct = buildCraneTruck({});
      ct.group.position.set(gate.home.x, e.padY, gate.home.z); ct.group.rotation.order = 'YXZ'; ct.group.rotation.y = gate.homeYaw;
      ct.group.traverse((m) => { m.userData.noCull = true; m.__noCull = true; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
      group.add(ct.group); ct.truck.setDeck(0); ct.setCrane({ yaw: 0, pitch: 0, ext: 0, drop: 0.6 });
      const tb = addBlocker(gate.home.x, gate.home.z, gate.homeYaw, 1.3, 4.6, e.padY + 3.4);
      trucks.push({ gate, ct, job: null, blk: tb, homeBlkTop: e.padY + 3.4 });
    }
    group.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  }

  // ---- the Safety Car: a silver grand tourer with the light bar, and its bay at the end of the pit lane ----
  const sc = race.sc;
  const scG = new THREE.Group(); scG.rotation.order = 'YXZ'; group.add(scG);
  const scCar = buildRoadCar({ type: 'super', color: 0xb9bdc3, accent: 0x16181b });
  scG.add(scCar);
  const lampOn = [LIT(0xffa31a), LIT(0x22d14b)], lampOff = new THREE.MeshStandardMaterial({ color: 0x3a3424, roughness: 0.4 });
  const bar = new THREE.Mesh(mergeParts([{ geo: B(1.25, 0.1, 0.28), color: 0x16181b, y: 1.27, z: -0.15 }, { geo: B(0.08, 0.06, 0.2), color: 0x16181b, x: -0.5, y: 1.2, z: -0.15 }, { geo: B(0.08, 0.06, 0.2), color: 0x16181b, x: 0.5, y: 1.2, z: -0.15 }]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }));
  scG.add(bar);
  const lamps = [];
  for (const [x, k] of [[-0.42, 0], [-0.14, 1], [0.14, 1], [0.42, 0]]) { const m = new THREE.Mesh(B(0.24, 0.1, 0.24), lampOff); m.position.set(x, 1.37, -0.15); scG.add(m); lamps.push({ m, k }); }
  for (const s of [1, -1]) sign(scG, 'SAFETY CAR', '#00000000', '#16181b', 1.5, 0.2, s * 1.0, 0.62, -0.25, s * Math.PI / 2, { px: 512 });
  sign(scG, 'SAFETY CAR', '#00000000', '#16181b', 1.1, 0.16, 0, 0.78, -2.33, Math.PI, { px: 512 });
  const noCull = (g) => g.traverse((m) => { m.userData.noCull = true; m.__noCull = true; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });   // (it moves: never hidden as far away)
  noCull(scG);
  // the bay: painted out on the pit lane, a sign on the fence behind it
  if (sc) {
    const bay = P(race.scBay, 0);
    const parts = [];
    const lat0 = 31.6, lat1 = 37.0, L0 = -4.2, L1 = 4.2;
    for (const [a, b, w] of [[[L0, lat0], [L1, lat0], 0.15], [[L0, lat1], [L1, lat1], 0.15], [[L0, lat0], [L0, lat1], 0.15], [[L1, lat0], [L1, lat1], 0.15]]) {
      const pa = P(race.scBay + a[0], a[1]), pb = P(race.scBay + b[0], b[1]);
      const len = Math.hypot(pb.x - pa.x, pb.z - pa.z) + w;
      parts.push({ geo: B(w, 0.02, len), color: 0xffd21a, x: (pa.x + pb.x) / 2, y: Math.max(pa.y, pb.y) + 0.025, z: (pa.z + pb.z) / 2, ry: Math.atan2(pb.x - pa.x, pb.z - pa.z) });
    }
    group.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const t = P(race.scBay - 1, (lat0 + lat1) / 2);
    sign(detail, 'SAFETY CAR', '#00000000', '#ffd21a', 3.2, 0.7, t.x, t.y + 0.03, t.z, bay.yaw, { px: 512 }).rotation.set(-Math.PI / 2, 0, bay.yaw + Math.PI, 'YXZ');
    out.bay = bay;
  }
  // the ride: from the desk in the paddock, through the door in the pit-lane fence, into the passenger seat
  const ridePaid = { weekend: -1 };
  const deskA = sc ? P(race.scBay + 2, 44.6) : null;
  const ride = {
    name: 'Safety Car', emoji: '🚨', mounts: [scG], camDist: 7,
    seat: { x: -0.38, y: 0.34, z: 0.25 }, eye: { x: -0.38, y: 1.02, z: 0.1 },
    board: deskA ? { x: deskA.x, z: deskA.z } : { x: 0, z: 0 },
    canExit: () => !sc || sc.state === 'bay' || sc.state === 'wait',
  };
  out.ride = ride; out.ridePaid = ridePaid;
  if (deskA) {
    // the desk: a small counter by the door, the sign over it
    const parts = [{ geo: B(1.6, 1.05, 0.7), color: 0x2b2e33, x: deskA.x, y: deskA.gy + 0.52, z: deskA.z, ry: deskA.yaw }, { geo: B(1.7, 0.06, 0.8), color: ORANGE, x: deskA.x, y: deskA.gy + 1.08, z: deskA.z, ry: deskA.yaw }];
    group.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
    addBlocker(deskA.x, deskA.z, deskA.yaw, 0.4, 0.85, deskA.gy + 1.1);
    const sg = P(race.scBay + 2, 45.4);
    sign(detail, '🚨 RIDE IN THE SAFETY CAR', '#16181b', '#ffd21a', 2.6, 0.42, sg.x, sg.gy + 2.0, sg.z, deskA.yaw + Math.PI / 2, { px: 1024, lit: true });
  }

  // ---- the marshals: a pool of people at the posts nearest you, and running to a crash ----
  const POOL = 14, marshals = [];
  const rng = mulberry32(9127);
  for (let i = 0; i < POOL; i++) {
    const rig = makeRig(), g = new THREE.Group(); g.add(rig.root); rig.root.scale.setScalar(0.64); g.visible = false;
    dressRig(rig, { shirt: ORANGE, pants: ORANGE, skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][i % 4], hatStyle: 'cap', hatColor: 0xffffff, hair: 0x2a1a10, shoes: 0x111111, shortSleeve: false });
    const flag = new THREE.Group(); flag.position.set(0, -0.42, 0);
    flag.add(new THREE.Mesh(Cy(0.012, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0x5a3a1a })));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.38), new THREE.MeshLambertMaterial({ color: 0xffd400, side: THREE.DoubleSide }));
    cloth.position.set(0, 0.3, 0.28); cloth.rotation.y = Math.PI / 2; flag.add(cloth);
    rig.armR.userData.elbow.add(flag);
    g.traverse((m) => { m.userData.noCull = true; m.__noCull = true; if (m.isMesh) { m.castShadow = true; m.frustumCulled = false; } });
    detail.add(g);
    marshals.push({ rig, g, cloth, x: 0, z: 0, y: 0, yaw: 0, job: null, ph: rng() * 6 });
  }

  // ---- the debris: carbon bits, wings and wheels lying where a car was hit ----
  const BITS = 300, bitMesh = new THREE.InstancedMesh(B(0.26, 0.025, 0.12), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.45, metalness: 0.3 }), BITS);
  bitMesh.frustumCulled = false; bitMesh.__noCull = true; bitMesh.userData.noCull = true; bitMesh.count = 0; group.add(bitMesh);
  const pieces = [];
  const fwGeo = mergeParts([{ geo: B(1.7, 0.03, 0.42), color: 0xffffff }, { geo: B(0.03, 0.26, 0.5), color: 0x222222, x: 0.85, y: 0.12 }, { geo: B(0.03, 0.26, 0.5), color: 0x222222, x: -0.85, y: 0.12 }, { geo: B(1.4, 0.02, 0.18), color: 0xdddddd, y: 0.08, z: -0.12, rx: -0.4 }]);
  const rwGeo = mergeParts([{ geo: B(1.0, 0.03, 0.36), color: 0xffffff, y: 0.25 }, { geo: B(0.03, 0.55, 0.6), color: 0x222222, x: 0.5, y: 0.25 }, { geo: B(0.03, 0.55, 0.6), color: 0x222222, x: -0.5, y: 0.25 }, { geo: B(0.9, 0.02, 0.2), color: 0xdddddd, y: 0.42, z: -0.1, rx: -0.5 }]);
  const wheelGeo = f1WheelGeometry();
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    const m = new THREE.Mesh(fwGeo, mat); m.visible = false; m.castShadow = true; m.frustumCulled = false; m.__noCull = true; group.add(m); pieces.push(m);
  }
  const wheelMeshes = [];
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(wheelGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); m.visible = false; m.castShadow = true; m.frustumCulled = false; m.__noCull = true; m.rotation.order = "YXZ"; group.add(m); wheelMeshes.push(m); }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _v = new THREE.Vector3();

  // ---- the crane jobs: the nearest gate's truck drives to the wreck, lifts the car onto its deck, and takes it away ----
  const TRUCK_V = 15, LIFT_T = 26, TURN_T = 4;
  const sDist = (a, b) => { const d = wrap(b - a); return d > L / 2 ? d - L : d; };   // signed, the short way round
  function planJob(w) {
    let best = null;
    for (const t of trucks) {
      if (t.job) continue;
      const d = Math.abs(sDist(t.gate.s, w.s)) + (Math.sign(w.cars[0] ? latOf(w.cars[0]) : 1) === t.gate.side ? 0 : 60);
      if (!best || d < best.d) best = { t, d };
    }
    if (!best) return null;
    const t = best.t, g = t.gate, dir = Math.sign(sDist(g.s, w.s)) || 1;
    const car = w.cars[0], wSide = Math.sign(latOf(car)) || 1;
    // the route in (s, lat): out of the compound, through the gate, along the walkway, over to the car's side if need be
    const pts = [];
    const pushSL = (s, lat) => { const p = P(s, lat); pts.push({ x: p.x, z: p.z, y: p.gy }); };
    pushSL(g.s, g.side * (g.off + 9));
    pushSL(g.s, g.side * (g.off + 2));
    const d = sDist(g.s, w.s), stopS = w.s - dir * 8.5;
    const runTo = Math.abs(d) - 8.5;
    for (let u = 8; u < runTo - 45; u += 10) pushSL(g.s + dir * u, walkLat(g.side, g.s + dir * u));
    if (wSide !== g.side) for (let u = Math.max(8, runTo - 45); u < runTo - 12; u += 6) { const k = (u - (runTo - 45)) / 33; pushSL(g.s + dir * u, walkLat(g.side, g.s + dir * u) * (1 - k) + walkLat(wSide, g.s + dir * u) * k); }
    pushSL(stopS, walkLat(wSide, stopS));
    let len = 0; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); pts[i].d = len; }
    pts[0].d = 0;
    const tOut = len / TRUCK_V;
    t.job = { w, pts, len, tOut, t0: R0(), dir, side: wSide, car, total: tOut * 2 + LIFT_T + TURN_T };
    w.hold = true;
    return t.job;
  }
  const R0 = () => race.clock;
  const latOf = (c) => { const p = race.at(c.dist, 0); return (c.x - p.x) * p.tz - (c.z - p.z) * p.tx; };
  function along(pts, d) {
    d = Math.max(0, Math.min(pts[pts.length - 1].d, d));
    let i = 1; while (i < pts.length - 1 && pts[i].d < d) i++;
    const a = pts[i - 1], b = pts[i], k = (d - a.d) / Math.max(1e-6, b.d - a.d);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, y: a.y + (b.y - a.y) * k, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  const carPoses = new Map();   // car -> { x, y, z, yaw, roll } while the crane has it
  function stepTruck(t) {
    const j = t.job, ct = t.ct;
    if (!j) return;
    if (!(race.wrecks || []).includes(j.w)) j.t0 = race.clock - j.total - 1;   // (a new race day: the old job is over)
    const T = race.clock - j.t0;
    let pose, crane = { yaw: 0, pitch: 0, ext: 0, drop: 0.6 }, carOn = null;
    const ease = (x) => x * x * (3 - 2 * x), cl = (x) => Math.max(0, Math.min(1, x));
    if (T < j.tOut) pose = along(j.pts, T * TRUCK_V);
    else if (T < j.tOut + LIFT_T) {
      pose = along(j.pts, j.len);
      const u = T - j.tOut, c = j.car;
      // the car is ahead of the truck on the walkway: swing the boom round to it, reach, lower, lift, swing back over the deck
      const toCar = Math.atan2(c.x - pose.x, c.z - pose.z) - pose.yaw;   // the car's bearing from the truck's heading
      const boomTo = Math.atan2(Math.sin(toCar - Math.PI), Math.cos(toCar - Math.PI));   // (yaw 0 points back over the deck)
      const dist = Math.hypot(c.x - pose.x, c.z - pose.z);
      const reach = cl((dist - 4.4) / 3.4);
      if (u < 6) { crane.yaw = boomTo * ease(u / 6); crane.pitch = 0.35 * ease(u / 6); crane.ext = reach * ease(u / 6); crane.drop = 0.6; }
      else if (u < 10) { crane.yaw = boomTo; crane.pitch = 0.35; crane.ext = reach; crane.drop = 0.6 + 1.6 * ease((u - 6) / 4); }
      else if (u < 15) { crane.yaw = boomTo; crane.pitch = 0.35; crane.ext = reach; crane.drop = 2.2 - 1.6 * ease((u - 10) / 5); carOn = 'hook'; }
      else if (u < 22) { const k = ease((u - 15) / 7); crane.yaw = boomTo * (1 - k); crane.pitch = 0.35 * (1 - k) + 0.2 * k; crane.ext = reach * (1 - k) + 0.25 * k; crane.drop = 0.6; carOn = 'hook'; }
      else { const k = ease((u - 22) / 4); crane.yaw = 0; crane.pitch = 0.2 * (1 - k); crane.ext = 0.25 * (1 - k); crane.drop = 0.6 + 0.2 * k; carOn = k < 1 ? 'hook' : 'deck'; }
    } else if (T < j.tOut + LIFT_T + TURN_T) {
      pose = along(j.pts, j.len); pose.yaw += Math.PI * ease((T - j.tOut - LIFT_T) / TURN_T); carOn = 'deck';
    } else if (T < j.total) {
      pose = along(j.pts, j.len - (T - j.tOut - LIFT_T - TURN_T) * TRUCK_V); pose.yaw += Math.PI; carOn = 'deck';
      // (it drives back facing home: the path's heading turned round)
      const q = along(j.pts, Math.max(0, j.len - (T - j.tOut - LIFT_T - TURN_T) * TRUCK_V - 1)); pose.yaw = Math.atan2(q.x - pose.x, q.z - pose.z) || pose.yaw;
    } else {
      // home: park, the car is gone (cotarace marks it cleared), the gate shuts
      t.job = null; j.w.hold = false; j.w.need = 0; carPoses.delete(j.car);   // (the car went away on the deck: the race clears it now)
      ct.group.position.set(t.gate.home.x, t.gate.padY, t.gate.home.z); ct.group.rotation.set(0, t.gate.homeYaw, 0);
      ct.setCrane({ yaw: 0, pitch: 0, ext: 0, drop: 0.6 }); t.blk.topY = t.homeBlkTop;
      return;
    }
    t.blk.topY = -Infinity;                                            // (out on a job: its parking blocker lifts)
    ct.group.position.set(pose.x, pose.y, pose.z); ct.group.rotation.set(0, pose.yaw, 0);
    ct.setCrane(crane);
    if (carOn === 'hook') {
      // (it comes up off the ground where it lay, turning the right way up if it was upside down)
      ct.hookWorld(_v); const c = j.car, u = T - j.tOut, k = Math.min(1, Math.max(0, (u - 10) / 3)), kk = k * k * (3 - 2 * k);
      const g0 = { x: c.x, y: c.y + (c.flip ? 1.1 : 0.15), z: c.z, yaw: c.yaw };
      carPoses.set(c, { x: g0.x + (_v.x - g0.x) * kk, y: g0.y + (_v.y - 0.15 - g0.y) * kk, z: g0.z + (_v.z - g0.z) * kk, yaw: g0.yaw + (ct.group.rotation.y - g0.yaw) * Math.min(1, Math.max(0, (u - 15) / 7)), roll: c.flip ? Math.PI * (1 - Math.min(1, Math.max(0, (u - 12) / 6))) : 0 });
    }
    else if (carOn === 'deck') { ct.deckWorld(_v); carPoses.set(j.car, { x: _v.x, y: _v.y - 0.15, z: _v.z, yaw: ct.group.rotation.y, roll: 0 }); }
    // the gate opens while the truck is near it
    const gd = Math.hypot(pose.x - t.gate.home.x, pose.z - t.gate.home.z);
    t.gate.want = gd < 28 && T > 0.5 && T < j.total - 0.5;
  }

  // ---- the ride's price and the desk ----
  function amenities(px, pz) {
    if (!deskA || Math.hypot(px - deskA.x, pz - deskA.z) > 12) return [];
    const raceDay = race.session === 'race' || ['grid', 'lights', 'race', 'finish'].includes(race.state);
    const wk = o.weekendNo ? o.weekendNo() : 0, paid = ridePaid.weekend === wk;
    const ready = sc && (sc.state === 'bay' || sc.state === 'wait');
    const label = !raceDay ? '🚨 Safety Car rides: race day only (Sunday, the Grand Prix)'
      : !ready ? '🚨 Too late! The Safety Car is out on track. Wait here: it comes back to its bay'
      : paid ? '🚨 Press E — get back in the Safety Car (your ride is paid for this race weekend)'
      : `🚨 Press E — ride in the Safety Car during the race: ${SC_RIDE_PRICE.toLocaleString()} 🪙`;
    return [{ x: deskA.x, z: deskA.z, y: deskA.gy + 0.9, r: 4, label, use: (ctx) => {
      if (!raceDay) { ctx.toast('🚨 The Safety Car rides are on race day: Sunday, for the Grand Prix. Come back then!', 4500); return; }
      if (!ready) { ctx.toast('🚨 Too late: the Safety Car is already out. It comes back to this bay at the end of the pit lane.', 4500); return; }
      const go = () => { ridePaid.weekend = wk; ctx.boardRide(ride); ctx.toast('🚨 You are in the Safety Car! Buckle up: when a crash brings it out, you go too. E gets out while it is parked.', 7000); };
      if (paid) { go(); return; }
      if (ctx.applePay) ctx.applePay.charge('TX Speedway Safety Car', SC_RIDE_PRICE, go, 'A ride in the Safety Car this race weekend');
      else if (ctx.coins && ctx.coins() >= SC_RIDE_PRICE) { ctx.addCoins(-SC_RIDE_PRICE); go(); }
      else ctx.toast(`🚨 A Safety Car ride is ${SC_RIDE_PRICE.toLocaleString()} coins.`, 4000);
    } }];
  }

  // ---- every frame ----
  let flash = 0;
  function update(dt, near, cam) {
    flash += dt;
    // the Safety Car
    if (sc) {
      scG.position.set(sc.x, sc.y + 0.02, sc.z); scG.rotation.set(0, sc.yaw, 0);
      const on = sc.lights, ph = Math.floor(flash * 4) % 2;
      for (const l of lamps) l.m.material = on && (l.k === 0 ? ph === 0 : ph === 1) ? lampOn[l.k] : lampOff;
      const sp = scCar.userData.wheels; if (sp) for (const w of sp) w.rotation.x += (sc.v * dt) / 0.34;
    }
    // new crane jobs
    for (const w of race.wrecks || []) if (w.crane && !w.cleared && !w.job) { const j = planJob(w); if (j) w.job = j; }
    for (const t of trucks) stepTruck(t);
    for (const g of out.gates) {
      g.holdT = Math.max(0, g.holdT - dt);                                  // (the shuttle bus asks for its gates: openGate)
      g.open += ((g.want || g.holdT > 0 ? 1 : 0) - g.open) * Math.min(1, dt * 1.5);
      for (const l of g.leaves) l.hinge.rotation.y = l.base + l.sgn * g.open * 1.45 * (g.side > 0 ? -1 : 1);
      g.want = false;
    }
    if (!near) { for (const m of marshals) m.g.visible = false; bitMesh.count = 0; return; }
    // the debris
    let nb = 0, np = 0, nw = 0;
    for (const d of race.debris || []) {
      const p = race.at(d.s, d.lat), y = p.y + 0.04;
      if (d.kind === 'bits') {
        const r = mulberry32(d.seed);
        for (let k = 0; k < d.n && nb < BITS; k++) {
          const a = r() * Math.PI * 2, rr = r() * 5;
          _p.set(p.x + Math.cos(a) * rr + p.tx * (r() - 0.5) * 8, y + r() * 0.02, p.z + Math.sin(a) * rr + p.tz * (r() - 0.5) * 8);
          _e.set(0, r() * 6.3, 0); _q.setFromEuler(_e); _s.set(0.5 + r(), 1, 0.5 + r()); _m.compose(_p, _q, _s); bitMesh.setMatrixAt(nb++, _m);
        }
      } else if (d.kind === 'wheel' && nw < wheelMeshes.length) {
        const m = wheelMeshes[nw++], age = race.clock - d.t, k = Math.min(1, age / 2.5), c = d.car;
        const [, r, , wd] = F1_WHEELS[2];
        const x = c && k < 1 ? c.x + (p.x - c.x) * k : p.x, z = c && k < 1 ? c.z + (p.z - c.z) * k : p.z;
        m.position.set(x, y + r * (k < 1 ? 1 : 0.28), z); m.scale.set(wd, r, r);
        m.rotation.set(k < 1 ? age * 9 : 0, d.yaw, k < 1 ? 0 : Math.PI / 2); m.visible = true;
      } else if ((d.kind === 'fw' || d.kind === 'rw') && np < pieces.length) {
        const m = pieces[np++]; m.geometry = d.kind === 'fw' ? fwGeo : rwGeo; m.material.color.set(d.col); m.position.set(p.x, y, p.z); m.rotation.set(0, d.yaw, 0.2); m.visible = true;
      }
    }
    bitMesh.count = nb; bitMesh.instanceMatrix.needsUpdate = true;
    for (let i = np; i < pieces.length; i++) pieces[i].visible = false;
    for (let i = nw; i < wheelMeshes.length; i++) wheelMeshes[i].visible = false;
    // the marshals: two at each post near you; the nearest run to a wreck and wave their flags
    const cx = cam ? cam.x : 0, cz = cam ? cam.z : 0;
    const want = [];
    for (const w of race.wrecks || []) {
      if (w.cleared) continue;
      const c = w.cars[0]; if (Math.hypot(c.x - cx, c.z - cz) > 260) continue;
      const near3 = out.posts.slice().sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 2);
      near3.forEach((p, k) => { for (const h of [0, 1]) want.push({ kind: 'run', post: p, w, c, slot: k * 2 + h }); });
    }
    const posts = out.posts.filter((p) => Math.hypot(p.x - cx, p.z - cz) < 170).sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz));
    for (const p of posts) for (const h of [0, 1]) if (!want.some((q) => q.post === p)) want.push({ kind: 'post', post: p, slot: h });
    const flagCol = race.red ? 0xd11a1a : race.flag === 'sc' || race.vsc > 0 ? 0xffd400 : 0x1fa33a;
    for (let i = 0; i < marshals.length; i++) {
      const m = marshals[i], q = want[i];
      if (!q) { m.g.visible = false; m.job = null; continue; }
      const key = q.kind + q.post.s + q.post.side + q.slot + (q.w ? q.w.id : '');
      const p = q.post, home = { x: p.x + Math.cos(p.yaw) * (q.slot % 2 ? 0.7 : -0.7), z: p.z - Math.sin(p.yaw) * (q.slot % 2 ? 0.7 : -0.7) };
      if (m.job !== key) { m.job = key; if (!m.g.visible) { m.x = home.x; m.z = home.z; } }
      m.g.visible = true;
      let tx = home.x, tz = home.z, face = null;
      if (q.kind === 'run') {
        const a = (q.slot / 4) * Math.PI * 2 + 0.6, c = q.c, rr = 3.2;
        tx = c.x + Math.sin(a) * rr; tz = c.z + Math.cos(a) * rr; face = [c.x, c.z];
        if (race.clock - q.w.t0 < 2) { tx = home.x; tz = home.z; }
      }
      const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
      let speed = 0;
      if (d > 0.3) { speed = q.kind === 'run' ? 5.2 : 1.6; const st = Math.min(d, speed * dt); m.x += dx / d * st; m.z += dz / d * st; m.yaw = Math.atan2(dx, dz); }
      else m.yaw = face ? Math.atan2(face[0] - m.x, face[1] - m.z) : p.yaw + (p.side > 0 ? Math.PI / 2 : -Math.PI / 2);
      m.y = ground(m.x, m.z);
      m.g.position.set(m.x, m.y, m.z); m.g.rotation.y = m.yaw;
      if (speed > 0.4) animateHuman(m.rig, { speed }, dt); else settleHuman(m.rig, dt);
      // the flag: waved over the head when there is something to warn about, held down otherwise
      const waving = race.red || race.flag === 'sc' || race.vsc > 0 || q.kind === 'run';
      m.ph += dt;
      if (waving && speed < 0.4) { m.rig.armR.rotation.x = -2.6 + Math.sin(m.ph * 7) * 0.35; m.rig.armR.rotation.z = -0.2; }
      m.cloth.material.color.setHex(flagCol);
    }
  }
  // where a car the crane has is drawn (cota.js asks, after the race has placed it)
  out.carPose = (c) => carPoses.get(c) || null;
  // the shuttle bus (paddockbus.js): hold a gate open for secs; the middle of the walkway at (side, s)
  out.openGate = (id, secs = 1) => { const g = out.gates.find((q) => q.id === id); if (g) g.holdT = Math.max(g.holdT, secs); };
  out.walkLat = walkLat;
  Object.assign(out, { update, amenities, sc: scG, trucks, marshals });
  return out;
}
