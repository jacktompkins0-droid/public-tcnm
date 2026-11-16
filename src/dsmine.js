// dsmine.js — the old mine at Silverton that you ride a little train around.
// A loop of 60 cm track: a station on the flat behind the main street, in at one timbered mouth at the foot of
// the mountain, round through the old workings by lantern light (a drift, then a big worked-out chamber), and
// out at a second mouth back to the station.
//   - The tunnel is its own closed tube of rock, built here: the ground above is never dug. It is lit by its
//     lanterns, not the sun (plain materials with the light painted in).
//   - Each mouth has a box where the ground is not drawn (world.js addTerrainHole) and timber cribbing built up
//     to the drawn ground, so the hillside neither plugs the mouth nor gapes beside it.
//   - The train is for riding only: it stops at the station, and main.js sits you in a car (boardRide).
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import * as K from './gfx/oldwest.js';

const { Site } = K;
const GAUGE = 0.6, TIE = 0.75;
const V_OUT = 5, V_IN = 3.6, V_CHAMBER = 2.2;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildDsMineRide(scene, rail, env) {
  const { heightAt, addInterior, addTerrainHole } = env;
  const gy = env.meshHeightAt || heightAt;
  const Sv = rail.place.silverton, town = Sv.town, dS = Sv.street, rS = Sv.streetRight;
  const GROUND = Sv.y, RAIL = GROUND + 0.2;                        // the station flat, and the rail tops above it
  const yawTown = (tx, tz) => Math.atan2(rS.x * tx + dS.x * tz, rS.z * tx + dS.z * tz);   // a direction in the town's measure, as a turn

  // ---- the loop, in the town's own measure (x right of the street tracks, z up the street) ----
  const XA = 48, XB = -12, Z0 = 138, ZT = 224, R1 = 10, R2 = 24;
  const T = [];                                                     // points every half metre, [x, z]
  const line = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.5)); for (let i = 0; i < n; i++) T.push([x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };
  const arc = (cx, cz, R, a0, a1) => { const n = Math.max(2, Math.round(Math.abs(a1 - a0) * R / 0.5)); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n; T.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
  const marks = {};
  line(XB + R1, Z0, XA - R1, Z0);                                   // the station
  arc(XA - R1, Z0 + R1, R1, -Math.PI / 2, 0);
  marks.inLeg = T.length; line(XA, Z0 + R1, XA, ZT - R2);           // up to and into the mountain
  arc(XA - R2, ZT - R2, R2, 0, Math.PI / 2);
  marks.top = T.length; line(XA - R2, ZT, XB + R2, ZT);             // across the top: the chamber
  marks.topEnd = T.length; arc(XB + R2, ZT - R2, R2, Math.PI / 2, Math.PI);
  marks.outLeg = T.length; line(XB, ZT - R2, XB, Z0 + R1);          // back down and out
  arc(XB + R1, Z0 + R1, R1, Math.PI, Math.PI * 1.5);
  const N = T.length, P = T.map(([x, z]) => town(x, z)), cum = [0];
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(P[i % N][0] - P[i - 1][0], P[i % N][1] - P[i - 1][1]));
  const L = cum[N];
  const _at = { x: 0, z: 0, dx: 0, dz: 1 };
  const at = (s, out = _at) => {
    s = ((s % L) + L) % L;
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[(lo + 1) % N], seg = cum[lo + 1] - cum[lo], t = seg > 1e-6 ? (s - cum[lo]) / seg : 0, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.dx = (b[0] - a[0]) / l; out.dz = (b[1] - a[1]) / l;
    return out;
  };

  // ---- the two mouths: where the drawn ground first stands well over the roof all across the track ----
  const FLOOR = GROUND, ROOF = 2.6, COVER = 3.5, HALF = 2.05;
  const mouth = (x) => {
    let zP = 200, z0 = 150;
    for (let z = 152; z < 200; z += 0.5) {
      let lo = Infinity, hi = -Infinity;
      for (const u of [-2.2, -1.1, 0, 1.1, 2.2]) { const q = town(x + u, z), h = gy(q[0], q[1]); if (h < lo) lo = h; if (h > hi) hi = h; }
      if (hi <= FLOOR + 0.12) z0 = z;
      if (lo >= FLOOR + COVER) { zP = z; break; }
    }
    return { x, zP, z0 };
  };
  const MA = mouth(XA), MB = mouth(XB);
  const sIn = cum[marks.inLeg] + (MA.zP - (Z0 + R1)), sOut = cum[marks.outLeg] + ((ZT - R2) - MB.zP);
  const sTop = (cum[marks.top] + cum[marks.topEnd]) / 2;             // the middle of the chamber
  const chamber = (s) => 1 - smooth(11, 24, Math.abs(s - sTop));     // 1 in the chamber, 0 in the drift
  const halfW = (s) => 1.3 + 3.9 * chamber(s), roofH = (s) => ROOF + 3.7 * chamber(s);
  const inside = (s) => { s = ((s % L) + L) % L; return s > sIn && s < sOut; };

  // ---- lanterns: one every nine metres of drift, hung from the caps; more, on posts, in the chamber ----
  const lamps = [];
  for (let s = sIn + 4; s < sOut - 2; s += 9) { const c = chamber(s), q = at(s), side = (lamps.length % 2 ? 1 : -1) * (c > 0.5 ? 2.6 : 0.55); lamps.push({ x: q.x + q.dz * side, y: FLOOR + (c > 0.5 ? 2.5 : roofH(s) - 0.45), z: q.z - q.dx * side, s }); }
  for (const [ds, side] of [[-9, -4.2], [0, 4.4], [8, -4.0]]) { const q = at(sTop + ds); lamps.push({ x: q.x + q.dz * side, y: FLOOR + 2.4, z: q.z - q.dx * side, s: sTop + ds }); }
  // how bright a spot in the mine is: lantern light, and daylight a little way in from each mouth
  const WARM = [1.0, 0.8, 0.52], DAY = [0.92, 0.96, 1.0];
  const light = (x, y, z, s, out) => {
    let w = 0.045;
    for (const l of lamps) { if (Math.abs(l.s - s) > 26) continue; const d2 = (l.x - x) ** 2 + (l.y - y) ** 2 + (l.z - z) ** 2; w += 1.5 / (1 + d2 / 3.0); }
    w = Math.min(1.3, w);
    const d = Math.max(0, 1 - Math.min(s - sIn, sOut - s) / 14), day = d * d * 0.62;
    out[0] = WARM[0] * w + DAY[0] * day; out[1] = WARM[1] * w + DAY[1] * day; out[2] = WARM[2] * w + DAY[2] * day;
    return out;
  };

  // ---- the tube of rock, the timber, the floor: plain materials with that light painted in ----
  const _l = [0, 0, 0];
  const rockG = { pos: [], uv: [], col: [], idx: [] }, woodG = { pos: [], col: [], idx: [] };
  const rng = mulberry32(1887);
  const quadW = (g, a, b, c, d, base, s) => {                       // a painted quad in the mine: corners in the world, a base colour
    const n0 = g.pos.length / 3;
    for (const p of [a, b, c, d]) { g.pos.push(p[0], p[1], p[2]); light(p[0], p[1], p[2], s, _l); g.col.push(base[0] * _l[0], base[1] * _l[1], base[2] * _l[2]); }
    g.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
  };
  const boxW = (g, c, ax, up, fw, base, s) => {                     // a timber: centre, half-sizes along its three axes
    const C = (i, j, k) => [c[0] + ax[0] * i + up[0] * j + fw[0] * k, c[1] + ax[1] * i + up[1] * j + fw[1] * k, c[2] + ax[2] * i + up[2] * j + fw[2] * k];
    const sh = (k) => [base[0] * k, base[1] * k, base[2] * k];
    quadW(g, C(-1, -1, 1), C(1, -1, 1), C(1, 1, 1), C(-1, 1, 1), sh(0.9), s); quadW(g, C(1, -1, -1), C(-1, -1, -1), C(-1, 1, -1), C(1, 1, -1), sh(0.9), s);
    quadW(g, C(1, -1, 1), C(1, -1, -1), C(1, 1, -1), C(1, 1, 1), sh(0.62), s); quadW(g, C(-1, -1, -1), C(-1, -1, 1), C(-1, 1, 1), C(-1, 1, -1), sh(0.62), s);
    quadW(g, C(-1, 1, 1), C(1, 1, 1), C(1, 1, -1), C(-1, 1, -1), sh(1.0), s); quadW(g, C(-1, -1, -1), C(1, -1, -1), C(1, -1, 1), C(-1, -1, 1), sh(0.4), s);
  };
  // the outline of the bore at a spot: from the left foot up over the roof to the right foot, [across, up]
  const SHAPE = [[-1, 0], [-0.96, 0.3], [-0.9, 0.6], [-0.74, 0.84], [-0.42, 0.97], [0, 1], [0.42, 0.97], [0.74, 0.84], [0.9, 0.6], [0.96, 0.3], [1, 0]];
  const KN = SHAPE.length, ROCK = [0.86, 0.79, 0.7], GOLD = [1.5, 1.22, 0.55], DIRT = [0.5, 0.44, 0.36], WOODC = [0.36, 0.25, 0.15];
  // a seam of ore: blobs of it in the chamber's walls and roof
  const seam = (i, k, c) => (c > 0.4 && k > 0 && k < KN - 1 ? Math.max(0, Math.sin(i * 0.83 + k * 1.9) * Math.sin(i * 0.41 - k * 1.1 + 2) - 0.78) / 0.22 : 0);
  const rings = [];
  const nR = Math.max(2, Math.round((sOut - sIn) / 1.0));
  for (let i = 0; i <= nR; i++) {
    const s = sIn + (sOut - sIn) * i / nR, q = at(s), hw = halfW(s), h = roofH(s), c = chamber(s), ring = [];
    const ax = q.dz, az = -q.dx, rough = 0.1 + 0.5 * c;
    for (let k = 0; k < KN; k++) {
      const edge = i === 0 || i === nR ? 0 : 1, j = edge * rough * (rng() - 0.35), u = SHAPE[k][0] * (hw + j), v = SHAPE[k][1] * (h + j * 0.8);
      ring.push([q.x + ax * u, FLOOR + v, q.z + az * u]);
    }
    rings.push({ s, ring, q: { x: q.x, z: q.z, dx: q.dx, dz: q.dz }, hw, h, c });
  }
  for (let i = 0; i < nR; i++) {
    const A = rings[i], B = rings[i + 1], sm = (A.s + B.s) / 2;
    let vv = 0;
    for (let k = 0; k < KN - 1; k++) {
      const n0 = rockG.pos.length / 3, len = Math.hypot(A.ring[k + 1][0] - A.ring[k][0], A.ring[k + 1][1] - A.ring[k][1], A.ring[k + 1][2] - A.ring[k][2]);
      for (const [p, uu, v2, ss, g] of [[A.ring[k], A.s, vv, A.s, seam(i, k, A.c)], [B.ring[k], B.s, vv, B.s, seam(i + 1, k, B.c)], [B.ring[k + 1], B.s, vv + len, B.s, seam(i + 1, k + 1, B.c)], [A.ring[k + 1], A.s, vv + len, A.s, seam(i, k + 1, A.c)]]) {
        rockG.pos.push(p[0], p[1], p[2]); rockG.uv.push(uu / 2.6, v2 / 2.6);
        light(p[0], p[1], p[2], ss, _l);
        rockG.col.push((ROCK[0] + (GOLD[0] - ROCK[0]) * g) * _l[0], (ROCK[1] + (GOLD[1] - ROCK[1]) * g) * _l[1], (ROCK[2] + (GOLD[2] - ROCK[2]) * g) * _l[2]);
      }
      rockG.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
      vv += len;
    }
    // the floor
    const n0 = rockG.pos.length / 3, a0 = A.ring[0], a1 = A.ring[KN - 1], b0 = B.ring[0], b1 = B.ring[KN - 1];
    for (const [p, uu, v2, ss] of [[a0, A.s, 0, A.s], [a1, A.s, A.hw * 2, A.s], [b1, B.s, B.hw * 2, B.s], [b0, B.s, 0, B.s]]) {
      rockG.pos.push(p[0], p[1] + 0.02, p[2]); rockG.uv.push(uu / 2.4, v2 / 2.4);
      light(p[0], p[1] + 0.4, p[2], ss, _l); rockG.col.push(DIRT[0] * _l[0], DIRT[1] * _l[1], DIRT[2] * _l[2]);
    }
    rockG.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3);
    // a timber set every two and a half metres of drift: two posts and a cap
    if (i % 2 === 0 && A.c < 0.25 && i > 0) {
      const q = A.q, ax = [q.dz, 0, -q.dx], fw = [q.dx, 0, q.dz], hw = A.hw - 0.16, top = A.h * 0.9;
      for (const sd of [-1, 1]) boxW(woodG, [q.x + ax[0] * hw * sd, FLOOR + top / 2, q.z + ax[2] * hw * sd], [ax[0] * 0.1, 0, ax[2] * 0.1], [0, top / 2, 0], [fw[0] * 0.1, 0, fw[2] * 0.1], WOODC, A.s);
      boxW(woodG, [q.x, FLOOR + top + 0.1, q.z], [ax[0] * (hw + 0.2), 0, ax[2] * (hw + 0.2)], [0, 0.11, 0], [fw[0] * 0.11, 0, fw[2] * 0.11], WOODC, A.s);
      if (i % 4 === 0) for (const u of [-0.5, 0, 0.5]) boxW(woodG, [q.x + ax[0] * hw * u + fw[0] * 1.2, FLOOR + top + 0.26, q.z + ax[2] * hw * u + fw[2] * 1.2], [ax[0] * 0.16, 0, ax[2] * 0.16], [0, 0.03, 0], [fw[0] * 1.3, 0, fw[2] * 1.3], [0.5, 0.39, 0.26], sm);
    }
  }
  // stulls in the chamber: heavy posts from floor to roof, and two ore cars standing on a stub of track
  for (const [ds, side, lean] of [[-13, 3.1, 0.3], [-6, -3.4, -0.2], [-1, 2.9, 0.1], [5, -3.0, 0.25], [11, 3.3, -0.3], [15, -2.6, 0.1]]) {
    const s = sTop + ds, q = at(s), x = q.x + q.dz * side, z = q.z - q.dx * side, h = roofH(s) * 0.86;
    boxW(woodG, [x + q.dx * lean, FLOOR + h / 2, z + q.dz * lean], [q.dz * 0.15, 0, -q.dx * 0.15], [q.dx * lean * 0.15, h / 2, q.dz * lean * 0.15], [q.dx * 0.15, 0, q.dz * 0.15], WOODC, s);
  }
  for (const [ds, side] of [[-4, -3.3], [-1.4, -3.5]]) {
    const s = sTop + ds, q = at(s), x = q.x + q.dz * side, z = q.z - q.dx * side, ax = [q.dz, 0, -q.dx], fw = [q.dx, 0, q.dz];
    boxW(woodG, [x, FLOOR + 0.62, z], [ax[0] * 0.42, 0, ax[2] * 0.42], [0, 0.34, 0], [fw[0] * 0.8, 0, fw[2] * 0.8], [0.3, 0.27, 0.25], s);
    boxW(woodG, [x, FLOOR + 1.02, z], [ax[0] * 0.3, 0, ax[2] * 0.3], [0, 0.1, 0], [fw[0] * 0.6, 0, fw[2] * 0.6], [0.6, 0.55, 0.42], s);
    for (const k of [-0.5, 0.5]) boxW(woodG, [x + fw[0] * k, FLOOR + 0.16, z + fw[2] * k], [ax[0] * 0.36, 0, ax[2] * 0.36], [0, 0.14, 0], [fw[0] * 0.14, 0, fw[2] * 0.14], [0.12, 0.12, 0.12], s);
  }

  // ---- the track: ties and two rails all the way round; painted light inside, daylight outside ----
  const railOut = { pos: [], col: [], idx: [] };
  const plain = (g, a, b, c, d, col) => { const n0 = g.pos.length / 3; for (const p of [a, b, c, d]) { g.pos.push(p[0], p[1], p[2]); g.col.push(col[0], col[1], col[2]); } g.idx.push(n0, n0 + 1, n0 + 2, n0, n0 + 2, n0 + 3); };
  const boxP = (g, c, ax, up, fw, col) => {
    const C = (i, j, k) => [c[0] + ax[0] * i + up[0] * j + fw[0] * k, c[1] + ax[1] * i + up[1] * j + fw[1] * k, c[2] + ax[2] * i + up[2] * j + fw[2] * k];
    plain(g, C(-1, -1, 1), C(1, -1, 1), C(1, 1, 1), C(-1, 1, 1), col); plain(g, C(1, -1, -1), C(-1, -1, -1), C(-1, 1, -1), C(1, 1, -1), col);
    plain(g, C(1, -1, 1), C(1, -1, -1), C(1, 1, -1), C(1, 1, 1), col); plain(g, C(-1, -1, -1), C(-1, -1, 1), C(-1, 1, 1), C(-1, 1, -1), col);
    plain(g, C(-1, 1, 1), C(1, 1, 1), C(1, 1, -1), C(-1, 1, -1), col);
  };
  const TIE_C = [0.3, 0.22, 0.15], RAIL_C = [0.32, 0.3, 0.29];
  for (let s = 0; s < L; s += TIE) {
    const q = at(s), ax = [q.dz, 0, -q.dx], fw = [q.dx, 0, q.dz], c = [q.x, RAIL - 0.13, q.z];
    if (inside(s)) boxW(woodG, c, [ax[0] * 0.55, 0, ax[2] * 0.55], [0, 0.05, 0], [fw[0] * 0.08, 0, fw[2] * 0.08], [0.27, 0.19, 0.12], s);
    else boxP(railOut, c, [ax[0] * 0.55, 0, ax[2] * 0.55], [0, 0.05, 0], [fw[0] * 0.08, 0, fw[2] * 0.08], TIE_C);
  }
  for (let s = 0; s < L; s += 1) {
    const a = at(s, { }), b = at(s + 1, { }), ins = inside(s + 0.5);
    for (const sd of [-1, 1]) {
      const o = GAUGE / 2 * sd;
      const A0 = [a.x + a.dz * (o - 0.03), RAIL - 0.08, a.z - a.dx * (o - 0.03)], A1 = [a.x + a.dz * (o + 0.03), RAIL - 0.08, a.z - a.dx * (o + 0.03)];
      const B0 = [b.x + b.dz * (o - 0.03), RAIL - 0.08, b.z - b.dx * (o - 0.03)], B1 = [b.x + b.dz * (o + 0.03), RAIL - 0.08, b.z - b.dx * (o + 0.03)];
      const up = (p) => [p[0], RAIL, p[2]];
      if (ins) { quadW(woodG, up(A0), up(A1), up(B1), up(B0), [0.34, 0.33, 0.32], s); quadW(woodG, A0, up(A0), up(B0), B0, [0.16, 0.14, 0.13], s); quadW(woodG, up(A1), A1, B1, up(B1), [0.16, 0.14, 0.13], s); }
      else { plain(railOut, up(A0), up(A1), up(B1), up(B0), RAIL_C); plain(railOut, A0, up(A0), up(B0), B0, RAIL_C); plain(railOut, up(A1), A1, B1, up(B1), RAIL_C); }
    }
  }
  const geoOf = (g, uv) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 3)); if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); geo.setIndex(g.idx); geo.computeBoundingSphere(); return geo; };
  const group = new THREE.Group();
  const rockTex = (() => {                                           // blasted rock: mottled, with a few cracks
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), r = mulberry32(77);
    g.fillStyle = '#8f877c'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = (96 + r() * 96) | 0, w = 2 + r() * 10; g.fillStyle = `rgba(${v},${v - 6},${v - 15},0.34)`; g.fillRect(r() * 256, r() * 256, w, w * (0.4 + r())); }
    g.strokeStyle = 'rgba(36,30,25,0.55)';
    for (let i = 0; i < 26; i++) { g.lineWidth = 0.6 + r() * 1.5; g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  })();
  const rockMesh = new THREE.Mesh(geoOf(rockG, true), new THREE.MeshBasicMaterial({ map: rockTex, vertexColors: true, side: THREE.DoubleSide, fog: false }));
  const woodMesh = new THREE.Mesh(geoOf(woodG), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  rockMesh.castShadow = true;                                       // (so the sun does not reach the train in the tunnel)
  const outGeo = geoOf(railOut); outGeo.computeVertexNormals();
  const outMesh = new THREE.Mesh(outGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 }));
  outMesh.receiveShadow = true;
  for (const m of [rockMesh, woodMesh, outMesh]) { m.matrixAutoUpdate = false; group.add(m); }
  // the lanterns themselves: a small bright box each, and a soft glow round it
  {
    const g = { pos: [], col: [], idx: [] };
    for (const l of lamps) boxP(g, [l.x, l.y, l.z], [0.07, 0, 0], [0, 0.11, 0], [0, 0, 0.07], [1, 0.86, 0.52]);
    const m = new THREE.Mesh(geoOf(g), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false }));
    m.matrixAutoUpdate = false; group.add(m);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,232,180,0.95)'); gr.addColorStop(0.3, 'rgba(255,180,90,0.5)'); gr.addColorStop(1, 'rgba(255,140,40,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l.x, l.y, l.z]), 3));
    pg.computeBoundingSphere();
    group.add(new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 1.5, sizeAttenuation: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending })));
  }
  scene.add(group);

  // ---- inside it you can walk, and the camera stays in the tube ----
  for (let s = sIn - 2; s < sOut + 2; s += 3) { const q = at(s), i = Math.max(0, Math.min(nR, Math.round((s - sIn) / (sOut - sIn) * nR))); addInterior(q.x, q.z, Math.atan2(q.dx, q.dz), Math.max(1.0, rings[i].hw - 0.25), 2.1, FLOOR, FLOOR + rings[i].h - 0.15); }

  // ---- outside: the mouths, the bed the track lies on, the station ----
  const S = new Site(), F0 = Site.frame(0, 0, 0, 0), WOOD = 0x5e452c;
  const W3 = (x, z, up = 0) => { const q = town(x, z); return [q[0], gy(q[0], q[1]) + up, q[1]]; };
  for (const M of [MA, MB]) {
    const q = town(M.x, M.zP), yaw = yawTown(0, -1);                // its front looks out of the mountain, down toward the town
    const F = Site.frame(q[0], FLOOR, q[1], yaw);
    K.minePortal(S, F, { w: 2.7, h: ROOF + 0.05, dark: false, sign: M === MA ? 'OLD MINE TOUR' : null });
    // cribbing each side of the way in: logs laid up to the drawn ground, from where the hillside starts to the mouth
    const zs = []; for (let z = M.z0 - 2; z < M.zP - 0.01; z += 1) zs.push(z); zs.push(M.zP);
    for (const sd of [-1, 1]) {
      const topAt = (z) => { let h = FLOOR + 0.5; for (const u of [HALF - 0.4, HALF, HALF + 0.5]) { const p = town(M.x + sd * u, z); h = Math.max(h, gy(p[0], p[1]) + 0.3); } return h; };
      for (let i = 0; i < zs.length - 1; i++) {
        const a = town(M.x + sd * HALF, zs[i]), b = town(M.x + sd * HALF, zs[i + 1]), ha = topAt(zs[i]), hb = topAt(zs[i + 1]);
        const A = [a[0], FLOOR - 0.4, a[1]], B = [b[0], FLOOR - 0.4, b[1]], A1 = [a[0], ha, a[1]], B1 = [b[0], hb, b[1]];
        const ua = zs[i] / 4, ub = zs[i + 1] / 4, U = (h) => (h - FLOOR + 0.4) / 4, LOGC = 0x7a5c40;
        S.tri('log', F0, A, B, B1, [[ua, 0], [ub, 0], [ub, U(hb)]], LOGC); S.tri('log', F0, A, B1, A1, [[ua, 0], [ub, U(hb)], [ua, U(ha)]], LOGC);
        S.tri('log', F0, B, A, A1, [[ub, 0], [ua, 0], [ua, U(ha)]], LOGC); S.tri('log', F0, B, A1, B1, [[ub, 0], [ua, U(ha)], [ub, U(hb)]], LOGC);
        S.beam(F0, A1, B1, 0.28, WOOD);
        if (i % 2 === 0) S.beam(F0, [a[0], FLOOR - 0.4, a[1]], [a[0], ha + 0.15, a[1]], 0.24, WOOD);
      }
    }
    // the floor of the way in, from wall to wall
    { const z0 = M.z0 - 3.6, a = town(M.x - HALF - 0.1, z0), b = town(M.x + HALF + 0.1, z0), c = town(M.x + HALF + 0.1, M.zP + 0.3), d = town(M.x - HALF - 0.1, M.zP + 0.3);
      S.quad('dirt', F0, [a[0], FLOOR + 0.03, a[1]], [b[0], FLOOR + 0.03, b[1]], [c[0], FLOOR + 0.03, c[1]], [d[0], FLOOR + 0.03, d[1]], [0, 0, 1.05, (M.zP - z0) / 4], 0x5a4c3a, true); }
    // boards from the cap up to the grass over the mouth
    { const a = town(M.x - HALF - 0.1, M.zP), b = town(M.x + HALF + 0.1, M.zP); let top = FLOOR + ROOF + 0.9; for (let u = -HALF; u <= HALF; u += 0.5) { const p = town(M.x + u, M.zP + 0.6); top = Math.max(top, gy(p[0], p[1]) + 0.35); }
      S.quad('plank', F0, [b[0], FLOOR + ROOF + 0.3, b[1]], [a[0], FLOOR + ROOF + 0.3, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], [0, 0, 1.1, (top - FLOOR - ROOF) / 4], 0x8a6f52); }
    // the ground is not drawn across the way in
    const mid = town(M.x, (M.z0 + M.zP) / 2);
    addTerrainHole(mid[0], FLOOR + 1.3, mid[1], yawTown(0, 1), HALF - 0.05, 2.5, (M.zP - M.z0) / 2 + 0.6);
    const pre = town(M.x, M.z0 - 1.6);                             // …nor for a step before it, where the grass has just begun to rise
    addTerrainHole(pre[0], FLOOR + 0.3, pre[1], yawTown(0, 1), 1.2, 0.5, 1.8);
  }
  // the bed: a strip of trodden dirt under the track wherever it is in the open
  for (let s = sOut - 0.5; s < L + sIn + 0.5; s += 1.5) {
    const a = at(s, { }), b = at(s + 1.5, { }), w = 1.1;
    const pt = (q, k) => [q.x + q.dz * k, FLOOR + 0.05, q.z - q.dx * k];
    S.quad('dirt', F0, pt(a, -w), pt(a, w), pt(b, w), pt(b, -w), [0, s / 5, 0.45, (s + 1.5) / 5], 0x5a4c3a, true);
  }
  // the station: a low deck on the town side of the track, a shelter with the name on it, a lamp at each end
  const stMid = town((XA + XB) / 2, Z0 - 2.4), stF = Site.frame(stMid[0], GROUND, stMid[1], yawTown(0, 1));     // its front is the track
  K.platform(S, stF, 16, 2.4, { h: 0.34 });
  { const q = town((XA + XB) / 2, Z0 - 6.2), F = Site.frame(q[0], GROUND + 0.06, q[1], yawTown(0, 1)); S.box(F, 0, -0.5, 0, 6.2, 1.0, 3.8, 0xffffff, 0, 'stone'); K.railShed(S, F, { w: 6, d: 3.6, sign: 'MINE TRAIN', pal: { body: 0x8a7a5c, trim: 0x4a3a2c, accent: 0x4a3a2c } }); }
  for (const sx of [-7.2, 7.2]) K.lampPost(S, stF, sx, -0.7);
  K.bench(S, stF, -3.5, -0.75); K.barrel(S, stF, 5.6, -0.7); K.crate(S, stF, 6.5, -0.6, 0.7);
  { const p = W3(XA + 5, Z0 + 14); K.lumber(S, Site.frame(p[0], p[1], p[2], 0.4), 4, 1.5, 1.0, 0x9a7a52); const r = W3(XB - 6, Z0 + 16); K.rockPile(S, Site.frame(r[0], r[1], r[2], 0), 3.6, 1.8, 0x8a8478, 21); }
  S.build(scene, env.addBlocker, env.addWalkable);

  // ---- the train: a little engine and three open cars ----
  const mat = (c, r = 0.8, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const M_IRON = mat(0x2f2f31, 0.6, 0.5), M_BODY = mat(0x7a2f24, 0.7, 0.1), M_WOOD = mat(0x6e4f32, 0.9), M_SEAT = mat(0x8a6a44, 0.9), M_BRASS = mat(0xb8923a, 0.4, 0.7);
  const box = (g, m, w, h, d, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  const wheels = (g, zs) => { for (const z of zs) for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 14), M_IRON); w.rotation.z = Math.PI / 2; w.position.set(sx * GAUGE / 2, 0.17, z); g.add(w); } };
  const makeEngine = () => {
    const g = new THREE.Group();
    box(g, M_IRON, 0.86, 0.14, 2.3, 0, 0.36, 0);                    // frame
    box(g, M_BODY, 0.8, 0.52, 1.25, 0, 0.7, 0.42);                  // the hood over the works
    box(g, M_IRON, 0.84, 0.05, 1.3, 0, 0.98, 0.42);
    box(g, M_BODY, 0.8, 0.3, 0.8, 0, 0.58, -0.68);                  // the driver's well
    for (const sx of [-0.39, 0.39]) { box(g, M_IRON, 0.04, 0.34, 0.04, sx, 0.9, -0.3); box(g, M_IRON, 0.04, 0.34, 0.04, sx, 0.9, -1.04); box(g, M_IRON, 0.04, 0.04, 0.78, sx, 1.07, -0.67); }   // a rail each side of the driver
    box(g, M_SEAT, 0.6, 0.08, 0.32, 0, 0.78, -0.8);
    box(g, M_BRASS, 0.2, 0.2, 0.14, 0, 1.12, 1.1);                  // the headlamp
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false, fog: false })); glow.position.set(0, 1.12, 1.18); g.add(glow);
    box(g, M_IRON, 0.5, 0.1, 0.12, 0, 0.36, 1.2); box(g, M_IRON, 0.5, 0.1, 0.12, 0, 0.36, -1.2);
    wheels(g, [-0.6, 0.6]);
    return g;
  };
  const makeCar = () => {
    const g = new THREE.Group();
    box(g, M_IRON, 0.8, 0.1, 2.1, 0, 0.36, 0);
    box(g, M_WOOD, 0.96, 0.06, 2.1, 0, 0.44, 0);                    // floor
    for (const sx of [-0.48, 0.48]) box(g, M_WOOD, 0.05, 0.36, 2.1, sx, 0.64, 0);
    for (const z of [-1.03, 1.03]) box(g, M_WOOD, 0.96, 0.36, 0.05, 0, 0.64, z);
    for (const z of [-0.55, 0.45]) { box(g, M_SEAT, 0.84, 0.06, 0.34, 0, 0.72, z); box(g, M_SEAT, 0.84, 0.3, 0.05, 0, 0.9, z - 0.19); }
    wheels(g, [-0.62, 0.62]);
    return g;
  };
  const cars = [{ g: makeEngine(), off: 1.2 }, { g: makeCar(), off: 3.75 }, { g: makeCar(), off: 6.15 }, { g: makeCar(), off: 8.55 }];
  for (const c of cars) scene.add(c.g);
  const S_STOP = cum[0] + (XA - R1 - (XB + R1)) / 2 + 5.4;           // the engine's nose when the train stands at the deck
  let sFront = S_STOP, v = 0, state = 'wait', timer = 12, run = 0;
  const _q = { }, _q2 = { };
  const place = () => {
    for (const c of cars) {
      const a = at(sFront - c.off + 0.55, _q), b = at(sFront - c.off - 0.55, _q2);
      c.g.position.set((a.x + b.x) / 2, RAIL - 0.17 + 0.0, (a.z + b.z) / 2);
      c.g.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
    }
  };
  place();
  const boardAt = town((XA + XB) / 2 + 1.5, Z0 - 2.2);
  const ride = {
    name: 'mine train', emoji: '⛏', board: { x: boardAt[0], z: boardAt[1] - 2 }, mounts: cars.slice(1).map((c) => c.g),
    seat: { x: 0, y: 0.5, z: 0.3 }, camDist: 4, eye: new THREE.Vector3(0, 1.42, 0.22),
  };
  return {
    ride, group,
    get waiting() { return state === 'wait'; },
    // leave soon (someone has just sat down)
    depart(inSec = 4) { if (state === 'wait') timer = Math.min(timer, inSec); },
    // how near the standing train is to a spot (null while it is away)
    near(x, z) { if (state !== 'wait') return null; let d = Infinity; for (const c of cars.slice(1)) d = Math.min(d, Math.hypot(c.g.position.x - x, c.g.position.z - z)); return d; },
    update(dt) {
      if (state === 'wait') { timer -= dt; if (timer <= 0) { state = 'run'; run = 0; } return; }
      const mid = sFront - 4, left = ((S_STOP - sFront) % L + L) % L;
      let want = inside(mid) ? (chamber(((mid % L) + L) % L) > 0.3 ? V_CHAMBER : V_IN) : V_OUT;
      if (run > 30 && left < 16) want = Math.min(want, Math.max(0.35, left * 0.42));
      v += Math.max(-1.4 * dt, Math.min(0.9 * dt, want - v));
      const step = v * dt;
      if (run > 30 && left <= step + 0.02) { sFront = S_STOP; v = 0; state = 'wait'; timer = 18; }
      else { sFront += step; run += step; }
      place();
    },
    // for tests
    info() { return { L, sIn, sOut, sTop, MA, MB, sFront, state, v, lamps: lamps.length }; },
    skipTo(s) { sFront = s; state = 'run'; run = 40; v = 0; place(); },
  };
}
