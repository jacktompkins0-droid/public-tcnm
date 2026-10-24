// stock6.js — Jack's freight fleet: the Big Red Freight and the Texas Northern
// (a Norfolk Southern-style black thoroughbred, renamed for Texas).
// Convention: car forward = +Z, origin at railhead level, y up.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

const BLACK = 0x232326;
const SILVER = 0xc9cdd4;
const GLASS = 0x9fd8f0;
const RED = 0xc8281e;
const REDDARK = 0x8f1d16;
const DARKROOF = 0x3a3a3e;
const TN_BLACK = 0x26262b;
const TN_GRAY = 0x9a9aa2;
const WHITE = 0xf0f0f2;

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

// =========================== TEXAS NORTHERN BANNER ==========================
// ONE shared banner material: the white thoroughbred horse head + TEXAS
// NORTHERN lettering on black (canvas drawn once, reused by every car)
let _tnBanner = null;
function tnBannerMat() {
  if (_tnBanner) return _tnBanner;
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#26262b';
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = '#f0f0f2'; ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 620, 140);
  // the proud horse head, facing forward
  ctx.fillStyle = '#f0f0f2';
  ctx.beginPath();
  ctx.moveTo(58, 30);    // ear tip
  ctx.lineTo(70, 52);    // between the ears
  ctx.lineTo(82, 32);    // second ear
  ctx.lineTo(96, 56);    // forehead
  ctx.lineTo(138, 92);   // down the face
  ctx.lineTo(142, 112);  // muzzle
  ctx.lineTo(116, 118);  // lips
  ctx.lineTo(104, 104);  // chin
  ctx.lineTo(98, 130);   // jaw line
  ctx.lineTo(44, 130);   // neck base
  ctx.lineTo(48, 64);    // crest of the neck
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#26262b';
  ctx.fillRect(112, 80, 10, 8); // the eye
  // the name
  ctx.fillStyle = '#f0f0f2';
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('TEXAS NORTHERN', 168, 84);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _tnBanner = new THREE.MeshLambertMaterial({ map: tex });
  return _tnBanner;
}

// a banner plane on each side of a car, facing outward (canvas is 4:1)
function addTNBanners(group, xOff, y, z, w) {
  for (const s of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), tnBannerMat());
    plane.position.set(s * xOff, y, z);
    plane.rotation.y = s * Math.PI / 2;
    group.add(plane);
  }
}

// ============================ BIG RED FREIGHT ===============================
// bright red SD-style road diesel: white sill stripe, flared radiators,
// white chevron on the nose
export function buildRedFreightLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 13), color: RED, y: 1.05 },                       // frame deck
    { geo: B(2.56, 0.2, 13.02), color: WHITE, y: 0.84 },                 // white sill stripe
    { geo: B(2.0, 1.95, 8.6), color: RED, y: 2.25, z: -1.8 },            // long hood
    { geo: roofGeo(2.04, 0.25, 8.4), color: DARKROOF, y: 3.25, z: -1.8 },
    { geo: B(2.2, 0.7, 1.7), color: RED, y: 3.3, z: -0.9 },              // dynamic-brake blister
    { geo: taperBoxGeo(2.0, 1.8, 2.5, 1.8, 1.0), color: REDDARK, y: 3.1, z: -4.7 }, // flared radiators
    { geo: B(2.5, 2.4, 1.8), color: RED, y: 2.45, z: 3.0 },              // cab
    { geo: B(0.95, 0.62, 0.08), color: GLASS, x: -0.58, y: 3.05, z: 3.9 },
    { geo: B(0.95, 0.62, 0.08), color: GLASS, x: 0.58, y: 3.05, z: 3.9 },
    { geo: B(0.12, 0.7, 0.1), color: RED, y: 3.05, z: 3.94 },
    { geo: roofGeo(2.56, 0.25, 2.0), color: DARKROOF, y: 3.7, z: 3.0 },  // cab roof
    { geo: taperBoxGeo(2.48, 1.5, 2.35, 1.1, 1.6, -0.1), color: RED, y: 1.95, z: 4.7 },
    { geo: B(1.55, 0.22, 0.1), color: WHITE, y: 2.05, z: 5.45 },
    { geo: B(0.08, 1.05, 0.08), color: REDDARK, x: 0.46, y: 1.9, z: 5.42 },
    { geo: B(0.08, 1.05, 0.08), color: REDDARK, x: -0.46, y: 1.9, z: 5.42 },
    { geo: C(0.2, 0.16, 12), color: 0xfff6cc, y: 2.4, z: 5.5, rx: Math.PI / 2 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: 0.85, y: 1.4, z: 5.45 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: -0.85, y: 1.4, z: 5.45 },
    { geo: B(1.7, 0.85, 3.6), color: BLACK, y: 0.55 },                   // fuel tank
    { geo: C(0.42, 0.2, 12), color: DARKROOF, y: 3.52, z: -3.4 },        // fan rings
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.54, z: -3.4 },
    { geo: C(0.42, 0.2, 12), color: DARKROOF, y: 3.52, z: -2.2 },
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.54, z: -2.2 },
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.55, z: 0.6 },             // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 4.0, z: 2.4, rx: 1.2 },   // horn
  ];
  // white handrails + corner steps, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 8.6), color: WHITE, x: s * 1.18, y: 2.0, z: -1.8 });
    for (const z of [-5.6, -3.7, -1.8, 0.1, 2.0]) {
      parts.push({ geo: B(0.05, 0.72, 0.05), color: WHITE, x: s * 1.18, y: 1.64, z });
    }
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARKROOF, x: s * 1.05, y: 0.62, z: 4.7 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARKROOF, x: s * 1.05, y: 0.62, z: -6.15 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 4.4, 0.45);
  addBogie(group, wheels, -4.4, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.8, topY: 3.7,
    stack: new THREE.Vector3(0, 3.75, 0.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.35, 3.0),
  };
}

// red covered hopper with roof hatches and three bottom chutes
export function buildRedHopper() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 7.4), color: RED, y: 2.45 },                      // body
    { geo: roofGeo(2.5, 0.28, 7.4), color: REDDARK, y: 3.45 },           // round roof
  ];
  for (const z of [-2.4, -0.8, 0.8, 2.4]) {                              // side ribs
    parts.push({ geo: B(2.58, 1.9, 0.18), color: REDDARK, y: 2.45, z });
  }
  for (const z of [-2.2, 0, 2.2]) {                                      // roof hatches
    parts.push({ geo: B(0.9, 0.16, 1.2), color: SILVER, y: 3.66, z });
    // bottom chutes (an upside-down taper)
    parts.push({ geo: taperBoxGeo(1.6, 1.5, 0.6, 0.6, 0.75), color: REDDARK, y: 1.45, z, rx: Math.PI });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.8 };
}

// ============================= TEXAS NORTHERN ===============================
// the black thoroughbred: wide-cab SD70, white stripe, horse-head banner
export function buildTNLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 13), color: TN_BLACK, y: 1.05 },                  // frame deck
    { geo: B(2.56, 0.2, 13.02), color: WHITE, y: 0.84 },                 // white sill stripe
    { geo: B(2.0, 1.95, 8.2), color: TN_BLACK, y: 2.25, z: -2.0 },       // long hood
    { geo: roofGeo(2.04, 0.25, 8.0), color: 0x1c1c20, y: 3.25, z: -2.0 },
    { geo: taperBoxGeo(2.0, 2.0, 2.5, 2.0, 1.1), color: 0x1c1c20, y: 3.05, z: -4.9 }, // flared radiators
    // the big comfort cab spans the full width
    { geo: B(2.56, 2.45, 2.2), color: TN_BLACK, y: 2.5, z: 2.9 },
    { geo: B(1.0, 0.62, 0.08), color: GLASS, x: -0.6, y: 3.1, z: 4.0 },
    { geo: B(1.0, 0.62, 0.08), color: GLASS, x: 0.6, y: 3.1, z: 4.0 },
    { geo: B(0.12, 0.7, 0.1), color: TN_BLACK, y: 3.1, z: 4.04 },
    { geo: roofGeo(2.6, 0.25, 2.3), color: 0x1c1c20, y: 3.75, z: 2.9 },  // cab roof
    { geo: taperBoxGeo(2.55, 1.45, 2.4, 1.05, 1.6, -0.08), color: TN_BLACK, y: 1.95, z: 4.65 },
    { geo: B(1.6, 0.14, 0.08), color: WHITE, y: 2.25, z: 5.38 },
    { geo: B(1.6, 0.14, 0.08), color: WHITE, y: 1.85, z: 5.4 },
    { geo: B(0.08, 1.0, 0.08), color: 0x111114, x: 0.48, y: 1.9, z: 5.36 },
    { geo: B(0.08, 1.0, 0.08), color: 0x111114, x: -0.48, y: 1.9, z: 5.36 },
    { geo: C(0.2, 0.16, 12), color: 0xfff6cc, y: 2.45, z: 5.42, rx: Math.PI / 2 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: 0.88, y: 1.38, z: 5.4 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: -0.88, y: 1.38, z: 5.4 },
    { geo: B(1.7, 0.85, 3.6), color: BLACK, y: 0.55 },                   // fuel tank
    { geo: C(0.42, 0.2, 12), color: 0x1c1c20, y: 3.52, z: -3.6 },        // fan rings
    { geo: C(0.3, 0.24, 10), color: 0x101014, y: 3.54, z: -3.6 },
    { geo: C(0.42, 0.2, 12), color: 0x1c1c20, y: 3.52, z: -2.4 },
    { geo: C(0.3, 0.24, 10), color: 0x101014, y: 3.54, z: -2.4 },
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.55, z: 0.2 },             // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 4.05, z: 2.0, rx: 1.2 },  // horn
  ];
  // white handrails + corner steps, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 8.2), color: WHITE, x: s * 1.18, y: 2.0, z: -2.0 });
    for (const z of [-5.7, -3.85, -2.0, -0.15, 1.6]) {
      parts.push({ geo: B(0.05, 0.72, 0.05), color: WHITE, x: s * 1.18, y: 1.64, z });
    }
    parts.push({ geo: B(0.55, 0.4, 0.5), color: 0x1c1c20, x: s * 1.05, y: 0.62, z: 4.7 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: 0x1c1c20, x: s * 1.05, y: 0.62, z: -6.15 });
  }
  group.add(bodyMesh(parts));
  addTNBanners(group, 1.04, 2.4, -2.0, 4.4);                             // on the long hood
  addBogie(group, wheels, 4.4, 0.45);
  addBogie(group, wheels, -4.4, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.8, topY: 3.8,
    stack: new THREE.Vector3(0, 3.75, 0.2), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.4, 2.9),
  };
}

// black open hopper heaped with Texas lignite coal
export function buildTNCoalHopper(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const v = ((i % 2) + 2) % 2;
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.5, 1.9, 7.4), color: TN_BLACK, y: 2.25 },                 // tub
    { geo: B(2.58, 0.2, 7.5), color: 0x44444a, y: 3.18 },                // top rail
    // sloped end sheets
    { geo: B(2.4, 0.16, 1.7), color: 0x44444a, y: 2.7, z: 3.2, rx: -0.7 },
    { geo: B(2.4, 0.16, 1.7), color: 0x44444a, y: 2.7, z: -3.2, rx: 0.7 },
  ];
  for (const z of [-2.6, -0.9, 0.9, 2.6]) {                              // exterior posts
    parts.push({ geo: B(2.58, 1.8, 0.16), color: 0x101014, y: 2.25, z });
  }
  // the coal heap: three long dark mounds
  const lump = new THREE.SphereGeometry(0.55, 7, 5);
  for (const [hx, hz, hs] of [[-0.55, -1.7, 1.6], [0.5, 0.2 + v * 0.5, 1.9], [-0.3, 2.1, 1.4]]) {
    parts.push({ geo: lump, color: 0x141417, x: hx, y: 3.0, z: hz, sx: 1.3, sy: 0.6, sz: hs });
  }
  group.add(bodyMesh(parts));
  addTNBanners(group, 1.31, 2.3, 0, 2.8);
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.4 };
}

// gray covered grain hopper in Texas Northern paint
export function buildTNGrainHopper() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.1, 7.4), color: TN_GRAY, y: 2.5 },                   // body
    { geo: roofGeo(2.5, 0.28, 7.4), color: 0x7a7a82, y: 3.55 },          // round roof
  ];
  for (const z of [-2.4, -0.8, 0.8, 2.4]) {                              // side ribs
    parts.push({ geo: B(2.58, 2.0, 0.18), color: 0x7a7a82, y: 2.5, z });
  }
  for (const z of [-2.2, 0, 2.2]) {                                      // hatches + chutes
    parts.push({ geo: B(0.9, 0.16, 1.2), color: WHITE, y: 3.76, z });
    parts.push({ geo: taperBoxGeo(1.6, 1.5, 0.6, 0.6, 0.75), color: 0x7a7a82, y: 1.45, z, rx: Math.PI });
  }
  group.add(bodyMesh(parts));
  addTNBanners(group, 1.31, 2.55, 0, 2.8);
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.9 };
}

// black boxcar wearing the full thoroughbred banner
export function buildTNBoxcar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.6, 2.3, 7.6), color: TN_BLACK, y: 2.35 },                 // body
    { geo: B(2.78, 1.5, 1.1), color: 0x44444a, y: 2.2 },                 // side doors
    { geo: roofGeo(2.7, 0.3, 7.8), color: 0x1c1c20, y: 3.5 },            // roof
  ];
  group.add(bodyMesh(parts));
  addTNBanners(group, 1.32, 2.5, -2.05, 2.8);
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.85 };
}
