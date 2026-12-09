// wimberley.js — Wimberley, a cute Texas Hill Country town on a high summit
// overlook. The white CHAPEL AT WIMBERLEY is the centerpiece — a grander sibling
// of the Chapel at Gruene. Cozy town square, the famous Market Days, the teal
// Blue Hole swimming spot, and a scenic rim overlook with the best views in town.
// Chunky merged vertex-color geometry, one mesh per object, on heightAt() ground.
//
// The summit town sits on a flat pad centered at [20,1980] (terrain ≈ y58 within
// ~90m, sloping away beyond). A rail loop encircles the town — EVERY object is
// kept ≥12m from this track polyline (we do not build on the rails):
//   [-212,1874] [-98,1929] [-30,1980] [26,2037] [76,2047] [90,1974] [73,1879]
// plus lower descent/spiral points: [30,1732] [-41,1612] [-150,1898]
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker, pushOffRails } from './world.js';
import { taperBoxGeo, roofGeo } from './shapes.js';
import { addressFacing } from './addresses.js';

// --- module-level materials (never created in loops) --------------------------
// ONE water material: the clear teal Blue Hole (matches hillcountry's WATER_MAT)
const WATER_MAT = makeWaterMaterial({ color: 0x1f8a94, opacity: 0.88, strength: 0.45 });   // Blue Hole spring water

// --- shared helpers (mirrors hillcountry.js) ----------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// gable roof = two slanted boxes (same pattern as hillcountry.js)
function gableRoof(parts, w, d, baseY, color) {
  const half = w / 2;
  const slope = 0.62;
  const panel = Math.hypot(half + 0.3, (half + 0.3) * slope);
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: -half / 2 - 0.05, y: baseY + (half * slope) / 2, rz: Math.atan(slope) });
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: half / 2 + 0.05, y: baseY + (half * slope) / 2, rz: -Math.atan(slope) });
}

// canvas-painted board sign (towns.js style, configurable) — copied from hillcountry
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
    ctx.font = `bold ${size}px ${opt.font || 'Georgia, serif'}`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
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

// white picket fence run between two world points, posts on the ground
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

// a sturdy live oak (world coords, sits on the ground)
function pushOak(parts, x, z, s) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.34 * s, 0.5 * s, 2.0 * s, 6), color: 0x6b4a2c, x, y: g + 1.0 * s, z });
  parts.push({ geo: new THREE.DodecahedronGeometry(2.3 * s, 0), color: 0x4f9140, x, y: g + 3.4 * s, z, sy: 0.75 });
  parts.push({ geo: new THREE.DodecahedronGeometry(1.5 * s, 0), color: 0x60a44b, x: x + 1.2 * s, y: g + 4.0 * s, z: z + 0.4 * s, sy: 0.7 });
}

// a tall, narrow bald cypress (the Hill Country swimming-hole tree)
function pushCypress(parts, x, z, s) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.3 * s, 0.62 * s, 4.0 * s, 7), color: 0x7a5c3a, x, y: g + 2.0 * s, z });
  parts.push({ geo: new THREE.ConeGeometry(2.0 * s, 4.0 * s, 8), color: 0x4c8a44, x, y: g + 5.2 * s, z });
  parts.push({ geo: new THREE.ConeGeometry(1.5 * s, 3.0 * s, 8), color: 0x5aa050, x, y: g + 7.4 * s, z });
  parts.push({ geo: new THREE.ConeGeometry(1.0 * s, 2.2 * s, 8), color: 0x64ad57, x, y: g + 9.0 * s, z });
}

// =============================================================================
// 1. THE CHAPEL AT WIMBERLEY — centerpiece at [56,2020], front faces SE
// (out over the valley/overlook). A grander sibling of the Gruene chapel:
// white clapboard, a TALL bell tower with a cross, arched windows & doors.
// (translated −680,+220 then nudged a few m toward town center so its footprint
//  sits ≥15m off the encircling rail loop while still facing the valley.)
// =============================================================================
function buildChapel(scene, rng) {
  const cx = 56, cz = 2020;
  // front faces roughly southeast (+x, +z). yaw aims the local +z face there.
  const yaw = -Math.PI * 0.75; // local +z points to (+x,+z) ≈ SE
  const WHITE = 0xf7f4ea, ROOF = 0x7a2e26, DARK = 0x4a3526, TRIM = 0xe3ddc9;

  const parts = [
    // nave: a tall white box (grander than Gruene's 5×7.5)
    { geo: new THREE.BoxGeometry(7, 5.0, 11), color: WHITE, y: 2.5 },
    // front gable pediment over the doors
    { geo: taperBoxGeo(7.4, 0.34, 0.5, 0.34, 2.5), color: WHITE, y: 6.25, z: 5.35 },
    // foundation skirt (hides any slope gap)
    { geo: new THREE.BoxGeometry(7.3, 0.7, 11.3), color: 0xcdbfa6, y: 0.1 },
    // --- double arched front doors (dark, recessed) under a white trim arch ---
    { geo: new THREE.BoxGeometry(0.9, 2.7, 0.16), color: DARK, x: -0.52, y: 1.45, z: 5.55 },
    { geo: new THREE.BoxGeometry(0.9, 2.7, 0.16), color: DARK, x: 0.52, y: 1.45, z: 5.55 },
    { geo: new THREE.BoxGeometry(0.1, 2.7, 0.18), color: TRIM, x: 0, y: 1.45, z: 5.56 }, // door mullion
    { geo: roofGeo(2.1, 1.0, 0.16, 9), color: DARK, y: 2.8, z: 5.55 },
    { geo: roofGeo(2.6, 1.25, 0.13, 9), color: TRIM, y: 2.8, z: 5.5 },
    // front steps (a few of them)
    { geo: new THREE.BoxGeometry(3.4, 0.3, 1.2), color: 0xd6c5a4, y: 0.15, z: 6.2 },
    { geo: new THREE.BoxGeometry(3.0, 0.3, 0.9), color: 0xdccbac, y: 0.45, z: 5.95 },
    { geo: new THREE.BoxGeometry(2.6, 0.3, 0.7), color: 0xd6c5a4, y: 0.75, z: 5.75 },
    // a little round window in the gable
    { geo: new THREE.CylinderGeometry(0.55, 0.55, 0.14, 12), color: 0x9fd8f0, y: 6.0, z: 5.46, rx: Math.PI / 2 },
  ];
  // gable roof over the nave (dark red)
  gableRoof(parts, 7, 11, 5.0, ROOF);

  // arched side windows down each flank (blue glass, white arch caps)
  for (const wz of [-3.6, -1.2, 1.2, 3.6]) {
    for (const side of [-1, 1]) {
      parts.push({ geo: new THREE.BoxGeometry(0.16, 1.7, 0.9), color: 0x9fd8f0, x: 3.56 * side, y: 2.5, z: wz });
      parts.push({ geo: roofGeo(0.9, 0.42, 0.16, 8), color: WHITE, x: 3.56 * side, y: 3.35, z: wz, ry: Math.PI / 2 });
    }
  }

  // --- the TALL bell tower / steeple at the front, with a cross on top --------
  parts.push({ geo: new THREE.BoxGeometry(2.6, 6.2, 2.6), color: WHITE, y: 3.1, z: 3.6 });          // tower shaft
  parts.push({ geo: new THREE.BoxGeometry(2.9, 0.4, 2.9), color: TRIM, y: 6.3, z: 3.6 });            // belfry cornice
  parts.push({ geo: new THREE.BoxGeometry(2.5, 2.0, 2.5), color: WHITE, y: 7.4, z: 3.6 });           // belfry stage
  // open belfry louver arches on all four faces
  for (const [bx, bz, br] of [[0, 1.27, 0], [0, -1.27, 0], [1.27, 0, Math.PI / 2], [-1.27, 0, Math.PI / 2]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.85, 1.3, 0.12), color: 0x2c2c30, x: bx, y: 7.4, z: 3.6 + bz, ry: br });
    parts.push({ geo: roofGeo(0.85, 0.42, 0.12, 8), color: 0x2c2c30, x: bx, y: 8.05, z: 3.6 + bz, ry: Math.PI / 2 + br });
  }
  // a small brass bell hanging in the belfry
  parts.push({ geo: new THREE.CylinderGeometry(0.42, 0.55, 0.7, 10), color: 0xc89a3a, y: 7.55, z: 3.6 });
  parts.push({ geo: new THREE.SphereGeometry(0.16, 8, 5), color: 0xc89a3a, y: 7.1, z: 3.6 });
  // tapered spire + cross finial
  parts.push({ geo: new THREE.BoxGeometry(2.7, 0.35, 2.7), color: TRIM, y: 8.55, z: 3.6 });
  parts.push({ geo: new THREE.ConeGeometry(1.9, 3.6, 4), color: ROOF, y: 10.5, z: 3.6, ry: Math.PI / 4 });
  parts.push({ geo: new THREE.BoxGeometry(0.14, 1.2, 0.14), color: 0xf2e9c8, y: 13.0, z: 3.6 });      // cross upright
  parts.push({ geo: new THREE.BoxGeometry(0.7, 0.14, 0.14), color: 0xf2e9c8, y: 13.2, z: 3.6 });       // cross arms

  const mesh = staticMesh(parts);
  const g = heightAt(cx, cz);
  mesh.position.set(cx, g, cz);
  mesh.rotation.y = yaw;
  scene.add(mesh);

  // blockers: thin walls leaving the front door gap open so you can walk in
  let p = lw(cx, cz, yaw, -3.5, 0); addBlocker(p[0], p[1], yaw, 0.4, 5.5, g + 5.2);
  p = lw(cx, cz, yaw, 3.5, 0); addBlocker(p[0], p[1], yaw, 0.4, 5.5, g + 5.2);
  p = lw(cx, cz, yaw, 0, -5.5); addBlocker(p[0], p[1], yaw, 3.5, 0.4, g + 5.2);
  // front wall in two pieces, leaving a ~1.8m door gap in the middle
  p = lw(cx, cz, yaw, -2.4, 5.4); addBlocker(p[0], p[1], yaw, 1.1, 0.4, g + 5.2);
  p = lw(cx, cz, yaw, 2.4, 5.4); addBlocker(p[0], p[1], yaw, 1.1, 0.4, g + 5.2);

  // a small churchyard fence with a wedding garden out front of the SE entrance
  const gparts = [];
  // corners of a fenced yard in front of the doors (world coords)
  const yc = [
    lw(cx, cz, yaw, -5.0, 5.0), lw(cx, cz, yaw, -5.0, 11.0),
    lw(cx, cz, yaw, 5.0, 11.0), lw(cx, cz, yaw, 5.0, 5.0),
  ];
  fenceRun(gparts, yc[0][0], yc[0][1], yc[1][0], yc[1][1]);
  fenceRun(gparts, yc[1][0], yc[1][1], yc[2][0], yc[2][1]);
  fenceRun(gparts, yc[2][0], yc[2][1], yc[3][0], yc[3][1]);
  // stone path from the gate to the steps
  for (let i = 0; i < 4; i++) {
    const pp = lw(cx, cz, yaw, 0, 6.6 + i * 1.3);
    gparts.push({ geo: new THREE.CylinderGeometry(0.5, 0.6, 0.16, 7), color: 0xd6c5a4, x: pp[0], y: heightAt(pp[0], pp[1]) + 0.1, z: pp[1], ry: rng() * Math.PI });
  }
  // little flower beds dotted around the yard
  const flowerC = [0xe8b832, 0xd9536a, 0xf0ece0, 0xb46ad9, 0xe07a2e];
  for (let i = 0; i < 10; i++) {
    // keep flowers out to the sides of the central stone path (local |lx| > 1.2)
    const lx = (rng() - 0.5) * 8.5;
    if (Math.abs(lx) < 1.2) continue;
    const fp = lw(cx, cz, yaw, lx, 6.0 + rng() * 4.5);
    gparts.push({ geo: new THREE.SphereGeometry(0.16, 5, 4), color: flowerC[i % 5], x: fp[0], y: heightAt(fp[0], fp[1]) + 0.22, z: fp[1] });
  }
  scene.add(staticMesh(gparts));

  // the painted chapel sign near the path
  const signP = lw(cx, cz, yaw, -4.2, 8.5);
  const sign = paintedSign(['THE CHAPEL', 'AT WIMBERLEY'], {
    w: 3.0, h: 1.3, bg: '#f7f4ea', fg: '#4a5568', sizes: [40, 40], canvasW: 512, canvasH: 192,
  });
  const sg = heightAt(signP[0], signP[1]);
  sign.position.set(signP[0], sg + 1.7, signP[1]);
  sign.rotation.y = yaw;
  scene.add(sign);
  scene.add(staticMesh([
    { geo: new THREE.BoxGeometry(0.16, 1.8, 0.16), color: 0x6e5340, x: signP[0], y: sg + 0.85, z: signP[1] },
  ]));
}

// =============================================================================
// 2. WIMBERLEY SQUARE — cozy plaza at [18,1972]: colorful false-front shops,
// a central green with a gazebo, and a general-store anchor building.
// =============================================================================
function buildSquare(scene, rng) {
  const cx = 18, cz = 1972;

  // the central green + plaza apron
  {
    const g = heightAt(cx, cz);
    const parts = [
      { geo: new THREE.CylinderGeometry(8, 8, 0.14, 16), color: 0x8fae6a, x: cx, y: g + 0.06, z: cz },   // green
      { geo: new THREE.BoxGeometry(30, 0.12, 7), color: 0xb8a98c, x: cx, y: g + 0.05, z: cz - 10 },      // street in front of shops
    ];
    scene.add(staticMesh(parts));
  }

  // a little white gazebo on the green
  {
    const gx = cx, gz = cz, g = heightAt(gx, gz);
    const WHITE = 0xf5f1e4, ROOF = 0x5b7a8a;
    const parts = [
      { geo: new THREE.CylinderGeometry(2.4, 2.6, 0.4, 8), color: 0xd6c5a4, y: 0.2 },     // deck
      { geo: new THREE.ConeGeometry(3.0, 1.8, 8), color: ROOF, y: 3.7 },                   // roof
      { geo: new THREE.CylinderGeometry(0.14, 0.14, 0.6, 6), color: 0xc89a3a, y: 4.8 },    // finial
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push({ geo: new THREE.BoxGeometry(0.16, 2.6, 0.16), color: WHITE, x: Math.cos(a) * 2.3, y: 1.6, z: Math.sin(a) * 2.3 });
    }
    parts.push({ geo: new THREE.CylinderGeometry(2.55, 2.55, 0.18, 8), color: WHITE, y: 2.85 }); // top ring
    const gz0 = staticMesh(parts);
    gz0.position.set(gx, g, gz);
    scene.add(gz0);
    addWalkable(gx, gz, 0, 2.4, 2.4, g + 0.4);
    addBlocker(gx, gz, 0, 0.4, 0.4, g + 2.6); // central pillar block only (deck is walkable)
  }

  // four colorful false-front shops in a row, facing the green (north side, +z toward green)
  const shops = [
    { x: cx - 12, w: 6.5, d: 5.5, h: 3.2, wall: 0xe8d9b8, front: 0xe0b34a, trim: 0x8a6543, canopy: true, sign: 'BAKERY', bg: '#a8552e' },
    { x: cx - 4.5, w: 6.5, d: 5.5, h: 3.4, wall: 0xc97f6a, front: 0xd8c9a8, trim: 0x8a6543, canopy: true, sign: 'CAFE', bg: '#5b7a3a' },
    { x: cx + 4.5, w: 6.5, d: 5.5, h: 3.0, wall: 0x8fb0c4, front: 0xe8e2d0, trim: 0x5b6a7a, canopy: false, sign: 'BOOKS', bg: '#3e5a6e' },
    { x: cx + 12, w: 6.5, d: 5.5, h: 3.6, wall: 0xd9a3b4, front: 0xb96a82, trim: 0x6e4858, canopy: true, sign: 'CANDY', bg: '#9e3a5a' },
  ];
  const shopZ = cz - 13;
  for (const s of shops) {
    const w = s.w, d = s.d, h = s.h, trim = s.trim;
    const parts = [
      { geo: new THREE.BoxGeometry(w, h, d), color: s.wall, y: h / 2 },
      { geo: new THREE.BoxGeometry(w + 0.1, 0.16, d + 0.4), color: 0x6e5340, y: h + 0.06, rx: -0.04 },
      { geo: new THREE.BoxGeometry(w + 0.3, h + 1.5, 0.24), color: s.front, y: (h + 1.5) / 2, z: d / 2 + 0.1 },
      { geo: new THREE.BoxGeometry(w + 0.6, 0.3, 0.42), color: trim, y: h + 1.35, z: d / 2 + 0.1 },
      { geo: new THREE.BoxGeometry(1.15, 2.0, 0.12), color: 0x4a3526, y: 1.0, z: d / 2 + 0.26 },
      { geo: new THREE.BoxGeometry(w * 0.27, 1.1, 0.12), color: 0x9fd8f0, x: -w * 0.27, y: 1.75, z: d / 2 + 0.26 },
      { geo: new THREE.BoxGeometry(w * 0.27, 1.1, 0.12), color: 0x9fd8f0, x: w * 0.27, y: 1.75, z: d / 2 + 0.26 },
    ];
    if (s.canopy) {
      parts.push({ geo: new THREE.BoxGeometry(w + 0.2, 0.12, 1.8), color: trim, y: 2.65, z: d / 2 + 1.0, rx: 0.12 });
      parts.push({ geo: new THREE.BoxGeometry(0.14, 2.55, 0.14), color: 0x6e5340, x: -w / 2 + 0.3, y: 1.28, z: d / 2 + 1.8 });
      parts.push({ geo: new THREE.BoxGeometry(0.14, 2.55, 0.14), color: 0x6e5340, x: w / 2 - 0.3, y: 1.28, z: d / 2 + 1.8 });
    }
    // each shop faces the green: building's +z is toward the green, so yaw = 0
    const gg = placeBuilding(scene, staticMesh(parts), s.x, shopZ, 0, w / 2 + 0.2, d / 2 + 0.2, h + 1.6, { kind: 'shop', name: s.sign ? `${s.sign}, Wimberley` : 'Shop in Wimberley' });
    if (s.sign) {
      const sgn = paintedSign([s.sign], {
        w: 3.6, h: 0.85, bg: s.bg, fg: '#f0e6c8', sizes: [50], canvasW: 512, canvasH: 96,
      });
      sgn.position.set(s.x, gg + h + 0.7, shopZ + d / 2 + 0.28);
      scene.add(sgn);
    }
  }

  // the general-store anchor: a bigger two-story stone building on the east side
  {
    const ax = cx + 18, az = cz, yaw = -Math.PI / 2; // faces west, toward the green
    const STONE = 0xc9b8a0, TRIM = 0xb5a288, ROOF = 0x6e5a48;
    const parts = [
      { geo: new THREE.BoxGeometry(8, 7.5, 9), color: STONE, y: 3.75 },
      { geo: new THREE.BoxGeometry(8.4, 0.5, 9.4), color: TRIM, y: 7.5 },
      { geo: taperBoxGeo(8.6, 9.6, 2.4, 2.4, 2.0), color: ROOF, y: 8.7 },
      { geo: new THREE.BoxGeometry(2.0, 0.4, 1.6), color: TRIM, y: 0.2, z: 4.7 },          // stoop
      { geo: new THREE.BoxGeometry(1.6, 2.6, 0.16), color: 0x4a3526, y: 1.3, z: 4.55 },    // door
      { geo: new THREE.BoxGeometry(8.2, 0.16, 2.4), color: 0x6e5340, y: 3.2, z: 5.4, rx: 0.1 }, // porch awning
    ];
    for (const px of [-2.6, 2.6]) {
      parts.push({ geo: new THREE.BoxGeometry(0.18, 3.0, 0.18), color: 0x6e5340, x: px, y: 1.5, z: 5.6 }); // porch posts
    }
    for (const wx of [-2.6, 2.6]) {
      parts.push({ geo: new THREE.BoxGeometry(1.2, 1.3, 0.14), color: 0x9fd8f0, x: wx, y: 2.0, z: 4.55 });
      parts.push({ geo: new THREE.BoxGeometry(1.2, 1.3, 0.14), color: 0x9fd8f0, x: wx, y: 5.0, z: 4.55 });
    }
    parts.push({ geo: new THREE.BoxGeometry(1.2, 1.3, 0.14), color: 0x9fd8f0, x: 0, y: 5.0, z: 4.55 });
    const gg = placeBuilding(scene, staticMesh(parts), ax, az, yaw, 4.2, 4.7, 8.0, { kind: 'shop', name: 'General Store, Wimberley' });
    const sgn = paintedSign(['GENERAL STORE'], {
      w: 4.6, h: 0.95, bg: '#3f2d1e', fg: '#f0e6c8', sizes: [46], canvasW: 512, canvasH: 96,
    });
    const sp = lw(ax, az, yaw, 0, 4.7);
    sgn.position.set(sp[0], gg + 5.9, sp[1]);
    sgn.rotation.y = yaw;
    scene.add(sgn);
  }

  // the WIMBERLEY • THE SQUARE sign at the plaza edge
  {
    const sx = cx, sz = cz + 8.5, g = heightAt(sx, sz);
    const sgn = paintedSign(['WIMBERLEY', 'THE SQUARE'], {
      w: 4.6, h: 1.5, bg: '#5b7a3a', fg: '#f5f1e4', sizes: [54, 44], canvasW: 512, canvasH: 192,
    });
    sgn.position.set(sx, g + 2.4, sz);
    scene.add(sgn);
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.2, 3.0, 0.2), color: 0x6e5340, x: sx - 2.0, y: g + 1.5, z: sz },
      { geo: new THREE.BoxGeometry(0.2, 3.0, 0.2), color: 0x6e5340, x: sx + 2.0, y: g + 1.5, z: sz },
    ]));
  }
}

// =============================================================================
// 3. MARKET DAYS — the famous local market at [-18,1922]: rows of colorful
// striped vendor tents with tables of goods, under a banner. update() flutters
// the little flags on top.
// =============================================================================
function buildMarketDays(scene, rng, flags) {
  const cx = -18, cz = 1922;
  const STRIPES = [0xd9402e, 0xe8b832, 0x2e9aa8, 0xd9536a, 0xe07a2e, 0x6e9a3a, 0x7a5fa8];

  const parts = [];
  // ground apron
  {
    const g = heightAt(cx, cz);
    parts.push({ geo: new THREE.BoxGeometry(26, 0.1, 18), color: 0xb0a487, x: cx, y: g + 0.04, z: cz });
  }

  // two rows of vendor stalls (4 per row)
  const rows = [cz - 5, cz + 5];
  let flagIdx = 0;
  for (let r = 0; r < rows.length; r++) {
    const rz = rows[r];
    for (let i = 0; i < 4; i++) {
      const sx = cx - 9 + i * 6;
      const g = heightAt(sx, rz);
      const top = STRIPES[(r * 4 + i) % STRIPES.length];
      const top2 = STRIPES[(r * 4 + i + 3) % STRIPES.length];
      // four posts
      for (const [px, pz] of [[-1.8, -1.4], [1.8, -1.4], [-1.8, 1.4], [1.8, 1.4]]) {
        parts.push({ geo: new THREE.BoxGeometry(0.14, 2.4, 0.14), color: 0x8a6543, x: sx + px, y: g + 1.2, z: rz + pz });
      }
      // striped canopy = two slanted boxes, alternating stripe colors
      parts.push({ geo: new THREE.BoxGeometry(2.4, 0.12, 3.4), color: top, x: sx - 1.0, y: g + 2.7, z: rz, rz: 0.5 });
      parts.push({ geo: new THREE.BoxGeometry(2.4, 0.12, 3.4), color: top2, x: sx + 1.0, y: g + 2.7, z: rz, rz: -0.5 });
      // a striped valance hanging off the front
      parts.push({ geo: new THREE.BoxGeometry(4.0, 0.5, 0.1), color: top2, x: sx, y: g + 2.55, z: rz + 1.75 });
      // a table of colorful goods
      parts.push({ geo: new THREE.BoxGeometry(3.4, 0.16, 1.3), color: 0x6e5340, x: sx, y: g + 1.0, z: rz });
      for (let k = 0; k < 4; k++) {
        const gx = sx - 1.3 + k * 0.85;
        parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.5), color: STRIPES[(i + k + r) % STRIPES.length], x: gx, y: g + 1.35, z: rz - 0.2 + (k % 2) * 0.4 });
      }
      // blocker for the stall frame (leaves the aisle between rows open)
      addBlocker(sx, rz, 0, 2.0, 1.6, g + 2.6);
      // a little flag on the tallest post — animated by update()
      const flag = new THREE.Mesh(
        mergeParts([{ geo: new THREE.BoxGeometry(0.7, 0.45, 0.05), color: STRIPES[(r + i) % STRIPES.length] }]),
        PART_MAT,
      );
      flag.position.set(sx + 1.8, g + 2.85, rz - 1.4);
      flag.castShadow = true;
      scene.add(flag);
      flags.push({ mesh: flag, baseX: sx + 1.8, ph: flagIdx * 0.7 });
      flagIdx++;
    }
  }
  scene.add(staticMesh(parts));

  // the MARKET DAYS banner on two tall poles at the entrance (north edge)
  {
    const bx = cx, bz = cz - 9, g = heightAt(bx, bz);
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.22, 4.4, 0.22), color: 0x6e5340, x: bx - 5.5, y: g + 2.2, z: bz },
      { geo: new THREE.BoxGeometry(0.22, 4.4, 0.22), color: 0x6e5340, x: bx + 5.5, y: g + 2.2, z: bz },
    ]));
    const banner = paintedSign(['WIMBERLEY MARKET DAYS'], {
      w: 10.0, h: 1.6, bg: '#d9402e', fg: '#f5f1e4', sizes: [60], canvasW: 1024, canvasH: 160,
    });
    banner.position.set(bx, g + 3.7, bz);
    scene.add(banner);
  }
}

// =============================================================================
// 4. BLUE HOLE — a cypress-lined swimming hole at [-44,2052]: a pool of clear
// teal water, big bald cypress trees, a wooden deck/dock and a rope swing.
// update() gently shimmers the water plane.
// =============================================================================
function buildBlueHole(scene, rng, blueHole) {
  const cx = -44, cz = 2052;
  const g = heightAt(cx, cz);
  const waterY = g + 0.25;

  // the basin rim (a ring of pale limestone around the pool)
  const parts = [
    { geo: new THREE.CylinderGeometry(7.5, 8.5, 0.8, 16), color: 0xcdbfa6, x: cx, y: g - 0.1, z: cz },
    { geo: new THREE.CylinderGeometry(6.2, 6.2, 0.5, 16), color: 0x6f8a52, x: cx, y: g - 0.35, z: cz }, // shallow basin floor
  ];
  scene.add(staticMesh(parts));

  // the clear teal water (its own plane using WATER_MAT)
  const geo = new THREE.CircleGeometry(6.2, 18);
  geo.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(geo, WATER_MAT);
  water.position.set(cx, waterY, cz);
  water.receiveShadow = true;
  scene.add(water);
  blueHole.water = water;
  blueHole.baseY = waterY;

  // a wooden deck/dock reaching out over the water on the south edge
  {
    const dx = cx, dz = cz + 6.5;
    const dg = heightAt(dx, dz);
    const dparts = [
      { geo: new THREE.BoxGeometry(4.0, 0.3, 4.5), color: 0x8a6543, x: dx, y: dg + 0.5, z: dz - 1.2 },
    ];
    for (const [px, pz] of [[-1.8, -2.8], [1.8, -2.8], [-1.8, 0.8], [1.8, 0.8]]) {
      dparts.push({ geo: new THREE.BoxGeometry(0.22, 1.4, 0.22), color: 0x6e5340, x: dx + px, y: dg, z: dz - 1.2 + pz });
    }
    // little railing on the outer sides
    for (const px of [-1.9, 1.9]) {
      dparts.push({ geo: new THREE.BoxGeometry(0.12, 0.7, 4.2), color: 0x8a6543, x: dx + px, y: dg + 1.0, z: dz - 1.2 });
    }
    scene.add(staticMesh(dparts));
    addWalkable(dx, dz - 1.2, 0, 2.0, 2.25, dg + 0.65);
  }

  // a rope swing on a leaning cypress branch over the water (north edge)
  {
    const tx = cx - 1.5, tz = cz - 6.5;
    const tg = heightAt(tx, tz);
    const sparts = [
      { geo: new THREE.BoxGeometry(0.18, 4.6, 0.18), color: 0x7a5c3a, x: tx, y: tg + 2.3, z: tz, rz: 0.25 }, // leaning trunk
      { geo: new THREE.BoxGeometry(4.5, 0.16, 0.16), color: 0x6e5340, x: tx + 1.6, y: tg + 4.3, z: tz, rz: -0.1 }, // branch over water
      { geo: new THREE.CylinderGeometry(0.05, 0.05, 3.2, 5), color: 0xc8b06a, x: tx + 3.2, y: tg + 2.7, z: tz },   // rope
      { geo: new THREE.CylinderGeometry(0.32, 0.32, 0.16, 8), color: 0x6e5340, x: tx + 3.2, y: tg + 1.1, z: tz, rx: Math.PI / 2 }, // swing seat
    ];
    scene.add(staticMesh(sparts));
  }

  // big bald cypress trees around the swimming hole (off the rim, not on the water)
  {
    const cparts = [];
    const ring = [
      [cx - 8.5, cz - 2], [cx - 6, cz - 8], [cx + 2, cz - 9.5],
      [cx + 8.5, cz - 1], [cx + 7.5, cz + 7], [cx - 7.5, cz + 6.5],
    ];
    for (let i = 0; i < ring.length; i++) {
      pushCypress(cparts, ring[i][0], ring[i][1], 1.0 + rng() * 0.45);
    }
    scene.add(staticMesh(cparts));
  }

  // the BLUE HOLE sign at the path entrance
  {
    const sx = cx + 2, sz = cz + 9, sg = heightAt(sx, sz);
    const sgn = paintedSign(['BLUE HOLE'], {
      w: 4.0, h: 1.1, bg: '#2e7a8a', fg: '#eaf6f8', sizes: [56], canvasW: 512, canvasH: 128,
    });
    sgn.position.set(sx, sg + 2.0, sz);
    scene.add(sgn);
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.18, 2.6, 0.18), color: 0x6e5340, x: sx, y: sg + 1.3, z: sz },
    ]));
  }
}

// =============================================================================
// 5. WIMBERLEY OVERLOOK — the scenic rim viewpoint at [120,2018]: a stone-walled
// platform (walkable) with a railing, benches, a coin-op telescope, and a sign.
// The best view in town.
// =============================================================================
function buildOverlook(scene, rng) {
  const cx = 120, cz = 2018;
  const g = heightAt(cx, cz);
  const STONE = 0xb5a288, STONE2 = 0xc9b8a0, WOOD = 0x8a6543;

  const parts = [
    // raised stone deck (player can stand on it)
    { geo: new THREE.BoxGeometry(12, 1.0, 8), color: STONE2, y: 0.5 },
    { geo: new THREE.BoxGeometry(12.4, 0.4, 8.4), color: STONE, y: 1.1 },     // deck cap
    // a low stone parapet wall along the outward (east, +x) rim
    { geo: new THREE.BoxGeometry(0.6, 1.1, 8), color: STONE, x: 5.7, y: 1.75 },
    { geo: new THREE.BoxGeometry(0.7, 0.25, 8.2), color: STONE2, x: 5.7, y: 2.4 }, // wall cap
    // side parapet stubs
    { geo: new THREE.BoxGeometry(4, 1.1, 0.6), color: STONE, x: 3.8, y: 1.75, z: -3.7 },
    { geo: new THREE.BoxGeometry(4, 1.1, 0.6), color: STONE, x: 3.8, y: 1.75, z: 3.7 },
  ];
  // a wooden railing on top of the rim wall
  for (let i = 0; i < 5; i++) {
    const rz = -3.4 + i * 1.7;
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.9, 0.16), color: WOOD, x: 5.7, y: 2.85, z: rz });
  }
  parts.push({ geo: new THREE.BoxGeometry(0.12, 0.12, 7.0), color: WOOD, x: 5.7, y: 3.25, z: 0 });

  // 3 benches facing the view
  for (const bz of [-2.5, 0, 2.5]) {
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.16, 1.5), color: WOOD, x: 3.6, y: 1.5, z: bz });      // seat
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.7, 1.5), color: WOOD, x: 3.2, y: 1.75, z: bz });     // back
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.12), color: 0x6e5340, x: 3.6, y: 1.3, z: bz - 0.65 }); // legs
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 0.12), color: 0x6e5340, x: 3.6, y: 1.3, z: bz + 0.65 });
  }

  const mesh = staticMesh(parts);
  mesh.position.set(cx, g, cz);
  scene.add(mesh);
  // the whole deck top is walkable
  addWalkable(cx, cz, 0, 6.0, 4.0, g + 1.3);
  // rim wall is a blocker so you can't walk off the edge
  addBlocker(cx + 5.7, cz, 0, 0.4, 4.0, g + 2.5);

  // the telescope (its own little mesh — easier than nesting into parts above)
  {
    const tx = cx + 4.8, tz = cz - 1.0, tg = g + 1.3;
    const tparts = [
      { geo: new THREE.CylinderGeometry(0.18, 0.24, 1.3, 8), color: 0x3a4a55, x: tx, y: tg + 0.65, z: tz },
      { geo: new THREE.CylinderGeometry(0.22, 0.16, 1.1, 8), color: 0x5b6a78, x: tx + 0.35, y: tg + 1.4, z: tz, rz: Math.PI / 2 - 0.35 },
      { geo: new THREE.SphereGeometry(0.18, 8, 6), color: 0x2c2c30, x: tx + 0.0, y: tg + 1.55, z: tz },
    ];
    scene.add(staticMesh(tparts));
  }

  // the WIMBERLEY OVERLOOK sign just behind the deck (west side, +path)
  {
    const sx = cx - 5, sz = cz, sg = heightAt(sx, sz);
    const sgn = paintedSign(['WIMBERLEY OVERLOOK', 'GREAT VIEWS!'], {
      w: 5.2, h: 1.7, bg: '#3e5a6e', fg: '#eaf6f8', sizes: [42, 40], canvasW: 768, canvasH: 220,
    });
    sgn.position.set(sx, sg + 2.6, sz);
    sgn.rotation.y = Math.PI / 2;
    scene.add(sgn);
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.2, 3.4, 0.2), color: 0x6e5340, x: sx, y: sg + 1.7, z: sz - 1.8 },
      { geo: new THREE.BoxGeometry(0.2, 3.4, 0.2), color: 0x6e5340, x: sx, y: sg + 1.7, z: sz + 1.8 },
    ]));
  }
}

// =============================================================================
// 6. SCATTERED TREES + the WELCOME TO WIMBERLEY arch near the track entrance.
// =============================================================================
function buildTreesAndWelcome(scene, rng) {
  // tasteful trees around town — kept off the rails and off the buildings.
  // (each spot hand-picked to avoid the track polyline and the five sites)
  {
    const parts = [];
    // re-picked for the relocated town (center ≈ [20,1980]); each spot clears the
    // new rail loop ≥19m and sits off the five sites and the chapel footprint.
    const oakSpots = [
      [68, 1984], [46, 1992], [40, 1990], [35, 2000],
      [45, 1955], [40, 1945], [-5, 1955],
    ];
    for (const [ox, oz] of oakSpots) pushOak(parts, ox, oz, 0.9 + rng() * 0.4);
    // cypresses cluster by the Blue Hole and one on the overlook rim
    const cypSpots = [[-50, 2030], [-58, 2030], [100, 2025]];
    for (const [cxx, czz] of cypSpots) pushCypress(parts, cxx, czz, 0.85 + rng() * 0.3);
    scene.add(staticMesh(parts));
  }

  // WELCOME TO WIMBERLEY arch on the approach into town (translated from the old
  // entrance, then pulled north to [20,1900] to stay ≥21m off the rail polyline).
  {
    const ax = 20, az = 1900, g = heightAt(ax, az);
    const WOOD = 0x6e5340;
    const parts = [
      { geo: new THREE.BoxGeometry(0.4, 5.0, 0.4), color: WOOD, x: -4.5, y: 2.5 },
      { geo: new THREE.BoxGeometry(0.4, 5.0, 0.4), color: WOOD, x: 4.5, y: 2.5 },
      { geo: new THREE.BoxGeometry(9.8, 0.6, 0.5), color: WOOD, y: 5.1 },              // cross beam
      { geo: roofGeo(9.8, 0.9, 0.5, 10), color: 0x8a6543, y: 5.4 },                    // arched top
    ];
    const mesh = staticMesh(parts);
    mesh.position.set(ax, g, az);
    scene.add(mesh);
    addBlocker(ax - 4.5, az, 0, 0.4, 0.4, g + 5.0);
    addBlocker(ax + 4.5, az, 0, 0.4, 0.4, g + 5.0);

    const sgn = paintedSign(['WELCOME TO WIMBERLEY'], {
      w: 8.0, h: 1.3, bg: '#5b7a3a', fg: '#f5f1e4', sizes: [56], canvasW: 1024, canvasH: 140,
    });
    sgn.position.set(ax, g + 5.7, az);
    scene.add(sgn);
  }
}

// =============================================================================
export function buildWimberley(scene) {
  const rng = mulberry32(19850412); // stable layout seed
  const flags = [];                  // Market Days flutter targets
  const blueHole = { water: null, baseY: 0 };

  buildChapel(scene, rng);
  buildSquare(scene, rng);
  buildMarketDays(scene, rng, flags);
  buildBlueHole(scene, rng, blueHole);
  buildOverlook(scene, rng);
  buildTreesAndWelcome(scene, rng);

  let time = 0;
  function update(dt) {
    time += dt;
    // flutter the market flags side to side
    for (const f of flags) {
      f.mesh.rotation.y = Math.sin(time * 3.0 + f.ph) * 0.5;
      f.mesh.position.x = f.baseX + Math.sin(time * 4.0 + f.ph) * 0.04;
    }
    // gently shimmer the Blue Hole water
    if (blueHole.water) {
      blueHole.water.position.y = blueHole.baseY + Math.sin(time * 1.3) * 0.04;
    }
  }

  return {
    places: [
      { name: 'The Chapel at Wimberley', x: 56, z: 2020, kind: 'town' },
      { name: 'Wimberley Square', x: 18, z: 1972, kind: 'town' },
      { name: 'Market Days', x: -18, z: 1922, kind: 'secret' },
      { name: 'Blue Hole', x: -44, z: 2052, kind: 'secret' },
      { name: 'Wimberley Overlook', x: 120, z: 2018, kind: 'secret' },
    ],
    update,
  };
}
