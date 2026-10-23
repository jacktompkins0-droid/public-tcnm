// brassshop.js — Bandera bakery train shop.
// One locomotive sits on a siding so you can look at it. Unlock it with keys
// earned from freight jobs. Stock is EMD F units, an MP15DC, and the
// February 1961 Tenshodo / United catalog.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { OffsetTrack, buildTrackMeshes } from './track.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { buildCoach, buildBoxcar, buildGondola, buildCaboose } from './stock.js';
import { taperBoxGeo, roofGeo, domeGeo, driverGeo } from './shapes.js';
import { buildBigBoy, buildBigBoyTender } from './stock2.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const BLACK = 0x232326;
const DARK = 0x3a3a3e;
const SILVER = 0xc9cdd4;

const wheelGeos = new Map();
function wheelGeo(r) {
  if (!wheelGeos.has(r)) {
    const g = new THREE.CylinderGeometry(r, r, 0.26, 10);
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

function addBogie(group, wheels, z, wheelR = 0.42, span = 0.85) {
  group.add(bodyMesh([{ geo: B(1.7, 0.32, span * 2 + 0.5), color: BLACK, y: wheelR + 0.22, z }]));
  for (const dz of [-span, span]) {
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

function pack(group, wheels, length, bogieSpacing, cabZ, smoke, topY) {
  return {
    group, wheels, length, bogieSpacing, topY,
    stack: new THREE.Vector3(0, topY, smoke),
    smokeType: smoke == null ? 'diesel' : 'steam',
    isLoco: true,
    cabPos: new THREE.Vector3(0, topY - 0.3, cabZ),
  };
}

// Bulldog-nose F unit. body = flanks, nose = cab + nose, stripe = band.
export function buildFUnit(p = {}) {
  const body = p.body ?? SILVER;
  const nose = p.nose ?? 0xc8102e;
  const stripe = p.stripe ?? 0xf2c12e;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.45, 12.4), color: DARK, y: 0.95 },
    { geo: B(2.55, 2.7, 8.6), color: body, y: 2.55, z: -1.5 },
    { geo: new THREE.SphereGeometry(1.22, 12, 8), color: nose, y: 2.45, z: 4.85, sx: 1.08, sy: 0.95, sz: 1.55 },
    { geo: B(2.2, 0.72, 1.35), color: nose, y: 1.52, z: 5.35 },
    { geo: B(1.7, 0.28, 0.55), color: 0x1d232b, y: 3.42, z: 6.05, rx: -0.5 },
    { geo: B(0.5, 0.24, 0.12), color: 0xfff6cc, y: 2.15, z: 6.45 },
    { geo: B(2.35, 0.14, 0.7), color: nose, y: 3.95, z: 2.35 },
    { geo: B(2.62, 0.28, 8.6), color: stripe, y: 1.55, z: -1.5 },
    { geo: roofGeo(2.5, 0.22, 8.2), color: nose, y: 4.0, z: -1.6 },
    { geo: B(0.08, 0.55, 0.9), color: 0x1d232b, x: 1.3, y: 3.15, z: 3.4 },
    { geo: B(0.08, 0.55, 0.9), color: 0x1d232b, x: -1.3, y: 3.15, z: 3.4 },
    { geo: B(1.5, 0.7, 2.4), color: BLACK, y: 0.55, z: 0.2 },
  ];
  for (const z of [-2.2, -4.0]) parts.push({ geo: C(0.38, 0.16, 10), color: DARK, y: 4.15, z });
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 3.6);
  addBogie(group, wheels, -3.8);
  const car = pack(group, wheels, 13, 7.4, 3.3, -2, 4.1);
  car.smokeType = 'diesel';
  return car;
}

// MP15DC — short end-cab switcher.
export function buildMP15(p = {}) {
  const body = p.body ?? 0x1a1a1e;
  const accent = p.accent ?? 0xf2c12e;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.45, 0.4, 9.2), color: body, y: 1.0 },
    { geo: B(2.5, 0.16, 9.3), color: accent, y: 0.82 },
    { geo: B(2.05, 1.7, 5.4), color: body, y: 2.05, z: -1.15 },
    { geo: roofGeo(2.05, 0.2, 5.2), color: DARK, y: 2.95, z: -1.15 },
    { geo: B(2.45, 2.15, 1.7), color: body, y: 2.25, z: 2.7 },
    { geo: B(2.5, 0.55, 1.15), color: 0x9fd8f0, y: 2.7, z: 2.7 },
    { geo: roofGeo(2.5, 0.22, 1.9), color: DARK, y: 3.4, z: 2.7 },
    { geo: B(1.7, 0.7, 1.1), color: accent, y: 1.7, z: 4.35 },
    { geo: B(0.55, 0.28, 0.16), color: 0xfff6cc, y: 1.7, z: 4.85 },
    { geo: C(0.18, 0.45, 8), color: BLACK, y: 3.3, z: 0.4 },
    { geo: B(1.4, 0.7, 2.2), color: BLACK, y: 0.5 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.05, 5.2), color: accent, x: s * 1.15, y: 1.85, z: -1.1 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.5, 0.4, 0.7);
  addBogie(group, wheels, -2.6, 0.4, 0.7);
  const car = pack(group, wheels, 10, 5.1, 2.7, 0.4, 3.3);
  car.smokeType = 'diesel';
  return car;
}

function hoodUnit(p, long) {
  const body = p.body ?? 0x1d3f8f;
  const accent = p.accent ?? 0xf2c12e;
  const len = long ? 15.2 : 13.2;
  const hood = long ? 9.2 : 7.4;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, len), color: body, y: 1.05 },
    { geo: B(2.55, 0.16, len + 0.05), color: accent, y: 0.84 },
    { geo: B(2.05, 1.85, hood), color: body, y: 2.15, z: long ? -1.6 : -1.3 },
    { geo: B(2.08, 0.28, hood), color: accent, y: 2.0, z: long ? -1.6 : -1.3 },
    { geo: roofGeo(2.05, 0.22, hood - 0.2), color: DARK, y: 3.15, z: long ? -1.6 : -1.3 },
    { geo: B(2.5, 2.25, 1.7), color: body, y: 2.35, z: long ? 4.3 : 3.6 },
    { geo: B(2.54, 0.6, 1.15), color: 0x9fd8f0, y: 2.85, z: long ? 4.3 : 3.6 },
    { geo: roofGeo(2.55, 0.22, 1.9), color: DARK, y: 3.55, z: long ? 4.3 : 3.6 },
    { geo: B(1.8, 1.1, 1.3), color: accent, y: 1.75, z: len / 2 - 0.7 },
    { geo: B(0.6, 0.28, 0.16), color: 0xfff6cc, y: 1.7, z: len / 2 - 0.15 },
    { geo: C(0.2, 0.55, 8), color: BLACK, y: 3.5, z: 0.6 },
    { geo: B(1.6, 0.75, 3.0), color: BLACK, y: 0.52 },
  ];
  group.add(bodyMesh(parts));
  addBogie(group, wheels, long ? 4.6 : 3.8, 0.42, long ? 1.05 : 0.8);
  addBogie(group, wheels, long ? -4.8 : -4.0, 0.42, long ? 1.05 : 0.8);
  const car = pack(group, wheels, len + 0.4, long ? 9.4 : 7.8, long ? 4.3 : 3.6, 0.6, 3.5);
  car.smokeType = 'diesel';
  return car;
}

export function buildTender(color = BLACK) {
  const group = new THREE.Group();
  const wheels = [];
  group.add(bodyMesh([
    { geo: B(2.4, 1.7, 6.2), color, y: 1.7 },
    { geo: B(2.15, 0.35, 4.4), color: 0x1a1a1e, y: 2.7 },
    { geo: B(2.5, 0.25, 6.4), color: DARK, y: 0.85 },
  ]));
  addBogie(group, wheels, 1.7, 0.38, 0.7);
  addBogie(group, wheels, -1.7, 0.38, 0.7);
  return { group, wheels, length: 7, bogieSpacing: 3.4, topY: 2.8 };
}

export function buildCoachSimple(color = 0x8a3a22) {
  const group = new THREE.Group();
  const wheels = [];
  group.add(bodyMesh([
    { geo: B(2.6, 2.3, 11), color, y: 2.2 },
    { geo: B(2.64, 0.55, 8.5), color: 0x9fd8f0, y: 2.5 },
    { geo: roofGeo(2.6, 0.28, 11.2), color: DARK, y: 3.45 },
  ]));
  addBogie(group, wheels, 3.4);
  addBogie(group, wheels, -3.4);
  return { group, wheels, length: 12, bogieSpacing: 6.8, topY: 3.6 };
}

// Steam. kind: 'steam' | 'tank' | 'shay' | 'mallet'
export function buildCatalogSteam(p = {}) {
  const boiler = p.boiler ?? BLACK;
  const cab = p.cab ?? 0x1e5631;
  const trim = p.trim ?? 0xb9982f;
  const kind = p.kind || 'steam';
  const mallet = kind === 'mallet';
  const tank = kind === 'tank';
  const shay = kind === 'shay';
  const L = mallet ? 13.5 : tank ? 8.2 : 11.2;
  const group = new THREE.Group();
  const wheels = [];
  const cabZ = mallet ? -4.6 : tank ? -2.3 : -3.5;
  const noseZ = mallet ? 5.05 : tank ? 3.15 : 4.05;
  const parts = [
    { geo: B(2.3, 0.32, L), color: BLACK, y: 0.95 },
    { geo: C(0.9, mallet ? 8.2 : tank ? 4.6 : 6.4, 12), color: boiler, y: 2.0, z: 0.6, rx: Math.PI / 2 },
    { geo: C(0.96, 0.32, 12), color: BLACK, y: 2.0, z: noseZ, rx: Math.PI / 2 },
    { geo: C(0.55, 0.08, 12), color: trim, y: 2.0, z: noseZ + 0.12, rx: Math.PI / 2 },
    { geo: C(0.28, 1.0, 8), color: BLACK, y: 3.25, z: noseZ - 0.15 },
    { geo: domeGeo(0.42), color: trim, y: 2.95, z: 1.2 },
    { geo: B(2.55, 2.45, 2.4), color: cab, y: 2.5, z: cabZ },
    { geo: B(1.7, 0.85, 0.08), color: 0x1d232b, y: 2.95, z: cabZ + 1.15 },
    { geo: B(0.08, 0.7, 1.3), color: 0x1d232b, x: 1.28, y: 2.85, z: cabZ },
    { geo: B(0.08, 0.7, 1.3), color: 0x1d232b, x: -1.28, y: 2.85, z: cabZ },
    { geo: roofGeo(2.85, 0.24, 2.85), color: BLACK, y: 3.78, z: cabZ - 0.05 },
    { geo: B(0.45, 0.4, 0.25), color: 0xfff6cc, y: 2.4, z: L / 2 - 0.3 },
    { geo: B(2.1, 0.45, 1.1), color: BLACK, y: 0.7, z: L / 2 - 0.8 },
  ];
  if (tank) {
    parts.push({ geo: B(0.55, 1.15, 3.2), color: boiler, x: 1.15, y: 1.7, z: 0.2 });
    parts.push({ geo: B(0.55, 1.15, 3.2), color: boiler, x: -1.15, y: 1.7, z: 0.2 });
  }
  if (shay) {
    parts.push({ geo: B(0.45, 1.5, 3.4), color: DARK, x: 1.25, y: 1.3, z: 0.2 });
    parts.push({ geo: C(0.18, 2.2, 8), color: trim, x: 1.35, y: 1.5, z: 1.5 });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.32, 1.3, 8), color: BLACK, x: s * 0.95, y: 1.0, z: 2.4, rx: Math.PI / 2 });
    if (mallet) parts.push({ geo: C(0.32, 1.3, 8), color: BLACK, x: s * 0.95, y: 1.0, z: -1.4, rx: Math.PI / 2 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, mallet ? 3.2 : 2.2, 0.48, 0.9);
  addBogie(group, wheels, mallet ? -2.2 : -2.4, 0.48, 0.9);
  if (mallet) addBogie(group, wheels, 0.4, 0.48, 0.7);
  const car = pack(group, wheels, L + 0.6, mallet ? 5.4 : 4.6, mallet ? -4.6 : -3.2, mallet ? 4.8 : 3.6, 3.6);
  car.smokeType = 'steam';
  return car;
}

const P = (id, name, desc, keys, color, make, cruise = 16) => ({ id, name, desc, keys, color, make, cruise });

const GOLD = 0xe8b923;
const GOLD_DEEP = 0xc4922a;
const GOLD_PALE = 0xfff3c4;

function castleHeadboard() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a160c';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#e8b923';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 492, 108);
  ctx.fillStyle = '#f6de8a';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOLD CASTLE', 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 0.58),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  mesh.position.set(0, 3.22, 4.82);
  return mesh;
}

function goldCoach() {
  const car = buildCoach(GOLD);
  car.group.add(bodyMesh([
    { geo: B(2.66, 0.16, 10.7), color: GOLD_PALE, y: 3.15 },
    { geo: B(0.08, 0.72, 0.55), color: 0x7a1e2a, x: 1.32, y: 2.15, z: 0 },
    { geo: B(0.1, 0.34, 0.28), color: GOLD, x: 1.36, y: 2.2, z: 0 },
  ]));
  return car;
}

function addDrivers(group, wheels, rods, zs, r) {
  for (const side of [-1, 1]) {
    for (const z of zs) {
      const w = new THREE.Mesh(driverGeo(r), wheelMat);
      w.position.set(side * 0.5, r, z);
      group.add(w);
      wheels.push({ mesh: w, r });
      const flange = new THREE.Mesh(wheelGeo(r * 1.12), wheelMat);
      flange.position.set(side * 0.32, r, z);
      flange.scale.x = 0.38;
      group.add(flange);
      wheels.push({ mesh: flange, r });
    }
    const z0 = zs[0];
    const z1 = zs[zs.length - 1];
    const rod = new THREE.Mesh(B(0.1, 0.14, Math.abs(z1 - z0) + 0.2), rodMat);
    const baseZ = (z0 + z1) / 2;
    rod.position.set(side * 0.72, r, baseZ);
    rod.castShadow = true;
    group.add(rod);
    rods.push({ mesh: rod, baseY: r, baseZ, phase: side > 0 ? 0 : Math.PI / 2, crank: r * 0.42 });
  }
}

function addAxle(group, wheels, z, r) {
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo(r), wheelMat);
    w.position.set(side * 0.45, r, z);
    group.add(w);
    wheels.push({ mesh: w, r });
    const flange = new THREE.Mesh(wheelGeo(r * 1.16), wheelMat);
    flange.position.set(side * 0.3, r, z);
    flange.scale.x = 0.38;
    group.add(flange);
    wheels.push({ mesh: flange, r });
  }
}

function steamCar(group, wheels, rods, length, bogieSpacing, cabZ, smokeZ, topY) {
  return {
    group, wheels, rods, length, bogieSpacing, topY,
    stack: new THREE.Vector3(0, topY, smokeZ),
    smokeType: 'steam', isLoco: true, isSteam: true,
    cabPos: new THREE.Vector3(0, 3.2, cabZ),
  };
}

// British castle shape: straight running board, splashers over three drivers,
// square firebox, copper chimney, buffers. Not an American cowcatcher engine.
function buildCastleLoco() {
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const drivers = [0.15, 1.5, 2.85];
  const parts = [
    { geo: B(2.15, 0.28, 10.4), color: BLACK, y: 0.95 },
    { geo: B(2.35, 0.1, 9.6), color: GOLD_DEEP, y: 1.48 },                 // straight running plate
    { geo: C(0.78, 4.3, 12), color: GOLD, y: 2.12, z: 1.55, rx: Math.PI / 2 },
    { geo: C(0.8, 0.1, 12), color: GOLD_PALE, y: 2.12, z: 0.4, rx: Math.PI / 2 },
    { geo: C(0.8, 0.1, 12), color: GOLD_PALE, y: 2.12, z: 2.2, rx: Math.PI / 2 },
    { geo: C(0.86, 1.15, 12), color: GOLD_DEEP, y: 2.12, z: 4.05, rx: Math.PI / 2 }, // smokebox
    { geo: C(0.78, 0.1, 12), color: 0x3a2a14, y: 2.12, z: 4.65, rx: Math.PI / 2 },
    { geo: C(0.18, 0.72, 8), color: GOLD_DEEP, y: 3.15, z: 3.7 },          // slim chimney
    { geo: C(0.32, 0.16, 8), color: 0xb87333, y: 3.52, z: 3.7 },           // copper cap
    { geo: C(0.36, 0.28, 8), color: GOLD_PALE, y: 2.95, z: 1.15 },
    { geo: domeGeo(0.36), color: GOLD_PALE, y: 3.09, z: 1.15 },            // brass bonnet
    { geo: B(1.9, 1.55, 1.7), color: GOLD_DEEP, y: 2.2, z: -1.15 },        // square Belpaire firebox
    { geo: B(2.3, 1.9, 2.05), color: GOLD_DEEP, y: 2.4, z: -3.15 },        // cab
    { geo: B(1.5, 0.5, 0.08), color: 0x9fd8f0, y: 2.85, z: -2.14 },
    { geo: roofGeo(2.45, 0.28, 2.25), color: BLACK, y: 3.4, z: -3.15 },
    { geo: B(0.1, 0.4, 0.1), color: BLACK, y: 2.9, z: 4.82 },             // headboard post
    { geo: B(0.42, 0.42, 0.22), color: 0xfff6cc, y: 2.35, z: 4.78 },       // lamp
    { geo: B(2.2, 0.55, 0.28), color: BLACK, y: 1.15, z: 5.35 },           // buffer beam
    { geo: C(0.18, 0.38, 8), color: SILVER, x: 0.72, y: 1.2, z: 5.6, rx: Math.PI / 2 },
    { geo: C(0.18, 0.38, 8), color: SILVER, x: -0.72, y: 1.2, z: 5.6, rx: Math.PI / 2 },
  ];
  for (const z of drivers) {
    parts.push({ geo: roofGeo(0.95, 0.42, 1.2), color: GOLD, x: 0.78, y: 1.52, z });
    parts.push({ geo: roofGeo(0.95, 0.42, 1.2), color: GOLD, x: -0.78, y: 1.52, z });
  }
  parts.push({ geo: B(0.08, 0.32, 0.7), color: 0x7a1e2a, x: 1.22, y: 1.85, z: 1.5 }); // nameplate
  parts.push({ geo: B(0.08, 0.32, 0.7), color: 0x7a1e2a, x: -1.22, y: 1.85, z: 1.5 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.03, 6.2, 6), color: GOLD_PALE, x: s * 0.95, y: 2.7, z: 1.2, rx: Math.PI / 2 });
    parts.push({ geo: C(0.32, 1.15, 8), color: BLACK, x: s * 0.7, y: 0.95, z: 3.5, rx: Math.PI / 2 });
    parts.push({ geo: B(0.06, 0.42, 1.05), color: 0x9fd8f0, x: s * 1.16, y: 2.75, z: -3.15 });
  }
  group.add(bodyMesh(parts));
  group.add(castleHeadboard());
  addDrivers(group, wheels, rods, drivers, 0.68);
  addAxle(group, wheels, 4.35, 0.3);
  addAxle(group, wheels, 5.05, 0.3);
  return steamCar(group, wheels, rods, 11.2, 6.4, -3.15, 3.7, 3.7);
}

function buildCastleTender() {
  const group = new THREE.Group();
  const wheels = [];
  group.add(bodyMesh([
    { geo: B(2.3, 0.28, 6.6), color: BLACK, y: 0.95 },
    { geo: B(2.35, 1.7, 6.3), color: GOLD, y: 1.9 },
    { geo: taperBoxGeo(2.35, 6.3, 2.55, 6.4, 0.55), color: GOLD_DEEP, y: 3.0 },
    { geo: B(2.4, 0.12, 6.32), color: GOLD_PALE, y: 2.35 },
    { geo: taperBoxGeo(2.0, 3.2, 1.1, 1.8, 0.6), color: 0x1c1c1e, y: 3.25, z: 0.7 },
  ]));
  addBogie(group, wheels, 1.8, 0.36, 0.7);
  addBogie(group, wheels, -1.8, 0.36, 0.7);
  return { group, wheels, length: 7.1, bogieSpacing: 3.6, topY: 3.3 };
}

// Gold school express. Castle outline, not a repainted American steamer.
export function buildGoldCastleConsist() {
  return [buildCastleLoco(), buildCastleTender(), goldCoach(), goldCoach(), goldCoach(), goldCoach()];
}

// American passenger steamer with a fat bakery chimney. Wheels show.
function buildOvenLoco() {
  const RUST = 0xc45a32;
  const CREAM = 0xf3e2c4;
  const group = new THREE.Group();
  const wheels = [];
  const rods = [];
  const drivers = [-0.35, 1.05, 2.45];
  const parts = [
    { geo: B(2.3, 0.32, 11.2), color: BLACK, y: 0.98 },
    { geo: C(0.92, 6.0, 12), color: RUST, y: 2.15, z: 0.9, rx: Math.PI / 2 },
    { geo: C(0.94, 0.1, 12), color: CREAM, y: 2.15, z: 0.2, rx: Math.PI / 2 },
    { geo: C(0.94, 0.1, 12), color: CREAM, y: 2.15, z: 2.0, rx: Math.PI / 2 },
    { geo: C(0.98, 1.15, 12), color: 0x3c3c40, y: 2.15, z: 4.15, rx: Math.PI / 2 },
    { geo: C(0.22, 0.55, 8), color: BLACK, y: 3.35, z: 4.05 },
    { geo: new THREE.CylinderGeometry(0.62, 0.26, 0.7, 10), color: RUST, y: 3.9, z: 4.05 }, // oven flue
    { geo: C(0.66, 0.12, 10), color: CREAM, y: 4.26, z: 4.05 },
    { geo: C(0.42, 0.28, 8), color: GOLD, y: 3.15, z: 1.7 },
    { geo: domeGeo(0.42), color: GOLD, y: 3.29, z: 1.7 },
    { geo: B(2.45, 2.15, 2.2), color: CREAM, y: 2.5, z: -3.15 },
    { geo: B(1.55, 0.5, 0.08), color: 0x1a242e, y: 2.95, z: -2.06 },
    { geo: roofGeo(2.6, 0.26, 2.4), color: BLACK, y: 3.62, z: -3.15 },
    { geo: B(0.48, 0.48, 0.2), color: 0xfff6cc, y: 2.7, z: 4.8 },
    { geo: taperBoxGeo(2.2, 0.7, 1.05, 0.28, 1.15), color: BLACK, y: 0.68, z: 5.15, rx: 0.85 },
    { geo: B(0.14, 0.5, 0.14), color: GOLD, y: 3.4, z: 0.6 },
  ];
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.42, 0.08, 5.6), color: BLACK, x: s * 1.22, y: 1.72, z: 0.8 });
    parts.push({ geo: C(0.32, 1.3, 8), color: BLACK, x: s * 0.65, y: 1.0, z: 3.3, rx: Math.PI / 2 });
    parts.push({ geo: B(0.06, 0.46, 1.1), color: 0x1a242e, x: s * 1.24, y: 2.9, z: -3.15 });
  }
  group.add(bodyMesh(parts));
  addDrivers(group, wheels, rods, drivers, 0.66);
  addAxle(group, wheels, 4.35, 0.3);
  addAxle(group, wheels, 5.05, 0.3);
  addAxle(group, wheels, -4.15, 0.32);
  return steamCar(group, wheels, rods, 11.6, 7.2, -3.15, 4.05, 4.4);
}

// Tall covered hopper — the flour-car shape. Peaked roof, hatches, dump bays.
export function buildFlourHopper(i = 0) {
  const body = i % 2 ? 0xf7f1e4 : 0xe7d3a4;
  const rib = 0xc45a32;
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.35, 0.3, 8.2), color: BLACK, y: 0.95 },
    { geo: B(2.5, 2.15, 7.5), color: body, y: 2.35 },
    { geo: B(2.55, 0.28, 7.52), color: rib, y: 1.55 },
    { geo: roofGeo(2.52, 0.5, 7.6), color: 0xd8c49a, y: 3.5 },
    { geo: C(0.32, 0.16, 10), color: rib, y: 3.95, z: 2.1 },
    { geo: C(0.32, 0.16, 10), color: rib, y: 3.95, z: 0 },
    { geo: C(0.32, 0.16, 10), color: rib, y: 3.95, z: -2.1 },
    { geo: taperBoxGeo(2.0, 1.55, 1.25, 1.05, 0.55), color: 0xb08968, y: 1.0, z: 1.55 },
    { geo: taperBoxGeo(2.0, 1.55, 1.25, 1.05, 0.55), color: 0xb08968, y: 1.0, z: -1.55 },
  ];
  for (let k = -3; k <= 3; k++) {
    parts.push({ geo: B(0.1, 2.05, 0.14), color: rib, x: 1.28, y: 2.35, z: k * 1.05 });
    parts.push({ geo: B(0.1, 2.05, 0.14), color: rib, x: -1.28, y: 2.35, z: k * 1.05 });
  }
  group.add(bodyMesh(parts));
  addBogie(group, wheels, 2.6, 0.36, 0.7);
  addBogie(group, wheels, -2.6, 0.36, 0.7);
  return { group, wheels, length: 8.6, bogieSpacing: 5.2, topY: 4.0 };
}

export function buildBakeryBigBoy() {
  return [
    buildBigBoy(),
    buildBigBoyTender(),
    buildFlourHopper(0),
    buildGondola(),
    buildBoxcar(0x7a3b2e),
    buildCaboose(),
  ];
}

export function buildFlourLocal() {
  return [
    buildMP15({ body: 0xf3e2c4, accent: 0xc45a32 }),
    buildFlourHopper(0),
    buildFlourHopper(1),
    buildFlourHopper(0),
    buildCaboose(),
  ];
}

function buildOvenTender() {
  const group = new THREE.Group();
  const wheels = [];
  group.add(bodyMesh([
    { geo: B(2.35, 0.28, 6.5), color: BLACK, y: 0.95 },
    { geo: B(2.4, 1.55, 6.2), color: 0xc45a32, y: 1.85 },
    { geo: taperBoxGeo(2.4, 6.2, 2.6, 6.3, 0.5), color: 0xf3e2c4, y: 2.85 },
    { geo: B(2.44, 0.12, 6.22), color: GOLD, y: 2.2 },
    { geo: taperBoxGeo(2.0, 3.0, 1.05, 1.6, 0.55), color: 0x1c1c1e, y: 3.15, z: 0.6 },
  ]));
  addBogie(group, wheels, 1.8, 0.36, 0.7);
  addBogie(group, wheels, -1.8, 0.36, 0.7);
  return { group, wheels, length: 7, bogieSpacing: 3.6, topY: 3.2 };
}

export function buildOvenExpress() {
  return [buildOvenLoco(), buildOvenTender(), buildCoach(0xf3e2c4), buildCoach(0xe8c07a), buildCoach(0xc45a32)];
}

export function buildBunLocal() {
  const group = new THREE.Group();
  const wheels = [];
  group.add(bodyMesh([
    { geo: B(2.3, 0.35, 8.4), color: 0xf3e2c4, y: 0.95 },
    { geo: B(2.15, 1.45, 3.6), color: 0xe8c07a, y: 1.9, z: -0.2 },
    { geo: new THREE.SphereGeometry(1.15, 12, 8), color: 0xf6d48a, y: 2.15, z: 2.55, sx: 1.15, sy: 1.02, sz: 1.4 },
    { geo: B(2.2, 2.15, 2.05), color: 0xc45a32, y: 2.35, z: -2.55 },
    { geo: B(1.45, 0.75, 0.08), color: 0x1d232b, y: 2.75, z: -1.55 },
    { geo: roofGeo(2.45, 0.22, 2.45), color: 0x5a2e1a, y: 3.5, z: -2.55 },
    { geo: B(0.42, 0.22, 0.12), color: 0xfff6cc, y: 2.15, z: 3.85 },
  ]));
  addBogie(group, wheels, 1.5, 0.36, 0.6);
  addBogie(group, wheels, -1.7, 0.36, 0.6);
  const loco = pack(group, wheels, 9.2, 3.2, -2.55, 2.2, 3.6);
  loco.smokeType = 'steam';
  return [loco, buildCoach(0xf6d48a), buildCoach(0xe8c07a)];
}

const GOLD_CASTLE = {
  id: 'castleline',
  name: 'Gold Castle Express',
  desc: 'Bakery Week gold prize. Castle shape: straight sides and a copper chimney.',
  keys: 0,
  color: '#e8b923',
  make: buildGoldCastleConsist,
  cruise: 22,
  eventOnly: true,
};

const BAKERY_BIGBOY = {
  id: 'bakebigboy',
  name: 'Big Boy',
  desc: 'Bakery Week prize. The huge one. Two engines under one long boiler.',
  keys: 0,
  color: '#5a5a60',
  make: buildBakeryBigBoy,
  cruise: 15,
  eventOnly: true,
};

const FLOUR_LOCAL = {
  id: 'flourlocal',
  name: 'Flour Local',
  desc: 'Bakery Week prize. Short switcher and tall flour hoppers.',
  keys: 0,
  color: '#f3e2c4',
  make: buildFlourLocal,
  cruise: 16,
  eventOnly: true,
};

const OVEN_EXPRESS = {
  id: 'ovenx',
  name: 'Oven Express',
  desc: 'Bakery Week prize. Steamer with a fat oven chimney.',
  keys: 0,
  color: '#c45a32',
  make: buildOvenExpress,
  cruise: 18,
  eventOnly: true,
};

const BUN_LOCAL = {
  id: 'bunlocal',
  name: 'Bun Local',
  desc: 'Bakery Week prize. Round bun nose and a little brown cab.',
  keys: 0,
  color: '#e8b45a',
  make: buildBunLocal,
  cruise: 16,
  eventOnly: true,
};

const F = (body, nose, stripe) => () => [buildFUnit({ body, nose, stripe }), buildCoachSimple(nose)];
const GP = (body, accent, long) => () => [hoodUnit({ body, accent }, long)];
const ST = (boiler, cab, trim, kind) => () => {
  const loco = buildCatalogSteam({ boiler, cab, trim, kind });
  if (kind === 'tank') return [loco];
  return [loco, buildTender(boiler)];
};

export const BRASS_CATALOG = [
  GOLD_CASTLE,
  BAKERY_BIGBOY,
  FLOUR_LOCAL,
  OVEN_EXPRESS,
  BUN_LOCAL,
  P('emd-f3', 'EMD F3', 'Bulldog nose F unit · Santa Fe red', 6, '#c8102e', F(0xc9cdd4, 0xc8102e, 0xf2c12e), 26),
  P('emd-f7', 'EMD F7', 'Bulldog nose F unit · Great Northern', 6, '#1b4d2e', F(0x1b4d2e, 0xf2c12e, 0xf4f4f6), 26),
  P('emd-f9', 'EMD F9', 'Tenshodo F-9 · green and gold', 6, '#d4af37', F(0x1e5631, 0xd4af37, 0xf4e6b0), 26),
  P('emd-fp7', 'EMD FP7', 'Passenger F unit · silver flanks', 7, '#d8dce2', F(0xd8dce2, 0xb22234, 0xb22234), 28),
  P('mp15dc', 'EMD MP15DC', 'End-cab yard switcher', 4, '#f2c12e', () => [buildMP15()], 14),
  P('emd-gp20', 'EMD GP-20', 'Tenshodo hood unit', 5, '#1d3f8f', GP(0x1d3f8f, 0xf2c12e, false), 22),
  P('emd-sd24', 'EMD SD-24', 'Tenshodo six-axle hood', 6, '#222226', GP(0x222226, 0xf2c12e, true), 22),
  P('baldwin-060t', 'Baldwin 0-6-0T', 'Tenshodo saddle-tank kit', 3, '#5a4632', ST(0x3a322c, 0x2a241c, 0xb9982f, 'tank'), 12),
  P('usra-080', 'USRA 0-8-0', 'Tenshodo switcher', 5, '#2a2a2e', ST(0x1a1a1e, 0x1a1a1e, 0xb9982f, 'steam'), 14),
  P('gn-o8', 'GN O-8 2-8-2', 'Tenshodo Glacier green', 7, '#1b4d2e', ST(0x1a1a1e, 0x1b4d2e, 0xf2c12e, 'steam'), 18),
  P('cnw-442', 'C&NW 4-4-2', 'Tenshodo Atlantic', 6, '#f2c12e', ST(0x1a1a1e, 0xf2c12e, 0x1b4d2e, 'steam'), 20),
  P('atsf-464', 'Santa Fe 4-6-4', 'Tenshodo Hudson', 8, '#c8102e', ST(0x1a1a1e, 0xc8102e, 0xf2c12e, 'steam'), 22),
  P('nyc-482', 'NYC 4-8-2', 'Tenshodo Mohawk', 8, '#6a6a72', ST(0x2a2a2e, 0x3a3a40, 0xc9cdd4, 'steam'), 22),
  P('gn-s1', 'GN S-1 4-8-4', 'Tenshodo Northern', 9, '#f37021', ST(0x1b4d2e, 0xf37021, 0xf4f4f6, 'steam'), 24),
  P('shay-b2', 'B-2 Shay', 'United geared logger', 6, '#6e5236', ST(0x4a3828, 0x6e5236, 0xb9982f, 'shay'), 12),
  P('shay-902', '90-2 Shay', 'United three-truck Shay', 6, '#3a2a1c', ST(0x2a2018, 0x5a4030, 0xd4af37, 'shay'), 12),
  P('up-060', 'UP 0-6-0', 'United switcher', 4, '#3a3a3e', ST(0x1a1a1e, 0x2a2a2e, 0xf2c12e, 'steam'), 14),
  P('cs-260', 'C&S 2-6-0', 'United narrow-gauge Mogul', 5, '#8a3a22', ST(0x2a2a2e, 0x8a3a22, 0xb9982f, 'steam'), 14),
  P('prairie-king', 'Prairie King 2-6-2', 'United Prairie', 5, '#1e5631', ST(0x1a1a1e, 0x1e5631, 0xb9982f, 'steam'), 16),
  P('sierra-2662', 'Sierra 2-6-6-2', 'United articulated', 10, '#6a3030', ST(0x3a2420, 0x6a3030, 0xb9982f, 'mallet'), 16),
  P('nw-a', 'N&W A 2-6-6-4', 'United articulated', 12, '#1a1a1e', ST(0x111114, 0x1a1a1e, 0xf2c12e, 'mallet'), 22),
  P('mapa-280', 'Ma & Pa 2-8-0', 'United Consolidation', 6, '#2a4a28', ST(0x1a1a1e, 0x2a4a28, 0xf2c12e, 'steam'), 16),
  P('atsf-280', 'Santa Fe 2-8-0', 'United Consolidation', 6, '#c8102e', ST(0x1a1a1e, 0xc8102e, 0xf4f4f6, 'steam'), 16),
  P('nkp-284', 'NKP 2-8-4', 'United Berkshire', 8, '#f2c12e', ST(0x1a1a1e, 0xf2c12e, 0x1a1a1e, 'steam'), 22),
  P('atsf-284', 'Santa Fe 2-8-4', 'United Berkshire', 8, '#9a1c28', ST(0x1a1a1e, 0x9a1c28, 0xf2c12e, 'steam'), 22),
  P('drgw-2882', 'D&RGW 2-8-8-2', 'United articulated', 12, '#2a2a2e', ST(0x1a1a1e, 0x3a3a40, 0xb9982f, 'mallet'), 16),
  P('vt-440', 'V&T 4-4-0', 'United American', 5, '#d4af37', ST(0x8a1c1c, 0xd4af37, 0x1a1a1e, 'steam'), 16),
  P('vt-460', 'V&T 4-6-0', 'United ten-wheeler', 6, '#c9a23f', ST(0x6a1818, 0xc9a23f, 0xf4f4f6, 'steam'), 18),
  P('prr-k4', 'PRR K4 4-6-2', 'United Pacific', 8, '#3a2a1c', ST(0x1a1a1e, 0x3a2a1c, 0xb9982f, 'steam'), 22),
  P('sr-ps4', 'SR Ps-4 4-6-2', 'United green and gold', 8, '#1e5631', ST(0x1e5631, 0x1e5631, 0xd4af37, 'steam'), 24),
];

export function buildBrassShop(scene, table, bandera) {
  const s0 = bandera.s - 280;
  const sidetrack = new OffsetTrack(table, s0, bandera.s - 50, 24);
  scene.add(buildTrackMeshes(sidetrack, { closed: false }));

  const _pos = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  table.posAt(bandera.s - 150, _pos);
  table.tanAt(bandera.s - 150, _tan);
  const rl = Math.hypot(_tan.z, _tan.x) || 1;
  const rx = _tan.z / rl;
  const rz = -_tan.x / rl;
  const bx = _pos.x + rx * 34;
  const bz = _pos.z + rz * 34;
  const by = heightAt(bx, bz);

  const shop = new THREE.Mesh(mergeParts([
    { geo: B(10, 4.2, 7), color: 0xf3e2c4, y: 2.1 },
    { geo: B(10.4, 0.35, 2.2), color: 0xe07a4a, y: 3.3, z: 3.5 },
    { geo: B(10.6, 0.2, 7.4), color: 0xc45a32, y: 4.3 },
    { geo: B(1.4, 1.8, 0.2), color: 0x6a4030, y: 0.9, z: 3.52 },
    { geo: B(1.6, 1.2, 0.15), color: 0x9fd8f0, x: -2.6, y: 2.4, z: 3.52 },
    { geo: B(1.6, 1.2, 0.15), color: 0x9fd8f0, x: 2.6, y: 2.4, z: 3.52 },
    { geo: B(1.2, 0.5, 0.8), color: 0xe8c07a, x: -3.2, y: 0.7, z: 2.2 },
    { geo: B(1.2, 0.5, 0.8), color: 0xf4f4f6, x: -1.6, y: 0.7, z: 2.2 },
    { geo: C(0.7, 0.35, 10), color: 0xd4a056, x: 3.2, y: 0.9, z: 2.0 },
    { geo: C(0.28, 1.6, 8), color: 0x8a5a40, x: 3.6, y: 5.0 },
  ]), PART_MAT);
  shop.position.set(bx, by, bz);
  shop.rotation.y = Math.atan2(_tan.x, _tan.z);
  shop.castShadow = true;
  scene.add(shop);
  addWalkable(bx, bz, shop.rotation.y, 8, 6, by + 0.15);
  addBlocker(bx, bz, shop.rotation.y, 4.6, 3.2, by + 4.5);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(bx + rx * 0, by + 5.3, bz);
  sign.rotation.y = Math.atan2(rx, rz);
  scene.add(sign);

  const shown = [];
  let currentId = BRASS_CATALOG[0].id;

  function paintSign(item, owned) {
    ctx.fillStyle = '#3a2418';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#e8c07a';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#fff6e4';
    ctx.font = 'bold 36px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.name, 256, 52);
    ctx.font = '24px Georgia, serif';
    ctx.fillStyle = owned ? '#b6e7a0' : '#f2c12e';
    ctx.fillText(owned ? 'Unlocked — spawn it at a station' : (item.eventOnly ? 'Bakery Week prize' : `${item.keys} keys`), 256, 96);
    tex.needsUpdate = true;
  }

  function place(track, sCenter, car) {
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    track.posAt(sCenter + car.bogieSpacing / 2, a);
    track.posAt(sCenter - car.bogieSpacing / 2, b);
    car.group.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    const dir = a.clone().sub(b).normalize();
    car.group.rotation.order = 'YXZ';
    car.group.rotation.y = Math.atan2(dir.x, dir.z);
    car.group.rotation.x = -Math.asin(Math.max(-1, Math.min(1, dir.y)));
    scene.add(car.group);
    shown.push(car.group);
  }

  function show(id, owned) {
    const item = BRASS_CATALOG.find((t) => t.id === id) || BRASS_CATALOG[0];
    currentId = item.id;
    for (const g of shown) scene.remove(g);
    shown.length = 0;
    const cars = item.make();
    // loco, plus the tender when there is one, so steam doesn't look chopped
    const viewCount = { castleline: 4, bakebigboy: 2, flourlocal: 3, ovenx: 3 }[item.id];
    const view = viewCount
      ? cars.slice(0, viewCount)
      : (cars[1] && cars[1].length < 9 ? cars.slice(0, 2) : [cars[0]]);
    let s = 36;
    for (const car of view) {
      place(sidetrack, s + car.length / 2, car);
      s += car.length + 1.4;
    }
    paintSign(item, !!owned);
    return item;
  }

  show(currentId, false);

  return {
    x: bx,
    z: bz,
    show,
    get currentId() { return currentId; },
  };
}
