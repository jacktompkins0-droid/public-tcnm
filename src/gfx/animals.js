// gfx/animals.js — four-legged animals made of smooth parts (balls and tapered tubes), for any place that needs one:
// a model in a shop, a statue, a herd in a field. The body plan is the one alaska-wildlife.js uses for its moose and
// bears (a barrel, shoulders, haunches, four jointed legs, neck, head, muzzle, ears, eyes), with a table of real
// sizes per kind, and the extra parts (horns, antlers, trunk, mane, hump) added per kind.
//
//   animalParts(kind, pose = 0, { lo }) -> [{ geo, color }]  (lo: fewer sides, for small shop models)   facing +z, feet on y = 0, real size in metres (merge with mergeParts)
//   ANIMALS                                            the kinds: { name, h (shoulder height, m) } — no snakes, ever
//
// pose: 0 standing, 1 head down (grazing), 2 walking. Shoulder heights are the real ones of a grown animal.
import * as THREE from 'three';

let LO = false;                                                   // fewer sides: for small models on a shop shelf
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1), _mid = new THREE.Vector3();
// a tapered tube from a to b (radius ra at a, rb at b)
export function seg(a, b, ra, rb = ra, n = 8) {
  if (LO) n = Math.min(n, 5);
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = Math.max(1e-4, _v.length()), g = new THREE.CylinderGeometry(rb, ra, L, n, 1);
  _q.setFromUnitVectors(_up, _v.normalize());
  return g.applyMatrix4(_m.compose(_mid.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _one));
}
// an ellipsoid at c; pitch tips its +z end down, roll tips its +x end up
// (Not THREE.SphereGeometry: in the game that is given at least 728 triangles however few are asked for, and an animal
// is forty of them. A ball of radius 1 with n sides and `rings` rings, as alaska-wildlife.js does.)
const _spheres = new Map();
function unitSphere(n, rings) {
  const key = n * 100 + rings; if (_spheres.has(key)) return _spheres.get(key).clone();
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++) { const v = j / rings * Math.PI; for (let i = 0; i <= n; i++) { const u = i / n * 2 * Math.PI; pos.push(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i + 1, b = j * (n + 1) + i, c = (j + 1) * (n + 1) + i, d = (j + 1) * (n + 1) + i + 1;
    if (j !== 0) idx.push(a, b, d);
    if (j !== rings - 1) idx.push(b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  _spheres.set(key, g); return g.clone();
}
// a plain ball of radius r with few sides (for small things: fruit, models)
export function lowBall(r, n = 10) { return unitSphere(n, Math.max(4, n - 4)).scale(r, r, r); }
export function ball(c, rx, ry = rx, rz = rx, pitch = 0, roll = 0, n = 12) {
  if (LO) n = Math.min(n, 7);
  const g = unitSphere(n, Math.max(4, n - 4)).scale(rx, ry, rz);
  if (roll) g.rotateZ(roll);
  if (pitch) g.rotateX(pitch);
  return g.translate(c[0], c[1], c[2]);
}

// h: back at the shoulder; len: the barrel; g: its radius; neck/rise: neck length and how steeply it rises; hl/hr: head
// length and radius; legR: lower leg radius. Colours: col body, leg lower legs, hoof feet, noseCol muzzle.
const SPEC = {
  longhorn: { h: 1.45, len: 1.9, g: 0.4, hump: 0.08, col: 0xb5652e, leg: 0x9a5426, legR: 0.06, neck: 0.42, rise: 0.15, neckR: 0.62, hl: 0.5, hr: 0.16, muzzle: 0.95, pitch: 0.75, ear: 0.09, tail: 0.04, noseCol: 0xe9d6c0, spots: 0xf1e6d6 },
  bison: { h: 1.7, len: 2.1, g: 0.5, hump: 0.42, col: 0x4a3222, leg: 0x2f2016, legR: 0.075, neck: 0.32, rise: -0.25, neckR: 0.8, hl: 0.52, hr: 0.25, muzzle: 0.85, pitch: 1.05, ear: 0.07, tail: 0.04, front: 0x2e1f15 },
  horse: { h: 1.55, len: 1.75, g: 0.36, hump: 0.02, col: 0x7a4a26, leg: 0x2b1d14, legR: 0.045, neck: 0.85, rise: 0.75, neckR: 0.55, hl: 0.62, hr: 0.13, muzzle: 0.9, pitch: 1.0, ear: 0.1, tail: 0.06, mane: 0x241812 },
  zebra: { h: 1.35, len: 1.55, g: 0.33, hump: 0.02, col: 0xf2efe8, leg: 0xf2efe8, legR: 0.042, neck: 0.75, rise: 0.75, neckR: 0.55, hl: 0.55, hr: 0.12, muzzle: 0.9, pitch: 1.0, ear: 0.11, tail: 0.05, mane: 0x17181b, stripes: 0x17181b, noseCol: 0x2a2a2a },
  elephant: { h: 3.2, len: 3.0, g: 0.95, hump: 0.1, col: 0x8d8a85, leg: 0x85827d, legR: 0.27, neck: 0.3, rise: 0.3, neckR: 0.6, hl: 0.9, hr: 0.6, muzzle: 0.7, pitch: 0.5, ear: 0.0, tail: 0.05, hoof: 0x6e6b66 },
  giraffe: { h: 2.8, len: 1.7, g: 0.42, hump: 0.15, col: 0xd9a65a, leg: 0xe8d2a8, legR: 0.06, neck: 2.1, rise: 0.88, neckR: 0.45, hl: 0.62, hr: 0.14, muzzle: 0.85, pitch: 0.9, ear: 0.12, tail: 0.05, spots: 0x7a4a22 },
  lion: { h: 1.15, len: 1.6, g: 0.33, hump: 0.04, col: 0xc9a066, leg: 0xc29a60, legR: 0.07, neck: 0.32, rise: 0.4, neckR: 0.8, hl: 0.42, hr: 0.2, muzzle: 0.75, pitch: 0.35, ear: 0.06, tail: 0.04, hoof: 0xb89058, mane: 0x7a4a22, noseCol: 0xe6caa0 },
  tiger: { h: 1.0, len: 1.75, g: 0.31, hump: 0.02, col: 0xe07b1e, leg: 0xe07b1e, legR: 0.07, neck: 0.3, rise: 0.3, neckR: 0.8, hl: 0.4, hr: 0.19, muzzle: 0.75, pitch: 0.3, ear: 0.06, tail: 0.04, hoof: 0xf2efe8, stripes: 0x17181b, noseCol: 0xf2efe8 },
  grizzly: { h: 1.15, len: 1.6, g: 0.42, hump: 0.2, col: 0x5a3a22, leg: 0x3e2817, legR: 0.1, neck: 0.3, rise: 0.05, neckR: 0.72, hl: 0.5, hr: 0.27, muzzle: 0.5, hoof: 0x2a1c14, pitch: 0.3, ear: 0.085, noseCol: 0x7a5c40, tail: 0.04 },
  polar: { h: 1.3, len: 1.9, g: 0.45, hump: 0.08, col: 0xf1ede2, leg: 0xe9e4d6, legR: 0.11, neck: 0.55, rise: 0.15, neckR: 0.62, hl: 0.5, hr: 0.22, muzzle: 0.6, hoof: 0x2a2a2a, pitch: 0.35, ear: 0.06, noseCol: 0xe6e0d0, tail: 0.04 },
  moose: { h: 1.85, len: 2.0, g: 0.47, hump: 0.22, col: 0x33241a, leg: 0x6b5d50, legR: 0.062, neck: 0.75, rise: 0.45, neckR: 0.62, hl: 0.62, hr: 0.17, muzzle: 1.05, pitch: 0.55, ear: 0.13, tail: 0.05 },
  deer: { h: 1.0, len: 1.1, g: 0.25, hump: 0.04, col: 0x8a5a32, leg: 0x7a4e2a, legR: 0.03, neck: 0.5, rise: 0.7, neckR: 0.6, hl: 0.32, hr: 0.09, muzzle: 0.8, pitch: 0.5, ear: 0.08, rump: 0xf1e6d6, tail: 0.05 },
  rhino: { h: 1.7, len: 2.5, g: 0.62, hump: 0.12, col: 0x8a857d, leg: 0x7d786f, legR: 0.14, neck: 0.3, rise: 0.0, neckR: 0.75, hl: 0.75, hr: 0.3, muzzle: 0.8, pitch: 0.75, ear: 0.1, tail: 0.04, hoof: 0x5e5a54 },
  hippo: { h: 1.5, len: 2.6, g: 0.7, hump: 0.04, col: 0x8a7078, leg: 0x7a6068, legR: 0.18, neck: 0.2, rise: 0.0, neckR: 0.85, hl: 0.75, hr: 0.42, muzzle: 1.0, pitch: 0.2, ear: 0.05, tail: 0.04, noseCol: 0xc99aa0, hoof: 0x5a464c },
  wolf: { h: 0.8, len: 1.0, g: 0.22, hump: 0.04, col: 0x8a8580, leg: 0xb8b2aa, legR: 0.03, neck: 0.3, rise: 0.45, neckR: 0.75, hl: 0.3, hr: 0.11, muzzle: 0.75, pitch: 0.45, ear: 0.07, tail: 0.06, noseCol: 0xd9d4cc },
  goat: { h: 1.0, len: 1.2, g: 0.29, hump: 0.04, col: 0xf2efe6, leg: 0xe8e4da, legR: 0.045, neck: 0.32, rise: 0.55, neckR: 0.7, hl: 0.33, hr: 0.11, muzzle: 0.75, pitch: 0.5, ear: 0.06, tail: 0.04 },
  camel: { h: 1.9, len: 1.7, g: 0.42, hump: 0.05, col: 0xc9a46a, leg: 0xc29c62, legR: 0.06, neck: 1.0, rise: 0.35, neckR: 0.5, hl: 0.5, hr: 0.13, muzzle: 0.9, pitch: 0.4, ear: 0.05, tail: 0.04 },
  dog: { h: 0.58, len: 0.72, g: 0.16, hump: 0.02, col: 0xd9a45a, leg: 0xcf9a50, legR: 0.03, neck: 0.24, rise: 0.6, neckR: 0.75, hl: 0.24, hr: 0.1, muzzle: 0.8, pitch: 0.35, ear: 0.075, tail: 0.05, hoof: 0xb8884a },   // (Dec 2026) a golden retriever, for the neighbourhoods
  armadillo: { h: 0.22, len: 0.45, g: 0.13, hump: 0.25, col: 0x9a8a78, leg: 0x7a6a58, legR: 0.018, neck: 0.06, rise: 0.0, neckR: 0.6, hl: 0.13, hr: 0.045, muzzle: 0.6, pitch: 0.6, ear: 0.03, tail: 0.02, bands: 0x7d6e5e },
};
export const ANIMALS = {
  longhorn: { name: 'Texas Longhorn' }, bison: { name: 'American Bison' }, horse: { name: 'Quarter Horse' }, zebra: { name: 'Zebra' },
  elephant: { name: 'African Elephant' }, giraffe: { name: 'Giraffe' }, lion: { name: 'Lion' }, tiger: { name: 'Tiger' }, grizzly: { name: 'Grizzly Bear' },
  polar: { name: 'Polar Bear' }, moose: { name: 'Moose' }, deer: { name: 'White-Tailed Deer' }, rhino: { name: 'Rhino' }, hippo: { name: 'Hippo' },
  wolf: { name: 'Grey Wolf' }, goat: { name: 'Mountain Goat' }, camel: { name: 'Camel' }, armadillo: { name: 'Armadillo' }, dog: { name: 'Golden Retriever' },
};
for (const [k, a] of Object.entries(ANIMALS)) a.h = SPEC[k].h;

// A four-legged animal facing +z. Returns its parts and at(f, u, s): a point f forward of the middle of the head, u above, s to the side.
function quadruped(o, pose) {
  const parts = [], add = (geo, color) => parts.push({ geo, color });
  const { h, len, g } = o, yb = h - g * 0.95, zf = len * 0.36, zr = -len * 0.36;
  add(ball([0, yb, 0], g * 0.92, g * 0.95, len * 0.5), o.col);                                               // the barrel
  add(ball([0, yb + g * (0.12 + o.hump), zf * 0.85], g * 0.9, g * (1.02 + o.hump), len * 0.27), o.front || o.col);   // shoulders
  add(ball([0, yb + g * 0.05, zr * 0.9], g * 0.9, g * 0.95, len * 0.26), o.rump || o.col);                   // haunches
  add(ball([0, yb + g * 0.35, -len * 0.5 - o.tail * 0.5], o.tail, o.tail * 1.7, o.tail, -0.5), o.rump || o.col);
  const top = yb - g * 0.1;
  [[1, zf, 0], [-1, zf, 1], [1, zr, 1], [-1, zr, 0]].forEach(([sx, z, ph]) => {
    const sw = pose === 2 ? (ph ? 0.17 : -0.17) * h : 0;                     // walking: the diagonal pairs swing together
    const x = sx * g * 0.5, hip = [x, top, z], knee = [x * 0.94, top * 0.5, z + sw * 0.4 + (z > 0 ? 0.02 : -0.06) * h], foot = [x * 0.92, 0.07 * h / 1.5, z + sw];
    add(seg(hip, knee, o.legR * 2.0, o.legR * 1.05), z > 0 && o.front ? o.front : o.col);
    add(seg(knee, foot, o.legR, o.legR * 0.82), o.leg);
    add(seg(foot, [foot[0], 0, foot[2]], o.legR * 1.1, o.legR * 1.3, 8), o.hoof || 0x1c1815);
    add(ball(knee, o.legR * 1.12, o.legR * 1.12, o.legR * 1.12, 0, 0, 8), o.col);                    // the joint, rounded
  });
  const nb = [0, yb + g * 0.45, zf + len * 0.1], down = pose === 1;
  const rise = Math.max(-0.9, Math.min(0.97, o.rise));
  const hd = down ? [0, Math.max(o.hl * 0.45 + 0.08 * h, nb[1] - o.neck * 1.5), nb[2] + o.neck * 0.8] : [0, nb[1] + o.neck * rise, nb[2] + o.neck * Math.sqrt(1 - rise * rise)];
  add(seg(nb, hd, g * o.neckR, Math.min(g * o.neckR * 0.6, o.hr * 0.8), 10), o.front || o.neckCol || o.col);
  const pitch = down ? 1.2 : o.pitch, F = [-Math.sin(pitch), Math.cos(pitch)], U = [Math.cos(pitch), Math.sin(pitch)];
  const hc = [0, hd[1] + F[0] * o.hl * 0.3, hd[2] + F[1] * o.hl * 0.3];
  const at = (f, u, s = 0) => [s, hc[1] + F[0] * f + U[0] * u, hc[2] + F[1] * f + U[1] * u];
  add(ball(hc, o.hr * 0.85, o.hr, o.hl * 0.55, pitch), o.front || o.col);
  add(ball(at(o.hl * 0.5, -o.hr * 0.12), o.hr * o.muzzle * 0.8, o.hr * o.muzzle * 0.78, o.hl * 0.3, pitch), o.noseCol || o.col);
  add(ball(at(o.hl * 0.76, -o.hr * 0.1), o.hr * 0.3, o.hr * 0.26, o.hr * 0.2, pitch, 0, 8), 0x15110e);       // the nose
  for (const sx of [-1, 1]) {
    if (o.ear) add(ball(at(-o.hl * 0.3, o.hr * 0.85, sx * o.hr * 0.8), o.ear * 0.45, o.ear, o.ear * 0.3, pitch - 0.4, sx * -0.5, 8), o.col);
    add(ball(at(o.hl * 0.12, o.hr * 0.42, sx * o.hr * 0.72), 0.022 * h / 1.5 + 0.004, 0.022 * h / 1.5 + 0.004, 0.022 * h / 1.5 + 0.004, 0, 0, 6), 0x0c0a08);   // eyes
  }
  return { parts, at, pitch, yb, zf, zr, nb, hd, hc };
}

// the parts of one animal of a kind
export function animalParts(kind, pose = 0, { lo = false } = {}) {
  LO = lo;
  try { return partsOf(kind, pose); } finally { LO = false; }
}
function partsOf(kind, pose) {
  if (/snake|serpent|python|cobra|viper|rattle/i.test(kind)) throw new Error('animals.js: no snakes in this game');
  const o = SPEC[kind] || SPEC.horse, q = quadruped(o, pose), add = (geo, color) => q.parts.push({ geo, color });
  const { h, g, len } = o;
  switch (kind) {
    case 'longhorn': {                                                         // the horns: out sideways and up at the tips, about 1.8 m tip to tip
      const H = 0xe9dcc0, T = 0x3a2a1c;
      for (const sx of [-1, 1]) {
        const p0 = q.at(-o.hl * 0.25, o.hr * 0.7, sx * o.hr * 0.5), p1 = q.at(-o.hl * 0.28, o.hr * 0.75, sx * 0.45), p2 = q.at(-o.hl * 0.3, o.hr * 1.2, sx * 0.82), p3 = q.at(-o.hl * 0.25, o.hr * 2.2, sx * 0.92);
        add(seg(p0, p1, 0.05, 0.04), H); add(seg(p1, p2, 0.04, 0.028), H); add(seg(p2, p3, 0.028, 0.008), T);
      }
      for (const [z, s] of [[0.2, 0.22], [-0.45, 0.18]]) for (const sx of [-1, 1]) add(ball([sx * g * 0.86, q.yb + 0.05, z], 0.04, s, s * 1.2), o.spots);   // white patches
      break;
    }
    case 'bison': {
      for (const sx of [-1, 1]) add(seg(q.at(-o.hl * 0.1, o.hr * 0.6, sx * o.hr * 0.7), q.at(-o.hl * 0.05, o.hr * 1.0, sx * o.hr * 1.15), 0.035, 0.01), 0x17140f);   // short black horns
      add(ball(q.at(o.hl * 0.2, -o.hr * 0.9), o.hr * 0.5, o.hr * 0.5, o.hr * 0.4), o.front);                  // the beard
      break;
    }
    case 'horse': case 'zebra': {
      add(seg([0, q.nb[1] + 0.08, q.nb[2] - 0.05], [0, q.hd[1] + 0.1, q.hd[2] - 0.05], 0.05, 0.035), o.mane);   // mane along the neck
      add(seg([0, q.yb + g * 0.35, -len * 0.52], [0, q.yb - g * 0.9, -len * 0.62], 0.06, 0.02), o.mane);        // a long tail
      if (kind === 'zebra') for (let i = 0; i < 9; i++) { const z = -len * 0.42 + i * len * 0.1; add(ball([0, q.yb, z], g * 0.935, g * 0.965, 0.025), o.stripes); }
      break;
    }
    case 'elephant': {
      const tr = [q.at(o.hl * 0.55, -o.hr * 0.3), q.at(o.hl * 0.75, -o.hr * 1.2), q.at(o.hl * 0.7, -o.hr * 2.4), q.at(o.hl * 0.85, -o.hr * 3.4)];
      for (let i = 0; i < 3; i++) add(seg(tr[i], tr[i + 1], 0.2 - i * 0.05, 0.15 - i * 0.05), o.col);                 // the trunk
      for (const sx of [-1, 1]) {
        add(ball(q.at(-o.hl * 0.15, 0, sx * o.hr * 1.15), 0.06, 0.7, 0.55, 0.2, 0, 12), o.col);                    // the big ears
        add(seg(q.at(o.hl * 0.45, -o.hr * 0.6, sx * 0.18), q.at(o.hl * 0.95, -o.hr * 1.1, sx * 0.22), 0.06, 0.02), 0xf2ead8);   // tusks
      }
      break;
    }
    case 'giraffe': {
      for (const sx of [-1, 1]) add(seg(q.at(-o.hl * 0.25, o.hr * 0.8, sx * 0.05), q.at(-o.hl * 0.25, o.hr * 1.9, sx * 0.06), 0.02, 0.02), 0x5a3a1e);   // ossicones
      for (let i = 0; i < 14; i++) { const t = i / 14, p = [0, q.nb[1] + (q.hd[1] - q.nb[1]) * t, q.nb[2] + (q.hd[2] - q.nb[2]) * t]; add(ball([(i % 2 ? 1 : -1) * g * 0.22, p[1], p[2] + 0.04], 0.03, 0.1, 0.08), o.spots); }
      for (let i = 0; i < 12; i++) { const z = -len * 0.4 + (i % 6) * len * 0.16, sx = i < 6 ? 1 : -1; add(ball([sx * g * 0.88, q.yb + ((i * 7) % 3 - 1) * 0.12, z], 0.03, 0.12, 0.12), o.spots); }
      break;
    }
    case 'lion': {
      add(ball(q.at(-o.hl * 0.15, 0), o.hr * 1.7, o.hr * 1.8, o.hr * 1.3, q.pitch), o.mane);                       // the mane
      add(seg([0, q.yb + g * 0.3, -len * 0.5], [0, q.yb - g * 0.6, -len * 0.85], 0.03, 0.025), o.col);           // tail
      add(ball([0, q.yb - g * 0.62, -len * 0.87], 0.05, 0.08, 0.05), o.mane);                                      // its tuft
      break;
    }
    case 'tiger': {
      for (let i = 0; i < 8; i++) { const z = -len * 0.38 + i * len * 0.11; add(ball([0, q.yb + 0.04, z], g * 0.94, g * 0.975, 0.02), o.stripes); }
      add(seg([0, q.yb + g * 0.3, -len * 0.5], [0, q.yb - g * 0.5, -len * 0.9], 0.04, 0.03), o.col);
      break;
    }
    case 'moose': {
      const A = 0xcdbb98;
      for (const sx of [-1, 1]) {
        const root = q.at(-0.16, 0.16, sx * 0.09), out = q.at(-0.2, 0.3, sx * 0.42), palm = q.at(-0.26, 0.5, sx * 0.72);
        add(seg(root, out, 0.035, 0.03), A); add(ball(palm, 0.33, 0.028, 0.2, q.pitch * 0.6, sx * 0.55), A);
      }
      break;
    }
    case 'deer': {
      const A = 0xcdbb98;
      for (const sx of [-1, 1]) {
        const p = [q.at(-o.hl * 0.2, o.hr * 0.8, sx * 0.04), q.at(-o.hl * 0.6, o.hr * 2.2, sx * 0.18), q.at(-o.hl * 0.1, o.hr * 3.6, sx * 0.26)];
        add(seg(p[0], p[1], 0.016, 0.012), A); add(seg(p[1], p[2], 0.012, 0.005), A);
        add(seg(p[1], q.at(-o.hl * 0.5, o.hr * 3.4, sx * 0.14), 0.01, 0.004), A);
      }
      break;
    }
    case 'rhino': {
      add(seg(q.at(o.hl * 0.6, o.hr * 0.4), q.at(o.hl * 0.62, o.hr * 1.6), 0.08, 0.01), 0xb9ad98);                 // the front horn
      add(seg(q.at(o.hl * 0.25, o.hr * 0.6), q.at(o.hl * 0.25, o.hr * 1.2), 0.06, 0.01), 0xb9ad98);
      break;
    }
    case 'goat': {
      for (const sx of [-1, 1]) add(seg(q.at(-o.hl * 0.2, o.hr * 0.8, sx * 0.04), q.at(-o.hl * 0.6, o.hr * 2.0, sx * 0.06), 0.014, 0.004), 0x17181b);
      add(ball(q.at(o.hl * 0.35, -o.hr * 1.0), 0.04, 0.08, 0.04), o.col);                                         // the beard
      break;
    }
    case 'camel': add(ball([0, h + 0.12, 0], g * 0.6, 0.32, len * 0.2), o.col); break;                             // the hump
    case 'armadillo': for (let i = 0; i < 7; i++) add(ball([0, q.yb + 0.01, -len * 0.3 + i * len * 0.1], g * 0.95, g * 1.0, 0.012), o.bands); break;
    case 'grizzly': case 'polar': case 'hippo': case 'wolf': default: break;
  }
  return q.parts;
}
