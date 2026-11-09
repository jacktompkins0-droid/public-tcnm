// stock2.js — more low-poly locomotive & car builders for special trains.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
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

// --- local helpers (same pattern as stock.js) --------------------------------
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

// =============================== K-36 ======================================
// Durango & Silverton style K-36 2-8-2: all-black narrow gauge mikado
export function buildK36() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.4, 0.35, 11.5), color: BLACK, y: 1.0 },                          // frame
    { geo: C(0.98, 7.0, 12), color: BLACK, y: 2.1, z: 1.2, rx: Math.PI / 2 },   // boiler
    // boiler bands: thin proud hoops so the barrel reads riveted
    { geo: C(1.0, 0.1, 12), color: BRASS, y: 2.1, z: -1.0, rx: Math.PI / 2 },
    { geo: C(1.0, 0.1, 12), color: BRASS, y: 2.1, z: 1.6, rx: Math.PI / 2 },
    { geo: C(1.0, 0.1, 12), color: BRASS, y: 2.1, z: 3.4, rx: Math.PI / 2 },
    { geo: C(1.02, 1.3, 12), color: 0x3c3c40, y: 2.1, z: 5.0, rx: Math.PI / 2 }, // smokebox
    { geo: C(0.94, 0.14, 12), color: 0x2a2a2e, y: 2.1, z: 5.66, rx: Math.PI / 2 }, // proud smokebox face
    { geo: B(0.34, 0.42, 0.1), color: BRASS, y: 2.1, z: 5.74 },                 // number plate
    { geo: C(0.3, 1.0, 8), color: BLACK, y: 3.5, z: 5.0 },                      // stack
    { geo: C(0.4, 0.22, 8), color: BLACK, y: 4.0, z: 5.0 },                     // flared stack cap
    // domes: drum + hemisphere cap instead of bare cans
    { geo: C(0.5, 0.45, 10), color: BLACK, y: 3.27, z: 2.4 },                   // steam dome
    { geo: domeGeo(0.5, 10), color: BLACK, y: 3.49, z: 2.4 },
    { geo: C(0.44, 0.4, 10), color: BLACK, y: 3.22, z: 0.6 },                   // sand dome
    { geo: domeGeo(0.44, 10), color: BLACK, y: 3.42, z: 0.6 },
    { geo: B(2.6, 2.3, 2.3), color: BLACK, y: 2.6, z: -3.0 },                   // cab
    { geo: B(1.7, 0.5, 0.08), color: DARKGLASS, y: 3.15, z: -1.86 },
    { geo: B(1.4, 0.42, 0.06), color: DARKGLASS, y: 3.05, z: -4.14 },
    { geo: B(0.08, 0.62, 1.15), color: 0xe8e8e0, x: 1.32, y: 3.05, z: -3.0 },
    { geo: B(0.08, 0.62, 1.15), color: 0xe8e8e0, x: -1.32, y: 3.05, z: -3.0 },
    { geo: B(0.06, 0.46, 1.0), color: DARKGLASS, x: 1.36, y: 3.05, z: -3.0 },
    { geo: B(0.06, 0.46, 1.0), color: DARKGLASS, x: -1.36, y: 3.05, z: -3.0 },
    { geo: roofGeo(2.9, 0.45, 2.7), color: BLACK, y: 3.75, z: -3.0 },           // rounded cab roof
    { geo: B(0.65, 0.65, 0.4), color: 0x2a2a2e, y: 3.0, z: 5.6 },               // big square headlight box
    { geo: B(0.46, 0.46, 0.12), color: HEADLIGHT, y: 3.0, z: 5.82 },            // lens
    { geo: taperBoxGeo(2.4, 0.7, 1.1, 0.5, 0.95), color: BLACK, y: 0.62, z: 5.38, rx: 0.85 }, // cowcatcher
    { geo: B(0.16, 0.55, 0.16), color: BRASS, y: 3.35, z: 1.6 },                // whistle
    { geo: B(0.9, 0.4, 6.4), color: 0x2c2c30, y: 1.45, x: 1.15, z: 0.6 },       // running board
    { geo: B(0.9, 0.4, 6.4), color: 0x2c2c30, y: 1.45, x: -1.15, z: 0.6 },
    // handrails along the boiler — a thin silver line per side
    { geo: C(0.035, 5.4, 6), color: 0x8a8a92, x: 1.02, y: 2.95, z: 1.4, rx: Math.PI / 2 },
    { geo: C(0.035, 5.4, 6), color: 0x8a8a92, x: -1.02, y: 2.95, z: 1.4, rx: Math.PI / 2 },
    // steam cylinders ahead of the front drivers
    { geo: C(0.38, 1.3, 10), color: 0x2c2c30, x: 0.62, y: 1.15, z: 3.2, rx: Math.PI / 2 },
    { geo: C(0.38, 1.3, 10), color: 0x2c2c30, x: -0.62, y: 1.15, z: 3.2, rx: Math.PI / 2 },
  ];
  group.add(bodyMesh(parts));
  // 2-8-2: four big spoked drivers per side with rods, pilot + trailing wheels
  addDriverSet(group, wheels, rods, 0.6, 0.62, [-1.8, -0.6, 0.6, 1.8], 4.1);
  addSmallWheels(group, wheels, 4.8, 0.3);
  addSmallWheels(group, wheels, -4.6, 0.3);
  return {
    group, wheels, rods, length: 12, bogieSpacing: 7.5, topY: 3.6,
    stack: new THREE.Vector3(0, 4.2, 5.0), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.4, -3.0),
  };
}

export function buildK36Tender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 6.6), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 6.4), color: BLACK, y: 2.15 },
    { geo: B(2.54, 0.18, 6.42), color: GOLD, y: 2.55 },                          // gold stripe
    { geo: taperBoxGeo(2.5, 6.4, 2.78, 6.56, 0.45), color: BLACK, y: 3.37 },     // flared top lip
    { geo: taperBoxGeo(2.2, 3.6, 1.4, 2.2, 0.55), color: 0x1c1c1e, y: 3.5, z: 0.8 },  // coal heap
    { geo: taperBoxGeo(1.3, 2.0, 0.5, 0.8, 0.35), color: 0x141416, y: 3.85, z: 0.8 }, // coal peak
    { geo: B(2.3, 0.2, 2.6), color: BLACK, y: 3.25, z: -1.9 },                   // water deck
    // rear ladder for the brave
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

// Durango & Silverton open-air tourist coach: bright orange, open windows
export function buildDSCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const ORANGE = 0xf57f17;
  const parts = [
    { geo: B(2.4, 0.3, 11), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.2, 9.8), color: ORANGE, y: 2.3 },             // body
    { geo: B(2.66, 1.0, 9.0), color: 0x2a2218, y: 2.6 },          // open window band (dark)
    { geo: roofGeo(2.85, 0.26, 10.4), color: 0x5b3a28, y: 3.4 },  // curved brown roof
    { geo: B(1.6, 0.26, 10.6), color: 0x3a2c1c, y: 3.7 },         // clerestory window strip
    { geo: roofGeo(1.9, 0.2, 10.8, 8), color: 0x6e4a30, y: 3.82 },// clerestory cap
    { geo: B(2.3, 0.25, 0.8), color: BLACK, y: 1.15, z: 5.1 },    // end platforms
    { geo: B(2.3, 0.25, 0.8), color: BLACK, y: 1.15, z: -5.1 },
  ];
  // window posts (orange gaps in the open band)
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.68, 1.02, 0.26), color: ORANGE, y: 2.6, z: i * 1.2 + 0.6 });
  }
  // little end railings so nobody falls off the platforms
  for (const ze of [5.42, -5.42]) {
    parts.push({ geo: B(2.14, 0.08, 0.08), color: 0x5b3a28, y: 1.85, z: ze });
    parts.push({ geo: B(0.07, 0.55, 0.07), color: 0x5b3a28, x: 1.0, y: 1.55, z: ze });
    parts.push({ geo: B(0.07, 0.55, 0.07), color: 0x5b3a28, x: -1.0, y: 1.55, z: ze });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.8, 0.36);
  addBogie(group, wheels, -3.8, 0.36);
  return { group, wheels, length: 11, bogieSpacing: 7.6, topY: 3.85, seat: { x: 1.1, y: 1.25, z: 5.1 } };
}

// Open-air car for the back of the Durango train. Benches, no roof.
export function buildDSOpenAir() {
  const group = new THREE.Group();
  const wheels = [];
  const ORANGE = 0xf57f17;
  const parts = [
    { geo: B(2.4, 0.3, 11), color: BLACK, y: 1.0 },
    { geo: B(2.5, 0.7, 10.2), color: ORANGE, y: 1.45 },
    { geo: B(2.2, 0.35, 8.6), color: 0x6b4a2e, y: 1.85 },
    { geo: B(0.12, 0.7, 10.2), color: ORANGE, x: 1.2, y: 1.9 },
    { geo: B(0.12, 0.7, 10.2), color: ORANGE, x: -1.2, y: 1.9 },
  ];
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.0, 0.28, 0.7), color: 0xc4a574, y: 2.05, z: i * 1.25 });
    parts.push({ geo: B(2.0, 0.45, 0.12), color: 0x8a6238, y: 2.3, z: i * 1.25 - 0.28 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.8, 0.36);
  addBogie(group, wheels, -3.8, 0.36);
  return { group, wheels, length: 11, bogieSpacing: 7.6, topY: 2.6, seat: { x: 0.4, y: 1.35, z: -4.2 } };
}

// =============================== TEXAS SPECIAL ==============================
// "Texas Special" streamlined F-unit: bright red with stainless flanks
export function buildTexasSpecialLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xce1126;
  const parts = [
    { geo: B(2.7, 0.5, 13), color: DARK, y: 1.0 },
    { geo: B(2.7, 3.0, 11.4), color: RED, y: 2.75, z: -0.7 },               // carbody
    { geo: B(2.76, 0.7, 11.4), color: SILVER, y: 1.7, z: -0.7 },            // stainless lower flank band
    { geo: B(2.76, 0.18, 11.4), color: 0xb8bcc4, y: 2.12, z: -0.7 },        // fluting pinstripe
    // bulldog nose: vertical lower lip + backward-sloping brow
    { geo: taperBoxGeo(2.7, 1.5, 2.35, 1.35, 1.8, 0.05), color: RED, y: 2.0, z: 5.7 },
    { geo: taperBoxGeo(2.35, 1.35, 1.9, 0.6, 1.3, -0.45), color: RED, y: 3.55, z: 5.7 },
    { geo: B(1.95, 0.65, 0.18), color: DARKGLASS, y: 3.75, z: 5.92, rx: -0.57 }, // inset windshield
    { geo: B(0.55, 0.55, 0.1), color: SILVER, y: 3.4, z: 6.05, rx: -0.57 },  // headlight bezel
    { geo: B(0.42, 0.42, 0.14), color: HEADLIGHT, y: 3.4, z: 6.12, rx: -0.57 }, // headlight
    { geo: B(1.5, 0.5, 0.18), color: 0xf2c12e, y: 2.55, z: 6.38 },           // yellow nose trim wings
    { geo: B(2.2, 0.2, 0.16), color: 0xf2c12e, y: 1.45, z: 6.4 },            // yellow nose band
    { geo: roofGeo(2.7, 0.35, 10.0), color: SILVER, y: 4.25, z: -1.4 },      // rounded silver roof
    { geo: roofGeo(2.6, 0.42, 1.9), color: SILVER, y: 4.25, z: 4.55 },       // bulldog cab cap
    // roof fans: silver ring + dark inset blade disc
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -2.4 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -2.4 },
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -4.2 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -4.2 },
    { geo: C(0.2, 0.4, 8), color: BLACK, y: 4.65, z: -3.2 },                 // exhaust stack
    // horn cluster + cab step boxes
    { geo: C(0.06, 0.4, 6), color: SILVER, x: 0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: C(0.06, 0.4, 6), color: SILVER, x: -0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: 1.18, y: 0.85, z: 4.5 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: -1.18, y: 0.85, z: 4.5 },
    { geo: B(1.8, 0.95, 3.0), color: BLACK, y: 0.58, z: 0.6 },               // fuel tank
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.45);
  addBogie(group, wheels, -4.3, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.5,
    stack: new THREE.Vector3(0, 4.6, -3.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.8, 5.2),
  };
}

// matching red & silver streamliner coach with red letterboard
export function buildTexasSpecialCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xce1126;
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    // body split into belt + letterboard so the window band sits recessed
    { geo: B(2.6, 1.12, 11.6), color: SILVER, y: 1.76 },
    { geo: B(2.6, 0.56, 11.6), color: SILVER, y: 3.32 },
    { geo: B(2.5, 0.74, 10.6), color: 0x27303c, y: 2.68 },      // inset window band
    { geo: B(2.6, 0.78, 0.5), color: SILVER, y: 2.68, z: 5.55 },// solid car ends
    { geo: B(2.6, 0.78, 0.5), color: SILVER, y: 2.68, z: -5.55 },
    { geo: B(2.66, 0.42, 11.62), color: RED, y: 3.35 },         // red letterboard stripe
    { geo: B(2.66, 0.35, 11.62), color: 0xb8bcc4, y: 1.55 },    // fluting
    { geo: B(2.66, 0.32, 11.62), color: RED, y: 1.2 },          // red skirt stripe
    { geo: roofGeo(2.6, 0.42, 11.9), color: 0x9aa0a8, y: 3.6 }, // rounded roof
    // underbody gubbins between the bogies
    { geo: B(1.7, 0.6, 1.5), color: 0x2a2a2e, y: 0.7, z: 1.6 },              // battery box
    { geo: C(0.28, 2.6, 8), color: ROOF, y: 0.62, z: -1.8, rx: Math.PI / 2 },// air tank
  ];
  // silver window posts framing the recessed band
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.56, 0.78, 0.3), color: SILVER, y: 2.68, z: i * 1.5 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 3.95, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// =============================== BIG BOY ====================================
// giant articulated 4-8-8-4: two driver sets, elephant ears, twin domes
export function buildBigBoy() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.6, 0.4, 18.5), color: BLACK, y: 1.0 },                              // frame
    { geo: C(1.12, 12.5, 12), color: BLACK, y: 2.35, z: 1.5, rx: Math.PI / 2 },    // huge boiler
    // boiler bands marching down the barrel
    { geo: C(1.14, 0.1, 12), color: BRASS, y: 2.35, z: -2.8, rx: Math.PI / 2 },
    { geo: C(1.14, 0.1, 12), color: BRASS, y: 2.35, z: 1.6, rx: Math.PI / 2 },
    { geo: C(1.14, 0.1, 12), color: BRASS, y: 2.35, z: 5.4, rx: Math.PI / 2 },
    { geo: C(1.16, 1.6, 12), color: 0x3c3c40, y: 2.35, z: 8.0, rx: Math.PI / 2 },  // smokebox
    { geo: C(1.06, 0.14, 12), color: 0x2a2a2e, y: 2.35, z: 8.85, rx: Math.PI / 2 },// proud smokebox face
    { geo: B(0.4, 0.4, 0.1), color: BRASS, y: 2.35, z: 8.95 },                     // number plate
    { geo: C(0.32, 0.9, 8), color: BLACK, y: 3.95, z: 7.6 },                       // twin stacks
    { geo: C(0.32, 0.9, 8), color: BLACK, y: 3.95, z: 8.5 },
    { geo: C(0.4, 0.16, 8), color: BLACK, y: 4.42, z: 7.6 },                       // flared caps
    { geo: C(0.4, 0.16, 8), color: BLACK, y: 4.42, z: 8.5 },
    // twin domes: drum + hemisphere
    { geo: C(0.55, 0.45, 10), color: BLACK, y: 3.62, z: 3.4 },
    { geo: domeGeo(0.55, 10), color: BLACK, y: 3.84, z: 3.4 },
    { geo: C(0.5, 0.4, 10), color: BLACK, y: 3.58, z: -0.2 },
    { geo: domeGeo(0.5, 10), color: BLACK, y: 3.78, z: -0.2 },
    { geo: B(2.8, 2.4, 2.5), color: BLACK, y: 2.8, z: -8.0 },                      // cab
    { geo: B(2.1, 0.55, 0.08), color: DARKGLASS, y: 3.4, z: -6.76 },
    { geo: B(1.6, 0.46, 0.06), color: DARKGLASS, y: 3.25, z: -9.24 },
    { geo: B(0.07, 0.52, 1.25), color: DARKGLASS, x: 1.42, y: 3.35, z: -8.0 },
    { geo: B(0.07, 0.52, 1.25), color: DARKGLASS, x: -1.42, y: 3.35, z: -8.0 },
    { geo: roofGeo(3.0, 0.42, 2.8), color: BLACK, y: 4.0, z: -8.0 },               // rounded cab roof
    // elephant-ear smoke deflectors beside the smokebox
    { geo: B(0.12, 2.0, 1.7), color: 0x3c3c40, x: 1.6, y: 3.3, z: 8.0 },
    { geo: B(0.12, 2.0, 1.7), color: 0x3c3c40, x: -1.6, y: 3.3, z: 8.0 },
    { geo: B(0.65, 0.65, 0.4), color: 0x2a2a2e, y: 3.2, z: 9.0 },                  // headlight box
    { geo: B(0.46, 0.46, 0.12), color: HEADLIGHT, y: 3.2, z: 9.22 },               // lens
    { geo: taperBoxGeo(2.6, 0.8, 1.2, 0.55, 1.05), color: BLACK, y: 0.66, z: 8.78, rx: 0.85 }, // cowcatcher
    { geo: B(0.9, 0.4, 12.0), color: 0x2c2c30, y: 1.6, x: 1.3, z: 0.5 },           // running boards
    { geo: B(0.9, 0.4, 12.0), color: 0x2c2c30, y: 1.6, x: -1.3, z: 0.5 },
    { geo: B(0.16, 0.55, 0.16), color: BRASS, y: 3.7, z: 1.6 },                    // whistle
    // long handrails down each flank
    { geo: C(0.035, 9.0, 6), color: 0x8a8a92, x: 1.18, y: 3.05, z: 2.5, rx: Math.PI / 2 },
    { geo: C(0.035, 9.0, 6), color: 0x8a8a92, x: -1.18, y: 3.05, z: 2.5, rx: Math.PI / 2 },
    // TWO pairs of steam cylinders — one per articulated engine
    { geo: C(0.46, 1.6, 10), color: 0x2c2c30, x: 0.70, y: 1.2, z: 6.3, rx: Math.PI / 2 },
    { geo: C(0.46, 1.6, 10), color: 0x2c2c30, x: -0.70, y: 1.2, z: 6.3, rx: Math.PI / 2 },
    { geo: C(0.46, 1.6, 10), color: 0x2c2c30, x: 0.70, y: 1.2, z: 0.2, rx: Math.PI / 2 },
    { geo: C(0.46, 1.6, 10), color: 0x2c2c30, x: -0.70, y: 1.2, z: 0.2, rx: Math.PI / 2 },
  ];
  group.add(bodyMesh(parts));
  // TWO articulated engines: front + rear spoked driver sets, each with side rods
  addDriverSet(group, wheels, rods, 4.0, 0.6, [-1.65, -0.55, 0.55, 1.65], 4.0);
  addDriverSet(group, wheels, rods, -2.2, 0.6, [-1.65, -0.55, 0.55, 1.65], 4.0);
  addSmallWheels(group, wheels, 7.4, 0.34);
  addSmallWheels(group, wheels, -5.6, 0.34);
  addSmallWheels(group, wheels, -8.8, 0.34);
  return {
    group, wheels, rods, length: 19, bogieSpacing: 13, topY: 4.4,
    stack: new THREE.Vector3(0, 4.6, 7.8), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.7, -8.0),
  };
}

export function buildBigBoyTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.35, 9.6), color: BLACK, y: 1.0 },
    { geo: B(2.7, 2.4, 9.4), color: BLACK, y: 2.35 },
    { geo: B(2.74, 0.16, 9.42), color: 0xe8e8e0, y: 2.7 },                          // white pinstripe
    { geo: taperBoxGeo(2.7, 4.6, 3.0, 4.9, 0.45), color: BLACK, y: 3.78, z: 2.3 },  // flared coal bunker
    { geo: taperBoxGeo(2.3, 3.8, 1.1, 2.0, 0.65), color: 0x1c1c1e, y: 4.06, z: 2.3 }, // coal heap
    { geo: taperBoxGeo(1.2, 2.0, 0.5, 0.8, 0.4), color: 0x141416, y: 4.45, z: 2.3 }, // coal peak
    { geo: B(2.5, 0.45, 4.0), color: BLACK, y: 3.7, z: -2.6 },                      // water tank deck
    { geo: C(0.35, 0.15, 8), color: BLACK, y: 3.98, z: -3.4 },                      // water hatch
    // centipede skirts hiding a hundred imaginary wheels
    { geo: B(0.16, 0.62, 8.6), color: 0x1c1c1e, x: 1.37, y: 1.05 },
    { geo: B(0.16, 0.62, 8.6), color: 0x1c1c1e, x: -1.37, y: 1.05 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.2, 0.4);
  addBogie(group, wheels, -3.2, 0.4);
  return { group, wheels, length: 10, bogieSpacing: 6.4, topY: 4.1 };
}

// =============================== BUMBLEBEE ==================================
// Rio Grande "Bumblebee" F-unit: yellow, silver roof band, black stripes
export function buildBumblebee() {
  const group = new THREE.Group();
  const wheels = [];
  const YELLOW = 0xf6c211;
  const parts = [
    { geo: B(2.7, 0.5, 13), color: DARK, y: 1.0 },
    { geo: B(2.7, 3.0, 11.4), color: YELLOW, y: 2.75, z: -0.7 },           // carbody
    { geo: B(2.76, 0.45, 11.4), color: SILVER, y: 3.85, z: -0.7 },         // silver roof band
    { geo: B(2.76, 0.18, 11.4), color: BLACK, y: 3.55, z: -0.7 },          // black trim stripes
    { geo: B(2.76, 0.18, 11.4), color: BLACK, y: 1.95, z: -0.7 },
    { geo: B(2.76, 0.5, 11.4), color: BLACK, y: 1.55, z: -0.7 },           // black sill band
    // bulldog nose: vertical lower lip + backward-sloping brow
    { geo: taperBoxGeo(2.7, 1.5, 2.35, 1.35, 1.8, 0.05), color: YELLOW, y: 2.0, z: 5.7 },
    { geo: taperBoxGeo(2.35, 1.35, 1.9, 0.6, 1.3, -0.45), color: YELLOW, y: 3.55, z: 5.7 },
    { geo: B(1.95, 0.65, 0.18), color: DARKGLASS, y: 3.75, z: 5.92, rx: -0.57 }, // inset windshield
    { geo: B(0.55, 0.55, 0.1), color: BLACK, y: 3.4, z: 6.05, rx: -0.57 },  // headlight bezel
    { geo: B(0.42, 0.42, 0.14), color: HEADLIGHT, y: 3.4, z: 6.12, rx: -0.57 }, // headlight
    { geo: B(2.2, 0.22, 0.16), color: BLACK, y: 2.0, z: 6.4 },              // black nose stripe
    { geo: roofGeo(2.7, 0.35, 10.0), color: SILVER, y: 4.25, z: -1.4 },     // rounded silver roof
    { geo: roofGeo(2.6, 0.42, 1.9), color: SILVER, y: 4.25, z: 4.55 },      // bulldog cab cap
    // roof fans: ring + dark inset disc
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -2.4 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -2.4 },
    { geo: C(0.5, 0.18, 12), color: DARK, y: 4.66, z: -4.2 },
    { geo: C(0.36, 0.2, 12), color: 0x16181c, y: 4.7, z: -4.2 },
    { geo: C(0.2, 0.4, 8), color: BLACK, y: 4.65, z: -3.2 },                // exhaust stack
    // horn cluster + cab step boxes
    { geo: C(0.06, 0.4, 6), color: SILVER, x: 0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: C(0.06, 0.4, 6), color: SILVER, x: -0.12, y: 4.68, z: 2.9, rx: 1.35 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: 1.18, y: 0.85, z: 4.5 },
    { geo: B(0.55, 0.5, 0.55), color: DARK, x: -1.18, y: 0.85, z: 4.5 },
    { geo: B(1.8, 0.95, 3.0), color: BLACK, y: 0.58, z: 0.6 },              // fuel tank
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.45);
  addBogie(group, wheels, -4.3, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.5,
    stack: new THREE.Vector3(0, 4.6, -3.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.8, 5.2),
  };
}

// =============================== RPO ========================================
// dark green Railway Post Office car with white mail band & sliding doors
export function buildRPOCar() {
  const group = new THREE.Group();
  const wheels = [];
  const GREEN = 0x254d33;
  const parts = [
    { geo: B(2.4, 0.3, 11), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.4, 10.6), color: GREEN, y: 2.4 },             // body
    { geo: B(2.66, 0.55, 10.62), color: 0xe8e8e0, y: 2.95 },      // white mail band
    { geo: roofGeo(2.7, 0.36, 10.8), color: ROOF, y: 3.6 },       // curved roof
    { geo: B(2.3, 0.25, 0.7), color: BLACK, y: 1.15, z: 5.1 },    // end platforms
    { geo: B(2.3, 0.25, 0.7), color: BLACK, y: 1.15, z: -5.1 },
  ];
  // recessed sliding mail doors: dark pocket, paneled door, top rail
  for (const zd of [2.2, -2.2]) {
    parts.push({ geo: B(2.68, 1.7, 1.5), color: 0x14291b, y: 2.2, z: zd });   // door pocket
    parts.push({ geo: B(2.72, 1.5, 1.05), color: 0x1d3d28, y: 2.15, z: zd }); // door panel
    parts.push({ geo: B(2.76, 0.32, 0.45), color: GLASS, y: 2.7, z: zd });    // door window
    parts.push({ geo: B(2.8, 0.12, 1.56), color: DARK, y: 3.12, z: zd });     // door rail
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.8, 0.38);
  addBogie(group, wheels, -3.8, 0.38);
  return { group, wheels, length: 11, bogieSpacing: 7.6, topY: 3.85, seat: { x: 1.1, y: 1.25, z: 2.2 } };
}

// =============================== MINE TRAIN =================================
// tiny black & rusty mine diesel switcher
export function buildOreLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.2, 0.4, 7), color: 0x2c2c30, y: 1.0 },              // exposed frame
    { geo: B(2.2, 0.5, 0.35), color: RUST, y: 1.0, z: 3.35 },      // rusty buffer beams
    { geo: B(2.2, 0.5, 0.35), color: RUST, y: 1.0, z: -3.35 },
    { geo: B(1.7, 1.2, 3.2), color: BLACK, y: 1.9, z: 1.5 },       // little hood
    { geo: B(1.74, 0.3, 3.22), color: RUST, y: 1.55, z: 1.5 },     // rust streak
    { geo: roofGeo(1.72, 0.26, 3.2, 8), color: RUST, y: 2.5, z: 1.5 }, // rounded rusty hood top
    { geo: B(1.2, 0.6, 0.14), color: 0x202024, y: 1.7, z: 3.12 },  // radiator grille
    { geo: B(2.2, 1.5, 1.8), color: 0x2a2a2e, y: 2.05, z: -1.6 },  // low cab
    { geo: B(2.24, 0.45, 1.2), color: GLASS, y: 2.4, z: -1.6 },    // windows
    { geo: roofGeo(2.5, 0.3, 2.0, 8), color: RUST, y: 2.8, z: -1.6 }, // rusty curved cab roof
    { geo: C(0.12, 0.7, 6), color: BLACK, y: 2.95, z: 2.3 },       // exhaust stack
    { geo: C(0.2, 0.1, 6), color: BLACK, y: 3.28, z: 2.3 },        // stack cap
    { geo: B(0.42, 0.26, 0.16), color: HEADLIGHT, y: 2.2, z: 3.14 }, // headlight
    { geo: B(0.12, 0.9, 0.12), color: DARK, x: 1.0, y: 1.65, z: 3.4 },  // grab irons
    { geo: B(0.12, 0.9, 0.12), color: DARK, x: -1.0, y: 1.65, z: 3.4 },
  ];
  // skinny handrails hugging the hood
  for (const side of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 2.9), color: 0x1c1c1e, x: side * 0.92, y: 2.25, z: 1.5 });
    for (const zs of [0.4, 1.5, 2.6]) {
      parts.push({ geo: B(0.05, 0.45, 0.05), color: 0x1c1c1e, x: side * 0.92, y: 2.0, z: zs });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.0, 0.35);
  addBogie(group, wheels, -2.0, 0.35);
  return {
    group, wheels, length: 7, bogieSpacing: 4, topY: 3.0,
    stack: new THREE.Vector3(0, 3.3, 2.3), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.8, -1.6),
  };
}

// small ore hopper: gold ore on even cars, gray rock otherwise
export function buildOreHopper(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const loadColor = i % 2 === 0 ? 0xffd23f : 0x8d8d92; // glittering gold / gray rock
  const parts = [
    { geo: B(2.3, 0.3, 6), color: BLACK, y: 1.0 },
    { geo: taperBoxGeo(2.0, 4.4, 2.6, 5.2, 1.6), color: RUST, y: 2.15 },      // flared hopper tub
    { geo: B(2.3, 1.1, 1.5), color: RUST, y: 1.5, z: 2.35, rx: -0.5 },        // angled end sheets
    { geo: B(2.3, 1.1, 1.5), color: RUST, y: 1.5, z: -2.35, rx: 0.5 },
    { geo: taperBoxGeo(0.9, 0.7, 1.8, 1.3, 0.7), color: RUST, y: 1.0, z: 1.0 },  // discharge chutes
    { geo: taperBoxGeo(0.9, 0.7, 1.8, 1.3, 0.7), color: RUST, y: 1.0, z: -1.0 },
    { geo: B(2.7, 0.16, 5.3), color: 0x6e3a20, y: 2.96 },                     // top rim
    { geo: B(0.14, 1.6, 5.0), color: 0x6e3a20, x: 1.21, y: 2.15, rz: -0.18 }, // leaning side ribs
    { geo: B(0.14, 1.6, 5.0), color: 0x6e3a20, x: -1.21, y: 2.15, rz: 0.18 },
    { geo: taperBoxGeo(1.8, 4.0, 0.8, 2.0, 0.7), color: loadColor, y: 2.95 }, // heaped ore load
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 1.9, 0.34);
  addBogie(group, wheels, -1.9, 0.34);
  return { group, wheels, length: 6, bogieSpacing: 3.8, topY: 3.35 };
}

// =============================== ELECTRIC ===================================
// Tesla-style electric loco: pearl aero body, one wraparound glass canopy,
// LED light bars, flush door grooves, aero wheel covers, low folded pantograph
export function buildElectricLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const PEARL = 0xf7f6f2;
  const SEAM = 0xe2e1dc;    // slightly darker pearl for flush door grooves
  const REDLINE = 0xd61f2c;
  const CANOPY = 0x15181d;  // continuous black glass
  const SKIRT = 0x1b1c1f;
  const PANTO = 0x26282c;
  const parts = [
    { geo: B(2.3, 0.5, 11.8), color: DARK, y: 1.05 },                        // underframe
    { geo: B(2.66, 0.6, 11.4), color: SKIRT, y: 1.45 },                      // black lower aero skirt
    { geo: taperBoxGeo(2.6, 9.0, 2.25, 9.0, 2.1), color: PEARL, y: 2.65 },   // smooth shoulder-tapered hull
    // body-colored aero noses (no grille), drooping smoothly to each tip
    { geo: taperBoxGeo(2.6, 2.1, 1.9, 1.1, 1.5, 0.35), color: PEARL, y: 2.65, z: 5.25, rx: Math.PI / 2 },
    { geo: taperBoxGeo(2.6, 2.1, 1.9, 1.1, 1.5, -0.35), color: PEARL, y: 2.65, z: -5.25, rx: -Math.PI / 2 },
    // one continuous glass canopy: side band + roof glass + raked windshields
    { geo: B(2.4, 0.6, 9.0), color: CANOPY, y: 3.3 },                        // dark band, nose to tail
    { geo: B(1.9, 0.08, 9.0), color: CANOPY, y: 3.73 },                      // glass roof panel
    { geo: B(2.0, 1.0, 0.12), color: CANOPY, y: 3.49, z: 4.98, rx: -1.055 }, // windshield slopes
    { geo: B(2.0, 1.0, 0.12), color: CANOPY, y: 3.49, z: -4.98, rx: 1.055 },
    { geo: B(2.64, 0.09, 10.9), color: REDLINE, y: 1.84 },                   // red accent line above the skirt
    // slim LED headlights + thin red tail-light bar across the rear
    { geo: B(0.62, 0.08, 0.12), color: HEADLIGHT, x: 0.45, y: 2.6, z: 5.96 },
    { geo: B(0.62, 0.08, 0.12), color: HEADLIGHT, x: -0.45, y: 2.6, z: 5.96 },
    { geo: B(1.7, 0.08, 0.12), color: 0xff2433, y: 2.6, z: -5.96 },
    // tiny red T-badge hint: a little triangle of boxes laid on the nose slope
    { geo: B(0.34, 0.05, 0.1), color: REDLINE, y: 3.17, z: 5.5, rx: 0.515 },
    { geo: B(0.2, 0.05, 0.1), color: REDLINE, y: 3.1, z: 5.63, rx: 0.515 },
    { geo: B(0.09, 0.05, 0.18), color: REDLINE, y: 3.01, z: 5.78, rx: 0.515 },
    // low-profile folded pantograph hugging the glass roof
    { geo: B(1.1, 0.07, 1.1), color: PANTO, y: 3.81, z: -2.1 },              // base plank
    { geo: C(0.05, 0.12, 6), color: PANTO, x: 0.34, y: 3.9, z: -2.5 },       // insulators
    { geo: C(0.05, 0.12, 6), color: PANTO, x: -0.34, y: 3.9, z: -2.5 },
    { geo: C(0.032, 1.0, 6), color: PANTO, x: 0.3, y: 4.03, z: -2.05, rx: 1.44 },   // folded lower arms
    { geo: C(0.032, 1.0, 6), color: PANTO, x: -0.3, y: 4.03, z: -2.05, rx: 1.44 },
    { geo: C(0.028, 0.96, 6), color: PANTO, x: 0.3, y: 4.16, z: -2.03, rx: -1.47 }, // folded upper arms
    { geo: C(0.028, 0.96, 6), color: PANTO, x: -0.3, y: 4.16, z: -2.03, rx: -1.47 },
    { geo: C(0.03, 0.68, 6), color: PANTO, y: 4.1, z: -1.55, rz: Math.PI / 2 },     // knee tube
    { geo: B(1.5, 0.05, 0.2), color: PANTO, y: 4.23, z: -2.5 },              // contact shoe
  ];
  // flush door-line grooves + aero bogie fairings with flat disc wheel covers
  for (const side of [-1, 1]) {
    for (const zg of [-3.3, -1.15, 1.15, 3.3]) {
      parts.push({ geo: B(0.05, 1.05, 0.07), color: SEAM, x: side * 1.225, y: 2.42, z: zg, rz: side * 0.083 });
    }
    for (const bz of [4.2, -4.2]) {
      parts.push({ geo: B(0.07, 0.55, 2.8), color: SKIRT, x: side * 1.3, y: 0.95, z: bz });
      for (const dz of [-0.75, 0.75]) {
        parts.push({ geo: C(0.45, 0.06, 12), color: SKIRT, x: side * 1.35, y: 0.55, z: bz + dz, rz: Math.PI / 2 });
      }
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.42);
  addBogie(group, wheels, -4.2, 0.42);
  return {
    group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.7,
    smokeType: 'diesel', isLoco: true, // no stack: electrics never smoke
    cabPos: new THREE.Vector3(0, 3.3, 5.0),
  };
}

// open two-deck autorack loaded with 4 little Tesla-ish cars
const AUTO_COLORS = [0xd1322a, 0xf4f4f6, 0x1d1d22, 0x2a5bd7]; // red/white/black/blue
export function buildAutorack(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.5, 13), color: 0x2c2c30, y: 1.05 },              // frame / lower deck
    { geo: B(2.6, 0.18, 12.4), color: 0x4a4a50, y: 2.9 },            // upper deck
    { geo: B(0.14, 0.14, 12.8), color: ROOF, x: 1.3, y: 4.4 },       // top rails
    { geo: B(0.14, 0.14, 12.8), color: ROOF, x: -1.3, y: 4.4 },
  ];
  // open side posts
  for (const z of [-6.2, -2.0, 2.0, 6.2]) {
    parts.push({ geo: B(0.16, 3.1, 0.16), color: ROOF, x: 1.3, y: 2.85, z });
    parts.push({ geo: B(0.16, 3.1, 0.16), color: ROOF, x: -1.3, y: 2.85, z });
  }
  // four little Teslas: smooth aero body, glass canopy, LED bars, disc wheels
  let carIdx = 0;
  for (const y0 of [1.3, 2.99]) {
    for (const z0 of [-2.9, 2.9]) {
      const cc = AUTO_COLORS[(i + carIdx) % AUTO_COLORS.length];
      const yb = y0 + 0.42;
      // low aero skirt + tapered body
      parts.push({ geo: B(1.48, 0.12, 2.85), color: 0x1a1b1f, y: y0 + 0.18, z: z0 });
      parts.push({ geo: taperBoxGeo(1.48, 2.4, 1.35, 2.2, 0.38), color: cc, y: yb, z: z0 - 0.05 });
      // smooth nose (no grille)
      parts.push({ geo: wedgeGeo(1.45, 0.32, 0.55), color: cc, y: y0 + 0.4, z: z0 + 1.25 });
      // continuous dark glass canopy + roof strip
      parts.push({ geo: taperBoxGeo(1.22, 1.45, 1.1, 1.3, 0.38), color: 0x12161c, y: y0 + 0.78, z: z0 - 0.1 });
      parts.push({ geo: B(1.1, 0.05, 1.35), color: 0x12161c, y: y0 + 0.98, z: z0 - 0.12 });
      // full-width LED headlight + continuous red taillight bar
      parts.push({ geo: B(1.25, 0.05, 0.06), color: 0xf5f7ff, y: y0 + 0.38, z: z0 + 1.42 });
      parts.push({ geo: B(1.22, 0.06, 0.06), color: 0xff2433, y: y0 + 0.48, z: z0 - 1.42 });
      // thin red accent line
      parts.push({ geo: B(1.5, 0.03, 2.5), color: 0xe82127, y: y0 + 0.28, z: z0 });
      // aero disc wheels
      for (const dz of [-0.95, 0.95]) {
        for (const dx of [-0.62, 0.62]) {
          parts.push({ geo: C(0.22, 0.16, 10), color: 0x121214, x: dx, y: y0 + 0.22, z: z0 + dz, rz: Math.PI / 2 });
          parts.push({ geo: C(0.16, 0.08, 10), color: 0x2a2c32, x: dx, y: y0 + 0.22, z: z0 + dz, rz: Math.PI / 2 });
        }
      }
      carIdx++;
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.6, 0.38);
  addBogie(group, wheels, -4.6, 0.38);
  return { group, wheels, length: 13, bogieSpacing: 9.2, topY: 4.5 };
}

// =============================== CARNIVAL ===================================
// carnival steam tractor: cherry red, gold bands, striped awning over the cab
export function buildCarnivalLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const CHERRY = 0xc4151c;
  const parts = [
    { geo: B(2.2, 0.35, 8.6), color: 0x2c2c30, y: 0.95 },                          // frame
    { geo: C(0.85, 4.6, 12), color: CHERRY, y: 2.0, z: 1.2, rx: Math.PI / 2 },     // boiler
    // gold bands all down the barrel — maximum circus
    { geo: C(0.87, 0.12, 12), color: GOLD, y: 2.0, z: -0.4, rx: Math.PI / 2 },
    { geo: C(0.87, 0.12, 12), color: GOLD, y: 2.0, z: 1.0, rx: Math.PI / 2 },
    { geo: C(0.87, 0.12, 12), color: GOLD, y: 2.0, z: 2.4, rx: Math.PI / 2 },
    { geo: C(0.88, 0.9, 12), color: BLACK, y: 2.0, z: 3.9, rx: Math.PI / 2 },      // smokebox
    { geo: C(0.92, 0.1, 12), color: GOLD, y: 2.0, z: 4.3, rx: Math.PI / 2 },       // gold smokebox ring
    { geo: C(0.22, 1.4, 8), color: BLACK, y: 3.5, z: 3.9 },                        // tall stack
    { geo: C(0.32, 0.22, 8), color: GOLD, y: 4.25, z: 3.9 },                       // gold stack cap
    { geo: C(0.4, 0.35, 10), color: GOLD, y: 2.95, z: 0.8 },                       // brass dome drum
    { geo: domeGeo(0.4, 10), color: GOLD, y: 3.12, z: 0.8 },                       // brass dome cap
    { geo: B(0.12, 0.4, 0.12), color: BRASS, y: 3.0, z: 1.6 },                     // tiny whistle
    { geo: B(2.3, 1.4, 2.0), color: CHERRY, y: 1.9, z: -2.6 },                     // open cab base
    { geo: B(0.7, 0.6, 0.44), color: GOLD, y: 2.35, z: 4.2 },                      // fancy headlamp
    { geo: B(0.4, 0.35, 0.1), color: HEADLIGHT, y: 2.35, z: 4.45 },                // lens
    // awning poles
    { geo: B(0.1, 1.7, 0.1), color: GOLD, x: 1.05, y: 3.4, z: -1.7 },
    { geo: B(0.1, 1.7, 0.1), color: GOLD, x: -1.05, y: 3.4, z: -1.7 },
    { geo: B(0.1, 1.7, 0.1), color: GOLD, x: 1.05, y: 3.4, z: -3.5 },
    { geo: B(0.1, 1.7, 0.1), color: GOLD, x: -1.05, y: 3.4, z: -3.5 },
  ];
  // striped awning canopy (alternating red / cream strips)
  for (let k = 0; k < 5; k++) {
    const x = -1.04 + 0.52 * k;
    parts.push({ geo: B(0.52, 0.14, 2.6), color: k % 2 === 0 ? CHERRY : CREAM, x, y: 4.3, z: -2.6 });
  }
  // scalloped fringe dangling from every awning edge
  for (let k = 0; k < 9; k++) {
    const fc = k % 2 === 0 ? CREAM : CHERRY;
    const x = -1.16 + 0.29 * k;
    parts.push({ geo: B(0.28, 0.12, 0.1), color: fc, x, y: 4.18, z: -1.34 });
    parts.push({ geo: B(0.28, 0.12, 0.1), color: fc, x, y: 4.18, z: -3.86 });
    const z = -1.42 - 0.295 * k;
    parts.push({ geo: B(0.1, 0.12, 0.28), color: fc, x: 1.34, y: 4.18, z });
    parts.push({ geo: B(0.1, 0.12, 0.28), color: fc, x: -1.34, y: 4.18, z });
  }
  group.add(bodyMesh(parts));
  // two big spoked drivers per side with a rod, small wheels up front
  addDriverSet(group, wheels, rods, -2.25, 0.66, [-0.75, 0.75], 2.1);
  addSmallWheels(group, wheels, 2.4, 0.3);
  addSmallWheels(group, wheels, 3.6, 0.3);
  return {
    group, wheels, rods, length: 9, bogieSpacing: 5.5, topY: 4.4,
    stack: new THREE.Vector3(0, 4.5, 3.9), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.0, -2.6),
  };
}

// carnival cars: 0 = striped circus boxcar, 1 = carousel flat, 2 = animal cage
export function buildCarnivalCar(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const variant = ((i % 3) + 3) % 3;
  const CHERRY = 0xc4151c;
  const CIRCUSYELLOW = 0xf2c12e;
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
  ];
  let topY = 3.7;
  if (variant === 0) {
    // striped circus boxcar: red & yellow horizontal stripes
    parts.push({ geo: B(2.6, 2.4, 8.4), color: CHERRY, y: 2.4 });
    parts.push({ geo: B(2.64, 0.42, 8.42), color: CIRCUSYELLOW, y: 1.75 });
    parts.push({ geo: B(2.64, 0.42, 8.42), color: CIRCUSYELLOW, y: 2.55 });
    parts.push({ geo: B(2.64, 0.42, 8.42), color: CIRCUSYELLOW, y: 3.35 });
    parts.push({ geo: roofGeo(2.7, 0.32, 8.6), color: 0x8a1d14, y: 3.6 });   // curved dark red roof
    topY = 3.8;
  } else if (variant === 1) {
    // open flat with a little carousel
    parts.push({ geo: B(2.5, 0.3, 8.6), color: CHERRY, y: 1.3 });            // deck
    parts.push({ geo: B(2.56, 0.14, 8.66), color: GOLD, y: 1.48 });          // gold deck rim
    parts.push({ geo: C(1.55, 0.2, 12), color: GOLD, y: 1.65 });             // carousel base disc
    parts.push({ geo: C(0.12, 2.2, 8), color: CHERRY, y: 2.75 });            // center pole
    parts.push({ geo: new THREE.ConeGeometry(1.75, 0.9, 12), color: CHERRY, y: 4.25 }); // cone roof
    parts.push({ geo: C(1.7, 0.12, 12), color: CIRCUSYELLOW, y: 3.78 });     // roof rim
    // carousel poles + little animals (now with heads!)
    const animalColors = [0xf4f4f6, 0x8d6e2f, 0x2a5bd7, 0xd1322a];
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4;
      const px = Math.cos(a) * 1.15, pz = Math.sin(a) * 1.15;
      parts.push({ geo: C(0.05, 2.0, 6), color: GOLD, x: px, y: 2.75, z: pz });
      parts.push({ geo: B(0.6, 0.4, 0.25), color: animalColors[k], x: px, y: 2.4, z: pz, ry: a });
      parts.push({ geo: B(0.2, 0.26, 0.2), color: animalColors[k], x: px + Math.cos(a) * 0.36, y: 2.58, z: pz - Math.sin(a) * 0.36, ry: a });
    }
    topY = 4.7;
  } else {
    // caged animal car with a gray elephant
    parts.push({ geo: B(2.6, 0.7, 8.4), color: 0x8a5a2a, y: 1.55 });         // low wood walls
    parts.push({ geo: B(2.6, 1.8, 0.25), color: CHERRY, y: 2.7, z: 4.1 });   // end walls
    parts.push({ geo: B(2.6, 1.8, 0.25), color: CHERRY, y: 2.7, z: -4.1 });
    parts.push({ geo: roofGeo(2.7, 0.3, 8.6), color: 0x8a1d14, y: 3.6 });    // curved roof
    // cage bars
    for (let k = -4; k <= 4; k++) {
      parts.push({ geo: B(0.08, 1.8, 0.08), color: GOLD, x: 1.26, y: 2.7, z: k * 0.9 });
      parts.push({ geo: B(0.08, 1.8, 0.08), color: GOLD, x: -1.26, y: 2.7, z: k * 0.9 });
    }
    // the elephant
    parts.push({ geo: B(1.5, 1.1, 2.2), color: 0x8d8d92, y: 2.35, z: -0.5 }); // body
    parts.push({ geo: B(0.9, 0.8, 0.7), color: 0x8d8d92, y: 2.7, z: 1.0 });   // head
    parts.push({ geo: B(0.22, 0.9, 0.22), color: 0x8d8d92, y: 2.0, z: 1.4 }); // trunk
    parts.push({ geo: B(0.1, 0.5, 0.4), color: 0x9d9da2, x: 0.5, y: 2.8, z: 1.0 });  // ears
    parts.push({ geo: B(0.1, 0.5, 0.4), color: 0x9d9da2, x: -0.5, y: 2.8, z: 1.0 });
    topY = 3.8;
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  const ret = { group, wheels, length: 9, bogieSpacing: 6, topY };
  if (variant === 1) ret.seat = { x: 1.05, y: 1.25, z: 3.6 };
  return ret;
}

// =============================== SUBWAY =====================================
// modern silver metro car; the front car drives the train but never smokes
export function buildSubwayCar(isFront = false) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 11.4), color: SILVER, y: 2.25 },           // body
    { geo: B(2.66, 0.75, 10.6), color: 0x1d1f24, y: 2.7 },        // black window band
    { geo: B(2.66, 0.3, 11.42), color: 0x1f5fd6, y: 1.7 },        // blue stripe
    { geo: roofGeo(2.5, 0.28, 11.2), color: 0x9aa0a8, y: 3.4 },   // curved roof
    { geo: B(1.4, 0.2, 5.2), color: 0x7e848c, y: 3.68, z: -0.4 }, // roof AC pod
  ];
  // recessed sliding doors: dark pocket + paired leaves with a center seam
  for (const zd of [2.6, -2.6]) {
    parts.push({ geo: B(2.7, 1.65, 1.16), color: 0x33373d, y: 2.1, z: zd });           // pocket
    parts.push({ geo: B(2.74, 1.5, 0.5), color: 0xb6bac2, y: 2.05, z: zd - 0.28 });    // leaves
    parts.push({ geo: B(2.74, 1.5, 0.5), color: 0xb6bac2, y: 2.05, z: zd + 0.28 });
    parts.push({ geo: B(2.78, 0.4, 0.34), color: 0x1d1f24, y: 2.6, z: zd - 0.28 });    // leaf windows
    parts.push({ geo: B(2.78, 0.4, 0.34), color: 0x1d1f24, y: 2.6, z: zd + 0.28 });
  }
  if (isFront) {
    parts.push({ geo: wedgeGeo(2.56, 2.3, 0.3), color: SILVER, y: 2.25, z: 5.85 });     // sloped front mask
    parts.push({ geo: B(2.3, 0.75, 0.16), color: DARKGLASS, y: 2.95, z: 5.8, rx: -0.13 }); // wrap windshield
    parts.push({ geo: B(0.14, 0.6, 0.55), color: 0x1d1f24, x: 1.3, y: 2.95, z: 5.35 });    // side cab windows
    parts.push({ geo: B(0.14, 0.6, 0.55), color: 0x1d1f24, x: -1.3, y: 2.95, z: 5.35 });
    parts.push({ geo: B(0.9, 0.3, 0.1), color: HEADLIGHT, y: 3.35, z: 5.75 });          // destination sign
    parts.push({ geo: B(0.35, 0.25, 0.12), color: HEADLIGHT, x: 0.8, y: 1.7, z: 5.94, rx: -0.13 }); // headlights
    parts.push({ geo: B(0.35, 0.25, 0.12), color: HEADLIGHT, x: -0.8, y: 1.7, z: 5.94, rx: -0.13 });
    parts.push({ geo: B(2.3, 0.3, 0.2), color: DARK, y: 1.15, z: 5.9 });                // anticlimber lip
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.0, 0.4);
  addBogie(group, wheels, -4.0, 0.4);
  const ret = {
    group, wheels, length: 12, bogieSpacing: 8, topY: 3.4,
    seat: { x: 1.1, y: 1.25, z: 2.6 },
  };
  if (isFront) {
    ret.isLoco = true;
    ret.smokeType = 'diesel'; // no stack on purpose: subways never smoke
    ret.cabPos = new THREE.Vector3(0, 2.6, 4.5);
  }
  return ret;
}

// ===================== MINECRAFT GREEN MINING SUBWAY =========================
// Ultimate Crafter's Festival prize: emerald-green metro cars hauling mining
// supplies (chests, rails, pickaxes, ore crates) — blocky Minecraft vibes.
export function buildMineSubwayCar(isFront = false) {
  const group = new THREE.Group();
  const wheels = [];
  const GREEN = 0x2ecc71, GREEN_DK = 0x1e8c4a, GREEN_LT = 0x5ee0a0;
  const DIRT = 0x8b5a2b, STONE = 0x7a8088, CHEST = 0xb8860b;
  const parts = [
    { geo: B(2.45, 0.32, 12.2), color: BLACK, y: 1.0 },
    { geo: B(2.65, 2.35, 11.6), color: GREEN, y: 2.28 },
    { geo: B(2.7, 0.7, 10.8), color: 0x142018, y: 2.75 },           // dark window band
    { geo: B(2.7, 0.28, 11.62), color: GREEN_LT, y: 1.72 },          // lime stripe
    { geo: B(2.68, 0.12, 11.6), color: 0x3de0ff, y: 1.55 },          // diamond accent line
    { geo: roofGeo(2.55, 0.3, 11.4), color: GREEN_DK, y: 3.45 },
    { geo: B(1.5, 0.22, 4.8), color: STONE, y: 3.72, z: -0.3 },      // roof crates
  ];
  // blocky "pixel" doors
  for (const zd of [2.5, -2.5]) {
    parts.push({ geo: B(2.72, 1.7, 1.1), color: 0x1a3020, y: 2.1, z: zd });
    parts.push({ geo: B(2.76, 1.5, 0.48), color: GREEN_LT, y: 2.05, z: zd - 0.26 });
    parts.push({ geo: B(2.76, 1.5, 0.48), color: GREEN_LT, y: 2.05, z: zd + 0.26 });
  }
  // mining supplies on the roof / sides
  parts.push({ geo: B(0.7, 0.55, 0.7), color: CHEST, y: 3.95, z: 1.5 });
  parts.push({ geo: B(0.7, 0.55, 0.7), color: DIRT, y: 3.95, z: -1.2 });
  parts.push({ geo: B(0.55, 0.55, 0.55), color: 0x3de0ff, y: 3.95, z: -2.6 }); // diamond block
  parts.push({ geo: B(0.12, 0.7, 0.12), color: 0x6e5236, y: 4.1, z: 2.8, rz: 0.4 }); // pick handle
  parts.push({ geo: B(0.45, 0.14, 0.14), color: STONE, y: 4.4, z: 2.95 });
  if (isFront) {
    parts.push({ geo: wedgeGeo(2.6, 2.35, 0.32), color: GREEN, y: 2.28, z: 5.95 });
    parts.push({ geo: B(2.35, 0.8, 0.16), color: 0x0a1810, y: 2.95, z: 5.9, rx: -0.12 });
    parts.push({ geo: B(0.95, 0.32, 0.12), color: 0x3de0ff, y: 3.4, z: 5.85 }); // "MINE" sign glow
    parts.push({ geo: B(0.38, 0.28, 0.14), color: HEADLIGHT, x: 0.85, y: 1.72, z: 6.0, rx: -0.12 });
    parts.push({ geo: B(0.38, 0.28, 0.14), color: HEADLIGHT, x: -0.85, y: 1.72, z: 6.0, rx: -0.12 });
    parts.push({ geo: B(2.35, 0.28, 0.22), color: DARK, y: 1.18, z: 6.0 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.0, 0.4);
  addBogie(group, wheels, -4.0, 0.4);
  const ret = {
    group, wheels, length: 12.2, bogieSpacing: 8, topY: 4.0,
    seat: { x: 1.1, y: 1.25, z: 2.6 },
  };
  if (isFront) {
    ret.isLoco = true;
    ret.smokeType = 'diesel';
    ret.cabPos = new THREE.Vector3(0, 2.65, 4.5);
  }
  return ret;
}

/** Full Minecraft ultimate consist: green mining subway + supply cars. */
export function buildMineSubwayConsist() {
  return [
    buildMineSubwayCar(true),
    buildMineSubwayCar(false),
    buildMineSubwayCar(false),
    buildMineSubwayCar(false),
  ];
}

// ===================== ULTRA TOP SECRET SHADOW METRO =========================
// Jet-black classified subway with cyan spy accents — auto-runs from Shadow Vault.
export function buildShadowMetroCar(isFront = false) {
  const group = new THREE.Group();
  const wheels = [];
  const INK = 0x0a0c12, CYAN = 0x3de0ff, STEEL_DK = 0x2a2e38;
  const parts = [
    { geo: B(2.45, 0.32, 12.2), color: BLACK, y: 1.0 },
    { geo: B(2.65, 2.4, 11.6), color: INK, y: 2.3 },
    { geo: B(2.7, 0.7, 10.8), color: 0x05060a, y: 2.8 },           // dark windows
    { geo: B(2.7, 0.18, 11.62), color: CYAN, y: 1.7 },              // spy stripe
    { geo: B(2.68, 0.08, 11.6), color: 0xf2c12e, y: 1.55 },         // gold thin line
    { geo: roofGeo(2.55, 0.28, 11.4), color: STEEL_DK, y: 3.5 },
    { geo: B(1.3, 0.18, 4.5), color: 0x1a1c28, y: 3.75, z: -0.2 },
  ];
  for (const zd of [2.5, -2.5]) {
    parts.push({ geo: B(2.72, 1.7, 1.1), color: 0x11141c, y: 2.15, z: zd });
    parts.push({ geo: B(2.76, 1.5, 0.48), color: STEEL_DK, y: 2.1, z: zd - 0.26 });
    parts.push({ geo: B(2.76, 1.5, 0.48), color: STEEL_DK, y: 2.1, z: zd + 0.26 });
    parts.push({ geo: B(2.78, 0.35, 0.3), color: CYAN, y: 2.55, z: zd - 0.26 });
    parts.push({ geo: B(2.78, 0.35, 0.3), color: CYAN, y: 2.55, z: zd + 0.26 });
  }
  if (isFront) {
    parts.push({ geo: wedgeGeo(2.6, 2.4, 0.32), color: INK, y: 2.3, z: 5.95 });
    parts.push({ geo: B(2.35, 0.8, 0.16), color: 0x05060a, y: 3.0, z: 5.9, rx: -0.12 });
    parts.push({ geo: B(1.1, 0.28, 0.12), color: CYAN, y: 3.45, z: 5.85 }); // "CLASSIFIED"
    parts.push({ geo: B(0.38, 0.28, 0.14), color: HEADLIGHT, x: 0.85, y: 1.75, z: 6.0, rx: -0.12 });
    parts.push({ geo: B(0.38, 0.28, 0.14), color: HEADLIGHT, x: -0.85, y: 1.75, z: 6.0, rx: -0.12 });
    parts.push({ geo: B(2.35, 0.28, 0.22), color: DARK, y: 1.18, z: 6.0 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.0, 0.4);
  addBogie(group, wheels, -4.0, 0.4);
  const ret = {
    group, wheels, length: 12.2, bogieSpacing: 8, topY: 4.0,
    seat: { x: 1.1, y: 1.25, z: 2.6 },
  };
  if (isFront) {
    ret.isLoco = true;
    ret.smokeType = 'diesel';
    ret.cabPos = new THREE.Vector3(0, 2.65, 4.5);
  }
  return ret;
}

export function buildShadowMetroConsist() {
  return [
    buildShadowMetroCar(true),
    buildShadowMetroCar(false),
    buildShadowMetroCar(false),
  ];
}

// =============================== SNOWPLOW ===================================
// rotary snowplow front car: cone snout, spinning-blade face, cozy carbody
export function buildPlow() {
  const group = new THREE.Group();
  const wheels = [];
  const BODYRED = 0x8a2f27;
  const parts = [
    { geo: B(2.5, 0.35, 8), color: BLACK, y: 1.0 },
    // blade housing: forward cone + blade disc + radial fins
    { geo: new THREE.CylinderGeometry(1.05, 1.85, 1.5, 12), color: DARK, y: 2.0, z: 3.0, rx: Math.PI / 2 },
    { geo: C(1.08, 0.18, 12), color: 0x26262a, y: 2.0, z: 3.78, rx: Math.PI / 2 }, // blade disc
    { geo: C(0.32, 0.14, 8), color: 0x1a1a1d, y: 2.0, z: 3.92, rx: Math.PI / 2 },  // hub
    { geo: B(2.0, 1.6, 1.0), color: DARK, y: 2.0, z: 1.75 },                    // housing collar
    // angled side deflector wings to fling the snow
    { geo: B(0.14, 1.7, 1.3), color: DARK, x: 1.35, y: 1.9, z: 2.4, ry: -0.35 },
    { geo: B(0.14, 1.7, 1.3), color: DARK, x: -1.35, y: 1.9, z: 2.4, ry: 0.35 },
    // boxy carbody behind
    { geo: B(2.5, 2.4, 4.6), color: BODYRED, y: 2.3, z: -1.0 },
    { geo: B(2.54, 0.5, 1.2), color: GLASS, y: 3.0, z: 0.9 },                   // crew windows
    { geo: roofGeo(2.6, 0.34, 4.8), color: ROOF, y: 3.5, z: -1.0 },             // curved roof
    { geo: C(0.14, 0.9, 6), color: BLACK, y: 3.9, z: -2.2 },                    // stovepipe
    { geo: C(0.2, 0.08, 6), color: BLACK, y: 4.36, z: -2.2 },                   // stovepipe cap
    { geo: B(2.54, 0.16, 4.62), color: 0xe8e8e0, y: 2.9, z: -1.0 },             // white stripe
  ];
  // red fan blades hinted by thin boxes across the disc face
  for (let k = 0; k < 4; k++) {
    parts.push({ geo: B(0.26, 2.0, 0.09), color: 0xd1322a, y: 2.0, z: 3.88, rz: k * Math.PI / 4 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.4, 0.36);
  addBogie(group, wheels, -2.4, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 4.8, topY: 4.0 };
}

// Cookie steamer: a real 2-8-2, baked-cookie colors, chips on the boiler.
const COOKIE = 0xd8a15a;
const CHIP = 0x4a2c14;
const ICING = 0xf7f1e4;
const COCOA = 0x6b3a22;
const chipGeo = new THREE.SphereGeometry(0.11, 6, 5);

export function buildCookieLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.4, 0.35, 11.5), color: COCOA, y: 1.0 },
    { geo: C(0.98, 7.0, 12), color: COOKIE, y: 2.1, z: 1.2, rx: Math.PI / 2 },
    { geo: C(1.02, 0.12, 12), color: ICING, y: 2.1, z: -0.6, rx: Math.PI / 2 },
    { geo: C(1.02, 0.12, 12), color: ICING, y: 2.1, z: 2.2, rx: Math.PI / 2 },
    { geo: C(1.02, 1.3, 12), color: COCOA, y: 2.1, z: 5.0, rx: Math.PI / 2 },
    { geo: C(0.32, 1.05, 8), color: COCOA, y: 3.55, z: 5.0 },
    { geo: C(0.42, 0.2, 8), color: CHIP, y: 4.1, z: 5.0 },
    { geo: C(0.48, 0.5, 10), color: COCOA, y: 3.28, z: 2.3 },
    { geo: domeGeo(0.48, 10), color: COCOA, y: 3.52, z: 2.3 },
    { geo: C(0.4, 0.42, 10), color: COOKIE, y: 3.2, z: 0.5 },
    { geo: domeGeo(0.4, 10), color: COOKIE, y: 3.4, z: 0.5 },
    { geo: B(2.6, 2.3, 2.3), color: COCOA, y: 2.6, z: -3.0 },
    { geo: B(1.7, 0.5, 0.08), color: DARKGLASS, y: 3.15, z: -1.86 },
    { geo: B(1.4, 0.42, 0.06), color: DARKGLASS, y: 3.05, z: -4.14 },
    { geo: B(0.06, 0.46, 1.0), color: DARKGLASS, x: 1.36, y: 3.05, z: -3.0 },
    { geo: B(0.06, 0.46, 1.0), color: DARKGLASS, x: -1.36, y: 3.05, z: -3.0 },
    { geo: roofGeo(2.9, 0.45, 2.7), color: CHIP, y: 3.75, z: -3.0 },
    { geo: B(0.62, 0.62, 0.35), color: COCOA, y: 3.0, z: 5.62 },
    { geo: B(0.4, 0.4, 0.1), color: HEADLIGHT, y: 3.0, z: 5.82 },
    { geo: taperBoxGeo(2.4, 0.7, 1.1, 0.5, 0.95), color: COCOA, y: 0.62, z: 5.38, rx: 0.85 },
    { geo: B(0.85, 0.28, 6.2), color: ICING, y: 1.42, x: 1.15, z: 0.6 },
    { geo: B(0.85, 0.28, 6.2), color: ICING, y: 1.42, x: -1.15, z: 0.6 },
    { geo: C(0.38, 1.25, 10), color: CHIP, x: 0.62, y: 1.15, z: 3.2, rx: Math.PI / 2 },
    { geo: C(0.38, 1.25, 10), color: CHIP, x: -0.62, y: 1.15, z: 3.2, rx: Math.PI / 2 },
  ];
  const chips = [[0.7, 2.7, 3.4], [-0.55, 2.85, 1.5], [0.4, 2.95, -0.4], [-0.75, 2.55, 2.8], [0.15, 3.0, 0.9]];
  for (const [x, y, z] of chips) parts.push({ geo: chipGeo, color: CHIP, x, y, z });
  group.add(bodyMesh(parts));
  addDriverSet(group, wheels, rods, 0.6, 0.62, [-1.8, -0.6, 0.6, 1.8], 4.1);
  addSmallWheels(group, wheels, 4.8, 0.3);
  addSmallWheels(group, wheels, -4.6, 0.3);
  return {
    group, wheels, rods, length: 12, bogieSpacing: 7.5, topY: 4.2,
    stack: new THREE.Vector3(0, 4.3, 5.0), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.4, -3.0),
  };
}

export function buildCookieTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 6.6), color: COCOA, y: 1.0 },
    { geo: B(2.5, 1.9, 6.4), color: COOKIE, y: 2.1 },
    { geo: B(2.54, 0.16, 6.42), color: ICING, y: 2.55 },
    { geo: taperBoxGeo(2.2, 3.4, 1.3, 2.1, 0.5), color: COCOA, y: 3.45, z: 0.7 },
    { geo: B(2.2, 0.18, 2.4), color: ICING, y: 3.2, z: -1.8 },
  ];
  for (const [x, z] of [[0.6, 0.4], [-0.5, 1.1], [0.2, 1.5], [-0.3, 0.2]]) {
    parts.push({ geo: chipGeo, color: CHIP, x, y: 3.85, z });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.0, 0.36);
  addBogie(group, wheels, -2.0, 0.36);
  return { group, wheels, length: 7.2, bogieSpacing: 4.0, topY: 3.9 };
}

export function buildCookieCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 10.2), color: COCOA, y: 1.0 },
    { geo: B(2.5, 2.15, 9.6), color: COOKIE, y: 2.25 },
    { geo: B(2.56, 0.22, 9.64), color: ICING, y: 2.7 },
    { geo: B(1.3, 1.7, 0.12), color: COCOA, y: 2.15, z: 4.82 },
    { geo: roofGeo(2.7, 0.28, 10.0), color: COCOA, y: 3.4 },
    { geo: C(1.15, 0.42, 16), color: COOKIE, y: 3.85 },
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({ geo: chipGeo, color: CHIP, x: Math.cos(a) * 0.7, y: 4.02, z: Math.sin(a) * 0.7 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.4, 0.38);
  addBogie(group, wheels, -3.4, 0.38);
  return { group, wheels, length: 11, bogieSpacing: 6.8, topY: 4.2 };
}
