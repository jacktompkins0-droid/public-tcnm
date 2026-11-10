// stock8.js — ~35 brand-new train kinds (unique models + consists).
// Low-poly, car forward = +Z, origin at railhead, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, wedgeGeo } from './shapes.js';

const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const ROOF = 0x55555c;
const SILVER = 0xc9cdd4;
const GLASS = 0x9fd8f0;
const WHITE = 0xf0f0f2;
const HEADLIGHT = 0xfff6cc;
const GOLD = 0xd4af37;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2);
    wheelGeos.set(r, g);
  }
  return wheelGeos.get(r);
}
const wheelMat = WHEEL_MAT;

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  mesh.castShadow = true;
  return mesh;
}

function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
}

// --- parametric road diesel (many liveries / silhouettes) ----------------------
// style: 'sd' | 'switcher' | 'streamliner' | 'boxcab' | 'cowcalf'
function buildThemeLoco({
  body = 0x3a5dae,
  accent = 0xf2c12e,
  stripe = null,
  roof = ROOF,
  style = 'sd',
  name = 'loco',
} = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const str = stripe != null ? stripe : accent;
  const parts = [];

  if (style === 'switcher') {
    // short center-cab switcher
    parts.push(
      { geo: B(2.4, 0.35, 8.5), color: body, y: 1.0 },
      { geo: B(2.46, 0.16, 8.52), color: str, y: 0.8 },
      { geo: B(2.3, 2.3, 2.4), color: body, y: 2.35, z: 0 },
      { geo: B(2.34, 0.7, 1.8), color: GLASS, y: 2.85, z: 0 },
      { geo: roofGeo(2.4, 0.22, 2.5), color: roof, y: 3.55, z: 0 },
      { geo: B(2.0, 1.5, 2.4), color: body, y: 1.95, z: 2.8 },
      { geo: B(2.0, 1.5, 2.4), color: body, y: 1.95, z: -2.8 },
      { geo: B(0.6, 0.28, 0.18), color: HEADLIGHT, y: 1.55, z: 4.15 },
      { geo: B(0.6, 0.28, 0.18), color: HEADLIGHT, y: 1.55, z: -4.15 },
      { geo: B(1.6, 0.7, 2.8), color: BLACK, y: 0.5 },
    );
    group.add(bodyMesh(parts));
    addBogie(group, wheels, 2.6, 0.4);
    addBogie(group, wheels, -2.6, 0.4);
    return {
      group, wheels, length: 9, bogieSpacing: 5.2, topY: 3.6,
      stack: new THREE.Vector3(0, 3.5, 0), smokeType: 'diesel', isLoco: true,
      cabPos: new THREE.Vector3(0, 3.1, 0),
      _theme: name,
    };
  }

  if (style === 'streamliner') {
    // bullet-ish passenger loco
    parts.push(
      { geo: B(2.6, 0.4, 14), color: body, y: 1.1 },
      { geo: B(2.66, 0.18, 14.02), color: str, y: 0.88 },
      { geo: B(2.5, 2.2, 10), color: body, y: 2.4, z: -0.5 },
      { geo: roofGeo(2.54, 0.3, 10), color: roof, y: 3.55, z: -0.5 },
      { geo: wedgeGeo(2.5, 2.2, 2.2), color: body, y: 2.4, z: 5.9 },
      { geo: B(2.2, 0.8, 0.15), color: GLASS, y: 2.9, z: 6.7, rx: -0.25 },
      { geo: B(1.8, 0.35, 0.2), color: HEADLIGHT, y: 2.0, z: 7.0 },
      { geo: B(2.54, 0.55, 9.5), color: str, y: 1.55, z: -0.5 }, // belt stripe
      { geo: B(1.8, 0.9, 4), color: BLACK, y: 0.55, z: -1 },
    );
    group.add(bodyMesh(parts));
    addBogie(group, wheels, 4.5, 0.42);
    addBogie(group, wheels, -4.5, 0.42);
    return {
      group, wheels, length: 14.5, bogieSpacing: 9, topY: 3.7,
      stack: new THREE.Vector3(0, 3.7, -2), smokeType: 'diesel', isLoco: true,
      cabPos: new THREE.Vector3(0, 3.2, 5.2),
      _theme: name,
    };
  }

  if (style === 'boxcab') {
    // electric boxcab
    parts.push(
      { geo: B(2.5, 0.4, 11), color: body, y: 1.05 },
      { geo: B(2.5, 2.6, 10.2), color: body, y: 2.5 },
      { geo: roofGeo(2.54, 0.28, 10.2), color: roof, y: 3.85 },
      { geo: B(2.54, 0.9, 2.2), color: GLASS, y: 2.9, z: 3.6 },
      { geo: B(2.54, 0.9, 2.2), color: GLASS, y: 2.9, z: -3.6 },
      { geo: B(2.56, 0.25, 10.3), color: str, y: 1.75 },
      { geo: B(0.8, 0.35, 0.2), color: HEADLIGHT, y: 2.0, z: 5.2 },
      { geo: B(0.8, 0.35, 0.2), color: HEADLIGHT, y: 2.0, z: -5.2 },
      { geo: C(0.15, 1.4, 8), color: SILVER, y: 4.4, z: 0 }, // pantograph stub
      { geo: B(1.4, 0.15, 2.5), color: DARK, y: 5.0 },
      { geo: B(1.7, 0.8, 3), color: BLACK, y: 0.55 },
    );
    group.add(bodyMesh(parts));
    addBogie(group, wheels, 3.6, 0.4);
    addBogie(group, wheels, -3.6, 0.4);
    return {
      group, wheels, length: 11.5, bogieSpacing: 7.2, topY: 5.1,
      stack: new THREE.Vector3(0, 4.2, 0), smokeType: 'diesel', isLoco: true,
      cabPos: new THREE.Vector3(0, 3.3, 3.6),
      _theme: name,
    };
  }

  // default SD road diesel
  const L = style === 'cowcalf' ? 10 : 13;
  parts.push(
    { geo: B(2.5, 0.4, L), color: body, y: 1.05 },
    { geo: B(2.56, 0.18, L + 0.02), color: str, y: 0.84 },
    { geo: B(2.0, 1.95, L * 0.65), color: body, y: 2.25, z: -L * 0.12 },
    { geo: roofGeo(2.04, 0.25, L * 0.64), color: roof, y: 3.25, z: -L * 0.12 },
    { geo: B(2.5, 2.4, 1.8), color: body, y: 2.45, z: L * 0.28 },
    { geo: B(2.54, 0.7, 1.3), color: GLASS, y: 2.95, z: L * 0.28 },
    { geo: roofGeo(2.56, 0.25, 2.0), color: roof, y: 3.7, z: L * 0.28 },
    { geo: taperBoxGeo(2.0, 1.6, 1.7, 1.3, 1.3), color: accent, y: 1.9, z: L * 0.42 },
    { geo: B(0.7, 0.3, 0.2), color: HEADLIGHT, y: 1.55, z: L * 0.48 },
    { geo: B(1.7, 0.85, 3.2), color: BLACK, y: 0.55 },
    { geo: C(0.42, 0.2, 12), color: DARK, y: 3.45, z: -L * 0.22 },
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.47, z: -L * 0.22 },
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.5, z: L * 0.05 },
  );
  // second accent stripe along hood
  parts.push({ geo: B(2.04, 0.35, L * 0.62), color: str, y: 2.0, z: -L * 0.12 });
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, L * 0.62), color: accent, x: s * 1.18, y: 1.95, z: -L * 0.12 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: L * 0.38 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARK, x: s * 1.05, y: 0.62, z: -L * 0.42 });
  }
  group.add(bodyMesh(parts));
  const bog = L * 0.32;
  addBogie(group, wheels, bog, 0.44);
  addBogie(group, wheels, -bog, 0.44);
  return {
    group, wheels, length: L, bogieSpacing: bog * 2, topY: 3.7,
    stack: new THREE.Vector3(0, 3.7, L * 0.05), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, L * 0.28),
    _theme: name,
  };
}

// steam-ish tourist loco (short boiler, fun colors)
function buildThemeSteam({ body = 0x2e5d3e, cab = 0xc9a23f, boiler = BLACK, name = 'steam' } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.2, 0.35, 11), color: BLACK, y: 0.95 },
    { geo: C(0.95, 6.5, 14), color: boiler, y: 2.1, z: -0.8, rx: Math.PI / 2 },
    { geo: B(2.4, 2.4, 2.2), color: cab, y: 2.5, z: 3.6 },
    { geo: B(2.44, 0.8, 1.5), color: GLASS, y: 3.1, z: 3.6 },
    { geo: roofGeo(2.5, 0.3, 2.4), color: ROOF, y: 3.8, z: 3.6 },
    { geo: C(0.35, 1.2, 10), color: BLACK, y: 3.5, z: -2.8 }, // stack
    { geo: C(0.55, 0.35, 10), color: body, y: 4.05, z: -2.8 },
    { geo: B(0.5, 0.35, 0.2), color: HEADLIGHT, y: 2.4, z: -4.5 },
    { geo: B(1.6, 1.0, 1.8), color: body, y: 1.6, z: -3.8 }, // pilot deck
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.2, 0.45);
  addBogie(group, wheels, -2.8, 0.5);
  return {
    group, wheels, length: 12, bogieSpacing: 6, topY: 4.1,
    stack: new THREE.Vector3(0, 4.2, -2.8), smokeType: 'steam', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.4, 3.6),
    _theme: name,
  };
}

function buildThemeTender({ body = 0x3a3a3e, accent = GOLD } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.3, 0.35, 7), color: BLACK, y: 0.95 },
    { geo: B(2.4, 2.0, 6.4), color: body, y: 2.15 },
    { geo: B(2.2, 0.9, 2.4), color: DARK, y: 2.6, z: 1.5 }, // water
    { geo: B(2.44, 0.2, 6.5), color: accent, y: 1.2 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.2, 0.36);
  addBogie(group, wheels, -2.2, 0.36);
  return { group, wheels, length: 7.5, bogieSpacing: 4.4, topY: 3.2 };
}

// passenger coach with body/window/roof colors
function buildThemeCoach({
  body = 0xe8e2d4,
  window = 0x1a2030,
  roof = ROOF,
  stripe = null,
  length = 12,
} = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const L = length;
  const parts = [
    { geo: B(2.5, 0.35, L), color: BLACK, y: 1.0 },
    { geo: B(2.55, 2.2, L - 0.4), color: body, y: 2.3 },
    { geo: B(2.6, 0.7, L - 1.0), color: window, y: 2.65 },
    { geo: roofGeo(2.58, 0.28, L - 0.3), color: roof, y: 3.5 },
  ];
  if (stripe != null) parts.push({ geo: B(2.58, 0.28, L - 0.5), color: stripe, y: 1.55 });
  // doors
  for (const z of [L * 0.28, -L * 0.28]) {
    parts.push({ geo: B(2.62, 1.6, 0.9), color: DARK, y: 2.1, z });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, L * 0.28, 0.36);
  addBogie(group, wheels, -L * 0.28, 0.36);
  return {
    group, wheels, length: L, bogieSpacing: L * 0.56, topY: 3.6,
    seat: { x: 0.9, y: 1.5, z: 0 },
  };
}

function buildThemeBox({ body = 0x7a3b2e, roof = ROOF, door = DARK } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.4, 8.4), color: body, y: 2.35 },
    { geo: B(2.54, 0.25, 8.5), color: roof, y: 3.6 },
    { geo: B(0.15, 2.1, 2.4), color: door, x: 1.28, y: 2.3 },
    { geo: B(0.15, 2.1, 2.4), color: door, x: -1.28, y: 2.3 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.8, 0.36);
  addBogie(group, wheels, -2.8, 0.36);
  return { group, wheels, length: 9.5, bogieSpacing: 5.6, topY: 3.7 };
}

function buildThemeHopper({ body = 0x5a6a7a, accent = GOLD } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 7.4), color: body, y: 2.45 },
    { geo: roofGeo(2.5, 0.28, 7.4), color: accent, y: 3.45 },
  ];
  for (const z of [-2.2, 0, 2.2]) {
    parts.push({ geo: B(0.9, 0.16, 1.2), color: SILVER, y: 3.66, z });
    parts.push({ geo: taperBoxGeo(1.6, 1.5, 0.6, 0.6, 0.75), color: DARK, y: 1.45, z, rx: Math.PI });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8.5, bogieSpacing: 5.4, topY: 3.7 };
}

function buildThemeTank({ body = 0xb8bcc4, ends = DARK } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.2, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: C(1.15, 7.5, 14), color: body, y: 2.35, rx: Math.PI / 2 },
    { geo: C(1.18, 0.35, 12), color: ends, y: 2.35, z: 3.6, rx: Math.PI / 2 },
    { geo: C(1.18, 0.35, 12), color: ends, y: 2.35, z: -3.6, rx: Math.PI / 2 },
    { geo: C(0.35, 0.5, 10), color: SILVER, y: 3.6 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.9, 0.36);
  addBogie(group, wheels, -2.9, 0.36);
  return { group, wheels, length: 9.5, bogieSpacing: 5.8, topY: 3.7 };
}

function buildThemeFlat({ deck = 0x6b4f2e, load = null, loadColor = 0x888888 } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.35, 10), color: BLACK, y: 1.0 },
    { geo: B(2.55, 0.25, 9.6), color: deck, y: 1.25 },
  ];
  if (load === 'crates') {
    for (const z of [-2.5, 0, 2.5]) {
      parts.push({ geo: B(1.8, 1.4, 2.0), color: loadColor, y: 2.1, z });
    }
  } else if (load === 'logs') {
    for (let i = 0; i < 5; i++) {
      parts.push({ geo: C(0.35, 8.5, 8), color: 0x6e5236, y: 1.7 + (i % 2) * 0.4, z: 0, rx: Math.PI / 2, x: -0.6 + i * 0.3 });
    }
  } else if (load === 'containers') {
    parts.push({ geo: B(2.3, 2.2, 4.2), color: loadColor, y: 2.4, z: 2 });
    parts.push({ geo: B(2.3, 2.2, 4.2), color: 0x1f5fd6, y: 2.4, z: -2 });
  } else if (load === 'cars') {
    for (const z of [-2.2, 2.2]) {
      parts.push({ geo: B(1.6, 0.7, 3.2), color: loadColor, y: 1.9, z });
      parts.push({ geo: B(1.4, 0.5, 1.4), color: 0x1a2030, y: 2.4, z });
    }
  } else if (load === 'dome') {
    parts.push({ geo: C(1.3, 2.5, 12), color: loadColor, y: 2.6 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.2, 0.36);
  addBogie(group, wheels, -3.2, 0.36);
  return { group, wheels, length: 10.5, bogieSpacing: 6.4, topY: load ? 3.8 : 1.5 };
}

function buildThemeCaboose({ body = 0xb5261e, roof = ROOF, cupola = 0x8f1d16 } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 7), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.1, 6.4), color: body, y: 2.25 },
    { geo: B(2.0, 1.2, 2.0), color: cupola, y: 3.7 },
    { geo: B(2.04, 0.55, 1.5), color: GLASS, y: 3.95 },
    { geo: roofGeo(2.54, 0.25, 6.5), color: roof, y: 3.35 },
    { geo: B(0.5, 0.25, 0.15), color: HEADLIGHT, y: 2.0, z: 3.3 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.0, 0.34);
  addBogie(group, wheels, -2.0, 0.34);
  return { group, wheels, length: 7.5, bogieSpacing: 4, topY: 4.3, seat: { x: 0.7, y: 1.5, z: 0 } };
}

function buildThemeDomeCar({ body = SILVER, dome = GLASS } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.35, 12), color: BLACK, y: 1.0 },
    { geo: B(2.55, 2.0, 11.4), color: body, y: 2.2 },
    { geo: B(2.2, 1.3, 5), color: dome, y: 3.5 },
    { geo: roofGeo(2.3, 0.35, 5.2), color: 0x7ec8e8, y: 4.25 },
    { geo: B(2.58, 0.6, 10), color: 0x1a2030, y: 2.5 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.6, 0.36);
  addBogie(group, wheels, -3.6, 0.36);
  return { group, wheels, length: 12.5, bogieSpacing: 7.2, topY: 4.4, seat: { x: 0.8, y: 1.5, z: 0 } };
}

// =============================================================================
// 35 THEMATED CONSIST BUILDERS
// =============================================================================
const T = {
  midnight: {
    id: 'midnight', name: 'Midnight Blue Streamliner', desc: 'Deep navy night flyer', color: '#1e3a8a',
    make: () => [
      buildThemeLoco({ body: 0x1e3a8a, accent: 0x93c5fd, stripe: 0x60a5fa, style: 'streamliner', name: 'midnight' }),
      buildThemeCoach({ body: 0x1e3a8a, window: 0x0f172a, roof: 0x1e293b, stripe: 0x60a5fa }),
      buildThemeCoach({ body: 0x1e3a8a, window: 0x0f172a, roof: 0x1e293b, stripe: 0x60a5fa }),
      buildThemeDomeCar({ body: 0x1e3a8a, dome: 0x7dd3fc }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 24 }, cruise: 20,
  },
  copper: {
    id: 'copper', name: 'Copper Canyon Freight', desc: 'Rusty copper ore hauler', color: '#b87333',
    make: () => [
      buildThemeLoco({ body: 0xb87333, accent: 0x5c3317, stripe: 0xd4a574, style: 'sd', name: 'copper' }),
      buildThemeHopper({ body: 0xb87333, accent: 0x5c3317 }),
      buildThemeHopper({ body: 0x8b5a2b, accent: 0x5c3317 }),
      buildThemeGond({ c: 0x6b4423 }),
      buildThemeCaboose({ body: 0x8b4513, cupola: 0x5c3317 }),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 18 }, cruise: 14,
  },
  libertybell: {
    id: 'libertybell', name: 'Liberty Bell Express', desc: 'Red, white & blue patriot flyer', color: '#b22234',
    make: () => [
      buildThemeLoco({ body: 0xb22234, accent: 0xffffff, stripe: 0x3c3b6e, style: 'streamliner', name: 'liberty' }),
      buildThemeCoach({ body: 0xffffff, window: 0x3c3b6e, roof: 0xb22234, stripe: 0x3c3b6e }),
      buildThemeCoach({ body: 0xb22234, window: 0x1a1a2e, roof: 0x3c3b6e, stripe: 0xffffff }),
      buildThemeCoach({ body: 0x3c3b6e, window: 0xffffff, roof: 0xb22234, stripe: 0xffffff }),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 23 }, cruise: 19,
  },
  galaxy: {
    id: 'galaxy', name: 'Galaxy Freight', desc: 'Deep space purple freighter', color: '#6d28d9',
    make: () => [
      buildThemeLoco({ body: 0x4c1d95, accent: 0xc084fc, stripe: 0x22d3ee, style: 'sd', name: 'galaxy' }),
      buildThemeBox({ body: 0x6d28d9, roof: 0x22d3ee }),
      buildThemeBox({ body: 0x312e81, roof: 0xc084fc }),
      buildThemeTank({ body: 0xa78bfa, ends: 0x4c1d95 }),
      buildThemeCaboose({ body: 0x7c3aed, cupola: 0x22d3ee, roof: 0x312e81 }),
    ],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 20 }, cruise: 16,
  },
  firefly: {
    id: 'firefly', name: 'Firefly Nightliner', desc: 'Glowing amber night local', color: '#f59e0b',
    make: () => [
      buildThemeLoco({ body: 0x1a1a1e, accent: 0xf59e0b, stripe: 0xfbbf24, style: 'streamliner', name: 'firefly' }),
      buildThemeCoach({ body: 0x1a1a1e, window: 0xfbbf24, roof: 0xf59e0b, stripe: 0xfbbf24 }),
      buildThemeCoach({ body: 0x1a1a1e, window: 0xfbbf24, roof: 0xf59e0b, stripe: 0xfbbf24 }),
      buildThemeCoach({ body: 0x292524, window: 0xfde68a, roof: 0xf59e0b, stripe: 0xfbbf24 }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 21 }, cruise: 17,
  },
  maple: {
    id: 'maple', name: 'Maple Leaf Local', desc: 'Canadian-inspired red & white', color: '#dc2626',
    make: () => [
      buildThemeLoco({ body: 0xdc2626, accent: 0xffffff, stripe: 0x111111, style: 'sd', name: 'maple' }),
      buildThemeCoach({ body: 0xffffff, window: 0x111111, roof: 0xdc2626, stripe: 0xdc2626 }),
      buildThemeCoach({ body: 0xdc2626, window: 0xffffff, roof: 0x111111, stripe: 0xffffff }),
      buildThemeCaboose({ body: 0xdc2626, cupola: 0xffffff, roof: 0x111111 }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  thunder: {
    id: 'thunder', name: 'Thunderbolt Freight', desc: 'Storm-grey power freight', color: '#64748b',
    make: () => [
      buildThemeLoco({ body: 0x475569, accent: 0xfacc15, stripe: 0xfde047, style: 'sd', name: 'thunder' }),
      buildThemeHopper({ body: 0x64748b, accent: 0xfacc15 }),
      buildThemeHopper({ body: 0x334155, accent: 0xfacc15 }),
      buildThemeBox({ body: 0x1e293b, roof: 0xfacc15 }),
      buildThemeCaboose({ body: 0xfacc15, cupola: 0x1e293b, roof: 0x334155 }),
    ],
    opts: { maxAccel: 0.65, maxBrake: 1.7, maxSpeed: 21 }, cruise: 17,
  },
  coral: {
    id: 'coral', name: 'Coral Reef Express', desc: 'Ocean coral passenger set', color: '#fb7185',
    make: () => [
      buildThemeLoco({ body: 0xfb7185, accent: 0x67e8f9, stripe: 0xffffff, style: 'streamliner', name: 'coral' }),
      buildThemeCoach({ body: 0x67e8f9, window: 0x0e7490, roof: 0xfb7185, stripe: 0xffffff }),
      buildThemeCoach({ body: 0xfb7185, window: 0x831843, roof: 0x67e8f9, stripe: 0xffffff }),
      buildThemeDomeCar({ body: 0xfda4af, dome: 0x67e8f9 }),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  polar: {
    id: 'polar', name: 'Polar Ice Express', desc: 'Icy white alpine streamliner', color: '#e0f2fe',
    make: () => [
      buildThemeLoco({ body: 0xe0f2fe, accent: 0x0284c7, stripe: 0x38bdf8, roof: 0xbae6fd, style: 'streamliner', name: 'polar' }),
      buildThemeCoach({ body: 0xf0f9ff, window: 0x0369a1, roof: 0xbae6fd, stripe: 0x0284c7 }),
      buildThemeCoach({ body: 0xe0f2fe, window: 0x0369a1, roof: 0x7dd3fc, stripe: 0x0284c7 }),
      buildThemeDomeCar({ body: 0xf0f9ff, dome: 0x7dd3fc }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  volcano: {
    id: 'volcano', name: 'Volcano Hauler', desc: 'Lava-red ore & ash train', color: '#ea580c',
    make: () => [
      buildThemeLoco({ body: 0x7f1d1d, accent: 0xea580c, stripe: 0xfbbf24, style: 'sd', name: 'volcano' }),
      buildThemeHopper({ body: 0xea580c, accent: 0x7f1d1d }),
      buildThemeHopper({ body: 0x9a3412, accent: 0xfbbf24 }),
      buildThemeTank({ body: 0x44403c, ends: 0xea580c }),
      buildThemeCaboose({ body: 0xea580c, cupola: 0x7f1d1d }),
    ],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 17 }, cruise: 13,
  },
  starlight: {
    id: 'starlight', name: 'Starlight Dining', desc: 'Luxury gold dining consist', color: '#d4af37',
    make: () => [
      buildThemeLoco({ body: 0x1a1a1e, accent: 0xd4af37, stripe: 0xf5e6a8, style: 'streamliner', name: 'starlight' }),
      buildThemeCoach({ body: 0x1a1a1e, window: 0xd4af37, roof: 0x2a2a2e, stripe: 0xd4af37 }),
      buildThemeDomeCar({ body: 0x1a1a1e, dome: 0xf5e6a8 }),
      buildThemeCoach({ body: 0x2a2a2e, window: 0xd4af37, roof: 0x1a1a1e, stripe: 0xd4af37 }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 17,
  },
  pizza: {
    id: 'pizza', name: 'Pizza Party Train', desc: 'Cheesy red & pepperoni freighter', color: '#ef4444',
    make: () => [
      buildThemeLoco({ body: 0xef4444, accent: 0xfde047, stripe: 0xffffff, style: 'switcher', name: 'pizza' }),
      buildThemeBox({ body: 0xef4444, roof: 0xfde047, door: 0xffffff }),
      buildThemeBox({ body: 0xfde047, roof: 0xef4444, door: 0x7f1d1d }),
      buildThemeCaboose({ body: 0xef4444, cupola: 0xfde047, roof: 0xffffff }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 16 }, cruise: 13,
  },
  library: {
    id: 'library', name: 'Library Book Express', desc: 'Quiet green bookmobile on rails', color: '#166534',
    make: () => [
      buildThemeLoco({ body: 0x166534, accent: 0xfef3c7, stripe: 0x86efac, style: 'boxcab', name: 'library' }),
      buildThemeCoach({ body: 0xfef3c7, window: 0x166534, roof: 0x14532d, stripe: 0x86efac }),
      buildThemeBox({ body: 0x166534, roof: 0xfef3c7 }),
      buildThemeCoach({ body: 0x14532d, window: 0xfef3c7, roof: 0x166534, stripe: 0x86efac }),
    ],
    opts: { maxAccel: 0.65, maxBrake: 1.6, maxSpeed: 18 }, cruise: 14,
  },
  robo: {
    id: 'robo', name: 'Robo Freight', desc: 'Chrome robot yard freighter', color: '#94a3b8',
    make: () => [
      buildThemeLoco({ body: 0x94a3b8, accent: 0x22d3ee, stripe: 0x0ea5e9, roof: 0xcbd5e1, style: 'boxcab', name: 'robo' }),
      buildThemeFlat({ deck: 0x64748b, load: 'crates', loadColor: 0x22d3ee }),
      buildThemeFlat({ deck: 0x64748b, load: 'containers', loadColor: 0x0ea5e9 }),
      buildThemeTank({ body: 0xcbd5e1, ends: 0x22d3ee }),
      buildThemeCaboose({ body: 0x64748b, cupola: 0x22d3ee, roof: 0x94a3b8 }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 22 }, cruise: 18,
  },
  dragon: {
    id: 'dragon', name: 'Dragon Express', desc: 'Imperial red & gold flyer', color: '#dc2626',
    make: () => [
      buildThemeLoco({ body: 0xdc2626, accent: 0xfbbf24, stripe: 0xfde047, style: 'streamliner', name: 'dragon' }),
      buildThemeCoach({ body: 0xdc2626, window: 0xfbbf24, roof: 0x7f1d1d, stripe: 0xfde047 }),
      buildThemeCoach({ body: 0x7f1d1d, window: 0xfde047, roof: 0xdc2626, stripe: 0xfbbf24 }),
      buildThemeDomeCar({ body: 0xdc2626, dome: 0xfde047 }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 24 }, cruise: 20,
  },
  safari: {
    id: 'safari', name: 'Safari Express', desc: 'Savanna khaki adventure train', color: '#ca8a04',
    make: () => [
      buildThemeSteam({ body: 0xca8a04, cab: 0x854d0e, boiler: 0x44403c, name: 'safari' }),
      buildThemeTender({ body: 0x854d0e, accent: 0xca8a04 }),
      buildThemeCoach({ body: 0xfef3c7, window: 0x44403c, roof: 0xca8a04, stripe: 0x854d0e }),
      buildThemeCoach({ body: 0xfef3c7, window: 0x44403c, roof: 0xca8a04, stripe: 0x854d0e }),
      buildThemeFlat({ deck: 0x6b4f2e, load: 'crates', loadColor: 0xca8a04 }),
    ],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 14 }, cruise: 11,
  },
  balloon: {
    id: 'balloon', name: 'Balloon Festival Train', desc: 'Rainbow festival special', color: '#ec4899',
    make: () => [
      buildThemeLoco({ body: 0xec4899, accent: 0x38bdf8, stripe: 0xfbbf24, style: 'switcher', name: 'balloon' }),
      buildThemeCoach({ body: 0x38bdf8, window: 0xffffff, roof: 0xec4899, stripe: 0xfbbf24 }),
      buildThemeCoach({ body: 0xfbbf24, window: 0xffffff, roof: 0x22c55e, stripe: 0xec4899 }),
      buildThemeCoach({ body: 0x22c55e, window: 0xffffff, roof: 0x38bdf8, stripe: 0xfbbf24 }),
      buildThemeCaboose({ body: 0xa855f7, cupola: 0xfbbf24, roof: 0xec4899 }),
    ],
    opts: { maxAccel: 0.65, maxBrake: 1.5, maxSpeed: 16 }, cruise: 13,
  },
  newspaper: {
    id: 'newspaper', name: 'Newspaper Flyer', desc: 'Ink-black morning paper train', color: '#171717',
    make: () => [
      buildThemeLoco({ body: 0x171717, accent: 0xffffff, stripe: 0xef4444, style: 'streamliner', name: 'news' }),
      buildThemeBox({ body: 0xffffff, roof: 0x171717, door: 0xef4444 }),
      buildThemeBox({ body: 0x171717, roof: 0xffffff, door: 0xef4444 }),
      buildThemeCoach({ body: 0xffffff, window: 0x171717, roof: 0xef4444, stripe: 0x171717 }),
    ],
    opts: { maxAccel: 0.9, maxBrake: 1.9, maxSpeed: 24 }, cruise: 20,
  },
  concrete: {
    id: 'concrete', name: 'Concrete Mixer Freight', desc: 'Grey construction materials', color: '#a8a29e',
    make: () => [
      buildThemeLoco({ body: 0x78716c, accent: 0xfbbf24, stripe: 0xfde047, style: 'sd', name: 'concrete' }),
      buildThemeHopper({ body: 0xa8a29e, accent: 0x57534e }),
      buildThemeHopper({ body: 0x78716c, accent: 0xfbbf24 }),
      buildThemeFlat({ deck: 0x57534e, load: 'crates', loadColor: 0xa8a29e }),
      buildThemeCaboose({ body: 0xfbbf24, cupola: 0x57534e, roof: 0x78716c }),
    ],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 16 }, cruise: 12,
  },
  honeybee: {
    id: 'honeybee', name: 'Honeybee Switcher', desc: 'Busy black & yellow yard bee', color: '#facc15',
    make: () => [
      buildThemeLoco({ body: 0xfacc15, accent: 0x171717, stripe: 0x171717, style: 'switcher', name: 'honeybee' }),
      buildThemeBox({ body: 0xfacc15, roof: 0x171717, door: 0x171717 }),
      buildThemeHopper({ body: 0x171717, accent: 0xfacc15 }),
      buildThemeCaboose({ body: 0xfacc15, cupola: 0x171717, roof: 0x171717 }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 15 }, cruise: 12,
  },
  lavalamp: {
    id: 'lavalamp', name: 'Lava Lamp Liner', desc: 'Groovy 60s purple & orange', color: '#c026d3',
    make: () => [
      buildThemeLoco({ body: 0x6b21a8, accent: 0xfb923c, stripe: 0xf0abfc, style: 'streamliner', name: 'lavalamp' }),
      buildThemeCoach({ body: 0xfb923c, window: 0x6b21a8, roof: 0xc026d3, stripe: 0xf0abfc }),
      buildThemeCoach({ body: 0xc026d3, window: 0xf0abfc, roof: 0xfb923c, stripe: 0x6b21a8 }),
      buildThemeDomeCar({ body: 0x6b21a8, dome: 0xfb923c }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  ghost: {
    id: 'ghost', name: 'Ghost Train', desc: 'Spooky black & ectoplasm green', color: '#4ade80',
    make: () => [
      buildThemeSteam({ body: 0x4ade80, cab: 0x171717, boiler: 0x27272a, name: 'ghost' }),
      buildThemeTender({ body: 0x171717, accent: 0x4ade80 }),
      buildThemeCoach({ body: 0x171717, window: 0x4ade80, roof: 0x27272a, stripe: 0x4ade80 }),
      buildThemeCoach({ body: 0x27272a, window: 0x4ade80, roof: 0x171717, stripe: 0x86efac }),
      buildThemeCaboose({ body: 0x171717, cupola: 0x4ade80, roof: 0x27272a }),
    ],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 15 }, cruise: 12,
  },
  rainbow: {
    id: 'rainbow', name: 'Rainbow Pride Express', desc: 'Full-spectrum celebration train', color: '#f472b6',
    make: () => [
      buildThemeLoco({ body: 0xef4444, accent: 0xfbbf24, stripe: 0x22c55e, style: 'streamliner', name: 'rainbow' }),
      buildThemeCoach({ body: 0xf97316, window: 0xffffff, roof: 0xfbbf24, stripe: 0x22c55e }),
      buildThemeCoach({ body: 0x22c55e, window: 0xffffff, roof: 0x3b82f6, stripe: 0xa855f7 }),
      buildThemeCoach({ body: 0x3b82f6, window: 0xffffff, roof: 0xa855f7, stripe: 0xec4899 }),
      buildThemeCaboose({ body: 0xa855f7, cupola: 0xec4899, roof: 0xfbbf24 }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  meteor: {
    id: 'meteor', name: 'Meteor Freighter', desc: 'Burning orange space rock freight', color: '#f97316',
    make: () => [
      buildThemeLoco({ body: 0x9a3412, accent: 0xf97316, stripe: 0xfde047, style: 'sd', name: 'meteor' }),
      buildThemeFlat({ deck: 0x44403c, load: 'dome', loadColor: 0xf97316 }),
      buildThemeHopper({ body: 0xf97316, accent: 0x9a3412 }),
      buildThemeBox({ body: 0x292524, roof: 0xfde047 }),
      buildThemeCaboose({ body: 0xf97316, cupola: 0x9a3412 }),
    ],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 19 }, cruise: 15,
  },
  crystal: {
    id: 'crystal', name: 'Crystal Ice Coach', desc: 'Icy cyan glass coaches', color: '#67e8f9',
    make: () => [
      buildThemeLoco({ body: 0xecfeff, accent: 0x06b6d4, stripe: 0x67e8f9, roof: 0xa5f3fc, style: 'streamliner', name: 'crystal' }),
      buildThemeCoach({ body: 0xecfeff, window: 0x06b6d4, roof: 0x67e8f9, stripe: 0x22d3ee }),
      buildThemeDomeCar({ body: 0xecfeff, dome: 0x67e8f9 }),
      buildThemeCoach({ body: 0xa5f3fc, window: 0x0e7490, roof: 0xecfeff, stripe: 0x06b6d4 }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 23 }, cruise: 19,
  },
  cowboy: {
    id: 'cowboy', name: 'Cowboy Roundup', desc: 'Western cattle & ranch freight', color: '#92400e',
    make: () => [
      buildThemeSteam({ body: 0x92400e, cab: 0xfef3c7, boiler: 0x44403c, name: 'cowboy' }),
      buildThemeTender({ body: 0x78350f, accent: 0xfbbf24 }),
      buildThemeBox({ body: 0xa16207, roof: 0x44403c }), // stock-car-ish
      buildThemeBox({ body: 0x92400e, roof: 0x78350f }),
      buildThemeFlat({ deck: 0x6b4f2e, load: 'crates', loadColor: 0xfef3c7 }),
      buildThemeCaboose({ body: 0xb45309, cupola: 0xfef3c7, roof: 0x44403c }),
    ],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 14 }, cruise: 11,
  },
  oceanliner: {
    id: 'oceanliner', name: 'Ocean Liner Rail', desc: 'Nautical white & navy coaches', color: '#1e40af',
    make: () => [
      buildThemeLoco({ body: 0xffffff, accent: 0x1e40af, stripe: 0xdc2626, roof: 0x1e3a8a, style: 'streamliner', name: 'ocean' }),
      buildThemeCoach({ body: 0xffffff, window: 0x1e40af, roof: 0x1e3a8a, stripe: 0xdc2626 }),
      buildThemeCoach({ body: 0xffffff, window: 0x1e40af, roof: 0x1e3a8a, stripe: 0xdc2626 }),
      buildThemeDomeCar({ body: 0xffffff, dome: 0x93c5fd }),
      buildThemeCaboose({ body: 0x1e40af, cupola: 0xffffff, roof: 0xdc2626 }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 21 }, cruise: 17,
  },
  pixel: {
    id: 'pixel', name: 'Pixel Block Train', desc: 'Chunky 8-bit style freighter', color: '#22c55e',
    make: () => [
      buildThemeLoco({ body: 0x22c55e, accent: 0xfacc15, stripe: 0xef4444, style: 'boxcab', name: 'pixel' }),
      buildThemeBox({ body: 0x3b82f6, roof: 0xfacc15, door: 0xef4444 }),
      buildThemeBox({ body: 0xef4444, roof: 0x22c55e, door: 0x3b82f6 }),
      buildThemeBox({ body: 0xfacc15, roof: 0x3b82f6, door: 0x22c55e }),
      buildThemeCaboose({ body: 0xa855f7, cupola: 0xfacc15, roof: 0x22c55e }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.6, maxSpeed: 17 }, cruise: 14,
  },
  viking: {
    id: 'viking', name: 'Viking Longship Rail', desc: 'Nordic blue dragon-prow set', color: '#1d4ed8',
    make: () => [
      buildThemeSteam({ body: 0x1d4ed8, cab: 0xb45309, boiler: 0x1e293b, name: 'viking' }),
      buildThemeTender({ body: 0x1e3a8a, accent: 0xb45309 }),
      buildThemeCoach({ body: 0x1e3a8a, window: 0xb45309, roof: 0x0f172a, stripe: 0xfbbf24 }),
      buildThemeCoach({ body: 0x1d4ed8, window: 0xfbbf24, roof: 0x0f172a, stripe: 0xb45309 }),
      buildThemeFlat({ deck: 0x6b4f2e, load: 'logs', loadColor: 0x6e5236 }),
    ],
    opts: { maxAccel: 0.45, maxBrake: 1.3, maxSpeed: 14 }, cruise: 11,
  },
  pharaoh: {
    id: 'pharaoh', name: 'Pharaoh Express', desc: 'Desert gold & turquoise royal train', color: '#eab308',
    make: () => [
      buildThemeLoco({ body: 0xeab308, accent: 0x0f766e, stripe: 0xfde047, style: 'streamliner', name: 'pharaoh' }),
      buildThemeCoach({ body: 0xeab308, window: 0x0f766e, roof: 0x0f766e, stripe: 0xfde047 }),
      buildThemeCoach({ body: 0x0f766e, window: 0xeab308, roof: 0xeab308, stripe: 0xfde047 }),
      buildThemeDomeCar({ body: 0xeab308, dome: 0x5eead4 }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  knight: {
    id: 'knight', name: "Knight's Crusade", desc: 'Steel armor & crimson banners', color: '#7f1d1d',
    make: () => [
      buildThemeLoco({ body: 0x6b7280, accent: 0x7f1d1d, stripe: 0xd4af37, style: 'sd', name: 'knight' }),
      buildThemeCoach({ body: 0x6b7280, window: 0x7f1d1d, roof: 0x374151, stripe: 0xd4af37 }),
      buildThemeBox({ body: 0x7f1d1d, roof: 0xd4af37 }),
      buildThemeFlat({ deck: 0x44403c, load: 'crates', loadColor: 0x6b7280 }),
      buildThemeCaboose({ body: 0x7f1d1d, cupola: 0xd4af37, roof: 0x374151 }),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 18 }, cruise: 14,
  },
  banana: {
    id: 'banana', name: 'Banana Run', desc: 'Bright banana reefer freighter', color: '#fde047',
    make: () => [
      buildThemeLoco({ body: 0xfde047, accent: 0x365314, stripe: 0x84cc16, style: 'sd', name: 'banana' }),
      buildThemeBox({ body: 0xfde047, roof: 0x365314, door: 0x84cc16 }),
      buildThemeBox({ body: 0xfde047, roof: 0x365314, door: 0x84cc16 }),
      buildThemeBox({ body: 0x84cc16, roof: 0xfde047, door: 0x365314 }),
      buildThemeCaboose({ body: 0xfde047, cupola: 0x365314, roof: 0x84cc16 }),
    ],
    opts: { maxAccel: 0.6, maxBrake: 1.5, maxSpeed: 18 }, cruise: 14,
  },
  strawberry: {
    id: 'strawberry', name: 'Strawberry Shortcake Rail', desc: 'Sweet pink berry special', color: '#fb7185',
    make: () => [
      buildThemeLoco({ body: 0xfb7185, accent: 0xffffff, stripe: 0x4ade80, style: 'streamliner', name: 'strawberry' }),
      buildThemeCoach({ body: 0xffffff, window: 0xfb7185, roof: 0xfda4af, stripe: 0x4ade80 }),
      buildThemeCoach({ body: 0xfb7185, window: 0xffffff, roof: 0xbe123c, stripe: 0x4ade80 }),
      buildThemeDomeCar({ body: 0xfda4af, dome: 0xffffff }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  midnightmail: {
    id: 'midnightmail', name: 'Midnight Mail', desc: 'Late-night postal RPO set', color: '#312e81',
    make: () => [
      buildThemeLoco({ body: 0x312e81, accent: 0xfbbf24, stripe: 0xffffff, style: 'sd', name: 'mail' }),
      buildThemeBox({ body: 0x312e81, roof: 0xfbbf24, door: 0xffffff }),
      buildThemeBox({ body: 0x1e1b4b, roof: 0xfbbf24, door: 0xffffff }),
      buildThemeCoach({ body: 0x312e81, window: 0xfbbf24, roof: 0x1e1b4b, stripe: 0xffffff }),
      buildThemeCaboose({ body: 0xfbbf24, cupola: 0x312e81, roof: 0x1e1b4b }),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  // empire moved to NY_SPECIAL_ROSTER (NY spawn pad only)
  swamp: {
    id: 'swamp', name: 'Swamp Stomper', desc: 'Mossy bayou freight', color: '#3f6212',
    make: () => [
      buildThemeLoco({ body: 0x3f6212, accent: 0xa3e635, stripe: 0x65a30d, style: 'sd', name: 'swamp' }),
      buildThemeFlat({ deck: 0x6b4f2e, load: 'logs', loadColor: 0x6e5236 }),
      buildThemeHopper({ body: 0x4d7c0f, accent: 0x365314 }),
      buildThemeTank({ body: 0x84cc16, ends: 0x3f6212 }),
      buildThemeCaboose({ body: 0x3f6212, cupola: 0xa3e635, roof: 0x365314 }),
    ],
    opts: { maxAccel: 0.5, maxBrake: 1.4, maxSpeed: 15 }, cruise: 12,
  },
  // neoncity moved to NY_SPECIAL_ROSTER (NY spawn pad only)
  autohauler: {
    id: 'autohauler', name: 'Auto Hauler Express', desc: 'Brand-new cars on flats', color: '#2563eb',
    make: () => [
      buildThemeLoco({ body: 0x2563eb, accent: 0xffffff, stripe: 0xfbbf24, style: 'sd', name: 'auto' }),
      buildThemeFlat({ deck: 0x1e293b, load: 'cars', loadColor: 0xef4444 }),
      buildThemeFlat({ deck: 0x1e293b, load: 'cars', loadColor: 0x22c55e }),
      buildThemeFlat({ deck: 0x1e293b, load: 'cars', loadColor: 0x3b82f6 }),
      buildThemeCaboose({ body: 0x2563eb, cupola: 0xfbbf24, roof: 0xffffff }),
    ],
    opts: { maxAccel: 0.7, maxBrake: 1.7, maxSpeed: 20 }, cruise: 16,
  },
  stacktrain: {
    id: 'stacktrain', name: 'Double-Stack Flyer', desc: 'Intermodal container train', color: '#0f766e',
    make: () => [
      buildThemeLoco({ body: 0x0f766e, accent: 0xfbbf24, stripe: 0x14b8a6, style: 'sd', name: 'stack' }),
      buildThemeFlat({ deck: 0x134e4a, load: 'containers', loadColor: 0xef4444 }),
      buildThemeFlat({ deck: 0x134e4a, load: 'containers', loadColor: 0x3b82f6 }),
      buildThemeFlat({ deck: 0x134e4a, load: 'containers', loadColor: 0xfbbf24 }),
      buildThemeFlat({ deck: 0x134e4a, load: 'containers', loadColor: 0x22c55e }),
      buildThemeCaboose({ body: 0x0f766e, cupola: 0xfbbf24 }),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.6, maxSpeed: 22 }, cruise: 18,
  },
  trolleycar: {
    id: 'trolleycar', name: 'City Trolley Duo', desc: 'Two bright streetcar-style units', color: '#e0a32e',
    make: () => [
      buildThemeLoco({ body: 0xe0a32e, accent: 0x1f4d7a, stripe: 0xffffff, style: 'switcher', name: 'trolley1' }),
      buildThemeCoach({ body: 0xe0a32e, window: 0x1f4d7a, roof: 0x1f4d7a, stripe: 0xffffff, length: 10 }),
      buildThemeCoach({ body: 0x1f4d7a, window: 0xe0a32e, roof: 0xe0a32e, stripe: 0xffffff, length: 10 }),
    ],
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 14 }, cruise: 11,
  },
  scrapyard: {
    id: 'scrapyard', name: 'Scrapyard Special', desc: 'Patchwork recycled freighter', color: '#78716c',
    make: () => [
      buildThemeLoco({ body: 0x57534e, accent: 0xf97316, stripe: 0xa8a29e, style: 'cowcalf', name: 'scrap' }),
      buildThemeGond({ c: 0x78716c }),
      buildThemeGond({ c: 0xa8a29e }),
      buildThemeFlat({ deck: 0x44403c, load: 'crates', loadColor: 0xf97316 }),
      buildThemeCaboose({ body: 0x78716c, cupola: 0xf97316, roof: 0x44403c }),
    ],
    opts: { maxAccel: 0.5, maxBrake: 1.4, maxSpeed: 15 }, cruise: 12,
  },
};

// gondola helper used by a few themes
function buildThemeGond({ c = 0x5a5a60 } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 9), color: BLACK, y: 1.0 },
    { geo: B(2.5, 1.4, 8.5), color: c, y: 1.9 },
    { geo: B(2.5, 0.2, 0.25), color: DARK, y: 2.65, z: 4.1 },
    { geo: B(2.5, 0.2, 0.25), color: DARK, y: 2.65, z: -4.1 },
    { geo: B(0.2, 1.2, 8.5), color: DARK, x: 1.15, y: 1.9 },
    { geo: B(0.2, 1.2, 8.5), color: DARK, x: -1.15, y: 1.9 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.9, 0.36);
  addBogie(group, wheels, -2.9, 0.36);
  return { group, wheels, length: 9.5, bogieSpacing: 5.8, topY: 2.8 };
}

// =============================================================================
// NEW YORK SPECIAL TRAINS — only on the NY spawn pad (nyOnly: true)
// =============================================================================
const MTA_SILVER = 0xc8ccd2;
const MTA_BLUE = 0x0039a6;
const MTA_ORANGE = 0xff6319;
const MTA_RED = 0xee352e;
const MTA_GREEN = 0x00933c;
const MTA_YELLOW = 0xfccc0a;
const MTA_PURPLE = 0xb933ad;
const AMTRAK_BLUE = 0x0055a4;
const AMTRAK_RED = 0xc8102e;

/** MTA-style subway car (silver body, colored stripe, sliding doors). */
function buildNySubwayCar({ isFront = false, stripe = MTA_BLUE, body = MTA_SILVER } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 11.4), color: body, y: 2.25 },
    { geo: B(2.66, 0.75, 10.6), color: 0x1d1f24, y: 2.7 },
    { geo: B(2.66, 0.32, 11.42), color: stripe, y: 1.7 },
    { geo: roofGeo(2.5, 0.28, 11.2), color: 0x9aa0a8, y: 3.4 },
    { geo: B(1.4, 0.2, 5.2), color: 0x7e848c, y: 3.68, z: -0.4 },
  ];
  for (const zd of [2.6, -2.6]) {
    parts.push({ geo: B(2.7, 1.65, 1.16), color: 0x33373d, y: 2.1, z: zd });
    parts.push({ geo: B(2.74, 1.5, 0.5), color: 0xb6bac2, y: 2.05, z: zd - 0.28 });
    parts.push({ geo: B(2.74, 1.5, 0.5), color: 0xb6bac2, y: 2.05, z: zd + 0.28 });
    parts.push({ geo: B(2.78, 0.4, 0.34), color: 0x1d1f24, y: 2.6, z: zd - 0.28 });
    parts.push({ geo: B(2.78, 0.4, 0.34), color: 0x1d1f24, y: 2.6, z: zd + 0.28 });
  }
  if (isFront) {
    parts.push({ geo: wedgeGeo(2.56, 2.3, 0.35), color: body, y: 2.25, z: 5.9 });
    parts.push({ geo: B(2.3, 0.75, 0.16), color: 0x1d232b, y: 2.95, z: 5.85, rx: -0.13 });
    parts.push({ geo: B(1.0, 0.35, 0.12), color: stripe, y: 3.35, z: 5.8 });
    parts.push({ geo: B(0.35, 0.25, 0.12), color: HEADLIGHT, x: 0.8, y: 1.7, z: 6.0 });
    parts.push({ geo: B(0.35, 0.25, 0.12), color: HEADLIGHT, x: -0.8, y: 1.7, z: 6.0 });
    parts.push({ geo: B(2.3, 0.3, 0.2), color: DARK, y: 1.15, z: 5.95 });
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
    ret.smokeType = 'diesel';
    ret.cabPos = new THREE.Vector3(0, 2.6, 4.5);
  }
  return ret;
}

function nySubwayConsist(stripe, nCars = 3) {
  const cars = [buildNySubwayCar({ isFront: true, stripe })];
  for (let i = 0; i < nCars; i++) cars.push(buildNySubwayCar({ stripe }));
  return cars;
}

/** Amtrak Superliner-ish coach for Northeast Regional / Acela sets */
function buildNyAmtrakCar({ body = SILVER, stripe = AMTRAK_BLUE, roof = 0x2a3340, obs = false } = {}) {
  const group = new THREE.Group();
  const wheels = [];
  const L = obs ? 11 : 13;
  const parts = [
    { geo: B(2.5, 0.35, L), color: BLACK, y: 1.0 },
    { geo: B(2.55, 2.5, L - 0.4), color: body, y: 2.45 },
    { geo: B(2.6, 0.85, L - 1.0), color: 0x1a2030, y: 2.85 },
    { geo: B(2.58, 0.28, L - 0.5), color: stripe, y: 1.55 },
    { geo: B(2.58, 0.18, L - 0.5), color: AMTRAK_RED, y: 1.78 },
    { geo: roofGeo(2.56, 0.3, L - 0.3), color: roof, y: 3.8 },
  ];
  if (obs) {
    parts.push({ geo: B(2.3, 1.4, 3.5), color: 0x9fd8f0, y: 3.2, z: -L * 0.28 });
  }
  underbodyParts(parts, { y: 0.6, z0: -L * 0.2, z1: L * 0.2 });
  for (const s of [-1, 1]) {
    flutingParts(parts, { s, x: 1.28, y0: 1.95, y1: 2.35, len: L - 0.5, n: 3 });
    flutingParts(parts, { s, x: 1.28, y0: 3.35, y1: 3.65, len: L - 0.5, n: 2 });
    for (let i = -3; i <= 3; i++) parts.push({ geo: B(0.07, 0.86, 0.22), color: body, x: s * 1.3, y: 2.85, z: i * (L - 1.4) / 7 });
  }
  roofFanParts(parts, 0, 4.12, L * 0.25, 0.45);
  roofFanParts(parts, 0, 4.12, -L * 0.25, 0.45);
  for (const e of [-1, 1]) couplerParts(parts, e * (L / 2 - 0.2), e, { y: 0.95, hep: true });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, L * 0.28, 0.38);
  addBogie(group, wheels, -L * 0.28, 0.38);
  return {
    group, wheels, length: L, bogieSpacing: L * 0.56, topY: 4.0,
    seat: { x: 0.9, y: 1.5, z: 0 },
  };
}

function buildNyAcelaLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.4, 15), color: SILVER, y: 1.1 },
    { geo: B(2.76, 0.2, 15.02), color: AMTRAK_BLUE, y: 0.88 },
    { geo: B(2.55, 2.3, 10), color: SILVER, y: 2.45, z: -1 },
    { geo: roofGeo(2.58, 0.28, 10), color: 0x3a4050, y: 3.65, z: -1 },
    { geo: wedgeGeo(2.55, 2.3, 2.8), color: SILVER, y: 2.45, z: 6.2 },
    { geo: B(2.3, 0.9, 0.18), color: 0x1a2030, y: 2.95, z: 7.3, rx: -0.2 },
    { geo: B(2.58, 0.45, 12), color: AMTRAK_BLUE, y: 1.55, z: -0.5 },
    { geo: B(2.58, 0.2, 12), color: AMTRAK_RED, y: 1.85, z: -0.5 },
    { geo: B(1.6, 0.35, 0.2), color: HEADLIGHT, y: 2.1, z: 7.5 },
    { geo: B(1.8, 0.9, 4), color: BLACK, y: 0.55, z: -1 },
  ];
  for (const s of [-1, 1]) {
    louvreParts(parts, { s, x: 1.285, y: 2.9, z: -2.4, w: 3.6, h: 0.6, n: 6 });
    parts.push({ geo: B(0.03, 1.8, 0.7), color: 0xaeb3ba, x: s * 1.285, y: 2.3, z: 3.6 });
    grabParts(parts, s * 1.33, 2.3, 3.15, 1.5);
    grabParts(parts, s * 1.33, 2.3, 4.05, 1.5);
  }
  roofFanParts(parts, 0, 3.95, -3.2, 0.5);
  roofFanParts(parts, 0, 3.95, 0.4, 0.5);
  // pantograph: base frame, two arms and the collector head
  parts.push({ geo: B(1.3, 0.1, 1.5), color: 0x2c2f33, y: 3.98, z: -1.4 });
  parts.push({ geo: B(0.07, 0.07, 1.7), color: 0x8a9098, y: 4.4, z: -1.0, rx: 0.55 });
  parts.push({ geo: B(0.07, 0.07, 1.7), color: 0x8a9098, y: 5.15, z: -1.0, rx: -0.55 });
  parts.push({ geo: B(1.7, 0.06, 0.3), color: 0x202226, y: 5.6, z: -1.65 });
  hornParts(parts, 0, 3.9, 3.4);
  couplerParts(parts, -7.5, -1, { y: 0.95, hep: true });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.8, 0.44, { heavy: true, wheelbase: 2.0 });
  addBogie(group, wheels, -4.8, 0.44, { heavy: true, wheelbase: 2.0 });
  return {
    group, wheels, length: 15.5, bogieSpacing: 9.6, topY: 3.8,
    stack: new THREE.Vector3(0, 3.8, -2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.2, 5.5),
  };
}

function buildNyYellowCaboose() {
  return buildThemeCaboose({ body: MTA_YELLOW, cupola: 0x1a1a1e, roof: MTA_BLUE });
}

const NY = {
  mtalocal: {
    id: 'mtalocal', name: 'MTA Broadway Local', desc: '🗽 NY special — blue-stripe subway set', color: '#0039a6',
    make: () => nySubwayConsist(MTA_BLUE, 3),
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 18 }, cruise: 14,
  },
  mtaexpress: {
    id: 'mtaexpress', name: 'MTA Broadway Express', desc: '🗽 NY special — orange express cars', color: '#ff6319',
    make: () => nySubwayConsist(MTA_ORANGE, 4),
    opts: { maxAccel: 1.0, maxBrake: 2.1, maxSpeed: 20 }, cruise: 16,
  },
  mtaA: {
    id: 'mtaA', name: 'MTA A Train', desc: '🗽 NY special — 8th Ave blue A train', color: '#0039a6',
    make: () => nySubwayConsist(MTA_BLUE, 5),
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 19 }, cruise: 15,
  },
  mta7: {
    id: 'mta7', name: 'MTA 7 Flushing', desc: '🗽 NY special — purple 7 train', color: '#b933ad',
    make: () => nySubwayConsist(MTA_PURPLE, 3),
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 18 }, cruise: 14,
  },
  mta2: {
    id: 'mta2', name: 'MTA 2 Seventh Ave', desc: '🗽 NY special — red 2 train', color: '#ee352e',
    make: () => nySubwayConsist(MTA_RED, 4),
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 19 }, cruise: 15,
  },
  mta4: {
    id: 'mta4', name: 'MTA 4 Lexington', desc: '🗽 NY special — green 4 train', color: '#00933c',
    make: () => nySubwayConsist(MTA_GREEN, 4),
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 19 }, cruise: 15,
  },
  mtaN: {
    id: 'mtaN', name: 'MTA N Broadway', desc: '🗽 NY special — yellow N train', color: '#fccc0a',
    make: () => nySubwayConsist(MTA_YELLOW, 3),
    opts: { maxAccel: 0.9, maxBrake: 2.0, maxSpeed: 18 }, cruise: 14,
  },
  path: {
    id: 'path', name: 'PATH Hudson Tube', desc: '🗽 NY special — PATH silver & blue', color: '#1e3a8a',
    make: () => {
      const stripe = 0x1e40af;
      const body = 0xd1d5db;
      return [
        buildNySubwayCar({ isFront: true, stripe, body }),
        buildNySubwayCar({ stripe, body }),
        buildNySubwayCar({ stripe, body }),
        buildNySubwayCar({ stripe, body }),
      ];
    },
    opts: { maxAccel: 1.0, maxBrake: 2.1, maxSpeed: 20 }, cruise: 16,
  },
  lirr: {
    id: 'lirr', name: 'LIRR Babylon Express', desc: '🗽 NY special — Long Island Rail Road', color: '#16a34a',
    make: () => [
      buildThemeLoco({ body: 0x16a34a, accent: 0xffffff, stripe: 0x15803d, style: 'streamliner', name: 'lirr' }),
      buildThemeCoach({ body: 0x16a34a, window: 0x0f172a, roof: 0x14532d, stripe: 0xffffff }),
      buildThemeCoach({ body: 0xffffff, window: 0x16a34a, roof: 0x14532d, stripe: 0x16a34a }),
      buildThemeCoach({ body: 0x16a34a, window: 0x0f172a, roof: 0x14532d, stripe: 0xffffff }),
      buildThemeCaboose({ body: 0x16a34a, cupola: 0xffffff, roof: 0x14532d }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 24 }, cruise: 20,
  },
  metronorth: {
    id: 'metronorth', name: 'Metro-North Hudson', desc: '🗽 NY special — blue & silver commuter', color: '#0039a6',
    make: () => [
      buildThemeLoco({ body: 0x0039a6, accent: 0xc8ccd2, stripe: 0xffffff, style: 'streamliner', name: 'mnr' }),
      buildThemeCoach({ body: 0xc8ccd2, window: 0x0039a6, roof: 0x1e3a5f, stripe: 0x0039a6 }),
      buildThemeCoach({ body: 0x0039a6, window: 0xc8ccd2, roof: 0x1e3a5f, stripe: 0xffffff }),
      buildThemeCoach({ body: 0xc8ccd2, window: 0x0039a6, roof: 0x1e3a5f, stripe: 0x0039a6 }),
      buildThemeDomeCar({ body: 0x0039a6, dome: 0x7ec8ff }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 23 }, cruise: 19,
  },
  acela: {
    id: 'acela', name: 'Amtrak Acela', desc: '🗽 NY special — high-speed Northeast', color: '#0055a4',
    make: () => [
      buildNyAcelaLoco(),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({ obs: true }),
    ],
    opts: { maxAccel: 1.2, maxBrake: 2.3, maxSpeed: 32 }, cruise: 28,
  },
  northeast: {
    id: 'northeast', name: 'Amtrak Northeast Regional', desc: '🗽 NY special — classic silver Amtrak', color: '#0055a4',
    make: () => [
      buildThemeLoco({ body: SILVER, accent: AMTRAK_BLUE, stripe: AMTRAK_RED, style: 'streamliner', name: 'ner' }),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({}),
      buildNyAmtrakCar({ obs: true }),
    ],
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 26 }, cruise: 22,
  },
  staten: {
    id: 'staten', name: 'Staten Island Railway', desc: '🗽 NY special — SIR silver & orange', color: '#ff6319',
    make: () => [
      buildNySubwayCar({ isFront: true, stripe: MTA_ORANGE, body: 0xb0b8c0 }),
      buildNySubwayCar({ stripe: MTA_ORANGE, body: 0xb0b8c0 }),
      buildNySubwayCar({ stripe: MTA_ORANGE, body: 0xb0b8c0 }),
    ],
    opts: { maxAccel: 0.85, maxBrake: 1.9, maxSpeed: 17 }, cruise: 13,
  },
  libertytrain: {
    id: 'libertytrain', name: 'Liberty Island Special', desc: '🗽 NY special — green & gold harbor train', color: '#0d9488',
    make: () => [
      buildThemeLoco({ body: 0x0d9488, accent: 0xfbbf24, stripe: 0xffffff, style: 'streamliner', name: 'liberty' }),
      buildThemeCoach({ body: 0x0d9488, window: 0xffffff, roof: 0x115e59, stripe: 0xfbbf24 }),
      buildThemeCoach({ body: 0xfbbf24, window: 0x0d9488, roof: 0x115e59, stripe: 0xffffff }),
      buildThemeDomeCar({ body: 0x0d9488, dome: 0x5eead4 }),
      buildThemeCaboose({ body: 0x0d9488, cupola: 0xfbbf24, roof: 0x115e59 }),
    ],
    opts: { maxAccel: 0.75, maxBrake: 1.7, maxSpeed: 18 }, cruise: 15,
  },
  taxitrain: {
    id: 'taxitrain', name: 'Yellow Cab Express', desc: '🗽 NY special — checker-cab yellow consist', color: '#f2c41a',
    make: () => [
      buildThemeLoco({ body: 0xf2c41a, accent: 0x1a1a1e, stripe: 0xffffff, style: 'switcher', name: 'taxi' }),
      buildThemeCoach({ body: 0xf2c41a, window: 0x1a1a1e, roof: 0x1a1a1e, stripe: 0xffffff, length: 10 }),
      buildThemeCoach({ body: 0x1a1a1e, window: 0xf2c41a, roof: 0xf2c41a, stripe: 0xffffff, length: 10 }),
      buildNyYellowCaboose(),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 16 }, cruise: 13,
  },
  broadwayshow: {
    id: 'broadwayshow', name: 'Broadway Show Train', desc: '🗽 NY special — marquee neon coaches', color: '#ff2d95',
    make: () => [
      buildThemeLoco({ body: 0x0a0a12, accent: 0xff2d95, stripe: 0xffd100, style: 'streamliner', name: 'broadway' }),
      buildThemeCoach({ body: 0x0a0a12, window: 0xff2d95, roof: 0xffd100, stripe: 0xff2d95 }),
      buildThemeCoach({ body: 0xff2d95, window: 0x0a0a12, roof: 0x3de0ff, stripe: 0xffd100 }),
      buildThemeCoach({ body: 0x3de0ff, window: 0x0a0a12, roof: 0xff2d95, stripe: 0xffffff }),
      buildThemeDomeCar({ body: 0x0a0a12, dome: 0xff2d95 }),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 20 }, cruise: 16,
  },
  empire: {
    id: 'empire', name: 'Empire State Express', desc: '🗽 NY special — silver & blue skyline flyer', color: '#0039a6',
    make: () => [
      buildThemeLoco({ body: 0xc8ccd2, accent: 0x0039a6, stripe: 0xff6319, style: 'streamliner', name: 'empire' }),
      buildThemeCoach({ body: 0xc8ccd2, window: 0x0039a6, roof: 0x0039a6, stripe: 0xff6319 }),
      buildThemeCoach({ body: 0x0039a6, window: 0xc8ccd2, roof: 0x1e3a5f, stripe: 0xff6319 }),
      buildThemeDomeCar({ body: 0xc8ccd2, dome: 0x7ec8ff }),
      buildThemeCaboose({ body: 0x0039a6, cupola: 0xff6319, roof: 0xc8ccd2 }),
    ],
    opts: { maxAccel: 0.9, maxBrake: 1.9, maxSpeed: 25 }, cruise: 21,
  },
  neoncity: {
    id: 'neoncity', name: 'Neon City Local', desc: '🗽 NY special — Times Square night metro', color: '#ff2d95',
    make: () => [
      buildThemeLoco({ body: 0x0a0a12, accent: 0xff2d95, stripe: 0x3de0ff, style: 'boxcab', name: 'neoncity' }),
      buildThemeCoach({ body: 0x0a0a12, window: 0xff2d95, roof: 0x3de0ff, stripe: 0xff2d95 }),
      buildThemeCoach({ body: 0x0a0a12, window: 0x3de0ff, roof: 0xff2d95, stripe: 0x3de0ff }),
      buildThemeCoach({ body: 0x1a1020, window: 0xff2d95, roof: 0x3de0ff, stripe: 0xffffff }),
    ],
    opts: { maxAccel: 0.95, maxBrake: 2.0, maxSpeed: 24 }, cruise: 20,
  },
  grandcentral: {
    id: 'grandcentral', name: 'Grand Central Limited', desc: '🗽 NY special — cream & gold terminal flyer', color: '#c9a23f',
    make: () => [
      buildThemeLoco({ body: 0xe8dcc4, accent: 0xc9a23f, stripe: 0x3a3020, style: 'streamliner', name: 'gct' }),
      buildThemeCoach({ body: 0xe8dcc4, window: 0x3a3020, roof: 0xc9a23f, stripe: 0xc9a23f }),
      buildThemeCoach({ body: 0xc9a23f, window: 0x3a3020, roof: 0xe8dcc4, stripe: 0xffffff }),
      buildThemeDomeCar({ body: 0xe8dcc4, dome: 0x7ec8e8 }),
      buildThemeCaboose({ body: 0xc9a23f, cupola: 0xe8dcc4, roof: 0x3a3020 }),
    ],
    opts: { maxAccel: 0.8, maxBrake: 1.8, maxSpeed: 22 }, cruise: 18,
  },
  worktrain: {
    id: 'nywork', name: 'NYC Maintenance of Way', desc: '🗽 NY special — yellow work cars', color: '#fccc0a',
    make: () => [
      buildThemeLoco({ body: 0xfccc0a, accent: 0x1a1a1e, stripe: 0x1a1a1e, style: 'switcher', name: 'nywork' }),
      buildThemeFlat({ deck: 0x44403c, load: 'crates', loadColor: 0xfccc0a }),
      buildThemeFlat({ deck: 0x44403c, load: 'logs', loadColor: 0x6e5236 }),
      buildThemeGond({ c: 0x6b7280 }),
      buildThemeCaboose({ body: 0xfccc0a, cupola: 0x1a1a1e, roof: 0x1a1a1e }),
    ],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 14 }, cruise: 11,
  },
};

function mapRoster(t, extra = {}) {
  return {
    id: t.id,
    name: t.name,
    desc: t.desc,
    color: t.color,
    make: t.make,
    opts: t.opts,
    cruise: t.cruise,
    ...extra,
  };
}

/** World-wide new trains (spawn at any pad) */
export const NEW_TRAIN_ROSTER = Object.values(T).map((t) => mapRoster(t));

/** New York pad only — MTA, Amtrak, PATH, and other NY specials */
export const NY_SPECIAL_ROSTER = Object.values(NY).map((t) => mapRoster(t, { nyOnly: true }));

// named exports for debugging / custom consists
export {
  buildThemeLoco,
  buildThemeSteam,
  buildThemeCoach,
  buildThemeBox,
  buildThemeHopper,
  buildThemeTank,
  buildThemeFlat,
  buildThemeCaboose,
  buildThemeDomeCar,
  buildThemeTender,
  buildThemeGond,
  buildNySubwayCar,
  buildNyAcelaLoco,
};
