// nystreets.js — what is on New York's streets: traffic, parked cars, street lights, signals, signs, hydrants,
// bins, trees and people.
//   planNyStreets()            (when the game loads) the lanes the traffic follows and the cars a player can take
//   drawNyStreets(root, plan)  (the first time the player comes near) everything you see. Returns update(dt).
// Traffic keeps to the right: each loop is one lane, 1.7 m from the middle of an ordinary street, and never
// crosses a boulevard's planted middle (where the subway ramp is). Cars park at the kerb of the 10 m streets.
import * as THREE from 'three';
import { DistrictBatch } from './nybatch.js';
import { addLamp } from './gfx/nightlights.js';
import { roadCarFleet, buildRoadCar, ROADCAR_COLORS } from './gfx/roadcar.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { npcBodyGeo, npcArmGeo, CHAR_MAT } from './gfx/human.js';
import { TrackTable } from './track.js';
import { addBlocker } from './world.js';
import { mulberry32, PART_MAT, wrap } from './util.js';
import { NY, GY, ROAD_Y, WALK_Y, EW, NS, SIDEWALK, crossings, onLand } from './nyplan.js';

const LANE = 1.7, PARK = 4.05;
// the corners of each traffic loop (local x, z), in driving order
const LOOPS = [
  { n: 6, pts: [[-198.3, -176.3], [144.7, -176.3], [144.7, 111.3], [-198.3, 111.3]] },      // round the city, clockwise
  { n: 6, pts: [[155.3, -179.7], [-201.7, -179.7], [-201.7, 114.7], [155.3, 114.7]] },      // …and the other way
  { n: 4, pts: [[-76.3, -5.7], [-76.3, -90.3], [77.3, -90.3], [77.3, -5.7]] },              // round the park
];
function loopPoints(corners) {
  const out = [], n = corners.length;
  for (let i = 0; i < n; i++) {
    const a = corners[i], b = corners[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, R = 6;
    const steps = Math.max(1, Math.round((len - 2 * R) / 18));
    for (let k = 0; k <= steps; k++) { const d = R + (len - 2 * R) * k / steps; out.push([NY.x + a[0] + ux * d, ROAD_Y, NY.z + a[1] + uz * d]); }
  }
  return out;
}

// kerbside parking places: [x, z, heading]. Streets 10 m wide and the boulevards; clear of the crossings.
function parkingPlaces() {
  const xs = crossings(), out = [];
  for (const e of EW) {
    if (e.hw < 5) continue;
    const cuts = xs.filter((c) => c.e === e).map((c) => [c.a.x - c.a.hw - 13, c.a.x + c.a.hw + 13]);
    for (let x = e.x0 + 6; x < e.x1 - 6; x += 6.4) if (!cuts.some(([a, b]) => x > a && x < b)) { out.push([x, e.z + PARK, Math.PI / 2]); out.push([x, e.z - PARK, -Math.PI / 2]); }
  }
  for (const a of NS) {
    if (a.hw < 5) continue;
    const cuts = xs.filter((c) => c.a === a).map((c) => [c.e.z - c.e.hw - 13, c.e.z + c.e.hw + 13]);
    const lat = a.median ? a.hw - 0.95 : PARK;
    for (let z = a.z0 + 6; z < a.z1 - 6; z += 6.4) if (!cuts.some(([p, q]) => z > p && z < q)) { out.push([a.x + lat, z, Math.PI]); out.push([a.x - lat, z, 0]); }
  }
  return out;
}

export function planNyStreets() {
  const roadTables = LOOPS.map((lp) => { const pts = loopPoints(lp.pts); return new TrackTable(pts, Math.max(512, pts.length * 8)); });
  const rng = mulberry32(40417);
  const places = parkingPlaces();
  // every third place is left empty; ten of the rest hold a car the player can drive away
  const taken = places.filter(() => rng() < 0.62);
  const DRIVE = [
    ['taxi', 0xf2c41a, 'a NYC yellow cab', -30, 111], ['taxi', 0xf2c41a, 'a Broadway taxi', 60, 111], ['taxi', 0xf2c41a, 'a Times Square cab', -110, 115],
    ['sedan', 0x3a7fd6, 'a NYC sedan', -100, -176], ['police', 0x1a2744, 'an NYPD cruiser', 100, -180], ['taxi', 0xf2c41a, 'a Harlem taxi', -20, -136],
    ['bus', 0x37c46a, 'an MTA bus', 139, 60], ['taxi', 0xf2c41a, 'an airport taxi', 20, 115], ['sedan', 0xe8e0d0, 'a white NYC car', -196, 20], ['taxi', 0xf2c41a, 'another yellow cab', 110, -140],
  ];
  const parkedCars = [], used = new Set();
  for (const [model, color, name, x, z] of DRIVE) {
    let best = -1, bd = 1e9;
    taken.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd && !used.has(i)) { bd = d; best = i; } });
    used.add(best);
    const p = taken[best];
    parkedCars.push({ anchor: [NY.x + p[0], NY.z + p[1]], y: ROAD_Y + 0.02, heading: p[2], model, color, name });
  }
  return { roadTables, parkedCars, parked: taken.filter((_, i) => !used.has(i)), rng };
}

const _pos = new THREE.Vector3(), _tan = new THREE.Vector3();
// ---- far things are not drawn --------------------------------------------------------------------
// People and cars at the kerb are detailed (a person is some 10,000 triangles, a car 5,000), and one mesh
// holding all of them was drawn whole, and again for each shadow map, wherever you stood: about two
// million triangles a frame. They now stand in districts. A district further from the player than its range is switched
// off, and one behind the camera is left out by the renderer's own test.
const DISTRICTS = [];
const districtOf = (x, z, size) => Math.floor((x + 400) / size) + ':' + Math.floor((z + 400) / size);
function district(objs, pts, range) {                         // pts: [x, z] in world metres
  let cx = 0, cz = 0, r = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length; cz /= pts.length;
  for (const [x, z] of pts) r = Math.max(r, Math.hypot(x - cx, z - cz));
  DISTRICTS.push({ objs, x: cx, z: cz, r, range, shown: true });
}
function showDistricts(eye) {
  for (const D of DISTRICTS) {
    const d = eye ? Math.hypot(eye.x - D.x, eye.z - D.z) - D.r : 0;
    const show = d < (D.shown ? D.range * 1.08 : D.range);    // comes back a little later than it went: no flicker
    if (show !== D.shown) { D.shown = show; for (const o of D.objs) o.visible = show; }
  }
}

export function drawNyStreets(root, plan, extra = {}) {
  DISTRICTS.length = 0;
  try { streetLife(root, extra); } catch (e) { console.error('New York: street life', e); }
  const rng = mulberry32(77031);
  // ---- cars standing at the kerb: one instanced fleet per body type ----
  const types = ['sedan', 'suv', 'electric', 'coupe', 'taxi', 'pickup', 'van'];
  const fleets = new Map();                                    // district + type -> the cars
  for (const [x, z, yaw] of plan.parked) {
    const t = types[Math.floor(rng() * rng() * types.length)], k = districtOf(x, z, 90) + '|' + t;
    if (!fleets.has(k)) fleets.set(k, []);
    fleets.get(k).push({ x: NY.x + x, y: ROAD_Y, z: NY.z + z, yaw: yaw + (rng() - 0.5) * 0.05, color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] });
  }
  for (const [k, list] of fleets) {
    const t = k.split('|')[1];
    try { const f = roadCarFleet(t, list); f.name = 'ny-parked-' + t; root.add(f); district([f], list.map((o) => [o.x, o.z]), 170); } catch (e) { console.warn('ny parked cars', t, e.message); }
  }
  for (const [x, z, yaw] of plan.parked) addBlocker(NY.x + x, NY.z + z, yaw, 0.95, 2.3, ROAD_Y + 1.4, GY - 0.5);

  // ---- traffic: yellow cabs mostly ----
  const traffic = plan.roadTables.map((table, k) => {
    const vehicles = [];
    for (let i = 0; i < LOOPS[k].n; i++) {
      const cab = rng() < 0.7;
      // (the lighter car, as at the kerb: the full one is 26,000 triangles and there are sixteen of these)
      const mesh = buildRoadCar({ type: cab ? 'taxi' : 'sedan', color: cab ? 0xf2c41a : ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)], static: true, lod: true });
      mesh.name = 'ny-traffic';
      root.add(mesh);
      vehicles.push({ mesh, s: ((i + rng() * 0.5) / LOOPS[k].n) * table.L, v: 8, baseSpeed: 8.5 + rng() * 2.5 });
    }
    return { table, vehicles };
  });
  const update = (dt, eye) => {
    showDistricts(eye);
    for (const road of traffic) {
      const L = road.table.L, vs = road.vehicles;
      for (const v of vs) {
        let gap = Infinity;
        for (const o of vs) if (o !== v) gap = Math.min(gap, wrap(o.s - v.s, L));
        const target = gap < 8 ? 0 : gap < 16 ? Math.min(v.baseSpeed, 3) : v.baseSpeed;
        v.v += (target - v.v) * Math.min(1, 1.4 * dt);
        if (target === 0 && v.v < 0.08) v.v = 0;
      }
      for (const v of vs) {
        v.s = wrap(v.s + v.v * dt, L);
        road.table.posAt(v.s, _pos); road.table.tanAt(v.s, _tan);
        v.mesh.position.set(_pos.x, _pos.y, _pos.z);
        v.mesh.rotation.y = Math.atan2(_tan.x, _tan.z);
      }
    }
  };
  update(0);
  return { update };
}

// =============================================================================================
// street life: lamps, signals with street-name blades, hydrants, bins, mailboxes, trees, people
// =============================================================================================
const wx = (x) => NY.x + x, wz = (z) => NY.z + z;
const POLE = new THREE.CylinderGeometry(0.62, 1, 1, 10).translate(0, 0.5, 0);
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 12).translate(0, 0.5, 0);
const DOME = new THREE.SphereGeometry(1, 12, 8);
// no street trees in front of the two stations: the fronts are what people come to see
const NO_TREES = [[-88, -82, 6, 64], [83, 89, 20, 76]];
const SPECS = [
  { shirt: 0x2f4f8f, pants: 0x2b2b33, skin: 0xe8b890, cap: 0x222222 },
  { shirt: 0xc0392b, pants: 0x3a3f4a, skin: 0x8d5a3a, cap: 0x1a1a1a },
  { shirt: 0xf0f0ea, pants: 0x1f2a44, skin: 0xf1c9a5, cap: 0x7a4a1e, outfit: 'dress', hair: 'long' },
  { shirt: 0x2e8b57, pants: 0x555048, skin: 0xc68e62, cap: 0x26324a, prop: 'suitcase' },
  { shirt: 0x15181c, pants: 0x15181c, skin: 0xe2b48c, cap: 0xb22222 },
  { shirt: 0xe3a21a, pants: 0x30343a, skin: 0x6e4428, cap: 0x2a2a2a, outfit: 'dress', hair: 'long' },
  { shirt: 0x7d5ba6, pants: 0x2b2b33, skin: 0xf0c8a0, cap: 0x3a2a1c, prop: 'camera' },
  { shirt: 0x9aa3ad, pants: 0x20242b, skin: 0xb07850, cap: 0x14336b },
];

function streetLife(root, { lines = [], holes = [], people = [] }) {
  const rng = mulberry32(51823);
  const B = new DistrictBatch();                             // by district, so what is behind you is not drawn
  const X = crossings();
  const box = (kind, w, h, d, x, y, z, color) => B.box(kind, w, h, d, wx(x), y, wz(z), { color });
  const rod = (kind, x, z, y0, y1, r, color, geo = ROUND) => B.geo(kind, geo, wx(x), y0, wz(z), { sx: r, sy: y1 - y0, sz: r, color });

  // ---- where nothing may stand: stair wells, station stairs, anything near a line that is not in tunnel ----
  const keep = holes.map(([x0, x1, z0, z1]) => [x0 - 0.9, x1 + 0.9, z0 - 0.9, z1 + 0.9]);
  const rails = [];
  for (const ln of lines) {
    for (const f of ln.frames || []) if (f.kind !== 'ug') rails.push([f.x - NY.x, f.z - NY.z, f.kind === 'el' ? 1 : 0]);
    for (const st of ln.stops || []) if (st.def.kind === 'el') {
      const a = st.F.P(0.5, 5.2), b = st.F.P(23, 8.5);
      keep.push([Math.min(a[0], b[0]) - NY.x, Math.max(a[0], b[0]) - NY.x, Math.min(a[1], b[1]) - NY.z, Math.max(a[1], b[1]) - NY.z]);
    }
  }
  const inRoad = (x, z) => EW.some((e) => x > e.x0 && x < e.x1 && Math.abs(z - e.z) < e.hw + 0.3) || NS.some((a) => z > a.z0 && z < a.z1 && Math.abs(x - a.x) < a.hw + 0.3);
  const nearX = (x, z, pad) => X.some((c) => Math.abs(x - c.x) < c.a.hw + pad && Math.abs(z - c.z) < c.e.hw + pad);
  const kept = (x, z) => keep.some((k) => x > k[0] && x < k[1] && z > k[2] && z < k[3]);
  const nearRail = (x, z, el, other) => rails.some((r) => { const d = Math.hypot(x - r[0], z - r[1]); return d < (r[2] ? el : other); });
  const ok = (x, z, pad = 4) => onLand(x, z) && !inRoad(x, z) && !nearX(x, z, pad) && !kept(x, z) && !nearRail(x, z, 7.3, 4.6);

  // ---- the kerb line of every sidewalk ----
  const runs = [];
  for (const e of EW) for (const s of [-1, 1]) runs.push({ ax: 'x', c: e.z + s * (e.hw + 0.9), a0: e.x0 + 2, a1: e.x1 - 2, s });
  for (const a of NS) for (const s of [-1, 1]) runs.push({ ax: 'z', c: a.x + s * (a.hw + 0.9), a0: a.z0 + 2, a1: a.z1 - 2, s });
  const at = (r, d, off = 0) => (r.ax === 'x' ? [d, r.c + r.s * off] : [r.c + r.s * off, d]);

  const grey = 0x7d8388;
  function lamp(x, z, r) {                                   // a cobra-head street light, its arm over the roadway
    rod('metal', x, z, WALK_Y, WALK_Y + 0.7, 0.2, grey, POLE);
    rod('metal', x, z, WALK_Y + 0.7, WALK_Y + 7.5, 0.085, grey, POLE);
    const dx = r.ax === 'z' ? -r.s : 0, dz = r.ax === 'x' ? -r.s : 0;
    box('metal', dx ? 2.5 : 0.09, 0.09, dz ? 2.5 : 0.09, x + dx * 1.2, WALK_Y + 7.55, z + dz * 1.2, grey);
    box('metal', dx ? 0.75 : 0.3, 0.15, dz ? 0.75 : 0.3, x + dx * 2.7, WALK_Y + 7.5, z + dz * 2.7, 0x5c6166);
    box('glow', dx ? 0.5 : 0.2, 0.05, dz ? 0.5 : 0.2, x + dx * 2.75, WALK_Y + 7.41, z + dz * 2.75, 0xf4ecd8);
    addLamp(wx(x + dx * 2.7), WALK_Y + 7.3, wz(z + dz * 2.7), { color: 0xffd9a8, radius: 12, floor: ROAD_Y });
    addBlocker(wx(x), wz(z), 0, 0.2, 0.2, WALK_Y + 3, GY - 0.5);
  }
  function hydrant(x, z) {
    rod('matte', x, z, WALK_Y, WALK_Y + 0.08, 0.17, 0x8e1d17); rod('matte', x, z, WALK_Y + 0.08, WALK_Y + 0.58, 0.115, 0xb5261e);
    rod('matte', x, z, WALK_Y + 0.58, WALK_Y + 0.64, 0.15, 0xb5261e);
    B.geo('matte', DOME, wx(x), WALK_Y + 0.64, wz(z), { sx: 0.12, sy: 0.12, sz: 0.12, color: 0xc9ccd0 });
    box('matte', 0.38, 0.11, 0.11, x, WALK_Y + 0.42, z, 0xc9ccd0); box('matte', 0.11, 0.13, 0.3, x, WALK_Y + 0.36, z, 0xc9ccd0);
    addBlocker(wx(x), wz(z), 0, 0.2, 0.2, WALK_Y + 0.7, GY - 0.5);
  }
  const trees = [];
  let k = 0;
  runs.forEach((r, ri) => {
    for (let d = r.a0 + (ri % 2) * 14 + 3; d < r.a1; d += 28) {
      const [x, z] = at(r, d);
      if (ok(x, z)) lamp(x, z, r);
      for (const dd of [9.3, 18.7]) {
        const [tx, tz] = at(r, d + dd + (rng() - 0.5) * 1.6, 0.15);
        if (d + dd < r.a1 && ok(tx, tz, 5.5) && !NO_TREES.some((q) => tx > q[0] && tx < q[1] && tz > q[2] && tz < q[3])) trees.push([tx, tz, 0.62 + rng() * 0.2]);
      }
      const [hx, hz] = at(r, d + 4.7, -0.3);
      if (k++ % 3 === 0 && ok(hx, hz)) hydrant(hx, hz);
    }
  });
  // trees down the planted middle of the boulevards, wherever the subway is not
  for (const a of NS) if (a.median) for (let z = a.median[0] + 5; z < a.median[1] - 3; z += 9.5) if (!nearX(a.x, z, 2) && !nearRail(a.x, z, 6, 6)) trees.push([a.x + (rng() - 0.5) * 1.2, z, 0.82 + rng() * 0.2, true]);
  for (const [x, z, sc, median] of trees) {
    if (!median) { box('matte', 1.3, 0.02, 1.3, x, WALK_Y + 0.012, z, 0x3a2f25); for (const [dx, dz, w, d] of [[0, 0.68, 1.46, 0.1], [0, -0.68, 1.46, 0.1], [0.68, 0, 0.1, 1.46], [-0.68, 0, 0.1, 1.46]]) box('matte', w, 0.09, d, x + dx, WALK_Y + 0.045, z + dz, 0x8a857c); }
    addBlocker(wx(x), wz(z), 0, 0.22, 0.22, WALK_Y + 3, GY - 0.5);
  }
  const leaf = { height: 4.6, spread: 2.3 };
  root.add(treeField(trees.map(([x, z, sc]) => [wx(x), WALK_Y - 0.02, wz(z), sc]), broadleafGeometry(31, leaf), broadleafGeometryLow(31, leaf), { chunk: 200, rng }));

  // ---- every crossing: two signal poles with mast arms and street-name blades, a litter bin, a mailbox ----
  const names = [...new Set([...EW, ...NS].map((q) => q.name))];
  const blades = [];
  const yellow = 0xd9a81e, dark = 0x2e3236;
  function head(x, y, z, alongZ, go) {                       // a three-lens signal head; `alongZ`: it faces up and down the avenue
    box('metal', 0.34, 1.02, 0.34, x, y, z, yellow);
    for (const s of [-1, 1]) [go ? 0x5a1512 : 0xff4030, 0x5c4a10, go ? 0x3df07a : 0x124a26].forEach((col, i) => {
      box('matte', alongZ ? 0.2 : 0.03, 0.2, alongZ ? 0.03 : 0.2, x + (alongZ ? 0 : s * 0.175), y + 0.32 - i * 0.32, z + (alongZ ? s * 0.175 : 0), col);
      box('metal', alongZ ? 0.26 : 0.16, 0.03, alongZ ? 0.16 : 0.26, x + (alongZ ? 0 : s * 0.25), y + 0.44 - i * 0.32, z + (alongZ ? s * 0.25 : 0), dark);
    });
  }
  X.forEach((c, ci) => {
    for (const [sx, sz] of [[1, 1], [-1, -1]]) {
      const px = c.x + sx * (c.a.hw + 1.3), pz = c.z + sz * (c.e.hw + 1.3);
      if (!onLand(px, pz) || inRoad(px, pz) || kept(px, pz) || nearRail(px, pz, 4.4, 3.4)) continue;
      rod('metal', px, pz, WALK_Y, WALK_Y + 0.5, 0.2, dark, POLE); rod('metal', px, pz, WALK_Y + 0.5, WALK_Y + 6.0, 0.1, dark, POLE);
      const L = Math.min(6.4, c.a.hw + 0.4);
      box('metal', L, 0.11, 0.11, px - sx * L / 2, WALK_Y + 5.75, pz, dark);
      box('metal', 0.05, 0.3, 0.05, px - sx * L, WALK_Y + 5.6, pz, dark);
      head(px - sx * L, WALK_Y + 4.95, pz, true, true);
      if (L > 5) head(px - sx * L * 0.5, WALK_Y + 4.95, pz, true, true);
      head(px, WALK_Y + 3.2, pz - sz * 0.3, false, false);
      box('metal', 0.34, 0.36, 0.14, px - sx * 0.22, WALK_Y + 2.45, pz, dark); box('matte', 0.02, 0.24, 0.1, px - sx * 0.4, WALK_Y + 2.45, pz, 0xe8e4d8);   // the walk / don't walk box
      blades.push([px - sx * 0.8, WALK_Y + 4.25, pz, true, names.indexOf(c.e.name)], [px, WALK_Y + 3.95, pz - sz * 0.8, false, names.indexOf(c.a.name)]);
      addBlocker(wx(px), wz(pz), 0, 0.2, 0.2, WALK_Y + 3, GY - 0.5);
    }
    const bx = c.x + (c.a.hw + 1.5), bz = c.z - (c.e.hw + 1.5);
    if (onLand(bx, bz) && !inRoad(bx, bz) && !kept(bx, bz) && !nearRail(bx, bz, 4.4, 3.4)) {                // a green wire litter bin
      rod('metal', bx, bz, WALK_Y, WALK_Y + 0.82, 0.3, 0x2f4a3a); rod('metal', bx, bz, WALK_Y + 0.82, WALK_Y + 0.88, 0.33, 0x23382c);
      addBlocker(wx(bx), wz(bz), 0, 0.3, 0.3, WALK_Y + 0.9, GY - 0.5);
    }
    const mx = c.x - (c.a.hw + 1.6), mz = c.z + (c.e.hw + 1.6);
    if (ci % 2 === 0 && onLand(mx, mz) && !inRoad(mx, mz) && !kept(mx, mz) && !nearRail(mx, mz, 4.4, 3.4)) {   // a blue mailbox
      box('matte', 0.56, 0.95, 0.52, mx, WALK_Y + 0.6, mz, 0x1d3f8a);
      B.geo('matte', ROUND, wx(mx - 0.28), WALK_Y + 1.07, wz(mz), { rz: -Math.PI / 2, sx: 0.26, sy: 0.56, sz: 0.26, color: 0x1d3f8a });
      for (const [dx, dz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]]) box('matte', 0.06, 0.13, 0.06, mx + dx, WALK_Y + 0.065, mz + dz, 0x16306b);
      addBlocker(wx(mx), wz(mz), 0, 0.3, 0.3, WALK_Y + 1.2, GY - 0.5);
    }
  });
  const g = B.build(); g.name = 'ny-street-furniture'; root.add(g);

  // the street-name blades: one picture with every name, one mesh
  if (blades.length) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 64 * names.length;
    const g2 = c.getContext('2d');
    names.forEach((n, i) => {
      g2.fillStyle = '#17683a'; g2.fillRect(0, i * 64, 512, 64);
      g2.strokeStyle = '#ffffff'; g2.lineWidth = 4; g2.strokeRect(4, i * 64 + 4, 504, 56);
      g2.fillStyle = '#ffffff'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
      let size = 42; g2.font = `bold ${size}px Helvetica, Arial, sans-serif`;
      while (g2.measureText(n).width > 470 && size > 16) { size -= 2; g2.font = `bold ${size}px Helvetica, Arial, sans-serif`; }
      g2.fillText(n, 256, i * 64 + 34);
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const pos = [], uv = [], nor = [];
    for (const [x, y, z, alongX, idx] of blades) {
      const v1 = 1 - idx / names.length, v0 = v1 - 1 / names.length, w = 0.7, h = 0.13;
      for (const f of [1, -1]) {                               // both faces, the name reading the right way on each
        const ex = alongX ? f * w : 0, ez = alongX ? 0 : -f * w;
        const off = 0.012 * f, ox = alongX ? 0 : off, oz = alongX ? off : 0;
        const q = [[x - ex + ox, y - h, z - ez + oz, 0, v0], [x + ex + ox, y - h, z + ez + oz, 1, v0], [x + ex + ox, y + h, z + ez + oz, 1, v1], [x - ex + ox, y + h, z - ez + oz, 0, v1]];
        for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(wx(q[i][0]), q[i][1], wz(q[i][2])); uv.push(q[i][3], q[i][4]); nor.push(alongX ? 0 : f, 0, alongX ? f : 0); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.1 }));
    m.name = 'ny-street-names'; root.add(m);
  }

  // ---- people: on the sidewalks, in Times Square, in the park, and wherever the landmarks put them ----
  // (each is some 10,000 triangles, so there are about eighty, not hundreds)
  const spots = people.map(([x, y, z, yaw]) => [x, y, z, yaw]);
  for (const r of runs) for (let d = r.a0 + 5 + rng() * 20; d < r.a1; d += 62 + rng() * 60) {
    const [x, z] = at(r, d, 0.9 + rng() * 1.5);
    if (ok(x, z, 0.8) && onLand(x + 2, z) && onLand(x - 2, z)) spots.push([x, WALK_Y, z, rng() < 0.6 ? (r.ax === 'x' ? Math.PI / 2 : 0) + (rng() < 0.5 ? Math.PI : 0) + (rng() - 0.5) * 0.5 : rng() * 6.28]);
  }
  for (let i = 0; i < 9; i++) spots.push([-29 + rng() * 58, WALK_Y, 34 + rng() * 54, rng() * 6.28]);
  for (let i = 0; i < 5; i++) spots.push([-60 + rng() * 120, WALK_Y - 0.03, -78 + rng() * 58, rng() * 6.28]);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  // by district, three kinds of person to a district (so a district is six meshes, not sixteen)
  const geos = SPECS.map(() => null);
  const geoOf = (vi) => geos[vi] || (geos[vi] = [npcBodyGeo(SPECS[vi]), npcArmGeo(SPECS[vi]).translate(0.245, 1.04, 0)]);
  const crowds = new Map();
  spots.forEach((sp) => { const k = districtOf(sp[0], sp[2], 70); if (!crowds.has(k)) crowds.set(k, []); crowds.get(k).push(sp); });
  let di = 0;
  for (const crowd of crowds.values()) {
    const objs = [];
    for (let j = 0; j < 3; j++) {
      const mine = crowd.filter((_, i) => i % 3 === j);
      if (!mine.length) continue;
      const vi = (di * 3 + j) % SPECS.length, [bodyGeo, armGeo] = geoOf(vi);
      const body = new THREE.InstancedMesh(bodyGeo, CHAR_MAT, mine.length), arm = new THREE.InstancedMesh(armGeo, CHAR_MAT, mine.length);
      mine.forEach(([x, y, z, yaw], i) => {
        const sc = 1.1 + ((i * 7 + vi * 3 + di) % 5) * 0.022;
        m4.compose(p3.set(wx(x), y, wz(z)), q4.setFromAxisAngle(up, yaw), s3.set(sc, sc, sc));
        body.setMatrixAt(i, m4); arm.setMatrixAt(i, m4);
      });
      for (const im of [body, arm]) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = true; im.name = 'ny-people'; root.add(im); objs.push(im); }
    }
    district(objs, crowd.map(([x, , z]) => [wx(x), wz(z)]), 105);
    di++;
  }
}
