// skiresort.js — Snowridge: a cozy alpine ski town on the western summit pad
// at [-2780, 170]. A big timber lodge, snow-capped cabins, a hot cocoa stand,
// string lights, a WORKING chairlift climbing to Snowridge Peak, frozen
// mid-pose skiers, snowmen, a sledding kid and a walkable ice rink.
// Style: chunky low-poly, one merged vertex-colored mesh per object (PART_MAT),
// one shared glow material for windows/bulbs, one ice material.
// update(dt) moves the 6 chairs around the cable loop with zero allocations.
import * as THREE from 'three';
import { mergeParts, PART_MAT, wrap, clamp } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo, domeGeo } from './shapes.js';

// --- module-level materials (never create materials in loops) ----------------
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const ICE_MAT = new THREE.MeshLambertMaterial({ color: 0xbfe6f5, transparent: true, opacity: 0.92 });

// palette
const SNOW = 0xf4f7fa, SNOW_BRIGHT = 0xffffff;
const WOOD_DARK = 0x4a3623, WOOD = 0x5e4530, WOOD_LIGHT = 0x8a5a3b;
const STONE = 0x8d9298, STONE_DARK = 0x6f7276;
const STEEL = 0x4a4f55, STEEL_DARK = 0x2f3338;
const WARM = 0xffd98a;
const RED = 0xd94f3d, CREAM = 0xf5f0e6;
const PINE = 0x2e5d3e;
const SKINS = [0xf0c8a0, 0xd9a066, 0xa9744f];

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// orient a Z-long box along direction (dx,dy,dz). Works with mergeParts'
// XYZ euler because rz = 0 and +z is invariant under the (unused) roll.
function alignZ(dx, dy, dz) {
  const len = Math.hypot(dx, dy, dz);
  return { rx: Math.atan2(-dy, dz), ry: Math.asin(clamp(dx / len, -1, 1)), len };
}

function shortestAngle(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// carved wooden sign with CanvasTexture text (nameSign-style, used once)
function carvedSign(text) {
  const W = 512, H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4a3623';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#2e2014'; ctx.lineWidth = 4;       // carved grooves
  ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(W - 14, 18);
  ctx.moveTo(14, H - 18); ctx.lineTo(W - 14, H - 18); ctx.stroke();
  ctx.strokeStyle = '#f0e6c8'; ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 62px Georgia, serif';
  ctx.fillText(text, W / 2, H / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x4a3623 });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.4, 0.16),
    [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// --- buildings ----------------------------------------------------------------
function buildLodge(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const parts = [];
  // stone base + ledge
  parts.push({ geo: new THREE.BoxGeometry(16, 1.8, 11), color: STONE, y: 0.9 });
  parts.push({ geo: new THREE.BoxGeometry(16.4, 0.35, 11.4), color: STONE_DARK, y: 1.85 });
  // dark timber walls with log bands and corner posts
  parts.push({ geo: new THREE.BoxGeometry(15.2, 4.4, 10.2), color: WOOD, y: 4.2 });
  for (let i = 0; i < 3; i++)
    parts.push({ geo: new THREE.BoxGeometry(15.4, 0.22, 10.4), color: WOOD_DARK, y: 2.6 + i * 1.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    parts.push({ geo: new THREE.BoxGeometry(0.55, 4.8, 0.55), color: WOOD_DARK, x: sx * 7.5, y: 4.3, z: sz * 4.95 });
  parts.push({ geo: new THREE.BoxGeometry(16.6, 0.35, 11.4), color: WOOD_DARK, y: 6.55 });
  // gable ends, ridge along x
  for (const sx of [-1, 1])
    parts.push({ geo: taperBoxGeo(0.6, 10.6, 0.6, 0.3, 3.9), color: WOOD, x: sx * 7.4, y: 8.65 });
  // steep snowy roof panels + bright ridge cap
  for (const sz of [-1, 1])
    parts.push({ geo: new THREE.BoxGeometry(17.6, 0.24, 7.7), color: SNOW, z: sz * 3.2, y: 8.55, rx: sz * 0.57 });
  parts.push({ geo: new THREE.BoxGeometry(17.9, 0.3, 1.0), color: SNOW_BRIGHT, y: 10.66 });
  // stone chimney
  parts.push({ geo: new THREE.BoxGeometry(1.5, 10.0, 1.5), color: STONE, x: 4.4, y: 5.6, z: -2.4 });
  parts.push({ geo: new THREE.BoxGeometry(1.9, 0.45, 1.9), color: STONE_DARK, x: 4.4, y: 10.8, z: -2.4 });
  parts.push({ geo: new THREE.BoxGeometry(1.0, 0.22, 1.0), color: 0x1d1d20, x: 4.4, y: 11.1, z: -2.4 });
  // grand door, frame, steps, snowy canopy
  parts.push({ geo: new THREE.BoxGeometry(2.4, 3.1, 0.12), color: WOOD_DARK, y: 3.4, z: 5.12 });
  parts.push({ geo: new THREE.BoxGeometry(2.0, 2.9, 0.2), color: 0x32241a, y: 3.35, z: 5.2 });
  parts.push({ geo: new THREE.BoxGeometry(2.6, 0.6, 1.6), color: STONE, y: 0.3, z: 6.1 });
  parts.push({ geo: new THREE.BoxGeometry(2.4, 0.6, 1.1), color: STONE, y: 0.9, z: 5.9 });
  parts.push({ geo: new THREE.BoxGeometry(2.4, 0.6, 0.8), color: STONE, y: 1.5, z: 5.7 });
  parts.push({ geo: new THREE.BoxGeometry(3.4, 0.16, 1.8), color: SNOW, y: 5.3, z: 5.8, rx: 0.35 });
  const lodge = staticMesh(parts);
  // glowing windows (separate glow child so they shine at dusk)
  const glow = [];
  for (const sx of [-1, 1]) for (const wx of [2.8, 5.2])
    glow.push({ geo: new THREE.BoxGeometry(1.0, 1.2, 0.14), color: WARM, x: sx * wx, y: 4.3, z: 5.22 });
  for (const sx of [-1, 1]) for (const wz of [-3, 0, 3])
    glow.push({ geo: new THREE.BoxGeometry(0.14, 1.1, 1.0), color: WARM, x: sx * 7.72, y: 4.3, z: wz });
  for (const wx of [-4, 0, 4])
    glow.push({ geo: new THREE.BoxGeometry(1.0, 1.0, 0.14), color: WARM, x: wx, y: 4.3, z: -5.22 });
  for (const sx of [-1, 1])
    glow.push({ geo: new THREE.BoxGeometry(0.14, 0.9, 0.9), color: WARM, x: sx * 7.72, y: 8.9 });
  for (const sx of [-1, 1])
    glow.push({ geo: new THREE.BoxGeometry(0.2, 0.3, 0.2), color: WARM, x: sx * 1.6, y: 4.9, z: 5.25 }); // porch lamps
  lodge.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
  lodge.position.set(x, g, z);
  lodge.rotation.y = yaw;
  scene.add(lodge);
  addBlocker(x, z, yaw, 8.4, 5.9, g + 10.4);
}

function buildCabin(scene, x, z, yaw, wood) {
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(4.6, 0.7, 4.0), color: STONE, y: 0.35 },
    { geo: new THREE.BoxGeometry(4.3, 2.3, 3.7), color: wood, y: 1.85 },
    { geo: new THREE.BoxGeometry(4.5, 0.16, 3.9), color: WOOD_DARK, y: 1.6 },
    // gable ends, ridge along z
    { geo: taperBoxGeo(4.4, 0.5, 0.35, 0.5, 1.5), color: wood, z: 1.6, y: 3.75 },
    { geo: taperBoxGeo(4.4, 0.5, 0.35, 0.5, 1.5), color: wood, z: -1.6, y: 3.75 },
    // snow-capped roof
    { geo: new THREE.BoxGeometry(3.2, 0.18, 4.8), color: SNOW, x: -1.35, y: 3.72, rz: 0.52 },
    { geo: new THREE.BoxGeometry(3.2, 0.18, 4.8), color: SNOW, x: 1.35, y: 3.72, rz: -0.52 },
    { geo: new THREE.BoxGeometry(0.8, 0.22, 5.0), color: SNOW_BRIGHT, y: 4.55 },
    // door + little stone chimney
    { geo: new THREE.BoxGeometry(1.0, 1.7, 0.14), color: 0x32241a, x: 0.8, y: 1.6, z: 1.92 },
    { geo: new THREE.BoxGeometry(0.7, 3.6, 0.7), color: STONE, x: 1.4, y: 2.6, z: -1.0 },
    { geo: new THREE.BoxGeometry(0.9, 0.18, 0.9), color: SNOW_BRIGHT, x: 1.4, y: 4.45, z: -1.0 },
  ];
  const cabin = staticMesh(parts);
  cabin.add(new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(0.8, 0.8, 0.14), color: WARM, x: -0.9, y: 2.2, z: 1.92 },
  ]), GLOW_MAT));
  cabin.position.set(x, g, z);
  cabin.rotation.y = yaw;
  scene.add(cabin);
  addBlocker(x, z, yaw, 2.5, 2.2, g + 4.4);
}

function buildCocoaStand(scene, x, z, yaw) {
  const g = heightAt(x, z);
  const parts = [
    { geo: new THREE.BoxGeometry(3.2, 1.1, 1.2), color: 0x7a4a26, y: 0.55 },
    { geo: new THREE.BoxGeometry(3.4, 0.12, 1.4), color: 0xd8c9a8, y: 1.16 },
    { geo: new THREE.BoxGeometry(3.2, 2.3, 0.25), color: WOOD_LIGHT, y: 1.15, z: -0.85 },
    { geo: new THREE.BoxGeometry(0.16, 2.7, 0.16), color: WOOD_DARK, x: -1.6, y: 1.35, z: 0.55 },
    { geo: new THREE.BoxGeometry(0.16, 2.7, 0.16), color: WOOD_DARK, x: 1.6, y: 1.35, z: 0.55 },
    // menu board with chalk lines
    { geo: new THREE.BoxGeometry(1.2, 0.8, 0.1), color: 0x2c2c30, y: 1.95, z: -0.68 },
    { geo: new THREE.BoxGeometry(0.9, 0.06, 0.12), color: 0xe8e0cc, y: 2.12, z: -0.66 },
    { geo: new THREE.BoxGeometry(0.7, 0.06, 0.12), color: 0xe8e0cc, y: 1.92, z: -0.66 },
    // big cocoa mug with marshmallow + handle
    { geo: new THREE.CylinderGeometry(0.26, 0.21, 0.46, 10), color: 0x9c4f2a, x: 1.05, y: 1.45, z: 0.1 },
    { geo: new THREE.CylinderGeometry(0.19, 0.19, 0.12, 10), color: SNOW_BRIGHT, x: 1.05, y: 1.7, z: 0.1 },
    { geo: new THREE.BoxGeometry(0.1, 0.26, 0.08), color: 0x9c4f2a, x: 1.38, y: 1.45, z: 0.1 },
  ];
  for (let i = 0; i < 6; i++) // striped awning
    parts.push({ geo: new THREE.BoxGeometry(0.58, 0.07, 1.55), color: (i % 2 === 0) ? RED : CREAM, x: -1.45 + i * 0.58, y: 2.52, z: 0.32, rx: -0.32 });
  const stand = staticMesh(parts);
  stand.add(new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(2.9, 0.1, 0.1), color: WARM, y: 2.26, z: 0.78 },
  ]), GLOW_MAT));
  stand.position.set(x, g, z);
  stand.rotation.y = yaw;
  scene.add(stand);
  addBlocker(x, z, yaw, 1.8, 1.1, g + 2.2);
}

// --- little folk ----------------------------------------------------------------
function skierMesh(shirt, pants, cap, ski, skin) {
  const parts = [];
  for (const sx of [-1, 1]) {
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.06, 2.1), color: ski, x: sx * 0.15, y: 0.05, z: 0.2 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.05, 0.34), color: ski, x: sx * 0.15, y: 0.14, z: 1.36, rx: -0.55 });
    parts.push({ geo: new THREE.BoxGeometry(0.17, 0.16, 0.3), color: 0x32241a, x: sx * 0.15, y: 0.16 });
    parts.push({ geo: new THREE.BoxGeometry(0.16, 0.5, 0.19), color: pants, x: sx * 0.15, y: 0.45, rx: -0.3 });
    parts.push({ geo: new THREE.BoxGeometry(0.11, 0.4, 0.13), color: shirt, x: sx * 0.31, y: 0.82, z: 0.16, rx: 0.9 });
    parts.push({ geo: new THREE.BoxGeometry(0.1, 0.12, 0.12), color: RED, x: sx * 0.31, y: 0.72, z: 0.35 });
    parts.push({ geo: new THREE.BoxGeometry(0.04, 1.15, 0.04), color: 0x4d4d4d, x: sx * 0.37, y: 0.5, z: 0.12, rx: 0.5 });
  }
  parts.push({ geo: new THREE.BoxGeometry(0.46, 0.52, 0.26), color: shirt, y: 0.86, z: 0.08, rx: 0.42 });
  parts.push({ geo: new THREE.BoxGeometry(0.28, 0.28, 0.26), color: skin, y: 1.24, z: 0.18 });
  parts.push({ geo: new THREE.BoxGeometry(0.32, 0.12, 0.3), color: cap, y: 1.43, z: 0.18 });
  parts.push({ geo: new THREE.BoxGeometry(0.1, 0.1, 0.1), color: SNOW_BRIGHT, y: 1.53, z: 0.18 });
  parts.push({ geo: new THREE.BoxGeometry(0.26, 0.09, 0.05), color: 0x35c5ec, y: 1.3, z: 0.33 }); // goggles
  return staticMesh(parts);
}

function snowmanMesh(scarf) {
  const parts = [
    { geo: new THREE.SphereGeometry(0.55, 10, 8), color: SNOW_BRIGHT, y: 0.5 },
    { geo: new THREE.SphereGeometry(0.4, 10, 8), color: SNOW_BRIGHT, y: 1.22 },
    { geo: new THREE.SphereGeometry(0.28, 10, 8), color: SNOW_BRIGHT, y: 1.76 },
    { geo: new THREE.ConeGeometry(0.06, 0.32, 8), color: 0xf28c28, y: 1.78, z: 0.38, rx: Math.PI / 2 }, // carrot
    { geo: new THREE.BoxGeometry(0.06, 0.06, 0.06), color: 0x222226, x: -0.1, y: 1.86, z: 0.23 },
    { geo: new THREE.BoxGeometry(0.06, 0.06, 0.06), color: 0x222226, x: 0.1, y: 1.86, z: 0.23 },
    { geo: new THREE.BoxGeometry(0.9, 0.05, 0.05), color: WOOD, x: -0.75, y: 1.32, rz: 0.4 },  // stick arms
    { geo: new THREE.BoxGeometry(0.9, 0.05, 0.05), color: WOOD, x: 0.75, y: 1.32, rz: -0.4 },
    { geo: new THREE.BoxGeometry(0.07, 0.07, 0.07), color: 0x222226, y: 1.28, z: 0.37 },       // buttons
    { geo: new THREE.BoxGeometry(0.07, 0.07, 0.07), color: 0x222226, y: 1.1, z: 0.4 },
    { geo: new THREE.BoxGeometry(0.42, 0.12, 0.42), color: scarf, y: 1.56 },
    { geo: new THREE.BoxGeometry(0.12, 0.34, 0.06), color: scarf, x: 0.12, y: 1.4, z: 0.22 },
  ];
  return staticMesh(parts);
}

function sledKidMesh() {
  const parts = [
    { geo: new THREE.BoxGeometry(0.6, 0.07, 1.2), color: RED, y: 0.14 },
    { geo: new THREE.BoxGeometry(0.06, 0.12, 1.15), color: WOOD_LIGHT, x: -0.24, y: 0.06 },
    { geo: new THREE.BoxGeometry(0.06, 0.12, 1.15), color: WOOD_LIGHT, x: 0.24, y: 0.06 },
    { geo: new THREE.BoxGeometry(0.6, 0.07, 0.32), color: RED, y: 0.24, z: 0.66, rx: -0.7 }, // curled nose
    { geo: new THREE.BoxGeometry(0.13, 0.4, 0.15), color: 0x3e5d8a, x: -0.1, y: 0.3, z: 0.32, rx: 1.3 },
    { geo: new THREE.BoxGeometry(0.13, 0.4, 0.15), color: 0x3e5d8a, x: 0.1, y: 0.3, z: 0.32, rx: 1.3 },
    { geo: new THREE.BoxGeometry(0.38, 0.46, 0.24), color: 0xf2b034, y: 0.48 },
    { geo: new THREE.BoxGeometry(0.1, 0.32, 0.12), color: 0xf2b034, x: -0.25, y: 0.46, rx: 0.8 },
    { geo: new THREE.BoxGeometry(0.1, 0.32, 0.12), color: 0xf2b034, x: 0.25, y: 0.46, rx: 0.8 },
    { geo: new THREE.BoxGeometry(0.26, 0.26, 0.24), color: SKINS[0], y: 0.88 },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.28), color: RED, y: 1.05 },
    { geo: new THREE.BoxGeometry(0.09, 0.09, 0.09), color: SNOW_BRIGHT, y: 1.13 },
  ];
  return staticMesh(parts);
}

function pineMesh() {
  const parts = [
    { geo: new THREE.CylinderGeometry(0.14, 0.2, 0.9, 8), color: WOOD_DARK, y: 0.45 },
    { geo: new THREE.ConeGeometry(1.5, 1.6, 8), color: PINE, y: 1.5 },
    { geo: new THREE.ConeGeometry(1.15, 1.4, 8), color: PINE, y: 2.5 },
    { geo: new THREE.ConeGeometry(0.8, 1.2, 8), color: SNOW_BRIGHT, y: 3.4 }, // snowy top
  ];
  return staticMesh(parts);
}

// =============================================================================
export function buildSkiResort(scene) {
  // ---- SNOWRIDGE VILLAGE ----------------------------------------------------
  buildLodge(scene, -2816, 150, 1.45);
  buildCabin(scene, -2770, 132, 2.2, 0x6b4a2f);
  buildCabin(scene, -2822, 122, -0.4, 0x5e4530);
  buildCabin(scene, -2836, 168, 1.2, 0x7a563a);
  buildCabin(scene, -2825.5, 198, 2.6, 0x6b4a2f);   // 2.5 m back from the summit line
  buildCocoaStand(scene, -2790, 158, -2.2);

  // carved SNOWRIDGE sign on two posts, facing the passing rail line
  {
    const x = -2780, z = 146, yaw = 0.64;
    const g = heightAt(x, z);
    const posts = staticMesh([
      { geo: new THREE.BoxGeometry(0.2, 2.8, 0.2), color: WOOD_DARK, x: -2.35, y: 1.4 },
      { geo: new THREE.BoxGeometry(0.2, 2.8, 0.2), color: WOOD_DARK, x: 2.35, y: 1.4 },
      { geo: new THREE.BoxGeometry(5.6, 0.16, 0.34), color: SNOW_BRIGHT, y: 2.92 }, // snow on top
    ]);
    posts.position.set(x, g, z);
    posts.rotation.y = yaw;
    scene.add(posts);
    const sign = carvedSign('SNOWRIDGE');
    sign.position.set(x, g + 2.1, z);
    sign.rotation.y = yaw;
    scene.add(sign);
  }

  // string lights: 4 poles around the plaza, sagging wires + warm bulbs
  {
    const poles = [[-2794, 138], [-2808, 136], [-2806, 166], [-2796, 166]];
    const tops = [];
    for (const [px, pz] of poles) {
      const g = heightAt(px, pz);
      const pole = staticMesh([
        { geo: new THREE.BoxGeometry(0.4, 0.25, 0.4), color: STONE_DARK, y: 0.12 },
        { geo: new THREE.CylinderGeometry(0.06, 0.09, 3.3, 8), color: WOOD_DARK, y: 1.75 },
        { geo: new THREE.BoxGeometry(0.16, 0.12, 0.16), color: STEEL_DARK, y: 3.42 },
      ]);
      pole.position.set(px, g, pz);
      scene.add(pole);
      tops.push([px, g + 3.4, pz]);
    }
    const wires = [], bulbs = [];
    const SAG = 1.3;
    for (let i = 0; i < tops.length; i++) {
      const a = tops[i], b = tops[(i + 1) % tops.length];
      let px = a[0], py = a[1], pz = a[2];
      for (let k = 1; k <= 3; k++) {
        const t = k / 3;
        const cx = a[0] + (b[0] - a[0]) * t;
        const cy = a[1] + (b[1] - a[1]) * t - SAG * t * (1 - t);
        const cz = a[2] + (b[2] - a[2]) * t;
        const o = alignZ(cx - px, cy - py, cz - pz);
        wires.push({ geo: new THREE.BoxGeometry(0.035, 0.035, o.len + 0.05), color: 0x26221d, x: (px + cx) / 2, y: (py + cy) / 2, z: (pz + cz) / 2, rx: o.rx, ry: o.ry });
        px = cx; py = cy; pz = cz;
      }
      for (let k = 0; k < 4; k++) {
        const t = 0.2 + k * 0.2;
        bulbs.push({ geo: new THREE.BoxGeometry(0.09, 0.13, 0.09), color: WARM, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t - SAG * t * (1 - t) - 0.1, z: a[2] + (b[2] - a[2]) * t });
      }
    }
    scene.add(staticMesh(wires));
    const bulbMesh = new THREE.Mesh(mergeParts(bulbs), GLOW_MAT);
    scene.add(bulbMesh);
  }

  // ---- ICE RINK (walkable) ----------------------------------------------------
  {
    const rx = -2796, rz = 132, ryaw = 0.4, ra = 9, rb = 6.5;
    const g = heightAt(rx, rz);
    const discGeo = new THREE.CircleGeometry(1, 22);
    discGeo.rotateX(-Math.PI / 2);
    const ice = new THREE.Mesh(discGeo, ICE_MAT);
    ice.scale.set(ra, 1, rb);
    ice.rotation.y = ryaw;
    ice.position.set(rx, g + 0.2, rz);
    ice.receiveShadow = true;
    scene.add(ice);
    // low wooden rail ring (step over it onto the ice)
    const railParts = [];
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const x0 = Math.sin(a0) * ra, z0 = Math.cos(a0) * rb;
      const x1 = Math.sin(a1) * ra, z1 = Math.cos(a1) * rb;
      railParts.push({ geo: new THREE.BoxGeometry(0.12, 0.62, 0.12), color: WOOD_DARK, x: x0, y: 0.31, z: z0 });
      const len = Math.hypot(x1 - x0, z1 - z0);
      railParts.push({ geo: new THREE.BoxGeometry(0.09, 0.1, len + 0.06), color: WOOD_LIGHT, x: (x0 + x1) / 2, y: 0.62, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0) });
    }
    const rail = staticMesh(railParts);
    rail.position.set(rx, g + 0.2, rz);
    rail.rotation.y = ryaw;
    scene.add(rail);
    addWalkable(rx, rz, ryaw, 8.6, 6.1, g + 0.22);
  }

  // ---- WORKING CHAIRLIFT ------------------------------------------------------
  // base near the village (shifted off the suggested spot to honor the 14m rail
  // clearance), climbing southwest to Snowridge Peak.
  const A = { x: -2756, z: 122 }, B = { x: -2944, z: 44 };
  const liftLen = Math.hypot(B.x - A.x, B.z - A.z);
  const ux = (B.x - A.x) / liftLen, uz = (B.z - A.z) / liftLen;
  const perpX = -uz, perpZ = ux;
  const liftYaw = Math.atan2(ux, uz);
  const OFF = 1.5;                     // lateral cable offset each side
  const NP = 5;
  const pylons = [];
  for (let i = 0; i < NP; i++) {
    const t = i / (NP - 1);
    const px = A.x + (B.x - A.x) * t, pz = A.z + (B.z - A.z) * t;
    const gy = heightAt(px, pz);
    pylons.push({ x: px, z: pz, gy, topY: gy + (i === 0 || i === NP - 1 ? 7 : 10.5) });
  }
  // raise pylon tops until the cable clears the slope everywhere (chairs hang 1.7m)
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < NP - 1; i++) {
      const a = pylons[i], b = pylons[i + 1];
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        const need = heightAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) + 3.4 - (a.topY + (b.topY - a.topY) * t);
        if (need > 0) { a.topY += need; b.topY += need; }
      }
    }
  }
  // lattice pylons
  for (const p of pylons) {
    const H = p.topY - p.gy;
    const ang = Math.atan(0.8 / H);
    const parts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      parts.push({ geo: new THREE.BoxGeometry(0.22, H + 0.6, 0.22), color: STEEL, x: sx * 0.9, y: H / 2, z: sz * 0.9, rz: sx * ang, rx: -sz * ang });
    for (const fy of [0.35, 0.7]) {
      const he = 1.3 - 0.8 * fy;
      parts.push({ geo: new THREE.BoxGeometry(he * 2 + 0.2, 0.12, 0.12), color: STEEL, y: H * fy, z: he });
      parts.push({ geo: new THREE.BoxGeometry(he * 2 + 0.2, 0.12, 0.12), color: STEEL, y: H * fy, z: -he });
      parts.push({ geo: new THREE.BoxGeometry(0.12, 0.12, he * 2 + 0.2), color: STEEL, y: H * fy, x: he });
      parts.push({ geo: new THREE.BoxGeometry(0.12, 0.12, he * 2 + 0.2), color: STEEL, y: H * fy, x: -he });
    }
    parts.push({ geo: new THREE.BoxGeometry(2.9, 0.35, 0.75), color: STEEL_DARK, y: H - 0.62 }); // crossarm
    parts.push({ geo: new THREE.BoxGeometry(0.28, 0.4, 1.15), color: STEEL_DARK, x: -OFF, y: H - 0.25 }); // sheaves
    parts.push({ geo: new THREE.BoxGeometry(0.28, 0.4, 1.15), color: STEEL_DARK, x: OFF, y: H - 0.25 });
    const mesh = staticMesh(parts);
    mesh.position.set(p.x, p.gy, p.z);
    mesh.rotation.y = liftYaw;
    scene.add(mesh);
    addBlocker(p.x, p.z, liftYaw, 1.5, 1.5, p.gy + 2);
  }
  // cable loop points: up the +perp side, around the peak, down the -perp side
  const pts = [];
  for (let i = 0; i < NP; i++)
    pts.push({ x: pylons[i].x + perpX * OFF, y: pylons[i].topY, z: pylons[i].z + perpZ * OFF });
  for (let i = NP - 1; i >= 0; i--)
    pts.push({ x: pylons[i].x - perpX * OFF, y: pylons[i].topY, z: pylons[i].z - perpZ * OFF });
  const segs = [];
  const cableParts = [];
  let loopLen = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const o = alignZ(dx, dy, dz);
    segs.push({ x: a.x, y: a.y, z: a.z, dx, dy, dz, len: o.len, c0: loopLen, yaw: Math.atan2(dx, dz) });
    cableParts.push({ geo: new THREE.BoxGeometry(0.055, 0.055, o.len + 0.05), color: 0x33363b, x: a.x + dx / 2, y: a.y + dy / 2, z: a.z + dz / 2, rx: o.rx, ry: o.ry });
    loopLen += o.len;
  }
  const cableMesh = staticMesh(cableParts);
  cableMesh.castShadow = false;
  scene.add(cableMesh);
  // bullwheels at the two terminals (they spin in update)
  const wheels = [];
  for (const i of [0, NP - 1]) {
    const w = staticMesh([{ geo: new THREE.CylinderGeometry(OFF + 0.08, OFF + 0.08, 0.16, 14), color: STEEL_DARK }]);
    w.position.set(pylons[i].x, pylons[i].topY, pylons[i].z);
    scene.add(w);
    wheels.push(w);
  }
  // loading decks at base and peak
  for (const i of [0, NP - 1]) {
    const p = pylons[i];
    const deck = staticMesh([
      { geo: new THREE.BoxGeometry(5.2, 0.55, 5.2), color: 0x9a7148, y: 0.28 },
      { geo: new THREE.BoxGeometry(0.16, 3.4, 0.16), color: WOOD_DARK, x: -2.4, y: 1.7, z: -2.4 },
      { geo: new THREE.BoxGeometry(0.16, 3.4, 0.16), color: WOOD_DARK, x: 2.4, y: 1.7, z: -2.4 },
      { geo: new THREE.BoxGeometry(0.16, 3.4, 0.16), color: WOOD_DARK, x: -2.4, y: 1.7, z: 2.4 },
      { geo: new THREE.BoxGeometry(0.16, 3.4, 0.16), color: WOOD_DARK, x: 2.4, y: 1.7, z: 2.4 },
      { geo: new THREE.BoxGeometry(5.7, 0.2, 5.7), color: SNOW, y: 3.5 },
    ]);
    deck.position.set(p.x, p.gy, p.z);
    deck.rotation.y = liftYaw;
    scene.add(deck);
    addWalkable(p.x, p.z, liftYaw, 2.6, 2.6, p.gy + 0.56);
  }
  // 6 moving chairs sharing one geometry
  const chairGeo = mergeParts([
    { geo: new THREE.BoxGeometry(0.09, 0.6, 0.09), color: STEEL_DARK, y: -0.3 },
    { geo: new THREE.BoxGeometry(0.09, 1.1, 0.09), color: STEEL_DARK, y: -1.05, z: -0.16, rx: 0.15 },
    { geo: new THREE.BoxGeometry(1.5, 0.12, 0.6), color: RED, y: -1.62, z: 0.1 },
    { geo: new THREE.BoxGeometry(1.5, 0.7, 0.1), color: RED, y: -1.32, z: -0.23 },
    { geo: new THREE.BoxGeometry(1.5, 0.07, 0.07), color: STEEL_DARK, y: -1.05, z: 0.38 },
    { geo: new THREE.BoxGeometry(0.07, 0.07, 0.5), color: STEEL_DARK, x: -0.72, y: -1.05, z: 0.13 },
    { geo: new THREE.BoxGeometry(0.07, 0.07, 0.5), color: STEEL_DARK, x: 0.72, y: -1.05, z: 0.13 },
  ]);
  const chairs = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(chairGeo, PART_MAT);
    m.castShadow = true;
    scene.add(m);
    chairs.push({ mesh: m, s: (i / 6) * loopLen });
  }
  const LIFT_SPEED = 3.4;
  const _cp = { x: 0, y: 0, z: 0, yaw: 0 };
  function cablePos(s, out) {
    let i = 0;
    while (i < segs.length - 1 && s >= segs[i].c0 + segs[i].len) i++;
    const sg = segs[i];
    const t = clamp((s - sg.c0) / sg.len, 0, 1);
    out.x = sg.x + sg.dx * t;
    out.y = sg.y + sg.dy * t;
    out.z = sg.z + sg.dz * t;
    let yaw = sg.yaw;
    if (t > 0.8) yaw += shortestAngle(yaw, segs[(i + 1) % segs.length].yaw) * (t - 0.8) / 0.2 * 0.5;
    out.yaw = yaw;
  }

  // ---- SKIERS, SNOWMEN, SLED KID -----------------------------------------------
  const skiers = [
    [-2814, 86, 1.35, 0xe05a4e, 0x3a4a6b, 0xf2b034, 0x21c1e8, SKINS[0]],
    [-2838, 110, 0.9, 0x4e9fdd, 0x2e5d3e, RED, 0xf2e63a, SKINS[1]],
    [-2872, 60, 1.6, 0xf2b034, 0x4d4d4d, 0x4e9fdd, RED, SKINS[2]],
    [-2890, 84, 1.1, 0x67bb4d, 0x5b4632, 0xe78ac3, 0xff8c42, SKINS[0]],
    [-2926, 36, 1.45, 0xe78ac3, 0x3a4a6b, SNOW_BRIGHT, 0x67bb4d, SKINS[1]],
  ];
  for (const [sx, sz, syaw, shirt, pants, cap, ski, skin] of skiers) {
    const m = skierMesh(shirt, pants, cap, ski, skin);
    m.position.set(sx, heightAt(sx, sz), sz);
    m.rotation.y = syaw;
    scene.add(m);
  }
  const sm1 = snowmanMesh(RED);
  sm1.position.set(-2810, heightAt(-2810, 174), 174);
  sm1.rotation.y = 2.3;
  scene.add(sm1);
  const sm2 = snowmanMesh(0x3e5d8a);
  sm2.position.set(-2806, heightAt(-2806, 126), 126);
  sm2.rotation.y = -0.6;
  scene.add(sm2);
  const sled = sledKidMesh();
  sled.position.set(-2830, heightAt(-2830, 184), 184);
  sled.rotation.y = 1.9;
  scene.add(sled);

  // ---- snowy pines & soft snow mounds -------------------------------------------
  for (const [tx, tz] of [[-2836, 144], [-2812, 186], [-2840, 128], [-2940, 60]]) {
    const t = pineMesh();
    t.position.set(tx, heightAt(tx, tz), tz);
    t.rotation.y = (tx * 0.7 + tz) % 3;
    scene.add(t);
  }
  {
    const moundParts = [];
    for (const [mx, mz, mr] of [[-2788, 142, 2.4], [-2808, 158, 2.0], [-2826, 140, 2.8], [-2800, 176, 2.2],
                                [-2820, 96, 3.2], [-2856, 78, 3.6], [-2884, 98, 3.0], [-2902, 52, 3.4]]) {
      moundParts.push({ geo: domeGeo(mr, 10), color: SNOW_BRIGHT, x: mx, y: heightAt(mx, mz) + 0.03, z: mz, sy: 0.14 });
    }
    const mounds = staticMesh(moundParts);
    mounds.castShadow = false;
    scene.add(mounds);
  }

  // ---- SNOWRIDGE PEAK marker (secret spot) --------------------------------------
  {
    const px = -2954, pz = 36;
    const g = heightAt(px, pz);
    const peak = staticMesh([
      { geo: domeGeo(0.6, 10), color: STONE, x: -0.5, y: 0.02 },            // cairn
      { geo: domeGeo(0.42, 10), color: STONE_DARK, x: -0.2, y: 0.02, z: 0.5 },
      { geo: domeGeo(0.3, 10), color: STONE, x: 0.3, y: 0.02, z: 0.1 },
      { geo: new THREE.CylinderGeometry(0.05, 0.06, 3.8, 8), color: STEEL_DARK, y: 1.9 },
      { geo: new THREE.BoxGeometry(1.05, 0.6, 0.05), color: RED, x: 0.55, y: 3.4 }, // flag
      // little lookout bench facing the valley
      { geo: new THREE.BoxGeometry(1.6, 0.12, 0.45), color: WOOD_LIGHT, x: 2.4, y: 0.55 },
      { geo: new THREE.BoxGeometry(1.6, 0.5, 0.1), color: WOOD_LIGHT, x: 2.4, y: 0.9, z: -0.22 },
      { geo: new THREE.BoxGeometry(0.12, 0.55, 0.4), color: WOOD_DARK, x: 1.75, y: 0.28 },
      { geo: new THREE.BoxGeometry(0.12, 0.55, 0.4), color: WOOD_DARK, x: 3.05, y: 0.28 },
    ]);
    peak.position.set(px, g, pz);
    peak.rotation.y = liftYaw + Math.PI / 2;
    scene.add(peak);
  }

  // ---- animation -----------------------------------------------------------------
  let time = 0;
  function update(dt) {
    time += dt;
    for (let i = 0; i < chairs.length; i++) {
      const ch = chairs[i];
      ch.s = wrap(ch.s + dt * LIFT_SPEED, loopLen);
      cablePos(ch.s, _cp);
      ch.mesh.position.set(_cp.x, _cp.y - 0.04, _cp.z);
      ch.mesh.rotation.y = _cp.yaw;
      ch.mesh.rotation.z = Math.sin(time * 1.6 + i * 1.7) * 0.05;
    }
    wheels[0].rotation.y += dt * 1.8;
    wheels[1].rotation.y -= dt * 1.8;
  }

  return {
    places: [
      { name: 'Snowridge Village', x: -2780, z: 170, kind: 'town' },
      { name: 'Snowridge Peak', x: -2950, z: 40, kind: 'secret' },
    ],
    update,
  };
}
