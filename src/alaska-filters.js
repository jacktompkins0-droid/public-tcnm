// alaska-filters.js — modular hooks so Alaska stays isolated.
// Call these from the general spawner, the world height function and the playable-area clamp with one line each.
// PURE: imports only alaska.js (plain numbers and maths), so world.js / route.js can import this at start-up
// without pulling in any of the Alaska builders (those are fetched lazily, see alaska-boot.js).

import { ALASKA_ORIGIN, ALASKA_BOUNDS, alaskaHeight, alaskaSnow, alaskaForest } from './alaska.js';

export { ALASKA_ORIGIN, ALASKA_BOUNDS };

export function isInAlaska(x, z) {
  return x >= ALASKA_BOUNDS.minX && x <= ALASKA_BOUNDS.maxX &&
         z >= ALASKA_BOUNDS.minZ && z <= ALASKA_BOUNDS.maxZ;
}

// How far outside the pocket a spot is, in metres (0 inside). alaska-boot.js uses it to decide when to build,
// show and hide the region.
export function alaskaDistance(x, z) {
  const dx = Math.max(ALASKA_BOUNDS.minX - x, 0, x - ALASKA_BOUNDS.maxX);
  const dz = Math.max(ALASKA_BOUNDS.minZ - z, 0, z - ALASKA_BOUNDS.maxZ);
  return Math.hypot(dx, dz);
}

// Filter for the general train spawner.
// Return true if a non-ARR train should be blocked from this location.
export function shouldBlockNonARR(x, z, trainName) {
  if (!isInAlaska(x, z)) return false;
  // Only allow trains whose name starts with ARR or is explicitly Alaska
  const n = (trainName || '').toUpperCase();
  if (n.startsWith('ARR') || n.includes('ALASKA') || n.includes('DENALI')) return false;
  return true; // block everything else
}

// Terrain height override. Call from the world height function when in the pocket.
export function alaskaTerrainHeight(x, z, baseHeight) {
  if (!isInAlaska(x, z)) return baseHeight;
  return alaskaHeight(x, z, baseHeight);
}

// The playable-area clamp for route.js: inside (or heading into) the pocket, hold the player in it and
// return the clamped spot; anywhere else return null so the caller carries on with its own rules.
// The pocket is 2,800 m east of the main map's edge, so nothing on the main map is ever caught by this.
export function clampAlaskaXZ(x, z, margin = 10) {
  if (x < ALASKA_BOUNDS.minX - 400) return null;
  const cl = (v, a, b) => (v < a ? a : (v > b ? b : v));
  return {
    x: cl(x, ALASKA_BOUNDS.minX + margin, ALASKA_BOUNDS.maxX - margin),
    z: cl(z, ALASKA_BOUNDS.minZ + margin, ALASKA_BOUNDS.maxZ - margin),
  };
}

// Snow factor for ground cover / particles.
export function alaskaSnowFactor(x, z) {
  if (!isInAlaska(x, z)) return 0;
  return alaskaSnow(x, z);
}

// Dense forest zones the tree placer can query (0..1).
export function alaskaForestDensity(x, z) {
  if (!isInAlaska(x, z)) return 0;
  return alaskaForest(x, z);
}
