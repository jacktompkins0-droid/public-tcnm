// A small cab you stand inside the engine. The engine shell is hidden while
// you're in here so the big windows actually show the world.
import * as THREE from 'three';

const mat = (color, side) => new THREE.MeshLambertMaterial({ color, flatShading: true, side });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function add(group, geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function belongsTo(obj, root) {
  for (let p = obj; p; p = p.parent) if (p === root) return true;
  return false;
}

export const CAB_EYE = 1.22;

export function attachCabInterior(loco) {
  const cab = loco.cabPos || new THREE.Vector3(0, 3.2, 1);
  const floorY = cab.y - 1.42;
  const z0 = cab.z;
  const group = new THREE.Group();
  const wall = mat(0x2a3340, THREE.BackSide);
  const trim = mat(0xc5ccd6, THREE.FrontSide);
  const floorM = mat(0x3a3530, THREE.DoubleSide);
  const deskM = mat(0x1c2430, THREE.FrontSide);

  add(group, box(2.2, 0.06, 2.2), floorM, 0, floorY, z0 - 0.05);
  // almost no front wall — two thin posts and a thin header, so the windshield is wide open
  add(group, box(0.1, 1.7, 0.06), wall, -1.05, floorY + 0.9, z0 + 0.95);
  add(group, box(0.1, 1.7, 0.06), wall, 1.05, floorY + 0.9, z0 + 0.95);
  add(group, box(2.1, 0.12, 0.06), wall, 0, floorY + 1.72, z0 + 0.95);
  add(group, box(2.1, 1.8, 0.05), wall, 0, floorY + 0.9, z0 - 1.05);
  for (const x of [-1.02, 1.02]) {
    add(group, box(0.05, 0.28, 1.9), wall, x, floorY + 0.14, z0 - 0.05);
    add(group, box(0.05, 0.14, 1.9), wall, x, floorY + 1.7, z0 - 0.05);
    add(group, box(0.05, 1.3, 0.08), wall, x, floorY + 0.95, z0 - 0.85);
  }
  add(group, box(2.1, 0.08, 2.0), wall, 0, floorY + 1.82, z0 - 0.05);
  // desks sit off to the sides so the middle of the windshield stays clear
  add(group, box(0.55, 0.05, 0.28), deskM, -0.7, floorY + 0.78, z0 + 0.55);
  add(group, box(0.55, 0.05, 0.28), deskM, 0.7, floorY + 0.78, z0 + 0.55);
  add(group, box(0.06, 0.5, 0.28), deskM, -0.95, floorY + 0.5, z0 + 0.55);
  add(group, box(0.06, 0.5, 0.28), deskM, 0.95, floorY + 0.5, z0 + 0.55);
  add(group, box(0.08, 0.18, 0.08), trim, -0.55, floorY + 0.9, z0 + 0.58);

  const hidden = [];
  loco.group.traverse((obj) => {
    if (obj.isMesh && !belongsTo(obj, group)) {
      hidden.push(obj);
      obj.visible = false;
    }
  });
  loco.group.add(group);

  const interior = {
    floorY,
    halfW: 0.9,
    zMin: z0 - 0.9,
    zMax: z0 + 0.72,
    gangway: false,
  };
  loco.interior = interior;
  return {
    group,
    interior,
    standAt: new THREE.Vector3(0, floorY, z0 + 0.25),
    remove() {
      for (const obj of hidden) obj.visible = true;
      loco.group.remove(group);
      if (loco.interior === interior) loco.interior = null;
    },
  };
}
