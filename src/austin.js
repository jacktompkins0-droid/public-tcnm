// austin.js — downtown Austin.
// A tight street grid packed shoulder to shoulder with buildings, with the
// railroad running right through the middle of it between the facades (the
// way the real line threads downtown), the Capitol at the head of Congress
// Avenue, a strip of old brick shopfronts along 6th Street and Lady Bird Lake
// along the south edge. The grid itself is AUSTIN_GRID in route.js; roads.js
// runs the traffic and finds the rail crossings, crossings.js builds them.
//
// Everything here is batched (gfx/city.js CityBatch): the whole district is
// about fifteen meshes however many buildings it holds.
import * as THREE from 'three';
import { mulberry32, clamp } from './util.js';
import { SITES, AUSTIN_GRID, AIRPORTS, ROADS } from './route.js';
import { addBlocker, railsNear } from './world.js';
import { CityBatch, SIGN_COUNT } from './gfx/city.js';
import { broadleafGeometry, broadleafGeometryLow, treeField } from './gfx/trees.js';
import { makeWaterMaterial } from './gfx/water.js';
import { addNightLamp } from './nightlife.js';

const G = SITES.austin.ground;
const { avenues: AV, streets: ST, cross: CROSS, rail: RAIL, roadHalf: RH, walk: SW } = AUSTIN_GRID;
const ROW = RH + SW;                                         // half a street, kerb to building line
const XW = AV[0] - ROW, XE = AV[AV.length - 1] + ROW;        // the grid's west and east edges
const ZN = ST[0] - ROW, ZS = ST[ST.length - 1] + ROW;        // …and north and south
const AVE_TOP = G + 0.10, ST_TOP = G + 0.13, WALK_TOP = G + 0.28;
const FLOOR = 3.5;

const C = {
  asphalt: 0x62656b, walk: 0xdedcd4, kerb: 0x9a9891, yellow: 0xe2b93b, white: 0xecece6,
  gravel: 0xa39887, lawn: 0x86b05c, plaza: 0xe6dfd0, pole: 0x2a2d31, trim: 0xb9bdc2, roof: 0x55585c,
};
const GLASS_TINTS = [0xdfeaf2, 0xbcd8ee, 0xcfe0d8, 0xf2e6d2, 0xa9cdea, 0xd8e2ea, 0x9fb8c8, 0xe8d8c0, 0xc4d6c8];
const OFFICE_TINTS = [0xfff4e2, 0xe9eef2, 0xf6ead8, 0xdfe6ea, 0xd9cdb8, 0xcfc8ba, 0xf0e4d4];
const BRICK_TINTS = [0xffffff, 0xe8d2c0, 0xd9b8a0, 0xcdb4a4, 0xf0e0d0, 0xb89888, 0xe6c8b0, 0xa8a09a];
const AWNING = [0xa8322a, 0x1f5d46, 0x234a7c, 0xd9a521, 0x2b2b2e, 0xc75c2a, 0x6a2f5e, 0xe8e2d0];

// places no building may stand: the subway entrances and their forecourts, the
// car factory, the station forecourt, the Capitol grounds and the park
const KEEP = [
  { x0: 1691, z0: 507, x1: 1709, z1: 530, plaza: true },     // (the old Austin Downtown subway entrance: the line moved north in Dec 2026; kept as a little square so the lots stay as they were)
  { x0: 2001, z0: 574, x1: 2020, z1: 592, plaza: true },     // East End subway entrance (was called Capitol)
  { x0: 1843, z0: 631, x1: 1862, z1: 649, plaza: true },     // Congress Avenue subway entrance (was Riverside)
  { x0: 1456, z0: 574, x1: 1513, z1: 596, plaza: true },     // West End subway entrance (was Stadium)
  { x0: 1436, z0: 384, x1: 1513, z1: 452 },                  // the car factory
  { x0: 1637.5, z0: 372, x1: 1673, z1: 433 },                // station forecourt
  { x0: 1747, z0: 347, x1: 1909, z1: 433 },                  // Capitol grounds
  { x0: 1687, z0: 619, x1: 1733, z1: 657 },                  // Republic Square park
  { x0: 1923, z0: 671, x1: 1987, z1: 713 },                  // the Four Seasons Hotel's whole block (fourseasons.js)
  { x0: 1999, z0: 668, x1: 2053, z1: 716 },                  // the Grand Prix Plaza (f1delivery.js, f1garages.js)
];
// (9 Dec 2026) blocks another file builds on WITHOUT a KEEP entry: a new KEEP entry changes how the lots are carved,
// which moves the seeded random numbers and so every building after it and which store each walk-in shop gets. Lots in
// these blocks are still worked out (the random numbers stay in step) but drawn into NULL_B, with no blocker. A walk-in
// shop lot in one stays in AUSTIN_SHOP_LOTS marked `gone` (so every other shop keeps the store it had) and is not built.
export const OWN_BLOCKS = [
  { x0: 1843, z0: 671, x1: 1909, z1: 713, name: 'Hill Country Fellowship (church.js)' },
  { x0: 1747, z0: 619, x1: 1829, z1: 657, name: 'Rosso Racing Lounge' },   // west of Congress, facing Republic Square (ferrarilounge.js)
  { x0: 1923, z0: 347, x1: 1987, z1: 433, name: 'Robotaxi Garage (robotaxigarage.js)' },   // east of the Capitol grounds
  // the one lot (x 1939.8..1960.6, z 639..657) where the Four Seasons subway entrance comes up, across the street from
  // the hotel: paved as a little square (plaza: true)
  { x0: 1941, z0: 641, x1: 1959, z1: 655, name: 'Four Seasons subway entrance (subwayplan.js)', plaza: true },
];
// every lot as it was carved (for tools and for files that need to know what stands where): { x0, z0, x1, z1, own, built }
export const AUSTIN_LOTS = [];
const ownBlock = (x, z) => OWN_BLOCKS.find((k) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1);
// spots kept free of street lamps (a building's front door): a lamp that would stand there moves 6 m along the kerb
export const LAMP_CLEAR = [{ x0: 1742, z0: 634, x1: 1750, z1: 642, name: 'Rosso Racing Lounge red carpet' }];
const lampClear = (x, z) => LAMP_CLEAR.some((k) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1);

// (5 Dec 2026) walk-in shops: chosen street-front lots get a real ground floor you can walk into (austinshops.js builds
// the shop: glass front, shelves, till); the building here starts above it. Filled while buildAustin runs.
export const AUSTIN_SHOP_LOTS = [];
export const SHOP_STOREY = 4.65;                             // the shop's floor-to-ceiling plus its roof slab: the building starts here
const NULL_B = { box() {}, sign() {}, geo() {}, facade() {} }; // (draws nothing: keeps the seeded random numbers in step on a shop lot)
// which side of a lot can be a walk-in shop's front, or null. Low and mid-rise buildings only, deep and wide enough
// for a shelf, a till and room to walk round.
function shopFront(lot, h, cell) {
  if (cell.edge || h >= 50) return null;
  const w = lot.x1 - lot.x0, d = lot.z1 - lot.z0;
  let best = null, bl = 0;
  for (const k of 'snew') {
    if (!lot.open[k] || lot.rail[k]) continue;
    const len = k === 'n' || k === 's' ? w : d, deep = k === 'n' || k === 's' ? d : w;
    if (len < 8.5 || len > 30 || deep < 10) continue;
    if (len > bl + 0.5) { best = k; bl = len; }
  }
  return best;
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];
const round35 = (h) => Math.max(FLOOR * 2, Math.round(h / FLOOR) * FLOOR);

// --- how close is the railway? ---------------------------------------------------
const _tn = new THREE.Vector3();
function railGap(x, z, R = 16) {
  let best = Infinity;
  for (const e of railsNear(x, z, R)) {
    e.t.tanAt(e.s, _tn);
    const l = Math.hypot(_tn.x, _tn.z) || 1;
    const across = Math.abs((x - e.x) * _tn.z - (z - e.z) * _tn.x) / l;
    const along = Math.abs((x - e.x) * _tn.x + (z - e.z) * _tn.z) / l;
    const d = along > 5 ? e.d : across;       // past the end of a track: plain distance
    if (d < best) best = d;
  }
  return best;
}
// is every part of this rectangle at least `gap` from the nearest track centre line?
// (5 Dec 2026) a lot must also keep off the country roads that run through town (the highway on West Avenue ran
// through a building at x 1458): no part of it within `gap` of a road's centre line. City streets are the grid itself.
function clearOfRoads(x0, z0, x1, z1, gap) {
  for (const road of ROADS) {
    if (road.city) continue;
    const P = road.points;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      if (Math.max(a[0], b[0]) < x0 - gap || Math.min(a[0], b[0]) > x1 + gap || Math.max(a[1], b[1]) < z0 - gap || Math.min(a[1], b[1]) > z1 + gap) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (let d = 0; d <= L; d += 2) {
        const x = a[0] + (b[0] - a[0]) * d / L, z = a[1] + (b[1] - a[1]) * d / L;
        const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
        if (Math.hypot(dx, dz) < gap) return false;
      }
    }
  }
  return true;
}
function clearOfRails(x0, z0, x1, z1, gap) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 3)), nz = Math.max(1, Math.ceil((z1 - z0) / 3));
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      if (railGap(x0 + (x1 - x0) * i / nx, z0 + (z1 - z0) * j / nz, gap + 6) < gap) return false;
    }
  }
  return true;
}

// keep clear of the Austin Municipal runway and its approach
const FIELD = AIRPORTS.find((a) => a.id === 'austin');
function nearAirfield(x, z) {
  if (!FIELD) return false;
  const dx = x - FIELD.x, dz = z - FIELD.z;
  const c = Math.cos(FIELD.yaw), s = Math.sin(FIELD.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;          // field-local: +Z along the runway
  return lx > -58 && lx < 150 && Math.abs(lz) < 185;
}

// --- street layout -----------------------------------------------------------------
function layout() {
  const ew = [];
  for (const z of ST) {
    const x0 = XW;
    if (CROSS.includes(z)) { ew.push({ z, x0, x1: XE, crossing: true }); continue; }
    // the other streets stop short of the tracks on each side
    let a = x0, dead0 = false;
    for (const [lo, hi] of RAIL) {
      ew.push({ z, x0: a, x1: lo - 2.5, dead0, dead1: true });
      a = hi + 2.5; dead0 = true;
    }
    ew.push({ z, x0: a, x1: XE, dead0, dead1: false });
  }
  const ns = AV.map((x) => ({ x, z0: x === AUSTIN_GRID.congress ? ST[1] - ROW : ZN, z1: ZS }));
  return { ew, ns };
}

// what is left of [a, b] after cutting out the ranges in `cuts`
function spans(a, b, cuts) {
  const cs = cuts.filter((c) => c[1] > a && c[0] < b).sort((p, q) => p[0] - q[0]);
  const out = [];
  let from = a;
  for (const [c0, c1] of cs) {
    if (c0 - from > 0.6) out.push([from, c0]);
    from = Math.max(from, c1);
  }
  if (b - from > 0.6) out.push([from, b]);
  return out;
}

function buildStreets(B, L, walks) {
  const ewAt = (z, x) => L.ew.some((s) => s.z === z && x > s.x0 - 0.01 && x < s.x1 + 0.01);
  const nsAt = (x, z) => L.ns.some((a) => a.x === x && z > a.z0 - 0.01 && z < a.z1 + 0.01);

  // roadways (avenues a hair lower, so the two never fight where they cross)
  for (const a of L.ns) B.box('asphalt', 2 * RH, 0.2, a.z1 - a.z0, a.x, AVE_TOP - 0.1, (a.z0 + a.z1) / 2, { color: C.asphalt });
  for (const s of L.ew) B.box('asphalt', s.x1 - s.x0, 0.2, 2 * RH, (s.x0 + s.x1) / 2, ST_TOP - 0.1, s.z, { color: C.asphalt });

  // sidewalks with a stone kerb, cut wherever another street (or the railway) comes through
  const strip = (dir, c, p0, p1, side) => {
    const len = p1 - p0, mid = (p0 + p1) / 2;
    const k = c - side * (SW / 2 - 0.11);                    // kerb line, on the road side
    if (dir === 'ns') {
      B.box('paving', SW, 0.34, len, c, WALK_TOP - 0.17, mid, { color: C.walk });
      B.box('matte', 0.22, 0.35, len, k, WALK_TOP - 0.17, mid, { color: C.kerb });
    } else {
      B.box('paving', len, 0.34, SW, mid, WALK_TOP - 0.17, c, { color: C.walk });
      B.box('matte', len, 0.35, 0.22, mid, WALK_TOP - 0.17, k, { color: C.kerb });
    }
    walks.push({ dir, c, p0, p1, side });
  };
  for (const a of L.ns) for (const side of [-1, 1]) {
    const cuts = [];
    for (const z of ST) if (z >= a.z0 - 1 && z <= a.z1 + 1 && ewAt(z, a.x + side * (ROW + 1))) cuts.push([z - ROW, z + ROW]);
    if (side < 0 && a.x === AV[0]) for (const z of AUSTIN_GRID.westExits) cuts.push([z - 4.4, z + 4.4]);     // the highway comes in here
    for (const [p0, p1] of spans(a.z0, a.z1, cuts)) strip('ns', a.x + side * (RH + SW / 2), p0, p1, side);
  }
  for (const s of L.ew) for (const side of [-1, 1]) {
    const cuts = [];
    for (const x of AV) if (x >= s.x0 - 1 && x <= s.x1 + 1 && nsAt(x, s.z + side * (ROW + 1))) cuts.push([x - ROW, x + ROW]);
    if (s.crossing) for (const [lo, hi] of RAIL) cuts.push([lo - 4.5, hi + 4.5]);
    if (side < 0 && s.z === ST[0]) for (const x of AUSTIN_GRID.northExits) cuts.push([x - RH - 0.6, x + RH + 0.6]);
    for (const [p0, p1] of spans(s.x0, s.x1, cuts)) strip('ew', s.z + side * (RH + SW / 2), p0, p1, side);
  }
  // the corner squares where two sidewalks meet
  for (const a of L.ns) for (const z of ST) {
    if (z < a.z0 - 1 || z > a.z1 + 1) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (ewAt(z, a.x + sx * (ROW + 1)) && nsAt(a.x, z + sz * (ROW + 1))) {
        B.box('paving', SW, 0.34, SW, a.x + sx * (RH + SW / 2), WALK_TOP - 0.17, z + sz * (RH + SW / 2), { color: C.walk });
      }
    }
  }

  // paint: zebra crossings on every arm of every junction, dashed centre lines between
  const zebra = (x, z, alongX, top) => {
    for (let k = -3; k <= 3; k++) {
      if (alongX) B.box('matte', 2.6, 0.02, 0.55, x, top + 0.012, z + k * 1.05, { color: C.white });
      else B.box('matte', 0.55, 0.02, 2.6, x + k * 1.05, top + 0.012, z, { color: C.white });
    }
  };
  for (const a of L.ns) for (const z of ST) {
    if (z < a.z0 - 1 || z > a.z1 + 1) continue;
    if (ewAt(z, a.x - ROW - 1)) zebra(a.x - RH - 1.7, z, true, ST_TOP);
    if (ewAt(z, a.x + ROW + 1)) zebra(a.x + RH + 1.7, z, true, ST_TOP);
    if (nsAt(a.x, z - ROW - 1)) zebra(a.x, z - RH - 1.7, false, AVE_TOP);
    if (nsAt(a.x, z + ROW + 1)) zebra(a.x, z + RH + 1.7, false, AVE_TOP);
  }
  for (const a of L.ns) {
    const cuts = ST.filter((z) => z >= a.z0 - 1 && z <= a.z1 + 1).map((z) => [z - ROW - 1.5, z + ROW + 1.5]);
    for (const [p0, p1] of spans(a.z0, a.z1, cuts)) {
      for (let d = p0 + 2; d < p1 - 3; d += 6.5) B.box('matte', 0.16, 0.02, 2.6, a.x, AVE_TOP + 0.012, d + 1.3, { color: C.yellow });
    }
  }
  for (const s of L.ew) {
    const cuts = AV.filter((x) => x >= s.x0 - 1 && x <= s.x1 + 1).map((x) => [x - ROW - 1.5, x + ROW + 1.5]);
    for (const [lo, hi] of RAIL) cuts.push([lo - 13, hi + 13]);
    for (const [p0, p1] of spans(s.x0, s.x1, cuts)) {
      for (let d = p0 + 2; d < p1 - 3; d += 6.5) B.box('matte', 2.6, 0.02, 0.16, d + 1.3, ST_TOP + 0.012, s.z, { color: C.yellow });
    }
  }

  // where a street stops at the railway: a striped barrier, then a wall along the tracks
  for (const s of L.ew) {
    for (const [dead, x, dir] of [[s.dead0, s.x0, 1], [s.dead1, s.x1, -1]]) {
      if (!dead) continue;
      const bx = x + dir * 0.9;
      for (let k = 0; k < 7; k++) {
        B.box('matte', 0.16, 0.5, 1.1, bx, ST_TOP + 0.95, s.z - RH + 0.65 + k * 1.12, { color: k % 2 ? 0xf2f2ee : 0xc9241c });
      }
      for (const pz of [-RH + 0.3, 0, RH - 0.3]) B.box('metal', 0.14, 1.3, 0.14, bx, ST_TOP + 0.65, s.z + pz, { color: 0x8a8f96 });
      B.box('matte', 0.35, 1.5, 2 * ROW, x - dir * 2.3, G + 0.75, s.z, { color: 0x9c9a94 });      // trackside wall
    }
  }
}

// --- lots ----------------------------------------------------------------------------
// cut a keep-out rectangle out of a block, leaving up to four smaller rectangles
function carve(r, k) {
  if (k.x1 <= r.x0 + 0.5 || k.x0 >= r.x1 - 0.5 || k.z1 <= r.z0 + 0.5 || k.z0 >= r.z1 - 0.5) return [r];
  const out = [];
  const ix0 = Math.max(r.x0, k.x0), ix1 = Math.min(r.x1, k.x1), iz0 = Math.max(r.z0, k.z0), iz1 = Math.min(r.z1, k.z1);
  if (ix0 - r.x0 > 7) out.push({ ...r, x1: ix0 });
  if (r.x1 - ix1 > 7) out.push({ ...r, x0: ix1 });
  if (iz0 - r.z0 > 7) out.push({ ...r, x0: ix0, x1: ix1, z1: iz0 });
  if (r.z1 - iz1 > 7) out.push({ ...r, x0: ix0, x1: ix1, z0: iz1 });
  return out;
}
// split a rectangle into building lots that fill it completely
function subdivide(r, rng, out, max, min = 11) {
  const w = r.x1 - r.x0, d = r.z1 - r.z0;
  const lim = max * (0.72 + rng() * 0.56);
  if ((w <= lim && d <= lim) || (w < min * 2 && d < min * 2)) { out.push(r); return; }
  if ((w >= d && w >= min * 2) || d < min * 2) {
    const c = r.x0 + clamp(w * (0.36 + rng() * 0.28), min, w - min);
    subdivide({ ...r, x1: c }, rng, out, max, min);
    subdivide({ ...r, x0: c }, rng, out, max, min);
  } else {
    const c = r.z0 + clamp(d * (0.36 + rng() * 0.28), min, d - min);
    subdivide({ ...r, z1: c }, rng, out, max, min);
    subdivide({ ...r, z0: c }, rng, out, max, min);
  }
}
// which sides of each lot have no neighbour built against them
function openSides(lots) {
  const touch = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0) > 1.5;
  for (const a of lots) {
    a.open = { n: true, s: true, e: true, w: true };
    for (const b of lots) {
      if (a === b) continue;
      if (Math.abs(a.x1 - b.x0) < 0.4 && touch(a.z0, a.z1, b.z0, b.z1)) a.open.e = false;
      if (Math.abs(a.x0 - b.x1) < 0.4 && touch(a.z0, a.z1, b.z0, b.z1)) a.open.w = false;
      if (Math.abs(a.z1 - b.z0) < 0.4 && touch(a.x0, a.x1, b.x0, b.x1)) a.open.s = false;
      if (Math.abs(a.z0 - b.z1) < 0.4 && touch(a.x0, a.x1, b.x0, b.x1)) a.open.n = false;
    }
    a.rail = { e: RAIL.some((q) => Math.abs(a.x1 - q[0]) < 0.6), w: RAIL.some((q) => Math.abs(a.x0 - q[1]) < 0.6) };
  }
}

// --- buildings -------------------------------------------------------------------------
function roofClutter(B, cx, cz, w, d, y, rng) {
  const n = 1 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    B.box('metal', 1.6 + rng() * 1.8, 1.1 + rng() * 0.7, 1.6 + rng() * 1.8,
      cx + (rng() - 0.5) * Math.max(0, w - 5), y + 0.65, cz + (rng() - 0.5) * Math.max(0, d - 5), { color: 0x9aa0a6 });
  }
  if (w > 9 && d > 9 && rng() < 0.55) {                       // stair bulkhead
    B.box('matte', 3, 2.6, 4, cx + (rng() - 0.5) * (w - 7), y + 1.3, cz + (rng() - 0.5) * (d - 8), { color: 0x7d7a74 });
  }
  if (w > 12 && d > 12 && rng() < 0.2) {                      // rooftop water tank on legs
    const tx = cx + (rng() - 0.5) * (w - 9), tz = cz + (rng() - 0.5) * (d - 9);
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box('metal', 0.16, 2.2, 0.16, tx + ax * 1.05, y + 1.1, tz + az * 1.05, { color: 0x4a4d52 });
    B.geo('matte', TANK, tx, y + 3.5, tz, { color: 0x7a573a });
    B.geo('matte', TANK_CAP, tx, y + 5.25, tz, { color: 0x5a4028 });
  }
}
const TANK = new THREE.CylinderGeometry(1.55, 1.55, 2.6, 16);
const TANK_CAP = new THREE.ConeGeometry(1.75, 0.9, 16);

function awnings(B, cx, cz, w, d, sides, rng, n) {
  for (const k of sides) {
    const len = (k === 'n' || k === 's') ? w : d;
    const count = Math.max(1, Math.floor(len / 6.5));
    const col = AWNING[(n * 3 + k.charCodeAt(0)) % AWNING.length];
    for (let i = 0; i < count; i++) {
      if (rng() < 0.22) continue;
      const a = -len / 2 + (i + 0.5) * (len / count), aw = Math.min(5.2, len / count - 1.1);
      if (aw < 1.6) continue;
      if (k === 's') B.box('matte', aw, 0.1, 1.6, cx + a, G + 3.3, cz + d / 2 + 0.85, { color: col, rx: 0.32 });
      else if (k === 'n') B.box('matte', aw, 0.1, 1.6, cx + a, G + 3.3, cz - d / 2 - 0.85, { color: col, rx: -0.32 });
      else if (k === 'e') B.box('matte', 1.6, 0.1, aw, cx + w / 2 + 0.85, G + 3.3, cz + a, { color: col, rz: -0.32 });
      else B.box('matte', 1.6, 0.1, aw, cx - w / 2 - 0.85, G + 3.3, cz + a, { color: col, rz: 0.32 });
    }
  }
}
function shopSigns(B, cx, cz, w, d, sides, rng, chance) {
  for (const k of sides) {
    const len = (k === 'n' || k === 's') ? w : d;
    if (len < 7 || rng() > chance) continue;
    const sw = Math.min(5.4, len * 0.62), a = (rng() - 0.5) * Math.max(0, len - sw - 1.5);
    const y = G + 4.85, idx = Math.floor(rng() * SIGN_COUNT);
    if (k === 's') B.sign(idx, sw, 1.05, cx + a, y, cz + d / 2 + 0.2, 0);
    else if (k === 'n') B.sign(idx, sw, 1.05, cx + a, y, cz - d / 2 - 0.2, Math.PI);
    else if (k === 'e') B.sign(idx, sw, 1.05, cx + w / 2 + 0.2, y, cz + a, Math.PI / 2);
    else B.sign(idx, sw, 1.05, cx - w / 2 - 0.2, y, cz + a, -Math.PI / 2);
  }
}

// One building on one lot. h decides what it is: a glass tower on a podium, a
// mid-rise block, or a two/three-storey brick shopfront.
function addBuilding(B, lot, h, rng, n, flavour, own = false) {
  const gap = 0.1;                                            // a hand's width off each party wall
  const x0 = lot.x0 + (lot.open.w ? 0 : gap), x1 = lot.x1 - (lot.open.e ? 0 : gap);
  const z0 = lot.z0 + (lot.open.n ? 0 : gap), z1 = lot.z1 - (lot.open.s ? 0 : gap);
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  // shopfronts on every side that faces a street or a square (not the tracks)
  let shop = '';
  for (const k of 'nsew') if (lot.open[k] && !(lot.rail[k])) shop += k;
  const variant = n % 3;

  if (h >= 50) {
    // --- tower: podium filling the lot, a slimmer shaft, maybe a set-back, a crown
    const stone = rng() < 0.22;
    const style = stone ? 'office' : 'glass';
    const tint = pick(stone ? OFFICE_TINTS : GLASS_TINTS, rng);
    const ph = FLOOR * (3 + (n % 2));
    B.facade('office', (n + 1) % 3, w, ph, d, cx, G, cz, { tint: pick(OFFICE_TINTS, rng), roof: 0x8a8d90 });
    if (shop) B.facade('shop', variant, w + 0.24, 4.2, d + 0.24, cx, G, cz, { sides: shop, roof: null });
    B.box('metal', w + 0.5, 0.45, d + 0.5, cx, G + ph + 0.22, cz, { color: C.trim });
    const inset = Math.min(3.2, Math.min(w, d) * 0.13);
    const sw = w - 2 * inset, sd = d - 2 * inset;
    let y = G + ph;
    const setback = h > 82 && rng() < 0.7;
    const h1 = setback ? round35((h - ph) * (0.56 + rng() * 0.18)) : round35(h - ph);
    B.facade(style, variant, sw, h1, sd, cx, y, cz, { tint });
    y += h1;
    let tw = sw, td = sd, tx = cx, tz = cz;
    if (setback) {
      tw = sw * 0.74; td = sd * 0.74;
      tx += (rng() - 0.5) * (sw - tw) * 0.7; tz += (rng() - 0.5) * (sd - td) * 0.7;
      const h2 = round35(h - ph - h1);
      B.box('metal', sw + 0.5, 0.45, sd + 0.5, cx, y + 0.2, cz, { color: C.trim });
      B.facade(style, variant, tw, h2, td, tx, y, tz, { tint });
      y += h2;
    }
    B.box('metal', tw + 0.5, 0.9, td + 0.5, tx, y + 0.45, tz, { color: C.trim });
    const crown = n % 4;
    if (crown === 1) {                                        // stepped crown and mast
      let cw = tw * 0.72, cd = td * 0.72;
      for (let i = 0; i < 3; i++) {
        const ch = FLOOR * (i === 2 ? 2 : 1);
        B.facade(style, variant, cw, ch, cd, tx, y, tz, { tint });
        y += ch; cw *= 0.64; cd *= 0.64;
      }
      B.geo('metal', MAST, tx, y + h * 0.09, tz, { color: C.trim, sy: h * 0.18 });
      y += h * 0.18;
    } else if (crown === 2) {                                 // slab fin
      B.box('metal', tw * 0.14, h * 0.13, td * 0.92, tx + tw * 0.3, y + h * 0.065, tz, { color: C.trim });
      y += h * 0.13;
    } else {                                                  // mechanical penthouse (and a spire on some)
      B.box('matte', tw * 0.52, 2.8, td * 0.52, tx, y + 1.4, tz, { color: C.roof });
      for (let i = 0; i < 3; i++) B.box('metal', 1.9, 1.2, 1.9, tx + (rng() - 0.5) * tw * 0.75, y + 0.6, tz + (rng() < 0.5 ? -1 : 1) * td * 0.37, { color: 0x9aa0a6 });
      y += 2.8;
      if (crown === 3) { B.geo('metal', MAST, tx, y + h * 0.08, tz, { color: C.trim, sy: h * 0.16 }); y += h * 0.16; }
    }
    B.box('glow', 0.7, 0.7, 0.7, tx, y + 0.35, tz, { color: 0xff4a3a });       // aircraft warning light
    if (!own) addBlocker(cx, cz, 0, w / 2, d / 2, G + ph + h1, G - 1.5);
    return y - G;
  }

  // --- mid-rise or low-rise
  const low = h < 16;
  const r = rng();
  let style, tint;
  if (flavour === 'old' || (low && r < 0.75) || (!low && r < 0.3)) { style = 'brick'; tint = pick(BRICK_TINTS, rng); }
  else if (r < 0.78) { style = 'office'; tint = pick(OFFICE_TINTS, rng); }
  else { style = 'glass'; tint = pick(GLASS_TINTS, rng); }
  const front = lot.shopFront, S0 = front ? SHOP_STOREY : 0;
  B.facade(style, variant, w, h - S0, d, cx, G + S0, cz, { tint, roof: style === 'brick' ? 0x4a4744 : C.roof });
  if (shop) {
    const band = front ? shop.replace(front, '') : shop;     // (a walk-in shop's own glass front is austinshops.js's)
    if (band) B.facade('shop', (n + 2) % 3, w + 0.24, 4.2, d + 0.24, cx, G, cz, { sides: band, roof: null });
    if (low || rng() < 0.5) awnings(front ? NULL_B : B, cx, cz, w, d, shop, rng, n);
    shopSigns(front ? NULL_B : B, cx, cz, w, d, shop, rng, low ? 0.9 : 0.55);
  }
  if (front) AUSTIN_SHOP_LOTS.push({ x0, x1, z0, z1, front, h, old: flavour === 'old', style, ...(own ? { gone: true } : {}) });   // (gone: listed so every other shop keeps its store; austinshops.js builds nothing there)
  // cornice / parapet; old brick fronts get a taller false front on the street side
  B.box(style === 'brick' ? 'matte' : 'metal', w + 0.45, 0.7, d + 0.45, cx, G + h + 0.35, cz, { color: style === 'brick' ? 0x6e625a : C.trim });
  if (style === 'brick' && low && shop) {
    const k = shop[0];
    if (k === 's' || k === 'n') B.box('matte', w * 0.6, 1.3, 0.5, cx, G + h + 1.3, cz + (k === 's' ? 1 : -1) * (d / 2 - 0.05), { color: 0x6e625a });
    else B.box('matte', 0.5, 1.3, d * 0.6, cx + (k === 'e' ? 1 : -1) * (w / 2 - 0.05), G + h + 1.3, cz, { color: 0x6e625a });
  }
  roofClutter(B, cx, cz, w, d, G + h + 0.1, rng);
  if (!own) addBlocker(cx, cz, 0, w / 2, d / 2, G + h, front ? G + SHOP_STOREY - 0.2 : G - 1.5);   // (a shop's own walls block its ground floor)
  return h;
}
const MAST = new THREE.CylinderGeometry(0.1, 0.42, 1, 8);

// how tall should a building here be? A peaked skyline over the middle of town,
// solid walls of mid-rises along the tracks, low buildings round the edges.
function heightFor(cx, cz, lot, rng, o) {
  const d = Math.hypot((cx - 1806) / 1.3, cz - 590);
  const core = Math.exp(-(d * d) / (150 * 150));
  const area = (lot.x1 - lot.x0) * (lot.z1 - lot.z0);
  let h;
  if (o.old) return FLOOR * (2 + Math.floor(rng() * 2)) + 0.5;
  if (!o.edge && area > 330 && rng() < core * 0.9) h = 52 + core * 92 * (0.5 + rng() * 0.62);
  else h = 9 + core * 36 * (0.45 + rng()) + rng() * 9;
  if (lot.rail.e || lot.rail.w) h = Math.max(h, 17 + rng() * 21);
  if (o.edge) h = Math.min(h, 7.5 + rng() * 13);
  return round35(h);
}

// --- the Capitol -----------------------------------------------------------------------
function gable(w, h, d) {                                     // a triangular prism: ridge along z
  const x = w / 2, z = d / 2;
  const v = [
    -x, 0, z, x, 0, z, 0, h, z,                               // front
    x, 0, -z, -x, 0, -z, 0, h, -z,                            // back
    -x, 0, -z, -x, 0, z, 0, h, z, -x, 0, -z, 0, h, z, 0, h, -z,   // left slope
    x, 0, z, x, 0, -z, 0, h, -z, x, 0, z, 0, h, -z, 0, h, z,      // right slope
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}
function buildCapitol(B, trees) {
  const { x } = AUSTIN_GRID.capitol;
  const z = 380;
  const PINK = 0xd3a892, TINT = 0xf6cdb9, DARK = 0xa67d6a, PALE = 0xe2bba6;
  const base = G + 2.4;
  // the grounds: lawn, and the Great Walk up from the head of Congress Avenue
  B.box('lawn', 162, 0.14, 86, 1828, G + 0.05, 390, { color: C.lawn });
  B.box('paving', 11, 0.16, 36, x, G + 0.09, 415.5, { color: C.plaza });
  B.box('paving', 150, 0.16, 5, 1828, G + 0.09, 428, { color: C.plaza });
  // plinth and the long main block
  B.box('matte', 84, 2.4, 27, x, G + 1.2, z, { color: DARK });
  B.facade('office', 0, 80, 14, 22, x, base, z, { tint: TINT, roof: 0x8f7466 });
  B.box('matte', 80.8, 0.8, 22.8, x, base + 14.4, z, { color: PINK });
  // centre pavilion and the two end pavilions stand forward
  B.facade('office', 1, 27, 17.5, 29, x, base, z, { tint: TINT, roof: 0x8f7466 });
  B.box('matte', 27.8, 0.9, 29.8, x, base + 17.95, z, { color: PINK });
  for (const s of [-1, 1]) {
    B.facade('office', 0, 14, 15.75, 27, x + s * 36, base, z, { tint: TINT, roof: 0x8f7466 });
    B.box('matte', 14.8, 0.8, 27.8, x + s * 36, base + 16.15, z, { color: PINK });
    B.geo('matte', DOME_S, x + s * 36, base + 16.5, z, { color: PALE, sx: 4.2, sy: 3.4, sz: 4.2 });
  }
  // south portico: six columns, entablature, pediment, and the steps down to the walk
  const pz = z + 14.5 + 3.2;
  for (let i = 0; i < 6; i++) B.geo('matte', COLUMN, x - 9.5 + i * 3.8, base + 6, pz, { color: PALE, sx: 0.8, sy: 12, sz: 0.8 });
  B.box('matte', 23, 1.5, 6.4, x, base + 12.75, pz - 1.4, { color: PINK });
  B.geo('matte', gable(23.6, 4.2, 6.6), x, base + 13.5, pz - 1.4, { color: PINK });
  for (let i = 0; i < 5; i++) B.box('matte', 24 - i * 0.6, 0.48, 1.3, x, G + 2.16 - i * 0.48, pz + 2.4 + i * 1.3, { color: PALE });
  // the rotunda: drum with a ring of columns, the tall dome, lantern and figure
  let y = base + 17.5;
  B.geo('matte', DRUM, x, y + 5, z, { color: PINK, sx: 9.4, sy: 10, sz: 9.4 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    B.geo('matte', COLUMN, x + Math.cos(a) * 10.6, y + 4.6, z + Math.sin(a) * 10.6, { color: PALE, sx: 0.5, sy: 8.4, sz: 0.5 });
  }
  B.geo('matte', DRUM, x, y + 0.3, z, { color: DARK, sx: 11.4, sy: 0.6, sz: 11.4 });
  B.geo('matte', DRUM, x, y + 9.3, z, { color: PINK, sx: 11.4, sy: 0.9, sz: 11.4 });
  y += 10;
  B.geo('matte', DRUM, x, y + 2.6, z, { color: PALE, sx: 8.3, sy: 5.2, sz: 8.3 });
  y += 5.2;
  B.geo('matte', DOME_S, x, y, z, { color: PINK, sx: 8.5, sy: 11.2, sz: 8.5 });
  y += 11.0;
  B.geo('matte', DRUM, x, y + 2, z, { color: PALE, sx: 1.9, sy: 4.4, sz: 1.9 });
  B.geo('matte', DOME_S, x, y + 4.2, z, { color: PINK, sx: 2.1, sy: 2.1, sz: 2.1 });
  B.geo('metal', DRUM, x, y + 7.4, z, { color: 0xd8c27a, sx: 0.32, sy: 2.6, sz: 0.32 });
  B.box('metal', 1.1, 0.2, 0.2, x, y + 8.2, z, { color: 0xd8c27a });
  // solid
  addBlocker(x, z, 0, 40.5, 11.5, base + 14, G - 1.5);
  addBlocker(x, z, 0, 14, 15, base + 30, G - 1.5);
  for (const s of [-1, 1]) addBlocker(x + s * 36, z, 0, 7.4, 13.9, base + 16, G - 1.5);
  // trees: an avenue of them up the Great Walk, more scattered over the lawns
  for (let tz = 402; tz <= 426; tz += 8) { trees.push([x - 9.5, tz, 1.25], [x + 9.5, tz, 1.25]); }
  const rng = mulberry32(1888);
  for (let i = 0; i < 46; i++) {
    const tx = 1752 + rng() * 152, tz = 351 + rng() * 78;
    if (Math.abs(tx - x) < 46 && tz < 400) continue;          // not inside the building
    if (Math.abs(tx - x) < 8 && tz >= 398) continue;          // nor on the walk
    if (tz > 424) continue;
    const sc = 1.0 + rng() * 0.5;
    if (Math.abs(tx - 1878) < 6.5 && tz > 396) continue;      // (Dec 2026) the Capitol subway entrance and its stair
    trees.push([tx, tz, sc]);
  }
}
const COLUMN = new THREE.CylinderGeometry(0.5, 0.56, 1, 16);
const DRUM = new THREE.CylinderGeometry(1, 1, 1, 40);
const DOME_S = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);

// --- street furniture ---------------------------------------------------------------------
const POLE = new THREE.CylinderGeometry(0.09, 0.12, 1, 8);
function streetLamp(B, x, z, ax, az) {                        // (ax, az): unit vector out over the road
  const top = WALK_TOP + 7;
  B.geo('metal', POLE, x, WALK_TOP + 3.5, z, { color: C.pole, sy: 7 });
  if (ax) B.box('metal', 2.0, 0.12, 0.12, x + ax * 0.95, top, z, { color: C.pole });
  else B.box('metal', 0.12, 0.12, 2.0, x, top, z + az * 0.95, { color: C.pole });
  B.box('glow', ax ? 0.85 : 0.42, 0.14, ax ? 0.42 : 0.85, x + ax * 1.75, top - 0.1, z + az * 1.75, { color: 0xfff2d0 });
  addNightLamp(x + ax * 1.75, top - 0.25, z + az * 1.75, 0xffe6b8, 2.2);
}
function bench(B, x, z, alongX) {
  const w = alongX ? 1.8 : 0.5, d = alongX ? 0.5 : 1.8;
  B.box('matte', w, 0.08, d, x, WALK_TOP + 0.46, z, { color: 0x6b4a2e });
  B.box('metal', alongX ? 1.7 : 0.08, 0.44, alongX ? 0.08 : 1.7, x, WALK_TOP + 0.22, z, { color: 0x2e3134 });
}
function furnish(B, walks, trees, rng) {
  for (const wk of walks) {
    const len = wk.p1 - wk.p0;
    if (len < 12) continue;
    const kerb = wk.c - wk.side * (SW / 2 - 0.75);            // furniture zone, by the kerb
    const n = Math.max(1, Math.round(len / 32));
    for (let i = 0; i < n; i++) {
      const p = wk.p0 + (i + 0.5) * (len / n);
      // a lamp on every stretch; where there is room, a tree or a bench or a hydrant between
      const pl = (wk.dir === 'ns' ? lampClear(kerb, p) : lampClear(p, kerb)) ? p + 6 : p;
      if (wk.dir === 'ns') streetLamp(B, kerb, pl, -wk.side, 0); else streetLamp(B, pl, kerb, 0, -wk.side);
      const q = p + len / n / 2 - 2;
      if (q < wk.p1 - 4 && len / n > 16) {
        const roll = rng();
        const [qx, qz] = wk.dir === 'ns' ? [kerb, q] : [q, kerb];
        if (roll < 0.5) {
          trees.push([qx, qz, 0.85 + rng() * 0.3]);
          B.box('metal', 1.5, 0.04, 1.5, qx, WALK_TOP + 0.02, qz, { color: 0x3a3632 });             // tree grate
        } else if (roll < 0.68) bench(B, wk.dir === 'ns' ? wk.c + wk.side * 0.7 : q, wk.dir === 'ns' ? q : wk.c + wk.side * 0.7, wk.dir !== 'ns');
        else if (roll < 0.8) {                                // fire hydrant
          B.geo('matte', POLE, qx, WALK_TOP + 0.32, qz, { color: 0xc8302a, sx: 1.5, sy: 0.64, sz: 1.5 });
          B.geo('matte', DOME_S, qx, WALK_TOP + 0.64, qz, { color: 0xc8302a, sx: 0.15, sy: 0.14, sz: 0.15 });
          B.box('matte', 0.46, 0.12, 0.12, qx, WALK_TOP + 0.44, qz, { color: 0xb02a24 });
        } else if (roll < 0.9) {                              // litter bin
          B.geo('metal', POLE, qx, WALK_TOP + 0.5, qz, { color: 0x30363a, sx: 3.2, sy: 1.0, sz: 3.2 });
        }
      }
    }
  }
}
// traffic signals on two opposite corners of every full crossroads
function trafficSignals(B, L) {
  const ewAt = (z, x) => L.ew.some((s) => s.z === z && x > s.x0 - 0.01 && x < s.x1 + 0.01);
  const nsAt = (x, z) => L.ns.some((a) => a.x === x && z > a.z0 - 0.01 && z < a.z1 + 0.01);
  for (const a of L.ns) for (const z of ST) {
    if (!(ewAt(z, a.x - ROW - 1) && ewAt(z, a.x + ROW + 1) && nsAt(a.x, z - ROW - 1) && nsAt(a.x, z + ROW + 1))) continue;
    for (const s of [-1, 1]) {
      const px = a.x + s * (RH + 0.8), pz = z + s * (RH + 0.8);
      B.geo('metal', POLE, px, WALK_TOP + 3.1, pz, { color: C.pole, sx: 1.4, sy: 6.2, sz: 1.4 });
      // mast arm out over the avenue, signal head hanging from its end
      B.box('metal', 0.16, 0.16, 5.6, px, WALK_TOP + 6.0, pz - s * 2.8, { color: C.pole });
      const hz = pz - s * 5.2;
      B.box('matte', 0.42, 1.25, 0.42, px, WALK_TOP + 5.3, hz, { color: 0x1b1d1f });
      B.box('matte', 0.24, 0.24, 0.05, px, WALK_TOP + 5.7, hz + s * 0.22, { color: 0xd8342a });
      B.box('matte', 0.24, 0.24, 0.05, px, WALK_TOP + 5.3, hz + s * 0.22, { color: 0xe0a82e });
      B.box('matte', 0.24, 0.24, 0.05, px, WALK_TOP + 4.9, hz + s * 0.22, { color: 0x2fae5a });
    }
  }
}

// --- squares, the station forecourt, the park, the lakefront --------------------------------
function buildPlazas(B, trees) {
  for (const k of KEEP) {
    if (!k.plaza) continue;
    B.box('paving', k.x1 - k.x0, 0.3, k.z1 - k.z0, (k.x0 + k.x1) / 2, WALK_TOP - 0.15, (k.z0 + k.z1) / 2, { color: C.plaza });
  }
  // station forecourt: a paved square between the platform and the street, and a
  // long steel canopy over the platform itself
  B.box('paving', 41, 0.3, 61, 1652.5, WALK_TOP - 0.15, 402.5, { color: C.plaza });
  const platY = G + 0.7 + 0.5;
  for (let z = 380; z <= 420; z += 8) {
    B.geo('metal', POLE, 1625.4, platY + 1.7, z, { color: 0x2f4a3f, sx: 1.5, sy: 3.4, sz: 1.5 });
  }
  B.box('metal', 4.6, 0.16, 46, 1624.6, platY + 3.48, 400, { color: 0x2f4a3f });
  B.box('metal', 0.2, 0.3, 46, 1625.4, platY + 3.3, 400, { color: 0x24382f });
  for (const z of [388, 400, 412]) bench(B, 1640, z, false);
  for (const [tx, tz] of [[1646, 380], [1660, 380], [1646, 424], [1660, 424], [1668, 402]]) {
    trees.push([tx, tz, 1.0]);
    B.box('metal', 1.6, 0.04, 1.6, tx, WALK_TOP + 0.02, tz, { color: 0x3a3632 });
  }
  streetLamp(B, 1652, 392, 0, 1); streetLamp(B, 1666, 414, 0, -1);   // (the south lamp moved 14 m east, Dec 2026: Union Station's subway stair comes up at x 1653)

  // Republic Square: lawn, crossing paths, a round pond
  // (the square is the racing team fan zone now: a paved plaza; fanzone.js stands the show car, shop and gates on it)
  B.box('paving', 46, 0.2, 38, 1710, G + 0.1, 638, { color: 0xa9a59c });
  const rng = mulberry32(606);
  for (let i = 0; i < 0; i++) {
    const a = rng() * Math.PI * 2, r = 12 + rng() * 9;
    const tx = 1710 + Math.cos(a) * r * 1.05, tz = 638 + Math.sin(a) * r * 0.82;
    if (Math.abs(Math.abs(tx - 1710) - Math.abs(tz - 638) * 1.2) < 2.5) continue;      // keep the paths open
    trees.push([tx, tz, 1.0 + rng() * 0.4]);
  }

  // the lakefront: a promenade with a railing above the water, trees and benches
  for (const [a, b] of spans(XW, XE, RAIL.map(([lo, hi]) => [lo - 6, hi + 6]))) {
    B.box('paving', b - a, 0.2, 17.5, (a + b) / 2, G + 0.1, 735.6, { color: C.plaza });
    B.box('lawn', b - a, 0.2, 5.5, (a + b) / 2, G + 0.08, 747, { color: C.lawn });
    B.box('metal', b - a, 0.08, 0.08, (a + b) / 2, G + 1.25, 744.2, { color: 0x30363a });
    B.box('metal', b - a, 0.06, 0.06, (a + b) / 2, G + 0.75, 744.2, { color: 0x30363a });
    for (let px = a + 1; px < b; px += 3.2) B.box('metal', 0.08, 1.1, 0.08, px, G + 0.75, 744.2, { color: 0x30363a });
    for (let px = a + 9; px < b - 6; px += 21) {
      trees.push([px, 746.6, 1.1 + ((px * 7) % 5) * 0.08]);
      bench(B, px + 7, 742.4, true);
      if (Math.round(px) % 2) streetLamp(B, px + 12, 733, 0, 1);
    }
  }
}

// ballast and cinders under the tracks all the way through town
function buildCorridors(B) {
  for (const [lo, hi] of RAIL) {
    B.box('gravel', hi - lo, 0.12, 750 - ZN, (lo + hi) / 2, G + 0.02, (ZN + 750) / 2, { color: C.gravel });
  }
}

// --- public entry point --------------------------------------------------------------------
export function buildAustin(group) {
  const B = new CityBatch();
  const L = layout();
  const walks = [], trees = [];
  const rng = mulberry32(512_787);
  const stats = { lots: 0, built: 0, towers: 0, dropped: 0, tallest: 0 };

  buildStreets(B, L, walks);
  buildCorridors(B);

  // the blocks between the streets (and between the streets and the tracks)
  const xEdges = [...AV.map((x) => [x - ROW, x + ROW]), ...RAIL].sort((a, b) => a[0] - b[0]);
  const zEdges = ST.map((z) => [z - ROW, z + ROW]);
  const cells = [];
  for (let i = 0; i + 1 < xEdges.length; i++) {
    for (let j = 0; j + 1 < zEdges.length; j++) {
      cells.push({ x0: xEdges[i][1], x1: xEdges[i + 1][0], z0: zEdges[j][1], z1: zEdges[j + 1][0] });
    }
  }
  // the west strip (beside the car factory and the Stadium entrance), the east
  // strip, and a row along the north side of 11th Street: low buildings round the edge
  const [hw0, hw1] = AUSTIN_GRID.westExits;
  for (const [z0, z1] of [[ZN + 7, 384], [452, hw0 - ROW], [hw0 + ROW, hw1 - ROW], [hw1 + ROW, 742]]) {
    cells.push({ x0: AUSTIN_GRID.west, x1: XW, z0, z1, edge: true });
  }
  cells.push({ x0: XE, x1: AUSTIN_GRID.east, z0: ZN + 7, z1: ZS - 14, edge: true });
  {
    // (the west main line comes in on a slant from the north-west, so give it more room)
    const cuts = [[RAIL[0][0] - 26, RAIL[0][1] + 2], RAIL[1], ...AUSTIN_GRID.northExits.map((x) => [x - RH - 3.5, x + RH + 3.5])];
    for (const [a, b] of spans(XW + 14, XE - 14, cuts)) cells.push({ x0: a, x1: b, z0: ZN - 27, z1: ZN, edge: true, north: true });
  }

  let n = 0;
  for (const cell of cells) {
    let rects = [cell];
    for (const k of KEEP) rects = rects.flatMap((r) => carve(r, k));
    // 6th Street: a strip of narrow old brick shopfronts along both sides of the
    // street through the middle of town; everything behind them is built big
    const sixth = ST[2];
    const strips = [];
    if (!cell.edge && cell.x0 > 1680 && cell.x1 < 1990) {
      rects = rects.flatMap((r) => {
        if (Math.abs(r.z1 - (sixth - ROW)) < 0.5 && r.z1 - r.z0 > 30) { strips.push({ ...r, z0: r.z1 - 15, old: true }); return [{ ...r, z1: r.z1 - 15 }]; }
        if (Math.abs(r.z0 - (sixth + ROW)) < 0.5 && r.z1 - r.z0 > 30) { strips.push({ ...r, z1: r.z0 + 15, old: true }); return [{ ...r, z0: r.z0 + 15 }]; }
        return [r];
      });
    }
    const lots = [];
    for (const r of rects) subdivide(r, rng, lots, cell.edge ? 24 : 31);
    for (const r of strips) subdivide(r, rng, lots, 13, 8);
    openSides(lots);
    for (const lot of lots) {
      stats.lots++;
      const w = lot.x1 - lot.x0, d = lot.z1 - lot.z0, cx = (lot.x0 + lot.x1) / 2, cz = (lot.z0 + lot.z1) / 2;
      const own = ownBlock(cx, cz), LB = own ? NULL_B : B;
      AUSTIN_LOTS.push({ x0: lot.x0, z0: lot.z0, x1: lot.x1, z1: lot.z1, own: own ? own.name : null, edge: !!cell.edge });
      const bad = w < 7 || d < 7
        || !clearOfRails(lot.x0, lot.z0, lot.x1, lot.z1, 5.3)
        || !clearOfRoads(lot.x0, lot.z0, lot.x1, lot.z1, 6)
        || nearAirfield(lot.x0, lot.z0) || nearAirfield(lot.x1, lot.z0) || nearAirfield(lot.x0, lot.z1) || nearAirfield(lot.x1, lot.z1);
      if (own && own.plaza) {                                  // (a square of its own: paved, nothing built; the random numbers are not touched)
        B.box('paving', w, 0.3, d, cx, WALK_TOP - 0.15, cz, { color: C.plaza });
      }
      if (bad) {
        // an empty lot: a little car park
        stats.dropped++;
        if (w >= 5 && d >= 5 && clearOfRails(lot.x0, lot.z0, lot.x1, lot.z1, 2.6)) {
          LB.box('asphalt', w - 0.6, 0.16, d - 0.6, cx, G + 0.05, cz, { color: 0x70737a });
        }
        continue;
      }
      const h = heightFor(cx, cz, lot, rng, { edge: cell.edge, old: lot.old });
      if (cell.edge) LB.box('matte', w, 3, d, cx, G - 1.4, cz, { color: 0x8c8a84 });        // footing, where the ground falls away
      lot.shopFront = shopFront(lot, h, cell);
      const top = addBuilding(LB, lot, h, rng, n++, lot.old ? 'old' : '', !!own);
      stats.built++;
      if (h >= 50) stats.towers++;
      stats.tallest = Math.max(stats.tallest, top);
    }
  }

  buildCapitol(B, trees);
  buildPlazas(B, trees);
  furnish(B, walks, trees, rng);
  trafficSignals(B, L);
  group.add(B.build());

  // trees: instanced by neighbourhood; full models only near the camera
  {
    const o = { height: 2.6, spread: 2.5, dark: 0x21401c, light: 0x66923f };
    group.add(treeField(trees.map(([x, z, sc]) => [x, G + 0.15, z, sc]), broadleafGeometry(31, o), broadleafGeometryLow(31, o), { chunk: 160, rng }));
  }

  // Lady Bird Lake, and the pond in the park
  {
    const lk = SITES.ladybird;
    const lake = new THREE.Mesh(new THREE.PlaneGeometry(lk.x1 - lk.x0, lk.z1 - lk.z0),
      makeWaterMaterial({ color: 0x245e63, opacity: 0.93, scale: 2.2, strength: 0.4 }));
    lake.rotation.x = -Math.PI / 2;
    lake.position.set((lk.x0 + lk.x1) / 2, lk.waterY, (lk.z0 + lk.z1) / 2);
    lake.userData.noAO = true;
    group.add(lake);
  }

  return stats;
}
