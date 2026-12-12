// cars.js — DRIVABLE STREET CARS. A handful of cars sit parked along the
// highway — a bright "#1" racer and a row of wedge-nosed supercars outside
// racing team Rosso Racing. Walk up in walk mode, press E to get in, and actually DRIVE
// on the road network with forgiving, kid-friendly arcade physics. Press E
// again to get out and the car stays parked wherever you left it (GTA-style).
//
// Mirrors the karting.js shape exactly:
//   • buildCars(scene, roadTables) — builds the parked car meshes and returns
//     the venue data + an update(); takes the asphalt centerlines that roads.js
//     already built so we can keep the car on the road.
//   • createGame(ctx) — the interactive session: free-driving car physics, a
//     chase camera, and the soft "stay on the road" corridor.
//
// Coordinate convention matches the rest of the game: forward = (sin h, cos h),
// so a car Group with rotation.y = heading points its +z (nose) down the road.
import * as THREE from 'three';
import { clamp } from './util.js';
import { heightAt } from './world.js';
import { wedgeGeo } from './shapes.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildF1Car } from './gfx/f1car.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF_PI = Math.PI / 2;

const ROAD_HALF_W = 5.45;       // matches roads.js asphalt half-width (a two-lane country road, Dec 2026)
// Kickflip ramp west of the car factory. Drive toward -Z, up the slope, off the lip.
const RAMP = { x: 1380, zLip: 356, zToe: 378, halfW: 6.2, rise: 4.8, base: 2.4 };

// scratch (module-level so the hot path never allocates)
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _np = new THREE.Vector3();

// =============================================================================
// CAR MODELS — all from the shared road vehicle builder (gfx/roadcar.js): real sizes, curved bodies with wheel
// arches, glazed cabins, lamps that light at night. Every model is a Group with its nose toward +z and
// userData.wheels (the wheels turn while you drive).
// =============================================================================
// a white roundel with a black number, used on the hero car
function numberTexture(n) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#f2efe6';
  x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill();
  x.lineWidth = 8; x.strokeStyle = '#16161a'; x.stroke();
  x.fillStyle = '#16161a';
  x.font = 'bold 92px Arial, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
let _roundel = null;

// THE HERO: a stout race coupe with twin stripes and a "#1" on each door
function buildHeroCar(color) {
  const g = buildRoadCar({ type: 'coupe', color, accent: 0xf2efe6 });
  if (!_roundel) _roundel = new THREE.MeshBasicMaterial({ map: numberTexture(1), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [-1, 1]) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), _roundel);
    decal.rotation.y = s * HALF_PI;
    decal.position.set(s * (g.userData.spec.W / 2 + 0.008), 0.62, 0.05);
    g.add(decal);
  }
  return g;
}

// The stunt roadster: a white wedge with a dark canopy, a raised rear wing and cold-air thrusters you can see.
function buildRoadster() {
  const g = buildRoadCar({ type: 'roadster', color: 0xf3f4f6 });
  const GOLD = 0xc6a15a;
  const ringGeo = CYL(0.1, 0.1, 0.07, 10);
  const holeGeo = CYL(0.055, 0.055, 0.09, 8);
  const ringMat = new THREE.MeshLambertMaterial({ color: GOLD });
  const holeMat = new THREE.MeshLambertMaterial({ color: 0x07080a });
  const rear = [];
  for (const x of [-0.52, -0.2, 0.2, 0.52]) {
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = HALF_PI;
    ring.position.set(x, 0.36, -2.21);
    g.add(ring);
    const hole = new THREE.Mesh(holeGeo, holeMat);
    hole.rotation.x = HALF_PI;
    hole.position.set(x, 0.36, -2.23);
    g.add(hole);
    rear.push(makePlume(g, x, 0.36, -2.29, 'back'));
  }
  const down = [];
  for (const [x, z] of [[-0.6, 0.6], [0.6, 0.6], [-0.6, -0.7], [0.6, -0.7]]) {
    down.push(makePlume(g, x, 0.12, z, 'down'));
  }
  g.userData.thrusters = { rear, down };
  return g;
}

function makePlume(parent, x, y, z, dir) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.15, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  mesh.position.set(x, y, z);
  if (dir === 'back') mesh.rotation.x = -HALF_PI;
  mesh.scale.set(1, 0.01, 1);
  mesh.visible = false;
  mesh.userData.base = { x, y, z, dir };
  parent.add(mesh);
  return mesh;
}

function posePlumes(list, len) {
  for (const p of list) {
    const b = p.userData.base;
    const on = len > 0.15;
    p.visible = on;
    if (!on) continue;
    p.scale.y = len;
    if (b.dir === 'back') p.position.z = b.z - len * 0.5;
    else p.position.y = b.y - len * 0.5;
  }
}

const car = (type) => (color) => buildRoadCar({ type, color });
// a supercar: a contrasting pin stripe and intake blades (white on dark paint, black on light)
const lum = (c) => (0.3 * (c >> 16 & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c & 255)) / 255;
const buildSupercar = (color) => buildRoadCar({ type: 'super', color, accent: lum(color) > 0.55 ? 0x111214 : 0xf2efe6 });
// how fast each kind goes: [top speed on the road m/s, acceleration m/s²]. Anything not listed is an ordinary car.
const PERF = { super: [48, 34], hero: [38, 26], roadster: [40, 28], tesla: [34, 30], bus: [20, 9], truck: [21, 10], ferrari: [38, 26], f1: [38, 26] };

function buildFerrariF1() {
  // Life-size Rosso Racing SF-26 (or current) open-wheel car, wheels that spin
  const g = buildF1Car({ team: 'Rosso Racing', number: 16, wheels: true, base: 0xdc0000, accent: 0xfff200, helmet: 0xf2e94e });
  g.scale.setScalar(1); // already real size
  return g;
}
function buildF1(team = 'Rosso Racing', num = 16, base = 0xdc0000, accent = 0xfff200) {
  return buildF1Car({ team, number: num, wheels: true, base, accent });
}
const MODELS = {
  hero: buildHeroCar,
  super: buildSupercar,
  tesla: car('electric'),
  roadster: buildRoadster,
  police: car('police'),
  truck: car('truck'),
  bus: car('bus'),
  taxi: car('taxi'),
  pickup: car('pickup'),
  cyber: car('angular'),
  sedan: car('sedan'),
  ferrari: () => buildFerrariF1(),
  f1: (color) => buildF1('Rosso Racing', 16, color || 0xdc0000, 0xfff200),
  // the cars you can buy in the Porsche, Lamborghini and Papaya Racing apps (cardealers.js): bought once, delivered to a mansion,
  // then in the Drive menu as often as you like
  p911: car('p911'), gt3rs: (color) => buildRoadCar({ type: 'gt3rs', color, accent: lum(color) > 0.55 ? 0x111214 : 0xf2efe6 }),
  p918: car('p918'), taycan: car('taycan'), cayenne: car('cayenne'),
  temerario: car('temerario'), revuelto: car('revuelto'), urus: car('urus'),
  artura: car('artura'), m750s: car('m750s'), w1: car('w1'),
};

// Export builders so multiplayer can spawn matching ghost cars for friends.
export function buildCarModel(model, color) {
  const fn = MODELS[model] || buildSupercar;
  return fn(color != null ? color : 0x888888);
}

// where the cars wait, snapped onto the nearest road.
// Lots of spots so kids always find something to drive near towns & stations.
const PARKED_SPEC = [
  // racing team / race row
  { anchor: [690, 565], model: 'hero', color: 0xd11f24, name: 'the #1 Racer' },
  { anchor: [1255, 575], model: 'super', color: 0xd0241c, name: 'a Rosso supercar' },
  { anchor: [1280, 560], model: 'Rosso Racing', color: 0xdc0000, name: 'a Rosso Racing F1 Car' },
  { anchor: [1750, 500], model: 'Rosso Racing', color: 0xdc0000, name: 'a Rosso Racing F1 Car' },
  { anchor: [1205, 558], model: 'super', color: 0xf2c41a, name: 'a Giallo supercar' },
  { anchor: [1150, 545], model: 'super', color: 0x1763c9, name: 'a Blu supercar' },
  { anchor: [-150, 567], model: 'super', color: 0x16161a, name: 'a Nero supercar' },
  { anchor: [210, 705], model: 'super', color: 0x2b9d5a, name: 'a Verde supercar' },
  { anchor: [50, 750], model: 'super', color: 0x9b30ff, name: 'a Purple supercar' },
  { anchor: [1400, 600], model: 'hero', color: 0x1763c9, name: 'the Blue #1' },
  // Volt Motors Car Factory lot — brand-new electric cars ready to drive
  { anchor: [1480, 430], model: 'tesla', color: 0xe82127, name: 'a Red Volt Motors' },
  { anchor: [1460, 450], model: 'tesla', color: 0xf4f4f6, name: 'a Pearl Volt Motors' },
  { anchor: [1500, 410], model: 'tesla', color: 0x1d1d22, name: 'a Midnight Volt Motors' },
  { anchor: [1440, 400], model: 'tesla', color: 0x2a5bd7, name: 'a Blue Volt Motors' },
  { anchor: [1422, 368], model: 'cyber', color: 0xc5ccd4, name: 'the Cybertruck', sit: true, heading: 0.6 },
  // stunt strip just west of the factory — nose points at the kickflip ramp
  { anchor: [1380, 400], model: 'roadster', color: 0xf4f6f8, name: 'the Volt Motors Roadster', sit: true, heading: Math.PI },
  // Austin area
  { anchor: [1700, 500], model: 'taxi', color: 0xf2c41a, name: 'an Austin taxi' },
  { anchor: [1850, 520], model: 'sedan', color: 0x3a7fd6, name: 'an Austin sedan' },
  { anchor: [2000, 580], model: 'police', color: 0x1a2744, name: 'an Austin police car' },
  { anchor: [1550, 480], model: 'bus', color: 0xf2c12e, name: 'an Austin bus' },
  { anchor: [1750, 620], model: 'pickup', color: 0xc45a1a, name: 'an Austin pickup' },
  { anchor: [1600, 480], model: 'tesla', color: 0xe82127, name: 'an Austin Volt Motors' },
  // Bandera / event grounds corridor
  { anchor: [1650, -150], model: 'pickup', color: 0x2b6b3a, name: 'a Bandera pickup' },
  { anchor: [1780, -200], model: 'sedan', color: 0xe05ba0, name: 'a Bandera sedan' },
  { anchor: [1600, -80], model: 'taxi', color: 0xf2c41a, name: 'a Bandera taxi' },
  // Houston / coast side
  { anchor: [2300, 1300], model: 'taxi', color: 0xf2c41a, name: 'a Houston taxi' },
  { anchor: [2400, 1250], model: 'sedan', color: 0x5a6a8a, name: 'a Houston sedan' },
  { anchor: [2200, 1400], model: 'police', color: 0x1a2744, name: 'a Houston police car' },
  { anchor: [2500, 1350], model: 'bus', color: 0x37c46a, name: 'a Houston bus' },
  { anchor: [2350, 1500], model: 'truck', color: 0x3a6ea5, name: 'a Houston truck' },
  // Galveston
  { anchor: [2760, 1900], model: 'sedan', color: 0xe8e0d0, name: 'a Galveston sedan' },
  { anchor: [2700, 1850], model: 'taxi', color: 0xf2c41a, name: 'a Galveston taxi' },
  { anchor: [2800, 1950], model: 'pickup', color: 0x8b3a2a, name: 'a Beach pickup' },
  // San Antonio / hill country-ish
  { anchor: [400, 580], model: 'police', color: 0x1a2744, name: 'a Police cruiser' },
  { anchor: [900, 540], model: 'taxi', color: 0xf2c41a, name: 'a Yellow taxi' },
  { anchor: [1050, 520], model: 'taxi', color: 0xf2c41a, name: 'another taxi' },
  { anchor: [500, 620], model: 'truck', color: 0xc45a1a, name: 'a Delivery truck' },
  { anchor: [1500, 200], model: 'truck', color: 0x3a6ea5, name: 'a Blue box truck' },
  { anchor: [300, 400], model: 'bus', color: 0xf2c12e, name: 'a City bus' },
  { anchor: [-400, 500], model: 'bus', color: 0x37c46a, name: 'a Green bus' },
  { anchor: [800, 300], model: 'pickup', color: 0x2b6b3a, name: 'a Green pickup' },
  { anchor: [1100, 100], model: 'pickup', color: 0x8b3a2a, name: 'a Red pickup' },
  { anchor: [200, 200], model: 'sedan', color: 0x5a6a8a, name: 'a Silver sedan' },
  { anchor: [1600, 500], model: 'sedan', color: 0xe8e0d0, name: 'a White sedan' },
  // Eagle Pass / west
  { anchor: [-1800, 150], model: 'pickup', color: 0x6e5236, name: 'a Ranch pickup' },
  { anchor: [-1700, 200], model: 'sedan', color: 0xb22234, name: 'a Red sedan' },
  // Aspen road
  { anchor: [-1000, 1400], model: 'sedan', color: 0xf4f4f4, name: 'a Snow sedan' },
  { anchor: [-950, 1350], model: 'pickup', color: 0x1763c9, name: 'a Ski pickup' },
];

const SUMMON_MODELS = [
  { model: 'Rosso Racing', color: 0xdc0000, name: 'a Rosso Racing F1 Car' },
  { model: 'cyber', color: 0xc5ccd4, name: 'the Cybertruck' },
  { model: 'hero', color: 0xd11f24, name: 'the #1 Racer' },
  { model: 'tesla', color: 0xe82127, name: 'a Red Volt Motors' },
  { model: 'tesla', color: 0xf4f4f6, name: 'a Pearl Volt Motors' },
  { model: 'tesla', color: 0x1d1d22, name: 'a Midnight Volt Motors' },
  { model: 'super', color: 0xd0241c, name: 'a Red supercar' },
  { model: 'super', color: 0x1763c9, name: 'a Blue supercar' },
  { model: 'taxi', color: 0xf2c41a, name: 'a Yellow taxi' },
  { model: 'police', color: 0x1a2744, name: 'a Police cruiser' },
  { model: 'sedan', color: 0x3a7fd6, name: 'a Blue sedan' },
  { model: 'pickup', color: 0x2b6b3a, name: 'a Green pickup' },
  { model: 'truck', color: 0xc45a1a, name: 'a Delivery truck' },
  { model: 'bus', color: 0xf2c12e, name: 'a City bus' },
];
let _summonIdx = 0;

// pick the road table whose centerline passes closest to (x, z)
function nearestRoad(roadTables, x, z, maxR = 220) {
  let best = null, bd = Infinity, bt = null;
  for (const tbl of roadTables) {
    const r = tbl.nearest(x, z, maxR);
    if (r && r.d < bd) { bd = r.d; best = r; bt = tbl; }
  }
  return best ? { ...best, table: bt } : null;
}

// =============================================================================
export function buildCars(scene, roadTables) {
  // keep a live array reference so regions (e.g. New York) can push extra roads
  const tables = Array.isArray(roadTables) ? roadTables : [];
  const cars = [];

  function placeOnRoad(group, x, z, shoulder = 1.6) {
    const near = nearestRoad(tables, x, z, 280);
    if (near) {
      near.table.posAt(near.s, _p);
      near.table.tanAt(near.s, _t);
      const heading = Math.atan2(_t.x, _t.z);
      const rx = _t.z, rz = -_t.x;
      group.position.set(_p.x + rx * shoulder, _p.y + 0.02, _p.z + rz * shoulder);
      group.rotation.y = heading;
      return { heading, y: _p.y + 0.02, onRoad: true };
    }
    const y = heightAt(x, z) + 0.12;
    group.position.set(x, y, z);
    return { heading: 0, y, onRoad: false };
  }

  function placeAt(group, x, y, z, heading = 0) {
    group.position.set(x, y, z);
    group.rotation.y = heading;
  }

  function parkSpec(spec) {
    const group = (MODELS[spec.model] || buildSupercar)(spec.color);
    if (spec.sit) {
      const y = heightAt(spec.anchor[0], spec.anchor[1]) + 0.12;
      placeAt(group, spec.anchor[0], y, spec.anchor[1], spec.heading || 0);
    } else if (spec.y != null && spec.heading != null) {
      placeAt(group, spec.anchor[0], spec.y, spec.anchor[1], spec.heading);
    } else {
      placeOnRoad(group, spec.anchor[0], spec.anchor[1], spec.shoulder != null ? spec.shoulder : 1.6);
    }
    group.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });   // drivable: never hidden as a far-away thing
    scene.add(group);
    const car = {
      group,
      name: spec.name,
      model: spec.model,
      color: spec.color,
    };
    cars.push(car);
    return car;
  }

  for (const spec of PARKED_SPEC) parkSpec(spec);

  // Kickflip ramp. Low end faces +Z (the Roadster's nose points at it).
  RAMP.base = heightAt(RAMP.x, (RAMP.zLip + RAMP.zToe) * 0.5);
  {
    const ramp = new THREE.Group();
    const deck = new THREE.Mesh(
      wedgeGeo(12.4, RAMP.rise, RAMP.zToe - RAMP.zLip),
      new THREE.MeshLambertMaterial({ color: 0x8d939c, flatShading: true }),
    );
    // wedgeGeo is centered; its high lip is at local -Z. Shift so the lip sits at zLip.
    deck.position.set(RAMP.x, RAMP.base + RAMP.rise * 0.5, (RAMP.zLip + RAMP.zToe) * 0.5);
    deck.castShadow = true;
    deck.receiveShadow = true;
    ramp.add(deck);
    const runLen = 28;
    const run = new THREE.Mesh(B(12.4, 0.18, runLen), new THREE.MeshLambertMaterial({ color: 0x2c3138 }));
    run.position.set(RAMP.x, RAMP.base + 0.08, RAMP.zToe + runLen * 0.5 - 0.4);
    run.receiveShadow = true;
    ramp.add(run);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(B(0.28, 0.45, RAMP.zToe - RAMP.zLip + 1), new THREE.MeshLambertMaterial({ color: 0xf2c12e }));
      rail.position.set(RAMP.x + side * 6.3, RAMP.base + RAMP.rise * 0.72, (RAMP.zLip + RAMP.zToe) * 0.5);
      ramp.add(rail);
    }
    const signC = document.createElement('canvas');
    signC.width = 512; signC.height = 160;
    const sg = signC.getContext('2d');
    sg.fillStyle = '#1a1c22';
    sg.fillRect(0, 0, 512, 160);
    sg.fillStyle = '#f2c12e';
    sg.font = 'bold 78px Arial, sans-serif';
    sg.textAlign = 'center';
    sg.textBaseline = 'middle';
    sg.fillText('KICKFLIP', 256, 82);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 2.5),
      new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(signC) }),
    );
    sign.position.set(RAMP.x, RAMP.base + 3.2, RAMP.zToe + 2.2);
    sign.rotation.y = Math.PI;
    ramp.add(sign);
    scene.add(ramp);
  }

  /** Spawn a fresh driveable car near (x,z) on the nearest road (or at the player). */
  function spawnCarNear(x, z, spec) {
    const pick = spec || SUMMON_MODELS[_summonIdx++ % SUMMON_MODELS.length];
    const group = (MODELS[pick.model] || buildSupercar)(pick.color);
    placeOnRoad(group, x, z, 0.2); // center of lane for easy takeoff
    // if off all roads (e.g. NY before tables registered), still place
    if (!nearestRoad(tables, x, z, 80)) {
      const y = (spec && spec.y != null) ? spec.y : heightAt(x, z) + 0.12;
      group.position.set(x, y, z);
    }
    group.traverse((m) => { if (m.isMesh) { m.userData.noCull = true; m.__noCull = true; } });   // drivable: never hidden as a far-away thing
    scene.add(group);
    const car = {
      group,
      name: pick.name,
      model: pick.model,
      color: pick.color,
      summoned: true,
    };
    cars.push(car);
    return car;
  }

  /** Append extra road TrackTables (New York grid, etc.) — mutates live array. */
  function registerRoads(extra) {
    if (!extra) return;
    for (const t of extra) tables.push(t);
  }

  /** Park one or more driveable cars (used by New York Phase 4). Returns the cars. */
  function parkCars(specs) {
    if (!specs) return [];
    return specs.map((s) => parkSpec(s));
  }
  /** Take a car off the map (a delivered car whose place is taken by a newer one). Not the one you are driving. */
  function removeCar(car) {
    const i = cars.indexOf(car);
    if (i < 0) return false;
    cars.splice(i, 1);
    if (car.group.parent) car.group.parent.remove(car.group);
    return true;
  }

  function update() { /* parked cars sit still; the live one runs in createGame */ }

  return {
    update,
    cars,
    spawnCarNear,
    registerRoads,
    parkCars,
    removeCar,
    nearestRoad: (x, z, maxR) => nearestRoad(tables, x, z, maxR),
    places: [
      { name: 'Volt Motors Roadster', x: 1380, z: 400, kind: 'place' },
      { name: 'Austin Street Cars', x: 1750, z: 520, kind: 'place' },
      { name: 'Houston Street Cars', x: 2350, z: 1350, kind: 'place' },
      { name: 'New York Yellow Cabs', x: 12500, z: -7200, kind: 'place' },
    ],
    createGame: (ctx) => createGame(ctx, { roadTables: tables, spawnCarNear, cars }),
  };
}

// =============================================================================
// THE GAME — free-driving arcade car physics on the open road network
// =============================================================================
function createGame(ctx, env) {
  const { scene, player, camera, setMode, toast, keys } = ctx;
  const { roadTables } = env;

  // physics tuning (arcade, forgiving). Fast on roads, still fun off-road.
  const VMAX = 26, VMAX_SHOULDER = 18, VMAX_GRASS = 14;
  const ACCEL = 18, BRAKE = 32, REV_ACCEL = 10, REV_MAX = 7;
  const DRAG = 1.6, ROLL = 0.35;
  const STEER_RATE = 2.5;
  const ASPHALT_EDGE = ROAD_HALF_W + 2.0;   // past this = on the dirt shoulder
  const CORRIDOR = ROAD_HALF_W + 80;        // soft wall — free roam almost anywhere

  const g = {
    active: false,
    car: null, name: '', model: '', color: 0,
    parked: null,
    pos: new THREE.Vector3(),
    heading: 0,
    v: 0,
    vy: 0,
    vmax: VMAX, acc: ACCEL,
    flying: false,
    air: false,
    flipT: 0,
    roll: 0,
    pitch: 0,
    braking: false,
    roadY: 0,
    camPos: new THREE.Vector3(), camInit: false,
  };

  function angWrap(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a < -Math.PI) a += 2 * Math.PI;
    return a;
  }

  function placeCarVisual() {
    g.car.position.set(g.pos.x, g.roadY, g.pos.z);
    g.car.rotation.order = 'YXZ';
    g.car.rotation.set(g.pitch, g.heading, g.roll);
    const spin = g.v * 0.05;
    const ws = g.car.userData.wheels;
    if (ws) for (const w of ws) w.rotation.x += spin;
  }

  function rampAt(x, z) {
    if (Math.abs(x - RAMP.x) > RAMP.halfW) return null;
    if (z < RAMP.zLip || z > RAMP.zToe) return null;
    const t = (RAMP.zToe - z) / (RAMP.zToe - RAMP.zLip);
    return { t, y: RAMP.base + t * RAMP.rise };
  }

  function onStuntPad() {
    return Math.abs(g.pos.x - RAMP.x) < 16 && g.pos.z > RAMP.zLip - 6 && g.pos.z < RAMP.zToe + 36;
  }

  function start(parked) {
    if (!parked || !parked.group) return;
    g.active = true;
    g.parked = parked;
    g.car = parked.group;
    g.name = parked.name || 'the car';
    g.model = parked.model || 'super';
    g.color = parked.color != null ? parked.color : 0x888888;
    g.vmax = (PERF[g.model] || [VMAX, ACCEL])[0];
    g.acc = (PERF[g.model] || [VMAX, ACCEL])[1];
    g.pos.copy(parked.group.position);
    g.heading = parked.group.rotation.y;
    g.v = 0;
    g.vy = 0;
    g.flying = false;
    g.air = false;
    g.flipT = 0;
    g.roll = 0;
    g.pitch = 0;
    const near = nearestRoad(roadTables, g.pos.x, g.pos.z);
    g.roadY = g.model === 'roadster' ? g.pos.y : (near ? near.y : heightAt(g.pos.x, g.pos.z) + 0.12);
    g.camInit = false;
    // you ride the chase cam — hide the walking avatar so it never clips the roof
    player.group.visible = false;
    if (player.vel) player.vel.set(0, 0, 0);
    setMode('car');
    toast(g.model === 'roadster'
      ? '🚀 Volt Motors Roadster! W gas · A/D steer · F to fly · Space up · Shift down · hit the ramp for a kickflip · E out'
      : g.model === 'cyber'
        ? '🛻 Cybertruck! W gas · S brake · A/D steer · E to get out'
        : `🚗 You're driving ${g.name}! W/↑ gas · S/↓ brake · A/D steer · E to get out`, 7000);
  }

  function exit() {
    if (!g.active) return;
    g.active = false;
    // step out beside the car (to the driver's left), back into walk mode
    const lx = Math.cos(g.heading), lz = -Math.sin(g.heading);  // left of travel
    const ox = g.pos.x - lx * 3.2, oz = g.pos.z - lz * 3.2;
    player.group.visible = true;
    player.spawn(ox, oz);
    if (player.vel) player.vel.set(0, 0, 0);
    g.car = null;
    g.parked = null;
    setMode('walk');
    toast('🚗 Parked it — hop in again any time with E.', 3200);
  }

  // ---- per-frame physics --------------------------------------------------
  function update(dt) {
    if (!g.active) return;
    dt = Math.min(dt, 0.05);

    const gas = keys.has('KeyW') || keys.has('ArrowUp');
    const brk = keys.has('KeyS') || keys.has('ArrowDown');
    const up = keys.has('Space');
    const down = keys.has('ShiftLeft') || keys.has('ShiftRight');
    let steer = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
    g.braking = brk && g.v > 0.2 && !g.flying;

    const stunt = onStuntPad();
    const airborne = g.flying || g.air;

    if (gas) g.v += (g.flying ? 22 : g.acc) * dt;
    else if (brk && !g.flying) {
      if (g.v > 0.1) g.v -= BRAKE * dt;
      else g.v -= REV_ACCEL * dt;
    } else if (brk && g.flying) {
      g.v -= 16 * dt;
    } else {
      const d = (DRAG * Math.sign(g.v) + ROLL * g.v) * dt;
      if (Math.abs(d) > Math.abs(g.v)) g.v = 0; else g.v -= d;
    }

    const near = nearestRoad(roadTables, g.pos.x, g.pos.z);
    const nd = near ? near.d : Infinity;
    let vcap = g.flying ? 42 : VMAX_GRASS;
    if (!g.flying) {
      if (stunt) vcap = g.vmax;
      else if (near) vcap = nd <= ASPHALT_EDGE ? g.vmax : (nd <= CORRIDOR ? VMAX_SHOULDER : VMAX_GRASS);
    }
    g.v = clamp(g.v, g.flying ? -16 : -REV_MAX, vcap);
    if (!airborne && !stunt && nd > ASPHALT_EDGE) g.v *= (1 - 0.25 * dt);

    if (steer && (g.flying || Math.abs(g.v) > 0.25)) {
      const grip = 1 - 0.18 * Math.min(1, Math.abs(g.v) / (g.flying ? 42 : VMAX));
      const dir = g.flying ? 1 : Math.sign(g.v || 1);
      g.heading -= steer * STEER_RATE * grip * dt * dir *
        (g.flying ? 1 : clamp(Math.abs(g.v) / 3, 0.5, 1));
    }

    g.pos.x += Math.sin(g.heading) * g.v * dt;
    g.pos.z += Math.cos(g.heading) * g.v * dt;

    if (!airborne && !stunt) {
      const near2 = nearestRoad(roadTables, g.pos.x, g.pos.z);
      if (near2 && near2.d > CORRIDOR) {
        near2.table.posAt(near2.s, _np);
        const ux = (g.pos.x - _np.x) / near2.d, uz = (g.pos.z - _np.z) / near2.d;
        g.pos.x = _np.x + ux * CORRIDOR;
        g.pos.z = _np.z + uz * CORRIDOR;
        near2.table.tanAt(near2.s, _t);
        const th = Math.atan2(_t.x, _t.z);
        const dh1 = angWrap(th - g.heading), dh2 = angWrap(th + Math.PI - g.heading);
        const dh = Math.abs(dh1) < Math.abs(dh2) ? dh1 : dh2;
        g.heading += clamp(dh, -0.06, 0.06);
        g.v *= 0.7;
      }
    }

    const ground = heightAt(g.pos.x, g.pos.z) + 0.12;
    const ramp = rampAt(g.pos.x, g.pos.z);

    if (g.flying) {
      if (up) g.vy += 16 * dt;
      else if (down) g.vy -= 16 * dt;
      else g.vy *= Math.max(0, 1 - 2.4 * dt);
      g.vy = clamp(g.vy, -18, 18);
      g.roadY += g.vy * dt;
      if (g.roadY < ground) { g.roadY = ground; g.vy = 0; }
      g.pitch = clamp(-g.vy * 0.035, -0.4, 0.35);
      g.roll = 0;
      g.air = false;
      g.flipT = 0;
    } else if (g.air) {
      g.vy -= 20 * dt;
      g.roadY += g.vy * dt;
      if (g.flipT > 0) {
        g.flipT = Math.min(1, g.flipT + dt / 0.7);
        g.roll = g.flipT * Math.PI * 2;
        g.pitch = Math.sin(g.flipT * Math.PI) * 0.25;
      }
      const floor = ramp ? ramp.y + 0.15 : ground;
      if (g.roadY <= floor && g.vy <= 0) {
        g.roadY = floor;
        g.vy = 0;
        g.air = false;
        const did = g.flipT >= 0.9;
        g.flipT = 0;
        g.roll = 0;
        g.pitch = 0;
        if (did) toast('🛹 KICKFLIP!', 2200);
      }
    } else {
      if (ramp) {
        g.roadY = ramp.y + 0.1;
        g.pitch = -0.42;
        if (ramp.t > 0.88 && g.v > 11 && Math.cos(g.heading) < -0.35) {
          g.air = true;
          g.flipT = 0.04;
          g.vy = Math.min(16, g.v * 0.48);
          g.roadY = ramp.y + 0.4;
        }
      } else {
        const ny = nearestRoad(roadTables, g.pos.x, g.pos.z);
        // Stick to the road's elevation only when actually near its surface.
        // Using a distant road's y left vehicles floating at an invisible height
        // when cresting hills (the road elevation was extended invisibly).
        // Roadster is unaffected because its flight path and parking usually
        // sample heightAt directly; ordinary cars/trucks hit this path.
        const CLOSE = ASPHALT_EDGE + 8; // ~ road width + a little shoulder
        const onRoad = ny && ny.d <= CLOSE;
        g.roadY = stunt ? ground : (onRoad ? ny.y : ground);
        // Gentle pitch to match the local slope so the vehicle doesn't look level while climbing/descending
        if (!stunt && onRoad && ny.table) {
          const ahead = 6;
          ny.table.posAt(ny.s + ahead, _np);
          const slope = (_np.y - ny.y) / ahead;
          g.pitch = clamp(-Math.atan(slope), -0.4, 0.4);
        } else if (!stunt) {
          const ahead = 4;
          const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
          const yAhead = heightAt(g.pos.x + fx * ahead, g.pos.z + fz * ahead) + 0.12;
          const slope = (yAhead - g.roadY) / ahead;
          g.pitch = clamp(-Math.atan(slope), -0.35, 0.35);
        } else {
          g.pitch = 0;
        }
        g.roll = 0;
      }
    }
    placeCarVisual();
    const thr = g.car.userData.thrusters;
    if (thr) {
      const rear = g.flying ? 2.6 : (g.air ? 1.8 : (gas && g.v > 1 ? 1.15 : 0));
      const lift = g.flying ? (up ? 1.9 : 0.75) : 0;
      posePlumes(thr.rear, rear);
      posePlumes(thr.down, lift);
    }
  }

  // ---- chase camera (mirrors golf/karting updateCamera contract) ----------
  const _desired = new THREE.Vector3(), _look = new THREE.Vector3();
  function updateCamera(dt, focusOut) {
    const back = 9.5, high = 4.8, ahead = 7;
    const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
    _desired.set(g.pos.x - fx * back, g.roadY + high, g.pos.z - fz * back);
    // never let the camera dip under the ground it's flying over
    const camFloor = heightAt(_desired.x, _desired.z) + 2.2;
    if (_desired.y < camFloor) _desired.y = camFloor;
    if (!g.camInit) { g.camPos.copy(_desired); g.camInit = true; }
    g.camPos.lerp(_desired, Math.min(1, dt * 4.5));
    camera.position.copy(g.camPos);
    _look.set(g.pos.x + fx * ahead, g.roadY + 1.2, g.pos.z + fz * ahead);
    camera.lookAt(_look);
    if (focusOut) focusOut.set(g.pos.x, g.roadY, g.pos.z);
  }

  // HUD state read by main.js's prompt/panel block
  function shove(x, z) {
    if (!g.active) return;
    g.pos.x = x;
    g.pos.z = z;
    g.v = 0;
  }

  function state() {
    return {
      name: g.name,
      model: g.model,
      color: g.color,
      speedMph: Math.round(Math.abs(g.v) * 2.237),
      braking: g.braking,
      prompt: g.flying
        ? `🚀 Flying the Roadster · Space up · Shift down · F to land · E out`
        : (g.model === 'roadster'
          ? `🚀 Volt Motors Roadster · W gas · F fly · ramp = kickflip · E out`
          : g.model === 'cyber'
            ? `🛻 Cybertruck · W gas · S brake · A/D steer · E out`
            : `🚗 ${g.name} · W/↑ gas · S/↓ brake · A/D steer · E to get out`),
      x: g.pos.x,
      y: g.roadY,
      z: g.pos.z,
      yaw: g.heading,
      v: g.v,
    };
  }

  function onKeyDown(code) {
    if (!g.active) return;
    if (code === 'KeyF') {
      if (g.model !== 'roadster') {
        toast('Only the Volt Motors Roadster can fly. Press G and pick it.', 3500);
        return;
      }
      g.flying = !g.flying;
      g.roll = 0;
      g.flipT = 0;
      if (g.flying) {
        g.air = false;
        g.vy = 4;
        toast('🚀 Flying! Space goes up, Shift comes down, F lands.', 4000);
      } else {
        g.air = g.roadY > heightAt(g.pos.x, g.pos.z) + 1.2;
        g.pitch = 0;
        toast(g.air ? 'Coming down.' : 'Wheels on the ground.', 2500);
      }
      return;
    }
    if (code === 'KeyE' || code === 'Escape') exit();
  }

  /** Spawn (or reuse) a car near the player and start driving immediately. */
  function summonAndStart(px, pz) {
    if (g.active) return false;
    const car = env.spawnCarNear(px, pz);
    if (!car) return false;
    start(car);
    toast(`🚗 Hop in! You're driving ${car.name}. W gas · S brake · A/D steer · E get out`, 6500);
    return true;
  }

  return {
    start, exit, update, updateCamera, onKeyDown, state, summonAndStart, shove,
    get active() { return g.active; },
    get parked() { return g.active ? g.parked : null; },   // the car you are driving (its cars.js entry)
  };
}
