// alaska-wildlife.js — the animals beside the Alaska Railroad, and the northern lights.
//
//   moose      alone or a cow with a calf, in the open valley floors the whole length of the line
//   brown bear alone, or a sow with two cubs: the Kenai, the Susitna valley, Denali
//   caribou    herds of five to nine on the open tundra from Broad Pass north
//   Dall sheep bands of three to six, white, up on the mountain sides above the trees
//   bald eagle one or two, gliding in circles; always some over the two ports
//
// Nothing is built until the player comes near. The line is divided into about fifty "groups" (a herd, a bear, a
// pair of eagles), each planned from a seed so the same animals stand in the same places every time. A group is
// built the first time the viewer is within BUILD_R of it and drawn only within SHOW_R. Each kind of animal is one
// merged shape (a few spheres and tapered tubes, smooth shaded) drawn instanced: a herd is one or two draw calls.
// An animal stands where no spruce can grow (alaskaForest() is 0 there), clear of every track, out of the sea, and
// along the slope rather than up it, so no foot hangs in the air. They stand still (legs that slid without
// stepping would look worse than an animal that is grazing); the eagles really fly.
//
// The northern lights are three curtains far off in the northern sky, one draw call, drawn only at night.
//
// Fetched lazily by alaska-boot.js (BUILDOUT.wildlife):
//   buildAlaskaWildlife(env) -> { group, update(dt, viewer), setNight(k), stats(), groups, buildNow() }
//   env = { parent, tracks, addBlocker, groundAt }

import * as THREE from 'three';
import { mergeParts, mulberry32 } from './util.js';
import { ALASKA_SEA_Y, ALASKA_ORIGIN, alaskaForest, alaskaSnow } from './alaska.js';

const BUILD_R = 800, SHOW_R = 700;
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });      // smooth shaded (the shared PART_MAT is faceted)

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
  [[1, zf, 0], [-1, zf, 1], [1, zr, 1], [-1, zr, 0]].forEach(([sx, z, ph]) => {
    const sw = pose === 2 ? (ph ? 0.17 : -0.17) * h : 0;                     // walking: the diagonal pairs swing together
    const x = sx * g * 0.5, hip = [x, top, z], knee = [x * 0.94, top * 0.5, z + sw * 0.4 + (z > 0 ? 0.02 : -0.06) * h], foot = [x * 0.92, 0.07, z + sw];
    add(seg(hip, knee, o.legR * 2.0, o.legR * 1.05), o.col);
    add(seg(knee, foot, o.legR, o.legR * 0.82), o.leg);
    add(seg(foot, [foot[0], 0, foot[2]], o.legR * 1.1, o.legR * 1.3, 6), o.hoof || 0x1c1815);
    add(ball(knee, o.legR * 1.12, o.legR * 1.12, o.legR * 1.12, 0, 0, 6), o.col);                    // the joint, rounded
  });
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
const MAKE = { moose, bear, caribou, sheep, eagle };
const BODY = { moose: [0.5, 1.35, 2.3], bear: [0.5, 1.1, 1.5], caribou: [0.38, 1.0, 1.6], sheep: [0.33, 0.75, 1.3] };   // half width, half length, height: its blocker

// ---------------------------------------------------------------- the northern lights
function auroraMesh() {
  const pos = [], uv = [], ph = [], idx = [], N = 72;
  [[-0.62, 0.42, 2500, 560, 0.0], [0.05, 0.5, 2900, 700, 2.1], [0.7, 0.4, 2650, 620, 4.3]].forEach(([az, span, R, y0, phase]) => {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = az + (t - 0.5) * 2 * span, r = R + 260 * Math.sin(t * 9 + phase), y = y0 + 90 * Math.sin(t * 5 + phase * 2);
      for (const v of [0, 1]) { pos.push(Math.sin(a) * r, y + v * 760, Math.cos(a) * r); uv.push(t, v); ph.push(phase); }
      if (i < N) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
  g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'attribute float aPh; varying vec2 vUv; varying float vPh; void main() { vUv = uv; vPh = aPh; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uK; varying vec2 vUv; varying float vPh;
      void main() {
        float u = vUv.x * 46.0 + vPh;
        float rays = 0.55 + 0.45 * sin(u * 3.1 + uTime * 0.33 + 2.0 * sin(u * 0.7 + uTime * 0.19));
        rays *= 0.65 + 0.35 * sin(u * 11.0 - uTime * 0.47);
        float band = smoothstep(0.0, 0.1, vUv.y) * pow(1.0 - vUv.y, 1.7);
        float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x) * (0.55 + 0.45 * sin(vUv.x * 7.0 + uTime * 0.06 + vPh));
        vec3 col = mix(vec3(0.12, 1.0, 0.42), vec3(0.5, 0.22, 0.85), smoothstep(0.3, 0.95, vUv.y));
        gl_FragColor = vec4(col * rays * band * ends * uK * 0.6, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.name = 'alaska-northern-lights'; m.frustumCulled = false; m.renderOrder = 2; m.visible = false;
  return m;
}

// ---------------------------------------------------------------- where they live
const OZ = ALASKA_ORIGIN[2];
// what lives beside the line at a point this far north (metres from Anchorage): [kind, share]
function mix(rz) {
  if (rz < -3000) return [['moose', 0.3], ['bear', 0.25], ['sheep', 0.25], ['eagle', 0.2]];          // the Kenai
  if (rz < 1500) return [['moose', 0.5], ['sheep', 0.25], ['bear', 0.1], ['eagle', 0.15]];           // Turnagain Arm, Anchorage
  if (rz < 3400) return [['moose', 0.5], ['bear', 0.3], ['eagle', 0.2]];                             // the Susitna valley
  if (rz < 6200) return [['caribou', 0.45], ['bear', 0.2], ['sheep', 0.2], ['moose', 0.15]];         // Broad Pass, Denali, Healy
  return [['moose', 0.45], ['caribou', 0.4], ['eagle', 0.15]];                                       // the interior
}

export function buildAlaskaWildlife(env) {
  const { tracks, groundAt } = env, main = tracks.lay.main, tables = Object.values(tracks.lay);
  const group = new THREE.Group();
  group.name = 'alaska-wildlife';
  env.parent.add(group);
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  const rng = mulberry32(90210);

  // ---- plan: one group every 150 to 320 m of line, clear of the stations; always eagles over the two ports ----
  const groups = [];
  const stations = Object.values(tracks.at);
  for (let s = 520; s < main.L - 200; s += 150 + rng() * 170) {
    main.posAt(s, P); main.tanAt(s, T);
    const seed = Math.floor(rng() * 1e9), pick = rng(), side = rng() < 0.5 ? 1 : -1;
    if (stations.some((a) => Math.hypot(a.x - P.x, a.z - P.z) < (a.id === 'anchorage' ? 470 : 300))) continue;
    let kind = 'moose', acc = 0;
    for (const [k, w] of mix(P.z - OZ)) { acc += w; if (pick < acc) { kind = k; break; } }
    const l = Math.hypot(T.x, T.z) || 1;
    groups.push({ kind, seed, side, x: P.x, z: P.z, y: P.y, nx: T.z / l, nz: -T.x / l, built: null });
  }
  for (const id of ['seward', 'whittier']) {
    const a = tracks.at[id];
    groups.push({ kind: 'eagle', seed: id.length * 7717, side: id === 'seward' ? -a.side : 1, x: a.x, z: a.z, y: a.y, nx: a.dir.z, nz: -a.dir.x, built: null, port: true });
  }

  const geos = new Map();
  const geoOf = (kind, v) => { const key = kind + v; if (!geos.has(key)) geos.set(key, mergeParts(MAKE[kind](v))); return geos.get(key); };
  const trackClear = (x, z) => { let best = 1e9; for (const tb of tables) { tb.posAt(tb.closestS(x, z), P); best = Math.min(best, Math.hypot(P.x - x, P.z - z)); } return best; };
  // open ground: no spruce can be planted here, and none of a thick stand's outliers reaches it. `thin`: the second
  // choice where the whole valley is forest: among thin trees
  const open = (x, z, thin) => (thin ? alaskaForest(x, z) < 0.3 : alaskaForest(x, z) < 0.03 && alaskaForest(x + 9, z) < 0.5 && alaskaForest(x - 9, z) < 0.5 && alaskaForest(x, z + 9) < 0.5 && alaskaForest(x, z - 9) < 0.5);
  const _pos = new THREE.Vector3(), _scl = new THREE.Vector3(), _quat = new THREE.Quaternion(), _mat = new THREE.Matrix4(), _eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const counts = { moose: 0, bear: 0, caribou: 0, sheep: 0, eagle: 0 };
  let blockers = 0, empty = 0;

  // a place for one animal near (cx, cz): its ground, and the way the land runs there (so it stands along the slope)
  function stand(x, z, kind, tilt, thin) {
    const y = groundAt(x, z);
    if (!(y > ALASKA_SEA_Y + 1.0) || !open(x, z, thin) || trackClear(x, z) < 24) return null;
    const gx = (groundAt(x + 1.5, z) - groundAt(x - 1.5, z)) / 3, gz = (groundAt(x, z + 1.5) - groundAt(x, z - 1.5)) / 3, slope = Math.hypot(gx, gz);
    if (slope > tilt) return null;
    if (kind === 'sheep' && alaskaSnow(x, z, y) > 0.55) return null;               // a white sheep on the snow is not seen
    return { x, y, z, slope, along: Math.atan2(-gz, gx) };                          // `along`: a heading that keeps to the contour
  }

  function build(G) {
    const r = mulberry32(G.seed), list = [], fly = [];
    const obj = new THREE.Group();
    obj.name = 'alaska-' + G.kind;
    if (G.kind === 'eagle') {
      const n = G.port ? 3 : 1 + Math.floor(r() * 2), out = G.port ? 70 : 40 + r() * 60;
      const cx = G.x + G.nx * G.side * out, cz = G.z + G.nz * G.side * out, base = Math.max(groundAt(cx, cz), G.y, ALASKA_SEA_Y);
      for (let i = 0; i < n; i++) fly.push({ cx: cx + (r() - 0.5) * 40, cz: cz + (r() - 0.5) * 40, rad: 26 + r() * 34, y: base + 34 + r() * 36, v: (r() < 0.5 ? -1 : 1) * (8 + r() * 3), ph: r() * 6.283, sc: 0.95 + r() * 0.15 });
    } else {
      const sheep = G.kind === 'sheep', herd = G.kind === 'caribou' ? 5 + Math.floor(r() * 5) : sheep ? 3 + Math.floor(r() * 4) : 1;
      const family = G.kind === 'bear' ? (r() < 0.4 ? 2 : 0) : G.kind === 'moose' ? (r() < 0.45 ? 1 : 0) : 0;       // cubs, a calf
      // the middle of the herd: tried at several distances from the line, both sides, until the ground is fit
      // (sheep: well up the mountain side, above the last trees, which is 300 m and more from the rails)
      let c = null, thin = false;
      for (let t = 0; t < 56 && !c; t++) {
        thin = t >= 36;
        const side = t % 2 ? -G.side : G.side, out = sheep ? 290 + r() * 260 : 30 + r() * 120, al = (r() - 0.5) * (sheep ? 400 : 240);
        const x = G.x + G.nx * side * out - G.nz * al, z = G.z + G.nz * side * out + G.nx * al;
        const s = stand(x, z, G.kind, sheep ? 0.8 : 0.3, thin);
        if (s && (!sheep || s.y - G.y > 50)) c = s;
      }
      if (c) {
        const face = r() * 6.283, spread = herd > 1 ? 7 + herd * 1.6 : 0;
        const put = (s, v, sc, yaw) => list.push({ ...s, v, sc, yaw: s.slope > 0.12 ? s.along + (r() < 0.5 ? 0 : Math.PI) : yaw });
        const kinds = G.kind === 'moose' ? (family ? [1] : [0, 0, 1, 2]) : G.kind === 'bear' ? [0, 1] : G.kind === 'caribou' ? [0, 1, 1, 2] : [0, 1, 1];
        for (let i = 0; i < herd; i++) {
          for (let t = 0; t < 8; t++) {
            const a = r() * 6.283, d = i ? 3 + r() * spread : 0, s = i ? stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, G.kind, sheep ? 0.8 : 0.3, thin) : c;
            if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 3.2)) continue;
            put(s, kinds[Math.floor(r() * kinds.length)], 0.92 + r() * 0.16, face + (r() - 0.5) * 1.6);
            break;
          }
        }
        for (let i = 0; i < family; i++) for (let t = 0; t < 8; t++) {                 // the young keep close to their mother
          const a = r() * 6.283, d = 2.6 + r() * 2.5, s = stand(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d, G.kind, 0.3, thin);
          if (!s || list.some((q) => Math.hypot(q.x - s.x, q.z - s.z) < 2.2)) continue;
          put(s, G.kind === 'moose' ? 2 : i, G.kind === 'moose' ? 0.56 : 0.5, face + (r() - 0.5) * 2);
          break;
        }
      } else empty++;
    }
    // one instanced mesh for each shape used
    const byShape = new Map();
    for (const a of list) { if (!byShape.has(a.v)) byShape.set(a.v, []); byShape.get(a.v).push(a); }
    for (const [v, as] of byShape) {
      const mesh = new THREE.InstancedMesh(geoOf(G.kind, v), MAT, as.length), b = BODY[G.kind];
      as.forEach((a, i) => {
        _quat.setFromEuler(_eul.set(0, a.yaw, 0));
        mesh.setMatrixAt(i, _mat.compose(_pos.set(a.x, a.y - 0.03 - b[0] * a.sc * a.slope * 0.5, a.z), _quat, _scl.set(a.sc, a.sc, a.sc)));
        if (a.sc > 0.7) { env.addBlocker(a.x, a.z, a.yaw, b[0] * a.sc, b[1] * a.sc, a.y + b[2] * a.sc); blockers++; }
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = true; mesh.receiveShadow = true;
      obj.add(mesh);
    }
    let wings = null;
    if (fly.length) {
      wings = new THREE.InstancedMesh(geoOf('eagle', 0), MAT, fly.length);
      wings.frustumCulled = false; wings.castShadow = true;
      obj.add(wings);
    }
    counts[G.kind] += list.length + fly.length;
    group.add(obj);
    G.built = { obj, list, fly, wings };
    if (fly.length) soar(G, 0);
  }

  // the eagles of one group, set on their circles (banked into the turn)
  let time = 0;
  function soar(G) {
    const { fly, wings } = G.built;
    fly.forEach((e, i) => {
      const a = e.ph + time * e.v / e.rad, dir = Math.sign(e.v);
      _quat.setFromEuler(_eul.set(0, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), -dir * 0.32));      // heading along the circle, the inner wing down
      wings.setMatrixAt(i, _mat.compose(_pos.set(e.cx + Math.sin(a) * e.rad, e.y + Math.sin(time * 0.21 + e.ph) * 2.5, e.cz + Math.cos(a) * e.rad), _quat, _scl.set(e.sc, e.sc, e.sc)));
    });
    wings.instanceMatrix.needsUpdate = true;
  }

  let aurora = null, night = 0, shown = 0;
  return {
    group, groups,
    update(dt, viewer) {
      time += dt;
      let built = false; shown = 0;
      for (const G of groups) {
        const d2 = (G.x - viewer.x) * (G.x - viewer.x) + (G.z - viewer.z) * (G.z - viewer.z);
        if (!G.built) { if (!built && d2 < BUILD_R * BUILD_R) { build(G); built = true; } else continue; }
        const vis = d2 < SHOW_R * SHOW_R;
        if (G.built.obj.visible !== vis) G.built.obj.visible = vis;
        if (vis) { shown++; if (G.built.wings) soar(G); }
      }
      if (aurora && aurora.visible) { aurora.position.set(viewer.x, 0, viewer.z); aurora.material.uniforms.uTime.value = time; }
    },
    setNight(k) {
      night = k;
      if (k > 0.05 && !aurora) { aurora = auroraMesh(); group.add(aurora); }
      if (aurora) { aurora.visible = k > 0.05; aurora.material.uniforms.uK.value = Math.min(1, Math.max(0, (k - 0.05) / 0.6)); }
    },
    // build every group now (tests)
    buildNow() { for (const G of groups) if (!G.built) build(G); return this.stats(); },
    stats() {
      let tris = 0;
      const shapes = {};
      for (const [k, g] of geos) { shapes[k] = g.attributes.position.count / 3; }
      for (const G of groups) if (G.built) G.built.obj.traverse((o) => { if (o.isInstancedMesh) tris += o.count * o.geometry.attributes.position.count / 3; });
      return { groups: groups.length, built: groups.filter((G) => G.built).length, empty, shown, animals: { ...counts }, blockers, trisIfAllDrawn: tris, shapes, night: +night.toFixed(2), aurora: !!(aurora && aurora.visible) };
    },
  };
}
