// aspenmansion.js — "Jack's Aspen Lodge": Jack's SECOND private home, perched on
// its own snowy peak just EAST of the Aspen ski town. A grand timber-and-glass
// alpine lodge you reach only by riding a private cable-car GONDOLA up from the
// edge of town.
//
// It's a TRUE two-storey building, but the engine resolves the floor you stand on
// as the HIGHEST walkable under you (world.js groundHeightAt takes a max), so two
// walkable floors can't share the same x,z. It's therefore built as a terraced
// split-level: the LOWER level (front) is an open great room holding the bedroom,
// a cozy lounge, a candy area and a SEPARATE F1 viewing lounge; a grand stair
// climbs to the upper GAME LOFT (set back, one storey higher, on a solid podium)
// with the arcade, a bowling alley, a slot-car track and a model train table. The
// two walkable footprints never overlap — the loft is reached only by the stair.
//
// Two of the activities are really playable, as pop-up 2D mini-games opened by
// walking up and pressing E: a working PAC-MAN cabinet and a 10-frame BOWLING
// alley. The slot cars, the model train and the F1 "broadcast" on the lounge TV
// are animated decor.
//
// Style matches the rest of the game: chunky low-poly merged vertex-colored meshes
// (PART_MAT), a couple of shared translucent materials for glass, zero per-frame
// allocations in update().
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, lerp } from './util.js';
import { heightAt, addWalkable, addBlocker, ASPEN_PEAK } from './world.js';
import { taperBoxGeo, domeGeo } from './shapes.js';
import { shelfUnit, kioskParts, addDisplayRoom, fillOrder, wallRun } from './displayroom.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const CONE = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);

// --- palette ----------------------------------------------------------------
const PLINTH = 0x6b6f74, PLINTH_D = 0x50545a, ROCK = 0x8b9097, SNOW = 0xeef3f7;
const TIMBER = 0x8a5a34, TIMBER_D = 0x5f3c20, BEAM = 0x70492a, LOGW = 0xb08652;
const STONE = 0xcfc7b6, DECK = 0xb4895a, CREAM = 0xeae4d8;
const STEEL = 0x2b2f34, STEEL_L = 0x565d65, WHITE = 0xf4f4ee, BLACK = 0x15171b;
const WARM = 0xffd98a, GOLD = 0xf2c64b, RED = 0xcf382b, YEL = 0xf2c12e, BLUE = 0x2b6fd6;
const GREEN = 0x5aa64f, PURPLE = 0x8a4bd6, PINK = 0xff7fb0, CARPET = 0x5a2233;
const CANDY_R = 0xe8455a, CANDY_W = 0xfff2f4, CANDY_G = 0x49c06a;

// shared see-through materials (made once)
const GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0xbfe6f4, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });

// where it lives — its own peak EAST of the Aspen shelf (town is x[-1505,-995]).
const CX = -640, CZ = 1385;
// the gondola's valley station sits on the snowy shelf at the town's east edge.
const BASE = { x: -1004, z: 1385 };

export function buildAspenMansion(scene) {
  // ---- sit the estate on a tall built peak above the shelf ----------------
  let maxH = -Infinity, minH = Infinity;
  for (let ix = -28; ix <= 28; ix += 7)
    for (let iz = -32; iz <= 28; iz += 7) {
      const h = heightAt(CX + ix, CZ + iz);
      if (h > maxH) maxH = h; if (h < minH) minH = h;
    }
  const SHELF = 72;
  // (the peak under it is now real land, world.js aspenPeak, flat on top at ASPEN_PEAK.top: the deck sits 1 m over it)
  const FY = ASPEN_PEAK.top + 1;           // LOWER floor / terrace deck height (112, where it always stood)
  const WH = 5;                             // storey height
  const FY2 = FY + WH;                      // upper GAME-LOFT floor height
  const RY = FY2 + 4.6;                     // roof / ceiling height
  const baseBottom = Math.min(minH, SHELF, 14) - 6;

  // footprint
  const X0 = CX - 26, X1 = CX + 26;        // west / east
  const Z0 = CZ - 30;                       // north exterior (behind the loft)
  const ZP = CZ - 8;                        // podium face: loft (north) vs lower (south)
  const ZF = CZ + 10;                       // front exterior wall of the enclosed lodge
  const ZT = CZ + 26;                       // terrace cliff parapet

  // interaction holders + ride objects (declared up front so the builders can fill
  // them — they run during construction, before the return).
  const aspenBed = {
    emoji: '🛏', name: 'cozy bed', camDist: 5.5, pose: 'lie',
    seat: { x: 0, y: 0, z: 0 }, mounts: [], point: { x: CX, z: CZ }, board: { x: CX, z: CZ },
  };
  const bowlingPoint = { x: CX, z: CZ };
  let arcadePoint = { x: CX, z: CZ };

  const anim = { slot: [], beacons: [], spin: [], T: 0, tv: null, gondola: null };

  // --- local mesh helpers (capture scene) ----------------------------------
  function M(parts, mat = PART_MAT) {
    const m = new THREE.Mesh(mergeParts(parts), mat);
    m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
  }
  function G(parts) { const m = new THREE.Mesh(mergeParts(parts), GLOW_MAT); scene.add(m); return m; }

  // wall from (x0,z0)→(x1,z1); base at baseY (default FY), height h. glass or solid.
  function wall(x0, z0, x1, z1, h, opt = {}) {
    const T = opt.t || 0.34, baseY = opt.baseY != null ? opt.baseY : FY;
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
        m.position.set(mx, baseY + h / 2, mz); m.receiveShadow = true; scene.add(m);
      } else {
        M([{ geo: BX(gw, h, gd), color: opt.color != null ? opt.color : CREAM, x: mx, y: baseY + h / 2, z: mz }]);
      }
      if (!opt.noBlock) addBlocker(mx, mz, 0, gw / 2, gd / 2, baseY + h);
    }
  }

  function tile(x, z, w, d, color, y) { M([{ geo: BX(w, 0.06, d), color, x, y, z }]); }

  function beacon(x, y, z, color, ph) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z); scene.add(m); anim.beacons.push({ m, ph });
  }

  function nameSign(text, x, y, z, w = 8, h = 1.8) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = '#ffe9a8'; g.font = 'bold 72px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 70);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(BX(w, h, 0.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    m.position.set(x, y, z); scene.add(m);
  }

  // =========================================================================
  // 1. THE MOUNTAIN — a natural snowy alpine peak the lodge is built into.
  // A rocky massif (stacked truncated cones) skirts up to the terrace, banded
  // with rock rings and crowned with snow, in the same style as the Aspen ski
  // peaks just to the west. The original structural plinth is KEPT as a hidden
  // core inside the rock so the terrace, walkables and blockers are unchanged.
  // =========================================================================
  const plinthH = FY - baseBottom;
  const mTop = FY - 1;             // the mountain meets the terrace just under the deck
  const mBot = baseBottom - 4;     // sink the foot a little below the desert floor
  const mH = mTop - mBot;
  const RB = 78, RT = 47;          // base / summit radii (summit still hides the plinth top)
  M([
    // hidden structural core — gives the terrace a solid foundation as before
    { geo: taperBoxGeo(74, 84, 60, 70, plinthH), color: PLINTH, y: baseBottom + plinthH / 2 },
  ]);
  // (the rock massif, its bands and its snow cap were a mesh standing in for the mountain: the land is the mountain now)
  // snowy boulders / talus ringed around the foot
  {
    const rocks = [];
    for (let i = 0; i < 9; i++) {
      // (on the west face, half way down: the summit ring is the garage's and the north face is the road's)
      const a = (165 + i * 10) * Math.PI / 180, r = 150 + (i % 3) * 14;
      const x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r, gh = heightAt(x, z), rr = 4 + (i % 4);
      rocks.push({ geo: domeGeo(rr, 8), color: ROCK, x, y: gh - 0.4, z });
      rocks.push({ geo: domeGeo(rr * 0.7, 7), color: SNOW, x: x + rr * 0.3, y: gh + rr * 0.25, z: z + rr * 0.2 });
    }
    M(rocks);
  }

  // walkable LOWER floor + front terrace (one slab, z[CZ-8,CZ+26])
  addWalkable(CX, CZ + 9, 0, 27, 17, FY);
  tile(CX, CZ + 9, 56, 36, STONE, FY + 0.03);          // pale stone terrace
  tile(CX, CZ + 17, 42, 16, DECK, FY + 0.05);          // warm entertaining deck out front
  tile(CX, CZ + 25, 54, 2.2, SNOW, FY + 0.07);         // snow piled along the cliff edge

  // glass parapet around the terrace cliff edge
  wall(X0, ZT, X1, ZT, 1.1, { glass: true });                       // front rail
  wall(X0, ZF, X0, ZT, 1.1, { glass: true });                       // west rail
  wall(X1, ZF, X1, ZT, 1.1, { glass: true });                       // east rail

  // =========================================================================
  // 2. LOWER-LEVEL SHELL  (open great room, z[ZP,ZF], tall double-height glass)
  // =========================================================================
  for (const [px, pz] of [[X0, ZP], [X1, ZP], [X0, ZF], [X1, ZF]])
    M([{ geo: BX(0.7, RY - FY, 0.7), color: BEAM, x: px, y: FY + (RY - FY) / 2, z: pz }]);
  wall(X0, ZF, X1, ZF, RY - FY, { glass: true, gap: 4.4, gapAt: 0 });   // front, big entry
  wall(X0, ZP, X0, ZF, RY - FY, { glass: true });                       // west
  wall(X1, ZP, X1, ZF, RY - FY, { glass: true });                       // east
  tile(CX, CZ + 1, 50, 17, 0xcdb896, FY + 0.04);                        // warm interior floor accent

  // entry canopy + name sign over the front door
  M([{ geo: BX(7, 0.3, 3), color: TIMBER_D, x: CX, y: FY + 4.0, z: ZF + 1.4 },
     { geo: BX(0.3, 4.0, 0.3), color: BEAM, x: CX - 3, y: FY + 2.0, z: ZF + 2.7 },
     { geo: BX(0.3, 4.0, 0.3), color: BEAM, x: CX + 3, y: FY + 2.0, z: ZF + 2.7 }]);
  beacon(CX - 3, FY + 3.9, ZF + 2.7, WARM, 0.0);
  beacon(CX + 3, FY + 3.9, ZF + 2.7, WARM, 0.3);
  nameSign("JACK'S LODGE", CX, FY + 5.7, ZF + 0.2, 12, 2.0);

  // =========================================================================
  // 3. LOWER-LEVEL ZONES (open plan; only the F1 lounge gets real walls)
  // =========================================================================
  buildBedroom(CX - 16, CZ - 1);
  buildLounge(CX - 2, CZ + 5);
  buildCandy(CX + 15, CZ + 5);
  buildF1Lounge();

  // =========================================================================
  // 4. THE GRAND STAIR (lower great room → game loft)
  // =========================================================================
  buildStair(CX, CZ - 1);

  // =========================================================================
  // 5. THE GAME LOFT (upper level, z[Z0,ZP], on a solid podium)
  // =========================================================================
  M([{ geo: BX(X1 - X0, FY2 - FY, ZP - Z0), color: PLINTH_D, x: CX, y: (FY + FY2) / 2, z: (Z0 + ZP) / 2 }]);
  // podium south face is a wall under the loft — but leave a central GAP so the
  // staircase can reach the loft (the railing above has a matching gap).
  addBlocker((X0 + (CX - 2.5)) / 2, ZP, 0, ((CX - 2.5) - X0) / 2, 0.45, FY2);   // west of the stair
  addBlocker((X1 + (CX + 2.5)) / 2, ZP, 0, (X1 - (CX + 2.5)) / 2, 0.45, FY2);   // east of the stair
  addWalkable(CX, CZ - 19, 0, 25, 11, FY2);                   // loft floor z[CZ-30,CZ-8]
  tile(CX, CZ - 19, 50, 22, 0x4a3b2e, FY2 + 0.04);            // loft carpet
  wall(X0, Z0, X1, Z0, RY - FY2, { glass: true, baseY: FY2 });   // loft north
  wall(X0, Z0, X0, ZP, RY - FY2, { glass: true, baseY: FY2 });   // loft west
  wall(X1, Z0, X1, ZP, RY - FY2, { glass: true, baseY: FY2 });   // loft east
  wall(X0 + 1, ZP, X1 - 1, ZP, 1.1, { baseY: FY2, color: BEAM, gap: 5, gapAt: 0 });  // loft railing + stair gap

  // translucent glass roof over the whole lodge + white fascia
  {
    const r = new THREE.Mesh(BX(X1 - X0 + 2, 0.3, ZF - Z0 + 2), GLASS_MAT);
    r.position.set(CX, RY + 0.1, (Z0 + ZF) / 2); scene.add(r);
    M([{ geo: BX(X1 - X0 + 3, 0.5, 1.0), color: WHITE, x: CX, y: RY + 0.3, z: ZF + 0.4 },
       { geo: BX(X1 - X0 + 3, 0.5, 1.0), color: WHITE, x: CX, y: RY + 0.3, z: Z0 - 0.4 },
       { geo: BX(1.0, 0.5, ZF - Z0 + 2), color: WHITE, x: X0 - 0.4, y: RY + 0.3, z: (Z0 + ZF) / 2 },
       { geo: BX(1.0, 0.5, ZF - Z0 + 2), color: WHITE, x: X1 + 0.4, y: RY + 0.3, z: (Z0 + ZF) / 2 }]);
  }

  // loft attractions
  buildBowling(CX - 12, CZ - 22);
  arcadePoint = buildArcade(CX + 13, CZ - 24);
  buildSlotTrack(CX + 13, CZ - 13);
  buildModelTrain(CX - 13, CZ - 13);
  nameSign('GAME LOFT', CX, RY - 0.8, Z0 + 0.3, 9, 1.5);
  // display shelves (displayroom.js) along the loft's north glass, between the bowling lanes and the arcade row:
  // E at the stand puts everything you have bought on show
  {
    const parts = [], glow = [], sx = CX - 5, sz = Z0 + 0.2, sw = 14;
    const slots = shelfUnit(parts, glow, { x: sx, z: sz, y: FY2, yaw: 0, width: sw, rows: [0.32, 0.82, 1.32, 1.82], height: 2.35,
      colors: { frame: TIMBER_D, shelf: LOGW, back: CREAM, glow: WARM } });
    addBlocker(sx, sz + 0.25, 0, sw / 2, 0.2, FY2 + 2.35, FY2 - 0.2);
    const kiosk = { x: CX + 4, z: Z0 + 2.6, y: FY2, yaw: 0 };
    kioskParts(parts, glow, kiosk, { body: TIMBER, top: TIMBER_D, glow: WARM }); addBlocker(kiosk.x, kiosk.z, 0, 0.4, 0.3, FY2 + 1.1, FY2 - 0.2);
    // more shelves (Dec 2026): a second, longer unit along the loft's west glass, west of the bowling lanes' far end (its
    // runs go after the first unit's, so what is on show keeps its place)
    const s2x = X0 + 0.2, s2z = CZ - 19, s2w = 18;
    const slots2 = shelfUnit(parts, glow, { x: s2x, z: s2z, y: FY2, yaw: Math.PI / 2, width: s2w, rows: [0.32, 0.82, 1.32, 1.82], height: 2.35,
      colors: { frame: TIMBER_D, shelf: LOGW, back: CREAM, glow: WARM } });
    addBlocker(s2x + 0.25, s2z, 0, 0.2, s2w / 2, FY2 + 2.35, FY2 - 0.2);
    // posters and paintings: a cream board on top of each unit (the walls here are glass), with a timber cap
    parts.push({ geo: BX(sw, 1.4, 0.05), color: CREAM, x: sx, y: FY2 + 3.05, z: sz + 0.025 }, { geo: BX(sw + 0.1, 0.08, 0.12), color: TIMBER_D, x: sx, y: FY2 + 3.79, z: sz + 0.04 });
    parts.push({ geo: BX(0.05, 1.4, s2w), color: CREAM, x: s2x + 0.025, y: FY2 + 3.05, z: s2z }, { geo: BX(0.12, 0.08, s2w + 0.1), color: TIMBER_D, x: s2x + 0.04, y: FY2 + 3.79, z: s2z });
    const walls = [wallRun({ x: sx, z: sz + 0.05, y: FY2 + 2.47, yaw: 0, len: sw, h: 1.15 }), wallRun({ x: s2x + 0.05, z: s2z, y: FY2 + 2.47, yaw: Math.PI / 2, len: s2w, h: 1.15 })];
    M(parts); G(glow);
    addDisplayRoom({ id: 'aspen_lodge', name: "Jack's Lodge", slots: [...fillOrder(slots), ...fillOrder(slots2)], walls, kiosk, center: { x: CX - 12, z: CZ - 21 }, radius: 18 });
  }

  // =========================================================================
  // 6. THE GONDOLA (valley station near town → lodge terrace)
  // =========================================================================
  const gondola = buildGondola();

  // =========================================================================
  // 7. grounds — a ring of snowy pines + uplights
  // =========================================================================
  {
    const trees = [];
    for (const [ax, az] of [[-88, 36], [-88, -8], [88, 44], [88, -4], [-36, 84], [36, 86], [72, -60], [-76, -64], [0, -88]]) {
      const x = CX + ax, z = CZ + az, gh = heightAt(x, z);
      trees.push({ geo: CYL(0.32, 0.42, 2.4, 6), color: TIMBER_D, x, y: gh + 1.2, z });
      trees.push({ geo: CONE(2.0, 5.2, 7), color: 0x2f6b3a, x, y: gh + 4.2, z });
      trees.push({ geo: CONE(1.5, 3.4, 7), color: 0x3c7a48, x, y: gh + 5.9, z });
      trees.push({ geo: CONE(1.3, 2.4, 7), color: SNOW, x, y: gh + 7.0, z });
    }
    M(trees);
    const ups = [];
    for (const [ax, az] of [[-22, 20], [-8, 20], [8, 20], [22, 20], [-24, 2], [24, 2]])
      ups.push({ geo: BX(0.5, 0.16, 0.5), color: WARM, x: CX + ax, y: FY + 0.12, z: CZ + az });
    G(ups);
  }

  // =========================================================================
  // ROOM BUILDERS (inside the closure; need FY/FY2/scene/anim)
  // =========================================================================
  function buildBedroom(bx, bz) {
    // king bed (frame, mattress, duvet, pillows, headboard) — you can GET IN this one
    M([
      { geo: BX(5.2, 0.7, 6.4), color: TIMBER, x: bx, y: FY + 0.35, z: bz },
      { geo: BX(4.8, 0.5, 6.0), color: 0xf3eee4, x: bx, y: FY + 0.85, z: bz },
      { geo: BX(4.8, 0.35, 4.0), color: 0x3f6ea8, x: bx, y: FY + 1.12, z: bz + 0.8 },
      { geo: BX(2.0, 0.4, 0.9), color: WHITE, x: bx - 1.1, y: FY + 1.2, z: bz - 2.5 },
      { geo: BX(2.0, 0.4, 0.9), color: WHITE, x: bx + 1.1, y: FY + 1.2, z: bz - 2.5 },
      { geo: BX(5.4, 1.7, 0.4), color: TIMBER_D, x: bx, y: FY + 1.2, z: bz - 3.3 },
      { geo: BX(1.2, 1.0, 1.2), color: TIMBER_D, x: bx - 3.6, y: FY + 0.5, z: bz - 2.8 },
      { geo: BX(1.2, 1.0, 1.2), color: TIMBER_D, x: bx + 3.6, y: FY + 0.5, z: bz - 2.8 },
      { geo: CYL(0.45, 0.5, 0.5, 10), color: WARM, x: bx - 3.6, y: FY + 1.25, z: bz - 2.8 },
      { geo: CYL(0.45, 0.5, 0.5, 10), color: WARM, x: bx + 3.6, y: FY + 1.25, z: bz - 2.8 },
    ]);
    beacon(bx - 3.6, FY + 1.5, bz - 2.8, WARM, 1.1);
    beacon(bx + 3.6, FY + 1.5, bz - 2.8, WARM, 1.4);
    tile(bx, bz + 1.5, 7, 8, 0x6b3a4a, FY + 0.05);
    addBlocker(bx, bz + 0.2, 0, 2.7, 3.3, FY + 1.0);
    nameSign('BEDROOM', bx, FY + 4.4, bz - 3.5, 5.5, 1.1);

    // a mount Group just over the mattress — you LIE here when you "get in" the bed
    const bedMount = new THREE.Group();
    bedMount.position.set(bx, FY + 1.15, bz + 0.4);
    scene.add(bedMount);
    aspenBed.mounts = [bedMount];
    aspenBed.point = { x: bx + 3.4, z: bz + 1.5 };
    aspenBed.board = { x: bx + 4.4, z: bz + 2.5 };
  }

  function buildLounge(lx, lz) {
    M([
      { geo: BX(6.0, 0.8, 1.7), color: 0x394a5e, x: lx, y: FY + 0.4, z: lz + 3.0 },
      { geo: BX(6.0, 0.9, 0.5), color: 0x44566c, x: lx, y: FY + 0.9, z: lz + 3.7 },
      { geo: BX(1.7, 0.8, 4.4), color: 0x394a5e, x: lx - 3.1, y: FY + 0.4, z: lz + 1.3 },
      { geo: BX(1.7, 0.8, 4.4), color: 0x394a5e, x: lx + 3.1, y: FY + 0.4, z: lz + 1.3 },
      { geo: BX(2.8, 0.5, 1.4), color: TIMBER_D, x: lx, y: FY + 0.3, z: lz + 1.2 },     // coffee table
      { geo: BX(5.0, 4.6, 0.7), color: STONE, x: lx, y: FY + 2.3, z: lz - 2.6 },        // fireplace
      { geo: BX(2.6, 1.6, 0.5), color: BLACK, x: lx, y: FY + 0.9, z: lz - 2.25 },
    ]);
    G([{ geo: BX(2.2, 1.0, 0.3), color: 0xff7a2a, x: lx, y: FY + 0.75, z: lz - 2.1 }]);
    beacon(lx, FY + 0.9, lz - 2.0, 0xff7a2a, 0.7);
    tile(lx, lz + 1.6, 8, 6, 0x4a3f33, FY + 0.05);
    nameSign('LOUNGE', lx, FY + 4.2, lz - 2.6, 5, 1.0);
  }

  function buildCandy(cx, cz) {
    nameSign('CANDY', cx, FY + 4.0, cz - 3.8, 6, 1.4);
    const parts = [];
    for (const sx of [cx - 6.5, cx + 6.5])
      for (let i = 0; i < 6; i++)
        parts.push({ geo: CYL(0.4, 0.4, 0.7, 10), color: i % 2 ? CANDY_R : CANDY_W, x: sx, y: FY + 0.35 + i * 0.7, z: cz - 3.6 });
    const jarCols = [CANDY_R, YEL, CANDY_G, BLUE, PURPLE, PINK];
    for (let s = 0; s < 2; s++) {
      const sz = cz - 2.8;
      parts.push({ geo: BX(11, 0.25, 1.0), color: TIMBER_D, x: cx, y: FY + 1.0 + s * 1.5, z: sz });
      for (let j = 0; j < 6; j++) {
        const jx = cx - 4.6 + j * 1.85;
        parts.push({ geo: CYL(0.55, 0.55, 1.0, 10), color: jarCols[(j + s) % jarCols.length], x: jx, y: FY + 1.65 + s * 1.5, z: sz });
        parts.push({ geo: domeGeo(0.5, 8), color: 0xdfe6ea, x: jx, y: FY + 2.15 + s * 1.5, z: sz });
      }
    }
    parts.push({ geo: CYL(0.6, 0.6, 1.0, 10), color: STEEL_L, x: cx - 4, y: FY + 0.5, z: cz });
    parts.push({ geo: new THREE.SphereGeometry(1.0, 12, 10), color: 0x9fdfff, x: cx - 4, y: FY + 1.9, z: cz });
    parts.push({ geo: BX(4.0, 1.1, 1.6), color: CANDY_W, x: cx + 2, y: FY + 0.55, z: cz });
    parts.push({ geo: BX(4.2, 0.2, 1.8), color: CANDY_R, x: cx + 2, y: FY + 1.15, z: cz });
    M(parts);
    addBlocker(cx, cz - 3, 0, 6, 0.6, FY + 1.5);
    const gum = [];
    for (let i = 0; i < 14; i++) {
      const a = i * 1.3, r = 0.55;
      gum.push({ geo: new THREE.SphereGeometry(0.18, 6, 5), color: jarCols[i % jarCols.length], x: cx - 4 + Math.cos(a) * r, y: FY + 1.7 + (i % 3) * 0.25, z: cz + Math.sin(a) * r });
    }
    G(gum);
    // a giant slowly-spinning lollipop
    const lolly = new THREE.Group();
    lolly.add(new THREE.Mesh(mergeParts([
      { geo: CYL(0.12, 0.12, 3.2, 8), color: WHITE, y: 1.6 },
      { geo: CYL(1.3, 1.3, 0.3, 18), color: CANDY_R, y: 3.4, rx: Math.PI / 2 },
      { geo: CYL(0.8, 0.8, 0.34, 18), color: CANDY_W, y: 3.4, rx: Math.PI / 2 },
      { geo: CYL(0.34, 0.34, 0.36, 18), color: CANDY_R, y: 3.4, rx: Math.PI / 2 },
    ]), PART_MAT));
    lolly.position.set(cx + 5.5, FY, cz + 1.5);
    scene.add(lolly);
    anim.spin.push({ group: lolly, speed: 0.7 });
  }

  function buildF1Lounge() {
    // a SEPARATE little room in the SE corner with a big screen showing fake F1.
    const rx0 = CX + 7, rx1 = X1 - 0.6, rz0 = ZP + 0.6, rz1 = CZ + 1.5;
    wall(rx0, rz0, rx0, rz1, RY - FY, { color: 0x2a2530, gap: 3.0, gapAt: 3.2 });   // west wall + door
    wall(rx0, rz1, rx1, rz1, RY - FY, { color: 0x2a2530 });                          // south wall
    M([{ geo: BX(rx1 - rx0 + 0.3, 0.2, rz1 - rz0 + 0.3), color: BLACK, x: (rx0 + rx1) / 2, y: RY - 0.4, z: (rz0 + rz1) / 2 },
       { geo: BX(rx1 - rx0, 0.06, rz1 - rz0), color: 0x241c20, x: (rx0 + rx1) / 2, y: FY + 0.05, z: (rz0 + rz1) / 2 }]);
    const c = document.createElement('canvas'); c.width = 320; c.height = 180;
    const g2 = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sx = (rx0 + rx1) / 2 + 2;
    M([{ geo: BX(8.4, 4.8, 0.3), color: BLACK, x: sx, y: FY + 3.0, z: rz0 + 0.2 }]);
    const screen = new THREE.Mesh(BX(7.8, 4.2, 0.1), new THREE.MeshBasicMaterial({ map: tex }));
    screen.position.set(sx, FY + 3.0, rz0 + 0.4); scene.add(screen);
    nameSign('F1  LIVE', sx, FY + 5.6, rz0 + 0.5, 5, 1.0);
    const seats = [];
    for (let i = 0; i < 4; i++) {
      const cx2 = sx - 4.2 + i * 2.8;
      seats.push({ geo: BX(1.9, 0.7, 1.8), color: CARPET, x: cx2, y: FY + 0.45, z: rz1 - 2.4 });
      seats.push({ geo: BX(1.9, 1.3, 0.45), color: CARPET, x: cx2, y: FY + 1.05, z: rz1 - 1.6 });
    }
    M(seats);
    anim.tv = { tex, g: g2, cars: [
      { p: 0.0, sp: 0.95, col: '#e23b2b' }, { p: 0.18, sp: 0.88, col: '#ffffff' },
      { p: 0.42, sp: 0.91, col: '#2b6fd6' }, { p: 0.7, sp: 0.86, col: '#f2c12e' },
    ], t: 0 };
  }

  function buildStair(sx, sz) {
    // climbs NORTH from the lower floor (FY) up onto the loft podium (FY2)
    const steps = 14, run = 0.5, rise = (FY2 - FY) / steps;
    const parts = [];
    for (let i = 0; i < steps; i++) {
      const z = sz - i * run, y = FY + (i + 1) * rise;
      addWalkable(sx, z, 0, 2.5, run / 2 + 0.06, y);          // halfW matches the railing/podium gap
      parts.push({ geo: BX(5.0, rise + 0.06, run + 0.04), color: BEAM, x: sx, y: y - rise / 2, z });
    }
    parts.push({ geo: BX(0.3, FY2 - FY + 1, steps * run), color: TIMBER_D, x: sx - 2.3, y: (FY + FY2) / 2, z: sz - steps * run / 2 });
    parts.push({ geo: BX(0.3, FY2 - FY + 1, steps * run), color: TIMBER_D, x: sx + 2.3, y: (FY + FY2) / 2, z: sz - steps * run / 2 });
    M(parts);
  }

  // ---- BOWLING (2 lanes; the playable game is a pop-up overlay) ------------
  function buildBowling(bx, bz) {
    nameSign('BOWLING', bx, RY - 1.3, Z0 + 0.4, 7, 1.2);
    const parts = [];
    for (let ln = 0; ln < 2; ln++) {
      const lz = bz + ln * 4.0;
      parts.push({ geo: BX(15, 0.16, 2.0), color: 0xcaa46a, x: bx, y: FY2 + 0.1, z: lz });
      parts.push({ geo: BX(15, 0.18, 0.3), color: 0x2a211a, x: bx, y: FY2 + 0.12, z: lz - 1.05 });
      parts.push({ geo: BX(15, 0.18, 0.3), color: 0x2a211a, x: bx, y: FY2 + 0.12, z: lz + 1.05 });
      parts.push({ geo: BX(2.4, 1.6, 2.2), color: STEEL, x: bx - 8.0, y: FY2 + 0.9, z: lz });
      for (let row = 0; row < 4; row++)
        for (let c = 0; c <= row; c++)
          parts.push({ geo: CYL(0.12, 0.16, 0.7, 8), color: WHITE, x: bx - 6.6 - row * 0.5, y: FY2 + 0.55, z: lz - row * 0.34 + c * 0.68 });
      parts.push({ geo: BX(1.4, 0.9, 2.0), color: STEEL_L, x: bx + 7.6, y: FY2 + 0.55, z: lz });
      parts.push({ geo: new THREE.SphereGeometry(0.42, 12, 10), color: ln ? 0x2b6fd6 : 0x8a1f2b, x: bx + 7.4, y: FY2 + 0.5, z: lz });
    }
    M(parts);
    G([{ geo: BX(3.0, 1.0, 0.2), color: 0x59f0ff, x: bx - 8.0, y: FY2 + 2.0, z: bz - 0.2 }]);
    bowlingPoint.x = bx + 7.4; bowlingPoint.z = bz + 2.2;
  }

  // ---- ARCADE row incl. the playable PAC-MAN cabinet ----------------------
  function buildArcade(ax, az) {
    nameSign('ARCADE', ax - 1, RY - 1.3, Z0 + 0.4, 7, 1.2);
    const cols = [RED, BLUE, PURPLE, 0x18a05a];
    const cabs = [], screens = [];
    for (let i = 0; i < 4; i++) {
      const x = ax - 6.3 + i * 2.0, z = az;
      cabs.push({ geo: BX(1.6, 2.5, 1.3), color: cols[i], x, y: FY2 + 1.25, z });
      cabs.push({ geo: BX(1.5, 0.8, 0.3), color: BLACK, x, y: FY2 + 2.0, z: z + 0.7, rx: -0.5 });
      screens.push({ geo: BX(1.3, 0.66, 0.1), color: i % 2 ? 0x59f0ff : 0xffd24d, x, y: FY2 + 2.02, z: z + 0.82, rx: -0.5 });
      addBlocker(x, z, 0, 0.8, 0.7, FY2 + 2.0);
    }
    const px = ax + 2.6, pz = az;
    cabs.push({ geo: BX(1.9, 2.7, 1.5), color: 0xffd21a, x: px, y: FY2 + 1.35, z: pz });
    cabs.push({ geo: BX(1.7, 1.0, 0.3), color: BLACK, x: px, y: FY2 + 2.05, z: pz + 0.8, rx: -0.45 });
    M(cabs); G(screens);
    G([{ geo: BX(1.5, 0.85, 0.1), color: 0x1822ff, x: px, y: FY2 + 2.07, z: pz + 0.94, rx: -0.45 }]);
    nameSign('PAC-MAN', px, FY2 + 3.0, pz + 0.2, 3.4, 0.8);
    addBlocker(px, pz, 0, 1.0, 0.8, FY2 + 2.2);
    M([{ geo: BX(3.6, 0.9, 2.0), color: 0xe8eef2, x: ax - 2, y: FY2 + 0.55, z: az + 5 },
       { geo: BX(3.8, 0.2, 2.2), color: STEEL_L, x: ax - 2, y: FY2 + 1.0, z: az + 5 }]);
    return { x: px, z: pz + 1.7 };
  }

  // ---- animated SLOT-CAR track --------------------------------------------
  function buildSlotTrack(tx, tz) {
    const topY = FY2 + 0.95;
    M([
      { geo: BX(8.4, 0.2, 5.2), color: 0x2a6e3a, x: tx, y: topY, z: tz },
      { geo: BX(8.4, 0.9, 0.2), color: TIMBER_D, x: tx, y: FY2 + 0.5, z: tz - 2.5 },
      { geo: BX(8.4, 0.9, 0.2), color: TIMBER_D, x: tx, y: FY2 + 0.5, z: tz + 2.5 },
      { geo: BX(0.2, 0.9, 5.2), color: TIMBER_D, x: tx - 4.1, y: FY2 + 0.5, z: tz },
      { geo: BX(0.2, 0.9, 5.2), color: TIMBER_D, x: tx + 4.1, y: FY2 + 0.5, z: tz },
    ]);
    addBlocker(tx, tz, 0, 4.3, 2.7, FY2 + 1.0);
    nameSign('SLOT CARS', tx, FY2 + 2.4, tz - 2.5, 4.5, 0.9);
    for (const [sa, sb] of [[3.3, 2.0], [2.6, 1.5]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.05, 40), new THREE.MeshLambertMaterial({ color: 0x33373c }));
      ring.rotation.x = -Math.PI / 2; ring.scale.set(sa, sb, 1); ring.position.set(tx, topY + 0.12, tz);
      scene.add(ring);
    }
    const loops = [{ cx: tx, cz: tz, y: topY + 0.2, a: 3.3, b: 2.0 }, { cx: tx, cz: tz, y: topY + 0.2, a: 2.6, b: 1.5 }];
    const cc = [RED, YEL];
    for (let i = 0; i < 2; i++) {
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(mergeParts([
        { geo: BX(0.34, 0.16, 0.7), color: cc[i], y: 0.12 },
        { geo: BX(0.22, 0.14, 0.24), color: BLACK, y: 0.24, z: -0.05 },
        { geo: BX(0.5, 0.04, 0.16), color: cc[i], y: 0.1, z: 0.38 },
      ]), PART_MAT));
      scene.add(grp);
      anim.slot.push({ group: grp, loop: loops[i], t: i * 2.0, speed: i ? 2.3 : 2.0 });
    }
  }

  // ---- animated MODEL TRAIN table -----------------------------------------
  function buildModelTrain(tx, tz) {
    const topY = FY2 + 0.95;
    M([
      { geo: BX(8, 0.2, 5), color: 0x6fae57, x: tx, y: topY, z: tz },
      { geo: BX(8, 0.9, 0.2), color: TIMBER_D, x: tx, y: FY2 + 0.5, z: tz - 2.4 },
      { geo: BX(8, 0.9, 0.2), color: TIMBER_D, x: tx, y: FY2 + 0.5, z: tz + 2.4 },
      { geo: BX(0.5, 0.06, 4.6), color: BLUE, x: tx - 2.2, y: topY + 0.12, z: tz, ry: 0.3 },
      { geo: CONE(1.0, 1.6, 6), color: 0x9a9a90, x: tx + 2.6, y: topY + 0.9, z: tz - 1.5 },
      { geo: CONE(0.7, 1.0, 6), color: SNOW, x: tx + 2.6, y: topY + 1.3, z: tz - 1.5 },
      { geo: BX(0.5, 0.6, 0.5), color: 0xc9a23a, x: tx + 0.6, y: topY + 0.4, z: tz + 1.4 },
      { geo: BX(0.45, 1.0, 0.45), color: 0x8a4a6b, x: tx + 1.6, y: topY + 0.6, z: tz + 1.2 },
      { geo: CONE(0.3, 0.9, 6), color: 0x357a42, x: tx - 0.6, y: topY + 0.55, z: tz - 1.4 },
      { geo: CONE(0.3, 0.9, 6), color: 0x2f6b3a, x: tx - 0.1, y: topY + 0.55, z: tz - 1.0 },
    ]);
    addBlocker(tx, tz, 0, 4.1, 2.6, FY2 + 1.0);
    nameSign('TRAIN TABLE', tx, FY2 + 2.4, tz - 2.4, 5, 0.9);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.25, 36), new THREE.MeshLambertMaterial({ color: 0x3a3326 }));
    ring.rotation.x = -Math.PI / 2; ring.scale.set(2.0, 1.3, 1); ring.position.set(tx, topY + 0.12, tz);
    scene.add(ring);
    const loop = { cx: tx, cz: tz, y: topY + 0.2, a: 2.0 * 1.15, b: 1.3 * 1.15 };
    const colsT = [RED, BLUE, GREEN];
    for (let i = 0; i < 3; i++) {
      const grp = new THREE.Group();
      grp.add(new THREE.Mesh(mergeParts([
        { geo: BX(0.34, 0.3, 0.6), color: colsT[i], y: 0.15 },
        { geo: BX(0.26, 0.16, 0.2), color: BLACK, y: 0.36, z: 0.05 },
      ]), PART_MAT));
      scene.add(grp);
      anim.slot.push({ group: grp, loop, t: -i * 0.34, speed: 0.6 });
    }
  }

  // ---- the GONDOLA: a private cable car up from the valley ------------------
  function buildGondola() {
    const baseGround = Math.max(heightAt(BASE.x, BASE.z), SHELF);
    const cableH = 4.4;
    const baseTop = { x: BASE.x, y: baseGround + cableH, z: BASE.z };
    const topTop = { x: CX - 20, y: FY + cableH, z: CZ + 16 };       // arrives on the SW terrace
    // valley station
    addWalkable(BASE.x, BASE.z + 2, 0, 5, 4, baseGround);
    M([
      { geo: BX(10, 0.4, 8), color: STEEL, x: BASE.x, y: baseGround + 0.2, z: BASE.z + 2 },
      { geo: BX(0.6, cableH + 1.5, 0.6), color: STEEL, x: BASE.x - 3.5, y: baseGround + (cableH + 1.5) / 2, z: BASE.z },
      { geo: BX(0.6, cableH + 1.5, 0.6), color: STEEL, x: BASE.x + 3.5, y: baseGround + (cableH + 1.5) / 2, z: BASE.z },
      { geo: BX(9, 0.5, 3), color: TIMBER_D, x: BASE.x, y: baseGround + cableH + 1.6, z: BASE.z },
    ]);
    addBlocker(BASE.x, BASE.z - 2.2, 0, 5, 0.4, baseGround + 1.5);
    nameSign('GONDOLA', BASE.x, baseGround + cableH + 2.8, BASE.z, 7, 1.4);
    // top station (lodge terrace)
    M([
      { geo: BX(0.6, cableH + 1.5, 0.6), color: STEEL, x: topTop.x, y: FY + (cableH + 1.5) / 2, z: topTop.z - 3.2 },
      { geo: BX(0.6, cableH + 1.5, 0.6), color: STEEL, x: topTop.x, y: FY + (cableH + 1.5) / 2, z: topTop.z + 3.2 },
      { geo: BX(7, 0.5, 8), color: TIMBER_D, x: topTop.x, y: FY + cableH + 1.6, z: topTop.z },
    ]);
    // cable lines + intermediate towers
    for (let k = 1; k <= 2; k++) {
      const f = k / 3;
      const tx = lerp(baseTop.x, topTop.x, f), tz = lerp(baseTop.z, topTop.z, f);
      const tg = heightAt(tx, tz), ty = lerp(baseTop.y, topTop.y, f);
      M([{ geo: BX(0.7, Math.max(2, ty - tg), 0.7), color: STEEL, x: tx, y: (tg + ty) / 2, z: tz },
         { geo: BX(3.2, 0.4, 0.6), color: STEEL_L, x: tx, y: ty + 0.2, z: tz }]);
    }
    {
      const len = Math.hypot(topTop.x - baseTop.x, topTop.y - baseTop.y);
      const ang = Math.atan2(topTop.y - baseTop.y, topTop.x - baseTop.x);
      for (const dz of [-0.5, 0.5]) {
        const cab = new THREE.Mesh(BX(len, 0.08, 0.08), new THREE.MeshLambertMaterial({ color: 0x20242a }));
        cab.position.set((baseTop.x + topTop.x) / 2, (baseTop.y + topTop.y) / 2, (baseTop.z + topTop.z) / 2 + dz);
        cab.rotation.z = ang; scene.add(cab);
      }
    }
    // the cabin (a Group you ride inside)
    const cabin = new THREE.Group();
    cabin.add(new THREE.Mesh(mergeParts([
      { geo: BX(0.5, 0.5, 0.3), color: STEEL, y: 0.1 },
      { geo: BX(3.0, 2.6, 3.0), color: RED, y: -1.6 },
      { geo: BX(3.2, 0.4, 3.2), color: TIMBER_D, y: -0.4 },
      { geo: BX(3.2, 0.5, 3.2), color: STEEL_L, y: -3.0 },
    ]), PART_MAT));
    const glass = new THREE.Mesh(BX(2.6, 1.7, 2.6), GLASS_MAT);
    glass.position.y = -1.6; cabin.add(glass);
    cabin.position.set(baseTop.x, baseTop.y, baseTop.z);
    scene.add(cabin);

    const ride = {
      emoji: '🚡', name: 'Aspen Gondola', camDist: 13,
      mounts: [cabin], seat: { x: 0, y: -2.4, z: 0 },
      board: { x: BASE.x, z: BASE.z + 2.4 },
      baseStand: { x: BASE.x, z: BASE.z + 3.4 },
      topStand: { x: topTop.x + 3, z: topTop.z },
      _baseTop: baseTop, _topTop: topTop,
      phase: 'dockBase', t: 0, timer: 3.5, dockedBase: true, dockedTop: false,
    };
    anim.gondola = ride;
    return ride;
  }

  // =========================================================================
  // ANIMATION
  // =========================================================================
  const _e = (t) => t * t * (3 - 2 * t);
  function update(dt) {
    anim.T += dt;
    const T = anim.T;
    for (const mv of anim.slot) {
      mv.t += dt * mv.speed;
      const lp = mv.loop;
      const x = lp.cx + Math.cos(mv.t) * lp.a, z = lp.cz + Math.sin(mv.t) * lp.b;
      mv.group.position.set(x, lp.y, z);
      mv.group.rotation.y = Math.atan2(-Math.sin(mv.t) * lp.a, Math.cos(mv.t) * lp.b);
    }
    for (const s of anim.spin) s.group.rotation.y += dt * s.speed;
    for (const bk of anim.beacons) bk.m.scale.setScalar(0.7 + 0.5 * (0.5 + 0.5 * Math.sin(T * 3 + bk.ph * 6)));

    if (anim.tv) {
      const tv = anim.tv; tv.t += dt;
      const g = tv.g;
      g.fillStyle = '#0b3d1e'; g.fillRect(0, 0, 320, 180);
      g.strokeStyle = '#2a2d31'; g.lineWidth = 26;
      g.beginPath(); g.ellipse(160, 95, 120, 64, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#d9dde2'; g.lineWidth = 2; g.setLineDash([6, 6]);
      g.beginPath(); g.ellipse(160, 95, 120, 64, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#f4f6f8'; g.fillRect(276, 78, 8, 34);
      for (const car of tv.cars) {
        car.p = (car.p + dt * car.sp * 0.12) % 1;
        const a = car.p * Math.PI * 2;
        g.fillStyle = car.col; g.beginPath(); g.arc(160 + Math.cos(a) * 120, 95 + Math.sin(a) * 64, 5, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, 320, 22);
      g.fillStyle = '#ffd21a'; g.font = 'bold 14px system-ui';
      g.fillText('🏁 ASPEN GRAND PRIX — LAP ' + (1 + (Math.floor(tv.t * 0.3) % 58)), 8, 16);
      tv.tex.needsUpdate = true;
    }

    const gd = anim.gondola;
    if (gd) {
      const bt = gd._baseTop, tt = gd._topTop;
      if (gd.phase === 'dockBase') {
        gd.t = 0; gd.dockedBase = true; gd.dockedTop = false;
        gd.timer -= dt; if (gd.timer <= 0) gd.phase = 'up';
      } else if (gd.phase === 'up') {
        gd.dockedBase = false; gd.t = Math.min(1, gd.t + dt * 0.13);
        if (gd.t >= 1) { gd.phase = 'dockTop'; gd.timer = 4.0; }
      } else if (gd.phase === 'dockTop') {
        gd.t = 1; gd.dockedTop = true;
        gd.timer -= dt; if (gd.timer <= 0) { gd.phase = 'down'; gd.dockedTop = false; }
      } else {
        gd.t = Math.max(0, gd.t - dt * 0.13);
        if (gd.t <= 0) { gd.phase = 'dockBase'; gd.timer = 3.5; }
      }
      const e = _e(gd.t), cab = gd.mounts[0];
      cab.position.set(lerp(bt.x, tt.x, e), lerp(bt.y, tt.y, e), lerp(bt.z, tt.z, e));
      cab.rotation.z = (gd.phase === 'up' || gd.phase === 'down') ? Math.sin(T * 2.2) * 0.04 : 0;
      const dst = gd.t < 0.5 ? gd.baseStand : gd.topStand;   // hop off at whichever station it's nearest
      gd.board.x = dst.x; gd.board.z = dst.z;
    }
  }

  return {
    update,
    gondola,
    bed: aspenBed,
    arcadePoint,
    bowlingPoint,
    createArcade,
    createBowling,
    places: [],
  };
}

// =============================================================================
// The two playable mini-games are self-contained 2D pop-up overlays. They manage
// their own input (capture-phase listeners that swallow keys so the game world
// never sees them) and their own animation loop, so opening one needs no engine
// mode change — main.js just calls .open() from a walk-up interaction.
// =============================================================================
// Exported so other venues (e.g. Jack's Game Hideout) can open the same Pac-Man.
export function createArcade(ctx) {
  const { keys, toast } = ctx; let ov = null;
  return {
    open() { if (ov) return; if (keys) keys.clear(); ov = runPacman(() => { ov = null; }, toast); },
    close() { if (ov) ov.close(); },
  };
}
function createBowling(ctx) {
  const { keys, toast } = ctx; let ov = null;
  return {
    open() { if (ov) return; if (keys) keys.clear(); ov = runBowling(() => { ov = null; }, toast); },
    close() { if (ov) ov.close(); },
  };
}

// true on iPad / phone (or ?touch=1) — same idea as touchui.js
const isTouchDevice = () =>
  'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1 ||
  window.location.search.includes('touch');

// big finger-friendly control buttons for the mini-game overlays
function makeTouchBtn(label, opts = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  const big = opts.big;
  b.style.cssText = `
    pointer-events:auto; touch-action:manipulation; -webkit-tap-highlight-color:transparent;
    user-select:none; border:2px solid rgba(255,255,255,0.45); border-radius:${big ? 18 : 14}px;
    background:${opts.accent || 'rgba(14,24,44,0.88)'}; color:${opts.color || '#fff'};
    font:800 ${big ? 22 : 18}px system-ui,Segoe UI,sans-serif;
    min-width:${big ? 120 : 64}px; min-height:${big ? 64 : 56}px; padding:0 16px;
    box-shadow:0 3px 12px rgba(0,0,0,0.4); cursor:pointer;`;
  // one press per finger-tap: touchstart swallows the synthetic click that would
  // otherwise fire press twice (which double-taps BOWL = charge+release at once)
  let touched = false;
  b.addEventListener('touchstart', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    touched = true;
    if (opts.onPress) opts.onPress();
  }, { passive: false });
  b.addEventListener('click', (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    if (touched) { touched = false; return; }
    if (opts.onPress) opts.onPress();
  });
  return b;
}

function makeOverlay(titleText, helpText) {
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(6,8,16,0.86);font-family:system-ui,Segoe UI,sans-serif;color:#eef;padding:10px;box-sizing:border-box;touch-action:none;';
  // block the world's touch stick / buttons from getting the same taps
  root.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  root.addEventListener('touchmove', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
  const title = document.createElement('div');
  title.textContent = titleText;
  title.style.cssText = 'font-weight:800;font-size:22px;letter-spacing:2px;margin-bottom:8px;text-shadow:0 2px 8px #000';
  const info = document.createElement('div');
  info.style.cssText = 'font-size:15px;margin-bottom:10px;min-height:20px;color:#ffe79a;text-align:center;padding:0 12px';
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'background:#000;border-radius:10px;box-shadow:0 10px 40px rgba(0,0,0,0.6);max-width:min(92vw,520px);max-height:58vh;image-rendering:pixelated;touch-action:none;';
  const help = document.createElement('div');
  help.textContent = helpText;
  help.style.cssText = 'font-size:13px;margin-top:10px;color:#9fb0c8;text-align:center;padding:0 12px';
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;margin-top:14px;pointer-events:auto;';
  root.append(title, info, canvas, help, controls);
  document.body.appendChild(root);
  // hide the walk joystick while a mini-game is open so it doesn't cover controls
  document.body.classList.add('tcnm-minigame');
  if (!document.getElementById('tcnm-minigame-css')) {
    const st = document.createElement('style');
    st.id = 'tcnm-minigame-css';
    st.textContent = 'body.tcnm-minigame #touch-stick,body.tcnm-minigame #touch-buttons,body.tcnm-minigame #touch-zoom{display:none!important}';
    document.head.appendChild(st);
  }
  return {
    root, canvas, info, controls, help,
    destroy: () => { document.body.classList.remove('tcnm-minigame'); root.remove(); },
  };
}

// swipe on the canvas → {dx,dy} unit direction (or null for a short tap)
function bindSwipe(canvas, onDir, onTap) {
  let sx = 0, sy = 0, active = false;
  const start = (e) => {
    const t = e.touches ? e.touches[0] : e;
    sx = t.clientX; sy = t.clientY; active = true;
    e.preventDefault();
  };
  const end = (e) => {
    if (!active) return; active = false;
    const t = (e.changedTouches && e.changedTouches[0]) || e;
    const dx = t.clientX - sx, dy = t.clientY - sy;
    const dist = Math.hypot(dx, dy);
    e.preventDefault();
    if (dist < 18) { if (onTap) onTap(); return; }
    if (Math.abs(dx) > Math.abs(dy)) onDir(dx > 0 ? 1 : -1, 0);
    else onDir(0, dy > 0 ? 1 : -1);
  };
  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchend', end, { passive: false });
  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mouseup', end);
  return () => {
    canvas.removeEventListener('touchstart', start);
    canvas.removeEventListener('touchend', end);
    canvas.removeEventListener('mousedown', start);
    canvas.removeEventListener('mouseup', end);
  };
}

// =============================================================================
// PAC-MAN — a compact, fully playable maze chase (keyboard + iPad touch)
// =============================================================================
function runPacman(onClose, toast) {
  const touch = isTouchDevice();
  const ui = makeOverlay(
    'PAC-MAN',
    touch
      ? 'Swipe the maze or tap the arrows · Quit when done'
      : '← ↑ ↓ → / WASD move  ·  Esc or E to quit'
  );
  const W = 19, H = 21, CELL = 22;
  const cv = ui.canvas; cv.width = W * CELL; cv.height = H * CELL;
  const g = cv.getContext('2d');

  const wallAt = (x, y) => x === 0 || y === 0 || x === W - 1 || y === H - 1 || (x % 2 === 0 && y % 2 === 0);
  const dots = [];
  for (let y = 0; y < H; y++) { dots.push([]); for (let x = 0; x < W; x++) dots[y].push(!wallAt(x, y)); }
  const cxp = (W - 1) / 2, cyp = (H - 1) / 2;
  for (let y = cyp - 1; y <= cyp + 1; y++) for (let x = cxp - 1; x <= cxp + 1; x++) if (dots[y]) dots[y][x] = false;
  let dotsLeft = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dots[y][x]) dotsLeft++;
  const powers = new Set([1 * W + 1, 1 * W + (W - 2), (H - 2) * W + (W - 2)]);

  const pac = { x: 1, y: H - 2, dx: 0, dy: 0, ndx: 0, ndy: 0, mouth: 0 };
  const ghosts = [
    { x: cxp, y: cyp - 1, col: '#ff4b4b', dx: 0, dy: -1 },
    { x: cxp, y: cyp, col: '#ff9ce0', dx: 0, dy: -1 },
    { x: cxp, y: cyp + 1, col: '#52e0ff', dx: 0, dy: -1 },
  ];
  let score = 0, lives = 3, fright = 0, over = false, won = false;
  let pacAcc = 0, ghAcc = 0;
  const PAC_STEP = 0.135, GH_STEP = 0.17;
  const canGo = (x, y) => x >= 0 && x < W && y >= 0 && y < H && !wallAt(x, y);
  const setDir = (dx, dy) => { pac.ndx = dx; pac.ndy = dy; };

  function stepPac() {
    if ((pac.ndx !== pac.dx || pac.ndy !== pac.dy) && canGo(pac.x + pac.ndx, pac.y + pac.ndy)) { pac.dx = pac.ndx; pac.dy = pac.ndy; }
    if (canGo(pac.x + pac.dx, pac.y + pac.dy)) { pac.x += pac.dx; pac.y += pac.dy; }
    pac.mouth ^= 1;
    if (dots[pac.y][pac.x]) { dots[pac.y][pac.x] = false; dotsLeft--; score += 10; }
    const key = pac.y * W + pac.x;
    if (powers.has(key)) { powers.delete(key); score += 50; fright = 6; }
    if (dotsLeft <= 0) { won = true; over = true; }
  }
  function stepGhost(gh) {
    const opts = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!canGo(gh.x + dx, gh.y + dy)) continue;
      if (dx === -gh.dx && dy === -gh.dy) continue;
      opts.push([dx, dy]);
    }
    const choices = opts.length ? opts : [[-gh.dx, -gh.dy]];
    let best = choices[0], bestScore = Infinity;
    for (const [dx, dy] of choices) {
      let d = Math.hypot(gh.x + dx - pac.x, gh.y + dy - pac.y);
      if (fright > 0) d = -d;
      d += Math.random() * 0.8;
      if (d < bestScore) { bestScore = d; best = [dx, dy]; }
    }
    gh.dx = best[0]; gh.dy = best[1]; gh.x += gh.dx; gh.y += gh.dy;
  }
  function collide() {
    for (const gh of ghosts) {
      if (gh.x === pac.x && gh.y === pac.y) {
        if (fright > 0) { score += 200; gh.x = cxp; gh.y = cyp; gh.dx = 0; gh.dy = -1; }
        else {
          lives--;
          if (lives <= 0) over = true;
          else {
            pac.x = 1; pac.y = H - 2; pac.dx = pac.dy = pac.ndx = pac.ndy = 0;
            for (const g2 of ghosts) { g2.x = cxp; g2.y = cyp; } fright = 0;
          }
        }
      }
    }
  }
  function draw() {
    g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (wallAt(x, y)) { g.fillStyle = '#1822c8'; g.fillRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4); }
      else if (dots[y][x]) { g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, 2, 0, 7); g.fill(); }
    }
    for (const key of powers) { const x = key % W, y = (key / W) | 0; g.fillStyle = '#ffe21a'; g.beginPath(); g.arc(x * CELL + CELL / 2, y * CELL + CELL / 2, 5, 0, 7); g.fill(); }
    const pcx = pac.x * CELL + CELL / 2, pcy = pac.y * CELL + CELL / 2;
    g.fillStyle = '#ffe21a';
    const m = pac.mouth ? 0.28 : 0.05, ang = Math.atan2(pac.dy, pac.dx);
    g.beginPath(); g.moveTo(pcx, pcy); g.arc(pcx, pcy, CELL / 2 - 2, ang + m * Math.PI, ang + (2 - m) * Math.PI); g.closePath(); g.fill();
    for (const gh of ghosts) {
      g.fillStyle = fright > 0 ? (fright < 2 && Math.floor(fright * 6) % 2 ? '#fff' : '#2548ff') : gh.col;
      const x = gh.x * CELL + CELL / 2, y = gh.y * CELL + CELL / 2, r = CELL / 2 - 2;
      g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.lineTo(x + r, y + r); g.lineTo(x - r, y + r); g.closePath(); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3, y - 1, 2.4, 0, 7); g.arc(x + 3, y - 1, 2.4, 0, 7); g.fill();
    }
    ui.info.textContent = `SCORE ${score}    LIVES ${'❤'.repeat(Math.max(0, lives))}` + (fright > 0 ? '    ⚡ CHASE THE GHOSTS!' : '');
    if (over) {
      g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, cv.height / 2 - 34, cv.width, 68);
      g.fillStyle = won ? '#7CFC9B' : '#ff8a8a'; g.font = 'bold 30px system-ui'; g.textAlign = 'center';
      g.fillText(won ? 'YOU WIN! 🎉' : 'GAME OVER', cv.width / 2, cv.height / 2 + 2);
      g.fillStyle = '#cfe'; g.font = '15px system-ui';
      g.fillText(touch ? 'Tap Quit to leave' : 'Press Esc / E to leave', cv.width / 2, cv.height / 2 + 26);
      g.textAlign = 'start';
    }
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); close(); return; }
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { setDir(-1, 0); e.preventDefault(); }
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') { setDir(1, 0); e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { setDir(0, -1); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { setDir(0, 1); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKey, true);

  // on-screen D-pad (always shown on touch; handy on desktop too if ?touch=1)
  const pad = document.createElement('div');
  pad.style.cssText = 'display:grid;grid-template-columns:64px 64px 64px;grid-template-rows:56px 56px 56px;gap:8px;';
  const mkPad = (label, dx, dy, col, row) => {
    const b = makeTouchBtn(label, { onPress: () => setDir(dx, dy) });
    b.style.gridColumn = String(col);
    b.style.gridRow = String(row);
    pad.appendChild(b);
  };
  mkPad('▲', 0, -1, 2, 1);
  mkPad('◀', -1, 0, 1, 2);
  mkPad('▶', 1, 0, 3, 2);
  mkPad('▼', 0, 1, 2, 3);
  if (touch) ui.controls.appendChild(pad);
  ui.controls.appendChild(makeTouchBtn('✕ Quit', {
    accent: 'rgba(160,40,40,0.9)',
    onPress: () => close(),
  }));
  // swipe the maze itself (works on iPad even without the D-pad)
  const unbindSwipe = bindSwipe(cv, setDir, () => { if (over) close(); });

  let raf = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!over) {
      pacAcc += dt; ghAcc += dt;
      if (fright > 0) fright = Math.max(0, fright - dt);
      while (pacAcc >= PAC_STEP) { pacAcc -= PAC_STEP; stepPac(); collide(); }
      const gs = fright > 0 ? GH_STEP * 1.5 : GH_STEP;
      while (ghAcc >= gs) { ghAcc -= gs; for (const gh of ghosts) stepGhost(gh); collide(); }
    }
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    unbindSwipe();
    ui.destroy();
    if (toast) toast(won ? `🟡 Pac-Man cleared — ${score} points!` : '🕹 Thanks for playing Pac-Man!');
    onClose();
  }
  return { close };
}

// =============================================================================
// BOWLING — aim + power, knock the pins (keyboard + iPad touch)
// =============================================================================
function runBowling(onClose, toast) {
  const touch = isTouchDevice();
  const ui = makeOverlay(
    'TENPIN BOWLING',
    touch
      ? 'Tap BOWL once to charge power, tap again to roll · Quit when done'
      : 'Space = charge power, Space again = roll  ·  Esc or E to quit'
  );
  const cv = ui.canvas; cv.width = 360; cv.height = 560;
  const g = cv.getContext('2d');
  const LANE_X0 = 70, LANE_X1 = 290, PIN_Y = 90, FOUL_Y = 500;

  function freshPins() {
    const pins = [], gap = 26;
    for (let row = 0; row < 4; row++)
      for (let c = 0; c <= row; c++)
        pins.push({ x: 180 - row * gap / 2 + c * gap, y: PIN_Y - row * gap * 0.86, down: false });
    return pins;
  }
  let pins = freshPins();
  const ball = { x: 180, y: FOUL_Y, vx: 0, vy: 0, rolling: false };
  let aim = 0, aimDir = 1, power = 0, powerDir = 1, charging = false;
  const rolls = [];
  let frame = 1, ballInFrame = 1, standingAtRollStart = 10, message = 'Frame 1 — aim & bowl!', done = false;
  let bowlBtn = null;

  const pinsStanding = () => pins.filter(p => !p.down).length;

  function launch() {
    ball.x = 180; ball.y = FOUL_Y;
    const speed = 240 + power * 320;
    ball.vx = Math.sin(aim) * speed; ball.vy = -speed; ball.rolling = true; charging = false;
    if (bowlBtn) bowlBtn.textContent = '🎳 BOWL';
  }
  function pressBowl() {
    if (done || ball.rolling) { if (done) close(); return; }
    if (!charging) {
      charging = true; power = 0; powerDir = 1;
      if (bowlBtn) bowlBtn.textContent = '🎯 RELEASE!';
    } else {
      launch();
    }
  }
  function framesFirstRollIndex(target) {
    let i = 0, f = 1;
    while (f < target && i < rolls.length) { i += rolls[i] === 10 ? 1 : 2; f++; }
    return i;
  }
  function totalScore() {
    let i = 0, total = 0;
    for (let f = 1; f <= 10 && i < rolls.length; f++) {
      if (rolls[i] === 10) { total += 10 + (rolls[i + 1] || 0) + (rolls[i + 2] || 0); i += 1; }
      else if ((rolls[i] || 0) + (rolls[i + 1] || 0) === 10) { total += 10 + (rolls[i + 2] || 0); i += 2; }
      else { total += (rolls[i] || 0) + (rolls[i + 1] || 0); i += 2; }
    }
    return total;
  }
  function settleRoll() {
    const after = pinsStanding();
    rolls.push(standingAtRollStart - after);
    if (frame < 10) {
      if (ballInFrame === 1) {
        if (after === 0) { frame++; ballInFrame = 1; pins = freshPins(); }
        else ballInFrame = 2;
      } else { frame++; ballInFrame = 1; pins = freshPins(); }
    } else {
      if (ballInFrame === 1) { ballInFrame = 2; if (after === 0) pins = freshPins(); }
      else if (ballInFrame === 2) {
        const sum = rolls.slice(framesFirstRollIndex(10)).reduce((a, b) => a + b, 0);
        if (sum >= 10) { ballInFrame = 3; pins = freshPins(); } else done = true;
      } else done = true;
    }
    if (frame > 10) done = true;
    standingAtRollStart = pinsStanding();
    power = 0;
    message = done ? `🎳 Final score: ${totalScore()}` : `Frame ${Math.min(frame, 10)} — aim & bowl!  (Total ${totalScore()})`;
    if (done && toast) toast(`🎳 You bowled ${totalScore()}!`);
    if (bowlBtn) bowlBtn.textContent = done ? '✓ Done' : '🎳 BOWL';
  }
  function physics(dt) {
    if (!ball.rolling) return;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    for (const p of pins) {
      if (p.down) continue;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 13) {
        p.down = true; ball.vx += (p.x - ball.x) * 0.8;
        for (const q of pins) if (!q.down && Math.hypot(q.x - p.x, q.y - p.y) < 30 && Math.random() < 0.7) q.down = true;
      }
    }
    if (ball.x < LANE_X0 + 6 || ball.x > LANE_X1 - 6) ball.vx = 0;
    if (ball.y < PIN_Y - 50 || ball.x < 30 || ball.x > 330) { ball.rolling = false; setTimeout(settleRoll, 250); }
  }
  function draw() {
    g.fillStyle = '#10131a'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#c79a5b'; g.fillRect(LANE_X0, 40, LANE_X1 - LANE_X0, 480);
    g.fillStyle = '#241a10'; g.fillRect(LANE_X0 - 10, 40, 10, 480); g.fillRect(LANE_X1, 40, 10, 480);
    g.strokeStyle = 'rgba(80,50,20,0.4)';
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(LANE_X0 + i * (LANE_X1 - LANE_X0) / 8, 40); g.lineTo(LANE_X0 + i * (LANE_X1 - LANE_X0) / 8, 520); g.stroke(); }
    for (const p of pins) if (!p.down) { g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 7, 0, 7); g.fill(); g.fillStyle = '#e23b2b'; g.fillRect(p.x - 5, p.y - 2, 10, 2); }
    if (!ball.rolling && !done) {
      g.strokeStyle = 'rgba(255,226,26,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(180, FOUL_Y); g.lineTo(180 + Math.sin(aim) * 120, FOUL_Y - 120); g.stroke();
      g.fillStyle = '#333'; g.fillRect(40, 60, 14, 200);
      g.fillStyle = '#ff5a3c'; g.fillRect(40, 260 - power * 200, 14, power * 200);
      g.strokeStyle = '#fff'; g.strokeRect(40, 60, 14, 200);
    }
    g.fillStyle = '#8a1f2b'; g.beginPath(); g.arc(ball.x, ball.y, 9, 0, 7); g.fill();
    ui.info.textContent = message;
    if (done) {
      g.fillStyle = 'rgba(0,0,0,0.7)'; g.fillRect(0, 250, cv.width, 70);
      g.fillStyle = '#7CFC9B'; g.font = 'bold 30px system-ui'; g.textAlign = 'center';
      g.fillText('TOTAL ' + totalScore(), cv.width / 2, 290);
      g.font = '14px system-ui'; g.fillStyle = '#cfe';
      g.fillText(touch ? 'Tap Done / Quit to leave' : 'Esc / E to leave', cv.width / 2, 312); g.textAlign = 'start';
    }
  }
  function onKey(e) {
    e.stopImmediatePropagation();
    if (e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); close(); return; }
    if (done || ball.rolling) return;
    if (e.code === 'Space') { e.preventDefault(); pressBowl(); }
  }
  window.addEventListener('keydown', onKey, true);

  bowlBtn = makeTouchBtn('🎳 BOWL', {
    big: true,
    accent: '#f2c12e',
    color: '#1d2738',
    onPress: () => pressBowl(),
  });
  ui.controls.appendChild(bowlBtn);
  ui.controls.appendChild(makeTouchBtn('✕ Quit', {
    accent: 'rgba(160,40,40,0.9)',
    onPress: () => close(),
  }));
  // tap the lane to bowl too (iPad friendly)
  const unbindSwipe = bindSwipe(cv, () => {}, () => pressBowl());

  let raf = 0, last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!done) {
      if (!ball.rolling && !charging) { aim += aimDir * dt * 0.9; if (Math.abs(aim) > 0.5) aimDir *= -1; }
      if (charging) { power += powerDir * dt * 1.1; if (power > 1) { power = 1; powerDir = -1; } if (power < 0) { power = 0; powerDir = 1; } }
      physics(dt);
    }
    draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  function close() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    unbindSwipe();
    ui.destroy();
    onClose();
  }
  return { close };
}
