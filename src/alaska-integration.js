// alaska-integration.js — drop-in hooks for main.js
// Import this after route.js and track.js are available.
// Call setupAlaska(scene, trains, spawn, makeARR*) once during init,
// then alaskaOps.tick(dt) inside the frame loop.

import { ALASKA_POINTS, ALASKA_WHITTIER_POINTS } from './route.js';
import { TrackTable } from './track.js';
import { createAlaskaOps } from './alaskaops.js';
import { makeARRLoco, makeARRPassenger, makeARRFreight } from './alaska-stock.js';

export function setupAlaska(scene, trains, hostSpawn) {
  const MAIN_RADIUS = 100;
  const tableAlaska = new TrackTable(ALASKA_POINTS, 8192, { minRadius: MAIN_RADIUS });
  const tableWhittier = new TrackTable(ALASKA_WHITTIER_POINTS, 4096, { minRadius: MAIN_RADIUS });

  // Simple siding proxies (full yards later)
  const sewardPort = tableAlaska;      // placeholder: use main near Seward
  const sewardSiding = tableAlaska;
  const anchorageMain = tableAlaska;
  const whittierSiding = tableWhittier;

  const rail = {
    anchorageMain,
    sewardPort,
    sewardSiding,
    whittierSiding,
    talkeetna: tableAlaska,   // s-values filled by closestS later
    denali: tableAlaska,
    fairbanks: tableAlaska,
  };

  const ops = createAlaskaOps({
    rail,
    spawn: hostSpawn,
    makeARRLoco,
    makeARRPassenger,
    makeARRFreight,
    random: Math.random,
    onRadio: (line) => {
      // Optional: mirror D&S radio UI later
      console.log('[ARR]', line.who, line.text);
    },
  });

  // Build track meshes (re-use existing helper if desired)
  // buildTrackMeshes(scene, [tableAlaska, tableWhittier], ...);

  return { ops, tableAlaska, tableWhittier, rail };
}

// Example ship spawn (call periodically or from a timer)
export function spawnRandomShip(ops) {
  const ports = ['seward', 'whittier'];
  const port = ports[Math.floor(Math.random() * ports.length)];
  const types = Math.random() < 0.6 ? ['well', 'well', 'box'] : ['hopper', 'box'];
  ops.receiveCarsFromShip(port, types);
}
