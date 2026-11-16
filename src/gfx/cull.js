// gfx/cull.js — small things a long way off are not worth drawing.
// The world holds about ten thousand separate objects, and from most places a
// third of them are in front of the camera at once — nearly all of them specks
// too far away to see (a bench a kilometre off covers less than a pixel), each
// still costing a draw call. This switches those off, and back on as you come
// near. Big things (buildings, bridges, terrain, track) are never touched.
//
// It does NOT take over the object's `visible` flag. Each managed object gets a
// second, private "too far" flag, and reads of `visible` combine the two — so
// game code that shows and hides things keeps working exactly as before.
import * as THREE from 'three';

const R_MAX = 55;          // objects bigger than this (radius, m) are left alone
const NEAR = 620;          // nothing is hidden closer than this…
const RATIO = 240;         // …or closer than this many times its own radius
const HYST = 1.12;         // comes back a little sooner than it went, so it cannot flicker

const LIST = [];
const known = new WeakSet();
const _sphere = new THREE.Sphere();
let cursor = 0, scanClock = 0;

// a second camera somewhere else (the screens in Jack's work room) draws with nothing hidden for being far from the player
let BYPASS = false;
export function setCullBypass(v) { BYPASS = !!v; }

// A render pass that saves every object's `visible`, hides some, draws, and writes the saved values
// back (the ambient-occlusion pass does) must save the game's own flag. If it saved the combined
// value it would write "hidden" back into every object that was merely too far at that moment, and
// those objects would stay hidden for good, even after you walk up to them.
let RAW = false;
export function guardVisibilityPass(pass) {
  if (!pass || typeof pass.overrideVisibility !== 'function' || pass.__cullGuarded) return;
  const save = pass.overrideVisibility;
  pass.overrideVisibility = function (...args) {
    RAW = true;
    try { return save.apply(this, args); } finally { RAW = false; }
  };
  pass.__cullGuarded = true;
}

function adopt(o) {
  o.__vis = o.visible;
  o.__far = false;
  Object.defineProperty(o, 'visible', {
    configurable: true, enumerable: true,
    get() { return this.__vis && (RAW || BYPASS || !this.__far); },
    set(v) { this.__vis = v; },
  });
}

function radiusOf(o) {
  if (o.isInstancedMesh) {
    if (!o.boundingSphere) o.computeBoundingSphere();
    return o.boundingSphere ? o.boundingSphere : null;
  }
  const g = o.geometry;
  if (!g) return null;
  if (!g.boundingSphere) g.computeBoundingSphere();
  return g.boundingSphere;
}

// find meshes not seen before (things are built, spawned and streamed in all the time)
function scan(scene) {
  scene.traverse((o) => {
    if (!o.isMesh || known.has(o)) return;
    known.add(o);
    if (!o.frustumCulled || o.userData.noCull || o.renderOrder < 0) return;
    const bs = radiusOf(o);
    if (!bs || !(bs.radius > 0)) return;
    // something built this very frame has not had its place in the world worked out
    // yet; without this it would be measured from the world's origin
    o.updateWorldMatrix(true, false);
    // judged at its size in the world (a scaled-up model counts as big)
    const r = bs.radius * o.matrixWorld.getMaxScaleOnAxis();
    if (r > R_MAX) return;
    adopt(o);
    LIST.push(o);
  });
}

// call once a frame with the camera's world position
// a whole train (or anything else) is drawn again at once: clears the "too far" flag on every mesh under it
export function showNow(root) {
  root.traverse((o) => { if (o.isMesh && o.__far) o.__far = false; });
}

export function updateCulling(scene, cam, dt) {
  scanClock -= dt;
  if (scanClock <= 0) { scanClock = 2.5; scan(scene); }
  const n = LIST.length;
  if (!n) return;
  const cx = cam.x, cy = cam.y, cz = cam.z;
  for (let k = Math.min(n, 1600); k > 0; k--) {
    cursor = cursor % n;
    const o = LIST[cursor++];
    if (!o.parent) { o.__far = false; continue; }                 // taken out of the world
    // something lifted out of the scene (a train being made up again) keeps a stale place in the world:
    // leave it drawn rather than judging it by where it used to be
    if (o.__noCull) { if (o.__far) o.__far = false; continue; }
    const bs = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere;
    if (!bs) continue;
    _sphere.copy(bs).applyMatrix4(o.matrixWorld);
    const dx = _sphere.center.x - cx, dy = _sphere.center.y - cy, dz = _sphere.center.z - cz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - _sphere.radius;
    const limit = Math.max(o.userData.cullNear || NEAR, _sphere.radius * RATIO);
    if (o.__far) { if (d < limit / HYST) o.__far = false; }
    else if (d > limit) o.__far = true;
  }
}

export function cullStats() {
  let far = 0;
  for (const o of LIST) if (o.__far) far++;
  return { managed: LIST.length, hidden: far };
}
