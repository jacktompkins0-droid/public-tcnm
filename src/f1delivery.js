// f1delivery.js — the Grand Prix Collection: where a bought life-size F1 car goes, and how it gets there.
//   The factory: a hall beside the Houston Line (houston2), with a loading dock on the line.
//   The homes: a six-bay display garage at Jack's Mansion (Durango), the Sky Mansion (Telluride) and Aspen Lodge,
//   and the ten-turntable Grand Prix Plaza downtown in Austin (f1garages.js).
//   A delivery: the flatbed (gfx/towtruck.js) is loaded in the hall, drives up the dock and onto the flat car of the
//   delivery train, the train runs to the dock nearest the home, the flatbed backs off and drives the rest of the way
//   by road, backs up to the bay and lets the car roll off. Austin is close enough for the flatbed to drive all of it.
//   You can ride along in the cab the whole way (about ten minutes).
//
//   planF1Delivery(env)           before the land is shaped (after initWorld): level pads, the new roads (f1roads.js)
//   buildF1Delivery(scene, plan, env)  afterwards: everything else; returns the delivery service
import * as THREE from 'three';
import { planF1Road, buildF1Road, crossingSpotsFor } from './f1roads.js';
import { buildDisplayGarage, buildGrandPrixPlaza } from './f1garages.js';
import { buildCarLiftHome, LIFT } from './f1lift.js';
import { buildTowTruck } from './gfx/towtruck.js';
import { buildShed } from './gfx/shed.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFlatCar } from './freightcars.js';
import { mergeParts, PART_MAT } from './util.js';
import { carById, HOMES } from './f1collection.js';
import { buildF1Car } from './gfx/f1car.js';
import { ASPEN_PEAK } from './world.js';
import { AIRPORT_ROAD, RIGHT_LANE } from './route.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const TAU = Math.PI * 2;
const wrap = (s, L) => ((s % L) + L) % L;

// ---- where things are -----------------------------------------------------------------------------------------
// docks: where the flat car's centre stands (s on the table) and which side the dock is on (+1 = right of travel)
export const F1_SITES = {
  factory: { table: 'houston2', s: 14250, side: -1 },
  // the home garages: x, z = the middle of the door line, yaw = which way the doors face (0 = +z)
  garages: {
    durango: { x: -6418, z: -2104, yaw: Math.PI, pad: 30, from: 1 },
    telluride: { x: -3860, z: -1722, yaw: 0, pad: 26 },
    aspen: { x: -570, z: 1395, yaw: 0, from: 1 },
  },
  plaza: { x: 2025.5, z: 692, w: 46, d: 38, curb: [2025, 717.5], yaw: 0 },
  docks: {
    telluride: { table: 'houston2', s: 5700, side: -1 },
    durango: { table: 'houston2', s: 6450, side: -1 },
    vault: { table: 'houston2', s: 6450, side: -1 },             // (Jack's Collection Mansion: the Durango dock, then the car lift)
    aspen: { table: 'south', s: 11900, side: 1, via: 10400 },      // off houston2 onto the south line where they part
  },
};

// the Aspen zigzag: legs across the north face of the lodge's peak, each drifting in towards the top, joined by
// hairpins, from the east foot to the summit ring (world.js aspenPeak has the same numbers)
function aspenZigzag() {
  // worked out in the peak's own measure t (0 at the summit ring, 1 at the foot, world.js aspenPeak) so each leg keeps
  // to the slope: it gains g per metre whatever the angle, and turns back in a hairpin at each end
  const CX = ASPEN_PEAK.x, CZ = ASPEN_PEAK.z, TOP = ASPEN_PEAK.top, rT = 100, g = 0.085, R = 9;
  const rF = (a) => Math.min(330, 330 - 105 * Math.max(0, Math.cos(a)));
  const H = (t) => TOP - (TOP - 10) * t * t * (3 - 2 * t);
  const pos = (a, t) => { const r = rT + t * (rF(a) - rT); return [CX + r * Math.cos(a), CZ + r * Math.sin(a)]; };
  const A0 = 28 * Math.PI / 180, A1 = 150 * Math.PI / 180;
  let t = 0.97, a = A0, dir = 1, cnt = 0;
  const pts = [pos(a, t)];
  for (let guard = 0; guard < 6000; guard++) {
    const r = rT + t * (rF(a) - rT);
    a += dir * 4 / r;
    const slope = (TOP - 10) * 6 * t * (1 - t) + 1e-3;               // metres of height per unit of t
    t = Math.max(0, t - Math.min(0.02, (g * 4) / slope));
    if (t < 0.1) break;
    if ((dir > 0 && a > A1) || (dir < 0 && a < A0)) {
      const dt = 2 * R / (rF(a) - rT);
      if (t - dt < 0.12) break;                                       // near the top: the last leg runs on to the garage
      const [x0, z0] = pos(a, t), [x1, z1] = pos(a, t - dt), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const base = Math.atan2(z0 - cz, x0 - cx);
      for (let k = 1; k < 8; k++) { const th = base + dir * k * Math.PI / 8; pts.push([cx + R * Math.cos(th), cz + R * Math.sin(th)]); }
      t -= dt; dir = -dir;
      pts.push(pos(a, t));
    } else if (++cnt % 3 === 0) pts.push(pos(a, t));
  }
  pts.push(pos(a, t));
  void H;
  return pts;
}

// a dock's own frame: u along the track (+ = the way the train runs), v out to the dock's side
function dockFrame(table, s, side) {
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  table.posAt(wrap(s, table.L), P); table.tanAt(wrap(s, table.L), T);
  const l = Math.hypot(T.x, T.z) || 1, tx = T.x / l, tz = T.z / l, rx = -tz * side, rz = tx * side;
  return { x: P.x, y: P.y, z: P.z, tx, tz, rx, rz, side, w: (u, v) => [P.x + tx * u + rx * v, P.z + tz * u + rz * v] };
}

// ---- planning (before the land is shaped) ----------------------------------------------------------------------
export function planF1Delivery(env) {
  const { heightAt, railsNear, FLAT_PADS, tables } = env;
  const S = F1_SITES;
  // level pads under the garages that stand on slopes, and the factory
  for (const [k, g] of Object.entries(S.garages)) {
    if (!g.pad) continue;
    const c = Math.cos(g.yaw), s = Math.sin(g.yaw), cx = g.x + (-4.5) * s, cz = g.z + (-4.5) * c;
    g.y = heightAt(g.x + 12 * s, g.z + 12 * c);           // the road's end, in front of the doors
    FLAT_PADS.push({ x: cx, z: cz, r: g.pad, y: g.y, f1: k });
  }
  const docks = {};
  for (const [k, d] of Object.entries({ factory: S.factory, ...S.docks })) docks[k] = dockFrame(tables[d.table], d.s, d.side);
  const F = docks.factory;
  { const [hx, hz] = F.w(-81, 25); FLAT_PADS.push({ x: hx, z: hz, r: 58, y: F.y - 0.5, f1: 'factory' }); }
  const road = (id, way, opt = {}) => planF1Road(id, way, { env: { heightAt, railsNear }, ...opt });
  const roads = {};
  // Aspen: from the dock on the south line, round the east foot and up the zigzag to the summit ring
  {
    const D = docks.aspen, start = D.w(-9, 19), out = D.w(-9, 40);
    const zz = aspenZigzag();
    roads.aspen = road('aspen', [start, out, [-422, 1380], ...zz, [-548, 1452], [-546, 1428, ASPEN_PEAK.top + 0.14]], { grade: 0.115 });
  }
  // Telluride: down off the main line's bank and across the valley to the Sky Mansion
  {
    const D = docks.telluride;
    // (worked out in the frame of the far side of the line, where the land falls away: across the main line just
    // behind the dock, then down the slope beside the line and across the valley)
    const Q = dockFrame(tables[S.docks.telluride.table], S.docks.telluride.s, -S.docks.telluride.side).w;
    roads.telluride = road('telluride', [D.w(-9, 19), Q(-25, -14), Q(-30, 0), Q(-25, 14), Q(0, 30), Q(100, 33), Q(200, 33), Q(290, 40), [-3975, -1430], [-3940, -1500], [-3905, -1560], [-3895, -1640], [-3893, -1683]], { grade: 0.1 });
  }
  // Durango: from the dock to the mountain road, and from the mountain road's end up Main Avenue to Jack's road
  {
    const D = docks.durango;
    const m = env.mtnRoad, P = new THREE.Vector3();
    const [ox, oz] = D.w(-9, 19);
    const sm = m.closestS(ox, oz); m.posAt(sm, P);
    roads.durangoLink = road('durango-link', [[ox, oz], [P.x, P.z]], { grade: 0.12 });
    // (round the end of the depot track and up Main Avenue, between the two rows of buildings)
    roads.durangoMain = road('durango-main', [[-4897.7, -1312.7], [-4935, -1318], [-4957, -1350], [-4990, -1380], [-5025, -1405], [-5062, -1432], [-5068, -1450], [-5090, -1465]], { grade: 0.1 });
  }
  // the factory yard: out of the hall's yard door to the airport road
  {
    const [yx, yz] = F.w(-81, 52);
    roads.factory = road('factory', [[yx, yz], F.w(-81, 75), [2195, 845], [2214, 822]], { grade: 0.08 });
  }
  return { roads, docks, sites: S };
}

// ---- paths the flatbed follows -----------------------------------------------------------------------------------
// a path: points [x, y | null, z] (null: on the ground there), its length, and a pose at any s
function mkPath(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
  const L = cum[cum.length - 1];
  function at(s, out = {}) {
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], t = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[2] + (b[2] - a[2]) * t;
    out.y = a[1] == null || b[1] == null ? null : a[1] + (b[1] - a[1]) * t;
    return out;
  }
  return { pts, cum, L, at };
}
// move a polyline d metres to the right of the way it runs (traffic keeps right)
function rightOf(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const ux = b[0] - a[0], uz = b[2] - a[2], l = Math.hypot(ux, uz) || 1;
    return [p[0] - uz / l * d, p[1], p[2] + ux / l * d];
  });
}
// a smooth curve from a pose to a pose (cubic Bezier), every 1.5 m
function bez(p0, d0, p3, d3, k0, k3) {
  const p1 = [p0[0] + d0[0] * k0, p0[1] + d0[1] * k0], p2 = [p3[0] - d3[0] * k3, p3[1] - d3[1] * k3];
  const n = Math.max(4, Math.round(Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) / 1.5)), out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], null, a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}
const tableSlice = (t, s0, s1, step = 3) => {
  const P = new THREE.Vector3(), out = [], n = Math.max(2, Math.ceil(Math.abs(s1 - s0) / step));
  for (let i = 0; i <= n; i++) { t.posAt(s0 + (s1 - s0) * i / n, P); out.push([P.x, P.y, P.z]); }
  return out;
};

// ---- building it all -----------------------------------------------------------------------------------------------
export function buildF1Delivery(scene, plan, env) {
  const { heightAt, addBlocker, addWalkable, tables, collection, toast } = env;
  const S = plan.sites, D = plan.docks;
  const root = new THREE.Group(); root.name = 'f1-delivery'; scene.add(root);
  // the roads, their crossings (crossings.js builds the gates and bells), and the road links
  const roadFx = {};
  for (const [k, p] of Object.entries(plan.roads)) {
    roadFx[k] = buildF1Road(root, p, { heightAt, addWalkable });
    for (const c of crossingSpotsFor(p)) env.crossingSpots.push(c);
  }
  const groundY = (x, z) => { const r = env.roadY ? env.roadY(x, z) : null; return r != null ? r : heightAt(x, z); };

  // ---- the docks: a concrete platform at the flat car's deck height beside the track, ramps down to the ground ----
  const DECK_H = 1.4;                     // the flat car's deck over the railhead
  const dockSurf = [];                    // { f, u0, u1, kind, top }
  function buildDock(f, { u0, u1, rampOut = false, rampBack = false }) {
    const top = f.y + DECK_H, parts = [];
    const yaw = Math.atan2(f.tx, f.tz), cv = 5.4, hw = 3.65;               // platform v 1.75..9.05
    const put = (u, v, w, h, d, y, color) => { const [x, z] = f.w(u, v); parts.push({ geo: B(w, h, d), color, x, y, z, ry: yaw }); };
    const g0 = (u, v) => { const [x, z] = f.w(u, v); return heightAt(x, z); };
    const lo = Math.min(g0(u0, cv), g0(u1, cv), g0((u0 + u1) / 2, cv)) - 0.6;
    put((u0 + u1) / 2, cv, 2 * hw, top - lo, u1 - u0, (top + lo) / 2, 0xb8b6b0);
    put((u0 + u1) / 2, 1.85, 0.2, 0.02, u1 - u0, top + 0.01, 0xf2c64b);      // yellow edge line
    for (let u = u0 + 2; u < u1; u += 6) put(u, cv + hw - 0.15, 0.18, 1.0, 0.18, top + 0.5, 0x2b2f34);   // bollards… railing posts
    put((u0 + u1) / 2, cv + hw - 0.15, 0.08, 0.06, u1 - u0, top + 1.0, 0xd8dadc);
    const [cx, cz] = f.w((u0 + u1) / 2, cv);
    addWalkable(cx, cz, yaw, hw, (u1 - u0) / 2, top);
    dockSurf.push({ f, kind: 'top', u0, u1, v0: 1.75, v1: cv + hw, top });
    if (rampOut) {
      // a broad ramp from the platform's outer edge down to the ground, across the dock's rear half
      const ru0 = u0, ru1 = u0 + 18, v0 = cv + hw, v1 = v0 + 9;
      for (let i = 0; i < 9; i++) {
        const va = v0 + i, ya = top - (top - g0((ru0 + ru1) / 2, v1)) * (i + 0.5) / 9;
        put((ru0 + ru1) / 2, va + 0.5, 1.02, Math.max(0.2, ya - lo), ru1 - ru0, (ya + lo) / 2, 0xaaa79f);
      }
      dockSurf.push({ f, kind: 'out', u0: ru0, u1: ru1, v0, v1, top });
    }
    if (rampBack) {
      const v0 = 1.75, v1 = cv + hw, ra = u0 - 15;
      for (let i = 0; i < 15; i++) {
        const ua = ra + i + 0.5, ya = g0(ra, cv) + (top - g0(ra, cv)) * (i + 0.5) / 15;
        put(ua, cv, 2 * hw, Math.max(0.2, ya - lo), 1.02, (ya + lo) / 2, 0xaaa79f);
      }
      dockSurf.push({ f, kind: 'back', u0: ra, u1: u0, v0, v1, top });
    }
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; root.add(m);
  }
  // the height of the flatbed's wheels at x, z: a dock if it is on one, else the road or ground
  function wheelY(x, z) {
    for (const d of dockSurf) {
      const dx = x - d.f.x, dz = z - d.f.z, u = dx * d.f.tx + dz * d.f.tz, v = dx * d.f.rx + dz * d.f.rz;
      if (u < d.u0 - 0.5 || u > d.u1 + 0.5 || v < d.v0 - 0.5 || v > d.v1 + 0.5) continue;
      if (d.kind === 'top') return d.top;
      const g = groundY(x, z);
      if (d.kind === 'out') return Math.max(g, d.top - (d.top - g) * Math.max(0, Math.min(1, (v - d.v0) / (d.v1 - d.v0))));
      if (d.kind === 'back') return Math.max(g, g + (d.top - g) * Math.max(0, Math.min(1, (u - d.u0) / (d.u1 - d.u0))));
    }
    return null;
  }
  buildDock(D.factory, { u0: -37, u1: 3, rampBack: true });
  for (const k of ['telluride', 'durango', 'aspen']) buildDock(D[k], { u0: -28, u1: 3, rampOut: true });

  // ---- the factory: a sawtooth hall beside the line, its loading door onto the dock, its yard door to the road ----
  const factory = (() => {
    const f = D.factory, [hx, hz] = f.w(-81, 25), yaw = Math.atan2(f.rx, f.rz), y = f.y - 0.4;
    // shed front (+z local) faces +v (the yard), its left (-x local) faces... the hall's u runs along the line
    const shed = buildShed({
      w: 58, d: 42, eave: 10, roof: 'sawtooth', teeth: 6, seed: 2004,
      doors: [{ side: 'front', at: 0, w: 7, h: 5.5, kind: 'roller' }, { side: 'right', at: f.side > 0 ? 13.5 : -13.5, w: 7, h: 5.5, kind: 'roller' }],
      windows: { sill: 6.8, h: 1.6 }, sign: { side: 'front', at: 14, y: 7, w: 16, h: 2.4, color: 0xb3121b },
      wall: 0xf1f1ee, trim: 0x2a2d31,
    });
    shed.group.position.set(hx, y, hz); shed.group.rotation.y = yaw;
    root.add(shed.group);
    addBlocker(hx, hz, yaw, 29.3, 21.3, y + 13);
    return { x: hx, z: hz, y, yaw };
  })();

  // ---- the homes ----
  const homes = {};
  for (const k of ['durango', 'telluride', 'aspen']) {
    const g = S.garages[k], y = g.y != null ? g.y : heightAt(g.x, g.z);
    homes[k] = buildDisplayGarage(root, { x: g.x, z: g.z, y, yaw: g.yaw, bays: HOMES[k].slots, name: k === 'aspen' ? "JACK'S LODGE · F1 GARAGE" : k === 'telluride' ? 'SKY MANSION · F1 GARAGE' : "JACK'S MANSION · F1 GARAGE" });
    homes[k].site = { ...g, y };
  }
  {
    const p = S.plaza, y = heightAt(p.x, p.z);
    homes.austin = buildGrandPrixPlaza(root, { x: p.x, z: p.z, y, yaw: p.yaw, w: p.w, d: p.d, n: HOMES.austin.slots });
    homes.austin.site = { ...p, y };
  }
  // Jack's Collection Mansion: the F1 Hall on the level top, reached by the car lift from Jack's road (f1lift.js)
  homes.vault = buildCarLiftHome(root, { toast });
  // the cars already delivered
  for (const c of collection.cars) { const h = homes[c.home], car = carById(c.id); if (h && car && c.slot < h.slots.length) h.setCar(c.slot, car); }

  // ---- the routes: the flatbed's road legs from the dock (or the factory yard) to the home ----
  const P = new THREE.Vector3();
  const roadPts = (k) => { const t = plan.roads[k].table; return tableSlice(t, 0, t.L, 3); };
  function garageArrival(home, slot, from, fromDir) {
    // in the garage's frame: come along the front 12 m out, stop past the bay, then back up to it
    const g = home.site, c = Math.cos(g.yaw), s = Math.sin(g.yaw), W = home.width;
    const toW = (u, v) => [g.x + u * c + v * s, g.z - u * s + v * c];
    const fr = g.from || -1, U = [-fr * c, fr * s], V = [s, c];          // U: the way it drives along the front
    const sl = home.slots[slot];
    const A = toW(fr * (W / 2 + 12), 13), E = toW(sl.u - fr * 15, 13), T = toW(sl.u, 7.2);
    const k = Math.hypot(A[0] - from[0], A[1] - from[1]) * 0.45;
    const fwd = [...bez(from, fromDir, A, U, k, k), ...bez(A, U, E, U, 4, 4).slice(1)];
    const back = bez(E, [-U[0], -U[1]], T, [-V[0], -V[1]], 7, 6);
    return { fwd, back, T, faceDir: V };
  }
  function routeFor(home, slot) {
    const legs = [];
    const lane = (pts, d = 1.8) => rightOf(pts, d);
    if (home === 'austin') {
      // out of the yard door, the yard road to the airport road, along it to Austin, west on 720th street to the plaza
      const f = D.factory, [ix, iz] = f.w(-81, 30), [ox, oz] = f.w(-81, 52);
      legs.push({ pts: [[ix, null, iz], [ox, null, oz]], vmax: 4, start: true });
      legs.push({ pts: lane(roadPts('factory')), vmax: 12 });
      const AR = AIRPORT_ROAD.slice(0, 4).reverse().map(([x, z]) => [x, null, z]);
      const ar = rightOf(AR, RIGHT_LANE);   // the right-hand lane of the divided Airport Boulevard
      ar[0] = [2214 - 3, null, 822 + 3];
      legs.push({ pts: ar, vmax: 13 });
      const p = S.plaza;
      legs.push({ pts: [[2116, null, 717.5], [2080, null, 717.5], [p.curb[0] - 12, null, p.curb[1]]], vmax: 9 });
      return { legs, plaza: true };
    }
    const d = D[home];
    // off the flat car: back down the dock, then forward down the side ramp onto the road
    const f = d, at = (u, v) => { const [x, z] = f.w(u, v); return [x, z]; };
    const T0 = at(0, 0), R0 = at(-20, 5.4), O0 = at(-9, 19);
    legs.push({ pts: bez(T0, [-f.tx, -f.tz], R0, [-f.tx, -f.tz], 6, 6), vmax: 2.2, rev: true, unload: true });
    legs.push({ pts: bez(R0, [f.tx, f.tz], O0, [f.rx, f.rz], 7, 6), vmax: 3 });
    if (home === 'aspen') legs.push({ pts: lane(roadPts('aspen')), vmax: 11 });
    if (home === 'telluride') legs.push({ pts: lane(roadPts('telluride')), vmax: 11 });
    if (home === 'durango' || home === 'vault') {
      const m = env.mtnRoad, j = env.jackRoad;
      legs.push({ pts: lane(roadPts('durangoLink')), vmax: 6 });
      const s0 = m.closestS(plan.roads.durangoLink.pts.at(-1)[0], plan.roads.durangoLink.pts.at(-1)[2]);
      legs.push({ pts: lane(tableSlice(m, s0, m.L, 4), 2), vmax: 14 });
      legs.push({ pts: lane(roadPts('durangoMain')), vmax: 8 });
      // (to the car lift: up Jack's road only until 35 m short of the lift, then along its front and back up to it)
      let sEnd = j.length;
      if (home === 'vault') { let bd = Infinity; for (let s = 0; s <= j.length; s += 2) { const q = j.frameAt(s), d = Math.hypot(q.x - LIFT.road.x, q.z - LIFT.road.z); if (d < bd) { bd = d; sEnd = s; } } sEnd = Math.max(0, sEnd - 35); }
      const jp = []; for (let s = 0; s <= sEnd; s += 4) { const q = j.frameAt(s); jp.push([q.x, q.y, q.z]); }
      legs.push({ pts: lane(jp), vmax: 11 });
    }
    return { legs };
  }

  // ---- the vehicles ----
  const tt = buildTowTruck({});
  tt.group.rotation.order = 'YXZ';
  tt.group.visible = false;
  scene.add(tt.group);
  const ride = {
    name: 'Grand Prix Collection flatbed', emoji: '🚚', board: { x: 0, z: 0 }, mounts: [tt.group], camDist: 14,
    seat: tt.seat, eye: null,
  };
  let cargo = null;                       // the race car on the deck
  function loadCargo(car) {
    if (cargo) { cargo.parent && cargo.parent.remove(cargo); cargo = null; }
    if (!car) return;
    cargo = buildF1Car({ ...car.build, wheels: 'fixed' });
    cargo.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    tt.mount.add(cargo);
  }

  // ---- one delivery at a time ----
  const queue = [];
  let job = null, train = null, time = 0;
  function makeTrain(table, sCenter) {
    const loco = buildRoadDiesel({ length: 18, bogieSpacing: 11.5, color: 0xb3121b, accent: 0xf2c64b, number: '2004', axles: 6, cab: 'wide' });
    const flat = buildFlatCar({ deck: 0x3a3d42, length: 14.6, bogieSpacing: 10 });
    const cars = [loco, flat];
    const t = env.spawnTrain('Grand Prix Collection Express', table, cars, 0, { maxSpeed: 40 });
    // the flat car's centre on sCenter
    const off = t.carOffsets && t.carOffsets[1] != null ? t.carOffsets[1] + (flat.length || 14.6) / 2 : (loco.length || 18) + 1 + 7.3;
    t.sFront = wrap(sCenter + off, table.L); t.place();
    return { t, loco, flat, off, deckY: flat.topY || DECK_H };
  }
  function start(o) {
    const car = carById(o.id);
    const r = routeFor(o.home, o.slot);
    job = { o, car, route: r, phase: 'load', leg: 0, s: 0, v: 0, t: 0, deck: 0 };
    loadCargo(car);
    tt.setDeck(0);
    tt.group.visible = true;
    if (o.home === 'austin') { job.phase = 'road'; job.leg = 0; }
    else {
      const f = D.factory;
      train = makeTrain(tables[S.factory.table], S.factory.s);
      // into the hall, up the ramp at the back of the dock, along it, onto the flat car
      const H0 = f.w(-70, 7.5), H1 = f.w(-40, 7.5), R = f.w(-24, 7.5), C = f.w(0, 0);
      const load = [...bez(H0, [f.tx, f.tz], H1, [f.tx, f.tz], 8, 8), ...bez(H1, [f.tx, f.tz], R, [f.tx, f.tz], 5, 5).slice(1), ...bez(R, [f.tx, f.tz], C, [f.tx, f.tz], 9, 9).slice(1)];
      job.loadPath = mkPath(load);
    }
    poseAtStart();
  }
  function poseAtStart() {
    if (job.loadPath) placeOnPath(job.loadPath, 0, false);
    else placeOnPath(mkPath(job.route.legs[0].pts), 0, false);
  }
  const _a = {}, _b = {};
  function placeOnPath(path, s, rev) {
    path.at(s, _a); path.at(s + (rev ? -2.5 : 2.5), _b);
    const fx = (_b.x - _a.x) * (rev ? -1 : 1), fz = (_b.z - _a.z) * (rev ? -1 : 1);
    const yaw = Math.atan2(fx, fz);
    const y = wheelYAt(_a), yF = wheelYAt({ x: _a.x + Math.sin(yaw) * 2.5, z: _a.z + Math.cos(yaw) * 2.5, y: null }), yR = wheelYAt({ x: _a.x - Math.sin(yaw) * 2.5, z: _a.z - Math.cos(yaw) * 2.5, y: null });
    tt.group.position.set(_a.x, y, _a.z);
    tt.group.rotation.set(-Math.atan2(yF - yR, 5), yaw, 0);
  }
  function wheelYAt(p) {
    if (train && !train.free && job) {
      // on the flat car?
      const fp = train.flat.group.position, dx = p.x - fp.x, dz = p.z - fp.z;
      if (dx * dx + dz * dz < 7.6 * 7.6) { train.flat.group.getWorldPosition(P); return P.y + train.deckY; }
    }
    const w = wheelY(p.x, p.z);
    if (w != null) return w;
    return p.y != null ? p.y : groundY(p.x, p.z);
  }
  function rideToFlat() {
    const g = train.flat.group;
    g.updateMatrixWorld();
    P.set(0, train.deckY, 0); g.localToWorld(P);
    tt.group.position.copy(P);
    const e = new THREE.Euler().setFromQuaternion(g.quaternion, 'YXZ');
    tt.group.rotation.set(e.x, e.y, 0);
  }
  // is a level crossing just ahead closed?
  function crossingClosedAhead(x, z, hx, hz) {
    for (const c of env.crossingSpots) {
      if (!c.active) continue;
      const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz);
      if (d > 26 || d < 4) continue;
      if ((dx * hx + dz * hz) / d > 0.5) return true;
    }
    return false;
  }

  function finishDrop() {
    const o = job.o;
    collection.deliver(o.n);
    const h = homes[o.home];
    h.setCar(o.slot, job.car);
    if (h.openDoor) h.openDoor(o.slot, false);
    toast(`🏁 Delivered! Your ${job.car.name} is on show at ${HOMES[o.home].name}${o.home === 'austin' ? '' : `, bay ${o.slot + 1}`}.`, 7000);
    if (env.onDelivered) env.onDelivered(o, job.car);
  }

  function update(dt, px, pz) {
    time += dt;
    for (const h of Object.values(homes)) h.update(dt, px, pz);
    if (train && (!job || train.free)) {
      // the empty train runs on and is taken off the line once it is out of the way
      trainDrive(dt, null);
      if (!train) return;
      train.life = (train.life || 0) + dt;
      const lp = train.loco.group.position;
      if (train.life > 70 && (lp.x - px) ** 2 + (lp.z - pz) ** 2 > 700 * 700) { env.removeTrain(train.t); train = null; }
      else if (train.life > 400) { env.removeTrain(train.t); train = null; }
    }
    if (!job) {
      if (queue.length && !train) start(queue.shift());
      return;
    }
    const riding = env.isRiding && env.isRiding(ride);
    job.t += dt;
    const L0 = job.route.legs;
    if (job.phase === 'load') {
      // load: drive into the dock and onto the flat car, then tie down
      const p = job.loadPath;
      job.s = Math.min(p.L, job.s + dt * 2.6);
      placeOnPath(p, job.s, false);
      if (job.s >= p.L) { job.phase = 'tie'; job.t = 0; }
    } else if (job.phase === 'tie') {
      rideToFlat();
      if (job.t > 6) {
        job.phase = 'rail'; job.t = 0;
        const d = S.docks[job.o.home];
        job.stopTable = tables[d.table]; job.stopS = d.s; job.via = d.via;
        if (riding) toast('🚂 The Grand Prix Collection Express is away. Sit back — about ten minutes to your door.', 6000);
      }
    } else if (job.phase === 'rail') {
      const arrived = trainDrive(dt, job);
      rideToFlat();
      if (arrived) { job.phase = 'road'; job.leg = 0; job.s = 0; job.t = 0; job.v = 0; }
    } else if (job.phase === 'road') {
      const leg = L0[job.leg];
      if (!leg.path) leg.path = mkPath(leg.pts);
      const path = leg.path;
      _a.x = tt.group.position.x; _a.z = tt.group.position.z;
      const hx = Math.sin(tt.group.rotation.y) * (leg.rev ? -1 : 1), hz = Math.cos(tt.group.rotation.y) * (leg.rev ? -1 : 1);
      const closed = !leg.rev && crossingClosedAhead(_a.x, _a.z, hx, hz);
      // slow for bends: how much the way turns over the next 20 m
      path.at(job.s, _a); path.at(job.s + 10, _b); const ax = _b.x - _a.x, az = _b.z - _a.z; path.at(job.s + 20, _a);
      const bx = _a.x - _b.x, bz = _a.z - _b.z, turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
      const vBend = turn > 0.05 ? Math.max(3, 10 * 0.5 / turn) : 99;
      const vEnd = Math.sqrt(2 * 1.5 * Math.max(0, path.L - job.s)) + (job.leg < L0.length - 1 && !L0[job.leg + 1].rev && !leg.rev ? 4 : 0.4);
      const target = closed ? 0 : Math.min(leg.vmax, vBend, vEnd);
      job.v += Math.max(-3, Math.min(1.2, target - job.v)) * dt;
      job.v = Math.max(0, job.v);
      job.s = Math.min(path.L, job.s + job.v * dt);
      placeOnPath(path, job.s, !!leg.rev);
      if (job.s >= path.L - 0.05) {
        const done = leg;
        job.leg++; job.s = 0;
        if (done.unload && train) train.free = true;            // off the flat car: the train can go
        if (done.last) { job.phase = 'drop'; job.t = 0; job.v = 0; }
        else if (job.leg >= L0.length) {
          if (job.route.plaza) { job.phase = 'drop'; job.t = 0; job.v = 0; }
          else {
            // at the garage: along the front, then back up to the bay
            const home = homes[job.o.home], end = tt.group.position, dir = [Math.sin(tt.group.rotation.y), Math.cos(tt.group.rotation.y)];
            const a = garageArrival(home, job.o.slot, [end.x, end.z], dir);
            L0.push({ pts: a.fwd, vmax: 5 }, { pts: a.back, vmax: 1.8, rev: true, last: true });
          }
        }
      }
    } else if (job.phase === 'drop') {
      // the deck slides back and tips, the car rolls off into its bay (or onto its turntable), the deck comes home
      const home = homes[job.o.home];
      if (home.openDoor) home.openDoor(job.o.slot, true);
      if (job.t < 5) tt.setDeck(job.t / 5);
      else if (job.t < 13) {
        if (!job.rolling) {
          job.rolling = true;
          tt.mount.updateMatrixWorld(); tt.mount.getWorldPosition(P);
          cargo.removeFromParent(); root.add(cargo);
          job.rollFrom = P.clone(); job.rollYaw = tt.group.rotation.y;
        }
        const sl = home.slots[job.o.slot], k = (job.t - 5) / 8, e = k * k * (3 - 2 * k);
        cargo.position.set(job.rollFrom.x + (sl.x - job.rollFrom.x) * e, job.rollFrom.y + (sl.y - job.rollFrom.y) * e, job.rollFrom.z + (sl.z - job.rollFrom.z) * e);
        let dy = sl.yaw - job.rollYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        cargo.rotation.set(0, job.rollYaw + dy * e, 0);
      } else if (job.t < 18) {
        if (cargo) { root.remove(cargo); cargo = null; finishDrop(); }
        tt.setDeck(1 - (job.t - 13) / 5);
      } else {
        tt.setDeck(0);
        const done = job;
        job = null;
        if (riding) {
          ride.board.x = tt.group.position.x + Math.cos(tt.group.rotation.y) * 3; ride.board.z = tt.group.position.z - Math.sin(tt.group.rotation.y) * 3;
          ride.board.y = null;
          env.exitRide();
        }
        tt.group.visible = false;
        void done;
      }
    }
    // keep the hop-off spot beside the cab
    ride.board.x = tt.group.position.x + Math.cos(tt.group.rotation.y) * 3;
    ride.board.z = tt.group.position.z - Math.sin(tt.group.rotation.y) * 3 - 2;
    ride.board.y = null;
  }

  // the train: up to speed, keep its distance, stop with the flat car at the dock (switch tables where it must)
  function trainDrive(dt, j) {
    const t = train.t;
    let target = 40, dist = Infinity;
    if (j) {
      if (j.via != null && t.track !== j.stopTable) {
        // onto the south line where it leaves houston2 (the two share s up to there)
        const ahead = wrap(j.via - t.sFront, t.track.L);
        if (ahead > t.track.L / 2 || ahead < 1) { t.track = j.stopTable; t.place(); }
        dist = Infinity;
      }
      if (t.track === j.stopTable) dist = wrap(j.stopS + train.off - t.sFront, t.track.L);
      else if (j.via == null) dist = wrap(j.stopS + train.off - t.sFront, t.track.L);
      if (dist > t.track.L - 50) dist = 0;
      target = Math.min(target, Math.sqrt(2 * 0.9 * Math.max(0, dist - 0.3)));
    }
    if (env.followCap) target = Math.min(target, env.followCap(t));
    if (j && j.phase === 'tie') target = 0;
    const a = Math.max(-1.2, Math.min(0.6, (target - t.v) * 0.7));
    t.v = Math.max(0, Math.min(40, t.v + a * dt));
    if (j && dist < 0.4 && t.v < 0.6) { t.v = 0; t.place(); return true; }
    t.update(dt);
    return false;
  }

  function order(o, rideAlong) {
    queue.push(o);
    if (!job && !train) start(queue.shift());
    return { rideAlong };
  }
  // ride along: you are taken to the factory floor and climb into the cab
  function rideAlongNow() {
    if (!job) return false;
    env.boardRide(ride);
    return true;
  }
  return {
    homes, factory, ride, truck: tt, roads: plan.roads, docks: D,
    order, rideAlongNow, update,
    get job() { return job; }, get queue() { return queue; }, get train() { return train; },
    amenities(px, pz) {
      const out = [];
      for (const h of Object.values(homes)) {
        const s = h.site;
        if ((px - s.x) ** 2 + (pz - s.z) ** 2 < 120 * 120) out.push(...h.amenities(px, pz));
      }
      if (job && !(env.isRiding && env.isRiding(ride))) {
        const p = tt.group.position;
        out.push({ x: p.x, z: p.z, y: p.y, r: 6, label: '🚚 Press E — ride along in the flatbed', use: (ctx) => ctx.boardRide(ride) });
      }
      return out;
    },
    info() { return { job: job && { phase: job.phase, leg: job.leg, of: job.route.legs.length, s: Math.round(job.s), v: +job.v.toFixed(1), home: job.o.home, car: job.o.id }, queue: queue.length, train: train && { s: Math.round(train.t.sFront), v: +train.t.v.toFixed(1), table: train.t.track.name } }; },
    // tests: jump straight to the end of a delivery
    finishNow() { let g = 0; while (job && job.phase !== 'drop' && g++ < 200) { if (job.phase === 'rail' || job.phase === 'tie' || job.phase === 'load') { job.phase = 'road'; job.leg = 0; job.s = 0; if (train) train.free = true; } else { const l = job.route.legs[job.leg]; if (l) { if (!l.path) l.path = mkPath(l.pts); job.s = l.path.L; } update(0.016, 0, 0); } } },
  };
}
