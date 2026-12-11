// roadleg.js — how a delivery vehicle comes into sight and goes out of it (the owner, 11 Dec 2026: "The trucks should not
// just disappear"). Every van, flatbed and 18-wheeler that pulls up somewhere uses one of two ways in and out:
//
//   farLeg(stop, 'in' | 'out')   along the road network (amazonroads.js) from (or to) a junction at least FAR metres away,
//                                in a straight line, from the stop: the vehicle starts and ends its run out of sight.
//   kerbLeg(stop, 'in' | 'out')  where the stop is off the network (a mansion's drive, a town the roads do not reach): the
//                                longest clear straight run along the stop's own line, up to MAX_RUN metres, checked
//                                against everything solid, steep ground and water. It drives in from the far end of it, and
//                                away along it.
//   leg(stop, dir)               farLeg when the stop is near the roads, kerbLeg otherwise.
//
// A leg is a drive path (amazonroads.js drivePath shape: xs, zs, s, rev, hide, L, n) ending (in) or starting (out) at the
// stop, so sampleDrive() puts a vehicle on it. legHeights(P) gives the road's height along it (bridges, level crossings),
// legY(H, d) reads it.
//   stop: { x, z, fx, fz } (where the vehicle stands and the way it faces there), y: its ground (optional)
import { meshHeightAt, railsNear, BLOCKERS } from './world.js';
import { overY } from './roads.js';
import { roadNet, nearestRoad, planWay, drivePath, sampleDrive, shortestFrom } from './amazonroads.js';

export const FAR = 460;          // m: a vehicle on the roads appears and disappears at least this far from where it stops
export const MAX_RUN = 260;      // m: the longest straight run off the roads
export const NEAR_ROAD = 45;     // m: a stop this near the network uses it
const STEP = 4;

// the junction a vehicle comes from (or goes to): the nearest along the roads that is at least FAR away in a straight line
const _far = new Map();
export function farNode(x, z) {
  const key = Math.round(x) + ',' + Math.round(z); if (_far.has(key)) return _far.get(key);
  const N = roadNet(), r = nearestRoad(x, z); if (!r) return null;
  const E = N.edges[r.e], sp = shortestFrom([[E.a, r.t * E.len], [E.b, (1 - r.t) * E.len]]);
  let best = -1, bd = Infinity, fallback = -1, fd = -1;
  for (let k = 0; k < N.nx.length; k++) {
    if (sp.dist[k] === Infinity) continue;
    const d = Math.hypot(N.nx[k] - x, N.nz[k] - z);
    if (d >= FAR && sp.dist[k] < bd) { bd = sp.dist[k]; best = k; }
    if (d > fd) { fd = d; fallback = k; }
  }
  const k = best >= 0 ? best : fallback, out = k >= 0 ? { x: N.nx[k], z: N.nz[k], straight: Math.hypot(N.nx[k] - x, N.nz[k] - z) } : null;
  _far.set(key, out);
  return out;
}

// how far a vehicle (half width hw) can drive in a straight line from (x, z) along (fx, fz) before it meets anything solid,
// ground too steep, water or a railway
export function clearRun(x, z, fx, fz, y = meshHeightAt(x, z), maxL = MAX_RUN, hw = 1.5) {
  const ex = x + fx * maxL, ez = z + fz * maxL, pad = hw + 30;
  const x0 = Math.min(x, ex) - pad, x1 = Math.max(x, ex) + pad, z0 = Math.min(z, ez) - pad, z1 = Math.max(z, ez) + pad;
  const near = BLOCKERS.filter((o) => o.cx > x0 && o.cx < x1 && o.cz > z0 && o.cz < z1 && o.topY > -1e9);
  let lastY = y;
  for (let s = 3; s <= maxL; s += 1) {
    const px = x + fx * s, pz = z + fz * s, gy = meshHeightAt(px, pz);
    if (Math.abs(gy - lastY) > 0.45 || gy < 0.3) return Math.max(0, s - 3);        // a step, a bank, the sea
    lastY = gy;
    if (s % 2 === 1) for (const r of railsNear(px, pz, 2.2)) if (Math.abs(r.y - gy) < 1.6) return Math.max(0, s - 4);    // (no running along or over a railway off the roads)
    for (const o of near) {
      if (!(o.topY > gy + 0.3) || o.botY > gy + 3.2) continue;
      const dx = px - o.cx, dz = pz - o.cz, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos;
      if (Math.abs(lx) < o.halfW + hw && Math.abs(lz) < o.halfL + hw) return Math.max(0, s - 3);
    }
  }
  return maxL;
}

// a straight path through the given points (all on the ground, none hidden)
function straight(pts) {
  const P = pts.map(([x, z]) => ({ x, z, lane: 0 }));
  return drivePath(P);
}
export function kerbLeg(stop, dir, opts = {}) {
  const { x, z, fx, fz } = stop, y = stop.y ?? meshHeightAt(x, z);
  if (dir === 'in') { const L = Math.max(opts.min || 0, clearRun(x, z, -fx, -fz, y, opts.max || MAX_RUN, opts.hw)); return straight([[x - fx * L, z - fz * L], [x, z]]); }
  const L = Math.max(opts.min || 0, clearRun(x, z, fx, fz, y, opts.max || MAX_RUN, opts.hw)); return straight([[x, z], [x + fx * L, z + fz * L]]);
}
export function farLeg(stop, dir) {
  const { x, z, fx, fz } = stop, far = farNode(x, z); if (!far) return null;
  const here = { x, z, f: [fx, fz], exact: [[x, z]] };
  return dir === 'in' ? drivePath(planWay({ x: far.x, z: far.z, f: null }, { ...here, x: x - fx * 6, z: z - fz * 6 }))
    : drivePath(planWay({ ...here, x: x + fx * 6, z: z + fz * 6, exact: [[x, z]] }, { x: far.x, z: far.z, f: null }));
}
export function onRoads(x, z) { const r = nearestRoad(x, z); return !!r && r.d <= NEAR_ROAD; }
export function leg(stop, dir, opts = {}) {
  if (!opts.noRoads && onRoads(stop.x, stop.z)) { const P = farLeg(stop, dir); if (P && P.L > 30 && !P.hide.some(Boolean)) return P; }
  return kerbLeg(stop, dir, opts);
}

// a way with jumps in it (amazonroads.js: where the network does not reach, the vehicle is not drawn): make each jump start
// and end out on a clear straight run, so the vehicle drives on out of sight down the road's line before it is hidden, and
// comes back into sight far down the kerb line of the place it is going to, instead of vanishing or appearing right there.
export function softenJumps(P, maxRun = MAX_RUN) {
  if (!P || !P.hide.some(Boolean)) return P;
  const X = [], Z = [], R = [], H = [];
  const put = (x, z, r, h) => { X.push(x); Z.push(z); R.push(!!r); H.push(!!h); };
  const unit = (ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  for (let i = 0; i < P.n; i++) {
    put(P.xs[i], P.zs[i], P.rev[i], P.hide[i]);
    if (!P.hide[i] || i + 1 >= P.n) continue;
    const ax = P.xs[i], az = P.zs[i], bx = P.xs[i + 1], bz = P.zs[i + 1], gap = Math.hypot(bx - ax, bz - az);
    if (gap < 1) continue;
    const da = i > 0 && !P.hide[i - 1] ? unit(P.xs[i - 1], P.zs[i - 1], ax, az) : unit(ax, az, bx, bz);
    const db = i + 2 < P.n && !P.hide[i + 1] ? unit(bx, bz, P.xs[i + 2], P.zs[i + 2]) : unit(ax, az, bx, bz);
    const ra = clearRun(ax, az, da[0], da[1], undefined, maxRun), rb = clearRun(bx, bz, -db[0], -db[1], undefined, maxRun);
    H[H.length - 1] = false;                                                   // on from A, in sight, along its road's line
    if (ra > 2) put(ax + da[0] * ra, az + da[1] * ra, false, true); else H[H.length - 1] = true;
    if (rb > 2) put(bx - db[0] * rb, bz - db[1] * rb, false, false);           // (then hidden to there, and in sight to B)
  }
  const n = X.length, sArr = new Float64Array(n);
  for (let i = 1; i < n; i++) sArr[i] = sArr[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]);
  return { xs: Float64Array.from(X), zs: Float64Array.from(Z), s: sArr, rev: R, hide: H, L: n ? sArr[n - 1] : 0, n };
}

// the road's height every STEP metres along a path (bridges, level crossings; NaN on a hidden jump)
export function legHeights(P) {
  const n = Math.max(2, Math.ceil(P.L / STEP) + 1), H = new Float32Array(n), o = {};
  for (let i = 0; i < n; i++) {
    sampleDrive(P, i * STEP, o);
    if (o.hide) { H[i] = NaN; continue; }
    let y = overY(o.x, o.z); if (y == null) y = meshHeightAt(o.x, o.z);
    for (const r of railsNear(o.x, o.z, 3)) if (Math.abs(r.y - y) < 1.2) y = Math.max(y, r.y);
    H[i] = y;
  }
  const k = STEP / 8;                                     // no step steeper than 1 in 8 up to a crossing
  for (let i = 1; i < n; i++) if (H[i - 1] - k > H[i]) H[i] = H[i - 1] - k;
  for (let i = n - 2; i >= 0; i--) if (H[i + 1] - k > H[i]) H[i] = H[i + 1] - k;
  return H;
}
export function legY(H, d) { const f = d / STEP, i = Math.min(H.length - 2, Math.max(0, Math.floor(f))), k = Math.min(1, Math.max(0, f - i)); return H[i] + (H[i + 1] - H[i]) * k; }

// put a simple vehicle (a van, a flatbed: one body facing +z) d metres along P, its nose up or down the slope
const _o = { x: 0, z: 0, yaw: 0, hide: false, i: 0 };
export function placeOnLeg(obj, P, H, d, lift = 0.02) {
  sampleDrive(P, d, _o);
  const y = legY(H, d), ya = legY(H, Math.max(0, d - 2.5)), yb = legY(H, Math.min(P.L, d + 2.5));
  obj.position.set(_o.x, (y === y ? y : meshHeightAt(_o.x, _o.z)) + lift, _o.z);
  obj.rotation.order = 'YXZ';
  obj.rotation.set(ya === ya && yb === yb ? -Math.atan2(yb - ya, 5) * (P.rev[_o.i] ? -1 : 1) : 0, _o.yaw, 0);
  return _o;
}
// a smooth start and stop over a run of T seconds: t (0..T) -> 0..1
export function easeRun(t, T, a = 6) {
  const u = Math.min(1, Math.max(0, t / Math.max(1e-6, T))), k = Math.min(0.4, a / Math.max(1, T));
  if (u < k) return u * u / (2 * k * (1 - k));
  if (u > 1 - k) return 1 - (1 - u) * (1 - u) / (2 * k * (1 - k));
  return (u - k / 2) / (1 - k);
}

// ---- the two runs of a vehicle that pulls up at a stop: in (ends at the stop) and out (starts at it) ----
// Where one way is blocked (less than MIN_RUN clear) the vehicle uses the other both ways: it comes up from ahead and turns
// round as it pulls in, or leaves the way it came, turning round as it pulls out.
export const MIN_RUN = 12;
export function stopLegs(stop, opts = {}) {
  let inP = leg(stop, 'in', opts), outP = leg(stop, 'out', opts), inRev = false, outRev = false;
  if (inP.L < MIN_RUN && outP.L >= MIN_RUN) { inP = outP; inRev = true; }
  else if (outP.L < MIN_RUN && inP.L >= MIN_RUN) { outP = inP; outRev = true; }
  const inH = legHeights(inP), outH = outP === inP ? inH : legHeights(outP);
  return { inP, outP, inH, outH, inRev, outRev, stop };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// put obj on its way: phase 'in' (k 0: far away .. 1: at the stop) or 'out' (k 0: at the stop .. 1: far away)
export function placeStop(obj, S, phase, k, lift = 0.02) {
  if (phase === 'in') {
    if (!S.inRev) return placeOnLeg(obj, S.inP, S.inH, k * S.inP.L, lift);
    const d = (1 - k) * S.inP.L, o = placeOnLeg(obj, S.inP, S.inH, d, lift);       // down the out run towards the stop, nose first,
    obj.rotation.y += Math.PI * sstep(6, 16, d); obj.rotation.x *= -1;            // turning round over the last few metres
    return o;
  }
  if (!S.outRev) return placeOnLeg(obj, S.outP, S.outH, k * S.outP.L, lift);
  const d = (1 - k) * S.outP.L, o = placeOnLeg(obj, S.outP, S.outH, d, lift);      // back up the in run, turning round first
  obj.rotation.y += Math.PI * sstep(S.outP.L - 6, S.outP.L - 16, d); obj.rotation.x *= -1;
  return o;
}
// seconds for a run of L metres at a delivery van's pace (it starts and stops gently: easeRun)
export const runSecs = (L, v = 10) => Math.max(4, L / v + 3);
