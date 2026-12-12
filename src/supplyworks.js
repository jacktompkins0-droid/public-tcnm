// supplyworks.js — the WORKS where everything you buy is made, and the game's side of the supply chain (the owner,
// 9 Dec 2026: "If you purchase an item online it must come from an actual warehouse that you can go in with a pass").
// The rules (ships, materials, shortages) are in supplychain.js; this file keeps the chain's clock, builds the
// walk-in works and answers the shops, the phone and the hotel mail room.
//
// A works (buildWorks) is a steel hall 40 x 26 m, 8.5 m to the eave: a visitors' door with a pass reader, a shipping
// door with the carrier's van at it, two receiving doors with a trailer backed up. Inside: a bay for each material
// (the pile is there when the material is in, the bay is EMPTY with a red lamp when its ship is late), a line of
// machines for what that works makes, a belt carrying the goods to packing (it stops when the works run dry), a
// shelf of real things made there, the people who work there and a live board of every material.
// The WAREHOUSE PASS (1,000 coins, once, for ever; or the BONO code) opens every works.
//
// Frame of a works: x along the front wall (-W/2 .. W/2), z from the back wall (-D/2) to the front (+D/2), y up from
// the levelled ground G; Wd(x, z) gives world x, z. The Houston district is levelled by route.js FIELD_LEVELS
// 'supplyworks' (x 2950..3104, z 1194..1270, y 5.0): three works north of Works Street (z 1232), two south, a yard.
//
//   createSupplyWorks(env) -> { chain, now(), access(), update(dt, x, z, player), near(x, z), places, works,
//                               itemRefusal(item), bought(items), orderPlan(item), boardText(), checkClear() }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addInterior } from './world.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { addLamp } from './gfx/nightlights.js';
import { sign } from './terminal.js';
import { extendShop, makeOf, SHOP_ITEMS } from './shop.js';
import { promoOn } from './loungepass.js';
import { registerPhoneApp } from './phone.js';
import { buildSemi, FERRARI_RIG, ALPINE_RIG } from './gfx/semitruck.js';
import { ALPINE_HUB_AT } from './route.js';
import { createForkliftRun, cartonPallet, rackGeometry, rackPalletGeometry } from './gfx/warehousekit.js';
import { buildF1Car } from './gfx/f1car.js';
import { TRUCK_DEPOT } from './cargodock.js';
import { buildCarrierVan, carrierLivery, courierLook } from './gfx/carriervan.js';
import { CARGO_CARRIERS, DESTS, airportName } from './cargorules.js';
import { createSupplyChain, recipeOf, refusalWords, fmtHour, fmtWhen, MATERIALS, WORKS, HUBS, CARRIERS, HOURS, WAREHOUSE_PASS, WAREHOUSE_PASS_PRICE } from './supplychain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.15, WALL_T = 0.3;
const LIT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });                    // evenly lit inside surfaces
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const BUILD_R = 170, SHOW_R = 130;
const css = (n) => '#' + n.toString(16).padStart(6, '0');

// the pass, sold at every works' door (it is its own little store so the backpack and the phone know it)
const PASS_STORE = { id: 'supplyworks', name: 'WORKS GATE', col: 0x23262b, fg: '#ffd23b',
  items: [{ id: WAREHOUSE_PASS, name: 'Warehouse Pass', emoji: '🪪', price: WAREHOUSE_PASS_PRICE, look: 'card', c: 0x23262b, a: 0xffd23b, pass: true, sub: 'Opens every works where the things you buy are made. Yours for ever.' }] };
extendShop({ stores: [PASS_STORE] });

// ------------------------------------------------------------------ where the works stand
// Houston Works: two truck courts, each between a pair of halls that face each other (x 2942..3097, z 1196..1270, level 5 m).
// Works Street runs along the south side and meets the freight freeway at its east end (the freeway's shoulder, x 3097).
// ry: the front (doors) faces +z turned by ry, so PI/2 faces east and -PI/2 faces west.
export const SUPPLY_G = 5.0, WORKS_STREET_Z = 1260, BAYPORT_G = 10.0;
export const WORKS_SITES = {
  threads: { gx: 2955, gz: 1230, ry: Math.PI / 2, G: SUPPLY_G, place: 'Lone Star Threads works (Houston)' },
  diecast: { gx: 3006, gz: 1230, ry: -Math.PI / 2, G: SUPPLY_G, place: 'Gulf Die-Cast Works (Houston)' },
  toys:    { gx: 3033, gz: 1216, ry: Math.PI / 2, G: SUPPLY_G, place: 'Bayou Toy & Brick works (Houston)' },
  print:   { gx: 3082.4, gz: 1216, ry: -Math.PI / 2, G: SUPPLY_G, place: 'Bluebonnet Print House (Houston)' },
  // Bayport, the Houston shore by the cargo dock: the kitchens, where fresh food comes straight off the ship (level 9.6 m)
  food:    { gx: 3306, gz: 1452, ry: 0, G: 9.6, rig: 'full', apron: 25, place: 'Texas Pantry Kitchens (Bayport, Houston)' },
  // out west, on the plain south-east of Las Vegas (level 25.2 m)
  candy:   { gx: -10084, gz: 1973, ry: 0, G: 25.2, rig: 'full', apron: 25, place: 'Sweetwater Candy Works (Las Vegas)' },
  // Aspen: the little office where every Paddock Pass is printed, east of the ice rink
  passes:  { gx: -1123, gz: 1372, ry: 0, G: 71.95, W: 16, D: 12, H: 5.2, apron: 9, place: 'Aspen Pass Office' },
};
const HALL = { W: 40, D: 26, H: 8.5 };
// The FERRARI WAREHOUSE, west of San Antonio beside the highway (the owner, 9 Dec 2026: "a special Rosso Racing warehouse out
// near San Antonio. All Rosso Racing merch moves through here before delivery"). The same hall as a works, fitted out as a
// warehouse (fit: 'warehouse'): pallet racking, two fork-lifts at work, the SF-26 on show. Its doors face north to the
// highway; Rosso Racing Road (route.js SUPPLY_ROADS.ferrari) runs from its yard to the highway. Level 10.8 m (FIELD_LEVELS 'ferrarihub').
export const FERRARI_HUB = { gx: -170, gz: 975, ry: Math.PI, G: 10.8, rig: 'full', apron: 34, fit: 'warehouse', hub: 'Rosso Racing', semi: FERRARI_RIG, place: 'Rosso Racing Warehouse (San Antonio)',
  word: 'Rosso Racing', hello: 'Benvenuti!', via: 'then here on the Rosso Racing 18-wheeler', truckFrom: 'Rosso Racing truck from Houston', colour: 'red',
  show: { make: () => buildF1Car({ base: 0xdc0000, accent: 0xf4f4f4, number: 16, wheels: 'fixed' }), label: '🏎️ Press E — the SF-26',
    words: '🏎️ The Rosso Racing SF-26, number 16. This is the car pictured on the side of every Rosso Racing 18-wheeler. The trucks bring the merch here from the works in Houston, and it leaves again for the shops.' },
  def: { name: 'Rosso Racing Warehouse', blurb: 'all Rosso Racing merch comes through here before it is delivered', emoji: '🏎️', needs: [], carrier: 'fedex', city: 'San Antonio', color: 0xdc0000, hub: 'Rosso Racing' } };
// The ALPINE WAREHOUSE, south of Aspen beside the railway (the owner, 11 Dec 2026: "There should also be an Blue Pink Racing warehouse
// near Aspen. The Blue Pink Racing warehouse works just like the Rosso Racing warehouse. Everything Blue Pink Racing passes through there"). The same
// hall fitted out as a warehouse, in Blue Pink Racing blue, with the A526 in the Blue Pink Racing Peaks livery on show. Blue Pink Racing merch is made at
// the works in Houston, comes up to Aspen station by train, and the Blue Pink Racing 18-wheeler brings it from the Aspen Freight Yard
// down Blue Pink Racing Road (route.js SUPPLY_ROADS.alpine) to the warehouse. Level 72 m (FIELD_LEVELS 'alpinehub', Aspen's own level).
export const ALPINE_HUB = { gx: ALPINE_HUB_AT.x, gz: ALPINE_HUB_AT.z, ry: ALPINE_HUB_AT.ry, G: ALPINE_HUB_AT.y, rig: 'full', apron: 34, fit: 'warehouse', hub: 'alpine', semi: ALPINE_RIG,
  place: 'Blue Pink Racing Warehouse (Aspen)', word: 'Blue Pink Racing', hello: 'Bienvenue!', via: 'then by train to Aspen and here on the Blue Pink Racing 18-wheeler', truckFrom: 'Blue Pink Racing truck from Aspen Freight Yard', colour: 'blue',
  kinds: 'jackets, water bottles, caps, hoodies, models and helmets',
  show: { make: () => buildF1Car({ model: 'alpinepeaks', number: 10, code: 'GAS', helmet: 0x1f55c8, wheels: 'fixed' }), label: '🏔️ Press E — the A526 in Blue Pink Racing Peaks',
    words: '🏔️ The Blue Pink Racing A526 in the Blue Pink Racing Peaks livery: snow white with blue mountains along the sides. Blue Pink Racing races in it one race weekend in ten. It is the car pictured on the side of every Blue Pink Racing 18-wheeler. See it at the Blue Pink Racing Hospitality Suite at TX Speedway, by Turns 19 and 20.' },
  def: { name: 'Blue Pink Racing Warehouse', blurb: 'all Blue Pink Racing merch comes through here before it is delivered', emoji: '🏔️', needs: [], carrier: 'fedex', city: 'Aspen', color: 0x0090ff, hub: 'alpine' } };
export const HUB_SITES = [FERRARI_HUB, ALPINE_HUB];

// ------------------------------------------------------------------ small drawn things
// a pile of one material on four pallets, about 3 m square. P: push({ geo, color, x, y, z, ... }) in the caller's frame
function pilePart(kind, add) {
  const pal = (x, z) => { add(B(1.2, 0.14, 1.0), 0xb08a58, x, 0.07, z); };
  const spots = [[-0.75, -0.65], [0.75, -0.65], [-0.75, 0.65], [0.75, 0.65]];
  spots.forEach(([x, z], i) => {
    pal(x, z);
    if (kind === 'cotton') for (let k = 0; k < 2; k++) { add(B(1.1, 0.7, 0.9), k ? 0xf6f4ec : 0xece8dc, x, 0.5 + k * 0.72, z); for (const dx of [-0.3, 0, 0.3]) add(B(0.05, 0.71, 0.92), 0x3a5a8a, x + dx, 0.5 + k * 0.72, z); }
    else if (kind === 'paper') for (let k = 0; k < 2; k++) { add(CY(0.5, 0.5, 0.95, 20), i % 2 ? 0xf2ead6 : 0xd9c8a0, x, 0.62 + k * 0.97, z); add(CY(0.07, 0.07, 0.97, 10), 0x6b4f2e, x, 0.62 + k * 0.97, z); }
    else if (kind === 'metal') { if (i < 2) { add(CY(0.55, 0.55, 0.5, 22), 0x9aa3ad, x, 0.7, z, { rx: Math.PI / 2 }); add(CY(0.2, 0.2, 0.52, 14), 0x2b2f34, x, 0.7, z, { rx: Math.PI / 2 }); } else for (let k = 0; k < 4; k++) for (const dx of [-0.3, 0.3]) add(B(0.5, 0.12, 0.8), k % 2 ? 0xb9c0c8 : 0xa7afb8, x + dx, 0.2 + k * 0.13, z); }
    else if (kind === 'rubber') for (let k = 0; k < 5; k++) { add(CY(0.42, 0.42, 0.2, 18), 0x1f2022, x, 0.24 + k * 0.22, z); add(CY(0.24, 0.24, 0.205, 14), 0x0c0d0e, x, 0.24 + k * 0.22, z); }
    else if (kind === 'plastic') { add(B(1.1, 1.0, 0.95), 0xb9925e, x, 0.64, z); add(B(1.0, 0.04, 0.85), [0xe04a3a, 0xf2b21c, 0x2f6fb5, 0x3a8f5a][i], x, 1.15, z); }
    else if (kind === 'syrup' || kind === 'milk') for (const [dx, dz] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) { add(CY(0.27, 0.27, 0.88, 16), kind === 'syrup' ? 0x2f6fb5 : 0xf4f1e4, x + dx, 0.58, z + dz); add(CY(0.275, 0.275, 0.06, 16), kind === 'syrup' ? 0xe0a030 : 0x7fb2e0, x + dx, 0.8, z + dz); }
    else if (kind === 'fruit') for (let k = 0; k < 3; k++) { add(B(1.05, 0.3, 0.85), 0xc8a26a, x, 0.29 + k * 0.32, z); add(B(0.95, 0.06, 0.75), [0xd8324a, 0xf28c28, 0x8c2fb0][k], x, 0.44 + k * 0.32, z); }
    else { const col = { food: 0xdcc594, sugar: 0xfafafa, cocoa: 0x8a623c }[kind] || 0xdcc594; for (let k = 0; k < 5; k++) for (const dx of [-0.28, 0.28]) add(B(0.52, 0.17, 0.85), k % 2 ? col : new THREE.Color(col).multiplyScalar(0.93).getHex(), x + dx, 0.23 + k * 0.175, z + (k % 2 ? 0.04 : -0.04)); }
  });
}
// the machines of each works: four stations along the line, each about 4.5 m wide. add as above; glow(geo, color, x, y, z)
const LINES = {
  threads: ['rolls', 'cutter', 'sewing', 'rail'], diecast: ['furnace', 'press', 'paint', 'bench'], toys: ['moulder', 'moulder', 'sorter', 'bench'],
  print: ['web', 'press4', 'cutter', 'stacks'], food: ['mixer', 'oven', 'cooler', 'wrapper'], candy: ['kettle', 'enrober', 'lolly', 'wrapper'], passes: ['printer', 'laminator'],
};
function station(kind, x, z, add, glow, tint) {
  const GRY = 0x9aa0a8, DK = 0x3a3d42, GRN = 0x4f7d6a, BLU = 0x3f6f9f;
  const cab = (w, h, d, col, dx = 0, dz = 0, y = 0) => add(B(w, h, d), col, x + dx, y + h / 2, z + dz);
  const panel = (dx, dz, y = 1.3) => { cab(0.5, 0.7, 0.3, DK, dx, dz, y - 0.35); glow(B(0.36, 0.26, 0.02), 0x7fe0ff, x + dx, y + 0.1, z + dz + 0.16); };
  if (kind === 'rolls') { for (const dx of [-1.3, 0, 1.3]) { cab(0.1, 1.5, 0.1, DK, dx - 0.55, 0); cab(0.1, 1.5, 0.1, DK, dx + 0.55, 0); add(CY(0.42, 0.42, 1.0, 20), [0xd94f3d, 0x2f6fb5, 0xf4f4f4][(dx + 1.3) / 1.3 | 0], x + dx, 1.25, z, { rz: Math.PI / 2 }); } }
  else if (kind === 'cutter') { cab(3.8, 0.9, 2.0, 0xd9d6cf); add(B(3.6, 0.03, 1.8), tint, x, 0.93, z); cab(0.25, 0.5, 2.3, BLU, -0.6, 0, 0.95); panel(1.6, 1.05); }
  else if (kind === 'sewing') { for (const dx of [-1.5, 0, 1.5]) { cab(1.1, 0.75, 0.6, 0xc9a877, dx, 0); cab(0.5, 0.32, 0.18, 0xf2f2ee, dx, -0.05, 0.75); cab(0.12, 0.3, 0.18, 0xf2f2ee, dx + 0.19, -0.05, 0.75); add(B(0.5, 0.02, 0.4), tint, x + dx - 0.2, 0.77, z + 0.08); } }
  else if (kind === 'rail') { cab(0.08, 1.9, 0.08, DK, -1.8, 0); cab(0.08, 1.9, 0.08, DK, 1.8, 0); cab(3.7, 0.06, 0.06, GRY, 0, 0, 1.84); for (let k = 0; k < 11; k++) add(B(0.06, 0.75, 0.5), [0xd94f3d, 0x2f6fb5, 0xf4f4f4, 0xf2c12e, 0x1d1f24, 0x2e9e4f][k % 6], x - 1.6 + k * 0.32, 1.42, z); }
  else if (kind === 'furnace') { cab(3.0, 2.6, 2.4, 0x5b5f66); add(CY(0.5, 0.6, 2.2, 18), 0x4a4e55, x + 0.8, 3.7, z - 0.5); glow(B(1.1, 0.6, 0.04), 0xff7a1e, x - 0.5, 1.2, z + 1.21); glow(B(0.9, 0.4, 0.04), 0xffc23a, x - 0.5, 1.2, z + 1.23); panel(1.2, 1.25); }
  else if (kind === 'press') { for (const dx of [-1.2, 1.2]) { cab(1.6, 0.7, 1.6, GRN, dx, 0); cab(1.6, 0.6, 1.6, GRN, dx, 0, 2.2); for (const [a, b] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) add(CY(0.07, 0.07, 1.5, 10), 0xd9dce0, x + dx + a, 1.45, z + b); cab(1.2, 0.35, 1.2, DK, dx, 0, 1.3); } panel(0, 1.0); }
  else if (kind === 'paint') { cab(3.8, 2.4, 0.15, 0xe8eaec, 0, -1.0); cab(0.15, 2.4, 2.0, 0xe8eaec, -1.9, 0); cab(0.15, 2.4, 2.0, 0xe8eaec, 1.9, 0); cab(3.8, 0.12, 2.1, 0xe8eaec, 0, 0, 2.4); cab(2.6, 0.8, 0.9, GRY, 0, -0.2); for (let k = 0; k < 5; k++) add(B(0.34, 0.14, 0.16), [0xc8102e, 0x2f6fb5, 0xf2c12e, 0x1d1f24, 0xff8a00][k], x - 1.0 + k * 0.5, 0.88, z - 0.2); glow(B(3.0, 0.05, 0.3), 0xfdfbf0, x, 2.36, z); }
  else if (kind === 'bench') { cab(4.0, 0.85, 0.9, 0xc9a877); for (let k = 0; k < 6; k++) add(B(0.3, 0.16, 0.2), k % 2 ? tint : 0xf2f2ee, x - 1.6 + k * 0.62, 0.94, z); cab(4.0, 0.05, 0.3, GRY, 0, -0.35, 1.5); cab(0.06, 0.7, 0.06, GRY, -1.9, -0.35, 0.85); cab(0.06, 0.7, 0.06, GRY, 1.9, -0.35, 0.85); glow(B(3.6, 0.04, 0.12), 0xfdfbf0, x, 1.49, z - 0.35); }
  else if (kind === 'moulder') { cab(3.8, 1.2, 1.2, 0xe2e4e6); cab(1.5, 0.9, 1.3, BLU, -1.0, 0, 1.2); add(CY(0.5, 0.18, 0.7, 14), 0xd9dce0, x + 0.9, 1.9, z); add(CY(0.16, 0.16, 1.4, 12), DK, x + 0.4, 1.45, z, { rz: Math.PI / 2 }); panel(1.6, 0.75); }
  else if (kind === 'sorter') { cab(3.8, 0.5, 1.6, GRY, 0, 0, 0.9); for (let k = 0; k < 6; k++) { cab(0.56, 0.7, 0.56, [0xe04a3a, 0xf2b21c, 0x2f6fb5, 0x3a8f5a, 0xf4f4f4, 0x1d1f24][k], -1.55 + k * 0.62, 1.2); } for (const dx of [-1.8, 1.8]) cab(0.1, 0.9, 1.4, DK, dx, 0); }
  else if (kind === 'web') { cab(0.12, 1.6, 0.12, DK, -1.5, -0.7); cab(0.12, 1.6, 0.12, DK, -1.5, 0.7); add(CY(0.7, 0.7, 1.3, 22), 0xf2ead6, x - 1.5, 1.1, z, { rx: Math.PI / 2 }); add(B(2.6, 0.02, 1.2), 0xf6f1e2, x + 0.3, 1.5, z, { rz: -0.12 }); cab(0.8, 1.9, 1.6, BLU, 1.5, 0); }
  else if (kind === 'press4') { for (let k = 0; k < 4; k++) { cab(0.85, 1.9, 1.6, [0x1d1f24, 0x17a2c8, 0xc8327a, 0xf2c12e][k], -1.45 + k * 0.97, 0); add(CY(0.2, 0.2, 1.3, 14), 0xd9dce0, x - 1.45 + k * 0.97, 2.05, z, { rx: Math.PI / 2 }); } panel(0, 1.0); }
  else if (kind === 'stacks') { for (const dx of [-1.3, 0, 1.3]) { cab(1.2, 0.14, 1.0, 0xb08a58, dx, 0); for (let k = 0; k < 6; k++) add(B(1.0, 0.11, 0.8), k % 2 ? 0xf4f4f2 : tint, x + dx, 0.2 + k * 0.115, z); } }
  else if (kind === 'mixer') { for (const dx of [-1.1, 1.1]) { add(CY(0.75, 0.55, 1.0, 20), 0xd9dce0, x + dx, 0.9, z); cab(0.5, 2.2, 0.5, 0xe8eaec, dx, -0.85); cab(0.5, 0.4, 1.1, 0xe8eaec, dx, -0.45, 1.9); add(CY(0.05, 0.05, 0.8, 8), DK, x + dx, 1.6, z); add(CY(0.7, 0.7, 0.03, 20), 0xf2e3b6, x + dx, 1.3, z); } }
  else if (kind === 'oven') { cab(4.2, 1.7, 1.6, 0xb9bcc1); cab(4.3, 0.3, 1.7, DK, 0, 0, 1.7); for (const dx of [-1.2, 0, 1.2]) glow(B(0.7, 0.35, 0.03), 0xff9a2e, x + dx, 1.05, z + 0.81); add(CY(0.25, 0.25, 2.6, 12), 0x8d9096, x - 1.4, 3.3, z - 0.3); }
  else if (kind === 'cooler') { cab(4.2, 0.8, 1.2, GRY); for (let k = 0; k < 3; k++) add(B(4.0, 0.04, 1.0), 0xdfe2e5, x, 1.05 + k * 0.4, z); for (const dx of [-2.0, 2.0]) cab(0.08, 2.0, 1.2, DK, dx, 0); for (let k = 0; k < 9; k++) add(B(0.3, 0.08, 0.3), 0xd9a55a, x - 1.7 + k * 0.42, 1.12, z); }
  else if (kind === 'wrapper') { cab(3.6, 1.0, 1.1, 0xe2e4e6); add(CY(0.35, 0.35, 0.9, 18), tint, x - 1.0, 1.55, z, { rx: Math.PI / 2 }); cab(1.2, 0.8, 1.2, BLU, 0.9, 0, 1.0); panel(1.7, 0.7); }
  else if (kind === 'kettle') { for (const dx of [-1.2, 1.2]) { add(new THREE.SphereGeometry(0.85, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xc77a3a, x + dx, 1.45, z); add(CY(0.87, 0.87, 0.08, 22), 0xd9904a, x + dx, 1.45, z); add(CY(0.8, 0.8, 0.02, 22), dx < 0 ? 0x5a3320 : 0xf2c0d0, x + dx, 1.42, z); for (const a of [0, 2.1, 4.2]) add(CY(0.05, 0.05, 0.7, 8), DK, x + dx + Math.cos(a) * 0.6, 0.35, z + Math.sin(a) * 0.6); } }
  else if (kind === 'enrober') { cab(4.0, 0.9, 1.0, 0xd9dce0); cab(1.2, 0.9, 1.1, 0xb9bcc1, 0, 0, 1.3); glow(B(1.0, 0.4, 0.02), 0x6b3a1e, x, 1.1, z + 0.52); for (let k = 0; k < 10; k++) add(B(0.22, 0.07, 0.3), k < 5 ? 0xe8d2a8 : 0x5a3320, x - 1.75 + k * 0.39, 0.95, z); }
  else if (kind === 'lolly') { cab(3.6, 0.9, 1.0, 0xe2e4e6); for (let k = 0; k < 8; k++) { add(CY(0.012, 0.012, 0.35, 6), 0xf4f4f2, x - 1.5 + k * 0.43, 1.07, z); add(CY(0.13, 0.13, 0.04, 16), [0xe04a3a, 0xf2b21c, 0x2f9e4f, 0x7a3fb0, 0xff6fb5][k % 5], x - 1.5 + k * 0.43, 1.32, z, { rx: Math.PI / 2 }); } }
  else if (kind === 'printer') { cab(1.6, 1.1, 0.9, 0xe2e4e6, -0.6, 0); cab(1.4, 0.1, 0.7, DK, -0.6, 0.1, 1.1); add(B(0.5, 0.01, 0.34), 0xc8102e, x - 0.6, 1.22, z + 0.25); panel(0.7, 0.3); }
  else if (kind === 'laminator') { cab(1.8, 0.85, 0.8, 0xc9a877); cab(0.9, 0.25, 0.5, DK, -0.3, 0, 0.85); for (let k = 0; k < 5; k++) add(B(0.09, 0.006, 0.13), 0xc8102e, x + 0.3 + k * 0.11, 0.86 + k * 0.006, z); cab(0.06, 1.2, 0.06, GRY, 0.8, -0.3, 0.85); for (let k = 0; k < 6; k++) add(B(0.02, 0.5, 0.02), 0x1f2f55, x + 0.55 + k * 0.05, 1.75, z - 0.3); }
}

// ------------------------------------------------------------------ one works
function buildWorks(scene, id, sp, api) {
  const Wk = sp.def || WORKS[id], WH = sp.fit === 'warehouse', { gx, gz, ry, G } = sp, W = sp.W || HALL.W, D = sp.D || HALL.D, H = sp.H || HALL.H, small = W < 30;
  const cs = Math.cos(ry), sn = Math.sin(ry), hw = W / 2, hd = D / 2;
  const Wd = (x, z) => [gx + x * cs + z * sn, gz - x * sn + z * cs];
  const root = new THREE.Group(); root.position.set(gx, G, gz); root.rotation.y = ry; scene.add(root);
  const foot = [], amenities = [];
  const block = (x, z, hx, hz, top, name, bot) => { const [wx, wz] = Wd(x, z); const b = addBlocker(wx, wz, ry, hx, hz, G + top, bot == null ? -Infinity : G + bot); if (name) foot.push([name, x - hx, z - hz, x + hx, z + hz]); return b; };
  const TINT = Wk.color, WALL = 0xdfe2e4, TRIM = 0x4a5057, car = CARRIERS[Wk.carrier];
  // doors in the front wall: [x, half width, height, kind]
  const xP = -hw + 4, doors = small ? [[xP, 1.1, 2.5, 'people']] : [[xP, 1.1, 2.5, 'people'], [-8, 1.8, 3.7, 'ship'], [5, 1.8, 3.9, 'dock'], [12, 1.8, 3.9, 'dock']];

  // ---- the shell (always there): slab, walls with the doors cut out, parapet, roof, rooftop units ----
  {
    const P = [], glass = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y, z, ...r });
    add(B(W + 0.8, 0.5, D + 0.8), 0xa9aaa6, 0, FLOOR - 0.25, 0);
    const wallSeg = (x0, x1, y0, y1, z, t = WALL_T) => { if (x1 - x0 > 0.02 && y1 - y0 > 0.02) add(B(x1 - x0, y1 - y0, t), WALL, (x0 + x1) / 2, (y0 + y1) / 2, z); };
    wallSeg(-hw, hw, FLOOR, H, -hd + WALL_T / 2);
    for (const s of [1, -1]) add(B(WALL_T, H - FLOOR, D), WALL, s * (hw - WALL_T / 2), (H + FLOOR) / 2, 0);
    let x = -hw; const zf = hd - WALL_T / 2;
    for (const [dx, dw, dh] of doors) { wallSeg(x, dx - dw, FLOOR, H, zf); wallSeg(dx - dw, dx + dw, FLOOR + dh, H, zf); x = dx + dw; }
    wallSeg(x, hw, FLOOR, H, zf);
    // the works' colour in a band under the parapet, the frame's posts every 5 m, a dark plinth course
    for (const [w, d, px, pz] of [[W + 0.06, 0.04, 0, hd + 0.01], [W + 0.06, 0.04, 0, -hd - 0.01], [0.04, D + 0.06, hw + 0.01, 0], [0.04, D + 0.06, -hw - 0.01, 0]]) { add(B(w, 1.1, d), TINT, px, H - 0.75, pz); add(B(w, 0.5, d), TRIM, px, FLOOR + 0.25, pz); add(B(w, 0.3, d), 0xc4c8cd, px, H + 0.05, pz); }
    for (let k = 0; k <= W / 5; k++) { const px = -hw + k * 5; if (!doors.some(([dx, dw]) => Math.abs(px - dx) < dw + 0.3)) add(B(0.3, H - 1.3 - FLOOR, 0.1), 0xc9cdd1, px, (H - 1.3 + FLOOR) / 2, hd + 0.05); add(B(0.3, H - 1.3 - FLOOR, 0.1), 0xc9cdd1, px, (H - 1.3 + FLOOR) / 2, -hd - 0.05); }
    for (let k = 1; k < D / 5; k++) for (const s of [1, -1]) add(B(0.1, H - 1.3 - FLOOR, 0.3), 0xc9cdd1, s * (hw + 0.05), (H - 1.3 + FLOOR) / 2, -hd + k * 5.2);
    add(B(W, 0.25, D), 0x8f949a, 0, H - 0.1, 0);
    const rr = mulberry32(id.length * 977 + 5);
    for (let k = 0; k < (small ? 1 : 4); k++) { const ux = -hw + 5 + k * (W - 10) / 3 + rr() * 2, uz = -hd + 5 + rr() * (D - 10); add(B(2.4, 1.2, 1.8), 0xb9bcc1, ux, H + 0.6, uz); add(CY(0.5, 0.5, 0.1, 14), 0x55595f, ux, H + 1.22, uz); }
    // door frames, the roller doors rolled up under their hoods, bollards, the visitors' glass door and canopy
    for (const [dx, dw, dh, kind] of doors) {
      for (const s of [1, -1]) add(B(0.18, dh, WALL_T + 0.1), kind === 'people' ? TRIM : 0xe2b21c, dx + s * (dw + 0.09), FLOOR + dh / 2, zf);
      add(B(dw * 2 + 0.36, 0.2, WALL_T + 0.1), TRIM, dx, FLOOR + dh + 0.1, zf);
      if (kind === 'people') { add(B(dw * 2 + 1.6, 0.14, 1.8), TINT, dx, FLOOR + dh + 0.5, hd + 0.9); for (const s of [1, -1]) add(CY(0.05, 0.05, dh + 0.4, 10), TRIM, dx + s * (dw + 0.6), FLOOR + (dh + 0.4) / 2, hd + 1.65);
        glass.push({ geo: B(0.5, dh - 0.1, 0.04), color: 0xffffff, x: dx - dw + 0.25, y: FLOOR + dh / 2, z: zf }, { geo: B(0.5, dh - 0.1, 0.04), color: 0xffffff, x: dx + dw - 0.25, y: FLOOR + dh / 2, z: zf }); }
      else { add(B(dw * 2 + 0.2, 0.5, 0.5), 0x8d939a, dx, FLOOR + dh + 0.45, zf + 0.1); for (const s of [1, -1]) add(CY(0.1, 0.1, 1.1, 12), 0xe2b21c, dx + s * (dw + 0.6), FLOOR + 0.55, hd + 0.8); }
    }
    // the pass reader: a post with a screen beside the visitors' door
    add(B(0.3, 1.25, 0.3), 0x23262b, xP + 1.9, FLOOR + 0.62, hd + 0.5); add(B(0.34, 0.4, 0.06), 0x16171a, xP + 1.9, FLOOR + 1.25, hd + 0.67, { rx: -0.3 });
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m);
    if (glass.length) root.add(new THREE.Mesh(mergeParts(glass), GLASS_MAT));
    const glow = [{ geo: B(0.26, 0.3, 0.02), color: 0x7fe0ff, x: xP + 1.9, y: FLOOR + 1.27, z: hd + 0.71, rx: -0.3 }];
    for (const [dx, , dh, kind] of doors) glow.push({ geo: B(kind === 'people' ? 1.6 : 2.6, 0.12, 0.12), color: 0xfff1d0, x: dx, y: FLOOR + dh + (kind === 'people' ? 0.4 : 0.85), z: hd + (kind === 'people' ? 0.9 : 0.42) });
    root.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
    for (const [dx, , dh] of doors) { const [lx, lz] = Wd(dx, hd + 1.2); addLamp(lx, G + dh + 0.6, lz, { ground: G + 0.05, radius: 9 }); }
    // the names: the works over the middle, what each door is for
    sign(root, Wk.name.toUpperCase(), css(TINT), '#ffffff', small ? 9 : 16, small ? 1.0 : 1.7, small ? 2 : 2.5, H - 2.2 - (small ? 0 : 0.6), hd + 0.03, 0, { px: 2048 });
    sign(root, `${Wk.emoji} ${Wk.blurb}`, '#f4f4f2', '#23262b', small ? 9 : 16, small ? 0.5 : 0.7, small ? 2 : 2.5, H - 3.3 - (small ? -0.35 : 0.7), hd + 0.03, 0, { px: 2048 });
    sign(root, 'VISITORS · WAREHOUSE PASS', '#23262b', '#ffd23b', 3.0, 0.36, xP, FLOOR + 3.35, hd + 0.03, 0, { px: 1024 });
    for (const [dx, , dh, kind] of doors) if (kind !== 'people') sign(root, kind === 'ship' ? `SHIPPING · ${car.name}` : 'RECEIVING', kind === 'ship' ? car.css : '#e2b21c', kind === 'ship' ? '#ffffff' : '#23262b', 3.0, 0.42, dx, FLOOR + dh + 1.25, hd + 0.03, 0, { px: 1024 });
  }
  // walls you cannot walk through (the visitors' door is the one way in), the hall as an inside place
  block(0, -hd + 0.15, hw, 0.15, H, 'back wall'); block(-hw + 0.15, 0, 0.15, hd, H, 'left wall'); block(hw - 0.15, 0, 0.15, hd, H, 'right wall');
  { let x = -hw; const d0 = doors[0]; block((x + d0[0] - d0[1]) / 2, hd - 0.15, (d0[0] - d0[1] - x) / 2, 0.15, H, 'front wall'); block((d0[0] + d0[1] + hw) / 2, hd - 0.15, (hw - d0[0] - d0[1]) / 2, 0.15, H, 'front wall'); }
  block(xP + 1.9, hd + 0.5, 0.2, 0.2, 1.4, 'pass reader');
  { const [ix, iz] = Wd(0, 0); addInterior(ix, iz, ry, hw - 0.2, hd - 0.2, G + FLOOR, G + H - 0.25); }

  // ---- outside, at the doors: the carrier's van at Shipping, a trailer backed up to Receiving ----
  const rigs = [];
  if (!small) {
    const van = buildCarrierVan(Wk.carrier, { fixed: true }); van.position.set(-8, 0.02, hd + 4.2); van.rotation.y = 0; root.add(van); block(-8, hd + 4.2, 1.1, 2.9, 2.5, 'van');
    const haul = Wk.needs.length ? MATERIALS[Wk.needs[0]].haul : 'diesel', kind = haul === 'diesel' ? 'diesel' : 'tesla';
    const rig = buildSemi(sp.semi ? { ...sp.semi, fixed: true, lod: true } : { kind, trailer: id === 'food' ? 'reefer' : 'van', fixed: true, lod: true, color: kind === 'diesel' ? [0x8c1c1c, 0x1f4e79, 0x2b6b3a][id.length % 3] : 0xf1f2f3, accent: 0xf2f2f2,
      livery: { color: 0xf4f4f2, text: Wk.name.toUpperCase(), fg: css(TINT), stripe: css(TINT) } });
    rig.group.position.set(5, 0.02, hd + 0.5 + 15.15); rig.group.rotation.y = 0; root.add(rig.group); rigs.push(rig);
    block(5, hd + 0.5 + 7.6, 1.35, 7.6, 4.1, 'trailer');
    // in a narrow court the trailer is dropped on its legs and the tractor waits in the yard; with room, the whole rig stands at the door
    if (sp.rig === 'full') block(5, hd + 0.5 + 15.15 + 3.6, 1.35, 3.6, 3.9, 'tractor'); else rig.tractor.visible = false;
  } else {
    const van = buildCarrierVan(Wk.carrier, { fixed: true }); van.position.set(4.5, 0.02, hd + 3.4); van.rotation.y = Math.PI / 2; root.add(van); block(4.5, hd + 3.4, 2.9, 1.1, 2.5, 'van');
  }

  // a works that stands on its own (not on Works Street) has its own paved yard in front (ry 0 only)
  if (sp.apron) {
    const tile = GROUND_TILE.asphalt, c = new THREE.Color(0x5d6066), pos = [], uv = [], col = [];
    for (const [lx, lz] of [[-hw - 5, hd], [hw + 5, hd], [-hw - 5, hd + sp.apron], [hw + 5, hd + sp.apron]]) { const [wx, wz] = Wd(lx, lz); pos.push(wx, G + 0.06, wz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial('asphalt')); m.receiveShadow = true; scene.add(m);
    for (const s of [1, -1]) { const [lx, lz] = Wd(s * (hw + 3.5), hd + sp.apron - 1.5), [ax, az] = Wd(s * (hw + 3.5), hd + sp.apron - 2.3); root.add(new THREE.Mesh(mergeParts([{ geo: CY(0.1, 0.14, 8, 10), color: 0x5b6068, x: s * (hw + 3.5), y: 4, z: hd + sp.apron - 1.5 }, { geo: B(0.5, 0.12, 1.3), color: 0x5b6068, x: s * (hw + 3.5), y: 8, z: hd + sp.apron - 2 }]), PART_MAT)); addLamp(ax, G + 7.8, az, { ground: G + 0.1 }); addBlocker(lx, lz, 0, 0.2, 0.2, G + 8); }
  }

  // ---- inside (built when you come near) ----
  const detail = new THREE.Group(); root.add(detail); detail.visible = false;
  const bays = [], workers = [], lifts = [], belt = { mesh: null, n: 0, t: 0 };
  let built = false, board = null, beacon = null;
  const zLine = small ? -3.2 : -8.2, zBelt = small ? -0.8 : -3.4, xBelt0 = small ? 5 : 11.5, xBelt1 = small ? -2.5 : -13;
  function fitOut() {
    built = true;
    const P = [], lit = [], glow = [];
    const add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y: y + FLOOR, z, ...r });
    const glw = (geo, color, x, y, z, r = {}) => glow.push({ geo, color, x, y: y + FLOOR, z, ...r });
    // floor, lining and ceiling, evenly lit; yellow visitor lines; strip lights
    lit.push({ geo: B(W - 0.6, 0.03, D - 0.6), color: 0xb9bbb8, x: 0, y: FLOOR + 0.015, z: 0 });
    lit.push({ geo: B(W - 0.6, 0.04, D - 0.6), color: 0xeef0f1, x: 0, y: H - 0.28, z: 0 });
    lit.push({ geo: B(W - 0.6, H, 0.03), color: 0xe7e9ea, x: 0, y: H / 2, z: -hd + WALL_T + 0.02 });
    for (const s of [1, -1]) lit.push({ geo: B(0.03, H, D - 0.6), color: 0xe1e4e6, x: s * (hw - WALL_T - 0.02), y: H / 2, z: 0 });
    { let x = -hw; for (const [dx, dw, dh] of doors) { if (dx - dw - x > 0.05) lit.push({ geo: B(dx - dw - x, H, 0.03), color: 0xe7e9ea, x: (x + dx - dw) / 2, y: H / 2, z: hd - WALL_T - 0.02 }); lit.push({ geo: B(dw * 2, H - dh, 0.03), color: 0xe7e9ea, x: dx, y: (H + dh) / 2 + FLOOR / 2, z: hd - WALL_T - 0.02 }); x = dx + dw; } lit.push({ geo: B(hw - x, H, 0.03), color: 0xe7e9ea, x: (x + hw) / 2, y: H / 2, z: hd - WALL_T - 0.02 }); }
    for (const s of [1, -1]) lit.push({ geo: B(0.03, 1.1, D - 0.6), color: TINT, x: s * (hw - WALL_T - 0.04), y: H - 1.6, z: 0 });
    lit.push({ geo: B(W - 0.6, 1.1, 0.03), color: TINT, x: 0, y: H - 1.6, z: -hd + WALL_T + 0.04 });
    const zWalk = small ? 2.2 : 1.6;
    for (const [w, d, x, z] of [[0.12, hd - zWalk - 0.4, xP - 1.0, (hd + zWalk) / 2], [0.12, hd - zWalk - 2.4, xP + 1.0, (hd + zWalk) / 2 + 1.0], [hw - 2 - xP + 1.0, 0.12, (hw - 2 + xP - 1.0) / 2, zWalk - 1.0], [hw - 2 - xP - 1.0, 0.12, (hw - 2 + xP + 1.0) / 2, zWalk + 1.0]]) lit.push({ geo: B(w, 0.012, d), color: 0xf2c21c, x, y: FLOOR + 0.04, z });
    for (let k = 0; k < (small ? 2 : 4); k++) { const z = -hd + (k + 0.5) * D / (small ? 2 : 4); glow.push({ geo: B(W - 6, 0.06, 0.35), color: 0xfdfbf0, x: 0, y: H - 0.32, z }); }
    // steel roof trusses
    for (let k = 1; k < W / 8; k++) add(B(0.2, 0.5, D - 0.7), 0x9aa0a8, -hw + k * 8, H - 1.05, 0);

    // the material bays along the right wall: a kerb round each, its name over it, a lamp (green in, red empty)
    Wk.needs.forEach((mat, i) => {
      const n = Wk.needs.length, bz = small ? 0 : -hd + 3.2 + i * Math.min(4.4, (D - 12) / Math.max(1, n - 1 || 1)), bx = hw - 2.9;
      for (const s of [1, -1]) add(B(3.6, 0.12, 0.12), 0xf2c21c, bx, 0.06, bz + s * 1.9); add(B(0.12, 0.12, 3.9), 0xf2c21c, bx - 1.8, 0.06, bz);
      const g = new THREE.Group(), pp = []; pilePart(mat, (geo, color, x, y, z, r = {}) => pp.push({ geo, color, x: bx + x, y: FLOOR + y, z: bz + z, ...r }));
      const pm = new THREE.Mesh(mergeParts(pp), PART_MAT); pm.castShadow = false; g.add(pm); detail.add(g);
      const M = MATERIALS[mat];
      sign(detail, `${M.emoji} ${M.name.toUpperCase()}`, '#23262b', '#ffffff', 3.2, 0.42, hw - WALL_T - 0.06, 3.4, bz, -Math.PI / 2, { px: 1024 });
      const lampOn = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), new THREE.MeshBasicMaterial({ color: 0x30d158, toneMapped: false })); lampOn.position.set(hw - WALL_T - 0.2, 2.85, bz); detail.add(lampOn);
      const empty = sign(detail, 'EMPTY · SHIP LATE', '#c8102e', '#ffffff', 2.6, 0.5, bx, 0.5 + FLOOR, bz, -Math.PI / 2, { px: 1024, lit: true }); empty.rotation.x = 0; empty.visible = false;
      bays.push({ mat, pile: g, lamp: lampOn, empty, x: bx, z: bz });
      block(bx, bz, 1.7, 1.75, 2.2, `${mat} bay`);
      const [ax, az] = Wd(bx - 2.3, bz);
      amenities.push({ x: ax, z: az, y: G + FLOOR, r: 1.7, get label() { return `${M.emoji} Press E — ${M.name}`; }, use: () => api.toast(bayWords(mat), 9000) });
    });
    // the line: four stations against the back wall, a belt in front of them to the packing table
    const line = WH ? [] : LINES[id] || LINES.toys, x0 = small ? 3 : 9.2, step = small ? -4.2 : -5.4;
    line.forEach((k, i) => station(k, x0 + i * step, zLine, add, glw, TINT));
    if (line.length) block((x0 + x0 + (line.length - 1) * step) / 2, zLine, Math.abs((line.length - 1) * step) / 2 + 2.3, 1.45, 2.4, 'machines');
    if (!WH) { const L = xBelt0 - xBelt1, xc = (xBelt0 + xBelt1) / 2;
      add(B(L, 0.12, 0.9), 0x2b2d31, xc, 0.86, zBelt); for (const s of [1, -1]) add(B(L, 0.16, 0.06), 0x9aa0a8, xc, 0.9, zBelt + s * 0.48);
      for (let x = xBelt1 + 0.4; x < xBelt0; x += 2.2) for (const s of [1, -1]) add(B(0.08, 0.8, 0.08), 0x70767c, x, 0.4, zBelt + s * 0.42);
      block(xc, zBelt, L / 2 + 0.1, 0.55, 1.1, 'belt');
      // packing: a table, flat boxes, a tape gun; parcels in a roll cage with the carrier's tape
      add(B(2.2, 0.85, 1.0), 0xc9a877, xBelt1 - 1.5, 0.425, zBelt); for (let k = 0; k < 5; k++) add(B(0.7, 0.03, 0.5), 0xb9925e, xBelt1 - 1.9, 0.87 + k * 0.03, zBelt - 0.1);
      block(xBelt1 - 1.5, zBelt, 1.15, 0.55, 1.0, 'packing table');
      const rr = mulberry32(id.length * 31 + 7), cage = (cx, cz) => { for (const [a, b] of [[-0.42, -0.36], [0.42, -0.36], [-0.42, 0.36], [0.42, 0.36]]) add(CY(0.02, 0.02, 1.7, 6), 0x9aa0a8, cx + a, 0.85, cz + b); add(B(0.86, 0.04, 0.74), 0x9aa0a8, cx, 0.14, cz);
        for (let k = 0; k < 7; k++) { const w = 0.3 + rr() * 0.3, h = 0.2 + rr() * 0.2, bx2 = cx - 0.2 + rr() * 0.4, by = 0.18 + k * 0.2, bz2 = cz - 0.12 + rr() * 0.24; add(B(w, h, 0.34), 0xb9925e, bx2, by + h / 2, bz2); add(B(w + 0.004, h + 0.004, 0.06), car.accent, bx2, by + h / 2, bz2); }
        block(cx, cz, 0.5, 0.45, 1.7, 'parcel cage'); };
      if (!small) { cage(-10.6, hd - 3.2); cage(-5.4, hd - 3.2); cage(-10.6, hd - 5.0); } else cage(4.6, hd - 2.2);
    }
    // the shelf of things made here: real shop things, a dozen of them
    {
      const mine = Object.values(SHOP_ITEMS).filter((x) => { const r = recipeOf(x); return (WH ? r.hub === sp.hub : r.works === id) && !r.exempt; });
      const seen = new Set(), pick = []; for (const x of mine) { if (seen.has(x.look)) continue; seen.add(x.look); pick.push(x); } for (const x of mine) { if (pick.length >= 12) break; if (!pick.includes(x)) pick.push(x); }
      const sx = -hw + WALL_T + 0.35, z0 = small ? -4.6 : -9.5, cols = Math.min(6, Math.ceil(pick.length / 2));
      add(B(0.6, 2.0, cols * 1.0 + 0.3), 0x3a3d42, sx, 1.0, z0 + cols * 0.5); for (const y of [0.6, 1.3]) add(B(0.62, 0.04, cols * 1.0 + 0.3), 0xc9cdd1, sx + 0.02, y, z0 + cols * 0.5);
      pick.slice(0, cols * 2).forEach((x, i) => {
        try { const o = makeOf(x)(); const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3()), k = Math.min(0.55 / Math.max(sz.y, 0.01), 0.8 / Math.max(sz.x, sz.z, 0.01), 2.5);
          o.scale.multiplyScalar(k); o.position.set(sx + 0.06, FLOOR + (i % 2 ? 1.32 : 0.62) - bb.min.y * k, z0 + 0.65 + Math.floor(i / 2) * 1.0); o.rotation.y = Math.PI / 2; detail.add(o); } catch (e) { /* a thing that will not stand on a shelf */ }
      });
      sign(detail, WH ? `${sp.word.toUpperCase()} MERCH` : 'MADE HERE', css(TINT), '#ffffff', 2.4, 0.4, -hw + WALL_T + 0.07, 2.4, z0 + cols * 0.5, Math.PI / 2, { px: 512 });
      block(sx, z0 + cols * 0.5, 0.33, cols * 0.5 + 0.2, 2.0, 'shelf');
      const [ax, az] = Wd(sx + 1.3, z0 + cols * 0.5);
      amenities.push({ x: ax, z: az, y: G + FLOOR, r: 2.2, label: WH ? `${Wk.emoji} Press E — what comes through here` : `${Wk.emoji} Press E — what is made here`, use: () => api.toast(WH ? `${Wk.emoji} ${mine.length} different ${sp.word} things are sold in the game: ${sp.kinds || 'shirts, caps, hoodies, models, posters and helmets'}. Each is made at its works in Houston, comes here on ${HUBS[sp.hub].truck}, and only then goes out to the shops and to your door.` : `${Wk.emoji} ${Wk.name} makes ${Wk.blurb}: ${mine.length} different things for the shops and for online orders. ${Wk.needs.length ? `It needs ${Wk.needs.map((m) => MATERIALS[m].name.toLowerCase()).join(', ')}, all from the ships at Galveston.` : 'A Paddock Pass needs no material at all: it is the only thing that does not.'} ${car.emoji} ${car.name} takes it to the shops every night.`, 11000) });
    }
    const pm = new THREE.Mesh(mergeParts(P), PART_MAT); pm.castShadow = false; pm.receiveShadow = true; detail.add(pm);
    detail.add(new THREE.Mesh(mergeParts(lit), LIT_MAT), new THREE.Mesh(mergeParts(glow), GLOW_MAT));
    // the goods on the belt (they move while the works have their materials)
    if (!WH) { const n = small ? 5 : 16, geo = B(0.42, 0.3, 0.42), mat = new THREE.MeshStandardMaterial({ roughness: 0.7 }), im = new THREE.InstancedMesh(geo, mat, n); const c = new THREE.Color(), cols = [TINT, 0xf4f4f2, 0xb9925e, 0xb9925e];
      for (let i = 0; i < n; i++) im.setColorAt(i, c.set(cols[i % cols.length])); im.frustumCulled = false; detail.add(im); belt.mesh = im; belt.n = n; moveBelt(0); }
    // a beacon over the line: green running, red stopped
    if (!WH) { beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0x30d158, toneMapped: false })); beacon.position.set(xBelt0 - 0.3, FLOOR + 2.3, zBelt); detail.add(beacon); }
    if (!WH) { const post = new THREE.Mesh(B(0.08, 2.2, 0.08), PART_MAT); post.geometry = mergeParts([{ geo: B(0.08, 2.2, 0.08), color: 0x70767c, x: xBelt0 - 0.3, y: FLOOR + 1.1, z: zBelt }]); detail.add(post); }
    // the people: a foreman by the door, hands on the line and at packing, one by the bays
    const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b], HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c], rw = mulberry32(id.length * 131 + 3);
    const person = (x, z, face, look, talk) => { const rig = makeRig(); dressRig(rig, { skin: SKIN[Math.floor(rw() * 4)], hair: HAIR[Math.floor(rw() * 4)], shoes: 0x1c1c20, shortSleeve: true, pants: 0x2b3a55, ...look }); rig.root.scale.setScalar(0.63); const h = new THREE.Group(); h.add(rig.root); h.position.set(x, FLOOR, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0); detail.add(h); workers.push({ rig, h });
      if (talk) { const [ax, az] = Wd(x, z); amenities.push({ x: ax, z: az, y: G + FLOOR, r: 1.8, label: talk[0], use: talk[1] }); } };
    const vest = { shirt: 0xf2c21c, hatStyle: 'cap', hatColor: TINT };
    person(xP + (WH ? 2.0 : 2.4), hd - (WH ? 2.4 : 3.4), Math.PI, { shirt: TINT, hatStyle: 'cap', hatColor: 0xf4f4f2 }, ['💬 Press E — talk to the foreman', () => api.toast(foremanWords(), 11000)]);
    line.forEach((k, i) => { if (i % 2 === 0 || small) person(x0 + i * step + 0.6, zLine + 2.2, Math.PI, vest); });
    if (!WH) person(xBelt1 - 1.5, zBelt + 1.1, Math.PI, vest);
    if (!small) { if (WH) { person(16.6, -2.2, -Math.PI / 2, { shirt: TINT, hatStyle: 'cap', hatColor: 0x1b1b1d }); person(13.2, 9.6, Math.PI, vest); } else person(hw - 5.3, -hd + 6, Math.PI / 2, vest); person(WH ? -4.4 : -6.5, hd - (WH ? 3.4 : 4.2), -Math.PI / 2, courierLook(Wk.carrier, 1), [`${car.emoji} Press E — talk to the ${car.name} driver`, () => api.toast(driverWords(), 9000)]); }
    // the fork-lifts (gfx/warehousekit.js): pallets are moved by fork-lift (the owner, 9 Dec 2026). In a works one carries
    // each pallet of material from the trailer at Receiving to the bays; in the warehouse one puts away and one picks.
    if (!small) {
      const PI = Math.PI, run = (start, steps, o = {}) => lifts.push(createForkliftRun({ parent: detail, y: FLOOR + 0.03, start, steps, tint: TINT, toWorld: Wd, yaw0: ry, addBlocker, topY: G + 2.3, botY: G - 1, look: { shirt: 0xf2c21c, hatStyle: 'cap', hatColor: TINT }, ...o }));
      if (WH) {
        run({ x: 5, z: 10.6, yaw: 0, lift: 0.05 }, [['wait', 2], ['load', true], ['lift', 0.25], ['back', 5, 4], ['turn', PI / 2], ['go', 10.48, 4], ['turn', PI], ['go', 10.48, -2.45], ['lift', 1.97], ['wait', 0.6], ['load', false], ['back', 10.48, -0.9], ['lift', 0.05], ['back', 10.48, 4], ['turn', -PI / 2], ['go', 5, 4], ['turn', 0], ['go', 5, 10.6]]);
        run({ x: -2.08, z: -2.45, yaw: PI, lift: 0.05 }, [['wait', 2], ['load', true], ['lift', 0.25], ['back', -2.08, 4.5], ['turn', -PI / 2], ['go', -7.5, 4.5], ['turn', 0], ['go', -7.5, 10.6], ['lift', 0.05], ['load', false], ['wait', 1], ['back', -7.5, 4.5], ['turn', PI / 2], ['go', -2.08, 4.5], ['turn', PI], ['go', -2.08, -2.45]], { phase: 0.35, color: 0xd8dadc });
      } else {
        const bz0 = bays.length ? bays[0].z : -9.8;
        run({ x: 5, z: 10.6, yaw: 0, lift: 0.05 }, [['wait', 2], ['load', true], ['lift', 0.25], ['back', 5, 4], ['turn', PI / 2], ['go', 12.6, 4], ['turn', PI], ['go', 12.6, bz0], ['turn', PI / 2], ['lift', 0.05], ['load', false], ['wait', 1], ['turn', 0], ['go', 12.6, 4], ['turn', -PI / 2], ['go', 5, 4], ['turn', 0], ['go', 5, 10.6]]);
      }
    }
    if (WH) {
      // pallet racking: one run against the back wall, a double run in front of it; a wrapped pallet in most places
      const racks = [[-12.1, 'back rack'], [-6.65, null], [-5.55, 'rack']], XC = 5.6, BAYS = 8, rr = mulberry32(4416), spots = [];
      for (const [rz] of racks) { const m = new THREE.Mesh(rackGeometry(BAYS), PART_MAT); m.position.set(XC, FLOOR, rz); detail.add(m); }
      block(XC, -12.1, BAYS * 1.4 + 0.1, 0.55, 5.2, 'back rack'); block(XC, -6.1, BAYS * 1.4 + 0.1, 1.1, 5.2, 'rack');
      for (const [rz] of racks) for (let k = 0; k < BAYS; k++) for (const dx of [-0.68, 0.68]) for (const y of [0, 1.9, 3.7]) {
        const x = XC - BAYS * 1.4 + (k + 0.5) * 2.8 + dx;
        if (rz === -5.55 && ((Math.abs(x - 10.48) < 0.1 && y === 1.9) || (Math.abs(x + 2.08) < 0.1 && y === 0))) { rr(); continue; }       // (the two places the fork-lifts work)
        if (rr() < 0.84) spots.push([x, y, rz]);
      }
      const im = new THREE.InstancedMesh(rackPalletGeometry(), PART_MAT, spots.length), M4 = new THREE.Matrix4(), c = new THREE.Color(), cols = [0xdc0000, 0xdc0000, 0xcfa978, 0xf4f4f2, 0x26272b, 0xffd400, 0xcfa978];
      spots.forEach(([x, y, z], i) => { M4.makeTranslation(x, FLOOR + y + 0.02, z); im.setMatrixAt(i, M4); im.setColorAt(i, c.set(cols[Math.floor(rr() * cols.length)])); });
      im.frustumCulled = false; detail.add(im);
      // pallets waiting on the floor by the doors
      for (const [x, z] of [[14.2, 8.2], [15.7, 8.2], [14.2, 6.6], [0.6, 10.9], [2.0, 10.9]]) { const pm2 = cartonPallet(TINT); pm2.position.set(x, FLOOR + 0.02, z); detail.add(pm2); block(x, z, 0.62, 0.52, 1.35, 'pallet'); }
      // the team's car on show by the visitors' door, on a low stand (sp.show: { make(), label, words })
      if (sp.show) { const car = sp.show.make(); car.position.set(-11.8, FLOOR + 0.16, 7); detail.add(car);
        add(B(2.5, 0.15, 6.3), 0x1b1c1f, -11.8, 0.075, 7); block(-11.8, 7, 1.25, 3.15, 1.1, 'show car');
        const [ax, az] = Wd(-11.8, 7); amenities.push({ x: ax, z: az, y: G + FLOOR, r: 3.4, label: sp.show.label, use: () => api.toast(sp.show.words, 9000) }); }
      sign(detail, `ALL ${sp.word.toUpperCase()} MERCH COMES THROUGH HERE`, css(TINT), '#ffffff', 17, 0.9, XC, 6.7, -hd + WALL_T + 0.07, 0, { px: 2048 });
    }
    // the live board on the wall by the door
    { const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const bw = small ? 3.6 : 5.2, bh = bw * 0.625, m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      const bz = small ? 3.6 : 6.4; m.position.set(-hw + WALL_T + 0.08, FLOOR + 2.3, bz); m.rotation.y = Math.PI / 2; detail.add(m); board = { c, tex, t: 0 };
      const [ax, az] = Wd(-hw + 1.8, bz); amenities.push({ x: ax, z: az, y: G + FLOOR, r: 2.4, label: '📋 Press E — read the works board', use: () => api.toast(api.boardText(id), 12000) }); }
    drawBoard(); refresh(true);
  }
  function moveBelt(dt) {
    if (!belt.mesh) return;
    belt.t += dt * 0.55; const L = xBelt0 - xBelt1, m = new THREE.Matrix4();
    for (let i = 0; i < belt.n; i++) { const u = ((i / belt.n + belt.t / L) % 1 + 1) % 1; m.makeTranslation(xBelt0 - u * L, FLOOR + 1.08, zBelt); belt.mesh.setMatrixAt(i, m); }
    belt.mesh.instanceMatrix.needsUpdate = true;
  }
  const dryNow = () => Wk.needs.filter((m) => api.chain.shortage(m, api.now(), 'works'));
  let lastDry = '';
  function refresh(force) {
    const dry = dryNow(), key = dry.join();
    if (!force && key === lastDry) return; lastDry = key;
    for (const b of bays) { const e = dry.includes(b.mat); b.pile.visible = !e; b.empty.visible = e; b.lamp.material.color.set(e ? 0xff3b30 : 0x30d158); }
    if (beacon) beacon.material.color.set(dry.length ? 0xff3b30 : 0x30d158);
    drawBoard();
  }
  function drawBoard() {
    if (!board) return;
    const g = board.c.getContext('2d'), T = api.now(), rows = api.chain.board(T).filter((r) => Wk.needs.includes(r.m));
    g.fillStyle = '#101418'; g.fillRect(0, 0, 1024, 640); g.fillStyle = css(TINT); g.fillRect(0, 0, 1024, 96);
    g.fillStyle = '#fff'; g.font = '800 50px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText(Wk.name.toUpperCase(), 28, 50);
    g.textAlign = 'right'; g.font = '700 40px "Segoe UI", Verdana, sans-serif'; g.fillText(`Day ${Math.floor(T / 24) + 1} · ${fmtHour(T)}`, 996, 50); g.textAlign = 'left';
    if (sp.boardLines) { sp.boardLines(T, api).forEach(([t, col, big], i) => { g.fillStyle = col || '#e8eaed'; g.font = `${big ? 800 : 600} ${big ? 46 : 34}px "Segoe UI", Verdana, sans-serif`; g.fillText(t, 28, 150 + i * 62); }); board.tex.needsUpdate = true; return; }
    if (!rows.length) { g.fillStyle = '#30d158'; g.font = '800 54px "Segoe UI", Verdana, sans-serif'; g.fillText('PADDOCK PASSES', 28, 190); g.fillStyle = '#e8eaed'; g.font = '600 38px "Segoe UI", Verdana, sans-serif'; g.fillText('No material needed. Never out of stock.', 28, 260); g.fillText('Sent by USPS to the Four Seasons mail room.', 28, 320); }
    const rh = Math.min(104, 470 / Math.max(1, rows.length));
    rows.forEach((r, i) => {
      const y = 110 + i * rh, M = MATERIALS[r.m], dry = api.chain.shortage(r.m, T, 'works');
      g.fillStyle = i % 2 ? '#161b21' : '#1b2129'; g.fillRect(0, y, 1024, rh - 6);
      g.fillStyle = '#e8eaed'; g.font = `700 ${Math.min(40, rh * 0.42)}px "Segoe UI", Verdana, sans-serif`; g.fillText(M.name.toUpperCase(), 28, y + rh * 0.3);
      g.fillStyle = dry ? '#ff453a' : '#30d158'; g.textAlign = 'right'; g.fillText(dry ? 'EMPTY' : 'IN STOCK', 996, y + rh * 0.3); g.textAlign = 'left';
      g.fillStyle = '#9aa4b0'; g.font = `500 ${Math.min(30, rh * 0.3)}px "Segoe UI", Verdana, sans-serif`;
      g.fillText(`${r.ship.name}: ${r.ship.late && T < r.ship.atWorks ? 'LATE, ' : ''}${r.state === 'late' ? 'still at sea, docks' : r.state}${r.state === 'delivered' ? ' ' + fmtHour(r.when) : ' · ' + (r.state === 'on the road' ? 'here ' : r.state === 'unloading' ? 'leaves the dock ' : 'docks ') + fmtWhen(r.when, T)}`, 28, y + rh * 0.72);
    });
    g.fillStyle = '#9aa4b0'; g.font = '500 28px "Segoe UI", Verdana, sans-serif'; g.fillText(`Goods leave with ${car.name} for the shops at 1:00 AM every night.`, 28, 612);
    board.tex.needsUpdate = true;
  }
  function bayWords(mat) {
    const M = MATERIALS[mat], T = api.now(), s = api.chain.shortage(mat, T, 'works'), r = api.chain.board(T).find((x) => x.m === mat);
    if (s) return `${M.emoji} The ${M.name.toLowerCase()} bay is EMPTY. The ${s.name} is late (${s.why}): it docks at Galveston ${fmtWhen(s.arr, T)} and the ${M.haul === 'train' ? 'train' : M.haul === 'tesla' ? 'Volt Motors Semi' : 'diesel truck'} gets here about ${fmtWhen(s.atWorks, T)}. Until then nothing made of it can be made.`;
    return `${M.emoji} ${M.name}: in stock. It came on the ${M.ship} to the Galveston cargo dock and on here by ${M.haul === 'train' ? 'freight train' : M.haul === 'tesla' ? 'Volt Motors Semi' : 'diesel truck'}. Next ship: ${r ? r.state + (r.state === 'delivered' ? '' : ', ' + fmtWhen(r.when, T)) : 'tomorrow'}.`;
  }
  function foremanWords() {
    const dry = dryNow();
    if (sp.words) return sp.words(api.now(), api);
    if (!Wk.needs.length) return `💬 "Welcome to the ${Wk.name}! Every TX Speedway Paddock Pass is printed and laminated right here. A pass needs no material from the ships, so we never run out. USPS takes them to the Four Seasons mail room."`;
    if (dry.length) return `💬 "Bad day: the line has stopped. We are out of ${dry.map((m) => MATERIALS[m].name.toLowerCase()).join(' and ')} because the ship is late. The shops will be out of our things until it comes in. Read the board for the times."`;
    return `💬 "Welcome to ${Wk.name}! We make ${Wk.blurb}. The ${Wk.needs.map((m) => MATERIALS[m].name.toLowerCase()).join(', ')} come${Wk.needs.length > 1 ? '' : 's'} in at Receiving, the line makes the goods, and ${car.name} takes them to every shop at 1 AM. Order online and we make yours straight away."`;
  }
  function driverWords() {
    const T = api.now(), h = T % 24, to = h < 1 ? 1 - h : 25 - h;
    return `${car.emoji} "${car.name}. I load here all day and leave for the shops at 1:00 AM, ${to < 1 ? 'in a few minutes' : 'in about ' + Math.round(to) + ' hours'}. Online orders go out as soon as they are packed."`;
  }

  const [cx, cz] = Wd(0, 0), [doorX, doorZ] = Wd(xP, hd + 2.2), [inX, inZ] = Wd(xP, hd - 1.6);
  // the pass reader at the door
  { const [ax, az] = Wd(xP + 1.1, hd + 1.0);
    amenities.push({ x: ax, z: az, y: G + FLOOR, r: 2.0, get label() { return api.access() ? `🪪 ${Wk.name}: your ${api.access() === 'promo' ? 'promo code' : 'Warehouse Pass'} opens the door. Walk in.` : `🪪 Press E — buy the Warehouse Pass · ${WAREHOUSE_PASS_PRICE}🪙 (once, for ever)`; }, use: () => api.buyPass() }); }
  let warned = 0;
  function update(dt, px, pz, player) {
    const d = Math.hypot(px - cx, pz - cz);
    if (d < BUILD_R && !built) fitOut();
    const show = built && d < SHOW_R;
    if (detail.visible !== show) detail.visible = show;
    warned = Math.max(0, warned - dt);
    // nobody without a pass gets past the door
    if (player && d < 40) {
      const P = player.group.position, dx = P.x - gx, dz = P.z - gz, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
      if (Math.abs(lx) < hw - 0.3 && Math.abs(lz) < hd - 0.3 && Math.abs(P.y - (G + FLOOR)) < 3 && !api.access()) {
        P.set(doorX, G + 0.1, doorZ); if (player.vel) player.vel.set(0, 0, 0);
        if (warned <= 0) { warned = 5; api.toast(`⛔ Beep! The ${Wk.name} door needs a Warehouse Pass. Press E at the reader by the door: ${WAREHOUSE_PASS_PRICE} coins, once, and it is yours for ever.`, 7000); }
      }
    }
    if (!show) return;
    if (!dryNow().length) moveBelt(dt);
    for (const f of lifts) f.update(dt, !dryNow().length);
    if (board) { board.t += dt; if (board.t > 4) { board.t = 0; refresh(false); drawBoard(); } }
  }
  return { id, def: Wk, root, x: cx, z: cz, r: Math.max(W, D) / 2 + 6, door: { x: doorX, z: doorZ }, inside: { x: inX, z: inZ }, amenities, update, foot, lifts, fitOut: () => { if (!built) fitOut(); }, refresh: () => refresh(true), G, sp };
}

// ------------------------------------------------------------------ the Houston district's ground: the street, the yard
function buildDistrict(scene) {
  const G = SUPPLY_G, x0 = 2943, x1 = 3097, z0 = 1196, z1 = 1270, SZ = WORKS_STREET_Z;
  const quad = (ax, az, bx, bz, kind, lift, tint) => {
    const tile = GROUND_TILE[kind], c = new THREE.Color(tint), pos = [], uv = [], col = [];
    for (const [wx, wz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) { pos.push(wx, G + lift, wz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
    const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; scene.add(m);
  };
  // paved: the two courts, the yard between the east pair and the street, the street itself
  quad(2968, 1208, 2993, SZ - 6, 'asphalt', 0.06, 0x5d6066);
  quad(3020, 1236, x1, SZ - 6, 'asphalt', 0.06, 0x5d6066);
  quad(3046, z0, 3070, 1236, 'asphalt', 0.06, 0x5d6066);
  quad(2965, SZ - 6, x1, SZ + 6, 'asphalt', 0.07, 0x54575c);
  const P = [], add = (geo, color, x, y, z) => P.push({ geo, color, x, y: G + y, z });
  // Works Street: a yellow centre line, white edge lines, a STOP bar at the east end where it meets the freeway
  for (let x = 2968; x < x1 - 4; x += 6) add(B(3, 0.012, 0.14), 0xe7c63e, x, 0.085, SZ);
  for (const s of [1, -1]) add(B(x1 - 2965 - 2, 0.012, 0.12), 0xf2f2ee, (2965 + x1) / 2, 0.085, SZ + s * 5.4);
  add(B(0.4, 0.012, 4.6), 0xf2f2ee, x1 - 2.5, 0.085, SZ + 2.7);
  // the yard: two long bays for whole rigs, six short ones for vans
  for (let k = 0; k <= 2; k++) add(B(24, 0.012, 0.12), 0xf2f2ee, 3033, 0.075, 1238.2 + k * 4.2);
  for (let k = 0; k <= 6; k++) add(B(0.12, 0.012, 7), 0xf2f2ee, 3074 + k * 3.6, 0.075, 1241.5);
  for (const [lx, lz] of [[2980.5, 1206], [2980.5, SZ + 7.4], [3017, SZ + 7.4], [3058, 1198.5], [3071.5, 1238.5], [3046, SZ - 7.4], [3091, SZ + 7.4], [3094, 1237.5]]) { add(CY(0.1, 0.14, 9.5, 10), 0x5b6068, lx, 4.75, lz); add(B(1.6, 0.14, 0.4), 0x5b6068, lx, 9.5, lz); add(B(0.6, 0.1, 0.34), 0xfff6e0, lx + 0.5, 9.4, lz); addLamp(lx + 0.5, G + 9.3, lz, { ground: G + 0.1 }); addBlocker(lx, lz, 0, 0.2, 0.2, G + 9.5); }
  const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.receiveShadow = true; scene.add(m);
  // the district's name where the street meets the freeway, and at the far end
  for (const [sx, sz, ry] of [[x1 - 2.6, SZ - 9.5, -Math.PI / 2], [2967, SZ + 8.2, Math.PI / 2]]) {
    const g = new THREE.Group(); g.position.set(sx, G, sz); scene.add(g);
    const pp = [{ geo: B(0.2, 3.2, 0.2), color: 0x4a5057, x: 0, y: 1.6, z: -2.0 }, { geo: B(0.2, 3.2, 0.2), color: 0x4a5057, x: 0, y: 1.6, z: 2.0 }, { geo: B(0.16, 1.5, 4.4), color: 0x23262b, x: 0, y: 2.6, z: 0 }];
    g.add(new THREE.Mesh(mergeParts(pp), PART_MAT));
    sign(g, 'HOUSTON WORKS', '#23262b', '#ffd23b', 4.2, 0.7, ry > 0 ? 0.09 : -0.09, 2.95, 0, ry, { px: 1024 }); sign(g, 'where the things you buy are made', '#23262b', '#ffffff', 4.2, 0.4, ry > 0 ? 0.09 : -0.09, 2.3, 0, ry, { px: 1024 });
    addBlocker(sx, sz, 0, 0.2, 2.3, G + 3.4);
  }
  // the Houston Truck Depot south of the street (cargodock.js TRUCK_DEPOT): the supply chain's own 18-wheelers stand
  // here between runs. Ten drive-through bays (nose to the street), the way in down the east side, lamps and its name.
  {
    const D = TRUCK_DEPOT, Q = [], put = (geo, color, x, y, z) => Q.push({ geo, color, x, y: G + y, z });
    quad(D.x0, D.z0, D.x1, D.z0 + 8, 'asphalt', 0.06, 0x5d6066); quad(D.x0 + 4.5, D.z0 + 8, D.x1, D.z1, 'asphalt', 0.06, 0x5d6066);   // (cut back on the west: the ground falls to the railway there)
    for (let k = 0; k <= D.bays; k++) put(B(0.12, 0.012, 30), 0xf2f2ee, D.bayX(k) - 2, 0.075, D.kingZ + 4);                 // bay lines
    for (let k = 0; k < D.bays; k++) put(B(1.6, 0.012, 0.3), 0xe7c63e, D.bayX(k), 0.075, D.z0 + 3.2);                        // a stop bar before the street
    put(B(0.12, 0.012, D.laneZ - D.z0 - 6), 0xf2f2ee, D.laneX - 2.4, 0.075, (D.z0 + D.laneZ) / 2 - 1);                       // the way in
    for (const [lx, lz] of [[D.x0 + 1.5, D.z0 + 4], [D.x0 + 2.8, D.z0 + 24], [3070, D.z1 + 1.2], [D.x1 - 1.5, D.z1 + 1.2], [D.x1 + 1.1, D.z0 + 24]]) {
      put(CY(0.1, 0.14, 9.5, 10), 0x5b6068, lx, 4.75, lz); put(B(1.6, 0.14, 0.4), 0x5b6068, lx, 9.5, lz); put(B(0.6, 0.1, 0.34), 0xfff6e0, lx + 0.5, 9.4, lz); addLamp(lx + 0.5, G + 9.3, lz, { ground: G + 0.1 }); addBlocker(lx, lz, 0, 0.2, 0.2, G + 9.5);
    }
    scene.add(new THREE.Mesh(mergeParts(Q), PART_MAT));
    const g = new THREE.Group(); g.position.set(D.x0 + 2.6, G, D.z0 + 1.4); scene.add(g);
    g.add(new THREE.Mesh(mergeParts([{ geo: B(0.2, 3.2, 0.2), color: 0x4a5057, x: -2.0, y: 1.6, z: 0 }, { geo: B(0.2, 3.2, 0.2), color: 0x4a5057, x: 2.0, y: 1.6, z: 0 }, { geo: B(4.4, 1.5, 0.16), color: 0x23262b, x: 0, y: 2.6, z: 0 }]), PART_MAT));
    sign(g, 'HOUSTON TRUCK DEPOT', '#23262b', '#ffd23b', 4.2, 0.7, 0, 2.95, -0.09, Math.PI, { px: 1024 }); sign(g, 'home of the supply chain trucks', '#23262b', '#ffffff', 4.2, 0.4, 0, 2.3, -0.09, Math.PI, { px: 1024 });
    addBlocker(D.x0 + 2.6, D.z0 + 1.4, 0, 2.3, 0.2, G + 3.4);
  }
  // waiting in the yard: one of each kind of truck, nose to the east, and the three carriers' vans
  const yard = [];
  const t1 = buildSemi({ kind: 'tesla', trailer: 'container', fixed: true, lod: true, livery: { color: 0x1f4e79, text: 'GULF LINES', fg: '#ffffff', bg: '#1f4e79' } }); t1.group.position.set(3036.5, G + 0.07, 1240.3); t1.group.rotation.y = Math.PI / 2; scene.add(t1.group); yard.push(['Volt Motors Semi', 3033, 1240.3, 11.6, 1.4]);
  const t2 = buildSemi({ kind: 'diesel', trailer: 'van', fixed: true, lod: true, color: 0x1f4e79, accent: 0xf2f2f2, livery: { color: 0xf4f4f2, text: 'TEXAS FREIGHT', fg: '#b3121b', stripe: '#b3121b' } }); t2.group.position.set(3036.2, G + 0.07, 1244.5); t2.group.rotation.y = Math.PI / 2; scene.add(t2.group); yard.push(['diesel truck', 3033, 1244.5, 12.0, 1.4]);
  ['gofo', 'fedex', 'usps'].forEach((c, i) => { const v = buildCarrierVan(c, { fixed: true }); v.position.set(3075.8 + i * 7.2, G + 0.07, 1241.5); v.rotation.y = Math.PI; scene.add(v); yard.push([c + ' van', 3075.8 + i * 7.2, 1241.5, 1.1, 2.9]); });
  for (const [, x, z, hx, hz] of yard) addBlocker(x, z, 0, hx, hz, G + 4.1);
  return { yard, box: [x0, z0, x1, z1] };
}

// ------------------------------------------------------------------ the whole thing
export function createSupplyWorks(env) {
  const { scene } = env, toast = (m, t) => env.toast && env.toast(m, t);
  const chain = createSupplyChain({});
  // ---- the chain's clock: game days counted here (the sky's clock only knows the hour) ----
  const KEY = 'tcnm_supply_v1';
  let st = { day: 0, last: null, bought: {}, night: -1 };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s.day === 'number') st = { day: s.day, last: s.last ?? null, bought: s.bought || {}, night: s.night ?? -1 }; } catch (e) { /* a fresh start */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* this visit only */ } };
  let T = 0, saveT = 0, fake = null;                     // fake: a test's own clock (setDay(d, clock)); setDay(d) hands the clock back
  function tick() {
    const c = fake != null ? fake : env.clockT ? env.clockT() : 0.3;
    if (st.last != null && c < st.last - 0.5) st.day++;                 // the clock went past midnight
    else if (st.last != null && c > st.last + 0.5 && st.day > 0) st.day--;   // (set back across midnight)
    st.last = c; T = (st.day + c) * 24;
    const n = chain.nightOf(T); if (n !== st.night) { st.night = n; st.bought = {}; save(); }      // the night vans have been: shelves are full again
  }
  tick();
  const now = () => T;
  const owns = (id) => !!(env.owns && env.owns(id));
  const access = () => (promoOn() || (env.promoOn && env.promoOn()) ? 'promo' : owns(WAREHOUSE_PASS) ? 'pass' : null);
  const api = { chain, now, access, toast, boardText, buyPass };

  buildDistrict(scene);
  const works = {};
  for (const [id, sp] of Object.entries({ ...WORKS_SITES, ...(env.sites || {}) })) works[id] = buildWorks(scene, id, sp, api);
  // the Rosso Racing Warehouse near San Antonio and the Blue Pink Racing Warehouse near Aspen: hubs, not works (not in WORKS, so no ship or
  // freight yard is tied to them). Each says what of its team's merch is short.
  for (const H of HUB_SITES) {
    let _hm = null, _hmN = -1;
    const hubMats = () => { const n = Object.keys(SHOP_ITEMS).length; if (_hm && n === _hmN) return _hm; _hmN = n; const set = new Set(); for (const x of Object.values(SHOP_ITEMS)) { const r = recipeOf(x); if (r.hub === H.hub && !r.exempt) for (const m of r.needs) set.add(m); } return (_hm = [...set]); };
    const hubShort = () => hubMats().map((m) => chain.shortage(m, T, 'shops') || chain.shortage(m, T - HOURS.hub, 'shops')).filter(Boolean);
    const truck = HUBS[H.hub].truck;
    works[H.hub] = buildWorks(scene, H.hub, { ...H,
      boardLines: () => { const sh = hubShort(), h = T % 24;
        return [[`All ${H.word} merch comes through here.`, '#ffd23b', true], ['Made at the works in Houston', null], [H.via, null], ['then to the shops and to your door.', null],
          [`${H.truckFrom}: 12:00 AM (${h < 1 ? 'unloading now' : 'tonight'})`, '#9aa4b0'], ['Carriers leave for the shops: 1:00 AM', '#9aa4b0'],
          sh.length ? [`LATE: ${sh[0].name}. Back ${fmtWhen(sh[0].out[1] + HOURS.hub, T)}`, '#ff453a', true] : [`All ${H.word} merch is in stock.`, '#30d158', true]]; },
      words: () => { const sh = hubShort(); return sh.length ? `💬 "${H.hello} The racks are thin today: the ${sh[0].name} is late, so the works in Houston could not make everything. When it comes in, ${truck} brings the ${H.word} merch here and it is back in the shops about ${fmtWhen(sh[0].out[1] + HOURS.hub, T)}."` : `💬 "${H.hello} This is the ${H.def.name}. Every ${H.word} thing in the game is made at the works in Houston, ${H.via.replace(/^then /, '')}: our ${H.colour} 18-wheelers. The fork-lifts put the pallets in the racks, and each night the carriers take them to the shops. Order online and yours passes through here too."`; },
    }, api);
  }
  const list = Object.values(works);

  function buyPass() {
    if (access()) { toast(`🪪 ${access() === 'promo' ? 'Your promo code opens' : 'Your Warehouse Pass opens'} every works. Walk in through the visitors' door.`, 5000); return; }
    const got = () => { if (env.give) env.give(WAREHOUSE_PASS); toast('🪪 The Warehouse Pass is yours, for ever. It opens every works: the five in Houston, the candy works near Las Vegas and the Pass Office in Aspen. Walk in!', 9000); };
    if (env.charge) env.charge('Houston Works Gate', WAREHOUSE_PASS_PRICE, got, '🪪 Warehouse Pass'); else got();
  }
  // ---- what the shops ask ----
  // null when the thing can be bought, else the words the shop says. cart: what is already in the cart (counts too)
  function itemRefusal(item, cart = []) {
    if (!item) return null;
    const inCart = cart.filter((x) => x.id === item.id).length;
    const s = chain.itemStatus(item, T, (st.bought[item.id] || 0) + inCart);
    return s.ok ? null : refusalWords(item, s, T);
  }
  const inStock = (item) => chain.itemStatus(item, T, st.bought[item.id] || 0).ok;
  function bought(items) { for (const x of items || []) if (x && x.id && !recipeOf(x).exempt) st.bought[x.id] = (st.bought[x.id] || 0) + 1; save(); }
  // an online order: seconds to wait before the usual delivery time starts, and the words for the phone
  function orderPlan(item) {
    const p = chain.orderPlan(item, T), Wk = WORKS[p.recipe.works], car = CARRIERS[p.recipe.carrier], hub = p.recipe.hub ? HUBS[p.recipe.hub] : null;
    if (p.imported) {                                   // flown in finished from another country (cargorules.js)
      const ip = p.imported, C = CARGO_CARRIERS[ip.carrier], A = airportName(ip.airport), D = DESTS[ip.center], f = ip.flight;
      return { ...p, works: Wk, carrier: car, hub: null, until: ip.atCenter, via: `Made in ${ip.origin.country} ${ip.origin.flag} · ${C.name} to ${A} · ${D.name}`,
        why: `${f ? `on ${C.name} ${f.num.replace(/^\S+ /, '')} from ${ip.origin.city}, landing ${fmtWhen(ip.land, T)}` : 'on the next freighter'}, then through the cargo hall and the ${D.name}`,
        words: `It is made in ${ip.origin.country} ${ip.origin.flag}. It comes on the next ${C.name} freighter from ${ip.origin.city}${f ? `, landing at the ${A} about ${fmtWhen(ip.land, T)}` : ''}, goes through the cargo hall, then by truck to the ${D.name}. A van brings it to you from there.` };
    }
    const mat = p.waitFor ? MATERIALS[p.waitFor.material].name.toLowerCase() : '';
    // (what goes through a hub waits there for the hub's leg before the usual delivery time starts)
    const until = hub ? p.start + HOURS.orderHub : p.waitFor ? p.start : 0, thru = hub ? `, then ${hub.truck} takes it through the ${hub.name} at ${hub.city}` : '';
    return { ...p, works: Wk, carrier: car, hub, until, via: `Made at ${Wk.name}, ${Wk.city}${hub ? ` · ${hub.name}, ${hub.city}` : ''} · ${car.name}`,
      why: p.waitFor ? `${Wk.name} is out of ${mat} until the ${p.waitFor.ship.name} comes in, about ${fmtWhen(p.start, T)}` : hub ? `on ${hub.truck} to the ${hub.name} at ${hub.city}` : '',
      words: p.waitFor ? `${Wk.name} is out of ${mat}: the ${p.waitFor.ship.name} is late (${p.waitFor.ship.why}). Yours is made when the ship's load comes in, about ${fmtWhen(p.start, T)}${thru}, then ${car.name} brings it to the Mail Room.`
        : hub ? `Made at ${Wk.name} (${Wk.city})${thru}. ${car.name} brings it to the Four Seasons Mail Room in about 30 minutes.` : `Made at ${Wk.name} (${Wk.city}) and brought by ${car.name}.` };
  }
  function boardText(id) {
    if (id && works[id] && works[id].sp.words) return '📋 ' + works[id].sp.boardLines().map((l) => l[0]).join('\n');
    const rows = chain.board(T).filter((r) => !id || WORKS[id].needs.includes(r.m));
    if (id && !rows.length) return `📋 ${WORKS[id].name}: Paddock Passes need no material and are never out of stock.`;
    return `📋 ${id ? WORKS[id].name : 'Galveston cargo dock'} · day ${Math.floor(T / 24) + 1}, ${fmtHour(T)}\n` + rows.map((r) => `${MATERIALS[r.m].emoji} ${MATERIALS[r.m].name}: ${r.short ? 'SHOPS OUT until ' + fmtWhen(r.backAt, T) : r.dry ? 'works EMPTY' : 'in stock'} · ${r.ship.name} ${r.ship.late && T < r.ship.atWorks ? 'LATE, ' : ''}${r.state === 'late' ? 'still at sea, docks' : r.state}${r.state === 'delivered' ? '' : ' ' + fmtWhen(r.when, T)}`).join('\n');
  }
  const shortNow = () => chain.board(T).filter((r) => r.short);

  let told = '';
  function update(dt, px, pz, player) {
    tick();
    saveT += dt; if (saveT > 20) { saveT = 0; save(); }
    for (const w of list) if (Math.abs(px - w.x) < 400 && Math.abs(pz - w.z) < 400) w.update(dt, px, pz, player);
    // tell the player once when a shortage starts and once when it ends
    const key = shortNow().map((r) => r.m).join();
    if (key !== told) {
      const was = told ? told.split(',') : [], is = key ? key.split(',') : [];
      const gone = is.filter((m) => !was.includes(m)), back = was.filter((m) => !is.includes(m));
      if (gone.length) { const s = chain.shortage(gone[0], T); toast(`📦 News from the docks: the ${s.name} is late (${s.why}). Shops are OUT of things made of ${gone.map((m) => MATERIALS[m].name.toLowerCase()).join(' and ')} until it comes in, about ${fmtWhen(s.out[1], T)}.`, 9000); }
      else if (back.length) toast(`📦 Back in stock! The late ${back.map((m) => MATERIALS[m].name.toLowerCase()).join(' and ')} came in and the vans have been round the shops.`, 7000);
      told = key;
    }
  }
  const near = (x, z) => { const out = []; for (const w of list) if (Math.hypot(x - w.x, z - w.z) < w.r + 4) out.push(...w.amenities); return out; };
  const places = [{ name: 'Houston Works (where things are made)', x: 3001, z: WORKS_STREET_Z }, ...list.filter((w) => w.sp.apron).map((w) => ({ name: w.sp.place, x: w.door.x, z: w.door.z }))];
  // 📦 the phone: the dock board (which ship brings what, what is short), the works and how to get in
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  registerPhoneApp({
    id: 'supply', name: 'Supply', icon: '🚢', bg: 'linear-gradient(160deg,#1f4e79,#0f8a8a)', title: '🚢 Supply Chain', live: true,
    paint(content) {
      const rows = chain.board(T), short = rows.filter((r) => r.short);
      const row = (r) => { const M = MATERIALS[r.m], bad = r.short || r.dry;
        return `<div style="padding:9px 12px;margin:6px 12px;border-radius:12px;background:#2c2c2e;border-left:5px solid ${bad ? '#ff453a' : '#30d158'};font:600 14px sans-serif">${M.emoji} ${esc(M.name)} <span style="float:right;color:${bad ? '#ff453a' : '#30d158'}">${r.short ? 'SHOPS OUT' : r.dry ? 'WORKS EMPTY' : 'in stock'}</span><br><span style="color:#aeaeb2;font-weight:500;font-size:12px">${esc(r.ship.name)}: ${r.ship.late && T < r.ship.atWorks ? 'LATE, ' : ''}${r.state === 'late' ? 'still at sea, docks' : r.state}${r.state === 'delivered' ? '' : ' ' + fmtWhen(r.when, T)}${r.short ? ` · back in the shops about ${fmtWhen(r.backAt, T)}` : ''}</span></div>`; };
      content.innerHTML = `<div style="padding:14px 14px 4px"><div style="font:700 20px sans-serif;color:#7fd6e6">Galveston cargo dock</div>
        <div style="color:#8e8e93;font-size:13px;margin-top:4px">Day ${Math.floor(T / 24) + 1}, ${fmtHour(T)}. Everything in the shops is made from what the ships bring. ${short.length ? `<b style="color:#ff453a">${short.length} material${short.length > 1 ? 's are' : ' is'} short: things made of ${short.length > 1 ? 'them' : 'it'} are out of stock until the ship comes in.</b>` : 'Every material is in stock today.'}</div></div>
        ${rows.map(row).join('')}
        <h4 style="margin:14px 14px 4px;color:#c7c7cc">The works</h4>
        ${list.map((w) => `<div style="padding:8px 12px;margin:6px 12px;border-radius:12px;background:#1c1c1e;font:600 14px sans-serif">${w.def.emoji} ${esc(w.def.name)} · ${esc(w.def.city)}<br><span style="color:#aeaeb2;font-weight:500;font-size:12px">${esc(w.def.blurb)} · ${w.def.hub ? 'the red Rosso Racing 18-wheelers bring it from the works' : w.def.needs.length ? 'needs ' + w.def.needs.map((m) => MATERIALS[m].name.toLowerCase()).join(', ') : 'needs no material'} · sent with ${esc(CARRIERS[w.def.carrier].name)}</span></div>`).join('')}
        <div style="padding:10px 14px 18px;color:#8e8e93;font-size:13px">🪪 ${access() ? 'You can walk into every works.' : `Walk in with the Warehouse Pass: ${WAREHOUSE_PASS_PRICE} coins at any works door, once, for ever.`} Press G to travel to one.</div>`;
    },
  });
  const teleports = () => places.map((p) => ({ name: p.name, state: p.state || '🏭 walk in with the Warehouse Pass' }));
  function teleport(name, spawn) { const p = places.find((q) => q.name === name); if (!p) return false; spawn(p.x, p.z); return true; }
  // footprints that must not overlap (in each works' own frame)
  function checkClear() {
    const bad = [];
    for (const w of list) for (let i = 0; i < w.foot.length; i++) for (let j = i + 1; j < w.foot.length; j++) { const a = w.foot[i], b = w.foot[j]; if (/wall|door/.test(a[0]) && /wall|door/.test(b[0])) continue; if (/trailer|tractor/.test(a[0] + b[0]) && /wall|trailer|tractor/.test(a[0]) && /wall|trailer|tractor/.test(b[0])) continue;   /* a trailer is backed up to the wall */ if (a[1] < b[3] - 0.02 && a[3] > b[1] + 0.02 && a[2] < b[4] - 0.02 && a[4] > b[2] + 0.02) bad.push(`${w.id}: ${a[0]} / ${b[0]}`); }
    return bad;
  }
  return { chain, now, access, update, near, places, teleports, teleport, works, list, itemRefusal, inStock, bought, orderPlan, boardText, buyPass, checkClear, shortNow,
    state: () => ({ ...st, T }), setDay(d, clock) { st.day = d; fake = clock == null ? null : clock; st.last = null; tick(); for (const w of list) w.refresh(); }, reset() { st = { day: 0, last: null, bought: {}, night: -1 }; save(); tick(); } };
}
