// dieselkit.js — the shared way of building a cab diesel that looks like the real thing:
//   · a body shell: flat painted sides (coachkit.js), a shoulder and roof swept along
//     the body, a sill, a flat back wall
//   · a nose built from rows going up: rounded-off fronts for a Charger or a bulldog
//     F-unit (noseShell), or flat plates with sharp creases for a Genesis (facetNose)
// Every engine file (charger.js, genesis.js, …) supplies its own sizes, paint and details.
import * as THREE from 'three';
import { sweepGeo } from './coachkit.js';

// weld vertices that sit on the same spot so a surface made of patches shades as one
export function weldSmooth(g) {
  const p = g.attributes.position, idx = g.index.array;
  const map = new Map(), pos = [], re = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    let j = map.get(key);
    if (j === undefined) { j = pos.length / 3; map.set(key, j); pos.push(p.getX(i), p.getY(i), p.getZ(i)); }
    re.push(j);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setIndex(Array.from(idx, (i) => re[i]));
  out.computeVertexNormals();
  return out;
}

// turn every triangle to face away from the point `inside`
export function faceOut(g, inside) {
  const p = g.attributes.position, idx = g.index.array;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(p, idx[i]); b.fromBufferAttribute(p, idx[i + 1]); c.fromBufferAttribute(p, idx[i + 2]);
    n.subVectors(b, a).cross(m.subVectors(c, a));
    m.addVectors(a, b).add(c).multiplyScalar(1 / 3).sub(inside);
    if (n.dot(m) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  g.index.needsUpdate = true;
  return g;
}

// A nose. rows: [{ y, L, n, w? }] from the bottom up —
//   L  how far forward of zc the middle of the nose reaches at that height
//   n  how square the corners are (2 = round like a ball, 5 = nearly a box)
//   w  half width at that height (default: halfWidthAt(y), the body's own outline)
// paint(yMid, degrees off dead-ahead, row, col) -> colour of that patch.
// Returns helpers to find the surface again (for lamps, wipers, number boards).
export function noseShell(parts, { rows, cols = 28, zc, halfWidthAt, paint, lid, yRoof }) {
  const wAt = (row) => (row.w != null ? row.w : halfWidthAt(row.y));
  const point = (row, k) => {
    const th = (k / cols - 0.5) * Math.PI, e = 2 / row.n;
    const sn = Math.sin(th), cs = Math.cos(th);
    return new THREE.Vector3(wAt(row) * Math.sign(sn) * Math.pow(Math.abs(sn), e), row.y, zc + row.L * Math.pow(Math.max(0, cs), e));
  };
  const buckets = new Map();
  const add = (color, pts) => {
    let b = buckets.get(color);
    if (!b) { b = []; buckets.set(color, b); }
    for (const p of pts) b.push(p.x, p.y, p.z);
  };
  for (let r = 0; r + 1 < rows.length; r++) {
    const yMid = (rows[r].y + rows[r + 1].y) / 2;
    for (let k = 0; k < cols; k++) {
      const a = point(rows[r], k), b = point(rows[r], k + 1), c = point(rows[r + 1], k + 1), d = point(rows[r + 1], k);
      const col = paint(yMid, Math.abs(((k + 0.5) / cols - 0.5) * 180), r, k);
      if (col != null) add(col, [a, b, c, a, c, d]);          // null: nothing there (an opening)
    }
  }
  if (lid != null) {                       // close the top back to the roof line
    const top = rows[rows.length - 1];
    for (let k = 0; k < cols; k++) add(lid, [point(top, k), point(top, k + 1), new THREE.Vector3(0, yRoof != null ? yRoof : top.y, zc)]);
  }
  const inside = new THREE.Vector3(0, (rows[0].y + rows[rows.length - 1].y) / 2, zc + 0.3);
  for (const [color, arr] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.setIndex([...Array(arr.length / 3).keys()]);
    faceOut(g, inside);
    parts.push({ geo: weldSmooth(g), color });
  }
  // where the nose surface is, at a height and a distance off the centre line
  const zAt = (y, x = 0) => {
    let a = rows[0], b = rows[rows.length - 1];
    for (let i = 1; i < rows.length; i++) if (y <= rows[i].y) { a = rows[i - 1]; b = rows[i]; break; }
    const f = Math.min(1, Math.max(0, (y - a.y) / Math.max(1e-6, b.y - a.y)));
    const L = a.L + (b.L - a.L) * f, n = a.n + (b.n - a.n) * f, w = wAt(a) + (wAt(b) - wAt(a)) * f;
    const sn = Math.min(1, Math.abs(x) / w);
    return zc + L * Math.pow(Math.max(0, 1 - Math.pow(sn, n)), 1 / n);
  };
  // the way the surface faces there (for laying a number board or a lamp flat on it)
  const normalAt = (y, x) => {
    const p0 = new THREE.Vector3(x, y, zAt(y, x));
    const du = new THREE.Vector3(x + 0.05, y, zAt(y, x + 0.05)).sub(p0);
    const dv = new THREE.Vector3(x, y + 0.05, zAt(y + 0.05, x)).sub(p0);
    const n = du.cross(dv).normalize();
    if (n.z < 0) n.negate();
    return { p: p0, n };
  };
  return { zAt, normalAt };
}

// Rows for noseShell from a few key heights: a smooth curve through `ctrl`
// ([{ y, L, n }, …] going up), sampled at the heights in `ys`. Three key points in a
// straight line stay a straight line (a flat windshield), anything else is rounded.
export function smoothRows(ctrl, ys) {
  const at = (y, key) => {
    let i = 0;
    while (i + 2 < ctrl.length && y > ctrl[i + 1].y) i++;
    const p1 = ctrl[i], p2 = ctrl[i + 1], p0 = ctrl[i - 1] || p1, p3 = ctrl[i + 2] || p2;
    const h = p2.y - p1.y, t = Math.min(1, Math.max(0, (y - p1.y) / h));
    const m1 = (p2[key] - p0[key]) / (p2.y - p0.y) * h, m2 = (p3[key] - p1[key]) / (p3.y - p1.y) * h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[key] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[key] + (t3 - t2) * m2;
  };
  return ys.map((y) => ({ y, L: at(y, 'L'), n: at(y, 'n') }));
}

// A nose made of flat plates with sharp creases between them (the GE Genesis is all
// flat steel). rows: from the bottom up, each { y, pts: [[x, z], …] } — half of the
// outline at that height, from the centre line at the front round to where it meets
// the body. Every row has the same number of points (two rows may share a height
// where the outline jumps). paint(yMid, r, k) -> colour of the plate between points
// k and k+1 of rows r and r+1, or null for no plate there.
export function facetNose(parts, { rows, paint, lid, zBack }) {
  const buckets = new Map();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const tri = (color, a, b, c) => {
    if (tmp.subVectors(b, a).cross(tmp2.subVectors(c, a)).lengthSq() < 1e-10) return;     // no area
    let arr = buckets.get(color);
    if (!arr) { arr = []; buckets.set(color, arr); }
    arr.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const P = (row, k, sd) => new THREE.Vector3(sd * row.pts[k][0], row.y, row.pts[k][1]);
  for (let r = 0; r + 1 < rows.length; r++) {
    const A = rows[r], Bq = rows[r + 1], yMid = (A.y + Bq.y) / 2;
    if (Bq.y - A.y < 1e-6) continue;
    for (let k = 0; k + 1 < A.pts.length; k++) {
      const color = paint(yMid, r, k);
      if (color == null) continue;
      for (const sd of [1, -1]) {
        const a = P(A, k, sd), b = P(A, k + 1, sd), c = P(Bq, k + 1, sd), d = P(Bq, k, sd);
        tri(color, a, b, c); tri(color, a, c, d);
      }
    }
  }
  const top = rows[rows.length - 1];
  if (lid != null) {                       // the roof plate, back to the body
    const back = new THREE.Vector3(0, top.y, zBack);
    for (let k = 0; k + 1 < top.pts.length; k++) for (const sd of [1, -1]) tri(lid, P(top, k, sd), P(top, k + 1, sd), back);
  }
  const inside = new THREE.Vector3(0, (rows[0].y + top.y) / 2, zBack + 0.4);
  for (const [color, arr] of buckets) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    g.setIndex([...Array(arr.length / 3).keys()]);
    faceOut(g, inside);
    g.computeVertexNormals();              // no shared corners, so every plate stays flat
    parts.push({ geo: g, color });
  }
  // the outline at any height (half of it), then where the surface is at (y, x)
  const outline = (y) => {
    let a = rows[0], b = rows[rows.length - 1];
    for (let i = 1; i < rows.length; i++) if (y <= rows[i].y) { a = rows[i - 1]; b = rows[i]; break; }
    const f = Math.min(1, Math.max(0, (y - a.y) / Math.max(1e-6, b.y - a.y)));
    return a.pts.map((p, k) => [p[0] + (b.pts[k][0] - p[0]) * f, p[1] + (b.pts[k][1] - p[1]) * f]);
  };
  const zAt = (y, x = 0) => {
    const o = outline(y), ax = Math.abs(x);
    for (let k = 0; k + 1 < o.length; k++) {
      const [x0, z0] = o[k], [x1, z1] = o[k + 1];
      if (ax <= x1 + 1e-6 && x1 - x0 > 1e-6) return z0 + (z1 - z0) * Math.max(0, (ax - x0) / (x1 - x0));
    }
    return o[o.length - 1][1];
  };
  const normalAt = (y, x) => {
    const p0 = new THREE.Vector3(x, y, zAt(y, x));
    const du = new THREE.Vector3(x + 0.03, y, zAt(y, x + 0.03)).sub(p0);
    const dv = new THREE.Vector3(x, y + 0.03, zAt(y + 0.03, x)).sub(p0);
    const n = du.cross(dv).normalize();
    if (n.z < 0) n.negate();
    return { p: p0, n };
  };
  return { zAt, normalAt };
}

// The body behind the nose: shoulder + roof, sills, floor plate, flat back wall.
// shoulder: half outline above the painted side, [[x, y], …] from the top of the side to the roof.
// flat: the shoulder is flat plates with creases (a Genesis), not a curve.
export function bodyShell(parts, { zr, zc, halfW, ySide0, ySill, shoulder, roof, sill, rear, B, flat = false }) {
  const inside = new THREE.Vector3(0, (ySide0 + shoulder[0][1]) / 2, (zr + zc) / 2);
  const full = [...shoulder, ...shoulder.slice().reverse().map(([x, y]) => [-x, y])];
  const g = sweepGeo(full, zr, zc, inside, flat);
  parts.push({ geo: g, color: roof });
  for (const s of [1, -1]) parts.push({ geo: sweepGeo([[s * halfW, ySide0], [s * (halfW - 0.06), ySill], [s * (halfW - 0.26), ySill - 0.04]], zr, zc + 0.05, inside), color: sill });
  parts.push({ geo: B(halfW * 2 - 0.4, 0.1, zc - zr), color: sill, y: ySill - 0.02, z: (zr + zc) / 2 });
  const shape = new THREE.Shape();
  const outline = [[-(halfW - 0.06), ySill], [-halfW, ySide0], ...shoulder.map(([x, y]) => [-x, y]), ...shoulder.slice().reverse(), [halfW, ySide0], [halfW - 0.06, ySill]];
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const back = new THREE.ShapeGeometry(shape);
  back.rotateY(Math.PI);
  parts.push({ geo: back, color: rear, z: zr });
}

// a small lit board with a number on it (number boards)
const boards = new Map();
export function numberBoard(text, w = 0.46, h = 0.2) {
  let mat = boards.get(text);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 56;
    const g = c.getContext('2d');
    g.fillStyle = '#101214'; g.fillRect(0, 0, 128, 56);
    g.fillStyle = '#fff3c4'; g.font = '800 44px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 64, 30);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshBasicMaterial({ map: t });
    boards.set(text, mat);
  }
  const grp = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.06, h + 0.06), FRAME_MAT);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  face.position.z = 0.008;
  grp.add(frame, face);
  return grp;
}
const FRAME_MAT = new THREE.MeshBasicMaterial({ color: 0x0b0c0e });
