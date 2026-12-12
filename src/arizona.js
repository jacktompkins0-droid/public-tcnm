// arizona.js — Grand Canyon Country, the fourth state of the TCNM country, out
// in the far southwest. The Colorado River winding at the bottom of the gorge;
// the rim overlook at Grand Canyon Village (a stone wall, coin-op binoculars and
// wind-bent pinyon pines); and the Route 66 town of Blue Team (water tower, a
// gas station with two pumps, the Route 66 shield and a welcome arch). A hawk
// rides the thermals over the chasm. Everything keys off route.js coordinates.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { taperBoxGeo } from './shapes.js';

// --- palette -----------------------------------------------------------------
const ADOBE = 0xcf9a63;
const ADOBE_D = 0xa66b3a;
const ROCK = 0x9c6b46;
const ROCK_D = 0x744a30;
const TIMBER = 0x6b4f2e;
const TIMBER_D = 0x4a3526;
const STEEL = 0x9aa0a8;
const STEEL_D = 0x55595e;
const PINE = 0x35602f;
const ROCK_HI = 0xb98a5e;  // sunlit upper strata band
const SNOW = 0xeef4fb;     // bright snow cap
const SNOW_D = 0xd7e3ef;   // shaded snow

const RIVER_MAT = new THREE.MeshLambertMaterial({ color: 0x3f86b5, transparent: true, opacity: 0.86 });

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

// --- canvas name sign on two posts -------------------------------------------
function sign(scene, x, z, yaw, text, bg, fg, extraY = 2.6) {
  const gy = heightAt(x, z);
  const canvas = document.createElement('canvas');
  canvas.width = 448; canvas.height = 104;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 448, 104);
  ctx.strokeStyle = fg; ctx.lineWidth = 7; ctx.strokeRect(6, 6, 436, 92);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let size = 46;
  ctx.font = `bold ${size}px Georgia, serif`;
  while (size > 18 && ctx.measureText(text).width > 404) {
    size -= 2; ctx.font = `bold ${size}px Georgia, serif`;
  }
  ctx.fillText(text, 224, 54);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: TIMBER_D });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const board = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.95, 0.14), [side, side, side, side, face, face]);
  board.position.set(x, gy + extraY, z);
  board.rotation.y = yaw;
  board.castShadow = true;
  const [lx, lz] = place(x, z, yaw, -1.6, 0);
  const [rx, rz] = place(x, z, yaw, 1.6, 0);
  const postH = extraY + 0.8;
  const posts = staticMesh([
    { geo: new THREE.BoxGeometry(0.16, postH, 0.16), color: TIMBER_D, x: lx, y: gy + postH / 2, z: lz },
    { geo: new THREE.BoxGeometry(0.16, postH, 0.16), color: TIMBER_D, x: rx, y: gy + postH / 2, z: rz },
  ]);
  scene.add(board, posts);
}

// --- the Colorado River at the bottom of the gorge ----------------------------
function buildRiver(scene) {
  // three gently-meandering strips down the chasm floor (carved to y≈-6)
  for (const [cx, cz, len, rot] of [[-3300, 1168, 420, 0.04], [-3680, 1185, 440, -0.05], [-4050, 1176, 380, 0.03]]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.4, 22), RIVER_MAT);
    strip.position.set(cx, -4.7, cz);
    strip.rotation.y = rot;
    strip.receiveShadow = true;
    scene.add(strip);
  }
}

// --- a wind-bent pinyon pine (snow-dusted up here on the cold South Rim) -------
function pinyon(parts, cx, cz, s, lean) {
  const gy = heightAt(cx, cz);
  parts.push(
    { geo: new THREE.CylinderGeometry(0.18 * s, 0.26 * s, 2.2 * s, 6), color: TIMBER, x: cx, y: gy + 1.1 * s, z: cz, rz: lean },
    { geo: new THREE.ConeGeometry(1.5 * s, 2.4 * s, 7), color: PINE, x: cx + lean * 1.4, y: gy + 3.0 * s, z: cz },
    { geo: new THREE.ConeGeometry(1.1 * s, 1.9 * s, 7), color: 0x3f6e37, x: cx + lean * 2.0, y: gy + 4.3 * s, z: cz },
    // snow caps riding the tops of both foliage tiers
    { geo: new THREE.ConeGeometry(1.32 * s, 0.9 * s, 7), color: SNOW, x: cx + lean * 1.5, y: gy + 3.85 * s, z: cz },
    { geo: new THREE.ConeGeometry(0.96 * s, 0.8 * s, 7), color: SNOW, x: cx + lean * 2.05, y: gy + 5.05 * s, z: cz },
  );
}

// --- the snow-capped San Francisco Peaks --------------------------------------
// Northern Arizona's iconic white summits, rising over the high desert south of
// Blue Team. Each is a red-rock cone banded with strata and crowned with bright
// snow — the same chunky look as Aspen's peaks, in the Arizona palette.
function buildPeaks(scene) {
  const parts = [];
  // [cx, cz, baseR, topY]
  const peaks = [
    [-2700, 660, 60, 150],   // Humphreys (the tall dominant one)
    [-2900, 600, 50, 126],   // Agassiz
    [-2520, 720, 44, 110],   // Fremont
  ];
  for (const [cx, cz, baseR, topY] of peaks) {
    const gy = heightAt(cx, cz);
    const H = topY - gy;
    // red-rock massif: two stacked wide cones
    parts.push({ geo: new THREE.ConeGeometry(baseR, H * 0.55, 10), color: ROCK, x: cx, y: gy + H * 0.275, z: cz });
    parts.push({ geo: new THREE.ConeGeometry(baseR * 0.72, H * 0.34, 10), color: ROCK_D, x: cx, y: gy + H * 0.46, z: cz });
    // strata banding rings around the lower slopes
    for (let b = 1; b <= 3; b++) {
      const t = b / 4.4;
      parts.push({
        geo: new THREE.CylinderGeometry(baseR * (1 - t) + 0.4, baseR * (1 - t) + 0.7, 0.7, 10),
        color: b % 2 ? ROCK_D : ROCK_HI, x: cx, y: gy + H * t, z: cz,
      });
    }
    // bright snow-capped summit
    parts.push({ geo: new THREE.ConeGeometry(baseR * 0.6, H * 0.6, 10), color: SNOW, x: cx, y: gy + H * 0.56, z: cz });
    parts.push({ geo: new THREE.ConeGeometry(baseR * 0.3, H * 0.34, 10), color: SNOW_D, x: cx, y: gy + H * 0.8, z: cz });
    addBlocker(cx, cz, 0, baseR * 0.5, baseR * 0.5, topY);
  }
  scene.add(staticMesh(parts));
}

// --- Grand Canyon Village: the South Rim overlook -----------------------------
function buildOverlook(scene) {
  const parts = [];
  // a low stone guard wall curving along the brink (z≈1315, facing the canyon)
  const RIM = 1315;
  for (let i = 0; i < 9; i++) {
    const x = -3560 - i * 34;
    const z = RIM + Math.sin(i * 0.6) * 6;
    const gy = heightAt(x, z);
    parts.push(
      { geo: new THREE.BoxGeometry(34, 1.0, 1.1), color: i % 2 ? ROCK : ROCK_D, x: x - 17, y: gy + 0.5, z, ry: Math.atan2(0, 1) },
      { geo: new THREE.BoxGeometry(2.0, 1.3, 1.5), color: ROCK_D, x, y: gy + 0.65, z }, // pier cap
    );
    addBlocker(x - 17, z, 0, 17, 0.6, gy + 1.1);
  }
  // two coin-operated binocular viewers pointed out over the gorge
  for (const bx of [-3640, -3760]) {
    const gy = heightAt(bx, RIM + 3);
    parts.push(
      { geo: new THREE.CylinderGeometry(0.18, 0.22, 1.3, 8), color: STEEL_D, x: bx, y: gy + 0.65, z: RIM + 3 },
      { geo: new THREE.BoxGeometry(0.5, 0.5, 1.2), color: 0x2c3e50, x: bx, y: gy + 1.4, z: RIM + 2.4, rx: 0.5 },
      { geo: new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), color: 0x1a2530, x: bx, y: gy + 1.7, z: RIM + 1.9, rx: 1.0 },
    );
  }
  // a cluster of pinyon pines back from the edge
  pinyon(parts, -3700, 1360, 1.1, -0.12);
  pinyon(parts, -3640, 1375, 0.9, 0.1);
  pinyon(parts, -3770, 1352, 1.0, -0.18);
  pinyon(parts, -3580, 1352, 0.85, 0.14);
  // drifts of snow lying between the pines on the cold rim
  for (const [px, pz, pr] of [[-3680, 1372, 3.2], [-3730, 1358, 2.4], [-3620, 1366, 2.6], [-3790, 1360, 2.2], [-3560, 1360, 2.0]]) {
    const gy = heightAt(px, pz);
    parts.push({ geo: new THREE.CylinderGeometry(pr, pr + 0.6, 0.18, 10), color: SNOW, x: px, y: gy + 0.1, z: pz });
  }
  scene.add(staticMesh(parts));
  sign(scene, -3700, 1380, 0, 'GRAND CANYON', '#5c3a1e', '#ffe9b0', 2.7);
}

// --- Blue Team: the Route 66 gateway town --------------------------------------
function buildWilliams(scene) {
  const parts = [];
  // railroad water tower (steam needs water) — conical roof on braced legs
  {
    const tx = -2810, tz = 880, gy = heightAt(tx, tz);
    parts.push(
      { geo: new THREE.CylinderGeometry(2.4, 2.4, 3.6, 12), color: 0x8a5a3a, x: tx, y: gy + 6.6, z: tz },
      { geo: new THREE.ConeGeometry(2.8, 1.6, 12), color: TIMBER_D, x: tx, y: gy + 9.2, z: tz },
      { geo: new THREE.BoxGeometry(0.4, 1.4, 0.3), color: 0x3a3a3e, x: tx, y: gy + 4.4, z: tz + 2.4, rx: 0.4 }, // spout
    );
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      parts.push({ geo: new THREE.BoxGeometry(0.32, 5.2, 0.32), color: TIMBER, x: tx + lx, y: gy + 2.6, z: tz + lz });
    }
    addBlocker(tx, tz, 0, 2.0, 2.0, gy + 5);
  }
  // adobe trading post (walls block; doorway on +z)
  {
    const cx = -2930, cz = 880, yaw = 0, gy = heightAt(cx, cz);
    parts.push(
      { geo: new THREE.BoxGeometry(8, 3.6, 5.2), color: ADOBE, x: cx, y: gy + 1.8, z: cz },
      { geo: new THREE.BoxGeometry(8.4, 0.5, 5.6), color: ADOBE_D, x: cx, y: gy + 3.7, z: cz }, // flat parapet
      { geo: new THREE.BoxGeometry(1.3, 2.2, 0.2), color: TIMBER_D, x: cx, y: gy + 1.1, z: cz + 2.6 },
      { geo: new THREE.BoxGeometry(1.2, 1.0, 0.2), color: 0x7ec0e8, x: cx - 2.6, y: gy + 2.1, z: cz + 2.6 },
      { geo: new THREE.BoxGeometry(1.2, 1.0, 0.2), color: 0x7ec0e8, x: cx + 2.6, y: gy + 2.1, z: cz + 2.6 },
    );
    // protruding vigas (roof beams) — a southwestern touch
    for (let i = -2; i <= 2; i++) {
      parts.push({ geo: new THREE.CylinderGeometry(0.13, 0.13, 0.9, 6), color: TIMBER, x: cx + i * 1.6, y: gy + 3.3, z: cz + 2.9, rx: Math.PI / 2 });
    }
    addBlocker(cx, cz - 0.5, yaw, 4.0, 2.0, gy + 3.6);
    addBlocker(cx - 3.0, cz + 2.4, yaw, 1.0, 0.4, gy + 3.6);
    addBlocker(cx + 3.0, cz + 2.4, yaw, 1.0, 0.4, gy + 3.6);
  }
  // gas station: flat canopy on two posts over two pumps
  {
    const cx = -2980, cz = 980, gy = heightAt(cx, cz);
    parts.push(
      { geo: new THREE.BoxGeometry(8, 0.4, 5), color: 0xe8e2d4, x: cx, y: gy + 4.0, z: cz },
      { geo: new THREE.BoxGeometry(8.2, 0.5, 0.6), color: 0xc23b2a, x: cx, y: gy + 3.7, z: cz - 2.4 }, // red fascia
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 4.0, 8), color: STEEL, x: cx - 3, y: gy + 2.0, z: cz - 1.6 },
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 4.0, 8), color: STEEL, x: cx + 3, y: gy + 2.0, z: cz - 1.6 },
    );
    for (const px of [cx - 1.4, cx + 1.4]) {
      parts.push(
        { geo: new THREE.BoxGeometry(0.9, 1.5, 0.7), color: 0xd6d6d6, x: px, y: gy + 0.75, z: cz + 0.4 },
        { geo: new THREE.BoxGeometry(0.6, 0.4, 0.05), color: 0xc23b2a, x: px, y: gy + 1.2, z: cz + 0.76 },
      );
      addBlocker(px, cz + 0.4, 0, 0.5, 0.4, gy + 1.5);
    }
  }
  // the Route 66 shield on a post
  {
    const sx = -2850, sz = 855, gy = heightAt(sx, sz);
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(64, 8); ctx.lineTo(116, 40); ctx.lineTo(104, 120); ctx.lineTo(24, 120); ctx.lineTo(12, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 22px Arial'; ctx.textAlign = 'center'; ctx.fillText('ROUTE', 64, 52);
    ctx.font = 'bold 52px Arial'; ctx.fillText('66', 64, 100);
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const shield = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 0.1), new THREE.MeshLambertMaterial({ map: tex }));
    shield.position.set(sx, gy + 3.4, sz);
    shield.castShadow = true;
    scene.add(shield, staticMesh([{ geo: new THREE.BoxGeometry(0.2, 3.4, 0.2), color: STEEL_D, x: sx, y: gy + 1.7, z: sz }]));
  }
  scene.add(staticMesh(parts));
  sign(scene, -2880, 845, 0, 'WILLIAMS · ROUTE 66', '#234d2e', '#ffe9b0', 2.6);
}

// --- soaring hawk -------------------------------------------------------------
function buildHawk(scene) {
  const hawk = new THREE.Mesh(mergeParts([
    { geo: new THREE.BoxGeometry(0.5, 0.4, 2.0), color: 0x6b4a2c },                       // body, nose along +Z
    { geo: taperBoxGeo(3.0, 0.9, 0.5, 0.5, 0.14), color: 0x5a3e24, x: 1.7, rz: 0.18 },    // right wing, spans +X
    { geo: taperBoxGeo(3.0, 0.9, 0.5, 0.5, 0.14), color: 0x5a3e24, x: -1.7, rz: -0.18 },  // left wing, spans -X
    { geo: new THREE.ConeGeometry(0.18, 0.7, 4), color: 0xd9b98a, z: -1.2, rx: Math.PI / 2 }, // fan tail at the back
  ]), PART_MAT);
  hawk.castShadow = true;
  scene.add(hawk);
  return hawk;
}

// --- entry --------------------------------------------------------------------
export function buildArizona(scene) {
  buildRiver(scene);
  buildPeaks(scene);
  buildOverlook(scene);
  buildWilliams(scene);
  const hawk = buildHawk(scene);
  let t = 0;
  return {
    places: [
      { name: 'Blue Team (Route 66)', x: -2880, z: 940, kind: 'town' },
      { name: 'Grand Canyon Village', x: -3700, z: 1420, kind: 'town' },
      { name: 'The Grand Canyon', x: -3620, z: 1180, kind: 'secret' },
      { name: 'San Francisco Peaks', x: -2700, z: 700, kind: 'secret' },
    ],
    update(dt) {
      t += dt;
      // wheel slowly on a wide circle above the gorge
      const r = 150;
      hawk.position.set(-3650 + Math.cos(t * 0.22) * r, 34 + Math.sin(t * 0.5) * 4, 1180 + Math.sin(t * 0.22) * r);
      hawk.rotation.y = -t * 0.22 + Math.PI / 2;
      hawk.rotation.z = Math.sin(t * 0.22) * 0.2;
    },
  };
}
