// harborfreight.js — realistic model of the LEGO City 60509 Harbor Freight Train
// Teal switcher with white/orange chevron, three container cars (red open w/ yellow engines,
// gray closed, teal open w/ red tractor). Uses real metre sizes and shared kit parts.
import * as THREE from 'three';
import { addRealBogie, couplerParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';

const TEAL = 0x00a8a8;
const TEAL_DK = 0x007070;
const ORANGE = 0xf37021;
const WHITE = 0xf4f4f6;
const RED = 0xc8102e;
const GRAY = 0x9aa0a8;
const YELLOW = 0xf2c12e;
const BLACK = 0x1a1c20;
const IRON = 0x202226;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  mesh.castShadow = true;
  return mesh;
}

export function buildHarborFreightLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const L = 9.2, half = L / 2;

  // frame and walkway
  parts.push({ geo: B(2.6, 0.32, L - 0.4), color: IRON, y: 1.05 });
  parts.push({ geo: B(2.62, 0.06, L - 0.42), color: BLACK, y: 1.22 });

  // long hood (rear)
  parts.push({ geo: B(1.9, 1.7, 4.8), color: TEAL, y: 2.15, z: -1.6 });
  parts.push({ geo: B(1.95, 0.08, 4.85), color: TEAL_DK, y: 3.0, z: -1.6 });

  // cab
  parts.push({ geo: B(2.5, 2.1, 2.4), color: TEAL, y: 2.35, z: 2.4 });
  parts.push({ geo: B(2.52, 0.28, 2.42), color: 0x55555c, y: 3.45, z: 2.4 }); // gray roof
  // windows
  parts.push({ geo: B(2.1, 0.55, 0.06), color: 0x0a1118, y: 2.85, z: 3.62 });
  parts.push({ geo: B(0.7, 0.5, 0.06), color: 0x0a1118, x: 1.15, y: 2.75, z: 2.4 });
  parts.push({ geo: B(0.7, 0.5, 0.06), color: 0x0a1118, x: -1.15, y: 2.75, z: 2.4 });

  // distinctive white + orange chevron on front of cab
  parts.push({ geo: B(1.6, 0.9, 0.04), color: WHITE, y: 2.15, z: 3.64 });
  parts.push({ geo: B(0.55, 0.55, 0.06), color: ORANGE, y: 2.15, z: 3.68, rz: 0.45 });
  parts.push({ geo: B(0.55, 0.55, 0.06), color: ORANGE, y: 2.15, z: 3.68, rz: -0.45 });

  // short nose
  parts.push({ geo: B(1.85, 1.1, 1.1), color: TEAL, y: 1.75, z: 4.1 });
  parts.push({ geo: B(0.35, 0.22, 0.08), color: 0xfff6cc, y: 1.55, z: 4.68 }); // headlight
  parts.push({ geo: C(0.05, 0.45, 8), color: BLACK, y: 3.6, z: 2.2 }); // antenna
  parts.push({ geo: C(0.09, 0.12, 10), color: ORANGE, y: 3.65, z: 2.55 }); // beacon

  // handrails (simple)
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.025, 3.2, 6), color: YELLOW, x: s * 1.25, y: 1.9, z: -0.5, rx: Math.PI / 2 });
  }

  group.add(bodyMesh(parts));
  addRealBogie(group, wheels, 2.2, 0.4, { style: 'freight' });
  addRealBogie(group, wheels, -2.2, 0.4, { style: 'freight' });
  couplerParts(parts, half - 0.15, 1, { y: 0.9 });
  couplerParts(parts, -half + 0.15, -1, { y: 0.9 });

  return {
    group, wheels, length: L, bogieSpacing: 4.4, topY: 3.6,
    stack: new THREE.Vector3(0, 3.1, -2.8), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.9, 2.4),
  };
}

function buildContainer(kind) {
  const group = new THREE.Group();
  const parts = [];
  const open = kind !== 'gray';
  const col = kind === 'red' ? RED : kind === 'teal' ? TEAL : GRAY;
  const h = open ? 1.7 : 2.1;

  // container body
  parts.push({ geo: B(2.35, h, 6.8), color: col, y: 1.3 + h / 2 });
  if (open) {
    // open side frames
    parts.push({ geo: B(0.06, h - 0.1, 6.6), color: col, x: 1.16, y: 1.3 + h / 2 });
    parts.push({ geo: B(0.06, h - 0.1, 6.6), color: col, x: -1.16, y: 1.3 + h / 2 });
  }
  // corner castings
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push({ geo: B(0.18, 0.18, 0.18), color: BLACK, x: sx * 1.08, y: 1.3 + h - 0.05, z: sz * 3.3 });
    parts.push({ geo: B(0.18, 0.18, 0.18), color: BLACK, x: sx * 1.08, y: 1.28, z: sz * 3.3 });
  }

  // loads
  if (kind === 'red') {
    parts.push({ geo: B(0.55, 0.45, 1.1), color: YELLOW, x: -0.45, y: 1.55, z: -1.2 });
    parts.push({ geo: B(0.55, 0.45, 1.1), color: YELLOW, x: 0.45, y: 1.55, z: 1.1 });
  }
  if (kind === 'teal') {
    parts.push({ geo: B(0.9, 0.6, 1.6), color: RED, y: 1.65 });
    parts.push({ geo: C(0.22, 0.12, 10), color: BLACK, x: -0.45, y: 1.42, z: 0.55, rx: Math.PI / 2 });
    parts.push({ geo: C(0.22, 0.12, 10), color: BLACK, x: 0.45, y: 1.42, z: 0.55, rx: Math.PI / 2 });
  }

  group.add(bodyMesh(parts));
  return group;
}

export function buildHarborContainerCar(kind = 'red') {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const len = 8.2;

  // flatbed deck
  parts.push({ geo: B(2.5, 0.18, len - 0.3), color: 0x6b4f2e, y: 1.15 });
  parts.push({ geo: B(2.55, 0.08, len - 0.25), color: IRON, y: 1.05 });

  group.add(bodyMesh(parts));
  group.add(buildContainer(kind));

  addRealBogie(group, wheels, 2.4, 0.36, { style: 'freight' });
  addRealBogie(group, wheels, -2.4, 0.36, { style: 'freight' });

  return { group, wheels, length: len, bogieSpacing: 4.8, topY: 3.5 };
}

export function buildHarborFreightConsist() {
  return [
    buildHarborFreightLoco(),
    buildHarborContainerCar('red'),
    buildHarborContainerCar('gray'),
    buildHarborContainerCar('teal'),
  ];
}
