// src/gfx/helmet.js — one shared full-face racing helmet for every helmet in the game (worn by people, on shop
// shelves, in the F1 car, on display walls, Jack's statue).
//
// The shell is one smooth surface, not a ball with boxes stuck on it: an egg shape (longer front to back than it is wide)
// with the chin bar pulled forward, a rear spoiler that grows out of the top of the back and a neck roll that flares at
// the bottom edge. All of these are smooth bumps added to the same surface, so the dome flows into the spoiler and the
// spoiler into the back with no edge or step (the old helmets had a box "fin" stuck on the back of a sphere).
//
// The paint (stripes over the top, the visor, the brow band, the bottom band, the visor pivots, the chin vent) is laid on
// as thin patches of that same surface lifted a hair off it, so each colour meets the next on a clean line and follows
// every curve, the spoiler included. A rubber trim rolls in under the bottom edge so the shell reads as having thickness.
//
// The surface is built round a side-to-side axis through the ears (x): a = angle from the right ear (0) to the left
// ear (PI), b = angle round that axis: 0 is straight ahead (+z), PI/2 is the crown, PI is the back, 3PI/2 under the chin.
// So a stripe over the top is a range of a (x = const), and the visor's top and bottom edges are ranges of b (planes
// through the pivots), the way a real visor opens.
//
//   helmetParts(o)  -> [{ geo, color }]  pieces at the origin, 1 unit = the helmet's half-length r; merge them with
//                      mergeParts / mergeShared / f1car's b.add (each geo is indexed, with smooth normals)
//   helmetGroup(o)  -> THREE.Group of meshes, one shared material (for one-off statues)
// Options: r (half-length, metres; width is 0.86 r, height 0.9 r), color, stripes [colours], stripeW, brow, band,
//   visor, visorTint, trim, pivot, vent, detail ('lo' | 'mid' | 'hi'), spoiler (0..1), y (shift).
import * as THREE from 'three';

const SX = 0.86, SY = 0.9, SZ = 1.0;                         // the egg: width, height, length (as fractions of r)
const PI = Math.PI;
const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const bell = (d, w) => Math.exp(-(d * d) / (2 * w * w));

// the bottom opening: a point of the unit direction (ny, nz) is open below this height; lower at the chin than at the back
const OPEN_Y = (nz) => -0.66 - 0.12 * Math.max(0, nz) + 0.04 * Math.max(0, -nz);

const wrap = (x) => x - Math.round(x / (2 * PI)) * 2 * PI;

// how far out the shell is in the direction (nx, ny, nz) (a unit vector), times the egg
function shellK(nx, ny, nz, spoiler) {
  const b = Math.atan2(ny, nz), side = Math.abs(nx);            // b: 0 ahead, PI/2 the crown, PI behind, -PI/2 under the chin
  let k = 1;
  // rear spoiler: a ridge across the top of the back. It rises slowly out of the crown and drops off faster behind,
  // wide across the middle and fading out before the sides, so it reads as part of the shell.
  if (spoiler > 0) { const d = wrap(b - PI * 0.76), prof = d < 0 ? bell(d, 0.36) : bell(d, 0.14); k += 0.12 * spoiler * prof * sstep(0.7, 0.2, side); }
  k += 0.08 * bell(wrap(b + PI * 0.3), 0.28) * sstep(0.85, 0.3, side);    // chin bar: forward and down under the visor
  k += 0.04 * bell(wrap(b - PI * 1.3), 0.16) * sstep(0.8, 0.3, side);     // neck roll: the back of the bottom edge flares out
  k -= 0.035 * bell(wrap(b - PI * 0.08), 0.22) * sstep(0.75, 0.3, side);  // the face of the visor a little flatter than the dome
  k -= 0.13 * sstep(-0.15, -0.75, ny) * (1 - 0.8 * sstep(0.2, 0.75, nz));  // the lower half tucks in towards the neck (not at the chin)
  return k;
}
function put(nx, ny, nz, lift, spoiler, out) { const k = shellK(nx, ny, nz, spoiler) + lift; return out.set(nx * SX * k, ny * SY * k, nz * SZ * k); }
// side-axis coordinates (a from the right ear, b round the ear-to-ear axis), used for the paint
function point(a, b, lift, spoiler, out) { const sa = Math.sin(a); return put(Math.cos(a), sa * Math.sin(b), sa * Math.cos(b), lift, spoiler, out); }
// crown-axis coordinates (t round the vertical, f down from the crown), used for the shell itself: no pole at the ears
function pointT(t, f, lift, spoiler, out) { const sf = Math.sin(f); return put(sf * Math.sin(t), Math.cos(f), sf * Math.cos(t), lift, spoiler, out); }
// how far down from the crown the shell goes at the heading t (0 ahead)
function edgeF(t) {
  const st = Math.sin(t), ct = Math.cos(t); let lo = 0.3, hi = PI;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, sm = Math.sin(m); if (Math.cos(m) >= OPEN_Y(sm * ct)) lo = m; else hi = m; }
  void st; return lo;
}
// where the paint (side-axis) meets the bottom edge for the ring at angle a: [b0, b1] (b0 under the chin, b1 under the back)
function ringRange(a) {
  const sa = Math.sin(a), ok = (b) => sa * Math.sin(b) >= OPEN_Y(sa * Math.cos(b));
  if (ok(-PI / 2)) return [-PI / 2, PI * 1.5];
  const find = (lo, hi) => { for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; };
  return [find(-PI / 2, PI / 2), find(PI * 1.5, PI / 2)];
}

// a grid patch: at(u, v, out) for u, v in 0..1, nu by nv steps
const _v = new THREE.Vector3();
function grid(nu, nv, at) {
  const pos = [], idx = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { at(i / nu, j / nv, _v); pos.push(_v.x, _v.y, _v.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a patch of the paint in side-axis coordinates: a from a0 to a1, b from fb0(a) to fb1(a)
function patch(a0, a1, na, fb0, fb1, nb, lift, spoiler) {
  return grid(na, nb, (u, v, out) => { const a = a0 + (a1 - a0) * u, b0 = fb0(a); return point(a, b0 + (fb1(a) - b0) * v, lift, spoiler, out); });
}

const DETAIL = { xlo: [9, 10], lo: [14, 16], mid: [22, 28], hi: [36, 48] };   // [half the steps round, steps from the crown to the rim]
const _cache = new Map();

// The pieces, at r = 1 and centred on the middle of the head; scaled and shifted by the caller (or by r and y here).
export function helmetParts({ r = 1, y = 0, color = 0xd4141e, stripes = null, stripeW = 0.1, brow = null, band = null, visor = 0x161d28,
  trim = 0x15171b, pivot = undefined, vent = true, detail = 'mid', spoiler = 1 } = {}) {
  const key = [detail, spoiler, (stripes || []).length, stripeW, !!brow, !!band, pivot !== false, vent].join('|');
  let geos = _cache.get(key);
  if (!geos) { geos = buildGeos(detail, spoiler, (stripes || []).length, stripeW, !!brow, !!band, pivot !== false, vent); _cache.set(key, geos); }
  const cols = { shell: color, visor, trim, brow, band, pivot: pivot || 0x2a2d33, vent: 0x15171b };
  const m = new THREE.Matrix4().makeScale(r, r, r).setPosition(0, y, 0);
  return geos.map(([kind, g, si]) => ({ geo: g.clone().applyMatrix4(m), color: kind === 'stripe' ? stripes[si] : cols[kind] }));   // (copies: some mergers dispose what they are given)
}

function buildGeos(detail, spoiler, nStripes, stripeW, brow, band, pivot, vent) {
  const [NA, NB] = DETAIL[detail] || DETAIL.mid, out = [], NT = NA * 2;
  const L = { xlo: 2.5, lo: 2, mid: 1.3, hi: 1 }[detail] || 1;   // paint stands a little further off a coarser shell, or the shell's flat facets poke through it
  const hi = (a) => ringRange(a)[1];
  // the shell: round the vertical, from the crown down to the bottom edge (the crown is a pole: no seam at the ears).
  // The edge rows are bunched up so the bottom edge stays smooth.
  const ef = []; for (let i = 0; i <= NT; i++) ef.push(edgeF(i / NT * 2 * PI));
  out.push(['shell', grid(NT, NB, (u, v, o) => pointT(u * 2 * PI, ef[Math.round(u * NT)] * (1 - (1 - v) * (1 - v) * 0.15 - 0.85 * (1 - v)), 0, spoiler, o))]);
  // the rubber trim rolling in under the bottom edge
  out.push(['trim', grid(NT, 1, (u, v, o) => { pointT(u * 2 * PI, ef[Math.round(u * NT)], 0, spoiler, o); if (v) o.set(o.x * 0.9, o.y * 0.94 + 0.05, o.z * 0.9); return o; })]);
  if (band) out.push(['band', grid(NT, 2, (u, v, o) => { const f = ef[Math.round(u * NT)]; return pointT(u * 2 * PI, f - 0.12 * (1 - v), 0.005 * L, spoiler, o); })]);
  // the visor: across the front from pivot to pivot, from just below eye level to above it
  const VA = 0.27 * PI, nv = Math.max(6, NA >> 1);
  out.push(['visor', patch(VA, PI - VA, nv, () => -0.03 * PI, () => 0.15 * PI, Math.max(3, NB >> 3), 0.012 * L, spoiler)]);
  if (brow) out.push(['brow', patch(VA - 0.02, PI - VA + 0.02, nv, () => 0.15 * PI, () => 0.185 * PI, 2, 0.008 * L, spoiler)]);
  // stripes over the top, from the brow over the crown and the spoiler and down the back
  for (let s = 0; s < nStripes; s++) {
    const c = PI / 2 + (s - (nStripes - 1) / 2) * stripeW, w = stripeW / 2;
    out.push(['stripe', patch(c - w, c + w, 2, () => 0.19 * PI, (a) => Math.min(hi(a) - (band ? 0.14 : 0.03), PI * 1.3), NB * 2, 0.006 * L, spoiler), s]);
  }
  if (pivot) for (const a0 of [0, PI - 0.05 * PI]) out.push(['pivot', patch(a0, a0 + 0.05 * PI, 2, () => -PI / 2, () => PI * 1.5, 20, 0.014 * L, spoiler)]);
  if (vent) out.push(['vent', patch(0.45 * PI, 0.55 * PI, 3, () => -0.2 * PI, () => -0.14 * PI, 2, 0.01 * L, spoiler)]);
  return out;
}

// A group of meshes in one vertex-coloured material: for one-off big helmets (statues) that want their own shine.
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05 });
export function helmetGeometry(o = {}) {
  const parts = helmetParts(o), gs = [];
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    c.set(p.color); const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); gs.push(g);
  }
  let n = 0; for (const g of gs) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o3 = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o3); N.set(g.attributes.normal.array, o3); C.set(g.attributes.color.array, o3); o3 += g.attributes.position.count * 3; }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return out;
}
export function helmetMesh(o = {}, mat = MAT) { return new THREE.Mesh(helmetGeometry(o), mat); }
