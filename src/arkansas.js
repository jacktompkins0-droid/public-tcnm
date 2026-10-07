// arkansas.js — Crystal Mine. A rusty shunter waits in a choice room.
// Four tunnels leave that room. Each one pops out somewhere else on the map.
import * as THREE from 'three';
import { mergeParts } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior, addBlocker, addMineTube, heightAt } from './world.js';

const YARD_X = 6400, YARD_Z = -1280, YARD_Y = 24;
const BORE = -8;

const LINES = [
  {
    id: 'colorado',
    train: 'Colorado Shunter',
    where: 'Colorado',
    color: 'rgba(220,120,70,0.75)',
    portal: [-2960, 22, -1690],
    points: [
      [6460, 10, -1532],
      [6100, 4, -1544],
      [5200, BORE, -1580],
      [3800, BORE, -1620],
      [2200, BORE, -1660],
      [600, BORE, -1688],
      [-800, BORE, -1704],
      [-1800, BORE, -1712],
      [-2400, BORE, -1714],
      [-2680, -2, -1706],
      [-2820, 8, -1698],
      [-2900, 16, -1694],
      [-2960, 22, -1690],
      [-3040, 22, -1630],
      [-3060, 22, -1560],
      [-2980, 22, -1500],
      [-2880, 22, -1520],
      [-2820, 14, -1620],
      [-2600, 0, -1780],
      [-1800, BORE, -1820],
      [-400, BORE, -1800],
      [1000, BORE, -1760],
      [2600, BORE, -1720],
      [4200, BORE, -1660],
      [5600, 0, -1580],
      [6300, 10, -1560],
    ],
  },
  {
    id: 'woods',
    train: 'North Woods Shunter',
    where: 'the north woods',
    color: 'rgba(90,180,90,0.75)',
    portal: [680, 16, -3620],
    points: [
      [6376, 10, -1506],
      [6376, 8, -1320],
      [5900, 0, -1160],
      [4600, BORE, -1500],
      [3000, BORE, -2100],
      [1800, BORE, -2800],
      [1100, -2, -3250],
      [820, 10, -3480],
      [680, 16, -3620],
      [520, 16, -3740],
      [820, 16, -3800],
      [980, 10, -3660],
      [1500, BORE, -3200],
      [2800, BORE, -2500],
      [4500, BORE, -1800],
      [5700, 2, -1400],
      [6340, 10, -1490],
    ],
  },
  {
    id: 'south',
    train: 'South Country Shunter',
    where: 'the south country',
    color: 'rgba(210,170,70,0.75)',
    portal: [940, 12, 4220],
    points: [
      [6448, 10, -1624],
      [6000, 2, -1200],
      [4800, BORE, -400],
      [3400, BORE, 200],
      [2200, BORE, 700],
      [1500, BORE, 1400],
      [1200, BORE, 2200],
      [1040, BORE, 3000],
      [990, -2, 3500],
      [960, 2, 3800],
      [948, 8, 4020],
      [942, 12, 4160],
      [900, 12, 4240],
      [980, 12, 4280],
      [1030, 12, 4200],
      [1000, 8, 4080],
      [1100, 0, 3700],
      [1300, BORE, 3000],
      [1550, BORE, 1900],
      [1750, BORE, 900],
      [2400, BORE, 100],
      [3800, BORE, -450],
      [5300, 0, -1050],
      [6400, 10, -1560],
    ],
  },
  {
    id: 'ozark',
    train: 'Ozark Shunter',
    where: 'the Ozark ridge',
    color: 'rgba(80,190,210,0.8)',
    portal: [7620, 34, -2480],
    points: [
      [6510, 10, -1556],
      [6900, 8, -1700],
      [7200, 10, -1900],
      [7420, 12, -2100],
      [7540, 18, -2280],
      [7600, 28, -2400],
      [7620, 34, -2480],
      [7700, 34, -2580],
      [7580, 34, -2640],
      [7480, 24, -2500],
      [7360, 14, -2280],
      [7100, 10, -2000],
      [6760, 10, -1720],
      [6520, 10, -1588],
    ],
  },
];

const ROCK = 0x6a6258;
const TIMBER = 0x6b4428;
const DIRT = 0x5c4636;
const LAMP = 0xffe08a;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function box(parts, w, h, d, x, y, z, color, ry) {
  parts.push({ geo: B(w, h, d), color, x, y, z, ry: ry || 0 });
}

// A tube you can see from inside. Stops where the rails come up into daylight.
function buildShell(scene, table) {
  const step = 18;
  const n = Math.max(2, Math.floor(table.L / step));
  const p = new THREE.Vector3(), t = new THREE.Vector3(), right = new THREE.Vector3();
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const s = Math.min(table.L - 0.05, (i / n) * table.L);
    table.posAt(s, p);
    table.tanAt(s, t);
    right.set(t.z, 0, -t.x);
    const rl = Math.hypot(right.x, right.z) || 1;
    right.multiplyScalar(1 / rl);
    rings.push({ x: p.x, y: p.y, z: p.z, rx: right.x, rz: right.z });
  }
  const verts = [];
  const idx = [];
  const push = (x, y, z) => { verts.push(x, y, z); return (verts.length / 3) - 1; };
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1];
    // open to the sky once the rails are up at the exit
    if (a.y > heightAt(a.x, a.z) - 3.5 && b.y > heightAt(b.x, b.z) - 3.5) continue;
    const quad = (y0, y1, side) => {
      const aw = side * 5.1, bw = side * 5.1;
      const a0 = push(a.x + a.rx * aw, a.y + y0, a.z + a.rz * aw);
      const a1 = push(a.x + a.rx * aw, a.y + y1, a.z + a.rz * aw);
      const b0 = push(b.x + b.rx * bw, b.y + y0, b.z + b.rz * bw);
      const b1 = push(b.x + b.rx * bw, b.y + y1, b.z + b.rz * bw);
      // face inward
      if (side > 0) idx.push(a0, b0, a1, b0, b1, a1);
      else idx.push(a0, a1, b0, b0, a1, b1);
    };
    quad(0.2, 4.4, 1);
    quad(0.2, 4.4, -1);
    // ceiling, facing down
    const c0 = push(a.x - a.rx * 5.1, a.y + 4.4, a.z - a.rz * 5.1);
    const c1 = push(a.x + a.rx * 5.1, a.y + 4.4, a.z + a.rz * 5.1);
    const c2 = push(b.x - b.rx * 5.1, b.y + 4.4, b.z - b.rz * 5.1);
    const c3 = push(b.x + b.rx * 5.1, b.y + 4.4, b.z + b.rz * 5.1);
    idx.push(c0, c1, c2, c1, c3, c2);
  }
  if (!verts.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    color: ROCK, flatShading: true, side: THREE.DoubleSide,
  }));
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
}

function exitFrame(parts, x, y, z) {
  box(parts, 1.1, 5.2, 1.1, x - 4.2, y + 2.6, z, TIMBER);
  box(parts, 1.1, 5.2, 1.1, x + 4.2, y + 2.6, z, TIMBER);
  box(parts, 9.6, 0.7, 1.2, x, y + 5.2, z, 0x8a3b22);
  box(parts, 7, 0.35, 6, x, y + 0.2, z, DIRT);
}

export function buildArkansas(scene) {
  const parts = [];
  box(parts, 8, 6, 7, YARD_X - 28, YARD_Y + 3, YARD_Z + 10, 0x4a4038);
  box(parts, 9, 0.5, 8, YARD_X - 28, YARD_Y + 6.2, YARD_Z + 10, 0x3a342e);
  box(parts, 1.1, 16, 1.1, YARD_X - 18, YARD_Y + 8, YARD_Z - 6, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 8, YARD_Y + 8, YARD_Z - 6, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 18, YARD_Y + 8, YARD_Z + 4, TIMBER);
  box(parts, 1.1, 16, 1.1, YARD_X - 8, YARD_Y + 8, YARD_Z + 4, TIMBER);
  box(parts, 14, 1.2, 14, YARD_X - 13, YARD_Y + 16.4, YARD_Z - 1, 0x2a2622);
  box(parts, 3, 2.2, 3, YARD_X - 13, YARD_Y + 18, YARD_Z - 1, 0xc0392b);
  box(parts, 8, 5, 1.2, YARD_X, YARD_Y + 2.6, -1352, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X - 3.4, YARD_Y + 2.6, -1358, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X + 3.4, YARD_Y + 2.6, -1358, TIMBER);
  box(parts, 8, 0.8, 7, YARD_X, YARD_Y + 5.2, -1358, 0x3a342e);
  box(parts, 3.2, 3.2, 0.4, YARD_X, YARD_Y + 2.2, -1351.2, 0x1a1816);
  // four colored headers so you can tell the tunnels apart
  box(parts, 6, 0.5, 0.8, 6328, 14.2, -1532, 0xc46a32); // west — Colorado
  box(parts, 0.8, 0.5, 6, 6376, 14.2, -1496, 0x3c8f45); // north — woods
  box(parts, 0.8, 0.5, 6, 6448, 14.2, -1632, 0xc4a046); // south
  box(parts, 6, 0.5, 0.8, 6520, 14.2, -1556, 0x3aa0b0); // east — Ozarks

  const lines = LINES.map((ln) => {
    const table = new TrackTable(ln.points, 5000);
    scene.add(buildTrackMeshes(table, { closed: true }));
    buildShell(scene, table);
    addMineTube(table, 5.6);
    const [px, py, pz] = ln.portal;
    exitFrame(parts, px, py, pz);
    return {
      id: ln.id,
      train: ln.train,
      where: ln.where,
      color: ln.color,
      table,
      junction: [ln.points[0][0], ln.points[0][2]],
      portal: [px, pz],
    };
  });

  const yard = new THREE.Mesh(
    mergeParts(parts),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  yard.matrixAutoUpdate = false;
  yard.updateMatrix();
  scene.add(yard);

  // stairs down from the yard. Side walls. The only way back up.
  const stairParts = [];
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    const z = -1360 + (-1496 - -1360) * u;
    const y = YARD_Y + (10.15 - YARD_Y) * u;
    const len = 7.2;
    box(stairParts, 4.6, 0.35, len, YARD_X, y, z, i % 2 ? 0x6e5438 : 0x5a4632);
    box(stairParts, 4.8, 0.4, len, YARD_X, y + 3.6, z, ROCK);
    addWalkable(YARD_X, z, 0, 2.1, len * 0.48, y + 0.2);
    addInterior(YARD_X, z, 0, 2.3, len * 0.5, y - 0.05, y + 3.7);
  }
  addBlocker(YARD_X - 2.45, -1428, 0, 0.4, 62, 32);
  addBlocker(YARD_X + 2.45, -1428, 0, 0.4, 62, 32);
  const stairs = new THREE.Mesh(
    mergeParts(stairParts),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }),
  );
  stairs.matrixAutoUpdate = false;
  stairs.updateMatrix();
  scene.add(stairs);

  // the choice room under the yard
  addInterior(6430, -1564, 0, 90, 70, 9.2, 15.5);
  addWalkable(6430, -1564, 0, 86, 66, 9.35);
  // walls with a gap for the stairs (north) and one gap per tunnel
  addBlocker(6358, -1494, 0, 14, 0.45, 16);                 // north, west of the stair gap
  addBlocker(6472, -1494, 0, 34, 0.45, 16);                 // north, east of the stair
  addBlocker(6320, -1564, 0, 0.45, 24, 16);                 // west wall, north of Colorado gap
  addBlocker(6320, -1608, 0, 0.45, 18, 16);                 // west wall, south of the gap
  addBlocker(6388, -1648, 0, 18, 0.45, 16);                 // south, west of the south tunnel
  addBlocker(6490, -1648, 0, 20, 0.45, 16);                 // south, east of it
  addBlocker(6548, -1524, 0, 0.45, 22, 16);                 // east wall, north of Ozark gap
  addBlocker(6548, -1610, 0, 0.45, 20, 16);                 // east wall, south of it

  // a lamp so the choice room is not pitch black
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.25, 1.2),
    new THREE.MeshLambertMaterial({ color: LAMP, emissive: 0x665522 }),
  );
  lamp.position.set(6430, 14.6, -1564);
  scene.add(lamp);

  return {
    table: lines[0].table,
    lines,
    marker: { name: 'Arkansas Crystal Mine', x: YARD_X, z: YARD_Z },
    spawn: { x: YARD_X + 6, z: YARD_Z + 16 },
  };
}
