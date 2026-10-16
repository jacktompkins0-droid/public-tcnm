// wyoming.js — a new state east of the Texas coast. Devils Tower, a geyser
// that blows on a timer, a hot spring, and the Cheyenne depot. A steam train
// loops the whole thing.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';

const ROCK = 0x8d8478;
const ROCK_D = 0x5e5952;
const PINE = 0x2f6a34;
const WOOD = 0x7a5430;
const WOOD_D = 0x4e3420;
const CREAM = 0xf3ead7;
const RED = 0x9c2f2f;
const WATER = new THREE.MeshLambertMaterial({ color: 0x3ec6c0, transparent: true, opacity: 0.88 });
const STEAM = new THREE.MeshLambertMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.55, depthWrite: false });

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);

function mesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function sign(scene, x, z, yaw, text, bg, fg) {
  const y = heightAt(x, z);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshBasicMaterial({ map: tex });
  const side = new THREE.MeshLambertMaterial({ color: WOOD_D });
  const board = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.5, 0.16), [side, side, side, side, face, face]);
  board.position.set(x, y + 3.4, z);
  board.rotation.y = yaw;
  scene.add(board);
  scene.add(mesh([
    { geo: B(0.2, 3.6, 0.2), color: WOOD_D, x: x - 2.4, y: y + 1.8, z },
    { geo: B(0.2, 3.6, 0.2), color: WOOD_D, x: x + 2.4, y: y + 1.8, z },
  ]));
}

function pines(scene, spots) {
  const parts = [];
  for (const [x, z, s] of spots) {
    const y = heightAt(x, z);
    parts.push({ geo: CYL(0.28 * s, 2.2 * s, 6), color: WOOD_D, x, y: y + 1.1 * s, z });
    parts.push({ geo: new THREE.ConeGeometry(1.5 * s, 3.2 * s, 7), color: PINE, x, y: y + 3.2 * s, z });
    parts.push({ geo: new THREE.ConeGeometry(1.1 * s, 2.4 * s, 7), color: 0x3d8a42, x, y: y + 4.6 * s, z });
  }
  scene.add(mesh(parts));
}

function bison(scene, x, z, yaw) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  g.add(mesh([
    { geo: B(1.3, 1.05, 2.3), color: 0x6a4a32, y: 1.15 },
    { geo: B(0.7, 0.7, 0.7), color: 0x5a3e2a, y: 1.55, z: 1.25 },
    { geo: B(0.35, 0.45, 0.15), color: 0x3a2a1c, x: 0.28, y: 1.7, z: 1.55 },
    { geo: B(0.35, 0.45, 0.15), color: 0x3a2a1c, x: -0.28, y: 1.7, z: 1.55 },
    { geo: B(0.22, 0.7, 0.22), color: 0x4a3424, x: 0.4, y: 0.55, z: 0.75 },
    { geo: B(0.22, 0.7, 0.22), color: 0x4a3424, x: -0.4, y: 0.55, z: 0.75 },
    { geo: B(0.22, 0.7, 0.22), color: 0x4a3424, x: 0.4, y: 0.55, z: -0.75 },
    { geo: B(0.22, 0.7, 0.22), color: 0x4a3424, x: -0.4, y: 0.55, z: -0.75 },
    { geo: B(0.15, 0.7, 0.15), color: 0x3a2a1c, y: 1.5, z: -1.25, rx: 0.8 },
  ]));
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scene.add(g);
}

function buildTower(scene, x, z) {
  const y = heightAt(x, z);
  const parts = [];
  // a ring of stone columns, taller in the middle
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 7.2;
    const h = 16 + (i % 3) * 2.5;
    parts.push({
      geo: CYL(1.15, h, 6), color: i % 2 ? ROCK : ROCK_D,
      x: x + Math.cos(a) * r, y: y + h / 2, z: z + Math.sin(a) * r,
    });
  }
  parts.push({ geo: CYL(4.2, 28, 6), color: ROCK, x, y: y + 14, z });
  parts.push({ geo: CYL(3.2, 8, 6), color: ROCK_D, x, y: y + 30, z });
  parts.push({ geo: new THREE.ConeGeometry(2.2, 4, 6), color: 0xb7b2a8, x, y: y + 36, z });
  scene.add(mesh(parts));
  // stairs up to a lookout deck
  for (let i = 0; i < 8; i++) {
    const sy = y + 0.45 + i * 0.85;
    const sz = z + 9 + i * 1.15;
    addWalkable(x, sz, 0, 1.5, 0.6, sy);
    scene.add(mesh([{ geo: B(3, 0.28, 1.15), color: WOOD, x, y: sy - 0.1, z: sz }]));
  }
  const deckY = y + 7.3;
  addWalkable(x, z + 18.2, 0, 3.2, 2.4, deckY);
  scene.add(mesh([
    { geo: B(6.4, 0.3, 4.8), color: WOOD, x, y: deckY - 0.15, z: z + 18.2 },
    { geo: B(6.4, 0.9, 0.18), color: WOOD_D, x, y: deckY + 0.45, z: z + 20.5 },
    { geo: B(0.18, 0.9, 4.8), color: WOOD_D, x: x - 3.1, y: deckY + 0.45, z: z + 18.2 },
    { geo: B(0.18, 0.9, 4.8), color: WOOD_D, x: x + 3.1, y: deckY + 0.45, z: z + 18.2 },
  ]));
  sign(scene, x + 14, z + 6, 0.4, 'DEVILS TOWER', '#2a2622', '#f2c12e');
}

function buildCheyenne(scene, x, z) {
  const y = heightAt(x, z);
  scene.add(mesh([
    { geo: B(16, 5.2, 8), color: CREAM, x, y: y + 2.6, z },
    { geo: B(16.6, 0.45, 9), color: RED, x, y: y + 5.3, z },
    { geo: B(4, 2.4, 0.2), color: 0x1d232b, x, y: y + 2.2, z: z + 4.05 },
    { geo: B(2.2, 3.2, 0.25), color: WOOD_D, x: x - 5, y: y + 1.6, z: z + 4.1 },
    { geo: B(3.2, 1.6, 0.2), color: 0x9fd8f0, x: x + 3.5, y: y + 3.2, z: z + 4.05 },
    { geo: CYL(1.3, 9, 10), color: 0xc5c8ce, x: x + 14, y: y + 4.5, z: z - 2 },
    { geo: CYL(2.1, 0.7, 10), color: 0x3a3e44, x: x + 14, y: y + 9.1, z: z - 2 },
    { geo: B(2.2, 1.1, 1.4), color: WOOD, x: x - 8, y: y + 0.55, z: z + 5 },
  ]));
  addBlocker(x, z, 0, 8, 4, y + 5.5);
  addWalkable(x, z + 6.2, 0, 8, 1.4, y + 0.4);
  sign(scene, x, z + 10, 0, 'CHEYENNE', '#7a1f1f', '#f3ead7');
}

function buildBasin(scene, x, z) {
  const y = heightAt(x, z);
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 0.4, 16), WATER);
  pool.position.set(x - 10, y + 0.15, z);
  scene.add(pool);
  scene.add(mesh([
    { geo: CYL(7.6, 0.5, 16), color: 0xe7d7b0, x: x - 10, y: y + 0.15, z },
    { geo: B(18, 0.18, 2.2), color: WOOD, x: x - 2, y: y + 0.45, z: z + 6 },
    { geo: B(2.2, 0.18, 10), color: WOOD, x: x + 6, y: y + 0.45, z: z + 2 },
  ]));
  addWalkable(x - 2, z + 6, 0, 9, 1.1, y + 0.6);
  addWalkable(x + 6, z + 2, Math.PI / 2, 5, 1.1, y + 0.6);
  // geyser cone
  scene.add(mesh([
    { geo: CYL(2.4, 1.6, 10), color: 0xd9c7a2, x, y: y + 0.8, z },
    { geo: CYL(1.1, 0.5, 10), color: 0xb7a888, x, y: y + 1.7, z },
  ]));
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.1, 8, 8), STEAM);
  jet.position.set(x, y + 6, z);
  jet.scale.y = 0.05;
  scene.add(jet);
  sign(scene, x + 12, z - 4, -0.6, 'OLD FAITHFUL', '#1c3a3a', '#d8fff8');
  return jet;
}

export function buildWyoming(scene) {
  // beside the depot, not on the rails (the loop passes through 5200, 3400)
  buildCheyenne(scene, 5208, 3427);
  buildTower(scene, 6460, 3760);
  // the track clips 6200, 4480 on its way to the next bend — sit the basin south of it
  const gx = 6196, gz = 4456;
  const jet = buildBasin(scene, gx, gz);
  pines(scene, [
    [5280, 3460, 1.1], [5340, 3380, 0.8], [5134, 3494, 1.3],
    [6380, 3700, 1.2], [6540, 3680, 0.9], [6420, 3860, 1.4],
    [6120, 4420, 1], [6300, 4540, 1.2], [6080, 4560, 0.85],
  ]);
  bison(scene, 6080, 4360, 0.4);
  bison(scene, 6125, 4348, -0.2);
  bison(scene, 6055, 4388, 1.1);
  let t = 0;
  return {
    places: [
      { name: 'Cheyenne', x: 5200, z: 3400, kind: 'town' },
      { name: 'Devils Tower', x: 6460, z: 3760, kind: 'secret' },
      { name: 'Old Faithful', x: gx, z: gz, kind: 'secret' },
    ],
    update(dt) {
      t += dt;
      // blows for a few seconds, then rests
      const cycle = t % 22;
      const blow = cycle < 6 ? Math.sin((cycle / 6) * Math.PI) : 0;
      jet.scale.y = 0.05 + blow * 2.4;
      jet.position.y = heightAt(gx, gz) + 2 + jet.scale.y * 4;
    },
  };
}
