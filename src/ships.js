// ships.js — rideable CRUISE SHIP + private YACHT at the bay harbor, plus a
// huge AIRCRAFT CARRIER out in the open Gulf south/east of Galveston.
//
// You can actually go aboard:
//   1. Walk onto the decks from the pier (gangway + live train-deck walkables)
//   2. Press E at the wheel / near the ship to take the helm and drive on water
//
// Convention matches other vehicles: forward = +Z on the group, waterline at
// local y ≈ 0, group.position.y = water surface. Chunky merged vertex-color
// meshes (PART_MAT), zero per-frame allocations in update().
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { SITES, airIslandDist } from './route.js';
import { addWalkable, addTrainDeck } from './world.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);

const WHITE = 0xf2f1ea, CREAM = 0xe8e4d8, HULL_B = 0x1e3a5f, HULL_D = 0x152838;
const RED = 0xc0392b, GOLD = 0xe8b832, GLASS = 0x7ec8e8, DECK = 0xc9a86a;
const RAIL = 0xd8dce2, FUNNEL = 0xc0392b, BLACK = 0x1a1c20, TEAL = 0x1a6b6e;
// carrier greys
const HULL_G = 0x5a616a, HULL_GD = 0x3a4048, DECK_G = 0x6a7078, DECK_LT = 0x8a9098;
const ISLAND = 0x6e7680, MARK = 0xf4f4f6;

function bodyMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// water rectangles the boats are allowed to sail in (bay + gulf expansions +
// the endless open Gulf south/east of Houston–Galveston + New York harbor)
// Mutable so New York can register its harbor basin.
const WATER_ZONES = [
  SITES.bay,
  SITES.galvbay,
  SITES.galvgulf,
  SITES.openseaE,
  SITES.shipchannel,
  SITES.gulf,
  // New York pocket harbor (matches newyork.js Liberty / cruise port water)
  // OX=12500, OZ=-7200 → water around x 12680–12880, z -7450..-6950
  { x0: 12670, x1: 12920, z0: -7480, z1: -6920, waterY: 1.5 },
].filter(Boolean);

/** Optional: add extra sail-able water rects at runtime. */
export function registerWaterZone(zone) {
  if (zone) WATER_ZONES.push(zone);
}

export function waterYAt(x, z) {
  if (z > 2300 && airIslandDist(x, z) < 15) return null;      // the airport island stands in the open Gulf (route.js AIR_ISLAND)
  for (const s of WATER_ZONES) {
    if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) return s.waterY;
  }
  return null;
}

// ============================== CRUISE SHIP =================================
// ~55 m white liner with blue hull stripe, stacked passenger decks, twin funnels
function buildCruiseMesh() {
  const parts = [
    // hull
    { geo: B(12, 5.2, 52), color: HULL_B, y: 0.4 },
    { geo: B(12.1, 0.7, 52.1), color: RED, y: -0.35 },                 // boot-topping
    { geo: B(7.2, 5.0, 10), color: HULL_B, x: 2.4, y: 0.4, z: 28, ry: -0.45 }, // bow wedge
    { geo: B(7.2, 5.0, 10), color: HULL_B, x: -2.4, y: 0.4, z: 28, ry: 0.45 },
    { geo: B(10.5, 5.0, 4), color: HULL_B, y: 0.4, z: -27 },           // stern
    { geo: B(11.6, 0.35, 50), color: DECK, y: 3.15 },                  // main deck
    // superstructure — three passenger tiers
    { geo: B(10.2, 2.6, 36), color: WHITE, y: 4.6, z: -2 },
    { geo: B(9.0, 2.4, 30), color: CREAM, y: 7.1, z: -3 },
    { geo: B(7.6, 2.2, 22), color: WHITE, y: 9.4, z: -4 },
    // bridge
    { geo: B(8.4, 2.0, 6.5), color: WHITE, y: 11.5, z: 10 },
    { geo: B(8.5, 0.9, 6.0), color: GLASS, y: 12.2, z: 10.2 },
    { geo: B(10.5, 0.35, 2.2), color: WHITE, y: 12.7, z: 10 },         // bridge wings
    // funnels
    { geo: B(2.4, 4.2, 3.2), color: FUNNEL, y: 12.6, z: -8 },
    { geo: B(2.4, 4.2, 3.2), color: FUNNEL, y: 12.6, z: -14 },
    { geo: B(2.6, 0.5, 3.4), color: BLACK, y: 14.9, z: -8 },
    { geo: B(2.6, 0.5, 3.4), color: BLACK, y: 14.9, z: -14 },
    { geo: B(2.5, 0.35, 3.3), color: GOLD, y: 13.9, z: -8 },
    { geo: B(2.5, 0.35, 3.3), color: GOLD, y: 13.9, z: -14 },
    // windows rows (simple dark bands)
    { geo: B(10.3, 0.55, 34), color: 0x2a4a62, y: 4.3, z: -2 },
    { geo: B(9.1, 0.5, 28), color: 0x2a4a62, y: 6.8, z: -3 },
    { geo: B(7.7, 0.45, 20), color: 0x2a4a62, y: 9.1, z: -4 },
    // railings (cosmetic)
    { geo: B(11.8, 0.12, 0.12), color: RAIL, y: 3.5, z: 24 },
    { geo: B(11.8, 0.12, 0.12), color: RAIL, y: 3.5, z: -24 },
    // pool splash of blue on upper deck
    { geo: B(4.5, 0.2, 8), color: 0x3db8e0, y: 10.55, z: -14 },
    // name board
    { geo: B(0.15, 1.2, 8), color: 0x0a2040, x: 6.15, y: 5.5, z: 4 },
  ];
  // lifeboats along the sides
  for (const z of [-18, -12, -6, 0, 6]) {
    for (const side of [-1, 1]) {
      parts.push({ geo: B(1.4, 0.7, 3.2), color: 0xf0c12e, x: side * 5.6, y: 6.0, z });
      parts.push({ geo: B(1.5, 0.25, 3.3), color: WHITE, x: side * 5.6, y: 6.45, z });
    }
  }
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  // glowing funnel tops
  const glow = new THREE.Mesh(
    mergeParts([
      { geo: B(2.2, 0.2, 3.0), color: 0xff6a2a, y: 15.1, z: -8 },
      { geo: B(2.2, 0.2, 3.0), color: 0xff6a2a, y: 15.1, z: -14 },
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  );
  g.add(glow);
  return g;
}

// =========================== DISNEY CRUISE ==================================
// Big white liner in classic Magic Park Cruise Line colors: blue hull stripe,
// red funnel with yellow Mickey-ear tops, gold accents, pool deck.
// Inspired look for Jack's NY port — walk aboard & take the helm.
function buildDisneyCruiseMesh() {
  const BLUE = 0x003087;      // Magic Park blue hull
  const RED = 0xc8102e;       // funnel red
  const YEL = 0xffd100;       // Mickey yellow
  const parts = [
    // hull
    { geo: B(14, 6.0, 62), color: BLUE, y: 0.5 },
    { geo: B(14.2, 0.8, 62.2), color: 0xc0392b, y: -0.5 },           // boot-topping red
    { geo: B(8.5, 5.6, 12), color: BLUE, x: 2.8, y: 0.5, z: 33, ry: -0.4 },
    { geo: B(8.5, 5.6, 12), color: BLUE, x: -2.8, y: 0.5, z: 33, ry: 0.4 },
    { geo: B(12, 5.6, 5), color: BLUE, y: 0.5, z: -32 },
    { geo: B(13.6, 0.4, 58), color: DECK, y: 3.6 },                   // main deck
    // white superstructure tiers
    { geo: B(12.2, 2.8, 42), color: WHITE, y: 5.2, z: -2 },
    { geo: B(10.8, 2.6, 36), color: CREAM, y: 7.9, z: -3 },
    { geo: B(9.2, 2.4, 28), color: WHITE, y: 10.4, z: -4 },
    { geo: B(7.8, 2.2, 18), color: CREAM, y: 12.7, z: -5 },
    // bridge
    { geo: B(9.5, 2.2, 7.5), color: WHITE, y: 14.8, z: 12 },
    { geo: B(9.6, 1.0, 7.0), color: GLASS, y: 15.5, z: 12.3 },
    { geo: B(11.5, 0.4, 2.4), color: WHITE, y: 16.1, z: 12 },         // wings
    // Magic Park funnel — red body + black top + yellow Mickey ears
    { geo: B(3.4, 5.5, 5.5), color: RED, y: 16.5, z: -10 },
    { geo: B(3.6, 0.6, 5.7), color: BLACK, y: 19.4, z: -10 },
    { geo: B(3.5, 0.4, 5.6), color: YEL, y: 18.6, z: -10 },
    // Mickey ears on funnel (two yellow discs)
    { geo: CYL(1.35, 1.35, 0.55, 12), color: YEL, x: -2.0, y: 19.9, z: -10 },
    { geo: CYL(1.35, 1.35, 0.55, 12), color: YEL, x: 2.0, y: 19.9, z: -10 },
    { geo: CYL(1.1, 1.1, 0.45, 12), color: BLACK, x: -2.0, y: 20.15, z: -10 },
    { geo: CYL(1.1, 1.1, 0.45, 12), color: BLACK, x: 2.0, y: 20.15, z: -10 },
    // second smaller funnel aft
    { geo: B(2.6, 4.2, 3.8), color: RED, y: 15.6, z: -18 },
    { geo: B(2.8, 0.45, 4.0), color: BLACK, y: 17.85, z: -18 },
    { geo: B(2.7, 0.3, 3.9), color: YEL, y: 17.25, z: -18 },
    // window bands
    { geo: B(12.3, 0.55, 40), color: 0x1a3a5a, y: 4.9, z: -2 },
    { geo: B(10.9, 0.5, 34), color: 0x1a3a5a, y: 7.6, z: -3 },
    { geo: B(9.3, 0.45, 26), color: 0x1a3a5a, y: 10.1, z: -4 },
    { geo: B(7.9, 0.4, 16), color: 0x1a3a5a, y: 12.4, z: -5 },
    // blue/yellow hull stripe (Magic Park livery band)
    { geo: B(14.15, 0.55, 58), color: YEL, y: 2.6 },
    { geo: B(14.12, 0.35, 57.5), color: BLUE, y: 2.95 },
    // pool on top deck
    { geo: B(5.5, 0.25, 10), color: 0x3db8e0, y: 13.9, z: -14 },
    { geo: B(6.0, 0.35, 0.35), color: WHITE, y: 14.0, z: -9 },
    { geo: B(6.0, 0.35, 0.35), color: WHITE, y: 14.0, z: -19 },
    // yellow lifeboats
    // name plate area
    { geo: B(0.18, 1.4, 10), color: 0x0a2040, x: 7.15, y: 6.2, z: 6 },
  ];
  for (const z of [-22, -14, -6, 2, 8]) {
    for (const side of [-1, 1]) {
      parts.push({ geo: B(1.5, 0.75, 3.4), color: YEL, x: side * 6.5, y: 6.8, z });
      parts.push({ geo: B(1.6, 0.28, 3.5), color: WHITE, x: side * 6.5, y: 7.3, z });
    }
  }
  // bow Mickey-ish gold crest
  parts.push({ geo: CYL(1.2, 1.2, 0.4, 12), color: GOLD, y: 3.0, z: 34 });
  parts.push({ geo: CYL(0.55, 0.55, 0.35, 10), color: GOLD, x: -0.9, y: 3.7, z: 34 });
  parts.push({ geo: CYL(0.55, 0.55, 0.35, 10), color: GOLD, x: 0.9, y: 3.7, z: 34 });

  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  // glowing funnel tops
  const glow = new THREE.Mesh(
    mergeParts([
      { geo: B(3.0, 0.25, 5.0), color: 0xff6a2a, y: 19.7, z: -10 },
      { geo: B(2.4, 0.2, 3.4), color: 0xff6a2a, y: 18.1, z: -18 },
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  );
  g.add(glow);
  return g;
}

// ============================== YACHT =======================================
// smaller luxury motor yacht — white hull, teak deck, flying bridge
function buildYachtMesh() {
  const parts = [
    { geo: B(4.6, 2.0, 16), color: WHITE, y: 0.15 },
    { geo: B(4.65, 0.45, 16.05), color: TEAL, y: -0.35 },
    { geo: B(2.6, 1.9, 3.2), color: WHITE, y: 0.15, z: 8.2, ry: Math.PI / 4 },
    { geo: B(2.6, 1.9, 3.2), color: WHITE, y: 0.15, z: 8.2, ry: -Math.PI / 4 },
    { geo: B(4.2, 0.22, 14.5), color: DECK, y: 1.2 },
    // cabin
    { geo: B(3.6, 1.8, 7.5), color: WHITE, y: 2.2, z: -0.5 },
    { geo: B(3.7, 0.7, 7.0), color: GLASS, y: 2.55, z: -0.3 },
    { geo: B(3.8, 0.2, 7.8), color: WHITE, y: 3.2, z: -0.5 },
    // flying bridge
    { geo: B(3.0, 1.1, 3.4), color: WHITE, y: 3.9, z: 1.2 },
    { geo: B(3.05, 0.5, 3.0), color: GLASS, y: 4.15, z: 1.3 },
    { geo: B(3.2, 0.15, 3.6), color: WHITE, y: 4.55, z: 1.2 },
    // radar arch + mast
    { geo: B(0.12, 2.4, 0.12), color: RAIL, y: 5.4, z: 0.2 },
    { geo: B(2.4, 0.1, 0.1), color: RAIL, y: 6.5, z: 0.2 },
    { geo: CYL(0.35, 0.35, 0.25, 8), color: WHITE, y: 6.55, z: 0.2 },
    // swim platform
    { geo: B(3.2, 0.2, 1.6), color: DECK, y: 0.55, z: -8.4 },
    // rails
    { geo: B(4.4, 0.08, 0.08), color: RAIL, y: 1.55, z: 6.5 },
    { geo: B(4.4, 0.08, 0.08), color: RAIL, y: 1.55, z: -6.5 },
  ];
  // cockpit seating
  parts.push(
    { geo: B(2.8, 0.45, 1.2), color: 0x2a5080, y: 1.55, z: 4.2 },
    { geo: B(2.8, 0.55, 0.35), color: 0x1e3a60, y: 1.85, z: 4.7 },
  );
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  return g;
}

// home berths next to the wooden harbor pier (pier centre ~1855, -490)
const CRUISE_HOME = { x: 1834, z: -505, yaw: 0 };     // bow +Z (south into bay)
const YACHT_HOME = { x: 1838, z: -468, yaw: Math.PI }; // bow toward pier approach
// open Gulf south-east of Galveston Island, east of the air island (the world now reaches z 5900)
const CARRIER_HOME = { x: 3720, z: 2750, yaw: -0.55 };   // (moved out of the Icon of the Seas berth, iconcruise.js)
// New York Magic Park cruise berth (east harbor quay, bow along water)
const DISNEY_HOME = { x: 12745, z: -7240, yaw: Math.PI / 2 };
// cargo freighter berths / patrol starts in the shipping lanes
const CARGO_HOMES = [
  { x: 3100, z: 2050, yaw: 0.4 },
  { x: 3550, z: 2000, yaw: -1.2 },
  { x: 4300, z: 2150, yaw: 2.1 },                    // (moved off the cruise terminal's quay)
  { x: 3000, z: 1980, yaw: 1.0 },
];

// =========================== AIRCRAFT CARRIER ===============================
// Big flat-top in the open Gulf: grey hull, angled flight deck, island tower,
// catapults, parked jets. Walk the deck, take the helm, cruise the endless sea.
function buildCarrierMesh() {
  const parts = [];
  // main hull (very long, low freeboard look)
  parts.push({ geo: B(28, 9.5, 118), color: HULL_G, y: -1.2 });
  parts.push({ geo: B(28.4, 1.2, 118.4), color: HULL_GD, y: -5.5 }); // boot below waterline
  // bow rake
  parts.push({ geo: B(20, 8.5, 14), color: HULL_G, y: -1.0, z: 62, ry: 0 });
  parts.push({ geo: B(14, 7.5, 10), color: HULL_G, y: -0.8, z: 70 });
  parts.push({ geo: B(8, 6.0, 6), color: HULL_G, y: -0.5, z: 76 });
  // stern flat
  parts.push({ geo: B(26, 8.0, 8), color: HULL_G, y: -1.0, z: -60 });
  // flight deck (full length)
  parts.push({ geo: B(30, 0.55, 120), color: DECK_G, y: 4.0 });
  // angled landing deck stripe area (offset port-ish)
  parts.push({ geo: B(12, 0.12, 70), color: DECK_LT, x: -4, y: 4.32, z: -5, ry: 0.18 });
  // centerline runway marks
  for (let z = -52; z <= 55; z += 7) {
    parts.push({ geo: B(1.4, 0.08, 3.2), color: MARK, y: 4.35, z });
  }
  // catapult tracks
  parts.push({ geo: B(0.35, 0.1, 42), color: 0x2a2e34, x: 6, y: 4.34, z: 28 });
  parts.push({ geo: B(0.35, 0.1, 42), color: 0x2a2e34, x: -6, y: 4.34, z: 28 });
  // deck edge safety nets (simple rails)
  for (const side of [-1, 1]) {
    parts.push({ geo: B(0.2, 0.9, 110), color: 0x3a4048, x: side * 14.8, y: 4.6, z: 0 });
  }
  // island superstructure (starboard)
  const ix = 10.5;
  parts.push({ geo: B(7.5, 14, 22), color: ISLAND, x: ix, y: 11.2, z: 8 });
  parts.push({ geo: B(8.0, 0.5, 22.5), color: DECK_LT, x: ix, y: 18.4, z: 8 });
  parts.push({ geo: B(6.5, 4.5, 10), color: ISLAND, x: ix, y: 20.8, z: 10 }); // bridge
  parts.push({ geo: B(6.7, 1.6, 9.5), color: 0x1a3040, x: ix, y: 21.6, z: 10.2 }); // glass band
  parts.push({ geo: B(7.0, 0.4, 10.5), color: DECK_LT, x: ix, y: 23.2, z: 10 });
  // mast / radar
  parts.push({ geo: B(0.35, 8.5, 0.35), color: 0x8a9098, x: ix, y: 27.5, z: 6 });
  parts.push({ geo: B(3.2, 0.25, 0.25), color: 0x8a9098, x: ix, y: 31.2, z: 6 });
  parts.push({ geo: CYL(1.1, 1.1, 0.6, 16), color: WHITE, x: ix, y: 31.5, z: 6 });   // the radar dome (its height and segments were swapped: it was a 10 m cone on the mast)
  parts.push({ geo: B(2.4, 1.8, 2.4), color: 0x4a5058, x: ix, y: 24.5, z: 2 }); // funnel block
  parts.push({ geo: B(2.0, 0.4, 2.0), color: 0x2a2e34, x: ix, y: 25.5, z: 2 });
  // hull number board
  parts.push({ geo: B(0.2, 4.5, 6), color: 0x2a3040, x: -14.2, y: 1.5, z: 20 });
  parts.push({ geo: B(0.15, 3.2, 4.5), color: MARK, x: -14.35, y: 1.5, z: 20 });
  // aircraft elevators (dark squares)
  parts.push({ geo: B(10, 0.12, 12), color: 0x3a3e44, x: -2, y: 4.36, z: -28 });
  parts.push({ geo: B(10, 0.12, 12), color: 0x3a3e44, x: -2, y: 4.36, z: 18 });
  // parked jets on deck (simple fighters)
  const jetSpots = [
    [8, 45], [8, 35], [8, 25], [-10, -15], [-10, -28], [-10, -40],
    [4, -48], [-6, 50], [9, -5], [-9, 5],
  ];
  for (let i = 0; i < jetSpots.length; i++) {
    const [jx, jz] = jetSpots[i];
    const col = i % 3 === 0 ? 0x5a6b3a : (i % 3 === 1 ? 0x4a5560 : 0x3a4a5a);
    parts.push({ geo: B(2.4, 0.55, 7.5), color: col, x: jx, y: 4.7, z: jz }); // fuselage
    parts.push({ geo: B(7.5, 0.15, 1.8), color: col, x: jx, y: 4.75, z: jz }); // wings
    parts.push({ geo: B(0.2, 1.6, 1.4), color: col, x: jx, y: 5.5, z: jz - 2.8 }); // tail
    parts.push({ geo: B(0.9, 0.45, 1.2), color: 0x1a2028, x: jx, y: 5.0, z: jz + 2.2 }); // canopy
  }
  // small cranes / gear on deck edge
  for (const z of [-35, 30]) {
    parts.push({ geo: B(1.2, 3.5, 1.2), color: 0x4a5058, x: -13, y: 5.9, z });
    parts.push({ geo: B(0.25, 0.25, 4), color: GOLD, x: -13, y: 7.6, z: z + 1.5 });
  }

  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  // soft deck edge lights
  const glow = new THREE.Mesh(
    mergeParts([
      { geo: B(0.3, 0.25, 0.3), color: 0xffe08a, x: 14.5, y: 4.6, z: 40 },
      { geo: B(0.3, 0.25, 0.3), color: 0xffe08a, x: -14.5, y: 4.6, z: 40 },
      { geo: B(0.3, 0.25, 0.3), color: 0xffe08a, x: 14.5, y: 4.6, z: -40 },
      { geo: B(0.3, 0.25, 0.3), color: 0xffe08a, x: -14.5, y: 4.6, z: -40 },
      { geo: B(0.3, 0.25, 0.3), color: 0xff6a2a, x: 14.5, y: 4.6, z: 55 },
      { geo: B(0.3, 0.25, 0.3), color: 0xff6a2a, x: -14.5, y: 4.6, z: 55 },
    ]),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
  );
  g.add(glow);
  return g;
}

// ============================= CARGO FREIGHTER ==============================
// Container ship / bulk freighter for the open Gulf shipping lanes.
function buildCargoMesh(variant = 0) {
  const HULL = variant % 2 ? 0x2a3540 : 0x1e2a38;
  const SUPER = variant % 3 === 0 ? 0xe8e4d8 : 0xd0d4d8;
  const BOX = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd8d8d8, 0xb8742d, 0x53428a, 0xf2c12e];
  const parts = [];
  // hull
  parts.push({ geo: B(14, 7.5, 72), color: HULL, y: 0.2 });
  parts.push({ geo: B(14.2, 0.9, 72.2), color: RED, y: -3.2 });
  parts.push({ geo: B(9, 6.5, 10), color: HULL, y: 0.3, z: 38 });
  parts.push({ geo: B(6, 5.5, 6), color: HULL, y: 0.2, z: 44 });
  parts.push({ geo: B(12, 6.5, 6), color: HULL, y: 0.2, z: -36 });
  // main deck
  parts.push({ geo: B(13.5, 0.4, 68), color: 0x4a5058, y: 4.0 });
  // superstructure aft
  parts.push({ geo: B(10, 10, 12), color: SUPER, y: 9.2, z: -28 });
  parts.push({ geo: B(10.2, 0.5, 12.2), color: 0xb8bcc2, y: 14.4, z: -28 });
  parts.push({ geo: B(8, 3.5, 8), color: SUPER, y: 16.2, z: -28 });
  parts.push({ geo: B(8.2, 1.2, 7.5), color: GLASS, y: 16.8, z: -27.5 });
  parts.push({ geo: B(2.2, 4.5, 2.2), color: 0x4a5058, y: 19.5, z: -30 }); // funnel
  parts.push({ geo: B(2.4, 0.4, 2.4), color: BLACK, y: 21.9, z: -30 });
  parts.push({ geo: B(0.2, 5, 0.2), color: RAIL, y: 18, z: -24 }); // mast
  // container stacks on deck
  let ci = variant * 3;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      for (let tier = 0; tier < 2 + ((row + col + variant) % 2); tier++) {
        const c = BOX[(ci++) % BOX.length];
        parts.push({
          geo: B(2.8, 2.6, 6.2), color: c,
          x: -5.2 + col * 3.4,
          y: 5.5 + tier * 2.7,
          z: 22 - row * 8.5,
        });
      }
    }
  }
  // crane
  parts.push({ geo: B(1.4, 12, 1.4), color: 0xf2c12e, x: 0, y: 10.5, z: 8 });
  parts.push({ geo: B(1.2, 1.2, 18), color: 0xf2c12e, x: 0, y: 16.5, z: 2 });
  const g = new THREE.Group();
  g.add(bodyMesh(parts));
  return g;
}

function makeShip(opts) {
  const group = opts.build();
  group.position.set(opts.home.x, opts.waterY, opts.home.z);
  group.rotation.y = opts.home.yaw;
  // car-like handle so main.js can reuse train-deck carry (needs .group)
  const car = { group, topY: opts.mainDeckY, ship: true, name: opts.name };
  return {
    id: opts.id,
    name: opts.name,
    emoji: opts.emoji,
    group,
    car,
    waterY: opts.waterY,
    home: { ...opts.home },
    speed: 0,
    maxSpeed: opts.maxSpeed,
    reverseSpeed: opts.reverseSpeed,
    turnRate: opts.turnRate,
    accel: opts.accel,
    helm: opts.helm,           // local seat on group
    boardLocal: opts.boardLocal, // local hop-on point near gangway
    mainDeckY: opts.mainDeckY,
    decks: opts.decks,         // { lx, lz, halfW, halfL, y } in ship local space
    length: opts.length,
    boardHalfW: opts.boardHalfW ?? 6,
    boardHalfL: opts.boardHalfL ?? (opts.length * 0.45),
    patrol: opts.patrol || null,
  };
}

export function buildPassengerShips(scene) {
  const bay = SITES.bay;
  const waterY = bay.waterY;

  const cruise = makeShip({
    id: 'cruise',
    name: 'TCNM Starlight Cruise',
    emoji: '🛳',
    build: buildCruiseMesh,
    home: CRUISE_HOME,
    waterY,
    maxSpeed: 18,
    reverseSpeed: 7,
    turnRate: 0.55,
    accel: 5,
    helm: { x: 0, y: 11.2, z: 10.5 },
    boardLocal: { x: 5.5, y: 3.3, z: 8 },
    mainDeckY: 3.3,
    length: 52,
    decks: [
      { lx: 0, lz: -2, halfW: 5.5, halfL: 24, y: 3.3 },   // main promenade
      { lx: 0, lz: -3, halfW: 4.6, halfL: 16, y: 5.95 },  // deck 2
      { lx: 0, lz: -4, halfW: 3.8, halfL: 12, y: 8.3 },   // deck 3
      { lx: 0, lz: 10, halfW: 4.0, halfL: 3.5, y: 10.6 },  // bridge deck
      { lx: 0, lz: -14, halfW: 2.4, halfL: 4.5, y: 10.7 }, // pool deck
    ],
  });

  const yacht = makeShip({
    id: 'yacht',
    name: 'Jack\'s Yacht',
    emoji: '⛵',
    build: buildYachtMesh,
    home: YACHT_HOME,
    waterY,
    maxSpeed: 24,
    reverseSpeed: 10,
    turnRate: 1.15,
    accel: 9,
    helm: { x: 0, y: 4.0, z: 1.4 },
    boardLocal: { x: 2.2, y: 1.35, z: 3 },
    mainDeckY: 1.35,
    length: 16,
    decks: [
      { lx: 0, lz: 0, halfW: 2.1, halfL: 7.2, y: 1.35 },   // main deck
      { lx: 0, lz: 1.2, halfW: 1.4, halfL: 1.7, y: 3.45 }, // flying bridge
      { lx: 0, lz: -8.2, halfW: 1.5, halfL: 0.9, y: 0.75 }, // swim step
    ],
  });

  // open-ocean carrier — waterY from the Gulf basin
  const gulfY = (SITES.galvgulf && SITES.galvgulf.waterY != null) ? SITES.galvgulf.waterY : -1.0;
  const carrier = makeShip({
    id: 'carrier',
    name: 'TCNM Aircraft Carrier',
    emoji: '✈',
    build: buildCarrierMesh,
    home: CARRIER_HOME,
    waterY: gulfY,
    maxSpeed: 14,
    reverseSpeed: 5,
    turnRate: 0.28,
    accel: 3.2,
    helm: { x: 10.5, y: 21.5, z: 11 },       // bridge island
    boardLocal: { x: 0, y: 4.4, z: -50 },    // stern approach on the flight deck
    mainDeckY: 4.4,
    length: 120,
    boardHalfW: 16,
    boardHalfL: 58,
    decks: [
      { lx: 0, lz: 0, halfW: 14.5, halfL: 58, y: 4.4 },     // flight deck
      { lx: 10.5, lz: 10, halfW: 3.2, halfL: 5.5, y: 19.0 }, // bridge top
      { lx: 10.5, lz: 8, halfW: 3.5, halfL: 10, y: 11.5 },  // island mid
    ],
  });

  // cargo freighters in the open Gulf — first one is player-drivable
  const cargos = CARGO_HOMES.map((home, i) => makeShip({
    id: 'cargo' + i,
    name: i === 0 ? 'Gulf Container Freighter' : `Cargo Ship ${String.fromCharCode(65 + i)}`,
    emoji: '🚢',
    build: () => buildCargoMesh(i),
    home,
    waterY: gulfY,
    maxSpeed: i === 0 ? 16 : 11,
    reverseSpeed: 5,
    turnRate: 0.32,
    accel: 3.5,
    helm: { x: 0, y: 16.5, z: -27 },
    boardLocal: { x: 6, y: 4.3, z: -20 },
    mainDeckY: 4.3,
    length: 72,
    boardHalfW: 8,
    boardHalfL: 34,
    decks: [
      { lx: 0, lz: -4, halfW: 6.5, halfL: 32, y: 4.3 },
      { lx: 0, lz: -28, halfW: 4.5, halfL: 5.5, y: 14.6 },
    ],
    // NPC freighters slowly patrol a loop; player freighter id cargo0 is driveable
    patrol: i > 0 ? {
      cx: home.x, cz: home.z,
      rx: 180 + i * 40, rz: 120 + i * 30,
      speed: 4.5 + i * 0.6,
      phase: i * 1.7,
    } : null,
  }));

  // New York — Magic Park-inspired cruise liner (walk aboard + helm)
  const disney = makeShip({
    id: 'disney',
    name: 'Magic Park Magic Cruise',
    emoji: '🛳',
    build: buildDisneyCruiseMesh,
    home: DISNEY_HOME,
    waterY: 1.5,
    maxSpeed: 16,
    reverseSpeed: 6,
    turnRate: 0.48,
    accel: 4.5,
    helm: { x: 0, y: 14.5, z: 12.5 },
    // yaw = π/2: local −Z faces the NY quay (west) — gangway meets here
    boardLocal: { x: 0, y: 3.8, z: -28 },
    mainDeckY: 3.8,
    length: 62,
    boardHalfW: 7.5,
    boardHalfL: 30,
    decks: [
      { lx: 0, lz: -2, halfW: 6.5, halfL: 28, y: 3.8 },
      { lx: 0, lz: -3, halfW: 5.5, halfL: 18, y: 6.7 },
      { lx: 0, lz: -4, halfW: 4.5, halfL: 14, y: 9.3 },
      { lx: 0, lz: -5, halfW: 3.8, halfL: 10, y: 11.8 },
      { lx: 0, lz: 12, halfW: 4.5, halfL: 4, y: 14.0 },
      { lx: 0, lz: -14, halfW: 2.8, halfL: 5.5, y: 14.0 }, // pool deck
    ],
  });

  scene.add(cruise.group);
  scene.add(yacht.group);
  scene.add(carrier.group);
  scene.add(disney.group);
  for (const c of cargos) scene.add(c.group);

  // gangways + floating pontoons so you can walk from the wooden pier onto each boat
  {
    const parts = [];
    // cruise gangway (pier ~1855 → ship starboard)
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const x = 1848 - t * 10;
      const z = -500;
      parts.push({ geo: B(1.8, 0.18, 2.2), color: i % 2 ? 0x8a6038 : 0x7c5631, x, y: 1.5 - t * 0.15, z });
    }
    // yacht gangway
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const x = 1848 - t * 8;
      const z = -468;
      parts.push({ geo: B(1.6, 0.16, 1.8), color: i % 2 ? 0x8a6038 : 0x7c5631, x, y: 1.45 - t * 0.2, z });
    }
    // bollards / fenders on pier edge
    for (const z of [-515, -505, -495, -475, -465]) {
      parts.push({ geo: CYL(0.22, 0.28, 0.9, 6), color: 0x33363b, x: 1848.2, y: 1.7, z });
    }
    // NY Magic Park cruise gangway (quay ~12675 → ship port side)
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const x = 12680 + t * 55;
      const z = -7240;
      parts.push({
        geo: B(2.0, 0.2, 2.4), color: i % 2 ? 0x8a6038 : 0x7c5631,
        x, y: 2.0 + t * 1.5, z,
      });
    }
    for (const z of [-7260, -7240, -7220]) {
      parts.push({ geo: CYL(0.28, 0.32, 1.0, 6), color: 0x33363b, x: 12678, y: 2.4, z });
    }
    const m = bodyMesh(parts);
    scene.add(m);
    addWalkable(1843, -500, 0, 6, 3.5, 1.45); // cruise approach
    addWalkable(1844, -468, 0, 5, 2.5, 1.4);  // yacht approach
    addWalkable(12705, -7240, 0, 30, 3, 2.5); // NY Magic Park gangway
  }

  const ships = [cruise, yacht, carrier, disney, ...cargos];
  let time = 0;

  function worldPoint(ship, local) {
    const yaw = ship.group.rotation.y;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    return {
      x: ship.group.position.x + local.x * c + local.z * s,
      y: ship.group.position.y + local.y,
      z: ship.group.position.z - local.x * s + local.z * c,
    };
  }

  function registerDecks() {
    for (const ship of ships) {
      const g = ship.group;
      const yaw = g.rotation.y;
      for (const d of ship.decks) {
        const s = Math.sin(yaw), c = Math.cos(yaw);
        const cx = g.position.x + d.lx * c + d.lz * s;
        const cz = g.position.z - d.lx * s + d.lz * c;
        addTrainDeck(ship.car, cx, cz, yaw, d.halfW, d.halfL, g.position.y + d.y);
      }
    }
  }

  function drive(ship, dt, keys) {
    let target = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) target = ship.maxSpeed;
    else if (keys.has('KeyS') || keys.has('ArrowDown')) target = -ship.reverseSpeed;
    // ease throttle
    const rate = ship.accel * (target === 0 ? 1.6 : 1);
    if (ship.speed < target) ship.speed = Math.min(target, ship.speed + rate * dt);
    else if (ship.speed > target) ship.speed = Math.max(target, ship.speed - rate * dt);

    const turn = ship.turnRate * clamp(Math.abs(ship.speed) / 6, 0.25, 1);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ship.group.rotation.y += turn * dt * Math.sign(ship.speed || 1);
    if (keys.has('KeyD') || keys.has('ArrowRight')) ship.group.rotation.y -= turn * dt * Math.sign(ship.speed || 1);

    const yaw = ship.group.rotation.y;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    let nx = ship.group.position.x + s * ship.speed * dt;
    let nz = ship.group.position.z + c * ship.speed * dt;

    // stay on water — if the nose leaves water, cut speed and slide back
    const wy = waterYAt(nx, nz);
    if (wy == null) {
      ship.speed *= 0.4;
      nx = ship.group.position.x;
      nz = ship.group.position.z;
    } else {
      ship.waterY = wy;
    }

    ship.group.position.x = nx;
    ship.group.position.z = nz;
    ship.group.position.y = ship.waterY + Math.sin(time * 1.1) * 0.05;
    // gentle bank when turning
    const bank = ((keys.has('KeyA') || keys.has('ArrowLeft')) ? 1 : 0)
      - ((keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : 0);
    ship.group.rotation.z += (bank * 0.06 * clamp(Math.abs(ship.speed) / 12, 0, 1) - ship.group.rotation.z) * Math.min(1, dt * 3);
    ship.group.rotation.x += ((-ship.speed / ship.maxSpeed) * 0.04 - ship.group.rotation.x) * Math.min(1, dt * 2);
  }

  return {
    ships,
    cruise,
    yacht,
    carrier,
    disney,
    places: [
      { name: 'TCNM Starlight Cruise', x: CRUISE_HOME.x + 8, z: CRUISE_HOME.z, kind: 'secret' },
      { name: "Jack's Yacht", x: YACHT_HOME.x + 6, z: YACHT_HOME.z, kind: 'secret' },
      { name: 'TCNM Aircraft Carrier', x: CARRIER_HOME.x, z: CARRIER_HOME.z, kind: 'secret' },
      { name: 'Gulf Container Freighter', x: CARGO_HOMES[0].x, z: CARGO_HOMES[0].z, kind: 'secret' },
      { name: 'Magic Park Magic Cruise', x: DISNEY_HOME.x, z: DISNEY_HOME.z + 12, kind: 'secret' },
    ],
    worldPoint,
    registerDecks,
    // nearest ship board prompt while walking
    nearestBoard(px, pz, maxD = 9) {
      let best = null, bestD = maxD;
      for (const ship of ships) {
        // NPC patrol freighters are scenery — only rideable ships take the helm
        if (ship.patrol) continue;
        const p = worldPoint(ship, ship.boardLocal);
        const d = Math.hypot(p.x - px, p.z - pz);
        // large ships get a bigger board radius
        const boardR = (ship.id === 'carrier' || ship.id === 'disney'
          || (ship.id && ship.id.startsWith('cargo')))
          ? Math.max(maxD, 16) : maxD;
        if (d < bestD && d < boardR) { bestD = d; best = ship; }
        // also allow boarding from anywhere on the main deck footprint
        const g = ship.group;
        const dx = px - g.position.x, dz = pz - g.position.z;
        const yaw = g.rotation.y;
        const lx = dx * Math.cos(yaw) - dz * Math.sin(yaw);
        const lz = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        const hw = ship.boardHalfW ?? 6;
        const hl = ship.boardHalfL ?? ship.length * 0.45;
        const onDeck = Math.abs(lx) < hw && Math.abs(lz) < hl;
        if (onDeck) {
          const dd = Math.hypot(dx, dz) * 0.35;
          if (dd < bestD) { bestD = dd; best = ship; }
        }
      }
      return best;
    },
    update(dt, drivenShip, keys) {
      time += dt;
      for (const ship of ships) {
        if (ship === drivenShip) {
          drive(ship, dt, keys);
        } else if (ship.patrol) {
          // slow oval patrol on the open sea
          const p = ship.patrol;
          p.phase += dt * (p.speed / Math.max(p.rx, p.rz));
          const nx = p.cx + Math.cos(p.phase) * p.rx;
          const nz = p.cz + Math.sin(p.phase) * p.rz;
          const wy = waterYAt(nx, nz);
          if (wy != null) {
            ship.group.position.x = nx;
            ship.group.position.z = nz;
            ship.waterY = wy;
            // face along the oval tangent
            ship.group.rotation.y = p.phase + Math.PI / 2;
          }
          ship.group.position.y = ship.waterY + Math.sin(time * 0.7 + p.phase) * 0.08;
          ship.group.rotation.z = Math.sin(time * 0.5) * 0.02;
          ship.group.rotation.x = Math.sin(time * 0.35 + 1) * 0.015;
        } else {
          // idle bob at rest (or slow coast if leftover speed)
          if (Math.abs(ship.speed) > 0.05) {
            ship.speed *= Math.exp(-dt * 0.8);
            const yaw = ship.group.rotation.y;
            ship.group.position.x += Math.sin(yaw) * ship.speed * dt;
            ship.group.position.z += Math.cos(yaw) * ship.speed * dt;
            const wy = waterYAt(ship.group.position.x, ship.group.position.z);
            if (wy != null) ship.waterY = wy;
            else ship.speed = 0;
          }
          ship.group.position.y = ship.waterY + Math.sin(time * 0.9 + ship.group.position.x * 0.01) * 0.07;
          ship.group.rotation.z = Math.sin(time * 0.55 + 1.2) * 0.015;
          ship.group.rotation.x = Math.sin(time * 0.4) * 0.012;
        }
      }
    },
  };
}
