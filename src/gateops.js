// gateops.js — the big airports' gates and ground traffic (Dec 2026).
//
// The owner's rule: by day no gate stands empty for more than a minute. So an aeroplane at a gate does not leave on a
// timer any more. It leaves when the aeroplane that will take its place has landed and is about a pushback away
// (a "swap"): the gate is empty only between the pushback and the next one rolling in. About fifteen aeroplanes are
// always in the air between the five airports to keep the swaps coming.
//
// And nothing may overlap on the ground, so this file also gives every airport one-way taxi routes and a ground
// controller:
//   • ARRIVALS land (toward +z in the airport's own frame), roll the whole runway, leave it by the far stub, come back
//     down the parallel taxiway and turn into their gate.
//   • DEPARTURES are pushed back tail-first onto a lane behind the gates, nose pointing the way the traffic goes, taxi
//     to the near stub, hold short, line up and go.
//   • Every moving aeroplane looks along its own path for the others' real outlines (fuselage, wings, tailplane) and
//     stops short of them; a pushback reserves the whole of its sweep before it starts.
//
// In an airport's own frame (bigairports.js): x across the field from the runway (0) to the terminal (406), z along
// the runway; runway pavement x ±60, taxiway x 104, stubs at z ±368.
//   six-gate airports: lead-in lines from the taxiway to each gate; the pushback lane is x 270.
//   Galveston:         Concourse B's gates open straight onto the taxiway (x 104); Terminal A's onto the lane (x 303),
//                      reached by the north cross taxiway (z 368) and left by the south one (z -320).
// main.js owns the flights in the air; it hands the ground legs to this file (f.g) and asks it where to fly next.
import { JET_TYPES } from './gfx/airliner.js';

const SPEC = {}; for (const t of JET_TYPES) SPEC[t.typeName] = t.spec;

const TAXI_X = 104, STUB_Z = 368, EXIT_Z = 330;        // the taxiway, the stubs, where the landing roll ends
const LANE6 = 270, LANE_A = 303;                       // the pushback lanes
const APRON_Z = 336;                                   // the apron (and the level ground) ends here
const V_TAXI = 11, V_TURN = 7, V_DOCK = 4, V_PUSH = 5, V_PUSH_LONG = 6.5;
const A_ACC = 1.8, A_DEC = 1.5, A_BRAKE = 3;
const CLEAR = 3;                                       // metres kept between two aeroplanes' outlines
const CLEAR_PARKED = 2, CLEAR_CLAIM = 5.5;             // from one standing at its gate; from the space another has claimed
const GEAR = 0.28;                                     // an airliner's wheels above the apron's datum (as main.js)

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- a ground path: straight runs joined by round corners (world metres). at(s, out) -> out.x, out.z ----
export function groundPath(wp) {
  const P = [];
  const push = (x, z) => { const l = P[P.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-3) P.push([x, z]); };
  let used = 0;                                         // how much of the run into this corner the last corner took
  for (let i = 0; i < wp.length; i++) {
    const p = wp[i];
    if (i === 0 || i === wp.length - 1 || !p.r) { push(p.x, p.z); used = 0; continue; }
    const a = wp[i - 1], b = wp[i + 1];
    let ux = a.x - p.x, uz = a.z - p.z, vx = b.x - p.x, vz = b.z - p.z;
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(Math.max(-1, Math.min(1, ux * vx + uz * vz)));      // the angle between the two runs (π = straight on)
    if (ang > 3.1 || ang < 0.05) { push(p.x, p.z); used = 0; continue; }
    const tan = Math.tan(ang / 2);
    const nextCorner = i + 1 < wp.length - 1 && wp[i + 1].r;
    const t = Math.min(p.r / tan, lu - used - 0.5, nextCorner ? lv * 0.5 : lv - 0.5);
    const r = t * tan, hx = ux + vx, hz = uz + vz, hl = Math.hypot(hx, hz), dc = r / Math.sin(ang / 2);
    const cx = p.x + hx / hl * dc, cz = p.z + hz / hl * dc;
    const a0 = Math.atan2(p.z + uz * t - cz, p.x + ux * t - cx);
    let d = Math.atan2(p.z + vz * t - cz, p.x + vx * t - cx) - a0;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const n = Math.max(3, Math.ceil(Math.abs(d) / 0.05));
    for (let k = 0; k <= n; k++) { const an = a0 + d * k / n; push(cx + Math.cos(an) * r, cz + Math.sin(an) * r); }
    used = t;
  }
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (s, out) => {
    let i;
    if (s <= 0) i = 0; else if (s >= L) i = P.length - 2;
    else { let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } i = lo; }
    const a = P[i], b = P[i + 1], f = (s - cum[i]) / (cum[i + 1] - cum[i]);     // (runs on straight past either end)
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f;
    return out;
  };
  const _a = { x: 0, z: 0 }, _b = { x: 0, z: 0 };
  // the way the path points at s (radians, 0 = +z), smoothed over 4 m so a corner's short chords do not show
  const heading = (s) => { at(s - 2, _a); at(s + 2, _b); return Math.atan2(_b.x - _a.x, _b.z - _a.z); };
  const sNear = (x, z) => {
    let best = 0, bd = 1e18;
    for (let i = 0; i < P.length - 1; i++) {
      const ex = P[i + 1][0] - P[i][0], ez = P[i + 1][1] - P[i][1], l = ex * ex + ez * ez;
      const t = Math.max(0, Math.min(1, ((x - P[i][0]) * ex + (z - P[i][1]) * ez) / l));
      const d = (x - P[i][0] - ex * t) ** 2 + (z - P[i][1] - ez * t) ** 2;
      if (d < bd) { bd = d; best = cum[i] + Math.sqrt(l) * t; }
    }
    return best;
  };
  return { P, cum, L, at, heading, sNear };
}

// ---- an aeroplane's outline on the ground: capsules [x0, z0, x1, z1, r] in its own frame (+z the nose) ----
// One down the fuselage, three along each wing (it is swept and tapered, so one would not do), one across the tailplane.
// The numbers are the ones gfx/airliner.js builds the wing from.
const NCAP = 8;
export function outlineOf(plane) {
  const u = plane.userData;
  if (u._outline) return u._outline;
  const sz = u.size || { L: 38, R: 2, span: 36 }, spec = SPEC[u.airlinerType] || {};
  const L = sz.L, R = sz.R, half = sz.span / 2;
  const chord = spec.chord ?? L * 0.19, tipC = chord * (spec.taper ?? 0.26);
  const sweep = Math.tan((spec.sweep ?? 27) * Math.PI / 180);
  const wingZ = spec.wingZ ?? (spec.rear ? -L * 0.02 : L * 0.045) + chord * 0.45;
  const rootX = (u.cabin && u.cabin.rootX) || R * 0.9;
  const mid = (f) => { const x = rootX + (half - rootX) * f, c = chord + (tipC - chord) * f; return [x, wingZ - (x - rootX) * sweep - c / 2, c / 2]; };
  const c = new Float64Array(NCAP * 5); let n = 0;
  const cap = (x0, z0, x1, z1, r) => { c[n++] = x0; c[n++] = z0; c[n++] = x1; c[n++] = z1; c[n++] = r; };
  const fr = R + 0.4;
  cap(0, -L / 2 - 2.5 + fr, 0, L / 2 - fr, fr);                                   // fuselage (the fin's tip reaches 3 m behind the body)
  const w0 = mid(0), w1 = mid(0.33), w2 = mid(0.66), w3 = mid(1), r1 = mid(0.05)[2], r2 = mid(0.4)[2], r3 = mid(0.75)[2];
  for (const sd of [-1, 1]) {
    cap(0, w0[1], sd * w1[0], w1[1], r1); cap(sd * w1[0], w1[1], sd * w2[0], w2[1], r2);
    cap(sd * w2[0], w2[1], sd * (w3[0] - r3 + 0.3), w3[1] + (r3 - 0.3) * sweep, r3);                 // (the tip itself, not a half chord past it)
  }
  const stabS = spec.stab ?? sz.span * 0.2, sr = Math.max(1.6, stabS * 0.32);
  cap(-stabS + sr * 0.6, -L / 2 + sr - stabS * 0.25, stabS - sr * 0.6, -L / 2 + sr - stabS * 0.25, sr);   // tailplane
  u._outline = { c, rad: Math.max(half, L / 2 + 3) + 0.5, L, half };
  return u._outline;
}
// the outline at a place and heading, in the world: out = Float64Array(NCAP * 5)
function poseOutline(o, x, z, h, out) {
  const cs = Math.cos(h), sn = Math.sin(h), c = o.c;
  for (let i = 0; i < NCAP * 5; i += 5) {
    out[i] = x + c[i] * cs + c[i + 1] * sn; out[i + 1] = z - c[i] * sn + c[i + 1] * cs;
    out[i + 2] = x + c[i + 2] * cs + c[i + 3] * sn; out[i + 3] = z - c[i + 2] * sn + c[i + 3] * cs;
    out[i + 4] = c[i + 4];
  }
  return out;
}
function ptSeg(px, pz, x0, z0, x1, z1) {
  const ex = x1 - x0, ez = z1 - z0, l = ex * ex + ez * ez;
  let t = l > 1e-9 ? ((px - x0) * ex + (pz - z0) * ez) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - x0 - ex * t, dz = pz - z0 - ez * t;
  return dx * dx + dz * dz;
}
function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
  const o1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), o2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  const o3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), o4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  if (o1 * o2 < 0 && o3 * o4 < 0) return 0;
  return Math.sqrt(Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz)));
}
// the least gap between two posed outlines (negative: they overlap)
export function outlineGap(A, B) {
  let m = 1e9;
  for (let i = 0; i < NCAP * 5; i += 5) for (let j = 0; j < NCAP * 5; j += 5) {
    const d = segSeg(A[i], A[i + 1], A[i + 2], A[i + 3], B[j], B[j + 1], B[j + 2], B[j + 3]) - A[i + 4] - B[j + 4];
    if (d < m) m = d;
  }
  return m;
}

// =====================================================================================================================
// o: { airliners, hubs (bigAirportsFx.byId), hubIds, isDay(), locked(f) (a ticket, a passenger, you aboard, the New York
//      jets), runway: { owner(id), claim(id, f), release(id, f) }, seed }
export function createGateOps(o) {
  const { airliners, hubs, hubIds } = o;
  const rng = mulberry32(o.seed || 20261205);
  const RW = o.runway;
  const T = { now: 0, tick: 0, far: 0 };
  const lineup = {};                    // hubId -> the departure that is on the runway behind a landing aeroplane
  const slot = {};                      // hubId -> when the last aeroplane sent there is due
  const stats = { swaps: 0, orbitsNoGate: 0, replans: 0, pushWaits: 0, emptyTakes: 0 };
  let seq = 0;

  const G = {};                         // per hub: its frame and gates
  for (const id of hubIds) {
    const H = hubs[id], cs = Math.cos(H.yaw), sn = Math.sin(H.yaw), sat = !!H.plan.satellite;
    G[id] = {
      id, H, sat, y: H.y,
      toLocal: (x, z) => { const dx = x - H.x, dz = z - H.z; return [dx * cs - dz * sn, dx * sn + dz * cs]; },
      W: (lx, lz, r) => { const [x, z] = H.toWorld(lx, lz); return { x, z, r }; },
      dwell: sat ? 420 : 240,           // the least time at a gate (seconds), by day
      spacing: sat ? 75 : 100,          // one runway: about this long between two arrivals
      nyGate: -1,
      // crossings where only one aeroplane may be at a time (the airport's own frame): at a six-gate airport, where
      // each gate's lead-in line crosses the pushback lane; at Galveston, where Terminal A's way out joins the taxiway
      zones: sat ? [{ x0: 60, x1: 160, z0: -372, z1: -280 }] : H.plan.gates.map((g) => ({ x0: LANE6 - 31, x1: LANE6 + 31, z0: g.z - 38, z1: g.z + 38 })),
      zoneOwner: [],
    };
    { const zs = H.plan.gates.map((g) => g.z).sort((a, b) => a - b); G[id].tight = zs.some((z, k) => k && z - zs[k - 1] < 60); }   // (gates 48 m apart)
  }
  // where along a path an aeroplane's outline is inside each crossing: [{ i, enter, leave }]
  function zoneSpans(A, path, plane, rev) {
    const ol = outlineOf(plane), out = [], c = new Float64Array(NCAP * 5), q = { x: 0, z: 0 };
    for (let s = 0; ; s += 3) {
      const ss = Math.min(s, path.L);
      path.at(ss, q); poseOutline(ol, q.x, q.z, path.heading(ss) + (rev ? Math.PI : 0), c);
      const [cx, cz] = A.toLocal(q.x, q.z);
      for (let i = 0; i < A.zones.length; i++) {
        const Z = A.zones[i];
        if (cx < Z.x0 - ol.rad - 4 || cx > Z.x1 + ol.rad + 4 || cz < Z.z0 - ol.rad - 4 || cz > Z.z1 + ol.rad + 4) continue;
        let hit = false;
        for (let k = 0; k < NCAP * 5 && !hit; k += 5) for (let t = 0; t <= 4; t++) {
          const [lx, lz] = A.toLocal(c[k] + (c[k + 2] - c[k]) * t / 4, c[k + 1] + (c[k + 3] - c[k + 1]) * t / 4), r = c[k + 4] + 3;
          if (lx > Z.x0 - r && lx < Z.x1 + r && lz > Z.z0 - r && lz < Z.z1 + r) { hit = true; break; }
        }
        if (!hit) continue;
        let e = out.find((o) => o.i === i); if (!e) out.push(e = { i, enter: ss, leave: ss });
        e.leave = ss;
      }
      if (ss >= path.L) break;
    }
    for (const e of out) if (e.leave >= path.L - 3.01) e.leave = 1e9;      // still in it where the path ends
    return out.sort((a, b) => a.enter - b.enter);
  }
  const zoneFree = (A, i, f) => { const w = A.zoneOwner[i]; return !w || w === f || !w.g || w.g.hub !== A.id; };
  const zonesDrop = (f, A, keep) => { for (let i = 0; i < A.zones.length; i++) if (A.zoneOwner[i] === f && !(keep && keep.some((e) => e.i === i))) A.zoneOwner[i] = null; };
  const hubOf = (f) => (f.phase === 'park' ? f.atId : f.g ? f.g.hub : null);
  const holds = (f) => !!(f.bagHold || f.fuelHold || f.laneHold || (f.paxHold && !f.pax));
  const locked = (f) => !f.ops || !!o.locked(f);

  // where a given aeroplane stands at gate g, in the airport's frame
  function gateLocal(A, g, plane) {
    const gs = A.H.gateSpot(g, plane);
    return A.toLocal(gs.x, gs.z);
  }
  const laneOf = (A, g) => (!A.sat ? LANE6 : A.H.plan.gates[g].conc === 'A' ? LANE_A : TAXI_X);
  const firstS = (path, A, test, from = 0) => { const q = { x: 0, z: 0 }; for (let s = from; s <= path.L; s += 2) { path.at(s, q); const [lx, lz] = A.toLocal(q.x, q.z); if (test(lx, lz)) return s; } return path.L; };

  // ---- the way IN: from the end of the landing roll to gate g ----
  function routeIn(id, g, plane, leaver) {
    const A = G[id], [gx, gz] = gateLocal(A, g, plane), ol = outlineOf(plane), lane = laneOf(A, g);
    let wp;
    if (!A.sat || lane === TAXI_X) wp = [A.W(0, EXIT_Z), A.W(0, STUB_Z, 40), A.W(TAXI_X, STUB_Z, 40), A.W(TAXI_X, gz, 45), A.W(gx, gz)];
    else wp = [A.W(0, EXIT_Z), A.W(0, STUB_Z, 40), A.W(LANE_A, STUB_Z, 55), A.W(LANE_A, gz, 38), A.W(gx, gz)];
    const path = groundPath(wp);
    // clear of the runway: the tail is 8 m outside the widest wing that can be rolling down it
    const clearS = firstS(path, A, (lx) => lx >= 31 + 8 + ol.L / 2 + 3);
    let holdS, pastS = path.L;
    if (!A.sat) {
      // six gates: wait on the lead-in line, short of the pushback lane (and clear of the taxiway behind)
      const xh = Math.max(TAXI_X + 31 + 6 + ol.L / 2 + 3, Math.min(LANE6 - 34 - ol.L / 2 - 10, gx - 60));
      holdS = firstS(path, A, (lx, lz) => Math.abs(lz - gz) < 1 && lx >= xh, clearS);
      pastS = firstS(path, A, (lx, lz) => Math.abs(lz - gz) < 1 && lx >= LANE6 + 31 + 4 + ol.L / 2 + 3, holdS);
    } else {
      // Galveston: wait on the lane, north of where the aeroplane leaving the gate swings its tail
      const xl = leaver ? outlineOf(leaver.plane).L / 2 + 3 : A.H.plan.gates[g].wide ? 37 : 27;
      const zh = gz + 40 + xl + ol.L / 2 + 8;
      holdS = Math.max(0, firstS(path, A, (lx, lz) => Math.abs(lx - lane) < 1 && lz <= zh));
      if (zh >= STUB_Z - 60) holdS = Math.max(0, firstS(path, A, (lx, lz) => Math.abs(lx - lane) < 1 && lz <= gz + 46) - (zh - gz - 46));
    }
    return { path, holdS: Math.min(holdS, path.L - 30), clearS, pastS, gate: g };
  }

  // ---- the way OUT: the pushback (driven tail-first) and the taxi to the runway ----
  function routeOut(id, g, plane) {
    const A = G[id], [gx, gz] = gateLocal(A, g, plane), ol = outlineOf(plane), lane = laneOf(A, g);
    let R = Math.min(40, gx - lane - 2);
    let E = R + 1, yFirst = false;
    if (!A.sat) {
      // room for the next aeroplane to pass in front of our nose into the gate? Then it goes first. (Not where the gates
      // are 48 m apart, as at the ten-gate airports: the nose would stand in the next gate's crossing, which the one
      // coming in needs too, and they would wait for each other.)
      const full = ol.L / 2 + 31 + 16;
      if (!A.tight && gz + full + ol.L / 2 + 3 <= APRON_Z) { E = Math.max(E, full); yFirst = true; }
      else { R = 28; E = R + 1; }                       // (no: a tight turn, and we cross the lead-in before it comes)
    }
    const push = groundPath([A.W(gx, gz), A.W(lane, gz, R), A.W(lane, gz + E)]);
    let wp;
    if (!A.sat) wp = [A.W(LANE6, gz + E), A.W(LANE6, -310, 45), A.W(TAXI_X, -310, 40), A.W(TAXI_X, -STUB_Z, 35), A.W(0, -STUB_Z, 40), A.W(0, -318)];
    else if (lane === LANE_A) wp = [A.W(LANE_A, gz + E), A.W(LANE_A, -320, 35), A.W(TAXI_X, -320, 35), A.W(TAXI_X, -398, 35), A.W(0, -431, 30), A.W(0, -358)];
    else wp = [A.W(TAXI_X, gz + E), A.W(TAXI_X, -398, 35), A.W(0, -431, 30), A.W(0, -358)];
    const out = groundPath(wp);
    // hold short: the nose 9 m outside the widest wing that can be on the runway
    let holdS = 0; { const q = { x: 0, z: 0 }; for (let s = 0; s <= out.L; s += 2) { out.at(s, q); const [lx] = A.toLocal(q.x, q.z); if (lx >= 31 + 9 + ol.L / 2) holdS = s; } }
    // the nose is north of the lead-in by the widest wing that can come down it (the next one may pass)
    const noseS = yFirst ? firstS(push, A, (lx, lz) => Math.abs(lx - lane) < 1.5 && lz - ol.L / 2 >= gz + 31 + 11) : push.L;
    // and, going out first, the tail is south of it
    const clearS = firstS(out, A, (lx, lz) => lz + ol.L / 2 + 3 <= gz - 31 - 5);
    return { push, out, holdS, noseS, clearS, yFirst, gate: g, pushT: (yFirst ? noseS : push.L) / V_PUSH + 4.5 };
  }

  // where the take-off run starts and the landing roll ends (world), for main.js's flight paths
  const lineupPoint = (id) => { const A = G[id]; return A.W(0, A.sat ? -358 : -318); };
  const exitPoint = (id) => G[id].W(0, EXIT_Z);

  // ---- who is where ----
  const occ = {};                                    // hubId -> [aeroplane parked at gate g]
  function scan() {
    for (const id of hubIds) { const a = occ[id] || (occ[id] = []); a.length = hubs[id].gates.length; a.fill(null); }
    for (const f of airliners) {
      if (f.phase === 'park' && occ[f.atId] && f.gateIdx != null) occ[f.atId][f.gateIdx] = f;
      if (f.role === 'ny_to' && f.homeGate != null && G[f.homeId]) G[f.homeId].nyGate = f.homeGate;
    }
  }
  const fits = (id, g, plane) => !hubs[id].gateFits || hubs[id].gateFits(g, plane);
  const inbound = (id) => { let n = 0; for (const f of airliners) if (f.ops && f.phase === 'fly' && f.toId === id && (f._depDone || (f.g && f.g.kind === 'in'))) n++; else if (f.ops && f.phase === 'fly' && f.toId === id) n++; return n; };
  const planFor = (id, g, not) => airliners.find((f) => f !== not && f.plan && f.plan.hub === id && f.plan.g === g);
  const leaving = (id, g) => airliners.find((f) => f.g && f.g.hub === id && f.g.gate === g && f.g.kind !== 'in');

  // ---- a gate for an arrival: an empty one, or a swap with an aeroplane that has had its time there ----
  function makePlan(f, relaxed) {
    const id = f.toId, A = G[id]; if (!A) return null;
    let best = null, bs = -1e9;
    for (let g = 0; g < A.H.gates.length; g++) {
      if (g === A.nyGate || !fits(id, g, f.plane) || planFor(id, g, f)) continue;
      const x = occ[id][g];
      let sc;
      if (!x) sc = 5000 + (leaving(id, g) ? 500 : 0) + (g === f.destGateIdx ? 5 : 0) - g;        // empty (or being left right now)
      else {
        if (locked(x) || x.swapFor || holds(x) || x.waitT === Infinity) continue;
        const stood = T.now - (x.parkT || 0);
        if (!(x.waitT <= 0 || (relaxed && stood > 90) || (f.pax && stood > 30))) continue;
        sc = stood;                                                                                // the one that has stood longest
        if (A.H.plan.gates[g].wide && outlineOf(f.plane).half <= 22.5) sc -= 1e4;                  // keep the wide gates for the wide jets
      }
      if (sc > bs) { bs = sc; best = g; }
    }
    if (best == null) return null;
    const x = occ[id][best];
    f.plan = { hub: id, g: best, partner: x || null, route: routeIn(id, best, f.plane, x), xr: x ? routeOut(id, best, x.plane) : null };
    f.destGateIdx = best;
    if (x) { x.swapFor = f; x.swapGo = false; x.depRoute = f.plan.xr; stats.swaps++; } else stats.emptyTakes++;
    return f.plan;
  }
  function dropPlan(f) {
    const p = f.plan; if (!p) return;
    if (p.partner && p.partner.swapFor === f) { p.partner.swapFor = null; p.partner.swapGo = false; }
    f.plan = null;
  }
  // called by main.js when an arrival asks for the runway: has it a gate to go to?
  function arrivalOk(f) {
    if (f.plan) return true;
    scan();
    if (makePlan(f, true)) return true;
    if (!f._noGateSaid) { f._noGateSaid = true; stats.orbitsNoGate++; }
    return false;
  }

  // seconds until an arrival reaches the place where it waits for its gate
  function etaHold(f) {
    const r = f.plan.route;
    if (f.g) return f.g.kind === 'in' ? Math.max(0, r.holdS - f.g.s) / 8.5 : 1e9;
    const m = f.marks; if (!m || !f._depDone) return 1e9;
    if (f.s < m.final) return 1e9;
    if (f.s < m.touch) return (m.touch - f.s) / 42 + (f.path.L - m.touch) / 27 + r.holdS / 8.5;
    return (f.path.L - f.s) / 27 + r.holdS / 8.5;
  }

  // ---- where a departure flies to ----
  function estFlight(a, b) { const A = hubs[a], B = hubs[b]; return 150 + Math.hypot(A.x - B.x, A.z - B.z) / 85; }
  function pickDest(f) {
    scan();
    const from = f.atId; let best = null, bs = -1e9;
    for (const id of hubIds) {
      if (id === from) continue;
      const A = G[id], eta = estFlight(from, id);
      let room = 0, empty = 0;
      for (let g = 0; g < A.H.gates.length; g++) {
        if (g === A.nyGate || !fits(id, g, f.plane)) continue;
        const x = occ[id][g];
        if (!x) { if (!planFor(id, g)) { room++; empty++; } } else if (!locked(x) && x.waitT !== Infinity && x.waitT <= eta) room++;
      }
      if (!room && !empty) { let any = false; for (let g = 0; g < A.H.gates.length; g++) if (g !== A.nyGate && fits(id, g, f.plane)) any = true; if (!any) continue; }
      const inb = inbound(id);
      room -= inb;
      const gap = Math.min(300, T.now + eta - (slot[id] || -1e9)) / A.spacing;                     // 1 = a full runway slot behind the last one sent
      const sc = (room >= 1 ? 1000 : room * 100) + Math.min(empty, 3) * 150 + Math.min(gap, 2) * 120 - inb * 20 + rng() * 30;
      if (sc > bs) { bs = sc; best = id; }
    }
    if (best) slot[best] = Math.max(slot[best] || -1e9, T.now + estFlight(from, best));
    return best;
  }
  // the city shown at the gate until the aeroplane really leaves
  function postDest(f) {
    const ok = hubIds.filter((id) => id !== f.atId && hubs[id].gates.some((_, g) => g !== G[id].nyGate && fits(id, g, f.plane)));
    return ok.length ? ok[Math.floor(rng() * ok.length)] : f.toId;
  }
  // main.js: an aeroplane has just been put on its gate
  function onPark(f) {
    dropPlan(f);
    f.g = null; f.swapFor = null; f.swapGo = false; f.depRoute = null; f._noGateSaid = false;
    f.parkT = T.now;
    const A = G[f.atId];
    if (A && f.ops && f.waitT !== Infinity) f.waitT = T.now < 1 ? A.dwell * rng() : A.dwell * (0.85 + rng() * 0.4) * (o.isDay() ? 1 : 2.5);   // (when the game starts they have been there for different times)
  }
  // may this parked aeroplane, whose time is up, leave now?
  const cleared = (f) => !!(f.pax || (f.swapGo && f.swapFor && f.swapFor.plan && f.swapFor.plan.partner === f));

  // ---- the outlines on the ground at each airport, and what each moving aeroplane may do ----
  const bodies = {};                                  // hubId -> [{ f, c (posed outline), x, z, rad }]
  const _q = { x: 0, z: 0 }, _tmp = new Float64Array(NCAP * 5), _tmp0 = new Float64Array(NCAP * 5);
  const bodyOf = (f) => { if (!f._body) f._body = { f, c: new Float64Array(NCAP * 5), x: 0, z: 0, rad: 0 }; return f._body; };
  function setBody(f) {
    const b = bodyOf(f), p = f.plane.position, ol = outlineOf(f.plane);
    poseOutline(ol, p.x, p.z, f.plane.rotation.y, b.c); b.x = p.x; b.z = p.z; b.rad = ol.rad;
    return b;
  }
  // who gives way: a pushback to nobody; then an aeroplane that has just been pushed back and must cross its own gate's
  // lead-in before the next one can come in; then arrivals; then the rest of the departures. The older leg first.
  const prio = (f) => (f.g.kind === 'push' ? 4e6 : f.g.kind === 'out' && !f.g.wasYFirst && f.g.s < f.g.r.clearS ? 3e6 : f.g.kind === 'in' ? 2e6 : 1e6) - f.g.seq;
  const poseAt = (f, s, out) => {
    const g = f.g; g.path.at(s, _q);
    return poseOutline(outlineOf(f.plane), _q.x, _q.z, g.path.heading(s) + (g.kind === 'push' ? Math.PI : 0), out);
  };
  // how far along its path may f go before its outline comes within CLEAR of a body or of a claim that is not its to cross?
  function limitOf(f, list, claims, D) {
    const g = f.g, me = bodyOf(f), rad = me.rad;
    let near = null;
    for (const b of list) {
      if (b.f === f) continue;
      if (Math.hypot(b.x - me.x, b.z - me.z) > rad + b.rad + D + CLEAR + 2) continue;
      (near || (near = [])).push(b, outlineGap(me.c, b.c));
    }
    let nearC = null;
    if (claims) for (const c of claims) {
      if (c.f === f) continue;
      if (Math.hypot(c.x - me.x, c.z - me.z) > rad + c.rad + D + CLEAR + 2) continue;
      const g0 = outlineGap(me.c, c.c);
      if (g0 < 0.5) continue;                            // already in that space: get out of it (its owner is watching our outline)
      (nearC || (nearC = [])).push(c, g0);
    }
    if (!near && !nearC) return Infinity;
    const end = Math.min(g.path.L, g.s + D);
    for (let s = g.s + 3; ; s += 3) {
      const ss = Math.min(s, end);
      g.path.at(ss, _q); const px = _q.x, pz = _q.z;
      poseAt(f, ss, _tmp);
      if (near) for (let i = 0; i < near.length; i += 2) {
        const b = near[i]; if (Math.hypot(b.x - px, b.z - pz) > rad + b.rad + CLEAR) continue;
        const gap = outlineGap(_tmp, b.c);
        if (gap < (b.f.phase === 'park' ? CLEAR_PARKED : CLEAR) && gap < near[i + 1] - 0.1) { g.blockedBy = b.f; return Math.max(g.s, ss - 3.5); }
      }
      if (nearC) for (let i = 0; i < nearC.length; i += 2) {
        const c = nearC[i]; if (Math.hypot(c.x - px, c.z - pz) > rad + c.rad + CLEAR_CLAIM) continue;
        const gap = outlineGap(_tmp, c.c);
        if (gap < CLEAR_CLAIM && gap < nearC[i + 1] - 0.1) { g.blockedBy = c.f; return Math.max(g.s, ss - 3.5); }
      }
      if (ss >= end) break;
    }
    return Infinity;
  }
  // the space f will be in next: poses along its path up to `to`
  function claim(f, to, claims) {
    const g = f.g, ol = outlineOf(f.plane);
    for (let s = g.s + 5; s <= to + 0.01; s += 5) {
      g.path.at(s, _q);
      claims.push({ f, c: poseAt(f, s, new Float64Array(NCAP * 5)), x: _q.x, z: _q.z, rad: ol.rad });
    }
  }
  const hubClaims = {};
  function control(id, slow) {
    const list = bodies[id]; list.length = 0;
    const movers = [];
    for (const f of airliners) {
      if (f.phase === 'park') { if (f.atId === id) list.push(setBody(f)); continue; }
      if (f.g) { if (f.g.hub === id) { list.push(setBody(f)); movers.push(f); } continue; }
      // on its take-off run or landing roll, or one of the New York jets taxiing the old way: a body while it is slow and low
      const at = f._depDone ? f.toId : f.fromId;
      if (at === id && f.plane.position.y - G[id].y < 2.5 && (f.v || 0) < 25) list.push(setBody(f));
    }
    const claims = hubClaims[id] || (hubClaims[id] = []); claims.length = 0;
    if (!movers.length) return;
    movers.sort((a, b) => prio(b) - prio(a));
    for (const f of movers) {
      const g = f.g, D = g.v * g.v / (2 * A_BRAKE) + 14 + (slow ? g.v * 0.25 : 0);
      g.blockedBy = null;
      g.limit = limitOf(f, list, claims, D);
      // a pushback keeps the whole of its sweep; the others the next 80 m (so that one giving way at a junction stops
      // clear of the whole turn, not just of the next few metres), but never past where they must wait or are stopped
      claim(f, g.kind === 'push' ? g.path.L : Math.min(g.path.L, g.limit, g.stopAt ?? g.path.L, g.s + Math.max(D, 80)), claims);
    }
  }
  // is the whole of this pushback free, of aeroplanes and of what the moving ones have claimed?
  function sweepFree(f, r) {
    const id = f.atId, list = bodies[id], claims = hubClaims[id] || [], ol = outlineOf(f.plane), me = setBody(f);
    for (let s = 0; s <= r.push.L; s += 4) {
      r.push.at(s, _q); const px = _q.x, pz = _q.z;
      poseOutline(ol, px, pz, r.push.heading(s) + Math.PI, _tmp);
      for (const b of list) {
        if (b.f === f || Math.hypot(b.x - px, b.z - pz) > ol.rad + b.rad + CLEAR) continue;
        const gap = outlineGap(_tmp, b.c);
        if (gap < (b.f.phase === 'park' ? CLEAR_PARKED : CLEAR) && gap < outlineGap(me.c, b.c) - 0.1) { f._sweepBy = b.f; f._sweepAt = s; return false; }
      }
      for (const c of claims) {
        if (c.f === f || Math.hypot(c.x - px, c.z - pz) > ol.rad + c.rad + CLEAR_CLAIM) continue;
        if (outlineGap(_tmp, c.c) < CLEAR_CLAIM) { f._sweepBy = c.f; f._sweepAt = -s; return false; }
      }
    }
    return true;
  }

  // ---- leaving a gate: main.js has chosen f.toId; start the pushback if its sweep is free ----
  function depart(f) {
    const id = f.atId; if (!G[id]) return false;
    const r = f.depRoute && f.depRoute.gate === f.gateIdx ? f.depRoute : routeOut(id, f.gateIdx, f.plane);
    if (!bodies[id]) return false;
    if (!sweepFree(f, r)) { stats.pushWaits++; return false; }
    const A = G[id], zs = zoneSpans(A, r.push, f.plane, true);
    if (zs.some((e) => !zoneFree(A, e.i, f))) { stats.pushWaits++; return false; }
    for (const e of zs) A.zoneOwner[e.i] = f;
    const y = f.swapFor && f.swapFor.plan && f.swapFor.plan.partner === f ? f.swapFor : null;
    if (y) y.plan.partner = null;                        // the gate is now simply free for it
    f.g = { kind: 'push', hub: id, gate: f.gateIdx, path: r.push, s: 0, v: 0, seq: seq++, limit: Infinity, r, yFirst: r.yFirst && !!y, y, pause: 1.5, waited: 0, zones: zs };
    f.swapFor = null; f.swapGo = false; f.depRoute = null;
    return true;
  }
  // the end of the landing roll: on to the gate
  function startIn(f) {
    scan();
    if (!f.plan || f.plan.hub !== f.toId) { dropPlan(f); if (!makePlan(f, true)) {
      // no gate at all (it should have waited in the air for one): head for the one it was promised and wait short of it
      const g = f.destGateIdx != null && fits(f.toId, f.destGateIdx, f.plane) ? f.destGateIdx : hubs[f.toId].gates.findIndex((_, k) => k !== G[f.toId].nyGate && fits(f.toId, k, f.plane));
      f.plan = { hub: f.toId, g, partner: null, route: routeIn(f.toId, g, f.plane), xr: null }; f.destGateIdx = g;
    } }
    const r = f.plan.route;
    f.g = { kind: 'in', hub: f.toId, gate: f.plan.g, path: r.path, s: 0, v: Math.min(f.v || 12, 14), seq: seq++, limit: Infinity, r, released: false, gateOK: false, zones: zoneSpans(G[f.toId], r.path, f.plane, false) };
  }
  // may the arrival go on from its waiting place to the gate?
  function gateFree(f) {
    const g = f.g, id = g.hub, A = G[id];
    for (const a of airliners) {
      if (a === f) continue;
      if (a.phase === 'park' && a.atId === id && a.gateIdx === g.gate) return false;
      if (a.g && a.g.hub === id && a.g.gate === g.gate && a.g.kind !== 'in') {
        if (a.g.kind === 'push') { if (!(A.sat ? a.g.s > 3 : a.g.yFirst && a.g.y === f && a.g.s >= a.g.r.noseS)) return false; }   // (Galveston: its sweep is claimed, come up behind it)
        else if (!A.sat && !a.g.wasYFirst && a.g.s < 1) return false;                               // (six gates: it will cross our lead-in on its way out, and has the right of way)
      }
    }
    return true;
  }
  // may a departure at the hold line go onto the runway?
  function arrivalDue(id, f) {
    for (const a of airliners) {
      if (a === f || a.phase !== 'fly' || a.toId !== id || !a._depDone || a.g || !a.marks) continue;
      if (a.s < a.marks.touch && a.s >= a.marks.final - 1500) return true;
    }
    return false;
  }
  function runwayOK(f) {
    const id = f.g.hub, own = RW.owner(id);
    if (own === f) return true;
    if (lineup[id] && lineup[id] !== f) return false;
    if (!own) { if (arrivalDue(id, f)) return false; return RW.claim(id, f); }
    // behind an aeroplane that has landed and is well down the runway: line up and wait
    if (own.toId === id && own._depDone && own.ops) {
      const p = own.plane.position, [, lz] = G[id].toLocal(p.x, p.z);
      if ((own.g && own.g.kind === 'in') || (own.marks && own.s > own.marks.touch && lz > -120)) { lineup[id] = f; return true; }
    }
    return false;
  }

  // ---- one step of an aeroplane's ground leg. Returns 'lined' (on the runway, it is yours: fly), 'gate' (park it), or null ----
  function pose(f) {
    const g = f.g; g.path.at(g.s, _q);
    f.plane.position.set(_q.x, G[g.hub].y + GEAR, _q.z);
    f.plane.rotation.set(0, g.path.heading(g.s) + (g.kind === 'push' ? Math.PI : 0), 0);
  }
  function step(f, dt) {
    const g = f.g, P = g.path, id = g.hub;
    if (g.pause > 0) { g.pause -= dt; g.v = f.v = 0; pose(f); return null; }
    let stop = P.L, vt = V_TAXI;
    if (g.kind === 'push') vt = P.L > 80 ? V_PUSH_LONG : V_PUSH;     // (the long pushes, Galveston's Terminal A: quicker, so the gate is not empty for over a minute)
    else {
      const dh = Math.abs(Math.atan2(Math.sin(P.heading(g.s + 22) - P.heading(g.s)), Math.cos(P.heading(g.s + 22) - P.heading(g.s))));
      if (dh > 0.12) vt = V_TURN;
      if (g.kind === 'in') {
        if (P.L - g.s < 6) vt = V_DOCK;
        if (!g.released && g.s >= g.r.clearS) { g.released = true; RW.release(id, f); const l = lineup[id]; if (l && !RW.owner(id)) RW.claim(id, l); }
        if (!g.gateOK) { if (g.s >= g.r.holdS - 40 && gateFree(f)) g.gateOK = true; else stop = Math.min(stop, g.r.holdS); }
      } else if (!g.rwOK) {
        if (g.s >= g.r.holdS - 20 && runwayOK(f)) g.rwOK = true; else stop = Math.min(stop, g.r.holdS);
      }
    }
    // the crossings ahead: take one if it is free, else stop short of it; give it back once the tail is out
    if (g.zones) {
      const A = G[id], brake = g.v * g.v / (2 * A_DEC) + 8;
      const Z = g.zones;
      for (let j = 0; j < Z.length; j++) {
        const e = Z[j];
        if (g.s > e.leave + 1) { if (A.zoneOwner[e.i] === f) A.zoneOwner[e.i] = null; continue; }
        if (A.zoneOwner[e.i] === f) continue;
        if (g.s + brake < e.enter) break;
        // the crossings we will be in at the same time as this one (where gates are 48 m apart they overlap): all of them
        // at once or none, so that two aeroplanes never each hold half of what the other needs (Dec 2026, ten gates)
        let ok = zoneFree(A, e.i, f), lv = e.leave; const set = [e];
        for (let k = j + 1; k < Z.length && Z[k].enter <= lv; k++) { const e2 = Z[k]; if (A.zoneOwner[e2.i] === f) continue; set.push(e2); lv = Math.max(lv, e2.leave); if (!zoneFree(A, e2.i, f)) ok = false; }
        if (ok && stop >= e.enter) { for (const x of set) A.zoneOwner[x.i] = f; }    // (not while we must wait before it anyway)
        else if (g.s < e.enter) { stop = Math.min(stop, Math.max(g.s, e.enter - 2)); break; }
      }
    }
    g.stopAt = stop;
    const lim = g.limit === undefined ? Infinity : g.limit;
    const room = Math.max(0, Math.min(stop, lim) - g.s);
    vt = Math.min(vt, Math.sqrt(2 * A_DEC * Math.max(0, stop - g.s)) + 0.25, lim === Infinity ? 1e9 : Math.sqrt(2 * A_BRAKE * Math.max(0, lim - g.s)));
    g.v += Math.max(-A_BRAKE * 1.6 * dt, Math.min(A_ACC * dt, vt - g.v));
    if (g.v < 0) g.v = 0;
    const ds = Math.min(g.v * dt, room);
    if (ds < g.v * dt - 1e-6) g.v = Math.min(g.v, vt);
    g.s += ds; f.v = g.v;
    g.still = ds < 0.002 ? (g.still || 0) + dt : 0;
    pose(f);
    if (g.s < P.L - 0.05) return null;
    if (g.kind === 'push') {
      // pushed back. If the next aeroplane is to pass in front of us into the gate, wait for it (not for ever).
      if (g.yFirst && g.y && (g.waited += dt) < 50) {
        const y = g.y;
        const coming = y.phase === 'fly' && y.plan && y.plan.hub === id && y.plan.g === g.gate && !(y.g && y.g.kind === 'in' && y.g.s >= y.g.r.pastS);
        if (coming) return null;
      }
      const r = g.r;
      const A = G[id], zs = zoneSpans(A, r.out, f.plane, false);
      zonesDrop(f, A, zs.filter((e) => e.enter < 1));
      f.g = { kind: 'out', hub: id, gate: g.gate, path: r.out, s: 0, v: 0, seq: g.seq, limit: 0, r, rwOK: false, pause: 1, wasYFirst: g.yFirst, zones: zs };
      pose(f);
      return null;
    }
    if (g.kind === 'out') {
      if (RW.owner(id) !== f) return null;               // lined up behind a landing aeroplane: wait for the runway
      if (lineup[id] === f) lineup[id] = null;
      zonesDrop(f, G[id]);
      f.g = null;
      return 'lined';
    }
    zonesDrop(f, G[id]);
    f.g = null;
    return 'gate';
  }

  // ---- every frame ----
  let acc = 0;
  function update(dt, viewer) {
    T.now += dt; acc += dt;
    if (acc < 0.05) return;
    acc = 0; T.tick++;
    scan();
    const quarter = T.tick % 5 === 0;
    if (quarter) {
      // plans: make them early, keep them true, and send the aeroplane at the gate off when its relief is a pushback away
      for (const f of airliners) {
        if (!f.ops || f.phase !== 'fly' || !G[f.toId]) continue;
        if (f.g && f.g.kind !== 'in') continue;
        const p = f.plan;
        if (p) {
          const x = p.partner;
          if (x) {
            const ok = x.phase === 'park' && x.atId === p.hub && x.gateIdx === p.g && x.swapFor === f && !locked(x) && x.waitT !== Infinity;
            if (!ok) { replan(f); continue; }
            if (!x.swapGo && (f.g || (f.marks && f.s >= f.marks.touch)) && etaHold(f) <= p.xr.pushT - 6) { x.swapGo = true; if (x.waitT > 0) x.waitT = 0; }   // (not before its relief is on the ground: a delay in the air must not leave the gate empty)
          } else {
            const there = occ[p.hub][p.g];
            if (there && !f.g) { replan(f); continue; }           // somebody was put on our empty gate
          }
        } else if (!f.g && f._depDone && f.marks && f.s >= f.marks.final - 2600) makePlan(f, false);
      }
      for (const id of hubIds) if (lineup[id] && !(lineup[id].g && lineup[id].g.hub === id)) lineup[id] = null;
    }
    for (const id of hubIds) {
      if (!bodies[id]) bodies[id] = [];
      const A = G[id], far = viewer ? Math.hypot(viewer.x - A.H.x, viewer.z - A.H.z) > 2500 : false;
      if (far && T.tick % 4) continue;                   // (an airport nobody is at is looked at five times a second)
      control(id, far);
    }
  }
  function replan(f) {
    stats.replans++;
    const old = f.plan; dropPlan(f);
    if (!f.g) { makePlan(f, true); return; }
    // already taxiing in: another gate only if our path so far leads to it
    const p = f.plane.position, was = f.destGateIdx;
    if (makePlan(f, true)) {
      const r = f.plan.route, s = r.path.sNear(p.x, p.z); r.path.at(s, _q);
      const dh = Math.abs(Math.atan2(Math.sin(r.path.heading(s) - f.plane.rotation.y), Math.cos(r.path.heading(s) - f.plane.rotation.y)));
      if (Math.hypot(_q.x - p.x, _q.z - p.z) < 1.5 && dh < 0.2 && s < r.holdS + 1) {
        zonesDrop(f, G[f.g.hub]);
        f.g = { ...f.g, gate: f.plan.g, path: r.path, s, r, gateOK: false, released: f.g.released || s >= r.clearS, zones: zoneSpans(G[f.g.hub], r.path, f.plane, false) };
        return;
      }
      dropPlan(f);
    }
    // keep heading for the old gate and wait short of it until it is free
    f.plan = { hub: old.hub, g: old.g, partner: null, route: old.route, xr: null }; f.destGateIdx = was;
  }

  scan();
  return {
    update, step, depart, startIn, arrivalOk, cleared, onPark, pickDest, postDest, lineupPoint, exitPoint, routeIn, routeOut,
    holds, stats, G, lineup, get now() { return T.now; },
    // for tests: every aeroplane on a ground leg, and what stops it
    debug: () => airliners.filter((f) => f.g).map((f) => ({ type: f.plane.userData.airlinerType, kind: f.g.kind, hub: f.g.hub, gate: f.g.gate, s: +f.g.s.toFixed(0), L: +f.g.path.L.toFixed(0), v: +f.g.v.toFixed(1), still: +(f.g.still || 0).toFixed(0), by: f.g.blockedBy ? f.g.blockedBy.plane.userData.airlinerType + ':' + (f.g.blockedBy.g ? f.g.blockedBy.g.kind + f.g.blockedBy.g.gate : f.g.blockedBy.phase + f.g.blockedBy.gateIdx) : '', gateOK: f.g.gateOK, rwOK: f.g.rwOK })),
  };
}
