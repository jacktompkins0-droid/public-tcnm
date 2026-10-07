// candyfactory.js — the M&M CANDY FACTORY: a cheerful sweets works on the
// rolling Hill Country grass at [530,950]. Cream hall with a red roof and a
// giant tilted candy on top, a candy-cane smokestack, a glass-roofed conveyor
// angled toward the rails (ends ~47m clear of the [600,900]→[420,820] line,
// comfortably over the 14m minimum), and two big candy characters out front —
// the red one waves. Chunky merged vertex-color geometry, one mesh per object.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addBlocker, addWalkable, addRoomWalls } from './world.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

// --- module-level materials (never created in loops) --------------------------
const GLASS_MAT = new THREE.MeshLambertMaterial({
  color: 0xbfe6f5, transparent: true, opacity: 0.42, flatShading: true,
});
// chocolate shell for the giant roof candy (side + underside)
const SHELL_MAT = new THREE.MeshLambertMaterial({ color: 0x5c3a21, flatShading: true });

// candy palette shared by crates, belt candies and lollipop trees
const CANDY_COLS = [0xd9402e, 0xe8b832, 0x3e6bb5, 0x4f9140, 0xe07a2e, 0x7a5fa8];

// --- shared helpers ------------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// the famous white "m" painted on the giant candy's top face (created once)
function candyFaceMat() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#fffdf5';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 170px Arial, sans-serif';
  ctx.fillText('m', 128, 138);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex });
}

// the big roadside 'M&M CANDY FACTORY' board (created once)
function factorySignMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d9402e';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#fffdf5';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText('M&M', 256, 52);
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText('CANDY FACTORY', 256, 112);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0xa8301f });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(6.2, 1.95, 0.14),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// white picket fence run between two world points (hillcountry.js pattern)
function fenceRun(parts, x0, z0, x1, z1) {
  const WHITE = 0xf2efe6;
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const n = Math.max(2, Math.round(len / 1.3) + 1);
  const yaw = Math.atan2(dx, dz);
  let prev = null;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = x0 + dx * t, z = z0 + dz * t;
    const g = heightAt(x, z);
    parts.push({ geo: new THREE.BoxGeometry(0.13, 1.05, 0.13), color: WHITE, x, y: g + 0.52, z });
    if (prev) {
      const seg = Math.hypot(x - prev.x, z - prev.z);
      const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2, my = (g + prev.g) / 2;
      parts.push({ geo: new THREE.BoxGeometry(0.07, 0.14, seg), color: WHITE, x: mx, y: my + 0.82, z: mz, ry: yaw });
      parts.push({ geo: new THREE.BoxGeometry(0.07, 0.14, seg), color: WHITE, x: mx, y: my + 0.42, z: mz, ry: yaw });
    }
    prev = { x, z, g };
  }
}

// a wobbly stack of colorful candy crates, ground-sampled
function crateStack(parts, x, z, n, rng, ci) {
  const g = heightAt(x, z);
  for (let i = 0; i < n; i++) {
    parts.push({
      geo: new THREE.BoxGeometry(0.95, 0.92, 0.95),
      color: CANDY_COLS[(ci + i) % CANDY_COLS.length],
      x: x + (rng() - 0.5) * 0.16, y: g + 0.48 + i * 0.94, z: z + (rng() - 0.5) * 0.16,
      ry: (rng() - 0.5) * 0.5,
    });
  }
}

// lollipop tree: a big bright sphere on a stick
function pushLollipop(parts, x, z, color, r, stickH) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.12, stickH, 7), color: 0xe8dcc0, x, y: g + stickH / 2, z });
  parts.push({ geo: new THREE.SphereGeometry(r, 10, 8), color, x, y: g + stickH + r * 0.72, z });
}

// =============================================================================
// THE FACTORY HALL — cream walls, windows band, red roof, candy-cane stack,
// the giant tilted candy on the ridge. Local origin at [530,950], yaw 0.
// =============================================================================
function buildHall(scene) {
  const hx = 530, hz = 950;
  const g = heightAt(hx, hz);
  const CREAM = 0xf6ecd4, WHITE = 0xf2efe6, RED = 0xd9402e, GLASSC = 0x9fd8f0, DARK = 0x4a3526;
  const W = 22, D = 14, H = 7, T = 0.4, DOOR = 3.4;
  const parts = [
    // floor + ceiling trim
    { geo: new THREE.BoxGeometry(W - 0.3, 0.2, D - 0.3), color: 0xe8dcc8, y: 0.12 },
    { geo: new THREE.BoxGeometry(W + 0.4, 0.5, D + 0.4), color: WHITE, y: 7.1 },
    // hollow walls (front door on +Z)
    { geo: new THREE.BoxGeometry(W, H, T), color: CREAM, y: H / 2, z: -D / 2 + T / 2 },
    { geo: new THREE.BoxGeometry(T, H, D), color: CREAM, x: -W / 2 + T / 2, y: H / 2 },
    { geo: new THREE.BoxGeometry(T, H, D), color: CREAM, x: W / 2 - T / 2, y: H / 2 },
    { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: CREAM, x: -(DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
    { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: CREAM, x: (DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
    { geo: new THREE.BoxGeometry(DOOR + 0.2, 1.0, T), color: CREAM, y: H - 0.5, z: D / 2 - T / 2 },
    // big wraparound windows band
    { geo: new THREE.BoxGeometry(18, 1.8, 0.18), color: GLASSC, y: 4.7, z: 7.02 },
    { geo: new THREE.BoxGeometry(18, 1.8, 0.18), color: GLASSC, y: 4.7, z: -7.02 },
    { geo: new THREE.BoxGeometry(0.18, 1.8, 10), color: GLASSC, x: 11.02, y: 4.7 },
    { geo: new THREE.BoxGeometry(0.18, 1.8, 10), color: GLASSC, x: -11.02, y: 4.7 },
    // big red roof + rooftop plinth that props the giant candy
    { geo: taperBoxGeo(23.5, 15.5, 14, 6, 2.6), color: RED, y: 8.65 },
    { geo: new THREE.BoxGeometry(3.6, 1.2, 3.6), color: CREAM, x: -3, y: 10.2, z: -1 },
    // front door + steps
    { geo: new THREE.BoxGeometry(DOOR - 0.2, 3.4, 0.14), color: DARK, y: 1.75, z: D / 2 - 0.05 },
    { geo: new THREE.BoxGeometry(4.2, 0.3, 1.4), color: 0xd6c5a4, y: 0.15, z: 7.8 },
    // dark opening where the conveyor exits the east wall
    { geo: new THREE.BoxGeometry(0.25, 3.0, 3.2), color: 0x2c2c30, x: 11.07, y: 2.4, z: -5 },
    // factory floor: candy vats + packing tables
    { geo: new THREE.CylinderGeometry(1.4, 1.5, 2.2, 12), color: 0xe8b832, x: -5, y: 1.2, z: -1 },
    { geo: new THREE.CylinderGeometry(1.4, 1.5, 2.2, 12), color: 0xd9402e, x: -1.5, y: 1.2, z: -2.5 },
    { geo: new THREE.CylinderGeometry(1.2, 1.3, 1.8, 12), color: 0x3e6bb5, x: 2, y: 1.0, z: -1.5 },
    { geo: new THREE.BoxGeometry(4.5, 1.0, 1.6), color: 0x8a6543, x: 5, y: 0.65, z: 2 },
    { geo: new THREE.BoxGeometry(4.6, 0.12, 1.7), color: WHITE, x: 5, y: 1.2, z: 2 },
    { geo: new THREE.BoxGeometry(0.7, 0.55, 0.7), color: 0xd9402e, x: 4, y: 1.55, z: 2 },
    { geo: new THREE.BoxGeometry(0.7, 0.55, 0.7), color: 0xe8b832, x: 5.2, y: 1.55, z: 2.1 },
    { geo: new THREE.BoxGeometry(0.7, 0.55, 0.7), color: 0x4f9140, x: 6.2, y: 1.55, z: 1.9 },
  ];
  // candy-striped awning over the door
  for (let i = 0; i < 5; i++) {
    parts.push({
      geo: new THREE.BoxGeometry(0.84, 0.14, 1.7),
      color: i % 2 ? WHITE : RED, x: -1.68 + i * 0.84, y: 4.0, z: 7.9, rx: 0.18,
    });
  }
  // white mullions across the front windows band
  for (const wx of [-6.7, -3.35, 0, 3.35, 6.7]) {
    parts.push({ geo: new THREE.BoxGeometry(0.22, 1.9, 0.22), color: WHITE, x: wx, y: 4.7, z: 7.06 });
  }
  // candy-cane smokestack rising through the roof at the back-west corner
  for (let i = 0; i < 8; i++) {
    parts.push({
      geo: new THREE.CylinderGeometry(0.95, 1.02, 2, 12),
      color: i % 2 ? WHITE : RED, x: -8, y: i * 2 + 1, z: -4.5,
    });
  }
  parts.push({ geo: new THREE.CylinderGeometry(1.2, 1.2, 0.5, 12), color: WHITE, x: -8, y: 16.25, z: -4.5 });

  const hall = staticMesh(parts);
  hall.position.set(hx, g, hz);
  scene.add(hall);
  addRoomWalls(hx, hz, 0, W / 2 - 0.1, D / 2 - 0.1, g + H + 0.4, DOOR / 2);
  addWalkable(hx, hz, 0, W / 2 - 0.5, D / 2 - 0.5, g + 0.22);
  // conveyor opening in the east wall — leave a gap so you can peek out
  addBlocker(hx + W / 2 - 0.15, hz + 2.5, 0, 0.25, 3.5, g + H); // north half of east wall fill
  addBlocker(hx + W / 2 - 0.15, hz - 1.0, 0, 0.25, 2.0, g + H); // south of conveyor hole

  // the GIANT TILTED CANDY: fat brown cylinder, white "m" on its face
  const candy = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.0, 1.5, 14),
    [SHELL_MAT, candyFaceMat(), SHELL_MAT],
  );
  candy.position.set(hx - 3, g + 11.4, hz - 1);
  candy.rotation.z = 0.52;
  candy.rotation.x = -0.16;
  candy.castShadow = true;
  scene.add(candy);
  return g;
}

// =============================================================================
// GLASS-ROOFED CONVEYOR — slopes out of the east wall toward the rail side,
// little candies riding the belt (static). Local +Z aims at the nearest rail
// point [560,882]; the 17m run ends ~47m from the rails (>= 14m clearance).
// =============================================================================
function buildConveyor(scene, rng) {
  const sx = 542, sz = 945;
  const yaw = Math.atan2(30, -68);     // toward the closest point of the rail line
  const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
  const L = 17;
  const gS = heightAt(sx, sz);
  const gE = heightAt(sx + sinY * L, sz + cosY * L);
  const yS = 3.1;                       // belt height at the wall opening (local)
  const yE = (gE - gS) + 1.1;           // drops to a low loading end
  const pitch = Math.atan2(yS - yE, L); // +rx lowers the +Z (rail-side) end
  const slant = Math.hypot(L, yS - yE);
  const midY = (yS + yE) / 2;
  const WHITE = 0xf2efe6, RED = 0xd9402e;

  const parts = [
    // belt + red side rails
    { geo: new THREE.BoxGeometry(2.4, 0.32, slant + 0.5), color: 0x9a9a96, y: midY, z: L / 2, rx: pitch },
    { geo: new THREE.BoxGeometry(0.16, 0.36, slant + 0.5), color: RED, x: -1.28, y: midY + 0.2, z: L / 2, rx: pitch },
    { geo: new THREE.BoxGeometry(0.16, 0.36, slant + 0.5), color: RED, x: 1.28, y: midY + 0.2, z: L / 2, rx: pitch },
    // red catch bin at the low end
    { geo: new THREE.BoxGeometry(2.9, 1.5, 2.3), color: RED, y: (gE - gS) + 0.75, z: L + 1.4 },
    { geo: new THREE.BoxGeometry(2.5, 0.25, 1.9), color: 0x5c3a21, y: (gE - gS) + 1.42, z: L + 1.4 },
  ];
  // legs + glass-roof posts, each sampling the rolling ground beneath it
  for (const lz of [2.5, 7, 11.5, 15.5]) {
    const gl = heightAt(sx + sinY * lz, sz + cosY * lz) - gS;
    const beltY = yS + (yE - yS) * (lz / L);
    const h = Math.max(0.5, beltY - gl - 0.12);
    parts.push({ geo: new THREE.BoxGeometry(0.22, h, 0.22), color: WHITE, x: -1.0, y: gl + h / 2, z: lz });
    parts.push({ geo: new THREE.BoxGeometry(0.22, h, 0.22), color: WHITE, x: 1.0, y: gl + h / 2, z: lz });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 1.6, 0.12), color: WHITE, x: -1.34, y: beltY + 0.85, z: lz });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 1.6, 0.12), color: WHITE, x: 1.34, y: beltY + 0.85, z: lz });
  }
  // little candies riding the belt (static)
  for (let i = 0; i < 6; i++) {
    const lz = 1.6 + i * 2.55;
    const beltY = yS + (yE - yS) * (lz / L);
    parts.push({
      geo: new THREE.CylinderGeometry(0.34, 0.34, 0.26, 10),
      color: CANDY_COLS[i % CANDY_COLS.length],
      x: (rng() - 0.5) * 0.9, y: beltY + 0.42, z: lz,
      rx: pitch, ry: rng() * Math.PI,
    });
  }

  const group = new THREE.Group();
  group.add(staticMesh(parts));
  // the glass arch roof — its own translucent mesh, no shadow casting
  const glass = new THREE.Mesh(roofGeo(3.1, 0.85, slant + 1, 10), GLASS_MAT);
  glass.position.set(0, midY + 1.6, L / 2);
  glass.rotation.x = pitch;
  group.add(glass);
  group.position.set(sx, gS, sz);
  group.rotation.y = yaw;
  scene.add(group);
}

// =============================================================================
// BIG CANDY CHARACTERS — round shells, stick arms & legs, white gloves, big
// cartoon eyes. The red one's right arm is a separate pivot mesh that waves.
// Returns the waving-arm pivot (or null).
// =============================================================================
function candyCharacter(scene, x, z, yaw, shellColor, waving) {
  const g = heightAt(x, z);
  const DK = 0x2c2c30, WHITE = 0xf5f2ea;
  const parts = [
    // lentil-shaped candy shell
    { geo: new THREE.SphereGeometry(1.5, 12, 10), color: shellColor, y: 2.3, sy: 1.05, sz: 0.8 },
    // big cartoon eyes + pupils
    { geo: new THREE.SphereGeometry(0.36, 8, 6), color: WHITE, x: -0.52, y: 2.95, z: 0.95 },
    { geo: new THREE.SphereGeometry(0.36, 8, 6), color: WHITE, x: 0.52, y: 2.95, z: 0.95 },
    { geo: new THREE.SphereGeometry(0.15, 6, 5), color: DK, x: -0.5, y: 2.97, z: 1.26 },
    { geo: new THREE.SphereGeometry(0.15, 6, 5), color: DK, x: 0.5, y: 2.97, z: 1.26 },
    // wide grin from three little boxes
    { geo: new THREE.BoxGeometry(0.5, 0.1, 0.08), color: DK, y: 2.02, z: 1.26 },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.08), color: DK, x: -0.37, y: 2.12, z: 1.22, rz: -0.55 },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.08), color: DK, x: 0.37, y: 2.12, z: 1.22, rz: 0.55 },
    // stick legs + big shoes
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8), color: DK, x: -0.45, y: 0.75 },
    { geo: new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8), color: DK, x: 0.45, y: 0.75 },
    { geo: new THREE.BoxGeometry(0.55, 0.32, 0.95), color: 0x8a5a40, x: -0.45, y: 0.16, z: 0.18 },
    { geo: new THREE.BoxGeometry(0.55, 0.32, 0.95), color: 0x8a5a40, x: 0.45, y: 0.16, z: 0.18 },
    // left arm resting at the side, white glove
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), color: DK, x: -1.67, y: 2.05, rz: -0.46 },
    { geo: new THREE.SphereGeometry(0.3, 8, 6), color: WHITE, x: -1.9, y: 1.55 },
  ];
  if (!waving) {
    // mirrored static right arm
    parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), color: DK, x: 1.67, y: 2.05, rz: 0.46 });
    parts.push({ geo: new THREE.SphereGeometry(0.3, 8, 6), color: WHITE, x: 1.9, y: 1.55 });
  }
  const group = new THREE.Group();
  group.add(staticMesh(parts));
  let arm = null;
  if (waving) {
    // right arm built with the shoulder at its origin so it can swing
    arm = new THREE.Mesh(mergeParts([
      { geo: new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), color: DK, y: 0.5 },
      { geo: new THREE.SphereGeometry(0.3, 8, 6), color: WHITE, y: 1.08 },
      { geo: new THREE.BoxGeometry(0.34, 0.4, 0.24), color: WHITE, y: 1.26 },
    ]), PART_MAT);
    arm.castShadow = true;
    arm.position.set(1.4, 2.55, 0);
    arm.rotation.z = -0.62;
    group.add(arm);
  }
  group.position.set(x, g, z);
  group.rotation.y = yaw;
  scene.add(group);
  addBlocker(x, z, yaw, 1.2, 1.0, g + 3.9);
  return arm;
}

// =============================================================================
// DELIVERY TRUCK — white box van with a giant candy lying on the box roof
// =============================================================================
function deliveryTruck(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const RED = 0xd9402e, WHITE = 0xf2efe6, DK = 0x26262a;
  const parts = [
    { geo: new THREE.BoxGeometry(1.9, 0.4, 5.4), color: DK, y: 0.7 },                    // chassis
    { geo: new THREE.BoxGeometry(1.9, 1.4, 1.5), color: RED, y: 1.6, z: 1.9 },           // cab
    { geo: new THREE.BoxGeometry(1.9, 0.7, 0.8), color: RED, y: 1.25, z: 2.9 },          // hood
    { geo: new THREE.BoxGeometry(1.7, 0.62, 0.1), color: 0x9fd8f0, y: 1.95, z: 2.66 },   // windshield
    { geo: new THREE.BoxGeometry(2.05, 0.18, 0.3), color: 0xc9ccd2, y: 0.78, z: 3.32 },  // front bumper
    { geo: new THREE.BoxGeometry(2.2, 2.2, 3.2), color: WHITE, y: 2.0, z: -0.9 },        // cargo box
    { geo: new THREE.BoxGeometry(2.26, 0.42, 3.26), color: RED, y: 2.55, z: -0.9 },      // red stripe
    // the big candy lying on the box roof: brown disc with a white center
    { geo: new THREE.CylinderGeometry(0.95, 0.95, 0.36, 12), color: 0x5c3a21, y: 3.32, z: -0.9, rz: 0.14 },
    { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12), color: WHITE, y: 3.33, z: -0.9, rz: 0.14 },
  ];
  for (const [wx, wz] of [[-0.92, 2.1], [0.92, 2.1], [-0.92, -1.7], [0.92, -1.7]]) {
    parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), color: DK, x: wx, y: 0.42, z: wz, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.16, 0.34, 8), color: 0xe8e2d4, x: wx, y: 0.42, z: wz, rz: Math.PI / 2 });
  }
  const truck = staticMesh(parts);
  truck.position.set(x, g, z);
  truck.rotation.y = yaw;
  scene.add(truck);
  addBlocker(x, z, yaw, 1.2, 2.9, g + 3.2);
}

// =============================================================================
// THE FRONT YARD — picket fence with a gate gap, sign on posts, crate stacks,
// lollipop trees, and a stepping-stone path to the door
// =============================================================================
function buildYard(scene, rng) {
  const parts = [];
  // picket fence around the yard, gate gap at the front center
  fenceRun(parts, 516, 958, 516, 976);
  fenceRun(parts, 516, 976, 526.5, 976);
  fenceRun(parts, 533.5, 976, 544, 976);
  fenceRun(parts, 544, 958, 544, 976);
  // pink stepping stones from the gate to the factory door
  for (let i = 0; i < 5; i++) {
    const pz = 974 - i * 3.6;
    parts.push({
      geo: new THREE.CylinderGeometry(0.55, 0.65, 0.16, 7), color: 0xe8a3b8,
      x: 530, y: heightAt(530, pz) + 0.1, z: pz, ry: rng() * Math.PI,
    });
  }
  // colorful candy crate stacks by the west wall
  crateStack(parts, 520, 960.5, 3, rng, 0);
  crateStack(parts, 521.7, 959.5, 2, rng, 2);
  crateStack(parts, 519, 962.5, 4, rng, 4);
  crateStack(parts, 523.2, 959.2, 1, rng, 1);
  // lollipop trees around the yard
  pushLollipop(parts, 518.5, 968, 0xe8849c, 1.15, 3.2);
  pushLollipop(parts, 542, 970, 0x2e9aa8, 1.0, 2.8);
  pushLollipop(parts, 520, 973.5, 0xe8b832, 1.2, 3.5);
  pushLollipop(parts, 540.5, 975, 0x7a5fa8, 0.95, 2.6);
  pushLollipop(parts, 535.5, 967.5, 0xe07a2e, 1.05, 3.0);
  // sign posts (the textured board mounts between them)
  const gSign = heightAt(530, 975.5);
  parts.push({ geo: new THREE.BoxGeometry(0.18, 2.6, 0.18), color: 0x6e5340, x: 527.2, y: gSign + 1.3, z: 975.5 });
  parts.push({ geo: new THREE.BoxGeometry(0.18, 2.6, 0.18), color: 0x6e5340, x: 532.8, y: gSign + 1.3, z: 975.5 });
  scene.add(staticMesh(parts));

  const sign = factorySignMesh();
  sign.position.set(530, gSign + 2.1, 975.5);
  scene.add(sign);
}

// =============================================================================
export function buildCandyFactory(scene) {
  const rng = mulberry32(19410303); // M&M founding date, stable layout

  buildHall(scene);
  buildConveyor(scene, rng);
  buildYard(scene, rng);
  deliveryTruck(scene, 548, 963, -0.35);

  // the two big candy greeters out front — red waves, yellow grins
  const wavingArm = candyCharacter(scene, 523.5, 963.5, 0.3, 0xd9402e, true);
  candyCharacter(scene, 536.5, 962.5, -0.3, 0xe8b832, false);

  let time = 0;
  function update(dt) {
    time += dt;
    // the red character's friendly wave — zero allocations
    wavingArm.rotation.z = -0.62 + Math.sin(time * 2.6) * 0.36;
  }

  return {
    places: [
      { name: 'M&M Candy Factory', x: 530, z: 950, kind: 'secret' },
    ],
    update,
  };
}
