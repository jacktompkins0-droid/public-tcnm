// nyground.js — the ground of New York: real streets instead of one grey slab.
// The plan (nyplan.js) is painted onto a grid, half a metre to the square: sidewalk, asphalt, lawn, the open
// cuts the subway climbs out of, the stair wells. The grid is then turned into a few hundred big slabs (one
// merged mesh per surface), the asphalt 12 cm below the sidewalks so every street has a kerb. On top: lane
// lines, stop lines and crosswalks at every crossing; round the edge a stone quay wall and the sea.
import * as THREE from 'three';
import { CityBatch } from './gfx/city.js';
import { makeWaterMaterial } from './gfx/water.js';
import { NY, GY, SEA_Y, ROAD_Y, WALK_Y, LAND, onLand, EW, NS, SIDEWALK, crossings, trackKind } from './nyplan.js';

const CELL = 0.5, X0 = -244, Z0 = -229, NX = 976, NZ = 1050;
const SEA = 0, PAVE = 1, ROAD = 2, LAWN = 3, GRAVEL = 4, HOLE = 5, PLAZA = 6;
const KIND = { [PAVE]: 'paving', [ROAD]: 'asphalt', [LAWN]: 'lawn', [GRAVEL]: 'gravel', [PLAZA]: 'paving' };
const TOP = { [PAVE]: WALK_Y, [ROAD]: ROAD_Y, [LAWN]: WALK_Y - 0.03, [GRAVEL]: WALK_Y - 0.04, [PLAZA]: WALK_Y };
// (the shared ground textures are grey grain: the colour is given here)
const TINT = { [PAVE]: 0xb4b1a9, [ROAD]: 0x43464b, [LAWN]: 0x4d8a3a, [GRAVEL]: 0x8d8576, [PLAZA]: 0xc2b8a6 };

// lawns: [x0, x1, z0, z1]
const LAWNS = [
  [-69.5, 70.5, -83.5, -12.5],                                              // Central Park
  ...[[-215, -187], [-169, -101], [-83, -13], [5, 104], [122, 146]].map(([a, b]) => [-232, -213, a, b]),   // Hudson River Park
  [-236, -186, 162.5, 254], [-174, -49, 162.5, 254], [-236, -49, 270, 288],  // Battery Park, either side of the ramp
  [-41, 236, 216, 256], [-41, 236, 268, 288], [-41, 21, 122, 186], [101, 178, 122, 186], [182, 210, 169, 186], [226, 236, 169, 256],   // round the runway
];
const PLAZAS = [[-34, 34, 29, 93]];                                         // Times Square

export function buildNyGround(root, { lines = [], holes = [] } = {}) {
  const g = new Uint8Array(NX * NZ);
  const ci = (x) => Math.max(0, Math.min(NX, Math.round((x - X0) / CELL)));
  const cj = (z) => Math.max(0, Math.min(NZ, Math.round((z - Z0) / CELL)));
  const fill = (x0, x1, z0, z1, code, only = -1) => {
    const i0 = ci(x0), i1 = ci(x1), j0 = cj(z0), j1 = cj(z1);
    for (let j = j0; j < j1; j++) for (let i = i0, o = j * NX + i0; i < i1; i++, o++) if (g[o] !== SEA && (only < 0 || g[o] === only)) g[o] = code;
  };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (onLand(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL)) g[j * NX + i] = PAVE;
  for (const r of LAWNS) fill(r[0], r[1], r[2], r[3], LAWN);
  for (const r of PLAZAS) fill(r[0], r[1], r[2], r[3], PLAZA);
  for (const e of EW) fill(e.x0, e.x1, e.z - e.hw, e.z + e.hw, ROAD);
  for (const a of NS) fill(a.x - a.hw, a.x + a.hw, a.z0, a.z1, ROAD);
  for (const a of NS) if (a.median) fill(a.x - a.median[2], a.x + a.median[2], a.median[0], a.median[1], LAWN);
  fill(-164, 202, 259, 265, GRAVEL);                                        // the A Train's ballast along the shore
  // the open cuts: a slot wherever a line is between the street and its tunnel
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  for (const ln of lines) {
    const T = ln.table;
    for (let s = 0; s < T.L; s += 0.4) {
      T.posAt(s, p); T.posAt(Math.min(T.L - 0.01, s + 1), q);
      if (trackKind(p.y, (q.y - p.y) / 1) !== 'cut') continue;
      const x = p.x - NY.x, z = p.z - NY.z;
      fill(x - 2.75, x + 2.75, z - 0.3, z + 0.3, HOLE);                     // (every ramp runs north-south)
    }
  }
  for (const h of holes) fill(h[0], h[1], h[2], h[3], HOLE);

  // ---- the grid as big slabs ----
  const B = new CityBatch();
  const done = new Uint8Array(NX * NZ);
  let slabs = 0;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const o = j * NX + i, c = g[o];
    if (done[o] || c === SEA || c === HOLE) continue;
    let w = 1; while (i + w < NX && g[o + w] === c && !done[o + w]) w++;
    let h = 1;
    grow: for (; j + h < NZ; h++) { const r = (j + h) * NX + i; for (let k = 0; k < w; k++) if (g[r + k] !== c || done[r + k]) break grow; }
    for (let b = 0; b < h; b++) done.fill(1, (j + b) * NX + i, (j + b) * NX + i + w);
    const ww = w * CELL, hh = h * CELL;
    B.box(KIND[c], ww, 1.7, hh, NY.x + X0 + i * CELL + ww / 2, TOP[c] - 0.85, NY.z + Z0 + j * CELL + hh / 2, { color: TINT[c] });
    slabs++;
  }

  // ---- paint on the asphalt ----
  const Y = ROAD_Y + 0.012, WHITE = 0xe6e4dc, YEL = 0xe0b020;
  const mark = (x0, x1, z0, z1, color = WHITE) => B.box('matte', x1 - x0, 0.02, z1 - z0, NY.x + (x0 + x1) / 2, Y, NY.z + (z0 + z1) / 2, { color });
  const xs = crossings();
  // lane lines along each street, broken at the crossings
  const gaps = (st, ew) => xs.filter((c) => (ew ? c.e : c.a) === st).map((c) => (ew ? [c.a.x - c.a.hw - 7, c.a.x + c.a.hw + 7] : [c.e.z - c.e.hw - 7, c.e.z + c.e.hw + 7])).sort((a, b) => a[0] - b[0]);
  const spans = (a, b, gp) => { const out = []; let t = a; for (const [g0, g1] of gp) { if (g0 > t) out.push([t, Math.min(b, g0)]); t = Math.max(t, g1); } if (t < b) out.push([t, b]); return out.filter((s) => s[1] - s[0] > 2); };
  for (const e of EW) for (const [a, b] of spans(e.x0, e.x1, gaps(e, true))) { mark(a, b, e.z - 0.22, e.z - 0.1, YEL); mark(a, b, e.z + 0.1, e.z + 0.22, YEL); }
  for (const a of NS) for (const [s0, s1] of spans(a.z0, a.z1, gaps(a, false))) {
    if (!a.median) { mark(a.x - 0.22, a.x - 0.1, s0, s1, YEL); mark(a.x + 0.1, a.x + 0.22, s0, s1, YEL); continue; }
    for (const sd of [-1, 1]) {
      const mid = a.x + sd * (a.median[2] + a.hw) / 2;
      for (let z = s0 + 1; z < s1 - 3; z += 9) mark(mid - 0.07, mid + 0.07, z, z + 3);                    // two lanes each way
      const inMed = Math.max(s0, a.median[0]), outMed = Math.min(s1, a.median[1]);
      if (outMed > inMed) mark(a.x + sd * (a.median[2] + 0.35) - 0.07, a.x + sd * (a.median[2] + 0.35) + 0.07, inMed, outMed, YEL);
      if (s0 < a.median[0]) mark(a.x + sd * 0.16 - 0.06, a.x + sd * 0.16 + 0.06, s0, Math.min(s1, a.median[0]), YEL);
      if (s1 > a.median[1]) mark(a.x + sd * 0.16 - 0.06, a.x + sd * 0.16 + 0.06, Math.max(s0, a.median[1]), s1, YEL);
    }
  }
  // crosswalks (zebra bars) and stop lines on every arm of every crossing
  for (const c of xs) {
    const { a, e } = c;
    for (const [has, sd] of [[c.north, -1], [c.south, 1]]) {
      if (!has) continue;
      const z = e.z + sd * (e.hw + 2.6);
      const med = a.median && z > a.median[0] && z < a.median[1] ? a.median[2] : 0;
      for (let x = a.x - a.hw + 0.5; x < a.x + a.hw - 0.6; x += 1.25) if (Math.abs(x + 0.3 - a.x) > med) mark(x, x + 0.6, z - 1.5, z + 1.5);
      mark(a.x - a.hw + 0.2, a.x + a.hw - 0.2, z + sd * 2.6 - 0.2, z + sd * 2.6 + 0.2);
    }
    for (const [has, sd] of [[c.west, -1], [c.east, 1]]) {
      if (!has) continue;
      const x = a.x + sd * (a.hw + 2.6);
      for (let z = e.z - e.hw + 0.5; z < e.z + e.hw - 0.6; z += 1.25) mark(x - 1.5, x + 1.5, z, z + 0.6);
      mark(x + sd * 2.6 - 0.2, x + sd * 2.6 + 0.2, e.z - e.hw + 0.2, e.z + e.hw - 0.2);
    }
  }

  // ---- the quay wall round the island: granite coping, a face down into the water ----
  const STONE = 0x8d8a84, COPE = 0xa9a59c;
  const wall = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), ns = Math.abs(x1 - x0) < 0.01;
    B.box('matte', ns ? 0.9 : len + 0.9, 2.6, ns ? len + 0.9 : 0.9, NY.x + (x0 + x1) / 2, GY - 1.25, NY.z + (z0 + z1) / 2, { color: STONE });
    B.box('matte', ns ? 1.3 : len + 1.3, 0.22, ns ? len + 1.3 : 1.3, NY.x + (x0 + x1) / 2, WALK_Y + 0.1, NY.z + (z0 + z1) / 2, { color: COPE });
  };
  const L = LAND;
  wall(L.x0, L.z0, L.x1, L.z0); wall(L.x1, L.z0, L.x1, L.zSouth); wall(L.x1, L.zSouth, L.xSouth, L.zSouth); wall(L.xSouth, L.zSouth, L.xSouth, L.z1);
  wall(L.xSouth, L.z1, L.x0, L.z1); wall(L.x0, L.z1, L.x0, L.z0);

  const grp = B.build();
  grp.name = 'ny-ground';
  root.add(grp);

  // ---- the sea: a ring round the island (not under it: the subway's open cuts go below sea level) ----
  const ring = (y) => {
    const pos = [], nor = [], uv = [];
    for (const [x0, x1, z0, z1] of [[-760, L.x0 + 0.4, -750, 810], [L.xSouth - 0.4, 800, -750, 810], [L.x0 + 0.4, L.xSouth - 0.4, -750, L.z0 + 0.4], [L.x0 + 0.4, L.xSouth - 0.4, L.z1 - 0.4, 810], [L.x1 - 0.4, L.xSouth - 0.4, L.z0 + 0.4, L.zSouth + 0.4]]) {
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { pos.push(NY.x + x, y, NY.z + z); nor.push(0, 1, 0); uv.push(x / 40, z / 40); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  };
  const sea = new THREE.Mesh(ring(SEA_Y), makeWaterMaterial({ color: 0x2c5f78, opacity: 0.95, scale: 3.2, strength: 0.6, flow: 0.5 }));
  sea.receiveShadow = true; sea.userData.noCull = true; sea.name = 'ny-sea';
  root.add(sea);
  // the sea bed, so the water has something dark under it
  const bed = new THREE.Mesh(ring(SEA_Y - 2.2), new THREE.MeshLambertMaterial({ color: 0x1b3a44 }));
  bed.name = 'ny-seabed';
  root.add(bed);
  return { slabs, sidewalk: SIDEWALK };
}
