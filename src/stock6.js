// stock6.js — Jack's freight fleet: the Big Red Freight and the Texas Northern
// (a Norfolk Southern-style black thoroughbred, renamed for Texas).
// Convention: car forward = +Z, origin at railhead level, y up.
import * as THREE from 'three';
import { buildBoxcar, buildCoveredHopper, buildOpenHopper } from './freightcars.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, wideCabNose } from './shapes.js';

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
const wheelMat = WHEEL_MAT;

function bodyMesh(parts) {
  const mesh = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  mesh.castShadow = true;
  return mesh;
}

function addBogie(group, wheels, z, wheelR = 0.4, opts) {
  addRealBogie(group, wheels, z, wheelR, opts);   // gfx/trainkit.js: real truck + profiled wheelsets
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
  return buildRoadDiesel({ length: 13, bogieSpacing: 8.8, color: RED, accent: WHITE, axles: 6, number: '5501' });
}

// red covered hopper with roof hatches and three bottom chutes
export function buildRedHopper() {
  return buildCoveredHopper(RED, '62044', 8);
}

// ============================= TEXAS NORTHERN ===============================
// the black thoroughbred: wide-cab SD70, white stripe, horse-head banner
export function buildTNLoco() {
  return buildRoadDiesel({ length: 13, bogieSpacing: 8.8, color: TN_BLACK, accent: WHITE, cab: 'wide', axles: 6, number: '7044' });
}

// black open hopper heaped with Texas lignite coal
export function buildTNCoalHopper(i = 0) {
  return buildOpenHopper(TN_BLACK, i % 2 ? '71561' : '71560', 8, 0x15161a);
}

// gray covered grain hopper in Texas Northern paint
export function buildTNGrainHopper() {
  return buildCoveredHopper(TN_GRAY, '48212', 8);
}

// black boxcar wearing the full thoroughbred banner
export function buildTNBoxcar() {
  return buildBoxcar(TN_BLACK);
}
