// util.js — shared math helpers for the TCNM Railway game
import * as THREE from 'three';

// Shared geometry helper (some code expects B in scope)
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
  // (typed arrays filled in place: the old way pushed every number onto a plain array first, which for a terminal
  //  is hundreds of megabytes of short-lived garbage while the game loads)
  let n = 0;
  for (const part of parts) n += part.geo.index ? part.geo.index.count : part.geo.attributes.position.count;
  const pos = new Float32Array(n * 3), norm = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const part of parts) {
    const g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    _e.set(part.rx || 0, part.ry || 0, part.rz || 0);
    _q.setFromEuler(_e);
    _p.set(part.x || 0, part.y || 0, part.z || 0);
    _s.set(part.sx || 1, part.sy || 1, part.sz || 1);
    _m4.compose(_p, _q, _s);
    g.applyMatrix4(_m4);
    _c.set(part.color);
    const pa = g.attributes.position.array, na = g.attributes.normal.array, len = pa.length;
    pos.set(pa, o); norm.set(na, o);
    const r = _c.r, gr = _c.g, bl = _c.b;
    for (let i = o, e = o + len; i < e; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = bl; }
    o += len;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  // dev only (window.__tcnmTrace): remember the parts and who merged them, so dev/overlap-check.mjs can say what is where
  if (globalThis.__tcnmTrace) geo.userData.parts = { by: (new Error().stack || '').split('\n').slice(2, 4).map((l) => l.replace(/^.*\/src\//, '').replace(/:\d+\)?\s*$/, '')).join(' < '), list: parts.map((q) => ({ t: q.geo.type, prm: q.geo.parameters, color: q.color, x: q.x || 0, y: q.y || 0, z: q.z || 0, ry: q.ry || 0, src: q.src })) };
  return geo;
}

// one shared flat-shaded material for all merged-color models
export const PART_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/**
 * Recolor a stock car/loco group by rewriting per-vertex colors.
 * Used by "Build Your Train". Keeps only wheels / deep black frames / glass /
 * pure headlights; paints almost everything else with body (and warm panels
 * with accent) so silver, blue, dark green, etc. all change reliably.
 * @param {THREE.Object3D} root
 * @param {number} bodyHex  0xRRGGBB body paint
 * @param {number} [accentHex] optional stripe / nose paint
 */
export function recolorGroup(root, bodyHex, accentHex = null) {
  if (!root || bodyHex == null) return;
  if (root.userData && root.userData.noRecolor) return;
  const body = new THREE.Color().setHex((bodyHex >>> 0) & 0xffffff);
  const accent = accentHex != null
    ? new THREE.Color().setHex((accentHex >>> 0) & 0xffffff)
    : null;
  const bodyLum = Math.max(0.12, 0.299 * body.r + 0.587 * body.g + 0.114 * body.b);
  const accLum = accent
    ? Math.max(0.12, 0.299 * accent.r + 0.587 * accent.g + 0.114 * accent.b)
    : 1;

  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes) return;
    if (!o.geometry.attributes.color) return;
    if (!o.geometry.userData._paintClone) {
      o.geometry = o.geometry.clone();
      o.geometry.userData._paintClone = true;
    }
    const attr = o.geometry.attributes.color;
    const a = attr.array;
    let changed = false;
    for (let i = 0; i < a.length; i += 3) {
      const r = a[i], g = a[i + 1], b = a[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const sat = max < 1e-5 ? 0 : (max - min) / max;

      if (lum < 0.14) continue;
      if (lum > 0.92 && sat < 0.2) continue;
      if (sat < 0.1 && lum < 0.38) continue;
      if (sat < 0.28 && b >= g && g >= r * 0.9 && lum > 0.35 && lum < 0.78) continue;

      if (accent && sat > 0.2 && r > 0.35 && g > 0.2 && b < 0.45 && r >= g * 0.8) {
        const sc = clamp(lum / accLum, 0.5, 1.35);
        a[i] = clamp(accent.r * sc, 0, 1);
        a[i + 1] = clamp(accent.g * sc, 0, 1);
        a[i + 2] = clamp(accent.b * sc, 0, 1);
        changed = true;
        continue;
      }

      if (lum >= 0.14 && lum <= 0.92) {
        const sc = clamp(lum / bodyLum, 0.4, 1.45);
        a[i] = clamp(body.r * sc, 0, 1);
        a[i + 1] = clamp(body.g * sc, 0, 1);
        a[i + 2] = clamp(body.b * sc, 0, 1);
        changed = true;
      }
    }
    if (changed) attr.needsUpdate = true;
  });
}
