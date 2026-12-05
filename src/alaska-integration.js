// alaska-integration.js — drop-in hooks for main.js
// Builds TrackTables from alaska.js points (offset applied here so route.js stays unchanged for now).

import { ALASKA_ORIGIN, ALASKA_MAIN_POINTS, WHITTIER_POINTS } from './alaska.js';
import { TrackTable } from './track.js';
import { createAlaskaOps } from './alaskaops.js';
import { makeARRLoco, makeARRPassenger, makeARRFreight } from './alaska-stock.js';

const offset = ([x, y, z]) => [ALASKA_ORIGIN[0] + x, y, ALASKA_ORIGIN[2] + z];

export const ALASKA_POINTS = ALASKA_MAIN_POINTS.map(offset);
export const ALASKA_WHITTIER_POINTS = WHITTIER_POINTS.map(offset);

export function setupAlaska(scene, trains, hostSpawn) {
  const MAIN_RADIUS = 100;
  const tableAlaska = new TrackTable(ALASKA_POINTS, 8192, { minRadius: MAIN_RADIUS });
  const tableWhittier = new TrackTable(ALASKA_WHITTIER_POINTS, 4096, { minRadius: MAIN_RADIUS });

  // Simple siding proxies (full yards later)
  const sewardPort = tableAlaska;
  const sewardSiding = tableAlaska;
  const anchorageMain = tableAlaska;
  const whittierSiding = tableWhittier;

  const rail = {
    anchorageMain,
    sewardPort,
    sewardSiding,
    whittierSiding,
    talkeetna: tableAlaska,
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
      console.log('[ARR]', line.who, line.text);
    },
  });

  return { ops, tableAlaska, tableWhittier, rail };
}

export function spawnRandomShip(ops) {
  const ports = ['seward', 'whittier'];
  const port = ports[Math.floor(Math.random() * ports.length)];
  const types = Math.random() < 0.6 ? ['well', 'well', 'box'] : ['hopper', 'box'];
  ops.receiveCarsFromShip(port, types);
}
