// vegas.js — Las Vegas strip, a watch-only Grand Prix, and the Neon Limited
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { addNightLamp } from './nightlife.js';

const CX = -10687;
const CZ = 1523;
const PAD_Y = 10;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const Cyl = (r, h, n = 8) => new THREE.CylinderGeometry(r, r, h, n);

const BLACK = 0x141416;
const GOLD = 0xf2c12e;
const PINK = 0xff4fd8;

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

function addBogie(group, wheels, z, wheelR = 0.42) {
  group.add(bodyMesh([
    { geo: B(1.7, 0.32, 2.1), color: BLACK, y: wheelR + 0.22, z },
  ]));
  const geo = new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 10);
  geo.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d });
  for (const dz of [-0.72, 0.72]) {
    const axle = new THREE.Mesh(geo, mat);
    axle.position.set(0, wheelR, z + dz);
    axle.scale.set(3.5, 0.22, 0.22);
    group.add(axle);
    wheels.push({ mesh: axle, r: wheelR });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(geo, mat);
      w.position.set(side * 0.45, wheelR, z + dz);
      group.add(w);
      wheels.push({ mesh: w, r: wheelR });
      const flange = new THREE.Mesh(geo, mat);
      flange.position.set(side * 0.30, wheelR, z + dz);
      flange.scale.set(0.38, 1.16, 1.16);
      group.add(flange);
      wheels.push({ mesh: flange, r: wheelR });
    }
  }
}

export function buildVegasLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.42, 12.6), color: BLACK, y: 1.0 },
    { geo: B(2.64, 0.16, 12.62), color: GOLD, y: 0.78 },
    { geo: B(2.45, 2.15, 7.8), color: 0x1c1c22, y: 2.3, z: -1.3 },
    { geo: B(2.5, 0.2, 7.8), color: GOLD, y: 2.05, z: -1.3 },
    { geo: B(2.5, 0.12, 7.8), color: PINK, y: 2.55, z: -1.3 },
    { geo: B(2.35, 2.05, 2.15), color: 0x101014, y: 2.45, z: 3.35 },
    { geo: B(2.05, 0.62, 0.12), color: PINK, y: 3.15, z: 4.4 },
    { geo: B(1.5, 0.22, 0.14), color: 0xfff6cc, y: 1.65, z: 6.2 },
    { geo: B(1.7, 1.15, 1.5), color: GOLD, y: 1.85, z: 5.35 },
    { geo: B(1.15, 0.28, 1.4), color: GOLD, y: 3.62, z: -2.6 },
    { geo: Cyl(0.16, 0.55), color: PINK, y: 3.85, z: 0.2 },
    { geo: B(1.5, 0.7, 2.6), color: BLACK, y: 0.55, z: -0.4 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2);
  addBogie(group, wheels, -4.2);
  return {
    group, wheels, length: 13, bogieSpacing: 8.4, topY: 4.1,
    stack: new THREE.Vector3(0, 4.05, 0.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, 3.2),
  };
}

export function buildVegasCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.4, 13.4), color: BLACK, y: 1.0 },
    { geo: B(2.74, 0.14, 13.42), color: GOLD, y: 0.8 },
    { geo: B(2.55, 2.5, 12.6), color: 0x1a1a20, y: 2.55 },
    { geo: B(2.6, 0.16, 12.6), color: GOLD, y: 2.15 },
    { geo: B(2.6, 0.55, 12.2), color: PINK, y: 3.15 },
    { geo: B(2.4, 0.2, 12.4), color: 0x2a2a32, y: 3.9 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.6);
  addBogie(group, wheels, -4.6);
  return {
    group, wheels, length: 14, bogieSpacing: 9.2, topY: 4.2,
    seat: { x: 0.9, y: 1.3, z: 2 },
  };
}

function makeF1(color) {
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.15, 0.22, 3.5), color, y: 0.42 },
    { geo: B(0.55, 0.28, 0.9), color: 0x1a1a1e, y: 0.68, z: -0.15 },
    { geo: B(0.7, 0.1, 1.15), color, y: 0.52, z: 1.45 },
    { geo: B(1.35, 0.05, 0.28), color: 0x222226, y: 0.4, z: 1.95 },
    { geo: B(0.55, 0.08, 0.45), color: 0x222226, y: 0.78, z: -1.55 },
    { geo: B(1.45, 0.05, 0.22), color, y: 0.98, z: -1.55 },
    { geo: B(0.28, 0.16, 0.08), color: 0xf7f7f7, y: 0.62, z: 0.35 },
  ];
  group.add(bodyMesh(parts));
  const geo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 8);
  geo.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: 0x161618 });
  const wheels = [];
  for (const [x, z] of [[0.72, 1.05], [-0.72, 1.05], [0.78, -1.15], [-0.78, -1.15]]) {
    const w = new THREE.Mesh(geo, mat);
    w.position.set(x, 0.3, z);
    group.add(w);
    wheels.push(w);
  }
  group.userData.wheels = wheels;
  return group;
}

function ribbonGeo(curve, halfW, y) {
  const N = 96;
  const pos = new Float32Array((N + 1) * 6);
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const p = curve.getPointAt(i / N);
    const t = curve.getTangentAt(i / N);
    let nx = -t.z, nz = t.x;
    const len = Math.hypot(nx, nz) || 1;
    nx = (nx / len) * halfW;
    nz = (nz / len) * halfW;
    const o = i * 6;
    pos[o] = p.x - nx; pos[o + 1] = y; pos[o + 2] = p.z - nz;
    pos[o + 3] = p.x + nx; pos[o + 4] = y; pos[o + 5] = p.z + nz;
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildVegas(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Pacific — a strip of sea west of the coast. The beach rail stays dry.
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 11200),
    new THREE.MeshLambertMaterial({ color: 0x1d6ea5 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-15640, -0.55, 400);
  scene.add(sea);

  const locals = [
    [110, 28], [78, 62], [10, 58], [-70, 48], [-112, 18],
    [-96, -28], [-40, -60], [36, -62], [96, -24],
  ];
  const curve = new THREE.CatmullRomCurve3(
    locals.map(([x, z]) => new THREE.Vector3(CX + x, PAD_Y, CZ + z)),
    true, 'centripetal', 0.5,
  );
  curve.arcLengthDivisions = 240;
  const lap = curve.getLength();

  const asphalt = new THREE.Mesh(
    ribbonGeo(curve, 9, PAD_Y + 0.06),
    new THREE.MeshLambertMaterial({ color: 0x2a2e34 }),
  );
  asphalt.receiveShadow = true;
  group.add(asphalt);

  const bars = [];
  const posts = 48;
  for (let i = 0; i < posts; i++) {
    const p = curve.getPointAt(i / posts);
    const t = curve.getTangentAt(i / posts);
    let nx = -t.z, nz = t.x;
    const len = Math.hypot(nx, nz) || 1;
    nx /= len; nz /= len;
    for (const side of [-1, 1]) {
      bars.push({
        geo: B(0.45, 0.7, 3.2),
        color: i % 2 ? 0xf2f2f2 : 0xd23b2a,
        x: p.x + nx * side * 10.2,
        y: PAD_Y + 0.55,
        z: p.z + nz * side * 10.2,
        ry: Math.atan2(t.x, t.z),
      });
    }
  }
  const fence = new THREE.Mesh(mergeParts(bars), PART_MAT);
  group.add(fence);

  // start gantry on the east straight
  const gantryP = curve.getPointAt(0);
  group.add(bodyMesh([
    { geo: B(0.4, 6, 0.4), color: 0x222228, x: gantryP.x - 8, y: PAD_Y + 3, z: gantryP.z },
    { geo: B(0.4, 6, 0.4), color: 0x222228, x: gantryP.x + 8, y: PAD_Y + 3, z: gantryP.z },
    { geo: B(18, 0.45, 0.8), color: GOLD, x: gantryP.x, y: PAD_Y + 6.1, z: gantryP.z },
    { geo: B(16, 0.22, 0.5), color: PINK, x: gantryP.x, y: PAD_Y + 6.4, z: gantryP.z },
  ]));

  const towers = [
    { x: -16, z: 6, w: 12, d: 12, h: 46, c: PINK },
    { x: 18, z: -4, w: 14, d: 12, h: 58, c: GOLD },
    { x: 0, z: 16, w: 11, d: 11, h: 34, c: 0x3d7dff },
    { x: -6, z: -14, w: 10, d: 13, h: 42, c: 0xff5a3c },
    { x: 22, z: 14, w: 9, d: 9, h: 26, c: 0xb44dff },
  ];
  for (const tw of towers) {
    const x = CX + tw.x, z = CZ + tw.z;
    group.add(bodyMesh([
      { geo: B(tw.w, tw.h, tw.d), color: 0x1a1420, x, y: PAD_Y + tw.h / 2, z },
      { geo: B(tw.w + 0.3, 0.35, tw.d + 0.3), color: tw.c, x, y: PAD_Y + tw.h * 0.72, z },
      { geo: B(tw.w + 0.2, 0.22, tw.d + 0.2), color: tw.c, x, y: PAD_Y + tw.h * 0.45, z },
      { geo: B(tw.w * 0.7, 1.2, tw.d * 0.7), color: tw.c, x, y: PAD_Y + tw.h + 0.4, z },
    ]));
    addBlocker(x, z, 0, tw.w / 2 + 0.4, tw.d / 2 + 0.4, PAD_Y + tw.h);
    addNightLamp(x, PAD_Y + tw.h + 1.2, z, tw.c, 2.4);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#140816';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f2c12e';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = '#ff4fd8';
  ctx.font = 'bold 68px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LAS VEGAS', 256, 66);
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 6.5),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }),
  );
  sign.position.set(CX, PAD_Y + 16, CZ + 8);
  sign.rotation.y = Math.PI;
  group.add(sign);

  // grandstand on the north side, away from the railroad
  const standZ = CZ - 92;
  group.add(bodyMesh([
    { geo: B(52, 0.7, 14), color: 0x3a342c, x: CX, y: PAD_Y + 0.45, z: standZ },
    { geo: B(48, 1.6, 0.5), color: 0xd23b2a, x: CX, y: PAD_Y + 1.5, z: standZ - 5 },
    { geo: B(48, 0.35, 8), color: 0x6a5a48, x: CX, y: PAD_Y + 1.15, z: standZ + 1 },
  ]));
  addWalkable(CX, standZ, 0, 24, 6.5, PAD_Y + 0.8);
  addBlocker(CX, CZ - 76, 0, 70, 0.8, PAD_Y + 2.2);

  const gate = { x: CX, z: standZ - 2 };
  const standCam = new THREE.Vector3(CX, PAD_Y + 6.5, standZ - 4);

  const colors = [
    0xd40000, 0xc8102e, 0xff8700, 0x1a3cff, 0xc8cdd4,
    0x1d7a3a, 0xf2c12e, 0xff4fd8, 0xf4f4f4, 0x102050,
  ];
  const cars = colors.map((color, i) => {
    const mesh = makeF1(color);
    group.add(mesh);
    return {
      mesh,
      s: (i / colors.length) * lap,
      speed: 32 + (i % 5) * 1.6,
      travel: i * 10,
    };
  });

  let watching = false;
  let camMode = 'chase';
  const _p = new THREE.Vector3();
  const _t = new THREE.Vector3();

  function placeCar(car) {
    const u = ((car.s % lap) + lap) % lap / lap;
    curve.getPointAt(u, _p);
    curve.getTangentAt(u, _t);
    car.mesh.position.set(_p.x, PAD_Y + 0.08, _p.z);
    car.mesh.rotation.y = Math.atan2(_t.x, _t.z);
    const spin = car.travel * 0.35;
    for (const w of car.mesh.userData.wheels) w.rotation.x = spin;
    car.x = _p.x; car.z = _p.z; car.tx = _t.x; car.tz = _t.z;
  }

  function leadCar() {
    let best = cars[0];
    for (const c of cars) if (c.travel > best.travel) best = c;
    return best;
  }

  for (const car of cars) placeCar(car);

  return {
    gate,
    get watching() { return watching; },
    startWatch() { watching = true; camMode = 'chase'; },
    stopWatch() { watching = false; },
    toggleCam() { camMode = camMode === 'chase' ? 'stand' : 'chase'; },
    update(dt, px, pz) {
      const near = watching || (px - CX) * (px - CX) + (pz - CZ) * (pz - CZ) < 3000 * 3000;
      for (const car of cars) {
        let speed = car.speed;
        for (const other of cars) {
          if (other === car) continue;
          let gap = other.s - car.s;
          if (gap < 0) gap += lap;
          if (gap < 22) speed = Math.min(speed, other.speed * 0.92);
          if (gap < 8) speed = Math.min(speed, 12);
        }
        const ds = speed * dt;
        car.s = (car.s + ds) % lap;
        car.travel += ds;
        if (near) placeCar(car);
      }
    },
    updateCamera(dt, camera, focus) {
      if (camMode === 'stand') {
        camera.position.copy(standCam);
        const lead = leadCar();
        focus.set(lead.x || CX, PAD_Y + 1, lead.z || CZ);
        camera.lookAt(focus);
        return;
      }
      const lead = leadCar();
      const tx = lead.tx || 0;
      const tz = lead.tz || 1;
      camera.position.set(
        (lead.x || CX) - tx * 16,
        PAD_Y + 5.2,
        (lead.z || CZ) - tz * 16,
      );
      focus.set(lead.x || CX, PAD_Y + 1.2, lead.z || CZ);
      camera.lookAt(focus);
    },
  };
}
