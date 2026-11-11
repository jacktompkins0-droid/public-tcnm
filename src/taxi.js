// taxi.js — driverless taxis in downtown Austin.
// Press Z on foot anywhere downtown: a map opens and you drop a pin where the white driverless car (the
// game's own make, no company name) should pick you up. Get in with E and the map opens again for the
// pin where you want to go (taximap.js). It keeps to the right-hand lane, slows for
// corners, and waits at a level crossing while the gates are down. E gets you out.
import * as THREE from 'three';
import { AUSTIN_GRID } from './route.js';
import { buildCarModel } from './cars.js';
import { mergeParts, PART_MAT, clamp } from './util.js';

const { avenues: AV, streets: ST, cross: CROSS, rail: RAIL } = AUSTIN_GRID;
const LANE = 2.0, CRUISE = 11, ACC = 2.6, BRK = 4.2, TURN_V = 4.2;

// ---- the street grid as a graph: a node at every corner, an edge along every block ----
const nodes = [];                 // { i, x, z, out: [node index] }
const at = new Map();
for (const x of AV) for (const z of ST) { const n = { i: nodes.length, x, z, out: [] }; nodes.push(n); at.set(x + ',' + z, n); }
const crossesRail = (x0, x1) => RAIL.some(([a, b]) => Math.min(x0, x1) < a && Math.max(x0, x1) > b);
for (let a = 0; a < AV.length; a++) for (let s = 0; s < ST.length; s++) {
  const n = at.get(AV[a] + ',' + ST[s]);
  if (s + 1 < ST.length) { const m = at.get(AV[a] + ',' + ST[s + 1]); n.out.push(m.i); m.out.push(n.i); }
  if (a + 1 < AV.length && (CROSS.includes(ST[s]) || !crossesRail(AV[a], AV[a + 1]))) { const m = at.get(AV[a + 1] + ',' + ST[s]); n.out.push(m.i); m.out.push(n.i); }
}
function route(from, to) {         // fewest metres, corner to corner
  const dist = new Array(nodes.length).fill(Infinity), prev = new Array(nodes.length).fill(-1), done = new Set();
  dist[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done.has(i) && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === to) break;
    done.add(u);
    for (const v of nodes[u].out) {
      const d = dist[u] + Math.abs(nodes[u].x - nodes[v].x) + Math.abs(nodes[u].z - nodes[v].z) + 12;   // (a small cost per block, so it prefers fewer turns)
      if (d < dist[v]) { dist[v] = d; prev[v] = u; }
    }
  }
  const path = [];
  for (let u = to; u >= 0; u = prev[u]) path.unshift(u);
  return path[0] === from ? path : [from];
}
const nearestNode = (x, z) => { let b = nodes[0], bd = Infinity; for (const n of nodes) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } return b; };
// the nearest point on any street to (x, z): which block it is on and how far along
function nearestOnStreet(x, z) {
  let best = null;
  for (const n of nodes) for (const j of n.out) {
    if (j < n.i) continue;
    const m = nodes[j], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz;
    const t = clamp(((x - n.x) * dx + (z - n.z) * dz) / L2, 0.22, 0.78);
    const px = n.x + dx * t, pz = n.z + dz * t, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { d, a: n.i, b: j, x: px, z: pz };
  }
  return best;
}

export const TAXI_PLACES = [
  { name: 'the Capitol', x: AUSTIN_GRID.capitol.x, z: ST[1] },
  { name: 'Congress Avenue', x: AUSTIN_GRID.congress, z: ST[4] },
  { name: 'the lakefront', x: AV[3], z: ST[6] },
  { name: 'the west side', x: AV[0], z: ST[4] },
  { name: 'the east side', x: AV[6], z: ST[2] },
  { name: 'the north end', x: AV[2], z: ST[0] },
];

export function inTaxiArea(x, z) {
  return x > AUSTIN_GRID.west - 30 && x < AUSTIN_GRID.east + 30 && z > ST[0] - 40 && z < AUSTIN_GRID.lake + 10;
}

export function buildTaxi(scene, env) {
  const { heightAt, crossingSpots = [], toast = () => {} } = env;
  // the car: a plain white sedan with a teal band, a sensor pod on the roof and small sensors on the corners
  const car = buildCarModel('sedan', 0xf4f5f6);
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const extra = [
    { geo: new THREE.CylinderGeometry(0.2, 0.26, 0.2, 16), color: 0x1b1d21, y: 1.36, z: -0.1 },
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16), color: 0x2fd0c4, y: 1.52, z: -0.1 },
    { geo: B(0.9, 0.05, 0.5), color: 0x1b1d21, y: 1.26, z: -0.1 },
  ];
  for (const s of [-1, 1]) {
    extra.push({ geo: B(0.03, 0.14, 2.6), color: 0x2fd0c4, x: s * 0.93, y: 0.78, z: 0 });
    for (const z of [1.9, -1.9]) extra.push({ geo: B(0.1, 0.1, 0.12), color: 0x1b1d21, x: s * 0.86, y: 0.72, z });
  }
  const ex = new THREE.Mesh(mergeParts(extra), PART_MAT); ex.castShadow = true; car.add(ex);
  car.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.__noCull = true; } });
  car.visible = false;
  scene.add(car);
  const seatMount = new THREE.Group(); car.add(seatMount);

  const T = { state: 'idle', x: 0, z: 0, yaw: 0, v: 0, pts: [], k: 0, wait: 0, dest: -1, idle: 0, arrived: null };
  const ride = { name: 'driverless taxi', emoji: '🚕', board: { x: 0, z: 0 }, mounts: [seatMount], seat: { x: -0.38, y: 0.42, z: -0.55 }, camDist: 9 };

  // lane points for a run of corners, then on to a point part-way along a block
  function lanePath(fromX, fromZ, nodePath, end) {
    const c = [[fromX, fromZ]];
    for (const i of nodePath) c.push([nodes[i].x, nodes[i].z]);
    if (end) c.push([end.x, end.z]);
    const out = [];
    for (let i = 0; i < c.length; i++) {
      const p = c[i], q = c[Math.min(c.length - 1, i + 1)], o = c[Math.max(0, i - 1)];
      const d1 = [p[0] - o[0], p[1] - o[1]], d2 = [q[0] - p[0], q[1] - p[1]];
      const off = (d) => { const l = Math.hypot(d[0], d[1]) || 1; return [-d[1] / l * LANE, d[0] / l * LANE]; };   // to the right of the way it is going
      const a = i > 0 ? off(d1) : off(d2), b = i < c.length - 1 ? off(d2) : off(d1);
      out.push([p[0] + (Math.abs(a[0]) > Math.abs(b[0]) ? a[0] : b[0]), p[1] + (Math.abs(a[1]) > Math.abs(b[1]) ? a[1] : b[1])]);
    }
    return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.5);
  }
  function driveTo(x, z) {
    const stop = nearestOnStreet(x, z), here = nearestNode(T.x, T.z);
    const viaA = route(here.i, stop.a), viaB = route(here.i, stop.b);
    const len = (p) => p.reduce((s, n, i) => s + (i ? Math.abs(nodes[n].x - nodes[p[i - 1]].x) + Math.abs(nodes[n].z - nodes[p[i - 1]].z) : 0), 0);
    const la = len(viaA) + Math.hypot(nodes[stop.a].x - stop.x, nodes[stop.a].z - stop.z), lb = len(viaB) + Math.hypot(nodes[stop.b].x - stop.x, nodes[stop.b].z - stop.z);
    T.pts = lanePath(T.x, T.z, la <= lb ? viaA : viaB, stop);
    T.k = 1;
  }
  function place() {
    car.position.set(T.x, heightAt(T.x, T.z) + 0.1, T.z);
    car.rotation.y = T.yaw;
    ride.board.x = T.x - Math.cos(T.yaw) * 2.6; ride.board.z = T.z + Math.sin(T.yaw) * 2.6 - 2;   // step out on the kerb side (exitRide adds 2 to z)
  }
  function call(px, pz) {
    if (!inTaxiArea(px, pz)) return 'outside';
    if (T.state === 'coming' || T.state === 'waiting') return 'already';
    if (T.state === 'driving' || T.state === 'aboard') return 'aboard';
    // start a few blocks away, out of the way
    const mine = nearestNode(px, pz);
    let start = mine, bd = -1;
    for (const n of nodes) { const d = Math.hypot(n.x - px, n.z - pz); if (d > 150 && d < 330 && (bd < 0 || d < bd)) { bd = d; start = n; } }
    T.x = start.x; T.z = start.z; T.v = 0;
    driveTo(px, pz);
    if (T.pts.length > 1) T.yaw = Math.atan2(T.pts[1][0] - T.x, T.pts[1][1] - T.z);
    T.state = 'coming'; T.idle = 0; car.visible = true; place();
    return 'ok';
  }
  // drive to a pin dropped on the map (the nearest point on a street to it)
  function goTo(x, z) {
    if (T.state !== 'aboard' && T.state !== 'driving') return false;
    driveTo(x, z); T.dest = -1; T.state = 'driving';
    return true;
  }
  function nextPlace() {
    if (T.state !== 'aboard' && T.state !== 'driving') return null;
    T.dest = (T.dest + 1) % TAXI_PLACES.length;
    const p = TAXI_PLACES[T.dest];
    if (Math.hypot(p.x - T.x, p.z - T.z) < 40) { T.dest = (T.dest + 1) % TAXI_PLACES.length; }
    const q = TAXI_PLACES[T.dest];
    driveTo(q.x, q.z);
    T.state = 'driving';
    return q.name;
  }
  const gateDown = () => crossingSpots.some((c) => c.active && c.city && Math.hypot(c.x - T.x, c.z - T.z) < 26 &&
    (c.x - T.x) * Math.sin(T.yaw) + (c.z - T.z) * Math.cos(T.yaw) > 5);
  function update(dt, aboard) {
    if (T.state === 'idle') return;
    if (T.state === 'coming' || T.state === 'driving') {
      const tgt = T.pts[T.k];
      if (!tgt) { T.v = 0; T.arrived = T.state; T.state = T.state === 'coming' ? 'waiting' : 'aboard'; T.wait = 0; if (T.arrived === 'driving') toast(`🚕 Here we are${T.dest >= 0 ? ': ' + TAXI_PLACES[T.dest].name : ''}. Press E to get out, or Z to pick another place on the map.`, 6000); else toast('🚕 Your taxi is here. Walk up and press E to get in.', 5000); return; }
      const dx = tgt[0] - T.x, dz = tgt[1] - T.z, d = Math.hypot(dx, dz), last = T.k === T.pts.length - 1;
      const want = Math.atan2(dx, dz);
      let dy = want - T.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      T.yaw += clamp(dy, -2.2 * dt, 2.2 * dt);
      // speed: slow for the corner or the stop ahead, stop for a gate
      const vEnd = last ? 0 : TURN_V;
      let vMax = Math.min(CRUISE, Math.max(0.9, Math.sqrt(vEnd * vEnd + 2 * BRK * Math.max(0, d - 1.5))));   // (creeps the last metre to the stop)
      if (Math.abs(dy) > 0.5) vMax = Math.min(vMax, TURN_V);
      if (gateDown()) vMax = 0;
      T.v = T.v < vMax ? Math.min(vMax, T.v + ACC * dt) : Math.max(vMax, T.v - BRK * 1.4 * dt);
      const step = Math.min(d, T.v * dt);
      T.x += Math.sin(T.yaw) * step; T.z += Math.cos(T.yaw) * step;
      if (d < (last ? 0.6 : 3.2)) T.k++;
      const spin = (T.v * dt) / 0.33;
      if (car.userData.wheels) for (const w of car.userData.wheels) w.rotation.x += spin;
      place();
    } else if (T.state === 'waiting') {
      T.wait += dt;
      if (T.wait > 90) { T.state = 'idle'; car.visible = false; toast('🚕 The taxi waited a while and went on. Press Z to call another.', 4000); }
    } else if (T.state === 'aboard' && !aboard) {
      T.idle += dt;
      if (T.idle > 20) { T.state = 'idle'; car.visible = false; }
    }
    if (aboard && T.state === 'waiting') { T.state = 'aboard'; T.idle = 0; }
    if (!aboard && T.state === 'driving') { T.state = 'aboard'; T.v = 0; T.idle = 0; }   // you got out on the way
  }
  return {
    ride, car, call, goTo, nextPlace, update, places: TAXI_PLACES,
    snap: (x, z) => { const p = nearestOnStreet(clamp(x, AUSTIN_GRID.west - 30, AUSTIN_GRID.east + 30), clamp(z, ST[0] - 40, AUSTIN_GRID.lake + 10)); return p ? { x: p.x, z: p.z } : null; },
    get pos() { return T.state === 'idle' ? null : { x: T.x, z: T.z }; },
    get state() { return T.state; },
    get waitingAt() { return T.state === 'waiting' ? { x: T.x, z: T.z } : null; },
    get info() { return { state: T.state, x: +T.x.toFixed(1), z: +T.z.toFixed(1), v: +T.v.toFixed(1), k: T.k, n: T.pts.length, dest: T.dest }; },
    nodes, route, nearestOnStreet,
  };
}
