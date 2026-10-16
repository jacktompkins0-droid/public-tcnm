// legostock.js — the LEGO Train: chunky brick diesel, studded brick cars, and a
// little brick caboose. Same car contract as the rest of the fleet: forward = +Z,
// origin at railhead, y up. Returns { group, length, bogieSpacing, wheels, ... }.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { roofGeo } from './shapes.js';

const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const WHITE = 0xf4f4f6;
const YELLOW = 0xf2c12e;
const RED = 0xc8102e;
const BLUE = 0x0055bf;
const GREEN = 0x00852b;
const ORANGE = 0xf37021;
const LGRAY = 0x9aa0a8;
const HEADLIGHT = 0xfff6cc;

// classic brick colors cycled on the consist
export const LEGO_COLS = [RED, BLUE, YELLOW, GREEN, ORANGE, 0x8d6e63];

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
const wheelMat = new THREE.MeshLambertMaterial({ color: 0x1a1a1d, flatShading: true });

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
  mesh.castShadow = true;
  return mesh;
}

function addBogie(group, wheels, z, wheelR = 0.38) {
  group.add(bodyMesh([{ geo: B(1.7, 0.35, 2.0), color: BLACK, y: wheelR + 0.22, z }]));
  for (const dz of [-0.7, 0.7]) {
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

// a grid of brick studs on a top face (merged into the same parts list)
function pushStuds(parts, color, x0, y, z0, nx, nz, pitch = 0.52, r = 0.14, h = 0.14) {
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const x = x0 + (ix - (nx - 1) / 2) * pitch;
      const z = z0 + (iz - (nz - 1) / 2) * pitch;
      parts.push({ geo: C(r, h, 8), color, x, y: y + h / 2, z });
    }
  }
}

// thin raised "brick course" lines so the body reads as stacked bricks
function pushBrickCourses(parts, color, w, d, y0, h, n, z = 0) {
  for (let i = 0; i < n; i++) {
    const y = y0 + (i + 0.5) * (h / n);
    parts.push({ geo: B(w + 0.04, 0.06, d + 0.04), color, y, z });
  }
}

// shared "LEGO" side badge (lazy, once)
let _legoBadge = null;
function legoBadgeMat() {
  if (_legoBadge) return _legoBadge;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2c12e';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 84);
  ctx.fillStyle = '#c8102e';
  ctx.font = 'bold 52px Arial Black, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LEGO', 128, 52);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _legoBadge = new THREE.MeshLambertMaterial({ map: tex });
  return _legoBadge;
}
function addLegoBadges(group, xOff, y, z, w, h) {
  for (const s of [-1, 1]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), legoBadgeMat());
    plane.position.set(s * xOff, y, z);
    plane.rotation.y = s * Math.PI / 2;
    group.add(plane);
  }
}

// ============================ LEGO DIESEL ===================================
// short brick road-switcher: red body, yellow stripe, studded roof, 2x2 stack
export function buildLegoLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.45, 11.2), color: DARK, y: 1.0 },                    // frame
    { geo: B(2.56, 0.18, 11.24), color: YELLOW, y: 0.82 },               // yellow sill
    // long hood as stacked brick block
    { geo: B(2.05, 2.0, 6.8), color: RED, y: 2.2, z: -1.6 },
    { geo: B(2.1, 0.16, 6.84), color: YELLOW, y: 1.55, z: -1.6 },        // mid stripe
    // cab — taller 2x brick cube
    { geo: B(2.5, 2.5, 2.4), color: RED, y: 2.5, z: 3.0 },
    { geo: B(2.54, 0.7, 1.5), color: 0x4a90c8, y: 3.05, z: 3.0 },        // "windows" as blue brick
    { geo: B(2.1, 0.55, 0.18), color: 0x4a90c8, y: 3.1, z: 4.22 },       // windshield
    // nose brick
    { geo: B(2.0, 1.5, 1.6), color: RED, y: 1.95, z: 4.9 },
    { geo: B(1.4, 0.4, 0.16), color: YELLOW, y: 2.2, z: 5.72 },
    { geo: B(0.55, 0.3, 0.18), color: HEADLIGHT, y: 1.65, z: 5.74 },
    // fuel tank + stack as 2x2 brick tower
    { geo: B(1.6, 0.7, 2.8), color: BLACK, y: 0.55 },
    { geo: B(0.7, 0.7, 0.7), color: DARK, y: 3.55, z: -2.4 },
    { geo: B(0.55, 0.55, 0.55), color: BLACK, y: 4.05, z: -2.4 },
    { geo: C(0.16, 0.2, 8), color: LGRAY, y: 4.4, z: -2.4 },             // stud on stack
    // horn
    { geo: C(0.07, 0.28, 6), color: LGRAY, y: 3.95, z: 2.4, rx: 1.1 },
  ];
  pushBrickCourses(parts, 0xa00e24, 2.05, 6.8, 1.2, 2.0, 4, -1.6);
  pushBrickCourses(parts, 0xa00e24, 2.5, 2.4, 1.25, 2.5, 5, 3.0);
  pushStuds(parts, RED, 0, 3.2, -1.6, 3, 8, 0.55);
  pushStuds(parts, RED, 0, 3.75, 3.0, 4, 3, 0.5);
  pushStuds(parts, RED, 0, 2.7, 4.9, 3, 2, 0.5);
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 6.8), color: YELLOW, x: s * 1.08, y: 2.55, z: -1.6 });
    parts.push({ geo: B(0.5, 0.35, 0.45), color: DARK, x: s * 1.05, y: 0.58, z: 4.5 });
    parts.push({ geo: B(0.5, 0.35, 0.45), color: DARK, x: s * 1.05, y: 0.58, z: -5.0 });
  }
  group.add(bodyMesh(parts));
  addLegoBadges(group, 1.04, 2.35, -1.2, 2.2, 0.7);
  addBogie(group, wheels, 3.6, 0.4);
  addBogie(group, wheels, -3.6, 0.4);
  return {
    group, wheels, length: 11.5, bogieSpacing: 7.2, topY: 4.2,
    stack: new THREE.Vector3(0, 4.4, -2.4), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.4, 3.0),
  };
}

// ============================ BRICK BOXCAR ==================================
// studded colored brick car (body color cycles with i)
export function buildLegoBrickCar(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const col = LEGO_COLS[((i % LEGO_COLS.length) + LEGO_COLS.length) % LEGO_COLS.length];
  const parts = [
    { geo: B(2.4, 0.3, 9.2), color: BLACK, y: 1.0 },
    { geo: B(2.55, 2.15, 8.6), color: col, y: 2.3 },
    { geo: B(2.6, 0.14, 8.64), color: YELLOW, y: 1.45 },                 // yellow plate stripe
    { geo: B(2.58, 0.2, 0.2), color: DARK, y: 2.3, z: 4.3 },              // end plates
    { geo: B(2.58, 0.2, 0.2), color: DARK, y: 2.3, z: -4.3 },
    // door seam
    { geo: B(0.08, 1.8, 2.4), color: DARK, x: 1.29, y: 2.25 },
    { geo: B(0.08, 1.8, 2.4), color: DARK, x: -1.29, y: 2.25 },
  ];
  pushBrickCourses(parts, col, 2.55, 8.6, 1.2, 2.15, 4, 0);
  pushStuds(parts, col, 0, 3.38, 0, 4, 10, 0.55);
  group.add(bodyMesh(parts));
  addLegoBadges(group, 1.29, 2.55, 0, 2.4, 0.7);
  addBogie(group, wheels, 2.9, 0.36);
  addBogie(group, wheels, -2.9, 0.36);
  return { group, wheels, length: 9.5, bogieSpacing: 5.8, topY: 3.55, seat: { x: 1.1, y: 1.2, z: 4.0 } };
}

// ============================ BRICK PASSENGER ===============================
// open-window "tourist brick" coach with seats you can ride
export function buildLegoCoach(i = 0) {
  const group = new THREE.Group();
  const wheels = [];
  const col = i % 2 === 0 ? YELLOW : BLUE;
  const parts = [
    { geo: B(2.4, 0.3, 10.4), color: BLACK, y: 1.0 },
    { geo: B(2.55, 1.1, 9.8), color: col, y: 1.75 },                     // lower wall
    { geo: B(2.55, 0.55, 9.8), color: col, y: 3.15 },                    // letterboard
    { geo: B(2.5, 0.85, 8.8), color: 0x27303c, y: 2.55 },                // window band
    { geo: B(2.55, 0.9, 0.45), color: col, y: 2.55, z: 4.7 },
    { geo: B(2.55, 0.9, 0.45), color: col, y: 2.55, z: -4.7 },
    { geo: roofGeo(2.5, 0.35, 10.1), color: RED, y: 3.55 },
    { geo: B(2.6, 0.12, 9.84), color: YELLOW, y: 1.35 },
  ];
  for (let k = -3; k <= 3; k++) {
    parts.push({ geo: B(2.56, 0.9, 0.28), color: col, y: 2.55, z: k * 1.25 });
  }
  pushStuds(parts, RED, 0, 3.75, 0, 3, 10, 0.55);
  group.add(bodyMesh(parts));
  addLegoBadges(group, 1.29, 3.15, 0, 2.6, 0.45);
  addBogie(group, wheels, 3.4, 0.36);
  addBogie(group, wheels, -3.4, 0.36);
  return { group, wheels, length: 10.6, bogieSpacing: 6.8, topY: 3.9, seat: { x: 1.1, y: 1.25, z: 4.5 } };
}

// ============================ BRICK CABOOSE =================================
export function buildLegoCaboose() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 7.2), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 6.6), color: RED, y: 2.25 },
    { geo: B(2.0, 1.3, 2.2), color: RED, y: 3.55 },                      // cupola
    { geo: B(2.04, 0.5, 1.5), color: 0x4a90c8, y: 3.85 },
    { geo: B(2.54, 0.14, 6.64), color: YELLOW, y: 1.4 },
    { geo: roofGeo(2.4, 0.28, 6.8), color: RED, y: 3.3 },
    { geo: roofGeo(2.1, 0.22, 2.4), color: RED, y: 4.3 },
    { geo: B(0.35, 0.35, 0.35), color: YELLOW, y: 3.55, z: 2.8 },        // marker light
    { geo: B(0.35, 0.35, 0.35), color: YELLOW, y: 3.55, z: -2.8 },
  ];
  pushStuds(parts, RED, 0, 3.45, 0, 3, 6, 0.55);
  pushStuds(parts, RED, 0, 4.45, 0, 2, 2, 0.5);
  group.add(bodyMesh(parts));
  addLegoBadges(group, 1.27, 2.4, 0, 1.8, 0.55);
  addBogie(group, wheels, 2.1, 0.34);
  addBogie(group, wheels, -2.1, 0.34);
  return { group, wheels, length: 7.5, bogieSpacing: 4.2, topY: 4.5, seat: { x: 1.0, y: 1.2, z: 3.0 } };
}

// full driveable consist
export function buildLegoConsist() {
  return [
    buildLegoLoco(),
    buildLegoCoach(0),
    buildLegoBrickCar(0),
    buildLegoBrickCar(1),
    buildLegoBrickCar(2),
    buildLegoCoach(1),
    buildLegoCaboose(),
  ];
}
