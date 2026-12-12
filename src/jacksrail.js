// jacksrail.js — Jack's 1/8 scale railway at the Sky Mansion. (Not jackrail.js: that is the little railway at
// Jack's Mansion on the Durango & Silverton.)
// A closed loop: round the Sky Mansion, 2.1 km south-east to Jack's Airport, round the whole field, and back.
// The real trains are shrunk to 1/8 so you sit on them.
//
// The Sky Mansion stands inside a ring of full-size railway, so both runs to the airport have to get across it.
// They go OVER, on a girder bridge each: the little line climbs at 4 % to 6.5 m above the big rails and comes
// down again. It used to cross them on the level at two places with nothing there. The line's heights are also
// evened out so no step is steeper than 5 % (one was 44 %).
import * as THREE from 'three';
import { TrackTable } from './track.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, railsNear } from './world.js';
import { JACKS_AIRPORT_AT } from './route.js';
import { buildDaylightLoco, buildDaylightTender, buildDaylightCoach } from './stock5.js';
import { buildAiroCar } from './stock.js';
import { buildCharger } from './charger.js';
import { buildGenesis } from './genesis.js';
import { buildSuperliner } from './superliner.js';
import { buildOreLoco } from './stock2.js';

const SCALE = 1 / 8;
const MX = -3950, MZ = -1720;
const AX = JACKS_AIRPORT_AT.x, AZ = JACKS_AIRPORT_AT.z;
const RM = 130, RA = 216;   // (RA was 200: the back wall of the airport hangar stands at exactly 200 m, and the line ran along inside it)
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

function platform(scene, x, z, title, yaw = 0) {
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
  g.rotation.y = yaw;
  scene.add(g);
  addWalkable(x, z, yaw, 1.6, 4, y + 0.36);
}

const CLEAR = 6.5;          // little rails this far above the big rails on a bridge (a full-size train is 4.7 m tall)
const RAMP = 0.04;         // the climb up to a bridge
const MAX_GRADE = 0.05;    // nowhere steeper than this
const STEP = 10;           // metres between the points the line is laid through

export function buildJacksRailway(scene) {
  // ---- the route on the map: a circle round each end, joined by two straight runs ----
  const d = Math.hypot(AX - MX, AZ - MZ), ux = (AX - MX) / d, uz = (AZ - MZ) / d, px = -uz, pz = ux;   // u: mansion to airport, p: to its left
  const th = Math.atan2(uz, ux);
  const raw = chain([
    arc(MX, MZ, RM, th + Math.PI / 2, th + Math.PI * 1.5, 26),                    // round the back of the mansion
    line(MX - px * RM, MZ - pz * RM, AX - px * RA, AZ - pz * RA, STEP),           // out
    arc(AX, AZ, RA, th - Math.PI / 2, th + Math.PI / 2, 40),                      // round the far side of the field
    line(AX + px * RA, AZ + pz * RA, MX + px * RM, MZ + pz * RM, STEP),           // home
  ]);
  if (raw.length > 2) {
    const a = raw[0], b = raw[raw.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3) raw.pop();
  }
  const n = raw.length;
  const dist = (i, j) => Math.hypot(raw[i][0] - raw[j][0], raw[i][1] - raw[j][1]);

  // ---- heights: the land, a bridge over every full-size line, then no step steeper than MAX_GRADE ----
  const y = raw.map(([x, z]) => heightAt(x, z) + 0.35);
  const bridges = [];
  for (let i = 0; i < n; i++) {
    let hit = null;
    for (const r of railsNear(raw[i][0], raw[i][1], STEP * 0.75)) if (!hit || r.d < hit.d) hit = r;
    if (!hit) continue;
    const last = bridges[bridges.length - 1];
    if (last && i - last.i < 8) { if (hit.d < last.d) { last.i = i; last.d = hit.d; last.railY = hit.y; } continue; }
    bridges.push({ i, d: hit.d, railY: hit.y });
  }
  for (const br of bridges) {                                                    // lift the line over: level for 20 m each side, then the ramps
    const top = br.railY + CLEAR;
    for (let k = -Math.ceil(240 / STEP); k <= Math.ceil(240 / STEP); k++) {
      const i = ((br.i + k) % n + n) % n, away = Math.max(0, Math.abs(k) * STEP - 20);
      y[i] = Math.max(y[i], top - away * RAMP);
    }
  }
  for (let pass = 0; pass < 3; pass++) {                                         // fill the dips until every step is gentle (twice round the loop)
    for (let k = 0; k < 2 * n; k++) { const i = k % n, j = (i + n - 1) % n; y[i] = Math.max(y[i], y[j] - MAX_GRADE * dist(i, j)); }
    for (let k = 2 * n; k > 0; k--) { const i = k % n, j = (i + 1) % n; y[i] = Math.max(y[i], y[j] - MAX_GRADE * dist(i, j)); }
  }
  const points = raw.map(([x, z], i) => [x, y[i], z]);
  const table = new TrackTable(points, 8192);
  const rails = new THREE.Group();
  const g = SCALE;
  rails.add(ribbon(table, 0, 1.75 * g, -0.05, 0.08, 0x6b5336));
  rails.add(ribbon(table, -0.45 * g, 0.07 * g, 0.02, 0.04, 0x8a8a92));
  rails.add(ribbon(table, 0.45 * g, 0.07 * g, 0.02, 0.04, 0x8a8a92));
  scene.add(rails);

  // ---- the bridges: a plate-girder deck 44 m long on two concrete piers, clear of the big track's bed ----
  const parts = [];
  for (const br of bridges) {
    const [bx, bz] = raw[br.i], j = (br.i + 1) % n, len = dist(br.i, j) || 1;
    const tx = (raw[j][0] - bx) / len, tz = (raw[j][1] - bz) / len, yaw = Math.atan2(tx, tz);
    const deckY = y[br.i] - 0.06, baseY = br.railY - 0.9;
    const put = (geo, color, along, across, yy) => parts.push({ geo, color, x: bx + tx * along + tz * across, y: yy, z: bz + tz * along - tx * across, ry: yaw });
    put(B(1.5, 0.12, 44), 0x4b4f55, 0, 0, deckY - 0.06);                          // deck plate
    for (const s of [-1, 1]) {
      put(B(0.14, 0.9, 44), 0x2f4a3a, 0, s * 0.82, deckY - 0.45);                 // plate girders, railway green
      put(B(0.05, 0.05, 44), 0x2a2e33, 0, s * 0.82, deckY + 0.95);                // handrail
      for (let a = -21; a <= 21; a += 3) put(B(0.05, 0.95, 0.05), 0x2a2e33, a, s * 0.82, deckY + 0.47);
      for (let a = -20; a <= 20; a += 4) put(B(0.03, 0.8, 0.2), 0x243a2d, a, s * 0.9, deckY - 0.45);   // stiffeners on the girders
    }
    for (const a of [-11, 11]) {                                                  // piers, 11 m either side of the big track
      const h = deckY - 0.9 - baseY;
      put(B(1.9, h, 1.1), 0xb9b6ae, a, 0, baseY + h / 2);
      put(B(2.3, 0.3, 1.5), 0xa9a69e, a, 0, deckY - 1.05);
    }
  }
  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }

  // platforms on the outside of each end circle, lying along the track there
  const endYaw = Math.atan2(px, pz);
  platform(scene, MX - ux * (RM + 4), MZ - uz * (RM + 4), "JACK'S RAILWAY", endYaw);
  platform(scene, AX + ux * (RA + 4), AZ + uz * (RA + 4), "JACK'S AIRPORT", endYaw);

  let steepest = 0, lowestOver = Infinity;
  for (let i = 0; i < n; i++) steepest = Math.max(steepest, Math.abs(y[(i + 1) % n] - y[i]) / (dist(i, (i + 1) % n) || 1));
  for (const br of bridges) lowestOver = Math.min(lowestOver, y[br.i] - br.railY);
  const report = { length: Math.round(table.L), bridges: bridges.map((br) => ({ x: Math.round(raw[br.i][0]), z: Math.round(raw[br.i][1]), over: +(y[br.i] - br.railY).toFixed(1) })), steepest: +steepest.toFixed(3), lowestOver: +lowestOver.toFixed(1) };

  function spawn(placeConsist) {
    const opts = { maxAccel: 0.9, maxBrake: 1.8, maxSpeed: 11, couplerGap: 0.1 };
    const jobs = [
      { name: 'Daylight Special', cars: () => [buildDaylightLoco(), buildDaylightTender(), buildDaylightCoach()].map(shrinkCar), at: [MX - ux * RM, MZ - uz * RM] },
      { name: 'Siemens Charger', cars: () => [buildCharger(), buildAiroCar()].map(shrinkCar), at: [AX + px * RA, AZ + pz * RA] },
      { name: 'National Passenger Superliner', cars: () => [buildGenesis(), buildSuperliner()].map(shrinkCar), at: [AX + ux * RA, AZ + uz * RA] },
      { name: 'Shunter', cars: () => [buildOreLoco(), flatbed(), flatbed(), flatbed()].map(shrinkCar), at: [AX - px * RA, AZ - pz * RA] },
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
  return { table, spawn, report };
}
