// deliverycenters.js — the DELIVERY CENTERS outside Austin, Houston, San Antonio and Las Vegas (the owner, 11 Dec 2026).
//
// A thing flown in from another country lands at a cargo airport (cargoairports.js), goes through its cargo hall and comes
// here by truck; a van in the carrier's colours takes it on to the door. Each center (route.js DELIVERY_CENTERS) stands
// beside a road of the network on its own levelled yard, in its own frame: u across (the road is at u = 58, so +u is the
// way out to the road), z along the road.
//
//     u  -36..-8   the sorting hall (60 m x 28 m): six van doors on its front, three truck docks on its +z end
//        -8..0     the van bays in front of the doors (vans parked nose out)
//        6..10     the lane the vans drive out and in along, to the gate at z -46
//        18..26    the van park (a row of vans nose to the lane)
//        z 4..58   the truck yard: trucks come in at the gate at z 50, go past their dock and back onto it
//
// Everything that moves is timed by cargorules.js (centerTrucksAt, centerVansAt) on the supply chain's clock, and drives
// on along the real roads to a junction far away (roadleg.js farLeg), so nothing pops up or vanishes next to you.
//
//   createDeliveryCenters({ scene, now, toast }) -> { list, byId, update(dt, px, pz), near(x, z), teleports(), teleport(name, spawn), state(id), checkClear() }
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { DELIVERY_CENTERS } from './route.js';
import { buildShed } from './gfx/shed.js';
import { buildSemi } from './gfx/semitruck.js';
import { buildCarrierVan } from './gfx/carriervan.js';
import { addLamp } from './gfx/nightlights.js';
import { sign } from './terminal.js';
import { makePath } from './baggage.js';
import { farLeg, legHeights, legY } from './roadleg.js';
import { RIGS, RIG_OF } from './cargoairports.js';
import * as R from './cargorules.js';
import { fmtHour } from './supplychain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const SEC = R.SEC_PER_HOUR;
const ASPHALT = 0x3a3c42, WHITE = 0xeeeeea, YELLOW = 0xe7c63e, STEEL = 0x7a8087, DARK = 0x2b2f36;
const NEAR = 1500;
const HALL = { u0: -36, u1: -8, z0: -56, z1: 4 };
const VAN_DOORS = [-50, -40, -30, -20, -10, 0];          // z of the six van doors
const OUT_DOOR = -10, IN_DOOR = -30;                       // the doors the moving vans use (no parked van there)
const DOCK_U = [-22, -16, -10];                            // the three truck docks on the hall's +z end
const KING_Z = HALL.z1 + 1.5 + 15.15;                      // a docked trailer's kingpin
const GATE_T = 50, GATE_V = -46;                           // z of the truck gate and the van gate (at u 38)
const PARK = Array.from({ length: 11 }, (_, k) => -34 + k * 3.3);   // z of the van park's bays (u 22)

function frame(C) {
  const c = Math.cos(C.yaw), s = Math.sin(C.yaw), f = C.f;
  // (u, z) -> world: local x = f * u
  const W = (u, z) => [C.x + f * u * c + z * s, C.z - f * u * s + z * c];
  return { W, f, fo: [f * c, -f * s] };                    // fo: the way out to the road (world)
}

function buildCenter(scene, C, env, pools) {
  const { W, f, fo } = frame(C);
  const root = new THREE.Group(); root.position.set(C.x, C.y, C.z); root.rotation.y = C.yaw; scene.add(root);
  if (f < 0) root.scale.x = -1;                            // (u is local x * f: mirror the root so the model can be laid out in u)
  const foot = [];
  // ---- the yard ----
  const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y, z, ...r });
  const slab = (u0, u1, z0, z1, color, y = 0.06) => add(B(u1 - u0, 0.3, z1 - z0), color, (u0 + u1) / 2, y - 0.15, (z0 + z1) / 2);
  const line = (u0, z0, u1, z1, color = WHITE, w = 0.15) => { const len = Math.hypot(u1 - u0, z1 - z0); add(B(w, 0.03, len), color, (u0 + u1) / 2, 0.075, (z0 + z1) / 2, { ry: Math.atan2(u1 - u0, z1 - z0) }); };
  slab(-42, 38, -60, 60, ASPHALT);
  slab(38, 51, GATE_T - 7, GATE_T + 7, ASPHALT, 0.05); slab(38, 51, GATE_V - 6, GATE_V + 6, ASPHALT, 0.05);    // the two drives out to the road
  for (const z of PARK) line(17, z - 1.65, 27, z - 1.65);
  line(17, PARK[PARK.length - 1] + 1.65, 27, PARK[PARK.length - 1] + 1.65);
  for (const z of VAN_DOORS) { line(-8, z - 1.9, 0, z - 1.9, YELLOW); line(-8, z + 1.9, 0, z + 1.9, YELLOW); }
  for (const u of DOCK_U) { line(u - 1.6, HALL.z1, u - 1.6, HALL.z1 + 18, YELLOW); line(u + 1.6, HALL.z1, u + 1.6, HALL.z1 + 18, YELLOW); }
  for (let z = -56; z < 40; z += 8) line(8, z, 8, z + 4, WHITE, 0.15);                      // the van lane's centre line
  // the fence along the back and the ends, lamp posts
  for (let z = -60; z <= 60; z += 3) add(CY(0.04, 0.04, 2.2, 6), STEEL, -42, 1.1, z);
  add(B(0.03, 2.0, 120), 0x9aa0a6, -42, 1.1, 0);
  for (const z of [-60, 60]) { for (let u = -42; u <= 36; u += 3) add(CY(0.04, 0.04, 2.2, 6), STEEL, u, 1.1, z); add(B(78, 2.0, 0.03), 0x9aa0a6, -3, 1.1, z); }
  const LAMPS = [[3, -54], [3, -20], [3, 14], [30, -40], [30, 0], [14, 40], [-14, 40], [30, 54]];
  for (const [u, z] of LAMPS) { add(CY(0.12, 0.18, 10, 10), STEEL, u, 5, z); add(B(1.6, 0.3, 0.7), DARK, u, 10.1, z); add(B(1.4, 0.06, 0.5), 0xfff6d8, u, 9.92, z); }
  const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.receiveShadow = true; root.add(m);
  for (const [u, z] of LAMPS) { const [x, wz] = W(u, z); addLamp(x, C.y + 9.9, wz, { radius: 22, power: 1.2, color: 0xfff1d0, ground: C.y }); addBlocker(x, wz, C.yaw, 0.25, 0.25, C.y + 10); }
  { const [x, z] = W(-2, 0); addWalkable(x, z, C.yaw, 40, 60, C.y + 0.06); }
  // ---- the sorting hall ----
  const hw = HALL.z1 - HALL.z0, hd = HALL.u1 - HALL.u0, hu = (HALL.u0 + HALL.u1) / 2, hz = (HALL.z0 + HALL.z1) / 2;
  const doors = [];
  // the hall is built with its front (+z of the shed) facing +u: shed x runs along -z, shed z along +u
  for (const z of VAN_DOORS) doors.push({ side: 'front', at: -(z - hz), w: 3.6, h: 4.2, kind: 'roller' });
  for (const u of DOCK_U) doors.push({ side: 'left', at: u - hu, w: 3.0, h: 3.0, kind: 'dock' });
  doors.push({ side: 'right', at: 6, w: 2.4, h: 2.4, kind: 'glass' });
  const S = buildShed({ w: hw, d: hd, eave: 9, roof: 'flat', wall: 0xe8e9ec, trim: 0xd40511, doors, windows: { sill: 6.2, h: 1.6 }, seed: 61 + DELIVERY_CENTERS.indexOf(C) });
  S.group.position.set(hu, 0, hz); S.group.rotation.y = HALF; root.add(S.group);
  // the names: the center's on the front, the carriers' under it
  const nameSign = (txt, bg, fg, w, h, u, y, z) => { const s = sign(root, txt, bg, fg, w, h, u, y, z, HALF, { lit: true }); if (s && f < 0) s.scale.x = -1; return s; };
  nameSign(C.name.toUpperCase(), '#1b1d22', '#ffffff', 34, 2.6, HALL.u1 + 0.35, 7.4, hz);
  nameSign('Express Shipping', '#ffcc00', '#d40511', 7, 1.6, HALL.u1 + 0.35, 5.2, hz - 14);
  nameSign('Fast Express', '#4d148c', '#ffffff', 7, 1.6, HALL.u1 + 0.35, 5.2, hz);
  nameSign('GOFO', '#00a34a', '#ffffff', 7, 1.6, HALL.u1 + 0.35, 5.2, hz + 14);
  { const [x, z] = W(hu, hz); addBlocker(x, z, C.yaw, hd / 2 + 0.3, hw / 2 + 0.3, C.y + 9.4); }
  foot.push(['hall', HALL.u0, HALL.z0, HALL.u1, HALL.z1]);
  // ---- the parked vans: at the van doors (not the two the moving vans use) and in the van park ----
  const parked = [];
  VAN_DOORS.forEach((z, i) => { if (z !== OUT_DOOR && z !== IN_DOOR) parked.push([-4.6, z, HALF, ['dhl', 'fedex', 'dhl', 'gofo'][i % 4]]); });
  PARK.forEach((z, i) => parked.push([22, z, -HALF, ['dhl', 'dhl', 'fedex', 'gofo', 'dhl'][i % 5]]));
  for (const [u, z, h, car] of parked) { const v = pools.parkedVan(car); v.position.set(u, 0, z); v.rotation.y = h; if (f < 0) v.scale.x = -1; root.add(v); }    // (un-mirrored, so the names read)
  { const [x, z] = W(22, (PARK[0] + PARK[PARK.length - 1]) / 2); addBlocker(x, z, C.yaw, 2.9, (PARK[PARK.length - 1] - PARK[0]) / 2 + 1.2, C.y + 2.8); }
  for (const z of VAN_DOORS) if (z !== OUT_DOOR && z !== IN_DOOR) { const [x, wz] = W(-4.6, z); addBlocker(x, wz, C.yaw, 2.8, 1.1, C.y + 2.8); }
  foot.push(['van park', 19, PARK[0] - 1.6, 25, PARK[PARK.length - 1] + 1.6]);

  // ---- the ways ----
  const Y = (u, z) => { const [x, wz] = W(u, z); return { x, z: wz, y: C.y, hide: false }; };
  const ypath = (wp) => makePath(wp).P.map(([u, z]) => Y(u, z));
  const legCache = new Map();
  function legs(gz) {
    if (legCache.has(gz)) return legCache.get(gz);
    const [gx, gzw] = W(44, gz);
    const mk = (Pt) => { if (!Pt || Pt.L < 30) return null; const H = legHeights(Pt), pts = []; for (let i = 0; i < Pt.n; i++) { const y = legY(H, Pt.s[i]); pts.push({ x: Pt.xs[i], z: Pt.zs[i], y: y === y ? y : C.y, hide: Pt.hide[i] }); } return pts; };
    let inP = null, outP = null;
    try { inP = mk(farLeg({ x: gx, z: gzw, fx: -fo[0], fz: -fo[1] }, 'in')); outP = mk(farLeg({ x: gx, z: gzw, fx: fo[0], fz: fo[1] }, 'out')); } catch (e) { /* no roads */ }
    const straight = (sgn) => [0, 1].map((k) => { const d = 300 * (sgn > 0 ? k : 1 - k); return { x: gx + fo[0] * d, z: gzw + fo[1] * d, y: C.y, hide: false }; });
    const out = { inPts: inP || straight(-1), outPts: outP || straight(1) };
    legCache.set(gz, out); return out;
  }
  const truckWays = new Map();
  function truckWay(dock) {
    if (truckWays.has(dock)) return truckWays.get(dock);
    const u = DOCK_U[dock], Lg = legs(GATE_T), past = u - 12;
    const rv = ypath([{ x: u, z: KING_Z }, { x: u, z: GATE_T, r: 10 }, { x: past, z: GATE_T }]);
    const fwd = ypath([{ x: 40, z: GATE_T }, { x: past, z: GATE_T }]);
    const out = ypath([{ x: u, z: KING_Z }, { x: u, z: GATE_T, r: 10 }, { x: 40, z: GATE_T }]);
    const P = { fwdIn: poly([...Lg.inPts, ...fwd]), rev: poly(rv), out: poly([...out, ...Lg.outPts]) };
    truckWays.set(dock, P); return P;
  }
  let vanWays = null;
  function vanWay() {
    if (vanWays) return vanWays;
    const Lg = legs(GATE_V);
    const out = ypath([{ x: -14, z: OUT_DOOR }, { x: 7, z: OUT_DOOR, r: 5 }, { x: 7, z: GATE_V, r: 6 }, { x: 40, z: GATE_V }]);
    const inn = ypath([{ x: 40, z: GATE_V + 3.5 }, { x: 10, z: GATE_V + 3.5, r: 5 }, { x: 10, z: IN_DOOR, r: 5 }, { x: -14, z: IN_DOOR }]);
    vanWays = { out: poly([...out, ...Lg.outPts]), in: poly([...Lg.inPts, ...inn]) };
    return vanWays;
  }

  // ---- alive ----
  const trucks = new Map(), vans = new Map(), _o = {};
  function update(dt, T, px, pz) {
    const near = Math.hypot(px - C.x, pz - C.z) < NEAR;
    if (!near) { for (const [k, r] of trucks) { pools.releaseRig(r); trucks.delete(k); } for (const [k, v] of vans) { pools.releaseVan(v); vans.delete(k); } return; }
    const seen = new Set();
    for (const t of R.centerTrucksAt(C.id, T)) {
      const key = t.dock + ':' + t.m; seen.add(key);
      let rig = trucks.get(key); if (!rig) { rig = pools.rig(RIG_OF(t.carrier, t.dock + t.m), scene); trucks.set(key, rig); }
      const Pp = truckWay(t.dock), secs = t.phase === 'in' ? R.CENTER_TRUCK.arrive * SEC : R.CENTER_TRUCK.leave * SEC;
      let path, s;
      if (t.phase === 'in') {
        const tRev = Pp.rev.L / 2.2 + 3, tF = secs - tRev, ts = t.k * secs;
        if (ts < tF) { path = Pp.fwdIn; s = path.L * ease(ts / tF); } else { path = Pp.rev; s = path.L * (1 - ease((ts - tF) / tRev)); }
      } else if (t.phase === 'dock') { path = Pp.rev; s = 0; } else { path = Pp.out; s = path.L * ease(t.k); }
      rig.r.place((q) => { path.at(q, _o); return { x: _o.x, y: _o.y, z: _o.z }; }, s);
      path.at(s, _o); rig.r.group.visible = !_o.hide;
    }
    for (const [k, r] of trucks) if (!seen.has(k)) { pools.releaseRig(r); trucks.delete(k); }
    const vseen = new Set(), VW = vanWay();
    for (const v of R.centerVansAt(C.id, T)) {
      const key = v.dir + v.n; vseen.add(key);
      let van = vans.get(key); if (!van) { van = pools.van(v.carrier, scene); vans.set(key, van); }
      const path = VW[v.dir], s = path.L * ease(v.k);
      path.at(s, _o); const x = _o.x, y = _o.y, z = _o.z, hide = _o.hide;
      path.at(s + 2.5, _o);
      van.g.position.set(x, y, z); van.g.rotation.set(0, 0, 0); van.g.rotation.y = Math.atan2(_o.x - x, _o.z - z);
      van.g.visible = !hide;
    }
    for (const [k, v] of vans) if (!vseen.has(k)) { pools.releaseVan(v); vans.delete(k); }
  }
  // the board by the gate: the trucks expected, the vans out
  const boardWords = (T) => {
    const tr = R.centerTrucksAt(C.id, T), docked = tr.filter((t) => t.phase === 'dock').length;
    const runs = []; for (let d = 0; d < R.CENTER_DOCKS; d++) for (const m of [Math.floor(T / R.CENTER_TRUCK.cycle), Math.floor(T / R.CENTER_TRUCK.cycle) + 1]) runs.push(R.centerTruckRun(C.id, d, m));
    const next = runs.filter((r) => r.comeIn > T).sort((a, b) => a.comeIn - b.comeIn)[0];
    return `📦 ${C.name} · ${fmtHour(T)}. ${docked} truck${docked === 1 ? '' : 's'} at the docks being unloaded.${next ? ` Next truck in from the ${R.airportName(next.from)} at ${fmtHour(next.docked)}.` : ''} Things flown in from other countries are sorted here and go out on Express Shipping, Fast Express and GOFO vans: one leaves about every three minutes.`;
  };
  const [bx, bz] = toBoard(W);
  const amenities = [{ x: bx, z: bz, y: C.y, r: 4, kind: 'board', label: `📦 Press E — the ${C.name}`, use: () => env.toast && env.toast(boardWords(env.now()), 10000) }];
  const [sx, sz] = W(30, -50);
  return { C, root, foot, update, amenities, place: { name: C.name, x: sx, z: sz }, trucks, vans, truckWay, vanWay, boardWords };
}
function toBoard(W) { return W(34, GATE_T - 10); }

// a polyline with heights; at(s) runs straight on past either end
function poly(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const L = cum[cum.length - 1];
  const at = (s, out = {}) => {
    let i; if (s <= 0) i = 0; else if (s >= L) i = pts.length - 2; else { let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } i = lo; }
    const a = pts[i], b = pts[i + 1], f = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
    out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.y = a.y + (b.y - a.y) * f; out.hide = !!(a.hide && b.hide) || !!(a.hide && f < 1);
    return out;
  };
  return { pts, cum, L, at };
}

function makePools() {
  const freeRigs = new Map(), freeVans = new Map(), parkedSrc = new Map();
  return {
    rig(kind, parent) {
      const list = freeRigs.get(kind) || []; let r = list.pop();
      if (!r) { const s = buildSemi({ ...RIGS[kind], lod: true }); s.group.__noCull = true; r = { kind, r: s }; }
      parent.add(r.r.group); r.r.group.visible = true; return r;
    },
    releaseRig(r) { if (r.r.group.parent) r.r.group.parent.remove(r.r.group); if (!freeRigs.has(r.kind)) freeRigs.set(r.kind, []); freeRigs.get(r.kind).push(r); },
    van(carrier, parent) {
      const list = freeVans.get(carrier) || []; let v = list.pop();
      if (!v) { const g = buildCarrierVan(carrier); g.__noCull = true; v = { carrier, g }; }
      parent.add(v.g); v.g.visible = true; return v;
    },
    releaseVan(v) { if (v.g.parent) v.g.parent.remove(v.g); if (!freeVans.has(v.carrier)) freeVans.set(v.carrier, []); freeVans.get(v.carrier).push(v); },
    parkedVan(carrier) { if (!parkedSrc.has(carrier)) parkedSrc.set(carrier, buildCarrierVan(carrier, { fixed: true })); return parkedSrc.get(carrier).clone(true); },
  };
}

export function createDeliveryCenters(env) {
  const pools = makePools();
  const list = DELIVERY_CENTERS.map((C) => buildCenter(env.scene, C, env, pools)), byId = Object.fromEntries(list.map((c) => [c.C.id, c]));
  const update = (dt, px, pz) => { const T = env.now(); for (const c of list) c.update(dt, T, px, pz); };
  const near = (x, z) => { const out = []; for (const c of list) if (Math.hypot(x - c.C.x, z - c.C.z) < 300) out.push(...c.amenities); return out; };
  const teleports = () => list.map((c) => ({ name: c.place.name, state: '📦 Express Shipping · Fast Express · GOFO vans' }));
  const teleport = (name, spawn) => { const c = list.find((q) => q.place.name === name); if (!c) return false; spawn(c.place.x, c.place.z); return true; };
  const state = (id) => { const c = byId[id], T = env.now(); return { T, trucks: R.centerTrucksAt(id, T).map((t) => ({ dock: t.dock, phase: t.phase, k: +t.k.toFixed(2), carrier: t.carrier })), vans: R.centerVansAt(id, T).length, shownTrucks: c.trucks.size, shownVans: c.vans.size }; };
  const checkClear = () => { const bad = []; for (const c of list) for (let i = 0; i < c.foot.length; i++) for (let j = i + 1; j < c.foot.length; j++) { const p = c.foot[i], q = c.foot[j]; if (p[1] < q[3] && p[3] > q[1] && p[2] < q[4] && p[4] > q[2]) bad.push(`${c.C.id}: ${p[0]} / ${q[0]}`); } return bad; };
  return { list, byId, update, near, teleports, teleport, state, checkClear };
}
