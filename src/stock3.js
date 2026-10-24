// stock3.js — even more low-poly locomotive & car builders for special trains.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { wedgeGeo, taperBoxGeo, roofGeo, domeGeo, driverGeo, loftNose } from './shapes.js';

// --- shared palette ----------------------------------------------------------
const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const ROOF = 0x55555c;
const SILVER = 0xc9cdd4;
const CREAM = 0xf0e6c8;
const BRASS = 0xb9982f;
const GOLD = 0xd4af37;
const RUST = 0x8a4a2a;
const GLASS = 0x9fd8f0;
const DARKGLASS = 0x1d232b;
const HEADLIGHT = 0xfff6cc;
const WARMGLOW = 0xffd98a;   // lit-from-inside windows
const ICE = 0xaedcf2;        // Snowflake Express ice blue
const SNOW = 0xf4f7fa;       // bright white
const NAVY = 0x1e3f8f;       // dark winter blue
const TEAL = 0x208f8a;       // Gulf Breeze teal
const WOOD = 0x6e4a2e;       // warm cab wood
const DARKWOOD = 0x4a3320;
const BLUEBONNET = 0x2a4a9b; // deep bluebonnet blue
const RED = 0xce1126;

// --- local helpers (same pattern as stock2.js) --------------------------------
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2); // axle along X
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d, flatShading: true });
const rodMat = new THREE.MeshLambertMaterial({ color: 0x8a8a92, flatShading: true });

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

// standard two-axle freight/passenger bogie at local z position
function addBogie(group, wheels, z, wheelR = 0.4) {
  const frame = bodyMesh([
    { geo: B(1.7, 0.35, 2.2), color: BLACK, y: wheelR + 0.25, z },
  ]);
  group.add(frame);
  for (const dz of [-0.75, 0.75]) {
    const axle = new THREE.Mesh(wheelGeo(Math.max(0.08, wheelR * 0.22)), wheelMat);
    axle.position.set(0, wheelR, z + dz);
    axle.scale.x = 3.5;
    group.add(axle);
    wheels.push({ mesh: axle, r: wheelR });
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo(wheelR), wheelMat);
      w.position.set(side * 0.45, wheelR, z + dz);
      group.add(w);
      wheels.push({ mesh: w, r: wheelR });
      const flange = new THREE.Mesh(wheelGeo(wheelR * 1.16), wheelMat);
      flange.position.set(side * 0.30, wheelR, z + dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: wheelR });
    }
  }
}

// a set of big spoked steam drivers + an animated side rod on each side.
// centerZ is where the rod (and the driver set) is centered.
function addDriverSet(group, wheels, rods, centerZ, r, offsets, rodLen) {
  for (const side of [-1, 1]) {
    for (const dz of offsets) {
      const w = new THREE.Mesh(driverGeo(r), wheelMat);
      w.position.set(side * 0.48, r, centerZ + dz);
      group.add(w);
      wheels.push({ mesh: w, r });
      const flange = new THREE.Mesh(wheelGeo(r * 1.12), wheelMat);
      flange.position.set(side * 0.30, r, centerZ + dz);
      flange.scale.x = 0.4;
      group.add(flange);
      wheels.push({ mesh: flange, r });
    }
    const rod = new THREE.Mesh(B(0.1, 0.14, rodLen), rodMat);
    rod.position.set(side * 0.70, r, centerZ);
    rod.castShadow = true;
    group.add(rod);
    rods.push({ mesh: rod, baseY: r, baseZ: centerZ, phase: side > 0 ? 0 : Math.PI / 2, crank: r * 0.48 });
  }
}

// small unpowered pilot/trailing wheels (one pair) at local z
function addSmallWheels(group, wheels, z, r = 0.3) {
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo(r), wheelMat);
    w.position.set(side * 0.45, r, z);
    group.add(w);
    wheels.push({ mesh: w, r });
    const flange = new THREE.Mesh(wheelGeo(r * 1.16), wheelMat);
    flange.position.set(side * 0.30, r, z);
    flange.scale.x = 0.38;
    group.add(flange);
    wheels.push({ mesh: flange, r });
  }
}

// =============================== SHAY =======================================
// Northwoods geared logging Shay: stubby off-center boiler, three vertical
// cylinders + exposed drive shaft on the right, spark-arrester balloon stack
export function buildShay() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.3, 0.35, 8.6), color: 0x2c2c30, y: 0.95 },                            // frame
    { geo: B(2.3, 0.4, 0.35), color: RUST, y: 0.95, z: 4.2 },                        // rusty buffer beams
    { geo: B(2.3, 0.4, 0.35), color: RUST, y: 0.95, z: -4.2 },
    // stubby boiler set LEFT of center — the Shay signature
    { geo: C(0.78, 4.6, 12), color: BLACK, x: 0.3, y: 2.05, z: 0.9, rx: Math.PI / 2 },
    { geo: C(0.8, 0.1, 12), color: RUST, x: 0.3, y: 2.05, z: 0.0, rx: Math.PI / 2 }, // rusty bands
    { geo: C(0.8, 0.1, 12), color: RUST, x: 0.3, y: 2.05, z: 2.0, rx: Math.PI / 2 },
    { geo: C(0.82, 0.8, 12), color: 0x3c3c40, x: 0.3, y: 2.05, z: 3.4, rx: Math.PI / 2 }, // smokebox
    { geo: C(0.7, 0.12, 12), color: RUST, x: 0.3, y: 2.05, z: 3.82, rx: Math.PI / 2 },    // rusty door
    // spark-arrester stack: pipe + flaring balloon + cone cap
    { geo: C(0.14, 0.5, 8), color: BLACK, x: 0.3, y: 3.15, z: 3.4 },
    { geo: new THREE.CylinderGeometry(0.4, 0.16, 0.55, 10), color: BLACK, x: 0.3, y: 3.65, z: 3.4 },
    { geo: new THREE.ConeGeometry(0.44, 0.35, 10), color: 0x2c2c30, x: 0.3, y: 4.08, z: 3.4 },
    { geo: C(0.36, 0.3, 10), color: BLACK, x: 0.3, y: 2.95, z: 1.6 },                // steam dome
    { geo: domeGeo(0.36, 10), color: BLACK, x: 0.3, y: 3.1, z: 1.6 },
    { geo: B(0.12, 0.4, 0.12), color: BRASS, x: 0.3, y: 2.95, z: 0.7 },              // whistle
    // headlamp on the smokebox
    { geo: B(0.5, 0.5, 0.3), color: 0x2a2a2e, x: 0.3, y: 2.75, z: 3.9 },
    { geo: B(0.34, 0.34, 0.1), color: HEADLIGHT, x: 0.3, y: 2.75, z: 4.07 },
    // hardworking wood cab
    { geo: B(2.3, 1.9, 2.0), color: WOOD, y: 2.6, z: -2.6 },
    { geo: B(2.36, 0.55, 1.1), color: GLASS, y: 3.0, z: -2.6 },                      // cab windows
    { geo: B(2.36, 0.16, 2.02), color: RUST, y: 1.78, z: -2.6 },                     // rusty sill streak
    { geo: roofGeo(2.55, 0.35, 2.3, 8), color: DARKWOOD, y: 3.55, z: -2.6 },         // wood roof
    // fuel bunker behind the cab with a little log pile
    { geo: B(2.1, 1.2, 1.0), color: BLACK, y: 2.25, z: -3.95 },
    { geo: B(2.14, 0.16, 1.02), color: RUST, y: 2.78, z: -3.95 },
    { geo: C(0.14, 1.6, 6), color: WOOD, y: 2.98, z: -3.8, rz: Math.PI / 2 },
    { geo: C(0.14, 1.6, 6), color: DARKWOOD, y: 2.98, z: -4.1, rz: Math.PI / 2 },
    // THREE vertical cylinders on the right side + crankcase
    { geo: B(0.55, 1.1, 1.9), color: 0x2c2c30, x: -0.7, y: 2.2, z: 0.6 },            // engine housing
    { geo: C(0.22, 1.0, 8), color: 0x2c2c30, x: -0.95, y: 2.35, z: -0.1 },
    { geo: C(0.22, 1.0, 8), color: 0x2c2c30, x: -0.95, y: 2.35, z: 0.6 },
    { geo: C(0.22, 1.0, 8), color: 0x2c2c30, x: -0.95, y: 2.35, z: 1.3 },
    { geo: B(0.5, 1.2, 1.7), color: 0x2c2c30, x: -0.95, y: 1.35, z: 0.6 },           // crankcase
    // exposed drive shaft running the length of the right side
    { geo: C(0.08, 7.4, 6), color: 0x8a8a92, x: -1.18, y: 0.62, z: -0.2, rx: Math.PI / 2 },
    { geo: B(0.3, 0.5, 0.5), color: DARK, x: -1.18, y: 0.62, z: 2.3 },               // bevel gear boxes
    { geo: B(0.3, 0.5, 0.5), color: DARK, x: -1.18, y: 0.62, z: -2.3 },
    // cowcatcher
    { geo: taperBoxGeo(2.3, 0.6, 1.0, 0.45, 0.8), color: BLACK, y: 0.58, z: 4.0, rx: 0.85 },
  ];
  group.add(bodyMesh(parts));
  // two geared driver sets, r 0.5
  addDriverSet(group, wheels, rods, 2.3, 0.5, [-0.65, 0.65], 1.9);
  addDriverSet(group, wheels, rods, -2.3, 0.5, [-0.65, 0.65], 1.9);
  return {
    group, wheels, rods, length: 9, bogieSpacing: 4.6, topY: 4.3,
    stack: new THREE.Vector3(0.3, 4.2, 3.4), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.1, -2.6),
  };
}

// =============================== LOG DISCONNECT =============================
// skeleton log car: just a spine, bunks and two huge logs
const LOG_COLORS = [0x6b4a2c, 0x7a5634, 0x5a3d22];
export function buildLogDisconnect(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const v = ((i % 3) + 3) % 3;
  const c1 = LOG_COLORS[v], c2 = LOG_COLORS[(v + 1) % 3];
  const parts = [
    { geo: B(0.9, 0.5, 7.6), color: DARKWOOD, y: 1.05 },                  // center spine
    { geo: B(2.2, 0.35, 0.5), color: DARKWOOD, y: 1.0, z: 3.55 },         // end beams
    { geo: B(2.2, 0.35, 0.5), color: DARKWOOD, y: 1.0, z: -3.55 },
    // bunks with stakes
    { geo: B(2.5, 0.4, 0.6), color: 0x3a2c1c, y: 1.5, z: 2.4 },
    { geo: B(2.5, 0.4, 0.6), color: 0x3a2c1c, y: 1.5, z: -2.4 },
    { geo: B(0.18, 1.0, 0.18), color: 0x3a2c1c, x: 1.25, y: 2.1, z: 2.4 },
    { geo: B(0.18, 1.0, 0.18), color: 0x3a2c1c, x: -1.25, y: 2.1, z: 2.4 },
    { geo: B(0.18, 1.0, 0.18), color: 0x3a2c1c, x: 1.25, y: 2.1, z: -2.4 },
    { geo: B(0.18, 1.0, 0.18), color: 0x3a2c1c, x: -1.25, y: 2.1, z: -2.4 },
    // TWO huge logs with pale cut ends
    { geo: C(0.62, 7.2, 10), color: c1, x: 0.66, y: 2.32, rx: Math.PI / 2 },
    { geo: C(0.62, 7.2, 10), color: c2, x: -0.66, y: 2.32, rx: Math.PI / 2 },
    { geo: C(0.55, 0.06, 10), color: 0xc9a36a, x: 0.66, y: 2.32, z: 3.61, rx: Math.PI / 2 },
    { geo: C(0.55, 0.06, 10), color: 0xc9a36a, x: 0.66, y: 2.32, z: -3.61, rx: Math.PI / 2 },
    { geo: C(0.55, 0.06, 10), color: 0xc9a36a, x: -0.66, y: 2.32, z: 3.61, rx: Math.PI / 2 },
    { geo: C(0.55, 0.06, 10), color: 0xc9a36a, x: -0.66, y: 2.32, z: -3.61, rx: Math.PI / 2 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.4, 0.36);
  addBogie(group, wheels, -2.4, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 4.8, topY: 3.0 };
}

// =============================== SNOWFLAKE EXPRESS ===========================
// alpine F-unit: ice blue & white, navy stripe, big snowplow pilot, roof beacon
export function buildSnowExpress() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.5, 13), color: DARK, y: 1.0 },
    { geo: B(2.7, 3.0, 11.4), color: ICE, y: 2.75, z: -0.7 },               // carbody
    { geo: B(2.76, 0.7, 11.4), color: SNOW, y: 1.7, z: -0.7 },              // white lower band
    { geo: B(2.76, 0.3, 11.4), color: NAVY, y: 2.2, z: -0.7 },              // dark blue stripe
    // bulldog nose: vertical lower lip + backward-sloping brow
    { geo: taperBoxGeo(2.7, 1.5, 2.35, 1.35, 1.8, 0.05), color: ICE, y: 2.0, z: 5.7 },
    { geo: taperBoxGeo(2.35, 1.35, 1.9, 0.6, 1.3, -0.45), color: ICE, y: 3.55, z: 5.7 },
    { geo: B(1.95, 0.65, 0.18), color: WARMGLOW, y: 3.75, z: 5.92, rx: -0.57 }, // warm glowing windshield
    { geo: B(0.55, 0.55, 0.1), color: SNOW, y: 3.4, z: 6.05, rx: -0.57 },   // headlight bezel
    { geo: B(0.42, 0.42, 0.14), color: HEADLIGHT, y: 3.4, z: 6.12, rx: -0.57 },
    // snowflake emblem hint on the nose: white disc + navy cross arms
    { geo: C(0.34, 0.08, 12), color: SNOW, y: 2.55, z: 6.4, rx: Math.PI / 2 },
    { geo: B(0.5, 0.07, 0.05), color: NAVY, y: 2.55, z: 6.45 },
    { geo: B(0.07, 0.5, 0.05), color: NAVY, y: 2.55, z: 6.45 },
    // big wedge snowplow pilot
    { geo: taperBoxGeo(2.9, 0.9, 1.5, 0.5, 1.2), color: NAVY, y: 0.78, z: 5.85, rx: 0.85 },
    { geo: B(2.6, 0.14, 0.14), color: SNOW, y: 1.32, z: 6.28 },             // white plow edge
    { geo: roofGeo(2.7, 0.35, 10.0), color: SNOW, y: 4.25, z: -1.4 },       // white roof
    { geo: roofGeo(2.6, 0.42, 1.9), color: SNOW, y: 4.25, z: 4.55 },        // bulldog cab cap
    // roof fans: ring + dark inset disc
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -2.4 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -2.4 },
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -4.2 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -4.2 },
    { geo: C(0.2, 0.4, 8), color: BLACK, y: 4.65, z: -3.2 },                // exhaust stack
    // roof beacon behind the cab
    { geo: C(0.14, 0.25, 8), color: DARK, y: 4.75, z: 4.55 },
    { geo: domeGeo(0.13, 8), color: 0xffb13d, y: 4.87, z: 4.55 },
    // horn cluster + cab step boxes + fuel tank
    { geo: C(0.06, 0.4, 6), color: SILVER, x: 0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: C(0.06, 0.4, 6), color: SILVER, x: -0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: 1.18, y: 0.85, z: 4.5 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: -1.18, y: 0.85, z: 4.5 },
    { geo: B(1.8, 0.95, 3.0), color: BLACK, y: 0.58, z: 0.6 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.45);
  addBogie(group, wheels, -4.3, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.7,
    stack: new THREE.Vector3(0, 4.6, -3.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.8, 5.2),
  };
}

// matching ice-blue ski coach with a roof rack full of bright skis
const SKI_COLORS = [0xd1322a, 0xf2c12e, 0x2a9d4b, 0xe06a9a];
export function buildSkiCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.6, 1.12, 11.6), color: ICE, y: 1.76 },
    { geo: B(2.6, 0.56, 11.6), color: ICE, y: 3.32 },
    { geo: B(2.5, 0.74, 10.6), color: WARMGLOW, y: 2.68 },        // warm lit window band
    { geo: B(2.6, 0.78, 0.5), color: ICE, y: 2.68, z: 5.55 },     // solid car ends
    { geo: B(2.6, 0.78, 0.5), color: ICE, y: 2.68, z: -5.55 },
    { geo: B(2.66, 0.42, 11.62), color: NAVY, y: 3.35 },          // navy letterboard stripe
    { geo: B(2.66, 0.35, 11.62), color: SNOW, y: 1.55 },          // white skirt band
    { geo: roofGeo(2.6, 0.42, 11.9), color: SNOW, y: 3.6 },       // white rounded roof
    // roof rack rails + crossbars
    { geo: B(0.1, 0.1, 8.5), color: ROOF, x: 0.9, y: 4.12 },
    { geo: B(0.1, 0.1, 8.5), color: ROOF, x: -0.9, y: 4.12 },
    { geo: B(1.9, 0.08, 0.14), color: ROOF, y: 4.12, z: 3.4 },
    { geo: B(1.9, 0.08, 0.14), color: ROOF, y: 4.12, z: 0 },
    { geo: B(1.9, 0.08, 0.14), color: ROOF, y: 4.12, z: -3.4 },
  ];
  // little colored skis in pairs on the rack
  for (let k = 0; k < 4; k++) {
    const cc = SKI_COLORS[k % SKI_COLORS.length];
    const x = -0.66 + 0.44 * k;
    const z = (k % 2 === 0 ? -0.7 : 0.8) + 0.3 * (k - 1.5);
    parts.push({ geo: B(0.13, 0.07, 2.9), color: cc, x: x - 0.09, y: 4.22, z });
    parts.push({ geo: B(0.13, 0.07, 2.9), color: cc, x: x + 0.09, y: 4.22, z });
  }
  // ice-blue window posts framing the warm band
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.56, 0.78, 0.3), color: ICE, y: 2.68, z: i * 1.5 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.3, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// =============================== GULF BREEZE ================================
// beach excursion center-cab switcher: teal & cream, striped awnings, gull roof
export function buildGulfBreeze() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.45, 10), color: DARK, y: 1.0 },
    { geo: B(2.7, 0.15, 9.8), color: 0x2c2c30, y: 1.3 },                     // walkway deck
    // hoods both ends
    { geo: B(1.9, 1.5, 3.2), color: TEAL, y: 2.15, z: 3.0 },
    { geo: B(1.9, 1.5, 3.2), color: TEAL, y: 2.15, z: -3.0 },
    { geo: B(1.94, 0.4, 3.22), color: CREAM, y: 1.85, z: 3.0 },              // cream hood bands
    { geo: B(1.94, 0.4, 3.22), color: CREAM, y: 1.85, z: -3.0 },
    { geo: roofGeo(1.92, 0.22, 3.2, 8), color: TEAL, y: 2.9, z: 3.0 },       // rounded hood tops
    { geo: roofGeo(1.92, 0.22, 3.2, 8), color: TEAL, y: 2.9, z: -3.0 },
    // center cab with seagull-white roof
    { geo: B(2.5, 1.9, 2.4), color: TEAL, y: 2.45 },
    { geo: B(2.56, 0.6, 2.44), color: CREAM, y: 2.95 },
    { geo: B(2.6, 0.42, 1.6), color: GLASS, y: 2.95 },                       // side windows
    { geo: B(1.6, 0.42, 2.48), color: GLASS, y: 2.95 },                      // end windows
    { geo: roofGeo(2.7, 0.3, 2.6, 8), color: SNOW, y: 3.4 },                 // seagull-white roof
    // friendly round headlights, one per end
    { geo: C(0.26, 0.14, 10), color: 0x2a2a2e, y: 2.35, z: 4.66, rx: Math.PI / 2 },
    { geo: C(0.18, 0.14, 10), color: HEADLIGHT, y: 2.35, z: 4.74, rx: Math.PI / 2 },
    { geo: C(0.26, 0.14, 10), color: 0x2a2a2e, y: 2.35, z: -4.66, rx: Math.PI / 2 },
    { geo: C(0.18, 0.14, 10), color: HEADLIGHT, y: 2.35, z: -4.74, rx: Math.PI / 2 },
    // exhaust stack on the front hood
    { geo: C(0.13, 0.45, 8), color: BLACK, y: 3.3, z: 2.0 },
    // awning poles at the outer hood corners
    { geo: B(0.07, 1.9, 0.07), color: CREAM, x: 0.82, y: 2.4, z: 4.5 },
    { geo: B(0.07, 1.9, 0.07), color: CREAM, x: -0.82, y: 2.4, z: 4.5 },
    { geo: B(0.07, 1.9, 0.07), color: CREAM, x: 0.82, y: 2.4, z: -4.5 },
    { geo: B(0.07, 1.9, 0.07), color: CREAM, x: -0.82, y: 2.4, z: -4.5 },
  ];
  // striped sun awning over each hood end (alternating teal/cream strips)
  for (const ze of [3.9, -3.9]) {
    for (let k = 0; k < 5; k++) {
      const x = -1.0 + 0.5 * k;
      parts.push({ geo: B(0.5, 0.12, 1.6), color: k % 2 === 0 ? TEAL : CREAM, x, y: 3.32, z: ze });
    }
    // scalloped fringe on the outer edge
    const zf = ze > 0 ? 4.68 : -4.68;
    for (let k = 0; k < 7; k++) {
      const x = -1.02 + 0.34 * k;
      parts.push({ geo: B(0.32, 0.12, 0.09), color: k % 2 === 0 ? CREAM : TEAL, x, y: 3.2, z: zf });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.1, 0.4);
  addBogie(group, wheels, -3.1, 0.4);
  return {
    group, wheels, length: 10, bogieSpacing: 6.2, topY: 3.8,
    stack: new THREE.Vector3(0, 3.55, 2.0), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.9, 0),
  };
}

// open-air excursion canopy car: posts + low railing, benches, striped canvas
const CANOPY_PAIRS = [[TEAL, CREAM], [0xe2725b, CREAM], [0xf2c12e, SNOW]];
export function buildCanopyCar(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const [cA, cB] = CANOPY_PAIRS[((i % 3) + 3) % 3];
  const parts = [
    { geo: B(2.4, 0.3, 10), color: BLACK, y: 1.0 },
    { geo: B(2.6, 0.25, 9.6), color: 0x8a5a2a, y: 1.25 },          // wood deck
    // NO side walls — just posts and a low railing
    { geo: B(0.07, 0.07, 9.4), color: WOOD, x: 1.22, y: 1.95 },    // top rails
    { geo: B(0.07, 0.07, 9.4), color: WOOD, x: -1.22, y: 1.95 },
    { geo: B(0.07, 0.07, 9.4), color: WOOD, x: 1.22, y: 1.62 },    // mid rails
    { geo: B(0.07, 0.07, 9.4), color: WOOD, x: -1.22, y: 1.62 },
    { geo: B(2.44, 0.07, 0.07), color: WOOD, y: 1.95, z: 4.75 },   // end rails
    { geo: B(2.44, 0.07, 0.07), color: WOOD, y: 1.95, z: -4.75 },
  ];
  // canopy support posts
  for (const z of [-4.3, 0, 4.3]) {
    parts.push({ geo: B(0.1, 2.4, 0.1), color: WOOD, x: 1.15, y: 2.45, z });
    parts.push({ geo: B(0.1, 2.4, 0.1), color: WOOD, x: -1.15, y: 2.45, z });
  }
  // bench seats visible inside
  for (const z of [-3.4, -1.8, 1.8, 3.4]) {
    parts.push({ geo: B(2.1, 0.14, 0.6), color: 0x9b6a3a, y: 1.62, z });
    parts.push({ geo: B(2.1, 0.55, 0.12), color: 0x9b6a3a, y: 1.95, z: z + 0.34 });
  }
  // striped canvas canopy roof
  for (let k = 0; k < 5; k++) {
    const x = -1.08 + 0.54 * k;
    parts.push({ geo: B(0.54, 0.13, 9.8), color: k % 2 === 0 ? cA : cB, x, y: 3.7 });
  }
  // fringe dangling along both long edges
  for (let k = 0; k < 11; k++) {
    const z = -4.5 + 0.9 * k;
    const fc = k % 2 === 0 ? cB : cA;
    parts.push({ geo: B(0.1, 0.14, 0.46), color: fc, x: 1.4, y: 3.58, z });
    parts.push({ geo: B(0.1, 0.14, 0.46), color: fc, x: -1.4, y: 3.58, z });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.4, 0.36);
  addBogie(group, wheels, -3.4, 0.36);
  return { group, wheels, length: 10, bogieSpacing: 6.8, topY: 3.85, seat: { x: 1.05, y: 1.25, z: 4.4 } };
}

// =============================== BLUEBONNET LIMITED ==========================
// elegant 4-6-2 Pacific in deep bluebonnet blue with silver smokebox & brass
export function buildBluebonnet() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const SMOKEGRAY = 0x9aa0a8;
  const parts = [
    { geo: B(2.4, 0.35, 12), color: BLACK, y: 1.0 },                              // frame
    { geo: C(0.95, 6.8, 12), color: BLUEBONNET, y: 2.15, z: 0.9, rx: Math.PI / 2 }, // boiler
    // brass boiler bands
    { geo: C(0.97, 0.1, 12), color: BRASS, y: 2.15, z: -0.8, rx: Math.PI / 2 },
    { geo: C(0.97, 0.1, 12), color: BRASS, y: 2.15, z: 1.2, rx: Math.PI / 2 },
    { geo: C(0.97, 0.1, 12), color: BRASS, y: 2.15, z: 3.0, rx: Math.PI / 2 },
    { geo: C(0.99, 1.5, 12), color: SMOKEGRAY, y: 2.15, z: 4.6, rx: Math.PI / 2 }, // silver-gray smokebox
    { geo: C(0.91, 0.14, 12), color: 0x7e848c, y: 2.15, z: 5.42, rx: Math.PI / 2 },// proud smokebox face
    { geo: B(0.34, 0.42, 0.1), color: BRASS, y: 2.15, z: 5.5 },                    // number plate
    { geo: C(0.28, 0.8, 8), color: 0x2a2a2e, y: 3.4, z: 4.7 },                     // stack
    { geo: C(0.36, 0.16, 8), color: BRASS, y: 3.84, z: 4.7 },                      // brass stack cap
    // brass domes: drum + hemisphere cap
    { geo: C(0.46, 0.4, 10), color: BRASS, y: 3.3, z: 1.8 },
    { geo: domeGeo(0.46, 10), color: BRASS, y: 3.5, z: 1.8 },
    { geo: C(0.42, 0.36, 10), color: BRASS, y: 3.27, z: 0.0 },
    { geo: domeGeo(0.42, 10), color: BRASS, y: 3.45, z: 0.0 },
    // brass bell on its hanger
    { geo: B(0.26, 0.3, 0.08), color: BRASS, y: 3.5, z: 3.6 },
    { geo: C(0.13, 0.2, 8), color: BRASS, y: 3.32, z: 3.6 },
    { geo: B(0.12, 0.45, 0.12), color: BRASS, y: 3.55, z: 2.7 },                   // whistle
    // elegant cab
    { geo: B(2.6, 2.2, 2.2), color: BLUEBONNET, y: 2.7, z: -4.0 },
    { geo: B(1.7, 0.5, 0.08), color: DARKGLASS, y: 3.2, z: -2.92 },
    { geo: B(1.4, 0.42, 0.06), color: DARKGLASS, y: 3.1, z: -5.08 },
    { geo: B(0.08, 0.58, 1.15), color: SNOW, x: 1.32, y: 3.15, z: -4.0 },
    { geo: B(0.08, 0.58, 1.15), color: SNOW, x: -1.32, y: 3.15, z: -4.0 },
    { geo: B(0.06, 0.42, 1.0), color: DARKGLASS, x: 1.36, y: 3.15, z: -4.0 },
    { geo: B(0.06, 0.42, 1.0), color: DARKGLASS, x: -1.36, y: 3.15, z: -4.0 },
    { geo: roofGeo(2.85, 0.4, 2.6), color: SMOKEGRAY, y: 3.85, z: -4.0 },          // silver-gray roof
    // headlight
    { geo: B(0.6, 0.6, 0.38), color: 0x2a2a2e, y: 3.05, z: 5.3 },
    { geo: B(0.42, 0.42, 0.12), color: HEADLIGHT, y: 3.05, z: 5.52 },
    // running boards with white edges
    { geo: B(0.9, 0.35, 6.4), color: 0x2c2c30, x: 1.15, y: 1.5, z: 0.9 },
    { geo: B(0.9, 0.35, 6.4), color: 0x2c2c30, x: -1.15, y: 1.5, z: 0.9 },
    { geo: B(0.12, 0.12, 6.44), color: SNOW, x: 1.58, y: 1.7, z: 0.9 },            // white edges
    { geo: B(0.12, 0.12, 6.44), color: SNOW, x: -1.58, y: 1.7, z: 0.9 },
    // handrails along the boiler
    { geo: C(0.035, 5.2, 6), color: 0x8a8a92, x: 1.02, y: 2.95, z: 1.4, rx: Math.PI / 2 },
    { geo: C(0.035, 5.2, 6), color: 0x8a8a92, x: -1.02, y: 2.95, z: 1.4, rx: Math.PI / 2 },
    // steam cylinders ahead of the drivers
    { geo: C(0.4, 1.35, 10), color: 0x2c2c30, x: 0.62, y: 1.2, z: 3.0, rx: Math.PI / 2 },
    { geo: C(0.4, 1.35, 10), color: 0x2c2c30, x: -0.62, y: 1.2, z: 3.0, rx: Math.PI / 2 },
    // cowcatcher
    { geo: taperBoxGeo(2.4, 0.75, 1.1, 0.5, 1.0), color: 0x2a2a2e, y: 0.64, z: 5.7, rx: 0.85 },
  ];
  group.add(bodyMesh(parts));
  // 4-6-2: THREE big drivers per side, four-wheel pilot truck, trailing wheels
  addDriverSet(group, wheels, rods, 0.1, 0.7, [-1.5, 0, 1.5], 3.7);
  addSmallWheels(group, wheels, 4.2, 0.3);
  addSmallWheels(group, wheels, 5.2, 0.3);
  addSmallWheels(group, wheels, -3.4, 0.32);
  return {
    group, wheels, rods, length: 12.5, bogieSpacing: 8, topY: 4.0,
    stack: new THREE.Vector3(0, 4.0, 4.7), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.5, -4.0),
  };
}

export function buildBluebonnetTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 6.6), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 6.4), color: BLUEBONNET, y: 2.15 },
    { geo: B(2.54, 0.3, 6.42), color: SNOW, y: 2.5 },                              // white 'TCNM' stripe
    { geo: taperBoxGeo(2.5, 6.4, 2.78, 6.56, 0.45), color: BLUEBONNET, y: 3.37 },  // flared top lip
    { geo: taperBoxGeo(2.2, 3.6, 1.4, 2.2, 0.55), color: 0x1c1c1e, y: 3.5, z: 0.8 },  // coal heap
    { geo: taperBoxGeo(1.3, 2.0, 0.5, 0.8, 0.35), color: 0x141416, y: 3.85, z: 0.8 }, // coal peak
    { geo: B(2.3, 0.2, 2.6), color: BLUEBONNET, y: 3.25, z: -1.9 },                // water deck
    // rear ladder
    { geo: B(0.06, 1.2, 0.06), color: 0x8a8a92, x: 0.3, y: 2.4, z: -3.24 },
    { geo: B(0.06, 1.2, 0.06), color: 0x8a8a92, x: -0.3, y: 2.4, z: -3.24 },
    { geo: B(0.66, 0.06, 0.06), color: 0x8a8a92, y: 2.1, z: -3.24 },
    { geo: B(0.66, 0.06, 0.06), color: 0x8a8a92, y: 2.5, z: -3.24 },
    { geo: B(0.66, 0.06, 0.06), color: 0x8a8a92, y: 2.9, z: -3.24 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.1, 0.36);
  addBogie(group, wheels, -2.1, 0.36);
  return { group, wheels, length: 7, bogieSpacing: 4.2, topY: 3.25 };
}

// =============================== BUDD RDC ===================================
// silver self-propelled railbus: fluted sides, windshields both ends,
// drivable AND rideable
export function buildRDC() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 13), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 12.0), color: SILVER, y: 2.3 },                       // body
    // fluted sides: stainless pinstripes below and above the windows
    { geo: B(2.66, 0.12, 12.02), color: 0xb8bcc4, y: 1.4 },
    { geo: B(2.66, 0.12, 12.02), color: 0xb8bcc4, y: 1.65 },
    { geo: B(2.66, 0.12, 12.02), color: 0xb8bcc4, y: 1.9 },
    { geo: B(2.66, 0.12, 12.02), color: 0xb8bcc4, y: 3.25 },
    { geo: B(2.5, 0.74, 10.4), color: 0x27303c, y: 2.8 },                    // inset window band
    { geo: B(2.6, 0.74, 0.7), color: SILVER, y: 2.8, z: 5.6 },               // solid ends
    { geo: B(2.6, 0.74, 0.7), color: SILVER, y: 2.8, z: -5.6 },
    { geo: roofGeo(2.6, 0.45, 12.3), color: 0x9aa0a8, y: 3.45 },             // rounded roof
    // windshields BOTH ends + headlights
    { geo: B(2.2, 0.62, 0.16), color: DARKGLASS, y: 3.1, z: 6.02, rx: -0.12 },
    { geo: B(2.2, 0.62, 0.16), color: DARKGLASS, y: 3.1, z: -6.02, rx: 0.12 },
    { geo: B(0.42, 0.3, 0.14), color: HEADLIGHT, y: 3.55, z: 6.0 },
    { geo: B(0.42, 0.3, 0.14), color: HEADLIGHT, y: 3.55, z: -6.0 },
    // roof exhaust bumps
    { geo: taperBoxGeo(0.7, 1.7, 0.5, 1.3, 0.3), color: 0x7e848c, y: 4.0, z: 1.4 },
    { geo: taperBoxGeo(0.7, 1.7, 0.5, 1.3, 0.3), color: 0x7e848c, y: 4.0, z: -1.4 },
    { geo: C(0.1, 0.2, 6), color: BLACK, y: 4.2, z: -1.4 },
    // passenger doors near each end
    { geo: B(2.66, 1.4, 0.7), color: 0x8e939b, y: 2.1, z: 4.8 },
    { geo: B(2.7, 0.35, 0.4), color: 0x27303c, y: 2.7, z: 4.8 },
    { geo: B(2.66, 1.4, 0.7), color: 0x8e939b, y: 2.1, z: -4.8 },
    { geo: B(2.7, 0.35, 0.4), color: 0x27303c, y: 2.7, z: -4.8 },
    // underbody engine box
    { geo: B(1.9, 0.7, 2.8), color: 0x2a2a2e, y: 0.75 },
  ];
  // silver window posts
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.56, 0.74, 0.3), color: SILVER, y: 2.8, z: i * 1.4 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.4);
  addBogie(group, wheels, -4.3, 0.4);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.2,
    stack: new THREE.Vector3(0, 4.3, -1.4), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.0, 5.4),
    seat: { x: 1.1, y: 1.25, z: 4.8 },
  };
}

// =============================== ICE REEFER =================================
// colorful billboard reefer: bright body, white roof, ice hatches, painted panel
const REEFER_BODY = [0xf57f17, 0xf2c12e, 0x3f9b46];
const REEFER_PANEL = [0xffb45e, 0xf9dd7a, 0x7cc983];
const REEFER_DOOR = [0xc96510, 0xcfa117, 0x2f7d38];
export function buildReefer(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const v = ((i % 3) + 3) % 3;
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 7.6), color: REEFER_BODY[v], y: 2.35 },          // body
    { geo: B(2.7, 1.3, 4.4), color: REEFER_PANEL[v], y: 2.45 },         // big painted billboard panel
    { geo: B(2.78, 1.5, 1.1), color: REEFER_DOOR[v], y: 2.2 },          // side doors
    { geo: roofGeo(2.7, 0.3, 7.8), color: SNOW, y: 3.5 },               // white roof
    // ice hatches at the four roof corners
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: 0.7, y: 3.7, z: 3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: -0.7, y: 3.7, z: 3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: 0.7, y: 3.7, z: -3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: -0.7, y: 3.7, z: -3.0 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.85 };
}

// =============================== STOCK CAR ==================================
// brown cattle car with slatted sides and two cows peeking out. Moo.
export function buildStockCar() {
  const group = new THREE.Group();
  const wheels = [];
  const BROWN = 0x7a4a28;
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.4, 2.1, 7.4), color: 0x2a1c10, y: 2.25 },                 // dark interior box
    { geo: B(2.6, 0.3, 7.6), color: BROWN, y: 3.15 },                    // solid top band
    { geo: B(2.6, 2.1, 0.4), color: BROWN, y: 2.25, z: 3.6 },            // end framing
    { geo: B(2.6, 2.1, 0.4), color: BROWN, y: 2.25, z: -3.6 },
    { geo: roofGeo(2.6, 0.28, 7.8), color: DARKWOOD, y: 3.3 },           // roof
  ];
  // SLATTED sides: thin brown boards with dark gaps between
  for (let k = 0; k < 5; k++) {
    parts.push({ geo: B(2.6, 0.22, 7.6), color: BROWN, y: 1.45 + 0.36 * k });
  }
  // vertical side posts
  for (const z of [-1.8, 0, 1.8]) {
    parts.push({ geo: B(2.64, 2.0, 0.28), color: BROWN, y: 2.25, z });
  }
  // two cow heads peeking out one side
  for (const [zc, patchZ] of [[1.2, 0.12], [-2.4, -0.12]]) {
    parts.push({ geo: B(0.45, 0.4, 0.4), color: 0xf4f4f6, x: 1.42, y: 2.3, z: zc });        // white head
    parts.push({ geo: B(0.2, 0.24, 0.22), color: 0x1d1d22, x: 1.5, y: 2.42, z: zc + patchZ }); // black patch
    parts.push({ geo: B(0.2, 0.18, 0.3), color: 0xe0b0ac, x: 1.6, y: 2.2, z: zc });         // pink muzzle
    parts.push({ geo: B(0.07, 0.1, 0.2), color: 0x1d1d22, x: 1.36, y: 2.48, z: zc + 0.26 }); // ears
    parts.push({ geo: B(0.07, 0.1, 0.2), color: 0x1d1d22, x: 1.36, y: 2.48, z: zc - 0.26 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.6 };
}

// =============================== CHIP HOPPER ================================
// tall weathered woodchip hopper heaped with tan chips
export function buildChipHopper() {
  const group = new THREE.Group();
  const wheels = [];
  const WEATHER = 0x7e3b26;
  const RIB = 0x5e2c1c;
  const parts = [
    { geo: B(2.4, 0.35, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.4, 7.4), color: WEATHER, y: 2.55 },                 // tall body
    { geo: B(2.64, 0.5, 7.42), color: RUST, y: 1.6 },                   // rust streak band
    { geo: B(2.7, 0.18, 7.5), color: RIB, y: 3.8 },                     // top rim
    // discharge chutes underneath
    { geo: taperBoxGeo(0.9, 0.7, 1.6, 1.2, 0.6), color: WEATHER, y: 1.05, z: 1.5 },
    { geo: taperBoxGeo(0.9, 0.7, 1.6, 1.2, 0.6), color: WEATHER, y: 1.05, z: -1.5 },
    // heaped wood-chip load
    { geo: taperBoxGeo(2.2, 6.6, 1.0, 3.4, 0.9), color: 0xc9a36a, y: 4.15 },
    { geo: taperBoxGeo(1.2, 3.0, 0.5, 1.2, 0.5), color: 0xb8905a, y: 4.7 },
  ];
  // vertical exterior ribs
  for (let k = -3; k <= 3; k++) {
    parts.push({ geo: B(0.16, 2.4, 0.22), color: RIB, x: 1.31, y: 2.55, z: k * 1.0 });
    parts.push({ geo: B(0.16, 2.4, 0.22), color: RIB, x: -1.31, y: 2.55, z: k * 1.0 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 4.8 };
}

// =============================== OBSERVATION ================================
// streamlined observation coach: silver, red stripe, rounded rear end,
// open brass-railed platform with a lit drumhead — ride at the very back
export function buildObservation() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 10.0), color: SILVER, y: 2.4, z: 0.8 },               // body
    { geo: B(2.5, 0.7, 9.0), color: 0x27303c, y: 2.7, z: 0.8 },              // inset window band
    { geo: B(2.66, 0.35, 10.04), color: RED, y: 3.4, z: 0.8 },               // red letterboard stripe
    { geo: B(2.66, 0.3, 10.04), color: 0xb8bcc4, y: 1.55, z: 0.8 },          // fluting
    { geo: roofGeo(2.6, 0.4, 10.0), color: 0x9aa0a8, y: 3.55, z: 0.8 },      // rounded roof
    // ROUNDED REAR END: plan-view taper (taperBox rotated so it narrows toward -Z)
    { geo: taperBoxGeo(2.6, 2.3, 1.7, 2.3, 1.0), color: SILVER, y: 2.4, z: -4.7, rx: -Math.PI / 2 },
    { geo: taperBoxGeo(2.66, 0.35, 1.76, 0.35, 1.0), color: RED, y: 3.4, z: -4.7, rx: -Math.PI / 2 },
    { geo: roofGeo(1.8, 0.32, 1.0, 8), color: 0x9aa0a8, y: 3.55, z: -4.65 }, // narrow rear roof cap
    { geo: B(1.66, 2.0, 0.12), color: SILVER, y: 2.4, z: -5.22 },            // flat rear face
    { geo: B(1.3, 0.6, 0.12), color: 0x27303c, y: 2.9, z: -5.28 },           // big rear window
    // drumhead sign: dark bezel + small lit red disc
    { geo: C(0.3, 0.1, 10), color: 0x2a2a2e, y: 2.2, z: -5.3, rx: Math.PI / 2 },
    { geo: C(0.24, 0.1, 10), color: 0xff4040, y: 2.2, z: -5.36, rx: Math.PI / 2 },
    // open rear platform with brass railing
    { geo: B(2.3, 0.2, 0.8), color: BLACK, y: 1.18, z: -5.55 },              // platform deck
    { geo: B(0.06, 0.8, 0.06), color: BRASS, x: 1.05, y: 1.7, z: -5.9 },     // corner posts
    { geo: B(0.06, 0.8, 0.06), color: BRASS, x: -1.05, y: 1.7, z: -5.9 },
    { geo: B(0.06, 0.8, 0.06), color: BRASS, x: 1.05, y: 1.7, z: -5.4 },
    { geo: B(0.06, 0.8, 0.06), color: BRASS, x: -1.05, y: 1.7, z: -5.4 },
    { geo: B(2.16, 0.07, 0.07), color: BRASS, y: 2.05, z: -5.9 },            // rear rails
    { geo: B(2.16, 0.07, 0.07), color: BRASS, y: 1.7, z: -5.9 },
    { geo: B(0.07, 0.07, 0.56), color: BRASS, x: 1.05, y: 2.05, z: -5.65 },  // side rails
    { geo: B(0.07, 0.07, 0.56), color: BRASS, x: -1.05, y: 2.05, z: -5.65 },
    // underbody gubbins
    { geo: B(1.7, 0.6, 1.5), color: 0x2a2a2e, y: 0.7, z: 1.6 },
    { geo: C(0.28, 2.4, 8), color: ROOF, y: 0.62, z: -0.8, rx: Math.PI / 2 },
  ];
  // silver window posts
  for (let i = -2; i <= 3; i++) {
    parts.push({ geo: B(2.56, 0.74, 0.3), color: SILVER, y: 2.7, z: 0.8 + i * 1.4 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.9, 0.38);
  addBogie(group, wheels, -3.9, 0.38);
  return {
    group, wheels, length: 12, bogieSpacing: 7.8, topY: 3.95,
    seat: { x: 0.75, y: 1.25, z: -5.55 },
  };
}

// =============================== BULLET TRAIN ================================
// the Lone Star Bullet: a sleek shinkansen-style high-speed set. Boarding
// opens the Bullet Express lounge (bulletlounge.js) — main line only; those
// long noses do NOT like mountain curves.
export function buildBullet() {
  const group = new THREE.Group();
  const wheels = [];
  const WHITE = 0xf6f8fb;
  const SILVER = 0xd4dbe6;
  const BLUE = 0x1f5fd6;
  const CYAN = 0x3de0ff;
  const DARK = 0x12161e;
  const parts = [
    { geo: B(2.55, 0.42, 14.2), color: DARK, y: 0.95 },
    // long sleek body
    { geo: taperBoxGeo(2.62, 9.4, 2.35, 9.4, 2.25), color: WHITE, y: 2.45, z: -1.6 },
    { geo: B(2.66, 0.28, 9.5), color: BLUE, y: 1.58, z: -1.6 },           // deep blue stripe
    { geo: B(2.68, 0.1, 9.5), color: CYAN, y: 1.72, z: -1.6 },            // cyan accent line
    { geo: B(2.66, 0.52, 8.8), color: DARK, y: 3.1, z: -1.6 },            // continuous window band
    { geo: roofGeo(2.35, 0.32, 9.2), color: SILVER, y: 3.6, z: -1.6 },
    // pantograph base (flat, electric look)
    { geo: B(0.9, 0.14, 1.6), color: DARK, y: 3.95, z: -2.2 },
    { geo: B(0.08, 0.7, 0.08), color: 0x6a6f78, y: 4.3, z: -1.8 },
    { geo: B(0.08, 0.7, 0.08), color: 0x6a6f78, y: 4.3, z: -2.6 },
    { geo: B(0.9, 0.08, 1.2), color: CYAN, y: 4.7, z: -2.2 },
    { geo: loftNose([
      { z: 3.15, cy: 2.45, rx: 1.28, ry: 1.18, p: 2.8 },
      { z: 3.9, cy: 2.32, rx: 1.12, ry: 1.02, p: 2.5 },
      { z: 4.6, cy: 2.12, rx: 0.88, ry: 0.78, p: 2.3 },
      { z: 5.3, cy: 1.9, rx: 0.58, ry: 0.5, p: 2.15 },
      { z: 5.95, cy: 1.68, rx: 0.32, ry: 0.28, p: 2 },
      { z: 6.5, cy: 1.5, rx: 0.14, ry: 0.12, p: 2 },
      { z: 6.95, cy: 1.38, rx: 0.04, ry: 0.04, p: 2 },
    ], 18), color: WHITE },
    { geo: B(1.55, 0.38, 0.7), color: DARK, y: 3.15, z: 3.85, rx: -0.38 },
    { geo: B(1.15, 0.32, 0.65), color: DARK, y: 2.72, z: 4.55, rx: -0.48 },
    { geo: B(0.72, 0.24, 0.5), color: DARK, y: 2.28, z: 5.2, rx: -0.55 },
    { geo: B(2.2, 0.16, 2.4), color: BLUE, y: 1.55, z: 4.3 },
    { geo: B(1.6, 0.08, 2.2), color: CYAN, y: 1.68, z: 4.6 },
    { geo: B(0.7, 0.1, 0.08), color: 0xe8fbff, y: 1.55, z: 6.55 },
    { geo: B(0.16, 0.16, 0.1), color: CYAN, x: 0.38, y: 1.52, z: 6.45 },
    { geo: B(0.16, 0.16, 0.1), color: CYAN, x: -0.38, y: 1.52, z: 6.45 },
    { geo: B(1.3, 0.28, 0.7), color: DARK, y: 0.7, z: 5.6 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.5, 0.4);
  addBogie(group, wheels, -4.5, 0.4);
  return {
    group, wheels, length: 14.5, bogieSpacing: 9.0, topY: 4.0,
    smokeType: 'diesel', isLoco: true, // electric — never smokes
    cabPos: new THREE.Vector3(0, 3.1, 4.7),
    bulletExpress: true,
  };
}

export function buildBulletCar() {
  const group = new THREE.Group();
  const wheels = [];
  const WHITE = 0xf6f8fb;
  const SILVER = 0xd4dbe6;
  const BLUE = 0x1f5fd6;
  const CYAN = 0x3de0ff;
  const DARK = 0x12161e;
  const parts = [
    { geo: B(2.55, 0.42, 13.4), color: DARK, y: 0.95 },
    { geo: taperBoxGeo(2.62, 12.6, 2.35, 12.6, 2.25), color: WHITE, y: 2.45 },
    { geo: B(2.66, 0.28, 12.62), color: BLUE, y: 1.58 },
    { geo: B(2.68, 0.1, 12.62), color: CYAN, y: 1.72 },
    { geo: B(2.66, 0.52, 11.8), color: DARK, y: 3.1 },
    { geo: roofGeo(2.35, 0.32, 12.4), color: SILVER, y: 3.6 },
    // sliding doors with cyan trim
    { geo: B(2.7, 1.55, 0.95), color: 0xc9d0d8, y: 2.25, z: 5.1 },
    { geo: B(2.72, 0.1, 0.97), color: CYAN, y: 3.05, z: 5.1 },
    { geo: B(2.7, 1.55, 0.95), color: 0xc9d0d8, y: 2.25, z: -5.1 },
    { geo: B(2.72, 0.1, 0.97), color: CYAN, y: 3.05, z: -5.1 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.4);
  addBogie(group, wheels, -4.3, 0.4);
  return {
    group, wheels, length: 13.5, bogieSpacing: 8.6, topY: 4.0,
    seat: { x: 1.05, y: 1.3, z: 5.0 },
    bulletExpress: true,
  };
}

// ============================ NOVA HIGH-TECH SET ============================
// futuristic maglev-style express: silver body, cyan energy glow, tall roof
// panels, and a needle nose. Faster than almost anything on the railroad.
const HT_BODY = 0xd4dbe6;
const HT_DARK = 0x1a2230;
const HT_GLOW = 0x3de0ff;
const HT_PANEL = 0x6a7a90;

export function buildHiTechLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.55, 0.42, 14), color: HT_DARK, y: 0.95 },                         // skirting frame
    { geo: B(2.62, 0.18, 14.02), color: HT_GLOW, y: 0.78 },                     // cyan energy rail
    // long streamlined body
    { geo: taperBoxGeo(2.5, 11.0, 2.35, 11.0, 2.35), color: HT_BODY, y: 2.45, z: -1.2 },
    { geo: B(2.54, 0.22, 11.02), color: HT_GLOW, y: 1.55, z: -1.2 },             // lower glow stripe
    { geo: B(2.56, 0.48, 10.2), color: HT_DARK, y: 3.15, z: -1.2 },              // dark window band
    { geo: roofGeo(2.35, 0.32, 10.6), color: HT_PANEL, y: 3.65, z: -1.2 },
    { geo: B(1.4, 0.18, 3.2), color: HT_DARK, y: 3.95, z: -1.0 },
    { geo: B(0.12, 0.9, 0.12), color: HT_GLOW, y: 4.45, z: 0.4 },
    { geo: C(0.18, 0.14, 8), color: HT_GLOW, y: 4.95, z: 0.4 },
    { geo: loftNose([
      { z: 4.2, cy: 2.4, rx: 1.22, ry: 1.12, p: 2.6 },
      { z: 5.0, cy: 2.15, rx: 0.85, ry: 0.75, p: 2.3 },
      { z: 5.7, cy: 1.85, rx: 0.48, ry: 0.4, p: 2.1 },
      { z: 6.3, cy: 1.58, rx: 0.2, ry: 0.16, p: 2 },
      { z: 6.8, cy: 1.4, rx: 0.05, ry: 0.04, p: 2 },
    ], 16), color: HT_BODY },
    { geo: B(1.2, 0.32, 0.6), color: HT_DARK, y: 3.05, z: 4.7, rx: -0.5 },
    { geo: B(0.7, 0.22, 0.45), color: HT_DARK, y: 2.5, z: 5.35, rx: -0.55 },
    { geo: B(1.5, 0.1, 2.2), color: HT_GLOW, y: 1.55, z: 5.1 },
    { geo: B(0.45, 0.1, 0.08), color: 0xe8fbff, y: 1.52, z: 6.45 },
    { geo: B(0.14, 0.14, 0.1), color: HT_GLOW, x: 0.28, y: 1.5, z: 6.35 },
    { geo: B(0.14, 0.14, 0.1), color: HT_GLOW, x: -0.28, y: 1.5, z: 6.35 },
    // side tech vents
    { geo: B(0.08, 0.55, 1.8), color: HT_GLOW, x: 1.28, y: 2.4, z: -2.5 },
    { geo: B(0.08, 0.55, 1.8), color: HT_GLOW, x: -1.28, y: 2.4, z: -2.5 },
    { geo: B(0.08, 0.35, 1.2), color: HT_DARK, x: 1.28, y: 2.4, z: 0.8 },
    { geo: B(0.08, 0.35, 1.2), color: HT_DARK, x: -1.28, y: 2.4, z: 0.8 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.4, 0.4);
  addBogie(group, wheels, -4.4, 0.4);
  return {
    group, wheels, length: 14.5, bogieSpacing: 8.8, topY: 4.2,
    smokeType: 'diesel', isLoco: true, // electric — no stack, never smokes
    cabPos: new THREE.Vector3(0, 3.15, 4.8),
    seat: { x: 1.1, y: 1.3, z: 4.5 },
  };
}

export function buildHiTechCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.55, 0.42, 13.2), color: HT_DARK, y: 0.95 },
    { geo: B(2.62, 0.18, 13.22), color: HT_GLOW, y: 0.78 },
    { geo: taperBoxGeo(2.5, 12.4, 2.35, 12.4, 2.35), color: HT_BODY, y: 2.45 },
    { geo: B(2.54, 0.22, 12.42), color: HT_GLOW, y: 1.55 },
    { geo: B(2.56, 0.48, 11.6), color: HT_DARK, y: 3.15 },
    { geo: roofGeo(2.35, 0.32, 12.2), color: HT_PANEL, y: 3.65 },
    { geo: B(1.2, 0.12, 4.0), color: HT_DARK, y: 3.9 },
    // glowing door frames
    { geo: B(2.66, 1.55, 0.95), color: HT_PANEL, y: 2.25, z: 5.0 },
    { geo: B(2.66, 1.55, 0.95), color: HT_PANEL, y: 2.25, z: -5.0 },
    { geo: B(2.68, 0.1, 0.97), color: HT_GLOW, y: 3.05, z: 5.0 },
    { geo: B(2.68, 0.1, 0.97), color: HT_GLOW, y: 3.05, z: -5.0 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.4);
  addBogie(group, wheels, -4.2, 0.4);
  return { group, wheels, length: 13.5, bogieSpacing: 8.4, topY: 4.0, seat: { x: 1.05, y: 1.3, z: 5.0 } };
}
