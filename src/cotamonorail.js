// cotamonorail.js — the COTA EXPRESS: a monorail after the Las Vegas Monorail from the main fan zone to the support
// paddock, in F1 team wraps with LEGO F1 cars on board (Michael's ask, 9 Dec 2026: it replaces the box "monorail"
// that stood behind the fan zone shops and went nowhere).
//
// The line: twin concrete beams on T-topped columns, about 2.2 km. It leaves the FAN ZONE station at the east end of
// the fan zone (a 505, beside Turn 1's braking zone), goes up and over the main straight just before Turn 1, over the
// open ground outside Turns 2 to 6, over the track again by Turn 7, and over the back straight (s ~5350) to the
// SUPPORT PADDOCK station beyond the GT3 and Le Mans paddocks. Both stations are termini: escalators from a glass
// entrance hall up to a concourse across the beam ends, a side platform along each beam, a vaulted white roof.
// Two four-car trains, one on each beam, shuttle on a timetable (one stands at each station while the other runs), so a
// train is boarding at each end every two minutes. You ride in the front seat looking out of the windscreen.
// Inside the middle cars: a LEGO F1 car in a glass case; one more on each front dashboard; a life-size brick-built one
// on a plinth outside each station.
//
// Everything here is built from the shared builders in gfx/monorail.js and gfx/legof1.js.
import * as THREE from 'three';
import { at as A, lapNear, PTS, LAP } from './cotalayout.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { buildMonorailCar, beamGeometry, pierParts, buildMonorailStation, MONO } from './gfx/monorail.js';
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
export function monorailRoute() {
  const E0 = A(505, -143);                                         // the fan zone station's buffer stops
  const W1 = [E0[0] + D0[0] * 1668, E0[1] + D0[1] * 1668];          // the first bend, out past Turn 7
  const DB = [-0.171, -0.985];                                     // then straight across the back straight
  // the second bend: where that line meets the support end's line, 175 m out from the back straight
  const q = lapPoint(B_END, B_LAT), F = [-q.tx, -q.tz];            // F: along the straight toward lower s (toward the paddock)
  const den = DB[0] * F[1] - DB[1] * F[0];
  const k = ((q.x - W1[0]) * F[1] - (q.z - W1[1]) * F[0]) / den;
  const W2 = [W1[0] + DB[0] * k, W1[1] + DB[1] * k];
  const E1 = [q.x, q.z];
  const corners = [E0, W1, W2, E1], radii = [0, 320, 110, 0];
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
  return { pts, cum, L, at, E0, E1 };
}

// the height of the beam top along the line: CLEAR over the highest ground under it, smoothed into long easy grades,
// level through both stations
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
  const gA = route.at(ST_LEN / 2), gB = route.at(route.L - ST_LEN / 2);
  const hA = heightAt(gA.x, gA.z) + CLEAR, hB = heightAt(gB.x, gB.z) + CLEAR;
  flat(0, ST_LEN + 20, hA); flat(route.L - ST_LEN - 20, route.L, hB);
  return { y, hA, hB, at: (s) => { const f = Math.max(0, Math.min(N - 1.001, s / 2)), i = Math.floor(f), t = f - i; return y[i] * (1 - t) + y[i + 1] * t; } };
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
export const TRAIN_TEAMS = [['McLaren', 'Ferrari', 'Williams', 'Aston Martin'], ['Red Bull', 'Mercedes', 'Alpine', 'Cadillac']];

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
  // ---- the two stations ----
  const stations = [];
  for (const [k, s, name, sub, dest] of [[0, sA, 'COTA EXPRESS · FAN ZONE', 'MONORAIL TO THE SUPPORT PADDOCK · F3 · F2 · GT3 · LE MANS', 'SUPPORT PADDOCK'],
                                          [1, sB, 'COTA EXPRESS · SUPPORT PADDOCK', 'MONORAIL TO THE MAIN FAN ZONE · GRANDSTAND · TOWER', 'FAN ZONE']]) {
    route.at(s, p);
    const gy = heightAt(p.x, p.z), yaw = p.yaw + (k ? Math.PI : 0);
    const st = buildMonorailStation({ len: ST_LEN, spread: SPREAD, beamY: H.at(s) - gy, name, sub, dest, color: 0xc8102e, ads: k ? ['gabico', 'cota'] : ['cota', 'gabico'] });
    st.group.position.set(p.x, gy, p.z); st.group.rotation.y = yaw; group.add(st.group);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const W = (lx, lz) => [p.x + lx * c + lz * sn, p.z - lx * sn + lz * c];   // the station's frame to the world
    for (const [bx, bz, hw, hl, top, bot] of st.blockers) { const [x, z] = W(bx, bz); addBlocker(x, z, yaw, hw, hl, gy + top, bot == null ? -Infinity : gy + bot); }
    for (const [bx, bz, hw, hl, top, under] of st.walks) { const [x, z] = W(bx, bz); addWalkable(x, z, yaw, hw, hl, gy + top, under == null ? null : gy + under); }
    // the life-size LEGO F1 car beside the entrance hall, on a black plinth with its plate
    const team = TEAM(k ? 'Ferrari' : 'McLaren');
    const [lx, lz] = W(st.legoAt.x, st.legoAt.z), ly = heightAt(lx, lz);
    const car = legoF1Car({ base: team.c[0], accent: team.c[1], helmet: team.helmet, unit: 0.08, number: team.drivers[0][2] });
    car.position.set(lx, ly + 0.5, lz); car.rotation.y = yaw + Math.PI * 0.85; group.add(car);
    parts.push({ geo: new THREE.BoxGeometry(3.4, 0.5, 7.2), color: 0x17181b, x: lx, y: ly + 0.25, z: lz, ry: car.rotation.y });
    parts.push({ geo: new THREE.BoxGeometry(3.5, 0.04, 7.3), color: 0xc9a227, x: lx, y: ly + 0.5, z: lz, ry: car.rotation.y });
    addBlocker(lx, lz, car.rotation.y, 1.8, 3.7, ly + 1.4);
    { const [px, pz] = W(st.legoAt.x + 2.05, st.legoAt.z); sign(group, `LIFE-SIZE LEGO ${team.name.toUpperCase()} ${team.car} · BUILT FROM LEGO BRICKS`, '#17181b', '#ffd500', 3.2, 0.28, px, ly + 0.25, pz, yaw + Math.PI / 2, { lit: true }); }
    const [ex, ez] = W(st.entrance.x, st.entrance.z), [dx, dz] = W(st.door.x, st.door.z);
    const tops = st.platforms.map((q) => { const [x, z] = W(q.x, q.z); return { x, z }; });
    stations.push({ k, s, name, gy, entrance: { x: ex, z: ez }, door: { x: dx, z: dz }, platformY: gy + st.platformY, tops, group: st.group });
  }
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
      sign(group, '🚝 COTA EXPRESS MONORAIL', '#17181b', '#ffd500', 3.2, 0.5, r.x, yr + 2.55, r.z, yaw2, { lit: true, sub: 'TO THE MAIN FAN ZONE · GRANDSTAND · TOWER' });
      addBlocker(r.x, r.z, 0, 0.15, 0.15, yr + 2.9);
    }
  }
  {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  // ---- the trains ----
  // the speed limit on the curves: no more than ALAT sideways (the 110 m bend by the paddock is taken at ~10 m/s)
  const curveCap = (s) => {
    const q0 = route.at(s - 8), q1 = route.at(s + 8);
    let d = q1.yaw - q0.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = Math.abs(d) / 16;
    return k < 1e-4 ? VMAX : Math.sqrt(ALAT / k);
  };
  const capAt = (d) => Math.min(curveCap(sA + d - 20), curveCap(sA + d), curveCap(sA + d + 20));   // (the whole train is through)
  const prof = runProfile(sB - sA, capAt);
  const trains = TRAIN_TEAMS.map((names, k) => {
    const cars = CARS.list.map((c, i) => {
      const t = TEAM(names[i]);
      const car = buildMonorailCar({ cab: c.kind !== 'mid', base: t.c[0], accent: t.c[1], team: t.name, model: t.car, number: String(100 * (k + 1) + i + 1),
        lego: { base: t.c[0], accent: t.c[1], helmet: t.helmet }, line: 'FAN ZONE ⇄ SUPPORT PADDOCK' });
      group.add(car.group);
      return { ...c, car, flip: c.kind === 'back' };
    });
    const mount = new THREE.Object3D(); mount.rotation.order = 'YXZ'; group.add(mount);
    const front = cars[0].car;
    const ride = { name: 'COTA Express monorail', emoji: '🚝', mounts: [mount], seat: { x: 0.38, y: MONO.FLOOR + 0.46, z: front.body / 2 - 1.2 }, eye: front.eye.clone(), board: { x: 0, z: 0 }, camDist: 10 };
    return { k, cars, mount, ride, off: k ? -SPREAD : SPREAD, phase: k ? prof.cycle / 2 : 0, s: sA, dir: 0, state: 'dwell', at: 0, wait: 0, arrived: false };
  });
  let clock = 0;
  const q = {};
  function place(tr) {
    // the timetable: dwell at the fan zone, run out, dwell at the paddock, run back
    const t = (clock + tr.phase) % prof.cycle;
    let s, dir, state, atSt, wait;
    if (t < DWELL) { s = sA; dir = 0; state = 'dwell'; atSt = 0; wait = DWELL - t; }
    else if (t < DWELL + prof.run) { s = sA + prof.along(t - DWELL); dir = 1; state = 'run'; atSt = 1; wait = DWELL + prof.run - t; }
    else if (t < 2 * DWELL + prof.run) { s = sB; dir = 0; state = 'dwell'; atSt = 1; wait = 2 * DWELL + prof.run - t; }
    else { s = sA + prof.alongBack(t - 2 * DWELL - prof.run); dir = -1; state = 'run'; atSt = 0; wait = prof.cycle - t; }
    if (tr.state === 'run' && state === 'dwell') tr.arrived = true;
    tr.s = s; tr.dir = dir; tr.state = state; tr.at = atSt; tr.wait = wait;
    for (const c of tr.cars) {
      const cs = s + c.off;
      route.at(cs, q);
      const y = H.at(cs), slope = (H.at(cs + 2) - H.at(cs - 2)) / 4;
      const cx = Math.cos(q.yaw), cz = -Math.sin(q.yaw);
      c.car.group.position.set(q.x + cx * tr.off, y, q.z + cz * tr.off);
      c.car.group.rotation.set(c.flip ? Math.atan(slope) : -Math.atan(slope), q.yaw + (c.flip ? Math.PI : 0), 0, 'YXZ');
    }
    // the seat you ride in: the front seat of the cab leading the next (or this) run
    const toB = state === 'run' ? dir > 0 : atSt === 0;
    const lead = toB ? tr.cars[0] : tr.cars[3];
    tr.mount.position.copy(lead.car.group.position); tr.mount.rotation.copy(lead.car.group.rotation);
    // where you get off: the hall at the end this run goes to
    const st = stations[toB ? 1 : 0]; tr.ride.board.x = st.entrance.x; tr.ride.board.z = st.entrance.z - 2;
  }
  trains.forEach(place);
  const fmt = (s) => s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.max(1, Math.round(s))} s`;
  // the E prompt inside each entrance hall, and up on the concourse and both platforms
  const prompt = (st, x, z, y, r, where) => ({
    x, z, y, r, kind: 'monorail',
    get label() {
      const here = trains.find((t) => t.state === 'dwell' && t.at === st.k && t.wait > 3);
      const to = st.k ? 'the main fan zone' : 'the support paddock';
      if (here) return `🚝 Press E — ride the COTA Express to ${to} (boarding, leaves in ${fmt(here.wait)})`;
      return `🚝 COTA Express to ${to} · next train in ${fmt(nextAt(st.k))}`;
    },
    use(ctx) {
      const here = trains.find((t) => t.state === 'dwell' && t.at === st.k && t.wait > 3);
      if (!here) { ctx.toast(`🚝 The next COTA Express comes in ${fmt(nextAt(st.k))}. Wait here ${where}.`, 3500); return; }
      here.arrived = false;
      ctx.boardRide(here.ride);
      ctx.toast(`🚝 Front seat on the COTA Express! Next stop: ${st.k ? 'the fan zone' : 'the support paddock'}. Look out for the LEGO F1 cars on board.`, 6000);
    },
  });
  const amenities = [];
  for (const st of stations) {
    amenities.push(prompt(st, st.entrance.x, st.entrance.z, st.gy, 4.5, 'in the hall'));
    st.tops.forEach((q, i) => amenities.push(prompt(st, q.x, q.z, st.platformY, i ? 14 : 5, 'on the platform')));
  }
  // seconds until a train is boarding at station k
  function nextAt(k) {
    let best = Infinity;
    for (const tr of trains) {
      const t = (clock + tr.phase) % prof.cycle, start = k ? DWELL + prof.run : 0;
      let d = start - t; if (d < 0) d += prof.cycle;
      best = Math.min(best, d);
    }
    return best;
  }
  return {
    group, route, heights: H, trains, stations, piers, amenities, length: L, profile: prof,
    get clock() { return clock; }, set clock(v) { clock = v; trains.forEach(place); },
    near(x, z) { return stations.some((st) => Math.hypot(st.entrance.x - x, st.entrance.z - z) < 110) ? amenities : []; },
    // which train (if any) has just pulled in with the player's ride: main.js lets them off
    takeArrived(ride) {
      const tr = trains.find((t) => t.ride === ride);
      if (!tr || !tr.arrived) return null;
      tr.arrived = false;
      const st = stations[tr.at]; ride.board.x = st.entrance.x; ride.board.z = st.entrance.z - 2;   // (off at the hall it just pulled into)
      return tr;
    },
    update(dt) { clock += dt; for (const tr of trains) place(tr); },
  };
}
