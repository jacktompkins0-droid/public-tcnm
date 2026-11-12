// taxi.js — driverless taxis in downtown Austin.
// Press Z on foot anywhere downtown: a map opens and you drop a pin where the white driverless car (the
// game's own make, no company name) should pick you up. Get in with E and the map opens again for the
// pin where you want to go (taximap.js). It keeps to the right-hand lane, slows for
// corners, and waits at a level crossing while the gates are down. E gets you out.
import * as THREE from 'three';
import { AUSTIN_GRID, AIRPORT_ROAD } from './route.js';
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
// ---- the Airport Boulevard: one-way out along its south side, a U-turn past the terminal, and one-way back
// along the kerb (so the taxi always pulls up on the terminal's side of the road) ----
{
  const P = AIRPORT_ROAD, side = (d) => P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1;
    return [p[0] - uz / l * d, p[1] + ux / l * d];
  });
  const city = at.get(P[0][0] + ',' + P[0][1]);
  const add = (x, z) => { const n = { i: nodes.length, x, z, out: [], oneWay: true }; nodes.push(n); return n; };
  let prev = city;
  for (const [x, z] of side(2).slice(1)) { const n = add(x, z); prev.out.push(n.i); prev = n; }          // out
  for (const [x, z] of side(-2).slice(1).reverse()) { const n = add(x, z); prev.out.push(n.i); prev = n; } // U-turn, then back
  prev.out.push(city.i);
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
  { name: 'the airport', x: 3440, z: 1082 },
];
const nearAirportRoad = (x, z) => { for (let i = 0; i < AIRPORT_ROAD.length - 1; i++) { const a = AIRPORT_ROAD[i], b = AIRPORT_ROAD[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < 70) return true; } return false; };

export function inTaxiArea(x, z) {
  return (x > AUSTIN_GRID.west - 30 && x < AUSTIN_GRID.east + 30 && z > ST[0] - 40 && z < AUSTIN_GRID.lake + 10) || nearAirportRoad(x, z);
}

export function buildTaxi(scene, env) {
  const { heightAt, roadY = () => null, crossingSpots = [], toast = () => {} } = env;
  // the car: a full-size driverless taxi with a real cabin you sit in (the game's own design, no company name).
  // Hollow body: floor, doors to the belt line, pillars, roof, clear glass; inside, a dashboard with a screen
  // and no steering wheel, two front seats and a rear bench. Front is +z.
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const WHITE = 0xf4f5f6, TEAL = 0x2fd0c4, DARK = 0x1b1d21, SEAT = 0x3a4250, TRIM = 0x2a2e35;
  const car = new THREE.Group();
  const p = [], P = (geo, color, x, y, z, rx = 0) => p.push({ geo, color, x, y, z, rx });
  P(B(1.86, 0.1, 4.5), DARK, 0, 0.34, 0);                                               // floor pan
  P(B(1.9, 0.5, 1.15), WHITE, 0, 0.68, 1.72); P(B(1.82, 0.08, 1.05), WHITE, 0, 0.96, 1.68, 0.1);   // nose and hood
  P(B(1.9, 0.56, 0.7), WHITE, 0, 0.71, -1.95); P(B(1.82, 0.06, 0.6), WHITE, 0, 1.02, -1.95);       // tail
  for (const s of [-1, 1]) {
    P(B(0.07, 0.62, 3.0), WHITE, s * 0.915, 0.7, -0.1);                                 // doors up to the belt line
    P(B(0.03, 0.1, 3.0), TEAL, s * 0.955, 0.86, -0.1);                                  // teal band
    P(B(0.02, 0.5, 0.02), 0x9aa0a8, s * 0.956, 0.7, -0.15);                             // door line
    P(B(0.07, 0.72, 0.09), WHITE, s * 0.89, 1.33, 1.02, -0.5);                          // A pillar
    P(B(0.07, 0.64, 0.1), DARK, s * 0.9, 1.33, -0.15);                                  // B pillar
    P(B(0.07, 0.7, 0.12), WHITE, s * 0.89, 1.33, -1.45, 0.42);                          // C pillar
    P(B(0.06, 0.05, 2.5), WHITE, s * 0.88, 1.63, -0.2);                                 // roof rail
    for (const z of [2.2, -2.2]) P(B(0.12, 0.1, 0.1), DARK, s * 0.86, 0.78, z);         // corner sensors
    P(B(0.12, 0.08, 0.22), DARK, s * 1.0, 1.02, 0.95);                                  // mirror (a camera pod)
  }
  P(B(1.8, 0.06, 2.45), WHITE, 0, 1.66, -0.2); P(B(1.7, 0.03, 2.35), 0xd9dbd8, 0, 1.625, -0.2);   // roof and headliner
  P(B(1.5, 0.1, 0.06), 0xfff6cc, 0, 0.74, 2.3); P(B(1.6, 0.1, 0.06), 0xd42b1f, 0, 0.8, -2.31);    // lights
  P(new THREE.CylinderGeometry(0.2, 0.26, 0.18, 16), DARK, 0, 1.78, -0.1); P(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), TEAL, 0, 1.92, -0.1);   // sensor pod
  // inside
  P(B(1.72, 0.3, 0.4), TRIM, 0, 0.92, 1.05); P(B(0.62, 0.3, 0.04), 0x16323a, 0, 1.12, 0.86, -0.25); P(B(0.56, 0.24, 0.02), TEAL, 0, 1.125, 0.835, -0.25);   // dashboard and its screen
  for (const s of [-1, 1]) { P(B(0.56, 0.14, 0.56), SEAT, s * 0.42, 0.56, 0.3); P(B(0.56, 0.66, 0.12), SEAT, s * 0.42, 0.93, 0.02, -0.12); P(B(0.3, 0.2, 0.1), SEAT, s * 0.42, 1.35, -0.03); }   // front seats
  P(B(1.6, 0.14, 0.56), SEAT, 0, 0.56, -0.95); P(B(1.6, 0.66, 0.12), SEAT, 0, 0.93, -1.25, -0.14);   // rear bench
  P(B(0.3, 0.16, 1.2), TRIM, 0, 0.5, 0.3);                                              // centre console
  const body = new THREE.Mesh(mergeParts(p), PART_MAT); body.castShadow = true; car.add(body);
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x9fc4d8, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const gl = (w, h, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); car.add(m); };
  gl(1.7, 0.76, 0, 1.32, 1.03, -0.5, 0); gl(1.7, 0.74, 0, 1.33, -1.46, 0.42 + Math.PI, 0);
  for (const s of [-1, 1]) gl(2.4, 0.6, s * 0.93, 1.32, -0.2, 0, s * Math.PI / 2);
  const wheels = [];
  { const tyre = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20), hub = new THREE.CylinderGeometry(0.2, 0.2, 0.25, 12);
    for (const [x, z] of [[-0.86, 1.45], [0.86, 1.45], [-0.86, -1.5], [0.86, -1.5]]) { const w = new THREE.Group(); const t = new THREE.Mesh(tyre, new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 })); t.rotation.z = Math.PI / 2; const h = new THREE.Mesh(hub, new THREE.MeshStandardMaterial({ color: 0xc9cdd4, metalness: 0.7, roughness: 0.4 })); h.rotation.z = Math.PI / 2; w.add(t, h); w.position.set(x, 0.34, z); car.add(w); wheels.push(w); } }
  car.userData.wheels = wheels;
  car.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
  car.visible = false;
  scene.add(car);

  const T = { state: 'idle', x: 0, z: 0, yaw: 0, v: 0, pts: [], k: 0, wait: 0, dest: -1, idle: 0, arrived: null };
  const ride = { name: 'driverless taxi', emoji: '🚕', board: { x: 0, z: 0 }, mounts: [car], seat: { x: 0.42, y: 0.25, z: 0.3 }, camDist: 9, eye: new THREE.Vector3(0.42, 1.24, 0.2) };   // you ride inside, in the front seat (nobody drives), looking out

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
    let via = la <= lb ? viaA : viaB;
    // already part-way along the first block of the route: do not go back to its first corner
    if (via.length > 1) { const a = nodes[via[0]], b = nodes[via[1]], dx = b.x - a.x, dz = b.z - a.z, t = ((T.x - a.x) * dx + (T.z - a.z) * dz) / (dx * dx + dz * dz); if (t > 0.02 && t < 1 && Math.hypot(a.x + dx * t - T.x, a.z + dz * t - T.z) < 6) via = via.slice(1); }
    T.pts = lanePath(T.x, T.z, via, stop);
    T.k = 1;
  }
  function place() {
    car.position.set(T.x, (roadY(T.x, T.z) ?? heightAt(T.x, T.z)) + 0.1, T.z);   // (on the bridge, the deck)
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
  const gateDown = () => crossingSpots.some((c) => c.active && (c.city || c.road === 'airport-road') && Math.hypot(c.x - T.x, c.z - T.z) < 26 &&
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
      let vMax = Math.min(T.x > 2210 && T.z < 1060 ? 28 : CRUISE, Math.max(0.9, Math.sqrt(vEnd * vEnd + 2 * BRK * Math.max(0, d - 1.5))));   // (creeps the last metre to the stop)
      if (Math.abs(dy) > 0.5) vMax = Math.min(vMax, TURN_V);
      if (gateDown()) vMax = 0;
      T.v = T.v < vMax ? Math.min(vMax, T.v + ACC * dt) : Math.max(vMax, T.v - BRK * 1.4 * dt);
      const step = Math.min(d, T.v * dt);
      T.x += Math.sin(T.yaw) * step; T.z += Math.cos(T.yaw) * step;
      if (d < (last ? 0.6 : 3.2)) T.k++;
      const spin = (T.v * dt) / 0.34;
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
    snap: (x, z) => { const p = nearAirportRoad(x, z) && x > AUSTIN_GRID.east + 30 ? nearestOnStreet(x, z) : nearestOnStreet(clamp(x, AUSTIN_GRID.west - 30, AUSTIN_GRID.east + 30), clamp(z, ST[0] - 40, AUSTIN_GRID.lake + 10)); return p ? { x: p.x, z: p.z } : null; },
    get pos() { return T.state === 'idle' ? null : { x: T.x, z: T.z }; },
    get state() { return T.state; },
    get waitingAt() { return T.state === 'waiting' ? { x: T.x, z: T.z } : null; },
    get info() { return { state: T.state, x: +T.x.toFixed(1), z: +T.z.toFixed(1), v: +T.v.toFixed(1), k: T.k, n: T.pts.length, dest: T.dest }; },
    nodes, route, nearestOnStreet,
  };
}
