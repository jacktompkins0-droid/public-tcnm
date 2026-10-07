// drivein.js — the STARLIGHT DRIVE-IN: a retro desert movie theater at
// [430,-120], well clear of the main line ~150m south. A big white screen on a
// back-braced steel tower faces a fan of 3 curved rows of parked low-poly cars
// with little speaker posts between them. A striped snack shack (popcorn bucket
// on the roof), a ticket booth at the gate, a tall 'STARLIGHT DRIVE-IN' marquee
// with an arrow of dots, and warm string lights around the lot. The screen face
// SHIMMERS — its dedicated material drifts between warm/cool movie tints in
// update(dt) with zero allocations. Chunky merged vertex-color meshes, one mesh
// per object, module-level materials only.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt, addBlocker } from './world.js';
import { taperBoxGeo } from './shapes.js';

// --- module-level materials (never created in loops or update) ---------------
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
// the one dedicated movie-screen material — its color drifts in update()
const SCREEN_MAT = new THREE.MeshLambertMaterial({ color: 0xf2f4f6, emissive: 0x55585c });
// preset "movie" tints the screen wanders between (allocated once)
const SCREEN_COLS = [
  new THREE.Color(0xffd9a0), // warm amber
  new THREE.Color(0xf2f4f6), // bright white
  new THREE.Color(0xa8c8f0), // cool night blue
  new THREE.Color(0xf0b8a8), // sunset pink
  new THREE.Color(0x9fe0d8), // sea teal
];

// palette
const WHITE = 0xf2efe6, CREAM = 0xf6ecd4, RED = 0xd9402e, YELLOW = 0xe8b832;
const STEEL = 0x6a6f76, DARK = 0x2c2c30, GLASS = 0x9fd8f0, WARM = 0xffd98a;
const CHROME = 0xc9ccd2, POLE_WOOD = 0x6e5340;
const CAR_COLS = [
  0x2e9aa8, 0xd9402e, 0xf2e8d0, 0x5b8fd4, 0xe07a2e,
  0x7a5fa8, 0x6fae6a, 0xd4b13e, 0x3a3f4a, 0xc46a8a,
];

const FX = 430, FZ = -160; // screen base — the focal point of the fan lot

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// orient a Z-long box along direction (dx,dy,dz) — skiresort.js pattern
function alignZ(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  return { rx: Math.atan2(-dy, dz), ry: Math.asin(clamp(dx / len, -1, 1)), len };
}

// --- CanvasTexture signs (each created once) ----------------------------------
function snackSignMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d9402e';
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 308, 84);
  ctx.fillStyle = '#fffdf5';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('SNACKS', 160, 52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0xa8301f });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.2, 0.16), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

function marqueeBoardMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a2450';                       // night-sky navy
  ctx.fillRect(0, 0, 512, 256);
  // a few tiny background stars
  ctx.fillStyle = '#8fa3d9';
  for (const [sx, sy] of [[58, 40], [120, 28], [438, 36], [392, 52], [470, 96], [40, 96]]) {
    ctx.fillRect(sx, sy, 4, 4);
  }
  ctx.strokeStyle = '#f2c12e'; ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.fillText('STARLIGHT', 256, 76);
  ctx.fillStyle = '#fffdf5';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText('DRIVE-IN', 256, 142);
  // the classic arrow of dots along the bottom, pointing toward the gate
  ctx.fillStyle = '#ffd23e';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath(); ctx.arc(76 + i * 38, 208, 9, 0, Math.PI * 2); ctx.fill();
  }
  for (const [dx2, dy2] of [[416, 184], [416, 232], [394, 166], [394, 248]]) {
    ctx.beginPath(); ctx.arc(dx2, dy2, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(444, 208, 11, 0, Math.PI * 2); ctx.fill(); // tip
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x121a3a });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(7, 3.5, 0.3), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// =============================================================================
// THE SCREEN TOWER — big white board on steel legs with raked back braces,
// low catwalk + ladder. The 12x7 screen face is its own SCREEN_MAT plane.
// =============================================================================
function buildScreen(scene) {
  const gC = heightAt(FX, FZ);
  const parts = [
    // white backing board + cream trim caps
    { geo: new THREE.BoxGeometry(12.9, 7.9, 0.5), color: WHITE, x: FX, y: gC + 6.0, z: FZ - 0.45 },
    { geo: new THREE.BoxGeometry(13.3, 0.45, 0.7), color: 0xd8d2c2, x: FX, y: gC + 9.95, z: FZ - 0.45 },
    { geo: new THREE.BoxGeometry(13.3, 0.45, 0.7), color: 0xd8d2c2, x: FX, y: gC + 2.05, z: FZ - 0.45 },
    // catwalk under the screen for the projectionist
    { geo: new THREE.BoxGeometry(11.6, 0.18, 1.2), color: 0x8a6f52, x: FX, y: gC + 1.95, z: FZ - 1.5 },
  ];
  // two leg towers (front leg, shorter back leg, raked brace, ties), each
  // foot sampling its own ground
  for (const lx of [FX - 5.2, FX + 5.2]) {
    const gF = heightAt(lx, FZ - 1.2);
    const gB = heightAt(lx, FZ - 4.2);
    parts.push({ geo: new THREE.BoxGeometry(0.65, gC + 9.6 - gF, 0.65), color: STEEL, x: lx, y: (gF + gC + 9.6) / 2, z: FZ - 1.2 });
    parts.push({ geo: new THREE.BoxGeometry(0.5, gC + 5.0 - gB, 0.5), color: STEEL, x: lx, y: (gB + gC + 5.0) / 2, z: FZ - 4.2 });
    const o = alignZ(0, 4.2, 3.0); // back-leg top up to the board top
    parts.push({ geo: new THREE.BoxGeometry(0.4, 0.4, o.len), color: STEEL, x: lx, y: gC + 7.1, z: FZ - 2.7, rx: o.rx });
    parts.push({ geo: new THREE.BoxGeometry(0.35, 0.35, 3.2), color: STEEL, x: lx, y: gC + 4.8, z: FZ - 2.7 });
    parts.push({ geo: new THREE.BoxGeometry(1.2, 0.3, 1.2), color: 0x8d8d86, x: lx, y: gF + 0.12, z: FZ - 1.2 });
    parts.push({ geo: new THREE.BoxGeometry(1.1, 0.3, 1.1), color: 0x8d8d86, x: lx, y: gB + 0.12, z: FZ - 4.2 });
    addBlocker(lx, FZ - 2.7, 0, 0.8, 2.3, gC + 9.5);
  }
  // cross beams tying the towers together
  parts.push({ geo: new THREE.BoxGeometry(10.4, 0.4, 0.4), color: STEEL, x: FX, y: gC + 1.4, z: FZ - 1.2 });
  parts.push({ geo: new THREE.BoxGeometry(10.4, 0.4, 0.4), color: STEEL, x: FX, y: gC + 8.8, z: FZ - 1.2 });
  parts.push({ geo: new THREE.BoxGeometry(10.4, 0.35, 0.35), color: STEEL, x: FX, y: gC + 4.6, z: FZ - 4.2 });
  // little ladder up to the catwalk on the east side
  const gL = heightAt(FX + 5.9, FZ - 1.6);
  for (const ox of [-0.25, 0.25]) {
    parts.push({ geo: new THREE.BoxGeometry(0.08, gC + 2.1 - gL, 0.08), color: STEEL, x: FX + 5.9 + ox, y: (gL + gC + 2.1) / 2, z: FZ - 1.6 });
  }
  for (let r = 0; r < 4; r++) {
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.07, 0.07), color: STEEL, x: FX + 5.9, y: gL + 0.45 + r * 0.45, z: FZ - 1.6 });
  }
  scene.add(staticMesh(parts));

  // the shimmering screen face — its own plane with the dedicated material
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), SCREEN_MAT);
  screen.position.set(FX, gC + 6.0, FZ - 0.08); // faces +z, toward the fan lot
  scene.add(screen);
}

// =============================================================================
// THE FAN LOT — 3 curved rows of parked cars angled at the screen, speaker
// posts between them. Everything merges into one big static mesh.
// =============================================================================
function pushCar(parts, x, z, yaw, body, roof) {
  const g = heightAt(x, z);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (geo, color, lx, ly, lz, rz) => {
    parts.push({ geo, color, x: x + lx * c + lz * s, y: g + ly, z: z - lx * s + lz * c, ry: yaw, rz: rz || 0 });
  };
  at(new THREE.BoxGeometry(1.9, 0.62, 4.2), body, 0, 0.64, 0);                 // body
  at(taperBoxGeo(1.72, 2.4, 1.5, 1.6, 0.66), roof, 0, 1.28, -0.3);            // cabin
  at(new THREE.BoxGeometry(1.56, 0.5, 0.08), GLASS, 0, 1.22, 0.72);           // windshield
  at(new THREE.BoxGeometry(1.45, 0.42, 0.08), GLASS, 0, 1.22, -1.32);         // rear glass
  at(new THREE.BoxGeometry(1.95, 0.18, 0.25), CHROME, 0, 0.5, 2.12);          // bumpers
  at(new THREE.BoxGeometry(1.95, 0.18, 0.25), CHROME, 0, 0.5, -2.12);
  for (const [wx, wz] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
    at(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 8), DARK, wx, 0.36, wz, Math.PI / 2);
  }
}

function pushSpeaker(parts, x, z) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.08, 1.05, 6), color: STEEL, x, y: g + 0.52, z });
  parts.push({ geo: new THREE.BoxGeometry(0.32, 0.36, 0.24), color: DARK, x, y: g + 1.2, z });
}

function buildLot(scene, rng) {
  const parts = [];
  const rows = [{ r: 22, n: 10 }, { r: 31, n: 11 }, { r: 40, n: 12 }];
  const SPREAD = 1.05; // half-angle of the fan (~60 degrees)
  for (const row of rows) {
    const step = (2 * SPREAD) / (row.n - 1);
    for (let i = 0; i < row.n; i++) {
      const a = -SPREAD + i * step;
      const x = FX + Math.sin(a) * row.r;
      const z = FZ + Math.cos(a) * row.r;
      if (rng() > 0.1) { // a couple of empty slots keep it honest
        const body = CAR_COLS[Math.floor(rng() * CAR_COLS.length)];
        const roof = rng() < 0.4 ? 0xf2e8d0 : body; // some retro two-tones
        pushCar(parts, x, z, a + Math.PI + (rng() - 0.5) * 0.1, body, roof);
      }
      if (i < row.n - 1 && i % 2 === 0) { // speaker post between slots
        const am = a + step / 2;
        pushSpeaker(parts, FX + Math.sin(am) * row.r, FZ + Math.cos(am) * row.r);
      }
    }
  }
  scene.add(staticMesh(parts));
}

// =============================================================================
// SNACK SHACK — cream walls, striped awning, 'SNACKS' sign, giant popcorn
// bucket prop on the roof. Faces north toward the lot.
// =============================================================================
function buildSnackShack(scene) {
  const x = 424, z = -102, yaw = Math.PI; // local +z faces the lot (world -z)
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(7, 3.0, 4.4), color: CREAM, y: 1.5 },
    { geo: new THREE.BoxGeometry(7.3, 0.35, 4.7), color: RED, y: 3.05 },
    { geo: new THREE.BoxGeometry(7.5, 0.28, 4.9), color: 0x8a4a3a, y: 3.3 },     // flat roof
    { geo: new THREE.BoxGeometry(3.4, 1.5, 0.16), color: DARK, y: 1.85, z: 2.22 },  // serving window
    { geo: new THREE.BoxGeometry(3.8, 0.16, 0.55), color: WHITE, y: 1.06, z: 2.4 }, // counter
    { geo: new THREE.BoxGeometry(0.16, 2.2, 1.1), color: DARK, x: 3.54, y: 1.1, z: -1.0 }, // side door
  ];
  // candy-striped awning over the window
  for (let i = 0; i < 7; i++) {
    parts.push({
      geo: new THREE.BoxGeometry(0.62, 0.12, 1.55),
      color: i % 2 ? WHITE : RED, x: -1.86 + i * 0.62, y: 2.66, z: 2.92, rx: 0.42,
    });
  }
  // the giant popcorn bucket on the roof: white cup, red stripes, popcorn pile
  const bx = -2.1, bz = -0.6, bb = 3.44;
  parts.push({ geo: new THREE.CylinderGeometry(0.6, 0.45, 1.15, 12), color: WHITE, x: bx, y: bb + 0.58, z: bz });
  for (let k = 0; k < 6; k++) {
    const A = (k / 6) * Math.PI * 2;
    parts.push({
      geo: new THREE.BoxGeometry(0.22, 1.06, 0.06), color: RED,
      x: bx + Math.sin(A) * 0.5, y: bb + 0.56, z: bz + Math.cos(A) * 0.5, ry: A,
    });
  }
  parts.push({ geo: new THREE.CylinderGeometry(0.66, 0.6, 0.14, 12), color: RED, x: bx, y: bb + 1.18, z: bz }); // rim
  for (const [px, pz, pr] of [[0, 0, 0.3], [0.32, 0.12, 0.2], [-0.3, -0.1, 0.22], [0.1, -0.3, 0.18], [-0.15, 0.28, 0.17]]) {
    parts.push({ geo: new THREE.DodecahedronGeometry(pr, 0), color: 0xf6edc4, x: bx + px, y: bb + 1.38, z: bz + pz });
  }
  const shack = staticMesh(parts);
  shack.position.set(x, g, z);
  shack.rotation.y = yaw;
  scene.add(shack);
  addBlocker(x, z, 0, 3.7, 2.4, g + 3.5);

  const sign = snackSignMesh();          // above the awning, facing the lot
  sign.position.set(x, g + 3.95, z - 2.1);
  sign.rotation.y = Math.PI;
  scene.add(sign);
}

// =============================================================================
// TICKET BOOTH — a tiny striped kiosk at the gate, window facing the road
// =============================================================================
function buildTicketBooth(scene) {
  const x = 444, z = -90;
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(2.3, 1.1, 2.3), color: RED, y: 0.55 },
    { geo: new THREE.BoxGeometry(2.3, 1.3, 2.3), color: CREAM, y: 1.75 },
    { geo: new THREE.BoxGeometry(1.7, 0.95, 0.1), color: GLASS, y: 1.8, z: 1.16 },
    { geo: new THREE.BoxGeometry(0.1, 0.95, 1.7), color: GLASS, x: 1.16, y: 1.8 },
    { geo: new THREE.BoxGeometry(0.1, 0.95, 1.7), color: GLASS, x: -1.16, y: 1.8 },
    { geo: new THREE.BoxGeometry(1.9, 0.12, 0.4), color: WHITE, y: 1.25, z: 1.3 },   // ticket ledge
    { geo: taperBoxGeo(3.0, 3.0, 0.5, 0.5, 0.9), color: RED, y: 2.85 },              // pyramid roof
    { geo: new THREE.SphereGeometry(0.16, 8, 6), color: YELLOW, y: 3.45 },           // finial
  ];
  for (const [cx, cz] of [[-1.07, -1.07], [1.07, -1.07], [-1.07, 1.07], [1.07, 1.07]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.18, 2.4, 0.18), color: WHITE, x: cx, y: 1.2, z: cz });
  }
  const booth = staticMesh(parts);
  booth.position.set(x, g, z);
  scene.add(booth);
  addBlocker(x, z, 0, 1.3, 1.3, g + 3.3);
}

// =============================================================================
// ROADSIDE MARQUEE — tall poles, 'STARLIGHT DRIVE-IN' board with a dotted
// arrow, crossed-box star on top, white guide posts lining the entrance lane
// =============================================================================
function buildMarquee(scene) {
  const x = 452, z = -86;
  const g = heightAt(x, z);
  const parts = [];
  for (const px of [x - 2.6, x + 2.6]) {
    const gp = heightAt(px, z);
    parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.2, 8.4, 10), color: STEEL, x: px, y: gp + 4.2, z });
    parts.push({ geo: new THREE.BoxGeometry(0.9, 0.25, 0.9), color: 0x8d8d86, x: px, y: gp + 0.12, z });
  }
  // rails the board mounts to
  parts.push({ geo: new THREE.BoxGeometry(5.8, 0.3, 0.34), color: STEEL, x, y: g + 8.45, z: z - 0.32 });
  parts.push({ geo: new THREE.BoxGeometry(5.8, 0.3, 0.34), color: STEEL, x, y: g + 5.15, z: z - 0.32 });
  // chunky 4-point star on top
  parts.push({ geo: new THREE.BoxGeometry(2.0, 0.45, 0.22), color: YELLOW, x, y: g + 9.3, z, rz: Math.PI / 4 });
  parts.push({ geo: new THREE.BoxGeometry(2.0, 0.45, 0.22), color: YELLOW, x, y: g + 9.3, z, rz: -Math.PI / 4 });
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.26), color: YELLOW, x, y: g + 9.3, z });
  // white guide posts with red caps lining the entrance lane
  for (const [px, pz] of [[445, -80], [445, -74], [445, -68], [450, -80], [450, -74], [450, -68]]) {
    const gp = heightAt(px, pz);
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.95, 0.16), color: WHITE, x: px, y: gp + 0.46, z: pz });
    parts.push({ geo: new THREE.BoxGeometry(0.2, 0.16, 0.2), color: RED, x: px, y: gp + 0.97, z: pz });
  }
  scene.add(staticMesh(parts));

  const board = marqueeBoardMesh();
  board.position.set(x, g + 6.8, z); // faces +z, toward the road & rails
  scene.add(board);
}

// =============================================================================
// STRING LIGHTS — wooden poles chained around the lot with sagging wires and
// warm glowing bulbs (skiresort.js pattern, GLOW_MAT)
// =============================================================================
function buildStringLights(scene) {
  const poles = [[398, -134], [392, -116], [404, -100], [430, -94], [456, -100], [468, -116], [462, -134]];
  const parts = [], bulbs = [], tops = [];
  for (const [px, pz] of poles) {
    const gp = heightAt(px, pz);
    parts.push({ geo: new THREE.CylinderGeometry(0.07, 0.1, 4.4, 8), color: POLE_WOOD, x: px, y: gp + 2.2, z: pz });
    parts.push({ geo: new THREE.BoxGeometry(0.18, 0.14, 0.18), color: DARK, x: px, y: gp + 4.45, z: pz });
    tops.push([px, gp + 4.4, pz]);
  }
  const SAG = 1.4;
  for (let i = 0; i < tops.length - 1; i++) {
    const a = tops[i], b = tops[i + 1];
    let px = a[0], py = a[1], pz = a[2];
    for (let k = 1; k <= 3; k++) {
      const t = k / 3;
      const cx = a[0] + (b[0] - a[0]) * t;
      const cy = a[1] + (b[1] - a[1]) * t - SAG * t * (1 - t);
      const cz = a[2] + (b[2] - a[2]) * t;
      const o = alignZ(cx - px, cy - py, cz - pz);
      parts.push({
        geo: new THREE.BoxGeometry(0.035, 0.035, o.len + 0.05), color: 0x26221d,
        x: (px + cx) / 2, y: (py + cy) / 2, z: (pz + cz) / 2, rx: o.rx, ry: o.ry,
      });
      px = cx; py = cy; pz = cz;
    }
    for (let k = 0; k < 5; k++) {
      const t = 0.15 + k * 0.175;
      bulbs.push({
        geo: new THREE.BoxGeometry(0.09, 0.14, 0.09), color: WARM,
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t - SAG * t * (1 - t) - 0.1,
        z: a[2] + (b[2] - a[2]) * t,
      });
    }
  }
  scene.add(staticMesh(parts));
  scene.add(new THREE.Mesh(mergeParts(bulbs), GLOW_MAT));
}

// =============================================================================
export function buildDriveIn(scene) {
  const rng = mulberry32(19560803); // golden-age drive-in summer, stable layout

  buildScreen(scene);
  buildLot(scene, rng);
  buildSnackShack(scene);
  buildTicketBooth(scene);
  buildMarquee(scene);
  buildStringLights(scene);

  let time = 0;
  function update(dt) {
    time += dt;
    // the movie shimmer: smoothly wander through the preset tints, with a
    // gentle projector flicker — zero allocations (lerpColors writes in place)
    const phase = (time * 0.42) % SCREEN_COLS.length;
    const i = phase | 0;
    let f = phase - i;
    f = f * f * (3 - 2 * f);
    SCREEN_MAT.color.lerpColors(SCREEN_COLS[i], SCREEN_COLS[(i + 1) % SCREEN_COLS.length], f);
    SCREEN_MAT.color.multiplyScalar(0.94 + 0.06 * Math.sin(time * 6.7) * Math.sin(time * 2.3));
    SCREEN_MAT.emissive.copy(SCREEN_MAT.color).multiplyScalar(0.6);
  }

  return {
    places: [
      { name: 'Starlight Drive-In', x: 430, z: -120, kind: 'secret' },
    ],
    update,
  };
}
