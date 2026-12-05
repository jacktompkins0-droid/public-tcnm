// stock3.js — even more low-poly locomotive & car builders for special trains.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { buildLogCar as realLogCar3 } from './freightcars.js';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail, buildSpeedElectric } from './gfx/speedtrain.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildBoxcar as realBoxcar, buildOpenHopper as realOpenHopper, buildCoveredHopper as realCoveredHopper } from './freightcars.js';
import { buildCenterCab } from './centercab.js';
import { buildSteamIn, buildTenderIn, buildSteamer, buildSteamTender } from './steamer.js';
import { buildFUnitIn, buildCoachIn, buildChiefObservation } from './superchief.js';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { wedgeGeo, taperBoxGeo, roofGeo, domeGeo, driverGeo } from './shapes.js';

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
const wheelMat = WHEEL_MAT;
const rodMat = ROD_MAT;

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  mesh.castShadow = true;
  return mesh;
}

// standard two-axle freight/passenger bogie at local z position
function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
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
export { buildShay } from './shay.js';   // the Shay has its own file (a real geared engine: cylinders, line shaft, bevel gears)
function buildShay__old() {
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
export function buildLogDisconnect(...a) { const o = buildLogDisconnect__old(...a); return adopt(o, realLogCar3(), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildLogDisconnect__old(i = 0) {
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
  return buildFUnitIn({ body: 0xcfe3ee, accent: 0x1a3a8f, number: '12' });   // streamlined cab unit, ice blue with the navy band
}

// matching ice-blue ski coach with a roof rack full of bright skis
const SKI_COLORS = [0xd1322a, 0xf2c12e, 0x2a9d4b, 0xe06a9a];
export function buildSkiCoach() {
  const car = buildCoachIn({ body: 0xcfe3ee, stripe: 0x1a3a8f, roof: 0xf1f3f5 });
  const top = car.topY;
  const parts = [                                  // roof rack rails and crossbars, with the skis on it
    { geo: B(0.08, 0.08, 8.5), color: 0x2c2f33, x: 0.8, y: top + 0.12 },
    { geo: B(0.08, 0.08, 8.5), color: 0x2c2f33, x: -0.8, y: top + 0.12 },
  ];
  for (const z of [3.4, 0, -3.4]) parts.push({ geo: B(1.7, 0.06, 0.12), color: 0x2c2f33, y: top + 0.1, z });
  for (let k = 0; k < 4; k++) {
    const cc = SKI_COLORS[k % SKI_COLORS.length];
    const x = -0.6 + 0.4 * k;
    const z = (k % 2 === 0 ? -0.7 : 0.8) + 0.3 * (k - 1.5);
    for (const d of [-0.08, 0.08]) parts.push({ geo: B(0.11, 0.05, 2.9), color: cc, x: x + d, y: top + 0.19, z });
  }
  car.group.add(bodyMesh(parts));
  car.topY = top + 0.3;
  return car;
}

// =============================== GULF BREEZE ================================
// beach excursion center-cab switcher: teal & cream, striped awnings, gull roof
export function buildGulfBreeze() {
  return buildCenterCab({ length: 10, color: TEAL, accent: CREAM, number: '5' });   // the beach line's centre-cab switcher, teal and cream
}

// open-air excursion canopy car: posts + low railing, benches, striped canvas
const CANOPY_PAIRS = [[TEAL, CREAM], [0xe2725b, CREAM], [0xf2c12e, SNOW]];
export function buildCanopyCar(...a) { const o = buildCanopyCar__old(...a); return onRealFlat(o, { deck: 0x8a6a48 }); }   // on a real body (gfx/rebody.js)
function buildCanopyCar__old(i = 0) {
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
  return buildSteamIn({ boiler: 0x2452b0, cab: 0x1c3f8c, number: '36' });   // a real steam engine in bluebonnet blue
}

export function buildBluebonnetTender() {
  return buildTenderIn({ body: 0x1c3f8c, accent: 0xf1f3f5, number: '36' });
}

// =============================== BUDD RDC ===================================
// silver self-propelled railbus: fluted sides, windshields both ends,
// drivable AND rideable
export function buildRDC() {
  // the self-propelled silver rail car: a real streamlined coach body with its engine blister on the roof,
  // a headlight and horns at the front. Drive it and ride it.
  const car = buildCoachIn({ body: 0xc9cdd2, stripe: 0xc8102e, roof: 0x9aa0a7 });
  const top = car.topY, half = car.length / 2;
  const parts = [
    { geo: B(1.5, 0.3, 3.4), color: 0x8d939a, y: top + 0.1, z: -0.6 },                // radiator blister
    { geo: B(1.3, 0.04, 3.0), color: 0x3a3e44, y: top + 0.27, z: -0.6 },
    { geo: C(0.13, 0.08, 14), color: 0xfff6cc, y: top - 0.25, z: half - 0.02, rx: Math.PI / 2 },   // headlight
    { geo: C(0.15, 0.06, 14), color: 0x2c2f33, y: top - 0.25, z: half - 0.04, rx: Math.PI / 2 },
  ];
  hornParts(parts, 0.35, top + 0.02, half - 1.2);
  car.group.add(bodyMesh(parts));
  car.topY = top + 0.3;
  car.stack = new THREE.Vector3(0, top + 0.35, -1.4); car.smokeType = 'diesel'; car.isLoco = true;
  car.cabPos = new THREE.Vector3(0, 3.0, half - 0.9);
  return car;
}

// =============================== ICE REEFER =================================
// colorful billboard reefer: bright body, white roof, ice hatches, painted panel
const REEFER_BODY = [0xf57f17, 0xf2c12e, 0x3f9b46];
const REEFER_PANEL = [0xffb45e, 0xf9dd7a, 0x7cc983];
const REEFER_DOOR = [0xc96510, 0xcfa117, 0x2f7d38];
export function buildReefer(i = 0) {
  return realBoxcar(REEFER_BODY[((i % 3) + 3) % 3]);   // a real insulated box car in the bright reefer colours
}

// =============================== STOCK CAR ==================================
// brown cattle car with slatted sides and two cows peeking out. Moo.
export function buildStockCar(...a) { const o = buildStockCar__old(...a); return adopt(o, realBoxcar(0x6b3f26), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildStockCar__old() {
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
  return realOpenHopper(0x7e3b26, '6120', 8, 0xd9b77a);   // open hopper heaped with wood chips
}

// =============================== OBSERVATION ================================
// streamlined observation coach: silver, red stripe, rounded rear end,
// open brass-railed platform with a lit drumhead — ride at the very back
export function buildObservation() {
  return buildChiefObservation();   // the round-end observation car, silver with the red line
}

// =============================== BULLET TRAIN ================================
// the Lone Star Bullet: a sleek shinkansen-style high-speed set. Boarding
// opens the Bullet Express lounge (bulletlounge.js) — main line only; those
// long noses do NOT like mountain curves.
export function buildBullet() {
  // the Lone Star Bullet: white with the blue line, a long nose
  return Object.assign(buildSpeedLead({ body: 0xf4f6f8, stripe: 0x1a4fb0, skirt: 0xcfd6dd, roof: 0xdfe3e8 }), { bulletExpress: true });
}

export const buildBulletTail = () => Object.assign(buildSpeedTail({ body: 0xf4f6f8, stripe: 0x1a4fb0, skirt: 0xcfd6dd, roof: 0xdfe3e8 }), { seat: { x: 1.05, y: 1.3, z: 4.0 }, bulletExpress: true });
export const buildHiTechTail = () => Object.assign(buildSpeedTail({ body: 0xc3c9d0, stripe: 0x2fd6e6, skirt: 0x2a2f36, roof: 0x8f969e, nose: { len: 7.6, drop: 0.93, pw: 1.35 } }), { seat: { x: 1.05, y: 1.3, z: 4.0 } });
export function buildBulletCar() {
  return Object.assign(buildSpeedCar({ body: 0xf4f6f8, stripe: 0x1a4fb0, skirt: 0xcfd6dd, roof: 0xdfe3e8 }), { seat: { x: 1.05, y: 1.3, z: 5.0 }, bulletExpress: true });
}

// ============================ NOVA HIGH-TECH SET ============================
// futuristic maglev-style express: silver body, cyan energy glow, tall roof
// panels, and a needle nose. Faster than almost anything on the railroad.
const HT_BODY = 0xd4dbe6;
const HT_DARK = 0x1a2230;
const HT_GLOW = 0x3de0ff;
const HT_PANEL = 0x6a7a90;

export function buildHiTechLoco() {
  // the Nova set: silver with a cyan line, a longer, lower needle nose
  return Object.assign(buildSpeedLead({ body: 0xc3c9d0, stripe: 0x2fd6e6, skirt: 0x2a2f36, roof: 0x8f969e, nose: { len: 7.6, drop: 0.93, pw: 1.35 } }), { seat: { x: 1.1, y: 1.3, z: -4.5 } });
}

export function buildHiTechCar() {
  return Object.assign(buildSpeedCar({ body: 0xc3c9d0, stripe: 0x2fd6e6, skirt: 0x2a2f36, roof: 0x8f969e }), { seat: { x: 1.05, y: 1.3, z: 5.0 } });
}
