// gfx/rebody.js — put an old box-built car's load or decorations onto one of the real car bodies.
//   onRealFlat(old)       the old car's load (everything above its deck) on a real flat car of the same length
//   adopt(old, neu)       the new body, keeping the old car's decorations (flags, balloons, signs) and its seat etc.
import * as THREE from 'three';
import { PART_MAT } from '../util.js';
import { buildFlatCar } from '../freightcars.js';

function above(geo, cut) {                     // the triangles of a merged mesh that reach above `cut`
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, keep = [];
  for (let t = 0; t < P.length; t += 9) if (Math.max(P[t + 1], P[t + 4], P[t + 7]) > cut) keep.push(t / 3);
  if (!keep.length) return null;
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name], n = a.itemSize, src = a.array, dst = new src.constructor(keep.length * 3 * n);
    keep.forEach((v, i) => { for (let k = 0; k < 3 * n; k++) dst[i * 3 * n + k] = src[v * n + k]; });
    out.setAttribute(name, new THREE.BufferAttribute(dst, n, a.normalized));
  }
  out.computeBoundingSphere(); out.computeBoundingBox();
  return out;
}
const _box = new THREE.Box3();
function moveExtras(old, neu, cut, lift, keepLoad) {
  const wheels = new Set((old.wheels || []).map((w) => w.mesh));
  old.group.updateMatrixWorld(true);
  for (const ch of [...old.group.children]) {
    if (wheels.has(ch)) continue;
    _box.setFromObject(ch);
    if (!_box.isEmpty()) {
      if (ch.isMesh && ch.material === PART_MAT && _box.min.y < cut) {
        if (!keepLoad) continue;                                   // the old box body: left behind
        const g = above(ch.geometry, cut - ch.position.y);
        if (!g) continue;
        ch.geometry = g;
      } else if (_box.max.y < cut + 0.1) continue;                 // truck frames and other low gear
    }
    ch.position.y += lift;
    neu.group.add(ch);
  }
  Object.assign(neu.group.userData, old.group.userData);
}
function merge(old, neu, topY) {
  const out = { ...old, ...neu, topY };
  if (old.interior && !neu.interior) out.interior = old.interior;
  if (old.seat && !neu.seat) out.seat = old.seat;
  return out;
}
export function onRealFlat(old, { deck = 0x6b4f2e, cut = 1.2 } = {}) {
  const base = buildFlatCar({ deck, length: old.length, bogieSpacing: old.bogieSpacing });
  moveExtras(old, base, cut, 0.15, true);
  return merge(old, base, Math.max(base.topY, (old.topY || 0) + 0.15));
}
export function adopt(old, neu, { extras = true, cut = 1.3 } = {}) {
  if (extras) moveExtras(old, neu, cut, 0, false);
  return merge(old, neu, extras ? Math.max(neu.topY, old.topY || 0) : neu.topY);
}
