// aspen.js — Aspen: a snowy alpine ski-resort town on a high shelf (ground ≈ 72)
// in the far-north mountains, ringed by the standalone Aspen Snow Line rail loop.
// Deep snow everywhere (whites / pale blue) with timber & snow-flocked evergreen
// accents. Four attractions, each a few merged meshes on shared PART_MAT (chunky
// flat-shaded look), plus a handful of animated groups:
//   1. Ski resort — two tall snowy peaks (white-capped, gray rock bands) rising
//      north of the loop, painted with ski runs + stick-skiers, a moving gondola
//      / cable car gliding up a cable to a top station, a base lodge, and a
//      spinning chairlift.
//   2. Fancy alpine town — a cluster of timber chalets & ski lodges with steep
//      snow-laden A-frame roofs, warm-lit windows, balconies, smoking stone
//      chimneys, awning shops, string lights, an ice rink and a bell/clock tower.
//   3. Giant ski jump + halfpipe — a scaffold ski-jump tower with a curved in-run
//      and takeoff lip (plus a jumper figure) and a U-shaped snowboard halfpipe
//      with a boarder, out on open snow to the SW.
//   4. Twin peaks + frozen lake — the two peaks double as the twin peaks; a flat
//      translucent ice surface over SITES.aspenlake (y 71.4) with cracks/snow
//      patches, a little dock and gliding ice skaters.
// The Aspen Snow Line loop runs roughly NE/E near x -1520..-1560, S near
// z -2040..-2050, W near x -1920..-1930, with the station at the NORTH ~(-1740,
// -1790). Every building keeps ≥ 10 m clear of that loop.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp, lerp } from './util.js';
import { heightAt as _heightAt, addBlocker as _addBlocker, addWalkable as _addWalkable } from './world.js';
import { SITES } from './route.js';

// Aspen was relocated from the far north to the SW badlands beside the Pecos loop
// (2026-06-19). Rather than re-author ~50 hard-coded coordinates, the whole town is
// still BUILT at its original coordinates and lifted into place by a root Group at
// (DX,DZ); the world queries below are shifted so they sample the NEW ground.
const DX = SITES.aspen.center[0] - (-1735), DZ = SITES.aspen.center[1] - (-1925);
const heightAt = (x, z) => _heightAt(x + DX, z + DZ);
const addBlocker = (x, z, ...rest) => _addBlocker(x + DX, z + DZ, ...rest);
const addWalkable = (x, z, ...rest) => _addWalkable(x + DX, z + DZ, ...rest);
// the frozen lake's ORIGINAL rect — SITES.aspenlake has already moved to the new
// site and the root Group shifts everything built here, so using the moved rect
// would double-shift the ice. (Same numbers, pre-move.)
const LK = { x0: -1810, x1: -1650, z0: -2005, z1: -1890, waterY: 71.4, floor: 69 };

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
const CONE = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);

const ICE_Y = LK.waterY; // 71.4

// palette — snowy whites, pale blues, warm timber & evergreen
const SNOW = 0xf3f6fb, SNOW_D = 0xdde6f0, ROCK = 0x7e7b78, ROCK_D = 0x615f5d;
const TIMBER = 0x8a5a36, TIMBER_D = 0x603c22, BEAM = 0x6e4a2e;
const WALL = 0xe7dcc2, WALL_W = 0xf0ead8, WINLIT = 0xffd98a, GLASS = 0x9fc6dc;
const PINE = 0x2c5f3a, ICE = 0xcfe6ee, STONE = 0x9a948a;

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// --- loop clearance ---------------------------------------------------------
// the rail loop as a closed polyline (matches route.ASPEN_POINTS xz); used to
// keep every structure ≥ 10 m off the Snow Line.
const LOOP = [
  [-1560, -1850], [-1520, -1920], [-1560, -2000], [-1680, -2050], [-1820, -2040],
  [-1920, -1960], [-1930, -1870], [-1860, -1810], [-1740, -1790], [-1620, -1810],
  [-1540, -1875],
];
function distToLoop(x, z) {
  let best = Infinity;
  for (let i = 0; i < LOOP.length; i++) {
    const a = LOOP[i], b = LOOP[(i + 1) % LOOP.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L2 = dx * dx + dz * dz || 1;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const qx = a[0] + dx * t, qz = a[1] + dz * t;
    const d = Math.hypot(x - qx, z - qz);
    if (d < best) best = d;
  }
  return best;
}

// snow-flocked evergreen pine pushed into a parts list (chunky stacked cones,
// dusted with snow caps). cheap; merged into the static scenery mesh.
function snowPine(parts, x, z, s = 1) {
  const g = heightAt(x, z);
  parts.push({ geo: CYL(0.26 * s, 0.4 * s, 1.8 * s, 6), color: BEAM, x, y: g + 0.9 * s, z });
  const tiers = [
    [2.2 * s, 3.0 * s, 2.4 * s], [1.6 * s, 2.6 * s, 4.3 * s], [1.0 * s, 2.0 * s, 6.0 * s],
  ];
  for (const [r, h, y] of tiers) {
    parts.push({ geo: CONE(r, h, 7), color: PINE, x, y: g + y, z });
    // snow cap riding the top of each tier
    parts.push({ geo: CONE(r * 0.82, h * 0.42, 7), color: SNOW, x, y: g + y + h * 0.32, z });
  }
}

// =============================================================================
// 1 + 4. SKI RESORT — twin snowy peaks (north of the loop), gondola & chairlift
// =============================================================================
// Each peak: a big snow cone with gray rock bands lower down, a couple of ski
// runs (white piste strips) down a face, and a few stick-skiers on the runs.
function buildPeak(parts, cx, cz, baseR, topY, rng) {
  const g = heightAt(cx, cz);
  const H = topY - g;
  // rocky lower massif (two stacked wide cones, gray) — the mountain's bulk
  parts.push({ geo: CONE(baseR, H * 0.52, 10), color: ROCK, x: cx, y: g + H * 0.26, z: cz });
  parts.push({ geo: CONE(baseR * 0.74, H * 0.34, 10), color: ROCK_D, x: cx, y: g + H * 0.44, z: cz });
  // rock banding rings around the lower slopes
  for (let b = 1; b <= 3; b++) {
    const t = b / 4.2;
    parts.push({
      geo: CYL(baseR * (1 - t) + 0.4, baseR * (1 - t) + 0.6, 0.6, 10),
      color: b % 2 ? ROCK_D : 0x8d8a87, x: cx, y: g + H * t, z: cz,
    });
  }
  // snow-capped summit cone
  parts.push({ geo: CONE(baseR * 0.62, H * 0.62, 10), color: SNOW, x: cx, y: g + H * 0.55, z: cz });
  parts.push({ geo: CONE(baseR * 0.3, H * 0.34, 10), color: SNOW_D, x: cx, y: g + H * 0.78, z: cz });
  addBlocker(cx, cz, 0, baseR * 0.5, baseR * 0.5, topY);

  // a couple of ski runs: long white piste strips down the south face toward town
  const faceDir = Math.atan2(-1, 0.18); // generally toward -z (town side), slight lean
  for (let r = 0; r < 2; r++) {
    const off = (r - 0.5) * baseR * 0.5;
    const sx = cx + off, sz0 = cz;
    const seg = 7;
    for (let i = 0; i < seg; i++) {
      const t = i / (seg - 1);
      // spiral the run gently down the cone toward the shelf
      const rr = baseR * 0.78 * t;
      const px = sx + Math.sin(faceDir) * rr + (r ? 1 : -1) * Math.cos(faceDir) * rr * 0.18;
      const pz = sz0 + Math.cos(faceDir) * rr;
      const py = lerp(topY - H * 0.18, heightAt(px, pz) + 0.4, t);
      parts.push({ geo: B(3.4 - t * 1.2, 0.3, seg * 1.4), color: WALL_W, x: px, y: py, z: pz, rx: 0.5 - t * 0.18 });
    }
    // 2 little stick-skiers zig-zagging down each run
    for (let k = 0; k < 2; k++) {
      const t = 0.35 + k * 0.34;
      const rr = baseR * 0.78 * t;
      const px = sx + Math.sin(faceDir) * rr + (r ? 1 : -1) * Math.cos(faceDir) * rr * 0.18 + (rng() - 0.5) * 1.2;
      const pz = cz + Math.cos(faceDir) * rr;
      const py = heightAt(px, pz);
      const yy = lerp(topY - H * 0.16, py, t) + 0.4;
      const col = [0xe23b4e, 0x2c8fc4, 0xffd23b, 0x7bc950][(r * 2 + k) % 4];
      parts.push({ geo: B(0.3, 0.7, 0.22), color: col, x: px, y: yy + 0.5, z: pz });        // body
      parts.push({ geo: B(0.24, 0.24, 0.22), color: 0xe8b48a, x: px, y: yy + 1.0, z: pz });  // head
      parts.push({ geo: B(0.18, 0.08, 1.4), color: 0x2c2c30, x: px, y: yy + 0.06, z: pz });  // skis
    }
  }
}

// gondola/cable car: a cable from a base station near town up to a peak top,
// with 4 boxy cabins that slide along it. Returns the cabins + endpoints so
// update() can run them up and down. Also builds a base lodge & top hut.
function buildGondola(scene) {
  const base = new THREE.Vector3(-1760, heightAt(-1760, -1810) + 6.5, -1810); // base station, near town
  const top = new THREE.Vector3(-1948, heightAt(-1948, -1700) + 30, -1700);   // up at the west peak
  const parts = [];

  // --- base lodge: a chunky timber A-frame station with a loading deck -------
  {
    const bx = base.x, bz = base.z, g = heightAt(bx, bz);
    parts.push({ geo: B(11, 5, 9), color: TIMBER, x: bx, y: g + 2.5, z: bz });
    parts.push({ geo: B(11.6, 0.6, 9.6), color: BEAM, x: bx, y: g + 5.1, z: bz });
    // steep snowy A-frame roof
    parts.push({ geo: CONE(8.4, 5.0, 4), color: SNOW, x: bx, y: g + 7.4, z: bz, ry: Math.PI / 4 });
    parts.push({ geo: B(11, 0.5, 9), color: WALL_W, x: bx, y: g + 5.3, z: bz });
    // warm windows
    for (const wz of [bz - 2.4, bz, bz + 2.4]) {
      parts.push({ geo: B(0.3, 1.6, 1.4), color: WINLIT, x: bx + 5.55, y: g + 2.6, z: wz });
    }
    // cable head pylon over the deck
    parts.push({ geo: B(0.8, 8, 0.8), color: ROCK_D, x: bx - 3, y: g + 4, z: bz });
    addBlocker(bx, bz, 0, 6, 5, g + 6);
  }

  // --- top station hut on the peak shoulder ---------------------------------
  {
    const tx = top.x, tz = top.z, g = heightAt(tx, tz), ty = top.y - 4;
    parts.push({ geo: B(7, 4, 6), color: TIMBER_D, x: tx, y: ty + 2, z: tz });
    parts.push({ geo: CONE(5.4, 3.2, 4), color: SNOW, x: tx, y: ty + 5.4, z: tz, ry: Math.PI / 4 });
    parts.push({ geo: B(0.6, 6, 0.6), color: ROCK_D, x: tx + 2.4, y: ty + 1, z: tz }); // cable head
    // support stilts down to the slope
    for (const [ox, oz] of [[-2.6, -2], [2.6, -2], [-2.6, 2], [2.6, 2]]) {
      const sg = heightAt(tx + ox, tz + oz);
      parts.push({ geo: B(0.5, ty - sg, 0.5), color: BEAM, x: tx + ox, y: (ty + sg) / 2, z: tz + oz });
    }
  }

  // --- the cable: a thin sagging line of short segments base→top -------------
  const N = 14;
  const cabHead = new THREE.Vector3(base.x - 3, base.y + 4, base.z);
  const cabTopHead = new THREE.Vector3(top.x + 2.4, top.y - 0.6, top.z);
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const p0 = cabHead.clone().lerp(cabTopHead, t0);
    const p1 = cabHead.clone().lerp(cabTopHead, t1);
    p0.y -= Math.sin(t0 * Math.PI) * 2.2; // gentle catenary sag
    p1.y -= Math.sin(t1 * Math.PI) * 2.2;
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const seg = p1.clone().sub(p0);
    const len = seg.length();
    parts.push({
      geo: CYL(0.05, 0.05, len, 4), color: 0x33363b, x: mid.x, y: mid.y, z: mid.z,
      rx: Math.PI / 2 - Math.atan2(seg.y, Math.hypot(seg.x, seg.z)), ry: Math.atan2(seg.x, seg.z),
    });
  }
  // a mid-span support tower where the cable would otherwise sag lowest
  {
    const mid = cabHead.clone().lerp(cabTopHead, 0.45);
    const g = heightAt(mid.x, mid.z);
    parts.push({ geo: B(0.7, mid.y - g - 2, 0.7), color: ROCK_D, x: mid.x, y: (mid.y + g) / 2 - 1, z: mid.z });
    parts.push({ geo: B(3.2, 0.5, 0.5), color: STONE, x: mid.x, y: mid.y - 2.4, z: mid.z });
  }

  scene.add(staticMesh(parts));
  addWalkable(base.x, base.z, 0, 5, 4, heightAt(base.x, base.z) + 0); // loading deck-ish

  // --- the gondola cabins: 4 boxy cars sliding on the cable -----------------
  const cabinGeo = mergeParts([
    { geo: B(1.6, 1.8, 1.7), color: 0xe23b4e, y: -1.0 },          // body (hangs below cable)
    { geo: B(1.7, 0.3, 1.8), color: SNOW, y: -0.05 },             // snowy roof
    { geo: B(1.4, 1.0, 0.06), color: GLASS, y: -1.0, z: 0.88 },   // window
    { geo: B(0.1, 0.9, 0.1), color: 0x33363b, y: 0.4 },          // hanger arm
  ]);
  const cabins = [];
  for (let c = 0; c < 4; c++) {
    const m = new THREE.Mesh(cabinGeo, PART_MAT);
    m.castShadow = true;
    cabins.push(m);
    scene.add(m);
  }
  return { cabins, a: cabHead, b: cabTopHead };
}

// a spinning chairlift: a tall mast on the shelf with a horizontal wheel and a
// few chairs that swing around it. Returns the rotor group.
function buildChairlift(scene) {
  const x = -1880, z = -1760, g = heightAt(x, z);
  const stat = [
    { geo: B(0.7, 9, 0.7), color: ROCK_D, x, y: g + 4.5, z },
    { geo: CYL(1.0, 1.0, 0.5, 10), color: STONE, x, y: g + 9, z },
    { geo: B(2.6, 0.5, 2.6), color: TIMBER, x, y: g + 0.25, z },
  ];
  scene.add(staticMesh(stat));
  addBlocker(x, z, 0, 1.2, 1.2, g + 9);

  const rotorParts = [
    { geo: CYL(0.5, 0.5, 0.4, 10), color: STONE, y: 0 },
  ];
  const arm = 3.2;
  const chairCols = [0x2c8fc4, 0xffd23b, 0x7bc950, 0xe23b4e];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI * 2) / 4;
    const ax = Math.cos(a) * arm, az = Math.sin(a) * arm;
    rotorParts.push({ geo: B(arm, 0.16, 0.16), color: 0x556070, x: ax / 2, y: 0, z: az / 2, ry: -a });
    rotorParts.push({ geo: B(0.1, 1.1, 0.1), color: 0x33363b, x: ax, y: -0.55, z: az });        // hanger
    rotorParts.push({ geo: B(1.0, 0.5, 0.5), color: chairCols[k], x: ax, y: -1.2, z: az });     // seat
    rotorParts.push({ geo: B(1.0, 0.5, 0.08), color: chairCols[k], x: ax, y: -0.95, z: az - 0.25 }); // back
  }
  const rotor = new THREE.Mesh(mergeParts(rotorParts), PART_MAT);
  rotor.castShadow = true;
  rotor.position.set(x, g + 9, z);
  scene.add(rotor);
  return rotor;
}

function buildSkiResort(scene, rng) {
  const parts = [];
  // TWO tall snowy peaks NORTH of the loop, towering over town
  buildPeak(parts, -1950, -1700, 46, 116, rng);
  buildPeak(parts, -1800, -1660, 40, 104, rng);
  scene.add(staticMesh(parts));

  const gondola = buildGondola(scene);
  const chairlift = buildChairlift(scene);
  return { gondola, chairlift };
}

// =============================================================================
// 2. FANCY ALPINE TOWN — timber chalets & lodges on the north shelf, OFF the rail
// =============================================================================
// one cozy timber chalet: a chunky body, a steep snow-laden A-frame roof, a warm
// window or two, a balcony and a stone chimney (its smoke is animated). Built in
// local space then placed; returns the chimney-top world pos for a smoke puff.
function pushChalet(parts, smokeOut, cx, cz, w, d, h, bodyCol, rng) {
  const g = heightAt(cx, cz);
  // log/plaster body
  parts.push({ geo: B(w, h, d), color: bodyCol, x: cx, y: g + h / 2, z: cz });
  // exposed corner timbers
  for (const [ex, ez] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    parts.push({ geo: B(0.4, h, 0.4), color: BEAM, x: cx + ex * (w / 2 - 0.2), y: g + h / 2, z: cz + ez * (d / 2 - 0.2) });
  }
  // steep gabled roof: two slabs leaning to a ridge, with a thick snow load
  const rh = Math.max(w, d) * 0.55;
  const slope = Math.atan2(rh, w / 2);
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.4, w * 0.62, d + 1.2), color: TIMBER_D, x: cx + s * (w / 4), y: g + h + rh / 2, z: cz, rz: s * slope });
    parts.push({ geo: B(0.5, w * 0.6, d + 1.0), color: SNOW, x: cx + s * (w / 4), y: g + h + rh / 2 + 0.4, z: cz, rz: s * slope });
  }
  // gable infill triangles (front & back) so you don't see through the roof
  parts.push({ geo: CONE(w * 0.55, rh, 3), color: bodyCol, x: cx, y: g + h + rh / 2, z: cz + d / 2, ry: Math.PI / 2, sx: 0.5 });
  parts.push({ geo: CONE(w * 0.55, rh, 3), color: bodyCol, x: cx, y: g + h + rh / 2, z: cz - d / 2, ry: Math.PI / 2, sx: 0.5 });
  // warm-lit windows on the front (toward -z / town center)
  for (const wx of [cx - w * 0.26, cx + w * 0.26]) {
    parts.push({ geo: B(1.2, 1.5, 0.25), color: WINLIT, x: wx, y: g + h * 0.55, z: cz + d / 2 + 0.06 });
    parts.push({ geo: B(1.5, 0.18, 0.32), color: BEAM, x: wx, y: g + h * 0.55 + 0.85, z: cz + d / 2 + 0.06 }); // lintel
  }
  // a little balcony with railing
  parts.push({ geo: B(w * 0.7, 0.2, 1.4), color: TIMBER_D, x: cx, y: g + h * 0.72, z: cz + d / 2 + 0.7 });
  for (let i = -2; i <= 2; i++) {
    parts.push({ geo: B(0.1, 0.7, 0.1), color: BEAM, x: cx + i * (w * 0.16), y: g + h * 0.72 + 0.45, z: cz + d / 2 + 1.3 });
  }
  parts.push({ geo: B(w * 0.7, 0.1, 0.1), color: BEAM, x: cx, y: g + h * 0.72 + 0.8, z: cz + d / 2 + 1.3 });
  // stone chimney with a snow cap
  const chx = cx + w / 2 - 0.9, chz = cz - d * 0.2, chTop = g + h + rh + 1.6;
  parts.push({ geo: B(1.0, h * 0.7 + rh, 1.0), color: STONE, x: chx, y: g + h + (rh) * 0.4, z: chz });
  parts.push({ geo: B(1.2, 0.3, 1.2), color: SNOW, x: chx, y: chTop - 0.2, z: chz });
  smokeOut.push({ x: chx, y: chTop, z: chz, ph: rng() * Math.PI * 2 });
  addBlocker(cx, cz, 0, w / 2 + 0.3, d / 2 + 0.3, g + h + rh);
}

function buildTown(scene, rng) {
  const parts = [];
  const smoke = [];
  // chalets arranged along the north shelf, all kept ≥ 10 m off the loop and
  // north of the station (the loop's north leg runs through z ≈ -1790..-1810)
  const lots = [
    [-1700, -1845, 10, 8, 4.5, 0xb06a3c],
    [-1660, -1860, 9, 7, 4.2, WALL],
    [-1770, -1850, 11, 9, 5.0, 0x8a5a36],
    [-1828, -1846, 9, 8, 4.4, 0xa85f38],
    [-1640, -1830, 8, 7, 4.0, WALL_W],
    [-1808, -1820, 9, 7, 4.2, 0x9a6240],
    [-1730, -1858, 10, 8, 4.6, 0xc07a44],
  ];
  for (const [lx, lz, w, d, h, c] of lots) {
    if (distToLoop(lx, lz) < 10) continue; // safety: never sit on the Snow Line
    pushChalet(parts, smoke, lx, lz, w, d, h, c, rng);
  }

  // a couple of shops with bright awnings facing the town square
  const shops = [
    [-1690, -1820, 0xe23b4e], [-1780, -1822, 0x2c8fc4],
  ];
  for (const [sx, sz, awn] of shops) {
    if (distToLoop(sx, sz) < 10) continue;
    const g = heightAt(sx, sz);
    parts.push({ geo: B(6, 3.4, 5), color: WALL, x: sx, y: g + 1.7, z: sz });
    parts.push({ geo: B(6.4, 0.5, 5.4), color: SNOW, x: sx, y: g + 3.6, z: sz });
    parts.push({ geo: B(1.4, 1.4, 0.2), color: WINLIT, x: sx, y: g + 1.6, z: sz + 2.55 });
    // striped awning sloping toward the square
    for (let i = 0; i < 6; i++) {
      parts.push({ geo: B(0.62, 0.06, 5), color: i % 2 ? WALL_W : awn, x: sx - 1.7 + i * 0.62, y: g + 2.5, z: sz + 3.0, rz: 0 });
    }
    addBlocker(sx, sz, 0, 3.2, 2.7, g + 3.5);
  }

  // a bell / clock tower anchoring the square
  {
    const tx = -1735, tz = -1835, g = heightAt(tx, tz);
    parts.push({ geo: B(4, 14, 4), color: WALL_W, x: tx, y: g + 7, z: tz });
    parts.push({ geo: B(4.4, 0.6, 4.4), color: TIMBER_D, x: tx, y: g + 14, z: tz });
    parts.push({ geo: B(3.4, 3, 3.4), color: TIMBER, x: tx, y: g + 15.5, z: tz }); // belfry
    parts.push({ geo: CONE(3.0, 4, 4), color: SNOW, x: tx, y: g + 19, z: tz, ry: Math.PI / 4 });
    // clock face (south)
    parts.push({ geo: CYL(1.0, 1.0, 0.25, 12), color: 0xf5f1e4, x: tx, y: g + 11, z: tz + 2.05, rx: Math.PI / 2 });
    parts.push({ geo: B(0.1, 0.7, 0.08), color: 0x2c2c30, x: tx, y: g + 11.2, z: tz + 2.2 });
    parts.push({ geo: B(0.5, 0.1, 0.08), color: 0x2c2c30, x: tx + 0.2, y: g + 11, z: tz + 2.2 });
    addBlocker(tx, tz, 0, 2.2, 2.2, g + 14);
  }

  // string lights between a few posts around the square (cheap dotted line)
  {
    const posts = [[-1718, -1818], [-1748, -1812], [-1772, -1818]];
    const g0 = heightAt(posts[0][0], posts[0][1]);
    for (const [px, pz] of posts) {
      const g = heightAt(px, pz);
      parts.push({ geo: B(0.14, 4, 0.14), color: BEAM, x: px, y: g + 2, z: pz });
    }
    const bulbCols = [0xffd23b, 0xe23b4e, 0x7bc950, 0x2c8fc4, 0xff9f3b];
    for (let p = 0; p < posts.length - 1; p++) {
      const a = posts[p], b = posts[p + 1];
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t);
        const y = g0 + 3.9 - Math.sin(t * Math.PI) * 0.6;
        parts.push({ geo: new THREE.SphereGeometry(0.14, 6, 5), color: bulbCols[(p * 5 + i) % bulbCols.length], x, y, z });
      }
    }
  }

  // a small outdoor ice rink east of the square (pale ice slab + low timber rail)
  {
    const rx = -1660, rz = -1800, g = heightAt(rx, rz);
    parts.push({ geo: B(16, 0.2, 12), color: ICE, x: rx, y: g + 0.12, z: rz });
    for (const [ex, ez, ww, dd] of [[rx, rz - 6, 16, 0.4], [rx, rz + 6, 16, 0.4], [rx - 8, rz, 0.4, 12], [rx + 8, rz, 0.4, 12]]) {
      parts.push({ geo: B(ww, 0.7, dd), color: TIMBER, x: ex, y: g + 0.45, z: ez });
    }
  }

  scene.add(staticMesh(parts));
  return { smoke };
}

// =============================================================================
// 3. GIANT SKI JUMP + HALFPIPE — on open snow to the SW (clear of the rail)
// =============================================================================
// ski jump: a tall scaffold tower with a steep curved in-run sloping down and a
// takeoff lip, plus a little jumper figure frozen mid-launch.
function buildSkiJump(scene) {
  const parts = [];
  const jx = -1880, jz = -1950, g = heightAt(jx, jz);
  const TOWERH = 26;
  // scaffold tower (4 legs + cross-bracing) holding the top of the in-run
  for (const [ox, oz] of [[-2.4, -2], [2.4, -2], [-2.4, 2], [2.4, 2]]) {
    parts.push({ geo: B(0.5, TOWERH, 0.5), color: ROCK_D, x: jx + ox, y: g + TOWERH / 2, z: jz + oz });
  }
  for (let ly = 4; ly < TOWERH; ly += 5) {
    parts.push({ geo: B(5.2, 0.3, 0.3), color: STONE, x: jx, y: g + ly, z: jz - 2 });
    parts.push({ geo: B(5.2, 0.3, 0.3), color: STONE, x: jx, y: g + ly, z: jz + 2 });
    parts.push({ geo: B(0.3, 0.3, 4.2), color: STONE, x: jx - 2.4, y: g + ly, z: jz });
    parts.push({ geo: B(0.3, 0.3, 4.2), color: STONE, x: jx + 2.4, y: g + ly, z: jz });
  }
  // the curved in-run: a chain of white snow ramp slabs from the tower top down
  // to a kicker lip, sweeping toward +z (downhill, away from the tower)
  const RN = 9;
  let lipX = jx, lipY = g, lipZ = jz;
  for (let i = 0; i < RN; i++) {
    const t = i / (RN - 1);
    // ease from steep at top to nearly flat (then up) at the lip
    const pz = jz + 4 + t * 26;
    const py = g + TOWERH * (1 - t) * (1 - t) + (t > 0.85 ? (t - 0.85) * 18 : 0); // flick up at the end
    const pitch = lerp(0.95, 0.12, t) - (t > 0.85 ? 0.5 : 0);
    parts.push({ geo: B(4.4, 0.4, 4.2), color: WALL_W, x: jx, y: py + 1.2, z: pz, rx: pitch });
    // side walls of the in-run channel
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.4, 1.6, 4.2), color: SNOW_D, x: jx + s * 2.2, y: py + 1.6, z: pz, rx: pitch });
    }
    lipX = jx; lipY = py + 1.2; lipZ = pz;
  }
  // the long flat snow outrun landing slope below
  parts.push({ geo: B(8, 0.4, 24), color: WALL_W, x: jx, y: g + 0.3, z: jz + 40, rx: -0.12 });
  addBlocker(jx, jz, 0, 3.2, 3.2, g + TOWERH);

  scene.add(staticMesh(parts));

  // a jumper figure launching off the lip (static, leaning forward over skis)
  const jumper = staticMesh([
    { geo: B(0.34, 0.8, 0.3), color: 0xe23b4e, y: 0.4, rx: -0.7 },   // body, pitched forward
    { geo: B(0.3, 0.3, 0.3), color: 0xffd23b, y: 0.95, z: 0.3 },     // helmet
    { geo: B(0.16, 0.7, 0.14), color: 0x2c2c30, x: -0.2, y: 0.3, z: 0.4, rx: -1.1 }, // arms fwd
    { geo: B(0.16, 0.7, 0.14), color: 0x2c2c30, x: 0.2, y: 0.3, z: 0.4, rx: -1.1 },
    { geo: B(0.16, 0.5, 0.14), color: 0x2c333d, x: -0.12, y: 0.1, z: -0.2, rx: 0.3 }, // legs back
    { geo: B(0.16, 0.5, 0.14), color: 0x2c333d, x: 0.12, y: 0.1, z: -0.2, rx: 0.3 },
    { geo: B(0.18, 0.08, 1.7), color: 0x9aa0a8, x: -0.12, y: -0.18, z: 0.1 },  // skis
    { geo: B(0.18, 0.08, 1.7), color: 0x9aa0a8, x: 0.12, y: -0.18, z: 0.1 },
  ]);
  jumper.position.set(lipX, lipY + 1.4, lipZ + 1.5);
  scene.add(jumper);

  // snowboard halfpipe: a long U-shaped white trench with rounded walls
  const hpParts = [];
  const hx = -1820, hz = -1955, hg = heightAt(hx, hz);
  const HPLEN = 34;
  // floor
  hpParts.push({ geo: B(7, 0.4, HPLEN), color: WALL_W, x: hx, y: hg + 0.2, z: hz });
  // rounded walls approximated by tilted slabs each side, running the length
  for (const s of [-1, 1]) {
    hpParts.push({ geo: B(0.6, 4.2, HPLEN), color: SNOW, x: hx + s * 3.8, y: hg + 1.9, z: hz, rz: s * 0.7 });
    hpParts.push({ geo: B(1.2, 0.4, HPLEN), color: SNOW_D, x: hx + s * 4.7, y: hg + 3.6, z: hz }); // coping lip
  }
  scene.add(staticMesh(hpParts));
  addBlocker(hx, hz, 0, 5, HPLEN / 2, hg + 4);

  // a boarder carving one wall of the pipe (static)
  const boarder = staticMesh([
    { geo: B(0.32, 0.8, 0.28), color: 0x2c8fc4, y: 0.4, rz: 0.5 },
    { geo: B(0.28, 0.28, 0.28), color: 0xff9f3b, y: 0.95 },
    { geo: B(0.4, 0.1, 1.5), color: 0x7bc950, y: 0.02 },           // board
  ]);
  boarder.position.set(hx + 3.0, hg + 2.4, hz + 2);
  boarder.rotation.z = 0.6;
  scene.add(boarder);
}

// =============================================================================
// 4. FROZEN LAKE — flat translucent ice over SITES.aspenlake, dock & skaters
// =============================================================================
function buildFrozenLake(scene) {
  const lk = LK;
  const cx = (lk.x0 + lk.x1) / 2;   // -1730
  const cz = (lk.z0 + lk.z1) / 2;   // -1947.5
  const w = lk.x1 - lk.x0;          // 160
  const d = lk.z1 - lk.z0;          // 115

  // ONE translucent ice material (slightly whitish-blue), like beachtown's water
  const iceMat = new THREE.MeshLambertMaterial({
    color: 0xdcecf4, transparent: true, opacity: 0.82,
  });
  const iceGeo = new THREE.PlaneGeometry(w, d);
  iceGeo.rotateX(-Math.PI / 2);
  const iceMesh = new THREE.Mesh(iceGeo, iceMat);
  iceMesh.position.set(cx, ICE_Y, cz);
  iceMesh.receiveShadow = true;
  scene.add(iceMesh);

  // cracks + snow patches + a little timber dock, merged on PART_MAT just above
  // the ice so they read as surface detail
  const parts = [];
  const rng = mulberry32(0x5A0F2E11);
  // thin dark crack lines wandering across the ice
  for (let c = 0; c < 7; c++) {
    let px = cx + (rng() - 0.5) * w * 0.7, pz = cz + (rng() - 0.5) * d * 0.7;
    let ang = rng() * Math.PI * 2;
    for (let s = 0; s < 4; s++) {
      ang += (rng() - 0.5) * 1.0;
      const len = 3 + rng() * 5;
      px += Math.cos(ang) * len * 0.5; pz += Math.sin(ang) * len * 0.5;
      parts.push({ geo: B(len, 0.04, 0.12), color: 0xb6cdd8, x: px, y: ICE_Y + 0.03, z: pz, ry: ang });
    }
  }
  // pale snow patches drifted on the ice
  for (let s = 0; s < 6; s++) {
    const px = cx + (rng() - 0.5) * w * 0.6, pz = cz + (rng() - 0.5) * d * 0.6;
    parts.push({ geo: B(2 + rng() * 3, 0.06, 1.5 + rng() * 2.5), color: SNOW, x: px, y: ICE_Y + 0.04, z: pz, ry: rng() * Math.PI });
  }
  // a little dock poking out from the north shore onto the ice
  {
    const dx = -1700, dz0 = lk.z1; // north edge
    for (let i = 0; i < 4; i++) {
      parts.push({ geo: B(2.4, 0.2, 1.6), color: TIMBER, x: dx, y: ICE_Y + 0.4, z: dz0 - 1 - i * 1.6 });
    }
    for (const [ox, oz] of [[-1, 0], [1, 0], [-1, -4.8], [1, -4.8]]) {
      parts.push({ geo: B(0.2, 1.4, 0.2), color: BEAM, x: dx + ox, y: ICE_Y - 0.3, z: dz0 - 1.6 + oz });
    }
  }
  scene.add(staticMesh(parts));

  // 3 ice skaters that glide on looping paths across the ice. Each is its own
  // little mesh; update() slides them around an ellipse.
  const skaterGeo = mergeParts([
    { geo: B(0.3, 0.7, 0.24), color: 0xe23b4e, y: 0.45 },          // body
    { geo: B(0.26, 0.26, 0.24), color: 0xe8b48a, y: 0.92 },        // head
    { geo: B(0.16, 0.28, 0.12), color: 0xffd23b, y: 1.02 },        // hat
    { geo: B(0.16, 0.08, 0.7), color: 0x9aa0a8, y: 0.04 },         // blades
  ]);
  const skaters = [];
  const defs = [
    { rx: 22, rz: 16, sp: 0.5, ph: 0.0, col: 0xe23b4e },
    { rx: 16, rz: 12, sp: -0.7, ph: 2.2, col: 0x2c8fc4 },
    { rx: 26, rz: 20, sp: 0.4, ph: 4.1, col: 0x7bc950 },
  ];
  for (const dft of defs) {
    const m = new THREE.Mesh(skaterGeo, PART_MAT);
    m.castShadow = true;
    m.rotation.order = 'YXZ';
    skaters.push({ m, ...dft });
    scene.add(m);
  }
  return { skaters, cx, cz };
}

// =============================================================================
// scattered snow-flocked pines on the open shelf (off the rail & the lake)
// =============================================================================
function buildPines(scene) {
  const parts = [];
  const rng = mulberry32(0xA59E0011);
  const lk = LK;
  const candidates = [
    [-1900, -1820], [-1860, -1900], [-1820, -1880], [-1960, -1880], [-1940, -1820],
    [-1980, -1940], [-1700, -1900], [-1660, -1920], [-1620, -1880], [-1600, -1950],
    [-1780, -1880], [-1840, -1960], [-1700, -1970], [-1650, -1960], [-1900, -1960],
    [-1560, -1960], [-1980, -2000], [-1620, -2000], [-1820, -1820], [-1760, -1900],
  ];
  for (const [x, z] of candidates) {
    if (distToLoop(x, z) < 9) continue;
    // skip anything over the frozen lake
    if (x > lk.x0 - 8 && x < lk.x1 + 8 && z > lk.z0 - 8 && z < lk.z1 + 8) continue;
    snowPine(parts, x, z, 0.8 + rng() * 0.7);
  }
  scene.add(staticMesh(parts));
}

// =============================================================================
export function buildAspen(scene) {
  const rng = mulberry32(0x05BE0072); // stable Aspen layout

  // build the whole resort at its ORIGINAL coordinates, then lift it into the new
  // SW-badlands site with one Group. heightAt/addBlocker/addWalkable (above) already
  // sample the NEW ground, so every mesh sits correctly once the Group shifts it.
  const root = new THREE.Group();
  root.position.set(DX, 0, DZ);
  scene.add(root);

  const resort = buildSkiResort(root, rng);
  const town = buildTown(root, rng);
  buildSkiJump(root);
  const lake = buildFrozenLake(root);
  buildPines(root);

  // a little waving flag on the bell tower ridge (warm pennant)
  const flag = staticMesh([
    { geo: B(0.06, 1.4, 0.06), color: BEAM, y: 0.7 },
    { geo: B(0.04, 0.6, 1.0), color: 0xe23b4e, x: 0.02, y: 1.1, z: 0.55 },
  ]);
  flag.position.set(-1735, heightAt(-1735, -1835) + 19.5, -1835);
  root.add(flag);

  // tiny snow material for animated chimney-smoke puffs (one shared material)
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0xdfe7ef, transparent: true, opacity: 0.55 });
  const puffGeo = new THREE.SphereGeometry(0.5, 6, 5);
  const puffs = [];
  for (const s of town.smoke) {
    const m = new THREE.Mesh(puffGeo, smokeMat);
    m.position.set(s.x, s.y, s.z);
    root.add(m);
    puffs.push({ m, base: s, ph: s.ph });
  }

  let time = 0;
  function update(dt) {
    time += dt;

    // gondola cabins glide up & down the cable, evenly spaced, looping
    const a = resort.gondola.a, b = resort.gondola.b;
    for (let i = 0; i < resort.gondola.cabins.length; i++) {
      // triangle wave so cabins run up then back down
      let t = ((time * 0.05 + i / resort.gondola.cabins.length) % 1 + 1) % 1;
      const tri = t < 0.5 ? t * 2 : (1 - t) * 2;
      const cab = resort.gondola.cabins[i];
      cab.position.set(
        lerp(a.x, b.x, tri),
        lerp(a.y, b.y, tri) - Math.sin(tri * Math.PI) * 2.2,
        lerp(a.z, b.z, tri),
      );
    }

    // chairlift rotor spins slowly
    resort.chairlift.rotation.y += dt * 0.4;

    // flag flutters
    flag.rotation.z = Math.sin(time * 3) * 0.18;

    // ice skaters glide on their ellipses, facing along travel
    for (let i = 0; i < lake.skaters.length; i++) {
      const sk = lake.skaters[i];
      const ang = sk.ph + time * sk.sp;
      const x = lake.cx + Math.cos(ang) * sk.rx;
      const z = lake.cz + Math.sin(ang) * sk.rz;
      sk.m.position.set(x, ICE_Y + 0.02, z);
      // heading = tangent of the ellipse (sign of sp sets travel direction)
      sk.m.rotation.y = Math.atan2(-Math.sin(ang) * sk.rx * sk.sp, Math.cos(ang) * sk.rz * sk.sp);
      sk.m.rotation.z = Math.sin(time * 2 + sk.ph) * 0.12; // gentle lean
    }

    // chimney smoke puffs drift up and reset (allocation-light: just set pos/scale)
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const rise = ((time * 0.5 + p.ph) % 1);
      p.m.position.set(
        p.base.x + Math.sin(time * 0.6 + p.ph) * 0.4,
        p.base.y + rise * 4.5,
        p.base.z + Math.cos(time * 0.5 + p.ph) * 0.3,
      );
      const sc = 0.5 + rise * 1.4;
      p.m.scale.setScalar(sc);
      p.m.material.opacity = 0.55 * (1 - rise);
    }
  }

  return {
    places: [
      { name: 'Aspen', x: -1255, z: 1520, kind: 'town' },
      { name: 'Aspen Ski Resort', x: -1415, z: 1610, kind: 'secret' },
      { name: 'Frozen Lake', x: -1245, z: 1360, kind: 'secret' },
      { name: 'Ski Jump', x: -1395, z: 1360, kind: 'secret' },
    ],
    update,
  };
}
