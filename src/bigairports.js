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
import { buildTerminal } from './terminal.js';
import { buildControllers } from './controllers.js';
import { buildAlpineTram } from './alpinetram.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';
import { TEAMS } from './cotarace.js';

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

function addTailLogos(group, liv, y, z, w = 2.5, h = 2.1, off = 0.24) {
  for (const s of [-1, 1]) {
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), tailMat(liv));
    logo.position.set(s * off, y, z);
    logo.rotation.y = s * Math.PI / 2;
    group.add(logo);
  }
}

// the seven airliner types (src/gfx/airliner.js): real sizes and shapes, in the game's own airline colours
const AIRLINER_TYPES = JET_TYPES.map((t) => ({
  typeName: t.typeName, cruise: t.cruise,
  make: (liv) => buildJetliner(t.spec, liv, (group, y, z, w, h, off) => addTailLogos(group, liv, y, z, w, h, off)),
}));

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

// hub scale — a third bigger than the fitted fields, still clear of the railway
const BS = 4;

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
const BRIDGE_CAB_X = TERM.AX - 31.5;        // the jet bridge cabs' line (terminal.js)
const TOWER = { x: TERM.AX + 26, z: -TERM.ZL - 34 };
// the grand prix show car in each terminal: Austin has the Scuderia red and white car, Houston the T Racing car
const HUB_TEAMS = {
  hub_austin: { ...TEAMS[0], short: 'Scuderia', number: 16 },
  hub_houston: { ...TEAMS[9], number: 44 },
  hub_sa: { ...TEAMS[5], number: 7 },
  hub_telluride: { ...TEAMS[7], number: 22 },
  hub_aspen: { ...TEAMS[2], number: 3 },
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

  // === Underground levels for all big airports: solid cement floors, activities, moving walkways ===
  // Ensures no falling through, proper walkable cement, lots to do (plane trains, trains, F1, cars), and speed-boost walkways.
  function buildUnderground(hub, gy, yaw) {
    const underY = -10; // relative height for underground floor
    const floorY = gy + underY;
    const [cx, cz] = lw(hub.x, hub.z, yaw, 50, 0); // center under terminal area
    const halfW = 40, halfL = 50; // large underground footprint

    // Solid cement floor visual + walkable so you never fall
    const floorParts = [
      { geo: B(halfW * 2, 0.5, halfL * 2), color: CONCRETE, x: 0, y: underY, z: 0 }, // thick cement
      { geo: B(halfW * 2 + 2, 0.2, halfL * 2 + 2), color: 0x5a5e66, x: 0, y: underY - 0.3, z: 0 }, // base
    ];
    // Ceiling to prevent seeing through or falling from above improperly
    floorParts.push({ geo: B(halfW * 2, 0.4, halfL * 2), color: 0x4a4e56, x: 0, y: underY + 6, z: 0 });

    // Walls
    floorParts.push({ geo: B(halfW * 2, 6, 0.5), color: 0xdfe3ea, x: 0, y: underY + 3, z: halfL });
    floorParts.push({ geo: B(halfW * 2, 6, 0.5), color: 0xdfe3ea, x: 0, y: underY + 3, z: -halfL });
    floorParts.push({ geo: B(0.5, 6, halfL * 2), color: 0xdfe3ea, x: halfW, y: underY + 3, z: 0 });
    floorParts.push({ geo: B(0.5, 6, halfL * 2), color: 0xdfe3ea, x: -halfW, y: underY + 3, z: 0 });

    // Activities: plane train display (model planes on a train)
    for (let i = 0; i < 3; i++) {
      floorParts.push({ geo: B(4, 0.8, 1.5), color: 0x2a5bd7, x: -15 + i * 10, y: underY + 1, z: 15 }); // train cars
      floorParts.push({ geo: B(2.5, 0.6, 2), color: 0xf2c12e, x: -15 + i * 10, y: underY + 1.6, z: 15 }); // plane model on top
    }
    // Train activity: model railroad layout
    floorParts.push({ geo: B(20, 0.3, 12), color: 0x6fc3df, x: 10, y: underY + 0.5, z: -10 }); // layout base
    for (let k = 0; k < 8; k++) {
      floorParts.push({ geo: B(1, 0.4, 0.3), color: 0xc8102e, x: 4 + (k%4)*3, y: underY + 0.8, z: -14 + Math.floor(k/4)*4 });
    }
    // F1 themed: show cars and merch
    const f1cols = [0xb8121c, 0x1f78d1, 0xf2c12e, 0x2e7d46];
    for (let i = 0; i < 4; i++) {
      floorParts.push({ geo: B(3, 0.6, 1.5), color: f1cols[i], x: -20 + i * 8, y: underY + 0.8, z: -20 }); // F1 cars
      floorParts.push({ geo: B(4, 2, 0.3), color: 0xffffff, x: -20 + i * 8, y: underY + 2, z: -22 }); // merch wall
    }
    // Car activities: model cars and a small display
    for (let i = 0; i < 5; i++) {
      floorParts.push({ geo: B(2.2, 0.5, 1), color: [0xc8102e, 0x1f78d1, 0xf2c12e, 0x2a2a30, 0x6fc3df][i], x: 15, y: underY + 0.7, z: -25 + i * 4 });
    }

    // Moving walkways (straight escalators): visual belts with arrows
    const walkways = [];
    for (let i = 0; i < 3; i++) {
      const wz = -30 + i * 20;
      floorParts.push({ geo: B(30, 0.15, 1.8), color: 0x2a2a30, x: 0, y: underY + 0.1, z: wz }); // belt
      floorParts.push({ geo: B(28, 0.05, 0.3), color: 0xf2c12e, x: 0, y: underY + 0.2, z: wz }); // yellow arrow strip
      walkways.push({ x: cx, z: cz + wz, halfW: 15, halfL: 0.9, boost: 0.1 }); // 0.1 mile faster
    }

    const underMesh = staticMesh(floorParts);
    underMesh.position.set(cx, gy, cz);
    underMesh.rotation.y = yaw;
    scene.add(underMesh);

    // Proper walkable cement floor covering the whole underground
    addWalkable(cx, cz, yaw, halfW, halfL, floorY + 0.25);

    // Escalator entrance from ground level (visual + amenity to enter)
    const [ex, ez] = lw(hub.x, hub.z, yaw, 30, 10);
    const escParts = [
      { geo: B(4, 0.3, 6), color: CONCRETE, x: 0, y: 0.15, z: 0 },
      { geo: B(3, 0.2, 4), color: 0x5a5a62, x: 0, y: 0.4, z: -0.5, rx: -0.35 }, // steps
    ];
    const esc = staticMesh(escParts);
    esc.position.set(ex, gy, ez);
    esc.rotation.y = yaw;
    scene.add(esc);
    amenities.push({ x: ex, z: ez, r: 4, kind: 'underground', label: '⬇️ Press E — enter underground level (shops, trains, F1, cars, moving walkways)', airport: hub.name, underY: floorY });

    // Register moving walkways for speed boost (main.js can query window.__tcnm_walkways or similar)
    if (!window.__tcnm_walkways) window.__tcnm_walkways = [];
    for (const w of walkways) {
      window.__tcnm_walkways.push({ ...w, yaw, boost: 0.1 }); // +0.1 mile/h when on it
    }
  }

  // Build underground for every big hub (enhances SA and adds for others)
  for (const hub of hubs) {
    const gy = heightAt(hub.x, hub.z);
    const yaw = hub.yaw;
    buildUnderground(hub, gy, yaw);
  }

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
    parts.push({ geo: B(0.7 * BS, 0.06, 5.5 * BS), color: WHITE, y: 0.27, z: (-285 + k * 9.5) * (BS / 3) });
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
  // ---- control tower: a tall concrete shaft with a glass cab, off the landside end of the terminal ----
  {
    const { x: TX, z: TZ } = TOWER;
    parts.push({ geo: B(9, 6, 9), color: 0xc9c6bf, x: TX, y: 3, z: TZ });                       // base building
    for (const s of [-1, 1]) parts.push({ geo: B(0.08, 1.4, 6), color: 0x2b3440, x: TX + s * 4.52, y: 3.6, z: TZ });
    parts.push({ geo: new THREE.CylinderGeometry(2.0, 2.4, 30, 20), color: 0xd8d4cc, x: TX, y: 21, z: TZ });
    for (let k = 0; k < 6; k++) parts.push({ geo: B(0.5, 1.2, 0.08), color: 0x2b3440, x: TX, y: 10 + k * 4, z: TZ + 2.25 });
    parts.push({ geo: new THREE.CylinderGeometry(4.6, 3.0, 2.2, 8), color: 0xcfccc5, x: TX, y: 37, z: TZ });   // cab floor
    parts.push({ geo: new THREE.CylinderGeometry(4.9, 4.4, 3.4, 8), color: 0x3a5a6e, x: TX, y: 39.8, z: TZ });  // tinted glass cab
    for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4; parts.push({ geo: B(0.14, 3.4, 0.14), color: 0x2b2f36, x: TX + Math.cos(a) * 4.62, y: 39.8, z: TZ + Math.sin(a) * 4.62 }); }
    parts.push({ geo: new THREE.CylinderGeometry(4.2, 5.2, 0.9, 8), color: 0xe8e6e1, x: TX, y: 41.95, z: TZ });  // roof
    parts.push({ geo: C(0.08, 4, 6), color: SILVER, x: TX, y: 44.4, z: TZ });
    parts.push({ geo: new THREE.SphereGeometry(1.1, 14, 10), color: 0xf4f4f4, x: TX + 2, y: 43.2, z: TZ });       // radar dome
  }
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
  const amenities = [];    // shops and services in each terminal
  const terminals = [];    // { term, hub, gy, W }

  hubs.forEach((hub, i) => {
    const gy = heightAt(hub.x, hub.z);
    const yaw = hub.yaw;
    const { FX, AX, SX, BX, ZL } = TERM;
    const W = (lx, lz) => lw(hub.x, hub.z, yaw, lx, lz);

    const field = staticMesh(bigFieldParts());
    field.position.set(hub.x, gy, hub.z);
    field.rotation.y = yaw;
    field.matrixAutoUpdate = false;
    field.updateMatrix();
    scene.add(field);

    // runway edge + threshold lights, and a rotating beacon atop the tower
    addRunwayLights(hub.x, gy, hub.z, yaw, { halfLen: 104 * BS, halfWidth: 14 * BS, spacing: 12 });
    const [tbx, tbz] = W(TOWER.x, TOWER.z);
    addTowerBeacon(scene, tbx, gy + 46, tbz, { r: 1.3 });

    // walkables: runway, taxiway, apron, and the whole terminal floor (walk-in!)
    addWalkable(hub.x, hub.z, yaw, 15 * BS, 110 * BS, gy + 0.26);
    const [txx, txz] = W(26 * BS, 0);
    addWalkable(txx, txz, yaw, 6.5 * BS, 105 * BS, gy + 0.26);
    const [apx, apz] = W(67 * BS, 0);
    addWalkable(apx, apz, yaw, 39 * BS, 60 * BS, gy + 0.26);
    const [tfx0, tfz0] = W(FX, 0);
    addWalkable(tfx0, tfz0, yaw, (BX - AX) / 2 + 1, ZL, gy + 0.3);   // terminal interior
    addBlocker(tbx, tbz, yaw, 4.6, 4.6, gy + 42);                    // the tower

    // ---- the passenger terminal (src/terminal.js): check-in, security, shops, gates, baggage claim ----
    const team = HUB_TEAMS[hub.id] || TEAMS[i % TEAMS.length];
    const layout = ['linear', 'pier', 'satellite', 'circular'][i % 4]; // unique floorplan per hub
    const air = [0, 1, 2, 3].map((k) => LIVERIES[(i * 3 + k * 2) % 12]);
    // Built the first time you come near (or the game needs it): five terminals at once cost about 250 MB
    // while loading, and you can only be in one.
    let T = null;
    const ensure = () => {
      if (T) return T;
      const term = buildTerminal({
        AX, SX, BX, ZL, gatesZ: GATE_Z, city: hub.city, seed: 101 + i * 17, layout,
        team: { ...team, name: team.short || team.name, number: team.number || [16, 44, 7, 22, 3][i % 5] },
        airlines: air.map((l) => ({ name: l.name, col: l.cheat })),
      });
      term.group.position.set(hub.x, gy, hub.z);
      term.group.rotation.y = yaw;
      scene.add(term.group);
      for (const b of term.blockers) { const [bx, bz] = W(b.x, b.z); addBlocker(bx, bz, yaw, b.hw, b.hl, gy + b.top); }
      for (const w of term.walkables) { const [wx, wz] = W(w.x, w.z); addWalkable(wx, wz, yaw, w.hw, w.hl, gy + w.top); }
      for (const sp of term.spots.amenities) {
        const [x, z] = W(sp.x, sp.z);
        amenities.push({ x, z, r: 4.5, kind: sp.kind, label: sp.label, airport: hub.name, city: hub.city, hubId: hub.id });
      }
      const toW = (list) => list.map((sp) => { const [x, z] = W(sp.x, sp.z); return { ...sp, x, z, lx: sp.x, lz: sp.z }; });
      T = { term, lanes: toW(term.spots.lanes), bagdrops: toW(term.spots.bagdrop), claims: toW(term.spots.claim), gateDoors: toW(term.spots.gateDoors) };
      return T;
    };
    terminals.push({ hub, gy, W, ensure, get term() { return T && T.term; } });

    // the city sign, on the glass facing the apron
    const sign = citySign(hub.city);
    sign.scale.set(1.8, 1.8, 1);
    const [sgx, sgz] = W(AX - 0.4, 0);
    sign.position.set(sgx, gy + 10.4, sgz);
    sign.rotation.y = yaw - Math.PI / 2;
    scene.add(sign);

    // swaying windsock
    const sock = new THREE.Mesh(sockGeo(), PART_MAT);
    sock.castShadow = true;
    const [skx, skz] = W(-26 * BS, 86 * BS);
    sock.position.set(skx, gy + 9.2, skz);
    sock.rotation.order = 'YXZ';
    scene.add(sock);
    socks.push({ mesh: sock, base: yaw + 0.8, phase: i * 2.1 });

    // blinking red light on the tower's mast
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3322 }));
    beacon.position.set(tbx, gy + 46.5, tbz);
    scene.add(beacon);
    beacons.push({ mesh: beacon, phase: i });

    // DEPARTURES board hung over the security checkpoint (readable from both sides)
    const board = makeDeparturesBoard();
    board.mesh.scale.set(0.55, 0.55, 1);
    const [dbx, dbz] = W(SX + 0.4, 0);
    board.mesh.position.set(dbx, gy + 7.4, dbz);
    board.mesh.rotation.y = yaw + Math.PI / 2;
    scene.add(board.mesh);

    // gate positions (where airliners park), nose toward the terminal
    const gates = GATE_Z.map((gz) => {
      const [gx, gpz] = lw(hub.x, hub.z, yaw, 90 * BS * 0.95, gz);
      return { x: gx, z: gpz, yaw: yaw + Math.PI / 2 };
    });
    const [tfx, tfz] = lw(hub.x, hub.z, yaw, TERM.BX + 10, 0); // just outside landside entrance doors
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
      get lanes() { return ensure().lanes; }, get bagdrops() { return ensure().bagdrops; }, get claims() { return ensure().claims; },
      get gateDoors() { return ensure().gateDoors; }, get terminal() { return ensure().term; },
      // where a given aeroplane parks at gate g: its front left door against the jet bridge's cab
      gateSpot: (g, plane) => {
        const d = plane && plane.userData.door, gz = GATE_Z[Math.max(0, Math.min(GATE_Z.length - 1, g | 0))];
        if (!d) return gates[g];
        const [x, z] = W(BRIDGE_CAB_X - d.z, gz + d.side - 2.45);
        return { x, z, yaw: yaw + Math.PI / 2 };
      },
      // where you step in from a jet bridge after landing, and the baggage claim hall
      arrivalSpot: (g) => { const gd = ensure().gateDoors, d = gd[Math.max(0, Math.min(gd.length - 1, g | 0))]; const [x, z] = W(d.lx + 3.5, d.lz); return { x, z }; },
      toWorld: W,
    };
  });

  let t = 0;
  function update(dt, viewer) {
    t += dt;
    for (const T of terminals) {
      const d = viewer ? Math.hypot(viewer.x - T.hub.x, viewer.z - T.hub.z) : 0;
      if (d < 2400) T.ensure();
      if (!T.term) continue;
      T.term.group.visible = d < 2600;
      T.term.update(dt, d < 650);
    }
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
  function makeAirliner(idx, typeIdx) {
    const i = idx == null ? made++ : idx;
    const liv = LIVERIES[i % LIVERIES.length];
    const type = AIRLINER_TYPES[(typeIdx ?? i) % AIRLINER_TYPES.length];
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
    // push current airliner state to the phone live store (simple snapshot)
    if (window.__tcnm_liveFlights) {
      const live = [];
      for (const id in fleets) {
        const list = fleets[id] || [];
        for (let j = 0; j < list.length; j++) {
          const g = list[j];
          if (!g || !g.userData) continue;
          live.push({
            id: id + '-' + j,
            from: id.replace('hub_', '').toUpperCase(),
            to: 'HUB',
            gate: (j % 20) + 1,
            airline: g.userData.airline || 'Air',
            time: 'Live',
            status: 'On Ramp'
          });
        }
      }
      window.__tcnm_liveFlights = live;
    }
  }

  const controllers = buildControllers(scene, hubs, 123.5 * BS + 30);
  amenities.push(...controllers.getSpots());
  const alpineTram = buildAlpineTram(scene);
  amenities.push(...alpineTram.getSpots());

  // San Antonio second-level underground: food, shops, toys, F1 merch, playground
  const sa = hubs.find(h => h.id === 'hub_sa');
  if (sa) {
    const gy = heightAt(sa.x, sa.z);
    const yaw = sa.yaw;
    const [ux, uz] = lw(sa.x, sa.z, yaw, 40, 0);
    // underground floor and walls
    const underParts = [
      { geo: B(60, 0.4, 40), color: 0x6a6e76, x: 0, y: -8, z: 0 },
      { geo: B(60, 4, 0.4), color: 0xdfe3ea, x: 0, y: -6, z: 19 },
      { geo: B(0.4, 4, 40), color: 0xdfe3ea, x: -29, y: -6, z: 0 },
      { geo: B(0.4, 4, 40), color: 0xdfe3ea, x: 29, y: -6, z: 0 },
    ];
    // 4 toy stores
    for (let i = 0; i < 4; i++) {
      underParts.push({ geo: B(8, 3, 6), color: 0x2a5bd7, x: -20 + i * 12, y: -6.5, z: 8 });
      underParts.push({ geo: B(7, 0.3, 5), color: 0xf2c12e, x: -20 + i * 12, y: -4.8, z: 8 });
    }
    // San Antonio souvenir shop with special train
    underParts.push({ geo: B(12, 3.2, 7), color: 0xc8102e, x: 10, y: -6.4, z: -6 });
    // special San Antonio train display (locomotive + cars)
    underParts.push({ geo: B(2.2, 1.4, 1.2), color: 0xc8102e, x: 8, y: -5.6, z: -4 });
    underParts.push({ geo: B(1.4, 1.0, 1.0), color: 0xf2c12e, x: 10.2, y: -5.4, z: -4 });
    underParts.push({ geo: B(1.8, 0.9, 1.1), color: 0x1a3a6a, x: 12.2, y: -5.5, z: -4 });
    underParts.push({ geo: C(0.35, 0.2, 8), color: 0x2a2a30, x: 8.5, y: -6.2, z: -4.4, rz: Math.PI/2 });
    underParts.push({ geo: C(0.35, 0.2, 8), color: 0x2a2a30, x: 11.5, y: -6.2, z: -4.4, rz: Math.PI/2 });
    // 5 F1 shops with team merch
    const f1cols = [0xb8121c, 0x1f78d1, 0xf2c12e, 0x2e7d46, 0x8e44ad];
    for (let i = 0; i < 5; i++) {
      underParts.push({ geo: B(7, 3, 5), color: f1cols[i], x: -18 + i * 9, y: -6.5, z: -12 });
      underParts.push({ geo: B(6, 0.8, 0.3), color: 0xffffff, x: -18 + i * 9, y: -5, z: -9.5 }); // merch shelves
    }
    // SA Superliner playground
    underParts.push({ geo: B(14, 0.3, 10), color: 0x6fc3df, x: 20, y: -7.8, z: 10 });
    for (let k = 0; k < 6; k++) underParts.push({ geo: B(1.2, 1.2, 1.2), color: [0xff6fb5, 0xf2c12e, 0x3de0ff][k%3], x: 16 + (k%3)*2.5, y: -7, z: 8 + (k>2)*3 });
    const underMesh = staticMesh(underParts);
    underMesh.position.set(ux, gy, uz);
    underMesh.rotation.y = yaw;
    scene.add(underMesh);
    amenities.push({ x: ux, z: uz, r: 6, kind: 'saunder', label: '⬇️ Press E — San Antonio underground shops & playground', airport: sa.name });
  }

  // Houston above-ground tram to 5 remote terminals (Skyway-style)
  const houston = hubs.find(h => h.id === 'hub_houston');
  if (houston) {
    const gy = heightAt(houston.x, houston.z);
    const yaw = houston.yaw;
    const landX = 123.5 * BS + 48;
    const [hx, hz] = lw(houston.x, houston.z, yaw, landX, 0);
    // main station platform
    const stationParts = [
      { geo: B(16, 0.4, 8), color: 0x8e9095, x: 0, y: 0.2, z: 0 },
      { geo: B(14, 3, 0.3), color: 0xdfe3ea, x: 0, y: 1.8, z: 3.5 },
    ];
    const station = staticMesh(stationParts);
    station.position.set(hx, gy, hz);
    station.rotation.y = yaw;
    scene.add(station);
    const houstonStops = [{ x: hx, z: hz, name: 'the main terminal' }];
    amenities.push({ x: hx, z: hz, r: 5, kind: 'houstontram', label: '🚊 Press E — Houston Skyway tram to remote terminals', airport: houston.name, stops: houstonStops, hop: 0 });
    // 5 remote terminals along the airfield
    for (let i = 0; i < 5; i++) {
      const lz = -80 + i * 40;
      const [rx, rz] = lw(houston.x, houston.z, yaw, landX + 36, lz);
      const termParts = [
        { geo: B(18, 0.4, 10), color: 0x8e9095, x: 0, y: 0.2, z: 0 },
        { geo: B(16, 4, 0.4), color: 0xdfe3ea, x: 0, y: 2.2, z: 4.5 },
        { geo: B(4, 1, 0.1), color: 0x1a3a6a, x: -5, y: 2.5, z: 4.8 },
        { geo: B(4, 1, 0.1), color: 0x1a3a6a, x: 5, y: 2.5, z: 4.8 },
      ];
      const tmesh = staticMesh(termParts);
      tmesh.position.set(rx, gy, rz);
      tmesh.rotation.y = yaw;
      scene.add(tmesh);
      houstonStops.push({ x: rx, z: rz, name: `remote terminal ${i + 1}` });
    }
    // simple above-ground tram cars (2 of them shuttling)
    for (let t = 0; t < 2; t++) {
      const car = new THREE.Mesh(mergeParts([
        { geo: B(6, 2.2, 2), color: 0xf4f6f8, y: 1.2 },
        { geo: B(5.5, 1.2, 1.8), color: 0x9fd8f0, y: 1.8 },
      ]), PART_MAT);
      const [cx, cz] = lw(houston.x, houston.z, yaw, landX + 16, -30 + t * 60);
      car.position.set(cx, gy + 1, cz);
      car.rotation.y = yaw;
      scene.add(car);
    }
  }

  // Telluride airport underground shuttle (like Denver) — 10 remote terminals across the airfield
  // Travel time ~45 seconds. Airplane pictures on remote terminal sides.
  const telluride = hubs.find(h => h.id === 'hub_telluride');
  if (telluride) {
    const gy = heightAt(telluride.x, telluride.z);
    const yaw = telluride.yaw;
    // simple underground track points under the airfield
    const trackY = gy - 12;
    const remoteGates = [];
    for (let i = 0; i < 10; i++) {
      const lz = -180 + i * 42;
      const [rx, rz] = lw(telluride.x, telluride.z, yaw, 123.5 * BS + 84, lz);
      remoteGates.push({ x: rx, z: rz, y: gy, gate: i + 11 });
      // remote terminal pad with airplane pictures on the sides
      const parts = [
        { geo: B(20, 0.4, 12), color: 0x8e9095, x: 0, y: 0.2, z: 0 },
        { geo: B(18, 4, 0.4), color: 0xdfe3ea, x: 0, y: 2.2, z: 5.5 },
        // airplane silhouettes on the side walls
        { geo: B(4, 1.2, 0.1), color: 0x1a3a6a, x: -6, y: 2.5, z: 5.8 },
        { geo: B(4, 1.2, 0.1), color: 0x1a3a6a, x: 6, y: 2.5, z: 5.8 },
        { geo: B(1.5, 0.4, 0.08), color: 0xf2c12e, x: -6, y: 2.6, z: 5.85 },
        { geo: B(1.5, 0.4, 0.08), color: 0xf2c12e, x: 6, y: 2.6, z: 5.85 },
      ];
      const mesh = staticMesh(parts);
      mesh.position.set(rx, gy, rz);
      mesh.rotation.y = yaw;
      scene.add(mesh);
    }
    // station at main terminal + escalator down (Austin-style)
    const [sx, sz] = lw(telluride.x, telluride.z, yaw, 50, 0);
    // escalator entrance structure
    const escParts = [
      { geo: B(6, 0.3, 8), color: 0x8e9095, x: 0, y: 0.15, z: 0 },
      { geo: B(4, 3.5, 0.4), color: 0xdfe3ea, x: 0, y: 2, z: 3.5 },
      { geo: B(0.4, 3.5, 7), color: 0xdfe3ea, x: -2.5, y: 2, z: 0 },
      { geo: B(0.4, 3.5, 7), color: 0xdfe3ea, x: 2.5, y: 2, z: 0 },
      // escalator steps visual
      { geo: B(3, 0.2, 5), color: 0x5a5a62, x: 0, y: 0.5, z: -1, rx: -0.4 },
    ];
    const escMesh = staticMesh(escParts);
    escMesh.position.set(sx, gy, sz);
    escMesh.rotation.y = yaw;
    scene.add(escMesh);
    const subwayStops = [{ x: sx, z: sz, name: 'the main terminal' }, ...remoteGates.map((g) => ({ x: g.x, z: g.z, name: `gate ${g.gate}` }))];
    amenities.push({ x: sx, z: sz, r: 5, kind: 'subway', label: '🚇 Press E — ride the airport subway', airport: telluride.name, stops: subwayStops, hop: 0 });
  }

  return {
    byId, fleets, amenities, update: updateWithProps, makeAirliner,
    controllers, alpineTram,
    liveries: LIVERIES, types: AIRLINER_TYPES,
  };
}
