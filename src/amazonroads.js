// amazonroads.js — the roads the River Shop vans drive on (the owner, 10 Dec 2026: "make the River Shop vans actually drive to drop
// everything off"). The game's roads are many separate lines (route.js ROADS, the divided highways' centre lines, the
// supply chain's truck roads, downtown Austin's and San Antonio's street grids, the San Antonio retail park's drive); this
// file joins them into one network where they meet or cross, and finds the shortest way along it.
//
// A van keeps to the right-hand lane: every piece of road knows how far its right lane is from the line it is drawn by
// (`lane`: half a city street, half a country road, the slow lane of a divided highway). The way is given as centre-line
// points with their lane; drivePath() turns that into the line the van's middle follows, turning on the lane's own corner
// (a left turn crosses the junction, a right turn cuts in close).
//
// Where the network does not reach (a town with no road to it on this list) the way jumps: { hide: true } on the point the
// jump starts from. The van is not drawn on a jump; it is only math, as everything far away is.
//
// This file is pure: no three.js, no DOM (dev/test-amazonvans.mjs tests it with node).
//   roadNet()                         -> the network (built the first time it is asked for, then kept)
//   planWay(from, to)                 -> [{ x, z, lane, hide, rev }]  from/to: { x, z, f: [fx, fz] | null, exact: [[x, z]...] }
//   drivePath(points)                 -> { xs, zs, s, rev, hide, L }   the van's own line, with the distance along it
//   sampleDrive(P, d, out)            -> out { x, z, yaw, hide }
import { ROADS, AUSTIN_GRID, SA_GRID, HOUSTON_GRID, SUPPLY_ROADS, LANE_W, DIVIDED, RIGHT_LANE } from './route.js';

const SNAP = 12;                    // m: a road end this near another road joins it (12: the Gulf Freeway meets the Airport Boulevard 11 m off its centre line)
const MERGE = 1.5;                  // m: two junctions this near are one
const LINK = 45;                    // m: further than this from the network, a place is "off the roads" (a jump)

// ------------------------------------------------------------------ the lines
// { pts: [[x, z]...], lane, closed }
function lines() {
  const L = [];
  for (const r of ROADS) {
    if (r.city || r.id.startsWith('supply-')) continue;                    // (the grid and the truck roads come below)
    if (r.divided) { if (r.median) L.push({ pts: r.median, lane: RIGHT_LANE, closed: false }); continue; }
    L.push({ pts: r.points, lane: LANE_W / 2, closed: !!r.closed });
  }
  for (const P of Object.values(SUPPLY_ROADS)) L.push({ pts: P, lane: DIVIDED.half + DIVIDED.lane, closed: false });
  // downtown Austin: every avenue (Congress from the Capitol's street) and every street, kerb to kerb across the grid
  const AV = AUSTIN_GRID.avenues, ST = AUSTIN_GRID.streets, aLane = AUSTIN_GRID.roadHalf / 2;
  for (const x of AV) L.push({ pts: [[x, x === AUSTIN_GRID.congress ? ST[1] : ST[0]], [x, ST[ST.length - 1]]], lane: aLane });
  for (const z of ST) L.push({ pts: [[AV[0], z], [AV[AV.length - 1], z]], lane: aLane });
  // downtown San Antonio
  const sLane = SA_GRID.roadHalf / 2;
  for (const [x, z0, z1] of SA_GRID.avenues) L.push({ pts: [[x, z0], [x, z1]], lane: sLane });
  for (const [z, x0, x1] of SA_GRID.streets) L.push({ pts: [[x0, z], [x1, z]], lane: sLane });
  // downtown Houston (houstoncity.js): every avenue and street, kerb to kerb (the Gulf Freeway ends on its west avenue)
  { const H = HOUSTON_GRID, AVH = H.avenues, STH = H.streets, hLane = H.roadHalf / 2;
    // (the west avenue runs on to the Gulf Freeway's end in the north and the Galveston Causeway's in the south)
    for (const x of AVH) L.push({ pts: [[x, x === AVH[0] ? 1330 : STH[0]], [x, x === AVH[0] ? 1482 : STH[STH.length - 1]]], lane: hLane });
    for (const z of STH) L.push({ pts: [[AVH[0], z], [AVH[AVH.length - 1], z]], lane: hLane }); }
  // the San Antonio retail park's drive (sanantonio.js: one drive joining the three car parks; DSA1's lot opens on it)
  L.push({ pts: [[588, 1377], [760, 1377]], lane: 2.5 }, { pts: [[605, 1357], [605, 1377]], lane: 2.5 }, { pts: [[705, 1377], [705, 1422]], lane: 2.5 });
  return L;
}

// ------------------------------------------------------------------ the network
let NET = null;
export function roadNet() {
  if (NET) return NET;
  const L = lines();
  // every straight piece: { ax, az, bx, bz, lane, cuts: [t...] }
  const segs = [];
  for (const l of L) {
    const n = l.pts.length, m = l.closed ? n : n - 1;
    for (let i = 0; i < m; i++) {
      const a = l.pts[i], b = l.pts[(i + 1) % n];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue;
      segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], lane: l.lane, cuts: [0, 1], end0: !l.closed && i === 0, end1: !l.closed && i === m - 1 });
    }
  }
  // where two pieces cross: a junction on both
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const p = segs[i], q = segs[j];
    const rx = p.bx - p.ax, rz = p.bz - p.az, sx = q.bx - q.ax, sz = q.bz - q.az, den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((q.ax - p.ax) * sz - (q.az - p.az) * sx) / den, u = ((q.ax - p.ax) * rz - (q.az - p.az) * rx) / den;
    if (t > 1e-6 && t < 1 - 1e-6 && u > -1e-6 && u < 1 + 1e-6) p.cuts.push(t);
    if (u > 1e-6 && u < 1 - 1e-6 && t > -1e-6 && t < 1 + 1e-6) q.cuts.push(u);
  }
  // a road that ends beside another (a T junction): a junction on the other, and a short joining piece
  const joins = [];
  for (const p of segs) for (const [e, ex, ez] of [[p.end0, p.ax, p.az], [p.end1, p.bx, p.bz]]) {
    if (!e) continue;
    for (const q of segs) {
      if (q === p) continue;
      const t = proj(q, ex, ez), x = q.ax + (q.bx - q.ax) * t, z = q.az + (q.bz - q.az) * t, d = Math.hypot(x - ex, z - ez);
      if (d < SNAP && d > 1e-3) { q.cuts.push(t); joins.push([ex, ez, x, z, Math.min(p.lane, q.lane)]); }
    }
  }
  // the junctions: one node for every point that is the same place (within MERGE)
  const nx = [], nz = [], adj = [], grid = new Map();
  const key = (x, z) => Math.floor(x / 8) + ',' + Math.floor(z / 8);
  function node(x, z) {
    const gx = Math.floor(x / 8), gz = Math.floor(z / 8);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const k of grid.get((gx + a) + ',' + (gz + b)) || []) if (Math.hypot(nx[k] - x, nz[k] - z) < MERGE) return k;
    const k = nx.length; nx.push(x); nz.push(z); adj.push([]);
    const g = key(x, z); if (!grid.has(g)) grid.set(g, []); grid.get(g).push(k);
    return k;
  }
  const edges = [];                                       // { a, b, lane, len }
  function edge(a, b, lane) {
    if (a === b) return;
    const len = Math.hypot(nx[b] - nx[a], nz[b] - nz[a]);
    if (adj[a].some((e) => edges[e].a + edges[e].b - a === b)) return;      // (two roads drawn over one another: one is enough)
    const e = edges.length; edges.push({ a, b, lane, len }); adj[a].push(e); adj[b].push(e);
  }
  for (const p of segs) {
    const ts = [...new Set(p.cuts.map((t) => Math.min(1, Math.max(0, t))))].sort((u, v) => u - v);
    let prev = null;
    for (const t of ts) { const k = node(p.ax + (p.bx - p.ax) * t, p.az + (p.bz - p.az) * t); if (prev != null) edge(prev, k, p.lane); prev = k; }
  }
  for (const [ax, az, bx, bz, lane] of joins) edge(node(ax, az), node(bx, bz), lane);
  NET = { nx, nz, adj, edges, nodeAt: node };
  return NET;
}
// how far along piece q (0..1) the point nearest (x, z) is
function proj(q, x, z) {
  const dx = q.bx - q.ax, dz = q.bz - q.az, l2 = dx * dx + dz * dz || 1;
  return Math.min(1, Math.max(0, ((x - q.ax) * dx + (z - q.az) * dz) / l2));
}
// the road nearest (x, z): { e, t, x, z, d }
export function nearestRoad(x, z) {
  const N = roadNet(); let best = null;
  for (let i = 0; i < N.edges.length; i++) {
    const E = N.edges[i], q = { ax: N.nx[E.a], az: N.nz[E.a], bx: N.nx[E.b], bz: N.nz[E.b] };
    const t = proj(q, x, z), px = q.ax + (q.bx - q.ax) * t, pz = q.az + (q.bz - q.az) * t, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { e: i, t, x: px, z: pz, d };
  }
  return best;
}

// ------------------------------------------------------------------ the shortest way (Dijkstra, a small heap)
function shortest(N, from) {
  const n = N.nx.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  const hk = [], hv = [];
  const push = (k, v) => { hk.push(k); hv.push(v); let i = hk.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hv[p] <= hv[i]) break; [hk[p], hk[i]] = [hk[i], hk[p]]; [hv[p], hv[i]] = [hv[i], hv[p]]; i = p; } };
  const pop = () => {
    const k = hk[0], v = hv[0], lk = hk.pop(), lv = hv.pop();
    if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hk.length && hv[l] < hv[m]) m = l; if (r < hk.length && hv[r] < hv[m]) m = r; if (m === i) break; [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } }
    return [k, v];
  };
  for (const [f, m] of from) if (m < dist[f]) { dist[f] = m; push(f, m); }
  while (hk.length) {
    const [k, v] = pop(); if (v > dist[k]) continue;
    for (const e of N.adj[k]) { const E = N.edges[e], o = E.a === k ? E.b : E.a, w = v + E.len; if (w < dist[o]) { dist[o] = w; prev[o] = e; push(o, w); } }
  }
  return { dist, prev };
}
// the distance along the roads from the given start nodes ([[node, metres]...]) to every junction (roadleg.js)
export function shortestFrom(from) { return shortest(roadNet(), from); }
function walkBack(N, sp, to) {
  const out = []; let k = to;
  while (k >= 0) { const e = sp.prev[k]; out.push({ k, lane: e >= 0 ? N.edges[e].lane : null }); if (e < 0) break; const E = N.edges[e]; k = E.a === k ? E.b : E.a; }
  return out.reverse();                                   // [{ k, lane (of the edge into k) }]
}
// the ends of road r a van may leave it by going way f (or, back: true, reach it by coming that way), with the metres
// from r's point to that end: [[node, m]...]
function endsFor(N, r, f, back) {
  const E = N.edges[r.e], ux = N.nx[E.b] - N.nx[E.a], uz = N.nz[E.b] - N.nz[E.a];
  const toA = [E.a, r.t * E.len], toB = [E.b, (1 - r.t) * E.len];
  if (!f) return [toA, toB];
  const along = ux * f[0] + uz * f[1] > 0;               // facing a -> b
  return [back ? (along ? toA : toB) : (along ? toB : toA)];
}

// ------------------------------------------------------------------ a way from one place to another
// from / to: { x, z, f, exact } — x, z: the place on (or near) a road; f: the way the van faces there (null: either);
// exact: points driven exactly before (from) or after (to) the roads, e.g. out of a parking bay. Points carry rev: true
// for a stretch driven backwards (out of a bay).
export function planWay(from, to) {
  const N = roadNet(), out = [];
  const add = (x, z, lane = 0, hide = false, rev = false) => { const l = out[out.length - 1]; if (l && Math.hypot(l.x - x, l.z - z) < 0.3) { if (hide) l.hide = true; return; } out.push({ x, z, lane, hide, rev }); };
  for (const p of from.exact || []) add(p[0], p[1], 0, false, !!p[2]);
  const ra = nearestRoad(from.x, from.z), rb = nearestRoad(to.x, to.z);
  if (!ra || !rb) { add(from.x, from.z); add(to.x, to.z); for (const p of to.exact || []) add(p[0], p[1]); return out; }
  const offA = ra.d > LINK, offB = rb.d > LINK;
  // onto the road: the point on it, then its end the way we face
  if (offA) add(from.x, from.z, 0, true); else add(ra.x, ra.z, N.edges[ra.e].lane);
  const A = endsFor(N, ra, from.f, false), B = endsFor(N, rb, to.f, true);
  const sp = shortest(N, A);
  let n1 = B[0][0], bestB = Infinity;
  for (const [k, m] of B) if (sp.dist[k] + m < bestB) { bestB = sp.dist[k] + m; n1 = k; }
  const n0 = A[0][0];
  let path;
  if (bestB < Infinity) path = walkBack(N, sp, n1);
  else {
    // the two places are on roads that do not meet: drive as far as ours goes toward theirs, jump, drive on theirs
    const back = shortest(N, B);
    let u = n0, v = n1, best = Infinity;
    for (let k = 0; k < N.nx.length; k++) if (sp.dist[k] < Infinity) for (let j = 0; j < N.nx.length; j++) {
      if (back.dist[j] === Infinity) continue;
      const d = Math.hypot(N.nx[k] - N.nx[j], N.nz[k] - N.nz[j]) * 1.5 + sp.dist[k] * 0.2 + back.dist[j] * 0.2;
      if (d < best) { best = d; u = k; v = j; }
    }
    const p1 = walkBack(N, sp, u), p2 = walkBack(N, back, v).reverse();
    p1[p1.length - 1].hide = true;
    path = [...p1, ...p2.map((q, i) => ({ k: q.k, lane: i ? p2[i - 1].lane : null }))];
  }
  const laneA = N.edges[ra.e].lane, laneB = N.edges[rb.e].lane;
  for (let i = 0; i < path.length; i++) {
    const q = path[i], lane = q.lane ?? (i === 0 ? laneA : laneB);
    add(N.nx[q.k], N.nz[q.k], i === 0 ? laneA : lane, !!q.hide);
  }
  if (offB) { out[out.length - 1].hide = true; add(to.x, to.z); }
  else add(rb.x, rb.z, laneB);
  for (const p of to.exact || []) add(p[0], p[1], 0, false, !!p[2]);
  return out;
}

// ------------------------------------------------------------------ the van's own line
// right of the way (fx, fz) is (-fz, fx) (three.js: y up, a thing faces +z at yaw 0)
export function drivePath(P) {
  const xs = [], zs = [], rev = [], hide = [];
  const put = (x, z, r, h) => { xs.push(x); zs.push(z); rev.push(!!r); hide.push(!!h); };
  const dir = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  for (let i = 0; i < P.length; i++) {
    const p = P[i], h = p.hide, r = p.rev;
    if (!p.lane) { put(p.x, p.z, r, h); continue; }
    const pin = i > 0 && P[i - 1].lane && !P[i - 1].hide ? dir(P[i - 1], p) : null;
    const pout = i < P.length - 1 && P[i + 1].lane && !h ? dir(p, P[i + 1]) : null;
    const din = pin || pout, dout = pout || pin, L = p.lane;
    if (!din) { put(p.x, p.z, r, h); continue; }
    const ax = p.x - din[1] * L, az = p.z + din[0] * L;           // on the right lane coming in
    const bx = p.x - dout[1] * L, bz = p.z + dout[0] * L;         // and going out
    const cr = din[0] * dout[1] - din[1] * dout[0], dot = din[0] * dout[0] + din[1] * dout[1];
    if (Math.abs(cr) < 0.05 && dot > 0) { put((ax + bx) / 2, (az + bz) / 2, r, h); continue; }
    if (dot < -0.5 && Math.abs(cr) < 0.5) {                        // turning back: a U-turn at the junction
      put(ax + din[0] * 3, az + din[1] * 3, r, false); put(bx + din[0] * 3, bz + din[1] * 3, r, h); continue;
    }
    // where the two lanes meet (the corner of the turn)
    const t = ((bx - ax) * dout[1] - (bz - az) * dout[0]) / cr;
    const mx = ax + din[0] * t, mz = az + din[1] * t;
    if (Math.hypot(mx - p.x, mz - p.z) > 4 * L + 6) { put(ax, az, r, false); put(bx, bz, r, h); } else put(mx, mz, r, h);
  }
  const n = xs.length, s = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], zs[i] - zs[i - 1]);
  return { xs: Float64Array.from(xs), zs: Float64Array.from(zs), s, rev, hide, L: n ? s[n - 1] : 0, n };
}
// the point d metres along the van's line, its heading (turning smoothly through the corners) and whether it is on a jump
const TURN = 4;                                            // m: a heading blends over this much either side of a corner
const yawOf = (P, i) => { const y = Math.atan2(P.xs[i + 1] - P.xs[i], P.zs[i + 1] - P.zs[i]); return P.rev[i] ? y + Math.PI : y; };
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
export function sampleDrive(P, d, out) {
  if (P.n < 2) { out.x = P.n ? P.xs[0] : 0; out.z = P.n ? P.zs[0] : 0; out.yaw = 0; out.hide = false; out.i = 0; return out; }
  d = Math.min(P.L, Math.max(0, d));
  let lo = 0, hi = P.n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P.s[m] <= d) lo = m; else hi = m; }
  const i = lo, segL = P.s[i + 1] - P.s[i], k = segL > 0 ? (d - P.s[i]) / segL : 0;
  out.x = P.xs[i] + (P.xs[i + 1] - P.xs[i]) * k; out.z = P.zs[i] + (P.zs[i + 1] - P.zs[i]) * k;
  let yaw = yawOf(P, i);
  const toEnd = P.s[i + 1] - d, fromStart = d - P.s[i], R = Math.min(TURN, segL / 2);
  if (toEnd < R && i + 2 < P.n) yaw += wrapA(yawOf(P, i + 1) - yaw) * 0.5 * (1 - toEnd / R);
  else if (fromStart < R && i > 0) yaw += wrapA(yawOf(P, i - 1) - yaw) * 0.5 * (1 - fromStart / R);
  out.yaw = yaw; out.hide = P.hide[i]; out.i = i;
  return out;
}

// ------------------------------------------------------------------ the delivery stations' yards (AMAZON_SITES lot, drive)
// the van bays of a station's lot, in the order amazonsites.js lays them out: [{ x, z, yaw, row }]. A van stands nose in
// to its charger: the first row faces -z, the second +z; the aisle runs between them.
export function yardBays(S) {
  const out = [];
  for (const [r, zc] of S.lot.rows.entries()) for (let x = S.lot.x0 + 2; x <= S.lot.x1 - 2; x += 3.1) out.push({ x, z: zc, yaw: r ? 0 : Math.PI, row: r });
  return out;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// which bays are filled first: the first n of this list are the vans at home when n are home
export function bayOrder(S) { return yardBays(S).map((b, i) => [i, mulberry(S.seed * 97 + i)()]).sort((a, b) => a[1] - b[1]).map(([i]) => i); }
// how many of n vans are home at game hour h (not counting the ones we drive): all of them at night, a third by day (the
// rest are out on their rounds, out of sight)
export function vansHomeAt(h, n, seed) {
  const day = h >= 8 && h < 20, r = mulberry(seed + Math.floor(h * 2))();
  return day ? Math.round(n * (0.25 + r * 0.15)) : h >= 7 && h < 8 || h >= 20 && h < 21 ? Math.round(n * (0.6 + r * 0.2)) : n;
}
// out of the yard from bay b to the road, or (back: true) in from the road to bay b: { x, z, exact } for planWay. A van backs
// out of its bay into the aisle, drives along it to the drive, and out of the gate onto the road; it comes in the same way
// and drives nose in.
export function yardWay(S, b, back = false) {
  const aisle = (S.lot.rows[0] + S.lot.rows[1]) / 2, D = S.drive, pts = [];
  pts.push([b.x, b.z, 1], [b.x, aisle]);                       // (backing out: the point after it is reached backwards)
  let road;
  if (D.x0 != null) { pts.push([D.x1, aisle], [D.x0, D.z]); road = [D.x0 - 4, D.z]; }
  else { pts.push([D.x, aisle], [D.x, D.z1], [D.x, D.z0]); road = [D.x, D.z0 - 6]; }
  if (!back) return { x: road[0], z: road[1], f: null, exact: pts.map((p, i) => [p[0], p[1], i === 0 ? 1 : 0]) };
  const inn = pts.slice(1).reverse(); inn.push([b.x, b.z]);
  return { x: road[0], z: road[1], f: null, exact: inn.map((p) => [p[0], p[1]]) };
}
