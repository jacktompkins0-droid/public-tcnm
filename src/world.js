// world.js — terrain (3 zones), scenery, sky and clouds, ground queries
import * as THREE from 'three';
import { clamp, lerp, smoothstep, fbm, mulberry32, mergeParts, PART_MAT } from './util.js';
import { makeTerrainMaterial } from './gfx/terrain.js';
import { GFX_HOLES, HOLE_N } from './gfx/settings.js';
import { flatAt as cotaFlatAt, SHIFT as COTA_SHIFT, lapNear as cotaLapNear, supportFlatAt as cotaSupportFlatAt, turn15FlatAt as cotaTurn15FlatAt, sponsorPadAt as cotaSponsorPadAt, alpineSuitePadAt as cotaAlpinePadAt } from './cotalayout.js';
import { buildSoftClouds } from './gfx/clouds.js';
import { pineGeometry, broadleafGeometry, pineGeometryLow, broadleafGeometryLow, TREE_MAT, tintInstances, registerTreeLod, unregisterTreeLod } from './gfx/trees.js';
import { isInAlaska, alaskaTerrainHeight } from './alaska-filters.js';
import { SA_RIVER, saRiverDist, GRUENE_RIVER, grueneRiverDist } from './route.js';
import { MESAS, SOUTH_MESAS, AZ_MESAS, LAKES, WORLD, SITES, FLAT_PADS, TRESTLES, TUNNELS, DS_POINTS, PUBLIC_AIRPORTS, CARGO_AIRPORTS, FIELD_LEVELS, AIR_ISLAND, airIslandDist } from './route.js';


// squared distance from a point to a segment (for tunnel bores)
function segDist2(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const L2 = dx * dx + dz * dz || 1;
  let t = ((px - x1) * dx + (pz - z1) * dz) / L2;
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  const qx = x1 + dx * t, qz = z1 + dz * t;
  return (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
}

let tracks = []; // TrackTables (all tracks that carve the terrain), set in initWorld
let river = null; // OpenTrack along the river, carves its bed

export function initWorld(trackTables, riverTable, extra = {}) {
  tracks = Array.isArray(trackTables) ? trackTables : [trackTables];
  river = riverTable || null;
  dsr = extra.dsRiver || null;
  dsMine = extra.dsMine || null;
  dsCliff = extra.dsCliff || null;
  buildTrackGrid();
  buildDsClear();
}

export function addTerrainTrack(table) {
  if (table && !tracks.includes(table)) {
    tracks.push(table);
    buildTrackGrid();
  }
}
// the Durango & Silverton's river (dsriver.js): { table, halfW, pool, cliff, lake }. The ground is cut down to
// its bed, a cliff stands behind the pool its waterfall drops into, and nothing is planted in it.
let dsr = null;
// the Silverton mine (dstowns.js): { x, z, top, slope, r }, a fan of waste rock leaning on the mountain behind the town
let dsMine = null;
// the High Line (dsrail.js): { table along the line there, k(s) 0..1 } — a rock wall above the track on the left, a sheer drop on the right
let dsCliff = null;
const _ct = { x: 0, z: 0 };
function dsCarve(h, x, z) {
  if (!dsr || !(x < DSB.x1 && x > DSB.x0 && z < DSB.z1 && z > DSB.z0)) return h;
  let out = h;
  const rn = dsr.table.nearest(x, z, 64);
  if (rn) {
    // between the track and the river the ground is an open bench at track level, so the river is in view from the train
    const sep = dsr.offs[Math.max(0, Math.min(dsr.offs.length - 1, Math.round(rn.s / dsr.step)))];
    if (rn.d < sep) {
      const n = nearestTrack(x, z, 70);
      if (n && n.d + rn.d < sep + 6) out = Math.min(out, rn.y + dsr.drop - 0.8);
    }
    const w = 1 - smoothstep(dsr.halfW + 1, dsr.halfW + 14, rn.d);
    if (w > 0) out = Math.min(out, lerp(out, rn.y - 2.6, w));
  }
  for (const p of [dsr.pool, dsr.lake]) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 22) out = Math.min(out, lerp(out, p.y - 2.8, 1 - smoothstep(p.r - 2, p.r + 20, d)));
  }
  // the High Line: which side of the line, and how much of a cliff
  let cK = 0, cSide = 0, cY = 0, cD = 0;
  if (dsCliff) {
    const c = dsCliff.table.nearest(x, z, 48);
    if (c) {
      cK = dsCliff.k(c.s);
      if (cK > 0) { dsCliff.table.tanAt(c.s, _cv); cSide = Math.sign(_cv.x * (z - c.z) - _cv.z * (x - c.x)); cY = c.y; cD = c.d; }
    }
  }
  if (out < h) {                                    // never into a railway's own shelf (under the High Line the drop starts at the ballast)
    const n = nearestTrack(x, z, 26);
    const g0 = cSide > 0 ? lerp(17, 3.4, cK) : 17, g1 = cSide > 0 ? lerp(24, 7.5, cK) : 24;
    if (n && n.d < g1) out = lerp(h, out, smoothstep(g0, g1, n.d));
  }
  // …and on the other side a wall of rock goes straight up from the track
  if (cK > 0 && cSide < 0) out = Math.max(out, cY - 0.7 + cK * 30 * smoothstep(4.2, 15, cD) * (0.85 + 0.3 * fbm(x * 0.05, z * 0.05, 2)));
  return out;
}
const _cv = new THREE.Vector3();
function dsWet(x, z, pad) {                         // in (or within `pad` of) the river, its pool or its lake?
  if (!dsr) return false;
  const rn = dsr.table.nearest(x, z, 24);
  if (rn && rn.d < dsr.halfW + pad) return true;
  for (const p of [dsr.pool, dsr.lake]) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
  return false;
}

// --- the San Juan mountains along the Durango & Silverton --------------------------
// The high peaks stand back from that railroad on both sides, and stay low wherever one of the
// other railways comes through (so those keep their own valleys instead of slots in a wall).
// dsClear: a coarse grid of how far each spot is from any OTHER railway.
const DSB = { x0: -15200, x1: -4200, z0: -4750, z1: -700, cell: 80 };
let dsClear = null;
function buildDsClear() {
  const nx = Math.ceil((DSB.x1 - DSB.x0) / DSB.cell) + 1, nz = Math.ceil((DSB.z1 - DSB.z0) / DSB.cell) + 1;
  const g = new Float32Array(nx * nz).fill(1e6);
  const R = 560, rc = Math.ceil(R / DSB.cell);
  let any = false;
  for (const t of tracks) {
    if (!t || !t.px || t.name === 'silverton' || (t.name || '').startsWith('ds-')) continue;
    const step = Math.max(1, Math.floor(30 / Math.max(0.05, t.L / t.N)));
    for (let i = 0; i < t.N; i += step) {
      const x = t.px[i], z = t.pz[i];
      if (x < DSB.x0 - R || x > DSB.x1 + R || z < DSB.z0 - R || z > DSB.z1 + R) continue;
      any = true;
      const cx = Math.round((x - DSB.x0) / DSB.cell), cz = Math.round((z - DSB.z0) / DSB.cell);
      for (let dz = -rc; dz <= rc; dz++) for (let dx = -rc; dx <= rc; dx++) {
        const ix = cx + dx, iz = cz + dz;
        if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) continue;
        const d = Math.hypot(DSB.x0 + ix * DSB.cell - x, DSB.z0 + iz * DSB.cell - z), k = iz * nx + ix;
        if (d < g[k]) g[k] = d;
      }
    }
  }
  dsClear = any ? { g, nx, nz } : null;
}
function dsClearAt(x, z) {
  if (!dsClear) return 1e6;
  const { g, nx, nz } = dsClear;
  const fx = Math.max(0, Math.min(nx - 1.001, (x - DSB.x0) / DSB.cell)), fz = Math.max(0, Math.min(nz - 1.001, (z - DSB.z0) / DSB.cell));
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, k = iz * nx + ix;
  return (g[k] * (1 - tx) + g[k + 1] * tx) * (1 - tz) + (g[k + nx] * (1 - tx) + g[k + nx + 1] * tx) * tz;
}
// how much a spot belongs to the Durango & Silverton's mountains (0 outside them, 1 beside the line)
export function dsBand(x, z) {
  if (!(x < DSB.x1 && x > DSB.x0 && z < DSB.z1 && z > DSB.z0)) return 0;
  const d = dsDistance(x, z);
  if (d >= 1500) return 0;
  return smoothstep(4000, 4800, -x) * (1 - smoothstep(14600, 15400, -x)) * smoothstep(750, 1300, -z) * (1 - smoothstep(4300, 4800, -z)) * (1 - smoothstep(650, 1500, d));
}
export function carvingTracks() { return tracks; }
// The meadows between the stands of the D&S forest: no pine is planted where this is under 0.36 (tileTrees goes by
// it; dswildlife.js and dsviews.js stand their animals, aspens, flowers and overlooks by it). `lim` lower = further
// in from the edge of the trees.
export function dsMeadow(x, z, lim = 0.36) { return fbm(x * 0.006 + 2.2, z * 0.006, 2) < lim; }
// how far the nearest graded way out in the open is (any railway or road), up to R; Infinity beyond
export function wayDist(x, z, R = 60) { const n = tracks.length ? nearestTrack(x, z, R) : null; return n ? n.d : Infinity; }
// in, or within `pad` of, the D&S river, its pool or its lake?
export function dsWetAt(x, z, pad = 0) { return dsWet(x, z, pad); }

// --- one spatial index for every track ------------------------------------------
// Terrain is built from hundreds of thousands of height probes, and each probe
// used to ask every track "are you near here?" one at a time. All tracks now
// share one grid, so a probe looks at a few cells once and gets EVERY track
// within range (which also lets the terrain keep all of them clear, not just
// the nearest one).
const TG_CELL = 32;
let TG = new Map();
let tgBestD2 = new Float64Array(0), tgBestI = new Int32Array(0);
const tgTouched = [];
const NEAR = [];            // reused result records: { t, d, y, s, x, z }
function tgKey(gx, gz) { return (gx + 16384) * 32768 + (gz + 16384); }
function buildTrackGrid() {
  TG = new Map();
  for (let ti = 0; ti < tracks.length; ti++) {
    const t = tracks[ti];
    const step = Math.max(1, Math.floor(2.5 / Math.max(0.05, t.L / t.N)));
    for (let i = 0; i < t.N; i += step) {
      const k = tgKey(Math.floor(t.px[i] / TG_CELL), Math.floor(t.pz[i] / TG_CELL));
      let arr = TG.get(k);
      if (!arr) TG.set(k, arr = []);
      arr.push(ti, i);
    }
  }
  tgBestD2 = new Float64Array(tracks.length).fill(Infinity);
  tgBestI = new Int32Array(tracks.length);
}
// every track within R of (x, z): fills NEAR[0..n) with each one's closest sample, returns n
function tracksNear(x, z, R) {
  const gx0 = Math.floor((x - R) / TG_CELL), gx1 = Math.floor((x + R) / TG_CELL);
  const gz0 = Math.floor((z - R) / TG_CELL), gz1 = Math.floor((z + R) / TG_CELL);
  tgTouched.length = 0;
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const arr = TG.get(tgKey(gx, gz));
      if (!arr) continue;
      for (let j = 0; j < arr.length; j += 2) {
        const ti = arr[j], i = arr[j + 1], t = tracks[ti];
        const dx = t.px[i] - x, dz = t.pz[i] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 < tgBestD2[ti]) {
          if (tgBestD2[ti] === Infinity) tgTouched.push(ti);
          tgBestD2[ti] = d2; tgBestI[ti] = i;
        }
      }
    }
  }
  let n = 0;
  const R2 = R * R;
  for (let k = 0; k < tgTouched.length; k++) {
    const ti = tgTouched[k], d2 = tgBestD2[ti];
    tgBestD2[ti] = Infinity;
    if (d2 > R2) continue;
    const t = tracks[ti], i = tgBestI[ti];
    let e = NEAR[n];
    if (!e) e = NEAR[n] = { t: null, d: 0, y: 0, s: 0, x: 0, z: 0, bore: null };
    e.t = t; e.d = Math.sqrt(d2); e.y = t.py[i]; e.s = t.cum[i]; e.x = t.px[i]; e.z = t.pz[i];
    e.bore = t.tunnels ? boreOf(t, e.s) : null;
    n++;
  }
  return n;
}

// --- bores: tunnels that follow a track ---------------------------------------------------
// A track can carry any number of tunnels along its own length (table.tunnels =
// [{ s0, s1, r, wide }]), any length and any curve. Inside one, the track does
// not shape the surface at all: the mountain stays whole above it.
// (The older straight-line TUNNELS in route.js still work as before.)
export const BORES = [];
function boreOf(t, s) {
  const tn = t.tunnels;
  for (let k = 0; k < tn.length; k++) if (s >= tn[k].s0 && s <= tn[k].s1) return tn[k];
  return null;
}
export function addBore(table, s0, s1, { r = 13, wide = false } = {}) {
  const b = { table, s0: Math.min(s0, s1), s1: Math.max(s0, s1), r, wide };
  (table.tunnels || (table.tunnels = [])).push(b);
  BORES.push(b);
  addTunnelWalk(table, b.s0 + 18, b.s1 - 18, wide ? 7.2 : 3.4);
  return b;
}
// Find where a track runs deep under natural ground and make those stretches
// tunnels. cover = rock over the rails needed before it counts (a portal face
// is about that tall); shorter dips than minLen stay open cuttings.
//   keepOpen: [{ s, half }] stretches that must stay in daylight (stations)
export function autoBores(table, { cover = 9.5, minLen = 44, sMin = 0, sMax = Infinity, keepOpen = [], r = 13, wide = false } = {}) {
  const made = [];
  const step = 4;
  const end = Math.min(table.L - 0.5, sMax);
  let run = null;
  const flush = () => {
    if (run && run.s1 - run.s0 >= minLen) made.push(addBore(table, run.s0, run.s1, { r, wide }));
    run = null;
  };
  for (let s = Math.max(0, sMin); s <= end; s += step) {
    table.posAt(s, _bp); table.tanAt(s, _bt);
    const il = 1 / (Math.hypot(_bt.x, _bt.z) || 1);
    const lx = _bt.z * il, lz = -_bt.x * il;
    const side = wide ? 8 : 4.6;
    const g = Math.min(heightRaw(_bp.x, _bp.z), heightRaw(_bp.x + lx * side, _bp.z + lz * side), heightRaw(_bp.x - lx * side, _bp.z - lz * side));
    let ok = g - _bp.y >= cover;
    if (ok) for (const k of keepOpen) if (Math.abs(s - k.s) < k.half) { ok = false; break; }
    if (ok) { if (!run) run = { s0: s, s1: s }; else run.s1 = s; } else flush();
  }
  flush();
  return made;
}
const _bp = new THREE.Vector3(), _bt = new THREE.Vector3();
// is this spot inside a bore? (for the camera's see-in cutaway)
export function boreAt(x, z) {
  for (const b of BORES) {
    const n = b.table.nearest(x, z, b.r * 1.6 + 4);
    if (n && n.s >= b.s0 && n.s <= b.s1) return true;
  }
  return false;
}

// nearest point on any track that is out in the open here (all = true: tunnels too)
function nearestTrack(x, z, maxR, all = false) {
  const n = tracksNear(x, z, maxR);
  let best = null;
  for (let k = 0; k < n; k++) if ((all || !NEAR[k].bore) && (!best || NEAR[k].d < best.d)) best = NEAR[k];
  return best ? { d: best.d, y: best.y, s: best.s, x: best.x, z: best.z } : null;
}
// every open-air track within R of (x, z), as fresh records { t, d, y, s, x, z }
// (roads use this to find where they cross the rails)
export function railsNear(x, z, R) {
  const n = tracksNear(x, z, R);
  const out = [];
  for (let k = 0; k < n; k++) {
    const e = NEAR[k];
    if (e.bore || e.t.__road) continue;
    out.push({ t: e.t, d: e.d, y: e.y, s: e.s, x: e.x, z: e.z });
  }
  return out;
}
// for bridge builders: is there a LOWER track right here (so no pier may stand on it)?
export function lowerTrackAt(x, z, belowY, R = 3.4) {
  const n = tracksNear(x, z, R);
  for (let k = 0; k < n; k++) if (NEAR[k].y < belowY && !NEAR[k].bore) return true;
  return false;
}

// Move a point off the rails. Used so buildings, houses, and props never sit
// on a track. Returns the same point when it is already clear.
export function pushOffRails(x, z, minDist = 8) {
  const n = nearestTrack(x, z, minDist + 20);
  if (!n || n.d >= minDist) return { x, z };
  let dx = x - n.x, dz = z - n.z;
  let len = Math.hypot(dx, dz);
  if (len < 0.25) { dx = 1; dz = 0; len = 1; }
  const push = minDist - n.d + 0.6;
  return { x: x + (dx / len) * push, z: z + (dz / len) * push };
}

// --- height -----------------------------------------------------------------
function mesaHeight(x, z, list = MESAS) {
  let h = 0;
  for (const m of list) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d < m.r) {
      const t = clamp((m.r - d) / (m.r * 0.35), 0, 1);
      h = Math.max(h, m.h * t * t * (3 - 2 * t));
    }
  }
  return h;
}

// how far inside a rectangle a point is, as a 0..1 blend (feathered edge)
function rectBlend(x, z, r, feather) {
  const d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
  return smoothstep(0, feather, d);
}

// carve a water basin so the flat water plane never has land poking through it.
// Pulls terrain DOWN to just below the waterline at the rect edge and to the
// floor in the interior — only ever lowers (Math.min) and only inside the rect,
// so it never spills onto neighbouring land/track. `feather` = how far in the
// shore slope reaches the floor. (Old code feathered the carve INWARD from the
// edge, leaving a wide band of un-carved shore sticking up through the water.)
function waterCarve(h, x, z, r, feather) {
  const d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
  if (d < 0) return h; // outside the water rect — untouched
  return Math.min(h, lerp(r.waterY - 0.3, r.floor, smoothstep(0, feather, d)));
}

// how far (x, z) is from the Durango & Silverton line (its control polyline)
function dsDistance(x, z) {
  let best = Infinity;
  for (let i = 1; i < DS_POINTS.length; i++) {
    const a = DS_POINTS[i - 1], b = DS_POINTS[i];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2));
    const ex = x - (a[0] + dx * t), ez = z - (a[2] + dz * t);
    const d2 = ex * ex + ez * ez;
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}

export function heightRaw(x, z) {
  if (x > 14000 && isInAlaska(x, z)) return alaskaTerrainHeight(x, z, 0);      // the Alaska pocket has its own land (alaska.js)
  const wT = smoothstep(450, 850, x);        // Texas (east)
  const wM = smoothstep(450, 850, -x);       // mountains (west)
  const wD = Math.max(0, 1 - wT - wM);       // desert (middle)
  let h = 0;
  if (wT > 0) h += wT * (1.2 + 2.4 * fbm(x * 0.012, z * 0.012, 3));
  if (wD > 0) h += wD * (5 + 4.5 * fbm(x * 0.007 + 13.7, z * 0.007, 3) + mesaHeight(x, z));
  if (wM > 0) {
    const deep = smoothstep(700, 1400, -x);  // how far into the mountains
    const ridge = Math.pow(1 - Math.abs(2 * fbm(x * 0.004 + 7.3, z * 0.004, 4) - 1), 1.6);
    h += wM * (12 + ridge * (22 + 140 * deep));
  }
  // the new country: piney northwoods (far north) & badlands/hill country (far south)
  const wN = smoothstep(800, 1050, -z);
  if (wN > 0) {
    const forest = 7 + 9 * fbm(x * 0.006 + 3.1, z * 0.006, 3) + 4 * smoothstep(900, 1500, -z);
    h = lerp(h, forest, wN);
  }
  const wS = smoothstep(800, 1050, z);
  if (wS > 0) {
    const bad = 10 + 6 * fbm(x * 0.009 + 9.7, z * 0.009, 3) + mesaHeight(x, z, SOUTH_MESAS);
    const hill = 5 + 9 * fbm(x * 0.005 + 5.5, z * 0.005, 3);
    h = lerp(h, lerp(bad, hill, smoothstep(60, 320, x)), wS);
  }
  // --- Wimberley: a tall green Hill Country massif — a cypress-hill oasis rising
  // out of the red badlands to the summit town (bounded for perf; the summit
  // FLAT_PAD flattens the very top, the rail carve + trestles cut the spiral) ---
  if (x > -480 && x < 180 && z > 1600 && z < 2180) {
    const d = Math.hypot(x, z - 1965);
    if (d < 690) {
      const k = 1 - smoothstep(150, 690, d);
      const peak = 60 + 6 * fbm(x * 0.02 + 41, z * 0.02, 3);  // gentle rolling crest
      h = lerp(h, peak, k * k * (3 - 2 * k));
    }
  }
  // Arizona — the far southwest: a high-desert plateau gashed by the Grand
  // Canyon. (smoothstep needs e0<e1, so the west blend is written on -x.)
  const wAZ = smoothstep(2680, 2940, -x) * smoothstep(720, 900, z) * (1 - smoothstep(1980, 2140, z));
  if (wAZ > 0) {
    let az = 13 + 5 * fbm(x * 0.006 + 21.3, z * 0.006, 3) + mesaHeight(x, z, AZ_MESAS);
    // the gorge: an east–west chasm centered on z≈1180, only west of x≈-3300,
    // running out to the world's edge. Carve the plateau down to the river floor.
    const gorge = (1 - smoothstep(70, 150, Math.abs(z - 1180))) * smoothstep(3240, 3360, -x);
    if (gorge > 0) az = lerp(az, -6, gorge);
    h = lerp(h, az, wAZ);
  }
  // --- Utah: the far side of the Colorado mountains. The high country falls
  // away into a red-rock basin, then a salt flat, then one more range. ---
  const wUT = smoothstep(4500, 5300, -x);
  if (wUT > 0) {
    const basin = 10 + 2.2 * fbm(x * 0.0032 + 2.2, z * 0.0032, 3);
    const red = Math.max(0, fbm(x * 0.007 + 19.4, z * 0.007, 3) - 0.42) * 26;
    const wasatch = smoothstep(7600, 8200, -x) * (16 + 34 * fbm(x * 0.0045 + 6.1, z * 0.0045, 3));
    h = lerp(h, basin + red + wasatch, wUT);
  }
  // --- Nevada, the Sierra, California, and the Pacific. This fully replaces
  // the Utah height once you are west of the salt flats. ---
  const intoNV = smoothstep(8400, 9000, -x);
  if (intoNV > 0) {
    let land = 9 + 2.2 * fbm(x * 0.0026 + 4.4, z * 0.0026, 3);
    land += Math.max(0, fbm(x * 0.0055 + 11, z * 0.0055, 2) - 0.55) * 16;
    const sx = x + 11600;
    land += Math.exp(-(sx * sx) / (1400 * 1400)) * (34 + 46 * fbm(x * 0.003 + 2, z * 0.003, 2));
    // a second ridge further west so the range runs longer
    const sx2 = x + 12200;
    land += Math.exp(-(sx2 * sx2) / (700 * 700)) * (18 + 22 * fbm(x * 0.004 + 5, z * 0.004, 2));
    const valley = smoothstep(12400, 13600, -x);
    if (valley > 0) land = lerp(land, 6 + 1.5 * fbm(x * 0.004 + 7, z * 0.004, 2), valley);
    const coast = smoothstep(14200, 14850, -x);
    if (coast > 0) land = lerp(land, 4.2 + 1.1 * fbm(x * 0.006 + 3, z * 0.006, 2), coast);
    const sea = smoothstep(15000, 15500, -x);
    if (sea > 0) land = lerp(land, -3.5, sea);
    h = lerp(h, land, intoNV);
  }
  // northwoods lakes sink into the forest floor
  for (const lk of LAKES) {
    const d = Math.hypot(x - lk.x, z - lk.z);
    if (d < lk.r) h = lerp(h, lk.waterY - 2.2, 1 - smoothstep(lk.r * 0.55, lk.r, d));
  }
  // --- Arkansas: Ozark hills on the new northeast land ---
  if (x > 5000 && x < 8300 && z > -4200 && z < 200) {
    const wx = smoothstep(5000, 5550, x) * (1 - smoothstep(7800, 8300, x));
    const wz = smoothstep(-4200, -3600, z) * (1 - smoothstep(-250, 200, z));
    const k = wx * wz;
    if (k > 0) {
      const hills = 16 + 20 * fbm(x * 0.0032 + 8.2, z * 0.0032, 4);
      h = lerp(h, hills, k);
    }
  }
  // flat building sites
  for (const p of FLAT_PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) h = lerp(h, p.y, 1 - smoothstep(p.r * 0.55, p.r, d));
  }
  // the city sits on flat ground
  const wA = rectBlend(x, z, SITES.austin, SITES.austin.feather || 120);
  if (wA > 0) h = lerp(h, SITES.austin.ground, wA);
  // Lady Bird Lake along the south edge of downtown
  h = waterCarve(h, x, z, SITES.ladybird, 30);
  // the bay, the open gulf, and the causeway lagoon — carved so the whole water
  // plane sits over submerged terrain (no land poking through the surface)
  h = waterCarve(h, x, z, SITES.bay, 95);
  h = waterCarve(h, x, z, SITES.gulf, 120);
  h = waterCarve(h, x, z, SITES.lagoon, 45);
  // --- the Gulf coast expansion: Houston & Galveston ---
  // Open sea carves first (huge south + east basins), then city/island pads rise
  // on top so Houston & Galveston stay dry. A future land region can shrink these.
  if (x > 2050 && z > 850) {
    const wHou = rectBlend(x, z, SITES.houston, 130);
    if (wHou > 0) h = lerp(h, SITES.houston.ground, wHou);
    h = waterCarve(h, x, z, SITES.galvbay, 110);
    h = waterCarve(h, x, z, SITES.shipchannel, 90);
    // endless Gulf — only sample when near the SE ocean so the rest of the map
    // doesn't pay for huge rect checks every vertex (still O(1), but early-out)
    if (z > 1900 || x > 3300) {
      h = waterCarve(h, x, z, SITES.galvgulf, 140);
      if (SITES.openseaE) h = waterCarve(h, x, z, SITES.openseaE, 120);
    }
    const wGI = rectBlend(x, z, SITES.galvisle, 45);   // island rises LAST so it wins
    if (wGI > 0) h = lerp(h, SITES.galvisle.ground, wGI);
    // hidden spy island (Shadow Key) — dry land in the endless Gulf
    if (SITES.spyisle) {
      const wSpy = rectBlend(x, z, SITES.spyisle, 55);
      if (wSpy > 0) h = lerp(h, SITES.spyisle.ground, wSpy);
    }
    // the airport island (route.js AIR_ISLAND): level ground with a beach all round, an uneven shore line
    if (z > AIR_ISLAND.z0 - 140 && z < AIR_ISLAND.z1 + 140 && x > AIR_ISLAND.x0 - 140 && x < AIR_ISLAND.x1 + 140) {
      const d = airIslandDist(x, z) + (fbm(x * 0.012 + 3.1, z * 0.012 + 8.7, 2) - 0.5) * 34 + (fbm(x * 0.0042 + 9.3, z * 0.0042 + 1.9, 2) - 0.5) * 44;
      if (d < AIR_ISLAND.out) {
        const y = lerp(AIR_ISLAND.ground, AIR_ISLAND.floor, smoothstep(-AIR_ISLAND.shore, AIR_ISLAND.out, d));
        if (y > h) h = y;
      }
    }
  }
  // --- the Houston Monster Arena: a level dirt pad NE of downtown (its own
  // bounded box — it reaches north of the Houston block's z>1080 guard) ---
  if (x > 2680 && x < 3120 && z > 870 && z < 1230) {
    const wMT = rectBlend(x, z, SITES.arena, 70);
    if (wMT > 0) h = lerp(h, SITES.arena.ground, wMT);
  }
  // --- Aspen: a snowy range rising out of the SW badlands (relocated here) ---
  // The range continues south onto the bigger map so Aspen Mountain Regional
  // can sit off the ski-loop rails.
  if (x > -1900 && x < -700 && z > 780 && z < 2700) {
    // the massif: terrain swells up toward the shelf so Aspen sits on a real
    // mountain instead of a flat table floating over the desert
    const dm = Math.hypot(x - (-1250), z - 1385);
    if (dm < 360) {
      const k = 1 - smoothstep(150, 360, dm);
      const peak = 70 + 7 * fbm(x * 0.02 + 51, z * 0.02, 3);
      h = lerp(h, peak, k * k * (3 - 2 * k));
    }
    const da = Math.hypot(x - (-1300), z - 1980);
    if (da < 780) {
      const k = 1 - smoothstep(360, 780, da);
      h = lerp(h, 72, k * k * (3 - 2 * k));
    }
    // a draw the lower spur climbs, so the rail rides in a shallow cut up the
    // mountainside (a deep cut leaks terrain over the rails — the mesh-interp bug;
    // the towering twin peaks of the resort itself are the "range" you ride toward)
    {
      const ax = -820, az = 720, bx = -965, bz = 1055, dX = bx - ax, dZ = bz - az;
      let u = ((x - ax) * dX + (z - az) * dZ) / (dX * dX + dZ * dZ); u = u < 0 ? 0 : u > 1 ? 1 : u;
      const d = Math.hypot(x - (ax + dX * u), z - (az + dZ * u));
      if (d < 46) h = Math.min(h, lerp(h, 16 + u * 30, 1 - smoothstep(20, 46, d)));
    }
    // the shelf the ski town & loop sit on (flattened to y72)
    const wAS = rectBlend(x, z, SITES.aspen, 90);
    if (wAS > 0) h = lerp(h, SITES.aspen.ground, wAS);
    // the frozen lake dishes down inside the loop
    h = waterCarve(h, x, z, SITES.aspenlake, 30);
  }
  // --- Maroon Creek Club: a flat green golf parcel beside the Aspen shelf ---
  // (guard tracks the parcel rect so it carves wherever Aspen — and the course —
  // gets relocated to; the carve runs AFTER the Aspen massif so it wins inside it)
  {
    const ag = SITES.aspengolf;
    if (x > ag.x0 - 60 && x < ag.x1 + 60 && z > ag.z0 - 60 && z < ag.z1 + 60) {
      const wG = rectBlend(x, z, ag, 50);
      if (wG > 0) h = lerp(h, ag.ground, wG);
    }
  }
  // --- New York pocket (far outside WORLD mesh / terrain) ---
  // heightRaw otherwise treats this as deep "northwoods" (z ≪ −1000) so the
  // procedural ground sits ~10–20 m high. Walkables use Math.max(terrain, pad),
  // so players floated ABOVE the city floor (GY ≈ 2) and mostly saw Central
  // Park tree tops with buildings cut off below their feet.
  // Keep this under the street pad (2.0) so walkables / decks win.
  if (x > 12100 && x < 13150 && z > -7700 && z < -6800) {
    // the island's streets are the ground itself (2.0: nyplan.js LAND), so the subway under them can be
    // walked into; round the island the sea bed
    const lx = x - 12500, lz = z + 7200;
    h = lx > -240 && lz > -225 && lz < 292 && lx < (lz > 165 ? 240 : 182) ? 2.0 : 1.0;
  }
  // New Braunfels and Gruene stay in a flat valley. The Wimberley mountain
  // starts further south, so it does not rise through the towns.
  {
    const dTown = Math.hypot(x - 890, z - 1055);
    if (dTown < 280) h = lerp(h, 6.5, 1 - smoothstep(160, 280, dTown));
  }
  // Hills under the TX Speedway circuit. The infield stays flat; the ground rises
  // to meet the asphalt, highest at Turn 1.
  // (Before 5 Dec 2026 this used 43 points drawn before TX Speedway moved and never shifted, so the ground stayed at 18 m and
  // most of the lap stood on nothing, up to 26 m in the air. Now it follows the whole lap, every segment.)
  if (x > 8200 + COTA_SHIFT.dx && x < 12000 + COTA_SHIFT.dx && z < -1000 + COTA_SHIFT.dz && z > -3300 + COTA_SHIFT.dz) {
    const q = cotaLapNear(x, z);
    if (q && q.d < 140) h = lerp(h, q.y - 0.5, 1 - smoothstep(28, 140, q.d));
  }
  // …and level ground along the main straight for the paddock, the grandstand and the fan zone
  { const f = cotaFlatAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // Eagle Pass canyon. The yard sits on the floor. A ridge stands between
  // it and the main line, and the leads bore through that ridge.
  if (x > -1850 && x < -950 && z > 250 && z < 1200) {
    const ridgeK = Math.exp(-((z - 530) * (z - 530)) / (75 * 75))
      * smoothstep(-1800, -1700, x) * (1 - smoothstep(-1080, -1000, x));
    if (ridgeK > 0.03) h = lerp(h, 64, Math.min(1, ridgeK));
    const floorK = smoothstep(-1680, -1580, x) * (1 - smoothstep(-1080, -1000, x))
      * smoothstep(700, 780, z) * (1 - smoothstep(1040, 1140, z));
    if (floorK > 0) h = lerp(h, 18, floorK);
    const southWall = Math.exp(-((z - 1120) * (z - 1120)) / (45 * 45))
      * smoothstep(-1650, -1550, x) * (1 - smoothstep(-1100, -1020, x));
    if (southWall > 0.05) h = Math.max(h, lerp(h, 44, Math.min(1, southWall)));
    // the yard itself is a hard flat floor. A soft blend left little hills
    // sitting on the rails.
    if (x > -1720 && x < -980 && z > 740 && z < 980) h = 17;
  }
  // San Juan mountains for the Durango & Silverton. High country, not desert —
  // but only along that railroad. (This used to be one block 11 km wide that
  // also buried Nevada and northern California under a 90 m plateau, leaving
  // Reno, Sacramento and San Francisco at the bottom of pits.)
  if (x < -4200 && x > -15200 && z < -700 && z > -4750) {
    const d = dsDistance(x, z);
    if (d < 1500) {
      const ridge = 78 + 32 * fbm(x * 0.0021 + 4.2, z * 0.0021, 3);
      const k = smoothstep(4000, 4800, -x) * (1 - smoothstep(14600, 15400, -x))
        * smoothstep(750, 1300, -z) * (1 - smoothstep(4300, 4800, -z))
        * (1 - smoothstep(650, 1500, d));
      if (k > 0) {
        h = lerp(h, ridge, k);
        // the peaks: climbing away from the line on both sides, sharp-ridged, kept low near other railways
        const far = smoothstep(150, 780, d);
        if (far > 0) {
          const clear = smoothstep(130, 500, dsClearAt(x, z));
          if (clear > 0) {
            const n = 1 - Math.abs(2 * fbm(x * 0.0017 + 7.7, z * 0.0017 + 3.1, 4) - 1);
            const big = fbm(x * 0.00055 + 1.3, z * 0.00055 + 9.4, 2);
            h += k * far * clear * (36 + 250 * n * n * (0.45 + 0.85 * big));
          }
        }
      }
      // the cliff the great waterfall comes over: a horseshoe of rock round the back of its pool
      if (dsr) {
        const c = dsr.cliff, dx = x - c.x, dz = z - c.z, r = Math.hypot(dx, dz);
        if (r < 300) {
          const a = smoothstep(-0.32, 0.3, r > 1 ? (dx * c.nx + dz * c.nz) / r : 1) * (1 - smoothstep(150, 300, r));
          if (a > 0) {
            let top = c.y + c.h * (0.92 + 0.2 * fbm(x * 0.03, z * 0.03 + 5, 2));
            // (a shallow channel across the top for the stream that feeds the fall)
            if (dx * c.nx + dz * c.nz > 20) top += (c.y + c.h - 1.9 - top) * (1 - smoothstep(4.5, 11, Math.abs(dz * c.nx - dx * c.nz)));
            const target = c.y - 2 + (top - c.y + 2) * smoothstep(27, 44, r);
            if (target > h) h = lerp(h, target, a);
          }
        }
      }
    }
  }
  // pads win over that ridge so the Durango town stays flat.
  // Tunnel roofs are applied later, so the sheds still stay under the hill.
  for (const p of FLAT_PADS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r) h = lerp(h, p.y, 1 - smoothstep(p.r * 0.55, p.r, d));
  }
  // the Silverton mine's fan of waste rock, heaped against the mountain behind the town: the stamp mill steps down it
  if (dsMine) {
    const d = Math.hypot(x - dsMine.x, z - dsMine.z);
    if (d < dsMine.r) { const c = dsMine.top - dsMine.slope * Math.sqrt(d * d + 4); if (c > h) h = c; }
  }
  // …except under downtown Austin's street grid, which has to stay dead level:
  // the car-factory pad beside it (0.4 m higher) was lifting the west streets,
  // and the airfield pad (0.4 m lower) the east ones.
  if (x > 1500 && x < 2140 && z > SITES.austin.z0 && z < 750) {
    const w = rectBlend(x, z, SITES.austin, SITES.austin.feather || 120)
      * smoothstep(1500, 1512, x) * (1 - smoothstep(2125, 2140, x)) * (1 - smoothstep(742, 750, z));
    if (w > 0) h = lerp(h, SITES.austin.ground, w);
  }
  // the five big airports stand on dead-level ground: the runway, the apron, the terminal and its curb road
  // (before this the land ran straight through them, so a terminal could be half buried or hang in the air)
  {
    let bw = 0, by = 0;                               // where two fields' edges meet, the nearer one wins
    for (const a of PUBLIC_AIRPORTS) { const w = airfieldBlend(x, z, a); if (w > bw) { bw = w; by = a.y; } }
    for (const a of CARGO_AIRPORTS) { const w = airfieldBlend(x, z, a); if (w > bw) { bw = w; by = a.y; } }     // (and the three cargo airports, cargoairports.js)
    if (bw > 0) h = lerp(h, by - 0.02, bw);
  }
  // a country airfield's apron side, where the round pad under its runway is not enough (route.js FIELD_LEVELS)
  for (const f of FIELD_LEVELS) { const w = fieldLevelBlend(x, z, f); if (w > 0) h = lerp(h, f.y, w); }
  // Aspen Lodge's mountain (aspenmansion.js): a real peak of land under the lodge, flat on top at the lodge's floor,
  // falling as a cliff to the Aspen branch on the south and as a long slope on the other sides, where the
  // Grand Prix Collection's road climbs it (f1delivery.js)
  {
    const m = aspenPeak(x, z);
    if (m > h) h = m;
  }
  // the hills under the TX Speedway lap, again at the end (something above pulls that ground back to 18 m too)
  if (x > 8200 + COTA_SHIFT.dx && x < 12000 + COTA_SHIFT.dx && z < -1000 + COTA_SHIFT.dz && z > -3300 + COTA_SHIFT.dz) {
    const q = cotaLapNear(x, z);
    if (q && q.d < 140) h = lerp(h, q.y - 0.5, 1 - smoothstep(28, 140, q.d));
  }
  // TX Speedway's paddock, grandstand and fan zone, once more at the very end: a flat pad or blend further up was pulling
  // that ground back down to 18 m, so the whole paddock and fan zone stood 1.3 to 2 m up in the air on it
  { const f = cotaFlatAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // the support paddock outside TX Speedway's back straight (cotasupport.js): level with the straight
  { const f = cotaSupportFlatAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // the Turn 15 Fan Village's plaza outside the hairpin (cota-turn15.js): level
  { const f = cotaTurn15FlatAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // the Green Card and Junior Bull zones behind the Turn 15 grandstand (cota-sponsor-zones.js): level
  { const f = cotaSponsorPadAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // the Blue Pink Racing Hospitality Suite between Turns 19 and 20 (cota-alpinesuite.js): level
  { const f = cotaAlpinePadAt(x, z); if (f && f[0] > 0) h = lerp(h, f[1], f[0]); }
  // downtown San Antonio (sanantonio.js): dead level, and the River Walk's channel cut down into it
  { const sa = SITES.sanantonio;
    if (x > sa.x0 && x < sa.x1 && z > sa.z0 && z < sa.z1) { const w = rectBlend(x, z, sa, sa.feather); if (w > 0) h = lerp(h, sa.ground, w); h = saRiverCarve(h, x, z); } }
  // the Guadalupe at Gruene (hillcountry.js): a flat bed 14 m across, the banks rising to the valley floor 9 m further
  // out, so the drawn ground's 9 m triangles always have a row of points on the bed and the water never sits on grass
  { const d = grueneRiverDist(x, z), R = GRUENE_RIVER;
    if (d < R.bankOut) h = Math.min(h, lerp(h - R.depth, h, smoothstep(R.bedHalf, R.bankOut, d))); }
  return h;
}
// The River Walk's channel: flat at the bed under the walls and walks (out to halfW + 6, so the drawn ground's 9 m
// triangles stay under the walks), rising to street level 16 m further out. sanantonio.js lays the street-level
// paving and walkable decks over that slope, and the walls, walks and water inside it.
function saRiverCarve(h, x, z) {
  const d = saRiverDist(x, z), R = SA_RIVER.halfW;
  if (d > R + 16) return h;
  return Math.min(h, lerp(SA_RIVER.bed, h, smoothstep(R + 6, R + 16, d)));
}
// the lodge's peak: top ASPEN_PEAK.top inside the summit ring, smooth down to the plain; the south side (towards the
// Aspen branch, 95 m away) is short and steep, the north a long slope.
export const ASPEN_PEAK = { x: -640, z: 1385, top: 111 };
export function aspenPeak(x, z) {
  const dx = x - ASPEN_PEAK.x, dz = z - ASPEN_PEAK.z;
  if (dx * dx + dz * dz > 340 * 340) return -Infinity;
  const d = Math.hypot(dx, dz) || 1, sth = Math.max(0, -dz / d);
  const east = Math.max(0, dx / d);                   // (the Wimberley line climbs past the east side, 270 m out)
  const rTop = lerp(100, 50, sth), rFoot = Math.min(lerp(330, 90, Math.sqrt(sth)), lerp(330, 225, east));
  const t = Math.max(0, Math.min(1, (d - rTop) / (rFoot - rTop)));
  if (t >= 1) return -Infinity;
  const k = t * t * (3 - 2 * t);
  const rough = (fbm(x * 0.02 + 3.1, z * 0.02, 2) - 0.5) * 10 * Math.sin(Math.PI * t);
  return lerp(ASPEN_PEAK.top, 10, k) + rough;
}
// 1 inside a FIELD_LEVELS box (in the airfield's own frame), fading to 0 over its `fade` metres outside
export function fieldLevelBlend(x, z, f) {
  const dx = x - f.x, dz = z - f.z;
  if (dx * dx + dz * dz > 420 * 420) return 0;
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c;
  const d = Math.hypot(Math.max(f.x0 - lx, lx - f.x1, 0), Math.max(f.z0 - lz, lz - f.z1, 0));
  return d >= f.fade ? 0 : 1 - smoothstep(0, f.fade, d);
}
// 1 on a big airport's field (in the airport's own frame: x from the far side of the runway to past the curb
// road, z along the runway), fading to 0 over 80 m outside it
const _airCS = new Map();
export function airfieldBlend(x, z, a) {
  const dx = x - a.x, dz = z - a.z;
  if (dx * dx + dz * dz > 854 * 854) return 0;
  let cs = _airCS.get(a); if (!cs) { cs = [Math.cos(a.yaw), Math.sin(a.yaw)]; _airCS.set(a, cs); }
  const lx = dx * cs[0] - dz * cs[1], lz = dx * cs[1] + dz * cs[0];
  // two boxes: the runway and taxiway strip (full length), and the apron, terminal and curb road (shorter)
  // sized for BS = 4 (bigairports.js). At the old BS = 3 these were 640 / -55..105 / 345 and 100..405 / 255.
  const az = Math.abs(lz);
  const d = Math.min(Math.hypot(Math.max(-73 - lx, lx - 140, 0), Math.max(az - 460, 0)), Math.hypot(Math.max(133 - lx, lx - 540, 0), Math.max(az - 340, 0)));
  return d >= 80 ? 0 : 1 - smoothstep(0, 80, d);
}

const OTHER_D = new Float64Array(96), OTHER_Y = new Float64Array(96);
export const TUNNEL_INSET = 3;                 // how far in from a TUNNELS end its portal stands

// final terrain height: river bed carved first, rail corridor carved last (wins);
// then the Durango & Silverton's river, which keeps clear of every railway's shelf by itself
export function heightAt(x, z) { return dsr ? dsCarve(heightLand(x, z), x, z) : heightLand(x, z); }
function heightLand(x, z) {
  let g = heightRaw(x, z);
  if (river) {
    const rn = river.nearest(x, z, 40);
    if (rn) {
      const bed = rn.y - 2.4;
      const w = 1 - smoothstep(7, 24, rn.d);
      g = lerp(g, bed, w);
    }
  }
  if (!tracks.length) return g;
  // downtown San Antonio stands over the Daylight Tunnel (19 m down): in the city the land is shaped without it, and
  // over the city's feathered edge the two are blended, so the tunnel's old hollow rises smoothly to the streets
  const wSA = x > 150 && x < 680 && z > 948 && z < 1262 ? rectBlend(x, z, SITES.sanantonio, SITES.sanantonio.feather) : 0;
  if (wSA <= 0) return trackShape(g, x, z, false);
  if (wSA >= 1) return trackShape(g, x, z, true);
  return lerp(trackShape(g, x, z, false), trackShape(g, x, z, true), wSA);
}
function trackShape(g, x, z, underSA0) {
  const cnt = tracksNear(x, z, 72);
  if (!cnt) return g;
  // yard tracks are level. Keep a flat bed under them so the main line's
  // grade and the canyon ridge cannot push dirt up onto the rails.
  let yardHit = null, nb = null;
  for (let k = 0; k < cnt; k++) {
    const e = NEAR[k];
    if (e.bore) {
      // a track in its own tunnel leaves the surface alone — just make sure
      // there is rock over the crown of the bore
      const kk = 1 - smoothstep(e.bore.r, e.bore.r * 2.2, e.d);
      if (kk > 0) g = Math.max(g, lerp(g, e.y + 8.6, kk));
      continue;
    }
    // under downtown San Antonio the Daylight Tunnel runs 19 m down: the city keeps its level over it
    if (e.y < SITES.sanantonio.ground - 8 && underSA0) continue;
    if (e.t.__yardFlat && e.d < 12 && (!yardHit || e.d < yardHit.d)) yardHit = e;
    if (!nb || e.d < nb.d) nb = e;
  }
  if (!nb) return g;
  if (yardHit && yardHit.d < 11) return yardHit.y - 1.05;
  if (nb.d > 70) return g;
  const nD = nb.d, nY = nb.y;
  // remember the OTHER tracks nearby: after the nearest one shapes the ground,
  // none of them may be left buried (see the end of this function)
  let others = 0;
  for (let k = 0; k < cnt; k++) {
    const e = NEAR[k];
    if (e === nb || e.bore) continue;
    if (e.y < SITES.sanantonio.ground - 8 && underSA0) continue;   // (the Daylight Tunnel under San Antonio)
    OTHER_D[others] = e.d; OTHER_Y[others] = e.y; others++;
  }
  // trestle gullies: terrain drops away beneath the rails instead of rising
  // to meet them — the track crosses on timber bents built by structures.js
  let tz = 0, tDepth = 0, tFloor = null;
  for (const t of TRESTLES) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < t.r) {
      const k = 1 - smoothstep(t.r * 0.4, t.r, d);
      if (k > tz) { tz = k; tDepth = t.depth; tFloor = (t.floor !== undefined) ? t.floor : null; }
    }
  }
  // zones where two tracks cross at different heights set an absolute gully
  // floor — digging relative to the NEAREST track would bury the lower one
  if (tz > 0) g = Math.min(g, lerp(g, tFloor !== null ? tFloor : (nY - tDepth), tz));
  // tunnel bores: the mountain stays OVER the track — no carve, and the
  // terrain is forced to roof over the rails (the tube is built separately)
  let tun = 0, tunBeside = false;
  const underSA = underSA0;   // (no hill is heaped over the Daylight Tunnel in the city)
  for (const t of (underSA ? [] : TUNNELS)) {
    // leave the last stretch of each end as an open cut, so you can see
    // into the bore from outside instead of a hill plugged over the mouth
    // the roof stops square at each portal (TUNNEL_INSET in from the ends): no dome of earth spills out over the
    // rails in front of the mouth. structures.js builds the portal, the cutting walls, and a hole in the drawn ground there.
    const dx = t.x2 - t.x1, dz = t.z2 - t.z1;
    const L = Math.hypot(dx, dz) || 1;
    const ux = dx / L, uz = dz / L, ex = x - t.x1, ez = z - t.z1;
    const along = ex * ux + ez * uz;
    if (along < TUNNEL_INSET || along > L - TUNNEL_INSET) continue;
    const lat = Math.abs(ex * uz - ez * ux);
    if (lat < 80) tunBeside = true;                // within reach of the cutting the bored track would otherwise dig
    if (lat < t.r * 3) {
      const k = 1 - smoothstep(t.r, t.r * 3, lat);
      if (k > tun) tun = k;
    }
  }
  if (tun > 0) g = Math.max(g, lerp(g, nY + 9, tun));
  const road = !!nb.t.__road;                    // a road (mtnroad.js): graded like a railway, but a narrower shelf
  const sub = nY - (road ? 0.14 : 0.7); // subgrade sits below the railhead
  // flat shelf out past two terrain quads (the grid is ~9 m). A shorter shelf
  // let a high mountain vertex slant its triangle across the rails.
  const w = (1 - smoothstep(road ? 8 : 22, road ? 34 : 72, nD)) * (1 - tun) * (g > sub ? 1 : (1 - tz));
  let out = lerp(g, sub, w);
  // No track may be buried. Where another track (a lower line passing under a
  // bridge, a branch beside a climbing main…) is close by, the ground is held
  // down to ITS roadbed for a clear strip, then allowed to rise as a steep
  // cutting. Real tunnels (TUNNELS) are the only place a hill may cover rails.
  if (others && tun < 1) {
    for (let k = 0; k < others; k++) {
      const lim = OTHER_Y[k] - 0.7 + Math.max(0, OTHER_D[k] - 16) * 3;
      if (out > lim) out = lerp(lim, out, tun);
    }
  }
  // an airfield over a tunnel (route.js FIELD_LEVELS, tunnelUnder): beside the bore's covered length the track is
  // underground, so the trench its corridor dug either side of the tunnel roof is filled back to the field's level.
  // Never within 18.5 m of a track that is not roofed over here, so no open line is buried.
  if (tunBeside && (nD > 18.5 || tun > 0.9)) {
    for (const f of FIELD_LEVELS) { if (!f.tunnelUnder) continue; const wf = fieldLevelBlend(x, z, f); if (wf > 0 && out < f.y) out = lerp(out, f.y, wf); }
  }
  // a levelled yard beside an open line (route.js FIELD_LEVELS, nearRail): the line's own wide verge would tilt the
  // yard's edge, so beyond 30 m from the rails the yard keeps its level and a bank falls to the roadbed in between
  if (nD > 30 && tun < 0.5) {
    for (const f of FIELD_LEVELS) { if (!f.nearRail) continue; const wf = fieldLevelBlend(x, z, f) * smoothstep(30, 44, nD); if (wf > 0) out = lerp(out, f.y, wf); }
  }
  // canyon yard: no mound, tunnel roof, or neighboring grade may rise over the rails
  if (x > -1720 && x < -980 && z > 740 && z < 980) out = Math.min(out, 17);
  // Open water stays open: a track that crosses Lady Bird Lake gets a bridge,
  // never an earth causeway damming the lake.
  const lk = SITES.ladybird;
  if (z > lk.z0 && z < lk.z1 && x > lk.x0 && x < lk.x1) out = waterCarve(out, x, z, lk, 30);
  return out;
}


// Dev only: with window.__tcnmTrace set before the game loads, every blocker, floor and room
// remembers which file and line made it, so dev/overlap-check.mjs can name who overlaps whom.
let _srcNext = null;
// the next addBlocker / addWalkable / addInterior is credited to src (for builders that hand over local lists)
export function nextSrc(src) { _srcNext = src || null; }
function traceSrc() {
  if (!globalThis.__tcnmTrace) return undefined;
  const st = (new Error().stack || '').split('\n');
  const out = [];
  for (let i = 1; i < st.length && out.length < 3; i++) if (!/\/world\.js/.test(st[i])) out.push(st[i].replace(/^.*\/src\//, '').replace(/:\d+\)?\s*$/, ''));
  return out.length ? out.join(' < ') : undefined;
}
// Dev only: a list of local collision boxes (terminal.js, concourse.js…) whose entries remember who pushed them.
export function traced(arr = []) {
  if (!globalThis.__tcnmTrace) return arr;
  const push = arr.push;
  arr.push = function (...items) { const src = traceSrc(); for (const it of items) if (it && typeof it === 'object' && !it.src) it.src = src; return push.apply(this, items); };
  return arr;
}

// walkable platforms etc. registered by structures.js (oriented boxes)
export const WALKABLES = [];
// under (optional): for a deck high over a street. Feet below this height walk on beneath it.
export function addWalkable(cx, cz, yaw, halfW, halfL, topY, under = null) {
  // a bad call (missing argument) used to poison the ground height with NaN and
  // sink whoever stood there — refuse anything that is not a real number
  if (![cx, cz, yaw, halfW, halfL, topY].every(Number.isFinite)) {
    console.warn('addWalkable: ignored bad platform', cx, cz, yaw, halfW, halfL, topY);
    return;
  }
  WALKABLES.push({ cx, cz, cos: Math.cos(yaw), sin: Math.sin(yaw), halfW, halfL, topY, under, src: traceSrc() });
  if (_srcNext) { WALKABLES[WALKABLES.length - 1].src = _srcNext; _srcNext = null; }
}

// --- trains are solid matter you can climb on -------------------------------
// Unlike WALKABLES, train cars MOVE, so main.js rebuilds this list from every
// car's live pose each frame. Each entry is an oriented box with a roof height.
// A short "climb skirt" around the footprint ramps the ground up to the roof so
// you simply walk UP the side and onto the top — no jump needed, and you can't
// walk through a car (the floor rises and you climb over it).
// The entry objects are POOLED (reused across frames) to avoid per-frame GC.
const TRAIN_DECKS = [];
let _deckCount = 0;                          // how many pool slots are live this frame
const DECK_CLIMB = 1.5;                       // metres of sloped skirt you walk up to mount
export function beginTrainDecks() { _deckCount = 0; }
export function addTrainDeck(car, cx, cz, yaw, halfW, halfL, roofY) {
  let d = TRAIN_DECKS[_deckCount];
  if (!d) d = TRAIN_DECKS[_deckCount] = {};
  d.car = car; d.cx = cx; d.cz = cz; d.cos = Math.cos(yaw); d.sin = Math.sin(yaw);
  d.halfW = halfW; d.halfL = halfL; d.roofY = roofY;
  _deckCount++;
}

// height of any train-car surface at (x,z): roof when over the footprint, a
// ramp from `ground` up to the roof within the skirt, else -Infinity.
function deckSupportAt(x, z, ground) {
  let best = -Infinity;
  for (let i = 0; i < _deckCount; i++) {
    const d = TRAIN_DECKS[i];
    const dx = x - d.cx, dz = z - d.cz;
    const reach = d.halfL + DECK_CLIMB + 0.6;          // cheap circular reject first
    if (dx * dx + dz * dz > reach * reach) continue;
    const lx = dx * d.cos - dz * d.sin;
    const lz = dx * d.sin + dz * d.cos;
    const edge = Math.max(Math.abs(lx) - d.halfW, Math.abs(lz) - d.halfL, 0);
    if (edge >= DECK_CLIMB) continue;                  // outside the skirt
    const h = lerp(ground, d.roofY, 1 - edge / DECK_CLIMB);
    if (h > best) best = h;
  }
  return best;
}

// which car the player is actually standing ON (over the footprint, feet near
// the roof) — main.js uses this to carry the player along with a rolling train.
export function trainCarUnder(x, z, feetY, tol = 0.7) {
  if (VESSELS.length) { const v = vesselUnder(x, z, feetY, tol); if (v) return v; }
  let best = null, bestY = -Infinity;
  for (let i = 0; i < _deckCount; i++) {
    const d = TRAIN_DECKS[i];
    const dx = x - d.cx, dz = z - d.cz;
    const lx = dx * d.cos - dz * d.sin;
    const lz = dx * d.sin + dz * d.cos;
    if (Math.abs(lx) > d.halfW + 0.15 || Math.abs(lz) > d.halfL + 0.15) continue;
    if (feetY >= d.roofY - tol && d.roofY > bestY) { bestY = d.roofY; best = d.car; }
  }
  return best;
}

// --- vessels: a big moving thing you walk about INSIDE (iconcruise.js: Icon of the Seas) --------------------
// Each vessel keeps its own decks, stairs and walls in its own frame (x across, y up from its origin, z forward)
// and answers for any point you ask about; the world asks it here, so walking, falling, the camera and riding
// along (trainCarUnder → main.js carryOnTrain) all work the same as on land, while it sails.
//   v = { group, r, active, car, floorAt(lx, lz, ly) → local y | -Infinity, resolve(p, radius) (p local, moved),
//         camBlocked(lx, ly, lz) → bool }
// ly is the feet's height in the vessel frame (Infinity: the highest floor there).
export const VESSELS = [];
export function addVessel(v) { VESSELS.push(v); return v; }
const _vl = { x: 0, y: 0, z: 0 };
function vesselLocal(v, x, y, z, out = _vl) {
  const g = v.group, yaw = g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
  const dx = x - g.position.x, dz = z - g.position.z;
  out.x = dx * c - dz * s; out.z = dx * s + dz * c; out.y = y - g.position.y;
  return out;
}
function vesselNear(v, x, z, pad = 0) {
  if (!v.active) return false;
  const dx = x - v.group.position.x, dz = z - v.group.position.z, r = v.r + pad;
  return dx * dx + dz * dz < r * r;
}
// the deck under (x, z) at or below feetY on any vessel, in world y (-Infinity: none)
export function vesselFloorAt(x, z, feetY) {
  let best = -Infinity;
  for (let i = 0; i < VESSELS.length; i++) {
    const v = VESSELS[i];
    if (!vesselNear(v, x, z)) continue;
    const l = vesselLocal(v, x, feetY == null ? 0 : feetY, z);
    const f = v.floorAt(l.x, l.z, feetY == null ? Infinity : l.y);
    if (f > -Infinity) { const wy = f + v.group.position.y; if (wy > best) best = wy; }
  }
  return best;
}
// the vessel (its .car) whose deck the feet are on, or null
function vesselUnder(x, z, feetY, tol) {
  for (let i = 0; i < VESSELS.length; i++) {
    const v = VESSELS[i];
    if (!vesselNear(v, x, z)) continue;
    const l = vesselLocal(v, x, feetY, z);
    const f = v.floorAt(l.x, l.z, l.y + 0.05);
    if (f > -Infinity && l.y - f < tol + 0.5 && l.y - f > -tol) return v.car;
  }
  return null;
}
function vesselResolve(pos, radius) {
  for (let i = 0; i < VESSELS.length; i++) {
    const v = VESSELS[i];
    if (!vesselNear(v, pos.x, pos.z, 4)) continue;
    const g = v.group, l = vesselLocal(v, pos.x, pos.y, pos.z);
    const ox = l.x, oz = l.z;
    v.resolve(l, radius);
    if (l.x === ox && l.z === oz) continue;
    const yaw = g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    pos.x = g.position.x + l.x * c + l.z * s;
    pos.z = g.position.z - l.x * s + l.z * c;
  }
}
// how far along a→b before the line runs into a vessel's wall, floor or ceiling (1 = clear)
function vesselClear(ax, ay, az, bx, by, bz) {
  let best = 1;
  for (let i = 0; i < VESSELS.length; i++) {
    const v = VESSELS[i];
    if (!vesselNear(v, ax, az, 30) && !vesselNear(v, bx, bz, 30)) continue;
    const a = vesselLocal(v, ax, ay, az, { x: 0, y: 0, z: 0 }), b = vesselLocal(v, bx, by, bz, { x: 0, y: 0, z: 0 });
    const N = 14;
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      if (t >= best) break;
      if (v.camBlocked(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, a)) { best = Math.max(0, (k - 1) / N); break; }
    }
  }
  return best;
}

// underground interiors (mines, subway): inside these zones the ground is the
// room floor instead of the terrain surface above your head. ceilY is the
// dug-out ceiling (defaults to a typical room height) — used to keep the
// chase camera tucked inside the tunnel instead of buried in the rock.
export const INTERIORS = [];
// Long mine bores. One track query instead of a box every few metres.
const MINE_TUBES = [];
export function addMineTube(table, halfW = 5.4) {
  MINE_TUBES.push({ table, halfW });
}

function tubeBand(x, z, surf) {
  let best = null, bestD = 1e9;
  for (const t of MINE_TUBES) {
    const n = t.table.nearest(x, z, t.halfW);
    if (!n || n.d >= bestD) continue;
    if (surf != null && n.y > surf - 2.4) continue; // this bit has popped out into daylight
    best = n;
    bestD = n.d;
  }
  if (!best) return null;
  return { floorY: best.y - 0.8, ceilY: best.y + 4.5, y: best.y, d: best.d, s: best.s, table: null };
}

// Keep a walker inside a mine bore. The lobby (stairs + choice room) is open.
export function containMineTube(pos) {
  if (pos.x > 742 && pos.x < 918 && pos.z > -675 && pos.z < -440) return;
  const surf = heightAt(pos.x, pos.z);
  if (pos.y > surf - 2.6) return;
  let best = null, bestD = 1e9, half = 4.6;
  for (const t of MINE_TUBES) {
    const n = t.table.nearest(pos.x, pos.z, 16);
    if (!n || n.d >= bestD) continue;
    if (n.y > surf - 2.4) continue;
    best = { n, table: t.table };
    bestD = n.d;
    half = Math.min(4.6, t.halfW - 0.6);
  }
  if (!best || bestD < 0.4) return;
  const p = tubeHold;
  best.table.posAt(best.n.s, p);
  const dx = pos.x - p.x, dz = pos.z - p.z;
  const d = Math.hypot(dx, dz) || 1;
  if (d > half) {
    pos.x = p.x + (dx / d) * half;
    pos.z = p.z + (dz / d) * half;
  }
}
const tubeHold = new THREE.Vector3();

// Mountain bores you can walk. A span of track, not a pile of boxes, so there
// are no gaps that turn the hillside back into a wall.
const TUNNEL_WALKS = [];
export function addTunnelWalk(table, s0, s1, halfW) {
  TUNNEL_WALKS.push({
    table,
    s0: Math.min(s0, s1) - 18,
    s1: Math.max(s0, s1) + 18,
    halfW,
  });
}

function tunnelFloor(x, z, feetY, surf) {
  let best = null, bestD = 1e9;
  for (const t of TUNNEL_WALKS) {
    const n = t.table.nearest(x, z, t.halfW + 0.6);
    if (!n || n.d > t.halfW || n.s < t.s0 || n.s > t.s1) continue;
    if (n.d >= bestD) continue;
    best = n;
    bestD = n.d;
  }
  if (!best) return null;
  const floorY = best.y - 0.02;
  const ceilY = best.y + 6.1;
  if (feetY != null && feetY > ceilY + 1.3 && feetY > surf - 1.2) return null;
  return { floorY, ceilY };
}
export function addInterior(cx, cz, yaw, halfW, halfL, floorY, ceilY) {
  INTERIORS.push({
    cx, cz, cos: Math.cos(yaw), sin: Math.sin(yaw), halfW, halfL, floorY,
    ceilY: ceilY == null ? floorY + 4 : ceilY, src: traceSrc(),
  });
  if (_srcNext) { INTERIORS[INTERIORS.length - 1].src = _srcNext; _srcNext = null; }
}

function insideZone(zone, x, z) {
  const dx = x - zone.cx, dz = z - zone.cz;
  const lx = dx * zone.cos - dz * zone.sin;
  const lz = dx * zone.sin + dz * zone.cos;
  return Math.abs(lx) <= zone.halfW && Math.abs(lz) <= zone.halfL;
}

// if (x,z) is inside an interior, return that room's floor and ceiling.
// Pass feetY so a tunnel under a hill is not mixed with the stair above it.
export function interiorAt(x, z, feetY) {
  let floorY = Infinity, ceilY = -Infinity, hit = false;
  let best = null, bestSpan = Infinity;
  for (const zone of INTERIORS) {
    if (!insideZone(zone, x, z)) continue;
    if (feetY == null) {
      hit = true;
      if (zone.floorY < floorY) floorY = zone.floorY;
      if (zone.ceilY > ceilY) ceilY = zone.ceilY;
      continue;
    }
    if (feetY > zone.ceilY + 1.1 || feetY < zone.floorY - 1.2) continue;
    const span = zone.ceilY - zone.floorY;
    if (span < bestSpan) { bestSpan = span; best = zone; }
  }
  if (feetY != null && !best) {
    const walk = tunnelFloor(x, z, feetY, heightAt(x, z));
    if (walk && feetY <= walk.ceilY + 1.2 && feetY >= walk.floorY - 1.6) return walk;
    const surf = heightAt(x, z);
    if (feetY < surf - 1.6) {
      const tube = tubeBand(x, z, surf);
      if (tube && feetY <= tube.ceilY + 1.2 && feetY >= tube.floorY - 1.4) return tube;
    }
  } else if (feetY == null && !hit) {
    const tube = tubeBand(x, z, heightAt(x, z));
    if (tube) return tube;
  }
  if (feetY != null) return best ? { floorY: best.floorY, ceilY: best.ceilY } : null;
  return hit ? { floorY, ceilY } : null;
}

// solid buildings: oriented boxes the player can't walk through
export const BLOCKERS = [];
// Rooms dug under a building (the airports' Lower Level, lowerlevel.js). Inside a cut, someone whose feet are below
// levelY does not meet the floors (walkables) and walls (blockers) of the building overhead: anything whose top is
// above levelY. A hole (a stair well) also takes the overhead floor away for everyone standing over it.
export const UNDER_CUTS = [];
export function addUnderCut(cx, cz, yaw, halfW, halfL, levelY, hole = false) {
  UNDER_CUTS.push({ cx, cz, cos: Math.cos(yaw), sin: Math.sin(yaw), halfW, halfL, levelY, hole });
}
// the cut this point is under (feet below its level), or a hole it stands over; else null
function underCut(x, z, y) {
  for (let i = 0; i < UNDER_CUTS.length; i++) {
    const c = UNDER_CUTS[i];
    if ((c.hole || (y != null && y < c.levelY)) && insideZone(c, x, z)) return c;
  }
  return null;
}
// botY (optional) = where the building's foundations stop. Anything deeper —
// a subway platform under a tower — can be walked through freely.
export function addBlocker(cx, cz, yaw, halfW, halfL, topY, botY = -Infinity) {
  BLOCKERS.push({ cx, cz, cos: Math.cos(yaw), sin: Math.sin(yaw), halfW, halfL, topY, botY, src: traceSrc() });
  if (_srcNext) { BLOCKERS[BLOCKERS.length - 1].src = _srcNext; _srcNext = null; }
  return BLOCKERS[BLOCKERS.length - 1];          // (a gate can lift it: set topY to -Infinity to open, back to close)
}

// Four walls of a rectangular room with a doorway gap on the +local-Z face
// (front). Use with a walkable floor so the player can walk inside without a
// solid footprint blocker sealing them out.
export function addRoomWalls(cx, cz, yaw, halfW, halfL, topY, doorHalfW = 1.15) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const put = (lx, lz, hw, hl) => {
    addBlocker(cx + lx * c + lz * s, cz - lx * s + lz * c, yaw, hw, hl, topY);
  };
  put(0, -halfL, halfW, 0.3);              // back
  put(-halfW, 0, 0.3, halfL);              // left
  put(halfW, 0, 0.3, halfL);               // right
  const side = halfW - doorHalfW;
  if (side > 0.15) {
    put((-halfW - doorHalfW) / 2, halfL, side / 2, 0.3); // front left of door
    put((halfW + doorHalfW) / 2, halfL, side / 2, 0.3);  // front right of door
  }
}

// push a position out of any building it overlaps (player radius included)
export function resolveBlockers(pos, radius = 0.55) {
  if (VESSELS.length) vesselResolve(pos, radius);
  const cut = UNDER_CUTS.length ? underCut(pos.x, pos.z, pos.y) : null;
  for (const b of BLOCKERS) {
    if (cut && !cut.hole && b.topY > cut.levelY) continue;   // a wall of the building overhead, not down here
    const dx = pos.x - b.cx, dz = pos.z - b.cz;
    if (Math.abs(dx) > b.halfW + b.halfL + 3 || Math.abs(dz) > b.halfW + b.halfL + 3) continue;
    if (pos.y > b.topY - 0.3) continue; // above the roof — not blocked
    if (pos.y < b.botY - 2.2) continue; // well below the foundations — not blocked
    const lx = dx * b.cos - dz * b.sin;
    const lz = dx * b.sin + dz * b.cos;
    const px = b.halfW + radius - Math.abs(lx);
    const pz = b.halfL + radius - Math.abs(lz);
    if (px <= 0 || pz <= 0) continue;
    let ox = 0, oz = 0;
    if (px < pz) ox = lx >= 0 ? px : -px;
    else oz = lz >= 0 ? pz : -pz;
    pos.x += ox * b.cos + oz * b.sin;
    pos.z += -ox * b.sin + oz * b.cos;
  }
}

// How far along the straight line from a to b can a camera go before a building
// is in the way? 1 = the whole line is clear, otherwise the fraction of the way
// to the first wall. (Lines that pass over a roof are clear.)
export function clearFraction(ax, ay, az, bx, by, bz) {
  let best = VESSELS.length ? vesselClear(ax, ay, az, bx, by, bz) : 1;
  const minX = Math.min(ax, bx), maxX = Math.max(ax, bx), minZ = Math.min(az, bz), maxZ = Math.max(az, bz);
  const cut = UNDER_CUTS.length ? underCut(ax, az, Math.max(ay, by)) : null;      // (a camera in a room under a building)
  for (let i = 0; i < BLOCKERS.length; i++) {
    const b = BLOCKERS[i];
    if (cut && !cut.hole && b.topY > cut.levelY) continue;
    const reach = b.halfW + b.halfL;
    if (b.cx < minX - reach || b.cx > maxX + reach || b.cz < minZ - reach || b.cz > maxZ + reach) continue;
    // the line in the box's own frame
    const ex = ax - b.cx, ez = az - b.cz, fx = bx - b.cx, fz = bz - b.cz;
    const x0 = ex * b.cos - ez * b.sin, z0 = ex * b.sin + ez * b.cos;
    const dx = (fx * b.cos - fz * b.sin) - x0, dz = (fx * b.sin + fz * b.cos) - z0;
    let t0 = 0, t1 = best, miss = false;
    if (Math.abs(dx) < 1e-9) { if (Math.abs(x0) > b.halfW) miss = true; }
    else {
      let ta = (-b.halfW - x0) / dx, tb = (b.halfW - x0) / dx;
      if (ta > tb) { const q = ta; ta = tb; tb = q; }
      if (ta > t0) t0 = ta;
      if (tb < t1) t1 = tb;
    }
    if (!miss) {
      if (Math.abs(dz) < 1e-9) { if (Math.abs(z0) > b.halfL) miss = true; }
      else {
        let ta = (-b.halfL - z0) / dz, tb = (b.halfL - z0) / dz;
        if (ta > tb) { const q = ta; ta = tb; tb = q; }
        if (ta > t0) t0 = ta;
        if (tb < t1) t1 = tb;
      }
    }
    if (miss || t0 > t1 || t0 <= 0) continue;        // misses, or we are standing inside its footprint
    const y = ay + (by - ay) * t0;
    if (y > b.topY + 0.2) continue;                  // goes over the roof
    if (b.botY !== undefined && y < b.botY - 1) continue;
    best = t0;
  }
  return best;
}

// what the player stands on. Pass feetY when you have it so a tunnel under a
// hill does not suck you through the ground, and stairs pick the step you are on.
export function groundHeightAt(x, z, feetY) {
  let h = heightAt(x, z);
  let under = Infinity;
  let stair = -Infinity;
  let stairHit = false;
  for (const zone of INTERIORS) {
    if (!insideZone(zone, x, z)) continue;
    if (feetY == null) {
      under = Math.min(under, zone.floorY);
      continue;
    }
    if (feetY > zone.ceilY + 1.2 && feetY > h - 1.6) continue;
    if (zone.floorY > feetY + 1.4) continue;
    if (zone.floorY > stair) { stair = zone.floorY; stairHit = true; }
  }
  if (feetY != null) {
    const walk = tunnelFloor(x, z, feetY, h);
    if (walk && walk.floorY <= feetY + 1.6 && walk.floorY >= feetY - 3.2 && walk.floorY > stair) {
      stair = walk.floorY;
      stairHit = true;
    }
  }
  if (feetY == null || feetY < h - 1.6) {
    const tube = tubeBand(x, z, h);
    if (tube) {
      if (feetY == null) under = Math.min(under, tube.floorY);
      else if (tube.floorY <= feetY + 1.4 && tube.floorY > stair) {
        stair = tube.floorY;
        stairHit = true;
      }
    }
  }
  if (feetY == null) {
    if (under < Infinity) h = under;
  } else if (stairHit) h = stair;
  const cut = UNDER_CUTS.length ? underCut(x, z, feetY) : null;
  for (const w of WALKABLES) {
    if (w.under !== null && feetY != null && feetY < w.under) continue;
    if (cut && w.topY > cut.levelY) continue;              // the building's floor overhead (or over the stair well)
    if (insideZone(w, x, z)) h = Math.max(h, w.topY);
  }
  if (_deckCount) {
    const s = deckSupportAt(x, z, h);
    if (s > h) h = s;
  }
  if (VESSELS.length && feetY != null) {               // (no feet height: the land; the camera asks vesselFloorAt itself)
    const s = vesselFloorAt(x, z, feetY);
    if (s > h) h = s;
  }
  return h;
}

// --- color ------------------------------------------------------------------
const _ca = new THREE.Color(), _cb = new THREE.Color(), _out = new THREE.Color();

function zoneColor(x, z, h, out) {
  const wT = smoothstep(450, 850, x);
  const wM = smoothstep(450, 850, -x);
  const wD = Math.max(0, 1 - wT - wM);
  out.setRGB(0, 0, 0);
  if (wT > 0) {
    _ca.set(0x5da944).lerp(_cb.set(0x77b753), fbm(x * 0.03, z * 0.03, 2));
    out.r += _ca.r * wT; out.g += _ca.g * wT; out.b += _ca.b * wT;
  }
  if (wD > 0) {
    const rocky = h > 14 ? smoothstep(14, 22, h) : 0;
    _ca.set(0xd6a06a).lerp(_cb.set(0xb35f3a), rocky);
    out.r += _ca.r * wD; out.g += _ca.g * wD; out.b += _ca.b * wD;
  }
  if (wM > 0) {
    if (h > 52) _ca.set(0xeef2f5);                       // snow
    else if (h > 16) _ca.set(0x8d8d86).lerp(_cb.set(0x6f6f66), fbm(x * 0.02, z * 0.02, 2)); // rock
    else _ca.set(0x5e8c4a);                               // valley grass
    out.r += _ca.r * wM; out.g += _ca.g * wM; out.b += _ca.b * wM;
  }
  // the new country tints: dark forest floor north, red rock & lush hills south
  const wN = smoothstep(800, 1050, -z);
  if (wN > 0) {
    _ca.set(0x4a6b38).lerp(_cb.set(0x5d7c46), fbm(x * 0.02 + 11, z * 0.02, 2));
    out.lerp(_ca, wN * 0.9);
  }
  const wS = smoothstep(800, 1050, z);
  if (wS > 0) {
    const rocky = smoothstep(13, 24, h);
    _ca.set(0xc06a45).lerp(_cb.set(0x9e4a30), rocky);                 // badlands red
    const g = fbm(x * 0.03, z * 0.03, 2);                             // lush hill green
    _cb.setRGB(0.41 + 0.09 * g, 0.69 + 0.06 * g, 0.32 + 0.05 * g);
    _ca.lerp(_cb, smoothstep(60, 320, x));
    out.lerp(_ca, wS * 0.92);
  }
  // Wimberley Hills — a green cypress-hill oasis amid the red badlands: lush
  // green low, pale limestone bluffs up high on the summit massif
  if (x > -480 && x < 180 && z > 1600 && z < 2180) {
    const d = Math.hypot(x, z - 1965);
    if (d < 680) {
      const k = 1 - smoothstep(160, 680, d);
      const g = fbm(x * 0.025 + 5, z * 0.025, 2);
      _ca.setRGB(0.33 + 0.07 * g, 0.56 + 0.08 * g, 0.27 + 0.05 * g);  // hill-country green
      _ca.lerp(_cb.set(0xcdbf9c), smoothstep(46, 60, h));            // pale limestone up high
      out.lerp(_ca, k * 0.92);
    }
  }
  // Arizona: banded red-rock canyon walls down low, tan high desert up on top
  const wAZc = smoothstep(2680, 2940, -x) * smoothstep(720, 900, z) * (1 - smoothstep(1980, 2140, z));
  if (wAZc > 0) {
    const inGorge = (-x) > 3240 && Math.abs(z - 1180) < 150 && h < 9;
    if (inGorge) {
      const band = fbm(x * 0.04 + 2.5, h * 0.16, 2);              // horizontal-ish strata
      _ca.set(0xa6481f).lerp(_cb.set(0xcf7a3a), band);            // deep red ↔ orange rock
    } else {
      _ca.set(0xcb9156).lerp(_cb.set(0xab6634), fbm(x * 0.018 + 7, z * 0.018, 2)); // tan desert
    }
    out.lerp(_ca, wAZc * 0.94);
  }
  // Utah — pale salt flats down low, red rock up on the benches, snow on the
  // far range past the basin
  const wUTc = smoothstep(4500, 5300, -x);
  if (wUTc > 0) {
    if (h > 36) _ca.set(0xe7eef2);
    else if (h > 16) _ca.set(0xc45a32).lerp(_cb.set(0xd4894e), fbm(x * 0.02 + 3, z * 0.02, 2));
    else _ca.set(0xe7e2d2).lerp(_cb.set(0xd9d3c4), fbm(x * 0.015 + 8, z * 0.015, 2));
    out.lerp(_ca, wUTc * 0.94);
  }
  // Nevada basin, Sierra snow, California valley, then the Pacific
  const intoNVc = smoothstep(8400, 9000, -x);
  if (intoNVc > 0) {
    const sea = smoothstep(15000, 15500, -x);
    if (sea > 0.35) _ca.set(0x1d6ea5);
    else if (x < -14200 && h < 7) _ca.set(0xe6d2a2);
    else if (h > 40) _ca.set(0xeef2f5);
    else if (x < -12400) {
      const g = fbm(x * 0.02 + 5, z * 0.02, 2);
      _ca.setRGB(0.28 + 0.08 * g, 0.52 + 0.1 * g, 0.22 + 0.04 * g);
    } else _ca.set(0xc4a06a).lerp(_cb.set(0xa86840), fbm(x * 0.016 + 2, z * 0.016, 2));
    out.lerp(_ca, intoNVc * 0.95);
  }
  // northwoods lakeshores
  for (const lk of LAKES) {
    const d = Math.hypot(x - lk.x, z - lk.z);
    if (d < lk.r && h < lk.waterY + 0.7) { out.lerp(_ca.set(0x9c8a62), 0.7); break; }
  }
  // sandy beach / sea floor around the bay
  if (rectBlend(x, z, SITES.bay, 150) > 0.05) {
    if (h < -1.5) out.lerp(_ca.set(0x6b8c94), 0.8);
    else if (h < 0.8) out.lerp(_ca.set(0xdcc491), 0.85);
  }
  // gulf shore & lagoon — wide white-sand beach
  if (rectBlend(x, z, SITES.gulf, 180) > 0.05 || rectBlend(x, z, SITES.lagoon, 60) > 0.05) {
    if (h < -1.5) out.lerp(_ca.set(0x5f93a6), 0.8);
    else if (h < 1.0) out.lerp(_ca.set(0xe8d9a8), 0.9);
  }
  // Galveston Bay & endless Gulf — sea floor + white sand; the island is sandy
  if (x > 2050 && z > 850) {
    const onSea =
      rectBlend(x, z, SITES.galvbay, 150) > 0.05 ||
      rectBlend(x, z, SITES.galvgulf, 180) > 0.05 ||
      (SITES.openseaE && rectBlend(x, z, SITES.openseaE, 150) > 0.05);
    if (onSea) {
      if (h < -1.5) out.lerp(_ca.set(0x5f93a6), 0.8);
      else if (h < 1.2) out.lerp(_ca.set(0xe8d9a8), 0.9);
    }
    if (rectBlend(x, z, SITES.galvisle, 55) > 0.05 && h < 2.6) out.lerp(_ca.set(0xe2d2a0), 0.7);
    // the airport island's beach: pale sand from the water up to where the level ground starts
    if (z > AIR_ISLAND.z0 - 60 && h < 2.9 && h > -1.6 && airIslandDist(x, z) < 20) out.lerp(_ca.set(0xeadcae), smoothstep(2.9, 2.2, h) * 0.9);
    if (SITES.spyisle && rectBlend(x, z, SITES.spyisle, 60) > 0.05 && h < 4.5) {
      out.lerp(_ca.set(0x3a4a38), 0.75); // dark jungle scrub
    }
    if (rectBlend(x, z, SITES.shipchannel, 70) > 0.05 && h < -0.4) out.lerp(_ca.set(0x4f7f93), 0.85);
  }
  // the Monster Truck Arena — packed tan dirt show-grounds & parking apron
  if (x > 2680 && x < 3120 && z > 870 && z < 1230 && rectBlend(x, z, SITES.arena, 55) > 0.05) {
    out.lerp(_ca.set(0x9c8460), 0.72);
  }
  // Aspen — snow on the shelf & the high range, pale ice on the frozen lake
  if (x > -1640 && x < -820 && z > 780 && z < 1740) {
    if (h > 58 || rectBlend(x, z, SITES.aspen, 70) > 0.05) out.lerp(_ca.set(0xeef2f5), 0.85);
    if (rectBlend(x, z, SITES.aspenlake, 30) > 0.05 && h < 71.8) out.lerp(_ca.set(0xcfe6ee), 0.82);
  }
  // Arkansas — deep green Ozark forest on the new northeast hills
  if (x > 5000 && x < 8300 && z > -4200 && z < 200 && h > 8) {
    const wx = smoothstep(5000, 5550, x) * (1 - smoothstep(7800, 8300, x));
    const wz = smoothstep(-4200, -3600, z) * (1 - smoothstep(-250, 200, z));
    if (wx * wz > 0.2) {
      const g = fbm(x * 0.02 + 4, z * 0.02, 2);
      _ca.setRGB(0.22 + 0.08 * g, 0.48 + 0.1 * g, 0.2 + 0.05 * g);
      out.lerp(_ca, wx * wz * 0.92);
    }
  }
  // wet sandy riverbanks
  if (river) {
    const rn = river.nearest(x, z, 30);
    if (rn && rn.d < 12) out.lerp(_ca.set(0x9c8a62), (1 - smoothstep(4, 12, rn.d)) * 0.7);
  }
  // Summer in the San Juans, along the Durango & Silverton: meadow and forest floor low down, bare
  // rock above the trees, snow only on the peaks. (Cliffs are turned to rock afterwards, by their steepness.)
  const kb = dsBand(x, z);
  if (kb > 0) {
    const n = fbm(x * 0.013 + 5, z * 0.013, 2), n2 = fbm(x * 0.05, z * 0.05 + 9, 2);
    _ca.set(0x64913f).lerp(_cb.set(0x3d6a33), n);
    const rockK = smoothstep(DS_TREELINE - 25, DS_TREELINE + 25, h + 34 * (n2 - 0.5));
    if (rockK > 0) _ca.lerp(_cb.set(0x8a8478), rockK);
    const snowK = smoothstep(262, 296, h + 44 * (n2 - 0.5));
    if (snowK > 0) _ca.lerp(_cb.set(0xf1f4f7), snowK);
    out.lerp(_ca, Math.min(1, kb * 1.6));
    if (dsr) {                                      // wet gravel and rock along the river, round the pool and the lake
      const rn = dsr.table.nearest(x, z, 26);
      let wet = rn ? 1 - smoothstep(dsr.halfW + 1, dsr.halfW + 13, rn.d) : 0;
      for (const p of [dsr.pool, dsr.lake]) wet = Math.max(wet, 1 - smoothstep(p.r, p.r + 14, Math.hypot(x - p.x, z - p.z)));
      if (wet > 0) out.lerp(_ca.set(0x8d8573).lerp(_cb.set(0x6f6a5e), fbm(x * 0.08, z * 0.08, 2)), wet * 0.9);
    }
  }
  return out;
}
const DS_TREELINE = 205;

// --- terrain mesh -----------------------------------------------------------
// The map is big. Tiles inside the old map are built at startup. Tiles out in
// the new land are built when you get close, and dropped when you leave.
const TILE = 720;
const LOAD_R2 = 2800 * 2800;
const UNLOAD_R2 = 3600 * 3600;
const HOME = { minX: -4200, maxX: 4200, minZ: -2200, maxZ: 3200 };
const STEP = 9.13;
let stream = null;
let _pineGeo = null, _pineGeoLow = null;

function tileKey(ix, iz) { return ix + '_' + iz; }

function tileCounts() {
  return {
    ix1: Math.ceil(WORLD.sizeX / TILE),
    iz1: Math.ceil(WORLD.sizeZ / TILE),
  };
}

function overlapsHome(ix, iz) {
  const x0 = WORLD.minX + ix * TILE;
  const z0 = WORLD.minZ + iz * TILE;
  return x0 < HOME.maxX && x0 + TILE > HOME.minX && z0 < HOME.maxZ && z0 + TILE > HOME.minZ;
}

// --- the ground exactly as it is drawn -------------------------------------------------------
// The terrain mesh is a fixed grid (about 9 m). Between grid points the drawn ground is a flat triangle,
// not heightAt(). Whatever must meet the drawn ground exactly (the walls of a tunnel mouth, a rock ledge
// carrying a track along a cliff) asks here. Heights at the grid points are remembered.
const _gridH = new Map();
export function meshHeightAt(x, z) {
  const tx = Math.floor((x - WORLD.minX) / TILE), tz = Math.floor((z - WORLD.minZ) / TILE);
  const x0 = WORLD.minX + tx * TILE, z0 = WORLD.minZ + tz * TILE;
  const x1 = Math.min(WORLD.maxX, x0 + TILE), z1 = Math.min(WORLD.maxZ, z0 + TILE);
  if (tx < 0 || tz < 0 || x1 <= x0 || z1 <= z0) return heightAt(x, z);
  const sx = Math.max(1, Math.round((x1 - x0) / STEP)), sz = Math.max(1, Math.round((z1 - z0) / STEP));
  const dx = (x1 - x0) / sx, dz = (z1 - z0) / sz;
  const i = Math.min(sx - 1, Math.floor((x - x0) / dx)), j = Math.min(sz - 1, Math.floor((z - z0) / dz));
  const u = (x - (x0 + i * dx)) / dx, v = (z - (z0 + j * dz)) / dz;
  const base = (tx * 256 + tz) * 16384;
  const H = (a, b) => {
    const key = base + a * 128 + b;
    let h = _gridH.get(key);
    if (h === undefined) { h = heightAt(x0 + a * dx, z0 + b * dz); _gridH.set(key, h); }
    return h;
  };
  // each square is two triangles, split from its (x0, z1) corner to its (x1, z0) corner
  if (u + v <= 1) { const ha = H(i, j); return ha + u * (H(i + 1, j) - ha) + v * (H(i, j + 1) - ha); }
  const hc = H(i + 1, j + 1);
  return hc + (1 - u) * (H(i, j + 1) - hc) + (1 - v) * (H(i + 1, j) - hc);
}
// the highest and lowest the drawn ground gets within r of a spot (r up to a few metres)
export function meshRangeAt(x, z, r, out = { lo: 0, hi: 0 }) {
  let lo = Infinity, hi = -Infinity;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = meshHeightAt(x + a * r, z + b * r); if (h < lo) lo = h; if (h > hi) hi = h; }
  out.lo = lo; out.hi = hi;
  return out;
}

// --- holes in the drawn ground -----------------------------------------------------------------
// A tunnel mouth cannot be cut into a 9 m grid: the hillside would lie across the rails for a few metres
// either side of the portal. So each mouth has a box in which the ground is simply not drawn (the portal's
// own walls and floor are built to fill what that leaves open). Only the nearest few are live at a time.
export const TERRAIN_HOLES = [];
export function addTerrainHole(x, y, z, yaw, halfW, halfH, halfL) {
  const h = { x, y, z, c: Math.cos(yaw), s: Math.sin(yaw), halfW, halfH, halfL, d2: 0 };
  TERRAIN_HOLES.push(h);
  return h;
}
const _nearHoles = [];
function nearHoles(x, z) {
  _nearHoles.length = 0;
  for (const h of TERRAIN_HOLES) {
    h.d2 = (h.x - x) * (h.x - x) + (h.z - z) * (h.z - z);
    if (h.d2 > 1400 * 1400) continue;
    let k = _nearHoles.length;
    if (k < HOLE_N) _nearHoles.push(h); else if (h.d2 < _nearHoles[k - 1].d2) _nearHoles[k - 1] = h; else continue;
    for (k = _nearHoles.length - 1; k > 0 && _nearHoles[k].d2 < _nearHoles[k - 1].d2; k--) { const t = _nearHoles[k]; _nearHoles[k] = _nearHoles[k - 1]; _nearHoles[k - 1] = t; }
  }
  const A = GFX_HOLES.a.value, B = GFX_HOLES.b.value;
  for (let i = 0; i < HOLE_N; i++) {
    const h = _nearHoles[i];
    if (h) { A[i].set(h.x, h.y, h.z, h.halfL); B[i].set(h.c, h.s, h.halfW, h.halfH); } else A[i].w = 0;
  }
}
// is this spot of ground inside one of the holes? (nothing is planted there)
export function inTerrainHole(x, z, pad = 0) {
  for (const h of TERRAIN_HOLES) {
    const dx = x - h.x, dz = z - h.z;
    if (Math.abs(dx * h.s + dz * h.c) < h.halfL + pad && Math.abs(dx * h.c - dz * h.s) < h.halfW + pad) return true;
  }
  return false;
}

// A tile is 6,400 points of ground, each worked out from every hill, pad and cutting near it: 100 to 200 ms in the
// busy places. So a tile is built in three parts: begin (the flat sheet), the points (which can be done a few
// milliseconds at a time over many frames), and finish (normals, rock, the mesh, the trees).
function beginTile(ix, iz, core) {
  const x0 = WORLD.minX + ix * TILE;
  const z0 = WORLD.minZ + iz * TILE;
  const x1 = Math.min(WORLD.maxX, x0 + TILE);
  const z1 = Math.min(WORLD.maxZ, z0 + TILE);
  const segX = Math.max(1, Math.round((x1 - x0) / STEP));
  const segZ = Math.max(1, Math.round((z1 - z0) / STEP));
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return { ix, iz, core, x0, z0, x1, z1, geo, pos, colors, cx, cz, i: 0 };
}
// works out points until they are all done (true) or `budget` ms have gone (false)
function stepTile(job, budget) {
  const { pos, colors, cx, cz } = job, cnt = pos.count, t0 = budget === Infinity ? 0 : performance.now();
  for (let i = job.i; i < cnt; i++) {
    const x = cx + pos.getX(i), z = cz + pos.getZ(i);
    const h = heightAt(x, z);
    pos.setY(i, h);
    zoneColor(x, z, h, _out);
    const n = tracks.length ? nearestTrack(x, z, 40) : null;
    if (n && n.d < 14) {
      const w = 1 - smoothstep(5, 14, n.d);
      _out.lerp(_ca.set(0x8a6f52), w * 0.85);
    }
    const v = 0.93 + 0.14 * fbm(x * 0.11 + 31, z * 0.11, 1);
    colors[i * 3] = _out.r * v; colors[i * 3 + 1] = _out.g * v; colors[i * 3 + 2] = _out.b * v;
    if (budget !== Infinity && (i & 63) === 63 && performance.now() - t0 > budget) { job.i = i + 1; return false; }
  }
  job.i = cnt;
  return true;
}
function finishTile(job) {
  const { ix, iz, core, x0, z0, x1, z1, geo, pos, colors, cx, cz } = job;
  geo.computeVertexNormals();
  if (x0 < DSB.x1 && x1 > DSB.x0 && z0 < DSB.z1 && z1 > DSB.z0) {
    // in the Durango & Silverton's mountains, steep ground is bare rock
    const nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const ny = nor.getY(i);
      if (ny > 0.82) continue;
      const x = cx + pos.getX(i), z = cz + pos.getZ(i), kb = dsBand(x, z);
      if (kb <= 0) continue;
      const w = (1 - smoothstep(0.6, 0.82, ny)) * Math.min(1, kb * 1.6), v = 0.82 + 0.3 * fbm(x * 0.09, z * 0.09 + 3, 2);
      _ca.set(0x8f877a).lerp(_cb.set(0x6b6258), fbm(x * 0.021, z * 0.021 + 7, 2));
      colors[i * 3] += (_ca.r * v - colors[i * 3]) * w; colors[i * 3 + 1] += (_ca.g * v - colors[i * 3 + 1]) * w; colors[i * 3 + 2] += (_ca.b * v - colors[i * 3 + 2]) * w;
    }
    // the Silverton mine's fan is waste rock and tailings, not grass
    if (dsMine && x0 < dsMine.x + dsMine.r && x1 > dsMine.x - dsMine.r && z0 < dsMine.z + dsMine.r && z1 > dsMine.z - dsMine.r) {
      for (let i = 0; i < pos.count; i++) {
        const x = cx + pos.getX(i), z = cz + pos.getZ(i), d = Math.hypot(x - dsMine.x, z - dsMine.z);
        if (d > dsMine.r) continue;
        const cone = dsMine.top - dsMine.slope * Math.sqrt(d * d + 4), w = 1 - smoothstep(0.1, 1.2, Math.abs(pos.getY(i) - cone));
        if (w <= 0) continue;
        const v = 0.8 + 0.34 * fbm(x * 0.13, z * 0.13 + 9, 2);
        _ca.set(0xa39a86).lerp(_cb.set(0x8f8266), fbm(x * 0.05 + 3, z * 0.05, 2));
        colors[i * 3] += (_ca.r * v - colors[i * 3]) * w; colors[i * 3 + 1] += (_ca.g * v - colors[i * 3 + 1]) * w; colors[i * 3 + 2] += (_ca.b * v - colors[i * 3 + 2]) * w;
      }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, stream.mat);
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  stream.group.add(mesh);
  let trees = null;
  if (!core) trees = tileTrees(ix, iz, x0, z0, x1, z1);
  stream.tiles.set(tileKey(ix, iz), { mesh, trees, cx, cz, core });}
function makeTile(ix, iz, core) { const job = beginTile(ix, iz, core); stepTile(job, Infinity); finishTile(job); }

function tileTrees(ix, iz, x0, z0, x1, z1) {
  const rng = mulberry32((ix + 50) * 10007 + (iz + 20) * 97);
  const spots = [];
  for (let n = 0; n < 28; n++) {
    const x = x0 + rng() * (x1 - x0);
    const z = z0 + rng() * (z1 - z0);
    if (!siteClear(x, z)) continue;
    const h = heightAt(x, z);
    if (x < -15050) continue;
    if (x < -8600 && x > -12400 && h < 22) continue;
    if (h < 6 || h > 70 || slopeAt(x, z) > 0.8) continue;
    spots.push([x, z, h, 0.8 + rng() * 0.9, rng() * Math.PI * 2]);
  }
  if (x0 < DSB.x1 && x1 > DSB.x0 && z0 < DSB.z1 && z1 > DSB.z0) {
    // the Durango & Silverton's mountains are forest: thick near the line where it is seen, thinner far up
    for (let n = 0; n < 520; n++) {
      const x = x0 + rng() * (x1 - x0), z = z0 + rng() * (z1 - z0), roll = rng(), sc = 0.9 + rng() * 1.1, yaw = rng() * Math.PI * 2;
      if (dsBand(x, z) <= 0.05) continue;
      const d = dsDistance(x, z);
      if (roll > (d < 320 ? 1 : d < 800 ? 0.5 : 0.24)) continue;
      if (dsMeadow(x, z)) continue;                                  // meadows between the stands
      if (!siteClear(x, z)) continue;
      const h = heightAt(x, z);
      if (h > DS_TREELINE - 12 || slopeAt(x, z) > 1.25) continue;
      spots.push([x, z, h, sc, yaw]);
    }
  }
  if (!spots.length || !_pineGeo) return null;
  const inst = new THREE.InstancedMesh(_pineGeo, TREE_MAT, spots.length);
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const e = new THREE.Euler();
  for (let i = 0; i < spots.length; i++) {
    const [x, z, h, sc, yaw] = spots[i];
    e.set(0, yaw, 0);
    q.setFromEuler(e);
    p.set(x, h - 0.15, z);
    s.set(sc, sc, sc);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  tintInstances(inst, rng);
  inst.computeBoundingSphere();
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.matrixAutoUpdate = false;
  if (_pineGeoLow) registerTreeLod(inst, _pineGeo, _pineGeoLow);
  stream.group.add(inst);
  return inst;
}

function dropTile(key, tile) {
  stream.group.remove(tile.mesh);
  tile.mesh.geometry.dispose();
  if (tile.trees) { unregisterTreeLod(tile.trees); stream.group.remove(tile.trees); tile.trees.dispose(); }
  stream.tiles.delete(key);
}

function warmDisc(x, z, radTiles) {
  const { ix1, iz1 } = tileCounts();
  const fix = Math.floor((x - WORLD.minX) / TILE);
  const fiz = Math.floor((z - WORLD.minZ) / TILE);
  for (let dz = -radTiles; dz <= radTiles; dz++) {
    for (let dx = -radTiles; dx <= radTiles; dx++) {
      const ix = fix + dx, iz = fiz + dz;
      if (ix < 0 || iz < 0 || ix >= ix1 || iz >= iz1) continue;
      if (!stream.tiles.has(tileKey(ix, iz))) makeTile(ix, iz, false);
    }
  }
}

function fillQueue(x, z) {
  const { ix1, iz1 } = tileCounts();
  const rad = Math.ceil(Math.sqrt(LOAD_R2) / TILE) + 1;
  const fix = Math.floor((x - WORLD.minX) / TILE);
  const fiz = Math.floor((z - WORLD.minZ) / TILE);
  const queue = [];
  for (let iz = fiz - rad; iz <= fiz + rad; iz++) {
    for (let ix = fix - rad; ix <= fix + rad; ix++) {
      if (ix < 0 || iz < 0 || ix >= ix1 || iz >= iz1) continue;
      if (stream.tiles.has(tileKey(ix, iz))) continue;
      const cx = WORLD.minX + (ix + 0.5) * TILE;
      const cz = WORLD.minZ + (iz + 0.5) * TILE;
      const dx = cx - x, dz = cz - z;
      if (dx * dx + dz * dz > LOAD_R2) continue;
      queue.push([ix, iz, dx * dx + dz * dz]);
    }
  }
  queue.sort((a, b) => a[2] - b[2]);
  stream.queue = queue;
}

// async: the home map is built now; the new land waits until you go there
export async function buildTerrain(onTick) {
  const group = new THREE.Group();
  const mat = makeTerrainMaterial();
  stream = { group, mat, tiles: new Map(), queue: [], focusX: 400, focusZ: 200 };
  _pineGeo = pineGeometry(41);
  _pineGeoLow = pineGeometryLow(41);
  const { ix1, iz1 } = tileCounts();
  const jobs = [];
  for (let iz = 0; iz < iz1; iz++) {
    for (let ix = 0; ix < ix1; ix++) if (overlapsHome(ix, iz)) jobs.push([ix, iz]);
  }
  for (let n = 0; n < jobs.length; n++) {
    if (onTick && n % 2 === 0) await onTick(n / jobs.length);
    makeTile(jobs[n][0], jobs[n][1], true);
  }
  return group;
}

let tileJob = null;            // the tile being worked out a little each frame (beginTile / stepTile / finishTile)
// Call each frame with the camera. Works on the next tile a little, drops far ones.
export function updateTerrainStream(x, z) {
  if (TERRAIN_HOLES.length) nearHoles(x, z);
  if (!stream) return;
  const jump = (x - stream.focusX) * (x - stream.focusX) + (z - stream.focusZ) * (z - stream.focusZ);
  stream.focusX = x;
  stream.focusZ = z;
  if (jump > 700 * 700) warmDisc(x, z, 1);
  if (!stream.queue.length || jump > 400 * 400) fillQueue(x, z);
  // The queued tiles are the ring out to 2.8 km; the ground under and around you is already there (the home tiles,
  // or warmDisc after a jump). They are built a few milliseconds a frame, closest first: 10 ms while a lot are
  // waiting (you have just arrived somewhere), 4 ms otherwise. It used to be two whole tiles EVERY frame (four
  // after a jump), and a tile takes 100 to 200 ms at the circuit: several seconds of frozen frames on arriving.
  if (tileJob && stream.tiles.has(tileKey(tileJob.ix, tileJob.iz))) tileJob = null;      // (built meanwhile by a jump's warmDisc)
  while (!tileJob && stream.queue.length) { const job = stream.queue.shift(); if (!stream.tiles.has(tileKey(job[0], job[1]))) tileJob = beginTile(job[0], job[1], false); }
  if (tileJob && stepTile(tileJob, stream.queue.length > 12 ? 10 : 4)) { finishTile(tileJob); tileJob = null; }
  let dropped = 0;
  for (const [key, tile] of stream.tiles) {
    if (tile.core) continue;
    const dx = tile.cx - x, dz = tile.cz - z;
    if (dx * dx + dz * dz > UNLOAD_R2) {
      dropTile(key, tile);
      if (++dropped >= 2) break;
    }
  }
}

// for the ground cover and the ground maps (gfx/groundcover.js, gfx/groundmap.js)
export { zoneColor as groundColorAt, nearestTrack as nearestTrackAt };
export function terrainGroup() { return stream ? stream.group : null; }

// Build the tiles under a teleport right away so you don't fall into a hole.
export function warmTerrain(x, z) {
  if (!stream) return;
  stream.focusX = x;
  stream.focusZ = z;
  warmDisc(x, z, 1);
  fillQueue(x, z);
}

// --- scenery (instanced trees, cacti, rocks) ---------------------------------
function slopeAt(x, z) {
  const d = 2.5;
  const hx = heightAt(x + d, z) - heightAt(x - d, z);
  const hz = heightAt(x, z + d) - heightAt(x, z - d);
  return Math.hypot(hx, hz) / (2 * d);
}

// keep scenery off the rails, roads-to-be, city, bay, building pads and river
// (Dec 2026) Roads keep their own strip clear: roads.js lists points along every country road and highway here, each
// with how far either side the asphalt, shoulder and verge reach, and no tree, bush or rock is scattered on them.
const ROAD_CLEAR = new Map(), ROAD_CELL = 40;
export function addRoadClear(x, z, r) {
  const i0 = Math.floor((x - r) / ROAD_CELL), i1 = Math.floor((x + r) / ROAD_CELL), j0 = Math.floor((z - r) / ROAD_CELL), j1 = Math.floor((z + r) / ROAD_CELL);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i + ',' + j; let a = ROAD_CLEAR.get(k); if (!a) ROAD_CLEAR.set(k, (a = [])); a.push(x, z, r); }
}
export function onRoadStrip(x, z) {
  const a = ROAD_CLEAR.get(Math.floor(x / ROAD_CELL) + ',' + Math.floor(z / ROAD_CELL));
  if (a) for (let i = 0; i < a.length; i += 3) { const dx = x - a[i], dz = z - a[i + 1]; if (dx * dx + dz * dz < a[i + 2] * a[i + 2]) return true; }
  return false;
}
function siteClear(x, z) {
  if (onRoadStrip(x, z)) return false;
  const n = tracks.length ? nearestTrack(x, z, 30) : null;
  if (n && n.d < 22) return false;
  if (rectBlend(x, z, SITES.austin, 30) > 0.02) return false;
  {
    const lk = SITES.ladybird;                      // no trees standing in Lady Bird Lake
    if (x > lk.x0 - 6 && x < lk.x1 + 6 && z > lk.z0 - 6 && z < lk.z1 + 6) return false;
  }
  if (rectBlend(x, z, SITES.bay, 30) > 0.02) return false;
  if (rectBlend(x, z, SITES.houston, 30) > 0.02) return false;
  if (rectBlend(x, z, SITES.galvisle, 30) > 0.02) return false;
  if (SITES.spyisle && rectBlend(x, z, SITES.spyisle, 40) > 0.02) return false;
  // no trees / rocks floating in the open Gulf
  if (rectBlend(x, z, SITES.galvgulf, 40) > 0.02) return false;
  if (SITES.openseaE && rectBlend(x, z, SITES.openseaE, 40) > 0.02) return false;
  if (rectBlend(x, z, SITES.galvbay, 30) > 0.02) return false;
  if (rectBlend(x, z, SITES.shipchannel, 30) > 0.02) return false;
  if (rectBlend(x, z, SITES.aspen, 40) > 0.02) return false;
  if (rectBlend(x, z, SITES.aspengolf, 20) > 0.02) return false;
  if (rectBlend(x, z, SITES.arena, 30) > 0.02) return false;
  if (rectBlend(x, z, SITES.sanantonio, 30) > 0.02 || rectBlend(x, z, SITES.saretail, 20) > 0.02) return false;
  for (const p of FLAT_PADS) {
    if (Math.hypot(x - p.x, z - p.z) < p.r + 15) return false;
  }
  if (Math.hypot(x - 1162, z + 116) < 46) return false;       // the turntable pit and the roundhouse beyond it (end of the Turntable Lead)
  for (const a of PUBLIC_AIRPORTS) if (airfieldBlend(x, z, a) > 0.5) return false;
  for (const a of CARGO_AIRPORTS) if (airfieldBlend(x, z, a) > 0.5) return false;
  for (const f of FIELD_LEVELS) if (fieldLevelBlend(x, z, f) > 0.5) return false;
  if (river) {
    const rn = river.nearest(x, z, 20);
    if (rn && rn.d < 13) return false;
  }
  if (dsr && x < DSB.x1 && x > DSB.x0 && dsWet(x, z, 6)) return false;
  return true;
}

async function scatter(rng, count, accept, onTick) {
  const out = [];
  let tries = 0;
  while (out.length < count && tries < count * 14) {
    tries++;
    if (onTick && tries % 1500 === 0) await onTick();
    const x = HOME.minX + rng() * (HOME.maxX - HOME.minX);
    const z = HOME.minZ + rng() * (HOME.maxZ - HOME.minZ);
    if (!siteClear(x, z)) continue;
    if (accept(x, z)) out.push([x, z]);
  }
  return out;
}

// true where the ground is the floor of one of the water basins (SITES with a waterY)
function underWater(x, z, gy) {
  for (const k in SITES) {
    const r = SITES[k];
    if (r && r.waterY != null && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1 && gy < r.waterY - 0.3) return true;
  }
  return false;
}

// lowGeo (trees): the simple far-off model. With it, the stand is cut into
// smaller pieces and each piece shows the full tree only when you are close.
function makeInstanced(parts, spots, rng, scaleMin, scaleMax, material = PART_MAT, lowGeo = null) {
  const root = new THREE.Group();
  if (!spots.length) return root;
  const geo = parts.isBufferGeometry ? parts : mergeParts(parts);
  const CHUNK = lowGeo ? 400 : 700;
  const buckets = new Map();
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  const pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const mats = new Array(spots.length);
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const s = lerp(scaleMin, scaleMax, rng());
    e.set(0, rng() * Math.PI * 2, 0);
    q.setFromEuler(e);
    const gy = heightAt(x, z);
    pos.set(x, gy - 0.15, z);
    sc.set(s, s * lerp(0.9, 1.2, rng()), s);
    // a spot on the sea bed (the Gulf off Sandy Pier is not in siteClear's list): the tree keeps its place in
    // the random sequence, so nothing else in the world moves, but it is drawn with no size
    if (underWater(x, z, gy)) sc.set(0, 0, 0);
    const mat = new THREE.Matrix4();
    mat.compose(pos, q, sc);
    mats[i] = mat;
    const key = ((x / CHUNK) | 0) * 100000 + ((z / CHUNK) | 0);
    let arr = buckets.get(key);
    if (!arr) buckets.set(key, arr = []);
    arr.push(i);
  }
  // One mesh for the whole forest is always "on screen", so the GPU drew every
  // tree every frame. Chunks let the camera skip the ones you aren't looking at.
  for (const arr of buckets.values()) {
    const inst = new THREE.InstancedMesh(geo, material, arr.length);
    for (let j = 0; j < arr.length; j++) inst.setMatrixAt(j, mats[arr[j]]);
    inst.instanceMatrix.needsUpdate = true;
    if (material === TREE_MAT) tintInstances(inst, rng);
    inst.computeBoundingSphere();
    inst.castShadow = true;
    inst.receiveShadow = true;
    if (lowGeo) registerTreeLod(inst, geo, lowGeo);
    root.add(inst);
  }
  return root;
}

// async for the same reason as buildTerrain — tens of thousands of heightAt
// probes; yields between batches so the browser never locks up
export async function buildScenery(onTick) {
  const group = new THREE.Group();
  const rng = mulberry32(20260610);

  const pineParts = [
    { geo: new THREE.CylinderGeometry(0.32, 0.45, 2.4, 6), color: 0x5c4028, y: 1.2 },
    { geo: new THREE.ConeGeometry(2.6, 4.2, 7), color: 0x2c5f33, y: 4.0 },
    { geo: new THREE.ConeGeometry(1.9, 3.4, 7), color: 0x347039, y: 6.6 },
    { geo: new THREE.ConeGeometry(1.2, 2.4, 7), color: 0x3d7d40, y: 8.8 },
  ];
  const pines = await scatter(rng, 4200, (x, z) => {
    const h = heightAt(x, z);
    if (z < -850) return h > 4 && slopeAt(x, z) < 0.85;          // the piney northwoods
    if (x < -2300) return h > 30 && h < 80 && slopeAt(x, z) < 0.9; // Snowridge slopes
    if (smoothstep(450, 850, -x) < 0.55) return false;
    return h > 6 && h < 50 && slopeAt(x, z) < 0.85;
  }, onTick);
  group.add(makeInstanced(pineGeometry(7), pines, rng, 0.8, 1.7, TREE_MAT, pineGeometryLow(7)));

  const oakParts = [
    { geo: new THREE.CylinderGeometry(0.4, 0.55, 2.2, 6), color: 0x6b4a2c, y: 1.1 },
    { geo: new THREE.DodecahedronGeometry(2.6, 0), color: 0x4f9140, y: 3.8, sy: 0.78 },
    { geo: new THREE.DodecahedronGeometry(1.7, 0), color: 0x60a44b, y: 4.6, x: 1.3, sy: 0.7 },
  ];
  const oaks = await scatter(rng, 2000, (x, z) => {
    if (z > 850 && x > 250) {
      if (Math.hypot(x - 890, z - 1055) < 240) return false; // not on New Braunfels or Gruene
      return slopeAt(x, z) < 0.5;
    }
    if (z > 850 || z < -850) return false;
    return smoothstep(450, 850, x) > 0.6 && slopeAt(x, z) < 0.5;
  }, onTick);
  {
    const o = { height: 2.6, spread: 3.3, dark: 0x1f3a19, light: 0x5d8a3a };
    group.add(makeInstanced(broadleafGeometry(19, o), oaks, rng, 0.8, 1.5, TREE_MAT, broadleafGeometryLow(19, o)));
  }

  // lush cottonwoods along the riverbanks — the relaxing part
  if (river) {
    const cottonwoodParts = [
      { geo: new THREE.CylinderGeometry(0.45, 0.6, 3.0, 6), color: 0x7a5c3a, y: 1.5 },
      { geo: new THREE.DodecahedronGeometry(3.2, 0), color: 0x55a04a, y: 5.0, sy: 0.85 },
      { geo: new THREE.DodecahedronGeometry(2.2, 0), color: 0x68b45a, y: 6.2, x: 1.6, sy: 0.75 },
      { geo: new THREE.DodecahedronGeometry(1.9, 0), color: 0x4c9342, y: 5.6, x: -1.5, sy: 0.7 },
    ];
    const cottonwoods = await scatter(rng, 650, (x, z) => {
      const rn = river.nearest(x, z, 70);
      return !!rn && rn.d > 14 && rn.d < 60 && slopeAt(x, z) < 0.7;
    }, onTick);
    const o = { height: 3.6, spread: 3.8, dark: 0x2a4a1e, light: 0x79a24a };
    group.add(makeInstanced(broadleafGeometry(23, o), cottonwoods, rng, 0.9, 1.7, TREE_MAT, broadleafGeometryLow(23, o)));
  }

  const cactusParts = [
    { geo: new THREE.CylinderGeometry(0.5, 0.55, 3.6, 7), color: 0x4d8a3d, y: 1.8 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 1.6, 6), color: 0x559343, x: 0.95, y: 2.6, rz: Math.PI / 2, sx: 1 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 1.3, 6), color: 0x559343, x: 1.45, y: 3.2 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 1.2, 6), color: 0x4d8a3d, x: -0.75, y: 2.2, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.3, 0.3, 1.0, 6), color: 0x4d8a3d, x: -1.1, y: 2.8 },
  ];
  const cacti = await scatter(rng, 520, (x, z) => {
    const wD = 1 - smoothstep(450, 850, x) - smoothstep(450, 850, -x);
    return wD > 0.6 && heightAt(x, z) < 16;
  }, onTick);
  group.add(makeInstanced(cactusParts, cacti, rng, 0.7, 1.3));

  // tall saguaros standing across the Arizona high desert (never in the gorge)
  const SAG = 0x4f7c3a, SAG2 = 0x59883f;
  const saguaroParts = [
    { geo: new THREE.CylinderGeometry(0.5, 0.62, 6.4, 9), color: SAG, y: 3.2 },
    { geo: new THREE.SphereGeometry(0.52, 8, 6), color: SAG2, y: 6.4 },
    { geo: new THREE.CylinderGeometry(0.26, 0.3, 1.7, 7), color: SAG, x: 0.85, y: 3.5, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.26, 0.26, 1.9, 7), color: SAG, x: 1.5, y: 4.45 },
    { geo: new THREE.SphereGeometry(0.3, 7, 5), color: SAG2, x: 1.5, y: 5.4 },
    { geo: new THREE.CylinderGeometry(0.24, 0.28, 1.5, 7), color: SAG, x: -0.8, y: 4.2, rz: Math.PI / 2 },
    { geo: new THREE.CylinderGeometry(0.24, 0.24, 1.6, 7), color: SAG, x: -1.4, y: 5.0 },
    { geo: new THREE.SphereGeometry(0.28, 7, 5), color: SAG2, x: -1.4, y: 5.8 },
  ];
  const saguaros = await scatter(rng, 360, (x, z) => {
    if (-x < 2940 || z < 900 || z > 1960) return false;          // Arizona plateau only
    if ((-x) > 3240 && Math.abs(z - 1180) < 170) return false;   // keep out of the gorge
    const h = heightAt(x, z);
    return h > 3 && h < 30 && slopeAt(x, z) < 0.6;
  }, onTick);
  group.add(makeInstanced(saguaroParts, saguaros, rng, 0.7, 1.4));

  const rockParts = [{ geo: new THREE.DodecahedronGeometry(1.6, 0), color: 0x9c7b5c, y: 0.6 }];
  const rocks = await scatter(rng, 650, (x, z) => {
    const wT = smoothstep(450, 850, x);
    return wT < 0.5; // desert + mountains
  }, onTick);
  group.add(makeInstanced(rockParts, rocks, rng, 0.6, 2.2));

  group.matrixAutoUpdate = false;
  return group;
}

// --- sky & clouds -----------------------------------------------------------
export function buildSky(scene) {
  scene.background = new THREE.Color(0x8ccff4);
  // Fog far extended so New York skyline/harbor stay readable (city is ~400 m across)
  scene.fog = new THREE.Fog(0xc8e4f2, 900, 4200);

  const hemi = new THREE.HemisphereLight(0xd4e8ff, 0x9a8868, 0.78);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3da, 2.05);
  sun.userData.hemi = hemi; // weather.js dims the ambience for night mode
  sun.castShadow = true;
  const lite = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 1; // tablets get lighter shadows
  sun.shadow.mapSize.set(lite ? 512 : 1024, lite ? 512 : 1024);
  sun.shadow.camera.left = -210; sun.shadow.camera.right = 210;
  sun.shadow.camera.top = 210; sun.shadow.camera.bottom = -210;
  sun.shadow.camera.near = 50; sun.shadow.camera.far = 980;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);
  return sun;
}

export function buildClouds() {
  return buildSoftClouds();
}

export function buildBoxClouds() {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const rng = mulberry32(777);
  for (let i = 0; i < 26; i++) {
    const cloud = new THREE.Group();
    const blobs = 2 + Math.floor(rng() * 3);
    for (let b = 0; b < blobs; b++) {
      const w = 18 + rng() * 26;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, 6 + rng() * 5, 12 + rng() * 14), mat);
      box.position.set((b - blobs / 2) * w * 0.55, rng() * 4, (rng() - 0.5) * 10);
      cloud.add(box);
    }
    cloud.position.set(WORLD.minX + rng() * WORLD.sizeX, 190 + rng() * 80, WORLD.minZ + rng() * WORLD.sizeZ);
    cloud.userData.speed = 3 + rng() * 3;
    group.add(cloud);
  }
  return group;
}

export function updateClouds(clouds, dt) {
  for (const c of clouds.children) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > WORLD.maxX + 200) c.position.x = WORLD.minX - 200;
  }
}
