// military.js — FORT SENTINEL army base on the pad at [60,1180] (ground ≈ 9),
// NW of San Antonio Field (now at [250,1000]), plus the olive-drab army train set.
// Chunky merged vertex-color geometry, one mesh per object, on heightAt() ground.
// Rail clearance honored: Hill Country loop [220,1350]→[420,1290] stays 140m+ east.
import * as THREE from 'three';
import { buildRoadDiesel as rbDiesel } from './roaddiesel.js';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { addRealBogie } from './gfx/trainkit.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { wedgeGeo, taperBoxGeo, roofGeo, domeGeo } from './shapes.js';

// --- shared palette ----------------------------------------------------------
const OLIVE = 0x5a6b3c;       // olive drab
const OLIVE_DK = 0x46552f;    // darker olive
const CAMO = 0x39432a;        // camo patch green
const ARMYGRAY = 0x9aa0a6;    // jet gray
const PLANEGRAY = 0xa6abb0;   // cargo plane gray
const CONCRETE = 0xb3b0a6;
const PAVE = 0x9b988c;
const FENCEGRAY = 0x8d9096;
const SAND = 0xc7b489;        // sandbags
const WHITE = 0xf2f3ef;
const BLACK = 0x232326;
const DK = 0x3a3a3e;
const GLASS = 0x9fd8f0;
const DARKGLASS = 0x1d232b;
const HEADLIGHT = 0xfff6cc;
const TANK_HULLS = [0x4e5a33, 0x566441, 0x47532e]; // hull shade varies per flatcar

// --- local helpers (same pattern as stock2.js / hillcountry.js) ---------------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2); // axle along X
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d, flatShading: true });

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

function staticMesh(parts) {
  const m = bodyMesh(parts);
  m.receiveShadow = true;
  return m;
}

// standard two-axle bogie at local z (stock2.js convention)
function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

// rotate a local (lx, lz) offset by yaw → world offset (matches mesh ry)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// chunky 5-spoke white star (reads as the army star from a few meters away).
// axis 'x' = on a side wall (spokes in the y/z plane), 'z' = on a front wall.
function pushStar(parts, color, cx, cy, cz, r, axis) {
  const w = r * 0.32, off = r * 0.42, th = 0.05;
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 2 / 5;
    if (axis === 'x') {
      parts.push({ geo: B(th, r, w), color, x: cx, y: cy + Math.cos(a) * off, z: cz + Math.sin(a) * off, rx: a });
    } else if (axis === 'y') { // flat on a wing or pad, spokes in the x/z plane
      parts.push({ geo: B(w, th, r), color, x: cx + Math.sin(a) * off, y: cy, z: cz + Math.cos(a) * off, ry: a });
    } else {
      parts.push({ geo: B(w, r, th), color, x: cx - Math.sin(a) * off, y: cy + Math.cos(a) * off, z: cz, rz: a });
    }
  }
}

// a complete little tank (tracked hull + turret + barrel), facing +z, appended
// at offset (dx, dy, dz). Used by the motor pool AND buildTankFlat.
function tankParts(parts, hull, dx, dy, dz) {
  const TRACK = 0x2c2f26;
  parts.push(
    { geo: B(0.75, 0.85, 4.4), color: TRACK, x: dx + 1.02, y: dy + 0.46, z: dz },   // track units
    { geo: B(0.75, 0.85, 4.4), color: TRACK, x: dx - 1.02, y: dy + 0.46, z: dz },
    { geo: B(0.85, 0.1, 4.6), color: hull, x: dx + 1.02, y: dy + 0.93, z: dz },     // fenders
    { geo: B(0.85, 0.1, 4.6), color: hull, x: dx - 1.02, y: dy + 0.93, z: dz },
  );
  for (const zz of [-1.5, -0.5, 0.5, 1.5]) {                                        // road wheels
    parts.push({ geo: C(0.27, 0.08, 8), color: 0x4a4f3e, x: dx + 1.41, y: dy + 0.42, z: dz + zz, rz: Math.PI / 2 });
    parts.push({ geo: C(0.27, 0.08, 8), color: 0x4a4f3e, x: dx - 1.41, y: dy + 0.42, z: dz + zz, rz: Math.PI / 2 });
  }
  parts.push(
    { geo: B(1.8, 0.7, 4.2), color: hull, x: dx, y: dy + 1.25, z: dz },             // hull
    { geo: wedgeGeo(1.8, 0.65, 0.9), color: hull, x: dx, y: dy + 1.27, z: dz + 2.5 }, // glacis slope
    { geo: B(1.6, 0.25, 1.2), color: CAMO, x: dx, y: dy + 1.72, z: dz - 1.6 },      // engine deck grille
    { geo: taperBoxGeo(1.55, 1.95, 1.05, 1.35, 0.6), color: hull, x: dx, y: dy + 1.9, z: dz - 0.45 }, // turret
    { geo: B(0.5, 0.36, 0.4), color: hull, x: dx, y: dy + 2.0, z: dz + 0.6 },       // mantlet
    { geo: C(0.09, 2.4, 8), color: 0x33372c, x: dx, y: dy + 2.02, z: dz + 1.95, rx: Math.PI / 2 }, // barrel
    { geo: C(0.13, 0.3, 8), color: 0x23261e, x: dx, y: dy + 2.02, z: dz + 3.0, rx: Math.PI / 2 },  // muzzle
    { geo: C(0.26, 0.14, 8), color: hull, x: dx + 0.35, y: dy + 2.24, z: dz - 0.55 },              // hatch ring
    { geo: domeGeo(0.24, 8), color: CAMO, x: dx + 0.35, y: dy + 2.3, z: dz - 0.55 },               // hatch
    { geo: B(0.06, 0.5, 0.34), color: CAMO, x: dx - 0.82, y: dy + 1.92, z: dz - 0.5 },             // camo patches
    { geo: B(0.06, 0.42, 1.3), color: CAMO, x: dx + 0.93, y: dy + 1.25, z: dz + 0.8 },
    { geo: B(1.0, 0.05, 0.9), color: CAMO, x: dx - 0.2, y: dy + 1.62, z: dz + 1.2 },
  );
  return parts;
}

// canvas-painted board sign (towns.js / hillcountry.js style)
function makeSign(lines, opt = {}) {
  const W = opt.canvasW || 512, H = opt.canvasH || 192;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#4a5132';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = opt.fg || '#e8e4d0'; ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    ctx.fillStyle = (opt.colors && opt.colors[i]) || opt.fg || '#e8e4d0';
    ctx.font = `bold ${opt.sizes ? opt.sizes[i] : 48}px Arial, sans-serif`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: opt.bg || '#4a5132' });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(opt.w || 5, opt.h || 1.4, 0.14),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// gray post-and-rail security fence between two world points (see-over, 1.2m)
function fenceRun(parts, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const n = Math.max(2, Math.round(len / 4) + 1);
  const yaw = Math.atan2(dx, dz);
  let prev = null;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = x0 + dx * t, z = z0 + dz * t;
    const g = heightAt(x, z);
    parts.push({ geo: B(0.16, 1.3, 0.16), color: FENCEGRAY, x, y: g + 0.65, z });
    if (prev) {
      const seg = Math.hypot(x - prev.x, z - prev.z);
      const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2, my = (g + prev.g) / 2;
      parts.push({ geo: B(0.08, 0.13, seg), color: 0x9da1a8, x: mx, y: my + 1.12, z: mz, ry: yaw });
      parts.push({ geo: B(0.08, 0.13, seg), color: 0x9da1a8, x: mx, y: my + 0.6, z: mz, ry: yaw });
    }
    prev = { x, z, g };
  }
}

// an arc of stacked sandbags facing `facing` (jump-overable blocker)
function pushSandbags(parts, cx, cz, facing) {
  const g = heightAt(cx, cz);
  for (let i = 0; i < 6; i++) {
    const a = facing - Math.PI / 2 + (i / 5) * Math.PI;
    const x = cx + Math.sin(a) * 1.5, z = cz + Math.cos(a) * 1.5;
    parts.push({ geo: B(0.85, 0.34, 0.5), color: SAND, x, y: g + 0.17, z, ry: a });
    if (i > 0 && i < 5) parts.push({ geo: B(0.85, 0.34, 0.5), color: 0xbaa87c, x, y: g + 0.5, z, ry: a + 0.12 });
  }
  addBlocker(cx, cz, 0, 1.6, 1.6, g + 0.8);
}

// a heap of olive supply crates + a drum or two
function pushCrates(parts, cx, cz, rng) {
  const g = heightAt(cx, cz);
  for (let i = 0; i < 5; i++) {
    const s = 0.7 + rng() * 0.5;
    const x = cx + (rng() - 0.5) * 2.4, z = cz + (rng() - 0.5) * 2.4;
    parts.push({ geo: B(s, s * 0.8, s), color: i % 2 ? OLIVE_DK : 0x4f5b38, x, y: g + s * 0.4, z, ry: rng() * 1.5 });
    parts.push({ geo: B(s * 0.9, 0.07, s * 0.2), color: 0x6d7a4d, x, y: g + s * 0.8 + 0.02, z, ry: rng() * 1.5 });
  }
  parts.push({ geo: B(0.9, 0.7, 0.9), color: 0x4f5b38, x: cx, y: g + 1.1 + 0.35 - 0.7, z: cz, ry: 0.4 });
  parts.push({ geo: C(0.38, 1.05, 10), color: OLIVE_DK, x: cx + 1.6, y: g + 0.52, z: cz - 1.2 });
  parts.push({ geo: C(0.38, 1.05, 10), color: 0x5d6840, x: cx + 1.9, y: g + 0.52, z: cz - 0.3 });
  addBlocker(cx, cz, 0, 1.4, 1.4, g + 0.95);
}

// =============================================================================
// base pieces
// =============================================================================

// guarded watchtower: walkable platform + ladder + little roof
function buildTower(scene, x, z) {
  const g = heightAt(x, z);
  const LEG = 0x707a62;
  const parts = [];
  for (const [lx, lz] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) {
    parts.push({ geo: B(0.22, 5.2, 0.22), color: LEG, x: lx, y: 2.6, z: lz });
  }
  for (const ly of [1.8, 3.6]) {
    parts.push({ geo: B(2.6, 0.14, 0.14), color: LEG, y: ly, z: -1.25 });
    parts.push({ geo: B(2.6, 0.14, 0.14), color: LEG, y: ly, z: 1.25 });
    parts.push({ geo: B(0.14, 0.14, 2.6), color: LEG, x: -1.25, y: ly });
    parts.push({ geo: B(0.14, 0.14, 2.6), color: LEG, x: 1.25, y: ly });
  }
  parts.push({ geo: B(3.6, 0.22, 3.6), color: 0x8a8474, y: 5.05 });            // platform
  for (const [lx, lz] of [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]]) {
    parts.push({ geo: B(0.1, 1.05, 0.1), color: OLIVE_DK, x: lx, y: 5.65, z: lz });
    parts.push({ geo: B(0.1, 2.6, 0.1), color: LEG, x: lx * 0.91, y: 6.7, z: lz * 0.91 }); // roof posts
  }
  parts.push({ geo: B(3.5, 0.1, 0.1), color: OLIVE_DK, y: 6.12, z: -1.7 });    // railings
  parts.push({ geo: B(3.5, 0.1, 0.1), color: OLIVE_DK, y: 6.12, z: 1.7 });
  parts.push({ geo: B(0.1, 0.1, 3.5), color: OLIVE_DK, x: -1.7, y: 6.12 });
  parts.push({ geo: B(0.1, 0.1, 3.5), color: OLIVE_DK, x: 1.7, y: 6.12 });
  parts.push({ geo: new THREE.ConeGeometry(2.9, 1.1, 4), color: 0x4d5839, y: 8.5, ry: Math.PI / 4 }); // roof
  // ladder up the +z face
  parts.push({ geo: B(0.07, 5.2, 0.07), color: 0x9da1a8, x: 0.3, y: 2.6, z: 1.92 });
  parts.push({ geo: B(0.07, 5.2, 0.07), color: 0x9da1a8, x: -0.3, y: 2.6, z: 1.92 });
  for (let r = 0; r < 8; r++) {
    parts.push({ geo: B(0.66, 0.06, 0.06), color: 0x9da1a8, y: 0.6 + r * 0.6, z: 1.92 });
  }
  // searchlight on a corner
  parts.push({ geo: B(0.4, 0.36, 0.42), color: DK, x: 1.3, y: 5.95, z: -1.3, ry: -0.7 });
  parts.push({ geo: B(0.3, 0.26, 0.08), color: HEADLIGHT, x: 1.46, y: 5.95, z: -1.46, ry: -0.7 });
  const mesh = staticMesh(parts);
  mesh.position.set(x, g, z);
  scene.add(mesh);
  addWalkable(x, z, 0, 1.75, 1.75, g + 5.16);
}

// olive Quonset-hut barracks: faceted barrel of slabs (so the inside renders),
// half-disc end walls, dark doorway with a real blocker gap on the north end.
function buildQuonset(scene, hx, hz) {
  const g = heightAt(hx, hz);
  const R = 3.3, LEN = 13.6;
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k + 0.5) * (Math.PI / 5);
    parts.push({
      geo: B(2.3, 0.2, LEN), color: k % 2 ? OLIVE : 0x546538,
      x: Math.cos(a) * R, y: Math.sin(a) * R, rz: a + Math.PI / 2,
    });
  }
  // end walls: vertical half-discs (thetaStart -90° so the arch points up)
  const endGeo = new THREE.CylinderGeometry(R - 0.06, R - 0.06, 0.25, 14, 1, false, -Math.PI / 2, Math.PI);
  parts.push({ geo: endGeo, color: OLIVE_DK, z: LEN / 2 - 0.1, rx: -Math.PI / 2 });
  parts.push({ geo: endGeo.clone(), color: OLIVE_DK, z: -LEN / 2 + 0.1, rx: -Math.PI / 2 });
  // doorway (north end, -z): dark recess you walk through + frame + windows
  parts.push({ geo: B(1.5, 2.3, 0.5), color: 0x23291b, y: 1.15, z: -LEN / 2 + 0.1 });
  parts.push({ geo: B(1.8, 0.16, 0.4), color: WHITE, y: 2.36, z: -LEN / 2 + 0.1 });
  parts.push({ geo: B(0.7, 0.7, 0.32), color: 0xffe2a0, x: 1.9, y: 1.7, z: -LEN / 2 + 0.1 });
  parts.push({ geo: B(0.7, 0.7, 0.32), color: 0xffe2a0, x: -1.9, y: 1.7, z: -LEN / 2 + 0.1 });
  parts.push({ geo: B(0.7, 0.7, 0.32), color: 0xffe2a0, y: 1.7, z: LEN / 2 - 0.1 });
  // interior: floor, cots with pillows, footlockers + a stovepipe outside
  parts.push({ geo: B(6.2, 0.12, 13.2), color: 0x9a8f74, y: 0.06 });
  for (const side of [-1, 1]) {
    for (const cz of [-3.4, 0.6, 4.2]) {
      parts.push({ geo: B(1.0, 0.36, 2.1), color: 0x5d6840, x: side * 2.0, y: 0.42, z: cz });
      parts.push({ geo: B(0.6, 0.14, 0.5), color: WHITE, x: side * 2.0, y: 0.66, z: cz + 0.65 });
      parts.push({ geo: B(0.8, 0.5, 0.5), color: 0x424d33, x: side * 2.0, y: 0.31, z: cz - 1.6 });
    }
  }
  parts.push({ geo: C(0.09, 1.0, 6), color: BLACK, y: 3.55, z: 4.2 });
  parts.push({ geo: C(0.15, 0.08, 6), color: BLACK, y: 4.05, z: 4.2 });
  const mesh = staticMesh(parts);
  mesh.position.set(hx, g, hz);
  scene.add(mesh);
  // blockers: sides + rear solid, front split to leave the door gap
  addBlocker(hx + 2.9, hz, 0, 0.7, LEN / 2, g + 3.4);
  addBlocker(hx - 2.9, hz, 0, 0.7, LEN / 2, g + 3.4);
  addBlocker(hx, hz + LEN / 2 - 0.1, 0, 3.2, 0.3, g + 3.4);
  addBlocker(hx + 2.05, hz - LEN / 2 + 0.1, 0, 1.25, 0.3, g + 3.4);
  addBlocker(hx - 2.05, hz - LEN / 2 + 0.1, 0, 1.25, 0.3, g + 3.4);
}

// headquarters: thin-walled (so you can walk in the door gap), flat parapet
// roof, star over the door, radio mast. Faces +z local — yawed toward the gate.
function buildHQ(scene, cx, cz, yaw) {
  const g = heightAt(cx, cz);
  const WALL = 0xb0a888, TRIM = 0x8a8062;
  const h = 4.2;
  const parts = [
    { geo: B(12.4, 0.2, 9.4), color: 0x9a9181, y: 0.1 },                  // floor
    { geo: B(0.3, h, 9), color: WALL, x: -5.85, y: h / 2 },               // side walls
    { geo: B(0.3, h, 9), color: WALL, x: 5.85, y: h / 2 },
    { geo: B(11.4, h, 0.3), color: WALL, y: h / 2, z: -4.35 },            // back wall
    { geo: B(5.0, h, 0.3), color: WALL, x: -3.5, y: h / 2, z: 4.35 },     // front, door gap center
    { geo: B(5.0, h, 0.3), color: WALL, x: 3.5, y: h / 2, z: 4.35 },
    { geo: B(2.4, 1.4, 0.3), color: WALL, y: 3.5, z: 4.35 },              // door header
    { geo: B(12.6, 0.3, 9.6), color: TRIM, y: h + 0.15 },                 // flat roof
    { geo: B(12.9, 0.5, 0.3), color: TRIM, y: h + 0.5, z: 4.65 },         // parapet
    { geo: B(12.9, 0.5, 0.3), color: TRIM, y: h + 0.5, z: -4.65 },
    { geo: B(0.3, 0.5, 9.6), color: TRIM, x: -6.3, y: h + 0.5 },
    { geo: B(0.3, 0.5, 9.6), color: TRIM, x: 6.3, y: h + 0.5 },
    { geo: B(3.2, 0.3, 1.5), color: CONCRETE, y: 0.15, z: 5.2 },          // front steps
    // interior: commander's desk, map table with a green map, chairs
    { geo: B(2.4, 0.9, 1.1), color: 0x6e5340, x: -2.6, y: 0.65, z: -2.2 },
    { geo: B(0.6, 0.55, 0.6), color: OLIVE_DK, x: -2.6, y: 0.48, z: -1.0 },
    { geo: B(3.0, 0.85, 1.7), color: 0x5b4632, x: 2.4, y: 0.62, z: -1.2 },
    { geo: B(2.8, 0.06, 1.5), color: 0x7da06a, x: 2.4, y: 1.08, z: -1.2 },
    { geo: B(0.6, 0.55, 0.6), color: OLIVE_DK, x: 2.4, y: 0.48, z: 0.4 },
    // radio mast on the roof corner
    { geo: C(0.05, 3.4, 6), color: DK, x: 4.8, y: h + 1.9, z: -3.2 },
    { geo: B(1.0, 0.05, 0.05), color: DK, x: 4.8, y: h + 3.1, z: -3.2 },
    { geo: B(0.05, 0.05, 1.0), color: DK, x: 4.8, y: h + 2.6, z: -3.2 },
  ];
  // windows flanking the door + along the sides
  for (const wx of [-2.6, -4.6, 2.6, 4.6]) {
    parts.push({ geo: B(1.0, 1.1, 0.12), color: GLASS, x: wx, y: 2.5, z: 4.52 });
  }
  for (const wz of [-2.6, 0, 2.6]) {
    parts.push({ geo: B(0.12, 1.1, 1.0), color: GLASS, x: -6.02, y: 2.5, z: wz });
    parts.push({ geo: B(0.12, 1.1, 1.0), color: GLASS, x: 6.02, y: 2.5, z: wz });
  }
  pushStar(parts, WHITE, 0, 3.5, 4.55, 0.7, 'z'); // star over the door
  const mesh = staticMesh(parts);
  mesh.position.set(cx, g, cz);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  let p = lw(cx, cz, yaw, -5.85, 0); addBlocker(p[0], p[1], yaw, 0.4, 4.6, g + h + 0.6);
  p = lw(cx, cz, yaw, 5.85, 0); addBlocker(p[0], p[1], yaw, 0.4, 4.6, g + h + 0.6);
  p = lw(cx, cz, yaw, 0, -4.35); addBlocker(p[0], p[1], yaw, 5.9, 0.4, g + h + 0.6);
  p = lw(cx, cz, yaw, -3.5, 4.35); addBlocker(p[0], p[1], yaw, 2.55, 0.4, g + h + 0.6);
  p = lw(cx, cz, yaw, 3.5, 4.35); addBlocker(p[0], p[1], yaw, 2.55, 0.4, g + h + 0.6);
  return g;
}

// humvee-ish utility truck parked at (x, z)
function buildHumvee(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const parts = [
    { geo: B(2.0, 0.4, 3.6), color: 0x3a4030, y: 0.75 },                    // chassis
    { geo: B(2.05, 0.55, 3.7), color: OLIVE, y: 1.2 },                      // wide body
    { geo: B(1.9, 0.45, 1.1), color: OLIVE, y: 1.62, z: 1.25 },             // hood
    { geo: B(1.95, 0.75, 2.0), color: OLIVE, y: 1.85, z: -0.45 },           // cabin
    { geo: B(1.7, 0.42, 0.1), color: DARKGLASS, y: 1.98, z: 0.57 },         // windshield
    { geo: B(0.1, 0.4, 1.7), color: DARKGLASS, x: 1.0, y: 1.95, z: -0.45 }, // side windows
    { geo: B(0.1, 0.4, 1.7), color: DARKGLASS, x: -1.0, y: 1.95, z: -0.45 },
    { geo: B(2.0, 0.12, 2.1), color: 0x4a5138, y: 2.28, z: -0.45 },         // roof slab
    { geo: B(2.1, 0.25, 0.3), color: DK, y: 0.8, z: 1.95 },                 // bumpers
    { geo: B(2.1, 0.25, 0.3), color: DK, y: 0.8, z: -1.95 },
    { geo: B(0.3, 0.18, 0.1), color: HEADLIGHT, x: 0.7, y: 1.55, z: 1.82 },
    { geo: B(0.3, 0.18, 0.1), color: HEADLIGHT, x: -0.7, y: 1.55, z: 1.82 },
    { geo: B(0.06, 0.5, 1.4), color: CAMO, x: 1.04, y: 1.2, z: 0.4 },       // camo patch
    { geo: B(0.4, 0.55, 0.18), color: 0x4f5b38, x: -0.7, y: 1.5, z: -1.92 },// jerry can
  ];
  for (const [wx, wz] of [[-0.95, 1.25], [0.95, 1.25], [-0.95, -1.25], [0.95, -1.25]]) {
    parts.push({ geo: C(0.42, 0.32, 10), color: 0x1a1a1d, x: wx, y: 0.42, z: wz, rz: Math.PI / 2 });
  }
  const mesh = staticMesh(parts);
  mesh.position.set(x, g, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  addBlocker(x, z, yaw, 1.15, 2.0, g + 2.4);
}

// gray fighter jet on a concrete display pylon (swept wings, twin tails, canopy)
// shared fighter airframe, nose +z, centered on the fuselage axis. Used by the
// pedestal gate guards AND the patrol jets so the whole wing matches.
function jetAirframe(parts, tint) {
  const dk = 0x4a4f55;
  parts.push(
    { geo: C(0.55, 6.5, 10), color: tint, rx: Math.PI / 2 },                                   // fuselage
    { geo: new THREE.ConeGeometry(0.54, 1.6, 10), color: tint, z: 4.0, rx: Math.PI / 2 },      // nose cone
    { geo: new THREE.ConeGeometry(0.21, 0.6, 8), color: BLACK, z: 4.85, rx: Math.PI / 2 },     // black radome tip
    { geo: C(0.035, 0.9, 5), color: DK, z: 5.5, rx: Math.PI / 2 },                             // pitot boom
    { geo: B(0.6, 0.14, 1.4), color: 0x2e3338, y: 0.5, z: 2.75 },                              // anti-glare panel
    { geo: taperBoxGeo(0.72, 1.7, 0.42, 1.0, 0.55), color: DARKGLASS, y: 0.58, z: 1.65 },      // canopy glass
    { geo: B(0.74, 0.07, 0.12), color: tint, y: 0.6, z: 1.2 },                                 // canopy bow frame
    { geo: B(0.44, 0.6, 1.7), color: dk, x: 0.7, y: -0.1, z: 0.9 },                            // intakes
    { geo: B(0.44, 0.6, 1.7), color: dk, x: -0.7, y: -0.1, z: 0.9 },
    { geo: B(0.3, 0.42, 0.1), color: 0x14161a, x: 0.7, y: -0.1, z: 1.78 },                     // intake mouths
    { geo: B(0.3, 0.42, 0.1), color: 0x14161a, x: -0.7, y: -0.1, z: 1.78 },
    { geo: B(0.5, 0.26, 4.0), color: tint, y: 0.44, z: -0.5 },                                 // dorsal spine
    { geo: B(2.9, 0.12, 1.6), color: tint, x: 1.7, z: -0.7, ry: 0.5 },                         // swept wings
    { geo: B(2.9, 0.12, 1.6), color: tint, x: -1.7, z: -0.7, ry: -0.5 },
    { geo: B(0.1, 1.3, 1.15), color: tint, x: 0.52, y: 0.78, z: -2.7, rz: -0.16 },             // twin canted tails
    { geo: B(0.1, 1.3, 1.15), color: tint, x: -0.52, y: 0.78, z: -2.7, rz: 0.16 },
    { geo: B(0.12, 0.3, 1.17), color: 0xc8412e, x: 0.6, y: 1.36, z: -2.72, rz: -0.16 },        // red fin caps
    { geo: B(0.12, 0.3, 1.17), color: 0xc8412e, x: -0.6, y: 1.36, z: -2.72, rz: 0.16 },
    { geo: B(1.5, 0.1, 1.0), color: tint, x: 0.95, z: -2.9, ry: 0.4 },                         // stabilators
    { geo: B(1.5, 0.1, 1.0), color: tint, x: -0.95, z: -2.9, ry: -0.4 },
    { geo: C(0.3, 0.7, 10), color: 0x3a3e44, x: 0.33, z: -3.4, rx: Math.PI / 2 },              // nozzles
    { geo: C(0.3, 0.7, 10), color: 0x3a3e44, x: -0.33, z: -3.4, rx: Math.PI / 2 },
    { geo: C(0.22, 0.12, 10), color: 0x16181c, x: 0.33, z: -3.76, rx: Math.PI / 2 },           // nozzle throats
    { geo: C(0.22, 0.12, 10), color: 0x16181c, x: -0.33, z: -3.76, rx: Math.PI / 2 },
    { geo: C(0.28, 2.6, 8), color: tint, y: -0.6, z: 0.3, rx: Math.PI / 2 },                   // belly fuel tank
    { geo: new THREE.ConeGeometry(0.27, 0.6, 8), color: tint, y: -0.6, z: 1.9, rx: Math.PI / 2 },
  );
  // wingtip missiles: white body, red seeker tip, little cross fins
  for (const s of [-1, 1]) {
    const mx = s * 3.0, mz = -1.15;
    parts.push(
      { geo: C(0.09, 1.7, 6), color: WHITE, x: mx, z: mz, rx: Math.PI / 2 },
      { geo: new THREE.ConeGeometry(0.085, 0.4, 6), color: 0xc8412e, x: mx, z: mz + 1.05, rx: Math.PI / 2 },
      { geo: B(0.42, 0.04, 0.32), color: WHITE, x: mx, z: mz - 0.55 },
      { geo: B(0.04, 0.42, 0.32), color: WHITE, x: mx, z: mz - 0.55 },
    );
  }
  // fuselage stars + star-in-disc roundels flat on each wing
  pushStar(parts, WHITE, 0.58, 0.05, 0.4, 0.5, 'x');
  pushStar(parts, WHITE, -0.58, 0.05, 0.4, 0.5, 'x');
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.42, 0.05, 12), color: 0x2b4f8a, x: s * 1.9, y: 0.1, z: -0.85 });
    pushStar(parts, WHITE, s * 1.9, 0.14, -0.85, 0.38, 'y');
  }
}

function buildDisplayJet(scene, gw, x, z, yaw) {
  const g = heightAt(x, z);
  gw.push({ geo: B(4.2, 0.16, 3.2), color: CONCRETE, x, y: g + 0.08, z });
  gw.push({ geo: taperBoxGeo(2.4, 1.7, 0.9, 0.7, 2.5), color: CONCRETE, x, y: g + 1.35, z });
  const parts = [];
  jetAirframe(parts, ARMYGRAY);
  const jet = staticMesh(parts);
  jet.position.set(x, g + 3.05, z);
  jet.rotation.y = yaw;
  jet.rotation.x = -0.14; // nose proudly up
  scene.add(jet);
  addBlocker(x, z, yaw, 1.3, 1.5, g + 2.6);
}

// big 4-engine high-wing cargo plane parked on its own apron, nose +z local
function buildCargoPlane(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const parts = [
    { geo: C(1.9, 17, 12), color: PLANEGRAY, y: 2.6, z: 0.5, rx: Math.PI / 2 },           // fuselage
    { geo: domeGeo(1.9, 12), color: PLANEGRAY, y: 2.6, z: 9.0, rx: Math.PI / 2 },         // nose
    { geo: B(1.9, 0.5, 0.6), color: DARKGLASS, y: 3.6, z: 9.4 },                          // cockpit glass
    { geo: B(0.5, 0.5, 0.5), color: DARKGLASS, x: 1.45, y: 3.5, z: 9.0 },
    { geo: B(0.5, 0.5, 0.5), color: DARKGLASS, x: -1.45, y: 3.5, z: 9.0 },
    { geo: new THREE.ConeGeometry(1.85, 6, 12), color: PLANEGRAY, y: 3.2, z: -10.4, rx: -Math.PI / 2 + 0.18 }, // upswept tail
    { geo: B(0.35, 4.6, 2.6), color: PLANEGRAY, y: 6.0, z: -12.0 },                       // tail fin
    { geo: B(0.45, 0.7, 2.8), color: OLIVE_DK, y: 8.2, z: -12.0 },                        // fin cap stripe
    { geo: B(7.5, 0.25, 2.0), color: PLANEGRAY, y: 4.7, z: -12.2 },                       // horizontal stab
    { geo: B(31, 0.4, 4.2), color: PLANEGRAY, y: 4.6, z: 2.0 },                           // the high wing
    { geo: B(3.4, 0.55, 4.6), color: 0x8f949a, y: 4.55, z: 2.0 },                         // wing fairing
    { geo: B(0.7, 0.9, 3.6), color: 0x8f949a, x: 2.1, y: 1.45, z: 0.4 },                  // gear sponsons
    { geo: B(0.7, 0.9, 3.6), color: 0x8f949a, x: -2.1, y: 1.45, z: 0.4 },
    { geo: B(1.9, 0.18, 2.8), color: 0x6f7470, y: 0.95, z: -7.6, rx: 0.42 },              // rear ramp line
  ];
  for (const ex of [-9.4, -4.7, 4.7, 9.4]) {                                              // 4 engines + props
    parts.push({ geo: C(0.6, 2.5, 10), color: 0x8f949a, x: ex, y: 4.0, z: 3.2, rx: Math.PI / 2 });
    parts.push({ geo: new THREE.ConeGeometry(0.28, 0.7, 8), color: DK, x: ex, y: 4.0, z: 4.7, rx: Math.PI / 2 });
    parts.push({ geo: B(0.16, 2.7, 0.1), color: 0x33363a, x: ex, y: 4.0, z: 4.55 });
    parts.push({ geo: B(2.7, 0.16, 0.1), color: 0x33363a, x: ex, y: 4.0, z: 4.55 });
  }
  for (const [wx, wz] of [[2.1, -0.6], [2.1, 1.4], [-2.1, -0.6], [-2.1, 1.4]]) {          // wheels
    parts.push({ geo: C(0.5, 0.4, 10), color: 0x1a1a1d, x: wx, y: 0.5, z: wz, rz: Math.PI / 2 });
  }
  parts.push({ geo: C(0.38, 0.36, 10), color: 0x1a1a1d, y: 0.4, z: 8.0, rz: Math.PI / 2 });
  parts.push({ geo: C(0.08, 1.2, 6), color: 0x8f949a, y: 1.2, z: 8.0 });                  // nose strut
  pushStar(parts, WHITE, 1.93, 2.9, 5.6, 0.8, 'x');
  pushStar(parts, WHITE, -1.93, 2.9, 5.6, 0.8, 'x');
  const mesh = staticMesh(parts);
  mesh.position.set(x, g, z);
  mesh.rotation.y = yaw;
  scene.add(mesh);
  addBlocker(x, z, yaw, 3.2, 13.0, g + 4.8);
}

// helicopter on the H-pad; returns the drooping rotor mesh for the update loop
function buildHelicopter(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const HELI = 0x55613a;
  const parts = [
    { geo: B(1.5, 1.3, 3.2), color: HELI, y: 1.6, z: 0.3 },                          // cabin
    { geo: taperBoxGeo(1.4, 0.9, 0.9, 0.3, 1.1), color: DARKGLASS, y: 1.55, z: 2.05, rx: Math.PI / 2 }, // glass nose
    { geo: B(0.4, 0.45, 3.4), color: HELI, y: 1.95, z: -2.8 },                       // tail boom
    { geo: B(0.12, 1.1, 0.7), color: HELI, y: 2.6, z: -4.35 },                       // tail fin
    { geo: B(0.05, 1.3, 0.14), color: 0x33363a, x: 0.28, y: 2.7, z: -4.35 },         // tail rotor
    { geo: B(0.05, 0.14, 1.3), color: 0x33363a, x: 0.28, y: 2.7, z: -4.35 },
    { geo: B(1.45, 0.4, 0.1), color: OLIVE_DK, y: 1.75, z: -1.32 },                  // engine bulge
    { geo: B(0.9, 0.35, 1.4), color: OLIVE_DK, y: 2.4, z: -0.2 },
    { geo: C(0.09, 0.5, 6), color: DK, y: 2.7, z: 0.2 },                             // rotor mast
    { geo: B(0.08, 0.08, 2.6), color: 0x6f7470, x: 0.8, y: 0.45, z: 0.2 },           // skids
    { geo: B(0.08, 0.08, 2.6), color: 0x6f7470, x: -0.8, y: 0.45, z: 0.2 },
    { geo: B(0.07, 0.6, 0.07), color: 0x6f7470, x: 0.78, y: 0.75, z: -0.7, rz: 0.25 },
    { geo: B(0.07, 0.6, 0.07), color: 0x6f7470, x: -0.78, y: 0.75, z: -0.7, rz: -0.25 },
    { geo: B(0.07, 0.6, 0.07), color: 0x6f7470, x: 0.78, y: 0.75, z: 1.1, rz: 0.25 },
    { geo: B(0.07, 0.6, 0.07), color: 0x6f7470, x: -0.78, y: 0.75, z: 1.1, rz: -0.25 },
  ];
  pushStar(parts, WHITE, 0.77, 1.6, -0.5, 0.5, 'x');
  pushStar(parts, WHITE, -0.77, 1.6, -0.5, 0.5, 'x');
  const body = staticMesh(parts);
  body.position.set(x, g, z);
  body.rotation.y = yaw;
  scene.add(body);
  // drooping rotor blades — slowly windmilling in the breeze
  const droop = 0.09, c = Math.cos(droop) * 1.5, dy = -Math.sin(droop) * 1.5;
  const rotor = bodyMesh([
    { geo: C(0.16, 0.2, 8), color: DK },
    { geo: B(0.16, 0.05, 2.7), color: 0x33363a, y: dy, z: c, rx: droop },
    { geo: B(0.16, 0.05, 2.7), color: 0x33363a, y: dy, z: -c, rx: -droop },
    { geo: B(2.7, 0.05, 0.16), color: 0x33363a, x: c, y: dy, rz: -droop },
    { geo: B(2.7, 0.05, 0.16), color: 0x33363a, x: -c, y: dy, rz: droop },
  ]);
  rotor.position.set(x, g + 2.95, z);
  scene.add(rotor);
  addBlocker(x, z, yaw, 1.2, 2.6, g + 2.6);
  return rotor;
}

// =============================================================================
// FORT SENTINEL — pad [60,1180] r120, compound rectangle x -5..125, z 1115..1245
// =============================================================================
export function buildMilitaryBase(scene) {
  const rng = mulberry32(19440606);
  const gw = []; // groundworks: pavement, gate, sandbags, crates, flag pole...

  // --- perimeter fence (low — blocks walking, you can see right over it) ------
  {
    const fp = [];
    fenceRun(fp, -5, 1115, 125, 1115);   // north
    fenceRun(fp, -5, 1245, 125, 1245);   // south
    fenceRun(fp, -5, 1115, -5, 1245);    // west
    fenceRun(fp, 125, 1115, 125, 1172);  // east, north of the gate
    fenceRun(fp, 125, 1188, 125, 1245);  // east, south of the gate
    scene.add(staticMesh(fp));
    addBlocker(60, 1115, 0, 65.4, 0.35, heightAt(60, 1115) + 1.3);
    addBlocker(60, 1245, 0, 65.4, 0.35, heightAt(60, 1245) + 1.3);
    addBlocker(-5, 1180, 0, 0.35, 65.4, heightAt(-5, 1180) + 1.3);
    addBlocker(125, 1143.5, 0, 0.35, 28.5, heightAt(125, 1143.5) + 1.3);
    addBlocker(125, 1216.5, 0, 0.35, 28.5, heightAt(125, 1216.5) + 1.3);
  }

  // --- MAIN GATE: pillars, striped barrier (hop it!), guard hut, big sign -----
  {
    const gG = heightAt(125, 1180);
    for (const pz of [1172, 1188]) {
      gw.push({ geo: B(0.9, 2.4, 0.9), color: CONCRETE, x: 125, y: gG + 1.2, z: pz });
      gw.push({ geo: B(1.1, 0.2, 1.1), color: 0x8a8478, x: 125, y: gG + 2.5, z: pz });
      gw.push({ geo: B(0.3, 0.25, 0.3), color: HEADLIGHT, x: 125, y: gG + 2.72, z: pz });
    }
    // striped barrier arm across the north half of the gap, walk-around south
    gw.push({ geo: C(0.13, 1.4, 8), color: DK, x: 120, y: gG + 0.7, z: 1173.6 });
    gw.push({ geo: B(0.35, 0.4, 0.5), color: DK, x: 120, y: gG + 1.15, z: 1173.6 });
    for (let s = 0; s < 5; s++) {
      gw.push({
        geo: B(0.15, 0.15, 1.75), color: s % 2 ? WHITE : 0xc23b2e,
        x: 120, y: gG + 1.18, z: 1174.6 + s * 1.7,
      });
    }
    addBlocker(120, 1178.6, 0, 0.3, 5.0, gG + 1.2); // jump-overable
    // guard hut beside the road
    const gh = heightAt(119, 1170);
    const hut = staticMesh([
      { geo: B(2.8, 2.7, 2.8), color: 0x707a58, y: 1.35 },
      { geo: B(2.9, 0.7, 2.9), color: GLASS, y: 1.95 },
      { geo: B(3.3, 0.2, 3.3), color: OLIVE_DK, y: 2.85 },
      { geo: B(0.9, 1.8, 0.12), color: 0x33402a, y: 0.9, z: 1.42 },
      { geo: B(0.5, 0.5, 0.1), color: 0xffe2a0, y: 2.0, z: 1.45 },
    ]);
    hut.position.set(119, gh, 1170);
    scene.add(hut);
    addBlocker(119, 1170, 0, 1.5, 1.5, gh + 3.0);
    // FORT SENTINEL — RESTRICTED sign, facing the airport
    const gs = heightAt(123, 1192);
    const sign = makeSign(['FORT SENTINEL', 'RESTRICTED'], {
      w: 6.5, h: 1.8, bg: '#4a5132', fg: '#e8e4d0', colors: ['#e8e4d0', '#e05a3a'],
      sizes: [56, 46], canvasW: 768, canvasH: 224,
    });
    sign.position.set(123, gs + 2.3, 1192);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
    gw.push({ geo: B(0.18, 2.6, 0.18), color: OLIVE_DK, x: 123, y: gs + 1.3, z: 1189.5 });
    gw.push({ geo: B(0.18, 2.6, 0.18), color: OLIVE_DK, x: 123, y: gs + 1.3, z: 1194.5 });
  }

  // --- pavement: entrance road, parade ground, motor pool, cargo apron, H-pad -
  {
    const gR = heightAt(90, 1180);
    gw.push({ geo: B(70, 0.12, 7), color: PAVE, x: 90, y: gR + 0.05, z: 1180 });
    const gP = heightAt(40, 1195);
    gw.push({ geo: C(9, 0.12, 14), color: 0x8fae6a, x: 40, y: gP + 0.05, z: 1195 }); // parade lawn
    const gM = heightAt(60, 1140);
    gw.push({ geo: B(60, 0.14, 26), color: PAVE, x: 60, y: gM + 0.05, z: 1140 });    // motor pool slab
    const gA = heightAt(10, 1135);
    gw.push({ geo: B(28, 0.14, 32), color: 0xa3a096, x: 10, y: gA + 0.05, z: 1135 }); // cargo apron
    const gH = heightAt(95, 1228);
    gw.push({ geo: C(8, 0.16, 14), color: 0x6f7270, x: 95, y: gH + 0.06, z: 1228 });  // H-pad
    gw.push({ geo: B(0.6, 0.06, 4.0), color: WHITE, x: 93.5, y: gH + 0.18, z: 1228 });
    gw.push({ geo: B(0.6, 0.06, 4.0), color: WHITE, x: 96.5, y: gH + 0.18, z: 1228 });
    gw.push({ geo: B(2.4, 0.06, 0.6), color: WHITE, x: 95, y: gH + 0.18, z: 1228 });
  }

  // --- HQ + the flag pole (flag sways gently in update) ------------------------
  buildHQ(scene, 48, 1180, Math.PI / 2);
  let flag;
  {
    const gF = heightAt(64, 1172);
    gw.push({ geo: C(0.45, 0.5, 10), color: CONCRETE, x: 64, y: gF + 0.25, z: 1172 });
    gw.push({ geo: C(0.07, 10.5, 8), color: 0xd7d9dc, x: 64, y: gF + 5.25, z: 1172 });
    gw.push({ geo: new THREE.SphereGeometry(0.15, 8, 6), color: 0xd4af37, x: 64, y: gF + 10.6, z: 1172 });
    // stars & stripes, pole edge at the mesh origin so it sways around the pole
    const fparts = [{ geo: B(1.9, 1.1, 0.05), color: WHITE, x: 0.97 }];
    for (const sy of [0.471, 0.157, -0.157, -0.471]) {
      fparts.push({ geo: B(1.92, 0.157, 0.06), color: 0xb22b35, x: 0.97, y: sy });
    }
    fparts.push({ geo: B(0.85, 0.47, 0.07), color: 0x2b3f78, x: 0.44, y: 0.315 });
    for (const [fx, fy] of [[0.2, 0.42], [0.62, 0.42], [0.2, 0.2], [0.62, 0.2], [0.41, 0.31]]) {
      fparts.push({ geo: B(0.09, 0.09, 0.08), color: WHITE, x: fx, y: fy });
    }
    flag = bodyMesh(fparts);
    flag.position.set(64, gF + 9.7, 1172);
    scene.add(flag);
  }

  // --- 3 Quonset-hut barracks, doors facing the parade ground -----------------
  buildQuonset(scene, 12, 1212);
  buildQuonset(scene, 32, 1212);
  buildQuonset(scene, 52, 1212);

  // --- motor pool: 3 humvees + 2 tanks ----------------------------------------
  buildHumvee(scene, 40, 1134, Math.PI);
  buildHumvee(scene, 52, 1134, Math.PI);
  buildHumvee(scene, 64, 1134, Math.PI + 0.06);
  for (let k = 0; k < 2; k++) {
    const tx = 78, tz = 1136 + k * 10;
    const gT = heightAt(tx, tz);
    const tank = staticMesh(tankParts([], TANK_HULLS[k], 0, 0, 0));
    tank.position.set(tx, gT, tz);
    tank.rotation.y = -Math.PI / 2;
    scene.add(tank);
    addBlocker(tx, tz, -Math.PI / 2, 1.5, 2.6, gT + 2.6);
  }

  // --- static display aircraft (look, don't ride) ------------------------------
  buildDisplayJet(scene, gw, 100, 1163, 2.6);
  buildDisplayJet(scene, gw, 100, 1197, 0.6);
  buildCargoPlane(scene, 10, 1135, Math.PI / 2); // nose east toward the yard
  const rotor = buildHelicopter(scene, 95, 1228, -0.6);

  // --- watchtowers, sandbag positions, supply crates ---------------------------
  buildTower(scene, 2, 1122);
  buildTower(scene, 118, 1238);
  pushSandbags(gw, 113, 1171, Math.PI / 2);
  pushSandbags(gw, 113, 1189, Math.PI / 2);
  pushSandbags(gw, 60, 1158, Math.PI);
  pushCrates(gw, 58, 1206, rng);
  pushCrates(gw, 34, 1149, rng);
  pushCrates(gw, 117, 1206, rng);

  // --- the air strip: F-19s really fly traffic patterns from here -------------
  const gyR = heightAt(60, 1262);
  gw.push({ geo: new THREE.BoxGeometry(190, 0.5, 16), color: 0x33363c, x: 60, y: gyR - 0.05, z: 1262 });
  // solid white edge stripes
  gw.push({ geo: new THREE.BoxGeometry(190, 0.04, 0.5), color: WHITE, x: 60, y: gyR + 0.22, z: 1254.7 });
  gw.push({ geo: new THREE.BoxGeometry(190, 0.04, 0.5), color: WHITE, x: 60, y: gyR + 0.22, z: 1269.3 });
  // centerline dashes (kept clear of the numbers and thresholds)
  for (let k = 0; k < 10; k++) {
    gw.push({ geo: new THREE.BoxGeometry(3.2, 0.06, 0.55), color: 0xe8e8e4, x: -10 + k * 15.5, y: gyR + 0.23, z: 1262 });
  }
  // piano-key threshold bars at both ends
  for (const ex of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      gw.push({ geo: new THREE.BoxGeometry(5.5, 0.06, 1.1), color: WHITE, x: 60 + ex * 88, y: gyR + 0.23, z: 1256.2 + k * 2.3 });
    }
  }
  // painted runway numbers 09 / 27 (7-segment style)
  const SEG = { 0: [1, 1, 1, 1, 1, 1, 0], 9: [1, 1, 1, 1, 0, 1, 1], 2: [1, 1, 0, 1, 1, 0, 1], 7: [1, 1, 1, 0, 0, 0, 0] };
  const SEGPOS = [[3.1, 0, 0], [1.55, 1.45, 1], [-1.55, 1.45, 1], [-3.1, 0, 0], [-1.55, -1.45, 1], [1.55, -1.45, 1], [0, 0, 0]];
  const pushDigit = (d, cx, cz, dir) => {
    for (let i = 0; i < 7; i++) {
      if (!SEG[d][i]) continue;
      const [dx, dz, vert] = SEGPOS[i];
      gw.push({
        geo: vert ? new THREE.BoxGeometry(3.2, 0.06, 0.7) : new THREE.BoxGeometry(0.7, 0.06, 3.2),
        color: 0xe8e8e4, x: cx + dx * dir, y: gyR + 0.24, z: cz + dz * dir,
      });
    }
  };
  pushDigit(0, -20, 1259.4, 1); pushDigit(9, -20, 1264.6, 1);    // west end: 09
  pushDigit(2, 140, 1264.6, -1); pushDigit(7, 140, 1259.4, -1);  // east end: 27
  // taxiway from the base apron up to the runway, with a hold-short bar
  const gyT = heightAt(60, 1232);
  gw.push({ geo: new THREE.BoxGeometry(9, 0.4, 46), color: 0x3f4248, x: 60, y: gyT - 0.06, z: 1231 });
  for (let k = 0; k < 6; k++) {
    gw.push({ geo: new THREE.BoxGeometry(0.4, 0.06, 3.4), color: 0xf2c12e, x: 60, y: gyT + 0.17, z: 1212 + k * 7 });
  }
  gw.push({ geo: new THREE.BoxGeometry(7, 0.06, 0.4), color: 0xf2c12e, x: 60, y: gyT + 0.17, z: 1251.2 });
  gw.push({ geo: new THREE.BoxGeometry(7, 0.06, 0.4), color: 0xf2c12e, x: 60, y: gyT + 0.17, z: 1252.2 });
  // helipad under the helicopter: dark disc, white ring + H
  const gh = heightAt(95, 1228);
  gw.push({ geo: C(7.5, 0.12, 18), color: 0x3a3d42, x: 95, y: gh + 0.02, z: 1228 });
  gw.push({ geo: new THREE.RingGeometry(5.6, 6.4, 18), color: WHITE, x: 95, y: gh + 0.1, z: 1228, rx: -Math.PI / 2 });
  gw.push({ geo: B(0.7, 0.05, 4.4), color: WHITE, x: 93.6, y: gh + 0.1, z: 1228 });
  gw.push({ geo: B(0.7, 0.05, 4.4), color: WHITE, x: 96.4, y: gh + 0.1, z: 1228 });
  gw.push({ geo: B(2.1, 0.05, 0.7), color: WHITE, x: 95, y: gh + 0.1, z: 1228 });
  // windsock pole (the sock itself is animated, below)
  const gws = heightAt(135, 1250);
  gw.push({ geo: C(0.08, 5, 8), color: FENCEGRAY, x: 135, y: gws + 2.5, z: 1250 });

  scene.add(staticMesh(gw));

  // glowing runway lights — basic material so they shine at night
  const lightParts = [];
  for (let k = 0; k <= 12; k++) {
    const lx = -33 + k * 15.5;
    lightParts.push({ geo: B(0.24, 0.24, 0.24), color: 0xfff2b0, x: lx, y: gyR + 0.3, z: 1253.6 });
    lightParts.push({ geo: B(0.24, 0.24, 0.24), color: 0xfff2b0, x: lx, y: gyR + 0.3, z: 1270.4 });
  }
  for (let k = 0; k < 5; k++) {
    const lz = 1256 + k * 3;
    lightParts.push({ geo: B(0.26, 0.26, 0.26), color: 0x49e070, x: -36.2, y: gyR + 0.3, z: lz });
    lightParts.push({ geo: B(0.26, 0.26, 0.26), color: 0x49e070, x: 156.2, y: gyR + 0.3, z: lz });
  }
  const rwyLights = new THREE.Mesh(mergeParts(lightParts), new THREE.MeshBasicMaterial({ vertexColors: true }));
  scene.add(rwyLights);

  // orange windsock that wanders with the breeze
  const sockGeo = new THREE.CylinderGeometry(0.16, 0.36, 1.8, 8, 1, true);
  sockGeo.rotateX(Math.PI / 2); // big mouth at the pole, tapering downwind (+z)
  const sock = new THREE.Mesh(sockGeo, new THREE.MeshLambertMaterial({ color: 0xf07818, flatShading: true, side: THREE.DoubleSide }));
  sock.position.set(135, gws + 4.85, 1250);
  scene.add(sock);

  // a real fighter for the patrol — same airframe as the gate guards, plus
  // landing gear that tucks away in flight and afterburners on takeoff
  function makeFlyJet(tint) {
    const group = new THREE.Group();
    const parts = [];
    jetAirframe(parts, tint);
    const air = staticMesh(parts);
    air.position.y = 1.45;
    group.add(air);
    const gear = staticMesh([
      { geo: C(0.06, 0.95, 6), color: ARMYGRAY, y: 0.62, z: 2.6 },
      { geo: C(0.18, 0.16, 8), color: 0x1a1a1d, y: 0.18, z: 2.6, rz: Math.PI / 2 },
      { geo: C(0.07, 0.95, 6), color: ARMYGRAY, x: 0.75, y: 0.62, z: -0.6 },
      { geo: C(0.07, 0.95, 6), color: ARMYGRAY, x: -0.75, y: 0.62, z: -0.6 },
      { geo: C(0.2, 0.18, 8), color: 0x1a1a1d, x: 0.75, y: 0.2, z: -0.6, rz: Math.PI / 2 },
      { geo: C(0.2, 0.18, 8), color: 0x1a1a1d, x: -0.75, y: 0.2, z: -0.6, rz: Math.PI / 2 },
    ]);
    group.add(gear);
    const burnGeo = new THREE.ConeGeometry(0.26, 1.5, 8);
    const burnMat = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.85 });
    const burn = new THREE.Group();
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(burnGeo, burnMat);
      b.position.set(s * 0.33, 1.45, -4.55);
      b.rotation.x = -Math.PI / 2;
      burn.add(b);
    }
    burn.visible = false;
    group.add(burn);
    group.rotation.order = 'YXZ';
    scene.add(group);
    return { group, gear, burn };
  }

  // each jet flies a giant circle tangent to the strip: roll, climb, bank
  // around the south country, land, hold, go again
  const patrol = [
    { ...makeFlyJet(0x6b7178), R: 450, alt: 130, omega: 0.115, theta: 0.0, pause: 4, dir: 1 },
    { ...makeFlyJet(0x596066), R: 520, alt: 165, omega: 0.10, theta: 2.6, pause: 26, dir: 1 },
  ];

  // --- gentle life: flag sways, rotor windmills, jets fly the pattern ----------
  let time = 0;
  function update(dt) {
    time += dt;
    flag.rotation.y = 0.4 + Math.sin(time * 1.7) * 0.26 + Math.sin(time * 2.9) * 0.07;
    flag.rotation.z = Math.sin(time * 2.3) * 0.04;
    rotor.rotation.y += dt * 0.7;
    sock.rotation.y = 0.6 + Math.sin(time * 0.23) * 0.9 + Math.sin(time * 1.9) * 0.07;
    for (const p of patrol) {
      if (p.pause > 0) { p.pause -= dt; continue; }
      const prev = p.theta;
      p.theta += dt * p.omega;
      if (p.theta >= Math.PI * 2) { p.theta = 0; p.pause = 18 + p.R * 0.02; }
      const th = p.theta;
      const cx = 60, cz = 1262 - p.R;           // circle tangent to the runway
      const x = cx + p.R * Math.sin(th) * p.dir;
      const z = cz + p.R * Math.cos(th);
      const lift = (1 - Math.cos(th)) / 2;       // 0 at the strip, 1 far side
      const y = gyR + 0.45 + p.alt * lift * lift;
      p.group.position.set(x, y, z);
      p.group.rotation.y = Math.atan2(Math.cos(th) * p.dir, -Math.sin(th));
      p.group.rotation.x = -Math.sin(th) * 0.34;                       // climb / descend
      p.group.rotation.z = -p.dir * 0.4 * Math.min(1, p.alt * lift / 18); // bank in the turn
      p.gear.visible = lift < 0.04;                                    // wheels tuck away aloft
      p.burn.visible = th > 0.04 && th < 1.1;                          // afterburners on the climb-out
    }
  }

  return {
    places: [{ name: 'Fort Sentinel', x: 60, z: 1180, kind: 'secret' }],
    update,
  };
}

// =============================================================================
// ARMY TRAIN — forward +Z, origin at railhead (stock2.js conventions)
// =============================================================================

// olive-drab road switcher: camo patches, white hood stars, armored slit
// windows, brush-guard pilot
export function buildArmyLoco(...a) { const o = buildArmyLoco__old(...a); return adopt(o, rbDiesel({ length: 13, bogieSpacing: 8.4, axles: 6, style: 'ge', stripe: false, color: 0x4d5a2e, accent: 0x2f3a1c, roof: 0x3c4724, rail: 0x2f3a1c, sill: 0x2f3a1c, number: '1941' }), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildArmyLoco__old() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.5, 11.4), color: DK, y: 1.0 },                       // frame
    { geo: B(2.7, 0.14, 11.6), color: 0x47502f, y: 1.32 },               // walkway deck
    { geo: B(2.0, 1.8, 5.6), color: OLIVE, y: 2.3, z: 2.6 },             // long hood
    { geo: roofGeo(2.0, 0.22, 5.6, 8), color: OLIVE, y: 3.2, z: 2.6 },   // rounded hood top
    // darker green camo patches
    { geo: B(0.06, 0.85, 1.6), color: CAMO, x: 1.02, y: 2.2, z: 1.6 },
    { geo: B(0.06, 0.7, 1.3), color: CAMO, x: -1.02, y: 2.6, z: 3.6 },
    { geo: B(1.2, 0.05, 1.4), color: CAMO, y: 3.37, z: 3.4 },
    { geo: B(0.06, 0.6, 1.1), color: CAMO, x: 1.02, y: 2.7, z: 4.6 },
    { geo: B(0.06, 0.55, 1.0), color: CAMO, x: -1.27, y: 2.5, z: -1.0 }, // cab patch
    // nose details
    { geo: B(1.7, 1.0, 0.08), color: 0x2a2e26, y: 2.3, z: 5.42 },        // radiator grille
    { geo: B(0.6, 0.32, 0.14), color: 0x2a2e26, y: 3.0, z: 5.42 },       // headlight box
    { geo: B(0.4, 0.22, 0.1), color: HEADLIGHT, y: 3.0, z: 5.48 },
    // cab with armored window slits instead of glass
    { geo: B(2.5, 1.95, 2.3), color: OLIVE, y: 2.55, z: -1.4 },
    { geo: roofGeo(2.55, 0.3, 2.4, 8), color: OLIVE_DK, y: 3.52, z: -1.4 },
    { geo: B(1.9, 0.26, 0.08), color: DARKGLASS, y: 3.1, z: -0.22 },     // front slit
    { geo: B(0.08, 0.26, 1.5), color: DARKGLASS, x: 1.27, y: 3.1, z: -1.4 },
    { geo: B(0.08, 0.26, 1.5), color: DARKGLASS, x: -1.27, y: 3.1, z: -1.4 },
    { geo: B(1.9, 0.26, 0.08), color: DARKGLASS, y: 3.1, z: -2.58 },     // rear slit
    // short rear hood
    { geo: B(2.0, 1.3, 1.9), color: OLIVE, y: 2.08, z: -3.6 },
    { geo: roofGeo(2.0, 0.18, 1.9, 8), color: OLIVE, y: 2.73, z: -3.6 },
    { geo: B(0.06, 0.5, 1.0), color: CAMO, x: -1.02, y: 2.1, z: -3.4 },
    { geo: B(0.36, 0.2, 0.1), color: 0xd1322a, y: 2.5, z: -4.58 },       // rear marker light
    // stack + horns
    { geo: C(0.17, 0.55, 8), color: BLACK, y: 3.6, z: 1.6 },
    { geo: C(0.24, 0.1, 8), color: BLACK, y: 3.9, z: 1.6 },
    { geo: C(0.05, 0.35, 6), color: 0x9aa0a8, x: 0.12, y: 3.5, z: 0.4, rx: 1.3 },
    { geo: C(0.05, 0.35, 6), color: 0x9aa0a8, x: -0.12, y: 3.5, z: 0.4, rx: 1.3 },
    // fuel tank + step boxes
    { geo: B(1.7, 0.85, 2.8), color: BLACK, y: 0.6, z: 0.4 },
    { geo: B(0.5, 0.45, 0.5), color: DK, x: 1.1, y: 0.85, z: 5.3 },
    { geo: B(0.5, 0.45, 0.5), color: DK, x: -1.1, y: 0.85, z: -5.3 },
    // brush-guard pilot: bar grid out front + angled struts back to the nose
    { geo: B(2.3, 0.1, 0.1), color: 0x4a4f3e, y: 1.45, z: 5.95 },
    { geo: B(2.3, 0.1, 0.1), color: 0x4a4f3e, y: 2.15, z: 5.95 },
    { geo: B(2.3, 0.1, 0.1), color: 0x4a4f3e, y: 2.85, z: 5.95 },
    { geo: B(0.08, 0.08, 0.75), color: 0x4a4f3e, x: 0.9, y: 2.9, z: 5.6, rx: 0.5 },
    { geo: B(0.08, 0.08, 0.75), color: 0x4a4f3e, x: -0.9, y: 2.9, z: 5.6, rx: 0.5 },
    { geo: taperBoxGeo(2.4, 0.6, 1.2, 0.4, 0.7), color: DK, y: 1.0, z: -5.7, rx: -0.5 }, // rear pilot
  ];
  for (const bx of [-1.0, -0.5, 0, 0.5, 1.0]) {
    parts.push({ geo: B(0.09, 1.85, 0.09), color: 0x4a4f3e, x: bx, y: 2.1, z: 5.95 });
  }
  // white stars on the hood sides
  pushStar(parts, WHITE, 1.06, 2.45, 3.0, 0.62, 'x');
  pushStar(parts, WHITE, -1.06, 2.45, 3.0, 0.62, 'x');
  // handrails along the walkway
  for (const side of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 8.8), color: 0x1c1c1e, x: side * 1.3, y: 2.2, z: 0.4 });
    for (const zs of [-3.6, -1.6, 0.4, 2.4, 4.4]) {
      parts.push({ geo: B(0.05, 0.8, 0.05), color: 0x1c1c1e, x: side * 1.3, y: 1.8, z: zs });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.9, 0.45);
  addBogie(group, wheels, -3.9, 0.45);
  return {
    group, wheels, length: 12, bogieSpacing: 7.8, topY: 3.95,
    stack: new THREE.Vector3(0, 3.95, 1.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, -1.4),
  };
}

// flatcar carrying a tank (hull shade varies by i), chain tie-downs + chocks
export function buildTankFlat(...a) { const o = buildTankFlat__old(...a); return onRealFlat(o, { deck: 0x4d5a2e }); }   // on a real body (gfx/rebody.js)
function buildTankFlat__old(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const hull = TANK_HULLS[((i % 3) + 3) % 3];
  const deckY = 1.36;
  const parts = [
    { geo: B(2.5, 0.4, 9.6), color: BLACK, y: 1.0 },                     // frame
    { geo: B(2.7, 0.16, 9.5), color: 0x57523d, y: 1.28 },                // wood deck
    { geo: B(2.74, 0.14, 9.52), color: 0x49452f, y: 1.1 },               // side sill
  ];
  for (const ze of [-4.4, -1.5, 1.5, 4.4]) {                             // stake pockets
    parts.push({ geo: B(2.78, 0.18, 0.3), color: 0x3a3a3e, y: 1.3, z: ze });
  }
  tankParts(parts, hull, 0, deckY, 0);
  // chain tie-down hints from the track ends down to the deck corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push({
        geo: B(0.05, 0.05, 1.5), color: 0x3a3a3e,
        x: sx * 1.1, y: deckY + 0.45, z: sz * 2.95, rx: sz * 0.42, ry: -sx * sz * 0.12,
      });
    }
  }
  parts.push({ geo: B(0.5, 0.18, 0.3), color: 0x6e5a3a, x: 1.02, y: deckY + 0.09, z: 2.5 }); // wheel chocks
  parts.push({ geo: B(0.5, 0.18, 0.3), color: 0x6e5a3a, x: -1.02, y: deckY + 0.09, z: -2.5 });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.4, 0.4);
  addBogie(group, wheels, -3.4, 0.4);
  return { group, wheels, length: 10, bogieSpacing: 6.8, topY: 3.9 };
}

// boxy missile launcher car: twin tubes raised ~20°, small radar dish
export function buildMissileCar(...a) { const o = buildMissileCar__old(...a); return onRealFlat(o, { deck: 0x4d5a2e }); }   // on a real body (gfx/rebody.js)
function buildMissileCar__old() {
  const group = new THREE.Group();
  const wheels = [];
  const TUBE = 0x4a5138;
  const tilt = 0.35; // ~20 degrees
  const ax = Math.sin(tilt), az = Math.cos(tilt); // tube axis (in y/z)
  const parts = [
    { geo: B(2.5, 0.4, 9.6), color: BLACK, y: 1.0 },                     // frame
    { geo: B(2.6, 1.1, 8.8), color: OLIVE, y: 1.95 },                    // boxy hull
    { geo: B(2.64, 0.2, 8.84), color: OLIVE_DK, y: 1.5 },                // sill stripe
    { geo: B(0.06, 0.7, 2.2), color: CAMO, x: 1.32, y: 1.95, z: 1.6 },   // camo patches
    { geo: B(0.06, 0.6, 1.8), color: CAMO, x: -1.32, y: 2.05, z: -1.8 },
    { geo: B(1.6, 0.5, 0.9), color: 0x424d33, y: 2.6, z: -2.6 },         // launcher hinge
    { geo: B(1.9, 0.45, 3.0), color: 0x424d33, y: 2.62, z: -0.6, rx: -tilt }, // launcher bed
  ];
  // twin missile tubes with red caps + white rings
  for (const sx of [-0.56, 0.56]) {
    parts.push({ geo: C(0.42, 5.8, 10), color: TUBE, x: sx, y: 3.0, z: -0.2, rx: Math.PI / 2 - tilt });
    parts.push({ geo: C(0.44, 0.16, 10), color: 0xc23b2e, x: sx, y: 3.0 + ax * 2.9, z: -0.2 + az * 2.9, rx: Math.PI / 2 - tilt });
    parts.push({ geo: C(0.43, 0.18, 10), color: WHITE, x: sx, y: 3.0 + ax * 2.0, z: -0.2 + az * 2.0, rx: Math.PI / 2 - tilt });
    parts.push({ geo: C(0.44, 0.2, 10), color: 0x33372c, x: sx, y: 3.0 - ax * 2.8, z: -0.2 - az * 2.8, rx: Math.PI / 2 - tilt });
  }
  // cradle arms + small radar dish on a post at the front
  parts.push({ geo: B(0.16, 1.0, 0.4), color: 0x424d33, x: 1.05, y: 2.75, z: 0.7, rx: -tilt });
  parts.push({ geo: B(0.16, 1.0, 0.4), color: 0x424d33, x: -1.05, y: 2.75, z: 0.7, rx: -tilt });
  parts.push({ geo: C(0.07, 0.9, 6), color: DK, y: 2.9, z: 3.6 });
  parts.push({ geo: new THREE.CylinderGeometry(0.6, 0.14, 0.34, 12), color: 0xb9bdb2, y: 3.5, z: 3.6, rx: -0.85 });
  parts.push({ geo: B(0.06, 0.06, 0.5), color: 0x33363a, y: 3.62, z: 3.78, rx: -0.85 });
  parts.push({ geo: B(0.9, 0.5, 0.7), color: OLIVE_DK, y: 2.75, z: 4.0 });  // generator box
  pushStar(parts, WHITE, 1.33, 1.95, -3.4, 0.5, 'x');
  pushStar(parts, WHITE, -1.33, 1.95, -3.4, 0.5, 'x');
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.4, 0.4);
  addBogie(group, wheels, -3.4, 0.4);
  return { group, wheels, length: 10, bogieSpacing: 6.8, topY: 4.35 };
}
