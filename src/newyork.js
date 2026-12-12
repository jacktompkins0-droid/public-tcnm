// newyork.js — New York: a city on its own island, far from the Texas-Colorado-New Mexico map.
//
// What is where (the plan itself is src/nyplan.js):
//   nyground.js     streets with kerbs, sidewalks, lawns, the quay wall and the sea
//   nysubway.js     four subway lines: elevated steel, ramps, tunnels and twelve stations
//   nylandmarks.js  Penn Station, Grand Central, the harbour and the Statue of Liberty
//   nystreets.js    traffic, parked cars, street lights, signs, people
//   nycity.js       the buildings
//   this file       Times Square, Central Park, the film set, the airport, and the entry buildNewYork()
// At load only the plan is made: track tables, station floors, walls, the places main.js needs. Everything
// you see is built the first time the player comes within reach (update() runs then), so a game that never
// goes to New York never pays for it.
import * as THREE from 'three';
import { batchCityStatics, CityBatch } from './gfx/city.js';
import { mergeParts, PART_MAT } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addBlocker } from './world.js';
import { buildNyFill } from './nycity.js';
import { NY, GY, LINES } from './nyplan.js';
import { buildNyGround } from './nyground.js';
import { planNySubway, drawNySubway } from './nysubway.js';
import { planNyLandmarks, drawNyLandmarks } from './nylandmarks.js';
import { planNyStreets, drawNyStreets } from './nystreets.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

// --- far-away pocket origin (outside WORLD bounds = separate world feel) -------
export const NY_ORIGIN = NY;
const OX = NY_ORIGIN.x;
const OZ = NY_ORIGIN.z;

// palette — silver MTA + NYC night neon accents
const ASPHALT = 0x3a3e45;
const SIDEWALK = 0xb8b8b0;
const CONCRETE = 0x8a8e94;
const STEEL = 0x6a7078;
const GLASS = 0x6f97c4;
const TAN = 0xcbb894;
const DARK = 0x3a404c;
const YELLOW = 0xf2c12e;
const MTA_BLUE = 0x0039a6;
const MTA_ORANGE = 0xff6319;
const NEON_PINK = 0xff2d95;
const NEON_CYAN = 0x3de0ff;
const PARK = 0x3d7a3a;
const WATER = 0x3a7ca5;

function wx(lx) { return OX + lx; }
function wz(lz) { return OZ + lz; }

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function signFace(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex, emissive: 0x444444, emissiveMap: tex });
}


// =============================================================================
// TIMES SQUARE — neon canyon, billboards, TKTS booth, Broadway glow
// =============================================================================
function buildTimesSquare(root) {
  const parts = [];
  const cx = OX, cz = wz(58);

  // plaza floor (dark asphalt with bright crosswalks)
  parts.push({ geo: B(56, 0.22, 48), color: 0x3a3e48, x: cx, y: GY + 0.12, z: cz });
  // pedestrian plaza islands
  parts.push({ geo: B(18, 0.18, 28), color: 0xc45c26, x: cx - 2, y: GY + 0.16, z: cz + 2 });
  // crosswalk stripes (north edge)
  for (let i = -8; i <= 8; i++) {
    parts.push({ geo: B(1.1, 0.08, 4.5), color: 0xe8e8e2, x: cx + i * 2.4, y: GY + 0.2, z: cz - 22 });
    parts.push({ geo: B(1.1, 0.08, 4.5), color: 0xe8e8e2, x: cx + i * 2.4, y: GY + 0.2, z: cz + 22 });
  }
  // yellow taxi stand
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(3.0, 0.08, 0.4), color: YELLOW, x: cx + i * 5.5, y: GY + 0.2, z: cz + 28 });
  }
  // TKTS-style red steps booth
  parts.push({ geo: B(12, 0.4, 8), color: 0xc0392b, x: cx + 2, y: GY + 0.35, z: cz - 4 });
  for (let s = 0; s < 5; s++) {
    parts.push({
      geo: B(11 - s * 0.4, 0.35, 1.4), color: 0xe74c3c,
      x: cx + 2, y: GY + 0.5 + s * 0.38, z: cz - 6 + s * 1.3,
    });
  }
  parts.push({ geo: B(10, 2.2, 1.2), color: 0x9b1b1b, x: cx + 2, y: GY + 3.2, z: cz - 1 });

  root.add(staticMesh(parts));
  addWalkable(cx, cz, 0, 28, 24, GY + 0.12);

  // glowing billboards (separate meshes so we can pulse emissive in update)
  const neonMats = [];
  const makeBillboard = (lx, lz, w, h, col, label, ry = 0) => {
    const mat = new THREE.MeshLambertMaterial({
      color: col, emissive: col, emissiveIntensity: 0.55, flatShading: true,
    });
    neonMats.push(mat);
    const m = new THREE.Mesh(B(w, h, 0.35), mat);
    m.position.set(wx(lx), GY + 7 + h / 2, wz(lz));
    m.rotation.y = ry;
    root.add(m);
    if (label) {
      const face = signFace(256, 128, (ctx) => {
        ctx.fillStyle = '#111';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 36px Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 128, 64);
      });
      const lab = new THREE.Mesh(B(w * 0.85, Math.min(2.2, h * 0.35), 0.12), face);
      lab.position.set(wx(lx), GY + 7 + h * 0.35, wz(lz) + 0.25);
      lab.rotation.y = ry;
      root.add(lab);
    }
  };

  // (the big screens are on the buildings round the plaza now: src/nycity.js)

  // TIMES SQUARE arch letters on poles
  const tsFace = signFace(512, 96, (ctx) => {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#ff2d95';
    ctx.font = 'bold 52px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TIMES SQUARE', 256, 50);
  });
  const tsSign = new THREE.Mesh(B(18, 3.2, 0.4), tsFace);
  tsSign.position.set(cx, GY + 14, cz + 8);
  root.add(tsSign);
  root.add(staticMesh([
    { geo: B(0.5, 12, 0.5), color: STEEL, x: cx - 8, y: GY + 6, z: cz + 8 },
    { geo: B(0.5, 12, 0.5), color: STEEL, x: cx + 8, y: GY + 6, z: cz + 8 },
  ]));

  return {
    name: 'Times Square',
    x: cx, z: cz,
    photo: { x: cx, z: cz + 6 },
    neonMats,
  };
}

// =============================================================================
// CENTRAL PARK — lawns, paths, pond, fountain, trees, benches
// =============================================================================
function buildCentralPark(root) {
  const parts = [];
  const cx = OX, cz = wz(-48);

  // big lawn
  parts.push({ geo: B(110, 0.2, 70), color: PARK, x: cx, y: GY + 0.1, z: cz });
  // path oval
  parts.push({ geo: B(70, 0.16, 6), color: 0xc4b89a, x: cx, y: GY + 0.14, z: cz - 22 });
  parts.push({ geo: B(70, 0.16, 6), color: 0xc4b89a, x: cx, y: GY + 0.14, z: cz + 22 });
  parts.push({ geo: B(6, 0.16, 40), color: 0xc4b89a, x: cx - 32, y: GY + 0.14, z: cz });
  parts.push({ geo: B(6, 0.16, 40), color: 0xc4b89a, x: cx + 32, y: GY + 0.14, z: cz });
  // pond
  parts.push({ geo: B(28, 0.14, 18), color: WATER, x: cx + 8, y: GY + 0.12, z: cz - 8 });
  parts.push({ geo: B(30, 0.5, 2), color: 0x8a7a5a, x: cx + 8, y: GY + 0.3, z: cz - 17 }); // shore
  // Bethesda-ish fountain
  parts.push({ geo: CYL(4.5, 5.0, 0.8, 12), color: 0xc8c0b0, x: cx - 18, y: GY + 0.5, z: cz + 4 });
  parts.push({ geo: CYL(2.2, 2.5, 1.2, 10), color: 0xb8b0a0, x: cx - 18, y: GY + 1.3, z: cz + 4 });
  parts.push({ geo: CYL(0.5, 0.7, 3.5, 8), color: 0xa09888, x: cx - 18, y: GY + 3.0, z: cz + 4 });
  parts.push({ geo: CYL(1.8, 0.3, 0.4, 10), color: WATER, x: cx - 18, y: GY + 4.6, z: cz + 4 });
  // tree blobs
  const trees = [
    [-35, -15], [-28, 10], [-40, 5], [30, -18], [38, 8], [25, 18],
    [-10, -28], [5, 25], [-22, 22], [18, -28], [42, -5], [-42, -20],
  ];
  // (the trees themselves are real ones, planted by src/nycity.js)
  // benches along path
  for (const [bx, bz] of [[-20, -20], [0, -20], [20, -20], [-20, 20], [20, 20]]) {
    parts.push({ geo: B(2.4, 0.25, 0.7), color: 0x4a3520, x: cx + bx, y: GY + 0.65, z: cz + bz });
    parts.push({ geo: B(2.4, 0.7, 0.15), color: 0x4a3520, x: cx + bx, y: GY + 1.0, z: cz + bz - 0.3 });
  }
  // park lamp posts
  for (const [lx, lz] of [[-30, -18], [30, -18], [-30, 18], [30, 18], [0, 0]]) {
    parts.push({ geo: B(0.2, 4.5, 0.2), color: 0x2a2a30, x: cx + lx, y: GY + 2.3, z: cz + lz });
    parts.push({ geo: B(0.7, 0.4, 0.7), color: 0xfff2cc, x: cx + lx, y: GY + 4.7, z: cz + lz });
  }
  // CENTRAL PARK sign
  parts.push({ geo: B(10, 2.2, 0.4), color: 0x1a3a1a, x: cx, y: GY + 2.5, z: cz + 38 });

  root.add(staticMesh(parts));
  addWalkable(cx, cz, 0, 55, 35, GY + 0.12);

  const face = signFace(384, 96, (ctx) => {
    ctx.fillStyle = '#1a3a1a';
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = '#7fe39a';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 372, 84);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 36px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CENTRAL PARK', 192, 50);
  });
  const sign = new THREE.Mesh(B(10, 2.4, 0.2), face);
  sign.position.set(cx, GY + 2.6, cz + 38.2);
  root.add(sign);

  return {
    name: 'Central Park',
    x: cx, z: cz,
    photo: { x: cx - 18, z: cz + 4 }, // fountain
  };
}


// =============================================================================
// SPIDER-MAN FILM SET — midtown backlot (green screen, facade, crane, trailer)
// =============================================================================
function buildSpiderManFilmSet(root) {
  // west midtown lot — east of A-train west elev (x≈−148), north of ramp zone
  const cx = wx(-111);
  const cz = wz(86);
  const parts = [];
  const SPIDER_RED = 0xc8102e;
  const SPIDER_BLUE = 0x1a3a8a;
  const WEB = 0xe8eef5;
  const CHROMA = 0x2bd24b;
  const RAW = 0x8a6543;
  const BRACE = 0x6e5340;
  const GOLD = 0xe8b832;
  const SANDBAG = 0xc9b693;
  const SILVER = 0xd4dade;

  // lot asphalt pad
  parts.push({ geo: B(48, 0.2, 36), color: 0x3a3e48, x: cx, y: GY + 0.12, z: cz });
  // yellow "FILMING" tape stripes around edges
  for (let i = -10; i <= 10; i++) {
    const c = i % 2 === 0 ? 0xffee44 : 0x1a1a1e;
    parts.push({ geo: B(1.9, 0.08, 0.25), color: c, x: cx + i * 2.0, y: GY + 0.22, z: cz - 17 });
    parts.push({ geo: B(1.9, 0.08, 0.25), color: c, x: cx + i * 2.0, y: GY + 0.22, z: cz + 17 });
  }
  for (let i = -7; i <= 7; i++) {
    const c = i % 2 === 0 ? 0xffee44 : 0x1a1a1e;
    parts.push({ geo: B(0.25, 0.08, 1.9), color: c, x: cx - 23, y: GY + 0.22, z: cz + i * 2.0 });
    parts.push({ geo: B(0.25, 0.08, 1.9), color: c, x: cx + 23, y: GY + 0.22, z: cz + i * 2.0 });
  }

  // --- NYC brick facade (stunt wall for wall-crawl shots) ---
  const fx = cx - 12, fz = cz - 4;
  parts.push({ geo: B(18, 14, 0.4), color: 0xa05040, x: fx, y: GY + 7.2, z: fz });
  // window grid
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const wx0 = fx - 6 + col * 4;
      const wy0 = GY + 2.5 + row * 3.0;
      parts.push({ geo: B(1.6, 1.8, 0.15), color: 0x6f97c4, x: wx0, y: wy0, z: fz + 0.25 });
      parts.push({ geo: B(1.7, 0.12, 0.2), color: 0x5a4030, x: wx0, y: wy0 + 1.0, z: fz + 0.28 });
    }
  }
  // cornice
  parts.push({ geo: B(19, 0.6, 1.2), color: 0x8a4030, x: fx, y: GY + 14.4, z: fz + 0.2 });
  // false-front studs + kick braces (visible from behind)
  for (let i = 0; i < 5; i++) {
    const lx = fx - 7 + i * 3.5;
    parts.push({ geo: B(0.22, 13, 0.16), color: RAW, x: lx, y: GY + 6.8, z: fz - 0.35 });
  }
  for (const lx of [fx - 7, fx, fx + 7]) {
    const a = 10, b = 6, len = Math.hypot(a, b) + 0.2, rx = Math.atan2(b, a);
    parts.push({ geo: B(0.26, len, 0.2), color: BRACE, x: lx, y: GY + a / 2, z: fz - 0.3 - b / 2, rx });
    parts.push({ geo: B(0.85, 0.55, 0.6), color: SANDBAG, x: lx, y: GY + 0.35, z: fz - 0.3 - b + 0.8 });
  }
  // rooftop water tower (classic Spidey skyline)
  parts.push({ geo: CYL(2.4, 2.6, 4.5, 10), color: 0xb8a080, x: fx + 4, y: GY + 17, z: fz - 1.5 });
  parts.push({ geo: B(0.25, 3.5, 0.25), color: STEEL, x: fx + 2.6, y: GY + 16.2, z: fz - 1.5 });
  parts.push({ geo: B(0.25, 3.5, 0.25), color: STEEL, x: fx + 5.4, y: GY + 16.2, z: fz - 1.5 });
  parts.push({ geo: B(0.25, 3.5, 0.25), color: STEEL, x: fx + 4, y: GY + 16.2, z: fz - 2.9 });
  parts.push({ geo: B(0.25, 3.5, 0.25), color: STEEL, x: fx + 4, y: GY + 16.2, z: fz - 0.1 });
  parts.push({ geo: CYL(2.7, 0.4, 1.2, 8), color: 0x8a7a60, x: fx + 4, y: GY + 19.5, z: fz - 1.5 });

  // web strands across the facade (X pattern + fan)
  for (let i = -3; i <= 3; i++) {
    parts.push({
      geo: B(0.08, 12, 0.08), color: WEB,
      x: fx + i * 2.2, y: GY + 7.5, z: fz + 0.35, rz: i * 0.12,
    });
  }
  for (let i = 0; i < 5; i++) {
    parts.push({
      geo: B(14, 0.07, 0.07), color: WEB,
      x: fx, y: GY + 3 + i * 2.4, z: fz + 0.38, ry: 0.08 * (i % 2 ? 1 : -1),
    });
  }
  // big web fan from a corner
  for (let i = 0; i < 7; i++) {
    const ang = -0.6 + i * 0.2;
    parts.push({
      geo: B(0.07, 0.07, 9), color: WEB,
      x: fx + 7, y: GY + 12, z: fz + 0.4,
      ry: ang, rx: 0.15,
    });
  }

  // Spidey stunt mannequin on the wall (chunky red/blue figure)
  const mx = fx + 2, my = GY + 9, mz = fz + 0.55;
  parts.push({ geo: B(0.9, 1.4, 0.45), color: SPIDER_RED, x: mx, y: my, z: mz }); // torso
  parts.push({ geo: B(0.7, 0.55, 0.5), color: SPIDER_BLUE, x: mx, y: my + 1.0, z: mz }); // head
  parts.push({ geo: B(0.55, 0.12, 0.55), color: 0x111118, x: mx, y: my + 1.15, z: mz + 0.05 }); // eyes band
  parts.push({ geo: B(0.22, 0.18, 0.08), color: WEB, x: mx - 0.14, y: my + 1.12, z: mz + 0.28 });
  parts.push({ geo: B(0.22, 0.18, 0.08), color: WEB, x: mx + 0.14, y: my + 1.12, z: mz + 0.28 });
  parts.push({ geo: B(0.35, 1.1, 0.35), color: SPIDER_BLUE, x: mx - 0.55, y: my - 0.1, z: mz }); // arms
  parts.push({ geo: B(0.35, 1.1, 0.35), color: SPIDER_RED, x: mx + 0.55, y: my + 0.3, z: mz });
  parts.push({ geo: B(0.4, 1.2, 0.4), color: SPIDER_BLUE, x: mx - 0.2, y: my - 1.2, z: mz });
  parts.push({ geo: B(0.4, 1.2, 0.4), color: SPIDER_RED, x: mx + 0.25, y: my - 1.2, z: mz });
  // spider emblem
  parts.push({ geo: B(0.35, 0.35, 0.08), color: 0x111118, x: mx, y: my + 0.2, z: mz + 0.28 });

  // --- chroma-key green screen ---
  const gx = cx + 14, gz = cz - 6;
  parts.push({ geo: B(16, 8, 0.18), color: CHROMA, x: gx, y: GY + 4.2, z: gz });
  parts.push({ geo: B(16.4, 0.3, 0.3), color: STEEL, x: gx, y: GY + 8.4, z: gz - 0.2 });
  parts.push({ geo: B(16.4, 0.3, 0.3), color: STEEL, x: gx, y: GY + 0.35, z: gz - 0.2 });
  for (const lx of [-6, -2, 2, 6]) {
    parts.push({ geo: B(0.28, 8.2, 0.28), color: STEEL, x: gx + lx, y: GY + 4.2, z: gz - 0.25 });
    parts.push({ geo: B(0.85, 0.55, 0.6), color: SANDBAG, x: gx + lx, y: GY + 0.35, z: gz - 1.4 });
  }
  // tracking marker X tape
  for (const [lx, ly] of [[-4, 3], [0, 5], [4, 3], [-4, 6], [4, 6]]) {
    parts.push({ geo: B(0.55, 0.08, 0.05), color: WEB, x: gx + lx, y: GY + ly, z: gz + 0.12, rz: Math.PI / 4 });
    parts.push({ geo: B(0.55, 0.08, 0.05), color: WEB, x: gx + lx, y: GY + ly, z: gz + 0.12, rz: -Math.PI / 4 });
  }

  // --- camera crane ---
  const crx = cx + 2, crz = cz + 10;
  parts.push({ geo: B(3.0, 0.5, 2.2), color: SPIDER_RED, x: crx, y: GY + 0.7, z: crz });
  parts.push({ geo: CYL(0.55, 0.75, 1.0, 10), color: STEEL, x: crx, y: GY + 1.45, z: crz });
  for (const [lx, lz] of [[-1.1, -0.95], [1.1, -0.95], [-1.1, 0.95], [1.1, 0.95]]) {
    parts.push({ geo: CYL(0.4, 0.4, 0.28, 10), color: DARK, x: crx + lx, y: GY + 0.42, z: crz + lz, rz: Math.PI / 2 });
  }
  // boom aimed at facade
  parts.push({ geo: B(0.42, 0.5, 12), color: GOLD, x: crx, y: GY + 3.0, z: crz - 3.5, rx: -0.25 });
  parts.push({ geo: B(1.5, 1.2, 1.7), color: DARK, x: crx, y: GY + 2.6, z: crz + 2.2 }); // counterweight
  parts.push({ geo: B(0.85, 0.85, 1.4), color: DARK, x: crx, y: GY + 4.2, z: crz - 8.5 }); // camera
  parts.push({ geo: CYL(0.2, 0.24, 0.5, 10), color: 0x1b1b1f, x: crx, y: GY + 4.2, z: crz - 9.3, rx: Math.PI / 2 });

  // tripod cameras
  for (const [tx, tz] of [[cx - 2, cz + 6], [cx + 8, cz + 4], [cx - 6, cz + 8]]) {
    parts.push({ geo: B(0.09, 1.7, 0.09), color: 0x4a3526, x: tx - 0.32, y: GY + 0.85, z: tz + 0.16, rz: 0.42 });
    parts.push({ geo: B(0.09, 1.7, 0.09), color: 0x4a3526, x: tx + 0.32, y: GY + 0.85, z: tz + 0.16, rz: -0.42 });
    parts.push({ geo: B(0.09, 1.7, 0.09), color: 0x4a3526, x: tx, y: GY + 0.85, z: tz - 0.36, rx: -0.45 });
    parts.push({ geo: B(0.55, 0.6, 0.85), color: DARK, x: tx, y: GY + 2.0, z: tz });
    parts.push({ geo: CYL(0.16, 0.2, 0.45, 10), color: 0x1b1b1f, x: tx, y: GY + 2.0, z: tz - 0.55, rx: Math.PI / 2 });
  }

  // light stands
  for (const [lx, lz] of [[cx - 18, cz + 4], [cx + 6, cz - 14], [cx + 18, cz + 8]]) {
    parts.push({ geo: CYL(0.06, 0.08, 2.6, 8), color: STEEL, x: lx, y: GY + 1.3, z: lz });
    parts.push({ geo: B(1.5, 1.5, 0.5), color: DARK, x: lx, y: GY + 3.1, z: lz });
    parts.push({ geo: B(1.3, 1.3, 0.08), color: 0xfff6c8, x: lx, y: GY + 3.1, z: lz + 0.3 });
    parts.push({ geo: B(0.8, 0.5, 0.55), color: SANDBAG, x: lx + 0.4, y: GY + 0.3, z: lz });
  }

  // director's chair
  const dx = cx + 6, dz = cz + 12;
  parts.push({ geo: B(0.07, 1.35, 0.07), color: 0x4a3526, x: dx - 0.5, y: GY + 0.65, z: dz, rx: 0.55 });
  parts.push({ geo: B(0.07, 1.35, 0.07), color: 0x4a3526, x: dx - 0.5, y: GY + 0.65, z: dz, rx: -0.55 });
  parts.push({ geo: B(0.07, 1.35, 0.07), color: 0x4a3526, x: dx + 0.5, y: GY + 0.65, z: dz, rx: 0.55 });
  parts.push({ geo: B(0.07, 1.35, 0.07), color: 0x4a3526, x: dx + 0.5, y: GY + 0.65, z: dz, rx: -0.55 });
  parts.push({ geo: B(1.1, 0.09, 0.55), color: SPIDER_RED, x: dx, y: GY + 0.95, z: dz });
  parts.push({ geo: B(1.1, 0.42, 0.08), color: SPIDER_RED, x: dx, y: GY + 1.55, z: dz - 0.24 });
  parts.push({ geo: B(0.45, 0.05, 0.6), color: 0xf2efe6, x: dx + 0.12, y: GY + 1.02, z: dz, ry: 0.3 });
  // megaphone
  parts.push({ geo: CYL(0.08, 0.32, 0.7, 10), color: 0xf2efe6, x: dx + 1.2, y: GY + 0.4, z: dz + 0.3, rz: Math.PI / 2 });

  // star trailer (silver + red/blue Spidey trim)
  const trx = cx - 16, trz = cz + 10;
  parts.push({ geo: B(8.4, 2.5, 3.0), color: SILVER, x: trx, y: GY + 2.15, z: trz });
  parts.push({ geo: B(8.0, 0.45, 2.9), color: 0x9aa1a8, x: trx, y: GY + 0.78, z: trz });
  parts.push({ geo: B(8.4, 0.22, 0.08), color: SPIDER_RED, x: trx, y: GY + 2.9, z: trz + 1.53 });
  parts.push({ geo: B(8.4, 0.22, 0.08), color: SPIDER_BLUE, x: trx, y: GY + 2.9, z: trz - 1.53 });
  parts.push({ geo: B(0.95, 1.85, 0.12), color: 0x8a9097, x: trx + 1.7, y: GY + 1.85, z: trz + 1.53 });
  parts.push({ geo: B(1.5, 0.9, 0.08), color: GLASS, x: trx - 1.4, y: GY + 2.6, z: trz + 1.52 });
  parts.push({ geo: B(1.5, 0.9, 0.08), color: GLASS, x: trx + 0.2, y: GY + 2.6, z: trz - 1.52 });
  // wheels
  for (const [wx0, wz0] of [[-1.4, 1.4], [-2.6, 1.4], [-1.4, -1.4], [-2.6, -1.4]]) {
    parts.push({ geo: CYL(0.5, 0.5, 0.3, 12), color: 0x26262a, x: trx + wx0, y: GY + 0.5, z: trz + wz0, rx: Math.PI / 2 });
  }
  // hitch
  parts.push({ geo: B(1.7, 0.16, 0.16), color: STEEL, x: trx + 4.85, y: GY + 0.85, z: trz });

  // crates + cable reels
  for (const [px, pz] of [[cx + 10, cz + 8], [cx + 12, cz + 10], [cx - 4, cz - 12]]) {
    parts.push({ geo: B(1.2, 1.0, 1.2), color: 0xb08a5a, x: px, y: GY + 0.55, z: pz });
  }
  parts.push({ geo: CYL(1.0, 1.0, 0.16, 12), color: 0x9c7848, x: cx + 16, y: GY + 0.15, z: cz + 6 });
  parts.push({ geo: CYL(1.0, 1.0, 0.16, 12), color: 0x9c7848, x: cx + 16, y: GY + 1.0, z: cz + 6 });
  parts.push({ geo: CYL(0.55, 0.55, 0.7, 10), color: 0x26262a, x: cx + 16, y: GY + 0.55, z: cz + 6 });

  // craft services table
  parts.push({ geo: B(3.2, 0.12, 1.2), color: 0xd8c8a0, x: cx + 10, y: GY + 1.1, z: cz + 14 });
  parts.push({ geo: B(0.12, 1.0, 0.12), color: STEEL, x: cx + 8.6, y: GY + 0.55, z: cz + 13.5 });
  parts.push({ geo: B(0.12, 1.0, 0.12), color: STEEL, x: cx + 11.4, y: GY + 0.55, z: cz + 13.5 });
  parts.push({ geo: B(0.12, 1.0, 0.12), color: STEEL, x: cx + 8.6, y: GY + 0.55, z: cz + 14.5 });
  parts.push({ geo: B(0.12, 1.0, 0.12), color: STEEL, x: cx + 11.4, y: GY + 0.55, z: cz + 14.5 });
  parts.push({ geo: B(0.4, 0.5, 0.4), color: SPIDER_RED, x: cx + 9.5, y: GY + 1.4, z: cz + 14 }); // snack boxes
  parts.push({ geo: B(0.4, 0.5, 0.4), color: SPIDER_BLUE, x: cx + 10.2, y: GY + 1.4, z: cz + 14 });
  parts.push({ geo: B(0.35, 0.55, 0.35), color: 0xfff6c8, x: cx + 10.9, y: GY + 1.45, z: cz + 14 });

  root.add(staticMesh(parts));

  addWalkable(cx, cz, 0, 24, 18, GY + 0.14);
  addBlocker(fx, fz, 0, 9.2, 0.6, GY + 14.5);
  addBlocker(gx, gz, 0, 8.2, 0.5, GY + 8.5);
  addBlocker(trx, trz, 0, 4.4, 1.7, GY + 4.0);
  addBlocker(crx, crz, 0, 1.7, 1.4, GY + 1.6);

  // giant "NOW FILMING" billboard
  const billFace = signFace(512, 192, (ctx) => {
    ctx.fillStyle = '#1a0a20';
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 178, 512, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPIDER-MAN', 256, 70);
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.fillStyle = '#7ec8ff';
    ctx.fillText('NOW FILMING  ·  NYC LOT', 256, 130);
  });
  const bill = new THREE.Mesh(B(14, 5.2, 0.3), billFace);
  bill.position.set(cx + 4, GY + 10, cz + 16);
  root.add(bill);
  root.add(staticMesh([
    { geo: B(0.4, 8, 0.4), color: STEEL, x: cx - 2, y: GY + 4, z: cz + 16 },
    { geo: B(0.4, 8, 0.4), color: STEEL, x: cx + 10, y: GY + 4, z: cz + 16 },
  ]));

  // clapperboard gate sign
  const clapFace = signFace(512, 256, (ctx) => {
    ctx.fillStyle = '#1b1b1f';
    ctx.fillRect(0, 0, 512, 256);
    const band = 54;
    ctx.fillStyle = '#f2f2ee';
    ctx.fillRect(0, 0, 512, band);
    ctx.fillStyle = '#1b1b1f';
    for (let x = -band; x < 512 + band; x += band * 1.5) {
      ctx.beginPath();
      ctx.moveTo(x, band);
      ctx.lineTo(x + band * 0.75, band);
      ctx.lineTo(x + band * 1.5, 0);
      ctx.lineTo(x + band * 0.75, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#f2f2ee';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, band + 10, 492, 256 - band - 20);
    ctx.fillStyle = '#f2f2ee';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 42px Verdana, sans-serif';
    ctx.fillText('TCNM STUDIOS', 256, 120);
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.fillStyle = '#c8102e';
    ctx.fillText('SPIDER-MAN  ·  SCENE 1', 256, 175);
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillStyle = '#7ec8ff';
    ctx.fillText('TAKE 7  ·  ACTION!', 256, 215);
  });
  const clap = new THREE.Mesh(B(10, 5, 0.28), clapFace);
  clap.position.set(cx - 8, GY + 4.5, cz + 16.5);
  root.add(clap);

  // "DIRECTOR" chair back label
  const dirFace = signFace(128, 48, (ctx) => {
    ctx.fillStyle = '#c8102e';
    ctx.fillRect(0, 0, 128, 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DIRECTOR', 64, 26);
  });
  const dirLab = new THREE.Mesh(B(1.0, 0.35, 0.06), dirFace);
  dirLab.position.set(dx, GY + 1.55, dz - 0.28);
  root.add(dirLab);

  return {
    name: 'Spider-Man Film Set',
    x: cx, z: cz + 4,
    photo: { x: cx, z: cz + 2 },
  };
}


// =============================================================================
// NY INTERNATIONAL — small public airport (plane to/from Texas hubs)
// =============================================================================
function buildNyAirport(root) {
  // south-east corner of the pocket, clear of subway loop
  const ax = wx(80), az = wz(200);
  const ay = GY;
  const parts = [];
  // runway (east–west)
  parts.push({ geo: B(220, 0.35, 28), color: 0x2f3037, x: ax, y: ay + 0.1, z: az });
  parts.push({ geo: B(200, 0.08, 0.6), color: 0xe8e8e2, x: ax, y: ay + 0.3, z: az });
  // threshold stripes
  for (let i = -4; i <= 4; i++) {
    parts.push({ geo: B(8, 0.06, 1.2), color: 0xe8e8e2, x: ax - 95, y: ay + 0.28, z: az + i * 2.4 });
    parts.push({ geo: B(8, 0.06, 1.2), color: 0xe8e8e2, x: ax + 95, y: ay + 0.28, z: az + i * 2.4 });
  }
  // taxi / apron
  parts.push({ geo: B(70, 0.3, 50), color: 0x3a3e45, x: ax - 20, y: ay + 0.12, z: az - 45 });
  // terminal: two floors, a glass front onto the apron under an overhanging roof
  const TX = ax - 20, TZ = az - 70, FACE = az - 62;
  parts.push({ geo: B(40, 9, 16), color: 0xd9d6cf, x: TX, y: ay + 4.5, z: TZ });
  parts.push({ geo: B(38.4, 7.2, 0.3), color: 0x35566e, x: TX, y: ay + 4.4, z: FACE - 0.05 });                 // tinted glass
  for (let k = 0; k <= 12; k++) parts.push({ geo: B(0.16, 7.2, 0.2), color: 0x2b2f36, x: TX - 19.2 + k * 3.2, y: ay + 4.4, z: FACE + 0.12 });   // mullions
  for (const y of [0.9, 4.3, 7.9]) parts.push({ geo: B(38.6, 0.18, 0.22), color: 0x2b2f36, x: TX, y: ay + y, z: FACE + 0.12 });
  parts.push({ geo: B(44, 0.5, 21), color: 0xeeece6, x: TX, y: ay + 9.3, z: TZ + 1.6 });                            // roof, reaching out over the front
  parts.push({ geo: B(44.2, 0.9, 0.3), color: 0x1f4d7a, x: TX, y: ay + 9.1, z: TZ + 12.1 });
  for (const dx of [-18, -6, 6, 18]) parts.push({ geo: new THREE.CylinderGeometry(0.28, 0.28, 9, 14), color: 0xf1f0ec, x: TX + dx, y: ay + 4.5, z: FACE + 3.2 });
  // tower
  parts.push({ geo: new THREE.CylinderGeometry(1.6, 2.0, 20, 16), color: 0xd8d4cc, x: ax + 15, y: ay + 10, z: az - 72 });
  parts.push({ geo: new THREE.CylinderGeometry(3.6, 3.0, 2.6, 8), color: 0x3a5a6e, x: ax + 15, y: ay + 21.3, z: az - 72 });
  parts.push({ geo: new THREE.CylinderGeometry(3.2, 3.9, 0.7, 8), color: 0xe8e6e1, x: ax + 15, y: ay + 22.9, z: az - 72 });
  // the jet bridge: out of the upper floor, round a turning drum, and across to the aeroplane's front left door.
  // (The New York jets are always the 37.6 m airliner, parked with the nose toward the terminal.)
  {
    const gx = ax - 8, doorX = gx + 1.95, doorZ = az - 39.2 - 12.33, BY = ay + 0.28 + 2.77;      // the door sill
    const rot = [gx + 12, doorZ - 3.2], cab = [doorX + 2.3, doorZ];
    const tube = (x0, z0, x1, z1, w, h, col) => { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); parts.push({ geo: B(w, h, l), color: col, x: (x0 + x1) / 2, y: BY + 1.25, z: (z0 + z1) / 2, ry: Math.atan2(dx, dz) }); };
    tube(rot[0], FACE, rot[0], rot[1], 2.9, 2.9, 0xd8dbe0);                                       // fixed tunnel from the terminal
    parts.push({ geo: new THREE.CylinderGeometry(2.2, 2.2, 3.1, 18), color: 0xc9cdd2, x: rot[0], y: BY + 1.25, z: rot[1] });
    parts.push({ geo: new THREE.CylinderGeometry(0.4, 0.55, BY - ay, 12), color: 0x8a8f96, x: rot[0], y: ay + (BY - ay) / 2, z: rot[1] });
    tube(rot[0] - 1.6, rot[1] + 0.6, cab[0] + 1.6, cab[1], 3.0, 3.0, 0xdfe2e6);                    // telescoping tunnel
    parts.push({ geo: B(2.8, 2.9, 3.2), color: 0xb9bec5, x: cab[0] + 0.4, y: BY + 1.25, z: cab[1] });   // cab
    parts.push({ geo: B(0.7, 2.6, 2.8), color: 0x2b2f36, x: cab[0] - 1.2, y: BY + 1.25, z: cab[1] });   // rubber canopy against the door
    for (const dz of [-1, 1]) parts.push({ geo: B(0.3, BY - ay, 0.3), color: 0x8a8f96, x: cab[0] + 2.2, y: ay + (BY - ay) / 2, z: cab[1] + dz });
    parts.push({ geo: B(0.6, 0.5, 2.8), color: 0xf2c12e, x: cab[0] + 2.2, y: ay + 0.75, z: cab[1] });
    for (const dz of [-1.1, 1.1]) parts.push({ geo: new THREE.CylinderGeometry(0.4, 0.4, 0.34, 14), color: 0x17181b, x: cab[0] + 2.2, y: ay + 0.68, z: cab[1] + dz, rz: Math.PI / 2 });
    // a baggage tug and carts, a fuel bowser, cones by the wing tips
    parts.push({ geo: B(1.4, 1.0, 2.4), color: 0xf2c12e, x: gx - 14, y: ay + 0.85, z: az - 52 }, { geo: B(1.2, 0.6, 1.0), color: 0x2b2f36, x: gx - 14, y: ay + 1.55, z: az - 52.4 });
    for (const k of [1, 2]) { parts.push({ geo: B(1.5, 0.15, 2.8), color: 0x4a4f57, x: gx - 14, y: ay + 0.85, z: az - 52 + k * 3.4 }); for (let n = 0; n < 4; n++) parts.push({ geo: B(0.55, 0.4, 0.75), color: [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a][(n + k) % 4], x: gx - 14.35 + (n % 2) * 0.7, y: ay + 1.13, z: az - 52 + k * 3.4 - 0.5 + (n > 1) * 1.0 }); }
    for (const [cx, cz] of [[gx - 19, az - 30], [gx + 19, az - 30], [gx, az - 19.5]]) parts.push({ geo: new THREE.ConeGeometry(0.22, 0.6, 10), color: 0xf2812e, x: cx, y: ay + 0.58, z: cz });
    // yellow lead-in line and the stop bar
    parts.push({ geo: B(0.3, 0.04, 34), color: 0xe7c63e, x: gx, y: ay + 0.29, z: az - 37 }, { geo: B(3, 0.04, 0.3), color: 0xe7c63e, x: gx, y: ay + 0.29, z: az - 54.5 });
    addBlocker(rot[0], (FACE + rot[1]) / 2, 0, 1.6, (rot[1] - FACE) / 2 + 2.2, ay + 1.2);        // the drum's post
  }

  // The security check: a walk-through arch and an agent's desk in front of the terminal, where you can reach it.
  // (The point was 6 m inside the terminal, which is one solid block: nobody on foot could get within the 5 m that
  // clears you, so once you had left the airport for the city there was no flying home.)
  const SEC = { x: ax - 28, z: az - 58.6 };
  for (const sx of [-1, 1]) parts.push({ geo: B(0.16, 2.2, 0.3), color: 0xdcdfe3, x: SEC.x + sx * 0.52, y: ay + 0.25 + 1.1, z: SEC.z });
  parts.push({ geo: B(1.36, 0.25, 0.3), color: 0xdcdfe3, x: SEC.x, y: ay + 0.25 + 2.32, z: SEC.z }, { geo: B(0.3, 0.06, 0.32), color: 0x3ddc84, x: SEC.x, y: ay + 0.25 + 2.48, z: SEC.z });
  parts.push({ geo: B(1.6, 1.05, 0.7), color: 0x1f4d7a, x: SEC.x + 2.1, y: ay + 0.25 + 0.525, z: SEC.z }, { geo: B(1.7, 0.05, 0.8), color: 0x2b2f36, x: SEC.x + 2.1, y: ay + 0.25 + 1.08, z: SEC.z });
  parts.push({ geo: B(1.6, 0.4, 0.06), color: 0xf2c12e, x: SEC.x + 2.1, y: ay + 0.25 + 0.7, z: SEC.z + 0.37 });   // the yellow band on the desk front
  addBlocker(SEC.x + 2.1, SEC.z, 0, 0.85, 0.4, ay + 1.3);

  root.add(staticMesh(parts));

  addWalkable(ax, az, 0, 110, 14, ay + 0.28);
  addWalkable(ax - 20, az - 45, 0, 35, 25, ay + 0.25);
  addWalkable(ax - 20, az - 70, 0, 20, 8, ay + 0.2);
  addBlocker(ax - 20, az - 70, 0, 20, 8, ay + 8);

  const face = signFace(512, 128, (ctx) => {
    ctx.fillStyle = '#1f4d7a';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEW YORK INTL', 256, 48);
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillText('✈  Flights to Texas hubs', 256, 95);
  });
  const board = new THREE.Mesh(B(16, 4, 0.3), face);
  board.position.set(ax - 20, ay + 11.8, az - 60.2);
  root.add(board);

  // gate parking (nose toward terminal = -Z local)
  const gate = { x: ax - 8, z: az - 39.2, yaw: Math.PI, y: ay };
  const runStart = { x: ax - 100, z: az };
  const runEnd = { x: ax + 100, z: az };
  const terminalFront = { x: ax - 20, z: az - 58 };

  return {
    id: 'ny_intl',
    name: 'New York International',
    city: 'NEW YORK',
    x: ax, z: az, y: ay,
    yaw: 0,
    gate,
    gates: [gate],
    runStart, runEnd,
    terminalFront,
    security: SEC,
  };
}
// =============================================================================
// PUBLIC ENTRY
// =============================================================================
export function buildNewYork(scene) {
  const root = new THREE.Group();
  root.name = 'newyork';
  scene.add(root);

  // ---- at load: the plan ----
  const lines = LINES.map((d) => {
    const table = new TrackTable(d.points.map(([x, y, z]) => [OX + x, y, OZ + z]), 4096);
    root.add(buildTrackMeshes(table, { closed: true }));       // (track.js draws rails only near the player)
    return { id: d.id, name: d.name, bullet: d.bullet, css: d.css, hex: d.color, color: d.css, stripe: d.color, table, stations: d.stations };
  });
  const subway = planNySubway(lines);
  const marks = planNyLandmarks();
  const streets = planNyStreets();
  const airport = buildNyAirport(root);                         // (the airport is not part of this rebuild)

  const table = lines[0].table, stops = lines[0].stops;
  const allStops = lines.flatMap((ln) => ln.stops.map((st) => ({ ...st, line: ln.name, lineId: ln.id, lineColor: ln.color })));
  // where "teleport to New York" puts you: the north end of Times Square
  const spawn = { x: OX + 4, z: wz(48), y: GY };
  const at = (lx, lz, dz = 0) => ({ x: wx(lx), z: wz(lz), photo: { x: wx(lx), z: wz(lz + dz) } });
  const timesSquare = { name: 'Times Square', ...at(0, 58, 6), neonMats: [] };
  const centralPark = { name: 'Central Park', x: OX, z: wz(-48), photo: { x: OX - 18, z: wz(-44) } };
  const spiderFilmSet = { name: 'Spider-Man Film Set', ...at(-111, 90, -2) };
  const { penn, grandCentral, liberty } = marks;
  const landmarks = [
    { name: 'Times Square', emoji: '🌃', x: timesSquare.x, z: timesSquare.z, photo: timesSquare.photo },
    { name: 'Central Park', emoji: '🌳', x: centralPark.x, z: centralPark.z, photo: centralPark.photo },
    { name: 'Grand Central', emoji: '🏛', x: grandCentral.x, z: grandCentral.z, photo: grandCentral.photo },
    { name: 'Spider-Man Film Set', emoji: '🕷', x: spiderFilmSet.x, z: spiderFilmSet.z, photo: spiderFilmSet.photo },
    { name: 'Statue of Liberty', emoji: '🗽', x: liberty.x, z: liberty.z, photo: liberty.photo },
    { name: 'Magic Park Cruise Port', emoji: '🛳', x: liberty.cruisePort.x, z: liberty.cruisePort.z, photo: liberty.cruisePort },
    { name: 'Penn Station', emoji: '🚂', x: penn.spawn.x, z: penn.spawn.z, photo: penn.spawn },
    { name: 'New York International', emoji: '✈', x: airport.terminalFront.x, z: airport.terminalFront.z, photo: airport.terminalFront },
  ];
  // the yellow train-spawn pads: one for the Broadway line, one for each line
  const spawnStation = { name: 'New York Subway', state: 'NY', table, x: spawn.x, z: spawn.z, s: stops[0] ? stops[0].s : 0 };
  const lineSpawnStations = lines.map((ln) => {
    const st0 = ln.stops[0];
    return { name: `${ln.name} Yard`, state: 'NY', table: ln.table, x: st0.kiosk.x, z: st0.kiosk.z, s: st0.s, lineId: ln.id, lineName: ln.name, color: ln.color };
  });

  // ---- on the first visit: everything you see ----
  let built = false, traffic = null, time = 0, torchMat = null, nightFx = null;
  function build() {
    built = true;
    buildNyGround(root, { lines, holes: subway.holes });
    drawNySubway(root, subway);
    buildNyFill(root, { wx, wz, GY, addBlocker });
    Object.assign(timesSquare, buildTimesSquare(root));
    buildCentralPark(root);
    buildSpiderManFilmSet(root);
    const lm = drawNyLandmarks(root, marks); torchMat = lm.torchMat; nightFx = lm.night;
    traffic = drawNyStreets(root, streets, { lines: subway.lines, holes: subway.holes, people: marks.people });
    batchCityStatics(scene);                                    // fold the towers into a few meshes, as at load
  }

  return {
    table, stops, lines, allStops, spawn, spawnStation, lineSpawnStations,
    penn, airport, timesSquare, centralPark, grandCentral, spiderFilmSet, liberty,
    cruisePort: liberty.cruisePort, landmarks,
    roadTables: streets.roadTables, parkedCars: streets.parkedCars,
    center: { x: OX, z: OZ }, origin: NY_ORIGIN,
    marker: { name: 'New York City', x: spawn.x, z: spawn.z, state: 'NY' },
    build() { if (!built) build(); },
    get built() { return built; },
    update(dt, eye) {                                           // eye: where the camera is (far districts are not drawn)
      if (!built) build();
      time += dt;
      traffic.update(dt, eye);
      // Times Square neon pulse
      const pulse = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.4));
      const pulse2 = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 3.1 + 1.2));
      const mats = timesSquare.neonMats || [];
      for (let i = 0; i < mats.length; i++) mats[i].emissiveIntensity = (i % 2 === 0) ? pulse : pulse2;
      if (torchMat) torchMat.emissiveIntensity = 1.3 + 0.35 * Math.sin(time * 4.5);
      if (nightFx) nightFx(CityBatch.GLOW.emissiveIntensity);
    },
  };
}
