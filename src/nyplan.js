// nyplan.js — the map of New York: where the land ends, where every street runs and where the four subway
// lines go. Plain numbers only (no drawing), so the ground, the streets, the subway and the checks all read
// the same plan. Everything is in local metres from the city's centre: x east, z south.
//
//   Land      x -240..182 (the East River quay), z -225..292; south of z 165 the land reaches x 240 (the airport)
//   Streets   six east-west streets, six avenues. Two avenues are boulevards with a planted middle: the
//             Broadway line comes down its ramp there (as the trains do in the middle of Park Avenue)
//   Subway    Broadway   elevated over W 125 St, down the two boulevard ramps, under 42 St
//             7 Flushing elevated, round the park over its four streets
//             Lexington  all underground: under 8 Av and 5 Av
//             A Train    under Fulton St and the airport, up two ramps, then on the ground along the south shore
// Rules kept: no road crosses a track on the level; elevated lines stand over streets; ramps have walls.
export const NY = { x: 12500, z: -7200 };
export const GY = 2.0;            // the ground the player walks on (world.js heightRaw gives this on the land)
export const SEA_BED = 1.0;       // …and this in the water
export const SEA_Y = 1.35;        // water level
export const ROAD_Y = GY - 0.07;  // top of the asphalt
export const WALK_Y = GY + 0.03;  // top of the sidewalks (a 10 cm kerb; feet and tyres stand on GY)
export const UG_Y = -4.5;         // rail level underground: 6.5 m under the street, as a cut-and-cover subway is
export const EL_Y = 11.5;         // rail level on the elevated lines
export const AG_Y = GY + 0.55;    // rail level on the ground (ballast on the surface)
export const PLAT_H = 1.05;       // platform above the rail

export const LAND = { x0: -240, x1: 182, z0: -225, z1: 292, xSouth: 240, zSouth: 165 };
export const onLand = (x, z) => x > LAND.x0 && z > LAND.z0 && z < LAND.z1 && x < (z > LAND.zSouth ? LAND.xSouth : LAND.x1);

// east-west streets: centre z, half width kerb to kerb, from x0 to x1
export const EW = [
  { id: 'e1', name: 'W 125 St', z: -178, hw: 5, x0: -205, x1: 161 },
  { id: 'e2', name: 'W 110 St', z: -138, hw: 5, x0: -161, x1: 161, el: 'broadway' },
  { id: 'e3', name: 'Central Park N', z: -92, hw: 4.5, x0: -139, x1: 139, el: 'seven' },
  { id: 'e4', name: 'Central Park S', z: -4, hw: 4.5, x0: -139, x1: 139, el: 'seven' },
  { id: 'e5', name: '42 St', z: 113, hw: 5, x0: -205, x1: 161 },
  { id: 'e6', name: 'Fulton St', z: 150, hw: 4.5, x0: -205, x1: -45 },
];
// avenues: centre x, half width, from z0 to z1. median: [z0, z1, half width] of the planted middle
export const NS = [
  { id: 'a1', name: 'West St', x: -200, hw: 5, z0: -183, z1: 154.5 },
  { id: 'a2', name: '10 Av', x: -150, hw: 11, z0: -183, z1: 118, median: [-128, 108, 3.4] },
  { id: 'a3', name: '8 Av', x: -78, hw: 4.5, z0: -133, z1: 108, el: 'seven' },
  { id: 'a4', name: 'Broadway', x: -42, hw: 5, z0: 0.5, z1: 108 },
  { id: 'a5', name: '5 Av', x: 79, hw: 4.5, z0: -133, z1: 108, el: 'seven' },
  { id: 'a6', name: 'Park Av', x: 150, hw: 11, z0: -183, z1: 118, median: [-128, 108, 3.4] },
];
export const SIDEWALK = 4;        // sidewalk width beside every street

// crossings: every place an avenue and a street overlap
export function crossings() {
  const out = [];
  for (const a of NS) for (const e of EW) {
    if (e.x0 > a.x + a.hw + 0.01 || e.x1 < a.x - a.hw - 0.01 || a.z0 > e.z + e.hw + 0.01 || a.z1 < e.z - e.hw - 0.01) continue;
    out.push({ a, e, x: a.x, z: e.z,
      west: e.x0 < a.x - a.hw - 1, east: e.x1 > a.x + a.hw + 1, north: a.z0 < e.z - e.hw - 1, south: a.z1 > e.z + e.hw + 1 });
  }
  return out;
}

// ---- subway lines --------------------------------------------------------------------------
const arc = (cx, cz, r, a0, y) => [1, 2].map((k) => { const a = a0 + k * Math.PI / 6; return [cx + r * Math.sin(a), y, cz - r * Math.cos(a)]; });
const run = (x0, z0, x1, z1, y, n) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y, z0 + (z1 - z0) * i / n]);
// a straight slope from (x, z0) at y0 to (x, z1) at y1, the two end points left out
const slope = (x, z0, y0, z1, y1, n) => Array.from({ length: n - 1 }, (_, i) => { const t = (i + 1) / n; return [x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]; });

// Broadway: clockwise from the north-west corner. Elevated over W 110 St, a 13 % ramp down the middle of each
// boulevard (z -84 .. 36), underground down the boulevard and under 42 St.
const BROADWAY = [
  ...run(-130, -138, 130, -138, EL_Y, 6), ...arc(130, -118, 20, 0, EL_Y),
  ...run(150, -118, 150, -84, EL_Y, 2), ...slope(150, -84, EL_Y, 36, UG_Y, 6),
  ...run(150, 36, 150, 93, UG_Y, 3), ...arc(130, 93, 20, Math.PI / 2, UG_Y),
  ...run(130, 113, -130, 113, UG_Y, 6), ...arc(-130, 93, 20, Math.PI, UG_Y),
  ...run(-150, 93, -150, 36, UG_Y, 3), ...slope(-150, 36, UG_Y, -84, EL_Y, 6),
  ...run(-150, -84, -150, -118, EL_Y, 2), ...arc(-130, -118, 20, Math.PI * 1.5, EL_Y),
];
// 7 Flushing: elevated all the way, round the park over Central Park N, 5 Av, Central Park S and 8 Av
const SEVEN = [
  ...run(-60, -92, 61, -92, EL_Y, 4), ...arc(61, -74, 18, 0, EL_Y),
  ...run(79, -74, 79, -22, EL_Y, 2), ...arc(61, -22, 18, Math.PI / 2, EL_Y),
  ...run(61, -4, -60, -4, EL_Y, 4), ...arc(-60, -22, 18, Math.PI, EL_Y),
  ...run(-78, -22, -78, -74, EL_Y, 2), ...arc(-60, -74, 18, Math.PI * 1.5, EL_Y),
];
// Lexington: underground all the way; under 8 Av and 5 Av, across under the park and under the Times Square block
const LEXINGTON = [
  ...run(-60, -68, 61, -68, UG_Y, 4), ...arc(61, -50, 18, 0, UG_Y),
  ...run(79, -50, 79, 82, UG_Y, 5), ...arc(61, 82, 18, Math.PI / 2, UG_Y),
  ...run(61, 100, -60, 100, UG_Y, 4), ...arc(-60, 82, 18, Math.PI, UG_Y),
  ...run(-78, 82, -78, -50, UG_Y, 5), ...arc(-60, -50, 18, Math.PI * 1.5, UG_Y),
];
// A Train: under Fulton St and on under the airport, up a ramp by the East River, along the south shore on the
// ground (as the real A runs beside JFK), down a ramp in Battery Park
const ATRAIN = [
  ...run(-160, 150, 160, 150, UG_Y, 8), [186, UG_Y, 153], [206, UG_Y, 162], [216, UG_Y, 174],
  [218, UG_Y, 184], ...slope(218, 184, UG_Y, 240, AG_Y, 3), [218, AG_Y, 240],
  ...arc(198, 242, 20, Math.PI / 2, AG_Y), ...run(198, 262, -160, 262, AG_Y, 9), ...arc(-160, 242, 20, Math.PI, AG_Y),
  [-180, AG_Y, 240], ...slope(-180, 240, AG_Y, 184, UG_Y, 3), [-180, UG_Y, 184], [-180, UG_Y, 172],
  ...arc(-160, 170, 20, Math.PI * 1.5, UG_Y),
];

// stations. at: a point on the line. side: which side the platform is on, looking along the line (+1 right).
// kind: 'el' (over the street), 'ug' (under it), 'ag' (on the ground). lat: how far from the track the stair
// to the street stands (underground stations; default 6.8 = the sidewalk of an ordinary street)
export const LINES = [
  { id: 'broadway', name: 'Broadway Local', bullet: '1', css: '#ee352e', color: 0xee352e, points: BROADWAY, stations: [
    { name: '125 Street', kind: 'el', at: [0, -138], side: 1 },
    { name: 'Grand Central', kind: 'ug', at: [150, 66], side: 1, lat: 13.6 },
    { name: 'Times Square', kind: 'ug', at: [0, 113], side: 1 },
  ] },
  { id: 'lexington', name: 'Lexington Ave', bullet: '4', css: '#00933c', color: 0x00933c, points: LEXINGTON, stations: [
    { name: 'Lexington Av-59 St', kind: 'ug', at: [79, 58], side: -1 },
    { name: '34 St-Penn Station', kind: 'ug', at: [-78, 36], side: -1 },
    { name: 'Union Square', kind: 'ug', at: [-78, -22], side: -1 },
  ] },
  { id: 'seven', name: '7 Flushing', bullet: '7', css: '#b933ad', color: 0xb933ad, points: SEVEN, stations: [
    { name: 'Hudson Yards', kind: 'el', at: [-32, -92], side: -1 },
    { name: 'Queensboro Plaza', kind: 'el', at: [34, -92], side: -1 },
    { name: 'Court Square', kind: 'el', at: [0, -4], side: 1 },
  ] },
  { id: 'atrain', name: 'A Train', bullet: 'A', css: '#0039a6', color: 0x0039a6, points: ATRAIN, stations: [
    { name: 'Fulton Street', kind: 'ug', at: [-100, 150], side: -1 },
    { name: 'Airport Terminal', kind: 'ag', at: [-30, 262], side: 1 },
    { name: 'Battery Park', kind: 'ag', at: [-122, 262], side: 1 },
  ] },
];
export const PLATFORM_LEN = 44;   // three 13 m cars and a little over
export const PLAT_NEAR = 1.55;    // platform edge, from the middle of the track
export const PLAT_FAR = 5.3;      // back of the platform

// how the track sits at one point, from its rail height and its slope (rise over run)
//   'el' steel elevated structure   'ramp' solid walled ramp above the street   'cut' open trench
//   'ug' tunnel                     'ag' on the ground
export function trackKind(y, grade = 0) {
  if (y > GY + 4.6) return 'el';
  if (y < GY - 5.6) return 'ug';
  if (Math.abs(grade) < 0.02 && Math.abs(y - AG_Y) < 0.5) return 'ag';
  return y > AG_Y ? 'ramp' : 'cut';
}
