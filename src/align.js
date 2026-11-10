// align.js — railway alignment.
//
// Turns a list of control points into a track centre-line the way a railway is
// actually laid out: it follows the points, but no curve is allowed to be
// tighter than a minimum radius. Where the plain spline through the points
// would kink, that stretch is replaced by the widest smooth curve that fits,
// taking as much room on either side as it needs.
//
// Two rules keep every line consistent with every other line:
//   • Junction points — control points where routes split or join — never
//     move, and every route passes through them in the same direction, so a
//     branch always leaves its main line as a smooth turnout.
//   • Each stretch between two fixed points is shaped on its own, from nothing
//     but its own points. Two routes that share a stretch therefore get the
//     exact same track there.
//
// Pure maths (no three.js) so it also runs in Node for route checks.

const REG = new Map();        // control point → the tangent the first-built route gave it
const JUNCTION = new Set();   // control points where routes diverge or merge
const PINS = [];              // extra immovable ground: { x1, z1, x2, z2, r } capsules

const keyOf = (p) => Math.round(p[0] * 20) + '|' + Math.round(p[2] * 20);
const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Tell the builder about every route list up front, so it knows where routes split and join. */
export function declareRoutes(lists) {
  const nb = new Map();
  for (const pts of lists) {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const k = keyOf(pts[i]);
      let e = nb.get(k);
      if (!e) { e = { prev: new Set(), next: new Set() }; nb.set(k, e); }
      e.prev.add(keyOf(pts[(i - 1 + n) % n]));
      e.next.add(keyOf(pts[(i + 1) % n]));
    }
  }
  for (const [k, e] of nb) if (e.prev.size > 1 || e.next.size > 1) JUNCTION.add(k);
}

/** Track within r of this spot must stay exactly where the plain spline puts it (stations, bridges). */
export function addPin(x, z, r = 30) { PINS.push({ x1: x, z1: z, x2: x, z2: z, r }); }
/** Same, for a straight strip (a tunnel bore). */
export function addPinZone(x1, z1, x2, z2, r = 10) { PINS.push({ x1, z1, x2, z2, r }); }
export function isJunction(x, z) { return JUNCTION.has(keyOf([x, 0, z])); }
export function resetAlignment() { REG.clear(); JUNCTION.clear(); PINS.length = 0; }

function inPin(x, z) {
  for (const p of PINS) {
    const dx = p.x2 - p.x1, dz = p.z2 - p.z1;
    const L2 = dx * dx + dz * dz;
    const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - p.x1) * dx + (z - p.z1) * dz) / L2)) : 0;
    const ex = x - (p.x1 + dx * t), ez = z - (p.z1 + dz * t);
    if (ex * ex + ez * ez < p.r * p.r) return true;
  }
  return false;
}

// ---- the widest smooth curve between two points with given directions ---------------------
// A cubic Bézier from P0 (heading t0) to P3 (heading t3); the handle lengths are
// searched for the pair whose tightest point is as gentle as possible.
const HANDLES = [0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.47, 0.55, 0.65, 0.8, 1.0, 1.25];
function bezierMinRadius(x0, z0, x1, z1, x2, z2, x3, z3) {
  let worst = Infinity;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28, u = 1 - t;
    const dx = 3 * u * u * (x1 - x0) + 6 * u * t * (x2 - x1) + 3 * t * t * (x3 - x2);
    const dz = 3 * u * u * (z1 - z0) + 6 * u * t * (z2 - z1) + 3 * t * t * (z3 - z2);
    const ddx = 6 * u * (x2 - 2 * x1 + x0) + 6 * t * (x3 - 2 * x2 + x1);
    const ddz = 6 * u * (z2 - 2 * z1 + z0) + 6 * t * (z3 - 2 * z2 + z1);
    const sp = Math.hypot(dx, dz);
    if (sp < 1e-3) return 0;
    const k = Math.abs(dx * ddz - dz * ddx) / (sp * sp * sp);
    const R = k > 1e-9 ? 1 / k : Infinity;
    if (R < worst) worst = R;
  }
  return worst;
}
function bestCubic(p0x, p0z, t0x, t0z, p3x, p3z, t3x, t3z) {
  const d = Math.hypot(p3x - p0x, p3z - p0z);
  let best = null;
  for (const a of HANDLES) {
    const x1 = p0x + t0x * d * a, z1 = p0z + t0z * d * a;
    for (const b of HANDLES) {
      const x2 = p3x - t3x * d * b, z2 = p3z - t3z * d * b;
      const R = bezierMinRadius(p0x, p0z, x1, z1, x2, z2, p3x, p3z);
      if (!best || R > best.R) best = { R, x1, z1, x2, z2 };
    }
  }
  return best;
}

// ---- one stretch between two fixed points -------------------------------------------------
// bx/by/bz: its samples (first and last stay put). t0/t1: unit headings (x, z) at the ends.
function shapeBlock(bx, by, bz, t0, t1, Rmin, notes) {
  const n = bx.length;
  const S = new Float64Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(bx[i] - bx[i - 1], bz[i] - bz[i - 1]);
  const L = S[n - 1];
  if (L < 6) return { x: bx, y: by, z: bz };
  // even 2 m steps
  const M = Math.max(3, Math.round(L / 2)), ds = L / M;
  const qx = new Float64Array(M + 1), qy = new Float64Array(M + 1), qz = new Float64Array(M + 1);
  for (let i = 0, j = 0; i <= M; i++) {
    const s = Math.min(L, i * ds);
    while (j < n - 2 && S[j + 1] < s) j++;
    const f = S[j + 1] > S[j] ? (s - S[j]) / (S[j + 1] - S[j]) : 0;
    qx[i] = bx[j] + (bx[j + 1] - bx[j]) * f; qy[i] = by[j] + (by[j + 1] - by[j]) * f; qz[i] = bz[j] + (bz[j + 1] - bz[j]) * f;
  }
  qx[0] = bx[0]; qz[0] = bz[0]; qx[M] = bx[n - 1]; qz[M] = bz[n - 1];
  // how sharply the line turns at each node, averaged over a few steps
  const hs = new Float64Array(M);
  for (let j = 0; j < M; j++) hs[j] = Math.atan2(qz[j + 1] - qz[j], qx[j + 1] - qx[j]);
  const turn = new Float64Array(M + 1);
  turn[0] = wrapPi(hs[0] - Math.atan2(t0[1], t0[0]));
  for (let i = 1; i < M; i++) turn[i] = wrapPi(hs[i] - hs[i - 1]);
  turn[M] = wrapPi(Math.atan2(t1[1], t1[0]) - hs[M - 1]);
  const tight = new Uint8Array(M + 1);
  let any = false;
  for (let i = 0; i <= M; i++) {
    let sum = 0, cnt = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(M, i + 2); k++) { sum += turn[k]; cnt++; }
    const kap = Math.abs(sum) / (cnt * ds);
    if (kap > 1.04 / Rmin || Math.abs(turn[i]) > 0.09) { tight[i] = 1; any = true; }
  }
  if (!any) return { x: bx, y: by, z: bz };
  // group tight nodes into runs (gaps under 14 m count as the same curve)
  const runs = [];
  for (let i = 0; i <= M; i++) {
    if (!tight[i]) continue;
    const last = runs[runs.length - 1];
    if (last && i - last[1] <= 7) last[1] = i; else runs.push([i, i]);
  }
  const dirAt = (i) => {
    if (i <= 0) return t0;
    if (i >= M) return t1;
    const dx = qx[i + 1] - qx[i - 1], dz = qz[i + 1] - qz[i - 1], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  const reps = [];                       // accepted replacements: { a, b, c }
  const STEP = 3, maxGrow = Math.ceil((3.2 * Rmin) / ds);
  let floor = 0;
  for (let r = 0; r < runs.length; r++) {
    let [i0, i1] = runs[r];
    let a = Math.max(floor, i0 - STEP), b = Math.min(M, i1 + STEP);
    let best = null, done = false, guard = 0;
    while (!done && guard++ < 400) {
      // swallow the next tight run if the window has reached it
      while (r + 1 < runs.length && b >= runs[r + 1][0] - 1) { r++; i1 = runs[r][1]; b = Math.max(b, Math.min(M, i1 + STEP)); }
      const ta = dirAt(a), tb = dirAt(b);
      const c = bestCubic(qx[a], qz[a], ta[0], ta[1], qx[b], qz[b], tb[0], tb[1]);
      if (!best || c.R > best.c.R) best = { a, b, c };
      if (c.R >= Rmin) { done = true; break; }
      const canA = a > floor && i0 - a < maxGrow, canB = b < M && b - i1 < maxGrow;
      if (!canA && !canB) break;
      if (canA) a = Math.max(floor, a - STEP);
      if (canB) b = Math.min(M, b + STEP);
    }
    if (best) {
      // how tight was it before? only swap in a curve that is clearly better
      let before = Infinity;
      for (let i = Math.max(1, best.a); i <= Math.min(M - 1, best.b); i++) {
        let sum = 0, cnt = 0;
        for (let k = Math.max(0, i - 2); k <= Math.min(M, i + 2); k++) { sum += turn[k]; cnt++; }
        const kap = Math.abs(sum) / (cnt * ds);
        if (kap > 1e-9) before = Math.min(before, 1 / kap);
      }
      if (done || best.c.R > before * 1.25) {
        reps.push(best);
        floor = best.b;
        if (!done && notes) notes.push({ x: Math.round(qx[(best.a + best.b) >> 1]), z: Math.round(qz[(best.a + best.b) >> 1]), radius: Math.round(best.c.R), wanted: Rmin });
      } else {
        floor = i1;
        if (notes) notes.push({ x: Math.round(qx[(i0 + i1) >> 1]), z: Math.round(qz[(i0 + i1) >> 1]), radius: Math.round(before), wanted: Rmin });
      }
    }
  }
  if (!reps.length) return { x: bx, y: by, z: bz };
  const ox = [], oy = [], oz = [];
  let at = 0;
  for (const rp of reps) {
    for (let i = at; i <= rp.a; i++) { ox.push(qx[i]); oy.push(qy[i]); oz.push(qz[i]); }
    const { x1, z1, x2, z2 } = rp.c;
    const x0 = qx[rp.a], z0 = qz[rp.a], x3 = qx[rp.b], z3 = qz[rp.b];
    const len = (rp.b - rp.a) * ds;
    const cnt = Math.max(4, Math.round(len / 2));
    for (let k = 1; k < cnt; k++) {
      const t = k / cnt, u = 1 - t;
      ox.push(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3);
      oz.push(u * u * u * z0 + 3 * u * u * t * z1 + 3 * u * t * t * z2 + t * t * t * z3);
      oy.push(qy[rp.a] + (qy[rp.b] - qy[rp.a]) * t);
    }
    at = rp.b;
  }
  for (let i = at; i <= M; i++) { ox.push(qx[i]); oy.push(qy[i]); oz.push(qz[i]); }
  return { x: ox, y: oy, z: oz };
}

/**
 * Build a centre-line.
 *   points     [[x, y, z], …] control points
 *   closed     a loop (true) or a line with two ends
 *   linear     straight segments between points instead of a spline (yard leads)
 *   minRadius  tightest curve allowed; 0 = leave the plain spline untouched
 *   fixed      [[i0, i1], …] control-point ranges that must not be reshaped
 *              (the lead-in a spur shares with the main line)
 *   shared     true = use the junction rules above (real railway routes)
 * Returns { x, y, z, notes } — a dense polyline and any curves that could not be widened fully.
 */
export function buildAlignment(points, { closed = false, linear = false, minRadius = 0, fixed = [], shared = false } = {}) {
  const n = points.length;
  const dt = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = points[i], b = points[(i + 1) % n];
    dt[i] = Math.max(1e-3, Math.pow((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, 0.25));
  }
  // control tangents: non-uniform (centripetal) Catmull-Rom
  const Mt = new Array(n);
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    let m;
    if (!closed && i === 0) m = [0, 1, 2].map((c) => (points[1][c] - p1[c]) / dt[0]);
    else if (!closed && i === n - 1) m = [0, 1, 2].map((c) => (p1[c] - points[n - 2][c]) / dt[n - 2]);
    else {
      const p0 = points[(i - 1 + n) % n], p2 = points[(i + 1) % n];
      const d0 = dt[(i - 1 + n) % n], d1 = dt[i];
      m = [0, 1, 2].map((c) => (p1[c] - p0[c]) / d0 - (p2[c] - p0[c]) / (d0 + d1) + (p2[c] - p1[c]) / d1);
    }
    if (shared) {
      const k = keyOf(p1), e = REG.get(k);
      if (!e) REG.set(k, { m: m.slice() });
      else if (JUNCTION.has(k)) {
        const dot = (e.m[0] * m[0] + e.m[2] * m[2]) / ((Math.hypot(e.m[0], e.m[2]) * Math.hypot(m[0], m[2])) || 1);
        if (dot > 0.25) m = e.m.slice(); else if (dot < -0.25) m = e.m.map((v) => -v);
      }
    }
    Mt[i] = m;
  }
  // A fixed run is a stretch sampled on another line. Where it hands over to
  // this line's own points, leave it heading exactly the way that other line
  // is heading there (worked out from the run's own last few points), so the
  // new track peels away as a smooth turnout instead of bending inside the run.
  if (!linear) {
    const unit = (a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, (b[1] - a[1]) / l]; };
    const aim = (i, c1, c0) => {
      // c1: chord touching point i, c0: the chord next to it inside the run
      let tx = c1[0] + 0.5 * (c1[0] - c0[0]), tz = c1[1] + 0.5 * (c1[1] - c0[1]);
      const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      const mag = Math.hypot(Mt[i][0], Mt[i][2]) || 1;
      Mt[i] = [tx * mag, c1[2] * mag, tz * mag];
    };
    for (const [i0, i1] of fixed) {
      if (i1 - i0 < 2) continue;
      if (i1 < n - 1) aim(i1, unit(points[i1 - 1], points[i1]), unit(points[i1 - 2], points[i1 - 1]));
      if (i0 > 0) aim(i0, unit(points[i0], points[i0 + 1]), unit(points[i0 + 1], points[i0 + 2]));
    }
  }
  // dense samples, about every 2 m
  const X = [], Y = [], Z = [];
  const ctrlAt = new Int32Array(n);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = points[i], b = points[(i + 1) % n];
    ctrlAt[i] = X.length;
    const cnt = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2));
    const d = dt[i], m0 = Mt[i], m1 = Mt[(i + 1) % n];
    for (let k = 0; k < cnt; k++) {
      const u = k / cnt;
      if (linear) { X.push(a[0] + (b[0] - a[0]) * u); Y.push(a[1] + (b[1] - a[1]) * u); Z.push(a[2] + (b[2] - a[2]) * u); continue; }
      const u2 = u * u, u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      X.push(h00 * a[0] + h10 * d * m0[0] + h01 * b[0] + h11 * d * m1[0]);
      Y.push(h00 * a[1] + h10 * d * m0[1] + h01 * b[1] + h11 * d * m1[1]);
      Z.push(h00 * a[2] + h10 * d * m0[2] + h01 * b[2] + h11 * d * m1[2]);
    }
  }
  if (!closed) { ctrlAt[n - 1] = X.length; const e = points[n - 1]; X.push(e[0]); Y.push(e[1]); Z.push(e[2]); }
  const N = X.length;
  const notes = [];
  if (!(minRadius > 0)) return { x: X, y: Y, z: Z, notes };

  // which samples may not move
  const pin = new Uint8Array(N);
  const ctrlDir = new Map();                 // sample index → exact heading there (for control-point pins)
  const dirOf = (i) => {
    let m = Mt[i];
    if (linear) {
      const last = !closed && i === n - 1;
      const a = points[last ? n - 2 : i], b = points[last ? n - 1 : (i + 1) % n];
      m = [b[0] - a[0], 0, b[2] - a[2]];
    }
    const l = Math.hypot(m[0], m[2]) || 1;
    return [m[0] / l, m[2] / l];
  };
  if (!closed) { pin[0] = 1; pin[N - 1] = 1; ctrlDir.set(0, dirOf(0)); ctrlDir.set(N - 1, dirOf(n - 1)); }
  if (shared) {
    for (let i = 0; i < n; i++) {
      if (JUNCTION.has(keyOf(points[i]))) { pin[ctrlAt[i]] = 1; if (!linear) ctrlDir.set(ctrlAt[i], dirOf(i)); }
    }
    if (PINS.length) for (let i = 0; i < N; i++) if (!pin[i] && inPin(X[i], Z[i])) pin[i] = 1;
  }
  for (const [i0, i1] of fixed) {
    const a = ctrlAt[Math.max(0, i0)], b = ctrlAt[Math.min(n - 1, i1)];
    for (let i = a; i <= b; i++) pin[i] = 1;
  }
  // a loop with nothing fixed: anchor it at its straightest spot
  let start = -1;
  for (let i = 0; i < N; i++) if (pin[i]) { start = i; break; }
  if (start < 0) {
    let bestI = 0, bestT = Infinity;
    for (let i = 0; i < N; i += 4) {
      const a = (i - 6 + N) % N, b = (i + 6) % N;
      const t = Math.abs(wrapPi(Math.atan2(Z[b] - Z[i], X[b] - X[i]) - Math.atan2(Z[i] - Z[a], X[i] - X[a])));
      if (t < bestT) { bestT = t; bestI = i; }
    }
    pin[bestI] = 1; start = bestI;
  }
  // walk from fixed sample to fixed sample, shaping each free stretch on its own
  const ox = [], oy = [], oz = [];
  const at = (i) => (closed ? ((i % N) + N) % N : i);
  const total = closed ? N : N - 1;          // steps to take from `start`
  const headingAt = (i, side) => {           // side −1: arriving at i, +1: leaving i
    const d = ctrlDir.get(i);
    if (d) return d;
    const j = at(i - 1), k = at(i + 1);
    const usePrev = side > 0 ? (closed || i > 0) && pin[j] : !((closed || i < N - 1) && pin[k]);
    const a = usePrev ? j : i, b = usePrev ? i : k;
    const dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1;
    return [dx / l, dz / l];
  };
  let i = 0;
  const first = closed ? start : 0;
  while (i < total) {
    const a = at(first + i);
    let j = i + 1;
    while (j < total && !pin[at(first + j)]) j++;
    const b = at(first + j);
    if (j === i + 1) { ox.push(X[a]); oy.push(Y[a]); oz.push(Z[a]); i = j; continue; }   // fixed → fixed: copy
    const bx = [], by = [], bz = [];
    for (let k = i; k <= j; k++) { const q = at(first + k); bx.push(X[q]); by.push(Y[q]); bz.push(Z[q]); }
    const out = shapeBlock(bx, by, bz, headingAt(a, 1), headingAt(b, -1), minRadius, notes);
    for (let k = 0; k < out.x.length - 1; k++) { ox.push(out.x[k]); oy.push(out.y[k]); oz.push(out.z[k]); }
    i = j;
  }
  if (!closed) { ox.push(X[N - 1]); oy.push(Y[N - 1]); oz.push(Z[N - 1]); }
  return { x: ox, y: oy, z: oz, notes };
}

/** Resample a polyline to `samples` points evenly spaced along its length. */
export function resample(x, y, z, closed, samples) {
  const n = x.length;
  const m = closed ? n + 1 : n;
  const S = new Float64Array(m);
  for (let i = 1; i < m; i++) {
    const a = i - 1, b = i % n;
    S[i] = S[i - 1] + Math.hypot(x[b] - x[a], y[b] - y[a], z[b] - z[a]);
  }
  const L = S[m - 1];
  const px = new Float32Array(samples), py = new Float32Array(samples), pz = new Float32Array(samples);
  let j = 0;
  for (let i = 0; i < samples; i++) {
    const s = closed ? (L * i) / samples : (L * i) / (samples - 1);
    while (j < m - 2 && S[j + 1] < s) j++;
    const a = j, b = (j + 1) % n;
    const f = S[j + 1] > S[j] ? Math.min(1, (s - S[j]) / (S[j + 1] - S[j])) : 0;
    px[i] = x[a] + (x[b] - x[a]) * f; py[i] = y[a] + (y[b] - y[a]) * f; pz[i] = z[a] + (z[b] - z[a]) * f;
  }
  return { px, py, pz };
}

/**
 * Lay a line's heights over real ground, the way a surveyor would: follow the
 * land, but never steeper than `maxGrade`, ignoring bumps narrower than
 * `skip` metres (those become cuttings or tunnels) and easing every change.
 *   line     { x, y, z } from buildAlignment — y is rewritten in place
 *   ground   (x, z) → natural ground height
 *   lockStart / lockEnd   metres at each end whose heights must stay as given
 *                         (where the line shares rails with another line)
 *   anchors  [{ x, z, y, r }] spots that must sit at a set height (stations)
 */
export function fitProfile(line, ground, { maxGrade = 0.022, skip = 420, lockStart = 0, lockEnd = 0, anchors = [], lift = 0.6 } = {}) {
  const n = line.x.length;
  const S = new Float64Array(n);
  for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(line.x[i] - line.x[i - 1], line.z[i] - line.z[i - 1]);
  const L = S[n - 1];
  // work on an even 8 m grid along the line
  const ds = 8, m = Math.max(4, Math.round(L / ds) + 1);
  const gx = new Float64Array(m), gz = new Float64Array(m), g = new Float64Array(m), y0 = new Float64Array(m);
  for (let k = 0, j = 0; k < m; k++) {
    const s = Math.min(L, (k * L) / (m - 1));
    while (j < n - 2 && S[j + 1] < s) j++;
    const f = S[j + 1] > S[j] ? (s - S[j]) / (S[j + 1] - S[j]) : 0;
    gx[k] = line.x[j] + (line.x[j + 1] - line.x[j]) * f; gz[k] = line.z[j] + (line.z[j + 1] - line.z[j]) * f;
    y0[k] = line.y[j] + (line.y[j + 1] - line.y[j]) * f;
    g[k] = ground(gx[k], gz[k]) + lift;
  }
  const step = L / (m - 1);
  const W = Math.max(1, Math.round(skip / 2 / step));
  // 1. knock off bumps narrower than `skip` (running minimum, then running maximum)
  const lo = new Float64Array(m), op = new Float64Array(m);
  for (let k = 0; k < m; k++) { let v = Infinity; for (let q = Math.max(0, k - W); q <= Math.min(m - 1, k + W); q++) if (g[q] < v) v = g[q]; lo[k] = v; }
  for (let k = 0; k < m; k++) { let v = -Infinity; for (let q = Math.max(0, k - W); q <= Math.min(m - 1, k + W); q++) if (lo[q] > v) v = lo[q]; op[k] = v; }
  // 2. smooth
  const smooth = (src, half) => {
    const out = new Float64Array(m), h = Math.max(1, Math.round(half / step));
    for (let k = 0; k < m; k++) {
      let sum = 0, wsum = 0;
      for (let q = Math.max(0, k - h); q <= Math.min(m - 1, k + h); q++) { const w = 1 - Math.abs(q - k) / (h + 1); sum += src[q] * w; wsum += w; }
      out[k] = sum / wsum;
    }
    return out;
  };
  let P = smooth(op, 140);
  // stations and the like: pull the profile to the wanted height around them
  for (const a of anchors) {
    for (let k = 0; k < m; k++) {
      const d = Math.hypot(gx[k] - a.x, gz[k] - a.z);
      if (d < a.r * 2) { const w = d < a.r ? 1 : 1 - (d - a.r) / a.r; P[k] = P[k] + (a.y - P[k]) * w * w * (3 - 2 * w); }
    }
  }
  // 3. keep the shared ends where they are, then limit the grade everywhere:
  //    midway between the gentlest line that stays under P and the one that stays over it
  const kS = Math.min(m - 1, Math.ceil(lockStart / step)), kE = Math.max(0, m - 1 - Math.ceil(lockEnd / step));
  const locked = (k) => k <= kS || k >= kE;
  for (let k = 0; k < m; k++) if (locked(k)) P[k] = y0[k];
  const G = maxGrade * step;
  const under = Float64Array.from(P), over = Float64Array.from(P);
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 1; k < m; k++) { if (!locked(k) && under[k] > under[k - 1] + G) under[k] = under[k - 1] + G; }
    for (let k = m - 2; k >= 0; k--) { if (!locked(k) && under[k] > under[k + 1] + G) under[k] = under[k + 1] + G; }
    for (let k = 1; k < m; k++) { if (!locked(k) && over[k] < over[k - 1] - G) over[k] = over[k - 1] - G; }
    for (let k = m - 2; k >= 0; k--) { if (!locked(k) && over[k] < over[k + 1] - G) over[k] = over[k + 1] - G; }
  }
  for (let k = 0; k < m; k++) if (!locked(k)) P[k] = (under[k] + over[k]) / 2;
  // tie the free part to the locked ends without breaking the grade limit
  for (let k = kS + 1; k < kE; k++) { const a = P[k - 1]; if (P[k] > a + G) P[k] = a + G; else if (P[k] < a - G) P[k] = a - G; }
  for (let k = kE - 1; k > kS; k--) { const a = P[k + 1]; if (P[k] > a + G) P[k] = a + G; else if (P[k] < a - G) P[k] = a - G; }
  // 4. ease the changes of grade
  const Q = smooth(P, 40);
  for (let k = 0; k < m; k++) if (!locked(k)) { const w = Math.min(1, Math.min(k - kS, kE - k) / 12); P[k] = P[k] + (Q[k] - P[k]) * w; }
  // write back
  for (let i = 0, k = 0; i < n; i++) {
    const s = S[i];
    while (k < m - 2 && (k + 1) * step < s) k++;
    const f = Math.min(1, Math.max(0, (s - k * step) / step));
    line.y[i] = P[k] + (P[k + 1] - P[k]) * f;
  }
  return line;
}
