// gfx/wildlifekit.js — wild (and a few tame) animals, as smooth shapes: a barrel, shoulders and haunches of ellipsoids,
// legs of tapered tubes with rounded joints, a head with its muzzle, ears and eyes, then each kind's own parts (antlers,
// horns, a beard, a big tail). One merged shape per kind and pose, feet on y = 0, facing +z; drawn instanced.
//
//   ANIMALS[kind](variant) -> parts for mergeParts       ANIMAL_BODY[kind] = [half width, half length, height] (a blocker)
//   animalGeometry(kind, variant)                       the merged shape, made once
//   ANIMAL_MAT                                          the material they share (smooth shaded, vertex colours)
//
// Alaska (alaska-wildlife.js): moose, brown bear, caribou, Dall sheep, bald eagle. The San Juans along the Durango &
// Silverton (dswildlife.js): elk, mule deer, bighorn sheep, mountain goats, black bears, moose, coyotes, red foxes,
// marmots, bald eagles and red-tailed hawks; horses and burros in Silverton's corral. Sizes are the real animals'.
// (No snakes anywhere in the game: the owner's rule.)
import * as THREE from 'three';
import { mergeParts } from '../util.js';

export const ANIMAL_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });

// ---------------------------------------------------------------- shapes
const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1), _mid = new THREE.Vector3();
// a tapered tube from a to b (radius ra at a, rb at b)
function seg(a, b, ra, rb = ra, n = 6) {
  _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const L = Math.max(1e-4, _v.length()), g = new THREE.CylinderGeometry(rb, ra, L, n, 1);
  _q.setFromUnitVectors(_up, _v.normalize());
  return g.applyMatrix4(_m.compose(_mid.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _one));
}
// A ball of radius 1 with n sides and `rings` rings. (Not THREE.SphereGeometry: in the game that is given at least
// 728 triangles however few are asked for, and an animal is twenty of them.)
function unitSphere(n, rings) {
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++) { const v = j / rings * Math.PI; for (let i = 0; i <= n; i++) { const u = i / n * 2 * Math.PI; pos.push(-Math.cos(u) * Math.sin(v), Math.cos(v), Math.sin(u) * Math.sin(v)); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i + 1, b = j * (n + 1) + i, c = (j + 1) * (n + 1) + i, d = (j + 1) * (n + 1) + i + 1;
    if (j !== 0) idx.push(a, b, d);
    if (j !== rings - 1) idx.push(b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
// an ellipsoid at c; pitch tips its +z end down, roll tips its +x end up
function ball(c, rx, ry = rx, rz = rx, pitch = 0, roll = 0, n = 10) {
  const g = unitSphere(n, Math.max(4, n - 2)).scale(rx, ry, rz);
  if (roll) g.rotateZ(roll);
  if (pitch) g.rotateX(pitch);
  return g.translate(c[0], c[1], c[2]);
}

// what each four-legged animal is made from. h: height of the back at the shoulder; len: the barrel; g: its radius
const SPEC = {
  moose: { h: 1.85, len: 2.0, g: 0.47, hump: 0.22, col: 0x33241a, leg: 0x6b5d50, legR: 0.062, neck: 0.75, rise: 0.45, neckR: 0.62, hl: 0.62, hr: 0.17, muzzle: 1.05, pitch: 0.55, ear: 0.13, tail: 0.05 },
  bear: { h: 1.15, len: 1.6, g: 0.42, hump: 0.2, col: 0x49301d, leg: 0x38251a, legR: 0.1, neck: 0.3, rise: 0.05, neckR: 0.72, hl: 0.5, hr: 0.27, muzzle: 0.5, hoof: 0x2a1c14, pitch: 0.3, ear: 0.085, noseCol: 0x7a5c40, tail: 0.04 },
  caribou: { h: 1.2, len: 1.45, g: 0.33, hump: 0.08, col: 0x6e5d4b, leg: 0x4e4236, legR: 0.045, neck: 0.6, rise: 0.55, neckR: 0.6, neckCol: 0xe4ddcc, hl: 0.42, hr: 0.12, muzzle: 0.8, pitch: 0.4, ear: 0.08, rump: 0xd8d0be, tail: 0.05 },
  sheep: { h: 0.9, len: 1.1, g: 0.27, hump: 0.04, col: 0xeeeadd, leg: 0xe2dccb, legR: 0.04, neck: 0.27, rise: 0.5, neckR: 0.7, hl: 0.3, hr: 0.11, muzzle: 0.75, pitch: 0.5, ear: 0.06, tail: 0.04 },
};

// A four-legged animal facing +z, feet on y = 0. pose: 0 standing, 1 head down (grazing), 2 mid-stride.
// Returns its parts and at(f, u, s): a point f metres forward of the middle of the head, u above it, s to the side.
function quadruped(o, pose) {
  const parts = [], add = (geo, color) => parts.push({ geo, color });
  const { h, len, g } = o, yb = h - g * 0.95, zf = len * 0.36, zr = -len * 0.36;
  add(ball([0, yb, 0], g * 0.92, g * 0.95, len * 0.5), o.col);                                               // the barrel
  add(ball([0, yb + g * (0.12 + o.hump), zf * 0.85], g * 0.9, g * (1.02 + o.hump), len * 0.27), o.col);      // shoulders
  add(ball([0, yb + g * 0.05, zr * 0.9], g * 0.9, g * 0.95, len * 0.26), o.rump || o.col);                   // haunches
  add(ball([0, yb + g * 0.35, -len * 0.5 - o.tail * 0.5], o.tail, o.tail * 1.7, o.tail, -0.5), o.rump || o.col);
  const top = yb - g * 0.1;
  if (pose !== 3) [[1, zf, 0], [-1, zf, 1], [1, zr, 1], [-1, zr, 0]].forEach(([sx, z, ph]) => {
    const sw = pose === 2 ? (ph ? 0.17 : -0.17) * h : 0;                     // walking: the diagonal pairs swing together
    const x = sx * g * 0.5, hip = [x, top, z], knee = [x * 0.94, top * 0.5, z + sw * 0.4 + (z > 0 ? 0.02 : -0.06) * h], foot = [x * 0.92, 0.07, z + sw];
    add(seg(hip, knee, o.legR * 2.0, o.legR * 1.05), o.col);
    add(seg(knee, foot, o.legR, o.legR * 0.82), o.leg);
    add(seg(foot, [foot[0], 0, foot[2]], o.legR * 1.1, o.legR * 1.3, 6), o.hoof || 0x1c1815);
    add(ball(knee, o.legR * 1.12, o.legR * 1.12, o.legR * 1.12, 0, 0, 6), o.col);                    // the joint, rounded
  });
  // pose 3 (rearing, see rearUp below): the legs are added after the body is tipped up, the neck reaches forward more
  if (pose === 3) o = { ...o, rise: -0.15, pitch: o.pitch + 0.8 };
  const nb = [0, yb + g * 0.45, zf + len * 0.1], down = pose === 1;
  const hd = down ? [0, Math.max(o.hl * 0.45 + 0.08, nb[1] - o.neck * 1.5), nb[2] + o.neck * 0.8] : [0, nb[1] + o.neck * o.rise, nb[2] + o.neck * Math.sqrt(1 - o.rise * o.rise)];
  add(seg(nb, hd, g * o.neckR, Math.min(g * o.neckR * 0.6, o.hr * 0.8), 8), o.neckCol || o.col);
  const pitch = down ? 1.2 : o.pitch, F = [-Math.sin(pitch), Math.cos(pitch)], U = [Math.cos(pitch), Math.sin(pitch)];
  const hc = [0, hd[1] + F[0] * o.hl * 0.3, hd[2] + F[1] * o.hl * 0.3];
  const at = (f, u, s = 0) => [s, hc[1] + F[0] * f + U[0] * u, hc[2] + F[1] * f + U[1] * u];
  add(ball(hc, o.hr * 0.85, o.hr, o.hl * 0.55, pitch), o.col);
  add(ball(at(o.hl * 0.5, -o.hr * 0.12), o.hr * o.muzzle * 0.8, o.hr * o.muzzle * 0.78, o.hl * 0.3, pitch), o.noseCol || o.col);
  add(ball(at(o.hl * 0.76, -o.hr * 0.1), o.hr * 0.3, o.hr * 0.26, o.hr * 0.2, pitch, 0, 6), 0x15110e);       // the nose
  for (const sx of [-1, 1]) {
    add(ball(at(-o.hl * 0.3, o.hr * 0.85, sx * o.hr * 0.8), o.ear * 0.45, o.ear, o.ear * 0.3, pitch - 0.4, sx * -0.5, 6), o.col);
    add(ball(at(o.hl * 0.12, o.hr * 0.42, sx * o.hr * 0.72), 0.022, 0.022, 0.022, 0, 0, 5), 0x0c0a08);       // eyes
  }
  return { parts, at, pitch };
}

function moose(kind) {            // 0 a bull, 1 a cow browsing, 2 a cow walking
  const q = quadruped(SPEC.moose, kind === 0 ? 0 : kind === 1 ? 1 : 2), add = (geo, color) => q.parts.push({ geo, color }), o = SPEC.moose;
  add(seg(q.at(0.05, -0.16), q.at(0.0, -0.42), 0.06, 0.03, 6), o.col);                                         // the bell under the throat
  if (kind === 0) for (const sx of [-1, 1]) {                                                                  // palmate antlers
    const A = 0xcdbb98, root = q.at(-0.16, 0.16, sx * 0.09), out = q.at(-0.2, 0.3, sx * 0.42), palm = q.at(-0.26, 0.5, sx * 0.72);
    add(seg(root, out, 0.035, 0.03, 6), A);
    add(ball(palm, 0.33, 0.028, 0.2, q.pitch * 0.6, sx * 0.55), A);
    for (let i = 0; i < 5; i++) { const f = -0.42 + i * 0.1, b = q.at(f, 0.56 + i * 0.012, sx * (0.82 + 0.03 * i)); add(seg(b, q.at(f + 0.03, 0.74 - Math.abs(i - 2) * 0.03, sx * (0.98 + 0.02 * i)), 0.022, 0.006, 5), A); }
    add(seg(out, q.at(0.12, 0.34, sx * 0.5), 0.022, 0.006, 5), A);                                             // the brow tine
  }
  return q.parts;
}
function bear(kind) { return quadruped(SPEC.bear, kind ? 1 : 0).parts; }       // 0 looking about, 1 nose to the ground
function caribou(kind) {          // 0 standing, 1 grazing, 2 walking
  const q = quadruped(SPEC.caribou, kind), add = (geo, color) => q.parts.push({ geo, color }), A = 0xb9a686, big = kind === 0 ? 1 : 0.7;
  for (const sx of [-1, 1]) {
    const p = [[-0.1, 0.11, 0.05], [-0.3, 0.42, 0.2], [-0.34, 0.74, 0.32], [-0.12, 0.98, 0.3], [0.1, 1.06, 0.24]].map(([f, u, s]) => q.at(f * big, u * big, sx * s * big));
    for (let i = 0; i < 4; i++) add(seg(p[i], p[i + 1], 0.024 - i * 0.004, 0.02 - i * 0.004, 5), A);
    add(seg(p[1], q.at(0.2 * big, 0.3 * big, sx * 0.1 * big), 0.016, 0.006, 5), A);                           // the brow shovel, out over the nose
    add(seg(p[2], q.at(-0.56 * big, 0.86 * big, sx * 0.36 * big), 0.014, 0.005, 5), A);
    add(seg(p[3], q.at(-0.02 * big, 1.2 * big, sx * 0.4 * big), 0.012, 0.005, 5), A);
  }
  return q.parts;
}
function sheep(kind) {            // 0 a ram, full curl; 1 a ewe grazing, short horns
  const q = quadruped(SPEC.sheep, kind), add = (geo, color) => q.parts.push({ geo, color }), H = 0xc2a268;
  for (const sx of [-1, 1]) {
    const N = kind === 0 ? 7 : 3, R = kind === 0 ? 0.15 : 0.1, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = -0.3 + t * (kind === 0 ? 4.6 : 1.6); pts.push(q.at(-0.1 - R * Math.sin(a), 0.07 + R * Math.cos(a) - R * 0.35, sx * (0.055 + 0.13 * t))); }
    for (let i = 0; i < N; i++) add(seg(pts[i], pts[i + 1], 0.042 * (1 - i / N) + 0.01, 0.042 * (1 - (i + 1) / N) + 0.008, 6), H);
  }
  return q.parts;
}
function eagle() {                // gliding, wings spread 2.3 m, facing +z
  const p = [], add = (geo, color) => p.push({ geo, color }), B = 0x2b2119, W = 0xf2f0e8;
  add(ball([0, 0, 0], 0.1, 0.09, 0.3), B);
  add(ball([0, 0.03, 0.33], 0.065, 0.062, 0.075), W);
  add(seg([0, 0.025, 0.38], [0, -0.012, 0.47], 0.026, 0.007, 6), 0xe8b21c);
  add(ball([0, 0.0, -0.42], 0.15, 0.012, 0.17), W);
  for (const sx of [-1, 1]) {
    add(ball([sx * 0.4, 0.03, 0.02], 0.36, 0.02, 0.2, 0, sx * 0.08), B);
    add(ball([sx * 0.84, 0.075, -0.02], 0.27, 0.015, 0.17, 0, sx * 0.14), B);
    for (let i = 0; i < 5; i++) add(seg([sx * 1.0, 0.1, 0.1 - i * 0.055], [sx * (1.17 - i * 0.012), 0.135, 0.07 - i * 0.07], 0.016, 0.005, 4), B);
  }
  return p;
}


// ---------------------------------------------------------------- the San Juans' animals
Object.assign(SPEC, {
  elk: { h: 1.5, len: 1.75, g: 0.39, hump: 0.07, col: 0x9a7650, neckCol: 0x4e3626, rump: 0xd8c39a, leg: 0x4a3626, legR: 0.05, neck: 0.66, rise: 0.55, neckR: 0.62, hl: 0.46, hr: 0.13, muzzle: 0.85, pitch: 0.45, ear: 0.11, tail: 0.04, noseCol: 0x5a4030 },
  muledeer: { h: 1.0, len: 1.15, g: 0.27, hump: 0.04, col: 0x8a7a68, rump: 0xe8e0d0, leg: 0x7a6a58, legR: 0.034, neck: 0.46, rise: 0.62, neckR: 0.6, hl: 0.31, hr: 0.095, muzzle: 0.75, pitch: 0.45, ear: 0.17, tail: 0.04, noseCol: 0x3a302a },
  bighorn: { h: 0.95, len: 1.15, g: 0.29, hump: 0.05, col: 0x8a6e52, rump: 0xece4d4, leg: 0x7a6248, legR: 0.042, neck: 0.3, rise: 0.5, neckR: 0.72, hl: 0.31, hr: 0.11, muzzle: 0.75, pitch: 0.5, ear: 0.06, tail: 0.04 },
  goat: { h: 1.0, len: 1.2, g: 0.31, hump: 0.14, col: 0xf2efe6, leg: 0xe6e0d2, legR: 0.055, neck: 0.3, rise: 0.45, neckR: 0.78, hl: 0.33, hr: 0.1, muzzle: 0.7, pitch: 0.75, ear: 0.07, tail: 0.04, noseCol: 0x2a2622 },
  blackbear: { h: 0.95, len: 1.35, g: 0.36, hump: 0.08, col: 0x1e1a17, leg: 0x171310, legR: 0.085, neck: 0.28, rise: 0.08, neckR: 0.72, hl: 0.42, hr: 0.22, muzzle: 0.5, hoof: 0x14100d, pitch: 0.3, ear: 0.08, noseCol: 0x9a7a58, tail: 0.04 },
  coyote: { h: 0.6, len: 0.78, g: 0.17, hump: 0.04, col: 0x9a8468, rump: 0xb9a88c, leg: 0x8a7458, legR: 0.024, neck: 0.26, rise: 0.55, neckR: 0.62, hl: 0.25, hr: 0.075, muzzle: 0.68, pitch: 0.3, ear: 0.085, tail: 0.075, noseCol: 0xd9ccb4 },
  fox: { h: 0.42, len: 0.6, g: 0.13, hump: 0.03, col: 0xc4581e, leg: 0x2a2420, legR: 0.02, neck: 0.2, rise: 0.55, neckR: 0.62, hl: 0.2, hr: 0.062, muzzle: 0.66, pitch: 0.3, ear: 0.07, tail: 0.07, noseCol: 0xf0e8dc },
  marmot: { h: 0.26, len: 0.46, g: 0.12, hump: 0.02, col: 0x8a6a42, rump: 0x9a7a4e, leg: 0x5a4430, legR: 0.03, neck: 0.1, rise: 0.4, neckR: 0.9, hl: 0.13, hr: 0.065, muzzle: 0.8, pitch: 0.3, ear: 0.025, tail: 0.05, noseCol: 0xb9a88c },
  horse: { h: 1.5, len: 1.62, g: 0.37, hump: 0.04, col: 0x6e4628, leg: 0x3a2418, legR: 0.05, neck: 0.75, rise: 0.72, neckR: 0.55, hl: 0.58, hr: 0.13, muzzle: 0.82, pitch: 0.75, ear: 0.08, tail: 0.09, hoof: 0x2a1f18 },
  burro: { h: 1.05, len: 1.1, g: 0.3, hump: 0.03, col: 0x8a8478, rump: 0x9a948a, leg: 0x6a645a, legR: 0.04, neck: 0.45, rise: 0.65, neckR: 0.6, hl: 0.42, hr: 0.11, muzzle: 0.9, pitch: 0.7, ear: 0.17, tail: 0.05, noseCol: 0xd9d4c8 },
});
// a branched antler from the head's crown: n points along the beam, sweeping back and out; tines forward and up
function antlers(q, add, o) {
  const A = o.col ?? 0xc9b38e, k = o.k ?? 1;
  for (const sx of [-1, 1]) {
    const beam = o.beam.map(([f, u, s]) => q.at(f * k, u * k, sx * s * k));
    for (let i = 0; i < beam.length - 1; i++) add(seg(beam[i], beam[i + 1], (0.03 - i * 0.004) * k, (0.026 - i * 0.004) * k, 5), A);
    for (const [i, f, u, s] of o.tines) add(seg(beam[i], q.at(f * k, u * k, sx * s * k), 0.016 * k, 0.005 * k, 5), A);
  }
}
function elk(kind) {               // 0 a bull with his antlers, 1 a cow grazing, 2 a cow walking
  const q = quadruped(SPEC.elk, kind), add = (geo, color) => q.parts.push({ geo, color });
  if (kind === 0) antlers(q, add, { beam: [[-0.1, 0.1, 0.06], [-0.3, 0.45, 0.22], [-0.48, 0.8, 0.34], [-0.62, 1.12, 0.36], [-0.8, 1.38, 0.3], [-0.9, 1.55, 0.22]],
    tines: [[0, 0.25, 0.24, 0.16], [1, 0.08, 0.6, 0.26], [2, -0.2, 1.0, 0.42], [3, -0.4, 1.36, 0.46], [4, -0.62, 1.62, 0.36]] });
  return q.parts;
}
function muledeer(kind) {          // 0 a buck, 1 a doe grazing, 2 a doe standing
  const q = quadruped(SPEC.muledeer, kind === 1 ? 1 : 0), add = (geo, color) => q.parts.push({ geo, color });
  if (kind === 0) antlers(q, add, { k: 0.7, col: 0xb9a586, beam: [[-0.08, 0.1, 0.06], [-0.12, 0.36, 0.26], [0.0, 0.58, 0.36], [0.12, 0.72, 0.32]],
    tines: [[1, -0.1, 0.62, 0.22], [2, -0.08, 0.86, 0.4], [3, 0.18, 0.9, 0.3]] });
  return q.parts;
}
function bighorn(kind) {           // 0 a ram, full curl; 1 a ewe grazing; 2 a ewe standing
  const q = quadruped(SPEC.bighorn, kind === 1 ? 1 : 0), add = (geo, color) => q.parts.push({ geo, color }), H = 0x9a8460;
  for (const sx of [-1, 1]) {
    const ram = kind === 0, N = ram ? 8 : 3, R = ram ? 0.16 : 0.09, pts = [];
    for (let i = 0; i <= N; i++) { const t = i / N, a = -0.3 + t * (ram ? 4.8 : 1.5); pts.push(q.at(-0.1 - R * Math.sin(a), 0.07 + R * Math.cos(a) - R * 0.35, sx * (0.06 + 0.14 * t))); }
    for (let i = 0; i < N; i++) add(seg(pts[i], pts[i + 1], (ram ? 0.05 : 0.03) * (1 - i / N) + 0.01, (ram ? 0.05 : 0.03) * (1 - (i + 1) / N) + 0.008, 6), H);
  }
  return q.parts;
}
function goat(kind) {              // 0 standing, 1 grazing: a white coat, short black horns, a beard
  const q = quadruped(SPEC.goat, kind), add = (geo, color) => q.parts.push({ geo, color });
  for (const sx of [-1, 1]) add(seg(q.at(-0.08, 0.09, sx * 0.04), q.at(-0.2, 0.27, sx * 0.06), 0.018, 0.004, 6), 0x15110e);
  add(seg(q.at(0.08, -0.08), q.at(0.06, -0.24), 0.04, 0.012, 6), 0xf2efe6);
  return q.parts;
}
function blackbear(kind) {         // 0 black, looking about; 1 black, nose down; 2 cinnamon, looking about; 3 a cub
  const spec = kind === 2 ? { ...SPEC.blackbear, col: 0x7a4a2a, leg: 0x5e3a22 } : SPEC.blackbear;
  return quadruped(spec, kind === 1 ? 1 : 0).parts;
}
// a dog-like animal with its big tail out behind
function canine(spec, kind, tip) {
  const q = quadruped(spec, kind), add = (geo, color) => q.parts.push({ geo, color }), y = spec.h - spec.g * 0.6, z = -spec.len * 0.5;
  add(seg([0, y, z], [0, y - spec.h * 0.25, z - spec.len * 0.45], spec.tail * 0.6, spec.tail, 7), spec.col);
  add(ball([0, y - spec.h * 0.3, z - spec.len * 0.5], spec.tail * 0.95, spec.tail * 0.95, spec.tail * 1.3, 0.5, 0, 7), tip);
  return q.parts;
}
const coyote = (kind) => canine(SPEC.coyote, kind, 0x2a2420);
const fox = (kind) => canine(SPEC.fox, kind, 0xf0e8dc);
function marmot() {                // sitting up on a rock, looking out
  const p = [], add = (geo, color) => p.push({ geo, color }), C = 0x8a6a42, Y = 0xc49a52;
  add(ball([0, 0.16, 0], 0.13, 0.17, 0.12, -0.2), C);
  add(ball([0, 0.1, 0.03], 0.11, 0.1, 0.1), Y);
  add(ball([0, 0.36, 0.03], 0.075, 0.07, 0.08), C);
  add(ball([0, 0.34, 0.1], 0.04, 0.035, 0.04), 0xb9a88c);
  for (const sx of [-1, 1]) { add(ball([sx * 0.045, 0.42, 0.02], 0.018, 0.02, 0.012), C); add(ball([sx * 0.032, 0.38, 0.09], 0.01, 0.01, 0.01, 0, 0, 5), 0x0c0a08); add(ball([sx * 0.05, 0.2, 0.1], 0.025, 0.05, 0.025), 0x5a4430); add(ball([sx * 0.07, 0.03, 0.04], 0.035, 0.03, 0.06), 0x5a4430); }
  add(ball([0, 0.06, -0.15], 0.04, 0.035, 0.1, -0.6), 0x6a5034);
  return p;
}
function horse(kind) {             // 0 bay, 1 bay grazing, 2 chestnut, 3 grey; mane and a long tail
  const cols = [0x6e4628, 0x6e4628, 0x9a5a2e, 0xb9b4aa], spec = { ...SPEC.horse, col: cols[kind] }, q = quadruped(spec, kind === 1 ? 1 : 0), add = (geo, color) => q.parts.push({ geo, color });
  const mane = kind === 3 ? 0x8a8680 : 0x241812, y = spec.h - spec.g * 0.5, z = -spec.len * 0.52;
  add(seg([0, y, z], [0, y - 0.75, z - 0.18], 0.07, 0.03, 7), mane);
  add(seg(q.at(-0.12, 0.11), [0, y + 0.2, spec.len * 0.36], 0.05, 0.06, 6), mane);   // (from the poll: from -0.45 it stuck up past the ears like a stick)
  return q.parts;
}
// A horse up on its hind legs, the way the prancing horse stands on Ferrari's badge: the body (built level by quadruped's
// pose 3, which leaves the legs off) is tipped up `tilt` radians about the hind hips, then the hind legs are drawn down
// to the ground under them (hocks bent back) and the forelegs folded up in front of the chest, one higher than the other.
function rearUp(q, o, tilt) {
  const { h, len, g } = o, yb = h - g * 0.95, top = yb - g * 0.1, zr = -len * 0.36, zf = len * 0.36;
  const M = new THREE.Matrix4().makeTranslation(0, top, zr).multiply(new THREE.Matrix4().makeRotationX(-tilt)).multiply(new THREE.Matrix4().makeTranslation(0, -top, -zr));
  for (const p of q.parts) p.geo.applyMatrix4(M);
  const T = (p) => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(M); return [v.x, v.y, v.z]; };
  const add = (geo, color) => q.parts.push({ geo, color });
  for (const sx of [-1, 1]) {                                                    // hind legs: thigh forward and down, hock back, cannon to the hoof
    const x = sx * g * 0.5, hip = [x, top, zr], foot = [x * 0.92, 0.07, zr + 0.16 + sx * 0.06], hock = [x * 0.94, top * 0.42, zr - 0.16];
    const stifle = [x * 0.96, top * 0.72, zr + 0.12];
    add(seg(hip, stifle, o.legR * 2.4, o.legR * 1.6), o.col);
    add(seg(stifle, hock, o.legR * 1.6, o.legR * 1.05), o.col);
    add(seg(hock, foot, o.legR, o.legR * 0.82), o.leg);
    add(seg(foot, [foot[0], 0, foot[2] + 0.05], o.legR * 1.1, o.legR * 1.35, 6), o.hoof || 0x1c1815);
    add(ball(hock, o.legR * 1.15, o.legR * 1.15, o.legR * 1.15, 0, 0, 6), o.col);
    add(ball(stifle, o.legR * 1.7, o.legR * 1.7, o.legR * 1.7, 0, 0, 6), o.col);
  }
  for (const sx of [-1, 1]) {                                                    // forelegs: forearm out in front, cannon folded back under it
    const hi = sx > 0 ? 0.12 : -0.04;
    const sh = T([sx * g * 0.5, top, zf]), knee = [sh[0] * 0.95, sh[1] - 0.22 + hi, sh[2] + 0.42], hoof = [knee[0], knee[1] - 0.36, knee[2] - 0.12 - hi * 0.5];
    add(seg(sh, knee, o.legR * 1.9, o.legR * 1.1), o.col);
    add(ball(knee, o.legR * 1.15, o.legR * 1.15, o.legR * 1.15, 0, 0, 6), o.col);
    add(seg(knee, hoof, o.legR, o.legR * 0.82), o.leg);
    add(ball(hoof, o.legR * 1.2, o.legR * 1.0, o.legR * 1.4, 0, 0, 6), o.hoof || 0x1c1815);
  }
  return q.parts;
}
// the prancing horse for a statue: one geometry, feet on y = 0, facing +z; paint it with one material
export function rearingHorseGeometry() {
  if (!_geos.has('rearing')) {
    const spec = { ...SPEC.horse, col: 0x17181b, leg: 0x17181b, hoof: 0x17181b }, q = quadruped(spec, 3), add = (geo, color) => q.parts.push({ geo, color });
    const y = spec.h - spec.g * 0.5, z = -spec.len * 0.52;
    // the tail, swept up and out behind (drawn steeply up here: tipping the body up swings it back toward level)
    add(seg([0, y, z], [0, y + 0.55, z - 0.25], 0.08, 0.05, 7), spec.col);
    add(seg([0, y + 0.55, z - 0.25], [0, y + 0.95, z - 0.55], 0.05, 0.02, 7), spec.col);
    const yb = spec.h - spec.g * 0.95, poll = q.at(-0.12, 0.11), mid = q.at(-0.2, 0.1), withers = [0, yb + spec.g * 0.95, spec.len * 0.3];
    mid[1] = (poll[1] + withers[1]) / 2 + 0.05; mid[2] = (poll[2] + withers[2]) / 2 - 0.06;       // the mane: down the top of the neck
    add(seg(poll, mid, 0.05, 0.065, 6), spec.col); add(seg(mid, withers, 0.065, 0.08, 6), spec.col);
    _geos.set('rearing', mergeParts(rearUp(q, spec, 0.78)));
  }
  return _geos.get('rearing');
}
function burro(kind) {             // 0 standing, 1 grazing: grey with a pale nose and long ears
  const q = quadruped(SPEC.burro, kind), add = (geo, color) => q.parts.push({ geo, color }), y = SPEC.burro.h - SPEC.burro.g * 0.6, z = -SPEC.burro.len * 0.5;
  add(seg([0, y, z], [0, y - 0.45, z - 0.06], 0.025, 0.02, 6), 0x6a645a);
  add(ball([0, y - 0.5, z - 0.07], 0.04, 0.07, 0.04), 0x2a2622);
  return q.parts;
}
function hawk() {                  // a red-tailed hawk gliding, wings spread 1.2 m
  const p = [], add = (geo, color) => p.push({ geo, color }), B = 0x5a3e26, W = 0xe8dcc4;
  add(ball([0, 0, 0], 0.07, 0.065, 0.2), W);
  add(ball([0, 0.02, 0.2], 0.05, 0.048, 0.055), B);
  add(seg([0, 0.015, 0.24], [0, -0.008, 0.29], 0.016, 0.005, 6), 0xd9b13b);
  add(ball([0, 0.0, -0.26], 0.09, 0.01, 0.1), 0xb3542a);
  for (const sx of [-1, 1]) { add(ball([sx * 0.22, 0.02, 0.01], 0.2, 0.014, 0.12, 0, sx * 0.1), B); add(ball([sx * 0.46, 0.05, -0.01], 0.15, 0.011, 0.1, 0, sx * 0.16), B); }
  return p;
}

export const ANIMALS = { moose, bear, caribou, sheep, eagle, elk, muledeer, bighorn, goat, blackbear, coyote, fox, marmot, horse, burro, hawk };
export const ANIMAL_BODY = {
  moose: [0.5, 1.35, 2.3], bear: [0.5, 1.1, 1.5], caribou: [0.38, 1.0, 1.6], sheep: [0.33, 0.75, 1.3],
  elk: [0.42, 1.1, 1.9], muledeer: [0.3, 0.75, 1.3], bighorn: [0.33, 0.75, 1.3], goat: [0.34, 0.78, 1.3], blackbear: [0.42, 0.9, 1.2],
  coyote: [0.2, 0.6, 0.8], fox: [0.15, 0.45, 0.55], horse: [0.42, 1.1, 2.0], burro: [0.33, 0.75, 1.4],
};
const _geos = new Map();
export function animalGeometry(kind, v = 0) { const key = kind + '|' + v; if (!_geos.has(key)) _geos.set(key, mergeParts(ANIMALS[kind](v))); return _geos.get(key); }
