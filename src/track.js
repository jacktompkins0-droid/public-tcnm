// track.js — track curve sampling table, spatial grid, and rail/tie/ballast meshes
import * as THREE from 'three';
import { wrap, UP } from './util.js';
import { buildAlignment, resample, declareRoutes, addPin, addPinZone } from './align.js';
export { buildAlignment, fitProfile } from './align.js';

const GRID_CELL = 64;

// Precomputed arc-length table over a closed CatmullRom loop.
// All train motion and terrain carving samples this.
export class TrackTable {
  // opts.minRadius > 0 makes this a real railway line: its curves are widened to
  // at least that radius and it follows the shared-junction rules in align.js.
  // Without it (roads, flight paths…) the points are joined by a plain spline.
  // opts.polyline = { x, y, z } builds the table straight from a ready-made line.
  constructor(points, samples = 8192, opts = {}) {
    TrackTable.all.push(this);
    this.ctrl = points;
    this.minRadius = opts.minRadius || 0;
    this.N = samples;
    this.tx = new Float32Array(samples); this.ty = new Float32Array(samples); this.tz = new Float32Array(samples);
    this.cum = new Float64Array(samples + 1);
    this.notes = [];
    if (opts.polyline || this.minRadius > 0) {
      const line = opts.polyline || buildAlignment(points, { closed: true, minRadius: this.minRadius, shared: opts.shared !== false });
      if (line.notes) this.notes = line.notes;
      const r = resample(line.x, line.y, line.z, true, samples);
      this.px = r.px; this.py = r.py; this.pz = r.pz;
    } else {
      const vecs = points.map(p => new THREE.Vector3(p[0], p[1], p[2]));
      const curve = new THREE.CatmullRomCurve3(vecs, true, 'centripetal', 0.5);
      this.px = new Float32Array(samples); this.py = new Float32Array(samples); this.pz = new Float32Array(samples);
      for (let i = 0; i < samples; i++) {
        const p = curve.getPoint(i / samples);
        this.px[i] = p.x; this.py[i] = p.y; this.pz[i] = p.z;
      }
    }
    let total = 0;
    for (let i = 1; i < samples; i++) {
      total += Math.hypot(this.px[i] - this.px[i - 1], this.py[i] - this.py[i - 1], this.pz[i] - this.pz[i - 1]);
      this.cum[i] = total;
    }
    total += Math.hypot(this.px[0] - this.px[samples - 1], this.py[0] - this.py[samples - 1], this.pz[0] - this.pz[samples - 1]); // close the loop
    this.cum[samples] = total;
    this.L = total;

    // central-difference tangents
    for (let i = 0; i < samples; i++) {
      const a = (i + samples - 1) % samples, b = (i + 1) % samples;
      let dx = this.px[b] - this.px[a], dy = this.py[b] - this.py[a], dz = this.pz[b] - this.pz[a];
      const len = Math.hypot(dx, dy, dz) || 1;
      this.tx[i] = dx / len; this.ty[i] = dy / len; this.tz[i] = dz / len;
    }

    // spatial grid of sample indices for nearest-track queries
    this.grid = new Map();
    for (let i = 0; i < samples; i += 3) {
      const key = this._key(this.px[i], this.pz[i]);
      let arr = this.grid.get(key);
      if (!arr) { arr = []; this.grid.set(key, arr); }
      arr.push(i);
    }
  }

  // A second track running exactly parallel to `src`, `lateral` metres to its
  // left (negative = right), optionally running the other way round.
  static parallel(src, lateral, reverse = false, samples = src.N) {
    const n = src.N, x = new Array(n), y = new Array(n), z = new Array(n);
    for (let i = 0; i < n; i++) {
      const l = Math.hypot(src.tx[i], src.tz[i]) || 1;
      const k = reverse ? n - 1 - i : i;
      // (tz, -tx) is left of travel
      x[k] = src.px[i] + (src.tz[i] / l) * lateral; y[k] = src.py[i]; z[k] = src.pz[i] - (src.tx[i] / l) * lateral;
    }
    const t = new TrackTable(src.ctrl, samples, { polyline: { x, y, z } });
    t.minRadius = src.minRadius;
    return t;
  }

  // set-up for real railway lines (see align.js)
  static declareRoutes(lists) { declareRoutes(lists); }
  static addPin(x, z, r) { addPin(x, z, r); }
  static addPinZone(x1, z1, x2, z2, r) { addPinZone(x1, z1, x2, z2, r); }

  _key(x, z) { return Math.floor(x / GRID_CELL) + '_' + Math.floor(z / GRID_CELL); }

  _index(s) {
    s = wrap(s, this.L);
    let lo = 0, hi = this.N;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid; else hi = mid;
    }
    const span = this.cum[lo + 1] - this.cum[lo];
    return { i: lo, f: span > 1e-9 ? (s - this.cum[lo]) / span : 0 };
  }

  posAt(s, out) {
    const { i, f } = this._index(s);
    const j = (i + 1) % this.N;
    return out.set(
      this.px[i] + (this.px[j] - this.px[i]) * f,
      this.py[i] + (this.py[j] - this.py[i]) * f,
      this.pz[i] + (this.pz[j] - this.pz[i]) * f,
    );
  }

  tanAt(s, out) {
    const { i, f } = this._index(s);
    const j = (i + 1) % this.N;
    out.set(
      this.tx[i] + (this.tx[j] - this.tx[i]) * f,
      this.ty[i] + (this.ty[j] - this.ty[i]) * f,
      this.tz[i] + (this.tz[j] - this.tz[i]) * f,
    );
    return out.normalize();
  }

  // nearest track sample within maxR; returns { d, y, s } or null
  nearest(x, z, maxR = 80) {
    const cells = Math.ceil(maxR / GRID_CELL);
    const cx = Math.floor(x / GRID_CELL), cz = Math.floor(z / GRID_CELL);
    let best = Infinity, bi = -1;
    for (let gx = cx - cells; gx <= cx + cells; gx++) {
      for (let gz = cz - cells; gz <= cz + cells; gz++) {
        const arr = this.grid.get(gx + '_' + gz);
        if (!arr) continue;
        for (const i of arr) {
          const dx = this.px[i] - x, dz = this.pz[i] - z;
          const d2 = dx * dx + dz * dz;
          if (d2 < best) { best = d2; bi = i; }
        }
      }
    }
    if (bi < 0) return null;
    const d = Math.sqrt(best);
    if (d > maxR) return null;
    return { d, y: this.py[bi], s: this.cum[bi], x: this.px[bi], z: this.pz[bi] };
  }

  // find s of the closest point to (x, z) — used to anchor stations
  closestS(x, z) {
    let best = Infinity, bi = 0;
    for (let i = 0; i < this.N; i += 2) {
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return refineS(this, bi, x, z);
  }

  // The same search, kept to one stretch of the line: sLo..sHi (which may run
  // through s = 0). For lines that pass the same spot twice.
  closestSIn(x, z, sLo, sHi) {
    sLo = wrap(sLo, this.L); sHi = wrap(sHi, this.L);
    const through = sLo > sHi;
    let best = Infinity, bi = -1;
    for (let i = 0; i < this.N; i++) {
      const c = this.cum[i];
      if (through ? (c < sLo && c > sHi) : (c < sLo || c > sHi)) continue;
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return bi < 0 ? this.closestS(x, z) : refineS(this, bi, x, z);
  }
}

// The coarse searches above only look at samples. This finishes the job: the
// exact s of the nearest point on the few track segments around sample bi, so
// two tables that share a stretch of rail agree on where a switch is to the
// centimetre (a train changing tables there must not lurch).
function refineS(t, bi, x, z) {
  const N = t.N, closed = !t.open;
  let best = Infinity, bs = t.cum[bi];
  for (let k = -2; k < 2; k++) {
    let i = bi + k;
    if (closed) i = (i + N) % N;
    else if (i < 0 || i > N - 2) continue;
    const j = closed ? (i + 1) % N : i + 1;
    const ax = t.px[i], az = t.pz[i];
    const dx = t.px[j] - ax, dz = t.pz[j] - az;
    const L2 = dx * dx + dz * dz;
    if (L2 < 1e-12) continue;
    const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const ex = x - (ax + dx * f), ez = z - (az + dz * f);
    const d2 = ex * ex + ez * ez;
    if (d2 < best) { best = d2; bs = t.cum[i] + (t.cum[i + 1] - t.cum[i]) * f; }
  }
  return bs;
}

// An OPEN stretch of track (spur lines, yard tracks): same sampled-table
// interface as TrackTable but with two dead ends instead of a loop.
// Trains must never run past the ends — main.js enforces bumpers/transfers.
export class OpenTrack {
  // opts.minRadius > 0: a real railway track — curves widened to that radius.
  // opts.fixed = [[i0, i1], …]: control-point ranges to leave untouched (a lead-in
  // that must stay exactly on the main line it shares).
  constructor(points, samples = 1024, linear = false, opts = {}) {
    TrackTable.allOpen.push(this);
    this.ctrl = points;
    this.open = true;
    this.minRadius = opts.minRadius || 0;
    this.notes = [];
    this.N = samples;
    this.px = new Float32Array(samples); this.py = new Float32Array(samples); this.pz = new Float32Array(samples);
    this.tx = new Float32Array(samples); this.ty = new Float32Array(samples); this.tz = new Float32Array(samples);
    this.cum = new Float64Array(samples + 1);
    if (opts.polyline || (this.minRadius > 0 && points.length >= 2)) {
      const line = opts.polyline || buildAlignment(points, { closed: false, linear, minRadius: this.minRadius, fixed: opts.fixed || [] });
      this.notes = line.notes || [];
      const r = resample(line.x, line.y, line.z, false, samples);
      this.px = r.px; this.py = r.py; this.pz = r.pz;
    } else if (linear && points.length >= 2) {
      const segs = [];
      let total = 0;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        segs.push({ a, b, len, start: total });
        total += len;
      }
      for (let i = 0; i < samples; i++) {
        const dist = total * (i / (samples - 1));
        let seg = segs[segs.length - 1];
        for (const s of segs) {
          if (dist <= s.start + s.len || s === segs[segs.length - 1]) { seg = s; break; }
        }
        const t = seg.len > 1e-6 ? Math.min(1, (dist - seg.start) / seg.len) : 0;
        this.px[i] = seg.a[0] + (seg.b[0] - seg.a[0]) * t;
        this.py[i] = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
        this.pz[i] = seg.a[2] + (seg.b[2] - seg.a[2]) * t;
      }
    } else {
      const vecs = points.map(p => new THREE.Vector3(p[0], p[1], p[2]));
      const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);
      const prev = curve.getPoint(0);
      for (let i = 0; i < samples; i++) {
        const p = i === 0 ? prev : curve.getPoint(i / (samples - 1));
        this.px[i] = p.x; this.py[i] = p.y; this.pz[i] = p.z;
      }
    }
    let prevx = this.px[0], prevy = this.py[0], prevz = this.pz[0];
    let total = 0;
    for (let i = 0; i < samples; i++) {
      if (i > 0) {
        total += Math.hypot(this.px[i] - prevx, this.py[i] - prevy, this.pz[i] - prevz);
        prevx = this.px[i]; prevy = this.py[i]; prevz = this.pz[i];
      }
      this.cum[i] = total;
    }
    this.cum[samples] = total;
    this.L = total;
    for (let i = 0; i < samples; i++) {
      const a = Math.max(0, i - 1), b = Math.min(samples - 1, i + 1);
      let dx = this.px[b] - this.px[a], dy = this.py[b] - this.py[a], dz = this.pz[b] - this.pz[a];
      const len = Math.hypot(dx, dy, dz) || 1;
      this.tx[i] = dx / len; this.ty[i] = dy / len; this.tz[i] = dz / len;
    }
    this.grid = new Map();
    for (let i = 0; i < samples; i += 3) {
      const key = this._key(this.px[i], this.pz[i]);
      let arr = this.grid.get(key);
      if (!arr) { arr = []; this.grid.set(key, arr); }
      arr.push(i);
    }
  }

  _key(x, z) { return Math.floor(x / GRID_CELL) + '_' + Math.floor(z / GRID_CELL); }

  _index(s) {
    s = Math.max(0, Math.min(this.L - 1e-4, s)); // clamp — no wrapping on open track
    let lo = 0, hi = this.N - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid; else hi = mid;
    }
    const span = this.cum[lo + 1] - this.cum[lo];
    return { i: lo, f: span > 1e-9 ? (s - this.cum[lo]) / span : 0 };
  }

  posAt(s, out) {
    const { i, f } = this._index(s);
    const j = Math.min(this.N - 1, i + 1);
    return out.set(
      this.px[i] + (this.px[j] - this.px[i]) * f,
      this.py[i] + (this.py[j] - this.py[i]) * f,
      this.pz[i] + (this.pz[j] - this.pz[i]) * f,
    );
  }

  tanAt(s, out) {
    const { i, f } = this._index(s);
    const j = Math.min(this.N - 1, i + 1);
    out.set(
      this.tx[i] + (this.tx[j] - this.tx[i]) * f,
      this.ty[i] + (this.ty[j] - this.ty[i]) * f,
      this.tz[i] + (this.tz[j] - this.tz[i]) * f,
    );
    return out.normalize();
  }

  nearest(x, z, maxR = 80) {
    const cells = Math.ceil(maxR / GRID_CELL);
    const cx = Math.floor(x / GRID_CELL), cz = Math.floor(z / GRID_CELL);
    let best = Infinity, bi = -1;
    for (let gx = cx - cells; gx <= cx + cells; gx++) {
      for (let gz = cz - cells; gz <= cz + cells; gz++) {
        const arr = this.grid.get(gx + '_' + gz);
        if (!arr) continue;
        for (const i of arr) {
          const dx = this.px[i] - x, dz = this.pz[i] - z;
          const d2 = dx * dx + dz * dz;
          if (d2 < best) { best = d2; bi = i; }
        }
      }
    }
    if (bi < 0) return null;
    const d = Math.sqrt(best);
    if (d > maxR) return null;
    return { d, y: this.py[bi], s: this.cum[bi], x: this.px[bi], z: this.pz[bi] };
  }

  closestS(x, z) {
    let best = Infinity, bi = 0;
    for (let i = 0; i < this.N; i += 2) {
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return refineS(this, bi, x, z);
  }

  // Same search, but only along the part of the track after minS.
  // Lead-in and rejoin can share the same ground, so the nearest sample
  // is sometimes the start of the spur instead of the far end.
  closestSAfter(minS, x, z) {
    let best = Infinity, bi = -1;
    for (let i = 0; i < this.N; i += 2) {
      if (this.cum[i] < minS) continue;
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return bi < 0 ? this.L : Math.max(minS, refineS(this, bi, x, z));
  }

  closestSIn(x, z, sLo, sHi) {
    let best = Infinity, bi = -1;
    for (let i = 0; i < this.N; i++) {
      const c = this.cum[i];
      if (c < sLo || c > sHi) continue;
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) { best = d2; bi = i; }
    }
    return bi < 0 ? this.closestS(x, z) : refineS(this, bi, x, z);
  }
}

// Build the second main track: same loop offset to the other side,
// reversed so trains on it run the opposite way around the railroad.
export function offsetLoopPoints(points, lateral) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p = points[i], a = points[(i - 1 + n) % n], b = points[(i + 1) % n];
    let tx = b[0] - a[0], tz = b[2] - a[2];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    // (tz, -tx) is left of travel; negative lateral puts the track on the right
    out.push([p[0] + tz * lateral, p[1], p[2] - tx * lateral]);
  }
  out.reverse();
  return out;
}

// A "virtual track" running parallel to a slice of the main line —
// used for decorative yard and industry sidings. Implements the same
// posAt/tanAt/L interface the builders and parked cars need.
export class OffsetTrack {
  constructor(table, s0, s1, offset) {
    this.table = table; this.s0 = s0; this.offset = offset;
    this.L = s1 - s0;
    this._t = new THREE.Vector3();
  }
  posAt(s, out) {
    const ms = this.s0 + s;
    this.table.posAt(ms, out);
    this.table.tanAt(ms, this._t);
    const rx = this._t.z, rz = -this._t.x; // right = cross(tan, up), horizontal
    const rl = Math.hypot(rx, rz) || 1;
    out.x += (rx / rl) * this.offset;
    out.z += (rz / rl) * this.offset;
    return out;
  }
  tanAt(s, out) { return this.table.tanAt(this.s0 + s, out); }
}

// --- mesh builders ----------------------------------------------------------
const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();

// horizontal right vector (perpendicular to tangent)
function rightOf(tan, out) {
  out.set(tan.z, 0, -tan.x);
  const l = out.length() || 1;
  return out.multiplyScalar(1 / l);
}

// Extruded rectangle strip following the track: top face + both sides.
function buildRibbon(track, step, lateral, halfW, yTop, depth, color, closed) {
  const n = Math.max(2, Math.round(track.L / step));
  const rings = n + 1;
  const verts = new Float32Array(rings * 4 * 3);
  const right = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * track.L;
    track.posAt(closed ? s : Math.min(s, track.L - 0.01), _pos);
    track.tanAt(s, _tan);
    rightOf(_tan, right);
    const cx = _pos.x + right.x * lateral, cz = _pos.z + right.z * lateral;
    const yT = _pos.y + yTop, yB = yT - depth;
    const o = i * 12;
    // TL, TR, BL, BR
    verts[o] = cx - right.x * halfW; verts[o + 1] = yT; verts[o + 2] = cz - right.z * halfW;
    verts[o + 3] = cx + right.x * halfW; verts[o + 4] = yT; verts[o + 5] = cz + right.z * halfW;
    verts[o + 6] = cx - right.x * halfW; verts[o + 7] = yB; verts[o + 8] = cz - right.z * halfW;
    verts[o + 9] = cx + right.x * halfW; verts[o + 10] = yB; verts[o + 11] = cz + right.z * halfW;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 4, b = (i + 1) * 4;
    // wound so the top faces UP and the sides face OUTWARD (FrontSide culling)
    idx.push(a, b, a + 1, b, b + 1, a + 1);             // top
    idx.push(a + 2, b + 2, a, b + 2, b, a);             // left side
    idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3); // right side
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

const tieGeo = new THREE.BoxGeometry(1.9, 0.13, 0.45);
const tieMat = new THREE.MeshLambertMaterial({ color: 0x6e4a2f, flatShading: true });

function buildTies(track, closed) {
  const step = 1.3;
  const count = Math.floor(track.L / step);
  if (!(count > 0)) return new THREE.Group();
  const inst = new THREE.InstancedMesh(tieGeo, tieMat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const sc = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const s = i * step;
    track.posAt(s, _pos);
    track.tanAt(s, _tan);
    e.y = Math.atan2(_tan.x, _tan.z);
    e.x = -Math.asin(Math.max(-1, Math.min(1, _tan.y)));
    q.setFromEuler(e);
    p.set(_pos.x, _pos.y - 0.19, _pos.z);
    m.compose(p, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.receiveShadow = true;
  return inst;
}

// builds full track for a TrackTable (closed) or OffsetTrack (open)
export function buildTrackMeshes(track, { closed = true } = {}) {
  const group = new THREE.Group();
  if (!(track.L > 2)) return group;
  group.add(buildRibbon(track, 2.6, 0, 1.75, -0.26, 0.45, 0x9b8a72, closed)); // ballast
  group.add(buildTies(track, closed));
  group.add(buildRibbon(track, 2.0, -0.45, 0.09, 0, 0.16, 0x8a8a92, closed)); // left rail
  group.add(buildRibbon(track, 2.0, 0.45, 0.09, 0, 0.16, 0x8a8a92, closed)); // right rail
  group.matrixAutoUpdate = false;
  return group;
}

TrackTable.all = [];       // every closed-loop table, for diagnostics (gfx/diag.js)
TrackTable.allOpen = [];   // …and every open (dead-ended) track
