// constructiontrain.js — THE TCNM WORK EXTRA: a maintenance-of-way (MOW) work
// train that forever works the main line, pulling up beside the Rio Verde Depot
// Expansion (see construction.js) to do its job and rolling on to a ballast pit.
//
// Consist (front → rear): a dedicated yellow MOW switcher hauls a rail crane car,
// two equipment flatcars (a mini excavator + a dozer & culvert pipe), two ballast
// hoppers, a rail-&-tie gondola, and a crew/tool car. Amber beacons FLASH on the
// loco, the crane car and the crew car, and the crane SLEWS & LUFFS its lattice
// boom — cradled low over the train while rolling, working the air while parked.
//
// Like the other NPC services in main.js this registers a *permanent* train in the
// shared trains[] list, so it's automatically RIDEABLE whenever it pauses or crawls
// (main.js's boarding scan). buildConstructionTrain() returns an { update(dt) } that
// main.js ticks each frame for the animated bits (the train's own motion is driven
// by its NpcController, ticked generically with every other train).
import * as THREE from 'three';
import { buildBoxcar as rbBoxcar, buildOpenHopper as rbOpenHopper, buildCoveredHopper as rbCoveredHopper, buildTankCar as rbTank, buildCaboose as rbCaboose, buildLogCar as rbLogCar } from './freightcars.js';
import { buildCenterCab as rbCenterCab } from './centercab.js';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { addRealBogie } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT, clamp, wrap } from './util.js';
import { taperBoxGeo, roofGeo } from './shapes.js';
import { Train } from './train.js';
import { NpcController } from './npc.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

// --- palette ------------------------------------------------------------------
const MOW_Y = 0xf2b21a, MOW_DK = 0xcf9510;          // safety yellow
const MOW_OR = 0xe8731c, MOW_OR_DK = 0xc55a13;      // hi-vis orange (crane)
const BLACK = 0x232326, DARK = 0x3a3a3e, ROOF = 0x55555c;
const STEELC = 0x9aa0a8, LATTICE = 0x8a929c, METAL = 0x6b7079;
const GLASS = 0x16242c, WINDOW = 0x9fd8f0;
const DECK = 0x5a5550, DECK_DK = 0x47433f;          // weathered flatcar planking
const BALLAST = 0x8f897c;                           // grey crushed rock
const TIE = 0x4a3526, TIE_DK = 0x3e2e20, RAILMET = 0x70757d;
const AMBER = 0xffb020;

// --- shared bogie / body helpers (mirror stock.js conventions) ----------------
const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2);   // axle along X
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = WHEEL_MAT;
const cableMat = new THREE.MeshLambertMaterial({ color: 0x20242a });

function bodyMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  m.castShadow = true;
  return m;
}

function addBogie(group, wheels, z, wheelR = 0.38, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

// amber rotating beacon: a glowing lens on a little black base. Each gets its OWN
// material (so the train's update() can pulse emissiveIntensity for the flash) and
// a dark "shade" child so the slow lens spin reads as a sweeping beam. We collect
// { mat, mesh, phase } into the car's beacons[] for the animator to drive.
function addBeacon(group, beacons, x, y, z, phase = 0) {
  group.add(bodyMesh([{ geo: C(0.1, 0.16, 8), color: 0x161616, x, y: y - 0.06, z }])); // base post
  const mat = new THREE.MeshLambertMaterial({ color: AMBER, emissive: AMBER, emissiveIntensity: 0.18, flatShading: true });
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.18, 8), mat);
  lens.position.set(x, y + 0.07, z);
  const shade = new THREE.Mesh(B(0.05, 0.2, 0.3), new THREE.MeshLambertMaterial({ color: 0x121212, flatShading: true }));
  shade.position.set(0, 0, 0.13);
  lens.add(shade);
  group.add(lens);
  beacons.push({ mat, mesh: lens, phase });
}

// =============================== MOW SWITCHER =================================
// a chunky end-cab work switcher: tall yellow cab at the rear, long low hood up
// front, black/yellow safety chevrons on the nose, beacons on the cab roof.
function buildMowSwitcher(...a) { const o = buildMowSwitcher__old(...a); return adopt(o, rbCenterCab({ color: 0xf2b417, accent: 0x17181b, number: 'M1' }), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildMowSwitcher__old() {
  const group = new THREE.Group();
  const wheels = [];
  const beacons = [];
  const parts = [
    { geo: B(2.5, 0.4, 12), color: DARK, y: 1.05 },                      // frame deck
    { geo: B(2.56, 0.18, 12.02), color: BLACK, y: 0.84 },                // sill
    { geo: B(2.5, 2.5, 2.5), color: MOW_Y, y: 2.5, z: 3.5 },             // cab
    { geo: B(2.54, 0.72, 1.6), color: WINDOW, y: 3.05, z: 3.5 },         // cab windows
    { geo: roofGeo(2.56, 0.26, 2.7), color: ROOF, y: 3.8, z: 3.5 },      // cab roof
    { geo: B(2.0, 1.95, 8.2), color: MOW_Y, y: 2.05, z: -1.5 },          // long hood
    { geo: roofGeo(2.04, 0.24, 8.0), color: ROOF, y: 3.05, z: -1.5 },    // hood top
    { geo: B(2.04, 0.5, 8.22), color: BLACK, y: 1.55, z: -1.5 },         // hood black band
    // black/yellow safety chevrons on the hood end (the work-train look)
    { geo: B(2.06, 1.95, 0.1), color: BLACK, y: 2.05, z: -5.62 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: -0.7, y: 1.55, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.0, y: 1.55, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.7, y: 1.55, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: -0.7, y: 2.05, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.0, y: 2.05, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.7, y: 2.05, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: -0.7, y: 2.55, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.0, y: 2.55, z: -5.66, rz: 0.7 },
    { geo: B(0.55, 0.26, 0.16), color: MOW_Y, x: 0.7, y: 2.55, z: -5.66, rz: 0.7 },
    { geo: B(0.5, 0.26, 0.2), color: 0xfff6cc, y: 3.0, z: 4.78 },        // cab-end headlight
    { geo: B(0.5, 0.26, 0.2), color: 0xfff6cc, y: 2.7, z: -5.66 },       // hood-end headlight
    { geo: B(1.7, 0.85, 3.0), color: BLACK, y: 0.55, z: -1.0 },          // fuel tank
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.3, z: -3.6 },             // exhaust stack
    { geo: C(0.07, 0.32, 6), color: STEELC, y: 3.9, z: 2.7, rx: 1.2 },   // horn
  ];
  // walkway handrails + corner step boxes, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 8.0), color: MOW_DK, x: s * 1.18, y: 1.9, z: -1.5 });
    for (const z of [-5.0, -3.2, -1.4, 0.4]) parts.push({ geo: B(0.05, 0.7, 0.05), color: MOW_DK, x: s * 1.18, y: 1.55, z });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: 4.55 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: -5.65 });
  }
  group.add(bodyMesh(parts));
  addBeacon(group, beacons, -0.78, 3.98, 3.5, 0.0);
  addBeacon(group, beacons, 0.78, 3.98, 3.5, 0.5);
  addBogie(group, wheels, 3.9, 0.42);
  addBogie(group, wheels, -3.9, 0.42);
  return {
    group, wheels, beacons, length: 12, bogieSpacing: 7.8, topY: 4.0,
    stack: new THREE.Vector3(0, 3.6, -3.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.4, 3.5), seat: { x: 0.7, y: 1.3, z: 3.5 },
  };
}

// =============================== RAIL CRANE CAR ==============================
// a heavy flatcar carrying a slewing crane: turntable, machinery house + cab,
// luffing lattice boom and a hook with a length of rail slung beneath. The crane
// is animated by the train's update() — see updateCarCranePose + the closure.
const CR = { boomLen: 7.6, shoulderY: 1.0, shoulderZ: 0.65 };   // shoulder in slew-local space

// place the cable/hook/load from the current luff (boomA) & hoist (hookDrop) state,
// all in slew-local space so the rope stays vertical as the boom luffs and slews.
function updateCarCranePose(u) {
  const a = u.boomA;
  const tipZ = CR.shoulderZ + Math.cos(a) * CR.boomLen;
  const tipY = CR.shoulderY + Math.sin(a) * CR.boomLen;
  u.boomPivot.rotation.x = -a;
  const drop = clamp(u.hookDrop, 0.5, tipY - 0.3);
  u.cable.scale.y = drop;
  u.cable.position.set(0, tipY - drop / 2, tipZ);
  u.hook.position.set(0, tipY - drop, tipZ);
}

function buildCraneCar(...a) { const o = buildCraneCar__old(...a); return onRealFlat(o); }   // on a real body (gfx/rebody.js)
function buildCraneCar__old() {
  const group = new THREE.Group();
  const wheels = [];
  const beacons = [];
  // heavy flatcar deck + corner outrigger pads
  const deck = [
    { geo: B(2.7, 0.5, 11), color: DARK, y: 1.0 },                       // frame
    { geo: B(2.74, 0.18, 11.02), color: BLACK, y: 0.74 },                // sill
    { geo: B(2.7, 0.16, 10.6), color: DECK, y: 1.33 },                   // plank deck
    { geo: C(1.0, 0.24, 14), color: 0x4a4a50, y: 1.5 },                  // turntable ring (static)
  ];
  for (let i = 0; i < 5; i++) deck.push({ geo: B(2.72, 0.04, 0.08), color: DECK_DK, y: 1.42, z: -4 + i * 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) deck.push({ geo: B(0.7, 0.3, 0.7), color: METAL, x: sx * 1.12, y: 1.48, z: sz * 4.6 });
  group.add(bodyMesh(deck));

  // --- the slewing crane (rotates about Y) ---
  const slew = new THREE.Group();
  slew.position.set(0, 1.62, 0);
  slew.add(bodyMesh([
    { geo: B(2.3, 1.5, 2.6), color: MOW_OR, y: 0.75, z: -0.5 },          // machinery house
    { geo: B(2.4, 0.85, 1.0), color: MOW_OR_DK, y: 0.5, z: -1.85 },      // counterweight
    { geo: B(1.3, 1.4, 1.4), color: MOW_OR, x: -0.7, y: 0.7, z: 1.0 },   // operator cab
    { geo: B(1.18, 0.95, 0.08), color: GLASS, x: -0.7, y: 0.9, z: 1.71 },// windscreen
    { geo: B(0.08, 0.95, 1.1), color: GLASS, x: -1.31, y: 0.9, z: 1.0 }, // side glass
    { geo: C(0.34, 1.3, 10), color: METAL, x: 0.6, y: 0.62, z: 0.5, rz: Math.PI / 2 }, // winch drum
  ]));

  // --- luffing lattice boom (raises/lowers about X at the shoulder) ---
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, CR.shoulderY, CR.shoulderZ);
  const lattice = [];
  const L = CR.boomLen;
  for (const sx of [-0.4, 0.4]) {
    lattice.push({ geo: B(0.09, 0.09, L), color: LATTICE, x: sx, y: 0.4, z: L / 2 });
    lattice.push({ geo: B(0.09, 0.09, L), color: LATTICE, x: sx, y: -0.4, z: L / 2 });
  }
  for (let z = 0.6; z < L; z += 1.2) {        // web bracing + chords
    lattice.push({ geo: B(0.88, 0.06, 0.06), color: LATTICE, x: 0, y: 0.4, z });
    lattice.push({ geo: B(0.88, 0.06, 0.06), color: LATTICE, x: 0, y: -0.4, z });
    lattice.push({ geo: B(0.06, 0.8, 0.8), color: LATTICE, x: 0.4, y: 0, z, rx: 0.6 });
    lattice.push({ geo: B(0.06, 0.8, 0.8), color: LATTICE, x: -0.4, y: 0, z, rx: -0.6 });
  }
  lattice.push({ geo: B(0.6, 0.36, 0.45), color: METAL, x: 0, y: 0, z: L }); // boom-tip sheave
  boomPivot.add(bodyMesh(lattice));
  slew.add(boomPivot);

  // --- hook block + cable + a slung rail (hang from the SLEW so the rope is vertical) ---
  const cable = new THREE.Mesh(B(0.05, 1, 0.05), cableMat);
  const hook = new THREE.Group();
  hook.add(bodyMesh([
    { geo: B(0.4, 0.4, 0.4), color: 0x2a2e34 },
    { geo: C(0.13, 0.42, 8), color: 0xb8b08a, y: -0.34 },
  ]));
  const load = new THREE.Group();              // a length of rail on slings
  load.add(bodyMesh([
    { geo: B(0.16, 0.16, 4.2), color: RAILMET },
    { geo: B(0.05, 0.62, 0.05), color: 0x111317, y: 0.4, z: -1.5 },
    { geo: B(0.05, 0.62, 0.05), color: 0x111317, y: 0.4, z: 1.5 },
  ]));
  load.position.set(0, -1.2, 0);
  slew.add(cable); slew.add(hook); hook.add(load);
  slew.rotation.y = Math.PI;                   // rest: boom cradled rearward over the train
  group.add(slew);

  addBeacon(group, beacons, 0.95, 1.62, 4.9, 0.25);
  addBeacon(group, beacons, -0.95, 1.62, -4.9, 0.75);
  addBogie(group, wheels, 3.6, 0.4);
  addBogie(group, wheels, -3.6, 0.4);
  const crane = { slew, boomPivot, cable, hook, load, boomA: 0.4, hookDrop: 1.1 };
  updateCarCranePose(crane);
  return { group, wheels, beacons, crane, length: 11, bogieSpacing: 7.2, topY: 1.55 };
}

// =============================== EQUIPMENT FLATCARS ==========================
// a low deck with stake pockets carrying a chained-down machine for transport.
function flatDeck() {
  const parts = [
    { geo: B(2.6, 0.4, 9.4), color: DARK, y: 1.0 },
    { geo: B(2.64, 0.16, 9.42), color: BLACK, y: 0.76 },
    { geo: B(2.6, 0.16, 9.0), color: DECK, y: 1.28 },
  ];
  for (let i = 0; i < 5; i++) parts.push({ geo: B(2.62, 0.04, 0.08), color: DECK_DK, y: 1.37, z: -3.6 + i * 1.8 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) parts.push({ geo: B(0.16, 0.4, 0.2), color: METAL, x: s * 1.32, y: 1.4, z: -3 + i * 2 });
  return parts;
}

// a folded-up mini crawler excavator, chained down for the road
function miniExcavator(z0) {
  return [
    { geo: B(0.9, 0.45, 3.0), color: 0x2a2a2e, x: -0.7, y: 1.62, z: z0 },   // tracks
    { geo: B(0.9, 0.45, 3.0), color: 0x2a2a2e, x: 0.7, y: 1.62, z: z0 },
    { geo: B(2.0, 0.3, 2.4), color: MOW_DK, y: 1.95, z: z0 },               // carbody
    { geo: B(1.9, 0.9, 2.0), color: MOW_Y, y: 2.5, z: z0 - 0.3 },           // house
    { geo: B(1.0, 1.1, 1.1), color: MOW_Y, x: -0.45, y: 2.75, z: z0 + 0.9 },// cab
    { geo: B(0.9, 0.85, 0.08), color: GLASS, x: -0.45, y: 2.85, z: z0 + 1.46 },
    { geo: B(0.9, 0.4, 0.9), color: 0x202024, x: 0.5, y: 2.45, z: z0 - 1.3 },// counterweight
    // boom folded forward low over the deck → stick → bucket resting on the planks
    { geo: B(0.3, 0.35, 2.6), color: MOW_Y, x: 0.3, y: 2.18, z: z0 + 2.0, rx: 0.5 },
    { geo: B(0.26, 0.3, 1.6), color: MOW_DK, x: 0.3, y: 1.82, z: z0 + 3.3 },
    { geo: B(0.75, 0.5, 0.5), color: 0x202024, x: 0.3, y: 1.62, z: z0 + 3.9 },
    // tie-down chains
    { geo: B(0.06, 0.95, 0.06), color: 0x111317, x: -0.8, y: 1.95, z: z0, rz: 0.4 },
    { geo: B(0.06, 0.95, 0.06), color: 0x111317, x: 0.8, y: 1.95, z: z0, rz: -0.4 },
  ];
}

// a small bulldozer with a ROPS cage + blade
function miniDozer(z0) {
  return [
    { geo: B(0.85, 0.6, 3.2), color: 0x2a2a2e, x: -0.7, y: 1.7, z: z0 },    // tracks
    { geo: B(0.85, 0.6, 3.2), color: 0x2a2a2e, x: 0.7, y: 1.7, z: z0 },
    { geo: B(1.7, 0.7, 2.6), color: MOW_Y, y: 2.15, z: z0 - 0.2 },          // body
    { geo: B(1.2, 1.0, 1.2), color: MOW_Y, y: 2.7, z: z0 - 0.8 },           // cab block
    { geo: B(1.1, 0.85, 0.08), color: GLASS, y: 2.85, z: z0 - 0.2 },
    { geo: B(0.1, 1.0, 0.1), color: 0x202024, x: -0.55, y: 3.1, z: z0 - 0.8 }, // ROPS
    { geo: B(0.1, 1.0, 0.1), color: 0x202024, x: 0.55, y: 3.1, z: z0 - 0.8 },
    { geo: B(1.3, 0.1, 1.3), color: 0x202024, y: 3.6, z: z0 - 0.8 },        // ROPS roof
    { geo: B(2.4, 1.0, 0.3), color: MOW_OR, y: 2.0, z: z0 + 2.0 },          // blade
    { geo: B(0.2, 0.7, 1.4), color: MOW_DK, x: -0.9, y: 2.1, z: z0 + 1.4, rx: -0.3 }, // push arms
    { geo: B(0.2, 0.7, 1.4), color: MOW_DK, x: 0.9, y: 2.1, z: z0 + 1.4, rx: -0.3 },
  ];
}

// a stack of grey culvert pipe, laid crosswise (dark inner ring reads as the bore)
function pipeStack(z0) {
  const out = [];
  for (const [ox, oy] of [[-0.62, 0], [0.62, 0], [0, 0.9]]) {
    out.push({ geo: C(0.5, 2.2, 12), color: 0x9a9a96, x: ox, y: 1.85 + oy, z: z0, rz: Math.PI / 2 });
    out.push({ geo: C(0.34, 2.32, 12), color: 0x5a5a56, x: ox, y: 1.85 + oy, z: z0, rz: Math.PI / 2 });
  }
  return out;
}

function buildEquipFlat(...a) { const o = buildEquipFlat__old(...a); return onRealFlat(o); }   // on a real body (gfx/rebody.js)
function buildEquipFlat__old(kind) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = flatDeck();
  if (kind === 'excavator') parts.push(...miniExcavator(-0.8));
  else { parts.push(...miniDozer(-1.6)); parts.push(...pipeStack(3.0)); }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.2, 0.36);
  addBogie(group, wheels, -3.2, 0.36);
  return { group, wheels, length: 9.4, bogieSpacing: 6.4, topY: 1.45 };
}

// =============================== BALLAST HOPPER ==============================
// an open hopper heaped with grey ballast, with two bottom-dump bays underneath.
function buildBallastHopper(...a) { const o = buildBallastHopper__old(...a); return adopt(o, rbOpenHopper(0x6f6a62, 'MW' + (10 + (a[0] || 0)), 8, 0x9a958c), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildBallastHopper__old(i) {
  const group = new THREE.Group();
  const wheels = [];
  const c = i % 2 ? 0x394049 : 0x42424a;
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.6, 1.3, 8.6), color: c, y: 1.95 },                          // hopper body
    { geo: taperBoxGeo(0.8, 1.6, 2.5, 3.6, 1.0), color: 0x2a2a2e, y: 0.9, z: 2.0 },  // bottom-dump bay
    { geo: taperBoxGeo(0.8, 1.6, 2.5, 3.6, 1.0), color: 0x2a2a2e, y: 0.9, z: -2.0 },
    { geo: taperBoxGeo(2.3, 8.0, 1.6, 6.8, 0.6), color: BALLAST, y: 2.55 },// heaped ballast load
  ];
  for (let k = -3; k <= 3; k++) parts.push({ geo: B(2.68, 1.28, 0.16), color: c, y: 1.95, z: k * 1.25 });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 2.85 };
}

// =============================== RAIL & TIE GONDOLA ==========================
// a rusty gondola piled with lengths of running rail and a stack of crossties.
function buildRailGondola(...a) { const o = buildRailGondola__old(...a); return onRealFlat(o); }   // on a real body (gfx/rebody.js)
function buildRailGondola__old() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.6, 1.5, 8.6), color: 0x4a4036, y: 1.95 },                   // gondola body (rusty)
  ];
  for (let k = -3; k <= 3; k++) parts.push({ geo: B(2.68, 1.45, 0.16), color: 0x564a3e, y: 1.95, z: k * 1.3 });
  // load: stacked rail lengths toward the rear, ties piled at the front
  for (const [x, y, col] of [[-0.7, 2.5, RAILMET], [0.0, 2.5, 0x60656d], [0.7, 2.5, RAILMET], [-0.35, 2.78, 0x6a6f77], [0.35, 2.78, RAILMET]]) {
    parts.push({ geo: B(0.16, 0.16, 6.8), color: col, x, y, z: -0.7 });
    for (const e of [-1, 1]) parts.push({ geo: B(0.18, 0.18, 0.1), color: STEELC, x, y, z: -0.7 + e * 3.4 });
  }
  for (let r = 0; r < 3; r++) for (let cc = 0; cc < 2; cc++) {
    parts.push({ geo: B(2.2, 0.2, 0.55), color: cc ? TIE : TIE_DK, y: 2.55 + r * 0.22, z: 3.0 + cc * 0.62 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.0, 0.36);
  addBogie(group, wheels, -3.0, 0.36);
  return { group, wheels, length: 9, bogieSpacing: 6, topY: 2.7 };
}

// =============================== CREW / TOOL CAR ============================
// a boxy yellow crew car (the riding spot at the tail): window band, stove pipe,
// end railings with a toolbox, and a beacon up on the roof.
function buildToolCar(...a) { const o = buildToolCar__old(...a); return adopt(o, rbBoxcar(0xf2b417), { extras: false }); }   // on a real body (gfx/rebody.js)
function buildToolCar__old() {
  const group = new THREE.Group();
  const wheels = [];
  const beacons = [];
  const parts = [
    { geo: B(2.4, 0.3, 7), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.1, 5.8), color: MOW_Y, y: 2.25 },                      // body
    { geo: B(2.56, 0.55, 5.0), color: GLASS, y: 2.55 },                    // window band
    { geo: B(2.54, 0.5, 5.82), color: BLACK, y: 1.45 },                    // sill band
    { geo: roofGeo(2.56, 0.24, 6.2), color: ROOF, y: 3.35 },               // roof
    { geo: C(0.12, 0.7, 6), color: BLACK, y: 3.7, z: -1.8 },               // stove pipe
    { geo: B(2.3, 0.25, 0.6), color: BLACK, y: 1.15, z: 3.2 },             // end platforms
    { geo: B(2.3, 0.25, 0.6), color: BLACK, y: 1.15, z: -3.2 },
    { geo: B(1.4, 0.5, 0.5), color: MOW_OR, y: 1.55, z: 3.15 },            // toolbox
  ];
  for (let i = 0; i < 5; i++) parts.push({ geo: B(2.58, 0.6, 0.3), color: MOW_Y, y: 2.55, z: -2 + i }); // window posts
  for (const e of [-1, 1]) {
    parts.push({ geo: B(1.95, 0.05, 0.05), color: BLACK, y: 1.8, z: e * 3.4 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.55, 0.05), color: BLACK, x: s * 0.95, y: 1.5, z: e * 3.4 });
  }
  group.add(bodyMesh(parts));
  addBeacon(group, beacons, 0, 3.55, 1.6, 0.6);
  addBogie(group, wheels, 2.2, 0.36);
  addBogie(group, wheels, -2.2, 0.36);
  return { group, wheels, beacons, length: 7, bogieSpacing: 4.4, topY: 3.5, seat: { x: 0, y: 1.27, z: -2.6 } };
}

// =============================================================================
// assemble the work extra, register it as a permanent NPC, and return its animator
// =============================================================================
const DEPOT = { x: -600, z: 341 };   // Rio Verde Depot Expansion (matches construction.js)

export function buildConstructionTrain(scene, table, trains, opts = {}) {
  const cars = [
    buildMowSwitcher(),
    buildCraneCar(),
    buildEquipFlat('excavator'),
    buildEquipFlat('dozer'),
    buildBallastHopper(0),
    buildBallastHopper(1),
    buildRailGondola(),
    buildToolCar(),
  ];
  const cruise = opts.cruise ?? 12;
  const train = new Train('TCNM Work Extra', table, cars, wrap(table.L * 0.3, table.L),
    { maxSpeed: opts.maxSpeed ?? 14, maxAccel: 0.45, maxBrake: 1.4 });
  train.addToScene(scene);

  // shuttle between the depot work site and a ballast pit half a lap away
  const siteS = table.closestS(opts.x ?? DEPOT.x, opts.z ?? DEPOT.z);
  const stops = [
    { name: 'Rio Verde Depot Expansion', s: wrap(siteS + train.length / 2, table.L) },
    { name: 'Ballast Pit', s: wrap(siteS + train.length / 2 + table.L * 0.5, table.L) },
  ];
  const controller = new NpcController(train, stops, { cruise, dwell: opts.dwell ?? 30 });

  trains.push({
    train, controller, permanent: true,
    def: { id: 'workextra', name: 'TCNM Work Extra', desc: 'Maintenance-of-way work train', color: '#f2b21a', cruise },
  });

  // gather every beacon + the crane state for the per-frame animation
  const beacons = [];
  for (const car of cars) if (car.beacons) for (const b of car.beacons) beacons.push(b);
  const cu = cars[1].crane;

  let t = 0;
  function update(dt) {
    if (!(dt > 0)) return;
    t += dt;
    // amber beacons: a sharp rotating-beacon flash + a slow lens spin (day & night)
    for (const b of beacons) {
      const ph = (t * 1.7 + b.phase) % 1;
      const flash = Math.pow(Math.max(0, Math.sin(ph * Math.PI * 2)), 6);
      b.mat.emissiveIntensity = 0.16 + 1.5 * flash;
      b.mesh.rotation.y += dt * 7.0;
    }
    // crane: cradled boom over the train while rolling; slews & luffs while parked
    const working = Math.abs(train.v) < 1.0;
    const slewTarget = Math.PI + (working ? Math.sin(t * 0.28) * 1.0 : 0);
    cu.slew.rotation.y += (slewTarget - cu.slew.rotation.y) * Math.min(1, dt * 1.2);
    const boomTarget = working ? 0.82 + Math.sin(t * 0.4) * 0.2 : 0.4;
    cu.boomA += (boomTarget - cu.boomA) * Math.min(1, dt * 0.9);
    cu.hookDrop = working ? 3.0 + Math.sin(t * 0.6) * 1.3 : 1.1;
    cu.load.rotation.y = Math.sin(t * 0.5) * (working ? 0.1 : 0.02);
    updateCarCranePose(cu);
  }

  return { update, train };
}
