// bigairports.js — the four BIG public airports, one in each big city
// (Houston, Austin, San Antonio, Telluride). Unlike the little private fields
// in airports.js, these are served by NPC airliners that fly between the hubs on
// their own. You can't pilot the airliners, but you can ride along as a
// passenger. Each hub: a long runway, a parallel taxiway, a big apron, a glassy
// terminal with a row of gates + jet bridges, a tall control tower, a windsock,
// and a big city sign. main.js owns the airliner flight loop; this file builds
// the ground, the terminals, and the airliner models. Convention (same as
// airports.js): airport & plane forward = +Z, oriented by yaw; one merged mesh
// per static object.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { roofGeo, taperBoxGeo } from './shapes.js';
import { attachPlaneLights, addRunwayLights, addTowerBeacon } from './aviationlights.js';

// --- shared palette ----------------------------------------------------------
const ASPHALT = 0x2f3037;
const CONCRETE = 0x93969c;
const CONCRETE2 = 0x82858c;
const WHITE = 0xe8e8e2;
const YELLOW = 0xd9b13b;
const STEEL = 0x70727a;
const DARK = 0x2c2c30;
const CREAM = 0xf0e6c8;
const GLASS = 0x9fd8f0;
const SILVER = 0xd2d4d8;
const WHEEL = 0x1a1a1d;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);

// rotate a local (lx, lz) offset by yaw -> world coords (matches mesh ry = yaw)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// striped windsock cone, base at origin, tapering away along +Z (shared geo)
let _sockGeo = null;
function sockGeo() {
  if (_sockGeo) return _sockGeo;
  _sockGeo = mergeParts([
    { geo: C(0.32, 0.12, 8), color: DARK, rx: Math.PI / 2, z: 0.06 },
    { geo: new THREE.CylinderGeometry(0.22, 0.3, 0.6, 8), color: 0xf07818, rx: Math.PI / 2, z: 0.36 },
    { geo: new THREE.CylinderGeometry(0.145, 0.22, 0.55, 8), color: 0xf2efe6, rx: Math.PI / 2, z: 0.935 },
    { geo: new THREE.CylinderGeometry(0.06, 0.145, 0.55, 8), color: 0xf07818, rx: Math.PI / 2, z: 1.485 },
  ]);
  return _sockGeo;
}

// --- fictional airline liveries ----------------------------------------------
const LIVERIES = [
  { id: 'tcnm',     name: 'TCNM Airways',  body: 0xf2efe6, belly: 0xc9ccd2, cheat: 0x1f4d7a, tail: 0x1f4d7a, label: 'TCNM', emblem: '✈', fg: '#f0e6c8' },
  { id: 'jack',     name: 'Jack Air',      body: 0xf6f7f9, belly: 0xd0d3d8, cheat: 0xd93b2f, tail: 0xd93b2f, label: 'JACK', emblem: '★', fg: '#ffffff' },
  { id: 'lonestar', name: 'Lone Star Air', body: 0xf6f7f9, belly: 0xb8c0cc, cheat: 0x14315e, tail: 0x14315e, label: '',     emblem: '★', fg: '#ffffff' },
  { id: 'sunliner', name: 'Sunliner',      body: 0xf8f5ee, belly: 0xd8d2c4, cheat: 0xf2932e, tail: 0xf2932e, label: 'SUN',  emblem: '☀', fg: '#3a2a12' },
  { id: 'silver',   name: 'Silver Arrow',  body: 0xc8ccd2, belly: 0x9aa0a8, cheat: 0xc0202e, tail: 0xb3b7bd, label: 'SA',   emblem: '➤', fg: '#c0202e' },
  { id: 'bluebird', name: 'Bluebird Air',  body: 0xf0f6fc, belly: 0xb8c8dc, cheat: 0x1f78d1, tail: 0x1f78d1, label: 'BB',   emblem: '🐦', fg: '#ffffff' },
  { id: 'cactus',   name: 'Cactus Jet',    body: 0xf6f7f0, belly: 0xc8d0b8, cheat: 0x2e7d46, tail: 0x2e7d46, label: 'CACT', emblem: '🌵', fg: '#ffffff' },
  { id: 'mesa',     name: 'Mesa Wings',    body: 0xfaf6f0, belly: 0xd8c8b0, cheat: 0xb9682f, tail: 0x8a4a20, label: 'MESA', emblem: '⛰', fg: '#ffffff' },
  { id: 'gulf',     name: 'Gulf Streamer', body: 0xf0faf8, belly: 0xb0d0cc, cheat: 0x20a090, tail: 0x167868, label: 'GULF', emblem: '🌊', fg: '#ffffff' },
  { id: 'rio',      name: 'Rio Grande Air',body: 0xf8f4f0, belly: 0xd8c8c0, cheat: 0xc0392b, tail: 0xf2b211, label: 'RIO',  emblem: '◆', fg: '#1a1a1e' },
  { id: 'peak',     name: 'Peak Express',  body: 0xeef2f6, belly: 0xb8c0cc, cheat: 0x5b7a9a, tail: 0x3a5a7a, label: 'PEAK', emblem: '▲', fg: '#ffffff' },
  { id: 'prairie',  name: 'Prairie Air',   body: 0xf8f6e8, belly: 0xd4c890, cheat: 0xd4a017, tail: 0x8a7020, label: 'PR',   emblem: '🌾', fg: '#ffffff' },
  // extra public airline liveries
  { id: 'candy',    name: 'Candy Air',     body: 0xfff0f5, belly: 0xf0c8d8, cheat: 0xff6fb5, tail: 0xff6fb5, label: 'CANDY', emblem: '🍭', fg: '#ffffff' },
  { id: 'thunder',  name: 'Thunder Air',   body: 0xf4f6f9, belly: 0xb8bcc4, cheat: 0x7b2cbf, tail: 0x4a0080, label: 'THUN', emblem: '⚡', fg: '#ffd92e' },
  { id: 'coral',    name: 'Coral Coast',   body: 0xfff8f4, belly: 0xf0d0c0, cheat: 0xff7a59, tail: 0xe85a3a, label: 'CORAL', emblem: '🐚', fg: '#ffffff' },
  { id: 'aurora',   name: 'Aurora Wings',  body: 0xf0f8ff, belly: 0xb8d8e8, cheat: 0x3de0ff, tail: 0x1a8aaa, label: 'AUR',  emblem: '✦', fg: '#ffffff' },
  { id: 'maple',    name: 'Maple Link',    body: 0xfff6f0, belly: 0xe0c8b0, cheat: 0xc0392b, tail: 0x8b2500, label: 'MAPLE', emblem: '🍁', fg: '#ffffff' },
  { id: 'orchid',   name: 'Orchid Air',    body: 0xfaf0ff, belly: 0xd8c0e8, cheat: 0x9b59b6, tail: 0x6c3483, label: 'ORCH', emblem: '🌸', fg: '#ffffff' },
];

const WINDOW = 0x20242b;

// tail-fin logo, one shared material per livery
const _tailMats = {};
function tailMat(liv) {
  if (_tailMats[liv.id]) return _tailMats[liv.id];
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#' + liv.tail.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = liv.fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '64px Arial, sans-serif';
  ctx.fillText(liv.emblem, 64, liv.label ? 52 : 64);
  if (liv.label) { ctx.font = 'bold 30px Arial, sans-serif'; ctx.fillText(liv.label, 64, 100); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _tailMats[liv.id] = new THREE.MeshLambertMaterial({ map: tex });
  return _tailMats[liv.id];
}

// --- public airliner fleet (several body types, shared airline liveries) -----
// All: +Z = nose, origin at ground under wheels. Rideable NPC planes only.

function addTailLogos(group, liv, y, z, w = 2.5, h = 2.1) {
  for (const s of [-1, 1]) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tailMat(liv));
    logo.position.set(s * 0.24, y, z);
    logo.rotation.y = s * Math.PI / 2;
    group.add(logo);
  }
}

// twin-engine narrow-body, ~25m long, ~24m span
function buildAirliner(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const parts = [
    { geo: C(1.5, 19, 16), color: BODY, y: 2.85, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.5, 2.8, 16), color: BODY, y: 2.85, z: 10.9, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.5, 4.4, 16), color: BODY, y: 3.25, z: -11.4, rx: -Math.PI / 2 },
    { geo: B(2.5, 0.9, 17.4), color: BELLY, y: 1.75 },
    { geo: B(3.08, 0.62, 16.4), color: CHEAT, y: 2.58 },
    { geo: B(3.04, 0.36, 15.0), color: WINDOW, y: 3.06 },
    { geo: B(2.3, 0.7, 1.5), color: 0x14161a, y: 3.35, z: 8.7 },
    { geo: B(2.45, 0.5, 0.7), color: 0x0e0f12, y: 3.0, z: 9.7, rx: -0.5 },
    { geo: B(11.6, 0.6, 5.0), color: BODY, x: 6.9, y: 2.0, z: -0.8, ry: 0.34 },
    { geo: B(11.6, 0.6, 5.0), color: BODY, x: -6.9, y: 2.0, z: -0.8, ry: -0.34 },
    { geo: B(0.5, 1.7, 1.7), color: TAIL, x: 12.4, y: 2.7, z: -2.7 },
    { geo: B(0.5, 1.7, 1.7), color: TAIL, x: -12.4, y: 2.7, z: -2.7 },
    { geo: B(0.5, 1.1, 2.4), color: BODY, x: 5.7, y: 2.0, z: 0.5 },
    { geo: B(0.5, 1.1, 2.4), color: BODY, x: -5.7, y: 2.0, z: 0.5 },
    { geo: C(1.08, 4.6, 14), color: 0xe2e6ea, x: 5.7, y: 1.3, z: 0.9, rx: Math.PI / 2 },
    { geo: C(1.08, 4.6, 14), color: 0xe2e6ea, x: -5.7, y: 1.3, z: 0.9, rx: Math.PI / 2 },
    { geo: C(1.1, 0.5, 14), color: 0x14161a, x: 5.7, y: 1.3, z: 3.25, rx: Math.PI / 2 },
    { geo: C(1.1, 0.5, 14), color: 0x14161a, x: -5.7, y: 1.3, z: 3.25, rx: Math.PI / 2 },
    { geo: C(0.86, 0.12, 12), color: 0x34383e, x: 5.7, y: 1.3, z: 3.42, rx: Math.PI / 2 },
    { geo: C(0.86, 0.12, 12), color: 0x34383e, x: -5.7, y: 1.3, z: 3.42, rx: Math.PI / 2 },
    { geo: C(0.92, 0.5, 12), color: 0x26282d, x: 5.7, y: 1.3, z: -1.4, rx: Math.PI / 2 },
    { geo: C(0.92, 0.5, 12), color: 0x26282d, x: -5.7, y: 1.3, z: -1.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.4, 4.0, 0.3, 1.8, 5.4, -1.5), color: TAIL, y: 6.7, z: -9.6 },
    { geo: B(8.2, 0.46, 2.4), color: BODY, y: 4.8, z: -10.4 },
    { geo: B(1.0, 0.5, 2.0), color: TAIL, x: 3.9, y: 4.8, z: -10.4 },
    { geo: B(1.0, 0.5, 2.0), color: TAIL, x: -3.9, y: 4.8, z: -10.4 },
    { geo: B(0.2, 1.7, 0.24), color: DARK, y: 0.85, z: 7.0 },
    { geo: C(0.42, 0.3, 12), color: WHEEL, x: 0.26, y: 0.42, z: 7.0, rz: Math.PI / 2 },
    { geo: C(0.42, 0.3, 12), color: WHEEL, x: -0.26, y: 0.42, z: 7.0, rz: Math.PI / 2 },
    { geo: B(0.24, 1.55, 0.28), color: DARK, x: 2.3, y: 0.8, z: -1.1 },
    { geo: B(0.24, 1.55, 0.28), color: DARK, x: -2.3, y: 0.8, z: -1.1 },
    { geo: C(0.48, 0.36, 12), color: WHEEL, x: 2.3, y: 0.48, z: -0.7, rz: Math.PI / 2 },
    { geo: C(0.48, 0.36, 12), color: WHEEL, x: 2.3, y: 0.48, z: -1.5, rz: Math.PI / 2 },
    { geo: C(0.48, 0.36, 12), color: WHEEL, x: -2.3, y: 0.48, z: -0.7, rz: Math.PI / 2 },
    { geo: C(0.48, 0.36, 12), color: WHEEL, x: -2.3, y: 0.48, z: -1.5, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 7.15, -10.0);
  return group;
}

// fat 4-engine widebody (long-haul)
function buildWidebody(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const eng = (x, z) => [
    { geo: B(0.55, 1.2, 2.6), color: BODY, x, y: 2.15, z: z + 0.2 },
    { geo: C(1.2, 5.2, 14), color: 0xe2e6ea, x, y: 1.4, z, rx: Math.PI / 2 },
    { geo: C(1.22, 0.55, 14), color: 0x14161a, x, y: 1.4, z: z + 2.5, rx: Math.PI / 2 },
    { geo: C(1.0, 0.55, 12), color: 0x26282d, x, y: 1.4, z: z - 2.5, rx: Math.PI / 2 },
  ];
  const parts = [
    { geo: C(2.15, 26, 18), color: BODY, y: 3.4, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(2.15, 3.6, 16), color: BODY, y: 3.4, z: 14.8, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(2.15, 5.5, 16), color: BODY, y: 3.85, z: -15.2, rx: -Math.PI / 2 },
    { geo: B(3.6, 1.15, 24), color: BELLY, y: 2.0 },
    { geo: B(4.4, 0.75, 22), color: CHEAT, y: 3.05 },
    { geo: B(4.35, 0.42, 20), color: WINDOW, y: 3.65 },
    { geo: B(3.2, 0.85, 1.8), color: 0x14161a, y: 4.0, z: 11.5 },
    { geo: B(3.4, 0.6, 0.85), color: 0x0e0f12, y: 3.55, z: 13.0, rx: -0.45 },
    { geo: B(15.5, 0.7, 6.2), color: BODY, x: 9.2, y: 2.35, z: -1.0, ry: 0.32 },
    { geo: B(15.5, 0.7, 6.2), color: BODY, x: -9.2, y: 2.35, z: -1.0, ry: -0.32 },
    { geo: B(0.55, 2.0, 2.0), color: TAIL, x: 16.5, y: 3.2, z: -3.2 },
    { geo: B(0.55, 2.0, 2.0), color: TAIL, x: -16.5, y: 3.2, z: -3.2 },
    ...eng(7.5, 0.5), ...eng(11.2, -0.6),
    ...eng(-7.5, 0.5), ...eng(-11.2, -0.6),
    { geo: taperBoxGeo(0.5, 5.2, 0.38, 2.2, 6.5, -1.8), color: TAIL, y: 8.2, z: -12.8 },
    { geo: B(10.5, 0.55, 3.0), color: BODY, y: 5.6, z: -13.8 },
    { geo: B(1.2, 0.55, 2.4), color: TAIL, x: 5.0, y: 5.6, z: -13.8 },
    { geo: B(1.2, 0.55, 2.4), color: TAIL, x: -5.0, y: 5.6, z: -13.8 },
    { geo: B(0.24, 2.0, 0.28), color: DARK, y: 1.0, z: 9.5 },
    { geo: C(0.48, 0.34, 12), color: WHEEL, x: 0.3, y: 0.48, z: 9.5, rz: Math.PI / 2 },
    { geo: C(0.48, 0.34, 12), color: WHEEL, x: -0.3, y: 0.48, z: 9.5, rz: Math.PI / 2 },
    { geo: B(0.28, 1.8, 0.32), color: DARK, x: 2.8, y: 0.95, z: -1.5 },
    { geo: B(0.28, 1.8, 0.32), color: DARK, x: -2.8, y: 0.95, z: -1.5 },
    { geo: C(0.55, 0.4, 12), color: WHEEL, x: 2.8, y: 0.55, z: -1.0, rz: Math.PI / 2 },
    { geo: C(0.55, 0.4, 12), color: WHEEL, x: 2.8, y: 0.55, z: -2.0, rz: Math.PI / 2 },
    { geo: C(0.55, 0.4, 12), color: WHEEL, x: -2.8, y: 0.55, z: -1.0, rz: Math.PI / 2 },
    { geo: C(0.55, 0.4, 12), color: WHEEL, x: -2.8, y: 0.55, z: -2.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 8.6, -13.4, 3.0, 2.5);
  return group;
}

// small regional jet (CRJ-style, rear engines)
function buildRegionalJet(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const parts = [
    { geo: C(1.15, 14, 14), color: BODY, y: 2.4, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.15, 2.2, 14), color: BODY, y: 2.4, z: 8.1, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.15, 3.2, 14), color: BODY, y: 2.7, z: -8.5, rx: -Math.PI / 2 },
    { geo: B(1.9, 0.7, 12.5), color: BELLY, y: 1.55 },
    { geo: B(2.35, 0.48, 12), color: CHEAT, y: 2.15 },
    { geo: B(2.3, 0.28, 10.5), color: WINDOW, y: 2.55 },
    { geo: B(1.7, 0.55, 1.1), color: 0x14161a, y: 2.85, z: 6.4 },
    { geo: B(1.85, 0.4, 0.55), color: 0x0e0f12, y: 2.55, z: 7.2, rx: -0.45 },
    { geo: B(8.5, 0.4, 3.4), color: BODY, x: 5.0, y: 1.85, z: -0.3, ry: 0.3 },
    { geo: B(8.5, 0.4, 3.4), color: BODY, x: -5.0, y: 1.85, z: -0.3, ry: -0.3 },
    { geo: B(0.4, 1.2, 1.2), color: TAIL, x: 9.0, y: 2.35, z: -1.6 },
    { geo: B(0.4, 1.2, 1.2), color: TAIL, x: -9.0, y: 2.35, z: -1.6 },
    // rear-mounted engines
    { geo: C(0.72, 3.2, 12), color: 0xe2e6ea, x: 1.55, y: 3.0, z: -5.2, rx: Math.PI / 2 },
    { geo: C(0.72, 3.2, 12), color: 0xe2e6ea, x: -1.55, y: 3.0, z: -5.2, rx: Math.PI / 2 },
    { geo: C(0.74, 0.35, 12), color: 0x14161a, x: 1.55, y: 3.0, z: -3.55, rx: Math.PI / 2 },
    { geo: C(0.74, 0.35, 12), color: 0x14161a, x: -1.55, y: 3.0, z: -3.55, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.32, 3.2, 0.24, 1.4, 4.2, -1.2), color: TAIL, y: 5.3, z: -7.2 },
    { geo: B(5.8, 0.35, 1.8), color: BODY, y: 4.0, z: -7.9 },
    { geo: B(0.8, 0.35, 1.5), color: TAIL, x: 2.7, y: 4.0, z: -7.9 },
    { geo: B(0.8, 0.35, 1.5), color: TAIL, x: -2.7, y: 4.0, z: -7.9 },
    { geo: B(0.16, 1.4, 0.2), color: DARK, y: 0.75, z: 5.2 },
    { geo: C(0.34, 0.26, 12), color: WHEEL, x: 0.22, y: 0.34, z: 5.2, rz: Math.PI / 2 },
    { geo: C(0.34, 0.26, 12), color: WHEEL, x: -0.22, y: 0.34, z: 5.2, rz: Math.PI / 2 },
    { geo: B(0.2, 1.3, 0.22), color: DARK, x: 1.7, y: 0.7, z: -0.6 },
    { geo: B(0.2, 1.3, 0.22), color: DARK, x: -1.7, y: 0.7, z: -0.6 },
    { geo: C(0.4, 0.3, 12), color: WHEEL, x: 1.7, y: 0.4, z: -0.3, rz: Math.PI / 2 },
    { geo: C(0.4, 0.3, 12), color: WHEEL, x: 1.7, y: 0.4, z: -0.9, rz: Math.PI / 2 },
    { geo: C(0.4, 0.3, 12), color: WHEEL, x: -1.7, y: 0.4, z: -0.3, rz: Math.PI / 2 },
    { geo: C(0.4, 0.3, 12), color: WHEEL, x: -1.7, y: 0.4, z: -0.9, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 5.6, -7.5, 2.0, 1.7);
  return group;
}

// jumbo with upper-deck hump
function buildJumbo(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const eng = (x, z) => [
    { geo: B(0.55, 1.15, 2.5), color: BODY, x, y: 2.1, z: z + 0.15 },
    { geo: C(1.15, 5.0, 14), color: 0xe2e6ea, x, y: 1.35, z, rx: Math.PI / 2 },
    { geo: C(1.18, 0.5, 14), color: 0x14161a, x, y: 1.35, z: z + 2.4, rx: Math.PI / 2 },
    { geo: C(0.95, 0.5, 12), color: 0x26282d, x, y: 1.35, z: z - 2.4, rx: Math.PI / 2 },
  ];
  const parts = [
    { geo: C(2.0, 28, 18), color: BODY, y: 3.2, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(2.0, 3.4, 16), color: BODY, y: 3.2, z: 15.8, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(2.0, 5.2, 16), color: BODY, y: 3.6, z: -16.0, rx: -Math.PI / 2 },
    // upper-deck hump
    { geo: C(1.55, 10, 14), color: BODY, y: 5.1, z: 5.5, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.55, 2.4, 14), color: BODY, y: 5.1, z: 11.5, rx: Math.PI / 2 },
    { geo: B(3.2, 0.7, 9.5), color: WINDOW, y: 5.5, z: 5.2 },
    { geo: B(3.4, 1.1, 25), color: BELLY, y: 1.9 },
    { geo: B(4.15, 0.7, 24), color: CHEAT, y: 2.9 },
    { geo: B(4.1, 0.4, 22), color: WINDOW, y: 3.5 },
    { geo: B(3.0, 0.8, 1.7), color: 0x14161a, y: 5.5, z: 10.5 },
    { geo: B(3.2, 0.55, 0.8), color: 0x0e0f12, y: 5.15, z: 12.0, rx: -0.4 },
    { geo: B(16.5, 0.72, 6.5), color: BODY, x: 9.8, y: 2.3, z: -1.2, ry: 0.3 },
    { geo: B(16.5, 0.72, 6.5), color: BODY, x: -9.8, y: 2.3, z: -1.2, ry: -0.3 },
    { geo: B(0.55, 2.1, 2.1), color: TAIL, x: 17.5, y: 3.2, z: -3.5 },
    { geo: B(0.55, 2.1, 2.1), color: TAIL, x: -17.5, y: 3.2, z: -3.5 },
    ...eng(7.8, 0.4), ...eng(12.0, -0.8),
    ...eng(-7.8, 0.4), ...eng(-12.0, -0.8),
    { geo: taperBoxGeo(0.55, 5.6, 0.4, 2.4, 7.0, -2.0), color: TAIL, y: 8.6, z: -13.5 },
    { geo: B(11.0, 0.55, 3.2), color: BODY, y: 5.8, z: -14.6 },
    { geo: B(1.3, 0.55, 2.6), color: TAIL, x: 5.2, y: 5.8, z: -14.6 },
    { geo: B(1.3, 0.55, 2.6), color: TAIL, x: -5.2, y: 5.8, z: -14.6 },
    { geo: B(0.24, 2.0, 0.28), color: DARK, y: 1.0, z: 10.5 },
    { geo: C(0.5, 0.36, 12), color: WHEEL, x: 0.32, y: 0.5, z: 10.5, rz: Math.PI / 2 },
    { geo: C(0.5, 0.36, 12), color: WHEEL, x: -0.32, y: 0.5, z: 10.5, rz: Math.PI / 2 },
    { geo: B(0.28, 1.85, 0.32), color: DARK, x: 3.0, y: 0.95, z: -1.8 },
    { geo: B(0.28, 1.85, 0.32), color: DARK, x: -3.0, y: 0.95, z: -1.8 },
    { geo: C(0.55, 0.42, 12), color: WHEEL, x: 3.0, y: 0.55, z: -1.2, rz: Math.PI / 2 },
    { geo: C(0.55, 0.42, 12), color: WHEEL, x: 3.0, y: 0.55, z: -2.4, rz: Math.PI / 2 },
    { geo: C(0.55, 0.42, 12), color: WHEEL, x: -3.0, y: 0.55, z: -1.2, rz: Math.PI / 2 },
    { geo: C(0.55, 0.42, 12), color: WHEEL, x: -3.0, y: 0.55, z: -2.4, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 9.0, -14.2, 3.2, 2.6);
  return group;
}

// freighter (cargo doors, no passenger windows band — dark cargo stripe)
function buildCargoAirliner(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const parts = [
    { geo: C(1.7, 22, 16), color: BODY, y: 3.1, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.7, 3.0, 16), color: BODY, y: 3.1, z: 12.5, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.7, 4.8, 16), color: BODY, y: 3.5, z: -13.0, rx: -Math.PI / 2 },
    { geo: B(2.9, 1.0, 20), color: BELLY, y: 1.9 },
    { geo: B(3.5, 0.7, 18.5), color: CHEAT, y: 2.75 },
    // cargo stripe instead of windows
    { geo: B(3.45, 0.5, 17), color: 0x3a3d44, y: 3.35 },
    { geo: B(0.15, 1.4, 4.5), color: 0x2a2c31, x: 1.72, y: 3.2, z: 2.0 }, // side cargo door outline
    { geo: B(0.15, 1.4, 4.5), color: 0x2a2c31, x: -1.72, y: 3.2, z: 2.0 },
    { geo: B(2.5, 0.75, 1.5), color: 0x14161a, y: 3.6, z: 10.0 },
    { geo: B(2.7, 0.55, 0.7), color: 0x0e0f12, y: 3.25, z: 11.2, rx: -0.45 },
    { geo: B(13.0, 0.65, 5.5), color: BODY, x: 7.6, y: 2.15, z: -0.9, ry: 0.32 },
    { geo: B(13.0, 0.65, 5.5), color: BODY, x: -7.6, y: 2.15, z: -0.9, ry: -0.32 },
    { geo: B(0.5, 1.8, 1.8), color: TAIL, x: 13.7, y: 2.9, z: -2.9 },
    { geo: B(0.5, 1.8, 1.8), color: TAIL, x: -13.7, y: 2.9, z: -2.9 },
    { geo: B(0.55, 1.15, 2.5), color: BODY, x: 6.2, y: 2.1, z: 0.6 },
    { geo: B(0.55, 1.15, 2.5), color: BODY, x: -6.2, y: 2.1, z: 0.6 },
    { geo: C(1.15, 5.0, 14), color: 0xd0d4da, x: 6.2, y: 1.35, z: 1.0, rx: Math.PI / 2 },
    { geo: C(1.15, 5.0, 14), color: 0xd0d4da, x: -6.2, y: 1.35, z: 1.0, rx: Math.PI / 2 },
    { geo: C(1.18, 0.5, 14), color: 0x14161a, x: 6.2, y: 1.35, z: 3.5, rx: Math.PI / 2 },
    { geo: C(1.18, 0.5, 14), color: 0x14161a, x: -6.2, y: 1.35, z: 3.5, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.45, 4.5, 0.35, 2.0, 5.8, -1.6), color: TAIL, y: 7.3, z: -11.0 },
    { geo: B(9.0, 0.5, 2.6), color: BODY, y: 5.2, z: -11.9 },
    { geo: B(1.1, 0.5, 2.2), color: TAIL, x: 4.3, y: 5.2, z: -11.9 },
    { geo: B(1.1, 0.5, 2.2), color: TAIL, x: -4.3, y: 5.2, z: -11.9 },
    { geo: B(0.22, 1.8, 0.26), color: DARK, y: 0.9, z: 8.0 },
    { geo: C(0.45, 0.32, 12), color: WHEEL, x: 0.28, y: 0.45, z: 8.0, rz: Math.PI / 2 },
    { geo: C(0.45, 0.32, 12), color: WHEEL, x: -0.28, y: 0.45, z: 8.0, rz: Math.PI / 2 },
    { geo: B(0.26, 1.65, 0.3), color: DARK, x: 2.5, y: 0.85, z: -1.3 },
    { geo: B(0.26, 1.65, 0.3), color: DARK, x: -2.5, y: 0.85, z: -1.3 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: 2.5, y: 0.5, z: -0.85, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: 2.5, y: 0.5, z: -1.75, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: -2.5, y: 0.5, z: -0.85, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: -2.5, y: 0.5, z: -1.75, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 7.7, -11.5, 2.8, 2.3);
  return group;
}

// high-wing twin turboprop airliner (prop engines under wing)
function buildPropAirliner(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const parts = [
    { geo: C(1.25, 16, 14), color: BODY, y: 2.55, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.25, 2.4, 14), color: BODY, y: 2.55, z: 9.2, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.25, 3.6, 14), color: BODY, y: 2.9, z: -9.6, rx: -Math.PI / 2 },
    { geo: B(2.1, 0.75, 14.5), color: BELLY, y: 1.65 },
    { geo: B(2.55, 0.5, 13.5), color: CHEAT, y: 2.3 },
    { geo: B(2.5, 0.3, 12), color: WINDOW, y: 2.7 },
    { geo: B(1.9, 0.6, 1.2), color: 0x14161a, y: 3.0, z: 7.2 },
    { geo: B(2.0, 0.42, 0.55), color: 0x0e0f12, y: 2.7, z: 8.15, rx: -0.4 },
    // high wing
    { geo: B(14.5, 0.45, 4.0), color: BODY, y: 3.7, z: 0.2 },
    { geo: B(0.9, 0.48, 4.0), color: TAIL, x: 6.8, y: 3.7, z: 0.2 },
    { geo: B(0.9, 0.48, 4.0), color: TAIL, x: -6.8, y: 3.7, z: 0.2 },
    // twin turboprop nacelles
    { geo: C(0.7, 3.4, 12), color: 0xd8dde3, x: 3.6, y: 3.15, z: 1.0, rx: Math.PI / 2 },
    { geo: C(0.7, 3.4, 12), color: 0xd8dde3, x: -3.6, y: 3.15, z: 1.0, rx: Math.PI / 2 },
    { geo: C(0.72, 0.3, 12), color: 0x14161a, x: 3.6, y: 3.15, z: 2.75, rx: Math.PI / 2 },
    { geo: C(0.72, 0.3, 12), color: 0x14161a, x: -3.6, y: 3.15, z: 2.75, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.35, 3.4, 0.26, 1.5, 4.4, -1.2), color: TAIL, y: 5.5, z: -8.2 },
    { geo: B(6.2, 0.38, 1.9), color: BODY, y: 4.2, z: -8.9 },
    { geo: B(0.85, 0.38, 1.6), color: TAIL, x: 2.9, y: 4.2, z: -8.9 },
    { geo: B(0.85, 0.38, 1.6), color: TAIL, x: -2.9, y: 4.2, z: -8.9 },
    { geo: B(0.18, 1.5, 0.22), color: DARK, y: 0.8, z: 5.8 },
    { geo: C(0.36, 0.28, 12), color: WHEEL, x: 0.24, y: 0.36, z: 5.8, rz: Math.PI / 2 },
    { geo: C(0.36, 0.28, 12), color: WHEEL, x: -0.24, y: 0.36, z: 5.8, rz: Math.PI / 2 },
    { geo: B(0.22, 1.4, 0.24), color: DARK, x: 1.9, y: 0.75, z: -0.5 },
    { geo: B(0.22, 1.4, 0.24), color: DARK, x: -1.9, y: 0.75, z: -0.5 },
    { geo: C(0.42, 0.32, 12), color: WHEEL, x: 1.9, y: 0.42, z: -0.15, rz: Math.PI / 2 },
    { geo: C(0.42, 0.32, 12), color: WHEEL, x: 1.9, y: 0.42, z: -0.85, rz: Math.PI / 2 },
    { geo: C(0.42, 0.32, 12), color: WHEEL, x: -1.9, y: 0.42, z: -0.15, rz: Math.PI / 2 },
    { geo: C(0.42, 0.32, 12), color: WHEEL, x: -1.9, y: 0.42, z: -0.85, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  // spinning prop discs (visual blades)
  for (const sx of [-3.6, 3.6]) {
    const prop = staticMesh([
      { geo: B(0.12, 2.4, 0.08), color: 0x3a3d44 },
      { geo: B(2.4, 0.12, 0.08), color: 0x3a3d44 },
    ]);
    prop.position.set(sx, 3.15, 2.85);
    prop.userData.spinProp = true;
    group.add(prop);
  }
  addTailLogos(group, liv, 5.8, -8.5, 2.1, 1.8);
  return group;
}

// tri-jet long-haul (2 wing + 1 tail engine)
function buildTriJet(liv) {
  const BODY = liv.body, BELLY = liv.belly, CHEAT = liv.cheat, TAIL = liv.tail;
  const group = new THREE.Group();
  const parts = [
    { geo: C(1.65, 23, 16), color: BODY, y: 3.0, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.65, 3.0, 16), color: BODY, y: 3.0, z: 13.0, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(1.65, 4.6, 16), color: BODY, y: 3.4, z: -13.5, rx: -Math.PI / 2 },
    { geo: B(2.8, 0.95, 20.5), color: BELLY, y: 1.85 },
    { geo: B(3.4, 0.65, 19), color: CHEAT, y: 2.7 },
    { geo: B(3.35, 0.38, 17.5), color: WINDOW, y: 3.25 },
    { geo: B(2.5, 0.75, 1.6), color: 0x14161a, y: 3.55, z: 10.4 },
    { geo: B(2.65, 0.5, 0.7), color: 0x0e0f12, y: 3.2, z: 11.6, rx: -0.45 },
    { geo: B(13.5, 0.62, 5.6), color: BODY, x: 7.9, y: 2.1, z: -0.9, ry: 0.33 },
    { geo: B(13.5, 0.62, 5.6), color: BODY, x: -7.9, y: 2.1, z: -0.9, ry: -0.33 },
    { geo: B(0.5, 1.8, 1.8), color: TAIL, x: 14.2, y: 2.85, z: -2.9 },
    { geo: B(0.5, 1.8, 1.8), color: TAIL, x: -14.2, y: 2.85, z: -2.9 },
    { geo: B(0.5, 1.1, 2.5), color: BODY, x: 6.4, y: 2.05, z: 0.5 },
    { geo: B(0.5, 1.1, 2.5), color: BODY, x: -6.4, y: 2.05, z: 0.5 },
    { geo: C(1.1, 4.8, 14), color: 0xe2e6ea, x: 6.4, y: 1.3, z: 0.9, rx: Math.PI / 2 },
    { geo: C(1.1, 4.8, 14), color: 0xe2e6ea, x: -6.4, y: 1.3, z: 0.9, rx: Math.PI / 2 },
    { geo: C(1.12, 0.5, 14), color: 0x14161a, x: 6.4, y: 1.3, z: 3.3, rx: Math.PI / 2 },
    { geo: C(1.12, 0.5, 14), color: 0x14161a, x: -6.4, y: 1.3, z: 3.3, rx: Math.PI / 2 },
    // center tail engine
    { geo: C(0.95, 3.8, 14), color: 0xe2e6ea, y: 5.0, z: -9.5, rx: Math.PI / 2 },
    { geo: C(0.98, 0.45, 14), color: 0x14161a, y: 5.0, z: -7.5, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.45, 4.2, 0.35, 1.9, 5.2, -1.5), color: TAIL, y: 7.6, z: -11.5 },
    { geo: B(9.2, 0.48, 2.6), color: BODY, y: 5.4, z: -12.4 },
    { geo: B(1.1, 0.48, 2.2), color: TAIL, x: 4.4, y: 5.4, z: -12.4 },
    { geo: B(1.1, 0.48, 2.2), color: TAIL, x: -4.4, y: 5.4, z: -12.4 },
    { geo: B(0.22, 1.8, 0.26), color: DARK, y: 0.9, z: 8.2 },
    { geo: C(0.45, 0.32, 12), color: WHEEL, x: 0.28, y: 0.45, z: 8.2, rz: Math.PI / 2 },
    { geo: C(0.45, 0.32, 12), color: WHEEL, x: -0.28, y: 0.45, z: 8.2, rz: Math.PI / 2 },
    { geo: B(0.26, 1.65, 0.3), color: DARK, x: 2.5, y: 0.85, z: -1.2 },
    { geo: B(0.26, 1.65, 0.3), color: DARK, x: -2.5, y: 0.85, z: -1.2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: 2.5, y: 0.5, z: -0.75, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: 2.5, y: 0.5, z: -1.65, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: -2.5, y: 0.5, z: -0.75, rz: Math.PI / 2 },
    { geo: C(0.5, 0.38, 12), color: WHEEL, x: -2.5, y: 0.5, z: -1.65, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  addTailLogos(group, liv, 8.0, -12.0, 2.7, 2.2);
  return group;
}

// body types used by the public hub fleet
const AIRLINER_TYPES = [
  { make: buildAirliner, typeName: 'Airliner', cruise: 95 },
  { make: buildWidebody, typeName: 'Widebody', cruise: 100 },
  { make: buildRegionalJet, typeName: 'Regional Jet', cruise: 88 },
  { make: buildJumbo, typeName: 'Jumbo', cruise: 102 },
  { make: buildCargoAirliner, typeName: 'Cargo Freighter', cruise: 90 },
  { make: buildPropAirliner, typeName: 'Turboprop Airliner', cruise: 72 },
  { make: buildTriJet, typeName: 'TriJet', cruise: 98 },
];

// 'CITY' airport sign painted on a board (mounts on the terminal facade)
function citySign(city) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#16334f';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = '#eaf6ff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${city.length > 10 ? 92 : 116}px Georgia, serif`;
  ctx.fillText('✈ ' + city, 512, 110);
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillStyle = '#7fd4ff';
  ctx.fillText('INTERNATIONAL AIRPORT', 512, 200);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x16334f });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(24, 6, 0.3), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// hub scale — fields are ~3× the original so the terminal, shops and apron fit
const BS = 3;

// gate Z positions along the terminal front (local coords) — 6 gates for a busy ramp
const GATE_Z = [-60, -36, -12, 12, 36, 60].map((z) => z * BS);

// --- walk-in terminal geometry (local coords) --------------------------------
// The terminal is a hollow building you walk through: a LANDSIDE hall (entrance,
// check-in, baggage) on the +X side, a SECURITY partition in the middle, and an
// AIRSIDE concourse (gate lounges) on the apron side that opens onto the gates.
const TERM = {
  FX: 112.5 * BS, H: 12, ZL: 62 * BS,
  AX: 101.5 * BS, SX: 112.5 * BS, BX: 123.5 * BS,
};
const FLOORC = 0xb9bdc6, WALLC = 0xc6cad1, SEATC = 0x2f6f9e;

// build the terminal's wall segments once (shared by the visual mesh + the
// physics blockers). Each: {axis, x, z, len, h, col, glass}. 'z' walls run along
// Z (thin in X); 'x' walls run along X (thin in Z). Gaps are doorways/lanes.
function termWallSegs() {
  const { H, ZL, AX, SX, BX, FX } = TERM;
  const segs = [];
  const wallZ = (x, gaps, gapHalf, col, glass) => {
    const stops = [-ZL];
    for (const c of [...gaps].sort((a, b) => a - b)) stops.push(c - gapHalf, c + gapHalf);
    stops.push(ZL);
    for (let i = 0; i < stops.length; i += 2) {
      const a = stops[i], b = stops[i + 1];
      if (b - a > 0.4) segs.push({ axis: 'z', x, z: (a + b) / 2, len: b - a, h: H, col, glass: !!glass });
    }
  };
  wallZ(AX, GATE_Z, 3.4 * BS, GLASS, true); // airside glass facade, a door at each gate
  wallZ(SX, [0], 5 * BS, 0xcdd2da, false);  // security partition, one central lane
  wallZ(BX, [0], 6.5 * BS, WALLC, false);   // landside facade, central entrance doors
  for (const z of [-ZL, ZL]) segs.push({ axis: 'x', x: FX, z, len: BX - AX, h: H, col: WALLC, glass: false });
  return segs;
}
const TERM_WALLS = termWallSegs();

// a blocky person (legs/torso/arms/head), origin at the feet, facing +Z
function buildPerson(shirt, hat) {
  const parts = [
    { geo: B(0.32, 0.82, 0.34), color: 0x2c3550, y: 0.41 },
    { geo: B(0.78, 0.92, 0.44), color: shirt, y: 1.34 },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: -0.5, y: 1.3 },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: 0.5, y: 1.3 },
    { geo: B(0.54, 0.54, 0.54), color: 0xf0c49a, y: 2.04 },
  ];
  if (hat) { parts.push({ geo: B(0.6, 0.22, 0.6), color: hat, y: 2.42 }); parts.push({ geo: B(0.66, 0.08, 0.34), color: hat, y: 2.33, z: 0.34 }); }
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  return m;
}

// the same person, but as merged PARTS placed at a local spot (for static crowds)
function personPartsAt(lx, lz, shirt, hat) {
  const p = [
    { geo: B(0.32, 0.82, 0.34), color: 0x2c3550, x: lx, y: 0.41, z: lz },
    { geo: B(0.78, 0.92, 0.44), color: shirt, x: lx, y: 1.34, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx - 0.5, y: 1.3, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx + 0.5, y: 1.3, z: lz },
    { geo: B(0.54, 0.54, 0.54), color: 0xf0c49a, x: lx, y: 2.04, z: lz },
  ];
  if (hat) p.push({ geo: B(0.6, 0.22, 0.6), color: hat, x: lx, y: 2.42, z: lz });
  return p;
}

// a baggage-claim carousel: a static drum + a rotating ring of suitcases
function buildCarousel() {
  const base = staticMesh([
    { geo: C(3.6, 0.7, 22), color: 0x3a3d44, y: 0.65 },
    { geo: new THREE.CylinderGeometry(4.1, 3.7, 0.4, 22), color: 0x6a6e76, y: 1.05 },
    { geo: C(3.2, 0.16, 20), color: 0x2a2c31, y: 1.27 },
  ]);
  const belt = new THREE.Group();
  const bagCols = [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x8e44ad, 0x138d75];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const bag = staticMesh([{ geo: B(0.78, 0.5, 1.1), color: bagCols[i % bagCols.length], y: 0 }]);
    bag.position.set(Math.cos(a) * 3.7, 1.45, Math.sin(a) * 3.7);
    bag.rotation.y = -a;
    belt.add(bag);
  }
  const group = new THREE.Group();
  group.add(base); group.add(belt);
  return { group, belt };
}

// a flip-style DEPARTURES board. Built blank; main.js feeds it the LIVE flight
// list each tick via board.render(rows) — so it shows what's actually happening
// on the ramp (now boarding, on time, delayed, departed), not a fixed schedule.
// Each row: { flight, dest, gate, status, color }.
function makeDeparturesBoard() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  function render(rows) {
    ctx.fillStyle = '#0b1a12'; ctx.fillRect(0, 0, 1024, 480);
    ctx.fillStyle = '#0f2a1a'; ctx.fillRect(0, 0, 1024, 70);
    ctx.fillStyle = '#ffd23b';
    ctx.font = 'bold 46px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('✈ DEPARTURES', 26, 38);
    ctx.font = 'bold 30px Consolas, monospace';
    ctx.fillText('FLIGHT   DESTINATION        GATE  STATUS', 26, 108);
    const shown = (rows || []).slice(0, 5);
    let y = 160;
    for (const r of shown) {
      ctx.fillStyle = '#aef0c4';
      ctx.font = 'bold 34px Consolas, monospace';
      ctx.fillText(r.flight, 26, y);
      ctx.fillText(String(r.dest).slice(0, 16), 250, y);
      ctx.fillText(r.gate == null ? '—' : ('' + r.gate), 720, y);
      ctx.fillStyle = r.color || '#7fe39a';
      ctx.fillText(r.status, 800, y);
      y += 64;
    }
    if (!shown.length) {
      ctx.fillStyle = '#6f9c80';
      ctx.font = '32px Consolas, monospace';
      ctx.fillText('No departures right now', 26, 172);
    }
    tex.needsUpdate = true;
  }
  render([]);   // paint the header once so the board is never a black slab

  const side = new THREE.MeshLambertMaterial({ color: 0x0b1a12 });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(13, 6.1, 0.3), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return { mesh, render };
}

// a small hanging "GATE n" sign (shared textures by number)
const _gateSignMats = {};
function gateSignMat(n) {
  if (_gateSignMats[n]) return _gateSignMats[n];
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#16334f'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#eaf6ff';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('GATE ' + n, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _gateSignMats[n] = new THREE.MeshLambertMaterial({ map: tex });
  return _gateSignMats[n];
}

// a SECURITY banner for over the checkpoint lane
let _secMat = null;
function securityMat() {
  if (_secMat) return _secMat;
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#23314a'; ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#ffd23b';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🛂 SECURITY', 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _secMat = new THREE.MeshLambertMaterial({ map: tex });
  return _secMat;
}

// --- the big-airport ground + buildings (local coords, +Z along the runway) --
function bigFieldParts() {
  const parts = [];
  // runway slab (~90 × 660)
  parts.push({ geo: B(30 * BS, 0.5, 220 * BS), color: ASPHALT, y: 0 });
  parts.push({ geo: B(0.5 * BS, 0.06, 212 * BS), color: WHITE, x: 14 * BS, y: 0.27 });
  parts.push({ geo: B(0.5 * BS, 0.06, 212 * BS), color: WHITE, x: -14 * BS, y: 0.27 });
  for (let k = 0; k < 60; k++) {
    parts.push({ geo: B(0.7 * BS, 0.06, 5.5 * BS), color: WHITE, y: 0.27, z: -285 + k * 9.5 });
  }
  for (const ze of [-104 * BS, 104 * BS]) {
    for (const sx of [-9, -5.4, -1.8, 1.8, 5.4, 9]) {
      parts.push({ geo: B(1.5 * BS, 0.06, 7 * BS), color: WHITE, x: sx * BS, y: 0.27, z: ze });
    }
  }
  // taxiway running parallel to the runway, two connector stubs
  parts.push({ geo: B(13 * BS, 0.5, 210 * BS), color: CONCRETE2, x: 26 * BS, y: 0 });
  parts.push({ geo: B(0.4 * BS, 0.06, 204 * BS), color: YELLOW, x: 26 * BS, y: 0.27 });
  parts.push({ geo: B(20 * BS, 0.5, 14 * BS), color: CONCRETE2, x: 13 * BS, y: 0, z: 92 * BS });
  parts.push({ geo: B(20 * BS, 0.5, 14 * BS), color: CONCRETE2, x: 13 * BS, y: 0, z: -92 * BS });
  // the big apron in front of the terminal
  parts.push({ geo: B(78 * BS, 0.5, 120 * BS), color: CONCRETE, x: 67 * BS, y: -0.01 });
  // yellow lead-in lines guiding each gate to the taxiway
  for (const gz of GATE_Z) {
    parts.push({ geo: B(28 * BS, 0.06, 0.5 * BS), color: YELLOW, x: 76 * BS, y: 0.27, z: gz });
  }
  // ==== WALK-IN TERMINAL ======================================================
  const { FX, H, ZL, AX, SX, BX } = TERM;
  const wy = 0.3 + H / 2;                                       // wall centre height (floor top = 0.3)
  parts.push({ geo: B(BX - AX + 2, 0.5, 2 * ZL + 2), color: FLOORC, x: FX, y: 0.05 });   // interior floor
  parts.push({ geo: B(BX - AX + 8, 0.7, 2 * ZL + 8), color: 0x55585f, x: FX - 1.5, y: H + 0.65 }); // roof
  parts.push({ geo: B(7, 0.45, 2 * ZL + 8), color: 0x44474e, x: AX - 3, y: H + 0.1 });   // apron-side eyebrow
  // walls (shared with the physics blockers)
  for (const s of TERM_WALLS) {
    if (s.axis === 'z') parts.push({ geo: B(0.55, s.h, s.len), color: s.col, x: s.x, y: wy, z: s.z });
    else parts.push({ geo: B(s.len, s.h, 0.55), color: s.col, x: s.x, y: wy, z: s.z });
  }
  // landside entrance canopy + posts
  parts.push({ geo: B(3.2, 0.4, 18), color: 0x3a6ea5, x: BX + 1.5, y: 4.7, z: 0 });
  for (const cz of [-8, 8]) parts.push({ geo: C(0.16, 4.6, 8), color: STEEL, x: BX + 2.6, y: 2.3, z: cz });
  // ---- LANDSIDE hall: check-in desks + a queue ----
  const deskZ = [-44, -29, 29, 44].map((z) => z * BS);
  for (const dz of deskZ) {
    parts.push({ geo: B(3.2 * BS * 0.45, 1.0, 2.0 * BS * 0.45), color: 0x59617a, x: BX - 4.5, y: 0.83, z: dz });
    parts.push({ geo: B(3.4 * BS * 0.45, 0.12, 2.1 * BS * 0.45), color: 0x8b93a3, x: BX - 4.5, y: 1.4, z: dz });
    parts.push(...personPartsAt(BX - 3.2, dz, 0x2a4d7a, 0x14223a));
    parts.push(...personPartsAt(BX - 7, dz + 1, [0xc0392b, 0x2e7d46, 0x8e44ad, 0xb9892b][Math.abs(dz | 0) % 4]));
  }
  // ---- SECURITY checkpoint ----
  parts.push({ geo: B(0.5, 2.6, 0.5), color: 0xb9c2cf, x: SX, y: 1.6, z: -1.7 * BS });
  parts.push({ geo: B(0.5, 2.6, 0.5), color: 0xb9c2cf, x: SX, y: 1.6, z: 1.7 * BS });
  parts.push({ geo: B(0.7, 0.5, 4.4 * BS * 0.4), color: 0x7f8aa0, x: SX, y: 3.05, z: 0 });
  parts.push({ geo: B(1.5, 0.9, 3.4), color: 0x4a4f59, x: SX, y: 0.75, z: 4.0 * BS * 0.5 });
  parts.push({ geo: B(1.7, 1.3, 1.5), color: 0x6a7180, x: SX, y: 1.5, z: 4.0 * BS * 0.5 });
  parts.push({ geo: B(1.0, 1.0, 1.0), color: 0x37506e, x: SX + 1.4, y: 0.8, z: -4.2 * BS * 0.5 });
  parts.push(...personPartsAt(SX + 1.4, -4.2 * BS * 0.5, 0x223a5c, 0x14223a));
  // ---- AIRSIDE concourse: gate lounges ----
  for (const gz of GATE_Z) {
    for (const rx of [AX + 7, AX + 10]) {
      for (let k = -2; k <= 1; k++) {
        const sz = gz + k * 1.4;
        parts.push({ geo: B(0.9, 0.12, 0.9), color: SEATC, x: rx, y: 0.86, z: sz });
        parts.push({ geo: B(0.14, 0.66, 0.9), color: SEATC, x: rx + 0.4, y: 1.2, z: sz });
      }
    }
    parts.push({ geo: B(2.6, 1.0, 1.5), color: 0x37506e, x: AX + 2.5, y: 0.83, z: gz });
    parts.push(...personPartsAt(AX + 3.2, gz, 0x2a4d7a, 0x14223a));
  }
  // ---- LEGO STORE bay (landside north wing) ----
  const LX = BX - 2, LZ = ZL * 0.55;
  parts.push({ geo: B(10, 4.2, 12), color: 0xc8102e, x: LX, y: 2.4, z: LZ });
  parts.push({ geo: B(10.3, 0.4, 12.3), color: 0xf2c12e, x: LX, y: 4.6, z: LZ });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    parts.push({ geo: C(0.3, 0.2, 8), color: 0xf2c12e, x: LX - 3.5 + i * 1.7, y: 4.85, z: LZ - 3 + j * 2.2 });
  }
  for (let i = 0; i < 6; i++) {
    const col = [0xc8102e, 0x0055bf, 0x00852b, 0xf2c12e, 0xf37021, 0x8d6e63][i];
    parts.push({ geo: B(1.0, 0.55, 1.0), color: col, x: LX - 3.5 + i * 1.3, y: 1.0, z: LZ + 3.5 });
    parts.push({ geo: B(1.0, 0.55, 1.0), color: col, x: LX - 3.5 + i * 1.3, y: 1.65, z: LZ + 3.5 });
  }
  parts.push({ geo: B(3.4, 1.1, 1.3), color: 0xf2c12e, x: LX, y: 0.9, z: LZ - 2 });
  parts.push(...personPartsAt(LX, LZ - 0.8, 0xc8102e, 0xf2c12e));
  // ---- vending bank ----
  for (let i = 0; i < 5; i++) {
    const cols = [0xc0392b, 0x2e6da4, 0x27ae60, 0x8e44ad, 0xf39c12];
    parts.push({ geo: B(1.5, 2.5, 1.0), color: cols[i], x: BX - 6 + i * 1.8, y: 1.55, z: -ZL * 0.35 });
    parts.push({ geo: B(1.15, 1.5, 0.12), color: 0x9fd8f0, x: BX - 6 + i * 1.8, y: 1.75, z: -ZL * 0.35 - 0.5 });
  }
  // ---- arcade row ----
  for (let i = 0; i < 4; i++) {
    const cols = [0xd93b2f, 0x1f78d1, 0xf2b211, 0x8a4bd6];
    parts.push({ geo: B(1.4, 2.3, 1.2), color: cols[i], x: BX - 8 + i * 2.0, y: 1.45, z: -ZL * 0.55 });
    parts.push({ geo: B(1.1, 0.6, 0.1), color: 0x59f0ff, x: BX - 8 + i * 2.0, y: 1.95, z: -ZL * 0.55 - 0.55, rx: -0.4 });
  }
  // ---- café ----
  parts.push({ geo: B(8, 1.2, 2.4), color: 0x6b4a2e, x: BX - 5, y: 0.95, z: ZL * 0.25 });
  parts.push({ geo: B(8.2, 0.14, 2.6), color: 0xc9a26b, x: BX - 5, y: 1.6, z: ZL * 0.25 });
  parts.push(...personPartsAt(BX - 5, ZL * 0.25 + 1.5, 0xffffff, 0x2a4d7a));
  // café tables + chairs (food-court cluster)
  for (let i = 0; i < 4; i++) {
    const tz = ZL * 0.25 - 6 + i * 2.8;
    parts.push({ geo: C(0.55, 0.08, 12), color: 0xc9a26b, x: BX - 10, y: 0.95, z: tz });
    parts.push({ geo: C(0.08, 0.9, 8), color: 0x6b4a2e, x: BX - 10, y: 0.5, z: tz });
    parts.push({ geo: B(0.45, 0.55, 0.45), color: 0x3a5a7a, x: BX - 11.1, y: 0.55, z: tz });
    parts.push({ geo: B(0.45, 0.55, 0.45), color: 0x3a5a7a, x: BX - 8.9, y: 0.55, z: tz });
  }
  // ---- gift shop (south landside wing) ----
  const GX = BX - 2, GZ = -ZL * 0.72;
  parts.push({ geo: B(9, 3.6, 10), color: 0x5b8fd6, x: GX, y: 2.1, z: GZ });
  parts.push({ geo: B(9.2, 0.35, 10.2), color: 0xf2c12e, x: GX, y: 4.0, z: GZ });
  for (let i = 0; i < 5; i++) {
    const col = [0xd93b2f, 0x1f78d1, 0xf2b211, 0x2e7d46, 0xe05ba0][i];
    parts.push({ geo: B(1.1, 1.4, 0.5), color: col, x: GX - 3 + i * 1.5, y: 1.1, z: GZ + 3.2 }); // souvenir shelves
  }
  parts.push({ geo: B(2.8, 1.0, 1.2), color: 0xf2c12e, x: GX, y: 0.85, z: GZ - 1.5 }); // counter
  parts.push(...personPartsAt(GX, GZ - 0.5, 0x5b8fd6, 0xf2c12e));
  // ---- newsstand / bookshop ----
  const NX = BX - 8, NZ = ZL * 0.05;
  parts.push({ geo: B(4.5, 2.4, 3.2), color: 0x8b4513, x: NX, y: 1.5, z: NZ });
  parts.push({ geo: B(4.6, 0.2, 3.3), color: 0xd4a017, x: NX, y: 2.75, z: NZ });
  for (let i = 0; i < 4; i++) {
    parts.push({ geo: B(0.7, 1.0, 0.18), color: [0xc0392b, 0x2e6da4, 0x27ae60, 0x8e44ad][i], x: NX - 1.4 + i * 0.9, y: 1.3, z: NZ + 1.3 });
  }
  parts.push(...personPartsAt(NX + 1.2, NZ, 0x8b4513));
  // ---- info desk (center landside) ----
  parts.push({ geo: B(5.5, 1.15, 2.2), color: 0x2a4d7a, x: BX - 7, y: 0.9, z: ZL * 0.12 });
  parts.push({ geo: B(5.7, 0.12, 2.4), color: 0x9fd8f0, x: BX - 7, y: 1.5, z: ZL * 0.12 });
  parts.push({ geo: B(1.2, 0.9, 0.15), color: 0xffd23b, x: BX - 7, y: 2.1, z: ZL * 0.12 - 1.0 }); // "i" board
  parts.push(...personPartsAt(BX - 7, ZL * 0.12 + 0.8, 0x2a4d7a, 0xffd23b));
  // ---- restroom block signs ----
  for (const rz of [-ZL * 0.08, ZL * 0.42]) {
    parts.push({ geo: B(4.5, 3.2, 3.5), color: 0xb0b4bc, x: SX + 4, y: 1.9, z: rz });
    parts.push({ geo: B(1.6, 1.0, 0.12), color: 0x2a4d7a, x: SX + 4, y: 3.0, z: rz - 1.7 });
  }
  // ---- potted plants along the concourse ----
  for (let i = 0; i < 8; i++) {
    const pz = -ZL * 0.7 + i * (ZL * 0.2);
    parts.push({ geo: C(0.35, 0.5, 8), color: 0x8a5a3a, x: AX + 5, y: 0.55, z: pz });
    parts.push({ geo: C(0.55, 0.9, 8), color: 0x2e7d46, x: AX + 5, y: 1.2, z: pz });
  }
  // ---- phone / charging stations ----
  for (let i = 0; i < 3; i++) {
    const cz = -ZL * 0.25 + i * 8;
    parts.push({ geo: B(2.2, 1.4, 0.6), color: 0x3a3d44, x: SX - 3, y: 1.0, z: cz });
    parts.push({ geo: B(1.8, 0.08, 0.5), color: 0x59f0ff, x: SX - 3, y: 1.55, z: cz });
  }
  // ---- kids play corner ----
  parts.push({ geo: B(6, 0.12, 5), color: 0xff6fb5, x: BX - 12, y: 0.36, z: -ZL * 0.5 });
  parts.push({ geo: C(0.7, 1.0, 10), color: 0xf2b211, x: BX - 13, y: 0.9, z: -ZL * 0.5 });
  parts.push({ geo: B(1.2, 0.6, 1.2), color: 0x1f78d1, x: BX - 11, y: 0.65, z: -ZL * 0.48 });
  parts.push({ geo: B(0.9, 0.9, 0.9), color: 0x2e7d46, x: BX - 12.5, y: 0.8, z: -ZL * 0.52 });
  // ---- more lounge seating (airside middle) ----
  for (let k = -3; k <= 3; k++) {
    parts.push({ geo: B(1.0, 0.12, 1.0), color: 0x6a4a8a, x: AX + 14, y: 0.86, z: k * 2.2 });
    parts.push({ geo: B(0.14, 0.7, 1.0), color: 0x6a4a8a, x: AX + 14.45, y: 1.22, z: k * 2.2 });
  }
  // ---- duty-free display cases ----
  for (let i = 0; i < 3; i++) {
    parts.push({ geo: B(1.8, 2.0, 0.8), color: 0xd4af37, x: AX + 8, y: 1.3, z: ZL * 0.15 + i * 3 });
    parts.push({ geo: B(1.5, 1.4, 0.12), color: 0x9fd8f0, x: AX + 8, y: 1.5, z: ZL * 0.15 + i * 3 - 0.4 });
  }
  // extra static crowd near shops
  parts.push(...personPartsAt(BX - 10, ZL * 0.25 - 3, 0xe05ba0));
  parts.push(...personPartsAt(BX - 6, -ZL * 0.72 + 4, 0xf2812e));
  parts.push(...personPartsAt(AX + 12, 5, 0x2563c9));
  parts.push(...personPartsAt(AX + 9, -8, 0x2e7d46, 0xf2c12e));
  parts.push(...personPartsAt(SX - 2, 3, 0x8e44ad));
  // ==== RAMP LIFE on the apron ================================================
  parts.push({ geo: B(2.4, 2.6, 1.5), color: 0xe8a91c, x: 85 * BS * 0.9, y: 1.5, z: GATE_Z[3] });
  parts.push({ geo: B(1.6, 1.2, 2.4), color: 0xf2b21a, x: 58 * BS * 0.9, y: 0.85, z: -34 * BS * 0.5 });
  parts.push({ geo: C(1.4, 5.0, 12), color: 0xd6dae0, x: 66 * BS * 0.9, y: 1.6, z: 27 * BS * 0.5, rx: Math.PI / 2 });
  parts.push(...personPartsAt(74 * BS * 0.85, -22 * BS * 0.4, 0xff8c1a, 0xffd23b));
  parts.push(...personPartsAt(70 * BS * 0.85, 14 * BS * 0.4, 0xff8c1a, 0xffd23b));
  // ---- control tower ----
  const TWX = FX + 2, TWZ = -ZL * 0.85;
  for (const lx of [-2, 2]) {
    for (const lz of [-2, 2]) {
      parts.push({ geo: B(0.5, 24, 0.5), color: STEEL, x: TWX + lx, y: 12, z: TWZ + lz });
    }
  }
  parts.push({ geo: B(7, 0.6, 7), color: DARK, x: TWX, y: 24.2, z: TWZ });
  parts.push({ geo: B(5.5, 1.3, 5.5), color: CREAM, x: TWX, y: 25.1, z: TWZ });
  parts.push({ geo: taperBoxGeo(5.5, 5.5, 6.2, 6.2, 1.6), color: GLASS, x: TWX, y: 26.6, z: TWZ });
  parts.push({ geo: C(0.08, 2.4, 6), color: SILVER, x: TWX, y: 28.5, z: TWZ });
  // windsock pole off the runway edge
  parts.push({ geo: B(1.2, 0.5, 1.2), color: CONCRETE, x: -26 * BS, y: 0.25, z: 86 * BS });
  parts.push({ geo: C(0.12, 9.0, 8), color: SILVER, x: -26 * BS, y: 4.75, z: 86 * BS });
  return parts;
}

// --- public entry ------------------------------------------------------------
export function buildPublicAirports(scene, hubs) {
  const byId = {};
  const fleets = {};       // id -> [airliner groups parked here] (filled by main.js)
  const socks = [];        // { mesh, base, phase }
  const beacons = [];      // { mesh, phase } — blinking tower light
  const carousels = [];    // { belt, speed } — spinning baggage claim
  const walkers = [];      // { mesh, ax, az, bx, bz, baseY, u, dir, speed } — strolling people
  const amenities = [];    // LEGO store, vending, arcade, café

  hubs.forEach((hub, i) => {
    const gy = heightAt(hub.x, hub.z);
    const yaw = hub.yaw;
    const { FX, AX, SX, BX, ZL } = TERM;
    const TWX = FX + 2, TWZ = -ZL * 0.85;

    const field = staticMesh(bigFieldParts());
    field.position.set(hub.x, gy, hub.z);
    field.rotation.y = yaw;
    field.matrixAutoUpdate = false;
    field.updateMatrix();
    scene.add(field);

    // runway edge + threshold lights, and a rotating beacon atop the tower
    addRunwayLights(hub.x, gy, hub.z, yaw, { halfLen: 104 * BS, halfWidth: 14 * BS, spacing: 12 });
    const [tbx, tbz] = lw(hub.x, hub.z, yaw, TWX, TWZ);
    addTowerBeacon(scene, tbx, gy + 30, tbz, { r: 1.3 });

    // walkables: runway, taxiway, apron, and the whole terminal floor (walk-in!)
    addWalkable(hub.x, hub.z, yaw, 15 * BS, 110 * BS, gy + 0.26);
    const [txx, txz] = lw(hub.x, hub.z, yaw, 26 * BS, 0);
    addWalkable(txx, txz, yaw, 6.5 * BS, 105 * BS, gy + 0.26);
    const [apx, apz] = lw(hub.x, hub.z, yaw, 67 * BS, 0);
    addWalkable(apx, apz, yaw, 39 * BS, 60 * BS, gy + 0.26);
    const [tfx0, tfz0] = lw(hub.x, hub.z, yaw, FX, 0);
    addWalkable(tfx0, tfz0, yaw, (BX - AX) / 2 + 1, ZL, gy + 0.3);   // terminal interior

    // blockers: every terminal wall segment (with its doorways) + the tower base
    for (const s of TERM_WALLS) {
      const [wx, wz] = lw(hub.x, hub.z, yaw, s.x, s.z);
      if (s.axis === 'z') addBlocker(wx, wz, yaw, 0.3, s.len / 2, gy + 0.3 + s.h);
      else addBlocker(wx, wz, yaw, s.len / 2, 0.3, gy + 0.3 + s.h);
    }
    const [twx, twz] = lw(hub.x, hub.z, yaw, TWX, TWZ);
    addBlocker(twx, twz, yaw, 3.0, 3.0, gy + 25);
    // LEGO store mass (landside north wing)
    {
      const [lx, lz] = lw(hub.x, hub.z, yaw, BX - 2, ZL * 0.55);
      addBlocker(lx, lz, yaw, 5.2, 6.2, gy + 5);
    }

    // the city sign, mounted high on the terminal facade facing the apron
    const sign = citySign(hub.city);
    sign.scale.set(1.8, 1.8, 1);
    const [sgx, sgz] = lw(hub.x, hub.z, yaw, AX - 0.2, 0);
    sign.position.set(sgx, gy + 14, sgz);
    sign.rotation.y = yaw - Math.PI / 2;
    scene.add(sign);

    // swaying windsock
    const sock = new THREE.Mesh(sockGeo(), PART_MAT);
    sock.castShadow = true;
    const [skx, skz] = lw(hub.x, hub.z, yaw, -26 * BS, 86 * BS);
    sock.position.set(skx, gy + 9.2, skz);
    sock.rotation.order = 'YXZ';
    scene.add(sock);
    socks.push({ mesh: sock, base: yaw + 0.8, phase: i * 2.1 });

    // blinking red beacon on the tower
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3322 }));
    const [bcx, bcz] = lw(hub.x, hub.z, yaw, TWX, TWZ);
    beacon.position.set(bcx, gy + 29.5, bcz);
    scene.add(beacon);
    beacons.push({ mesh: beacon, phase: i });

    // DEPARTURES board hung in the landside hall
    const board = makeDeparturesBoard();
    board.mesh.scale.set(1.5, 1.5, 1);
    const [dbx, dbz] = lw(hub.x, hub.z, yaw, BX - 6, 0);
    board.mesh.position.set(dbx, gy + 8.5, dbz);
    board.mesh.rotation.y = yaw + Math.PI / 2;
    scene.add(board.mesh);

    // baggage-claim carousel
    const car = buildCarousel();
    const [cax, caz] = lw(hub.x, hub.z, yaw, BX - 5, -ZL * 0.2);
    car.group.position.set(cax, gy + 0.3, caz);
    car.group.rotation.y = yaw;
    car.group.scale.set(1.4, 1.4, 1.4);
    scene.add(car.group);
    carousels.push({ belt: car.belt, speed: 0.5 });

    // SECURITY banner over the checkpoint lane
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.6), securityMat());
    const [sbx, sbz] = lw(hub.x, hub.z, yaw, SX + 0.4, 0);
    banner.position.set(sbx, gy + 7.2, sbz);
    banner.rotation.y = yaw + Math.PI / 2;
    scene.add(banner);

    // a "GATE n" sign at each gate
    GATE_Z.forEach((gz, gi) => {
      const gsign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), gateSignMat(gi + 1));
      const [gsx, gsz] = lw(hub.x, hub.z, yaw, AX + 3, gz);
      gsign.position.set(gsx, gy + 6.5, gsz);
      gsign.rotation.y = yaw + Math.PI / 2;
      scene.add(gsign);
    });

    // LEGO STORE sign
    {
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#f2c12e'; ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 112);
      ctx.fillStyle = '#c8102e';
      ctx.font = 'bold 58px Arial Black, Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('LEGO STORE', 256, 68);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const lsign = new THREE.Mesh(
        B(8, 1.8, 0.2),
        [
          new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
          new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
          new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
          new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
          new THREE.MeshLambertMaterial({ map: tex }),
          new THREE.MeshLambertMaterial({ map: tex }),
        ],
      );
      const [lsx, lsz] = lw(hub.x, hub.z, yaw, BX - 2, ZL * 0.55 - 6.2);
      lsign.position.set(lsx, gy + 5.5, lsz);
      lsign.rotation.y = yaw;
      scene.add(lsign);
    }

    // people strolling (more paths so the terminal feels busy)
    const WALK = [
      { a: [BX - 5, -ZL * 0.15], b: [BX - 5, ZL * 0.15], shirt: 0xb5471f, y: 0.3 },
      { a: [AX + 5, -ZL * 0.4], b: [AX + 5, ZL * 0.4], shirt: 0x2e7d46, y: 0.3 },
      { a: [67 * BS, -20 * BS], b: [67 * BS, 40 * BS], shirt: 0x6b4f9a, y: 0.26 },
      { a: [BX - 8, -ZL * 0.55], b: [BX - 8, ZL * 0.4], shirt: 0xe05ba0, y: 0.3 },
      { a: [AX + 12, -ZL * 0.3], b: [AX + 12, ZL * 0.35], shirt: 0x1f78d1, y: 0.3 },
      { a: [SX - 2, -ZL * 0.2], b: [SX - 2, ZL * 0.25], shirt: 0xf2812e, y: 0.3 },
      { a: [BX - 12, -ZL * 0.65], b: [BX - 4, -ZL * 0.65], shirt: 0xff6fb5, y: 0.3 },
    ];
    WALK.forEach((w, wi) => {
      const mesh = buildPerson(w.shirt);
      const [ax, az] = lw(hub.x, hub.z, yaw, w.a[0], w.a[1]);
      const [bx, bz] = lw(hub.x, hub.z, yaw, w.b[0], w.b[1]);
      mesh.position.set(ax, gy + w.y, az);
      scene.add(mesh);
      walkers.push({ mesh, ax, az, bx, bz, baseY: gy + w.y, u: (i * 3 + wi) * 0.21 % 1, dir: 1, speed: 1.3 + wi * 0.2 });
    });

    // amenity spots
    const amenity = (lx, lz, kind, label) => {
      const [x, z] = lw(hub.x, hub.z, yaw, lx, lz);
      amenities.push({ x, z, r: 6, kind, label, airport: hub.name });
    };
    amenity(BX - 2, ZL * 0.55 - 2, 'lego', '🧱 Press E — LEGO Store!');
    amenity(BX - 3, -ZL * 0.35, 'vending', '🥤 Press E — vending machine');
    amenity(BX - 5, -ZL * 0.55, 'arcade', '🕹 Press E — play the airport arcade');
    amenity(BX - 5, ZL * 0.25, 'cafe', '☕ Press E — airport café');
    amenity(BX - 2, -ZL * 0.72, 'gift', '🎁 Press E — airport gift shop');
    amenity(BX - 8, ZL * 0.05, 'news', '📰 Press E — newsstand');
    amenity(BX - 7, ZL * 0.12, 'info', 'ℹ Press E — information desk');
    amenity(BX - 12, -ZL * 0.5, 'play', '🧸 Press E — kids play corner');

    // gate positions (where airliners park), nose toward the terminal
    const gates = GATE_Z.map((gz) => {
      const [gx, gpz] = lw(hub.x, hub.z, yaw, 90 * BS * 0.95, gz);
      return { x: gx, z: gpz, yaw: yaw + Math.PI / 2 };
    });
    const [tfx, tfz] = lw(hub.x, hub.z, yaw, 60 * BS * 0.9, 0);
    const [cwx, cwz] = lw(hub.x, hub.z, yaw, 72 * BS * 0.9, -4 * BS);
    const [secx, secz] = lw(hub.x, hub.z, yaw, SX, 0);
    const [r0x, r0z] = lw(hub.x, hub.z, yaw, 0, -110 * BS);
    const [r1x, r1z] = lw(hub.x, hub.z, yaw, 0, 110 * BS);

    fleets[hub.id] = [];
    byId[hub.id] = {
      x: hub.x, z: hub.z, y: gy, yaw, city: hub.city, name: hub.name,
      gates, gate: gates[0], slots: gates,
      runStart: { x: r0x, z: r0z }, runEnd: { x: r1x, z: r1z },
      terminalFront: { x: tfx, z: tfz }, crew: { x: cwx, z: cwz },
      security: { x: secx, z: secz }, board,
    };
  });

  let t = 0;
  function update(dt) {
    t += dt;
    for (const s of socks) {
      s.mesh.rotation.y = s.base + Math.sin(t * 0.7 + s.phase) * 0.5 + Math.sin(t * 2.3 + s.phase * 2) * 0.08;
      s.mesh.rotation.x = 0.42 + Math.sin(t * 1.6 + s.phase) * 0.13;
    }
    for (const b of beacons) {
      const on = Math.sin(t * 3 + b.phase) > 0.4;
      b.mesh.visible = on;
    }
    for (const c of carousels) c.belt.rotation.y += dt * c.speed;
    for (const w of walkers) {
      const len = Math.max(1, Math.hypot(w.bx - w.ax, w.bz - w.az));
      w.u += w.dir * w.speed * dt / len;
      if (w.u >= 1) { w.u = 1; w.dir = -1; } else if (w.u <= 0) { w.u = 0; w.dir = 1; }
      const x = w.ax + (w.bx - w.ax) * w.u, z = w.az + (w.bz - w.az) * w.u;
      w.mesh.position.set(x, w.baseY + Math.abs(Math.sin(t * 5 + w.u * 12)) * 0.05, z);
      w.mesh.rotation.y = Math.atan2((w.bx - w.ax) * w.dir, (w.bz - w.az) * w.dir);
    }
  }

  // build a fresh public airliner (cycles body types + airline liveries)
  let made = 0;
  function makeAirliner(idx) {
    const i = idx == null ? made++ : idx;
    const liv = LIVERIES[i % LIVERIES.length];
    const type = AIRLINER_TYPES[i % AIRLINER_TYPES.length];
    const group = type.make(liv);
    attachPlaneLights(group);
    group.userData.planeName = `${liv.name} ${type.typeName}`;
    group.userData.airline = liv.id;
    group.userData.airlinerType = type.typeName;
    group.userData.cruise = type.cruise;
    group.rotation.order = 'YXZ';
    scene.add(group);
    // spin turboprop blades if present
    group.traverse((o) => {
      if (o.userData && o.userData.spinProp) {
        propSpinners.push({ mesh: o, speed: 18 + (i % 5) });
      }
    });
    return group;
  }

  const propSpinners = [];
  const _prevUpdate = update;
  // wrap update to spin prop airliner blades
  function updateWithProps(dt) {
    _prevUpdate(dt);
    for (let i = 0; i < propSpinners.length; i++) {
      propSpinners[i].mesh.rotation.z += dt * propSpinners[i].speed;
    }
  }

  return {
    byId, fleets, amenities, update: updateWithProps, makeAirliner,
    liveries: LIVERIES, types: AIRLINER_TYPES,
  };
}
