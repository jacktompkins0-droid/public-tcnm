// stock.js — low-poly locomotive & car builders.
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, domeGeo, driverGeo, loftNose, wideCabNose } from './shapes.js';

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
  const blue = opts.color ?? TCNM_BLUE;
  const accent = opts.accent ?? TCNM_YELLOW;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 12), color: blue, y: 1.05 },                // frame deck
    { geo: B(2.56, 0.18, 12.02), color: accent, y: 0.82 },         // sill stripe
    { geo: B(2.0, 1.9, 7.6), color: blue, y: 2.2, z: -1.4 },       // long hood
    { geo: B(2.04, 0.42, 7.62), color: accent, y: 2.0, z: -1.4 },  // hood stripe
    { geo: roofGeo(2.04, 0.25, 7.4), color: ROOF, y: 3.15, z: -1.4 },  // rounded hood top
    { geo: B(2.5, 2.35, 1.7), color: blue, y: 2.42, z: 3.2 },      // cab
    { geo: B(0.82, 0.62, 0.08), color: 0x1a242e, x: -0.52, y: 3.02, z: 4.06 },
    { geo: B(0.82, 0.62, 0.08), color: 0x1a242e, x: 0.52, y: 3.02, z: 4.06 },
    { geo: B(0.12, 0.7, 0.1), color: blue, y: 3.02, z: 4.08 },
    { geo: B(1.35, 0.48, 0.06), color: 0x1a242e, y: 2.9, z: 2.38 },  // rear cab window
    { geo: roofGeo(2.56, 0.25, 1.9), color: ROOF, y: 3.6, z: 3.2 },// curved cab roof
    ...wideCabNose(blue, 3.92, accent),
    { geo: B(0.34, 0.2, 0.06), color: 0x111114, x: 0.62, y: 3.28, z: 4.06 }, // number boards
    { geo: B(0.34, 0.2, 0.06), color: 0x111114, x: -0.62, y: 3.28, z: 4.06 },
    { geo: B(0.24, 0.12, 0.04), color: 0xfff3c4, x: 0.62, y: 3.28, z: 4.1 },
    { geo: B(0.24, 0.12, 0.04), color: 0xfff3c4, x: -0.62, y: 3.28, z: 4.1 },
    { geo: B(1.7, 0.85, 3.2), color: BLACK, y: 0.55 },             // fuel tank
    { geo: C(0.42, 0.2, 12), color: DARK, y: 3.42, z: -2.6 },      // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -2.6 },  // fan blades inset
    { geo: C(0.42, 0.2, 12), color: DARK, y: 3.42, z: -0.6 },      // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -0.6 },  // fan blades inset
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.5, z: 0.9 },        // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 3.92, z: 2.6, rx: 1.2 }, // horn
    { geo: B(1.4, 1.15, 0.08), color: 0x1a1c20, y: 2.15, z: -5.22 }, // rear radiator
    { geo: B(1.4, 0.06, 0.05), color: 0x6a6e76, y: 1.75, z: -5.27 },
    { geo: B(1.4, 0.06, 0.05), color: 0x6a6e76, y: 2.05, z: -5.27 },
    { geo: B(1.4, 0.06, 0.05), color: 0x6a6e76, y: 2.35, z: -5.27 },
    { geo: B(1.4, 0.06, 0.05), color: 0x6a6e76, y: 2.65, z: -5.27 },
  ];
  // walkway handrails with stanchions, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 7.6), color: accent, x: s * 1.18, y: 1.95, z: -1.4 });
    parts.push({ geo: B(0.06, 0.52, 1.0), color: 0x1a242e, x: s * 1.27, y: 2.98, z: 3.2 });
    for (const z of [-5.0, -3.2, -1.4, 0.4, 2.2]) {
      parts.push({ geo: B(0.05, 0.7, 0.05), color: accent, x: s * 1.18, y: 1.6, z });
    }
    // step boxes at the corners
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: 4.25 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: -5.65 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.0, 0.42);
  addBogie(group, wheels, -4.0, 0.42);
  return {
    group, wheels, length: 12, bogieSpacing: 8, topY: 3.4,
    stack: new THREE.Vector3(0, 3.7, 0.9), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, 3.2),
  };
}

// =============================== STEAM =====================================
// heritage 2-8-2 for the tourist trains: black boiler, green cab
export function buildSteamLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const boilerR = 0.95;
  const parts = [
    { geo: B(2.4, 0.35, 11), color: BLACK, y: 1.0 },                       // frame
    { geo: C(boilerR, 6.6, 12), color: BLACK, y: 2.05, z: 1.0, rx: Math.PI / 2 }, // boiler
    { geo: C(boilerR + 0.06, 1.2, 12), color: 0x3c3c40, y: 2.05, z: 4.6, rx: Math.PI / 2 }, // smokebox
    { geo: C(0.88, 0.12, 12), color: 0x3c3c40, y: 2.05, z: 5.22, rx: Math.PI / 2 }, // proud smokebox face
    { geo: B(0.34, 0.4, 0.08), color: 0xb9982f, y: 2.05, z: 5.3 },         // number plate
    { geo: C(0.3, 1.1, 8), color: BLACK, y: 3.45, z: 4.6 },                // stack
    { geo: new THREE.CylinderGeometry(0.38, 0.28, 0.25, 10), color: BLACK, y: 3.98, z: 4.6 }, // stack cap
    { geo: C(0.52, 0.3, 10), color: BLACK, y: 3.05, z: 2.2 },              // steam dome base
    { geo: domeGeo(0.52), color: BLACK, y: 3.2, z: 2.2 },                  // steam dome cap
    { geo: C(0.45, 0.3, 10), color: 0xb9982f, y: 3.05, z: 0.4 },           // brass sand dome base
    { geo: domeGeo(0.45), color: 0xb9982f, y: 3.2, z: 0.4 },               // brass dome cap
    // three thin boiler bands so it reads as plated steel
    { geo: C(boilerR + 0.02, 0.1, 12), color: 0xb9982f, y: 2.05, z: -0.7, rx: Math.PI / 2 },
    { geo: C(boilerR + 0.02, 0.1, 12), color: 0xb9982f, y: 2.05, z: 1.5, rx: Math.PI / 2 },
    { geo: C(boilerR + 0.02, 0.1, 12), color: 0xb9982f, y: 2.05, z: 3.0, rx: Math.PI / 2 },
    { geo: B(2.6, 2.3, 2.3), color: STEAM_GREEN, y: 2.55, z: -2.6 },       // cab
    { geo: B(1.7, 0.52, 0.08), color: 0x1a242e, y: 3.05, z: -1.46 },       // front cab panes
    { geo: B(1.4, 0.46, 0.06), color: 0x1a242e, y: 2.95, z: -3.74 },       // back cab panes
    { geo: roofGeo(2.8, 0.26, 2.6), color: BLACK, y: 3.68, z: -2.6 },      // curved cab roof
    { geo: B(0.42, 0.42, 0.2), color: 0xfff6cc, y: 2.78, z: 5.34 },        // headlight on the smokebox
    { geo: B(0.5, 0.08, 0.14), color: BLACK, y: 2.52, z: 5.28 },           // headlight bracket
    { geo: taperBoxGeo(2.3, 0.7, 1.1, 0.25, 1.3), color: BLACK, y: 0.7, z: 4.95, rx: 0.85 }, // tilted cowcatcher
    { geo: B(0.16, 0.6, 0.16), color: 0xb9982f, y: 3.35, z: 1.4 },         // whistle
  ];
  // handrails, running boards & steam cylinders, one per side
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.035, 5.8, 6), color: 0x8a8a92, x: s * 0.99, y: 2.7, z: 1.0, rx: Math.PI / 2 }); // handrail
    parts.push({ geo: B(0.5, 0.08, 5.5), color: BLACK, x: s * 1.25, y: 1.75, z: 1.0 });                   // running board
    parts.push({ geo: C(0.34, 1.4, 10), color: BLACK, x: s * 0.62, y: 1.0, z: 2.9, rx: Math.PI / 2 });    // steam cylinder
    parts.push({ geo: B(0.06, 0.48, 1.15), color: 0x1a242e, x: s * 1.32, y: 3.05, z: -2.6 });             // cab side pane
  }
  group.add(bodyMesh(parts));
  // four big spoked drivers per side + animated side rods
  const rods = [];
  for (const side of [-1, 1]) {
    for (const dz of [-1.8, -0.6, 0.6, 1.8]) {
      const w = new THREE.Mesh(driverGeo(0.62), wheelMat);
      w.position.set(side * 0.48, 0.62, dz + 0.4);
      group.add(w);
      wheels.push({ mesh: w, r: 0.62 });
      const flange = new THREE.Mesh(wheelGeo(0.7), wheelMat);
      flange.position.set(side * 0.30, 0.62, dz + 0.4);
      flange.scale.x = 0.4;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.62 });
    }
    const rod = new THREE.Mesh(B(0.1, 0.14, 4.1), rodMat);
    rod.position.set(side * 0.70, 0.62, 0.4);
    rod.castShadow = true;
    group.add(rod);
    rods.push({ mesh: rod, baseY: 0.62, baseZ: 0.4, phase: side > 0 ? 0 : Math.PI / 2, crank: 0.3 });
  }
  // pilot truck up front, trailing truck under the cab — a 2-8-2
  for (const side of [-1, 1]) {
    for (const spec of [{ z: 4.6, r: 0.3 }, { z: -4.15, r: 0.32 }]) {
      const w = new THREE.Mesh(wheelGeo(spec.r), wheelMat);
      w.position.set(side * 0.45, spec.r, spec.z);
      group.add(w);
      wheels.push({ mesh: w, r: spec.r });
      const flange = new THREE.Mesh(wheelGeo(spec.r * 1.16), wheelMat);
      flange.position.set(side * 0.30, spec.r, spec.z);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: spec.r });
    }
  }
  return {
    group, wheels, rods, length: 11.5, bogieSpacing: 7, topY: 3.5,
    stack: new THREE.Vector3(0, 4.1, 4.6), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.4, -2.6),
  };
}

export function buildTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 6.4), color: BLACK, y: 1.0 },
    { geo: B(2.5, 1.9, 6.2), color: STEAM_GREEN, y: 2.1 },
    { geo: taperBoxGeo(2.5, 6.2, 2.85, 6.4, 0.5), color: STEAM_GREEN, y: 3.05 }, // flared coal walls
    { geo: B(0.5, 0.5, 6.21), color: 0xb9982f, y: 2.3, sx: 5.04, sy: 0.16 },     // gold stripe
    { geo: taperBoxGeo(2.2, 3.6, 1.3, 2.4, 0.7), color: 0x1c1c1e, y: 3.3, z: 0.8 }, // heaped coal mound
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.0, 0.36);
  addBogie(group, wheels, -2.0, 0.36);
  return { group, wheels, length: 6.8, bogieSpacing: 4, topY: 3.1 };
}

// =============================== PASSENGER =================================
// open-window heritage coach, green & cream
// bodyColor lets us paint tourist coaches pink, etc. (default green heritage)
export function buildCoach(bodyColor = STEAM_GREEN) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.46, 2.3, 10.6), color: bodyColor, y: 2.35 },     // body core
    { geo: B(2.6, 1.0, 10.6), color: bodyColor, y: 1.7 },       // lower wall
    { geo: B(2.6, 0.35, 10.6), color: bodyColor, y: 3.325 },    // upper wall
    { geo: B(2.5, 0.95, 9.8), color: CREAM, y: 2.675 },           // inset window band
    { geo: B(2.6, 0.95, 0.4), color: bodyColor, y: 2.675, z: 5.1 },  // end walls
    { geo: B(2.6, 0.95, 0.4), color: bodyColor, y: 2.675, z: -5.1 },
    { geo: roofGeo(2.7, 0.24, 11), color: 0x4a3526, y: 3.5 },     // curved roof
    { geo: roofGeo(1.6, 0.3, 11.6), color: 0x5b4332, y: 3.66 },   // rounded clerestory
    { geo: B(2.3, 0.25, 0.8), color: BLACK, y: 1.15, z: 5.6 },    // end platforms
    { geo: B(2.3, 0.25, 0.8), color: BLACK, y: 1.15, z: -5.6 },
    { geo: B(1.5, 0.55, 1.4), color: BLACK, y: 0.72, z: 1.6 },    // battery box
    { geo: C(0.28, 2.4, 8), color: DARK, y: 0.66, z: -1.6, rx: Math.PI / 2 }, // air tank
  ];
  // window posts (frames standing proud of the glass)
  for (let i = -4; i <= 4; i++) {
    parts.push({ geo: B(2.54, 0.97, 0.28), color: bodyColor, y: 2.675, z: i * 1.15 + 0.55 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.36);
  addBogie(group, wheels, -4.2, 0.36);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.0, seat: { x: 1.15, y: 1.25, z: 5.6 } };
}

// Amtrak-style bilevel Superliner — hollow shell with a WALKABLE upper deck:
// solid lower hull, big tinted upper window band, coach seats, ceiling light
// strips, luggage racks, one stair block, open gangway doorways at both ends.
export function buildSuperliner() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    // --- solid below the stripe band ---
    { geo: B(2.7, 2.1, 13.4), color: SILVER, y: 2.0 },                    // lower hull 0.95..3.05
    { geo: B(2.0, 0.7, 3.0), color: BLACK, y: 0.65 },                     // underbody gear
    { geo: C(0.32, 2.2, 8), color: DARK, y: 0.6, z: 2.6, rx: Math.PI / 2 }, // air tank
    // --- raised roof (interior underside y 5.9) ---
    { geo: roofGeo(2.7, 0.32, 13.4), color: 0x8d939c, y: 5.9 },           // rounded roof cap
    { geo: B(2.46, 0.08, 13.3), color: 0xe6e2d6, y: 5.94 },               // interior ceiling panel
    { geo: B(1.2, 0.12, 1.6), color: 0x7a7f87, y: 6.2, z: 3.2 },          // roof vents
    { geo: B(1.2, 0.12, 1.6), color: 0x7a7f87, y: 6.2, z: -3.2 },
    // --- upper-deck floor slab (walk surface y 3.05) ---
    { geo: B(2.46, 0.1, 13.3), color: 0x8f9298, y: 3.0 },
  ];
  // thin (0.12) upper side walls: stripe-band wall, cant strip, posts, stripes
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.12, 0.6, 13.4), color: SILVER, x: s * 1.29, y: 3.3 });  // 3.0..3.6
    parts.push({ geo: B(0.12, 0.6, 13.4), color: SILVER, x: s * 1.29, y: 5.6 });  // 5.3..5.9
    // window posts dividing the big tinted band into panes
    for (let i = -4; i <= 4; i++) {
      parts.push({ geo: B(0.14, 1.76, 0.26), color: SILVER, x: s * 1.29, y: 4.45, z: i * 1.35 });
    }
    // solid corner panels where the glass band ends
    for (const e of [-1, 1]) {
      parts.push({ geo: B(0.12, 1.76, 0.4), color: SILVER, x: s * 1.29, y: 4.45, z: e * 6.25 });
    }
    // red/blue/red stripes riding proud on the stripe-band wall
    parts.push({ geo: B(0.06, 0.14, 13.42), color: AMTK_RED, x: s * 1.366, y: 3.1 });
    parts.push({ geo: B(0.06, 0.26, 13.42), color: AMTK_BLUE, x: s * 1.366, y: 3.3 });
    parts.push({ geo: B(0.06, 0.14, 13.42), color: AMTK_RED, x: s * 1.366, y: 3.5 });
    // painted lower-level windows & end doors on the solid hull
    parts.push({ geo: B(0.05, 0.6, 7.0), color: 0x27303c, x: s * 1.366, y: 2.0 });
    parts.push({ geo: B(0.05, 1.6, 0.9), color: 0x27303c, x: s * 1.366, y: 2.1, z: 5.6 });
    parts.push({ geo: B(0.05, 1.6, 0.9), color: 0x27303c, x: s * 1.366, y: 2.1, z: -5.6 });
  }
  // end walls with a real 1.3w x 2.1h gangway gap (x +-0.65, y 3.05..5.15)
  for (const e of [-1, 1]) {
    parts.push({ geo: B(0.7, 2.85, 0.25), color: SILVER, x: 1.0, y: 4.475, z: e * 6.575 });
    parts.push({ geo: B(0.7, 2.85, 0.25), color: SILVER, x: -1.0, y: 4.475, z: e * 6.575 });
    parts.push({ geo: B(1.3, 0.75, 0.25), color: SILVER, y: 5.525, z: e * 6.575 });   // door header
    parts.push({ geo: B(1.82, 0.24, 0.24), color: 0x55555c, y: 5.32, z: e * 6.74 });  // diaphragm top
    parts.push({ geo: B(2.7, 0.9, 0.3), color: 0x8d939c, y: 1.4, z: e * 6.75 });      // lower diaphragm
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.24, 2.4, 0.24), color: 0x55555c, x: s * 0.78, y: 4.1, z: e * 6.74 }); // diaphragm posts
      parts.push({ geo: B(0.7, 0.14, 0.06), color: AMTK_RED, x: s, y: 3.1, z: e * 6.71 });        // end stripes
      parts.push({ geo: B(0.7, 0.26, 0.06), color: AMTK_BLUE, x: s, y: 3.3, z: e * 6.71 });
      parts.push({ geo: B(0.7, 0.14, 0.06), color: AMTK_RED, x: s, y: 3.5, z: e * 6.71 });
    }
  }
  // --- interior: 8 rows of blue seat pairs, 1.0m aisle kept clear (|x|<0.5) ---
  const seats = [];
  for (let r = 0; r < 8; r++) {
    const z = -4.2 + r * 1.2;
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.72, 0.18, 0.6), color: 0x2a55b0, x: s * 0.86, y: 3.42, z });          // cushion
      parts.push({ geo: B(0.72, 0.66, 0.16), color: 0x24489a, x: s * 0.86, y: 3.8, z: z - 0.31 }); // seat back
      seats.push({ x: s * 0.86, z });
    }
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.4, 0.06, 12.6), color: 0xf7ecc0, x: s * 0.6, y: 5.84 });                // warm light strips
    parts.push({ geo: B(0.5, 0.05, 11.6), color: 0x9aa0a8, x: s * 0.98, y: 4.92, rz: -s * 0.16 }); // luggage racks
  }
  parts.push({ geo: B(0.62, 1.15, 1.3), color: 0x9aa0a8, x: -0.9, y: 3.62, z: 5.75 });  // stair block (one end)
  parts.push({ geo: B(0.6, 0.35, 0.45), color: 0x7a8088, x: -0.9, y: 3.22, z: 4.82 });  // bottom step hint
  // ---- exterior detail (gfx/trainkit.js): fluted stainless, doors, gear ----
  for (const s of [-1, 1]) {
    flutingParts(parts, { s, x: 1.352, y0: 1.02, y1: 1.62, len: 13.4, n: 4 });
    flutingParts(parts, { s, x: 1.352, y0: 2.42, y1: 2.98, len: 13.4, n: 4 });
    flutingParts(parts, { s, x: 1.352, y0: 5.36, y1: 5.86, len: 13.4, n: 3 });
    for (const z of [-2.1, -0.7, 0.7, 2.1]) parts.push({ geo: B(0.07, 0.66, 0.2), color: SILVER, x: s * 1.372, y: 2.0, z }); // lower window posts
    for (const e of [-1, 1]) {
      const dz = e * 5.6;
      parts.push({ geo: B(0.07, 0.75, 0.8), color: SILVER, x: s * 1.372, y: 1.68, z: dz });        // door lower panel
      parts.push({ geo: B(0.08, 1.7, 0.05), color: 0x8d939c, x: s * 1.372, y: 2.1, z: dz - 0.47 }); // door frame
      parts.push({ geo: B(0.08, 1.7, 0.05), color: 0x8d939c, x: s * 1.372, y: 2.1, z: dz + 0.47 });
      grabParts(parts, s * 1.41, 2.0, dz - 0.62, 1.1);
      grabParts(parts, s * 1.41, 2.0, dz + 0.62, 1.1);
      parts.push({ geo: B(0.26, 0.05, 0.9), color: 0x8a9098, x: s * 1.42, y: 1.22, z: dz });        // door threshold step
      parts.push({ geo: B(0.05, 0.12, 0.3), color: 0xf7ecc0, x: s * 1.376, y: 3.02, z: dz });       // door light
    }
  }
  underbodyParts(parts, { y: 0.62, z0: -3.9, z1: -1.6 });
  roofFanParts(parts, 0, 6.28, 3.2, 0.5);
  roofFanParts(parts, 0, 6.28, -3.2, 0.5);
  parts.push({ geo: B(1.0, 0.1, 9.0), color: 0x858b94, y: 6.2 });                                    // roof walkway
  parts.push({ geo: C(0.025, 0.7, 5), color: 0x2c2f33, x: 0.5, y: 6.5, z: 5.6 });                    // radio whip
  for (const e of [-1, 1]) couplerParts(parts, e * 6.62, e, { y: 0.95, hep: true });
  group.add(bodyMesh(parts));
  // big tinted upper window bands — see-through from inside (y 3.6..5.3)
  const glass = new THREE.Mesh(mergeParts([
    { geo: B(0.06, 1.7, 12.2), color: 0xffffff, x: 1.29, y: 4.45 },
    { geo: B(0.06, 1.7, 12.2), color: 0xffffff, x: -1.29, y: 4.45 },
  ]), glassMat);
  group.add(glass);
  addBogie(group, wheels, 5.0, 0.42);
  addBogie(group, wheels, -5.0, 0.42);
  return {
    group, wheels, length: 14, bogieSpacing: 10, topY: 6.2,
    seat: { x: 1.2, y: 1.3, z: 6.0 },
    interior: { floorY: 3.05, halfW: 0.95, zMin: -5.4, zMax: 5.4, seats, gangway: true },
  };
}

// Texas Eagle Superliner SLEEPER — same walkable bilevel shell as the coach, but
// dressed for overnight: a deep-blue letterboard with a gold Lone Star, smaller
// "bedroom" windows, and an actual MADE-UP BERTH at the head end. Walk up to the
// berth inside and you can climb in — which whisks you to the private sleeping
// cabin (see sleeperberth.js). `sleeper:true` + `berthZ` flag that spot.
export function buildEagleSleeper() {
  const group = new THREE.Group();
  const wheels = [];
  const STAR = 0xf2c12e;
  const parts = [
    { geo: B(2.7, 2.1, 13.4), color: SILVER, y: 2.0 },                    // lower hull
    { geo: B(2.0, 0.7, 3.0), color: BLACK, y: 0.65 },
    { geo: C(0.32, 2.2, 8), color: DARK, y: 0.6, z: 2.6, rx: Math.PI / 2 },
    { geo: roofGeo(2.7, 0.32, 13.4), color: 0x8d939c, y: 5.9 },           // roof cap
    { geo: B(2.46, 0.08, 13.3), color: 0xe6e2d6, y: 5.94 },               // ceiling
    { geo: B(1.2, 0.12, 1.6), color: 0x7a7f87, y: 6.2, z: 3.2 },
    { geo: B(1.2, 0.12, 1.6), color: 0x7a7f87, y: 6.2, z: -3.2 },
    { geo: B(2.46, 0.1, 13.3), color: 0x8f9298, y: 3.0 },                 // upper deck floor
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.12, 0.6, 13.4), color: SILVER, x: s * 1.29, y: 3.3 });
    // deep-blue letterboard band carrying the name & star (sleeper signature)
    parts.push({ geo: B(0.12, 0.34, 13.4), color: AMTK_BLUE, x: s * 1.29, y: 5.55 });
    // smaller paired "bedroom" windows instead of the coach's long glass band
    for (let i = -3; i <= 3; i++) {
      parts.push({ geo: B(0.14, 1.5, 0.7), color: SILVER, x: s * 1.29, y: 4.4, z: i * 1.7 });
    }
    for (const e of [-1, 1]) {
      parts.push({ geo: B(0.12, 1.76, 0.4), color: SILVER, x: s * 1.29, y: 4.45, z: e * 6.25 });
    }
    // red/blue/red stripes
    parts.push({ geo: B(0.06, 0.14, 13.42), color: AMTK_RED, x: s * 1.366, y: 3.1 });
    parts.push({ geo: B(0.06, 0.26, 13.42), color: AMTK_BLUE, x: s * 1.366, y: 3.3 });
    parts.push({ geo: B(0.06, 0.14, 13.42), color: AMTK_RED, x: s * 1.366, y: 3.5 });
    parts.push({ geo: B(0.05, 0.6, 7.0), color: 0x27303c, x: s * 1.366, y: 2.0 });
    parts.push({ geo: B(0.05, 1.6, 0.9), color: 0x27303c, x: s * 1.366, y: 2.1, z: 5.6 });
    parts.push({ geo: B(0.05, 1.6, 0.9), color: 0x27303c, x: s * 1.366, y: 2.1, z: -5.6 });
    // a big gold Lone Star riding the blue letterboard
    parts.push({ geo: B(0.04, 0.42, 0.42), color: STAR, x: s * 1.372, y: 5.55, z: 4.6, rx: Math.PI / 4 });
    parts.push({ geo: B(0.04, 0.42, 0.42), color: STAR, x: s * 1.372, y: 5.55, z: 4.6 });
    // "TEXAS EAGLE" reduced to little gold tick-marks (readable at game scale)
    for (let i = 0; i < 9; i++) {
      parts.push({ geo: B(0.04, 0.16, 0.18), color: STAR, x: s * 1.372, y: 5.55, z: -2.0 + i * 0.34 });
    }
  }
  // end walls + gangways (identical to the coach so you can walk car-to-car)
  for (const e of [-1, 1]) {
    parts.push({ geo: B(0.7, 2.85, 0.25), color: SILVER, x: 1.0, y: 4.475, z: e * 6.575 });
    parts.push({ geo: B(0.7, 2.85, 0.25), color: SILVER, x: -1.0, y: 4.475, z: e * 6.575 });
    parts.push({ geo: B(1.3, 0.75, 0.25), color: SILVER, y: 5.525, z: e * 6.575 });
    parts.push({ geo: B(1.82, 0.24, 0.24), color: 0x55555c, y: 5.32, z: e * 6.74 });
    parts.push({ geo: B(2.7, 0.9, 0.3), color: 0x8d939c, y: 1.4, z: e * 6.75 });
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.24, 2.4, 0.24), color: 0x55555c, x: s * 0.78, y: 4.1, z: e * 6.74 });
      parts.push({ geo: B(0.7, 0.14, 0.06), color: AMTK_RED, x: s, y: 3.1, z: e * 6.71 });
      parts.push({ geo: B(0.7, 0.26, 0.06), color: AMTK_BLUE, x: s, y: 3.3, z: e * 6.71 });
      parts.push({ geo: B(0.7, 0.14, 0.06), color: AMTK_RED, x: s, y: 3.5, z: e * 6.71 });
    }
  }
  // --- interior: a corridor down one side, sleeping compartments down the other,
  //     and a single MADE-UP BERTH at the head end you can climb into ---
  const seats = [];
  const berthZ = -4.1;
  // the berth itself (bunk frame, mattress, blanket, pillow) on the +X side
  parts.push({ geo: B(0.86, 0.5, 2.0), color: 0x5a3c26, x: 0.5, y: 3.35, z: berthZ });   // bunk frame
  parts.push({ geo: B(0.8, 0.16, 1.9), color: 0xded6c4, x: 0.5, y: 3.62, z: berthZ });    // mattress
  parts.push({ geo: B(0.8, 0.12, 1.2), color: 0x9e2b30, x: 0.5, y: 3.7, z: berthZ + 0.3 });// blanket
  parts.push({ geo: B(0.66, 0.14, 0.4), color: 0xf3eee0, x: 0.5, y: 3.72, z: berthZ - 0.8 });// pillow
  parts.push({ geo: B(0.06, 1.5, 2.0), color: 0x6e4a30, x: 0.94, y: 4.3, z: berthZ });     // privacy wall
  // three compartment doors + benches that double as seats further down the car
  for (let r = 0; r < 4; r++) {
    const z = -1.4 + r * 1.7;
    parts.push({ geo: B(0.06, 1.7, 1.4), color: 0x6e4a30, x: 0.92, y: 3.9, z });            // compartment wall
    parts.push({ geo: B(0.08, 1.5, 0.1), color: 0x9aa0a8, x: 0.86, y: 3.85, z: z + 0.78 }); // door edge
    parts.push({ geo: B(0.7, 0.18, 0.6), color: 0x274a8a, x: 0.5, y: 3.42, z });            // bench cushion
    parts.push({ geo: B(0.7, 0.6, 0.16), color: 0x21407a, x: 0.5, y: 3.8, z: z - 0.31 });   // bench back
    seats.push({ x: 0.5, z });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.4, 0.06, 12.6), color: 0xf7ecc0, x: s * 0.6, y: 5.84 });          // light strips
  }
  parts.push({ geo: B(0.5, 0.05, 11.6), color: 0x9aa0a8, x: -0.98, y: 4.92, rz: 0.16 });    // corridor handrail
  // ---- exterior detail (gfx/trainkit.js): fluted stainless, doors, gear ----
  for (const s of [-1, 1]) {
    flutingParts(parts, { s, x: 1.352, y0: 1.02, y1: 1.62, len: 13.4, n: 4 });
    flutingParts(parts, { s, x: 1.352, y0: 2.42, y1: 2.98, len: 13.4, n: 4 });
    flutingParts(parts, { s, x: 1.352, y0: 5.36, y1: 5.86, len: 13.4, n: 3 });
    for (const z of [-2.1, -0.7, 0.7, 2.1]) parts.push({ geo: B(0.07, 0.66, 0.2), color: SILVER, x: s * 1.372, y: 2.0, z }); // lower window posts
    for (const e of [-1, 1]) {
      const dz = e * 5.6;
      parts.push({ geo: B(0.07, 0.75, 0.8), color: SILVER, x: s * 1.372, y: 1.68, z: dz });        // door lower panel
      parts.push({ geo: B(0.08, 1.7, 0.05), color: 0x8d939c, x: s * 1.372, y: 2.1, z: dz - 0.47 }); // door frame
      parts.push({ geo: B(0.08, 1.7, 0.05), color: 0x8d939c, x: s * 1.372, y: 2.1, z: dz + 0.47 });
      grabParts(parts, s * 1.41, 2.0, dz - 0.62, 1.1);
      grabParts(parts, s * 1.41, 2.0, dz + 0.62, 1.1);
      parts.push({ geo: B(0.26, 0.05, 0.9), color: 0x8a9098, x: s * 1.42, y: 1.22, z: dz });        // door threshold step
      parts.push({ geo: B(0.05, 0.12, 0.3), color: 0xf7ecc0, x: s * 1.376, y: 3.02, z: dz });       // door light
    }
  }
  underbodyParts(parts, { y: 0.62, z0: -3.9, z1: -1.6 });
  roofFanParts(parts, 0, 6.28, 3.2, 0.5);
  roofFanParts(parts, 0, 6.28, -3.2, 0.5);
  parts.push({ geo: B(1.0, 0.1, 9.0), color: 0x858b94, y: 6.2 });                                    // roof walkway
  parts.push({ geo: C(0.025, 0.7, 5), color: 0x2c2f33, x: 0.5, y: 6.5, z: 5.6 });                    // radio whip
  for (const e of [-1, 1]) couplerParts(parts, e * 6.62, e, { y: 0.95, hep: true });
  group.add(bodyMesh(parts));
  const glass = new THREE.Mesh(mergeParts([
    { geo: B(0.06, 1.4, 12.2), color: 0xffffff, x: 1.29, y: 4.4 },
    { geo: B(0.06, 1.4, 12.2), color: 0xffffff, x: -1.29, y: 4.4 },
  ]), glassMat);
  group.add(glass);
  addBogie(group, wheels, 5.0, 0.42);
  addBogie(group, wheels, -5.0, 0.42);
  return {
    group, wheels, length: 14, bogieSpacing: 10, topY: 6.2,
    seat: { x: 1.2, y: 1.3, z: 6.0 },
    sleeper: true, berthZ,
    interior: { floorY: 3.05, halfW: 0.95, zMin: -5.4, zMax: 5.4, seats, gangway: true },
  };
}

// Genesis-style streamlined diesel (true P42 character) for the Superliner train:
// monocoque slab sides tapering to the roof, one-piece sloped nose with a flush
// windshield band, ditch lights, roof vents, rear radiator hint, skirted tank.
export function buildGenesis() {
  const group = new THREE.Group();
  const wheels = [];
  const WHITE = 0xe8eaee;
  const parts = [
    { geo: B(2.7, 0.5, 13), color: DARK, y: 1.0 },
    // monocoque slab body with slight inward roof taper (2.7 -> 2.34 wide)
    { geo: taperBoxGeo(2.7, 10.6, 2.34, 10.4, 3.2), color: AMTK_BLUE, y: 2.85, z: -1.2 },
    // one-piece sloped nose, flush with the slab sides
    { geo: taperBoxGeo(2.7, 2.5, 2.34, 1.0, 3.2, -0.75), color: AMTK_BLUE, y: 2.85, z: 5.25 },
    { geo: B(2.0, 0.07, 9.6), color: 0x8d939c, y: 4.49, z: -1.3 },
    { geo: B(1.9, 0.62, 0.1), color: 0x1d232b, y: 4.08, z: 5.21, rx: -0.44 },
    { geo: B(0.07, 0.5, 0.9), color: 0x1d232b, x: 1.24, y: 3.9, z: 3.6 },
    { geo: B(0.07, 0.5, 0.9), color: 0x1d232b, x: -1.24, y: 3.9, z: 3.6 },
    { geo: B(0.85, 0.2, 0.12), color: 0xfff6cc, y: 4.42, z: 5.06, rx: -0.44 },
    { geo: B(0.28, 0.18, 0.1), color: 0xfff0b0, x: 0.66, y: 4.4, z: 5.07, rx: -0.44 },
    { geo: B(0.28, 0.18, 0.1), color: 0xfff0b0, x: -0.66, y: 4.4, z: 5.07, rx: -0.44 },
    { geo: B(2.72, 0.34, 10.6), color: AMTK_RED, y: 2.6, z: -1.2 },
    { geo: B(2.72, 0.15, 10.6), color: WHITE, y: 2.3, z: -1.2 },
    { geo: B(0.09, 0.34, 1.7), color: AMTK_RED, x: 1.3, y: 2.6, z: 4.95 },
    { geo: B(0.09, 0.34, 1.7), color: AMTK_RED, x: -1.3, y: 2.6, z: 4.95 },
    { geo: B(0.09, 0.15, 1.85), color: WHITE, x: 1.3, y: 2.3, z: 5.02 },
    { geo: B(0.09, 0.15, 1.85), color: WHITE, x: -1.3, y: 2.3, z: 5.02 },
    { geo: B(2.45, 0.34, 0.1), color: AMTK_RED, y: 2.6, z: 5.9, rx: -0.44 },
    { geo: B(2.5, 0.16, 0.1), color: WHITE, y: 2.3, z: 6.04, rx: -0.44 },
    { geo: B(0.26, 0.26, 0.2), color: 0xfff6cc, x: 0.85, y: 1.6, z: 6.4 },
    { geo: B(0.26, 0.26, 0.2), color: 0xfff6cc, x: -0.85, y: 1.6, z: 6.4 },
    { geo: taperBoxGeo(2.5, 0.7, 2.2, 0.4, 0.65), color: 0x2c2c30, y: 0.85, z: 6.1 },
    // roof vent boxes, exhaust hatch & horn
    { geo: B(1.7, 0.26, 1.8), color: DARK, y: 4.56, z: -3.6 },
    { geo: B(1.5, 0.22, 1.6), color: DARK, y: 4.54, z: 0.6 },
    { geo: B(0.9, 0.3, 1.1), color: 0x6e7480, y: 4.56, z: -2.0 },
    { geo: C(0.06, 0.35, 6), color: SILVER, y: 4.62, z: 2.0, rx: 1.25 },
    // rear radiator grille hint (rear face)
    { geo: B(2.0, 1.3, 0.14), color: 0x27303c, y: 3.5, z: -6.48 },
    // skirted fuel tank — sides flare out to meet the body
    { geo: taperBoxGeo(1.7, 3.2, 2.4, 4.0, 1.0), color: BLACK, y: 0.72, z: -0.5 },
  ];
  // rear radiator side grilles with louver strips
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.1, 1.5, 2.4), color: 0x27303c, x: s * 1.27, y: 3.4, z: -5.1 });
    for (const y of [3.0, 3.4, 3.8]) {
      parts.push({ geo: B(0.12, 0.08, 2.4), color: 0x4a4f57, x: s * 1.28, y, z: -5.1 });
    }
  }
  // ---- exterior detail (gfx/trainkit.js) ----
  for (const s of [-1, 1]) {
    louvreParts(parts, { s, x: 1.245, y: 3.7, z: -0.9, w: 4.6, h: 0.75, n: 7 });                   // engine-room air intakes
    louvreParts(parts, { s, x: 1.3, y: 2.0, z: -3.6, w: 1.6, h: 0.5, n: 4 });                      // equipment blower
    parts.push({ geo: B(0.03, 1.95, 0.75), color: 0x092a55, x: s * 1.325, y: 2.25, z: 2.45 });     // cab door
    parts.push({ geo: B(0.04, 0.5, 0.45), color: 0x1d232b, x: s * 1.3, y: 3.35, z: 2.45 });        // door window
    grabParts(parts, s * 1.39, 2.3, 2.0, 1.7);
    grabParts(parts, s * 1.39, 2.3, 2.9, 1.7);
    stepParts(parts, s, 1.26, 1.25, 2.45, 3);
    parts.push({ geo: B(0.05, 0.2, 0.52), color: 0xf7ecc0, x: s * 1.2, y: 4.22, z: 4.25 });        // lit number board
    parts.push({ geo: C(0.07, 0.07, 10), color: 0xb3261e, x: s * 1.21, y: 1.0, z: 0.5, rz: Math.PI / 2 });  // fuel filler
    parts.push({ geo: C(0.19, 1.5, 12), color: 0x2c2f33, x: s * 0.85, y: 0.62, z: -3.2, rx: Math.PI / 2 }); // main air reservoirs
    parts.push({ geo: B(0.02, 0.46, 0.02), color: 0x101113, x: s * 0.45, y: 4.1, z: 5.29, rx: -0.44, rz: s * 0.5 }); // wipers
    parts.push({ geo: C(0.09, 0.06, 10), color: 0xfff6cc, x: s * 0.85, y: 1.6, z: 6.52, rx: Math.PI / 2 });  // ditch-light lenses
  }
  parts.push({ geo: B(0.06, 0.66, 0.12), color: AMTK_BLUE, y: 4.08, z: 5.24, rx: -0.44 });         // windshield centre post
  parts.push({ geo: B(1.25, 0.2, 1.0), color: 0x8d939c, y: 4.6, z: 3.3 });                         // cab air-conditioner
  roofFanParts(parts, 0, 4.72, -3.6, 0.62);
  roofFanParts(parts, 0, 4.6, -5.4, 0.62);
  roofFanParts(parts, 0, 4.68, 0.6, 0.5);
  for (const dx of [-0.24, 0.24]) parts.push({ geo: C(0.15, 0.3, 12), color: 0x1b1c1f, x: dx, y: 4.8, z: -2.0 }); // exhaust stacks
  hornParts(parts, 0, 4.6, 2.3);
  parts.push({ geo: C(0.16, 0.08, 12), color: 0xe8eaee, x: -0.55, y: 4.58, z: 2.9 });              // GPS dome
  parts.push({ geo: C(0.02, 0.6, 5), color: 0x2c2f33, x: 0.55, y: 4.85, z: 2.9 });                 // radio whip
  parts.push({ geo: B(2.35, 0.42, 0.08), color: 0x26282c, y: 0.5, z: 6.5, rx: 0.45 });             // snow plow blade
  parts.push({ geo: B(0.95, 0.5, 0.9), color: 0x202226, x: 0.5, y: 0.7, z: 2.3 });                 // battery box
  parts.push({ geo: B(0.9, 2.0, 0.06), color: 0x092a55, y: 2.3, z: -6.52 });                       // rear door
  parts.push({ geo: B(0.4, 0.45, 0.07), color: 0x1d232b, y: 3.0, z: -6.53 });
  couplerParts(parts, 6.5, 1, { y: 0.95 });
  couplerParts(parts, -6.5, -1, { y: 0.95, hep: true });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.4, 0.47, { heavy: true, wheelbase: 2.0 });
  addBogie(group, wheels, -4.4, 0.47, { heavy: true, wheelbase: 2.0 });
  return {
    group, wheels, length: 13, bogieSpacing: 8.8, topY: 4.45,
    stack: new THREE.Vector3(0, 4.6, -2.0), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.6, 4.2),
  };
}

// Siemens Charger (Amtrak ALC-42). Blunt nose and a big windshield,
// not the long Genesis point. Navy body, red stripe, gray roof.
export function buildCharger() {
  const group = new THREE.Group();
  const wheels = [];
  const NAVY = 0x041e42;
  const parts = [
    { geo: B(2.55, 0.42, 12.4), color: DARK, y: 0.95 },
    { geo: B(2.5, 2.55, 9.2), color: NAVY, y: 2.35, z: -1.15 },
    { geo: taperBoxGeo(2.5, 2.2, 2.15, 1.15, 2.55, -0.15), color: NAVY, y: 2.35, z: 4.85 },
    { geo: B(2.15, 0.16, 8.6), color: 0x8d939c, y: 3.7, z: -1.2 },
    { geo: B(1.7, 0.7, 0.08), color: 0x1a242e, y: 2.85, z: 5.55 },
    { geo: B(0.08, 0.55, 0.85), color: 0x1a242e, x: 1.22, y: 2.7, z: 3.85 },
    { geo: B(0.08, 0.55, 0.85), color: 0x1a242e, x: -1.22, y: 2.7, z: 3.85 },
    { geo: B(2.52, 0.16, 9.3), color: AMTK_RED, y: 1.55, z: -1.15 },
    { geo: B(2.2, 0.14, 0.08), color: AMTK_RED, y: 1.55, z: 5.35 },
    { geo: B(0.22, 0.16, 0.08), color: 0xfff6cc, x: 0.55, y: 1.15, z: 5.62 },
    { geo: B(0.22, 0.16, 0.08), color: 0xfff6cc, x: -0.55, y: 1.15, z: 5.62 },
    { geo: B(0.16, 0.12, 0.06), color: 0xfff6cc, y: 3.15, z: 5.58 },
    { geo: B(1.7, 0.9, 0.1), color: 0x27303c, y: 2.3, z: -6.15 },
    { geo: B(1.5, 0.85, 3.2), color: BLACK, y: 0.62, z: -0.4 },
    { geo: B(1.3, 0.22, 1.4), color: DARK, y: 3.78, z: -3.4 },
    { geo: C(0.05, 0.32, 6), color: SILVER, y: 3.9, z: 1.6, rx: 1.2 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.08, 0.7, 1.6), color: 0x27303c, x: s * 1.26, y: 2.2, z: -4.6 });
  }
  // ---- exterior detail (gfx/trainkit.js) ----
  for (const s of [-1, 1]) {
    louvreParts(parts, { s, x: 1.262, y: 3.0, z: -1.6, w: 3.4, h: 0.7, n: 6 });
    louvreParts(parts, { s, x: 1.262, y: 2.2, z: -2.6, w: 1.2, h: 0.5, n: 4 });
    parts.push({ geo: B(0.03, 1.85, 0.72), color: 0x0a2a55, x: s * 1.262, y: 2.1, z: 2.75 });      // cab door
    parts.push({ geo: B(0.04, 0.45, 0.42), color: 0x1a242e, x: s * 1.265, y: 2.75, z: 2.75 });
    grabParts(parts, s * 1.31, 2.1, 2.3, 1.6);
    grabParts(parts, s * 1.31, 2.1, 3.2, 1.6);
    stepParts(parts, s, 1.2, 1.15, 2.75, 3);
    parts.push({ geo: B(0.05, 0.18, 0.46), color: 0xf7ecc0, x: s * 1.1, y: 3.4, z: 3.9 });         // number board
    parts.push({ geo: C(0.07, 0.07, 10), color: 0xb3261e, x: s * 0.78, y: 0.8, z: 0.2, rz: Math.PI / 2 });
    parts.push({ geo: C(0.18, 1.3, 12), color: 0x2c2f33, x: s * 0.8, y: 0.58, z: -2.9, rx: Math.PI / 2 });
    parts.push({ geo: B(0.02, 0.5, 0.02), color: 0x101113, x: s * 0.4, y: 2.85, z: 5.6, rz: s * 0.5 });
  }
  parts.push({ geo: B(0.05, 0.72, 0.1), color: NAVY, y: 2.85, z: 5.57 });                          // windshield post
  parts.push({ geo: B(1.15, 0.16, 0.9), color: 0x8d939c, y: 3.86, z: 2.9 });
  roofFanParts(parts, 0, 3.86, -1.4, 0.52);
  roofFanParts(parts, 0, 3.86, -5.0, 0.52);
  roofFanParts(parts, 0, 3.97, -3.4, 0.45);
  hornParts(parts, 0, 3.84, 1.7);
  parts.push({ geo: C(0.14, 0.08, 12), color: 0xe8eaee, x: -0.5, y: 3.82, z: 2.2 });
  parts.push({ geo: B(2.2, 0.4, 0.08), color: 0x26282c, y: 0.48, z: 6.0, rx: 0.4 });
  parts.push({ geo: B(0.85, 1.9, 0.06), color: 0x0a2a55, y: 2.15, z: -5.78 });
  couplerParts(parts, 6.0, 1, { y: 0.92 });
  couplerParts(parts, -6.2, -1, { y: 0.92, hep: true });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.1, 0.46, { heavy: true, wheelbase: 2.0 });
  addBogie(group, wheels, -4.1, 0.46, { heavy: true, wheelbase: 2.0 });
  return {
    group, wheels, length: 13, bogieSpacing: 8.2, topY: 3.85,
    stack: new THREE.Vector3(0, 3.9, -3.4), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.7, 4.3),
  };
}

// New single-level Amtrak car for the Charger. Big windows, not a Superliner.
export function buildAiroCar() {
  const group = new THREE.Group();
  const wheels = [];
  const NAVY = 0x041e42;
  const parts = [
    { geo: B(2.5, 0.35, 12.6), color: DARK, y: 0.85 },
    { geo: B(2.45, 0.7, 12.4), color: NAVY, y: 1.35 },
    { geo: roofGeo(2.4, 0.28, 12.5), color: 0x8d939c, y: 3.55 },
    { geo: B(2.2, 0.06, 12.2), color: 0xe6e2d6, y: 3.42 },
    { geo: B(2.3, 0.08, 12.2), color: 0x6a7078, y: 1.16 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.1, 0.45, 12.4), color: NAVY, x: s * 1.22, y: 1.85 });
    parts.push({ geo: B(0.1, 0.4, 12.4), color: NAVY, x: s * 1.22, y: 3.25 });
    parts.push({ geo: B(0.06, 0.1, 12.45), color: AMTK_RED, x: s * 1.28, y: 1.72 });
    for (let i = -4; i <= 4; i++) {
      parts.push({ geo: B(0.1, 1.05, 0.16), color: NAVY, x: s * 1.22, y: 2.55, z: i * 1.2 });
    }
    for (const e of [-1, 1]) {
      parts.push({ geo: B(0.1, 1.05, 0.45), color: NAVY, x: s * 1.22, y: 2.55, z: e * 5.9 });
    }
  }
  for (const e of [-1, 1]) {
    parts.push({ geo: B(0.55, 2.15, 0.16), color: NAVY, x: 0.9, y: 2.25, z: e * 6.25 });
    parts.push({ geo: B(0.55, 2.15, 0.16), color: NAVY, x: -0.9, y: 2.25, z: e * 6.25 });
    parts.push({ geo: B(1.2, 0.4, 0.16), color: NAVY, y: 3.2, z: e * 6.25 });
  }
  const seats = [];
  for (let r = 0; r < 8; r++) {
    const z = -4.0 + r * 1.15;
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.7, 0.14, 0.55), color: 0x1c3f73, x: s * 0.78, y: 1.42, z });
      parts.push({ geo: B(0.7, 0.5, 0.12), color: 0x16345f, x: s * 0.78, y: 1.72, z: z - 0.26 });
      seats.push({ x: s * 0.78, z });
    }
  }
  // ---- exterior detail (gfx/trainkit.js) ----
  underbodyParts(parts, { y: 0.47, z0: -2.7, z1: 2.7, w: 2.2 });
  for (const z of [-3.6, 3.6]) {
    parts.push({ geo: B(1.7, 0.2, 2.3), color: 0x7d838c, y: 3.9, z });                              // rooftop HVAC
    roofFanParts(parts, 0, 4.02, z - 0.5, 0.42);
    roofFanParts(parts, 0, 4.02, z + 0.5, 0.42);
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.06, 0.28, 12.4), color: NAVY, x: s * 1.24, y: 0.76 });                    // side skirt
    parts.push({ geo: B(0.05, 0.1, 0.28), color: 0xf7ecc0, x: s * 1.275, y: 3.3, z: 5.9 });         // door-side light
  }
  for (const e of [-1, 1]) couplerParts(parts, e * 6.33, e, { y: 0.86, hep: true });
  group.add(bodyMesh(parts));
  const glass = new THREE.Mesh(mergeParts([
    { geo: B(0.05, 1.0, 11.2), color: 0xffffff, x: 1.22, y: 2.55 },
    { geo: B(0.05, 1.0, 11.2), color: 0xffffff, x: -1.22, y: 2.55 },
  ]), glassMat);
  group.add(glass);
  addBogie(group, wheels, 4.4, 0.42);
  addBogie(group, wheels, -4.4, 0.42);
  return {
    group, wheels, length: 13.2, bogieSpacing: 8.8, topY: 3.8,
    seat: { x: 1.05, y: 1.15, z: 5.4 },
    interior: { floorY: 1.2, halfW: 0.9, zMin: -5.3, zMax: 5.3, seats, gangway: true },
  };
}

// =============================== SANTA FE ==================================
// Warbonnet F-unit — the SUPER CHIEF: crisp bulldog nose, red warbonnet sweep
// curving back over a red roof, fluted silver flanks, truck skirts, 3 roof fans.
export function buildWarbonnet() {
  const group = new THREE.Group();
  const wheels = [];
  const RED = 0xc8102e;
  const parts = [
    { geo: B(2.7, 0.5, 13), color: DARK, y: 1.0 },
    { geo: B(2.7, 3.0, 9.6), color: SILVER, y: 2.75, z: -1.45 },            // silver carbody
    // red warbonnet: full-height cab + sweep stepping up the roofline going back
    { geo: B(2.72, 3.02, 2.7), color: RED, y: 2.75, z: 3.25 },              // cab section
    { geo: B(2.73, 1.9, 1.3), color: RED, y: 3.3, z: 1.3 },                 // sweep step 1
    { geo: B(2.74, 1.1, 1.6), color: RED, y: 3.7, z: 0.0 },                 // sweep step 2
    { geo: B(2.745, 0.55, 2.4), color: RED, y: 3.975, z: -1.6 },            // sweep step 3
    // wide flat nose, like the freight engines, in warbonnet colors
    { geo: loftNose([
      { z: 4.4, cy: 2.15, rx: 1.32, ry: 1.05, p: 3.6 },
      { z: 5.2, cy: 2.05, rx: 1.22, ry: 0.98, p: 3.2 },
    ], 16, true), color: RED },
    { geo: B(1.75, 0.58, 0.08), color: 0x1d232b, y: 3.65, z: 4.68 },
    { geo: C(0.26, 0.1, 12), color: 0xfff6cc, y: 2.65, z: 5.28, rx: Math.PI / 2 },
    { geo: B(1.15, 0.26, 0.06), color: BLACK, y: 1.9, z: 5.28 },
    { geo: B(0.05, 0.2, 0.07), color: SILVER, x: -0.28, y: 1.9, z: 5.32 },
    { geo: B(0.05, 0.2, 0.07), color: SILVER, y: 1.9, z: 5.32 },
    { geo: B(0.05, 0.2, 0.07), color: SILVER, x: 0.28, y: 1.9, z: 5.32 },
    { geo: C(0.3, 0.08, 14), color: TCNM_YELLOW, y: 1.38, z: 5.26, rx: Math.PI / 2 },
    { geo: B(0.46, 0.07, 0.05), color: BLACK, y: 1.38, z: 5.32 },
    { geo: B(0.07, 0.44, 0.05), color: BLACK, y: 1.38, z: 5.34 },
    // roof: red rounded caps front-to-back + nose crown
    { geo: roofGeo(2.6, 0.26, 8.4), color: RED, y: 4.25, z: -2.05 },
    { geo: roofGeo(2.6, 0.28, 2.5), color: RED, y: 4.25, z: 3.35 },
    { geo: roofGeo(1.7, 0.14, 0.8), color: RED, y: 4.46, z: 4.95 },
    // fluted silver band low on the flanks
    { geo: B(2.74, 0.55, 9.6), color: 0xb8bcc4, y: 1.66, z: -1.45 },
    // cab side windows + rear door
    { geo: B(0.06, 0.6, 1.0), color: 0x1d232b, x: 1.37, y: 3.6, z: 3.6 },
    { geo: B(0.06, 0.6, 1.0), color: 0x1d232b, x: -1.37, y: 3.6, z: 3.6 },
    { geo: B(1.2, 1.9, 0.1), color: 0x8d939c, y: 2.3, z: -6.26 },
    { geo: B(1.8, 0.95, 3.0), color: BLACK, y: 0.58, z: 0.6 },              // fuel tank
  ];
  // 3 detailed roof fans: ring + darker inset + silver cross brace
  for (const z of [-2.0, -3.5, -5.0]) {
    parts.push({ geo: C(0.44, 0.2, 12), color: DARK, y: 4.5, z });
    parts.push({ geo: C(0.32, 0.24, 10), color: 0x202024, y: 4.52, z });
    parts.push({ geo: B(0.78, 0.04, 0.07), color: 0x9aa0a8, y: 4.62, z });
    parts.push({ geo: B(0.07, 0.04, 0.78), color: 0x9aa0a8, y: 4.62, z });
  }
  // yellow stripe with black edging tracing the warbonnet sweep boundary
  const SEP = [
    { v: 1, y: 1.8,  z: 1.94,  len: 1.2 },   // down the cab rear to the sill
    { v: 0, y: 2.36, z: 1.3,   len: 1.5 },   // under sweep step 1
    { v: 1, y: 2.76, z: 0.67,  len: 0.95 },  // step 1 rear
    { v: 0, y: 3.16, z: 0.0,   len: 1.6 },   // under step 2
    { v: 1, y: 3.44, z: -0.78, len: 0.7 },   // step 2 rear
    { v: 0, y: 3.72, z: -1.78, len: 2.2 },   // under step 3
    { v: 1, y: 3.98, z: -2.78, len: 0.6 },   // step 3 rear
  ];
  for (const e of SEP) {
    parts.push({ geo: e.v ? B(2.78, e.len + 0.16, 0.3) : B(2.78, 0.3, e.len + 0.16), color: BLACK, y: e.y, z: e.z });
    parts.push({ geo: e.v ? B(2.8, e.len, 0.13) : B(2.8, 0.13, e.len), color: TCNM_YELLOW, y: e.y, z: e.z });
  }
  // roof horn + steam-generator stack at the rear
  parts.push({ geo: C(0.06, 0.45, 6), color: 0x9aa0a8, x: 0.2, y: 4.6, z: 4.1, rx: 1.3 });
  parts.push({ geo: C(0.13, 0.3, 8), color: 0x2c2c30, y: 4.55, z: -5.85 });
  for (const s of [-1, 1]) {
    // lit number boards angled beside the headlight
    parts.push({ geo: B(0.36, 0.22, 0.08), color: 0xfff0b0, x: s * 0.7, y: 3.15, z: 5.26 });
    // fluting strips standing proud of the silver band
    for (const y of [1.5, 1.66, 1.82]) {
      parts.push({ geo: B(0.05, 0.09, 9.6), color: 0xb8bcc4, x: s * 1.38, y, z: -1.45 });
    }
    // side skirts over the trucks
    parts.push({ geo: B(0.1, 0.62, 2.9), color: SILVER, x: s * 1.34, y: 0.93, z: 4.3 });
    parts.push({ geo: B(0.1, 0.62, 2.9), color: SILVER, x: s * 1.34, y: 0.93, z: -4.3 });
    // F-unit portholes, two per flank
    for (const z of [-2.4, -4.8]) {
      parts.push({ geo: C(0.16, 0.06, 8), color: 0x27303c, x: s * 1.36, y: 3.2, z, rz: Math.PI / 2 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.45);
  addBogie(group, wheels, -4.3, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.5,
    stack: new THREE.Vector3(0, 4.6, -3.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.8, 5.2),
  };
}

// silver streamliner coach to match the Warbonnet
export function buildStreamliner() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.48, 2.4, 11.6), color: SILVER, y: 2.4 },           // body core
    { geo: B(2.6, 1.15, 11.6), color: SILVER, y: 1.775 },         // lower wall
    { geo: B(2.6, 0.45, 11.6), color: SILVER, y: 3.375 },         // upper wall
    { geo: B(2.54, 0.75, 10.6), color: 0x27303c, y: 2.75 },       // inset window band
    { geo: B(2.6, 0.8, 0.5), color: SILVER, y: 2.75, z: 5.55 },   // end walls
    { geo: B(2.6, 0.8, 0.5), color: SILVER, y: 2.75, z: -5.55 },
    { geo: B(2.66, 0.35, 11.62), color: 0xb8bcc4, y: 1.55 },      // fluting
    { geo: B(2.66, 0.3, 11.62), color: 0xb8bcc4, y: 3.45 },       // fluting
    { geo: roofGeo(2.5, 0.34, 11.9), color: 0x9aa0a8, y: 3.6 },   // rounded roof
  ];
  // window posts
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.58, 0.79, 0.26), color: SILVER, y: 2.75, z: i * 1.5 });
  }
  // fluting ribs standing proud of the bands, vents, diaphragms, skirts
  for (const s of [-1, 1]) {
    for (const y of [1.44, 1.58, 1.72]) parts.push({ geo: B(0.05, 0.07, 11.62), color: 0xd2d6dc, x: s * 1.325, y });
    for (const y of [3.38, 3.52]) parts.push({ geo: B(0.05, 0.07, 11.62), color: 0xd2d6dc, x: s * 1.325, y });
    parts.push({ geo: B(0.08, 0.5, 2.5), color: SILVER, x: s * 1.32, y: 0.98, z: 4.2 });
    parts.push({ geo: B(0.08, 0.5, 2.5), color: SILVER, x: s * 1.32, y: 0.98, z: -4.2 });
  }
  for (let z = -4; z <= 4; z += 2) parts.push({ geo: B(0.55, 0.12, 0.85), color: 0x8d939c, y: 3.99, z });
  parts.push({ geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: 5.92 });
  parts.push({ geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: -5.92 });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 3.95, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// round-end observation car — the Super Chief's boattail, with a lit drumhead
export function buildChiefObservation() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.48, 2.4, 10.0), color: SILVER, y: 2.4, z: 0.8 },
    { geo: B(2.6, 1.15, 10.0), color: SILVER, y: 1.775, z: 0.8 },
    { geo: B(2.6, 0.45, 10.0), color: SILVER, y: 3.375, z: 0.8 },
    { geo: B(2.54, 0.75, 9.0), color: 0x27303c, y: 2.75, z: 0.9 },     // window band
    { geo: B(2.6, 0.8, 0.5), color: SILVER, y: 2.75, z: 5.55 },        // front end wall
    { geo: B(2.66, 0.35, 10.02), color: 0xb8bcc4, y: 1.55, z: 0.8 },   // fluting
    { geo: B(2.66, 0.3, 10.02), color: 0xb8bcc4, y: 3.45, z: 0.8 },
    { geo: roofGeo(2.5, 0.34, 10.4), color: 0x9aa0a8, y: 3.6, z: 0.95 },
    // tapered boattail narrowing toward the tip, capped by a rounded roof
    { geo: taperBoxGeo(2.6, 2.5, 1.6, 2.3, 1.9), color: SILVER, y: 2.45, z: -5.15, rx: -Math.PI / 2 },
    { geo: roofGeo(1.8, 0.24, 2.0), color: 0x9aa0a8, y: 3.56, z: -5.0 },
    // wrap-around lounge windows on the tail + rear glass
    { geo: B(1.5, 0.7, 0.14), color: 0x27303c, y: 2.85, z: -6.05 },
    { geo: B(0.12, 0.7, 1.6), color: 0x27303c, x: 1.0, y: 2.85, z: -5.0, ry: 0.25 },
    { geo: B(0.12, 0.7, 1.6), color: 0x27303c, x: -1.0, y: 2.85, z: -5.0, ry: -0.25 },
    // glowing drumhead sign + red marker lights
    { geo: C(0.26, 0.12, 12), color: 0xffd76a, y: 1.95, z: -6.12, rx: Math.PI / 2 },
    { geo: B(0.1, 0.1, 0.1), color: 0xe23b3b, x: 0.7, y: 3.4, z: -6.0 },
    { geo: B(0.1, 0.1, 0.1), color: 0xe23b3b, x: -0.7, y: 3.4, z: -6.0 },
    // front diaphragm only — nothing couples behind the tail
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: 5.92 },
  ];
  for (let i = -2; i <= 3; i++) {
    parts.push({ geo: B(2.58, 0.79, 0.26), color: SILVER, y: 2.75, z: i * 1.5 - 0.4 });
  }
  for (let z = -3; z <= 4; z += 2) parts.push({ geo: B(0.55, 0.12, 0.85), color: 0x8d939c, y: 3.99, z });
  for (const s of [-1, 1]) {
    for (const y of [1.44, 1.58, 1.72]) parts.push({ geo: B(0.05, 0.07, 10.02), color: 0xd2d6dc, x: s * 1.325, y, z: 0.8 });
    for (const y of [3.38, 3.52]) parts.push({ geo: B(0.05, 0.07, 10.02), color: 0xd2d6dc, x: s * 1.325, y, z: 0.8 });
    parts.push({ geo: B(0.08, 0.5, 2.5), color: SILVER, x: s * 1.32, y: 0.98, z: 4.2 });
    parts.push({ geo: B(0.08, 0.5, 2.3), color: SILVER, x: s * 1.32, y: 0.98, z: -3.9 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 3.95, seat: { x: 1.15, y: 1.25, z: 4.4 } };
}

// =============================== JUPITER ===================================
// the 4-4-0 from the Golden Spike (1869): balloon stack, bright colors, brass
export function buildJupiter() {
  const group = new THREE.Group();
  const wheels = [];
  const BOILER = 0x4a6a8a;   // russia-iron blue
  const CABRED = 0x9e2b25;
  const BRASS = 0xd4af37;
  const parts = [
    { geo: B(2.2, 0.3, 9.4), color: 0x2c2c30, y: 0.95 },
    { geo: C(0.8, 5.2, 12), color: BOILER, y: 1.95, z: 1.3, rx: Math.PI / 2 },   // boiler
    { geo: C(0.84, 0.5, 12), color: BRASS, y: 1.95, z: 2.4, rx: Math.PI / 2 },   // brass band
    { geo: C(0.82, 0.1, 12), color: BRASS, y: 1.95, z: 0.9, rx: Math.PI / 2 },   // thin brass bands
    { geo: C(0.82, 0.1, 12), color: BRASS, y: 1.95, z: -0.5, rx: Math.PI / 2 },
    { geo: C(0.84, 1.0, 12), color: BLACK, y: 1.95, z: 4.0, rx: Math.PI / 2 },   // smokebox
    { geo: C(0.72, 0.1, 12), color: 0x3c3c40, y: 1.95, z: 4.52, rx: Math.PI / 2 }, // proud smokebox face
    { geo: B(0.3, 0.34, 0.08), color: BRASS, y: 1.95, z: 4.58 },                 // number plate
    // the famous balloon smokestack
    { geo: C(0.22, 1.0, 8), color: BLACK, y: 3.1, z: 3.9 },
    { geo: new THREE.CylinderGeometry(0.85, 0.3, 0.9, 10), color: BLACK, y: 3.9, z: 3.9 },
    { geo: C(0.5, 0.4, 8), color: BRASS, y: 2.85, z: 1.6 },                      // brass dome base
    { geo: domeGeo(0.5, 8), color: BRASS, y: 3.05, z: 1.6 },                     // brass dome cap
    { geo: C(0.45, 0.35, 8), color: BRASS, y: 2.8, z: 0.2 },                     // brass dome base
    { geo: domeGeo(0.45, 8), color: BRASS, y: 2.975, z: 0.2 },                   // brass dome cap
    { geo: B(2.4, 2.0, 1.9), color: CABRED, y: 2.5, z: -3.0 },                   // cab
    { geo: B(2.44, 0.65, 1.0), color: 0xf5e9c8, y: 2.85, z: -3.0 },              // cab windows
    { geo: roofGeo(2.7, 0.22, 2.4), color: 0x5b3a28, y: 3.5, z: -3.0 },          // curved wooden cab roof
    { geo: B(0.8, 0.65, 0.55), color: BRASS, y: 2.7, z: 4.75 },                  // big oil headlamp
    // V-shaped wooden cowcatcher, two angled tapered slabs
    { geo: taperBoxGeo(1.25, 0.16, 0.9, 0.12, 1.25), color: CABRED, x: 0.42, y: 0.7, z: 4.45, rx: 0.85, ry: 0.5 },
    { geo: taperBoxGeo(1.25, 0.16, 0.9, 0.12, 1.25), color: CABRED, x: -0.42, y: 0.7, z: 4.45, rx: 0.85, ry: -0.5 },
  ];
  // brass handrails & little steam cylinders, one per side
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.03, 4.6, 6), color: BRASS, x: s * 0.83, y: 2.45, z: 1.2, rx: Math.PI / 2 });
    parts.push({ geo: C(0.28, 1.1, 8), color: BLACK, x: s * 0.62, y: 0.85, z: 1.9, rx: Math.PI / 2 });
  }
  group.add(bodyMesh(parts));
  // two big spoked red drivers per side + rods
  const rods = [];
  for (const side of [-1, 1]) {
    for (const dz of [-1.6, -0.1]) {
      const w = new THREE.Mesh(driverGeo(0.78), redWheelMat);
      w.position.set(side * 0.48, 0.78, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.78 });
      const flange = new THREE.Mesh(wheelGeo(0.88), redWheelMat);
      flange.position.set(side * 0.30, 0.78, dz);
      flange.scale.x = 0.4;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.78 });
    }
    const rod = new THREE.Mesh(B(0.09, 0.13, 2.2), rodMat);
    rod.position.set(side * 0.70, 0.78, -0.85);
    group.add(rod);
    rods.push({ mesh: rod, baseY: 0.78, baseZ: -0.85, phase: side > 0 ? 0 : Math.PI / 2, crank: 0.34 });
  }
  for (const side of [-1, 1]) {
    for (const dz of [2.3, 3.5]) {
      const w = new THREE.Mesh(wheelGeo(0.34), redWheelMat);
      w.position.set(side * 0.45, 0.34, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.34 });
      const flange = new THREE.Mesh(wheelGeo(0.39), redWheelMat);
      flange.position.set(side * 0.30, 0.34, dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.34 });
    }
  }
  return {
    group, wheels, rods, length: 10, bogieSpacing: 6, topY: 3.3,
    stack: new THREE.Vector3(0, 4.4, 3.9), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.2, -3.0),
  };
}

export function buildJupiterTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.2, 0.3, 5.4), color: 0x2c2c30, y: 0.95 },
    { geo: B(2.35, 1.2, 5.2), color: 0x9e2b25, y: 1.7 },
    { geo: taperBoxGeo(2.35, 5.2, 2.7, 5.4, 0.5), color: 0x9e2b25, y: 2.55 }, // flared sides
    { geo: B(2.39, 0.22, 5.22), color: 0xd4af37, y: 2.1 },                    // gold stripe
    { geo: taperBoxGeo(2.0, 2.6, 1.2, 1.8, 0.55), color: 0x3a2a1c, y: 2.85, z: 0.6 }, // wood mound
    { geo: C(0.18, 1.8, 6), color: 0x5b3a28, y: 3.0, z: 0.1, rz: Math.PI / 2 },       // stacked logs
    { geo: C(0.18, 1.8, 6), color: 0x6e4a30, y: 3.0, z: 0.9, rz: Math.PI / 2 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 1.6, 0.32);
  addBogie(group, wheels, -1.6, 0.32);
  return { group, wheels, length: 5.8, bogieSpacing: 3.2, topY: 2.7 };
}

// old-west wooden coach for the Jupiter
export function buildOldCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.3, 0.3, 9), color: 0x2c2c30, y: 1.0 },
    { geo: B(2.36, 2.1, 8.0), color: 0xc9a23f, y: 2.25 },       // mustard core
    { geo: B(2.5, 0.85, 8.0), color: 0xc9a23f, y: 1.625 },      // lower wall
    { geo: B(2.5, 0.35, 8.0), color: 0xc9a23f, y: 3.125 },      // upper wall
    { geo: B(2.42, 0.85, 7.2), color: 0x5b3a28, y: 2.5 },       // inset brown window band
    { geo: B(2.5, 0.9, 0.45), color: 0xc9a23f, y: 2.5, z: 3.8 },// end walls
    { geo: B(2.5, 0.9, 0.45), color: 0xc9a23f, y: 2.5, z: -3.8 },
    { geo: roofGeo(2.6, 0.2, 8.6), color: 0x5b3a28, y: 3.3 },   // curved roof
    { geo: roofGeo(1.5, 0.28, 9.0), color: 0x6e4a30, y: 3.45 }, // rounded clerestory
    { geo: B(2.2, 0.22, 0.7), color: 0x2c2c30, y: 1.12, z: 4.15 },  // end platforms
    { geo: B(2.2, 0.22, 0.7), color: 0x2c2c30, y: 1.12, z: -4.15 },
  ];
  // window posts
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.46, 0.87, 0.22), color: 0xc9a23f, y: 2.5, z: i * 1.05 + 0.5 });
  }
  // end-platform railings
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.05, 0.55, 0.05), color: 0x2c2c30, x: s * 1.0, y: 1.5, z: e * 4.42 });
      parts.push({ geo: B(0.05, 0.05, 0.62), color: 0x2c2c30, x: s * 1.0, y: 1.78, z: e * 4.16 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.32);
  addBogie(group, wheels, -3.0, 0.32);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.75, seat: { x: 1.1, y: 1.25, z: 4.3 } };
}

// =============================== MODERN FREIGHT ============================
// big orange wide-cab freight diesel (a 2000s "pumpkin")
export function buildPumpkin() {
  const group = new THREE.Group();
  const wheels = [];
  const ORANGE = 0xf07818;
  const parts = [
    { geo: B(2.7, 0.45, 14), color: DARK, y: 1.05 },
    { geo: B(2.76, 0.2, 14.02), color: TCNM_YELLOW, y: 0.85 },          // yellow sill
    { geo: B(2.3, 2.2, 8.4), color: ORANGE, y: 2.4, z: -2.4 },          // long hood
    { geo: B(2.34, 0.5, 8.42), color: BLACK, y: 1.75, z: -2.4 },        // black band
    { geo: roofGeo(2.3, 0.26, 8.2), color: 0x4f4f55, y: 3.5, z: -2.5 }, // rounded hood top
    { geo: taperBoxGeo(2.3, 2.6, 2.9, 2.4, 1.1), color: ORANGE, y: 3.95, z: -5.2 }, // radiator flare
    { geo: C(0.55, 0.18, 12), color: DARK, y: 4.5, z: -5.2 },           // radiator fan ring
    { geo: C(0.4, 0.22, 10), color: 0x202024, y: 4.52, z: -5.2 },       // fan inset
    { geo: B(2.7, 2.5, 2.2), color: ORANGE, y: 2.55, z: 3.4 },          // wide cab
    { geo: B(0.9, 0.62, 0.08), color: 0x1a242e, x: -0.55, y: 3.15, z: 4.5 },
    { geo: B(0.9, 0.62, 0.08), color: 0x1a242e, x: 0.55, y: 3.15, z: 4.5 },
    { geo: B(0.12, 0.7, 0.1), color: ORANGE, y: 3.15, z: 4.54 },
    { geo: B(1.5, 0.48, 0.06), color: 0x1a242e, y: 3.05, z: 2.32 },     // rear cab window
    { geo: roofGeo(2.74, 0.26, 2.4), color: 0x4f4f55, y: 3.8, z: 3.4 }, // curved cab roof
    ...wideCabNose(ORANGE, 4.35, TCNM_YELLOW),
    { geo: B(0.32, 0.18, 0.06), color: 0x111114, x: 0.7, y: 3.55, z: 4.5 },
    { geo: B(0.32, 0.18, 0.06), color: 0x111114, x: -0.7, y: 3.55, z: 4.5 },
    { geo: B(0.22, 0.12, 0.04), color: 0xfff3c4, x: 0.7, y: 3.55, z: 4.54 },
    { geo: B(0.22, 0.12, 0.04), color: 0xfff3c4, x: -0.7, y: 3.55, z: 4.54 },
    { geo: B(1.7, 1.15, 0.08), color: 0x27303c, y: 2.35, z: -6.58 },    // rear grille
    { geo: C(0.2, 0.45, 8), color: BLACK, y: 3.75, z: -1.0 },           // exhaust stack
    { geo: C(0.07, 0.4, 6), color: SILVER, y: 4.15, z: 3.0, rx: 1.3 },  // horn
    { geo: B(2.0, 1.0, 3.6), color: BLACK, y: 0.6, z: 0.4 },            // fuel tank
  ];
  // walkway handrails, stanchions & step boxes
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 7.8), color: TCNM_YELLOW, x: s * 1.3, y: 2.05, z: -2.3 });
    parts.push({ geo: B(0.06, 0.55, 1.15), color: 0x1a242e, x: s * 1.37, y: 3.15, z: 3.4 });
    for (const z of [-6.0, -4.2, -2.4, -0.6, 1.2]) {
      parts.push({ geo: B(0.05, 0.75, 0.05), color: TCNM_YELLOW, x: s * 1.3, y: 1.65, z });
    }
    parts.push({ geo: B(0.5, 0.45, 0.5), color: DARK, x: s * 1.15, y: 0.6, z: 4.7 });
    parts.push({ geo: B(0.5, 0.45, 0.5), color: DARK, x: s * 1.15, y: 0.6, z: -6.7 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.8, 0.45);
  addBogie(group, wheels, -4.8, 0.45);
  return {
    group, wheels, length: 14, bogieSpacing: 9.6, topY: 4.1,
    stack: new THREE.Vector3(0, 3.8, -1.0), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.5, 3.4),
  };
}

// container well car — colorful double-stacked boxes
const CONTAINER_COLORS = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd8d8d8, 0xb8742d, 0x53428a];
export function buildWellCar(variant = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const c1 = CONTAINER_COLORS[variant % CONTAINER_COLORS.length];
  const c2 = CONTAINER_COLORS[(variant + 3) % CONTAINER_COLORS.length];
  const parts = [
    { geo: B(2.6, 0.6, 11.4), color: 0x2c2c30, y: 1.0 },               // well frame
    { geo: B(2.5, 2.0, 9.6), color: c1, y: 2.1 },                       // lower box
    { geo: B(2.5, 2.0, 9.6), color: c2, y: 4.1 },                       // upper box
    { geo: B(2.54, 2.02, 0.5), color: 0x1d1d20, y: 2.1, z: 4.6 },       // door ribs
    { geo: B(2.54, 2.02, 0.5), color: 0x1d1d20, y: 4.1, z: -4.6 },
  ];
  // corner posts on the well frame
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push({ geo: B(0.22, 1.0, 0.3), color: 0x1d1d20, x: sx * 1.21, y: 1.55, z: sz * 5.5 });
    }
  }
  // container corrugation: proud same-color ribs catch the flat shading
  for (let i = -4; i <= 4; i++) {
    parts.push({ geo: B(2.56, 1.94, 0.16), color: c1, y: 2.1, z: i * 0.85 });
    parts.push({ geo: B(2.56, 1.94, 0.16), color: c2, y: 4.1, z: i * 0.85 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 5.2 };
}

// =============================== GALLOPING GOOSE ===========================
// the funny little Colorado railbus: bus cab up front, freight box behind
export function buildGoose() {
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
export function buildBoxcar(color = 0x7a3b2e) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.55, 2.45, 8.6), color: color, y: 2.42 },
    { geo: roofGeo(2.62, 0.22, 8.8), color: ROOF, y: 3.68 },
    { geo: C(0.22, 0.06, 8), color: 0xc8c8cc, y: 2.15, z: -4.32, rx: Math.PI / 2 }, // brake wheel
    { geo: B(0.06, 0.55, 0.06), color: 0x8a8a92, y: 1.7, z: -4.28 },
  ];
  for (let i = -4; i <= 4; i++) {
    parts.push({ geo: B(2.48, 0.06, 0.08), color: 0x3a3a40, y: 3.78, z: i * 0.95 });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.08, 1.85, 1.7), color: color, x: s * 1.32, y: 2.35, z: 0.15 });
    parts.push({ geo: B(0.06, 1.9, 0.08), color: 0x2c2c30, x: s * 1.36, y: 2.35, z: -0.68 });
    parts.push({ geo: B(0.06, 1.9, 0.08), color: 0x2c2c30, x: s * 1.36, y: 2.35, z: 0.98 });
    parts.push({ geo: B(0.06, 0.08, 2.5), color: 0x2c2c30, x: s * 1.36, y: 3.28, z: 0.15 });
    parts.push({ geo: B(0.06, 0.08, 2.5), color: 0x2c2c30, x: s * 1.36, y: 1.42, z: 0.15 });
    for (const e of [-3.9, 3.9]) {
      parts.push({ geo: B(0.05, 2.2, 0.05), color: 0x8a8a92, x: s * 1.18, y: 2.3, z: e });
      parts.push({ geo: B(0.05, 2.2, 0.05), color: 0x8a8a92, x: s * 0.82, y: 2.3, z: e });
      for (const ry of [1.5, 2.05, 2.6, 3.15]) {
        parts.push({ geo: B(0.4, 0.04, 0.05), color: 0x8a8a92, x: s * 1.0, y: ry, z: e });
      }
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.9 };
}

export function buildGondola() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.6, 1.5, 8.6), color: 0x3f3f44, y: 1.95 },
    { geo: taperBoxGeo(2.2, 8.0, 1.5, 7.0, 0.55), color: 0x1c1c1e, y: 2.45 }, // heaped coal load
  ];
  // proud side ribs catch the light
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.68, 1.45, 0.18), color: 0x3f3f44, y: 1.95, z: i * 1.3 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 2.7 };
}

export function buildTankCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: C(1.05, 6.6, 12), color: 0x26262a, y: 2.15, rx: Math.PI / 2 },     // tank barrel
    { geo: domeGeo(1.05, 12), color: 0x26262a, y: 2.15, z: 3.3, rx: Math.PI / 2 },  // round tank ends
    { geo: domeGeo(1.05, 12), color: 0x26262a, y: 2.15, z: -3.3, rx: -Math.PI / 2 },
    { geo: C(0.45, 0.3, 8), color: 0x26262a, y: 3.3 },           // hatch dome base
    { geo: domeGeo(0.45, 8), color: 0x26262a, y: 3.45, sy: 0.5 },// hatch dome cap
    { geo: B(0.9, 0.1, 6.0), color: 0x4a4a50, y: 3.25 },         // top walkway plank
    { geo: taperBoxGeo(2.3, 0.9, 1.8, 0.9, 0.5), color: 0x2c2c30, y: 1.4, z: 2.4 },  // saddle cradles
    { geo: taperBoxGeo(2.3, 0.9, 1.8, 0.9, 0.5), color: 0x2c2c30, y: 1.4, z: -2.4 },
  ];
  // side ladders up to the walkway
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 1.9, 0.05), color: 0x8a8a92, x: s * 1.16, y: 2.1, z: 2.45 });
    parts.push({ geo: B(0.05, 1.9, 0.05), color: 0x8a8a92, x: s * 1.16, y: 2.1, z: 2.75 });
    for (const ry of [1.5, 2.1, 2.7]) {
      parts.push({ geo: B(0.05, 0.05, 0.35), color: 0x8a8a92, x: s * 1.16, y: ry, z: 2.6 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.4 };
}

export function buildLogCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.35, 9), color: 0x4a3526, y: 1.05 },
  ];
  for (const z of [-3.4, 0, 3.4]) {
    parts.push({ geo: B(0.18, 1.6, 0.18), color: BLACK, y: 1.9, x: 1.2, z });
    parts.push({ geo: B(0.18, 1.6, 0.18), color: BLACK, y: 1.9, x: -1.2, z });
    // tie-down chains draped over the load
    parts.push({ geo: B(2.55, 0.07, 0.09), color: 0x232326, y: 3.1, z });
    parts.push({ geo: B(0.07, 1.4, 0.09), color: 0x232326, x: 1.0, y: 2.3, z, rz: 0.5 });
    parts.push({ geo: B(0.07, 1.4, 0.09), color: 0x232326, x: -1.0, y: 2.3, z, rz: -0.5 });
  }
  parts.push({ geo: C(0.5, 8.4, 8), color: 0x6b4a2c, y: 1.7, x: 0.55, rx: Math.PI / 2 });
  parts.push({ geo: C(0.5, 8.0, 8), color: 0x77553a, y: 1.7, x: -0.55, rx: Math.PI / 2 });
  parts.push({ geo: C(0.48, 7.6, 8), color: 0x6b4a2c, y: 2.55, rx: Math.PI / 2 });
  // pale sawn end discs on every log
  for (const e of [-1, 1]) {
    parts.push({ geo: C(0.43, 0.1, 8), color: 0x9c7a52, x: 0.55, y: 1.7, z: e * 4.21, rx: Math.PI / 2 });
    parts.push({ geo: C(0.43, 0.1, 8), color: 0x9c7a52, x: -0.55, y: 1.7, z: e * 4.01, rx: Math.PI / 2 });
    parts.push({ geo: C(0.41, 0.1, 8), color: 0x9c7a52, y: 2.55, z: e * 3.81, rx: Math.PI / 2 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.1 };
}

export function buildCaboose() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 7), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.2, 5.6), color: 0xa3322a, y: 2.3 },
    { geo: B(2.56, 0.1, 5.62), color: CREAM, y: 2.15 },
    { geo: B(0.06, 0.55, 2.2), color: 0x1a242e, x: 1.28, y: 2.55 },
    { geo: B(0.06, 0.55, 2.2), color: 0x1a242e, x: -1.28, y: 2.55 },
    { geo: roofGeo(2.6, 0.24, 6.0), color: 0x4a3526, y: 3.4 },   // curved roof
    { geo: B(1.9, 1.1, 2.0), color: 0xa3322a, y: 4.0 },          // cupola
    { geo: B(0.06, 0.42, 1.3), color: 0x1a242e, x: 0.98, y: 4.15 },
    { geo: B(0.06, 0.42, 1.3), color: 0x1a242e, x: -0.98, y: 4.15 },
    { geo: B(1.15, 0.4, 0.06), color: 0x1a242e, y: 4.15, z: 1.02 },
    { geo: B(1.15, 0.4, 0.06), color: 0x1a242e, y: 4.15, z: -1.02 },
    { geo: roofGeo(2.0, 0.2, 2.2), color: 0x4a3526, y: 4.55 },   // curved cupola roof
    { geo: C(0.12, 0.9, 6), color: BLACK, y: 3.9, z: -1.8 },     // stove pipe
    { geo: C(0.2, 0.08, 6), color: BLACK, y: 4.38, z: -1.8 },    // pipe rain cap
    { geo: B(2.3, 0.25, 0.5), color: BLACK, y: 1.15, z: 3.25 },  // end platforms
    { geo: B(2.3, 0.25, 0.5), color: BLACK, y: 1.15, z: -3.25 },
    { geo: C(0.09, 0.16, 8), color: 0xc43030, x: 0.72, y: 3.55, z: 2.95 },
    { geo: C(0.09, 0.16, 8), color: 0xc43030, x: -0.72, y: 3.55, z: 2.95 },
    { geo: C(0.09, 0.16, 8), color: 0x2f8f4e, x: 0.72, y: 3.55, z: -2.95 },
    { geo: C(0.09, 0.16, 8), color: 0x2f8f4e, x: -0.72, y: 3.55, z: -2.95 },
  ];
  // end railings
  for (const e of [-1, 1]) {
    parts.push({ geo: B(1.95, 0.05, 0.05), color: BLACK, y: 1.8, z: e * 3.45 });
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.05, 0.55, 0.05), color: BLACK, x: s * 0.95, y: 1.5, z: e * 3.45 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.2, 0.36);
  addBogie(group, wheels, -2.2, 0.36);
  return { group, wheels, length: 7, bogieSpacing: 4.4, topY: 3.6, seat: { x: 0, y: 1.27, z: -3.5 } };
}
