// terminalcrowd.js — the crowds in the big airports' terminals (terminal.js, concourse.js).
// People with somewhere to go, more or fewer of them with the hour of the game's day:
//   departing   curb -> front door -> a check-in island (queue, a desk) -> the security queue and a lane -> along
//               the concourse -> their gate's lounge (a seat, or standing) -> when the flight is called, the line
//               at the gate door -> down the jet bridge
//   arriving    out of a jet bridge -> the arrivals exit -> a baggage carousel (wait) -> a front door -> the curb
//   staff       desk agents, cleaners and crew on their rounds
// A flight is a real aeroplane parking at the gate when there is one (it is held, f.paxHold, while its people get
// off and on), and an imaginary one on the gate's own timetable otherwise.
//
// How it is made (all in the building's own frame, metres):
//   nav      a 0.5 m grid of the floor made from the building's own blockers plus a list of things to walk round;
//            A* on it, pulled straight and cached, gives every long walk. Short fixed walks (queues, security
//            lanes, to a seat) are straight lines checked against the grid when the building is made.
//   people   plain records stepped through a short list of steps (walk a path, go to a point, queue, wait, sit).
//   drawing  two instanced meshes (standing/walking, sitting) of one low-poly figure. Legs and arms swing in the
//            vertex shader from a per-person phase; clothes, skin and hair are per-person colours; the roller bag,
//            backpack and long hair are parts of the one figure that a per-person flag shows or hides.
// Nothing is simulated unless the viewer is near the building; far people are thinned out.
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { CHAR_MAT } from './gfx/human.js';

// ---------------------------------------------------------------- the daily rhythm
// the game's clock (0..1, 0 = 6 am, see formatGameTime) as an hour 0..24
export const hourOf = (t) => (6 + (((t % 1) + 1) % 1) * 24) % 24;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bump = (h, c, w) => { let d = Math.abs(h - c) % 24; if (d > 12) d = 24 - d; return Math.exp(-0.5 * (d / w) * (d / w)); };
// how busy an airport is at hour h, 0..1: a morning rush (about 6 to 9), a quieter middle of the day, an evening
// rush (about 16 to 20), nearly empty at night
export function busyAt(h) {
  h = ((h % 24) + 24) % 24;
  const day = sm(4.3, 6.3, h) * (1 - sm(21, 23.6, h));
  return Math.min(1, 0.05 + 0.3 * day + 0.72 * bump(h, 7.4, 1.35) + 0.72 * bump(h, 18, 1.75));
}
const foodAt = (h) => Math.min(1, 0.04 + 0.5 * busyAt(h) + 0.5 * bump(h, 12.6, 1.2) + 0.35 * bump(h, 19, 1.3));

// ---------------------------------------------------------------- the figure
const P_BODY = 0, P_LEGL = 1, P_LEGR = 2, P_ARML = 3, P_ARMR = 4, P_ROLL = 5, P_PACK = 6, P_LONG = 7;
const S_SHIRT = 0, S_PANTS = 1, S_SKIN = 2, S_HAIR = 3, S_FIXED = 4, S_BAG = 5;
const F_ROLL = 1, F_PACK = 2, F_LONG = 4;
const HIP = 0.88, SHOULDER = 1.38, SEAT_H = 0.48;
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

function figureGeo(pose) {
  const chunks = [];
  const add = (geo, part, slot, o = {}) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); _v.set(o.x || 0, o.y || 0, o.z || 0); _s.set(o.sx || 1, o.sy || 1, o.sz || 1);
    g.applyMatrix4(_m4.compose(_v, _q, _s));
    _c.set(o.color ?? 0xffffff);
    chunks.push({ pos: g.attributes.position.array, nor: g.attributes.normal.array, part, slot, r: _c.r, g: _c.g, b: _c.b });
  };
  const cyl = (rt, rb, h, seg = 6) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, true);
  const sph = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const head = (y, z = 0) => {
    add(cyl(0.05, 0.055, 0.1), P_BODY, S_SKIN, { y: y - 0.15, z });
    add(sph(0.11, 8, 6), P_BODY, S_SKIN, { y, z, sx: 0.92, sy: 1.1 });
    add(new THREE.SphereGeometry(0.118, 8, 3, 0, Math.PI * 2, 0, Math.PI * 0.55), P_BODY, S_HAIR, { y: y + 0.015, z: z - 0.012, rx: -0.35 });
    add(cyl(0.09, 0.075, 0.3), P_LONG, S_HAIR, { y: y - 0.15, z: z - 0.07, sz: 0.62 });
  };
  if (pose === 'sit') {
    const sy = SEAT_H;
    for (const s of [-1, 1]) {
      add(cyl(0.075, 0.068, 0.42), P_BODY, S_PANTS, { x: s * 0.1, y: sy + 0.02, z: 0.2, rx: Math.PI / 2 });      // thigh
      add(cyl(0.062, 0.055, 0.44), P_BODY, S_PANTS, { x: s * 0.1, y: sy - 0.22, z: 0.4 });                        // shin
      add(box(0.1, 0.07, 0.24), P_BODY, S_FIXED, { x: s * 0.1, y: 0.035, z: 0.45, color: 0x2b2b30 });
      add(cyl(0.05, 0.045, 0.32), P_BODY, S_SHIRT, { x: s * 0.22, y: sy + 0.38, z: 0.04, rx: 0.25 });             // upper arm
      add(cyl(0.043, 0.04, 0.28), P_BODY, S_SKIN, { x: s * 0.2, y: sy + 0.17, z: 0.18, rx: 1.3 });                // forearm on the lap
      add(sph(0.08, 6, 4), P_BODY, S_SHIRT, { x: s * 0.2, y: sy + 0.53, sy: 0.85 });
    }
    add(cyl(0.16, 0.15, 0.16, 8), P_BODY, S_PANTS, { y: sy + 0.04, sz: 0.7 });
    add(cyl(0.19, 0.155, 0.5, 8), P_BODY, S_SHIRT, { y: sy + 0.33, sz: 0.62 });
    head(sy + 0.76);
    add(box(0.3, 0.4, 0.16), P_PACK, S_BAG, { x: 0, y: 0.2, z: 0.62 });                                           // the backpack on the floor at their feet
  } else {
    for (const s of [-1, 1]) {
      const leg = s < 0 ? P_LEGL : P_LEGR, arm = s < 0 ? P_ARML : P_ARMR;
      add(cyl(0.078, 0.066, 0.84), leg, S_PANTS, { x: s * 0.1, y: 0.47 });
      add(box(0.1, 0.07, 0.25), leg, S_FIXED, { x: s * 0.1, y: 0.035, z: 0.04, color: 0x2b2b30 });
      add(cyl(0.052, 0.044, 0.56), arm, S_SHIRT, { x: s * 0.245, y: 1.11 });
      add(sph(0.05, 6, 4), arm, S_SKIN, { x: s * 0.25, y: 0.81, sy: 1.2 });
      add(sph(0.08, 6, 4), P_BODY, S_SHIRT, { x: s * 0.2, y: 1.39, sy: 0.85 });
    }
    add(cyl(0.16, 0.15, 0.16, 8), P_BODY, S_PANTS, { y: 0.9, sz: 0.7 });
    add(cyl(0.19, 0.155, 0.5, 8), P_BODY, S_SHIRT, { y: 1.19, sz: 0.62 });
    head(1.62);
    // a roller bag trailing behind the right hand (the right arm is held back to it), and a backpack
    add(box(0.24, 0.5, 0.36), P_ROLL, S_BAG, { x: 0.27, y: 0.33, z: -0.5, rx: -0.3 });
    add(box(0.022, 0.5, 0.022), P_ROLL, S_FIXED, { x: 0.27, y: 0.74, z: -0.36, rx: -0.3, color: 0x8a8f96 });
    add(box(0.3, 0.42, 0.17), P_PACK, S_BAG, { y: 1.2, z: -0.2 });
  }
  let n = 0; for (const c of chunks) n += c.pos.length / 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), ps = new Float32Array(n * 2);
  let o = 0;
  for (const c of chunks) {
    pos.set(c.pos, o * 3); nor.set(c.nor, o * 3);
    for (let i = 0, m = c.pos.length / 3; i < m; i++, o++) { col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; ps[o * 2] = c.part; ps[o * 2 + 1] = c.slot; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aPS', new THREE.BufferAttribute(ps, 2));
  return geo;
}

let FIG_MAT = null;
function figureMaterial() {
  if (FIG_MAT) return FIG_MAT;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: CHAR_MAT.roughness, metalness: 0 });
  mat.envMapIntensity = CHAR_MAT.envMapIntensity;
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 aPS; attribute vec3 aAnim; attribute vec3 aC0; attribute vec3 aC1; attribute vec3 aC2; attribute vec3 aC3;`)
      .replace('#include <color_vertex>', `#include <color_vertex>
  float cPart = aPS.x, cSlot = aPS.y, cFl = aAnim.z;
  bool cRoll = mod(cFl, 2.0) >= 1.0, cPack = mod(floor(cFl * 0.5), 2.0) >= 1.0, cLong = mod(floor(cFl * 0.25), 2.0) >= 1.0;
  vec3 cCol = cSlot < 0.5 ? aC0 : cSlot < 1.5 ? aC1 : cSlot < 2.5 ? aC2 : cSlot < 3.5 ? aC3 : aC0.brg * 0.42 + 0.06;
  vColor = (cSlot > 3.5 && cSlot < 4.5) ? color : pow(cCol, vec3(2.2));
  float cSw = sin(aAnim.x) * aAnim.y, cAng = 0.0, cPy = ${HIP.toFixed(2)};
  if (cPart > 0.5 && cPart < 1.5) cAng = cSw;
  else if (cPart > 1.5 && cPart < 2.5) cAng = -cSw;
  else if (cPart > 2.5 && cPart < 3.5) { cAng = -cSw * 0.8; cPy = ${SHOULDER.toFixed(2)}; }
  else if (cPart > 3.5 && cPart < 4.5) { cAng = cRoll ? 0.42 : cSw * 0.8; cPy = ${SHOULDER.toFixed(2)}; }
  bool cHide = (cPart > 4.5 && cPart < 5.5 && !cRoll) || (cPart > 5.5 && cPart < 6.5 && !cPack) || (cPart > 6.5 && !cLong);
  float cCs = cos(cAng), cSn = sin(cAng);`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  objectNormal = vec3(objectNormal.x, objectNormal.y * cCs - objectNormal.z * cSn, objectNormal.y * cSn + objectNormal.z * cCs);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { float ry = transformed.y - cPy; transformed = vec3(transformed.x, cPy + ry * cCs - transformed.z * cSn, ry * cSn + transformed.z * cCs); }
  if (cHide) transformed = vec3(0.0);`);
  };
  mat.customProgramCacheKey = () => 'tcnm-terminal-crowd';
  return (FIG_MAT = mat);
}
let GEO_WALK = null, GEO_SIT = null;

// one instanced mesh of n figures and its per-person arrays
function figureMesh(pose, max, centre) {
  const base = pose === 'sit' ? (GEO_SIT || (GEO_SIT = figureGeo('sit'))) : (GEO_WALK || (GEO_WALK = figureGeo('walk')));
  const geo = new THREE.BufferGeometry();                 // (shares the figure's vertex buffers; the per-person ones are its own)
  for (const k of ['position', 'normal', 'color', 'aPS']) geo.setAttribute(k, base.attributes[k]);
  const A = (n, T = Float32Array, norm = false) => { const a = new THREE.InstancedBufferAttribute(new T(max * n), n, norm); a.setUsage(THREE.DynamicDrawUsage); return a; };
  const anim = A(3), c0 = A(3, Uint8Array, true), c1 = A(3, Uint8Array, true), c2 = A(3, Uint8Array, true), c3 = A(3, Uint8Array, true);
  geo.setAttribute('aAnim', anim); geo.setAttribute('aC0', c0); geo.setAttribute('aC1', c1); geo.setAttribute('aC2', c2); geo.setAttribute('aC3', c3);
  const mesh = new THREE.InstancedMesh(geo, figureMaterial(), max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0; mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(centre.x, 2, centre.z), centre.r);       // the whole building: culled only when all of it is out of view
  mesh.raycast = () => {};
  mesh.userData.noAO = true;                               // (the occlusion pass draws with its own shader, which would not swing the limbs or hide the unused bags)
  mesh.name = 'terminal-crowd-' + pose;
  return { mesh, mat: mesh.instanceMatrix.array, anim: anim.array, c: [c0.array, c1.array, c2.array, c3.array], attrs: [mesh.instanceMatrix, anim, c0, c1, c2, c3], n: 0 };
}

// ---------------------------------------------------------------- what people look like
const SHIRTS = [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe6e4de, 0x1d2738, 0xff6fb5, 0xe67e22, 0x3f8f8c, 0x6b7280, 0xf4f2ec, 0x7a2e2e, 0x4e9fdd, 0x9aa66a, 0x30343c];
const PANTS = [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a, 0x6d6a60, 0x1f2a3a, 0x8a7a5a, 0x3d3d45];
const SKINS = [0xf0c8a0, 0xe0b184, 0xd9a066, 0xc68a5a, 0xa9744f, 0x8d5a3b];
const HAIRS = [0x1a1a1e, 0x3a2a1c, 0x6b3a1e, 0xd8b36a, 0x8b4513, 0x9a9a9a];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];
function rollLook(rng, kind = 'adult') {
  const child = kind === 'child';
  const l = { c0: pick(rng, SHIRTS), c1: pick(rng, PANTS), c2: pick(rng, SKINS), c3: pick(rng, HAIRS), fl: rng() < 0.38 ? F_LONG : 0,
    sc: child ? 0.58 + rng() * 0.22 : 0.93 + rng() * 0.14, girth: 0.9 + rng() * 0.22, v: child ? 1.2 : 1.12 + rng() * 0.42 };
  if (kind === 'crew') { l.c0 = 0x1d2738; l.c1 = 0x1d2738; l.fl |= F_ROLL; l.v = 1.4; }
  else if (kind === 'cleaner') { l.c0 = 0xd7e021; l.c1 = 0x2b2f36; l.v = 0.75; l.fl &= ~F_LONG; }
  else if (kind === 'guard') { l.c0 = 0x2b4a6e; l.c1 = 0x1d2738; l.v = 0.95; }
  return l;
}

// ---------------------------------------------------------------- the floor grid and the path finder
const CELL = 0.5, WALK = 0.6;                              // a cell is walkable when the nearest solid cell's centre is at least WALK away
function makeNav(x0, z0, x1, z1) {
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL), N = nx * nz;
  const solid = new Uint8Array(N).fill(1), dist = new Float32Array(N);
  const ci = (x) => Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / CELL))), cj = (z) => Math.min(nz - 1, Math.max(0, Math.floor((z - z0) / CELL)));
  // a room: the cells whose centres are inside it become floor
  const room = (ax0, az0, ax1, az1) => { for (let j = cj(az0 + CELL / 2); j <= cj(az1 - CELL / 2); j++) for (let i = ci(ax0 + CELL / 2); i <= ci(ax1 - CELL / 2); i++) solid[j * nx + i] = 0; };
  // a solid thing: every cell it touches
  const rect = (ax0, az0, ax1, az1) => { if (ax1 < x0 || ax0 > x1 || az1 < z0 || az0 > z1) return; for (let j = cj(az0); j <= cj(az1); j++) for (let i = ci(ax0); i <= ci(ax1); i++) solid[j * nx + i] = 1; };
  function finish() {
    const D = CELL, G = CELL * 1.4142, BIG = 1e3;
    for (let k = 0; k < N; k++) dist[k] = solid[k] ? 0 : BIG;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; let d = dist[k]; if (d === 0) continue;
      if (i > 0) d = Math.min(d, dist[k - 1] + D); else d = Math.min(d, D);
      if (j > 0) { d = Math.min(d, dist[k - nx] + D); if (i > 0) d = Math.min(d, dist[k - nx - 1] + G); if (i < nx - 1) d = Math.min(d, dist[k - nx + 1] + G); } else d = Math.min(d, D);
      dist[k] = d;
    }
    for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) {
      const k = j * nx + i; let d = dist[k]; if (d === 0) continue;
      if (i < nx - 1) d = Math.min(d, dist[k + 1] + D); else d = Math.min(d, D);
      if (j < nz - 1) { d = Math.min(d, dist[k + nx] + D); if (i < nx - 1) d = Math.min(d, dist[k + nx + 1] + G); if (i > 0) d = Math.min(d, dist[k + nx - 1] + G); } else d = Math.min(d, D);
      dist[k] = d;
    }
  }
  const clear = (x, z) => (x < x0 || x >= x1 || z < z0 || z >= z1) ? 0 : dist[cj(z) * nx + ci(x)];
  // is the straight line clear (every sample at least thr from anything solid)?
  const los = (ax, az, bx, bz, thr = WALK) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (CELL * 0.5)));
    for (let k = 0; k <= n; k++) { const t = k / n; if (clear(ax + (bx - ax) * t, az + (bz - az) * t) < thr) return false; }
    return true;
  };
  // the nearest walkable cell to a point (itself, or within 2 m)
  const snap = (x, z) => {
    const i0 = ci(x), j0 = cj(z); if (dist[j0 * nx + i0] >= WALK) return j0 * nx + i0;
    let best = -1, bd = 1e9;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue; const k = j * nx + i; if (dist[k] < WALK) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = k; } }
    return best;
  };
  // A* over the walkable cells; steps near walls cost more, so people keep to the middle of a corridor
  const g = new Float32Array(N), from = new Int32Array(N), stamp = new Uint32Array(N), closed = new Uint32Array(N); let gen = 0;
  const hk = [], hf = [];
  const push = (k, f) => { let i = hk.length; hk.push(k); hf.push(f); while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; hk[i] = hk[p]; hf[i] = hf[p]; i = p; } hk[i] = k; hf[i] = f; };
  const pop = () => { const top = hk[0], lk = hk.pop(), lf = hf.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= lf) break; hk[i] = hk[c]; hf[i] = hf[c]; i = c; } hk[i] = lk; hf[i] = lf; } return top; };
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
  let expanded = 0;
  function astar(s, t) {
    gen++; hk.length = 0; hf.length = 0;
    const ti = t % nx, tj = (t / nx) | 0;
    const h = (k) => { const di = Math.abs(k % nx - ti), dj = Math.abs(((k / nx) | 0) - tj); return (Math.max(di, dj) + 0.4142 * Math.min(di, dj)) * 1.5; };   // (weighted: a third of the cells looked at, and the line is pulled straight afterwards anyway)
    g[s] = 0; stamp[s] = gen; from[s] = -1; push(s, h(s));
    let guard = 0;
    while (hk.length) {
      const k = pop(); if (closed[k] === gen) continue; closed[k] = gen;
      if (k === t) { const out = []; for (let c = t; c >= 0; c = from[c]) out.push(c); expanded += guard; return out.reverse(); }
      if (++guard > 400000) break;
      const i = k % nx, j = (k / nx) | 0, gk = g[k];
      for (let b = 0; b < 8; b++) {
        const di = NB[b][0], dj = NB[b][1], i2 = i + di, j2 = j + dj;
        if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= nz) continue;
        const k2 = j2 * nx + i2, d2 = dist[k2]; if (d2 < WALK || closed[k2] === gen) continue;
        if (b > 3 && (dist[k + di] < WALK || dist[k + dj * nx] < WALK)) continue;      // no cutting a corner
        const ng = gk + NB[b][2] * (1 + (d2 < 1.7 ? (1.7 - d2) * 1.3 : 0));
        if (stamp[k2] !== gen || ng < g[k2]) { g[k2] = ng; stamp[k2] = gen; from[k2] = k; push(k2, ng + h(k2)); }
      }
    }
    return null;
  }
  // a walk from a to b: { n, x, z, ox, oz (how far a person may stand off the line to their right), cum, len }
  const cache = new Map(); let made = 0, failed = 0;
  function path(ax, az, bx, bz) {
    const key = Math.round(ax * 4) + ',' + Math.round(az * 4) + ',' + Math.round(bx * 4) + ',' + Math.round(bz * 4);
    if (cache.has(key)) return cache.get(key);
    let out = null;
    const s = snap(ax, az), t = snap(bx, bz), cells = s >= 0 && t >= 0 ? astar(s, t) : null;
    if (cells) {
      const px = [ax], pz = [az];
      for (let k = 1; k < cells.length - 1; k++) { px.push(x0 + (cells[k] % nx + 0.5) * CELL); pz.push(z0 + (((cells[k] / nx) | 0) + 0.5) * CELL); }
      px.push(bx); pz.push(bz);
      // pull the stair-stepped line straight wherever the straight line is as clear as its two ends
      const qx = [px[0]], qz = [pz[0]]; let a = 0;
      while (a < px.length - 1) {
        let j = a + 1; const ca = Math.max(0.45, clear(px[a], pz[a]));
        while (j + 1 < px.length && los(px[a], pz[a], px[j + 1], pz[j + 1], Math.min(1.1, ca, Math.max(0.45, clear(px[j + 1], pz[j + 1]))) - 0.01)) j++;
        qx.push(px[j]); qz.push(pz[j]); a = j;
      }
      // a point every 1.5 m or so, each with the room there is beside it
      const X = [], Z = [];
      for (let k = 0; k < qx.length - 1; k++) { const L = Math.hypot(qx[k + 1] - qx[k], qz[k + 1] - qz[k]), m = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i < m; i++) { X.push(qx[k] + (qx[k + 1] - qx[k]) * i / m); Z.push(qz[k] + (qz[k + 1] - qz[k]) * i / m); } }
      X.push(bx); Z.push(bz);
      const n = X.length, P = { n, x: new Float32Array(X), z: new Float32Array(Z), ox: new Float32Array(n), oz: new Float32Array(n), cum: new Float32Array(n), len: 0 };
      for (let k = 1; k < n; k++) P.cum[k] = P.cum[k - 1] + Math.hypot(X[k] - X[k - 1], Z[k] - Z[k - 1]);
      P.len = P.cum[n - 1];
      for (let k = 0; k < n; k++) {
        const a2 = Math.max(0, k - 1), b2 = Math.min(n - 1, k + 1); let dx = X[b2] - X[a2], dz = Z[b2] - Z[a2]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const w = Math.min(0.95, Math.max(0, clear(X[k], Z[k]) - 0.75)) * (k === 0 || k === n - 1 ? 0.6 : 1);
        P.ox[k] = -dz * w; P.oz[k] = dx * w;                                         // to the right of the way they face
      }
      out = P; made++;
    } else failed++;
    cache.set(key, out);
    return out;
  }
  return { room, rect, finish, clear, los, path, x0, z0, x1, z1, get stats() { return { made, failed, expanded, cells: N }; } };
}
// where a person is, d metres along a path, in lane l (0 = on the line, 1 = as far to the right as there is room)
const _pt = { x: 0, z: 0, dx: 0, dz: 1 };
function pathAt(P, d, l, i0) {
  let i = i0 | 0; const n = P.n, cum = P.cum;
  if (i > n - 2) i = n - 2; if (i < 0) i = 0;
  while (i < n - 2 && cum[i + 1] < d) i++;
  while (i > 0 && cum[i] > d) i--;
  const seg = cum[i + 1] - cum[i], t = seg > 1e-6 ? Math.min(1, Math.max(0, (d - cum[i]) / seg)) : 0;
  const ax = P.x[i] + P.ox[i] * l, az = P.z[i] + P.oz[i] * l, bx = P.x[i + 1] + P.ox[i + 1] * l, bz = P.z[i + 1] + P.oz[i + 1] * l;
  _pt.x = ax + (bx - ax) * t; _pt.z = az + (bz - az) * t; _pt.dx = bx - ax; _pt.dz = bz - az; _pt.i = i;
  return _pt;
}

// ---------------------------------------------------------------- the steps a person goes through
const PATH = 1, GO = 2, QUEUE = 3, DWELL = 4, HOLD = 5, CALL = 6, END = 7, RAMP = 8, SIT = 9, UNSIT = 10;
const IDLE = 0, DEPLANE = 1, PAUSE = 2, BOARD = 3;

// The engine: the people, the meshes, queues and gates of one building. `o`:
//   parent (the group the meshes go in), floor (y), seed, max (people), bounds [x0, z0, x1, z1], centre { x, z, r }
function makeCrowd(o) {
  const FLOOR = o.floor, MAX = o.max, rng = mulberry32(o.seed || 1);
  const nav = makeNav(o.bounds[0], o.bounds[1], o.bounds[2], o.bounds[3]);
  const people = [], hard = [];                               // hard: the solid things, for checking nobody is inside one
  const W = figureMesh('walk', MAX, o.centre), S = figureMesh('sit', MAX, o.centre);
  o.parent.add(W.mesh, S.mesh);
  const C = { nav, rng, people, FLOOR, hard, W, S, time: 0, died: 0, lost: 0 };
  C.solid = (x0, z0, x1, z1, soft) => { nav.rect(x0, z0, x1, z1); if (!soft) hard.push([x0, z0, x1, z1]); };

  // ---- people ----
  C.spawn = (x, z, look, steps, tag) => {
    if (people.length >= MAX) return null;
    const p = { x, z, y: FLOOR, yaw: 0, ty: 0, v: look.v, lane: 0.12 + rng() * 0.88, ph: rng() * 6.28, amp: 0, mv: 0, sit: 0, grow: 0, dying: 0,
      look, sc: look.sc, fl: look.fl, key: rng(), steps, si: 0, ss: -1, pd: 0, pi: 0, on: 0, t: 0, qi: 0, qd: 0, tag, gate: null, seat: null, inb: null, hd: rng() * 7, free: null };
    people.push(p);
    return p;
  };
  const kill = (p) => { p.dying = 1; };
  C.kill = kill;
  const release = (p) => {
    if (p.seat) { p.seat.free = true; p.seat = null; }
    if (p.inb) { p.inb.inbound--; p.inb = null; }
    if (p.pend) { p.pend.pend--; p.pend = null; }
    if (p.q) { const q = p.q, i = q.m.indexOf(p); if (i >= 0) { q.m.splice(i, 1); for (let k = i; k < q.m.length; k++) q.m[k].qi = k; } p.q = null; }
    if (p.gate) { const w = p.gate.waiting, i = w.indexOf(p); if (i >= 0) w.splice(i, 1); if (p.boarding) p.gate.toBoard--; p.gate = null; }
    if (p.free) { p.free(p); p.free = null; }
  };
  C.clear = () => { for (const p of people) release(p); people.length = 0; };

  // ---- queues: a line of people along a polyline, head first ----
  C.queue = (pts, sp = 0.78) => {
    const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const q = { pts, cum, len: cum[cum.length - 1], sp, m: [], slots: 0, pend: 0 };
    q.slots = Math.floor(q.len / sp);
    q.at = (d, out) => { let i = 0; while (i < pts.length - 2 && cum[i + 1] < d) i++; const t = Math.min(1, Math.max(0, (d - cum[i]) / (cum[i + 1] - cum[i] || 1))); out.x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t; out.z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t; out.dx = pts[i][0] - pts[i + 1][0]; out.dz = pts[i][1] - pts[i + 1][1]; return out; };
    q.ready = () => q.m.length && q.m[0].on && q.m[0].qd <= 0.06;
    q.pop = () => { const p = q.m.shift(); for (let k = 0; k < q.m.length; k++) q.m[k].qi = k; p.q = null; return p; };   // (the caller sends them on: p.si++)
    // put someone straight into the line (when the building is first filled)
    q.seed = (p) => { p.qi = q.m.length; p.qd = Math.min(q.len, p.qi * sp); q.m.push(p); p.q = q; p.on = 1; p.ss = p.si; q.at(p.qd, _pt); p.x = _pt.x; p.z = _pt.z; p.yaw = p.ty = Math.atan2(_pt.dx, _pt.dz); };
    return q;
  };
  // cut a queue's line short where the floor is not clear
  C.clip = (pts, thr = 0.5) => {
    const out = [pts[0]];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 0.4); let ok = n;
      for (let i = 1; i <= n; i++) if (nav.clear(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < thr) { ok = i - 1; break; }
      if (ok > 0) out.push([a[0] + (b[0] - a[0]) * ok / n, a[1] + (b[1] - a[1]) * ok / n]);
      if (ok < n) break;
    }
    return out;
  };
  const len = (pts) => { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return L; };

  // ---- a gate: its lounge (seats, standing places), its boarding line, its door and jet bridge, its flights ----
  // spec: { idx, wallX, doorZ, anchor {x, z}, blocks [{ rows [x], z0, z1, ez, via [[x, z]] }], lines [[[x, z]…]…], stands [{ x, z, yaw, via }], cap }
  C.gate = (spec, arrivalSteps) => {
    const G = { spec, idx: spec.idx, anchor: spec.anchor, seats: [], stands: [], waiting: [], inbound: 0, toBoard: 0, state: IDLE, t: 0, bt: 0, emit: 0, emitT: 0, popT: 0,
      cap: spec.cap, plane: null, held: null, holdT: 0, perm: false, ok: nav.clear(spec.anchor.x, spec.anchor.z) >= WALK, flights: 0 };
    const A = spec.anchor, zMin = o.bounds[1] + 1.3, zMax = o.bounds[3] - 1.3;
    const viaOK = (via, x, z) => { let px = A.x, pz = A.z; for (const [vx, vz] of via) { if (!nav.los(px, pz, vx, vz, 0.5)) return false; px = vx; pz = vz; } return nav.los(px, pz, x, z, 0.5); };
    if (G.ok) for (const b of spec.blocks) for (const rx of b.rows) {
      const ex = rx - 1.4, via = [...(b.via || []), [ex, b.ez]];
      for (let k = 0, n = Math.floor((b.z1 - b.z0) / 0.62); k < n; k++) {
        const z = b.z0 + 0.31 + k * 0.62;
        if (z < zMin || z > zMax || o.inJunk(rx, z) || !viaOK(via, ex, z)) continue;
        G.seats.push({ x: rx - 0.02, z, fx: rx - 0.8, ex, yaw: -Math.PI / 2, via, free: true });
      }
    }
    if (G.ok) for (const s of spec.stands) if (nav.clear(s.x, s.z) >= 0.5 && viaOK(s.via || [], s.x, s.z)) G.stands.push({ ...s, via: s.via || [], free: true });
    for (const list of [G.seats, G.stands]) for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; }
    // the boarding line: the first of the offered lines that is long enough once clipped to clear floor
    let line = null;
    for (const cand of spec.lines) { const c = C.clip(cand); if (!line || len(c) > len(line)) line = c; if (len(c) >= 9) { line = c; break; } }
    G.q = line && len(line) >= 3 ? C.queue(line) : null;
    G.dz = spec.doorZ;
    const tail = () => G.q && nav.path(A.x, A.z, G.q.pts[G.q.pts.length - 1][0], G.q.pts[G.q.pts.length - 1][1]);
    const aboard = (p) => { p.boarding = 0; G.toBoard--; };
    const boardSteps = (p) => { const off = (p.lane - 0.5) * 0.9; return [[PATH, tail()], [QUEUE, G.q], [CALL, aboard], [GO, spec.wallX + 0.3, G.dz + off], [RAMP, spec.wallX - 9, G.dz + off, FLOOR + 1.2], [END]]; };
    const toSeat = (p, s) => { s.free = false; p.seat = s; const st = []; for (const [vx, vz] of s.via) st.push([GO, vx, vz]); if (s.fx != null) st.push([GO, s.ex, s.z], [GO, s.fx, s.z], [SIT, s]); else st.push([GO, s.x, s.z], [DWELL, 0.1, s.yaw]); st.push([HOLD]); return st; };
    const fromSeat = (p) => {
      const s = p.seat, st = []; if (!s) return st;
      if (s.fx != null) st.push([UNSIT, s.fx, s.z], [GO, s.ex, s.z]);
      for (let k = s.via.length - 1; k >= 0; k--) st.push([GO, s.via[k][0], s.via[k][1]]);
      st.push([GO, A.x, A.z]); s.free = true; p.seat = null;
      return st;
    };
    const place = (p) => {                                   // a seat for most, a standing place for some; null when the lounge is full
      const wantStand = rng() < 0.22, a = wantStand ? G.stands : G.seats, b = wantStand ? G.seats : G.stands;
      return a.find((s) => s.free) || b.find((s) => s.free) || null;
    };
    // a departing passenger has reached the lounge
    G.arrive = (p) => {
      if (p.inb) { p.inb.inbound--; p.inb = null; }
      p.gate = G;
      if (G.state === BOARD && G.q && G.bt < 130 && G.toBoard < G.q.slots - 1) { p.boarding = 1; G.toBoard++; p.tag = 'boarding'; p.steps = boardSteps(p); p.si = 0; p.ss = -1; return; }
      const s = place(p);
      p.tag = 'lounge'; G.waiting.push(p);
      p.steps = s ? toSeat(p, s) : [[GO, A.x + (rng() - 0.5) * 1.6, A.z + (rng() - 0.5) * 1.6], [HOLD]]; p.si = 0; p.ss = -1;
    };
    // the flight is called: leave the seat and join the line
    G.release = (p) => {
      const i = G.waiting.indexOf(p); if (i >= 0) G.waiting.splice(i, 1);
      p.boarding = 1; G.toBoard++; p.tag = 'boarding';
      p.steps = [...fromSeat(p), ...boardSteps(p)]; p.si = 0; p.ss = -1;
    };
    // put someone straight into the lounge (when the building is first filled)
    G.fill = (look) => {
      const s = place(); if (!s) return null;
      const p = C.spawn(s.x, s.z, look, [[HOLD]], 'lounge'); if (!p) return null;
      s.free = false; p.seat = s; p.gate = G; p.grow = 1; p.yaw = p.ty = s.yaw; if (s.fx != null) p.sit = 1; G.waiting.push(p);
      return p;
    };
    G.start = (nArr, plane) => {
      G.flights++; G.emit = nArr; G.emitT = 1.5; G.bt = 0; G.popT = 2;
      G.state = nArr > 0 ? DEPLANE : BOARD;
      if (plane) { G.held = plane; plane.paxHold = true; G.holdT = 0; }
    };
    const unhold = () => { if (G.held) { G.held.paxHold = false; G.held = null; } };
    G.unhold = unhold;
    G.update = (dt) => {
      if (G.held && ((G.holdT += dt) > 170 || G.held !== G.plane)) unhold();
      if (G.state === IDLE) { G.t -= dt; return; }
      if (G.state === DEPLANE) {
        G.emitT -= dt;
        if (G.emitT <= 0 && G.emit > 0) {
          G.emitT = 0.7 + rng() * 0.8; G.emit--;
          if (people.length > MAX - 12) return;
          const off = (rng() - 0.5) * 0.9, look = rollLook(rng), p = C.spawn(spec.wallX - 9, G.dz + off, look, null, 'arrival');
          if (p) { p.y = FLOOR + 1.2; p.yaw = p.ty = Math.PI / 2; p.steps = [[RAMP, spec.wallX + 0.5, G.dz + off, FLOOR], ...arrivalSteps(p, G)]; }
        }
        if (G.emit <= 0 && G.emitT <= -6) { G.state = BOARD; G.bt = 0; }
        return;
      }
      // boarding
      G.bt += dt; G.popT -= dt;
      if (G.q && G.popT <= 0 && G.q.ready()) { G.q.pop().si++; G.popT = 1.0 + rng() * 0.6; }
      if (!G.q || (G.bt > 22 && G.toBoard <= 0 && (G.waiting.length === 0 || G.bt > 130)) || G.bt > 200) { G.state = IDLE; G.t = -1; unhold(); }
    };
    return G;
  };

  // ---- one frame of one person ----
  const move = (p, tx, tz, sp, dt) => {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), st = sp * dt;
    p.mv = 1;
    if (d <= st) { p.x = tx; p.z = tz; if (d > 1e-3) p.ty = Math.atan2(dx, dz); return true; }
    p.x += dx / d * st; p.z += dz / d * st; p.ty = Math.atan2(dx, dz); return false;
  };
  const step = (p, dt) => {
    for (let guard = 0; guard < 8; guard++) {
      const st = p.steps[p.si]; if (!st) { kill(p); return; }
      const first = p.ss !== p.si; p.ss = p.si;
      switch (st[0]) {
        case GO: if (move(p, st[1], st[2], p.v * (st[3] || 1), dt)) p.si++; return;
        case PATH: {
          const P = st[1]; if (!P) { C.lost++; kill(p); return; }
          if (first) { p.pd = st[2] || 0; p.pi = 0; const a = pathAt(P, p.pd, p.lane, 0); p.on = Math.hypot(a.x - p.x, a.z - p.z) < 0.25 ? 1 : 0; }
          if (!p.on) { const a = pathAt(P, p.pd, p.lane, p.pi); if (move(p, a.x, a.z, p.v, dt)) p.on = 1; return; }
          p.pd += p.v * dt;
          const a = pathAt(P, Math.min(p.pd, P.len), p.lane, p.pi); p.pi = a.i; p.x = a.x; p.z = a.z; p.mv = 1;
          if (a.dx * a.dx + a.dz * a.dz > 1e-6) p.ty = Math.atan2(a.dx, a.dz);
          if (p.pd >= P.len) p.si++;
          return;
        }
        case QUEUE: {
          const q = st[1];
          if (first && p.q !== q) { p.qi = q.m.length; q.m.push(p); p.q = q; p.qd = q.len; p.on = 0; if (p.pend) { p.pend.pend--; p.pend = null; } }
          if (!p.on) { q.at(q.len, _pt); if (move(p, _pt.x, _pt.z, p.v, dt)) p.on = 1; return; }
          const ahead = p.qi > 0 ? q.m[p.qi - 1] : null, td = Math.max(p.qi * q.sp, ahead ? ahead.qd + q.sp : 0);
          if (p.qd > td + 0.02) { p.qd = Math.max(td, p.qd - Math.min(p.v, 1.1) * dt); q.at(p.qd, _pt); p.x = _pt.x; p.z = _pt.z; p.mv = 1; } else q.at(p.qd, _pt);
          p.ty = Math.atan2(_pt.dx, _pt.dz);
          return;
        }
        case DWELL: if (first) { p.t = st[1]; if (st[2] != null) p.ty = st[2]; } p.t -= dt; if (p.t > 0) return; p.si++; break;
        case HOLD: { const G = p.gate; if (G && G.state === BOARD && G.q && G.bt > p.hd && G.bt < 130 && G.toBoard < G.q.slots - 1) { G.release(p); break; } return; }   // the flight is called (as many at a time as the line holds)
        case CALL: p.si++; st[1](p, st[2]); break;
        case RAMP: {
          if (first) { p.ry = p.y; p.rd = Math.hypot(st[1] - p.x, st[2] - p.z) || 1; }
          const done = move(p, st[1], st[2], p.v * 0.9, dt), left = Math.hypot(st[1] - p.x, st[2] - p.z);
          p.y = st[3] + (p.ry - st[3]) * Math.min(1, left / p.rd);
          if (done) { p.y = st[3]; p.si++; }
          return;
        }
        case SIT: { const s = st[1]; p.sit = 1; p.x = s.x; p.z = s.z; p.yaw = p.ty = s.yaw; p.si++; break; }
        case UNSIT: p.sit = 0; p.x = st[1]; p.z = st[2]; p.si++; break;
        case END: kill(p); return;
        default: p.si++;
      }
    }
  };

  // ---- step everybody and write the two meshes. (vx, vz): the viewer, in the building's frame ----
  const put = (M, p, sc, y) => {
    const k = M.n++, m = M.mat, o16 = k * 16, c = Math.cos(p.yaw), s = Math.sin(p.yaw), sx = sc * p.look.girth;
    m[o16] = c * sx; m[o16 + 1] = 0; m[o16 + 2] = -s * sx; m[o16 + 3] = 0;
    m[o16 + 4] = 0; m[o16 + 5] = sc; m[o16 + 6] = 0; m[o16 + 7] = 0;
    m[o16 + 8] = s * sx; m[o16 + 9] = 0; m[o16 + 10] = c * sx; m[o16 + 11] = 0;
    m[o16 + 12] = p.x; m[o16 + 13] = y; m[o16 + 14] = p.z; m[o16 + 15] = 1;
    const a = k * 3; M.anim[a] = p.ph; M.anim[a + 1] = p.amp * 0.5; M.anim[a + 2] = p.fl;
    const L = p.look;
    for (let j = 0; j < 4; j++) { const hex = j === 0 ? L.c0 : j === 1 ? L.c1 : j === 2 ? L.c2 : L.c3, cc = M.c[j]; cc[a] = hex >> 16; cc[a + 1] = (hex >> 8) & 255; cc[a + 2] = hex & 255; }
  };
  C.step = (dt, vx, vz, draw = true) => {
    C.time += dt;
    W.n = 0; S.n = 0;
    const turn = Math.min(1, dt * 9), ease = Math.min(1, dt * 10);
    for (let i = people.length - 1; i >= 0; i--) {
      const p = people[i];
      p.mv = 0;
      if (p.dying) { p.grow -= dt / 0.35; if (p.grow <= 0) { release(p); people[i] = people[people.length - 1]; people.pop(); C.died++; continue; } }
      else { if (p.grow < 1) p.grow = Math.min(1, p.grow + dt / 0.35); step(p, dt); }
      if (p.mv) p.ph += dt * p.v * 2.3 / p.sc;
      p.amp += ((p.mv ? 1 : 0) - p.amp) * ease;
      let dy = p.ty - p.yaw; if (dy > Math.PI) dy -= 6.2832; else if (dy < -Math.PI) dy += 6.2832; p.yaw += dy * turn;
      if (!draw) continue;
      const dx = p.x - vx, dz = p.z - vz, r = 70 + 210 * p.key;                    // far people are thinned out: each has their own distance to vanish at
      if (dx * dx + dz * dz > r * r) continue;
      const sc = p.sc * (0.25 + 0.75 * p.grow);
      if (p.sit) put(S, p, sc, p.y + SEAT_H * (1 - sc)); else put(W, p, sc, p.y + Math.abs(Math.sin(p.ph)) * 0.022 * p.amp);
    }
    for (const M of [W, S]) {
      M.mesh.count = M.n;
      if (M.n) for (const a of M.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, M.n * a.itemSize); a.needsUpdate = true; }      // (only the part in use is sent)
    }
  };
  C.hide = () => { W.mesh.count = 0; S.mesh.count = 0; };
  // is anybody standing inside something solid? (for tests) -> a list of { tag, x, z }
  C.check = () => {
    const bad = [];
    for (const p of people) {
      if (p.y > FLOOR + 0.05 || p.fixed) continue;
      for (const r of hard) if (p.x > r[0] + 0.12 && p.x < r[2] - 0.12 && p.z > r[1] + 0.12 && p.z < r[3] - 0.12) { if (p.sit && p.seat) break; bad.push({ tag: p.tag, x: +p.x.toFixed(2), z: +p.z.toFixed(2), step: p.steps[p.si] && p.steps[p.si][0], r }); break; }
    }
    return bad;
  };
  return C;
}

// what the aeroplanes are doing at this airport's gates: gate index -> the aeroplane parked there
function parkedAt(planes, hubId, out) {
  out.length = 0;
  if (planes) for (const f of planes) if (f.phase === 'park' && f.atId === hubId && f.gateIdx != null) out[f.gateIdx] = f;
  return out;
}
// the flights at a set of gates: real aeroplanes arriving, and each gate's own imaginary timetable
function runGates(C, gates, dt, busy, parked, gateBase, sizeArr) {
  const rng = C.rng;
  for (const G of gates) {
    const f = parked[gateBase + G.idx] || null;
    if (f !== G.plane) {
      G.plane = f; G.perm = !!f && f.waitT === Infinity;
      // an aeroplane has just come onto the gate: its people get off, the lounge boards (it is held meanwhile)
      if (f && !G.perm && G.state === IDLE && C.time - (G.last || -1e9) > 60 && G.q) { G.start(sizeArr(G), f); G.last = C.time; }
    }
    if (G.state === IDLE && G.t <= 0) {
      if (G.t > -0.5 && G.q && busy > 0.035) { G.start(G.perm || f ? 0 : sizeArr(G), null); G.last = C.time; }
      // the next imaginary flight: every seven to eleven minutes at the busiest, much rarer at night
      else G.t = (G.perm ? 300 : 420 + rng() * 240) * (0.75 + rng() * 0.5) / Math.pow(Math.max(0.08, busy), 0.8) * (G.t < -1.5 ? rng() : 1) + 0.6;
    }
    G.update(dt);
  }
}

// ================================================================= the main terminal
// o: { parent, floor, seed, AX, SX, BX, ZL, gatesZ, blockers, avoid [[x0, x1, z0, z1, soft?]], lanes [z], exitZ, entrances [z],
//      islands [z], islandX [x0, x1], islandCol [hex], claim [{ x, z, R, S }], chairs [{ x, z, yaw }], gateBase }
export function buildTerminalCrowd(o) {
  const { AX, SX, BX, ZL, floor: FLOOR } = o;
  const MAXP = o.max || 640;                                 // the most people at once (the busiest minutes of the two rushes)
  const extra = [];                                          // more solid things and rooms, added by whoever builds onto the terminal (bigairports.js)
  const rooms = [];
  let bagHook = null;                                        // (where the baggage system runs) a bag put on a check-in scale, sent down the belt, or taken off a claim carousel: baggage.js
  let sky = null;                                            // Houston: the Skyway station at the terminal { lift {x, z}, foot {x, z}, head {x, z, y} }
  let C = null, B = null;                                    // the engine, and everything built on it (made the first time somebody is near)
  const parked = [];
  let active = false, lastHour = -99, scanT = 0, hour = 12;
  const dbg = { hour: null };

  function init() {
    const junk = o.avoid.map(([x0, x1, z0, z1, soft]) => [x0, z0, x1, z1, soft]);
    C = makeCrowd({ parent: o.parent, floor: FLOOR, seed: o.seed, max: MAXP, bounds: [AX - 24, -ZL - 0.5, BX + 9, ZL + 0.5], centre: { x: (AX + BX) / 2, z: 0, r: ZL + 60 },
      inJunk: (x, z) => junk.some((r) => x > r[0] - 0.3 && x < r[2] + 0.3 && z > r[1] - 0.3 && z < r[3] + 0.3) });
    const nav = C.nav, rng = C.rng;
    nav.room(AX, -ZL, BX, ZL); nav.room(BX, -ZL, BX + 7.7, ZL);                    // the building, and the pavement under the canopy
    for (const r of rooms) nav.room(r[0], r[1], r[2], r[3]);
    for (const b of [...o.blockers, ...extra]) { if (b.top < FLOOR + 0.4 || (b.bot != null && b.bot > FLOOR + 1.6)) continue; C.solid(b.x - b.hw, b.z - b.hl, b.x + b.hw, b.z + b.hl); }
    for (const r of junk) C.solid(r[0], r[1], r[2], r[3], r[4]);
    nav.finish();
    const P = (ax, az, bx, bz) => nav.path(ax, az, bx, bz);
    const free = (x, z, thr = WALK) => nav.clear(x, z) >= thr;

    // ---- the gates ----
    const arrivalSteps = (p, G) => fromAirside(p, AX + 2.3, G.dz);
    const gates = o.gatesZ.map((gz, gi) => {
      const dz = Math.max(-ZL + 1.1, Math.min(ZL - 1.1, gz - 8)), rows = [AX + 6, AX + 9, AX + 12], ez = gz - 0.6;
      const stands = [];
      for (let z = gz + 3.4; z < gz + 12.5; z += 1.25) stands.push({ x: AX + 1.35, z, yaw: -Math.PI / 2, via: [[AX + 1.6, ez]] });            // at the window, looking at the aeroplane
      for (let z = gz - 12; z < gz + 12.5; z += 1.5) if (Math.abs(z - ez) > 2.2) stands.push({ x: AX + 13.45, z, yaw: [-Math.PI / 2, 0, Math.PI, -Math.PI / 2][Math.floor(rng() * 4)] });
      let anchor = { x: AX + 13.7, z: ez };
      for (const [dx, dzz] of [[0, 0], [0.6, 0], [0, -1.2], [0, 1.2], [1.2, 0]]) if (free(AX + 13.7 + dx, ez + dzz)) { anchor = { x: AX + 13.7 + dx, z: ez + dzz }; break; }
      return C.gate({ idx: gi, wallX: AX, doorZ: dz, anchor, cap: (o.gatesZ.length > 7 ? 46 : 76) * (0.7 + rng() * 0.5),
        blocks: [{ rows, z0: gz - 13, z1: gz - 3.6, ez }, { rows, z0: gz + 2.4, z1: gz + 13, ez }],
        lines: [[[AX + 2.1, dz], [AX + 2.4, gz - 14.5], [AX + 13.3, gz - 14.5]], [[AX + 1.7, dz + 0.4], [AX + 1.5, ez], [AX + 13.2, ez]]], stands }, arrivalSteps);
    });

    // ---- landside places ----
    const depDoors = o.entrances.filter((z) => z > 0), allDoors = o.entrances;
    const nearest = (list, z) => list.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
    // check-in: each side of each island has a line and up to four open desks at the front end
    const [IX0, IX1] = o.islandX;
    const sides = [];
    o.islands.forEach((iz, i) => { for (const s of [-1, 1]) {
      const zq = iz + s * 4.6, xq = IX1 + (s > 0 ? 1.7 : 0.5), line = C.clip([[IX1 - 9.5, zq], [xq, zq], [xq, iz + s * 13.6]]);
      const desks = []; for (let k = 11; k >= 8; k--) { const x = IX0 + 1.2 + 2.4 * k; desks.push({ x: x - 0.15, z: iz + s * 2.45, yaw: s > 0 ? Math.PI : 0, ax: x + 1.2, az: iz + s * 1.0, ayaw: s > 0 ? 0 : Math.PI, by: null, agent: null }); }
      if (len2(line) >= 4 && desks.every((d) => free(d.x, d.z, 0.5))) sides.push({ iz, s, q: C.queue(line), desks, open: 1, col: o.islandCol[i % o.islandCol.length], door: nearest(depDoors, iz + s * 6), t: 0 });
    } });
    // security: the roped queue back and forth, then a lane each
    const QX = [SX + 11.7, SX + 13.9, SX + 16.1];
    const secQ = C.queue([[SX + 9.8, 10.8], [QX[0], 10.8], [QX[0], -10.8], [QX[1], -10.8], [QX[1], 10.8], [QX[2], 10.8], [QX[2], -10.8], [SX + 18.7, -10.8]]);
    const secTail = { x: SX + 18.7, z: -10.8 };
    const lanes = o.lanes.map((z) => ({ z, t: 0, post: { x: SX - 2.3, z } })).filter((l) => free(l.post.x, l.post.z) && !junk.some((r) => !r[4] && l.post.x > r[0] - 0.4 && l.post.x < r[2] + 0.4 && l.z > r[1] - 0.4 && l.z < r[3] + 0.4));
    // the arrivals exit through the security wall, baggage claim, the doors out
    const exitAir = { x: SX - 2.6, z: o.exitZ }, exitLand = { x: SX + 2.8, z: o.exitZ };
    const claims = o.claim.map((c) => {
      const slots = [];
      for (const sd of [-1, 1]) {
        const an = { x: c.x + sd * (c.R + 2.3), z: c.z };
        if (!free(an.x, an.z)) continue;
        for (let row = 0; row < 2; row++) for (let t = -c.S + 0.4 + row * 0.47; t <= c.S - 0.3; t += 0.95) {
          const x = c.x + sd * (c.R + 1.05 + row * 0.95), z = c.z + t;
          if (free(x, z, 0.5) && nav.los(an.x, an.z, x, z, 0.5)) slots.push({ x, z, yaw: sd > 0 ? -Math.PI / 2 : Math.PI / 2, an, free: true, row });
        }
      }
      for (let k = slots.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [slots[k], slots[j]] = [slots[j], slots[k]]; }
      slots.sort((a, b) => a.row - b.row);
      return { c, slots, door: nearest(allDoors, c.z) };
    });
    const exitDoor = nearest(allDoors.filter((z) => z < 0).length ? allDoors.filter((z) => z < 0) : allDoors, o.exitZ);
    function len2(pts) { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return L; }

    // ---- the ways through ----
    const tagger = (t) => (p) => { p.tag = t; };
    // out through a front door and away along the pavement
    const outDoor = (p, zd) => { const off = (p.lane - 0.5) * 2.4, away = zd + (rng() < 0.5 ? -1 : 1) * (5 + rng() * 22); return [[GO, BX + 2.2, zd + off], [CALL, tagger('curb')], [GO, BX + 3 + rng() * 3.5, Math.max(-ZL + 3, Math.min(ZL - 3, away))], [END]]; };
    // an arriving passenger, from a point airside to the arrivals exit, baggage claim and out
    function fromAirside(p, x, z) {
      const st = [[GO, x, z + (p.lane - 0.5) * 1.2], [PATH, P(x, z, exitAir.x, exitAir.z)], [CALL, tagger('exit')], [GO, exitLand.x, exitLand.z + (p.lane - 0.5) * 1.6]];
      const cl = claims.length && rng() < 0.68 ? claims[Math.floor(rng() * claims.length)] : null;
      const slot = cl && cl.slots.find((s) => s.free);
      if (slot) {
        slot.free = false; p.free = () => { slot.free = true; };
        const leave = (q) => { slot.free = true; q.free = null; q.fl |= F_ROLL; q.tag = 'exit'; if (bagHook) bagHook('claim', cl.c); };           // they have their bag now (and it is off the belt)
        st.push([PATH, P(exitLand.x, exitLand.z, slot.an.x, slot.an.z)], [CALL, tagger('claim')], [GO, slot.x, slot.z], [DWELL, 25 + rng() * 70, slot.yaw], [CALL, leave], [GO, slot.an.x, slot.an.z],
          [PATH, P(slot.an.x, slot.an.z, BX - 1.8, cl.door)], ...outDoor(p, cl.door));
      } else st.push([PATH, P(exitLand.x, exitLand.z, BX - 1.8, exitDoor)], ...outDoor(p, exitDoor));
      return st;
    }
    // (Houston) the Skyway to Concourse B is a place to go to like a gate: up its escalator and away
    const skyDest = () => ({ anchor: sky.foot, inbound: 0, arrive: (p) => { if (p.inb) { p.inb.inbound--; p.inb = null; } p.tag = 'skyway'; p.steps = [[GO, sky.foot.x, sky.foot.z], [RAMP, sky.head.x, sky.head.z, sky.head.y], [END]]; p.si = 0; p.ss = -1; } });
    let skyD = null;
    // a departing party of n, from the curb (or already part of the way, when the building is first filled)
    const pickDest = () => {
      let best = null, bd = 1;
      for (const G of gates) { if (!G.ok) continue; const d = G.cap * B.busy - (G.waiting.length + G.inbound + G.toBoard) + rng(); if (d > bd) { bd = d; best = G; } }
      if (sky && skyD && rng() < 0.22 && skyD.inbound < 14 * B.busy) return skyD;
      return best;
    };
    function party(stage) {
      if (C.people.length > MAXP - 110) return 0;              // (room is kept for the people getting off aeroplanes)
      const dest = pickDest(); if (!dest || !lanes.length) return 0;
      const crew = rng() < 0.05, n = crew ? 2 : (rng() < 0.55 ? 1 : rng() < 0.6 ? 2 : rng() < 0.6 ? 3 : 4);
      let side = null;
      if (!crew && rng() < 0.62) { const open = sides.filter((s) => s.q.m.length + s.q.pend < s.q.slots - n - 1); if (open.length) { side = open[Math.floor(rng() * open.length)]; const s2 = open[Math.floor(rng() * open.length)]; if (s2.q.m.length < side.q.m.length) side = s2; } }
      if (secQ.m.length + secQ.pend > 62) return 0;
      const door = side ? side.door : depDoors[Math.floor(rng() * depDoors.length)];
      const z0 = door + (rng() - 0.5) * 36, v = 1.1 + rng() * 0.4, lane0 = 0.15 + rng() * 0.5, flBag = rng() < 0.5 ? F_ROLL : rng() < 0.55 ? F_PACK : 0;
      for (let k = 0; k < n; k++) {
        const child = !crew && n > 2 && k >= 2 || (!crew && n === 2 && k === 1 && rng() < 0.3);
        const look = rollLook(rng, crew ? 'crew' : child ? 'child' : 'adult'); look.v = crew ? 1.4 : v;
        if (!crew && !child) look.fl |= k === 0 ? flBag : (rng() < 0.4 ? F_PACK : rng() < 0.3 ? F_ROLL : 0); else if (child && rng() < 0.5) look.fl |= F_PACK;
        const off = (k - (n - 1) / 2) * 0.7;
        const st = [[GO, BX + 2.3, door + off * 0.6], [GO, BX - 1.8, door + off * 0.6]];
        if (side) st.push([CALL, tagger('checkin')], [PATH, P(BX - 1.8, door, side.q.pts[side.q.pts.length - 1][0], side.q.pts[side.q.pts.length - 1][1])], [QUEUE, side.q]);
        else st.push([CALL, tagger('security')], [PATH, P(BX - 1.8, door, secTail.x, secTail.z)]);
        st.push([QUEUE, secQ]);
        const p = C.spawn(BX + 5.2 + rng() * 1.6, Math.max(-ZL + 3, Math.min(ZL - 3, z0 + off)), look, st, 'curb'); if (!p) break;
        p.lane = Math.min(1, Math.max(0.05, lane0 + (k - (n - 1) / 2) * 0.32)); p.dest = dest; p.inb = dest; dest.inbound++;
        if (stage !== 'airside') { const q1 = side ? side.q : secQ; p.pend = q1; q1.pend++; }
        if (stage === 'airside') {                           // already past security, somewhere along the concourse
          const lane = lanes[Math.floor(rng() * lanes.length)], to = P(lane.post.x, lane.post.z, dest.anchor.x, dest.anchor.z);
          if (!to) { C.kill(p); continue; }
          const a = pathAt(to, to.len * (0.05 + 0.9 * B.warmF), p.lane, 0);
          p.x = a.x; p.z = a.z; p.grow = 1; p.tag = 'airside'; p.fl &= side ? ~F_ROLL : 255; p.steps = [[PATH, to, to.len * (0.05 + 0.9 * B.warmF)], [CALL, dest.arrive]];
        }
      }
      return n;
    }

    // ---- staff ----
    const rounds = [['cleaner', AX + 17.3, -ZL + 24, AX + 17.3, ZL - 24], ['guard', AX + 18, ZL - 30, AX + 18, -ZL + 30], ['guard', BX - 1.7, -ZL + 20, BX - 1.7, ZL - 20],
      ['cleaner', SX + 22, ZL - 16, SX + 22, -ZL + 16], ['crew', AX + 16.6, ZL - 40, AX + 16.6, -ZL + 40], ['cleaner', BX + 3, 170, BX + 3, -170]].map(([kind, ax, az, bx, bz]) => ({ kind, ax, az, bx, bz, a: undefined, b: null, p: null }));
    // put one member of staff on their round (there and back for ever); frac: how far along to start
    const startRound = (r, frac) => {
      if (r.a === undefined) { r.a = P(r.ax, r.az, r.bx, r.bz); r.b = r.a && P(r.bx, r.bz, r.ax, r.az); }      // (two long paths: found the first time, one round at a time)
      if (!r.a || !r.b) return;
      const look = rollLook(rng, r.kind), again = (p) => { p.steps[0] = [PATH, r.a]; p.si = 0; p.ss = -1; };
      const p = C.spawn(r.a.x[0], r.a.z[0], look, [[PATH, r.a, r.a.len * frac], [DWELL, 5 + rng() * 10, null], [PATH, r.b], [DWELL, 5 + rng() * 10, null], [CALL, again]], 'staff');
      if (!p) return; r.p = p; p.grow = 1; p.lane = 0.5;
      const a = pathAt(r.a, r.a.len * frac, p.lane, 0); p.x = a.x; p.z = a.z; p.free = () => { r.p = null; };
    };
    // the agents at the open check-in desks
    const setAgents = (pop) => {
      for (const s of sides) {
        const want = B.busy < 0.1 ? (s.s > 0 && (s.iz === o.islands[0] || s.iz === o.islands[2]) ? 1 : 0) : Math.min(3, 1 + Math.round(2.4 * B.busy));
        s.open = Math.max(want, 0);
        s.desks.forEach((d, k) => {
          if (k < want && !d.agent) { const look = rollLook(rng); look.c0 = s.col; look.c1 = 0x1d2738; look.sc = 0.95 + rng() * 0.1; const p = C.spawn(d.ax, d.az, look, [[HOLD]], 'staff'); if (p) { p.fixed = 1; p.yaw = p.ty = d.ayaw; p.grow = pop ? 1 : 0; d.agent = p; p.free = () => { d.agent = null; }; } }
          else if (k >= want && d.agent && !d.by) { C.kill(d.agent); }
        });
      }
    };
    // the people at the food court tables
    const diners = [];
    const setDiners = (pop) => {
      const want = Math.round(o.chairs.length * 0.7 * foodAt(hour));
      let have = 0; for (const d of diners) if (d.p) have++;
      for (let k = 0; k < o.chairs.length && have < want; k++) {
        const d = diners[k] || (diners[k] = { ch: o.chairs[(k * 7) % o.chairs.length], p: null }); if (d.p) continue;
        const look = rollLook(rng, rng() < 0.15 ? 'child' : 'adult'); if (rng() < 0.3) look.fl |= F_PACK;
        const p = C.spawn(d.ch.x, d.ch.z, look, [[HOLD]], 'food'); if (!p) break;
        p.sit = 1; p.fixed = 1; p.yaw = p.ty = d.ch.yaw; p.grow = pop ? 1 : 0; d.p = p; p.free = () => { d.p = null; }; have++;
        if (!pop) break;
      }
      if (have > want) for (let k = diners.length - 1; k >= 0; k--) if (diners[k] && diners[k].p) { C.kill(diners[k].p); break; }
    };

    B = { gates, sides, secQ, lanes, claims, rounds, busy: 0.3, warmF: 0.5, spawnT: 0, slowT: 0, warm: 0, skyT: 20, party, startRound, setAgents, setDiners, fromAirside,
      mkSky: () => { skyD = sky && free(sky.foot.x, sky.foot.z, 0.5) ? skyDest() : null; } };
    B.mkSky();
  }

  // the first sight of the building at this hour: everyone already where they would be
  function fill() {
    const rng = C.rng;
    C.clear();
    for (const s of B.sides) { s.q.pend = 0; for (const d of s.desks) { d.by = null; d.agent = null; } }
    B.secQ.pend = 0;
    for (const r of B.rounds) { r.p = null; r.seen = false; }
    B.busy = busyAt(hour);
    B.setAgents(true); B.setDiners(true);
    for (const G of B.gates) {
      G.unhold(); G.state = IDLE; G.waiting.length = 0; G.inbound = 0; G.toBoard = 0; G.t = -2; G.plane = parked[(o.gateBase || 0) + G.idx] || null; G.perm = !!G.plane && G.plane.waitT === Infinity;   // (an aeroplane already standing there starts nothing)
      const n = Math.round(G.cap * B.busy * (0.3 + 0.6 * rng()));
      for (let k = 0; k < n; k++) { const kid = rng() < 0.12, look = rollLook(rng, kid ? 'child' : 'adult'); if (rng() < 0.35) look.fl |= F_PACK; G.fill(look); }
    }
    // the queues
    const lineUp = (q, n, steps, tag) => { for (let k = 0; k < n && k < q.slots - 2; k++) { const look = rollLook(rng); look.fl |= rng() < 0.5 ? F_ROLL : rng() < 0.5 ? F_PACK : 0; const p = C.spawn(0, 0, look, steps(), tag); if (!p) return; p.grow = 1; q.seed(p); } };
    const dests = B.gates.filter((G) => G.ok);
    if (dests.length && B.lanes.length) {
      const dep = () => { const d = dests[Math.floor(rng() * dests.length)]; return d; };
      lineUp(B.secQ, Math.round(58 * Math.min(1, B.busy * 1.15) * (0.75 + 0.25 * rng())), () => [[QUEUE, B.secQ]], 'security');
      for (const p of B.secQ.m) { const d = dep(); p.dest = d; p.inb = d; d.inbound++; p.fl &= ~F_ROLL; }
      for (const s of B.sides) {
        lineUp(s.q, Math.round(15 * B.busy * (0.35 + 0.65 * rng())), () => [[QUEUE, s.q], [QUEUE, B.secQ]], 'checkin');
        for (const p of s.q.m) { const d = dep(); p.dest = d; p.inb = d; d.inbound++; }
      }
    }
    // people at the carousels
    for (const cl of B.claims) {
      const n = Math.round(22 * busyAt(hour - 0.4) * (0.3 + 0.7 * rng()));
      for (let k = 0; k < n; k++) {
        const slot = cl.slots.find((s) => s.free); if (!slot) break;
        const look = rollLook(rng, rng() < 0.1 ? 'child' : 'adult'), p = C.spawn(slot.x, slot.z, look, null, 'claim'); if (!p) break;
        slot.free = false; p.free = () => { slot.free = true; }; p.grow = 1; p.yaw = p.ty = slot.yaw;
        const leave = (q) => { slot.free = true; q.free = null; q.fl |= F_ROLL; q.tag = 'exit'; };
        const off = (p.lane - 0.5) * 2.4;
        p.steps = [[DWELL, 5 + rng() * 80, slot.yaw], [CALL, leave], [GO, slot.an.x, slot.an.z], [PATH, C.nav.path(slot.an.x, slot.an.z, BX - 1.8, cl.door)], [GO, BX + 2.2, cl.door + off], [GO, BX + 3 + rng() * 3.5, cl.door + (rng() - 0.5) * 40], [END]];
      }
    }
    B.warm = Math.round(60 * B.busy);                         // people already on their way along the concourse: put in over the next frames (each needs a path)
    B.arrWarm = Math.round(16 * busyAt(hour - 0.3));
    B.spawnT = 0; B.slowT = 0;
  }

  function update(dt, near, ctx) {
    const v = ctx && ctx.viewer;
    // near enough to see people? (to the building, not to the middle of the airfield)
    let d = 1e9;
    if (near && v) { const dx = Math.max(AX - 20 - v.x, 0, v.x - (BX + 10)), dz = Math.max(-ZL - v.z, 0, v.z - ZL); d = Math.hypot(dx, dz); }
    const was = active; active = d < (active ? 300 : 270);
    if (!active) { if (was) { C.hide(); for (const G of B.gates) G.unhold(); } return; }
    if (!C) init();
    dt = Math.min(dt, 0.25);
    hour = dbg.hour != null ? dbg.hour : ctx.clock != null ? hourOf(ctx.clock) : 12;
    let jump = Math.abs(hour - lastHour); if (jump > 12) jump = 24 - jump;
    // the aeroplanes at the gates (looked at twice a second)
    if ((scanT -= dt) <= 0 || !was) { scanT = 0.5; parkedAt(ctx.planes, ctx.hubId, parked); }
    if (!was || jump > 0.4) fill();
    lastHour = hour;
    const rng = C.rng;
    B.busy = busyAt(hour);
    runGates(C, B.gates, dt, B.busy, parked, o.gateBase || 0, (G) => { const b = busyAt(hour - 0.2); return b < 0.09 && rng() < 0.5 ? 0 : Math.max(3, Math.round((10 + rng() * 18) * b)); });
    // people arriving at the curb: more before the rush than in it (they are at the gate an hour later)
    B.spawnT -= dt;
    if (B.spawnT <= 0) {
      const rate = 0.95 * busyAt(hour + 0.35);                 // people a second
      const n = B.party('curb');
      B.spawnT = n ? n / rate * (0.6 + 0.8 * rng()) : 1.5;
    }
    if (B.warm > 0) { B.warmF = rng(); const n = B.party('airside'); B.warm -= Math.max(1, n); }
    else if (B.arrWarm > 0) {                                // and people who landed a little while ago, on their way out
      B.arrWarm--;
      const G = B.gates[Math.floor(rng() * B.gates.length)], look = rollLook(rng); if (rng() < 0.4) look.fl |= F_PACK;
      const p = C.spawn(AX + 2.3, G.dz, look, null, 'arrival');
      if (p) { const st = B.fromAirside(p, AX + 2.3, G.dz), P = st[1][1]; if (P) { const f = rng() * 0.9, a = pathAt(P, P.len * f, p.lane, 0); p.x = a.x; p.z = a.z; p.grow = 1; st[1] = [PATH, P, P.len * f]; p.steps = st.slice(1); } else C.kill(p); }
    }
    // check-in desks and security lanes take the head of their lines
    for (const s of B.sides) if (s.q.ready()) { const desk = s.desks.find((dk, k) => k < Math.max(1, s.open) && !dk.by); if (desk) deskAt(s.q.pop(), s, desk); }
    for (const l of B.lanes) { l.t -= dt; if (l.t <= 0 && B.secQ.ready()) { laneAt(B.secQ.pop(), l); l.t = 2.6 + rng() * 1.2; } }
    // Houston: people coming over from Concourse B on the Skyway
    if (sky && (B.skyT -= dt) <= 0) {
      B.skyT = 28 + rng() * 10;                               // a car every half minute
      const n = Math.round((2 + rng() * 9) * B.busy);
      for (let k = 0; k < n; k++) { const look = rollLook(rng); if (rng() < 0.4) look.fl |= F_PACK; const p = C.spawn(sky.lift.x + (rng() - 0.5) * 0.8, sky.lift.z + (rng() - 0.5) * 0.8, look, null, 'arrival'); if (p) { p.steps = B.fromAirside(p, sky.lift.x, sky.lift.z); p.steps.unshift([DWELL, k * 0.9, null]); } }
    }
    // slow things: staff at the desks, people at the tables, staff on their rounds (changed only out of sight where it would show)
    if ((B.slowT -= dt) <= 0) {
      B.slowT = 2.5;
      B.setAgents(false);
      B.setDiners(false);
      const r = B.rounds.find((r2, k) => !r2.p && k < (B.busy > 0.2 ? 6 : 4)); if (r) B.startRound(r, r.seen ? 0 : rng()), r.seen = true;
    }
    C.step(dt, v.x, v.z, ctx.draw !== false);
  }
  // (the two servers: written out here so the step lists above stay readable)
  function deskAt(p, side, desk) {
    desk.by = p; p.tag = 'checkin';
    // a traveller with a roller bag puts it on the scale beside the desk; when the agent has tagged it, it goes on the belt
    const drop = (q) => { if (q.fl & F_ROLL) { q.fl &= ~F_ROLL; q.bagDesk = desk; if (bagHook) bagHook('drop', desk, side.iz, side.s); } };
    const rng = C.rng, done = (q) => { desk.by = null; q.free = null; q.fl &= ~F_ROLL; q.tag = 'security'; if (q.bagDesk) { q.bagDesk = null; if (bagHook) bagHook('belt', desk); } };
    p.free = () => { desk.by = null; };
    p.steps.splice(p.si + 1, 0, [GO, desk.x, desk.z], [CALL, drop], [DWELL, 26 + rng() * 26, desk.yaw], [CALL, done], [PATH, C.nav.path(desk.x, desk.z, SX + 18.7, -10.8)]);
    p.si++;
  }
  function laneAt(p, lane) {
    const rng = C.rng, d = p.dest, to = d && C.nav.path(lane.post.x, lane.post.z, d.anchor.x, d.anchor.z);
    p.tag = 'security';
    const air = (q) => { q.tag = 'airside'; };
    p.steps.splice(p.si + 1, 0, [GO, SX + 9.8, lane.z], [GO, SX + 6.2 - rng() * 2, lane.z, 0.8], [DWELL, 0.7 + rng() * 1.2, -Math.PI / 2], [GO, lane.post.x + 0.6, lane.z, 0.8], [GO, lane.post.x, lane.post.z],
      [CALL, air], [PATH, to], [CALL, d ? d.arrive : C.kill]);
    p.si++;
  }

  return {
    update,
    set onBag(f) { bagHook = f; },
    // more solid things on the terminal's floor ([{ x, z, hw, hl, top, bot }]) and more floor ([x0, z0, x1, z1]); call before anyone is near
    addBlockers(list) { extra.push(...list); },
    addRoom(x0, z0, x1, z1) { rooms.push([x0, z0, x1, z1]); },
    setSkyway(s) { sky = s; if (B) B.mkSky(); },
    // for tests
    debug: {
      set hour(h) { dbg.hour = h; }, get hour() { return hour; },
      get engine() { if (!C) init(); return C; }, get built() { return B; },
      counts() { const out = { total: C ? C.people.length : 0, drawn: C ? C.W.mesh.count + C.S.mesh.count : 0, sitting: C ? C.S.mesh.count : 0 }; if (C) for (const p of C.people) out[p.tag] = (out[p.tag] || 0) + 1; return out; },
      check() { return C ? C.check() : []; },
      get active() { return active; },
    },
  };
}

// ================================================================= a satellite concourse (concourse.js)
// Gate lounges only: people come over on the Skyway (they step out of its lift), wait at their gate and board;
// people off an aeroplane walk to the Skyway and ride its escalator up.
// o: { parent, floor, seed, X0, X1, ZL, gates [{ z, wide }], blockers, avoid [[x0, x1, z0, z1]], gateBase }
export function buildConcourseCrowd(o) {
  const { X0, X1, ZL, floor: FLOOR } = o;
  const extra = [];
  let sky = null, C = null, B = null, active = false, lastHour = -99, scanT = 0, hour = 12;
  const parked = [], dbg = { hour: null };

  function init() {
    const junk = (o.avoid || []).map(([x0, x1, z0, z1]) => [x0, z0, x1, z1]);
    C = makeCrowd({ parent: o.parent, floor: FLOOR, seed: o.seed, max: 280, bounds: [X0 - 2, -ZL - 0.5, X1 + 1, ZL + 0.5], centre: { x: (X0 + X1) / 2, z: 0, r: ZL + 40 },
      inJunk: (x, z) => junk.some((r) => x > r[0] - 0.3 && x < r[2] + 0.3 && z > r[1] - 0.3 && z < r[3] + 0.3) });
    const nav = C.nav, rng = C.rng;
    nav.room(X0, -ZL, X1, ZL);
    for (const b of [...o.blockers, ...extra]) { if (b.top < FLOOR + 0.4 || (b.bot != null && b.bot > FLOOR + 1.6)) continue; C.solid(b.x - b.hw, b.z - b.hl, b.x + b.hw, b.z + b.hl); }
    for (const r of junk) C.solid(r[0], r[1], r[2], r[3]);
    nav.finish();
    const free = (x, z, thr = WALK) => nav.clear(x, z) >= thr;
    const inP = sky && free(sky.lift.x, sky.lift.z, 0.5) ? sky.lift : { x: X1 - 14, z: 4 }, outP = sky && free(sky.foot.x, sky.foot.z, 0.45) ? sky.foot : null;
    const arrivalSteps = (p, G) => {
      const x = X0 + 2.3, to = outP || inP;
      const st = [[GO, x, G.dz + (p.lane - 0.5) * 1.2], [PATH, nav.path(x, G.dz, to.x, to.z)]];
      if (outP) st.push([GO, sky.foot.x, sky.foot.z], [RAMP, sky.head.x, sky.head.z, sky.head.y]);
      st.push([END]);
      return st;
    };
    const gates = o.gates.map((g, gi) => {
      const gz = g.z, dz = gz - 8, half = g.wide ? 18 : 13, rows = [X0 + 5, X0 + 8], ez = dz + 7.9, stands = [];
      for (let z = dz + 10.6; z < gz + half; z += 1.25) stands.push({ x: X0 + 1.35, z, yaw: -Math.PI / 2, via: [[X0 + 1.6, ez]] });
      for (let z = dz + 10.6; z < gz + half; z += 1.5) stands.push({ x: X0 + 9.5, z, yaw: [-Math.PI / 2, 0, Math.PI][Math.floor(rng() * 3)] });
      return C.gate({ idx: gi, wallX: X0, doorZ: dz, anchor: { x: X0 + 10.4, z: ez }, cap: (g.wide ? 40 : 26) * (0.7 + rng() * 0.5),
        blocks: [{ rows, z0: gz - half, z1: dz - 2.6, ez: dz, via: [[X0 + 10.4, dz]] }, { rows, z0: dz + 10, z1: gz + half, ez }],
        lines: [[[X0 + 2.1, dz], [X0 + 2.3, gz - half - 1.5], [X0 + 10.8, gz - half - 1.5]], [[X0 + 1.7, dz + 0.4], [X0 + 1.5, ez], [X0 + 10, ez]]], stands }, arrivalSteps);
    });
    // someone for a gate, stepping out of the Skyway's lift (or already part of the way there)
    const depart = (frac) => {
      let best = null, bd = 1;
      for (const G of gates) { if (!G.ok) continue; const d = G.cap * B.busy - (G.waiting.length + G.inbound + G.toBoard) + rng(); if (d > bd) { bd = d; best = G; } }
      if (!best || C.people.length > 250) return 0;
      const to = nav.path(inP.x, inP.z, best.anchor.x, best.anchor.z); if (!to) return 0;
      const n = rng() < 0.6 ? 1 : rng() < 0.6 ? 2 : 3, v = 1.1 + rng() * 0.4, lane0 = 0.15 + rng() * 0.5;
      for (let k = 0; k < n; k++) {
        const look = rollLook(rng, n > 2 && k === 2 ? 'child' : 'adult'); look.v = v; if (rng() < 0.45) look.fl |= F_PACK; else if (rng() < 0.3) look.fl |= F_ROLL;
        const p = C.spawn(inP.x + (rng() - 0.5) * 0.8, inP.z + (rng() - 0.5) * 0.8, look, [[DWELL, k * 0.8, null], [PATH, to, frac * to.len], [CALL, best.arrive]], 'airside'); if (!p) break;
        p.lane = Math.min(1, Math.max(0.05, lane0 + k * 0.3)); p.inb = best; best.inbound++;
        if (frac > 0) { const a = pathAt(to, frac * to.len, p.lane, 0); p.x = a.x; p.z = a.z; p.grow = 1; p.steps.shift(); }
      }
      return n;
    };
    const rounds = [['cleaner', X1 - 6.2, -ZL + 16, X1 - 6.2, ZL - 16], ['crew', X1 - 7.4, ZL - 30, X1 - 7.4, -ZL + 30]].map(([kind, ax, az, bx, bz]) => ({ kind, ax, az, bx, bz, a: undefined, b: null, p: null }));
    const startRound = (r, frac) => {
      if (r.a === undefined) { r.a = nav.path(r.ax, r.az, r.bx, r.bz); r.b = r.a && nav.path(r.bx, r.bz, r.ax, r.az); }
      if (!r.a || !r.b) return;
      const again = (p) => { p.steps[0] = [PATH, r.a]; p.si = 0; p.ss = -1; };
      const p = C.spawn(r.a.x[0], r.a.z[0], rollLook(rng, r.kind), [[PATH, r.a, r.a.len * frac], [DWELL, 5 + rng() * 10, null], [PATH, r.b], [DWELL, 5 + rng() * 10, null], [CALL, again]], 'staff');
      if (!p) return; r.p = p; p.grow = 1; p.lane = 0.5;
      const a = pathAt(r.a, r.a.len * frac, p.lane, 0); p.x = a.x; p.z = a.z; p.free = () => { r.p = null; };
    };
    B = { gates, depart, rounds, startRound, busy: 0.3, spawnT: 0, slowT: 0, warm: 0 };
  }
  function fill() {
    const rng = C.rng;
    C.clear();
    for (const r of B.rounds) { r.p = null; r.seen = false; }
    B.busy = busyAt(hour);
    for (const G of B.gates) {
      G.unhold(); G.state = IDLE; G.waiting.length = 0; G.inbound = 0; G.toBoard = 0; G.t = -2; G.plane = parked[(o.gateBase || 0) + G.idx] || null; G.perm = !!G.plane && G.plane.waitT === Infinity;   // (an aeroplane already standing there starts nothing)
      const n = Math.round(G.cap * B.busy * (0.3 + 0.6 * rng()));
      for (let k = 0; k < n; k++) { const look = rollLook(rng, rng() < 0.12 ? 'child' : 'adult'); if (rng() < 0.35) look.fl |= F_PACK; G.fill(look); }
    }
    B.warm = Math.round(14 * B.busy); B.spawnT = 0; B.slowT = 0;
  }
  function update(dt, near, ctx) {
    const v = ctx && ctx.viewer;
    let d = 1e9;
    if (near && v) { const dx = Math.max(X0 - 20 - v.x, 0, v.x - (X1 + 10)), dz = Math.max(-ZL - v.z, 0, v.z - ZL); d = Math.hypot(dx, dz); }
    const was = active; active = d < (active ? 300 : 270);
    if (!active) { if (was) { C.hide(); for (const G of B.gates) G.unhold(); } return; }
    if (!C) init();
    dt = Math.min(dt, 0.25);
    hour = dbg.hour != null ? dbg.hour : ctx.clock != null ? hourOf(ctx.clock) : 12;
    let jump = Math.abs(hour - lastHour); if (jump > 12) jump = 24 - jump;
    if ((scanT -= dt) <= 0 || !was) { scanT = 0.5; parkedAt(ctx.planes, ctx.hubId, parked); }
    if (!was || jump > 0.4) fill();
    lastHour = hour;
    const rng = C.rng;
    B.busy = busyAt(hour);
    runGates(C, B.gates, dt, B.busy, parked, o.gateBase || 0, (G) => { const b = busyAt(hour - 0.2); return b < 0.09 && rng() < 0.5 ? 0 : Math.max(3, Math.round((10 + rng() * 18) * b * (G.spec.cap > 30 ? 1.4 : 1))); });
    if ((B.spawnT -= dt) <= 0) { const n = B.depart(0); B.spawnT = n ? n / (0.3 * busyAt(hour + 0.2)) * (0.6 + 0.8 * rng()) : 1.5; }
    if (B.warm > 0) { B.warm -= Math.max(1, B.depart(0.1 + 0.85 * rng())); }
    if ((B.slowT -= dt) <= 0) { B.slowT = 2.5; const r = B.rounds.find((r2) => !r2.p); if (r) { B.startRound(r, r.seen ? 0 : rng()); r.seen = true; } }
    C.step(dt, v.x, v.z, ctx.draw !== false);
  }
  return {
    update,
    addBlockers(list) { extra.push(...list); },
    setSkyway(s) { sky = s; },
    debug: {
      set hour(h) { dbg.hour = h; }, get hour() { return hour; }, get engine() { if (!C) init(); return C; }, get built() { return B; },
      counts() { const out = { total: C ? C.people.length : 0, drawn: C ? C.W.mesh.count + C.S.mesh.count : 0, sitting: C ? C.S.mesh.count : 0 }; if (C) for (const p of C.people) out[p.tag] = (out[p.tag] || 0) + 1; return out; },
      check() { return C ? C.check() : []; }, get active() { return active; },
    },
  };
}
