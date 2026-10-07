// arkansas.js — Ozark hills on the new northeast land, and the Crystal Mine.
// A timber headframe sits on a yard. Walk south into the tunnel. The mine
// train loops underground and stops at two caverns.
import * as THREE from 'three';
import { mergeParts } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior } from './world.js';

const YARD_X = 6400, YARD_Z = -1280, YARD_Y = 24;
const RAIL_Y = 10;

const MINE_POINTS = [
  [6180, RAIL_Y, -1560],
  [6280, RAIL_Y, -1500],
  [6400, RAIL_Y, -1488],
  [6520, RAIL_Y, -1500],
  [6620, RAIL_Y, -1560],
  [6680, RAIL_Y, -1680],
  [6620, RAIL_Y, -1800],
  [6520, RAIL_Y, -1860],
  [6400, RAIL_Y, -1872],
  [6280, RAIL_Y, -1860],
  [6180, RAIL_Y, -1800],
  [6120, RAIL_Y, -1680],
];

const ROCK = 0x6a6258;
const TIMBER = 0x6b4428;
const DIRT = 0x5c4636;
const LAMP = 0xffe08a;
const CRYSTAL = 0x3de0ff;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function box(parts, w, h, d, x, y, z, color, ry) {
  parts.push({ geo: B(w, h, d), color, x, y, z, ry: ry || 0 });
}

export function buildArkansas(scene) {
  const parts = [];
  // headframe and hoist house on the yard
  box(parts, 8, 6, 7, YARD_X - 28, YARD_Y + 3, YARD_Z + 10, 0x4a4038);
  box(parts, 9, 0.5, 8, YARD_X - 28, YARD_Y + 6.2, YARD_Z + 10, 0x3a342e);
  box(parts, 1.1, 16, 1.1, YARD_X - 18, YARD_Y + 8, YARD_Z - 6, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 8, YARD_Y + 8, YARD_Z - 6, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 18, YARD_Y + 8, YARD_Z + 4, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 8, YARD_Y + 8, YARD_Z + 4, TIMBER);
  box(parts, 14, 1.2, 14, YARD_X - 13, YARD_Y + 16.4, YARD_Z - 1, 0x2a2622);
  box(parts, 3, 2.2, 3, YARD_X - 13, YARD_Y + 18, YARD_Z - 1, 0xc0392b);
  // portal shed at the south edge of the yard
  box(parts, 8, 5, 1.2, YARD_X, YARD_Y + 2.6, -1352, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X - 3.4, YARD_Y + 2.6, -1358, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X + 3.4, YARD_Y + 2.6, -1358, TIMBER);
  box(parts, 8, 0.8, 7, YARD_X, YARD_Y + 5.2, -1358, 0x3a342e);
  box(parts, 3.2, 3.2, 0.4, YARD_X, YARD_Y + 2.2, -1351.2, 0x1a1816);

  const yard = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  yard.matrixAutoUpdate = false;
  yard.updateMatrix();
  scene.add(yard);

  const table = new TrackTable(MINE_POINTS, 1400);
  scene.add(buildTrackMeshes(table, { closed: true }));

  // rock tube, timber posts, and lamps along the whole loop
  const tube = [];
  const p = new THREE.Vector3(), t = new THREE.Vector3();
  const samples = 80;
  for (let i = 0; i < samples; i++) {
    table.posAt((i / samples) * table.L, p);
    table.tanAt((i / samples) * table.L, t);
    const yaw = Math.atan2(t.x, t.z);
    const len = table.L / samples + 1.2;
    box(tube, 9.5, 0.45, len, p.x, p.y - 0.9, p.z, DIRT, yaw);
    box(tube, 0.6, 4.6, len, p.x + Math.cos(yaw) * 4.2, p.y + 1.5, p.z - Math.sin(yaw) * 4.2, ROCK, yaw);
    box(tube, 0.6, 4.6, len, p.x - Math.cos(yaw) * 4.2, p.y + 1.5, p.z + Math.sin(yaw) * 4.2, ROCK, yaw);
    box(tube, 9.2, 0.5, len, p.x, p.y + 4.3, p.z, ROCK, yaw);
    if (i % 4 === 0) box(tube, 0.35, 0.35, 0.35, p.x, p.y + 3.6, p.z, LAMP, yaw);
    addInterior(p.x, p.z, yaw, 4.6, len * 0.5, p.y - 0.85, p.y + 4.6);
  }
  // crystals in the deep cavern
  for (const [dx, dz, h] of [[-6, 4, 2.2], [5, -3, 3.1], [2, 6, 1.6], [-4, -5, 2.6]]) {
    box(tube, 0.7, h, 0.7, 6400 + dx, RAIL_Y + h * 0.5, -1872 + dz, CRYSTAL);
    box(tube, 0.4, h * 0.6, 0.4, 6402 + dx, RAIL_Y + 0.4, -1870 + dz, 0xbff7ff);
  }
  const shell = new THREE.Mesh(
    mergeParts(tube),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
  );
  shell.matrixAutoUpdate = false;
  shell.updateMatrix();
  scene.add(shell);

  // stair from the portal down to the cavern track
  const steps = 16;
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    const z = -1364 + (-1476 - -1364) * u;
    const y = YARD_Y + (10.15 - YARD_Y) * u;
    const len = 8;
    box(tube, 5.2, 0.35, len, YARD_X, y, z, i % 2 ? 0x6e5438 : 0x5a4632);
    addWalkable(YARD_X, z, 0, 2.4, len * 0.45, y + 0.2);
    addInterior(YARD_X, z, 0, 3.2, len * 0.48, y - 0.05, y + 4.2);
  }
  // the stair boxes were pushed after the shell mesh was built — add them too
  const stairs = new THREE.Mesh(
    mergeParts(tube.slice(-steps)),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  stairs.matrixAutoUpdate = false;
  stairs.updateMatrix();
  scene.add(stairs);

  // platforms where the train stops
  addWalkable(6400, -1462, 0, 3.2, 14, RAIL_Y + 0.55);
  addInterior(6400, -1488, 0, 12, 18, RAIL_Y - 0.9, RAIL_Y + 6);
  addWalkable(6400, -1894, 0, 3.2, 12, RAIL_Y + 0.55);
  addInterior(6400, -1872, 0, 12, 16, RAIL_Y - 0.9, RAIL_Y + 6);

  return {
    table,
    marker: { name: 'Arkansas Crystal Mine', x: YARD_X, z: YARD_Z },
    spawn: { x: YARD_X + 6, z: YARD_Z + 16 },
  };
}
