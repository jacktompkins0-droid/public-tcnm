// A small cab you stand inside the engine. The engine stays visible.
// The windows are live views of the track, so you can still see out.
import * as THREE from 'three';

const mat = (color, side) => new THREE.MeshLambertMaterial({ color, flatShading: true, side });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function add(group, geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function makeWindow(w, h) {
  const rt = new THREE.WebGLRenderTarget(512, 320);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: rt.texture }),
  );
  return { rt, pane };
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
  add(group, box(0.55, 0.05, 0.28), deskM, -0.7, floorY + 0.78, z0 + 0.55);
  add(group, box(0.55, 0.05, 0.28), deskM, 0.7, floorY + 0.78, z0 + 0.55);
  add(group, box(0.06, 0.5, 0.28), deskM, -0.95, floorY + 0.5, z0 + 0.55);
  add(group, box(0.06, 0.5, 0.28), deskM, 0.95, floorY + 0.5, z0 + 0.55);
  add(group, box(0.08, 0.18, 0.08), trim, -0.55, floorY + 0.9, z0 + 0.58);

  const front = makeWindow(1.9, 1.2);
  front.pane.position.set(0, floorY + 1.1, z0 + 0.9);
  front.pane.rotation.y = Math.PI;
  group.add(front.pane);

  const left = makeWindow(1.4, 1.0);
  left.pane.position.set(-0.98, floorY + 1.05, z0 - 0.05);
  left.pane.rotation.y = Math.PI / 2;
  group.add(left.pane);

  const right = makeWindow(1.4, 1.0);
  right.pane.position.set(0.98, floorY + 1.05, z0 - 0.05);
  right.pane.rotation.y = -Math.PI / 2;
  group.add(right.pane);

  const portalCam = new THREE.PerspectiveCamera(62, 512 / 320, 0.4, 2800);
  const _eye = new THREE.Vector3();
  const _aim = new THREE.Vector3();
  const _fwd = new THREE.Vector3();

  loco.group.add(group);

  const interior = {
    floorY,
    halfW: 0.9,
    zMin: z0 - 0.9,
    zMax: z0 + 0.72,
    gangway: false,
  };
  loco.interior = interior;

  function shoot(renderer, scene, train, win, aimX, aimZ) {
    const g = loco.group;
    g.updateWorldMatrix(true, false);
    const dir = (train.reverse || train.v < -0.05) ? -1 : 1;
    train.track.tanAt(train.sFront, _fwd);
    _eye.set(cab.x, cab.y + 0.4, cab.z).applyMatrix4(g.matrixWorld);
    _eye.x += _fwd.x * 7 * dir;
    _eye.z += _fwd.z * 7 * dir;
    _aim.set(_eye.x + aimX, _eye.y + 0.4, _eye.z + aimZ);
    portalCam.position.copy(_eye);
    portalCam.up.set(0, 1, 0);
    portalCam.lookAt(_aim);
    group.visible = false;
    const shadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(win.rt);
    renderer.render(scene, portalCam);
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = shadows;
    group.visible = true;
  }

  return {
    group,
    interior,
    standAt: new THREE.Vector3(0, floorY, z0 + 0.25),
    renderViews(renderer, scene, train) {
      if (!train) return;
      const dir = (train.reverse || train.v < -0.05) ? -1 : 1;
      train.track.tanAt(train.sFront, _fwd);
      const fx = _fwd.x * 40 * dir;
      const fz = _fwd.z * 40 * dir;
      shoot(renderer, scene, train, front, fx, fz);
      shoot(renderer, scene, train, left, -_fwd.z * 30 * dir, _fwd.x * 30 * dir);
      shoot(renderer, scene, train, right, _fwd.z * 30 * dir, -_fwd.x * 30 * dir);
    },
    remove() {
      loco.group.remove(group);
      if (loco.interior === interior) loco.interior = null;
      front.rt.dispose();
      left.rt.dispose();
      right.rt.dispose();
    },
  };
}
