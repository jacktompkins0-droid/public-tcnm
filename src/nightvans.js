// The night delivery. The goods leave the works at 1:00 AM (supplychain.js HOURS.nightLeave) and the carriers' vans
// reach the shops at 2:00 AM: they pull in, a courier wheels the boxes into the store on a dolly for half an hour (a big
// store gets an 18-wheeler and a fork-lift that carries pallets in), and they back out again at 2:30 AM. All of it is read from the supply chain's clock, so a van is where the clock says.
//   const fx = createNightVans({ scene, chain, now, toast })
//   fx.update(dt, x, z)   fx.near(x, z) -> amenities (ask the driver)   fx.state()   fx.spots
// Each drop is a 26 x 3.4 m strip that was measured clear of blockers, roads and rails (docs/OVERHAUL.md).
import * as THREE from 'three';
import { addBlocker, BLOCKERS } from './world.js';
import { buildSemi } from './gfx/semitruck.js';
import { buildForklift, cartonPallet, buildHandTruck, carton } from './gfx/warehousekit.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildCarrierVan, courierLook } from './gfx/carriervan.js';
import { CARRIERS, MATERIALS, MATERIAL_IDS, HOURS } from './supplychain.js';

// x, z: the middle of the strip; dir: the way the vans point ('x', 'z', '-x', '-z'); y: the paving there
// door: where the goods go in (the worker walks or drives there and comes back empty; a path is planned round whatever
//       is solid, and without a door or a clear path the goods are stacked behind the van instead)
// big:  a big store: one 18-wheeler in place of the vans, and a fork-lift that carries pallets to the door
export const NIGHT_DROPS = [
  { id: 'cota',        name: 'the COTA fan zone shops',  x: 2292.3, z: -2498.2, dir: 'x', y: 20.05, vans: ['fedex', 'gofo'], door: [2271.5, -2468.5] },
  { id: 'walmart',     name: 'Walmart Houston',          x: 2684,   z: 1306,    dir: 'z', y: 2.36,  vans: ['fedex'], big: { text: 'WALMART', color: 0x0053e2 }, door: [2645, 1325] },
  { id: 'target',      name: 'Target Austin',            x: 1758,   z: 233,     dir: 'z', y: 2.0,   vans: ['gofo'], big: { text: 'TARGET', color: 0xcc0000 }, door: [1797, 210] },
  { id: 'homedepot',   name: 'The Home Depot',           x: 2892.5, z: 1390,    dir: 'z', y: 2.68,  vans: ['fedex'], big: { text: 'THE HOME DEPOT', color: 0xf96302 }, door: [2915, 1372] },   // the car park's drive aisle
  { id: 'fourseasons', name: 'the Four Seasons mail room', x: 1948, z: 668,     dir: 'x', y: 2.0,   vans: ['usps'], door: [1955, 670.4] },
  { id: 'legoland',    name: 'LEGOLAND Houston',         x: 2533,   z: 1408.2,  dir: '-x', y: 2.88, vans: ['gofo'], door: [2521, 1406.5] },   // the paved approach to the gate, in from the street
  { id: 'austin',      name: 'the Austin shops',         x: 1485,   z: 588,     dir: 'x', y: 2.0,   vans: ['fedex', 'usps'], door: [1485, 575.5] },   // the paved square by the Stadium subway entrance
  // San Antonio's retail park (bigbox.js *_sa): a drive aisle in each car park, the door the courier walks to
  { id: 'walmart_sa',  name: 'Walmart San Antonio',      x: 598,    z: 1329,    dir: 'z', y: 11.07, vans: ['fedex'], big: { text: 'WALMART', color: 0x0053e2 }, door: [637, 1310] },
  { id: 'target_sa',   name: 'Target San Antonio',       x: 716,    z: 1336,    dir: 'z', y: 11.07, vans: ['gofo'], big: { text: 'TARGET', color: 0xcc0000 }, door: [757, 1314] },
  { id: 'homedepot_sa', name: 'The Home Depot San Antonio', x: 694.5, z: 1450,  dir: 'z', y: 11.07, vans: ['fedex'], big: { text: 'THE HOME DEPOT', color: 0xf96302 }, door: [717, 1432] },
];
const ARRIVE = HOURS.nightArrive, STAY = 0.5;          // 2:00 AM, half an hour at the kerb
const DRIVE = 0.03, GAP = 0.02;                        // hours: the run along the strip (about 10 s), the second van's wait
const S_IN = -10, PARK = [8, -3];                      // metres along the strip: where a van comes in, where each one stops
const S_IN_1 = -4, PARK_1 = [3];                       // a drop with one van needs half the room: a 13 m strip
const BOXES = 6, SEE = 420;
const DIRS = { x: [1, 0], z: [0, 1], '-x': [-1, 0], '-z': [0, -1] };
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

const STAY_S = STAY * 320;                              // the half hour at the kerb, in seconds of play
const KING = 5;                                        // a big store's rig: its kingpin this far along the strip (the rig is 20.7 m)

// ---- a way from a to b that keeps r metres off everything solid: straight, or with one or two square corners ----
function clearLeg(p, q, r, y, near, a, b) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / 0.4));
  for (let k = 0; k <= n; k++) {
    const x = p[0] + (q[0] - p[0]) * k / n, z = p[1] + (q[1] - p[1]) * k / n;
    if (Math.hypot(x - b[0], z - b[1]) < 2.6 || Math.hypot(x - a[0], z - a[1]) < 1.7) continue;       // (the doorway itself, and beside the van)
    for (const o of near) {
      if (!(o.topY > y + 0.35) || o.botY > y + 1.8) continue;
      const dx = x - o.cx, dz = z - o.cz, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos;
      if (Math.abs(lx) < o.halfW + r && Math.abs(lz) < o.halfL + r) return false;
    }
  }
  return true;
}
export function planWay(a, b, r, y, skip = []) {
  const x0 = Math.min(a[0], b[0]) - 34, x1 = Math.max(a[0], b[0]) + 34, z0 = Math.min(a[1], b[1]) - 34, z1 = Math.max(a[1], b[1]) + 34;
  const near = BLOCKERS.filter((o) => o.cx > x0 && o.cx < x1 && o.cz > z0 && o.cz < z1 && !skip.includes(o));
  const ok = (P) => { for (let i = 0; i < P.length - 1; i++) if (!clearLeg(P[i], P[i + 1], r, y, near, a, b)) return false; return true; };
  const len = (P) => { let L = 0; for (let i = 0; i < P.length - 1; i++) L += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return L; };
  let best = null;
  const tryIt = (P) => { const Q = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.05); if ((!best || len(Q) < len(best)) && ok(Q)) best = Q; };
  tryIt([a, b]);
  if (best) return best;
  for (let d = -30; d <= 30; d += 1.5) {                                        // a Z-shaped way: along z first, or along x first
    tryIt([a, [a[0], b[1] + d], [b[0], b[1] + d], b]);
    tryIt([a, [b[0] + d, a[1]], [b[0] + d, b[1]], b]);
  }
  return best;
}
// a point s metres along a polyline, and the way it faces there
function along(P, s, out) {
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz);
    if (s <= L || i === P.length - 2) { const k = L ? Math.min(1, s / L) : 0; out.x = P[i][0] + dx * k; out.z = P[i][1] + dz * k; out.yaw = Math.atan2(dx, dz); return out; }
    s -= L;
  }
  return out;
}
const wayLen = (P) => { let L = 0; for (let i = 0; i < P.length - 1; i++) L += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return L; };

export function createNightVans({ scene, chain, now, toast = () => {} }) {
  const spots = NIGHT_DROPS.map((d) => ({ ...d, ux: DIRS[d.dir][0], uz: DIRS[d.dir][1], yaw: Math.atan2(DIRS[d.dir][0], DIRS[d.dir][1]),
    sIn: d.big ? KING - 6 : d.vans.length > 1 ? S_IN : S_IN_1, park: d.big ? [KING] : d.vans.length > 1 ? PARK : PARK_1, built: null, told: -1 }));
  const amen = [], _p = { x: 0, z: 0, yaw: 0 };
  // where vehicle i of a drop is at hour h of the night: -> null (not here) or { s, parked, k }
  function vanAt(sp, i, h) {
    const S_IN = sp.sIn, PARK = sp.park;
    const a = ARRIVE + i * GAP, l = ARRIVE + STAY + (i === 0 ? GAP : 0);       // (the van at the back leaves first)
    if (h < a - DRIVE || h >= l + DRIVE) return null;
    if (h < a) return { s: S_IN + (PARK[i] - S_IN) * ease((h - (a - DRIVE)) / DRIVE), parked: false, k: 0 };
    if (h < l) return { s: PARK[i], parked: true, k: (h - a) / (l - a) };
    return { s: PARK[i] + (S_IN - PARK[i]) * ease((h - l) / DRIVE), parked: false, k: 1 };
  }
  const missingOn = (D) => MATERIAL_IDS.filter((m) => chain.shortage(m, D * 24 + ARRIVE));
  function words(sp, carrier) {
    const T = now(), miss = missingOn(Math.floor(T / 24)), C = CARRIERS[carrier], how = sp.big ? 'Pallets go in by fork-lift' : 'The boxes go in on the dolly';
    if (!miss.length) return `${C.emoji} "${C.name} night delivery for ${sp.name}. ${how}. Everything on the list came out of the works at 1 o'clock, so the shelves are full again."`;
    const list = miss.map((m) => `${MATERIALS[m].name.toLowerCase()} ${MATERIALS[m].emoji}`).join(', ');
    return `${C.emoji} "${C.name} night delivery for ${sp.name}. ${how}. I have nothing made with ${list}: the ship is late, so the works could not make it. Those things stay out of stock until it comes in."`;
  }
  function build(sp) {
    const g = new THREE.Group(); g.name = 'night-vans-' + sp.id; scene.add(g);
    const PARK = sp.park, big = !!sp.big;
    const at = (s, side = 0) => [sp.x + sp.ux * s - sp.uz * side, sp.z + sp.uz * s + sp.ux * side];
    // which side of the strip the door is on (+1: the side `at` calls positive)
    const doorSide = sp.door ? Math.sign(-(sp.door[0] - sp.x) * sp.uz + (sp.door[1] - sp.z) * sp.ux) || 1 : 1;
    const vans = sp.vans.map((carrier, i) => {
      let van, blocker, rig = null;
      if (big) {
        rig = buildSemi({ kind: 'tesla', trailer: 'van', fixed: true, lod: true, livery: { color: 0xf4f4f2, text: sp.big.text, fg: '#' + new THREE.Color(sp.big.color).getHexString(), stripe: '#' + new THREE.Color(sp.big.color).getHexString() } });
        van = rig.group; const mid = PARK[i] + (rig.front + rig.rear) / 2, [bx, bz] = at(mid);
        blocker = addBlocker(bx, bz, sp.yaw, 1.35, (rig.front - rig.rear) / 2, -Infinity);
      } else {
        van = buildCarrierVan(carrier, { fixed: true }); const [bx, bz] = at(PARK[i]);
        blocker = addBlocker(bx, bz, sp.yaw, 1.1, 2.9, -Infinity);
      }
      van.rotation.y = sp.yaw; van.visible = false; g.add(van);
      // the worker: a courier with a dolly, or (a big store) a fork-lift with a pallet
      const person = makeRig(); dressRig(person, courierLook(carrier, i + sp.id.length)); person.root.scale.setScalar(0.63);
      const man = new THREE.Group(); man.add(person.root); man.visible = false; g.add(man);
      let dolly = null, lift = null, pallet = null;
      if (big) { lift = buildForklift({ color: 0xf2b21a }); lift.group.visible = false; g.add(lift.group); pallet = cartonPallet(sp.big.color); lift.mount.add(pallet); lift.setLift(0.18); }
      else { dolly = buildHandTruck(3); dolly.group.position.set(0, 0, 0.62); man.add(dolly.group); }
      // where the goods come off, and the way to the door
      const from = big ? at(PARK[i] - 6, doorSide * 3.2) : at(PARK[i] - 3.7, 0);
      let way = sp.door ? planWay(from, sp.door, big ? 1.05 : 0.55, sp.y, [blocker]) : null;
      const stackAt = big ? at(PARK[i] - 6, doorSide * 6.5) : at(PARK[i] - 6.3, 0);
      if (!way) way = [from, stackAt];
      const L = wayLen(way), speed = big ? 2.6 : 1.45, pause = big ? 3 : 2.5, cycle = 2 * L / speed + 2 * pause;
      // without a door: what has been set down behind the van (three pallets, or six cartons on the kerb)
      const set = [];
      if (!sp.door || way.length === 2 && way[1] === stackAt) {
        for (let b = 0; b < (big ? 3 : BOXES); b++) {
          const m = big ? cartonPallet(sp.big.color) : carton(b);
          const [x, z] = big ? at(PARK[i] - 6 - (b - 1) * 1.5, doorSide * 8) : at(PARK[i] - 6.3, ((b % 3) - 1) * 0.5);
          m.position.set(x, sp.y + (big ? 0 : 0.17 + Math.floor(b / 3) * 0.34), z); m.rotation.set(0, sp.yaw, 0); m.visible = false; g.add(m); set.push(m);
        }
      }
      const [ax, az] = big ? at(PARK[i] + 3.5, doorSide * 2.6) : at(PARK[i] - 4.6, doorSide * 1.2);
      const a = { x: ax, z: az, y: sp.y, r: 2.6, on: false, label: `${CARRIERS[carrier].emoji} Press E — ask the ${CARRIERS[carrier].name} driver what came tonight`, use: () => toast(words(sp, carrier), 10000) };
      amen.push(a);
      return { carrier, van, rig, blocker, person, man, dolly, lift, pallet, set, a, way, L, speed, pause, cycle, toDoor: !!sp.door && !set.length, standAt: [ax, az] };
    });
    sp.built = { g, vans };
  }
  function place(sp, h, dt) {
    const B = sp.built, big = !!sp.big; let any = false;
    B.vans.forEach((v, i) => {
      const p = vanAt(sp, i, h);
      v.van.visible = !!p; v.blocker.topY = p && p.parked ? sp.y + (big ? 4.1 : 2.5) : -Infinity;
      const working = !!p && p.parked && p.k > 0.02 && p.k < 0.97;
      v.man.visible = working; v.a.on = working; if (v.lift) v.lift.group.visible = working;
      v.trips = 0;
      if (!p) { for (const m of v.set) m.visible = false; return; }
      any = true;
      const s0 = big ? p.s : p.s;
      v.van.position.set(sp.x + sp.ux * s0, sp.y + 0.03, sp.z + sp.uz * s0);
      if (!working) { for (const m of v.set) m.visible = p.parked && p.k >= 0.97; return; }
      // the round trip, from the clock: out with a load, a pause at the door, back empty, a pause at the van
      const t = p.k * STAY_S, n = Math.floor(t / v.cycle), f = t - n * v.cycle, out = v.L / v.speed;
      let s, loaded, moving = true, back = false;
      if (f < out) { s = f * v.speed; loaded = true; }
      else if (f < out + v.pause) { s = v.L; loaded = false; moving = false; }
      else if (f < 2 * out + v.pause) { s = v.L - (f - out - v.pause) * v.speed; loaded = false; back = true; }
      else { s = 0; loaded = true; moving = false; }
      v.trips = n + (f >= out ? 1 : 0);
      for (let b = 0; b < v.set.length; b++) v.set[b].visible = b < v.trips;
      along(v.way, s, _p);
      const yaw = back ? _p.yaw + Math.PI : _p.yaw, gone = !moving && s > 0 && v.toDoor;          // (inside the store for a moment)
      if (big) {
        v.lift.group.position.set(_p.x, sp.y + 0.03, _p.z); v.lift.group.rotation.y = yaw; v.lift.group.visible = !gone;
        v.pallet.visible = loaded; v.lift.setLift(loaded ? 0.22 : 0.06);
        for (const w of v.lift.wheels) w.rotation.x += (moving ? v.speed * dt : 0) / w.userData.r;
        // the driver stands by the cab and watches
        v.man.position.set(v.standAt[0], sp.y, v.standAt[1]); v.man.rotation.y = Math.atan2(_p.x - v.standAt[0], _p.z - v.standAt[1]); animateHuman(v.person, { speed: 0 }, dt);
      } else {
        v.man.position.set(_p.x, sp.y, _p.z); v.man.rotation.y = yaw; v.man.visible = !gone;
        v.dolly.setBoxes(loaded ? 3 : 0); v.dolly.tilt(moving ? 0.42 : 0);
        animateHuman(v.person, { speed: moving ? v.speed : 0 }, dt);
      }
    });
    return any;
  }
  let hNow = 0, live = 0;
  function update(dt, x, z) {
    const T = now(), D = Math.floor(T / 24); hNow = T - D * 24; live = 0;
    const inWindow = hNow >= ARRIVE - DRIVE - 0.01 && hNow < ARRIVE + STAY + GAP + DRIVE + 0.01;
    for (const sp of spots) {
      const d = Math.hypot(sp.x - x, sp.z - z);
      if (!sp.built) { if (!inWindow || d > SEE) continue; build(sp); }
      sp.built.g.visible = inWindow && d < SEE + 60;
      if (!inWindow && !sp.shown) continue;
      sp.shown = place(sp, hNow, dt); if (sp.shown) live++;
      if (sp.shown && d < 160 && sp.told !== D) { sp.told = D; toast(`🚚 2 o'clock in the morning: the night delivery is pulling in at ${sp.name}.`, 6500); }
    }
  }
  return {
    update, spots, vanAt,
    near: (x, z) => amen.filter((a) => a.on && Math.abs(a.x - x) < 30 && Math.abs(a.z - z) < 30),
    state: () => ({ hour: hNow, live, drops: spots.map((sp) => ({ id: sp.id, built: !!sp.built, vans: sp.built ? sp.built.vans.map((v) => ({ carrier: v.carrier, big: !!v.rig, seen: v.van.visible, x: +v.van.position.x.toFixed(2), z: +v.van.position.z.toFixed(2), parked: v.blocker.topY > -Infinity, courier: v.man.visible, toDoor: v.toDoor, way: v.way.map((q) => [Math.round(q[0]), Math.round(q[1])]), wayLen: Math.round(v.L), trips: v.trips || 0, at: v.lift ? [+v.lift.group.position.x.toFixed(1), +v.lift.group.position.z.toFixed(1)] : [+v.man.position.x.toFixed(1), +v.man.position.z.toFixed(1)] })) : [] })) }),
    words: (id, carrier) => { const sp = spots.find((s) => s.id === id); return sp ? words(sp, carrier || sp.vans[0]) : null; },
  };
}
