// arkansas.js — Crystal Mine. A rusty shunter waits in a choice room.
// Four tunnels leave that room. Each one pops out somewhere else on the map.
import * as THREE from 'three';
import { mergeParts } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior, addBlocker, addMineTube, heightAt } from './world.js';

const YARD_X = 800, YARD_Z = -420, YARD_Y = 6;
const BORE = -8;

const LINES = [
  {
    id: 'colorado',
    train: 'Colorado Shunter',
    where: 'Colorado',
    color: 'rgba(220,120,70,0.75)',
    portal: [-2960, 22, -1690],
    points: [
      [760, -6, -548],
      [200, BORE, -900],
      [-500, BORE, -1300],
      [-1400, BORE, -1550],
      [-2200, BORE, -1640],
      [-2680, -2, -1706],
      [-2820, 8, -1698],
      [-2900, 16, -1694],
      [-2960, 22, -1690],
      // out to Las Vegas, balloon south of the depot, and come straight back
      [-2860, 26, -2000],
      [-3080, 34, -2400],
      [-3340, 40, -2780],
      [-4500, 32, -2860],
      [-6000, 22, -2820],
      [-7500, 16, -2680],
      [-8600, 13, -2100],
      [-8900, 12, -800],
      [-9050, 11, 400],
      [-9300, 10, 1300],
      [-9800, 10, 1850],
      [-10320, 10, 2080],
      [-10550, 10, 2160],
      [-10920, 10, 2100],
      [-11160, 10, 1860],
      [-11040, 10, 1620],
      [-10680, 10, 1580],
      [-10340, 10, 1760],
      [-10040, 10, 1980],
      [-9900, 11, 1960],
      [-9400, 12, 1500],
      [-9100, 12, 500],
      [-8900, 14, -600],
      [-8600, 16, -1600],
      [-8000, 20, -2300],
      [-6800, 26, -2560],
      [-5400, 32, -2600],
      [-4000, 36, -2520],
      [-3200, 30, -2200],
      [-2920, 24, -1860],
      [-2820, 14, -1620],
      [-2600, 0, -1780],
      [-1800, -22, -2300],
      [200, -22, -2200],
      [1200, -22, -1600],
      [1400, -18, -1100],
      [1100, -10, -700],
      [900, -6, -560],
      [760, -6, -548],
    ],
  },
  {
    id: 'woods',
    train: 'North Woods Shunter',
    where: 'the north woods',
    color: 'rgba(90,180,90,0.75)',
    portal: [680, 16, -3620],
    points: [
      [800, -6, -640],
      [820, BORE, -1600],
      [880, BORE, -2600],
      [1100, -2, -3250],
      [820, 10, -3480],
      [680, 16, -3620],
      [520, 16, -3740],
      [820, 16, -3800],
      [980, 10, -3660],
      [-420, BORE, -3480],
      [-480, BORE, -2300],
      [-300, BORE, -1500],
      [250, BORE, -1100],
      [480, -6, -780],
      [700, -6, -680],
      [800, -6, -640],
    ],
  },
  {
    id: 'south',
    train: 'South Country Shunter',
    where: 'the south country',
    color: 'rgba(210,170,70,0.75)',
    portal: [940, 12, 4220],
    points: [
      [880, -6, -500],
      [900, BORE, 400],
      [940, BORE, 1800],
      [980, BORE, 3000],
      [990, -2, 3500],
      [960, 2, 3800],
      [948, 8, 4020],
      [942, 12, 4160],
      [900, 12, 4240],
      [980, 12, 4280],
      [1030, 12, 4200],
      [1000, 8, 4080],
      [1100, 0, 3700],
      [1500, BORE, 2800],
      [1560, BORE, 1400],
      [1300, BORE, 200],
      [960, -6, -500],
      [880, -6, -500],
    ],
  },
  {
    id: 'ozark',
    train: 'Ozark Shunter',
    where: 'the Ozark ridge',
    color: 'rgba(80,190,210,0.8)',
    portal: [7620, 34, -2480],
    points: [
      [920, -6, -560],
      [2200, BORE, -640],
      [4000, BORE, -780],
      [5800, BORE, -980],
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
      [7000, 10, -1900],
      [6000, BORE, -1900],
      [3600, BORE, -1920],
      [2000, BORE, -1880],
      [1780, BORE, -1200],
      [1600, BORE, -820],
      [1100, -6, -640],
      [920, -6, -560],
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
    // floor, so you don't look down into the blue sky
    const f0 = push(a.x - a.rx * 5.1, a.y - 0.15, a.z - a.rz * 5.1);
    const f1 = push(a.x + a.rx * 5.1, a.y - 0.15, a.z + a.rz * 5.1);
    const f2 = push(b.x - b.rx * 5.1, b.y - 0.15, b.z - b.rz * 5.1);
    const f3 = push(b.x + b.rx * 5.1, b.y - 0.15, b.z + b.rz * 5.1);
    idx.push(f0, f2, f1, f1, f2, f3);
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
  box(parts, 8, 5, 1.2, YARD_X, YARD_Y + 2.6, YARD_Z - 48, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X - 3.4, YARD_Y + 2.6, YARD_Z - 54, TIMBER);
  box(parts, 1.2, 5, 6, YARD_X + 3.4, YARD_Y + 2.6, YARD_Z - 54, TIMBER);
  box(parts, 8, 0.8, 7, YARD_X, YARD_Y + 5.2, YARD_Z - 54, 0x3a342e);
  box(parts, 3.2, 3.2, 0.4, YARD_X, YARD_Y + 2.2, YARD_Z - 44, 0x1a1816);
  // four colored headers so you can tell the tunnels apart
  box(parts, 6, 0.5, 0.8, 770, -1.6, -548, 0xc46a32); // west — Colorado
  box(parts, 0.8, 0.5, 6, 800, -1.6, -640, 0x3c8f45); // north — woods
  box(parts, 0.8, 0.5, 6, 880, -1.6, -500, 0xc4a046); // south
  box(parts, 6, 0.5, 0.8, 910, -1.6, -560, 0x3aa0b0); // east — Ozarks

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

  // Old mine station. Wood floor, rock walls, one door for the elevator
  // and one gap for each tunnel. Walls are solid so you can't walk through them.
  const station = [];
  const FLOOR = -6.55;
  box(station, 164, 0.4, 180, 830, FLOOR - 0.15, -578, 0x6e5438);
  box(station, 40, 0.4, 8, 830, FLOOR + 0.45, -590, 0x4a3b2e); // platform between the two trains
  box(station, 4.2, 0.35, 1.1, 810, FLOOR + 0.75, -590, TIMBER);
  box(station, 4.2, 0.35, 1.1, 850, FLOOR + 0.75, -590, TIMBER);
  const wallY = FLOOR + 3.15;
  const wallH = 6.3;
  const segX = (x0, x1, z) => {
    const w = x1 - x0;
    box(station, w, wallH, 1.3, (x0 + x1) / 2, wallY, z, ROCK);
    addBlocker((x0 + x1) / 2, z, 0, w / 2, 0.7, 1);
  };
  const segZ = (z0, z1, x) => {
    const w = z1 - z0;
    box(station, 1.3, wallH, w, x, wallY, (z0 + z1) / 2, ROCK);
    addBlocker(x, (z0 + z1) / 2, 0, 0.7, w / 2, 1);
  };
  // south wall — elevator door and the south tunnel
  segX(748, 790, -489);
  segX(810, 866, -489);
  segX(898, 912, -489);
  // north wall — woods tunnel
  segX(748, 786, -667);
  segX(814, 912, -667);
  // west wall — Colorado
  segZ(-668, -564, 749);
  segZ(-532, -489, 749);
  // east wall — Ozarks
  segZ(-668, -576, 911);
  segZ(-544, -489, 911);
  const room = new THREE.Mesh(
    mergeParts(station),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  room.matrixAutoUpdate = false;
  room.updateMatrix();
  scene.add(room);

  addInterior(830, -578, 0, 82, 90, FLOOR, -0.3);
  addWalkable(830, -578, 0, 80, 88, FLOOR + 0.05);
  addWalkable(830, -590, 0, 19, 3.6, FLOOR + 0.7);
  // elevator alcove, so the floor stays wood when the cage is upstairs
  addInterior(800, -452, 0, 2.4, 2.4, FLOOR, 0.2);
  addWalkable(800, -452, 0, 2.1, 2.1, FLOOR + 0.05);

  // The cage used to stop a step short of the station. This hall joins them
  // so you can walk straight from the elevator to the tracks.
  const hall = [];
  box(hall, 14, 0.35, 48, 800, FLOOR - 0.05, -472, 0x6e5438);
  box(hall, 0.7, 5.4, 46, 793.1, FLOOR + 2.6, -472, ROCK);
  box(hall, 0.7, 5.4, 46, 806.9, FLOOR + 2.6, -472, ROCK);
  box(hall, 14.4, 0.45, 48, 800, FLOOR + 5.3, -472, 0x2a2622);
  const hallMesh = new THREE.Mesh(
    mergeParts(hall),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  hallMesh.matrixAutoUpdate = false;
  hallMesh.updateMatrix();
  scene.add(hallMesh);
  addBlocker(793.1, -472, 0, 0.45, 23, 1);
  addBlocker(806.9, -472, 0, 0.45, 23, 1);
  addInterior(800, -472, 0, 6.2, 25, FLOOR, -0.3);
  addWalkable(800, -472, 0, 5.4, 24, FLOOR + 0.05);
  for (const hz of [-458, -486]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.18, 1.2),
      new THREE.MeshLambertMaterial({ color: LAMP, emissive: 0x886622 }),
    );
    hl.position.set(800, FLOOR + 4.6, hz);
    scene.add(hl);
  }

  const signC = document.createElement('canvas');
  signC.width = 512; signC.height = 128;
  const sg = signC.getContext('2d');
  sg.fillStyle = '#3a2a1c';
  sg.fillRect(0, 0, 512, 128);
  sg.strokeStyle = '#c4a46a';
  sg.lineWidth = 10;
  sg.strokeRect(8, 8, 496, 112);
  sg.fillStyle = '#f2e2b8';
  sg.font = 'bold 54px Georgia, serif';
  sg.textAlign = 'center';
  sg.textBaseline = 'middle';
  sg.fillText('OLD MINE STATION', 256, 68);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(signC) }),
  );
  sign.position.set(830, -2.2, -664);
  scene.add(sign);

  for (const [lx, lz] of [[780, -560], [880, -560], [800, -640], [860, -520]]) {
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.22, 1.1),
      new THREE.MeshLambertMaterial({ color: LAMP, emissive: 0x886622 }),
    );
    lamp.position.set(lx, -1.15, lz);
    scene.add(lamp);
  }

  // Elevator. Walk in at the yard and press E. The cage rides down to the station.
  const EX = 800, EZ = -452, TOP = YARD_Y + 0.08, BOT = FLOOR + 0.08;
  const cage = new THREE.Group();
  const cageMesh = new THREE.Mesh(
    mergeParts([
      { geo: B(3.4, 0.2, 3.4), color: 0x4a4038, y: 0.1 },
      { geo: B(0.18, 2.6, 3.2), color: TIMBER, x: -1.6, y: 1.4 },
      { geo: B(0.18, 2.6, 3.2), color: TIMBER, x: 1.6, y: 1.4 },
      { geo: B(3.4, 0.16, 3.4), color: 0x2a2622, y: 2.7 },
    ]),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  cage.add(cageMesh);
  cage.position.set(EX, TOP, EZ);
  scene.add(cage);
  // shaft frame you can see from the yard
  const shaft = [];
  for (const [sx, sz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
    box(shaft, 0.28, 14, 0.28, EX + sx, 0.2, EZ + sz, TIMBER);
  }
  box(shaft, 4.2, 0.3, 4.2, EX, 7.1, EZ, 0x2a2622);
  const shaftMesh = new THREE.Mesh(
    mergeParts(shaft),
    new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  );
  shaftMesh.matrixAutoUpdate = false;
  shaftMesh.updateMatrix();
  scene.add(shaftMesh);

  const elev = { y: TOP, from: TOP, to: TOP, t: 1, carry: false };
  function moveElev(toY, carry) {
    if (elev.t < 1) return;
    elev.from = elev.y;
    elev.to = toY;
    elev.t = 0;
    elev.carry = carry;
  }
  function updateElevator(dt, player) {
    if (elev.t < 1) {
      elev.t = Math.min(1, elev.t + dt / 2.6);
      const k = elev.t * elev.t * (3 - 2 * elev.t);
      elev.y = elev.from + (elev.to - elev.from) * k;
      if (elev.carry && player) {
        player.group.position.set(EX, elev.y, EZ);
        if (player.vel) player.vel.y = 0;
        player.onGround = true;
      }
    }
    cage.position.y = elev.y;
  }
  function elevatorPrompt(x, y, z) {
    if (elev.t < 1) return null;
    if (Math.hypot(x - EX, z - EZ) > 2.8) return null;
    const atTop = y > 1;
    const here = atTop ? TOP : BOT;
    const other = atTop ? BOT : TOP;
    const parked = Math.abs(elev.y - here) < 0.45;
    if (parked) {
      return {
        label: atTop
          ? '🛗 Press E — elevator down to the old mine station'
          : '🛗 Press E — elevator up to the yard',
        go: () => moveElev(other, true),
      };
    }
    return {
      label: '🛗 Press E — call the elevator',
      go: () => moveElev(here, false),
    };
  }

  return {
    table: lines[0].table,
    lines,
    marker: { name: 'Crystal Mine', x: YARD_X, z: YARD_Z },
    spawn: { x: YARD_X + 6, z: YARD_Z + 16 },
    updateElevator,
    elevatorPrompt,
  };
}
