// stock.js — low-poly locomotive & car builders.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, domeGeo, driverGeo, loftNose, wideCabNose } from './shapes.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';
import { buildRoadDiesel } from './roaddiesel.js';

export const TCNM_BLUE = 0x1d3f8f;
export const TCNM_YELLOW = 0xf2c12e;
const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const ROOF = 0x55555c;
const STEAM_GREEN = 0x1e5631;
const CREAM = 0xf0e6c8;
const SILVER = 0xc9cdd4;
const AMTK_BLUE = 0x0a3161;
const AMTK_RED = 0xb31942;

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
const redWheelMat = RED_WHEEL_MAT;
// shared tinted glass for see-through car windows (the one transparent material)
const glassMat = GLASS_MAT;

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  mesh.castShadow = true;
  return mesh;
}

// standard two-axle freight/passenger bogie at local z position
function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

// =============================== DIESEL ====================================
// TCNM road switcher (GP7-style): blue with yellow ends & stripe
// opts.color = body paint, opts.accent = nose/sill/handrail (default yellow)
export function buildDiesel(opts = {}) {
  // (the engine itself is in roaddiesel.js; this keeps the old name and colours)
  return buildRoadDiesel({ length: 12, bogieSpacing: 8, color: opts.color ?? TCNM_BLUE, accent: opts.accent ?? TCNM_YELLOW, number: opts.number || '2012' });
}

// =============================== STEAM =====================================
// heritage 2-8-2 for the tourist trains: black boiler, green cab


// =============================== PASSENGER =================================
// open-window heritage coach, green & cream
// bodyColor lets us paint tourist coaches pink, etc. (default green heritage)

// The two-level Superliner cars (coach, sleeper, diner, lounge) have their own file.
export { buildSuperliner, buildEagleSleeper } from './superliner.js';

// Genesis-style streamlined diesel (true P42 character) for the Superliner train:
// monocoque slab sides tapering to the roof, one-piece sloped nose with a flush
// windshield band, ditch lights, roof vents, rear radiator hint, skirted tank.
export { buildGenesis } from './genesis.js';   // the GE Genesis has its own file

// Siemens Charger (National Passenger ALC-42). Blunt nose and a big windshield,
// not the long Genesis point. Navy body, red stripe, gray roof.
export { buildCharger } from './charger.js';   // the Siemens Charger has its own file

// New single-level National Passenger car for the Charger. Big windows, not a Superliner.
// National Passenger Airo coach (a Siemens Venture car): flat sides, big windows in a dark band,
// plug doors at both ends, air-conditioning pods on the roof. Painted to go with the
// Charger: blue, a midnight-blue window band edged in white, a red line along the sill.
const AIRO = { BLUE: '#0d4c86', MID: '#0a1a2d', RED: '#cf1b2d', WHITE: '#f1f3f5' };
const AIRO_SIDES = {
  key: 'airo', z0: -6.33, z1: 6.33, y0: 1.0, y1: 3.25, px: 2048,
  paint(g, a) {
    const { X, Y, M, W, H, rect, window } = a;
    g.fillStyle = AIRO.BLUE; g.fillRect(0, 0, W, H);
    // the window band, with a white line above and below it
    g.fillStyle = AIRO.MID; g.fillRect(...rect(-6.33, 6.33, 1.96, 3.06));
    g.fillStyle = AIRO.WHITE; g.fillRect(...rect(-6.33, 6.33, 1.91, 1.96)); g.fillRect(...rect(-6.33, 6.33, 3.06, 3.1));
    g.fillStyle = AIRO.MID; g.fillRect(...rect(-6.33, 6.33, 3.1, 3.25));
    g.fillStyle = AIRO.RED; g.fillRect(...rect(-6.33, 6.33, 1.06, 1.13));
    // doors at both ends: outline, a tall narrow window, a step light and an open button
    for (const e of [-1, 1]) {
      const d0 = e * 5.05, d1 = e * 5.83;
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.strokeRect(...rect(d0, d1, 1.04, 3.12));
      g.fillStyle = AIRO.BLUE; g.fillRect(...rect(d0, d1, 1.96, 3.06));
      g.strokeRect(...rect(d0, d1, 1.04, 3.12));
      window(e * 5.25, e * 5.63, 2.12, 2.94, 0.07);
      g.fillStyle = '#3fd07a'; { const [x, y] = rect(e * 4.9, e * 4.98, 2.0, 2.08); g.beginPath(); g.arc(x + 0.04 * M, y + 0.04 * M, 0.035 * M, 0, 7); g.fill(); }
      g.fillStyle = '#ffe9a8'; g.fillRect(...rect(e * 5.2, e * 5.68, 3.13, 3.17));
      g.fillStyle = '#d9c23a'; g.fillRect(...rect(d0, d1, 1.0, 1.045));                          // yellow step edge
    }
    // eight big windows, one per seat row
    for (let r = 0; r < 8; r++) { const z = -4.025 + r * 1.15; window(z - 0.5, z + 0.5, 2.1, 2.94, 0.1); }
    // panel seams, a couple of small vents and a car number
    g.strokeStyle = 'rgba(0,0,0,0.26)'; g.lineWidth = 2;
    for (const z of [-4.75, -2.3, 0, 2.3, 4.75]) { g.beginPath(); g.moveTo(X(z), Y(1.9)); g.lineTo(X(z), Y(1.14)); g.stroke(); }
    for (const z of [-3.6, 3.6]) {
      const [x, y, w, h] = rect(z - 0.3, z + 0.3, 1.3, 1.6);
      g.fillStyle = '#0c2f55'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5;
      for (let yy = y + 4; yy < y + h; yy += 5) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    }
    g.fillStyle = AIRO.WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 30px "Helvetica Neue", Arial, sans-serif';
    g.fillText('82501', X(4.3), Y(1.5));
    // road dirt low down
    const dirt = g.createLinearGradient(0, Y(1.6), 0, Y(1.0));
    dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.24)');
    g.fillStyle = dirt; g.fillRect(0, Y(1.6), W, Y(1.0) - Y(1.6));
  },
};
export function buildAiroCar() {
  const group = new THREE.Group();
  const wheels = [];
  const MID = 0x0a1a2d, ROOF = 0x363c44;
  const HW = 1.25, Z = 6.33;
  const inside = new THREE.Vector3(0, 2.2, 0);
  const shoulder = [[HW, 3.25], [1.21, 3.48], [1.06, 3.66], [0.76, 3.74]];
  const parts = [
    { geo: B(2.5, 0.3, Z * 2), color: DARK, y: 0.86 },                                   // floor and frame
    { geo: sweepGeo([...shoulder, ...shoulder.slice().reverse().map(([x, y]) => [-x, y])], -Z, Z, inside), color: ROOF },
  ];
  // the inside is its own mesh, lit by the car's lights (INTERIOR_MAT)
  const inner = [
    { geo: B(2.3, 0.06, Z * 2 - 0.3), color: 0x566074, y: 1.2 },                         // floor covering
    { geo: B(2.1, 0.05, Z * 2 - 0.3), color: 0xe6e2d6, y: 3.3 },                         // ceiling
  ];
  for (const s of [-1, 1]) {
    // the curve where the wall turns into the ceiling
    inner.push({ geo: sweepGeo([[s * (HW - 0.05), 3.16], [s * (HW - 0.07), 3.24], [s * 1.12, 3.3], [s * 1.03, 3.32]], -Z + 0.1, Z - 0.1, new THREE.Vector3(s * 6, 3, 0)), color: 0xe6e2d6 });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: sweepGeo([[s * HW, 1.0], [s * 1.2, 0.72], [s * 1.05, 0.7]], -Z, Z, inside), color: MID });   // skirt
  }
  for (let i = -6; i <= 6; i++) inner.push({ geo: B(0.9, 0.05, 0.05), color: 0xfff6cc, y: 3.27, z: i * 0.95 });   // ceiling lights
  // end walls: a panel each side of the gangway door, a header over it, the rubber diaphragm
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) parts.push({ geo: B(0.74, 2.3, 0.1), color: MID, x: s * 0.88, y: 2.12, z: e * (Z - 0.03) });
    parts.push({ geo: B(1.02, 0.36, 0.1), color: MID, y: 3.09, z: e * (Z - 0.03) });
    {
      const sh = new THREE.Shape();
      const outline = [[-HW, 3.25], [-1.21, 3.48], [-1.06, 3.66], [-0.76, 3.74], [0.76, 3.74], [1.06, 3.66], [1.21, 3.48], [HW, 3.25]];
      outline.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
      const cap = new THREE.ShapeGeometry(sh);
      if (e < 0) cap.rotateY(Math.PI);
      parts.push({ geo: cap, color: MID, z: e * (Z + 0.02) });
    }
    for (const s of [-1, 1]) parts.push({ geo: B(0.1, 2.25, 0.3), color: 0x101113, x: s * 0.56, y: 2.1, z: e * (Z + 0.12) });
    parts.push({ geo: B(1.22, 0.1, 0.3), color: 0x101113, y: 3.24, z: e * (Z + 0.12) });
    parts.push({ geo: B(1.02, 0.05, 0.34), color: 0x2c2f33, y: 0.99, z: e * (Z + 0.12) });
    for (const s of [-1, 1]) parts.push({ geo: C(0.045, 0.04, 10), color: 0xb3261e, x: s * 0.98, y: 3.02, z: e * (Z + 0.03), rx: Math.PI / 2 });
  }
  // seats: eight rows of pairs with a headrest, and a luggage rack over each side
  const seats = [];
  for (let r = 0; r < 8; r++) {
    const z = -4.0 + r * 1.15;
    for (const s of [-1, 1]) {
      inner.push({ geo: B(0.72, 0.14, 0.55), color: 0x3f629a, x: s * 0.76, y: 1.42, z });
      inner.push({ geo: B(0.72, 0.56, 0.12), color: 0x2f4f85, x: s * 0.76, y: 1.75, z: z - 0.26 });
      inner.push({ geo: B(0.6, 0.16, 0.14), color: 0x8a96a8, x: s * 0.76, y: 2.08, z: z - 0.26 });
      inner.push({ geo: B(0.06, 0.3, 0.5), color: 0x2a2d31, x: s * 0.4, y: 1.5, z });
      seats.push({ x: s * 0.76, z });
    }
  }
  for (const s of [-1, 1]) inner.push({ geo: B(0.42, 0.04, 9.6), color: 0xb9bec6, x: s * 0.98, y: 3.02, z: 0 });
  group.add(new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  // ---- under the floor and on the roof ----
  underbodyParts(parts, { y: 0.47, z0: -2.7, z1: 2.7, w: 2.2 });
  for (const z of [-3.9, 3.9]) {
    parts.push({ geo: B(1.7, 0.2, 2.5), color: 0x555b63, y: 3.82, z });
    parts.push({ geo: B(1.5, 0.04, 2.3), color: 0x2a2d31, y: 3.93, z });
    roofFanParts(parts, 0, 3.94, z - 0.55, 0.42);
    roofFanParts(parts, 0, 3.94, z + 0.55, 0.42);
  }
  for (const e of [-1, 1]) couplerParts(parts, e * Z, e, { y: 0.86, hep: true });
  group.add(bodyMesh(parts));
  addPaintedSides(group, AIRO_SIDES, HW);
  const glass = new THREE.Mesh(mergeParts([
    { geo: B(0.03, 0.96, 11.9), color: 0xffffff, x: HW - 0.025, y: 2.52 },
    { geo: B(0.03, 0.96, 11.9), color: 0xffffff, x: -(HW - 0.025), y: 2.52 },
  ]), COACH_GLASS);
  group.add(glass);
  addBogie(group, wheels, 4.4, 0.42);
  addBogie(group, wheels, -4.4, 0.42);
  return {
    group, wheels, length: 13.2, bogieSpacing: 8.8, topY: 3.74,
    seat: { x: 1.05, y: 1.15, z: 5.4 },
    interior: { floorY: 1.2, halfW: 0.3, zMin: -5.9, zMax: 5.9, seats, gangway: true, eye: 1.5, ceilY: 3.3 },
  };
}

// =============================== SANTA FE ==================================
// The Super Chief (F7 in Warbonnet paint, fluted coaches, round-end observation car)
// has its own file.
export { buildWarbonnet, buildStreamliner, buildChiefObservation } from './superchief.js';

// =============================== JUPITER ===================================
// the 4-4-0 from the Golden Spike (1869): balloon stack, bright colors, brass


// old-west wooden coach for the Jupiter

// =============================== MODERN FREIGHT ============================
// big orange wide-cab freight diesel (a 2000s "pumpkin")
export { buildClass33, buildHeavyDiesel, buildDsDiesel, buildScuderiaSwitcher } from './roaddiesel.js';   // South African Class 33-400; today's heavy six-axle engine
export function buildPumpkin() {
  // the orange stack-train engine: a modern wide-cab six-axle road diesel
  return buildRoadDiesel({ length: 14, bogieSpacing: 9.2, color: 0xf07818, accent: TCNM_YELLOW, cab: 'wide', axles: 6, number: '7520' });
}

// container well car — colorful double-stacked boxes
const CONTAINER_COLORS = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd8d8d8, 0xb8742d, 0x53428a];

// =============================== GALLOPING GOOSE ===========================
// the funny little Colorado railbus: bus cab up front, freight box behind
export { buildGoose } from './goose.js';   // the Galloping Goose has its own file
function buildGoose__old() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.0, 0.35, 9.6), color: DARK, y: 0.9 },
    // bus front: tapered hood with a rounded cap
    { geo: taperBoxGeo(1.6, 1.2, 1.3, 1.0, 0.8, -0.1), color: SILVER, y: 1.5, z: 4.6 },
    { geo: roofGeo(1.35, 0.2, 1.15), color: SILVER, y: 1.9, z: 4.55 },  // hood cap
    { geo: B(1.3, 0.7, 0.1), color: 0x6e7480, y: 1.45, z: 5.17 },       // radiator grille
    { geo: B(0.5, 0.25, 0.15), color: 0xfff6cc, y: 1.8, z: 5.21 },      // headlight
    { geo: B(1.9, 1.5, 2.4), color: SILVER, y: 1.9, z: 3.5 },           // cab
    { geo: B(1.94, 0.6, 1.6), color: 0x27303c, y: 2.25, z: 3.7 },       // windshield band
    { geo: roofGeo(1.95, 0.25, 2.5), color: 0x8d939c, y: 2.65, z: 3.5 },// rounded cab roof
    { geo: B(0.06, 0.22, 0.06), color: 0x27303c, x: 1.03, y: 2.35, z: 4.5 },  // goofy mirrors
    { geo: B(0.06, 0.22, 0.06), color: 0x27303c, x: -1.03, y: 2.35, z: 4.5 },
    { geo: C(0.05, 0.4, 6), color: DARK, x: 0.6, y: 1.45, z: 4.6 },     // putt-putt exhaust
    // freight box body
    { geo: B(2.1, 1.9, 5.4), color: 0xa8aeb8, y: 2.1, z: -1.6 },
    { geo: B(2.14, 0.3, 5.42), color: 0x6e7480, y: 1.5, z: -1.6 },      // corrugation hint
    { geo: roofGeo(2.14, 0.25, 5.5), color: 0x8d939c, y: 3.05, z: -1.6 }, // rounded box roof
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.6, 0.3);
  addBogie(group, wheels, -3.2, 0.3);
  return {
    group, wheels, length: 10, bogieSpacing: 6.8, topY: 3.3,
    stack: new THREE.Vector3(0.6, 1.6, 4.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.6, 3.5),
  };
}

// =============================== FREIGHT ===================================

// The freight cars (boxcar, gondola, hoppers, tank car, log car, caboose) have their own file.
export { buildBoxcar, buildGondola, buildTankCar, buildLogCar, buildCaboose, buildCoveredHopper, buildOpenHopper, buildWellCar, buildFlatCar } from './freightcars.js';

// The steam engines and tenders are built in steamer.js.
export { buildSteamLoco, buildTender, buildJupiter, buildJupiterTender } from './steamer.js';

// The old wooden coaches and the open-air car are built in woodcoach.js.
export { buildCoach, buildOldCoach } from './woodcoach.js';
export { buildCenterCab, buildDurangoSwitcher } from './centercab.js';   // the little centre-cab yard switcher
export { buildSpeeder } from './speeder.js';   // the one-man track car
import { buildSpeeder as _sp } from './speeder.js';
export const buildPatrolSpeeder = () => _sp({ kind: 'patrol' });
export const buildFireSpeeder = () => _sp({ kind: 'fire' });
