// amtrak.js — Austin National Passenger station + parked silver/blue consist (main world).
// Boarding here starts the National Passenger lounge trip to New York (wired in main.js).
// The New York Penn boarding spot lives in newyork.js.
import * as THREE from 'three';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { buildGenesis, buildSuperliner, buildEagleSleeper } from './stock.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

// Just east of Bandera Junction main line — clear of town bulk, easy G-teleport
const STATION = { x: 1780, z: -220 };
const AMTRAK_BLUE = 0x0055a4;
const AMTRAK_RED = 0xc8102e;
const SILVER = 0xc8ccd2;
const STEEL = 0x6a7078;
const CREAM = 0xe8e2d4;
const DARK = 0x2a3038;
const YELLOW = 0xf2c12e;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signFace(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex, emissive: 0x333333, emissiveMap: tex });
}

function buildParkedConsist(parts, x0, z0, gy, yaw = 0) {
  // simple National Passenger P42-ish + Superliner coaches (decorative, not a real Train)
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const put = (lx, lz, w, h, d, color, y) => {
    parts.push({
      geo: B(w, h, d), color,
      x: x0 + lx * c + lz * s,
      y: gy + y,
      z: z0 - lx * s + lz * c,
      ry: yaw,
    });
  };
  // loco
  put(0, 0, 2.8, 3.2, 16, SILVER, 1.9);
  put(0, 0, 2.9, 0.45, 15.5, AMTRAK_BLUE, 1.0);
  put(0, 0, 2.9, 0.35, 15.5, AMTRAK_RED, 2.9);
  put(0, 7.2, 2.6, 1.6, 3.2, 0x1a2030, 2.6); // cab windows
  put(0, 0, 2.4, 0.5, 2.0, DARK, 3.6); // roof AC
  // trucks
  put(0, 4.5, 2.4, 0.7, 2.8, DARK, 0.5);
  put(0, -4.5, 2.4, 0.7, 2.8, DARK, 0.5);
  // coaches
  for (let i = 0; i < 3; i++) {
    const lz = -14 - i * 15;
    put(0, lz, 2.7, 3.4, 14, SILVER, 2.0);
    put(0, lz, 2.85, 0.4, 13.5, AMTRAK_BLUE, 1.0);
    put(0, lz, 2.85, 0.7, 12, 0x1a2030, 2.6); // window band
    put(0, lz, 2.4, 0.4, 10, DARK, 3.8);
  }
}

export function buildAmtrak(scene) {
  const gy = heightAt(STATION.x, STATION.z);
  const root = new THREE.Group();
  root.name = 'amtrak';
  scene.add(root);

  const sx = STATION.x, sz = STATION.z;
  const parts = [];

  // platform
  parts.push({ geo: B(10, 0.55, 48), color: 0xb8b8b0, x: sx + 6, y: gy + 0.9, z: sz });
  parts.push({ geo: B(0.5, 0.1, 48), color: YELLOW, x: sx + 1.8, y: gy + 1.2, z: sz });
  // canopy
  parts.push({ geo: B(9, 0.25, 44), color: AMTRAK_BLUE, x: sx + 6, y: gy + 5.2, z: sz });
  for (const dz of [-18, -6, 6, 18]) {
    parts.push({ geo: B(0.35, 4.0, 0.35), color: STEEL, x: sx + 2.5, y: gy + 3.0, z: sz + dz });
    parts.push({ geo: B(0.35, 4.0, 0.35), color: STEEL, x: sx + 9.5, y: gy + 3.0, z: sz + dz });
  }

  // station building / waiting room exterior
  parts.push({ geo: B(18, 7, 14), color: CREAM, x: sx + 20, y: gy + 3.5, z: sz });
  parts.push({ geo: B(18.4, 0.4, 14.4), color: AMTRAK_BLUE, x: sx + 20, y: gy + 7.2, z: sz });
  parts.push({ geo: B(6, 3.5, 0.3), color: 0x9fd8f0, x: sx + 20, y: gy + 2.5, z: sz - 7.1 }); // windows
  parts.push({ geo: B(3.2, 3.8, 0.4), color: DARK, x: sx + 14, y: gy + 2.0, z: sz - 7.1 }); // door
  // clock tower
  parts.push({ geo: B(3.5, 12, 3.5), color: CREAM, x: sx + 28, y: gy + 6, z: sz + 4 });
  parts.push({ geo: B(4, 1.2, 4), color: AMTRAK_BLUE, x: sx + 28, y: gy + 12.5, z: sz + 4 });
  parts.push({ geo: CYL(0.15, 0.15, 3, 6), color: STEEL, x: sx + 28, y: gy + 14.5, z: sz + 4 });

  // benches
  for (const dz of [-10, 0, 10]) {
    parts.push({ geo: B(1.2, 0.35, 3.5), color: AMTRAK_BLUE, x: sx + 8, y: gy + 1.45, z: sz + dz });
  }

  // the train waiting at the platform: the real Genesis + Superliner models
  {
    const railY = gy + 0.35;
    const cars = [buildGenesis(), buildSuperliner(), buildEagleSleeper(), buildSuperliner()];
    let z = sz + 20;
    for (const car of cars) {
      z -= car.length / 2;
      car.group.position.set(sx - 2, railY, z);
      car.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.add(car.group);
      z -= car.length / 2 + 0.2;
    }
    // a short piece of track under it
    parts.push({ geo: B(3.2, 0.2, 62), color: 0x6b655c, x: sx - 2, y: railY - 0.28, z: sz - 8 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.1, 0.16, 62), color: 0x5a4a40, x: sx - 2 + s * 0.52, y: railY - 0.08, z: sz - 8 });
    for (let i = 0; i < 62; i++) parts.push({ geo: B(2.2, 0.12, 0.26), color: 0x3c2f25, x: sx - 2, y: railY - 0.17, z: sz - 38.5 + i });
  }

  root.add(staticMesh(parts));

  addWalkable(sx + 6, sz, 0, 5, 24, gy + 1.18);
  addWalkable(sx + 20, sz, 0, 9, 7, gy + 0.15);
  addBlocker(sx + 20, sz, 0, 9, 7, gy + 7);
  addBlocker(sx + 28, sz + 4, 0, 1.8, 1.8, gy + 13);

  // big AMTRAK sign
  const face = signFace(512, 160, (ctx) => {
    ctx.fillStyle = '#0055a4';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AMTRAK', 256, 55);
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.fillText('AUSTIN  ·  NEW YORK EXPRESS', 256, 115);
  });
  const board = new THREE.Mesh(B(12, 3.6, 0.3), [
    new THREE.MeshLambertMaterial({ color: AMTRAK_BLUE }),
    new THREE.MeshLambertMaterial({ color: AMTRAK_BLUE }),
    new THREE.MeshLambertMaterial({ color: AMTRAK_BLUE }),
    new THREE.MeshLambertMaterial({ color: AMTRAK_BLUE }),
    face,
    face,
  ]);
  board.position.set(sx + 20, gy + 9.5, sz - 7.3);
  root.add(board);

  // destination board on platform
  const destFace = signFace(384, 192, (ctx) => {
    ctx.fillStyle = '#0a1428';
    ctx.fillRect(0, 0, 384, 192);
    ctx.fillStyle = '#0055a4';
    ctx.fillRect(0, 0, 384, 40);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DEPARTURES', 192, 22);
    ctx.fillStyle = '#7fe39a';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillText('🚂  NEW YORK CITY', 192, 90);
    ctx.fillStyle = '#c9d6ea';
    ctx.font = '18px Verdana, sans-serif';
    ctx.fillText('Northeast Express  ·  Boarding', 192, 140);
  });
  const destBoard = new THREE.Mesh(B(5, 2.5, 0.15), destFace);
  destBoard.position.set(sx + 10, gy + 3.8, sz - 20);
  root.add(destBoard);

  // board point: platform edge near loco cab
  const boardPt = { x: sx + 4, z: sz + 6, y: gy + 1.2 };
  // waiting room door (same board action)
  const waitPt = { x: sx + 14, z: sz - 6, y: gy + 0.2 };

  return {
    station: { x: sx, z: sz, name: 'Austin National Passenger', state: 'TX' },
    board: boardPt,
    waitingRoom: waitPt,
    spawn: { x: sx + 8, z: sz + 8 },
    /** points player can press E near to board the express */
    boardSpots: [boardPt, waitPt],
    update(_dt) {},
  };
}
