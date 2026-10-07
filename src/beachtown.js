// beachtown.js — Sandy Pier: the gulf-coast beach town on the Coast Line.
// Gulf + lagoon water planes, a raised wooden boardwalk with three shop shacks
// and a little ferris wheel, a fishing pier running east over the waves with
// anglers at the end, and a sunny beach full of umbrellas, towels, a lifeguard
// tower, a sandcastle and circling seagulls. Chunky merged vertex-color
// geometry — one mesh per object — all sharing PART_MAT, plus exactly one
// water material. Rail clearance: the Coast Line passes [2420,-130]→[2540,-110]
// →[2620,-10]→[2600,90]→[2480,130]; everything here keeps ≥ 14 m clear of it
// (the deck's west edge sits at x 2638, 18 m from the bend at [2620,-10]).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo } from './shapes.js';

// deck level shared by the boardwalk and the fishing pier (world y)
const DT = 3.5;

// palette
const WOOD = 0xb98a5e, WOOD_D = 0x8a6543, POST = 0x6e5340;
const PALE = 0xf2efe6, SAND_FOAM = 0xf5f0e2;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// canvas-painted board sign (same family as towns.js paintedSign)
function paintedSign(lines, opt = {}) {
  const W = opt.canvasW || 512, H = opt.canvasH || 160;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opt.bg || '#1f6f8a';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = opt.fg || '#fff3da'; ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = opt.fg || '#fff3da';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    const size = opt.sizes ? opt.sizes[i] : 48;
    ctx.font = `bold ${size}px Georgia, serif`;
    ctx.fillText(line, W / 2, H * (i + 0.5) / n);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: opt.bg || '#1f6f8a' });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(opt.w || 5.5, opt.h || 1.7, 0.14),
    [side, side, side, side, face, face],
  );
  mesh.castShadow = true;
  return mesh;
}

// railing run between two deck points at DT (posts + two rails), world coords
function railing(parts, x0, z0, x1, z1) {
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const n = Math.max(2, Math.round(len / 3) + 1);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    parts.push({ geo: new THREE.BoxGeometry(0.14, 1.05, 0.14), color: POST, x: x0 + dx * t, y: DT + 0.52, z: z0 + dz * t });
  }
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  parts.push({ geo: new THREE.BoxGeometry(0.09, 0.13, len), color: WOOD_D, x: mx, y: DT + 1.04, z: mz, ry: yaw });
  parts.push({ geo: new THREE.BoxGeometry(0.07, 0.1, len), color: WOOD_D, x: mx, y: DT + 0.62, z: mz, ry: yaw });
}

// stepped stairs descending from the deck edge at (sx, sz) in a cardinal
// direction (dirX, dirZ); each tread is a walkable box down to the sand
function stairs(parts, sx, sz, dirX, dirZ, width) {
  for (let i = 0; i < 12; i++) {
    const top = DT - 0.3 * (i + 1);
    const cx = sx + dirX * (i + 0.5) * 0.6;
    const cz = sz + dirZ * (i + 0.5) * 0.6;
    const g = heightAt(cx, cz);
    if (top <= g + 0.12) break;
    const h = top - g + 0.3;
    const geo = dirX !== 0
      ? new THREE.BoxGeometry(0.6, h, width)
      : new THREE.BoxGeometry(width, h, 0.6);
    parts.push({ geo, color: WOOD, x: cx, y: top - h / 2, z: cz });
    addWalkable(cx, cz, 0, dirX !== 0 ? 0.3 : width / 2, dirX !== 0 ? width / 2 : 0.3, top);
  }
}

// =============================================================================
// 1. WATER — the gulf, the lagoon, and a pale foam line up the beach
// =============================================================================
function buildWater(scene) {
  // ONE water material shared by both planes
  const waterMat = new THREE.MeshLambertMaterial({
    color: 0x2e8fc4, transparent: true, opacity: 0.85,
  });
  const gulfGeo = new THREE.PlaneGeometry(520, 1040);
  gulfGeo.rotateX(-Math.PI / 2);
  const gulf = new THREE.Mesh(gulfGeo, waterMat);
  gulf.position.set(2940, -1.0, 0);   // SITES.gulf: x 2680-3200, z -520..520
  scene.add(gulf);

  const lagGeo = new THREE.PlaneGeometry(120, 150);
  lagGeo.rotateX(-Math.PI / 2);
  const lagoon = new THREE.Mesh(lagGeo, waterMat);
  lagoon.position.set(2350, -0.6, -125); // SITES.lagoon: x 2290-2410, z -200..-50
  scene.add(lagoon);

  return { gulf, lagoon };
}

// =============================================================================
// 2. THE BOARDWALK — raised wooden deck, x 2638-2662, z -160..120
// =============================================================================
function buildBoardwalk(scene) {
  const parts = [];
  // main deck slab, top at DT
  parts.push({ geo: new THREE.BoxGeometry(24, 0.35, 280), color: WOOD, x: 2650, y: DT - 0.175, z: -20 });
  // plank seams across the deck
  for (let z = -152; z <= 112; z += 8) {
    parts.push({ geo: new THREE.BoxGeometry(24, 0.05, 0.2), color: WOOD_D, x: 2650, y: DT + 0.02, z });
  }
  // edge trim
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 280), color: WOOD_D, x: 2638.3, y: DT - 0.2, z: -20 });
  parts.push({ geo: new THREE.BoxGeometry(0.5, 0.5, 280), color: WOOD_D, x: 2661.7, y: DT - 0.2, z: -20 });
  // support posts down to the sand
  for (let z = -155; z <= 115; z += 10) {
    for (const x of [2640.5, 2659.5]) {
      const g = heightAt(x, z);
      const h = DT - 0.3 - (g - 0.3);
      parts.push({ geo: new THREE.BoxGeometry(0.32, h, 0.32), color: POST, x, y: g - 0.3 + h / 2, z });
    }
  }
  // east railing (sea side) — gaps at the pier (z -40) and two beach stairs
  for (const [z0, z1] of [[-158, -103], [-97, -45], [-35, 17], [23, 118]]) {
    railing(parts, 2661.6, z0, 2661.6, z1);
  }
  // west railing (town side) — gaps at the two town stairs
  for (const [z0, z1] of [[-158, -133], [-127, -63], [-57, 118]]) {
    railing(parts, 2638.4, z0, 2638.4, z1);
  }
  // north end rail; south end rails leave a gap for the south stairs
  railing(parts, 2639, -159.6, 2661, -159.6);
  railing(parts, 2639, 119.6, 2647.6, 119.6);
  railing(parts, 2652.4, 119.6, 2661, 119.6);
  // stairs: two down to town (west), two down to the beach (east), one south
  stairs(parts, 2638, -60, -1, 0, 4);
  stairs(parts, 2638, -130, -1, 0, 4);
  stairs(parts, 2662, -100, 1, 0, 4);
  stairs(parts, 2662, 20, 1, 0, 4);
  stairs(parts, 2650, 120, 0, 1, 4);
  // sign posts beside the main (z -60) town stairs
  const gs = heightAt(2633.5, -60);
  parts.push({ geo: new THREE.BoxGeometry(0.18, 4.2, 0.18), color: POST, x: 2633.5, y: gs + 2.1, z: -62.6 });
  parts.push({ geo: new THREE.BoxGeometry(0.18, 4.2, 0.18), color: POST, x: 2633.5, y: gs + 2.1, z: -57.4 });
  scene.add(staticMesh(parts));
  addWalkable(2650, -20, 0, 12, 140, DT);

  const sign = paintedSign(['SANDY PIER', 'BOARDWALK'], { sizes: [58, 34] });
  sign.position.set(2633.5, gs + 3.5, -60);
  sign.rotation.y = -Math.PI / 2; // faces town (west) and deck (east)
  scene.add(sign);
}

// --- the three shop shacks (each its own merged mesh on the deck) ------------
function buildIceCreamStand(scene) {
  const x = 2652, z = -95;
  const parts = [
    { geo: new THREE.BoxGeometry(3.2, 2.4, 2.8), color: 0xf2c9d6, y: 1.2 },
    { geo: new THREE.BoxGeometry(3.6, 0.16, 3.2), color: PALE, y: 2.48 },
    { geo: new THREE.BoxGeometry(0.06, 1.0, 1.8), color: 0x9fd8f0, x: -1.62, y: 1.5 },  // serving window (west)
    { geo: new THREE.BoxGeometry(0.4, 0.12, 2.0), color: WOOD_D, x: -1.78, y: 1.02 },   // counter
    // giant ice cream cone sign on the roof
    { geo: new THREE.ConeGeometry(0.5, 1.2, 10), color: 0xd8a45e, y: 3.2, rx: Math.PI },
    { geo: new THREE.SphereGeometry(0.46, 8, 6), color: 0xf7ecdf, y: 4.0 },
    { geo: new THREE.SphereGeometry(0.37, 8, 6), color: 0xe88aa0, y: 4.6 },
    { geo: new THREE.SphereGeometry(0.15, 6, 5), color: 0xc2272d, y: 4.95 },
  ];
  const m = staticMesh(parts);
  m.position.set(x, DT, z);
  scene.add(m);
  addBlocker(x, z, 0, 1.8, 1.6, DT + 2.6);
}

function buildSurfShop(scene) {
  const x = 2654, z = -35;
  const parts = [
    { geo: new THREE.BoxGeometry(3.6, 2.6, 3.2), color: 0x4ab3c9, y: 1.3 },
    { geo: new THREE.BoxGeometry(4.0, 0.14, 3.6), color: 0x355863, y: 2.75, rz: 0.08 },
    { geo: new THREE.BoxGeometry(0.06, 1.8, 1.0), color: 0x355863, x: -1.82, y: 0.9 },  // door (west)
    { geo: new THREE.BoxGeometry(2.0, 0.5, 0.1), color: 0xffd23b, x: -1.86, y: 2.25, ry: Math.PI / 2 }, // plank sign
    // three bright surfboards leaning on the front wall
    { geo: new THREE.BoxGeometry(0.1, 2.3, 0.55), color: 0xffd23b, x: -1.98, y: 1.12, z: -1.0, rz: -0.2 },
    { geo: new THREE.BoxGeometry(0.1, 2.3, 0.55), color: 0xe84a3c, x: -1.98, y: 1.12, z: -0.2, rz: -0.2 },
    { geo: new THREE.BoxGeometry(0.1, 2.3, 0.55), color: 0x7bc950, x: -1.98, y: 1.12, z: 0.6, rz: -0.2 },
  ];
  const m = staticMesh(parts);
  m.position.set(x, DT, z);
  scene.add(m);
  addBlocker(x, z, 0, 1.9, 1.7, DT + 2.8);
}

function buildSnackHut(scene) {
  const x = 2650, z = 45;
  const parts = [
    { geo: new THREE.BoxGeometry(3.4, 2.4, 3.0), color: 0xd8c9a8, y: 1.2 },
    { geo: new THREE.BoxGeometry(3.7, 0.14, 3.3), color: WOOD_D, y: 2.46 },
    { geo: new THREE.BoxGeometry(0.06, 0.9, 1.6), color: 0x5b4632, x: -1.72, y: 1.5 },  // hatch (west)
    { geo: new THREE.BoxGeometry(0.4, 0.1, 1.8), color: WOOD, x: -1.92, y: 1.08 },      // counter shelf
    // awning poles
    { geo: new THREE.BoxGeometry(0.1, 2.1, 0.1), color: PALE, x: -2.7, y: 1.05, z: -1.3 },
    { geo: new THREE.BoxGeometry(0.1, 2.1, 0.1), color: PALE, x: -2.7, y: 1.05, z: 1.3 },
  ];
  // striped awning sloping down toward the west
  for (let i = 0; i < 6; i++) {
    parts.push({
      geo: new THREE.BoxGeometry(1.35, 0.07, 0.5),
      color: i % 2 ? 0xf6f3ea : 0xe84a3c,
      x: -2.25, y: 2.28, z: -1.25 + i * 0.5, rz: 0.3,
    });
  }
  const m = staticMesh(parts);
  m.position.set(x, DT, z);
  scene.add(m);
  addBlocker(x, z, 0, 1.8, 1.6, DT + 2.6);
}

// --- the small beach ferris wheel at the south end of the boardwalk ----------
function buildFerrisWheel(scene) {
  const x = 2655, z = 140;
  const g = heightAt(x, z);
  const HUB = 8, R = 6.2;
  const parts = [
    // ring (vertical, facing the boardwalk) + hub + 8 spoke arms
    { geo: new THREE.TorusGeometry(R, 0.3, 6, 14), color: 0xe84a3c, y: HUB, ry: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.55, 0.55, 1.8, 10), color: 0x355863, y: HUB, rz: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.18, R * 2 - 0.3, 0.18), color: PALE, y: HUB },
    { geo: new THREE.BoxGeometry(0.18, R * 2 - 0.3, 0.18), color: PALE, y: HUB, rx: Math.PI / 4 },
    { geo: new THREE.BoxGeometry(0.18, R * 2 - 0.3, 0.18), color: PALE, y: HUB, rx: Math.PI / 2 },
    { geo: new THREE.BoxGeometry(0.18, R * 2 - 0.3, 0.18), color: PALE, y: HUB, rx: -Math.PI / 4 },
    // A-frame legs + skids + brace
    { geo: new THREE.BoxGeometry(0.32, 8.9, 0.32), color: 0x355863, x: 0.95, y: 3.9, z: 1.7, rx: -0.39 },
    { geo: new THREE.BoxGeometry(0.32, 8.9, 0.32), color: 0x355863, x: -0.95, y: 3.9, z: 1.7, rx: -0.39 },
    { geo: new THREE.BoxGeometry(0.32, 8.9, 0.32), color: 0x355863, x: 0.95, y: 3.9, z: -1.7, rx: 0.39 },
    { geo: new THREE.BoxGeometry(0.32, 8.9, 0.32), color: 0x355863, x: -0.95, y: 3.9, z: -1.7, rx: 0.39 },
    { geo: new THREE.BoxGeometry(0.5, 0.35, 7.6), color: 0x2c2c30, x: 0.95, y: 0.17 },
    { geo: new THREE.BoxGeometry(0.5, 0.35, 7.6), color: 0x2c2c30, x: -0.95, y: 0.17 },
    { geo: new THREE.BoxGeometry(2.4, 0.22, 0.22), color: 0x355863, y: 7.3 },
  ];
  // six colored gondolas hung around the ring (static)
  const cols = [0xe84a3c, 0xffb73b, 0xffd23b, 0x7bc950, 0x4ab3c9, 0x9b6fc9];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const ry = HUB + R * Math.sin(a), rz = R * Math.cos(a);
    parts.push({ geo: new THREE.BoxGeometry(0.1, 0.8, 0.1), color: 0x2c2c30, y: ry - 0.45, z: rz });
    parts.push({ geo: new THREE.BoxGeometry(1.2, 0.9, 1.4), color: cols[k], y: ry - 1.3, z: rz });
    parts.push({ geo: new THREE.BoxGeometry(1.35, 0.1, 1.55), color: PALE, y: ry - 0.82, z: rz });
  }
  const m = staticMesh(parts);
  m.position.set(x, g, z);
  scene.add(m);
  addBlocker(x, z, 0, 1.5, 4.0, g + 8);
}

// =============================================================================
// 3. THE FISHING PIER — east from the boardwalk out over the gulf, z ≈ -40
// =============================================================================
function makeAngler(c) {
  const parts = [
    { geo: new THREE.BoxGeometry(0.17, 0.55, 0.20), color: c.pants, x: -0.105, y: 0.275 },
    { geo: new THREE.BoxGeometry(0.17, 0.55, 0.20), color: c.pants, x: 0.105, y: 0.275 },
    { geo: new THREE.BoxGeometry(0.46, 0.55, 0.26), color: c.shirt, y: 0.825 },
    { geo: new THREE.BoxGeometry(0.12, 0.34, 0.14), color: c.shirt, x: -0.30, y: 0.90 },
    { geo: new THREE.BoxGeometry(0.11, 0.16, 0.12), color: c.skin, x: -0.30, y: 0.66 },
    // right arm raised forward holding the rod
    { geo: new THREE.BoxGeometry(0.12, 0.34, 0.14), color: c.shirt, x: 0.30, y: 0.94, rx: -0.7 },
    { geo: new THREE.BoxGeometry(0.11, 0.16, 0.12), color: c.skin, x: 0.30, y: 0.80, z: 0.22 },
    { geo: new THREE.BoxGeometry(0.30, 0.30, 0.28), color: c.skin, y: 1.27 },
    { geo: new THREE.BoxGeometry(0.34, 0.09, 0.32), color: c.cap, y: 1.45 },
    { geo: new THREE.BoxGeometry(0.30, 0.045, 0.18), color: c.cap, y: 1.43, z: 0.23 },
    // thin fishing rod angled up over the water + line hanging to the waves
    { geo: new THREE.BoxGeometry(0.05, 2.4, 0.05), color: 0x6e4a2e, x: 0.30, y: 1.5, z: 0.6, rx: 0.6 },
    { geo: new THREE.BoxGeometry(0.025, 6.4, 0.025), color: 0x44484c, x: 0.30, y: -0.76, z: 1.27 },
  ];
  return staticMesh(parts);
}

function buildPier(scene) {
  const parts = [];
  // walkway slab x 2660..2798 (overlaps the deck so they join cleanly)
  parts.push({ geo: new THREE.BoxGeometry(138, 0.3, 4), color: WOOD, x: 2729, y: DT - 0.15, z: -40 });
  for (let x = 2666; x <= 2794; x += 8) {
    parts.push({ geo: new THREE.BoxGeometry(0.2, 0.05, 4), color: WOOD_D, x, y: DT + 0.02, z: -40 });
  }
  // end platform x 2796..2820, z -46..-34
  parts.push({ geo: new THREE.BoxGeometry(24, 0.3, 12), color: WOOD, x: 2808, y: DT - 0.15, z: -40 });
  // walkway railings both sides
  railing(parts, 2664, -41.85, 2796, -41.85);
  railing(parts, 2664, -38.15, 2796, -38.15);
  // platform perimeter railings
  railing(parts, 2796, -45.85, 2819.8, -45.85);
  railing(parts, 2796, -34.15, 2819.8, -34.15);
  railing(parts, 2819.8, -45.85, 2819.8, -34.15);
  railing(parts, 2796.2, -45.8, 2796.2, -42);
  railing(parts, 2796.2, -38, 2796.2, -34.2);
  // piles down into the sea (buried in sand near shore — that's fine)
  for (let x = 2668; x <= 2792; x += 12) {
    for (const z of [-41.7, -38.3]) {
      parts.push({ geo: new THREE.BoxGeometry(0.34, 7.8, 0.34), color: POST, x, y: -0.6, z });
    }
  }
  for (const [px, pz] of [[2798, -44], [2818, -44], [2798, -36], [2818, -36], [2808, -45], [2808, -35]]) {
    parts.push({ geo: new THREE.BoxGeometry(0.34, 7.8, 0.34), color: POST, x: px, y: -0.6, z: pz });
  }
  // bait shack on the platform
  parts.push({ geo: new THREE.BoxGeometry(3.0, 2.3, 2.4), color: 0x6fa3a0, x: 2812, y: DT + 1.15, z: -43.8 });
  parts.push({ geo: new THREE.BoxGeometry(3.4, 0.12, 2.8), color: WOOD_D, x: 2812, y: DT + 2.4, z: -43.8, rx: 0.1 });
  parts.push({ geo: new THREE.BoxGeometry(0.9, 1.6, 0.06), color: 0x355863, x: 2811.2, y: DT + 0.8, z: -42.56 });
  parts.push({ geo: new THREE.BoxGeometry(0.9, 0.7, 0.06), color: 0x9fd8f0, x: 2813.1, y: DT + 1.5, z: -42.56 });
  // two benches
  for (const [bx, bz] of [[2802, -35.6], [2814.5, -35.6]]) {
    parts.push({ geo: new THREE.BoxGeometry(1.8, 0.1, 0.5), color: WOOD, x: bx, y: DT + 0.55, z: bz });
    parts.push({ geo: new THREE.BoxGeometry(1.8, 0.55, 0.08), color: WOOD, x: bx, y: DT + 0.85, z: bz - 0.26 });
    parts.push({ geo: new THREE.BoxGeometry(0.1, 0.55, 0.45), color: POST, x: bx - 0.75, y: DT + 0.27, z: bz });
    parts.push({ geo: new THREE.BoxGeometry(0.1, 0.55, 0.45), color: POST, x: bx + 0.75, y: DT + 0.27, z: bz });
  }
  scene.add(staticMesh(parts));
  addWalkable(2729, -40, 0, 69, 2, DT);
  addWalkable(2808, -40, 0, 12, 6, DT);
  addBlocker(2812, -43.8, 0, 1.6, 1.3, DT + 2.6);

  // two minifig anglers at the east rail, lines down to the waves
  const a1 = makeAngler({ shirt: 0x3e5d8a, pants: 0x6e5340, skin: 0xe8b48a, cap: 0xffd23b });
  a1.position.set(2818.9, DT, -37.5);
  a1.rotation.y = Math.PI / 2;
  scene.add(a1);
  const a2 = makeAngler({ shirt: 0x7bc950, pants: 0x2c2c30, skin: 0x8a5a3b, cap: 0xe84a3c });
  a2.position.set(2818.9, DT, -42.5);
  a2.rotation.y = Math.PI / 2;
  scene.add(a2);
}

// =============================================================================
// 4. BEACH LIFE — umbrellas, towels, lifeguard tower, sandcastle, foam strip
// =============================================================================
function umbrella(parts, x, z, color, rng) {
  const g = heightAt(x, z);
  parts.push({ geo: new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), color: PALE, x, y: g + 1.0, z });
  parts.push({
    geo: new THREE.ConeGeometry(1.7, 0.8, 10), color,
    x, y: g + 2.3, z,
    rx: (rng() - 0.5) * 0.4, rz: (rng() - 0.5) * 0.4, ry: rng() * Math.PI,
  });
  parts.push({ geo: new THREE.SphereGeometry(0.09, 6, 5), color: PALE, x, y: g + 2.75, z });
}

function buildBeach(scene) {
  const rng = mulberry32(0xB3AC4);
  const parts = [];

  // pale sand-foam strip up the gulf shore (x 2660-2690), stepped to the sand —
  // merged white slabs so the whole beach stays on PART_MAT (no extra material)
  for (let i = 0; i < 10; i++) {
    const zc = -200 + i * 40;
    const g = heightAt(2675, zc);
    parts.push({ geo: new THREE.BoxGeometry(30, 0.08, 40.5), color: SAND_FOAM, x: 2675, y: g + 0.04, z: zc });
  }

  // 10 umbrellas + towels on the sand (all ≥ 40 m from the rail polyline)
  const spots = [
    [2664, -140, 0xe84a3c], [2670, -110, 0xffb73b], [2668, -75, 0x4ab3c9],
    [2672, -40, 0x7bc950], [2666, 0, 0x9b6fc9], [2670, 40, 0xffd23b],
    [2664, 80, 0xe84a3c], [2640, 150, 0x4ab3c9], [2620, 170, 0xffb73b],
    [2600, 145, 0x7bc950],
  ];
  const towelCols = [0xe88aa0, 0x9fd8f0, 0xffd23b, 0x7bc950, 0xf6f3ea, 0xe84a3c];
  for (let i = 0; i < spots.length; i++) {
    const [ux, uz, col] = spots[i];
    umbrella(parts, ux, uz, col, rng);
    if (i % 5 !== 4) { // most umbrellas get a towel beside them
      const tx = ux + (rng() - 0.5) * 1.2 - 1.6, tz = uz + (rng() - 0.5) * 2.4;
      const tg = heightAt(tx, tz);
      parts.push({
        geo: new THREE.BoxGeometry(1.0, 0.05, 1.9), color: towelCols[i % towelCols.length],
        x: tx, y: tg + 0.06, z: tz, ry: rng() * Math.PI,
      });
    }
  }

  // lifeguard tower — white on stilts, red roof, ladder up the west side
  {
    const x = 2670, z = -130;
    const g = heightAt(x, z);
    for (const [lx, lz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.22, 2.9, 0.22), color: PALE, x: x + lx, y: g + 1.45, z: z + lz });
    }
    parts.push({ geo: new THREE.BoxGeometry(2.7, 0.18, 2.7), color: PALE, x, y: g + 2.95, z });
    parts.push({ geo: new THREE.BoxGeometry(2.0, 1.7, 1.8), color: 0xfafaf5, x, y: g + 3.9, z });
    parts.push({ geo: taperBoxGeo(2.5, 2.3, 0.7, 0.6, 0.95), color: 0xc23b2e, x, y: g + 5.25, z });
    parts.push({ geo: new THREE.BoxGeometry(0.06, 0.55, 0.55), color: 0xc23b2e, x: x - 1.04, y: g + 3.9, z }); // red cross panel
    // ladder
    parts.push({ geo: new THREE.BoxGeometry(0.08, 3.0, 0.08), color: WOOD_D, x: x - 1.45, y: g + 1.5, z: z - 0.35 });
    parts.push({ geo: new THREE.BoxGeometry(0.08, 3.0, 0.08), color: WOOD_D, x: x - 1.45, y: g + 1.5, z: z + 0.35 });
    for (let r = 0; r < 5; r++) {
      parts.push({ geo: new THREE.BoxGeometry(0.06, 0.06, 0.78), color: WOOD_D, x: x - 1.45, y: g + 0.5 + r * 0.55, z });
    }
    addBlocker(x, z, 0, 1.5, 1.5, g + 5.8);
  }

  // sandcastle — tan taperBox stack with corner towers and a little flag
  {
    const x = 2655, z = 165;
    const g = heightAt(x, z);
    parts.push({ geo: taperBoxGeo(2.4, 2.4, 2.0, 2.0, 0.7), color: 0xd9bf8c, x, y: g + 0.35, z });
    parts.push({ geo: taperBoxGeo(1.5, 1.5, 1.2, 1.2, 0.6), color: 0xcfb47e, x, y: g + 1.0, z });
    for (const [tx, tz] of [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]]) {
      parts.push({ geo: new THREE.CylinderGeometry(0.26, 0.32, 1.0, 8), color: 0xd9bf8c, x: x + tx, y: g + 1.1, z: z + tz });
      parts.push({ geo: new THREE.ConeGeometry(0.38, 0.45, 8), color: 0xc9a96a, x: x + tx, y: g + 1.83, z: z + tz });
    }
    parts.push({ geo: new THREE.CylinderGeometry(0.3, 0.36, 0.9, 8), color: 0xd9bf8c, x, y: g + 1.7, z });
    parts.push({ geo: new THREE.ConeGeometry(0.42, 0.5, 8), color: 0xc9a96a, x, y: g + 2.4, z });
    parts.push({ geo: new THREE.BoxGeometry(0.03, 0.55, 0.03), color: WOOD_D, x, y: g + 2.85, z });
    parts.push({ geo: new THREE.BoxGeometry(0.24, 0.15, 0.02), color: 0xe84a3c, x: x + 0.13, y: g + 3.05, z });
  }

  scene.add(staticMesh(parts));
}

// --- seagulls: 5 white V-shapes circling overhead, zero per-frame allocation -
function buildGulls(scene) {
  const gullGeo = mergeParts([
    { geo: new THREE.BoxGeometry(0.16, 0.1, 0.44), color: 0xfafafa },
    { geo: new THREE.BoxGeometry(0.12, 0.09, 0.12), color: 0xfafafa, y: 0.05, z: 0.27 },
    { geo: new THREE.BoxGeometry(0.05, 0.04, 0.12), color: 0xe8932c, z: 0.38 },
    { geo: new THREE.BoxGeometry(0.62, 0.035, 0.24), color: 0xfafafa, x: -0.37, y: 0.08, rz: 0.32 },
    { geo: new THREE.BoxGeometry(0.62, 0.035, 0.24), color: 0xfafafa, x: 0.37, y: 0.08, rz: -0.32 },
    { geo: new THREE.BoxGeometry(0.16, 0.03, 0.18), color: 0xd9d9d9, z: -0.28 },
    { geo: new THREE.BoxGeometry(0.14, 0.04, 0.2), color: 0x9a9a9a, x: -0.65, y: 0.18, rz: 0.32 },
    { geo: new THREE.BoxGeometry(0.14, 0.04, 0.2), color: 0x9a9a9a, x: 0.65, y: 0.18, rz: -0.32 },
  ]);
  const CX = 2690, CZ = -20;
  const gulls = [];
  const defs = [
    { r: 16, h: 10.5, sp: 0.34, ph: 0.0 },
    { r: 22, h: 12.5, sp: -0.27, ph: 2.1 },
    { r: 28, h: 14.0, sp: 0.22, ph: 4.2 },
    { r: 34, h: 15.5, sp: -0.18, ph: 1.1 },
    { r: 19, h: 13.0, sp: 0.3, ph: 3.3 },
  ];
  for (const d of defs) {
    const m = new THREE.Mesh(gullGeo, PART_MAT);
    m.castShadow = true;
    m.rotation.order = 'YXZ';
    m.rotation.z = d.sp > 0 ? 0.2 : -0.2; // bank into the turn
    scene.add(m);
    gulls.push({ m, r: d.r, h: d.h, sp: d.sp, ph: d.ph });
  }
  return { gulls, CX, CZ };
}

// =============================================================================
export function buildBeachTown(scene) {
  const water = buildWater(scene);
  buildBoardwalk(scene);
  buildIceCreamStand(scene);
  buildSurfShop(scene);
  buildSnackHut(scene);
  buildFerrisWheel(scene);
  buildPier(scene);
  buildBeach(scene);
  const { gulls, CX, CZ } = buildGulls(scene);

  let time = 0;
  function update(dt) {
    time += dt;
    // slow gentle swell on both water planes (±0.05)
    water.gulf.position.y = -1.0 + Math.sin(time * 0.4) * 0.05;
    water.lagoon.position.y = -0.6 + Math.sin(time * 0.4 + 1.3) * 0.05;
    // seagulls circle on fixed orbits — no allocations, just sets
    for (let i = 0; i < gulls.length; i++) {
      const gl = gulls[i];
      const a = gl.ph + time * gl.sp;
      gl.m.position.set(
        CX + Math.cos(a) * gl.r,
        gl.h + Math.sin(time * 1.6 + gl.ph) * 0.5,
        CZ + Math.sin(a) * gl.r,
      );
      gl.m.rotation.y = gl.sp > 0 ? -a : -a + Math.PI; // face along the orbit
    }
  }

  return {
    places: [
      { name: 'Sandy Pier', x: 2560, z: -60, kind: 'town' },
      { name: 'Pier End', x: 2820, z: -40, kind: 'secret' },
    ],
    update,
  };
}
