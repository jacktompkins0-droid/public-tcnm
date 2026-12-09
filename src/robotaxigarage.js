// robotaxigarage.js — the Austin Robotaxi Garage: the home base of the city's driverless Cybercabs.
// Asked for by Michael (9 Dec 2026): "a parking garage ... 5 levels underground as well as 3 above ground. At this
// parking garage is the main place where any unused robotaxis wait. The subway should also be a short walk once
// underground ... There should be a robot taxi charging place on the bottom floor."
//
// Where: the whole block east of the Capitol grounds (austin.js OWN_BLOCKS, x 1923..1987, z 347..433); the
// building is x 1926..1984, z 352..430, its front on the street at z 440. Eight floors, 2.94 m floor to floor (a
// real car park storey: 2.64 m clear under a 0.3 m slab): B5 (charging) to B1 under the street, Level 1 at the
// street, Level 2, and the open roof (Level 3). B4's floor is at -9.70, the same height as the Austin Metro's
// platforms, so a flat walkway (built by subway.js, station "Robotaxi Garage") joins it to the platform 20 m south.
//
// Cars do not drive ramps: two drive-through car lifts (x 1971.5 and 1980.25) carry them between the floors, the
// way automated city garages work. A Cybercab with no fare comes in off the street into a lift, goes down to B5 and
// parks on an inductive charging pad (the real Cybercab charges with no plug); when it is wanted it comes back up
// and out. taxi.js decides when; this file moves the car while it is inside.
// The other few hundred robotaxis stand in the stalls (instanced, drawn only on the floors near you).
// People: the lift core (two lifts, E to pick a floor), a walkway from the Metro on B4, the street door on Level 1,
// and a Rider Lounge on Level 1 where E calls a Cybercab to the door.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { addBlocker, addInterior } from './world.js';
import { roadCarFleet, ROADCAR_TYPES } from './gfx/roadcar.js';
import { addSurfaces } from './gfx/stationkit.js';
import { makeRig, dressRig, settleHuman } from './gfx/human.js';

// ---- the plan ----
export const GARAGE = { x0: 1926, x1: 1984, z0: 352, z1: 430, street: 440 };
const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = GARAGE;
const CX = (X0 + X1) / 2, CZ = (Z0 + Z1) / 2, W = X1 - X0, D = Z1 - Z0;
const STOREY = 2.94, SLAB = 0.3;
export const levelY = (k) => 2.06 + STOREY * k;              // floor top of level k (-5 = B5 … 0 = Level 1 … 2 = roof)
export const LEVELS = [
  { k: -5, name: 'B5', sub: 'Charging floor', color: 0x2fa84f, css: '#2fa84f' },
  { k: -4, name: 'B4', sub: 'Metro walkway', color: 0x2a5bd7, css: '#2a5bd7' },
  { k: -3, name: 'B3', sub: 'Fleet parking', color: 0x7b4fb8, css: '#7b4fb8' },
  { k: -2, name: 'B2', sub: 'Fleet parking', color: 0xe07a1f, css: '#e07a1f' },
  { k: -1, name: 'B1', sub: 'Fleet parking', color: 0x1f9e9a, css: '#1f9e9a' },
  { k: 0, name: 'Level 1', sub: 'Street, Rider Lounge', color: 0xc8102e, css: '#c8102e' },
  { k: 1, name: 'Level 2', sub: 'Fleet parking', color: 0xd9a21b, css: '#d9a21b' },
  { k: 2, name: 'Level 3', sub: 'Open roof', color: 0x3d8fd1, css: '#3d8fd1' },
];
const lv = (k) => LEVELS[k + 5];

// stalls 2.6 x 5.4 m, aisles 6.6 m (two-way). Six rows run east-west in pairs either side of three aisles, a seventh
// (G) faces the south aisle; the spine aisle up the east side joins them all to the lifts.
const STALL_W = 2.6, STALL_D = 5.4, SX0 = X0 + 0.3, NSTALL = 19;
const SPINE_X = 1980.25, AISLE4 = 407.75;
const ROWS = {
  A: { z0: 352.3, aisle: 361.0, nose: -1 },
  B: { z0: 364.3, aisle: 361.0, nose: 1 },
  C: { z0: 369.7, aisle: 378.4, nose: -1 },
  D: { z0: 381.7, aisle: 378.4, nose: 1 },
  E: { z0: 387.1, aisle: 395.8, nose: -1 },
  F: { z0: 399.1, aisle: 395.8, nose: 1 },
  G: { z0: 411.0, aisle: AISLE4, nose: 1, n: 7 },
};
const stallX = (i) => SX0 + STALL_W * (i + 0.5);
// where a parked car stands: its middle 2.75 m in from the aisle edge, nose to the back of the stall
function stallPose(row, i) {
  const R = ROWS[row], zAisleEdge = R.nose > 0 ? R.z0 : R.z0 + STALL_D;
  return { x: stallX(i), z: zAisleEdge + R.nose * 2.75, yaw: R.nose > 0 ? 0 : Math.PI, aisle: R.aisle, nose: R.nose };
}
// the two car lifts (drive-through: in from the street on Level 1, out to the north on every other floor)
const LIFT_Z = 420.9, LIFT_HW = 1.9, LIFT_HL = 3.3;
const LIFTS = [{ x: 1980.25 }, { x: 1971.5 }];
// the people's lift core and the Level 1 lounge (the same box on other floors is a plant room)
const CORE = { x0: 1948, x1: 1962, z0: 413, z1: Z1 };
const ROOM = { x0: X0 + 0.3, x1: 1946, z0: 417, z1: Z1 };
// the ten charging bays kept for the working fleet (B5, row F, nearest the lifts' aisle)
export const FLEET_BAYS = Array.from({ length: 10 }, (_, j) => ({ row: 'F', i: 18 - j }));

const C = {
  concrete: 0x9b9890, slab: 0x8d8a83, slabEdge: 0xb9b5ab, column: 0xa9a59c, precast: 0xd8d2c6, precastDk: 0xb8b0a2,
  steel: 0x3b4046, yellow: 0xf2c12e, black: 0x1d1f22, glass: 0x9fc4d6, red: 0xc8102e, white: 0xf2f2ee, rubber: 0x2a2b2e,
  bumper: 0xf2c12e, pad: 0x26292d,
};
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const glowMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xf4f8ff, emissiveIntensity: 0.9 });
const ceilMat = new THREE.MeshLambertMaterial({ color: 0xeeeeea, emissive: 0x6a6a66 });   // (painted white soffit, as real car parks have: it doubles the light)
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe6f0, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, depthWrite: false });

// ---- painted things: the floor of each level, signs ----
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// the floor plan of one level drawn at 10 px a metre: sealed concrete, white stall lines, aisle arrows, the level's
// name in its colour, a green walkway to the lift core; on B5 the charging pads' bays are painted green
function floorTexture(L) {
  const PX = 10, cw = W * PX, ch = (411 - Z0) * PX;
  return canvasTex(cw, ch, (g) => {
    const X = (x) => (x - X0) * PX, Z = (z) => (z - Z0) * PX;
    g.fillStyle = L.k === 2 ? '#7d7f82' : '#a3a19b'; g.fillRect(0, 0, cw, ch);
    let s = 1009 + (L.k + 5) * 131; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.05})`; g.fillRect(r() * cw, r() * ch, 2 + r() * 14, 2 + r() * 14); }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(40,35,30,0.06)'; g.beginPath(); g.ellipse(r() * cw, r() * ch, 8 + r() * 30, 4 + r() * 16, r() * 3, 0, 7); g.fill(); }   // tyre marks and old stains
    // stall lines
    g.strokeStyle = '#f4f4ef'; g.lineWidth = 1.2;
    for (const [name, R] of Object.entries(ROWS)) {
      if (name === 'G') continue;
      const n = R.n || NSTALL;
      for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(X(SX0 + i * STALL_W), Z(R.z0)); g.lineTo(X(SX0 + i * STALL_W), Z(R.z0 + STALL_D)); g.stroke(); }
      if (L.k === -5) for (let i = 0; i < n; i++) {
        const fleet = name === 'F' && i >= NSTALL - 10;
        g.fillStyle = fleet ? 'rgba(200,16,46,0.20)' : 'rgba(47,168,79,0.22)';
        g.fillRect(X(SX0 + i * STALL_W) + 3, Z(R.z0) + 3, STALL_W * PX - 6, STALL_D * PX - 6);
        g.fillStyle = '#ffffff'; g.font = 'bold 9px Arial'; g.textAlign = 'center';
        g.fillText(fleet ? 'FLEET' : '⚡', X(stallX(i)), Z(R.z0 + (R.nose > 0 ? 0.8 : STALL_D - 0.5)));
      }
    }
    // the aisles: centre dashes, arrows, the level's name
    g.fillStyle = '#f2d23a';
    for (const az of [361, 378.4, 395.8]) for (let x = X0 + 2; x < SPINE_X - 4; x += 3) g.fillRect(X(x), Z(az) - 1, 12, 2);
    for (let z = 358; z < 410; z += 3) g.fillRect(X(SPINE_X) - 1, Z(z), 2, 12);
    const arrow = (x, z, a) => { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillStyle = 'rgba(245,245,240,0.85)'; g.beginPath(); g.moveTo(0, -14); g.lineTo(9, 0); g.lineTo(3, 0); g.lineTo(3, 14); g.lineTo(-3, 14); g.lineTo(-3, 0); g.lineTo(-9, 0); g.closePath(); g.fill(); g.restore(); };
    for (const az of [361, 378.4, 395.8]) { arrow(1950, az - 1.6, -Math.PI / 2); arrow(1940, az + 1.6, Math.PI / 2); }
    arrow(SPINE_X + 1.6, 380, 0); arrow(SPINE_X - 1.6, 392, Math.PI);
    g.font = 'bold 64px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = L.css; g.globalAlpha = 0.85; g.fillText(L.name.replace('Level ', 'L'), X(SPINE_X), Z(370)); g.globalAlpha = 1;
    // the walkway to the lifts (green, with footprints)
    g.fillStyle = 'rgba(47,168,79,0.55)'; g.fillRect(X(1953.2), Z(404.6), 3.6 * PX, 6.3 * PX);
    g.fillStyle = '#ffffff'; g.font = 'bold 14px Arial'; g.fillText('LIFTS', X(1955), Z(408));
  });
}
const floorMats = new Map();
function floorMat(L) {
  if (!floorMats.has(L.k)) floorMats.set(L.k, new THREE.MeshStandardMaterial({ map: floorTexture(L), roughness: L.k === 2 ? 0.95 : 0.7, metalness: 0 }));
  return floorMats.get(L.k);
}
// a flat sign: text on a coloured panel (both faces drawn); returns a group
function sign(w, h, draw, opts = {}) {
  const ppm = opts.ppm || 120, t = canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw);
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); f.position.z = 0.03; g.add(f);
  if (opts.both) { const b = f.clone(); b.rotation.y = Math.PI; b.position.z = -0.03; g.add(b); }
  return g;
}
function levelSign(L, w, h) {
  return sign(w, h, (g, cw, ch) => {
    g.fillStyle = L.css; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${Math.round(ch * 0.52)}px Arial Black, Arial`; g.fillText(L.name.replace('Level ', 'L'), cw * 0.27, ch * 0.52);
    g.font = `bold ${Math.round(ch * 0.17)}px Arial`; g.textAlign = 'left'; g.fillText(L.sub.toUpperCase(), cw * 0.52, ch * 0.4);
    g.font = `${Math.round(ch * 0.13)}px Arial`; g.fillText(L.k === -4 ? '🚇 METRO →' : L.k === -5 ? '⚡ ROBOTAXI CHARGING' : 'ROBOTAXI GARAGE', cw * 0.52, ch * 0.66);
  });
}

export function buildRobotaxiGarage(scene, env = {}) {
  const root = new THREE.Group(); root.name = 'robotaxi-garage';
  scene.add(root);
  const S = ROADCAR_TYPES.cybercab;
  const rng = mulberry32(20261209);
  const levels = [];                                         // per level: { k, group, fleet (instanced parked cars) }

  // =========================== the building, floor by floor ===========================
  for (const L of LEVELS) {
    const k = L.k, y = levelY(k), top = k < 2 ? levelY(k + 1) - SLAB : y + 1.1;   // underside of the slab above
    const g = new THREE.Group(); g.name = 'garage-' + L.name; root.add(g);
    const parts = [], glow = [], surf = { concrete: [] };

    // the slab under this floor (with the two lift wells left open), and its painted top
    parts.push({ geo: B(W, SLAB, 411 - Z0), color: C.slab, x: CX, y: y - SLAB / 2, z: (Z0 + 411) / 2 });
    const wellZ0 = LIFT_Z - LIFT_HL, wellZ1 = LIFT_Z + LIFT_HL;
    for (const [a, b] of [[411, wellZ0], [wellZ1, Z1]]) parts.push({ geo: B(W, SLAB, b - a), color: C.slab, x: CX, y: y - SLAB / 2, z: (a + b) / 2 });
    for (const [a, b] of [[X0, LIFTS[1].x - LIFT_HW], [LIFTS[1].x + LIFT_HW, LIFTS[0].x - LIFT_HW], [LIFTS[0].x + LIFT_HW, X1]]) parts.push({ geo: B(b - a, SLAB, wellZ1 - wellZ0), color: C.slab, x: (a + b) / 2, y: y - SLAB / 2, z: LIFT_Z });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, 411 - Z0), floorMat(L));
    fl.rotation.x = -Math.PI / 2; fl.position.set(CX, y + 0.012, (Z0 + 411) / 2); fl.receiveShadow = true; g.add(fl);
    // south band: plain concrete with a yellow edge line along the aisle, hatching in front of the lifts
    parts.push({ geo: B(W, 0.02, 0.12), color: C.yellow, x: CX, y: y + 0.015, z: 411.1 });
    for (const lf of LIFTS) for (let j = 0; j < 6; j++) parts.push({ geo: B(0.18, 0.02, 3.2), color: j % 2 ? C.black : C.yellow, x: lf.x - 1.6 + j * 0.64, y: y + 0.015, z: 414.2, ry: 0.5 });

    // columns: on the back lines of the stall rows, every three stalls, and along the spine
    if (k < 2) {
      // the soffit, in pieces round the two lift wells (the cars ride up through them)
      const wz0 = LIFT_Z - LIFT_HL, wz1 = LIFT_Z + LIFT_HL, cy = top - 0.01, ce = [];
      for (const [a, b] of [[Z0, wz0], [wz1, Z1]]) ce.push({ geo: B(W, 0.01, b - a), color: 0xffffff, x: CX, y: cy, z: (a + b) / 2 });
      for (const [a, b] of [[X0, LIFTS[1].x - LIFT_HW], [LIFTS[1].x + LIFT_HW, LIFTS[0].x - LIFT_HW], [LIFTS[0].x + LIFT_HW, X1]]) ce.push({ geo: B(b - a, 0.01, wz1 - wz0), color: 0xffffff, x: (a + b) / 2, y: cy, z: LIFT_Z });
      g.add(new THREE.Mesh(mergeParts(ce), ceilMat));
      const colH = top - y;
      for (const zl of [ROWS.B.z0 + STALL_D, ROWS.D.z0 + STALL_D, ROWS.F.z0 + STALL_D]) {
        for (let i = 3; i <= NSTALL; i += 3) {
          const x = SX0 + i * STALL_W;
          surf.concrete.push({ w: 0.5, h: colH, d: 0.5, x, y: y + colH / 2, z: zl });
          parts.push({ geo: B(0.52, 0.9, 0.52), color: L.color, x, y: y + 0.45, z: zl });            // the level's colour round the foot
          addBlocker(x, zl, 0, 0.25, 0.25, y + colH, y);
        }
      }
      // beams under the slab above, east-west on every column line and north-south over the spine
      for (const zl of [ROWS.B.z0 + STALL_D, ROWS.D.z0 + STALL_D, ROWS.F.z0 + STALL_D, 411]) parts.push({ geo: B(W - 0.6, 0.45, 0.4), color: C.slabEdge, x: CX, y: top - 0.225, z: zl });
      // lights: LED strips over the aisles every 5.2 m, and over the spine
      for (const az of [361, 378.4, 395.8, AISLE4]) for (let x = X0 + 3; x < SPINE_X - 2; x += 5.2) glow.push({ geo: B(1.2, 0.06, 0.14), color: 0xffffff, x, y: top - 0.04, z: az });
      for (let z = 356; z < 410; z += 5.2) glow.push({ geo: B(0.14, 0.06, 1.2), color: 0xffffff, x: SPINE_X, y: top - 0.04, z });
      // pipes and a sprinkler main under the slab (red), the cable trays on B5
      parts.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, W - 1, 12), color: 0xb5231f, x: CX, y: top - 0.6, z: 386, rz: Math.PI / 2 });
      if (k === -5) for (const zl of [ROWS.B.z0 + STALL_D, ROWS.D.z0 + STALL_D, ROWS.F.z0 + STALL_D]) parts.push({ geo: B(W - 2, 0.1, 0.5), color: 0x8f969c, x: CX - 1, y: top - 0.75, z: zl - 0.6 });
    } else {
      // the roof: light poles in the column lines, and a solar canopy over rows A and B
      for (let i = 1; i < NSTALL; i += 6) {
        const x = SX0 + i * STALL_W;
        parts.push({ geo: new THREE.CylinderGeometry(0.09, 0.12, 6, 12), color: C.steel, x, y: y + 3, z: ROWS.D.z0 + STALL_D });
        parts.push({ geo: B(1.4, 0.16, 0.4), color: C.steel, x, y: y + 6, z: ROWS.D.z0 + STALL_D });
        glow.push({ geo: B(1.2, 0.05, 0.3), color: 0xfff2d8, x, y: y + 5.9, z: ROWS.D.z0 + STALL_D });
        addBlocker(x, ROWS.D.z0 + STALL_D, 0, 0.15, 0.15, y + 6, y);
      }
      // (the posts stand on the stall lines at the back of the rows, between the cars' noses)
      for (const zl of [ROWS.A.z0 + 2.7, ROWS.B.z0 + 2.7]) {
        const pz = zl < 360 ? ROWS.A.z0 + 0.25 : ROWS.B.z0 + STALL_D;
        for (let i = 3; i < NSTALL; i += 3) {
          const x = SX0 + i * STALL_W;
          parts.push({ geo: new THREE.CylinderGeometry(0.11, 0.11, 3.3, 12), color: C.steel, x, y: y + 1.65, z: pz });
          addBlocker(x, pz, 0, 0.12, 0.12, y + 3.3, y);
        }
        for (let i = 0; i < NSTALL; i++) parts.push({ geo: B(STALL_W - 0.06, 0.06, 5.0), color: 0x1d2a44, x: stallX(i), y: y + 3.4, z: zl, rx: zl < 360 ? 0.12 : -0.12 });
        parts.push({ geo: B(W - 1, 0.14, 0.14), color: C.steel, x: CX, y: y + 3.3, z: pz });
      }
    }

    // ---- outside walls: concrete retaining walls below the street; above it, precast spandrel panels ----
    const wallH = (k < 2 ? top : y + 1.1) - y;
    if (k < 0) {
      for (const [x, z, w, d] of [[CX, Z0 + 0.15, W, 0.3], [X0 + 0.15, CZ, 0.3, D], [X1 - 0.15, CZ, 0.3, D]]) surf.concrete.push({ w, h: wallH, d, x, y: y + wallH / 2, z });
      // south wall, with the walkway door to the Metro on B4 (x 1953.8..1956.2)
      for (const [a, b] of k === -4 ? [[X0, 1953.8], [1956.2, X1]] : [[X0, X1]]) surf.concrete.push({ w: b - a, h: wallH, d: 0.3, x: (a + b) / 2, y: y + wallH / 2, z: Z1 - 0.15 });
      if (k === -4) surf.concrete.push({ w: 2.4, h: wallH - 2.3, d: 0.3, x: 1955, y: y + 2.3 + (wallH - 2.3) / 2, z: Z1 - 0.15 });
      // the level's colour band round the walls, and its name every so often
      for (const [x, z, w, d] of [[CX, Z0 + 0.32, W - 0.7, 0.04], [X0 + 0.32, CZ, 0.04, D - 0.7], [X1 - 0.32, CZ, 0.04, D - 0.7]]) parts.push({ geo: B(w, 0.7, d), color: L.color, x, y: y + 1.15, z });
      addBlocker(CX, Z0 + 0.15, 0, W / 2, 0.15, top, y);
      addBlocker(X0 + 0.15, CZ, 0, 0.15, D / 2, top, y);
      addBlocker(X1 - 0.15, CZ, 0, 0.15, D / 2, top, y);
      if (k === -4) { addBlocker((X0 + 1953.8) / 2, Z1 - 0.15, 0, (1953.8 - X0) / 2, 0.15, top, y); addBlocker((1956.2 + X1) / 2, Z1 - 0.15, 0, (X1 - 1956.2) / 2, 0.15, top, y); }
      else addBlocker(CX, Z1 - 0.15, 0, W / 2, 0.15, top, y);
    } else {
      // precast spandrel: 1.1 m tall, standing on the slab edge, its outside face a little proud; Level 1 has a low
      // kerb wall instead (open for the lift doors, the lounge door and the people's door)
      const hh = k === 0 ? 0.9 : 1.1, off = k === 1 ? 0.3 : 0;
      const gaps = k === 0 ? [[LIFTS[1].x - 2.1, LIFTS[1].x + 2.1], [LIFTS[0].x - 2.1, LIFTS[0].x + 2.1], [CORE.x0 - 0.13, CORE.x1 + 0.13], [1934.6, 1937.4]] : [[CORE.x0 - 0.13, CORE.x1 + 0.13]];
      const runs = (a, b, gs) => { const out = []; let p = a; for (const [g0, g1] of gs.slice().sort((m, n) => m[0] - n[0])) { if (g0 > p) out.push([p, g0]); p = Math.max(p, g1); } if (p < b) out.push([p, b]); return out; };
      for (const [a, b] of runs(X0, X1, gaps)) {
        parts.push({ geo: B(b - a, hh, 0.22), color: C.precast, x: (a + b) / 2, y: y + hh / 2 - off, z: Z1 - 0.11 });
        addBlocker((a + b) / 2, Z1 - 0.11, 0, (b - a) / 2, 0.11, y + hh, y - 0.5);
      }
      parts.push({ geo: B(W + 0.3, hh, 0.22), color: C.precast, x: CX, y: y + hh / 2 - off, z: Z0 + 0.11 });
      parts.push({ geo: B(0.22, hh, D), color: C.precast, x: X0 + 0.11, y: y + hh / 2 - off, z: CZ });
      parts.push({ geo: B(0.22, hh, D), color: C.precast, x: X1 - 0.11, y: y + hh / 2 - off, z: CZ });
      // a reveal line in the panels, and the red band along the top of Level 2's panels (the fleet's colour)
      if (k) {
        for (const [x, z, w, d] of [[CX, Z0 - 0.01, W + 0.3, 0.02], [CX, Z1 + 0.01, W, 0.02], [X0 - 0.01, CZ, 0.02, D], [X1 + 0.01, CZ, 0.02, D]]) parts.push({ geo: B(w, 0.06, d), color: C.precastDk, x, y: y + 0.25, z });
        if (k === 1) for (const [x, z, w, d] of [[CX, Z0 - 0.02, W + 0.3, 0.02], [CX, Z1 + 0.02, W, 0.02], [X0 - 0.02, CZ, 0.02, D], [X1 + 0.02, CZ, 0.02, D]]) parts.push({ geo: B(w, 0.18, d), color: C.red, x, y: y + 0.62, z });
      }
      addBlocker(CX, Z0 + 0.11, 0, W / 2, 0.11, y + hh, y - 0.5);
      addBlocker(X0 + 0.11, CZ, 0, 0.11, D / 2, y + hh, y - 0.5);
      addBlocker(X1 - 0.11, CZ, 0, 0.11, D / 2, y + hh, y - 0.5);
      // the slab edge seen from the street
      if (k) for (const [x, z, w, d] of [[CX, Z0 - 0.02, W + 0.3, 0.06], [CX, Z1 + 0.02, W + 0.3, 0.06], [X0 - 0.02, CZ, 0.06, D], [X1 + 0.02, CZ, 0.06, D]]) parts.push({ geo: B(w, SLAB, d), color: C.slabEdge, x, y: y - SLAB / 2, z });
      // wheel stops at the back of every stall, so the cars stop before the panels
    }

    // ---- the lift core (people) ----
    const coreH = (k < 2 ? top : y + 3.2) - y;
    {
      const { x0, x1, z0, z1 } = CORE;
      const doorS = k === 0 || k === -4;                    // a door to the street (L1) or to the Metro walkway (B4)
      const wallRuns = [
        { a: x0, b: 1953.8, z: z0, ax: 'x' }, { a: 1956.2, b: x1, z: z0, ax: 'x' },                       // north (door to the garage)
        // (south wall: the building's own wall below the street; above it the core has its own, the panels stop there)
        ...(k < 0 ? [] : doorS ? [{ a: x0, b: 1953.8, z: z1 - 0.13, ax: 'x' }, { a: 1956.2, b: x1, z: z1 - 0.13, ax: 'x' }] : [{ a: x0, b: x1, z: z1 - 0.13, ax: 'x' }]),
        { a: z0, b: k < 0 ? z1 - 0.3 : z1 - 0.26, x: x0, ax: 'z' }, { a: z0, b: k < 0 ? z1 - 0.3 : z1 - 0.26, x: x1, ax: 'z' },
      ];
      for (const r of wallRuns) {
        if (r.ax === 'x') { surf.concrete.push({ w: r.b - r.a, h: coreH, d: 0.25, x: (r.a + r.b) / 2, y: y + coreH / 2, z: r.z }); addBlocker((r.a + r.b) / 2, r.z, 0, (r.b - r.a) / 2, 0.13, y + coreH, y); }
        else { surf.concrete.push({ w: 0.25, h: coreH, d: r.b - r.a, x: r.x, y: y + coreH / 2, z: (r.a + r.b) / 2 }); addBlocker(r.x, (r.a + r.b) / 2, 0, 0.13, (r.b - r.a) / 2, y + coreH, y); }
      }
      for (const zz of doorS && k >= 0 ? [z0, z1 - 0.13] : [z0]) surf.concrete.push({ w: 2.4, h: coreH - 2.3, d: 0.25, x: 1955, y: y + 2.3 + (coreH - 2.3) / 2, z: zz });
      // inside: two lift doors in brushed steel on the west wall, call buttons, the floor sign, a bench
      for (const dz of [418.5, 424.5]) {
        parts.push({ geo: B(0.08, 2.2, 1.9), color: 0xb9bec4, x: x0 + 0.17, y: y + 1.1, z: dz });
        parts.push({ geo: B(0.06, 2.2, 0.02), color: 0x5a6066, x: x0 + 0.22, y: y + 1.1, z: dz });
        parts.push({ geo: B(0.06, 0.12, 0.08), color: 0xffffff, x: x0 + 0.22, y: y + 1.15, z: dz + 1.25 });
        glow.push({ geo: B(0.04, 0.2, 0.7), color: 0xff8a2a, x: x0 + 0.2, y: y + 2.45, z: dz });
      }
      parts.push({ geo: B(0.5, 0.45, 2.4), color: 0x2d3136, x: x1 - 0.5, y: y + 0.22, z: 421.5 });
      glow.push({ geo: B(2.6, 0.05, 0.4), color: 0xffffff, x: 1955, y: y + coreH - 0.05, z: 418 }, { geo: B(2.6, 0.05, 0.4), color: 0xffffff, x: 1955, y: y + coreH - 0.05, z: 425 });
      // the floor's own sign beside the door into the garage (seen from the aisle), and inside by the lifts
      const ls = levelSign(L, 2.2, 0.9); ls.position.set(1958.6, y + 1.9, z0 - 0.15); ls.rotation.y = Math.PI; g.add(ls);
      const li = levelSign(L, 1.6, 0.65); li.position.set(x0 + 0.16, y + 1.75, 421.5); li.rotation.y = Math.PI / 2; g.add(li);
      if (k === -4) {
        const ms = sign(2.4, 0.5, (c, cw, ch) => { c.fillStyle = '#1233a0'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#fff'; c.font = `bold ${ch * 0.5}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Ⓜ  AUSTIN METRO  ↓', cw / 2, ch / 2); }, { both: true });
        ms.position.set(1955, y + 2.55, z1 - 0.6); g.add(ms);
      }
      if (k === 0) {
        const st = sign(3.4, 0.55, (c, cw, ch) => { c.fillStyle = '#16181b'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#fff'; c.font = `bold ${ch * 0.46}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ROBOTAXI GARAGE · LIFTS', cw / 2, ch / 2); });
        st.position.set(1955, y + 2.65, z1 + 0.02); g.add(st);
      }
    }

    // ---- the south-west room: the Rider Lounge on Level 1, a plant room (on B5 the chargers' switch room) below ----
    {
      const { x0, x1, z0, z1 } = ROOM, rh = (k < 2 ? top : y + 3.0) - y;
      if (k === 0) {
        // glass front to the garage with a door, glass to the street with a door, a bench row and the fleet screen
        for (const [a, b] of [[x0, 1934.6], [1937.4, x1]]) { const gl = new THREE.Mesh(B(b - a, rh, 0.04), glassMat); gl.position.set((a + b) / 2, y + rh / 2, z0); g.add(gl); addBlocker((a + b) / 2, z0, 0, (b - a) / 2, 0.08, y + rh, y); }
        for (const [a, b] of [[x0, 1934.6], [1937.4, x1]]) { const gs = new THREE.Mesh(B(b - a, rh - 0.9, 0.04), glassMat); gs.position.set((a + b) / 2, y + 0.9 + (rh - 0.9) / 2, Z1 - 0.12); g.add(gs); }
        parts.push({ geo: B(2.8, rh - 2.3, 0.1), color: C.steel, x: 1936, y: y + 2.3 + (rh - 2.3) / 2, z: Z1 - 0.12 });   // over the street door
        surf.concrete.push({ w: 0.25, h: rh, d: z1 - z0 - 0.3, x: x1 + 0.12, y: y + rh / 2, z: (z0 + z1 - 0.3) / 2 });
        addBlocker(x1 + 0.12, (z0 + z1 - 0.3) / 2, 0, 0.13, (z1 - z0 - 0.3) / 2, y + rh, y);
        parts.push({ geo: B(x1 - x0, 0.02, z1 - z0), color: 0x3a3d42, x: (x0 + x1) / 2, y: y + 0.03, z: (z0 + z1) / 2 });     // dark rubber floor
        for (const bx of [1930, 1941]) {
          parts.push({ geo: B(4.4, 0.45, 0.55), color: 0xe9e6df, x: bx, y: y + 0.42, z: 425.2 }, { geo: B(4.4, 0.5, 0.12), color: 0xe9e6df, x: bx, y: y + 0.85, z: 425.5 });
          parts.push({ geo: B(0.3, 0.2, 0.4), color: C.steel, x: bx - 2, y: y + 0.1, z: 425.2 }, { geo: B(0.3, 0.2, 0.4), color: C.steel, x: bx + 2, y: y + 0.1, z: 425.2 });
          addBlocker(bx, 425.3, 0, 2.2, 0.35, y + 0.9, y);
        }
        glow.push({ geo: B(x1 - x0 - 1, 0.05, 0.3), color: 0xfff6e6, x: (x0 + x1) / 2, y: y + rh - 0.05, z: 421 }, { geo: B(x1 - x0 - 1, 0.05, 0.3), color: 0xfff6e6, x: (x0 + x1) / 2, y: y + rh - 0.05, z: 427 });
      } else {
        for (const [a, b] of [[x0, 1934.6], [1937.4, x1]]) { surf.concrete.push({ w: b - a, h: rh, d: 0.25, x: (a + b) / 2, y: y + rh / 2, z: z0 }); addBlocker((a + b) / 2, z0, 0, (b - a) / 2, 0.13, y + rh, y); }
        surf.concrete.push({ w: 0.25, h: rh, d: z1 - z0 - 0.3, x: x1 + 0.12, y: y + rh / 2, z: (z0 + z1 - 0.3) / 2 });
        addBlocker(x1 + 0.12, (z0 + z1 - 0.3) / 2, 0, 0.13, (z1 - z0 - 0.3) / 2, y + rh, y);
        parts.push({ geo: B(2.6, 2.1, 0.08), color: k === -5 ? 0x2b6b3a : 0x5c6168, x: 1936, y: y + 1.05, z: z0 - 0.1 });          // a steel door (shut)
        addBlocker(1936, z0, 0, 1.4, 0.13, y + 2.2, y);
        const ds = sign(1.5, 0.3, (c, cw, ch) => { c.fillStyle = k === -5 ? '#ffd400' : '#ffffff'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#111'; c.font = `bold ${ch * 0.5}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k === -5 ? '⚡ SWITCH ROOM' : k > 0 ? 'PLANT ROOM' : 'STORE', cw / 2, ch / 2); });
        ds.position.set(1936, y + 2.35, z0 - 0.18); ds.rotation.y = Math.PI; g.add(ds);
        if (k === 2) parts.push({ geo: B(x1 - x0 + 0.3, 0.3, z1 - z0 + 0.3), color: C.precastDk, x: (x0 + x1) / 2, y: y + rh + 0.15, z: (z0 + z1) / 2 });   // its roof
      }
      // row G (south side of the south aisle): seven stalls in front of the room, on every floor but Level 1
      if (k !== 0) for (let i = 0; i <= 7; i++) parts.push({ geo: B(0.1, 0.02, STALL_D), color: 0xf4f4ef, x: SX0 + i * STALL_W, y: y + 0.015, z: ROWS.G.z0 + STALL_D / 2 });
    }

    // ---- the car lift wells: steel corner posts, safety edges, and walls on the floors where no car is going in ----
    for (const lf of LIFTS) {
      const h = (k < 2 ? top : y + 3.6) - y;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: B(0.22, h, 0.22), color: C.steel, x: lf.x + sx * (LIFT_HW + 0.11), y: y + h / 2, z: LIFT_Z + sz * (LIFT_HL + 0.11) });
      // side walls (east and west) of the well: concrete below the street, glass above
      for (const sx of [-1, 1]) {
        if (k < 0) surf.concrete.push({ w: 0.2, h, d: LIFT_HL * 2, x: lf.x + sx * (LIFT_HW + 0.1), y: y + h / 2, z: LIFT_Z });
        else { const gl = new THREE.Mesh(B(0.04, h, LIFT_HL * 2), glassMat); gl.position.set(lf.x + sx * (LIFT_HW + 0.1), y + h / 2, LIFT_Z); g.add(gl); }
      }
      // the back (south) side is walled except on Level 1, where the cars come in from the street
      if (k !== 0) { if (k < 0) surf.concrete.push({ w: LIFT_HW * 2, h, d: 0.2, x: lf.x, y: y + h / 2, z: LIFT_Z + LIFT_HL + 0.1 }); else { const gl = new THREE.Mesh(B(LIFT_HW * 2, h, 0.04), glassMat); gl.position.set(lf.x, y + h / 2, LIFT_Z + LIFT_HL + 0.1); g.add(gl); } }
      // yellow and black edge on the sill, a lit sign over the opening
      for (let j = 0; j < 8; j++) parts.push({ geo: B(LIFT_HW * 2 / 8, 0.08, 0.2), color: j % 2 ? C.black : C.yellow, x: lf.x - LIFT_HW + (j + 0.5) * LIFT_HW / 4, y: y + 0.04, z: LIFT_Z - LIFT_HL - 0.1 });
      glow.push({ geo: B(1.6, 0.25, 0.06), color: 0x30d158, x: lf.x, y: y + 2.4, z: LIFT_Z - LIFT_HL - 0.22 });
      addBlocker(lf.x, LIFT_Z, 0, LIFT_HW + 0.2, LIFT_HL + 0.2, y + h, y - 0.2);
    }

    // ---- B5: an inductive charging pad under every stall, a status light at the back of each, the switch room ----
    if (k === -5) {
      for (const [name, R] of Object.entries(ROWS)) {
        const n = R.n || NSTALL;
        for (let i = 0; i < n; i++) {
          const p = stallPose(name, i);
          parts.push({ geo: B(1.1, 0.04, 1.5), color: C.pad, x: p.x, y: y + 0.03, z: p.z + p.nose * 0.6 });
          glow.push({ geo: B(1.16, 0.02, 0.06), color: 0x39e07a, x: p.x, y: y + 0.05, z: p.z + p.nose * 0.6 - 0.76 }, { geo: B(1.16, 0.02, 0.06), color: 0x39e07a, x: p.x, y: y + 0.05, z: p.z + p.nose * 0.6 + 0.76 });
          // a little status post on the back line of the stall
          const bz = p.z + p.nose * 2.6;
          parts.push({ geo: B(0.14, 0.9, 0.14), color: 0xe8e8e4, x: p.x - 0.95, y: y + 0.45, z: bz });
          glow.push({ geo: B(0.15, 0.12, 0.15), color: name === 'F' && i >= NSTALL - 10 ? 0xff3b4a : 0x39e07a, x: p.x - 0.95, y: y + 0.84, z: bz });
        }
      }
      // the chargers' power cabinets on the switch room's front wall, either side of its door
      for (const x of [1929.5, 1942.5]) { parts.push({ geo: B(1.6, 1.9, 0.5), color: 0xdcdedf, x, y: y + 0.95, z: ROOM.z0 - 0.38 }, { geo: B(1.4, 0.1, 0.02), color: 0x39e07a, x, y: y + 1.6, z: ROOM.z0 - 0.64 }); addBlocker(x, ROOM.z0 - 0.38, 0, 0.8, 0.25, y + 1.9, y); }
    } else if (k < 2) {
      // wheel stops at the back of each stall (not on B5, where the pads are)
      for (const [name, R] of Object.entries(ROWS)) {
        if (name === 'G' && k === 0) continue;
        const n = R.n || NSTALL;
        for (let i = 0; i < n; i++) { const p = stallPose(name, i); parts.push({ geo: B(1.7, 0.12, 0.18), color: 0xd8d4c8, x: p.x, y: y + 0.06, z: p.z + p.nose * 2.45 }); }
      }
    }

    const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT); mesh.receiveShadow = true; mesh.castShadow = k >= 0; g.add(mesh);
    if (glow.length) g.add(new THREE.Mesh(mergeParts(glow), glowMat));
    addSurfaces(g, surf, k >= 0);

    // ---- the floor as a place to walk ----
    addInterior(CX, CZ, 0, W / 2, D / 2, y, k < 2 ? top : y + 8);

    levels.push({ k, y, group: g, fleet: null });
  }

  // ---- the parked fleet: Cybercabs in most stalls; on B5 every stall is a charging bay (ten kept for the working fleet) ----
  const parked = [];
  const FILL = { [-5]: 0.86, [-4]: 0.62, [-3]: 0.7, [-2]: 0.66, [-1]: 0.58, 0: 0.35, 1: 0.5, 2: 0.28 };
  const RED = 0xb3121a, CHAMPAGNE = 0xc2b08e, SILVER = 0xb9b7b0;
  for (const lvRec of levels) {
    const { k, y } = lvRec, list = [];
    for (const [name, R] of Object.entries(ROWS)) {
      if (name === 'G' && k === 0) continue;
      const n = R.n || NSTALL;
      let run = null;
      for (let i = 0; i < n; i++) {
        const fleetBay = k === -5 && FLEET_BAYS.some((b) => b.row === name && b.i === i);
        const take = !fleetBay && rng() < FILL[k];
        const p = stallPose(name, i);
        if (take) {
          const c = rng();
          list.push({ x: p.x, y: y + 0.01, z: p.z, yaw: p.yaw + (rng() - 0.5) * 0.03, color: c < 0.06 ? RED : c < 0.2 ? SILVER : CHAMPAGNE });
          // a blocker for each run of parked cars side by side
          if (run && run.i1 === i - 1) { run.i1 = i; } else { run = { i0: i, i1: i, z: p.z }; (lvRec.runs = lvRec.runs || []).push(run); }
        }
      }
    }
    for (const r of lvRec.runs || []) { const xa = stallX(r.i0) - S.W / 2, xb = stallX(r.i1) + S.W / 2; addBlocker((xa + xb) / 2, r.z, 0, (xb - xa) / 2, S.L / 2, y + S.H, y); }
    if (list.length) { lvRec.fleet = roadCarFleet('cybercab', list); lvRec.fleet.name = 'parked-cybercabs'; lvRec.group.add(lvRec.fleet); }
    parked.push(list.length);
  }

  // ---- the two car lifts: a steel platform with yellow edges that rides up and down the well ----
  const liftParts = [
    { geo: B(LIFT_HW * 2 - 0.1, 0.25, LIFT_HL * 2 - 0.1), color: 0x5f666d, y: -0.125 },
    ...[-1, 1].map((s) => ({ geo: B(LIFT_HW * 2 - 0.1, 0.06, 0.16), color: C.yellow, y: 0.02, z: s * (LIFT_HL - 0.13) })),
    ...[-1, 1].map((s) => ({ geo: B(0.16, 0.06, LIFT_HL * 2 - 0.1), color: C.yellow, x: s * (LIFT_HW - 0.13), y: 0.02 })),
    ...[-1, 1].map((s) => ({ geo: B(0.12, 1.1, LIFT_HL * 2 - 0.3), color: 0x9aa1a8, x: s * (LIFT_HW - 0.1), y: 0.55 })),
  ];
  const liftGeo = mergeParts(liftParts);
  for (const lf of LIFTS) {
    lf.mesh = new THREE.Mesh(liftGeo, PART_MAT); lf.mesh.castShadow = true;
    lf.y = levelY(0); lf.target = lf.y; lf.busy = null; lf.mesh.position.set(lf.x, lf.y, LIFT_Z);
    lf.mesh.__noCull = true;
    root.add(lf.mesh);
  }

  // ---- outside: the name on the building, a blade sign on the corner, the lift tower over the roof ----
  {
    const parts = [], yR = levelY(2);
    // the block round the building is paved to the kerbs (it was lawn under the old buildings' footings)
    parts.push({ geo: B(64, 0.1, 86), color: 0xd9d3c4, x: 1955, y: 2.0, z: 390 });
    // the core and the lift wells rise above the roof: a glass-topped tower with the name round it
    parts.push({ geo: B(CORE.x1 - CORE.x0 + 0.4, 0.4, CORE.z1 - CORE.z0 + 0.4), color: C.precastDk, x: (CORE.x0 + CORE.x1) / 2, y: yR + 3.4, z: (CORE.z0 + CORE.z1) / 2 });
    for (const lf of LIFTS) parts.push({ geo: B(LIFT_HW * 2 + 0.6, 0.3, LIFT_HL * 2 + 0.6), color: C.steel, x: lf.x, y: yR + 3.75, z: LIFT_Z });
    // the blade sign at the south-east corner: a red fin standing off the panels with ROBOTAXI down it
    parts.push({ geo: B(0.35, 9.6, 1.9), color: C.red, x: X1 + 0.6, y: 2.06 + 5.6, z: Z1 - 3 });
    parts.push({ geo: B(0.2, 0.2, 1.2), color: C.steel, x: X1 + 0.25, y: 4.2, z: Z1 - 3 }, { geo: B(0.2, 0.2, 1.2), color: C.steel, x: X1 + 0.25, y: 9.5, z: Z1 - 3 });
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; root.add(m);
    const blade = (side) => {
      const s = sign(1.6, 9.2, (c, cw, ch) => {
        c.fillStyle = '#c8102e'; c.fillRect(0, 0, cw, ch);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold ${cw * 0.62}px Arial Black, Arial`;
        'ROBOTAXI'.split('').forEach((ch2, i) => c.fillText(ch2, cw / 2, ch * (0.1 + i * 0.1)));
        c.beginPath(); c.arc(cw / 2, ch * 0.92, cw * 0.3, 0, 7); c.fillStyle = '#fff'; c.fill(); c.fillStyle = '#c8102e'; c.font = `bold ${cw * 0.42}px Arial Black, Arial`; c.fillText('P', cw / 2, ch * 0.925);
      }, { ppm: 64 });
      s.position.set(X1 + 0.6 + side * 0.19, 2.06 + 5.6, Z1 - 3); s.rotation.y = side * Math.PI / 2; root.add(s);
    };
    blade(1); blade(-1);
    // the name along the south front, over Level 2's panels, and on the tower
    const name = (w, h) => sign(w, h, (c, cw, ch) => {
      c.fillStyle = '#17191c'; c.fillRect(0, 0, cw, ch);
      c.fillStyle = '#c8102e'; c.fillRect(0, ch * 0.86, cw, ch * 0.14);
      c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `bold ${ch * 0.46}px Arial Black, Arial`;
      c.fillText('AUSTIN ROBOTAXI GARAGE', cw / 2, ch * 0.44);
    }, { ppm: 48 });
    const n1 = name(19, 0.95); n1.position.set(1937, levelY(1) + 0.25, Z1 + 0.05); root.add(n1);
    const n2 = name(10, 0.64); n2.position.set(1955, yR + 2.5, CORE.z1 + 0.25); root.add(n2);
    const n3 = name(10, 0.64); n3.position.set(1955, yR + 2.5, CORE.z0 - 0.25); n3.rotation.y = Math.PI; root.add(n3);
    // a line of signs over the lift doors on Level 1, on a concrete header beam
    const parts2 = [];
    for (const [j, lf] of LIFTS.entries()) {
      const s = sign(3.4, 0.5, (c, cw, ch) => { c.fillStyle = '#16181b'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#30d158'; c.font = `bold ${ch * 0.5}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`🚕 CYBERCAB LIFT ${j ? 'B' : 'A'}`, cw / 2, ch / 2); });
      s.position.set(lf.x, levelY(1) - SLAB - 0.32, Z1 + 0.1); root.add(s);
      parts2.push({ geo: B(4.2, 0.62, 0.3), color: C.precastDk, x: lf.x, y: levelY(1) - SLAB - 0.31, z: Z1 - 0.1 });
    }
    { const hm = new THREE.Mesh(mergeParts(parts2), PART_MAT); hm.castShadow = true; root.add(hm); }
    // the core above the roof: walls (concrete), so the roof floor's people door is in a little house
    addSurfaces(root, { concrete: [{ w: CORE.x1 - CORE.x0, h: 0.6, d: CORE.z1 - CORE.z0, x: (CORE.x0 + CORE.x1) / 2, y: yR + 2.9, z: (CORE.z0 + CORE.z1) / 2 }] });
  }

  // ---- people: a fleet technician on B5 with a tablet, a lounge host on Level 1 ----
  const crew = [];
  for (const [x, y, z, ry, look] of [
    [1934, levelY(-5), 397.5, 0.6, { shirt: 0x2b2f38, pants: 0x2b2f38, skin: 0xc68a5a, hair: 0x1a1a1e, shoes: 0x1d1d1d, hatStyle: 'cap', hatColor: 0xc8102e }],
    [1966, levelY(-5), 396.8, -2.2, { shirt: 0xf2f2ee, pants: 0x3b4a6b, skin: 0xf0c8a0, hair: 0x6b3a1e, shoes: 0x1d1d1d, hatStyle: 'none' }],
    [1929, levelY(0), 421, Math.PI * 0.75, { shirt: 0xc8102e, pants: 0x1d1f24, skin: 0xe0b184, hair: 0x3a2a1c, shoes: 0x1d1d1d, hatStyle: 'none' }],
  ]) {
    const rig = makeRig(); dressRig(rig, look); settleHuman(rig, 1);
    rig.root.position.set(x, y, z); rig.root.rotation.y = ry; root.add(rig.root);
    addBlocker(x, z, 0, 0.3, 0.3, y + 1.8, y);
    crew.push(rig);
  }
  // the fleet screen in the lounge (redrawn every few seconds)
  const scr = document.createElement('canvas'); scr.width = 768; scr.height = 384;
  const scrTex = new THREE.CanvasTexture(scr); scrTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false }));
  screen.position.set(1941.2, levelY(0) + 1.75, ROOM.z0 + 0.12); levels[5].group.add(screen);

  // =========================== the working fleet inside ===========================
  // A cab handed in by taxi.js follows a path (points with y; rev: driven backwards) into a lift, rides it, and drives
  // to its bay; going out is the same the other way round. One car at a time in each lift.
  const inside = new Map();                                  // cab -> { st, path, k, lift, bay, t, onOut }
  const bayTaken = new Map();                                // bay index -> cab
  const V_IN = 2.6;
  function smooth(pts, r = 3.2) {                            // round the corners of a polyline (quadratic, sampled)
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.z - a.z), l2 = Math.hypot(c.x - b.x, c.z - b.z);
      const rr = Math.min(r, l1 / 2, l2 / 2);
      if (rr < 0.3) { out.push(b); continue; }
      const p = { x: b.x + (a.x - b.x) * rr / l1, z: b.z + (a.z - b.z) * rr / l1 }, q = { x: b.x + (c.x - b.x) * rr / l2, z: b.z + (c.z - b.z) * rr / l2 };
      for (let t = 0; t <= 1.001; t += 0.2) { const u = 1 - t; out.push({ x: u * u * p.x + 2 * u * t * b.x + t * t * q.x, z: u * u * p.z + 2 * u * t * b.z + t * t * q.z, y: b.y, rev: b.rev }); }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  const bez = (p0, p1, p2, p3, y, rev = false, n = 10) => Array.from({ length: n + 1 }, (_, j) => { const t = j / n, u = 1 - t; return { x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], z: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1], y, rev }; });
  // from the lift (car in it, nose north) to a stall, on floor k
  function pathToBay(lx, k, bay) {
    const y = levelY(k), p = stallPose(bay.row, bay.i), az = p.aisle;
    const pts = [{ x: lx, z: LIFT_Z, y }, { x: lx, z: AISLE4, y }];
    if (az !== AISLE4) pts.push({ x: SPINE_X, z: AISLE4, y }, { x: SPINE_X, z: az, y });
    const line = smooth(pts);
    const ex = p.x + 5.5;                                    // (come along the aisle from the east, swing in nose first)
    line.push(...smooth([line[line.length - 1], { x: ex, z: az, y }]).slice(1));
    line.push(...bez([ex, az], [p.x + 1.2, az], [p.x, az + p.nose * 1.2], [p.x, p.z], y).slice(1));
    return line;
  }
  // from a stall back to the lift on floor k (reverse out, nose east, along the aisle, down the spine, into the lift)
  function pathFromBay(lx, k, bay) {
    const y = levelY(k), p = stallPose(bay.row, bay.i), az = p.aisle;
    const out = bez([p.x, p.z], [p.x, az - p.nose * 0.6], [p.x - 1.2, az], [p.x - 4.2, az], y, true);
    const fwd = [{ x: p.x - 4.2, z: az, y }];
    if (az !== AISLE4) fwd.push({ x: SPINE_X, z: az, y }, { x: SPINE_X, z: AISLE4, y });
    fwd.push({ x: lx, z: AISLE4 + (lx === SPINE_X ? 0.01 : 0), y }, { x: lx, z: LIFT_Z - LIFT_HL - 1.5, y });
    return [...out, ...smooth(fwd).slice(1)];
  }
  function place(c, x, y, z, yaw) { c.x = x; c.z = z; c.yaw = yaw; c.car.position.set(x, y, z); c.car.rotation.y = yaw; }
  // drive one step along a path; true at its end
  function follow(c, rec, dt) {
    const P = rec.path;
    let left = V_IN * dt;
    while (left > 0 && rec.j < P.length - 1) {
      const a = { x: c.x, z: c.z }, b = P[rec.j + 1], d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 1e-3) { rec.j++; continue; }
      const step = Math.min(left, d), ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
      let want = Math.atan2(ux, uz) + (b.rev ? Math.PI : 0), dy = want - c.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      const yaw = c.yaw + clamp(dy, -2.4 * dt, 2.4 * dt);
      place(c, a.x + ux * step, b.y ?? rec.y, a.z + uz * step, yaw);
      if (c.car.userData.wheels) for (const w of c.car.userData.wheels) w.rotation.x += (b.rev ? -step : step) / S.wr;
      left -= step; if (step >= d - 1e-6) rec.j++;
    }
    return rec.j >= P.length - 1;
  }
  const freeBay = () => { for (let j = 0; j < FLEET_BAYS.length; j++) if (!bayTaken.has(j)) return j; return -1; };
  function liftFor(fromX) { return Math.abs(fromX - LIFTS[0].x) <= Math.abs(fromX - LIFTS[1].x) ? LIFTS[0] : LIFTS[1]; }

  // taxi.js: a cab at the street door wants to come in. heading: its yaw now. Returns false if the garage is full.
  function admit(c, onOut) {
    const bi = freeBay(); if (bi < 0) return false;
    bayTaken.set(bi, c);
    const west = Math.sin(c.yaw) < 0;                       // heading west on the street: the lift it has just passed is behind it
    const lift = west ? (c.x > LIFTS[0].x + 4 ? LIFTS[0] : LIFTS[1]) : (c.x < LIFTS[1].x - 4 ? LIFTS[1] : LIFTS[0]);
    const y0 = levelY(0), dx = Math.sin(c.yaw), dz = Math.cos(c.yaw);
    const path = bez([c.x, c.z], [c.x + dx * 3, c.z + dz * 3], [lift.x, Z1 + 5], [lift.x, Z1 + 1.5], y0);
    inside.set(c, { st: 'toLift', path, j: 0, lift, bay: bi, k: 0, onOut, y: y0, t: 0, into: [{ x: lift.x, z: Z1 + 1.5, y: y0 }, { x: lift.x, z: LIFT_Z, y: y0 }] });
    return true;
  }
  // taxi.js: put a cab straight in its bay (the cabs that start the day charging)
  function park(c, onOut) {
    const bi = freeBay(); if (bi < 0) return false;
    bayTaken.set(bi, c);
    const p = stallPose(FLEET_BAYS[bi].row, FLEET_BAYS[bi].i);
    place(c, p.x, levelY(-5) + 0.01, p.z, p.yaw);
    inside.set(c, { st: 'parked', bay: bi, k: -5, onOut, t: 0, charge: 0.25 + rng() * 0.3 });
    return true;
  }
  // taxi.js: send a parked cab out (now). Returns false if it is not parked here.
  function release(c) { const r = inside.get(c); if (!r || r.st !== 'parked') return false; r.st = 'wantOut'; return true; }
  const parkedCabs = () => [...inside.entries()].filter(([, r]) => r.st === 'parked').map(([c, r]) => ({ c, charge: r.charge }));

  function update(dt, px, py, pz) {
    // the lifts move toward their target at 1.6 m/s (and carry their car)
    for (const lf of LIFTS) {
      const d = lf.target - lf.y;
      lf.y += clamp(d, -1.6 * dt, 1.6 * dt);
      lf.mesh.position.y = lf.y;
      if (lf.busy && lf.carry) { lf.busy.car.position.y = lf.y + 0.01; }
    }
    for (const [c, r] of inside) {
      if (r.st === 'toLift' || r.st === 'toLiftOut') {
        // drive to the lift's door, wait there until the lift is ours and on this floor, then drive on in
        if (!r.into) { if (follow(c, r, dt)) { r.into = [{ x: c.x, z: c.z, y: levelY(r.k) }, { x: r.lift.x, z: LIFT_Z, y: levelY(r.k) }]; } continue; }
        if (!r.waiting) { if (r.j < r.path.length - 1) { follow(c, r, dt); continue; } r.waiting = true; }
        if (!r.lift.busy) { r.lift.busy = c; r.lift.target = levelY(r.k); }
        if (r.lift.busy !== c || Math.abs(r.lift.y - levelY(r.k)) > 0.02) continue;
        if (r.path !== r.into) { r.path = r.into; r.j = 0; }
        if (follow(c, r, dt)) { r.waiting = false; r.into = null; r.st = r.st === 'toLift' ? 'rideDown' : 'rideUp'; r.lift.carry = true; r.lift.target = levelY(r.st === 'rideDown' ? -5 : 0); }
      } else if (r.st === 'rideDown' || r.st === 'rideUp') {
        const to = r.st === 'rideDown' ? -5 : 0;
        if (Math.abs(r.lift.y - levelY(to)) < 0.01) {
          r.lift.carry = false; r.k = to; r.j = 0; c.car.position.y = levelY(to) + 0.01;
          if (r.st === 'rideDown') { r.path = pathToBay(r.lift.x, -5, FLEET_BAYS[r.bay]); r.st = 'toBay'; }
          else { r.path = [{ x: r.lift.x, z: LIFT_Z, y: levelY(0) }, { x: r.lift.x, z: Z1 + 2, y: levelY(0) }, { x: r.lift.x, z: GARAGE.street - 2, y: levelY(0) + 0.1 }]; r.st = 'outDoor'; }
        }
      } else if (r.st === 'toBay') {
        if (r.j < 3 && r.lift.busy === c && Math.hypot(c.x - r.lift.x, c.z - LIFT_Z) > LIFT_HL + 2.6) r.lift.busy = null;   // out of the lift: free it
        if (follow(c, r, dt)) { if (r.lift.busy === c) r.lift.busy = null; r.st = 'parked'; r.t = 0; r.charge = r.charge ?? 0.2 + rng() * 0.3; }
      } else if (r.st === 'parked') {
        r.charge = Math.min(1, r.charge + dt / 240);           // a full charge in about four minutes of game time here
        r.t += dt;
        if (r.charge >= 1 && r.t > 30) r.st = 'wantOut';         // charged and rested: back to work
      } else if (r.st === 'wantOut') {
        const lift = LIFTS.find((l) => !l.busy) || null;
        if (!lift) continue;
        r.lift = lift; r.k = -5; r.j = 0; r.path = pathFromBay(lift.x, -5, FLEET_BAYS[r.bay]); r.st = 'toLiftOut';
        bayTaken.delete(r.bay);
      } else if (r.st === 'outDoor') {
        if (r.lift.busy === c && Math.hypot(c.x - r.lift.x, c.z - LIFT_Z) > LIFT_HL + 2.6) r.lift.busy = null;
        if (follow(c, r, dt)) { if (r.lift.busy === c) r.lift.busy = null; inside.delete(c); r.onOut && r.onOut(c); }
      }
    }

    // which floors to draw: the floors near you when you are inside; from outside, the ones above the street
    const inFoot = px > X0 - 2 && px < X1 + 2 && pz > Z0 - 2 && pz < Z1 + 2, far = Math.hypot(px - CX, pz - CZ);
    const myK = Math.round((py - 2.06) / STOREY);
    for (const L of levels) {
      const show = inFoot ? Math.abs(L.k - myK) <= 1 || (L.k >= 0 && myK >= 0) : (L.k >= 0 && far < 650) || (L.k === -4 && far < 60);
      L.group.visible = show;
    }
    // the lounge screen
    if ((screenT -= dt) <= 0 && far < 120) { screenT = 2; paintScreen(); }
  }
  let screenT = 0;
  function paintScreen() {
    const g = scr.getContext('2d'), w = scr.width, h = scr.height, st = env.fleetState ? env.fleetState() : null;
    const ch = parkedCabs();
    g.fillStyle = '#0d0f12'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, 10);
    g.fillStyle = '#ffffff'; g.font = 'bold 40px Arial'; g.fillText('CYBERCAB FLEET · AUSTIN', 30, 66);
    g.font = '28px Arial'; g.fillStyle = '#9fb0c3';
    const total = parked.reduce((a, b) => a + b, 0);
    g.fillText(`${total} robotaxis waiting on 8 floors`, 30, 120);
    g.fillText(`${st ? st.road : '–'} on the road now · ${ch.length} charging on B5`, 30, 160);
    ch.forEach((p, i) => {
      const x = 30 + (i % 5) * 144, y = 200 + Math.floor(i / 5) * 80;
      g.fillStyle = '#1d232b'; g.fillRect(x, y, 130, 64);
      g.fillStyle = p.charge > 0.8 ? '#30d158' : p.charge > 0.4 ? '#f2c12e' : '#ff6b6b'; g.fillRect(x + 8, y + 40, 114 * p.charge, 14);
      g.fillStyle = '#ffffff'; g.font = 'bold 20px Arial'; g.fillText(`Cab ${p.c.i + 1}  ${Math.round(p.charge * 100)}%`, x + 8, y + 28);
    });
    g.fillStyle = '#e9e9e6'; g.font = 'bold 26px Arial'; g.fillText('Press E here to call a Cybercab to the door', 30, h - 26);
    scrTex.needsUpdate = true;
  }

  // ---- what you can do here (E) ----
  const amenities = [];
  for (const L of LEVELS) amenities.push({ x: 1955, z: 421.5, y: levelY(L.k), r: 3.2, label: `🛗 Press E — the lift (${L.name}, ${L.sub})`, use: (ctx) => openLift(ctx, L.k) });
  amenities.push({ x: 1941.2, z: 419.4, y: levelY(0), r: 2.6, label: '🚕 Press E — call a Cybercab to the garage door', use: () => { if (env.callCab) env.callCab(1955, GARAGE.street); } });
  amenities.push({ x: 1938, z: 399, y: levelY(-5), r: 4, label: '⚡ Press E — what is a charging pad?', use: (ctx) => (ctx.toast || env.toast || (() => {}))('⚡ The Cybercab has no plug: it charges by induction. Park over the pad and the coil in the floor charges the coil under the car. The green light means ready.', 8000) });
  let liftEl = null, liftKeys = null;
  function closeLift() { if (liftEl) { liftEl.remove(); liftEl = null; } if (liftKeys) { window.removeEventListener('keydown', liftKeys, true); liftKeys = null; } }
  function goLevel(ctx, k) {
    closeLift();
    ctx.moveTo(1955, levelY(k) + 0.05, 416.2);
    const L = lv(k);
    (ctx.toast || env.toast || (() => {}))(`🛗 Ding! ${L.name}: ${L.sub}.${k === -4 ? ' The Metro is through the door behind you, 20 m down the walkway.' : k === -5 ? ' The robotaxis charge here, on pads in the floor.' : k === 0 ? ' The street door and the Rider Lounge are on this floor.' : ''}`, 6000);
  }
  function openLift(ctx, from) {
    closeLift();
    liftEl = document.createElement('div');
    liftEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#15171a;border:2px solid #c8102e;border-radius:16px;padding:14px 16px;color:#f2f2ee;font:15px Arial,sans-serif;min-width:300px;box-shadow:0 10px 40px #000a';
    const order = LEVELS.slice().reverse();
    liftEl.innerHTML = `<div style="font:bold 17px Arial;margin-bottom:8px">🛗 ROBOTAXI GARAGE · LIFT</div>${order.map((L, i) => `<button type="button" data-k="${L.k}" style="display:block;width:100%;text-align:left;margin:4px 0;padding:7px 10px;border-radius:9px;border:1px solid ${L.k === from ? '#444' : L.css};background:${L.k === from ? '#2a2c30' : '#202226'};color:#f2f2ee;font:14px Arial;cursor:pointer"><b style="color:${L.css}">${i + 1} · ${L.name}</b> &nbsp;${L.sub}${L.k === from ? ' (you are here)' : ''}</button>`).join('')}<div style="color:#8e8e93;font-size:12px;margin-top:6px">Press 1–8, or Esc to stay.</div>`;
    document.body.appendChild(liftEl);
    liftEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { const k = +b.dataset.k; if (k === from) closeLift(); else goLevel(ctx, k); }));
    liftKeys = (e) => {
      if (e.key === 'Escape') closeLift();
      else if (/^[1-8]$/.test(e.key)) { const L = order[+e.key - 1]; if (L.k === from) closeLift(); else goLevel(ctx, L.k); }
      else return;
      e.stopPropagation(); e.preventDefault();
    };
    window.addEventListener('keydown', liftKeys, true);
  }
  const near = (x, z) => (Math.hypot(x - CX, z - CZ) < 90 ? amenities : []);

  return {
    group: root, levels, update, near, amenities, admit, park, release, parkedCabs, levelY, LEVELS, LIFTS, GARAGE, FLEET_BAYS,
    inside, door: { x: 1955, z: GARAGE.street }, gate: { x: 1977, z: GARAGE.street },
    parkedCount: () => parked.reduce((a, b) => a + b, 0), parkedByLevel: parked,
    places: [{ name: '🚕 Robotaxi Garage, Austin', x: 1955, z: 437, kind: 'stop' }],
    get state() { return [...inside.entries()].map(([c, r]) => ({ i: c.i, st: r.st, k: r.k, bay: r.bay, charge: r.charge, x: +c.x.toFixed(1), z: +c.z.toFixed(1), y: +c.car.position.y.toFixed(2) })); },
    env,
  };
}
