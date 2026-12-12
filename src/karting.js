// karting.js — NEW BRAUNFELS SPEEDWAY: a real, drivable indoor go-kart center on
// the flat pad just EAST of New Braunfels (center [1015,1080], ground 6.5). You
// walk up to the reception desk on the west side, press E, and actually DRIVE a
// kart around a twisty technical indoor circuit — free-roam / time-trial any
// time, or press R to start a 3-lap race against the house karts.
//
// Two things live here, mirroring golf.js:
//   • buildKarting(scene) — constructs the building, track, barriers, gantry and
//     the kart meshes; returns the venue data + an update() (idle "demo" laps and
//     the live race AI run here, so the place feels alive even while you walk).
//   • createGame(ctx)     — the interactive session: free-driving kart physics,
//     a chase camera, lap timing with a saved best lap, and the race controller.
//
// Coordinate convention matches the rest of the game: forward = (sin h, cos h),
// so a kart Group with rotation.y = heading points its +z (nose) down the track.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp, lerp } from './util.js';
import { heightAt, addBlocker, addWalkable } from './world.js';
import { buildKartModel } from './gfx/funcars.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);

// --- venue placement ----------------------------------------------------------
const CX = 1015, CZ = 1080;            // building centre (matches the flat pad)
const BASE = 6.5;                      // pad ground height
const FLOOR = BASE + 0.08;             // kart running surface
const HX = 48, HZ = 32;                // building interior half-extents (96 × 64)
const WALL_H = 9;                      // interior wall height
const DESK = { x: CX - HX - 3.5, z: CZ };   // reception desk, just outside the W wall

// --- track geometry -----------------------------------------------------------
const ASPHALT_HALF = 5.5;              // half-width of the drivable lane (wider = easier)
const BARRIER_OFF = 6.6;               // tire-wall offset from the centreline
const COLLIDE = 6.6;                   // kart centre can't cross this from the line
const KERB = 5.9;                      // beyond this (but inside COLLIDE) = rumble strip

// flowing, beginner-friendly centreline, LOCAL to the building centre, clockwise.
// Long straights joined by big-radius sweepers (no hairpins or chicanes). Kept
// within ±36 x, ±22 z and monotonic-in-z down each side so the smoothed loop
// never crosses itself. The start/finish sits on the long bottom straight.
const LOCAL = [
  [-10, 22], [14, 21], [30, 20],                  // start/finish on the bottom straight → SE
  [36, 12], [36, 0], [35, -12],                   // long, open east sweeper
  [30, -20], [10, -22], [-12, -22], [-30, -20],   // top straight (R→L)
  [-35, -12], [-36, 0], [-36, 12],                // long, open west sweeper
  [-34, 18], [-34, 22],                           // run-up back onto the bottom straight
];

// palette
const SLAB = 0x4a4a52, ASPHALT = 0x33333a, ASPHALT2 = 0x3a3a42;
const KERB_R = 0xc8362c, KERB_W = 0xe8e4dc, INFIELD = 0x2f6a3a;
const WALL_C = 0xc9ccd2, WALL_TRIM = 0x2e5f8a, ROOF_C = 0x4a4f57;
const TIRE = 0x1b1b1f, RAIL = 0xe0e3e8;
const KART_COLORS = [0xd83b2e, 0x2e6fd8, 0xe8b21e, 0x33a852, 0xd84fae];
const LIGHT_C = 0xfff3d0;

// =============================================================================
// Catmull-Rom closed-loop sampler (arc-length parameterised), in WORLD coords
// =============================================================================
function crPoint(p0, p1, p2, p3, t, i) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3);
}

export function makeCenterline(wp) {
  const n = wp.length;
  const PER = 14;                       // samples per segment
  const P = [];
  for (let i = 0; i < n; i++) {
    const p0 = wp[(i - 1 + n) % n], p1 = wp[i], p2 = wp[(i + 1) % n], p3 = wp[(i + 2) % n];
    for (let j = 0; j < PER; j++) {
      const t = j / PER;
      P.push([crPoint(p0, p1, p2, p3, t, 0), crPoint(p0, p1, p2, p3, t, 1)]);
    }
  }
  const m = P.length;
  const cum = new Float32Array(m + 1);
  for (let i = 0; i < m; i++) {
    const a = P[i], b = P[(i + 1) % m];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const L = cum[m];

  // corner tightness per sample (1 = straight, →0.4 = hairpin) for AI speed
  const corner = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    const a = P[(i - 3 + m) % m], b = P[i], c = P[(i + 3) % m];
    const h1 = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const h2 = Math.atan2(c[0] - b[0], c[1] - b[1]);
    let d = Math.abs(h2 - h1); if (d > Math.PI) d = 2 * Math.PI - d;
    corner[i] = clamp(1 - d * 1.9, 0.42, 1);
  }
  // smooth the corner field a touch
  const cf = new Float32Array(m);
  for (let i = 0; i < m; i++) {
    cf[i] = (corner[(i - 1 + m) % m] + corner[i] + corner[(i + 1) % m]) / 3;
  }

  function idxAt(s) {
    s = ((s % L) + L) % L;
    // linear scan is fine (m≈360); start near proportional guess
    let i = Math.min(m - 1, Math.floor(s / L * m));
    while (cum[i] > s && i > 0) i--;
    while (cum[i + 1] < s && i < m - 1) i++;
    const seg = cum[i + 1] - cum[i] || 1;
    return { i, t: (s - cum[i]) / seg };
  }
  function posAt(s, out) {
    const { i, t } = idxAt(s);
    const a = P[i], b = P[(i + 1) % m];
    out.x = lerp(a[0], b[0], t); out.z = lerp(a[1], b[1], t);
    return out;
  }
  function headingAt(s) {
    const { i } = idxAt(s);
    const a = P[i], b = P[(i + 4) % m];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
  function cornerAt(s) { return cf[idxAt(s).i]; }
  function nearest(x, z) {
    let bd = Infinity, bi = 0;
    for (let i = 0; i < m; i++) {
      const dx = P[i][0] - x, dz = P[i][1] - z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; bi = i; }
    }
    return { s: cum[bi], dist: Math.sqrt(bd), i: bi };
  }
  return { P, m, cum, L, posAt, headingAt, cornerAt, nearest };
}

const TRACK = makeCenterline(LOCAL.map(([x, z]) => [CX + x, CZ + z]));

// a venue: where its track is and how high its surface is at any point. New Braunfels is indoors on one level;
// an outdoor track (TX Speedway Karting, cotapark.js) gives its own centreline and follows the ground with y(x, z).
//   { name, track, y(x, z), box: { x0, x1, z0, z1 } | null (keep the kart / camera inside), roof (camera ceiling)
//     | null, exit: { x, z } (where you stand after), bestKey (localStorage), thanks, colors }
const NB = { name: 'New Braunfels Speedway', track: TRACK, y: () => FLOOR, box: { x0: CX - HX, x1: CX + HX, z0: CZ - HZ, z1: CZ + HZ }, roof: FLOOR + WALL_H,
  exit: { x: DESK.x - 2.5, z: DESK.z }, bestKey: 'tcnm_kart_best', thanks: '🏁 Thanks for driving New Braunfels Speedway!' };

// =============================================================================
// GEOMETRY
// =============================================================================
function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// a normal (perpendicular, unit) at sample i, pointing to the LEFT of travel
function normalAt(i, TRACK) {
  const a = TRACK.P[(i - 1 + TRACK.m) % TRACK.m], b = TRACK.P[(i + 1) % TRACK.m];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  return [-dz / len, dx / len];     // left normal of (dx,dz)
}

function buildFloor(scene) {
  // foundation slab (covers the whole interior)
  const floor = staticMesh([
    { geo: B(HX * 2, 0.3, HZ * 2), color: SLAB, x: CX, y: FLOOR - 0.15, z: CZ },
  ]);
  scene.add(floor);

  // green infield carpet so the centre reads as off-track
  scene.add(staticMesh([
    { geo: B(HX * 2 - 4, 0.05, HZ * 2 - 4), color: INFIELD, x: CX, y: FLOOR - 0.04, z: CZ },
  ]));

}

// the asphalt ribbon: a quad strip down the centreline
function buildTrackSurface(scene, V) {
  const { track: TRACK } = V;
  const parts = [];
  const step = 2;                    // place a slab every couple of samples
  for (let i = 0; i < TRACK.m; i += step) {
    const a = TRACK.P[i], b = TRACK.P[(i + step) % TRACK.m];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const ry = Math.atan2(dx, dz);
    parts.push({
      geo: B(ASPHALT_HALF * 2, 0.12, len + 1.2),
      color: (i % (step * 2) ? ASPHALT2 : ASPHALT),
      x: (a[0] + b[0]) / 2, y: V.y((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), z: (a[1] + b[1]) / 2, ry,
    });
  }
  scene.add(staticMesh(parts));
}

function buildBarriers(scene, V) {
  const { track: TRACK } = V;
  const parts = [];
  const railParts = [];
  // spacing is in metres, so a long outdoor track (samples further apart) gets the same kerbs and walls
  const ds = TRACK.L / TRACK.m, kStep = Math.max(1, Math.round(2.2 / ds)), wStep = Math.max(1, Math.round(3.3 / ds));
  let tog = 0;
  for (let i = 0; i < TRACK.m; i += kStep) {
    const [nx, nz] = normalAt(i, TRACK);
    const p = TRACK.P[i];
    // kerb stripes hugging the asphalt edges (alternating red/white), end to end along the track
    const kc = (tog++ % 2) ? KERB_R : KERB_W;
    for (const sgn of [1, -1]) {
      parts.push({
        geo: B(kStep * ds + 0.35, 0.06, 0.9), color: kc,
        x: p[0] + nx * sgn * (ASPHALT_HALF + 0.4),
        y: V.y(p[0], p[1]) + 0.03,
        z: p[1] + nz * sgn * (ASPHALT_HALF + 0.4),
        ry: Math.atan2(nx, nz),
      });
    }
  }
  // tire walls + a top rail, on both sides, every ~3.3m
  for (let i = 0; i < TRACK.m; i += wStep) {
    const [nx, nz] = normalAt(i, TRACK);
    const p = TRACK.P[i];
    for (const sgn of [1, -1]) {
      const bx = p[0] + nx * sgn * BARRIER_OFF, bz = p[1] + nz * sgn * BARRIER_OFF;
      const fy = V.y(bx, bz);
      // a stack of two tyres, and a rail along the top of the wall (it runs with the track: across the normal)
      parts.push({ geo: CYL(0.42, 0.42, 0.48, 8), color: TIRE, x: bx, y: fy + 0.24, z: bz }, { geo: CYL(0.42, 0.42, 0.48, 8), color: TIRE, x: bx, y: fy + 0.73, z: bz });
      railParts.push({ geo: B(0.16, 0.16, wStep * ds * 1.2 + 0.6), color: RAIL, x: bx, y: fy + 1.05, z: bz, ry: Math.atan2(nx, nz) + Math.PI / 2 });
    }
  }
  scene.add(staticMesh(parts));
  scene.add(staticMesh(railParts));
}

function buildBuilding(scene) {
  const parts = [];
  const t = 0.6;                         // wall thickness (visual)
  const wy = FLOOR + WALL_H / 2;
  const DOOR = 7;                        // half-width of the west entrance gap

  // north & south long walls (full)
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(HX * 2 + t, WALL_H, t), color: WALL_C, x: CX, y: wy, z: CZ + sgn * HZ });
  }
  // east wall (full)
  parts.push({ geo: B(t, WALL_H, HZ * 2 + t), color: WALL_C, x: CX + HX, y: wy, z: CZ });
  // west wall in two pieces, leaving a central doorway
  const westLen = HZ - DOOR;
  for (const sgn of [1, -1]) {
    parts.push({
      geo: B(t, WALL_H, westLen), color: WALL_C,
      x: CX - HX, y: wy, z: CZ + sgn * (DOOR + westLen / 2),
    });
  }
  // a blue trim band around the top
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(HX * 2 + t + 0.3, 0.7, 0.3), color: WALL_TRIM, x: CX, y: FLOOR + WALL_H - 0.5, z: CZ + sgn * HZ });
    parts.push({ geo: B(0.3, 0.7, HZ * 2 + t + 0.3), color: WALL_TRIM, x: CX + sgn * HX, y: FLOOR + WALL_H - 0.5, z: CZ });
  }
  // entrance portal posts + lintel
  for (const sgn of [1, -1]) {
    parts.push({ geo: B(1.0, WALL_H, 1.0), color: WALL_TRIM, x: CX - HX, y: wy, z: CZ + sgn * DOOR });
  }
  parts.push({ geo: B(1.2, 1.4, DOOR * 2 + 1), color: WALL_TRIM, x: CX - HX, y: FLOOR + WALL_H - 0.7, z: CZ });

  scene.add(staticMesh(parts));

  // shallow roof slab as its OWN mesh that does NOT cast shadow — so the
  // directional sun still lights the interior floor & karts (no gloomy shed),
  // while the walls below still cast grounding shadows outside.
  const roof = new THREE.Mesh(
    B(HX * 2 + 2, 0.5, HZ * 2 + 2),
    new THREE.MeshLambertMaterial({ color: ROOF_C, flatShading: true }),
  );
  roof.position.set(CX, FLOOR + WALL_H + 0.25, CZ);
  roof.castShadow = false; roof.receiveShadow = true;
  scene.add(roof);

  // ceiling light strips (emissive bars) so the interior reads as lit indoors
  const lights = [];
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      lights.push({ geo: B(10, 0.3, 1.6), color: LIGHT_C, x: CX + gx * 26, y: FLOOR + WALL_H - 0.7, z: CZ + gz * 18 });
    }
  }
  const lightMesh = new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  scene.add(lightMesh);

  // solid blockers for the 3 closed walls (player can walk in the west doorway)
  addBlocker(CX, CZ + HZ, 0, HX, 0.8, WALL_H);
  addBlocker(CX, CZ - HZ, 0, HX, 0.8, WALL_H);
  addBlocker(CX + HX, CZ, 0, 0.8, HZ, WALL_H);
  // solid track surface
  addWalkable(CX, CZ, 0, HX, HZ, FLOOR);
  for (const sgn of [1, -1]) {
    addBlocker(CX - HX, CZ + sgn * (DOOR + westLen / 2), 0, 0.8, westLen / 2, WALL_H);
  }
}

// painted board sign helper (front & back), like the other venues
function letterSign(lines, w, h, bg, fg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = lines.length > 1 ? 256 : 140;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg; ctx.lineWidth = 8; ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold ${lines.length > 1 ? 64 : 74}px Arial, sans-serif`;
  lines.forEach((ln, i) => ctx.fillText(ln, canvas.width / 2, canvas.height * (i + 0.5) / lines.length));
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const edge = new THREE.MeshLambertMaterial({ color: 0x20242b });
  const geo = B(w, h, 0.2);
  const mats = [edge, edge, edge, edge, face, face];
  return new THREE.Mesh(geo, mats);
}

function buildDeskAndSigns(scene) {
  // reception desk just outside the west doorway (walk up & press E here)
  const dg = heightAt(DESK.x, DESK.z);
  const desk = staticMesh([
    { geo: B(4.5, 1.1, 1.6), color: 0x6b4a30, x: 0, y: 0.55, z: 0 },
    { geo: B(4.9, 0.18, 2.0), color: 0x8a6543, x: 0, y: 1.18, z: 0 },
    { geo: B(0.3, 1.8, 0.3), color: WALL_TRIM, x: -2.0, y: 0.9, z: -0.9 },
    { geo: B(2.6, 1.3, 0.12), color: 0x14202e, x: 0.2, y: 2.4, z: -0.9 },   // little display board
  ]);
  desk.position.set(DESK.x, dg, DESK.z);
  desk.rotation.y = -Math.PI / 2;       // face west, toward the player walking up
  scene.add(desk);

  // big marquee on the roof over the entrance
  const marquee = letterSign(['NEW BRAUNFELS', 'SPEEDWAY'], 16, 4.4, '#14202e', '#f2c41a');
  marquee.position.set(CX - HX - 0.6, FLOOR + WALL_H - 1.5, CZ);
  marquee.rotation.y = -Math.PI / 2;
  scene.add(marquee);

  // a checkered flag emblem beside it
  const emblem = letterSign(['🏁 KARTS'], 6, 2.0, '#f2efe6', '#14202e');
  emblem.position.set(CX - HX - 0.6, FLOOR + 3.4, CZ + 12);
  emblem.rotation.y = -Math.PI / 2;
  scene.add(emblem);
}

function buildStartGantry(scene, V) {
  const { track: TRACK } = V;
  const p = { x: 0, z: 0 }; TRACK.posAt(0, p);
  const FLOOR = V.y(p.x, p.z);
  const h = TRACK.headingAt(0);
  const nx = Math.cos(h), nz = -Math.sin(h);   // across the track
  // checkered start/finish line painted across the asphalt
  const tiles = [];
  const tilesN = 10;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < tilesN; c++) {
      if ((r + c) % 2 === 0) continue;
      const off = (c - tilesN / 2 + 0.5) * (ASPHALT_HALF * 2 / tilesN);
      tiles.push({
        geo: B(ASPHALT_HALF * 2 / tilesN, 0.05, 0.9), color: 0xf2efe6,
        x: p.x + nx * off + Math.sin(h) * (r * 0.95),
        y: FLOOR + 0.07,
        z: p.z + nz * off + Math.cos(h) * (r * 0.95),
        ry: h,
      });
    }
  }
  scene.add(staticMesh(tiles));

  // overhead gantry with a START / FINISH banner
  const postL = { x: p.x + nx * (ASPHALT_HALF + 0.6), z: p.z + nz * (ASPHALT_HALF + 0.6) };
  const postR = { x: p.x - nx * (ASPHALT_HALF + 0.6), z: p.z - nz * (ASPHALT_HALF + 0.6) };
  const g = staticMesh([
    { geo: B(0.4, 5.5, 0.4), color: 0x20242b, x: postL.x - p.x, y: 2.75, z: postL.z - p.z },
    { geo: B(0.4, 5.5, 0.4), color: 0x20242b, x: postR.x - p.x, y: 2.75, z: postR.z - p.z },
    { geo: B(ASPHALT_HALF * 2 + 2, 1.4, 0.4), color: 0x14202e, x: 0, y: 5.2, z: 0 },
  ]);
  g.position.set(p.x, FLOOR, p.z);
  g.rotation.y = h;
  scene.add(g);
  const banner = letterSign(['START / FINISH'], ASPHALT_HALF * 2 + 1.6, 1.2, '#14202e', '#f2efe6');
  banner.position.set(p.x, FLOOR + 5.2, p.z);
  banner.rotation.y = h + Math.PI / 2;
  scene.add(banner);
}

// --- a kart model (nose toward +z): the shared racing kart (gfx/funcars.js); userData.wheels turn ----
function buildKart(color, number = null) { return buildKartModel(color, number); }

// =============================================================================
export function buildKarting(scene) {
  buildFloor(scene);
  buildBuilding(scene);
  buildDeskAndSigns(scene);
  const v = buildKartTrack(scene, NB);
  return { ...v,
    starter: { x: DESK.x, z: DESK.z },
    center: { x: CX, z: CZ },
    places: [
      { name: '🏁 New Braunfels Speedway', x: DESK.x - 4, z: DESK.z, kind: 'town' },
    ],
  };
}

// the track, its kerbs and tyre walls, the start gantry and the house karts, for any venue (see NB above).
// Returns { update(dt), track, createGame(ctx) }.
export function buildKartTrack(scene, V) {
  const { track: TRACK } = V;
  buildTrackSurface(scene, V);
  buildBarriers(scene, V);
  buildStartGantry(scene, V);

  // the house karts: used for idle "demo" laps and as your race rivals
  const N_AI = 3;
  const aiKarts = [];
  for (let i = 0; i < N_AI; i++) {
    const k = buildKart((V.colors || KART_COLORS)[(i + 1) % (V.colors || KART_COLORS).length], i + 2);
    k.visible = true;
    scene.add(k);
    aiKarts.push({
      group: k,
      s: -(i + 1) * 14,                 // strung out around the track for demo laps
      v: 7 + i * 0.4,
      lap: 0, prevS: 0, finished: false, name: ['Red', 'Blue', 'Gold'][i] || 'Kart',
    });
  }

  // shared sim state — createGame flips this between demo & race
  const sim = { phase: 'demo', countdown: 0, laps: 3, raceTime: 0 };
  const _p = new THREE.Vector3();

  function placeAI(a) {
    TRACK.posAt(a.s, _p);
    const y = V.y(_p.x, _p.z);
    a.group.position.set(_p.x, y, _p.z);
    a.group.rotation.y = TRACK.headingAt(a.s);
    for (const w of a.group.userData.wheels) w.rotation.x += a.v * 0.05;
  }

  function updateAI(dt) {
    if (sim.phase === 'idle') return;     // hidden during your solo session start? (we keep them visible)
    const racing = sim.phase === 'race' && sim.countdown <= 0;
    for (const a of aiKarts) {
      if (sim.phase === 'race' && a.finished) { placeAI(a); continue; }
      const target = sim.phase === 'race'
        ? (racing ? (13.5 + (a.v > 13 ? 0 : 0)) * TRACK.cornerAt(a.s) : 0)
        : 6.5 * (0.6 + 0.4 * TRACK.cornerAt(a.s));   // gentle demo cruise
      // ease speed toward the cornered target
      a.v += clamp(target - a.v, -14 * dt, 10 * dt);
      if (a.v < 0) a.v = 0;
      a.prevS = a.s;
      a.s += a.v * dt;
      // lap bookkeeping during a race
      if (sim.phase === 'race' && racing) {
        const before = ((a.prevS % TRACK.L) + TRACK.L) % TRACK.L;
        const after = ((a.s % TRACK.L) + TRACK.L) % TRACK.L;
        if (before > TRACK.L * 0.7 && after < TRACK.L * 0.3) {
          a.lap++;
          if (a.lap >= sim.laps) a.finished = true;
        }
      }
      placeAI(a);
    }
    if (sim.phase === 'race' && sim.countdown > 0) sim.countdown -= dt;
  }

  let time = 0;
  function update(dt) {
    time += dt;
    updateAI(dt);
    // gentle flicker on the ceiling lights? keep static for perf.
  }

  return {
    update,
    track: TRACK,
    aiKarts,
    venue: V,                          // (main.js sets venue.onFinish(pos, bestLap) for prizes and the mission board)
    createGame: (ctx) => createGame(ctx, { aiKarts, sim, placeAI, V }),
  };
}

// =============================================================================
// THE GAME — free-driving kart physics, lap timing & a 3-lap race
// =============================================================================
function createGame(ctx, venue) {
  const { scene, player, camera, setMode, toast, keys } = ctx;
  const { aiKarts, sim, V } = venue;
  const TRACK = V.track;

  // physics tuning (arcade-friendly, tuned forgiving for younger drivers)
  const VMAX = 13.5, VMAX_KERB = 9.5;
  const ACCEL = 13, BRAKE = 24, REV_ACCEL = 8, REV_MAX = 5;
  const DRAG = 1.8, ROLL = 0.5;
  const STEER_RATE = 2.7;               // rad/s at full lock, full grip

  const kartGroup = buildKart((V.colors || KART_COLORS)[0], 16);
  kartGroup.visible = false;
  scene.add(kartGroup);
  const _np = new THREE.Vector3();      // scratch for per-frame barrier math

  const g = {
    active: false,
    pos: new THREE.Vector3(),
    heading: 0,
    v: 0,
    braking: false,
    lap: 0, prevS: 0,
    lapTime: 0, bestLap: loadBest(), lastLap: 0,
    started: false,                     // crossed S/F once (so first partial lap isn't timed)
    racing: false, raceFinished: false, finishPos: 0, raceClock: 0,
    camPos: new THREE.Vector3(), camInit: false,
    msg: '',
  };

  function loadBest() {
    try { const v = parseFloat(localStorage.getItem(V.bestKey)); return isFinite(v) ? v : 0; }
    catch (e) { return 0; }
  }
  function saveBest(t) {
    try { localStorage.setItem(V.bestKey, String(t)); } catch (e) { /* blocked */ }
  }

  // grid the karts on the bottom straight, behind the line, alternating sides
  function gridPositions() {
    // row spacing back from S/F (negative s = before the line)
    const rows = [-6, -12, -18, -24];
    const lat = [2.2, -2.2, 2.2, -2.2];
    return rows.map((s, i) => ({ s, lat: lat[i] }));
  }

  function placeKartVisual() {
    kartGroup.position.copy(g.pos);
    kartGroup.position.y = V.y(g.pos.x, g.pos.z);
    kartGroup.rotation.y = g.heading;
    const spin = g.v * 0.06;
    for (const w of kartGroup.userData.wheels) w.rotation.x += spin;
  }

  function seatPlayer() {
    kartGroup.add(player.group);
    player.group.position.set(0, 0.42 - 1.385 * (player.scale || 0.66), -0.1);   // hips on the seat (0.42 m up on this 1.7x kart; a seated rig's hips are 1.385 x its scale above its feet). Was 0.5: you floated a metre above the kart
    player.group.rotation.set(0, 0, 0);
    player.group.visible = true;
    if (player.legL) { player.legL.rotation.x = -1.4; player.legR.rotation.x = -1.4; }
    if (player.armL) { player.armL.rotation.x = -1.0; player.armR.rotation.x = -1.0; }
    player.vel && player.vel.set(0, 0, 0);
  }
  function unseatPlayer() {
    if (player.group.parent === kartGroup) kartGroup.remove(player.group);
    scene.add(player.group);
    player.group.visible = true;
    if (player.legL) { player.legL.rotation.x = 0; player.legR.rotation.x = 0; }
    if (player.armL) { player.armL.rotation.x = 0; player.armR.rotation.x = 0; }
  }

  function startAtGrid(slot) {
    const ps = gridPositions()[slot];
    const c = new THREE.Vector3(); TRACK.posAt(ps.s, c);
    const h = TRACK.headingAt(ps.s);
    const nx = Math.cos(h), nz = -Math.sin(h);
    g.pos.set(c.x + nx * ps.lat, 0, c.z + nz * ps.lat);
    g.heading = h;
    g.v = 0; g.lap = 0; g.started = false;
    const near = TRACK.nearest(g.pos.x, g.pos.z);
    g.prevS = near.s;
  }

  function start() {
    g.active = true;
    g.racing = false; g.raceFinished = false;
    g.lapTime = 0; g.lastLap = 0;
    sim.phase = 'demo';
    setMode('kart');
    startAtGrid(2);                    // solo: start mid-straight on the line side
    // place AI strung out so they're not on top of you while free-driving
    aiKarts.forEach((a, i) => { a.s = -(i + 1) * 22; a.v = 5; a.lap = 0; a.finished = false; });
    seatPlayer();
    placeKartVisual();
    g.camInit = false;
    toast('🏎 You\'re in the kart! W/↑ gas · S/↓ brake · A/D steer · R start a race · E pit out', 6500);
  }

  function startRace() {
    if (!g.active || g.racing) return;
    g.racing = true; g.raceFinished = false; g.finishPos = 0;
    g.lap = 0; g.started = true; g.raceClock = 0;
    sim.phase = 'race'; sim.countdown = 3.2; sim.laps = 3;
    // line everyone up on the grid: player P3, AI on P1/P2/P4
    const grid = gridPositions();
    startAtGrid(2);
    g.v = 0;
    const aiSlots = [0, 1, 3];
    aiKarts.forEach((a, i) => {
      const gp = grid[aiSlots[i]];
      a.s = gp.s; a.v = 0; a.lap = -1; a.prevS = gp.s; a.finished = false;    // (the grid is behind the line: crossing it to start is not a lap)
      a.lat = gp.lat;
    });
    placeKartVisual();
    toast('🏁 RACE! 3 laps — wait for the lights… GO on green!', 4000);
  }

  function finishRace() {
    g.racing = false; g.raceFinished = true;
    sim.phase = 'demo';
    // final classification by progress
    g.finishPos = racePosition();
    if (V.onFinish) V.onFinish(g.finishPos, g.bestLap);
    const place = ['🥇 1st', '🥈 2nd', '🥉 3rd', '4th'][g.finishPos - 1] || `${g.finishPos}th`;
    toast(`🏁 Finished ${place}!  ·  best lap ${fmt(g.bestLap)}  ·  R to race again · E to pit out`, 7000);
  }

  // 1-based race position: count karts strictly ahead by total progress
  function progressOf(lap, s) { return lap * TRACK.L + (((s % TRACK.L) + TRACK.L) % TRACK.L); }
  function racePosition() {
    const near = TRACK.nearest(g.pos.x, g.pos.z);
    const mine = progressOf(g.lap, near.s) - (g.started ? 0 : TRACK.L);       // (not over the line yet: still on the grid)
    let pos = 1;
    for (const a of aiKarts) if (progressOf(a.lap, a.s) > mine) pos++;
    return pos;
  }

  function exit(quiet) {
    g.active = false; g.racing = false;
    sim.phase = 'demo';
    kartGroup.visible = false;
    unseatPlayer();
    player.spawn(V.exit.x, V.exit.z);
    setMode('walk');
    if (!quiet) toast(V.thanks, 3500);
  }

  // ---- per-frame physics --------------------------------------------------
  function update(dt) {
    if (!g.active) return;
    dt = Math.min(dt, 0.05);

    const counting = g.racing && sim.countdown > 0;
    const gas = !counting && (keys.has('KeyW') || keys.has('ArrowUp'));
    const brk = !counting && (keys.has('KeyS') || keys.has('ArrowDown'));
    let steer = 0;
    if (!counting) {
      if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
    }
    g.braking = brk && g.v > 0.2;

    // longitudinal
    if (gas) g.v += ACCEL * dt;
    else if (brk) {
      if (g.v > 0.1) g.v -= BRAKE * dt;
      else g.v -= REV_ACCEL * dt;            // roll into reverse
    } else {
      // coast: drag + rolling resistance toward 0
      const d = (DRAG * Math.sign(g.v) + ROLL * g.v) * dt;
      if (Math.abs(d) > Math.abs(g.v)) g.v = 0; else g.v -= d;
    }

    // off-track speed cap (kerbs slow you down)
    const near0 = TRACK.nearest(g.pos.x, g.pos.z);
    const vcap = near0.dist > KERB ? VMAX_KERB : VMAX;
    g.v = clamp(g.v, -REV_MAX, vcap);

    // steering: needs motion; scales down a touch at top speed; inverts in reverse
    if (steer && Math.abs(g.v) > 0.25) {
      const grip = 1 - 0.2 * (Math.abs(g.v) / VMAX);
      // subtract so D/→ turns right and A/← turns left (chase cam faces down-track);
      // Math.sign(g.v) still flips it when reversing
      g.heading -= steer * STEER_RATE * grip * dt * Math.sign(g.v) *
        clamp(Math.abs(g.v) / 2.5, 0.55, 1);
    }

    // integrate along heading
    g.pos.x += Math.sin(g.heading) * g.v * dt;
    g.pos.z += Math.cos(g.heading) * g.v * dt;

    // barrier: keep the kart centre inside COLLIDE, but scrape along the wall —
    // nudge the nose back down the track so a glancing hit slides off instead of
    // stopping you dead and leaving you grinding into the tires.
    const near = TRACK.nearest(g.pos.x, g.pos.z);
    if (near.dist > COLLIDE) {
      TRACK.posAt(near.s, _np);
      const ux = (g.pos.x - _np.x) / near.dist, uz = (g.pos.z - _np.z) / near.dist;
      g.pos.x = _np.x + ux * COLLIDE;
      g.pos.z = _np.z + uz * COLLIDE;
      let dh = TRACK.headingAt(near.s) - g.heading;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      g.heading += clamp(dh, -0.08, 0.08);   // ease back toward the racing line
      g.v *= 0.7;                             // gentle scrub, keeps you rolling
    }
    // hard clamp inside the building, just in case
    if (V.box) {
      g.pos.x = clamp(g.pos.x, V.box.x0 + 1.5, V.box.x1 - 1.5);
      g.pos.z = clamp(g.pos.z, V.box.z0 + 1.5, V.box.z1 - 1.5);
    }

    placeKartVisual();

    // lap timing / crossing the start-finish line
    const sNow = TRACK.nearest(g.pos.x, g.pos.z).s;
    const before = ((g.prevS % TRACK.L) + TRACK.L) % TRACK.L;
    const after = ((sNow % TRACK.L) + TRACK.L) % TRACK.L;
    const crossed = before > TRACK.L * 0.7 && after < TRACK.L * 0.3 && g.v > 0;
    g.prevS = sNow;

    if (g.racing && sim.countdown <= 0) g.raceClock += dt;

    if (g.started) g.lapTime += dt;
    if (crossed) {
      if (g.started) {
        g.lastLap = g.lapTime;
        if (g.bestLap === 0 || g.lapTime < g.bestLap) { g.bestLap = g.lapTime; saveBest(g.bestLap); }
        if (g.racing) {
          g.lap++;
          if (g.lap >= sim.laps && !g.raceFinished) { finishRace(); }
        }
      }
      g.started = true;
      g.lapTime = 0;
    }
  }

  // ---- chase camera (mirrors golf.updateCamera contract) ------------------
  const _desired = new THREE.Vector3(), _look = new THREE.Vector3();
  function updateCamera(dt, focusOut) {
    const back = 8.5, high = 4.6, ahead = 6;
    const fx = Math.sin(g.heading), fz = Math.cos(g.heading);
    const FLOOR = V.y(g.pos.x, g.pos.z);
    _desired.set(g.pos.x - fx * back, FLOOR + high, g.pos.z - fz * back);
    // keep the camera inside the shed (below the roof, off the walls)
    if (V.box) {
      _desired.x = clamp(_desired.x, V.box.x0 + 1.2, V.box.x1 - 1.2);
      _desired.z = clamp(_desired.z, V.box.z0 + 1.2, V.box.z1 - 1.2);
    }
    if (V.roof != null) _desired.y = Math.min(_desired.y, V.roof - 1.2);
    if (!g.camInit) { g.camPos.copy(_desired); g.camInit = true; }
    g.camPos.lerp(_desired, Math.min(1, dt * 4.5));
    camera.position.copy(g.camPos);
    _look.set(g.pos.x + fx * ahead, FLOOR + 1.3, g.pos.z + fz * ahead);
    camera.lookAt(_look);
    if (focusOut) focusOut.set(g.pos.x, FLOOR, g.pos.z);
  }

  function fmt(t) {
    if (!t) return '—';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m > 0 ? `${m}:${s.toFixed(2).padStart(5, '0')}` : `${s.toFixed(2)}s`;
  }

  // HUD state read by main.js's prompt/panel block
  function state() {
    const speedMph = Math.round(Math.abs(g.v) * 2.237);
    let prompt;
    if (g.racing && sim.countdown > 0) {
      const n = Math.ceil(sim.countdown);
      prompt = `🚦 ${n}…  get ready!`;
    } else if (g.racing) {
      prompt = `🏁 RACE · Lap ${Math.min(g.lap + 1, sim.laps)}/${sim.laps} · P${racePosition()}/${aiKarts.length + 1} · ${fmt(g.raceClock)}  ·  last ${fmt(g.lastLap)} · best ${fmt(g.bestLap)}`;
    } else {
      prompt = `🏎 Lap ${fmt(g.lapTime)} · last ${fmt(g.lastLap)} · best ${fmt(g.bestLap)}  ·  R race the house karts · E pit out`;
    }
    return { speedMph, braking: g.braking, prompt };
  }

  function onKeyDown(code) {
    if (!g.active) return;
    if (code === 'Escape' || code === 'KeyE') { exit(); return; }
    if (code === 'KeyR') { startRace(); return; }
  }

  const handlers = { onExit: () => exit(), onRace: () => startRace() };

  return { start, exit, update, updateCamera, onKeyDown, handlers, state, get active() { return g.active; } };
}
