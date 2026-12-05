// alaska.js — Alaska Railroad region for TCNM Railway: the numbers and the shape of the land.
// Placed in a pocket of its own, east of the main map (like New York). Compressed scale (~1:40 of the real 470 mi line).
// Core: Anchorage hub, south to Seward (coast + Kenai mountains), east to Whittier (port), north through
// Talkeetna / Denali / Healy to Fairbanks. Snow on the high ground, mountains both sides, spruce forest, flat interior.
// Only ARR trains run here (alaskaops.js); ships exchange cars at the two ports.
//
// This file is PURE (no three.js, no imports): it is loaded with the game and also runs in node
// (dev/test-alaska.mjs). Everything that builds meshes lives in the other alaska-*.js files, which are
// only fetched when the player first goes to Alaska (see alaska-boot.js).

export const ALASKA_ORIGIN = [16000, 0, -8000]; // world offset for the region
const OX = ALASKA_ORIGIN[0], OZ = ALASKA_ORIGIN[2];

// The pocket, in world coordinates. 3,200 m wide and 14,400 m long: whole 400 m terrain tiles (alaska-terrain.js).
export const ALASKA_BOUNDS = { minX: OX - 1500, maxX: OX + 1700, minZ: OZ - 5000, maxZ: OZ + 9400 };

// Mainline points (compressed), south to north. Format: [relX, railHeight, relZ] relative to the origin.
// The line is an OPEN track with a dead end at each terminal (it used to be closed into a loop by mistake).
export const ALASKA_MAIN_POINTS = [
  [-20, 2.0, -4460],  // end of track on the Seward dock
  [0, 2.0, -4200],    // Seward station
  [120, 8.0, -3800],  // Resurrection Bay climb
  [280, 25.0, -3200], // Kenai Mountains / Grandview
  [180, 10.0, -2600], // Portage (the Whittier branch leaves here)
  [40, 6.0, -1800],   // Girdwood
  [0, 4.0, -900],     // approaching Anchorage
  [0, 3.5, 0],        // Anchorage station
  [80, 4.0, 400],     // Wasilla direction
  [220, 8.0, 1200],   // Matanuska / Palmer
  [150, 15.0, 2200],  // Talkeetna
  [80, 35.0, 3400],   // Hurricane / Broad Pass
  [40, 48.0, 4600],   // Denali Park
  [20, 28.0, 5800],   // Healy
  [0, 12.0, 7200],    // Nenana
  [0, 6.0, 8600],     // Fairbanks station
  [0, 6.0, 8840],     // end of track
];

// Whittier branch, from the junction at Portage to the end of the dock. A train from Anchorage (southbound)
// takes the switch to the left. The first two points lie ON the main line: alaska-integration.js replaces
// them with points sampled from the main track itself, so the branch peels away as a smooth turnout.
export const WHITTIER_POINTS = [
  [180, 10.0, -2600], // Portage junction (on the main)
  [190, 11.5, -2659], // 60 m south along the main
  [245, 13.6, -2770], // still level with the climbing main beside it (alaska-integration.js sets this height from the main itself)
  [400, 9.0, -2850],  // down through the pass (the Anton Anderson tunnel in real life; an open cut here)
  [640, 2.6, -2890],  // Whittier
  [900, 2.6, -2960],  // end of track on the dock
];

// Stations along the main line, south to north (rel x, rel z). `side` is where the depot stands: +1 = right of
// a northbound train (east), -1 = left (west).
export const ALASKA_STATIONS = [
  { id: 'seward', name: 'Seward', x: 0, z: -4200, side: -1 },
  { id: 'portage', name: 'Portage', x: 180, z: -2600, side: 0 },
  { id: 'anchorage', name: 'Anchorage', x: 0, z: 0, side: 1 },
  { id: 'talkeetna', name: 'Talkeetna', x: 150, z: 2200, side: 1 },
  { id: 'denali', name: 'Denali Park', x: 40, z: 4600, side: 1 },
  { id: 'healy', name: 'Healy', x: 20, z: 5800, side: 0 },
  { id: 'fairbanks', name: 'Fairbanks', x: 0, z: 8600, side: 1 },
];
export const WHITTIER_STATION = { id: 'whittier', name: 'Whittier', x: 640, z: -2890, side: -1 };

// Sidings and yards (simplified for dispatcher)
export const ALASKA_YARDS = {
  anchorage: { main: 0, pass: 1, yard: 2, lead: 3 },
  seward: { port: 0, siding: 1 },
  fairbanks: { main: 0, yard: 1 },
  whittier: { port: 0, siding: 1 },
  denali: { pass: 0 },
};

export const ALASKA_SEA_Y = 0;        // the sea at Seward and Whittier

// ---- small pure helpers (copies of util.js's, so this file needs no imports) ----
const lerp = (a, b, t) => a + (b - a) * t;
function smoothstep(e0, e1, x) { let t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
function hash2(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sz);
}
function fbm(x, z, octaves) {
  let sum = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < octaves; i++) { sum += amp * vnoise(x * f, z * f); norm += amp; amp *= 0.5; f *= 2.07; }
  return sum / norm;
}

// ---- where the rails are (the control lines, in world coordinates) ----
const world = (p) => [OX + p[0], p[1], OZ + p[2]];
const MAIN = ALASKA_MAIN_POINTS.map(world), WHIT = WHITTIER_POINTS.map(world);
// nearest point on a control line: distance, the rail height there, and which side (+1 = right of travel)
function nearLine(L, x, z, out) {
  let best = Infinity;
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1];
    const dx = b[0] - a[0], dz = b[2] - a[2];
    let t = ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - (a[0] + dx * t), ez = z - (a[2] + dz * t);
    const d2 = ex * ex + ez * ez;
    if (d2 < best) { best = d2; out.y = a[1] + (b[1] - a[1]) * t; out.side = ((x - a[0]) * dz - (z - a[2]) * dx) >= 0 ? 1 : -1; }
  }
  out.d = Math.sqrt(best);
  return out;
}
const _m = { d: 0, y: 0, side: 1 }, _w = { d: 0, y: 0, side: 1 };

// how big the mountains are, by how far up the line you are (rel z, factor)
const AMP = [[-5000, 0.9], [-3700, 0.95], [-3300, 1.15], [-2300, 1.1], [-1700, 0.85], [-800, 0.5], [600, 0.45], [1700, 0.6],
  [2600, 1.0], [3300, 1.2], [5300, 1.2], [6300, 0.6], [7200, 0.35], [9400, 0.35]];
function regionAmp(rz) {
  if (rz <= AMP[0][0]) return AMP[0][1];
  for (let i = 1; i < AMP.length; i++) if (rz <= AMP[i][0]) { const a = AMP[i - 1], b = AMP[i]; return lerp(a[1], b[1], smoothstep(a[0], b[0], rz)); }
  return AMP[AMP.length - 1][1];
}

// 0..1: how far into the sea a spot is. Resurrection Bay lies east of the line at Seward and south of the dock;
// Passage Canal lies south of the branch at Whittier and east of its dock. The two join into one sea.
function seaAt(rx, rz, sMain, sWhit) {
  let w = 0;
  if (rz < -3840) {
    w = Math.max(w, smoothstep(-3860, -3960, rz) * smoothstep(62, 100, sMain));
    w = Math.max(w, smoothstep(-4478, -4525, rz));
  }
  if (rx > 540 && rz < -2400) {
    w = Math.max(w, smoothstep(560, 660, rx) * smoothstep(62, 100, sWhit));
    w = Math.max(w, smoothstep(918, 965, rx) * (1 - smoothstep(-2760, -2620, rz)));
  }
  return w;
}

// Everything about one spot of ground, before any track carves its shelf (world.js does that from the track
// tables themselves): { h, floor, d, sea }. floor = the valley floor there (just under the nearest rails),
// d = distance to the nearest line, sea = 0..1.
const _info = { h: 0, floor: 0, d: 0, sea: 0 };
export function alaskaGround(x, z, out = _info) {
  const rx = x - OX, rz = z - OZ;
  nearLine(MAIN, x, z, _m); nearLine(WHIT, x, z, _w);
  const wm = 1 / ((_m.d + 25) * (_m.d + 25)), ww = 1 / ((_w.d + 25) * (_w.d + 25));
  const floor = (_m.y * wm + _w.y * ww) / (wm + ww) - 1.2;
  const d = Math.min(_m.d, _w.d);
  const amp = regionAmp(rz);
  // the land follows the rails along the valley floor, rolls a little beside them, and climbs into mountains further out
  const ridge = Math.pow(1 - Math.abs(2 * fbm(x * 0.0032 + 7.3, z * 0.0032, 4) - 1), 1.5);
  let h = floor
    + smoothstep(110, 950, d) * (30 + 250 * ridge) * amp
    + smoothstep(45, 260, d) * 9 * (fbm(x * 0.011 + 3.1, z * 0.011, 3) - 0.4);
  // Denali: the great white mountain west of the line at Denali Park (it used to be a cone standing ON the track)
  const dd2 = (rx + 820) * (rx + 820) + (rz - 4700) * (rz - 4700);
  if (dd2 < 1500 * 1500) {
    // ridges and gullies down its flanks (it was a smooth dome), so rock shows through the snow on the steep faces
    const spur = Math.pow(1 - Math.abs(2 * fbm(x * 0.0085 + 1.7, z * 0.0085 + 4.1, 3) - 1), 1.3);
    h += 340 * Math.exp(-dd2 / (470 * 470)) * (0.62 + 0.3 * fbm(x * 0.006, z * 0.006 + 9, 3) + 0.38 * spur) * smoothstep(110, 420, d);
  }
  // a rim of hills round the edge of the pocket, so you never look off the end of the world
  const B = ALASKA_BOUNDS, edge = Math.min(x - B.minX, B.maxX - x, z - B.minZ, B.maxZ - z);
  if (edge < 450) h += (1 - smoothstep(0, 450, edge)) * 120;
  // dry land never dips under the sea (the rolling ground beside the low track at the two ports would make ponds)
  if (h < ALASKA_SEA_Y + 0.7) h = ALASKA_SEA_Y + 0.7;
  const sea = seaAt(rx, rz, _m.d * _m.side, _w.d * _w.side);
  if (sea > 0) h = lerp(h, ALASKA_SEA_Y - 8, sea);
  out.h = h; out.floor = floor; out.d = d; out.sea = sea;
  return out;
}

// Terrain height for the pocket (world.js calls this through alaska-filters.js). `base` is unused: the pocket
// lies outside the main map, so there is no other land to blend with.
export function alaskaHeight(x, z, base = 0) { return alaskaGround(x, z, _info).h; }

// Snow cover, 0..1: the high ground is white; the snow line is lowest in the Alaska Range (Broad Pass, Denali).
export function alaskaSnow(x, z, h) {
  const g = alaskaGround(x, z, _info);
  const top = h === undefined ? g.h : h, rz = z - OZ;
  const n = fbm(x * 0.02 + 5, z * 0.02, 2);
  return Math.min(1, Math.max(0, (top - g.floor - snowLine(rz) - 18 * (n - 0.5)) / 22));
}

// How thick the spruce forest is, 0..1 (0 on the snow, in the sea, on the rails and on bare tundra up high).
export function alaskaForest(x, z, h) {
  const g = alaskaGround(x, z, _info);
  if (g.sea > 0.02 || g.d < 16) return 0;
  const top = h === undefined ? g.h : h, rel = top - g.floor, rz = z - OZ;
  if (rel > 62 || top < ALASKA_SEA_Y + 1.2) return 0;
  const patch = fbm(x * 0.006 + 2.2, z * 0.006, 2);                                           // meadows between the stands
  const north = 1 - 0.55 * smoothstep(6200, 7600, rz);                                         // thinner in the interior
  const pass = 1 - 0.7 * smoothstep(3000, 3800, rz) * (1 - smoothstep(4900, 5500, rz));        // Broad Pass is open tundra
  // thick stands with open meadows between them, rather than an even sprinkle
  return smoothstep(0.3, 0.46, patch) * north * pass * (1 - smoothstep(40, 62, rel));
}
// (kept for alaska-filters.js: the old circular zones, now only a rough guide)
export const ALASKA_FOREST_ZONES = [
  { cx: 100, cz: 2000, r: 1500, density: 0.8 },
  { cx: -50, cz: 5000, r: 1200, density: 0.7 },
  { cx: 300, cz: -3000, r: 800, density: 0.6 },
];

// The colour of the ground at a spot whose final height is h. Writes [r, g, b] (0..1) into out.
// slope = how steep the ground is there (rise over run; 0 = level). Steep ground is bare rock, and holds no snow.
const mix3 = (out, c, t) => { out[0] += (c[0] - out[0]) * t; out[1] += (c[1] - out[1]) * t; out[2] += (c[2] - out[2]) * t; };
const TAIGA_A = [0.22, 0.33, 0.19], TAIGA_B = [0.30, 0.39, 0.22], MEADOW = [0.45, 0.50, 0.27], TUNDRA = [0.50, 0.46, 0.27],
  RUSSET = [0.52, 0.33, 0.20], ROCK = [0.42, 0.42, 0.41], ROCK_DARK = [0.29, 0.29, 0.31], SNOW = [0.95, 0.96, 0.98],
  SHINGLE = [0.46, 0.46, 0.43], SEABED = [0.28, 0.32, 0.33], ICE = [0.74, 0.88, 0.93];
const snowLine = (rz) => 78 - 38 * smoothstep(2400, 3600, rz) * (1 - smoothstep(5400, 6600, rz));     // metres above the valley floor
export function alaskaGroundColor(x, z, h, out = [0, 0, 0], slope = 0) {
  const g = alaskaGround(x, z, _info), rel = h - g.floor, rz = z - OZ, rx = x - OX;
  const n = fbm(x * 0.02 + 11, z * 0.02, 2);
  // forest floor under the stands, lighter grass in the meadows between them (the same patches alaskaForest plants by)
  const patch = fbm(x * 0.006 + 2.2, z * 0.006, 2);
  out[0] = TAIGA_A[0]; out[1] = TAIGA_A[1]; out[2] = TAIGA_A[2];
  mix3(out, TAIGA_B, n);
  mix3(out, MEADOW, (1 - smoothstep(0.26, 0.4, patch)) * 0.8);
  // open tundra up high and over Broad Pass, russet and gold in patches
  const pass = smoothstep(3000, 3800, rz) * (1 - smoothstep(4900, 5500, rz));
  const tundra = Math.max(smoothstep(22, 50, rel) * 0.85, 0.8 * pass);
  if (tundra > 0) {
    mix3(out, TUNDRA, tundra);
    mix3(out, RUSSET, tundra * smoothstep(0.42, 0.72, fbm(x * 0.013 + 40, z * 0.013 + 7, 2)) * 0.7);
  }
  // rock: high up, and wherever the ground is steep (cliffs and gullies)
  const steep = smoothstep(0.55, 1.0, slope);
  mix3(out, ROCK, Math.max(smoothstep(50, 72, rel), steep * smoothstep(6, 20, rel)));
  mix3(out, ROCK_DARK, steep * 0.6 * smoothstep(0.35, 0.65, fbm(x * 0.03 + 3, z * 0.03 + 19, 2)));
  // Portage Glacier: blue ice on the mountainside east of the junction (was a flat plane hanging in the air)
  const gl = Math.exp(-(((rx - 520) * (rx - 520)) / (190 * 190) + ((rz + 2480) * (rz + 2480)) / (120 * 120)));
  if (gl > 0.2 && rel > 12) mix3(out, ICE, smoothstep(0.2, 0.5, gl));
  // snow above the snow line, but not on the steep rock: the faces stay dark, the shelves and gullies fill
  const snow = Math.min(1, Math.max(0, (rel - snowLine(rz) - 18 * (n - 0.5)) / 22));
  mix3(out, SNOW, snow * (1 - 0.85 * smoothstep(0.75, 1.25, slope)));
  // a thin dusting on the higher ground over Broad Pass, in patches (it used to whiten the whole valley floor)
  const dust = pass * smoothstep(0.5, 0.75, fbm(x * 0.045, z * 0.045 + 4, 2)) * smoothstep(10, 30, rel);
  if (dust > 0) mix3(out, SNOW, dust * 0.5);
  if (h < ALASKA_SEA_Y + 1.6) mix3(out, SHINGLE, 1 - smoothstep(ALASKA_SEA_Y + 0.5, ALASKA_SEA_Y + 1.6, h));
  if (h < ALASKA_SEA_Y) mix3(out, SEABED, smoothstep(0, 3, ALASKA_SEA_Y - h));
  return out;
}

// Off-grid places: [rel x, rel z]; each is stood on the ground where it is built (alaska-scenery.js).
export const ALASKA_OFFGRID = [
  { name: 'Denali Overlook', pos: [150, 4560], type: 'view' },
  { name: 'Remote Cabin', pos: [330, 3010], type: 'cabin' },
  { name: 'Glacier Edge', pos: [400, -2560], type: 'glacier' },
];
