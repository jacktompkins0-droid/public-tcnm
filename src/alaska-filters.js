// alaska-filters.js — modular hooks so Alaska stays isolated.
// Call these from the general spawner or terrain system without rewriting main.js.

import { ALASKA_ORIGIN, ALASKA_POINTS, ALASKA_WHITTIER_POINTS } from './alaska-integration.js';
import { alaskaHeight, alaskaSnow, ALASKA_FOREST_ZONES } from './alaska.js';

// Bounding box of the Alaska region (world coords)
const AX = ALASKA_ORIGIN[0];
const AZ = ALASKA_ORIGIN[2];
export const ALASKA_BOUNDS = {
  minX: AX - 800,
  maxX: AX + 1200,
  minZ: AZ - 5000,
  maxZ: AZ + 9500,
};

export function isInAlaska(x, z) {
  return x >= ALASKA_BOUNDS.minX && x <= ALASKA_BOUNDS.maxX &&
         z >= ALASKA_BOUNDS.minZ && z <= ALASKA_BOUNDS.maxZ;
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

// Snow factor for ground cover / particles.
export function alaskaSnowFactor(x, z) {
  if (!isInAlaska(x, z)) return 0;
  return alaskaSnow(x, z);
}

// Optional: dense forest zones the tree placer can query.
export function alaskaForestDensity(x, z) {
  if (!isInAlaska(x, z)) return 0;
  for (const zone of ALASKA_FOREST_ZONES) {
    const dx = (x - AX) - zone.cx;
    const dz = (z - AZ) - zone.cz;
    if (dx * dx + dz * dz < zone.r * zone.r) return zone.density;
  }
  return 0.2; // light default cover
}
