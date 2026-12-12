// driverrides.js — the F1 drivers' rides between the Four Seasons Hotel Austin and TX Speedway, and the Driver Ride Pass.
//
// Asked for by the owner (Michael, 9 Dec 2026): the drivers walk to a black car (or their team's car in its colours)
// from wherever the schedule says they leave (the Four Seasons in the morning, the TX Speedway paddock in the evening) and are
// driven to TX Speedway; with a special ride pass you can ride in any team's bus or car with the drivers and ask them about
// ten questions, each driver answering in their own way (driverchat.js).
//
// The convoy (it replaces the three plain black SUVs of PR #63's escort): two Austin police cars in front, a car or bus
// for each of the eleven teams (black, or the team's colours: TEAM_RIDES), one police car behind. Its day, on the race
// weekend clock (cotaweekend.js DRIVE):
//   D - 0.55 h   the cars come down the street and line up in front of the Four Seasons (north side, westbound lane)
//   D - 0.38 h   the drivers come out of the lobby, each walks to their own team's car and gets in
//   D .. D + T   the convoy drives to TX Speedway: up the TX Speedway road to the drop-off, into the drivers' tunnel under the main
//                straight, out in the infield, round the drivers' car park and stops in a line outside the paddock gate
//   D + T        the drivers get out and walk through the paddock gate to their team's motorhome (cota.js takes over)
//   Lv - walk    the drivers come out of their motorhome and walk out of the gate to the car
//   Lv .. Lv + T back through the tunnel, down the TX Speedway road and into Austin, lining up in front of the hotel again
//   Lv + T       the drivers get out and walk into the lobby; a little later the cars drive off for the night
// Everything is placed from the clock (not stepped), so a time jump, a nap or a reload finds everyone where they should be.
//
// The Driver Ride Pass (fourseasons.js RIDE_PASS, ordered in the Orders app like the Paddock Pass, good for one race
// weekend; BONO opens it too): walk up to any team car or bus while it waits for its drivers and press E. You sit in the
// front passenger seat (on a bus, across the aisle), and once the drivers are in, keys 1 to 0 ask the questions.
import * as THREE from 'three';
import { buildRoadCar, ROADCAR_TYPES } from './gfx/roadcar.js';
import { makeRig, dressRig, animateHuman, settleHuman } from './gfx/human.js';
import { TEAMS } from './cotarace.js';
import { DRIVE, RIDE_BUSY } from './cotaweekend.js';
import { at as A } from './cotalayout.js';
import { QUESTIONS, ANSWERS } from './driverchat.js';
import { mergeParts, PART_MAT } from './util.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { sign } from './terminal.js';

// ---------------------------------------------------------------- the vehicles
// black, or the team's colours; Papaya Racing and Blue Bull Racing bring a team bus
export const TEAM_RIDES = {
  Papaya Racing: { type: 'bus', color: 0xff8000, stripe: 0x17181b, what: 'team bus' },
  Rosso Racing: { type: 'suv', color: 0xc8000a, stripe: 0xf2c12e, what: 'team car' },
  'Blue Bull Racing': { type: 'bus', color: 0x1e2a5a, stripe: 0xdb0a40, what: 'team bus' },
  Silver Arrow: { type: 'suv', color: 0x111214, what: 'black car' },
  'British Green': { type: 'suv', color: 0x00594f, stripe: 0xcedc00, what: 'team car' },
  Blue Team: { type: 'suv', color: 0x0a3fb5, stripe: 0xf2f2f2, what: 'team car' },
  Blue Pink Racing: { type: 'suv', color: 0x0090ff, stripe: 0xff87bc, what: 'team car' },
  American Racing: { type: 'suv', color: 0x111214, what: 'black car' },
  'Junior Bull': { type: 'suv', color: 0xf4f4f4, stripe: 0x1634cb, what: 'team car' },
  German Luxury: { type: 'sedan', color: 0xb9bfc7, stripe: 0xf50537, what: 'team car' },
  Luxury American: { type: 'suv', color: 0x111214, what: 'black car' },
};
const HOTEL_LANE = 662, HOTEL_STOP = 1926, HOTEL_DOOR = { x: 1955, z: 671.6 }, HOTEL_KEEP_CLEAR = [1987, 2006];   // (x: the crossing at x 1996)
const GAP = 3.4;                                                 // metres between the cars, nose to tail
const WALK_V = 1.55;                                             // m/s, the drivers' walk

// the convoy, front to back
function convoyList() {
  const L = [{ kind: 'police' }, { kind: 'police' }];
  TEAMS.forEach((t, ti) => L.push({ kind: 'team', team: t, ti, ...TEAM_RIDES[t.name] }));
  L.push({ kind: 'police' });
  // the line in front of the hotel starts at x HOTEL_STOP and runs east; the crossing with the x 1996 street (kerb to kerb
  // and both crosswalks) is kept clear, so the car that would stand in it waits behind it instead, and the convoy keeps
  // that space between those two cars all the way (the police hold the traffic)
  let off = 0;
  for (const v of L) {
    v.type = v.type || 'police'; v.L = ROADCAR_TYPES[v.type].L; v.W = ROADCAR_TYPES[v.type].W;
    const x0 = HOTEL_STOP + off, x1 = x0 + v.L;
    if (x1 > HOTEL_KEEP_CLEAR[0] && x0 < HOTEL_KEEP_CLEAR[1]) off = HOTEL_KEEP_CLEAR[1] - HOTEL_STOP;
    v.off = off; off += v.L + GAP;
  }
  return { list: L, span: off - GAP };
}

// ---------------------------------------------------------------- the day, from the clock (pure; tested in node)
// legs: A (cars arrive at the hotel), B (to TX Speedway), C (back to the hotel), E (cars leave for the night)
export function rideDay(day) {
  const D = DRIVE.depart[day] ?? 7.5, T = DRIVE.trip, Lv = DRIVE.leave[day] ?? 18;
  return { D, T, Lv, legs: { A: [D - 0.55, D - 0.42], B: [D, D + T], C: [Lv, Lv + T], E: [Lv + T + 0.3, Lv + T + 0.42] } };
}
// where the convoy is at hour h of day: { leg, k } moving (k 0..1 through the leg), { park: 'hotel' | 'cota' }, or null
export function convoyAt(day, h) {
  const { legs } = rideDay(day);
  for (const id of ['A', 'B', 'C', 'E']) { const [a, b] = legs[id]; if (h >= a && h < b) return { leg: id, k: (h - a) / (b - a) }; }
  if (h < legs.A[0] || h >= legs.E[1]) return null;
  if (h < legs.B[0]) return { park: 'hotel', next: 'B' };
  if (h < legs.C[0]) return { park: 'cota', next: 'C' };
  return { park: 'hotel', next: 'E' };
}
// the timetable, for boards and the phone: where the drivers leave from on each day
export function rideTimetable() {
  return [1, 2, 3].map((day) => { const r = rideDay(day); return { day, out: { from: 'Four Seasons Hotel Austin', to: 'TX Speedway paddock', at: r.D }, back: { from: 'TX Speedway paddock', to: 'Four Seasons Hotel Austin', at: r.Lv } }; });
}

export { RIDE_BUSY };

// ---------------------------------------------------------------- paths
// a path is a list of points [x, z, v, flags]; flags: 1 = in the dark (inside the tunnel), 2 = under the ground
function densify(P, step) {
  const out = [P[0]];
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) { const u = k / n; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, u < 0.5 ? a[2] : b[2], u < 0.5 ? a[3] : b[3]]); }
  }
  return out;
}
function chaikin(P, it) {
  for (let r = 0; r < it; r++) {
    const Q = [P[0]];
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2], a[3]], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, b[2], b[3]]); }
    Q.push(P[P.length - 1]); P = Q;
  }
  return P;
}
// a smooth path with distances and the time (at its own speeds, slowed for sharp turns) to reach each point
export function makePath(raw) {
  const P = chaikin(densify(raw, 6), 3);
  const n = P.length, s = new Float64Array(n), t = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const head = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  const v = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let j0 = i, j1 = i; while (j0 > 0 && s[i] - s[j0] < 9) j0--; while (j1 < n - 1 && s[j1] - s[i] < 9) j1++;
    let d = head(j1) - head(j0); while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    v[i] = Math.abs(d) > 0.6 ? Math.min(P[i][2], 6) : Math.abs(d) > 0.25 ? Math.min(P[i][2], 11) : P[i][2];
  }
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + (s[i] - s[i - 1]) / Math.max(1, (v[i] + v[i - 1]) / 2);
  return { P, s, t, L: s[n - 1], T: t[n - 1] };
}
const find = (arr, v) => { let lo = 0, hi = arr.length - 1; if (v <= arr[0]) return 0; if (v >= arr[hi]) return hi - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (arr[m] <= v) lo = m; else hi = m; } return lo; };
export function pointAt(p, sv, out) {
  sv = Math.max(0, Math.min(p.L, sv));
  const i = find(p.s, sv), a = p.P[i], b = p.P[i + 1] || a, u = (sv - p.s[i]) / Math.max(1e-6, p.s[i + 1] - p.s[i]);
  out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.f = u < 0.5 ? a[3] : b[3];
  return out;
}
export function sAtTime(p, tv) {
  if (tv <= 0) return 0; if (tv >= p.T) return p.L;
  const i = find(p.t, tv);
  return p.s[i] + (p.s[i + 1] - p.s[i]) * (tv - p.t[i]) / Math.max(1e-6, p.t[i + 1] - p.t[i]);
}

// ---------------------------------------------------------------- the places, in the straight's measure (cotalayout at(a, n))
// the drivers' car park is in the infield just east of the paddock's gate (a 86, n 64..90): a westbound lane at n 104 from
// the tunnel, a turning loop at a 118, the eastbound lane at n 90 where the cars wait, and back to the tunnel at a 420.
export const CARPARK = { a0: 104, a1: 432, n0: 84, n1: 110, laneIn: 104, laneOut: 90, stopA: 0 };   // (stopA set below)
// other vehicles that use the tunnel (the Paddock Shuttle, paddockbus.js): { x, z } each; the barriers lift for them too
export const TUNNEL_TRAFFIC = new Set();
export const TUNNEL = { fan: { a: 550, n0: -124, n1: -100 }, infield: { a: 420, n0: 60, n1: 82 } };  // portals: mouth .. back


export function buildDriverRides(scene, { heightAt, roadY = () => null, path, dropEnd, env = {} }) {
  const group = new THREE.Group(); group.name = 'driver-rides'; scene.add(group);
  const { list: VEH, span } = convoyList();
  CARPARK.stopA = 126 + span;
  const gy = (x, z) => roadY(x, z) ?? heightAt(x, z);
  const AN = (a, n, v = 10, f = 0) => { const [x, z] = A(a, n); return [x, z, v, f]; };
  const W = (x, z, v = 12, f = 0) => [x, z, v, f];
  const fromTaxi = (x0, z0, x1, z1) => { const r = path(x0, z0, x1, z1); return r.pts.map((p, i) => [p[0], p[1], r.hw[i] || r.hw[i + 1] ? 25 : 12, 0]); };
  // the shared stretches where the cars stand in line (exactly `span` long, so one leg ends where the next begins)
  const QH = [W(HOTEL_STOP + span, HOTEL_LANE), W(HOTEL_STOP, HOTEL_LANE)];
  const QP = [AN(CARPARK.stopA - span, CARPARK.laneOut, 8), AN(CARPARK.stopA, CARPARK.laneOut, 8)];
  const fanIn = [AN(548, -160, 8), AN(553, -146, 8), AN(552.5, -132, 8), AN(552.5, -124, 7), AN(552.5, -109, 7, 1), AN(552.5, -102, 12, 3), AN(422.5, 62, 12, 3), AN(422.5, 67, 7, 1), AN(422.5, 82, 7)];
  const fanOut = [AN(417.5, 82, 7), AN(417.5, 67, 7, 1), AN(417.5, 62, 12, 3), AN(547.5, -102, 12, 3), AN(547.5, -109, 7, 1), AN(547.5, -124, 7), AN(547.5, -138, 8), AN(549, -156, 8)];
  const infieldIn = [AN(422.5, 90, 8), AN(416, 100, 8), AN(404, CARPARK.laneIn, 8), AN(124, CARPARK.laneIn, 8), AN(114, CARPARK.laneIn - 2.5, 6), AN(110.5, 97, 6), AN(114, CARPARK.laneOut + 2.5, 6), AN(122, CARPARK.laneOut, 7)];
  const infieldOut = [AN(398, CARPARK.laneOut, 8), AN(411, 87, 7), AN(417.5, 82, 7)];
  const drop = [dropEnd.x, dropEnd.z];
  const paths = {
    A: makePath([W(2200, HOTEL_LANE), W(2120, HOTEL_LANE), ...QH]),
    B: makePath([...QH, W(1920, 658), W(1918, 648), ...fromTaxi(1918, 640, drop[0], drop[1]).slice(1), ...fanIn, ...infieldIn, ...QP]),
    C: makePath([...QP, ...infieldOut, ...fanOut.slice(1), ...fromTaxi(drop[0], drop[1], 2118, 600), W(2118, 640), W(2115, 656), W(2106, HOTEL_LANE), ...QH]),
    E: makePath([...QH, W(1920, 658), W(1918, 640), W(1918, 520)]),
  };
  // (the cars of a leg go from their place in the first span of the path to their place in the last)
  for (const id in paths) { const p = paths[id]; p.t0 = p.t[find(p.s, span)]; }

  // ---- the vehicles
  const lampRed = new THREE.MeshBasicMaterial({ color: 0xff2a1e, toneMapped: false }), lampBlue = new THREE.MeshBasicMaterial({ color: 0x2a6bff, toneMapped: false }), lampOff = new THREE.MeshBasicMaterial({ color: 0x1c1d22 });
  const lampGeo = new THREE.BoxGeometry(0.3, 0.09, 0.16);
  const chauffeurLook = { shirt: 0x17181b, pants: 0x17181b, skin: 0xc68a5a, hair: 0x1d1510, shoes: 0x111111, shortSleeve: false };
  const cars = VEH.map((v) => {
    const g = buildRoadCar({ type: v.type, color: v.kind === 'police' ? 0xf4f5f6 : v.color, stripe: v.stripe });
    g.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
    const S = ROADCAR_TYPES[v.type], lamps = [];
    if (v.kind === 'police') for (const sd of [-1, 1]) { const m = new THREE.Mesh(lampGeo, lampOff); m.position.set(sd * 0.32, 1.585, -0.12); g.add(m); lamps.push({ m, side: sd }); }
    g.visible = false; group.add(g);
    // a blocker that goes with the car, so you walk round it, not through it (lifted while it is out of sight, in the
    // tunnel, or the car you are riding in)
    const blk = env.addBlocker ? env.addBlocker(0, 0, 0, v.W / 2, v.L / 2, -1e9) : null;
    const c = { ...v, g, S, lamps, blk, H: S.H, x: 0, z: 0, yaw: 0, dark: false };
    if (v.kind === 'team') {
      // seats: chauffeur, you (front passenger / across the aisle on a bus) and the two drivers (back row / bus seats)
      const bus = v.type === 'bus';
      c.seats = bus
        ? { chauffeur: [0.75, 1.18, 4.2], you: [-0.78, 1.05, 2.2], d: [[0.78, 1.05, 2.2], [0.78, 1.05, 1.35]] }
        : { chauffeur: [S.seat.x, S.seat.y, S.seat.z], you: [-S.seat.x, S.seat.y, S.seat.z], d: [[S.seat.x, S.seat.y, S.seat.z - (v.type === 'suv' ? 0.98 : 0.9)], [-S.seat.x, S.seat.y, S.seat.z - (v.type === 'suv' ? 0.98 : 0.9)]] };
      const ch = person(chauffeurLook, 0.64); sit(ch.rig, c.seats.chauffeur[1], 0.64); ch.g.position.set(c.seats.chauffeur[0], 0, c.seats.chauffeur[2]); g.add(ch.g);
      c.ride = {
        name: `${v.team.name} ${v.what}`, emoji: v.type === 'bus' ? '🚌' : '🚗', driverRide: true, board: { x: 0, z: 0 }, mounts: [g],
        seat: { x: c.seats.you[0], y: c.seats.you[1] - 0.46, z: c.seats.you[2] }, camDist: bus ? 15 : 9,
        eye: new THREE.Vector3(c.seats.you[0], c.seats.you[1] + 0.58, c.seats.you[2] + 0.05),
        canExit: () => !moving, onKey: (code) => askKey(code), justArrived: false,
      };
    }
    return c;
  });
  const teamCar = (ti) => cars.find((c) => c.ti === ti);

  // ---- people (the human rig, scaled to real size like cota.js's paddock walkers)
  function person(look, scale) {
    const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
    const g = new THREE.Group(); g.add(rig.root); animateHuman(rig, { speed: 0 }, 0);
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.__noCull = true; m.userData.noCull = true; } });
    return { rig, g };
  }
  function sit(rig, y, scale) { for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.45; if (l.userData.knee) l.userData.knee.rotation.x = 1.45; } rig.armL.rotation.x = rig.armR.rotation.x = -0.35; rig.root.position.y = y - 1.385 * scale; }
  function standUp(rig) { for (const l of [rig.legL, rig.legR]) { l.rotation.x = 0; if (l.userData.knee) l.userData.knee.rotation.x = 0; } rig.armL.rotation.x = rig.armR.rotation.x = 0; rig.root.position.y = 0; }
  const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
  const drivers = [];
  TEAMS.forEach((t, ti) => t.drivers.forEach(([name, code, num], k) => {
    const i = ti * 2 + k, scale = 0.65 + (i % 5) * 0.012;
    const P = person({ shirt: t.c[0], pants: t.c[0] === 0xf4f4f4 ? 0x1d1d1d : t.c[0], skin: SKIN[i % 4], hatStyle: 'cap', hatColor: t.c[1], hair: 0x3a2a1c, shoes: 0x1d1d1d, shortSleeve: false }, scale);
    P.g.visible = false; group.add(P.g);
    const mid = -480 + 43.6 / 2 + ti * 43.6, sd = k ? 1 : -1;
    drivers.push({ name, code, num, team: t, ti, k, scale, ...P, home: [mid + sd * 5, 88.5], street: mid + sd * 5, where: null, sitting: false });
  }));

  // where a car stands when the convoy is parked at a leg's start (atEnd false) or end (true)
  const _p = { x: 0, z: 0, f: 0 }, _q = { x: 0, z: 0, f: 0 };
  function placeOn(p, sLead, c, out) {
    const sc = sLead - c.off - c.L / 2;
    pointAt(p, sc + c.L * 0.35, _p); pointAt(p, sc - c.L * 0.35, _q);
    out.x = (_p.x + _q.x) / 2; out.z = (_p.z + _q.z) / 2; out.yaw = Math.atan2(_p.x - _q.x, _p.z - _q.z);
    pointAt(p, sc, _p); out.f = _p.f;
    return out;
  }
  // a car's door for the drivers: the left side (the kerb at the hotel, away from the traffic lane in the car park)
  function doorOf(c, pose, extra = 0.55) {
    const lx = Math.cos(pose.yaw), lz = -Math.sin(pose.yaw), fx = Math.sin(pose.yaw), fz = Math.cos(pose.yaw), back = c.type === 'bus' ? 3.6 : -0.7;
    return [pose.x + lx * (c.W / 2 + extra) + fx * back, pose.z + lz * (c.W / 2 + extra) + fz * back];
  }
  const parked = { hotel: VEH.map((c) => placeOn(paths.B, span, c, {})), cota: VEH.map((c) => placeOn(paths.B, paths.B.L, c, {})) };
  const parkedC = VEH.map((c) => placeOn(paths.C, span, c, {}));   // (the same places as parked.cota, by construction)

  // ---- the drivers' walks: lists of points, from the clock
  const toP = (a, n) => A(a, n);
  function walkHotelToCar(d) { const c = teamCar(d.ti), [dx, dz] = doorOf(c, parked.hotel[cars.indexOf(c)]); const sx = HOTEL_DOOR.x + (d.k ? 0.7 : -0.7); return [[sx, HOTEL_DOOR.z], [sx, 668.8], [dx + (d.k ? 0.6 : -0.6), 668.6], [dx + (d.k ? 0.6 : -0.6), dz]]; }
  function walkCarToPaddock(d) {
    const c = teamCar(d.ti), [dx, dz] = doorOf(c, parked.cota[cars.indexOf(c)]);
    return [[dx, dz], toP(...aOf(dx, dz, 96.5)), toP(100, 96.5), toP(92, 82), toP(86, 77), toP(72, 76), toP(d.street, 76), toP(d.home[0], d.home[1])];
  }
  // (a point at the same distance along the straight as (x, z), at n)
  function aOf(x, z, n) { const [ox, oz] = A(0, 0), [ux, uz] = [A(1, 0)[0] - ox, A(1, 0)[1] - oz]; return [(x - ox) * ux + (z - oz) * uz, n]; }
  function walkPaddockToCar(d) { return walkCarToPaddock(d).slice().reverse(); }
  function walkCarToHotel(d) { return walkHotelToCar(d).slice().reverse(); }
  const walkLen = (w) => { let L = 0; for (let i = 1; i < w.length; i++) L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); return L; };
  function walkPoint(w, sv, out) {
    let i = 1; for (; i < w.length - 1; i++) { const l = Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); if (sv <= l) break; sv -= l; }
    const a = w[i - 1], b = w[i], l = Math.max(1e-6, Math.hypot(b[0] - a[0], b[1] - a[1])), u = Math.max(0, Math.min(1, sv / l));
    out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  }
  // build the walks once; their times depend on the day
  for (const d of drivers) { d.w1 = walkHotelToCar(d); d.w2 = walkCarToPaddock(d); d.w3 = walkPaddockToCar(d); d.w4 = walkCarToHotel(d); for (const k of ['w1', 'w2', 'w3', 'w4']) d[k + 'L'] = walkLen(d[k]); }
  const HOUR = () => (env.dayCycle || 7680) / 24;               // real seconds in a game hour
  // what a driver is doing at hour h: { st: 'hotel' | 'paddock' | 'car' | 'walk', w, s }
  function driverAt(d, day, h) {
    const r = rideDay(day), hs = HOUR(), stag = (d.ti * 2 + d.k) * 0.0045;
    const walk = (w, L, t0) => ({ st: 'walk', w, s: Math.min(L, (h - t0) * hs * WALK_V) });
    const t1 = r.D - 0.38 + stag, t1e = t1 + d.w1L / WALK_V / hs;
    const t2 = r.D + r.T + 0.02 + stag, t2e = t2 + d.w2L / WALK_V / hs;
    const t3e = r.Lv - 0.03 - (0.1 - stag) * 0.3, t3 = t3e - d.w3L / WALK_V / hs;
    const t4 = r.Lv + r.T + 0.02 + stag, t4e = t4 + d.w4L / WALK_V / hs;
    if (h < t1) return { st: 'hotel' };
    if (h < t1e) return walk(d.w1, d.w1L, t1);
    if (h < t2) return { st: 'car', leg: 'B' };
    if (h < t2e) return walk(d.w2, d.w2L, t2);
    if (h < t3) return { st: 'paddock' };
    if (h < t3e) return walk(d.w3, d.w3L, t3);
    if (h < t4) return { st: 'car', leg: 'C' };
    if (h < t4e) return walk(d.w4, d.w4L, t4);
    return { st: 'hotel' };
  }

  const gates = [];                         // the tunnel barriers: { lift, x, z, up, blk }
  // ---- the drivers' car park and the two tunnel portals (static)
  {
    // the paving: the car park and its lanes, laid on the ground in the straight's frame
    const pave = (a0, a1, n0, n1, col) => {
      const na = Math.ceil((a1 - a0) / 4), nn = Math.ceil((n1 - n0) / 4), tile = GROUND_TILE.asphalt || 6, c = new THREE.Color(col);
      const pos = [], uv = [], cl = [], idx = [];
      for (let j = 0; j <= nn; j++) for (let i = 0; i <= na; i++) { const [x, z] = A(a0 + (a1 - a0) * i / na, n0 + (n1 - n0) * j / nn); pos.push(x, heightAt(x, z) + 0.08, z); uv.push(x / tile, z / tile); cl.push(c.r, c.g, c.b); }
      for (let j = 0; j < nn; j++) for (let i = 0; i < na; i++) { const p = j * (na + 1) + i, q = p + 1, r2 = p + na + 1, s2 = r2 + 1; idx.push(p, q, r2, q, s2, r2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      const m = new THREE.Mesh(g, groundMaterial('asphalt')); m.receiveShadow = true; group.add(m);
    };
    pave(CARPARK.a0, CARPARK.a1, CARPARK.n0, CARPARK.n1, 0x6d6f73);
    pave(412, 428, 60, CARPARK.n0, 0x6d6f73);                                   // up to the infield portal
    pave(542, 558, -138, -100, 0x6d6f73);                                       // from the drop-off to the fan portal
    const parts = [], YAW = Math.atan2(A(1, 0)[0] - A(0, 0)[0], A(1, 0)[1] - A(0, 0)[1]);
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const P = (geo, color, a, n, y, ry = 0) => { const [x, z] = A(a, n); parts.push({ geo, color, x, y: heightAt(x, z) + y, z, ry: YAW + ry }); };
    // lane markings: dashes between the lanes, the waiting bays' white lines
    for (let a = 130; a < 400; a += 8) P(B(3, 0.02, 0.14), 0xf2f2ec, a, (CARPARK.laneIn + CARPARK.laneOut) / 2, 0.1, Math.PI / 2);
    for (let a = 126; a <= CARPARK.stopA; a += 6) P(B(4.6, 0.02, 0.12), 0xf2c12e, a, CARPARK.laneOut + 4.4, 0.1);
    // lamps along the north edge
    const lamp = (a, n) => { P(new THREE.CylinderGeometry(0.09, 0.13, 7, 16), 0x3a3d42, a, n, 3.6); P(B(0.9, 0.12, 0.3), 0x3a3d42, a, n - 0.3, 7.1); P(B(0.6, 0.05, 0.24), 0xfff4d6, a, n - 0.3, 7.03); const [x, z] = A(a, n); env.addBlocker && env.addBlocker(x, z, YAW, 0.15, 0.15, heightAt(x, z) + 7.2); };
    for (let a = 140; a <= 400; a += 65) lamp(a, CARPARK.n1 + 0.6);
    // a closed six-sided block from 8 corners [a, n, height above the ground] (0-3 the bottom ring, 4-7 the top ring in the
    // same order), faces wound outward: for the grass banks and the sloping wing walls
    const hexa = (pts) => {
      const V = pts.map(([a, n, dy]) => { const [x, z] = A(a, n); return new THREE.Vector3(x, heightAt(x, z) + dy, z); });
      const cen = V.reduce((m, v) => m.add(v), new THREE.Vector3()).multiplyScalar(1 / 8);
      const pos = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3(), fc = new THREE.Vector3();
      for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
        const q = f.map((k) => V[k]);
        fc.set(0, 0, 0); for (const v of q) fc.add(v); fc.multiplyScalar(0.25);
        e1.subVectors(q[2], q[0]); e2.subVectors(q[3], q[1]); nn.crossVectors(e1, e2);
        if (nn.lengthSq() < 1e-8) continue;
        const ord = nn.dot(fc.clone().sub(cen)) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const k of ord) pos.push(q[k].x, q[k].y, q[k].z);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      return g;
    };
    const lawnGeos = [];
    const mergeGeos = (gs) => { let n = 0; for (const g of gs) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return out; };
    // a portal, set into a grass bank so the road runs smoothly in: wing walls that rise from knee height at the mouth to
    // the roof, a roof over the back two-thirds with grass on it, black inside, lamps under the headwall, and a barrier
    // with a guard's hut that only lifts for the team cars (nobody walks in: blockers across the mouth and over the bank)
    const portal = (a, nMouth, nBack, dir, title) => {
      const len = Math.abs(nBack - nMouth), nc = (nMouth + nBack) / 2, w = 11, hw = w / 2, nHead = nMouth + dir * len * 0.32, nEnd = nBack + dir * 6;
      const wallX = (s) => a + s * (hw + 0.3);
      for (const s of [-1, 1]) {
        const i0 = a + s * hw, o0 = a + s * (hw + 0.6);
        parts.push({ geo: hexa([[i0, nMouth, -0.2], [o0, nMouth, -0.2], [o0, nHead, -0.2], [i0, nHead, -0.2], [i0, nMouth, 0.9], [o0, nMouth, 0.9], [o0, nHead, 5.2], [i0, nHead, 5.2]]), color: 0xb9b6ae });
        parts.push({ geo: hexa([[i0, nHead, -0.2], [o0, nHead, -0.2], [o0, nBack, -0.2], [i0, nBack, -0.2], [i0, nHead, 5.2], [o0, nHead, 5.2], [o0, nBack, 5.2], [i0, nBack, 5.2]]), color: 0xb9b6ae });
        const [x, z] = A(wallX(s), nc); env.addBlocker && env.addBlocker(x, z, YAW, len / 2, 0.3, heightAt(x, z) + 5.2);
        // the bank beside the walls: sloping down to the ground in front, to the sides and behind
        const bi = a + s * (hw + 0.6), bo = a + s * (hw + 8), bt = a + s * (hw + 1.8);
        lawnGeos.push(hexa([[bi, nMouth, -0.3], [bo, nMouth + dir * 2, -0.3], [bo, nEnd, -0.3], [bi, nEnd, -0.3], [bi, nHead, 5.15], [bt, nHead, 5.15], [bt, nBack, 5.15], [bi, nBack, 5.15]]));
        const [fx, fz] = A(a + s * (hw + 4), (nMouth + nHead) / 2); env.addBlocker && env.addBlocker(fx, fz, YAW, len * 0.16, 3.4, heightAt(fx, fz) + 3);
      }
      // grass on the roof, and the bank behind it
      lawnGeos.push(hexa([[a - hw - 0.6, nHead, 5.0], [a + hw + 0.6, nHead, 5.0], [a + hw + 0.6, nBack, 5.0], [a - hw - 0.6, nBack, 5.0], [a - hw - 0.6, nHead + dir * 0.6, 5.3], [a + hw + 0.6, nHead + dir * 0.6, 5.3], [a + hw + 0.6, nBack, 5.3], [a - hw - 0.6, nBack, 5.3]]));
      lawnGeos.push(hexa([[a - hw - 0.6, nBack, -0.3], [a + hw + 0.6, nBack, -0.3], [a + hw + 0.6, nEnd, -0.3], [a - hw - 0.6, nEnd, -0.3], [a - hw - 0.6, nBack, 5.3], [a + hw + 0.6, nBack, 5.3], [a + hw + 0.6, nBack + dir * 0.4, 5.3], [a - hw - 0.6, nBack + dir * 0.4, 5.3]]));
      { const nb = (nHead + nEnd) / 2, [x, z] = A(a, nb); env.addBlocker && env.addBlocker(x, z, YAW, Math.abs(nEnd - nHead) / 2, hw + 8, heightAt(x, z) + 5.6); }
      P(B(len * 0.68, 0.6, w + 1.2), 0xa9a69e, a, nBack - dir * len * 0.34, 4.9);                       // roof
      P(B(0.6, 1.4, w + 1.2), 0xb9b6ae, a, nHead, 4.5);                                                   // headwall at the roof's edge
      for (let k = -2; k <= 2; k++) P(B(0.3, 0.08, 1.2), 0xfff1c8, a + k * 2.1, nHead + dir * 0.5, 3.78); // lamps under it
      P(B(0.3, 4.6, w), 0x050506, a, nBack, 2.3);                                                         // the dark back
      P(B(len * 0.66, 4.5, w), 0x0a0a0c, a, nBack - dir * len * 0.33, 2.25);                             // the darkness under the roof (cars disappear into it)
      P(B(len * 0.32, 0.02, 0.25), 0xf2f2ec, a, nMouth + dir * len * 0.16, 0.1);     // centre line at the mouth
      const [sx, sz] = A(a, nHead - dir * 0.32);
      sign(group, title, '#17181b', '#ffffff', w - 0.6, 0.9, sx, heightAt(sx, sz) + 4.5, sz, YAW + (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI, { sub: null, font: 'bold 60px "Segoe UI", Verdana, sans-serif' });
      // the barrier, 2 m out from the mouth: a post on one side, a red and white arm across both lanes
      const nG = nMouth - dir * 2, postA = a + hw - 0.4;
      P(B(0.36, 1.15, 0.36), 0xd8d8d2, postA, nG, 0.575);
      P(B(0.5, 0.5, 0.7), 0xc8102e, postA, nG, 1.2);
      const pivot = new THREE.Group(); { const [x, z] = A(postA, nG); pivot.position.set(x, heightAt(x, z) + 1.2, z); } pivot.rotation.y = YAW; group.add(pivot);
      const lift = new THREE.Group(); pivot.add(lift);
      const armLen = w - 1.2, white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }), red = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.5 });
      { const m = new THREE.Mesh(B(0.14, 0.14, armLen), white); m.position.z = -armLen / 2 - 0.3; lift.add(m); }
      for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(B(0.16, 0.16, armLen / 10), red); m.position.z = -0.3 - armLen / 10 * (2 * k + 1.5); lift.add(m); }
      { const [x, z] = A(a, nG); const blk = env.addBlocker ? env.addBlocker(x, z, YAW, 0.25, hw, heightAt(x, z) + 2.4) : null; gates.push({ lift, x, z, up: 0, blk }); }
      // a sign on the arm's post, and the guard's hut beside the road
      { const [x, z] = A(postA + 0.1, nG - dir * 0.3); sign(group, 'NO ENTRY · TEAM CARS ONLY', '#c8102e', '#ffffff', 2.2, 0.36, x, heightAt(x, z) + 1.75, z, YAW + (dir > 0 ? -Math.PI / 2 : Math.PI / 2), { sub: null, font: 'bold 44px "Segoe UI", Verdana, sans-serif' }); }
      { const ha = a + hw + 2.8, hn = nMouth - dir * 4.5;
        P(B(2.4, 2.6, 2.4), 0xe8e4da, ha, hn, 1.3); P(B(2.8, 0.2, 2.8), 0x3a3d42, ha, hn, 2.7);
        P(B(0.05, 0.9, 1.6), 0x9fc4dc, ha - 1.22, hn, 1.6, Math.PI / 2); P(B(1.6, 0.9, 0.05), 0x9fc4dc, ha, hn, 1.6, Math.PI / 2);
        const [x, z] = A(ha, hn); env.addBlocker && env.addBlocker(x, z, YAW, 1.2, 1.2, heightAt(x, z) + 2.8);
        const g = makeRig(); dressRig(g, { shirt: 0x1b2a6b, pants: 0x2b2f38, skin: 0xd9a066, hair: 0x2a1a10, shoes: 0x1d1d1d, hatStyle: 'cap', hatColor: 0x1b2a6b }); settleHuman(g, 1);
        const [gx, gz] = A(ha - 1.6, hn); g.root.position.set(gx, heightAt(gx, gz), gz); g.root.rotation.y = YAW + (dir > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI; group.add(g.root); }
    };
    portal(TUNNEL.fan.a, TUNNEL.fan.n0, TUNNEL.fan.n1, 1, "DRIVERS' TUNNEL · TEAM VEHICLES ONLY");
    portal(TUNNEL.infield.a, TUNNEL.infield.n1, TUNNEL.infield.n0, -1, "DRIVERS' TUNNEL · TO AUSTIN");
    { const g = mergeGeos(lawnGeos), n = g.attributes.position.count, cl = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new THREE.Color(0x62843f), tile = GROUND_TILE.lawn || 7;
      for (let k = 0; k < n; k++) { cl[k * 3] = c.r; cl[k * 3 + 1] = c.g; cl[k * 3 + 2] = c.b; uv[k * 2] = g.attributes.position.getX(k) / tile; uv[k * 2 + 1] = (g.attributes.position.getZ(k) + g.attributes.position.getY(k)) / tile; }
      g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, groundMaterial('lawn')); m.receiveShadow = true; m.castShadow = true; group.add(m); }
    // the car park's sign by the paddock gate
    { const a = 104, n = 100; for (const dn of [-2.4, 2.4]) P(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 16), 0x3a3d42, a, n + dn, 1.8); P(B(5.2, 1.5, 0.14), 0x16181c, a, n, 2.9);
      const [x, z] = A(a - 0.09, n); sign(group, "DRIVERS' CARS", '#c8102e', '#ffffff', 4.9, 0.6, x, heightAt(x, z) + 3.3, z, YAW + Math.PI, { sub: null });
      const [x2, z2] = A(a - 0.09, n); sign(group, 'TEAM CARS & BUSES · RIDE PASS HOLDERS', '#16181c', '#ffffff', 4.9, 0.7, x2, heightAt(x2, z2) + 2.6, z2, YAW + Math.PI, { font: 'bold 44px "Segoe UI", Verdana, sans-serif' });
      const [bx, bz] = A(a, n); env.addBlocker && env.addBlocker(bx, bz, YAW, 2.6, 0.12, heightAt(bx, bz) + 3.7); }
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  // footprints, for the overlap check
  const footprints = [
    { name: "drivers' car park", a0: CARPARK.a0, a1: CARPARK.a1, n0: CARPARK.n0, n1: CARPARK.n1 },
    { name: "drivers' tunnel (infield portal)", a0: TUNNEL.infield.a - 14, a1: TUNNEL.infield.a + 14, n0: TUNNEL.infield.n0 - 6, n1: TUNNEL.infield.n1 + 7 },
    { name: "drivers' tunnel (fan portal)", a0: TUNNEL.fan.a - 14, a1: TUNNEL.fan.a + 14, n0: TUNNEL.fan.n0 - 7, n1: TUNNEL.fan.n1 + 6 },
  ];

  // ---------------------------------------------------------------- riding along: the questions panel
  let riding = null, lastQ = -1, moving = false, darkK = 0;
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;right:14px;top:90px;width:360px;max-height:70vh;overflow:auto;background:rgba(14,16,22,0.88);color:#fff;font:14px "Segoe UI",Verdana,sans-serif;border-radius:12px;padding:12px 14px;z-index:30;display:none;box-shadow:0 6px 24px rgba(0,0,0,0.4)';
  document.body.appendChild(panel);
  const dark = document.createElement('div');
  dark.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:25;display:flex;align-items:flex-end;justify-content:center;color:#ffd23b;font:600 20px "Segoe UI",Verdana,sans-serif;padding-bottom:18vh';
  dark.textContent = "🚇 Through the drivers' tunnel, under the track…";
  document.body.appendChild(dark);
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function aboard(c) { return drivers.filter((d) => d.ti === c.ti && d.where === 'car'); }
  function paintPanel() {
    if (!riding) { panel.style.display = 'none'; return; }
    const c = riding, ds = aboard(c), names = c.team.drivers.map((x) => x[0]);
    const head = `<div style="font-weight:700;font-size:16px;margin-bottom:2px">${c.ride.emoji} ${esc(c.team.name)} ${esc(c.what)}</div><div style="color:#9fb0cc;margin-bottom:8px">with ${esc(names.join(' and '))}</div>`;
    if (!ds.length) { panel.innerHTML = head + `<div style="color:#ffd23b">Waiting for ${esc(names.join(' and '))} to get in…</div><div style="color:#9fb0cc;margin-top:8px">${moving ? '' : 'Press E to get out.'}</div>`; panel.style.display = 'block'; return; }
    let ans = '';
    if (lastQ >= 0) ans = `<div style="margin:6px 0 10px;padding:8px 10px;background:#1d2534;border-radius:8px"><div style="color:#ffd23b;margin-bottom:6px">You: "${esc(QUESTIONS[lastQ])}"</div>${ds.map((d) => `<div style="margin-bottom:6px"><b>${esc(d.name.split(' ').pop())}:</b> "${esc((ANSWERS[d.code] || [])[lastQ] || 'Good question! Let me think about it.')}"</div>`).join('')}</div>`;
    panel.innerHTML = head + ans + QUESTIONS.map((q, i) => `<div data-q="${i}" style="cursor:pointer;padding:4px 6px;border-radius:6px;${i === lastQ ? 'background:#2a3550;' : ''}"><b style="color:#ffd23b">${(i + 1) % 10}</b> · ${esc(q)}</div>`).join('') + `<div style="color:#9fb0cc;margin-top:8px">Keys 1 to 0 ask a question. ${moving ? 'We are on the move!' : 'Press E to get out.'}</div>`;
    panel.querySelectorAll('[data-q]').forEach((el) => el.addEventListener('click', () => ask(+el.dataset.q)));
    panel.style.display = 'block';
  }
  function ask(i) { if (!riding || !aboard(riding).length) return false; lastQ = i; paintPanel(); if (env.note) env.note('driverchat'); return true; }
  function askKey(code) { const m = /^Digit(\d)$/.exec(code) || /^Numpad(\d)$/.exec(code); if (!m) return false; const n = +m[1]; return ask(n === 0 ? 9 : n - 1); }

  // ---------------------------------------------------------------- the clock and the frame
  function clockNow() {
    const w = env.weekend && env.weekend();
    if (w && w.day && Number.isFinite(w.hour)) return { day: w.day, h: w.hour };
    const t = env.clockT ? env.clockT() : 0;
    return { day: 1, h: 6 + (((t % 1) + 1) % 1) * 24 };
  }
  let flash = 0, state = null, painted = 0;
  const _w = { x: 0, z: 0, yaw: 0 }, pose = { x: 0, z: 0, yaw: 0, f: 0 };
  function update(dt, camX, camZ) {
    const { day, h } = clockNow();
    const st = convoyAt(day, h);
    state = st;
    flash += dt; const on = Math.floor(flash * 4) % 2;
    moving = !!(st && st.leg);
    let near = false, playerDark = false;
    cars.forEach((c, i) => {
      let p = null, sLead = 0;
      if (st && st.leg) { p = paths[st.leg]; const k = st.k; sLead = sAtTime(p, p.t0 + k * (p.T - p.t0)) + 0; if (k > 0.999) sLead = p.L; sLead = Math.max(sLead, span); }
      else if (st && st.park === 'hotel') { p = st.next === 'B' ? paths.B : paths.C; sLead = st.next === 'B' ? span : p.L; }
      else if (st && st.park === 'cota') { p = paths.B; sLead = p.L; }
      if (!p) { c.g.visible = false; c.pose = null; if (c.blk) c.blk.topY = -1e9; return; }
      placeOn(p, sLead, c, pose);
      c.x = pose.x; c.z = pose.z; c.yaw = pose.yaw; c.dark = !!(pose.f & 1);
      const under = !!(pose.f & 2);
      c.g.position.set(pose.x, under ? gy(pose.x, pose.z) - 7 : gy(pose.x, pose.z) + 0.02, pose.z);
      c.g.rotation.y = pose.yaw;
      c.pose = { x: pose.x, z: pose.z, yaw: pose.yaw };
      const close = Math.hypot(pose.x - camX, pose.z - camZ) < 1600;
      if (close) near = true;
      c.g.visible = close && (!c.dark || riding === c);
      if (riding === c && c.dark) playerDark = true;
      if (c.blk) {
        const solid = !c.dark && !under && riding !== c && Math.hypot(pose.x - camX, pose.z - camZ) < 400;
        c.blk.cx = pose.x; c.blk.cz = pose.z; c.blk.cos = Math.cos(pose.yaw); c.blk.sin = Math.sin(pose.yaw);
        c.blk.topY = solid ? c.g.position.y + c.H : -1e9; c.blk.botY = c.g.position.y - 0.5;
      }
      for (const l of c.lamps) l.m.material = moving && (on ^ (l.side > 0 ? 1 : 0)) ? (l.side > 0 ? lampBlue : lampRed) : lampOff;
      if (c.ride) { const [bx, bz] = doorOf(c, c.pose, 1.2); c.ride.board.x = bx; c.ride.board.z = bz - 2; }
    });
    // the barriers lift for a team car coming (and stay solid for anyone on foot)
    for (const gt of gates) {
      let want = cars.some((c) => c.pose && Math.hypot(c.x - gt.x, c.z - gt.z) < 24) ? 1 : 0;
      for (const v of TUNNEL_TRAFFIC) if (Math.hypot(v.x - gt.x, v.z - gt.z) < 26) want = 1;
      gt.up += (want - gt.up) * Math.min(1, dt * 2.5);
      gt.lift.rotation.x = gt.up * 1.45;
    }
    // the tunnel, from inside the car
    darkK += ((playerDark ? 1 : 0) - darkK) * Math.min(1, dt * 3);
    dark.style.opacity = darkK.toFixed(2); dark.style.display = darkK > 0.01 ? 'flex' : 'none';
    // the drivers
    RIDE_BUSY.clear();
    for (const d of drivers) {
      const a = driverAt(d, day, h), c = teamCar(d.ti);
      if (a.st === 'walk' || (a.st === 'car' && st)) RIDE_BUSY.add(d.code);
      if (a.st === 'car' && c.pose) {
        if (d.where !== 'car') { const s = c.seats.d[d.k]; c.g.add(d.g); d.g.position.set(s[0], 0, s[2]); d.g.rotation.set(0, 0, 0); sit(d.rig, s[1], d.scale); d.where = 'car'; }
        d.g.visible = true;
        continue;
      }
      if (d.where === 'car') { group.add(d.g); standUp(d.rig); }
      if (a.st !== 'walk') { d.where = a.st; d.g.visible = false; continue; }
      walkPoint(a.w, a.s, _w);
      d.where = 'walk';
      const close = Math.hypot(_w.x - camX, _w.z - camZ) < 260;
      d.g.visible = close;
      if (!close) continue;
      d.g.position.set(_w.x, heightAt(_w.x, _w.z), _w.z); d.g.rotation.y = _w.yaw;
      animateHuman(d.rig, { speed: WALK_V }, dt);
    }
    // the ride you are on
    if (riding) {
      if (!env.isRiding || !env.isRiding(riding.ride)) { riding = null; lastQ = -1; paintPanel(); }
      else {
        if ((painted -= dt) <= 0) { painted = 0.5; paintPanel(); }
        // at the end of the leg you rode, out you get
        if (riding.rodeLeg && !moving && riding.wasMoving) { riding.ride.justArrived = true; riding.rodeLeg = null; }
        riding.wasMoving = moving;
        if (moving && st && !riding.rodeLeg) riding.rodeLeg = st.leg;
      }
    }
    return near;
  }

  // ---------------------------------------------------------------- walking up to a car: what E does
  const fmt = (x) => { const m = Math.round(x * 60) % 1440, hh = Math.floor(m / 60), mm = m % 60; return `${(hh % 12) || 12}:${String(mm).padStart(2, '0')} ${hh % 24 >= 12 ? 'PM' : 'AM'}`; };
  function nearAction(px, pz) {
    if (!state || state.leg) return null;
    let best = null, bd = 6.5;
    for (const c of cars) {
      if (!c.ride || !c.pose || !c.g.visible) continue;
      const d = Math.hypot(c.pose.x - px, c.pose.z - pz) - c.L / 2;
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return null;
    const c = best, { day, h } = clockNow(), r = rideDay(day), names = c.team.drivers.map((x) => x[0].split(' ').pop()).join(' and ');
    const leaving = state.next === 'B' ? r.D : state.next === 'C' ? r.Lv : null;
    const soon = leaving != null && h >= leaving - 0.5;
    return {
      d: bd, label: soon ? `${c.ride.emoji} Press E — ride with ${names} in the ${c.team.name} ${c.what}` : `${c.ride.emoji} Press E — the ${c.team.name} ${c.what}`,
      go: () => {
        if (!soon) { env.toast && env.toast(`${c.ride.emoji} The ${c.team.name} ${c.what} for ${names}. ${state.next === 'B' ? `It leaves the Four Seasons for TX Speedway at ${fmt(r.D)}.` : state.next === 'C' ? `It leaves the TX Speedway paddock for the Four Seasons at ${fmt(r.Lv)}.` : 'Its drivers are done for the day.'} Ride along with a 🎫 Driver Ride Pass.`, 7000); return; }
        if (!(env.hasPass && env.hasPass())) { env.toast && env.toast(env.passRefusal ? env.passRefusal() : '🎫 You need a Driver Ride Pass. Order one in the 📦 Orders app on your phone.', 8000); return; }
        riding = c; lastQ = -1; c.rodeLeg = null; c.wasMoving = false;
        env.boardRide(c.ride);
        env.toast && env.toast(`${c.ride.emoji} You are in the ${c.team.name} ${c.what}! When ${names} get in, press 1 to 0 to ask them questions.`, 7000);
        paintPanel();
      },
    };
  }

  return {
    group, cars, drivers, paths, footprints, update, nearAction, convoyAt, rideDay, rideTimetable, driverAt: (d, day, h) => driverAt(d, day, h),
    get state() { return state; }, get riding() { return riding; }, ask,
    // where the cars are, so the Cybercabs keep back from them (taxi.js others()): standing in line in front of the hotel
    // (the police hold the traffic) or on the move
    get obstacles() { return cars.filter((c) => c.pose && !c.dark).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw, v: moving ? 10 : 0 })); },
    get info() { return { state, span: +span.toFixed(1), L: Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, Math.round(p.L)])), T: Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, Math.round(p.T - p.t0)])) }; },
  };
}
