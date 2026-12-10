// telluride.js — Telluride: a Victorian mining town tucked into a box canyon at
// the end of the Telluride Extension. A colorful false-front main street, a big
// white TELLURIDE hillside sign, the Heritage Railroad depot on the little
// vintage loop, a gondola climbing the south canyon wall, an old mine headframe
// with tailings on the north slope, and — at the canyon's dead end — Bridal
// Veil Falls with its famous powerhouse hut perched on the cliff top.
// Style: chunky low-poly, one merged vertex-colored mesh per object (PART_MAT),
// module-level shared materials only. Everything keeps >= 14m from the rail
// polylines (extension, return sweep, turnaround and heritage loop).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker, pushOffRails } from './world.js';
import { taperBoxGeo, roofGeo, domeGeo, wedgeGeo } from './shapes.js';
import { addressFacing } from './addresses.js';
const TSHOP = { kind: 'shop', name: 'Shop in Telluride' };

// --- module-level shared materials (never create materials in loops) ---------
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const MIST_MAT = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false });
const FALL_MAT = new THREE.MeshLambertMaterial({ color: 0xf2fbff, emissive: 0x36505c, transparent: true, opacity: 0.93 });
const POOL_MAT = new THREE.MeshLambertMaterial({ color: 0xa8d8e8, transparent: true, opacity: 0.85 });
const SIGN_SIDE_MAT = new THREE.MeshLambertMaterial({ color: 0x4a3526 });

// palette
const WOOD = 0x8a6543, WOOD_DARK = 0x5b4632, WOOD_DEEP = 0x4a3526;
const TRIM = 0xf0e6c8, CREAM = 0xece4d2, WHITE = 0xf4f4ee;
const SANDSTONE = 0x9e4a3a, TEAL = 0x3f8f8a, MUSTARD = 0xc9a23a, PLUM = 0x8a4a6b;
const SAGE = 0x9db680, OXIDE = 0x8a3c30;
const GLASS = 0x9fd8f0, WARM = 0xffd98a;
const STONE = 0x8d9298, STONE_D = 0x6f7276, STONE_DD = 0x55585d;
const STEEL = 0x4a4f55, RED = 0xc23b2e, LAMP_GREEN = 0x2e4638;
const DECK = 0x9a7148;
const CHOC = 0x4a2d18, CHOC_LT = 0x6b4326, COCOA = 0x9c7a52, GOLD = 0xe8c96a, CANDY = 0xe7a6c0;

// --- shared helpers -----------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// rotate a local (lx, lz) offset by yaw → world offset (matches mesh ry)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// orient a Z-long box along (dx,dy,dz) — works with mergeParts' XYZ euler
function alignZ(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  const sx = Math.max(-1, Math.min(1, dx / len));
  return { rx: Math.atan2(-dy, dz), ry: Math.asin(sx), len };
}

// canvas-painted board sign (towns.js style, shared dark side material)
function paintedSign(lines, opt = {}) {
  const W = opt.canvasW || 512, H = opt.canvasH || 128;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#5b4632';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = opt.fg || '#f0e6c8'; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = opt.fg || '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    const size = opt.sizes ? opt.sizes[i] : 46;
    ctx.font = `bold ${size}px Georgia, serif`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(opt.w || 4.4, opt.h || 1.0, 0.14),
    [SIGN_SIDE_MAT, SIGN_SIDE_MAT, SIGN_SIDE_MAT, SIGN_SIDE_MAT, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// gable roof, ridge along X (for the long depot)
function gableRoofX(parts, w, d, baseY, color) {
  const half = d / 2, slope = 0.58;
  const panel = Math.hypot(half + 0.4, (half + 0.4) * slope);
  parts.push({ geo: new THREE.BoxGeometry(w + 1.4, 0.16, panel), color, z: -half / 2 - 0.05, y: baseY + (half * slope) / 2, rx: -Math.atan(slope) });
  parts.push({ geo: new THREE.BoxGeometry(w + 1.4, 0.16, panel), color, z: half / 2 + 0.05, y: baseY + (half * slope) / 2, rx: Math.atan(slope) });
}

// white picket fence run between two world points, posts on the ground
function fenceRun(parts, x0, z0, x1, z1) {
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

// the common Victorian false-front shop shell, local coords, front at +z
function shopShell(opt) {
  const { w, d, h, ffH, wall, front, trim } = opt;
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, d), color: wall, y: h / 2 },
    { geo: new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), color: WOOD_DEEP, y: h + 0.06 },
    // tall false front with layered cornice
    { geo: new THREE.BoxGeometry(w + 0.4, ffH, 0.28), color: front, y: ffH / 2, z: d / 2 + 0.14 },
    { geo: new THREE.BoxGeometry(w + 0.7, 0.32, 0.46), color: trim, y: ffH + 0.05, z: d / 2 + 0.14 },
    { geo: new THREE.BoxGeometry(w + 0.5, 0.16, 0.38), color: trim, y: ffH - 0.55, z: d / 2 + 0.14 },
  ];
  if (!opt.noDoor)
    parts.push({ geo: new THREE.BoxGeometry(1.2, 2.05, 0.14), color: WOOD_DEEP, y: 1.02, z: d / 2 + 0.3 });
  if (!opt.noWindows) {
    parts.push({ geo: new THREE.BoxGeometry(w * 0.24, 1.25, 0.12), color: GLASS, x: -w * 0.27, y: 1.7, z: d / 2 + 0.3 });
    parts.push({ geo: new THREE.BoxGeometry(w * 0.24, 1.25, 0.12), color: GLASS, x: w * 0.27, y: 1.7, z: d / 2 + 0.3 });
    parts.push({ geo: new THREE.BoxGeometry(w * 0.28, 0.1, 0.14), color: trim, x: -w * 0.27, y: 2.4, z: d / 2 + 0.3 });
    parts.push({ geo: new THREE.BoxGeometry(w * 0.28, 0.1, 0.14), color: trim, x: w * 0.27, y: 2.4, z: d / 2 + 0.3 });
  }
  return parts;
}

// covered boardwalk porch in front of a shop, local coords
function addPorch(parts, w, d) {
  parts.push({ geo: new THREE.BoxGeometry(w, 0.28, 2.1), color: WOOD, y: 0.3, z: d / 2 + 1.2 });
  for (const px of [-w / 2 + 0.3, 0, w / 2 - 0.3])
    parts.push({ geo: new THREE.BoxGeometry(0.16, 2.3, 0.16), color: WOOD_DARK, x: px, y: 1.55, z: d / 2 + 2.1 });
  parts.push({ geo: new THREE.BoxGeometry(w + 0.4, 0.14, 2.6), color: WOOD_DEEP, y: 2.95, z: d / 2 + 1.35, rx: 0.12 });
}

// a gas lamp at a world spot: dark-green post into postParts, head into glowParts
function gasLamp(postParts, glowParts, x, z) {
  const g = heightAt(x, z);
  postParts.push({ geo: new THREE.BoxGeometry(0.5, 0.3, 0.5), color: STONE_D, x, y: g + 0.15, z });
  postParts.push({ geo: new THREE.CylinderGeometry(0.07, 0.1, 2.7, 8), color: LAMP_GREEN, x, y: g + 1.6, z });
  postParts.push({ geo: new THREE.BoxGeometry(0.4, 0.06, 0.4), color: LAMP_GREEN, x, y: g + 2.84, z });
  postParts.push({ geo: new THREE.ConeGeometry(0.3, 0.32, 4), color: LAMP_GREEN, x, y: g + 3.5, z, ry: Math.PI / 4 });
  glowParts.push({ geo: new THREE.BoxGeometry(0.3, 0.42, 0.3), color: WARM, x, y: g + 3.1, z });
}

// boxy white hillside letters (segment font), pushed into parts at world coords
function letterParts(parts, ch, ox, oz) {
  const g = heightAt(ox, oz);
  const y0 = g + 0.9;
  const H = 5.4, T = 0.9, w = 3.4;
  const bar = (cx, cy, bw, bh, rz) =>
    parts.push({ geo: new THREE.BoxGeometry(bw, bh, 0.45), color: WHITE, x: ox + cx, y: y0 + cy, z: oz, rz: rz || 0 });
  const side = (w - T) / 2;
  switch (ch) {
    case 'T': bar(0, H - T / 2, w, T); bar(0, (H - T) / 2, T, H - T); break;
    case 'E': bar(-side, H / 2, T, H); bar(0.2, H - T / 2, w - 0.5, T); bar(0.1, H / 2, w - 0.9, T); bar(0.2, T / 2, w - 0.5, T); break;
    case 'L': bar(-side, H / 2, T, H); bar(0.2, T / 2, w - 0.5, T); break;
    case 'U': bar(-side, H / 2 + 0.3, T, H - 0.6); bar(side, H / 2 + 0.3, T, H - 0.6); bar(0, T / 2, w, T); break;
    case 'R':
      bar(-side, H / 2, T, H); bar(0.2, H - T / 2, w - 0.5, T);
      bar(side, H * 0.75, T, H / 2); bar(0.1, H / 2, w - 0.9, T);
      bar(0.55, H / 4, T * 0.95, H / 2 + 0.4, -0.42); break;
    case 'I': bar(0, H / 2, T, H); bar(0, H - T / 2, w * 0.7, T); bar(0, T / 2, w * 0.7, T); break;
    case 'D':
      bar(-side, H / 2, T, H); bar(-0.2, H - T / 2, w - 1.0, T);
      bar(-0.2, T / 2, w - 1.0, T); bar(side - 0.15, H / 2, T, H - 1.1); break;
  }
  // mounting posts behind
  parts.push({ geo: new THREE.BoxGeometry(0.18, 1.4, 0.18), color: 0x6e5a44, x: ox - 1.0, y: g + 0.6, z: oz + 0.32 });
  parts.push({ geo: new THREE.BoxGeometry(0.18, 1.4, 0.18), color: 0x6e5a44, x: ox + 1.0, y: g + 0.6, z: oz + 0.32 });
}

// =============================================================================
// 1. VICTORIAN MAIN STREET — two facing rows angled with the rail line
// =============================================================================
// street frame: u = (-0.9724,-0.2334) along the canyon, rows face each other
const YAW_A = 2.9058;   // rail-side row, fronts face the street (-z-ish)
const YAW_B = -0.2358;  // heritage-side row, fronts face back (+z-ish)

function buildMainStreet(scene) {
  // --- BANK (red sandstone, stepped parapet, arched windows) — row A
  {
    const w = 7, d = 5.4, h = 4.4;
    const parts = [
      { geo: new THREE.BoxGeometry(w, h, d), color: SANDSTONE, y: h / 2 },
      { geo: new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), color: STONE_DD, y: h + 0.06 },
      // stepped stone parapet
      { geo: new THREE.BoxGeometry(w + 0.4, 1.5, 0.34), color: SANDSTONE, y: h + 0.75, z: d / 2 + 0.17 },
      { geo: new THREE.BoxGeometry(3.0, 0.85, 0.4), color: SANDSTONE, y: h + 1.9, z: d / 2 + 0.17 },
      { geo: new THREE.BoxGeometry(3.4, 0.26, 0.5), color: CREAM, y: h + 2.4, z: d / 2 + 0.17 },
      { geo: new THREE.BoxGeometry(w + 0.8, 0.3, 0.5), color: CREAM, y: h + 1.55, z: d / 2 + 0.17 },
      // cream quoins up the front corners
      { geo: new THREE.BoxGeometry(0.5, h, 0.36), color: CREAM, x: -w / 2 + 0.1, y: h / 2, z: d / 2 + 0.12 },
      { geo: new THREE.BoxGeometry(0.5, h, 0.36), color: CREAM, x: w / 2 - 0.1, y: h / 2, z: d / 2 + 0.12 },
      // arched doorway with stone steps
      { geo: new THREE.BoxGeometry(1.5, 2.2, 0.2), color: WOOD_DEEP, y: 1.1, z: d / 2 + 0.22 },
      { geo: roofGeo(1.5, 0.7, 0.2, 10), color: CREAM, y: 2.2, z: d / 2 + 0.22 },
      { geo: new THREE.BoxGeometry(2.2, 0.3, 1.0), color: STONE, y: 0.15, z: d / 2 + 0.7 },
    ];
    for (const wx of [-2.3, 2.3]) { // arched windows
      parts.push({ geo: new THREE.BoxGeometry(1.1, 1.6, 0.14), color: GLASS, x: wx, y: 2.0, z: d / 2 + 0.22 });
      parts.push({ geo: roofGeo(1.1, 0.5, 0.14, 10), color: GLASS, x: wx, y: 2.8, z: d / 2 + 0.22 });
      parts.push({ geo: new THREE.BoxGeometry(1.4, 0.16, 0.2), color: CREAM, x: wx, y: 1.18, z: d / 2 + 0.22 });
    }
    const g = placeBuilding(scene, staticMesh(parts), -3551.1, -1241.7, YAW_A, w / 2 + 0.3, d / 2 + 0.3, h + 2.5);
    const sign = paintedSign(['BANK'], { w: 2.9, h: 0.9, bg: '#243a26', fg: '#e8c96a', sizes: [56], canvasH: 96 });
    const [sx, sz] = lw(-3551.1, -1241.7, YAW_A, 0, d / 2 + 0.5);
    sign.position.set(sx, g + 3.6, sz);
    sign.rotation.y = YAW_A;
    scene.add(sign);
  }

  // --- GENERAL STORE (sage green, porch, barrels) — row A
  {
    const w = 6.4, d = 5.2, h = 3.3, ffH = 4.7;
    const parts = shopShell({ w, d, h, ffH, wall: SAGE, front: 0xb0c694, trim: TRIM });
    addPorch(parts, w, d);
    parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.38, 0.95, 9), color: WOOD, x: -2.3, y: 0.92, z: d / 2 + 1.5 });
    parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.38, 0.95, 9), color: WOOD_DARK, x: -1.55, y: 0.92, z: d / 2 + 1.7 });
    parts.push({ geo: new THREE.BoxGeometry(0.9, 0.6, 0.7), color: 0xc9b08a, x: 2.3, y: 0.74, z: d / 2 + 1.5 }); // crate
    const g = placeBuilding(scene, staticMesh(parts), -3531.7, -1237.1, YAW_A, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
    const sign = paintedSign(['GENERAL STORE'], { w: 4.6, h: 0.95, bg: '#9c2f24', fg: '#f0e6c8', sizes: [50], canvasH: 96 });
    const [sx, sz] = lw(-3531.7, -1237.1, YAW_A, 0, d / 2 + 0.36);
    sign.position.set(sx, g + 3.95, sz);
    sign.rotation.y = YAW_A;
    scene.add(sign);
  }

  // --- SHERIFF OFFICE (small, barred window, star) — row A
  {
    const w = 5, d = 4.4, h = 3.1, ffH = 4.2;
    const parts = shopShell({ w, d, h, ffH, wall: 0x9b7a52, front: 0xb08a5e, trim: TRIM, noWindows: true });
    parts.push({ geo: new THREE.BoxGeometry(1.2, 1.0, 0.12), color: GLASS, x: 1.5, y: 1.95, z: d / 2 + 0.3 });
    for (const bx of [-0.32, 0, 0.32]) // jail bars
      parts.push({ geo: new THREE.BoxGeometry(0.08, 1.05, 0.08), color: 0x2c2c30, x: 1.5 + bx, y: 1.95, z: d / 2 + 0.4 });
    // tin star above the door (two rotated boxes)
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.08), color: TRIM, x: -1.2, y: 2.5, z: d / 2 + 0.36 });
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.08), color: TRIM, x: -1.2, y: 2.5, z: d / 2 + 0.36, rz: Math.PI / 4 });
    const g = placeBuilding(scene, staticMesh(parts), -3509.8, -1231.7, YAW_A, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
    const sign = paintedSign(['SHERIFF'], { w: 3.2, h: 0.85, bg: '#3a3a3e', fg: '#e8e0cc', sizes: [52], canvasH: 96 });
    const [sx, sz] = lw(-3509.8, -1231.7, YAW_A, 0, d / 2 + 0.36);
    sign.position.set(sx, g + 3.55, sz);
    sign.rotation.y = YAW_A;
    scene.add(sign);
  }

  // --- GRAND HOTEL (two-story with full balcony) — row A
  {
    const w = 8, d = 5.6, h = 6.2, ffH = 7.7;
    const parts = [
      { geo: new THREE.BoxGeometry(w, h, d), color: 0xb84a42, y: h / 2 },
      { geo: new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.2), color: WOOD_DEEP, y: h + 0.06 },
      { geo: new THREE.BoxGeometry(w + 0.4, ffH, 0.28), color: 0xc9655c, y: ffH / 2, z: d / 2 + 0.14 },
      { geo: new THREE.BoxGeometry(w + 0.8, 0.34, 0.5), color: TRIM, y: ffH + 0.05, z: d / 2 + 0.14 },
      { geo: new THREE.BoxGeometry(w + 0.5, 0.16, 0.4), color: TRIM, y: ffH - 0.6, z: d / 2 + 0.14 },
      // ground floor: double door + windows
      { geo: new THREE.BoxGeometry(1.8, 2.1, 0.14), color: WOOD_DEEP, y: 1.05, z: d / 2 + 0.3 },
      { geo: new THREE.BoxGeometry(1.3, 1.3, 0.12), color: GLASS, x: -2.5, y: 1.75, z: d / 2 + 0.3 },
      { geo: new THREE.BoxGeometry(1.3, 1.3, 0.12), color: GLASS, x: 2.5, y: 1.75, z: d / 2 + 0.3 },
      // balcony deck + railing + upstairs door & windows
      { geo: new THREE.BoxGeometry(w + 0.6, 0.22, 1.7), color: WOOD, y: 3.25, z: d / 2 + 0.95 },
      { geo: new THREE.BoxGeometry(1.3, 1.9, 0.14), color: WOOD_DEEP, y: 4.3, z: d / 2 + 0.3 },
      { geo: new THREE.BoxGeometry(1.2, 1.15, 0.12), color: GLASS, x: -2.6, y: 4.5, z: d / 2 + 0.3 },
      { geo: new THREE.BoxGeometry(1.2, 1.15, 0.12), color: GLASS, x: 2.6, y: 4.5, z: d / 2 + 0.3 },
    ];
    for (let i = 0; i <= 8; i++) // balcony pickets
      parts.push({ geo: new THREE.BoxGeometry(0.09, 0.85, 0.09), color: TRIM, x: -w / 2 + 0.2 + i * (w - 0.4) / 8, y: 3.78, z: d / 2 + 1.7 });
    parts.push({ geo: new THREE.BoxGeometry(w + 0.6, 0.12, 0.12), color: TRIM, y: 4.22, z: d / 2 + 1.7 });
    for (const px of [-w / 2 + 0.35, w / 2 - 0.35]) { // posts to the boardwalk
      parts.push({ geo: new THREE.BoxGeometry(0.18, 3.2, 0.18), color: TRIM, x: px, y: 1.6, z: d / 2 + 1.62 });
      parts.push({ geo: new THREE.BoxGeometry(0.18, 3.2, 0.18), color: TRIM, x: px, y: 5.0, z: d / 2 + 1.62 });
    }
    parts.push({ geo: new THREE.BoxGeometry(w + 0.8, 0.16, 2.3), color: WOOD_DEEP, y: 6.7, z: d / 2 + 1.0, rx: 0.1 }); // balcony roof
    parts.push({ geo: new THREE.BoxGeometry(w, 0.26, 2.0), color: WOOD, y: 0.3, z: d / 2 + 1.1 });                     // boardwalk
    const hotel = staticMesh(parts);
    hotel.add(new THREE.Mesh(mergeParts([
      { geo: new THREE.BoxGeometry(1.0, 0.9, 0.1), color: WARM, x: -2.5, y: 1.75, z: d / 2 + 0.34 },
      { geo: new THREE.BoxGeometry(0.9, 0.8, 0.1), color: WARM, x: 2.6, y: 4.5, z: d / 2 + 0.34 },
    ]), GLOW_MAT));
    const g = placeBuilding(scene, hotel, -3490.9, -1227.3, YAW_A, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, { kind: 'shop', name: 'Hotel, Telluride' });
    const sign = paintedSign(['GRAND HOTEL'], { w: 4.4, h: 0.95, bg: '#6b2d52', fg: '#f0e6c8', sizes: [48], canvasH: 96 });
    const [sx, sz] = lw(-3490.9, -1227.3, YAW_A, 0, d / 2 + 0.38);
    sign.position.set(sx, g + 6.85, sz);
    sign.rotation.y = YAW_A;
    scene.add(sign);
  }

  // --- SALOON (mustard, porch, swinging doors) — row B
  {
    const w = 6.5, d = 5, h = 3.4, ffH = 4.9;
    const parts = shopShell({ w, d, h, ffH, wall: MUSTARD, front: 0xd8b44e, trim: WOOD_DEEP, noDoor: true });
    addPorch(parts, w, d);
    // doorway opening with two swinging half-doors
    parts.push({ geo: new THREE.BoxGeometry(1.6, 2.2, 0.16), color: 0x2c2018, y: 1.1, z: d / 2 + 0.26 });
    parts.push({ geo: new THREE.BoxGeometry(0.62, 1.05, 0.07), color: WOOD, x: -0.48, y: 1.25, z: d / 2 + 0.46, ry: 0.55 });
    parts.push({ geo: new THREE.BoxGeometry(0.62, 1.05, 0.07), color: WOOD, x: 0.48, y: 1.25, z: d / 2 + 0.46, ry: -0.55 });
    const saloon = staticMesh(parts);
    saloon.add(new THREE.Mesh(mergeParts([
      { geo: new THREE.BoxGeometry(1.35, 1.0, 0.1), color: WARM, x: -w * 0.27, y: 1.7, z: d / 2 + 0.34 },
      { geo: new THREE.BoxGeometry(1.35, 1.0, 0.1), color: WARM, x: w * 0.27, y: 1.7, z: d / 2 + 0.34 },
    ]), GLOW_MAT));
    const g = placeBuilding(scene, saloon, -3537.4, -1255.9, YAW_B, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
    const sign = paintedSign(['SALOON'], { w: 3.6, h: 1.0, bg: '#4a2418', fg: '#e8c96a', sizes: [58], canvasH: 96 });
    const [sx, sz] = lw(-3537.4, -1255.9, YAW_B, 0, d / 2 + 0.36);
    sign.position.set(sx, g + 4.1, sz);
    sign.rotation.y = YAW_B;
    scene.add(sign);
  }

  // --- ASSAY OFFICE (teal) — row B
  {
    const w = 4.6, d = 4.2, h = 3.0, ffH = 4.1;
    const parts = shopShell({ w, d, h, ffH, wall: TEAL, front: 0x55a39e, trim: TRIM });
    // gold scale emblem over the door
    parts.push({ geo: new THREE.BoxGeometry(0.7, 0.1, 0.1), color: 0xe8c96a, y: 2.55, z: d / 2 + 0.36 });
    parts.push({ geo: new THREE.BoxGeometry(0.1, 0.32, 0.1), color: 0xe8c96a, y: 2.4, z: d / 2 + 0.36 });
    const g = placeBuilding(scene, staticMesh(parts), -3518.0, -1251.2, YAW_B, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
    const sign = paintedSign(['ASSAY OFFICE'], { w: 3.6, h: 0.85, bg: '#1f4a47', fg: '#f0e6c8', sizes: [44], canvasH: 96 });
    const [sx, sz] = lw(-3518.0, -1251.2, YAW_B, 0, d / 2 + 0.36);
    sign.position.set(sx, g + 3.45, sz);
    sign.rotation.y = YAW_B;
    scene.add(sign);
  }

  // --- BARBER SHOP (plum, candy-stripe pole) — row B
  {
    const w = 4.6, d = 4.2, h = 3.0, ffH = 4.0;
    const parts = shopShell({ w, d, h, ffH, wall: PLUM, front: 0xa05f82, trim: TRIM });
    // striped barber pole by the door
    parts.push({ geo: new THREE.BoxGeometry(0.12, 1.4, 0.12), color: STEEL, x: 1.6, y: 1.7, z: d / 2 + 0.4 });
    for (let i = 0; i < 5; i++)
      parts.push({ geo: new THREE.BoxGeometry(0.3, 0.19, 0.3), color: i % 2 ? WHITE : RED, x: 1.6, y: 1.3 + i * 0.19, z: d / 2 + 0.4, ry: i * 0.5 });
    parts.push({ geo: new THREE.BoxGeometry(0.34, 0.12, 0.34), color: 0xe8c96a, x: 1.6, y: 2.32, z: d / 2 + 0.4 });
    placeBuilding(scene, staticMesh(parts), -3498.6, -1246.6, YAW_B, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
  }

  // --- gas lamps down both sides of the street
  {
    const postParts = [], glowParts = [];
    for (const [x, z] of [
      [-3496.1, -1231.6], [-3493.5, -1242.3], [-3512.6, -1235.6], [-3510.0, -1246.2],
      [-3530.0, -1239.8], [-3527.4, -1250.4], [-3546.5, -1243.7], [-3543.9, -1254.4],
    ]) gasLamp(postParts, glowParts, x, z);
    scene.add(staticMesh(postParts));
    scene.add(new THREE.Mesh(mergeParts(glowParts), GLOW_MAT));
  }

  // --- picket fences along the back yards
  {
    const parts = [];
    fenceRun(parts, -3548, -1264, -3530, -1259.8);
    fenceRun(parts, -3524, -1258.6, -3506, -1254.4);
    fenceRun(parts, -3560, -1237, -3546, -1233.6);
    scene.add(staticMesh(parts));
  }

  // --- big white TELLURIDE letters up the north slope
  {
    const parts = [];
    const word = 'TELLURIDE';
    for (let i = 0; i < word.length; i++) letterParts(parts, word[i], -3566 + i * 5.5, -1326);
    scene.add(staticMesh(parts));
  }
}

// =============================================================================
// 2. BRIDAL VEIL FALLS — stone cliff, white cascades, mist, powerhouse hut
// =============================================================================
function buildFalls(scene, puffs) {
  // (20 m south of where it first stood: the yard lead ran through its north wing and the main line
  // brushed the wing's corner)
  const CX = -3782, CZ = -1218;
  const YAW_C = 1.4466;            // local +z faces back up the canyon toward town
  const g0 = heightAt(CX, CZ);
  const topY = g0 + 36;
  const ledgeY = g0 + 19;

  // --- the cliff: stacked stone slabs + angled wings + cap ---------------------
  const cliff = [
    { geo: taperBoxGeo(46, 9, 42, 8, 13), color: STONE, y: g0 + 6.5 },
    { geo: taperBoxGeo(42, 8, 38, 7, 12), color: STONE_D, y: g0 + 18.5 },
    { geo: taperBoxGeo(38, 7, 34, 6.4, 11), color: STONE, y: g0 + 30.5 },
    { geo: new THREE.BoxGeometry(34, 1.6, 7.2), color: STONE_DD, y: topY + 0.6 },
    // dark water-stained streak behind the falls
    { geo: new THREE.BoxGeometry(5.5, 34, 0.5), color: 0x4b4f54, y: g0 + 17.5, z: 3.9 },
    // mid ledge where the cascade breaks
    { geo: new THREE.BoxGeometry(7, 1.6, 2.6), color: STONE_DD, y: ledgeY, z: 4.4 },
    // canyon-wall wings angled back on both sides
    { geo: taperBoxGeo(20, 8, 16, 7, 26), color: STONE_D, x: -29, y: g0 + 13, z: -3.5, ry: 0.5 },
    { geo: taperBoxGeo(20, 8, 16, 7, 26), color: STONE, x: 29, y: g0 + 13, z: -3.5, ry: -0.5 },
    // rubble at the foot
    { geo: domeGeo(2.6, 10), color: STONE_D, x: -10, y: g0, z: 6 },
    { geo: domeGeo(1.9, 10), color: STONE, x: 11, y: g0, z: 6.5 },
  ];
  // --- the famous powerhouse hut perched over the crest (cap top = topY+1.4) ---
  const PH_X = 7, PH_Z = 2.2;
  cliff.push({ geo: new THREE.BoxGeometry(0.3, 4.5, 0.3), color: WOOD_DARK, x: PH_X - 1.3, y: topY - 0.8, z: PH_Z + 1.2 });
  cliff.push({ geo: new THREE.BoxGeometry(0.3, 4.5, 0.3), color: WOOD_DARK, x: PH_X + 1.3, y: topY - 0.8, z: PH_Z + 1.2 });
  cliff.push({ geo: new THREE.BoxGeometry(4.2, 0.3, 3.6), color: WOOD_DEEP, x: PH_X, y: topY + 1.55, z: PH_Z });
  cliff.push({ geo: new THREE.BoxGeometry(3.6, 2.6, 3.0), color: CREAM, x: PH_X, y: topY + 3.0, z: PH_Z });
  cliff.push({ geo: taperBoxGeo(4.2, 3.6, 1.6, 1.2, 1.5), color: 0x6b3f33, x: PH_X, y: topY + 5.05, z: PH_Z });
  cliff.push({ geo: new THREE.BoxGeometry(0.8, 1.0, 0.1), color: GLASS, x: PH_X - 0.9, y: topY + 3.25, z: PH_Z + 1.51 });
  cliff.push({ geo: new THREE.BoxGeometry(0.8, 1.0, 0.1), color: GLASS, x: PH_X + 0.9, y: topY + 3.25, z: PH_Z + 1.51 });
  cliff.push({ geo: new THREE.BoxGeometry(0.7, 1.5, 0.1), color: WOOD_DEEP, x: PH_X, y: topY + 2.5, z: PH_Z + 1.51 });
  // penstock pipe running from the hut down the cliff face
  cliff.push({ geo: new THREE.CylinderGeometry(0.22, 0.22, 15, 8), color: 0x3a3f44, x: PH_X + 0.6, y: topY - 7.5, z: 3.6, rz: 0.06 });

  const gPoolW = lw(CX, CZ, YAW_C, 0, 7);
  const gP = heightAt(gPoolW[0], gPoolW[1]);
  // splash-pool boulders ringing the water
  for (const [rx, rz, rr] of [[-6.5, 9.5, 1.6], [6.8, 10, 1.9], [-3, 12.5, 1.2], [3.5, 13, 1.4], [8.5, 6, 1.3], [-8.5, 6.5, 1.5]]) {
    const [wx, wz] = lw(CX, CZ, YAW_C, rx, rz);
    cliff.push({ geo: domeGeo(rr, 9), color: STONE, x: rx, y: heightAt(wx, wz) + 0.1, z: rz });
  }
  const cliffMesh = staticMesh(cliff);
  cliffMesh.position.set(CX, 0, CZ);
  cliffMesh.rotation.y = YAW_C;
  scene.add(cliffMesh);
  addBlocker(CX, CZ, YAW_C, 24, 5.5, topY);
  const [w1x, w1z] = lw(CX, CZ, YAW_C, -29, -3.5);
  addBlocker(w1x, w1z, YAW_C + 0.5, 10.5, 4.5, g0 + 26);
  const [w2x, w2z] = lw(CX, CZ, YAW_C, 29, -3.5);
  addBlocker(w2x, w2z, YAW_C - 0.5, 10.5, 4.5, g0 + 26);

  // --- the waterfall: narrow white sheets cascading to the pool ----------------
  const upperH = topY - 0.5 - ledgeY;
  const lowerH = ledgeY - gP + 0.6;
  const falls = new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(1.8, upperH, 0.3), color: 0xffffff, y: ledgeY + upperH / 2, z: 3.95 },
    { geo: new THREE.BoxGeometry(2.8, 1.3, 1.3), color: 0xffffff, y: ledgeY + 0.55, z: 4.6 },   // ledge splash
    { geo: new THREE.BoxGeometry(2.4, lowerH, 0.34), color: 0xfbffff, y: gP - 0.4 + lowerH / 2, z: 5.0 },
    { geo: new THREE.BoxGeometry(4.6, 1.0, 2.4), color: 0xffffff, y: gP + 0.45, z: 6.2 },       // churning base
  ]), FALL_MAT);
  falls.position.set(CX, 0, CZ);
  falls.rotation.y = YAW_C;
  scene.add(falls);

  // --- splash pool --------------------------------------------------------------
  const discGeo = new THREE.CircleGeometry(1, 18);
  discGeo.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(discGeo, POOL_MAT);
  pool.scale.set(8.5, 1, 5.5);
  pool.position.set(gPoolW[0], gP + 0.28, gPoolW[1]);
  pool.rotation.y = YAW_C;
  pool.receiveShadow = true;
  scene.add(pool);

  // --- mist puffs (one shared geometry + ONE shared material) --------------------
  const puffGeo = new THREE.SphereGeometry(1.3, 8, 6);
  for (const [lx, lz, s0, ph] of [[-1.8, 5.4, 1.0, 0], [1.6, 5.8, 1.3, 1.4], [0, 7.2, 1.6, 2.6], [-3, 7.8, 1.1, 3.9], [2.8, 8.4, 0.9, 5.1]]) {
    const m = new THREE.Mesh(puffGeo, MIST_MAT);
    const [wx, wz] = lw(CX, CZ, YAW_C, lx, lz);
    const y0 = gP + 1.0 + s0 * 0.4;
    m.position.set(wx, y0, wz);
    m.scale.setScalar(s0);
    puffs.push({ m, y0, s0, ph, sp: 0.9 + 0.25 * s0 });
    scene.add(m);
  }
}

// =============================================================================
// 3. HERITAGE DEPOT — vintage depot, platform, water tower by the loop's corner
// =============================================================================
function buildHeritageDepot(scene) {
  const YAW_D = 2.784;   // depot front faces the heritage loop
  const YAW_P = -1.929;  // platform long axis parallel to the loop's north leg

  // --- the depot building
  {
    const w = 10, d = 5.5, h = 3.4;
    const parts = [
      { geo: new THREE.BoxGeometry(w, h, d), color: OXIDE, y: h / 2 },
      // cream corner boards & wainscot band
      { geo: new THREE.BoxGeometry(w + 0.16, 0.8, d + 0.16), color: 0x6e2f26, y: 0.4 },
      { geo: new THREE.BoxGeometry(w + 0.2, 0.12, d + 0.2), color: TRIM, y: 0.86 },
      // operator's bay window poking toward the track
      { geo: new THREE.BoxGeometry(2.4, 2.0, 1.0), color: OXIDE, y: 1.7, z: d / 2 + 0.4 },
      { geo: new THREE.BoxGeometry(1.8, 0.95, 0.12), color: GLASS, y: 1.95, z: d / 2 + 0.92 },
      { geo: new THREE.BoxGeometry(0.12, 0.95, 0.6), color: GLASS, x: -1.2, y: 1.95, z: d / 2 + 0.5 },
      { geo: new THREE.BoxGeometry(0.12, 0.95, 0.6), color: GLASS, x: 1.2, y: 1.95, z: d / 2 + 0.5 },
      // doors at both ends of the front, trimmed windows between
      { geo: new THREE.BoxGeometry(1.2, 2.1, 0.14), color: WOOD_DEEP, x: -3.6, y: 1.05, z: d / 2 + 0.08 },
      { geo: new THREE.BoxGeometry(1.2, 2.1, 0.14), color: WOOD_DEEP, x: 3.6, y: 1.05, z: d / 2 + 0.08 },
      { geo: new THREE.BoxGeometry(1.0, 1.1, 0.12), color: GLASS, x: -1.9, y: 1.9, z: d / 2 + 0.08 },
      { geo: new THREE.BoxGeometry(1.0, 1.1, 0.12), color: GLASS, x: 1.9, y: 1.9, z: d / 2 + 0.08 },
      // brick chimney
      { geo: new THREE.BoxGeometry(0.8, 2.6, 0.8), color: 0x7a3b2e, x: -2.6, y: h + 1.0 },
      { geo: new THREE.BoxGeometry(1.0, 0.24, 1.0), color: 0x5e2c22, x: -2.6, y: h + 2.3 },
      // platform bench + luggage cart
      { geo: new THREE.BoxGeometry(2.0, 0.12, 0.5), color: WOOD, x: -1.0, y: 0.55, z: d / 2 + 1.6 },
      { geo: new THREE.BoxGeometry(2.0, 0.5, 0.1), color: WOOD, x: -1.0, y: 0.85, z: d / 2 + 1.82 },
      { geo: new THREE.BoxGeometry(0.14, 0.55, 0.45), color: WOOD_DARK, x: -1.9, y: 0.28, z: d / 2 + 1.6 },
      { geo: new THREE.BoxGeometry(0.14, 0.55, 0.45), color: WOOD_DARK, x: -0.1, y: 0.28, z: d / 2 + 1.6 },
      { geo: new THREE.BoxGeometry(1.5, 0.1, 0.8), color: WOOD, x: 3.2, y: 0.55, z: d / 2 + 1.9 },
      { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), color: WOOD_DEEP, x: 2.6, y: 0.22, z: d / 2 + 1.9, rz: Math.PI / 2 },
      { geo: new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), color: WOOD_DEEP, x: 3.8, y: 0.22, z: d / 2 + 1.9, rz: Math.PI / 2 },
      { geo: new THREE.BoxGeometry(0.6, 0.5, 0.6), color: 0xc9b08a, x: 3.3, y: 0.9, z: d / 2 + 1.9 },
    ];
    gableRoofX(parts, w, d + 2.6, h, WOOD_DEEP); // deep eaves over the platform side
    const g = placeBuilding(scene, staticMesh(parts), -3505, -1121.6, YAW_D, w / 2 + 0.3, d / 2 + 0.5, h + 2.2);
    const sign = paintedSign(['TELLURIDE', 'HERITAGE RR'], { w: 4.6, h: 1.5, bg: '#243a26', fg: '#f0e6c8', sizes: [40, 40], canvasH: 160 });
    const [sx, sz] = lw(-3505, -1121.6, YAW_D, 0, d / 2 + 0.6);
    sign.position.set(sx, g + 3.35, sz);
    sign.rotation.y = YAW_D;
    scene.add(sign);
  }

  // --- boarding platform (walkable), parallel to the loop
  {
    const px = -3502, pz = -1130.1;
    const g = heightAt(px, pz);
    const parts = [
      { geo: new THREE.BoxGeometry(4, 0.55, 14), color: DECK, y: 0.28 },
      { geo: new THREE.BoxGeometry(4.2, 0.1, 14.2), color: 0x8a6543, y: 0.58 },
      { geo: new THREE.BoxGeometry(0.3, 0.55, 14.2), color: WOOD_DARK, x: 2.05, y: 0.28 },
    ];
    const plat = staticMesh(parts);
    plat.position.set(px, g, pz);
    plat.rotation.y = YAW_P;
    scene.add(plat);
    addWalkable(px, pz, YAW_P, 2.1, 7.1, g + 0.62);
    // two vintage lamps on the platform ends
    const postParts = [], glowParts = [];
    const [l1x, l1z] = lw(px, pz, YAW_P, -1.2, 6);
    const [l2x, l2z] = lw(px, pz, YAW_P, -1.2, -6);
    gasLamp(postParts, glowParts, l1x, l1z);
    gasLamp(postParts, glowParts, l2x, l2z);
    scene.add(staticMesh(postParts));
    scene.add(new THREE.Mesh(mergeParts(glowParts), GLOW_MAT));
  }

  // --- water tower on timber legs
  {
    const x = -3517, z = -1117;
    const parts = [
      { geo: new THREE.CylinderGeometry(2.1, 2.1, 3.0, 10), color: 0x7a4a36, y: 6.7 },
      { geo: new THREE.CylinderGeometry(2.25, 2.25, 0.3, 10), color: WOOD_DEEP, y: 5.25 },
      { geo: new THREE.ConeGeometry(2.4, 1.4, 10), color: WOOD_DEEP, y: 8.9 },
      { geo: new THREE.BoxGeometry(0.26, 1.8, 0.26), color: WOOD_DARK, x: 0.7, y: 4.5, z: 0.7, rx: 0.5 }, // spout
    ];
    for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]])
      parts.push({ geo: new THREE.BoxGeometry(0.32, 5.4, 0.32), color: WOOD_DARK, x: lx, y: 2.7, z: lz });
    parts.push({ geo: new THREE.BoxGeometry(3.6, 0.22, 0.22), color: WOOD, y: 2.2, z: -1.4 });
    parts.push({ geo: new THREE.BoxGeometry(0.22, 0.22, 3.6), color: WOOD, y: 2.2, x: 1.4 });
    placeBuilding(scene, staticMesh(parts), x, z, 0.6, 1.8, 1.8, 9.6);
  }
}

// =============================================================================
// 4. GONDOLA — static cabins on a cable climbing the south canyon wall
// =============================================================================
function buildGondola(scene, cabinMeshes) {
  const A = { x: -3490, z: -1040 }, B = { x: -3446, z: -864 };
  const len = Math.hypot(B.x - A.x, B.z - A.z);
  const ux = (B.x - A.x) / len, uz = (B.z - A.z) / len;
  const px = -uz, pz = ux;       // lateral (cable offset) direction
  const yawG = Math.atan2(ux, uz);
  const OFF = 1.4;
  const NT = 5;
  const towers = [];
  for (let i = 0; i < NT; i++) {
    const t = i / (NT - 1);
    const x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
    const gy = heightAt(x, z);
    towers.push({ x, z, gy, topY: gy + (i === 0 || i === NT - 1 ? 7.5 : 12) });
  }
  // raise tower tops until the cable clears the slope (cabins hang ~2.6m)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < NT - 1; i++) {
      const a = towers[i], b = towers[i + 1];
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        const need = heightAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 4.2 - (a.topY + (b.topY - a.topY) * t);
        if (need > 0) { a.topY += need; b.topY += need; }
      }
    }
  }
  // timber A-frame towers with steel crossarms
  for (const tw of towers) {
    const H = tw.topY - tw.gy;
    const lean = Math.atan(1.0 / H);
    const parts = [
      { geo: new THREE.BoxGeometry(0.3, H + 0.4, 0.3), color: WOOD_DARK, x: -1.0, y: H / 2, rz: lean },
      { geo: new THREE.BoxGeometry(0.3, H + 0.4, 0.3), color: WOOD_DARK, x: 1.0, y: H / 2, rz: -lean },
      { geo: new THREE.BoxGeometry(2.6, 0.18, 0.18), color: WOOD_DARK, y: H * 0.45 },
      { geo: new THREE.BoxGeometry(3.8, 0.3, 0.4), color: STEEL, y: H - 0.3 },
      { geo: new THREE.BoxGeometry(0.3, 0.4, 1.0), color: 0x2f3338, x: -OFF, y: H - 0.05 },
      { geo: new THREE.BoxGeometry(0.3, 0.4, 1.0), color: 0x2f3338, x: OFF, y: H - 0.05 },
    ];
    const mesh = staticMesh(parts);
    mesh.position.set(tw.x, tw.gy, tw.z);
    mesh.rotation.y = yawG;
    scene.add(mesh);
    addBlocker(tw.x, tw.z, yawG, 1.4, 0.5, tw.gy + 2);
  }
  // two parallel cables (up side / down side) + span bookkeeping for the cabins
  const cableParts = [];
  const spans = [];
  let total = 0;
  for (let i = 0; i < NT - 1; i++) {
    const a = towers[i], b = towers[i + 1];
    const dx = b.x - a.x, dy = (b.topY - 0.1) - (a.topY - 0.1), dz = b.z - a.z;
    const o = alignZ(dx, dy, dz);
    spans.push({ ax: a.x, ay: a.topY - 0.1, az: a.z, dx, dy, dz, len: o.len, c0: total });
    total += o.len;
    for (const s of [-OFF, OFF]) {
      cableParts.push({
        geo: new THREE.BoxGeometry(0.06, 0.06, o.len + 0.05), color: 0x33363b,
        x: a.x + dx / 2 + px * s, y: a.topY - 0.1 + dy / 2, z: a.z + dz / 2 + pz * s, rx: o.rx, ry: o.ry,
      });
    }
  }
  const cables = staticMesh(cableParts);
  cables.castShadow = false;
  scene.add(cables);
  // 5 static cabins, alternating sides of the loop
  const cabinGeo = mergeParts([
    { geo: new THREE.BoxGeometry(0.1, 0.7, 0.1), color: 0x2f3338, y: -0.35 },
    { geo: new THREE.BoxGeometry(0.5, 0.3, 0.4), color: 0x2f3338, y: 0.05 },
    { geo: taperBoxGeo(1.5, 1.2, 1.1, 0.9, 0.45), color: WHITE, y: -0.92 },
    { geo: new THREE.BoxGeometry(1.4, 1.5, 1.1), color: RED, y: -1.9 },
    { geo: new THREE.BoxGeometry(1.46, 0.6, 1.16), color: GLASS, y: -1.65 },
    { geo: new THREE.BoxGeometry(1.5, 0.2, 1.2), color: 0x8a2620, y: -2.7 },
  ]);
  const seats = [[0.12, -OFF], [0.3, OFF], [0.5, -OFF], [0.7, OFF], [0.88, -OFF]];
  for (let i = 0; i < seats.length; i++) {
    const [f, side] = seats[i];
    const s = f * total;
    let k = 0;
    while (k < spans.length - 1 && s > spans[k].c0 + spans[k].len) k++;
    const sp = spans[k];
    const t = (s - sp.c0) / sp.len;
    const m = new THREE.Mesh(cabinGeo, PART_MAT);
    m.castShadow = true;
    m.position.set(sp.ax + sp.dx * t + px * side, sp.ay + sp.dy * t, sp.az + sp.dz * t + pz * side);
    m.rotation.y = yawG;
    scene.add(m);
    cabinMeshes.push(m);
  }
  // terminals: deck + canopy + horizontal bullwheel at each end
  for (const i of [0, NT - 1]) {
    const tw = towers[i];
    const parts = [
      { geo: new THREE.BoxGeometry(6, 0.55, 5), color: DECK, y: 0.28 },
      { geo: new THREE.BoxGeometry(0.2, 4.4, 0.2), color: WOOD_DARK, x: -2.7, y: 2.2, z: -2.2 },
      { geo: new THREE.BoxGeometry(0.2, 4.4, 0.2), color: WOOD_DARK, x: 2.7, y: 2.2, z: -2.2 },
      { geo: new THREE.BoxGeometry(0.2, 4.4, 0.2), color: WOOD_DARK, x: -2.7, y: 2.2, z: 2.2 },
      { geo: new THREE.BoxGeometry(0.2, 4.4, 0.2), color: WOOD_DARK, x: 2.7, y: 2.2, z: 2.2 },
      { geo: taperBoxGeo(6.6, 5.6, 2.2, 1.8, 1.6), color: RED, y: 5.2 },
      { geo: new THREE.CylinderGeometry(OFF + 0.18, OFF + 0.18, 0.22, 14), color: 0x2f3338, y: tw.topY - tw.gy - 0.1 },
    ];
    const mesh = staticMesh(parts);
    mesh.position.set(tw.x, tw.gy, tw.z);
    mesh.rotation.y = yawG;
    scene.add(mesh);
    addWalkable(tw.x, tw.z, yawG, 3, 2.5, tw.gy + 0.6);
  }
}

// =============================================================================
// 5. OLD MINE — wooden headframe, hoist house and tailings on the north slope
// =============================================================================
function buildMine(scene) {
  const MX = -3635, MZ = -1335, YAW_M = 0.597; // chute aims downhill toward town
  const g = heightAt(MX, MZ);
  const lean = 0.18;
  const parts = [
    // four headframe legs leaning to a top deck
    { geo: new THREE.BoxGeometry(0.34, 9.6, 0.34), color: WOOD_DARK, x: -1.5, y: 4.6, z: -1.5, rz: lean, rx: -lean },
    { geo: new THREE.BoxGeometry(0.34, 9.6, 0.34), color: WOOD_DARK, x: 1.5, y: 4.6, z: -1.5, rz: -lean, rx: -lean },
    { geo: new THREE.BoxGeometry(0.34, 9.6, 0.34), color: WOOD_DARK, x: -1.5, y: 4.6, z: 1.5, rz: lean, rx: lean },
    { geo: new THREE.BoxGeometry(0.34, 9.6, 0.34), color: WOOD_DARK, x: 1.5, y: 4.6, z: 1.5, rz: -lean, rx: lean },
    // cross bracing + top deck + twin sheave wheels
    { geo: new THREE.BoxGeometry(2.8, 0.2, 0.2), color: WOOD, y: 3.4, z: -1.05 },
    { geo: new THREE.BoxGeometry(2.8, 0.2, 0.2), color: WOOD, y: 3.4, z: 1.05 },
    { geo: new THREE.BoxGeometry(0.2, 0.2, 2.8), color: WOOD, x: -1.05, y: 5.6 },
    { geo: new THREE.BoxGeometry(0.2, 0.2, 2.8), color: WOOD, x: 1.05, y: 5.6 },
    { geo: new THREE.BoxGeometry(2.2, 0.4, 2.2), color: WOOD_DEEP, y: 9.3 },
    { geo: new THREE.CylinderGeometry(0.6, 0.6, 0.18, 12), color: 0x2f3338, x: -0.35, y: 10.0, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.6, 0.6, 0.18, 12), color: 0x2f3338, x: 0.35, y: 10.0, rz: Math.PI / 2 },
    // angled back braces down to the hoist house behind (-z)
    { geo: new THREE.BoxGeometry(0.26, 10.5, 0.26), color: WOOD_DARK, y: 4.9, z: -4.2, rx: -0.62 },
    { geo: new THREE.BoxGeometry(0.26, 10.5, 0.26), color: WOOD_DARK, x: 1.0, y: 4.9, z: -4.2, rx: -0.62 },
    // hoist house
    { geo: new THREE.BoxGeometry(3.4, 2.4, 2.8), color: 0x6e5340, y: 1.2, z: -7.2 },
    { geo: new THREE.BoxGeometry(1.0, 0.9, 0.12), color: WARM, y: 1.5, z: -5.78 },
    // shaft collar & ore bin with a chute wedge spilling toward +z
    { geo: new THREE.BoxGeometry(2.6, 0.5, 2.6), color: WOOD_DEEP, y: 0.25 },
    { geo: taperBoxGeo(2.6, 2.0, 2.0, 1.6, 1.8), color: WOOD_DARK, x: 0, y: 3.0, z: 2.6 },
    { geo: wedgeGeo(1.6, 1.6, 2.6), color: WOOD, y: 1.3, z: 4.3, rx: 0 },
    // timber pile
    { geo: new THREE.BoxGeometry(0.24, 0.24, 3.4), color: WOOD, x: -2.8, y: 0.15, z: 1.0, ry: 0.3 },
    { geo: new THREE.BoxGeometry(0.24, 0.24, 3.2), color: WOOD_DARK, x: -2.7, y: 0.38, z: 1.2, ry: 0.18 },
    // hoist house gable roof
    { geo: new THREE.BoxGeometry(2.2, 0.16, 3.4), color: WOOD_DEEP, x: -0.93, y: 2.93, z: -7.2, rz: 0.55 },
    { geo: new THREE.BoxGeometry(2.2, 0.16, 3.4), color: WOOD_DEEP, x: 0.93, y: 2.93, z: -7.2, rz: -0.55 },
  ];
  const mine = staticMesh(parts);
  mine.position.set(MX, g, MZ);
  mine.rotation.y = YAW_M;
  scene.add(mine);
  addBlocker(MX, MZ, YAW_M, 2.2, 2.2, g + 9.6);
  const [hx, hz] = lw(MX, MZ, YAW_M, 0, -7.2);
  addBlocker(hx, hz, YAW_M, 2.0, 1.7, g + 3.4);

  // tailings fans spilling downslope in front of the chute
  const tailings = [];
  for (const [lx, lz, tw, tl, th] of [[0, 8.5, 7, 9, 2.6], [3.5, 12, 5, 6, 1.7], [-3.5, 13, 4.5, 5.5, 1.4]]) {
    const [wx, wz] = lw(MX, MZ, YAW_M, lx, lz);
    const tg = heightAt(wx, wz);
    tailings.push({ geo: taperBoxGeo(tw, tl, tw * 0.4, tl * 0.4, th), color: 0xb0a08a, x: wx, y: tg + th / 2 - 0.3, z: wz, ry: YAW_M });
    tailings.push({ geo: domeGeo(1.0, 9), color: 0x9a8a74, x: wx + 2, y: tg + 0.05, z: wz + 2 });
  }
  scene.add(staticMesh(tailings));
}

// =============================================================================
// 6. TELLURIDE TRUFFLE — Victorian chocolatier with a giant cocoa-dusted truffle
// =============================================================================
// Extends Main Street's heritage-side row (B) one shop past the barber, facing
// the street, with a roadside-attraction-sized chocolate truffle out front.
function buildTruffleShop(scene) {
  const TX = -3479.2, TZ = -1242.0;
  const w = 5.4, d = 4.6, h = 3.2, ffH = 4.5;

  // --- the shop shell (cocoa-brown walls, candy-pink trim, warm windows) -------
  const parts = shopShell({ w, d, h, ffH, wall: CHOC, front: CHOC_LT, trim: CANDY });
  addPorch(parts, w, d);
  // a row of little gold "bonbon" buttons along the cornice
  for (let i = -2; i <= 2; i++)
    parts.push({ geo: new THREE.CylinderGeometry(0.15, 0.15, 0.12, 8), color: GOLD, x: i * 1.0, y: ffH - 0.55, z: d / 2 + 0.34, rx: Math.PI / 2 });
  // window display: a shelf of bonbons in front of the right-hand window
  parts.push({ geo: new THREE.BoxGeometry(w * 0.32, 0.1, 0.32), color: WOOD_DEEP, x: w * 0.27, y: 1.06, z: d / 2 + 0.42 });
  for (const dx of [-0.32, 0, 0.32])
    parts.push({ geo: new THREE.SphereGeometry(0.14, 8, 6), color: dx === 0 ? COCOA : CHOC_LT, x: w * 0.27 + dx, y: 1.24, z: d / 2 + 0.42 });
  // a cocoa barrel on the boardwalk
  parts.push({ geo: new THREE.CylinderGeometry(0.4, 0.36, 0.9, 9), color: CHOC_LT, x: -2.0, y: 0.9, z: d / 2 + 1.5 });
  parts.push({ geo: domeGeo(0.42, 9), color: COCOA, x: -2.0, y: 1.34, z: d / 2 + 1.5 });

  const shop = staticMesh(parts);
  shop.add(new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(w * 0.24, 1.25, 0.1), color: WARM, x: -w * 0.27, y: 1.7, z: d / 2 + 0.31 },
    { geo: new THREE.BoxGeometry(w * 0.24, 1.25, 0.1), color: WARM, x: w * 0.27, y: 1.7, z: d / 2 + 0.31 },
  ]), GLOW_MAT));
  const g = placeBuilding(scene, shop, TX, TZ, YAW_B, w / 2 + 0.3, d / 2 + 0.3, ffH + 0.4, TSHOP);
  const sign = paintedSign(['TELLURIDE TRUFFLE'], { w: 4.8, h: 0.95, bg: '#3a2114', fg: '#e8c96a', sizes: [40], canvasH: 96 });
  const [sx, sz] = lw(TX, TZ, YAW_B, 0, d / 2 + 0.36);
  sign.position.set(sx, g + 4.05, sz);
  sign.rotation.y = YAW_B;
  scene.add(sign);

  // --- the signature GIANT cocoa-dusted truffle on a gold plate out front -------
  const [bx, bz] = lw(TX, TZ, YAW_B, 0, d / 2 + 3.6);
  const bg = heightAt(bx, bz);
  const truffle = staticMesh([
    { geo: new THREE.CylinderGeometry(0.5, 0.72, 0.9, 12), color: GOLD, y: 0.45 },   // pedestal
    { geo: new THREE.CylinderGeometry(1.7, 1.5, 0.22, 16), color: GOLD, y: 0.97 },   // plate
    { geo: new THREE.SphereGeometry(1.45, 14, 12), color: CHOC, y: 2.5 },            // chocolate ball
    { geo: new THREE.SphereGeometry(1.47, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.42), color: COCOA, y: 2.5 }, // cocoa dusting
    { geo: new THREE.TorusGeometry(0.6, 0.07, 6, 14), color: CHOC_LT, y: 3.72, rx: Math.PI / 2 },           // drizzle swirl
    { geo: new THREE.CylinderGeometry(0.07, 0.1, 0.5, 8), color: CHOC_LT, y: 4.08 }, // little curl on top
  ]);
  truffle.position.set(bx, bg, bz);
  truffle.rotation.y = YAW_B;
  scene.add(truffle);
  addBlocker(bx, bz, YAW_B, 1.7, 1.7, bg + 4.3);

  // a placard at the plate's foot
  const placard = paintedSign(['THE TELLURIDE', 'TRUFFLE'], { w: 1.9, h: 0.85, bg: '#3a2114', fg: '#f0d8a0', sizes: [28, 32], canvasH: 120 });
  const [px, pz] = lw(TX, TZ, YAW_B, 1.95, d / 2 + 3.0);
  placard.position.set(px, bg + 0.7, pz);
  placard.rotation.y = YAW_B + 0.35;
  scene.add(placard);

  // one gas lamp to light it after dark
  const postParts = [], glowParts = [];
  const [lx, lz] = lw(TX, TZ, YAW_B, -2.7, d / 2 + 2.6);
  gasLamp(postParts, glowParts, lx, lz);
  scene.add(staticMesh(postParts));
  scene.add(new THREE.Mesh(mergeParts(glowParts), GLOW_MAT));
}

// =============================================================================
export function buildTelluride(scene) {
  const puffs = [];        // animated mist
  const cabinMeshes = [];  // gently swaying gondola cabins

  buildMainStreet(scene);
  buildFalls(scene, puffs);
  buildHeritageDepot(scene);
  buildGondola(scene, cabinMeshes);
  buildMine(scene);
  buildTruffleShop(scene);

  // --- animation: mist breathes, cabins sway — zero per-frame allocations ------
  let time = 0;
  function update(dt) {
    time += dt;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      p.m.scale.setScalar(p.s0 * (1 + 0.18 * Math.sin(time * p.sp + p.ph)));
      p.m.position.y = p.y0 + 0.5 * Math.sin(time * p.sp * 0.7 + p.ph * 1.3);
    }
    for (let i = 0; i < cabinMeshes.length; i++) {
      cabinMeshes[i].rotation.z = Math.sin(time * 0.9 + i * 1.4) * 0.045;
    }
  }

  return {
    places: [
      { name: 'Telluride', x: -3550, z: -1210, kind: 'town' },
      { name: 'Bridal Veil Falls', x: -3760, z: -1230, kind: 'secret' },
      { name: 'Telluride Truffle', x: -3480.6, z: -1236.3, kind: 'secret' },
    ],
    update,
  };
}
