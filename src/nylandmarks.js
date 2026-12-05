// nylandmarks.js — Penn Station, Grand Central Terminal, the harbour and the Statue of Liberty.
//   planNyLandmarks()            (when the game loads) the places main.js needs, the floors and the walls
//   drawNyLandmarks(root, plan)  (the first time the player comes near) the buildings themselves
// Everything is in New York's local metres (x east, z south), turned into world metres by wx / wz.
//
// Penn Station is modelled on the Moynihan Train Hall: the colonnade of the Farley building on 8 Av, a
// hall under a glass vault on steel trusses, a hanging clock, the departures board, and a train at the
// platform. Grand Central faces 5 Av: three great arched windows between paired columns, the clock and the
// sculpture group, a copper roof. The statue stands on its star fort and pedestal on an island reached by
// a pier. The city's blocks are about six tenths of the real ones, so the statue is built at real size and
// then scaled by LIB_SCALE.
import * as THREE from 'three';
import { CityBatch } from './gfx/city.js';
import { addLamp } from './gfx/nightlights.js';
import { addWalkable, addBlocker } from './world.js';
import { buildNyAcelaLoco, buildNyAmtrakCar } from './stock8.js';
import { NY, GY, WALK_Y, SEA_BED } from './nyplan.js';

const wx = (x) => NY.x + x, wz = (z) => NY.z + z;
const GRANITE = 0xd3c7b8, LIMESTONE = 0xdcd2be, COPPER = 0x6fa391, STEEL = 0x3b4148, BRONZE = 0x6e5a36, OAK = 0x7a5230;
const PATINA = 0x7fb8a4;
const _c = new THREE.Color();
const shade = (hex, k) => _c.set(hex).multiplyScalar(k).getHex();

// ---- Penn Station: the plan ----
const P = { x0: -134, xPit0: -131.6, xPit1: -126.6, xDiv: -122, xWall: -95, xCol: -91.2, xEdge: -89.4, z0: 10, z1: 60, FY: WALK_Y + 0.45, TRACK_X: -129.1 };
const PENN_DOORS = [19, 27, 35, 43, 51];                              // middle of each doorway (z)
const PENN_COLS = Array.from({ length: 10 }, (_, i) => 17 + i * 4);   // a doorway behind every other gap
const PENN_PIERS = Array.from({ length: 9 }, (_, i) => 10 + i * 6.25);
const PENN_BENCHES = [22, 35, 48].flatMap((z) => [[-104.5, z], [-114, z]]);
// ---- Grand Central ----
const G = { x0: 91, x1: 134, z0: 22, z1: 74, y0: WALK_Y, h: 17, pz0: 31, pz1: 65, WIN: [39, 48, 57] };
// ---- the harbour ----
const QUAY_X = 182, PIER_Z = 45, PIER_X1 = 249;
const ISLE = { x: 285, z: 45, r: 38 };
const LIB_SCALE = 0.62;
const TERM = { x0: 166.5, x1: 177, z0: -80, z1: -50, h: 6.8 };

export function planNyLandmarks() {
  // ---------------- Penn Station ----------------
  const TOP = P.FY + 9;
  addWalkable(wx((P.xPit1 + P.xEdge) / 2), wz(35), 0, (P.xEdge - P.xPit1) / 2, 25, P.FY);        // hall, portico and platform
  addWalkable(wx((P.x0 + P.xPit0) / 2), wz(35), 0, (P.xPit0 - P.x0) / 2, 25, P.FY);              // the far side of the track
  addWalkable(wx(-89.1), wz(35), 0, 0.3, 21, WALK_Y + 0.3);                                       // the two steps up from 8 Av
  addWalkable(wx(-88.5), wz(35), 0, 0.3, 21, WALK_Y + 0.15);
  const wall = (x0, x1, z0, z1, top = TOP) => addBlocker(wx((x0 + x1) / 2), wz((z0 + z1) / 2), 0, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2, top, GY - 0.5);
  wall(P.x0, -89.6, P.z0, P.z0 + 0.8); wall(P.x0, -89.6, P.z1 - 0.8, P.z1); wall(P.x0, P.x0 + 0.8, P.z0, P.z1);
  wall(-95.4, -89.6, 10, 14); wall(-95.4, -89.6, 56, 60);                                        // the end pavilions
  let zPrev = 14;
  for (const zd of [...PENN_DOORS, 99]) { const zEnd = zd === 99 ? 56 : zd - 1.6; wall(-95.4, -94.6, zPrev, zEnd); zPrev = zd + 1.6; }
  for (const z of PENN_COLS) wall(P.xCol - 0.6, P.xCol + 0.6, z - 0.6, z + 0.6);
  for (const z of PENN_PIERS) wall(P.xDiv - 0.6, P.xDiv + 0.6, z - 0.6, z + 0.6);
  for (const [x, z] of PENN_BENCHES) wall(x - 0.55, x + 0.55, z - 2.1, z + 2.1, P.FY + 1);
  wall(P.TRACK_X - 1.45, P.TRACK_X + 1.45, 13, 57, P.FY + 4);                                    // the train
  const penn = {
    name: 'New York Penn',
    spawn: { x: wx(-100), z: wz(35) }, board: { x: wx(-124.2), z: wz(28) }, waitingRoom: { x: wx(-108.5), z: wz(29) },
    boardSpots: [{ x: wx(-124.2), z: wz(28) }, { x: wx(-124.2), z: wz(42) }],
  };

  // ---------------- Grand Central ----------------
  addBlocker(wx((88.4 + G.x1) / 2), wz((G.pz0 + G.pz1) / 2), 0, (G.x1 - 88.4) / 2, (G.pz1 - G.pz0) / 2, G.y0 + 30);
  addBlocker(wx((G.x0 + G.x1) / 2), wz((G.z0 + G.z1) / 2), 0, (G.x1 - G.x0) / 2, (G.z1 - G.z0) / 2, G.y0 + 30);
  const grandCentral = { name: 'Grand Central', x: wx(80), z: wz(48), photo: { x: wx(72), z: wz(48) } };

  // ---------------- the harbour ----------------
  addBlocker(wx((TERM.x0 + TERM.x1) / 2), wz((TERM.z0 + TERM.z1) / 2), 0, (TERM.x1 - TERM.x0) / 2, (TERM.z1 - TERM.z0) / 2, GY + TERM.h);
  addWalkable(wx((QUAY_X - 1 + PIER_X1) / 2), wz(PIER_Z), 0, (PIER_X1 - QUAY_X + 1) / 2, 2.4, GY + 0.12);   // the pier
  addWalkable(wx(ISLE.x), wz(ISLE.z), 0, 33.5, 33.5, GY + 0.1);                                   // the island (an eight-sided floor)
  addWalkable(wx(ISLE.x), wz(ISLE.z), Math.PI / 4, 33.5, 33.5, GY + 0.1);
  addBlocker(wx(ISLE.x), wz(ISLE.z), 0, 16.5, 16.5, GY + 12);                                     // the fort
  addBlocker(wx(ISLE.x), wz(ISLE.z), Math.PI / 4, 16.5, 16.5, GY + 12);
  const liberty = {
    name: 'Statue of Liberty', x: wx(256), z: wz(45), photo: { x: wx(252), z: wz(45) },
    cruisePort: { x: wx(174), z: wz(-28) },
  };

  // people standing about indoors and on the pier: [x, y, z, the way they face]
  const people = [
    [-99, P.FY, 30, 1.2], [-101.5, P.FY, 41.5, -2.2], [-108, P.FY, 27, 2.8], [-109, P.FY, 28, -0.4], [-117.5, P.FY, 37, -1.6], [-118, P.FY, 33, -1.4],
    [-124.6, P.FY, 22, -1.5], [-124.3, P.FY, 36, -1.7], [-125, P.FY, 49, -1.2], [-111, P.FY, 44, 0.5], [-92.6, P.FY, 24.6, 1.6], [-92.8, P.FY, 46, 1.9],
    [200, GY + 0.12, 45.8, 1.5], [228, GY + 0.12, 44.3, -1.6], [254, GY + 0.1, 50, 1.4], [258, GY + 0.1, 38, 1.9], [262, GY + 0.1, 60, 0.9],
    [172, WALK_Y, -45, 0.4], [175.5, WALK_Y, -33, -2.6], [179, WALK_Y, 12, 1.5], [179.5, WALK_Y, 70, 1.6], [178.5, WALK_Y, -110, 1.5],
  ];
  return { penn, grandCentral, liberty, people };
}

// =============================================================================================
// shapes
// =============================================================================================
const CYL = new THREE.CylinderGeometry(1, 1, 1, 18).translate(0, 0.5, 0);
const SPH = new THREE.SphereGeometry(1, 18, 12);
const tapers = new Map();
function taper(ratio, seg = 14) {                        // a cylinder 1 tall on y = 0, radius 1 below and `ratio` on top
  const key = seg + ':' + ratio.toFixed(2);
  if (!tapers.has(key)) {
    let g = new THREE.CylinderGeometry(ratio, 1, 1, seg);
    if (seg === 4) { g = g.toNonIndexed(); g.rotateY(Math.PI / 4); g.computeVertexNormals(); }   // a square one: flat faces
    g.translate(0, 0.5, 0);
    tapers.set(key, g);
  }
  return tapers.get(key);
}
function halfDisc(inner) {                               // a half disc (or half ring) standing on y = 0, 1 thick, facing +z
  const s = new THREE.Shape();
  s.moveTo(1, 0); s.absarc(0, 0, 1, 0, Math.PI, false);
  if (inner) { s.lineTo(-inner, 0); s.absarc(0, 0, inner, Math.PI, 0, true); }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.5);
}
const HALF = halfDisc(0), RING = halfDisc(0.86);
function starPrism(points, rOut, rIn) {                  // a star-shaped block 1 tall on y = 0
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) { const a = i * Math.PI / points, r = i % 2 ? rIn : rOut; if (i) s.lineTo(Math.sin(a) * r, Math.cos(a) * r); else s.moveTo(Math.sin(a) * r, Math.cos(a) * r); }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

// Window panes and glazed doors go in a batch of their own (PANES): dark by day, softly lit after dark,
// where the shared 'glow' kind is as bright as a lamp.
let PANES = null;
const pick = (B, kind) => (kind === 'pane' ? PANES : B);
const real = (kind) => (kind === 'pane' ? 'glow' : kind);
// local-coordinate helpers on one batch
function tools(B) {
  const box = (kind, x0, x1, y0, y1, z0, z1, color, o = {}) => pick(B, kind).box(real(kind), Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0), wx((x0 + x1) / 2), (y0 + y1) / 2, wz((z0 + z1) / 2), { color, ...o });
  const cyl = (kind, x, z, y0, y1, r, color, geo = CYL) => B.geo(kind, geo, wx(x), y0, wz(z), { sx: r, sy: y1 - y0, sz: r, color });
  const ball = (kind, x, y, z, r, color, sy = 1) => B.geo(kind, SPH, wx(x), y, wz(z), { sx: r, sy: r * sy, sz: r, color });
  return { box, cyl, ball };
}
// a round bar from a to b ([x, y, z] in the batch's own space)
function limb(B, kind, a, b, r0, r1, color, seg = 14) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  B.geo(kind, taper(r1 / r0, seg), a[0], a[1], a[2], { yaw: Math.atan2(dx, dz), rx: Math.acos(dy / len), sx: r0, sy: len, sz: r0, color });
}

// A round-headed window on a wall. (x, z): on the wall's face; y0: the sill; w wide; h to where the arch
// springs; yaw: the way the wall faces. The pane is dark by day and lit after dark (or 'glass' indoors).
function archWindow(B, x, z, y0, w, h, yaw, { stone = GRANITE, frame = 0x2c3136, pane = 0x25313b, kind = 'pane', bars = 3 } = {}) {
  const nx = Math.sin(yaw), nz = Math.cos(yaw), tx = Math.cos(yaw), tz = -Math.sin(yaw);
  const at = (out, along = 0) => [wx(x) + nx * out + tx * along, wz(z) + nz * out + tz * along];
  let p = at(0.05);
  pick(B, kind).box(real(kind), w, h, 0.1, p[0], y0 + h / 2, p[1], { yaw, color: pane });
  pick(B, kind).geo(real(kind), HALF, p[0], y0 + h, p[1], { yaw, sx: w / 2, sy: w / 2, sz: 0.1, color: pane });
  p = at(0.02);
  const R = w / 2 + 0.42;
  B.geo('matte', RING, p[0], y0 + h, p[1], { yaw, sx: R, sy: R, sz: 0.34, color: stone });
  for (const s of [-1, 1]) { const q = at(0.02, s * (w / 2 + 0.21)); B.box('matte', 0.42, h, 0.34, q[0], y0 + h / 2, q[1], { yaw, color: stone }); }
  p = at(0.12); B.box('matte', w + 1.1, 0.28, 0.5, p[0], y0 - 0.14, p[1], { yaw, color: stone });
  p = at(0.1); B.box('matte', Math.min(0.7, w * 0.16), Math.min(1, w * 0.22), 0.44, p[0], y0 + h + R + 0.1, p[1], { yaw, color: stone });   // keystone
  for (let i = 1; i <= bars; i++) {
    const a = -w / 2 + w * i / (bars + 1), hh = h + Math.sqrt(Math.max(0, w * w / 4 - a * a)), q = at(0.13, a);
    B.box('metal', 0.09, hh, 0.07, q[0], y0 + hh / 2, q[1], { yaw, color: frame });
  }
  p = at(0.13);
  const step = h > 6 ? 2.3 : 1.5;
  for (let y = y0 + step; y < y0 + h + 0.05; y += step) B.box('metal', w, 0.09, 0.07, p[0], y, p[1], { yaw, color: frame });
}

// A stone wall from a to b ([x, z], along x or along z), its outside facing `yaw`: base course, pilasters,
// a toothed cornice, a parapet, and round-headed windows at the places in `win` (metres from a).
function stoneWall(B, a, b, y0, h, yaw, { t = 0.8, color = GRANITE, win = [], ww = 4, wh = 4.5, wy = 2.2, inside = false, parapet = 0.8 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
  const nx = Math.sin(yaw), nz = Math.cos(yaw), alongX = Math.abs(ux) > 0.5;
  const put = (s0, s1, ya, yb, o0, o1, col) => {
    const sc = (s0 + s1) / 2, oc = (o0 + o1) / 2;
    B.box('matte', alongX ? s1 - s0 : Math.abs(o1 - o0), yb - ya, alongX ? Math.abs(o1 - o0) : s1 - s0, wx(a[0] + ux * sc + nx * oc), (ya + yb) / 2, wz(a[1] + uz * sc + nz * oc), { color: col });
  };
  put(0, len, y0, y0 + h, -t / 2, t / 2, color);
  put(0, len, y0, y0 + 1.1, t / 2, t / 2 + 0.14, shade(color, 0.8));
  put(0, len, y0 + h - 0.5, y0 + h, t / 2, t / 2 + 0.42, shade(color, 1.04));
  if (parapet) { put(0, len, y0 + h, y0 + h + parapet, -t / 2, t / 2, color); put(0, len, y0 + h + parapet, y0 + h + parapet + 0.16, -t / 2 - 0.1, t / 2 + 0.1, shade(color, 0.9)); }
  for (let s = 0.25; s < len - 0.3; s += 0.7) put(s, s + 0.36, y0 + h - 0.86, y0 + h - 0.5, t / 2, t / 2 + 0.24, color);
  const marks = [0.55, ...win.slice(0, -1).map((s, i) => (s + win[i + 1]) / 2), len - 0.55];
  for (const s of marks) { put(s - 0.5, s + 0.5, y0 + 1.1, y0 + h - 0.86, t / 2, t / 2 + 0.24, color); put(s - 0.62, s + 0.62, y0 + h - 1.5, y0 + h - 0.86, t / 2, t / 2 + 0.32, shade(color, 1.03)); }
  for (const s of win) {
    archWindow(B, a[0] + ux * s + nx * t / 2, a[1] + uz * s + nz * t / 2, y0 + wy, ww, wh, yaw, { stone: shade(color, 0.96) });
    if (inside) archWindow(B, a[0] + ux * s - nx * t / 2, a[1] + uz * s - nz * t / 2, y0 + wy, ww, wh, yaw + Math.PI, { stone: shade(color, 0.96), kind: 'glass', pane: 0xcfe0ea });
  }
}

// a classical column standing at (x, z) on y0, h tall over all, shaft radius r
function column(B, x, z, y0, h, r, color) {
  const { box, cyl } = tools(B);
  box('matte', x - r * 1.35, x + r * 1.35, y0, y0 + r * 0.6, z - r * 1.35, z + r * 1.35, color);
  cyl('matte', x, z, y0 + r * 0.6, y0 + r * 0.95, r * 1.22, color);
  cyl('matte', x, z, y0 + r * 0.95, y0 + h - r * 1.5, r, color, taper(0.86, 20));
  cyl('matte', x, z, y0 + h - r * 1.5, y0 + h - r * 0.45, r * 0.84, shade(color, 1.03), taper(1.62, 20));
  box('matte', x - r * 1.5, x + r * 1.5, y0 + h - r * 0.45, y0 + h, z - r * 1.5, z + r * 1.5, color);
}

// a street lamp with a round globe (the pool of light is added too)
function globeLamp(B, x, z, y0, h = 3.6, color = 0x2b2f33) {
  const { cyl, ball } = tools(B);
  cyl('metal', x, z, y0, y0 + 0.5, 0.2, color, taper(0.6));
  cyl('metal', x, z, y0 + 0.5, y0 + h, 0.07, color);
  cyl('metal', x, z, y0 + h, y0 + h + 0.12, 0.16, color);
  ball('glow', x, y0 + h + 0.38, z, 0.28, 0xf6ecd2);
  addLamp(wx(x), y0 + h + 0.3, wz(z), { color: 0xffd9a0, radius: 8, floor: y0 });
}
// a park bench along z (or along x), looking the way `yaw` says
function bench(B, x, z, y0, yaw, len = 2.4, wood = OAK) {
  const put = (dx, dz, w, h, d, y, color) => { const c = Math.cos(yaw), s = Math.sin(yaw); B.box('matte', w, h, d, wx(x) + dx * c + dz * s, y0 + y, wz(z) - dx * s + dz * c, { yaw, color }); };
  put(0, 0.02, len, 0.07, 0.5, 0.46, wood);
  put(0, -0.24, len, 0.5, 0.07, 0.78, wood);
  for (const s of [-1, 1]) { put(s * (len / 2 - 0.12), 0, 0.08, 0.46, 0.5, 0.23, 0x2a2d30); put(s * (len / 2 - 0.12), -0.24, 0.08, 0.6, 0.08, 0.72, 0x2a2d30); }
}

// ---- pictures: lettering, clock faces, the departures board, a flag ----
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function carved(text, w, h, { bg = '#d3c7b8', fg = '#5c5348', font = 'Georgia, "Times New Roman", serif', spacing = 10 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  let size = Math.round(h * 0.62);
  g.font = `${size}px ${font}`; try { g.letterSpacing = spacing + 'px'; } catch (e) { /* older browsers */ }
  while (g.measureText(text).width > w * 0.96 && size > 10) { size -= 2; g.font = `${size}px ${font}`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillText(text, w / 2 + 2, h / 2 + 3);
  g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 1);
  return tex(c);
}
function clockFace(roman, bg = '#f4efe0', fg = '#1b1b1d') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2c2f'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = bg; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill();
  g.strokeStyle = fg; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 24px Georgia, serif';
  const R = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    if (roman) g.fillText(R[i], 128 + Math.sin(a) * 92, 128 - Math.cos(a) * 92);
    else { g.save(); g.translate(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100); g.rotate(a); g.fillRect(-3, -11, 6, 22); g.restore(); }
  }
  const hand = (a, len, wd) => { g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); g.stroke(); };
  hand(10.15 * Math.PI / 6, 58, 9); hand(2 * Math.PI / 6, 86, 6);
  g.beginPath(); g.arc(128, 128, 8, 0, 7); g.fill();
  return tex(c);
}
function departuresBoard() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0e12'; g.fillRect(0, 0, 1024, 256);
  g.fillStyle = '#16345e'; g.fillRect(0, 0, 1024, 40);
  g.font = 'bold 26px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  g.fillText('DEPARTURES', 16, 21); g.fillText('AMTRAK', 880, 21);
  g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.fillStyle = '#8fa3bd';
  ['TIME', 'TRAIN', 'TO', 'TRACK', 'STATUS'].forEach((t, i) => g.fillText(t, [16, 110, 330, 760, 860][i], 56));
  const rows = [
    ['3:05', '2151 Acela', 'Washington, DC', '7', 'ON TIME'], ['3:20', 'Northeast Express', 'Austin, Texas', '1', 'BOARDING'],
    ['3:38', '49 Lake Shore Limited', 'Chicago', '5', 'ON TIME'], ['3:45', '2170 Acela', 'Boston', '12', 'ON TIME'],
    ['4:02', '91 Silver Star', 'Miami', '9', 'ON TIME'], ['4:15', '283 Empire Service', 'Niagara Falls', '6', 'DELAYED'],
    ['4:40', '19 Crescent', 'New Orleans', '11', 'ON TIME'],
  ];
  g.font = 'bold 22px "Courier New", Courier, monospace';
  rows.forEach((r, k) => {
    const y = 82 + k * 25;
    if (k % 2 === 0) { g.fillStyle = '#12151b'; g.fillRect(0, y - 12, 1024, 25); }
    g.fillStyle = '#f2c94c'; g.fillText(r[0], 16, y); g.fillText(r[1], 110, y); g.fillText(r[2], 330, y); g.fillText(r[3], 775, y);
    g.fillStyle = r[4] === 'DELAYED' ? '#ff6a4d' : r[4] === 'BOARDING' ? '#5fe07a' : '#f2c94c'; g.fillText(r[4], 860, y);
  });
  return tex(c);
}
function flagTexture() {
  const c = document.createElement('canvas'); c.width = 190; c.height = 100;
  const g = c.getContext('2d');
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, i * 100 / 13, 190, 100 / 13 + 0.5); }
  g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 76, 100 * 7 / 13);
  g.fillStyle = '#ffffff';
  for (let r = 0; r < 9; r++) for (let k = 0; k < (r % 2 ? 5 : 6); k++) { g.beginPath(); g.arc(6.5 + k * 12.6 + (r % 2 ? 6.3 : 0), 5.5 + r * 5.4, 1.7, 0, 7); g.fill(); }
  return tex(c);
}
// a flat picture: (x, y, z) its middle in local metres, facing `yaw`
function plate(root, texture, x, y, z, yaw, w, h, lit = false) {
  const mat = lit ? new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(wx(x), y, wz(z)); m.rotation.y = yaw; m.name = 'ny-plate';
  root.add(m);
  return m;
}

// =============================================================================================
// PENN STATION
// =============================================================================================
function drawPenn(root) {
  const B = new CityBatch(), GB = new CityBatch();          // GB: the glass of the vault (its own see-through material)
  const { box, cyl, ball } = tools(B);
  const FY = P.FY, YS = FY + 9.5, RISE = 6.2;               // YS: where the vault springs from
  const stone = GRANITE, floorCol = 0xcbc2b1;

  // ---- floor, steps, track pit ----
  box('paving', P.xPit1, P.xEdge, GY - 0.3, FY, P.z0, P.z1, floorCol);
  box('paving', P.x0, P.xPit0, GY - 0.3, FY, P.z0, P.z1, 0x9c968a);
  box('gravel', P.xPit0, P.xPit1, GY - 0.3, GY + 0.16, P.z0 + 0.8, P.z1 - 0.8, 0x7c766b);
  box('matte', -89.4, -88.8, GY - 0.2, WALK_Y + 0.3, 14, 56, shade(stone, 0.9));
  box('matte', -88.8, -88.2, GY - 0.2, WALK_Y + 0.15, 14, 56, shade(stone, 0.86));
  // a border and a middle band let into the hall floor
  const inlay = shade(floorCol, 0.68);
  for (const [x0, x1, z0, z1] of [[-120.6, -96.6, 12, 12.6], [-120.6, -96.6, 57.4, 58], [-120.6, -120, 12, 58], [-97.2, -96.6, 12, 58], [-109.2, -108.2, 12.6, 57.4]]) box('paving', x0, x1, FY, FY + 0.012, z0, z1, inlay);
  box('matte', P.xPit1, P.xPit1 + 0.5, FY, FY + 0.014, P.z0 + 0.8, P.z1 - 0.8, 0xe2b628);          // the yellow platform edge
  // track: rails, ties, buffers
  for (let z = P.z0 + 1.5; z < P.z1 - 1; z += 0.62) box('matte', P.TRACK_X - 1.05, P.TRACK_X + 1.05, GY + 0.16, GY + 0.26, z - 0.11, z + 0.11, 0x4a3b2c);
  for (const s of [-1, 1]) box('metal', P.TRACK_X + s * 0.45 - 0.04, P.TRACK_X + s * 0.45 + 0.04, GY + 0.26, GY + 0.4, P.z0 + 1.2, P.z1 - 1.2, 0x8a8d90);
  for (const z of [P.z0 + 1.6, P.z1 - 1.6]) {
    box('metal', P.TRACK_X - 1.1, P.TRACK_X + 1.1, GY + 0.4, GY + 1.5, z - 0.25, z + 0.25, 0xb8312a);
    box('matte', P.TRACK_X - 2.2, P.TRACK_X + 2.2, GY + 0.16, GY + 5.2, z < 30 ? P.z0 + 0.8 : P.z1 - 0.86, z < 30 ? P.z0 + 0.86 : P.z1 - 0.8, 0x0b0c0e);   // the dark of the tunnel
  }

  // ---- outside walls ----
  stoneWall(B, [P.x0, P.z0 + 0.4], [-95.4, P.z0 + 0.4], FY, 9.5, Math.PI, { win: [6, 18, 25.5, 33], inside: true });
  stoneWall(B, [P.x0, P.z1 - 0.4], [-95.4, P.z1 - 0.4], FY, 9.5, 0, { win: [6, 18, 25.5, 33], inside: true });
  stoneWall(B, [P.x0 + 0.4, P.z0], [P.x0 + 0.4, P.z1], FY, 9.5, -Math.PI / 2, { win: [5.5, 13.3, 21.1, 28.9, 36.7, 44.5] });
  box('matte', P.x0, -94.6, GY - 0.3, FY, P.z0 - 0.15, P.z0, shade(stone, 0.8)); box('matte', P.x0, -94.6, GY - 0.3, FY, P.z1, P.z1 + 0.15, shade(stone, 0.8));
  box('matte', P.x0 - 0.15, P.x0, GY - 0.3, FY, P.z0, P.z1, shade(stone, 0.8));

  // ---- the 8 Av front: colonnade, entablature, attic, end pavilions ----
  for (const z of PENN_COLS) column(B, P.xCol, z, FY, 9.2, 0.6, stone);
  box('matte', -95.4, -90.3, FY + 9.2, FY + 11.4, P.z0, P.z1, stone);                                // entablature (and the portico's ceiling)
  box('matte', -90.3, -90.2, FY + 9.9, FY + 9.98, 14, 56, shade(stone, 0.8));
  box('matte', -95.4, -89.75, FY + 11.4, FY + 11.95, P.z0 - 0.3, P.z1 + 0.3, shade(stone, 1.04));     // cornice
  for (let z = P.z0; z < P.z1; z += 0.8) box('matte', -90.3, -90.0, FY + 11.05, FY + 11.4, z, z + 0.42, stone);
  box('matte', -95.4, -90.7, FY + 11.95, FY + 13.6, P.z0, P.z1, stone);                              // attic
  box('matte', -95.5, -90.55, FY + 13.6, FY + 13.8, P.z0 - 0.1, P.z1 + 0.1, shade(stone, 0.9));
  for (const [z0, z1] of [[10, 14], [56, 60]]) {
    box('matte', -95.4, -89.6, FY, FY + 9.2, z0, z1, stone);
    box('matte', -89.6, -89.45, FY, FY + 1.1, z0, z1, shade(stone, 0.8));
    archWindow(B, -89.6, (z0 + z1) / 2, FY + 2.4, 1.9, 4.2, Math.PI / 2, { stone: shade(stone, 0.95), bars: 1 });
  }
  // the wall behind the columns, with its five doorways
  let zPrev = 14;
  for (const zd of [...PENN_DOORS, 99]) { box('matte', -95.4, -94.6, FY, FY + 9.2, zPrev, zd === 99 ? 56 : zd - 1.6, stone); zPrev = zd + 1.6; }
  for (const zd of PENN_DOORS) {
    box('matte', -95.4, -94.6, FY + 5, FY + 9.2, zd - 1.6, zd + 1.6, stone);
    for (const s of [-1, 1]) box('metal', -95.45, -94.55, FY, FY + 5, zd + s * 1.6 - 0.09, zd + s * 1.6 + 0.09, BRONZE);
    box('metal', -95.45, -94.55, FY + 4.86, FY + 5.04, zd - 1.6, zd + 1.6, BRONZE);
    archWindow(B, -94.6, zd, FY + 5.7, 2.4, 1.2, Math.PI / 2, { stone: shade(stone, 0.95), bars: 1 });
    archWindow(B, -95.4, zd, FY + 5.7, 2.4, 1.2, -Math.PI / 2, { stone: shade(stone, 0.95), bars: 1, kind: 'glass', pane: 0xcfe0ea });
    ball('glow', -93.2, FY + 8.3, zd, 0.34, 0xf6ecd2); cyl('metal', -93.2, zd, FY + 8.6, FY + 9.2, 0.03, BRONZE);   // a lantern in each bay of the portico
    addLamp(wx(-93), FY + 8, wz(zd), { color: 0xffd9a0, radius: 7, floor: FY });
  }
  plate(root, carved('PENNSYLVANIA  STATION', 2048, 96), -90.28, FY + 10.48, 35, Math.PI / 2, 30, 0.95);
  plate(root, carved('MOYNIHAN TRAIN HALL', 1024, 64, { spacing: 6 }), -94.57, FY + 5.33, 35, Math.PI / 2, 9, 0.44);

  // ---- between the hall and the platform: piers and a beam ----
  for (const z of PENN_PIERS) { box('matte', P.xDiv - 0.6, P.xDiv + 0.6, FY, YS - 1.2, z - 0.6, z + 0.6, stone); box('matte', P.xDiv - 0.7, P.xDiv + 0.7, FY, FY + 0.9, z - 0.7, z + 0.7, shade(stone, 0.82)); box('matte', P.xDiv - 0.72, P.xDiv + 0.72, YS - 1.5, YS - 1.2, z - 0.72, z + 0.72, shade(stone, 1.03)); }
  box('matte', P.xDiv - 0.6, P.xDiv + 0.6, YS - 1.2, YS, P.z0, P.z1, stone);
  // the platform's roof: a slab on steel beams, lights under it
  box('matte', P.x0, P.xDiv, YS - 0.25, YS, P.z0, P.z1, 0x74777a);
  for (const z of PENN_PIERS) box('metal', P.x0 + 0.8, P.xDiv, YS - 0.75, YS - 0.25, z - 0.14, z + 0.14, STEEL);
  for (const x of [-125, -131]) box('glow', x - 0.12, x + 0.12, YS - 0.84, YS - 0.76, P.z0 + 3, P.z1 - 3, 0xf4f0e2);
  for (const z of [20, 35, 50]) addLamp(wx(-124.5), YS - 1, wz(z), { color: 0xfff0d0, radius: 9, floor: FY });
  // the yellow step boxes at the car doors
  for (const z of [19.5, 30, 41]) box('matte', P.xPit1 - 0.05, P.xPit1 + 0.5, FY, FY + 0.22, z - 0.3, z + 0.3, 0xf2c21a);

  // ---- the glass vault on steel ----
  const cxv = (P.xDiv + -95.4) / 2, av = (-95.4 - P.xDiv) / 2, N = 14;
  const arc = (i, dr = 0) => { const t = Math.PI * i / N; return [cxv - (av + dr) * Math.cos(t), YS + (RISE + dr) * Math.sin(t)]; };
  const seg = (batch, kind, i, dr, h, z0, z1, color) => {
    const a = arc(i, dr), b = arc(i + 1, dr), dx = b[0] - a[0], dy = b[1] - a[1];
    batch.box(kind, Math.hypot(dx, dy) + 0.04, h, z1 - z0, wx((a[0] + b[0]) / 2), (a[1] + b[1]) / 2, wz((z0 + z1) / 2), { rz: Math.atan2(dy, dx), color });
  };
  for (let i = 0; i < N; i++) seg(GB, 'glass', i, 0, 0.05, P.z0, P.z1, 0xcfe4ee);
  for (let k = 0; k <= 10; k++) { const z = P.z0 + 0.2 + k * 4.96; for (let i = 0; i < N; i++) seg(B, 'metal', i, -0.14, 0.28, z - 0.1, z + 0.1, STEEL); }
  for (let i = 1; i < N; i++) { const a = arc(i, -0.05); B.box('metal', 0.14, 0.14, P.z1 - P.z0, wx(a[0]), a[1], wz(35), { color: STEEL }); }
  for (const z of [P.z0 + 0.1, P.z1 - 0.1]) {                                                         // the glass ends under the vault
    GB.geo('glass', HALF, wx(cxv), YS, wz(z), { sx: av, sy: RISE, sz: 0.06, color: 0xcfe4ee });
    for (let i = 2; i < N - 1; i += 2) { const a = arc(i); B.box('metal', 0.14, a[1] - YS, 0.14, wx(a[0]), (a[1] + YS) / 2, wz(z), { color: STEEL }); }
    B.box('metal', av * 2, 0.16, 0.16, wx(cxv), YS + RISE * 0.45, wz(z), { color: STEEL });
  }
  for (const zt of [22.5, 35, 47.5]) {                                                                // the three great trusses
    box('metal', P.xDiv, -95.4, YS + 0.05, YS + 0.6, zt - 0.22, zt + 0.22, STEEL);
    for (let i = 0; i < N; i++) seg(B, 'metal', i, -0.42, 0.5, zt - 0.22, zt + 0.22, STEEL);
    for (let i = 1; i < N; i++) {
      const a = arc(i, -0.6);
      B.box('metal', 0.24, a[1] - YS - 0.6, 0.3, wx(a[0]), (a[1] + YS + 0.6) / 2, wz(zt), { color: STEEL });
      const b = arc(i < N / 2 ? i + 1 : i - 1, -0.6), dx = b[0] - a[0], dy = b[1] - (YS + 0.6);
      if (i !== N / 2) B.box('metal', Math.hypot(dx, dy), 0.18, 0.2, wx(a[0] + dx / 2), YS + 0.6 + dy / 2, wz(zt), { rz: Math.atan2(dy, dx), color: STEEL });
    }
    for (const x of [-117, -112.8, -108.7, -104.6, -100.4]) if (zt !== 35 || x !== -108.7) { ball('glow', x, YS - 0.35, zt, 0.26, 0xf6ecd2); cyl('metal', x, zt, YS - 0.1, YS + 0.05, 0.03, STEEL); }
    for (const x of [-116, -101]) addLamp(wx(x), YS - 1, wz(zt), { color: 0xffe6bf, radius: 10, floor: FY });
  }

  // ---- in the hall: clock, departures board, benches, lamp standards ----
  cyl('metal', -108.7, 35, YS - 1.7, YS + 0.05, 0.05, 0x1c1d1f);
  box('metal', -109.0, -108.4, YS - 3.6, YS - 1.7, 34.05, 35.95, 0x1c1d1f);
  const face = clockFace(false);
  plate(root, face, -108.38, YS - 2.65, 35, Math.PI / 2, 1.76, 1.76, true); plate(root, face, -109.02, YS - 2.65, 35, -Math.PI / 2, 1.76, 1.76, true);
  box('metal', P.xDiv + 0.62, P.xDiv + 0.9, YS - 3.7, YS - 1.4, 28.9, 41.1, 0x15171a);
  plate(root, departuresBoard(), P.xDiv + 0.92, YS - 2.55, 35, Math.PI / 2, 11.8, 2.1, true);
  for (const [x, z] of PENN_BENCHES) {                                                                // back-to-back oak benches
    bench(B, x + 0.27, z, FY, Math.PI / 2, 4.1); bench(B, x - 0.27, z, FY, -Math.PI / 2, 4.1);
  }
  for (const [x, z] of [[-98.2, 15.5], [-98.2, 54.5], [-119.4, 15.5], [-119.4, 54.5]]) globeLamp(B, x, z, FY, 3.4, BRONZE);
  // ticket windows along the north wall, an information desk by the doors
  box('matte', -116, -101, FY, FY + 1.1, P.z0 + 0.8, P.z0 + 1.6, 0x5a4632); box('matte', -116.1, -100.9, FY + 1.1, FY + 1.16, P.z0 + 0.8, P.z0 + 1.75, 0x2b2d30);
  for (let x = -115; x < -101.5; x += 2.8) { box('glass', x, x + 2.2, FY + 1.16, FY + 2.3, P.z0 + 0.95, P.z0 + 1.0, 0xbfd3de); box('metal', x - 0.3, x - 0.24, FY + 1.16, FY + 2.6, P.z0 + 0.9, P.z0 + 1.05, BRONZE); }
  box('metal', -116, -101, FY + 2.6, FY + 3.1, P.z0 + 0.82, P.z0 + 1.0, 0x16345e);
  plate(root, carved('TICKETS  ·  AMTRAK', 1024, 64, { bg: '#16345e', fg: '#ffffff', font: 'Helvetica, Arial, sans-serif', spacing: 4 }), -108.5, FY + 2.85, P.z0 + 1.02, 0, 9, 0.42, true);
  cyl('matte', -100.5, 24, FY, FY + 1.1, 1.3, 0x5a4632); cyl('matte', -100.5, 24, FY + 1.1, FY + 1.16, 1.4, 0x2b2d30);
  addBlocker(wx(-100.5), wz(24), 0, 1.3, 1.3, FY + 1.2); addBlocker(wx(-108.5), wz(P.z0 + 1.2), 0, 7.6, 0.5, FY + 3);

  const g = B.build(); g.name = 'ny-penn'; root.add(g);
  const gg = GB.build(); gg.name = 'ny-penn-glass';
  const skyGlass = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false });
  gg.traverse((m) => { if (m.isMesh) { m.material = skyGlass; m.castShadow = false; m.renderOrder = 2; } });
  root.add(gg);

  // ---- the train at the platform ----
  try {
    const cars = [buildNyAmtrakCar({ obs: true }), buildNyAmtrakCar({}), buildNyAcelaLoco()];
    let z = 14.2;
    for (const c of cars) {
      const len = c.length || 13.2;
      if (z + len > 57.2) break;
      c.group.position.set(wx(P.TRACK_X), GY + 0.4, wz(z + len / 2));
      c.group.name = 'ny-penn-train';
      root.add(c.group);
      z += len + 0.5;
    }
  } catch (e) { console.warn('Penn Station train', e.message); }
}

// =============================================================================================
// GRAND CENTRAL TERMINAL
// =============================================================================================
function drawGrandCentral(root) {
  const B = new CityBatch();
  const { box, cyl, ball } = tools(B);
  const st = LIMESTONE, y0 = G.y0, W = -Math.PI / 2;
  // ---- the body: north, south and east walls, the wings' west walls, the roof ----
  stoneWall(B, [G.x0, G.z0 + 0.4], [G.x1, G.z0 + 0.4], y0, G.h, Math.PI, { color: st, win: [6, 15.5, 27.5, 37], wh: 8, wy: 3.2 });
  stoneWall(B, [G.x0, G.z1 - 0.4], [G.x1, G.z1 - 0.4], y0, G.h, 0, { color: st, win: [6, 15.5, 27.5, 37], wh: 8, wy: 3.2 });
  stoneWall(B, [G.x1 - 0.4, G.z0], [G.x1 - 0.4, G.z1], y0, G.h, Math.PI / 2, { color: st, win: [6.5, 16.25, 26, 35.75, 45.5], wh: 8, wy: 3.2 });
  stoneWall(B, [G.x0 + 0.4, G.z0], [G.x0 + 0.4, G.pz0], y0, G.h, W, { color: st, win: [4.5], wh: 8, wy: 3.2 });
  stoneWall(B, [G.x0 + 0.4, G.pz1], [G.x0 + 0.4, G.z1], y0, G.h, W, { color: st, win: [4.5], wh: 8, wy: 3.2 });
  box('matte', G.x0 + 0.4, G.x1 - 0.4, y0 + G.h - 0.3, y0 + G.h, G.z0 + 0.4, G.z1 - 0.4, 0x5a5d60);
  for (const [x, z] of [[100, 26], [126, 28], [124, 69], [101, 70]]) { box('metal', x - 1.6, x + 1.6, y0 + G.h, y0 + G.h + 1.5, z - 1.2, z + 1.2, 0x8b9094); cyl('metal', x, z, y0 + G.h + 1.5, y0 + G.h + 1.8, 0.8, 0x70757a); }

  // ---- the middle pavilion on 5 Av ----
  const yB = y0 + 5.5, yC = y0 + 19.5, yE = y0 + 22, yA = y0 + 24.6;      // base top, column top, entablature top, attic top
  box('matte', 90, 96, y0, yA, G.pz0, G.pz1, st);                         // the pavilion's mass
  box('matte', 96, 124, y0 + G.h, yA, G.pz0, G.pz1, shade(st, 0.97));     // the high hall behind it
  box('matte', 88.4, 90, y0, yB, G.pz0 - 0.4, G.pz1 + 0.4, shade(st, 0.94));                          // the base the columns stand on
  box('matte', 88.25, 90, yB - 0.4, yB, G.pz0 - 0.55, G.pz1 + 0.55, st);
  for (let y = y0 + 0.9; y < yB - 0.5; y += 0.9) box('matte', 88.37, 88.4, y, y + 0.07, G.pz0 - 0.4, G.pz1 + 0.4, shade(st, 0.62));   // the joints of the big stones
  box('matte', 88.3, 88.4, y0, y0 + 0.9, G.pz0 - 0.5, G.pz1 + 0.5, shade(st, 0.72));
  for (const zc of [34.5, 43.5, 52.5, 61.5]) for (const s of [-0.85, 0.85]) column(B, 89.2, zc + s, yB, yC - yB, 0.55, st);
  for (const zw of G.WIN) {
    archWindow(B, 90, zw, y0 + 6.3, 5.6, 9.2, W, { stone: shade(st, 0.95), bars: 4 });
    // the doorway under it: bronze doors, a marquee, two lanterns
    box('matte', 88.3, 88.42, y0, y0 + 4.2, zw - 2.2, zw + 2.2, shade(st, 1.02));
    box('pane', 88.24, 88.3, y0 + 0.1, y0 + 3.5, zw - 1.7, zw + 1.7, 0x2a2f33);
    for (const dz of [-1.7, -0.57, 0.57, 1.7]) box('metal', 88.2, 88.3, y0 + 0.1, y0 + 3.5, zw + dz - 0.06, zw + dz + 0.06, BRONZE);
    box('metal', 88.2, 88.3, y0 + 2.5, y0 + 2.62, zw - 1.7, zw + 1.7, BRONZE);
    box('metal', 86.9, 88.4, y0 + 3.7, y0 + 3.95, zw - 2.4, zw + 2.4, 0x23262a);
    box('glow', 87.0, 88.3, y0 + 3.66, y0 + 3.7, zw - 2.3, zw + 2.3, 0xf3ead2);
    for (const s of [-1, 1]) { ball('glow', 88.05, y0 + 3.0, zw + s * 2.75, 0.24, 0xf6ecd2); box('metal', 88.1, 88.4, y0 + 3.3, y0 + 3.36, zw + s * 2.75 - 0.03, zw + s * 2.75 + 0.03, BRONZE); }
    addLamp(wx(87), y0 + 3.5, wz(zw), { color: 0xffe0b0, radius: 8, floor: y0 });
  }
  box('matte', 88.5, 96, yC, yE, G.pz0 - 0.3, G.pz1 + 0.3, st);                                        // entablature
  box('matte', 88.46, 88.5, yC + 0.75, yC + 0.83, G.pz0 - 0.3, G.pz1 + 0.3, shade(st, 0.78));
  for (let z = G.pz0 - 0.2; z < G.pz1 + 0.2; z += 0.9) box('matte', 88.15, 88.5, yE - 0.4, yE, z, z + 0.48, st);
  box('matte', 87.8, 96, yE, yE + 0.6, G.pz0 - 0.7, G.pz1 + 0.7, shade(st, 1.04));                     // cornice
  box('matte', 89.4, 96, yE + 0.6, yA, G.pz0, G.pz1, st);                                              // attic
  box('matte', 89.3, 96.1, yA, yA + 0.2, G.pz0 - 0.1, G.pz1 + 0.1, shade(st, 0.9));
  plate(root, carved('GRAND  CENTRAL  TERMINAL', 2048, 96, { bg: '#dcd2be' }), 88.48, yC + 1.6, 48, W, 26, 1.2);
  // the copper roof
  B.geo('matte', taper(0.62, 4), wx(109), yA, wz(48), { sx: 28 / Math.SQRT2, sy: 5, sz: 33 / Math.SQRT2, color: COPPER });
  box('matte', 100.2, 117.8, yA + 5, yA + 5.3, 37.6, 58.4, shade(COPPER, 0.9));

  // ---- the clock and the sculpture group over the middle window ----
  const zc = 48, yK = yE + 0.6;                                                                       // standing on the cornice
  box('matte', 88.6, 90.2, yK, yK + 5.6, zc - 3.6, zc + 3.6, st);
  for (const s of [-1, 1]) {                                                                          // the broken pediment
    B.box('matte', 1.5, 0.7, 4.6, wx(89.3), yK + 4.6, wz(zc + s * 5.5), { rx: s * 0.42, color: st });
    box('matte', 88.6, 90.2, yK, yK + 3.4, zc + s * 3.6, zc + s * 7.4, st);
    // a seated figure each side (Hercules, Minerva): legs along the pediment, body leaning in
    limb(B, 'matte', [wx(88.9), yK + 3.9, wz(zc + s * 6.2)], [wx(88.9), yK + 4.9, wz(zc + s * 4.4)], 0.5, 0.42, st);
    limb(B, 'matte', [wx(88.9), yK + 4.8, wz(zc + s * 4.5)], [wx(88.9), yK + 6.9, wz(zc + s * 3.7)], 0.62, 0.5, st);
    ball('matte', 88.9, yK + 7.35, zc + s * 3.6, 0.42, st, 1.1);
    limb(B, 'matte', [wx(88.9), yK + 6.5, wz(zc + s * 3.9)], [wx(88.7), yK + 5.4, wz(zc + s * 5.0)], 0.2, 0.17, st);
  }
  B.geo('matte', CYL, wx(88.6), yK + 3.0, wz(zc), { rz: Math.PI / 2, sx: 2.5, sy: 0.3, sz: 2.5, color: shade(st, 1.03) });   // the clock's stone ring
  const clock = new THREE.Mesh(new THREE.CircleGeometry(2.05, 40), new THREE.MeshBasicMaterial({ map: clockFace(true, '#f6f1df'), toneMapped: false }));
  clock.position.set(wx(88.28), yK + 3.0, wz(zc)); clock.rotation.y = W; clock.name = 'ny-gct-clock'; root.add(clock);
  // Mercury on top: legs, body, head with the winged hat, one arm up, the cloak, an eagle at his feet
  const yM = yK + 5.6, mx = wx(89.3), mz = wz(zc);
  box('matte', 88.7, 90, yM, yM + 0.5, zc - 1.6, zc + 1.6, st);
  limb(B, 'matte', [mx, yM + 0.5, mz - 0.3], [mx, yM + 2.5, mz - 0.18], 0.27, 0.33, st); limb(B, 'matte', [mx - 0.2, yM + 0.5, mz + 0.55], [mx, yM + 2.5, mz + 0.2], 0.27, 0.33, st);
  limb(B, 'matte', [mx, yM + 2.4, mz], [mx, yM + 4.1, mz], 0.5, 0.62, st);
  ball('matte', 89.3, yM + 4.75, zc, 0.36, st, 1.12);
  B.geo('matte', taper(0.55), mx, yM + 4.95, mz, { sx: 0.42, sy: 0.3, sz: 0.42, color: st });
  for (const s of [-1, 1]) B.box('matte', 0.08, 0.34, 0.6, mx, yM + 5.2, mz + s * 0.5, { rx: -s * 0.6, color: st });
  limb(B, 'matte', [mx, yM + 4.0, mz - 0.6], [mx - 0.3, yM + 5.9, mz - 1.3], 0.19, 0.15, st);            // the raised arm
  limb(B, 'matte', [mx, yM + 4.0, mz + 0.6], [mx - 0.2, yM + 2.9, mz + 1.1], 0.19, 0.15, st);
  limb(B, 'matte', [mx - 0.25, yM + 2.6, mz + 1.15], [mx - 0.25, yM + 4.6, mz + 1.15], 0.05, 0.05, st);  // his staff
  B.box('matte', 0.2, 2.6, 1.5, mx + 0.45, yM + 2.9, mz, { rz: -0.12, color: shade(st, 0.97) });          // the cloak behind him
  ball('matte', 88.95, yM + 1.0, zc - 1.25, 0.42, st, 1.2);
  for (const s of [-1, 1]) B.box('matte', 0.12, 0.7, 1.1, wx(88.95), yM + 1.4, wz(zc - 1.25 + s * 0.75), { rx: s * 0.9, color: st });   // the eagle's wings

  // flags over the doors
  for (const zf of [43.5, 52.5]) {
    limb(B, 'metal', [wx(88.4), yB + 0.6, wz(zf)], [wx(85.6), yB + 3.0, wz(zf)], 0.06, 0.04, 0xd8d8d8);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.3), new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.9 }));
    fl.position.set(wx(86.3), yB + 1.5, wz(zf)); fl.rotation.set(0, Math.PI / 2, 0.15); fl.name = 'ny-flag'; root.add(fl);
  }
  const g = B.build(); g.name = 'ny-grand-central'; root.add(g);
}

// =============================================================================================
// THE HARBOUR: promenade, cruise terminal, pier
// =============================================================================================
function drawHarbour(root) {
  const B = new CityBatch();
  const { box, cyl, ball } = tools(B);
  const y0 = WALK_Y, RAIL = 0x2b3238;
  // ---- the rail along the water, with gaps for the gangway and the pier ----
  const gaps = [[-45, -35], [PIER_Z - 3, PIER_Z + 3]];
  const runs = [[-223, -45], [-35, PIER_Z - 3], [PIER_Z + 3, 163]];
  for (const [a, b] of runs) {
    for (const y of [0.55, 1.05]) box('metal', 181.42, 181.5, y0 + y - 0.03, y0 + y + 0.03, a, b, RAIL);
    for (let z = a; z <= b + 0.01; z += (b - a) / Math.round((b - a) / 2.4)) box('metal', 181.4, 181.52, y0, y0 + 1.08, z - 0.05, z + 0.05, RAIL);
  }
  // ---- lamps, benches, planters ----
  for (let z = -210; z <= 160; z += 26) if (!gaps.some(([a, b]) => z > a - 2 && z < b + 2)) globeLamp(B, 180.4, z, y0, 4);
  for (let z = -197; z <= 150; z += 26) if (!(z > TERM.z0 - 3 && z < TERM.z1 + 22) && !gaps.some(([a, b]) => z > a - 3 && z < b + 3)) { bench(B, 179.6, z, y0, Math.PI / 2); addBlocker(wx(179.6), wz(z), 0, 0.35, 1.25, y0 + 0.9, GY - 0.5); }
  for (let z = -184; z <= 150; z += 13) if (!(z > TERM.z0 - 4 && z < TERM.z1 + 6) && !(z > -168 && z < -148)) {      // (not where a building stands on the promenade)
    box('matte', 167.2, 168.8, y0, y0 + 0.5, z - 0.8, z + 0.8, 0x8f8a80); box('lawn', 167.35, 168.65, y0 + 0.5, y0 + 0.54, z - 0.65, z + 0.65, 0x3f7a35);
    addBlocker(wx(168), wz(z), 0, 0.8, 0.8, y0 + 0.6, GY - 0.5);
  }
  // mooring bollards by the berth
  for (const z of [-70, -52, -30, -12]) { cyl('metal', 180.6, z, y0, y0 + 0.5, 0.2, 0x1c1e21); cyl('metal', 180.6, z, y0 + 0.5, y0 + 0.62, 0.3, 0x1c1e21); }

  // ---- Manhattan Cruise Terminal: a steel and glass shed ----
  const T = TERM, h = T.h, white = 0xe9ebec, navy = 0x16345e;
  box('matte', T.x0, T.x1, y0, y0 + 0.9, T.z0, T.z1, 0x5d6268);                                        // plinth wall
  box('glass', T.x0 + 0.1, T.x1 - 0.1, y0 + 0.9, y0 + h - 1.5, T.z0 + 0.1, T.z1 - 0.1, 0x8fb0c4);      // the glass
  box('matte', T.x0 - 0.05, T.x1 + 0.05, y0 + h - 1.5, y0 + h, T.z0 - 0.05, T.z1 + 0.05, white);       // fascia
  box('matte', T.x0 - 0.07, T.x1 + 0.07, y0 + h - 1.5, y0 + h - 1.3, T.z0 - 0.07, T.z1 + 0.07, navy);
  box('matte', T.x0 - 0.7, T.x1 + 0.7, y0 + h, y0 + h + 0.18, T.z0 - 0.7, T.z1 + 0.7, 0xc9cdd0);       // roof, overhanging
  for (let z = T.z0; z <= T.z1 + 0.01; z += 5) for (const x of [T.x0, T.x1]) box('matte', x - 0.16, x + 0.16, y0, y0 + h - 1.5, z - 0.16, z + 0.16, white);
  for (let z = T.z0 + 1.25; z < T.z1; z += 1.25) for (const x of [T.x0 + 0.08, T.x1 - 0.08]) box('metal', x - 0.03, x + 0.03, y0 + 0.9, y0 + h - 1.5, z - 0.03, z + 0.03, 0x4c545b);
  for (const x of [169.1, 171.75, 174.4]) for (const z of [T.z0 + 0.08, T.z1 - 0.08]) box('metal', x - 0.04, x + 0.04, y0 + 0.9, y0 + h - 1.5, z - 0.03, z + 0.03, 0x4c545b);
  for (const [x, z] of [[170, -72], [173.5, -60]]) box('metal', x - 1.2, x + 1.2, y0 + h + 0.18, y0 + h + 1.1, z - 0.9, z + 0.9, 0x9a9fa3);
  // the way in, at the south end: doors under a canopy
  box('pane', 169.6, 173.9, y0 + 0.05, y0 + 2.7, T.z1 - 0.02, T.z1 + 0.06, 0x2b3940);
  for (const x of [169.6, 171.75, 173.9]) box('metal', x - 0.05, x + 0.05, y0, y0 + 2.75, T.z1 + 0.02, T.z1 + 0.1, 0xc9cdd0);
  box('matte', 168.6, 174.9, y0 + 2.9, y0 + 3.15, T.z1, T.z1 + 3.2, white);
  box('glow', 168.9, 174.6, y0 + 2.86, y0 + 2.9, T.z1 + 0.3, T.z1 + 2.9, 0xf3ead2);
  for (const x of [168.9, 174.6]) cyl('metal', x, T.z1 + 2.9, y0, y0 + 2.9, 0.07, 0xc9cdd0);
  addLamp(wx(171.75), y0 + 2.8, wz(T.z1 + 1.8), { color: 0xfff0d0, radius: 8, floor: y0 });
  const sign = carved('MANHATTAN CRUISE TERMINAL', 1024, 64, { bg: '#e9ebec', fg: '#16345e', font: 'Helvetica, Arial, sans-serif', spacing: 5 });
  plate(root, sign, T.x0 - 0.07, y0 + h - 0.62, -65, -Math.PI / 2, 15, 0.9); plate(root, sign, T.x1 + 0.07, y0 + h - 0.62, -65, Math.PI / 2, 15, 0.9);
  plate(root, carved('PIER 88  ·  DISNEY CRUISE LINE', 1024, 64, { bg: '#16345e', fg: '#ffffff', font: 'Helvetica, Arial, sans-serif', spacing: 3 }), 171.75, y0 + 3.6, T.z1 + 0.08, 0, 7.4, 0.5, true);
  // luggage trolleys and a row of flagpoles
  for (const [x, z] of [[176.2, -47.5], [176.2, -45.3]]) { box('metal', x - 0.5, x + 0.5, y0 + 0.2, y0 + 0.28, z - 0.9, z + 0.9, 0x8d9296); box('matte', x - 0.4, x + 0.4, y0 + 0.28, y0 + 0.9, z - 0.7, z + 0.2, 0x6b3f2a); box('matte', x - 0.35, x + 0.35, y0 + 0.28, y0 + 0.7, z + 0.25, z + 0.8, 0x24487a); for (const s of [-1, 1]) box('metal', x - 0.5, x + 0.5, y0 + 0.28, y0 + 1.1, z + s * 0.9 - 0.02, z + s * 0.9 + 0.02, 0x8d9296); }
  for (const z of [-84, -88, -92]) cyl('metal', 172, z, y0, y0 + 8, 0.06, 0xd8d8d8);
  const flag = flagTexture();
  for (const z of [-84, -88, -92]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0), new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide, roughness: 0.9 })); fl.position.set(wx(173), y0 + 7.45, wz(z)); fl.name = 'ny-flag'; root.add(fl); }

  // ---- the pier to Liberty Island ----
  const yD = GY + 0.12, timber = 0x8b6c48;
  box('matte', QUAY_X - 0.4, PIER_X1 + 0.5, yD - 0.3, yD, PIER_Z - 2.5, PIER_Z + 2.5, timber);
  for (let x = QUAY_X + 1.2; x < PIER_X1; x += 1.2) box('matte', x - 0.02, x + 0.02, yD, yD + 0.004, PIER_Z - 2.5, PIER_Z + 2.5, shade(timber, 0.6));   // the gaps between planks
  for (let x = QUAY_X + 3; x < PIER_X1; x += 6.3) for (const s of [-1, 1]) cyl('matte', x, PIER_Z + s * 2.2, SEA_BED - 0.2, yD + (Math.round(x) % 2 ? 0.45 : -0.05), 0.27, 0x5b452e);
  for (const s of [-1, 1]) {
    for (const y of [0.5, 1.0]) box('matte', QUAY_X, PIER_X1, yD + y - 0.05, yD + y + 0.05, PIER_Z + s * 2.38 - 0.05, PIER_Z + s * 2.38 + 0.05, 0x6f553a);
    for (let x = QUAY_X + 0.3; x <= PIER_X1; x += 2.4) box('matte', x - 0.07, x + 0.07, yD, yD + 1.06, PIER_Z + s * 2.38 - 0.07, PIER_Z + s * 2.38 + 0.07, 0x6f553a);
  }
  for (let x = QUAY_X + 10; x < PIER_X1; x += 19) globeLamp(B, x, PIER_Z - 2.05, yD, 3.2);
  const g = B.build(); g.name = 'ny-harbour'; root.add(g);
}

// =============================================================================================
// LIBERTY ISLAND and the statue
// =============================================================================================
function robeGeometry() {
  // the robe, turned on a lathe and then creased into folds that fade out towards the shoulders
  const prof = [[4.4, 0], [4.3, 1.5], [3.95, 6], [3.45, 12], [3.05, 17], [3.15, 20], [3.3, 23], [3.0, 25.4], [2.0, 27.2], [1.05, 28.2]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 44);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const k = 1 + 0.075 * Math.sin(a * 11 + y * 0.22) * Math.max(0, 1 - y / 26) + 0.03 * Math.sin(a * 5 - y * 0.5);
    p.setXYZ(i, x * k, y, z * k * 0.8);
  }
  g.computeVertexNormals();
  return g;
}
function drawLiberty(root) {
  const B = new CityBatch();
  const { box, cyl } = tools(B);
  const I = ISLE, y0 = GY + 0.1, stone = 0xb9b3a6;
  // ---- the island: a granite sea wall, lawn, a paved walk round the fort ----
  cyl('matte', I.x, I.z, SEA_BED - 0.2, y0 - 0.02, I.r, 0x9b968c, taper(1, 40));
  cyl('matte', I.x, I.z, y0 - 0.02, y0 + 0.28, I.r + 0.15, 0xa9a399, taper(0.992, 40));
  cyl('lawn', I.x, I.z, y0 - 0.05, y0, I.r - 0.9, 0x4d8a3a, taper(1, 40));
  cyl('paving', I.x, I.z, y0 - 0.04, y0 + 0.012, 30, 0xbdb6a8, taper(1, 40));
  box('paving', I.x - I.r + 0.4, I.x - 29, y0 - 0.04, y0 + 0.012, PIER_Z - 3.5, PIER_Z + 3.5, 0xbdb6a8);
  for (let i = 0; i < 10; i++) { const a = 0.5 + i * Math.PI * 2 / 10; if (Math.abs(Math.sin(a)) > 0.25 || Math.cos(a) > 0) globeLamp(B, I.x + Math.cos(a) * 31.5, I.z + Math.sin(a) * 31.5, y0, 3.4); }
  for (let i = 0; i < 8; i++) { const a = 0.2 + i * Math.PI * 2 / 8, bx = I.x + Math.cos(a) * 28, bz = I.z + Math.sin(a) * 28; bench(B, bx, bz, y0, Math.atan2(Math.cos(a), Math.sin(a))); }
  // the flagpole by the landing
  cyl('metal', 255, 54, y0, y0 + 13, 0.1, 0xdcdcdc); B.geo('metal', SPH, wx(255), y0 + 13.1, wz(54), { sx: 0.18, sy: 0.18, sz: 0.18, color: 0xd9b23c });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.8), new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.9 }));
  fl.position.set(wx(255), y0 + 12, wz(55.8)); fl.rotation.y = Math.PI / 2; fl.name = 'ny-flag'; root.add(fl);
  const g = B.build(); g.name = 'ny-liberty-island'; root.add(g);

  // ---- the monument, at real size (metres), then scaled: fort 0–20, pedestal 20–47, the statue above ----
  const M = new CityBatch(), S = new CityBatch();
  const sq = (y, h, w, color, ratio = 1) => M.geo('matte', taper(ratio, 4), 0, y, 0, { sx: w / Math.SQRT2, sy: h, sz: w / Math.SQRT2, color });
  M.geo('matte', starPrism(11, 40, 28), 0, 0, 0, { sy: 9.5, color: stone });                           // Fort Wood: an eleven-pointed star
  M.geo('matte', starPrism(11, 40.5, 28.4), 0, 9.5, 0, { sy: 0.8, color: shade(stone, 1.05) });
  M.geo('matte', starPrism(11, 39.2, 27.4), 0, 10.3, 0, { sy: 1.1, color: shade(stone, 0.94) });
  M.geo('lawn', starPrism(11, 38.4, 26.8), 0, 10.3, 0, { sy: 0.55, color: 0x4d8a3a });
  sq(9.5, 10.5, 36, shade(stone, 0.97), 0.72);                                                         // the foundation
  sq(20, 5, 21, stone);                                                                                // pedestal: base
  sq(25, 0.9, 22.4, shade(stone, 1.05));
  sq(25.9, 15.1, 14.5, shade(stone, 1.02), 0.88);                                                      // the shaft
  sq(41, 1.4, 16.5, shade(stone, 1.06));                                                               // the balcony
  sq(42.4, 4.6, 12, stone);
  for (let k = 0; k < 4; k++) {
    const yaw = k * Math.PI / 2, c = Math.cos(yaw), s = Math.sin(yaw);
    const at = (lx, lz) => [lx * c + lz * s, -lx * s + lz * c];
    let p = at(0, 10.52); M.box('matte', 4.2, 4.0, 0.3, p[0], 22, p[1], { yaw, color: 0x2a2c2e });     // a doorway on each face of the base
    p = at(0, 10.6); M.box('matte', 5.4, 0.7, 0.5, p[0], 24.35, p[1], { yaw, color: shade(stone, 1.05) });
    for (const dx of [-2.6, 0, 2.6]) { p = at(dx, 6.75); M.box('matte', 1.5, 6.2, 0.3, p[0], 35, p[1], { yaw, color: 0x33363a }); }   // the loggia
    for (const dx of [-3.9, -1.3, 1.3, 3.9]) { p = at(dx, 6.95); M.box('matte', 0.75, 6.6, 0.5, p[0], 35, p[1], { yaw, color: shade(stone, 1.03) }); }
    p = at(0, 8.2); M.box('metal', 16.2, 1.0, 0.1, p[0], 42.9, p[1], { yaw, color: 0x4b5157 });        // the balcony rail
  }
  sq(47, 0.8, 9.6, shade(PATINA, 0.8));                                                                // the statue's own base
  // the statue (facing +z here): robe, neck, head and hair, the crown and its seven rays
  const Y = 47.6, pat = PATINA, dk = shade(PATINA, 0.9);
  S.geo('matte', robeGeometry(), 0, Y, 0, { color: pat });
  S.geo('matte', CYL, 0, Y + 27.4, 0, { sx: 1.05, sy: 2.0, sz: 1.05, color: pat });
  S.geo('matte', SPH, 0, Y + 31.0, 0.1, { sx: 2.0, sy: 2.6, sz: 2.25, color: pat });
  S.geo('matte', SPH, 0, Y + 31.3, -1.9, { sx: 1.5, sy: 1.5, sz: 1.3, color: dk });                    // the knot of hair
  S.geo('matte', SPH, 0, Y + 32.0, -0.3, { sx: 2.12, sy: 1.9, sz: 2.2, color: dk });
  S.box('matte', 0.5, 1.0, 0.5, 0, Y + 30.7, 2.25, { color: pat });                                    // nose
  S.box('matte', 2.2, 0.3, 0.3, 0, Y + 31.4, 2.1, { color: dk });                                      // brow
  for (let i = -3; i <= 3; i++) {                                                                      // the diadem and its rays
    const a = i * 0.42, d = [Math.sin(a), Math.cos(a) * 0.94, 0.34 * Math.cos(a)], c0 = [0, Y + 32.2, 0.6];
    limb(S, 'matte', [c0[0] + d[0] * 2.0, c0[1] + d[1] * 2.0, c0[2] + d[2] * 2.0], [c0[0] + d[0] * 5.6, c0[1] + d[1] * 5.6, c0[2] + d[2] * 5.6], 0.36, 0.06, pat, 8);
  }
  for (let i = -5; i <= 5; i++) { const a = i * 0.3; S.box('matte', 0.75, 1.0, 0.3, Math.sin(a) * 2.1, Y + 32.6 + Math.cos(a) * 0.5 - 0.5, 0.6 + Math.cos(a) * 1.75, { yaw: a, color: dk }); }
  // the right arm, raised, and the torch
  const sh = [-2.5, Y + 26.0, 0.1], el = [-3.7, Y + 32.3, 0.5], wr = [-3.9, Y + 38.2, 0.7];
  S.geo('matte', SPH, sh[0], sh[1], sh[2], { sx: 1.5, sy: 1.6, sz: 1.5, color: pat });
  limb(S, 'matte', sh, el, 1.3, 1.0, pat); S.geo('matte', SPH, el[0], el[1], el[2], { sx: 1.0, sy: 1.0, sz: 1.0, color: pat });
  limb(S, 'matte', el, wr, 0.98, 0.72, pat);
  limb(S, 'matte', [-3.3, Y + 31.6, 0.3], [-2.6, Y + 24.0, -0.6], 1.5, 2.3, dk, 10);                    // the sleeve falling from the arm
  S.geo('matte', SPH, wr[0], wr[1] + 0.5, wr[2], { sx: 0.95, sy: 1.0, sz: 0.95, color: pat });
  S.geo('matte', CYL, wr[0], wr[1] - 0.6, wr[2], { sx: 0.42, sy: 3.4, sz: 0.42, color: dk });
  S.geo('matte', taper(1.9), wr[0], wr[1] + 2.5, wr[2], { sx: 0.7, sy: 1.1, sz: 0.7, color: pat });
  S.geo('matte', CYL, wr[0], wr[1] + 3.6, wr[2], { sx: 1.75, sy: 0.25, sz: 1.75, color: dk });         // the torch's balcony
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; S.box('matte', 0.1, 0.9, 0.1, wr[0] + Math.sin(a) * 1.65, wr[1] + 4.3, wr[2] + Math.cos(a) * 1.65, { color: dk }); }
  S.geo('matte', CYL, wr[0], wr[1] + 4.7, wr[2], { sx: 1.72, sy: 0.12, sz: 1.72, color: dk });
  S.geo('matte', taper(1.5), wr[0], wr[1] + 3.85, wr[2], { sx: 0.6, sy: 0.9, sz: 0.6, color: pat });
  // the left arm, holding the tablet against her side
  const sl = [2.5, Y + 26.0, 0.1], e2 = [3.5, Y + 21.3, 0.9], w2 = [2.5, Y + 20.6, 3.0];
  S.geo('matte', SPH, sl[0], sl[1], sl[2], { sx: 1.5, sy: 1.6, sz: 1.5, color: pat });
  limb(S, 'matte', sl, e2, 1.3, 1.05, pat); S.geo('matte', SPH, e2[0], e2[1], e2[2], { sx: 1.05, sy: 1.05, sz: 1.05, color: pat });
  limb(S, 'matte', e2, w2, 1.0, 0.75, pat);
  S.box('matte', 4.0, 7.0, 0.65, 2.7, Y + 23.3, 2.9, { yaw: 0.5, rx: -0.2, color: dk });               // the tablet
  S.geo('matte', SPH, w2[0], w2[1], w2[2] + 0.3, { sx: 0.9, sy: 0.9, sz: 0.9, color: pat });
  limb(S, 'matte', [2.6, Y + 27.0, 0.6], [-2.9, Y + 16.5, 1.6], 1.0, 0.85, dk, 10);                     // the fold of the stola across the body
  limb(S, 'matte', [-2.9, Y + 16.5, 1.6], [-3.3, Y + 4, 1.2], 0.85, 0.6, dk, 10);

  const mon = new THREE.Group(); mon.name = 'ny-liberty';
  mon.add(M.build());
  const sg = S.build();
  const copper = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.12, emissive: 0x2f5246, emissiveIntensity: 0.22 });
  sg.traverse((m) => { if (m.isMesh) m.material = copper; });
  mon.add(sg);
  const torchMat = new THREE.MeshStandardMaterial({ color: 0xf2b632, emissive: 0xffa51e, emissiveIntensity: 1.3, roughness: 0.35, metalness: 0.5 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), torchMat);
  flame.scale.set(1.15, 2.1, 1.15); flame.position.set(wr[0], wr[1] + 6.7, wr[2]); flame.name = 'ny-liberty-flame';
  mon.add(flame);
  mon.position.set(wx(I.x), y0, wz(I.z)); mon.scale.setScalar(LIB_SCALE); mon.rotation.y = -Math.PI / 2;   // she looks back at the city
  root.add(mon);
  return { torchMat, copper };
}

export function drawNyLandmarks(root, plan) {
  const step = (name, fn) => { try { return fn(root); } catch (e) { console.error('New York: ' + name, e); return null; } };
  PANES = new CityBatch();
  step('Penn Station', drawPenn);
  step('Grand Central', drawGrandCentral);
  step('harbour', drawHarbour);
  const lib = step('Statue of Liberty', drawLiberty) || {};
  const paneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.45, emissive: 0xffd9a0, emissiveIntensity: 0 });
  const pg = PANES.build(); pg.name = 'ny-window-panes';
  pg.traverse((m) => { if (m.isMesh) { m.material = paneMat; m.castShadow = false; } });
  root.add(pg); PANES = null;
  // glow: how brightly the city's lamps burn just now (0 by day). Windows light up; the statue is floodlit.
  const night = (glow) => { paneMat.emissiveIntensity = glow * 0.16; if (lib.copper) lib.copper.emissiveIntensity = 0.2 + glow * 0.13; };
  return { torchMat: lib.torchMat || null, night };
}
