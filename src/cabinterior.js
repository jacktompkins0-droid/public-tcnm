// A small cab you stand inside the engine. Walls face inward, with a
// windshield and side windows so you see the real world from first person.
import * as THREE from 'three';

const mat = (color, side) => new THREE.MeshLambertMaterial({ color, flatShading: true, side });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function add(group, geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

export function attachCabInterior(loco) {
  const cab = loco.cabPos || new THREE.Vector3(0, 3.2, 1);
  const floorY = cab.y - 1.42;
  const z0 = cab.z;
  const group = new THREE.Group();
  const wall = mat(0x2a3340, THREE.BackSide);
  const trim = mat(0xc5ccd6, THREE.FrontSide);
  const floorM = mat(0x3a3530, THREE.FrontSide);
  const deskM = mat(0x1c2430, THREE.FrontSide);

  add(group, box(1.7, 0.06, 1.7), floorM, 0, floorY, z0 - 0.15);
  // walls sit just inside the engine shell. Openings are the windows.
  add(group, box(1.7, 0.55, 0.06), wall, 0, floorY + 0.28, z0 + 0.62);          // front sill
  add(group, box(1.7, 0.42, 0.06), wall, 0, floorY + 1.55, z0 + 0.62);         // front header
  add(group, box(0.28, 0.85, 0.06), wall, -0.7, floorY + 0.95, z0 + 0.62);
  add(group, box(0.28, 0.85, 0.06), wall, 0.7, floorY + 0.95, z0 + 0.62);
  add(group, box(1.7, 1.75, 0.06), wall, 0, floorY + 0.9, z0 - 0.95);          // back wall
  add(group, box(0.06, 0.55, 1.55), wall, -0.82, floorY + 0.28, z0 - 0.15);
  add(group, box(0.06, 0.45, 1.55), wall, -0.82, floorY + 1.5, z0 - 0.15);
  add(group, box(0.06, 0.7, 0.35), wall, -0.82, floorY + 0.95, z0 + 0.45);
  add(group, box(0.06, 0.7, 0.35), wall, -0.82, floorY + 0.95, z0 - 0.75);
  add(group, box(0.06, 0.55, 1.55), wall, 0.82, floorY + 0.28, z0 - 0.15);
  add(group, box(0.06, 0.45, 1.55), wall, 0.82, floorY + 1.5, z0 - 0.15);
  add(group, box(0.06, 0.7, 0.35), wall, 0.82, floorY + 0.95, z0 + 0.45);
  add(group, box(0.06, 0.7, 0.35), wall, 0.82, floorY + 0.95, z0 - 0.75);
  add(group, box(1.7, 0.08, 1.7), wall, 0, floorY + 1.78, z0 - 0.15);          // ceiling
  // control desk under the windshield
  add(group, box(1.15, 0.08, 0.38), deskM, 0, floorY + 0.92, z0 + 0.38);
  add(group, box(0.08, 0.7, 0.38), deskM, -0.54, floorY + 0.55, z0 + 0.38);
  add(group, box(0.08, 0.7, 0.38), deskM, 0.54, floorY + 0.55, z0 + 0.38);
  add(group, box(0.16, 0.28, 0.16), trim, -0.28, floorY + 1.1, z0 + 0.42);    // throttle lever
  add(group, box(0.34, 0.16, 0.04), mat(0x12326b, THREE.FrontSide), 0.22, floorY + 1.08, z0 + 0.52);

  loco.group.add(group);
  const interior = {
    floorY,
    halfW: 0.68,
    zMin: z0 - 0.78,
    zMax: z0 + 0.42,
    gangway: false,
  };
  loco.interior = interior;
  return {
    group,
    interior,
    standAt: new THREE.Vector3(0, floorY, z0 - 0.15),
    remove() {
      loco.group.remove(group);
      if (loco.interior === interior) loco.interior = null;
    },
  };
}
