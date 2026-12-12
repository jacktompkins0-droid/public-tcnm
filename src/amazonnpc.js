// amazonnpc.js — the townspeople's River Shop parcels at their doors (the owner, 9 Dec 2026: "Please make it so that all npcs
// can order amazon to their house or shop."). The orders themselves are in amazonrules.js (npcPlan: every house and shop
// in addresses.js orders now and then, off the same shelves as you). This file shows the last few metres when you are
// near: an River Shop van pulls up on the street in front of the door, the courier carries the box to the door, a house gets
// the box left on its doorstep, a shop has it carried in, and the van drives on.
//
// Where the van stops is worked out at the time, from the door: the first spot on the street side (4 to 16 m out) where
// a 6.6 x 2.6 m van clears every blocker and the rails, the courier's walk to the door is clear, and the ground is not
// steep. If no spot is clear the parcel is still delivered (the box appears on the step), just without a van.
//
// (10 Dec 2026) The van itself now drives from the delivery station and back on the roads (amazonvans.js); when it is
// standing at the kerb this file only walks the courier and the box, and when it has been and gone only the box is left.
// The old pull-up is kept for a van the road vans know nothing of.
//
//   createAmazonNpcRuns({ scene, rules, now, vans }) -> { update(dt, px, pz), state(), plan(addressId) }
import * as THREE from 'three';
import { BLOCKERS, meshHeightAt, groundHeightAt, railsNear } from './world.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { carton } from './gfx/warehousekit.js';
import { buildAmazonVan, amazonCourierLook } from './gfx/amazonvan.js';
import { addresses } from './addresses.js';
import { npcKey } from './amazonrules.js';
import { stopLegs, placeStop, runSecs, easeRun } from './roadleg.js';

const SEE = 320, MAX = 3, KEEP_BOX = 4;            // m: how near you must be; vans at once; game hours a box stays on a step
const VAN = { hw: 1.3, hl: 3.3 }, DRIVE = 30;       // van footprint with a margin (half sizes); m driven in and out

// is the point inside a blocker that stands at ground level y (pad: a margin)?
function solidAt(x, z, y, pad = 0.3) {
  for (let i = 0; i < BLOCKERS.length; i++) {
    const b = BLOCKERS[i], dx = x - b.cx, dz = z - b.cz;
    if (Math.abs(dx) > b.halfW + b.halfL + 2 || Math.abs(dz) > b.halfW + b.halfL + 2) continue;
    if (b.topY < y + 0.4 || b.botY > y + 3) continue;     // (a kerb under the wheels, or a floor overhead)
    const lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos;
    if (Math.abs(lx) < b.halfW + pad && Math.abs(lz) < b.halfL + pad) return true;
  }
  return false;
}
// a van standing at (x, z) pointing along (fx, fz): clear of blockers, rails and slopes?
function vanFits(x, z, fx, fz) {
  const y = meshHeightAt(x, z);
  for (let a = -1; a <= 1; a += 0.5) for (let b = -1; b <= 1; b += 0.5) {
    const px = x + fx * VAN.hl * a - fz * VAN.hw * b, pz = z + fz * VAN.hl * a + fx * VAN.hw * b;
    if (solidAt(px, pz, y, 0.1)) return false;
    if (Math.abs(meshHeightAt(px, pz) - y) > 0.7) return false;
  }
  return railsNear(x, z, 5).length === 0;
}
// a straight walk or drive from a to b: clear every 1.5 m?
function lineClear(ax, az, bx, bz, pad, van = null) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 1.5));
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
    if (van ? !vanFits(x, z, van[0], van[1]) : solidAt(x, z, meshHeightAt(x, z), pad)) return false;
  }
  return true;
}
// where the van stops for an address, and the way it comes and goes: { x, z, fx, fz, start: [x, z] | null, walk: [[x, z], [x, z]] }
export function planStop(a) {
  if (!a.door || !a.out) return null;
  const [dx, dz] = a.door, ol = Math.hypot(a.out[0], a.out[1]) || 1, ox = a.out[0] / ol, oz = a.out[1] / ol;
  for (const side of [0, 5, -5]) for (let k = 4; k <= 16; k += 1) {
    let x = dx + ox * k - oz * side, z = dz + oz * k + ox * side;
    for (const s of [1, -1]) {
      const fx = -oz * s, fz = ox * s;
      if (!vanFits(x, z, fx, fz)) continue;
      const w0 = [x - ox * (VAN.hw + 0.4), z - oz * (VAN.hw + 0.4)];          // beside the van's door side
      if (!lineClear(w0[0], w0[1], dx, dz, 0.15)) continue;
      // the drive in (from behind) and on (ahead): a van that cannot drive in is there already
      const inOk = lineClear(x - fx * DRIVE, z - fz * DRIVE, x, z, 0, [fx, fz]) && vanFits(x - fx * DRIVE, z - fz * DRIVE, fx, fz);
      const outOk = lineClear(x, z, x + fx * DRIVE, z + fz * DRIVE, 0, [fx, fz]) && vanFits(x + fx * DRIVE, z + fz * DRIVE, fx, fz);
      return { x, z, fx, fz, inOk, outOk, walk: [w0, [dx, dz]] };
    }
  }
  return null;
}

export function createAmazonNpcRuns({ scene, rules, now = () => 0, vans = null } = {}) {
  const root = new THREE.Group(); root.name = 'amazon-npc-deliveries'; scene.add(root);
  let byId = new Map(), known = 0;
  const addr = (id) => { const L = addresses(); if (L.length !== known) { byId = new Map(L.map((a) => [a.id, a])); known = L.length; } return byId.get(id); };
  const runs = [], boxes = [];
  let seen = 0, shown = 0, noSpot = 0;

  function doorstepBox(a, T) {
    const b = carton(boxes.length); const y = groundHeightAt(a.door[0], a.door[1], meshHeightAt(a.door[0], a.door[1]) + 1);
    b.position.set(a.door[0] - a.out[0] * 0.75, y + 0.2, a.door[1] - a.out[1] * 0.75); b.rotation.y = Math.atan2(a.out[0], a.out[1]);
    root.add(b); boxes.push({ m: b, until: T + KEEP_BOX });
    while (boxes.length > 14) root.remove(boxes.shift().m);
  }
  function start(p, a, T, road = null) {          // road: the stop of the van that drove here (amazonvans.js), standing there
    const stop = road || planStop(a);
    if (!stop) { noSpot++; if (a.kind !== 'shop') doorstepBox(a, T); return; }
    const g = new THREE.Group(); root.add(g);
    let van = null;
    let legs = null;
    if (!road) {
      van = buildAmazonVan({ fixed: true }); van.rotation.y = Math.atan2(stop.fx, stop.fz); g.add(van);
      // it drives in from out of sight and away out of sight again (roadleg.js: along the roads, or the longest clear run)
      legs = stopLegs({ x: stop.x, z: stop.z, fx: stop.fx, fz: stop.fz });
    }
    const person = makeRig(); dressRig(person, amazonCourierLook(runs.length + shown)); person.root.scale.setScalar(0.63);
    const man = new THREE.Group(); man.add(person.root); const box = carton(0); box.position.set(0, 0.62, 0.3); man.add(box); g.add(man); man.visible = false;
    const walkL = Math.hypot(stop.walk[1][0] - stop.walk[0][0], stop.walk[1][1] - stop.walk[0][1]);
    runs.push({ p, a, stop, g, van, man, person, box, t: 0, W: Math.max(2, walkL / 1.4), vy: meshHeightAt(stop.x, stop.z), T, road: !!road, legs,
      IN: legs ? runSecs(legs.inP.L) : 0, OUT: legs ? runSecs(legs.outP.L) : 0 });
    shown++;
  }
  const ease = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
  function step(r, dt) {
    r.t += dt;
    const { stop: s } = r, IN = r.IN, STAND = 1.5, OUT = r.OUT, t = r.t;
    const tw = t - IN - STAND, walking = tw >= 0 && tw < 2 * r.W, end = IN + STAND + 2 * r.W + STAND + OUT;
    if (r.van) {
      if (t < IN) placeStop(r.van, r.legs, 'in', easeRun(t, IN));
      else if (t > end - OUT) placeStop(r.van, r.legs, 'out', easeRun(t - (end - OUT), OUT));
      else placeStop(r.van, r.legs, 'in', 1);
      const w = r.van.userData.wheels; if (w && (t < IN || t > end - OUT)) for (const q of w) q.rotation.x += dt * 25;
    }
    r.man.visible = walking;
    if (walking) {
      const go = tw < r.W, k = go ? tw / r.W : 2 - tw / r.W, [w0, w1] = s.walk;
      const mx = w0[0] + (w1[0] - w0[0]) * k, mz = w0[1] + (w1[1] - w0[1]) * k;
      r.man.position.set(mx, groundHeightAt(mx, mz, meshHeightAt(mx, mz) + 1), mz);
      r.man.rotation.y = Math.atan2((w1[0] - w0[0]) * (go ? 1 : -1), (w1[1] - w0[1]) * (go ? 1 : -1));
      r.box.visible = go; animateHuman(r.person, { speed: 1.3 }, dt);
      if (!go && !r.left) { r.left = true; if (r.a.kind !== 'shop') doorstepBox(r.a, r.T); }
    }
    if (t >= end) r.done = true;                         // (by then it is out of sight down the road)
  }
  let tick = 0;
  function update(dt, px = 0, pz = 0) {
    for (const r of runs) step(r, dt);
    for (let i = runs.length - 1; i >= 0; i--) if (runs[i].done) { root.remove(runs[i].g); runs.splice(i, 1); }
    if ((tick -= dt) > 0) return; tick = 1;
    const T = now();
    for (let i = boxes.length - 1; i >= 0; i--) if (T > boxes[i].until || T < boxes[i].until - KEEP_BOX - 1) { root.remove(boxes[i].m); boxes.splice(i, 1); }
    for (const p of rules.npcDue(T)) {
      seen++;
      const a = addr(p.a);
      if (a && a.door && runs.length < MAX && T - p.steps.delivered < 0.3 && Math.hypot(a.door[0] - px, a.door[1] - pz) < SEE) {
        const key = npcKey(p), v = vans ? vans.at(key) : null;
        const road = v === 'stand' ? vans.stopOf(key) : null;        // (the road van is at the kerb; with no clear spot, in the street)
        if (road) start(p, a, T, road);
        else if (v) { if (a.kind !== 'shop') doorstepBox(a, T); }
        else start(p, a, T);
      }
      rules.npcDone(p);
    }
  }
  return {
    update,
    show: (id) => { const a = addr(id); if (a) start({}, a, now()); return !!a; },     // (tests: a van to that door now)
    plan: (id) => { const a = addr(id); return a ? planStop(a) : null; },
    state: () => ({ addresses: addresses().length, vans: runs.length, boxes: boxes.length, seen, shown, noSpot, today: rules.npcToday(now()) }),
    runs, boxes,
  };
}
