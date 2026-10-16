// farmstock.js — Lone Star Farm rolling stock: a green farm road-switcher and
// the cars it hauls (covered grain hopper, hay flatcar, milk tank car).
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
// (The cattle car and caboose are reused from stock3.js / stock.js.)
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, domeGeo } from './shapes.js';

// --- palette -----------------------------------------------------------------
const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const ROOF = 0x55555c;
const SILVER = 0xc9cdd4;
const FARM_GREEN = 0x2f7d34;   // John-Deere-ish farm green
const FARM_YELLOW = 0xf2c92e;  // bright farm yellow
const GRAIN_TAN = 0xe4d6a8;    // covered-hopper cream/tan
const GRAIN_RIB = 0xb9a877;
const HAY_GOLD = 0xd9b34a;     // round hay bales
const HAY_GOLD2 = 0xc89a36;
const DECKWOOD = 0x6e4a2e;
const MILK_WHITE = 0xf4f1e8;   // creamery white
const STEEL = 0x8a8a92;

// --- local helpers (same pattern as stock2.js / stock3.js) -------------------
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

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

// standard two-axle freight bogie at local z position
function addBogie(group, wheels, z, wheelR = 0.4) {
  const frame = bodyMesh([{ geo: B(1.7, 0.35, 2.2), color: BLACK, y: wheelR + 0.25, z }]);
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

// =============================== FARM LOCO ==================================
// little green & yellow road-switcher with a "farm" feel — drives the farm train
export function buildFarmLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 12), color: FARM_GREEN, y: 1.05 },                 // frame deck
    { geo: B(2.56, 0.18, 12.02), color: FARM_YELLOW, y: 0.82 },          // yellow sill stripe
    { geo: B(2.0, 1.9, 7.6), color: FARM_GREEN, y: 2.2, z: -1.4 },       // long hood
    { geo: B(2.04, 0.42, 7.62), color: FARM_YELLOW, y: 2.0, z: -1.4 },   // hood stripe
    { geo: roofGeo(2.04, 0.25, 7.4), color: ROOF, y: 3.15, z: -1.4 },    // rounded hood top
    { geo: B(2.5, 2.35, 1.7), color: FARM_GREEN, y: 2.42, z: 3.2 },      // cab
    { geo: B(2.05, 0.55, 0.08), color: 0x1a242e, y: 2.98, z: 4.02 },
    { geo: B(1.3, 0.45, 0.06), color: 0x1a242e, y: 2.9, z: 2.38 },
    { geo: roofGeo(2.56, 0.25, 1.9), color: ROOF, y: 3.6, z: 3.2 },      // curved cab roof
    { geo: taperBoxGeo(2.0, 1.5, 1.7, 1.2, 1.25), color: FARM_YELLOW, y: 1.88, z: 4.9 }, // nose
    { geo: B(0.55, 0.26, 0.16), color: 0xfff6cc, y: 1.82, z: 5.62 },
    { geo: B(0.2, 0.16, 0.1), color: 0xfff6cc, x: 0.55, y: 1.32, z: 5.7 },
    { geo: B(0.2, 0.16, 0.1), color: 0xfff6cc, x: -0.55, y: 1.32, z: 5.7 },
    { geo: taperBoxGeo(2.1, 0.5, 1.65, 0.16, 0.38), color: BLACK, y: 0.56, z: 5.75 },
    { geo: B(1.7, 0.85, 3.2), color: BLACK, y: 0.55 },                   // fuel tank
    { geo: C(0.42, 0.2, 12), color: DARK, y: 3.42, z: -2.6 },            // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -2.6 },        // fan blades
    { geo: C(0.42, 0.2, 12), color: DARK, y: 3.42, z: -0.6 },            // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -0.6 },        // fan blades
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.5, z: 0.9 },              // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 3.92, z: 2.6, rx: 1.2 },  // horn
    // a friendly green "wheat" diamond on the cab side
    { geo: B(0.05, 0.7, 0.7), color: FARM_YELLOW, x: 1.27, y: 2.5, z: 3.2, rx: Math.PI / 4 },
    { geo: B(0.05, 0.7, 0.7), color: FARM_YELLOW, x: -1.27, y: 2.5, z: 3.2, rx: Math.PI / 4 },
  ];
  // walkway handrails with stanchions, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 7.6), color: FARM_YELLOW, x: s * 1.18, y: 1.95, z: -1.4 });
    parts.push({ geo: B(0.06, 0.5, 0.95), color: 0x1a242e, x: s * 1.27, y: 2.98, z: 3.2 });
    for (const z of [-5.0, -3.2, -1.4, 0.4, 2.2]) {
      parts.push({ geo: B(0.05, 0.7, 0.05), color: FARM_YELLOW, x: s * 1.18, y: 1.6, z });
    }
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

// =============================== GRAIN HOPPER ===============================
// covered grain hopper: tan body, peaked covered roof with round loading hatches,
// discharge bays underneath. Filled with golden grain at the home elevator.
export function buildGrainHopper() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.35, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 7.4), color: GRAIN_TAN, y: 2.45 },                // tall body
    { geo: B(2.66, 0.45, 7.42), color: GRAIN_RIB, y: 1.55 },            // lower band
    { geo: roofGeo(2.62, 0.45, 7.5), color: GRAIN_RIB, y: 3.75 },       // peaked covered roof
    // round loading hatches along the roof spine
    { geo: C(0.34, 0.18, 10), color: 0x9c8c5c, y: 4.0, z: 2.2 },
    { geo: C(0.34, 0.18, 10), color: 0x9c8c5c, y: 4.0, z: 0 },
    { geo: C(0.34, 0.18, 10), color: 0x9c8c5c, y: 4.0, z: -2.2 },
    // sloped discharge bays underneath
    { geo: taperBoxGeo(2.0, 1.6, 1.4, 1.2, 0.6), color: GRAIN_RIB, y: 1.05, z: 1.6 },
    { geo: taperBoxGeo(2.0, 1.6, 1.4, 1.2, 0.6), color: GRAIN_RIB, y: 1.05, z: -1.6 },
  ];
  // vertical exterior ribs
  for (let k = -3; k <= 3; k++) {
    parts.push({ geo: B(0.16, 2.3, 0.2), color: GRAIN_RIB, x: 1.31, y: 2.45, z: k * 1.0 });
    parts.push({ geo: B(0.16, 2.3, 0.2), color: GRAIN_RIB, x: -1.31, y: 2.45, z: k * 1.0 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 4.0 };
}

// =============================== HAY FLATCAR ================================
// flatcar stacked with big round golden hay bales. `i` just nudges the load
// pattern so a string of them isn't perfectly identical.
export function buildHayFlat(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const v = ((i % 2) + 2) % 2;
  const parts = [
    { geo: B(2.5, 0.35, 9), color: 0x4a3526, y: 1.05 },                  // steel underframe
    { geo: B(2.5, 0.22, 8.8), color: DECKWOOD, y: 1.27 },                // wood deck
  ];
  // corner stake pockets
  for (const e of [-1, 1]) for (const s of [-1, 1]) {
    parts.push({ geo: B(0.18, 0.9, 0.18), color: BLACK, x: s * 1.18, y: 1.6, z: e * 4.0 });
  }
  // round hay bales — cylinders laid on their sides (axis along X), two rows
  const baleR = 0.7;
  const rows = [-2.9, -1.0, 0.9, 2.8];
  for (let r = 0; r < rows.length; r++) {
    const z = rows[r];
    // bottom course: two bales side by side
    parts.push({ geo: C(baleR, 1.05, 9), color: HAY_GOLD, x: 0.6, y: 1.27 + baleR, z, rx: Math.PI / 2 });
    parts.push({ geo: C(baleR, 1.05, 9), color: HAY_GOLD2, x: -0.6, y: 1.27 + baleR, z, rx: Math.PI / 2 });
    // pale cut faces on the bale ends
    parts.push({ geo: C(baleR * 0.92, 0.06, 9), color: 0xe8d77a, x: 1.14, y: 1.27 + baleR, z, rx: Math.PI / 2 });
    parts.push({ geo: C(baleR * 0.92, 0.06, 9), color: 0xe8d77a, x: -1.14, y: 1.27 + baleR, z, rx: Math.PI / 2 });
  }
  // top course: a few bales nestled in the valley (offset by variant)
  for (const z of (v === 0 ? [-1.95, 0.0, 1.95] : [-2.9, 0.95, 2.85])) {
    parts.push({ geo: C(baleR, 1.05, 9), color: HAY_GOLD, x: 0, y: 1.27 + baleR * 2.6, z, rx: Math.PI / 2 });
    parts.push({ geo: C(baleR * 0.92, 0.06, 9), color: 0xe8d77a, x: 0.54, y: 1.27 + baleR * 2.6, z, rx: Math.PI / 2 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.2 };
}

// =============================== MILK TANK CAR =============================
// creamery white insulated tank car for fresh dairy from the farm
export function buildMilkTank() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: C(1.05, 6.6, 12), color: MILK_WHITE, y: 2.15, rx: Math.PI / 2 },        // tank barrel
    { geo: domeGeo(1.05, 12), color: MILK_WHITE, y: 2.15, z: 3.3, rx: Math.PI / 2 },   // round ends
    { geo: domeGeo(1.05, 12), color: MILK_WHITE, y: 2.15, z: -3.3, rx: -Math.PI / 2 },
    { geo: C(1.07, 0.5, 12), color: 0x2f7d34, y: 2.15, z: 0, rx: Math.PI / 2 },    // green stripe band
    { geo: C(0.45, 0.3, 8), color: MILK_WHITE, y: 3.3 },                           // hatch base
    { geo: domeGeo(0.45, 8), color: STEEL, y: 3.45, sy: 0.5 },                     // hatch cap
    { geo: B(0.9, 0.1, 6.0), color: STEEL, y: 3.25 },                              // top walkway
    { geo: taperBoxGeo(2.3, 0.9, 1.8, 0.9, 0.5), color: 0x2c2c30, y: 1.4, z: 2.4 },// saddles
    { geo: taperBoxGeo(2.3, 0.9, 1.8, 0.9, 0.5), color: 0x2c2c30, y: 1.4, z: -2.4 },
  ];
  // side ladders up to the walkway
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 1.9, 0.05), color: STEEL, x: s * 1.16, y: 2.1, z: 2.45 });
    parts.push({ geo: B(0.05, 1.9, 0.05), color: STEEL, x: s * 1.16, y: 2.1, z: 2.75 });
    for (const ry of [1.5, 2.1, 2.7]) {
      parts.push({ geo: B(0.05, 0.05, 0.35), color: STEEL, x: s * 1.16, y: ry, z: 2.6 });
    }
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 3.4 };
}
