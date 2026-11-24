// track.js — track curve sampling table, spatial grid, and rail/tie/ballast meshes
import * as THREE from 'three';
import { wrap, UP } from './util.js';
import { buildAlignment, resample, declareRoutes, addPin, addPinZone } from './align.js';
import { groundMaterial } from './gfx/city.js';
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
  // Now refined to the exact closest point on the continuous polyline for accurate y/d on slopes.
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
    // Refine to the closest point on the nearby segments so y follows the slope
    // instead of snapping to a discrete sample (which left vehicles floating on hills).
    const s = refineS(this, bi, x, z);
    const out = new THREE.Vector3();
    this.posAt(s, out);
    const dx = out.x - x, dz = out.z - z;
    const d = Math.hypot(dx, dz);
    if (d > maxR) return null;
    return { d, y: out.y, s, x: out.x, z: out.z };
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
    // the samples run in order along the track, so find where the window starts and stop where it ends
    const cum = this.cum;
    let lo = 0, hi = this.N;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < sLo) lo = mid + 1; else hi = mid; }
    let best = Infinity, bi = -1;
    for (let i = lo; i < this.N; i++) {
      if (cum[i] > sHi) break;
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

// --- drawing track ----------------------------------------------------------------
// Track is drawn in 150 m pieces, each built only when the camera gets near and
// thrown away when it has left:
//   far    ballast bed only (what you can actually see of a railway a mile off)
//   nearer + rails (steel on top, rust down the sides, a proper flared foot)
//   close  + cross-ties, bedded into the ballast, at real spacing
// The old way drew every tie and rail of every line, every frame, wherever you
// were — millions of triangles nobody could see.
export const RAIL_HALF = 0.45;        // half the gauge: this is a three-foot narrow gauge railroad
const CHUNK_LEN = 300;                // bed + rails are built in pieces this long…
const TIE_LEN = 100;                  // …and ties in shorter ones (they are only drawn close by)
const SEG = 2.5;                      // metres between cross-sections on a curve (far fewer on straights)
const TIE_STEP = 0.62;
const TIES_ON = 360, TIES_OFF = 430;
const NEAR_ON = 1250, NEAR_OFF = 1500;   // detailed bed + rails
const FAR_LEN = 2400, FAR_SEG = 8, FAR_HIDE = 6200;
// the far-off stand-in for the bed: one flat band, a hair lower and narrower than
// the real thing so the detailed bed hides it close up
const FAR_BED = [[-1.55, -0.26], [0, -0.26], [0, -0.26], [1.55, -0.26]];
// ballast shoulder (lateral, height from the railhead)
const BED = [[-2.05, -0.68], [-1.3, -0.2], [1.3, -0.2], [2.05, -0.68]];
// rail cross-section, clockwise from the top-left of the head
const RAIL = [[-0.033, 0], [0.033, 0], [0.033, -0.046], [0.068, -0.15], [-0.068, -0.15], [-0.033, -0.046]];
const RAIL_FACES = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 0]];   // (the underside is never seen)

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();
const _c1 = new THREE.Color(), _c2 = new THREE.Color();

let BED_MAT = null;
const RAIL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.72, roughness: 0.36 });
const TIE_MAT = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.93 });
const tieGeo = new THREE.BoxGeometry(1.9, 0.17, 0.24);

const CHUNKS = [];                    // every piece of every track, built or not

function hash1(x, z) {
  const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// cross-sections along one piece: [{ x, y, z, rx, rz }] (rx, rz = unit vector to the left of travel).
// Sampled every `seg` metres, then thinned: a straight, evenly graded stretch
// needs a cross-section only every 40 m, a curve needs them all.
function rings(ch, seg = SEG) {
  const track = ch.track;
  const n = Math.max(1, Math.round((ch.s1 - ch.s0) / seg));
  const step = (ch.s1 - ch.s0) / n;
  const all = new Array(n + 1);
  const end = ch.closed ? Infinity : track.L - 0.01;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(end, ch.s0 + step * i);
    track.posAt(s, _pos);
    track.tanAt(s, _tan);
    const l = Math.hypot(_tan.x, _tan.z) || 1;
    all[i] = { x: _pos.x, y: _pos.y, z: _pos.z, rx: _tan.z / l, rz: -_tan.x / l, g: _tan.y };
  }
  const out = [all[0]];
  let last = all[0], run = 0;
  for (let i = 1; i < n; i++) {
    const r = all[i];
    run += step;
    const turn = 1 - (r.rx * last.rx + r.rz * last.rz);          // 1 - cos(change of heading)
    if (turn > 7e-5 || Math.abs(r.g - last.g) > 0.0018 || run >= 40) { out.push(r); last = r; run = 0; }
  }
  out.push(all[n]);
  return out;
}

function stripGeometry(R, strips, withUv) {
  // strips: [{ a: [lat, y], b: [lat, y], ca, cb }] — each a flat band between two profile points
  const nv = R.length * strips.length * 2;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
  const uv = withUv ? new Float32Array(nv * 2) : null;
  const idx = [];
  let v = 0;
  for (let k = 0; k < strips.length; k++) {
    const st = strips[k];
    // flat normal of the band (in the cross-section plane): turn (b - a) a quarter round
    const dl = st.b[0] - st.a[0], dy = st.b[1] - st.a[1];
    const dn = Math.hypot(dl, dy) || 1;
    const nl = dy / dn, ny = -dl / dn;
    const base = v;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      const shade = withUv ? 0.9 + 0.2 * hash1(Math.round(r.x / 3), Math.round(r.z / 3) + k) : 1;
      for (const [p, c] of [[st.a, st.ca], [st.b, st.cb]]) {
        pos[v * 3] = r.x + r.rx * p[0]; pos[v * 3 + 1] = r.y + p[1]; pos[v * 3 + 2] = r.z + r.rz * p[0];
        nor[v * 3] = r.rx * nl; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = r.rz * nl;
        col[v * 3] = c.r * shade; col[v * 3 + 1] = c.g * shade; col[v * 3 + 2] = c.b * shade;
        if (uv) { uv[v * 2] = pos[v * 3] / 5; uv[v * 2 + 1] = pos[v * 3 + 2] / 5; }
        v++;
      }
    }
    for (let i = 0; i < R.length - 1; i++) {
      const a = base + i * 2, b = a + 2;
      // (rx, rz) is the LEFT of travel and profiles run left to right, so this winding faces outward
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

function buildBed(ch, R, profile = BED, topOnly = false) {
  if (!BED_MAT) BED_MAT = groundMaterial('gravel');
  const top = _c1.set(0xb0a595).clone(), side = _c2.set(0x9a8f80).clone();
  // profile points are given left-to-right in travel terms; lateral here is "to the left", so flip
  const P = profile.map(([l, y]) => [-l, y]);
  const strips = topOnly ? [{ a: P[0], b: P[3], ca: side, cb: side }] : [
    { a: P[0], b: P[1], ca: side, cb: top },
    { a: P[1], b: P[2], ca: top, cb: top },
    { a: P[2], b: P[3], ca: top, cb: side },
  ];
  const m = new THREE.Mesh(stripGeometry(R, strips, true), BED_MAT);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}

function buildRails(ch, R) {
  const steel = new THREE.Color(0xc3c8cf), rust = new THREE.Color(0x70503a), dark = new THREE.Color(0x46332a);
  const strips = [];
  for (const side of [-1, 1]) {
    const P = RAIL.map(([l, y]) => [-(side * RAIL_HALF + l), y]);
    for (const [i, j] of RAIL_FACES) {
      const topFace = i === 0 && j === 1;
      strips.push({
        a: P[i], b: P[j],
        ca: topFace ? steel : (RAIL[i][1] > -0.1 ? rust : dark),
        cb: topFace ? steel : (RAIL[j][1] > -0.1 ? rust : dark),
      });
    }
  }
  const m = new THREE.Mesh(stripGeometry(R, strips, false), RAIL_MAT);
  m.receiveShadow = true;
  m.matrixAutoUpdate = false;
  return m;
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p3 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
function buildTies(ch) {
  const track = ch.track;
  const first = Math.ceil(ch.s0 / TIE_STEP), last = Math.ceil(ch.s1 / TIE_STEP) - 1;
  const count = last - first + 1;
  if (count <= 0) return null;
  const inst = new THREE.InstancedMesh(tieGeo, TIE_MAT, count);
  const end = ch.closed ? Infinity : track.L - 0.01;
  for (let k = 0; k < count; k++) {
    const s = Math.min(end, (first + k) * TIE_STEP);
    track.posAt(s, _pos);
    track.tanAt(s, _tan);
    _e.y = Math.atan2(_tan.x, _tan.z);
    _e.x = -Math.asin(Math.max(-1, Math.min(1, _tan.y)));
    _q.setFromEuler(_e);
    _p3.set(_pos.x, _pos.y - 0.185, _pos.z);
    inst.setMatrixAt(k, _m4.compose(_p3, _q, _one));
    // creosoted timber, no two ties quite alike
    const h = hash1(first + k, 7.3);
    _c1.setRGB(0.085 + h * 0.06, 0.06 + h * 0.04, 0.042 + h * 0.03);
    inst.setColorAt(k, _c1);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.computeBoundingSphere();
  inst.receiveShadow = true;
  inst.matrixAutoUpdate = false;
  return inst;
}

// builds full track for a TrackTable (closed) or an OffsetTrack / OpenTrack (open).
// Returns a Group straight away: the plain far-off bed is there at once, and the
// detailed pieces appear as the camera approaches.
const FARS = [];
export function buildTrackMeshes(track, { closed = true } = {}) {
  const group = new THREE.Group();
  group.name = 'track';
  group.matrixAutoUpdate = false;
  if (!(track.L > 2)) return group;
  const mid = (s0, s1) => track.posAt(Math.min(track.L - 0.01, (s0 + s1) / 2), _pos);
  const nf = Math.max(1, Math.round(track.L / FAR_LEN));
  for (let i = 0; i < nf; i++) {
    const piece = { track, s0: (i / nf) * track.L, s1: ((i + 1) / nf) * track.L, closed };
    const mesh = buildBed(piece, rings(piece, FAR_SEG), FAR_BED, true);
    group.add(mesh);
    mid(piece.s0, piece.s1);
    FARS.push({ group, mesh, lx: _pos.x, ly: _pos.y, lz: _pos.z, x: NaN, z: NaN });
  }
  const n = Math.max(1, Math.round(track.L / CHUNK_LEN));
  for (let i = 0; i < n; i++) {
    const s0 = (i / n) * track.L, s1 = ((i + 1) / n) * track.L;
    mid(s0, s1);
    CHUNKS.push({
      group, track, s0, s1, closed,
      lx: _pos.x, ly: _pos.y, lz: _pos.z,      // centre, in the group's own space
      x: NaN, z: NaN,                          // …and in the world (worked out on first use)
      bed: null, rails: null,
    });
  }
  const nt = Math.max(1, Math.round(track.L / TIE_LEN));
  for (let i = 0; i < nt; i++) {
    const s0 = (i / nt) * track.L, s1 = ((i + 1) / nt) * track.L;
    mid(s0, s1);
    TIE_PIECES.push({ group, track, s0, s1, closed, lx: _pos.x, ly: _pos.y, lz: _pos.z, x: NaN, z: NaN, ties: null });
  }
  return group;
}
const TIE_PIECES = [];

function worldCentre(o) {
  o.group.updateWorldMatrix(true, false);
  _p3.set(o.lx, o.ly, o.lz).applyMatrix4(o.group.matrixWorld);
  o.x = _p3.x; o.z = _p3.z;
}

// Call every frame with the camera position: builds, shows, hides and frees
// track pieces by distance. It looks at a slice of the railway each call and
// builds at most a few pieces at a time, so it cannot cause a hitch.
let lodCursor = 0, farCursor = 0;
// Places away from the camera where the full track (rails and ties) is kept drawn too: the spots the screens in
// Jack's work room are looking at. Without this a far-off camera sees only the plain brown bed.
let PINS = [];
export function setTrackLodPins(list) { PINS = list || []; }
const pinned = (x, z, r) => { for (const p of PINS) if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < r * r) return true; return false; };

// Bandera and Lamy: build the rails and ties around the camera first, so the station
// is finished as you come in instead of popping in after you are standing on it.
const STATION_RUSH = [
  { x: 1650, z: -150 },  // Bandera Junction
  { x: 450, z: -257 },   // Lamy
];

function pieceNear(o, x, z, r2) {
  if (Number.isNaN(o.x)) worldCentre(o);
  const dx = o.x - x, dz = o.z - z;
  return dx * dx + dz * dz <= r2;
}

// Build missing rails and ties inside a circle. Stops after `limit` pieces so one
// frame cannot freeze. Returns how many it built.
export function warmTrack(x, z, rad = 400, limit = 24) {
  const r2 = rad * rad;
  const tieR2 = Math.min(rad, 280) * Math.min(rad, 280);
  let n = 0;
  const railCap = Math.max(1, Math.ceil(limit * 0.55));
  for (const ch of CHUNKS) {
    if (n >= railCap) break;
    if (ch.bed || !pieceNear(ch, x, z, r2)) continue;
    const R = rings(ch);
    ch.bed = buildBed(ch, R);
    ch.rails = buildRails(ch, R);
    ch.group.add(ch.bed, ch.rails);
    n++;
  }
  for (const tp of TIE_PIECES) {
    if (n >= limit) return n;
    if (tp.ties || !pieceNear(tp, x, z, tieR2)) continue;
    tp.ties = buildTies(tp);
    if (tp.ties) tp.group.add(tp.ties);
    n++;
  }
  return n;
}

export function updateTrackLod(x, z, budget = 6) {
  // far-off bed: just switched off beyond the haze
  for (let k = Math.min(FARS.length, 120); k > 0; k--) {
    farCursor = farCursor % FARS.length;
    const f = FARS[farCursor++];
    if (Number.isNaN(f.x)) worldCentre(f);
    const vis = Math.hypot(f.x - x, f.z - z) < FAR_HIDE || (PINS.length > 0 && pinned(f.x, f.z, 900));
    if (f.mesh.visible !== vis) f.mesh.visible = vis;
  }
  for (const p of STATION_RUSH) {
    if ((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 1800 * 1800) {
      warmTrack(x, z, 520, 14);
      break;
    }
  }
  const n = CHUNKS.length;
  if (!n) return;
  for (let k = Math.min(n, 900); k > 0; k--) {
    lodCursor = lodCursor % n;
    const ch = CHUNKS[lodCursor++];
    if (Number.isNaN(ch.x)) worldCentre(ch);
    const d = PINS.length && pinned(ch.x, ch.z, 170) ? 0 : Math.hypot(ch.x - x, ch.z - z);
    if (!ch.bed && d < NEAR_ON) {
      if (budget <= 0) { lodCursor--; return; }
      const R = rings(ch);
      ch.bed = buildBed(ch, R);
      ch.rails = buildRails(ch, R);
      ch.group.add(ch.bed, ch.rails);
      budget--;
    } else if (ch.bed && d > NEAR_OFF) {
      ch.group.remove(ch.bed, ch.rails);
      ch.bed.geometry.dispose(); ch.rails.geometry.dispose();
      ch.bed = ch.rails = null;
    }
  }
  const nt = TIE_PIECES.length;
  for (let k = Math.min(nt, 1200); k > 0; k--) {
    tieCursor = tieCursor % nt;
    const tp = TIE_PIECES[tieCursor++];
    if (Number.isNaN(tp.x)) worldCentre(tp);
    const d = PINS.length && pinned(tp.x, tp.z, 130) ? 0 : Math.hypot(tp.x - x, tp.z - z);
    if (!tp.ties && d < TIES_ON) {
      if (budget <= 0) { tieCursor--; return; }
      tp.ties = buildTies(tp);
      if (tp.ties) tp.group.add(tp.ties);
      budget--;
    } else if (tp.ties && d > TIES_OFF) {
      tp.group.remove(tp.ties); tp.ties.dispose(); tp.ties = null;
    }
  }
}
let tieCursor = 0;
// (for tests) how much track is currently drawn
export function trackLodStats() {
  let bed = 0, rails = 0, ties = 0;
  for (const ch of CHUNKS) { if (ch.bed) bed++; if (ch.rails) rails++; }
  for (const tp of TIE_PIECES) if (tp.ties) ties++;
  return { pieces: CHUNKS.length, far: FARS.length, tiePieces: TIE_PIECES.length, bed, rails, ties };
}

TrackTable.all = [];       // every closed-loop table, for diagnostics (gfx/diag.js)
TrackTable.allOpen = [];   // …and every open (dead-ended) track
