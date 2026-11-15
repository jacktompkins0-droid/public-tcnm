// jackrail.js — the little railway at Jack's Mansion: a 1/8-scale ride-on line (you sit on top of the cars),
// in the spirit of the big garden railways with their many small switches.
//
//   the Home loop     round the whole estate (566 m), with two passing sidings
//   the shed          three tracks off the front straight, where the trains live
//   the Mountain line one long steady run down the hillside to the valley floor, then back along the floor to a
//                     little platform at the west end of Jack's Station (no switchbacks: Jack asked for them out)
//   Mansion Halt      the stub at the top of the Mountain line, by the front walk
//
// Three trains: the Superliner (self-driving, round the loop), the Shunter with two flat cars (self-driving,
// up and down the mountain), and the Charger (you drive it: W / S, and A / D to pick the switch ahead).
//
// The track is a small graph: edges are runs of rail, nodes are plain ends, dead ends or switches
// (att[0] is the single end, att[1] the main road, att[2] the branch).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, groundHeightAt, railsNear, addWalkable } from './world.js';
import { buildCharger } from './charger.js';
import { buildSuperliner } from './superliner.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFlatCar } from './freightcars.js';
import { JACK_HOUSE } from './jackmansion.js';
import { ROUTE_POINTS, STATIONS } from './route.js';

const SC = 0.125, GAUGE = 1.435 * SC, BED = 0.52, LIFT = 0.2;
const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildJackRailway(scene, opts = {}) {
  const root = new THREE.Group(); root.name = 'jack-railway'; scene.add(root);
  const HX = JACK_HOUSE.x, HZ = JACK_HOUSE.z;
  const nodes = {}, edges = [];
  const node = (id, x, z, extra = {}) => (nodes[id] = { id, x, z, att: [], state: 0, ...extra });
  // an edge from node a to node b along flat points [x, z] (heights are taken from the ground) or [x, y, z]
  function edge(id, a, b, pts, o = {}) {
    const P = [];
    for (const p of pts) P.push(p.length === 3 ? { x: p[0], y: p[1] + LIFT, z: p[2] } : { x: p[0], y: (o.land ? heightAt(p[0], p[1]) : groundHeightAt(p[0], p[1])) + LIFT, z: p[1] });
    if (!o.raw) for (let pass = 0; pass < 3; pass++) for (let i = 1; i < P.length - 1; i++) P[i].y = (P[i - 1].y + P[i].y * 2 + P[i + 1].y) / 4;   // no sharp steps (a path's edge)
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y, P[i].z - P[i - 1].z));
    const e = { id, a, b, P, cum, L: cum[cum.length - 1] };
    edges.push(e); return e;
  }
  const attach = (n, e, end, slot) => { if (slot == null) nodes[n].att.push({ e, end }); else nodes[n].att[slot] = { e, end }; };
  // a smooth curve through points (Catmull-Rom), about every 0.5 m
  function curve(ctrl) {
    const out = [], n = ctrl.length;
    for (let i = 0; i < n - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(n - 1, i + 2)];
      const k = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.5));
      for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t;
        out.push([0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
    }
    out.push(ctrl[n - 1].slice()); return out;
  }

  // ============================== the Home loop ==============================
  const LX0 = HX - 90, LX1 = HX + 100, ZF = HZ - 40, ZB = HZ + 65, R = 14;
  const loop = [];                                         // points every 0.5 m, going east along the front, then round
  {
    const line = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.5); for (let i = 0; i < n; i++) loop.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
    const arc = (cx, cz, a0) => { const n = Math.round((Math.PI / 2 * R) / 0.5); for (let i = 0; i < n; i++) { const a = a0 + (Math.PI / 2) * i / n; loop.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
    line(LX0 + R, ZF, LX1 - R, ZF); arc(LX1 - R, ZF + R, -Math.PI / 2);
    line(LX1, ZF + R, LX1, ZB - R); arc(LX1 - R, ZB - R, 0);
    line(LX1 - R, ZB, LX0 + R, ZB); arc(LX0 + R, ZB - R, Math.PI / 2);
    line(LX0, ZB - R, LX0, ZF + R); arc(LX0 + R, ZF + R, Math.PI);
  }
  const CXL = (LX0 + LX1) / 2, CZL = (ZF + ZB) / 2;
  // The loop takes after the real main line: seen from its middle, it swells outward where the real line (seen from
  // ITS middle) runs far out, and its stops are the real main-line stations, at the same bearings and in the same
  // order. The front straight is left as it is (the shed, the join and the hill's edge are there).
  const realC = [0, 0]; for (const p of ROUTE_POINTS) { realC[0] += p[0] / ROUTE_POINTS.length; realC[1] += p[2] / ROUTE_POINTS.length; }
  const BINS = 90, realR = new Array(BINS).fill(0);
  for (let i = 0; i < ROUTE_POINTS.length; i++) { const a = ROUTE_POINTS[i], b = ROUTE_POINTS[(i + 1) % ROUTE_POINTS.length];
    for (let k = 0; k < 24; k++) { const x = a[0] + (b[0] - a[0]) * k / 24 - realC[0], z = a[2] + (b[2] - a[2]) * k / 24 - realC[1], bin = Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * BINS) % BINS; realR[bin] = Math.max(realR[bin], Math.hypot(x, z)); } }
  for (let i = 0; i < BINS; i++) if (!realR[i]) realR[i] = realR[(i + BINS - 1) % BINS] || realR[(i + 1) % BINS];
  { const sm3 = realR.map((_, i) => (realR[(i + BINS - 2) % BINS] + realR[(i + BINS - 1) % BINS] * 2 + realR[i] * 3 + realR[(i + 1) % BINS] * 2 + realR[(i + 2) % BINS]) / 9); for (let i = 0; i < BINS; i++) realR[i] = sm3[i]; }
  const rMin = Math.min(...realR), rMax = Math.max(...realR);
  const swell = (ang) => { const f = ((ang + Math.PI) / (Math.PI * 2)) * BINS, i = Math.floor(f) % BINS, t = f - Math.floor(f); return ((realR[i] * (1 - t) + realR[(i + 1) % BINS] * t) - rMin) / ((rMax - rMin) || 1); };
  {
    const K = opts.swell ?? 0.3;
    const bent = loop.map(([x, z]) => { const dx = x - CXL, dz = z - CZL, w = sm(ZF + 16, ZF + 38, z), f = 1 + K * swell(Math.atan2(dz, dx)) * w; return [CXL + dx * f, CZL + dz * f]; });
    for (let pass = 0; pass < 6; pass++) for (let i = 0; i < bent.length; i++) { const a = bent[(i + bent.length - 1) % bent.length], b = bent[(i + 1) % bent.length]; if (bent[i][1] > ZF + 10) { bent[i][0] = (a[0] + bent[i][0] * 2 + b[0]) / 4; bent[i][1] = (a[1] + bent[i][1] * 2 + b[1]) / 4; } }
    // lay it out again at one point every half metre
    const cumL = [0]; for (let i = 1; i <= bent.length; i++) { const a = bent[i - 1], b = bent[i % bent.length]; cumL.push(cumL[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = cumL[cumL.length - 1], n = Math.round(total / 0.5); loop.length = 0;
    let j = 0; for (let i = 0; i < n; i++) { const d = (i * total) / n; while (cumL[j + 1] < d) j++; const a = bent[j % bent.length], b = bent[(j + 1) % bent.length], t = (d - cumL[j]) / ((cumL[j + 1] - cumL[j]) || 1); loop.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  const NL = loop.length;
  // the real main-line stations, each put where its bearing from the middle of the real line meets the little loop
  const loopStops = [];
  for (const st of STATIONS.filter((q) => q.route === 'main')) {
    const ang = Math.atan2(st.anchor[1] - realC[1], st.anchor[0] - realC[0]); let best = 0, bd = 9;
    for (let i = 0; i < NL; i++) { let d = Math.abs(Math.atan2(loop[i][1] - CZL, loop[i][0] - CXL) - ang); if (d > Math.PI) d = Math.PI * 2 - d; if (d < bd) { bd = d; best = i; } }
    if (loopStops.every((o) => Math.min(Math.abs(o.i - best), NL - Math.abs(o.i - best)) > 50)) loopStops.push({ i: best, name: st.name.replace(/ (Junction|Summit)$/, ''), x: loop[best][0], z: loop[best][1] });
  }
  const iAt = (s) => Math.round(s / 0.5) % NL;
  const span = (s0, s1) => { const out = []; let i = iAt(s0); const j = iAt(s1); for (;;) { out.push(loop[i]); if (i === j) break; i = (i + 1) % NL; } return out; };
  // the same run moved `off` metres outward between its ends (a passing siding)
  const sideSpan = (s0, s1, off) => { const pts = span(s0, s1), n = pts.length; return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    let ox = tz / l, oz = -tx / l; if (ox * (p[0] - CXL) + oz * (p[1] - CZL) < 0) { ox = -ox; oz = -oz; }
    const d = i * 0.5, D = (n - 1) * 0.5, k = sm(0, 7, d) * (1 - sm(D - 7, D, d)) * off; return [p[0] + ox * k, p[1] + oz * k]; }); };
  // where things are along the loop (metres from the start of the front straight)
  const S_SHED = 41, S_JOIN = 58, S_B0 = 320, S_B1 = 410, S_W0 = 478, S_W1 = 536;
  const cuts = [['shedSw', S_SHED], ['joinSw', S_JOIN], ['backE', S_B0], ['backW', S_B1], ['westN', S_W0], ['westS', S_W1]];
  for (const [id, s] of cuts) { const p = loop[iAt(s)]; node(id, p[0], p[1], { sw: true }); }
  const loopEdges = {};
  cuts.forEach(([id, s], k) => { const [id2, s2] = cuts[(k + 1) % cuts.length]; loopEdges[id] = edge('loop:' + id, id, id2, span(s, s2)); });
  // which loop edge leaves each cut going on (+s) and which arrives (-s)
  const after = (id) => loopEdges[id], before = (id) => loopEdges[cuts[(cuts.findIndex((c) => c[0] === id) + cuts.length - 1) % cuts.length][0]];
  // sidings
  const backSide = edge('backSiding', 'backE', 'backW', sideSpan(S_B0, S_B1, 1.25));
  const westSide = edge('westSiding', 'westN', 'westS', sideSpan(S_W0, S_W1, 1.25));
  attach('backE', before('backE'), 1, 0); attach('backE', after('backE'), 0, 1); attach('backE', backSide, 0, 2);
  attach('backW', after('backW'), 0, 0); attach('backW', before('backW'), 1, 1); attach('backW', backSide, 1, 2);
  attach('westN', before('westN'), 1, 0); attach('westN', after('westN'), 0, 1); attach('westN', westSide, 0, 2);
  attach('westS', after('westS'), 0, 0); attach('westS', before('westS'), 1, 1); attach('westS', westSide, 1, 2);

  // ============================== the shed ==============================
  // the lead leaves the front straight going west and fans into three tracks under a small shed
  {
    const p = loop[iAt(S_SHED)], x0 = p[0], z0 = p[1];
    node('shedA', x0 - 21, z0 + 6); node('shedB', x0 - 21, z0 + 7.7); node('shedC', x0 - 21, z0 + 9.4);
    node('ladB', x0 - 21, z0 + 6, { sw: true }); node('ladC', x0 - 25, z0 + 7.7, { sw: true });
    nodes.ladB.x = x0 - 19; nodes.ladC.x = x0 - 24;
    const lead = edge('shedLead', 'shedSw', 'ladB', curve([[x0, z0], [x0 - 4, z0 + 0.25], [x0 - 9, z0 + 1.6], [x0 - 14, z0 + 4.4], [x0 - 17, z0 + 5.6], [x0 - 19, z0 + 6]]));
    const tA = edge('shedTrackA', 'ladB', 'shedA', curve([[x0 - 19, z0 + 6], [x0 - 25, z0 + 6], [x0 - 31, z0 + 6], [x0 - 40, z0 + 6]]));
    const tBl = edge('shedLeadB', 'ladB', 'ladC', curve([[x0 - 19, z0 + 6], [x0 - 21, z0 + 6.25], [x0 - 23, z0 + 7.3], [x0 - 24, z0 + 7.7]]));
    const tB = edge('shedTrackB', 'ladC', 'shedB', curve([[x0 - 24, z0 + 7.7], [x0 - 28, z0 + 7.7], [x0 - 33, z0 + 7.7], [x0 - 40, z0 + 7.7]]));
    const tC = edge('shedTrackC', 'ladC', 'shedC', curve([[x0 - 24, z0 + 7.7], [x0 - 26.5, z0 + 7.95], [x0 - 29, z0 + 9.05], [x0 - 31, z0 + 9.4], [x0 - 40, z0 + 9.4]]));
    nodes.shedA.x = nodes.shedB.x = nodes.shedC.x = x0 - 40;
    attach('shedSw', after('shedSw'), 0, 0); attach('shedSw', before('shedSw'), 1, 1); attach('shedSw', lead, 0, 2);
    attach('ladB', lead, 1, 0); attach('ladB', tA, 0, 1); attach('ladB', tBl, 0, 2);
    attach('ladC', tBl, 1, 0); attach('ladC', tB, 0, 1); attach('ladC', tC, 0, 2);
    attach('shedA', tA, 1); attach('shedB', tB, 1); attach('shedC', tC, 1);
  }

  // ============================== the Mountain line ==============================
  // From Mansion Halt (west of the front walk) one long, steady run down: it slants west along the hillside all the
  // way to the valley floor, then comes back east along the floor, beside the big railway, to a little platform at
  // the west end of Jack's Station. No switchbacks: the train never has to stop and change ends on the way.
  const TOPY = 89.6, G = 0.1;
  // (the foot of the line is on the valley floor itself, beside the big platform's west end)
  const yBottom = (() => { const r = opts.rail; if (!r) return (opts.stationY != null ? opts.stationY : 57.95) - 1.15; const q = r.at(r.jackS + 33.5), d = r.dirAt(r.jackS + 33.5); return heightAt(q[0] + d.z * 7.5, q[2] - d.x * 7.5) + 0.05; })();
  const switchbacks = [];
  let bottom = null;
  {
    const rail = opts.rail, hx = HX - 8, X0M = hx - 7;
    // the head of the slope: where the hillside is at TOPY, straight out from the house
    let z0 = HZ - 55; { let a = HZ - 75, b = HZ - 45; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (heightAt(X0M, m) > TOPY) b = m; else a = m; } z0 = (a + b) / 2; }
    node('haltSw', hx, HZ - 50, { sw: true }); node('halt', hx, HZ - 43.2, { terminal: 'top' });
    const head = curve([[hx, HZ - 50], [hx - 0.2, HZ - 52.5], [hx - 2, z0 + 0.6], [X0M + 2, z0], [X0M, z0]]);
    const yH = groundHeightAt(hx, HZ - 50);
    const pts = head.map((p, i) => [p[0], yH + (TOPY - yH) * sm(0, 1, i / (head.length - 1)), p[1]]);
    // down the hillside: each metre, step across the slope and a little down it, so the fall is G in one
    let x = X0M, z = z0, y = TOPY, dxp = -1, dzp = 0;
    for (let guard = 0; guard < 700 && y > yBottom + 0.6; guard++) {
      const e = 1.5, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), m = Math.hypot(gx, gz);
      let dx, dz;
      if (m < G * 1.02 && y - yBottom < 2.5) break;                 // down on the floor (near enough): the run along the floor takes over
      if (m < G * 1.02) { dx = dxp; dz = dzp; y = Math.max(yBottom, Math.min(y, heightAt(x + dx, z + dz))); }      // the slope has eased off: carry straight on, on the ground
      else { const ux = gx / m, uz = gz / m; let tx = -uz, tz = ux; if (tx * dxp + tz * dzp < 0) { tx = -tx; tz = -tz; } const sn = G / m, cs = Math.sqrt(1 - sn * sn); dx = tx * cs - ux * sn; dz = tz * cs - uz * sn; y = Math.max(yBottom, y - G); }
      let nx = x + dx, nz = z + dz;
      if (m >= G * 1.02) { const ux = gx / m, uz = gz / m; for (let it = 0; it < 4; it++) { const err = heightAt(nx, nz) - y; nx -= ux * err / m * 0.9; nz -= uz * err / m * 0.9; } }   // back onto the ground at this height
      const l = Math.hypot(nx - x, nz - z) || 1; dxp = (nx - x) / l; dzp = (nz - z) / l; x = nx; z = nz; pts.push([x, y, z]);
    }
    // back east along the valley floor, on the house side of the big railway, to the west end of Jack's Station
    if (rail && rail.ruler) {
      const sE = rail.ruler.closestS(x, z), sEnd = rail.jackS + 33.5, p = rail.at(sE), d = rail.dirAt(sE), off0 = (x - p[0]) * d.z - (z - p[2]) * d.x;
      const at = (s2, off) => { const q = rail.at(s2), dd = rail.dirAt(s2); return [q[0] + dd.z * off, q[2] - dd.x * off]; };
      const floorY = (px, pz) => Math.max(yBottom, heightAt(px, pz) + 0.05);
      // a half-circle on the flat floor, turning toward the big railway, so the train comes round to face east
      const R = Math.max(4.5, Math.min(8, (off0 - 7.5) / 2)), offE = off0 - 2 * R;
      for (let i = 1; i <= 16; i++) { const th = (i / 16) * Math.PI, q = at(sE + R * Math.sin(th), off0 - R + R * Math.cos(th)); pts.push([q[0], floorY(q[0], q[1]), q[1]]); }
      const n = Math.max(8, Math.round((sE - sEnd) / 1.2));
      for (let i = 1; i <= n; i++) { const s2 = sE + (sEnd - sE) * (i / n), off = offE + (7.5 - offE) * sm(0, Math.min(1, 30 / Math.max(1, sE - sEnd)), i / n), q = at(s2, off); pts.push([q[0], floorY(q[0], q[1]), q[1]]); }
    }
    // four steps from the little platform up onto the west end of the big one
    if (rail && opts.stationY != null) {
      const q0 = rail.at(rail.jackS), d0 = rail.dirAt(rail.jackS), yaw = Math.atan2(-d0.z, d0.x), parts = [], N = 4, rise = (opts.stationY - yBottom + 0.05) / N;
      for (let k = 0; k < N; k++) { const u = 31.6 - (k + 0.5) * 0.6, v = 6.2, sx = q0[0] + d0.x * u + d0.z * v, sz = q0[2] + d0.z * u - d0.x * v, sy = yBottom - 0.05 + (k + 1) * rise;
        parts.push({ geo: BX(0.62, sy - yBottom + 1.0, 5), color: k % 2 ? 0xc9c9c4 : 0xa5a5a0, x: sx, y: (sy + yBottom - 1.0) / 2, z: sz, ry: yaw }); addWalkable(sx, sz, yaw, 0.33, 2.5, sy); }
      const sm0 = new THREE.Mesh(mergeParts(parts), PART_MAT); sm0.castShadow = true; sm0.receiveShadow = true; sm0.userData.noCull = true; root.add(sm0);
    }
    const last = pts[pts.length - 1], prev = pts[pts.length - 6] || pts[0];
    node('bottom', last[0], last[2], { terminal: 'bottom' });
    const line = edge('mountain', 'haltSw', 'bottom', pts, { raw: true });
    for (let pass = 0; pass < 5; pass++) for (let i = 1; i < line.P.length - 1; i++) line.P[i].y = (line.P[i - 1].y + line.P[i].y * 2 + line.P[i + 1].y) / 4;
    attach('haltSw', line, 0, 0); attach('bottom', line, 1);
    bottom = { x: last[0], y: last[1], z: last[2], dir: Math.sign(last[0] - prev[0]) || 1, yaw: Math.atan2(last[0] - prev[0], last[2] - prev[2]) };
    // Mansion Halt, and the connection round onto the Home loop's front straight (joining it heading west)
    const haltE = edge('haltStub', 'haltSw', 'halt', [[hx, HZ - 50], [hx, HZ - 48], [hx, HZ - 46], [hx, HZ - 43.2]]);
    const jp = loop[iAt(S_JOIN)];
    const conn = edge('connector', 'haltSw', 'joinSw', curve([[hx, HZ - 50], [hx - 0.3, HZ - 47.5], [hx - 2.2, HZ - 43.6], [hx - 5.5, HZ - 40.9], [jp[0] + 2, jp[1] - 0.15], [jp[0], jp[1]]]));
    attach('haltSw', haltE, 0, 1); attach('haltSw', conn, 0, 2); attach('halt', haltE, 1);
    attach('joinSw', before('joinSw'), 1, 0); attach('joinSw', after('joinSw'), 0, 1); attach('joinSw', conn, 1, 2);
  }

  // ============================== drawing the track ==============================
  {
    const tieTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
      g.fillStyle = '#8d8b85'; g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 260; i++) { g.fillStyle = ['#7a7872', '#a09d96', '#6c6a65'][i % 3]; g.fillRect((i * 37) % 64, (i * 53) % 64, 2, 2); }
      g.fillStyle = '#4a372a'; g.fillRect(6, 8, 52, 12); g.fillRect(6, 40, 52, 12);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const bedP = [], bedU = [], bedI = [], skP = [], skI = [], rlP = [], rlI = [];
    for (const e of edges) {
      const n = e.P.length, b0 = bedP.length / 3, s0 = skP.length / 3, r0 = rlP.length / 3;
      for (let i = 0; i < n; i++) {
        const p = e.P[i], a = e.P[Math.max(0, i - 1)], b = e.P[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ox = (b.z - a.z) / l, oz = -(b.x - a.x) / l;
        bedP.push(p.x - ox * BED / 2, p.y - 0.035, p.z - oz * BED / 2, p.x + ox * BED / 2, p.y - 0.035, p.z + oz * BED / 2); bedU.push(0, e.cum[i] / 0.42, 1, e.cum[i] / 0.42);
        for (const s of [-1, 1]) skP.push(p.x + s * ox * BED / 2, p.y - 0.035, p.z + s * oz * BED / 2, p.x + s * ox * (BED / 2 + 0.25), p.y - 0.9, p.z + s * oz * (BED / 2 + 0.25));
        for (const s of [-1, 1]) for (const w of [-0.016, 0.016]) rlP.push(p.x + ox * (s * GAUGE / 2 + w), p.y, p.z + oz * (s * GAUGE / 2 + w));
        if (i) { const q = b0 + (i - 1) * 2; bedI.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
          for (const o of [0, 2]) { const k = s0 + (i - 1) * 4 + o; skI.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); }
          for (const o of [0, 2]) { const k = r0 + (i - 1) * 4 + o; rlI.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); } }
      }
    }
    const mk = (pos, idx, mat, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.userData.noCull = true; root.add(m); return m; };
    mk(bedP, bedI, new THREE.MeshLambertMaterial({ map: tieTex, side: THREE.DoubleSide }), bedU);
    mk(skP, skI, new THREE.MeshLambertMaterial({ color: 0x77756f, side: THREE.DoubleSide }));
    mk(rlP, rlI, new THREE.MeshBasicMaterial({ color: 0xc9ccd2, side: THREE.DoubleSide }));
  }
  // switch stands (a red and white target that turns with the switch), buffers at the dead ends, the shed, the halts
  const stands = [];
  {
    const parts = [];
    const endDir = (n, slot) => { const a = n.att[slot], P = a.e.P, i = a.end ? P.length - 1 : 0, j = a.end ? Math.max(0, P.length - 7) : Math.min(P.length - 1, 6); return { x: P[j].x - P[i].x, z: P[j].z - P[i].z, y: P[i].y }; };
    for (const n of Object.values(nodes)) {
      if (n.att.length === 3) {
        const d = endDir(n, 1), l = Math.hypot(d.x, d.z) || 1, sx = n.x + (d.z / l) * 0.55, sz = n.z - (d.x / l) * 0.55, y = d.y;
        parts.push({ geo: BX(0.16, 0.06, 0.3), color: 0x2a2c30, x: sx, y: y, z: sz }); parts.push({ geo: CYL(0.018, 0.018, 0.5, 8), color: 0x2a2c30, x: sx, y: y + 0.25, z: sz });
        const t = new THREE.Mesh(CYL(0.11, 0.11, 0.02, 20), new THREE.MeshBasicMaterial({ color: 0xf6f6f2 })); t.rotation.z = Math.PI / 2; t.position.set(sx, y + 0.52, sz); t.userData.noCull = true; root.add(t);
        stands.push({ n, t, base: Math.atan2(d.x, d.z) });
      } else if (n.att.length === 1) {
        const d = endDir(n, 0), l = Math.hypot(d.x, d.z) || 1;
        parts.push({ geo: BX(0.34, 0.2, 0.08), color: 0xd3101c, x: n.x - (d.x / l) * 0.1, y: d.y + 0.12, z: n.z - (d.z / l) * 0.1, ry: Math.atan2(d.x, d.z) });
        parts.push({ geo: BX(0.36, 0.05, 0.09), color: 0xf6f6f2, x: n.x - (d.x / l) * 0.1, y: d.y + 0.2, z: n.z - (d.z / l) * 0.1, ry: Math.atan2(d.x, d.z) });
      }
    }
    // the shed: three tracks under one red and white roof
    { const a = nodes.shedA, c = nodes.shedC, cx = a.x + 4.2, cz = (a.z + c.z) / 2, y = groundHeightAt(cx, cz);
      parts.push({ geo: BX(9, 0.06, 5.4), color: 0x9a9892, x: cx, y: y + 0.05, z: cz });
      for (const dz of [-2.6, 2.6]) parts.push({ geo: BX(9, 1.25, 0.1), color: 0xf6f6f2, x: cx, y: y + 0.65, z: cz + dz });
      parts.push({ geo: BX(0.1, 1.25, 5.3), color: 0xf6f6f2, x: cx - 4.45, y: y + 0.65, z: cz });
      for (const dz of [-0.85, 0.85]) parts.push({ geo: BX(0.1, 1.25, 0.1), color: 0xd3101c, x: cx + 4.45, y: y + 0.65, z: cz + dz });
      parts.push({ geo: BX(9.6, 0.1, 6), color: 0xd3101c, x: cx, y: y + 1.32, z: cz }); parts.push({ geo: BX(9.6, 0.04, 1.2), color: 0xf6f6f2, x: cx, y: y + 1.39, z: cz });
      for (const dz of [-0.75, 0.75]) parts.push({ geo: BX(9.6, 0.04, 0.12), color: 0x7fd0f5, x: cx, y: y + 1.4, z: cz + dz }); }
    // little platforms: a low paved strip with a name board
    const board = (text) => { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#d3101c'; g.fillRect(0, 0, 512, 10); g.fillRect(0, 86, 512, 10); g.font = 'bold 50px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t }); };
    const halt = (x, z, yaw, name, side = 1) => { const y = groundHeightAt(x, z), ox = Math.cos(yaw) * side, oz = -Math.sin(yaw) * side;
      parts.push({ geo: BX(0.9, 0.12, 6), color: 0xc9c9c4, x: x + ox * 0.85, y: y + 0.08, z: z + oz * 0.85, ry: yaw }); parts.push({ geo: BX(0.08, 0.02, 6), color: 0xd3101c, x: x + ox * 0.45, y: y + 0.15, z: z + oz * 0.45, ry: yaw });
      for (const d of [-0.9, 0.9]) parts.push({ geo: BX(0.06, 1.5, 0.06), color: 0x1c1e22, x: x + ox * 1.5 + Math.sin(yaw) * d, y: y + 0.75, z: z + oz * 1.5 + Math.cos(yaw) * d });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.38), board(name)); m.position.set(x + ox * 1.5, y + 1.42, z + oz * 1.5); m.rotation.y = yaw + Math.PI / 2; m.userData.noCull = true; root.add(m); const m2 = m.clone(); m2.rotation.y += Math.PI; root.add(m2); };
    halt(nodes.halt.x, nodes.halt.z - 3.4, 0, 'SILVERTON', 1);
    halt(bottom.x - Math.sin(bottom.yaw) * 3.5, bottom.z - Math.cos(bottom.yaw) * 3.5, bottom.yaw, "JACK'S STATION", -1);
    for (const st of loopStops) { const a = loop[(st.i + NL - 3) % NL], b = loop[(st.i + 3) % NL], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); const out = Math.cos(yaw) * (st.x - CXL) - Math.sin(yaw) * (st.z - CZL) > 0 ? 1 : -1; halt(st.x, st.z, yaw, st.name.toUpperCase(), out); }
    // the Mountain line takes after the Durango & Silverton: Durango at the foot, Silverton at the top, and the real
    // line's stops in between, in their real order, one at each switchback
    { const a = nodes.shedA, c = nodes.shedC; halt(a.x + 9.6, (a.z + c.z) / 2 + 3.4, Math.PI / 2, 'AUSTIN YARD', 1); }
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noCull = true; root.add(m);
  }

  // ============================== crossings ==============================
  // Wherever the little line runs over a paved walk or drive it gets a proper crossing: planks laid level with the
  // rails, and a small crossbuck each side. It never crosses a full-size track on the level (checked here: any
  // place it came within 3 m of one at its own height is reported).
  const crossings = [], bigTrackHits = [];
  {
    const parts = [];
    for (const e of edges) {
      let run = null;
      const flush = () => { if (run && run.len > 0.6 && run.len < 16) { crossings.push(run); } run = null; };
      for (let i = 0; i < e.P.length; i++) {
        const p = e.P[i], paved = groundHeightAt(p.x, p.z) > heightAt(p.x, p.z) + 0.03 && Math.abs(groundHeightAt(p.x, p.z) + LIFT - p.y) < 0.5;
        if (paved) { if (!run) run = { e, i0: i, i1: i, len: 0 }; else { run.len += e.cum[i] - e.cum[run.i1]; run.i1 = i; } } else flush();
        if (i % 6 === 0) for (const q of railsNear(p.x, p.z, 3)) if (Math.abs(q.y - p.y) < 2.5) bigTrackHits.push({ edge: e.id, x: p.x, z: p.z, track: q.t && q.t.name });
      }
      flush();
    }
    for (const c of crossings) {
      const P = c.e.P;
      for (let i = c.i0; i < c.i1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, yaw = Math.atan2(b.x - a.x, b.z - a.z), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = (a.y + b.y) / 2;
        parts.push({ geo: BX(GAUGE - 0.06, 0.05, l + 0.02), color: 0x6a4a2c, x: mx, y: my - 0.02, z: mz, ry: yaw });            // planks between the rails
        for (const sd of [-1, 1]) { const ox = Math.cos(yaw) * sd, oz = -Math.sin(yaw) * sd; parts.push({ geo: BX(0.62, 0.05, l + 0.02), color: 0x6a4a2c, x: mx + ox * (GAUGE / 2 + 0.35), y: my - 0.02, z: mz + oz * (GAUGE / 2 + 0.35), ry: yaw });
          const w = BX(0.5, 0.05, l + 0.02); w.rotateZ(sd * 0.36); parts.push({ geo: w, color: 0x55504a, x: mx + ox * (GAUGE / 2 + 0.88), y: my - 0.105, z: mz + oz * (GAUGE / 2 + 0.88), ry: yaw }); } }                 // a ramp each side
      // a crossbuck at each end, on opposite sides
      for (const [k, sd] of [[c.i0, 1], [c.i1, -1]]) { const a = P[Math.max(0, k - 2)], b = P[Math.min(P.length - 1, k + 2)], yaw = Math.atan2(b.x - a.x, b.z - a.z), ox = Math.cos(yaw) * sd, oz = -Math.sin(yaw) * sd, along = k === c.i0 ? -0.5 : 0.5;
        const x = P[k].x + ox * 1.25 + Math.sin(yaw) * along, z = P[k].z + oz * 1.25 + Math.cos(yaw) * along, y = P[k].y - LIFT;
        parts.push({ geo: CYL(0.025, 0.03, 1.1, 8), color: 0xdadada, x, y: y + 0.55, z });
        for (const r of [0.6, -0.6]) { const g = BX(0.62, 0.09, 0.02); g.rotateZ(r); parts.push({ geo: g, color: 0xf6f6f2, x, y: y + 1.0, z, ry: yaw }); const g2 = BX(0.64, 0.025, 0.022); g2.rotateZ(r); parts.push({ geo: g2, color: 0xd3101c, x, y: y + 1.0, z, ry: yaw }); }
        parts.push({ geo: BX(0.3, 0.07, 0.03), color: 0x15171b, x, y: y + 0.72, z, ry: yaw });
        for (const dx of [-0.11, 0.11]) parts.push({ geo: CYL(0.045, 0.045, 0.035, 12), color: 0xd3101c, x: x + Math.cos(yaw) * dx, y: y + 0.72, z: z - Math.sin(yaw) * dx, rx: Math.PI / 2, ry: yaw }); }
    }
    if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noCull = true; root.add(m); }
    if (bigTrackHits.length) console.warn('jackrail: the little line meets a full-size track on the level', bigTrackHits.slice(0, 5));
  }

  // ============================== finding the way ==============================
  // leaving edge e at its end `end`: which edge comes next (and from which of its ends), given how the switch lies
  function exitOf(e, end, pick) {
    const n = nodes[end ? e.b : e.a], k = n.att.findIndex((a) => a && a.e === e && a.end === end);
    if (k < 0 || n.att.length === 1) return { n, next: null };
    if (n.att.length === 2) return { n, next: n.att[1 - k] };
    if (k !== 0) return { n, next: n.att[0] };                       // from a branch: always out onto the single end
    const c = pick ? pick(n) : n.state; n.state = c ? 1 : 0;
    return { n, next: n.att[1 + n.state] };
  }
  const pointOn = (e, s, out) => { const P = e.P, c = e.cum; let lo = 0, hi = c.length - 1; s = Math.max(0, Math.min(e.L, s)); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; } const t = (s - c[lo]) / ((c[hi] - c[lo]) || 1); out.x = P[lo].x + (P[hi].x - P[lo].x) * t; out.y = P[lo].y + (P[hi].y - P[lo].y) * t; out.z = P[lo].z + (P[hi].z - P[lo].z) * t; return out; };

  // ============================== the trains ==============================
  const shunterModel = () => buildRoadDiesel({ length: 10, bogieSpacing: 5.6, cab: 'end', color: 0xd3101c, accent: 0xf6f6f2, roof: 0x7fd0f5, number: '16', stripe: 'four' });
  const flat = () => buildFlatCar({ deck: 0x8a6a42, length: 9, bogieSpacing: 6 });
  const SPECS = [
    { id: 'superliner', name: 'little Superliner', make: [buildSuperliner, buildSuperliner, buildSuperliner], seatCar: 1, at: ['loop:backE', 30, 1], auto: 'loop' },
    { id: 'shunter', name: 'little Shunter', make: [shunterModel, flat, flat], seatCar: 1, at: ['mountain', -1, -1], auto: 'mountain' },
    { id: 'charger', name: 'little Charger', make: [buildCharger, flat], seatCar: 1, at: ['shedTrackA', -1, -1], auto: null },
  ];
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  const trains = SPECS.map((sp) => {
    const cars = sp.make.map((mk) => {
      const built = mk(), wrap = new THREE.Group(); wrap.rotation.order = 'YXZ';
      built.group.scale.setScalar(SC); wrap.add(built.group);
      wrap.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; o.castShadow = true; } });
      scene.add(wrap);
      return { wrap, len: (built.length || 12) * SC, top: (built.topY || 3.9) * SC, deck: built.isLoco ? null : (built.topY || 1.2) * SC };
    });
    let off = 0; for (const c of cars) { c.off = off + c.len / 2; off += c.len + 0.03; }
    const length = off;
    const e = edges.find((x) => x.id === sp.at[0]);
    const t = { ...sp, cars, length, chain: [{ e, dir: sp.at[2] }], h: 0, v: 0, sgn: 1, goal: 'up', wait: 0, pick: 'main', manual: !sp.auto, lastStop: -1, block: 0 };
    t.h = sp.at[1] < 0 ? Math.max(length + 0.4, e.L - 0.4) : Math.min(e.L - 0.5, sp.at[1] + length);
    if (sp.id === 'charger') t.h = length + 0.5;                                              // in the shed, nose toward the way out
    if (sp.id === 'shunter') { t.h = e.L - 0.6; t.chain = [{ e, dir: 1 }]; t.sgn = -1; }     // nose at the bottom buffer: it backs up the hill, cars leading
    const sc = cars[sp.seatCar];
    t.ride = { name: sp.name, emoji: '🚂', board: { x: 0, z: 0 }, mounts: [sc.wrap], seat: { x: 0, y: (sc.deck != null ? sc.deck : sc.top) - 0.78, z: 0 }, camDist: 5.5, little: t };
    return t;
  });
  const chainLen = (t) => t.chain.reduce((n, c) => n + c.e.L, 0);
  function chainPoint(t, d, out) {                              // d metres from the start of the chain
    let acc = 0;
    for (let i = 0; i < t.chain.length; i++) { const c = t.chain[i]; if (d <= acc + c.e.L || i === t.chain.length - 1) { const s = d - acc; return pointOn(c.e, c.dir > 0 ? s : c.e.L - s, out); } acc += c.e.L; }
    return out;
  }
  function picker(t, lead) {
    return (n) => {
      if (t.auto === 'mountain' && n.back) return t.goal === 'down' ? 1 : 0;      // a switchback: att[1] is the leg above, att[2] the leg below
      if (!t.manual || t.pick === 'main') return 0;
      // left or right, as seen running onto the switch
      const d0 = dirAway(n, 0), d1 = dirAway(n, 1), d2 = dirAway(n, 2);
      const side = (d) => (-d0.x) * d.z - (-d0.z) * d.x;                             // which side of straight-on this road leaves on
      const leftIs2 = side(d2) < side(d1);
      return (t.pick === 'left') === leftIs2 ? 1 : 0;
    };
  }
  function dirAway(n, slot) { const a = n.att[slot], P = a.e.P, i = a.end ? P.length - 1 : 0, j = a.end ? Math.max(0, P.length - 9) : Math.min(P.length - 1, 8); const x = P[j].x - P[i].x, z = P[j].z - P[i].z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; }
  function advance(t, d) {
    let hit = 0, hitNode = null;
    t.h += d;
    for (let g = 0; g < 6 && t.h > chainLen(t); g++) {
      const last = t.chain[t.chain.length - 1], r = exitOf(last.e, last.dir > 0 ? 1 : 0, picker(t));
      if (!r.next) { t.h = chainLen(t); hit = 1; hitNode = r.n; break; }
      t.chain.push({ e: r.next.e, dir: r.next.end === 0 ? 1 : -1 });
    }
    for (let g = 0; g < 6 && t.h - t.length < 0; g++) {
      const first = t.chain[0], r = exitOf(first.e, first.dir > 0 ? 0 : 1, picker(t));
      if (!r.next) { t.h = t.length; hit = -1; hitNode = r.n; break; }
      t.chain.unshift({ e: r.next.e, dir: r.next.end === 1 ? 1 : -1 }); t.h += r.next.e.L;
    }
    while (t.chain.length > 1 && t.h - t.length > t.chain[0].e.L) { t.h -= t.chain[0].e.L; t.chain.shift(); }
    while (t.chain.length > 1 && t.h < chainLen(t) - t.chain[t.chain.length - 1].e.L) t.chain.pop();
    return hit ? { hit, node: hitNode } : null;
  }
  function place(t) {
    for (const c of t.cars) {
      chainPoint(t, t.h - c.off + c.len * 0.3, _a); chainPoint(t, t.h - c.off - c.len * 0.3, _b);
      c.wrap.position.set((_a.x + _b.x) / 2, (_a.y + _b.y) / 2 + 0.012, (_a.z + _b.z) / 2);
      const dx = _a.x - _b.x, dz = _a.z - _b.z;
      c.wrap.rotation.y = Math.atan2(dx, dz); c.wrap.rotation.x = -Math.atan2(_a.y - _b.y, Math.hypot(dx, dz) || 1);
    }
    const sc = t.cars[t.seatCar].wrap, yaw = sc.rotation.y;
    t.ride.board.x = sc.position.x + Math.cos(yaw) * 1.4; t.ride.board.z = sc.position.z - Math.sin(yaw) * 1.4 - 2;   // (exitRide adds 2 to z)
  }
  // is another train close in front of the end that is leading?
  function blocked(t, sg) {
    chainPoint(t, sg > 0 ? t.h : t.h - t.length, _a); chainPoint(t, sg > 0 ? t.h - 0.6 : t.h - t.length + 0.6, _b);
    const fx = _a.x - _b.x, fz = _a.z - _b.z;
    for (const o of trains) if (o !== t) for (const c of o.cars) { const dx = c.wrap.position.x - _a.x, dz = c.wrap.position.z - _a.z, dd = dx * dx + dz * dz; if (dd < 2.6 * 2.6 + c.len * c.len * 0.25 && dx * fx + dz * fz > 0 && Math.abs(c.wrap.position.y - _a.y) < 1.2) return true; }
    return false;
  }
  for (const t of trains) { advance(t, 0); place(t); }

  // where the loop train calls
  const STOPS = loopStops.map((st) => [st.x, st.z]);
  const V_AUTO = 2.6, V_MAN = 4.2, ACC = 0.9;
  function update(dt, rider, keys) {
    dt = Math.min(dt, 0.1);
    for (const t of trains) {
      let want = 0;
      const ridden = rider && rider === t.ride;
      if (t.manual) {
        if (ridden && keys) {
          if (keys.has('KeyW') || keys.has('ArrowUp')) want = V_MAN; else if (keys.has('KeyS') || keys.has('ArrowDown')) want = -V_MAN * 0.7;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) t.pick = 'left'; else if (keys.has('KeyD') || keys.has('ArrowRight')) t.pick = 'right'; else if (keys.has('KeyX')) t.pick = 'main';
        }
      } else if (t.wait > 0) { t.wait -= dt; }
      else if (t.auto === 'loop') {
        want = V_AUTO;
        chainPoint(t, t.h - t.length / 2, _a);
        for (let i = 0; i < STOPS.length; i++) if (i !== t.lastStop && Math.hypot(STOPS[i][0] - _a.x, STOPS[i][1] - _a.z) < 1.6) { t.lastStop = i; t.wait = 9; want = 0; }
      } else if (t.auto === 'mountain') want = V_AUTO * 1.45 * t.sgn;
      if (want !== 0 && blocked(t, Math.sign(want))) { want = 0; t.block += dt; } else t.block = 0;
      const dv = want - t.v; t.v += Math.sign(dv) * Math.min(Math.abs(dv), (want === 0 ? ACC * 2.2 : ACC) * dt);
      if (Math.abs(t.v) < 1e-4 && want === 0) { t.v = 0; continue; }
      const r = advance(t, t.v * dt);
      if (r) {
        t.v = 0;
        if (t.auto === 'mountain') {
          t.sgn = -t.sgn;
          if (r.node.terminal) { t.goal = r.node.terminal === 'top' ? 'down' : 'up'; t.wait = 14; } else t.wait = 1.2;
        }
      }
      place(t);
    }
    for (const s of stands) { const want = s.base + (s.n.state ? Math.PI / 2 : 0); if (s.t.rotation.y !== want) { s.t.rotation.y = want; s.t.material.color.setHex(s.n.state ? 0xd3101c : 0xf6f6f2); } }
  }
  // the nearest train you could step onto from (x, z)
  function near(x, z, reach = 3.2) {
    let best = null, bd = reach;
    for (const t of trains) for (const c of t.cars) { const d = Math.hypot(c.wrap.position.x - x, c.wrap.position.z - z); if (d < bd) { bd = d; best = t; } }
    return best ? { train: best, d: bd } : null;
  }
  const promptFor = (t) => t.manual
    ? `🚂 ${t.name} — you are driving.  W forward · S back · A / D pick the switch ahead (now: ${t.pick}) · X straight on · E hop off`
    : `🚂 ${t.name} — it drives itself (${t.auto === 'mountain' ? (t.goal === 'down' ? "down to Jack's Station" : 'up to Mansion Halt') : 'round the Home loop'}).  E hop off`;
  return { root, update, near, trains, nodes, edges, switchbacks, bottom, promptFor, loopStops, crossings, bigTrackHits };
}
