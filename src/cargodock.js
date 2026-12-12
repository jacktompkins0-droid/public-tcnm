// cargodock.js — the GALVESTON CARGO DOCK: where every material in the game comes ashore (supply chain, stage 2).
//
// The shore here stands 10 m above the Gulf, so the quay is a wharf on piles along it (x 3388..3416, z 1588..1808) with
// three berths and a ship-to-shore crane at each. Behind it, on a levelled yard (x 3234..3388, z 1592..1790, 10.4 m):
// the gate and its board, the truck park, a plot for each material, the dock office and the railway siding where the
// freight for the rail-served works is loaded. Everything that moves is placed from the supply chain's clock
// (supplychain.js): the eight ships sail in, lie alongside for two and a half game hours and sail again; the cranes
// work while a ship is alongside; and for every load that goes on by road two 18-wheelers leave their bays, load under
// the crane, drive the Port Freeway to the works, unload and come back.
//
//   createCargoDock({ scene, chain, now, toast }) -> { update(dt, px, pz), near(x, z), teleports(), teleport(name, spawn),
//                                                       checkClear(), state(), ships, trucks, paths }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, meshHeightAt } from './world.js';
import { groundMaterial, GROUND_TILE, buildBlock } from './gfx/city.js';
import { addLamp } from './gfx/nightlights.js';
import { sign } from './terminal.js';
import { buildGantryCrane } from './gfx/crane.js';
import { buildCargoShip } from './gfx/cargoship.js';
import { buildSemi } from './gfx/semitruck.js';
import { buildBoxcar, buildTankCar, buildGondola } from './freightcars.js';
import { makePath } from './baggage.js';
import * as ROUTE from './route.js';
import { SHIPS, SHIP_IDS, MATERIALS, MATERIAL_IDS, HOURS, fmtHour, fmtWhen } from './supplychain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const css = (n) => '#' + n.toString(16).padStart(6, '0');
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const HOME_Y = 5.0 + 0.09;                                   // the Houston depot's paving (supplyworks.js SUPPLY_G) and a tyre's worth
const SEC_PER_HOUR = 320;                                    // one game hour, in seconds of play (1 game minute = 5.33 s)

// ---- where everything is ----
export const DOCK = { y: 10.4, x0: 3234, x1: 3388, z0: 1592, z1: 1790, sea: -1.0, wharf: { x0: 3386, x1: 3416, z0: 1588, z1: 1808 } };
const BERTH_Z = [1626, 1698, 1770], CRANE_X = 3409.5, SHIP_X = 3423.4, LANE_X = 3452;
const SLOT_X = (i) => 3277 + i * 4.2, SLOT_Z = 1636.2;      // the truck park: twelve drive-through bays, kingpin here, nose to the north
const PLOT = (i) => ({ x: 3293 + (i % 3) * 35, z: 1686 + Math.floor(i / 3) * 25 });      // the material plots, 30 x 22 m each
// the Port Freeway's centre line (the roads thread's FREIGHT_ROAD, route.js): south to north here
const FREEWAY = (ROUTE.FREIGHT_ROAD || [[3108, 1098], [3108, 1250], [3108, 1395], [3122, 1418], [3180, 1477], [3232, 1530], [3234, 1588]]).slice().reverse();
const RIGHT_LANE = ROUTE.RIGHT_LANE || 7.775;
// a line d metres to the right of a polyline (in the direction it is given)
function sideLine(P, d) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    return [p[0] - dz * d, p[1] + dx * d];
  });
}
const between = (P, zHi, zLo) => P.filter((p) => p[1] <= zHi && p[1] >= zLo);
const NB = sideLine(FREEWAY, RIGHT_LANE), SB = sideLine(FREEWAY, -RIGHT_LANE).reverse();      // northbound (east side), southbound (west side, north to south)
const xAt = (P, z) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; if ((a[1] - z) * (b[1] - z) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (a[1] - z) / (a[1] - b[1]); } return P[P.length - 1][0]; };

// ---- the trucks' home: the Houston Truck Depot, south of Works Street (the owner, 9 Dec 2026: "the home for unused
// trucks to be Houston"). Ten drive-through bays, nose to the north; in from Works Street down the east lane, out of the
// bay's north end straight onto the street. supplyworks.js paves and marks it from these numbers.
// (it stops short to the south-west: the loop railway passes there, and the ground is only level 44 m from the rails)
export const TRUCK_DEPOT = { x0: 3033, x1: 3085.5, z0: 1266, z1: 1305.6, bays: 10, bayX: (k) => 3039 + k * 4, kingZ: 1281, laneX: 3083, laneZ: 1303 };
// ---- the round trip of one truck: Houston depot -> the dock's crane -> the works -> the depot. to: 'Houston' | 'Bayport' ----
// home: the truck's bay at the depot (0..9); slot: the dock bay it drives through on its way to the crane
function tripPath(slot, to, home = slot) {
  const xs = SLOT_X(slot), xh = TRUCK_DEPOT.bayX(home), W = (x, z, r) => ({ x, z, r });
  const zT = 1257, zB = 1263;                                 // Works Street: its north (westbound) and south (eastbound) lanes
  // out of the bay onto Works Street, right onto the freeway's southbound lanes, in at the dock's gate, through the dock bay to the crane lane, out of the gate
  const out = [W(xh, TRUCK_DEPOT.kingZ), W(xh, zB, 7), W(xAt(SB, zB), zB, 7), ...between(SB, 1575, zB + 16).sort((a, b) => a[1] - b[1]).map((p) => W(p[0], p[1], 40)),
    W(SB[SB.length - 1][0], 1582), W(3241.5, 1602, 14), W(3241.5, 1662, 8), W(xs, 1662, 6), W(xs, 1596.5, 7), W(CRANE_X, 1596.5, 9), W(CRANE_X, 1784, 9), W(3262, 1784, 9), W(3262, 1648, 12), W(3248, 1628, 10), W(3248, 1600), W(NB[0][0], 1582, 20)];      // (the bend clears the ships' board at x 3254.6 by 5 m)
  // home: off the northbound lanes into Works Street, round the receiving yard, east along the street, right into the depot's lane, round into the bay from the south
  const north = (zFrom) => [...between(NB.slice(1), zFrom, zT + 16).map((p) => W(p[0], p[1], 40)), W(xAt(NB, zT), zT, 10), W(3062, zT, 6.5), W(3062, 1240, 6.5), W(3049, 1240, 6.5), W(3049, zB, 6.5)];      // (the loop keeps 2.5 m off the trucks that stand in the yard)
  const back = [W(TRUCK_DEPOT.laneX, zB, 7), W(TRUCK_DEPOT.laneX, TRUCK_DEPOT.laneZ, 7), W(xh, TRUCK_DEPOT.laneZ, 6), W(xh, TRUCK_DEPOT.kingZ)];
  let mid;
  if (to === 'Bayport') {
    // off the northbound lanes onto the kitchens' own road (Kitchen Road, route.js SUPPLY_ROADS.bayport: east along its
    // south side, round the end, back along its north side), then right onto the northbound lanes again and home
    mid = [W(xAt(NB, 1556), 1556, 16), W(xAt(NB, 1524), 1524, 9), W(3248, 1512, 9), W(3333, 1512, 4.9), W(3333, 1502, 4.9), W(xAt(NB, 1502), 1502, 9), ...north(1492)];
  } else {
    // up the freeway to Works Street and round the receiving yard
    mid = north(1575);
  }
  const path = makePath([...out, ...mid, ...back]);
  // (sNear gives the nearest corner of the path: the crane lane's first is at z 1605.5; the kingpin stops 7 m past the berth's middle, the trailer under the crane)
  const stop = to === 'Bayport' ? path.sNear(3306, 1502) : path.sNear(3055.5, 1240);
  return { path, to, sCrane: (b) => path.sNear(CRANE_X, 1602) + (BERTH_Z[b] - 1605.5) + 7, sStop: stop };
}

export function createCargoDock(env) {
  const { scene, chain } = env, toast = (m, t) => env.toast && env.toast(m, t);
  const Y = DOCK.y, Wf = DOCK.wharf, foot = [], amenities = [];
  const block = (x, z, hx, hz, top, name) => { addBlocker(x, z, 0, hx, hz, Y + top); if (name) foot.push([name, x - hx, z - hz, x + hx, z + hz]); };
  const root = new THREE.Group(); scene.add(root);

  // ------------------------------------------------------------------ the ground: yard, lanes, wharf
  {
    const quad = (ax, az, bx, bz, kind, lift, tint) => {
      const tile = GROUND_TILE[kind], c = new THREE.Color(tint), pos = [], uv = [], col = [];
      for (const [wx, wz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) { pos.push(wx, Y + lift, wz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
      const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; root.add(m);
    };
    quad(DOCK.x0, DOCK.z0, DOCK.x1, DOCK.z1, 'asphalt', 0.05, 0x595c62);
    const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y: Y + y, z, ...r });
    // the wharf: a concrete deck on a sheet-pile face, a yellow edge, fenders, bollards, the crane rails
    const wx = (Wf.x0 + Wf.x1) / 2, wz = (Wf.z0 + Wf.z1) / 2, wl = Wf.z1 - Wf.z0, ww = Wf.x1 - Wf.x0;
    add(B(ww, 1.2, wl), 0xb4b3ad, wx, -0.57, wz);
    add(B(0.5, 13, wl), 0x6a6e73, Wf.x1 - 0.25, -6.6, wz);                         // the face, down into the water
    for (const z of [Wf.z0 + 0.25, Wf.z1 - 0.25]) add(B(ww, 13, 0.5), 0x6a6e73, wx, -6.6, z);
    for (let z = Wf.z0 + 1.5; z < Wf.z1; z += 3) add(B(0.12, 12.4, 1.2), 0x5b5f64, Wf.x1 + 0.04, -6.4, z);      // the sheet piles' ribs
    add(B(0.5, 0.35, wl), 0xe2b21c, Wf.x1 - 0.3, 0.2, wz);
    for (let z = Wf.z0 + 8; z < Wf.z1 - 4; z += 12) { add(CY(0.75, 0.75, 2.6, 16), 0x17181a, Wf.x1 + 0.5, -2.4, z); add(B(0.3, 0.3, 0.3), 0x3a3d42, Wf.x1 + 0.1, -0.9, z); }
    for (let z = Wf.z0 + 14; z < Wf.z1 - 6; z += 18) { add(CY(0.28, 0.36, 0.7, 14), 0x2a2c30, Wf.x1 - 1.3, 0.4, z); add(CY(0.42, 0.28, 0.2, 14), 0x2a2c30, Wf.x1 - 1.3, 0.8, z); }
    for (const s of [-5, 5]) add(B(0.24, 0.1, wl - 8), 0xb9bdc2, CRANE_X + s, 0.08, wz);
    // lane lines: the way in, the bays, the loop
    const line = (x0, z0, x1, z1, color = 0xf2f2ee, w = 0.14) => add(B(Math.abs(x1 - x0) + w, 0.012, Math.abs(z1 - z0) + w), color, (x0 + x1) / 2, 0.065, (z0 + z1) / 2);
    line(3244, 1592, 3244, 1626, 0xe7c63e); line(3270, 1593.2, 3396, 1593.2); line(3270, 1600, 3396, 1600); line(3270, 1658, 3334, 1658, 0xe7c63e); line(3258, 1632, 3258, 1780); line(3266, 1668, 3266, 1780);
    for (let i = 0; i <= 12; i++) line(SLOT_X(i) - 2.1, 1627, SLOT_X(i) - 2.1, 1652);
    line(3270, 1780, 3384, 1780); line(3270, 1788, 3384, 1788);
    for (let z = 1616; z < 1784; z += 12) add(B(0.14, 0.012, 5), 0xe7c63e, CRANE_X, 0.072, z);
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.receiveShadow = true; m.castShadow = true; root.add(m);
    addWalkable(wx, wz, 0, ww / 2, wl / 2, Y + 0.03);
    block(Wf.x1 - 0.3, wz, 0.3, wl / 2, 0.6, 'wharf edge');
  }

  // ------------------------------------------------------------------ the gate, the board, the office, the lights
  const board = { c: document.createElement('canvas'), t: 99 }; board.c.width = 1024; board.c.height = 640; board.tex = new THREE.CanvasTexture(board.c); board.tex.colorSpace = THREE.SRGBColorSpace;
  {
    const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y: Y + y, z, ...r });
    // a gantry over both lanes with the dock's name, the booth between them, the two barriers (they stand open: the dock never shuts)
    for (const x of [3235.5, 3252.5]) { add(B(0.5, 6.4, 0.5), 0x3d4349, x, 3.2, 1598); block(x, 1598, 0.3, 0.3, 6.4, 'gantry post'); }
    add(B(17.5, 1.7, 0.4), 0x1f4e79, 3244, 6.3, 1598);
    add(B(2.2, 2.7, 3.0), 0xe9e7e0, 3244, 1.35, 1604); add(B(2.25, 0.9, 3.05), 0x1c2733, 3244, 1.75, 1604); add(B(2.7, 0.16, 3.5), 0x3d4349, 3244, 2.78, 1604); block(3244, 1604, 1.1, 1.5, 2.8, 'gate booth');
    for (const [x, s] of [[3242.4, -1], [3245.6, 1]]) { add(B(0.3, 1.1, 0.3), 0xe2b21c, x, 0.55, 1600.6); add(B(0.12, 3.6, 0.12), 0xf4f4f2, x + s * 0.2, 2.8, 1600.6, { rz: s * 0.12 }); }
    // the ships' board beside the way in
    for (const z of [1612.2, 1619.8]) add(B(0.3, 5.6, 0.3), 0x3d4349, 3254.6, 2.8, z); add(B(0.3, 4.9, 8.2), 0x16181b, 3254.6, 3.9, 1616); block(3254.6, 1616, 0.25, 4.1, 6.4, 'ships board');
    // high lamp masts
    for (const [x, z] of [[3270, 1622], [3336, 1622], [3384, 1622], [3270, 1700], [3384, 1700], [3270, 1776], [3336, 1776], [3384, 1776]]) {
      add(CY(0.16, 0.26, 18, 12), 0x5b6068, x, 9, z); add(CY(1.1, 1.1, 0.25, 16), 0x5b6068, x, 18, z); for (let k = 0; k < 4; k++) add(B(0.7, 0.2, 0.4), 0xfff6e0, x + Math.cos(k * 1.571) * 1.0, 17.8, z + Math.sin(k * 1.571) * 1.0, { ry: -k * 1.571 });
      addLamp(x, Y + 17.5, z, { ground: Y + 0.1, radius: 30 }); block(x, z, 0.3, 0.3, 18, null);
    }
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; root.add(m);
    sign(root, 'GALVESTON CARGO DOCK', '#1f4e79', '#ffffff', 16.5, 1.4, 3244, Y + 6.3, 1597.78, Math.PI, { px: 2048 });
    sign(root, 'GALVESTON CARGO DOCK', '#1f4e79', '#ffffff', 16.5, 1.4, 3244, Y + 6.3, 1598.22, 0, { px: 2048 });
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 4.6), new THREE.MeshBasicMaterial({ map: board.tex, toneMapped: false })); bm.position.set(3254.42, Y + 3.9, 1616); bm.rotation.y = -Math.PI / 2; root.add(bm);
    amenities.push({ x: 3252.6, z: 1616, y: Y, r: 5, label: '📋 Press E — read the ships\' board', use: () => toast(boardWords(), 12000) });
    // the dock office: two storeys of brick, east of the truck park
    const off = buildBlock({ w: 26, d: 12, h: 7.2, style: 'brick', tint: 0xd9c7b4, seed: 4411 }); off.position.set(3352, Y, 1640); root.add(off); block(3352, 1640, 13, 6, 7.9, 'office');
    sign(root, 'PORT OF GALVESTON · CARGO OFFICE', '#1f4e79', '#ffffff', 14, 0.8, 3352, Y + 6.2, 1633.9, Math.PI, { px: 2048 });
    amenities.push({ x: 3352, z: 1632.6, y: Y, r: 3.2, label: '💬 Press E — ask at the cargo office', use: () => toast(officeWords(), 11000) });
  }

  // ------------------------------------------------------------------ the material plots
  // each: a painted box on the ground, a name board, stacks of containers in the material's colour. `base` is the
  // dock's own stock (gone while the works are short of it: it has all been sent on), `load` what the ship just landed.
  const plots = MATERIAL_IDS.map((m, i) => {
    const M = MATERIALS[m], p = PLOT(i), rnd = mulberry32(i * 131 + 7), tint = new THREE.Color(M.color).lerp(new THREE.Color(0x7a7f86), 0.25);
    const stack = (n0, n1, seed) => { const P = [], r = mulberry32(seed); for (let k = n0; k < n1; k++) { const cx = p.x - 9.2 + (k % 4) * 6.4, cz = p.z - 5.2 + Math.floor(k / 4) * 3.2, h = 1 + Math.floor(r() * 2.4); for (let t = 0; t < h; t++) { const c = tint.clone().multiplyScalar(0.82 + r() * 0.3); P.push({ geo: B(6.06, 2.59, 2.44), color: c.getHex(), x: cx, y: Y + 0.06 + 1.3 + t * 2.6, z: cz }); P.push({ geo: B(0.06, 2.3, 2.2), color: 0x8a9098, x: cx + 3.04, y: Y + 0.06 + 1.3 + t * 2.6, z: cz }); } } const mm = new THREE.Mesh(mergeParts(P), PART_MAT); mm.castShadow = true; root.add(mm); return mm; };
    const base = stack(0, 8, i * 17 + 3), load = stack(8, 16, i * 29 + 5); load.visible = false;
    block(p.x, p.z - 3.6, 12.3, 3.0, 8, 'stack ' + m); block(p.x, p.z + 2.8, 12.3, 3.0, 8, 'stack ' + m + ' 2');
    const P = []; for (const [w, d, x, z] of [[30, 0.16, 0, -10.6], [30, 0.16, 0, 10.6], [0.16, 21.2, -15, 0], [0.16, 21.2, 15, 0]]) P.push({ geo: B(w, 0.012, d), color: 0xe7c63e, x: p.x + x, y: Y + 0.065, z: p.z + z });
    for (const s of [-1, 1]) P.push({ geo: B(0.14, 2.6, 0.14), color: 0x3d4349, x: p.x + s * 2.6, y: Y + 1.3, z: p.z + 9.6 });
    P.push({ geo: B(5.6, 1.5, 0.12), color: 0x16181b, x: p.x, y: Y + 2.2, z: p.z + 9.6 });
    root.add(new THREE.Mesh(mergeParts(P), PART_MAT)); block(p.x, p.z + 9.6, 2.8, 0.15, 3, null);
    sign(root, `${M.emoji} ${M.name.toUpperCase()}`, css(M.color), M.color > 0x808080 && (M.color & 0xff00) > 0x8000 ? '#16181b' : '#ffffff', 5.4, 0.8, p.x, Y + 2.5, p.z + 9.68, 0, { px: 1024 });
    sign(root, `${M.ship} · to ${M.to} by ${M.haul === 'train' ? 'rail' : M.haul === 'tesla' ? 'Volt Motors Semi' : 'diesel truck'}`, '#16181b', '#e8eaec', 5.4, 0.42, p.x, Y + 1.82, p.z + 9.68, 0, { px: 1024 });
    amenities.push({ x: p.x, z: p.z + 10.6, y: Y, r: 3, get label() { return `${M.emoji} Press E — ${M.name}`; }, use: () => toast(plotWords(m), 10000) });
    void rnd;
    return { m, base, load, x: p.x, z: p.z };
  });

  // ------------------------------------------------------------------ the railway siding (west side): where rail freight is loaded
  const siding = { x: 3251, z0: 1672, z1: 1786, cars: [] };
  {
    const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y: Y + y, z, ...r });
    const L = siding.z1 - siding.z0, zc = (siding.z0 + siding.z1) / 2;
    add(B(3.4, 0.16, L), 0x6b665e, siding.x, 0.1, zc);                                                        // ballast
    for (let z = siding.z0 + 0.4; z < siding.z1; z += 0.62) add(B(2.6, 0.14, 0.24), 0x4a3b2c, siding.x, 0.2, z);
    for (const s of [-0.7175, 0.7175]) add(B(0.07, 0.15, L), 0x8d9197, siding.x + s, 0.34, zc);
    add(B(2.8, 1.3, 0.5), 0xb3261e, siding.x, 0.95, siding.z0 - 0.4); add(B(0.3, 0.3, 0.6), 0x23262b, siding.x - 0.9, 1.3, siding.z0 - 0.1); add(B(0.3, 0.3, 0.6), 0x23262b, siding.x + 0.9, 1.3, siding.z0 - 0.1);
    // the loading dock beside it, with a canopy
    add(B(3.0, 1.15, L - 24), 0xa9aaa6, siding.x - 4.3, 0.6, zc); for (let z = siding.z0 + 16; z < siding.z1 - 14; z += 9) { add(B(0.2, 4.2, 0.2), 0x3d4349, siding.x - 5.4, 3.2, z); } add(B(4.4, 0.16, L - 26), 0x2e7d5b, siding.x - 4.0, 5.3, zc);
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m);
    block(siding.x - 4.3, zc, 1.5, (L - 24) / 2, 1.2, 'rail dock'); addWalkable(siding.x - 4.3, zc, 0, 1.5, (L - 24) / 2, Y + 1.18);
    sign(root, 'RAIL FREIGHT · steel to Houston · candy ingredients to Las Vegas', '#2e7d5b', '#ffffff', 22, 0.8, siding.x - 1.75, Y + 4.7, zc, Math.PI / 2, { px: 2048 });
    amenities.push({ x: siding.x + 2.6, z: zc, y: Y, r: 5, label: '🚂 Press E — the rail siding', use: () => toast(railWords(), 10000) });
    block(siding.x, zc, 1.7, L / 2, 0.5, 'siding');
  }

  // ------------------------------------------------------------------ built when you come near: cranes, ships, trucks, the train
  let built = false; const cranes = [], ships = {}, trucks = [];
  const HAUL = { cotton: ['tesla', 'container', 0x1f4e79, 'GULF LINES'], paper: ['tesla', 'container', 0x2e7d5b, 'PAPER CRANE CO'], plastic: ['tesla', 'container', 0xd6a21c, 'BRIGHT BRICK'], rubber: ['diesel', 'van', 0x23262b, 'BLACK PEARL TYRE'], food: ['diesel', 'reefer', 0x7a4a8c, 'GOLDEN HARVEST'] };
  const ROAD_MATS = Object.keys(HAUL);
  function build() {
    built = true;
    BERTH_Z.forEach((z, i) => {
      const c = buildGantryCrane(); c.group.position.set(CRANE_X, Y + 0.08, z); c.group.rotation.y = Math.PI; root.add(c.group); c.pose(0, -5); cranes.push({ c, z, t: i * 7 });
    });
    SHIP_IDS.forEach((id, i) => {
      const S = SHIPS[id], kind = ['weaver', 'crane', 'brick', 'pearl'].includes(id) ? 'container' : 'bulk';
      const s = buildCargoShip({ hull: S.hull, name: S.name, kind, seed: i + 3 }); s.group.visible = false; s.group.position.y = DOCK.sea; root.add(s.group); ships[id] = { ...s, id, berth: -1, phase: '' };
    });
    ROAD_MATS.forEach((m, i) => { for (let n = 0; n < 2; n++) {
      const [kind, trailer, color, text] = HAUL[m], slot = i * 2 + n + (i * 2 + n > 5 ? 1 : 0);
      const rig = buildSemi({ kind, trailer, lod: true, color: kind === 'diesel' ? color : 0xf1f2f3, accent: 0xf2f2f2, livery: trailer === 'container' ? { color, text, fg: '#ffffff', bg: css(color) } : { color: 0xf4f4f2, text, fg: css(color), stripe: css(color) } });
      root.add(rig.group); const trip = tripPath(slot, m === 'food' ? 'Bayport' : 'Houston', i * 2 + n);
      trucks.push({ m, n, rig, trip, slot, s: 0, where: 'bay' });
    } });
    // the cut of cars that stands at the siding while rail freight is loading: a switcher's worth of boxcars, tanks and gondolas
    let z = siding.z0 + 9;
    for (const [mk, col] of [[buildBoxcar, 0x7a3b2e], [buildTankCar, 0x1b1d21], [buildGondola, 0x3d4a5c], [buildBoxcar, 0x2e5b7a], [buildTankCar, 0xd9d9d6], [buildGondola, 0x5a3320]]) {
      const car = mk(col), L = car.length || 15; car.group.position.set(siding.x, Y + 0.42, z + L / 2); root.add(car.group); car.group.visible = false; siding.cars.push(car.group); z += L + 1.0;
    }
  }
  for (const z of BERTH_Z) for (const sx of [-5, 5]) for (const sz of [-7, 7]) block(CRANE_X + sx, z + sz, 0.8, 1.7, 26, 'crane leg');

  // ------------------------------------------------------------------ the ships: placed from the chain's clock
  const _o = { x: 0, z: 0, h: 0 }, lanes = {};
  function lane(b, dir) {
    const k = b + dir; if (lanes[k]) return lanes[k];
    const zb = BERTH_Z[b];
    return (lanes[k] = dir === 'in' ? makePath([{ x: 4150, z: zb + 150 }, { x: LANE_X, z: zb + 150, r: 95 }, { x: LANE_X, z: zb }])
      : makePath([{ x: LANE_X, z: zb }, { x: LANE_X, z: zb - 160, r: 95 }, { x: 4150, z: zb - 160 }]));
  }
  // which berth: on-time ships take the north and the middle berth in turn; a late ship comes to the south berth
  const berthOf = (s) => (s.late ? 2 : SHIP_IDS.indexOf(s.id) % 2);
  function placeShips(T) {
    const seen = {};
    for (const s of chain.ships(T)) {
      const S = ships[s.id]; if (!S || seen[s.id]) continue; seen[s.id] = true;
      const b = berthOf(s), g = S.group; S.berth = b; S.phase = s.phase; S.info = s; g.visible = true;
      if (s.phase === 'berthed') { g.position.set(SHIP_X, DOCK.sea, BERTH_Z[b]); g.rotation.y = Math.PI; }
      else {
        const p = lane(b, s.phase === 'coming' ? 'in' : 'out'), SIDLE = 0.16;
        // alongside the last (or first) part of the time she moves sideways between the lane and the berth, as the tugs push
        const run = s.phase === 'coming' ? Math.min(1, s.k / (1 - SIDLE)) : Math.max(0, (s.k - SIDLE) / (1 - SIDLE)), side = s.phase === 'coming' ? ease((s.k - (1 - SIDLE)) / SIDLE) : 1 - ease(s.k / SIDLE);
        p.at(p.L * (s.phase === 'coming' ? 1 - Math.pow(1 - run, 1.6) : Math.pow(run, 1.6)), _o);
        g.position.set(_o.x + (SHIP_X - LANE_X) * (run >= 1 || run <= 0 ? side : 0), DOCK.sea, _o.z); g.rotation.y = _o.h;
      }
    }
    for (const id of SHIP_IDS) if (!seen[id] && ships[id]) { ships[id].group.visible = false; ships[id].phase = ''; ships[id].berth = -1; }
  }
  // the crane at berth b lifts boxes from the ship to the lane while a ship lies there
  function workCranes(dt) {
    for (let b = 0; b < cranes.length; b++) {
      const K = cranes[b], busy = Object.values(ships).some((s) => s.phase === 'berthed' && s.berth === b), CYC = 26, ph0 = (K.t % CYC) / CYC;
      if (busy || ph0 > 0.02) K.t += dt; else { K.c.pose(0, -5); K.c.update(K.t); continue; }
      const ph = (K.t % CYC) / CYC, n = Math.floor(K.t / CYC), XS = -(SHIP_X - CRANE_X), HI = -5, LS = -17.6, LQ = -20.4;
      let x, y, box = n;
      if (ph < 0.2) { x = XS * ease(ph / 0.2); y = HI; box = -1; }
      else if (ph < 0.32) { x = XS; y = HI + (LS - HI) * ease((ph - 0.2) / 0.12); box = -1; }
      else if (ph < 0.36) { x = XS; y = LS; }
      else if (ph < 0.48) { x = XS; y = LS + (HI - LS) * ease((ph - 0.36) / 0.12); }
      else if (ph < 0.7) { x = XS * (1 - ease((ph - 0.48) / 0.22)); y = HI; }
      else if (ph < 0.84) { x = 0; y = HI + (LQ - HI) * ease((ph - 0.7) / 0.14); }
      else if (ph < 0.88) { x = 0; y = LQ; box = -1; }
      else { x = 0; y = LQ + (HI - LQ) * ease((ph - 0.88) / 0.12); box = -1; }
      K.c.pose(x, y, box); K.c.update(K.t);
    }
  }

  // ------------------------------------------------------------------ the trucks: two round trips for every load that goes by road
  const V = 11, LOAD_S = 30, UNLOAD_S = 25, GAP_S = 95;
  const HD = TRUCK_DEPOT, yAt = (x, z) => (x > DOCK.x0 && x < Wf.x1 && z > DOCK.z0 && z < Wf.z1 ? Y + 0.08 : x > HD.x0 && x < HD.x1 && z > HD.z0 - 14 && z < HD.z1 ? HOME_Y : meshHeightAt(x, z) + 0.1);
  const _a = { x: 0, z: 0, h: 0 };
  function placeTrucks(T) {
    const tSec = T * SEC_PER_HOUR, D = Math.floor(T / 24);
    for (const tr of trucks) {
      const p = tr.trip.path; let s = 0, where = 'bay';
      for (const d of [D - 1, D, D + 1]) {
        if (d < 0) continue;
        const sh = chain.ship(tr.m, d), b = berthOf(sh), sC = tr.trip.sCrane(b), sS = tr.trip.sStop;
        const t1 = sC / V, t2 = (sS - sC) / V, t3 = (p.L - sS) / V;
        // the first truck's box is on as the load "leaves the dock"; the second follows GAP_S behind
        const tau = tSec - (sh.leaveDock * SEC_PER_HOUR - t1 - LOAD_S + tr.n * GAP_S);
        if (tau < 0 || tau > t1 + LOAD_S + t2 + UNLOAD_S + t3) continue;
        if (tau < t1) { s = sC * ease(tau / t1); where = 'to the crane'; }
        else if (tau < t1 + LOAD_S) { s = sC; where = 'loading'; }
        else if (tau < t1 + LOAD_S + t2) { s = sC + (sS - sC) * ease((tau - t1 - LOAD_S) / t2); where = 'on the road'; }
        else if (tau < t1 + LOAD_S + t2 + UNLOAD_S) { s = sS; where = 'unloading'; }
        else { s = sS + (p.L - sS) * ease((tau - t1 - LOAD_S - t2 - UNLOAD_S) / t3); where = 'coming back'; }
        break;
      }
      tr.s = s; tr.where = where;
      tr.rig.place((q) => { p.at(q, _a); return { x: _a.x, y: yAt(_a.x, _a.z), z: _a.z }; }, s);
    }
  }
  // the plots and the siding follow the clock too
  function placeStock(T) {
    for (const pl of plots) {
      const dry = chain.shortage(pl.m, T, 'works'), D = Math.floor(T / 24); let landed = false;
      for (const d of [D - 1, D]) { if (d < 0) continue; const sh = chain.ship(pl.m, d); if (T >= sh.arr + 0.3 && T < sh.atWorks) landed = true; }
      pl.base.visible = !dry; pl.load.visible = landed;
    }
    const rail = built && chain.hauls(T).some((h) => h.mode === 'train' && h.k < 0.4);
    for (const c of siding.cars) c.visible = built;          // (the cut always stands at the siding: cars no longer pop in and out)
    void rail;
  }

  // ------------------------------------------------------------------ words
  const now = () => env.now();
  function shipLine(s, T) {
    const mats = MATERIAL_IDS.filter((m) => MATERIALS[m].shipId === s.id).map((m) => MATERIALS[m].name.toLowerCase()).join(', ');
    const st = T < s.arr - HOURS.approach ? (s.late ? `LATE (${s.why}), now due ${fmtWhen(s.arr, T)}` : `due ${fmtHour(s.arr)}`) : T < s.arr ? 'coming in now' : T < s.arr + HOURS.berth ? `alongside, sails ${fmtHour(s.arr + HOURS.berth)}` : 'unloaded and sailed';
    return { name: s.name, mats, st, late: s.late && T < s.arr };
  }
  function todays(T) { const D = Math.floor(T / 24), out = []; for (const id of SHIP_IDS) { const m = MATERIAL_IDS.find((q) => MATERIALS[q].shipId === id); const prev = D > 0 ? chain.ship(m, D - 1) : null; out.push(prev && T < prev.arr + HOURS.berth ? prev : chain.ship(m, D)); } return out; }
  const boardWords = () => { const T = now(); return `📋 Galveston cargo dock · day ${Math.floor(T / 24) + 1}, ${fmtHour(T)}\n` + todays(T).map((s) => { const l = shipLine(s, T); return `🚢 ${l.name} (${l.mats}): ${l.st}`; }).join('\n'); };
  const officeWords = () => { const T = now(), late = todays(T).filter((s) => s.late && T < s.arr); return late.length ? `💬 "We are waiting for the ${late[0].name}: ${late[0].why}. Until she is in and unloaded, the works are short of what she carries and the shops run out of it. She is due ${fmtWhen(late[0].arr, T)}."` : '💬 "Eight ships a day, every one on time today. Each ship lies alongside two and a half hours; the cranes land her load, then it goes on by Volt Motors Semi, diesel truck or freight train to the works that need it."'; };
  function plotWords(m) { const M = MATERIALS[m], T = now(), s = chain.shortage(m, T, 'works'); return s ? `${M.emoji} The ${M.name.toLowerCase()} plot is EMPTY: the ${s.name} is late (${s.why}) and docks ${fmtWhen(s.arr, T)}. Everything made of it waits for her.` : `${M.emoji} ${M.name}: landed from the ${M.ship} (due every day at ${fmtHour(M.due)}), then sent to ${M.to} by ${M.haul === 'train' ? 'freight train from the siding' : M.haul === 'tesla' ? 'Volt Motors Semi' : 'diesel truck'}.`; }
  const railWords = () => { const T = now(), h = chain.hauls(T).filter((q) => q.mode === 'train'); return h.length ? `🚂 Loading now: ${h.map((q) => MATERIALS[q.m].name.toLowerCase()).join(', ')} for ${[...new Set(h.map((q) => MATERIALS[q.m].to))].join(' and ')}.` : '🚂 The rail siding: steel goes to the Houston works by train, and sugar, corn syrup, cocoa, milk powder and fruit juice go all the way to the candy works near Las Vegas. Cars stand here while a train is loading.'; };
  function drawBoard() {
    const g = board.c.getContext('2d'), T = now(), rows = todays(T);
    g.fillStyle = '#0d1014'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#1f4e79'; g.fillRect(0, 0, 1024, 84);
    g.fillStyle = '#fff'; g.font = '700 46px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText('SHIPS TODAY', 26, 44); g.textAlign = 'right'; g.font = '600 34px "Segoe UI", Verdana, sans-serif'; g.fillText(`Day ${Math.floor(T / 24) + 1} · ${fmtHour(T)}`, 1000, 44); g.textAlign = 'left';
    rows.forEach((s, i) => { const l = shipLine(s, T), y = 100 + i * 66; g.fillStyle = i % 2 ? '#141920' : '#10141a'; g.fillRect(0, y, 1024, 66); g.fillStyle = css(SHIPS[s.id].hull); g.fillRect(0, y, 12, 66);
      g.fillStyle = '#f2f4f6'; g.font = '700 30px "Segoe UI", Verdana, sans-serif'; g.fillText(l.name, 28, y + 22); g.fillStyle = '#9aa4b0'; g.font = '500 22px "Segoe UI", Verdana, sans-serif'; g.fillText(l.mats, 28, y + 49);
      g.textAlign = 'right'; g.fillStyle = l.late ? '#ff5a4d' : /alongside|coming/.test(l.st) ? '#ffd23b' : /sailed/.test(l.st) ? '#7d8791' : '#6fe08a'; g.font = '700 26px "Segoe UI", Verdana, sans-serif'; g.fillText(l.st.length > 44 ? l.st.slice(0, 43) + '…' : l.st, 1000, y + 33); g.textAlign = 'left'; });
    board.tex.needsUpdate = true;
  }

  // ------------------------------------------------------------------ every frame
  let stockT = 9;
  function update(dt, px, pz) {
    const d = Math.hypot(px - 3330, pz - 1700), T = now();
    // the trucks go as far as Works Street: keep them going while you are anywhere along their road
    const along = px > 2900 && px < 3500 && pz > 1150 && pz < 1900;
    if (!built) { if (d < 1500 || along) build(); else return; }
    const show = d < 2200 || along; if (root.visible !== show) root.visible = show; if (!show) return;
    placeShips(T); placeTrucks(T);
    if (d < 700) workCranes(dt);
    stockT += dt; if (stockT > 2) { stockT = 0; placeStock(T); if (d < 400) drawBoard(); }
  }
  const near = (x, z) => (x > DOCK.x0 - 20 && x < Wf.x1 + 10 && z > DOCK.z0 - 20 && z < Wf.z1 + 10 ? amenities : []);
  const places = [{ name: 'Galveston Cargo Dock', state: '🚢 ships, cranes and 18-wheelers', x: 3262, z: 1622 }];
  const teleports = () => places.map((p) => ({ name: p.name, state: p.state }));
  function teleport(name, spawn) { const p = places.find((q) => q.name === name); if (!p) return false; spawn(p.x, p.z); return true; }
  function checkClear() { const bad = []; for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) { const a = foot[i], b = foot[j]; if (a[1] < b[3] - 0.02 && a[3] > b[1] + 0.02 && a[2] < b[4] - 0.02 && a[4] > b[2] + 0.02) bad.push(`${a[0]} / ${b[0]}`); } return bad; }
  return { update, near, teleports, teleport, places, checkClear, build: () => { if (!built) build(); }, ships, trucks, cranes, plots, siding, boardWords, tripPath, berthOf,
    state: () => ({ built, T: now(), ships: Object.values(ships).filter((s) => s.phase).map((s) => [s.id, s.phase, s.berth, +s.group.position.x.toFixed(1), +s.group.position.z.toFixed(1)]), trucks: trucks.map((t) => [t.m, t.n, t.where, Math.round(t.s)]) }) };
}
