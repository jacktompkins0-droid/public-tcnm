// stock2.js — more low-poly locomotive & car builders for special trains.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { buildSpeedLead as rbSpeedLead, buildSpeedCar as rbSpeedCar } from './gfx/speedtrain.js';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedElectric } from './gfx/speedtrain.js';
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

// =============================== K-36 ======================================
// Durango & Silverton style K-36 2-8-2: all-black narrow gauge mikado


// Durango & Silverton open-air tourist coach: bright orange, open windows

// Open-air car for the back of the Durango train. Benches, no roof.

// =============================== TEXAS SPECIAL ==============================
// "Texas Special" streamlined F-unit: bright red with stainless flanks

// matching red & silver streamliner coach with red letterboard

// =============================== BIG BOY ====================================
// giant articulated 4-8-8-4: two driver sets, elephant ears, twin domes


// =============================== BUMBLEBEE ==================================
// Rio Grande "Bumblebee" F-unit: yellow, silver roof band, black stripes
export function buildBumblebee() {
  return buildFUnitIn({ body: 0xe9b91c, accent: 0x17181b, number: '88' });   // streamlined cab unit, yellow with the black band
}

// =============================== RPO ========================================
// dark green Railway Post Office car with white mail band & sliding doors
export function buildRPOCar() {
  return buildCoachIn({ body: 0x1f4a33, stripe: 0xf1f3f5, roof: 0x26282c });   // dark green mail car with the white band
}

// =============================== MINE TRAIN =================================
// tiny black & rusty mine diesel switcher
export function buildOreLoco() {
  // the mine's little centre-cab switcher, rust red with black
  return buildCenterCab({ length: 8.2, color: 0x7a3b22, accent: 0x17181b, number: '3' });
}

// small ore hopper: gold ore on even cars, gray rock otherwise
export function buildOreHopper(i = 0) {
  return realOpenHopper(0x7a3b22, String(310 + i), 6.4, i % 2 === 0 ? 0xffd23f : 0x8d8d92);   // gold ore on even cars, grey rock on the others
}

// =============================== ELECTRIC ===================================
// Volt Motors-style electric loco: pearl aero body, one wraparound glass canopy,
// LED light bars, flush door grooves, aero wheel covers, low folded pantograph
export function buildElectricLoco() {
  // the electric engine: pearl white, a red line, dark glass, a pantograph on the roof
  return buildSpeedElectric({ body: 0xf1f1ee, stripe: 0xc8102e, skirt: 0x23262b, roof: 0xd9dbd8 });
}

// open two-deck autorack loaded with 4 little Volt Motors-ish cars
const AUTO_COLORS = [0xd1322a, 0xf4f4f6, 0x1d1d22, 0x2a5bd7]; // red/white/black/blue
export function buildAutorack(...a) { const o = buildAutorack__old(...a); return onRealFlat(o, { deck: 0x3a3d42 }); }   // on a real body (gfx/rebody.js)
function buildAutorack__old(i = 0) {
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
  // an old-time 4-4-0 with a balloon stack, in circus red and gold
  return buildSteamer({
    length: 10, bogieSpacing: 6, rB: 0.78, yB: 2.38, zSmoke: 3.75, zCab: -2.7, cabLen: 1.9, fireLen: 1.5,
    drivers: { r: 0.78, zs: [-1.9, -0.15], main: 1, zCyl: 2.75, rc: 0.3 },
    lead: { r: 0.36, zs: [2.3, 3.2] },
    stack: 'balloon', domes: [{ z: 1.3, r: 0.34, h: 0.5, brass: true }, { z: -1.2, r: 0.38, h: 0.55, brass: true }], bellZ: 0.1,
    headlight: 'box', pilot: 'cow', colors: { boiler: 0xc8102e, cab: 0xe0a81c, wheels: 'red', smokebox: 0x1b1c1f }, number: '9',
  });
}

// carnival cars: 0 = striped circus boxcar, 1 = carousel flat, 2 = animal cage
export function buildCarnivalCar(...a) { const o = buildCarnivalCar__old(...a); return onRealFlat(o, { deck: 0x7a2630 }); }   // on a real body (gfx/rebody.js)
function buildCarnivalCar__old(i = 0) {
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
export function buildSubwayCar(...a) { const o = buildSubwayCar__old(...a); return adopt(o, rbSpeedCar({ length: o.length, bogieSpacing: o.bogieSpacing, body: 0xc9cdd4, stripe: 0x2a5bd7, skirt: 0x2a2f36, roof: 0xaab0b7 }), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildSubwayCar__old(isFront = false) {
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
// supplies (chests, rails, pickaxes, ore crates) — blocky Block World vibes.
export function buildMineSubwayCar(...a) { const o = buildMineSubwayCar__old(...a); return adopt(o, rbSpeedCar({ length: o.length, bogieSpacing: o.bogieSpacing, body: 0x6e5236, stripe: 0xffd23f, skirt: 0x2a2f36, roof: 0x4a3a2a }), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildMineSubwayCar__old(isFront = false) {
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

/** Full Block World ultimate consist: green mining subway + supply cars. */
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
export function buildShadowMetroCar(...a) { const o = buildShadowMetroCar__old(...a); return adopt(o, rbSpeedCar({ length: o.length, bogieSpacing: o.bogieSpacing, body: 0x1b1d24, stripe: 0xa855f7, skirt: 0x101216, roof: 0x14161b }), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildShadowMetroCar__old(isFront = false) {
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
export { buildPlow } from './rotary.js';   // the rotary snowplow has its own file
function buildPlow__old() {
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
  return buildSteamIn({ boiler: 0xd9a05b, cab: 0x5a3018, number: '12' });   // a real steam engine in cookie-dough tan and chocolate
}

export function buildCookieTender() {
  return buildTenderIn({ body: 0x5a3018, accent: 0xf3e2c4, number: '12' });
}

export function buildCookieCar(...a) { const o = buildCookieCar__old(...a); return onRealFlat(o, { deck: 0x5a3018 }); }   // on a real body (gfx/rebody.js)
function buildCookieCar__old() {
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

// The steam engines and tenders are built in steamer.js.
export { buildBigBoy, buildBigBoyTender, buildK36, buildK36Tender, buildK28, buildK28Tender, buildK37, buildK37Tender } from './steamer.js';

// These streamliners share the Super Chief's builders (superchief.js).
export { buildTexasSpecialLoco, buildTexasSpecialCoach } from './superchief.js';

// The old wooden coaches and the open-air car are built in woodcoach.js.
export { buildDSCoach, buildDSOpenAir } from './woodcoach.js';
