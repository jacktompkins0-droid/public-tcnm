// towns.js — line-side settlements & secret discovery sites for the TCNM Railway.
// Two towns (Canyon Gate, Trestle View) and three secrets (Dusty Wells ghost town,
// Rainbow Pools hot springs, Bone Hollow dig site). Chunky merged vertex-color
// geometry — one mesh per object — sitting on heightAt() ground, with blockers
// for solid buildings and walkables for the lookout platform & stairs.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker, addRoomWalls, pushOffRails } from './world.js';
import { domeGeo } from './shapes.js';
import { addBuildingLights } from './nightlife.js';
import { addressFacing } from './addresses.js';

// --- shared helpers ----------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// gable roof = two slanted boxes (same pattern as structures.js)
function gableRoof(parts, w, d, baseY, color) {
  const half = w / 2;
  const slope = 0.62;
  const panel = Math.hypot(half + 0.3, (half + 0.3) * slope);
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: -half / 2 - 0.05, y: baseY + (half * slope) / 2, rz: Math.atan(slope) });
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: half / 2 + 0.05, y: baseY + (half * slope) / 2, rz: -Math.atan(slope) });
}

// canvas-painted board sign (like structures.js nameSign, but configurable)
function paintedSign(lines, opt = {}) {
  const W = opt.canvasW || 512, H = opt.canvasH || 128;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#6e5a44';
  ctx.fillRect(0, 0, W, H);
  if (opt.border !== false) {
    ctx.strokeStyle = opt.fg || '#f0e6c8'; ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, W - 12, H - 12);
  }
  ctx.fillStyle = opt.fg || '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    const size = opt.sizes ? opt.sizes[i] : 44;
    ctx.font = `bold ${size}px Georgia, serif`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
  if (opt.crack) { // weathered crack down the boards
    ctx.strokeStyle = 'rgba(24,16,9,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W * 0.2, 0); ctx.lineTo(W * 0.33, H * 0.45);
    ctx.lineTo(W * 0.27, H * 0.7); ctx.lineTo(W * 0.4, H);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: opt.bg || '#6e5a44' });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(opt.w || 5, opt.h || 1.4, 0.14),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// place a finished building mesh on the ground and register its blocker
function placeBuilding(scene, mesh, x, z, yaw, halfW, halfL, topH, addr = null) {
  const p = pushOffRails(x, z, 8);
  x = p.x; z = p.z;
  if (addr) addressFacing(addr.kind, addr.name, x, z, yaw, halfL);     // (a front door a parcel can come to: addresses.js)
  const g = heightAt(x, z);
  mesh.position.set(x, g, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  addBlocker(x, z, yaw, halfW, halfL, g + topH);
  return g;
}

// rotate a local (lx, lz) offset by yaw → world offset (matches mesh ry)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// white picket fence run between two points, posts on the ground (world coords)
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

// simple painted house, local coords (same family as structures.js house)
function houseMesh(rng) {
  const palette = [0xd8c9a8, 0xc97f6a, 0x9db6c9, 0xc9bb6a, 0xb6c9a0, 0xd9d9d9];
  const wallC = palette[Math.floor(rng() * palette.length)];
  const w = 4.5 + rng() * 2.2, d = 4.5 + rng() * 2.6, h = 2.8 + rng() * 0.7;
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, d), color: wallC, y: h / 2 },
    { geo: new THREE.BoxGeometry(1.0, 1.7, 0.18), color: 0x5b4632, y: 0.85, z: d / 2 },
    { geo: new THREE.BoxGeometry(w * 0.26, 0.85, 0.14), color: 0x9fd8f0, x: -w * 0.24, y: h - 1.0, z: d / 2 },
    { geo: new THREE.BoxGeometry(w * 0.26, 0.85, 0.14), color: 0x9fd8f0, x: w * 0.24, y: h - 1.0, z: d / 2 },
  ];
  gableRoof(parts, w, d, h, 0x7a4a36);
  return { mesh: staticMesh(parts), halfW: w / 2 + 0.2, halfL: d / 2 + 0.2, topH: h + 1.8 };
}

// log cabin with a stone chimney, local coords
function cabinMesh(rng) {
  const woods = [0x8a6543, 0x7a5a3c, 0x936f4a, 0x6e5340];
  const wallC = woods[Math.floor(rng() * woods.length)];
  const w = 4.4 + rng() * 1.0, d = 4.8 + rng() * 1.0, h = 2.6;
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, d), color: wallC, y: h / 2 },
    // chunky corner posts for the log look
    { geo: new THREE.BoxGeometry(0.34, h, 0.34), color: 0x5c4028, x: w / 2, y: h / 2, z: d / 2 },
    { geo: new THREE.BoxGeometry(0.34, h, 0.34), color: 0x5c4028, x: -w / 2, y: h / 2, z: d / 2 },
    { geo: new THREE.BoxGeometry(0.34, h, 0.34), color: 0x5c4028, x: w / 2, y: h / 2, z: -d / 2 },
    { geo: new THREE.BoxGeometry(0.34, h, 0.34), color: 0x5c4028, x: -w / 2, y: h / 2, z: -d / 2 },
    { geo: new THREE.BoxGeometry(0.95, 1.7, 0.18), color: 0x4a3526, y: 0.85, z: d / 2 },
    { geo: new THREE.BoxGeometry(1.0, 0.8, 0.14), color: 0xffe9a8, x: w * 0.22, y: h - 0.9, z: d / 2 }, // warm lit window
    // stone chimney up the side, poking past the roof
    { geo: new THREE.BoxGeometry(0.9, h + 2.2, 0.9), color: 0x8d8d86, x: w / 2 + 0.38, y: (h + 2.2) / 2 },
    { geo: new THREE.BoxGeometry(1.1, 0.28, 1.1), color: 0x6f6f66, x: w / 2 + 0.38, y: h + 2.25 },
    { geo: new THREE.BoxGeometry(0.5, 0.4, 0.96), color: 0x9c9c94, x: w / 2 + 0.42, y: 0.9 }, // stone bump
    { geo: new THREE.BoxGeometry(0.96, 0.4, 0.5), color: 0xa8a89e, x: w / 2 + 0.38, y: 1.7 },
  ];
  gableRoof(parts, w, d, h, 0x5c4a3a);
  return { mesh: staticMesh(parts), halfW: w / 2 + 0.7, halfL: d / 2 + 0.2, topH: h + 2.4 };
}

// =============================================================================
// 1. CANYON GATE — the trailhead town that guards the canyon entrance
// =============================================================================
function buildCanyonGate(scene, rng) {
  // five houses along a short main street (street runs along x near z = -305)
  const houseSpots = [
    [-985, -290, 0], [-1032, -288, 0], [-1010, -326, Math.PI],
    [-963, -310, Math.PI / 2], [-1040, -348, Math.PI],
  ];
  for (const [hx, hz, yaw] of houseSpots) {
    const h = houseMesh(rng);
    const g = placeBuilding(scene, h.mesh, hx, hz, yaw, h.halfW, h.halfL, h.topH, { kind: 'house', name: 'House in Canyon Gate' });
    addBuildingLights(hx, hz, g, yaw, { w: h.halfW * 2 - 0.4, d: h.halfL * 2 - 0.4, h: 3 });
  }

  // tiny chapel with steeple — walk in through the front door
  {
    const W = 4.6, D = 6.8, H = 3.0, T = 0.3, DOOR = 1.4;
    const WHITE = 0xece8dc;
    const parts = [
      { geo: new THREE.BoxGeometry(W - 0.15, 0.14, D - 0.15), color: 0xd8d0c0, y: 0.08 },
      { geo: new THREE.BoxGeometry(W, H, T), color: WHITE, y: H / 2, z: -D / 2 + T / 2 },
      { geo: new THREE.BoxGeometry(T, H, D), color: WHITE, x: -W / 2 + T / 2, y: H / 2 },
      { geo: new THREE.BoxGeometry(T, H, D), color: WHITE, x: W / 2 - T / 2, y: H / 2 },
      { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: WHITE, x: -(DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: WHITE, x: (DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry(DOOR + 0.15, 0.55, T), color: WHITE, y: H - 0.28, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry(DOOR - 0.1, 2.1, 0.1), color: 0x5b4632, y: 1.1, z: D / 2 - 0.04 },
      { geo: new THREE.BoxGeometry(0.14, 1.3, 1.0), color: 0x9fd8f0, x: 2.32, y: 1.8, z: -0.6 },
      { geo: new THREE.BoxGeometry(0.14, 1.3, 1.0), color: 0x9fd8f0, x: -2.32, y: 1.8, z: -0.6 },
      // pews + simple altar
      { geo: new THREE.BoxGeometry(1.5, 0.5, 0.55), color: 0x6e5340, x: -1.0, y: 0.45, z: 0.4 },
      { geo: new THREE.BoxGeometry(1.5, 0.5, 0.55), color: 0x6e5340, x: 1.0, y: 0.45, z: 0.4 },
      { geo: new THREE.BoxGeometry(1.5, 0.5, 0.55), color: 0x6e5340, x: -1.0, y: 0.45, z: -1.0 },
      { geo: new THREE.BoxGeometry(1.5, 0.5, 0.55), color: 0x6e5340, x: 1.0, y: 0.45, z: -1.0 },
      { geo: new THREE.BoxGeometry(1.8, 0.9, 0.7), color: 0x8a6f52, y: 0.55, z: -2.4 },
      { geo: new THREE.BoxGeometry(0.12, 1.1, 0.12), color: 0xf2e9c8, y: 1.4, z: -2.4 },
      { geo: new THREE.BoxGeometry(0.45, 0.12, 0.12), color: 0xf2e9c8, y: 1.55, z: -2.4 },
    ];
    gableRoof(parts, 4.6, 6.8, 3.0, 0x7a4a36);
    parts.push({ geo: new THREE.BoxGeometry(1.7, 2.8, 1.7), color: WHITE, y: 4.3, z: 2.4 });
    parts.push({ geo: new THREE.BoxGeometry(0.8, 0.8, 0.12), color: 0x2c2c30, y: 5.0, z: 3.27 });
    parts.push({ geo: new THREE.ConeGeometry(1.35, 1.7, 4), color: 0x7a4a36, y: 6.55, z: 2.4, ry: Math.PI / 4 });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 0.8, 0.12), color: 0xf2e9c8, y: 7.75, z: 2.4 });
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.12, 0.12), color: 0xf2e9c8, y: 7.9, z: 2.4 });
    const cx = -1036, cz = -322, yaw = Math.PI;
    const mesh = staticMesh(parts);
    const cg = heightAt(cx, cz);
    mesh.position.set(cx, cg, cz);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    // door faces local +Z; yaw=π so door faces world -Z (street side for this site)
    addRoomWalls(cx, cz, yaw, W / 2 - 0.05, D / 2 - 0.05, cg + H + 0.3, DOOR / 2);
    addWalkable(cx, cz, yaw, W / 2 - 0.35, D / 2 - 0.35, cg + 0.14);
    addBuildingLights(cx, cz, cg, yaw, { w: 4.6, d: 6.8, h: 3.0, color: 0xfff1d8 });
  }

  // general store with porch — walk in through the front door
  {
    const W = 6.4, D = 5.2, H = 3.2, T = 0.3, DOOR = 1.5;
    const parts = [
      { geo: new THREE.BoxGeometry(W - 0.15, 0.14, D - 0.15), color: 0xc9b089, y: 0.08 },
      { geo: new THREE.BoxGeometry(W, H, T), color: 0xb98a5e, y: H / 2, z: -D / 2 + T / 2 },
      { geo: new THREE.BoxGeometry(T, H, D), color: 0xb98a5e, x: -W / 2 + T / 2, y: H / 2 },
      { geo: new THREE.BoxGeometry(T, H, D), color: 0xb98a5e, x: W / 2 - T / 2, y: H / 2 },
      { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: 0xb98a5e, x: -(DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry((W - DOOR) / 2, H, T), color: 0xb98a5e, x: (DOOR + W) / 4, y: H / 2, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry(DOOR + 0.15, 0.55, T), color: 0xb98a5e, y: H - 0.28, z: D / 2 - T / 2 },
      { geo: new THREE.BoxGeometry(W + 0.2, 0.18, D + 0.2), color: 0x6e5340, y: H + 0.12 },
      // tall false front with cornice
      { geo: new THREE.BoxGeometry(6.6, 4.4, 0.28), color: 0xd8c9a8, y: 2.2, z: 2.66 },
      { geo: new THREE.BoxGeometry(6.9, 0.3, 0.44), color: 0x8a6543, y: 4.45, z: 2.66 },
      { geo: new THREE.BoxGeometry(1.1, 1.2, 0.12), color: 0x9fd8f0, x: -1.9, y: 1.9, z: 2.84 },
      { geo: new THREE.BoxGeometry(1.1, 1.2, 0.12), color: 0x9fd8f0, x: 1.9, y: 1.9, z: 2.84 },
      { geo: new THREE.BoxGeometry(DOOR - 0.1, 2.15, 0.1), color: 0x5b4632, y: 1.1, z: D / 2 - 0.04 },
      // shelves + counter inside
      { geo: new THREE.BoxGeometry(2.4, 1.6, 0.45), color: 0x6e5340, x: -1.8, y: 1.0, z: -1.6 },
      { geo: new THREE.BoxGeometry(2.4, 1.6, 0.45), color: 0x6e5340, x: 1.8, y: 1.0, z: -1.6 },
      { geo: new THREE.BoxGeometry(2.8, 1.0, 0.8), color: 0x5b4632, y: 0.65, z: 0.2 },
      { geo: new THREE.BoxGeometry(0.35, 0.35, 0.35), color: 0xd9402e, x: -0.6, y: 1.3, z: 0.2 },
      { geo: new THREE.BoxGeometry(0.3, 0.4, 0.3), color: 0x2e6fd8, x: 0.5, y: 1.35, z: 0.15 },
      // porch: floor, posts, sloped roof
      { geo: new THREE.BoxGeometry(6.4, 0.3, 2.2), color: 0x8a6543, y: 0.35, z: 3.9 },
      { geo: new THREE.BoxGeometry(0.16, 2.2, 0.16), color: 0x6e5340, x: -2.9, y: 1.6, z: 4.85 },
      { geo: new THREE.BoxGeometry(0.16, 2.2, 0.16), color: 0x6e5340, x: 0, y: 1.6, z: 4.85 },
      { geo: new THREE.BoxGeometry(0.16, 2.2, 0.16), color: 0x6e5340, x: 2.9, y: 1.6, z: 4.85 },
      { geo: new THREE.BoxGeometry(6.8, 0.16, 2.6), color: 0x7a4a36, y: 2.95, z: 3.9, rx: 0.12 },
    ];
    const sx = -1008, sz = -292, yaw = 0;
    const mesh = staticMesh(parts);
    const g = heightAt(sx, sz);
    mesh.position.set(sx, g, sz);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    addRoomWalls(sx, sz, yaw, W / 2 - 0.05, D / 2 - 0.05, g + H + 0.3, DOOR / 2);
    addWalkable(sx, sz, yaw, W / 2 - 0.35, D / 2 - 0.35, g + 0.14);
    addWalkable(sx, sz + 3.9, yaw, 3.1, 1.0, g + 0.5); // porch
    addBuildingLights(sx, sz, g, yaw, { w: 6.4, d: 5.2, h: 3.0 });
    const sign = paintedSign(['GENERAL STORE'], {
      w: 4.6, h: 0.95, bg: '#9c2f24', fg: '#f0e6c8', sizes: [52], canvasW: 512, canvasH: 96,
    });
    sign.position.set(sx, g + 3.75, sz + 2.84);
    scene.add(sign);
  }

  // water tower on timber legs
  {
    const parts = [
      { geo: new THREE.CylinderGeometry(2.0, 2.0, 2.9, 10), color: 0x7a4a36, y: 6.6 },
      { geo: new THREE.ConeGeometry(2.3, 1.3, 10), color: 0x4a3526, y: 8.7 },
      { geo: new THREE.BoxGeometry(0.26, 1.6, 0.26), color: 0x5b4632, y: 4.6, x: 0.6, z: 0.6 }, // spout
    ];
    for (const [lx, lz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.32, 5.4, 0.32), color: 0x5b4632, x: lx, y: 2.7, z: lz });
    }
    parts.push({ geo: new THREE.BoxGeometry(3.4, 0.22, 0.22), color: 0x6e5340, y: 2.0, z: -1.3 });
    parts.push({ geo: new THREE.BoxGeometry(0.22, 0.22, 3.4), color: 0x6e5340, y: 2.0, x: 1.3 });
    placeBuilding(scene, staticMesh(parts), -988, -322, 0, 1.7, 1.7, 9.4);
  }

  // picket fences along the front yards
  {
    const parts = [];
    fenceRun(parts, -1044, -298, -1026, -298);
    fenceRun(parts, -996, -300, -978, -300);
    fenceRun(parts, -1044, -314, -1028, -314);
    fenceRun(parts, -978, -300, -978, -288);
    scene.add(staticMesh(parts));
  }

  // trailhead marker: this town guards the way to the Old Mine
  {
    const sign = paintedSign(['OLD MINE TRAIL'], {
      w: 3.2, h: 0.8, bg: '#5b4632', fg: '#f0e6c8', sizes: [44], canvasW: 512, canvasH: 96,
    });
    const g = heightAt(-1022, -308);
    sign.position.set(-1022, g + 1.75, -308);
    sign.rotation.y = Math.PI * 0.75; // pointing travelers southwest, up the spur
    scene.add(sign);
    const post = staticMesh([
      { geo: new THREE.BoxGeometry(0.16, 1.8, 0.16), color: 0x4a3526, x: -1022, y: g + 0.9, z: -308 },
    ]);
    scene.add(post);
  }
}

// =============================================================================
// 2. TRESTLE VIEW — hamlet with a stilt lookout facing the big trestle
// =============================================================================
function buildTrestleView(scene, rng) {
  // four cabins with stone chimneys
  const cabinSpots = [
    [-1012, 444, -0.4], [-1036, 458, 0.2], [-996, 420, Math.PI / 2], [-1018, 406, Math.PI],
  ];
  for (const [cx, cz, yaw] of cabinSpots) {
    const c = cabinMesh(rng);
    const g = placeBuilding(scene, c.mesh, cx, cz, yaw, c.halfW, c.halfL, c.topH);
    // cozy amber cabin windows after dark
    addBuildingLights(cx, cz, g, yaw, { w: c.halfW * 2 - 1.2, d: c.halfL * 2 - 0.4, h: 2.6, color: 0xffd9a0 });
  }

  // lookout platform on stilts, facing the trestle at [-1130, 385]
  const px = -1052, pz = 415;
  let fx = -1130 - px, fz = 385 - pz;
  const fl = Math.hypot(fx, fz); fx /= fl; fz /= fl;
  const yawF = Math.atan2(fx, fz);
  const g = heightAt(px, pz);
  const deckTop = g + 6.0;
  const TIMBER = 0x6b4f2e, DECK = 0x8a6f52, RAIL = 0x5c4a3a;
  {
    const parts = [
      { geo: new THREE.BoxGeometry(5, 0.4, 5), color: DECK, y: 5.8 },
      { geo: new THREE.ConeGeometry(3.2, 1.3, 4), color: 0x4a3526, y: 8.85, ry: Math.PI / 4 },
    ];
    for (const [lx, lz] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.34, 6.0, 0.34), color: TIMBER, x: lx, y: 3.0, z: lz });
    }
    // X cross-braces on two faces
    parts.push({ geo: new THREE.BoxGeometry(0.16, 4.8, 0.16), color: TIMBER, y: 2.6, z: 1.8, rz: 0.6 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 4.8, 0.16), color: TIMBER, y: 2.6, z: 1.8, rz: -0.6 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 4.8, 0.16), color: TIMBER, y: 2.6, z: -1.8, rz: 0.6 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 4.8, 0.16), color: TIMBER, y: 2.6, z: -1.8, rz: -0.6 });
    // railing posts (gap at -z where the stairs land)
    for (const [lx, lz] of [[-2.3, 2.3], [0, 2.3], [2.3, 2.3], [-2.3, 0], [2.3, 0], [-2.3, -2.3], [2.3, -2.3]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.12, 1.1, 0.12), color: RAIL, x: lx, y: 6.55, z: lz });
    }
    parts.push({ geo: new THREE.BoxGeometry(4.9, 0.12, 0.12), color: RAIL, y: 7.05, z: 2.3 });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 0.12, 4.9), color: RAIL, x: 2.3, y: 7.05 });
    parts.push({ geo: new THREE.BoxGeometry(0.12, 0.12, 4.9), color: RAIL, x: -2.3, y: 7.05 });
    parts.push({ geo: new THREE.BoxGeometry(1.6, 0.12, 0.12), color: RAIL, x: -1.6, y: 7.05, z: -2.3 });
    parts.push({ geo: new THREE.BoxGeometry(1.6, 0.12, 0.12), color: RAIL, x: 1.6, y: 7.05, z: -2.3 });
    // canopy posts
    for (const [lx, lz] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.14, 2.2, 0.14), color: TIMBER, x: lx, y: 7.1, z: lz });
    }
    // telescope on a tripod, aimed out the +z (trestle) side
    parts.push({ geo: new THREE.BoxGeometry(0.08, 1.2, 0.08), color: 0x3a3a3e, x: 0.7, y: 6.6, z: 0.62, rz: 0.32 });
    parts.push({ geo: new THREE.BoxGeometry(0.08, 1.2, 0.08), color: 0x3a3a3e, x: 1.1, y: 6.6, z: 0.62, rz: -0.32 });
    parts.push({ geo: new THREE.BoxGeometry(0.08, 1.2, 0.08), color: 0x3a3a3e, x: 0.9, y: 6.6, z: 0.34, rx: -0.32 });
    parts.push({ geo: new THREE.CylinderGeometry(0.13, 0.17, 1.25, 8), color: 0x8a6f3a, x: 0.9, y: 7.3, z: 0.7, rx: Math.PI / 2 + 0.14 });
    parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), color: 0x2c2c30, x: 0.9, y: 7.39, z: 0.08, rx: Math.PI / 2 + 0.14 });
    const platform = staticMesh(parts);
    platform.position.set(px, g, pz);
    platform.rotation.y = yawF;
    scene.add(platform);
    addWalkable(px, pz, yawF, 2.5, 2.5, deckTop);
  }

  // wooden stairs up — five walkable steps of 1m rises, then the deck
  {
    const parts = [];
    for (let i = 1; i <= 5; i++) {
      const dist = 3.15 + (5 - i) * 1.3;
      const sx = px - fx * dist, sz = pz - fz * dist;
      const gs = heightAt(sx, sz);
      const top = g + i;
      const hh = Math.max(0.6, top - (gs - 0.5));
      parts.push({ geo: new THREE.BoxGeometry(2.4, hh, 1.3), color: DECK, x: sx, y: top - hh / 2, z: sz, ry: yawF });
      addWalkable(sx, sz, yawF, 1.2, 0.65, top);
    }
    // handrail posts alongside
    for (let i = 1; i <= 5; i += 2) {
      const dist = 3.15 + (5 - i) * 1.3;
      const [rx1, rz1] = lw(px - fx * dist, pz - fz * dist, yawF, 1.35, 0);
      parts.push({ geo: new THREE.BoxGeometry(0.12, 1.0, 0.12), color: RAIL, x: rx1, y: g + i + 0.5, z: rz1 });
    }
    scene.add(staticMesh(parts));
  }
}

// =============================================================================
// 3. DUSTY WELLS — ghost town on the mesa (POP 0)
// =============================================================================
function buildDustyWells(scene, rng) {
  const GRAY1 = 0x7a6f60, GRAY2 = 0x6e6356, GRAY3 = 0x857968, DARK = 0x1c1713, ROOF = 0x5f574c;

  // 1) saloon with broken false front + sleeping prospector dummy on the porch
  {
    const parts = [
      { geo: new THREE.BoxGeometry(7, 3.2, 5.5), color: GRAY1, y: 1.6 },
      { geo: new THREE.BoxGeometry(6.8, 0.16, 5.6), color: ROOF, y: 3.32, rx: -0.05 },
      // false front, broken at the top: base + ragged fragments with a gap
      { geo: new THREE.BoxGeometry(7.2, 3.8, 0.26), color: GRAY3, y: 1.9, z: 2.85 },
      { geo: new THREE.BoxGeometry(2.6, 0.9, 0.26), color: GRAY3, x: -2.3, y: 4.25, z: 2.85 },
      { geo: new THREE.BoxGeometry(2.0, 0.65, 0.26), color: GRAY3, x: 2.4, y: 4.1, z: 2.85 },
      { geo: new THREE.BoxGeometry(1.3, 0.7, 0.26), color: GRAY2, x: 0.45, y: 4.0, z: 2.85, rz: 0.3 },
      // empty dark windows and door hole
      { geo: new THREE.BoxGeometry(1.0, 1.2, 0.12), color: DARK, x: -2.2, y: 2.0, z: 3.0 },
      { geo: new THREE.BoxGeometry(1.0, 1.2, 0.12), color: DARK, x: 2.2, y: 2.0, z: 3.0 },
      { geo: new THREE.BoxGeometry(1.4, 2.3, 0.12), color: DARK, y: 1.15, z: 3.0 },
      { geo: new THREE.BoxGeometry(0.9, 1.0, 0.12), color: DARK, x: 3.52, y: 2.0, z: 0.5, ry: Math.PI / 2 },
      // porch: floor, posts (one leaning), sagging roof
      { geo: new THREE.BoxGeometry(7, 0.3, 2.2), color: 0x6e6356, y: 0.35, z: 3.9 },
      { geo: new THREE.BoxGeometry(0.17, 2.3, 0.17), color: GRAY2, x: -3.1, y: 1.6, z: 4.85 },
      { geo: new THREE.BoxGeometry(0.17, 2.3, 0.17), color: GRAY2, x: 0.2, y: 1.55, z: 4.85, rz: 0.14 },
      { geo: new THREE.BoxGeometry(0.17, 2.3, 0.17), color: GRAY2, x: 3.1, y: 1.6, z: 4.85 },
      { geo: new THREE.BoxGeometry(7.3, 0.14, 2.6), color: ROOF, y: 2.9, z: 3.9, rx: 0.16, rz: 0.03 },
      // the sleeping prospector DUMMY, hat over his face, boots up
      { geo: new THREE.BoxGeometry(0.34, 0.26, 1.05), color: 0x6e5340, x: 1.55, y: 0.66, z: 3.95 },
      { geo: new THREE.BoxGeometry(0.34, 0.26, 1.05), color: 0x6e5340, x: 1.95, y: 0.66, z: 4.0 },
      { geo: new THREE.BoxGeometry(0.38, 0.32, 0.42), color: 0x4a3526, x: 1.55, y: 0.72, z: 4.55 },
      { geo: new THREE.BoxGeometry(0.38, 0.32, 0.42), color: 0x4a3526, x: 1.95, y: 0.72, z: 4.6 },
      { geo: new THREE.BoxGeometry(0.95, 0.42, 0.8), color: 0x6a7d8c, x: 1.75, y: 0.82, z: 3.3, rx: -0.35 },
      { geo: new THREE.BoxGeometry(0.8, 0.2, 0.3), color: 0x6a7d8c, x: 1.75, y: 1.0, z: 3.25, rx: -0.35 }, // folded arms
      { geo: new THREE.SphereGeometry(0.28, 7, 5), color: 0xd8a87c, x: 1.75, y: 1.06, z: 2.95 },
      { geo: new THREE.ConeGeometry(0.52, 0.45, 9), color: 0x8a6543, x: 1.75, y: 1.22, z: 2.9, rx: -1.15 }, // hat over the face
    ];
    placeBuilding(scene, staticMesh(parts), 620, -486, 0, 3.7, 2.9, 4.7);
  }

  // 2) leaning livery barn
  {
    const parts = [
      { geo: new THREE.BoxGeometry(8, 4.4, 6.5), color: GRAY2, y: 2.2 },
      { geo: new THREE.BoxGeometry(2.6, 3.2, 0.14), color: DARK, y: 1.6, z: 3.3 }, // big dark doorway
      { geo: new THREE.BoxGeometry(1.1, 1.0, 0.14), color: DARK, y: 3.6, z: 3.3 }, // hay loft hole
    ];
    gableRoof(parts, 8, 6.5, 4.4, ROOF);
    parts.pop(); // one roof panel missing — caved in
    const barn = staticMesh(parts);
    placeBuilding(scene, barn, 645, -470, Math.PI, 4.2, 3.5, 7.2);
    barn.rotation.z = 0.07; // the lean (yaw set by placeBuilding, z survives)
  }

  // 3) roofless ruin — three jagged walls
  {
    const parts = [
      { geo: new THREE.BoxGeometry(5.4, 2.6, 0.4), color: GRAY3, y: 1.3, z: -2.2 },
      { geo: new THREE.BoxGeometry(0.4, 2.2, 4.4), color: GRAY3, x: -2.5, y: 1.1 },
      { geo: new THREE.BoxGeometry(0.4, 1.4, 4.4), color: GRAY1, x: 2.5, y: 0.7 },
      { geo: new THREE.BoxGeometry(1.3, 0.9, 0.4), color: GRAY1, x: -1.6, y: 3.0, z: -2.2 }, // jagged tops
      { geo: new THREE.BoxGeometry(0.9, 0.6, 0.4), color: GRAY2, x: 1.4, y: 2.85, z: -2.2, rz: 0.25 },
      { geo: new THREE.BoxGeometry(1.0, 1.1, 0.12), color: DARK, x: -1.2, y: 1.6, z: -2.0 },
    ];
    placeBuilding(scene, staticMesh(parts), 598, -470, Math.PI, 2.9, 2.4, 3.4);
  }

  // 4) lone chimney on an old stone foundation + rubble
  {
    const parts = [
      { geo: new THREE.BoxGeometry(5, 0.55, 4), color: 0x8d8174, y: 0.27 },
      { geo: new THREE.BoxGeometry(1.0, 4.4, 1.0), color: 0x8d8d86, x: -1.8, y: 2.2, z: -1.2 },
      { geo: new THREE.BoxGeometry(1.25, 0.3, 1.25), color: 0x6f6f66, x: -1.8, y: 4.4, z: -1.2 },
      { geo: new THREE.DodecahedronGeometry(0.55, 0), color: GRAY2, x: 0.8, y: 0.8, z: 0.4 },
      { geo: new THREE.DodecahedronGeometry(0.42, 0), color: GRAY1, x: 1.6, y: 0.72, z: -0.8 },
      { geo: new THREE.BoxGeometry(1.6, 0.3, 0.5), color: GRAY3, x: 0.4, y: 0.7, z: 1.2, ry: 0.5 },
    ];
    placeBuilding(scene, staticMesh(parts), 606, -498, 0, 2.7, 2.2, 4.6);
  }

  // 5) house with half its roof gone
  {
    const parts = [
      { geo: new THREE.BoxGeometry(4.8, 2.7, 4.6), color: GRAY1, y: 1.35 },
      { geo: new THREE.BoxGeometry(0.95, 1.9, 0.12), color: DARK, y: 0.95, z: 2.36 },
      { geo: new THREE.BoxGeometry(0.95, 1.0, 0.12), color: DARK, x: 1.4, y: 1.8, z: 2.36 },
    ];
    gableRoof(parts, 4.8, 4.6, 2.7, ROOF);
    const half = parts.pop(); // remove one panel...
    half.geo = new THREE.BoxGeometry(2.0, 0.16, 2.4); // ...and leave a sagging scrap
    half.z = -1.0; half.rz = -0.7; half.y = 2.6;
    parts.push(half);
    placeBuilding(scene, staticMesh(parts), 636, -498, 0.3, 2.6, 2.5, 4.4);
  }

  // 6) collapsed cabin — a low pile of fallen timber
  {
    const parts = [
      { geo: new THREE.BoxGeometry(4.4, 0.5, 3.6), color: GRAY2, y: 0.3 },
      { geo: new THREE.BoxGeometry(4.0, 0.3, 2.0), color: GRAY1, y: 0.85, rz: 0.16, ry: 0.3 },
      { geo: new THREE.BoxGeometry(3.2, 0.3, 1.6), color: GRAY3, y: 1.25, rz: -0.2, ry: -0.4 },
      { geo: new THREE.BoxGeometry(0.4, 2.0, 0.4), color: GRAY2, x: 1.6, y: 1.0, z: -1.2, rz: 0.4 },
    ];
    placeBuilding(scene, staticMesh(parts), 586, -488, 1.2, 2.4, 2.0, 1.8);
  }

  // dried-up well
  {
    const parts = [
      { geo: new THREE.CylinderGeometry(1.1, 1.2, 0.9, 10), color: 0x8d8174, y: 0.45 },
      { geo: new THREE.CylinderGeometry(0.82, 0.82, 0.94, 10), color: 0x241d16, y: 0.46 },
      { geo: new THREE.BoxGeometry(0.18, 2.1, 0.18), color: GRAY2, x: -1.0, y: 1.05 },
      { geo: new THREE.BoxGeometry(0.18, 2.1, 0.18), color: GRAY2, x: 1.0, y: 1.05 },
      { geo: new THREE.BoxGeometry(2.5, 0.16, 0.16), color: GRAY2, y: 2.1 },
      { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x5c4a3a, y: 1.75 }, // frayed rope stub
    ];
    placeBuilding(scene, staticMesh(parts), 621, -468, 0.4, 1.3, 1.3, 2.2);
  }

  // boot-hill mound with old grave markers and a dead tree
  {
    const mx = 650, mz = -452;
    const g = heightAt(mx, mz);
    const parts = [
      { geo: domeGeo(7, 12), color: 0xc9a06b, x: mx, y: g - 0.1, z: mz, sy: 2.0 / 7 },
      { geo: new THREE.CylinderGeometry(0.16, 0.26, 2.6, 7), color: 0x5c4a3a, x: mx + 0.5, y: g + 3.0, z: mz - 0.5 },
      { geo: new THREE.BoxGeometry(1.6, 0.14, 0.14), color: 0x5c4a3a, x: mx + 1.1, y: g + 3.9, z: mz - 0.5, rz: 0.4 },
      { geo: new THREE.BoxGeometry(1.1, 0.12, 0.12), color: 0x6e5340, x: mx - 0.1, y: g + 3.5, z: mz - 0.4, rz: -0.6 },
    ];
    const markerSpots = [[-3.2, 1.6], [-1.4, 3.4], [1.2, 3.8], [3.0, 2.2], [-2.6, -2.4]];
    for (const [ox, oz] of markerSpots) {
      const d = Math.hypot(ox, oz);
      const my = g - 0.1 + 2.0 * Math.sqrt(Math.max(0, 1 - (d / 7) * (d / 7)));
      const tilt = (rng() - 0.5) * 0.3;
      parts.push({ geo: new THREE.BoxGeometry(0.5, 0.95, 0.12), color: 0x9a948a, x: mx + ox, y: my + 0.42, z: mz + oz, rz: tilt, ry: rng() * 0.6 });
      parts.push({ geo: new THREE.BoxGeometry(0.3, 0.2, 0.12), color: 0x9a948a, x: mx + ox - Math.sin(tilt) * 0.9, y: my + 0.95, z: mz + oz, rz: tilt, ry: rng() * 0.6 });
    }
    scene.add(staticMesh(parts));
  }

  // tumbleweeds — light brown spheres drifting around town
  {
    const parts = [];
    const taken = [[620, -486], [645, -470], [598, -470], [606, -498], [636, -498], [586, -488], [621, -468], [650, -452]];
    let placed = 0, tries = 0;
    while (placed < 8 && tries < 60) {
      tries++;
      const x = 618 + (rng() - 0.5) * 52;
      const z = -482 + (rng() - 0.5) * 44;
      if (taken.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 6)) continue;
      const r = 0.45 + rng() * 0.45;
      parts.push({ geo: new THREE.SphereGeometry(r, 7, 5), color: 0xbfa472, x, y: heightAt(x, z) + r * 0.8, z });
      placed++;
    }
    scene.add(staticMesh(parts));
  }

  // the cracked town sign
  {
    const sign = paintedSign(['DUSTY WELLS', '— POP 0 —'], {
      w: 4.6, h: 1.6, bg: '#6e5a44', fg: '#e8dcc2', sizes: [56, 38], canvasW: 512, canvasH: 192, crack: true,
    });
    const g = heightAt(608, -458);
    sign.position.set(608, g + 2.2, -458);
    sign.rotation.y = -0.5;
    sign.rotation.z = 0.06; // tired old lean
    scene.add(sign);
    // two weathered posts, rotated with the sign
    const [pa, pb] = [lw(608, -458, -0.5, -1.9, 0), lw(608, -458, -0.5, 1.9, 0)];
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.18, 2.6, 0.18), color: 0x5c4a3a, x: pa[0], y: g + 1.2, z: pa[1], ry: -0.5 },
      { geo: new THREE.BoxGeometry(0.18, 2.4, 0.18), color: 0x5c4a3a, x: pb[0], y: g + 1.1, z: pb[1], ry: -0.5, rz: 0.08 },
    ]));
  }
}

// =============================================================================
// 4. RAINBOW POOLS — terraced mineral hot springs above the river
// =============================================================================
const STEAM_MAT = new THREE.MeshLambertMaterial({
  color: 0xffffff, transparent: true, opacity: 0.5, flatShading: true, depthWrite: false,
});

function buildRainbowPools(scene, rng) {
  const pools = [
    { x: -1548, z: -484, r: 4.2, water: 0x3fd2c8 }, // turquoise
    { x: -1543, z: -495, r: 3.5, water: 0x1f9e8e }, // teal
    { x: -1537, z: -506, r: 2.9, water: 0xe08a3c }, // mineral orange
  ];
  const CREAM = 0xe8dcc2, CREAM2 = 0xd6c5a4;
  const parts = [];
  const wisps = [];
  let prevTop = Infinity;
  const tops = [];
  for (const p of pools) {
    const gp = heightAt(p.x, p.z);
    let top = Math.min(prevTop - 0.8, gp + 0.55);
    top = Math.max(top, gp - 0.6); // never bury a pool
    prevTop = top;
    tops.push(top);
    // wide mineral apron, stone rim, water disc
    const apronH = Math.max(0.8, top - 0.35 - (gp - 1.2));
    parts.push({ geo: new THREE.CylinderGeometry(p.r + 1.6, p.r + 2.4, apronH, 12), color: CREAM2, x: p.x, y: top - 0.35 - apronH / 2, z: p.z });
    const rimH = Math.max(1.0, top - (gp - 1.2));
    parts.push({ geo: new THREE.CylinderGeometry(p.r + 0.8, p.r + 1.3, rimH, 12), color: CREAM, x: p.x, y: top - rimH / 2, z: p.z });
    parts.push({ geo: new THREE.CylinderGeometry(p.r, p.r, 0.14, 14), color: p.water, x: p.x, y: top + 0.07, z: p.z });
    // little travertine knobs on the rim
    for (let k = 0; k < 5; k++) {
      const a = rng() * Math.PI * 2;
      parts.push({
        geo: new THREE.DodecahedronGeometry(0.3 + rng() * 0.25, 0), color: CREAM,
        x: p.x + Math.cos(a) * (p.r + 0.55), y: top + 0.1, z: p.z + Math.sin(a) * (p.r + 0.55),
      });
    }
    // steam wisps: translucent blobs on thin stems over the water
    for (let k = 0; k < 2; k++) {
      const a = rng() * Math.PI * 2, rr = rng() * p.r * 0.5;
      const wx = p.x + Math.cos(a) * rr, wz = p.z + Math.sin(a) * rr;
      const stemH = 1.1 + rng() * 0.9;
      wisps.push({ geo: new THREE.CylinderGeometry(0.05, 0.08, stemH, 5), color: 0xffffff, x: wx, y: top + 0.1 + stemH / 2, z: wz });
      wisps.push({ geo: new THREE.SphereGeometry(0.45 + rng() * 0.2, 6, 4), color: 0xffffff, x: wx, y: top + 0.15 + stemH, z: wz });
      wisps.push({ geo: new THREE.SphereGeometry(0.3, 6, 4), color: 0xffffff, x: wx + 0.3, y: top + 0.55 + stemH, z: wz + 0.2 });
    }
  }
  // stepping stones: down to the pools and between the terraces
  const stones = [
    { x: -1551.5, z: -476.5 }, { x: -1550, z: -480 },
    { x: -1545.5, z: -489.5, y: (tops[0] + tops[1]) / 2 + 0.1 },
    { x: -1540, z: -500.5, y: (tops[1] + tops[2]) / 2 + 0.1 },
    { x: -1534.5, z: -510.5 }, { x: -1532.5, z: -513.5 },
  ];
  for (const st of stones) {
    const sy = st.y !== undefined ? st.y : heightAt(st.x, st.z) + 0.18;
    parts.push({ geo: new THREE.CylinderGeometry(0.55, 0.7, 0.3, 7), color: 0xcfc3a6, x: st.x, y: sy, z: st.z, ry: rng() * Math.PI });
  }
  scene.add(staticMesh(parts));
  const steam = new THREE.Mesh(mergeParts(wisps), STEAM_MAT);
  steam.castShadow = false;
  scene.add(steam);
}

// =============================================================================
// 5. BONE HOLLOW — half-buried dinosaur skeleton in the horseshoe ravine
// =============================================================================
function buildBoneHollow(scene, rng) {
  const BONE = 0xe8e0cc, BONE2 = 0xdcd2ba;
  const cx = -2035, cz = -370;
  // spine runs away from the track overhead (track passes ~6m northeast)
  const fx = 0.93, fz = -0.37;
  const yaw = Math.atan2(fx, fz);
  const sp = (s) => [cx + fx * s, cz + fz * s];
  const parts = [];

  // rib cage: 7 ribs of bent boxes arched over the spine, some broken/sunken
  for (let i = 0; i < 7; i++) {
    const s = i * 1.0;
    const [rxw, rzw] = sp(s);
    const g = heightAt(rxw, rzw);
    const hs = 1.15 - 0.10 * Math.abs(i - 3); // tall amidships
    const sink = i === 0 ? -0.45 : 0;          // the tail-end rib has sunk in
    for (const side of [-1, 1]) {
      if (i === 5 && side === 1) continue;     // one rib snapped off — gone
      const [bx, bz] = lw(rxw, rzw, yaw, 1.45 * side, 0);
      parts.push({
        geo: new THREE.BoxGeometry(0.3, 2.4 * hs, 0.36), color: side > 0 ? BONE : BONE2,
        x: bx, y: g + 1.0 * hs + sink, z: bz, ry: yaw, rz: 0.55 * side,
      });
      const [tx, tz] = lw(rxw, rzw, yaw, 0.55 * side, 0);
      parts.push({
        geo: new THREE.BoxGeometry(0.28, 1.5 * hs, 0.32), color: BONE,
        x: tx, y: g + 2.1 * hs + sink, z: tz, ry: yaw, rz: 1.15 * side,
      });
    }
    // vertebra at each rib
    parts.push({ geo: new THREE.BoxGeometry(0.55, 0.45, 0.65), color: BONE2, x: rxw, y: g + 0.35 + sink, z: rzw, ry: yaw });
  }

  // long neck: chunky stepped vertebrae blocks climbing up and forward
  let headY = 0, headS = 0;
  for (let i = 0; i < 7; i++) {
    const s = 7.0 + i * 1.05;
    const [nx, nz] = sp(s);
    const g = heightAt(nx, nz);
    const y = g + 0.55 + i * 0.5;
    const w = 0.42 - i * 0.015;
    parts.push({ geo: new THREE.BoxGeometry(w, 0.5, 1.2), color: i % 2 ? BONE : BONE2, x: nx, y, z: nz, ry: yaw });
    headY = y; headS = s;
  }

  // skull: cranium + long snout + dark eye sockets + jaw
  {
    const s = headS + 1.0;
    const [hx, hz] = sp(s);
    const y = headY + 0.45;
    parts.push({ geo: new THREE.BoxGeometry(0.95, 0.8, 1.3), color: BONE, x: hx, y, z: hz, ry: yaw });
    const [sx2, sz2] = sp(s + 1.15);
    parts.push({ geo: new THREE.BoxGeometry(0.6, 0.45, 1.5), color: BONE, x: sx2, y: y - 0.12, z: sz2, ry: yaw });
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.18, 1.25), color: BONE2, x: sx2, y: y - 0.45, z: sz2, ry: yaw });
    for (const side of [-1, 1]) {
      const [ex, ez] = lw(hx, hz, yaw, 0.49 * side, 0.25);
      parts.push({ geo: new THREE.BoxGeometry(0.16, 0.28, 0.3), color: 0x1c1713, x: ex, y: y + 0.12, z: ez, ry: yaw });
    }
  }

  // scattered vertebrae & sunken tail bones poking out of the ravine floor
  const tailS = [-1.0, -1.9];
  for (const s of tailS) {
    const [tx2, tz2] = sp(s);
    parts.push({ geo: new THREE.BoxGeometry(0.45, 0.35, 0.6), color: BONE2, x: tx2, y: heightAt(tx2, tz2) + 0.16, z: tz2, ry: yaw });
  }
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2, d = 3 + rng() * 6;
    const sx3 = cx + fx * (rng() * 8) + Math.cos(a) * d;
    const sz3 = cz + fz * (rng() * 8) + Math.sin(a) * d;
    parts.push({
      geo: new THREE.BoxGeometry(0.3 + rng() * 0.25, 0.3, 0.4 + rng() * 0.2), color: rng() > 0.5 ? BONE : BONE2,
      x: sx3, y: heightAt(sx3, sz3) + 0.14, z: sz3, ry: rng() * Math.PI,
    });
  }

  // tiny red DIG SITE flag near the skull end, clear of the trestle bents
  const flagX = -2027, flagZ = -376;
  const fg = heightAt(flagX, flagZ);
  parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), color: 0xd9d9d9, x: flagX, y: fg + 0.95, z: flagZ });
  scene.add(staticMesh(parts));

  const flag = paintedSign(['DIG SITE'], {
    w: 1.2, h: 0.5, bg: '#c8372e', fg: '#ffffff', sizes: [52], canvasW: 256, canvasH: 96,
  });
  flag.position.set(flagX + 0.62, fg + 1.6, flagZ);
  flag.rotation.y = 0.4;
  scene.add(flag);
}

// =============================================================================
export function buildTowns(scene) {
  const rng = mulberry32(19990412); // stable layouts, era-appropriate seed
  buildCanyonGate(scene, rng);
  buildTrestleView(scene, rng);
  buildDustyWells(scene, rng);
  buildRainbowPools(scene, rng);
  buildBoneHollow(scene, rng);
  return {
    places: [
      { name: 'Canyon Gate', x: -1010, z: -300, kind: 'town' },
      { name: 'Trestle View', x: -1030, z: 430, kind: 'town' },
      { name: 'Dusty Wells', x: 620, z: -480, kind: 'secret' },
      { name: 'Rainbow Pools', x: -1545, z: -495, kind: 'secret' },
      { name: 'Bone Hollow', x: -2035, z: -370, kind: 'secret' },
    ],
  };
}
