// vegas.js — Las Vegas strip, a watch-only Grand Prix, and the Neon Limited
import * as THREE from 'three';
import { buildFUnitIn, buildCoachIn, buildChiefObservation } from './superchief.js';
import { addRealBogie } from './gfx/trainkit.js';
import { mergeParts, PART_MAT } from './util.js';
import { buildF1Car } from './gfx/f1car.js';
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

function addBogie(group, wheels, z, wheelR = 0.42, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

export function buildVegasLoco() {
  // a real streamlined cab unit in show-night black with a gold band, and two pink light strips
  const car = buildFUnitIn({ body: 0x16161b, accent: GOLD, number: '777' });
  const parts = [];
  for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.07, 8.6), color: PINK, x: s * 1.375, y: 2.3, z: -1.6 });
  car.group.add(bodyMesh(parts));
  return car;
}

export function buildVegasCoach() {
  return buildCoachIn({ body: 0x1a1a20, stripe: PINK, roof: 0x2a2a32 });   // a real streamlined coach, black with the pink band
}

// the same grand prix car as everywhere else (gfx/f1car.js), in ten of the game's own paint jobs
const VEGAS_PAINT = [[0xb8121c, 0xf2f2f2, 0], [0x16224f, 0xe63b2e, 2], [0xff7a00, 0x1a1a1c, 1], [0x2a5bd7, 0xf2f2f2, 2], [0xb9bfc7, 0x00a19b, 1],
  [0x0b5e45, 0xc9d400, 0], [0x161616, 0xffd400, 0], [0xe0409a, 0x1a1a1c, 1], [0xf2f2f2, 0xbf0a30, 2], [0x5a2f8f, 0xf0f0f0, 1]];
function makeF1(i) {
  const [base, accent, style] = VEGAS_PAINT[i % VEGAS_PAINT.length];
  return buildF1Car({ base, accent, style, number: [16, 1, 4, 23, 44, 14, 27, 10, 31, 77][i % 10], wheels: [0xe8322b, 0xf2c12e, 0xffffff][i % 3] });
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
    const mesh = makeF1(i);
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
