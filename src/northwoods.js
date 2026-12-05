// northwoods.js — the piney lake country north of the river: two mirror lakes
// with a fishing dock and a bobbing red rowboat, the Pinewood logging camp
// (log bunkhouses, a tall A-frame log crane with a swinging log, log stacks,
// axe stumps and a glowing campfire), the open-sided sawmill with its spinning
// silver blade, log pond and lumber yard — plus elk statues and beached canoes.
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo } from './shapes.js';
import { LAKES } from './route.js';

// --- palette -----------------------------------------------------------------
const LOG_A = 0x7a5230;
const LOG_B = 0x6b4527;
const WOOD = 0x6b4f2e;
const WOOD_DARK = 0x4a3526;
const PLANK_A = 0xc8a062;
const PLANK_B = 0xa9824c;
const DOOR = 0x3e2d1c;
const ROOF_CAMP = 0x4f3a28;
const ROOF_MILL = 0x76564a;
const STEEL = 0xc9ced4;
const STEEL_DARK = 0x55595e;

// shared materials — created ONCE at module level, never in loops
const WATER_MAT = makeWaterMaterial({ color: 0x1b4e60, opacity: 0.92 });   // cold northern lake
const GLOW_MAT = new THREE.MeshLambertMaterial({ color: 0xffb347, emissive: 0xd96716, flatShading: true });
const GLOW_GEO = new THREE.BoxGeometry(0.55, 0.46, 0.55);

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// rotate a local (ox, oz) offset by yaw around (cx, cz) — matches the
// addBlocker/addWalkable zone convention in world.js
function place(cx, cz, yaw, ox, oz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + ox * c + oz * s, cz - ox * s + oz * c];
}

// --- little log cabin: stacked-cylinder walls, gable roof, door on local +z --
function cabin(parts, cx, cz, yaw, w, d, courses, roofCol) {
  const gy = heightAt(cx, cz);
  const P = (ox, oz) => place(cx, cz, yaw, ox, oz);
  for (let k = 0; k < courses; k++) {
    const y = gy + 0.24 + k * 0.4;
    for (const zz of [-d / 2, d / 2]) {
      const [x, z] = P(0, zz);
      parts.push({ geo: new THREE.CylinderGeometry(0.21, 0.21, w + 0.5, 7), color: k % 2 ? LOG_B : LOG_A, x, y, z, ry: yaw, rz: Math.PI / 2 });
    }
    for (const xx of [-w / 2, w / 2]) {
      const [x, z] = P(xx, 0);
      parts.push({ geo: new THREE.CylinderGeometry(0.21, 0.21, d + 0.5, 7), color: k % 2 ? LOG_A : LOG_B, x, y: y + 0.2, z, ry: yaw + Math.PI / 2, rz: Math.PI / 2 });
    }
  }
  const wallTop = gy + 0.24 + courses * 0.4;
  // gable roof, ridge running along local x
  parts.push({ geo: taperBoxGeo(w + 1.6, d + 1.8, w + 1.6, 0.4, 1.5), color: roofCol, x: cx, y: wallTop + 0.75, z: cz, ry: yaw });
  // door + windows on the local +z face
  const [dx, dz] = P(0, d / 2 + 0.18);
  parts.push({ geo: new THREE.BoxGeometry(1.0, 1.7, 0.14), color: DOOR, x: dx, y: gy + 0.95, z: dz, ry: yaw });
  for (const sgn of [-1, 1]) {
    const [wx, wz] = P(sgn * w / 4 + sgn * 0.2, d / 2 + 0.14);
    parts.push({ geo: new THREE.BoxGeometry(0.6, 0.6, 0.1), color: 0xead9a8, x: wx, y: gy + 1.5, z: wz, ry: yaw });
  }
  // walls block walking; the doorway gap stays open
  addBlocker(...P(0, -d / 2), yaw, w / 2 + 0.2, 0.35, wallTop);
  addBlocker(...P(-w / 2, 0), yaw, 0.35, d / 2 + 0.2, wallTop);
  addBlocker(...P(w / 2, 0), yaw, 0.35, d / 2 + 0.2, wallTop);
  const seg = (w - 1.2) / 2;
  addBlocker(...P(-(0.6 + seg / 2), d / 2), yaw, seg / 2, 0.35, wallTop);
  addBlocker(...P(0.6 + seg / 2, d / 2), yaw, seg / 2, 0.35, wallTop);
  return { gy, wallTop };
}

// --- pyramid of big logs ------------------------------------------------------
function logStack(parts, cx, cz, yaw, len) {
  const gy = heightAt(cx, cz);
  const rng = mulberry32((cx * 31 + cz * 7) | 0);
  for (let r = 0; r < 3; r++) {
    const count = 4 - r;
    for (let i = 0; i < count; i++) {
      const oz = (i - (count - 1) / 2) * 0.64;
      const [x, z] = place(cx, cz, yaw, (rng() - 0.5) * 0.4, oz);
      parts.push({ geo: new THREE.CylinderGeometry(0.3, 0.3, len, 8), color: r % 2 ? LOG_B : LOG_A, x, y: gy + 0.32 + r * 0.54, z, ry: yaw, rz: Math.PI / 2 });
    }
  }
  addBlocker(cx, cz, yaw, len / 2, 1.4, gy + 1.8);
}

// --- alternating-layer lumber pile ---------------------------------------------
function lumberStack(parts, cx, cz, yaw, layers) {
  const gy = heightAt(cx, cz);
  for (let k = 0; k < layers; k++) {
    const along = k % 2 === 0;
    parts.push({
      geo: new THREE.BoxGeometry(along ? 3.4 : 2.1, 0.24, along ? 1.9 : 3.2),
      color: k % 2 ? PLANK_B : PLANK_A,
      x: cx, y: gy + 0.14 + k * 0.26, z: cz, ry: yaw,
    });
  }
  addBlocker(cx, cz, yaw, 1.8, 1.7, gy + 0.2 + layers * 0.26);
}

// --- axe buried in a chopping stump --------------------------------------------
function axeStump(parts, cx, cz, ry) {
  const gy = heightAt(cx, cz);
  parts.push(
    { geo: new THREE.CylinderGeometry(0.34, 0.42, 0.55, 9), color: LOG_A, x: cx, y: gy + 0.27, z: cz },
    { geo: new THREE.CylinderGeometry(0.34, 0.34, 0.05, 9), color: 0xc9a36a, x: cx, y: gy + 0.56, z: cz },
    { geo: new THREE.BoxGeometry(0.07, 1.1, 0.07), color: PLANK_A, x: cx + 0.26, y: gy + 1.0, z: cz, ry, rz: -0.5 },
    { geo: new THREE.BoxGeometry(0.34, 0.2, 0.09), color: 0x8a8f96, x: cx + 0.02, y: gy + 0.62, z: cz, ry, rz: -0.5 },
  );
}

// --- boxy elk / deer statue (antler twigs optional) -----------------------------
function deer(parts, cx, cz, yaw, s, antlers) {
  const gy = heightAt(cx, cz);
  const add = (geo, color, ox, y, oz, ry = 0, rz = 0) => {
    const [x, z] = place(cx, cz, yaw, ox * s, oz * s);
    parts.push({ geo, color, x, y: gy + y * s, z, ry: yaw + ry, rz });
  };
  const B = 0x6f4a2c, D = 0x553820, A = 0xd9c39a;
  add(new THREE.BoxGeometry(1.7 * s, 0.85 * s, 0.7 * s), B, 0, 1.25, 0);
  for (const [lx, lz] of [[0.62, 0.24], [0.62, -0.24], [-0.62, 0.24], [-0.62, -0.24]]) {
    add(new THREE.BoxGeometry(0.16 * s, 0.95 * s, 0.16 * s), D, lx, 0.45, lz);
  }
  add(new THREE.BoxGeometry(0.3 * s, 0.95 * s, 0.3 * s), B, 0.85, 1.85, 0, 0, -0.45);  // neck
  add(new THREE.BoxGeometry(0.62 * s, 0.4 * s, 0.36 * s), B, 1.18, 2.3, 0);            // head
  add(new THREE.BoxGeometry(0.28 * s, 0.22 * s, 0.24 * s), D, 1.5, 2.22, 0);           // snout
  add(new THREE.BoxGeometry(0.05 * s, 0.3 * s, 0.16 * s), B, 1.05, 2.55, 0.18, 0, 0.4);
  add(new THREE.BoxGeometry(0.05 * s, 0.3 * s, 0.16 * s), B, 1.05, 2.55, -0.18, 0, 0.4);
  add(new THREE.BoxGeometry(0.14 * s, 0.3 * s, 0.14 * s), D, -0.92, 1.5, 0, 0, 0.5);   // tail
  if (antlers) {
    for (const sgn of [1, -1]) {
      add(new THREE.BoxGeometry(0.06 * s, 0.72 * s, 0.06 * s), A, 1.0, 2.85, 0.18 * sgn, 0, 0.55);
      add(new THREE.BoxGeometry(0.05 * s, 0.4 * s, 0.05 * s), A, 1.14, 3.05, 0.26 * sgn, 0, -0.5);
      add(new THREE.BoxGeometry(0.05 * s, 0.34 * s, 0.05 * s), A, 0.88, 3.05, 0.2 * sgn, 0, 1.0);
    }
  }
}

// --- canoe pulled up on the shore -----------------------------------------------
function canoe(parts, cx, cz, yaw, color) {
  const gy = heightAt(cx, cz);
  parts.push(
    { geo: taperBoxGeo(0.55, 2.6, 1.0, 3.9, 0.55), color, x: cx, y: gy + 0.28, z: cz, ry: yaw, rz: 0.06 },
    { geo: new THREE.BoxGeometry(0.72, 0.1, 3.0), color: DOOR, x: cx, y: gy + 0.52, z: cz, ry: yaw, rz: 0.06 },
    { geo: new THREE.BoxGeometry(0.85, 0.08, 0.28), color: PLANK_A, x: cx, y: gy + 0.58, z: cz, ry: yaw, rz: 0.06 },
  );
}

// --- name sign on two posts (CanvasTexture, used sparingly) ---------------------
function nameSign(scene, x, z, yaw, text) {
  const gy = heightAt(x, z);
  const canvas = document.createElement('canvas');
  canvas.width = 384; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b4f2e'; ctx.fillRect(0, 0, 384, 96);
  ctx.strokeStyle = '#3e2d1c'; ctx.lineWidth = 6; ctx.strokeRect(5, 5, 374, 86);
  ctx.fillStyle = '#ffe9b0';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = 44;
  ctx.font = 'bold 44px Georgia, serif';
  while (size > 18 && ctx.measureText(text).width > 340) {
    size -= 2;
    ctx.font = `bold ${size}px Georgia, serif`;
  }
  ctx.fillText(text, 192, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: WOOD_DARK });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.12), [side, side, side, side, face, face]);
  board.position.set(x, gy + 2.5, z);
  board.rotation.y = yaw;
  board.castShadow = true;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const posts = staticMesh([
    { geo: new THREE.BoxGeometry(0.16, 2.9, 0.16), color: WOOD_DARK, x: x + c * 1.4, y: gy + 1.45, z: z - s * 1.4 },
    { geo: new THREE.BoxGeometry(0.16, 2.9, 0.16), color: WOOD_DARK, x: x - c * 1.4, y: gy + 1.45, z: z + s * 1.4 },
  ]);
  scene.add(board, posts);
}

// --- lakes: water discs, the dock, the rowboat, canoes ---------------------------
function buildLakes(scene) {
  for (const lk of LAKES) {
    const water = new THREE.Mesh(new THREE.CircleGeometry(lk.r - 1, 16), WATER_MAT);
    water.rotation.x = -Math.PI / 2;
    water.position.set(lk.x, lk.waterY, lk.z);
    water.receiveShadow = true;
    scene.add(water);
  }
  const parts = [];
  const lk = LAKES[0];
  // wooden dock on the south shore, reaching out over the water
  const dxc = lk.x, dzc = lk.z + 70;         // center: (60, -950)
  const deckY = lk.waterY + 0.7;
  parts.push(
    { geo: new THREE.BoxGeometry(2.6, 0.16, 20.5), color: PLANK_A, x: dxc, y: deckY - 0.08, z: dzc },
    { geo: new THREE.BoxGeometry(0.22, 0.22, 20.5), color: WOOD_DARK, x: dxc - 1.15, y: deckY - 0.26, z: dzc },
    { geo: new THREE.BoxGeometry(0.22, 0.22, 20.5), color: WOOD_DARK, x: dxc + 1.15, y: deckY - 0.26, z: dzc },
  );
  for (const oz of [-9.6, -4.8, 0.5, 5.8]) {
    for (const sgn of [-1, 1]) {
      parts.push({ geo: new THREE.CylinderGeometry(0.14, 0.16, 3.4, 7), color: WOOD_DARK, x: dxc + sgn * 1.1, y: deckY - 1.55, z: dzc + oz });
    }
  }
  // bollard posts at the lake end
  parts.push(
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 1.0, 7), color: WOOD, x: dxc - 1.1, y: deckY + 0.4, z: dzc - 10 },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 1.0, 7), color: WOOD, x: dxc + 1.1, y: deckY + 0.4, z: dzc - 10 },
  );
  addWalkable(dxc, dzc, 0, 1.3, 10.25, deckY);
  // canoes beached around the shores
  canoe(parts, 148, -1062, 2.3, 0x2e7d4f);
  canoe(parts, -15, -955, -0.9, 0xd9a13b);
  canoe(parts, -565, -1040, 0.7, 0x4a6fa5);
  scene.add(staticMesh(parts));
  // the red rowboat — bobs gently in update(dt)
  const boat = new THREE.Mesh(mergeParts([
    { geo: taperBoxGeo(1.1, 2.9, 1.5, 3.7, 0.62), color: 0xb73227, y: 0.31 },
    { geo: new THREE.BoxGeometry(1.05, 0.1, 2.55), color: 0x7e2018, y: 0.56 },
    { geo: new THREE.BoxGeometry(1.25, 0.09, 0.3), color: PLANK_A, y: 0.66, z: -0.5 },
    { geo: new THREE.BoxGeometry(1.25, 0.09, 0.3), color: PLANK_A, y: 0.66, z: 0.55 },
    { geo: new THREE.BoxGeometry(0.06, 0.06, 2.4), color: 0xc9a36a, x: 0.4, y: 0.72, ry: 0.35 },
  ]), PART_MAT);
  boat.position.set(66.5, lk.waterY - 0.18, -963.5);
  boat.rotation.y = 0.7;
  boat.castShadow = true;
  scene.add(boat);
  return boat;
}

// --- Pinewood logging camp (pad [-130,-1300], rail stays >= 14m away) ------------
function buildCamp(scene) {
  const parts = [];
  const FIRE = [-118, -1335];
  const faceFire = (cx, cz) => Math.atan2(FIRE[0] - cx, FIRE[1] - cz);
  // three log bunkhouses + cook shack, doors facing the campfire
  cabin(parts, -100, -1330, faceFire(-100, -1330), 5.4, 4.2, 7, ROOF_CAMP);
  cabin(parts, -138, -1348, faceFire(-138, -1348), 5.4, 4.2, 7, ROOF_CAMP);
  cabin(parts, -72, -1352, faceFire(-72, -1352), 4.8, 3.8, 7, ROOF_CAMP);
  const cook = cabin(parts, -168, -1352, faceFire(-168, -1352), 4.6, 3.6, 6, 0x6e4434);
  // cook shack stovepipe
  const [px, pz] = place(-168, -1352, faceFire(-168, -1352), 1.1, 0.5);
  parts.push(
    { geo: new THREE.CylinderGeometry(0.14, 0.14, 1.7, 8), color: 0x3a3a3e, x: px, y: cook.wallTop + 1.5, z: pz },
    { geo: new THREE.CylinderGeometry(0.26, 0.26, 0.08, 8), color: 0x2b2b2e, x: px, y: cook.wallTop + 2.4, z: pz },
  );
  // campfire ring: stones, charred logs, orange glow box, two log benches
  const fg = heightAt(FIRE[0], FIRE[1]);
  const rng = mulberry32(4242);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push({ geo: new THREE.BoxGeometry(0.42, 0.3, 0.34), color: i % 2 ? 0x8d8578 : 0x736b5e, x: FIRE[0] + Math.cos(a) * 1.0, y: fg + 0.13, z: FIRE[1] + Math.sin(a) * 1.0, ry: a + rng() });
  }
  parts.push(
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 1.5, 6), color: 0x2e2622, x: FIRE[0], y: fg + 0.18, z: FIRE[1], ry: 0.5, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 1.5, 6), color: 0x3a2f28, x: FIRE[0], y: fg + 0.3, z: FIRE[1], ry: 2.1, rz: Math.PI / 2 },
  );
  for (const a of [2.5, 5.3]) {
    const bx = FIRE[0] + Math.cos(a) * 2.4, bz = FIRE[1] + Math.sin(a) * 2.4;
    parts.push({ geo: new THREE.CylinderGeometry(0.24, 0.24, 2.2, 8), color: LOG_B, x: bx, y: heightAt(bx, bz) + 0.36, z: bz, ry: -a + Math.PI / 2, rz: Math.PI / 2 });
  }
  const glow = new THREE.Mesh(GLOW_GEO, GLOW_MAT);
  glow.position.set(FIRE[0], fg + 0.34, FIRE[1]);
  glow.castShadow = true;
  scene.add(glow);
  // big log stacks + axe stumps
  logStack(parts, -155, -1330, 0.6, 6);
  logStack(parts, -190, -1336, 1.0, 5);   // 4 m back from yard track 7
  axeStump(parts, -120, -1318, 0.4);
  axeStump(parts, -95, -1342, 2.2);
  // tall A-frame log crane, boom reaching toward the rail side (still 37m clear)
  const cgx = -60, cgz = -1310;
  const cg = heightAt(cgx, cgz);
  const top = cg + 10.2;
  parts.push(
    { geo: new THREE.CylinderGeometry(0.17, 0.22, 10.6, 8), color: WOOD_DARK, x: cgx - 1.3, y: cg + 5.1, z: cgz, rz: 0.25 },
    { geo: new THREE.CylinderGeometry(0.17, 0.22, 10.6, 8), color: WOOD_DARK, x: cgx + 1.3, y: cg + 5.1, z: cgz, rz: -0.25 },
    { geo: new THREE.CylinderGeometry(0.15, 0.2, 10.9, 8), color: WOOD_DARK, x: cgx, y: cg + 5.05, z: cgz - 1.7, rx: 0.32 },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 3.6, 6), color: WOOD, x: cgx, y: cg + 3.4, z: cgz, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.09, 0.09, 2.2, 6), color: WOOD, x: cgx, y: cg + 7.2, z: cgz, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.14, 0.14, 8.4, 8), color: WOOD, x: cgx, y: top - 0.87, z: cgz + 4.1, rx: 1.78 },
    { geo: new THREE.CylinderGeometry(0.3, 0.34, 1.0, 8), color: STEEL_DARK, x: cgx, y: cg + 0.7, z: cgz - 1.2, rz: Math.PI / 2 },
  );
  scene.add(staticMesh(parts));
  // the hanging log on its thin cable — swings gently in update(dt)
  const swing = new THREE.Mesh(mergeParts([
    { geo: new THREE.CylinderGeometry(0.16, 0.16, 0.3, 8), color: STEEL_DARK, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.035, 0.035, 4.6, 5), color: 0x26262a, y: -2.3 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 3.8, 8), color: LOG_A, y: -4.75, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.33, 0.33, 0.24, 8), color: 0x6e6e74, y: -4.75 },
  ]), PART_MAT);
  swing.position.set(cgx, cg + 8.47, cgz + 8.2);
  swing.castShadow = true;
  scene.add(swing);
  nameSign(scene, -104, -1316, Math.atan2(-12, 30), 'PINEWOOD CAMP');
  return swing;
}

// --- the sawmill (pad [-820,-1140], shed sits 26m west of the rail) ---------------
function buildMill(scene) {
  const parts = [];
  const cx = -848, cz = -1150, yaw = -0.4636;   // shed parallels the rail
  const gy = heightAt(cx, cz);
  const P = (ox, oz) => place(cx, cz, yaw, ox, oz);
  // raised plank floor + six posts + big gable roof, open sides
  parts.push({ geo: new THREE.BoxGeometry(9, 0.36, 14), color: 0x8f7350, x: cx, y: gy + 0.18, z: cz, ry: yaw });
  for (const [ox, oz] of [[-4.2, -6.6], [4.2, -6.6], [-4.2, 0], [4.2, 0], [-4.2, 6.6], [4.2, 6.6]]) {
    const [x, z] = P(ox, oz);
    parts.push({ geo: new THREE.BoxGeometry(0.34, 4.6, 0.34), color: WOOD_DARK, x, y: gy + 2.3, z, ry: yaw });
  }
  parts.push({ geo: taperBoxGeo(10.6, 15.6, 0.5, 15.6, 2.2), color: ROOF_MILL, x: cx, y: gy + 5.7, z: cz, ry: yaw });
  // one plank back wall (west, away from the rail)
  const [wbx, wbz] = P(-4.3, 0);
  parts.push({ geo: new THREE.BoxGeometry(0.18, 3.2, 13.6), color: PLANK_B, x: wbx, y: gy + 1.96, z: wbz, ry: yaw });
  addBlocker(wbx, wbz, yaw, 0.3, 6.8, gy + 3.5);
  // saw table with a half-cut log feeding into the blade
  const [tbx, tbz] = P(1.0, 0);
  parts.push({ geo: new THREE.BoxGeometry(1.6, 1.0, 10), color: WOOD, x: tbx, y: gy + 0.86, z: tbz, ry: yaw });
  addBlocker(tbx, tbz, yaw, 0.9, 5.1, gy + 1.5);
  const [lgx, lgz] = P(1.0, -2.2);
  parts.push({ geo: new THREE.CylinderGeometry(0.32, 0.32, 5.2, 8), color: LOG_A, x: lgx, y: gy + 1.68, z: lgz, ry: yaw + Math.PI / 2, rz: Math.PI / 2 });
  // stepped log ramp from the pond up to the table end
  for (let i = 0; i < 3; i++) {
    const [rx, rz] = P(2.2 - i * 0.2, 19 - i * 2.5);
    parts.push({ geo: new THREE.CylinderGeometry(0.26, 0.26, 3.4, 8), color: i % 2 ? LOG_B : LOG_A, x: rx, y: heightAt(rx, rz) + 0.35 + i * 0.5, z: rz, ry: yaw, rz: Math.PI / 2 });
  }
  // log pond: small brown-green water disc with floating logs (merged, opaque)
  const pondX = -858, pondZ = -1118;
  const pondY = heightAt(pondX, pondZ) + 0.08;
  parts.push({ geo: new THREE.CircleGeometry(8, 14), color: 0x5d6e44, x: pondX, y: pondY, z: pondZ, rx: -Math.PI / 2 });
  const rng = mulberry32(9090);
  for (let i = 0; i < 4; i++) {
    const a = rng() * Math.PI * 2, r = 1.5 + rng() * 3.5;
    parts.push({ geo: new THREE.CylinderGeometry(0.26, 0.26, 3.2 + rng() * 1.6, 8), color: i % 2 ? LOG_B : LOG_A, x: pondX + Math.cos(a) * r, y: pondY + 0.16, z: pondZ + Math.sin(a) * r, ry: rng() * Math.PI, rz: Math.PI / 2 });
  }
  // lumber stacks + sawdust pile (tan cones)
  lumberStack(parts, -852, -1178, yaw, 6);
  lumberStack(parts, -841, -1185, yaw + 0.5, 4);
  const sdg = heightAt(-866, -1142);
  parts.push(
    { geo: new THREE.ConeGeometry(2.6, 2.3, 10), color: 0xd9b36c, x: -866, y: sdg + 1.1, z: -1142 },
    { geo: new THREE.ConeGeometry(1.4, 1.2, 9), color: 0xe2c485, x: -863, y: heightAt(-863, -1145) + 0.55, z: -1145 },
  );
  scene.add(staticMesh(parts));
  // the big circular saw blade — silver disc with hinted teeth, spins in update(dt)
  const bladeParts = [
    { geo: new THREE.CylinderGeometry(1.15, 1.15, 0.07, 14), color: STEEL, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.16, 8), color: STEEL_DARK, rz: Math.PI / 2 },
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    bladeParts.push({ geo: new THREE.BoxGeometry(0.09, 0.2, 0.16), color: 0x9aa0a8, y: Math.cos(a) * 1.2, z: Math.sin(a) * 1.2, rx: a });
  }
  const blade = new THREE.Mesh(mergeParts(bladeParts), PART_MAT);
  blade.castShadow = true;
  const pivot = new THREE.Group();
  const [bx, bz] = P(1.0, 0.9);
  pivot.position.set(bx, gy + 1.95, bz);
  pivot.rotation.y = yaw;
  pivot.add(blade);
  scene.add(pivot);
  nameSign(scene, -841.1, -1156.1, yaw + Math.PI / 2, 'THE SAWMILL');
  return blade;
}

// --- wildlife statues among the pines ---------------------------------------------
function buildWildlife(scene) {
  const parts = [];
  deer(parts, -270, -1062, 0.8, 1.25, true);   // bull elk between the lakes
  deer(parts, 5, -1125, -2.2, 1.15, true);     // elk near the camp line
  deer(parts, -455, -990, 2.4, 0.85, false);   // little doe by the second lake
  scene.add(staticMesh(parts));
}

// --- entry --------------------------------------------------------------------------
export function buildNorthwoods(scene) {
  const boat = buildLakes(scene);
  const swing = buildCamp(scene);
  const blade = buildMill(scene);
  buildWildlife(scene);
  const boatY = LAKES[0].waterY - 0.18;
  let t = 0;
  return {
    places: [
      { name: 'Pinewood Logging Camp', x: -130, z: -1300, kind: 'town' },
      { name: 'Mirror Lake', x: 60, z: -1020, kind: 'secret' },
      { name: 'The Sawmill', x: -820, z: -1140, kind: 'town' },
    ],
    update(dt) {
      t += dt;
      boat.position.y = boatY + Math.sin(t * 1.1) * 0.06;
      boat.rotation.z = Math.sin(t * 0.8 + 1.3) * 0.04;
      boat.rotation.x = Math.sin(t * 0.6) * 0.03;
      swing.rotation.z = Math.sin(t * 0.7) * 0.075;
      swing.rotation.x = Math.sin(t * 0.47 + 0.9) * 0.05;
      blade.rotation.x += dt * 6;
    },
  };
}
