// airports.js — three little country airfields for the TCNM Railway.
// Each airport: asphalt runway with painted markings, parking apron, swaying
// windsock, control tower, open hangar (arched roof, blocker walls only),
// fuel drums, a welcome board, and a chunky high-wing prop plane parked at the
// gate (separate group — flight logic moves it later). Convention: airport and
// plane forward = +Z, oriented by yaw. One merged mesh per object.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { roofGeo, taperBoxGeo } from './shapes.js';
import { roadCarFleet } from './gfx/roadcar.js';
import { attachPlaneLights, addRunwayLights, addTowerBeacon } from './aviationlights.js';
import { buildShed, buildControlTower } from './gfx/shed.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { makeRig, dressRig } from './gfx/human.js';
import { addNightWindow } from './nightlife.js';

// --- shared palette & helpers ------------------------------------------------
const ASPHALT = 0x33343a;
const CONCRETE = 0x8e9095;
const WHITE = 0xe8e8e2;
const YELLOW = 0xd9b13b;
const STEEL = 0x6f7076;
const DARK = 0x2c2c30;
const CREAM = 0xf0e6c8;
const GLASS = 0x9fd8f0;
const WOOD = 0x5b4632;
const SILVER = 0xd2d4d8;
const ORANGE = 0xf07818;
const HANGAR_RED = 0xb04a32;
const DRUM_RED = 0xc23b22;
const WHEEL = 0x1a1a1d;

// bright livery per airport, cycled in order
const LIVERIES = [0xd93b2f, 0x1f78d1, 0xf2b211];
const LIVERY_NAMES = ['Red Prop Plane', 'Blue Prop Plane', 'Yellow Prop Plane'];

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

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
    { geo: C(0.32, 0.12, 8), color: DARK, rx: Math.PI / 2, z: 0.06 },                          // mouth ring
    { geo: new THREE.CylinderGeometry(0.22, 0.3, 0.6, 8), color: ORANGE, rx: Math.PI / 2, z: 0.36 },
    { geo: new THREE.CylinderGeometry(0.145, 0.22, 0.55, 8), color: 0xf2efe6, rx: Math.PI / 2, z: 0.935 },
    { geo: new THREE.CylinderGeometry(0.06, 0.145, 0.55, 8), color: ORANGE, rx: Math.PI / 2, z: 1.485 },
  ]);
  return _sockGeo;
}

// 'WELCOME TO <NAME>' painted board (canvas texture, like towns.js signs)
function boardMesh(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f4d7a';
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = '#f0e6c8'; ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 626, 146);
  ctx.fillStyle = '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('WELCOME TO', 320, 48);
  const nm = name.toUpperCase();
  ctx.font = `bold ${nm.length > 15 ? 46 : 54}px Georgia, serif`;
  ctx.fillText(nm, 320, 108);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x1f4d7a });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(6.4, 1.6, 0.16), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// --- the plane ----------------------------------------------------------------
// chunky high-wing prop plane, ~7m long, +Z = nose, origin at ground under wheels
function buildPlane(livery) {
  const group = new THREE.Group();
  const parts = [
    // fuselage cabin + cream stripe
    { geo: B(1.5, 1.5, 3.0), color: livery, y: 1.6, z: 0.8 },
    { geo: B(1.54, 0.3, 3.02), color: CREAM, y: 1.32, z: 0.8 },
    // nose cowl tapering forward, dark front plate
    { geo: taperBoxGeo(1.5, 1.5, 1.05, 1.0, 1.1), color: livery, y: 1.55, z: 2.85, rx: Math.PI / 2 },
    { geo: B(1.0, 0.95, 0.16), color: DARK, y: 1.5, z: 3.42 },
    // tail boom tapering back
    { geo: taperBoxGeo(1.4, 1.4, 0.55, 0.95, 2.7), color: livery, y: 1.7, z: -2.05, rx: -Math.PI / 2 },
    // swept fin + cream band, horizontal stabilizer with cream tips
    { geo: taperBoxGeo(0.16, 1.3, 0.14, 0.7, 1.6, -0.35), color: livery, y: 3.0, z: -2.85 },
    { geo: B(0.18, 0.36, 1.15), color: CREAM, y: 2.62, z: -2.8 },
    { geo: B(2.7, 0.14, 1.0), color: livery, y: 2.25, z: -3.0 },
    { geo: B(0.55, 0.16, 1.02), color: CREAM, x: 1.1, y: 2.25, z: -3.0 },
    { geo: B(0.55, 0.16, 1.02), color: CREAM, x: -1.1, y: 2.25, z: -3.0 },
    // high wing over the cabin, livery wingtips, slanted struts
    { geo: B(8.2, 0.22, 1.7), color: CREAM, y: 2.5, z: 0.9 },
    { geo: B(0.8, 0.24, 1.72), color: livery, x: 3.7, y: 2.5, z: 0.9 },
    { geo: B(0.8, 0.24, 1.72), color: livery, x: -3.7, y: 2.5, z: 0.9 },
    { geo: B(0.1, 1.9, 0.18), color: DARK, x: 1.42, y: 1.75, z: 1.2, rz: -0.8 },
    { geo: B(0.1, 1.9, 0.18), color: DARK, x: -1.42, y: 1.75, z: 1.2, rz: 0.8 },
    // windshield + side windows
    { geo: B(1.3, 0.7, 0.55), color: GLASS, y: 2.0, z: 1.95, rx: -0.35 },
    { geo: B(1.56, 0.55, 1.5), color: GLASS, y: 1.95, z: 0.7 },
    // rolling tricycle gear: sprung main legs, wheels, wheel pants, nosewheel
    { geo: B(0.1, 1.0, 0.2), color: DARK, x: 0.72, y: 0.62, z: 0.55, rz: -0.5 },
    { geo: B(0.1, 1.0, 0.2), color: DARK, x: -0.72, y: 0.62, z: 0.55, rz: 0.5 },
    { geo: C(0.3, 0.24, 10), color: WHEEL, x: 1.0, y: 0.3, z: 0.55, rz: Math.PI / 2 },
    { geo: C(0.3, 0.24, 10), color: WHEEL, x: -1.0, y: 0.3, z: 0.55, rz: Math.PI / 2 },
    { geo: B(0.3, 0.32, 0.66), color: livery, x: 1.0, y: 0.46, z: 0.55 },
    { geo: B(0.3, 0.32, 0.66), color: livery, x: -1.0, y: 0.46, z: 0.55 },
    { geo: B(0.12, 0.7, 0.12), color: DARK, y: 0.6, z: 2.6 },
    { geo: C(0.24, 0.2, 10), color: WHEEL, y: 0.24, z: 2.6, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  // spinner + two-blade prop, spins about +Z in update
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.22, 0.5, 8), color: livery, rx: Math.PI / 2, z: 0.26 },
    { geo: B(0.2, 2.6, 0.09), color: 0x26262a, z: 0.04 },
  ]);
  prop.position.set(0, 1.55, 3.45);
  group.add(prop);
  return { group, prop };
}

// --- the private jets ----------------------------------------------------------
// tail-logo textures, one shared material per brand
const _brandMats = {};
function brandTailMat(brand) {
  if (_brandMats[brand]) return _brandMats[brand];
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = brand === 'netjets' ? '#3d5a80' : '#27345c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(brand === 'netjets' ? 'NetJets' : 'NICHOLAS', 128, brand === 'netjets' ? 64 : 48);
  if (brand !== 'netjets') ctx.fillText('AIR', 128, 88);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _brandMats[brand] = new THREE.MeshLambertMaterial({ map: tex });
  return _brandMats[brand];
}

// sleek low-wing bizjet, ~9.5m, T-tail, twin rear engine pods, +Z = nose
function buildBizJet(brand) {
  const JACK = brand === 'jack';                               // Jack's jet: red, a white band, a light blue line
  const WHITE_J = JACK ? 0xd3101c : 0xf6f7f9;
  const ACCENT = JACK ? 0xf6f6f2 : brand === 'netjets' ? 0x3d5a80 : 0x7a2233;   // slate blue / maroon
  const ACCENT2 = JACK ? 0x7fd0f5 : brand === 'netjets' ? 0x98b8d8 : 0x27345c;  // light blue / navy
  const group = new THREE.Group();
  const parts = [
    // slender fuselage with a pointed nose and upswept tail cone
    { geo: C(0.78, 5.6, 12), color: WHITE_J, y: 1.85, z: 0.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.5, 1.5, 0.5, 0.55, 1.7), color: WHITE_J, y: 1.85, z: 4.05, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.5, 1.5, 0.6, 1.1, 2.2), color: WHITE_J, y: 2.05, z: -3.4, rx: -Math.PI / 2 },
    // brand accent stripes sweeping the length
    { geo: B(1.62, 0.16, 6.4), color: ACCENT, y: 2.18, z: 0.3 },
    { geo: B(1.64, 0.1, 6.4), color: ACCENT2, y: 2.02, z: 0.3 },
    // cockpit windshield + a row of cabin windows each side
    { geo: B(1.2, 0.55, 0.9), color: GLASS, y: 2.35, z: 3.35, rx: -0.45 },
    { geo: B(1.62, 0.28, 3.6), color: 0x2a3340, y: 2.42, z: 0.6 },
    // low wings with upturned winglets
    { geo: B(9.4, 0.18, 1.9), color: WHITE_J, y: 1.35, z: 0.6 },
    { geo: B(0.16, 0.7, 1.2), color: ACCENT, x: 4.68, y: 1.7, z: 0.6 },
    { geo: B(0.16, 0.7, 1.2), color: ACCENT, x: -4.68, y: 1.7, z: 0.6 },
    // twin engine pods on the rear fuselage
    { geo: C(0.42, 1.7, 10), color: 0xd8dde3, x: 1.05, y: 2.2, z: -2.4, rx: Math.PI / 2 },
    { geo: C(0.42, 1.7, 10), color: 0xd8dde3, x: -1.05, y: 2.2, z: -2.4, rx: Math.PI / 2 },
    { geo: C(0.43, 0.2, 10), color: DARK, x: 1.05, y: 2.2, z: -3.3, rx: Math.PI / 2 },
    { geo: C(0.43, 0.2, 10), color: DARK, x: -1.05, y: 2.2, z: -3.3, rx: Math.PI / 2 },
    // T-tail: fin + high stabilizer
    { geo: taperBoxGeo(0.16, 1.6, 0.14, 0.9, 1.9, -0.5), color: WHITE_J, y: 3.4, z: -4.2 },
    { geo: B(3.4, 0.14, 1.0), color: WHITE_J, y: 4.35, z: -4.55 },
    // tricycle gear
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.85, y: 0.6, z: 0.3 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.85, y: 0.6, z: 0.3 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.85, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.85, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: B(0.1, 0.75, 0.12), color: DARK, y: 0.6, z: 3.3 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.3, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  // brand logo on both sides of the tail fin
  if (JACK) group.add(staticMesh([{ geo: B(0.2, 0.5, 1.3), color: 0xf6f6f2, y: 3.5, z: -4.2 }, { geo: B(3.44, 0.16, 0.3), color: 0xf6f6f2, y: 4.35, z: -4.3 }, { geo: B(1.63, 0.5, 1.2), color: 0xf6f6f2, y: 1.6, z: 3.0 }]));
  else for (const s of [-1, 1]) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.95), brandTailMat(brand));
    logo.position.set(s * 0.12, 3.55, -4.15);
    logo.rotation.y = s * Math.PI / 2;
    group.add(logo);
  }
  return { group, prop: null };
}

// --- the Air Depot specials ---------------------------------------------------
// glossy red private jet, ~10m — like the bizjet's cooler cousin
function buildRedJet() {
  const RED = 0xc81f2e, SILVER_J = 0xd8dde3;
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.8, 6.0, 12), color: RED, y: 1.9, z: 0.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.4, 0.5, 2.0), color: RED, y: 1.9, z: 4.35, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.6, 1.1, 2.3), color: RED, y: 2.1, z: -3.55, rx: -Math.PI / 2 },
    { geo: B(1.66, 0.18, 6.6), color: SILVER_J, y: 1.45, z: 0.3 },                  // silver belly sweep
    { geo: B(1.2, 0.55, 0.9), color: 0x14161a, y: 2.4, z: 3.6, rx: -0.45 },         // black windshield
    { geo: B(1.64, 0.3, 3.8), color: 0x14161a, y: 2.45, z: 0.7 },                   // black cabin band
    // swept wings with silver winglets
    { geo: B(4.8, 0.18, 2.0), color: RED, x: 2.9, y: 1.35, z: 0.3, ry: 0.42 },
    { geo: B(4.8, 0.18, 2.0), color: RED, x: -2.9, y: 1.35, z: 0.3, ry: -0.42 },
    { geo: B(0.16, 0.8, 1.1), color: SILVER_J, x: 4.95, y: 1.75, z: -0.65 },
    { geo: B(0.16, 0.8, 1.1), color: SILVER_J, x: -4.95, y: 1.75, z: -0.65 },
    // twin silver rear pods
    { geo: C(0.44, 1.8, 10), color: SILVER_J, x: 1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.44, 1.8, 10), color: SILVER_J, x: -1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: 1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: -1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    // swept T-tail
    { geo: taperBoxGeo(0.16, 1.7, 0.14, 0.9, 2.0, -0.55), color: RED, y: 3.55, z: -4.35 },
    { geo: B(3.6, 0.14, 1.0), color: RED, y: 4.55, z: -4.75 },
    // gear
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.9, y: 0.6, z: 0.3 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.9, y: 0.6, z: 0.3 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: B(0.1, 0.8, 0.12), color: DARK, y: 0.6, z: 3.5 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.5, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  return { group, prop: null };
}

// green jet with a yellow lightning bolt down each side — the Lightning Jet
function buildGreenJet() {
  const GREEN = 0x1f9440, GREEN_DK = 0x14672c, BOLT = 0xffd92e;
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.8, 6.0, 12), color: GREEN, y: 1.9, z: 0.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.4, 0.5, 2.0), color: GREEN, y: 1.9, z: 4.35, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.6, 1.1, 2.3), color: GREEN, y: 2.1, z: -3.55, rx: -Math.PI / 2 },
    { geo: B(1.66, 0.18, 6.6), color: GREEN_DK, y: 1.45, z: 0.3 },                  // dark belly sweep
    { geo: B(1.2, 0.55, 0.9), color: 0x14161a, y: 2.4, z: 3.6, rx: -0.45 },         // black windshield
    { geo: B(1.64, 0.28, 2.2), color: 0x14161a, y: 2.45, z: -0.6 },                 // rear cabin windows
    // swept wings with bolt-yellow winglets
    { geo: B(4.8, 0.18, 2.0), color: GREEN, x: 2.9, y: 1.35, z: 0.3, ry: 0.42 },
    { geo: B(4.8, 0.18, 2.0), color: GREEN, x: -2.9, y: 1.35, z: 0.3, ry: -0.42 },
    { geo: B(0.16, 0.8, 1.1), color: BOLT, x: 4.95, y: 1.75, z: -0.65 },
    { geo: B(0.16, 0.8, 1.1), color: BOLT, x: -4.95, y: 1.75, z: -0.65 },
    // twin rear pods
    { geo: C(0.44, 1.8, 10), color: GREEN_DK, x: 1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.44, 1.8, 10), color: GREEN_DK, x: -1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: 1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: -1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    // T-tail with a yellow cap
    { geo: taperBoxGeo(0.16, 1.7, 0.14, 0.9, 2.0, -0.55), color: GREEN, y: 3.55, z: -4.35 },
    { geo: B(3.6, 0.14, 1.0), color: GREEN, y: 4.55, z: -4.75 },
    { geo: B(3.62, 0.16, 0.3), color: BOLT, y: 4.55, z: -4.42 },
    // gear
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.9, y: 0.6, z: 0.3 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.9, y: 0.6, z: 0.3 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: B(0.1, 0.8, 0.12), color: DARK, y: 0.6, z: 3.5 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.5, rz: Math.PI / 2 },
  ];
  // the ⚡ lightning bolt zigzag down each side of the fuselage
  for (const s of [-1, 1]) {
    parts.push(
      { geo: B(0.07, 1.05, 0.36), color: BOLT, x: s * 0.79, y: 2.32, z: 2.1, rx: 0.55 },   // top stroke
      { geo: B(0.07, 0.7, 0.32), color: BOLT, x: s * 0.79, y: 2.0, z: 1.55, rx: -0.5 },    // the kick back
      { geo: B(0.07, 1.0, 0.34), color: BOLT, x: s * 0.79, y: 1.68, z: 1.05, rx: 0.55 },   // bottom stroke
      { geo: B(0.07, 0.45, 0.22), color: BOLT, x: s * 0.79, y: 1.38, z: 0.72, rx: 0.8 },   // sharp tip
    );
  }
  group.add(staticMesh(parts));
  return { group, prop: null };
}

// Concorde-style supersonic, ~16m — needle nose, big delta wing, 4 engines
function buildConcorde() {
  const WHITE_C = 0xf6f7f9;
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.62, 11.4, 12), color: WHITE_C, y: 2.5, z: 0.2, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.24, 1.24, 0.4, 0.45, 2.4), color: WHITE_C, y: 2.5, z: 7.1, rx: Math.PI / 2 },
    { geo: new THREE.ConeGeometry(0.21, 2.4, 10), color: WHITE_C, y: 2.38, z: 9.4, rx: Math.PI / 2 + 0.1 }, // drooping needle
    { geo: new THREE.ConeGeometry(0.08, 0.7, 8), color: DARK, y: 2.3, z: 10.4, rx: Math.PI / 2 + 0.1 },
    { geo: B(0.9, 0.3, 0.8), color: 0x14161a, y: 2.85, z: 6.5, rx: -0.4 },          // cockpit glass
    { geo: B(1.3, 0.14, 9.5), color: 0x2b6fb0, y: 2.85, z: 0.4 },                   // blue cheatline
    // the great delta wing: wide at the tail, a point at the front
    { geo: taperBoxGeo(10.6, 0.16, 1.3, 0.16, 7.2), color: WHITE_C, y: 1.78, z: -1.6, rx: Math.PI / 2 },
    { geo: B(9.6, 0.1, 0.5), color: 0xb9bec6, y: 1.78, z: -5.0 },                   // elevon strip
    // paired engine nacelles under the wing, 2 nozzles each
    { geo: B(1.5, 0.78, 3.1), color: 0xd8dde3, x: 1.5, y: 1.3, z: -3.4 },
    { geo: B(1.5, 0.78, 3.1), color: 0xd8dde3, x: -1.5, y: 1.3, z: -3.4 },
    { geo: B(1.4, 0.6, 0.14), color: 0x14161a, x: 1.5, y: 1.3, z: -1.82 },
    { geo: B(1.4, 0.6, 0.14), color: 0x14161a, x: -1.5, y: 1.3, z: -1.82 },
    { geo: C(0.26, 0.18, 10), color: DARK, x: 1.15, y: 1.3, z: -4.98, rx: Math.PI / 2 },
    { geo: C(0.26, 0.18, 10), color: DARK, x: 1.85, y: 1.3, z: -4.98, rx: Math.PI / 2 },
    { geo: C(0.26, 0.18, 10), color: DARK, x: -1.15, y: 1.3, z: -4.98, rx: Math.PI / 2 },
    { geo: C(0.26, 0.18, 10), color: DARK, x: -1.85, y: 1.3, z: -4.98, rx: Math.PI / 2 },
    // tall swept fin
    { geo: taperBoxGeo(0.18, 2.6, 0.13, 1.1, 2.9, -0.95), color: WHITE_C, y: 4.45, z: -4.7 },
    // tall gear: nose + twin main bogies
    { geo: C(0.06, 1.7, 6), color: DARK, y: 0.95, z: 5.3 },
    { geo: C(0.2, 0.2, 10), color: WHEEL, y: 0.2, z: 5.3, rz: Math.PI / 2 },
    { geo: C(0.07, 1.6, 6), color: DARK, x: 1.05, y: 0.95, z: -1.0 },
    { geo: C(0.07, 1.6, 6), color: DARK, x: -1.05, y: 0.95, z: -1.0 },
    { geo: C(0.26, 0.5, 10), color: WHEEL, x: 1.05, y: 0.26, z: -1.0, rz: Math.PI / 2 },
    { geo: C(0.26, 0.5, 10), color: WHEEL, x: -1.05, y: 0.26, z: -1.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  return { group, prop: null };
}

// stealth flying-wing — a black arrowhead with no tail at all
function buildStealthWing() {
  const INK = 0x26262c;
  const group = new THREE.Group();
  const parts = [
    // blended center body, point forward
    { geo: taperBoxGeo(3.6, 0.95, 1.0, 0.55, 5.6), color: INK, y: 1.35, z: -0.2, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.5, 0.5, 0.7, 0.3, 1.6), color: 0x16161a, y: 1.85, z: 1.2, rx: Math.PI / 2 }, // canopy
    // big swept wing panels + thinner tips
    { geo: B(5.6, 0.34, 2.7), color: INK, x: 3.4, y: 1.25, z: -1.5, ry: 0.55 },
    { geo: B(5.6, 0.34, 2.7), color: INK, x: -3.4, y: 1.25, z: -1.5, ry: -0.55 },
    { geo: B(2.4, 0.2, 1.6), color: INK, x: 6.1, y: 1.25, z: -3.0, ry: 0.55 },
    { geo: B(2.4, 0.2, 1.6), color: INK, x: -6.1, y: 1.25, z: -3.0, ry: -0.55 },
    // sawtooth trailing edge at the middle
    { geo: B(1.7, 0.3, 1.5), color: INK, x: 1.15, y: 1.3, z: -3.0, ry: -0.5 },
    { geo: B(1.7, 0.3, 1.5), color: INK, x: -1.15, y: 1.3, z: -3.0, ry: 0.5 },
    // top intakes + exhaust slots, red beacon
    { geo: B(0.95, 0.26, 1.3), color: 0x16161a, x: 1.0, y: 1.92, z: 0.0 },
    { geo: B(0.95, 0.26, 1.3), color: 0x16161a, x: -1.0, y: 1.92, z: 0.0 },
    { geo: B(2.6, 0.1, 0.5), color: 0x101014, y: 1.62, z: -2.6 },
    { geo: B(0.16, 0.1, 0.16), color: 0xd93b2f, y: 1.95, z: -1.4 },
    // stubby gear
    { geo: B(0.1, 0.75, 0.14), color: DARK, x: 1.1, y: 0.55, z: -0.6 },
    { geo: B(0.1, 0.75, 0.14), color: DARK, x: -1.1, y: 0.55, z: -0.6 },
    { geo: C(0.26, 0.22, 10), color: WHEEL, x: 1.1, y: 0.26, z: -0.6, rz: Math.PI / 2 },
    { geo: C(0.26, 0.22, 10), color: WHEEL, x: -1.1, y: 0.26, z: -0.6, rz: Math.PI / 2 },
    { geo: B(0.1, 0.7, 0.12), color: DARK, y: 0.55, z: 1.8 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 1.8, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  return { group, prop: null };
}

// red stunt biplane with stripes, struts, and a big spinning prop
function buildStuntBiplane() {
  const RED = 0xd93b2f;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.1, 1.1, 1.8), color: RED, y: 1.5, z: 0.7 },                            // forward fuselage
    { geo: taperBoxGeo(1.1, 1.1, 0.45, 0.7, 3.1), color: RED, y: 1.6, z: -1.75, rx: -Math.PI / 2 },
    { geo: C(0.54, 0.35, 12), color: 0x3c3c42, y: 1.5, z: 1.7, rx: Math.PI / 2 },     // radial engine
    { geo: B(0.7, 0.3, 0.9), color: 0x14161a, y: 2.08, z: -0.15 },                    // open cockpit
    { geo: B(0.74, 0.32, 0.1), color: GLASS, y: 2.24, z: 0.35, rx: -0.4 },            // windscreen
    // two cream wings with red tip stripes
    { geo: B(6.8, 0.14, 1.25), color: CREAM, y: 1.1, z: 0.55 },
    { geo: B(7.4, 0.14, 1.35), color: CREAM, y: 2.7, z: 0.65 },
    { geo: B(0.75, 0.16, 1.27), color: RED, x: 2.6, y: 1.1, z: 0.55 },
    { geo: B(0.75, 0.16, 1.27), color: RED, x: -2.6, y: 1.1, z: 0.55 },
    { geo: B(0.75, 0.16, 1.37), color: RED, x: 2.9, y: 2.7, z: 0.65 },
    { geo: B(0.75, 0.16, 1.37), color: RED, x: -2.9, y: 2.7, z: 0.65 },
    { geo: B(1.2, 0.16, 1.37), color: RED, y: 2.7, z: 0.65 },
    // wing struts: outer Ns + cabane pair over the fuselage
    { geo: B(0.09, 1.55, 0.09), color: DARK, x: 2.55, y: 1.9, z: 0.25 },
    { geo: B(0.09, 1.55, 0.09), color: DARK, x: 2.55, y: 1.9, z: 0.95 },
    { geo: B(0.09, 1.55, 0.09), color: DARK, x: -2.55, y: 1.9, z: 0.25 },
    { geo: B(0.09, 1.55, 0.09), color: DARK, x: -2.55, y: 1.9, z: 0.95 },
    { geo: B(0.09, 1.1, 0.09), color: DARK, x: 0.5, y: 2.2, z: 0.65, rz: 0.18 },
    { geo: B(0.09, 1.1, 0.09), color: DARK, x: -0.5, y: 2.2, z: 0.65, rz: -0.18 },
    // tail: red fin + cream stabilizer
    { geo: taperBoxGeo(0.14, 1.1, 0.12, 0.6, 1.3, -0.3), color: RED, y: 2.45, z: -3.05 },
    { geo: B(2.6, 0.1, 0.9), color: CREAM, y: 1.85, z: -3.1 },
    // classic fixed gear + tail skid
    { geo: B(0.1, 0.95, 0.16), color: DARK, x: 0.7, y: 0.65, z: 0.9, rz: -0.4 },
    { geo: B(0.1, 0.95, 0.16), color: DARK, x: -0.7, y: 0.65, z: 0.9, rz: 0.4 },
    { geo: C(0.32, 0.22, 10), color: WHEEL, x: 0.95, y: 0.32, z: 0.9, rz: Math.PI / 2 },
    { geo: C(0.32, 0.22, 10), color: WHEEL, x: -0.95, y: 0.32, z: 0.9, rz: Math.PI / 2 },
    { geo: B(0.08, 0.5, 0.08), color: DARK, y: 0.95, z: -3.2, rx: 0.5 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.2, 0.45, 8), color: RED, rx: Math.PI / 2, z: 0.24 },
    { geo: B(0.22, 2.7, 0.1), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.5, 1.95);
  group.add(prop);
  return { group, prop };
}

// glossy gold private jet with a silver belly — the Gold Star Jet (shop reward)
function buildGoldJet() {
  return buildColorJet(0xf2c12e, 0xe8e8ee, 0x2a2410);
}

// shared private-jet chassis — paint body + accent (belly / winglets / pods)
function buildColorJet(body, accent, windowBand = 0x14161a) {
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.8, 6.0, 12), color: body, y: 1.9, z: 0.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.4, 0.5, 2.0), color: body, y: 1.9, z: 4.35, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.6, 1.1, 2.3), color: body, y: 2.1, z: -3.55, rx: -Math.PI / 2 },
    { geo: B(1.66, 0.18, 6.6), color: accent, y: 1.45, z: 0.3 },
    { geo: B(1.2, 0.55, 0.9), color: 0x14161a, y: 2.4, z: 3.6, rx: -0.45 },
    { geo: B(1.64, 0.3, 3.8), color: windowBand, y: 2.45, z: 0.7 },
    { geo: B(4.8, 0.18, 2.0), color: body, x: 2.9, y: 1.35, z: 0.3, ry: 0.42 },
    { geo: B(4.8, 0.18, 2.0), color: body, x: -2.9, y: 1.35, z: 0.3, ry: -0.42 },
    { geo: B(0.16, 0.8, 1.1), color: accent, x: 4.95, y: 1.75, z: -0.65 },
    { geo: B(0.16, 0.8, 1.1), color: accent, x: -4.95, y: 1.75, z: -0.65 },
    { geo: C(0.44, 1.8, 10), color: accent, x: 1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.44, 1.8, 10), color: accent, x: -1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: 1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: -1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.16, 1.7, 0.14, 0.9, 2.0, -0.55), color: body, y: 3.55, z: -4.35 },
    { geo: B(3.6, 0.14, 1.0), color: body, y: 4.55, z: -4.75 },
    { geo: B(3.62, 0.16, 0.3), color: accent, y: 4.55, z: -4.42 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.9, y: 0.6, z: 0.3 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.9, y: 0.6, z: 0.3 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: B(0.1, 0.8, 0.12), color: DARK, y: 0.6, z: 3.5 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.5, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  return { group, prop: null };
}

function buildBlueJet() { return buildColorJet(0x1f78d1, 0xd8e8f8, 0x0e1a2e); }
function buildPurpleJet() { return buildColorJet(0x7b2cbf, 0xe8d8f8, 0x1a0e2e); }
function buildOrangeJet() { return buildColorJet(0xf07818, 0xffe0c0, 0x2e1808); }
function buildPinkJet() { return buildColorJet(0xff6fb5, 0xffe0f0, 0x2e1020); }
function buildTealJet() { return buildColorJet(0x20b2aa, 0xd0f4f0, 0x0a2422); }
function buildWhiteJet() { return buildColorJet(0xf4f6f9, 0x2a6fbf, 0x14161a); }
function buildBlackJet() { return buildColorJet(0x2a2a30, 0xc0c4cc, 0x0a0a0e); }
function buildCamoJet() { return buildColorJet(0x5a6b3a, 0x8a9a5a, 0x1a2010); }

// twin-prop regional turboprop — high wing, twin engines under the wing
function buildTurboProp() {
  const BLUE = 0x2e6eb8, WHITE_T = 0xf2f4f6;
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.72, 5.4, 12), color: WHITE_T, y: 1.9, z: 0.2, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.4, 1.4, 0.5, 0.55, 1.6), color: WHITE_T, y: 1.9, z: 3.7, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.4, 1.4, 0.55, 0.95, 2.0), color: WHITE_T, y: 2.05, z: -3.2, rx: -Math.PI / 2 },
    { geo: B(1.5, 0.14, 5.8), color: BLUE, y: 2.25, z: 0.2 },
    { geo: B(1.1, 0.5, 0.8), color: GLASS, y: 2.4, z: 3.1, rx: -0.4 },
    { geo: B(1.5, 0.26, 3.2), color: 0x2a3340, y: 2.45, z: 0.4 },
    { geo: B(9.0, 0.18, 1.7), color: WHITE_T, y: 2.55, z: 0.5 },
    { geo: B(0.7, 0.2, 1.72), color: BLUE, x: 4.15, y: 2.55, z: 0.5 },
    { geo: B(0.7, 0.2, 1.72), color: BLUE, x: -4.15, y: 2.55, z: 0.5 },
    { geo: C(0.38, 1.5, 10), color: 0xd0d4da, x: 2.4, y: 2.15, z: 0.9, rx: Math.PI / 2 },
    { geo: C(0.38, 1.5, 10), color: 0xd0d4da, x: -2.4, y: 2.15, z: 0.9, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.14, 1.5, 0.12, 0.8, 1.7, -0.45), color: BLUE, y: 3.3, z: -3.9 },
    { geo: B(3.0, 0.12, 0.9), color: WHITE_T, y: 4.2, z: -4.15 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.85, y: 0.6, z: 0.2 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.85, y: 0.6, z: 0.2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.85, y: 0.28, z: 0.2, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.85, y: 0.28, z: 0.2, rz: Math.PI / 2 },
    { geo: B(0.1, 0.75, 0.12), color: DARK, y: 0.6, z: 3.0 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  // spinning props on both engines
  const props = [];
  for (const sx of [-2.4, 2.4]) {
    const prop = staticMesh([
      { geo: new THREE.ConeGeometry(0.16, 0.35, 8), color: BLUE, rx: Math.PI / 2, z: 0.2 },
      { geo: B(0.14, 1.9, 0.07), color: 0x26262a, z: 0.02 },
    ]);
    prop.position.set(sx, 2.15, 1.7);
    group.add(prop);
    props.push(prop);
  }
  return { group, prop: props[0], props };
}

// chunky cargo hauler — fat fuselage, high wing, prop
function buildCargoHauler() {
  const ORANGE = 0xe07020, GREY = 0x8a8e96;
  const group = new THREE.Group();
  const parts = [
    { geo: B(2.2, 2.2, 4.2), color: GREY, y: 2.0, z: 0.4 },
    { geo: taperBoxGeo(2.0, 2.0, 1.2, 1.4, 1.8), color: ORANGE, y: 1.9, z: 3.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(2.0, 2.0, 0.9, 1.4, 2.4), color: GREY, y: 2.1, z: -2.8, rx: -Math.PI / 2 },
    { geo: B(2.24, 0.3, 4.22), color: ORANGE, y: 1.2, z: 0.4 },
    { geo: B(1.6, 0.7, 0.7), color: GLASS, y: 2.55, z: 2.7, rx: -0.3 },
    { geo: B(10.5, 0.28, 2.2), color: GREY, y: 3.3, z: 0.3 },
    { geo: B(0.9, 0.3, 2.22), color: ORANGE, x: 4.8, y: 3.3, z: 0.3 },
    { geo: B(0.9, 0.3, 2.22), color: ORANGE, x: -4.8, y: 3.3, z: 0.3 },
    { geo: B(0.12, 1.6, 0.2), color: DARK, x: 1.6, y: 2.5, z: 0.8, rz: -0.5 },
    { geo: B(0.12, 1.6, 0.2), color: DARK, x: -1.6, y: 2.5, z: 0.8, rz: 0.5 },
    { geo: taperBoxGeo(0.2, 1.6, 0.16, 0.9, 1.8, -0.4), color: ORANGE, y: 3.5, z: -3.6 },
    { geo: B(3.4, 0.16, 1.1), color: GREY, y: 2.6, z: -3.9 },
    { geo: B(0.14, 1.1, 0.2), color: DARK, x: 0.95, y: 0.7, z: 0.4, rz: -0.35 },
    { geo: B(0.14, 1.1, 0.2), color: DARK, x: -0.95, y: 0.7, z: 0.4, rz: 0.35 },
    { geo: C(0.36, 0.28, 10), color: WHEEL, x: 1.2, y: 0.36, z: 0.4, rz: Math.PI / 2 },
    { geo: C(0.36, 0.28, 10), color: WHEEL, x: -1.2, y: 0.36, z: 0.4, rz: Math.PI / 2 },
    { geo: B(0.12, 0.9, 0.12), color: DARK, y: 0.7, z: 3.0 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, y: 0.26, z: 3.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.24, 0.5, 8), color: ORANGE, rx: Math.PI / 2, z: 0.28 },
    { geo: B(0.22, 2.8, 0.1), color: 0x26262a, z: 0.04 },
  ]);
  prop.position.set(0, 1.85, 4.2);
  group.add(prop);
  return { group, prop };
}

// little yellow crop duster — biplane-ish low wing
function buildCropDuster() {
  const YEL = 0xf2c12e;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.0, 1.0, 2.0), color: YEL, y: 1.45, z: 0.5 },
    { geo: taperBoxGeo(1.0, 1.0, 0.4, 0.65, 2.4), color: YEL, y: 1.55, z: -1.5, rx: -Math.PI / 2 },
    { geo: C(0.48, 0.35, 10), color: 0x3c3c42, y: 1.45, z: 1.7, rx: Math.PI / 2 },
    { geo: B(0.7, 0.4, 0.7), color: 0x14161a, y: 2.0, z: 0.1 },
    { geo: B(0.72, 0.28, 0.1), color: GLASS, y: 2.1, z: 0.45, rx: -0.35 },
    { geo: B(7.2, 0.14, 1.3), color: YEL, y: 1.15, z: 0.4 },
    { geo: B(0.6, 0.16, 1.32), color: 0xd93b2f, x: 3.3, y: 1.15, z: 0.4 },
    { geo: B(0.6, 0.16, 1.32), color: 0xd93b2f, x: -3.3, y: 1.15, z: 0.4 },
    { geo: taperBoxGeo(0.12, 1.0, 0.1, 0.55, 1.2, -0.25), color: 0xd93b2f, y: 2.3, z: -2.4 },
    { geo: B(2.4, 0.1, 0.8), color: YEL, y: 1.75, z: -2.5 },
    { geo: B(0.9, 0.45, 1.4), color: 0x4a6a2a, y: 0.85, z: -0.3 }, // spray hopper
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.65, y: 0.6, z: 0.6, rz: -0.4 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.65, y: 0.6, z: 0.6, rz: 0.4 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: 0.9, y: 0.3, z: 0.6, rz: Math.PI / 2 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: -0.9, y: 0.3, z: 0.6, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.18, 0.4, 8), color: YEL, rx: Math.PI / 2, z: 0.22 },
    { geo: B(0.18, 2.4, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.45, 1.95);
  group.add(prop);
  return { group, prop };
}

// blue & white seaplane with floats
function buildSeaplane() {
  const BLUE = 0x1f78d1, WHITE_S = 0xf0f2f4;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.4, 1.4, 2.8), color: WHITE_S, y: 2.0, z: 0.6 },
    { geo: B(1.44, 0.25, 2.82), color: BLUE, y: 1.55, z: 0.6 },
    { geo: taperBoxGeo(1.4, 1.4, 0.9, 1.0, 1.2), color: WHITE_S, y: 1.95, z: 2.5, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.3, 1.3, 0.5, 0.9, 2.2), color: WHITE_S, y: 2.1, z: -1.8, rx: -Math.PI / 2 },
    { geo: B(7.5, 0.2, 1.5), color: WHITE_S, y: 2.85, z: 0.7 },
    { geo: B(0.7, 0.22, 1.52), color: BLUE, x: 3.4, y: 2.85, z: 0.7 },
    { geo: B(0.7, 0.22, 1.52), color: BLUE, x: -3.4, y: 2.85, z: 0.7 },
    { geo: B(0.1, 1.5, 0.16), color: DARK, x: 1.2, y: 2.2, z: 0.9, rz: -0.7 },
    { geo: B(0.1, 1.5, 0.16), color: DARK, x: -1.2, y: 2.2, z: 0.9, rz: 0.7 },
    { geo: B(1.2, 0.55, 0.5), color: GLASS, y: 2.45, z: 1.8, rx: -0.35 },
    { geo: taperBoxGeo(0.14, 1.2, 0.12, 0.65, 1.4, -0.3), color: BLUE, y: 3.2, z: -2.6 },
    { geo: B(2.5, 0.12, 0.9), color: WHITE_S, y: 2.55, z: -2.8 },
    // floats
    { geo: B(0.55, 0.55, 4.2), color: BLUE, x: 1.1, y: 0.45, z: 0.3 },
    { geo: B(0.55, 0.55, 4.2), color: BLUE, x: -1.1, y: 0.45, z: 0.3 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: 1.1, y: 1.2, z: 0.8 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: -1.1, y: 1.2, z: 0.8 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: 1.1, y: 1.2, z: -0.6 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: -1.1, y: 1.2, z: -0.6 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.2, 0.45, 8), color: BLUE, rx: Math.PI / 2, z: 0.24 },
    { geo: B(0.18, 2.4, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.9, 3.15);
  group.add(prop);
  return { group, prop };
}

// tiny air-taxi trike — short-hop puddle jumper
function buildAirTaxi() {
  const TEAL = 0x2aa8a0;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.2, 1.2, 2.2), color: TEAL, y: 1.5, z: 0.5 },
    { geo: B(1.24, 0.2, 2.22), color: WHITE, y: 1.15, z: 0.5 },
    { geo: taperBoxGeo(1.1, 1.1, 0.7, 0.85, 1.0), color: TEAL, y: 1.45, z: 2.1, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.0, 1.0, 0.45, 0.75, 1.8), color: TEAL, y: 1.6, z: -1.3, rx: -Math.PI / 2 },
    { geo: B(6.2, 0.16, 1.3), color: WHITE, y: 2.3, z: 0.5 },
    { geo: B(0.55, 0.18, 1.32), color: TEAL, x: 2.85, y: 2.3, z: 0.5 },
    { geo: B(0.55, 0.18, 1.32), color: TEAL, x: -2.85, y: 2.3, z: 0.5 },
    { geo: B(1.0, 0.5, 0.45), color: GLASS, y: 1.95, z: 1.4, rx: -0.3 },
    { geo: taperBoxGeo(0.12, 1.0, 0.1, 0.55, 1.1, -0.25), color: TEAL, y: 2.5, z: -1.95 },
    { geo: B(2.2, 0.1, 0.75), color: WHITE, y: 1.95, z: -2.1 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.6, y: 0.55, z: 0.4, rz: -0.4 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.6, y: 0.55, z: 0.4, rz: 0.4 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: 0.85, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: -0.85, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: B(0.1, 0.7, 0.1), color: DARK, y: 0.55, z: 2.0 },
    { geo: C(0.2, 0.16, 10), color: WHEEL, y: 0.2, z: 2.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.16, 0.35, 8), color: TEAL, rx: Math.PI / 2, z: 0.2 },
    { geo: B(0.14, 2.0, 0.07), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.4, 2.65);
  group.add(prop);
  return { group, prop };
}

// --- more free public planes (Air Depot + traffic + small fields) -------------

// blue search-and-rescue with light bar and orange stripes
function buildSkyRanger() {
  const BLUE = 0x1a4a8a, ORG = 0xf07818, W = 0xf2f4f6;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.55, 1.55, 3.2), color: BLUE, y: 1.65, z: 0.6 },
    { geo: B(1.59, 0.28, 3.22), color: ORG, y: 1.2, z: 0.6 },
    { geo: taperBoxGeo(1.5, 1.5, 1.0, 1.05, 1.15), color: BLUE, y: 1.6, z: 2.75, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.4, 1.4, 0.55, 0.95, 2.5), color: BLUE, y: 1.75, z: -1.9, rx: -Math.PI / 2 },
    { geo: B(8.2, 0.2, 1.55), color: W, y: 2.9, z: 0.55 },
    { geo: B(0.7, 0.22, 1.57), color: ORG, x: 3.75, y: 2.9, z: 0.55 },
    { geo: B(0.7, 0.22, 1.57), color: ORG, x: -3.75, y: 2.9, z: 0.55 },
    { geo: B(1.15, 0.55, 0.55), color: GLASS, y: 2.15, z: 1.9, rx: -0.35 },
    { geo: B(0.9, 0.22, 0.7), color: 0xf2c12e, y: 2.55, z: 0.2 }, // light bar
    { geo: B(0.22, 0.22, 0.22), color: 0xd93b2f, y: 2.7, z: 0.35 },
    { geo: B(0.22, 0.22, 0.22), color: 0x1f78d1, y: 2.7, z: 0.05 },
    { geo: taperBoxGeo(0.14, 1.2, 0.12, 0.65, 1.35, -0.3), color: BLUE, y: 2.7, z: -2.85 },
    { geo: B(2.6, 0.12, 0.9), color: W, y: 2.1, z: -3.0 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.7, y: 0.6, z: 0.5, rz: -0.35 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.7, y: 0.6, z: 0.5, rz: 0.35 },
    { geo: C(0.3, 0.22, 10), color: WHEEL, x: 0.95, y: 0.3, z: 0.5, rz: Math.PI / 2 },
    { geo: C(0.3, 0.22, 10), color: WHEEL, x: -0.95, y: 0.3, z: 0.5, rz: Math.PI / 2 },
    { geo: B(0.1, 0.75, 0.1), color: DARK, y: 0.55, z: 2.2 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 2.2, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.18, 0.4, 8), color: ORG, rx: Math.PI / 2, z: 0.22 },
    { geo: B(0.16, 2.3, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.55, 3.35);
  group.add(prop);
  return { group, prop };
}

// red fire bomber with a fat water tank under the belly
function buildFireBomber() {
  const RED = 0xc81f2e, YEL = 0xf2c12e, GREY = 0x8a8e96;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.9, 1.7, 4.0), color: RED, y: 2.0, z: 0.3 },
    { geo: B(1.94, 0.28, 4.02), color: YEL, y: 1.35, z: 0.3 },
    { geo: taperBoxGeo(1.8, 1.6, 1.1, 1.2, 1.5), color: RED, y: 1.95, z: 2.9, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.7, 1.6, 0.8, 1.2, 2.2), color: RED, y: 2.1, z: -2.5, rx: -Math.PI / 2 },
    { geo: B(1.5, 0.9, 2.8), color: GREY, y: 0.7, z: 0.2 }, // water tank
    { geo: B(0.5, 0.35, 0.5), color: 0x1f78d1, y: 0.55, z: 1.4 },
    { geo: B(9.5, 0.24, 2.0), color: RED, y: 3.1, z: 0.2 },
    { geo: B(0.85, 0.26, 2.02), color: YEL, x: 4.3, y: 3.1, z: 0.2 },
    { geo: B(0.85, 0.26, 2.02), color: YEL, x: -4.3, y: 3.1, z: 0.2 },
    { geo: B(1.3, 0.6, 0.65), color: GLASS, y: 2.55, z: 2.4, rx: -0.3 },
    { geo: taperBoxGeo(0.18, 1.5, 0.14, 0.85, 1.7, -0.4), color: RED, y: 3.4, z: -3.3 },
    { geo: B(3.2, 0.14, 1.0), color: YEL, y: 2.55, z: -3.55 },
    { geo: B(0.12, 1.0, 0.18), color: DARK, x: 0.9, y: 0.7, z: 0.5, rz: -0.3 },
    { geo: B(0.12, 1.0, 0.18), color: DARK, x: -0.9, y: 0.7, z: 0.5, rz: 0.3 },
    { geo: C(0.34, 0.26, 10), color: WHEEL, x: 1.15, y: 0.34, z: 0.5, rz: Math.PI / 2 },
    { geo: C(0.34, 0.26, 10), color: WHEEL, x: -1.15, y: 0.34, z: 0.5, rz: Math.PI / 2 },
    { geo: B(0.1, 0.85, 0.12), color: DARK, y: 0.65, z: 2.7 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, y: 0.26, z: 2.7, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.22, 0.48, 8), color: YEL, rx: Math.PI / 2, z: 0.26 },
    { geo: B(0.2, 2.6, 0.1), color: 0x26262a, z: 0.03 },
  ]);
  prop.position.set(0, 1.9, 3.7);
  group.add(prop);
  return { group, prop };
}

// red/white/blue postal mail plane
function buildMailRunner() {
  const RED = 0xc0202e, BLUE = 0x1f4d7a, W = 0xf6f7f9;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.45, 1.45, 3.0), color: W, y: 1.6, z: 0.55 },
    { geo: B(1.49, 0.35, 3.02), color: BLUE, y: 1.15, z: 0.55 },
    { geo: B(1.49, 0.22, 3.02), color: RED, y: 2.15, z: 0.55 },
    { geo: taperBoxGeo(1.4, 1.4, 0.95, 1.0, 1.1), color: W, y: 1.55, z: 2.6, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.3, 1.3, 0.5, 0.9, 2.3), color: W, y: 1.7, z: -1.85, rx: -Math.PI / 2 },
    { geo: B(7.6, 0.18, 1.45), color: W, y: 2.75, z: 0.5 },
    { geo: B(0.65, 0.2, 1.47), color: RED, x: 3.45, y: 2.75, z: 0.5 },
    { geo: B(0.65, 0.2, 1.47), color: BLUE, x: -3.45, y: 2.75, z: 0.5 },
    { geo: B(1.1, 0.5, 0.5), color: GLASS, y: 2.05, z: 1.75, rx: -0.35 },
    { geo: B(0.9, 0.7, 1.1), color: 0xe8a040, y: 1.0, z: -0.4 }, // mail bag crate
    { geo: taperBoxGeo(0.14, 1.15, 0.12, 0.6, 1.25, -0.28), color: BLUE, y: 2.6, z: -2.7 },
    { geo: B(2.5, 0.1, 0.85), color: RED, y: 2.05, z: -2.85 },
    { geo: B(0.1, 0.88, 0.14), color: DARK, x: 0.65, y: 0.58, z: 0.45, rz: -0.35 },
    { geo: B(0.1, 0.88, 0.14), color: DARK, x: -0.65, y: 0.58, z: 0.45, rz: 0.35 },
    { geo: C(0.28, 0.2, 10), color: WHEEL, x: 0.9, y: 0.28, z: 0.45, rz: Math.PI / 2 },
    { geo: C(0.28, 0.2, 10), color: WHEEL, x: -0.9, y: 0.28, z: 0.45, rz: Math.PI / 2 },
    { geo: B(0.1, 0.72, 0.1), color: DARK, y: 0.55, z: 2.1 },
    { geo: C(0.2, 0.16, 10), color: WHEEL, y: 0.2, z: 2.1, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.17, 0.38, 8), color: RED, rx: Math.PI / 2, z: 0.2 },
    { geo: B(0.15, 2.2, 0.07), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.5, 3.2);
  group.add(prop);
  return { group, prop };
}

// khaki high-wing bush plane for safari hops
function buildSafariScout() {
  const TAN = 0xc4a574, GREEN = 0x4a6b3a, W = 0xf0e6c8;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.5, 1.5, 3.1), color: TAN, y: 1.65, z: 0.55 },
    { geo: B(1.54, 0.25, 3.12), color: GREEN, y: 1.2, z: 0.55 },
    { geo: taperBoxGeo(1.45, 1.45, 1.0, 1.05, 1.15), color: TAN, y: 1.6, z: 2.65, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.35, 1.35, 0.55, 0.95, 2.4), color: TAN, y: 1.75, z: -1.9, rx: -Math.PI / 2 },
    { geo: B(8.0, 0.2, 1.5), color: W, y: 2.95, z: 0.5 },
    { geo: B(0.7, 0.22, 1.52), color: GREEN, x: 3.65, y: 2.95, z: 0.5 },
    { geo: B(0.7, 0.22, 1.52), color: GREEN, x: -3.65, y: 2.95, z: 0.5 },
    { geo: B(1.15, 0.55, 0.5), color: GLASS, y: 2.15, z: 1.85, rx: -0.35 },
    { geo: B(0.7, 0.45, 0.9), color: 0x6e5236, y: 0.95, z: -0.5 }, // supply crate
    { geo: taperBoxGeo(0.14, 1.2, 0.12, 0.65, 1.3, -0.3), color: GREEN, y: 2.7, z: -2.8 },
    { geo: B(2.55, 0.12, 0.9), color: TAN, y: 2.1, z: -2.95 },
    // tall bush gear
    { geo: B(0.12, 1.15, 0.16), color: DARK, x: 0.75, y: 0.7, z: 0.55, rz: -0.25 },
    { geo: B(0.12, 1.15, 0.16), color: DARK, x: -0.75, y: 0.7, z: 0.55, rz: 0.25 },
    { geo: C(0.34, 0.24, 10), color: WHEEL, x: 1.0, y: 0.34, z: 0.55, rz: Math.PI / 2 },
    { geo: C(0.34, 0.24, 10), color: WHEEL, x: -1.0, y: 0.34, z: 0.55, rz: Math.PI / 2 },
    { geo: B(0.1, 0.85, 0.1), color: DARK, y: 0.6, z: 2.15 },
    { geo: C(0.24, 0.18, 10), color: WHEEL, y: 0.24, z: 2.15, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.18, 0.4, 8), color: GREEN, rx: Math.PI / 2, z: 0.22 },
    { geo: B(0.16, 2.35, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.55, 3.25);
  group.add(prop);
  return { group, prop };
}

// neon sport racer jet
function buildNeonRacer() {
  return buildColorJet(0x12e0c8, 0xff2bd6, 0x0a1820);
}

// yellow & black honeybee biplane
function buildHoneybee() {
  const YEL = 0xf2c12e, BLK = 0x1a1a1e;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.1, 1.1, 1.9), color: YEL, y: 1.5, z: 0.65 },
    { geo: B(1.14, 0.28, 1.92), color: BLK, y: 1.5, z: 0.65 },
    { geo: B(1.14, 0.18, 1.92), color: BLK, y: 1.95, z: 0.65 },
    { geo: taperBoxGeo(1.05, 1.05, 0.45, 0.7, 2.9), color: YEL, y: 1.6, z: -1.7, rx: -Math.PI / 2 },
    { geo: C(0.5, 0.32, 12), color: 0x3c3c42, y: 1.5, z: 1.7, rx: Math.PI / 2 },
    { geo: B(0.68, 0.28, 0.85), color: 0x14161a, y: 2.08, z: -0.1 },
    { geo: B(0.72, 0.3, 0.1), color: GLASS, y: 2.22, z: 0.35, rx: -0.4 },
    { geo: B(6.6, 0.14, 1.2), color: YEL, y: 1.1, z: 0.5 },
    { geo: B(7.2, 0.14, 1.3), color: YEL, y: 2.65, z: 0.6 },
    { geo: B(0.7, 0.16, 1.22), color: BLK, x: 2.5, y: 1.1, z: 0.5 },
    { geo: B(0.7, 0.16, 1.22), color: BLK, x: -2.5, y: 1.1, z: 0.5 },
    { geo: B(0.7, 0.16, 1.32), color: BLK, x: 2.8, y: 2.65, z: 0.6 },
    { geo: B(0.7, 0.16, 1.32), color: BLK, x: -2.8, y: 2.65, z: 0.6 },
    { geo: B(0.09, 1.5, 0.09), color: DARK, x: 2.4, y: 1.85, z: 0.3 },
    { geo: B(0.09, 1.5, 0.09), color: DARK, x: 2.4, y: 1.85, z: 0.9 },
    { geo: B(0.09, 1.5, 0.09), color: DARK, x: -2.4, y: 1.85, z: 0.3 },
    { geo: B(0.09, 1.5, 0.09), color: DARK, x: -2.4, y: 1.85, z: 0.9 },
    { geo: taperBoxGeo(0.14, 1.05, 0.12, 0.55, 1.2, -0.28), color: BLK, y: 2.4, z: -2.9 },
    { geo: B(2.5, 0.1, 0.85), color: YEL, y: 1.85, z: -2.95 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.7, y: 0.6, z: 0.85, rz: -0.4 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.7, y: 0.6, z: 0.85, rz: 0.4 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: 0.95, y: 0.3, z: 0.85, rz: Math.PI / 2 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: -0.95, y: 0.3, z: 0.85, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.18, 0.4, 8), color: YEL, rx: Math.PI / 2, z: 0.22 },
    { geo: B(0.18, 2.5, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.5, 1.95);
  group.add(prop);
  return { group, prop };
}

// white medical ambulance plane with red cross
function buildSkyAmbulance() {
  const W = 0xf6f7f9, RED = 0xd93b2f;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.6, 1.6, 3.4), color: W, y: 1.7, z: 0.5 },
    { geo: B(1.64, 0.3, 3.42), color: RED, y: 1.2, z: 0.5 },
    { geo: taperBoxGeo(1.55, 1.55, 1.05, 1.1, 1.2), color: W, y: 1.65, z: 2.8, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.45, 1.45, 0.55, 0.95, 2.5), color: W, y: 1.8, z: -2.0, rx: -Math.PI / 2 },
    { geo: B(8.4, 0.2, 1.55), color: W, y: 2.95, z: 0.45 },
    { geo: B(0.75, 0.22, 1.57), color: RED, x: 3.8, y: 2.95, z: 0.45 },
    { geo: B(0.75, 0.22, 1.57), color: RED, x: -3.8, y: 2.95, z: 0.45 },
    { geo: B(1.2, 0.55, 0.55), color: GLASS, y: 2.2, z: 1.95, rx: -0.35 },
    // red cross on sides
    { geo: B(0.12, 0.9, 0.35), color: RED, x: 0.82, y: 1.85, z: 0.3 },
    { geo: B(0.12, 0.35, 0.9), color: RED, x: 0.82, y: 1.85, z: 0.3 },
    { geo: B(0.12, 0.9, 0.35), color: RED, x: -0.82, y: 1.85, z: 0.3 },
    { geo: B(0.12, 0.35, 0.9), color: RED, x: -0.82, y: 1.85, z: 0.3 },
    { geo: taperBoxGeo(0.14, 1.2, 0.12, 0.65, 1.35, -0.3), color: RED, y: 2.75, z: -2.95 },
    { geo: B(2.6, 0.12, 0.9), color: W, y: 2.15, z: -3.1 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.7, y: 0.6, z: 0.45, rz: -0.35 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.7, y: 0.6, z: 0.45, rz: 0.35 },
    { geo: C(0.3, 0.22, 10), color: WHEEL, x: 0.95, y: 0.3, z: 0.45, rz: Math.PI / 2 },
    { geo: C(0.3, 0.22, 10), color: WHEEL, x: -0.95, y: 0.3, z: 0.45, rz: Math.PI / 2 },
    { geo: B(0.1, 0.75, 0.1), color: DARK, y: 0.55, z: 2.25 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 2.25, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.18, 0.4, 8), color: RED, rx: Math.PI / 2, z: 0.22 },
    { geo: B(0.16, 2.3, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.6, 3.4);
  group.add(prop);
  return { group, prop };
}

// red floatplane (seaplane variant)
function buildRedSeaplane() {
  const RED = 0xc81f2e, W = 0xf0f2f4;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.4, 1.4, 2.8), color: RED, y: 2.0, z: 0.6 },
    { geo: B(1.44, 0.25, 2.82), color: W, y: 1.55, z: 0.6 },
    { geo: taperBoxGeo(1.4, 1.4, 0.9, 1.0, 1.2), color: RED, y: 1.95, z: 2.5, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.3, 1.3, 0.5, 0.9, 2.2), color: RED, y: 2.1, z: -1.8, rx: -Math.PI / 2 },
    { geo: B(7.5, 0.2, 1.5), color: RED, y: 2.85, z: 0.7 },
    { geo: B(0.7, 0.22, 1.52), color: W, x: 3.4, y: 2.85, z: 0.7 },
    { geo: B(0.7, 0.22, 1.52), color: W, x: -3.4, y: 2.85, z: 0.7 },
    { geo: B(0.1, 1.5, 0.16), color: DARK, x: 1.2, y: 2.2, z: 0.9, rz: -0.7 },
    { geo: B(0.1, 1.5, 0.16), color: DARK, x: -1.2, y: 2.2, z: 0.9, rz: 0.7 },
    { geo: B(1.2, 0.55, 0.5), color: GLASS, y: 2.45, z: 1.8, rx: -0.35 },
    { geo: taperBoxGeo(0.14, 1.2, 0.12, 0.65, 1.4, -0.3), color: W, y: 3.2, z: -2.6 },
    { geo: B(2.5, 0.12, 0.9), color: RED, y: 2.55, z: -2.8 },
    { geo: B(0.55, 0.55, 4.2), color: W, x: 1.1, y: 0.45, z: 0.3 },
    { geo: B(0.55, 0.55, 4.2), color: W, x: -1.1, y: 0.45, z: 0.3 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: 1.1, y: 1.2, z: 0.8 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: -1.1, y: 1.2, z: 0.8 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: 1.1, y: 1.2, z: -0.6 },
    { geo: B(0.08, 1.3, 0.1), color: DARK, x: -1.1, y: 1.2, z: -0.6 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.2, 0.45, 8), color: W, rx: Math.PI / 2, z: 0.24 },
    { geo: B(0.18, 2.4, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.9, 3.15);
  group.add(prop);
  return { group, prop };
}

// lime high-wing puddle jumper
function buildLimeHopper() {
  const LIME = 0x8fd14f, DK = 0x3a6b20;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.35, 1.35, 2.6), color: LIME, y: 1.55, z: 0.5 },
    { geo: B(1.39, 0.22, 2.62), color: WHITE, y: 1.15, z: 0.5 },
    { geo: taperBoxGeo(1.3, 1.3, 0.9, 0.95, 1.05), color: LIME, y: 1.5, z: 2.35, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.2, 1.2, 0.5, 0.85, 2.0), color: LIME, y: 1.65, z: -1.55, rx: -Math.PI / 2 },
    { geo: B(7.0, 0.18, 1.4), color: WHITE, y: 2.7, z: 0.45 },
    { geo: B(0.6, 0.2, 1.42), color: DK, x: 3.2, y: 2.7, z: 0.45 },
    { geo: B(0.6, 0.2, 1.42), color: DK, x: -3.2, y: 2.7, z: 0.45 },
    { geo: B(1.05, 0.5, 0.48), color: GLASS, y: 2.0, z: 1.6, rx: -0.32 },
    { geo: taperBoxGeo(0.12, 1.05, 0.1, 0.55, 1.15, -0.25), color: DK, y: 2.55, z: -2.3 },
    { geo: B(2.3, 0.1, 0.8), color: LIME, y: 2.0, z: -2.45 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.62, y: 0.55, z: 0.4, rz: -0.38 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.62, y: 0.55, z: 0.4, rz: 0.38 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: 0.88, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: -0.88, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: B(0.1, 0.7, 0.1), color: DARK, y: 0.55, z: 2.0 },
    { geo: C(0.2, 0.16, 10), color: WHEEL, y: 0.2, z: 2.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.16, 0.36, 8), color: LIME, rx: Math.PI / 2, z: 0.2 },
    { geo: B(0.14, 2.1, 0.07), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.45, 2.9);
  group.add(prop);
  return { group, prop };
}

// frost / ice-blue private jet
function buildFrostFlyer() {
  return buildColorJet(0xb8e4f8, 0xffffff, 0x1a3040);
}

// rainbow cheatline jet (white body, multi-stripe)
function buildRainbowJet() {
  const group = new THREE.Group();
  const body = 0xf6f7f9, accent = 0xff6fb5;
  const parts = [
    { geo: C(0.8, 6.0, 12), color: body, y: 1.9, z: 0.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.4, 0.5, 2.0), color: body, y: 1.9, z: 4.35, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.55, 1.55, 0.6, 1.1, 2.3), color: body, y: 2.1, z: -3.55, rx: -Math.PI / 2 },
    { geo: B(1.66, 0.18, 6.6), color: accent, y: 1.45, z: 0.3 },
    { geo: B(1.2, 0.55, 0.9), color: 0x14161a, y: 2.4, z: 3.6, rx: -0.45 },
    { geo: B(1.64, 0.12, 3.8), color: 0xd93b2f, y: 2.55, z: 0.7 },
    { geo: B(1.64, 0.12, 3.8), color: 0xf2c12e, y: 2.42, z: 0.7 },
    { geo: B(1.64, 0.12, 3.8), color: 0x2ecc71, y: 2.29, z: 0.7 },
    { geo: B(1.64, 0.12, 3.8), color: 0x1f78d1, y: 2.16, z: 0.7 },
    { geo: B(1.64, 0.12, 3.8), color: 0x7b2cbf, y: 2.03, z: 0.7 },
    { geo: B(4.8, 0.18, 2.0), color: body, x: 2.9, y: 1.35, z: 0.3, ry: 0.42 },
    { geo: B(4.8, 0.18, 2.0), color: body, x: -2.9, y: 1.35, z: 0.3, ry: -0.42 },
    { geo: B(0.16, 0.8, 1.1), color: accent, x: 4.95, y: 1.75, z: -0.65 },
    { geo: B(0.16, 0.8, 1.1), color: accent, x: -4.95, y: 1.75, z: -0.65 },
    { geo: C(0.44, 1.8, 10), color: 0xd8dde3, x: 1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.44, 1.8, 10), color: 0xd8dde3, x: -1.08, y: 2.3, z: -2.5, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: 1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: C(0.45, 0.2, 10), color: DARK, x: -1.08, y: 2.3, z: -3.45, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.16, 1.7, 0.14, 0.9, 2.0, -0.55), color: body, y: 3.55, z: -4.35 },
    { geo: B(3.6, 0.14, 1.0), color: body, y: 4.55, z: -4.75 },
    { geo: B(3.62, 0.16, 0.3), color: accent, y: 4.55, z: -4.42 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.9, y: 0.6, z: 0.3 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.9, y: 0.6, z: 0.3 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.9, y: 0.28, z: 0.3, rz: Math.PI / 2 },
    { geo: B(0.1, 0.8, 0.12), color: DARK, y: 0.6, z: 3.5 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.5, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  return { group, prop: null };
}

// chunky chocolate-brown freighter
function buildChocolateCourier() {
  const BRN = 0x6e4220, CRM = 0xf0e6c8;
  const group = new THREE.Group();
  const parts = [
    { geo: B(2.1, 2.1, 4.0), color: BRN, y: 2.0, z: 0.35 },
    { geo: taperBoxGeo(1.95, 1.95, 1.15, 1.35, 1.7), color: BRN, y: 1.9, z: 3.25, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.9, 1.9, 0.85, 1.35, 2.3), color: BRN, y: 2.1, z: -2.7, rx: -Math.PI / 2 },
    { geo: B(2.14, 0.28, 4.02), color: CRM, y: 1.2, z: 0.35 },
    { geo: B(1.55, 0.65, 0.7), color: GLASS, y: 2.5, z: 2.55, rx: -0.3 },
    { geo: B(10.2, 0.26, 2.1), color: BRN, y: 3.25, z: 0.25 },
    { geo: B(0.85, 0.28, 2.12), color: CRM, x: 4.65, y: 3.25, z: 0.25 },
    { geo: B(0.85, 0.28, 2.12), color: CRM, x: -4.65, y: 3.25, z: 0.25 },
    { geo: B(0.9, 0.7, 0.9), color: 0xa07b50, y: 3.75, z: 0.8 },
    { geo: B(0.9, 0.7, 0.9), color: 0x8a6543, y: 3.75, z: -0.6 },
    { geo: taperBoxGeo(0.2, 1.55, 0.16, 0.9, 1.75, -0.4), color: CRM, y: 3.45, z: -3.5 },
    { geo: B(3.3, 0.15, 1.05), color: BRN, y: 2.55, z: -3.8 },
    { geo: B(0.14, 1.05, 0.18), color: DARK, x: 0.95, y: 0.7, z: 0.35, rz: -0.3 },
    { geo: B(0.14, 1.05, 0.18), color: DARK, x: -0.95, y: 0.7, z: 0.35, rz: 0.3 },
    { geo: C(0.34, 0.26, 10), color: WHEEL, x: 1.2, y: 0.34, z: 0.35, rz: Math.PI / 2 },
    { geo: C(0.34, 0.26, 10), color: WHEEL, x: -1.2, y: 0.34, z: 0.35, rz: Math.PI / 2 },
    { geo: B(0.12, 0.9, 0.12), color: DARK, y: 0.7, z: 2.9 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, y: 0.26, z: 2.9, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.22, 0.48, 8), color: CRM, rx: Math.PI / 2, z: 0.26 },
    { geo: B(0.2, 2.7, 0.1), color: 0x26262a, z: 0.03 },
  ]);
  prop.position.set(0, 1.85, 4.05);
  group.add(prop);
  return { group, prop };
}

// silver chrome private jet
function buildSilverArrow() {
  return buildColorJet(0xc8ccd2, 0xe8eaee, 0x1a1a20);
}

// emerald green cruiser jet
function buildEmeraldCruiser() {
  return buildColorJet(0x1e8c4a, 0xa8f0c8, 0x0a2014);
}

// yellow checker taxi plane
function buildSkyTaxi() {
  const YEL = 0xf2c12e, BLK = 0x1a1a1e;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.4, 1.4, 2.7), color: YEL, y: 1.55, z: 0.5 },
    { geo: B(1.44, 0.35, 2.72), color: BLK, y: 1.55, z: 0.5 },
    // checker blocks
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: 0.72, y: 1.9, z: 0.9 },
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: 0.72, y: 1.55, z: 0.55 },
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: 0.72, y: 1.9, z: 0.2 },
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: -0.72, y: 1.9, z: 0.9 },
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: -0.72, y: 1.55, z: 0.55 },
    { geo: B(0.35, 0.35, 0.35), color: BLK, x: -0.72, y: 1.9, z: 0.2 },
    { geo: taperBoxGeo(1.35, 1.35, 0.9, 0.95, 1.05), color: YEL, y: 1.5, z: 2.4, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.25, 1.25, 0.5, 0.85, 2.1), color: YEL, y: 1.65, z: -1.6, rx: -Math.PI / 2 },
    { geo: B(7.0, 0.18, 1.4), color: YEL, y: 2.7, z: 0.45 },
    { geo: B(0.6, 0.2, 1.42), color: BLK, x: 3.2, y: 2.7, z: 0.45 },
    { geo: B(0.6, 0.2, 1.42), color: BLK, x: -3.2, y: 2.7, z: 0.45 },
    { geo: B(1.1, 0.5, 0.48), color: GLASS, y: 2.0, z: 1.65, rx: -0.32 },
    { geo: B(0.5, 0.28, 0.6), color: 0xf2c12e, y: 2.45, z: 0.1 }, // taxi light
    { geo: taperBoxGeo(0.12, 1.05, 0.1, 0.55, 1.15, -0.25), color: BLK, y: 2.55, z: -2.4 },
    { geo: B(2.3, 0.1, 0.8), color: YEL, y: 2.0, z: -2.55 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.62, y: 0.55, z: 0.4, rz: -0.38 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.62, y: 0.55, z: 0.4, rz: 0.38 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: 0.88, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: C(0.26, 0.2, 10), color: WHEEL, x: -0.88, y: 0.26, z: 0.4, rz: Math.PI / 2 },
    { geo: B(0.1, 0.7, 0.1), color: DARK, y: 0.55, z: 2.05 },
    { geo: C(0.2, 0.16, 10), color: WHEEL, y: 0.2, z: 2.05, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.16, 0.36, 8), color: YEL, rx: Math.PI / 2, z: 0.2 },
    { geo: B(0.14, 2.1, 0.07), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.45, 2.95);
  group.add(prop);
  return { group, prop };
}

// purple night courier twin turboprop
function buildNightCourier() {
  const PURP = 0x4a0080, SIL = 0xd0d4da;
  const group = new THREE.Group();
  const parts = [
    { geo: C(0.72, 5.4, 12), color: PURP, y: 1.9, z: 0.2, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.4, 1.4, 0.5, 0.55, 1.6), color: PURP, y: 1.9, z: 3.7, rx: Math.PI / 2 },
    { geo: taperBoxGeo(1.4, 1.4, 0.55, 0.95, 2.0), color: PURP, y: 2.05, z: -3.2, rx: -Math.PI / 2 },
    { geo: B(1.5, 0.14, 5.8), color: SIL, y: 2.25, z: 0.2 },
    { geo: B(1.1, 0.5, 0.8), color: GLASS, y: 2.4, z: 3.1, rx: -0.4 },
    { geo: B(1.5, 0.26, 3.2), color: 0x1a0a28, y: 2.45, z: 0.4 },
    { geo: B(9.0, 0.18, 1.7), color: PURP, y: 2.55, z: 0.5 },
    { geo: B(0.7, 0.2, 1.72), color: SIL, x: 4.15, y: 2.55, z: 0.5 },
    { geo: B(0.7, 0.2, 1.72), color: SIL, x: -4.15, y: 2.55, z: 0.5 },
    { geo: C(0.38, 1.5, 10), color: SIL, x: 2.4, y: 2.15, z: 0.9, rx: Math.PI / 2 },
    { geo: C(0.38, 1.5, 10), color: SIL, x: -2.4, y: 2.15, z: 0.9, rx: Math.PI / 2 },
    { geo: taperBoxGeo(0.14, 1.5, 0.12, 0.8, 1.7, -0.45), color: PURP, y: 3.3, z: -3.9 },
    { geo: B(3.0, 0.12, 0.9), color: SIL, y: 4.2, z: -4.15 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: 0.85, y: 0.6, z: 0.2 },
    { geo: B(0.1, 0.85, 0.14), color: DARK, x: -0.85, y: 0.6, z: 0.2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: 0.85, y: 0.28, z: 0.2, rz: Math.PI / 2 },
    { geo: C(0.28, 0.22, 10), color: WHEEL, x: -0.85, y: 0.28, z: 0.2, rz: Math.PI / 2 },
    { geo: B(0.1, 0.75, 0.12), color: DARK, y: 0.6, z: 3.0 },
    { geo: C(0.22, 0.18, 10), color: WHEEL, y: 0.22, z: 3.0, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const props = [];
  for (const sx of [-2.4, 2.4]) {
    const prop = staticMesh([
      { geo: new THREE.ConeGeometry(0.16, 0.35, 8), color: SIL, rx: Math.PI / 2, z: 0.2 },
      { geo: B(0.14, 1.9, 0.07), color: 0x26262a, z: 0.02 },
    ]);
    prop.position.set(sx, 2.15, 1.7);
    group.add(prop);
    props.push(prop);
  }
  return { group, prop: props[0], props };
}

// sunset orange stunt monoplane
function buildSunsetStunt() {
  const ORG = 0xf07818, CRM = 0xfff0d8;
  const group = new THREE.Group();
  const parts = [
    { geo: B(1.05, 1.05, 2.0), color: ORG, y: 1.45, z: 0.55 },
    { geo: B(1.09, 0.22, 2.02), color: CRM, y: 1.1, z: 0.55 },
    { geo: taperBoxGeo(1.0, 1.0, 0.45, 0.7, 2.6), color: ORG, y: 1.55, z: -1.55, rx: -Math.PI / 2 },
    { geo: C(0.48, 0.32, 10), color: 0x3c3c42, y: 1.45, z: 1.65, rx: Math.PI / 2 },
    { geo: B(0.65, 0.35, 0.75), color: 0x14161a, y: 2.0, z: 0.05 },
    { geo: B(0.68, 0.28, 0.1), color: GLASS, y: 2.1, z: 0.45, rx: -0.35 },
    { geo: B(7.4, 0.14, 1.35), color: CRM, y: 1.15, z: 0.45 },
    { geo: B(0.65, 0.16, 1.37), color: ORG, x: 3.35, y: 1.15, z: 0.45 },
    { geo: B(0.65, 0.16, 1.37), color: ORG, x: -3.35, y: 1.15, z: 0.45 },
    { geo: taperBoxGeo(0.12, 1.05, 0.1, 0.55, 1.2, -0.25), color: ORG, y: 2.35, z: -2.55 },
    { geo: B(2.5, 0.1, 0.85), color: CRM, y: 1.8, z: -2.65 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: 0.65, y: 0.6, z: 0.6, rz: -0.4 },
    { geo: B(0.1, 0.9, 0.14), color: DARK, x: -0.65, y: 0.6, z: 0.6, rz: 0.4 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: 0.9, y: 0.3, z: 0.6, rz: Math.PI / 2 },
    { geo: C(0.3, 0.2, 10), color: WHEEL, x: -0.9, y: 0.3, z: 0.6, rz: Math.PI / 2 },
  ];
  group.add(staticMesh(parts));
  const prop = staticMesh([
    { geo: new THREE.ConeGeometry(0.17, 0.38, 8), color: ORG, rx: Math.PI / 2, z: 0.2 },
    { geo: B(0.16, 2.35, 0.08), color: 0x26262a, z: 0.02 },
  ]);
  prop.position.set(0, 1.45, 1.9);
  group.add(prop);
  return { group, prop };
}

// the planes you can buy at the Store (or unlock via special events), keyed by id
const BUYABLE_PLANES = {
  goldjet: { make: buildGoldJet, name: 'Gold Star Jet', cruise: 75 },
  bluejet: { make: buildBlueJet, name: 'Blue Sky Jet', cruise: 72 },
  // event rewards (not in the coin store — unlocked by finishing seasonal events)
  starjet: { make: () => buildColorJet(0xd4dbe6, 0x3de0ff, 0x0a1a28), name: 'Star Jet', cruise: 80 },
  sunjet: { make: () => buildColorJet(0xf2b211, 0xfff0c0, 0x2a2008), name: 'Sun Jet', cruise: 72 },
  patriot: { make: () => buildColorJet(0xb22234, 0xf4f4f6, 0x3c3b6e), name: 'Patriot Jet', cruise: 74 },
  midnightjet: { make: () => buildColorJet(0x14182a, 0xf2c12e, 0x0a0c14), name: 'Midnight Jet', cruise: 78 },
  heartjet: { make: () => buildColorJet(0xff6fb5, 0xfff0f6, 0x4a1830), name: 'Heart Jet', cruise: 70 },
  rodeojet: { make: () => buildColorJet(0x8a4a28, 0xf2c12e, 0x2a1a10), name: 'Rodeo Jet', cruise: 68 },
  fiestajet: { make: () => buildColorJet(0xe23b6a, 0xf2c12e, 0x1a2040), name: 'Fiesta Jet', cruise: 72 },
  bonnetjet: { make: () => buildColorJet(0x4a3a8a, 0xc9b8f0, 0x1a1430), name: 'Bonnet Jet', cruise: 70 },
  honorjet: { make: () => buildColorJet(0x3c3b6e, 0xf4f4f6, 0xb22234), name: 'Honor Jet', cruise: 74 },
  fairjet: { make: () => buildColorJet(0xc8102e, 0xf2c12e, 0x1d3f8f), name: 'Big Tex Jet', cruise: 70 },
  racejet: { make: () => buildColorJet(0xdc0000, 0xf4f4f6, 0x141414), name: 'Race Jet', cruise: 92 },
  feastjet: { make: () => buildColorJet(0xc4682a, 0xf2d2a2, 0x4a2810), name: 'Feast Jet', cruise: 68 },
  hollyjet: { make: () => buildColorJet(0xb22234, 0x1f6b3a, 0xf4f4f6), name: 'Holly Jet', cruise: 72 },
};

// full catalog used by the Air Depot reserve wing + ambient traffic rotation
// (all free / public — park at the hangar and fly any of them)
const PLANE_CATALOG = [
  { make: buildConcorde, name: 'Concorde', cruise: 105 },
  { make: buildStealthWing, name: 'Stealth Wing', cruise: 85 },
  { make: buildGreenJet, name: 'Lightning Jet', cruise: 78 },
  { make: buildRedJet, name: 'Red Private Jet', cruise: 70 },
  { make: buildBlueJet, name: 'Blue Sky Jet', cruise: 72 },
  { make: buildStuntBiplane, name: 'Stunt Biplane', cruise: 36 },
  { make: buildPurpleJet, name: 'Purple Jet', cruise: 70 },
  { make: buildOrangeJet, name: 'Sunset Jet', cruise: 68 },
  { make: buildPinkJet, name: 'Pink Jet', cruise: 68 },
  { make: buildTealJet, name: 'Teal Jet', cruise: 70 },
  { make: buildWhiteJet, name: 'Cloud Jet', cruise: 72 },
  { make: buildBlackJet, name: 'Night Jet', cruise: 74 },
  { make: buildCamoJet, name: 'Camo Jet', cruise: 66 },
  { make: buildTurboProp, name: 'Twin Turboprop', cruise: 52 },
  { make: buildCargoHauler, name: 'Cargo Hauler', cruise: 48 },
  { make: buildCropDuster, name: 'Crop Duster', cruise: 34 },
  { make: buildSeaplane, name: 'Blue Seaplane', cruise: 40 },
  { make: buildAirTaxi, name: 'Air Taxi', cruise: 42 },
  { make: buildGoldJet, name: 'Gold Star Jet', cruise: 75 },
  { make: () => buildBizJet('netjets'), name: 'NetJets Jet', cruise: 68 },
  { make: () => buildBizJet('nicholas'), name: 'Nicholas Air Jet', cruise: 68 },
  { make: () => buildPlane(LIVERIES[0]), name: LIVERY_NAMES[0], cruise: 45 },
  { make: () => buildPlane(LIVERIES[1]), name: LIVERY_NAMES[1], cruise: 45 },
  { make: () => buildPlane(LIVERIES[2]), name: LIVERY_NAMES[2], cruise: 45 },
  // new public fleet
  { make: buildSkyRanger, name: 'Sky Ranger', cruise: 46 },
  { make: buildFireBomber, name: 'Fire Bomber', cruise: 44 },
  { make: buildMailRunner, name: 'Mail Runner', cruise: 43 },
  { make: buildSafariScout, name: 'Safari Scout', cruise: 42 },
  { make: buildNeonRacer, name: 'Neon Racer', cruise: 82 },
  { make: buildHoneybee, name: 'Honeybee Biplane', cruise: 34 },
  { make: buildSkyAmbulance, name: 'Sky Ambulance', cruise: 45 },
  { make: buildRedSeaplane, name: 'Red Seaplane', cruise: 40 },
  { make: buildLimeHopper, name: 'Lime Hopper', cruise: 41 },
  { make: buildFrostFlyer, name: 'Frost Flyer', cruise: 72 },
  { make: buildRainbowJet, name: 'Rainbow Jet', cruise: 74 },
  { make: buildChocolateCourier, name: 'Chocolate Courier', cruise: 47 },
  { make: buildSilverArrow, name: 'Silver Arrow Jet', cruise: 76 },
  { make: buildEmeraldCruiser, name: 'Emerald Cruiser', cruise: 70 },
  { make: buildSkyTaxi, name: 'Sky Taxi', cruise: 40 },
  { make: buildNightCourier, name: 'Night Courier', cruise: 54 },
  { make: buildSunsetStunt, name: 'Sunset Stunt', cruise: 38 },
];

// --- airport ground layout (all local coords, +Z along the runway) -------------
// S = 3: every field is ~3× the original strip so there's room for a real
// terminal, LEGO store, vending, arcade, and a bigger apron & hangar.
const S = 3;

function airportParts() {
  const parts = [];
  // runway slab (~270 × 42)
  parts.push({ geo: B(14 * S, 0.5, 90 * S), color: ASPHALT, y: 0 });
  parts.push({ geo: B(0.35 * S, 0.06, 86 * S), color: WHITE, x: 6.5 * S, y: 0.27 });
  parts.push({ geo: B(0.35 * S, 0.06, 86 * S), color: WHITE, x: -6.5 * S, y: 0.27 });
  for (let k = 0; k < 27; k++) {
    parts.push({ geo: B(0.55 * S, 0.06, 3.4 * S), color: WHITE, y: 0.27, z: -108 + k * 8 });
  }
  for (const ze of [-41.5 * S, 41.5 * S]) {
    for (const sx of [-5.1, -1.7, 1.7, 5.1]) {
      parts.push({ geo: B(1.2 * S, 0.06, 4.2 * S), color: WHITE, x: sx * S, y: 0.27, z: ze });
    }
  }
  // taxiway + big parking apron
  parts.push({ geo: B(5 * S, 0.5, 10 * S), color: CONCRETE, x: 9 * S, y: 0 });
  parts.push({ geo: B(22 * S, 0.5, 28 * S), color: CONCRETE, x: 24 * S, y: 0 });
  parts.push({ geo: B(14 * S, 0.06, 0.45 * S), color: YELLOW, x: 16 * S, y: 0.27 });
  parts.push({ geo: B(0.45 * S, 0.06, 8 * S), color: YELLOW, x: 24 * S, y: 0.28 });
  // windsock pole
  parts.push({ geo: B(0.9 * S, 0.5, 0.9 * S), color: CONCRETE, x: -11 * S, y: 0.25, z: 30 * S });
  parts.push({ geo: C(0.12, 8.5, 8), color: SILVER, x: -11 * S, y: 4.5, z: 30 * S });
  // (the control tower and the hangar are built in buildAirports from gfx/shed.js)
  parts.push({ geo: B(2.0, 2.0, 2.0), color: 0x8a6543, x: 42 * S + 4, y: 1.3, z: 6 });
  parts.push({ geo: B(1.4, 1.4, 1.4), color: 0xa07b50, x: 42 * S + 2, y: 1.0, z: 7 });
  // fuel drums
  parts.push({ geo: C(0.7, 1.6, 10), color: DRUM_RED, x: 32 * S, y: 0.8, z: -16 * S });
  parts.push({ geo: C(0.7, 1.6, 10), color: SILVER, x: 33.5 * S, y: 0.8, z: -16.5 * S });
  parts.push({ geo: C(0.7, 1.6, 10), color: DRUM_RED, x: 32.8 * S, y: 0.8, z: -17.5 * S });
  parts.push({ geo: C(0.65, 1.7, 10), color: DRUM_RED, x: 34.5 * S, y: 0.65, z: -15.8 * S, rz: Math.PI / 2 });
  // welcome board posts
  parts.push({ geo: B(0.25, 3.4, 0.25), color: WOOD, x: 22 * S, y: 1.7, z: -26 * S - 1.6 });
  parts.push({ geo: B(0.25, 3.4, 0.25), color: WOOD, x: 22 * S, y: 1.7, z: -26 * S + 1.6 });
  return parts;
}

// walk-in terminal next to the apron: LEGO store, vending, arcade, café
// returns amenity spots in WORLD coords for main.js to wire Press-E actions
function buildAirportTerminal(scene, ap, gy, yaw) {
  // terminal sits on the +X apron side, south of the gate
  const TX = 30 * S, TZ = 22 * S; // local center of the terminal pad
  const parts = [];
  // foundation + floor
  parts.push({ geo: B(28, 0.45, 20), color: 0x8e9095, x: TX, y: 0.1, z: TZ });
  parts.push({ geo: B(26, 0.2, 18), color: 0xc9cdd4, x: TX, y: 0.35, z: TZ });
  // exterior walls (door gap on the apron-facing -Z side)
  parts.push({ geo: B(26, 5.2, 0.45), color: 0xdfe3ea, x: TX, y: 2.9, z: TZ + 9 });   // back
  parts.push({ geo: B(0.45, 5.2, 18), color: 0xdfe3ea, x: TX - 13, y: 2.9, z: TZ }); // left
  parts.push({ geo: B(0.45, 5.2, 18), color: 0xdfe3ea, x: TX + 13, y: 2.9, z: TZ }); // right
  parts.push({ geo: B(9, 5.0, 0.4), color: GLASS, x: TX - 7.5, y: 2.8, z: TZ - 9 });
  parts.push({ geo: B(9, 5.0, 0.4), color: GLASS, x: TX + 7.5, y: 2.8, z: TZ - 9 });
  // roof + skylight strip
  parts.push({ geo: B(28, 0.5, 21), color: 0x5a5e66, x: TX, y: 5.7, z: TZ });
  parts.push({ geo: B(10, 0.2, 6), color: GLASS, x: TX, y: 5.95, z: TZ });
  // ---- LEGO store bay (left, red/yellow bricks) ----
  parts.push({ geo: B(8.5, 3.6, 7.5), color: 0xc8102e, x: TX - 7.5, y: 2.2, z: TZ + 2 });
  parts.push({ geo: B(8.7, 0.35, 7.7), color: 0xf2c12e, x: TX - 7.5, y: 4.1, z: TZ + 2 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    parts.push({
      geo: C(0.28, 0.18, 8), color: 0xf2c12e,
      x: TX - 10 + i * 1.6, y: 4.35, z: TZ - 0.5 + j * 1.6,
    });
  }
  // shelves of brick boxes
  for (let i = 0; i < 5; i++) {
    const col = [0xc8102e, 0x0055bf, 0x00852b, 0xf2c12e, 0xf37021][i];
    parts.push({ geo: B(0.9, 0.55, 0.9), color: col, x: TX - 10 + i * 1.35, y: 1.0, z: TZ + 4.2 });
    parts.push({ geo: B(0.9, 0.55, 0.9), color: col, x: TX - 10 + i * 1.35, y: 1.6, z: TZ + 4.2 });
  }
  // counter + clerk
  parts.push({ geo: B(3.2, 1.1, 1.2), color: 0xf2c12e, x: TX - 7.5, y: 0.9, z: TZ - 0.5 });
  parts.push(
    { geo: B(0.32, 0.8, 0.34), color: 0x2c3550, x: TX - 7.5, y: 0.7, z: TZ + 0.6 },
    { geo: B(0.74, 0.9, 0.44), color: 0xc8102e, x: TX - 7.5, y: 1.55, z: TZ + 0.6 },
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: TX - 7.5, y: 2.22, z: TZ + 0.6 },
  );
  // ---- vending machine bank (center) ----
  const vendCols = [0xc0392b, 0x2e6da4, 0x27ae60, 0x8e44ad];
  for (let i = 0; i < 4; i++) {
    const vx = TX + 1.5 + i * 1.7;
    parts.push({ geo: B(1.4, 2.4, 0.9), color: vendCols[i], x: vx, y: 1.5, z: TZ + 6.5 });
    parts.push({ geo: B(1.1, 1.4, 0.1), color: 0x9fd8f0, x: vx, y: 1.7, z: TZ + 6.05 });
    parts.push({ geo: B(0.5, 0.35, 0.15), color: DARK, x: vx, y: 0.7, z: TZ + 6.05 });
  }
  // ---- arcade cabinets ----
  const arcCols = [0xd93b2f, 0x1f78d1, 0xf2b211, 0x8a4bd6];
  for (let i = 0; i < 4; i++) {
    const ax = TX + 1 + i * 1.8;
    parts.push({ geo: B(1.3, 2.2, 1.1), color: arcCols[i], x: ax, y: 1.4, z: TZ - 4.5 });
    parts.push({ geo: B(1.15, 0.7, 0.25), color: DARK, x: ax, y: 1.85, z: TZ - 3.9, rx: -0.45 });
    parts.push({ geo: B(1.0, 0.55, 0.08), color: 0x59f0ff, x: ax, y: 1.9, z: TZ - 3.75, rx: -0.45 });
  }
  // ---- café / snack bar (right) ----
  parts.push({ geo: B(7, 1.15, 2.2), color: 0x6b4a2e, x: TX + 8.5, y: 0.95, z: TZ + 1 });
  parts.push({ geo: B(7.2, 0.14, 2.4), color: 0xc9a26b, x: TX + 8.5, y: 1.55, z: TZ + 1 });
  parts.push({ geo: C(0.35, 0.9, 10), color: 0x3a2a1a, x: TX + 10.5, y: 2.1, z: TZ + 1 }); // coffee urn
  parts.push(
    { geo: B(0.32, 0.8, 0.34), color: 0x2c3550, x: TX + 8.5, y: 0.7, z: TZ + 2.2 },
    { geo: B(0.74, 0.9, 0.44), color: 0xffffff, x: TX + 8.5, y: 1.55, z: TZ + 2.2 },
    { geo: B(0.9, 0.45, 0.5), color: 0x2a4d7a, x: TX + 8.5, y: 1.55, z: TZ + 2.2 }, // apron
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: TX + 8.5, y: 2.22, z: TZ + 2.2 },
  );
  // seating
  for (const [sx, sz] of [[TX + 6, TZ - 3], [TX + 9, TZ - 3], [TX + 6, TZ - 5.5], [TX + 9, TZ - 5.5]]) {
    parts.push({ geo: B(1.2, 0.45, 1.2), color: 0x3a5a7a, x: sx, y: 0.65, z: sz });
    parts.push({ geo: B(1.2, 0.7, 0.25), color: 0x2a4a6a, x: sx, y: 1.0, z: sz - 0.5 });
  }
  // baggage cart
  parts.push({ geo: B(1.6, 0.9, 2.4), color: 0x55585f, x: TX - 1, y: 0.7, z: TZ - 6.5 });
  for (const wz of [TZ - 7.3, TZ - 5.7]) for (const wx of [TX - 1.6, TX - 0.4])
    parts.push({ geo: C(0.28, 0.22, 8), color: WHEEL, x: wx, y: 0.28, z: wz, rz: Math.PI / 2 });

  const mesh = staticMesh(parts);
  mesh.position.set(ap.x, gy, ap.z);
  mesh.rotation.y = yaw;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);

  // walkable terminal floor + wall blockers (door gap on front)
  const [fx, fz] = lw(ap.x, ap.z, yaw, TX, TZ);
  addWalkable(fx, fz, yaw, 13, 9, gy + 0.45);
  const wall = (lx, lz, hw, hl, top = gy + 5.4) => {
    const [wx, wz] = lw(ap.x, ap.z, yaw, lx, lz);
    addBlocker(wx, wz, yaw, hw, hl, top);
  };
  wall(TX, TZ + 9, 13, 0.3);
  wall(TX - 13, TZ, 0.3, 9);
  wall(TX + 13, TZ, 0.3, 9);
  wall(TX - 7.5, TZ - 9, 4.5, 0.25);
  wall(TX + 7.5, TZ - 9, 4.5, 0.25);
  wall(TX - 7.5, TZ + 2, 4.3, 3.8, gy + 4.2); // LEGO shop mass

  // LEGO store sign
  {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2c12e'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#c8102e';
    ctx.font = 'bold 64px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LEGO STORE', 256, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      B(6.5, 1.5, 0.15),
      [
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ map: tex }),
        new THREE.MeshLambertMaterial({ map: tex }),
      ],
    );
    const [sx, sz] = lw(ap.x, ap.z, yaw, TX - 7.5, TZ - 1.8);
    sign.position.set(sx, gy + 4.6, sz);
    sign.rotation.y = yaw;
    scene.add(sign);
  }

  // amenity interaction points (world coords)
  const spot = (lx, lz, kind, label) => {
    const [x, z] = lw(ap.x, ap.z, yaw, lx, lz);
    return { x, z, r: 4.5, kind, label, airport: ap.name };
  };
  return [
    spot(TX - 7.5, TZ - 1.5, 'lego', '🧱 Press E — LEGO Store!'),
    spot(TX + 3, TZ + 5.5, 'vending', '🥤 Press E — vending machine'),
    spot(TX + 3, TZ - 4.5, 'arcade', '🕹 Press E — play the airport arcade'),
    spot(TX + 8.5, TZ + 0.2, 'cafe', '☕ Press E — airport café'),
  ];
}

// --- Aspen's posh FBO: a walk-in timber-and-glass mountain lodge ----------------
// Built beside the apron (local +Z runway convention). A stone fireplace lounge,
// a concierge desk, big glass front, and two fancy cars parked out front.
function buildAspenFBO(scene, ap, gy) {
  // sits further out on the enlarged apron (local center ~ CX,CZ)
  const yaw = ap.yaw;
  const CX = 55 * S, CZ = 40 * S;
  const LODGE = 0x6b4a2e, BEAM = 0x47331f, ROOF = 0x3d3a34, STONE = 0x8a8079, LEATHER = 0x2f5a3f;
  const parts = [];
  const person = (lx, lz, shirt) => parts.push(
    { geo: B(0.3, 0.8, 0.34), color: 0x2c3550, x: lx, y: 0.7, z: lz },
    { geo: B(0.74, 0.9, 0.44), color: shirt, x: lx, y: 1.55, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx - 0.48, y: 1.5, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx + 0.48, y: 1.5, z: lz },
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: lx, y: 2.22, z: lz },
  );
  parts.push({ geo: B(22, 0.4, 20), color: STONE, x: CX, y: -0.05, z: CZ });
  parts.push({ geo: B(20, 0.5, 18), color: 0x6e4a2c, x: CX, y: 0.15, z: CZ });
  parts.push({ geo: B(19, 5.5, 0.5), color: LODGE, x: CX, y: 3.0, z: CZ + 8.5 });
  parts.push({ geo: B(0.5, 5.5, 17), color: LODGE, x: CX - 9.5, y: 3.0, z: CZ });
  parts.push({ geo: B(0.5, 5.5, 17), color: LODGE, x: CX + 9.5, y: 3.0, z: CZ });
  parts.push({ geo: B(7.5, 5.0, 0.5), color: GLASS, x: CX - 5, y: 2.8, z: CZ - 8.5 });
  parts.push({ geo: B(7.5, 5.0, 0.5), color: GLASS, x: CX + 5, y: 2.8, z: CZ - 8.5 });
  parts.push({ geo: B(19.5, 0.6, 0.6), color: BEAM, x: CX, y: 5.5, z: CZ - 8.5 });
  for (const [px, pz] of [[CX - 9.5, CZ - 8.5], [CX + 9.5, CZ - 8.5], [CX - 9.5, CZ + 8.5], [CX + 9.5, CZ + 8.5]])
    parts.push({ geo: B(0.6, 5.8, 0.6), color: BEAM, x: px, y: 2.9, z: pz });
  parts.push({ geo: roofGeo(18.5, 3.4, 20, 10), color: ROOF, x: CX, y: 5.8, z: CZ, ry: Math.PI / 2 });
  parts.push({ geo: B(21, 0.4, 2.0), color: ROOF, x: CX, y: 5.7, z: CZ - 9.5 });
  parts.push({ geo: B(2.4, 9, 2.4), color: STONE, x: CX, y: 4.5, z: CZ + 9.5 });
  parts.push({ geo: B(2.8, 2.4, 0.6), color: 0x6a6258, x: CX, y: 1.5, z: CZ + 7.8 });
  parts.push({ geo: B(1.3, 1.0, 0.3), color: 0xff8326, x: CX, y: 0.85, z: CZ + 7.5 });
  parts.push({ geo: B(7, 0.06, 5.5), color: 0x6b2a2a, x: CX + 1, y: 0.42, z: CZ + 2 });
  for (const sx of [CX - 3, CX + 4]) {
    parts.push({ geo: B(2.6, 0.5, 1.2), color: LEATHER, x: sx, y: 0.7, z: CZ + 1 });
    parts.push({ geo: B(2.6, 0.7, 0.25), color: LEATHER, x: sx, y: 1.05, z: CZ + 0.4 });
  }
  parts.push({ geo: B(4.5, 1.1, 1.6), color: LODGE, x: CX - 5, y: 0.7, z: CZ + 5 });
  person(CX - 5, CZ + 6.2, 0x2a4d7a);
  person(CX + 3, CZ - 3, 0x8e44ad);
  person(CX - 2, CZ - 2, 0xb9892b);

  const m = staticMesh(parts);
  m.position.set(ap.x, gy, ap.z);
  m.rotation.y = yaw;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  scene.add(m);
  // two fancy cars parked out front (gfx/roadcar.js)
  for (const [type, lx, lz, color] of [['super', CX - 8, CZ - 16, 0xb3161c], ['suv', CX + 6, CZ - 16, 0x14181c]]) {
    const f = roadCarFleet(type, [{ x: lx, y: 0, z: lz, yaw: 0, color }]);
    f.position.set(ap.x, gy, ap.z); f.rotation.y = yaw; scene.add(f);
  }

  const [fx, fz] = lw(ap.x, ap.z, yaw, CX, CZ);
  addWalkable(fx, fz, yaw, 10, 9, gy + 0.3);
  const wall = (lx, lz, hw, hl) => { const [wx, wz] = lw(ap.x, ap.z, yaw, lx, lz); addBlocker(wx, wz, yaw, hw, hl, gy + 5.8); };
  wall(CX, CZ + 8.5, 9.5, 0.3);
  wall(CX - 9.5, CZ, 0.3, 8.5); wall(CX + 9.5, CZ, 0.3, 8.5);
  wall(CX - 5, CZ - 8.5, 3.8, 0.3); wall(CX + 5, CZ - 8.5, 3.8, 0.3);
}

// --- public entry ---------------------------------------------------------------
export function buildAirports(scene, airports) {
  const byId = {};
  const fleets = {};  // id -> [plane groups] available at that field
  const socks = [];   // { mesh, base, phase }
  const props = [];   // { mesh, speed }
  const pilots = [];  // { mesh, baseY, phase } — gentle idle bob
  const amenities = []; // Press-E spots: LEGO store, vending, arcade, café

  airports.forEach((ap, i) => {
    const gy = heightAt(ap.x, ap.z);
    const yaw = ap.yaw;

    // one merged static mesh per airfield, oriented by yaw
    const field = staticMesh(airportParts());
    field.position.set(ap.x, gy, ap.z);
    field.rotation.y = yaw;
    field.matrixAutoUpdate = false;
    field.updateMatrix();
    scene.add(field);
    // the runway and apron surfaces: real asphalt and concrete (gfx/city.js) laid on the slabs
    for (const [lx, lz, w, d, kind, tint] of [[0, 0, 14 * S, 90 * S, 'asphalt', 0x55585e], [9 * S, 0, 5 * S, 10 * S, 'paving', 0xa9aaa6], [24 * S, 0, 22 * S, 28 * S, 'paving', 0xa9aaa6]]) {
      const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 12), Math.ceil(d / 12)); g.rotateX(-Math.PI / 2); g.translate(lx, 0.256, lz);
      const P = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(P.count * 3), c = new THREE.Color(tint);
      for (let k = 0; k < P.count; k++) { uv.setXY(k, P.getX(k) / GROUND_TILE[kind], P.getZ(k) / GROUND_TILE[kind]); col.set([c.r, c.g, c.b], k * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; m.position.set(ap.x, gy, ap.z); m.rotation.y = yaw; scene.add(m);
    }
    // the hangar: a steel-framed shed open toward the apron, doors slid back; the control tower
    {
      const shed = buildShed({ w: 16 * S, d: 18 * S, eave: 7, roof: 'gable', rise: 5, bay: 6, wall: HANGAR_RED, trim: 0xe4e2da, roofColor: 0xc9ced3, plinth: 0.3, open: 'left', seed: 40 + i, windows: { sill: 4.2, h: 1.4 } });
      const [hx, hz] = lw(ap.x, ap.z, yaw, 42 * S, 0);
      shed.group.position.set(hx, gy, hz); shed.group.rotation.y = yaw; scene.add(shed.group);
      for (const l of shed.lights) { const [x, z] = lw(hx, hz, yaw, l.x, l.z); addNightWindow(x, gy + l.y, z, yaw + l.yaw, l.w, l.h, 0xffe2b0); }
      const tower = buildControlTower({ h: 11 });
      const [tx, tz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
      tower.group.position.set(tx, gy + 0.2, tz); tower.group.rotation.y = yaw - Math.PI / 2; scene.add(tower.group);
    }

    // solid ground under the WHOLE field — runway, hangar, terminal, and tower
    if (ap.earth) {
      const R = ap.earth;
      const earth = staticMesh([
        { geo: new THREE.CylinderGeometry(R + 6, R + 18, 2.5, 56), color: 0x6b5336, y: -1.4 },
        { geo: new THREE.CylinderGeometry(R, R, 0.4, 56), color: 0x3c7a38, y: 0.02 },
      ]);
      earth.position.set(ap.x, gy, ap.z);
      scene.add(earth);
    }

    // runway edge + threshold lights, and a rotating beacon on the tower
    addRunwayLights(ap.x, gy, ap.z, yaw, { halfLen: 42 * S, halfWidth: 6.7 * S, spacing: 9 });
    const [tbx, tbz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
    addTowerBeacon(scene, tbx, gy + 16.8, tbz);

    // walk on the pavement (3× fields)
    addWalkable(ap.x, ap.z, yaw, 7 * S, 45 * S, gy + 0.26);               // runway
    const [apx, apz] = lw(ap.x, ap.z, yaw, 24 * S, 0);
    addWalkable(apx, apz, yaw, 11 * S, 14 * S, gy + 0.26);                 // apron
    const [txx, txz] = lw(ap.x, ap.z, yaw, 9 * S, 0);
    addWalkable(txx, txz, yaw, 2.5 * S, 5 * S, gy + 0.26);                 // taxiway
    const [hfx, hfz] = lw(ap.x, ap.z, yaw, 42 * S, 0);
    addWalkable(hfx, hfz, yaw, 8 * S, 9 * S, gy + 0.3);                    // hangar floor

    // solid bits: hangar WALLS only (open doorway), tower legs, drum cluster
    for (const sz of [9 * S, -9 * S]) {
      const [wx, wz] = lw(ap.x, ap.z, yaw, 42 * S, sz);
      addBlocker(wx, wz, yaw, 7.5 * S, 0.4, gy + 7);
    }
    const [bwx, bwz] = lw(ap.x, ap.z, yaw, 42 * S + 8 * S, 0);
    addBlocker(bwx, bwz, yaw, 0.4, 9.5 * S, gy + 7);
    const [twx, twz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
    addBlocker(twx, twz, yaw, 2.2, 2.2, gy + 16);
    { const [ux, uz] = lw(ap.x, ap.z, yaw, 40 * S - 2.6, -22 * S); addBlocker(ux, uz, yaw, 2.2, 2.7, gy + 3.3); }   // the hut at its foot
    const [dmx, dmz] = lw(ap.x, ap.z, yaw, 33 * S, -16.5 * S);
    addBlocker(dmx, dmz, yaw, 2.5, 2.2, gy + 1.8);

    // welcome board on its posts, facing the apron entrance
    const board = boardMesh(ap.name);
    board.scale.set(1.6, 1.6, 1);
    const [sgx, sgz] = lw(ap.x, ap.z, yaw, 22 * S, -26 * S);
    board.position.set(sgx, gy + 3.0, sgz);
    board.rotation.y = yaw - Math.PI / 2;
    scene.add(board);

    // swaying windsock at the pole top
    const sock = new THREE.Mesh(sockGeo(), PART_MAT);
    sock.castShadow = true;
    const [skx, skz] = lw(ap.x, ap.z, yaw, -11 * S, 30 * S);
    sock.position.set(skx, gy + 8.5, skz);
    sock.rotation.order = 'YXZ';
    scene.add(sock);
    socks.push({ mesh: sock, base: yaw + 0.8, phase: i * 2.3 });

    // parking slots: gate, apron pads, hangar line (room for 3 home planes)
    const SLOT_LOCALS = [
      [24 * S, 0], [32 * S, -10 * S], [32 * S, 10 * S],
      [42 * S, 0], [42 * S, 12 * S], [42 * S, -12 * S],
    ];
    if (ap.only) SLOT_LOCALS.unshift(SLOT_LOCALS.splice(3, 1)[0]);   // a field with one plane of its own keeps it in the hangar, not out at the gate
    const slots = SLOT_LOCALS.map(([lx, lz]) => {
      const [sx, sz] = lw(ap.x, ap.z, yaw, lx, lz);
      return { x: sx, z: sz };
    });
    const [gx, gz] = [slots[0].x, slots[0].z];

    // 3 free public planes per little field (gate + apron pads)
    // mix of classic props and catalog specials so airports look busy
    const HOME_SPECS = [
      ap.jet
        ? { make: () => buildBizJet(ap.jet), name: ap.jet === 'jack' ? "Jack's Jet" : ap.jet === 'netjets' ? 'NetJets Jet' : 'Nicholas Air Jet' }
        : { make: () => buildPlane(LIVERIES[i % LIVERIES.length]), name: LIVERY_NAMES[i % LIVERY_NAMES.length] },
      PLANE_CATALOG[(i * 3 + 5) % PLANE_CATALOG.length],
      PLANE_CATALOG[(i * 3 + 12) % PLANE_CATALOG.length],
    ];
    fleets[ap.id] = [];
    HOME_SPECS.forEach((spec, k) => {
      if (k >= slots.length || (ap.only && k > 0)) return;
      const built = spec.make();
      const { group, prop } = built;
      attachPlaneLights(group);
      group.userData.planeName = spec.name;
      group.userData.homeId = ap.id; // idle planes ferry themselves back here
      if (spec.cruise) group.userData.cruise = spec.cruise;
      group.position.set(slots[k].x, gy + 0.25, slots[k].z);
      group.rotation.y = yaw;
      group.rotation.order = 'YXZ';
      scene.add(group);
      fleets[ap.id].push(group);
      if (prop) props.push({ mesh: prop, speed: 5 + (i + k) * 1.1 });
      if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 5 + (i + k) * 1.1 });
    });

    // the pilot: a friendly crew member by the gate who books your flight
    const pilot = new THREE.Group();
    { const rig = makeRig(); dressRig(rig, { shirt: 0xffffff, pants: 0x232a3c, skin: [0xf0c49a, 0xa9744f, 0xe0b184][i % 3], shoes: 0x1a1a1e, hatStyle: 'cap', hatColor: 0x1d3f8f, hair: 0x2a2018 }); pilot.add(rig.root); pilot.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
    const [cwx, cwz] = lw(ap.x, ap.z, yaw, 20 * S, -8 * S);
    pilot.position.set(cwx, gy + 0.26, cwz);
    pilot.rotation.y = yaw + Math.PI / 2;
    scene.add(pilot);
    pilots.push({ mesh: pilot, baseY: gy + 0.26, phase: i * 1.7 });

    // runway endpoints so flights really use the strip
    const [r0x, r0z] = lw(ap.x, ap.z, yaw, 0, -45 * S);
    const [r1x, r1z] = lw(ap.x, ap.z, yaw, 0, 45 * S);
    byId[ap.id] = {
      x: ap.x, z: ap.z, y: gy, yaw, gate: { x: gx, z: gz },
      runStart: { x: r0x, z: r0z }, runEnd: { x: r1x, z: r1z }, slots,
      crew: { x: cwx, z: cwz },
    };

    // walk-in terminal with LEGO store, vending, arcade & café
    amenities.push(...buildAirportTerminal(scene, ap, gy, yaw));

    if (ap.fbo) buildAspenFBO(scene, ap, gy);   // posh mountain-lodge terminal
  });

  // ===== THE TCNM AIR DEPOT ====================================================
  // one HUGE walk-in hangar near Austin holding the reserve wing — summon a
  // plane from anywhere and it really flies itself to your airport.
  {
    const DX = 2880, DZ = 700;
    const dy = heightAt(DX, DZ);
    const g = [];
    // floor pad, apron out the doors, and the depot's own runway (wider hangar for the big wing)
    g.push({ geo: B(96, 0.5, 48), color: CONCRETE, x: DX, y: dy, z: DZ - 60 });
    g.push({ geo: B(72, 0.5, 112), color: CONCRETE, x: DX, y: dy - 0.02, z: DZ + 13 });
    g.push({ geo: B(250, 0.5, 16), color: ASPHALT, x: DX, y: dy, z: DZ + 70 });
    g.push({ geo: B(244, 0.06, 0.3), color: WHITE, x: DX, y: dy + 0.27, z: DZ + 63.7 });
    g.push({ geo: B(244, 0.06, 0.3), color: WHITE, x: DX, y: dy + 0.27, z: DZ + 76.3 });
    for (let k = 0; k < 10; k++) {
      g.push({ geo: B(3.4, 0.06, 0.5), color: WHITE, x: DX - 90 + k * 20, y: dy + 0.27, z: DZ + 70 });
    }
    for (const ex of [-116, 116]) {
      for (const sz of [-5.1, -1.7, 1.7, 5.1]) {
        g.push({ geo: B(4.2, 0.06, 1.2), color: WHITE, x: DX + ex, y: dy + 0.27, z: DZ + 70 + sz });
      }
    }
    g.push({ geo: B(0.4, 0.06, 104), color: YELLOW, x: DX, y: dy + 0.28, z: DZ + 10 }); // taxi line
    // the hangar: back wall, two long sides, yellow header, giant arched roof
    g.push({ geo: B(92, 10.5, 0.9), color: STEEL, x: DX, y: dy + 5.25, z: DZ - 79 });
    g.push({ geo: B(0.9, 10.5, 40), color: STEEL, x: DX - 45.5, y: dy + 5.25, z: DZ - 60 });
    g.push({ geo: B(0.9, 10.5, 40), color: STEEL, x: DX + 45.5, y: dy + 5.25, z: DZ - 60 });
    g.push({ geo: B(92.2, 1.3, 0.92), color: YELLOW, x: DX, y: dy + 1.0, z: DZ - 79 });
    g.push({ geo: B(94, 1.5, 1.1), color: YELLOW, x: DX, y: dy + 10.2, z: DZ - 41.5 });
    g.push({ geo: roofGeo(94, 7.5, 42), color: 0x84878d, x: DX, y: dy + 10.5, z: DZ - 60 });
    // windsock pole by the strip
    g.push({ geo: B(0.9, 0.5, 0.9), color: CONCRETE, x: DX + 55, y: dy + 0.25, z: DZ + 52 });
    g.push({ geo: C(0.09, 6.2, 8), color: SILVER, x: DX + 55, y: dy + 3.4, z: DZ + 52 });
    scene.add(staticMesh(g));
    // the depot strip runs along world X (yaw = +90°), edges at z = DZ+70 ± 6.3
    addRunwayLights(DX, dy, DZ + 70, Math.PI / 2, { halfLen: 120, halfWidth: 6.3, spacing: 9 });
    addBlocker(DX, DZ - 79, 0, 47, 0.7, dy + 11);
    addBlocker(DX - 45.5, DZ - 60, 0, 0.7, 20.5, dy + 11);
    addBlocker(DX + 45.5, DZ - 60, 0, 0.7, 20.5, dy + 11);
    const board = boardMesh('TCNM AIR DEPOT');
    board.scale.set(2.1, 2.1, 1);
    board.position.set(DX, dy + 12.4, DZ - 41);
    scene.add(board);
    const dsock = new THREE.Mesh(sockGeo(), PART_MAT);
    dsock.position.set(DX + 55, dy + 6.3, DZ + 52);
    dsock.rotation.order = 'YXZ';
    scene.add(dsock);
    socks.push({ mesh: dsock, base: 0.8, phase: 7.1 });
    // parking spots in four rows inside the hangar, noses out the door
    // (wider wing: classic fleet + new public planes)
    const depotSlots = [];
    for (const rz of [DZ - 44, DZ - 54, DZ - 64, DZ - 74]) {
      for (let i = 0; i < 11; i++) depotSlots.push({ x: DX - 40 + i * 8, z: rz });
    }
    // park every catalog plane we can fit (all free / public)
    fleets.depot = [];
    const depotCount = Math.min(PLANE_CATALOG.length, depotSlots.length);
    for (let k = 0; k < depotCount; k++) {
      const spec = PLANE_CATALOG[k];
      const built = spec.make();
      const { group, prop } = built;
      attachPlaneLights(group);
      group.userData.planeName = spec.name;
      group.userData.homeId = 'depot';
      if (spec.cruise) group.userData.cruise = spec.cruise;
      group.position.set(depotSlots[k].x, dy + 0.25, depotSlots[k].z);
      group.rotation.y = 0; // facing out the big doors
      group.rotation.order = 'YXZ';
      scene.add(group);
      fleets.depot.push(group);
      if (prop) props.push({ mesh: prop, speed: 4.2 });
      // twin-prop turboprop spins both props
      if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 4.2 });
    }
    byId.depot = {
      x: DX, z: DZ, y: dy, yaw: 0,
      gate: { x: DX, z: DZ - 8 },
      runStart: { x: DX - 120, z: DZ + 70 },
      runEnd: { x: DX + 120, z: DZ + 70 },
      slots: depotSlots,
      crew: { x: DX, z: DZ },
    };
  }

  // idle props spin, windsocks swing and flutter — zero per-frame allocations
  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < socks.length; i++) {
      const s = socks[i];
      s.mesh.rotation.y = s.base + Math.sin(t * 0.7 + s.phase) * 0.55 + Math.sin(t * 2.3 + s.phase * 2) * 0.08;
      s.mesh.rotation.x = 0.42 + Math.sin(t * 1.6 + s.phase) * 0.13;
    }
    for (let i = 0; i < props.length; i++) {
      props[i].mesh.rotation.z += dt * props[i].speed;
    }
    for (let i = 0; i < pilots.length; i++) {
      const p = pilots[i];
      p.mesh.position.y = p.baseY + Math.abs(Math.sin(t * 1.1 + p.phase)) * 0.06;
      p.mesh.rotation.y += Math.sin(t * 0.5 + p.phase) * 0.0012;
    }
  }

  // buy a plane from the Store: build it and park it in the Air Depot reserve
  // (summon/fly it from there via the 🛫 Hangar button, just like the specials)
  function buyPlane(id) {
    const spec = BUYABLE_PLANES[id];
    if (!spec) return null;
    const { group, prop } = spec.make();
    attachPlaneLights(group);
    group.userData.planeName = spec.name;
    group.userData.homeId = 'depot';
    if (spec.cruise) group.userData.cruise = spec.cruise;
    const slots = byId.depot.slots;
    const slot = slots[Math.min(fleets.depot.length, slots.length - 1)];
    group.position.set(slot.x, byId.depot.y + 0.25, slot.z);
    group.rotation.set(0, 0, 0);              // facing out the big doors
    group.rotation.order = 'YXZ';
    scene.add(group);
    fleets.depot.push(group);
    if (prop) props.push({ mesh: prop, speed: 4.2 });
    return group;
  }
  function addBoughtPlanes(ids) { for (const id of (ids || [])) buyPlane(id); }

  // a plain NPC plane for ambient air traffic — NOT in any fleet, just scenery
  // that flies airport to airport (main.js owns the flight loop). Props spin here.
  function makeTrafficPlane(i) {
    // cycle the whole catalog so sky traffic shows blue jets, turboprops, etc.
    const spec = PLANE_CATALOG[i % PLANE_CATALOG.length];
    const built = spec.make();
    const { group, prop } = built;
    attachPlaneLights(group);
    group.userData.planeName = spec.name;
    if (spec.cruise) group.userData.cruise = spec.cruise;
    group.rotation.order = 'YXZ';
    scene.add(group);
    if (prop) props.push({ mesh: prop, speed: 5 });
    if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 5 });
    return group;
  }

  return { byId, fleets, amenities, update, buyPlane, addBoughtPlanes, makeTrafficPlane };
}
