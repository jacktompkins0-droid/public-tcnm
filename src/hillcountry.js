// hillcountry.js — the Texas Hill Country south country: New Braunfels, GRUENE,
// and San Antonio. The player's real-life home turf — loving and recognizable.
// Chunky merged vertex-color geometry, one mesh per object, on heightAt() ground.
// Rail clearance (≥14m) honored against the Hill Country Loop polylines:
//   [620,1230]→[800,1150]→[880,1020]→[780,960]→[600,900]
//   [220,1350]→[420,1290]→[620,1230]
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker, pushOffRails } from './world.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

// --- module-level materials (never created in loops) --------------------------
// ONE water material: the green Guadalupe at Gruene + the teal Riverwalk channel
const WATER_MAT = makeWaterMaterial({ color: 0x1f6f63, opacity: 0.9 });   // spring-fed green river
// warm glow for Gruene Hall string lights
const GLOW_MAT = new THREE.MeshLambertMaterial({
  color: 0xffd98a, emissive: 0xb97f2a, flatShading: true,
});

// --- shared helpers ------------------------------------------------------------
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// gable roof = two slanted boxes (same pattern as towns.js / structures.js)
function gableRoof(parts, w, d, baseY, color) {
  const half = w / 2;
  const slope = 0.62;
  const panel = Math.hypot(half + 0.3, (half + 0.3) * slope);
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: -half / 2 - 0.05, y: baseY + (half * slope) / 2, rz: Math.atan(slope) });
  parts.push({ geo: new THREE.BoxGeometry(panel, 0.16, d + 0.6), color, x: half / 2 + 0.05, y: baseY + (half * slope) / 2, rz: -Math.atan(slope) });
}

// canvas-painted board sign (towns.js style, configurable)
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

// lettering band wrapped around a water-tower tank (text repeated 3× around)
function bandMat(text, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = fg;
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const cx of [170, 512, 854]) ctx.fillText(text, cx, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex });
}

// classic small-town water tower with a lettered tank band
function waterTower(scene, x, z, opt) {
  const g = heightAt(x, z);
  const legH = opt.legH, r = opt.r, tankH = opt.tankH;
  const parts = [
    { geo: new THREE.CylinderGeometry(r, r, tankH, 14), color: opt.tank, y: legH + tankH / 2 },
    { geo: new THREE.CylinderGeometry(r + 0.18, r + 0.18, 0.3, 14), color: opt.tank, y: legH + 0.15 }, // tank bottom rim
    { geo: new THREE.ConeGeometry(r + 0.35, opt.roofH, 14), color: opt.roof, y: legH + tankH + opt.roofH / 2 - 0.06 },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 1.5, 6), color: opt.roof, y: legH + tankH + opt.roofH + 0.55 },
    { geo: new THREE.CylinderGeometry(r * 0.2, r * 0.2, legH, 8), color: opt.tank, y: legH / 2 }, // riser pipe
  ];
  const lo = r * 0.78;
  for (const [lx, lz] of [[-lo, -lo], [lo, -lo], [-lo, lo], [lo, lo]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.3, legH + 0.8, 0.3), color: opt.legs, x: lx, y: (legH + 0.8) / 2 - 0.4, z: lz });
  }
  for (const ly of [legH * 0.35, legH * 0.72]) {
    parts.push({ geo: new THREE.BoxGeometry(lo * 2 + 0.3, 0.18, 0.18), color: opt.legs, y: ly, z: -lo });
    parts.push({ geo: new THREE.BoxGeometry(lo * 2 + 0.3, 0.18, 0.18), color: opt.legs, y: ly, z: lo });
    parts.push({ geo: new THREE.BoxGeometry(0.18, 0.18, lo * 2 + 0.3), color: opt.legs, x: -lo, y: ly });
    parts.push({ geo: new THREE.BoxGeometry(0.18, 0.18, lo * 2 + 0.3), color: opt.legs, x: lo, y: ly });
  }
  const mesh = staticMesh(parts);
  mesh.position.set(x, g, z);
  scene.add(mesh);
  // the lettered band — its own small textured mesh wrapped round the tank
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(r + 0.07, r + 0.07, opt.bandH || 1.1, 14, 1, true),
    bandMat(opt.text, opt.bandBg, opt.bandFg),
  );
  band.position.set(x, g + legH + tankH * 0.52, z);
  band.castShadow = true;
  scene.add(band);
  addBlocker(x, z, 0, r * 0.95, r * 0.95, g + legH + tankH);
}

// place a finished building mesh on the ground and register its blocker
function placeBuilding(scene, mesh, x, z, yaw, halfW, halfL, topH) {
  const p = pushOffRails(x, z, 8);
  x = p.x; z = p.z;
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

// little German-Texan shop with a tall false front
function falseFrontShop(opt) {
  const w = opt.w, d = opt.d, h = opt.h;
  const trim = opt.trim || 0x6e5340;
  const parts = [
    { geo: new THREE.BoxGeometry(w, h, d), color: opt.wall, y: h / 2 },
    { geo: new THREE.BoxGeometry(w + 0.1, 0.16, d + 0.4), color: 0x6e5340, y: h + 0.06, rx: -0.04 },
    { geo: new THREE.BoxGeometry(w + 0.3, h + 1.5, 0.24), color: opt.front, y: (h + 1.5) / 2, z: d / 2 + 0.1 },
    { geo: new THREE.BoxGeometry(w + 0.6, 0.3, 0.42), color: trim, y: h + 1.35, z: d / 2 + 0.1 },
    { geo: new THREE.BoxGeometry(1.15, 2.0, 0.12), color: 0x4a3526, y: 1.0, z: d / 2 + 0.26 },
    { geo: new THREE.BoxGeometry(w * 0.27, 1.1, 0.12), color: 0x9fd8f0, x: -w * 0.27, y: 1.75, z: d / 2 + 0.26 },
    { geo: new THREE.BoxGeometry(w * 0.27, 1.1, 0.12), color: 0x9fd8f0, x: w * 0.27, y: 1.75, z: d / 2 + 0.26 },
  ];
  if (opt.canopy) {
    parts.push({ geo: new THREE.BoxGeometry(w + 0.2, 0.12, 1.8), color: trim, y: 2.65, z: d / 2 + 1.0, rx: 0.12 });
    parts.push({ geo: new THREE.BoxGeometry(0.14, 2.55, 0.14), color: 0x6e5340, x: -w / 2 + 0.3, y: 1.28, z: d / 2 + 1.8 });
    parts.push({ geo: new THREE.BoxGeometry(0.14, 2.55, 0.14), color: 0x6e5340, x: w / 2 - 0.3, y: 1.28, z: d / 2 + 1.8 });
  }
  return parts;
}

// a lovingly parked vintage pickup truck
function vintageTruck(scene, x, z, yaw, color) {
  const g = heightAt(x, z);
  const DK = 0x26262a;
  const parts = [
    { geo: new THREE.BoxGeometry(1.9, 0.5, 4.5), color, y: 0.95 },                       // body sill
    { geo: new THREE.BoxGeometry(1.5, 0.72, 1.6), color, y: 1.55, z: 1.55 },             // hood
    { geo: roofGeo(1.5, 0.28, 1.6, 8), color, y: 1.91, z: 1.55 },                        // rounded hood top
    { geo: new THREE.BoxGeometry(1.7, 1.05, 1.45), color, y: 1.72, z: 0.15 },            // cab
    { geo: roofGeo(1.7, 0.4, 1.45, 8), color, y: 2.24, z: 0.15 },                        // cab roof
    { geo: new THREE.BoxGeometry(1.45, 0.6, 0.1), color: 0x9fd8f0, y: 1.95, z: 0.88 },   // windshield
    { geo: new THREE.BoxGeometry(1.45, 0.5, 0.1), color: 0x9fd8f0, y: 1.95, z: -0.57 },  // rear window
    { geo: new THREE.BoxGeometry(1.8, 0.55, 1.9), color, y: 1.45, z: -1.45 },            // bed
    { geo: new THREE.BoxGeometry(1.4, 0.2, 1.5), color: 0x8a6543, y: 1.62, z: -1.45 },   // wood bed floor
    { geo: new THREE.BoxGeometry(2.05, 0.18, 0.3), color: 0xc9ccd2, y: 0.85, z: 2.42 },  // front bumper
    { geo: new THREE.BoxGeometry(2.05, 0.18, 0.3), color: 0xc9ccd2, y: 0.85, z: -2.42 }, // rear bumper
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8), color: 0xfff3b0, x: -0.55, y: 1.5, z: 2.37, rx: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8), color: 0xfff3b0, x: 0.55, y: 1.5, z: 2.37, rx: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.32, 0.12, 1.7), color, x: -1.02, y: 1.0, z: 0.1 },    // running boards
    { geo: new THREE.BoxGeometry(0.32, 0.12, 1.7), color, x: 1.02, y: 1.0, z: 0.1 },
  ];
  for (const [wx, wz] of [[-0.86, 1.55], [0.86, 1.55], [-0.86, -1.5], [0.86, -1.5]]) {
    parts.push({ geo: new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), color: DK, x: wx, y: 0.45, z: wz, rz: Math.PI / 2 });
    parts.push({ geo: new THREE.CylinderGeometry(0.18, 0.18, 0.34, 8), color: 0xe8e2d4, x: wx, y: 0.45, z: wz, rz: Math.PI / 2 });
  }
  const truck = staticMesh(parts);
  truck.position.set(x, g, z);
  truck.rotation.y = yaw;
  scene.add(truck);
  addBlocker(x, z, yaw, 1.2, 2.5, g + 2.6);
}

// =============================================================================
// 1. NEW BRAUNFELS — German-Texan town on the pad at [850,1080] (ground ≈ 6.5)
// =============================================================================
function buildNewBraunfels(scene, rng) {
  // main street runs along x at z ≈ 1095 (rail stays 25m+ southwest)
  // street surface + courthouse square
  {
    const g = heightAt(894, 1095);
    const parts = [
      { geo: new THREE.BoxGeometry(46, 0.12, 8), color: 0x9d9483, x: 894, y: g + 0.05, z: 1095 },
    ];
    const g2 = heightAt(945, 1095);
    parts.push({ geo: new THREE.CylinderGeometry(13, 13, 0.14, 14), color: 0x8fae6a, x: 945, y: g2 + 0.06, z: 1095 }); // courthouse lawn
    parts.push({ geo: new THREE.BoxGeometry(16, 0.16, 3), color: 0xb8a98c, x: 928, y: g2 + 0.1, z: 1095 });            // walkway
    scene.add(staticMesh(parts));
  }

  // the courthouse: stone, with a little clock tower (faces west down the street)
  {
    const STONE = 0xc9b8a0, TRIM = 0xb5a288, ROOF = 0x6e5a48;
    const parts = [
      { geo: new THREE.BoxGeometry(11, 7, 11), color: STONE, y: 3.5 },
      { geo: new THREE.BoxGeometry(11.6, 0.5, 11.6), color: TRIM, y: 7.1 },
      { geo: taperBoxGeo(11.8, 11.8, 3.2, 3.2, 2.5), color: ROOF, y: 8.6 },
      // clock tower
      { geo: new THREE.BoxGeometry(3, 4.6, 3), color: STONE, y: 11.6 },
      { geo: new THREE.BoxGeometry(3.4, 0.35, 3.4), color: TRIM, y: 13.85 },
      { geo: new THREE.ConeGeometry(2.4, 1.9, 4), color: ROOF, y: 15.0, ry: Math.PI / 4 },
      { geo: new THREE.SphereGeometry(0.22, 6, 4), color: 0xe8c860, y: 16.1 },
      // clock faces front & back + simple hands
      { geo: new THREE.CylinderGeometry(0.85, 0.85, 0.12, 12), color: 0xf5f1e4, y: 12.9, z: 1.52, rx: Math.PI / 2 },
      { geo: new THREE.BoxGeometry(0.09, 0.55, 0.06), color: 0x2c2c30, y: 13.1, z: 1.6 },
      { geo: new THREE.BoxGeometry(0.4, 0.09, 0.06), color: 0x2c2c30, x: 0.18, y: 12.9, z: 1.6 },
      { geo: new THREE.CylinderGeometry(0.85, 0.85, 0.12, 12), color: 0xf5f1e4, y: 12.9, z: -1.52, rx: Math.PI / 2 },
      // door + steps + windows
      { geo: new THREE.BoxGeometry(1.7, 2.4, 0.16), color: 0x4a3526, y: 1.2, z: 5.55 },
      { geo: new THREE.BoxGeometry(3.2, 0.4, 1.6), color: TRIM, y: 0.2, z: 6.2 },
      { geo: new THREE.BoxGeometry(2.4, 0.4, 0.9), color: TRIM, y: 0.55, z: 5.9 },
    ];
    for (const wx of [-3.6, -1.9, 1.9, 3.6]) {
      parts.push({ geo: new THREE.BoxGeometry(0.85, 1.5, 0.14), color: 0x9fd8f0, x: wx, y: 2.2, z: 5.56 });
      parts.push({ geo: new THREE.BoxGeometry(0.85, 1.5, 0.14), color: 0x9fd8f0, x: wx, y: 5.0, z: 5.56 });
    }
    for (const wz of [-3.6, 0, 3.6]) {
      parts.push({ geo: new THREE.BoxGeometry(0.14, 1.5, 0.85), color: 0x9fd8f0, x: 5.56, y: 2.2, z: wz });
      parts.push({ geo: new THREE.BoxGeometry(0.14, 1.5, 0.85), color: 0x9fd8f0, x: -5.56, y: 2.2, z: wz });
    }
    placeBuilding(scene, staticMesh(parts), 945, 1095, -Math.PI / 2, 5.8, 5.8, 8);
  }

  // five shops with false fronts along the north side, facing the street
  const shops = [
    { x: 876, w: 7.5, d: 6, h: 3.2, wall: 0xe8d9b8, front: 0xe0b34a, trim: 0x8a6543, canopy: true, sign: 'BAKERY', bg: '#a8552e' },
    { x: 887, w: 7, d: 6.5, h: 3.2, wall: 0x8a5a40, front: 0x6e4632, trim: 0x4a3526, canopy: false, sign: 'SMOKEHOUSE', bg: '#3f2d1e' },
    { x: 898, w: 7.5, d: 6, h: 3.4, wall: 0xc97f6a, front: 0xd8c9a8, trim: 0x8a6543, canopy: true },
    { x: 909, w: 6.5, d: 5.5, h: 3.0, wall: 0xf0ece0, front: 0x9db6c9, trim: 0x5b6a7a, canopy: false },
    { x: 920, w: 7, d: 6, h: 3.6, wall: 0xb5ab9a, front: 0xa39884, trim: 0x6f6558, canopy: false },
  ];
  for (const s of shops) {
    const parts = falseFrontShop(s);
    const g = placeBuilding(scene, staticMesh(parts), s.x, 1086, 0, s.w / 2 + 0.2, s.d / 2 + 0.2, s.h + 1.6);
    if (s.sign) {
      const sign = paintedSign([s.sign], {
        w: 4.4, h: 0.9, bg: s.bg, fg: '#f0e6c8', sizes: [50], canvasW: 512, canvasH: 96,
      });
      sign.position.set(s.x, g + s.h + 0.7, 1086 + s.d / 2 + 0.28);
      scene.add(sign);
    }
  }
  // the barber pole outside shop #4
  {
    const g = heightAt(913.2, 1090);
    const parts = [{ geo: new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), color: 0x3a3a3e, x: 913.2, y: g + 0.8, z: 1090 }];
    const cols = [0xd9402e, 0xf0ece0, 0x3e6bb5, 0xf0ece0];
    for (let i = 0; i < 4; i++) {
      parts.push({ geo: new THREE.CylinderGeometry(0.18, 0.18, 0.22, 10), color: cols[i], x: 913.2, y: g + 1.65 + i * 0.22, z: 1090 });
    }
    parts.push({ geo: new THREE.SphereGeometry(0.2, 8, 5), color: 0xc9ccd2, x: 913.2, y: g + 2.65, z: 1090 });
    scene.add(staticMesh(parts));
  }

  // houses with picket-fence yards on the south side
  const houses = [
    [884, 1108, Math.PI, 0xd8c9a8], [897, 1110, Math.PI, 0x9db6c9], [922, 1107, Math.PI, 0xc9bb6a],
  ];
  for (const [hx, hz, yaw, wallC] of houses) {
    const w = 5 + rng() * 1.5, d = 5 + rng() * 1.5, h = 2.9 + rng() * 0.5;
    const parts = [
      { geo: new THREE.BoxGeometry(w, h, d), color: wallC, y: h / 2 },
      { geo: new THREE.BoxGeometry(1.0, 1.7, 0.18), color: 0x5b4632, y: 0.85, z: d / 2 },
      { geo: new THREE.BoxGeometry(w * 0.25, 0.9, 0.14), color: 0x9fd8f0, x: -w * 0.25, y: h - 1.0, z: d / 2 },
      { geo: new THREE.BoxGeometry(w * 0.25, 0.9, 0.14), color: 0x9fd8f0, x: w * 0.25, y: h - 1.0, z: d / 2 },
    ];
    gableRoof(parts, w, d, h, 0x7a4a36);
    placeBuilding(scene, staticMesh(parts), hx, hz, yaw, w / 2 + 0.2, d / 2 + 0.2, h + 1.8);
  }
  {
    const parts = [];
    fenceRun(parts, 880, 1103.5, 901.5, 1103.5);
    fenceRun(parts, 880, 1103.5, 880, 1112);
    fenceRun(parts, 917.5, 1103.5, 926.5, 1103.5);
    fenceRun(parts, 926.5, 1103.5, 926.5, 1111);
    scene.add(staticMesh(parts));
  }

  // oak-lined main street
  {
    const parts = [];
    const spots = [
      [874, 1091], [886, 1100.5], [895, 1091.5], [906, 1100.5],
      [903.5, 1090.5], [915, 1091.5], [924.5, 1100.5], [930, 1091],
    ];
    for (const [ox, oz] of spots) pushOak(parts, ox, oz, 0.9 + rng() * 0.45);
    scene.add(staticMesh(parts));
  }

  // the white-and-green NEW BRAUNFELS water tower
  waterTower(scene, 935, 1115, {
    legH: 8, tankH: 4, r: 3, roofH: 1.7,
    tank: 0xf2f2ee, roof: 0x2e6b46, legs: 0x2e6b46,
    text: 'NEW BRAUNFELS', bandBg: '#f2f2ee', bandFg: '#1f5c3a', bandH: 1.2,
  });

  buildHEB(scene);
}

// =============================================================================
// the New Braunfels H-E-B — tan big-box grocery with the red badge, a striped
// parking lot, shopping carts and a loading dock. West end of Main Street,
// south side (rail clearance ≥14m checked against [800,1150]→[880,1020]).
// =============================================================================
function buildHEB(scene) {
  const HEB_RED = 0xd6261e, TAN = 0xe3d5b8, TRIM = 0xc9b896, GLASS = 0x9fd8f0, DARK = 0x4a4640;
  const sx = 858, sz = 1124; // store center; front faces the street (north, -z)

  // --- the store box (built facing +z, yaw π turns it to the street) ----------
  const parts = [
    { geo: new THREE.BoxGeometry(18, 5.0, 11), color: TAN, y: 2.5 },
    { geo: new THREE.BoxGeometry(18.2, 1.0, 11.2), color: TRIM, y: 0.1 },      // foundation skirt (hides slope gaps)
    { geo: new THREE.BoxGeometry(18.4, 1.0, 11.4), color: HEB_RED, y: 4.7 },   // red parapet band
    { geo: new THREE.BoxGeometry(17.8, 0.18, 10.8), color: DARK, y: 5.28 },    // flat roof cap
    // glass storefront with tan columns
    { geo: new THREE.BoxGeometry(12, 2.4, 0.2), color: GLASS, y: 1.55, z: 5.48 },
    { geo: new THREE.BoxGeometry(0.5, 2.4, 0.26), color: TRIM, x: -3.0, y: 1.55, z: 5.5 },
    { geo: new THREE.BoxGeometry(0.5, 2.4, 0.26), color: TRIM, x: 3.0, y: 1.55, z: 5.5 },
    // sliding entry doors (dark) under a red awning
    { geo: new THREE.BoxGeometry(2.8, 2.3, 0.24), color: 0x33424e, y: 1.5, z: 5.52 },
    { geo: new THREE.BoxGeometry(5.2, 0.2, 2.0), color: HEB_RED, y: 3.15, z: 6.3, rx: 0.1 },
    { geo: new THREE.BoxGeometry(5.4, 0.3, 0.3), color: HEB_RED, y: 3.0, z: 7.2 },
    // sidewalk apron along the front
    { geo: new THREE.BoxGeometry(18, 0.4, 2.4), color: 0xb8b2a4, y: -0.06, z: 6.7 },
    // loading dock around back: raised platform, roll-up door, crates
    { geo: new THREE.BoxGeometry(7, 1.1, 2.2), color: 0x9a9489, y: 0.55, z: -6.4 },
    { geo: new THREE.BoxGeometry(3.4, 2.6, 0.2), color: 0x7a838c, y: 2.4, z: -5.52 },
    { geo: new THREE.BoxGeometry(0.85, 0.85, 0.85), color: 0xc9a96a, x: -2.4, y: 1.55, z: -6.3 },
    { geo: new THREE.BoxGeometry(0.7, 0.7, 0.7), color: 0xb5945a, x: -1.5, y: 1.45, z: -6.2, ry: 0.5 },
    { geo: new THREE.BoxGeometry(0.7, 0.7, 0.7), color: 0xc9a96a, x: -2.3, y: 2.3, z: -6.3, ry: 0.2 },
  ];
  const g = placeBuilding(scene, staticMesh(parts), sx, sz, Math.PI, 9.3, 5.8, 6);

  // the big H-E-B badge on the parapet, facing the street
  const badge = paintedSign(['H-E-B'], {
    w: 5.6, h: 1.7, bg: '#d6261e', fg: '#ffffff', sizes: [104],
    canvasW: 512, canvasH: 160, font: 'Arial, sans-serif',
  });
  badge.position.set(sx, g + 4.7, sz - 5.9);
  scene.add(badge);

  // --- parking lot out front ---------------------------------------------------
  {
    const lp = [
      { geo: new THREE.BoxGeometry(24, 0.55, 13), color: 0x8d8d8a, x: sx, y: g - 0.16, z: 1110.5 }, // thick slab rides the slope
    ];
    for (let i = 0; i < 9; i++) { // stall stripes along the street side
      lp.push({ geo: new THREE.BoxGeometry(0.16, 0.05, 2.8), color: 0xf0ece0, x: 848 + i * 2.5, y: g + 0.14, z: 1106.6 });
    }
    // cart corral + three runaway carts
    lp.push({ geo: new THREE.BoxGeometry(0.1, 0.7, 3.4), color: 0xb8bcc4, x: 866.8, y: g + 0.45, z: 1112 });
    lp.push({ geo: new THREE.BoxGeometry(0.1, 0.7, 3.4), color: 0xb8bcc4, x: 865.4, y: g + 0.45, z: 1112 });
    for (const [cx, cz, yaw] of [[861, 1112.2, 0.4], [852.5, 1109.6, -0.9], [866.1, 1111.4, 0.05]]) {
      lp.push({ geo: new THREE.BoxGeometry(0.55, 0.42, 0.78), color: 0xc9ccd2, x: cx, y: g + 0.55, z: cz, ry: yaw });
      lp.push({ geo: new THREE.BoxGeometry(0.6, 0.05, 0.06), color: 0xd6261e, x: cx, y: g + 0.88, z: cz - 0.42, ry: yaw });
      for (const [wx, wz] of [[-0.2, -0.28], [0.2, -0.28], [-0.2, 0.28], [0.2, 0.28]]) {
        lp.push({ geo: new THREE.BoxGeometry(0.07, 0.18, 0.07), color: 0x2c2c30, x: cx + wx, y: g + 0.25, z: cz + wz, ry: yaw });
      }
    }
    scene.add(staticMesh(lp));
  }

  // --- roadside pylon sign by the street entrance --------------------------------
  {
    const px = 848, pz = 1103;
    const pp = [
      { geo: new THREE.BoxGeometry(0.35, 6.4, 0.35), color: DARK, x: px - 1.1, y: g + 3.2, z: pz },
      { geo: new THREE.BoxGeometry(0.35, 6.4, 0.35), color: DARK, x: px + 1.1, y: g + 3.2, z: pz },
    ];
    scene.add(staticMesh(pp));
    const sign = paintedSign(['H-E-B'], {
      w: 4.2, h: 1.6, bg: '#d6261e', fg: '#ffffff', sizes: [104],
      canvasW: 512, canvasH: 160, font: 'Arial, sans-serif',
    });
    sign.position.set(px, g + 5.6, pz);
    scene.add(sign);
    addBlocker(px, pz, 0, 1.4, 0.3, g + 6.6);
  }
}

// =============================================================================
// 2. GRUENE — the historic corner at the riverbend (~[880,1020])
// =============================================================================
function buildGruene(scene, rng, riverData) {
  // --- Gruene Hall: long white clapboard dance hall, big front gable, open
  // doors, string lights glowing warm inside. Front faces west.
  const hx = 915, hz = 1008, yaw = -Math.PI / 2;
  const gH = heightAt(hx, hz);
  {
    const WHITE = 0xf5f1e4, ROOF = 0x9a9a96, WOOD = 0x6e5340;
    const parts = [
      // walls: two sides, back, front flanks + strip over the door opening
      { geo: new THREE.BoxGeometry(0.3, 4.2, 16), color: WHITE, x: -4.35, y: 2.1 },
      { geo: new THREE.BoxGeometry(0.3, 4.2, 16), color: WHITE, x: 4.35, y: 2.1 },
      { geo: new THREE.BoxGeometry(9, 4.2, 0.3), color: WHITE, y: 2.1, z: -7.85 },
      { geo: new THREE.BoxGeometry(3.0, 4.2, 0.3), color: WHITE, x: -3.0, y: 2.1, z: 7.85 },
      { geo: new THREE.BoxGeometry(3.0, 4.2, 0.3), color: WHITE, x: 3.0, y: 2.1, z: 7.85 },
      { geo: new THREE.BoxGeometry(3.1, 0.9, 0.3), color: WHITE, y: 3.75, z: 7.85 },
      // open door panels, swung outward
      { geo: new THREE.BoxGeometry(1.5, 3.1, 0.09), color: WHITE, x: -2.1, y: 1.55, z: 8.35, ry: 0.95 },
      { geo: new THREE.BoxGeometry(1.5, 3.1, 0.09), color: WHITE, x: 2.1, y: 1.55, z: 8.35, ry: -0.95 },
      // interior: wood floor + little stage at the back
      { geo: new THREE.BoxGeometry(8.5, 0.16, 15.4), color: WOOD, y: 0.1 },
      { geo: new THREE.BoxGeometry(7.4, 0.6, 2.6), color: 0x5b4632, y: 0.3, z: -6.3 },
      // big front gable pediment
      { geo: taperBoxGeo(9.4, 0.32, 0.5, 0.32, 2.85), color: WHITE, y: 5.62, z: 7.85 },
    ];
    gableRoof(parts, 9, 16, 4.2, ROOF);
    // shuttered side windows with a warm glow
    for (const wz of [-5, -1.7, 1.7, 5]) {
      parts.push({ geo: new THREE.BoxGeometry(0.14, 1.2, 1.0), color: 0xffe2a0, x: -4.45, y: 2.3, z: wz });
      parts.push({ geo: new THREE.BoxGeometry(0.14, 1.2, 1.0), color: 0xffe2a0, x: 4.45, y: 2.3, z: wz });
    }
    const hall = staticMesh(parts);
    hall.position.set(hx, gH, hz);
    hall.rotation.y = yaw;
    scene.add(hall);
    // blockers leave the front door gap so you can wander in
    let p = lw(hx, hz, yaw, -4.35, 0); addBlocker(p[0], p[1], yaw, 0.4, 8, gH + 4.4);
    p = lw(hx, hz, yaw, 4.35, 0); addBlocker(p[0], p[1], yaw, 0.4, 8, gH + 4.4);
    p = lw(hx, hz, yaw, 0, -7.85); addBlocker(p[0], p[1], yaw, 4.5, 0.4, gH + 4.4);
    p = lw(hx, hz, yaw, -3.0, 7.85); addBlocker(p[0], p[1], yaw, 1.5, 0.4, gH + 4.4);
    p = lw(hx, hz, yaw, 3.0, 7.85); addBlocker(p[0], p[1], yaw, 1.5, 0.4, gH + 4.4);
    addWalkable(hx, hz, yaw, 4.2, 7.6, gH + 0.18);
    // string lights: two drooping strands of warm bulbs + a glow over the stage
    const bulbs = [];
    for (const sz of [3.2, -1.6]) {
      for (let i = 0; i < 8; i++) {
        const t = i / 7;
        const bx = -3.15 + t * 6.3;
        const by = 3.5 - Math.sin(t * Math.PI) * 0.55;
        bulbs.push({ geo: new THREE.SphereGeometry(0.1, 5, 4), color: 0xffd98a, x: bx, y: by, z: sz });
      }
    }
    bulbs.push({ geo: new THREE.BoxGeometry(5.5, 0.14, 0.5), color: 0xffd98a, y: 3.6, z: -6.3 });
    const lights = new THREE.Mesh(mergeParts(bulbs), GLOW_MAT);
    lights.position.set(hx, gH, hz);
    lights.rotation.y = yaw;
    scene.add(lights);
    // the painted GRUENE HALL sign on the gable
    const sign = paintedSign(['GRUENE HALL'], {
      w: 4.4, h: 0.95, bg: '#f5f1e4', fg: '#3a3a35', sizes: [50], canvasW: 512, canvasH: 96,
    });
    sign.position.set(hx - 8.2, gH + 4.8, hz);
    sign.rotation.y = -Math.PI / 2;
    scene.add(sign);
  }

  // --- THE CHAPEL AT GRUENE: little white wedding chapel with steeple,
  // arched doorway, rose arbor and garden out front. Faces west, beside the hall.
  {
    const WHITE = 0xf7f4ea, ROOF = 0x8a8d92, DARK = 0x4a3526;
    const parts = [
      { geo: new THREE.BoxGeometry(5, 3.4, 7.5), color: WHITE, y: 1.7 },
      { geo: taperBoxGeo(5.4, 0.32, 0.4, 0.32, 1.75), color: WHITE, y: 4.27, z: 3.65 },
      // arched doorway: white trim arch over a dark recessed door
      { geo: new THREE.BoxGeometry(1.3, 2.2, 0.16), color: DARK, y: 1.1, z: 3.78 },
      { geo: roofGeo(1.3, 0.62, 0.16, 8), color: DARK, y: 2.2, z: 3.78 },
      { geo: roofGeo(1.78, 0.84, 0.13, 8), color: 0xe3ddc9, y: 2.2, z: 3.74 },
      // steps
      { geo: new THREE.BoxGeometry(2.2, 0.3, 1.0), color: 0xd6c5a4, y: 0.15, z: 4.3 },
    ];
    gableRoof(parts, 5, 7.5, 3.4, ROOF);
    // arched side windows
    for (const wz of [-2.2, 0.4]) {
      for (const side of [-1, 1]) {
        parts.push({ geo: new THREE.BoxGeometry(0.14, 1.3, 0.75), color: 0x9fd8f0, x: 2.56 * side, y: 1.9, z: wz });
        parts.push({ geo: roofGeo(0.75, 0.36, 0.14, 7), color: 0x9fd8f0, x: 2.56 * side, y: 2.55, z: wz, ry: Math.PI / 2 });
      }
    }
    // steeple: tower, louver, spire, cross
    parts.push({ geo: new THREE.BoxGeometry(1.8, 3.4, 1.8), color: WHITE, y: 5.2, z: 2.2 });
    parts.push({ geo: new THREE.BoxGeometry(0.7, 0.9, 0.12), color: 0x2c2c30, y: 6.1, z: 3.12 });
    parts.push({ geo: new THREE.ConeGeometry(1.3, 2.3, 4), color: ROOF, y: 8.05, z: 2.2, ry: Math.PI / 4 });
    parts.push({ geo: new THREE.BoxGeometry(0.11, 0.85, 0.11), color: 0xf2e9c8, y: 9.55, z: 2.2 });
    parts.push({ geo: new THREE.BoxGeometry(0.5, 0.11, 0.11), color: 0xf2e9c8, y: 9.68, z: 2.2 });
    const gC = placeBuilding(scene, staticMesh(parts), 916, 1028, yaw, 2.7, 3.9, 4.6);

    // wedding garden out front: picket fence, rose arbor, flowers, stone path
    const gparts = [];
    fenceRun(gparts, 903.5, 1023.5, 903.5, 1032.5);
    fenceRun(gparts, 903.5, 1023.5, 911, 1023.5);
    fenceRun(gparts, 903.5, 1032.5, 911, 1032.5);
    // stone path from the gate to the chapel steps
    for (let i = 0; i < 5; i++) {
      const px = 904.5 + i * 1.6;
      gparts.push({ geo: new THREE.CylinderGeometry(0.5, 0.6, 0.16, 7), color: 0xd6c5a4, x: px, y: heightAt(px, 1028) + 0.1, z: 1028, ry: rng() * Math.PI });
    }
    // the rose-covered arbor over the path
    {
      const ax = 906.5, az = 1028;
      const ga = heightAt(ax, az);
      gparts.push({ geo: new THREE.BoxGeometry(0.14, 2.25, 0.14), color: 0xf2efe6, x: ax, y: ga + 1.12, z: az - 1.05 });
      gparts.push({ geo: new THREE.BoxGeometry(0.14, 2.25, 0.14), color: 0xf2efe6, x: ax, y: ga + 1.12, z: az + 1.05 });
      gparts.push({ geo: new THREE.TorusGeometry(1.05, 0.11, 5, 10, Math.PI), color: 0xf2efe6, x: ax, y: ga + 2.25, z: az, ry: Math.PI / 2 });
      // climbing vines + roses
      const roseC = [0xd9536a, 0xe8849c, 0xc8372e];
      for (let i = 0; i < 5; i++) {
        const a = (i / 4) * Math.PI;
        const vy = ga + 2.25 + Math.sin(a) * 1.05, vz = az - Math.cos(a) * 1.05;
        gparts.push({ geo: new THREE.DodecahedronGeometry(0.22, 0), color: 0x4f9140, x: ax + (rng() - 0.5) * 0.2, y: vy, z: vz });
        gparts.push({ geo: new THREE.SphereGeometry(0.11, 5, 4), color: roseC[i % 3], x: ax + 0.12, y: vy + 0.14, z: vz + (rng() - 0.5) * 0.2 });
      }
      gparts.push({ geo: new THREE.DodecahedronGeometry(0.3, 0), color: 0x4f9140, x: ax, y: ga + 1.0, z: az - 1.05 });
      gparts.push({ geo: new THREE.DodecahedronGeometry(0.3, 0), color: 0x4f9140, x: ax, y: ga + 1.4, z: az + 1.05 });
      gparts.push({ geo: new THREE.SphereGeometry(0.1, 5, 4), color: 0xe8849c, x: ax + 0.2, y: ga + 1.3, z: az - 1.0 });
      gparts.push({ geo: new THREE.SphereGeometry(0.1, 5, 4), color: 0xd9536a, x: ax - 0.15, y: ga + 1.6, z: az + 1.1 });
    }
    // flower beds along the fence
    const flowerC = [0xe8b832, 0xd9536a, 0xf0ece0, 0xb46ad9, 0xe07a2e];
    for (let i = 0; i < 10; i++) {
      const fx = 904.2 + rng() * 6.5, fz = 1024.3 + rng() * 7.4;
      if (Math.abs(fz - 1028) < 1.3) continue; // keep the path clear
      gparts.push({ geo: new THREE.SphereGeometry(0.16, 5, 4), color: flowerC[i % 5], x: fx, y: heightAt(fx, fz) + 0.22, z: fz });
    }
    scene.add(staticMesh(gparts));

    // the chapel sign
    const sign = paintedSign(['THE CHAPEL', 'AT GRUENE'], {
      w: 2.7, h: 1.15, bg: '#f5f1e4', fg: '#4a5568', sizes: [38, 38], canvasW: 512, canvasH: 192,
    });
    sign.position.set(904.2, gC + 1.5, 1033.8);
    sign.rotation.y = -Math.PI / 2 - 0.4;
    scene.add(sign);
    const g3 = heightAt(904.2, 1033.8);
    scene.add(staticMesh([
      { geo: new THREE.BoxGeometry(0.15, 1.6, 0.15), color: 0x6e5340, x: 904.2, y: g3 + 0.75, z: 1033.8 },
    ]));
  }

  // the historic GRUENE water tower — silver tank, black lettering
  waterTower(scene, 898, 1040, {
    legH: 9, tankH: 3.4, r: 2.5, roofH: 1.5,
    tank: 0xc6cad0, roof: 0x8a8d92, legs: 0x6f7278,
    text: 'GRUENE', bandBg: '#c6cad0', bandFg: '#2c2c30', bandH: 1.1,
  });

  // a vintage truck parked between the hall and the chapel
  vintageTruck(scene, 909, 1017, 2.45, 0x5fa8a0);

  // --- the Guadalupe: a curved ribbon of green water at the pad's south edge,
  // three flat angled planes following the sampled ground, with drifting tubes.
  {
    const RX = [902, 934, 966, 998];
    const RZ = [1037, 1029, 1017, 1003];
    const RY = [];
    for (let i = 0; i < RX.length; i++) {
      // sample across the channel so the water clears the bank bumps
      const h0 = heightAt(RX[i], RZ[i]);
      const h1 = heightAt(RX[i] + 3, RZ[i] + 3);
      const h2 = heightAt(RX[i] - 3, RZ[i] - 3);
      RY.push(Math.max(h0, h1, h2) + 0.28);
    }
    const segLen = [], cum = [0], NX = [], NZ = [];
    for (let i = 0; i < 3; i++) {
      const dx = RX[i + 1] - RX[i], dz = RZ[i + 1] - RZ[i];
      const L = Math.hypot(dx, dz);
      segLen.push(L); cum.push(cum[i] + L);
      NX.push(dz / L); NZ.push(-dx / L);
      const geo = new THREE.PlaneGeometry(9, L + 3);
      geo.rotateX(-Math.PI / 2);
      const plane = new THREE.Mesh(geo, WATER_MAT);
      plane.rotation.order = 'YXZ';
      plane.rotation.y = Math.atan2(dx, dz);
      plane.rotation.x = -Math.atan2(RY[i + 1] - RY[i], L);
      plane.position.set((RX[i] + RX[i + 1]) / 2, (RY[i] + RY[i + 1]) / 2, (RZ[i] + RZ[i + 1]) / 2);
      plane.receiveShadow = true;
      scene.add(plane);
    }
    riverData.RX = RX; riverData.RZ = RZ; riverData.RY = RY;
    riverData.segLen = segLen; riverData.cum = cum;
    riverData.NX = NX; riverData.NZ = NZ;
    riverData.len = cum[3];
    // three colorful inner tubes floating downstream
    const tubeC = [0xd9402e, 0xe8b832, 0xe8849c];
    for (let i = 0; i < 3; i++) {
      const tube = new THREE.Mesh(mergeParts([
        { geo: new THREE.TorusGeometry(0.85, 0.3, 6, 10), color: tubeC[i], rx: Math.PI / 2 },
      ]), PART_MAT);
      tube.castShadow = true;
      scene.add(tube);
      riverData.tubes.push({ mesh: tube, s: 6 + i * 32, off: [-2.4, 0.5, 1.9][i], ph: i * 2.1 });
    }
    // shady cypresses leaning over the banks
    const tparts = [];
    pushOak(tparts, 924, 1037.5, 1.2);
    pushOak(tparts, 956, 1024.5, 1.05);
    pushOak(tparts, 984, 1013.5, 1.15);
    scene.add(staticMesh(tparts));
  }
}

// =============================================================================
// 3. SAN ANTONIO — mini skyline, THE ALAMO, and a riverwalk strip.
// Pad at [320,1290] (ground = 9); rail passes ~29m south of pad center.
// =============================================================================
function buildSanAntonio(scene, rng) {
  // --- skyline: six mid-rises, all blockered
  {
    const GLASS = 0x46586b;
    // Tower Life-style crown tower
    const parts = [
      { geo: new THREE.BoxGeometry(11, 16, 11), color: 0xb9886a, y: 8 },
      { geo: new THREE.BoxGeometry(8, 8, 8), color: 0xc09275, y: 20 },
      { geo: new THREE.BoxGeometry(5.5, 5, 5.5), color: 0xb9886a, y: 26.5 },
      { geo: new THREE.ConeGeometry(4.2, 5, 8), color: 0x3e7a52, y: 31.5 },
      { geo: new THREE.CylinderGeometry(0.08, 0.08, 2.6, 6), color: 0x3e7a52, y: 35 },
    ];
    for (const wx of [-3.4, -1.15, 1.15, 3.4]) {
      parts.push({ geo: new THREE.BoxGeometry(1.2, 14.5, 0.2), color: GLASS, x: wx, y: 8.2, z: 5.55 });
      parts.push({ geo: new THREE.BoxGeometry(1.2, 14.5, 0.2), color: GLASS, x: wx, y: 8.2, z: -5.55 });
    }
    for (const wx of [-2.4, 0, 2.4]) {
      parts.push({ geo: new THREE.BoxGeometry(1.1, 6.8, 0.2), color: GLASS, x: wx, y: 20, z: 4.05 });
    }
    placeBuilding(scene, staticMesh(parts), 262, 1216, 0.25, 5.8, 5.8, 34);
  }
  const towers = [
    { x: 336, z: 1192, w: 11, d: 11, h: 26, c: 0x9fb4c4, yaw: -0.15 },
    { x: 294, z: 1178, w: 13, d: 10, h: 19, c: 0xd6c8a8, yaw: 0.1 },
    { x: 368, z: 1226, w: 9, d: 9, h: 15, c: 0xa86a52, yaw: 0 },
    { x: 252, z: 1252, w: 10, d: 9, h: 13, c: 0xc4b598, yaw: 0.3 },
    { x: 384, z: 1252, w: 8, d: 8, h: 12, c: 0x8fa6b8, yaw: -0.2 },
  ];
  for (const t of towers) {
    const parts = [
      { geo: new THREE.BoxGeometry(t.w, t.h, t.d), color: t.c, y: t.h / 2 },
      { geo: new THREE.BoxGeometry(t.w * 0.5, 1.2, t.d * 0.5), color: 0x6f7278, y: t.h + 0.6 },
    ];
    const floors = Math.floor(t.h / 3.4);
    for (let f = 0; f < floors; f++) {
      const fy = 2.6 + f * 3.4;
      parts.push({ geo: new THREE.BoxGeometry(t.w * 0.82, 1.5, 0.18), color: 0x46586b, y: fy, z: t.d / 2 + 0.02 });
      parts.push({ geo: new THREE.BoxGeometry(0.18, 1.5, t.d * 0.82), color: 0x46586b, x: t.w / 2 + 0.02, y: fy });
    }
    placeBuilding(scene, staticMesh(parts), t.x, t.z, t.yaw, t.w / 2 + 0.3, t.d / 2 + 0.3, t.h);
  }

  // --- THE ALAMO: cream stone mission facade with the famous curved parapet
  {
    const STONE = 0xe3d6b4, STONE2 = 0xd6c5a4, DARK = 0x4a3526;
    const ax = 320, az = 1277;
    const parts = [
      // plaza in front
      { geo: new THREE.CylinderGeometry(11, 11, 0.14, 14), color: 0xd9cba8, y: 0.07, z: 6 },
      // facade wall
      { geo: new THREE.BoxGeometry(11, 6.6, 1.1), color: STONE, y: 3.3 },
      // the curved gable parapet + stepped shoulders
      { geo: roofGeo(4.8, 1.6, 1.15, 10), color: STONE, y: 6.6 },
      { geo: new THREE.BoxGeometry(2.0, 0.7, 1.12), color: STONE2, x: -3.2, y: 6.9 },
      { geo: new THREE.BoxGeometry(2.0, 0.7, 1.12), color: STONE2, x: 3.2, y: 6.9 },
      { geo: new THREE.BoxGeometry(1.4, 0.5, 1.12), color: STONE2, x: -4.8, y: 6.75 },
      { geo: new THREE.BoxGeometry(1.4, 0.5, 1.12), color: STONE2, x: 4.8, y: 6.75 },
      // arched wooden door + stone arch + flanking columns
      { geo: new THREE.BoxGeometry(1.9, 2.7, 0.2), color: DARK, y: 1.35, z: 0.58 },
      { geo: roofGeo(1.9, 0.9, 0.2, 9), color: DARK, y: 2.7, z: 0.58 },
      { geo: roofGeo(2.5, 1.15, 0.16, 9), color: STONE2, y: 2.7, z: 0.56 },
      { geo: new THREE.CylinderGeometry(0.26, 0.3, 3.4, 8), color: STONE2, x: -1.65, y: 1.7, z: 0.62 },
      { geo: new THREE.CylinderGeometry(0.26, 0.3, 3.4, 8), color: STONE2, x: 1.65, y: 1.7, z: 0.62 },
      { geo: new THREE.CylinderGeometry(0.26, 0.3, 3.4, 8), color: STONE2, x: -2.5, y: 1.7, z: 0.62 },
      { geo: new THREE.CylinderGeometry(0.26, 0.3, 3.4, 8), color: STONE2, x: 2.5, y: 1.7, z: 0.62 },
      // the two famous upper windows + center window
      { geo: new THREE.BoxGeometry(0.9, 1.1, 0.14), color: 0x2c2c30, x: -2.9, y: 4.9, z: 0.58 },
      { geo: new THREE.BoxGeometry(0.9, 1.1, 0.14), color: 0x2c2c30, x: 2.9, y: 4.9, z: 0.58 },
      { geo: new THREE.BoxGeometry(0.95, 1.15, 0.12), color: 0x2c2c30, y: 5.6, z: 0.58 },
      { geo: roofGeo(0.95, 0.45, 0.12, 8), color: 0x2c2c30, y: 6.17, z: 0.58 },
      // lower niches
      { geo: new THREE.BoxGeometry(0.7, 1.5, 0.14), color: 0x6f6558, x: -3.6, y: 1.6, z: 0.58 },
      { geo: new THREE.BoxGeometry(0.7, 1.5, 0.14), color: 0x6f6558, x: 3.6, y: 1.6, z: 0.58 },
      // the long nave hall behind, with a flat roof
      { geo: new THREE.BoxGeometry(9, 4.6, 12), color: STONE, y: 2.3, z: -6.5 },
      { geo: new THREE.BoxGeometry(9.4, 0.4, 12.4), color: STONE2, y: 4.7, z: -6.5 },
    ];
    const g = heightAt(ax, az);
    const alamo = staticMesh(parts);
    alamo.position.set(ax, g, az);
    scene.add(alamo);
    addBlocker(ax, az - 5.5, 0, 5.7, 7.2, g + 6.8);
  }

  // --- the Riverwalk: sunken teal channel between raised stone terraces,
  // walkable banks, an arched footbridge, and colorful cafe umbrellas.
  {
    const G = 9; // pad ground here is exactly flat
    const STONE = 0xcabb9e, TERR = 0xb8a98c, WALL = 0xa3937a;
    const cx = 320, cz = 1242;
    const parts = [
      // banks (walkable ledges beside the water)
      { geo: new THREE.BoxGeometry(94, 1.1, 2.5), color: STONE, x: cx, y: 8.87, z: cz + 3.75 },
      { geo: new THREE.BoxGeometry(94, 1.1, 2.5), color: STONE, x: cx, y: 8.87, z: cz - 3.75 },
      // terrace walls + raised plaza strips (street level, 1.5m above the banks)
      { geo: new THREE.BoxGeometry(94, 2.6, 4.5), color: TERR, x: cx, y: 9.62, z: cz + 7.25 },
      { geo: new THREE.BoxGeometry(94, 2.6, 4.5), color: TERR, x: cx, y: 9.62, z: cz - 7.25 },
      { geo: new THREE.BoxGeometry(94, 0.25, 0.4), color: WALL, x: cx, y: 10.98, z: cz + 5.2 },
      { geo: new THREE.BoxGeometry(94, 0.25, 0.4), color: WALL, x: cx, y: 10.98, z: cz - 5.2 },
      // channel end weirs
      { geo: new THREE.BoxGeometry(2.2, 1.1, 5.2), color: STONE, x: cx - 46, y: 8.87, z: cz },
      { geo: new THREE.BoxGeometry(2.2, 1.1, 5.2), color: STONE, x: cx + 46, y: 8.87, z: cz },
    ];
    addWalkable(cx, cz + 3.75, 0, 47, 1.25, 9.42);
    addWalkable(cx, cz - 3.75, 0, 47, 1.25, 9.42);
    addWalkable(cx, cz + 7.25, 0, 47, 2.25, 10.92);
    addWalkable(cx, cz - 7.25, 0, 47, 2.25, 10.92);
    // stairs from the plaza ground up onto each terrace (outer faces)
    for (const side of [-1, 1]) {
      const sx = side < 0 ? 340 : 300;
      const z0 = cz + side * 9.5;
      parts.push({ geo: new THREE.BoxGeometry(3.2, 1.3, 1.4), color: STONE, x: sx, y: 9.64 - 0.65, z: z0 + side * 0.7 });
      parts.push({ geo: new THREE.BoxGeometry(3.2, 1.95, 1.4), color: STONE, x: sx, y: 10.28 - 0.97, z: z0 - side * 0.7 });
      addWalkable(sx, z0 + side * 0.7, 0, 1.6, 0.7, 9.64);
      addWalkable(sx, z0 - side * 0.7, 0, 1.6, 0.7, 10.28);
      // steps from the bank down... and from terrace ends to the banks
      const ex = side < 0 ? cx - 43 : cx + 43;
      parts.push({ geo: new THREE.BoxGeometry(1.5, 1.6, 2.0), color: STONE, x: ex, y: 9.2, z: cz + 6.0 });
      addWalkable(ex, cz + 6.0, 0, 0.75, 1.0, 10.0);
      parts.push({ geo: new THREE.BoxGeometry(1.5, 1.6, 2.0), color: STONE, x: ex, y: 9.2, z: cz - 6.0 });
      addWalkable(ex, cz - 6.0, 0, 0.75, 1.0, 10.0);
    }
    // arched stone footbridge at x = 332
    {
      const bx = 332;
      const deck = [
        [cz - 4.1, 9.46, 0.4], [cz - 2.1, 9.92, 0.28], [cz, 10.18, 0], [cz + 2.1, 9.92, -0.28], [cz + 4.1, 9.46, -0.4],
      ];
      for (const [dz, dy, rx] of deck) {
        parts.push({ geo: new THREE.BoxGeometry(2.6, 0.22, 2.3), color: STONE, x: bx, y: dy, z: dz, rx });
        parts.push({ geo: new THREE.BoxGeometry(0.14, 0.75, 2.2), color: WALL, x: bx - 1.25, y: dy + 0.42, z: dz, rx });
        parts.push({ geo: new THREE.BoxGeometry(0.14, 0.75, 2.2), color: WALL, x: bx + 1.25, y: dy + 0.42, z: dz, rx });
      }
      addWalkable(bx, cz - 2.6, 0, 1.3, 1.1, 9.88);
      addWalkable(bx, cz, 0, 1.3, 1.3, 10.28);
      addWalkable(bx, cz + 2.6, 0, 1.3, 1.1, 9.88);
    }
    // cafe umbrellas + little tables along both terraces
    const umbC = [0xd9402e, 0xe8b832, 0x2e9aa8, 0xd9536a, 0xe07a2e, 0x7a5fa8];
    const umbSpots = [
      [292, cz + 8.2], [318, cz + 8.2], [346, cz + 8.2],
      [284, cz - 8.2], [312, cz - 8.2], [352, cz - 8.2],
    ];
    for (let i = 0; i < umbSpots.length; i++) {
      const [ux, uz] = umbSpots[i];
      parts.push({ geo: new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), color: 0xf0ece0, x: ux, y: 11.85, z: uz });
      parts.push({ geo: new THREE.ConeGeometry(1.5, 0.75, 8), color: umbC[i], x: ux, y: 12.95, z: uz });
      parts.push({ geo: new THREE.CylinderGeometry(0.55, 0.45, 0.78, 9), color: 0xf0ece0, x: ux, y: 11.3, z: uz });
    }
    scene.add(staticMesh(parts));
    // the teal channel water (shares the one WATER_MAT)
    const geo = new THREE.PlaneGeometry(90, 5);
    geo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(geo, WATER_MAT);
    water.position.set(cx, 9.06, cz);
    water.receiveShadow = true;
    scene.add(water);
  }
}

// =============================================================================
export function buildHillCountry(scene) {
  const rng = mulberry32(18450321); // New Braunfels founding year, stable layout
  const riverData = { tubes: [], RX: null, RZ: null, RY: null, segLen: null, cum: null, NX: null, NZ: null, len: 1 };

  buildNewBraunfels(scene, rng);
  buildGruene(scene, rng, riverData);
  buildSanAntonio(scene, rng);

  let time = 0;
  function update(dt) {
    time += dt;
    const { tubes, RX, RZ, RY, segLen, cum, NX, NZ, len } = riverData;
    for (let k = 0; k < tubes.length; k++) {
      const tb = tubes[k];
      tb.s += dt * 1.15;                       // gentle downstream drift
      if (tb.s > len) tb.s -= len;             // loop back to Gruene
      let i = 0;
      while (i < 2 && tb.s > cum[i + 1]) i++;
      const t = (tb.s - cum[i]) / segLen[i];
      const x = RX[i] + (RX[i + 1] - RX[i]) * t + NX[i] * tb.off;
      const z = RZ[i] + (RZ[i + 1] - RZ[i]) * t + NZ[i] * tb.off;
      const y = RY[i] + (RY[i + 1] - RY[i]) * t;
      tb.mesh.position.set(x, y + 0.1 + Math.sin(time * 1.4 + tb.ph) * 0.05, z);
      tb.mesh.rotation.y += dt * 0.3;          // lazy spin
    }
  }

  return {
    places: [
      { name: 'New Braunfels', x: 850, z: 1080, kind: 'town' },
      { name: 'Gruene', x: 890, z: 1015, kind: 'town' },
      { name: 'The Alamo', x: 320, z: 1290, kind: 'secret' },
      { name: 'H-E-B', x: 858, z: 1116, kind: 'secret' },
    ],
    update,
  };
}
