// alaska-ports.js — basic port scenery for Seward and Whittier.
// Cranes, docks, and container stacks. Cars from ships are placed on sidings by the ops system.
// Full AI yard switching later.

import * as THREE from 'three';
import { buildShed } from './gfx/shed.js';

export function buildAlaskaPorts(scene, rail) {
  const group = new THREE.Group();
  group.name = 'alaska-ports';

  // Seward port (near south end of mainline)
  const seward = new THREE.Group();
  seward.position.set(16000, 2, -8000 - 4200);
  // Dock and crane placeholder
  const dock = new THREE.Mesh(
    new THREE.BoxGeometry(80, 1.2, 30),
    new THREE.MeshLambertMaterial({ color: 0x4a5a6a })
  );
  dock.position.set(0, 0.6, 0);
  seward.add(dock);
  const crane = buildShed({ w: 8, d: 12, eave: 18, roof: 'flat', doors: 0, windows: 2, sign: 'CRANE' });
  crane.position.set(20, 0, 0);
  seward.add(crane);
  group.add(seward);

  // Whittier port
  const whittier = new THREE.Group();
  whittier.position.set(16000 + 720, 8, -8000 - 2900);
  const dockW = new THREE.Mesh(
    new THREE.BoxGeometry(60, 1.2, 25),
    new THREE.MeshLambertMaterial({ color: 0x3a4a5a })
  );
  dockW.position.set(0, 0.6, 0);
  whittier.add(dockW);
  group.add(whittier);

  scene.add(group);
  return { group, seward, whittier };
}
