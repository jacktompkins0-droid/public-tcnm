// f1roads.js — the new roads the Grand Prix Collection's flatbed drives on (f1delivery.js): up Aspen's mountain to
// the lodge, down off the main line to the Sky Mansion's garage at Telluride, up the knoll to Jack's Mansion at
// Durango, and the short links that tie those to the roads already there.
//   planF1Road(id, way, opt)   before the land is shaped: a graded road table (like mtnroad.js), handed to
//                              addTerrainTrack so the ground is cut and filled to it. `way` is a list of [x, z] or
//                              [x, z, y] points (a y pins the height there); the rest follow the land, smoothed and
//                              held to opt.grade (default 10 %). Where it meets a railway on the level it takes
//                              the rails' height and becomes a level crossing.
//   crossingSpotsFor(plan)     the level crossings, in the form crossings.js builds (pushed to roadsFx.crossingSpots)
//   buildF1Road(scene, plan, env)  afterwards: asphalt, lines, guard rails, bridge decks and piers where it is
//                              well above the ground, and walkable decks there.
import * as THREE from 'three';
import { OpenTrack, TrackTable } from './track.js';
import { mergeParts, PART_MAT } from './util.js';

const HALF = 3.6;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// Catmull-Rom through the way points, a point every `step` metres
function spline(way, step) {
  const out = [];
  const P = way.map((p) => [p[0], p[1]]);
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      out.push([f(0), f(1), i + t]);
    }
  }
  const e = P[P.length - 1];
  out.push([e[0], e[1], P.length - 1]);
  return out;
}

export function planF1Road(id, way, opt = {}) {
  const { heightAt, railsNear } = opt.env;
  const grade = opt.grade ?? 0.1, step = 4;
  const pts = spline(way, step);
  // distance along
  const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // heights: the land, or a way point's own y (pinned)
  const y = pts.map((p) => heightAt(p[0], p[1]) + 0.14);
  const pin = new Array(pts.length).fill(false);
  way.forEach((w, i) => {
    if (w.length < 3 || w[2] == null) return;
    let best = 0, bd = Infinity;
    pts.forEach((p, k) => { const d = Math.abs(p[2] - i); if (d < bd) { bd = d; best = k; } });
    y[best] = w[2]; pin[best] = true;
  });
  // level crossings: find where it meets rails (sampled every metre)
  const xs = [];
  {
    let run = null;
    const total = S[S.length - 1];
    const at = (s) => { let k = 1; while (k < S.length - 1 && S[k] < s) k++; const f = (s - S[k - 1]) / ((S[k] - S[k - 1]) || 1); return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f]; };
    for (let s = 0; s <= total; s += 1) {
      const [x, z] = at(s);
      const rn = railsNear(x, z, 2.2).filter((r) => !r.t.__road);
      if (rn.length) {
        const ry = Math.max(...rn.map((r) => r.y));
        if (!run) run = { s0: s, s1: s, ry };
        else { run.s1 = s; run.ry = Math.max(run.ry, ry); }
      } else if (run && s - run.s1 > 6) { xs.push(run); run = null; }
    }
    if (run) xs.push(run);
    for (const c of xs) {
      c.at = (c.s0 + c.s1) / 2;
      [c.x, c.z] = at(c.at);
      const [ax, az] = at(Math.max(0, c.at - 3)), [bx, bz] = at(Math.min(total, c.at + 3));
      const l = Math.hypot(bx - ax, bz - az) || 1;
      c.ux = (bx - ax) / l; c.uz = (bz - az) / l;
      c.halfSpan = (c.s1 - c.s0) / 2 + 0.9;
    }
  }
  // the road comes up level with the rails either side of a crossing
  const fixed = pin.slice();
  for (const c of xs) {
    for (let k = 0; k < pts.length; k++) {
      const d = Math.abs(S[k] - c.at);
      if (d < c.halfSpan + 5) { y[k] = c.ry - 0.07; fixed[k] = true; }
    }
  }
  // smooth (fixed points stay), then hold the grade both ways from the fixed points
  for (let pass = 0; pass < 8; pass++) {
    const y0 = y.slice();
    for (let k = 1; k < y.length - 1; k++) {
      if (fixed[k]) continue;
      const a = Math.max(0, k - 3), b = Math.min(y.length - 1, k + 3);
      let sum = 0; for (let j = a; j <= b; j++) sum += y0[j];
      y[k] = sum / (b - a + 1);
    }
  }
  for (let rep = 0; rep < 3; rep++) {
    for (let k = 1; k < y.length; k++) { const d = S[k] - S[k - 1], lim = grade * d; if (!fixed[k]) y[k] = Math.max(y[k - 1] - lim, Math.min(y[k - 1] + lim, y[k])); }
    for (let k = y.length - 2; k >= 0; k--) { const d = S[k + 1] - S[k], lim = grade * d; if (!fixed[k]) y[k] = Math.max(y[k + 1] - lim, Math.min(y[k + 1] + lim, y[k])); }
  }
  const raw = pts.map((p, k) => [p[0], y[k], p[1]]);
  const table = new OpenTrack(raw, Math.max(256, raw.length * 4), false, { polyline: { x: raw.map((p) => p[0]), y: raw.map((p) => p[1]), z: raw.map((p) => p[2]) } });
  TrackTable.allOpen.pop();                    // a road, not a railway: nothing runs on it but the flatbed
  table.name = 'f1-road-' + id;
  table.__road = true;
  for (const c of xs) c.s = table.closestS(c.x, c.z);
  return { id, table, pts: raw, crossings: xs, len: table.L };
}

export function crossingSpotsFor(plan) {
  return plan.crossings.map((c) => ({
    x: c.x, z: c.z, roadYaw: Math.atan2(c.ux, c.uz), ux: c.ux, uz: c.uz, at: c.s,
    halfSpan: c.halfSpan, halfRoad: HALF, railY: c.ry, roadY: c.ry - 0.1,
    city: false, walk: 0, road: 'f1-' + plan.id, active: false, s: c.s,
  }));
}

export function buildF1Road(scene, plan, env) {
  const { heightAt, addWalkable } = env;
  const table = plan.table, L = table.L;
  const P = new THREE.Vector3(), T = new THREE.Vector3(), group = new THREE.Group();
  group.name = 'f1-road-' + plan.id;
  scene.add(group);
  const frame = (s) => { table.posAt(s, P); table.tanAt(s, T); const il = 1 / (Math.hypot(T.x, T.z) || 1); return { x: P.x, y: P.y, z: P.z, tx: T.x * il, tz: T.z * il, rx: T.z * il, rz: -T.x * il }; };
  const nearX = (s) => plan.crossings.some((c) => Math.abs(c.s - s) < c.halfSpan + 2);
  const n = Math.max(2, Math.round(L / 3)), v = [], idx = [], col = [];
  for (let i = 0; i <= n; i++) {
    const f = frame(L * i / n);
    for (const [o, dy, c] of [[-HALF - 0.9, -1.3, 0.2], [-HALF, 0, 0.115], [HALF, 0, 0.115], [HALF + 0.9, -1.3, 0.2]]) { v.push(f.x + f.rx * o, f.y + dy, f.z + f.rz * o); col.push(c, c, c * 1.04); }
  }
  for (let i = 0; i < n; i++) { const a = i * 4, b = a + 4; for (const k of [0, 1, 2]) idx.push(a + k, a + k + 1, b + k, a + k + 1, b + k + 1, b + k); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; group.add(m);
  const parts = [];
  for (let s = 2; s < L; s += 4) {
    if (nearX(s)) continue;
    const f = frame(s), yaw = Math.atan2(f.tx, f.tz);
    if (Math.round(s / 4) % 3 !== 0) parts.push({ geo: B(0.16, 0.02, 2.6), color: 0xe8c94a, x: f.x, y: f.y + 0.02, z: f.z, ry: yaw });
    for (const o of [-HALF + 0.25, HALF - 0.25]) parts.push({ geo: B(0.14, 0.02, 4.05), color: 0xeeeeee, x: f.x + f.rx * o, y: f.y + 0.02, z: f.z + f.rz * o, ry: yaw });
  }
  const decks = [];
  for (let s = 3; s < L - 2; s += 6) {
    if (nearX(s)) continue;
    const f = frame(s), yaw = Math.atan2(f.tx, f.tz);
    for (const sd of [-1, 1]) {
      const gx = f.x + f.rx * sd * (HALF + 4.5), gz = f.z + f.rz * sd * (HALF + 4.5), drop = f.y - heightAt(gx, gz);
      if (drop > 1.6) { const x = f.x + f.rx * sd * (HALF + 0.35), z = f.z + f.rz * sd * (HALF + 0.35); parts.push({ geo: B(0.12, 0.8, 0.12), color: 0x8a8d92, x, y: f.y + 0.3, z, ry: yaw }, { geo: B(0.08, 0.3, 6.05), color: 0xb9bcc0, x, y: f.y + 0.6, z, ry: yaw }); }
    }
    const under = f.y - heightAt(f.x, f.z);
    if (under > 1.2) {
      parts.push({ geo: B(HALF * 2 + 1.6, 0.7, 6.05), color: 0x9a9690, x: f.x, y: f.y - 0.4, z: f.z, ry: yaw });
      decks.push([f.x, f.z, yaw, f.y]);
      if (Math.round(s / 6) % 3 === 0) for (const sd of [-1, 1]) { const x = f.x + f.rx * sd * 2.6, z = f.z + f.rz * sd * 2.6, h = f.y - 0.7 - heightAt(x, z) + 1; if (h > 0.5) parts.push({ geo: B(1.1, h, 1.1), color: 0x8f8b85, x, y: f.y - 0.7 - h / 2, z, ry: yaw }); }
    }
  }
  if (addWalkable) for (const [x, z, yaw, y] of decks) addWalkable(x, z, yaw, HALF + 0.8, 3.1, y);
  if (parts.length) { const m2 = new THREE.Mesh(mergeParts(parts), PART_MAT); m2.castShadow = true; m2.receiveShadow = true; m2.matrixAutoUpdate = false; group.add(m2); }
  return { group, table, frame };
}
