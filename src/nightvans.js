// The night delivery. The goods leave the works at 1:00 AM (supplychain.js HOURS.nightLeave) and the carriers' vans
// reach the shops at 2:00 AM: they pull in, a courier unloads boxes onto the kerb for half an hour, and the vans
// back out again at 2:30 AM. All of it is read from the supply chain's clock, so a van is where the clock says.
//   const fx = createNightVans({ scene, chain, now, toast })
//   fx.update(dt, x, z)   fx.near(x, z) -> amenities (ask the driver)   fx.state()   fx.spots
// Each drop is a 26 x 3.4 m strip that was measured clear of blockers, roads and rails (docs/OVERHAUL.md).
import * as THREE from 'three';
import { addBlocker } from './world.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildCarrierVan, courierLook } from './gfx/carriervan.js';
import { CARRIERS, MATERIALS, MATERIAL_IDS, HOURS } from './supplychain.js';

// x, z: the middle of the strip; dir: the way the vans point ('x', 'z', '-x', '-z'); y: the paving there
export const NIGHT_DROPS = [
  { id: 'cota',        name: 'the COTA fan zone shops',  x: 2292.3, z: -2498.2, dir: 'x', y: 20.05, vans: ['fedex', 'gofo'] },
  { id: 'walmart',     name: 'Walmart Houston',          x: 2684,   z: 1306,    dir: 'z', y: 2.36,  vans: ['usps', 'fedex'] },
  { id: 'target',      name: 'Target Austin',            x: 1758,   z: 233,     dir: 'z', y: 2.0,   vans: ['gofo', 'usps'] },
  { id: 'homedepot',   name: 'The Home Depot',           x: 2892.5, z: 1390,    dir: 'z', y: 2.68,  vans: ['fedex'] },                  // the car park's drive aisle
  { id: 'fourseasons', name: 'the Four Seasons mail room', x: 1948, z: 668,     dir: 'x', y: 2.0,   vans: ['usps'] },
  { id: 'legoland',    name: 'LEGOLAND Houston',         x: 2533,   z: 1408.2,  dir: '-x', y: 2.88, vans: ['gofo'] },                   // the paved approach to the gate, in from the street
  { id: 'austin',      name: 'the Austin shops',         x: 1485,   z: 588,     dir: 'x', y: 2.0,   vans: ['fedex', 'usps'] },   // the paved square by the Stadium subway entrance
  // San Antonio's retail park and downtown (bigbox.js *_sa, sanantonio.js): a drive aisle in each car park, and Houston Street
  { id: 'walmart_sa',  name: 'Walmart San Antonio',      x: 598,    z: 1329,    dir: 'z', y: 11.07, vans: ['usps', 'fedex'] },
  { id: 'target_sa',   name: 'Target San Antonio',       x: 716,    z: 1336,    dir: 'z', y: 11.07, vans: ['gofo'] },
  { id: 'homedepot_sa', name: 'The Home Depot San Antonio', x: 694.5, z: 1450,  dir: 'z', y: 11.07, vans: ['fedex'] },
];
const ARRIVE = HOURS.nightArrive, STAY = 0.5;          // 2:00 AM, half an hour at the kerb
const DRIVE = 0.03, GAP = 0.02;                        // hours: the run along the strip (about 10 s), the second van's wait
const S_IN = -10, PARK = [8, -3];                      // metres along the strip: where a van comes in, where each one stops
const S_IN_1 = -4, PARK_1 = [3];                       // a drop with one van needs half the room: a 13 m strip
const BOXES = 6, SEE = 420;
const DIRS = { x: [1, 0], z: [0, 1], '-x': [-1, 0], '-z': [0, -1] };
const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

let _boxGeo = null, _boxMat = null;
export function createNightVans({ scene, chain, now, toast = () => {} }) {
  const spots = NIGHT_DROPS.map((d) => ({ ...d, ux: DIRS[d.dir][0], uz: DIRS[d.dir][1], yaw: Math.atan2(DIRS[d.dir][0], DIRS[d.dir][1]), sIn: d.vans.length > 1 ? S_IN : S_IN_1, park: d.vans.length > 1 ? PARK : PARK_1, built: null, told: -1 }));
  const amen = [];
  // where van i of a drop is at hour h of the night: -> null (not here) or { s, parked }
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
    const T = now(), miss = missingOn(Math.floor(T / 24)), C = CARRIERS[carrier];
    if (!miss.length) return `${C.emoji} "${C.name} night delivery for ${sp.name}. Everything on the list came out of the works at 1 o'clock, so the shelves are full again."`;
    const list = miss.map((m) => `${MATERIALS[m].name.toLowerCase()} ${MATERIALS[m].emoji}`).join(', ');
    return `${C.emoji} "${C.name} night delivery for ${sp.name}. I have no boxes of anything made with ${list}: the ship is late, so the works could not make it. Those things stay out of stock until it comes in."`;
  }
  function build(sp) {
    if (!_boxGeo) { _boxGeo = new THREE.BoxGeometry(0.5, 0.36, 0.42); _boxMat = new THREE.MeshLambertMaterial({ color: 0xb98a56 }); }
    const g = new THREE.Group(); g.name = 'night-vans-' + sp.id; scene.add(g);
    const PARK = sp.park;
    const at = (s, side = 0) => [sp.x + sp.ux * s - sp.uz * side, sp.z + sp.uz * s + sp.ux * side];
    const vans = sp.vans.map((carrier, i) => {
      const van = buildCarrierVan(carrier, { fixed: true }); van.rotation.y = sp.yaw; van.visible = false; g.add(van);
      const [bx, bz] = at(PARK[i]);
      const blocker = addBlocker(bx, bz, sp.yaw, 1.1, 2.9, -Infinity);
      const rig = makeRig(); dressRig(rig, courierLook(carrier, i + sp.id.length)); rig.root.scale.setScalar(0.63);
      const man = new THREE.Group(); man.add(rig.root); man.visible = false; g.add(man);
      const held = new THREE.Mesh(_boxGeo, _boxMat); held.position.set(0, 1.12, 0.36); held.visible = false; man.add(held);
      const boxes = [];
      for (let b = 0; b < BOXES; b++) {                                          // a neat stack, three wide and two high, behind the van
        const m = new THREE.Mesh(_boxGeo, _boxMat), [x, z] = at(PARK[i] - 6.3, ((b % 3) - 1) * 0.56);
        m.position.set(x, sp.y + 0.18 + Math.floor(b / 3) * 0.36, z); m.rotation.y = sp.yaw + (b % 2 ? 0.06 : -0.05); m.visible = false; g.add(m); boxes.push(m);
      }
      const [ax, az] = at(PARK[i] - 4.6);
      const a = { x: ax, z: az, y: sp.y, r: 2.4, on: false, label: `${CARRIERS[carrier].emoji} Press E — ask the ${CARRIERS[carrier].name} driver what came tonight`, use: () => toast(words(sp, carrier), 10000) };
      amen.push(a);
      return { carrier, van, blocker, rig, man, held, boxes, a, last: null };
    });
    sp.built = { g, vans };
  }
  function place(sp, h, dt) {
    const B = sp.built, PARK = sp.park; let any = false;
    B.vans.forEach((v, i) => {
      const p = vanAt(sp, i, h);
      v.van.visible = !!p; v.blocker.topY = p && p.parked ? sp.y + 2.5 : -Infinity;
      const working = !!p && p.parked && p.k > 0.02 && p.k < 0.97;
      v.man.visible = working; v.a.on = working;
      const done = p && p.parked ? Math.min(BOXES, Math.floor(p.k * 1.5 * (BOXES + 1))) : 0;   // all six are out by 2:20
      v.boxes.forEach((m, b) => { m.visible = b < done; });
      if (!p) return; any = true;
      v.van.position.set(sp.x + sp.ux * p.s, sp.y + 0.03, sp.z + sp.uz * p.s);
      if (working) {
        // the courier walks from the van's back doors to the stack and back; a trip with each box
        const trips = p.k * 1.5 * (BOXES + 1), f = trips - Math.floor(trips), busy = trips < BOXES + 1;
        const tri = busy ? (f < 0.5 ? f * 2 : 2 - f * 2) : 1;                      // 0 at the doors, 1 at the stack
        const s = PARK[i] - 3.5 - tri * 2.1, side = busy ? 0 : 0.95;
        v.man.position.set(sp.x + sp.ux * s - sp.uz * side, sp.y, sp.z + sp.uz * s + sp.ux * side);
        const toStack = f < 0.5;
        v.man.rotation.y = busy ? sp.yaw + (toStack ? Math.PI : 0) : sp.yaw + Math.PI / 2;
        v.held.visible = busy && toStack;
        animateHuman(v.rig, { speed: busy ? 1.2 : 0 }, dt);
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
    state: () => ({ hour: hNow, live, drops: spots.map((sp) => ({ id: sp.id, built: !!sp.built, vans: sp.built ? sp.built.vans.map((v) => ({ carrier: v.carrier, seen: v.van.visible, x: +v.van.position.x.toFixed(2), z: +v.van.position.z.toFixed(2), parked: v.blocker.topY > -Infinity, courier: v.man.visible, boxes: v.boxes.filter((m) => m.visible).length })) : [] })) }),
    words: (id, carrier) => { const sp = spots.find((s) => s.id === id); return sp ? words(sp, carrier || sp.vans[0]) : null; },
  };
}
