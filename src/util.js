// util.js — shared math helpers for the TCNM Railway game
import * as THREE from 'three';

// Shared geometry helper used across many files (some older code expects B in scope)
export const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
if (typeof window !== 'undefined') window.B = B;

export const UP = new THREE.Vector3(0, 1, 0);

export function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// wraps s into [0, L)
export function wrap(s, L) { return ((s % L) + L) % L; }

// standard smoothstep, edge0 < edge1
export function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// --- deterministic noise ---------------------------------------------------
function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}

// fractal noise in [0,1]
export function fbm(x, z, octaves) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * f, z * f);
    norm += amp;
    amp *= 0.5; f *= 2.07;
  }
  return sum / norm;
}

// seeded RNG for repeatable scenery placement
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- geometry merging -------------------------------------------------------
// Merge a list of colored primitive parts into one BufferGeometry with
// per-vertex colors, so a whole model is a single draw call.
// part: { geo, color, x,y,z, rx,ry,rz, sx,sy,sz }
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function mergeParts(parts) {
  const pos = [], norm = [], col = [];
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    _e.set(part.rx || 0, part.ry || 0, part.rz || 0);
    _q.setFromEuler(_e);
    _p.set(part.x || 0, part.y || 0, part.z || 0);
    _s.set(part.sx || 1, part.sy || 1, part.sz || 1);
    _m4.compose(_p, _q, _s);
    g.applyMatrix4(_m4);
    _c.set(part.color);
    const pa = g.attributes.position.array;
    const na = g.attributes.normal.array;
    for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); norm.push(na[i]); }
    const vcount = pa.length / 3;
    for (let i = 0; i < vcount; i++) col.push(_c.r, _c.g, _c.b);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// one shared flat-shaded material for all merged-color models
export const PART_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

// Stub for missing export referenced by some modules during v57 merge
export function recolorGroup(group, color) {
  // No-op stub to prevent import error; implement properly if recoloring is needed
  if (!group) return;
  group.traverse((obj) => {
    if (obj.isMesh && obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach(m => { if (m.color) m.color.set(color); });
      } else if (obj.material.color) {
        obj.material.color.set(color);
      }
    }
  });
}
