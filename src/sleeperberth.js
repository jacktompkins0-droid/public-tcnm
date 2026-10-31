// sleeperberth.js — the Texas Eagle's private sleeping berth.
//
// The trick: the berth is NOT inside the train car (that would make the car
// huge). It's a cozy little bedroom hidden FAR off the map. When you climb into
// the berth aboard the Texas Eagle you teleport here, lie back, and watch the
// scenery roll past a big picture window while a small display calls out the
// next stop — all driven by the REAL train you left running on the main line.
//
// buildSleeperBerth(scene, { announce }) returns:
//   group       — the room (parked at HIDDEN, far from everything)
//   cabInfo()   — { group, offset } for the camera's first-person 'cab' mode
//   defaultYaw / defaultPitch — where to point the camera when you lie down
//   bind(train, stops) / unbind() — follow a train + its station stop list
//   update(dt)  — scroll the window scenery + refresh the stop display
import * as THREE from 'three';
import { wrap } from './util.js';

const HIDDEN = new THREE.Vector3(20000, 0, 20000);   // way past the playable world
const _v = new THREE.Vector3();

// quick lit material (responds to the room lamp + sun)
const lit = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
// unlit material for the world outside the window (always bright daylight)
const flat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, fog: false, ...opts });
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export function buildSleeperBerth(scene, { announce } = {}) {
  const group = new THREE.Group();
  group.position.copy(HIDDEN);
  scene.add(group);

  // ----- the room shell (3.0w × 6.0long × 2.6tall, window on the +X wall) -----
  const W = 1.5, LEN = 3.0, H = 2.6;       // interior half-extents / height
  const panel = lit(0x6e4a30);             // warm walnut paneling
  const trim = lit(0x8a5a36);
  const ceilM = lit(0xe9dcc2);
  const floorM = lit(0x4a3522);
  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    group.add(m); return m;
  };
  add(box(2 * W, 0.1, 2 * LEN), floorM, 0, 0, 0);                 // floor
  add(box(2 * W, 0.1, 2 * LEN), ceilM, 0, H, 0);                  // ceiling
  add(box(0.12, H, 2 * LEN), panel, -W, H / 2, 0);               // -X wall (behind you)
  add(box(2 * W, H, 0.12), panel, 0, H / 2, -LEN);              // -Z wall (head)
  add(box(2 * W, H, 0.12), panel, 0, H / 2, LEN);              // +Z wall (foot)
  // the +X "window wall" is built around a big opening (y 0.7..2.05, z ±1.7)
  add(box(0.12, 0.7, 2 * LEN), panel, W, 0.35, 0);             // sill
  add(box(0.12, 0.6, 2 * LEN), panel, W, 2.3, 0);             // header
  add(box(0.12, 1.35, 0.65), panel, W, 1.37, LEN - 0.32);     // post (foot side)
  add(box(0.12, 1.35, 0.65), panel, W, 1.37, -LEN + 0.32);    // post (head side)
  add(box(0.16, 0.14, 3.5), trim, W - 0.02, 0.72, 0);         // window trims
  add(box(0.16, 0.14, 3.5), trim, W - 0.02, 2.02, 0);
  // a faint pane so it still feels like glass — replaced by the live view below
  const rt = new THREE.WebGLRenderTarget(768, 320);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const livePane = new THREE.Mesh(
    box(0.05, 1.32, 4.55),
    new THREE.MeshBasicMaterial({ map: rt.texture }),
  );
  livePane.position.set(W - 0.03, 1.36, 0);
  group.add(livePane);
  const portalCam = new THREE.PerspectiveCamera(48, 768 / 320, 0.35, 2800);
  const _eye = new THREE.Vector3();
  const _aim = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  let driveLine = '';

  // ----- the bed, tucked under the window, head toward -Z -----
  add(box(1.05, 0.45, 2 * LEN - 0.3), lit(0x4a3522), 0.92, 0.27, 0);     // bunk frame
  add(box(0.98, 0.18, 2 * LEN - 0.4), lit(0xded6c4), 0.92, 0.55, 0);     // mattress
  add(box(0.98, 0.12, 2.0), lit(0x9e2b30), 0.92, 0.65, 0.4);            // red blanket
  add(box(0.8, 0.16, 0.55), lit(0xf3eee0), 0.92, 0.66, -LEN + 0.55);    // pillow
  // a lone-star throw pillow, because Texas
  add(box(0.42, 0.42, 0.12), lit(0x12326b), 0.95, 0.78, -LEN + 0.5, 0.2);
  star(group, 1.18, 0.82, -LEN + 0.5, 0.16, 0xf2c12e, -Math.PI / 2);

  // ----- cozy details -----
  add(box(0.5, 0.5, 0.5), lit(0x5a3c26), -W + 0.35, 0.25, -LEN + 0.45);  // nightstand
  const lampShade = add(new THREE.CylinderGeometry(0.16, 0.22, 0.22, 12),
    new THREE.MeshLambertMaterial({ color: 0xffe6b0, emissive: 0xffca70, emissiveIntensity: 0.9 }),
    -W + 0.35, 0.72, -LEN + 0.45);
  add(box(0.04, 0.3, 0.04), lit(0x2a2a2e), -W + 0.35, 0.55, -LEN + 0.45);  // lamp stem
  add(box(1.4, 0.04, 1.1), lit(0x7a2f33), 0, 0.06, 0.2);                  // rug
  // a framed "TEXAS EAGLE" plaque on the head wall
  add(box(1.3, 0.5, 0.04), lit(0x222024), 0, 1.8, -LEN + 0.07);
  add(box(1.18, 0.38, 0.05), flat(0x0a2a5c), 0, 1.8, -LEN + 0.09);
  star(group, -0.42, 1.8, -LEN + 0.12, 0.13, 0xf2c12e);

  // warm lamp so the cabin stays cozy even at night
  const lamp = new THREE.PointLight(0xffd6a0, 1.25, 11, 2);
  lamp.position.set(-W + 0.35, 1.2, -LEN + 0.45);
  group.add(lamp);

  // ----- the world outside the window: parallax scenery that scrolls by -----
  // Everything lives at +X (beyond the window) and slides along Z with the
  // train's speed. Three depth layers + a static sky/ground backdrop.
  const ZH = 48;                              // half-length of the unused belt
  // a sprinkle of stars on the sky (kept off — the window shows the real world)
  const stars = [];
  for (let i = 0; i < 46; i++) {
    const sg = new THREE.Mesh(box(0.05, 0.4 + (i % 3) * 0.2, 0.4 + (i % 3) * 0.2),
      flat(0xffffff, { transparent: true, opacity: 0 }));
    sg.position.set(69.4, 16 + (i * 7 % 26), -ZH + (i * 13.7 % (2 * ZH)));
    group.add(sg); stars.push(sg.material);
  }

  const layers = [];
  const makeLayer = (count, factor, build) => {
    const els = [];
    for (let i = 0; i < count; i++) {
      const z = -ZH + (i + 0.5) * (2 * ZH / count);
      const el = build(i);
      el.position.z = z;
      group.add(el);
      el.visible = false;
      els.push(el);
    }
    layers.push({ els, factor });
  };
  // far mesas — big flat-topped buttes in dusty red, drift slowly
  makeLayer(7, 0.13, (i) => {
    const g = new THREE.Group();
    const h = 6 + (i % 3) * 2.5, w = 7 + (i % 2) * 4;
    g.add(meshAt(box(w, h, w * 0.8), flat(i % 2 ? 0xb06a44 : 0x9c5a3a), 0, h / 2, 0));
    g.add(meshAt(box(w * 0.7, 1.0, w * 0.55), flat(0xc98a5a), 0, h + 0.4, 0));
    g.position.x = 52;
    return g;
  });
  // mid hills — rolling green-tan ridges
  makeLayer(11, 0.42, (i) => {
    const h = 2.2 + (i % 4) * 1.1, w = 6 + (i % 3) * 2;
    const m = meshAt(box(w, h, 5), flat(i % 2 ? 0x7e8a4a : 0x8f9a55), 0, h / 2, 0);
    m.position.x = 24;
    return m;
  });
  // near foreground — telephone poles, saguaros & fence posts whip past fast
  makeLayer(22, 1.0, (i) => {
    const g = new THREE.Group();
    const kind = i % 3;
    if (kind === 0) {                                   // telephone pole
      g.add(meshAt(box(0.18, 5.2, 0.18), flat(0x5a4126), 0, 2.6, 0));
      g.add(meshAt(box(0.18, 0.16, 1.6), flat(0x4a3520), 0, 4.7, 0));
    } else if (kind === 1) {                            // saguaro cactus
      g.add(meshAt(box(0.45, 3.0, 0.45), flat(0x3f7a3a), 0, 1.5, 0));
      g.add(meshAt(box(0.3, 1.0, 0.3), flat(0x3f7a3a), 0.45, 2.1, 0));
      g.add(meshAt(box(0.3, 0.9, 0.3), flat(0x3f7a3a), -0.45, 1.8, 0));
    } else {                                            // fence + scrub
      g.add(meshAt(box(0.12, 1.1, 0.12), flat(0x6e5236), 0, 0.55, 0));
      g.add(meshAt(box(0.7, 0.5, 0.7), flat(0x6f7a3e), 0.6, 0.3, 0.4));
    }
    g.position.x = 4.5;
    return g;
  });

  // a small "next stop" card in the corner of the window
  const canvas = document.createElement('canvas');
  canvas.width = 384; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  const screen = new THREE.Mesh(box(0.92, 0.30, 0.03),
    new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.set(W - 0.14, 1.82, 1.55);
  screen.rotation.y = -Math.PI / 2;
  group.add(screen);

  // camera anchor: where your head rests on the pillow
  const camAnchor = new THREE.Object3D();
  camAnchor.position.set(0.95, 1.02, -LEN + 0.75);
  group.add(camAnchor);
  const eyeOffset = new THREE.Vector3(0, 0, 0);
  group.updateMatrixWorld(true);

  // ----- runtime state -----
  let bound = null;        // the Train we're following
  let viewCar = null;      // the sleeper the window looks out of
  let stops = null;        // [{ name, s }]
  let screenT = 0, lastArrival = null;

  function drawScreen() {
    const W2 = canvas.width, H2 = canvas.height;
    ctx.fillStyle = '#0c1424'; ctx.fillRect(0, 0, W2, H2);
    ctx.fillStyle = '#f2c12e'; ctx.fillRect(0, 0, 8, H2);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#9fd8f0'; ctx.font = 'bold 22px monospace';
    ctx.fillText('NEXT', 24, 36);
    let name = 'the line';
    if (bound && stops && stops.length) {
      const L = bound.track.L, sFront = bound.sFront;
      const ranked = stops.map(st => ({ st, d: wrap(st.s - sFront, L) })).sort((a, b) => a.d - b.d);
      const next = ranked[0];
      name = next.st.name;
      if (announce && next.d < 60 && lastArrival !== next.st.name) {
        lastArrival = next.st.name;
        announce(next.st.name);
      }
      if (next.d > 140) lastArrival = null;
    }
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px monospace';
    ctx.fillText(name.slice(0, 16), 24, 78);
    if (driveLine) {
      ctx.fillStyle = '#f2c12e'; ctx.font = 'bold 18px monospace';
      ctx.fillText(driveLine.slice(0, 28), 24, 112);
    }
    tex.needsUpdate = true;
  }
  drawScreen();

  return {
    group,
    cabInfo: () => ({ group: camAnchor, offset: eyeOffset }),
    defaultYaw: -Math.PI / 2,        // face out the window (+X)
    defaultPitch: 0.05,
    bind(train, stopList, car) {
      bound = train;
      viewCar = car || (train && train.cars.find((c) => c.sleeper)) || null;
      stops = stopList;
      lastArrival = null;
      screenT = 0;
      drawScreen();
    },
    unbind() { bound = null; viewCar = null; stops = null; driveLine = ''; },
    setStatus(line) { driveLine = line || ''; },
    renderView(renderer, scene) {
      if (!bound) return;
      if (viewCar) {
        const g = viewCar.group;
        g.updateWorldMatrix(true, false);
        const bz = viewCar.berthZ || 0;
        _eye.set(1.7, 4.35, bz).applyMatrix4(g.matrixWorld);
        _aim.set(36, 3.2, bz).applyMatrix4(g.matrixWorld);
        portalCam.fov = 48;
      } else {
        // driving: the same window, but it looks ahead from the engine
        // so you see the track in front and the land to both sides
        const g = bound.loco.group;
        g.updateWorldMatrix(true, false);
        const cab = bound.loco.cabPos;
        if (cab) _eye.set(cab.x, cab.y, cab.z);
        else _eye.set(0, 3.2, 0.4);
        _eye.applyMatrix4(g.matrixWorld);
        bound.track.tanAt(bound.sFront, _fwd);
        const dir = (bound.reverse || bound.v < -0.05) ? -1 : 1;
        _aim.set(_eye.x + _fwd.x * 55 * dir, _eye.y + 1.4, _eye.z + _fwd.z * 55 * dir);
        portalCam.fov = 68;
      }
      portalCam.aspect = 768 / 320;
      portalCam.updateProjectionMatrix();
      portalCam.position.copy(_eye);
      portalCam.up.set(0, 1, 0);
      portalCam.lookAt(_aim);
      group.visible = false;
      const shadows = renderer.shadowMap.enabled;
      renderer.shadowMap.enabled = false;
      renderer.setRenderTarget(rt);
      renderer.render(scene, portalCam);
      renderer.setRenderTarget(null);
      renderer.shadowMap.enabled = shadows;
      group.visible = true;
    },
    update(dt) {
      screenT -= dt;
      if (screenT <= 0) { screenT = 0.4; drawScreen(); }
    },
  };
}

// a flat 5-point star (lone star) lying in the XY plane, facing +Z by default
function star(parent, x, y, z, r, color, ry = 0) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 ? r * 0.45 : r;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(px, py); else shape.lineTo(px, py);
  }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shape),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = ry;
  parent.add(m); return m;
}

function meshAt(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
