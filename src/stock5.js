// stock5.js — the NB Bullet: a streamlined Dreyfuss-Hudson 4-6-4 and its train.
// Convention: car forward = +Z, origin at railhead level, y up.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, domeGeo, driverGeo } from './shapes.js';

const GUN = 0x4e545c;      // gunmetal gray shroud
const GUNDARK = 0x3a3f46;
const SILVER = 0xc9cdd4;
const BLACK = 0x232326;
const GLASS = 0x9fd8f0;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 12);
    g.rotateZ(Math.PI / 2);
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

// ============================ THE NB BULLET =================================
// the famous Art-Deco shrouded Hudson: bullet nose, center fin, side skirts
// Optional `pal` recolors the shroud/trim/stripe so the same chassis can wear a
// different livery (e.g. the America-250 Liberty Bullet); defaults = NB Bullet.
export function buildHudson(pal = {}) {
  const body = pal.body || GUN, trim = pal.trim || GUNDARK, stripe = pal.stripe || SILVER;
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.5, 0.35, 12.4), color: BLACK, y: 1.0 },                            // frame
    // the smooth shroud: a long round casing instead of a bare boiler
    { geo: C(1.05, 8.6, 14), color: body, y: 2.3, z: 0.6, rx: Math.PI / 2 },      // casing
    { geo: domeGeo(1.05, 14), color: body, y: 2.3, z: 4.9, rx: Math.PI / 2 },     // bullet nose
    // the signature vertical center fin running over the nose
    { geo: B(0.16, 0.85, 3.4), color: trim, y: 3.35, z: 4.0 },
    { geo: B(0.16, 0.6, 1.2), color: trim, y: 2.9, z: 5.45, rx: 0.7 },            // fin curls down the nose
    // silver speed stripe low along the casing, wrapping the nose
    { geo: B(2.16, 0.18, 8.6), color: stripe, y: 1.85, z: 0.6 },
    { geo: B(1.7, 0.18, 1.3), color: stripe, y: 1.85, z: 5.15 },
    // skirts hiding the running gear
    { geo: B(0.14, 1.0, 9.6), color: trim, x: 1.24, y: 1.25, z: 0.4 },
    { geo: B(0.14, 1.0, 9.6), color: trim, x: -1.24, y: 1.25, z: 0.4 },
    // recessed headlight in the nose
    { geo: B(0.5, 0.5, 0.2), color: 0xfff6cc, y: 2.6, z: 5.78 },
    // low streamlined cab flowing out of the casing
    { geo: taperBoxGeo(2.6, 2.4, 2.4, 2.2, 1.9), color: body, y: 2.7, z: -4.4 },
    { geo: B(2.62, 0.5, 1.15), color: 0x1d232b, y: 3.1, z: -4.3 },               // cab glass
    { geo: roofGeo(2.5, 0.35, 2.5), color: trim, y: 3.62, z: -4.4 },              // cab roof
    // flush twin stacks barely poking through the casing
    { geo: B(0.9, 0.22, 1.6), color: BLACK, y: 3.42, z: 3.2 },
    { geo: B(2.3, 0.45, 1.0), color: trim, y: 0.62, z: 5.6, rx: 0.6 },            // skirted pilot
  ];
  group.add(bodyMesh(parts));
  // 4-6-4: three big drivers per side behind the skirts + side rods
  for (const side of [-1, 1]) {
    for (const dz of [-1.4, 0, 1.4]) {
      const w = new THREE.Mesh(driverGeo(0.72), wheelMat);
      w.position.set(side * 0.48, 0.72, dz - 0.6);
      group.add(w);
      wheels.push({ mesh: w, r: 0.72 });
      const flange = new THREE.Mesh(wheelGeo(0.82), wheelMat);
      flange.position.set(side * 0.30, 0.72, dz - 0.6);
      flange.scale.x = 0.4;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.72 });
    }
    const rod = new THREE.Mesh(B(0.1, 0.14, 3.4), rodMat);
    rod.position.set(side * 0.70, 0.72, -0.6);
    rod.castShadow = true;
    group.add(rod);
    rods.push({ mesh: rod, baseY: 0.72, baseZ: -0.6, phase: side > 0 ? 0 : Math.PI / 2, crank: 0.34 });
  }
  for (const side of [-1, 1]) {
    for (const dz of [3.6, 4.7]) {
      const w = new THREE.Mesh(wheelGeo(0.32), wheelMat);
      w.position.set(side * 0.45, 0.32, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.32 });
      const flange = new THREE.Mesh(wheelGeo(0.37), wheelMat);
      flange.position.set(side * 0.30, 0.32, dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.32 });
    }
    for (const dz of [-3.6, -4.7]) {
      const w = new THREE.Mesh(wheelGeo(0.34), wheelMat);
      w.position.set(side * 0.45, 0.34, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.34 });
      const flange = new THREE.Mesh(wheelGeo(0.39), wheelMat);
      flange.position.set(side * 0.30, 0.34, dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.34 });
    }
  }
  return {
    group, wheels, rods, length: 13, bogieSpacing: 8, topY: 3.7,
    stack: new THREE.Vector3(0, 3.7, 3.2), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.3, -4.4),
  };
}

export function buildHudsonTender(pal = {}) {
  const body = pal.body || GUN, trim = pal.trim || GUNDARK, stripe = pal.stripe || SILVER;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 7.6), color: BLACK, y: 1.0 },
    { geo: taperBoxGeo(2.6, 7.4, 2.45, 7.4, 2.3), color: body, y: 2.3 },          // smooth tender shell
    { geo: B(2.62, 0.18, 7.42), color: stripe, y: 1.85 },                         // stripe continues
    { geo: roofGeo(2.45, 0.3, 7.2), color: trim, y: 3.45 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.4, 0.38);
  addBogie(group, wheels, -2.4, 0.38);
  return { group, wheels, length: 8, bogieSpacing: 4.8, topY: 3.75 };
}

// matching two-tone gray coach with the silver speed stripe
export function buildHudsonCoach(pal = {}) {
  const body = pal.body || GUN, trim = pal.trim || GUNDARK, stripe = pal.stripe || SILVER;
  const band = pal.band || 0x27303c;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.4, 11.6), color: body, y: 2.4 },
    { geo: B(2.66, 0.7, 10.6), color: band, y: 2.85 },           // window band
    { geo: B(2.66, 0.18, 11.62), color: stripe, y: 1.85 },       // speed stripe
    { geo: B(2.66, 0.3, 11.62), color: trim, y: 1.45 },          // skirt
    { geo: roofGeo(2.45, 0.4, 11.9), color: trim, y: 3.6 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.0, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// ========================== H-E-B GROCERY EXPRESS ===========================
// the hometown grocery train: H-E-B red diesel + badge-lettered reefers
const HEB_RED = 0xd6261e;
const HEB_DARK = 0x9e1410;
const CREAM = 0xf5f1e8;

// ONE shared badge material for every H-E-B car (canvas drawn once)
let _hebBadge = null;
function hebBadgeMat() {
  if (_hebBadge) return _hebBadge;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d6261e';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 164);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 118px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('H-E-B', 256, 102);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _hebBadge = new THREE.MeshLambertMaterial({ map: tex });
  return _hebBadge;
}

// a badge plane on each side of a car, facing outward
function addHebBadges(group, xOff, y, z, w, h) {
  for (const s of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), hebBadgeMat());
    plane.position.set(s * xOff, y, z);
    plane.rotation.y = s * Math.PI / 2;
    group.add(plane);
  }
}

// H-E-B red GP diesel — same bones as the TCNM road switcher, grocery livery
export function buildHEBLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 12), color: HEB_RED, y: 1.05 },                 // frame deck
    { geo: B(2.56, 0.18, 12.02), color: CREAM, y: 0.82 },              // white sill stripe
    { geo: B(2.0, 1.9, 7.6), color: HEB_RED, y: 2.2, z: -1.4 },        // long hood
    { geo: B(2.04, 0.42, 7.62), color: CREAM, y: 1.6, z: -1.4 },       // low hood stripe
    { geo: roofGeo(2.04, 0.25, 7.4), color: GUNDARK, y: 3.15, z: -1.4 },
    { geo: B(2.5, 2.35, 1.7), color: HEB_RED, y: 2.42, z: 3.2 },       // cab
    { geo: B(2.54, 0.7, 1.2), color: GLASS, y: 2.9, z: 3.2 },          // cab windows
    { geo: roofGeo(2.56, 0.25, 1.9), color: GUNDARK, y: 3.6, z: 3.2 }, // curved cab roof
    { geo: taperBoxGeo(2.0, 1.5, 1.7, 1.2, 1.25), color: CREAM, y: 1.88, z: 4.9 }, // white nose
    { geo: B(0.7, 0.3, 0.2), color: 0xfff6cc, y: 1.7, z: 5.6 },        // headlight
    { geo: B(1.7, 0.85, 3.2), color: BLACK, y: 0.55 },                 // fuel tank
    { geo: C(0.42, 0.2, 12), color: GUNDARK, y: 3.42, z: -2.6 },       // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -2.6 },
    { geo: C(0.42, 0.2, 12), color: GUNDARK, y: 3.42, z: -0.6 },       // fan ring
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.44, z: -0.6 },
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.5, z: 0.9 },            // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 3.92, z: 2.6, rx: 1.2 }, // horn
  ];
  // walkway handrails + corner steps, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 7.6), color: CREAM, x: s * 1.18, y: 1.95, z: -1.4 });
    for (const z of [-5.0, -3.2, -1.4, 0.4, 2.2]) {
      parts.push({ geo: B(0.05, 0.7, 0.05), color: CREAM, x: s * 1.18, y: 1.6, z });
    }
    parts.push({ geo: B(0.55, 0.4, 0.5), color: GUNDARK, x: s * 1.05, y: 0.62, z: 4.25 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: GUNDARK, x: s * 1.05, y: 0.62, z: -5.65 });
  }
  group.add(bodyMesh(parts));
  addHebBadges(group, 1.04, 2.45, -1.4, 2.3, 0.95);                    // on the long hood
  addBogie(group, wheels, 4.0, 0.42);
  addBogie(group, wheels, -4.0, 0.42);
  return {
    group, wheels, length: 12, bogieSpacing: 8, topY: 3.4,
    stack: new THREE.Vector3(0, 3.7, 0.9), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.3, 3.2),
  };
}

// refrigerated grocery boxcar with the big H-E-B badge.
// even cars are cream with red roof & doors, odd cars red with cream doors
export function buildHEBReefer(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const v = ((i % 2) + 2) % 2;
  const body = v === 0 ? CREAM : HEB_RED;
  const door = v === 0 ? HEB_RED : CREAM;
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 7.6), color: body, y: 2.35 },                   // body
    { geo: B(2.78, 1.5, 1.1), color: door, y: 2.2 },                   // side doors
    { geo: roofGeo(2.7, 0.3, 7.8), color: v === 0 ? HEB_DARK : CREAM, y: 3.5 },
    // refrigeration vents at the roof corners
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: 0.7, y: 3.7, z: 3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: -0.7, y: 3.7, z: 3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: 0.7, y: 3.7, z: -3.0 },
    { geo: B(0.55, 0.14, 0.7), color: 0xdfe3e8, x: -0.7, y: 3.7, z: -3.0 },
  ];
  group.add(bodyMesh(parts));
  addHebBadges(group, 1.32, 2.5, -2.05, 2.5, 1.0);                     // beside the doors
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.85 };
}

// open gondola heaped with produce — watermelons, oranges and apples
export function buildProduceCar() {
  const group = new THREE.Group();
  const wheels = [];
  const GREEN = 0x3f7d3a;
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 1.5, 7.6), color: GREEN, y: 1.95 },                  // tub
    { geo: B(2.66, 0.22, 7.66), color: 0x2c5828, y: 2.62 },            // top rail
    { geo: B(2.3, 0.5, 7.3), color: 0x6e4a2c, y: 2.35 },               // crate bed
  ];
  // the heap: oranges, apples, and three big striped watermelons
  const FRUIT = [0xf08c1a, 0xd6261e, 0xf08c1a, 0xe8b832, 0xd6261e, 0xf08c1a];
  const orange = new THREE.SphereGeometry(0.26, 7, 5);
  for (let k = 0; k < 14; k++) {
    const fx = ((k * 53) % 17 / 17 - 0.5) * 1.9;
    const fz = ((k * 31) % 23 / 23 - 0.5) * 6.6;
    parts.push({ geo: orange, color: FRUIT[k % FRUIT.length], x: fx, y: 2.74 + (k % 3) * 0.07, z: fz });
  }
  const melon = new THREE.SphereGeometry(0.4, 8, 6);
  for (const [mx, mz] of [[-0.6, 2.6], [0.65, 0.2], [-0.45, -2.7]]) {
    parts.push({ geo: melon, color: 0x2e6b34, x: mx, y: 2.8, z: mz, sx: 1.5 });
    parts.push({ geo: B(0.85, 0.06, 0.1), color: 0x1d4a22, x: mx, y: 3.16, z: mz });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.2 };
}

// ============================ THE YELLOWJACKET ==============================
// a classic Armour-yellow streamliner: yellow E-unit, gray roof, red stripes
const UP_YELLOW = 0xf2b211;
const UP_GRAY = 0x9aa0a8;
const UP_RED = 0xc8102e;

export function buildYellowLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.5, 13), color: 0x3a3a3e, y: 1.0 },
    { geo: B(2.7, 3.0, 9.6), color: UP_YELLOW, y: 2.75, z: -1.45 },          // yellow carbody
    { geo: B(2.72, 3.02, 2.7), color: UP_YELLOW, y: 2.75, z: 3.25 },         // cab section
    // long slant E-unit nose: lip + mid + backswept brow, all yellow
    { geo: taperBoxGeo(2.7, 2.2, 2.55, 1.7, 1.4, -0.25), color: UP_YELLOW, y: 1.9, z: 5.6 },
    { geo: taperBoxGeo(2.55, 1.7, 2.2, 1.1, 1.3, -0.5), color: UP_YELLOW, y: 3.25, z: 5.35 },
    { geo: taperBoxGeo(2.2, 1.1, 1.5, 0.45, 0.7, -0.45), color: UP_YELLOW, y: 4.25, z: 4.85 },
    // two-pane slanted windshield with a yellow center pillar
    { geo: B(1.9, 0.6, 0.12), color: 0x1d232b, y: 4.2, z: 5.1, rx: -0.73 },
    { geo: B(0.14, 0.64, 0.13), color: UP_YELLOW, y: 4.2, z: 5.11, rx: -0.73 },
    // dual stacked headlights with silver bezels, set into the slant nose
    { geo: C(0.3, 0.1, 10), color: 0xc9cdd4, y: 3.45, z: 5.74, rx: Math.PI / 2 - 0.55 },
    { geo: C(0.23, 0.2, 10), color: 0xfff6cc, y: 3.45, z: 5.8, rx: Math.PI / 2 - 0.55 },
    { geo: C(0.3, 0.1, 10), color: 0xc9cdd4, y: 2.9, z: 6.08, rx: Math.PI / 2 - 0.55 },
    { geo: C(0.23, 0.2, 10), color: 0xfff6cc, y: 2.9, z: 6.14, rx: Math.PI / 2 - 0.55 },
    // red nose band with winged tips sweeping up the cheeks
    { geo: B(2.45, 0.4, 0.14), color: UP_RED, y: 2.0, z: 6.46, rx: -0.34 },
    { geo: B(0.9, 0.18, 0.13), color: UP_RED, x: 0.92, y: 2.42, z: 6.2, rx: -0.34, rz: 0.45 },
    { geo: B(0.9, 0.18, 0.13), color: UP_RED, x: -0.92, y: 2.42, z: 6.2, rx: -0.34, rz: -0.45 },
    // red pinstripes: sill stripe low, roofline stripe at the yellow/gray break
    { geo: B(2.76, 0.14, 12.62), color: UP_RED, y: 1.58 },
    { geo: B(2.76, 0.12, 12.62), color: UP_RED, y: 4.16 },
    { geo: roofGeo(2.5, 0.4, 11.6), color: UP_GRAY, y: 4.25, z: -0.4 },      // gray roof
    { geo: roofGeo(1.6, 0.18, 0.9), color: UP_GRAY, y: 4.55, z: 4.6 },       // nose crown cap
    // twin squat exhaust stacks
    { geo: B(0.55, 0.2, 0.95), color: 0x3a3a3e, y: 4.72, z: -0.7 },
    { geo: B(0.55, 0.2, 0.95), color: 0x3a3a3e, y: 4.72, z: -1.9 },
    // twin-trumpet horn cluster ahead of the fans
    { geo: C(0.06, 0.5, 6), color: 0x9aa0a8, x: 0.18, y: 4.62, z: 3.0, rx: 1.25 },
    { geo: C(0.06, 0.4, 6), color: 0x9aa0a8, x: -0.18, y: 4.6, z: 3.1, rx: -1.35 },
    { geo: B(1.8, 0.95, 3.0), color: 0x232326, y: 0.58, z: 0.6 },            // fuel tank
    { geo: B(1.2, 1.9, 0.1), color: 0x8d939c, y: 2.3, z: -6.26 },            // rear door
  ];
  // 3 detailed roof fans: ring + darker inset + cross brace
  for (const z of [-2.6, -4.0, -5.4]) {
    parts.push({ geo: C(0.44, 0.2, 12), color: 0x3a3a3e, y: 4.5, z });
    parts.push({ geo: C(0.32, 0.24, 10), color: 0x202024, y: 4.52, z });
    parts.push({ geo: B(0.78, 0.04, 0.07), color: UP_GRAY, y: 4.62, z });
    parts.push({ geo: B(0.07, 0.04, 0.78), color: UP_GRAY, y: 4.62, z });
  }
  for (const s of [-1, 1]) {
    // lit number boards angled beside the upper headlight
    parts.push({ geo: B(0.38, 0.32, 0.1), color: 0x232326, x: s * 0.78, y: 3.42, z: 5.62, rx: -0.5, ry: s * 0.3 });
    parts.push({ geo: B(0.28, 0.22, 0.08), color: 0xfff0b0, x: s * 0.79, y: 3.42, z: 5.67, rx: -0.5, ry: s * 0.3 });
    // cab side windows
    parts.push({ geo: B(0.06, 0.6, 1.0), color: 0x1d232b, x: s * 1.37, y: 3.6, z: 3.5 });
    // long air-intake grille band tucked under the roofline
    parts.push({ geo: B(0.06, 0.45, 8.2), color: 0x2e3338, x: s * 1.362, y: 3.82, z: -1.55 });
    for (let i = 0; i < 5; i++) {
      parts.push({ geo: B(0.05, 0.36, 0.1), color: 0x9aa0a8, x: s * 1.368, y: 3.82, z: -4.9 + i * 1.7 });
    }
    // E-unit portholes along the lower flank
    for (const z of [-0.6, -2.6, -4.6]) {
      parts.push({ geo: C(0.17, 0.06, 10), color: 0x27303c, x: s * 1.36, y: 2.6, z, rz: Math.PI / 2 });
    }
    // yellow skirts over the trucks
    parts.push({ geo: B(0.1, 0.58, 2.9), color: UP_YELLOW, x: s * 1.34, y: 0.95, z: 4.3 });
    parts.push({ geo: B(0.1, 0.58, 2.9), color: UP_YELLOW, x: s * 1.34, y: 0.95, z: -4.3 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.3, 0.45);
  addBogie(group, wheels, -4.3, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: 4.65,
    stack: new THREE.Vector3(0, 4.8, -1.3), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.8, 5.2),
  };
}

export function buildYellowCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: 0x232326, y: 1.0 },
    { geo: B(2.48, 2.4, 11.6), color: UP_YELLOW, y: 2.4 },           // body core
    { geo: B(2.6, 1.15, 11.6), color: UP_YELLOW, y: 1.775 },         // lower wall
    { geo: B(2.6, 0.45, 11.6), color: UP_YELLOW, y: 3.375 },         // upper wall
    { geo: B(2.54, 0.75, 10.6), color: 0x27303c, y: 2.75 },          // inset window band
    { geo: B(2.6, 0.8, 0.5), color: UP_YELLOW, y: 2.75, z: 5.55 },   // end walls
    { geo: B(2.6, 0.8, 0.5), color: UP_YELLOW, y: 2.75, z: -5.55 },
    { geo: B(2.66, 0.14, 11.62), color: UP_RED, y: 1.55 },           // sill stripe
    { geo: B(2.66, 0.14, 11.62), color: UP_RED, y: 3.48 },           // letterboard stripe
    { geo: roofGeo(2.5, 0.36, 11.9), color: UP_GRAY, y: 3.6 },       // gray roof
    // end diaphragms so the cars read as one connected streamliner
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: 5.92 },
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: -5.92 },
    // underbody battery & brake boxes
    { geo: B(1.9, 0.6, 1.7), color: 0x232326, y: 0.62, z: 1.7 },
    { geo: B(1.9, 0.6, 1.4), color: 0x232326, y: 0.62, z: -1.8 },
  ];
  // yellow window posts dividing the band into real windows
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.58, 0.79, 0.26), color: UP_YELLOW, y: 2.75, z: i * 1.5 });
  }
  // roof vents marching down the centerline
  for (let z = -4; z <= 4; z += 2) {
    parts.push({ geo: B(0.55, 0.12, 0.85), color: 0x8d939c, y: 3.98, z });
  }
  for (const s of [-1, 1]) {
    // skirts over the trucks
    parts.push({ geo: B(0.08, 0.5, 2.5), color: UP_YELLOW, x: s * 1.32, y: 0.98, z: 4.2 });
    parts.push({ geo: B(0.08, 0.5, 2.5), color: UP_YELLOW, x: s * 1.32, y: 0.98, z: -4.2 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 3.96, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// ============================ DAYLIGHT SPECIAL ==============================
// Southern Pacific Coast Daylight colors: orange body, red bands, black roof.
// Streamlined GS-4 style 4-8-4 steam + matching tender, coaches & observation.
const DL_ORANGE = 0xf37021;
const DL_ORANGE_DK = 0xd45a14;
const DL_RED = 0xc8102e;
const DL_BLACK = 0x1a1a1e;
const DL_SILVER = 0xc9cdd4;

// small "DAYLIGHT" letterboard badge (shared by every car)
let _daylightBadge = null;
function daylightBadgeMat() {
  if (_daylightBadge) return _daylightBadge;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#c8102e';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Arial Black, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DAYLIGHT', 256, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _daylightBadge = new THREE.MeshLambertMaterial({ map: tex });
  return _daylightBadge;
}
function addDaylightBadges(group, xOff, y, z, w, h) {
  for (const s of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), daylightBadgeMat());
    plane.position.set(s * xOff, y, z);
    plane.rotation.y = s * Math.PI / 2;
    group.add(plane);
  }
}

// streamlined Daylight GS-4: orange shroud, red speed bands, black skyline roof
export function buildDaylightLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const parts = [
    { geo: B(2.55, 0.35, 14.2), color: DL_BLACK, y: 1.0 },                         // frame
    // long smooth shroud over the boiler
    { geo: C(1.08, 9.4, 14), color: DL_ORANGE, y: 2.35, z: 0.5, rx: Math.PI / 2 },
    { geo: domeGeo(1.08, 14), color: DL_ORANGE, y: 2.35, z: 5.2, rx: Math.PI / 2 }, // bullet nose
    // black skyline casing along the top
    { geo: B(1.4, 0.55, 8.8), color: DL_BLACK, y: 3.55, z: 0.2 },
    { geo: roofGeo(1.5, 0.22, 8.8), color: DL_BLACK, y: 3.82, z: 0.2 },
    // red Daylight speed bands — upper & lower — wrapping the casing
    { geo: B(2.2, 0.22, 9.6), color: DL_RED, y: 2.95, z: 0.5 },
    { geo: B(2.2, 0.22, 9.6), color: DL_RED, y: 1.75, z: 0.5 },
    { geo: B(1.85, 0.22, 1.4), color: DL_RED, y: 2.95, z: 5.35 },
    { geo: B(1.85, 0.22, 1.4), color: DL_RED, y: 1.75, z: 5.35 },
    // silver pinstripes between orange and red
    { geo: B(2.22, 0.06, 9.62), color: DL_SILVER, y: 3.1, z: 0.5 },
    { geo: B(2.22, 0.06, 9.62), color: DL_SILVER, y: 2.8, z: 0.5 },
    { geo: B(2.22, 0.06, 9.62), color: DL_SILVER, y: 1.9, z: 0.5 },
    { geo: B(2.22, 0.06, 9.62), color: DL_SILVER, y: 1.6, z: 0.5 },
    // orange skirts covering the running gear
    { geo: B(0.14, 1.05, 10.8), color: DL_ORANGE_DK, x: 1.28, y: 1.28, z: 0.3 },
    { geo: B(0.14, 1.05, 10.8), color: DL_ORANGE_DK, x: -1.28, y: 1.28, z: 0.3 },
    // red lower skirt stripe
    { geo: B(0.16, 0.14, 10.82), color: DL_RED, x: 1.3, y: 0.82, z: 0.3 },
    { geo: B(0.16, 0.14, 10.82), color: DL_RED, x: -1.3, y: 0.82, z: 0.3 },
    // recessed dual headlights in the nose
    { geo: C(0.28, 0.12, 10), color: DL_SILVER, y: 2.75, z: 6.05, rx: Math.PI / 2 },
    { geo: C(0.2, 0.18, 10), color: 0xfff6cc, y: 2.75, z: 6.12, rx: Math.PI / 2 },
    { geo: C(0.22, 0.1, 10), color: DL_SILVER, y: 2.25, z: 6.12, rx: Math.PI / 2 },
    { geo: C(0.15, 0.14, 10), color: 0xfff6cc, y: 2.25, z: 6.18, rx: Math.PI / 2 },
    // streamlined cab flowing from the casing
    { geo: taperBoxGeo(2.65, 2.5, 2.5, 2.3, 2.0), color: DL_ORANGE, y: 2.75, z: -5.0 },
    { geo: B(2.68, 0.55, 1.35), color: GLASS, y: 3.2, z: -4.9 },
    { geo: roofGeo(2.55, 0.35, 2.6), color: DL_BLACK, y: 3.75, z: -5.0 },
    // cab red band continues
    { geo: B(2.7, 0.2, 2.4), color: DL_RED, y: 2.95, z: -5.0 },
    { geo: B(2.7, 0.2, 2.4), color: DL_RED, y: 1.75, z: -5.0 },
    // twin stacks through the skyline
    { geo: B(0.85, 0.28, 1.4), color: DL_BLACK, y: 3.95, z: 3.4 },
    { geo: B(0.55, 0.35, 0.55), color: 0x0e0e10, y: 4.15, z: 3.1 },
    { geo: B(0.55, 0.35, 0.55), color: 0x0e0e10, y: 4.15, z: 3.7 },
    // pilot / cowcatcher in black with red edge
    { geo: B(2.35, 0.45, 1.05), color: DL_BLACK, y: 0.65, z: 6.15, rx: 0.55 },
    { geo: B(2.4, 0.12, 0.9), color: DL_RED, y: 0.55, z: 6.2, rx: 0.55 },
    // number plate on the nose
    { geo: B(0.55, 0.35, 0.08), color: DL_BLACK, y: 3.2, z: 5.85 },
    { geo: B(0.42, 0.22, 0.06), color: 0xfff0b0, y: 3.2, z: 5.9 },
  ];
  // cab side windows + number boards
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.06, 0.55, 0.9), color: 0x1d232b, x: s * 1.34, y: 3.15, z: -4.85 });
    parts.push({ geo: B(0.35, 0.28, 0.1), color: DL_BLACK, x: s * 0.85, y: 3.15, z: 5.55, ry: s * 0.35 });
    parts.push({ geo: B(0.26, 0.18, 0.08), color: 0xfff0b0, x: s * 0.86, y: 3.15, z: 5.6, ry: s * 0.35 });
  }
  group.add(bodyMesh(parts));
  addDaylightBadges(group, 1.12, 2.35, -1.2, 2.4, 0.45);

  // 4-8-4: four big drivers per side + side rods (GS-4 Northern)
  for (const side of [-1, 1]) {
    for (const dz of [-2.1, -0.7, 0.7, 2.1]) {
      const w = new THREE.Mesh(driverGeo(0.7), wheelMat);
      w.position.set(side * 0.48, 0.7, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.7 });
      const flange = new THREE.Mesh(wheelGeo(0.8), wheelMat);
      flange.position.set(side * 0.30, 0.7, dz);
      flange.scale.x = 0.4;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.7 });
    }
    const rod = new THREE.Mesh(B(0.1, 0.14, 4.6), rodMat);
    rod.position.set(side * 0.70, 0.7, 0);
    rod.castShadow = true;
    group.add(rod);
    rods.push({ mesh: rod, baseY: 0.7, baseZ: 0, phase: side > 0 ? 0 : Math.PI / 2, crank: 0.32 });
  }
  // pilot truck + trailing truck
  for (const side of [-1, 1]) {
    for (const dz of [4.0, 5.1]) {
      const w = new THREE.Mesh(wheelGeo(0.3), wheelMat);
      w.position.set(side * 0.45, 0.3, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.3 });
      const flange = new THREE.Mesh(wheelGeo(0.35), wheelMat);
      flange.position.set(side * 0.30, 0.3, dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.3 });
    }
    for (const dz of [-3.9, -5.0]) {
      const w = new THREE.Mesh(wheelGeo(0.34), wheelMat);
      w.position.set(side * 0.45, 0.34, dz);
      group.add(w);
      wheels.push({ mesh: w, r: 0.34 });
      const flange = new THREE.Mesh(wheelGeo(0.39), wheelMat);
      flange.position.set(side * 0.30, 0.34, dz);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r: 0.34 });
    }
  }
  return {
    group, wheels, rods, length: 14.5, bogieSpacing: 9.2, topY: 4.2,
    stack: new THREE.Vector3(0, 4.3, 3.4), smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.4, -5.0),
  };
}

export function buildDaylightTender() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.45, 0.3, 8.2), color: DL_BLACK, y: 1.0 },
    { geo: taperBoxGeo(2.65, 8.0, 2.5, 8.0, 2.4), color: DL_ORANGE, y: 2.35 },
    // red bands matching the loco
    { geo: B(2.68, 0.2, 8.02), color: DL_RED, y: 2.95 },
    { geo: B(2.68, 0.2, 8.02), color: DL_RED, y: 1.75 },
    { geo: B(2.7, 0.06, 8.04), color: DL_SILVER, y: 3.1 },
    { geo: B(2.7, 0.06, 8.04), color: DL_SILVER, y: 2.8 },
    { geo: B(2.7, 0.06, 8.04), color: DL_SILVER, y: 1.9 },
    { geo: B(2.7, 0.06, 8.04), color: DL_SILVER, y: 1.6 },
    { geo: roofGeo(2.5, 0.32, 7.8), color: DL_BLACK, y: 3.55 },
    // coal bunker front
    { geo: taperBoxGeo(2.2, 2.4, 1.4, 1.6, 0.7), color: 0x1c1c1e, y: 3.7, z: 2.4 },
    { geo: taperBoxGeo(1.2, 1.4, 0.5, 0.7, 0.4), color: 0x141416, y: 4.15, z: 2.4 },
    // skirts
    { geo: B(0.12, 0.7, 7.4), color: DL_ORANGE_DK, x: 1.3, y: 1.05 },
    { geo: B(0.12, 0.7, 7.4), color: DL_ORANGE_DK, x: -1.3, y: 1.05 },
    { geo: B(0.14, 0.12, 7.42), color: DL_RED, x: 1.32, y: 0.75 },
    { geo: B(0.14, 0.12, 7.42), color: DL_RED, x: -1.32, y: 0.75 },
  ];
  group.add(bodyMesh(parts));
  addDaylightBadges(group, 1.34, 2.35, -0.4, 2.6, 0.42);
  addBogie(group, wheels, 2.6, 0.38);
  addBogie(group, wheels, -2.6, 0.38);
  return { group, wheels, length: 8.5, bogieSpacing: 5.2, topY: 4.2 };
}

export function buildDaylightCoach() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: DL_BLACK, y: 1.0 },
    { geo: B(2.48, 2.4, 11.6), color: DL_ORANGE, y: 2.4 },
    { geo: B(2.6, 1.15, 11.6), color: DL_ORANGE, y: 1.775 },
    { geo: B(2.6, 0.45, 11.6), color: DL_ORANGE, y: 3.375 },
    { geo: B(2.54, 0.75, 10.6), color: 0x27303c, y: 2.75 },          // window band
    { geo: B(2.6, 0.8, 0.5), color: DL_ORANGE, y: 2.75, z: 5.55 },
    { geo: B(2.6, 0.8, 0.5), color: DL_ORANGE, y: 2.75, z: -5.55 },
    // classic Daylight red letterboard + skirt
    { geo: B(2.66, 0.28, 11.62), color: DL_RED, y: 3.45 },
    { geo: B(2.66, 0.22, 11.62), color: DL_RED, y: 1.45 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 3.62 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 3.28 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 1.58 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 1.32 },
    { geo: roofGeo(2.5, 0.36, 11.9), color: DL_BLACK, y: 3.65 },
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: 5.92 },
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: -5.92 },
    { geo: B(1.9, 0.6, 1.7), color: DL_BLACK, y: 0.62, z: 1.7 },
    { geo: B(1.9, 0.6, 1.4), color: DL_BLACK, y: 0.62, z: -1.8 },
  ];
  for (let i = -3; i <= 3; i++) {
    parts.push({ geo: B(2.58, 0.79, 0.26), color: DL_ORANGE, y: 2.75, z: i * 1.5 });
  }
  for (let z = -4; z <= 4; z += 2) {
    parts.push({ geo: B(0.55, 0.12, 0.85), color: 0x3a3a3e, y: 4.0, z });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.08, 0.5, 2.5), color: DL_ORANGE_DK, x: s * 1.32, y: 0.98, z: 4.2 });
    parts.push({ geo: B(0.08, 0.5, 2.5), color: DL_ORANGE_DK, x: s * 1.32, y: 0.98, z: -4.2 });
  }
  group.add(bodyMesh(parts));
  addDaylightBadges(group, 1.32, 3.45, 0, 3.2, 0.32);
  addBogie(group, wheels, 4.2, 0.38);
  addBogie(group, wheels, -4.2, 0.38);
  return { group, wheels, length: 12, bogieSpacing: 8.4, topY: 4.05, seat: { x: 1.15, y: 1.25, z: 5.4 } };
}

// rounded observation tail — the famous Daylight parlor car
export function buildDaylightObs() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 12), color: DL_BLACK, y: 1.0 },
    { geo: B(2.48, 2.4, 9.4), color: DL_ORANGE, y: 2.4, z: 0.9 },
    { geo: B(2.6, 1.15, 9.4), color: DL_ORANGE, y: 1.775, z: 0.9 },
    { geo: B(2.6, 0.45, 9.4), color: DL_ORANGE, y: 3.375, z: 0.9 },
    { geo: B(2.54, 0.75, 8.4), color: 0x27303c, y: 2.75, z: 0.9 },
    { geo: B(2.6, 0.8, 0.5), color: DL_ORANGE, y: 2.75, z: 5.55 },
    // rounded rear observation end (steps of boxes + dome-ish tail)
    { geo: taperBoxGeo(2.55, 2.3, 2.2, 1.6, 1.9, 0.1), color: DL_ORANGE, y: 2.4, z: -4.6 },
    { geo: B(2.2, 0.7, 1.4), color: 0x27303c, y: 2.75, z: -4.9 },     // rear windows
    { geo: roofGeo(2.3, 0.35, 2.4), color: DL_BLACK, y: 3.65, z: -4.5 },
    { geo: domeGeo(0.95, 12), color: DL_ORANGE, y: 2.5, z: -5.85, rx: Math.PI / 2 },
    // red bands
    { geo: B(2.66, 0.28, 11.62), color: DL_RED, y: 3.45 },
    { geo: B(2.66, 0.22, 11.62), color: DL_RED, y: 1.45 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 3.62 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 3.28 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 1.58 },
    { geo: B(2.68, 0.06, 11.64), color: DL_SILVER, y: 1.32 },
    { geo: roofGeo(2.5, 0.36, 10.0), color: DL_BLACK, y: 3.65, z: 0.7 },
    // rear drumhead / marker lights
    { geo: C(0.35, 0.12, 12), color: DL_RED, y: 2.6, z: -6.35, rx: Math.PI / 2 },
    { geo: C(0.22, 0.1, 10), color: 0xfff0b0, y: 2.6, z: -6.42, rx: Math.PI / 2 },
    { geo: B(0.2, 0.2, 0.15), color: 0xff3030, x: 0.9, y: 3.2, z: -6.1 },
    { geo: B(0.2, 0.2, 0.15), color: 0xff3030, x: -0.9, y: 3.2, z: -6.1 },
    { geo: B(1.5, 2.1, 0.3), color: 0x2c2c30, y: 2.45, z: 5.92 },
    { geo: B(1.9, 0.6, 1.5), color: DL_BLACK, y: 0.62, z: 1.5 },
  ];
  for (let i = -2; i <= 3; i++) {
    parts.push({ geo: B(2.58, 0.79, 0.26), color: DL_ORANGE, y: 2.75, z: i * 1.4 + 0.4 });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.08, 0.5, 2.5), color: DL_ORANGE_DK, x: s * 1.32, y: 0.98, z: 4.2 });
    parts.push({ geo: B(0.08, 0.5, 2.3), color: DL_ORANGE_DK, x: s * 1.32, y: 0.98, z: -3.6 });
  }
  group.add(bodyMesh(parts));
  addDaylightBadges(group, 1.32, 3.45, 0.5, 2.8, 0.32);
  addBogie(group, wheels, 4.0, 0.38);
  addBogie(group, wheels, -3.6, 0.38);
  return {
    group, wheels, length: 12, bogieSpacing: 7.6, topY: 4.05,
    seat: { x: 0, y: 1.25, z: -5.2 },
  };
}
