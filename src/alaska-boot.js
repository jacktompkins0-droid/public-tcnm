// alaska-boot.js — single entry point for the Alaska region.
// Import and call startAlaskaRegion(scene, trains, spawnFn) once during init.
// Call alaskaRegion.tick(dt) from the frame loop.
// This keeps main.js changes to two lines.

import { setupAlaska, spawnRandomShip } from './alaska-integration.js';
import { buildAlaskaPorts } from './alaska-ports.js';
import { buildAlaskaScenery } from './alaska.js';
import { shouldBlockNonARR, isInAlaska, alaskaTerrainHeight, alaskaSnowFactor } from './alaska-filters.js';

let alaskaFx = null;
let shipTimer = 0;

export function startAlaskaRegion(scene, trains, spawnFn) {
  if (alaskaFx) return alaskaFx;
  alaskaFx = setupAlaska(scene, trains, spawnFn);
  buildAlaskaPorts(scene, alaskaFx.rail);
  buildAlaskaScenery(scene);
  console.log('[Alaska] Region started: TrackTables, ops, ports, and scenery ready.');
  return alaskaFx;
}

export function tickAlaskaRegion(dt) {
  if (!alaskaFx) return;
  alaskaFx.ops.tick(dt);
  shipTimer += dt;
  if (shipTimer > 45) {
    spawnRandomShip(alaskaFx.ops);
    shipTimer = 0;
  }
}

export function getAlaskaOps() {
  return alaskaFx ? alaskaFx.ops : null;
}

// Re-exports for low-conflict wiring
export { shouldBlockNonARR, isInAlaska, alaskaTerrainHeight, alaskaSnowFactor };
