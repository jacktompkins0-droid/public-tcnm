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

export const CAB_EYE = 1.15;

export function attachCabInterior(loco) {
  const cab = loco.cabPos || new THREE.Vector3(0, 3.2, 1);
  const floorY = cab.y - 1.42;
  const z0 = cab.z;
  const group = new THREE.Group();
  const wall = mat(0x2a3340, THREE.BackSide);
  const trim = mat(0xc5ccd6, THREE.FrontSide);
  const floorM = mat(0x3a3530, THREE.DoubleSide);
  const deskM = mat(0x1c2430, THREE.FrontSide);

  add(group, box(2.2, 0.06, 2.2), floorM, 0, floorY, z0 - 0.1);
  // big openings: only a low sill and a thin header, so you can see out
  add(group, box(2.1, 0.32, 0.05), wall, 0, floorY + 0.16, z0 + 0.85);
  add(group, box(2.1, 0.16, 0.05), wall, 0, floorY + 1.68, z0 + 0.85);
  add(group, box(0.08, 1.2, 0.05), wall, -1.0, floorY + 0.95, z0 + 0.85);
  add(group, box(0.08, 1.2, 0.05), wall, 1.0, floorY + 0.95, z0 + 0.85);
  add(group, box(2.1, 1.8, 0.05), wall, 0, floorY + 0.9, z0 - 1.05);
  for (const x of [-1.02, 1.02]) {
    add(group, box(0.05, 0.32, 1.9), wall, x, floorY + 0.16, z0 - 0.1);
    add(group, box(0.05, 0.16, 1.9), wall, x, floorY + 1.68, z0 - 0.1);
    add(group, box(0.05, 1.2, 0.08), wall, x, floorY + 0.95, z0 + 0.7);
    add(group, box(0.05, 1.2, 0.08), wall, x, floorY + 0.95, z0 - 0.9);
  }
  add(group, box(2.1, 0.08, 2.0), wall, 0, floorY + 1.82, z0 - 0.1);
  // low desk so it doesn't cover the windshield
  add(group, box(1.2, 0.06, 0.32), deskM, 0, floorY + 0.72, z0 + 0.55);
  add(group, box(0.07, 0.55, 0.32), deskM, -0.55, floorY + 0.42, z0 + 0.55);
  add(group, box(0.07, 0.55, 0.32), deskM, 0.55, floorY + 0.42, z0 + 0.55);
  add(group, box(0.1, 0.22, 0.1), trim, -0.25, floorY + 0.86, z0 + 0.58);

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
    zMax: z0 + 0.65,
    gangway: false,
  };
  loco.interior = interior;
  return {
    group,
    interior,
    standAt: new THREE.Vector3(0, floorY, z0 - 0.05),
    remove() {
      for (const obj of hidden) obj.visible = true;
      loco.group.remove(group);
      if (loco.interior === interior) loco.interior = null;
    },
  };
}
