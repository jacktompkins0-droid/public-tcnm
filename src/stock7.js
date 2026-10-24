// stock7.js — the Evergreen Express: a bright-green road diesel and its matching
// covered hopper. Jack's first shop-bought train. Built to the same contract as
// the rest of the fleet (car forward = +Z, origin at railhead level, y up).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo } from './shapes.js';

const GREEN = 0x2e9e4f;        // bright evergreen
const GREENDARK = 0x1f6e37;    // shadow green
const BLACK = 0x232326;
const SILVER = 0xc9cdd4;
const GLASS = 0x9fd8f0;
const WHITE = 0xf0f0f2;
const GOLD = 0xf2c12e;
const DARKROOF = 0x2a2a2e;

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

// ============================ EVERGREEN EXPRESS =============================
// bright green SD-style road diesel: gold sill stripe, white nose chevron,
// flared radiators, a leafy pine emblem painted on the hood (canvas, cached)
let _pineMat = null;
function pineMat() {
  if (_pineMat) return _pineMat;
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2e9e4f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#f0f0f2';
  ctx.beginPath(); ctx.arc(128, 128, 118, 0, Math.PI * 2); ctx.fill();   // white disc
  // a simple chunky pine tree
  ctx.fillStyle = '#1f6e37';
  ctx.beginPath();
  ctx.moveTo(128, 36);
  ctx.lineTo(186, 150);
  ctx.lineTo(70, 150);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 78);
  ctx.lineTo(196, 196);
  ctx.lineTo(60, 196);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5b4632';
  ctx.fillRect(116, 188, 24, 34);                                        // trunk
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _pineMat = new THREE.MeshLambertMaterial({ map: tex });
  return _pineMat;
}

export function buildGreenLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 13), color: GREEN, y: 1.05 },                       // frame deck
    { geo: B(2.56, 0.2, 13.02), color: GOLD, y: 0.84 },                    // gold sill stripe
    { geo: B(2.0, 1.95, 8.6), color: GREEN, y: 2.25, z: -1.8 },            // long hood
    { geo: roofGeo(2.04, 0.25, 8.4), color: DARKROOF, y: 3.25, z: -1.8 },
    { geo: B(2.2, 0.7, 1.7), color: GREEN, y: 3.3, z: -0.9 },              // dynamic-brake blister
    { geo: taperBoxGeo(2.0, 1.8, 2.5, 1.8, 1.0), color: GREENDARK, y: 3.1, z: -4.7 }, // flared radiators
    { geo: B(2.5, 2.4, 1.8), color: GREEN, y: 2.45, z: 3.0 },              // cab
    { geo: B(0.95, 0.62, 0.08), color: GLASS, x: -0.58, y: 3.05, z: 3.9 },
    { geo: B(0.95, 0.62, 0.08), color: GLASS, x: 0.58, y: 3.05, z: 3.9 },
    { geo: B(0.12, 0.7, 0.1), color: GREEN, y: 3.05, z: 3.94 },
    { geo: roofGeo(2.56, 0.25, 2.0), color: DARKROOF, y: 3.7, z: 3.0 },    // cab roof
    { geo: taperBoxGeo(2.48, 1.5, 2.35, 1.1, 1.6, -0.1), color: GREEN, y: 1.95, z: 4.7 },
    { geo: B(1.55, 0.22, 0.1), color: WHITE, y: 2.05, z: 5.45 },
    { geo: B(0.08, 1.05, 0.08), color: GREENDARK, x: 0.46, y: 1.9, z: 5.42 },
    { geo: B(0.08, 1.05, 0.08), color: GREENDARK, x: -0.46, y: 1.9, z: 5.42 },
    { geo: C(0.2, 0.16, 12), color: 0xfff6cc, y: 2.4, z: 5.5, rx: Math.PI / 2 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: 0.85, y: 1.4, z: 5.45 },
    { geo: B(0.22, 0.2, 0.12), color: 0xfff6cc, x: -0.85, y: 1.4, z: 5.45 },
    { geo: B(1.7, 0.85, 3.6), color: BLACK, y: 0.55 },                     // fuel tank
    { geo: C(0.42, 0.2, 12), color: DARKROOF, y: 3.52, z: -3.4 },          // fan rings
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.54, z: -3.4 },
    { geo: C(0.42, 0.2, 12), color: DARKROOF, y: 3.52, z: -2.2 },
    { geo: C(0.3, 0.24, 10), color: 0x202024, y: 3.54, z: -2.2 },
    { geo: C(0.22, 0.5, 8), color: BLACK, y: 3.55, z: 0.6 },               // exhaust stack
    { geo: C(0.07, 0.32, 6), color: SILVER, y: 4.0, z: 2.4, rx: 1.2 },     // horn
  ];
  // gold handrails + corner steps, both sides
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 8.6), color: GOLD, x: s * 1.18, y: 2.0, z: -1.8 });
    for (const z of [-5.6, -3.7, -1.8, 0.1, 2.0]) {
      parts.push({ geo: B(0.05, 0.72, 0.05), color: GOLD, x: s * 1.18, y: 1.64, z });
    }
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARKROOF, x: s * 1.05, y: 0.62, z: 4.7 });
    parts.push({ geo: B(0.55, 0.4, 0.5), color: DARKROOF, x: s * 1.05, y: 0.62, z: -6.15 });
  }
  group.add(bodyMesh(parts));
  // pine emblem on each side of the long hood
  for (const s of [-1, 1]) {
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), pineMat());
    emblem.position.set(s * 1.02, 2.45, -1.8);
    emblem.rotation.y = s * Math.PI / 2;
    group.add(emblem);
  }
  addBogie(group, wheels, 4.4, 0.45);
  addBogie(group, wheels, -4.4, 0.45);
  return {
    group, wheels, length: 13, bogieSpacing: 8.8, topY: 3.7,
    stack: new THREE.Vector3(0, 3.75, 0.6), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.35, 3.0),
  };
}

// green covered hopper with roof hatches and three bottom chutes
export function buildGreenHopper() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.4, 0.3, 8), color: BLACK, y: 1.0 },
    { geo: B(2.5, 2.0, 7.4), color: GREEN, y: 2.45 },                      // body
    { geo: roofGeo(2.5, 0.28, 7.4), color: GREENDARK, y: 3.45 },          // round roof
  ];
  for (const z of [-2.4, -0.8, 0.8, 2.4]) {                              // side ribs
    parts.push({ geo: B(2.58, 1.9, 0.18), color: GREENDARK, y: 2.45, z });
  }
  for (const z of [-2.2, 0, 2.2]) {                                      // roof hatches
    parts.push({ geo: B(0.9, 0.16, 1.2), color: SILVER, y: 3.66, z });
    // bottom chutes (an upside-down taper)
    parts.push({ geo: taperBoxGeo(1.6, 1.5, 0.6, 0.6, 0.75), color: GREENDARK, y: 1.45, z, rx: Math.PI });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.7, 0.36);
  addBogie(group, wheels, -2.7, 0.36);
  return { group, wheels, length: 8, bogieSpacing: 5.4, topY: 3.8 };
}
