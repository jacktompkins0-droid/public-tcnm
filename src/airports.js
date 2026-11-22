// airports.js — three little country airfields for the TCNM Railway.
// Each airport: asphalt runway with painted markings, parking apron, swaying
// windsock, control tower, open hangar (arched roof, blocker walls only),
// fuel drums, a welcome board, and a chunky high-wing prop plane parked at the
// gate (separate group — flight logic moves it later). Convention: airport and
// plane forward = +Z, oriented by yaw. One merged mesh per object.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { roofGeo, taperBoxGeo } from './shapes.js';
import { roadCarFleet } from './gfx/roadcar.js';
import { attachPlaneLights, addRunwayLights, addTowerBeacon } from './aviationlights.js';
import { buildShed, buildControlTower } from './gfx/shed.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { makeRig, dressRig } from './gfx/human.js';
import { buildLightPlane } from './gfx/lightplane.js';
import { buildControllers } from './controllers.js';
import { addNightWindow } from './nightlife.js';

// --- shared palette & helpers ------------------------------------------------
const ASPHALT = 0x33343a;
const CONCRETE = 0x8e9095;
const WHITE = 0xe8e8e2;
const YELLOW = 0xd9b13b;
const STEEL = 0x6f7076;
const DARK = 0x2c2c30;
const CREAM = 0xf0e6c8;
const GLASS = 0x9fd8f0;
const WOOD = 0x5b4632;
const SILVER = 0xd2d4d8;
const CHROME = 0xc9ced4;
const ORANGE = 0xf07818;
const HANGAR_RED = 0xb04a32;
const DRUM_RED = 0xc23b22;
const WHEEL = 0x1a1a1d;

// bright livery per airport, cycled in order
const LIVERIES = [0xd93b2f, 0x1f78d1, 0xf2b211];
const LIVERY_NAMES = ['Red Prop Plane', 'Blue Prop Plane', 'Yellow Prop Plane'];

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);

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
    { geo: C(0.32, 0.12, 8), color: DARK, rx: Math.PI / 2, z: 0.06 },                          // mouth ring
    { geo: new THREE.CylinderGeometry(0.22, 0.3, 0.6, 8), color: ORANGE, rx: Math.PI / 2, z: 0.36 },
    { geo: new THREE.CylinderGeometry(0.145, 0.22, 0.55, 8), color: 0xf2efe6, rx: Math.PI / 2, z: 0.935 },
    { geo: new THREE.CylinderGeometry(0.06, 0.145, 0.55, 8), color: ORANGE, rx: Math.PI / 2, z: 1.485 },
  ]);
  return _sockGeo;
}

// 'WELCOME TO <NAME>' painted board (canvas texture, like towns.js signs)
function boardMesh(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1f4d7a';
  ctx.fillRect(0, 0, 640, 160);
  ctx.strokeStyle = '#f0e6c8'; ctx.lineWidth = 7;
  ctx.strokeRect(7, 7, 626, 146);
  ctx.fillStyle = '#f0e6c8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('WELCOME TO', 320, 48);
  const nm = name.toUpperCase();
  ctx.font = `bold ${nm.length > 15 ? 46 : 54}px Georgia, serif`;
  ctx.fillText(nm, 320, 108);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: 0x1f4d7a });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(B(6.4, 1.6, 0.16), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

// --- the planes ----------------------------------------------------------------
// Every aeroplane here comes from the shared light-aircraft builder (gfx/lightplane.js), at real size:
// +Z = nose, origin on the ground under the wheels. Each returns { group, prop, props } (the propellers turn).
const LP = (type, color, accent, extra) => buildLightPlane({ type, color, accent, ...extra });
// the four-seat high-wing single in a livery colour with a cream stripe
function buildPlane(livery) { return LP('high', livery, CREAM); }

// --- the private jets ----------------------------------------------------------
// tail-logo textures, one shared material per brand
const _brandMats = {};
function brandTailMat(brand) {
  if (_brandMats[brand]) return _brandMats[brand];
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = brand === 'netjets' ? '#3d5a80' : '#27345c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(brand === 'netjets' ? 'NetJets' : 'NICHOLAS', 128, brand === 'netjets' ? 64 : 48);
  if (brand !== 'netjets') ctx.fillText('AIR', 128, 88);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _brandMats[brand] = new THREE.MeshLambertMaterial({ map: tex });
  return _brandMats[brand];
}

// light business jets: low swept wing, T-tail, two engines on the rear fuselage
function buildBizJet(brand) {
  const JACK = brand === 'jack';                               // Jack's jet: red, a white band, a light blue line
  const built = JACK ? LP('jet', 0xd3101c, 0xf6f6f2, { windowBand: 0x7fd0f5, belly: 0xf6f6f2 }) : LP('jet', 0xf6f7f9, brand === 'netjets' ? 0x3d5a80 : 0x27345c, { belly: 0xd9dde2 });
  const f = built.group.userData.finLogo;
  if (!JACK && f) for (const s of [-1, 1]) {                  // the brand on both sides of the fin
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.h), brandTailMat(brand));
    logo.position.set(s * 0.085, f.y, f.z);
    logo.rotation.y = s * Math.PI / 2;
    built.group.add(logo);
  }
  return built;
}
// a private jet in a body colour and an accent (belly, wing, engine pods), with its window band
function buildColorJet(body, accent, windowBand = 0x14161a) { return LP('jet', body, accent, { windowBand }); }
function buildRedJet() { return buildColorJet(0xc8161c, 0xf4f4f1, 0x14161a); }
function buildGreenJet() { return LP('jet', 0x1e9a4a, 0xf4f4f1, { bolt: 0xf2c41a }); }          // the Lightning Jet: a yellow bolt down each side
function buildGoldJet() { return buildColorJet(0xd4a82a, 0xc9ccd2, 0x2a2008); }
function buildBlueJet() { return buildColorJet(0x1f78d1, 0xd8e8f8, 0x0e1a2e); }
function buildPurpleJet() { return buildColorJet(0x7b2cbf, 0xe8d8f8, 0x1a0e2e); }
function buildOrangeJet() { return buildColorJet(0xf07818, 0xffe0c0, 0x2e1808); }
function buildPinkJet() { return buildColorJet(0xff6fb5, 0xffe0f0, 0x2e1020); }
function buildTealJet() { return buildColorJet(0x20b2aa, 0xd0f4f0, 0x0a2422); }
function buildWhiteJet() { return buildColorJet(0xf4f6f9, 0x2a6fbf, 0x14161a); }
function buildBlackJet() { return buildColorJet(0x2a2a30, 0xc0c4cc, 0x0a0a0e); }
function buildCamoJet() { return buildColorJet(0x5a6b3a, 0x8a9a5a, 0x1a2010); }
function buildNeonRacer() { return buildColorJet(0x12e0c8, 0xff2bd6, 0x0a1820); }
function buildFrostFlyer() { return buildColorJet(0xb8e4f8, 0xffffff, 0x1a3040); }
function buildRainbowJet() { return LP('jet', 0xf4f6f9, 0xf4f6f9, { rainbow: true }); }
function buildSilverArrow() { return buildColorJet(0xc8ccd2, 0xe8eaee, 0x1a1a20); }
function buildEmeraldCruiser() { return buildColorJet(0x1e8c4a, 0xa8f0c8, 0x0a2014); }
// the needle-nosed delta, and the tailless flying wing
function buildConcorde() { return LP('delta', 0xf4f4f1, 0x1f4d9a); }
function buildStealthWing() { return LP('wing', 0x1c1d21, 0x2a2c31); }
// biplanes
function buildStuntBiplane() { return LP('biplane', 0xc8161c, 0xf4f4f1, { tips: 0xf4f4f1, wingColor: 0xc8161c }); }
function buildHoneybee() { return LP('biplane', 0xf2c41a, 0x17181b, { tips: 0x17181b, wingColor: 0xf2c41a, checker: true }); }
// twin turboprops
function buildTurboProp() { return LP('twin', 0xf4f4f1, 0x2a6fbf, { tips: 0x2a6fbf }); }
function buildNightCourier() { return LP('twin', 0x4a2a8a, 0xc9b8f0, { wingColor: 0x3a2270, nacelle: 0x3a2270, tips: 0xc9b8f0 }); }
// big single-turboprop utility planes
function buildCargoHauler() { return LP('utility', 0x6e7a86, 0xf2c41a, { wingColor: 0x8d98a3 }); }
function buildChocolateCourier() { return LP('utility', 0x5a3a22, 0xf2d2a2, { wingColor: 0x6b4a2e, belly: 0x3a2414 }); }
function buildFireBomber() { return LP('utility', 0xc8161c, 0xf4f4f1, { tank: 0xe9e9e4, wingColor: 0xc8161c, tips: 0xf4f4f1 }); }
// a low-wing ag plane on a tailwheel with spray bars
function buildCropDuster() { return LP('low', 0xf2c41a, 0x17181b, { tailwheel: true, booms: true, wingColor: 0xf2c41a, tips: 0x17181b }); }
function buildSunsetStunt() { return LP('low', 0xf07818, 0xfff0d8, { tips: 0xf07818 }); }
// floatplanes
function buildSeaplane() { return LP('high', 0x1f78d1, 0xf4f4f1, { floats: true }); }
function buildRedSeaplane() { return LP('high', 0xc8161c, 0xf4f4f1, { floats: true, floatColor: 0xf4f4f1 }); }
// four-seat high-wing singles in their own paint
function buildAirTaxi() { return LP('high', 0xf4f4f1, 0xf2c41a, { tips: 0xf2c41a }); }
function buildSkyRanger() { return LP('high', 0x1f55c8, 0xf07818, { bar: true, tips: 0xf07818 }); }          // search and rescue: a light bar, orange stripes
function buildMailRunner() { return LP('high', 0xf4f4f1, 0xc8161c, { band2: 0x1f55c8, tips: 0x1f55c8 }); }
function buildSafariScout() { return LP('high', 0xb9a26b, 0x5a4a2a, { wingColor: 0xc9b47c, tips: 0x5a4a2a }); }
function buildSkyAmbulance() { return LP('high', 0xf4f4f1, 0xc8161c, { cross: true, tips: 0xc8161c }); }
function buildLimeHopper() { return LP('high', 0x8ad12a, 0xf4f4f1, { tips: 0x8ad12a }); }
function buildSkyTaxi() { return LP('high', 0xf2c41a, 0x17181b, { checker: true, tips: 0x17181b }); }

// the planes you can buy at the Store (or unlock via special events), keyed by id
const BUYABLE_PLANES = {
  goldjet: { make: buildGoldJet, name: 'Gold Star Jet', cruise: 75 },
  bluejet: { make: buildBlueJet, name: 'Blue Sky Jet', cruise: 72 },
  // event rewards (not in the coin store — unlocked by finishing seasonal events)
  starjet: { make: () => buildColorJet(0xd4dbe6, 0x3de0ff, 0x0a1a28), name: 'Star Jet', cruise: 80 },
  sunjet: { make: () => buildColorJet(0xf2b211, 0xfff0c0, 0x2a2008), name: 'Sun Jet', cruise: 72 },
  patriot: { make: () => buildColorJet(0xb22234, 0xf4f4f6, 0x3c3b6e), name: 'Patriot Jet', cruise: 74 },
  midnightjet: { make: () => buildColorJet(0x14182a, 0xf2c12e, 0x0a0c14), name: 'Midnight Jet', cruise: 78 },
  heartjet: { make: () => buildColorJet(0xff6fb5, 0xfff0f6, 0x4a1830), name: 'Heart Jet', cruise: 70 },
  rodeojet: { make: () => buildColorJet(0x8a4a28, 0xf2c12e, 0x2a1a10), name: 'Rodeo Jet', cruise: 68 },
  fiestajet: { make: () => buildColorJet(0xe23b6a, 0xf2c12e, 0x1a2040), name: 'Fiesta Jet', cruise: 72 },
  bonnetjet: { make: () => buildColorJet(0x4a3a8a, 0xc9b8f0, 0x1a1430), name: 'Bonnet Jet', cruise: 70 },
  honorjet: { make: () => buildColorJet(0x3c3b6e, 0xf4f4f6, 0xb22234), name: 'Honor Jet', cruise: 74 },
  fairjet: { make: () => buildColorJet(0xc8102e, 0xf2c12e, 0x1d3f8f), name: 'Big Tex Jet', cruise: 70 },
  racejet: { make: () => buildColorJet(0xdc0000, 0xf4f4f6, 0x141414), name: 'Race Jet', cruise: 92 },
  feastjet: { make: () => buildColorJet(0xc4682a, 0xf2d2a2, 0x4a2810), name: 'Feast Jet', cruise: 68 },
  hollyjet: { make: () => buildColorJet(0xb22234, 0x1f6b3a, 0xf4f4f6), name: 'Holly Jet', cruise: 72 },
};

// full catalog used by the Air Depot reserve wing + ambient traffic rotation
// (all free / public — park at the hangar and fly any of them)
const PLANE_CATALOG = [
  { make: buildConcorde, name: 'Concorde', cruise: 105 },
  { make: buildStealthWing, name: 'Stealth Wing', cruise: 85 },
  { make: buildGreenJet, name: 'Lightning Jet', cruise: 78 },
  { make: buildRedJet, name: 'Red Private Jet', cruise: 70 },
  { make: buildBlueJet, name: 'Blue Sky Jet', cruise: 72 },
  { make: buildStuntBiplane, name: 'Stunt Biplane', cruise: 36 },
  { make: buildPurpleJet, name: 'Purple Jet', cruise: 70 },
  { make: buildOrangeJet, name: 'Sunset Jet', cruise: 68 },
  { make: buildPinkJet, name: 'Pink Jet', cruise: 68 },
  { make: buildTealJet, name: 'Teal Jet', cruise: 70 },
  { make: buildWhiteJet, name: 'Cloud Jet', cruise: 72 },
  { make: buildBlackJet, name: 'Night Jet', cruise: 74 },
  { make: buildCamoJet, name: 'Camo Jet', cruise: 66 },
  { make: buildTurboProp, name: 'Twin Turboprop', cruise: 52 },
  { make: buildCargoHauler, name: 'Cargo Hauler', cruise: 48 },
  { make: buildCropDuster, name: 'Crop Duster', cruise: 34 },
  { make: buildSeaplane, name: 'Blue Seaplane', cruise: 40 },
  { make: buildAirTaxi, name: 'Air Taxi', cruise: 42 },
  { make: buildGoldJet, name: 'Gold Star Jet', cruise: 75 },
  { make: () => buildBizJet('netjets'), name: 'NetJets Jet', cruise: 68 },
  { make: () => buildBizJet('nicholas'), name: 'Nicholas Air Jet', cruise: 68 },
  { make: () => buildPlane(LIVERIES[0]), name: LIVERY_NAMES[0], cruise: 45 },
  { make: () => buildPlane(LIVERIES[1]), name: LIVERY_NAMES[1], cruise: 45 },
  { make: () => buildPlane(LIVERIES[2]), name: LIVERY_NAMES[2], cruise: 45 },
  // new public fleet
  { make: buildSkyRanger, name: 'Sky Ranger', cruise: 46 },
  { make: buildFireBomber, name: 'Fire Bomber', cruise: 44 },
  { make: buildMailRunner, name: 'Mail Runner', cruise: 43 },
  { make: buildSafariScout, name: 'Safari Scout', cruise: 42 },
  { make: buildNeonRacer, name: 'Neon Racer', cruise: 82 },
  { make: buildHoneybee, name: 'Honeybee Biplane', cruise: 34 },
  { make: buildSkyAmbulance, name: 'Sky Ambulance', cruise: 45 },
  { make: buildRedSeaplane, name: 'Red Seaplane', cruise: 40 },
  { make: buildLimeHopper, name: 'Lime Hopper', cruise: 41 },
  { make: buildFrostFlyer, name: 'Frost Flyer', cruise: 72 },
  { make: buildRainbowJet, name: 'Rainbow Jet', cruise: 74 },
  { make: buildChocolateCourier, name: 'Chocolate Courier', cruise: 47 },
  { make: buildSilverArrow, name: 'Silver Arrow Jet', cruise: 76 },
  { make: buildEmeraldCruiser, name: 'Emerald Cruiser', cruise: 70 },
  { make: buildSkyTaxi, name: 'Sky Taxi', cruise: 40 },
  { make: buildNightCourier, name: 'Night Courier', cruise: 54 },
  { make: buildSunsetStunt, name: 'Sunset Stunt', cruise: 38 },
];

// every plane the game can make, for the model lab (dev/lab.html?m=lp&all=1)
export function labPlanes() { return [{ make: () => buildBizJet('netjets'), name: 'NetJets Jet' }, { make: () => buildBizJet('nicholas'), name: 'Nicholas Air Jet' }, { make: () => buildBizJet('jack'), name: "Jack's Jet" }, ...PLANE_CATALOG, ...Object.values(BUYABLE_PLANES)]; }

// --- airport ground layout (all local coords, +Z along the runway) -------------
// S = 3: every field is ~3× the original strip so there's room for a real
// terminal, LEGO store, vending, arcade, and a bigger apron & hangar.
const S = 6; // doubled for larger airports

function airportParts() {
  const parts = [];
  // runway slab (~270 × 42)
  parts.push({ geo: B(14 * S, 0.5, 90 * S), color: ASPHALT, y: 0 });
  parts.push({ geo: B(0.35 * S, 0.06, 86 * S), color: WHITE, x: 6.5 * S, y: 0.27 });
  parts.push({ geo: B(0.35 * S, 0.06, 86 * S), color: WHITE, x: -6.5 * S, y: 0.27 });
  for (let k = 0; k < 27; k++) {
    parts.push({ geo: B(0.55 * S, 0.06, 3.4 * S), color: WHITE, y: 0.27, z: -108 + k * 8 });
  }
  for (const ze of [-41.5 * S, 41.5 * S]) {
    for (const sx of [-5.1, -1.7, 1.7, 5.1]) {
      parts.push({ geo: B(1.2 * S, 0.06, 4.2 * S), color: WHITE, x: sx * S, y: 0.27, z: ze });
    }
  }
  // taxiway + big parking apron
  parts.push({ geo: B(5 * S, 0.5, 10 * S), color: CONCRETE, x: 9 * S, y: 0 });
  parts.push({ geo: B(22 * S, 0.5, 28 * S), color: CONCRETE, x: 24 * S, y: 0 });
  parts.push({ geo: B(14 * S, 0.06, 0.45 * S), color: YELLOW, x: 16 * S, y: 0.27 });
  parts.push({ geo: B(0.45 * S, 0.06, 8 * S), color: YELLOW, x: 24 * S, y: 0.28 });
  // windsock pole
  parts.push({ geo: B(0.9 * S, 0.5, 0.9 * S), color: CONCRETE, x: -11 * S, y: 0.25, z: 30 * S });
  parts.push({ geo: C(0.12, 8.5, 8), color: SILVER, x: -11 * S, y: 4.5, z: 30 * S });
  // (the control tower and the hangar are built in buildAirports from gfx/shed.js)
  parts.push({ geo: B(2.0, 2.0, 2.0), color: 0x8a6543, x: 42 * S + 4, y: 1.3, z: 6 });
  parts.push({ geo: B(1.4, 1.4, 1.4), color: 0xa07b50, x: 42 * S + 2, y: 1.0, z: 7 });
  // fuel drums
  parts.push({ geo: C(0.7, 1.6, 10), color: DRUM_RED, x: 32 * S, y: 0.8, z: -16 * S });
  parts.push({ geo: C(0.7, 1.6, 10), color: SILVER, x: 33.5 * S, y: 0.8, z: -16.5 * S });
  parts.push({ geo: C(0.7, 1.6, 10), color: DRUM_RED, x: 32.8 * S, y: 0.8, z: -17.5 * S });
  parts.push({ geo: C(0.65, 1.7, 10), color: DRUM_RED, x: 34.5 * S, y: 0.65, z: -15.8 * S, rz: Math.PI / 2 });
  // welcome board posts
  parts.push({ geo: B(0.25, 3.4, 0.25), color: WOOD, x: 22 * S, y: 1.7, z: -26 * S - 1.6 });
  parts.push({ geo: B(0.25, 3.4, 0.25), color: WOOD, x: 22 * S, y: 1.7, z: -26 * S + 1.6 });
  return parts;
}

// walk-in terminal next to the apron: LEGO store, vending, arcade, café
// returns amenity spots in WORLD coords for main.js to wire Press-E actions
function buildAirportTerminal(scene, ap, gy, yaw) {
  // terminal sits on the +X apron side, south of the gate
  const TX = 30 * S, TZ = 22 * S; // local center of the terminal pad
  const parts = [];
  // foundation + floor
  parts.push({ geo: B(28, 0.45, 20), color: 0x8e9095, x: TX, y: 0.1, z: TZ });
  parts.push({ geo: B(26, 0.2, 18), color: 0xc9cdd4, x: TX, y: 0.35, z: TZ });
  // exterior walls (door gap on the apron-facing -Z side)
  parts.push({ geo: B(26, 5.2, 0.45), color: 0xdfe3ea, x: TX, y: 2.9, z: TZ + 9 });   // back
  parts.push({ geo: B(0.45, 5.2, 18), color: 0xdfe3ea, x: TX - 13, y: 2.9, z: TZ }); // left
  parts.push({ geo: B(0.45, 5.2, 18), color: 0xdfe3ea, x: TX + 13, y: 2.9, z: TZ }); // right
  parts.push({ geo: B(9, 5.0, 0.4), color: GLASS, x: TX - 7.5, y: 2.8, z: TZ - 9 });
  parts.push({ geo: B(9, 5.0, 0.4), color: GLASS, x: TX + 7.5, y: 2.8, z: TZ - 9 });
  // roof + skylight strip
  parts.push({ geo: B(28, 0.5, 21), color: 0x5a5e66, x: TX, y: 5.7, z: TZ });
  parts.push({ geo: B(10, 0.2, 6), color: GLASS, x: TX, y: 5.95, z: TZ });
  // ---- LEGO store bay (left, red/yellow bricks) ----
  parts.push({ geo: B(8.5, 3.6, 7.5), color: 0xc8102e, x: TX - 7.5, y: 2.2, z: TZ + 2 });
  parts.push({ geo: B(8.7, 0.35, 7.7), color: 0xf2c12e, x: TX - 7.5, y: 4.1, z: TZ + 2 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    parts.push({
      geo: C(0.28, 0.18, 8), color: 0xf2c12e,
      x: TX - 10 + i * 1.6, y: 4.35, z: TZ - 0.5 + j * 1.6,
    });
  }
  // high-quality LEGO display shelves with up to 15 items
  const brickCols = [0xc8102e, 0x0055bf, 0x00852b, 0xf2c12e, 0xf37021, 0x9b59b6, 0x1abc9c, 0xe67e22, 0x3498db, 0x2ecc71, 0xe74c3c, 0xf1c40f, 0x8e44ad, 0x16a085, 0xd35400];
  // shelf supports
  for (const sx of [-1, 1]) parts.push({ geo: B(0.12, 2.2, 0.12), color: 0x3a3a40, x: TX - 10.5 + sx * 3.2, y: 1.5, z: TZ + 4.0 });
  for (let row = 0; row < 3; row++) parts.push({ geo: B(6.8, 0.08, 0.9), color: 0x5a5a62, x: TX - 10.5, y: 0.55 + row * 0.7, z: TZ + 4.0 });
  for (let i = 0; i < 15; i++) {
    const col = brickCols[i];
    const row = Math.floor(i / 5);
    const colIdx = i % 5;
    const y = 0.75 + row * 0.7;
    // product box with slight variation
    parts.push({ geo: B(0.75, 0.42, 0.7), color: col, x: TX - 12.2 + colIdx * 1.25, y, z: TZ + 4.0 });
    // small stud detail on top of some
    if (i % 3 === 0) parts.push({ geo: C(0.18, 0.08, 6), color: 0xf2c12e, x: TX - 12.2 + colIdx * 1.25, y: y + 0.28, z: TZ + 4.0 });
  }
  // glass front for the display case
  parts.push({ geo: B(7.0, 2.1, 0.06), color: 0x9fd8f0, x: TX - 10.5, y: 1.6, z: TZ + 3.4 });
  // counter + clerk
  parts.push({ geo: B(3.2, 1.1, 1.2), color: 0xf2c12e, x: TX - 7.5, y: 0.9, z: TZ - 0.5 });
  parts.push(
    { geo: B(0.32, 0.8, 0.34), color: 0x2c3550, x: TX - 7.5, y: 0.7, z: TZ + 0.6 },
    { geo: B(0.74, 0.9, 0.44), color: 0xc8102e, x: TX - 7.5, y: 1.55, z: TZ + 0.6 },
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: TX - 7.5, y: 2.22, z: TZ + 0.6 },
  );
  // ---- vending machine bank (center) ----
  const vendCols = [0xc0392b, 0x2e6da4, 0x27ae60, 0x8e44ad];
  for (let i = 0; i < 4; i++) {
    const vx = TX + 1.5 + i * 1.7;
    parts.push({ geo: B(1.4, 2.4, 0.9), color: vendCols[i], x: vx, y: 1.5, z: TZ + 6.5 });
    parts.push({ geo: B(1.1, 1.4, 0.1), color: 0x9fd8f0, x: vx, y: 1.7, z: TZ + 6.05 });
    parts.push({ geo: B(0.5, 0.35, 0.15), color: DARK, x: vx, y: 0.7, z: TZ + 6.05 });
  }
  // ---- high-quality car vending machine ----
  parts.push({ geo: B(2.4, 3.0, 1.3), color: 0x1a3a5c, x: TX + 10, y: 1.7, z: TZ + 6.8 }); // body
  parts.push({ geo: B(2.5, 0.15, 1.4), color: 0x2a4a6c, x: TX + 10, y: 3.2, z: TZ + 6.8 }); // top trim
  parts.push({ geo: B(2.0, 1.8, 0.08), color: 0x7fd4ff, x: TX + 10, y: 2.0, z: TZ + 6.15 }); // glass front
  parts.push({ geo: B(1.8, 0.06, 0.06), color: CHROME, x: TX + 10, y: 1.15, z: TZ + 6.15 }); // window frame bottom
  parts.push({ geo: B(0.9, 0.5, 0.12), color: 0x2a2a30, x: TX + 10, y: 0.55, z: TZ + 6.15 }); // payment panel
  parts.push({ geo: B(0.25, 0.12, 0.05), color: 0x3ddc84, x: TX + 9.7, y: 0.7, z: TZ + 6.1 }); // green button
  parts.push({ geo: B(0.25, 0.12, 0.05), color: 0xd93b2f, x: TX + 10.3, y: 0.7, z: TZ + 6.1 }); // red button
  // detailed mini car on turntable inside
  parts.push({ geo: C(0.6, 0.08, 16), color: 0x3a3a40, x: TX + 10, y: 1.45, z: TZ + 6.9 }); // turntable
  parts.push({ geo: B(1.1, 0.35, 0.55), color: 0xd93b2f, x: TX + 10, y: 1.75, z: TZ + 6.9 }); // body
  parts.push({ geo: B(0.5, 0.28, 0.5), color: 0x2a2a30, x: TX + 10, y: 1.95, z: TZ + 6.75 }); // cabin
  for (const wx of [-0.45, 0.45]) for (const wz of [-0.22, 0.22])
    parts.push({ geo: C(0.18, 0.08, 8), color: 0x1a1a1d, x: TX + 10 + wx, y: 1.52, z: TZ + 6.9 + wz, rz: Math.PI/2 });
  parts.push({ geo: B(0.15, 0.08, 0.08), color: 0xffdd00, x: TX + 9.55, y: 1.8, z: TZ + 6.65 }); // headlight

  // ---- high-quality LEGO vending machine ----
  parts.push({ geo: B(2.0, 2.8, 1.15), color: 0xc8102e, x: TX - 2, y: 1.6, z: TZ + 6.8 });
  parts.push({ geo: B(2.1, 0.12, 1.25), color: 0xf2c12e, x: TX - 2, y: 3.0, z: TZ + 6.8 }); // yellow top
  parts.push({ geo: B(1.6, 1.5, 0.07), color: 0xf2c12e, x: TX - 2, y: 1.9, z: TZ + 6.25 }); // yellow glass frame
  parts.push({ geo: B(1.4, 1.3, 0.05), color: 0x7fd4ff, x: TX - 2, y: 1.9, z: TZ + 6.2 }); // glass
  parts.push({ geo: B(0.7, 0.4, 0.1), color: 0x2a2a30, x: TX - 2, y: 0.5, z: TZ + 6.2 }); // slot panel
  // spiral racks with bricks inside
  for (let s = 0; s < 3; s++) {
    parts.push({ geo: C(0.08, 1.2, 8), color: 0x5a5a62, x: TX - 2.5 + s * 0.5, y: 1.7, z: TZ + 6.85, rx: Math.PI/2 });
    for (let b = 0; b < 3; b++) parts.push({ geo: B(0.28, 0.2, 0.28), color: [0xf2c12e, 0x0055bf, 0x00852b][(s+b)%3], x: TX - 2.5 + s * 0.5, y: 1.3 + b * 0.35, z: TZ + 6.9 });
  }
  parts.push({ geo: B(0.2, 0.1, 0.04), color: 0x3ddc84, x: TX - 1.6, y: 0.6, z: TZ + 6.15 }); // dispense light

  // ---- mini F1 RC shop ----
  parts.push({ geo: B(7, 2.4, 5), color: 0x1a1a22, x: TX - 2, y: 1.3, z: TZ - 7.5 });
  parts.push({ geo: B(5.5, 0.05, 3.5), color: 0x2a2a30, x: TX - 2, y: 0.12, z: TZ - 7.5 });
  parts.push({ geo: B(4.5, 0.03, 0.12), color: 0xf2c12e, x: TX - 2, y: 0.16, z: TZ - 6.2 });
  parts.push({ geo: B(4.5, 0.03, 0.12), color: 0xf2c12e, x: TX - 2, y: 0.16, z: TZ - 8.8 });
  // mini F1 cars
  parts.push({ geo: B(0.7, 0.15, 0.3), color: 0xb8121c, x: TX - 2.5, y: 0.2, z: TZ - 7.5 });
  parts.push({ geo: B(0.5, 0.05, 0.4), color: 0x1a1a1d, x: TX - 2.5, y: 0.28, z: TZ - 7.5 });
  parts.push({ geo: B(0.7, 0.15, 0.3), color: 0x1f78d1, x: TX - 1.2, y: 0.2, z: TZ - 7.5 });
  parts.push({ geo: B(0.5, 0.05, 0.4), color: 0x1a1a1d, x: TX - 1.2, y: 0.28, z: TZ - 7.5 });

  // ---- arcade cabinets ----
  const arcCols = [0xd93b2f, 0x1f78d1, 0xf2b211, 0x8a4bd6];
  for (let i = 0; i < 4; i++) {
    const ax = TX + 1 + i * 1.8;
    parts.push({ geo: B(1.3, 2.2, 1.1), color: arcCols[i], x: ax, y: 1.4, z: TZ - 4.5 });
    parts.push({ geo: B(1.15, 0.7, 0.25), color: DARK, x: ax, y: 1.85, z: TZ - 3.9, rx: -0.45 });
    parts.push({ geo: B(1.0, 0.55, 0.08), color: 0x59f0ff, x: ax, y: 1.9, z: TZ - 3.75, rx: -0.45 });
  }
  // ---- café / snack bar (right) ----
  parts.push({ geo: B(7, 1.15, 2.2), color: 0x6b4a2e, x: TX + 8.5, y: 0.95, z: TZ + 1 });
  parts.push({ geo: B(7.2, 0.14, 2.4), color: 0xc9a26b, x: TX + 8.5, y: 1.55, z: TZ + 1 });
  parts.push({ geo: C(0.35, 0.9, 10), color: 0x3a2a1a, x: TX + 10.5, y: 2.1, z: TZ + 1 }); // coffee urn
  parts.push(
    { geo: B(0.32, 0.8, 0.34), color: 0x2c3550, x: TX + 8.5, y: 0.7, z: TZ + 2.2 },
    { geo: B(0.74, 0.9, 0.44), color: 0xffffff, x: TX + 8.5, y: 1.55, z: TZ + 2.2 },
    { geo: B(0.9, 0.45, 0.5), color: 0x2a4d7a, x: TX + 8.5, y: 1.55, z: TZ + 2.2 }, // apron
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: TX + 8.5, y: 2.22, z: TZ + 2.2 },
  );
  // sleep pods
  for (let i = 0; i < 2; i++) {
    parts.push({ geo: B(2.0, 1.5, 1.3), color: 0x2a3a5a, x: TX + 4 + i * 3, y: 0.9, z: TZ - 7 });
    parts.push({ geo: B(1.6, 0.08, 1.0), color: 0x9fd8f0, x: TX + 4 + i * 3, y: 1.55, z: TZ - 7 });
    parts.push({ geo: B(0.25, 0.3, 0.25), color: 0x3ddc84, x: TX + 3.3 + i * 3, y: 0.4, z: TZ - 7 });
  }

  // seating
  for (const [sx, sz] of [[TX + 6, TZ - 3], [TX + 9, TZ - 3], [TX + 6, TZ - 5.5], [TX + 9, TZ - 5.5]]) {
    parts.push({ geo: B(1.2, 0.45, 1.2), color: 0x3a5a7a, x: sx, y: 0.65, z: sz });
    parts.push({ geo: B(1.2, 0.7, 0.25), color: 0x2a4a6a, x: sx, y: 1.0, z: sz - 0.5 });
  }
  // baggage cart
  parts.push({ geo: B(1.6, 0.9, 2.4), color: 0x55585f, x: TX - 1, y: 0.7, z: TZ - 6.5 });
  for (const wz of [TZ - 7.3, TZ - 5.7]) for (const wx of [TX - 1.6, TX - 0.4])
    parts.push({ geo: C(0.28, 0.22, 8), color: WHEEL, x: wx, y: 0.28, z: wz, rz: Math.PI / 2 });

  const mesh = staticMesh(parts);
  mesh.position.set(ap.x, gy, ap.z);
  mesh.rotation.y = yaw;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);

  // walkable terminal floor + wall blockers (door gap on front)
  const [fx, fz] = lw(ap.x, ap.z, yaw, TX, TZ);
  addWalkable(fx, fz, yaw, 13, 9, gy + 0.45);
  const wall = (lx, lz, hw, hl, top = gy + 5.4) => {
    const [wx, wz] = lw(ap.x, ap.z, yaw, lx, lz);
    addBlocker(wx, wz, yaw, hw, hl, top);
  };
  wall(TX, TZ + 9, 13, 0.3);
  wall(TX - 13, TZ, 0.3, 9);
  wall(TX + 13, TZ, 0.3, 9);
  wall(TX - 7.5, TZ - 9, 4.5, 0.25);
  wall(TX + 7.5, TZ - 9, 4.5, 0.25);
  wall(TX - 7.5, TZ + 2, 4.3, 3.8, gy + 4.2); // LEGO shop mass

  // LEGO store sign
  {
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f2c12e'; ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, 496, 112);
    ctx.fillStyle = '#c8102e';
    ctx.font = 'bold 64px Arial Black, Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LEGO STORE', 256, 68);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      B(6.5, 1.5, 0.15),
      [
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ color: 0xd4a010 }),
        new THREE.MeshLambertMaterial({ map: tex }),
        new THREE.MeshLambertMaterial({ map: tex }),
      ],
    );
    const [sx, sz] = lw(ap.x, ap.z, yaw, TX - 7.5, TZ - 1.8);
    sign.position.set(sx, gy + 4.6, sz);
    sign.rotation.y = yaw;
    scene.add(sign);
  }

  // amenity interaction points (world coords)
  const spot = (lx, lz, kind, label) => {
    const [x, z] = lw(ap.x, ap.z, yaw, lx, lz);
    return { x, z, r: 4.5, kind, label, airport: ap.name };
  };
  return [
    spot(TX - 7.5, TZ - 1.5, 'lego', '🧱 Press E — LEGO Store!'),
    spot(TX + 3, TZ + 5.5, 'vending', '🥤 Press E — vending machine'),
    spot(TX + 10, TZ + 6.2, 'carvend', '🚗 Press E — car vending machine'),
    spot(TX - 2, TZ + 6.2, 'legovend', '🧱 Press E — LEGO vending machine'),
    spot(TX + 3, TZ - 4.5, 'arcade', '🕹 Press E — play the airport arcade'),
    spot(TX - 2, TZ - 7.5, 'minif1', '🏎️ Press E — race mini F1 RC cars'),
    spot(TX + 8.5, TZ + 0.2, 'cafe', '☕ Press E — airport café'),
    spot(TX + 4, TZ - 7, 'sleeppod', '🛌 Press E — enter sleep pod'),
    spot(TX + 7, TZ - 7, 'sleeppod', '🛌 Press E — enter sleep pod'),
  ];
}

// --- Aspen's posh FBO: a walk-in timber-and-glass mountain lodge ----------------
// Built beside the apron (local +Z runway convention). A stone fireplace lounge,
// a concierge desk, big glass front, and two fancy cars parked out front.
function buildAspenFBO(scene, ap, gy) {
  // sits further out on the enlarged apron (local center ~ CX,CZ)
  const yaw = ap.yaw;
  const CX = 55 * S, CZ = 40 * S;
  const LODGE = 0x6b4a2e, BEAM = 0x47331f, ROOF = 0x3d3a34, STONE = 0x8a8079, LEATHER = 0x2f5a3f;
  const parts = [];
  const person = (lx, lz, shirt) => parts.push(
    { geo: B(0.3, 0.8, 0.34), color: 0x2c3550, x: lx, y: 0.7, z: lz },
    { geo: B(0.74, 0.9, 0.44), color: shirt, x: lx, y: 1.55, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx - 0.48, y: 1.5, z: lz },
    { geo: B(0.22, 0.78, 0.28), color: shirt, x: lx + 0.48, y: 1.5, z: lz },
    { geo: B(0.52, 0.52, 0.52), color: 0xf0c49a, x: lx, y: 2.22, z: lz },
  );
  parts.push({ geo: B(22, 0.4, 20), color: STONE, x: CX, y: -0.05, z: CZ });
  parts.push({ geo: B(20, 0.5, 18), color: 0x6e4a2c, x: CX, y: 0.15, z: CZ });
  parts.push({ geo: B(19, 5.5, 0.5), color: LODGE, x: CX, y: 3.0, z: CZ + 8.5 });
  parts.push({ geo: B(0.5, 5.5, 17), color: LODGE, x: CX - 9.5, y: 3.0, z: CZ });
  parts.push({ geo: B(0.5, 5.5, 17), color: LODGE, x: CX + 9.5, y: 3.0, z: CZ });
  parts.push({ geo: B(7.5, 5.0, 0.5), color: GLASS, x: CX - 5, y: 2.8, z: CZ - 8.5 });
  parts.push({ geo: B(7.5, 5.0, 0.5), color: GLASS, x: CX + 5, y: 2.8, z: CZ - 8.5 });
  parts.push({ geo: B(19.5, 0.6, 0.6), color: BEAM, x: CX, y: 5.5, z: CZ - 8.5 });
  for (const [px, pz] of [[CX - 9.5, CZ - 8.5], [CX + 9.5, CZ - 8.5], [CX - 9.5, CZ + 8.5], [CX + 9.5, CZ + 8.5]])
    parts.push({ geo: B(0.6, 5.8, 0.6), color: BEAM, x: px, y: 2.9, z: pz });
  parts.push({ geo: roofGeo(18.5, 3.4, 20, 10), color: ROOF, x: CX, y: 5.8, z: CZ, ry: Math.PI / 2 });
  parts.push({ geo: B(21, 0.4, 2.0), color: ROOF, x: CX, y: 5.7, z: CZ - 9.5 });
  parts.push({ geo: B(2.4, 9, 2.4), color: STONE, x: CX, y: 4.5, z: CZ + 9.5 });
  parts.push({ geo: B(2.8, 2.4, 0.6), color: 0x6a6258, x: CX, y: 1.5, z: CZ + 7.8 });
  parts.push({ geo: B(1.3, 1.0, 0.3), color: 0xff8326, x: CX, y: 0.85, z: CZ + 7.5 });
  parts.push({ geo: B(7, 0.06, 5.5), color: 0x6b2a2a, x: CX + 1, y: 0.42, z: CZ + 2 });
  for (const sx of [CX - 3, CX + 4]) {
    parts.push({ geo: B(2.6, 0.5, 1.2), color: LEATHER, x: sx, y: 0.7, z: CZ + 1 });
    parts.push({ geo: B(2.6, 0.7, 0.25), color: LEATHER, x: sx, y: 1.05, z: CZ + 0.4 });
  }
  parts.push({ geo: B(4.5, 1.1, 1.6), color: LODGE, x: CX - 5, y: 0.7, z: CZ + 5 });
  person(CX - 5, CZ + 6.2, 0x2a4d7a);
  person(CX + 3, CZ - 3, 0x8e44ad);
  person(CX - 2, CZ - 2, 0xb9892b);

  const m = staticMesh(parts);
  m.position.set(ap.x, gy, ap.z);
  m.rotation.y = yaw;
  m.matrixAutoUpdate = false;
  m.updateMatrix();
  scene.add(m);
  // two fancy cars parked out front (gfx/roadcar.js)
  for (const [type, lx, lz, color] of [['super', CX - 8, CZ - 16, 0xb3161c], ['suv', CX + 6, CZ - 16, 0x14181c]]) {
    const f = roadCarFleet(type, [{ x: lx, y: 0, z: lz, yaw: 0, color }]);
    f.position.set(ap.x, gy, ap.z); f.rotation.y = yaw; scene.add(f);
  }

  const [fx, fz] = lw(ap.x, ap.z, yaw, CX, CZ);
  addWalkable(fx, fz, yaw, 10, 9, gy + 0.3);
  const wall = (lx, lz, hw, hl) => { const [wx, wz] = lw(ap.x, ap.z, yaw, lx, lz); addBlocker(wx, wz, yaw, hw, hl, gy + 5.8); };
  wall(CX, CZ + 8.5, 9.5, 0.3);
  wall(CX - 9.5, CZ, 0.3, 8.5); wall(CX + 9.5, CZ, 0.3, 8.5);
  wall(CX - 5, CZ - 8.5, 3.8, 0.3); wall(CX + 5, CZ - 8.5, 3.8, 0.3);
}

// --- public entry ---------------------------------------------------------------
export function buildAirports(scene, airports) {
  const byId = {};
  const fleets = {};  // id -> [plane groups] available at that field
  const socks = [];   // { mesh, base, phase }
  const props = [];   // { mesh, speed }
  const pilots = [];  // { mesh, baseY, phase } — gentle idle bob
  const amenities = []; // Press-E spots: LEGO store, vending, arcade, café

  airports.forEach((ap, i) => {
    const gy = heightAt(ap.x, ap.z);
    const yaw = ap.yaw;

    // one merged static mesh per airfield, oriented by yaw
    const field = staticMesh(airportParts());
    field.position.set(ap.x, gy, ap.z);
    field.rotation.y = yaw;
    field.matrixAutoUpdate = false;
    field.updateMatrix();
    scene.add(field);
    // the runway and apron surfaces: real asphalt and concrete (gfx/city.js) laid on the slabs
    for (const [lx, lz, w, d, kind, tint] of [[0, 0, 14 * S, 90 * S, 'asphalt', 0x55585e], [9 * S, 0, 5 * S, 10 * S, 'paving', 0xa9aaa6], [24 * S, 0, 22 * S, 28 * S, 'paving', 0xa9aaa6]]) {
      const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / 12), Math.ceil(d / 12)); g.rotateX(-Math.PI / 2); g.translate(lx, 0.256, lz);
      const P = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(P.count * 3), c = new THREE.Color(tint);
      for (let k = 0; k < P.count; k++) { uv.setXY(k, P.getX(k) / GROUND_TILE[kind], P.getZ(k) / GROUND_TILE[kind]); col.set([c.r, c.g, c.b], k * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; m.position.set(ap.x, gy, ap.z); m.rotation.y = yaw; scene.add(m);
    }
    // the hangar: a steel-framed shed open toward the apron, doors slid back; the control tower
    {
      const shed = buildShed({ w: 16 * S, d: 18 * S, eave: 7, roof: 'gable', rise: 5, bay: 6, wall: HANGAR_RED, trim: 0xe4e2da, roofColor: 0xc9ced3, plinth: 0.3, open: 'left', seed: 40 + i, windows: { sill: 4.2, h: 1.4 } });
      const [hx, hz] = lw(ap.x, ap.z, yaw, 42 * S, 0);
      shed.group.position.set(hx, gy, hz); shed.group.rotation.y = yaw; scene.add(shed.group);
      for (const l of shed.lights) { const [x, z] = lw(hx, hz, yaw, l.x, l.z); addNightWindow(x, gy + l.y, z, yaw + l.yaw, l.w, l.h, 0xffe2b0); }
      const tower = buildControlTower({ h: 11 });
      const [tx, tz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
      tower.group.position.set(tx, gy + 0.2, tz); tower.group.rotation.y = yaw - Math.PI / 2; scene.add(tower.group);
    }

    // solid ground under the WHOLE field — runway, hangar, terminal, and tower
    if (ap.earth) {
      const R = ap.earth;
      const earth = staticMesh([
        { geo: new THREE.CylinderGeometry(R + 6, R + 18, 2.5, 56), color: 0x6b5336, y: -1.4 },
        { geo: new THREE.CylinderGeometry(R, R, 0.4, 56), color: 0x3c7a38, y: 0.02 },
      ]);
      earth.position.set(ap.x, gy, ap.z);
      scene.add(earth);
    }

    // runway edge + threshold lights, and a rotating beacon on the tower
    addRunwayLights(ap.x, gy, ap.z, yaw, { halfLen: 42 * S, halfWidth: 6.7 * S, spacing: 9 });
    const [tbx, tbz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
    addTowerBeacon(scene, tbx, gy + 16.8, tbz);

    // walk on the pavement (3× fields)
    addWalkable(ap.x, ap.z, yaw, 7 * S, 45 * S, gy + 0.26);               // runway
    const [apx, apz] = lw(ap.x, ap.z, yaw, 24 * S, 0);
    addWalkable(apx, apz, yaw, 11 * S, 14 * S, gy + 0.26);                 // apron
    const [txx, txz] = lw(ap.x, ap.z, yaw, 9 * S, 0);
    addWalkable(txx, txz, yaw, 2.5 * S, 5 * S, gy + 0.26);                 // taxiway
    const [hfx, hfz] = lw(ap.x, ap.z, yaw, 42 * S, 0);
    addWalkable(hfx, hfz, yaw, 8 * S, 9 * S, gy + 0.3);                    // hangar floor

    // solid bits: hangar WALLS only (open doorway), tower legs, drum cluster
    for (const sz of [9 * S, -9 * S]) {
      const [wx, wz] = lw(ap.x, ap.z, yaw, 42 * S, sz);
      addBlocker(wx, wz, yaw, 7.5 * S, 0.4, gy + 7);
    }
    const [bwx, bwz] = lw(ap.x, ap.z, yaw, 42 * S + 8 * S, 0);
    addBlocker(bwx, bwz, yaw, 0.4, 9.5 * S, gy + 7);
    const [twx, twz] = lw(ap.x, ap.z, yaw, 40 * S, -22 * S);
    addBlocker(twx, twz, yaw, 2.2, 2.2, gy + 16);
    { const [ux, uz] = lw(ap.x, ap.z, yaw, 40 * S - 2.6, -22 * S); addBlocker(ux, uz, yaw, 2.2, 2.7, gy + 3.3); }   // the hut at its foot
    const [dmx, dmz] = lw(ap.x, ap.z, yaw, 33 * S, -16.5 * S);
    addBlocker(dmx, dmz, yaw, 2.5, 2.2, gy + 1.8);

    // welcome board on its posts, facing the apron entrance
    const board = boardMesh(ap.name);
    board.scale.set(1.6, 1.6, 1);
    const [sgx, sgz] = lw(ap.x, ap.z, yaw, 22 * S, -26 * S);
    board.position.set(sgx, gy + 3.0, sgz);
    board.rotation.y = yaw - Math.PI / 2;
    scene.add(board);

    // swaying windsock at the pole top
    const sock = new THREE.Mesh(sockGeo(), PART_MAT);
    sock.castShadow = true;
    const [skx, skz] = lw(ap.x, ap.z, yaw, -11 * S, 30 * S);
    sock.position.set(skx, gy + 8.5, skz);
    sock.rotation.order = 'YXZ';
    scene.add(sock);
    socks.push({ mesh: sock, base: yaw + 0.8, phase: i * 2.3 });

    // parking slots: gate, apron pads, hangar line (room for 3 home planes)
    const SLOT_LOCALS = [
      [24 * S, 0], [32 * S, -10 * S], [32 * S, 10 * S],
      [42 * S, 0], [42 * S, 12 * S], [42 * S, -12 * S],
    ];
    if (ap.only) SLOT_LOCALS.unshift(SLOT_LOCALS.splice(3, 1)[0]);   // a field with one plane of its own keeps it in the hangar, not out at the gate
    const slots = SLOT_LOCALS.map(([lx, lz]) => {
      const [sx, sz] = lw(ap.x, ap.z, yaw, lx, lz);
      return { x: sx, z: sz };
    });
    const [gx, gz] = [slots[0].x, slots[0].z];

    // 3 free public planes per little field (gate + apron pads)
    // mix of classic props and catalog specials so airports look busy
    const HOME_SPECS = [
      ap.jet
        ? { make: () => buildBizJet(ap.jet), name: ap.jet === 'jack' ? "Jack's Jet" : ap.jet === 'netjets' ? 'NetJets Jet' : 'Nicholas Air Jet' }
        : { make: () => buildPlane(LIVERIES[i % LIVERIES.length]), name: LIVERY_NAMES[i % LIVERY_NAMES.length] },
      PLANE_CATALOG[(i * 3 + 5) % PLANE_CATALOG.length],
      PLANE_CATALOG[(i * 3 + 12) % PLANE_CATALOG.length],
    ];
    fleets[ap.id] = [];
    HOME_SPECS.forEach((spec, k) => {
      if (k >= slots.length || (ap.only && k > 0)) return;
      const built = spec.make();
      const { group, prop } = built;
      attachPlaneLights(group);
      group.userData.planeName = spec.name;
      group.userData.homeId = ap.id; // idle planes ferry themselves back here
      if (spec.cruise) group.userData.cruise = spec.cruise;
      group.position.set(slots[k].x, gy + 0.25, slots[k].z);
      group.rotation.y = yaw;
      group.rotation.order = 'YXZ';
      scene.add(group);
      fleets[ap.id].push(group);
      if (prop) props.push({ mesh: prop, speed: 5 + (i + k) * 1.1 });
      if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 5 + (i + k) * 1.1 });
    });

    // the pilot: a friendly crew member by the gate who books your flight
    const pilot = new THREE.Group();
    { const rig = makeRig(); dressRig(rig, { shirt: 0xffffff, pants: 0x232a3c, skin: [0xf0c49a, 0xa9744f, 0xe0b184][i % 3], shoes: 0x1a1a1e, hatStyle: 'cap', hatColor: 0x1d3f8f, hair: 0x2a2018 }); pilot.add(rig.root); pilot.traverse((o) => { if (o.isMesh) o.castShadow = true; }); }
    const [cwx, cwz] = lw(ap.x, ap.z, yaw, 20 * S, -8 * S);
    pilot.position.set(cwx, gy + 0.26, cwz);
    pilot.rotation.y = yaw + Math.PI / 2;
    scene.add(pilot);
    pilots.push({ mesh: pilot, baseY: gy + 0.26, phase: i * 1.7 });

    // runway endpoints so flights really use the strip
    const [r0x, r0z] = lw(ap.x, ap.z, yaw, 0, -45 * S);
    const [r1x, r1z] = lw(ap.x, ap.z, yaw, 0, 45 * S);
    byId[ap.id] = {
      x: ap.x, z: ap.z, y: gy, yaw, gate: { x: gx, z: gz },
      runStart: { x: r0x, z: r0z }, runEnd: { x: r1x, z: r1z }, slots,
      crew: { x: cwx, z: cwz },
      start: (([x, z]) => ({ x, z }))(lw(ap.x, ap.z, yaw, 9 * S, 0)),      // where a plane you take stands: on the taxiway, clear of the one at the gate
    };

    // walk-in terminal with LEGO store, vending, arcade & café
    amenities.push(...buildAirportTerminal(scene, ap, gy, yaw));

    if (ap.fbo) buildAspenFBO(scene, ap, gy);   // posh mountain-lodge terminal
  });

  // ===== THE TCNM AIR DEPOT ====================================================
  // one HUGE walk-in hangar near Austin holding the reserve wing — summon a
  // plane from anywhere and it really flies itself to your airport.
  {
    const DX = 2880, DZ = 700;
    const dy = heightAt(DX, DZ);
    const g = [];
    // floor pad, apron out the doors, and the depot's own runway (wider hangar for the big wing)
    g.push({ geo: B(96, 0.5, 48), color: CONCRETE, x: DX, y: dy, z: DZ - 60 });
    g.push({ geo: B(216, 0.5, 112), color: CONCRETE, x: DX, y: dy - 0.02, z: DZ + 13 });     // the flight line: wide enough for forty real-size planes
    g.push({ geo: B(250, 0.5, 16), color: ASPHALT, x: DX, y: dy, z: DZ + 70 });
    g.push({ geo: B(244, 0.06, 0.3), color: WHITE, x: DX, y: dy + 0.27, z: DZ + 63.7 });
    g.push({ geo: B(244, 0.06, 0.3), color: WHITE, x: DX, y: dy + 0.27, z: DZ + 76.3 });
    for (let k = 0; k < 10; k++) {
      g.push({ geo: B(3.4, 0.06, 0.5), color: WHITE, x: DX - 90 + k * 20, y: dy + 0.27, z: DZ + 70 });
    }
    for (const ex of [-116, 116]) {
      for (const sz of [-5.1, -1.7, 1.7, 5.1]) {
        g.push({ geo: B(4.2, 0.06, 1.2), color: WHITE, x: DX + ex, y: dy + 0.27, z: DZ + 70 + sz });
      }
    }
    g.push({ geo: B(0.4, 0.06, 104), color: YELLOW, x: DX, y: dy + 0.28, z: DZ + 10 }); // taxi line
    // the hangar: a steel-framed shed open toward the flight line (gfx/shed.js)
    { const shed = buildShed({ w: 92, d: 40, eave: 10.5, roof: 'gable', rise: 7, bay: 6.5, wall: 0x8d939b, trim: 0xe2b21c, roofColor: 0xa9aeb4, plinth: 0.27, open: 'front', seed: 2880, windows: { sill: 6.5, h: 1.8 } });
      shed.group.position.set(DX, dy, DZ - 60); scene.add(shed.group);
      for (const l of shed.lights) addNightWindow(DX + l.x, dy + l.y, DZ - 60 + l.z, l.yaw, l.w, l.h, 0xffe2b0); }
    // windsock pole by the strip
    g.push({ geo: B(0.9, 0.5, 0.9), color: CONCRETE, x: DX + 55, y: dy + 0.25, z: DZ + 52 });
    g.push({ geo: C(0.09, 6.2, 8), color: SILVER, x: DX + 55, y: dy + 3.4, z: DZ + 52 });
    scene.add(staticMesh(g));
    // the depot strip runs along world X (yaw = +90°), edges at z = DZ+70 ± 6.3
    addRunwayLights(DX, dy, DZ + 70, Math.PI / 2, { halfLen: 120, halfWidth: 6.3, spacing: 9 });
    // you stand on the slabs, not under them: hangar floor, flight line, runway
    addWalkable(DX, DZ - 60, 0, 48, 24, dy + 0.27); addWalkable(DX, DZ + 13, 0, 108, 56, dy + 0.23); addWalkable(DX, DZ + 70, 0, 125, 8, dy + 0.25);
    addBlocker(DX, DZ - 79, 0, 47, 0.7, dy + 11);
    addBlocker(DX - 45.5, DZ - 60, 0, 0.7, 20.5, dy + 11);
    addBlocker(DX + 45.5, DZ - 60, 0, 0.7, 20.5, dy + 11);
    const board = boardMesh('TCNM AIR DEPOT');
    board.scale.set(2.1, 2.1, 1);
    board.position.set(DX, dy + 12.4, DZ - 41);
    scene.add(board);
    const dsock = new THREE.Mesh(sockGeo(), PART_MAT);
    dsock.position.set(DX + 55, dy + 6.3, DZ + 52);
    dsock.rotation.order = 'YXZ';
    scene.add(dsock);
    socks.push({ mesh: dsock, base: 0.8, phase: 7.1 });
    // parking spots, noses toward the runway: four big ones inside the hangar (the delta and the flying wing go
    // there), then four rows of ten out on the flight line, 21 m apart, either side of the taxi line
    const depotSlots = [];
    for (const x of [-11, 11, -33, 33]) depotSlots.push({ x: DX + x, z: DZ - 62 });
    for (const rz of [DZ - 28, DZ - 8, DZ + 12, DZ + 32]) for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) depotSlots.push({ x: DX + sd * (11 + i * 21), z: rz });
    fleets.depot = [];
    const depotCount = Math.min(PLANE_CATALOG.length, depotSlots.length);
    for (let k = 0; k < depotCount; k++) {
      const spec = PLANE_CATALOG[k];
      const built = spec.make();
      const { group, prop } = built;
      attachPlaneLights(group);
      group.userData.planeName = spec.name;
      group.userData.homeId = 'depot';
      if (spec.cruise) group.userData.cruise = spec.cruise;
      group.position.set(depotSlots[k].x, dy + 0.25, depotSlots[k].z);
      group.rotation.y = 0; // facing out the big doors
      group.rotation.order = 'YXZ';
      scene.add(group);
      fleets.depot.push(group);
      if (prop) props.push({ mesh: prop, speed: 4.2 });
      // twin-prop turboprop spins both props
      if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 4.2 });
    }
    byId.depot = {
      x: DX, z: DZ, y: dy, yaw: 0,
      gate: { x: DX, z: DZ - 8 },
      runStart: { x: DX - 120, z: DZ + 70 },
      runEnd: { x: DX + 120, z: DZ + 70 },
      slots: depotSlots,
      crew: { x: DX, z: DZ },
      start: { x: DX, z: DZ + 50 },            // a plane you take stands on the taxi line, beyond the rows
    };
  }

  // idle props spin, windsocks swing and flutter — zero per-frame allocations
  let t = 0;
  function update(dt) {
    t += dt;
    for (let i = 0; i < socks.length; i++) {
      const s = socks[i];
      s.mesh.rotation.y = s.base + Math.sin(t * 0.7 + s.phase) * 0.55 + Math.sin(t * 2.3 + s.phase * 2) * 0.08;
      s.mesh.rotation.x = 0.42 + Math.sin(t * 1.6 + s.phase) * 0.13;
    }
    for (let i = 0; i < props.length; i++) {
      props[i].mesh.rotation.z += dt * props[i].speed;
    }
    for (let i = 0; i < pilots.length; i++) {
      const p = pilots[i];
      p.mesh.position.y = p.baseY + Math.abs(Math.sin(t * 1.1 + p.phase)) * 0.06;
      p.mesh.rotation.y += Math.sin(t * 0.5 + p.phase) * 0.0012;
    }
  }

  // buy a plane from the Store: build it and park it in the Air Depot reserve
  // (summon/fly it from there via the 🛫 Hangar button, just like the specials)
  function buyPlane(id) {
    const spec = BUYABLE_PLANES[id];
    if (!spec) return null;
    const { group, prop } = spec.make();
    attachPlaneLights(group);
    group.userData.planeName = spec.name;
    group.userData.homeId = 'depot';
    if (spec.cruise) group.userData.cruise = spec.cruise;
    const slots = byId.depot.slots;
    const slot = slots[Math.min(fleets.depot.length, slots.length - 1)];
    group.position.set(slot.x, byId.depot.y + 0.25, slot.z);
    group.rotation.set(0, 0, 0);              // facing out the big doors
    group.rotation.order = 'YXZ';
    scene.add(group);
    fleets.depot.push(group);
    if (prop) props.push({ mesh: prop, speed: 4.2 });
    return group;
  }
  function addBoughtPlanes(ids) { for (const id of (ids || [])) buyPlane(id); }

  // a plain NPC plane for ambient air traffic — NOT in any fleet, just scenery
  // that flies airport to airport (main.js owns the flight loop). Props spin here.
  function makeTrafficPlane(i) {
    // cycle the whole catalog so sky traffic shows blue jets, turboprops, etc.
    const spec = PLANE_CATALOG[i % PLANE_CATALOG.length];
    const built = spec.make();
    const { group, prop } = built;
    attachPlaneLights(group);
    group.userData.planeName = spec.name;
    if (spec.cruise) group.userData.cruise = spec.cruise;
    group.rotation.order = 'YXZ';
    scene.add(group);
    if (prop) props.push({ mesh: prop, speed: 5 });
    if (built.props) for (const p of built.props) if (p !== prop) props.push({ mesh: p, speed: 5 });
    return group;
  }

  const controllers = buildControllers(scene, airports);
  amenities.push(...controllers.getSpots());
  return { byId, fleets, amenities, update, buyPlane, addBoughtPlanes, makeTrafficPlane, controllers };
}
