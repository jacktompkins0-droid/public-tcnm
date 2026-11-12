// farmstock.js — Lone Star Farm rolling stock: a green farm road-switcher and
// the cars it hauls (covered grain hopper, hay flatcar, milk tank car).
// Convention: car forward = +Z, origin at railhead level, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
// (The cattle car and caboose are reused from stock3.js / stock.js.)
import * as THREE from 'three';
import { buildBoxcar as rbBoxcar, buildOpenHopper as rbOpenHopper, buildCoveredHopper as rbCoveredHopper, buildTankCar as rbTank, buildCaboose as rbCaboose, buildLogCar as rbLogCar } from './freightcars.js';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { buildBoxcar as realBoxcar, buildOpenHopper as realOpenHopper, buildCoveredHopper as realCoveredHopper } from './freightcars.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { addRealBogie } from './gfx/trainkit.js';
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
function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

// =============================== FARM LOCO ==================================
// little green & yellow road-switcher with a "farm" feel — drives the farm train
export function buildFarmLoco() {
  // a real four-axle road switcher in the farm's green and yellow (the body is the game's road diesel)
  return buildRoadDiesel({ length: 12, bogieSpacing: 8, color: FARM_GREEN, accent: FARM_YELLOW, roof: 0x2c3a2a, number: '4020' });
}

// =============================== GRAIN HOPPER ===============================
// covered grain hopper: tan body, peaked covered roof with round loading hatches,
// discharge bays underneath. Filled with golden grain at the home elevator.
export function buildGrainHopper() {
  return realCoveredHopper(0xd8c79c, '40' + String(211 + (grainN++ * 37) % 700), 8);   // a real covered grain hopper, tan
}
let grainN = 0;

// =============================== HAY FLATCAR ================================
// flatcar stacked with big round golden hay bales. `i` just nudges the load
// pattern so a string of them isn't perfectly identical.
export function buildHayFlat(...a) { const o = buildHayFlat__old(...a); return onRealFlat(o); }   // on a real body (gfx/rebody.js)
function buildHayFlat__old(i = 0) {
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
export function buildMilkTank(...a) { const o = buildMilkTank__old(...a); return adopt(o, rbTank(0xf1f1ee), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildMilkTank__old() {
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
