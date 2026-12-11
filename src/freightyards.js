// freightyards.js — a FREIGHT YARD at the railway station nearest to each works (supply chain, stage 2), "for
// delivering stuff and sending by rail", and the paved way from every works to its yard.
//
//   Houston Union Station   the four Houston works (Works Street -> Port Freeway -> Airport Boulevard -> Gulf Freeway ->
//                           Station Road). Steel and zinc come here by rail from the Galveston dock.
//   Galveston station       the cargo dock and Texas Pantry Kitchens at Bayport (Kitchen Road -> Port Freeway -> through
//                           the dock -> Dock Road).
//   Las Vegas station       Sweetwater Candy Works (Sweetwater Road and its viaduct down into the railway's cutting).
//                           Sugar, syrup, cocoa, milk and fruit come here by rail.
//   Aspen station           the Aspen Pass Office (Pass Lane, a narrow paved lane through the village).
//
// The four truck roads are ROADS entries in route.js (SUPPLY_ROADS), so the road builder drapes them, clears the grass,
// gates their level crossings and puts traffic on them. This file builds the yards, Pass Lane and the short aprons that
// join a yard to the end of its road.
//
// A yard is laid out in its own frame: +X along the railway, -Z towards it. Everything in it is built once, when you
// come near. The cut of freight cars on its siding follows the supply chain's clock: it stands there while a load for
// the yard's works is on the rails and for a while after it has come in.
//
//   createFreightYards({ scene, chain, now, toast }) -> { update(dt, px, pz), near(x, z), teleports(), teleport(name, spawn),
//                                                          yards, words(id), state() }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, meshHeightAt, addRoadClear } from './world.js';
import { groundMaterial, GROUND_TILE, buildBlock } from './gfx/city.js';
import { addLamp } from './gfx/nightlights.js';
import { sign } from './terminal.js';
import { buildSemi } from './gfx/semitruck.js';
import { buildBoxcar, buildTankCar, buildGondola } from './freightcars.js';
import { MATERIALS, fmtHour } from './supplychain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);

// q: the unit vector from the yard towards the railway. link: an apron (in the yard's frame) out to the end of its road.
export const YARDS = [
  { id: 'houston', name: 'Houston Freight Yard', title: 'HOUSTON UNION STATION · FREIGHT YARD', x: 2396, z: 1300, q: [0, -1], L: 64, D: 20, color: 0xc8102e,
    link: [-16, 16, 10, 12.6], rail: ['metal'], works: 'the four Houston works', road: 'Station Road and the Gulf Freeway',
    sends: 'die-cast models, toys, clothes and prints for the far cities' },
  { id: 'galveston', name: 'Galveston Freight Yard', title: 'GALVESTON STATION · FREIGHT YARD', x: 2862, z: 1956, q: [0, -1], L: 64, D: 18, color: 0x1f4e79,
    link: [32, 38.5, -8, 8], rail: [], works: 'the cargo dock and Texas Pantry Kitchens at Bayport', road: 'Dock Road',
    sends: 'pantry food for the far cities, and ship cargo that is going on by rail' },
  { id: 'vegas', name: 'Las Vegas Freight Yard', title: 'LAS VEGAS STATION · FREIGHT YARD', x: -10523.45, z: 1720.16, q: [-0.56, -0.829], L: 64, D: 20, color: 0xe0489a,
    link: [32, 50, -3, 10], rail: ['sugar', 'syrup', 'cocoa', 'milk', 'fruit'], works: 'Sweetwater Candy Works', road: 'Sweetwater Road and its viaduct',
    sends: 'sweets and chocolate for every candy shop' },
  { id: 'aspen', name: 'Aspen Freight Yard', title: 'ASPEN STATION · FREIGHT YARD', x: -1224.8, z: 1515, q: [-0.365, 0.931], L: 36, D: 14, color: 0x2e7d5b, flip: true, small: true,
    link: null, rail: [], works: 'the Aspen Pass Office', road: 'Pass Lane',
    sends: 'Paddock Passes, the one thing that needs no material from the ships' },
];
// Pass Lane: from the Pass Office's yard to the Aspen freight yard (a paved lane 5 m wide, on the level village ground)
export const PASS_LANE = [[-1123, 1389], [-1127, 1404], [-1136, 1426], [-1150, 1455], [-1165, 1485], [-1186, 1507], [-1206, 1521.4]];

export function createFreightYards(env) {
  const { scene, chain } = env, toast = (m, t) => env.toast && env.toast(m, t), now = () => env.now();
  const root = new THREE.Group(); scene.add(root);
  const amenities = [], yards = [];

  // a flat quad of ground paint in a yard's frame (or the world's, with no frame)
  function quad(group, x0, x1, z0, z1, y, kind, tint, F) {
    const tile = GROUND_TILE[kind], c = new THREE.Color(tint), pos = [], uv = [], col = [];
    for (const [lx, lz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const [wx, wz] = F ? F(lx, lz) : [lx, lz]; pos.push(lx, y, lz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; group.add(m);
  }

  function buildYard(cfg) {
    const yaw = Math.atan2(-cfg.q[0], -cfg.q[1]), cos = Math.cos(yaw), sin = Math.sin(yaw), fx = cfg.flip ? -1 : 1;
    const F = (lx, lz) => [cfg.x + lx * cos + lz * sin, cfg.z - lx * sin + lz * cos];     // the yard's frame -> the world
    const L = cfg.L, D = cfg.D, hl = L / 2, hd = D / 2;
    // the yard stands level, at the highest ground under it
    let Y = -Infinity; for (let a = -hl; a <= hl; a += 4) for (let b = -hd; b <= hd; b += 4) { const [wx, wz] = F(a, b); Y = Math.max(Y, meshHeightAt(wx, wz)); }
    { const [wx, wz] = F(0, 0); Y = Math.min(Y, meshHeightAt(wx, wz) + 0.5); }      // (a corner on rising ground is dug in, not the whole yard lifted)
    Y += 0.08;
    const g = new THREE.Group(); g.position.set(cfg.x, Y, cfg.z); g.rotation.y = yaw; root.add(g);
    const block = (lx, lz, hx, hz, top) => { const [wx, wz] = F(lx, lz); addBlocker(wx, wz, yaw, hx, hz, Y + top); };
    const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x: x * fx, y, z, ...r });

    // the ground: asphalt on a concrete footing, a kerb round it, the apron out to the road
    quad(g, -hl, hl, -hd, hd, 0.03, 'asphalt', 0x5d6066, F);
    add(B(L, 2.4, D), 0x9a9891, 0, -1.2, 0);
    if (cfg.link) { const [a, b, c, d] = cfg.link; quad(g, a, b, c, d, 0.035, 'asphalt', 0x5d6066, F); add(B(b - a, 2.4, d - c), 0x9a9891, (a + b) / 2, -1.21, (c + d) / 2); }
    // the siding: ballast, sleepers, two rails, a buffer stop at each end
    const zs = -hd + 2.2, sl = L - 4;
    add(B(sl, 0.16, 3.4), 0x6b665e, 0, 0.11, zs);
    for (let x = -sl / 2 + 0.4; x < sl / 2; x += 0.62) add(B(0.24, 0.14, 2.6), 0x4a3b2c, x, 0.2, zs);
    for (const s of [-0.7175, 0.7175]) add(B(sl, 0.15, 0.07), 0x8d9197, 0, 0.34, zs + s);
    for (const e of [-1, 1]) { add(B(0.5, 1.3, 2.8), 0xb3261e, e * (sl / 2 + 0.3), 0.95, zs); for (const s of [-0.9, 0.9]) add(B(0.6, 0.3, 0.3), 0x23262b, e * (sl / 2), 1.3, zs + s); }
    block(0, zs, sl / 2 + 0.6, 1.7, 0.5);
    // the loading platform beside it, at the height of a boxcar's floor, with a canopy
    const p0 = -hl + (cfg.small ? 12 : 19), p1 = hl - 5, pc = (p0 + p1) / 2, pl = p1 - p0, zp = zs + 3.5;
    add(B(pl, 1.15, 3.0), 0xa9aaa6, pc, 0.6, zp); add(B(pl, 0.06, 0.3), 0xe2b21c, pc, 1.2, zp - 1.35);
    for (let x = p0 + 2; x < p1 - 1; x += 8) add(B(0.2, 4.0, 0.2), 0x3d4349, x, 3.15, zp + 1.2);
    add(B(pl - 1, 0.16, 4.2), cfg.color, pc, 5.2, zp - 0.2);
    add(B(2.4, 0.12, 3.0), 0xa9aaa6, p1 + 1.2, 0.6, zp, { rz: -fx * 0.47 });                              // a ramp up to it
    { const [wx, wz] = F(pc * fx, zp); addBlocker(wx, wz, yaw, pl / 2, 1.5, Y + 1.2); addWalkable(wx, wz, yaw, pl / 2, 1.5, Y + 1.18); }
    // crates and sacks waiting on the platform
    const rnd = mulberry32(cfg.x * 7 + cfg.z);
    for (let x = p0 + 3; x < p1 - 3; x += 5.5) { const w = 1 + rnd() * 0.8; add(B(w, w * 0.8, w), [0xb08a55, 0x9c7a48, 0xc9b28a][Math.floor(rnd() * 3)], x, 1.2 + w * 0.4, zp - 0.3 + rnd() * 0.5); if (rnd() < 0.5) add(B(w * 0.7, 0.5, w * 0.7), 0x8c6d42, x + 0.1, 1.2 + w * 0.8 + 0.25, zp - 0.2); }
    // the freight shed (the yard office) at one end
    const sw = cfg.small ? 8 : 13, sx = -hl + sw / 2 + 2, sz = zs + 6.2;
    const shed = buildBlock({ w: sw, d: 6.4, h: 5.0, style: 'brick', tint: 0xcdb9a3, seed: Math.abs(Math.round(cfg.x)) }); shed.position.set(sx * fx, 0, sz); g.add(shed); block(sx * fx, sz, sw / 2, 3.2, 5.6);
    // stacks of containers and pallets along the far side
    const zc = hd - 2.6, tints = [cfg.color, 0x8a939c, 0xd6a21c, 0x2e5b7a, 0x7a3b2e];
    if (!cfg.small) for (let k = 0; k < 4; k++) { const x = -hl + 5 + k * 6.6, h = 1 + Math.floor(rnd() * 2); for (let t = 0; t < h; t++) add(B(6.06, 2.59, 2.44), tints[Math.floor(rnd() * tints.length)], x, 1.3 + t * 2.6, zc); }
    if (!cfg.small) block((-hl + 5 + 1.5 * 6.6) * fx, zc, 13.2, 1.3, 5.3);
    for (let k = 0; k < (cfg.small ? 3 : 4); k++) { const x = hl - 4 - k * 2.2, n = 1 + Math.floor(rnd() * 3); add(B(1.2, 0.14, 1.0), 0xa07a45, x, 0.1, zc + 0.6); for (let t = 0; t < n; t++) add(B(1.1, 0.55, 0.9), [0xdcc594, 0xfafafa, 0x8a623c, 0xc9b28a][Math.floor(rnd() * 4)], x, 0.45 + t * 0.56, zc + 0.6); }
    block((hl - 4 - (cfg.small ? 2.2 : 3.3)) * fx, zc + 0.6, cfg.small ? 3.4 : 4.5, 0.6, 1.8);
    // a forklift
    { const x = hl - (cfg.small ? 9 : 14), z = 1.5; add(B(1.2, 0.9, 2.0), 0xe2b21c, x, 0.75, z); add(B(1.1, 1.0, 0.1), 0x23262b, x, 1.7, z - 0.4); add(B(1.2, 0.08, 1.2), 0x23262b, x, 2.2, z - 0.1);
      for (const s of [-0.45, 0.45]) { add(B(0.1, 2.3, 0.1), 0x23262b, x + s, 1.3, z + 1.05); add(B(0.12, 0.06, 1.1), 0x3a3d42, x + s * 0.7, 0.22, z + 1.6); for (const e of [-0.6, 0.6]) add(CY(0.3, 0.3, 0.22, 12), 0x17181a, x + s * 1.2, 0.3, z + e, { rz: Math.PI / 2 }); }
      block(x * fx, z + 0.3, 0.8, 1.7, 2.2); }
    // lamp masts
    for (const [x, z] of cfg.small ? [[0, hd - 0.6]] : [[-hl / 2, hd - 0.6], [hl / 2, hd - 0.6]]) {
      add(CY(0.12, 0.2, 11, 10), 0x5b6068, x, 5.5, z); add(B(1.4, 0.2, 0.5), 0xfff6e0, x, 10.9, z - 0.3);
      const [wx, wz] = F(x * fx, z); addLamp(wx, Y + 10.6, wz, { ground: Y + 0.1, radius: 22 }); block(x * fx, z, 0.25, 0.25, 11);
    }
    // the name board by the way in, and its talk
    const bx = hl - 3.5, bz = hd - 0.5;
    for (const s of [-2.9, 2.9]) add(B(0.16, 3.4, 0.16), 0x3d4349, bx + s, 1.7, bz);
    add(B(6.2, 1.9, 0.14), 0x16181b, bx, 2.5, bz);
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m);
    const short = cfg.title.split(' · ');
    sign(g, short[0], '#' + cfg.color.toString(16).padStart(6, '0'), '#ffffff', 6.0, 0.8, bx * fx, 2.95, bz - 0.09, Math.PI, { px: 1024 });
    sign(g, short[1], '#16181b', '#ffffff', 6.0, 0.8, bx * fx, 2.1, bz - 0.09, Math.PI, { px: 1024 });
    sign(g, 'FREIGHT', '#16181b', '#ffffff', Math.min(sw - 2, 6), 0.8, sx * fx, 4.1, sz + 3.24, 0, { px: 512 });
    block(bx * fx, bz, 3.1, 0.2, 3.5);
    { const [wx, wz] = F(bx * fx, bz - 1.6); amenities.push({ x: wx, z: wz, y: Y, r: 3.4, label: '🚂 Press E — ' + cfg.name, use: () => toast(words(cfg.id), 12000) }); }
    // the cut of cars on the siding (two stay, the rest come and go with the clock)
    const cars = [], makers = cfg.small ? [buildBoxcar, buildBoxcar] : cfg.id === 'vegas' ? [buildBoxcar, buildTankCar, buildTankCar, buildBoxcar, buildGondola] : [buildGondola, buildBoxcar, buildGondola, buildBoxcar, buildTankCar];
    const paints = [0x7a3b2e, 0x2e5b7a, 0x3d4a5c, 0x8c2f24, 0xd9d9d6];
    let cx = (cfg.small ? p0 : p0 - 4);
    makers.forEach((mk, i) => { const car = mk(paints[(i + Math.abs(Math.round(cfg.x))) % paints.length]), len = car.length || 9; car.group.position.set((cx + len / 2) * fx, 0.42, zs); car.group.rotation.y = Math.PI / 2; g.add(car.group); cars.push(car.group); cx += len + 1.0; });
    // a truck being loaded (the big yards)
    let rig = null;
    if (!cfg.small) {
      rig = buildSemi({ kind: cfg.id === 'vegas' ? 'diesel' : 'tesla', trailer: cfg.id === 'vegas' ? 'reefer' : 'van', lod: true, fixed: true, color: cfg.id === 'vegas' ? cfg.color : 0xf1f2f3, livery: { color: 0xf4f4f2, text: cfg.name.replace(' Freight Yard', '').toUpperCase() + ' FREIGHT', fg: '#' + cfg.color.toString(16).padStart(6, '0') } });
      root.add(rig.group);
      rig.place((s) => { const [wx, wz] = F((-10 + s) * fx, 3.4); return { x: wx, y: Y + 0.05, z: wz }; }, 12);
      block(-1.5 * fx, 3.4, 10.5, 1.5, 4.1);
    }
    return { cfg, group: g, Y, cars, rig, F };
  }

  // Pass Lane: a strip of asphalt laid on the ground along PASS_LANE
  function buildLane(Pts, half) {
    const pts = []; for (let i = 0; i < Pts.length - 1; i++) { const a = Pts[i], b = Pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    pts.push(Pts[Pts.length - 1]);
    const tile = GROUND_TILE.asphalt, c = new THREE.Color(0x63666c), pos = [], uv = [], col = [], idx = [], P = [];
    pts.forEach(([x, z], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      for (const s of [-1, 1]) { const wx = x + nx * half * s, wz = z + nz * half * s; pos.push(wx, meshHeightAt(wx, wz) + 0.09, wz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
      addRoadClear(x, z, half + 1.5);
      if (i % 4 === 2) P.push({ geo: B(0.12, 0.012, 1.6), color: 0xf2f2ee, x, y: meshHeightAt(x, z) + 0.11, z, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) });
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial('asphalt')); m.receiveShadow = true; root.add(m); root.add(new THREE.Mesh(mergeParts(P), PART_MAT));
  }

  // ---- what the yard's board says: what it is for, and where today's rail freight is ----
  function words(id) {
    const y = YARDS.find((q) => q.id === id), T = now(), D = Math.floor(T / 24);
    let live = '';
    if (y.rail.length) {
      const s = chain.ship(y.rail[0], D), what = y.rail.map((m) => MATERIALS[m].name.toLowerCase()).join(', ');
      live = T < s.leaveDock ? `\nToday's train (${what}) has not left the Galveston dock yet${s.late ? `: the ${s.name} is late (${s.why})` : ''}. It leaves at ${fmtHour(s.leaveDock)}.`
        : T < s.atWorks ? `\nToday's train (${what}) is on the rails now and is unloaded here by ${fmtHour(s.atWorks)}.` : `\nToday's train (${what}) is in and unloaded. The trucks have taken it to the works.`;
    }
    return `🚂 ${y.title}\nThis yard serves ${y.works}, by ${y.road}. Trucks bring ${y.sends} here to go by rail.${live}`;
  }
  function placeCars(T) {
    const D = Math.floor(T / 24);
    for (const y of yards) {
      let busy = false;
      for (const d of [D - 1, D]) { if (d < 0 || !y.cfg.rail.length) continue; const s = chain.ship(y.cfg.rail[0], d); if (T >= s.leaveDock + (s.atWorks - s.leaveDock) * 0.6 && T < s.atWorks + 2) busy = true; }
      // (the cut on the siding always stands there now: cars do not pop in or out. The freight that comes and goes is the
      //  real train on the main line, freighttrains.js)
      y.busy = busy; y.cars.forEach((c) => { c.visible = true; });
    }
  }

  let laneBuilt = false, t = 9;
  function update(dt, px, pz) {
    for (const cfg of YARDS) {
      if (yards.some((y) => y.cfg === cfg)) continue;
      if (Math.hypot(px - cfg.x, pz - cfg.z) < 700) { yards.push(buildYard(cfg)); t = 9; }
    }
    if (!laneBuilt && Math.hypot(px + 1170, pz - 1450) < 700) { laneBuilt = true; buildLane(PASS_LANE, 2.5); }
    t += dt; if (t > 2) { t = 0; placeCars(now()); }
  }
  const near = (x, z) => amenities.filter((a) => Math.abs(a.x - x) < 60 && Math.abs(a.z - z) < 60);
  const places = YARDS.map((y) => ({ name: y.name, state: '🚂 rail freight for ' + y.works, x: y.x - y.q[0] * 3, z: y.z - y.q[1] * 3 }));
  const teleports = () => places.map((p) => ({ name: p.name, state: p.state }));
  function teleport(name, spawn) { const p = places.find((q) => q.name === name); if (!p) return false; spawn(p.x, p.z); return true; }
  return { update, near, teleports, teleport, places, yards, words, buildAll: () => { for (const cfg of YARDS) if (!yards.some((y) => y.cfg === cfg)) yards.push(buildYard(cfg)); },
    state: () => yards.map((y) => [y.cfg.id, +y.Y.toFixed(2), y.cars.filter((c) => c.visible).length]) };
}
