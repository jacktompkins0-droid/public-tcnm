// cotamonorail.js — the TX Speedway EXPRESS: a monorail after the Las Vegas Monorail from the main fan zone to the support
// paddock, in F1 team wraps with Brick Blocks F1 cars on board (Michael's ask, 9 Dec 2026: it replaces the box "monorail"
// that stood behind the fan zone shops and went nowhere).
//
// The line: twin concrete beams on T-topped columns, about 3.1 km. It leaves the FAN ZONE station at the east end of
// the fan zone (a 505, beside Turn 1's braking zone), goes up and over the main straight just before Turn 1, across the
// infield and over the track again, to the TURN 15 station (a through stop on a straight behind the Turn 15 Fan
// Village's shop row: a platform on each beam, each with its own stair and glass hall, a walk through the shop row to
// the plaza), then on round two curves to the SUPPORT PADDOCK station beyond the GT3 and Le Mans paddocks. The two end
// stations are termini: escalators from a glass entrance hall up to a concourse across the beam ends.
// Two four-car trains, one on each beam, run fan zone → Turn 15 → paddock → Turn 15 → fan zone on a timetable, half a
// cycle apart, stopping 40 s at each station. You ride in the front seat looking out of the windscreen; at Turn 15,
// E gets you off (main.js asks takeStop()).
// Inside the middle cars: a Brick Blocks F1 car in a glass case; one more on each front dashboard; a life-size brick-built one
// on a plinth outside each end station.
//
// Everything here is built from the shared builders in gfx/monorail.js and gfx/legof1.js.
import * as THREE from 'three';
import { at as A, lapNear, PTS, LAP, TURN15, turn15Local } from './cotalayout.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { buildMonorailCar, beamGeometry, pierParts, buildMonorailStation, MONO, MONO_TV } from './gfx/monorail.js';
import { legoF1Car } from './gfx/legof1.js';
import { TEAMS } from './cotarace.js';
import { mergeParts, PART_MAT } from './util.js';
import { sign } from './terminal.js';

const SPREAD = 2.0;                       // each beam's distance from the middle of the line
const CLEAR = 9.6;                        // the beam top over the ground (the cars' skirts are 8.5 m up)
const ST_LEN = 52;                        // platform length (a train is 43.3 m)
const VMAX = 24, ACC = 1.2, DWELL = 40, ALAT = 1.0;   // m/s, m/s², seconds at each end, m/s² sideways on curves
const D0 = [0.6144, -0.789];              // the way the fan zone station points: straight across the main straight

// a point by the lap (cotalayout's straight-segment line): s along it, lat across (negative: outside the circuit)
function lapPoint(s, lat) {
  s = ((s % LAP) + LAP) % LAP;
  let d = 0;
  for (let i = 0; i < PTS.length; i++) {
    const a = PTS[i], b = PTS[(i + 1) % PTS.length], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz);
    if (d + l >= s || i === PTS.length - 1) { const t = (s - d) / l; return { x: a[0] + dx * t + dz / l * lat, z: a[2] + dz * t - dx / l * lat, tx: dx / l, tz: dz / l }; }
    d += l;
  }
}
// the support end: the line runs in level with the back straight, 175 m out, and stops behind the support paddock
const B_LAT = -175, B_END = 4985;          // (lap s where the buffer stops are; the platforms run on toward higher s)

// ---- the route: a plan line of straights with curves at the corners, sampled every 2 m ----
// The Turn 15 stop: a straight 178 m out from the Turn 15 hairpin (the TURN15 frame's k), behind the Turn 15 Fan Village's
// shop row, the station's middle at j T_J. (Kept out of k 60..158 j 104..225 too: the Turn 15 fan zone by Duracell.)
const T_K = 178, T_J = -30.1;   // (its village-side hall door then lines up with the 3 m gap between the shops at j -39..-36)
const T15P = (k, j) => [TURN15.x + TURN15.ox * k - TURN15.oz * j, TURN15.z + TURN15.oz * k + TURN15.ox * j];
export function monorailRoute() {
  const E0 = A(505, -143);                                         // the fan zone station's buffer stops
  const C1 = [E0[0] + D0[0] * 170, E0[1] + D0[1] * 170];            // over the main straight, then across the infield
  const C2 = T15P(T_K, -170), C3 = T15P(T_K, 250);                 // the Turn 15 straight (over the track again before it)
  // then away at 60° from that straight to meet the support end's line, 175 m out from the back straight
  const q = lapPoint(B_END, B_LAT), F = [-q.tx, -q.tz];            // F: along the straight toward lower s (toward the paddock)
  const J = [-TURN15.oz, TURN15.ox], O = [TURN15.ox, TURN15.oz], r = Math.PI / 3;
  const Hd = [J[0] * Math.cos(r) - O[0] * Math.sin(r), J[1] * Math.cos(r) - O[1] * Math.sin(r)];
  const den = Hd[0] * F[1] - Hd[1] * F[0];
  const k = ((q.x - C3[0]) * F[1] - (q.z - C3[1]) * F[0]) / den;
  const C4 = [C3[0] + Hd[0] * k, C3[1] + Hd[1] * k];
  const E1 = [q.x, q.z];
  const corners = [E0, C1, C2, C3, C4, E1], radii = [0, 200, 120, 150, 300, 0];
  const pts = [];
  const push = (x, z) => { const l = pts[pts.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - z) > 0.01) pts.push([x, z]); };
  const STEP = 2;
  const line = (P0, P1) => { const l = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), u = [(P1[0] - P0[0]) / l, (P1[1] - P0[1]) / l]; for (let s = 0; s < l; s += STEP) push(P0[0] + u[0] * s, P0[1] + u[1] * s); };
  let from = E0;
  for (let i = 1; i < corners.length - 1; i++) {
    const P = corners[i], Pa = corners[i - 1], Pb = corners[i + 1], R = radii[i];
    const la = Math.hypot(P[0] - Pa[0], P[1] - Pa[1]), lb = Math.hypot(Pb[0] - P[0], Pb[1] - P[1]);
    const u = [(P[0] - Pa[0]) / la, (P[1] - Pa[1]) / la], v = [(Pb[0] - P[0]) / lb, (Pb[1] - P[1]) / lb];
    const ang = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))), t = R * Math.tan(ang / 2);
    const T0 = [P[0] - u[0] * t, P[1] - u[1] * t];
    const turn = Math.sign(u[0] * v[1] - u[1] * v[0]);             // +1: turning anticlockwise in x,z
    const nrm = [-u[1] * turn, u[0] * turn], C = [T0[0] + nrm[0] * R, T0[1] + nrm[1] * R];
    line(from, T0);
    const a0 = Math.atan2(T0[1] - C[1], T0[0] - C[0]), n = Math.ceil(R * ang / STEP);
    for (let j = 0; j <= n; j++) { const a = a0 + turn * ang * j / n; push(C[0] + Math.cos(a) * R, C[1] + Math.sin(a) * R); }
    from = pts[pts.length - 1];
  }
  line(from, E1);
  push(E1[0], E1[1]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (s, out = {}) => {
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], f = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  };
  // the Turn 15 stop: the route s nearest the station's middle
  const TP = T15P(T_K, T_J);
  let sT = 0, bd = Infinity;
  for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i][0] - TP[0], pts[i][1] - TP[1]); if (d < bd) { bd = d; const l = cum[i + 1] - cum[i]; sT = cum[i] + ((TP[0] - pts[i][0]) * (pts[i + 1][0] - pts[i][0]) + (TP[1] - pts[i][1]) * (pts[i + 1][1] - pts[i][1])) / l; } }
  return { pts, cum, L, at, E0, E1, sT };
}

// the height of the beam top along the line: CLEAR over the highest ground under it, smoothed into long easy grades,
// level through all three stations
function beamHeights(route) {
  const N = Math.ceil(route.L / 2) + 1, need = new Float32Array(N), p = {};
  for (let i = 0; i < N; i++) {
    route.at(i * 2, p);
    const cx = Math.cos(p.yaw), cz = -Math.sin(p.yaw);
    let g = -1e9;
    for (const o of [-4, 0, 4]) g = Math.max(g, heightAt(p.x + cx * o, p.z + cz * o));
    need[i] = g + CLEAR;
  }
  const win = (arr, r, f) => { const out = new Float32Array(N); for (let i = 0; i < N; i++) { let acc = f === 'max' ? -1e9 : 0, n = 0; for (let k = Math.max(0, i - r); k <= Math.min(N - 1, i + r); k++) { if (f === 'max') acc = Math.max(acc, arr[k]); else { acc += arr[k]; n++; } } out[i] = f === 'max' ? acc : acc / n; } return out; };
  let y = win(need, 25, 'max'); y = win(y, 30, 'avg'); y = win(y, 30, 'avg');
  for (let i = 0; i < N; i++) y[i] = Math.max(y[i], need[i]);
  y = win(y, 8, 'avg');
  for (let i = 0; i < N; i++) y[i] = Math.max(y[i], need[i] - 0.4);
  // level through the stations (and 20 m beyond), easing into the line over 90 m
  const flat = (s0, s1, h) => {
    for (let i = 0; i < N; i++) {
      const s = i * 2, d = s < s0 ? s0 - s : s > s1 ? s - s1 : 0;
      if (d >= 90) continue;
      const k = d <= 0 ? 1 : 1 - (d / 90) * (d / 90) * (3 - 2 * d / 90);
      y[i] = y[i] * (1 - k) + h * k;
    }
  };
  const gA = route.at(ST_LEN / 2), gB = route.at(route.L - ST_LEN / 2), gT = route.at(route.sT);
  const hA = heightAt(gA.x, gA.z) + CLEAR, hB = heightAt(gB.x, gB.z) + CLEAR, hT = heightAt(gT.x, gT.z) + CLEAR;
  flat(0, ST_LEN + 20, hA); flat(route.L - ST_LEN - 20, route.L, hB); flat(route.sT - ST_LEN / 2 - 20, route.sT + ST_LEN / 2 + 20, hT);
  return { y, hA, hB, hT, at: (s) => { const f = Math.max(0, Math.min(N - 1.001, s / 2)), i = Math.floor(f), t = f - i; return y[i] * (1 - t) + y[i + 1] * t; } };
}

// the two trains' cars: car centres along the train from its middle (+ toward the support paddock), cab or middle
const CARS = (() => {
  const out = [], { CAB_BODY: CB, MID_BODY: MB, NOSE, GAP } = MONO;
  const z1 = -(NOSE + CB / 2), z2 = z1 - CB / 2 - GAP - MB / 2, z3 = z2 - MB - GAP, z4 = z3 - MB / 2 - GAP - CB / 2;
  const half = (NOSE + CB + GAP + MB + GAP + MB + GAP + CB + NOSE) / 2;
  for (const [z, kind] of [[z1, 'front'], [z2, 'mid'], [z3, 'mid'], [z4, 'back']]) out.push({ off: z + half, kind });
  return { list: out, length: half * 2 };
})();
const TEAM = (n) => TEAMS.find((t) => t.name === n);
export const TRAIN_TEAMS = [['Papaya Racing', 'Rosso Racing', 'Blue Team', 'British Green'], ['Blue Bull Racing', 'Silver Arrow', 'Blue Pink Racing', 'Luxury American']];

// the timetable: a train's position (its middle) at time t (seconds) of its cycle
// capAt(d): the most speed allowed d metres along the run (the curves). The speed at every metre is the lowest of
// the cap, what you can reach accelerating from the start and what still lets you brake for what is ahead; the same
// both ways (the same rate up and down), so one table serves both directions.
function runProfile(dist, capAt = () => VMAX) {
  const N = Math.max(2, Math.ceil(dist)), ds = dist / N, v = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) v[i] = Math.min(VMAX, capAt(i * ds));
  v[0] = 0; v[N] = 0;
  for (let i = 1; i <= N; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * ACC * ds));
  for (let i = N - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * ACC * ds));
  const tf = new Float32Array(N + 1);                               // time to reach metre i from the start
  for (let i = 1; i <= N; i++) tf[i] = tf[i - 1] + 2 * ds / Math.max(0.05, v[i - 1] + v[i]);
  const run = tf[N];
  const inv = (t) => {                                              // distance covered after t seconds
    if (t <= 0) return 0; if (t >= run) return dist;
    let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tf[m] <= t) lo = m; else hi = m; }
    const f = (t - tf[lo]) / ((tf[hi] - tf[lo]) || 1);
    return (lo + f) * ds;
  };
  // forward runs along the table; the run back starts from the far end, so it is the table read from the end
  const along = (t) => inv(t), alongBack = (t) => inv(run - t);   // (where the train is, from the start, t s after leaving the far end)
  return { run, along, alongBack, cycle: 2 * (DWELL + run), speedAt: (d) => v[Math.max(0, Math.min(N, Math.round(d / ds)))] };
}

export function buildCotaMonorail(root) {
  const group = new THREE.Group(); group.name = 'cota-monorail'; root.add(group);
  const route = monorailRoute(), H = beamHeights(route), L = route.L;
  const sA = ST_LEN / 2, sB = L - ST_LEN / 2;                   // where a train's middle stops at each station
  const parts = [], p = {};
  // ---- the beams ----
  const beamPts = [];
  for (let s = 0; s <= L + 0.01; s += 2) { route.at(s, p); beamPts.push({ x: p.x, y: H.at(s), z: p.z, yaw: p.yaw }); }
  const beamGeo = [beamGeometry(beamPts, -SPREAD), beamGeometry(beamPts, SPREAD)];
  for (const g of beamGeo) { const m = new THREE.Mesh(g, PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  // ---- the columns: about every 30 m, never on the circuit (spans over it are longer), each with a blocker ----
  const piers = [];
  const okAt = (s) => {
    route.at(s, p);
    const q = lapNear(p.x, p.z);
    if (q && q.d < 17) return false;                               // the track, its kerbs and run-off
    return true;
  };
  let last = 3;
  piers.push(last);
  while (last < L - 6) {
    let best = null;
    for (let s = last + 30; s >= last + 20; s -= 2) if (okAt(s)) { best = s; break; }
    if (best == null) for (let s = last + 32; s < last + 80; s += 2) if (okAt(s)) { best = s; break; }
    if (best == null) break;
    if (best > L - 3) best = L - 3;
    piers.push(best); last = best;
  }
  for (const s of piers) {
    route.at(s, p);
    const gy = heightAt(p.x, p.z), top = H.at(s) - MONO.BEAM_D;
    pierParts(parts, p.x, p.z, gy - 0.2, top, p.yaw, SPREAD);
    addBlocker(p.x, p.z, p.yaw, 1.0, 1.0, top);
  }
  // ---- the three stations: the fan zone and support paddock termini, and the Turn 15 through stop ----
  const sT = route.sT;
  const stations = [];
  for (const [k, s, name, sub, dest] of [[0, sA, 'TX Speedway EXPRESS · FAN ZONE', 'MONORAIL TO TURN 15 FAN VILLAGE · SUPPORT PADDOCK', 'T15 · SUPPORT PADDOCK'],
                                          [1, sB, 'TX Speedway EXPRESS · SUPPORT PADDOCK', 'MONORAIL TO TURN 15 FAN VILLAGE · MAIN FAN ZONE', 'T15 · FAN ZONE'],
                                          [2, sT, 'TX Speedway EXPRESS · TURN 15', 'MONORAIL · FAN ZONE ⇄ TURN 15 ⇄ SUPPORT PADDOCK', 'FAN ZONE / PADDOCK']]) {
    route.at(s, p);
    const gy = heightAt(p.x, p.z), yaw = p.yaw + (k === 1 ? Math.PI : 0), through = k === 2;
    const st = buildMonorailStation({ len: ST_LEN, spread: SPREAD, beamY: H.at(s) - gy, name, sub, dest, color: 0xc8102e, ads: k === 1 ? ['gabico', 'cota'] : ['cota', 'gabico'],
      through, hallName: through ? 'TX Speedway EXPRESS · TURN 15 FAN VILLAGE' : undefined });
    st.group.position.set(p.x, gy, p.z); st.group.rotation.y = yaw; group.add(st.group);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const W = (lx, lz) => [p.x + lx * c + lz * sn, p.z - lx * sn + lz * c];   // the station's frame to the world
    for (const [bx, bz, hw, hl, top, bot] of st.blockers) { const [x, z] = W(bx, bz); addBlocker(x, z, yaw, hw, hl, gy + top, bot == null ? -Infinity : gy + bot); }
    for (const [bx, bz, hw, hl, top, under] of st.walks) { const [x, z] = W(bx, bz); addWalkable(x, z, yaw, hw, hl, gy + top, under == null ? null : gy + under); }
    // the life-size Brick Blocks F1 car beside the entrance hall, on a black plinth with its plate (at the two ends)
    if (st.legoAt) {
      const team = TEAM(k ? 'Rosso Racing' : 'Papaya Racing');
      const [lx, lz] = W(st.legoAt.x, st.legoAt.z), ly = heightAt(lx, lz);
      const car = legoF1Car({ base: team.c[0], accent: team.c[1], helmet: team.helmet, unit: 0.08, number: team.drivers[0][2] });
      car.position.set(lx, ly + 0.5, lz); car.rotation.y = yaw + Math.PI * 0.85; group.add(car);
      parts.push({ geo: new THREE.BoxGeometry(3.4, 0.5, 7.2), color: 0x17181b, x: lx, y: ly + 0.25, z: lz, ry: car.rotation.y });
      parts.push({ geo: new THREE.BoxGeometry(3.5, 0.04, 7.3), color: 0xc9a227, x: lx, y: ly + 0.5, z: lz, ry: car.rotation.y });
      addBlocker(lx, lz, car.rotation.y, 1.8, 3.7, ly + 1.4);
      { const [px, pz] = W(st.legoAt.x + 2.05, st.legoAt.z); sign(group, `LIFE-SIZE Brick Blocks ${team.name.toUpperCase()} ${team.car} · BUILT FROM Brick Blocks BRICKS`, '#17181b', '#ffd500', 3.2, 0.28, px, ly + 0.25, pz, yaw + Math.PI / 2, { lit: true }); }
    }
    // the halls (one at each end station, one each side at Turn 15: side +1 is the beam train 0 runs on)
    const halls = st.halls.map((h) => { const [ex, ez] = W(h.entrance.x, h.entrance.z), [dx, dz] = W(h.door.x, h.door.z); return { side: h.side, entrance: { x: ex, z: ez }, door: { x: dx, z: dz } }; });
    const tops = st.platforms.map((q) => { const [x, z] = W(q.x, q.z); return { x, z, side: q.side, lx: q.x }; });
    stations.push({ k, s, name, gy, halls, entrance: halls[0].entrance, door: halls[0].door, platformY: gy + st.platformY, tops, group: st.group, W });
  }
  // the Turn 15 halls: which one is on the village side (nearer the shop row)
  const T15 = stations[2];
  T15.villageHall = T15.halls.reduce((a, h) => (turn15Local(h.door.x, h.door.z).k < turn15Local(a.door.x, a.door.z).k ? h : a));
  T15.entrance = T15.villageHall.entrance; T15.door = T15.villageHall.door;
  // ---- a paved walk from the paddock station's hall into the support paddock ----
  // Out of the hall's front door, then straight in along lap s 4943 through the gap between two Le Mans
  // hospitality units (free s 4941..4945, lat -130..-114) to the paddock street behind the transporters (lat -100).
  {
    const PW = 1.5;                                                 // half the walk's width (the gap is ~4.5 m)
    const leg = (sa, la, sb, lb) => {
      const a = lapPoint(sa, la), b = lapPoint(sb, lb), len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(len / 6));
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f, y = heightAt(x, z), l = len / n + 0.3;
        parts.push({ geo: new THREE.BoxGeometry(PW * 2, 0.08, l), color: 0xb9b2a6, x, y: y + 0.03, z, ry: yaw });
        for (const e of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(0.25, 0.12, l), color: 0xeeeeea, x: x + Math.cos(yaw) * e * (PW + 0.1), y: y + 0.05, z: z - Math.sin(yaw) * e * (PW + 0.1), ry: yaw });
        addWalkable(x, z, yaw, PW + 0.2, l / 2, y + 0.07);
      }
    };
    const hall = stations[1], hq = lapNear(hall.door.x, hall.door.z), SW = 4943;
    leg(hq.s + 1, hq.lat, SW - PW, hq.lat);
    leg(SW, hq.lat - PW, SW, -100);
    // lamps along it, and a sign each end
    const lampAt = (sx, lat) => {
      const q = lapPoint(sx, lat), y = heightAt(q.x, q.z);
      parts.push({ geo: new THREE.CylinderGeometry(0.07, 0.09, 4.2, 10), color: 0x2a2d31, x: q.x, y: y + 2.1, z: q.z });
      lampHeads.push({ geo: new THREE.SphereGeometry(0.22, 12, 8), color: 0xfff1d0, x: q.x, y: y + 4.3, z: q.z });
      addBlocker(q.x, q.z, 0, 0.15, 0.15, y + 4.2);
    };
    const lampHeads = [];
    for (const [sx, lat] of [[SW + PW + 0.9, -160], [SW + PW + 0.9, -140], [SW + PW + 0.9, -104]]) lampAt(sx, lat);   // (none in the gap itself)
    group.add(new THREE.Mesh(mergeParts(lampHeads), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    {
      const q = lapPoint(SW + PW + 1.6, -168), f = lapPoint(SW, -100), y = heightAt(q.x, q.z);
      const yaw = Math.atan2(f.x - q.x, f.z - q.z) + Math.PI;        // facing you as you come out of the hall
      parts.push({ geo: new THREE.BoxGeometry(0.12, 2.4, 0.12), color: 0x2a2d31, x: q.x, y: y + 1.2, z: q.z });
      sign(group, 'SUPPORT PADDOCK  ·  F3 · F2 · GT3 · LE MANS', '#c8102e', '#ffffff', 3.6, 0.5, q.x, y + 2.55, q.z, yaw, { lit: true, sub: 'THIS WAY · NO PASS NEEDED' });
      addBlocker(q.x, q.z, 0, 0.15, 0.15, y + 2.9);
      const r = lapPoint(SW + PW + 1.6, -106), g = lapPoint(SW, -170), yr = heightAt(r.x, r.z);
      const yaw2 = Math.atan2(g.x - r.x, g.z - r.z) + Math.PI;       // facing the paddock street
      parts.push({ geo: new THREE.BoxGeometry(0.12, 2.4, 0.12), color: 0x2a2d31, x: r.x, y: yr + 1.2, z: r.z });
      sign(group, '🚝 TX Speedway EXPRESS MONORAIL', '#17181b', '#ffd500', 3.2, 0.5, r.x, yr + 2.55, r.z, yaw2, { lit: true, sub: 'TO THE MAIN FAN ZONE · GRANDSTAND · TOWER' });
      addBlocker(r.x, r.z, 0, 0.15, 0.15, yr + 2.9);
    }
  }
  // ---- a paved walk from the Turn 15 village-side hall through the gap in the shop row onto the village plaza ----
  {
    const h = T15.villageHall, d = turn15Local(h.door.x, h.door.z), PW = 1.2, k0 = d.k - 1, k1 = 115;
    const n = Math.ceil((k0 - k1) / 6), yaw = Math.atan2(-TURN15.ox, -TURN15.oz);
    for (let i = 0; i < n; i++) {
      const kc = k0 - (k0 - k1) * (i + 0.5) / n, [x, z] = T15P(kc, d.j), y = heightAt(x, z), l = (k0 - k1) / n + 0.3;
      parts.push({ geo: new THREE.BoxGeometry(PW * 2, 0.08, l), color: 0xb9b2a6, x, y: y + 0.03, z, ry: yaw });
      for (const e of [-1, 1]) parts.push({ geo: new THREE.BoxGeometry(0.2, 0.12, l), color: 0xeeeeea, x: x + Math.cos(yaw) * e * (PW + 0.1), y: y + 0.05, z: z - Math.sin(yaw) * e * (PW + 0.1), ry: yaw });
      addWalkable(x, z, yaw, PW + 0.2, l / 2, y + 0.07);
    }
    // a sign on the plaza side pointing up the walk, and one by the hall pointing into the village
    const [sx, sz] = T15P(116, d.j + 2.6), sy = heightAt(sx, sz);
    parts.push({ geo: new THREE.BoxGeometry(0.12, 2.4, 0.12), color: 0x2a2d31, x: sx, y: sy + 1.2, z: sz });
    sign(group, '🚝 TX Speedway EXPRESS MONORAIL', '#17181b', '#ffd500', 3.0, 0.5, sx, sy + 2.55, sz, yaw, { lit: true, sub: 'THIS WAY · TO THE FAN ZONE & SUPPORT PADDOCK' });
    addBlocker(sx, sz, 0, 0.15, 0.15, sy + 2.9);
    const [tx, tz] = T15P(d.k - 3.5, d.j - 2.6), ty = heightAt(tx, tz);
    parts.push({ geo: new THREE.BoxGeometry(0.12, 2.4, 0.12), color: 0x2a2d31, x: tx, y: ty + 1.2, z: tz });
    sign(group, 'TURN 15 FAN VILLAGE', '#c8102e', '#ffffff', 3.0, 0.5, tx, ty + 2.55, tz, yaw + Math.PI, { lit: true, sub: 'THIS WAY · TEAM SHOPS · DURACELL × WILLIAMS' });
    addBlocker(tx, tz, 0, 0.15, 0.15, ty + 2.9);
  }
  {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  // ---- the trains ----
  // the speed limit on the curves: no more than ALAT sideways (the 120 m bend before Turn 15 is taken at ~11 m/s)
  const curveCap = (s) => {
    const q0 = route.at(s - 8), q1 = route.at(s + 8);
    let d = q1.yaw - q0.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = Math.abs(d) / 16;
    return k < 1e-4 ? VMAX : Math.sqrt(ALAT / k);
  };
  const capFrom = (s0) => (d) => Math.min(curveCap(s0 + d - 20), curveCap(s0 + d), curveCap(s0 + d + 20));   // (the whole train is through)
  const prof1 = runProfile(sT - sA, capFrom(sA)), prof2 = runProfile(sB - sT, capFrom(sT));
  // the timetable, one cycle: dwell at the fan zone, run to Turn 15, dwell, run to the paddock, dwell, back to Turn 15,
  // dwell, back to the fan zone. [station it stands at (or runs to), start s, profile, direction]
  const LEGS = [
    { dwell: 0 }, { run: 2, from: sA, prof: prof1, dir: 1, next: 1 }, { dwell: 2, next: 1 }, { run: 1, from: sT, prof: prof2, dir: 1 },
    { dwell: 1 }, { run: 2, from: sT, prof: prof2, dir: -1, next: 0 }, { dwell: 2, next: 0 }, { run: 0, from: sA, prof: prof1, dir: -1 },
  ];
  let tt = 0;
  for (const g of LEGS) { g.t0 = tt; g.len = g.dwell != null ? DWELL : g.prof.run; tt += g.len; }
  const CYCLE = tt;
  const prof = { run1: prof1.run, run2: prof2.run, run: prof1.run + DWELL + prof2.run, cycle: CYCLE, speedAt: (s) => (s < sT ? prof1.speedAt(s - sA) : prof2.speedAt(s - sT)) };
  const trains = TRAIN_TEAMS.map((names, k) => {
    const cars = CARS.list.map((c, i) => {
      const t = TEAM(names[i]);
      const car = buildMonorailCar({ cab: c.kind !== 'mid', base: t.c[0], accent: t.c[1], team: t.name, model: t.car, number: String(100 * (k + 1) + i + 1),
        lego: { base: t.c[0], accent: t.c[1], helmet: t.helmet }, line: 'FAN ZONE ⇄ TURN 15 ⇄ SUPPORT PADDOCK' });
      group.add(car.group);
      return { ...c, car, flip: c.kind === 'back' };
    });
    const mount = new THREE.Object3D(); mount.rotation.order = 'YXZ'; group.add(mount);
    const front = cars[0].car;
    const ride = { name: 'TX Speedway Express monorail', emoji: '🚝', mounts: [mount], seat: { x: 0.38, y: MONO.FLOOR + 0.46, z: front.body / 2 - 1.2 }, eye: front.eye.clone(), board: { x: 0, z: 0 }, camDist: 10 };
    // side: the beam it runs on (+1 / -1 in the stations' frame, the way the line runs from the fan zone)
    return { k, cars, mount, ride, off: k ? -SPREAD : SPREAD, side: k ? -1 : 1, phase: k ? CYCLE / 2 : 0, s: sA, dir: 0, state: 'dwell', at: 0, wait: 0, arrived: false, stopped: false };
  });
  let clock = 0;
  const q = {};
  // the hall you come out of at station k, off a train on beam side
  const hallFor = (k, side) => { const st = stations[k]; return st.halls.find((h) => h.side === side) || st.halls[0]; };
  function place(tr) {
    const t = (clock + tr.phase) % CYCLE;
    const g = LEGS.find((l) => t >= l.t0 && t < l.t0 + l.len) || LEGS[LEGS.length - 1], u = t - g.t0;
    let s, state, atSt;
    if (g.dwell != null) { state = 'dwell'; atSt = g.dwell; s = [sA, sB, sT][atSt]; }
    else { state = 'run'; atSt = g.run; s = g.dir > 0 ? g.from + g.prof.along(u) : g.from + g.prof.alongBack(u); }
    if (tr.state === 'run' && state === 'dwell') { if (atSt === 2) tr.stopped = true; else tr.arrived = true; }
    if (state === 'run') tr.stopped = false;
    // which way it goes next: toward the support paddock (+1) or the fan zone (-1)
    const dirNext = g.dwell != null ? (g.dwell === 0 ? 1 : g.dwell === 1 ? -1 : (g.next === 1 ? 1 : -1)) : g.dir;
    tr.s = s; tr.dir = state === 'run' ? g.dir : 0; tr.state = state; tr.at = atSt; tr.wait = g.len - u; tr.toward = dirNext;
    tr.dest = g.dwell != null ? (g.dwell === 2 ? g.next : 2) : g.run;   // the next station it will stop at
    for (const c of tr.cars) {
      const cs = s + c.off;
      route.at(cs, q);
      const y = H.at(cs), slope = (H.at(cs + 2) - H.at(cs - 2)) / 4;
      const cx = Math.cos(q.yaw), cz = -Math.sin(q.yaw);
      c.car.group.position.set(q.x + cx * tr.off, y, q.z + cz * tr.off);
      c.car.group.rotation.set(c.flip ? Math.atan(slope) : -Math.atan(slope), q.yaw + (c.flip ? Math.PI : 0), 0, 'YXZ');
    }
    // the seat you ride in: the front seat of the cab leading the next (or this) run
    const lead = dirNext > 0 ? tr.cars[0] : tr.cars[3];
    tr.mount.position.copy(lead.car.group.position); tr.mount.rotation.copy(lead.car.group.rotation);
    // where you get off: standing at a station, that station's hall; running, the hall of the station it runs to
    const h = hallFor(atSt, tr.side); tr.ride.board.x = h.entrance.x; tr.ride.board.z = h.entrance.z - 2;
  }
  trains.forEach(place);
  const fmt = (s) => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.max(1, Math.round(s))} s`;
  const NAMES = ['the main fan zone', 'the support paddock', 'Turn 15 Fan Village'];
  const SHORT = ['the fan zone', 'the support paddock', 'Turn 15'];
  // the train boarding at station k now (on beam side, if given)
  const boarding = (k, side) => trains.find((t) => t.state === 'dwell' && t.at === k && t.wait > 3 && (side == null || t.side === side));
  // seconds until a train is boarding at station k (on beam side, if given), and that train's way on after
  function nextAt(k, side) {
    let best = Infinity, toward = 0;
    for (const tr of trains) {
      if (side != null && tr.side !== side) continue;
      const t = (clock + tr.phase) % CYCLE;
      for (const g of LEGS) {
        if (g.dwell !== k) continue;
        let d = g.t0 - t; if (d < 0) d += CYCLE;
        if (d < best) { best = d; toward = g.dwell === 0 ? 1 : g.dwell === 1 ? -1 : (g.next === 1 ? 1 : -1); }
      }
    }
    return { wait: best, toward };
  }
  const where = (toward, k) => (k === 2 ? (toward > 0 ? NAMES[1] : NAMES[0]) : `${NAMES[2]} and ${k === 0 ? NAMES[1] : NAMES[0]}`);
  // the E prompt inside each entrance hall, and up on each platform (at Turn 15, each side's hall and platform has its own beam)
  const prompt = (st, x, z, y, r, side, spot) => ({
    x, z, y, r, kind: 'monorail',
    get label() {
      const here = boarding(st.k, side);
      if (here) return `🚝 Press E — ride the TX Speedway Express to ${where(here.toward, st.k)} (boarding, leaves in ${fmt(here.wait)})`;
      const n = nextAt(st.k, side);
      return `🚝 TX Speedway Express to ${where(n.toward, st.k)} · next train in ${fmt(n.wait)}`;
    },
    use(ctx) {
      const here = boarding(st.k, side);
      if (!here) { ctx.toast(`🚝 The next TX Speedway Express comes in ${fmt(nextAt(st.k, side).wait)}. Wait here ${spot}.`, 3500); return; }
      here.arrived = false; here.stopped = false;
      ctx.boardRide(here.ride);
      const nx = here.dest;
      ctx.toast(`🚝 Front seat on the TX Speedway Express! Next stop: ${NAMES[nx]}. Look out for the Brick Blocks F1 cars on board.`, 6000);
    },
  });
  const amenities = [];
  for (const st of stations) {
    if (st.k === 2) {
      for (const h of st.halls) amenities.push(prompt(st, h.entrance.x, h.entrance.z, st.gy, 3.2, h.side, 'in the hall'));
      // (four spots down each platform, each closer to its own platform than to the one across the beams)
      for (const q of st.tops) for (const z of [-18, -6, 6, 18]) { const [x, zz] = st.W(q.lx, z); amenities.push(prompt(st, x, zz, st.platformY, 6.5, q.side, 'on the platform')); }
    } else {
      amenities.push(prompt(st, st.entrance.x, st.entrance.z, st.gy, 4.5, null, 'in the hall'));
      st.tops.forEach((q, i) => amenities.push(prompt(st, q.x, q.z, st.platformY, i ? 14 : 5, null, 'on the platform')));
    }
  }
  // the caption strip under each race TV: a red LIVE tag (or TX Speedway EXPRESS) and what is on
  const capCv = document.createElement('canvas'); capCv.width = 512; capCv.height = 54;
  const capTex = new THREE.CanvasTexture(capCv); capTex.colorSpace = THREE.SRGBColorSpace;
  MONO_TV.caption.map = capTex; MONO_TV.caption.needsUpdate = true;
  let capText = null, capT = 0;
  function drawCaption(text) {
    const g = capCv.getContext('2d'), live = !/off air|Race TV ·/.test(text || '');
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 512, 54);
    g.fillStyle = live ? '#e10600' : '#2a2d31'; g.fillRect(0, 0, 92, 54);
    g.fillStyle = '#ffffff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(live ? '● LIVE' : 'TV', 46, 28);
    g.textAlign = 'left'; g.font = '22px sans-serif'; g.fillStyle = '#f2f3f5';
    let t = (text || '').replace(/^📺\s*/, ''); while (g.measureText(t).width > 404 && t.length > 4) t = t.slice(0, -2) + '…';
    g.fillText(t, 102, 28);
    capTex.needsUpdate = true;
  }
  drawCaption('TX Speedway Race TV');
  return {
    group, route, heights: H, trains, stations, piers, amenities, length: L, profile: prof, legs: LEGS, sT,
    get clock() { return clock; }, set clock(v) { clock = v; trains.forEach(place); },
    near(x, z) { return stations.some((st) => st.halls.some((h) => Math.hypot(h.entrance.x - x, h.entrance.z - z) < 110)) ? amenities : []; },
    // which train (if any) has just pulled in at an end with the player's ride: main.js lets them off
    takeArrived(ride) {
      const tr = trains.find((t) => t.ride === ride);
      if (!tr || !tr.arrived) return null;
      tr.arrived = false;
      const h = hallFor(tr.at, tr.side); ride.board.x = h.entrance.x; ride.board.z = h.entrance.z - 2;   // (off at the hall it just pulled into)
      return tr;
    },
    // which train (if any) has just stopped at Turn 15 with the player's ride: main.js says where they are (E gets off)
    takeStop(ride) {
      const tr = trains.find((t) => t.ride === ride);
      if (!tr || !tr.stopped) return null;
      tr.stopped = false;
      return { tr, wait: tr.wait, to: NAMES[tr.dest], here: SHORT[2] };
    },
    update(dt) { clock += dt; for (const tr of trains) place(tr); },
    // 📺 the race TVs in every car: picture (main.js passes racefeed.js's texture) and the caption strip under it
    tv(texture, caption, dt = 0) {
      if (texture && MONO_TV.picture.map !== texture) { const first = !MONO_TV.picture.map; MONO_TV.picture.map = texture; if (first) MONO_TV.picture.needsUpdate = true; }
      capT -= dt;
      if (caption !== capText && capT <= 0) { capT = 0.5; capText = caption; drawCaption(caption); }
    },
  };
}
