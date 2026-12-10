// gfx/trees.js — natural-looking tree models for the instanced forests.
// The old trees were 3 stacked cones / 2 dodecahedra. These are still cheap
// (a few hundred triangles, one draw per forest chunk) but read as real trees:
//   • lumpy, noise-displaced canopies with smooth normals
//   • colour that darkens toward the inside/bottom of the crown (fake AO)
//     and lightens on the sunny top
//   • tapered trunks with a couple of visible limbs
// plus TREE_MAT: wind sway + per-tree colour variation (instance colours).
import * as THREE from 'three';
import { mergeVertices } from '../../lib/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../util.js';
import { GFX_TIME, GFX_CUT } from './settings.js';

const _c = new THREE.Color();
const _c2 = new THREE.Color();

// cheap smooth 3D value noise
function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const k = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    r += k * hash(xi + dx, yi + dy, zi + dz);
  }
  return r;
}

// colour every vertex of geo; fn(x, y, z, nx, ny, nz) → THREE.Color
function paint(geo, fn) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function blob(r, detail, seed, squash = 0.8, rough = 0.32) {
  let g = new THREE.IcosahedronGeometry(r, detail);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const n = noise3(x * 0.9 + seed, y * 0.9, z * 0.9) * 0.7 + noise3(x * 2.3, y * 2.3 + seed, z * 2.3) * 0.3;
    const k = 1 + (n - 0.5) * 2 * rough;
    p.setXYZ(i, (x / len) * r * k, (y / len) * r * k * squash, (z / len) * r * k);
  }
  g.computeVertexNormals();
  return g;
}

function trunk(h, r0, r1, seg = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg, 3);
  g.deleteAttribute('uv');
  g.translate(0, h / 2, 0);
  return g;
}

function merge(geos) {
  const pos = [], nor = [], col = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    col.push(...g.attributes.color.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const BARK = 0x4a3726;

function barkPaint(g, base = BARK) {
  return paint(g, (x, y) => _c.set(base).multiplyScalar(0.75 + 0.35 * noise3(x * 3, y * 0.6, 1.7)));
}

// leaf colour: darker underneath and inside, sun-bleached on top
function leafPainter(dark, light, cx, cy, cz, r) {
  return (x, y, z, nx, ny) => {
    const up = THREE.MathUtils.clamp((y - cy) / r * 0.5 + 0.5, 0, 1);
    const out = Math.hypot(x - cx, y - cy, z - cz) / r;
    const n = noise3(x * 1.7, y * 1.7, z * 1.7);
    const k = THREE.MathUtils.clamp(0.25 + up * 0.5 + ny * 0.15 + (out - 0.8) * 0.4 + (n - 0.5) * 0.35, 0, 1);
    return _c.set(dark).lerp(_c2.set(light), k);
  };
}

// --- conifer (ponderosa / spruce) ---------------------------------------------
export function pineGeometry(seed = 1) {
  const rng = mulberry32(seed);
  const geos = [barkPaint(trunk(3.2, 0.42, 0.22))];
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const r = THREE.MathUtils.lerp(2.9, 0.7, f) * (0.9 + rng() * 0.2);
    const h = THREE.MathUtils.lerp(2.6, 1.6, f);
    const y = 2.2 + i * 1.05;
    let g = new THREE.ConeGeometry(r, h, 11, 2, false);
    g.deleteAttribute('uv');
    g.deleteAttribute('normal');
    g = mergeVertices(g);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), yy = p.getY(k), z = p.getZ(k);
      const a = Math.atan2(z, x);
      const rr = Math.hypot(x, z);
      // ragged drooping branch tips
      const jag = 1 + (noise3(Math.cos(a) * 2 + i * 3.1, Math.sin(a) * 2, seed) - 0.5) * 0.55;
      const droop = rr > r * 0.7 ? -0.35 * (rr / r) : 0;
      p.setXYZ(k, x * jag, yy + droop, z * jag);
    }
    g.computeVertexNormals();
    g.translate(0, y, 0);
    paint(g, leafPainter(0x14281a, 0x3d6338, 0, 6, 0, 6));
    geos.push(g);
  }
  return merge(geos);
}

// --- broadleaf (live oak / cottonwood) ----------------------------------------
export function broadleafGeometry(seed = 1, { height = 3.2, spread = 3.4, dark = 0x22401c, light = 0x6a9441 } = {}) {
  const rng = mulberry32(seed);
  const geos = [barkPaint(trunk(height, 0.55, 0.32))];
  // two limbs leaning out
  for (let i = 0; i < 2; i++) {
    const limb = trunk(height * 0.8, 0.26, 0.12, 5);
    limb.rotateZ((i ? -1 : 1) * (0.55 + rng() * 0.25));
    limb.rotateY(rng() * Math.PI);
    limb.translate(0, height * 0.65, 0);
    geos.push(barkPaint(limb));
  }
  const cy = height + spread * 0.55;
  const clusters = 6 + Math.floor(rng() * 3);
  for (let i = 0; i < clusters; i++) {
    const a = (i / clusters) * Math.PI * 2 + rng() * 0.6;
    const d = i === 0 ? 0 : spread * (0.45 + rng() * 0.4);
    const r = spread * (i === 0 ? 0.85 : 0.5 + rng() * 0.25);
    const g = blob(r, i === 0 ? 2 : 1, seed * 13 + i * 7.3, 0.78, 0.3);
    const x = Math.cos(a) * d, z = Math.sin(a) * d, y = cy + (rng() - 0.3) * spread * 0.45;
    g.translate(x, y, z);
    paint(g, leafPainter(dark, light, 0, cy, 0, spread * 1.6));
    geos.push(g);
  }
  return merge(geos);
}

// --- a palm (Dec 2026, the desert neighbourhoods): a slightly curved, ringed trunk 7 to 9 m tall and a crown of
// drooping fronds, each a strip of leaflets bent down along its length. lo: the same in about a third of the triangles.
export function palmGeometry(seed = 1, { height = 8, lo = false } = {}) {
  const rng = mulberry32(seed);
  const geos = [], lean = 0.25 + rng() * 0.35, la = rng() * Math.PI * 2, N = lo ? 4 : 8;
  const at = (t) => [Math.cos(la) * lean * height * t * t * 0.35, height * t, Math.sin(la) * lean * height * t * t * 0.35];
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, a = at(t0), b = at(t1), L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new THREE.CylinderGeometry(0.2 - 0.06 * t1, 0.24 - 0.06 * t0, L * 1.02, lo ? 5 : 9, 1);
    g.deleteAttribute('uv');
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3((b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L));
    g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    geos.push(paint(g, (x, y) => _c.set(0x8a7458).multiplyScalar(0.72 + 0.3 * (0.5 + 0.5 * Math.sin(y * 9)))));   // the rings
  }
  const top = at(1), F = lo ? 7 : 11;
  { const g = new THREE.SphereGeometry(0.42, lo ? 6 : 10, lo ? 4 : 7); g.deleteAttribute('uv'); g.translate(top[0], top[1] + 0.1, top[2]); geos.push(paint(g, () => _c.set(0x6a7a3a))); }
  for (let f = 0; f < F; f++) {
    const a = (f / F) * Math.PI * 2 + rng() * 0.3, up = 0.55 - rng() * 0.5, len = 3.0 + rng() * 1.2, S = lo ? 3 : 6;
    let px = top[0], py = top[1] + 0.2, pz = top[2], pitch = up;
    for (let k = 0; k < S; k++) {
      const seg = len / S, w = (lo ? 0.9 : 1.0) * Math.sin(Math.PI * (k + 0.6) / (S + 0.4)) + 0.15;
      const g = new THREE.BoxGeometry(seg * 1.05, 0.03, w);
      g.deleteAttribute('uv');
      g.rotateZ(pitch); g.rotateY(-a);
      const dx = Math.cos(a) * Math.cos(pitch) * seg, dy = Math.sin(pitch) * seg, dz = Math.sin(a) * Math.cos(pitch) * seg;
      g.translate(px + dx / 2, py + dy / 2, pz + dz / 2);
      geos.push(paint(g, (x, y, z, nx, ny) => _c.set(k < 2 ? 0x4f7a2a : 0x5f8f32).multiplyScalar(0.8 + 0.25 * ny)));
      px += dx; py += dy; pz += dz; pitch -= 0.28 + rng() * 0.08;
    }
  }
  const g = merge(geos); g.computeBoundingSphere();
  return g;
}

// --- a stone for the ground cover (gfx/groundcover.js): half a metre across, lumpy, sunk a little ---
export function rockGeometry(seed = 5) {
  const g = blob(0.5, 1, seed, 0.62, 0.36);
  g.translate(0, 0.14, 0);
  paint(g, (x, y, z, nx, ny) => {
    const n = noise3(x * 3.1 + seed, y * 3.1, z * 3.1), m = noise3(x * 9.0, y * 9.0 + seed, z * 9.0);
    return _c.setRGB(1, 0.98, 0.95).multiplyScalar(0.62 + 0.3 * n + 0.14 * m + 0.14 * ny);
  });
  g.computeBoundingSphere();
  return g;
}

// --- shared material: wind + per-instance tint --------------------------------
export const TREE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
TREE_MAT.envMapIntensity = 0.55;
TREE_MAT.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = GFX_TIME;
  shader.uniforms.uCut = GFX_CUT;
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uCut;\nvarying vec3 vTreeBase;')
    .replace('#include <color_fragment>', '#include <color_fragment>\nif (uCut.w > 0.5 && distance(vTreeBase.xz, uCut.xz) < uCut.w) discard;');
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vTreeBase;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      {
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        vTreeBase = (modelMatrix * vec4(ip, 1.0)).xyz;
        float h = max(transformed.y - 1.8, 0.0);
        float ph = ip.x * 0.043 + ip.z * 0.061;
        float sway = sin(uTime * 1.15 + ph) * 0.6 + sin(uTime * 2.6 + ph * 1.7) * 0.25;
        float flutter = sin(uTime * 7.0 + transformed.x * 2.1 + transformed.z * 1.7 + ph) * 0.025;
        transformed.x += (sway * h * h * 0.0032) + flutter * h * 0.12;
        transformed.z += (sway * 0.55 * h * h * 0.0032) + flutter * h * 0.08;
      }
      #endif`);
};
TREE_MAT.customProgramCacheKey = () => 'tcnm-tree';

// per-tree colour variation: slightly different greens / brightness
export function tintInstances(inst, rng, hueSpread = 0.05) {
  const col = new THREE.Color();
  for (let i = 0; i < inst.count; i++) {
    const v = 0.8 + rng() * 0.38;
    col.setRGB(v * (1 + (rng() - 0.5) * hueSpread * 2), v, v * (1 + (rng() - 0.5) * hueSpread * 2));
    inst.setColorAt(i, col);
  }
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
}

// --- level of detail ---------------------------------------------------------------
// A forest drawn in full is millions of triangles, nearly all of them on trees
// too far off to tell from a green blob. So every stand of trees keeps two
// models: the full one for close by, and a few dozen triangles for the distance
// (same outline, same colours, no shadow). updateTreeLod() swaps them as the
// camera moves.
function trunkLow(h, r0, r1) {
  const g = new THREE.CylinderGeometry(r1, r0, h, 5, 1, true);
  g.deleteAttribute('uv');
  g.translate(0, h / 2, 0);
  return g;
}

export function pineGeometryLow(seed = 1) {
  const rng = mulberry32(seed);
  const geos = [barkPaint(trunkLow(3.2, 0.42, 0.22))];
  for (let i = 0; i < 3; i++) {
    const f = i / 2;
    const r = THREE.MathUtils.lerp(3.0, 1.15, f) * (0.95 + rng() * 0.1);
    const h = THREE.MathUtils.lerp(4.2, 3.0, f);
    const g = new THREE.ConeGeometry(r, h, 7, 1, true);
    g.deleteAttribute('uv');
    g.translate(0, 3.5 + i * 2.55, 0);
    paint(g, leafPainter(0x14281a, 0x3d6338, 0, 6, 0, 6));
    geos.push(g);
  }
  return merge(geos);
}

export function broadleafGeometryLow(seed = 1, { height = 3.2, spread = 3.4, dark = 0x22401c, light = 0x6a9441 } = {}) {
  const rng = mulberry32(seed);
  const geos = [barkPaint(trunkLow(height * 1.15, 0.55, 0.3))];
  const cy = height + spread * 0.55;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + rng() * 0.8;
    const d = i === 0 ? 0 : spread * 0.62;
    const r = spread * (i === 0 ? 1.0 : 0.72);
    const g = blob(r, 0, seed * 13 + i * 7.3, 0.8, 0.22);
    g.translate(Math.cos(a) * d, cy + (i === 0 ? 0.1 : -0.25) * spread, Math.sin(a) * d);
    paint(g, leafPainter(dark, light, 0, cy, 0, spread * 1.6));
    geos.push(g);
  }
  return merge(geos);
}

const FIELDS = [];
// inst: an InstancedMesh of trees placed in world space. It starts on the far
// model; the first updateTreeLod() promotes whatever is close.
export function registerTreeLod(inst, hi, lo) {
  inst.geometry = hi;
  inst.computeBoundingSphere();
  const bs = inst.boundingSphere;
  inst.geometry = lo;
  inst.castShadow = false;
  const f = { inst, hi, lo, x: bs.center.x, z: bs.center.z, r: bs.radius, near: false };
  FIELDS.push(f);
  return f;
}
export function unregisterTreeLod(inst) {
  const i = FIELDS.findIndex((f) => f.inst === inst);
  if (i >= 0) FIELDS.splice(i, 1);
}
let lodCursor = 0;
export function updateTreeLod(x, z) {
  const n = FIELDS.length;
  if (!n) return;
  const slice = Math.min(n, 260);
  for (let k = 0; k < slice; k++) {
    lodCursor = lodCursor % n;
    const f = FIELDS[lodCursor++];
    const d = Math.hypot(f.x - x, f.z - z) - f.r;
    const near = f.near ? d < 290 : d < 240;
    if (near !== f.near) {
      f.near = near;
      f.inst.geometry = near ? f.hi : f.lo;
      f.inst.castShadow = near;
    }
  }
}
export function treeLodStats() {
  let near = 0, trees = 0, nearTrees = 0;
  for (const f of FIELDS) { trees += f.inst.count; if (f.near) { near++; nearTrees += f.inst.count; } }
  return { stands: FIELDS.length, near, trees, nearTrees };
}

// A stand of trees as chunked instanced meshes with level of detail.
//   spots: [[x, y, z, scale], …] in world space
export function treeField(spots, hi, lo, { chunk = 300, rng = Math.random } = {}) {
  const root = new THREE.Group();
  const buckets = new Map();
  for (const sp of spots) {
    const key = Math.floor(sp[0] / chunk) * 100003 + Math.floor(sp[2] / chunk);
    let arr = buckets.get(key);
    if (!arr) buckets.set(key, arr = []);
    arr.push(sp);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const pv = new THREE.Vector3(), sv = new THREE.Vector3();
  for (const arr of buckets.values()) {
    const inst = new THREE.InstancedMesh(lo, TREE_MAT, arr.length);
    arr.forEach(([x, y, z, sc], i) => {
      e.set(0, rng() * 6.28, 0); q.setFromEuler(e);
      pv.set(x, y, z); sv.set(sc, sc * (0.9 + rng() * 0.25), sc);
      inst.setMatrixAt(i, m4.compose(pv, q, sv));
    });
    inst.instanceMatrix.needsUpdate = true;
    tintInstances(inst, rng);
    inst.receiveShadow = true;
    inst.matrixAutoUpdate = false;
    registerTreeLod(inst, hi, lo);
    root.add(inst);
  }
  root.matrixAutoUpdate = false;
  return root;
}
