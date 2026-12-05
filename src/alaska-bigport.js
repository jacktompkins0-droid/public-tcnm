// alaska-bigport.js — the working port of Whittier, drawn. Fetched lazily by alaska-boot.js (BUILDOUT.bigPort).
//
// alaska-portops.js RUNS the port (ships, berths, the crane, the shunter, the road freight, the board); this
// file only lays the rails it runs on and shows what it says. Nothing here decides anything.
//
//   layPortTracks(tracks, world)   before any rail is drawn: the yard, the quay track, the barge lead and the
//                                  run-round loop at Anchorage; the routes the port's trains run over
//   buildBigPort(env)              the scenery, the ships, the trains, the board; -> { update, setNight, state, … }
//
// Measures (as in alaska-portops.js): `al` metres EAST of the end of the Whittier branch along the track,
// `out` metres SOUTH of it (the water side of the quay). Everything static hangs on one group whose own
// x is `out` and whose z is `al`.
//
//   north                     tank farm        Begich Towers
//          T ===== rack ===================|
//          Y3 =============================|        pier (berth 3: tankers) ------------------
//          Y2 =============================|
//          Y1 =============================|
//   ====== trunk ========================= end of branch == bridge == [ barge, berth 2 ]
//          D (engine track) ============|
//               \                         quay: office + board, stacks
//                 `--- Q ================= crane ==|
//   south                               [ container ship, berth 1 ]
import * as THREE from 'three';
import { OpenTrack, TrackTable, RAIL_HALF } from './track.js';
import { Train } from './train.js';
import { showNow, registerFarCar } from './gfx/cull.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addLamp } from './gfx/nightlights.js';
import { buildShed, buildControlTower } from './gfx/shed.js';
import { ALASKA_SEA_Y } from './alaska.js';
import { BERTHS, PLAN, planLat, makeLayout, createPort } from './alaska-portops.js';
import { buildARRSwitcher, buildARRGP40, buildARRContainerFlat } from './alaska-stock.js';
import { buildBoxcar, buildTankCar, buildFlatCar } from './freightcars.js';

const _p = new THREE.Vector3(), _t = new THREE.Vector3();
const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r0, r1, h, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n);

const BRIDGE = [30, 66];          // the transfer bridge to the barge (al): over the beach to where the water is deep enough for her bow
const DECK_RAIL = 2.15;           // the rail head on a barge's deck, above the sea
const CRANE_OUT = 65.7;           // the quay track, between the crane's legs (alaska-ports.js CRANE_AT)
// the run-round loop south of Anchorage station, in metres along the main line from the station
const LOOP = { sw: -690, a0: -685, p0: -640, p1: -360, a1: -315, end: -255, l0: -630, l1: -370, gap: 5.5 };
const CRV = { X_I: 8.4, X_E: 11.1, SX_I: -20.5, SX_E: -25.7 };   // the crane's rows (see alaska-portops.js)
const BOX_COLORS = [0x1e4d8c, 0xb3261e, 0x2e7d32, 0xf2c12e, 0x6d4c41, 0xd9dde2, 0x27657a, 0xc86a1e];
const STEEL = 0x70767c, IRON = 0x2c2f33, CONC = 0x9b9d99, PILE = 0x4a3b2c, RUBBER = 0x1b1c1e, YELLOW = 0xe2b21c;

// ====================================================================== the rails
// tracks: layAlaskaTracks()'s result. world: { addTerrainTrack }. Adds the drawn tracks to tracks.lay.
// The road freight gives back each of the timetable's keys it holds as soon as the whole train is past that key's
// stretch (out: toward Anchorage; in: toward the yard), instead of holding them all until the far turnout.
// S: the port's state; R: its layout's routes; ranges: layPortTracks().keyRanges.
export function releasePassed(ops, unit, S, R, ranges) {
  if (!unit.held.size || !ranges) return;
  const c = S.consists.R, st = S.road.st, r = c && R[c.route];
  if (!r) return;
  const out = st === 'outbound', inb = st === 'inbound' || st.startsWith('held at');
  if (!out && !inb) return;
  const lo = c.s - c.len - r.w, hi = c.s - r.w;
  for (const k of [...unit.held]) {
    const q = ranges[k];
    if (q && (out ? q[1] < lo - 2 : q[0] > hi + 2)) ops.release(unit, [k]);
  }
}

export function layPortTracks(tracks, world) {
  const { lay, S } = tracks, br = lay.whittier, main = lay.main, wl = br.L;
  br.posAt(wl - 112, _p); br.tanAt(wl - 112, _t);                       // (the frame alaska-ports.js builds the quay in)
  const l = Math.hypot(_t.x, _t.z) || 1, dx = _t.x / l, dz = _t.z / l, nx = dz, nz = -dx;
  const x0 = _p.x + dx * 112, z0 = _p.z + dz * 112, TOP = _p.y - 0.3;
  const W = (al, out) => [x0 + dx * al + nx * out, z0 + dz * al + nz * out];
  // the branch as it really runs: [al, out, height, metres along it] every metre
  const prof = [];
  for (let s = Math.max(0, wl - 780); ; s += 1) {
    const q = Math.min(wl, s); br.posAt(q, _p);
    prof.push([(_p.x - x0) * dx + (_p.z - z0) * dz, (_p.x - x0) * nx + (_p.z - z0) * nz, _p.y, q]);
    if (q >= wl) break;
  }
  const brAt = (al) => {
    let lo = 0, hi = prof.length - 1;
    if (al >= prof[hi][0]) return { out: prof[hi][1], y: prof[hi][2], s: prof[hi][3] };
    if (al <= prof[0][0]) return { out: prof[0][1], y: prof[0][2], s: prof[0][3] };
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (prof[m][0] <= al) lo = m; else hi = m; }
    const a = prof[lo], b = prof[hi], k = (al - a[0]) / Math.max(1e-9, b[0] - a[0]);
    return { out: a[1] + (b[1] - a[1]) * k, y: a[2] + (b[2] - a[2]) * k, s: a[3] + (b[3] - a[3]) * k };
  };
  const seaY = ALASKA_SEA_Y, deckY = seaY + DECK_RAIL, endY = brAt(0).y, qY = TOP + 0.07;
  // a point of track `id` of the plan: beside the branch as far as its end; the quay track comes down to the
  // apron; the barge lead runs on level, down the bridge, and along the barge's deck
  const at = (id, al) => {
    const b = brAt(al);
    let y = b.y;
    if (id === 'Q') y += (qY - y) * sm((al + 262) / 30);
    if (id === 'B' && al > 0) y = al <= BRIDGE[0] ? endY : al >= BRIDGE[1] ? deckY : endY + (deckY - endY) * (al - BRIDGE[0]) / (BRIDGE[1] - BRIDGE[0]);
    return { al, out: b.out + planLat(id, al), y };
  };
  const pt = (id, al) => { const q = at(id, al), [x, z] = W(q.al, q.out); return [x, q.y, z]; };
  const mainPt = (s, lat = 0) => {
    main.posAt(s, _p);
    if (!lat) return [_p.x, _p.y, _p.z];
    main.tanAt(s, _t); const m = Math.hypot(_t.x, _t.z) || 1;
    return [_p.x + (_t.z / m) * lat, _p.y, _p.z - (_t.x / m) * lat];
  };
  const table = (pts, name, drawn) => {
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    const t = new OpenTrack([], Math.max(64, Math.ceil(L / 1.5)), false, { polyline: { x: pts.map((q) => q[0]), y: pts.map((q) => q[1]), z: pts.map((q) => q[2]) } });
    t.name = name;
    if (!drawn) { TrackTable.allOpen.pop(); t.__alaskaRoute = true; }           // a route is not a track: nothing to draw or grade
    return t;
  };
  const own = (id, a0 = PLAN.tracks[id].end, a1 = PLAN.W) => { const pts = []; for (let al = a0; al > a1; al -= 2) pts.push(pt(id, al)); pts.push(pt(id, a1)); return pts; };
  // from the end of the trunk: up the branch to Portage, north on the main line to Anchorage, round the loop
  // (or straight past it), and on to the stub the engines draw forward onto
  const side = (tracks.at.anchorage && tracks.at.anchorage.side) || 1, sA = S.anchorage, sW = brAt(PLAN.W).s;
  const loopLat = (a) => sm((a - LOOP.a0) / (LOOP.p0 - LOOP.a0)) * (1 - sm((a - LOOP.p1) / (LOOP.a1 - LOOP.p1))) * LOOP.gap * side;
  const tail = (loop) => {
    const pts = [];
    for (let s = sW - 2; s > 0.5; s -= 2) { br.posAt(s, _p); pts.push([_p.x, _p.y, _p.z]); }
    for (let s = S.portage; s < sA + LOOP.end; s += 2) pts.push(mainPt(s, loop ? loopLat(s - sA) : 0));
    pts.push(mainPt(sA + LOOP.end, 0));
    return pts;
  };
  const routes = {
    Y1: table([...own('Y1'), ...tail(true)], 'alaska-port-route-1'), Y2: table([...own('Y2'), ...tail(true)], 'alaska-port-route-2'),
    RR: table([...own('Y1'), ...tail(false)], 'alaska-port-route-run-round'),
    Y3: table(own('Y3'), 'alaska-port-route-3'), T: table(own('T'), 'alaska-port-route-rack'), D: table(own('D'), 'alaska-port-route-engine'),
    Q: table(own('Q'), 'alaska-port-route-quay'), B: table(own('B'), 'alaska-port-route-barge'),
  };
  const measure = (id, al) => { const q = pt(id, al); return routes[id].closestS(q[0], q[2]); };
  const w = measure('Y1', PLAN.W), far = (q) => routes.Y1.closestS(q[0], q[2]) - w;
  const bp = (al) => { const b = brAt(al), [x, z] = W(al, b.out); return [x, b.y, z]; };
  br.posAt(150, _p);
  const long = {
    sig: far(bp(-542)), jn: far([_p.x, _p.y, _p.z]), zs: far(mainPt(sA + LOOP.sw)),
    l0: far(mainPt(sA + LOOP.l0, LOOP.gap * side)), l1: far(mainPt(sA + LOOP.l1, LOOP.gap * side)),
    L: routes.Y1.L - w - 0.3, Lrr: routes.RR.L - w - 0.3,
  };
  // where the road freight gives the timetable's keys back (alaska-portops.js makeLayout): clear of the Whittier
  // loop's turnout coming in, clear of the Ship Creek loop's turnout going out
  if (tracks.loops && tracks.loops.whittier) { br.posAt(Math.min(wl, tracks.loops.whittier.sT + 50), _p); long.fr = far([_p.x, _p.y, _p.z]); }
  if (tracks.loops && tracks.loops.anchorageSouth) long.an = far(mainPt(tracks.loops.anchorageSouth.sT + 45));
  // the tracks to draw: each from its dead end to just past its switch
  const T = PLAN.tracks;
  const loopPts = []; for (let a = LOOP.a0 - 2; a <= LOOP.a1 + 2; a += 2) loopPts.push(mainPt(sA + a, loopLat(a)));
  const drawn = {
    whittierYard1: table(own('Y1', T.Y1.end, T.Y1.sw - 4), 'alaska-whittier-yard-1', true),
    whittierYard2: table(own('Y2', T.Y2.end, T.Y2.sw - 4), 'alaska-whittier-yard-2', true),
    whittierYard3: table(own('Y3', T.Y3.end, T.Y3.sw - 4), 'alaska-whittier-yard-3', true),
    whittierRack: table(own('T', T.T.end, T.T.sw - 4), 'alaska-whittier-rack', true),
    whittierEngine: table(own('D', T.D.end, T.D.sw - 4), 'alaska-whittier-engine', true),
    whittierQuay: table(own('Q', -232, T.Q.sw - 4), 'alaska-whittier-quay-lead', true),
    whittierBarge: table(own('B', BRIDGE[0], -2), 'alaska-whittier-barge-lead', true),
  };
  for (const t of Object.values(drawn)) world.addTerrainTrack(t);
  drawn.anchorageLoop = table(loopPts, 'alaska-anchorage-loop', true);          // (on the main line's own shelf, as its other sidings are)
  // the old dock siding is the engine track now, and ship cars no longer pop onto it
  if (lay.whittierDock) { const i = TrackTable.allOpen.indexOf(lay.whittierDock); if (i >= 0) TrackTable.allOpen.splice(i, 1); delete lay.whittierDock; }
  if (tracks.sidings) delete tracks.sidings.whittier;
  Object.assign(lay, drawn);
  // where each of the timetable's keys the road freight holds lies along its way, in metres from the end of the
  // port's trunk (the measure its controller uses): [from, to]. The road freight gives each one back as soon as the
  // whole train is past it, instead of holding them all to the far turnout.
  const keyRanges = {};
  for (const k of tracks.portKeys || []) {
    let lo = Infinity, hi = -Infinity;
    for (const [t, s0, s1] of (tracks.keySpans && tracks.keySpans[k]) || []) {
      if (t === br) { const a = Math.max(0, s0), b = Math.min(sW, s1); if (b > a) { lo = Math.min(lo, sW - b); hi = Math.max(hi, sW - a); } }
      if (t === main) { const a = Math.max(S.portage, s0), b = Math.min(sA + LOOP.end, s1); if (b > a) { lo = Math.min(lo, sW + a - S.portage); hi = Math.max(hi, sW + b - S.portage); } }
    }
    if (hi > lo) keyRanges[k] = [lo, hi];
  }
  return { keyRanges, W, x0, z0, dx, dz, nx, nz, yaw: Math.atan2(dx, dz), TOP, seaY, deckY, endY, qY, brAt, at, pt, mainPt, routes, drawn, measure, long, side, sA, loopLat };
}

// ====================================================================== ships
// A hull's outline seen from above (x across, the bow at +z), and a slab of it between two heights.
function planShape(hb, zS, zB, bow, k, sternK = 0.78) {
  const w = hb * k, sh = new THREE.Shape();
  sh.moveTo(-w * sternK, zS); sh.lineTo(w * sternK, zS);
  sh.quadraticCurveTo(w, zS + hb * 0.14, w, zS + hb * 0.9);
  sh.lineTo(w, zB - bow);
  sh.quadraticCurveTo(w, zB - bow * 0.3, 0, zB);
  sh.quadraticCurveTo(-w, zB - bow * 0.3, -w, zB - bow);
  sh.lineTo(-w, zS + hb * 0.9);
  sh.quadraticCurveTo(-w, zS + hb * 0.14, -w * sternK, zS);
  return sh;
}
const slab = (shape, y0, y1) => { const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 10 }); g.rotateX(Math.PI / 2); g.translate(0, y1, 0); return g; };
// a rope or pipe from a to b
function rod(parts, a, b, r, color, n = 5) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(), g = CYL(r, r, len, n);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  parts.push({ geo: g, color });
}
const WIN = 0x22303c;

// The container ship: 122 m, the house aft. Six bays amidships are worked by the crane: the two rows nearest
// the quay (her +x side when she lies bow west) are left to the boxes the port's controller owns.
function containerShip(seed, hull, cols) {
  const rng = mulberry32(seed), parts = [], lit = [];
  const hb = 15, zS = -61, zB = 61, plan = (k) => planShape(hb, zS, zB, 34, k);
  parts.push({ geo: slab(plan(0.97), -2.8, 0.7), color: 0x8a2f23 });
  parts.push({ geo: slab(plan(1), 0.7, 6.2), color: hull });
  parts.push({ geo: slab(plan(0.985), 6.2, 6.35), color: 0x6b7178 });
  { const g = slab(plan(1), 6.2, 8.4), pa = g.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getZ(i) < zB - 24) pa.setZ(i, zB - 24); g.computeVertexNormals(); parts.push({ geo: g, color: hull }); }
  parts.push({ geo: CYL(0.16, 0.2, 9, 10), color: 0xd8d8d8, y: 12.9, z: zB - 14 });
  for (const s of [-1, 1]) { parts.push({ geo: CYL(0.5, 0.5, 0.9, 10), color: IRON, x: s * 4, y: 8.85, z: zB - 9 }); parts.push({ geo: B(0.9, 0.5, 1.6), color: IRON, x: s * 4, y: 8.65, z: zB - 12 }); }   // windlasses
  const dz = zS + 20;
  parts.push({ geo: B(24, 3.2, 15), color: 0xeceeee, y: 7.95, z: dz });
  parts.push({ geo: B(22, 3.2, 13), color: 0xeceeee, y: 11.15, z: dz - 0.5 });
  parts.push({ geo: B(20, 3.2, 11), color: 0xeceeee, y: 14.35, z: dz - 1 });
  parts.push({ geo: B(29, 2.9, 7.5), color: 0xeceeee, y: 17.4, z: dz + 1.2 });
  lit.push({ geo: B(29.1, 1.1, 7.6), color: WIN, y: 17.75, z: dz + 1.2 });
  parts.push({ geo: B(29.3, 0.25, 7.9), color: 0xd9dcdf, y: 18.95, z: dz + 1.2 });
  for (let d = 0; d < 3; d++) for (let i = -4; i <= 4; i++) for (const sx of [-1, 1]) lit.push({ geo: B(0.06, 0.9, 0.9), color: WIN, x: sx * (12.03 - d), y: 8.3 + d * 3.2, z: dz - 0.5 * d + i * 1.4 });
  parts.push({ geo: CYL(2.1, 2.5, 6.4, 18), color: 0xf2c12e, y: 22.2, z: dz - 3.4 });
  parts.push({ geo: CYL(2.14, 2.2, 1.4, 18), color: 0x1f3a66, y: 24.9, z: dz - 3.4 });
  parts.push({ geo: CYL(0.12, 0.16, 7, 8), color: 0xd8d8d8, y: 22.6, z: dz + 2.5 });
  parts.push({ geo: B(3.4, 0.2, 0.5), color: 0xd8d8d8, y: 25.2, z: dz + 2.5 });
  for (const s of [-1, 1]) { parts.push({ geo: B(1.1, 1.0, 5.6), color: 0xd9641e, x: s * 10.4, y: 10.4, z: dz - 4, rz: s * 0.25 }); }       // lifeboats
  // the rail along the deck edge
  for (const s of [-1, 1]) { parts.push({ geo: B(0.06, 0.06, 78), color: 0xd8d8d8, x: s * 14.6, y: 7.4, z: -2 }); for (let z = -40; z <= 36; z += 4) parts.push({ geo: B(0.05, 1.05, 0.05), color: 0xd8d8d8, x: s * 14.6, y: 6.87, z }); }
  const stack = (x, z, tiers) => { for (let t = 0; t < tiers; t++) parts.push({ geo: B(2.44, 2.6, 6.06), color: BOX_COLORS[Math.floor(rng() * BOX_COLORS.length)], x, y: 6.35 + 0.25 + 1.3 + t * 2.62, z }); };
  for (const bz of [-27, 27, 33.6]) { parts.push({ geo: B(22, 0.25, 6.3), color: 0x4f565d, y: 6.47, z: bz }); for (let r = -4; r < 4; r++) stack((r + 0.5) * 2.6, bz, 2 + Math.floor(rng() * 2.6)); }
  // the worked bays: hatch covers, and her own cargo on the far side
  for (const al of cols) {
    const z = -(al - BERTHS[0].at[0]);
    parts.push({ geo: B(22, 0.25, 6.2), color: 0x4f565d, y: 6.47, z });
    for (const x of [-9.1, -6.5, -3.9]) stack(x, z, 1 + Math.floor(rng() * 2));
  }
  // made fast: bow line, two springs, stern line, to the bollards on the wharf (she lies bow west)
  const lines = [], yB = 2.6, xB = 17;
  rod(lines, [9, 8.5, 53], [xB, yB, 87], 0.06, 0xcbb98a); rod(lines, [14.2, 6.5, 30], [xB, yB, 11], 0.06, 0xcbb98a);
  rod(lines, [14.2, 6.5, -30], [xB, yB, -8], 0.06, 0xcbb98a); rod(lines, [11, 6.5, -60], [xB, yB, -65], 0.06, 0xcbb98a);
  return { parts, lit, lines, plates: [[12.04, 9.7, dz - 2, Math.PI / 2, 9], [-12.04, 9.7, dz - 2, -Math.PI / 2, 9]] };
}

// The tanker: 105 m, a red deck with the pipe trunk and catwalk down the middle, the manifold amidships.
function tankerShip(seed, hull) {
  const parts = [], lit = [];
  const hb = 8.5, zS = -52.5, zB = 52.5, plan = (k) => planShape(hb, zS, zB, 24, k);
  parts.push({ geo: slab(plan(0.97), -2.6, 0.6), color: 0x8a2f23 });
  parts.push({ geo: slab(plan(1), 0.6, 4.9), color: hull });
  parts.push({ geo: slab(plan(0.985), 4.9, 5.05), color: 0x7a3a2c });
  { const g = slab(plan(1), 4.9, 6.6), pa = g.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getZ(i) < zB - 14) pa.setZ(i, zB - 14); g.computeVertexNormals(); parts.push({ geo: g, color: hull }); }
  parts.push({ geo: CYL(0.14, 0.18, 8, 10), color: 0xd8d8d8, y: 10.6, z: zB - 9 });
  const dz = zS + 14;
  parts.push({ geo: B(13, 2.8, 12), color: 0xeceeee, y: 6.45, z: dz });
  parts.push({ geo: B(12, 2.8, 10), color: 0xeceeee, y: 9.25, z: dz - 0.5 });
  parts.push({ geo: B(11, 2.8, 9), color: 0xeceeee, y: 12.05, z: dz - 0.8 });
  parts.push({ geo: B(16.6, 2.6, 5.6), color: 0xeceeee, y: 14.75, z: dz + 1 });
  lit.push({ geo: B(16.7, 1.0, 5.7), color: WIN, y: 15.1, z: dz + 1 });
  parts.push({ geo: B(16.9, 0.22, 6), color: 0xd9dcdf, y: 16.16, z: dz + 1 });
  for (let d = 0; d < 3; d++) for (let i = -3; i <= 3; i++) for (const sx of [-1, 1]) lit.push({ geo: B(0.06, 0.8, 0.8), color: WIN, x: sx * (6.53 - d * 0.5), y: 6.7 + d * 2.8, z: dz - 0.4 * d + i * 1.3 });
  parts.push({ geo: CYL(1.4, 1.7, 5, 16), color: 0x1f3a66, y: 18.7, z: dz - 3 });
  parts.push({ geo: CYL(1.43, 1.5, 1.1, 16), color: 0xf2c12e, y: 19.6, z: dz - 3 });
  parts.push({ geo: CYL(0.1, 0.14, 6, 8), color: 0xd8d8d8, y: 19.2, z: dz + 2 });
  // the pipe trunk, the catwalk over it, hatches, the manifold with its valves, a hose crane
  parts.push({ geo: B(1.7, 0.5, 66), color: 0x8f959b, y: 5.3, z: 5 });
  for (const x of [-0.5, 0, 0.5]) parts.push({ geo: CYL(0.16, 0.16, 66, 8).rotateX(Math.PI / 2), color: [0xb3261e, 0xd8d8d8, 0x2e7d32][x * 2 + 1], x, y: 5.75, z: 5 });
  parts.push({ geo: B(1.2, 0.07, 68), color: 0x9aa0a8, x: 2.1, y: 6.7, z: 4 });
  for (let z = -28; z <= 36; z += 4) { parts.push({ geo: B(0.08, 1.7, 0.08), color: 0x9aa0a8, x: 2.1, y: 5.85, z }); for (const s of [-1, 1]) parts.push({ geo: B(0.04, 1.0, 0.04), color: 0xd8d8d8, x: 2.1 + s * 0.58, y: 7.2, z }); }
  for (const s of [-1, 1]) parts.push({ geo: B(0.04, 0.04, 68), color: 0xd8d8d8, x: 2.1 + s * 0.58, y: 7.7, z: 4 });
  for (let z = -24; z <= 34; z += 8.3) for (const s of [-1, 1]) { parts.push({ geo: CYL(0.75, 0.75, 0.5, 14), color: 0x8f959b, x: s * 4.2, y: 5.3, z }); parts.push({ geo: CYL(0.12, 0.12, 1.3, 8), color: 0xd8d8d8, x: s * 5.6, y: 5.7, z: z + 2 }); }
  for (const z of [-1.3, 0, 1.3]) { parts.push({ geo: CYL(0.2, 0.2, 15.2, 10).rotateZ(Math.PI / 2), color: 0xd8d8d8, y: 5.95, z }); for (const s of [-1, 1]) { parts.push({ geo: CYL(0.3, 0.3, 0.12, 12).rotateZ(Math.PI / 2), color: 0xb3261e, x: s * 7.65, y: 5.95, z }); parts.push({ geo: CYL(0.22, 0.22, 0.5, 10), color: 0xf2c12e, x: s * 6.4, y: 6.3, z }); } }
  parts.push({ geo: B(16, 0.12, 4.6), color: 0x4f565d, y: 5.12, z: 0 });
  parts.push({ geo: CYL(0.3, 0.36, 6.5, 10), color: 0xf2c12e, x: -1.6, y: 8.3, z: 6 });
  parts.push({ geo: B(0.3, 0.3, 7), color: 0xf2c12e, x: -1.6, y: 11.2, z: 3, rx: -0.35 });
  for (const s of [-1, 1]) { parts.push({ geo: B(0.05, 0.05, 74), color: 0xd8d8d8, x: s * 8.2, y: 6.05, z: 0 }); for (let z = -36; z <= 36; z += 4) parts.push({ geo: B(0.04, 1.0, 0.04), color: 0xd8d8d8, x: s * 8.2, y: 5.55, z }); }
  // made fast to the pier on her -x side (she lies bow west, the pier to the south)
  const lines = [], xB = -10.6, yB = 3.2;
  rod(lines, [-5, 6.7, 46], [xB, yB, 75], 0.05, 0xcbb98a); rod(lines, [-8.2, 5.2, 24], [xB, yB, 0], 0.05, 0xcbb98a);
  rod(lines, [-8.2, 5.2, -22], [xB, yB, -25], 0.05, 0xcbb98a); rod(lines, [-6.5, 5.2, -51], [xB, yB, -50], 0.05, 0xcbb98a);
  return { parts, lit, lines, plates: [[6.54, 7.3, dz + 0.5, Math.PI / 2, 7], [-6.54, 7.3, dz + 0.5, -Math.PI / 2, 7]] };
}

// The rail barge and the tug that pushes it: one unit, 90 m. Three tracks on deck; the port uses the middle one.
function railBarge(seed, hull, tug) {
  const parts = [], lit = [];
  parts.push({ geo: B(15, 1.15, 66), color: 0x8a2f23, y: -0.37, z: 8 });
  parts.push({ geo: B(15, 1.85, 66), color: hull, y: 1.13, z: 8 });
  parts.push({ geo: B(15, 1.5, 4), color: hull, y: 1.3, z: 43 });                             // the raked bow
  parts.push({ geo: B(15, 0.2, 4.5), color: 0x8a2f23, y: 0.0, z: 43, rx: -0.42 });
  parts.push({ geo: B(14.8, 0.06, 70), color: 0x3e4247, y: 2.03, z: 10 });
  for (const c of [-4.4, 0, 4.4]) {
    for (const s of [-1, 1]) parts.push({ geo: B(0.07, 0.1, 64.5), color: 0x8c9096, x: c + s * RAIL_HALF, y: DECK_RAIL - 0.05, z: 12.25 });
    parts.push({ geo: B(1.5, 0.02, 64.5), color: 0x2f3236, x: c, y: 2.07, z: 12.25 });
    parts.push({ geo: B(1.6, 0.7, 0.4), color: YELLOW, x: c, y: 2.45, z: -20.4 });            // the stop at the stern end
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.25, 0.9, 58), color: hull, x: s * 7.37, y: 2.5, z: 6 });
    parts.push({ geo: B(0.3, 0.08, 58), color: YELLOW, x: s * 7.37, y: 2.99, z: 6 });
    for (let z = -20; z <= 40; z += 15) { parts.push({ geo: CYL(0.2, 0.26, 0.6, 10), color: IRON, x: s * 6.7, y: 2.36, z }); parts.push({ geo: CYL(0.36, 0.36, 0.1, 10), color: IRON, x: s * 6.7, y: 2.7, z }); }
  }
  parts.push({ geo: B(6, 2.4, 2.6), color: 0xd9d6cc, y: 3.25, z: -23.2 });                    // the deck house at the stern
  lit.push({ geo: B(6.05, 0.8, 1.4), color: WIN, y: 3.6, z: -23.2 });
  parts.push({ geo: CYL(0.08, 0.1, 5, 8), color: 0xd8d8d8, x: 2.4, y: 6.9, z: -23.2 });
  // the tug, in the notch at the stern
  const zS = -45, zB = -25.3, plan = (k) => planShape(4.2, zS, zB, 7, k, 0.7);
  parts.push({ geo: slab(plan(0.96), -1.7, 0.3), color: 0x8a2f23 });
  parts.push({ geo: slab(plan(1), 0.3, 2.4), color: tug });
  parts.push({ geo: slab(plan(0.97), 2.4, 2.5), color: 0x4f565d });
  parts.push({ geo: B(5.2, 2.5, 7), color: 0xeceeee, y: 3.75, z: -37 });
  parts.push({ geo: B(4.0, 2.3, 3.8), color: 0xeceeee, y: 6.15, z: -35.6 });
  lit.push({ geo: B(4.06, 0.95, 3.86), color: WIN, y: 6.5, z: -35.6 });
  parts.push({ geo: B(4.4, 0.18, 4.2), color: 0xd9dcdf, y: 7.4, z: -35.6 });
  for (const s of [-1, 1]) { parts.push({ geo: CYL(0.42, 0.48, 2.8, 12), color: IRON, x: s * 1.3, y: 6.4, z: -39.6 }); parts.push({ geo: B(0.7, 2.4, 0.9), color: RUBBER, x: s * 1.7, y: 2.0, z: -25.5 }); }
  parts.push({ geo: CYL(0.07, 0.1, 4.4, 8), color: 0xd8d8d8, y: 9.7, z: -36.6 });
  parts.push({ geo: B(2.6, 0.12, 0.3), color: 0xd8d8d8, y: 10.6, z: -36.6 });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(0.42, 0.16, 6, 12); g.rotateY(Math.PI / 2); parts.push({ geo: g, color: RUBBER, x: s * 4.25, y: 1.7, z: -42 + i * 3.4 }); }
  // made fast to the two dolphins at the bridge
  const lines = [];
  for (const s of [-1, 1]) rod(lines, [s * 7, 2.6, 40], [s * 9.4, 3.6, 40.6], 0.05, 0xcbb98a);
  return { parts, lit, lines, plates: [[2.62, 4.3, -37, Math.PI / 2, 5.2], [-2.62, 4.3, -37, -Math.PI / 2, 5.2]] };
}

// a twenty-foot box, white: each one is tinted its own colour. The doors are at +z.
function containerGeo() {
  const parts = [{ geo: B(2.44, 2.6, 6.06), color: 0xffffff }];
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) parts.push({ geo: B(0.05, 2.3, 0.2), color: 0xd4d4d4, x: s * 1.225, z: -2.7 + i * 0.54 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: B(0.16, 2.62, 0.16), color: 0x9c9c9c, x: sx * 1.15, z: sz * 2.96 });
  parts.push({ geo: B(2.2, 2.3, 0.05), color: 0x8c8c8c, z: 3.035 });
  for (const x of [-0.55, 0.55]) parts.push({ geo: B(0.05, 2.2, 0.06), color: 0x5a5a5a, x, z: 3.06 });
  parts.push({ geo: B(2.3, 0.04, 5.9), color: 0xc4c4c4, y: 1.3 });
  return mergeParts(parts);
}

// ====================================================================== the port
// env: alaska-boot.js's benv + { ports, ops, host, lay (layPortTracks' result), blockers (world.BLOCKERS) }.
export function buildBigPort(env) {
  const L = env.lay, { W, TOP, seaY, routes } = L, host = env.host || {}, ops = env.ops;
  const G = new THREE.Group();
  G.name = 'alaska-big-port';
  G.position.set(L.x0, 0, L.z0); G.rotation.y = L.yaw;                  // x = out (south), z = al (east)
  env.parent.add(G);
  const near = new THREE.Group(); near.name = 'alaska-big-port-near'; G.add(near);
  const rng = mulberry32(907);

  // ---------------------------------------------------------------- the rolling stock
  const flip = (car) => { const g = new THREE.Group(); car.group.rotation.y = Math.PI; g.add(car.group); return { ...car, group: g }; };
  const fr = (c) => { c.kind = 'freight'; return c; }, eng = (c) => { c.kind = 'loco'; c.isLoco = true; return c; };
  const CN_RED = 0x8b2e22, CN_GREEN = 0x2f4f3a, BROWN = 0x7a3b2e;
  const VEH = {
    S: [eng(buildARRSwitcher('1552'))],
    E: [eng(buildARRGP40('3009')), eng(flip(buildARRGP40('3015')))],
    F: [buildARRContainerFlat(), buildARRContainerFlat(), buildARRContainerFlat()],
    K: [fr(buildTankCar(0x1b1d21)), fr(buildTankCar(0x1b1d21))],
    X: [fr(buildBoxcar(CN_RED)), fr(buildFlatCar({ load: 'crates', loadColor: 0xa58a62 })), fr(buildBoxcar(CN_GREEN))],
    Y: [fr(buildBoxcar(CN_GREEN)), fr(buildTankCar(0xe8eaed)), fr(buildBoxcar(BROWN))],
    Z: [fr(buildFlatCar({ load: 'dome', loadColor: 0x9aa0a8 })), fr(buildBoxcar(CN_RED)), fr(buildBoxcar(BROWN))],
  };
  const veh = {};
  for (const [k, cars] of Object.entries(VEH)) {
    veh[k] = cars.reduce((a, c) => a + c.length, 0) + (cars.length - 1);
    for (const c of cars) {
      c.group.rotation.order = 'YXZ';
      c.group.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } });
      if (env.scene) env.scene.add(c.group);
      showNow(c.group); registerFarCar(c.group);
      c.group.visible = false;
    }
  }

  // ---------------------------------------------------------------- the controller
  const layout = makeLayout(L.measure, L.long, veh);
  // The road freight shares the branch and the main line with the timetable's trains (alaskaops.js): it holds every
  // key between the port and the Ship Creek loop (alaska-integration.js WHITTIER_TURN_KEYS) from the moment it
  // leaves one end until its rear is clear of them, asking for all of them at once, as the timetable's trains do.
  // And it runs on the railway's own clock (ops.attach), so it is where it should be whenever the trains are.
  const KEYS = (env.tracks && env.tracks.portKeys) || [], unit = { name: 'ARR Whittier Turn', where: 'whittier', held: new Set() };
  const shared = !!(ops && ops.grant && ops.attach && KEYS.length);
  const line = {
    // (while it waits, the line is reserved for it: trains not already on it are not let on)
    free: () => { if (!shared) return true; const f = ops.isFree(unit, KEYS); ops.reserve(unit, f ? null : KEYS); return f; },
    take: () => { if (shared && !ops.grant(unit, KEYS)) console.warn('[Alaska port] the road freight took the line without its keys'); },
    release: () => { if (shared) ops.release(unit, KEYS); },
  };
  const port = createPort(layout, { seed: 907, line, crane: { ...CRV, DECK: 6.35 + 0.25 + seaY - TOP, CAR: 1.3 + (L.qY - TOP) } });
  const PS = port.S;
  const stepPort = (d) => { port.step(d); if (shared) releasePassed(ops, unit, PS, layout.R, L.keyRanges); };

  // ---------------------------------------------------------------- the scenery (one mesh, one lit mesh)
  const parts = [], lit = [];
  const P = (geo, color, al, out, y, r) => parts.push({ geo, color, x: out, y, z: al, ...(r || {}) });
  const LIT = (geo, al, out, y, r) => lit.push({ geo, color: 0xfff3c4, x: out, y, z: al, ...(r || {}) });
  const Bx = (alLen, h, outLen) => new THREE.BoxGeometry(outLen, h, alLen);
  const ground = (al, out, hOut = 0.5, hAl = 0.5) => { const [x, z] = W(al, out); return env.groundTop ? env.groundTop(x, z, L.yaw, hOut, hAl) : TOP; };
  const blocker = (al, out, hOut, hAl, top) => { env.addBlocker(...W(al, out), L.yaw, hOut, hAl, top); return env.blockers ? env.blockers[env.blockers.length - 1] : null; };
  const lamp = (al, out, y, floor, radius = 28, power = 1.4) => { const [x, z] = W(al, out); addLamp(x, y, z, { floor, radius, power, color: 0xffe2b0 }); };
  const sites = [];
  for (const [al, out, r] of [[-250, -5, 190], [-90, -45, 140], [75, -40, 120]]) { const [x, z] = W(al, out); sites.push({ x, z, r }); }

  // the quay track: rails let into the apron, from the quay's west end to the stop
  {
    const y = L.qY, a0 = -215, a1 = PLAN.tracks.Q.end;
    P(Bx(a1 - a0, 0.012, 1.5), 0x55585c, (a0 + a1) / 2, CRANE_OUT, TOP + 0.006);
    for (const s of [-1, 1]) P(Bx(a1 - a0, 0.08, 0.07), 0x8c9096, (a0 + a1) / 2, CRANE_OUT + s * RAIL_HALF, y - 0.04);
    for (let al = -232; al < a0; al += 1.7) {
      const p = L.at('Q', al), q = L.at('Q', Math.min(a0, al + 1.7)), ry = Math.atan2(q.out - p.out, q.al - p.al), len = Math.hypot(q.out - p.out, q.al - p.al) + 0.04;
      P(Bx(len, 0.012, 1.5), 0x55585c, (p.al + q.al) / 2, (p.out + q.out) / 2, TOP + 0.006, { ry });
      for (const s of [-1, 1]) P(Bx(len, 0.08, 0.07), 0x8c9096, (p.al + q.al) / 2 - s * RAIL_HALF * Math.sin(ry), (p.out + q.out) / 2 + s * RAIL_HALF * Math.cos(ry), y - 0.04, { ry });
    }
    // the crane's own rails, and the ground kept for the boxes it stacks
    for (const s of [-1, 1]) { P(Bx(70, 0.06, 0.14), 0x6a6e73, -118, CRANE_OUT + s * 5, TOP + 0.03); for (const e of [-153.2, -82.8]) P(Bx(0.4, 0.5, 0.5), YELLOW, e, CRANE_OUT + s * 5, TOP + 0.25); }
    const o0 = CRANE_OUT - CRV.X_E - 1.9, o1 = CRANE_OUT - CRV.X_I + 1.9, b0 = PLAN.COLS[0] - 4.2, b1 = PLAN.COLS[5] + 4.2;
    for (const o of [o0, o1]) P(Bx(b1 - b0, 0.012, 0.18), YELLOW, (b0 + b1) / 2, o, TOP + 0.008);
    for (const a of [b0, b1]) P(Bx(0.18, 0.012, o1 - o0), YELLOW, a, (o0 + o1) / 2, TOP + 0.008);
  }
  // a steel stop at every dead end
  const bumper = (al, out, y) => {
    for (const s of [-1, 1]) { P(Bx(0.18, 1.15, 0.18), IRON, al, out + s * 0.62, y + 0.5); P(Bx(1.5, 0.14, 0.14), IRON, al - 0.7, out + s * 0.62, y + 0.42, { rx: -0.62 }); }
    P(Bx(0.26, 0.34, 1.9), 0xb3261e, al - 0.05, out, y + 0.92);
    P(Bx(0.28, 0.22, 0.5), 0xf1f3f5, al - 0.06, out, y + 0.92);
  };
  for (const id of ['Y1', 'Y2', 'Y3', 'T', 'D', 'Q']) { const q = L.at(id, PLAN.tracks[id].end + 0.9); bumper(q.al, q.out, q.y); }
  // a switch stand at every switch (north of the ladder, south of the two leads)
  const stand = (al, out, y) => {
    P(Bx(0.3, 0.12, 0.55), IRON, al, out, y - 0.12); P(CYL(0.04, 0.04, 1.3, 8), IRON, al, out, y + 0.5);
    P(CYL(0.21, 0.21, 0.03, 14).rotateX(Math.PI / 2), 0xd63a2f, al, out, y + 1.02); P(CYL(0.1, 0.1, 0.04, 12).rotateX(Math.PI / 2), 0xf1f3f5, al, out, y + 1.02);
    P(Bx(0.12, 0.18, 0.12), YELLOW, al, out, y + 1.28);
  };
  for (const [id, k] of [['Y1', -1], ['Y2', -1], ['Y3', -1], ['T', -1], ['D', 1], ['Q', 1]]) { const t = PLAN.tracks[id], q = L.at(t.parent, t.sw); stand(q.al, q.out + k * 2.4, q.y); }
  // lamp masts along the north side of the yard
  const mast = (al, out, h = 16) => {
    const y = ground(al, out);
    P(Bx(0.9, 0.5, 0.9), CONC, al, out, y + 0.1); P(CYL(0.13, 0.22, h, 10), STEEL, al, out, y + h / 2); P(Bx(0.3, 0.3, 2.4), STEEL, al, out, y + h - 0.2);
    for (const s of [-1, 1]) LIT(Bx(0.7, 0.12, 0.5), al, out + s * 0.8, y + h - 0.42);
    lamp(al, out, y + h - 0.5, y, 32, 1.5);
    blocker(al, out, 0.35, 0.35, y + h);
  };
  for (const [al, out] of [[-318, -11.5], [-222, -21.5], [-136, -27.6], [-66, -27.6]]) mast(al, out);

  // the port office on the quay, the harbour master's tower beside it, and the yard office at the throat
  const offices = [];
  {
    const o = buildShed({ w: 14, d: 12, eave: 7.5, roof: 'flat', wall: 0xd9d6cc, trim: 0x12305f, roofColor: 0x6b7178, seed: 33, windows: { sill: 6.45, h: 0.75 },
      doors: [{ side: 'right', at: 1, w: 1.6, h: 2.4, kind: 'glass' }, { side: 'back', at: -3, w: 3.2, h: 3.4, kind: 'roller' }] });
    o.group.position.set(30, TOP - 0.35, -142); o.group.name = 'alaska-port-office';
    near.add(o.group); offices.push(o.group);
    blocker(-142, 30, 7.3, 6.3, TOP + 9);
    const tw = buildControlTower({ h: 12, color: 0xd9d6cc, trim: 0x12305f });
    tw.group.position.set(44.5, TOP, -145); tw.group.name = 'alaska-harbour-tower';
    near.add(tw.group); offices.push(tw.group);
    blocker(-143.6, 44.5, 2.8, 3.6, TOP + 17);
    lamp(-134, 30, TOP + 7.2, TOP, 22, 1.2);
    const y = ground(-262, -33, 4, 6.3) - 0.35;
    const yo = buildShed({ w: 12, d: 7.5, eave: 5.4, roof: 'gable', rise: 1.6, wall: 0xe4dcc4, trim: 0x12305f, roofColor: 0x5b6672, seed: 91, windows: { sill: 3.3, h: 1.1 },
      doors: [{ side: 'front', at: 3.5, w: 1.3, h: 2.3, kind: 'glass' }] });
    yo.group.position.set(-33, y, -262); yo.group.rotation.y = Math.PI / 2; yo.group.name = 'alaska-yard-office';
    near.add(yo.group); offices.push(yo.group);
    blocker(-262, -33, 3.95, 6.2, y + 8);
    lamp(-262, -28, y + 5, y + 0.35, 18, 1.1);
  }

  // the tank farm: six tanks in a bund, a level gauge on the first
  const FARM = { a0: -110, a1: -48, o0: -66, o1: -38 };
  const farmY = ground((FARM.a0 + FARM.a1) / 2, (FARM.o0 + FARM.o1) / 2, 14, 31) + 0.12;
  {
    const am = (FARM.a0 + FARM.a1) / 2, om = (FARM.o0 + FARM.o1) / 2, la = FARM.a1 - FARM.a0, lo = FARM.o1 - FARM.o0;
    P(Bx(la, 3, lo), 0x8b8d89, am, om, farmY - 1.5);
    for (const o of [FARM.o0, FARM.o1]) P(Bx(la + 0.3, 1.1, 0.3), CONC, am, o, farmY + 0.55);
    for (const a of [FARM.a0, FARM.a1]) P(Bx(0.3, 1.1, lo), CONC, a, om, farmY + 0.55);
    env.addWalkable(...W(am, om), L.yaw, lo / 2, la / 2, farmY);
    for (const al of [-99, -79, -59]) for (const out of [-58.8, -45.2]) {
      const R = 5.6, H = 9.5;
      P(CYL(R, R, H, 28), 0xe9ecef, al, out, farmY + H / 2);
      P(CYL(0.6, R + 0.05, 1.0, 28), 0xd3d7db, al, out, farmY + H + 0.5);
      P(new THREE.CylinderGeometry(R + 0.02, R + 0.02, 0.7, 28, 1, true), 0x12305f, al, out, farmY + H - 1.2);
      for (let y = 2.4; y < H - 2; y += 2.35) P(new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.05, 28, 1, true), 0xb9bec4, al, out, farmY + y);
      { const g = new THREE.TorusGeometry(R - 0.1, 0.04, 5, 28); g.rotateX(Math.PI / 2); P(g, 0xb9bec4, al, out, farmY + H + 1.0); }
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; P(CYL(0.03, 0.03, 1.0, 5), 0xb9bec4, al + Math.cos(a) * (R - 0.1), out + Math.sin(a) * (R - 0.1), farmY + H + 0.5); }
      P(Bx(0.5, H + 1, 0.08), 0x8f959b, al + 2.2, out - R - 0.05, farmY + (H + 1) / 2);      // the ladder up the back
      blocker(al, out, R - 0.3, R - 0.3, farmY + H + 1);
    }
    P(Bx(0.6, 8.6, 0.06), 0xf1f3f5, -99, -45.2 + 5.63, farmY + 5.0);                          // the gauge board
    for (let i = 0; i <= 8; i++) P(Bx(0.6, 0.04, 0.07), IRON, -99, -45.2 + 5.64, farmY + 0.9 + i);
    for (const [al, out] of [[-104, -52], [-54, -52]]) { P(CYL(0.08, 0.1, 9, 8), STEEL, al, out, farmY + 4.5); LIT(Bx(0.5, 0.12, 0.5), al, out, farmY + 9.0); lamp(al, out, farmY + 8.9, farmY, 22, 1.1); }
  }
  // the pipe way: tank farm to the pier and along it; tank farm to the loading rack
  const PY = TOP + 0.55, PIER = { a0: 12, a1: 160, o0: -63, o1: -55 };
  {
    const a0 = FARM.a1, a1 = 111;
    for (const o of [-55.4, -55.9]) P(CYL(0.15, 0.15, a1 - a0, 10).rotateX(Math.PI / 2), o < -55.6 ? 0xd8d8d8 : 0xb3261e, (a0 + a1) / 2, o, PY + 0.42);
    for (let al = a0 + 3; al < PIER.a0; al += 6) { P(Bx(0.25, 4, 1.2), CONC, al, -55.65, PY + 0.22 - 2); }
    for (let al = PIER.a0 + 3; al < a1; al += 6) P(Bx(0.25, 0.22, 1.2), PILE, al, -55.65, PY + 0.14);
    const ry = L.brAt(-104).y;
    P(CYL(0.13, 0.13, 10.6, 10).rotateZ(Math.PI / 2), 0xb3261e, -104, -32.7, ry + 0.75);
    for (const o of [-36, -32, -28.6]) P(Bx(0.25, 1.7, 0.9), CONC, -104, o, ry - 0.2);
    P(CYL(0.13, 0.13, 4.3, 10), 0xb3261e, -104, -27.4, ry + 2.9);
    P(Bx(3.4, 2.8, 2.6), 0xd9d6cc, 5, -59, ground(5, -59, 1.5, 2) + 1.4);                     // the pump house at the pier's root
    P(Bx(3.7, 0.2, 2.9), 0x5b6672, 5, -59, ground(5, -59, 1.5, 2) + 2.9);
  }
  // the loading rack over the rack track: a platform beside the cars, two arms (they move: below)
  const rackY = L.brAt(-104).y, RACK = { a0: -112.6, a1: -94.4, out: -25.7 }, carAl = [PLAN.T_SPOT + VEH.K[0].length / 2, PLAN.T_SPOT + VEH.K[0].length + 1 + VEH.K[1].length / 2];
  {
    const am = (RACK.a0 + RACK.a1) / 2, la = RACK.a1 - RACK.a0, y = rackY + 4.3;
    P(Bx(la, 0.12, 2.8), 0x8f959b, am, RACK.out, y);
    for (const a of [RACK.a0 + 0.3, am, RACK.a1 - 0.3]) for (const s of [-1, 1]) P(Bx(0.2, 5.2, 0.2), STEEL, a, RACK.out + s * 1.25, y - 2.6);
    for (const s of [-1, 1]) { P(Bx(la, 0.05, 0.05), YELLOW, am, RACK.out + s * 1.36, y + 1.1); P(Bx(la, 0.04, 0.04), YELLOW, am, RACK.out + s * 1.36, y + 0.58); }
    for (let a = RACK.a0; a <= RACK.a1 + 0.01; a += la / 9) for (const s of [-1, 1]) P(Bx(0.05, 1.1, 0.05), YELLOW, a, RACK.out + s * 1.36, y + 0.55);
    for (let i = 0; i < 12; i++) P(Bx(0.42, 0.06, 1.0), 0x8f959b, RACK.a0 - 0.2 - i * 0.4, RACK.out, y - i * 0.36);                    // the stair at the west end
    for (const s of [-1, 1]) P(Bx(5.2, 0.05, 0.05), YELLOW, RACK.a0 - 2.6, RACK.out + s * 0.52, y - 1.05, { rx: -0.73 });
    P(Bx(la + 1.2, 0.1, 5.6), 0x5b6672, am, RACK.out + 1.3, y + 3.3);                                                                  // the canopy
    for (const a of [RACK.a0 + 0.3, am, RACK.a1 - 0.3]) P(Bx(0.14, 3.3, 0.14), STEEL, a, RACK.out - 1.25, y + 1.65);
    P(CYL(0.11, 0.11, la - 1, 8).rotateX(Math.PI / 2), 0xb3261e, am, RACK.out + 1.55, y + 0.5);                                         // the header the arms hang from
    for (const a of [RACK.a0 + 1.5, RACK.a1 - 1.5]) LIT(Bx(1.0, 0.08, 0.3), a, RACK.out + 1, y + 3.2);
    lamp(am, RACK.out + 1, y + 3.1, rackY - 0.5, 16, 1.2);
    blocker(am, RACK.out, 1.4, la / 2, y + 0.2);
  }
  // the tanker pier: a timber deck on piles, bull rails, fenders on the ship's side, bollards, lamps
  {
    const am = (PIER.a0 + PIER.a1) / 2, la = PIER.a1 - PIER.a0, om = (PIER.o0 + PIER.o1) / 2;
    P(Bx(la, 0.4, 8), 0x6f6252, am, om, PY - 0.2);
    for (const o of [PIER.o0 + 0.15, PIER.o1 - 0.15]) P(Bx(la, 0.3, 0.3), YELLOW, am, o, PY + 0.15);
    for (let al = PIER.a0 + 3; al < PIER.a1; al += 6) {
      for (const o of [PIER.o0 + 0.6, PIER.o1 - 0.6]) P(CYL(0.28, 0.3, PY + 8.6, 8), PILE, al, o, (PY - 0.4 - 9) / 2);
      P(Bx(0.45, 0.4, 8), PILE, al, om, PY - 0.6);
    }
    for (let al = 60; al <= 152; al += 11.5) P(CYL(0.42, 0.42, 2.8, 12).rotateX(Math.PI / 2), RUBBER, al, PIER.o0 - 0.45, seaY + 1.7);
    for (let al = 30; al <= 156; al += 25) { P(CYL(0.22, 0.3, 0.7, 10), IRON, al, PIER.o0 + 0.6, PY + 0.35); P(CYL(0.42, 0.42, 0.12, 10), IRON, al, PIER.o0 + 0.6, PY + 0.72); }
    for (const al of [40, 96, 152]) { P(CYL(0.08, 0.11, 8, 8), STEEL, al, PIER.o1 - 1.6, PY + 4); LIT(Bx(0.5, 0.12, 0.9), al, PIER.o1 - 2, PY + 7.95); lamp(al, PIER.o1 - 2, PY + 7.8, PY, 22, 1.2); }
    for (const al of [101, 109]) { P(Bx(1.2, 0.5, 1.2), CONC, al, -60.6, PY + 0.25); P(CYL(0.24, 0.3, 6.5, 10), 0xd8d8d8, al, -60.6, PY + 3.5); P(CYL(0.15, 0.15, 5.2, 8).rotateZ(Math.PI / 2), 0xb3261e, al, -58.1, PY + 0.75); }
    env.addWalkable(...W(am, om), L.yaw, 4, la / 2, PY);
  }
  // the transfer bridge: a hinged span from the land out to the barge's bow, hung from a gantry; two dolphins
  {
    const mid = (L.endY + L.deckY) / 2, slope = Math.asin((L.endY - L.deckY) / (BRIDGE[1] - BRIDGE[0])), am = (BRIDGE[0] + BRIDGE[1]) / 2, la = BRIDGE[1] - BRIDGE[0] + 0.2, GAN = BRIDGE[1] - 1.8;
    P(Bx(3.4, 7, 6.4), CONC, BRIDGE[0] - 1.6, 0, L.endY - 0.2 - 3.5);
    P(Bx(la, 0.14, 4.3), 0x4f565d, am, 0, mid - 0.22, { rx: slope });
    for (const s of [-1, 1]) { P(Bx(la, 1.3, 0.45), 0x2f5f4a, am, s * 2.35, mid - 0.4, { rx: slope }); P(Bx(la, 0.1, 0.07), 0x8c9096, am, s * RAIL_HALF, mid - 0.05, { rx: slope }); }
    for (const s of [-1, 1]) {
      P(Bx(0.9, 19, 0.9), 0x2f5f4a, GAN, s * 3.7, 1.5);
      P(CYL(0.05, 0.05, 9.4 - mid, 6), IRON, GAN, s * 2.9, (9.4 + mid) / 2);
      P(Bx(0.8, 2.2, 0.8), CONC, GAN - 1, s * 3.7, 5.6);
      blocker(GAN, s * 3.7, 0.6, 0.6, 11);
      const al = BRIDGE[1] + 5, out = s * 9.4;
      for (const [da, dout] of [[-0.5, 0], [0.5, -0.3], [0.5, 0.3]]) P(CYL(0.3, 0.34, 13, 8), PILE, al + da, out + dout * s, -2.5);
      P(Bx(1.9, 0.5, 1.5), IRON, al, out, 3.75);
    }
    P(Bx(1.0, 1.0, 8.4), 0x2f5f4a, GAN, 0, 10.5);
    P(Bx(2.4, 1.7, 3), 0xd9d6cc, GAN, 0, 11.85);
    LIT(Bx(0.5, 0.12, 0.9), GAN - 0.8, 0, 9.9); lamp(GAN - 1.2, 0, 9.8, L.deckY, 20, 1.2);
    env.addWalkable(...W(am, 0), L.yaw, 2.1, la / 2, mid - 0.15);
  }
  // signal posts (the lamps are separate, below)
  const SIG = {
    home: (() => { const b = L.brAt(-542); return { al: -542, out: b.out - 2.9, y: b.y - 0.4, h: 4.6, face: -1 }; })(),
    exit: (() => { const b = L.brAt(-353); return { al: -353, out: b.out + 2.5, y: b.y - 0.4, h: 0.5, face: 1 }; })(),
    engine: (() => { const q = L.at('D', -64.5); return { al: q.al, out: q.out + 2.2, y: q.y - 0.4, h: 0.5, face: 1 }; })(),
  };
  for (const s of Object.values(SIG)) {
    P(Bx(0.5, 0.3, 0.5), CONC, s.al, s.out, s.y + 0.1); P(CYL(0.06, 0.07, s.h, 8), IRON, s.al, s.out, s.y + s.h / 2);
    P(Bx(0.16, 0.66, 0.36), 0x0e0f11, s.al, s.out, s.y + s.h + 0.3);
    if (s.h > 2) { P(Bx(0.05, 0.9, 0.6), 0x0e0f11, s.al - s.face * 0.09, s.out, s.y + s.h + 0.3); for (let i = 0; i < 9; i++) P(Bx(0.04, 0.03, 0.34), IRON, s.al + 0.12, s.out, s.y + 0.5 + i * 0.42); }
  }

  const statics = new THREE.Mesh(mergeParts(parts), PART_MAT);
  statics.castShadow = true; statics.receiveShadow = true; statics.name = 'alaska-big-port-scenery';
  const LIT_MAT = new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.5, emissive: 0xffe2b0, emissiveIntensity: 0.15 });
  const SHIP_LIT = new THREE.MeshStandardMaterial({ color: 0x22303c, roughness: 0.3, emissive: 0xffd9a0, emissiveIntensity: 0 });
  const lamps = new THREE.Mesh(mergeParts(lit), LIT_MAT); lamps.name = 'alaska-big-port-lamps';
  near.add(statics, lamps);

  // ---------------------------------------------------------------- the things that move
  // signal lamps
  const SIG_MAT = { red: new THREE.MeshBasicMaterial({ color: 0xff2a1a }), green: new THREE.MeshBasicMaterial({ color: 0x2dff6a }), off: new THREE.MeshBasicMaterial({ color: 0x1a1c1e }) };
  for (const s of Object.values(SIG)) {
    const g = new THREE.SphereGeometry(0.095, 10, 8);
    s.green = new THREE.Mesh(g, SIG_MAT.off); s.red = new THREE.Mesh(g, SIG_MAT.red);
    s.green.position.set(s.out, s.y + s.h + 0.46, s.al + s.face * 0.1); s.red.position.set(s.out, s.y + s.h + 0.16, s.al + s.face * 0.1);
    near.add(s.green, s.red); s.is = 'red';
  }
  const aspect = (s, green) => { const is = green ? 'green' : 'red'; if (s.is === is) return; s.is = is; s.green.material = green ? SIG_MAT.green : SIG_MAT.off; s.red.material = green ? SIG_MAT.off : SIG_MAT.red; };
  // the tank farm's gauge, the rack's two arms, the pier's two arms, the bridge's apron
  const gauge = new THREE.Mesh(B(0.75, 0.22, 0.1), new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
  gauge.position.set(-45.2 + 5.68, farmY + 0.9, -99); near.add(gauge);
  const armMat = PART_MAT;
  const rackArms = carAl.map((al) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeParts([{ geo: B(2.1, 0.13, 0.13), color: 0xb3261e, x: 1.05 }, { geo: CYL(0.07, 0.07, 0.6, 8), color: 0x8f959b, x: 2.08, y: -0.3 }, { geo: CYL(0.13, 0.13, 0.3, 8), color: YELLOW }]), armMat));
    g.position.set(RACK.out + 1.55, rackY + 4.8, al); near.add(g);
    return g;
  });
  const pierArms = [101, 109].map((al) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeParts([{ geo: B(6.9, 0.3, 0.3), color: 0xd8d8d8, x: -3.45 }, { geo: B(1.6, 0.9, 0.6), color: 0x55585c, x: 1.0 }, { geo: CYL(0.14, 0.14, 0.9, 8), color: 0xb3261e, x: -6.85, y: -0.45 },
      { geo: CYL(0.1, 0.1, 6.6, 6).rotateZ(Math.PI / 2), color: 0xb3261e, x: -3.4, y: 0.24 }]), armMat));
    g.position.set(-60.6, PY + 6.8, al); near.add(g);
    return g;
  });
  const apron = new THREE.Mesh(B(3.6, 0.12, 1.9).translate(0, 0, 0.95), new THREE.MeshLambertMaterial({ color: 0x4f565d }));
  apron.position.set(0, L.deckY - 0.11, BRIDGE[1]); near.add(apron);

  // ships: two hulls for each berth, built the first time each is due
  const HULLS = [
    [{ hull: 0x1c2b3d }, { hull: 0x1f3d33 }],
    [{ hull: 0x4a4f55, tug: 0xb3261e }, { hull: 0x5c4a3a, tug: 0x1f3a66 }],
    [{ hull: 0x16181b }, { hull: 0x3a2a2a }],
  ];
  const hulls = [];
  const plate = (text, w) => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = 512; c.height = 56;
    const g = c.getContext('2d'); g.fillStyle = '#f4f6f8'; g.font = '800 40px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text.toUpperCase(), 256, 30, 500);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 56 / 512), new THREE.MeshBasicMaterial({ map: tx, alphaTest: 0.35, transparent: false }));
  };
  function hullOf(sh) {
    const key = sh.berth * 2 + sh.slot;
    if (hulls[key]) return hulls[key];
    const o = HULLS[sh.berth][sh.slot], seed = 700 + key * 13;
    const m = sh.berth === 0 ? containerShip(seed, o.hull, PLAN.COLS) : sh.berth === 1 ? railBarge(seed, o.hull, o.tug) : tankerShip(seed, o.hull);
    const group = new THREE.Group(); group.name = 'alaska-ship-' + sh.name.toLowerCase().replace(/[^a-z]+/g, '-');
    const mat = PART_MAT.clone();
    const body = new THREE.Mesh(mergeParts(m.parts), mat); body.castShadow = true; body.receiveShadow = true;
    const win = new THREE.Mesh(mergeParts(m.lit), SHIP_LIT);
    const lines = new THREE.Mesh(mergeParts(m.lines), PART_MAT); lines.visible = false;
    group.add(body, win, lines);
    const plates = [];
    for (const [x, y, z, ry, w] of m.plates) { const p = plate(BERTHS[sh.berth].names[sh.slot], w); if (p) { p.position.set(x, y, z); p.rotation.y = ry; group.add(p); plates.push(p); } }
    group.traverse((q) => { if (q.isMesh) { q.__noCull = true; q.userData.noCull = true; } });
    group.visible = false;
    near.add(group);
    return (hulls[key] = { group, mat, win, lines, plates, alpha: -1, used: false });
  }
  // a moored ship is solid; a ship under way is not (there is nobody out there to walk into her)
  const berthBlock = BERTHS.map((b) => { const k = blocker(b.at[0], b.at[1], b.beam / 2, b.len / 2, b.kind === 'barge' ? 2.3 : 6.3); return k ? { k, cx: k.cx, cz: k.cz } : null; });

  // the boxes: every container the controller knows of, one instanced mesh
  const MAXB = 96;
  const boxes = new THREE.InstancedMesh(containerGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), MAXB);
  boxes.name = 'alaska-port-boxes'; boxes.count = 0; boxes.frustumCulled = false; boxes.castShadow = true; boxes.__noCull = true; boxes.userData.noCull = true;
  G.add(boxes);

  // the crane (alaska-ports.js built it): it travels the quay now, and its legs are solid where they stand
  const crane = env.ports && env.ports.whittier && env.ports.whittier.crane;
  const craneBase = crane ? crane.group.position.clone() : null;
  const legs = [];
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) legs.push({ sz, sx, k: blocker(PLAN.COLS[0] + sz * 7, CRANE_OUT + sx * 5, 0.9, 1.8, TOP + 26) });

  // the board: one canvas, drawn again only when what it says has changed. Two copies stand in the port.
  const board = { canvas: null, ctx: null, tex: null, sig: '', t: 0, rows: null };
  if (typeof document !== 'undefined') {
    board.canvas = document.createElement('canvas'); board.canvas.width = 1024; board.canvas.height = 512;
    board.ctx = board.canvas.getContext('2d');
    board.tex = new THREE.CanvasTexture(board.canvas); board.tex.colorSpace = THREE.SRGBColorSpace; board.tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: board.tex });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 5.8), mat);
    a.position.set(30, TOP - 0.35 + 1.4 + 2.9, -142 + 6 + 0.22); a.name = 'alaska-port-board';
    const frame = new THREE.Mesh(mergeParts([{ geo: B(12.0, 6.2, 0.14), color: 0x12305f, x: 30, y: a.position.y, z: a.position.z - 0.09 }]), PART_MAT);
    const yb = ground(-275, -29, 0.5, 3.4);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), mat);
    b.position.set(-28.9, yb + 2.2 + 1.6, -275); b.rotation.y = Math.PI / 2; b.name = 'alaska-yard-board';
    const posts = new THREE.Mesh(mergeParts([{ geo: B(0.14, 3.6, 6.8), color: 0x12305f, x: -29.0, y: b.position.y, z: -275 },
      ...[-3, 3].map((d) => ({ geo: B(0.2, 5.4, 0.2), color: STEEL, x: -29.1, y: yb + 2.7, z: -275 + d }))]), PART_MAT);
    near.add(a, frame, b, posts);
    blocker(-275, -29.1, 0.3, 3.3, yb + 5.4);
  }
  const BOARDS = [[-135.8, 30], [-275, -28.9]];       // where a board is read from (al, out)
  for (const o of near.children) o.traverse((q) => { if (q.isMesh) { q.__noCull = true; q.userData.noCull = true; } });

  // ---------------------------------------------------------------- the board's words
  const inTxt = (s, verb, status) => (s == null ? '--' : status === 'Sailed' ? 'gone' : s < 40 ? 'now' : s < 3570 ? Math.round(s / 60) + ' min' : Math.floor(s / 3600) + ' h ' + String(Math.round((s % 3600) / 60)).padStart(2, '0'));
  const tone = (st) => (/Delayed|Held|anchor|Waiting/.test(st) ? 'warn' : st === 'Sailed' ? 'dim' : /Scheduled/.test(st) ? 'plain' : 'ok');
  function boardRows() {
    const sc = port.schedule();
    let ships = sc.ships;
    if (ships.length > 7) ships = ships.filter((r) => r.status !== 'Sailed');
    return {
      clock: sc.clock,
      ships: ships.slice(0, 8).map((r) => [r.berth.slice(-1), r.name, r.kind, r.verb === 'arr' ? 'ARR' : 'DEP', r.time, inTxt(r.in, r.verb, r.status), r.status, tone(r.status)]),
      trains: sc.trains.map((r) => [r.track.slice(-1), `${r.name} ${r.verb === 'arr' ? 'from Anchorage' : 'to Anchorage'}`, r.cars == null ? '' : r.cars + ' cars', r.verb === 'arr' ? 'ARR' : 'DEP', r.time, inTxt(r.in, r.verb, r.status), r.status, tone(r.status)]),
      foot: `Shunter: ${sc.shunter}   ·   Crane: ${sc.crane}   ·   Tank farm ${sc.farm}% full`,
    };
  }
  const TONE = { ok: '#7ff0a0', warn: '#ffb24a', dim: '#7c8796', plain: '#cfd8e4' };
  function drawBoard(rows) {
    const g = board.ctx; if (!g) return;
    const Wd = 1024, Hd = 512, F = '"Helvetica Neue", Arial, sans-serif';
    g.fillStyle = '#0a111e'; g.fillRect(0, 0, Wd, Hd);
    g.fillStyle = '#12305f'; g.fillRect(0, 0, Wd, 56);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = '#f6c21c'; g.font = `800 32px ${F}`; g.fillText('PORT OF WHITTIER', 18, 29);
    g.fillStyle = '#ffffff'; g.font = `600 22px ${F}`; g.fillText('ships and trains', 350, 31);
    g.textAlign = 'right'; g.font = `800 32px ${F}`; g.fillText(rows.clock, Wd - 18, 29);
    const wc = g.measureText(rows.clock).width;
    g.font = `600 18px ${F}`; g.fillStyle = '#b9c7dc'; g.fillText('port time', Wd - 30 - wc, 32);
    const X = [18, 92, 440, 512, 592, 690];
    const head = (y, a, b) => { g.textAlign = 'left'; g.fillStyle = '#6f87a8'; g.font = `700 16px ${F}`; [a, b, '', 'TIME', 'IN', 'STATUS'].forEach((t, i) => g.fillText(t, X[i], y)); g.fillStyle = '#24344d'; g.fillRect(14, y + 11, Wd - 28, 2); };
    const row = (y, r) => {
      g.textAlign = 'left'; g.font = `700 22px ${F}`;
      g.fillStyle = '#f6c21c'; g.fillText(r[0], X[0] + 18, y);
      g.fillStyle = '#ffffff'; g.fillText(r[1], X[1], y, 262);
      const wn = Math.min(262, g.measureText(r[1]).width);
      g.font = `500 15px ${F}`; g.fillStyle = '#8fa3bf'; if (X[2] - X[1] - wn - 18 > 30) g.fillText(r[2], X[1] + wn + 8, y + 2, X[2] - X[1] - wn - 18);
      g.font = `800 20px ${F}`; g.fillStyle = r[3] === 'ARR' ? '#69c8ff' : '#f6c21c'; g.fillText(r[3], X[2], y);
      g.fillStyle = '#ffffff'; g.font = `700 22px ${F}`; g.fillText(r[4], X[3], y);
      g.fillStyle = '#cfd8e4'; g.fillText(r[5], X[4], y);
      g.fillStyle = TONE[r[7]]; g.font = `700 20px ${F}`; g.fillText(r[6], X[5], y, Wd - X[5] - 14);
    };
    let y = 74; head(y, 'BERTH', 'SHIP'); y += 30;
    for (const r of rows.ships) { row(y, r); y += 31; }
    y += 6; head(y, 'TRACK', 'TRAIN'); y += 30;
    for (const r of rows.trains) { row(y, r); y += 31; }
    g.fillStyle = '#12305f'; g.fillRect(0, Hd - 34, Wd, 34);
    g.fillStyle = '#dfe7f2'; g.font = `600 17px ${F}`; g.textAlign = 'left'; g.fillText(rows.foot, 18, Hd - 16, Wd - 36);
    board.tex.needsUpdate = true;
  }
  // the same words on the screen: shown by a board, or with the comma key anywhere in the port
  const panel = { el: null, btn: null, pinned: false, shown: false, told: false };
  function panelHtml(rows) {
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const tr = (r) => `<tr><td style="color:#f6c21c;font-weight:700">${esc(r[0])}</td><td><b>${esc(r[1])}</b> <span style="color:#8fa3bf">${esc(r[2])}</span></td><td style="color:${r[3] === 'ARR' ? '#69c8ff' : '#f6c21c'};font-weight:700">${r[3]}</td><td>${esc(r[4])}</td><td>${esc(r[5])}</td><td style="color:${TONE[r[7]]}">${esc(r[6])}</td></tr>`;
    const th = (a, b) => `<tr style="color:#6f87a8;font-size:11px;text-align:left"><th>${a}</th><th>${b}</th><th></th><th>TIME</th><th>IN</th><th>STATUS</th></tr>`;
    return `<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px"><b style="color:#f6c21c;font-size:15px">⚓ Port of Whittier schedule</b><span>port time <b>${esc(rows.clock)}</b></span></div>`
      + `<table style="width:100%;border-collapse:collapse;font-size:13px" cellpadding="2">${th('BERTH', 'SHIP')}${rows.ships.map(tr).join('')}${th('TRACK', 'TRAIN')}${rows.trains.map(tr).join('')}</table>`
      + `<div style="margin-top:5px;color:#b9c7dc;font-size:12px">${esc(rows.foot)}</div><div style="margin-top:3px;color:#6f87a8;font-size:11px">, (comma) shows or hides this</div>`;
  }
  function showPanel(v) {
    if (typeof document === 'undefined') return;
    if (v && !panel.el) {
      const el = panel.el = document.createElement('div');
      el.id = 'alaska-port-schedule';
      el.style.cssText = 'position:fixed;top:64px;right:14px;z-index:9000;width:min(560px,92vw);padding:10px 12px;border-radius:10px;background:rgba(8,14,26,.9);color:#e8eef7;font:13px "Helvetica Neue",Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:none;border:1px solid #24406e;';
      document.body.appendChild(el);
    }
    if (panel.el) panel.el.style.display = v ? 'block' : 'none';
    panel.shown = v;
    if (v && board.rows) panel.el.innerHTML = panelHtml(board.rows);
  }
  const inPort = (v) => { if (!v) return false; const ddx = v.x - L.x0, ddz = v.z - L.z0, al = ddx * L.dx + ddz * L.dz, out = ddx * L.nx + ddz * L.nz; return al > -620 && al < 260 && out > -200 && out < 140; };
  let viewer = null;
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Comma' || e.repeat) return;
      const t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA') return;
      if (!panel.pinned && !inPort(viewer)) return;
      panel.pinned = !panel.pinned;
    });
  }

  // ---------------------------------------------------------------- showing what the controller says
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);
  G.updateMatrixWorld(true);
  const Ginv = G.matrixWorld.clone().invert();
  const NAMES = { S: 'ARR Whittier switcher 1552', E: 'ARR Whittier Turn' };
  const trainOf = new Map();          // 'S' (whatever the shunter holds), 'E' (the road engines' train), or a standing cut's first part
  function syncTrains(dt) {
    const seen = new Set(), used = new Set();
    for (const c of Object.values(PS.consists)) {
      const key = c.parts.includes('S') ? 'S' : c.parts.includes('E') ? 'E' : c.parts[0], sig = c.parts.join(''), tb = routes[c.route];
      let t = trainOf.get(key);
      if (!t) {
        const train = new Train(NAMES[key] || 'ARR freight cars at Whittier', tb, c.parts.flatMap((p) => VEH[p]), c.s, { maxSpeed: 16 });
        const entry = { train, controller: null, permanent: true, dsAi: true, alaska: true, port: true, def: { id: 'arr-port-' + key, name: train.name, desc: 'Port of Whittier', color: '#f6c21c', cruise: 7 } };
        if (env.trains) env.trains.push(entry);
        t = { train, entry, sig }; trainOf.set(key, t);
      } else if (t.sig !== sig) {
        const tr = t.train; let off = 0;
        tr.cars = c.parts.flatMap((p) => VEH[p]); tr.carOffsets = [];
        for (const car of tr.cars) { tr.carOffsets.push(off + car.length / 2); off += car.length + 1; }
        tr.length = off - 1; t.sig = sig;
      }
      const tr = t.train;
      if (tr.track !== tb) tr.track = tb;
      tr.sFront = c.s; tr.v = c.v;
      for (const car of tr.cars) if (!car.group.visible) car.group.visible = true;
      tr.place(); tr.spinWheels(dt);
      seen.add(key); for (const p of c.parts) used.add(p);
    }
    for (const [key, t] of trainOf) if (!seen.has(key)) { const i = env.trains ? env.trains.indexOf(t.entry) : -1; if (i >= 0) env.trains.splice(i, 1); trainOf.delete(key); }
    // a car set riding a barge stands on her deck; one that is away in Canada is not drawn
    for (const p of ['X', 'Y', 'Z']) {
      if (used.has(p)) continue;
      const sh = PS.ships.find((s) => s.berth === 1 && s.set === p), h = sh && hulls[sh.berth * 2 + sh.slot];
      if (!h || !h.group.visible) { for (const car of VEH[p]) car.group.visible = false; continue; }
      h.group.updateWorldMatrix(true, false);
      let off = 0;
      for (const car of VEH[p]) {
        const al = PLAN.zones.B[0] - veh[p] + off + car.length / 2; off += car.length + 1;
        _v.set(0, DECK_RAIL, -(al - BERTHS[1].at[0])); h.group.localToWorld(_v);
        car.group.position.copy(_v); car.group.rotation.set(0, L.yaw + sh.h, 0); car.group.visible = true;
      }
    }
  }
  function syncShips() {
    for (const h of hulls) if (h) h.used = false;
    for (const sh of PS.ships) {
      const h = hullOf(sh), a = sh.alpha, fast = sh.st === 'moored' || sh.st === 'ready to sail';
      h.used = true;
      h.group.position.set(sh.y, seaY, sh.x); h.group.rotation.y = sh.h;
      h.group.visible = a > 0.01;
      if (h.alpha !== a) { h.alpha = a; h.mat.transparent = a < 0.999; h.mat.opacity = a; h.win.visible = a > 0.6; for (const p of h.plates) p.visible = a > 0.9; }
      if (h.lines.visible !== fast) h.lines.visible = fast;
    }
    for (const h of hulls) if (h && !h.used && h.group.visible) h.group.visible = false;
    for (let b = 0; b < 3; b++) {
      const bb = berthBlock[b]; if (!bb) continue;
      const sh = PS.ships.find((s) => s.berth === b && (s.st === 'docking' || s.st === 'moored' || s.st === 'ready to sail'));
      bb.k.cx = sh ? bb.cx : 1e9; bb.k.cz = sh ? bb.cz : 1e9;
    }
  }
  function syncBoxes() {
    let n = 0;
    const put = (box) => { if (n >= MAXB) return; boxes.setMatrixAt(n, _m); boxes.setColorAt(n, _c.setHex(BOX_COLORS[box.col % BOX_COLORS.length])); n++; };
    const at = (box, out, y, al) => { _m.makeTranslation(out, y, al); put(box); };
    for (let k = 0; k < 6; k++) {
      PS.stackI[k].forEach((b, i) => at(b, CRANE_OUT - CRV.X_I, TOP + 0.02 + 2.62 * i + 1.3, PLAN.COLS[k]));
      PS.stackE[k].forEach((b, i) => at(b, CRANE_OUT - CRV.X_E, TOP + 0.02 + 2.62 * i + 1.3, PLAN.COLS[k]));
      const b = PS.slots[k], car = VEH.F[k >> 1];
      if (b && car.group.visible) { _m.compose(car.group.position, car.group.quaternion, ONE); _m.multiply(_m2.makeTranslation(0, 1.3 + 1.3, k % 2 ? -3.2 : 3.2)).premultiply(Ginv); put(b); }
    }
    for (const sh of PS.ships) {
      if (sh.berth !== 0 || sh.alpha < 0.5) continue;
      const h = hulls[sh.slot]; if (!h) continue;
      h.group.updateMatrix();
      for (let k = 0; k < 6; k++) for (const [b, sx] of [[sh.imp[k], CRV.SX_I], [sh.exp[k], CRV.SX_E]]) {
        if (!b) continue;
        _m.copy(h.group.matrix).multiply(_m2.makeTranslation(BERTHS[0].at[1] - (CRANE_OUT - sx), 6.35 + 0.25 + 1.3, -(PLAN.COLS[k] - BERTHS[0].at[0]))); put(b);
      }
    }
    const c = PS.crane;
    if (c.box) at(c.box, CRANE_OUT - c.x, TOP + c.y + 1.3, PLAN.COLS[0] + c.g);
    boxes.count = n; boxes.instanceMatrix.needsUpdate = true; if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;
  }
  function syncMachines() {
    const c = PS.crane;
    if (crane && crane.pose) {
      crane.pose(c.x, c.y - 22.35);
      crane.group.position.set(craneBase.x + L.dx * c.g, craneBase.y, craneBase.z + L.dz * c.g);
      for (const lg of legs) if (lg.k) { const [x, z] = W(PLAN.COLS[0] + c.g + lg.sz * 7, CRANE_OUT + lg.sx * 5); lg.k.cx = x; lg.k.cz = z; }
    }
    gauge.position.y = farmY + 0.9 + 8 * Math.max(0, Math.min(1, PS.farm / PS.FARM_MAX));
    for (const a of rackArms) a.rotation.z = 1.35 * (1 - sm(PS.rack));
    const tk = PS.ships.find((s) => s.berth === 2 && (s.st === 'moored' || s.st === 'ready to sail'));
    for (const a of pierArms) a.rotation.z = -1.25 + 1.765 * sm(tk ? tk.arm : 0);
    const bg = PS.ships.find((s) => s.berth === 1 && (s.st === 'moored' || s.st === 'ready to sail' || s.st === 'docking'));
    apron.rotation.x = -1.1 * (1 - sm(bg ? bg.ramp : 0));
    const rd = PS.road;
    aspect(SIG.home, PS.blk.TH === 'R' && rd.st === 'inbound');
    aspect(SIG.exit, PS.blk.TH === 'R' && rd.st !== 'inbound' && rd.st !== 'whittier');
    aspect(SIG.engine, PS.blk.TH === 'S');
  }
  function syncBoard(dt, force) {
    board.t -= dt;
    if (board.t > 0 && !force) return;
    board.t = 1;
    const rows = boardRows(), sig = JSON.stringify(rows);
    if (sig === board.sig) return;
    board.sig = sig; board.rows = rows; board.draws = (board.draws || 0) + 1;
    drawBoard(rows);
    if (panel.shown && panel.el) panel.el.innerHTML = panelHtml(rows);
  }
  function sync(dt, v, force) {
    viewer = v || viewer;
    const vis = !viewer || ((viewer.x - L.x0) * (viewer.x - L.x0) + (viewer.z - L.z0) * (viewer.z - L.z0) < 3600 * 3600);
    if (near.visible !== vis) near.visible = vis;
    if (vis) syncShips();
    syncTrains(dt);
    syncBoxes();
    if (vis) syncMachines();
    syncBoard(dt, force);
    // the schedule on the screen: by a board, or pinned with the comma key
    let by = false;
    if (viewer && vis) {
      const ddx = viewer.x - L.x0, ddz = viewer.z - L.z0, al = ddx * L.dx + ddz * L.dz, out = ddx * L.nx + ddz * L.nz;
      for (const [ba, bo] of BOARDS) if ((al - ba) * (al - ba) + (out - bo) * (out - bo) < 26 * 26) by = true;
      if (!panel.told && inPort(viewer) && host.toast) { panel.told = true; host.toast('⚓ Port of Whittier: walk up to a schedule board, or press , (comma), to see the ships and trains due.', 7000); }
    }
    const want = panel.pinned || by;
    if (want !== panel.shown) showPanel(want);
  }

  // the port runs on the railway's clock from now on (the dispatcher's catch-up brings it to the present with the
  // trains; the railway starts two hours in, so the port is found busy). Without the dispatcher it runs alone.
  if (shared) ops.attach((d) => stepPort(d));
  else for (let i = 0; i < 6200; i++) port.step(0.5);
  if (crane && crane.pose) crane.pose(0, -11.75);
  sync(0, null, true);

  let night = 0;
  const moored = () => PS.ships.filter((s) => s.st === 'moored' || s.st === 'ready to sail').length;
  const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); }); return Math.round(n); };
  return {
    group: G, sites, port, layout, lay: L, veh, hulls, board, panel,
    update(dt, v) { const d = Math.min(dt || 0, 0.5); if (d > 0 && !shared) port.step(d); sync(d, v); },
    setNight(k) { night = k; LIT_MAT.emissiveIntensity = 0.15 + 1.7 * k; SHIP_LIT.emissiveIntensity = 1.1 * k; },
    // ---- for tests and the console (TCNM.alaska.port) ----
    schedule: () => port.schedule(),
    rows: () => boardRows(),
    moored,
    // run the port on `sec` seconds without drawing each step, then show where it stands
    skip(sec) { for (let t = 0; t < sec; t += 0.5) stepPort(0.5); sync(0, viewer, true); return PS.t; },
    // run on until fn(state) is true (at most `max` seconds); the seconds it took, or -1
    until(fn, max = 6000, step = 0.5) { let t = 0; while (t < max && !fn(PS, port)) { stepPort(step); t += step; } sync(0, viewer, true); return t < max ? t : -1; },
    // bring berth b's next ship forward: she comes through the gate now (b: 0 container, 1 the rail barge, 2 tanker)
    arrive(b, inSec = 0) { port.hurry(b, inSec); return port.callOf(b, PS.next[b]).name; },
    threeIn(max = 9000) { return this.until(() => moored() === 3, max); },
    showSchedule(v = true) { panel.pinned = !!v; sync(0, viewer, true); },
    state() {
      const r = (x) => Math.round(x * 100) / 100;
      return {
        t: r(PS.t), clock: port.clock(PS.t), moored: moored(), berth: PS.berth.slice(), lock: PS.lock, blk: { ...PS.blk },
        ships: PS.ships.map((s) => ({ id: s.id, name: s.name, berth: s.berth, st: s.st, al: r(s.x), out: r(s.y), h: r(s.h), v: r(s.v), late: r(s.late), len: s.len, beam: s.beam, set: s.set, ramp: r(s.ramp), arm: r(s.arm) })),
        consists: Object.values(PS.consists).map((c) => ({ id: c.id, route: c.route, parts: c.parts.join(''), s: r(c.s), len: r(c.len), v: r(c.v) })),
        crane: { g: r(PS.crane.g), x: r(PS.crane.x), y: r(PS.crane.y), box: !!PS.crane.box, st: PS.crane.st, hold: PS.crane.hold },
        road: { ...PS.road }, shunter: { ...PS.shunter }, farm: r(PS.farm), tank: PS.tank.map(r), rack: r(PS.rack),
        slots: PS.slots.map((b) => (b ? (b.exp ? 'E' : 'I') : '-')).join(''), stackI: PS.stackI.map((k) => k.length).join(''), stackE: PS.stackE.map((k) => k.length).join(''),
        boxes: boxes.count, ledger: { ...PS.ledger, here: port.boxCount() }, stats: { ...PS.stats, log: PS.stats.log.slice(-6) },
        trains: [...trainOf.keys()], holding, night, near: near.visible, boardDraws: board.draws || 0, panel: panel.shown,
      };
    },
    // where every car is in the world just now: [{ part, x, y, z, yaw, len, visible }]
    cars() { const out = []; for (const [p, cars] of Object.entries(VEH)) for (const c of cars) out.push({ part: p, x: c.group.position.x, y: c.group.position.y, z: c.group.position.z, yaw: c.group.rotation.y, len: c.length, visible: c.group.visible }); return out; },
    stats() { return { tris: tris(G), cars: Object.values(VEH).reduce((a, cars) => a + cars.reduce((b, c) => b + tris(c.group), 0), 0), boxes: boxes.count, hulls: hulls.filter(Boolean).length }; },
  };
}
