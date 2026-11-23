// golf.js — Maroon Creek Club: a real, playable 9-hole golf course on a green
// parcel just SOUTH of the snowy Aspen shelf, with the snow-capped peaks behind
// (exactly like the real club, which sits in a green valley under the Maroon
// Bells). Routing, pars and yardages mirror the front nine of the real Tom Fazio
// course in Aspen, CO:
//
//   #  Par  Yds        #  Par  Yds
//   1   4   444        6   4   416
//   2   4   453        7   4   444
//   3   4   397        8   5   576
//   4   5   565        9   3   191
//   5   3   227      OUT  36  3713
//
// Two things live here:
//   • buildGolf(scene) — constructs every mesh (fairways, greens, tees, bunkers,
//     Maroon Creek, clubhouse, flags, aspens), returns course data + an update().
//   • course.createGame(ctx) — the interactive round: a classic 3-click swing
//     meter, club selection, simple arcade ball flight, a scorecard, the works.
//
// One golf "world unit" ≈ one yard, so the on-screen "yards to pin" is literal.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { SITES } from './route.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const CONE = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);

// palette — summer-green turf against the alpine snow
const ROUGH = 0x4f7a3a, ROUGHD = 0x3f6630;
const FAIRWAY = 0x7bb24e, FAIRWAY2 = 0x86bd57;
const GREEN = 0x9fd36a, COLLAR = 0x6fa544;
const TEEC = 0x8fc96a, SAND = 0xe7d8a6, WATER = 0x2f7fb0;
const TIMBER = 0x8a5a36, TIMBER_D = 0x603c22, BEAM = 0x6e4a2e;
const WALL = 0xeee4cf, ROOFC = 0x7a3b2c, GLASS = 0x9fc6dc, WINLIT = 0xffd98a;
const ASPENB = 0xe9e7df, ASPENL = 0xd7c24a, ASPENG = 0x6fa050, STONE = 0x9a948a;
const FLAGRED = 0xe23b4e, PINWHITE = 0xf4f6f8;

const BASE = SITES.aspengolf.ground;          // play surface height (carved flat)
const Y = (dy = 0) => BASE + dy;

// Maroon Creek Club rides along with Aspen. The town was relocated by lifting it
// (DX,DZ) off its original site (see aspen.js); the course is authored in that same
// original frame and follows by the IDENTICAL offset, so it always sits just south
// of the clubhouse — wherever Aspen ends up. (DX=DZ=0 until SITES.aspen.center moves,
// so this is a no-op at the original location.) route.js shifts SITES.aspengolf to
// match, so the flat-parcel terrain carve follows too.
const DX = SITES.aspen.center[0] - (-1735), DZ = SITES.aspen.center[1] - (-1925);
const shiftXZ = (p) => { p[0] += DX; p[1] += DZ; return p; };

// --- the front-nine routing (world x,z). Tee + optional doglegleg bend(s) +
// green centre. Chosen to weave the holes inside the parcel and return the 9th
// green to the clubhouse, with greens always sitting just before each next tee.
const HOLES = [
  { par: 4, yds: 444, tee: [-1470, -2180], green: [-1900, -2230] },                    // 1 — opens W along the top
  { par: 4, yds: 453, tee: [-1930, -2270], green: [-2010, -2705] },                    // 2 — down the W side
  { par: 4, yds: 397, tee: [-1985, -2740], green: [-1600, -2775] },                    // 3 — E along the bottom
  { par: 5, yds: 565, tee: [-1565, -2780], bend: [-1470, -2520], green: [-1505, -2240] }, // 4 — long, N up the E side
  { par: 3, yds: 227, tee: [-1480, -2225], green: [-1700, -2270] },                    // 5 — back W across the top
  { par: 4, yds: 416, tee: [-1715, -2300], green: [-1790, -2705] },                    // 6 — S through the middle
  { par: 4, yds: 444, tee: [-1800, -2735], green: [-1530, -2380] },                    // 7 — NE back up
  { par: 5, yds: 576, tee: [-1500, -2360], bend: [-1900, -2340], green: [-1840, -2175] }, // 8 — long dogleg toward home
  { par: 3, yds: 191, tee: [-1900, -2185], green: [-1720, -2160] },                    // 9 — short finish at the clubhouse
];
const OUT_PAR = HOLES.reduce((s, h) => s + h.par, 0);   // 36

const CLUBHOUSE = { x: -1730, z: -2150 };

// Maroon Creek: a stream winding down the parcel; a hazard you must carry.
const CREEK = [
  [-2060, -2150], [-2030, -2360], [-1965, -2520], [-1875, -2640],
  [-1770, -2735], [-1640, -2772], [-1520, -2780],
];
const POND = { x: -1610, z: -2455, r: 17 };   // guards the 7th approach

// lift the authored (original-frame) coordinates into the live world frame so the
// whole course follows Aspen. Done BEFORE the bunkers/parcel derive from them.
for (const h of HOLES) { shiftXZ(h.tee); if (h.bend) shiftXZ(h.bend); shiftXZ(h.green); }
CLUBHOUSE.x += DX; CLUBHOUSE.z += DZ;
for (const c of CREEK) shiftXZ(c);
POND.x += DX; POND.z += DZ;

// greenside + fairway bunkers (built from the routing so they sit sensibly)
const BUNKERS = [];
function buildBunkerList() {
  for (const h of HOLES) {
    const g = h.green, t = h.tee;
    const ang = Math.atan2(g[0] - t[0], g[1] - t[1]);   // approach heading
    const perpX = Math.cos(ang), perpZ = -Math.sin(ang);
    // two greenside bunkers, short-left and right
    BUNKERS.push({ x: g[0] - perpX * 17 - Math.sin(ang) * 8, z: g[1] - perpZ * 17 - Math.cos(ang) * 8, r: 7 });
    BUNKERS.push({ x: g[0] + perpX * 18 - Math.sin(ang) * 4, z: g[1] + perpZ * 18 - Math.cos(ang) * 4, r: 6.5 });
    // a fairway bunker on the longer holes, ~60% out
    if (h.yds > 410) {
      const mx = lerp(t[0], g[0], 0.62), mz = lerp(t[1], g[1], 0.62);
      BUNKERS.push({ x: mx + perpX * 20, z: mz + perpZ * 20, r: 8 });
    }
  }
}
buildBunkerList();

const GREEN_R = 13, COLLAR_R = 15.5, FW_HALF = 16, CREEK_HALF = 4.2;
const PARCEL = { x0: -2125, x1: -1455, z0: -2795, z1: -2140 };  // inner play bounds, inside the carved-flat area (outside = O.B.)
PARCEL.x0 += DX; PARCEL.x1 += DX; PARCEL.z0 += DZ; PARCEL.z1 += DZ;   // follow Aspen

// centreline of a hole (tee → bend → green) for fairway tests & aim help
function centerline(h) {
  return h.bend ? [h.tee, h.bend, h.green] : [h.tee, h.green];
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / L2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function polyDist(px, pz, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    best = Math.min(best, segDist(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  }
  return best;
}

// classify the lie at a point. holeIdx (optional) enables fairway for that hole.
function surfaceAt(x, z, holeIdx) {
  if (x < PARCEL.x0 || x > PARCEL.x1 || z < PARCEL.z0 || z > PARCEL.z1) return 'ob';
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r) return 'water';
  if (polyDist(x, z, CREEK) < CREEK_HALF) return 'water';
  for (const b of BUNKERS) if (Math.hypot(x - b.x, z - b.z) < b.r) return 'sand';
  for (const h of HOLES) if (Math.hypot(x - h.green[0], z - h.green[1]) < GREEN_R) return 'green';
  if (holeIdx != null) {
    if (polyDist(x, z, centerline(HOLES[holeIdx])) < FW_HALF) return 'fairway';
  }
  return 'rough';
}

// --- clubs: simple arcade distances (carry in yards), roll & apex factors -----
const CLUBS = [
  { id: 'DR', name: 'Driver',     carry: 250, roll: 0.20, apex: 0.13 },
  { id: '3W', name: '3-Wood',     carry: 225, roll: 0.18, apex: 0.15 },
  { id: '5W', name: '5-Wood',     carry: 205, roll: 0.16, apex: 0.16 },
  { id: '4I', name: '4-Iron',     carry: 185, roll: 0.12, apex: 0.18 },
  { id: '6I', name: '6-Iron',     carry: 165, roll: 0.10, apex: 0.21 },
  { id: '8I', name: '8-Iron',     carry: 140, roll: 0.08, apex: 0.24 },
  { id: 'PW', name: 'Pitching W', carry: 115, roll: 0.05, apex: 0.28 },
  { id: 'SW', name: 'Sand W',     carry: 80,  roll: 0.03, apex: 0.33 },
  { id: 'PT', name: 'Putter',     carry: 0,   roll: 0,    apex: 0, putter: true },
];
const PUTTER = CLUBS.length - 1;
const PUTT_MAX = 30;            // a full-power putt rolls ~30 yds
const IMPACT = 0.12;           // the "perfect impact" line on the accuracy bar
const HOLE_RADIUS = 1.7;       // ball within this of the pin drops in

// how the lie you're playing FROM scales the shot
const LIE_POWER = { tee: 1, fairway: 1, green: 1, rough: 0.82, sand: 0.62, ob: 1, water: 1 };
// how much the surface you LAND on lets the ball run out
const LAND_ROLL = { fairway: 1, green: 1.15, tee: 1, rough: 0.45, sand: 0.12, ob: 0.5, water: 0 };

// =============================================================================
// GEOMETRY
// =============================================================================
function buildTurf(scene) {
  const parts = [];

  // big rough base — a thin grass carpet laid just over the flat ground
  const cx = (PARCEL.x0 + PARCEL.x1) / 2, cz = (PARCEL.z0 + PARCEL.z1) / 2;
  const w = (PARCEL.x1 - PARCEL.x0) + 12, d = (PARCEL.z1 - PARCEL.z0) + 12;
  parts.push({ geo: B(w, 0.16, d), color: ROUGH, x: cx, y: Y(0.06), z: cz });
  // a couple of darker rough bands for texture
  parts.push({ geo: B(w, 0.16, d * 0.22), color: ROUGHD, x: cx, y: Y(0.07), z: cz - d * 0.18 });
  parts.push({ geo: B(w * 0.5, 0.16, d * 0.16), color: ROUGHD, x: cx + w * 0.18, y: Y(0.07), z: cz + d * 0.22 });

  // fairways: chains of slabs along each centreline
  HOLES.forEach((h, hi) => {
    const pts = centerline(h);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const segs = Math.max(2, Math.round(len / 22));
      const ry = Math.atan2(dx, dz);
      for (let s = 0; s < segs; s++) {
        const t = (s + 0.5) / segs;
        const px = a[0] + dx * t, pz = a[1] + dz * t;
        // taper the fairway in a touch near the tee
        const along = (i + t) / (pts.length - 1);
        const wdt = FW_HALF * 2 * (along < 0.12 ? 0.7 : 1) * (along > 0.92 ? 0.85 : 1);
        parts.push({
          geo: B(wdt, 0.16, len / segs + 2), color: (s % 2 ? FAIRWAY2 : FAIRWAY),
          x: px, y: Y(0.14), z: pz, ry,
        });
      }
    }
  });

  scene.add(mesh(parts));
}

function buildHazardsAndGreens(scene) {
  const parts = [];

  // bunkers (tan discs, raked into the turf) — the bank rings sit just under
  for (const b of BUNKERS) {
    parts.push({ geo: CYL(b.r, b.r, 0.16, 14), color: SAND, x: b.x, y: Y(0.16), z: b.z });
  }

  // Maroon Creek (blue ribbon, lying proud so it reads across the fairways) + the pond
  for (let i = 0; i < CREEK.length - 1; i++) {
    const a = CREEK[i], b = CREEK[i + 1];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    // sandy bank edge (under the water)
    parts.push({
      geo: B(CREEK_HALF * 2 + 3, 0.14, len + 2), color: 0xcdb98a,
      x: (a[0] + b[0]) / 2, y: Y(0.20), z: (a[1] + b[1]) / 2, ry: Math.atan2(dx, dz),
    });
    parts.push({
      geo: B(CREEK_HALF * 2, 0.14, len + 2), color: WATER,
      x: (a[0] + b[0]) / 2, y: Y(0.26), z: (a[1] + b[1]) / 2, ry: Math.atan2(dx, dz),
    });
  }
  parts.push({ geo: CYL(POND.r + 2, POND.r + 2, 0.14, 22), color: 0xcdb98a, x: POND.x, y: Y(0.20), z: POND.z });
  parts.push({ geo: CYL(POND.r, POND.r, 0.14, 22), color: WATER, x: POND.x, y: Y(0.26), z: POND.z });

  // greens (bright discs with a darker collar) + tee boxes
  for (const h of HOLES) {
    parts.push({ geo: CYL(COLLAR_R, COLLAR_R, 0.16, 26), color: COLLAR, x: h.green[0], y: Y(0.16), z: h.green[1] });
    parts.push({ geo: CYL(GREEN_R, GREEN_R, 0.16, 26), color: GREEN, x: h.green[0], y: Y(0.20), z: h.green[1] });
    // the cup
    parts.push({ geo: CYL(0.7, 0.7, 0.3, 10), color: 0x20381e, x: h.green[0], y: Y(0.24), z: h.green[1] });
    // tee box, oriented down the hole
    const ang = Math.atan2(h.green[0] - h.tee[0], h.green[1] - h.tee[1]);
    parts.push({ geo: B(9, 0.18, 7), color: TEEC, x: h.tee[0], y: Y(0.18), z: h.tee[1], ry: ang });
  }

  scene.add(mesh(parts));
}

// a slim alpine aspen (white trunk, golden/green canopy) pushed into parts
function aspen(parts, x, z, s = 1) {
  const g = heightAt(x, z);
  parts.push({ geo: CYL(0.18 * s, 0.26 * s, 5 * s, 6), color: ASPENB, x, y: g + 2.5 * s, z });
  const gold = ((x * 13 + z * 7) | 0) % 3 === 0;
  parts.push({ geo: CONE(2.0 * s, 3.2 * s, 7), color: gold ? ASPENL : ASPENG, x, y: g + 5.6 * s, z });
  parts.push({ geo: CONE(1.4 * s, 2.4 * s, 7), color: gold ? 0xe6cf63 : ASPENG, x, y: g + 7.2 * s, z });
}

function buildTreesAndSigns(scene) {
  const parts = [];
  // aspen groves around the perimeter & between corridors, kept off fairways/greens
  let seed = 0x9e3779b1;
  const rnd = () => (((seed = (seed * 1664525 + 1013904223) >>> 0)) / 4294967296);
  let placed = 0, tries = 0;
  while (placed < 90 && tries < 900) {
    tries++;
    const x = lerp(PARCEL.x0 - 10, PARCEL.x1 + 10, rnd());
    const z = lerp(PARCEL.z0 - 10, PARCEL.z1 + 10, rnd());
    const surf = surfaceAt(x, z);
    // only in the rough / just off the parcel, never on play surfaces
    let nearCenter = false;
    for (const h of HOLES) if (polyDist(x, z, centerline(h)) < FW_HALF + 9) nearCenter = true;
    if (surf === 'green' || surf === 'fairway' || surf === 'sand' || surf === 'water' || nearCenter) continue;
    if (Math.hypot(x - CLUBHOUSE.x, z - CLUBHOUSE.z) < 28) continue;
    aspen(parts, x, z, 0.8 + rnd() * 0.7);
    placed++;
  }
  scene.add(mesh(parts));

  // entrance sign by the clubhouse
  const sx = CLUBHOUSE.x + 16, sz = CLUBHOUSE.z + 10, g = heightAt(sx, sz);
  const sign = mesh([
    { geo: B(0.4, 3, 0.4), color: BEAM, x: -2.2, y: g + 1.5, z: 0 },
    { geo: B(0.4, 3, 0.4), color: BEAM, x: 2.2, y: g + 1.5, z: 0 },
    { geo: B(5.4, 1.8, 0.3), color: TIMBER_D, x: 0, y: g + 3.2, z: 0 },
    { geo: B(5.0, 1.4, 0.18), color: WALL, x: 0, y: g + 3.2, z: 0.18 },
  ]);
  scene.add(sign);
}

// the clubhouse: a handsome timber-and-stone lodge on the north edge
function buildClubhouse(scene) {
  const cx = CLUBHOUSE.x, cz = CLUBHOUSE.z, g = heightAt(cx, cz);
  const parts = [];
  // stone base + timber upper
  parts.push({ geo: B(26, 2, 15), color: STONE, x: cx, y: g + 1, z: cz });
  parts.push({ geo: B(24, 5, 13), color: WALL, x: cx, y: g + 4.5, z: cz });
  parts.push({ geo: B(24.6, 0.6, 13.6), color: BEAM, x: cx, y: g + 7.2, z: cz });
  // big gabled roof
  parts.push({ geo: CONE(15.5, 5.5, 4), color: ROOFC, x: cx, y: g + 9.6, z: cz, ry: Math.PI / 4 });
  // stone chimney
  parts.push({ geo: B(2.2, 9, 2.2), color: STONE, x: cx + 9, y: g + 5.5, z: cz - 4 });
  // a wing
  parts.push({ geo: B(10, 4, 9), color: WALL, x: cx - 15, y: g + 3, z: cz + 1 });
  parts.push({ geo: CONE(7.5, 3.6, 4), color: ROOFC, x: cx - 15, y: g + 6.6, z: cz + 1, ry: Math.PI / 4 });
  // warm windows along the front (facing +z, toward the course is -z; veranda on the course side)
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(1.6, 1.8, 0.3), color: WINLIT, x: cx + i * 3.0, y: g + 4.4, z: cz - 6.6 });
  }
  // covered veranda facing the 1st tee / 9th green
  parts.push({ geo: B(24, 0.4, 5), color: TIMBER, x: cx, y: g + 3.0, z: cz - 9 });
  for (const px of [cx - 10, cx - 3, cx + 4, cx + 11]) {
    parts.push({ geo: B(0.5, 3, 0.5), color: BEAM, x: px, y: g + 1.6, z: cz - 11.2 });
  }
  scene.add(mesh(parts));
  addBlocker(cx, cz, 0, 13, 8, g + 6);
  addBlocker(cx - 15, cz + 1, 0, 5.5, 5, g + 5);
  // solid floors and veranda so the player does not fall through
  addWalkable(cx, cz, 0, 13, 7.5, g + 2.1);          // main floor above stone base
  addWalkable(cx, cz - 9, 0, 12, 2.5, g + 3.2);       // veranda
  addWalkable(cx - 15, cz + 1, 0, 5, 4.5, g + 2.1);   // wing floor

  // a starter's podium out front — walk up & press E here to tee off
  const sx = cx, sz = cz - 14, sg = heightAt(sx, sz);
  const podium = mesh([
    { geo: B(2.4, 1.2, 1.6), color: TIMBER, x: 0, y: 0.6, z: 0 },
    { geo: B(2.8, 0.3, 2.0), color: BEAM, x: 0, y: 1.3, z: 0 },
    { geo: B(0.3, 1.6, 0.3), color: BEAM, x: -1, y: 2.1, z: 0 },
    { geo: B(1.6, 1.0, 0.16), color: 0x1f6f3a, x: 0.2, y: 2.6, z: 0 },  // little green ⛳ board
  ]);
  podium.position.set(sx, sg, sz);
  scene.add(podium);
  return { x: sx, z: sz };
}

function mesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// flags: a pole + waving pennant + a ball-on-stick "you are here" we reuse for
// the aim marker. One group per hole so update() can flutter them.
function buildFlag(scene, x, z, n) {
  const g = new THREE.Group();
  g.position.set(x, Y(0.06), z);
  const pole = new THREE.Mesh(B(0.12, 7, 0.12), new THREE.MeshLambertMaterial({ color: 0xf4f6f8 }));
  pole.position.y = 3.5; g.add(pole);
  const flag = new THREE.Mesh(B(0.08, 1.3, 2.0), new THREE.MeshLambertMaterial({ color: FLAGRED }));
  flag.position.set(0.05, 6.2, 1.0); g.add(flag);
  scene.add(g);
  return { group: g, flag, ph: n * 1.3 };
}

// =============================================================================
export function buildGolf(scene) {
  buildTurf(scene);
  buildHazardsAndGreens(scene);
  buildTreesAndSigns(scene);
  const starter = buildClubhouse(scene);

  const flags = HOLES.map((h, i) => buildFlag(scene, h.green[0], h.green[1], i));

  const course = {
    holes: HOLES, OUT_PAR, clubs: CLUBS, PUTTER, surfaceAt, centerline,
    BASE, PARCEL, clubhouse: CLUBHOUSE,
  };

  let time = 0;
  function update(dt) {
    time += dt;
    for (const f of flags) f.flag.rotation.y = Math.sin(time * 2.2 + f.ph) * 0.5 + 0.4;
  }

  return {
    course, starter, update,
    places: [
      { name: '⛳ Maroon Creek Club', x: CLUBHOUSE.x, z: CLUBHOUSE.z - 24, kind: 'town' },
    ],
    createGame: (ctx) => createGame(ctx, course, flags),
  };
}

// =============================================================================
// THE GAME — a 3-click swing-meter round of golf
// =============================================================================
function createGame(ctx, course, flags) {
  // ctx: { THREE? , scene, player, camera, setMode, toast, keys, hud }
  const { scene, player, camera, setMode, toast, keys, hud } = ctx;
  const HOLES = course.holes;

  // a white ball + soft shadow
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 10),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
  );
  ball.castShadow = true; ball.visible = false; scene.add(ball);
  const ballShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 14),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 }),
  );
  ballShadow.rotation.x = -Math.PI / 2; ballShadow.visible = false; scene.add(ballShadow);

  // an aim arrow on the ground (a long thin chevron) the player rotates
  const aimArrow = new THREE.Group();
  const shaft = new THREE.Mesh(B(1.0, 0.1, 26), new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.8 }));
  shaft.position.z = 14; aimArrow.add(shaft);
  const headA = new THREE.Mesh(B(3.2, 0.1, 0.9), new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.8 }));
  headA.position.set(0, 0, 27); aimArrow.add(headA);
  aimArrow.visible = false; scene.add(aimArrow);

  // a golf club in the player's hands (added on start, removed on exit)
  const club = new THREE.Mesh(B(0.06, 2.2, 0.06), new THREE.MeshLambertMaterial({ color: 0x2c2c30 }));

  const gp = {
    active: false,
    holeIdx: 0,
    strokes: 0, total: 0, scores: [],          // strokes per finished hole
    ballPos: new THREE.Vector3(),
    aim: 0,                                     // heading (atan2(dx,dz))
    clubIdx: 0,
    lie: 'tee',
    phase: 'aim',                              // aim | rising | falling | flight | settle | holed | done
    marker: 0, dir: 1, powerLock: null,        // swing-meter state
    fly: null,                                 // active flight animation
    swingAnim: 0,
    msg: '',
    camPos: new THREE.Vector3(), camInit: false,
  };

  const pin = (i) => HOLES[i].green;
  const distToPin = () => Math.hypot(gp.ballPos.x - pin(gp.holeIdx)[0], gp.ballPos.z - pin(gp.holeIdx)[1]);
  const headingTo = (tx, tz) => Math.atan2(tx - gp.ballPos.x, tz - gp.ballPos.z);

  function suggestClub() {
    if (gp.lie === 'green') { gp.clubIdx = course.PUTTER; return; }
    const d = distToPin();
    // pick the shortest club that can still reach (so you don't always bomb driver)
    let best = 0, bestErr = 1e9;
    for (let i = 0; i < course.clubs.length; i++) {
      const c = course.clubs[i];
      if (c.putter) continue;
      const reach = c.carry * (1 + c.roll * 0.5);
      const err = reach >= d ? (reach - d) : (d - reach) * 3;  // prefer just-enough club
      if (err < bestErr) { bestErr = err; best = i; }
    }
    gp.clubIdx = best;
  }

  function teeUp() {
    const h = HOLES[gp.holeIdx];
    gp.ballPos.set(h.tee[0], course.BASE, h.tee[1]);
    gp.strokes = 0;
    gp.lie = 'tee';
    gp.aim = Math.atan2(h.green[0] - h.tee[0], h.green[1] - h.tee[1]);
    suggestClub();
    gp.phase = 'aim';
    gp.powerLock = null; gp.marker = 0;
    placeBallVisual();
    const par = h.par;
    toast(`⛳ Hole ${gp.holeIdx + 1} · Par ${par} · ${h.yds} yds — line it up and swing! (Space)`, 5200);
  }

  function placeBallVisual() {
    ball.visible = true; ballShadow.visible = true; aimArrow.visible = (gp.phase === 'aim');
    ball.position.copy(gp.ballPos); ball.position.y = course.BASE + 0.75;
    ballShadow.position.set(gp.ballPos.x, course.BASE + 0.30, gp.ballPos.z);
    aimArrow.position.set(gp.ballPos.x, course.BASE + 0.32, gp.ballPos.z);
    aimArrow.rotation.y = gp.aim;
    // stand the golfer just behind & beside the ball, facing the aim
    player.group.visible = true;
    const bx = gp.ballPos.x - Math.sin(gp.aim) * 1.6 - Math.cos(gp.aim) * 1.1;
    const bz = gp.ballPos.z - Math.cos(gp.aim) * 1.6 + Math.sin(gp.aim) * 1.1;
    player.group.position.set(bx, course.BASE, bz);
    player.facing = gp.aim;
    if (player.body) player.body.rotation.y = gp.aim;
  }

  function start() {
    gp.active = true;
    gp.holeIdx = 0; gp.total = 0; gp.scores = []; gp.camInit = false;
    if (!club.parent && player.body) { player.body.add(club); club.position.set(0.5, 1.1, 0.3); club.rotation.x = 0.5; }
    setMode('golf');
    teeUp();
    hud.setGolfHud(hudState());
  }

  function exit(quiet) {
    gp.active = false;
    ball.visible = false; ballShadow.visible = false; aimArrow.visible = false;
    if (club.parent) club.parent.remove(club);
    if (player.armL) { player.armL.rotation.x = 0; player.armR.rotation.x = 0; }
    player.group.visible = true;
    player.spawn(course.clubhouse.x, course.clubhouse.z - 17);
    setMode('walk');
    hud.setGolfHud(null);
    if (!quiet) toast('⛳ Thanks for playing Maroon Creek!', 3500);
  }

  // ---- swing: a 3-click meter. tap1 start rising, tap2 set power, tap3 set
  // accuracy. Missing the impact line curves & shortens the shot. ------------
  function tapMeter() {
    if (gp.phase === 'aim') { gp.phase = 'rising'; gp.marker = 0; gp.dir = 1; gp.powerLock = null; return; }
    if (gp.phase === 'rising') { gp.powerLock = clamp(gp.marker, 0.05, 1); gp.phase = 'falling'; return; }
    if (gp.phase === 'falling') { fireShot(gp.powerLock, gp.marker); return; }
  }

  function fireShot(powerT, accT) {
    const c = course.clubs[gp.clubIdx];
    const liePow = LIE_POWER[gp.lie] ?? 1;
    const deviation = accT - IMPACT;                       // 0 = pure
    const lateral = clamp(deviation, -0.9, 0.9) * 0.30;    // radians of push/pull
    const distMult = 1 - Math.min(0.26, Math.abs(deviation) * 0.42);

    let dist;
    if (c.putter) dist = PUTT_MAX * powerT * distMult * (gp.lie === 'green' ? 1 : 0.7);
    else dist = c.carry * powerT * distMult * liePow;

    const dir = gp.aim + lateral;
    const ux = Math.sin(dir), uz = Math.cos(dir);
    const start = gp.ballPos.clone();
    const carryEnd = new THREE.Vector3(start.x + ux * dist, course.BASE, start.z + uz * dist);

    // roll-out: depends on what we land on
    const landSurf = course.surfaceAt(carryEnd.x, carryEnd.z, gp.holeIdx);
    const rollFac = LAND_ROLL[landSurf] ?? 0.4;
    const rollDist = c.putter ? 0 : dist * c.roll * rollFac;
    const rest = new THREE.Vector3(carryEnd.x + ux * rollDist, course.BASE, carryEnd.z + uz * rollDist);

    gp.strokes++; gp.total++;
    gp.phase = 'flight';
    gp.swingAnim = 0;
    aimArrow.visible = false;
    const apex = c.putter ? 0 : Math.max(2, dist * c.apex);
    const flightT = c.putter ? clamp(dist / 26, 0.25, 1.4) : clamp(dist / 95, 0.55, 3.4);
    gp.fly = { start, carryEnd, rest, apex, t: 0, flightT, rollT: rollDist > 0.5 ? clamp(rollDist / 60, 0.25, 1.1) : 0, phase: 'air' };
    hud.setGolfHud(hudState());
  }

  function resolveRest(r) {
    let surf = course.surfaceAt(r.x, r.z, gp.holeIdx);

    // holed out?
    if (Math.hypot(r.x - pin(gp.holeIdx)[0], r.z - pin(gp.holeIdx)[1]) < HOLE_RADIUS) {
      gp.ballPos.copy(r); gp.ballPos.y = course.BASE;
      holeComplete();
      return;
    }

    if (surf === 'water' || surf === 'ob') {
      // penalty drop: nearest point on the hole centreline, pulled back a touch
      const pts = course.centerline(HOLES[gp.holeIdx]);
      let bx = pts[0][0], bz = pts[0][1], bd = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        for (let t = 0; t <= 1; t += 0.05) {
          const px = lerp(pts[i][0], pts[i + 1][0], t), pz = lerp(pts[i][1], pts[i + 1][1], t);
          const d = Math.hypot(px - r.x, pz - r.z);
          if (d < bd) { bd = d; bx = px; bz = pz; }
        }
      }
      gp.total++; gp.strokes++;                         // penalty stroke
      gp.ballPos.set(bx, course.BASE, bz);
      gp.lie = course.surfaceAt(bx, bz, gp.holeIdx);
      if (gp.lie === 'ob' || gp.lie === 'water') gp.lie = 'rough';
      toast(surf === 'water' ? '💦 In the drink! Penalty stroke — drop in the fairway.' : '🚩 Out of bounds! Penalty stroke.', 4200);
    } else {
      gp.ballPos.copy(r); gp.ballPos.y = course.BASE;
      gp.lie = surf;
    }

    // safety: give up after a brutal hole so you never get stuck
    if (gp.strokes >= 12) { toast('Picked up after a rough one — onward!', 3500); holeComplete(true); return; }

    suggestClub();
    gp.aim = headingTo(pin(gp.holeIdx)[0], pin(gp.holeIdx)[1]);
    gp.phase = 'aim'; gp.powerLock = null; gp.marker = 0;
    placeBallVisual();
    hud.setGolfHud(hudState());
  }

  const SCORE_NAME = (s, par) => {
    const d = s - par;
    if (s === 1) return 'Hole-in-one! 🎉';
    if (d <= -3) return 'Albatross! 🦅';
    if (d === -2) return 'Eagle! 🦅';
    if (d === -1) return 'Birdie! 🐦';
    if (d === 0) return 'Par';
    if (d === 1) return 'Bogey';
    if (d === 2) return 'Double bogey';
    return `+${d}`;
  };

  function holeComplete(pickedUp) {
    const h = HOLES[gp.holeIdx];
    gp.scores[gp.holeIdx] = gp.strokes;
    const name = pickedUp ? `${gp.strokes} strokes` : SCORE_NAME(gp.strokes, h.par);
    const toPar = gp.total - HOLES.slice(0, gp.holeIdx + 1).reduce((s, x) => s + x.par, 0);
    toast(`⛳ Hole ${gp.holeIdx + 1}: ${gp.strokes} (${name}) · ${fmtPar(toPar)} thru ${gp.holeIdx + 1}`, 4600);
    gp.phase = 'between';
    gp.betweenT = 1.8;
    ball.visible = false; ballShadow.visible = false;
  }

  function fmtPar(n) { return n === 0 ? 'Even' : n > 0 ? `+${n}` : `${n}`; }

  function nextHole() {
    gp.holeIdx++;
    if (gp.holeIdx >= HOLES.length) { finishRound(); return; }
    teeUp();
    hud.setGolfHud(hudState());
  }

  function finishRound() {
    hud.showGolfCard(gp.scores.map((s, i) => ({ hole: i + 1, par: HOLES[i].par, strokes: s })),
      gp.total, course.OUT_PAR, () => exit(true));
  }

  function hudState() {
    const h = HOLES[gp.holeIdx];
    // to-par over only the holes you've actually finished (accurate scoreboard)
    let sDone = 0, pDone = 0, nDone = 0;
    for (let i = 0; i < HOLES.length; i++) {
      if (gp.scores[i] != null) { sDone += gp.scores[i]; pDone += HOLES[i].par; nDone++; }
    }
    return {
      hole: gp.holeIdx + 1, par: h.par, yds: h.yds,
      stroke: gp.strokes + 1,
      toPin: Math.round(distToPin()),
      lie: gp.lie,
      club: course.clubs[gp.clubIdx].name,
      total: gp.total, outPar: course.OUT_PAR,
      thruPar: fmtPar(sDone - pDone), thru: nDone,
      phase: gp.phase,
      marker: gp.marker, powerLock: gp.powerLock, impact: IMPACT,
    };
  }

  // ---- per-frame ----------------------------------------------------------
  function update(dt) {
    if (!gp.active) return;

    if (gp.phase === 'between') {
      gp.betweenT -= dt;
      if (gp.betweenT <= 0) nextHole();
      return;
    }

    // aim with A/D (or arrows)
    if (gp.phase === 'aim') {
      let turn = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
      // subtract so D/→ swings the aim right and A/← swings it left (chase cam faces down-aim)
      if (turn) { gp.aim -= turn * dt * 0.9; aimArrow.rotation.y = gp.aim; placeBallVisual(); }
    }

    // swing meter motion
    if (gp.phase === 'rising') {
      gp.marker += dt * 1.25;
      if (gp.marker >= 1) { gp.marker = 1; gp.powerLock = 1; gp.phase = 'falling'; }
    } else if (gp.phase === 'falling') {
      gp.marker -= dt * 1.0;
      if (gp.marker <= 0) { gp.marker = 0; fireShot(gp.powerLock, 0); }   // bottomed out = perfect-ish
    }

    // little swing animation on the avatar during the strike
    if (gp.phase === 'flight' && player.armL) {
      gp.swingAnim = Math.min(1, gp.swingAnim + dt * 3);
      const a = gp.swingAnim;
      player.armL.rotation.x = lerp(-2.2, 1.1, a);
      player.armR.rotation.x = lerp(-2.2, 1.1, a);
    } else if (gp.phase === 'aim' && player.armL) {
      player.armL.rotation.x = -2.2 * 0.5;   // address position
      player.armR.rotation.x = -2.2 * 0.5;
    }

    // ball flight
    if (gp.phase === 'flight' && gp.fly) {
      const f = gp.fly;
      if (f.phase === 'air') {
        f.t += dt / f.flightT;
        if (f.t >= 1) { f.t = 1; f.phase = f.rollT > 0 ? 'roll' : 'done'; f.rt = 0; }
        const p = f.t;
        ball.position.x = lerp(f.start.x, f.carryEnd.x, p);
        ball.position.z = lerp(f.start.z, f.carryEnd.z, p);
        ball.position.y = course.BASE + 0.75 + Math.sin(p * Math.PI) * f.apex;
      } else if (f.phase === 'roll') {
        f.rt += dt / f.rollT;
        if (f.rt >= 1) { f.rt = 1; f.phase = 'done'; }
        const p = 1 - (1 - f.rt) * (1 - f.rt);   // ease-out
        ball.position.x = lerp(f.carryEnd.x, f.rest.x, p);
        ball.position.z = lerp(f.carryEnd.z, f.rest.z, p);
        ball.position.y = course.BASE + 0.75;
      }
      ballShadow.position.set(ball.position.x, course.BASE + 0.30, ball.position.z);
      if (f.phase === 'done') { const rest = f.rest; gp.fly = null; resolveRest(rest); }
    }

    // keep the scoreboard & swing meter live every frame
    if (gp.active && gp.phase !== 'between') hud.setGolfHud(hudState());
  }

  // camera: sit behind the ball looking down the aim line; trail the ball in flight
  const _desired = new THREE.Vector3(), _look = new THREE.Vector3();
  function updateCamera(dt, focusOut) {
    const bp = gp.phase === 'flight' && gp.fly ? ball.position : gp.ballPos;
    const aim = gp.aim;
    const back = 22, high = 11;
    _desired.set(bp.x - Math.sin(aim) * back, course.BASE + high, bp.z - Math.cos(aim) * back);
    if (gp.phase === 'flight') { _desired.y += (gp.fly ? gp.fly.apex * 0.25 : 0); }
    if (!gp.camInit) { gp.camPos.copy(_desired); gp.camInit = true; }
    gp.camPos.lerp(_desired, Math.min(1, dt * 3.2));
    camera.position.copy(gp.camPos);
    _look.set(bp.x + Math.sin(aim) * 6, course.BASE + 1.5, bp.z + Math.cos(aim) * 6);
    if (gp.phase === 'flight') _look.copy(ball.position);
    camera.lookAt(_look);
    if (focusOut) focusOut.set(bp.x, course.BASE, bp.z);
  }

  function onKeyDown(code) {
    if (!gp.active) return;
    if (code === 'Escape' || code === 'KeyE') { exit(); return; }
    if (gp.phase === 'between' || gp.phase === 'flight') return;
    if (code === 'Space') { tapMeter(); hud.setGolfHud(hudState()); return; }
    if (gp.phase !== 'aim') return;                  // club/aim locked once swinging
    if (code === 'KeyW' || code === 'BracketRight') { cycleClub(1); }
    if (code === 'KeyS' || code === 'BracketLeft') { cycleClub(-1); }
    if (code === 'KeyR') { gp.aim = headingTo(pin(gp.holeIdx)[0], pin(gp.holeIdx)[1]); placeBallVisual(); }
  }
  function cycleClub(d) {
    if (gp.lie === 'green') return;                  // putter only on the green
    do { gp.clubIdx = (gp.clubIdx + d + course.clubs.length) % course.clubs.length; }
    while (course.clubs[gp.clubIdx].putter);         // skip putter off the green
    hud.setGolfHud(hudState());
  }

  // touch / button handlers handed to the HUD
  const handlers = {
    onSwing: () => { if (gp.phase === 'aim' || gp.phase === 'rising' || gp.phase === 'falling') { tapMeter(); hud.setGolfHud(hudState()); } },
    onAimLeft: () => { if (gp.phase === 'aim') { gp.aim -= 0.06; placeBallVisual(); } },
    onAimRight: () => { if (gp.phase === 'aim') { gp.aim += 0.06; placeBallVisual(); } },
    onClubPrev: () => cycleClub(-1),
    onClubNext: () => cycleClub(1),
    onExit: () => exit(),
  };

  return { start, exit, update, updateCamera, onKeyDown, handlers, get active() { return gp.active; } };
}
