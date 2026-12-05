// f1garages.js — where your life-size grand prix cars live (f1collection.js): a glass-fronted display garage at each of
// Jack's three homes (Durango, the Sky Mansion by Telluride, the Aspen Lodge) and the Grand Prix Plaza in downtown
// Austin, a paved square with a turntable for each car under a glass canopy.
//
// A garage is a row of bays, each 4.6 m wide and 9 m deep (a 2026 car is 5.6 m long and 1.9 m wide), its floor polished
// grey with a dark mat and a lit name board on the back wall. The glass door of each bay slides up as you walk to it (and
// when the delivery truck backs up to it). Cars stand nose out. Walk to one and press E to sit in its cockpit.
//
//   buildDisplayGarage(scene, { x, z, y, yaw, bays, name })   front toward +z of yaw (the yard / the road)
//   buildGrandPrixPlaza(scene, { x, z, y, yaw, w, d, n })
//   both -> { slots: [{ x, y, z, yaw }], setCar(i, car | null), openDoor(i, open), amenities(px, pz), update(dt, px, pz), footprint }
//   A slot is where the middle of a parked car stands and which way its nose points.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addWalkable, addBlocker, addInterior } from './world.js';
import { buildF1Car } from './gfx/f1car.js';
import { sign } from './terminal.js';
import { showNow } from './gfx/cull.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const BAY_W = 4.6, BAY_D = 9, WALL_H = 4.4;
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0xbfe2f2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
const LIT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const FLOOR_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.05 });

// where a person sits in each era's car: the driver's head [y, z] from the car's own shape
function cockpitRide(car, group, label, board) {
  const E = group.userData.era || {}, head = E.head || [0.84, -0.06];
  return {
    name: label, emoji: '🏎', board, mounts: [group], camDist: 5,
    seat: { x: 0, y: Math.max(0.1, head[0] - 0.75), z: head[1] - 0.05 },
    eye: new THREE.Vector3(0, head[0] + 0.06, head[1] + 0.02),
  };
}

// the shared parked-car slot logic (garage and plaza)
function slotKeeper(root, slots, { boardOf, nameBoards }) {
  const cars = slots.map(() => null);
  function setCar(i, car) {
    const s = slots[i];
    if (cars[i]) { root.remove(cars[i].group); cars[i] = null; }
    if (nameBoards) nameBoards(i, car);
    if (!car) return;
    const group = buildF1Car({ ...car.build, wheels: 'fixed' });
    group.position.set(s.x, s.y, s.z); group.rotation.y = s.yaw;
    group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    root.add(group); showNow(group);
    const b = boardOf(i);
    cars[i] = { car, group, ride: cockpitRide(car, group, car.name, b) };
  }
  return { cars, setCar };
}

export function buildDisplayGarage(scene, { x, z, y, yaw = 0, bays = 6, name = 'F1 GARAGE', accent = 0xd3101c }) {
  const root = new THREE.Group(); root.name = 'f1-garage'; scene.add(root);
  const W = bays * BAY_W + 0.6, D = BAY_D, c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (u, v) => [x + u * c + v * s, z - u * s + v * c];          // garage frame (u across, v out the front) -> world
  const parts = [], lit = [], floor = [];
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; root.add(grp);
  const WHITE = 0xf2f2ee, DARK = 0x1c1e22, CONC = 0xb9bab5, STEEL = 0x2b2f34;
  // the slab and an apron in front, both level with the ground under them
  parts.push({ geo: B(W + 1.2, 0.5, D + 1.2), color: CONC, y: -0.25, z: -D / 2 });
  floor.push({ geo: B(W - 0.4, 0.04, D - 0.4), color: 0x9a9da2, y: 0.02, z: -D / 2 });
  // walls: back and two ends, white panels on a dark plinth; the roof slab overhangs the front by a metre
  parts.push({ geo: B(W, WALL_H, 0.3), color: WHITE, y: WALL_H / 2, z: -D + 0.15 });
  for (const e of [-1, 1]) parts.push({ geo: B(0.3, WALL_H, D), color: WHITE, x: e * (W / 2 - 0.15), y: WALL_H / 2, z: -D / 2 });
  parts.push({ geo: B(W + 0.6, 0.4, D + 1.4), color: WHITE, y: WALL_H + 0.2, z: -D / 2 + 0.7 });
  parts.push({ geo: B(W + 0.64, 0.6, 0.1), color: DARK, y: WALL_H + 0.1, z: 1.42 });                       // the fascia the name goes on
  lit.push({ geo: B(W + 0.5, 0.06, 0.06), color: accent, y: WALL_H - 0.1, z: 1.36 });                       // a light line under it
  // a pillar between each pair of bays, lights in the ceiling, a lit name board on the back wall of each bay
  const slots = [];
  for (let i = 0; i <= bays; i++) parts.push({ geo: B(0.26, WALL_H, 0.4), color: STEEL, x: -W / 2 + 0.3 + i * BAY_W, y: WALL_H / 2, z: -0.2 });
  for (let i = 0; i < bays; i++) {
    const u = -W / 2 + 0.3 + (i + 0.5) * BAY_W;
    floor.push({ geo: B(BAY_W - 1.0, 0.02, D - 2.2), color: 0x2a2c30, x: u, y: 0.05, z: -D / 2 - 0.3 });   // the dark mat
    floor.push({ geo: B(0.12, 0.022, D - 2.2), color: accent, x: u - (BAY_W - 1.0) / 2, y: 0.052, z: -D / 2 - 0.3 });
    for (const v of [-2.2, -5.4]) lit.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, 0.04, 18), color: 0xfff6dc, x: u, y: WALL_H - 0.02, z: v });
    lit.push({ geo: B(BAY_W - 1.2, 0.05, 0.05), color: 0xffffff, x: u, y: 0.4, z: -D + 0.33 });                // a skirting light
    const [sx, sz] = toW(u, -D / 2 - 0.3);
    slots.push({ x: sx, y: y + 0.06, z: sz, yaw, u });
  }
  sign(grp, name, '#1c1e22', '#f4f2ea', Math.min(W - 2, 16), 0.46, 0, WALL_H + 0.1, 1.48, 0, { lit: true });
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  const f = new THREE.Mesh(mergeParts(floor), FLOOR_MAT); f.receiveShadow = true; grp.add(f);
  grp.add(new THREE.Mesh(mergeParts(lit), LIT));
  // the glass doors, one a bay; each slides up into the roof
  const doors = [];
  for (let i = 0; i < bays; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(BAY_W - 0.3, WALL_H - 0.1, 0.05), GLASS);
    d.position.set(slots[i].u, (WALL_H - 0.1) / 2, -0.05); d.renderOrder = 3;
    const frame = new THREE.Mesh(mergeParts([{ geo: B(BAY_W - 0.26, 0.08, 0.08), color: STEEL, y: -(WALL_H - 0.1) / 2 + 0.04 }, { geo: B(BAY_W - 0.26, 0.06, 0.08), color: STEEL, y: 0 }]), PART_MAT);
    d.add(frame); grp.add(d);
    doors.push({ mesh: d, open: 0, want: false, hold: false });
  }
  // name boards on the back wall (drawn when a car arrives)
  const boards = [];
  function nameBoards(i, car) {
    if (boards[i]) { grp.remove(boards[i]); boards[i] = null; }
    if (!car || typeof document === 'undefined') return;
    const b = new THREE.Group();
    sign(b, car.name.toUpperCase(), '#16171a', '#f4f2ea', 3.2, 0.5, slots[i].u, 2.9, -D + 0.32, 0, { lit: true, sub: `${car.year} · ${car.team.toUpperCase()}` });
    grp.add(b); boards[i] = b;
  }
  // solid walls (with the front left open: the doors open for you), a floor and a roof you can stand in
  const [cx, cz] = toW(0, -D / 2);
  addWalkable(cx, cz, yaw, W / 2 + 0.6, D / 2 + 0.6, y + 0.04);
  addInterior(cx, cz, yaw, W / 2 - 0.3, D / 2 - 0.2, y + 0.04, y + WALL_H);
  { const [bx, bz] = toW(0, -D + 0.15); addBlocker(bx, bz, yaw, W / 2, 0.2, y + WALL_H + 0.4, y - 1); }
  for (const e of [-1, 1]) { const [bx, bz] = toW(e * (W / 2 - 0.15), -D / 2); addBlocker(bx, bz, yaw, 0.2, D / 2, y + WALL_H + 0.4, y - 1); }
  const keeper = slotKeeper(root, slots, {
    nameBoards,
    boardOf: (i) => { const [bx, bz] = toW(slots[i].u + 1.6, -D / 2 + 1.0); return { x: bx, z: bz - 2, y: y + 0.06 }; },
  });
  const footprint = { x, z, yaw, halfW: W / 2 + 0.6, halfL: D / 2 + 0.6, cv: -D / 2 };
  return {
    root, slots, footprint, setCar: keeper.setCar, cars: keeper.cars, width: W, depth: D,
    openDoor(i, open) { if (doors[i]) doors[i].hold = !!open; },
    amenities(px, pz) {
      const out = [];
      keeper.cars.forEach((k, i) => {
        if (!k) return;
        const sl = slots[i];
        out.push({ x: sl.x, z: sl.z, y: y, r: 3.4, label: `🏎 Press E — sit in your ${k.car.name}`, use: (ctx) => { ctx.boardRide(k.ride); ctx.toast(`🏎 Your ${k.car.name}. ${k.car.blurb || ''} Press E to climb out.`, 6000); } });
      });
      return out;
    },
    update(dt, px, pz) {
      for (let i = 0; i < doors.length; i++) {
        const d = doors[i], sl = slots[i];
        const near = (px - sl.x) ** 2 + (pz - sl.z) ** 2 < 8.5 * 8.5;
        const target = d.hold || near ? 1 : 0;
        if (d.open === target) continue;
        d.open = Math.max(0, Math.min(1, d.open + (target ? 1 : -1) * dt * 0.8));
        d.mesh.position.y = (WALL_H - 0.1) / 2 + d.open * (WALL_H - 0.4);
        d.mesh.scale.y = 1 - d.open * 0.9;
      }
    },
  };
}

// the Grand Prix Plaza: n turntables in two rows under a glass canopy on white columns, a paved square round them
export function buildGrandPrixPlaza(scene, { x, z, y, yaw = 0, w = 56, d = 40, n = 10, name = 'GRAND PRIX PLAZA' }) {
  const root = new THREE.Group(); root.name = 'f1-plaza'; scene.add(root);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const toW = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = yaw; root.add(grp);
  const parts = [], lit = [], floor = [];
  const PAVE = 0xd9d3c6, PAVE_D = 0xbdb6a6, WHITE = 0xf2f2ee, BLACK = 0x17181b;
  floor.push({ geo: B(w, 0.3, d), color: PAVE, y: -0.12 });
  for (let k = -Math.floor(w / 4); k <= Math.floor(w / 4); k++) floor.push({ geo: B(0.08, 0.02, d - 0.4), color: PAVE_D, x: k * 2, y: 0.035 });
  // turntables: two rows, noses toward the middle walk
  const per = Math.ceil(n / 2), gap = (w - 6) / per, slots = [], tables = [];
  for (let i = 0; i < n; i++) {
    const row = i < per ? -1 : 1, k = i % per, u = -w / 2 + 3 + gap * (k + 0.5), v = row * (d / 2 - 8.5);
    parts.push({ geo: new THREE.CylinderGeometry(3.3, 3.45, 0.32, 40), color: BLACK, x: u, y: 0.16, z: v });
    lit.push({ geo: new THREE.TorusGeometry(3.38, 0.035, 6, 48).rotateX(Math.PI / 2), color: 0xd3101c, x: u, y: 0.3, z: v });
    const t = new THREE.Group(); t.position.set(u, 0.33, v); grp.add(t);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 0.04, 40), FLOOR_MAT.clone()); disc.material.color = new THREE.Color(0x3a3d42); disc.material.vertexColors = false; t.add(disc);
    tables.push(t);
    const [sx, sz] = toW(u, v);
    slots.push({ x: sx, y: y + 0.35, z: sz, yaw: yaw + (row < 0 ? 0 : Math.PI), u, v, row });
  }
  // the canopy: white columns, a thin white frame, glass panes
  for (const u of [-w / 2 + 1, 0, w / 2 - 1]) for (const v of [-d / 2 + 1, d / 2 - 1]) parts.push({ geo: new THREE.CylinderGeometry(0.25, 0.25, 7, 16), color: WHITE, x: u, y: 3.5, z: v });
  parts.push({ geo: B(w, 0.35, 0.4), color: WHITE, y: 7.1, z: -d / 2 + 1 }, { geo: B(w, 0.35, 0.4), color: WHITE, y: 7.1, z: d / 2 - 1 });
  for (const u of [-w / 2 + 1, 0, w / 2 - 1]) parts.push({ geo: B(0.4, 0.35, d - 2), color: WHITE, x: u, y: 7.1, z: 0 });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 1.6, 0.06, d - 2.6), GLASS); glass.position.set(0, 7.25, 0); grp.add(glass);
  // a low wall along the back with the name, benches and planters along the front
  parts.push({ geo: B(w * 0.5, 1.1, 0.5), color: BLACK, y: 0.55, z: -d / 2 + 0.4 });
  sign(grp, name, '#17181b', '#f2c64b', w * 0.46, 0.7, 0, 0.62, -d / 2 + 0.66, 0, { lit: true });
  for (const u of [-w / 2 + 4, w / 2 - 4]) { parts.push({ geo: B(3, 0.6, 1.2), color: 0x8a8d92, x: u, y: 0.3, z: d / 2 - 0.9 }); parts.push({ geo: new THREE.SphereGeometry(0.9, 10, 8), color: 0x3f7a3a, x: u, y: 1.0, z: d / 2 - 0.9 }); }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  const f = new THREE.Mesh(mergeParts(floor), FLOOR_MAT); f.receiveShadow = true; grp.add(f);
  grp.add(new THREE.Mesh(mergeParts(lit), LIT));
  addWalkable(x, z, yaw, w / 2, d / 2, y + 0.03);
  for (const sl of slots) addWalkable(sl.x, sl.z, sl.yaw, 2.6, 2.6, y + 0.35);
  { const [bx, bz] = toW(0, -d / 2 + 0.4); addBlocker(bx, bz, yaw, w * 0.25, 0.3, y + 1.1, y - 1); }
  // the cars stand on the turntables and turn with them (slowly, a turn every two minutes)
  const keeper = slotKeeper(root, slots, {
    boardOf: (i) => { const sl = slots[i]; const [bx, bz] = toW(sl.u, sl.v - Math.sign(sl.v) * 4.4); return { x: bx, z: bz - 2, y: y + 0.03 }; },
  });
  let spin = 0;
  return {
    root, slots, setCar: keeper.setCar, cars: keeper.cars, footprint: { x, z, yaw, halfW: w / 2, halfL: d / 2 },
    openDoor() {},
    amenities() {
      const out = [];
      keeper.cars.forEach((k, i) => {
        if (!k) return;
        const sl = slots[i];
        out.push({ x: sl.x, z: sl.z, y, r: 4.2, label: `🏎 Press E — sit in your ${k.car.name}`, use: (ctx) => { ctx.boardRide(k.ride); ctx.toast(`🏎 Your ${k.car.name}, on show in Austin. Press E to climb out.`, 5000); } });
      });
      return out;
    },
    update(dt, px, pz) {
      if ((px - x) ** 2 + (pz - z) ** 2 > 400 * 400) return;
      spin += dt * Math.PI * 2 / 120;
      keeper.cars.forEach((k, i) => {
        tables[i].rotation.y = spin;
        if (!k || k.hold) return;
        k.group.rotation.y = slots[i].yaw + spin;
      });
    },
  };
}
