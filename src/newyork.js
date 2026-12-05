// newyork.js — New York pocket world + Broadway Local + travel + landmarks.
//
// Far-away city island (separate from the Texas–CO–NM map).
// Phase 1: subway elevated + underground.
// Phase 2: NY airport (public plane), Penn Station Amtrak boarding.
// Phase 3: Times Square neon, Central Park, Grand Central hall, Statue of Liberty.
// Phase 4: street grid, NPC yellow cabs, driveable taxis, train spawn pad hooks.
// Phase 5: Spider-Man film set (midtown lot — green screen, facade, crane, trailer).
import * as THREE from 'three';
import { buildTower, buildBlock } from './gfx/city.js';
import { mergeParts, PART_MAT, mulberry32, lerp, wrap } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { addWalkable, addInterior, addBlocker } from './world.js';
import { buildNyFill } from './nycity.js';
import { buildCarModel } from './cars.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);

// --- far-away pocket origin (outside WORLD bounds = separate world feel) -------
export const NY_ORIGIN = { x: 12500, z: -7200 };
const OX = NY_ORIGIN.x;
const OZ = NY_ORIGIN.z;
const GY = 2.0;          // street / plaza level
const UG_Y = -10.5;      // underground railhead (matches Austin Metro depth feel)
const EL_Y = 11.5;       // elevated railhead (~9.5 m above street)
const PLAT_UG = UG_Y + 0.8;
const PLAT_EL = EL_Y + 0.8;
const ROOM_FLOOR = UG_Y - 0.5;
const ROOM_CEIL = UG_Y + 4.8;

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

const _pos = new THREE.Vector3();
const _tan = new THREE.Vector3();

function W(lx, y, lz) { return [OX + lx, y, OZ + lz]; }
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
// SUBWAY LINES — each is a closed loop with elevated +/or underground segments
// =============================================================================
// Line 1: Broadway (blue) — original loop, elevated north / underground south
const NY_POINTS_BROADWAY = [
  W(-120, EL_Y, -100), W(-80, EL_Y, -100), W(-40, EL_Y, -100),
  W(0, EL_Y, -100), W(40, EL_Y, -100), W(80, EL_Y, -100), W(120, EL_Y, -100),
  W(145, EL_Y, -80), W(155, EL_Y, -50), W(158, 6, -10), W(158, UG_Y, 30),
  W(158, UG_Y, 50), W(158, UG_Y, 70), W(158, UG_Y, 90),
  W(140, UG_Y, 115),
  W(100, UG_Y, 120), W(50, UG_Y, 120), W(0, UG_Y, 120), W(-50, UG_Y, 120), W(-100, UG_Y, 120),
  W(-140, UG_Y, 115), W(-158, UG_Y, 90), W(-158, UG_Y, 50),
  W(-158, 6, -10), W(-155, EL_Y, -50), W(-145, EL_Y, -80),
];

// Line 2: Lexington (green) — N–S loop west of Broadway, more underground
const NY_POINTS_LEXINGTON = [
  // north elevated (west of park)
  W(-95, EL_Y, -75), W(-70, EL_Y, -75), W(-45, EL_Y, -75),
  // NE ramp down
  W(-20, EL_Y, -60), W(-5, 4, -30), W(-5, UG_Y, 0),
  // east underground (mid-city)
  W(-5, UG_Y, 25), W(-5, UG_Y, 55), W(-5, UG_Y, 85),
  // SE corner
  W(-20, UG_Y, 105),
  // south underground
  W(-45, UG_Y, 110), W(-70, UG_Y, 110), W(-95, UG_Y, 110),
  // SW ramp up
  W(-115, UG_Y, 95), W(-125, UG_Y, 60), W(-125, 4, 10),
  W(-125, EL_Y, -30), W(-115, EL_Y, -60),
];

// Line 3: 7 Flushing (purple) — elevated park shuttle + one deep station
const NY_POINTS_SEVEN = [
  // fully elevated rectangle around Central Park north edge
  W(-55, EL_Y + 1.5, -125), W(-20, EL_Y + 1.5, -125), W(20, EL_Y + 1.5, -125), W(55, EL_Y + 1.5, -125),
  W(70, EL_Y + 1.5, -110), W(70, EL_Y + 1.5, -80), W(70, EL_Y + 1.5, -55),
  W(55, EL_Y + 1.5, -40), W(20, EL_Y + 1.5, -40), W(-20, EL_Y + 1.5, -40), W(-55, EL_Y + 1.5, -40),
  W(-70, EL_Y + 1.5, -55), W(-70, EL_Y + 1.5, -80), W(-70, EL_Y + 1.5, -110),
];

// Line 4: A Train (dark blue) — west of Penn + south of airport (clear of buildings)
// IMPORTANT: keep elevated segments out of Penn Station (~x−95) and the airport terminal/runway.
const NY_POINTS_A = [
  // west elevated corridor — well WEST of Penn hall/platforms (x≈−95…−123)
  W(-148, EL_Y, 5), W(-148, EL_Y, 40), W(-148, EL_Y, 75),
  // SW corner: ramp underground before midtown buildings / film set
  W(-135, EL_Y, 100), W(-110, 4, 125), W(-70, UG_Y, 145),
  // south underground (under streets, not through towers)
  W(-25, UG_Y, 155), W(25, UG_Y, 160), W(75, UG_Y, 168),
  // SE ramp up well EAST of terminal, then SOUTH of the runway (runway z≈200)
  W(120, UG_Y, 185), W(165, 5, 215), W(185, EL_Y, 245),
  // airport elevated: clearly south of runway/apron (not over taxiways)
  W(160, EL_Y, 260), W(100, EL_Y, 268), W(40, EL_Y, 268), W(-10, EL_Y, 255),
  // northwest back — stay south/west of film set + Penn before rejoining west corridor
  W(-55, EL_Y, 210), W(-105, EL_Y, 155), W(-135, EL_Y, 100), W(-148, EL_Y, 50),
];

// =============================================================================
// CITY SLAB + PLAZA + SKYLINE (chunky merged boxes)
// =============================================================================
function buildGroundAndPlaza(root) {
  const parts = [];
  // large city pad (player stands on walkable, not world terrain)
  parts.push({ geo: B(560, 0.6, 520), color: ASPHALT, x: OX, y: GY - 0.3, z: OZ });
  // sidewalk — wide open middle so the landmarks aren't jammed together
  parts.push({ geo: B(400, 0.25, 340), color: SIDEWALK, x: OX, y: GY + 0.05, z: OZ });
  // Broadway runs along the west side of the plaza, not through where you spawn
  parts.push({ geo: B(16, 0.14, 170), color: 0x3a3e48, x: OX - 42, y: GY + 0.1, z: wz(8) });
  for (let i = -7; i <= 7; i++) {
    parts.push({ geo: B(0.35, 0.06, 3.2), color: YELLOW, x: OX - 42, y: GY + 0.18, z: wz(8 + i * 11) });
  }

  root.add(staticMesh(parts));

  // walkable city floor so feet stick even though terrain mesh stops at WORLD edge
  addWalkable(OX, OZ, 0, 280, 260, GY);

  // welcome sign (updated for Phase 3 tour)
  const face = signFace(512, 280, (ctx) => {
    ctx.fillStyle = '#0a1a40';
    ctx.fillRect(0, 0, 512, 280);
    ctx.strokeStyle = '#ffd54a';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 488, 256);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEW YORK CITY', 256, 70);
    ctx.font = 'bold 24px Verdana, sans-serif';
    ctx.fillStyle = '#7ec8ff';
    ctx.fillText('Subway · Amtrak · Airport', 256, 125);
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillStyle = '#c8d0d8';
    ctx.fillText('Times Square · Central Park · Film Set', 256, 175);
    ctx.fillText('Grand Central · Statue of Liberty', 256, 215);
  });
  const board = new THREE.Mesh(B(10, 5.5, 0.25), [
    new THREE.MeshLambertMaterial({ color: 0x1a2744 }),
    new THREE.MeshLambertMaterial({ color: 0x1a2744 }),
    new THREE.MeshLambertMaterial({ color: 0x1a2744 }),
    new THREE.MeshLambertMaterial({ color: 0x1a2744 }),
    face,
    face,
  ]);
  board.position.set(OX - 48, GY + 4.5, wz(48));
  root.add(board);
  root.add(staticMesh([
    { geo: B(0.35, 4.8, 0.35), color: STEEL, x: OX - 52.5, y: GY + 2.4, z: wz(48) },
    { geo: B(0.35, 4.8, 0.35), color: STEEL, x: OX - 43.5, y: GY + 2.4, z: wz(48) },
  ]));
}

// Elevated / surface rail corridors (local xz). Towers must stay clear of these
// so trains don't clip through buildings. halfW is half-width of the keep-out strip.
const NY_RAIL_CORRIDORS = [
  // Broadway elevated north of park (z≈−100)
  { x0: -160, x1: 160, z0: -118, z1: -82 },
  // Broadway east elevated / ramp (x≈155)
  { x0: 135, x1: 175, z0: -90, z1: 20 },
  // Broadway west elevated / ramp (x≈−155)
  { x0: -175, x1: -135, z0: -90, z1: 20 },
  // Lexington elevated north (z≈−75)
  { x0: -110, x1: -30, z0: -95, z1: -55 },
  // Lexington west elevated (x≈−125)
  { x0: -145, x1: -105, z0: -70, z1: 20 },
  // 7 Flushing elevated rectangle
  { x0: -85, x1: 85, z0: -145, z1: -25 },
  // A Train west elevated (x≈−148) + airport south elevated
  { x0: -170, x1: -125, z0: -10, z1: 120 },
  { x0: -25, x1: 200, z0: 240, z1: 285 },
  { x0: 155, x1: 200, z0: 220, z1: 275 },
  // Landmark footprints (local)
  { x0: -120, x1: -70, z0: 5, z1: 50 },   // Penn Station
  { x0: 85, x1: 155, z0: 25, z1: 75 },     // Grand Central
  { x0: -35, x1: 35, z0: 30, z1: 90 },     // Times Square plaza
  { x0: -105, x1: -50, z0: 75, z1: 120 },  // Spider-Man film set
  { x0: 40, x1: 120, z0: 115, z1: 165 },   // Airport terminal / apron
  { x0: -30, x1: 190, z0: 185, z1: 220 },  // Airport runway strip
];

function hitsRailCorridor(x, z, halfW, halfD) {
  for (const c of NY_RAIL_CORRIDORS) {
    if (x + halfW > c.x0 && x - halfW < c.x1 && z + halfD > c.z0 && z - halfD < c.z1) return true;
  }
  return false;
}

function buildSkyline(root, rng) {
  const parts = [];
  const colors = [GLASS, STEEL, TAN, DARK, 0x8a96a4, 0x5a6a7a];
  // towers on the rim, with a real sidewalk between each one
  const rings = [
    ...Array.from({ length: 5 }, (_, i) => ({ x: -220, z: -120 + i * 52, w: 12 + rng() * 6, d: 12 + rng() * 6, h: 36 + rng() * 55 })),
    ...Array.from({ length: 5 }, (_, i) => ({ x: 220, z: -110 + i * 52, w: 12 + rng() * 6, d: 12 + rng() * 6, h: 32 + rng() * 60 })),
    ...Array.from({ length: 4 }, (_, i) => ({ x: -110 + i * 72, z: -200, w: 14 + rng() * 5, d: 12 + rng() * 5, h: 48 + rng() * 70 })),
    // south row leaves a gap in the middle so you can walk to the airport
    { x: -130, z: 148, w: 14, d: 14, h: 38 + rng() * 36 },
    { x: 140, z: 148, w: 14, d: 14, h: 40 + rng() * 32 },
  ];
  rings.push({ x: -200, z: -180, w: 16, d: 16, h: 120, spire: true });
  rings.push({ x: 200, z: -175, w: 18, d: 16, h: 100, glass: true });
  rings.push({ x: 205, z: 115, w: 15, d: 15, h: 78, steps: true });

  const tints = [0xd4e4f0, 0xf2e8d8, 0xe6eaee, 0xa9c2d6, 0xfff4e4, 0xcfdccf];
  let ti = 0;
  for (const t of rings) {
    // skip / nudge any tower that still lands in a rail or landmark keep-out
    if (hitsRailCorridor(t.x, t.z, t.w / 2 + 6, t.d / 2 + 6)) continue;
    const k = rng();
    const x = wx(t.x), z = wz(t.z);
    const h = t.h * 1.5;                       // Manhattan is tall
    const tower = buildTower({
      w: t.w + 3, d: t.d + 3, h,
      style: t.glass || k < 0.5 ? 'glass' : k < 0.85 ? 'office' : 'brick',
      tint: tints[ti % tints.length], variant: ti % 3,
      crown: t.spire ? 'spire' : t.steps ? 'step' : k < 0.3 ? 'step' : k < 0.5 ? 'slab' : 'flat',
      seed: 3000 + ti,
    });
    tower.position.set(x, GY, z);
    root.add(tower);
    addBlocker(x, z, 0, t.w / 2 + 3.3, t.d / 2 + 3.3, GY + h);
    ti++;
  }

  root.add(staticMesh(parts));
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
// GRAND CENTRAL — beaux-arts hall exterior above the subway entrance
// =============================================================================
function buildGrandCentral(root) {
  const gx = wx(115), gz = wz(50);
  const parts = [];

  // main hall mass
  parts.push({ geo: B(42, 14, 28), color: 0xe8dcc4, x: gx, y: GY + 7, z: gz });
  // arched windows
  for (const dx of [-12, 0, 12]) {
    parts.push({ geo: B(6, 8, 0.4), color: 0x7ec8e8, x: gx + dx, y: GY + 7, z: gz + 14.2 });
  }
  // cornice + roof
  parts.push({ geo: B(46, 1.2, 32), color: 0xc9b896, x: gx, y: GY + 14.5, z: gz });
  parts.push({ geo: B(20, 6, 16), color: 0xddd0b0, x: gx, y: GY + 18, z: gz });
  // clock face (flat disk on facade)
  parts.push({ geo: B(5.2, 5.2, 0.4), color: 0xf5f0e0, x: gx, y: GY + 18, z: gz + 8.2 });
  parts.push({ geo: B(0.25, 2.0, 0.2), color: DARK, x: gx, y: GY + 18.8, z: gz + 8.4 }); // hour hand
  parts.push({ geo: B(1.6, 0.25, 0.2), color: DARK, x: gx + 0.6, y: GY + 18, z: gz + 8.4 }); // minute
  // columns at entrance
  for (const dx of [-14, -7, 7, 14]) {
    parts.push({ geo: CYL(0.9, 1.0, 10, 8), color: 0xd8c8a0, x: gx + dx, y: GY + 5, z: gz + 12 });
  }
  // statue plinth on roof (Mercury-ish blob)
  parts.push({ geo: B(3, 2, 3), color: 0xc0a060, x: gx, y: GY + 22, z: gz });
  parts.push({ geo: CYL(0.4, 0.6, 4, 6), color: 0xb89450, x: gx, y: GY + 25, z: gz });
  // steps
  for (let s = 0; s < 4; s++) {
    parts.push({
      geo: B(20 - s * 0.5, 0.35, 2.2), color: 0xd0c4a8,
      x: gx, y: GY + 0.2 + s * 0.35, z: gz + 16 + s * 1.5,
    });
  }
  // side wings
  parts.push({ geo: B(14, 10, 18), color: 0xe0d4b8, x: gx - 28, y: GY + 5, z: gz });
  parts.push({ geo: B(14, 10, 18), color: 0xe0d4b8, x: gx + 28, y: GY + 5, z: gz });

  root.add(staticMesh(parts));
  addWalkable(gx, gz + 18, 0, 12, 8, GY + 0.15);
  addBlocker(gx, gz, 0, 21, 14, GY + 15);
  addBlocker(gx - 28, gz, 0, 7, 9, GY + 10);
  addBlocker(gx + 28, gz, 0, 7, 9, GY + 10);

  const face = signFace(512, 128, (ctx) => {
    ctx.fillStyle = '#3a3020';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#f2e6c8';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GRAND CENTRAL', 256, 48);
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.fillText('Terminal  ·  Subway below', 256, 95);
  });
  const board = new THREE.Mesh(B(16, 4, 0.3), face);
  board.position.set(gx, GY + 12, gz + 14.4);
  root.add(board);

  return {
    name: 'Grand Central',
    x: gx, z: gz + 18,
    photo: { x: gx, z: gz + 20 },
  };
}

// =============================================================================
// SPIDER-MAN FILM SET — midtown backlot (green screen, facade, crane, trailer)
// =============================================================================
function buildSpiderManFilmSet(root) {
  // west midtown lot — east of A-train west elev (x≈−148), north of ramp zone
  const cx = wx(-55);
  const cz = wz(85);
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
// HARBOR + STATUE OF LIBERTY + DISNEY CRUISE PORT
// =============================================================================
function buildLibertyHarbor(root) {
  const parts = [];
  // expand east harbor water (big enough for the Disney cruise to sail)
  parts.push({ geo: B(120, 0.2, 280), color: WATER, x: wx(245), y: GY - 0.5, z: OZ - 20 });
  // quay / waterfront promenade
  parts.push({ geo: B(14, 0.55, 220), color: 0x7a7264, x: wx(175), y: GY + 0.2, z: OZ - 10 });
  parts.push({ geo: B(3, 1.2, 220), color: 0x5a5548, x: wx(182), y: GY + 0.7, z: OZ - 10 }); // rail wall
  // pier out to island
  parts.push({ geo: B(8, 0.45, 55), color: 0x8a7a5a, x: wx(205), y: GY + 0.25, z: wz(40) });
  for (const pz of [20, 40, 55]) {
    parts.push({ geo: B(1.2, 3.5, 1.2), color: 0x5a4a30, x: wx(202), y: GY - 1.2, z: wz(pz) });
    parts.push({ geo: B(1.2, 3.5, 1.2), color: 0x5a4a30, x: wx(208), y: GY - 1.2, z: wz(pz) });
  }
  // ferry dock shed
  parts.push({ geo: B(10, 4, 8), color: 0xc8b898, x: wx(178), y: GY + 2.2, z: wz(40) });
  parts.push({ geo: B(11, 0.3, 9), color: 0x4a6a8a, x: wx(178), y: GY + 4.4, z: wz(40) });

  // ----- Disney Cruise Terminal (south end of quay) -----
  const tx = wx(170), tz = wz(-40);
  parts.push({ geo: B(28, 8, 18), color: 0xf2f1ea, x: tx, y: GY + 4, z: tz });
  parts.push({ geo: B(30, 0.5, 20), color: 0x003087, x: tx, y: GY + 8.3, z: tz });
  parts.push({ geo: B(12, 5, 0.4), color: 0x7ec8e8, x: tx, y: GY + 4, z: tz + 9.2 });
  parts.push({ geo: B(4, 4.5, 0.5), color: 0x1a2744, x: tx - 6, y: GY + 2.4, z: tz + 9.2 });
  // red/yellow Disney-ish accent band
  parts.push({ geo: B(28.2, 0.6, 18.2), color: 0xc8102e, x: tx, y: GY + 7.5, z: tz });
  parts.push({ geo: B(28.2, 0.35, 18.2), color: 0xffd100, x: tx, y: GY + 7.0, z: tz });
  // terminal canopy toward ship
  parts.push({ geo: B(20, 0.35, 12), color: 0x003087, x: wx(190), y: GY + 5.5, z: wz(-40) });
  for (const oz of [-48, -40, -32]) {
    parts.push({ geo: B(0.4, 5.2, 0.4), color: STEEL, x: wx(182), y: GY + 2.6, z: wz(oz) });
  }
  // bollards along cruise berth
  for (let i = -4; i <= 4; i++) {
    parts.push({
      geo: CYL(0.3, 0.35, 1.0, 8), color: 0x33363b,
      x: wx(182), y: GY + 0.7, z: wz(-40 + i * 8),
    });
  }
  // luggage carts / props
  for (const [lx, lz] of [[-8, -6], [-4, -8], [2, -5]]) {
    parts.push({ geo: B(1.4, 1.2, 2.0), color: 0x003087, x: tx + lx, y: GY + 0.8, z: tz + lz });
    parts.push({ geo: B(1.5, 0.15, 2.1), color: 0xffd100, x: tx + lx, y: GY + 1.5, z: tz + lz });
  }

  // Liberty Island
  const ix = wx(250), iz = wz(40);
  parts.push({ geo: CYL(22, 24, 2.5, 14), color: 0x6a8a4a, x: ix, y: GY - 0.2, z: iz });
  parts.push({ geo: CYL(18, 18, 1.2, 12), color: 0x5a7a3a, x: ix, y: GY + 1.0, z: iz });
  // star fort base (chunky octagon-ish)
  parts.push({ geo: B(16, 3.5, 16), color: 0xa09070, x: ix, y: GY + 2.5, z: iz });
  parts.push({ geo: B(18, 0.6, 18), color: 0x908060, x: ix, y: GY + 4.4, z: iz });

  // Statue — chunky green figure
  const copper = 0x3d8b7a;
  const copperDk = 0x2a6a5a;
  // pedestal
  parts.push({ geo: B(8, 10, 8), color: 0xd8c8a0, x: ix, y: GY + 9.5, z: iz });
  parts.push({ geo: B(9.5, 1.2, 9.5), color: 0xc8b890, x: ix, y: GY + 15, z: iz });
  // robe body
  parts.push({ geo: CYL(2.8, 3.4, 12, 10), color: copper, x: ix, y: GY + 22, z: iz });
  // shoulders / head
  parts.push({ geo: B(5.5, 3.5, 3.5), color: copper, x: ix, y: GY + 29.5, z: iz });
  parts.push({ geo: CYL(1.6, 1.8, 3.2, 8), color: copper, x: ix, y: GY + 32.5, z: iz });
  // crown spikes
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    parts.push({
      geo: B(0.35, 2.2, 0.35), color: copperDk,
      x: ix + Math.cos(a) * 1.5, y: GY + 34.8, z: iz + Math.sin(a) * 1.5,
    });
  }
  // raised torch arm (stepped boxes — mergeParts has no rx)
  parts.push({ geo: B(1.3, 5, 1.3), color: copper, x: ix + 2.8, y: GY + 29, z: iz });
  parts.push({ geo: B(1.2, 4, 1.2), color: copper, x: ix + 3.8, y: GY + 32.5, z: iz - 0.8 });
  // tablet in left hand
  parts.push({ geo: B(0.6, 4, 2.2), color: copperDk, x: ix - 2.8, y: GY + 26, z: iz + 0.5 });

  // little ferry boat at pier
  parts.push({ geo: B(6, 2.2, 14), color: 0xe8e8e2, x: wx(205), y: GY + 0.8, z: wz(70) });
  parts.push({ geo: B(5, 2.5, 6), color: 0x1f5fd6, x: wx(205), y: GY + 2.8, z: wz(68) });
  parts.push({ geo: B(0.4, 4, 0.4), color: STEEL, x: wx(205), y: GY + 4.5, z: wz(66) });

  // Brooklyn Bridge-ish towers on south harbor
  for (const bz of [-50, -20]) {
    parts.push({ geo: B(4, 22, 3), color: 0x8a9098, x: wx(195), y: GY + 11, z: wz(bz) });
    parts.push({ geo: B(5, 3, 4), color: 0x6a7078, x: wx(195), y: GY + 23, z: wz(bz) });
    // gothic arch hole suggestion
    parts.push({ geo: B(2, 6, 0.5), color: 0x4a5058, x: wx(195), y: GY + 8, z: wz(bz) + 1.8 });
  }
  // suspension cables (long thin boxes)
  parts.push({ geo: B(0.25, 0.25, 32), color: STEEL, x: wx(195), y: GY + 20, z: wz(-35) });

  root.add(staticMesh(parts));

  addWalkable(wx(175), OZ - 10, 0, 7, 110, GY + 0.35);
  addWalkable(wx(205), wz(40), 0, 4, 28, GY + 0.4);
  addWalkable(tx, tz, 0, 14, 9, GY + 0.15);
  addWalkable(wx(190), wz(-40), 0, 10, 6, GY + 0.2);
  addWalkable(ix, iz, 0, 16, 16, GY + 1.2);
  addWalkable(ix, iz, 0, 5, 5, GY + 4.6); // fort top / pedestal approach
  addBlocker(ix, iz, 0, 4.2, 4.2, GY + 15); // pedestal solid
  addBlocker(tx, tz, 0, 14, 9, GY + 8);

  // torch as bright mesh
  const torchMat = new THREE.MeshLambertMaterial({
    color: 0xfff2a0, emissive: 0xffaa33, emissiveIntensity: 0.85, flatShading: true,
  });
  const torch = new THREE.Mesh(B(2.0, 2.4, 2.0), torchMat);
  torch.position.set(ix + 4.5, GY + 35.2, iz - 1.5);
  root.add(torch);

  const face = signFace(384, 128, (ctx) => {
    ctx.fillStyle = '#0a3040';
    ctx.fillRect(0, 0, 384, 128);
    ctx.fillStyle = '#7fe39a';
    ctx.font = 'bold 32px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STATUE OF LIBERTY', 192, 48);
    ctx.fillStyle = '#c8d0d8';
    ctx.font = '20px Verdana, sans-serif';
    ctx.fillText('Liberty Island  ·  photo spot!', 192, 95);
  });
  const board = new THREE.Mesh(B(10, 3.2, 0.25), face);
  board.position.set(ix, GY + 6, iz + 20);
  root.add(board);

  // ferry sign on pier
  const ferryFace = signFace(256, 64, (ctx) => {
    ctx.fillStyle = '#1f5fd6';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⛴  FERRY → LIBERTY', 128, 34);
  });
  const ferrySign = new THREE.Mesh(B(6, 1.5, 0.15), ferryFace);
  ferrySign.position.set(wx(178), GY + 5.2, wz(40));
  root.add(ferrySign);

  // Disney Cruise Terminal sign
  const disneyFace = signFace(512, 160, (ctx) => {
    ctx.fillStyle = '#003087';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffd100';
    ctx.fillRect(0, 0, 512, 12);
    ctx.fillRect(0, 148, 512, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DISNEY CRUISE', 256, 55);
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillStyle = '#ffd100';
    ctx.fillText('New York Terminal  ·  Board the Magic!', 256, 110);
  });
  const disneySign = new THREE.Mesh(B(14, 4.2, 0.3), disneyFace);
  disneySign.position.set(tx, GY + 10.5, tz + 9.3);
  root.add(disneySign);

  return {
    name: 'Statue of Liberty',
    x: ix, z: iz + 12,
    photo: { x: ix + 8, z: iz + 14 },
    torchMat,
    pier: { x: wx(205), z: wz(40) },
    cruisePort: { x: tx + 4, z: tz + 12, name: 'Disney Cruise Port' },
  };
}

// =============================================================================
// ELEVATED STRUCTURE (columns + deck under elevated rail)
// =============================================================================
function buildElevatedStructure(root, table) {
  const parts = [];
  const n = Math.max(24, Math.round(table.L / 6));
  for (let i = 0; i < n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    if (_pos.y < EL_Y - 2) continue; // only elevated stretch
    const yaw = Math.atan2(_tan.x, _tan.z);
    // deck
    parts.push({
      geo: B(5.2, 0.45, 6.2), color: CONCRETE,
      x: _pos.x, y: _pos.y - 0.55, z: _pos.z, ry: yaw,
    });
    // columns every other sample
    if (i % 2 === 0) {
      const colH = _pos.y - 0.8 - GY;
      if (colH > 1) {
        parts.push({
          geo: B(0.7, colH, 0.7), color: STEEL,
          x: _pos.x + Math.cos(yaw) * 1.6, y: GY + colH / 2, z: _pos.z - Math.sin(yaw) * 1.6,
        });
        parts.push({
          geo: B(0.7, colH, 0.7), color: STEEL,
          x: _pos.x - Math.cos(yaw) * 1.6, y: GY + colH / 2, z: _pos.z + Math.sin(yaw) * 1.6,
        });
      }
    }
  }
  if (parts.length) root.add(staticMesh(parts));
}

// =============================================================================
// TUNNEL shell for underground stretches
// =============================================================================
function buildUndergroundTunnel(root, table, ugSpans) {
  const n = Math.max(20, Math.round(table.L / 4));
  const verts = new Float32Array((n + 1) * 6 * 3);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    let rx = _tan.z, rz = -_tan.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const yB = _pos.y - 0.3, yT = _pos.y + 4.3;
    const o = i * 18;
    verts[o + 0] = _pos.x - rx * 3.4; verts[o + 1] = yB; verts[o + 2] = _pos.z - rz * 3.4;
    verts[o + 3] = _pos.x - rx * 3.4; verts[o + 4] = yT; verts[o + 5] = _pos.z - rz * 3.4;
    verts[o + 6] = _pos.x + rx * 3.4; verts[o + 7] = yB; verts[o + 8] = _pos.z + rz * 3.4;
    verts[o + 9] = _pos.x + rx * 3.4; verts[o + 10] = yT; verts[o + 11] = _pos.z + rz * 3.4;
    verts[o + 12] = _pos.x - rx * 3.5; verts[o + 13] = yT; verts[o + 14] = _pos.z - rz * 3.5;
    verts[o + 15] = _pos.x + rx * 3.5; verts[o + 16] = yT; verts[o + 17] = _pos.z + rz * 3.5;
  }
  const inSpan = (s) => {
    for (const sp of ugSpans) {
      let d = Math.abs(s - sp.s);
      d = Math.min(d, table.L - d);
      if (d < sp.half) return true;
    }
    return false;
  };
  const idx = [];
  for (let i = 0; i < n; i++) {
    const sMid = ((i + 0.5) / n) * table.L;
    table.posAt(sMid, _pos);
    // only underground, and skip station room gaps
    if (_pos.y > UG_Y + 3) continue;
    if (inSpan(sMid)) continue;
    const a = i * 6, b = a + 6;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
    idx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
    idx.push(a + 4, b + 4, a + 5, a + 5, b + 4, b + 5);
  }
  if (!idx.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({
    color: 0x4a4a50, flatShading: true, side: THREE.DoubleSide,
  }));
  mesh.receiveShadow = true;
  root.add(mesh);

  // strip lights
  const lightParts = [];
  for (let s = 8; s < table.L; s += 16) {
    table.posAt(s, _pos);
    if (_pos.y > UG_Y + 3 || inSpan(s)) continue;
    table.tanAt(s, _tan);
    const yaw = Math.atan2(_tan.x, _tan.z);
    lightParts.push({
      geo: B(0.45, 0.1, 3.2), color: 0xddeeff,
      x: _pos.x, y: _pos.y + 4.0, z: _pos.z, ry: yaw,
    });
  }
  if (lightParts.length) {
    const lm = staticMesh(lightParts);
    lm.material = new THREE.MeshLambertMaterial({
      color: 0xddeeff, emissive: 0x99aabb, flatShading: true,
    });
    root.add(lm);
  }
}

// =============================================================================
// STATIONS
// =============================================================================
function stationNameMat(name, css) {
  return signFace(512, 96, (ctx) => {
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.toUpperCase(), 256, 50);
  });
}

function buildElevatedStation(root, table, def) {
  // outdoor platform beside elevated track
  const s = table.closestS(def.anchor[0], def.anchor[1]);
  table.posAt(s, _pos);
  table.tanAt(s, _tan);
  const th = Math.hypot(_tan.x, _tan.z) || 1;
  const tx = _tan.x / th, tz = _tan.z / th;
  const rx = tz, rz = -tx;
  const yaw = Math.atan2(tx, tz);
  // platform on +right side (toward park / city center)
  const side = def.side || 1;
  const ux = rx * side, uz = rz * side;
  const cx = _pos.x + ux * 4.2;
  const cz = _pos.z + uz * 4.2;
  const platY = PLAT_EL;

  const parts = [
    { geo: B(5.5, 0.5, 28), color: 0xc3c8cc, x: cx, y: platY - 0.25, z: cz, ry: yaw },
    { geo: B(0.45, 0.08, 28), color: YELLOW, x: cx - ux * 2.3, y: platY + 0.02, z: cz - uz * 2.3, ry: yaw },
    // canopy
    { geo: B(6.2, 0.2, 26), color: MTA_BLUE, x: cx, y: platY + 3.4, z: cz, ry: yaw },
    { geo: B(0.25, 3.2, 0.25), color: STEEL, x: cx + ux * 2, y: platY + 1.6, z: cz + tx * 10, ry: yaw },
    { geo: B(0.25, 3.2, 0.25), color: STEEL, x: cx + ux * 2, y: platY + 1.6, z: cz - tx * 10, ry: yaw },
    { geo: B(0.25, 3.2, 0.25), color: STEEL, x: cx - ux * 1.5, y: platY + 1.6, z: cz + tx * 10, ry: yaw },
    { geo: B(0.25, 3.2, 0.25), color: STEEL, x: cx - ux * 1.5, y: platY + 1.6, z: cz - tx * 10, ry: yaw },
    // benches
    { geo: B(0.7, 0.2, 3.5), color: MTA_ORANGE, x: cx + ux * 1.5, y: platY + 0.45, z: cz + tx * 4, ry: yaw },
    { geo: B(0.7, 0.2, 3.5), color: MTA_ORANGE, x: cx + ux * 1.5, y: platY + 0.45, z: cz - tx * 4, ry: yaw },
  ];
  root.add(staticMesh(parts));

  // name board
  const face = stationNameMat(def.name, def.css);
  const board = new THREE.Mesh(B(6, 1.1, 0.12), face);
  board.position.set(cx + ux * 0.5, platY + 2.8, cz);
  board.rotation.y = yaw;
  root.add(board);

  addWalkable(cx, cz, yaw, 2.8, 14, platY);

  // stairs from street up to platform (toward city center)
  const stairParts = [];
  const steps = 14;
  const stairDirX = (OX - cx);
  const stairDirZ = (OZ - cz);
  let sdx = stairDirX, sdz = stairDirZ;
  const sdl = Math.hypot(sdx, sdz) || 1;
  sdx /= sdl; sdz /= sdl;
  // if station is north of center, stairs go south toward park
  for (let i = 0; i < steps; i++) {
    const t = 2 + i * 1.1;
    const y = GY + (platY - GY) * (i / (steps - 1));
    const sx = cx + sdx * t;
    const sz = cz + sdz * t;
    stairParts.push({ geo: B(2.6, 0.22, 1.0), color: i % 2 ? 0x9aa1a8 : 0x8d939a, x: sx, y: y - 0.05, z: sz });
    addWalkable(sx, sz, Math.atan2(sdx, sdz), 1.3, 0.55, y);
  }
  // street kiosk at foot of stairs
  const kx = cx + sdx * (2 + steps * 1.1 + 2);
  const kz = cz + sdz * (2 + steps * 1.1 + 2);
  stairParts.push({ geo: B(3.2, 0.15, 3.2), color: MTA_BLUE, x: kx, y: GY + 2.7, z: kz });
  stairParts.push({ geo: B(0.25, 2.7, 0.25), color: STEEL, x: kx - 1.4, y: GY + 1.35, z: kz - 1.4 });
  stairParts.push({ geo: B(0.25, 2.7, 0.25), color: STEEL, x: kx + 1.4, y: GY + 1.35, z: kz - 1.4 });
  stairParts.push({ geo: B(0.25, 2.7, 0.25), color: STEEL, x: kx - 1.4, y: GY + 1.35, z: kz + 1.4 });
  stairParts.push({ geo: B(0.25, 2.7, 0.25), color: STEEL, x: kx + 1.4, y: GY + 1.35, z: kz + 1.4 });
  root.add(staticMesh(stairParts));

  // M globe at kiosk
  const mFace = signFace(128, 128, (ctx) => {
    ctx.fillStyle = '#0039a6';
    ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 80px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 70);
  });
  const mBall = new THREE.Mesh(B(1.4, 1.4, 0.15), mFace);
  mBall.position.set(kx, GY + 3.6, kz);
  root.add(mBall);

  return { name: def.name, s, x: cx, z: cz, kind: 'elevated', kiosk: { x: kx, z: kz } };
}

function buildUndergroundStation(root, table, def) {
  const s = table.closestS(def.anchor[0], def.anchor[1]);
  table.posAt(s, _pos);
  table.tanAt(s, _tan);
  const th = Math.hypot(_tan.x, _tan.z) || 1;
  const tx = _tan.x / th, tz = _tan.z / th;
  const rx = tz, rz = -tx;
  const yaw = Math.atan2(tx, tz);
  const side = def.side || -1; // toward city center by default
  const ux = rx * side, uz = rz * side;
  const cx = _pos.x + ux * 4.5;
  const cz = _pos.z + uz * 4.5;
  const platY = PLAT_UG;
  const accent = def.accent;

  const parts = [
    // platform
    { geo: B(6, 0.7, 32), color: 0xc3c8cc, x: cx, y: platY - 0.35, z: cz, ry: yaw },
    { geo: B(0.45, 0.08, 32), color: YELLOW, x: cx - ux * 2.5, y: platY + 0.02, z: cz - uz * 2.5, ry: yaw },
    // room walls / ceiling
    { geo: B(11, 0.35, 36), color: 0xdfe4e6, x: cx - ux * 1.5, y: ROOM_CEIL, z: cz, ry: yaw },
    { geo: B(0.4, 5.0, 36), color: 0xe9edef, x: cx + ux * 3.2, y: ROOM_FLOOR + 2.5, z: cz, ry: yaw },
    { geo: B(0.4, 5.0, 36), color: 0xe9edef, x: cx - ux * 6.5, y: ROOM_FLOOR + 2.5, z: cz, ry: yaw },
    // end walls (open over track)
    { geo: B(8, 5.0, 0.4), color: 0xe9edef, x: cx + ux * 0.5, y: ROOM_FLOOR + 2.5, z: cz + tx * 18, ry: yaw },
    { geo: B(8, 5.0, 0.4), color: 0xe9edef, x: cx + ux * 0.5, y: ROOM_FLOOR + 2.5, z: cz - tx * 18, ry: yaw },
    // accent columns
    { geo: B(0.55, 4.4, 0.55), color: accent, x: cx + ux * 0.5, y: ROOM_FLOOR + 2.2, z: cz + tx * 8, ry: yaw },
    { geo: B(0.55, 4.4, 0.55), color: accent, x: cx + ux * 0.5, y: ROOM_FLOOR + 2.2, z: cz - tx * 8, ry: yaw },
    // benches
    { geo: B(0.9, 0.22, 4), color: accent, x: cx + ux * 2.2, y: platY + 0.4, z: cz + tx * 6, ry: yaw },
    { geo: B(0.9, 0.22, 4), color: accent, x: cx + ux * 2.2, y: platY + 0.4, z: cz - tx * 6, ry: yaw },
    // tile accent band
    { geo: B(0.12, 0.9, 30), color: accent, x: cx + ux * 3.0, y: ROOM_FLOOR + 1.2, z: cz, ry: yaw },
  ];
  root.add(staticMesh(parts));

  const face = stationNameMat(def.name, def.css);
  const board = new THREE.Mesh(B(7, 1.2, 0.12), face);
  board.position.set(cx + ux * 1.2, platY + 2.6, cz);
  board.rotation.y = yaw + (side < 0 ? Math.PI : 0);
  root.add(board);

  addWalkable(cx, cz, yaw, 3, 16, platY);
  addInterior(cx - ux * 1.5, cz, yaw, 7, 19, ROOM_FLOOR, ROOM_CEIL);

  // stairs up to street kiosk
  const kiosk = def.kiosk;
  const kx = kiosk[0], kz = kiosk[1];
  const stairParts = [];
  const steps = 16;
  const drop = platY - GY;
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1);
    const sx = lerp(cx + ux * 2.5, kx, u);
    const sz = lerp(cz + uz * 2.5, kz, u);
    const y = platY - drop * u;
    stairParts.push({
      geo: B(2.4, 0.2, 1.0), color: i % 2 ? 0x9aa1a8 : 0x8d939a,
      x: sx, y: y - 0.05, z: sz,
    });
    addWalkable(sx, sz, 0, 1.2, 0.55, y);
  }
  // corridor shell around mid stairs
  for (let i = 2; i < steps - 2; i += 2) {
    const u = i / (steps - 1);
    const sx = lerp(cx + ux * 2.5, kx, u);
    const sz = lerp(cz + uz * 2.5, kz, u);
    const y = platY - drop * u;
    stairParts.push({ geo: B(3.2, 2.8, 0.25), color: CONCRETE, x: sx + 1.6, y: y + 1.4, z: sz });
    stairParts.push({ geo: B(3.2, 2.8, 0.25), color: CONCRETE, x: sx - 1.6, y: y + 1.4, z: sz });
    stairParts.push({ geo: B(3.4, 0.2, 2.2), color: CONCRETE, x: sx, y: y + 2.9, z: sz });
  }
  // street kiosk
  stairParts.push({ geo: B(3.6, 0.18, 3.6), color: accent, x: kx, y: GY + 2.85, z: kz });
  for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
    stairParts.push({ geo: B(0.28, 2.85, 0.28), color: STEEL, x: kx + dx, y: GY + 1.4, z: kz + dz });
  }
  stairParts.push({ geo: B(3.4, 0.12, 0.12), color: YELLOW, x: kx, y: GY + 0.15, z: kz });
  root.add(staticMesh(stairParts));

  const mFace = signFace(128, 128, (ctx) => {
    ctx.fillStyle = '#0039a6';
    ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 80px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 70);
  });
  const mBall = new THREE.Mesh(B(1.5, 1.5, 0.15), mFace);
  mBall.position.set(kx, GY + 3.8, kz);
  root.add(mBall);

  // label pole
  const label = signFace(256, 64, (ctx) => {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.name, 128, 34);
  });
  const lab = new THREE.Mesh(B(3.2, 0.8, 0.1), label);
  lab.position.set(kx, GY + 2.2, kz + 1.9);
  root.add(lab);

  return { name: def.name, s, x: cx, z: cz, kind: 'underground', kiosk: { x: kx, z: kz } };
}

// =============================================================================
// PENN STATION (Amtrak boarding) — west side of plaza
// =============================================================================
function buildPennStation(root) {
  // east of A-train elevated corridor (x≈−148) so Amtrak hall never intersects subway
  const px = wx(-85), pz = wz(20);
  const parts = [];
  // grand classical hall
  parts.push({ geo: B(36, 10, 22), color: 0xe8e2d4, x: px, y: GY + 5, z: pz });
  parts.push({ geo: B(38, 0.5, 24), color: 0x0055a4, x: px, y: GY + 10.3, z: pz });
  parts.push({ geo: B(8, 5, 0.4), color: 0x9fd8f0, x: px, y: GY + 4, z: pz + 11.1 });
  parts.push({ geo: B(4, 4.5, 0.5), color: 0x2a3038, x: px - 8, y: GY + 2.3, z: pz + 11.1 });
  // columns
  for (const dx of [-12, -4, 4, 12]) {
    parts.push({ geo: CYL(0.7, 0.7, 9, 8), color: 0xd8d0c0, x: px + dx, y: GY + 4.5, z: pz + 10 });
  }
  // platform under canopy behind hall
  parts.push({ geo: B(10, 0.5, 40), color: 0xb8b8b0, x: px - 22, y: GY + 0.9, z: pz });
  parts.push({ geo: B(0.45, 0.1, 40), color: YELLOW, x: px - 18, y: GY + 1.18, z: pz });
  parts.push({ geo: B(9, 0.25, 38), color: 0x0055a4, x: px - 22, y: GY + 5.0, z: pz });
  for (const dz of [-14, 0, 14]) {
    parts.push({ geo: B(0.3, 3.8, 0.3), color: STEEL, x: px - 18.5, y: GY + 2.8, z: pz + dz });
    parts.push({ geo: B(0.3, 3.8, 0.3), color: STEEL, x: px - 25.5, y: GY + 2.8, z: pz + dz });
  }
  // parked Amtrak silver consist
  parts.push({ geo: B(2.8, 3.2, 16), color: 0xc8ccd2, x: px - 28, y: GY + 2.0, z: pz + 8 });
  parts.push({ geo: B(2.9, 0.4, 15), color: 0x0055a4, x: px - 28, y: GY + 1.1, z: pz + 8 });
  parts.push({ geo: B(2.9, 0.35, 15), color: 0xc8102e, x: px - 28, y: GY + 3.0, z: pz + 8 });
  for (let i = 0; i < 2; i++) {
    parts.push({ geo: B(2.7, 3.3, 13), color: 0xc8ccd2, x: px - 28, y: GY + 2.0, z: pz - 8 - i * 14 });
    parts.push({ geo: B(2.85, 0.4, 12), color: 0x0055a4, x: px - 28, y: GY + 1.1, z: pz - 8 - i * 14 });
  }
  root.add(staticMesh(parts));

  addWalkable(px, pz, 0, 18, 11, GY + 0.1);
  addWalkable(px - 22, pz, 0, 5, 20, GY + 1.15);
  addBlocker(px, pz, 0, 18, 11, GY + 10);

  const face = signFace(512, 128, (ctx) => {
    ctx.fillStyle = '#0055a4';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PENN STATION', 256, 48);
    ctx.font = 'bold 24px Verdana, sans-serif';
    ctx.fillText('AMTRAK  ·  Texas Express', 256, 95);
  });
  const board = new THREE.Mesh(B(14, 3.5, 0.3), face);
  board.position.set(px, GY + 12, pz + 11.3);
  root.add(board);

  return {
    name: 'New York Penn',
    board: { x: px - 20, z: pz + 6 },
    waitingRoom: { x: px - 6, z: pz + 8 },
    spawn: { x: px + 4, z: pz + 14 },
    boardSpots: [
      { x: px - 20, z: pz + 6 },
      { x: px - 6, z: pz + 8 },
    ],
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
// PHASE 4 — street grid + NPC yellow cab traffic + parked driveable cabs
// =============================================================================
const ROAD_Y = GY + 0.14;
const ROAD_HALF = 5.4;

function densifyLoop(xzPoints, maxStep = 18) {
  const out = [];
  const n = xzPoints.length;
  for (let i = 0; i < n; i++) {
    const a = xzPoints[i], b = xzPoints[(i + 1) % n];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(d / maxStep));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      out.push([a[0] + (b[0] - a[0]) * t, ROAD_Y, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function buildRoadRibbon(table, halfW = ROAD_HALF) {
  const n = Math.max(12, Math.round(table.L / 5));
  const verts = new Float32Array((n + 1) * 2 * 3);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * table.L;
    table.posAt(s, _pos);
    table.tanAt(s, _tan);
    let rx = _tan.z, rz = -_tan.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    const o = i * 6;
    verts[o] = _pos.x - rx * halfW; verts[o + 1] = _pos.y; verts[o + 2] = _pos.z - rz * halfW;
    verts[o + 3] = _pos.x + rx * halfW; verts[o + 4] = _pos.y; verts[o + 5] = _pos.z + rz * halfW;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2, b = (i + 1) * 2;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: ASPHALT, flatShading: true }));
}

function buildNpcCabMesh() {
  return buildCarModel('taxi', 0xf2c41a);            // the same yellow cab you can drive
}

function buildNyStreets(root) {
  // grid of closed loops / figure-8 style city blocks (local xz then world)
  const loops = [
    // ring road around the parks and plazas, not through them
    [
      [-155, -95], [155, -95], [155, 115], [-155, 115],
    ],
    // block around Times Square, with sidewalk between the curb and the plaza
    [
      [-78, 6], [78, 6], [78, 112], [-78, 112],
    ],
    // waterfront avenue (east), set off the towers
    [
      [175, -90], [190, -90], [190, 110], [175, 110],
    ],
    // airport approach (south)
    [
      [-40, 145], [110, 145], [110, 185], [-40, 185],
    ],
  ];

  const roadTables = [];
  const traffic = []; // { table, vehicles: [{mesh,s,v,baseSpeed}] }

  for (const loop of loops) {
    const worldLoop = loop.map(([lx, lz]) => [wx(lx), wz(lz)]);
    const pts = densifyLoop(worldLoop, 16);
    const table = new TrackTable(pts, Math.max(512, pts.length * 8));
    roadTables.push(table);
    root.add(buildRoadRibbon(table));
    // yellow center dashes
    const dashParts = [];
    for (let s = 0; s < table.L; s += 8) {
      table.posAt(s, _pos);
      table.tanAt(s, _tan);
      const yaw = Math.atan2(_tan.x, _tan.z);
      dashParts.push({
        geo: B(0.28, 0.05, 2.4), color: YELLOW,
        x: _pos.x, y: _pos.y + 0.04, z: _pos.z, ry: yaw,
      });
    }
    if (dashParts.length) root.add(staticMesh(dashParts));

    // NPC cabs on this loop
    const vehicles = [];
    const nCab = loop === loops[0] ? 5 : 3;
    for (let i = 0; i < nCab; i++) {
      const mesh = buildNpcCabMesh();
      const s = (i / nCab) * table.L;
      table.posAt(s, _pos);
      table.tanAt(s, _tan);
      mesh.position.set(_pos.x, _pos.y, _pos.z);
      mesh.rotation.y = Math.atan2(_tan.x, _tan.z);
      root.add(mesh);
      vehicles.push({ mesh, s, v: 9 + i * 0.4, baseSpeed: 9 + (i % 3) * 1.2 });
    }
    traffic.push({ table, vehicles });
  }

  // crosswalks at major intersections (props only)
  const xwalk = [];
  for (const [lx, lz] of [[0, 20], [0, 90], [120, 0], [-120, 0], [50, 55], [-50, 55]]) {
    for (let i = -3; i <= 3; i++) {
      xwalk.push({
        geo: B(1.0, 0.06, 3.5), color: 0xe8e8e2,
        x: wx(lx + i * 1.8), y: ROAD_Y + 0.05, z: wz(lz),
      });
    }
  }
  root.add(staticMesh(xwalk));

  // parked driveable cars for cars.js (registered from main.js)
  const parkedCars = [
    { anchor: [wx(-30), wz(8)], y: ROAD_Y + 0.02, heading: 0.3, model: 'taxi', color: 0xf2c41a, name: 'a NYC yellow cab' },
    { anchor: [wx(85), wz(20)], y: ROAD_Y + 0.02, heading: -0.4, model: 'taxi', color: 0xf2c41a, name: 'a Broadway taxi' },
    { anchor: [wx(-85), wz(40)], y: ROAD_Y + 0.02, heading: 1.2, model: 'taxi', color: 0xf2c41a, name: 'a Times Square cab' },
    { anchor: [wx(-90), wz(-20)], y: ROAD_Y + 0.02, heading: 0, model: 'sedan', color: 0x3a7fd6, name: 'a NYC sedan' },
    { anchor: [wx(90), wz(-10)], y: ROAD_Y + 0.02, heading: Math.PI / 2, model: 'police', color: 0x1a2744, name: 'an NYPD cruiser' },
    { anchor: [wx(-20), wz(-55)], y: ROAD_Y + 0.02, heading: -0.2, model: 'taxi', color: 0xf2c41a, name: 'a Central Park taxi' },
    { anchor: [wx(120), wz(40)], y: ROAD_Y + 0.02, heading: Math.PI, model: 'bus', color: 0x37c46a, name: 'an MTA bus' },
    { anchor: [wx(40), wz(160)], y: ROAD_Y + 0.02, heading: 0.1, model: 'taxi', color: 0xf2c41a, name: 'an airport taxi' },
    { anchor: [wx(-140), wz(20)], y: ROAD_Y + 0.02, heading: 0.5, model: 'sedan', color: 0xe8e0d0, name: 'a white NYC car' },
    { anchor: [wx(70), wz(100)], y: ROAD_Y + 0.02, heading: -1.0, model: 'taxi', color: 0xf2c41a, name: 'another yellow cab' },
  ];

  return {
    roadTables,
    parkedCars,
    traffic,
    update(dt) {
      for (const road of traffic) {
        const L = road.table.L;
        const vs = road.vehicles;
        // simple follow / cruise
        for (const v of vs) {
          let target = v.baseSpeed;
          let gap = Infinity;
          for (const o of vs) {
            if (o === v) continue;
            const g = wrap(o.s - v.s, L);
            if (g < gap) gap = g;
          }
          if (gap < 14) target = Math.min(target, 3);
          if (gap < 7) target = 0;
          v.v += (target - v.v) * Math.min(1, 1.4 * dt);
          if (target === 0 && v.v < 0.08) v.v = 0;
        }
        for (const v of vs) {
          v.s = wrap(v.s + v.v * dt, L);
          road.table.posAt(v.s, _pos);
          road.table.tanAt(v.s, _tan);
          v.mesh.position.set(_pos.x, _pos.y, _pos.z);
          v.mesh.rotation.y = Math.atan2(_tan.x, _tan.z);
        }
      }
    },
  };
}

// Build one subway line: track meshes, elevated structure, tunnels, stations.
function buildSubwayLine(root, def) {
  const table = new TrackTable(def.points, 4096);
  root.add(buildTrackMeshes(table, { closed: true }));
  buildElevatedStructure(root, table);

  const ugSpans = def.stations
    .filter((st) => st.kind === 'underground')
    .map((st) => ({ s: table.closestS(st.anchor[0], st.anchor[1]), half: 18 }));
  if (ugSpans.length) buildUndergroundTunnel(root, table, ugSpans);

  const stops = def.stations.map((st) => {
    if (st.kind === 'elevated') return buildElevatedStation(root, table, st);
    return buildUndergroundStation(root, table, st);
  });

  return {
    id: def.id,
    name: def.name,
    color: def.color,
    stripe: def.stripe,
    table,
    stops,
  };
}

// =============================================================================
// PUBLIC ENTRY
// =============================================================================
export function buildNewYork(scene) {
  const root = new THREE.Group();
  root.name = 'newyork';
  scene.add(root);

  const rng = mulberry32(21212);
  buildGroundAndPlaza(root);
  buildSkyline(root, rng);
  const streets = buildNyStreets(root);
  const timesSquare = buildTimesSquare(root);
  const centralPark = buildCentralPark(root);
  buildNyFill(root, { wx, wz, GY, addBlocker });
  const grandCentral = buildGrandCentral(root);
  const spiderFilmSet = buildSpiderManFilmSet(root);
  const liberty = buildLibertyHarbor(root);
  const penn = buildPennStation(root);
  const airport = buildNyAirport(root);

  // --- 4 subway lines ---
  const lineBroadway = buildSubwayLine(root, {
    id: 'broadway',
    name: 'Broadway Local',
    color: '#0039a6',
    stripe: MTA_BLUE,
    points: NY_POINTS_BROADWAY,
    stations: [
      {
        name: 'Central Park', kind: 'elevated',
        anchor: [wx(0), wz(-100)], side: -1,
        accent: 0x3d7a3a, css: '#2e7d32',
      },
      {
        name: 'Grand Central', kind: 'underground',
        anchor: [wx(158), wz(65)], kiosk: [wx(130), wz(55)], side: -1,
        accent: MTA_BLUE, css: '#0039a6',
      },
      {
        name: 'Times Square', kind: 'underground',
        anchor: [wx(0), wz(120)], kiosk: [wx(0), wz(70)], side: -1,
        accent: MTA_ORANGE, css: '#ff6319',
      },
    ],
  });

  const lineLexington = buildSubwayLine(root, {
    id: 'lexington',
    name: 'Lexington Ave',
    color: '#00933c',
    stripe: 0x00933c,
    points: NY_POINTS_LEXINGTON,
    stations: [
      {
        name: 'Union Square', kind: 'elevated',
        anchor: [wx(-70), wz(-75)], side: -1,
        accent: 0x00933c, css: '#00933c',
      },
      {
        name: 'Lexington–59th', kind: 'underground',
        anchor: [wx(-5), wz(55)], kiosk: [wx(-25), wz(45)], side: -1,
        accent: 0x00933c, css: '#00933c',
      },
      {
        name: 'Bowling Green', kind: 'underground',
        anchor: [wx(-70), wz(110)], kiosk: [wx(-70), wz(85)], side: -1,
        accent: 0x2e7d32, css: '#2e7d32',
      },
    ],
  });

  const lineSeven = buildSubwayLine(root, {
    id: 'seven',
    name: '7 Flushing',
    color: '#b933ad',
    stripe: 0xb933ad,
    points: NY_POINTS_SEVEN,
    stations: [
      {
        name: 'Hudson Yards', kind: 'elevated',
        anchor: [wx(-55), wz(-125)], side: 1,
        accent: 0xb933ad, css: '#b933ad',
      },
      {
        name: 'Queensboro Plaza', kind: 'elevated',
        anchor: [wx(55), wz(-125)], side: 1,
        accent: 0x9b2d8a, css: '#9b2d8a',
      },
      {
        name: 'Court Square', kind: 'elevated',
        anchor: [wx(20), wz(-40)], side: -1,
        accent: 0xb933ad, css: '#b933ad',
      },
    ],
  });

  const lineA = buildSubwayLine(root, {
    id: 'atrain',
    name: 'A Train',
    color: '#0039a6',
    stripe: 0x0039a6,
    points: NY_POINTS_A,
    stations: [
      {
        name: 'Penn Station Subway', kind: 'elevated',
        // on the west elevated corridor (not through the Amtrak building)
        anchor: [wx(-148), wz(45)], side: -1,
        accent: MTA_BLUE, css: '#0039a6',
      },
      {
        name: 'Fulton Street', kind: 'underground',
        anchor: [wx(30), wz(158)], kiosk: [wx(30), wz(135)], side: -1,
        accent: 0x1e3a8a, css: '#1e3a8a',
      },
      {
        name: 'Airport Terminal', kind: 'elevated',
        // south of runway / terminal so trains don't clip airport buildings
        anchor: [wx(100), wz(268)], side: -1,
        accent: MTA_BLUE, css: '#0039a6',
      },
    ],
  });

  const lines = [lineBroadway, lineLexington, lineSeven, lineA];
  // legacy aliases — main line (Broadway)
  const table = lineBroadway.table;
  const stops = lineBroadway.stops;
  // all stops across every line (HUD / nearest station)
  const allStops = lines.flatMap((ln) =>
    ln.stops.map((st) => ({ ...st, line: ln.name, lineId: ln.id, lineColor: ln.color })));

  // plaza spawn (street level near Times Square kiosk / welcome sign)
  const spawn = { x: OX + 4, z: wz(48), y: GY };

  // soft street lamps for the plaza (simple posts)
  const lampParts = [];
  for (const [lx, lz] of [[-20, 40], [20, 40], [-25, 0], [25, 0], [0, -20], [-40, 30], [40, 30], [50, 20], [-50, 10]]) {
    lampParts.push({ geo: B(0.2, 5.5, 0.2), color: STEEL, x: wx(lx), y: GY + 2.75, z: wz(lz) });
    lampParts.push({ geo: B(0.8, 0.35, 0.8), color: 0xfff2cc, x: wx(lx), y: GY + 5.6, z: wz(lz) });
  }
  root.add(staticMesh(lampParts));

  const landmarks = [
    { name: 'Times Square', emoji: '🌃', x: timesSquare.x, z: timesSquare.z, photo: timesSquare.photo },
    { name: 'Central Park', emoji: '🌳', x: centralPark.x, z: centralPark.z, photo: centralPark.photo },
    { name: 'Grand Central', emoji: '🏛', x: grandCentral.x, z: grandCentral.z, photo: grandCentral.photo },
    { name: 'Spider-Man Film Set', emoji: '🕷', x: spiderFilmSet.x, z: spiderFilmSet.z, photo: spiderFilmSet.photo },
    { name: 'Statue of Liberty', emoji: '🗽', x: liberty.x, z: liberty.z, photo: liberty.photo },
    {
      name: 'Disney Cruise Port',
      emoji: '🛳',
      x: liberty.cruisePort.x,
      z: liberty.cruisePort.z,
      photo: liberty.cruisePort,
    },
    { name: 'Penn Station', emoji: '🚂', x: penn.spawn.x, z: penn.spawn.z, photo: penn.spawn },
    { name: 'New York International', emoji: '✈', x: airport.terminalFront.x, z: airport.terminalFront.z, photo: airport.terminalFront },
  ];

  // fake station for the yellow train-spawn pad (Phase 4) — defaults to Broadway
  const spawnStation = {
    name: 'New York Subway',
    state: 'NY',
    table,
    x: spawn.x,
    z: spawn.z,
    s: stops[0] ? stops[0].s : 0,
  };
  // extra spawn pads: one per additional line (near a street-level kiosk)
  const lineSpawnStations = lines.map((ln) => {
    const st0 = ln.stops[0];
    return {
      name: `${ln.name} Yard`,
      state: 'NY',
      table: ln.table,
      x: st0 ? st0.x : spawn.x,
      z: st0 ? st0.z : spawn.z,
      s: st0 ? st0.s : 0,
      lineId: ln.id,
      lineName: ln.name,
      color: ln.color,
    };
  });

  let time = 0;
  return {
    table,
    stops,
    lines,
    allStops,
    spawn,
    spawnStation,
    lineSpawnStations,
    penn,
    airport,
    timesSquare,
    centralPark,
    grandCentral,
    spiderFilmSet,
    liberty,
    cruisePort: liberty.cruisePort,
    landmarks,
    roadTables: streets.roadTables,
    parkedCars: streets.parkedCars,
    center: { x: OX, z: OZ },
    origin: NY_ORIGIN,
    /** minimap-friendly marker (off main WORLD — listed in teleport instead) */
    marker: { name: 'New York City', x: spawn.x, z: spawn.z, state: 'NY' },
    update(dt) {
      time += dt;
      streets.update(dt);
      // Times Square neon pulse
      const pulse = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.4));
      const pulse2 = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(time * 3.1 + 1.2));
      const mats = timesSquare.neonMats || [];
      for (let i = 0; i < mats.length; i++) {
        mats[i].emissiveIntensity = (i % 2 === 0) ? pulse : pulse2;
      }
      // Liberty torch glow
      if (liberty.torchMat) {
        liberty.torchMat.emissiveIntensity = 0.7 + 0.25 * Math.sin(time * 4.5);
      }
    },
  };
}
