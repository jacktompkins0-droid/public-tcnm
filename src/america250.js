// america250.js — the Liberty Bullet: an America-250 (Semiquincentennial)
// celebration train that auto-circulates the main line each summer, June 18 → July 7.
//
// Built on the New Braunfels Bullet chassis (the streamlined Hudson from
// stock5.js) repainted in Old-Glory red/white/blue, hauling a Liberty Bell &
// Statue flatcar, an open parade car, a star-bunted coach, and a fireworks car.
//
// Same car contract as the rest of the fleet: car forward = +Z, origin at
// railhead level, y up. Animated extras (fluttering flags, night running
// lights, fireworks mortars) are tagged onto group.userData and ticked by the
// buildAmerica250Fx() controller from main.js's frame loop.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { roofGeo, taperBoxGeo, domeGeo } from './shapes.js';
import { buildHudson, buildHudsonTender, buildHudsonCoach } from './stock5.js';
import { patrioticHorn } from './audio.js';

// ----------------------------------------------------------------------------
// Old-Glory palette
const RED = 0xb22234, WHITE = 0xf4f4f6, NAVY = 0x3c3b6e, GOLD = 0xd8aa3a;
const BLACK = 0x232326, STEEL = 0x6a6f78, BRONZE = 0xb0883a, LIBERTY = 0x6fae93;
const WOOD = 0x6b3a23;
const BUNTING = [RED, WHITE, NAVY];

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const CONE = (r, h, seg = 10) => new THREE.CylinderGeometry(0.001, r, h, seg);
const sphereGeo = new THREE.SphereGeometry(0.5, 9, 7);

// ----------------------------------------------------------------------------
// shared geometry & the standard bogie (mirrors stock5.js)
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
  group.add(bodyMesh([{ geo: B(1.7, 0.35, 2.2), color: BLACK, y: wheelR + 0.25, z }]));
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

// ----------------------------------------------------------------------------
// a flat 5-pointed star (faces +Z by default), cached
let _starGeo = null;
function starGeo() {
  if (_starGeo) return _starGeo;
  const s = new THREE.Shape();
  const spikes = 5, outer = 0.5, inner = 0.21;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  _starGeo = new THREE.ShapeGeometry(s);
  return _starGeo;
}
const starMat = new THREE.MeshBasicMaterial({ color: WHITE, side: THREE.DoubleSide });
const goldStarMat = new THREE.MeshBasicMaterial({ color: GOLD, side: THREE.DoubleSide });
// a white star on a car flank, facing outward (side = +1 right / -1 left)
function addStar(group, side, x, y, z, scale = 0.5, mat = starMat) {
  const m = new THREE.Mesh(starGeo(), mat);
  m.position.set(side * x, y, z);
  m.rotation.y = side * Math.PI / 2;
  m.scale.setScalar(scale);
  group.add(m);
}

// alternating red/white/blue bunting fans hung along a rail (merged to one mesh)
function addBunting(group, xOff, y, z0, z1, step = 0.5) {
  const parts = [];
  const n = Math.max(1, Math.round((z1 - z0) / step));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const z = z0 + i * step;
      parts.push({ geo: CONE(0.17, 0.36, 4), color: BUNTING[i % 3], x: side * xOff, y, z, rx: Math.PI });
    }
  }
  group.add(bodyMesh(parts));
}

// a small US flag on a pole; the cloth is a separate mesh so the fx can flutter it
let _flagMat = null;
function flagMat() {
  if (!_flagMat) _flagMat = new THREE.MeshLambertMaterial({ map: usFlagTexture(), side: THREE.DoubleSide });
  return _flagMat;
}
const poleMat = new THREE.MeshLambertMaterial({ color: 0xcfd3da });
const finialMat = new THREE.MeshLambertMaterial({ color: GOLD });
function addFlag(group, flags, x, y, z, len = 1.0) {
  const poleH = len + 0.55;
  const pole = new THREE.Mesh(C(0.04, poleH, 6), poleMat);
  pole.position.set(x, y + poleH / 2, z);
  group.add(pole);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), finialMat);
  fin.position.set(x, y + poleH, z);
  group.add(fin);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.9, len * 0.56), flagMat());
  cloth.position.set(x, y + poleH - 0.28, z + len * 0.45);
  cloth.rotation.y = Math.PI / 2;          // lie along the car (flies down +Z)
  group.add(cloth);
  flags.push({ cloth, phase: flags.length * 1.6 });
}

// a glowing running-light bulb (always self-lit; the fx fades it by day)
function addRunLight(group, lights, x, y, z, color = 0xfff2c0, r = 0.085) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 5),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
  m.position.set(x, y, z);
  group.add(m);
  lights.push(m);
}
// a string of warm/red/blue bulbs along an eave on both sides
function addLightString(group, lights, xOff, y, z0, z1, step = 0.7) {
  const cols = [0xfff2c0, 0xff5a4d, 0x6f9bff];
  const n = Math.max(1, Math.round((z1 - z0) / step));
  for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
    addRunLight(group, lights, side * xOff, y, z0 + i * step, cols[i % 3]);
  }
}

// ----------------------------------------------------------------------------
// canvas textures (drawn once, cached)
function cStar(ctx, cx, cy, r, spikes = 5) {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const rr = i % 2 === 0 ? r : r * 0.42;
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath(); ctx.fill();
}

let _flagTex = null;
function usFlagTexture() {
  if (_flagTex) return _flagTex;
  const cv = document.createElement('canvas'); cv.width = 228; cv.height = 120;
  const ctx = cv.getContext('2d');
  for (let i = 0; i < 13; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#f4f4f6';
    ctx.fillRect(0, i * (120 / 13), 228, 120 / 13 + 0.6);
  }
  ctx.fillStyle = '#3c3b6e'; ctx.fillRect(0, 0, 92, 65);
  ctx.fillStyle = '#fff';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
    cStar(ctx, 9 + c * 14 + (r % 2 ? 7 : 0), 8 + r * 12, 3.4);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  _flagTex = tex; return tex;
}

let _headTex = null;
function headboardTexture() {
  if (_headTex) return _headTex;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#1c1b3a'; ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = 12; ctx.strokeRect(10, 10, 236, 172);
  ctx.fillStyle = '#f4f4f6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px Arial Black, Arial, sans-serif';
  ctx.fillText('1776 · 2026', 128, 36);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 124px Arial Black, Arial, sans-serif';
  ctx.fillText('250', 128, 108);
  cStar(ctx, 30, 150, 13); cStar(ctx, 226, 150, 13);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  _headTex = tex; return tex;
}

const _banners = new Map();
function bannerTexture(text, sub) {
  const key = text + '|' + (sub || '');
  if (_banners.has(key)) return _banners.get(key);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#f4f4f6'; ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = '#b22234'; ctx.fillRect(0, 0, 1024, 24); ctx.fillRect(0, 168, 1024, 24);
  ctx.fillStyle = '#3c3b6e'; ctx.fillRect(0, 24, 168, 144);   // star canton
  ctx.fillStyle = '#fff';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cStar(ctx, 36 + c * 50, 56 + r * 40, 15);
  ctx.fillStyle = '#3c3b6e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + (sub ? 88 : 104) + 'px Arial Black, Arial, sans-serif';
  ctx.fillText(text, 596, sub ? 78 : 96);
  if (sub) { ctx.fillStyle = '#b22234'; ctx.font = 'bold 44px Arial, sans-serif'; ctx.fillText(sub, 596, 142); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  _banners.set(key, tex); return tex;
}

// a texture plane on each flank, facing outward (mirrors stock5's addHebBadges)
function addSidePanel(group, tex, y, z, w, h, xOff) {
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(s * xOff, y, z);
    p.rotation.y = s * Math.PI / 2;
    group.add(p);
  }
}

// ============================ THE LIBERTY BULLET ============================
// the NB Bullet Hudson chassis repainted Old-Glory red, with a glowing 250
// headboard, gold pinstripes, flank stars, cab-roof flags and running lights.
export function buildLibertyHudson() {
  const c = buildHudson({ body: RED, trim: NAVY, stripe: WHITE });
  const g = c.group;
  // gold pinstripes bracketing the white speed stripe, wrapping the nose
  g.add(bodyMesh([
    { geo: B(2.17, 0.05, 8.6), color: GOLD, y: 2.0, z: 0.6 },
    { geo: B(2.17, 0.05, 8.6), color: GOLD, y: 1.71, z: 0.6 },
    { geo: B(1.71, 0.05, 1.3), color: GOLD, y: 2.0, z: 5.15 },
  ]));
  // white stars marching along each flank of the casing
  for (const s of [-1, 1]) for (const z of [2.4, 0.6, -1.2]) addStar(g, s, 1.07, 2.5, z, 0.42);
  // the glowing "250" headboard on the nose
  const hb = new THREE.Mesh(B(1.5, 1.05, 0.12), new THREE.MeshBasicMaterial({ map: headboardTexture() }));
  hb.position.set(0, 2.6, 5.96);
  g.add(hb);
  g.add(bodyMesh([{ geo: B(1.66, 1.2, 0.08), color: GOLD, y: 2.6, z: 5.9 }]));  // gold frame behind
  // flags flying from the cab-roof corners
  const flags = [];
  addFlag(g, flags, 0.75, 3.7, -3.9, 0.9);
  addFlag(g, flags, -0.75, 3.7, -3.9, 0.9);
  // warm running lights along both running boards (lit at night)
  const runLights = [];
  addLightString(g, runLights, 1.18, 1.55, -3.4, 4.2, 0.85);
  addRunLight(g, runLights, 0, 2.6, 6.04, 0xfff2c0, 0.12);   // headlamp glow accent
  g.userData.flags = flags;
  g.userData.runLights = runLights;
  return c;   // unchanged descriptor: isLoco, isSteam, cabPos, stack, etc.
}

export function buildLibertyTender() {
  const c = buildHudsonTender({ body: RED, trim: NAVY, stripe: WHITE });
  const g = c.group;
  // a proud US flag on each flank, plus gold trim
  addSidePanel(g, usFlagTexture(), 2.4, 0, 4.2, 1.5, 1.32);
  g.add(bodyMesh([{ geo: B(2.63, 0.05, 7.42), color: GOLD, y: 2.0 }]));
  const runLights = [];
  addLightString(g, runLights, 1.22, 1.6, -2.6, 2.6, 0.9);
  g.userData.runLights = runLights;
  return c;
}

// ============================ LIBERTY FLATCAR ==============================
// a parade float: the Liberty Bell on a yoke at one end, a Statue of Liberty at
// the other, and a star-spangled "AMERICA 250" sign across the middle.
export function buildLibertyFlatcar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.7, 0.5, 12), color: NAVY, y: 1.0 },                 // deck
    { geo: B(2.78, 0.18, 12.04), color: GOLD, y: 0.78 },           // sill
  ];
  // low stake rails around the deck edge
  for (const s of [-1, 1]) for (const z of [-5, -3, -1, 1, 3, 5]) {
    parts.push({ geo: B(0.14, 0.5, 0.14), color: STEEL, x: s * 1.32, y: 1.5, z });
  }
  const deckTop = 1.25;

  // --- the Liberty Bell on a timber yoke (z = -3.4) ---
  const bz = -3.4;
  parts.push({ geo: B(0.18, 1.3, 0.18), color: WOOD, x: 0.95, y: deckTop + 0.65, z: bz });
  parts.push({ geo: B(0.18, 1.3, 0.18), color: WOOD, x: -0.95, y: deckTop + 0.65, z: bz });
  parts.push({ geo: B(2.3, 0.24, 0.26), color: WOOD, y: deckTop + 1.3, z: bz });          // headstock
  // bell: domed crown + flaring body + lip ring, hung under the beam
  parts.push({ geo: domeGeo(0.5, 12), color: BRONZE, y: deckTop + 0.95, z: bz });
  parts.push({ geo: new THREE.CylinderGeometry(0.5, 1.0, 1.35, 16), color: BRONZE, y: deckTop + 0.55, z: bz });
  parts.push({ geo: C(1.04, 0.18, 16), color: 0x8f6b22, y: deckTop + 0.0, z: bz });        // lip
  parts.push({ geo: B(0.06, 0.85, 0.06), color: 0x2a2218, x: 0.18, y: deckTop + 0.45, z: bz + 0.98, rz: 0.22 }); // the crack

  // --- Statue of Liberty (z = +3.4) on a stone pedestal ---
  const sz = 3.4;
  parts.push({ geo: B(0.85, 0.5, 0.85), color: 0x8d8a82, y: deckTop + 0.25, z: sz });       // pedestal
  parts.push({ geo: CONE(0.5, 1.5, 12), color: LIBERTY, y: deckTop + 1.25, z: sz });         // robe
  parts.push({ geo: B(0.42, 0.55, 0.32), color: LIBERTY, y: deckTop + 1.75, z: sz });        // torso
  parts.push({ geo: sphereGeo, color: LIBERTY, y: deckTop + 2.18, z: sz, sx: 0.18, sy: 0.2, sz: 0.18 }); // head
  for (let i = 0; i < 7; i++) {                                                              // crown spikes
    const a = (i / 6 - 0.5) * Math.PI;
    parts.push({ geo: CONE(0.04, 0.2, 4), color: LIBERTY, x: Math.sin(a) * 0.22, y: deckTop + 2.34, z: sz + Math.cos(a) * 0.05 });
  }
  parts.push({ geo: B(0.1, 0.55, 0.1), color: LIBERTY, x: 0.34, y: deckTop + 2.15, z: sz, rz: -0.5 }); // raised arm
  parts.push({ geo: B(0.27, 0.34, 0.06), color: 0xdcd6c2, x: -0.3, y: deckTop + 1.7, z: sz }); // tablet
  group.add(bodyMesh(parts));
  // the torch flame (self-lit)
  const torch = new THREE.Mesh(CONE(0.13, 0.34, 8), new THREE.MeshBasicMaterial({ color: 0xffb43a }));
  torch.position.set(0.58, deckTop + 2.55, sz);
  group.add(torch);
  group.userData.torch = torch;

  // --- the center "AMERICA 250" sign board, readable from both sides ---
  group.add(bodyMesh([
    { geo: B(0.2, 1.4, 0.2), color: STEEL, x: 0.95, y: deckTop + 1.6, z: 0 },
    { geo: B(0.2, 1.4, 0.2), color: STEEL, x: -0.95, y: deckTop + 1.6, z: 0 },
  ]));
  const signMat = new THREE.MeshLambertMaterial({ map: bannerTexture('AMERICA 250', '1776 ★ 2026') });
  const sign = new THREE.Mesh(B(0.1, 1.0, 4.6), signMat);
  sign.position.set(0, deckTop + 2.1, 0);
  group.add(sign);

  addBunting(group, 1.3, 1.5, -5.2, 5.2);
  addBogie(group, wheels, 4.6, 0.42);
  addBogie(group, wheels, -4.6, 0.42);
  return { group, wheels, length: 12, bogieSpacing: 9.2, topY: deckTop + 2.9 };
}

// ============================ OPEN PARADE CAR ==============================
// an open observation car: low candy-striped sides, heavy bunting, corner flags
// and a crowd of star-spangled spectators waving little flags.
function makeSpectator(shirt) {
  return new THREE.Mesh(mergeParts([
    { geo: B(0.58, 0.78, 0.48), color: shirt, y: 0.39 },
    { geo: sphereGeo, color: 0xe8b58a, y: 1.02, sx: 0.5, sy: 0.52, sz: 0.5 },   // head
    { geo: B(0.52, 0.26, 0.5), color: 0x2a2a30, y: 1.32 },                       // hair
    { geo: B(0.035, 0.5, 0.035), color: 0xb8860b, x: 0.34, y: 1.05, z: 0.16 },   // flag stick
    { geo: B(0.02, 0.2, 0.32), color: WHITE, x: 0.34, y: 1.32, z: 0.32 },        // flag cloth
  ]), PART_MAT);
}
export function buildParadeCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.6, 0.5, 12), color: WHITE, y: 1.0 },                 // deck
    { geo: B(2.66, 0.18, 12.04), color: GOLD, y: 0.78 },           // sill
  ];
  parts.push({ geo: B(0.16, 1.0, 12), color: NAVY, x: 1.3, y: 1.75 });   // open sides
  parts.push({ geo: B(0.16, 1.0, 12), color: RED, x: -1.3, y: 1.75 });
  for (const e of [-1, 1]) parts.push({ geo: B(2.6, 1.0, 0.16), color: NAVY, y: 1.75, z: e * 5.9 });
  // a navy belt rail carrying white stars down each side
  group.add(bodyMesh(parts));
  for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) addStar(group, s, 1.32, 1.8, i * 1.3, 0.34);

  // heavy bunting along the top rail and corner flags
  addBunting(group, 1.3, 2.3, -5.5, 5.5);
  const flags = [];
  for (const [fx, fz] of [[1.15, 5.6], [-1.15, 5.6], [1.15, -5.6], [-1.15, -5.6]]) addFlag(group, flags, fx, 2.3, fz, 0.95);
  group.userData.flags = flags;

  // a crowd along the open sides, turned to wave out at the world
  let ci = 0;
  const shirts = [RED, WHITE, NAVY];
  for (let i = 0; i < 6; i++) {
    const z = -4.0 + i * 1.6;
    for (const s of [-1, 1]) {
      if ((i + (s < 0 ? 0 : 1)) % 2 === 0) continue;
      const p = makeSpectator(shirts[ci % 3]);
      p.position.set(s * 0.78, 1.25, z);
      p.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(p);
      ci++;
    }
  }
  // night running lights along the rails
  const runLights = [];
  addLightString(group, runLights, 1.28, 2.55, -5.0, 5.0, 0.8);
  group.userData.runLights = runLights;

  addBogie(group, wheels, 4.6, 0.42);
  addBogie(group, wheels, -4.6, 0.42);
  return { group, wheels, length: 12, bogieSpacing: 9.2, topY: 3.2, seat: { x: 1.1, y: 1.35, z: 5.6 } };
}

// ============================ LIBERTY COACH ================================
// the NB Bullet coach in red/white/blue with a star band, an AMERICA 250 banner
// under the windows, roof flags and eave lights.
export function buildLibertyCoach() {
  const c = buildHudsonCoach({ body: RED, trim: NAVY, stripe: WHITE, band: NAVY });
  const g = c.group;
  // white stars across the navy window band
  for (const s of [-1, 1]) for (let i = -4; i <= 4; i++) addStar(g, s, 1.31, 2.85, i * 1.2, 0.3);
  // banner under the windows + gold trim line
  addSidePanel(g, bannerTexture('AMERICA 250', '1776 ★ 2026'), 2.1, 0, 9.0, 0.78, 1.31);
  g.add(bodyMesh([{ geo: B(2.67, 0.05, 11.62), color: GOLD, y: 2.0 }]));
  // a flag at each roof corner
  const flags = [];
  for (const fz of [5.4, -5.4]) for (const fx of [0.7, -0.7]) addFlag(g, flags, fx, 3.7, fz, 0.85);
  g.userData.flags = flags;
  const runLights = [];
  addLightString(g, runLights, 1.34, 3.5, -5.2, 5.2, 0.85);
  g.userData.runLights = runLights;
  return c;   // keeps the coach seat for riding
}

// ============================ FIREWORKS CAR ================================
// a steel gondola of mortar tubes at the tail. The fx reads group.userData.mortars
// (tube-mouth launch points, car-local) and lobs shells from a random tube.
export function buildFireworksCar() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [
    { geo: B(2.5, 0.4, 10), color: BLACK, y: 1.05 },               // frame
    { geo: B(2.6, 1.3, 9.4), color: NAVY, y: 1.85 },               // tub body
    { geo: B(2.66, 0.2, 9.44), color: GOLD, y: 1.3 },              // sill stripe
    { geo: B(2.66, 0.18, 9.44), color: RED, y: 2.42 },            // top rail
    { geo: B(2.3, 0.2, 9.0), color: 0x3a3a40, y: 2.4 },           // deck floor inside
  ];
  // a rack of mortar tubes, mouths pointing up
  const mortars = [];
  let k = 0;
  for (const x of [-0.8, 0, 0.8]) for (const z of [-2.6, 0, 2.6]) {
    const top = 2.5 + ((k % 3) * 0.18);
    parts.push({ geo: C(0.18, 1.2, 8), color: 0x15151a, x, y: 1.9, z });    // tube
    parts.push({ geo: C(0.2, 0.12, 8), color: GOLD, x, y: top, z });        // muzzle band
    mortars.push({ x, y: top + 0.1, z });
    k++;
  }
  group.add(bodyMesh(parts));
  // a "FIREWORKS" caution banner + bunting
  addSidePanel(group, bannerTexture('★ FIREWORKS ★'), 1.9, 0, 7.0, 0.7, 1.34);
  addBunting(group, 1.32, 2.42, -4.2, 4.2);
  const runLights = [];
  addLightString(group, runLights, 1.3, 2.55, -4.0, 4.0, 0.8);
  group.userData.runLights = runLights;
  group.userData.mortars = mortars;

  addBogie(group, wheels, 3.6, 0.4);
  addBogie(group, wheels, -3.6, 0.4);
  return { group, wheels, length: 10, bogieSpacing: 7.2, topY: 3.0 };
}

// ----------------------------------------------------------------------------
// the full consist, front (loco) to back (fireworks car)
export function buildAmerica250Consist() {
  return [
    buildLibertyHudson(),
    buildLibertyTender(),
    buildLibertyFlatcar(),
    buildParadeCar(),
    buildLibertyCoach(),
    buildFireworksCar(),
  ];
}

// ----------------------------------------------------------------------------
// the celebration window: June 18 → July 7 (recurs every year, headlining 2026)
export function isAmerica250Season(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 6) return day >= 18;
  if (m === 7) return day <= 7;
  return false;
}

// ============================================================================
// FX controller: flutters every flag, lights the train at night, and lobs
// red/white/blue/gold fireworks from the tail car that burst above & behind the
// train. Tick update(dt, trains, camPos, dayness) each frame; self-cleans.
const _wp = new THREE.Vector3();
const _back = new THREE.Vector3();

export function buildAmerica250Fx(scene) {
  const N = 560;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const fuse = new Float32Array(N);          // > 0 → still a rising rocket
  const shellOf = new Int8Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -1000;
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const colAttr = new THREE.BufferAttribute(col, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);
  const mat = new THREE.PointsMaterial({
    size: 0.85, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);

  const SHELLS = [new THREE.Color(0xff3b30), new THREE.Color(0xf4f4f6), new THREE.Color(0x4f7dff), new THREE.Color(0xffd23e)];
  const GOLDC = new THREE.Color(0xffcf4d);
  let next = 0, active = 0, time = 0, launchAcc = 0, shellIx = 0, hornCd = 0;

  function alloc() {
    const i = next; next = (next + 1) % N;
    if (life[i] <= 0) active++;
    return i;
  }
  function spark(x, y, z, vx, vy, vz, c, lifeS) {
    const i = alloc(), j = i * 3;
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
    vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
    col[j] = c.r; col[j + 1] = c.g; col[j + 2] = c.b;
    life[i] = lifeS; fuse[i] = 0;
  }
  function rocket(x, y, z, vx, vy, vz, shell) {
    const i = alloc(), j = i * 3;
    pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
    vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz;
    col[j] = 1; col[j + 1] = 0.86; col[j + 2] = 0.42;        // gold trail dot
    life[i] = 3.2; fuse[i] = 0.85 + Math.random() * 0.4; shellOf[i] = shell;
  }
  function detonate(x, y, z, shell) {
    const base = SHELLS[shell] || SHELLS[0];
    const n = 48;
    for (let kk = 0; kk < n; kk++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u);
      const sp = 5 + Math.random() * 6;
      const c = (kk % 6 === 0) ? GOLDC : base;
      spark(x, y, z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, c, 1.0 + Math.random() * 0.9);
    }
  }
  // a manual burst (e.g. when the train is summoned/spotted)
  function burst(x, y, z, shell = 0) { detonate(x, y, z, shell % SHELLS.length); colAttr.needsUpdate = true; }

  function update(dt, trains, camPos, dayness) {
    if (dt > 0.1) dt = 0.1;
    time += dt; hornCd -= dt;
    const night = 1 - (dayness == null ? 1 : dayness);
    const lightLevel = 0.12 + 0.88 * Math.max(0, (night - 0.22) / 0.78);

    let entry = null;
    if (trains) for (const e of trains) { if (e.def && e.def.isAmerica250) { entry = e; break; } }

    if (entry) {
      // 1) flutter flags, light the train, find the launcher car
      let launcher = null, mortars = null;
      for (const car of entry.train.cars) {
        const ud = car.group.userData;
        if (ud.flags) for (const f of ud.flags) {
          f.cloth.rotation.z = Math.sin(time * 6 + f.phase) * 0.22;
          f.cloth.rotation.x = Math.sin(time * 4.3 + f.phase) * 0.12;
        }
        if (ud.runLights) for (const L of ud.runLights) L.material.opacity = lightLevel;
        if (ud.torch) ud.torch.scale.setScalar(0.85 + Math.sin(time * 11) * 0.18);
        if (ud.mortars) { launcher = car.group; mortars = ud.mortars; }
      }

      // 2) lob a fresh firework from the tail car (cadence eases off with distance)
      if (mortars && camPos) {
        const dist = launcher.position.distanceTo(camPos);
        if (dist < 950) {
          launchAcc += dt;
          const interval = 1.3 + (dist / 950) * 1.7;
          if (launchAcc >= interval) {
            launchAcc = 0;
            const m = mortars[(Math.random() * mortars.length) | 0];
            _wp.set(m.x, m.y, m.z).applyQuaternion(launcher.quaternion).add(launcher.position);
            _back.set(0, 0, -1).applyQuaternion(launcher.quaternion);   // car-rear in world space
            const shell = shellIx++ % SHELLS.length;
            rocket(_wp.x, _wp.y, _wp.z,
              _back.x * 3.5 + (Math.random() - 0.5) * 2.4, 17 + Math.random() * 4.5,
              _back.z * 3.5 + (Math.random() - 0.5) * 2.4, shell);
            colAttr.needsUpdate = true;
            // set the cooldown BEFORE sounding, so a horn that throws (e.g. the
            // audio context isn't unlocked yet) can never retry every frame.
            if (dist < 340 && hornCd <= 0) { hornCd = 11; try { patrioticHorn(); } catch (e) { /* audio not ready */ } }
          }
        }
      }
    }

    // 3) integrate rockets (rise → burst) and sparks (gravity + drag + fade)
    if (active > 0) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        const j = i * 3;
        life[i] -= dt;
        if (life[i] <= 0) { pos[j + 1] = -1000; active--; continue; }
        if (fuse[i] > 0) {
          fuse[i] -= dt;
          vel[j + 1] -= 4.0 * dt;
          pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
          if (fuse[i] <= 0) {
            const x = pos[j], y = pos[j + 1], z = pos[j + 2], sh = shellOf[i];
            pos[j + 1] = -1000; life[i] = 0; active--;       // retire the rocket…
            detonate(x, y, z, sh);                            // …and bloom the shell
          }
        } else {
          vel[j + 1] -= 6.6 * dt;
          vel[j] *= (1 - 0.55 * dt); vel[j + 2] *= (1 - 0.55 * dt);
          pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        }
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  return { update, burst, points };
}
