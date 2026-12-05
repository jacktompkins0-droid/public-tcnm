// alaska-terrain.js — the ground you see in Alaska: terrain tiles, the spruce forest and the sea.
//
// The main map's terrain tiles (world.js) only cover the main map. The Alaska pocket lies 2 km east of it, so
// it draws its own: 400 m tiles on a 10 m grid, built a few milliseconds a frame round the camera and dropped
// again when it moves away. The HEIGHT of every point is the world's own heightAt() (world.js asks alaska.js
// for the shape of the land and then carves the track shelves), so what is drawn is exactly what the player
// and the trains stand on. Colour comes from alaskaGroundColor(); trees from alaskaForest().
// The tiles use the game's one terrain material and are put in the world's own terrain group, so the ground
// maps (shore foam on the water, ground cover) see the Alaska ground like any other.
//
// Fetched lazily by alaska-boot.js: nothing here is loaded or built until the player goes to Alaska.

import * as THREE from 'three';
import { ALASKA_BOUNDS, ALASKA_SEA_Y, alaskaGroundColor, alaskaForest } from './alaska.js';
import { heightAt, nearestTrackAt, terrainGroup } from './world.js';
import { terrainMaterial } from './gfx/terrain.js';
import { pineGeometry, pineGeometryLow, TREE_MAT, tintInstances, registerTreeLod, unregisterTreeLod } from './gfx/trees.js';
import { makeWaterMaterial } from './gfx/water.js';
import { mulberry32, smoothstep, fbm } from './util.js';

export const AK_TILE = 400;
const SEG = 40, STEP = AK_TILE / SEG;      // a 10 m grid (the main map's is 9.13 m)
const LOAD_R = 2800, DROP_R = 3400;        // the same reach as the main map's tiles
const TREES_PER_TILE = 380;                // candidate spots; alaskaForest() thins them

const B = ALASKA_BOUNDS;
const NX = Math.round((B.maxX - B.minX) / AK_TILE), NZ = Math.round((B.maxZ - B.minZ) / AK_TILE);

// The height of the DRAWN ground at a spot (the grid's flat triangles, not the smooth land): stand a model on
// this and it neither floats nor sinks. Outside the pocket: the plain height.
export function alaskaMeshHeightAt(x, z) {
  if (x <= B.minX || x >= B.maxX || z <= B.minZ || z >= B.maxZ) return heightAt(x, z);
  const i = Math.min(NX * SEG - 1, Math.floor((x - B.minX) / STEP)), j = Math.min(NZ * SEG - 1, Math.floor((z - B.minZ) / STEP));
  const x0 = B.minX + i * STEP, z0 = B.minZ + j * STEP, u = (x - x0) / STEP, v = (z - z0) / STEP;
  // each square is two triangles, split from its (x0, z1) corner to its (x1, z0) corner (as on the main map)
  if (u + v <= 1) { const a = heightAt(x0, z0); return a + u * (heightAt(x0 + STEP, z0) - a) + v * (heightAt(x0, z0 + STEP) - a); }
  const c = heightAt(x0 + STEP, z0 + STEP);
  return c + (1 - u) * (heightAt(x0, z0 + STEP) - c) + (1 - v) * (heightAt(x0 + STEP, z0) - c);
}
// the highest the drawn ground gets under a rectangle (centre, yaw, half sizes): where to put a floor so no
// ground shows through it
export function alaskaGroundTop(cx, cz, yaw, hw, hl) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let top = -Infinity;
  const nu = Math.max(1, Math.ceil(hw / 4)), nv = Math.max(1, Math.ceil(hl / 4));
  for (let a = -nu; a <= nu; a++) for (let b = -nv; b <= nv; b++) {
    const lx = hw * a / nu, lz = hl * b / nv;
    top = Math.max(top, alaskaMeshHeightAt(cx + lx * c + lz * s, cz - lx * s + lz * c));
  }
  return top;
}

// clear: [{ x, z, r }] — circles where no tree may stand (stations, ports, cabins)
export function createAlaskaTerrain({ clear = [] } = {}) {
  const ground = terrainGroup();            // the world's own terrain group (see the top of this file)
  const mat = terrainMaterial();
  const extras = new THREE.Group();         // trees and the sea
  extras.name = 'alaska-land';
  extras.matrixAutoUpdate = false;
  const tiles = new Map();                  // key -> { mesh, trees, cx, cz }
  let queue = [], job = null, fx = NaN, fz = NaN, shown = true;
  const pineHi = pineGeometry(57), pineLo = pineGeometryLow(57);
  const key = (ix, iz) => iz * 64 + ix;
  const _col = [0, 0, 0];
  // alaska.js gives colours as they should LOOK (sRGB, like a hex colour); vertex colours are linear light,
  // as THREE.Color makes them on the main map. Written raw they came out pale and washed.
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const BED = [0x8a / 255, 0x6f / 255, 0x52 / 255];           // the ballast colour the terrain material looks for (0x8a6f52)

  // ---- the sea: one sheet at sea level under Resurrection Bay and Passage Canal, running out past the
  //      edge of the pocket to the horizon. Land hides it everywhere else (dry land is never below 0.7 m). ----
  {
    const x0 = B.minX - 3000, x1 = B.maxX + 4000, z0 = B.minZ - 4000, z1 = B.minZ + 2620;
    const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const seaMat = makeWaterMaterial({ color: 0x1b4a5e, opacity: 0.93, scale: 1.4, strength: 0.6 });
    // the beach meets the sea at a very low angle, and far off the two were close enough in the depth buffer to
    // flicker in and out along the whole shore: the sea is drawn a little "behind" itself so the land always wins there
    seaMat.polygonOffset = true; seaMat.polygonOffsetFactor = 2; seaMat.polygonOffsetUnits = 4;
    const sea = new THREE.Mesh(geo, seaMat);
    sea.position.set((x0 + x1) / 2, ALASKA_SEA_Y, (z0 + z1) / 2);
    sea.matrixAutoUpdate = false; sea.updateMatrix();
    sea.receiveShadow = true;
    sea.name = 'alaska-sea';
    extras.add(sea);
  }

  function begin(ix, iz) {
    const n = SEG + 1;
    return { ix, iz, x0: B.minX + ix * AK_TILE, z0: B.minZ + iz * AK_TILE, pos: new Float32Array(n * n * 3), col: new Float32Array(n * n * 3), i: 0 };
  }
  // work out points until they are all done (true) or `budget` ms have gone (false)
  function step(j, budget) {
    const n = SEG + 1, cnt = n * n, t0 = budget === Infinity ? 0 : performance.now();
    const half = AK_TILE / 2;
    for (let i = j.i; i < cnt; i++) {
      const a = i % n, b = (i - a) / n;
      const x = j.x0 + a * STEP, z = j.z0 + b * STEP, h = heightAt(x, z);
      j.pos[i * 3] = a * STEP - half; j.pos[i * 3 + 1] = h; j.pos[i * 3 + 2] = b * STEP - half;
      // how steep it is here, from the points already worked out (the one to the west and the one to the south;
      // on the tile's first row and column, from the land function itself)
      const hw = a > 0 ? j.pos[(i - 1) * 3 + 1] : heightAt(x - STEP, z), hs = b > 0 ? j.pos[(i - n) * 3 + 1] : heightAt(x, z - STEP);
      alaskaGroundColor(x, z, h, _col, Math.hypot(h - hw, h - hs) / STEP);
      const nt = nearestTrackAt(x, z, 40);
      if (nt && nt.d < 14) { const w = (1 - smoothstep(5, 14, nt.d)) * 0.85; _col[0] += (BED[0] - _col[0]) * w; _col[1] += (BED[1] - _col[1]) * w; _col[2] += (BED[2] - _col[2]) * w; }
      const v = 0.93 + 0.14 * fbm(x * 0.11 + 31, z * 0.11, 1);
      j.col[i * 3] = lin(_col[0]) * v; j.col[i * 3 + 1] = lin(_col[1]) * v; j.col[i * 3 + 2] = lin(_col[2]) * v;
      if (budget !== Infinity && (i & 31) === 31 && performance.now() - t0 > budget) { j.i = i + 1; return false; }
    }
    j.i = cnt;
    return true;
  }
  function finish(j) {
    const n = SEG + 1, idx = new Uint16Array(SEG * SEG * 6);
    let k = 0;
    for (let b = 0; b < SEG; b++) for (let a = 0; a < SEG; a++) {
      const p = b * n + a;                   // (x0, z0); p + 1 = (x1, z0); p + n = (x0, z1)
      idx[k++] = p; idx[k++] = p + n; idx[k++] = p + 1;
      idx[k++] = p + 1; idx[k++] = p + n; idx[k++] = p + n + 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(j.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(j.col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const cx = j.x0 + AK_TILE / 2, cz = j.z0 + AK_TILE / 2;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.visible = shown;
    mesh.name = 'alaska-ground';
    ground.add(mesh);
    tiles.set(key(j.ix, j.iz), { mesh, trees: forest(j), cx, cz });
  }
  function make(ix, iz) { const j = begin(ix, iz); step(j, Infinity); finish(j); }

  // the spruce on one tile: the same every time (seeded by the tile), none on the rails or in a station
  function forest(j) {
    const rng = mulberry32(7919 + j.ix * 131 + j.iz * 7);
    const spots = [];
    // one tree, if the spot is fit for it: not in a station or port, not near the rails, not in the sea
    const plant = (x, z, sc, yaw) => {
      for (const c of clear) if ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z) < c.r * c.r) return;
      const nt = nearestTrackAt(x, z, 30);
      if (nt && nt.d < 17) return;
      const h = alaskaMeshHeightAt(x, z);
      if (h < ALASKA_SEA_Y + 1.3) return;
      spots.push(x, h, z, sc, yaw);
    };
    for (let t = 0; t < TREES_PER_TILE; t++) {
      const x = j.x0 + rng() * AK_TILE, z = j.z0 + rng() * AK_TILE, roll = rng(), sc = 0.75 + rng() * 0.75, yaw = rng() * 6.283;
      // (always the same number of draws per candidate, so one tree more or less does not reshuffle the tile)
      const a1 = rng() * 6.283, r1 = 4 + rng() * 5, s1 = 0.5 + rng() * 0.4, a2 = rng() * 6.283, r2 = 5 + rng() * 6, s2 = 0.45 + rng() * 0.5, more = rng();
      const f = alaskaForest(x, z);
      if (roll > f) continue;
      plant(x, z, sc, yaw);
      // spruce grow in clumps: one or two smaller ones beside it where the stand is thick
      if (f > 0.5) plant(x + Math.cos(a1) * r1, z + Math.sin(a1) * r1, sc * s1, yaw + 2);
      if (f > 0.8 && more < 0.6) plant(x + Math.cos(a2) * r2, z + Math.sin(a2) * r2, sc * s2, yaw + 4);
    }
    if (!spots.length) return null;
    const cnt = spots.length / 5;
    const inst = new THREE.InstancedMesh(pineLo, TREE_MAT, cnt);
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler();
    for (let i = 0; i < cnt; i++) {
      e.set(0, spots[i * 5 + 4], 0); q.setFromEuler(e);
      p.set(spots[i * 5], spots[i * 5 + 1] - 0.2, spots[i * 5 + 2]);
      const sc = spots[i * 5 + 3];
      s.set(sc * 0.72, sc * 1.18, sc * 0.72);                 // spruce: taller and narrower than the main map's pines
      inst.setMatrixAt(i, m.compose(p, q, s));
    }
    inst.instanceMatrix.needsUpdate = true;
    tintInstances(inst, rng, 0.03);
    inst.receiveShadow = true;
    inst.matrixAutoUpdate = false;
    inst.name = 'alaska-spruce';
    registerTreeLod(inst, pineHi, pineLo);                   // (works out the bounding sphere; full model only close by)
    extras.add(inst);
    return inst;
  }

  function drop(k, t) {
    ground.remove(t.mesh);
    t.mesh.geometry.dispose();
    if (t.trees) { unregisterTreeLod(t.trees); extras.remove(t.trees); t.trees.dispose(); }
    tiles.delete(k);
  }

  function fill(x, z) {
    queue = [];
    const ix0 = Math.max(0, Math.floor((x - LOAD_R - B.minX) / AK_TILE)), ix1 = Math.min(NX - 1, Math.floor((x + LOAD_R - B.minX) / AK_TILE));
    const iz0 = Math.max(0, Math.floor((z - LOAD_R - B.minZ) / AK_TILE)), iz1 = Math.min(NZ - 1, Math.floor((z + LOAD_R - B.minZ) / AK_TILE));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      if (tiles.has(key(ix, iz))) continue;
      const dx = B.minX + (ix + 0.5) * AK_TILE - x, dz = B.minZ + (iz + 0.5) * AK_TILE - z, d2 = dx * dx + dz * dz;
      if (d2 <= LOAD_R * LOAD_R) queue.push([ix, iz, d2]);
    }
    queue.sort((a, b) => a[2] - b[2]);
    fx = x; fz = z;
  }

  return {
    extras, tiles,
    // build the ground under and round a spot at once (a teleport), so nobody falls through a hole
    warm(x, z, rad = 1) {
      const cx = Math.floor((x - B.minX) / AK_TILE), cz = Math.floor((z - B.minZ) / AK_TILE);
      for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        const ix = cx + dx, iz = cz + dz;
        if (ix < 0 || iz < 0 || ix >= NX || iz >= NZ || tiles.has(key(ix, iz))) continue;
        if (job && job.ix === ix && job.iz === iz) job = null;
        make(ix, iz);
      }
      fill(x, z);
    },
    // every frame, with the camera: a few milliseconds of the next tile, and far ones dropped
    update(x, z, budget = 4) {
      if (!(Math.abs(x - fx) < 200 && Math.abs(z - fz) < 200) || (!queue.length && !job && Number.isNaN(fx))) fill(x, z);
      while (!job && queue.length) { const q = queue.shift(); if (!tiles.has(key(q[0], q[1]))) job = begin(q[0], q[1]); }
      if (job && step(job, queue.length > 10 ? budget * 2 : budget)) { finish(job); job = null; }
      let dropped = 0;
      for (const [k, t] of tiles) {
        const dx = t.cx - x, dz = t.cz - z;
        if (dx * dx + dz * dz > DROP_R * DROP_R) { drop(k, t); if (++dropped >= 2) break; }
      }
      return queue.length + (job ? 1 : 0);
    },
    // the player has left Alaska: free every tile (they are built again on the way back)
    clear() {
      for (const [k, t] of [...tiles]) drop(k, t);
      queue = []; job = null; fx = fz = NaN;
    },
    setVisible(v) { shown = v; extras.visible = v; for (const t of tiles.values()) t.mesh.visible = v; },
    stats() { let trees = 0; for (const t of tiles.values()) if (t.trees) trees += t.trees.count; return { tiles: tiles.size, waiting: queue.length + (job ? 1 : 0), trees }; },
  };
}
