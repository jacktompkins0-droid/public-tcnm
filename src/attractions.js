// attractions.js — destination attractions around the TCNM Railway world:
// old mine, salt factory, car factory, F-1 raceway, Six Flags park,
// gold mine and Austin city. Chunky low-poly, merged geometry, cheap updates.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp, wrap } from './util.js';
import { TrackTable, buildTrackMeshes } from './track.js';
import { SITES } from './route.js';
import { heightAt, addWalkable, addInterior, addBlocker } from './world.js';
import { wedgeGeo, taperBoxGeo } from './shapes.js';
import { buildTower, buildBlock } from './gfx/city.js';
import { broadleafGeometry, TREE_MAT, tintInstances } from './gfx/trees.js';
import { makeWaterMaterial } from './gfx/water.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 9) => new THREE.ConeGeometry(r, h, seg);
const ROCK = (r) => new THREE.DodecahedronGeometry(r, 0);

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _t = new THREE.Vector3();

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// shared glowing materials (emissive ignores the merged vertex colors — fine)
const LAMP_MAT = new THREE.MeshLambertMaterial({ color: 0xffc36b, emissive: 0xff9a2e, emissiveIntensity: 0.85, flatShading: true });
const GOLD_MAT = new THREE.MeshLambertMaterial({ color: 0xffd700, emissive: 0x8a6d00, emissiveIntensity: 0.9, flatShading: true });

function glowMesh(parts, mat) {
  return new THREE.Mesh(mergeParts(parts), mat);
}

// point-to-segment distance in the XZ plane
function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// little mine ore cart prop (bin + frame + 4 wheels + load), yawed by ry
function oreCartParts(parts, x, y, z, ry, binColor, oreColor) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (lx, ly, lz, geo, color, rz) => parts.push({
    geo, color, x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, ry, rz: rz || 0,
  });
  P(0, 0.95, 0, B(1.5, 0.9, 2.2), binColor);
  P(0, 1.45, 0, B(1.3, 0.35, 2.0), oreColor);
  P(0, 0.42, 0, B(1.1, 0.2, 2.3), 0x33302c);
  for (const dz of [-0.7, 0.7]) for (const dx of [-0.8, 0.8]) {
    P(dx, 0.3, dz, CYL(0.3, 0.18, 8), 0x222226, Math.PI / 2);
  }
}

const UNLOCK_ZONES = [
  { id: 'tesla', x: 1480, z: 420, r: 70, defId: 'tesla', toast: 'You found the Car Factory — Tesla Car Train unlocked!' },
  { id: 'carnival', x: 650, z: 480, r: 85, defId: 'carnival', toast: 'Welcome to Six Flags — Carnival Train unlocked!' },
];

export function buildAttractions(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const updaters = [];
  buildOldMine(group);
  buildSaltFactory(group);
  buildCarFactory(group);
  updaters.push(buildRaceway(group));
  const sixFlags = buildSixFlags(group);
  updaters.push(sixFlags.update);
  buildGoldMine(group);
  buildAustinCity(group);
  return {
    update(dt) {
      const d = Math.min(dt, 0.1);
      for (const u of updaters) u(d);
    },
    unlockZones: UNLOCK_ZONES,
    rides: sixFlags.rides,
  };
}

// =============================== OLD MINE ==================================
// timber portal against the mountainside at the end of the Old Mine Spur,
// with a dark walk-in rock room, supports and warm lanterns.
function buildOldMine(group) {
  const cx = -975, cz = -530, yaw = 0.6, floorY = 22.6;
  addInterior(cx, cz, yaw, 9, 7, floorY);

  // room group: local +Z points southeast out of the hill (matches the yaw)
  const room = new THREE.Group();
  room.position.set(cx, 0, cz);
  room.rotation.y = yaw;
  group.add(room);

  const ROCKC = 0x4a4038;
  const TIMBER = 0x6b4a2c;
  const shell = [
    { geo: B(20, 0.6, 16), color: 0x3d352c, y: floorY - 0.3 },            // floor
    { geo: B(1.6, 7.2, 16), color: ROCKC, x: -9.6, y: floorY + 3.1 },     // left wall
    { geo: B(1.6, 7.2, 16), color: ROCKC, x: 9.6, y: floorY + 3.1 },      // right wall
    { geo: B(21, 7.2, 1.6), color: ROCKC, y: floorY + 3.1, z: -7.6 },     // back wall
    { geo: B(22, 1.4, 18), color: 0x37302a, y: floorY + 5.6 },            // ceiling slab
    // mouth cheeks narrow the opening
    { geo: B(5.2, 6.4, 1.6), color: ROCKC, x: -6.4, y: floorY + 2.9, z: 7.4 },
    { geo: B(5.2, 6.4, 1.6), color: ROCKC, x: 6.4, y: floorY + 2.9, z: 7.4 },
  ];
  // wooden support frames inside
  for (const z of [-4, 0, 4]) {
    shell.push({ geo: B(0.5, 4.4, 0.5), color: TIMBER, x: -3.4, y: floorY + 2.2, z });
    shell.push({ geo: B(0.5, 4.4, 0.5), color: TIMBER, x: 3.4, y: floorY + 2.2, z });
    shell.push({ geo: B(7.6, 0.55, 0.6), color: TIMBER, y: floorY + 4.5, z });
  }
  // timber portal frame at the mouth (faces southeast)
  shell.push({ geo: B(0.85, 5.4, 0.85), color: 0x5b3e24, x: -3.6, y: floorY + 2.7, z: 8.2 });
  shell.push({ geo: B(0.85, 5.4, 0.85), color: 0x5b3e24, x: 3.6, y: floorY + 2.7, z: 8.2 });
  shell.push({ geo: B(8.8, 1.0, 1.0), color: 0x5b3e24, y: floorY + 5.5, z: 8.2 });
  // striped warning boards on the lintel
  for (let i = 0; i < 6; i++) {
    shell.push({ geo: B(1.32, 0.55, 0.2), color: i % 2 ? 0x222222 : 0xf2c12e, x: -3.3 + i * 1.32, y: floorY + 5.5, z: 8.85 });
  }
  // a rocky mound over the portal so it melts into the hillside
  shell.push({ geo: ROCK(4.2), color: 0x55493e, x: -5.5, y: floorY + 6.2, z: 7.6 });
  shell.push({ geo: ROCK(4.8), color: 0x4e433a, x: 4.8, y: floorY + 6.6, z: 7.2 });
  shell.push({ geo: ROCK(3.6), color: 0x55493e, y: floorY + 7.4, z: 7.8 });
  room.add(staticMesh(shell));

  // lantern posts flanking the entrance
  const postParts = [];
  for (const lx of [-5.4, 5.4]) {
    postParts.push({ geo: B(0.28, 3.2, 0.28), color: 0x4a3526, x: lx, y: floorY + 1.6, z: 9.6 });
    postParts.push({ geo: B(0.7, 0.18, 0.7), color: 0x33302c, x: lx, y: floorY + 3.3, z: 9.6 });
  }
  room.add(staticMesh(postParts));

  // warm glowing lamps: two outside on the posts, three inside on the frames
  const lampParts = [];
  for (const lx of [-5.4, 5.4]) lampParts.push({ geo: B(0.4, 0.5, 0.4), color: 0xffc36b, x: lx, y: floorY + 3.05, z: 9.6 });
  for (const z of [-4, 0, 4]) lampParts.push({ geo: B(0.36, 0.46, 0.36), color: 0xffc36b, x: 3.0, y: floorY + 4.1, z });
  room.add(glowMesh(lampParts, LAMP_MAT));

  // two ore carts: one inside, one parked out on the bench (the bench ground
  // near the spur is carved to ~railhead-0.7, so the outside cart sits lower)
  const cartParts = [];
  oreCartParts(cartParts, -5.5, floorY, 3.0, 0.3, 0x5a5a60, 0x4a4038);
  oreCartParts(cartParts, 5.8, floorY - 0.3, 11.5, -0.7, 0x6b4a2c, 0x4a4038);
  room.add(staticMesh(cartParts));
}

// =============================== SALT FACTORY ==============================
// white salt flat with a mill, two silos, salt piles, conveyor and dump truck.
function buildSaltFactory(group) {
  const Y = 5.5;

  // the salt flat: a wide white ground disc
  const flat = new THREE.Mesh(CYL(85, 0.3, 40), new THREE.MeshLambertMaterial({ color: 0xf4f4ee, flatShading: true }));
  flat.position.set(430, Y + 0.05, 470);
  flat.receiveShadow = true;
  group.add(flat);

  const WHITE = 0xe8e8e2, GRAY = 0x9aa0a6, DGRAY = 0x5d6266;
  const parts = [
    // mill building (west of the spur)
    { geo: B(24, 9, 14), color: WHITE, x: 390, y: Y + 4.5, z: 462 },
    { geo: B(24.6, 1.6, 14.6), color: GRAY, x: 390, y: Y + 9.4, z: 462 },
    { geo: B(6, 4.4, 0.5), color: DGRAY, x: 390, y: Y + 2.2, z: 469.2 },         // big door
    { geo: B(20, 1.4, 0.4), color: 0xbcd6e4, x: 390, y: Y + 6.8, z: 469.25 },    // window strip
    { geo: CYL(0.55, 6, 8), color: GRAY, x: 381, y: Y + 11.5, z: 457 },          // exhaust stack
    // two silos south of the mill
    { geo: CYL(3.6, 13, 12), color: WHITE, x: 384, y: Y + 6.7, z: 482 },
    { geo: CONE(3.7, 2.6, 12), color: GRAY, x: 384, y: Y + 14.6, z: 482 },
    { geo: CYL(3.6, 13, 12), color: WHITE, x: 393, y: Y + 6.7, z: 487 },
    { geo: CONE(3.7, 2.6, 12), color: GRAY, x: 393, y: Y + 14.6, z: 487 },
    // conveyor gantry rising west toward the silo tops
    { geo: B(30, 0.6, 2.2), color: DGRAY, x: 408, y: Y + 6.4, z: 487, rz: -0.332 },
    { geo: B(0.5, 8.6, 0.5), color: DGRAY, x: 400, y: Y + 4.3, z: 486 },
    { geo: B(0.5, 8.6, 0.5), color: DGRAY, x: 400, y: Y + 4.3, z: 488 },
    { geo: B(0.5, 4.4, 0.5), color: DGRAY, x: 412, y: Y + 2.2, z: 486 },
    { geo: B(0.5, 4.4, 0.5), color: DGRAY, x: 412, y: Y + 2.2, z: 488 },
    // three white salt piles east of the spur, near the loading end
    { geo: CONE(8, 6.5, 10), color: 0xfafaf7, x: 445, y: Y + 3.2, z: 470 },
    { geo: CONE(6, 5, 10), color: 0xf2f2ea, x: 455, y: Y + 2.5, z: 455 },
    { geo: CONE(5.2, 4.2, 9), color: 0xfafaf7, x: 440, y: Y + 2.1, z: 492 },
    // dump truck parked by the piles (faces -x, wheels roll along x)
    { geo: B(2.6, 2.0, 2.2), color: 0xf2a13b, x: 444, y: Y + 2.0, z: 482 },      // cab
    { geo: B(0.4, 0.9, 1.8), color: 0x27303c, x: 442.75, y: Y + 2.5, z: 482 },   // windshield
    { geo: B(4.6, 1.7, 2.6), color: 0x8d939c, x: 448.2, y: Y + 2.35, z: 482 },   // dump bed
    { geo: B(3.8, 0.7, 1.9), color: 0xfafaf7, x: 448.2, y: Y + 3.4, z: 482 },    // salt load
    { geo: B(7.4, 0.5, 1.8), color: 0x33363a, x: 446.4, y: Y + 1.0, z: 482 },    // frame
  ];
  for (const dx of [444, 447.2, 449.4]) for (const dz of [-1.25, 1.25]) {
    parts.push({ geo: CYL(0.55, 0.42, 10), color: 0x1a1a1d, x: dx, y: Y + 0.55, z: 482 + dz, rx: Math.PI / 2 });
  }
  group.add(staticMesh(parts));

  // solid: the mill, both silos and the salt piles
  addBlocker(390, 462, 0, 12.2, 7.2, Y + 11);
  addBlocker(384, 482, 0, 3.8, 3.8, Y + 16);
  addBlocker(393, 487, 0, 3.8, 3.8, Y + 16);
  addBlocker(445, 470, 0, 5.5, 5.5, Y + 6);
  addBlocker(455, 455, 0, 4.2, 4.2, Y + 5);
  addBlocker(440, 492, 0, 3.6, 3.6, Y + 4);
}

// =============================== CAR FACTORY ================================
// long modern electric-car plant with sawtooth roof, red emblem and a lot
// full of shiny little cars waiting for the car train.
function buildCarFactory(group) {
  const Y = 2.4, FX = 1472, FZ = 402; // building center (clear of the rail spur)
  const parts = [
    // foundation skirt — the rail-spur corridor carves the ground ~0.7 below
    // the pad near the east wall, so everything here reaches well below grade
    { geo: B(56, 2.6, 24), color: 0xb6bcc1, x: FX, y: Y - 1.3, z: FZ },
    { geo: B(56, 9, 24), color: 0xeceff1, x: FX, y: Y + 4.5, z: FZ },            // main hall
    { geo: B(56.4, 2.2, 24.4), color: 0x27303c, x: FX, y: Y + 5.4, z: FZ },      // dark glass band
    { geo: B(8, 5, 0.5), color: 0x37404a, x: FX - 14, y: Y + 2.5, z: FZ + 12.1 },// roll-up door
    { geo: B(8, 5, 0.5), color: 0x37404a, x: FX + 14, y: Y + 2.5, z: FZ + 12.1 },
    // red wall emblem: red box + white circle
    { geo: B(7, 2.8, 0.4), color: 0xd0021b, x: FX, y: Y + 7.0, z: FZ + 12.15 },
    { geo: CYL(1.05, 0.5, 16), color: 0xf4f4f4, x: FX, y: Y + 7.0, z: FZ + 12.3, rx: Math.PI / 2 },
  ];
  // sawtooth roof: six teeth, slanted panel + north-facing glass each
  for (let i = 0; i < 6; i++) {
    const tx = FX - 28 + i * 9.33 + 4.67;
    parts.push({ geo: B(9.8, 0.35, 24.6), color: 0xd5dade, x: tx, y: Y + 10.5, z: FZ, rz: 0.3 });
    parts.push({ geo: B(0.4, 3.0, 24.0), color: 0x9fd8f0, x: tx + 4.6, y: Y + 10.4, z: FZ });
  }
  // parking lot south of the hall — a deep slab whose TOP sits at Y, so the
  // parked cars (wheel bottoms at Y) rest flush and the east edge doesn't
  // float over the carved spur corridor
  parts.push({ geo: B(54, 1.3, 26), color: 0x4a4e54, x: FX, y: Y - 0.65, z: FZ + 31 });
  // ~14 parked little electric cars in two rows
  const CAR_COLS = [0xd0021b, 0xf4f4f4, 0x2d6dbb, 0xc9cdd4];
  let ci = 0;
  for (const rz of [FZ + 26, FZ + 36]) {
    for (let i = 0; i < 7; i++) {
      carParts(parts, FX - 21 + i * 7, Y, rz, CAR_COLS[ci++ % 4]);
    }
  }
  // two delivery trucks staged along the east wall, by the rail spur —
  // on a concrete apron (top at Y) because the ground dips toward the spur
  parts.push({ geo: B(7, 1.3, 32), color: 0x4a4e54, x: FX + 33, y: Y - 0.65, z: FZ + 8 });
  for (const tz of [FZ + 2, FZ + 14]) {
    parts.push({ geo: B(2.4, 2.4, 3.2), color: 0xd0021b, x: FX + 33, y: Y + 1.7, z: tz - 4.6 });   // cab
    parts.push({ geo: B(2.44, 0.8, 0.4), color: 0x27303c, x: FX + 33, y: Y + 2.3, z: tz - 3.1 });  // windshield
    parts.push({ geo: B(2.5, 3.0, 7.6), color: 0xf4f4f4, x: FX + 33, y: Y + 2.3, z: tz + 1.4 });   // box trailer
    parts.push({ geo: B(2.54, 0.5, 7.62), color: 0xd0021b, x: FX + 33, y: Y + 2.3, z: tz + 1.4 }); // red stripe
    for (const dz of [-4.4, 0.6, 3.4]) for (const dx of [-1.15, 1.15]) {
      parts.push({ geo: CYL(0.45, 0.4, 10), color: 0x1a1a1d, x: FX + 33 + dx, y: Y + 0.45, z: tz + dz, rz: Math.PI / 2 });
    }
  }
  group.add(staticMesh(parts));

  // the factory hall is solid
  addBlocker(FX, FZ, 0, 28.4, 12.4, Y + 10);
}

// smooth Tesla-style electric: tapered body, glass canopy, LED bars, disc wheels
function carParts(parts, x, y, z, color) {
  parts.push({ geo: B(1.85, 0.14, 3.9), color: 0x1a1b1f, x, y: y + 0.28, z });                 // skirt
  parts.push({ geo: taperBoxGeo(1.88, 3.2, 1.72, 3.0, 0.48), color, x, y: y + 0.62, z: z - 0.05 });
  parts.push({ geo: wedgeGeo(1.82, 0.38, 0.72), color, x, y: y + 0.58, z: z + 1.75 });         // smooth nose
  parts.push({ geo: taperBoxGeo(1.55, 1.9, 1.4, 1.7, 0.42), color: 0x12161c, x, y: y + 1.08, z: z - 0.15 }); // canopy
  parts.push({ geo: B(1.4, 0.05, 1.75), color: 0x12161c, x, y: y + 1.32, z: z - 0.15 });      // glass roof
  parts.push({ geo: B(1.65, 0.05, 0.08), color: 0xf5f7ff, x, y: y + 0.58, z: z + 2.05 });     // LED bar
  parts.push({ geo: B(1.6, 0.06, 0.08), color: 0xff2433, x, y: y + 0.72, z: z - 2.0 });       // tail bar
  parts.push({ geo: B(1.9, 0.03, 3.5), color: 0xe82127, x, y: y + 0.42, z });                 // red accent
  for (const dz of [-1.2, 1.2]) for (const dx of [-0.85, 0.85]) {
    parts.push({ geo: CYL(0.34, 0.22, 10), color: 0x121214, x: x + dx, y: y + 0.34, z: z + dz, rz: Math.PI / 2 });
    parts.push({ geo: CYL(0.24, 0.12, 10), color: 0x2a2c32, x: x + dx, y: y + 0.34, z: z + dz, rz: Math.PI / 2 });
  }
}

// =============================== F-1 RACEWAY ===============================
// extruded asphalt strip following a track-like curve (top + side skirts)
function loopRibbonGeo(track, halfW, yOff, depth, step) {
  const n = Math.max(8, Math.round(track.L / step));
  const verts = new Float32Array((n + 1) * 4 * 3);
  for (let i = 0; i <= n; i++) {
    const s = (i / n) * track.L;
    track.posAt(s, _a);
    track.tanAt(s, _t);
    let rx = _t.z, rz = -_t.x;
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const yT = _a.y + yOff, yB = yT - depth;
    const o = i * 12;
    verts[o] = _a.x - rx * halfW; verts[o + 1] = yT; verts[o + 2] = _a.z - rz * halfW;
    verts[o + 3] = _a.x + rx * halfW; verts[o + 4] = yT; verts[o + 5] = _a.z + rz * halfW;
    verts[o + 6] = _a.x - rx * halfW; verts[o + 7] = yB; verts[o + 8] = _a.z - rz * halfW;
    verts[o + 9] = _a.x + rx * halfW; verts[o + 10] = yB; verts[o + 11] = _a.z + rz * halfW;
  }
  const idx = [];
  for (let i = 0; i < n; i++) {
    const a = i * 4, b = (i + 1) * 4;
    // wound so the top faces UP and the skirts face outward (FrontSide material,
    // same orientation as roads.js — NOT the track.js order, which faces down)
    idx.push(a, b, a + 1, a + 1, b, b + 1);             // top
    idx.push(a, a + 2, b, b, a + 2, b + 2);             // left skirt
    idx.push(a + 3, a + 1, b + 3, b + 3, a + 1, b + 1); // right skirt
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function raceCarMesh(color) {
  const parts = [
    { geo: B(1.5, 0.42, 4.2), color, y: 0.55 },                    // low wedge body
    { geo: B(0.9, 0.32, 1.6), color, y: 0.5, z: 2.7 },             // nose
    { geo: B(2.4, 0.14, 0.9), color, y: 0.45, z: 3.3 },            // front wing
    { geo: B(0.8, 0.5, 1.4), color: 0x1d232b, y: 0.95, z: -0.2 },  // cockpit
    { geo: B(0.9, 0.55, 1.1), color, y: 0.95, z: -1.3 },           // engine cover
    { geo: B(0.18, 0.55, 0.5), color, y: 1.3, z: -2.0 },           // wing post
    { geo: B(2.2, 0.16, 0.8), color: 0x222226, y: 1.62, z: -2.1 }, // rear wing
  ];
  for (const dz of [1.45, -1.45]) for (const dx of [-0.95, 0.95]) {
    parts.push({ geo: CYL(0.42, 0.42, 10), color: 0x111114, x: dx, y: 0.42, z: dz, rz: Math.PI / 2 });
  }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}


// The big Circuit of the Americas moved east of Arkansas (press G).
// This used to be a tiny oval that crossed itself. Leave the spur clear.
function buildRaceway() {
  return function () {};
}
// =============================== SIX FLAGS =================================
const FLAG_COLS = [0xd0021b, 0xf2c12e, 0x1d6fe0, 0x1faa59, 0xf07818, 0x9b59b6];

function buildSixFlags(group) {
  const Y = 4;

  // entrance arch with six colorful flags (near the Six Flags spur end);
  // the posts run extra-deep — the spur corridor carves the ground here
  const arch = [];
  for (const dx of [-6, 6]) arch.push({ geo: B(1.2, 9.5, 1.2), color: 0xc0392b, x: 662 + dx, y: Y + 2.75, z: 450 });
  arch.push({ geo: B(14.5, 1.8, 1.4), color: 0xf2c12e, x: 662, y: Y + 8.1, z: 450 });
  for (let i = 0; i < 6; i++) {
    const fx = 657 + i * 2;
    arch.push({ geo: B(0.12, 2.2, 0.12), color: 0xe8e8e2, x: fx, y: Y + 10.1, z: 450 });
    arch.push({ geo: B(1.0, 0.7, 0.1), color: FLAG_COLS[i], x: fx + 0.56, y: Y + 10.8, z: 450 });
  }
  group.add(staticMesh(arch));

  // --- FERRIS WHEEL (radius 13) --------------------------------------------
  const fw = new THREE.Group();
  fw.position.set(612, Y, 478);
  group.add(fw);
  const hubY = 15.5;
  const base = [{ geo: B(7.0, 0.8, 5.0), color: 0x8d939c, y: 0.4 }];
  for (const dz of [-1.5, 1.5]) for (const side of [-1, 1]) {
    base.push({ geo: B(0.7, 16.2, 0.7), color: 0xc9cdd4, x: side * 2.3, y: hubY / 2, z: dz, rz: side * 0.288 });
  }
  base.push({ geo: CYL(0.45, 4.4, 8), color: 0x6e7480, y: hubY, rx: Math.PI / 2 }); // axle
  fw.add(staticMesh(base));

  const wheel = new THREE.Group();
  wheel.position.y = hubY;
  fw.add(wheel);
  const wparts = [
    { geo: new THREE.TorusGeometry(13, 0.38, 6, 26), color: 0xf2c12e }, // rim
    { geo: CYL(0.8, 1.7, 10), color: 0xd0021b, rx: Math.PI / 2 },       // hub
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    wparts.push({ geo: B(0.32, 12.6, 0.32), color: 0xc9cdd4, x: -Math.sin(a) * 6.3, y: Math.cos(a) * 6.3, rz: a });
  }
  wheel.add(staticMesh(wparts));

  const gondolas = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gd = new THREE.Group();
    gd.position.set(Math.cos(a) * 13, Math.sin(a) * 13, 0);
    gd.add(staticMesh([
      { geo: B(0.16, 1.0, 0.16), color: 0x55555c, y: -0.5 },
      { geo: B(1.7, 1.2, 1.3), color: FLAG_COLS[i % 6], y: -1.6 },
      { geo: B(1.9, 0.25, 1.5), color: 0xf4f4f4, y: -0.95 },
    ]));
    wheel.add(gd);
    gondolas.push(gd);
  }

  // --- CAROUSEL --------------------------------------------------------------
  const carou = new THREE.Group();
  carou.position.set(700, Y, 478);
  group.add(carou);
  carou.add(staticMesh([
    { geo: CYL(7.2, 0.5, 14), color: 0xe0c068, y: 0.25 },
    { geo: CYL(0.5, 5.4, 8), color: 0xd0021b, y: 3.1 },
  ]));
  const spin = new THREE.Group();
  spin.position.y = 0.5;
  carou.add(spin);
  const sp = [{ geo: CONE(7.6, 3.2, 12), color: 0xd0021b, y: 6.3 }];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    sp.push({ geo: B(3.2, 0.25, 1.2), color: 0xf4f4f4, x: Math.cos(a) * 3.65, y: 6.4, z: Math.sin(a) * 3.65, ry: -a, rz: -0.4 });
  }
  spin.add(staticMesh(sp));
  const horses = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const h = new THREE.Group();
    h.position.set(Math.cos(a) * 4.8, 1.5, Math.sin(a) * 4.8);
    h.rotation.y = Math.PI - a; // face along the direction of spin (+y rotation)
    h.add(staticMesh([
      { geo: B(0.12, 3.6, 0.12), color: 0xb9982f, y: 0.6 },
      { geo: B(0.55, 0.8, 1.6), color: FLAG_COLS[i % 6], y: 0.3 },
      { geo: B(0.4, 0.7, 0.45), color: FLAG_COLS[i % 6], y: 0.95, z: 0.75 },
    ]));
    spin.add(h);
    horses.push({ g: h, base: 1.5, ph: i * 1.05 });
  }

  // --- ROLLER COASTER: closed loop with hills, gravity-driven train ----------
  const cPts = [
    [658, 4.6, 520], [661, 7.4, 504], [674, 11.2, 497], [691, 14.0, 497],
    [706, 11.0, 500], [719, 7.2, 505], [735, 4.7, 511], [742, 6.8, 525],
    [735, 9.8, 538], [717, 12.2, 543], [696, 8.2, 544], [672, 4.6, 538],
  ];
  const ct = new TrackTable(cPts, 2048);
  group.add(buildTrackMeshes(ct, { closed: true }));
  // support posts where the track flies high
  const posts = [];
  const pn = Math.floor(ct.L / 9);
  for (let i = 0; i < pn; i++) {
    ct.posAt(i * 9, _a);
    const g0 = heightAt(_a.x, _a.z);
    const ph = _a.y - 0.4 - g0;
    if (ph < 1.6) continue;
    posts.push({ geo: B(0.45, ph, 0.45), color: 0xa8463a, x: _a.x, y: g0 + ph / 2, z: _a.z });
  }
  group.add(staticMesh(posts));

  const trainCars = [];
  for (let i = 0; i < 4; i++) {
    const cg = new THREE.Group();
    cg.add(staticMesh([
      { geo: B(1.7, 0.7, 2.6), color: FLAG_COLS[i % 6], y: 0.45 },
      { geo: B(1.3, 0.35, 2.1), color: 0x1d232b, y: 0.75 },                       // open cockpit
      { geo: B(1.74, 0.5, 0.5), color: FLAG_COLS[(i + 1) % 6], y: 0.7, z: 1.2 },  // nose hump
    ]));
    group.add(cg);
    trainCars.push(cg);
  }
  const coaster = { s: 8, v: 12 };

  // --- food stands with striped awnings --------------------------------------
  for (const [fx, fz, c1] of [[645, 505, 0xd0021b], [688, 470, 0x1d6fe0]]) {
    const fs = [
      { geo: B(3.4, 2.6, 3.0), color: 0xf0e6c8, x: fx, y: Y + 1.3, z: fz },
      { geo: B(4.0, 0.3, 3.6), color: c1, x: fx, y: Y + 2.9, z: fz },
      { geo: B(3.0, 0.8, 0.2), color: 0x27303c, x: fx, y: Y + 1.7, z: fz + 1.52 },
    ];
    for (let i = 0; i < 5; i++) {
      fs.push({ geo: B(0.72, 0.6, 0.34), color: i % 2 ? 0xf4f4f4 : c1, x: fx - 1.44 + i * 0.72, y: Y + 2.45, z: fz + 1.7, rx: 0.5 });
    }
    group.add(staticMesh(fs));
  }

  // --- bobbing balloons on poles ----------------------------------------------
  const balloons = [];
  const bMats = FLAG_COLS.slice(0, 4).map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, flatShading: true }));
  const bSpots = [[652, 462], [630, 492], [668, 478], [688, 462], [714, 492], [648, 522], [602, 460], [624, 462]];
  const poleParts = [];
  bSpots.forEach(([bx, bz], i) => {
    // poles reach 1.2m below grade — some spots sit on the carved spur corridor
    poleParts.push({ geo: B(0.14, 4.6, 0.14), color: 0x8d939c, x: bx, y: Y + 1.1, z: bz });
    const bm = new THREE.Mesh(ROCK(0.65), bMats[i % 4]);
    bm.position.set(bx, Y + 3.9, bz);
    group.add(bm);
    balloons.push({ m: bm, base: Y + 3.9, ph: i * 0.9 });
  });
  group.add(staticMesh(poleParts));

  // the rideable attractions — boardable from the ground (main.js drives the
  // boarding; the player parents to one of these moving mounts and rides along)
  const rides = [
    { name: 'Ferris Wheel', emoji: '🎡', board: { x: 612, z: 492 }, mounts: gondolas, seat: { x: 0, y: -1.95, z: 0 }, camDist: 22 },
    { name: 'Carousel', emoji: '🎠', board: { x: 700, z: 489 }, mounts: horses.map((h) => h.g), seat: { x: 0, y: 0.8, z: 0 }, camDist: 13 },
    { name: 'Roller Coaster', emoji: '🎢', board: { x: 660, z: 527 }, mounts: trainCars, seat: { x: 0, y: 0.5, z: -0.15 }, camDist: 14 },
  ];

  let t = 0;
  function update(dt) {
    t += dt;
    // ferris wheel turns; gondolas counter-rotate to hang upright
    wheel.rotation.z += 0.15 * dt;
    for (const gd of gondolas) gd.rotation.z = -wheel.rotation.z;
    // carousel spins, horses bob
    spin.rotation.y += 0.55 * dt;
    for (const h of horses) h.g.position.y = h.base + Math.sin(spin.rotation.y * 3 + h.ph) * 0.3;
    // gravity coaster: slows uphill, dives downhill
    ct.tanAt(coaster.s, _t);
    coaster.v = clamp(coaster.v - 9.8 * _t.y * dt, 6, 24);
    coaster.s = wrap(coaster.s + coaster.v * dt, ct.L);
    for (let i = 0; i < trainCars.length; i++) {
      const s = wrap(coaster.s - i * 3.0, ct.L);
      ct.posAt(s, _a);
      ct.posAt(wrap(s + 2.0, ct.L), _b); // two-point sampling
      const cg = trainCars[i];
      cg.position.set(_a.x, _a.y + 0.15, _a.z);
      cg.lookAt(_b.x, _b.y + 0.15, _b.z);
    }
    for (const bl of balloons) bl.m.position.y = bl.base + Math.sin(t * 1.6 + bl.ph) * 0.35;
  }
  return { update, rides };
}

// =============================== GOLD MINE =================================
// stone portal on the hill at (-700, 430), then a stepped walk-in tunnel
// descending south to a glittering gold room at y -2.
function buildGoldMine(group) {
  const X = -700;
  addInterior(X, 445, 0, 5, 9, 5.5);
  addInterior(X, 462, 0, 5, 9, 1.5);
  addInterior(X, 480, 0, 6, 12, -2.0);

  const parts = [];

  // walkable step flights between the levels, with matching visible boxes
  function flight(z0, yTop, yBot) {
    const n = Math.max(1, Math.ceil((yTop - yBot) / 1.1));
    for (let i = 1; i <= n; i++) {
      const sy = yTop - ((yTop - yBot) * i) / n;
      const sz = z0 + i * 2;
      addWalkable(X, sz, 0, 2.2, 1.2, sy);
      parts.push({ geo: B(4.4, 1.5, 2.4), color: 0x6e5a40, x: X, y: sy - 0.75, z: sz });
    }
  }
  flight(434, 8, 5.5);   // hilltop portal -> level 1
  flight(452, 5.5, 1.5); // level 1 -> level 2
  flight(466, 1.5, -2);  // level 2 -> gold room

  // tunnel shells: dark brown walls, floor slabs and ceilings stepping down
  const ROCKC = 0x4a3a2c;
  const segs = [
    { z0: 433, z1: 454, floor: 5.5, hw: 5, ceil: 5.4 },
    { z0: 454, z1: 470, floor: 1.5, hw: 5, ceil: 6.4 },
    { z0: 470, z1: 493, floor: -2, hw: 6.2, ceil: 6.6 },
  ];
  for (const sg of segs) {
    const len = sg.z1 - sg.z0, zc = (sg.z0 + sg.z1) / 2;
    parts.push({ geo: B(1.6, 7.8, len), color: ROCKC, x: X - sg.hw - 0.8, y: sg.floor + 1.9, z: zc });
    parts.push({ geo: B(1.6, 7.8, len), color: ROCKC, x: X + sg.hw + 0.8, y: sg.floor + 1.9, z: zc });
    parts.push({ geo: B(sg.hw * 2 + 4.8, 1.4, len), color: 0x3b2e22, x: X, y: sg.floor + sg.ceil, z: zc });
    parts.push({ geo: B(sg.hw * 2 + 3.2, 0.5, len), color: 0x53432f, x: X, y: sg.floor - 0.25, z: zc });
  }
  // back wall of the gold room
  parts.push({ geo: B(16, 11, 1.6), color: ROCKC, x: X, y: 3.0, z: 493 });

  // timber support frames on the landings (clear of the step flights)
  for (const [fz, fl] of [[444, 5.5], [450, 5.5], [462, 1.5], [478, -2], [486, -2]]) {
    parts.push({ geo: B(0.5, 4.6, 0.5), color: 0x6b4a2c, x: X - 4.2, y: fl + 2.3, z: fz });
    parts.push({ geo: B(0.5, 4.6, 0.5), color: 0x6b4a2c, x: X + 4.2, y: fl + 2.3, z: fz });
    parts.push({ geo: B(9.2, 0.5, 0.6), color: 0x6b4a2c, x: X, y: fl + 4.8, z: fz });
  }

  // stone portal with golden trim, facing south over the steps
  parts.push({ geo: B(2.0, 6.5, 2.0), color: 0x8a8a85, x: X - 4.6, y: 9.2, z: 432 });
  parts.push({ geo: B(2.0, 6.5, 2.0), color: 0x8a8a85, x: X + 4.6, y: 9.2, z: 432 });
  parts.push({ geo: B(11.4, 1.6, 2.2), color: 0x8a8a85, x: X, y: 12.4, z: 432 });
  parts.push({ geo: B(11.8, 0.5, 2.3), color: 0xd4af37, x: X, y: 13.4, z: 432 });   // gold cap
  parts.push({ geo: B(0.5, 6.5, 2.3), color: 0xd4af37, x: X - 5.85, y: 9.2, z: 432 });
  parts.push({ geo: B(0.5, 6.5, 2.3), color: 0xd4af37, x: X + 5.85, y: 9.2, z: 432 });
  parts.push({ geo: ROCK(3.4), color: 0x7d7d78, x: X - 6.5, y: 12.6, z: 431 });
  parts.push({ geo: ROCK(3.8), color: 0x85857f, x: X + 6.2, y: 13.0, z: 431.5 });

  // gold ore pile in the bottom room + a parked ore cart
  parts.push({ geo: CONE(2.6, 2.2, 9), color: 0x8a6d3a, x: X + 3.4, y: -0.9, z: 487 });
  oreCartParts(parts, X - 3.6, -2, 484, 0.4, 0x5a5a60, 0xc9a227);
  group.add(staticMesh(parts));

  // glittering gold nugget clusters (emissive)
  const rng = mulberry32(777001);
  const nuggets = [];
  const clusters = [[X - 4.2, -1.6, 488], [X + 2.2, -1.5, 478], [X - 1.5, -1.7, 490], [X + 3.4, 0.4, 487]];
  for (const [nx, ny, nz] of clusters) {
    for (let i = 0; i < 4; i++) {
      nuggets.push({ geo: ROCK(0.28 + rng() * 0.3), color: 0xffd700, x: nx + (rng() - 0.5) * 1.6, y: ny + rng() * 0.5, z: nz + (rng() - 0.5) * 1.6 });
    }
  }
  // a few nuggets embedded in the walls
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    nuggets.push({ geo: ROCK(0.3), color: 0xffd700, x: X + side * 5.9, y: -1 + rng() * 2.5, z: 474 + rng() * 16 });
  }
  group.add(glowMesh(nuggets, GOLD_MAT));

  // warm lanterns down the tunnel and in the gold room
  const lamps = [];
  for (const [fz, fl] of [[444, 5.5], [462, 1.5], [478, -2], [486, -2]]) {
    lamps.push({ geo: B(0.36, 0.46, 0.36), color: 0xffc36b, x: X + 3.6, y: fl + 4.3, z: fz });
    lamps.push({ geo: B(0.36, 0.46, 0.36), color: 0xffc36b, x: X - 3.6, y: fl + 4.3, z: fz });
  }
  group.add(glowMesh(lamps, LAMP_MAT));
}

// =============================== AUSTIN CITY ===============================
// ~35 buildings: a downtown of towers near the terminal plus low blocks,
// street trees and a pond park — all kept clear of roads, rails and subway.
function buildAustinCity(group) {
  const G = SITES.austin.ground;
  const parts = [];
  const placed = [];
  const edges = [
    [1430, 440, 2070, 440], [2070, 440, 2070, 710],
    [2070, 710, 1430, 710], [1430, 710, 1430, 440],
  ];
  const spurSegs = [
    [1528, 300, 1515, 420], [1515, 420, 1600, 520], [1600, 520, 1750, 562],
    // the spur's return leg loops around the east side of town back to the main
    [1750, 562, 1880, 558], [1880, 558, 2100, 540],
    [2100, 540, 2125, 400], [2125, 400, 2080, 250],
  ];
  // the highway (ROADS 'highway') hairpins through town: ...[1200,680] ->
  // [1750,640] -> [1300,580]... — keep buildings off both passes
  const hwySegs = [
    [1430, 663.3, 1750, 640], [1750, 640, 1430, 597.3],
  ];

  // downtown street grid: [x0, z0, x1, z1] — north–south avenues and east–west streets
  const streets = [
    [1545, 446, 1545, 704], [1630, 446, 1630, 704], [1940, 446, 1940, 704], [2010, 446, 2010, 704],
    [1779, 446, 1779, 532],
    [1436, 465, 2064, 465], [1436, 515, 2064, 515],
  ];

  function cityClear(px, pz, r) {
    for (const e of edges) if (distToSeg(px, pz, e[0], e[1], e[2], e[3]) < 18 + r) return false;     // ring road
    for (const sg of spurSegs) if (distToSeg(px, pz, sg[0], sg[1], sg[2], sg[3]) < 16 + r) return false; // rail spur
    for (const sg of hwySegs) if (distToSeg(px, pz, sg[0], sg[1], sg[2], sg[3]) < 12 + r) return false;  // highway
    for (const sg of streets) if (distToSeg(px, pz, sg[0], sg[1], sg[2], sg[3]) < 7.5 + r) return false;  // streets + sidewalks
    if (Math.hypot(px - 1700, pz - 520) < 15 + r) return false;  // subway entrance
    if (Math.hypot(px - 1850, pz - 640) < 15 + r) return false;  // subway entrance
    if (Math.hypot(px - 1750, pz - 562) < 25 + r) return false;  // terminal
    if (Math.hypot(px - 1900, pz - 600) < 26 + r) return false;  // the park
    if (Math.hypot(px - 1476, pz - 417) < 44 + r) return false;  // car factory grounds
    for (const p of placed) if (Math.hypot(px - p.x, pz - p.z) < p.r + r + 4) return false;
    return true;
  }

  // downtown towers (hand-placed, verified against the keep-clear rules).
  // A real skyline: mirrored-glass high-rises with podiums, set-backs and
  // crowns (gfx/city.js) instead of coloured boxes.
  const towers = [
    // x, z, height, style, tint, crown
    [1700, 620, 128, 'glass', 0xdfeaf2, 'step'],     // the tallest: stepped crown + spire
    [1800, 610, 104, 'glass', 0xbcd8ee, 'slab'],
    [1660, 580, 78, 'office', 0xfff4e2, 'flat'],
    [1720, 675, 66, 'glass', 0xcfe0d8, 'flat'],
    [1820, 540, 92, 'glass', 0xf2e6d2, 'spire'],     // bronze-tinted glass
    [1600, 560, 52, 'office', 0xe9eef2, 'flat'],
    [1850, 560, 74, 'glass', 0xa9cdea, 'flat'],
    [1760, 490, 46, 'office', 0xf6ead8, 'flat'],
  ];
  let ti = 0;
  for (const [tx, tz, th, style, tint, crown] of towers) {
    const w = 15 + (th % 5), d = 14 + (th % 4);
    const tower = buildTower({ w, d, h: th, style, tint, crown, variant: ti % 3, seed: 500 + ti });
    tower.position.set(tx, G, tz);
    tower.rotation.y = (ti % 2) * Math.PI / 2 * 0;      // towers stay square to the street grid
    group.add(tower);
    placed.push({ x: tx, z: tz, r: Math.max(w + 3, d + 3) * 0.75 });
    addBlocker(tx, tz, 0, w / 2 + 1.7, d / 2 + 1.7, G + th);
    ti++;
  }

  // surrounding mid-rise blocks: brick, stone and glass, with roof clutter
  const rng = mulberry32(90210);
  const blockStyles = [
    ['brick', 0xffffff], ['brick', 0xe8d2c0], ['office', 0xfff6e8], ['office', 0xdfe6ea],
    ['glass', 0xd4e4ee], ['brick', 0xd9b8a0],
  ];
  let made = 0, tries = 0;
  while (made < 34 && tries < 900) {
    tries++;
    const bx = 1372 + rng() * 756;
    const bz = 396 + rng() * 332;
    const w = 10 + rng() * 9, d = 10 + rng() * 9;
    const r = Math.max(w, d) * 0.72;
    if (!cityClear(bx, bz, r)) continue;
    // taller toward the centre of downtown, like a real city
    const core = 1 - Math.min(1, Math.hypot(bx - 1740, bz - 590) / 330);
    const h = 3.5 * Math.round(2 + rng() * 3 + core * core * 9);
    const [style, tint] = blockStyles[(rng() * blockStyles.length) | 0];
    const blk = buildBlock({ w, d, h, style, tint, variant: made % 3, seed: 900 + made });
    blk.position.set(bx, G, bz);
    group.add(blk);
    addBlocker(bx, bz, 0, w / 2 + 0.2, d / 2 + 0.2, G + h);
    placed.push({ x: bx, z: bz, r });
    made++;
  }

  // street trees: real canopies, gently swaying
  const treeSpots = [];
  tries = 0;
  while (treeSpots.length < 60 && tries < 1200) {
    tries++;
    const tx = 1380 + rng() * 740, tz = 400 + rng() * 324;
    if (!cityClear(tx, tz, 1.5)) continue;
    treeSpots.push([tx, tz]);
  }
  for (const sp of [[1886, 612], [1912, 588], [1914, 610], [1888, 585], [1903, 618], [1879, 598]]) treeSpots.push(sp);
  {
    const inst = new THREE.InstancedMesh(
      broadleafGeometry(31, { height: 2.4, spread: 2.6, dark: 0x21401c, light: 0x66923f }), TREE_MAT, treeSpots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const pv = new THREE.Vector3(), sv = new THREE.Vector3();
    treeSpots.forEach(([x, z], i) => {
      e.set(0, rng() * 6.28, 0); q.setFromEuler(e);
      const sc = 0.75 + rng() * 0.5;
      pv.set(x, G, z); sv.set(sc, sc, sc);
      inst.setMatrixAt(i, m4.compose(pv, q, sv));
    });
    tintInstances(inst, rng);
    inst.castShadow = true; inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // the park: lawn, a reflecting pond, a stone rim
  parts.push({ geo: CYL(24, 0.35, 18), color: 0x4c7a3a, x: 1900, y: G + 0.1, z: 600 });
  parts.push({ geo: CYL(9.6, 0.34, 14), color: 0xb8b2a4, x: 1894, y: G + 0.2, z: 596 });
  {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(9, 40), makeWaterMaterial({ color: 0x1f5f6e, opacity: 0.92, scale: 3, strength: 0.3 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(1894, G + 0.42, 596);
    pond.userData.noAO = true;
    group.add(pond);
  }

  const lampHeads = [];
  // ---- the streets themselves: asphalt, kerbs, sidewalks, lane lines, crosswalks ----
  {
    const road = [], paint = [];
    const W = 7.2, SW = 2.4;
    const isNS = (st) => st[0] === st[2];
    streets.forEach((st, si) => {
      const ns = isNS(st);
      const len = ns ? st[3] - st[1] : st[2] - st[0];
      const cx = (st[0] + st[2]) / 2, cz = (st[1] + st[3]) / 2;
      const y = G + (ns ? 0.07 : 0.1);
      road.push({ geo: ns ? B(W, 0.12, len) : B(len, 0.12, W), color: 0x34373b, x: cx, y, z: cz });
      // crossings with the other streets: where sidewalks and lane lines stop
      const cuts = [];
      for (const o of streets) {
        if (isNS(o) === ns) continue;
        const pos = ns ? o[1] : o[0];
        const at = ns ? st[0] : st[1];
        const lo = ns ? o[0] : o[1], hi = ns ? o[2] : o[3];
        if (at >= Math.min(lo, hi) - 1 && at <= Math.max(lo, hi) + 1 && pos > (ns ? st[1] : st[0]) && pos < (ns ? st[3] : st[2])) cuts.push(pos);
      }
      cuts.sort((p, q) => p - q);
      const a0 = ns ? st[1] : st[0], a1 = ns ? st[3] : st[2];
      const spans = [];
      let from = a0;
      for (const c of cuts) { spans.push([from, c - W / 2 - SW]); from = c + W / 2 + SW; }
      spans.push([from, a1]);
      for (const [p0, p1] of spans) {
        if (p1 - p0 < 2) continue;
        const mid = (p0 + p1) / 2, l = p1 - p0;
        for (const s of [-1, 1]) {
          const off = s * (W / 2 + SW / 2);
          road.push({ geo: ns ? B(SW, 0.3, l) : B(l, 0.3, SW), color: 0xb5b3aa, x: ns ? cx + off : mid, y: G + 0.15, z: ns ? mid : cz + off });      // sidewalk
          const k = s * (W / 2 + 0.08);
          road.push({ geo: ns ? B(0.16, 0.34, l) : B(l, 0.34, 0.16), color: 0x8c8a84, x: ns ? cx + k : mid, y: G + 0.17, z: ns ? mid : cz + k });     // kerb
        }
        // dashed centre line + crosswalk bars at each end of the block
        for (let d = p0 + 5; d < p1 - 5; d += 7) {
          paint.push({ geo: ns ? B(0.16, 0.02, 3) : B(3, 0.02, 0.16), color: 0xe2b93b, x: ns ? cx : d, y: y + 0.07, z: ns ? d : cz });
        }
        for (const e of [p0 + 1.2, p1 - 1.2]) {
          if ((e < a0 + 3) || (e > a1 - 3)) continue;
          for (let k = -3; k <= 3; k++) {
            paint.push({ geo: ns ? B(0.5, 0.02, 1.8) : B(1.8, 0.02, 0.5), color: 0xe9e9e4, x: ns ? cx + k * 0.95 : e, y: y + 0.07, z: ns ? e : cz + k * 0.95 });
          }
        }
        // street lamps on alternating sides
        for (let d = p0 + 8, i = si; d < p1 - 4; d += 34, i++) {
          const s = i % 2 ? 1 : -1;
          const off = s * (W / 2 + 0.7);
          const lx = ns ? cx + off : d, lz = ns ? d : cz + off;
          parts.push({ geo: CYL(0.11, 6.4, 8), color: 0x2a2d31, x: lx, y: G + 3.4, z: lz });
          parts.push({ geo: ns ? B(1.8, 0.12, 0.12) : B(0.12, 0.12, 1.8), color: 0x2a2d31, x: ns ? lx - s * 0.85 : lx, y: G + 6.5, z: ns ? lz : lz - s * 0.85 });
          lampHeads.push({ geo: ns ? B(0.8, 0.14, 0.45) : B(0.45, 0.14, 0.8), color: 0xffe2a8, x: ns ? lx - s * 1.6 : lx, y: G + 6.42, z: ns ? lz : lz - s * 1.6 });
        }
      }
    });
    const roadMesh = new THREE.Mesh(mergeParts(road), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
    const paintMesh = new THREE.Mesh(mergeParts(paint), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0 }));
    paintMesh.receiveShadow = true;
    group.add(paintMesh);
  }

  // street lamps along the ring road
  for (const [x0, z0, x1, z1] of edges) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(len / 46);
    const nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const lx = x0 + (x1 - x0) * f + nx * 7.5, lz = z0 + (z1 - z0) * f + nz * 7.5;
      parts.push({ geo: CYL(0.12, 7, 8), color: 0x2a2d31, x: lx, y: G + 3.5, z: lz });
      parts.push({ geo: B(0.14, 0.14, 1.9), color: 0x2a2d31, x: lx - nx * 0.9, y: G + 6.9, z: lz - nz * 0.9, ry: Math.atan2(nx, nz) });
      lampHeads.push({ geo: B(0.5, 0.16, 0.9), color: 0xffe2a8, x: lx - nx * 1.7, y: G + 6.8, z: lz - nz * 1.7, ry: Math.atan2(nx, nz) });
    }
  }
  if (lampHeads.length) group.add(glowMesh(lampHeads, LAMP_MAT));

  group.add(staticMesh(parts));
}
