// alaska-ports.js — high-quality port scenery for Seward and Whittier.
// Real gantry cranes, detailed docks, container stacks, and lighting.
// Cars from ships are placed on sidings by the ops system.

import * as THREE from 'three';
import { buildGantryCrane } from './gfx/crane.js';

const DOCK_MAT = new THREE.MeshLambertMaterial({ color: 0x4a5a6a });
const CONTAINER_COLORS = [0x1e4d8c, 0xb3261e, 0x2e7d32, 0xf2c12e, 0x6d4c41];

function makeContainer(w = 6.1, h = 2.6, d = 2.4, color = 0x1e4d8c) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  mesh.castShadow = true;
  return mesh;
}

function addContainerStack(parent, x, z, layers = 3, count = 4) {
  for (let i = 0; i < count; i++) {
    const col = CONTAINER_COLORS[i % CONTAINER_COLORS.length];
    for (let ly = 0; ly < layers; ly++) {
      const c = makeContainer(6.1, 2.6, 2.4, col);
      c.position.set(x + i * 6.5, 1.3 + ly * 2.6, z);
      parent.add(c);
    }
  }
}

export function buildAlaskaPorts(scene, rail) {
  const group = new THREE.Group();
  group.name = 'alaska-ports';

  // --- Seward port (south terminus) ---
  const seward = new THREE.Group();
  seward.position.set(16000, 2.5, -8000 - 4200);

  const dock = new THREE.Mesh(new THREE.BoxGeometry(120, 1.4, 40), DOCK_MAT);
  dock.position.set(0, 0.7, 0);
  dock.receiveShadow = true;
  seward.add(dock);

  // Quay edge
  const edge = new THREE.Mesh(new THREE.BoxGeometry(120, 0.6, 1.2), new THREE.MeshLambertMaterial({ color: 0x2a3038 }));
  edge.position.set(0, 1.1, 18);
  seward.add(edge);

  const crane = buildGantryCrane();
  crane.position.set(-10, 0, 0);
  crane.rotation.y = Math.PI / 2;
  seward.add(crane);

  addContainerStack(seward, 30, -8, 2, 5);
  addContainerStack(seward, 30, 6, 3, 3);

  // Simple warehouse
  const wh = new THREE.Mesh(new THREE.BoxGeometry(40, 8, 18), new THREE.MeshLambertMaterial({ color: 0x5a6a7a }));
  wh.position.set(-40, 4, -12);
  seward.add(wh);

  group.add(seward);

  // --- Whittier port ---
  const whittier = new THREE.Group();
  whittier.position.set(16000 + 720, 8.5, -8000 - 2900);

  const dockW = new THREE.Mesh(new THREE.BoxGeometry(90, 1.4, 32), DOCK_MAT);
  dockW.position.set(0, 0.7, 0);
  dockW.receiveShadow = true;
  whittier.add(dockW);

  const craneW = buildGantryCrane();
  craneW.position.set(15, 0, 0);
  craneW.scale.set(0.85, 0.85, 0.85);
  whittier.add(craneW);

  addContainerStack(whittier, -20, -6, 2, 4);

  // Whittier is famous for the Begich Towers; add a tall building silhouette
  const tower = new THREE.Mesh(new THREE.BoxGeometry(18, 42, 18), new THREE.MeshLambertMaterial({ color: 0x3a4a5a }));
  tower.position.set(-30, 21, -10);
  whittier.add(tower);

  group.add(whittier);

  scene.add(group);
  return { group, seward, whittier };
}
