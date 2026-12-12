// route.js — the TCNM main line: a big loop from Texas, across the New Mexico
// desert, up into the Colorado mountains and back. Units are meters, y is up.
// Travel direction (increasing s) = west along the north side, east along the south.
import { clampAlaskaXZ } from './alaska-filters.js';
import { SHIFT as COTA_SHIFT } from './cotalayout.js';

export const ROUTE_POINTS = [
  // x, y(railhead height), z
  // The east end of the railroad is Austin: the line comes up the east side of
  // downtown (see the end of this list), swings west here, and heads out
  // across Texas. (It used to turn back in a tight little balloon at x≈2070.)
  [2030, 1.1, -20],
  [1970, 1.05, -72],
  [1900, 1.0, -90],     // Harbor Spur junction
  [1650, 1.5, -150],    // Bandera Junction, TX — yard & station
  [1400, 2.0, -185],
  [1050, 2.5, -215],
  [650, 4.0, -245],     // leaving the Texas plains
  [250, 5.5, -270],     // Cactus Flats, NM
  [-200, 7.0, -280],    // Cutoff Junction
  [-420, 8.6, -242],    // easy S-bend through the scrub
  [-650, 10.0, -262],   // Old Mine Spur junction
  [-870, 12.5, -245],
  [-1050, 15.0, -235],  // High Line Junction — the mountains begin
  // — the River Canyon: the line dives north and runs the gorge wall —
  [-1140, 16.5, -330],  // canyon entrance (trestle over the wash)
  [-1200, 18.0, -440],  // the Old Mine Spur rejoins here
  [-1300, 19.5, -505],
  [-1450, 21.0, -540],  // squeezed between the cliffs and the river
  // — mainline into Telluride, then Durango, then back —
  [-1600, 24.0, -700],
  [-1850, 28.0, -850],
  [-2200, 34.0, -980],
  [-2650, 40.0, -1080],
  [-3100, 46.0, -1150],
  [-3550, 51.0, -1210], // Telluride
  [-3850, 52.0, -1280],
  [-4100, 48.0, -1180],
  [-4280, 44.0, -1000],
  [-4350, 40.0, -780],  // Durango
  [-4200, 36.0, -560],
  [-3950, 32.0, -400],
  [-3600, 30.0, -280],
  [-3200, 28.0, -200],
  [-2800, 30.0, -120],
  [-2400, 34.0, -40],   // Snowridge Junction — the Summit Line peels off to the south here
  [-2100, 38.0, 40],    // (the Telluride Extension rejoins here)
  // over the summit and down. (This used to hook back on itself in a tight
  // zigzag left over from when the railroad ended here; now it runs straight on.)
  [-1995, 40.0, 100],   // (the Snowridge line rejoins here)
  [-1880, 38.0, 140],   // Eagle Pass Summit, CO
  // — descent: long sweeping S-curves down the south slopes —
  [-1650, 33.0, 195],
  [-1500, 30.0, 290],
  [-1310, 27.0, 360],
  [-1130, 22.0, 385],   // trestle over the dry ravine
  [-940, 16.0, 345],
  [-700, 12.0, 292],
  [-600, 11.0, 270],    // Rio Verde, NM
  [-150, 7.0, 285],     // Cutoff rejoins
  [80, 6.2, 281],       // Hill Country Loop rejoins
  [300, 5.0, 275],      // Salt Flat Spur junction
  [750, 3.5, 250],      // Six Flags Spur junction
  [1150, 2.5, 220],     // Raceway Spur junction
  // — Austin: the main line runs right through downtown, like the real one —
  [1400, 2.3, 200],
  [1520, 2.4, 215],     // a long easy curve round to the south
  [1590, 2.6, 270],
  // Downtown the rails sit on a low ballast bank (railhead 0.7 m above the
  // streets), so every cross street climbs a short ramp to its crossing.
  [1620, 2.7, 350],     // down the west side of downtown, street crossings all the way
  [1620, 2.7, 400],     // Austin station
  [1620, 2.7, 520],
  [1620, 2.7, 640],
  [1620, 2.7, 722],     // last street crossing (Cesar Chavez), then up onto the bridge…
  [1620, 4.3, 796],     // …over Lady Bird Lake…
  [1620, 3.9, 860],     // …and round the south bank on a 220 m curve
  [1636.7, 3.6, 934.2],
  [1684.4, 3.4, 1005.6],
  [1755.8, 3.2, 1053.3],
  [1840, 3.0, 1070],    // Gulf Junction — the Houston Line carries straight on east
  [1924.2, 3.2, 1053.3],
  [1995.6, 3.4, 1005.6],
  [2043.3, 3.6, 934.2],
  [2060, 3.9, 860],
  [2060, 4.3, 796],     // back over the lake on the east bridge
  [2060, 2.7, 722],
  [2060, 2.7, 640],     // north up the east side of downtown
  [2060, 2.7, 450],
  [2060, 2.7, 300],     // (the Gulf Coast and Houston lines come back in here)
  [2060, 2.1, 190],
  [2060, 1.2, 70],      // Gulf Coast Junction
];

// find the index of a control point by its x,z — keeps branch slices honest
// even when the main line gains or loses points.
const rpIndex = (x, z) => {
  const i = ROUTE_POINTS.findIndex((p) => p[0] === x && p[2] === z);
  if (i < 0) throw new Error(`route point ${x},${z} missing`);
  return i;
};

export const STATIONS = [
  { name: 'Bandera Junction', state: 'TX', anchor: [1650, -150], depotColor: 0xc9a23f, route: 'main' },
  { name: 'Cactus Flats', state: 'NM', anchor: [250, -270], depotColor: 0xc98e5a, route: 'main' },
  { name: 'Eagle Pass Summit', state: 'CO', anchor: [-1880, 140], depotColor: 0x2e5d3e, route: 'main' },
  { name: 'Rio Verde', state: 'NM', anchor: [-600, 270], depotColor: 0xe8e2d4, route: 'main' },
  { name: 'Mesa Wells', state: 'NM', anchor: [-430, -10], depotColor: 0xb05c38, route: 'short' },
  { name: 'Silverpeak', state: 'CO', anchor: [-1700, -480], depotColor: 0x3e5d8a, route: 'high' },
  { name: 'Pinewood Camp', state: 'CO', anchor: [-110, -1320], depotColor: 0x6e5236, route: 'woods' },
  { name: 'Snowridge', state: 'CO', anchor: [-2780, 180], depotColor: 0xdde6ee, route: 'summit' },
  { name: 'Sandy Pier', state: 'TX', anchor: [2540, -110], depotColor: 0x4ab3c9, route: 'coast' },
  { name: 'San Antonio', state: 'TX', anchor: [420, 1290], depotColor: 0xc9b08a, route: 'south' },
  { name: 'New Braunfels', state: 'TX', anchor: [800, 1150], depotColor: 0x8ab06a, route: 'south' },
  { name: 'Telluride', state: 'CO', anchor: [-3550, -1210], depotColor: 0x9e3a3a, route: 'main' },
  { name: 'Durango', state: 'CO', anchor: [-4350, -780], depotColor: 0xc45a32, route: 'main' },
  { name: 'Moose Hollow', state: 'CO', anchor: [40, -1560], depotColor: 0x4a6b38, route: 'northstar' },
  { name: 'Pecos Junction', state: 'NM', anchor: [-1950, 1050], depotColor: 0xb05c38, route: 'pecos' },
  { name: 'Rattlesnake Flats', state: 'NM', anchor: [-2400, 1650], depotColor: 0xc98e5a, route: 'pecos' },
  { name: 'Houston Union Station', state: 'TX', anchor: [2300, 1300], depotColor: 0x9c6a3a, route: 'gulf2' },
  { name: 'Galveston', state: 'TX', anchor: [2760, 1948], depotColor: 0x3a8c9e, route: 'gulf2' },
  { name: 'Aspen', state: 'CO', anchor: [-1255, 1520], depotColor: 0xdfe7ef, route: 'aspen' },
  { name: 'Monster Truck Arena', state: 'TX', anchor: [2900, 1165], depotColor: 0xd23b2a, route: 'arena' },
  { name: 'Blue Team', state: 'AZ', anchor: [-2880, 925], depotColor: 0xb4502a, route: 'arizona' },
  { name: 'Grand Canyon Village', state: 'AZ', anchor: [-3700, 1430], depotColor: 0xd9b98a, route: 'arizona' },
  { name: 'Cape Texas Spaceport', state: 'TX', anchor: [650, 1615], depotColor: 0xe8eef5, route: 'spaceport' },
  { name: 'Mission Control', state: 'TX', anchor: [845, 1717], depotColor: 0xd13b2a, route: 'spaceport' },
  { name: 'Wimberley', state: 'TX', anchor: [-30, 1980], depotColor: 0xf2efe6, route: 'wimberley' },
  { name: 'Ozark Junction', state: 'AR', anchor: [7200, -800], depotColor: 0x2f6b3a, route: 'utahmain' },
  { name: 'Bonneville', state: 'UT', anchor: [-7050, -850], depotColor: 0xc4b49a, route: 'utahmain' },
  { name: 'Redrock', state: 'UT', anchor: [-6400, 380], depotColor: 0xb5462a, route: 'utahmain' },
  { name: 'Reno', state: 'NV', anchor: [-10650, -2100], depotColor: 0xc4a46a, route: 'pacific' },
  { name: 'Sacramento', state: 'CA', anchor: [-12750, -700], depotColor: 0x3d6b4f, route: 'pacific' },
  { name: 'San Francisco', state: 'CA', anchor: [-14100, -1750], depotColor: 0xc45a32, route: 'pacific' },
  { name: 'Los Angeles', state: 'CA', anchor: [-12850, 2700], depotColor: 0xd4a24a, route: 'pacific' },
  { name: 'Las Vegas', state: 'NV', anchor: [-10550, 1720], depotColor: 0xff4fd8, route: 'pacific' },
  { name: 'Donner Pass', state: 'CA', anchor: [-11850, -900], depotColor: 0xd8dee6, route: 'pacific' },
  { name: 'Ozark Ridge', state: 'AR', anchor: [4500, -1280], depotColor: 0x6a8f4e, route: 'utahmain' },
  { name: 'Laramie', state: 'WY', anchor: [5720, 4560], depotColor: 0x8d4034, route: 'wyoming' },
  { name: 'Miles City', state: 'MT', anchor: [8280, 4480], depotColor: 0xc4a46a, route: 'montana' },
  { name: 'Cheyenne', state: 'WY', anchor: [5200, 3400], depotColor: 0x9c2f2f, route: 'wyoming' },
  { name: 'Devils Tower', state: 'WY', anchor: [6480, 3680], depotColor: 0x8d8478, route: 'wyoming' },
  { name: 'Billings', state: 'MT', anchor: [7600, 4000], depotColor: 0x8d4034, route: 'montana' },
  // (kept last: a few builders still pick the first six stations by position)
  { name: 'Austin', state: 'TX', anchor: [1620, 400], depotColor: 0x6a8dc9, route: 'main' },
];

// --- branch routes -----------------------------------------------------------
// The Mesa Wells Cutoff: leaves the north leg in the desert, cuts straight
// south past Mesa Wells, and rejoins the south leg — a short loop.
const CUTOFF_POINTS = [
  [-340, 7.5, -170],
  [-430, 8.0, -10],   // Mesa Wells
  [-360, 7.5, 160],
];

// The Silverpeak High Line: climbs the canyon's south wall — you can look down
// at main-line trains on the riverbank below — through Silverpeak, then swings
// around the far west side to rejoin the main at Eagle Pass Summit.
const HIGHLINE_POINTS = [
  [-1190, 21, -290],
  [-1330, 30, -370],
  [-1470, 38, -430],
  [-1600, 45, -462],
  [-1700, 50, -480],  // Silverpeak
  [-1850, 47, -395],
  [-1920, 44, -220],
  [-1992.5, 41.3, -40],
  [-1978.8, 40.2, 38.7], // 125 m radius curve round to the east…
  [-1968, 39.7, 71.8],
  [-1948.6, 39.2, 100.6],
  [-1921.9, 38.6, 123],  // …converging alongside the main into Eagle Pass
];

// Short Loop: main line to the cutoff junction, across the cutoff, back along
// the south leg from the cutoff's rejoin point.
export const SHORT_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-200, -280) + 1),
  ...CUTOFF_POINTS,
  ...ROUTE_POINTS.slice(rpIndex(-150, 285)),
];

// High Loop: main line to the high line junction, over the peaks, rejoin at
// Eagle Pass Summit, then the rest of the main loop.
export const HIGH_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-1050, -235) + 1),
  ...HIGHLINE_POINTS,
  ...ROUTE_POINTS.slice(rpIndex(-1880, 140)),
];

// Eagle Pass line: leaves the straight before the hairpin on a wide curve,
// climbs through the mountains well clear of the other railroads, crosses
// the south leg on a high bridge, and comes back past the summit.
const EAGLE_AROUND = [
  [-1240, 26, -860],
  [-1120, 36, -1220],
  [-1020, 46, -1580],
  [-1140, 54, -1860],
  [-1500, 60, -2000],
  [-1900, 62, -2040],
  [-2280, 58, -1920],
  [-2400, 50, -1620],
  [-2320, 44, -1300],
  [-2060, 38, -1060],
  [-1720, 34, -940],
  [-1400, 30, -860],
  [-1120, 28, -680],
  [-940, 30, -380],
  [-860, 38, 40],
  [-860, 42, 620],
  [-1120, 34, 700],
  [-1400, 30, 560],
];
export const EAGLE_BYPASS_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-1300, -505) + 1),
  ...EAGLE_AROUND,
  ...ROUTE_POINTS.slice(rpIndex(-1310, 360)),
];

// =============================================================================
// THE BIG EXPANSION — four new branch circuits into brand-new country
// =============================================================================

// Northwoods Line: crosses the river on a tall bridge into pine-and-lake
// country — logging camp, sawmill — and back over a second bridge.
const WOODS_LINE = [
  [560, 4.6, -282],    // peels off westward, then hooks north
  [480, 5.0, -345],
  [468, 5.6, -450],
  [515, 6.5, -545],    // river bridge #1
  [575, 7.2, -655],
  [380, 8.0, -800],
  [160, 8.6, -980],
  [-20, 9.3, -1160],
  [-110, 10.0, -1320], // Pinewood Camp
  [-450, 10.6, -1360],
  [-780, 11.4, -1280],
  [-800, 12.0, -1180], // the sawmill
  [-890, 13.0, -1000],
  [-870, 12.5, -800],
  [-700, 11.5, -680],
  [-560, 10.5, -600],  // river bridge #2
  [-380, 9.5, -460],
  [-300, 9.0, -380],
  [-250, 8.8, -300],
  [-305, 8.7, -250],   // swinging in beside the main line for the merge
];
export const WOODS_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(650, -245) + 1),
  ...WOODS_LINE,
  ...ROUTE_POINTS.slice(rpIndex(-420, -242)),
];

// Snowridge Summit Line: leaves the hairpin leg, climbs west through a SPIRAL
// LOOP (it crosses over itself on a trestle!) to the ski town, and swings
// back down to the west apex.
const SUMMIT_LINE = [
  // Leaves the main at Snowridge Junction heading east, swings right through a
  // wide half-circle (106 m radius) and climbs west along the south side of the
  // main line to the foot of the spiral.
  [-2351.5, 36.4, -14.3],
  [-2322.3, 38.8, 32.1],
  [-2320.3, 41.2, 87],
  [-2345.9, 43.5, 135.5],
  [-2392.4, 45.9, 164.6],
  [-2447.2, 48.3, 166.7],
  [-2530, 51.7, 148],
  [-2610, 55.1, 120],
  [-2700, 59, 90],     // spiral: pass UNDER here…
  [-2820, 63, 40],
  [-2880, 67, -60],
  [-2820, 72, -160],
  [-2690, 75, -170],
  [-2590, 77, -90],
  [-2600, 79, 10],
  [-2700, 82, 120],    // …and OVER here, 20m above your own track
  [-2780, 84, 180],    // Snowridge ski town
  // a wide loop (102 m radius) around the south side of town, then back east
  [-2815, 84, 199.2],
  [-2853.2, 81.9, 235.8],
  [-2868, 79.9, 286.5],
  [-2855.4, 77.8, 337.7],
  [-2818.9, 75.8, 375.9],
  [-2775.3, 74, 390.2],
  [-2700, 71.2, 393],
  [-2600, 67.2, 374],
  [-2520, 63.9, 348],
  [-2360, 57.3, 292],
  [-2260, 52.8, 235],
  [-2190, 49, 170],
  [-2140, 46, 115],
  [-2075, 43.2, 85],   // drawing alongside the main for the merge
];
export const SUMMIT_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-2400, -40) + 1),
  ...SUMMIT_LINE,
  ...ROUTE_POINTS.slice(rpIndex(-1995, 100)),
];

// Gulf Coast Line: a balloon loop east of the apex — causeway over the
// lagoon, Sandy Pier beach town, and back along the shore.
// The tail the Gulf Coast and Houston lines share on their way back to Austin:
// west from Sandy Pier, down round the airfield, and a wide half-circle into
// the main line on the east side of downtown.
const COAST_RETURN = [
  [2480, 1.3, 130],
  [2400, 1.3, 128],
  [2322.2, 1.3, 160.2],  // 110 m radius, round to the south
  [2290, 1.4, 238],
  [2290, 1.7, 300],      // 115 m radius half-circle back to the north…
  [2256.3, 2.2, 381.3],  // …climbing onto the downtown ballast bank: the loop swings through
  [2175, 2.7, 415],      // the north-east corner of downtown Austin, over East Avenue and
  [2093.7, 2.7, 381.3],  // 11th Street on gated crossings, before it meets the main line
];
const COAST_LINE = [
  // off the east-side run, round to the east (120 m radius) and out along the shore
  [2095.1, 1.1, -14.9],
  [2180, 1.0, -50],
  [2300, 1.0, -88],
  [2420, 1.2, -130],   // causeway over the lagoon
  [2540, 1.5, -110],   // Sandy Pier
  [2620, 1.5, -10],
  [2605, 1.4, 85],
  ...COAST_RETURN,
];
// The Gulf Coast line leaves at Gulf Coast Junction — the LAST main-line point —
// and comes back in three points before it, so this loop runs the short
// stretch (2060,300)→(2060,70) twice: once before leaving, once coming home.
export const COAST_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(2060, 70) + 1),
  ...COAST_LINE,
  ...ROUTE_POINTS.slice(rpIndex(2060, 300)),
];

// Hill Country Loop: south through the red-rock badlands, over the deep
// gorge, through San Antonio and New Braunfels (hi, Gruene!), then home.
const SOUTH_LINE = [
  [-630, 12.0, 302],  // hugs the main for a moment, then peels south
  [-622, 12.3, 370],
  [-680, 13.0, 440],
  [-800, 14.0, 560],
  [-820, 15.0, 720],
  [-790, 15.0, 900],   // badlands buttes
  [-700, 15.0, 1080],
  [-560, 15.0, 1220],  // the arches
  [-380, 14.0, 1330],
  [-180, 13.0, 1390],  // the gorge — high bridge
  [20, 12.0, 1400],
  [220, 10.5, 1350],
  [420, 9.0, 1290],    // San Antonio
  [620, 8.0, 1230],
  [800, 7.0, 1150],    // New Braunfels
  [872, 6.0, 1042],    // Gruene on the riverbend
  [880, 6.0, 1000],
  [845, 6.0, 962],
  [780, 6.0, 960],
  [600, 6.2, 900],
  [420, 6.5, 820],
  [300, 6.8, 700],
  [160, 6.8, 580],     // grade crossing with the highway
  [40, 6.6, 440],
  [-5, 6.4, 360],
  [45, 6.3, 305],
];
export const SOUTH_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-700, 292) + 1),
  ...SOUTH_LINE,
  ...ROUTE_POINTS.slice(rpIndex(80, 281)),
];

// find a control point's index inside the Hill Country Loop (the Wimberley
// balloon hangs off this loop rather than off the main line)
const spIndex = (x, z) => {
  const i = SOUTH_POINTS.findIndex((p) => p[0] === x && p[2] === z);
  if (i < 0) throw new Error(`south point ${x},${z} missing`);
  return i;
};

// The Wimberley Hills Line: a no-reverse BALLOON off the Hill Country Loop. It
// peels south off the gorge stretch, flies the Cypress Creek viaduct, climbs a
// tall green Hill Country massif through switchbacks and a SPIRAL LOOP (it crosses
// over itself on a trestle!) to the summit town of Wimberley — the Chapel on the
// overlook, the Square, Blue Hole, Market Days — then sweeps back down to the loop.
const WIMBERLEY_LINE = [
  [-398, 15, 1450],   // peel south off the loop and start to climb
  [-418, 18, 1563],   // ── the Cypress Creek VIADUCT (tall timber trestle) ──
  [-374, 22, 1683],
  [-284, 27, 1780],   // long climbing sweep up the west flank
  [-200, 31, 1853],
  [-123, 35, 1937],
  [-135, 38, 2046],   // switchback — wrap the upper bowl
  [-202, 42, 2119],
  [-298, 46, 2094],
  [-337, 49, 1991],
  [-296, 51, 1890],   // SPIRAL: pass UNDER here…
  [-212, 53, 1874],
  [-98, 56, 1929],
  [-30, 58, 1980],    // summit shelf — Wimberley town & the overlook
  [26, 55, 2037],
  [76, 54, 2047],     // the balloon turnaround around the town green
  [90, 52, 1974],
  [73, 48, 1879],     // …and OVER the spiral crossover, ~21m above your climb
  [30, 39, 1732],
  [-41, 30, 1612],    // descend the east flank back toward the loop
  [-131, 23, 1514],   // gliding in beside the loop for the merge at [-180,1390]
];
// the branch table embeds the loop's prefix/suffix so transfers line up exactly
export const WIMBERLEY_POINTS = [
  ...SOUTH_POINTS.slice(0, spIndex(-380, 1330) + 1),
  ...WIMBERLEY_LINE,
  ...SOUTH_POINTS.slice(spIndex(-380, 1330) + 1),
];

// Telluride Extension: leaves the river canyon, bridges the river, bores a
// TUNNEL clean through the mountain, and climbs the high country to the
// box-canyon town of Telluride — then sweeps home over the bench.
const TELLURIDE_LINE = [
  [-1515, 21.6, -590],
  [-1575, 22.8, -655], // river bridge
  [-1640, 24.0, -720], // tunnel portal — into the dark!
  [-1950, 27.0, -820], // …and out the other side
  [-2250, 31.0, -900],
  [-2600, 37.0, -1000],
  [-2950, 43.0, -1080],
  [-3300, 48.0, -1150],
  [-3550, 51.0, -1210], // Telluride
  [-3720, 53.0, -1260], // the box-canyon end (Bridal Veil Falls)
  [-3770, 53.5, -1175],
  [-3600, 51.0, -1090],
  [-3250, 46.0, -1000],
  [-2900, 41.0, -900],
  [-2550, 37.0, -750],
  [-2250, 34.0, -550],
  [-2120, 33.0, -420],
  [-2076, 33.4, -300],
  [-2125, 33.9, -208],
  // 110 m radius curve round to the east, to meet the main line head-on
  [-2171.6, 34.6, -119],
  [-2184.5, 35.2, -67.5],
  [-2170, 36, -12.5],
  [-2145, 36.8, 17],
];
export const TELLURIDE_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(-1450, -540) + 1),
  ...TELLURIDE_LINE,
  ...ROUTE_POINTS.slice(rpIndex(-2100, 40)),
];

// North Star Loop: a long lonely scenic branch — out of Bandera, over the
// river twice, around the deep northwoods past the lakes, and home.
const NORTHSTAR_LINE = [
  [1560, 2.2, -300],
  [1430, 2.6, -440],
  [1305, 3.0, -545],   // river bridge (east)
  [1240, 4.0, -700],
  [1150, 5.0, -900],
  [1000, 6.5, -1100],
  [800, 7.5, -1300],
  [560, 8.5, -1440],
  [300, 9.5, -1520],
  [40, 10.0, -1560],   // Moose Hollow
  [500, 10.0, -1660],
  [1100, 8.2, -1600],
  [1600, 6.4, -1400],
  [1860, 5.0, -1000],
  [1820, 4.5, -860],
  [1280, 4.3, -940],
  [1040, 4.15, -820],
  [990, 4.05, -680],
  [1080, 4.0, -575],   // river bridge (west)
  [1260, 3.0, -420],
  [1430, 2.6, -330],
  [1545, 2.4, -275],
  [1565, 2.2, -200],
  [1480, 2.1, -172],   // gliding in beside the main
];
export const NORTHSTAR_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(1650, -150) + 1),
  ...NORTHSTAR_LINE,
  ...ROUTE_POINTS.slice(rpIndex(1400, -185)),
];

// the Pecos Valley Railway: a standalone short line looping the southwest
// badlands — its own railroad with its own stations and ore train.
export const PECOS_POINTS = [
  [-1700, 14, 1100],
  [-1950, 14.5, 1050],
  [-2200, 15, 1100],
  [-2400, 15.5, 1250],
  [-2480, 16, 1450],
  [-2400, 16, 1650],
  [-2150, 15.5, 1750],
  [-1900, 15, 1720],
  [-1720, 14.5, 1560],
  [-1680, 14, 1340],
];

// the Telluride Heritage Railroad: its own little vintage loop around town
export const HERITAGE_POINTS = [
  [-3508, 51, -1236],
  [-3550, 51, -1210],   // town switch — the only place it meets Telluride
  [-3502, 51.2, -1278],
  [-3444, 51.2, -1264],
  [-3452, 51.1, -1224],
];

// the Houston–Galveston Railway: a big standalone loop down on the Gulf coast.
// North side runs through Houston (downtown + Union Station + the ship-channel
// port); two long CAUSEWAYS carry it across Galveston Bay onto the island, where
// it threads Galveston town (the Strand, cruise terminal) before crossing back.
export const GULF2_POINTS = [
  [2300, 3.0, 1300],   // Houston Union Station
  [2440, 3.0, 1272],
  [2580, 3.0, 1258],   // downtown Houston
  [2720, 3.0, 1258],
  [2860, 3.0, 1280],   // east downtown (port to the east)
  [2990, 2.8, 1330],
  [3090, 2.5, 1410],   // bending south toward the bay
  [3150, 2.2, 1510],
  [3172, 2.0, 1620],   // EAST CAUSEWAY — out over Galveston Bay
  [3155, 1.8, 1730],
  [3105, 1.7, 1830],   // landing on Galveston Island (east end)
  [3030, 1.6, 1900],   // cruise terminal
  [2900, 1.6, 1935],   // Galveston — the Strand
  [2760, 1.6, 1948],
  [2620, 1.6, 1945],
  [2500, 1.6, 1922],   // west island
  [2415, 1.7, 1858],   // WEST CAUSEWAY — back across the bay
  [2378, 1.9, 1750],
  [2372, 2.1, 1640],
  [2352, 2.5, 1530],   // back on the mainland
  [2326, 2.8, 1430],
  [2304, 3.0, 1360],   // closing the loop toward Union Station
];

// the Galveston Island Trolley: a little vintage loop around the beach town
export const TROLLEY_POINTS = [
  [2660, 1.6, 1888],
  [2780, 1.6, 1872],
  [2900, 1.6, 1880],
  [2925, 1.6, 1912],
  [2800, 1.6, 1920],
  [2665, 1.6, 1914],
];

// the Aspen Snow Line: a standalone alpine loop on a brand-new snowy range that
// rises out of the red badlands of the southwest, right beside the Pecos Valley
// Railway (snowy shelf at y≈72, ringed by twin peaks and a frozen lake), circling
// the ski-resort town. Reached by teleport, by flying into Sardy Field, OR by the
// Aspen Branch that climbs the range from the Hill Country Loop. The Aspen Ski
// Train works the loop forever. (Relocated from the far north 2026-06-19 +485,+3310.)
export const ASPEN_POINTS = [
  [-1255, 72, 1520],
  [-1400, 72, 1480],
  [-1520, 72, 1360],
  [-1480, 72, 1220],
  [-1320, 72, 1140],
  [-1140, 72, 1180],
  [-1040, 72, 1320],
  [-1080, 72, 1460],
  [-1180, 72, 1540],
];

// the Aspen Branch: a climbing spur off the Hill Country Loop (tableSouth)
// at [-820,720]. It climbs to Aspen, sweeps around on a wide curve, and
// comes back down to rejoin the loop. No reverse needed.
export const ASPEN_SPUR_POINTS = [
  [-870, 21, 778],
  [-905, 27, 842],
  [-930, 33, 916],
  [-948, 39, 996],
  [-962, 46, 1080],
  [-985, 53, 1170],
  [-1010, 61, 1265],
  [-1030, 67, 1350],
  [-1010, 72, 1425],  // Aspen Village
  // wide balloon around the town so trains don't stop on a tight turn
  [-1120, 72, 1520],
  [-1240, 70, 1560],
  [-1360, 66, 1480],
  [-1380, 60, 1360],
  [-1320, 52, 1240],
  [-1200, 42, 1160],
  [-1060, 32, 1120],
  [-920, 24, 1140],
  [-780, 18, 1200],
  [-640, 16, 1280],
  [-500, 14, 1340],  // gliding in beside the loop
];

// the Monster Truck Arena Loop: a standalone oval ring railway encircling the
// Houston Monster Arena, on open coastal plain NE of downtown (clear of the
// houston2 balloon, the gulf2 main loop, the port and the Air Depot). Ride the
// Monster Truck Express around it and watch the stunt show from an open car.
export const ARENA_POINTS = [
  [2900, 3.0, 1165],   // south — the grand entrance & station
  [2830, 3.0, 1150],
  [2779, 3.0, 1108],
  [2760, 3.0, 1050],   // west grandstand side
  [2779, 3.0, 992],
  [2830, 3.0, 950],
  [2900, 3.0, 935],    // north — Pit Row
  [2970, 3.0, 950],
  [3021, 3.0, 992],
  [3040, 3.0, 1050],   // east grandstand side
  [3021, 3.0, 1108],
  [2970, 3.0, 1150],
];

// the Houston Line (loop version): a BALLOON branch off the SE main — down one
// side of the gap (east of the Austin airport), a turning loop at Houston, then
// back up the other side and onto the main. Ride in and out, no reversing.
const HOUSTON2_LINE = [
  // straight on east from Gulf Junction, south of Austin, then down to Houston
  [1960, 2.8, 1066],
  [2080, 2.5, 1045],
  [2200, 2.0, 1012],
  [2315, 1.6, 1000],
  [2392.8, 1.4, 1032.2],   // 110 m radius, round to the south
  [2425, 1.2, 1110],
  // the Houston loop (112 m radius). Its southern tip stops 10 m short of the
  // Houston station yard, which lies alongside the Gulf line just below it.
  [2425, 1.4, 1127],
  [2457.8, 2.1, 1206.2],
  [2537, 2.6, 1239],       // (climbs to the level of the Gulf line and the yard beside it)
  [2616.2, 2.1, 1206.2],
  [2649, 1.4, 1127],
  // back north up the shore to meet the Gulf Coast line at Sandy Pier
  [2652, 1.1, 1010], [2655, 1.1, 830], [2645, 1.15, 650], [2640, 1.2, 480],
  [2625, 1.25, 330], [2590, 1.3, 215], [2535, 1.3, 155],
  ...COAST_RETURN,
];
export const HOUSTON2_POINTS = [
  ...ROUTE_POINTS.slice(0, rpIndex(1840, 1070) + 1),
  ...HOUSTON2_LINE,
  ...ROUTE_POINTS.slice(rpIndex(2060, 300)),
];

// the Grand Canyon Railway: Arizona's standalone loop in the far southwest —
// the fourth state of the TCNM country. Blue Team (a Route 66 town) on the
// northeast, around the high-desert plateau, ACROSS THE GRAND CANYON on a tall
// timber bridge, to the rim at Grand Canyon Village, and home. Reach it by
// teleport (G) or by riding the steam excursion that loops it forever.
export const ARIZONA_POINTS = [
  [-2860, 15, 1140],   // east leg, below Blue Team
  [-2880, 15, 940],    // Blue Team (northeast)
  [-3150, 16, 900],
  [-3450, 17, 900],
  [-3700, 17, 945],
  [-3880, 17, 1025],   // out onto the north rim
  [-3960, 17, 1130],   // ── GRAND CANYON BRIDGE (north end) ──
  [-3965, 17, 1235],   // ── bridge (south end) ──
  [-3890, 17, 1335],   // back onto the south rim
  [-3700, 16, 1420],   // Grand Canyon Village (the overlook)
  [-3430, 16, 1440],
  [-3140, 15, 1420],
  [-2945, 15, 1330],
];

// the Spaceport Line: a flat oval out on the south launch plain, circling the
// rocket pad. A standalone loop (like the Pecos & Heritage railways) — reach it
// by teleport or by flying in. 12 even points → smooth ~215m-radius curves.
export const SPACEPORT_POINTS = [
  [875, 14, 1820],
  [845, 14, 1923],
  [762, 14, 1997],
  [650, 14, 2025],
  [537, 14, 1997],
  [455, 14, 1923],
  [425, 14, 1820],
  [455, 14, 1717],
  [537, 14, 1643],
  [650, 14, 1615],
  [762, 14, 1643],
  [845, 14, 1717],
];

// Durango & Silverton: one mountain line, about as long as Bandera to Eagle Pass.
// Northwest from Durango. One track. Silverton is the end, then they turn back.
// The line winds like a river in the two stretches where no other railway is near (between the
// bridge under the Heartland line and Rockwood, and from the upper tunnel to Silverton); the
// tightest curve is about 140 m. Where other lines pass under it the old points are kept exactly.
export const DS_POINTS = [
  [-4380, 44, -980], [-4790, 47, -1265], [-5200, 50, -1550], [-5533, 52, -1700], [-5867, 54, -1850], [-5918, 54.3, -1885],
  [-5960, 54.7, -1938], [-5993, 55, -2009], [-6027, 55.3, -2083], [-6070, 55.7, -2142], [-6125, 56, -2181], [-6190, 56.3, -2201],
  [-6258, 56.5, -2199], [-6330, 56.8, -2176], [-6404, 57.1, -2141], [-6474, 57.3, -2117], [-6538, 57.6, -2112], [-6596, 57.8, -2127],
  [-6647, 58.1, -2161], [-6694, 58.3, -2215], [-6735, 58.6, -2284], [-6778, 58.8, -2349], [-6826, 59.1, -2396], [-6879, 59.3, -2423],
  [-6937, 59.6, -2431], [-7002, 59.9, -2422], [-7075, 60.1, -2395], [-7150, 60.4, -2363], [-7220, 60.7, -2346], [-7300, 61, -2350],
  [-7700, 66.4, -2417], [-8100, 78.2, -2483], [-8500, 90.0, -2550], [-8900, 92.0, -2467], [-9300, 83.0, -2383], [-9700, 71, -2300],
  [-10067, 72.7, -2433], [-10433, 74.3, -2567], [-10800, 76, -2700], [-10851, 76.2, -2734], [-10892, 76.4, -2788], [-10921, 76.6, -2859],
  [-10945, 76.8, -2939], [-10978, 77.1, -3010], [-11022, 77.3, -3060], [-11076, 77.5, -3093], [-11134, 77.7, -3107], [-11204, 77.9, -3103],
  [-11281, 78.2, -3082], [-11362, 78.4, -3055], [-11435, 78.6, -3044], [-11498, 78.8, -3052], [-11552, 79, -3078], [-11597, 79.2, -3121],
  [-11633, 79.4, -3183], [-11661, 79.6, -3260], [-11692, 79.9, -3340], [-11732, 80.1, -3400], [-11782, 80.3, -3442], [-11839, 80.6, -3465],
  [-11903, 80.8, -3470], [-11976, 81.1, -3455], [-12055, 81.3, -3425], [-12130, 81.5, -3399], [-12200, 81.8, -3392], [-12260, 82, -3405],
  [-12313, 82.3, -3434], [-12359, 82.5, -3481], [-12396, 82.8, -3547], [-12428, 83, -3624], [-12461, 83.3, -3694], [-12499, 83.5, -3743],
  [-12542, 83.8, -3774], [-12590, 84, -3789], [-12648, 84.2, -3789], [-12720, 84.4, -3777], [-12803, 84.6, -3761], [-12878, 84.8, -3759],
  [-12941, 85.1, -3776], [-13050, 85.5, -3850], [-13400, 87, -4100], [-13570, 88, -4230],
];

// Small 1880s yard just off the side of the Durango end. The loop is in the open.
// The two shed tracks run into the hill and are tunnels (see TUNNELS).
export const DS_YARD_LOOP = [
  [-4357.0, 46, -1107.7],
  [-4345.1, 46, -1114.0],
  [-4326.2, 46, -1111.7],
  [-4305.5, 46, -1101.2],
  [-4288.5, 46, -1085.4],
  [-4279.7, 46, -1068.6],
  [-4281.4, 46, -1055.2],
  [-4293.4, 46, -1048.9],
  [-4312.2, 46, -1051.3],
  [-4332.9, 46, -1061.8],
  [-4350.0, 46, -1077.5],
  [-4358.8, 46, -1094.3],
];
export const DS_SHED_A = [[-4323.9, 46, -1155.3], [-4215.4, 46, -1311.3]];
export const DS_SHED_B = [[-4337.0, 46, -1164.5], [-4228.5, 46, -1320.5]];

// tunnel bores: between these segment endpoints the mountain stays OVER the
// track (no carve) — a tube and portals are built by structures.js
export const TUNNELS = [
  { x1: -1640, z1: -720, x2: -1950, z2: -820, r: 14 }, // Telluride, through the mountain
  // Colorado main line — both tracks, so the bore is wide
  { x1: -1450, z1: -540, x2: -1790, z2: -555, r: 20, wide: true }, // canyon bore
  { x1: -1500, z1: 290, x2: -1310, z2: 360, r: 20, wide: true },   // south slope, coming down
  // single-track mountain lines
  { x1: -1330, z1: -370, x2: -1600, z2: -462, r: 16 }, // Silverpeak High Line
  { x1: -1500, z1: -1980, x2: -2200, z2: -2020, r: 16 }, // Eagle Pass line, through the peaks
  { x1: -962, z1: 1080, x2: -1010, z2: 1265, r: 16 },  // Aspen ridge
  { x1: -3200, z1: -2415, x2: -3400, z2: -2425, r: 16 }, // Utah pass
  { x1: -10433, z1: -2567, x2: -10800, z2: -2700, r: 16 }, // D&S upper bore
];

// little airports — fly between them to cross the map in style.
// Positions are chosen so each runway strip stays clear of tracks, stations,
// towns, mesas, farms, and other airports. The strips are a third bigger than
// the old 42×270 m fields. Bandera stays the old size: the Gold Tunnel runs under it.
// Where Jack's Airport stands (its runway, its levelled pad, the far end of the little railway from the Sky Mansion).
// It was at x -3950, z -3329: its centre 225 m inside Telluride Regional's apron, the two fields levelled into each
// other, and 950 m of the little railway across the big airport. This is the nearest level ground that is 750 m
// clear of Telluride Regional, 500 m from any railway and 700 m from any other airfield, with no building on it.
export const JACKS_AIRPORT_AT = { x: -2500, z: -3300, y: 14 };
export const AIRPORTS = [
  // SE of Fort Sentinel / SA city, clear of the mesa cluster + Hill Country loop
  { id: 'sa', name: 'San Antonio Field', x: 40, z: 780, yaw: 0.3 },
  { id: 'austin', name: 'Austin Municipal', x: 2250, z: 620, yaw: -0.6 },
  // (moved 370 m north on to the mesa top: at its old place, -4680 -1980, the Utah main line ran in a gorge 27 m under its apron)
  { id: 'telluride', name: 'Telluride Mesa Strip', x: -4760, z: -1620, yaw: 1.2 },
  { id: 'aspen', name: 'Aspen / Sardy Field', x: -540, z: 2140, yaw: 0, jet: 'nicholas', fbo: true },
  // north of the main line, west of Bandera Junction — clear of farm spur / Crayola
  // (old 1150,-350 sat on the farm spur; 800,-200 sat on the main line)
  { id: 'bandera', name: 'Bandera Regional', x: 900, z: 90, yaw: 1.3, jet: 'netjets' },
  // east of the beach, clear of the Houston Line balloon
  // moved north of the shore line: its old spot is where the main line now
  // runs up the east side of Austin
  { id: 'sandypier', name: 'Sandy Pier Seaside', x: 2480, z: -310, yaw: 1.2, jet: 'nicholas' },
  { id: 'pinewood', name: 'Pinewood Bush Strip', x: -150, z: -1580, yaw: 1.8 },
  { id: 'houston', name: 'Houston Hobby Airport', x: 2030, z: 1290, yaw: 0.4 },
  // (Galveston Field stood here, at x 2150 z 1720, 590 m from the big airport's runway. It was taken out on 1 Dec 2026:
  //  Galveston's airport is now the big one on its own island, PUBLIC_AIRPORTS 'hub_houston' below.)
  { id: 'spaceport', name: 'Spaceport Airfield', x: 40, z: 2500, yaw: 0 },
  // private strip 2.1 km south-east of Jack's Sky Mansion (JACKS_AIRPORT_AT below says why it is there)
  { id: 'jacks', name: "Jack's Airport", x: JACKS_AIRPORT_AT.x, z: JACKS_AIRPORT_AT.z, yaw: 0, earth: 230 },
  // Jack's own field, in the valley north-east of Jack's Mansion: his jet only, and no ambient planes use it
  { id: 'jack', name: "Jack's Airfield", x: -6200, z: -1700, yaw: -Math.PI / 2, jet: 'jack', only: true, noTraffic: true },
];

// BIG public airports — the big cities plus the two mountain resorts. NPC
// airliners fly between these on their own; you can't pilot them, but you can
// RIDE along as a passenger. Kept apart from the little private fields above
// (different network). Big runway is a third bigger than the old ≈ 90×660 m.
// The three Texas hubs stay split: San Antonio by that city, Austin–Bergstrom east of Austin, Houston west of the bay.

// The delivery centers "outside of all major cities" (the owner, 11 Dec 2026; deliverycenters.js): where the trucks from
// the cargo airports bring the things flown in, and the carriers' vans take them on to the door. Each stands beside a road
// of the network (found with a map search: clear of every building, blocker, road, track, airport, airfield, levelled
// field and the sea). Local
// frame: x across (the road is at x = f * 58, f the side the road is on), z along the road; y the level of its yard.
export const DELIVERY_CENTERS = [
  { id: 'austin', name: 'Austin Delivery Center', city: 'Austin', x: 2253, z: -220, yaw: 2.82, f: 1, y: 2.0 },
  { id: 'houston', name: 'Houston Delivery Center', city: 'Houston', x: 1973, z: 2453, yaw: 2.913, f: -1, y: 8.8 },
  { id: 'sanantonio', name: 'San Antonio Delivery Center', city: 'San Antonio', x: 440, z: 649, yaw: -1.429, f: -1, y: 6.9 },
  { id: 'vegas', name: 'Las Vegas Delivery Center', city: 'Las Vegas', x: -10061, z: 1835, yaw: 3.055, f: 1, y: 26.8 },
];
const DC_PADS = DELIVERY_CENTERS.map((c) => ({ id: 'dc_' + c.id, x: c.x, z: c.z, yaw: c.yaw, y: c.y, x0: c.f > 0 ? -44 : -40, x1: c.f > 0 ? 40 : 44, z0: -62, z1: 62, fade: 14 }));

// Country airfields whose land is levelled beyond the round pad under the runway (FLAT_PADS): the apron, hangar,
// tower and terminal side. In the airfield's own frame (x across toward the apron, z along the runway), level at y
// inside the box and fading out over `fade` metres. Aspen's box stops 30 m short of the railway on the hill behind
// the hangar, so that line keeps its own ground.
export const FIELD_LEVELS = [
  { id: 'aspen', x: -540, z: 2140, yaw: 0, y: 16, x0: -40, x1: 200, z0: -190, z1: 190, fade: 28 },
  // Telluride Mesa Strip: a gently domed mesa top (86 to 109 m) made level at 103
  { id: 'telluride', x: -4760, z: -1620, yaw: 1.2, y: 103, x0: -40, x1: 210, z0: -200, z1: 200, fade: 30 },
  // Bandera Regional: the Gold Tunnel passes 16 m under the runway. A tunnel's roof is narrower than the cutting a
  // railway digs for itself, which left a trench 8 m deep either side of the bore, right across the field.
  // tunnelUnder: beside a tunnel's covered length the land inside this box is put back level (world.js).
  // LEGOLAND Houston (legoland.js): the park between Union Station's line and downtown, level at 2.8 m; the land rose
  // to 7 m toward the shore across its southern half
  { id: 'legoland', x: 2454, z: 1435, yaw: 0, y: 2.8, x0: -68, x1: 68, z0: -67, z1: 67, fade: 24 },
  // the Big Mart Supercenter, Houston (bigbox.js): the store x 2594..2642 and its car park to x 2694, z 1277..1335
  { id: 'walmart', x: 2644, z: 1306, yaw: 0, y: 2.6, x0: -52, x1: 52, z0: -31, z1: 31, fade: 12 },
  // the Papaya Racing Papaya Lounge, Houston (mclarenlounge.js): the lounge x 2736..2826 and its delivery yard to x 2866, z 1288..1346
  { id: 'mclaren', x: 2800, z: 1316, yaw: 0, y: 2.7, x0: -70, x1: 70, z0: -28, z1: 30, fade: 10 },
  // Red Store, Austin (bigbox.js): the store x 1800..1842 and its car park from x 1748, z 172..294
  // THE HOME DEPOT, Houston (bigbox.js + homedepot.js): the car park, the store and the delivery yard behind it
  { id: 'homedepot', x: 2940, z: 1390, yaw: 0, y: 2.6, x0: -52, x1: 52, z0: -32, z1: 32, fade: 12 },
  // HOUSTON WORKS (supplyworks.js): four works round two truck courts, x 2942..3097, z 1194..1270; the land ran from 2 m up to 8 m
  // (nearRail: the loop railway bends round its west end; the yard stays level to 44 m from the rails, world.js)
  { id: 'supplyworks', x: 3027, z: 1232, yaw: 0, y: 5.0, x0: -87, x1: 70, z0: -38, z1: 38, fade: 16, nearRail: true },
  // the Houston Truck Depot south of Works Street (cargodock.js TRUCK_DEPOT): x 3033..3088, z 1266..1310, the trucks' home
  { id: 'truckdepot', x: 3060.5, z: 1288, yaw: 0, y: 5.0, x0: -27.5, x1: 27.5, z0: -22, z1: 22, fade: 8, nearRail: true },
  // Texas Pantry Kitchens at Bayport and the Sweetwater Candy Works by Las Vegas (supplyworks.js): each a hall and its truck yard
  { id: 'bayportworks', x: 3306, z: 1464, yaw: 0, y: 9.6, x0: -28, x1: 28, z0: -27, z1: 27, fade: 10 },
  // the Rosso Racing Warehouse west of San Antonio (supplyworks.js FERRARI_HUB): the hall x -190..-150, z 962..988 and its truck yard north of it to z 928
  { id: 'ferrarihub', x: -170, z: 957, yaw: 0, y: 10.8, x0: -36, x1: 36, z0: -32, z1: 34, fade: 16 },
  // the Blue Pink Racing Warehouse south of Aspen (supplyworks.js ALPINE_HUB): the hall x -1095..-1055, z 1687..1713 and its truck
  // yard north of it to z 1653; at Aspen's own level, 72 m
  { id: 'alpinehub', x: -1075, z: 1682, yaw: 0, y: 72, x0: -36, x1: 36, z0: -32, z1: 34, fade: 16 },
  // AMAZON (amazonsites.js, Dec 2026): the SAT1 fulfillment center south-east of New Braunfels (x 870..1070, z 1230..1370,
  // the land ran from 6.5 to 10.6 m), LAS1 west of the Sweetwater candy works by Las Vegas (x -10340..-10175, z 1870..1995,
  // 27.5 to 35 m), and the DAU1 delivery station north of Red Store Austin (x 1752..1840, z 92..166). DSA1 stands on the San
  // Antonio retail park's own level ('saretail').
  { id: 'amazon_sat1', x: 970, z: 1300, yaw: 0, y: 7.5, x0: -100, x1: 100, z0: -70, z1: 70, fade: 24 },
  { id: 'amazon_las1', x: -10257.5, z: 1932.5, yaw: 0, y: 29, x0: -82.5, x1: 82.5, z0: -62.5, z1: 62.5, fade: 26 },
  { id: 'amazon_dau1', x: 1796, z: 129, yaw: 0, y: 2.2, x0: -44, x1: 44, z0: -37, z1: 37, fade: 14 },
  // the Galveston cargo dock (cargodock.js): the yard behind the wharf, x 3234..3388, z 1592..1790
  { id: 'cargodock', x: 3311, z: 1691, yaw: 0, y: 10.4, x0: -77, x1: 77, z0: -99, z1: 99, fade: 12 },
  { id: 'candyworks', x: -10084, z: 1985, yaw: 0, y: 25.2, x0: -28, x1: 28, z0: -27, z1: 27, fade: 12 },
  { id: 'target', x: 1795, z: 233, yaw: 0, y: 2.0, x0: -49, x1: 49, z0: -63, z1: 63, fade: 12 },
  // San Antonio's retail park (bigbox.js BIGBOX_SITES walmart_sa, target_sa, homedepot_sa): one level pad for the three
  { id: 'saretail', x: 695, z: 1390, yaw: 0, y: 11, x0: -112, x1: 112, z0: -104, z1: 100, fade: 18 },
  { id: 'bandera', x: 900, z: 90, yaw: 1.3, y: 2.5, x0: -28, x1: 152, z0: -150, z1: 150, fade: 25, tunnelUnder: true },
  // (Dec 2026) homes (apartments.js, neighborhoods.js): the apartment complexes north of Austin and on Houston's bay front
  // (both sides of the Airport Subway station), and three neighbourhoods of houses: New Braunfels (east of town),
  // Aspen (the meadow south of town) and Las Vegas (on the desert south of the Strip). Found with a map search: clear of
  // every building, blocker, road, track (30 m+), airport, site and levelled field.
  { id: 'atx_apts', x: 1565, z: 55, yaw: 0, y: 2.4, x0: -75, x1: 75, z0: -95, z1: 95, fade: 24 },
  { id: 'hou_apts_w', x: 2626, z: 1509, yaw: 0, y: 3.0, x0: -52, x1: 52, z0: -31, z1: 25, fade: 20 },
  { id: 'hou_apts_e', x: 2828, z: 1509, yaw: 0, y: 3.0, x0: -103, x1: 103, z0: -31, z1: 25, fade: 20 },
  { id: 'nb_homes', x: 1130, z: 870, yaw: 0, y: 5.0, x0: -126, x1: 126, z0: -90, z1: 90, fade: 30 },
  { id: 'aspen_homes', x: -1500, z: 1900, yaw: 0, y: 72, x0: -126, x1: 126, z0: -90, z1: 90, fade: 30 },
  { id: 'vegas_homes', x: -10660, z: 1300, yaw: 0, y: 46.5, x0: -126, x1: 126, z0: -90, z1: 90, fade: 30 },
  // (11 Dec 2026) the delivery centers outside the big cities (deliverycenters.js; DELIVERY_CENTERS below)
  ...DC_PADS,
  // (12 Dec 2026) the Acela Display Hall north of downtown Austin (acelahall.js, ACELA_HALL below): the hall x 1876..1944,
  // z 12..247, the rails out of its doors to z -12 and the forecourt to z 262. Found with a map search: clear of every
  // building, blocker, road, track (32 m+), airport and levelled field; east of the River Shop DAU1 station and Red Store.
  { id: 'acelahall', x: 1910, z: 125, yaw: 0, y: 2.2, x0: -38, x1: 38, z0: -140, z1: 140, fade: 14 },
];
// The Acela Display Hall (acelahall.js): turned round (yaw PI) so the ten track doors face north and the glass entrance
// faces downtown Austin. floor: the hall's floor, 0.15 m over the levelled ground.
export const ACELA_HALL = { x: 1910, z: 130, yaw: Math.PI, floor: 2.35 };
export const PUBLIC_AIRPORTS = [
  // (1 Dec 2026, at the owner's wish: this was 'Houston Gulf Gateway' at x 1580 z 1980, 620 m from San Antonio
  //  International, whose terminal stood on its south gates. It is now Galveston's airport, on its own island in the
  //  open Gulf 450 m south of Galveston's beach (AIR_ISLAND below); a ferry from Galveston's seawall and a subway under
  //  the sea from Houston reach it (airisland.js). The id stays 'hub_houston': stores, saves and tests are keyed on it.
  //  Runway east-west, the terminal on the north side facing Galveston.)
  { id: 'hub_houston',   name: 'Galveston Island International', city: 'GALVESTON', x: 3000, z: 3150, yaw: Math.PI / 2, y: 3.2 },
  // (2 Dec 2026: moved 123.5 m north, from z 700. When the terminals grew by a third the Airport Boulevard, laid along
  //  the old kerb at z 1086.5, was left running across the apron under the jet bridges, and the terminal's own curb
  //  road stood 30 m from the Houston port's tanks. Now the terminal's curb road lies on the boulevard again.)
  { id: 'hub_austin',    name: 'Austin–Bergstrom',         city: 'AUSTIN',      x: 3520,  z: 576.5, yaw: -1.57,  y: 2.0 },
  // (2 Dec 2026: moved from x 1250 z 1450, yaw 0.15: there the main line ran 30 m past the end of its curb road, New
  //  Braunfels' ground reached into its runway strip and a glass house stood on its apron's edge. It is now 450 m
  //  south, on the open plain the old Houston airport left, 230 m or more from every railway, town, field and the Gulf.)
  { id: 'hub_sa',        name: 'San Antonio International', city: 'SAN ANTONIO', x: 1300,  z: 1900,  yaw: -0.3,   y: 8.5 },
  // (1 Dec 2026: moved from x -3800 z -3000 to the plain 3.3 km south of the town, runway east-west, terminal front
  //  facing north. The Telluride Airport Railway, tellurideline.js, runs from its front up to Telluride.)
  { id: 'hub_telluride', name: 'Telluride Regional',       city: 'TELLURIDE',   x: -4000, z: -4500, yaw: -1.5708, y: 16.0 },
  // (30 Nov 2026: moved 1.4 km south, off the mesa and down onto the plain, at the owner's wish. It stood against the
  //  town's south edge at z 2070, y 72. The little Snowmass Railway, aspenline.js, climbs from here up to Aspen.)
  { id: 'hub_aspen',     name: 'Aspen Mountain Regional',  city: 'ASPEN',       x: -1300, z: 3500,  yaw: 0.0,    y: 14.0 },
];

// (11 Dec 2026, the owner's ask) The three CARGO AIRPORTS (cargoairports.js): where things from other countries come in by
// air, on Express Shipping freighters mostly and a few GOFO and Fast Express ones, about 150 a day at each. Each is the size of a big
// passenger airport and is laid out in the same frame (x from the far side of the runway to past the truck yard, z along
// the runway), so world.js levels it with the same airfieldBlend. Found clear of every railway, road, town, field and
// airport by a scan of the whole map (11 Dec 2026): Austin's on the open land north of Austin–Bergstrom and east of the
// Gulf inlet, Houston's on the high ground south-west of the city between San Antonio International and the Gulf, Las
// Vegas's on the plain east of the city across the railway. y is the level they are made at (the ground's middle).
export const CARGO_AIRPORTS = [
  { id: 'cargo_austin',  name: 'Austin Air Cargo Center',   short: 'Austin Air Cargo',   city: 'Austin',    x: 3400,  z: -120, yaw: 0,       y: 2.35 },
  { id: 'cargo_houston', name: 'Houston Air Cargo Center',  short: 'Houston Air Cargo',  city: 'Houston',   x: 1420,  z: 3030, yaw: 0,       y: 9.85 },
  { id: 'cargo_vegas',   name: 'Las Vegas Air Cargo Center', short: 'Las Vegas Air Cargo', city: 'Las Vegas', x: -9330, z: 1840, yaw: Math.PI, y: 17.9 },
];

// The island Galveston Island International stands on: a rounded rectangle of level ground in the open Gulf (world.js
// raises it out of the sea bed), big enough for the whole airfield, the curb road, a plaza with the subway station and
// the ferry pier. `shore` metres inside the outline the land starts to fall, and it reaches the sea bed `out` metres
// outside it, so the beach runs all the way round. Clear of Galveston's beach by 430 m and of the mainland by 290 m.
export const AIR_ISLAND = { x0: 2390, x1: 3610, z0: 2420, z1: 3373, r: 210, ground: 3.18, shore: 90, out: 70, floor: -8 };
// metres outside the island's outline (negative inside it)
export function airIslandDist(x, z) {
  const I = AIR_ISLAND, qx = Math.abs(x - (I.x0 + I.x1) / 2) - ((I.x1 - I.x0) / 2 - I.r), qz = Math.abs(z - (I.z0 + I.z1) / 2) - ((I.z1 - I.z0) / 2 - I.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - I.r;
}

// Junctions live at shared control points so routes line up exactly there.
// Trains divert onto the branch at `point` (if the switch is set) and ALWAYS
// transfer back to the main line at `joinPoint` — they only ride the branch
// on its own rendered stretch.
export const JUNCTIONS = [
  {
    name: 'Cutoff Junction', point: [-200, -280],
    branchRoute: 'short', branchLabel: 'Mesa Wells Cutoff',
    joinPoint: [-150, 285],
    appliesRoutes: ['main'],
  },
  {
    name: 'High Line Junction', point: [-1050, -235],
    branchRoute: 'high', branchLabel: 'Silverpeak High Line',
    joinPoint: [-1880, 140],
    appliesRoutes: ['main'],
  },
  {
    name: 'Northwoods Junction', point: [650, -245],
    branchRoute: 'woods', branchLabel: 'Northwoods Line',
    joinPoint: [-420, -242],
    appliesRoutes: ['main'],
  },
  {
    name: 'Snowridge Junction', point: [-2400, -40],
    branchRoute: 'summit', branchLabel: 'Snowridge Summit Line',
    joinPoint: [-1995, 100],
    appliesRoutes: ['main'],
  },
  {
    name: 'Gulf Coast Junction', point: [2060, 70],
    branchRoute: 'coast', branchLabel: 'Gulf Coast Line',
    // the loop passes its own junction twice (see COAST_POINTS): `via` is a spot
    // on the branch just after the switch, `mergeAt` is where its rails meet
    // the main again, and the train is handed back to the main at joinPoint
    via: [2180, -50], mergeAt: [2060, 300],
    joinPoint: [2030, -20],
    appliesRoutes: ['main'],
  },
  {
    name: 'Hill Country Junction', point: [-700, 292],
    branchRoute: 'south', branchLabel: 'Hill Country Loop',
    joinPoint: [80, 281],
    appliesRoutes: ['main'],
  },
  {
    name: 'Telluride Junction', point: [-1450, -540],
    branchRoute: 'telluride', branchLabel: 'Telluride Extension',
    joinPoint: [-2100, 40],
    appliesRoutes: ['main'],
  },
  {
    name: 'North Star Junction', point: [1650, -150],
    branchRoute: 'northstar', branchLabel: 'North Star Loop',
    joinPoint: [1400, -185],
    appliesRoutes: ['main'],
  },
  {
    name: 'Houston Junction', point: [1840, 1070],
    branchRoute: 'houston2', branchLabel: 'Houston Line',
    mergeAt: [2480, 130],   // from here it shares the Gulf Coast line's track home
    joinPoint: [2060, 300],
    appliesRoutes: ['main'],
  },
  {
    name: 'Eagle Pass Bypass', point: [-1300, -505],
    branchRoute: 'eaglebypass', branchLabel: 'Through the Mountains',
    joinPoint: [-1310, 360],
    appliesRoutes: ['main'],
  },
];

// flat-top mesas scattered around the New Mexico desert (kept away from track)
export const MESAS = [
  { x: 300, z: -40, r: 95, h: 30 },
  { x: -250, z: 60, r: 80, h: 26 },
  { x: 120, z: 60, r: 110, h: 36 },
  { x: -180, z: -760, r: 70, h: 28 },
  { x: 280, z: 180, r: 70, h: 24 },
  { x: -40, z: -60, r: 60, h: 22 },
  { x: 640, z: -520, r: 100, h: 34 },
];

export const ZONES = [
  { name: 'Las Vegas', test: (x, z) => Math.hypot(x + 10687, z - 1523) < 420 },
  { name: 'Los Angeles', test: (x, z) => Math.hypot(x + 12850, z - 2700) < 260 },
  { name: 'San Francisco', test: (x, z) => Math.hypot(x + 14100, z + 1750) < 260 },
  { name: 'Sacramento', test: (x, z) => Math.hypot(x + 12750, z + 700) < 240 },
  { name: 'Reno', test: (x, z) => Math.hypot(x + 10650, z + 2100) < 240 },
  { name: 'Pacific Ocean', test: (x) => x < -15000 },
  { name: 'California', test: (x) => x < -12000 },
  { name: 'Nevada', test: (x) => x < -8600 },
  { name: 'Utah', test: (x) => x < -5200 },
  { name: 'Hadley Ella Victory Park', test: (x, z) => Math.hypot(x - 500, z - 880) < 95 },
  { name: 'Shadow Key', test: (x, z) => Math.hypot(x - 3650, z - 2080) < 160 },
  { name: 'Cape Texas Spaceport', test: (x, z) => z > 1500 && x > 250 && x < 1050 },
  { name: 'Telluride Box Canyon', test: (x, z) => x < -3000 && z < -900 },
  { name: 'Durango', test: (x, z) => Math.hypot(x + 4350, z + 780) < 180 },
  { name: 'Silverton', test: (x, z) => Math.hypot(x + 13400, z + 4100) < 180 },
  { name: 'Cascade', test: (x, z) => Math.hypot(x + 9700, z + 2300) < 160 },
  { name: 'San Juan High Country', test: (x, z) => x < -2150 && z < -700 },
  { name: 'Aspen', test: (x, z) => x > -1560 && x < -940 && z > 1180 && z < 1640 },
  { name: 'Piney Northwoods', test: (x, z) => z < -800 && x < 1400 },
  { name: 'Grand Canyon Country', test: (x, z) => x < -2700 && z > 780 },
  { name: 'Snowridge Summit', test: (x) => x < -2150 },
  { name: 'Galveston Airport Island', test: (x, z) => z > 2300 && airIslandDist(x, z) < 30 },
  { name: 'Galveston Island', test: (x, z) => z > 1840 && x > 2420 && x < 3180 },
  { name: 'Galveston Bay', test: (x, z) => z > 1540 && z <= 1840 && x > 2300 && x < 3260 },
  { name: 'Monster Truck Arena', test: (x, z) => x > 2740 && x < 3060 && z > 920 && z < 1180 },
  { name: 'Houston', test: (x, z) => z > 1120 && z <= 1545 && x > 2120 && x < 3220 },
  { name: 'Gulf Coast', test: (x) => x > 2150 },
  { name: 'Wimberley Hills', test: (x, z) => x > -470 && x < 160 && z > 1420 && z < 2160 },
  { name: 'Red Rock Badlands', test: (x, z) => z > 800 && x < 150 },
  { name: 'Gruene Hill Country', test: (x, z) => z > 800 },
  { name: 'Texas Hill Country', test: (x) => x > 700 },
  { name: 'New Mexico High Desert', test: (x) => x >= -700 && x <= 700 },
  { name: 'Colorado San Juan Mountains', test: (x) => x < -700 },
];

// --- regions & special sites ---------------------------------------------------
export const SITES = {
  // the city — terrain flattens here, subway runs underneath
  austin: { x0: 1390, x1: 2190, z0: 280, z1: 800, ground: 2.0, feather: 60, center: [1840, 530] },
  // Lady Bird Lake, along the south edge of downtown; both main tracks bridge it
  ladybird: { x0: 1330, x1: 2130, z0: 752, z1: 840, waterY: 0.9, floor: -2.4 },
  // the bay in the northeast corner — ships, dock, the river empties here
  bay: { x0: 1450, x1: 2250, z0: -780, z1: -470, waterY: -1.2, floor: -5 },
  // the gulf along the whole east edge — the Coast Line's beach faces it
  gulf: { x0: 2680, x1: 3200, z0: -520, z1: 520, waterY: -1.0, floor: -5 },
  // the shallow lagoon the causeway crosses
  lagoon: { x0: 2290, x1: 2410, z0: -200, z1: -50, waterY: -0.6, floor: -2.5 },
  // --- the Gulf coast expansion: Houston & Galveston ---
  // Houston sits on a flat coastal plain
  houston: { x0: 2180, x1: 3130, z0: 1150, z1: 1545, ground: 2.8, center: [2640, 1340] },
  // Galveston Bay — the water the two causeways cross
  galvbay: { x0: 2340, x1: 3210, z0: 1558, z1: 1838, waterY: -0.8, floor: -5 },
  // Open Gulf SOUTH of Galveston Island — extends far past the world edge so
  // the sea reads as endless (a future region can reclaim land out here later).
  galvgulf: { x0: 2100, x1: 15000, z0: 1990, z1: 15000, waterY: -1.0, floor: -8 },
  // Open Gulf EAST of Houston / the ship channel / Galveston — same idea,
  // endless water to the east without flooding the city or the island.
  openseaE: { x0: 3400, x1: 15000, z0: 900, z1: 1990, waterY: -1.0, floor: -8 },
  // Galveston Island itself — a low sandy strip, raised back above the water
  galvisle: { x0: 2466, x1: 3150, z0: 1846, z1: 1992, ground: 1.7, center: [2800, 1920] },
  // Hidden spy island in the open Gulf SE of Galveston (INSIDE WORLD bounds so
  // heli / boats / planes can actually reach it — maxZ is 2200).
  spyisle: { x0: 3520, x1: 3780, z0: 1960, z1: 2200, ground: 4.2, center: [3650, 2080] },
  // the Houston Ship Channel — a port inlet east of downtown
  shipchannel: { x0: 3140, x1: 3460, z0: 1180, z1: 1420, waterY: -0.8, floor: -4 },
  // --- Aspen: a snowy shelf atop a new range rising from the SW badlands ---
  // the alpine shelf the ski town & loop sit on (raised up out of the red desert)
  aspen: { x0: -1505, x1: -995, z0: 1220, z1: 1550, ground: 72, center: [-1250, 1385] },
  // a frozen lake ringed by the Aspen loop
  aspenlake: { x0: -1325, x1: -1165, z0: 1305, z1: 1420, waterY: 71.4, floor: 69 },
  // Maroon Creek Club — a flat green golf parcel just SOUTH of the Aspen shelf.
  // The rect is oversized: the carve feathers INWARD, so the truly-flat playing
  // area is this rect shrunk by the feather (≈50m) — sized to cover every hole.
  aspengolf: { x0: -2180, x1: -1400, z0: -2850, z1: -2088, ground: 71.5, center: [-1790, -2469] },
  // --- the Houston Monster Arena: a flat dirt show-grounds NE of downtown ---
  // the level pad the arena bowl & its ring railway sit on (clear of city/port)
  arena: { x0: 2700, x1: 3100, z0: 890, z1: 1210, ground: 3.0, center: [2900, 1050] },
  // --- downtown San Antonio (sanantonio.js, Dec 2026): dead level at the station's height, north of the line. The
  // Daylight Tunnel (connectors.js) runs 19 m under its south-east corner; inside this rect the land is not dug down
  // toward it (world.js). The River Walk's channel is cut into it (SA_RIVER below).
  sanantonio: { x0: 150, x1: 680, z0: 948, z1: 1262, ground: 9, feather: 38, center: [420, 1100] },
  // the retail park between the Spaceport Link and the line to New Braunfels: Big Mart, Red Store, The Tool and Lumber
  saretail: { x0: 560, x1: 830, z0: 1280, z1: 1500, ground: 11, feather: 22, center: [700, 1390] },
};

// San Antonio's street grid (sanantonio.js): avenues run north-south at x, streets east-west at z. Not every street
// runs the whole width: `streets` lists [z, x0, x1] and `avenues` [x, z0, z1].
export const SA_GRID = {
  roadHalf: 5.5, walk: 3.5,
  avenues: [[210, 991, 1222], [280, 991, 1222], [350, 991, 1213], [420, 991, 1213], [490, 991, 1213], [560, 991, 1213], [630, 991, 1145]],
  streets: [[1000, 201, 639], [1068, 201, 639], [1136, 201, 639], [1204, 201, 569]],
};
// The River Walk: a channel cut 6.4 m down into downtown, walls at halfW, water between two stone walks. A stem from
// the north and a loop round the blocks west of it (the barges go round the loop). Each segment [x0, z0, x1, z1] is
// straight along x or z. Where a street or avenue crosses it, the street is a bridge.
export const SA_RIVER = { halfW: 9, walkY: 4.6, waterY: 4.15, bed: 2.6, segs: [[455, 962, 455, 1196], [385, 1090, 455, 1090], [385, 1090, 385, 1160], [385, 1160, 455, 1160]] };
// distance from (x, z) to the River Walk's centre line
export function saRiverDist(x, z) {
  let d = Infinity;
  for (const [x0, z0, x1, z1] of SA_RIVER.segs) {
    const dx = Math.max(Math.min(x0, x1) - x, 0, x - Math.max(x0, x1)), dz = Math.max(Math.min(z0, z1) - z, 0, z - Math.max(z0, z1));
    const e = Math.hypot(dx, dz); if (e < d) d = e;
  }
  return d;
}

// The Guadalupe at Gruene (hillcountry.js), the tubing river: a channel cut 2.2 m into the flat valley floor. It runs
// along the south edge of Gruene from a spring pool west of the chapel to past the old cotton gin, clear of every
// building (Gruene's water tower 22 m, New Braunfels' shops 21 m, the Speedway's corner 16 m) and 55 m+ from the rails,
// so the railway's own shelf does not lift its bed. Centre line control points, smoothed into `line` below.
export const GRUENE_RIVER = { bedHalf: 7, bankOut: 16, depth: 2.2, ctrl: [[905, 1061], [926, 1060], [943, 1054], [953, 1040], [962, 1022], [980, 1005], [1004, 993]] };
{
  const c = GRUENE_RIVER.ctrl, line = [];
  for (let i = 0; i < c.length - 1; i++) {
    const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(c.length - 1, i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      const f = (a, b, cc, d) => 0.5 * (2 * b + (cc - a) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (3 * b - a - 3 * cc + d) * t3);
      line.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  line.push(c[c.length - 1].slice());
  GRUENE_RIVER.line = line;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of line) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const m = GRUENE_RIVER.bankOut + 1;
  GRUENE_RIVER.box = { x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m };
}
// distance from (x, z) to the Guadalupe's centre line (Infinity well away from it)
export function grueneRiverDist(x, z) {
  const b = GRUENE_RIVER.box;
  if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) return Infinity;
  const L = GRUENE_RIVER.line;
  let d2 = Infinity;
  for (let i = 0; i < L.length - 1; i++) {
    const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const ex = ax + dx * t - x, ez = az + dz * t - z, e = ex * ex + ez * ez;
    if (e < d2) d2 = e;
  }
  return Math.sqrt(d2);
}

// Maroon Creek Club follows Aspen. The aspengolf rect above is authored in Aspen's
// ORIGINAL frame; here it's lifted by the SAME (DX,DZ) Aspen uses (see aspen.js /
// golf.js) so the carved-flat parcel always lands just south of the new shelf.
// (No-op while Aspen sits at its original centre.)
{
  const dx = SITES.aspen.center[0] - (-1735), dz = SITES.aspen.center[1] - (-1925);
  const g = SITES.aspengolf;
  g.x0 += dx; g.x1 += dx; g.z0 += dz; g.z1 += dz;
  g.center = [g.center[0] + dx, g.center[1] + dz];
}

// circular spots where terrain gently flattens for buildings
export const FLAT_PADS = [
  { x: 10000 + COTA_SHIFT.dx, z: -2100 + COTA_SHIFT.dz, r: 2200, y: 18 }, // Texas Speedway — flat land just north of Austin (cotalayout.js SHIFT)
  { x: 650, z: 480, r: 130, y: 4.0 },    // Six Flags
  { x: 500, z: 880, r: 145, y: 7.0 },    // Hadley Ella Victory theme park
  { x: 3650, z: 2080, r: 120, y: 4.2 },  // Shadow Key spy island
  { x: 430, z: 470, r: 70, y: 5.5 },     // salt factory
  { x: -960, z: -515, r: 60, y: 23 },    // old mine portal bench
  { x: 1480, z: 420, r: 120, y: 2.4 },   // car factory
  { x: 1860, z: -430, r: 90, y: 1.2 },   // harbor approach
  { x: -700, z: 430, r: 80, y: 8 },      // gold mine entrance hill
  { x: -130, z: -1300, r: 90, y: 10 },   // Pinewood logging camp
  { x: -820, z: -1140, r: 80, y: 12 },   // the sawmill
  { x: -2780, z: 170, r: 90, y: 84 },    // Snowridge ski town
  { x: 2560, z: -60, r: 120, y: 1.8 },   // Sandy Pier beach town
  { x: 890, z: 1055, r: 250, y: 6.5 },   // New Braunfels & Gruene — wide flat valley, no mountain through town
  { x: 1015, z: 1080, r: 72, y: 6.5 },   // New Braunfels Speedway (indoor karting) — east of town, clear of rail
  { x: -600, z: 350, r: 100, y: 11 },    // Rio Verde Depot Site (construction) — south edge of town, clear of the main line
  { x: 1190, z: -310, r: 165, y: 2.8 },  // Lone Star Farm — level farmyard inside the farm spur loop
  { x: 320, z: 1290, r: 140, y: 9 },     // San Antonio
  { x: -3550, z: -1210, r: 130, y: 51 }, // Telluride box canyon floor
  { x: -4350, z: -780, r: 100, y: 40 },  // Durango
  { x: -4292, z: -1040, r: 52, y: 46 },  // Durango yard — open station ground only
  // The Durango & Silverton's loop and yard are level, at the height of the line at the loop switch (47.1). The switch
  // stands 220 m further up the line than it did (so ten-car trains fit the lead and the yard tracks), and the
  // depot and town, which are laid out from it, moved up the line with it.
  { x: -4326, z: -1086, r: 125, y: 47.1 }, // the turning loop…
  { x: -4425, z: -1100, r: 100, y: 47.1 }, // …and the two legs out to its switch, with the yard tracks between them
  { x: -4510, z: -1122, r: 90, y: 47.1 },
  { x: -4590, z: -1142, r: 80, y: 47.1 },
  { x: -4655, z: -1168, r: 60, y: 47.1 },
  { x: -4716, z: -1196, r: 105, y: 47.1 },
  { x: -4745, z: -1206, r: 110, y: 47.1 },
  { x: -4800, z: -1244, r: 115, y: 47.1 },
  { x: -4690, z: -1250, r: 80, y: 47.1 },  // the engine house and its tracks, outside the lead
  { x: -4600, z: -1225, r: 70, y: 47.1 },
  { x: -4510, z: -1200, r: 70, y: 47.1 },
  { x: -4420, z: -1175, r: 60, y: 47.1 },
  { x: -4840, z: -1300, r: 90, y: 47.3 },  // the single line from the switch to the platform
  { x: -4881, z: -1312, r: 115, y: 47.6 }, // the Durango depot and its 150 m platform…
  { x: -4923, z: -1342, r: 115, y: 47.9 },
  { x: -4961, z: -1371, r: 115, y: 48.2 }, // …and the town running up the line from it
  { x: -5002, z: -1400, r: 115, y: 48.5 },
  { x: -5042, z: -1430, r: 115, y: 48.8 },
  { x: -5083, z: -1458, r: 100, y: 49.1 },
  { x: -5116, z: -1498, r: 60, y: 49.4 },
  { x: -4185, z: -983, r: 180, y: 46 },  // Durango town — flat Main Avenue, clear of the tunnels
  // the Durango & Silverton's yard, halts and Silverton (laid out by dsrail.js)
  { x: -4496, z: -1160, r: 52, y: 47.1 }, // Durango yard
  { x: -4436, z: -1158, r: 52, y: 47.1 },
  { x: -4376, z: -1156, r: 52, y: 45.8 },
  { x: -4547, z: -1134, r: 50, y: 45.8 }, // Durango yard tracks inside the loop
  { x: -4487, z: -1132, r: 50, y: 45.8 },
  { x: -4427, z: -1130, r: 50, y: 45.8 },
  { x: -4367, z: -1128, r: 50, y: 45.8 },
  { x: -7369, z: -2360, r: 58, y: 61.6 }, // Rockwood: passing track and siding
  { x: -7433, z: -2370, r: 58, y: 62.3 },
  { x: -7502, z: -2382, r: 58, y: 63.2 },
  { x: -7566, z: -2394, r: 58, y: 64.0 },
  { x: -9911, z: -2365, r: 58, y: 71.3 }, // Cascade: passing track and siding
  { x: -9970, z: -2392, r: 58, y: 71.9 },
  { x: -10034, z: -2420, r: 58, y: 72.5 },
  { x: -10095, z: -2443, r: 58, y: 72.8 },
  { x: -11625, z: -3166, r: 58, y: 79.3 }, // Needleton: passing track and siding
  { x: -11649, z: -3226, r: 58, y: 79.5 },
  { x: -11672, z: -3292, r: 58, y: 79.7 },
  { x: -11698, z: -3351, r: 58, y: 79.9 },
  { x: -13021, z: -3829, r: 72, y: 85.5 }, // Silverton: the wye, the freight tracks
  { x: -13086, z: -3875, r: 72, y: 88.0 },
  { x: -13152, z: -3921, r: 72, y: 88.0 },
  { x: -13217, z: -3967, r: 72, y: 88.0 },
  { x: -13283, z: -4012, r: 72, y: 88.0 },
  { x: -13341, z: -4053, r: 72, y: 88.0 },
  { x: -13146, z: -4008, r: 60, y: 88.0 }, // the tail of the wye
  { x: -13106, z: -4066, r: 60, y: 88.0 },
  { x: -13069, z: -4119, r: 60, y: 88.0 },
  { x: -13631, z: -3985, r: 105, y: 88.0 }, // Silverton town, the street tracks
  { x: -13570, z: -4011, r: 105, y: 88.0 },
  { x: -13510, z: -4036, r: 105, y: 88.0 },
  { x: -13449, z: -4062, r: 105, y: 88.0 },
  { x: -13385, z: -4071, r: 105, y: 88.0 },
  { x: -13331, z: -4046, r: 105, y: 88.0 },
  { x: -13447, z: -3938, r: 100, y: 88.0 }, // Silverton: the town
  { x: -13475, z: -4002, r: 100, y: 88.0 },
  { x: -13502, z: -4067, r: 100, y: 88.0 },
  { x: -13530, z: -4131, r: 100, y: 88.0 },
  { x: -13507, z: -3913, r: 100, y: 88.0 },
  { x: -13535, z: -3977, r: 100, y: 88.0 },
  { x: -13562, z: -4041, r: 100, y: 88.0 },
  { x: -13590, z: -4106, r: 100, y: 88.0 },
  { x: -13567, z: -3887, r: 100, y: 88.0 },
  { x: -13594, z: -3951, r: 100, y: 88.0 },
  { x: -13622, z: -4016, r: 100, y: 88.0 },
  { x: -13649, z: -4080, r: 100, y: 88.0 },
  { x: -13627, z: -3861, r: 100, y: 88.0 },
  { x: -13654, z: -3926, r: 100, y: 88.0 },
  { x: -13682, z: -3990, r: 100, y: 88.0 },
  { x: -13709, z: -4055, r: 100, y: 88.0 },
  { x: -13687, z: -3836, r: 100, y: 88.0 },
  { x: -13714, z: -3900, r: 100, y: 88.0 },
  { x: -13742, z: -3965, r: 100, y: 88.0 },
  { x: -13769, z: -4029, r: 100, y: 88.0 },
  { x: -5143, z: -1524, r: 17, y: 49.6 }, // durango: the track cars' turntable
  { x: -6500, z: -1988, r: 78, y: 90 },   // Jack's Mansion: the level top above Jack's Station
  { x: -6500, z: -1968, r: 26, y: 88.6 }, // …and the hollow its swimming pool sits in (hidden under the terrace)
  { x: -6300, z: -2025, r: 85, y: 93.5 }, // Jack's Collection Mansion and its F1 Hall (collectionmansion.js), east of the house
  { x: -6288.4, z: -2161.1, r: 16, y: 56.2 }, // …and the foot of its car lift, cut into the canyon wall beside Jack's road (f1lift.js)
  { x: -6200, z: -1700, r: 170, y: 96 },  // Jack's airfield: runway and apron (north of the railway that runs past at z -1830)
  { x: -6200, z: -1600, r: 140, y: 96 },  // …its hangar end, cut into the mountain's foot
  { x: -6305, z: -1700, r: 95, y: 96 },   // …and both runway ends
  { x: -6095, z: -1700, r: 95, y: 96 },
  { x: -5975, z: -1700, r: 110, y: 95 },  // …and the rise east of it, which stood in the way of a plane coming in to land
  { x: -6300, z: -1622, r: 72, y: 96 },   // …and the Jack Line's hall beside the terminal
  { x: -13092, z: -3867, r: 17, y: 87.1 }, // silverton: the track cars' turntable
  { x: 40, z: 780, r: 210, y: 8 },       // San Antonio Field — west of the theme park
  { x: 2250, z: 620, r: 210, y: 1.6 },   // Austin Municipal
  { x: -4760, z: -1620, r: 210, y: 103 }, // Telluride Mesa Strip — on the mesa top, clear of every railway by 80 m
  { x: -540, z: 2140, r: 190, y: 16 },   // Aspen / Sardy Field — east of the ski town
  { x: 60, z: 1180, r: 120, y: 9 },      // Fort Sentinel (military base)
  { x: 760, z: -560, r: 70, y: 3.2 },    // Crayola Factory — south of the main line, clear of the farm
  { x: 900, z: 90, r: 160, y: 2.5 },     // Bandera Regional
  { x: 2480, z: -310, r: 210, y: 1.6 },  // Sandy Pier Seaside (moved north of the shore line with its airfield)
  { x: -150, z: -1580, r: 210, y: 10.5 },// Pinewood Bush Strip
  { x: 2880, z: 700, r: 160, y: 2.4 },   // TCNM Air Depot (the huge hangar)
  { x: 2030, z: 1290, r: 220, y: 4.5 },  // Houston Hobby Airport
  // (Galveston Field's pad, x 2150 z 1720, and the old Houston Gulf Gateway's, x 1580 z 1980, are gone with them)
  { x: 2704, z: 1500, r: 62, y: 2.8 },   // Houston: the Airport Subway's station, on the bay shore south of downtown
  { x: 3520, z: 576.5, r: 220, y: 2.0 }, // Austin–Bergstrom
  { x: 1300, z: 1900, r: 200, y: 8.5 },  // San Antonio International
  { x: -4100, z: -2300, r: 300, y: 54 }, // Telluride Regional — south of town, clear of the mine
  { x: -1300, z: 3500, r: 420, y: 14 },  // Aspen Mountain Regional (moved south onto the plain, 30 Nov 2026)
  { x: -2880, z: 930, r: 90, y: 15 },    // Blue Team (Route 66 town)
  { x: -3690, z: 1445, r: 90, y: 16 },   // Grand Canyon Village (South Rim depot)
  { x: 20, z: 1975, r: 150, y: 58 },     // Wimberley summit town
  { x: 650, z: 1820, r: 340, y: 14 },    // Cape Texas Spaceport launch plain
  { x: 40, z: 2500, r: 340, y: 14 },     // Spaceport Airfield — south of the launch loop, on the new land
  { x: 800, z: -420, r: 90, y: 6 },     // Crystal Mine yard, TX–NM outskirts
  { x: -2960, z: -1600, r: 230, y: 22 }, // mine exit — Colorado
  { x: 680, z: -3620, r: 160, y: 16 },   // mine exit — north woods
  { x: 940, z: 4220, r: 150, y: 12 },    // mine exit — south country
  { x: 7620, z: -2480, r: 200, y: 34 },  // mine exit — Ozark ridge
  { x: 7200, z: -800, r: 110, y: 26 },   // Ozark Junction, Arkansas
  { x: -7050, z: -850, r: 120, y: 12 },  // Bonneville, Utah
  { x: -6400, z: 380, r: 110, y: 13 },   // Redrock, Utah
  { x: -10650, z: -2100, r: 80, y: 12 }, // Reno
  { x: -12750, z: -700, r: 90, y: 8 },   // Sacramento
  { x: -14100, z: -1750, r: 100, y: 5 }, // San Francisco
  { x: -12850, z: 2700, r: 100, y: 7 },  // Los Angeles
  { x: -10550, z: 1720, r: 70, y: 10 },  // Las Vegas depot
  { x: -10687, z: 1523, r: 120, y: 10 }, // Las Vegas strip — kept off the depot
  { x: 1780, z: -220, r: 90, y: 1.8 },   // Bandera Event Fairgrounds
  { x: 1540, z: -560, r: 48, y: 2.4 },   // Cookie Factory — south of the fairgrounds
  { x: 7620, z: 4080, r: 280, y: 18 },  // Billings — street, grain elevator, horse pasture, depot
  // Jack's Airport. The flat middle covers the runway, hangar, terminal, and the little loop.
  { x: JACKS_AIRPORT_AT.x, z: JACKS_AIRPORT_AT.z, r: 480, y: JACKS_AIRPORT_AT.y },
];

// lakes up in the northwoods — terrain dips under them, water on top
export const LAKES = [
  { x: 220, z: -1280, r: 70, waterY: 8.4 },
  { x: -500, z: -1080, r: 75, waterY: 8.2 },
  { x: -8000, z: -80, r: 260, waterY: 9.1 }, // Great Salt Lake, on the Utah side
];

// big red-rock buttes in the southern badlands
export const SOUTH_MESAS = [
  { x: -500, z: 900, r: 80, h: 26 },
  { x: -350, z: 1150, r: 70, h: 30 },
  { x: -650, z: 1300, r: 90, h: 24 },
  { x: 100, z: 1100, r: 60, h: 22 },
  { x: -250, z: 850, r: 55, h: 18 },
];

// Monument-Valley buttes standing on the Arizona plateau, south of the rail
// loop (kept clear of the track and the canyon)
export const AZ_MESAS = [
  { x: -3250, z: 1640, r: 72, h: 38 },
  { x: -3580, z: 1730, r: 60, h: 46 },
  { x: -3020, z: 1560, r: 52, h: 30 },
  { x: -3820, z: 1600, r: 58, h: 34 },
];

// the river: springs in the mountains, winds east along the north country,
// empties into the bay. y values are the water level profile (always north
// of the main line — no rail crossings).
export const RIVER_POINTS = [
  [-2150, 26, -700], [-1800, 20, -620], [-1450, 15, -560], [-1100, 12, -620],
  [-750, 10, -560], [-400, 8, -600], [-50, 6, -540], [300, 5, -590],
  [650, 4, -540], [1000, 3, -580], [1300, 1, -540], [1480, -1.2, -510],
];

// trestle zones: inside these circles the terrain drops away into a gully
// instead of rising to meet the rails — the track flies across on timber bents.
export const TRESTLES = [
  { x: -1140, z: -330, r: 42, depth: 9 },   // canyon-entrance wash
  { x: -2100, z: -372, r: 55, depth: 12 },  // the Great Horseshoe ravine
  { x: -1130, z: 385, r: 70, depth: 13 },   // dry ravine on the descent
  { x: 523, z: -562, r: 55, depth: 6 },     // Northwoods river bridge (east)
  { x: -540, z: -585, r: 55, depth: 6 },    // Northwoods river bridge (west)
  { x: -2655, z: 92, r: 90, depth: 8, floor: 53 }, // Snowridge spiral crossover (two heights)
  { x: 2360, z: -112, r: 60, depth: 4 },    // Gulf Coast lagoon causeway
  { x: -80, z: 1395, r: 60, depth: 14 },    // the badlands gorge — high bridge
  { x: -1540, z: -595, r: 50, depth: 5 },   // Telluride Extension river bridge
  { x: 1305, z: -545, r: 50, depth: 5 },    // North Star river bridge (east)
  { x: 1080, z: -575, r: 50, depth: 5 },    // North Star river bridge (west)
  { x: -1928, z: -262, r: 40, depth: 8, floor: 24 },  // High Line over the Telluride return
  { x: -4235, z: -2212, r: 45, depth: 9, floor: 32.4 },  // the Telluride Airport Railway over the Utah main line (tellurideline.js)
  // Galveston Bay causeways — keep the bay water under the bridges (suppress fill)
  { x: 3170, z: 1630, r: 65, depth: 5 },   // east causeway
  { x: 3150, z: 1735, r: 65, depth: 5 },
  { x: 3108, z: 1828, r: 55, depth: 5 },
  { x: 2412, z: 1855, r: 55, depth: 5 },   // west causeway
  { x: 2380, z: 1752, r: 60, depth: 5 },
  { x: 2372, z: 1645, r: 60, depth: 5 },
  { x: -3960, z: 1182, r: 95, depth: 22, floor: -6 }, // the Grand Canyon — Arizona's high bridge
  { x: -8100, z: -2483, r: 50, depth: 12 },  // D&S small falls bridge
  { x: -9700, z: -2300, r: 70, depth: 18 },  // Cascade — the big waterfall gorge
  { x: -405, z: 1610, r: 55, depth: 16 },   // Wimberley — the Cypress Creek viaduct
  { x: -150, z: 1898, r: 62, depth: 8, floor: 33 }, // Wimberley — the spiral crossover (two heights)
];

// unmarked spur lines: junction sits at an EXACT main-line control point,
// the spur visits somewhere interesting, then `returnPoints` curve it back
// to rejoin the main line at `joinPoint` — every route is a loop, no dead ends.
export const SPURS = [
  {
    id: 'oldmine', name: 'Old Mine Spur', junction: [-650, -262],
    points: [
      [-700, 12, -330], [-740, 14, -405], [-810, 17, -470],
      [-890, 20, -515], [-955, 23, -512],
    ],
    returnPoints: [[-1010, 20, -460], [-1090, 19.5, -430], [-1170, 19, -425]],
    joinPoint: [-1300, -505],
  },
  {
    id: 'salt', name: 'Salt Flat Spur', junction: [300, 275],
    points: [[370, 5.2, 360], [408, 5.5, 452]],
    returnPoints: [[447, 5.3, 430], [432, 5.2, 350]],
    joinPoint: [565, 263],
  },
  {
    id: 'dock', name: 'Harbor Spur', junction: [1900, -90],
    points: [[1882, 1.2, -220], [1868, 1.2, -350], [1855, 1.2, -462]],
    returnPoints: [[1985, 1.2, -390], [2030, 1.1, -260], [1990, 1.0, -160]],
    joinPoint: [1790, -117],
  },
  {
    id: 'f1', name: 'Raceway Spur', junction: [1150, 220],
    points: [[1220, 2.5, 280], [1140, 2.8, 380], [1060, 3.0, 470]],
    returnPoints: [[1180, 2.9, 490], [1320, 2.6, 360], [1300, 2.4, 240]],
    joinPoint: [1395, 191],
  },
  {
    id: 'sixflags', name: 'Six Flags Spur', junction: [750, 250],
    points: [[820, 3.5, 320], [760, 3.7, 420], [680, 4.0, 480], [600, 3.9, 440]],
    returnPoints: [[540, 3.7, 360], [640, 3.5, 270], [760, 3.4, 240]],
    joinPoint: [965, 234],
  },
  {
    // Lone Star Farm: bulges north off the Texas plains into open farm country —
    // barn, silos, fields, cattle pens, orchard — then loops back to the main.
    id: 'farm', name: 'Lone Star Farm Spur', junction: [1400, -185],
    points: [[1380, 2.7, -250], [1330, 2.8, -330], [1255, 2.85, -385], [1170, 2.85, -400]],
    returnPoints: [[1130, 2.85, -360], [1085, 2.8, -300], [1075, 2.7, -240]],
    joinPoint: [1050, -215],
  },
  {
    // Cedar Draw: a short loop north of the desert main, clear of the old mine
    // and the river, then back onto the main at Cactus Flats.
    id: 'cedardraw', name: 'Cedar Draw Spur', junction: [-420, -242],
    points: [[-340, 8.2, -340], [-250, 9.2, -430], [-180, 10, -510]],
    returnPoints: [[-80, 9, -420], [40, 8, -340], [140, 6.5, -300]],
    joinPoint: [250, -270],
  },
];

// road loops (x,z only — roads drape over the terrain). `crossings` are
// where the road crosses the rails: flashing lights + cars that stop.
// Crossings are found automatically wherever a road meets a track on the level
// (roads.js), so no crossing lists are kept here any more.
export const ROADS = [
  {
    // comes in from the west, swings round on West Avenue at the edge of downtown
    // Austin, and heads back out
    id: 'highway', closed: true, speed: 14,
    points: [
      [1500, 612], [1300, 584], [950, 540], [650, 560], [300, 610],
      [-150, 560], [-550, 440], [-750, 560], [-320, 780], [160, 860],
      [700, 690], [1200, 690], [1420, 668], [1500, 664], [1520, 652], [1520, 624],
    ],
  },
  {
    // Bandera to Austin: out and back on a pair of lanes
    id: 'bandera-road', closed: true, speed: 10,
    points: [
      [1680, 340], [1680, 140], [1680, -60], [1680, -230],
      [1740, -230], [1740, -60], [1740, 140], [1740, 340],
    ],
  },
  {
    id: 'cactus-road', closed: true, speed: 9,
    points: [[222, -390], [222, -180], [285, -180], [285, -390]],
  },
  // downtown Austin: traffic circuits on the street grid (AUSTIN_GRID below;
  // attractions.js draws the streets themselves). The first two cross both
  // railroad corridors at gated crossings.
  {
    id: 'austin-loop', closed: true, speed: 10, city: true,
    points: [[1520, 340], [2120, 340], [2120, 720], [1520, 720]],
  },
  {
    id: 'austin-6th', closed: true, speed: 9, city: true,
    points: [[1520, 500], [2120, 500], [2120, 612], [1520, 612]],
  },
  // (Dec 2026) the three streets that used to stop short of the tracks on both sides now cross them too, at gated
  // crossings like the others: the streets at z 440 and 560 on one circuit, z 664 on another
  {
    id: 'austin-440-560', closed: true, speed: 9, city: true,
    points: [[1520, 440], [2120, 440], [2120, 560], [1520, 560]],
  },
  {
    id: 'austin-664', closed: true, speed: 9, city: true,
    points: [[1520, 664], [2120, 664], [2120, 612], [1520, 612]],
  },
  {
    id: 'austin-congress', closed: true, speed: 9, city: true,
    points: [[1836, 440], [1836, 720], [1740, 720], [1740, 440]],
  },
];

// The Airport Boulevard: from the south-east corner of downtown Austin, round the end of the town airfield, east
// over the Houston freight yard on a bridge, then south and along the front of the Austin–Bergstrom terminal (its curb road).
// AIRPORT_ROAD is the centre line; the road itself is two carriageways either side of it (DIVIDED, below).
export const AIRPORT_ROAD = [[2120, 720], [2150, 770], [2200, 810], [2320, 900], [3060, 900], [3060, 1086.5], [3300, 1086.5], [3400, 1086.5], [3500, 1086.5], [3600, 1086.5], [3706, 1086.5]];
// (Dec 2026) Road sizes, in metres, made for 18-wheelers. A lane is 3.65 m (12 ft, the US standard; a semi-trailer is
// 2.6 m wide). A two-lane country road is one lane each way with a paved shoulder each side (11 m in all). A divided
// highway (the Airport Boulevard, the TX Speedway road, the Port and Gulf freeways) is two carriageways of two lanes each, with
// shoulders, 2 m apart over a concrete barrier: 21.8 m in all.
export const LANE_W = 3.65;
export const COUNTRY_HALF = LANE_W + 1.8;                         // half the width of a two-lane country road
export const DIVIDED = { half: LANE_W + 1.3, off: LANE_W + 1.3 + 1.0, lane: LANE_W / 2 };   // one carriageway: half its width, its centre's distance from the highway's centre line, a lane's offset in it
export const RIGHT_LANE = DIVIDED.off + DIVIDED.lane;              // the slow (right-hand) lane, from a highway's centre line (7.775 m)
export const FAST_LANE = DIVIDED.off - DIVIDED.lane;               // the fast (left-hand) lane (4.125 m)
export const DIVIDED_WIDTH = 2 * (DIVIDED.off + DIVIDED.half) + 0.6;   // a bridge deck that carries both carriageways, parapets included
// P moved d metres to the right of the way it runs. d may be a function of the point's index (a highway narrows into town).
export function sidePath(P, d) {
  return P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1;
    const corner = i > 0 && i < P.length - 1 ? 1 / Math.max(0.5, Math.cos(Math.abs(Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])) / 2)) : 1;
    const di = typeof d === 'function' ? d(i) : d;
    return [p[0] - uz / l * di * corner, p[1] + ux / l * di * corner];
  });
}
// the two carriageways of a divided highway as one closed loop (out on the right, back on the other side). Where the
// highway starts in a city street (fromCity), its first point keeps the carriageways close, as wide as the street.
function dividedLoop(P, fromCity = false) {
  const off = (i) => (fromCity && i === 0 ? 2.2 : DIVIDED.off);
  return [...sidePath(P, off), ...sidePath(P, (i) => -off(i)).reverse()];
}
ROADS.push({
  id: 'airport-road', closed: true, speed: 17, divided: true, median: AIRPORT_ROAD,
  points: dividedLoop(AIRPORT_ROAD, true),
  // a bridge: the road climbs over the freight yard's seven tracks here instead of crossing them on the level
  over: [{ x: 2640, z: 900, half: 46, ramp: 100, width: DIVIDED_WIDTH }],
});

// The TX Speedway road: from the north-east corner of downtown Austin, over the creek and the Gulf Coast line on a bridge,
// past the end of Sandy Pier's runway, north across both tracks of the Utah main (gated crossings) to the drop-off
// beside TX Speedway's fan-zone gate (cotadropoff.js; the last point is cotalayout at(553, -166), its east edge). Like the Airport Boulevard, COTA_ROAD is the centre line of a divided highway.
export const COTA_ROAD = [[2120, 340], [2124, 300], [2150, 200], [2165, 60], [2185, -200], [2245, -380], [2300, -490], [2308, -580],
  [2340, -800], [2370, -1200], [2390, -1600], [2410, -1950], [2448, -2210], [2479, -2262], [2505, -2324], [2488, -2342]];   // ends at the drop-off's east edge, cotalayout at(553, -166)
ROADS.push({
  id: 'cota-road', closed: true, speed: 17, divided: true, median: COTA_ROAD,
  gaps: [[2325.5, -700, 16]],                    // (where the Austin cargo road comes in from the east: trucks turn across)
  points: dividedLoop(COTA_ROAD, true),
  // the bridge over the creek and the Gulf Coast line north of downtown (it runs north, so it is given its direction)
  over: [{ x: 2176, z: -75, dir: [0.0767, -0.9971], half: 52, ramp: 85, width: DIVIDED_WIDTH }],
});

// (Dec 2026) The Port Freeway, built for the 18-wheelers of the supply chain: it leaves the Airport Boulevard east of
// the Monster Arena, runs south past the east end of the Houston works (their street meets its shoulder, x 3097), crosses
// the Gulf line at a gated crossing (the ship channel's corner leaves no room for a bridge's ramps), and ends at the
// north gate of the Galveston cargo dock. FREIGHT_ROAD is its centre line; trucks keep to sidePath(FREIGHT_ROAD,
// RIGHT_LANE) going south and to the other side coming back.
// Freight runs Galveston dock -> Port Freeway -> Airport Boulevard -> Austin (and on up the TX Speedway road).
export const FREIGHT_ROAD = [[3108, 1098], [3108, 1250], [3108, 1395], [3122, 1418], [3180, 1477], [3232, 1530], [3234, 1588]];
ROADS.push({
  id: 'port-freeway', closed: true, speed: 18, divided: true, median: FREIGHT_ROAD, gaps: [[3108, 1260, 15], [3209.4, 1507, 16]],
  points: dividedLoop(FREIGHT_ROAD),
});

// (Dec 2026) The Gulf Freeway: from the Airport Boulevard (west of its bridge over the freight yard) south to downtown
// Houston, over the Houston lines at a gated crossing, ending where the west avenue starts (x 2552, the north street at
// z 1350). It stops there: LEGOLAND's gate opens onto the avenue's west side, so no highway runs past it.
export const GULF_FREEWAY = [[2470, 911], [2470, 1000], [2552, 1150], [2552, 1250], [2552, 1330]];
ROADS.push({
  id: 'gulf-freeway', closed: true, speed: 18, divided: true, median: GULF_FREEWAY,
  points: dividedLoop(GULF_FREEWAY),
});
// (Dec 2026) The Galveston Causeway: from the south end of Houston's west avenue (south street, z 1462) straight across
// Galveston Bay on a 280 m bridge 7 m above the water, onto the west end of Galveston Island. 4 lanes, divided.
export const GALVESTON_CAUSEWAY = [[2552, 1482], [2552, 1600], [2552, 1750], [2552, 1908]];
ROADS.push({
  id: 'galveston-causeway', closed: true, speed: 17, divided: true, median: GALVESTON_CAUSEWAY,
  points: dividedLoop(GALVESTON_CAUSEWAY),
  // the bay bridge: the deck spans the water; it climbs out of Houston over 80 m and comes down onto the island in 66 m
  over: [{ x: 2552, z: 1700, dir: [0, 1], half: 140, ramp: 78, rampB: 66, width: DIVIDED_WIDTH, deck: 7 }],
});

// (Dec 2026) The supply chain's truck routes (freightyards.js): a four-lane road without a barrier from each works to
// the freight yard at its nearest railway station. Each is given by its centre line; trucks keep right.
//   galveston  Dock Road: out of the cargo dock's south gate, down the island to the yard beside Galveston station
//   houston    Station Road: from the south end of the Gulf Freeway west to the yard beside Houston Union Station
//              (the Houston works reach it by Works Street, the Port Freeway, the Airport Boulevard and the Gulf Freeway)
//   bayport    Kitchen Road: from the Port Freeway to the truck yard of Texas Pantry Kitchens
//   ferrari    Rosso Racing Road: from the Rosso Racing Warehouse west of San Antonio (supplyworks.js FERRARI_HUB) north to the highway
//   alpine     Blue Pink Racing Road: from the Blue Pink Racing Warehouse south of Aspen (supplyworks.js ALPINE_HUB) north-west to the railway below
//              Aspen station, across the tracks from the Aspen Freight Yard
//   amazon_*   the River Shop fulfillment centers' truck roads (amazonsites.js): SAT1 to New Braunfels station, LAS1 to Sweetwater Road
//   vegas      Sweetwater Road: from the candy works north along the hill, then down the Sweetwater Viaduct into the
//              railway's cutting and along its floor to the yard beside Las Vegas station
// the Blue Pink Racing Warehouse's hall: its middle, its turn (doors facing north, to Blue Pink Racing Road) and its floor level
export const ALPINE_HUB_AT = { x: -1075, z: 1700, ry: Math.PI, y: 72 };
export const SUPPLY_ROADS = {
  galveston: [[3243, 1796], [3246, 1840], [3236, 1900], [3190, 1944], [3100, 1953], [3000, 1953], [2904, 1953]],   // (north of the seawall, z 1970..1974)
  houston: [[2536, 1322], [2450, 1322], [2374, 1322]],
  bayport: [[3232, 1507], [3338, 1507]],
  ferrari: [[-170, 925], [-170, 870], [-170, 815]],
  alpine: [[-1075, 1650], [-1092, 1622], [-1118, 1603], [-1150, 1590]],
  // River Shop's truck roads (amazonsites.js): SAT1's yard to New Braunfels station; LAS1's yard east to Sweetwater Road
  amazon_sat1: [[884, 1246], [858, 1220], [838, 1192]],
  amazon_las1: [[-10164, 1932], [-10140, 1932]],
  vegas: [[-10125, 2002], [-10125, 1900], [-10112, 1750], [-10080, 1640], [-10068, 1585], [-10067.7, 1547.2], [-10071.7, 1531.7], [-10082.7, 1520.1],
    [-10098, 1515.2], [-10113.8, 1518.5], [-10190, 1555.9], [-10280, 1600.1], [-10474.8, 1695.7]],   // (a 32 m bend at the top of the viaduct)
  // the cargo airports' truck roads (cargoairports.js), from the end of each truck yard's road onto the road network:
  //   cargo_austin   north from the yard, then west along z -700 (north of the Gulf inlet) to the TX Speedway road
  //   cargo_houston  north along the coast past San Antonio International, then east over the Galveston line on a
  //                  bridge (CARGO_OVERS) and down onto the island end of the Galveston Causeway
  //   cargo_vegas    west from the yard's gate (its south end) up the slope to Sweetwater Road at the hill top
  cargo_austin: [[3940, -470], [3940, -700], [2336, -700]],
  cargo_houston: [[1980, 2680], [2045, 2400], [2060, 1990], [2110, 1915], [2300, 1898], [2543, 1906]],
  cargo_vegas: [[-9870, 1490], [-10060, 1566]],
};
// the Sweetwater Viaduct: its line (from the hill top down to the floor of the cutting) and where its deck leaves the hill
export const SWEETWATER_VIADUCT = { from: [-10095.8, 1509.7], dir: [-0.898, 0.4407], at: 190 };
const truckLoop = (P) => [...sidePath(P, DIVIDED.half), ...sidePath(P, -DIVIDED.half).reverse()];
// the bridge that carries the Houston cargo road over the Galveston line where it runs along the bay shore below the hill
const CARGO_OVERS = { cargo_houston: [{ x: 2452, z: 1902, dir: [0.9995, 0.033], half: 26, ramp: 90, rampB: 62, width: 4 * DIVIDED.half + 1.2 }] };
for (const [id, P] of Object.entries(SUPPLY_ROADS)) {
  const road = { id: 'supply-' + id, closed: true, speed: 13, divided: true, points: truckLoop(P) };
  if (CARGO_OVERS[id]) road.over = CARGO_OVERS[id];
  if (id === 'vegas') {
    const V = SWEETWATER_VIADUCT;
    road.over = [{ x: V.from[0] + V.dir[0] * V.at, z: V.from[1] + V.dir[1] * V.at, dir: V.dir, half: 6, ramp: 80, rampB: 225, width: 4 * DIVIDED.half + 1.2, deck: 38 }];
  }
  ROADS.push(road);
}

// Downtown Houston's street grid (houstoncity.js draws it): avenues run north-south at x, streets east-west at z.
export const HOUSTON_GRID = { avenues: [2552, 2628, 2704, 2780, 2856], streets: [1350, 1406, 1462], roadHalf: 4, walk: 3 };

// Downtown Austin's street grid. Avenues run north–south (x), streets east–west
// (z). `rail` are the two railroad corridors (x ranges kept clear of buildings);
// streets listed in `cross` go over the tracks at gated crossings, the others
// stop at the corridor on each side.
export const AUSTIN_GRID = {
  avenues: [1520, 1680, 1740, 1836, 1916, 1994, 2120],
  streets: [340, 440, 500, 560, 612, 664, 720],
  cross: [340, 440, 500, 560, 612, 664, 720],   // every street crosses the tracks (440, 560, 664 since Dec 2026; they used to stop short)
  rail: [[1610.5, 1637.5], [2054.5, 2069.5]],
  roadHalf: 4, walk: 3,            // roadway half-width, sidewalk width
  westExits: [612, 664],           // where the highway meets West Avenue (in, and back out)
  northExits: [1680, 1740],        // avenues that carry on north as the Bandera road
  west: 1450, east: 2152, lake: 746, // edges of the built-up area
  congress: 1836,                  // Congress Avenue: ends at the Capitol
  capitol: { x: 1836, z: 388 },
};


// the Ozark & Utah Main: a new main line. It starts in the Arkansas hills,
// runs west across the north country, crosses a pass on the far side of the
// Colorado mountains, and comes down into Utah.
export const UTAH_MAIN_POINTS = [
  [7200, 26, -800],    // Ozark Junction, AR
  [6500, 24, -920],
  [5600, 20, -1080],
  [4500, 16, -1280],
  [3200, 13, -1520],
  [1800, 12, -1760],
  [400, 13, -2020],
  [-900, 18, -2220],
  [-2100, 30, -2360],
  [-3300, 42, -2420],  // the pass, north of the Colorado towns
  [-4500, 30, -2120],
  [-5400, 18, -1680],
  [-6200, 13, -1220],
  [-6800, 12, -960],
  [-7050, 12, -850],   // Bonneville, UT
  [-7280, 12, -620],
  [-7420, 12, -280],
  [-7360, 12, 40],
  [-7120, 12, 250],
  [-6760, 13, 340],
  [-6400, 13, 380],    // Redrock, UT
  [-5200, 18, -250],
  [-4000, 24, -980],
  [-3600, 23, -1280],
  [-3180, 22, -2140],  // south of the Colorado mine balloon
  [-1800, 18, -2000],
  [-400, 15, -1850],
  [800, 13, -1750],
  [2200, 12, -1400],
  [3400, 13, -1000],
  [5000, 16, -600],
  [6400, 22, -420],
  [7400, 26, -500],
  [7900, 26, -750],
  [7700, 26, -980],
  [7350, 26, -860],
];

// Pacific loop: Nevada, the Sierra, California, and back through Las Vegas.
// It stays west of the Utah main. Nothing on this line crosses another railway.
export const PACIFIC_POINTS = [
  [-9100, 11, -1400],
  [-9900, 10, -1900],
  [-10650, 12, -2100],  // Reno
  [-11350, 16, -1600],
  [-11850, 22, -900],   // Sierra
  [-12120, 16, -500],
  [-12420, 11, -520],
  [-12750, 8, -700],    // Sacramento
  [-13400, 6, -1400],
  [-14100, 5, -1750],   // San Francisco
  [-14700, 5, -900],
  [-14620, 5, 100],
  [-14340, 6, 1100],
  [-13640, 6, 2000],
  [-12850, 7, 2700],    // Los Angeles
  [-12000, 8, 2480],
  [-11220, 9, 2080],
  [-10550, 10, 1720],   // Las Vegas
  [-9900, 10, 1180],
  [-9420, 11, 380],
  [-9080, 11, -420],
  [-9180, 11, -980],
];

// Wyoming: a standalone loop east of the Texas coast.
export const WYOMING_POINTS = [
  [5200, 14, 3400],
  [5600, 14, 3280],
  [6100, 15, 3380],
  [6480, 16, 3680],
  [6560, 15, 4080],
  [6240, 14, 4480],
  [5720, 14, 4560],
  [5220, 14, 4280],
  [4980, 14, 3860],
  [5060, 14, 3540],
];

// Montana: a standalone loop east of Wyoming. Billings sits on the south leg.
// The street is north of z=4090, so this line stays south of the shops.
export const MONTANA_POINTS = [
  [7600, 18, 4000],
  [8050, 18, 4060],
  [8280, 18, 4480],
  [7920, 18, 4900],
  [7360, 18, 4760],
  [7080, 18, 4340],
  [7240, 18, 3960],
];

export const WORLD = {
  // Grown east for Texas Speedway.
  sizeX: 28400, sizeZ: 10800,
  minX: -16000, maxX: 12400, minZ: -4900, maxZ: 5900,
};

/**
 * Clamp player/heli XZ to a playable region.
 * The main WORLD box is the Texas–CO–NM map. New York is a far pocket
 * (~12500, −7200); without this, every walk frame snaps you back to the
 * world edge (trees at the map corner) after a NY teleport.
 */
export function clampPlayableXZ(x, z, margin = 10) {
  const ak = clampAlaskaXZ(x, z, margin);          // the Alaska pocket, further east still (alaska-filters.js)
  if (ak) return ak;
  const cl = (v, a, b) => (v < a ? a : (v > b ? b : v));
  // New York pocket (matches newyork.js NY_ORIGIN + city pad)
  if (x > 12000 && z < -6500) {
    return { x: cl(x, 12120, 13120), z: cl(z, -7680, -6820) };
  }
  return {
    x: cl(x, WORLD.minX + margin, WORLD.maxX - margin),
    z: cl(z, WORLD.minZ + margin, WORLD.maxZ - margin),
  };
}
