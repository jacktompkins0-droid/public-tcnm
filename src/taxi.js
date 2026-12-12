// taxi.js — ten driverless Volt Motors Cybercabs in Austin: downtown, out along the Airport Boulevard to the terminal, and
// up the TX Speedway road to the circuit's drop-off. Nine are champagne, one is red.
// They work all day on their own: each drives to a street, picks someone up (you see them get in and sit), takes them
// somewhere (a place on the list or any street), lets them out and goes on to the next fare.
// Press Z on foot anywhere they run: a map opens and you drop a pin where you want to be picked up. The nearest cab
// with nobody in it comes (or, when all ten are busy, the first to be free). Get in with E; the map opens again for
// where you want to go (taximap.js). E gets you out, and the fare is paid with Apple Pay (env.pay).
// They keep to the right-hand lane, slow for corners, keep their distance from the cab ahead, and wait at a level
// crossing while the gates are down.
import * as THREE from 'three';
import { AUSTIN_GRID, AIRPORT_ROAD, COTA_ROAD, RIGHT_LANE } from './route.js';
import { clamp, mulberry32 } from './util.js';
import { buildRoadCar, ROADCAR_TYPES } from './gfx/roadcar.js';
import { makeRig, dressRig, settleHuman } from './gfx/human.js';

const { avenues: AV, streets: ST, cross: CROSS, rail: RAIL } = AUSTIN_GRID;
const LANE = 2.0, CRUISE = 11, HIGHWAY = 22, ACC = 2.6, BRK = 4.2, TURN_V = 4.2;
export const FLEET = 10;
const CHAMPAGNE = 0xc2b08e, RED = 0xb3121a;

// ---- the street grid as a graph: a node at every corner, an edge along every block ----
const nodes = [];                 // { i, x, z, out: [node index], hw (a highway node) }
const at = new Map();
for (const x of AV) for (const z of ST) { const n = { i: nodes.length, x, z, out: [] }; nodes.push(n); at.set(x + ',' + z, n); }
const crossesRail = (x0, x1) => RAIL.some(([a, b]) => Math.min(x0, x1) < a && Math.max(x0, x1) > b);
for (let a = 0; a < AV.length; a++) for (let s = 0; s < ST.length; s++) {
  const n = at.get(AV[a] + ',' + ST[s]);
  if (s + 1 < ST.length) { const m = at.get(AV[a] + ',' + ST[s + 1]); n.out.push(m.i); m.out.push(n.i); }
  if (a + 1 < AV.length && (CROSS.includes(ST[s]) || !crossesRail(AV[a], AV[a + 1]))) { const m = at.get(AV[a + 1] + ',' + ST[s]); n.out.push(m.i); m.out.push(n.i); }
}
// ---- the two roads out of town: one-way out along one carriageway, a U-turn at the far end, and one-way back along
// the other (so a cab always pulls up on the kerb side). The Airport Boulevard ends at the terminal, the TX Speedway road at
// the circuit's drop-off ----
function addLoop(P) {
  const side = (d) => P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1;
    return [p[0] - uz / l * d, p[1] + ux / l * d];
  });
  const city = at.get(P[0][0] + ',' + P[0][1]);
  const add = (x, z) => { const n = { i: nodes.length, x, z, out: [], oneWay: true, hw: true }; nodes.push(n); return n; };
  let prev = city;
  // (the right-hand lane of each carriageway: the roads are divided highways, two lanes each way)
  for (const [x, z] of side(RIGHT_LANE).slice(1)) { const n = add(x, z); prev.out.push(n.i); prev = n; }          // out
  for (const [x, z] of side(-RIGHT_LANE).slice(1).reverse()) { const n = add(x, z); prev.out.push(n.i); prev = n; } // U-turn, then back
  prev.out.push(city.i);
}
addLoop(AIRPORT_ROAD);
addLoop(COTA_ROAD);

function route(from, to) {         // fewest metres, corner to corner
  const dist = new Array(nodes.length).fill(Infinity), prev = new Array(nodes.length).fill(-1), done = new Uint8Array(nodes.length);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === to) break;
    done[u] = 1;
    for (const v of nodes[u].out) {
      const d = dist[u] + Math.hypot(nodes[u].x - nodes[v].x, nodes[u].z - nodes[v].z) + 12;   // (a small cost per block, so it prefers fewer turns)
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
    if (j < n.i && !n.oneWay) continue;
    const m = nodes[j], dx = m.x - n.x, dz = m.z - n.z, L2 = dx * dx + dz * dz;
    if (L2 < 1) continue;
    const t = clamp(((x - n.x) * dx + (z - n.z) * dz) / L2, 0.22, 0.78);
    const px = n.x + dx * t, pz = n.z + dz * t, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { d, a: n.i, b: j, x: px, z: pz, oneWay: !!n.oneWay };
  }
  return best;
}

const END = COTA_ROAD[COTA_ROAD.length - 1];
export const TAXI_PLACES = [
  { name: 'the Capitol', x: AUSTIN_GRID.capitol.x, z: ST[1] },
  { name: 'Congress Avenue', x: AUSTIN_GRID.congress, z: ST[4] },
  { name: 'the Four Seasons', x: (AV[4] + AV[5]) / 2, z: ST[6] },
  { name: 'the lakefront', x: AV[3], z: ST[6] },
  { name: 'the west side', x: AV[0], z: ST[4] },
  { name: 'the east side', x: AV[6], z: ST[2] },
  { name: 'the north end', x: AV[2], z: ST[0] },
  { name: 'the airport', x: 3440, z: 1082 },
  { name: 'TX Speedway', x: END[0], z: END[1] },
];
const nearLine = (P, x, z, r) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) < r) return true; } return false; };
const nearAirportRoad = (x, z) => nearLine(AIRPORT_ROAD, x, z, 70);
const nearCotaRoad = (x, z) => nearLine(COTA_ROAD, x, z, 70) || Math.hypot(x - END[0], z - END[1]) < 260;
const downtown = (x, z) => x > AUSTIN_GRID.west - 30 && x < AUSTIN_GRID.east + 30 && z > ST[0] - 40 && z < AUSTIN_GRID.lake + 10;

export function inTaxiArea(x, z) { return downtown(x, z) || nearAirportRoad(x, z) || nearCotaRoad(x, z); }

export function buildTaxi(scene, env) {
  const { heightAt, roadY = () => null, crossingSpots = [], toast = () => {}, pay = null, others = () => [], addBlocker = null, garage = null } = env;
  // (9 Dec 2026) garage: the Robotaxi Garage (robotaxigarage.js), the fleet's home. A cab with no fare now and then
  // drives home, rides a car lift down to B5 and charges; when it is wanted (or charged) it comes back out to work.
  // Three of the ten start the day there.   // others: other moving cars to keep back from (the police escort)
  const rng = mulberry32(20261205);
  const S = ROADCAR_TYPES.cybercab;
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // ---- the ten cabs, each with someone who can sit in the passenger seat ----
  const SH = [0x1e3a8a, 0xc8102e, 0x16a34a, 0xf2c12e, 0x6b3fa0, 0x0ea5e9, 0xffffff, 0xff8000, 0x111111, 0xbf0a30];
  const SK = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
  const cabs = [];
  for (let i = 0; i < FLEET; i++) {
    const red = i === 3;
    const car = buildRoadCar({ type: 'cybercab', color: red ? RED : CHAMPAGNE, hollow: true, cabin: true });
    car.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
    // a passenger (right-hand seat: you take the left one when you ride)
    const rig = makeRig();
    dressRig(rig, { shirt: SH[i], pants: [0x2b2f38, 0x3b4a6b, 0x6b5a48, 0xd9c9a8][i % 4], skin: SK[(i * 3) % 4], hair: [0x3a2a1c, 0x1a1a1e, 0x6b3a1e, 0xc9a05a][i % 4], shoes: 0x1d1d1d, hatStyle: i % 4 === 1 ? 'cap' : 'none', hatColor: SH[(i + 4) % SH.length] });
    const rider = new THREE.Group(); rider.add(rig.root); rig.root.scale.setScalar(0.66);
    rig.legL.rotation.x = rig.legR.rotation.x = -1.5; rig.armL.rotation.x = rig.armR.rotation.x = -0.4;
    rider.position.set(-S.seat.x, SEAT_Y, S.seat.z); rider.visible = false; car.add(rider);
    settleHuman(rig, 1); rig.legL.rotation.x = rig.legR.rotation.x = -1.5;
    scene.add(car);
    const c = { i, red, car, rider, rig, mode: 'npc', st: 'roam', x: 0, z: 0, yaw: 0, v: 0, pts: [], k: 0, wait: 0, dest: -1, idle: 0, next: null, fares: 0 };
    // start spread round the grid and out on both roads
    const n = i < 7 ? nodes[Math.floor(rng() * AV.length * ST.length)] : nodes[AV.length * ST.length + Math.floor(rng() * (nodes.length - AV.length * ST.length))];
    c.x = n.x; c.z = n.z;
    c.blk = addBlocker ? addBlocker(0, 0, 0, S.W / 2, S.L / 2, -1e9) : null;   // (9 Dec 2026: solid, so people can't walk through a cab; moved in update)
    cabs.push(c);
    if (garage && i >= FLEET - 3) { c.st = 'garage'; garage.park(c, outOfGarage); continue; }
    newFare(c, true);
  }

  // ---- the screen on the dashboard of the cab you ride in ----
  const navCanvas = document.createElement('canvas');
  navCanvas.width = 512; navCanvas.height = 288;
  const navCtx = navCanvas.getContext('2d');
  const navTex = new THREE.CanvasTexture(navCanvas);
  navTex.colorSpace = THREE.SRGBColorSpace;
  // (over the cab's own centre screen, gfx/roadcar.js cabin(): the base of the windscreen less 0.46 m, tipped back)
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.25), new THREE.MeshBasicMaterial({ map: navTex }));
  { const zD = S.screenF[1] - 0.05, yD = S.belt; screen.position.set(0, yD + 0.03, zD - 0.475); screen.rotation.set(0.2, Math.PI, 0, "YXZ"); }
  let navT = 0;
  function updateNavDisplay(c) {
    if ((navT -= 1 / 60) > 0) return; navT = 0.25;
    const dest = c.destName || 'Pick a place: press Z';
    const speed = Math.round((c.v || 0) * 3.6);
    let left = 0; for (let k = Math.max(1, c.k); k < c.pts.length; k++) left += Math.hypot(c.pts[k][0] - c.pts[k - 1][0], c.pts[k][1] - c.pts[k - 1][1]);
    const g = navCtx;
    g.fillStyle = '#0d0f12'; g.fillRect(0, 0, 512, 288);
    g.fillStyle = '#e8e9eb'; g.font = 'bold 26px "Segoe UI", sans-serif'; g.fillText('CYBERCAB', 20, 38);
    g.fillStyle = '#c8102e'; g.fillRect(20, 48, 60, 3);
    g.fillStyle = '#ffffff'; g.font = '24px "Segoe UI", sans-serif'; g.fillText(dest, 20, 92);
    g.fillStyle = '#9fb0c3'; g.font = '20px "Segoe UI", sans-serif';
    g.fillText(speed + ' km/h', 20, 140);
    if (c.st === 'driving') { g.fillText((left / 1000).toFixed(1) + ' km to go', 20, 172); g.fillText('About ' + Math.max(1, Math.round(left / 14 / 5.33)) + ' min', 20, 204); }
    g.fillText('Fare so far: ' + fareOf(rideM) + ' coins', 20, 248);
    navTex.needsUpdate = true;
  }

  // ambient music while you ride
  const music = new Audio('https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3');
  music.loop = true; music.volume = 0.35;
  let musicOn = false;
  const startMusic = () => { if (musicOn) return; musicOn = true; music.play().catch(() => {}); };
  const stopMusic = () => { if (!musicOn) return; musicOn = false; try { music.pause(); } catch (e) { /* not playing */ } };

  // you ride in the left seat (nobody drives), looking out
  const ride = { name: 'Volt Motors Cybercab', emoji: '🚕', board: { x: 0, z: 0 }, mounts: [cabs[0].car], seat: { x: S.seat.x, y: SEAT_Y, z: S.seat.z }, camDist: 9, eye: new THREE.Vector3(S.seat.x, 1.02, S.seat.z + 0.05) };
  let mine = null;                 // the cab working for you
  let rideM = 0, wasAboard = false;
  const fareOf = (m) => Math.max(4, Math.round(3 + m / 300));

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
  // the highway stretches of a path: true from point k-1 to k when both ends are out on a road
  function driveTo(c, x, z) {
    const stop = nearestOnStreet(x, z), here = nearestNode(c.x, c.z);
    const viaA = route(here.i, stop.a), viaB = stop.oneWay ? null : route(here.i, stop.b);
    const len = (p) => p.reduce((s, n, i) => s + (i ? Math.hypot(nodes[n].x - nodes[p[i - 1]].x, nodes[n].z - nodes[p[i - 1]].z) : 0), 0);
    const la = len(viaA) + Math.hypot(nodes[stop.a].x - stop.x, nodes[stop.a].z - stop.z), lb = viaB ? len(viaB) + Math.hypot(nodes[stop.b].x - stop.x, nodes[stop.b].z - stop.z) : Infinity;
    let via = la <= lb ? viaA : viaB;
    // already part-way along the first block of the route: do not go back to its first corner
    if (via.length > 1) { const a = nodes[via[0]], b = nodes[via[1]], dx = b.x - a.x, dz = b.z - a.z, t = ((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz); if (t > 0.02 && t < 1 && Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z) < 6) via = via.slice(1); }
    c.pts = lanePath(c.x, c.z, via, stop);
    // which stretches are out on a road (faster): both ends on it; the first and last stretches count when the cab
    // starts, or its stop is, out on the road
    const startHw = !!(via.length && nodes[via[0]].hw) && !(downtown(c.x, c.z)), stopHw = stop.oneWay && !downtown(stop.x, stop.z);
    c.hw = [false];
    for (let k = 1; k < c.pts.length; k++) {
      const n0 = via[k - 2], n1 = via[k - 1];
      const a = n0 != null ? !!nodes[n0].hw : k === 1 ? startHw : false, b = n1 != null ? !!nodes[n1].hw : stopHw;
      c.hw.push(a && b);
    }
    c.k = 1;
  }
  // the garage hands a cab back at its door on the street
  function outOfGarage(c) {
    c.v = 0; c.wait = 0; c.charged = (c.charged || 0) + 1;
    if (c.next) { const n = c.next; mine = c; ride.mounts[0] = c.car; comeFor(c, n.x, n.z); }
    else newFare(c);
  }
  const homeCount = () => cabs.filter((c) => c.st === 'home' || c.st === 'garage').length;
  // after a drop-off: go home to charge now and then (never more than four at once)
  function maybeHome(c) {
    if (!garage || c.next || c.mode !== 'npc' || homeCount() >= 4 || rng() > 0.28) return false;
    c.st = 'home'; c.destName = 'Robotaxi Garage'; c.rider.visible = false;
    driveTo(c, garage.gate.x, garage.gate.z);
    return true;
  }
  // a working cab's next job: go to a street and pick somebody up
  function newFare(c, first = false) {
    c.mode = 'npc'; c.st = 'roam'; c.rider.visible = false; c.destName = '';
    let x, z;
    if (rng() < 0.3) { const p = TAXI_PLACES[Math.floor(rng() * TAXI_PLACES.length)]; x = p.x; z = p.z; }
    else { const n = nodes[Math.floor(rng() * AV.length * ST.length)]; x = n.x + (rng() - 0.5) * 60; z = n.z + (rng() - 0.5) * 60; }
    driveTo(c, x, z);
    if (first && c.pts.length > 1) c.yaw = Math.atan2(c.pts[1][0] - c.x, c.pts[1][1] - c.z);
  }
  function place(c) {
    if (c.st === 'garage') return;                                                     // (inside: the garage puts it)
    c.car.position.set(c.x, (roadY(c.x, c.z) ?? heightAt(c.x, c.z)) + 0.02, c.z);   // (on the bridge, the deck)
    c.car.rotation.y = c.yaw;
  }
  for (const c of cabs) place(c);

  // a cab with nobody in it, nearest to (px, pz); or, when every cab has a fare, the one that will be free first
  function pick(px, pz) {
    let best = null, bd = Infinity;
    for (const c of cabs) if (c.mode === 'npc' && (c.st === 'roam' || c.st === 'drop' || c.st === 'home')) { const d = Math.hypot(c.x - px, c.z - pz); if (d < bd) { bd = d; best = c; } }
    if (best) return { c: best, busy: false };
    // none free on the streets: one charging in the garage comes out (the most charged)
    if (garage) { const p = garage.parkedCabs().sort((a, b) => b.charge - a.charge)[0]; if (p) return { c: p.c, busy: true, garage: true }; }
    for (const c of cabs) if (c.mode === 'npc' && !c.next && c.st !== 'garage') { let left = 0; for (let k = c.k; k < c.pts.length; k++) left += Math.hypot(c.pts[k][0] - c.pts[k - 1][0], c.pts[k][1] - c.pts[k - 1][1]); if (left < bd) { bd = left; best = c; } }
    return best ? { c: best, busy: true } : null;
  }
  function call(px, pz) {
    if (!inTaxiArea(px, pz)) return 'outside';
    if (mine && (mine.st === 'coming' || mine.st === 'waiting' || mine.next)) return 'already';
    if (mine && (mine.st === 'driving' || mine.st === 'aboard')) return 'aboard';
    const p = pick(px, pz);
    if (!p) return 'none';
    mine = p.c; ride.mounts[0] = mine.car;
    if (p.garage) { mine.next = { x: px, z: pz }; garage.release(mine); return 'garage'; }
    if (p.busy) { mine.next = { x: px, z: pz }; return 'busy'; }
    comeFor(mine, px, pz);
    return 'ok';
  }
  function comeFor(c, px, pz) {
    c.mode = 'player'; c.next = null; c.rider.visible = false; c.destName = '';
    driveTo(c, px, pz); c.st = 'coming'; c.idle = 0;
  }
  // drive to a pin dropped on the map (the nearest point on a street to it)
  function goTo(x, z) {
    if (!mine || (mine.st !== 'aboard' && mine.st !== 'driving')) return false;
    driveTo(mine, x, z); mine.dest = -1; mine.destName = 'Your pin'; mine.st = 'driving';
    for (let i = 0; i < TAXI_PLACES.length; i++) if (Math.hypot(TAXI_PLACES[i].x - x, TAXI_PLACES[i].z - z) < 40) { mine.dest = i; mine.destName = TAXI_PLACES[i].name; }
    return true;
  }
  function nextPlace() {
    if (!mine || (mine.st !== 'aboard' && mine.st !== 'driving')) return null;
    mine.dest = (mine.dest + 1) % TAXI_PLACES.length;
    if (Math.hypot(TAXI_PLACES[mine.dest].x - mine.x, TAXI_PLACES[mine.dest].z - mine.z) < 40) mine.dest = (mine.dest + 1) % TAXI_PLACES.length;
    const q = TAXI_PLACES[mine.dest];
    driveTo(mine, q.x, q.z); mine.destName = q.name; mine.st = 'driving';
    return q.name;
  }
  const gateDown = (c) => crossingSpots.some((s) => s.active && (s.city || s.road === 'airport-road' || s.road === 'cota-road') && Math.hypot(s.x - c.x, s.z - c.z) < 26 &&
    (s.x - c.x) * Math.sin(c.yaw) + (s.z - c.z) * Math.cos(c.yaw) > 5);
  // the cab ahead in this lane (or across the way at a corner): how far, and how fast it goes
  function ahead(c) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    let best = null;
    for (const o of cabs.concat(others())) {
      if (o === c) continue;
      const rx = o.x - c.x, rz = o.z - c.z, al = rx * fx + rz * fz, lat = Math.abs(rx * fz - rz * fx);
      if (al <= 0 || al > 16 || lat > 2.4) continue;
      // two cabs that each see the other in front (nose to nose at a corner): the lower number goes first
      const ofx = Math.sin(o.yaw), ofz = Math.cos(o.yaw), bl = -rx * ofx - rz * ofz, blat = Math.abs(-rx * ofz + rz * ofx);
      if (bl > 0 && bl < 16 && blat < 2.4 && o.i != null && c.i < o.i) continue;
      if (!best || al < best.d) best = { d: al, v: o.v };
    }
    return best;
  }
  function arrive(c) {
    c.v = 0;
    if (c.mode === 'npc') {
      if (c.st === 'home') { if (garage && garage.admit(c, outOfGarage)) { c.st = 'garage'; c.destName = ''; } else newFare(c); return; }
      if (c.st === 'roam') { c.st = 'load'; c.wait = 5 + rng() * 4; }
      else if (c.st === 'carry') { c.st = 'drop'; c.wait = 4 + rng() * 3; }
      return;
    }
    if (c.st === 'coming') { c.st = 'waiting'; c.wait = 0; toast('🚕 Your Cybercab is here. Walk up and press E to get in.', 5000); }
    else if (c.st === 'driving') { c.st = 'aboard'; toast(`🚕 Here we are${c.dest >= 0 ? ': ' + TAXI_PLACES[c.dest].name : ''}. Press E to get out, or Z to pick another place on the map.`, 6000); }
  }
  function drive(c, dt) {
    const tgt = c.pts[c.k];
    if (!tgt) { arrive(c); return; }
    const dx = tgt[0] - c.x, dz = tgt[1] - c.z, d = Math.hypot(dx, dz), last = c.k === c.pts.length - 1;
    const want = Math.atan2(dx, dz);
    let dy = want - c.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    c.yaw += clamp(dy, -2.2 * dt, 2.2 * dt);
    // speed: slow for the corner or the stop ahead, keep back from the cab in front, stop for a gate
    const hwNow = c.hw && c.hw[c.k], hwNext = c.hw && c.hw[c.k + 1];
    const vEnd = last ? 0 : hwNow && hwNext ? 12 : TURN_V;
    let vMax = Math.min(hwNow ? HIGHWAY : CRUISE, Math.max(0.9, Math.sqrt(vEnd * vEnd + 2 * BRK * Math.max(0, d - 1.5))));   // (creeps the last metre to the stop)
    if (Math.abs(dy) > 0.5) vMax = Math.min(vMax, TURN_V);
    const a = ahead(c);
    if (a) vMax = Math.min(vMax, a.d < 8 ? 0 : Math.max(0, a.v - 0.5 + (a.d - 8) * 0.4));
    if (gateDown(c)) vMax = 0;
    c.v = c.v < vMax ? Math.min(vMax, c.v + ACC * dt) : Math.max(vMax, c.v - BRK * 1.6 * dt);
    const step = Math.min(d, c.v * dt);
    c.x += Math.sin(c.yaw) * step; c.z += Math.cos(c.yaw) * step;
    if (c === mine && wasAboard) rideM += step;
    if (d < (last ? 0.6 : 3.2)) c.k++;
    const spin = (c.v * dt) / S.wr;
    if (c.car.userData.wheels) for (const w of c.car.userData.wheels) w.rotation.x += spin;
    place(c);
  }

  function update(dt, aboard, px, pz) {
    // you got out: pay the fare, and the cab goes back to work after a moment
    if (wasAboard && !aboard && mine) {
      const fare = fareOf(rideM);
      if (rideM > 60 && pay) pay('Volt Motors Cybercab', fare, `Cybercab ride, ${(rideM / 1000).toFixed(1)} km`);
      else if (rideM <= 60) toast('🚕 No charge: you did not go anywhere.', 3000);
      rideM = 0; stopMusic();
      mine.st = 'release'; mine.wait = 4; mine.v = 0;
    }
    if (aboard && !wasAboard && mine) { rideM = 0; mine.car.add(screen); startMusic(); }
    wasAboard = aboard;
    if (mine && aboard) updateNavDisplay(mine);
    for (const c of cabs) {
      // far from you and with nobody of yours in it: still runs (so the city is busy when you get there), but cheaply
      const far = px != null && Math.hypot(c.x - px, c.z - pz) > 900;
      c.car.visible = !far;
      if (c.mode === 'npc') {
        if (c.st === 'roam' || c.st === 'carry' || c.st === 'home') drive(c, dt);
        else if (c.st === 'garage') { /* the garage moves it (robotaxigarage.js) */ }
        else if (c.st === 'load') {                                  // someone gets in
          c.wait -= dt; if (c.wait < 2.5) c.rider.visible = true;
          if (c.wait <= 0) {
            c.st = 'carry';
            const p = rng() < 0.45 ? TAXI_PLACES[Math.floor(rng() * TAXI_PLACES.length)] : null;
            if (p) driveTo(c, p.x, p.z); else { const n = nodes[Math.floor(rng() * AV.length * ST.length)]; driveTo(c, n.x + (rng() - 0.5) * 60, n.z + (rng() - 0.5) * 60); }
          }
        } else if (c.st === 'drop') {                                // and out again
          c.wait -= dt; if (c.wait < 2) c.rider.visible = false;
          if (c.wait <= 0) { c.fares++; if (c.next) comeFor(c, c.next.x, c.next.z); else if (!maybeHome(c)) newFare(c); }
        }
        continue;
      }
      // the cab working for you
      if (c.st === 'coming' || c.st === 'driving') drive(c, dt);
      else if (c.st === 'waiting') {
        c.wait += dt;
        if (aboard) { c.st = 'aboard'; c.idle = 0; c.destName = ''; }
        else if (c.wait > 90) { toast('🚕 The Cybercab waited a while and went on to another fare. Press Z to call one again.', 4500); mine = null; newFare(c); }
      } else if (c.st === 'aboard') {
        if (!aboard) { c.idle += dt; if (c.idle > 20) { mine = null; newFare(c); } }
      } else if (c.st === 'release') {
        c.wait -= dt;
        if (c.wait <= 0) { if (mine === c) mine = null; c.car.remove(screen); newFare(c); }
      }
      if (!aboard && c.st === 'driving') { c.st = 'aboard'; c.v = 0; c.idle = 0; }   // you got out on the way
    }
    // a cab near you is solid (not the one you're riding in)
    for (const c of cabs) {
      if (!c.blk) continue;
      const solid = c.car.visible && px != null && Math.hypot(c.x - px, c.z - pz) < 300 && !(aboard && c === mine);
      const y = c.car.position.y;
      c.blk.cx = c.x; c.blk.cz = c.z; c.blk.cos = Math.cos(c.yaw); c.blk.sin = Math.sin(c.yaw);
      c.blk.topY = solid ? y + S.H : -1e9; c.blk.botY = y - 0.5;
    }
    if (mine) { ride.board.x = mine.x - Math.cos(mine.yaw) * 2.6; ride.board.z = mine.z + Math.sin(mine.yaw) * 2.6 - 2; }   // step out on the kerb side (exitRide adds 2 to z)
  }
  const snapAny = (x, z) => {
    const p = (nearAirportRoad(x, z) && x > AUSTIN_GRID.east + 30) || (nearCotaRoad(x, z) && z < ST[0] - 40) ? nearestOnStreet(x, z)
      : nearestOnStreet(clamp(x, AUSTIN_GRID.west - 30, AUSTIN_GRID.east + 30), clamp(z, ST[0] - 40, AUSTIN_GRID.lake + 10));
    return p ? { x: p.x, z: p.z } : null;
  };
  return {
    ride, call, goTo, nextPlace, update, places: TAXI_PLACES, cabs, fleet: FLEET,
    snap: snapAny,
    get car() { return (mine || cabs[0]).car; },
    get pos() { return mine && mine.st !== 'release' ? { x: mine.x, z: mine.z } : null; },
    get all() { return cabs.map((c) => ({ x: c.x, z: c.z, red: c.red, mine: c === mine, busy: c.mode === 'npc' && (c.st === 'load' || c.st === 'carry') })); },
    get state() { return mine ? (mine.next ? 'coming' : mine.st) : 'idle'; },
    get waitingAt() { return mine && mine.st === 'waiting' ? { x: mine.x, z: mine.z } : null; },
    sendHome: (i) => { const c = cabs[i]; if (!garage || !c || c.mode !== 'npc' || c.st === 'garage') return false; c.st = 'home'; c.rider.visible = false; driveTo(c, garage.gate.x, garage.gate.z); return true; },   // (tests)
    get fleet() { return { road: cabs.filter((c) => c.st !== 'garage').length, home: cabs.filter((c) => c.st === 'home').length, garage: cabs.filter((c) => c.st === 'garage').length }; },
    get info() { return { mine: mine ? mine.i : -1, cabs: cabs.map((c) => ({ i: c.i, mode: c.mode, st: c.st, x: +c.x.toFixed(1), z: +c.z.toFixed(1), v: +c.v.toFixed(1), k: c.k, n: c.pts.length, fares: c.fares })) }; },
    nodes, route, nearestOnStreet, path: (x0, z0, x1, z1) => { const c = { x: x0, z: z0 }; driveTo(c, x1, z1); return { pts: c.pts, hw: c.hw }; },
  };
}
// the height of the seat's cushion, for a person sitting in it (feet on the floor)
const SEAT_Y = -0.02;
