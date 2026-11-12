// jacksrail.js — Jack's 1/8 scale railway.
// A closed loop from the mansion, a mile north to Jack's Airport, around the
// whole field, and back. The real trains are shrunk to 1/8 so you sit on them.
import * as THREE from 'three';
import { TrackTable } from './track.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable } from './world.js';
import { buildDaylightLoco, buildDaylightTender, buildDaylightCoach } from './stock5.js';
import { buildAiroCar } from './stock.js';
import { buildCharger } from './charger.js';
import { buildGenesis } from './genesis.js';
import { buildSuperliner } from './superliner.js';
import { buildOreLoco } from './stock2.js';

const SCALE = 1 / 8;
const MX = -3950, MZ = -1720;
const AX = -3950, AZ = -3329;
const RM = 130, RA = 200;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function arc(cx, cz, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * (i / n);
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return out;
}
function line(x0, z0, x1, z1, step) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push([x0 + (x1 - x0) * t, z0 + (z1 - z0) * t]);
  }
  return out;
}
function chain(parts) {
  const pts = [];
  for (const part of parts) {
    for (const p of part) {
      const last = pts[pts.length - 1];
      if (last && Math.hypot(last[0] - p[0], last[1] - p[1]) < 2) continue;
      pts.push(p);
    }
  }
  return pts;
}

function ribbon(track, lateral, halfW, yTop, depth, color) {
  const step = 1.6;
  const n = Math.max(2, Math.round(track.L / step));
  const rings = n + 1;
  const verts = new Float32Array(rings * 4 * 3);
  const right = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const tan = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * track.L;
    track.posAt(s, pos);
    track.tanAt(s, tan);
    right.set(tan.z, 0, -tan.x);
    const rl = Math.hypot(right.x, right.z) || 1;
    right.multiplyScalar(1 / rl);
    const cx = pos.x + right.x * lateral, cz = pos.z + right.z * lateral;
    const yT = pos.y + yTop, yB = yT - depth;
    const o = i * 12;
    verts[o] = cx - right.x * halfW; verts[o + 1] = yT; verts[o + 2] = cz - right.z * halfW;
    verts[o + 3] = cx + right.x * halfW; verts[o + 4] = yT; verts[o + 5] = cz + right.z * halfW;
    verts[o + 6] = cx - right.x * halfW; verts[o + 7] = yB; verts[o + 8] = cz - right.z * halfW;
    verts[o + 9] = cx + right.x * halfW; verts[o + 10] = yB; verts[o + 11] = cz + right.z * halfW;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 4, b = (i + 1) * 4;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
    idx.push(a + 2, b + 2, a, b + 2, b, a);
    idx.push(a + 1, b + 1, a + 3, b + 1, b + 3, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  mesh.receiveShadow = true;
  return mesh;
}

function shrinkCar(car) {
  const inner = new THREE.Group();
  while (car.group.children.length) inner.add(car.group.children[0]);
  inner.scale.setScalar(SCALE);
  car.group.add(inner);
  car.length *= SCALE;
  car.bogieSpacing *= SCALE;
  car.topY = (car.topY || 3.5) * SCALE;
  if (car.cabPos) car.cabPos.multiplyScalar(SCALE);
  if (car.stack) car.stack.multiplyScalar(SCALE);
  if (car.wheels) for (const w of car.wheels) if (w.r) w.r *= SCALE;
  delete car.interior;
  car.seat = { x: 0, y: car.topY, z: 0 };
  car.mini = true;
  return car;
}

function flatbed() {
  const group = new THREE.Group();
  const wheels = [];
  const deck = new THREE.Mesh(mergeParts([
    { geo: B(2.5, 0.28, 11.2), color: 0x2a2a2e, y: 1.05 },
    { geo: B(2.35, 0.16, 10.6), color: 0x8a5a32, y: 1.26 },
    { geo: B(0.18, 0.28, 10.6), color: 0x6e4a2f, x: 1.15, y: 1.42 },
    { geo: B(0.18, 0.28, 10.6), color: 0x6e4a2f, x: -1.15, y: 1.42 },
    { geo: B(2.2, 0.45, 0.28), color: 0x3a3a3e, y: 1.15, z: 5.45 },
    { geo: B(2.2, 0.45, 0.28), color: 0x3a3a3e, y: 1.15, z: -5.45 },
  ]), PART_MAT);
  deck.castShadow = true;
  group.add(deck);
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const mat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d });
  for (const z of [-3.2, 3.2]) {
    for (const x of [-0.85, 0.85]) {
      const w = new THREE.Mesh(wheelGeo, mat);
      w.position.set(x, 0.38, z);
      group.add(w);
      wheels.push({ mesh: w, r: 0.38 });
    }
  }
  return { group, wheels, length: 12, bogieSpacing: 6.4, topY: 1.6 };
}

function platform(scene, x, z, title) {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(mergeParts([
    { geo: B(3.2, 0.28, 8), color: 0x8a5a32, y: 0.2 },
    { geo: B(0.18, 0.7, 8), color: 0x6e4a2f, x: -1.45, y: 0.5 },
    { geo: B(0.18, 0.7, 8), color: 0x6e4a2f, x: 1.45, y: 0.5 },
  ]), PART_MAT);
  g.add(deck);
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f4d7a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f0e6c8';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#f0e6c8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText(title, 256, 80);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(B(2.4, 0.7, 0.08), new THREE.MeshLambertMaterial({ map: tex }));
  board.position.set(0, 1.7, -3.2);
  g.add(board);
  const post = new THREE.Mesh(B(0.12, 1.5, 0.12), new THREE.MeshLambertMaterial({ color: 0x5b4632 }));
  post.position.set(0, 1.05, -3.2);
  g.add(post);
  const y = heightAt(x, z);
  g.position.set(x, y, z);
  scene.add(g);
  addWalkable(x, z, 0, 1.6, 4, y + 0.36);
}

export function buildJacksRailway(scene) {
  const west0 = [MX - RM, MZ];
  const west1 = [AX - RA, AZ];
  const east1 = [AX + RA, AZ];
  const east0 = [MX + RM, MZ];
  const raw = chain([
    arc(MX, MZ, RM, 0, Math.PI, 14),
    line(west0[0], west0[1], west1[0], west1[1], 90),
    arc(AX, AZ, RA, Math.PI, Math.PI * 2, 18),
    line(east1[0], east1[1], east0[0], east0[1], 90),
  ]);
  if (raw.length > 2) {
    const a = raw[0], b = raw[raw.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3) raw.pop();
  }
  const points = raw.map(([x, z]) => [x, heightAt(x, z) + 0.35, z]);
  const table = new TrackTable(points, 4096);
  const rails = new THREE.Group();
  const g = SCALE;
  rails.add(ribbon(table, 0, 1.75 * g, -0.05, 0.08, 0x6b5336));
  rails.add(ribbon(table, -0.45 * g, 0.07 * g, 0.02, 0.04, 0x8a8a92));
  rails.add(ribbon(table, 0.45 * g, 0.07 * g, 0.02, 0.04, 0x8a8a92));
  scene.add(rails);
  platform(scene, MX + 6, MZ + RM + 4, "JACK'S RAILWAY");
  platform(scene, AX + 6, AZ + RA + 4, "JACK'S AIRPORT");

  function spawn(placeConsist) {
    const opts = { maxAccel: 0.9, maxBrake: 1.8, maxSpeed: 11, couplerGap: 0.1 };
    const jobs = [
      { name: 'Daylight Special', cars: () => [buildDaylightLoco(), buildDaylightTender(), buildDaylightCoach()].map(shrinkCar), at: [MX, MZ + RM] },
      { name: 'Siemens Charger', cars: () => [buildCharger(), buildAiroCar()].map(shrinkCar), at: [AX + RA, AZ] },
      { name: 'Amtrak Superliner', cars: () => [buildGenesis(), buildSuperliner()].map(shrinkCar), at: [AX, AZ - RA] },
      { name: 'Shunter', cars: () => [buildOreLoco(), flatbed(), flatbed(), flatbed()].map(shrinkCar), at: [AX - RA, AZ] },
    ];
    for (const job of jobs) {
      const cars = job.cars();
      let len = 0;
      for (const c of cars) len += c.length + opts.couplerGap;
      const s = table.closestS(job.at[0], job.at[1]);
      const entry = placeConsist(job.name, cars, { id: 'jacks-' + job.name, name: job.name, opts }, table, s + len);
      if (!entry) continue;
      entry.garden = true;
      entry.permanent = true;
      entry.train.v = 0;
    }
  }
  return { table, spawn };
}
