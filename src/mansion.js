// mansion.js — "Jack's Sky Mansion": a private modern glass mansion perched on
// its own Colorado peak northwest of Telluride, reachable by helicopter (or the
// G teleport menu). You walk right inside: an arcade, an indoor pool, a home
// theater, a SECRET gold vault, a model F1 race track and a mini train-table
// model of this whole game world. Outside on the terrace: an infinity pool &
// hot tub, a clifftop helipad with a rideable helicopter, a glass garage of
// sports cars, and a lookout tower with a telescope.
//
// Style matches the rest of the game: chunky low-poly, merged vertex-colored
// meshes (PART_MAT) for solids, a couple of shared translucent materials for
// glass & water, zero per-frame allocations in update().
import * as THREE from 'three';
import { makeWaterMaterial } from './gfx/water.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { taperBoxGeo, domeGeo } from './shapes.js';
import { shelfUnit, kioskParts, addDisplayRoom, fillOrder, wallRun } from './displayroom.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);

// --- palette ----------------------------------------------------------------
const PLINTH = 0x6c7075, PLINTH_D = 0x53565b, ROCK = 0x8d9298;
const STONE = 0xd9d3c7, DECK = 0xb4895a, DECK_D = 0x7a5a3a;
const STEEL = 0x2b2f34, STEEL_L = 0x565d65, WHITE = 0xf4f4ee, BLACK = 0x15171b, CREAM = 0xeae4d8;
const WARM = 0xffd98a, GOLD = 0xf2c64b, RED = 0xcf382b, YEL = 0xf2c12e, BLUE = 0x2b6fd6;
const GREEN = 0x5aa64f, TURF = 0x3f8f4a, CARPET = 0x6e2030;
const DARKWALL = 0x2a2330, WATER = 0x39c0e0;

// shared see-through materials (made once)
const GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0xbfe6f4, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide });
const WATER_MAT = makeWaterMaterial({ color: 0x2a8fb0, opacity: 0.88, scale: 3, strength: 0.35, shore: false });   // pool water (a built basin: no bank, no foam)
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });

// where things live in the world (far NW mountains, north of Telluride)
const CX = -3950, CZ = -1720;          // mansion / terrace center
const FOOT = { x: -3690, z: -1470 };   // valley helipad where the chopper waits

export function buildMansion(scene) {
  // ---- sit the whole estate on top of the local peak ----------------------
  let maxH = -Infinity, minH = Infinity;
  for (let ix = -42; ix <= 42; ix += 6)
    for (let iz = -34; iz <= 34; iz += 6) {
      const h = heightAt(CX + ix, CZ + iz);
      if (h > maxH) maxH = h;
      if (h < minH) minH = h;
    }
  const FY = maxH + 4;          // mansion main-floor height
  const baseBottom = minH - 4;  // foot of the plinth
  const WH = 5;                 // wall / ceiling height

  // animated bits collected for update()
  const anim = { movers: [], water: [], beacons: [], bubbles: [], T: 0 };

  // --- local helpers (capture scene + FY) ----------------------------------
  function M(parts, mat = PART_MAT) {
    const m = new THREE.Mesh(mergeParts(parts), mat);
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  // merged-glow helper for emissive accents
  function G(parts) { const m = new THREE.Mesh(mergeParts(parts), GLOW_MAT); scene.add(m); return m; }

  // an axis-aligned wall from (x0,z0)→(x1,z1), height h above the floor, as a
  // glass or solid panel + matching blocker(s); opt.gap leaves a doorway.
  function wall(x0, z0, x1, z1, h, opt = {}) {
    const T = opt.t || 0.32;
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const mx0 = (x0 + x1) / 2, mz0 = (z0 + z1) / 2;
    const gap = opt.gap || 0, gc = opt.gapAt || 0;
    const segs = [];
    if (gap > 0) {
      const half = len / 2, a1 = gc - gap / 2, b0 = gc + gap / 2;
      if (a1 > -half) segs.push([(-half + a1) / 2, a1 + half]);
      if (b0 < half) segs.push([(b0 + half) / 2, half - b0]);
    } else segs.push([0, len]);
    for (const [off, sl] of segs) {
      const mx = horiz ? mx0 + off : mx0, mz = horiz ? mz0 : mz0 + off;
      const gw = horiz ? sl : T, gd = horiz ? T : sl;
      if (opt.glass) {
        const m = new THREE.Mesh(BX(gw, h, gd), GLASS_MAT);
        m.position.set(mx, FY + h / 2, mz); m.receiveShadow = true; scene.add(m);
      } else {
        M([{ geo: BX(gw, h, gd), color: opt.color != null ? opt.color : CREAM, x: mx, y: FY + h / 2, z: mz }]);
      }
      if (!opt.noBlock) addBlocker(mx, mz, 0, gw / 2, gd / 2, FY + h);
    }
  }

  // a flat surface tile laid on the terrace (cosmetic; the walkable is at FY)
  function tile(x, z, w, d, color, y = FY + 0.03) {
    M([{ geo: BX(w, 0.06, d), color, x, y, z }]);
  }

  // =========================================================================
  // 1. PEAK FOUNDATION + TERRACE
  // =========================================================================
  const plinthH = FY - baseBottom;
  M([
    { geo: taperBoxGeo(78, 62, 86, 70, plinthH), color: PLINTH, y: baseBottom + plinthH / 2 },
    { geo: taperBoxGeo(70, 54, 80, 64, 1.2), color: PLINTH_D, y: FY - 1.4 },
  ]);
  // a few rocky outcrops hugging the base so it reads as a natural summit
  {
    const rocks = [];
    for (const [ax, az, r] of [[-44, 8, 5], [40, -10, 6], [-30, -38, 5], [34, 34, 5.5], [0, 40, 4.5], [-46, -22, 4]]) {
      const g = heightAt(CX + ax, CZ + az);
      rocks.push({ geo: domeGeo(r, 8), color: ROCK, x: CX + ax, y: g - 0.5, z: CZ + az });
      rocks.push({ geo: domeGeo(r * 0.6, 8), color: PLINTH_D, x: CX + ax + r * 0.4, y: g - 0.3, z: CZ + az + r * 0.3 });
    }
    M(rocks);
  }

  // walkable terrace deck (covers the whole estate footprint at FY)
  addWalkable(CX, CZ, 0, 41, 33, FY);
  tile(CX, CZ, 82, 66, STONE);                       // pale stone terrace
  tile(CX, CZ + 8, 50, 30, DECK, FY + 0.05);          // warm wood entertaining deck
  // planter strips of greenery along the back
  tile(CX, CZ - 30, 70, 3, TURF, FY + 0.06);

  // glass parapet around the cliff edge (leaves a gap at the tower stairs)
  wall(CX - 40, CZ + 32, CX + 40, CZ + 32, 1.1, { glass: true });          // front rail (behind the infinity pool)
  wall(CX - 40, CZ - 32, CX + 40, CZ - 32, 1.1, { glass: true, gap: 5, gapAt: -34 }); // back rail, gap at the tower stairs
  wall(CX - 40, CZ - 32, CX - 40, CZ + 32, 1.1, { glass: true });          // west rail
  wall(CX + 40, CZ - 32, CX + 40, CZ + 32, 1.1, { glass: true });          // east rail

  // =========================================================================
  // 2. THE GLASS HOUSE SHELL  (footprint x[CX-25,CX+25] z[CZ-26,CZ-1])
  // =========================================================================
  const HX0 = CX - 25, HX1 = CX + 25, HZ0 = CZ - 26, HZ1 = CZ - 1;
  wall(HX0, HZ0, HX1, HZ0, WH, { glass: true });                 // back (north)
  wall(HX0, HZ0, HX0, HZ1, WH, { glass: true });                 // west
  wall(HX1, HZ0, HX1, HZ1, WH, { glass: true });                 // east
  wall(HX0, HZ1, HX1, HZ1, WH, { glass: true, gap: 3.4, gapAt: 0 }); // front, big entry
  // translucent glass roof so light & the camera get inside
  {
    const r = new THREE.Mesh(BX(52, 0.3, 27), GLASS_MAT);
    r.position.set(CX, FY + WH + 0.1, (HZ0 + HZ1) / 2); scene.add(r);
  }
  // crisp white roof fascia / overhang frame (solid, non-blocking trim above head height)
  M([
    { geo: BX(53.4, 0.5, 1.0), color: WHITE, x: CX, y: FY + WH + 0.3, z: HZ1 + 0.3 },
    { geo: BX(53.4, 0.5, 1.0), color: WHITE, x: CX, y: FY + WH + 0.3, z: HZ0 - 0.3 },
    { geo: BX(1.0, 0.5, 27.6), color: WHITE, x: HX0 - 0.3, y: FY + WH + 0.3, z: (HZ0 + HZ1) / 2 },
    { geo: BX(1.0, 0.5, 27.6), color: WHITE, x: HX1 + 0.3, y: FY + WH + 0.3, z: (HZ0 + HZ1) / 2 },
  ]);
  // entry canopy + warm glow by the door
  M([{ geo: BX(6, 0.3, 3), color: WHITE, x: CX, y: FY + 3.4, z: HZ1 + 1.4 },
     { geo: BX(0.3, 3.4, 0.3), color: STEEL, x: CX - 2.6, y: FY + 1.7, z: HZ1 + 2.7 },
     { geo: BX(0.3, 3.4, 0.3), color: STEEL, x: CX + 2.6, y: FY + 1.7, z: HZ1 + 2.7 }]);
  anim.beacons.push(makeBeacon(CX - 2.6, FY + 3.2, HZ1 + 2.7, WARM, 0.0));
  anim.beacons.push(makeBeacon(CX + 2.6, FY + 3.2, HZ1 + 2.7, WARM, 0.0));

  // glowing name sign over the entry
  scene.add(nameSign('JACK\'S', CX, FY + WH - 0.4, HZ1 + 0.25));

  // =========================================================================
  // 3. INTERIOR — open plan great room + wings
  // =========================================================================
  // warm interior floor accent
  tile(CX, (HZ0 + HZ1) / 2 + 1, 48, 23, 0xcdb896, FY + 0.04);

  // ---- HOME THEATER (dark box, NE corner) x[CX+9,CX+24] z[CZ-25,CZ-9] ----
  {
    const tx0 = CX + 9, tx1 = CX + 24, tz0 = CZ - 25, tz1 = CZ - 9;
    wall(tx0, tz0, tx0, tz1, WH, { color: DARKWALL, gap: 2.0, gapAt: 6.5 });   // west wall + door
    wall(tx0, tz1, tx1, tz1, WH, { color: DARKWALL });                          // south wall
    wall(tx1, tz0, tx1, tz1, WH, { color: DARKWALL });                          // east wall
    wall(tx0, tz0, tx1, tz0, WH, { color: DARKWALL });                          // north wall
    // dark ceiling to kill the daylight
    M([{ geo: BX(tx1 - tx0 + 0.3, 0.25, tz1 - tz0 + 0.3), color: BLACK, x: (tx0 + tx1) / 2, y: FY + WH - 0.1, z: (tz0 + tz1) / 2 }]);
    M([{ geo: BX(tx1 - tx0 + 0.3, 0.06, tz1 - tz0 + 0.3), color: CARPET, x: (tx0 + tx1) / 2, y: FY + 0.05, z: (tz0 + tz1) / 2 }]);
    // big screen on the north wall
    M([{ geo: BX(11, 4.2, 0.2), color: BLACK, x: (tx0 + tx1) / 2, y: FY + 2.6, z: tz0 + 0.3 }]);
    G([{ geo: BX(10.2, 3.5, 0.1), color: 0x9fc8ff, x: (tx0 + tx1) / 2, y: FY + 2.6, z: tz0 + 0.42 }]);
    // tiered red seats facing the screen
    const seats = [];
    for (let row = 0; row < 3; row++) {
      const sz = tz0 + 6 + row * 3.2, sy = FY + 0.25 + row * 0.35;
      for (let c = 0; c < 4; c++) {
        const sx = (tx0 + tx1) / 2 - 4.2 + c * 2.8;
        seats.push({ geo: BX(1.7, 0.6, 1.6), color: CARPET, x: sx, y: sy + 0.3, z: sz });
        seats.push({ geo: BX(1.7, 1.2, 0.4), color: CARPET, x: sx, y: sy + 0.9, z: sz + 0.7 });
        if (row > 0) seats.push({ geo: BX(tx1 - tx0 - 1, 0.3, 3.2), color: 0x241c20, x: (tx0 + tx1) / 2, y: FY + 0.1 + row * 0.35, z: sz }); // riser
      }
    }
    M(seats);
    // popcorn stand by the door
    M([{ geo: BX(1.2, 1.0, 0.9), color: RED, x: tx0 + 1.4, y: FY + 0.5, z: tz1 - 1.5 },
       { geo: BX(1.3, 0.1, 1.0), color: YEL, x: tx0 + 1.4, y: FY + 1.05, z: tz1 - 1.5 }]);
  }

  // ---- SECRET VAULT (hidden box, back-center) x[CX-5,CX+5] z[CZ-25.5,CZ-19.5]
  {
    const vx0 = CX - 5, vx1 = CX + 5, vz0 = CZ - 25.5, vz1 = CZ - 19.5;
    wall(vx0, vz0, vx0, vz1, WH - 0.6, { color: PLINTH_D });
    wall(vx1, vz0, vx1, vz1, WH - 0.6, { color: PLINTH_D });
    wall(vx0, vz0, vx1, vz0, WH - 0.6, { color: PLINTH_D });
    wall(vx0, vz1, vx1, vz1, WH - 0.6, { color: PLINTH_D, gap: 1.4, gapAt: 0 }); // hidden doorway
    M([{ geo: BX(vx1 - vx0 + 0.2, 0.2, vz1 - vz0 + 0.2), color: PLINTH_D, x: CX, y: FY + WH - 0.7, z: (vz0 + vz1) / 2 }]); // ceiling
    // gold-trim doorway so it glints when you find it
    M([{ geo: BX(0.3, WH - 0.8, 0.3), color: GOLD, x: CX - 0.8, y: FY + (WH - 0.8) / 2, z: vz1 },
       { geo: BX(0.3, WH - 0.8, 0.3), color: GOLD, x: CX + 0.8, y: FY + (WH - 0.8) / 2, z: vz1 }]);
    // treasure: stacked gold bars, coins, a chest
    const gold = [];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++)
      gold.push({ geo: BX(0.7, 0.28, 0.4), color: GOLD, x: CX - 3 + i * 0.16, y: FY + 0.18 + j * 0.3, z: vz0 + 1.2 + i * 0.05 });
    gold.push({ geo: BX(1.6, 1.0, 1.1), color: 0x6b3f1e, x: CX + 2.6, y: FY + 0.5, z: vz0 + 1.6 });
    gold.push({ geo: BX(1.6, 0.4, 1.1), color: GOLD, x: CX + 2.6, y: FY + 1.1, z: vz0 + 1.6 });
    M(gold);
    G([{ geo: BX(2.4, 0.06, 2.0), color: GOLD, x: CX, y: FY + 0.02, z: (vz0 + vz1) / 2 }]); // floor glow
    anim.beacons.push(makeBeacon(CX, FY + 2.4, (vz0 + vz1) / 2, GOLD, 1.0));
  }

  // ---- ARCADE row (back-center, in front of the vault) ----
  {
    const cabs = [], screens = [];
    const colors = [RED, BLUE, 0x8a4bd6, 0x18a05a, YEL];
    for (let i = 0; i < 5; i++) {
      const x = CX - 8.5 + i * 2.1, z = CZ - 18.5;
      cabs.push({ geo: BX(1.5, 2.4, 1.2), color: colors[i], x, y: FY + 1.2, z });
      cabs.push({ geo: BX(1.4, 0.8, 0.3), color: BLACK, x, y: FY + 1.9, z: z + 0.65, rx: -0.5 });
      screens.push({ geo: BX(1.2, 0.65, 0.1), color: i % 2 ? 0x59f0ff : 0xffd24d, x, y: FY + 1.92, z: z + 0.78, rx: -0.5 });
    }
    M(cabs); G(screens);
    // air-hockey / pool table in the lounge
    M([{ geo: BX(3.4, 0.9, 1.9), color: 0x166a3a, x: CX - 14, y: FY + 0.55, z: CZ - 6 },
       { geo: BX(3.6, 0.25, 2.1), color: DECK_D, x: CX - 14, y: FY + 1.05, z: CZ - 6 }]);
  }

  // ---- DISPLAY SHELVES (displayroom.js) on the great-room face of the theater's west wall ----
  // E at the stand puts everything you have bought on show here; between the vault (x <= CX+5.2) and the theater door.
  {
    const parts = [], glow = [], sx = CX + 8.81, sz = CZ - 18.4, sw = 12.4;
    const slots = shelfUnit(parts, glow, { x: sx, z: sz, y: FY, yaw: -Math.PI / 2, width: sw, rows: [0.32, 0.82, 1.32, 1.82, 2.32], height: 2.9,
      colors: { frame: RED, shelf: WHITE, back: 0xe9e6df, glow: 0xdff4ff } });
    addBlocker(sx - 0.24, sz, 0, 0.21, sw / 2, FY + 2.9);
    const kiosk = { x: CX + 6.6, z: CZ - 13.6, y: FY, yaw: -Math.PI / 2 };
    kioskParts(parts, glow, kiosk); addBlocker(kiosk.x, kiosk.z, 0, 0.3, 0.4, FY + 1.1);
    // more shelves (Dec 2026): a second wall unit on the great-room face of the theater's south wall, east of the lounge's
    // side sofa (its runs go after the first unit's, so what is on show keeps its place)
    const s2x = CX + 18.25, s2z = CZ - 8.84, s2w = 10.5;
    const slots2 = shelfUnit(parts, glow, { x: s2x, z: s2z, y: FY, yaw: 0, width: s2w, rows: [0.32, 0.82, 1.32, 1.82, 2.32], height: 2.9,
      colors: { frame: RED, shelf: WHITE, back: 0xe9e6df, glow: 0xdff4ff } });
    addBlocker(s2x, s2z + 0.24, 0, s2w / 2, 0.21, FY + 2.9);
    // posters and paintings hang on the same two walls, in two rows above the shelves
    const walls = [3.05, 4.1].flatMap((wy) => [wallRun({ x: CX + 8.84, z: sz, y: FY + wy, yaw: -Math.PI / 2, len: sw, h: 0.95 }), wallRun({ x: s2x, z: s2z, y: FY + wy, yaw: 0, len: s2w, h: 0.95 })]);
    M(parts); G(glow);
    addDisplayRoom({ id: 'sky_mansion', name: 'the Sky Mansion', slots: [...fillOrder(slots, null, [2, 1, 3, 0, 4]), ...fillOrder(slots2, null, [2, 1, 3, 0, 4])], walls, kiosk,
      center: { x: CX + 12, z: CZ - 13 }, radius: 15 });
  }

  // ---- LOUNGE by the front windows ----
  M([
    { geo: BX(4.6, 0.8, 1.6), color: 0x33526e, x: CX + 14, y: FY + 0.4, z: CZ - 3 },
    { geo: BX(4.6, 0.9, 0.5), color: 0x3d6080, x: CX + 14, y: FY + 0.9, z: CZ - 3.7 },
    { geo: BX(1.6, 0.8, 4.0), color: 0x33526e, x: CX + 11.6, y: FY + 0.4, z: CZ - 5 },
    { geo: BX(2.4, 0.5, 1.3), color: DECK_D, x: CX + 14, y: FY + 0.3, z: CZ - 1.6 },
  ]);

  // ---- INDOOR POOL (west wing) ----
  {
    const px = CX - 18, pz = CZ - 13;
    // low glass divider from the great room (cosmetic, doesn't block)
    wall(CX - 11, CZ - 23, CX - 11, CZ - 4, 1.0, { glass: true, noBlock: true });
    // basin + water + lip
    M([{ geo: BX(9.5, 0.3, 14, ), color: 0x0e4a5c, x: px, y: FY + 0.04, z: pz }]);
    const w = new THREE.Mesh(BX(9, 0.2, 13.4), WATER_MAT);
    w.position.set(px, FY + 0.12, pz); scene.add(w);
    anim.water.push({ m: w, y0: FY + 0.12, ph: 0.0 });
    poolLip(px, pz, 9.5, 14);
    // diving board + slide + two loungers
    M([{ geo: BX(1.0, 0.16, 3.0), color: WHITE, x: px, y: FY + 1.0, z: pz - 8.2 },
       { geo: BX(1.0, 0.9, 0.3), color: STEEL, x: px, y: FY + 0.5, z: pz - 6.9 },
       // little slide
       { geo: BX(1.4, 0.3, 4.5), color: YEL, x: px + 5.3, y: FY + 1.6, z: pz + 3, rx: 0.5 },
       { geo: BX(1.4, 2.6, 0.3), color: YEL, x: px + 5.3, y: FY + 1.4, z: pz + 5.3 },
       { geo: BX(1.8, 0.2, 0.9), color: WHITE, x: px - 5.2, y: FY + 0.25, z: pz + 4, rx: -0.3 },
       { geo: BX(1.8, 0.2, 0.9), color: WHITE, x: px - 5.2, y: FY + 0.25, z: pz + 5.4, rx: -0.3 }]);
  }

  // ---- MINI TRAIN TABLE — a model of the whole game world ----
  buildTrainTable(CX - 7, CZ - 12.5, FY);

  // ---- MODEL F1 TRACK (centerpiece rug) ----
  buildF1Track(CX + 4, CZ - 5, FY + 0.04);

  // =========================================================================
  // 4. OUTSIDE — infinity pool, hot tub, helipad, garage, tower
  // =========================================================================
  // ---- INFINITY POOL along the front edge ----
  {
    const px = CX, pz = CZ + 26;
    M([{ geo: BX(30, 0.3, 11), color: 0x0e4a5c, x: px, y: FY + 0.04, z: pz }]);
    const w = new THREE.Mesh(BX(29.4, 0.22, 10.6), WATER_MAT);
    w.position.set(px, FY + 0.14, pz); scene.add(w);
    anim.water.push({ m: w, y0: FY + 0.14, ph: 1.7 });
    // lip on the 3 inland sides only (south side is the infinity edge)
    addBlocker(px, pz - 5.6, 0, 15, 0.3, FY + 0.5);
    addBlocker(px - 15, pz, 0, 0.3, 5.6, FY + 0.5);
    addBlocker(px + 15, pz, 0, 0.3, 5.6, FY + 0.5);
    // a couple of sun loungers + parasol
    M([{ geo: BX(1.8, 0.2, 0.9), color: WHITE, x: px - 10, y: FY + 0.3, z: pz - 7.5, rx: -0.3 },
       { geo: BX(1.8, 0.2, 0.9), color: WHITE, x: px - 7.5, y: FY + 0.3, z: pz - 7.5, rx: -0.3 },
       { geo: CYL(0.1, 0.1, 2.6, 8), color: STEEL, x: px - 8.8, y: FY + 1.3, z: pz - 9 },
       { geo: CYL(1.8, 1.8, 0.1, 12), color: RED, x: px - 8.8, y: FY + 2.6, z: pz - 9 }]);
  }
  // ---- HOT TUB ----
  {
    const hx = CX + 20, hz = CZ + 20;
    M([{ geo: CYL(2.4, 2.4, 1.0, 16), color: DECK_D, x: hx, y: FY + 0.5, z: hz }]);
    const w = new THREE.Mesh(CYL(2.1, 2.1, 0.3, 16), WATER_MAT);
    w.position.set(hx, FY + 0.9, hz); scene.add(w);
    anim.water.push({ m: w, y0: FY + 0.9, ph: 3.0 });
    addBlocker(hx, hz, 0, 2.5, 2.5, FY + 1.0);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), WATER_MAT);
      const a = i * 1.25;
      b.position.set(hx + Math.cos(a) * 1.0, FY + 1.0, hz + Math.sin(a) * 1.0);
      scene.add(b);
      anim.bubbles.push({ m: b, x: hx + Math.cos(a) * 1.0, z: hz + Math.sin(a) * 1.0, y0: FY + 1.0, ph: a });
    }
  }

  // ---- HELIPAD (landing target on the terrace) ----
  const PAD = { x: CX - 26, z: CZ + 16, y: FY };
  helipadDeck(PAD.x, PAD.z, FY, anim);

  // ---- GLASS GARAGE + sports cars (front-right) ----
  {
    const gx0 = CX + 22, gx1 = CX + 38, gz0 = CZ + 6, gz1 = CZ + 22;
    wall(gx0, gz0, gx0, gz1, 3.6, { glass: true });                 // west
    wall(gx1, gz0, gx1, gz1, 3.6, { glass: true });                 // east
    wall(gx0, gz0, gx1, gz0, 3.6, { glass: true });                 // back, open front (+z)
    M([{ geo: BX(gx1 - gx0 + 0.6, 0.3, gz1 - gz0 + 0.6), color: WHITE, x: (gx0 + gx1) / 2, y: FY + 3.7, z: (gz0 + gz1) / 2 }]);
    tile((gx0 + gx1) / 2, (gz0 + gz1) / 2, gx1 - gx0, gz1 - gz0, 0x3a3d42, FY + 0.05);
    sportsCar(CX + 26.5, CZ + 12, RED);
    sportsCar(CX + 30.5, CZ + 12, YEL);
    sportsCar(CX + 34.5, CZ + 12, BLUE);
  }

  // ---- LOOKOUT TOWER + telescope (back-left, over the cliff) ----
  buildTower(CX - 34, CZ - 31, FY, anim);

  // ---- a ring of pines + uplights to finish the grounds ----
  {
    const trees = [];
    for (const [ax, az] of [[-46, 18], [-46, -2], [46, 26], [46, 2], [-20, 44], [12, 45], [40, -28], [-40, -30], [30, 42]]) {
      const x = CX + ax, z = CZ + az, g = heightAt(x, z);
      trees.push({ geo: CYL(0.3, 0.4, 2.2, 6), color: DECK_D, x, y: g + 1.1, z });
      trees.push({ geo: CYL(0, 1.9, 5.0, 7), color: 0x2f6b3a, x, y: g + 4.0, z });
      trees.push({ geo: CYL(0, 1.4, 3.4, 7), color: 0x357a42, x, y: g + 5.6, z });
    }
    M(trees);
    const ups = [];
    for (const [ax, az] of [[-24, 6], [-8, 6], [8, 6], [24, 6], [-30, -20], [30, -20]])
      ups.push({ geo: BX(0.5, 0.18, 0.5), color: WARM, x: CX + ax, y: FY + 0.12, z: CZ + az });
    G(ups);
  }

  // =========================================================================
  // 5. THE HELICOPTER (waits at the valley pad)
  // =========================================================================
  helipadDeck(FOOT.x, FOOT.z, heightAt(FOOT.x, FOOT.z) + 0.15, anim, true);
  const heli = buildHelicopter(FOOT.x, FOOT.z, heightAt(FOOT.x, FOOT.z) + 0.15,
    Math.atan2(CX - FOOT.x, CZ - FOOT.z));

  // =========================================================================
  // builders that live inside the closure (need scene / FY / anim / M / G)
  // =========================================================================
  function makeBeacon(x, y, z, color, ph) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z); scene.add(m);
    return { m, ph, base: 0.22 };
  }

  function poolLip(px, pz, w, d) {
    addBlocker(px, pz - d / 2, 0, w / 2, 0.3, FY + 0.5);
    addBlocker(px, pz + d / 2, 0, w / 2, 0.3, FY + 0.5);
    addBlocker(px - w / 2, pz, 0, 0.3, d / 2, FY + 0.5);
    addBlocker(px + w / 2, pz, 0, 0.3, d / 2, FY + 0.5);
  }

  function helipadDeck(x, z, y, anim, foot) {
    if (foot) addWalkable(x, z, 0, 8, 8, y);
    M([{ geo: CYL(7, 7, 0.18, 24), color: foot ? 0x4a4d52 : 0x3a3d42, x, y: y + 0.05, z }]);
    G([{ geo: CYL(6.2, 6.2, 0.04, 24), color: 0x121319, x, y: y + 0.15, z }]);
    // big yellow H
    G([{ geo: BX(0.7, 0.05, 4.2), color: YEL, x: x - 1.4, y: y + 0.18, z },
       { geo: BX(0.7, 0.05, 4.2), color: YEL, x: x + 1.4, y: y + 0.18, z },
       { geo: BX(2.1, 0.05, 0.7), color: YEL, x, y: y + 0.18, z }]);
    G([{ geo: new THREE.TorusGeometry(5.4, 0.18, 6, 28), color: YEL, x, y: y + 0.16, z, rx: Math.PI / 2 }]);
    anim.beacons.push(makeBeacon(x + 6.4, y + 0.6, z, RED, 0.5));
  }

  function nameSign(text, x, y, z) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = '#ffe9a8'; g.font = 'bold 92px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 70);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(BX(7, 1.7, 0.1),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(x, y, z);
    return m;
  }

  function sportsCar(x, z, color) {
    const ry = Math.PI; // nose faces -Z (out the door is +Z, so park nose-in then it shows tail? face out:)
    M([
      { geo: taperBoxGeo(2.0, 4.4, 1.4, 2.2, 0.7), color, x, y: FY + 0.55, z },
      { geo: taperBoxGeo(1.5, 2.0, 1.0, 1.2, 0.7), color, x, y: FY + 1.15, z: z - 0.2 },
      { geo: BX(1.4, 0.5, 1.6), color: 0x10141c, x, y: FY + 1.2, z: z - 0.2 }, // glass
      { geo: BX(2.1, 0.12, 0.5), color: BLACK, x, y: FY + 1.0, z: z - 2.1 },   // rear wing
    ]);
    const wh = [];
    for (const [wx, wz] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]])
      wh.push({ geo: CYL(0.5, 0.5, 0.4, 12), color: BLACK, x: x + wx, y: FY + 0.5, z: z + wz, rz: Math.PI / 2 });
    M(wh);
    G([{ geo: BX(1.6, 0.2, 0.1), color: WARM, x, y: FY + 0.7, z: z + 2.2 }]);
  }

  function buildTower(bx, bz, fy, anim) {
    // shaft going north over the cliff, deck on top reached by an outside stair
    const deckZ = bz - 12, deckY = fy + 8;
    const gShaft = heightAt(bx, deckZ);
    M([{ geo: BX(3.2, deckY - gShaft + 1, 3.2), color: CREAM, x: bx, y: (gShaft + deckY) / 2, z: deckZ }]);
    // stair of walkable steps climbing north from the terrace
    const steps = [];
    for (let i = 0; i < 15; i++) {
      const sz = bz - 0.5 - i * 0.75, sy = fy + 0.45 + i * 0.5;
      addWalkable(bx, sz, 0, 1.6, 0.42, sy);
      steps.push({ geo: BX(3.0, 0.5, 0.8), color: STEEL_L, x: bx, y: sy - 0.25, z: sz });
    }
    M(steps);
    // top deck (walkable) + glass rails at DECK height (3 sides; south is the stair)
    addWalkable(bx, deckZ, 0, 2.6, 2.6, deckY);
    M([{ geo: BX(5.4, 0.4, 5.4), color: STEEL, x: bx, y: deckY - 0.2, z: deckZ }]);
    const rh = 1.1;
    for (const [rx, rz, rw, rd] of [
      [bx, deckZ - 2.6, 5.2, 0.18],          // north rail
      [bx - 2.6, deckZ, 0.18, 5.2],          // west rail
      [bx + 2.6, deckZ, 0.18, 5.2],          // east rail
    ]) {
      const m = new THREE.Mesh(BX(rw, rh, rd), GLASS_MAT);
      m.position.set(rx, deckY + rh / 2, rz); scene.add(m);
      addBlocker(rx, rz, 0, rw / 2, rd / 2, deckY + rh);
    }
    // telescope
    M([{ geo: CYL(0.16, 0.16, 1.6, 10), color: STEEL, x: bx + 0.8, y: deckY + 1.3, z: deckZ, rz: 0.5, rx: -0.5 },
       { geo: CYL(0.12, 0.12, 1.1, 8), color: BLACK, x: bx - 1.2, y: deckY + 0.7, z: deckZ }]);
    anim.beacons.push(makeBeacon(bx, deckY + 2.4, deckZ, RED, 0.0));
  }

  function buildTrainTable(tx, tz, fy) {
    const topY = fy + 0.95;
    M([
      { geo: BX(7, 0.2, 4.4), color: 0x6fae57, x: tx, y: topY, z: tz },        // green tabletop
      { geo: BX(7, 0.9, 0.2), color: DECK_D, x: tx, y: fy + 0.5, z: tz - 2.1 },
      { geo: BX(7, 0.9, 0.2), color: DECK_D, x: tx, y: fy + 0.5, z: tz + 2.1 },
      // tiny blue river ribbon + lake
      { geo: BX(0.5, 0.06, 4.2), color: BLUE, x: tx - 1.8, y: topY + 0.12, z: tz, rz: 0, ry: 0.3 },
      { geo: BX(1.2, 0.06, 1.0), color: BLUE, x: tx - 2.4, y: topY + 0.12, z: tz + 1.4 },
      // tiny mountains at the back
      { geo: CYL(0, 0.9, 1.4, 6), color: 0x9a9a90, x: tx + 2.4, y: topY + 0.8, z: tz - 1.4 },
      { geo: CYL(0, 0.7, 1.0, 6), color: 0xeef2f5, x: tx + 2.4, y: topY + 1.0, z: tz - 1.4 },
      { geo: CYL(0, 0.7, 1.1, 6), color: 0x8d8d86, x: tx + 1.4, y: topY + 0.65, z: tz - 1.6 },
      // tiny town buildings
      { geo: BX(0.5, 0.5, 0.5), color: 0xc9a23a, x: tx + 0.6, y: topY + 0.35, z: tz + 1.2 },
      { geo: BX(0.5, 0.7, 0.5), color: 0x3f8f8a, x: tx + 1.2, y: topY + 0.45, z: tz + 1.2 },
      { geo: BX(0.4, 1.1, 0.4), color: 0x8a4a6b, x: tx + 1.8, y: topY + 0.65, z: tz + 1.0 }, // little tower
      // tiny pine trees
      { geo: CYL(0, 0.22, 0.7, 6), color: 0x357a42, x: tx - 0.4, y: topY + 0.45, z: tz - 1.3 },
      { geo: CYL(0, 0.22, 0.7, 6), color: 0x2f6b3a, x: tx + 0.1, y: topY + 0.45, z: tz - 1.0 },
    ]);
    // the tiny oval of track
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 36), new THREE.MeshLambertMaterial({ color: 0x3a3326 }));
    ring.rotation.x = -Math.PI / 2; ring.scale.set(1.7, 1.1, 1); ring.position.set(tx, topY + 0.12, tz);
    scene.add(ring);
    // a tiny moving train (engine + 2 cars) on an ellipse over the ring
    const loop = { cx: tx, cz: tz, y: topY + 0.2, a: 1.75 * 1.15, b: 1.1 * 1.15 };
    const cols = [RED, 0x2b6fd6, GREEN];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(mergeParts([
        { geo: BX(0.34, 0.3, 0.6), color: cols[i], y: 0.15 },
        { geo: BX(0.26, 0.16, 0.2), color: BLACK, y: 0.36, z: 0.05 },
      ]), PART_MAT));
      scene.add(g);
      anim.movers.push({ group: g, loop, t: -i * 0.32, speed: 0.55 });
    }
  }

  function buildF1Track(fx, fz, y) {
    // tarmac ring + green infield + start line + a grandstand
    const infield = new THREE.Mesh(BX(11, 0.05, 7.2), new THREE.MeshLambertMaterial({ color: TURF }));
    infield.position.set(fx, y, fz); infield.receiveShadow = true; scene.add(infield);
    const track = new THREE.Mesh(new THREE.RingGeometry(2.3, 3.7, 48), new THREE.MeshLambertMaterial({ color: 0x2b2d31 }));
    track.rotation.x = -Math.PI / 2; track.scale.set(1.35, 1.0, 1); track.position.set(fx, y + 0.04, fz);
    track.receiveShadow = true; scene.add(track);
    G([{ geo: BX(0.5, 0.02, 1.4), color: WHITE, x: fx + 4.05, y: y + 0.06, z: fz },     // start/finish
       { geo: BX(3.0, 1.2, 0.4), color: 0xcfd3d9, x: fx, y: y + 0.6, z: fz - 4.2 }]);    // grandstand backdrop
    M([{ geo: BX(3.4, 0.6, 1.0), color: 0x8089, x: fx, y: y + 0.3, z: fz - 3.9 }]);
    // two F1 cars circling
    const lps = [{ cx: fx, cz: fz, y: y + 0.12, a: 3.95, b: 2.6 }, { cx: fx, cz: fz, y: y + 0.12, a: 3.4, b: 2.15 }];
    const cc = [RED, 0xffffff];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(mergeParts([
        { geo: BX(0.34, 0.16, 1.1), color: cc[i], y: 0.12 },
        { geo: BX(0.2, 0.18, 0.3), color: BLACK, y: 0.26, z: -0.1 },
        { geo: BX(0.8, 0.05, 0.2), color: cc[i], y: 0.1, z: 0.55 },     // front wing
        { geo: BX(0.7, 0.22, 0.06), color: cc[i], y: 0.24, z: -0.55 },  // rear wing
        { geo: BX(0.14, 0.22, 0.22), color: BLACK, x: 0.28, y: 0.11, z: 0.4 },
        { geo: BX(0.14, 0.22, 0.22), color: BLACK, x: -0.28, y: 0.11, z: 0.4 },
        { geo: BX(0.16, 0.26, 0.26), color: BLACK, x: 0.3, y: 0.13, z: -0.4 },
        { geo: BX(0.16, 0.26, 0.26), color: BLACK, x: -0.3, y: 0.13, z: -0.4 },
      ]), PART_MAT));
      scene.add(g);
      anim.movers.push({ group: g, loop: lps[i], t: i * Math.PI, speed: i ? 1.5 : 1.7 });
    }
  }

  function buildHelicopter(px, pz, py, yaw) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(mergeParts([
      // skids
      { geo: BX(0.16, 0.16, 4.4), color: STEEL, x: -1.0, y: 0.12 },
      { geo: BX(0.16, 0.16, 4.4), color: STEEL, x: 1.0, y: 0.12 },
      { geo: BX(0.14, 0.7, 0.14), color: STEEL, x: -0.9, y: 0.5, z: 1.2 },
      { geo: BX(0.14, 0.7, 0.14), color: STEEL, x: 0.9, y: 0.5, z: 1.2 },
      { geo: BX(0.14, 0.7, 0.14), color: STEEL, x: -0.9, y: 0.5, z: -1.2 },
      { geo: BX(0.14, 0.7, 0.14), color: STEEL, x: 0.9, y: 0.5, z: -1.2 },
      // body
      { geo: taperBoxGeo(2.2, 4.0, 1.5, 2.4, 1.9), color: WHITE, y: 1.55, z: 0.2 },
      { geo: BX(2.06, 0.6, 1.4), color: RED, y: 1.0, z: 1.5 },
      // tail boom + fin + horizontal stabilizer
      { geo: taperBoxGeo(0.7, 4.4, 0.35, 1.2, 0.7), color: WHITE, y: 1.95, z: -3.6 },
      { geo: BX(0.14, 1.3, 0.9), color: RED, y: 2.5, z: -5.6 },
      { geo: BX(1.4, 0.12, 0.5), color: WHITE, y: 2.1, z: -5.4 },
      // mast + engine hump
      { geo: domeGeo(0.5, 10), color: STEEL_L, y: 2.4 },
      { geo: CYL(0.12, 0.12, 0.6, 8), color: STEEL, y: 2.85 },
    ]), PART_MAT));
    // cabin glass
    const glass = new THREE.Mesh(taperBoxGeo(2.0, 2.2, 1.2, 1.5, 1.3), GLASS_MAT);
    glass.position.set(0, 1.95, 0.9); g.add(glass);
    // main rotor
    const rotor = new THREE.Group(); rotor.position.set(0, 3.05, 0);
    rotor.add(new THREE.Mesh(mergeParts([
      { geo: CYL(0.2, 0.2, 0.22, 8), color: BLACK },
      { geo: BX(0.34, 0.06, 7.6), color: 0x26292e },
      { geo: BX(7.6, 0.06, 0.34), color: 0x26292e },
    ]), PART_MAT));
    g.add(rotor);
    // tail rotor
    const tail = new THREE.Group(); tail.position.set(0.3, 2.5, -5.6);
    tail.add(new THREE.Mesh(mergeParts([
      { geo: BX(0.06, 1.7, 0.16), color: 0x26292e },
      { geo: BX(0.06, 0.16, 1.7), color: 0x26292e },
    ]), PART_MAT));
    g.add(tail);
    g.position.set(px, py, pz); g.rotation.y = yaw;
    scene.add(g);
    return { group: g, rotor, tailRotor: tail, rotorAngle: 0, spinSpeed: 5, IDLE: 5, FLY: 36 };
  }

  // =========================================================================
  // animation
  // =========================================================================
  const _tmp = new THREE.Vector3();
  function update(dt) {
    anim.T += dt;
    const T = anim.T;
    // rotor
    heli.rotorAngle += dt * heli.spinSpeed;
    heli.rotor.rotation.y = heli.rotorAngle;
    heli.tailRotor.rotation.x = heli.rotorAngle * 1.4;
    // tiny vehicles
    for (const mv of anim.movers) {
      mv.t += dt * mv.speed;
      const lp = mv.loop;
      const x = lp.cx + Math.cos(mv.t) * lp.a;
      const z = lp.cz + Math.sin(mv.t) * lp.b;
      mv.group.position.set(x, lp.y, z);
      mv.group.rotation.y = Math.atan2(-Math.sin(mv.t) * lp.a, Math.cos(mv.t) * lp.b);
    }
    // water shimmer
    for (const w of anim.water) w.m.position.y = w.y0 + Math.sin(T * 1.6 + w.ph) * 0.03;
    // hot-tub bubbles
    for (const b of anim.bubbles) {
      const k = (T * 0.8 + b.ph) % 1;
      b.m.position.set(b.x, b.y0 + k * 0.6, b.z);
      b.m.scale.setScalar(1 - k * 0.7);
    }
    // beacons pulse
    for (const bk of anim.beacons) {
      const s = 0.7 + 0.5 * (0.5 + 0.5 * Math.sin(T * 3 + bk.ph * 6));
      bk.m.scale.setScalar(s);
    }
  }

  return {
    update,
    heli,
    mansionSpawn: { x: CX, z: CZ + 20 },
    footPad: { x: FOOT.x, z: FOOT.z },
    places: [],
  };
}
