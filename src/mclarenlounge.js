// mclarenlounge.js — the McLAREN PAPAYA LOUNGE, Houston (asked for by the owner, 9 Dec 2026): "The lounge should include
// some fun areas to chill, a movie theater playing F-1 races or replays, some quick bites, a special merch store, and a
// place to eat. I also need you to put the site in place for food delivery. Once the food is delivered here people will
// chop it up and then cook it in the kitchen. Once the food is cooked they take it out to you. The price to get the
// membership for entry is 2,000 dollars. Then you get a Papaya Racing app to track anything Papaya Racing, buy merch online, or
// book reservations."
//
// Where: the open land just north of downtown Houston, facing the north street (z 1350) across from the downtown
// blocks, x 2732..2868, z 1288..1339, levelled at 2.7 m (route.js FIELD_LEVELS 'mclaren'). One storey, 6.2 m, papaya
// glass front on the street, an anthracite box with a papaya band and the name lit. The service yard and loading dock
// are at the east end, x 2828..2866.
//
// Inside (x west to east, the street on the south):
//   THE FOYER          (front door) the member desk: join for 2,000 coins, pick up app orders. The MCL40 on a turntable.
//                      Past the gate in the foyer's north wall you need to be a member (or BONO / the All-Lounge Pass).
//   THE CHILL ZONE     (south-west) bean bags round a papaya rug, sofas, two simulators, table football, a life-size
//                      Brick Blocks MCL40, a shelf of racing books.
//   THE PAPAYA CINEMA  (north-west) 24 recliners in four rows on risers and a 10 m screen: the live TX Speedway race when one is
//                      on (racefeed.js), Papaya Racing race replays the rest of the time.
//   QUICK BITES        (north, middle) a counter: pretzels, mini pizzas, fruit cups, smoothies, popcorn for the cinema.
//   THE PAPAYA STORE   (south, middle) lounge merch: die-casts, road car models, the papaya hoodie, caps.
//   PAPAYA GRILL       (north-east) the restaurant: 12 tables, windows over the railway. Tables by reservation (app).
//   THE KITCHEN        (south-east, glass to the street and the restaurant) the cold room, the receiving bay at the dock
//                      door, the prep table where the food is chopped, the cooking line, the pass.
//   THE LOADING DOCK   (east wall) a refrigerated truck from Texas Pantry Kitchens comes at 7 AM and 2 PM: it backs
//                      into the dock, two dock hands wheel the crates into the cold room, and the stock goes up.
//
// The food: every order is a ticket. A prep cook fetches what it needs from the cold room and chops it on the board;
// a line cook takes the bowl to the stove or grill and cooks it, then plates it on the pass; a server carries it to
// the table. When a crate runs out, that dish is off until the next truck. If the Gulf ship with flour and fresh food
// is late (supplychain.js), the truck comes without the bread, pasta and rice crates.
//
// Test hook: TCNM.mclarenLounge.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { buildStore, productBaker, makeOf, extendShop } from './shop.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { legoF1Car } from './gfx/legof1.js';
import { buildSemi } from './gfx/semitruck.js';
import { makePath } from './baggage.js';
import { lowBall } from './gfx/animals.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { registerPhoneApp } from './phone.js';
import { registerLayerPrint, layerOf, layerDecals } from './teamwear.js';

// ---------------------------------------------------------------- where it stands
export const SITE = { name: 'Papaya Racing Papaya Lounge', x0: 2732, x1: 2868, z0: 1288, z1: 1339 };
export const G = 2.7;                                                         // the levelled ground (route.js FIELD_LEVELS 'mclaren')
const FY = G + 0.3;                                                           // the floor
const HIN = 4.6;                                                              // floor to ceiling
const TOP = G + 6.2;                                                          // the roof
const BLD = { x0: 2736, x1: 2826, z0: 1298, z1: 1336 };                       // the walls
const DOOR = { xc: 2775, x0: 2772.5, x1: 2777.5, z: 1336 };                   // the glass doors on the street
const FOYER = { x0: 2766, x1: 2784, z0: 1322, z1: 1336 };
const GATE = { x0: 2773, x1: 2777, z: 1322 };                                 // the opening in the foyer's back wall
const DOCK = { x: 2826, z: 1331, w: 3.2 };                                    // the dock door in the east wall
const YARD = { x0: 2828, x1: 2866, z0: 1290, z1: 1346 };
const KERB_Z = 1346;                                                          // the north street's kerb (street z 1350 ± 4)
const NEAR_R = 300;

// ---------------------------------------------------------------- colours
const PAPAYA = 0xff8000, ANTH = 0x2b2d31, BLK = 0x17181b, BLUE = 0x47c7fc, WHT = 0xf4f4f2;
const C = {
  papaya: PAPAYA, papayaDk: 0xd96a00, anth: ANTH, black: BLK, blue: BLUE, white: WHT, steel: 0xa8aeb6, chrome: 0xc9ced4,
  concrete: 0x4a4d52, oak: 0x8a6446, walnut: 0x4a2e22, leather: 0x3a3c42, linen: 0xf3efe6, tile: 0xd8dade, plant: 0x3f6f3a,
};
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c, 0x9a9a9a];

// ---------------------------------------------------------------- membership and the app
export const MEMBER_KEY = 'tcnm_mclaren_member', APP_KEY = 'tcnm_mclaren_app', RESV_KEY = 'tcnm_mclaren_resv', ORDERS_KEY = 'tcnm_mclaren_orders';
export const MEMBERSHIP_PRICE = 2000, HOODIE_PRICE = 55;

// the papaya hoodie's prints: our own swoosh and the name on the chest, PAPAYA across the back
export function drawSwoosh(g, x, y, w, col = '#ff8000') {          // a fast papaya swoosh (the lounge's own mark)
  g.save(); g.fillStyle = col; g.beginPath();
  g.moveTo(x - w / 2, y + w * 0.12); g.quadraticCurveTo(x - w * 0.05, y - w * 0.32, x + w / 2, y - w * 0.18);
  g.quadraticCurveTo(x + w * 0.05, y - w * 0.12, x - w / 2, y + w * 0.12); g.closePath(); g.fill(); g.restore();
}
registerLayerPrint('mclaren_papaya', {
  front(g, W, H) {
    drawSwoosh(g, W * 0.73, H * 0.36, 110, '#17181b');
    g.fillStyle = '#17181b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 64px "Segoe UI", Verdana, sans-serif'; g.fillText('McLAREN', W * 0.32, H * 0.42);
    g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText('PAPAYA LOUNGE · HOUSTON', W * 0.32, H * 0.6);
  },
  back(g, W, H) {
    g.fillStyle = '#17181b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 118px "Segoe UI", Verdana, sans-serif'; g.fillText('PAPAYA', W / 2, H * 0.42);
    drawSwoosh(g, W / 2, H * 0.7, 260, '#17181b');
  },
});
export const HOODIE = {
  id: 'mclaren_papaya_hoodie', name: 'Papaya Racing Papaya Hoodie', emoji: '👕', price: HOODIE_PRICE, look: 'teamhoodie', c: PAPAYA, a: BLK,
  o: { team: 'Papaya Racing', print: 'mclaren_papaya', sleeve: PAPAYA, hoodIn: BLK, rib: BLK }, team: 'Papaya Racing', print: 'mclaren_papaya',
  layer: { kind: 'hoodie', body: PAPAYA, panel: PAPAYA, trim: BLK, sleeve: PAPAYA, hoodIn: BLK, rib: BLK },
  sub: 'Papaya Lounge exclusive · papaya with black cuffs and hood lining · wear it over any shirt', exclusive: true,
};
const f1 = (name, model, number, c, a, price, sub, helmet = 0xd9e021, ex = false) => ({ name, emoji: '🏎️', price, look: 'f1', c, a, o: { model, number, size: 0.8, helmet, style: 1 }, sub: `${ex ? 'Papaya Lounge exclusive' : 'Papaya Store · Papaya Racing app'} · ${sub}`, exclusive: ex });
const road = (name, c, a, price, sub, extra = {}, ex = false) => ({ name, emoji: '🚗', price, look: 'roadmodel', c, a, o: { type: 'super', k: 1 / 18, base: BLK, ...extra }, sub: `${ex ? 'Papaya Lounge exclusive' : 'Papaya Store · Papaya Racing app'} · 1:18 · ${sub}`, stockLook: 'box', exclusive: ex });
export const PAPAYA_STORE = {
  id: 'mclaren_lounge', name: 'THE PAPAYA STORE', col: PAPAYA, fg: '#17181b', clerk: BLK,
  blurb: 'Papaya Racing die-casts, road car models, the papaya hoodie, caps and souvenirs.',
  items: [
    f1('MCL40 · Lando Norris #1 · Lounge Edition', null, 1, PAPAYA, BLK, 180, '2026 · Lando Norris', 0xd9e021, true),
    f1('MCL40 · Oscar Piastri #81 · Lounge Edition', null, 81, PAPAYA, BLK, 180, '2026 · Oscar Piastri', 0x1e5bc6, true),
    f1('MCL40 · Lando Norris #1', null, 1, PAPAYA, BLK, 140, '2026 race car'),
    f1('MCL40 · Oscar Piastri #81', null, 81, PAPAYA, BLK, 140, '2026 race car', 0x1e5bc6),
    f1('MCL38 · Lando Norris #4', 'mcl38', 4, PAPAYA, BLK, 130, '2024 constructors\' champion car'),
    f1('MCL38 · Oscar Piastri #81', 'mcl38', 81, PAPAYA, BLK, 130, '2024 constructors\' champion car', 0x1e5bc6),
    road('Papaya Racing W1 · Papaya', PAPAYA, BLK, 140, 'the 2024 hypercar', {}, true),
    road('Papaya Racing P1 · Volcano Orange', 0xff6a00, BLK, 120, 'the 2013 hybrid hypercar'),
    road('Papaya Racing Senna · Papaya', PAPAYA, BLK, 120, 'the 2018 track car'),
    road('Papaya Racing 750S · Silver', 0xc9ced4, PAPAYA, 110, 'the supercar', { stripe: PAPAYA }),
    road('Papaya Racing Artura · Blue', 0x1e5bc6, null, 110, 'the hybrid V6'),
    road('Papaya Racing F1 · Black', BLK, null, 150, 'the 1992 legend, three seats'),
    HOODIE,
    { name: 'Papaya Racing Papaya Lounge Cap', emoji: '🧢', price: 25, look: 'f1cap', c: PAPAYA, a: BLK, sub: 'Papaya Lounge, Houston' },
    { name: 'Papaya Lounge Mug', emoji: '☕', price: 12, look: 'mug', c: PAPAYA, a: WHT, sub: 'For hot chocolate in the cinema' },
    { name: 'Papaya Teddy Bear', emoji: '🧸', price: 22, look: 'plush', c: PAPAYA, a: BLK, sub: 'A papaya bear in a team cap' },
  ],
};
extendShop({ stores: [PAPAYA_STORE] });
// the Papaya Racing app's online shop: everything from the store that is not a lounge exclusive, and four app-only things.
// Orders are picked up at the member desk (our own pickup list, ORDERS_KEY), ready about 20 game minutes later.
export const MCLAREN_ONLINE = {
  id: 'mclaren_online', name: 'McLAREN APP SHOP', col: PAPAYA, fg: '#17181b', clerk: BLK,
  blurb: 'Ordered in the Papaya Racing app, picked up at the Papaya Lounge member desk.',
  items: [
    { id: 'mclaren_norris_tee', name: 'Lando Norris #1 Tee', emoji: '👕', price: 30, look: 'shirt', c: PAPAYA, a: BLK, sub: 'Papaya Racing app only · papaya with a big 1' },
    { id: 'mclaren_piastri_tee', name: 'Oscar Piastri #81 Tee', emoji: '👕', price: 30, look: 'shirt', c: BLK, a: PAPAYA, sub: 'Papaya Racing app only · anthracite with papaya 81' },
    { id: 'mclaren_blue_cap', name: 'Papaya Racing Blue Cap', emoji: '🧢', price: 24, look: 'f1cap', c: BLUE, a: PAPAYA, sub: 'Papaya Racing app only · the blue of the team\'s old liveries' },
    { id: 'mclaren_flag', name: 'Papaya Flag', emoji: '🚩', price: 15, look: 'flag', c: PAPAYA, a: BLK, sub: 'Papaya Racing app only · wave it at TX Speedway' },
  ],
};
extendShop({ stores: [MCLAREN_ONLINE] });
export const MCLAREN_APP_ITEMS = () => [...MCLAREN_ONLINE.items, ...PAPAYA_STORE.items.filter((x) => !x.exclusive)];

// ---------------------------------------------------------------- the food
// what comes on the truck (one crate = this many portions) and what each dish needs
export const INGREDIENTS = {
  lettuce: { name: 'Lettuce', emoji: '🥬', col: 0x6fbf4a, crate: 12 },
  tomato:  { name: 'Tomatoes', emoji: '🍅', col: 0xd4241e, crate: 14 },
  onion:   { name: 'Onions', emoji: '🧅', col: 0xd9b48a, crate: 16 },
  pepper:  { name: 'Peppers', emoji: '🫑', col: 0x3f9e3a, crate: 12 },
  potato:  { name: 'Potatoes', emoji: '🥔', col: 0xc49a5a, crate: 14 },
  chicken: { name: 'Chicken', emoji: '🍗', col: 0xf0d2b4, crate: 10, cold: true },
  beef:    { name: 'Burger patties', emoji: '🥩', col: 0xa8443a, crate: 10, cold: true },
  cheese:  { name: 'Cheese', emoji: '🧀', col: 0xf2c84a, crate: 16, cold: true },
  milk:    { name: 'Milk & ice cream', emoji: '🍦', col: 0xf4f1e4, crate: 14, cold: true },
  fruit:   { name: 'Fruit', emoji: '🍓', col: 0xe8475a, crate: 14 },
  bread:   { name: 'Bread & buns', emoji: '🍞', col: 0xd9a560, crate: 16, flour: true },
  pasta:   { name: 'Pasta', emoji: '🍝', col: 0xf2d28a, crate: 14, flour: true },
  rice:    { name: 'Rice', emoji: '🍚', col: 0xf4f2ea, crate: 16, flour: true },
  corn:    { name: 'Popcorn kernels', emoji: '🌽', col: 0xf2d23a, crate: 20 },
};
export const ING_IDS = Object.keys(INGREDIENTS);
// how: 'grill' | 'pan' | 'pot' | 'fryer' | 'cold' (no cooking: put together on the pass)
export const DISHES = {
  burger:   { name: 'Papaya Burger', emoji: '🍔', price: 18, needs: ['beef', 'bread', 'lettuce', 'tomato', 'cheese', 'onion'], chop: ['lettuce', 'tomato', 'onion'], how: 'grill', desc: 'a beef patty, cheese, lettuce, tomato, a brioche bun' },
  wrap:     { name: 'Crispy Chicken Wrap', emoji: '🌯', price: 16, needs: ['chicken', 'bread', 'lettuce', 'pepper'], chop: ['chicken', 'lettuce', 'pepper'], how: 'pan', desc: 'chicken strips, peppers and lettuce' },
  pasta:    { name: 'Pasta Pomodoro', emoji: '🍝', price: 15, needs: ['pasta', 'tomato', 'onion', 'cheese'], chop: ['tomato', 'onion'], how: 'pot', desc: 'tomato sauce and a snow of cheese' },
  bowl:     { name: 'Woking Chicken & Rice', emoji: '🍛', price: 17, needs: ['chicken', 'rice', 'pepper', 'onion'], chop: ['chicken', 'pepper', 'onion'], how: 'pan', desc: 'chicken, peppers and onions on rice' },
  veggie:   { name: 'Veggie Stir-Fry', emoji: '🥗', price: 14, needs: ['pepper', 'onion', 'rice', 'lettuce'], chop: ['pepper', 'onion'], how: 'pan', desc: 'all plants, on rice' },
  fries:    { name: 'Papaya Fries', emoji: '🍟', price: 7, needs: ['potato'], chop: ['potato'], how: 'fryer', desc: 'cut here from real potatoes' },
  sundae:   { name: 'Papaya Sundae', emoji: '🍨', price: 9, needs: ['milk', 'fruit'], chop: ['fruit'], how: 'cold', desc: 'ice cream, strawberries, orange sauce' },
};
export const QUICK = {
  pretzel:  { name: 'Hot Pretzel', emoji: '🥨', price: 4, needs: ['bread'] },
  pizza:    { name: 'Mini Pizza', emoji: '🍕', price: 6, needs: ['bread', 'cheese', 'tomato'] },
  fruitcup: { name: 'Fruit Cup', emoji: '🍓', price: 4, needs: ['fruit'] },
  smoothie: { name: 'Papaya Smoothie', emoji: '🥤', price: 5, needs: ['fruit', 'milk'] },
  popcorn:  { name: 'Cinema Popcorn', emoji: '🍿', price: 3, needs: ['corn'] },
};
// the trucks: Texas Pantry Kitchens (supplyworks.js) at 7 AM and 2 PM, at the dock (game hours)
export const DELIVERIES = [7, 14];
export const CRATES_PER_TRUCK = 14;

// pure: what a dish is missing from a stock { id: portions } -> [ids]
export function missingFor(needs, stock) { return needs.filter((i) => !(stock[i] > 0)); }
// pure: the crates a truck brings: all ingredients, the flour ones left behind when the ship with flour is late
export function truckLoad(short) { return ING_IDS.filter((i) => !(short && INGREDIENTS[i].flour)); }

// ---------------------------------------------------------------- little helpers
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SPH = (r, n = 10) => lowBall(r, n);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbfd3dc, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const LINING_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
const FLOOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x303030 });
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const fmtH = (h) => { h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.floor((h - hh) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`; };
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function nameTex() {
  return canvasTex(2048, 256, (g, W, H) => {
    g.fillStyle = '#ff8000'; g.fillRect(0, 0, W, H);
    drawSwoosh(g, 160, H / 2 + 10, 220, '#17181b');
    g.fillStyle = '#17181b'; g.textAlign = 'left'; g.textBaseline = 'middle'; let fs = 132; g.font = `italic 900 ${fs}px "Segoe UI", Verdana, sans-serif`;
    while (g.measureText('McLAREN PAPAYA LOUNGE').width > W - 300 - 300 && fs > 60) { fs -= 4; g.font = `italic 900 ${fs}px "Segoe UI", Verdana, sans-serif`; }   // stops short of HOUSTON
    g.fillText('McLAREN PAPAYA LOUNGE', 300, H / 2 + 6);
    g.fillStyle = '#ffffff'; g.font = 'bold 50px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'right'; g.fillText('HOUSTON', W - 50, H / 2 + 8);
  });
}

// one dish on its plate (a part list in the plate's frame, y up from the table top). k: 1 full, 0 eaten
export function dishParts(id, k = 1) {
  const P = [], s = Math.max(0, Math.min(1, k)), plate = (r = 0.14, col = WHT) => P.push({ geo: CY(r, r * 0.8, 0.018, 24), color: col, y: 0.009 }, { geo: CY(r * 0.98, r * 0.98, 0.004, 24), color: 0xe9e6df, y: 0.019 });
  const on = (n) => Math.round(n * s);
  switch (id) {
    case 'burger': plate(0.14); if (s > 0) { const q = Math.sqrt(s); P.push({ geo: CY(0.06 * q, 0.065 * q, 0.03, 18), color: 0xd9a560, y: 0.035 }, { geo: CY(0.064 * q, 0.064 * q, 0.022, 18), color: 0x6b3a22, y: 0.06 }, { geo: B(0.13 * q, 0.005, 0.13 * q), color: 0xf2c84a, y: 0.073, ry: 0.78 }, { geo: CY(0.066 * q, 0.066 * q, 0.006, 18), color: 0x6fbf4a, y: 0.078 }, { geo: CY(0.05 * q, 0.05 * q, 0.006, 14), color: 0xd4241e, y: 0.084 }, { geo: SPH(0.062 * q, 12), color: 0xd9a560, y: 0.09, sy: 0.55 }); } for (let i = 0; i < on(8); i++) P.push({ geo: B(0.012, 0.012, 0.07), color: 0xf2c24a, x: 0.075 + (i % 3) * 0.015, y: 0.03 + Math.floor(i / 3) * 0.012, z: -0.03 + (i % 4) * 0.02, ry: i * 0.5 }); break;
    case 'wrap': plate(0.14); for (let i = 0; i < on(2); i++) P.push({ geo: CY(0.035, 0.035, 0.12, 14), color: 0xe8cf9a, x: -0.04 + i * 0.08, y: 0.045, rz: Math.PI / 2, ry: 0.4 }, { geo: CY(0.03, 0.03, 0.005, 14), color: 0x6fbf4a, x: -0.04 + i * 0.08 + 0.055, y: 0.045, rz: Math.PI / 2, ry: 0.4 }); break;
    case 'pasta': P.push({ geo: CY(0.15, 0.12, 0.016, 24), color: WHT, y: 0.008 }); if (s > 0) { const q = Math.sqrt(s); P.push({ geo: CY(0.08 * q, 0.095 * q, 0.03, 20), color: 0xf2d28a, y: 0.03 }, { geo: SPH(0.04 * q, 10), color: 0xd4241e, y: 0.05, sy: 0.45 }, { geo: CY(0.03 * q, 0.03 * q, 0.004, 12), color: 0xf6f0d8, y: 0.062 }); } break;
    case 'bowl': case 'veggie': P.push({ geo: CY(0.1, 0.06, 0.07, 20), color: id === 'bowl' ? BLK : WHT, y: 0.035 }); if (s > 0) { P.push({ geo: CY(0.088, 0.088, 0.006, 20), color: 0xf4f2ea, y: 0.03 + 0.04 * s }); for (let i = 0; i < 9; i++) P.push({ geo: B(0.018, 0.012, 0.018), color: [0x3f9e3a, 0xd9b48a, id === 'bowl' ? 0xe0b78a : 0xd4241e][i % 3], x: Math.cos(i * 0.7) * 0.05 * ((i % 3) / 3 + 0.4), y: 0.036 + 0.04 * s, z: Math.sin(i * 0.7) * 0.05 * ((i % 3) / 3 + 0.4) }); } break;
    case 'fries': P.push({ geo: B(0.08, 0.09, 0.05), color: PAPAYA, y: 0.045 }); for (let i = 0; i < on(9); i++) P.push({ geo: B(0.012, 0.09, 0.012), color: 0xf2c24a, x: -0.03 + (i % 5) * 0.015, y: 0.1, z: -0.01 + Math.floor(i / 5) * 0.02, rz: (i % 3 - 1) * 0.15 }); break;
    case 'sundae': P.push({ geo: CY(0.06, 0.025, 0.07, 16), color: 0xdfe7ef, y: 0.06 }, { geo: CY(0.012, 0.012, 0.03, 8), color: 0xdfe7ef, y: 0.015 }, { geo: CY(0.04, 0.045, 0.006, 16), color: 0xdfe7ef, y: 0.003 }); for (let i = 0; i < on(3); i++) P.push({ geo: SPH(0.03, 10), color: [0xf4f1e4, 0xf4f1e4, 0xffb060][i], x: (i - 1) * 0.026, y: 0.1 + (i === 1 ? 0.015 : 0) }); if (s > 0) P.push({ geo: SPH(0.014, 8), color: 0xd4241e, y: 0.14 }); break;
    case 'pretzel': plate(0.1); if (s > 0) for (let i = 0; i < 3; i++) P.push({ geo: new THREE.TorusGeometry(0.035, 0.012, 6, 14), color: 0x8a4e22, x: (i - 1) * 0.03, y: 0.03, rx: Math.PI / 2, sx: s }); break;
    case 'pizza': plate(0.11); if (s > 0) { const th = Math.PI * 2 * s; P.push({ geo: new THREE.CylinderGeometry(0.09, 0.09, 0.012, 20, 1, false, 0, th), color: 0xe0b070, y: 0.026 }, { geo: new THREE.CylinderGeometry(0.08, 0.08, 0.004, 20, 1, false, 0, th), color: 0xc8291e, y: 0.034 }); for (let i = 0; i < 5; i++) { const a = i * 1.2; if (a < th) P.push({ geo: CY(0.016, 0.016, 0.004, 10), color: 0xf7f3ea, x: Math.sin(a) * 0.05, y: 0.037, z: Math.cos(a) * 0.05 }); } } break;
    case 'fruitcup': P.push({ geo: CY(0.045, 0.035, 0.08, 14), color: 0xeef3f6, y: 0.04 }); for (let i = 0; i < on(6); i++) P.push({ geo: SPH(0.016, 8), color: [0xe8475a, 0xf2a03a, 0x6fbf4a][i % 3], x: Math.cos(i) * 0.02, y: 0.075 + (i % 2) * 0.012, z: Math.sin(i) * 0.02 }); break;
    case 'smoothie': P.push({ geo: CY(0.035, 0.028, 0.14, 14), color: 0xffa040, y: 0.07, sy: 0.3 + 0.7 * s }, { geo: CY(0.037, 0.03, 0.15, 14), color: 0xeef3f6, y: 0.075 }, { geo: CY(0.004, 0.004, 0.18, 6), color: BLK, x: 0.01, y: 0.12, rz: 0.15 }); break;
    case 'popcorn': P.push({ geo: CY(0.06, 0.045, 0.16, 12), color: 0xd4241e, y: 0.08 }); for (let i = 0; i < on(10); i++) P.push({ geo: SPH(0.018, 6), color: 0xfff4cf, x: Math.cos(i * 1.7) * 0.035, y: 0.165 + (i % 3) * 0.012, z: Math.sin(i * 1.7) * 0.035 }); break;
    case 'drink': P.push({ geo: CY(0.032, 0.026, 0.13, 14), color: 0xffb060, y: 0.065 }, { geo: CY(0.004, 0.004, 0.16, 6), color: PAPAYA, x: 0.01, y: 0.11, rz: 0.15 }); break;
    default: plate(0.13);
  }
  return P;
}
// chopped bits on a board, by ingredient: a little heap that grows as k goes 0 -> 1 (whole pieces shrink away)
function choppedParts(ings, k) {
  const P = [];
  ings.forEach((id, j) => {
    const col = INGREDIENTS[id].col, cx = -0.18 + j * 0.16;
    const whole = Math.max(0, 1 - k * 1.25), bits = Math.round(10 * Math.min(1, k * 1.1));
    if (whole > 0.02) P.push({ geo: SPH(0.05 * Math.sqrt(whole) + 0.01, 10), color: col, x: cx + 0.06, y: 0.05, z: -0.04, sy: id === 'chicken' ? 0.5 : 0.9 });
    for (let i = 0; i < bits; i++) P.push({ geo: B(0.018, 0.014, 0.018), color: col, x: cx - 0.03 + (i % 4) * 0.02, y: 0.03 + Math.floor(i / 4) * 0.012, z: 0.03 + ((i * 7) % 3) * 0.015, ry: i });
  });
  return P;
}

// ================================================================== the build
export function buildMcLarenLounge(scene, env = {}) {
  const root = new THREE.Group(); root.name = 'mclarenLounge'; scene.add(root);
  const inside = new THREE.Group(); inside.name = 'mclarenLounge:inside'; root.add(inside);
  const parts = [], glass = [], glow = [], lining = [], floor = [];
  const amenities = [];
  const say = (m, t = 5000) => env.toast && env.toast(m, t);
  const rng = mulberry32(2026_1209);
  const P = (list, geo, color, x, y, z, ry = 0, o = {}) => list.push({ geo, color, x, y, z, ry, ...o });
  const box = (w, h, d, color, x, y, z, ry = 0) => parts.push({ geo: B(w, h, d), color, x, y, z, ry });
  const block = (x, z, hx, hz, top, bot = FY - 0.4, ry = 0) => addBlocker(x, z, ry, hx, hz, top, bot);
  const foot = [];                                         // footprints of solid furniture: [name, x0, z0, x1, z1] (checkClear)
  const solid = (name, x, z, hx, hz, top) => { block(x, z, hx, hz, top); foot.push([name, x - hx, z - hz, x + hx, z + hz]); };
  const people = [];                                       // merged low-poly guests
  const settings = [];                                     // food on the tables and counters (merged)

  // ---- the ground round it: paving on the street side, the papaya carpet, planters; the asphalt service yard
  {
    P(floor, B(BLD.x1 - SITE.x0 + 2, 0.06, SITE.z1 - SITE.z0), 0xc9c4b8, (SITE.x0 + BLD.x1 + 2) / 2, G + 0.03, (SITE.z0 + SITE.z1) / 2);
    P(floor, B(YARD.x1 - YARD.x0, 0.06, YARD.z1 - YARD.z0), 0x4b4e54, (YARD.x0 + YARD.x1) / 2, G + 0.035, (YARD.z0 + YARD.z1) / 2);
    // the yard's mouth across the downtown sidewalk: a dropped kerb (the paving there is the city's, at 2.8)
    P(floor, B(22, 0.04, 7.2), 0x55585e, 2856, G + 0.17, 1342.6);
    // lines in the yard: the truck lane, the dock's guide lines, a hatched no-parking box
    for (const x of [2850.5, 2864.5]) P(floor, B(0.15, 0.01, 40), 0xf2d23a, x, G + 0.07, 1316);
    for (const z of [DOCK.z - 1.6, DOCK.z + 1.6]) P(floor, B(18, 0.01, 0.15), 0xf2d23a, BLD.x1 + 10, G + 0.07, z);
    P(floor, B(5, 0.02, 1339.2 - BLD.z1), PAPAYA, DOOR.xc, G + 0.08, (BLD.z1 + 1339.2) / 2);     // the papaya carpet to the downtown sidewalk
    for (const x of [DOOR.x0 - 1.2, DOOR.x1 + 1.2]) { P(parts, CY(0.035, 0.035, 0.95, 10), C.chrome, x, G + 0.55, 1338.4); P(parts, SPH(0.05, 8), C.chrome, x, G + 1.05, 1338.4); P(parts, CY(0.12, 0.14, 0.04, 14), C.chrome, x, G + 0.08, 1338.4); }
    // planters along the front with little trees, and the yard's safety posts
    for (const x of [2742, 2756, 2794, 2808, 2820]) { P(parts, B(1.4, 0.7, 1.0), ANTH, x, G + 0.35, 1337.6); P(parts, SPH(0.6, 10), C.plant, x, G + 1.2, 1337.6); block(x, 1337.6, 0.72, 0.52, G + 1.6, G - 0.5); }
    for (const z of [1336.4, 1325.6]) { P(parts, CY(0.1, 0.1, 1.1, 12), 0xf2d23a, BLD.x1 + 0.9, G + 0.55, z); block(BLD.x1 + 0.9, z, 0.12, 0.12, G + 1.1, G - 0.5); }
    // the yard's fence on the north and east, chain link on posts, with a sign at the mouth
    for (const [x0, z0, x1, z1] of [[YARD.x0, YARD.z0, YARD.x1, YARD.z0], [YARD.x1, YARD.z0, YARD.x1, 1338]]) {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      P(parts, B(L, 1.8, 0.04), 0x9aa0a6, mx, G + 0.95, mz, ry, { }); block(mx, mz, x1 === x0 ? 0.1 : L / 2, x1 === x0 ? L / 2 : 0.1, G + 2, G - 0.5);
      for (let s = 0; s <= L; s += 3) P(parts, CY(0.04, 0.04, 2.0, 8), 0x6a7077, x0 + (x1 - x0) * s / L, G + 1.0, z0 + (z1 - z0) * s / L);
    }
    // the fence round the back of the lounge (between the building and the railway) and its west end
    P(parts, B(SITE.x0 - YARD.x0, 1.8, 0.04), 0x9aa0a6, (SITE.x0 + YARD.x0) / 2, G + 0.95, YARD.z0); block((SITE.x0 + YARD.x0) / 2, YARD.z0, (YARD.x0 - SITE.x0) / 2, 0.1, G + 2, G - 0.5);
    for (let x = SITE.x0; x < YARD.x0; x += 3) P(parts, CY(0.04, 0.04, 2.0, 8), 0x6a7077, x, G + 1.0, YARD.z0);
    sign(root, 'DELIVERIES · PAPAYA LOUNGE LOADING DOCK', '#17181b', '#ff8000', 4.6, 0.5, YARD.x1 - 0.3, G + 2.4, 1338.0, -Math.PI / 2, { lit: true, px: 1024 });
    P(parts, B(0.12, 2.6, 0.12), ANTH, YARD.x1 - 0.2, G + 1.3, 1336.5); P(parts, B(0.12, 2.6, 0.12), ANTH, YARD.x1 - 0.2, G + 1.3, 1339.5);
  }

  // ---- the shell
  const GL = 4.4;                                          // glass from the floor to here (above FY)
  const bandY = FY + GL, bandH = TOP - bandY;
  const xs = [BLD.x0, BLD.x1], zs = [BLD.z0, BLD.z1];
  box(BLD.x1 - BLD.x0 + 0.5, 0.5, 0.5, ANTH, (BLD.x0 + BLD.x1) / 2, G + 0.25, BLD.z0); box(BLD.x1 - BLD.x0 + 0.5, 0.5, 0.5, ANTH, (BLD.x0 + BLD.x1) / 2, G + 0.25, BLD.z1);
  box(0.5, 0.5, BLD.z1 - BLD.z0, ANTH, BLD.x0, G + 0.25, (BLD.z0 + BLD.z1) / 2); box(0.5, 0.5, BLD.z1 - BLD.z0, ANTH, BLD.x1, G + 0.25, (BLD.z0 + BLD.z1) / 2);
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.4, bandH, 0.4, z === BLD.z1 ? PAPAYA : ANTH, (BLD.x0 + BLD.x1) / 2, bandY + bandH / 2, z);
  for (const x of xs) box(0.4, bandH, BLD.z1 - BLD.z0 + 0.4, ANTH, x, bandY + bandH / 2, (BLD.z0 + BLD.z1) / 2);
  for (const x of xs) box(0.42, 0.5, BLD.z1 - BLD.z0 + 0.42, PAPAYA, x, bandY + bandH / 2, (BLD.z0 + BLD.z1) / 2);   // a papaya stripe round the sides
  box(BLD.x1 - BLD.x0, 0.4, BLD.z1 - BLD.z0, 0x55585c, (BLD.x0 + BLD.x1) / 2, TOP - 0.2, (BLD.z0 + BLD.z1) / 2);
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.5, 0.18, 0.5, BLK, (BLD.x0 + BLD.x1) / 2, TOP + 0.09, z);
  for (const x of xs) box(0.5, 0.18, BLD.z1 - BLD.z0 + 0.5, BLK, x, TOP + 0.09, (BLD.z0 + BLD.z1) / 2);
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.44, 0.14, 0.44, BLK, (BLD.x0 + BLD.x1) / 2, bandY, z);
  for (let i = 0; i < 5; i++) box(2.4, 1.4, 1.8, 0x9aa0a6, 2750 + i * 14, TOP + 0.7, 1308 + (i % 2) * 8);           // rooftop plant
  // walls: glass on the street and over the restaurant's railway side, anthracite elsewhere
  const glassRun = (axis, at, a, b, gaps = []) => {
    const runs = []; let from = a;
    for (const [g0, g1] of gaps) { runs.push([from, g0]); from = g1; } runs.push([from, b]);
    for (const [r0, r1] of runs) {
      if (r1 - r0 < 0.05) continue;
      const m = (r0 + r1) / 2, L = r1 - r0, [x, z] = axis === 'x' ? [m, at] : [at, m], ry = axis === 'x' ? 0 : Math.PI / 2;
      P(glass, B(L, GL - 0.12, 0.04), 0xffffff, x, FY + GL / 2, z, ry);
      P(parts, B(L, 0.12, 0.22), BLK, x, FY + 0.06, z, ry);
      for (let s = r0; s <= r1 + 0.01; s += 2.4) { const [mx, mz] = axis === 'x' ? [Math.min(s, r1), at] : [at, Math.min(s, r1)]; P(parts, B(0.12, GL, 0.16), BLK, mx, FY + GL / 2, mz, ry); }
      if (axis === 'x') block(m, at, L / 2, 0.2, TOP, G - 1); else block(at, m, 0.2, L / 2, TOP, G - 1);
    }
  };
  const solidRun = (axis, at, a, b, col = ANTH, gaps = []) => {
    const runs = []; let from = a;
    for (const [g0, g1] of gaps) { runs.push([from, g0]); from = g1; } runs.push([from, b]);
    for (const [r0, r1] of runs) {
      if (r1 - r0 < 0.05) continue;
      const m = (r0 + r1) / 2, L = r1 - r0;
      if (axis === 'x') { box(L, GL, 0.4, col, m, FY + GL / 2, at); block(m, at, L / 2, 0.22, TOP, G - 1); }
      else { box(0.4, GL, L, col, at, FY + GL / 2, m); block(at, m, 0.22, L / 2, TOP, G - 1); }
    }
  };
  glassRun('x', BLD.z1, BLD.x0, BLD.x1, [[DOOR.x0, DOOR.x1]]);                                   // the street front
  glassRun('x', BLD.z0, 2796, BLD.x1);                                                           // the restaurant over the railway
  solidRun('x', BLD.z0, BLD.x0, 2796);                                                           // cinema and quick bites: solid
  solidRun('z', BLD.x0, BLD.z0, BLD.z1);                                                         // the west end
  solidRun('z', BLD.x1, BLD.z0, BLD.z1, ANTH, [[DOCK.z - DOCK.w / 2, DOCK.z + DOCK.w / 2]]);     // the east end, the dock door
  // the doors, a canopy over them, the name
  P(parts, B(DOOR.x1 - DOOR.x0 + 0.3, 0.3, 0.3), BLK, DOOR.xc, FY + 2.8, BLD.z1);
  P(glass, B(DOOR.x1 - DOOR.x0, GL - 3.0, 0.04), 0xffffff, DOOR.xc, FY + 2.95 + (GL - 3.0) / 2, BLD.z1);
  for (const s of [-1, 1]) P(glass, B(0.03, 2.6, 1.2), 0xffffff, DOOR.xc + s * 2.45, FY + 1.3, BLD.z1 - 0.62);
  box(9, 0.28, 3.0, BLK, DOOR.xc, FY + 3.7, BLD.z1 + 1.4); P(glow, B(8.6, 0.05, 2.6), 0xfff2d8, DOOR.xc, FY + 3.55, BLD.z1 + 1.4);
  P(glow, B(9.04, 0.12, 0.05), PAPAYA, DOOR.xc, FY + 3.75, BLD.z1 + 2.92);
  const nm = nameTex(), nmMat = new THREE.MeshBasicMaterial({ map: nm, toneMapped: false });
  const nameBoard = (w, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), nmMat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); };
  nameBoard(13, 2775, bandY + bandH / 2 + 0.05, BLD.z1 + 0.23, 0);
  nameBoard(13, 2811, bandY + bandH / 2 + 0.05, BLD.z0 - 0.23, Math.PI);
  nameBoard(13, BLD.x0 - 0.23, bandY + bandH / 2 + 0.05, 1317, -Math.PI / 2);
  sign(root, 'MEMBERS ONLY', '#ff8000', '#17181b', 1.6, 0.5, DOOR.x1 + 1.6, FY + 1.6, BLD.z1 + 0.3, 0, { lit: true, px: 512, sub: 'join at the member desk · 2,000 coins' });
  P(parts, B(0.1, 1.4, 0.1), BLK, DOOR.x1 + 1.6, FY + 0.7, BLD.z1 + 0.3);

  // ---- the floor, ceiling and the room the camera keeps to
  const ROOM = { x0: BLD.x0 + 0.25, x1: BLD.x1 - 0.25, z0: BLD.z0 + 0.25, z1: BLD.z1 - 0.25 };
  const rcx = (ROOM.x0 + ROOM.x1) / 2, rcz = (ROOM.z0 + ROOM.z1) / 2;
  P(floor, B(ROOM.x1 - ROOM.x0, 0.3, ROOM.z1 - ROOM.z0), 0x5c6066, rcx, FY - 0.15, rcz);                         // polished concrete
  P(floor, B(FOYER.x1 - FOYER.x0, 0.01, FOYER.z1 - FOYER.z0), 0x2b2d31, (FOYER.x0 + FOYER.x1) / 2, FY + 0.006, (FOYER.z0 + FOYER.z1) / 2);
  P(floor, B(FOYER.x1 - FOYER.x0 - 1, 0.012, 0.3), PAPAYA, (FOYER.x0 + FOYER.x1) / 2, FY + 0.008, FOYER.z0 + 0.8);
  P(lining, B(ROOM.x1 - ROOM.x0, 0.04, ROOM.z1 - ROOM.z0), 0x2a2b2f, rcx, FY + HIN, rcz);
  box(ROOM.x1 - ROOM.x0, TOP - 0.4 - (FY + HIN), ROOM.z1 - ROOM.z0, 0x3a3d42, rcx, (FY + HIN + TOP - 0.4) / 2, rcz);
  for (let x = ROOM.x0 + 3; x < ROOM.x1 - 1; x += 4.5) for (let z = ROOM.z0 + 2.5; z < ROOM.z1 - 1; z += 4.5) if (!(x < 2758 && z < 1316)) P(glow, CY(0.18, 0.18, 0.04, 14), 0xfff0d0, x, FY + HIN - 0.03, z);
  for (let z = ROOM.z0 + 1; z < ROOM.z1; z += 6) P(glow, B(ROOM.x1 - 2758, 0.04, 0.1), PAPAYA, (2758 + ROOM.x1) / 2, FY + HIN - 0.04, z);   // papaya light lines over the hall
  addWalkable(rcx, rcz, 0, (ROOM.x1 - ROOM.x0) / 2, (ROOM.z1 - ROOM.z0) / 2, FY);
  addInterior(rcx, rcz, 0, (ROOM.x1 - ROOM.x0) / 2 - 0.1, (ROOM.z1 - ROOM.z0) / 2 - 0.1, FY, FY + HIN);
  P(lining, B(0.03, GL, ROOM.z1 - ROOM.z0), 0x2b2d31, ROOM.x0 + 0.02, FY + GL / 2, rcz);
  P(lining, B(2796 - ROOM.x0, GL, 0.03), 0x2b2d31, (2796 + ROOM.x0) / 2, FY + GL / 2, ROOM.z0 + 0.02);
  // an inner partition: a 0.3 m wall with a blocker, solid or glass above a dado
  const wall = (x0, z0, x1, z1, col = ANTH, h = GL, gl = false) => {
    const L = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, along = x1 !== x0 ? 'x' : 'z';
    if (gl) { P(parts, along === 'x' ? B(L, 1.0, 0.3) : B(0.3, 1.0, L), col, mx, FY + 0.5, mz); P(glass, along === 'x' ? B(L, h - 1.0, 0.04) : B(0.04, h - 1.0, L), 0xffffff, mx, FY + 1.0 + (h - 1.0) / 2, mz); }
    else P(parts, along === 'x' ? B(L, h, 0.3) : B(0.3, h, L), col, mx, FY + h / 2, mz);
    block(mx, mz, along === 'x' ? L / 2 : 0.18, along === 'x' ? 0.18 : L / 2, FY + HIN);
  };

  // ---- THE FOYER: member desk, the MCL40 on its turntable, the gate
  const desk = { x: 2780.2, z: 1329.5 };
  {
    wall(FOYER.x0, FOYER.z0, FOYER.x0, BLD.z1 - 0.2, PAPAYA, GL, true);                         // the chill zone's glass wall
    wall(FOYER.x0, FOYER.z0, GATE.x0, FOYER.z0, ANTH); wall(GATE.x1, FOYER.z0, FOYER.x1, FOYER.z0, ANTH);
    P(parts, B(GATE.x1 - GATE.x0 + 0.3, 0.4, 0.34), PAPAYA, (GATE.x0 + GATE.x1) / 2, FY + 3.2, GATE.z);
    for (const x of [GATE.x0, GATE.x1]) P(parts, B(0.14, 3.0, 0.34), PAPAYA, x, FY + 1.5, GATE.z);
    P(lining, B(GATE.x1 - GATE.x0, GL - 3.4, 0.3), 0x2b2d31, (GATE.x0 + GATE.x1) / 2, FY + 3.4 + (GL - 3.4) / 2, GATE.z);
    sign(inside, 'CINEMA · CHILL ZONE · QUICK BITES · STORE · PAPAYA GRILL', '#17181b', '#ff8000', 3.8, 0.26, (GATE.x0 + GATE.x1) / 2, FY + 3.7, GATE.z + 0.18, 0, { lit: true, px: 1024 });
    // a papaya feature wall behind the desk with the name
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.8), nmMat); m.position.set(2781, FY + 3.1, FOYER.z0 + 0.17); inside.add(m); }
    // the member desk: a curved anthracite counter with a papaya top
    P(parts, B(1.0, 1.05, 3.2), ANTH, desk.x, FY + 0.525, desk.z); P(parts, B(1.1, 0.06, 3.3), PAPAYA, desk.x, FY + 1.08, desk.z);
    P(glow, B(0.02, 0.06, 3.1), PAPAYA, desk.x - 0.52, FY + 0.95, desk.z);
    solid('member desk', desk.x, desk.z, 0.55, 1.65, FY + 1.1);
    rigPerson(inside, { shirt: PAPAYA, pants: BLK, skin: SKIN[2], hair: HAIR[0], shoes: 0x111111, shortSleeve: false }, desk.x + 0.95, FY, desk.z, -Math.PI / 2, 0.64);
    amenities.push({ x: desk.x - 1.3, z: desk.z, y: FY, r: 2.3, get label() { return readyOrders().length ? `📦 Press E — pick up ${readyOrders().length} Papaya Racing app order${readyOrders().length > 1 ? 's' : ''}` : access() ? '🧡 Press E — the member desk' : `🧡 Press E — join the Papaya Lounge (${MEMBERSHIP_PRICE.toLocaleString()} coins)`; }, use: () => deskTalk() });
    // the MCL40 on a round plinth, turning slowly
    const plx = 2771.0, plz = 1328.8;
    P(parts, CY(2.9, 3.0, 0.35, 40), BLK, plx, FY + 0.175, plz); P(glow, CY(2.92, 2.92, 0.03, 40), PAPAYA, plx, FY + 0.33, plz);
    solid('show car', plx, plz, 2.9, 2.9, FY + 1.4);
    const car = buildF1Car({ base: PAPAYA, accent: BLK, style: 1, number: 1, helmet: 0xd9e021, wheels: 'fixed' });
    const turn = new THREE.Group(); turn.position.set(plx, FY + 0.35, plz); turn.add(car); inside.add(turn); env.showCar = turn;
    amenities.push({ x: plx + 2.6, z: plz - 3.3, y: FY, r: 1.6, label: '🏎️ Press E — the MCL40', use: () => say('🏎️ The MCL40, Lando Norris\'s car number 1, in papaya and anthracite. It turns slowly so you can see every side.', 5500) });
    for (const [x, z] of [[2767.4, 1323.6], [2783, 1334.8]]) plant(x, z);
  }
  function plant(x, z, h = 1.6) {
    P(parts, CY(0.32, 0.26, 0.6, 16), BLK, x, FY + 0.3, z); P(parts, SPH(0.48, 10), C.plant, x, FY + h - 0.35, z, 0, { sy: 1.4 });
    block(x, z, 0.35, 0.35, FY + h); foot.push(['plant', x - 0.35, z - 0.35, x + 0.35, z + 0.35]);
  }
  function sofa(x, z, ry, col = C.leather, L = 2.2) {
    const c = Math.cos(ry), s = Math.sin(ry), W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const at = (geo, cl, lx, y, lz) => { const [wx, wz] = W(lx, lz); P(parts, geo, cl, wx, y, wz, ry); };
    at(B(L, 0.42, 0.85), col, 0, FY + 0.21, 0); at(B(L, 0.55, 0.2), col, 0, FY + 0.6, -0.33);
    for (const sd of [-1, 1]) at(B(0.18, 0.62, 0.85), col, sd * (L / 2 - 0.09), FY + 0.31, 0);
    at(B(L - 0.4, 0.06, 0.06), PAPAYA, 0, FY + 0.88, -0.33);
    const [bx, bz] = W(0, 0), hx = Math.abs(c) * L / 2 + Math.abs(s) * 0.45, hz = Math.abs(s) * L / 2 + Math.abs(c) * 0.45;
    block(bx, bz, hx, hz, FY + 0.6); foot.push(['sofa', bx - hx, bz - hz, bx + hx, bz + hz]);
  }

  // ---- seats you can sit on: { x, z, face, y, kind: 'chill' | 'cinema' | 'table' | 'counter' | 'sim', ... }
  const seats = [];
  let seated = null;
  const seatPos = (s) => ({ x: s.x - Math.sin(s.face) * 0.06, y: (s.y ?? FY) + (s.h ?? 0.47), z: s.z - Math.cos(s.face) * 0.06, face: s.face });

  // ---- THE CHILL ZONE (x 2736..2766, z 1316..1336)
  {
    wall(BLD.x0, 1316, 2758, 1316, ANTH);                                                    // the cinema's south wall
    // the papaya rug and six bean bags round it, facing a low table
    const rx = 2745.5, rz = 1325.5;
    P(floor, CY(4.2, 4.2, 0.02, 40), PAPAYA, rx, FY + 0.012, rz); P(floor, CY(3.6, 3.6, 0.022, 40), 0xff9a33, rx, FY + 0.014, rz);
    P(parts, CY(0.9, 0.9, 0.35, 28), ANTH, rx, FY + 0.175, rz); solid('chill table', rx, rz, 0.85, 0.85, FY + 0.4);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3, x = rx + Math.cos(a) * 2.5, z = rz + Math.sin(a) * 2.5, face = Math.atan2(rx - x, rz - z);
      P(parts, SPH(0.62, 14), [PAPAYA, BLUE, ANTH][i % 3], x, FY + 0.28, z, 0, { sy: 0.55 });
      P(parts, SPH(0.45, 12), [PAPAYA, BLUE, ANTH][i % 3], x - Math.sin(face) * 0.35, FY + 0.55, z - Math.cos(face) * 0.35, 0, { sy: 0.8 });
      const s = { x, z, face, y: FY - 0.2, kind: 'chill', name: 'a bean bag', id: seats.length };
      seats.push(s);
      if (i === 1 || i === 4) { s.guest = true; const gg = mergeParts(personParts({ shirt: [PAPAYA, 0x1d2738][i % 2], pants: 0x35415c, skin: SKIN[i % 4], hair: HAIR[i % 5] }, 'sit')); gg.rotateY(face); gg.translate(x - Math.sin(face) * 0.1, FY - 0.22, z - Math.cos(face) * 0.1); people.push(gg); }
      else block(x, z, 0.45, 0.45, FY + 0.35);
    }
    // the sofas facing the TV wall (west): two sofas, a TV with the replays
    sofa(2741.0, 1333.6, Math.PI / 2 + Math.PI, C.leather); sofa(2752.4, 1333.9, Math.PI, C.leather, 2.6);
    // the Brick Blocks MCL40, life-size, on a low black stage along the north side (by the cinema wall)
    { const lego = legoF1Car({ unit: 0.08, number: 1 }); lego.rotation.y = Math.PI / 2; lego.position.set(2752, FY + 0.22, 1318.9); inside.add(lego);
      P(parts, B(6.2, 0.2, 2.4), BLK, 2752, FY + 0.1, 1318.9); solid('Brick Blocks MCL40', 2752, 1318.9, 3.1, 1.2, FY + 1.3);
      sign(inside, 'LIFE-SIZE Brick Blocks MCL40 · 412,000 BRICKS', '#ff8000', '#17181b', 2.2, 0.22, 2752, FY + 0.4, 1320.12, 0, { lit: true, px: 1024 });
      amenities.push({ x: 2752, z: 1321.3, y: FY, r: 1.6, label: '🧱 Press E — the Brick Blocks MCL40', use: () => say('🧱 A life-size MCL40 made of Brick Blocks bricks: our builders used about 412,000 of them. Do not try to drive it!', 5500) }); }
    // a shelf of racing books on the west wall, and a TV over it
    P(parts, B(0.4, 2.2, 5), C.walnut, BLD.x0 + 0.45, FY + 1.1, 1323.5); block(BLD.x0 + 0.45, 1323.5, 0.22, 2.5, FY + 2.2);
    for (let y = 0.3; y < 2.1; y += 0.45) for (let z = 1321.3; z < 1325.8; z += 0.16) P(parts, B(0.28, 0.32 + ((z * 13) % 1) * 0.08, 0.13), [PAPAYA, BLUE, WHT, ANTH, 0xd4241e][Math.floor(z * 7) % 5], BLD.x0 + 0.48, FY + y + 0.18, z);
    amenities.push({ x: BLD.x0 + 1.6, z: 1323.5, y: FY, r: 1.5, label: '📚 Press E — the racing books', use: () => say(['📚 You read about the Papaya Racing M23, champion car in 1974 and 1976.', '📚 You read about the MP4/4 of 1988: it won 15 of the 16 races.', '📚 You read about how a pit crew changes four tyres in about two seconds.', '📚 You read about the Papaya Racing F1 road car of 1992: the driver sits in the middle!'][Math.floor(performance.now() / 4000) % 4], 6000) });
    // table football by the foyer wall
    { const tx = 2760.6, tz = 1332.4;
      P(parts, B(1.2, 0.85, 0.75), ANTH, tx, FY + 0.43, tz); P(parts, B(1.12, 0.04, 0.67), 0x3f9e3a, tx, FY + 0.87, tz);
      for (let i = 0; i < 8; i++) { const x = tx - 0.49 + i * 0.14; P(parts, CY(0.008, 0.008, 1.0, 6), C.chrome, x, FY + 0.95, tz, 0, { rx: Math.PI / 2 }); for (let k = 0; k < 3; k++) P(parts, B(0.04, 0.12, 0.03), i % 2 ? PAPAYA : BLUE, x, FY + 0.93, tz - 0.2 + k * 0.2); }
      solid('table football', tx, tz, 0.62, 0.42, FY + 1.0);
      amenities.push({ x: tx, z: tz - 1.1, y: FY, r: 1.2, label: '⚽ Press E — table football', use: () => { if (!access()) return refuse(); const r = mulberry32((Math.floor(performance.now() / 1000) * 2654435761) >>> 0)(); const a = 3 + Math.floor(r * 8), b = 10; say(r < 0.45 ? `⚽ You win ${b} to ${a}! Papaya team champions! 🏆` : `⚽ So close! The blue team wins ${b} to ${a}. Rematch?`, 5000); } }); }
    plant(2764.8, 1317.2); plant(2737.2, 1335.0);
  }

  // ---- THE SIM CORNER (in the chill zone's north-east, facing the foyer wall): two rigs, three screens each
  const sims = [];
  const liveTex = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return { cv, g: cv.getContext('2d'), tx }; };
  const screenAt = (tex, w, h, x, y, z, ry, parent = inside) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex.tx || tex, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  const simTex = liveTex(384, 216);
  {
    for (const [i, z] of [[0, 1324.4], [1, 1328.4]]) {
      const x = 2763.0;                                     // the rig faces east (+x), the screens against the foyer's glass wall
      P(parts, B(2.1, 0.08, 1.0), BLK, x, FY + 0.04, z);
      P(parts, B(0.6, 0.12, 0.55), PAPAYA, x - 0.65, FY + 0.32, z); P(parts, B(0.14, 0.75, 0.55), PAPAYA, x - 0.98, FY + 0.7, z);
      P(parts, B(0.15, 0.32, 0.5), BLK, x - 0.65, FY + 0.16, z);
      P(parts, B(0.1, 0.6, 0.1), BLK, x + 0.35, FY + 0.38, z); P(parts, B(0.06, 0.28, 0.36), PAPAYA, x + 0.25, FY + 0.72, z);
      P(parts, B(0.25, 0.06, 0.4), C.chrome, x + 0.62, FY + 0.12, z);
      P(parts, B(0.08, 1.0, 0.08), BLK, x + 1.0, FY + 0.5, z);
      for (const [a, dz] of [[0, 0], [0.55, -0.6], [-0.55, 0.6]]) {
        P(parts, B(0.05, 0.56, 0.62), BLK, x + 1.0 - Math.abs(dz) * 0.28, FY + 1.18, z + dz, a);
        const m = screenAt(simTex, 0.58, 0.33, x + 0.97 - Math.abs(dz) * 0.28, FY + 1.18, z + dz, -Math.PI / 2 + a); m.scale.set(1, 1.55, 1);
      }
      sign(inside, `PAPAYA SIM ${i + 1}`, '#ff8000', '#17181b', 1.1, 0.18, x + 1.05, FY + 1.62, z, -Math.PI / 2, { lit: true, px: 512 });
      solid('simulator ' + (i + 1), x + 0.1, z, 1.1, 0.55, FY + 1.5);
      const seat = { x: x - 0.62, z, face: Math.PI / 2, y: FY - 0.12, kind: 'sim', sim: i, id: seats.length, name: 'the simulator' };
      seats.push(seat); sims.push({ i, seat, best: null });
      amenities.push({ x: x - 1.35, z, y: FY, r: 1.3, get label() { return seated === seat ? '🎮 Driving a lap…' : '🎮 Press E — drive a lap in the papaya simulator'; }, use: () => simDrive(sims[i]) });
    }
  }

  // ---- THE PAPAYA CINEMA (x 2736..2758, z 1298..1316): 24 recliners on four risers, a 10 m screen on the west wall
  const cinema = { x0: BLD.x0, x1: 2758, z0: BLD.z0, z1: 1316, screen: null, cap: null };
  const replay = liveTex(512, 288), capTex = liveTex(1024, 64);
  {
    wall(2758, BLD.z0, 2758, 1310.6, ANTH); wall(2758, 1313.8, 2758, 1316, ANTH);
    P(parts, B(0.34, 0.6, 3.6), ANTH, 2758, FY + HIN - 0.3, 1312.2);
    sign(inside, 'PAPAYA CINEMA', '#17181b', '#ff8000', 2.2, 0.36, 2758.2, FY + 3.0, 1312.2, Math.PI / 2, { lit: true, px: 1024, sub: 'F1 races live · replays' });
    // the room: dark walls, carpet, a dark ceiling with little star lights
    P(floor, B(cinema.x1 - cinema.x0 - 0.5, 0.012, cinema.z1 - cinema.z0 - 0.5), 0x2a1f24, (cinema.x0 + cinema.x1) / 2, FY + 0.008, (cinema.z0 + cinema.z1) / 2);
    P(lining, B(cinema.x1 - cinema.x0 - 0.6, 0.02, cinema.z1 - cinema.z0 - 0.6), 0x101114, (cinema.x0 + cinema.x1) / 2, FY + HIN - 0.06, (cinema.z0 + cinema.z1) / 2);
    for (let i = 0; i < 60; i++) P(glow, B(0.04, 0.01, 0.04), 0xfff4e0, cinema.x0 + 1 + rng() * 20, FY + HIN - 0.075, cinema.z0 + 1 + rng() * 16);
    P(lining, B(cinema.x1 - cinema.x0 - 0.6, GL, 0.02), 0x1b1c20, (cinema.x0 + cinema.x1) / 2, FY + GL / 2, cinema.z1 - 0.17);
    P(lining, B(0.02, GL, cinema.z1 - cinema.z0 - 0.6), 0x1b1c20, cinema.x1 - 0.17, FY + GL / 2, (cinema.z0 + cinema.z1) / 2);
    // the screen and its frame; the caption strip under it
    const sx = BLD.x0 + 0.55, sz = 1307, SH = 3.6, SW = SH * 16 / 9;   // 16:9, top at 4.5 m under the 4.6 m ceiling
    P(parts, B(0.16, SH + 0.16, SW + 0.3), BLK, sx - 0.06, FY + 0.9 + SH / 2, sz);
    cinema.screen = screenAt(replay, SW, SH, sx + 0.03, FY + 0.9 + SH / 2, sz, Math.PI / 2);
    cinema.cap = screenAt(capTex, SW, 0.6, sx + 0.03, FY + 0.5, sz, Math.PI / 2);
    for (const z of [cinema.z0 + 0.6, cinema.z1 - 0.6]) P(parts, B(0.6, GL, 0.4), 0x3a1d24, sx + 0.35, FY + GL / 2, z);   // curtains at the sides
    // four risers, six recliners on each, facing the screen (west)
    const rows = [2744.2, 2747.6, 2751.0, 2754.4];
    rows.forEach((x, r) => {
      const dy = r * 0.3;
      if (dy > 0) { P(floor, B(3.4, dy, cinema.z1 - cinema.z0 - 1.0), 0x2a1f24, x + 0.3, FY + dy / 2, (cinema.z0 + cinema.z1) / 2 - 0.25); addWalkable(x + 0.3, (cinema.z0 + cinema.z1) / 2 - 0.25, 0, 1.7, (cinema.z1 - cinema.z0 - 1.0) / 2, FY + dy); }
      for (let k = 0; k < 6; k++) {
        const z = 1300.4 + k * 1.55 + (k >= 3 ? 1.6 : 0);  // an aisle in the middle (z 1303.8..1305.4 -> seats 3..5 shifted)
        if (z > cinema.z1 - 1.2) continue;
        const y = FY + dy;
        P(parts, B(0.9, 0.45, 0.82), 0x6a1a22, x, y + 0.225, z); P(parts, B(0.25, 0.75, 0.82), 0x6a1a22, x + 0.38, y + 0.5, z);
        for (const s of [-1, 1]) P(parts, B(0.9, 0.6, 0.1), BLK, x, y + 0.3, z + s * 0.46);
        P(parts, CY(0.05, 0.05, 0.1, 10), C.chrome, x - 0.1, y + 0.62, z + 0.46);   // a cup holder
        const s = { x, z, face: -Math.PI / 2, y, h: 0.47, kind: 'cinema', name: 'a cinema recliner', id: seats.length };
        seats.push(s); block(x + 0.1, z, 0.5, 0.42, y + 0.6);
        if (rng() < 0.35) { s.guest = true; const gg = mergeParts(personParts({ shirt: [PAPAYA, 0x1d2738, WHT, BLUE][Math.floor(rng() * 4)], pants: 0x35415c, skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)] }, 'sit')); gg.rotateY(-Math.PI / 2); gg.translate(x + 0.08, y - 0.01, z); people.push(gg); settings.push(...dishParts('popcorn').map((p) => ({ ...p, x: x - 0.1 + (p.x || 0), y: y + 0.6 + (p.y || 0), z: z + 0.46 + (p.z || 0) }))); }
      }
    });
    // the steps up the risers at the aisle: the risers are walkable boxes (a 0.3 m step each)
  }

  // ---- QUICK BITES (north, middle: x 2766..2794, the counter at z 1304)
  const qb = { x0: 2766, x1: 2794, z: 1304.2 };
  {
    P(parts, B(qb.x1 - qb.x0 - 2, 1.05, 0.8), ANTH, (qb.x0 + qb.x1) / 2, FY + 0.525, qb.z); P(parts, B(qb.x1 - qb.x0 - 1.9, 0.06, 0.9), PAPAYA, (qb.x0 + qb.x1) / 2, FY + 1.08, qb.z);
    P(glow, B(qb.x1 - qb.x0 - 2.2, 0.04, 0.02), PAPAYA, (qb.x0 + qb.x1) / 2, FY + 0.95, qb.z + 0.42);
    solid('quick bites counter', (qb.x0 + qb.x1) / 2, qb.z, (qb.x1 - qb.x0 - 2) / 2, 0.45, FY + 1.1);
    wall(qb.x0 + 0.6, BLD.z0, qb.x0 + 0.6, qb.z - 0.4, ANTH, 2.6); wall(qb.x1 - 0.6, BLD.z0, qb.x1 - 0.6, qb.z - 0.4, ANTH, 2.6);
    // behind it: a pizza oven, a pretzel warmer, a popcorn machine, a smoothie bar, the menu boards
    P(parts, B(2.2, 1.9, 1.2), 0x8a4e2a, 2770.4, FY + 0.95, 1299.4); P(glow, B(0.8, 0.4, 0.05), 0xff6a1a, 2770.4, FY + 0.9, 1300.02);
    P(parts, B(1.2, 1.3, 0.8), C.steel, 2774.4, FY + 0.65, 1299.1); P(glass, B(1.1, 0.55, 0.7), 0xffffff, 2774.4, FY + 1.6, 1299.1);
    P(parts, B(0.9, 0.9, 0.8), 0xd4241e, 2779.0, FY + 0.45, 1299.1); P(glass, B(0.8, 0.8, 0.7), 0xffffff, 2779.0, FY + 1.3, 1299.1); for (let i = 0; i < 18; i++) P(parts, SPH(0.05, 6), 0xfff4cf, 2778.7 + (i % 6) * 0.1, FY + 1.0 + Math.floor(i / 6) * 0.08, 1299.0 + (i % 3) * 0.1);
    P(parts, B(5.5, 0.92, 0.7), C.steel, 2786.2, FY + 0.46, 1299.0); for (let i = 0; i < 4; i++) P(parts, CY(0.1, 0.12, 0.45, 14), [0xffa040, 0xe8475a, 0x6fbf4a, 0xf4f1e4][i], 2784.4 + i * 1.2, FY + 1.15, 1299.0);
    block((qb.x0 + qb.x1) / 2, 1299.2, (qb.x1 - qb.x0 - 2) / 2, 0.9, FY + 2.0);
    const menuTex = canvasTex(1024, 256, (g, W, H) => {
      g.fillStyle = '#17181b'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff8000'; g.fillRect(0, 0, W, 54);
      g.fillStyle = '#17181b'; g.font = 'italic 900 40px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText('QUICK BITES', W / 2, 41);
      g.font = 'bold 30px "Segoe UI", sans-serif'; g.fillStyle = '#ffffff'; g.textAlign = 'left';
      Object.values(QUICK).forEach((q, i) => { const x = 30 + (i % 3) * 330, y = 110 + Math.floor(i / 3) * 70; g.fillText(`${q.emoji} ${q.name}`, x, y); g.fillStyle = '#ff8000'; g.fillText(`${q.price}`, x + 260, y); g.fillStyle = '#ffffff'; });
    });
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: menuTex, toneMapped: false })); m.position.set(2780, FY + 3.2, BLD.z0 + 0.48); inside.add(m); }
    const cook = rigPerson(inside, { shirt: BLK, pants: BLK, skin: SKIN[1], hair: HAIR[3], shoes: 0x111111, shortSleeve: true, hatStyle: 'cap', hatColor: PAPAYA }, 2780, FY, 1301.6, 0, 0.64);
    qb.cook = cook;
    // stools along the front
    for (let x = qb.x0 + 2; x < qb.x1 - 1.5; x += 1.6) { P(parts, CY(0.2, 0.2, 0.06, 16), PAPAYA, x, FY + 0.78, qb.z + 1.0); P(parts, CY(0.03, 0.03, 0.75, 8), C.chrome, x, FY + 0.38, qb.z + 1.0); P(parts, CY(0.18, 0.2, 0.03, 14), C.chrome, x, FY + 0.02, qb.z + 1.0);
      seats.push({ x, z: qb.z + 1.0, face: Math.PI, y: FY + 0.3, h: 0.47, kind: 'counter', name: 'a stool', id: seats.length, food: { x, z: qb.z + 0.15 } }); }
    amenities.push({ x: 2780, z: qb.z + 1.7, y: FY, r: 3.2, label: '🍿 Press E — Quick Bites (order at the counter)', use: () => { if (!access()) return refuse(); openQuick(); } });
    // tables in the hall for quick bites, high tables with stools
    for (const [x, z] of [[2770, 1311.5], [2776, 1311.5], [2782, 1311.5], [2788, 1311.5], [2770, 1317.2], [2788, 1317.2]]) {
      P(parts, CY(0.45, 0.45, 0.04, 20), WHT, x, FY + 1.0, z); P(parts, CY(0.05, 0.06, 1.0, 10), BLK, x, FY + 0.5, z); P(parts, CY(0.3, 0.32, 0.03, 18), BLK, x, FY + 0.015, z);
      solid('high table', x, z, 0.46, 0.46, FY + 1.05);
      for (const s of [-1, 1]) { const sx = x + s * 0.85; P(parts, CY(0.18, 0.18, 0.06, 14), PAPAYA, sx, FY + 0.72, z); P(parts, CY(0.03, 0.03, 0.7, 8), C.chrome, sx, FY + 0.35, z);
        const guest = rng() < 0.35, st = { x: sx, z, face: s < 0 ? Math.PI / 2 : -Math.PI / 2, y: FY + 0.25, h: 0.47, kind: 'counter', name: 'a stool', id: seats.length, guest, food: { x: x + s * 0.2, z } };
        seats.push(st);
        if (guest) { const gg = mergeParts(personParts({ shirt: [PAPAYA, 0x6f8fa8, WHT][Math.floor(rng() * 3)], pants: 0x35415c, skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)] }, 'sit')); gg.rotateY(st.face); gg.translate(sx - Math.sin(st.face) * 0.08, FY + 0.25, z); people.push(gg); settings.push(...dishParts(['pizza', 'pretzel', 'smoothie', 'fruitcup'][Math.floor(rng() * 4)]).map((p) => ({ ...p, x: x + s * 0.2 + (p.x || 0), y: FY + 1.02 + (p.y || 0), z: z + (p.z || 0) }))); }
      }
    }
  }

  // ---- THE PAPAYA STORE (x 2784..2802, z 1318..1336): shop.js's store in its own frame, open to the hall on the north
  const shop = { amenities: [] };
  const labels = { item: null, till: null };
  {
    const f = { gx: 2793, gz: 1318.2, ry: -Math.PI / 2 };            // the frame's +x points into the store (south), +z west
    const Wf = (x, z) => { const c = Math.cos(f.ry), s = Math.sin(f.ry); return [f.gx + x * c + z * s, f.gz - x * s + z * c]; };
    const g = new THREE.Group(); g.position.set(f.gx, G, f.gz); g.rotation.y = f.ry; inside.add(g);
    const detail = new THREE.Group(); g.add(detail); g.userData.detail = detail;
    const SP = [], SL = [], SC = [];
    const host = {
      group: g, lights: SL, ceil: SC, glass: [],
      P: (geo, color, x, y, z, ry = 0) => SP.push({ geo, color, x, y, z, ry }),
      box: (w, h, d, color, x, y, z) => SP.push({ geo: B(w, h, d), color, x, y, z }),
      block: (x, z, hx, hz, top) => { const [wx, wz] = Wf(x, z); addBlocker(wx, wz, f.ry, hx, hz, G + top); },
    };
    const def = { ...PAPAYA_STORE, items: PAPAYA_STORE.items.filter((x) => x !== HOODIE) };
    const st = buildStore(def, { x0: 0.2, x1: 17.5, z0: -8.6, z1: 8.6 }, host);
    const where = { def: PAPAYA_STORE, x: 2793, z: 1327, r: 14 };
    const itemAm = (item, x, z) => { const [wx, wz] = Wf(x, z); shop.amenities.push({ x: wx, z: wz, y: FY, r: 0.9, kind: 'shopitem', item, store: st, get label() { return labels.item ? labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (c) => c.shop.add(item, PAPAYA_STORE, where) }); };
    for (const pr of st.products) itemAm(pr.item, pr.x, pr.z);
    { const [tx, tz] = Wf(st.till.x, st.till.z); shop.amenities.push({ x: tx, z: tz, y: FY, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(PAPAYA_STORE) : `🧾 Press E — ${PAPAYA_STORE.name}`; }, use: (c) => c.shop.checkout(PAPAYA_STORE, where) }); }
    // a glass case of the die-casts in the middle
    const { show, finish } = productBaker(detail);
    const cars = PAPAYA_STORE.items.filter((x) => x.look === 'f1' || x.look === 'roadmodel');
    { const x = 6.5, z = 2.6;
      SP.push({ geo: B(3.4, 0.9, 1.1), color: BLK, x, y: 0.3 + 0.45, z }, { geo: B(3.42, 0.04, 1.12), color: PAPAYA, x, y: 0.3 + 0.92, z });
      host.block(x, z, 1.75, 0.6, 0.3 + 1.5);
      const gq = new THREE.Mesh(B(3.36, 0.5, 1.06), GLASS_MAT); gq.position.set(x, 0.3 + 1.2, z); g.add(gq);
      SL.push({ geo: B(3.2, 0.03, 0.9), color: 0xfff6e0, x, y: 0.3 + 1.44, z });
      for (let j = 0; j < 4; j++) { const item = cars[j % cars.length], xx = x - 1.2 + j * 0.8; show(makeOf(item)(), xx, 0.3 + 0.94, z, 0.4, 1); itemAm(item, xx, z - 1.0); }
    }
    finish();
    const m = new THREE.Mesh(mergeParts(SP), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (SL.length) g.add(new THREE.Mesh(mergeParts(SL), LIGHT_MAT));
    if (SC.length) g.add(new THREE.Mesh(mergeParts(SC), LINING_MAT));
    shop.st = st;
    // the hoodie on a mannequin at the store's mouth; E puts one in your cart
    const [mx, mz] = Wf(2.2, -5.2);
    const rig = makeRig(); dressRig(rig, { shirt: PAPAYA, pants: 0x2b2f36, skin: 0xdedad2, hair: 0xdedad2, shoes: 0x1c1c20, hatStyle: 'none', layer: layerOf(HOODIE) });
    layerDecals(rig.chest, HOODIE); rig.root.scale.setScalar(0.64); animateHuman(rig, { speed: 0 }, 0);
    const mg = new THREE.Group(); mg.add(rig.root); mg.position.set(mx, FY + 0.06, mz); mg.rotation.y = Math.PI; inside.add(mg);
    P(parts, CY(0.3, 0.32, 0.06, 24), C.chrome, mx, FY + 0.03, mz); solid('mannequin', mx, mz, 0.32, 0.32, FY + 1.9);
    sign(inside, `PAPAYA HOODIE · ${HOODIE_PRICE} COINS`, '#ff8000', '#17181b', 1.4, 0.22, mx, FY + 2.15, mz - 0.4, Math.PI, { lit: true, px: 1024 });
    shop.amenities.push({ x: mx, z: mz - 1.0, y: FY, r: 1.2, kind: 'shopitem', item: HOODIE, store: st, get label() { return labels.item ? labels.item(HOODIE, st) : `🛒 Press E — ${HOODIE.name}`; }, use: (c) => c.shop.add(HOODIE, PAPAYA_STORE, where) });
  }

  // ---- PAPAYA GRILL (x 2796..2826, z 1298..1318): 12 tables for four, windows over the railway
  const tables = [];
  const host2 = { x: 2797.6, z: 1314.2 };
  {
    wall(2796, BLD.z0, 2796, 1310.2, ANTH, GL, true);
    P(floor, B(BLD.x1 - 2796.2, 0.012, 1318 - BLD.z0 - 0.3), 0x6b4a34, (2796.2 + BLD.x1) / 2, FY + 0.008, (BLD.z0 + 1318) / 2);
    sign(inside, 'PAPAYA GRILL', '#17181b', '#ff8000', 2.6, 0.4, 2795.8, FY + 3.4, 1305, -Math.PI / 2, { lit: true, px: 1024, sub: 'tables by reservation · Papaya Racing app' });
    // the host stand at the way in
    P(parts, B(0.6, 1.1, 0.8), ANTH, host2.x, FY + 0.55, host2.z); P(parts, B(0.7, 0.04, 0.9), PAPAYA, host2.x, FY + 1.12, host2.z);
    solid('host stand', host2.x, host2.z, 0.35, 0.45, FY + 1.15);
    rigPerson(inside, { shirt: WHT, pants: BLK, skin: SKIN[0], hair: HAIR[2], shoes: 0x111111, shortSleeve: false, dress: true }, host2.x + 0.7, FY, host2.z - 0.4, -Math.PI / 2, 0.64);
    amenities.push({ x: host2.x - 0.9, z: host2.z, y: FY, r: 1.8, label: '🍽️ Press E — the Papaya Grill host', use: () => grillHost() });
    const cols = [2801.2, 2808.0, 2814.8, 2821.6], rows = [1301.6, 1307.0, 1312.4];
    let tn = 0;
    for (const z of rows) for (const x of cols) {
      tn++;
      P(parts, B(1.1, 0.04, 1.1), WHT, x, FY + 0.76, z); P(parts, CY(0.06, 0.08, 0.72, 10), BLK, x, FY + 0.36, z); P(parts, CY(0.3, 0.32, 0.03, 18), BLK, x, FY + 0.015, z);
      P(parts, B(1.1, 0.012, 0.25), PAPAYA, x, FY + 0.785, z);                      // a papaya runner
      solid('table ' + tn, x, z, 0.57, 0.57, FY + 0.8);
      const T = { n: tn, x, z, seats: [], npc: null, plate: null };
      tables.push(T);
      const busy = rng() < 0.45 && tn !== 6;
      for (const [dx, dz, face] of [[0, -0.88, 0], [0, 0.88, Math.PI], [-0.88, 0, Math.PI / 2], [0.88, 0, -Math.PI / 2]]) {
        const sx = x + dx, sz = z + dz;
        chair(sx, sz, face);
        const guest = busy && T.seats.length < 2;
        const s = { x: sx, z: sz, face, table: T, guest, kind: 'table', name: 'a chair', id: seats.length };
        seats.push(s); T.seats.push(s);
        if (guest) { const gg = mergeParts(personParts({ shirt: [PAPAYA, 0x1d2738, WHT, 0x6f8fa8, BLUE][Math.floor(rng() * 5)], pants: [0x23262a, 0x35415c][Math.floor(rng() * 2)], skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)] }, 'sit')); gg.rotateY(face); gg.translate(sx - Math.sin(face) * 0.08, FY - 0.01, sz - Math.cos(face) * 0.08); people.push(gg); }
        settings.push({ geo: CY(0.03, 0.025, 0.1, 10), color: 0xdfe7ef, x: x + dx * 0.4 + (dz ? 0.16 : 0), y: FY + 0.83, z: z + dz * 0.4 + (dx ? 0.16 : 0) });
      }
      if (busy) T.npc = true;
    }
    // a little reserved card on each table (shown when it is yours)
    for (const T of tables) { const c = sign(inside, 'RESERVED', '#ff8000', '#17181b', 0.3, 0.1, T.x, FY + 0.84, T.z, 0, { px: 256 }); c.visible = false; T.card = c; }
    plant(2825, 1299.2); plant(2797, 1299.2);
  }
  function chair(x, z, face, y = FY) {
    const c = Math.cos(face), s = Math.sin(face);
    P(parts, B(0.46, 0.08, 0.46), ANTH, x, y + 0.45, z, face);
    P(parts, B(0.46, 0.55, 0.06), PAPAYA, x - s * 0.21, y + 0.76, z - c * 0.21, face);
    for (const [lx, lz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) P(parts, B(0.04, 0.45, 0.04), BLK, x + lx * c + lz * s, y + 0.22, z - lx * s + lz * c, face);
  }

  // ---- THE KITCHEN (x 2802..2826, z 1318..1336) and THE COLD ROOM, THE RECEIVING BAY at the dock door
  const K = {
    pass: { x0: 2806, x1: 2816, z: 1318.15 },                        // the pass: a counter through the wall
    prep: { x0: 2804.5, x1: 2815, z: 1326.8 },                       // the prep table (boards on its south side)
    line: { x0: 2803.5, x1: 2816, z: 1334.9 },                       // the cooking line along the street wall
    cold: { x0: 2818, x1: 2825.8, z0: 1318.3, z1: 1327.0, door: 2820 },
    recv: { x0: 2818, x1: 2825.8, z0: 1327.0, z1: 1335.8 },
  };
  const stations = {                                                  // where the stoves are on the line (x), by how
    grill: 2805.2, pan: 2808.6, pot: 2812.0, fryer: 2814.8, cold: 2811,
  };
  const coldShelves = [];                                             // crate slots on the cold room's shelves
  {
    // walls: the pass wall (glass above the counter), the store's side wall is the kitchen's west wall
    wall(2801.9, 1318.2, 2801.9, BLD.z1 - 0.2, ANTH);
    wall(2802, 1318, K.pass.x0, 1318, WHT, GL, true); wall(K.pass.x1, 1318, BLD.x1, 1318, WHT, GL, true);
    // the pass: a stainless counter through the opening, heat lamps over it
    P(parts, B(K.pass.x1 - K.pass.x0, 1.0, 0.9), C.steel, (K.pass.x0 + K.pass.x1) / 2, FY + 0.5, K.pass.z); P(parts, B(K.pass.x1 - K.pass.x0 + 0.1, 0.04, 0.95), 0xd6dadf, (K.pass.x0 + K.pass.x1) / 2, FY + 1.02, K.pass.z);
    block((K.pass.x0 + K.pass.x1) / 2, K.pass.z, (K.pass.x1 - K.pass.x0) / 2, 0.46, FY + 1.05);
    for (let x = K.pass.x0 + 0.8; x < K.pass.x1; x += 1.6) { P(parts, CY(0.12, 0.18, 0.18, 14), C.steel, x, FY + 1.75, K.pass.z); P(glow, CY(0.1, 0.1, 0.02, 14), 0xff8a3a, x, FY + 1.65, K.pass.z); }
    P(parts, B(K.pass.x1 - K.pass.x0, 0.06, 0.4), C.steel, (K.pass.x0 + K.pass.x1) / 2, FY + 1.9, K.pass.z);
    sign(inside, 'THE PASS · ORDERS UP', '#17181b', '#ff8000', 2.4, 0.26, (K.pass.x0 + K.pass.x1) / 2, FY + 2.25, K.pass.z - 0.5, Math.PI, { lit: true, px: 1024 });
    // the kitchen's floor and white walls
    P(floor, B(BLD.x1 - 2802.2, 0.012, BLD.z1 - 1318.3), 0xb9bec4, (2802.2 + BLD.x1) / 2, FY + 0.008, (1318.3 + BLD.z1) / 2);
    for (let x = 2803; x < BLD.x1; x += 0.6) P(floor, B(0.02, 0.014, BLD.z1 - 1318.3), 0x9aa0a6, x, FY + 0.01, (1318.3 + BLD.z1) / 2);
    P(lining, B(BLD.x1 - 2802.2, GL - 0.2, 0.02), 0xe6e8ea, (2802.2 + BLD.x1) / 2, FY + GL / 2, BLD.z1 - 0.3);
    // the prep table: stainless, two cutting boards and knife blocks on its south side
    P(parts, B(K.prep.x1 - K.prep.x0, 0.9, 1.0), C.steel, (K.prep.x0 + K.prep.x1) / 2, FY + 0.45, K.prep.z); P(parts, B(K.prep.x1 - K.prep.x0 + 0.05, 0.04, 1.05), 0xd6dadf, (K.prep.x0 + K.prep.x1) / 2, FY + 0.92, K.prep.z);
    solid('prep table', (K.prep.x0 + K.prep.x1) / 2, K.prep.z, (K.prep.x1 - K.prep.x0) / 2, 0.52, FY + 0.95);
    for (const x of [2807.0, 2812.0]) { P(parts, B(0.6, 0.03, 0.4), 0xc9a56a, x, FY + 0.955, K.prep.z + 0.22); P(parts, B(0.12, 0.2, 0.14), C.walnut, x + 0.5, FY + 1.04, K.prep.z - 0.2); }
    // a shelf of bowls and pans over it
    P(parts, B(K.prep.x1 - K.prep.x0, 0.05, 0.4), C.steel, (K.prep.x0 + K.prep.x1) / 2, FY + 1.7, K.prep.z - 0.2);
    for (let x = K.prep.x0 + 0.4; x < K.prep.x1; x += 0.7) P(parts, CY(0.14, 0.1, 0.1, 14), 0xd6dadf, x, FY + 1.78, K.prep.z - 0.2);
    // the cooking line: grill, pans on burners, a pasta pot, the fryer; the hood over them
    P(parts, B(K.line.x1 - K.line.x0, 0.9, 0.9), C.steel, (K.line.x0 + K.line.x1) / 2, FY + 0.45, K.line.z);
    solid('cooking line', (K.line.x0 + K.line.x1) / 2, K.line.z, (K.line.x1 - K.line.x0) / 2, 0.46, FY + 0.95);
    P(parts, B(2.2, 0.05, 0.75), 0x2b2d31, stations.grill, FY + 0.93, K.line.z); for (let i = 0; i < 10; i++) P(parts, B(0.02, 0.02, 0.7), 0x55585e, stations.grill - 1.0 + i * 0.22, FY + 0.96, K.line.z);
    for (const x of [stations.pan - 0.5, stations.pan + 0.5, stations.pot - 0.5, stations.pot + 0.5]) P(parts, CY(0.16, 0.16, 0.02, 16), 0x2b2d31, x, FY + 0.92, K.line.z);
    P(parts, B(1.0, 0.25, 0.7), 0x8a8f96, stations.fryer, FY + 0.95, K.line.z); P(parts, B(0.8, 0.02, 0.5), 0xd9a53a, stations.fryer, FY + 1.06, K.line.z);
    P(parts, CY(0.22, 0.2, 0.4, 18), C.steel, stations.pot, FY + 1.13, K.line.z);     // the pasta pot
    P(parts, B(K.line.x1 - K.line.x0, 0.6, 1.1), 0xc0c4ca, (K.line.x0 + K.line.x1) / 2, FY + 3.3, K.line.z - 0.1);
    P(glow, B(K.line.x1 - K.line.x0 - 0.2, 0.03, 0.9), 0xfff6e0, (K.line.x0 + K.line.x1) / 2, FY + 2.98, K.line.z - 0.1);
    sign(inside, 'KITCHEN', '#ff8000', '#17181b', 1.6, 0.3, (K.line.x0 + K.line.x1) / 2, FY + 3.3, K.line.z - 0.66, Math.PI, { lit: true, px: 512 });
    // the dish station by the west wall
    P(parts, B(1.4, 0.9, 0.8), C.steel, 2803.0, FY + 0.45, 1320.0); P(parts, B(0.6, 0.2, 0.5), 0x9aa0a6, 2803.0, FY + 0.85, 1320.0); solid('dish station', 2803.0, 1320.0, 0.7, 0.4, FY + 0.95);
    // the cold room: an insulated white box, a strip curtain at its door, shelves of crates inside
    const cr = K.cold;
    wall(cr.x0, cr.z0, cr.x0, cr.z1, 0xe8ecef, HIN - 0.3);
    wall(cr.x0, cr.z1, cr.door - 0.8, cr.z1, 0xe8ecef, HIN - 0.3); wall(cr.door + 0.8, cr.z1, cr.x1, cr.z1, 0xe8ecef, HIN - 0.3);
    for (let x = cr.door - 0.75; x < cr.door + 0.8; x += 0.12) P(glass, B(0.1, 2.2, 0.01), 0xd8f0ff, x, FY + 1.1, cr.z1);
    P(lining, B(cr.x1 - cr.x0 - 0.3, 0.02, cr.z1 - cr.z0 - 0.3), 0xdfefff, (cr.x0 + cr.x1) / 2, FY + HIN - 0.35, (cr.z0 + cr.z1) / 2);
    sign(inside, 'COLD ROOM 3 °C', '#17181b', '#47c7fc', 1.2, 0.2, cr.door, FY + 2.6, cr.z1 + 0.17, 0, { lit: true, px: 512 });
    for (const [x, z, along] of [[cr.x1 - 0.45, (cr.z0 + cr.z1) / 2, 'z'], [(cr.x0 + cr.x1) / 2 + 0.6, cr.z0 + 0.45, 'x']]) {
      const L = along === 'z' ? cr.z1 - cr.z0 - 0.8 : cr.x1 - cr.x0 - 1.6;
      for (const y of [0.3, 0.9, 1.5]) P(parts, along === 'z' ? B(0.6, 0.04, L) : B(L, 0.04, 0.6), C.steel, x, FY + y, z);
      for (const sx of [-1, 1]) P(parts, B(0.04, 1.6, 0.04), C.steel, along === 'z' ? x : x + sx * L / 2, FY + 0.8, along === 'z' ? z + sx * L / 2 : z);
      block(x, z, along === 'z' ? 0.3 : L / 2, along === 'z' ? L / 2 : 0.3, FY + 1.6);
      const n = Math.floor(L / 0.62);
      for (const y of [0.32, 0.92, 1.52]) for (let i = 0; i < n; i++) { const t = -L / 2 + 0.31 + i * 0.62; coldShelves.push(along === 'z' ? { x, z: z + t, y: FY + y } : { x: x + t, z, y: FY + y }); }
    }
    // the receiving bay: the dock door (a roll-up door, open while a truck is in), the dock leveller, a scale, a desk
    P(parts, B(0.3, 0.5, DOCK.w + 0.6), 0xf2d23a, BLD.x1 + 0.2, FY + 3.4, DOCK.z);
    for (const s of [-1, 1]) P(parts, B(0.5, 3.4, 0.3), BLK, BLD.x1 + 0.3, FY + 1.5, DOCK.z + s * (DOCK.w / 2 + 0.15));   // the black dock seals
    const roll = new THREE.Mesh(B(0.08, 3.0, DOCK.w), new THREE.MeshLambertMaterial({ color: 0xc9ced4 })); roll.position.set(BLD.x1, FY + 1.5, DOCK.z); root.add(roll);
    const rollBlock = addBlocker(BLD.x1, DOCK.z, 0, 0.2, DOCK.w / 2, TOP, G - 1);
    K.roll = roll; K.rollBlock = rollBlock;
    // the leveller: a steel plate out from the door, the bumpers either side
    P(parts, B(1.8, 0.08, 2.2), 0x6a7077, BLD.x1 + 0.9, FY + 0.04, DOCK.z);
    for (const s of [-1, 1]) P(parts, B(0.25, 0.4, 0.3), BLK, BLD.x1 + 0.4, FY - 0.15, DOCK.z + s * 1.2);
    P(parts, B(1.8, 1.2 - 0.3, 3.2), 0x8a8f96, BLD.x1 + 0.9, G + (FY - G) / 2 - 0.05, DOCK.z);       // the dock's concrete step under it
    sign(root, 'DOCK 1 · DELIVERIES 7 AM & 2 PM', '#17181b', '#f2d23a', 2.6, 0.3, BLD.x1 + 0.22, FY + 3.95, DOCK.z, Math.PI / 2, { lit: true, px: 1024 });
    P(parts, B(1.2, 0.08, 1.2), 0x55585e, 2823.6, FY + 0.04, 1334.8);                            // a floor scale
    P(parts, B(1.2, 0.75, 0.6), C.steel, 2819.0, FY + 0.38, 1335.2); solid('receiving desk', 2819.0, 1335.2, 0.6, 0.3, FY + 0.8);
    // the receiving bay's back wall towards the kitchen line (open at its north end to the cold room door)
    wall(2817.6, 1329.4, 2817.6, BLD.z1 - 0.2, WHT, GL, true);
    // signs for people watching from the restaurant
    sign(inside, 'PREP · WE CHOP EVERYTHING HERE', '#ff8000', '#17181b', 2.6, 0.22, (K.prep.x0 + K.prep.x1) / 2, FY + 2.15, K.prep.z - 0.42, Math.PI, { lit: true, px: 1024 });
  }
  amenities.push({ x: 2811, z: 1316.6, y: FY, r: 2.2, label: '👀 Press E — watch the kitchen', use: () => say(kitchenWords(), 8000) });

  // ---- the stock board on the receiving bay's wall (and in the app)
  const boardTex = liveTex(512, 320);
  screenAt(boardTex, 1.8, 1.12, 2817.45, FY + 2.0, 1332.5, -Math.PI / 2);
  screenAt(boardTex, 1.8, 1.12, 2817.75, FY + 2.0, 1332.5, Math.PI / 2);

  // ---- merge it all
  const add = (list, mat, cast = false) => { if (!list.length) return null; const m = new THREE.Mesh(mergeParts(list), mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  root.add(add(parts, PART_MAT, true));
  { const m = add(glass, GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; root.add(m); }
  root.add(add(glow, LIGHT_MAT)); inside.add(add(lining, LINING_MAT)); root.add(add(floor, FLOOR_MAT));
  if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; inside.add(m); }
  if (settings.length) inside.add(add(settings, PART_MAT));

  // ================================================================ the clock
  // env.now(): game hours since the start (supplyworks.js now(): day * 24 + hour). A test can hold its own clock.
  let fakeNow = null;
  const nowH = () => (fakeNow != null ? fakeNow : env.now ? env.now() : (env.clockHour ? env.clockHour() * 24 : 12));
  const hourNow = () => ((nowH() % 24) + 24) % 24;
  const dayNow = () => Math.floor(nowH() / 24);
  const GH = (env.cycle || 7680) / 24;                     // real seconds in a game hour

  // ================================================================ who may come in
  const owns = (id) => !!(env.owns && env.owns(id));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* this visit only */ } return null; };
  const isMember = () => ls(MEMBER_KEY) === '1';
  const appInstalled = () => ls(APP_KEY) === '1';
  // why you may go past the gate: 'promo' | 'pass' (the owner's lounge rule: nothing else asked) | 'member' | null
  function access() { return allLoungeAccess(owns) || (isMember() ? 'member' : null); }
  let refusedAt = -1e9;
  function refuse() {
    const t = performance.now();
    if (t - refusedAt > 3500) { refusedAt = t; say(`🧡 "Welcome to the Papaya Racing Papaya Lounge! Past here is for members. Join at the member desk for ${MEMBERSHIP_PRICE.toLocaleString()} coins and the Papaya Racing app goes on your phone."`, 8000); }
    return false;
  }
  function giveApp(quiet) {
    if (!appInstalled()) { ls(APP_KEY, '1'); if (!quiet) say('📲 The Papaya Racing app is on your phone: news, the cars, the shop and table reservations.', 6000); }
    registerMcLarenApp();
  }
  function join() {
    if (access()) { giveApp(); return false; }
    const done = () => { ls(MEMBER_KEY, '1'); giveApp(true); say(`🧡 Welcome to the team! You are a Papaya Lounge member for good. The Papaya Racing app is on your phone: book a table at the Papaya Grill in it. Come on in!`, 9000); if (env.note) env.note('mclaren_member'); if (env.onChange) env.onChange(); };
    if (env.charge) env.charge('Papaya Racing Papaya Lounge', MEMBERSHIP_PRICE, done, '🧡 Papaya Lounge membership'); else done();
    return true;
  }
  let joinPanel = null;
  function deskTalk() {
    if (readyOrders().length) return pickUp();
    const a = access();
    if (a === 'promo' || a === 'pass') { giveApp(true); return say(`🧡 "Hi! ${accessWords(a)[0].toUpperCase() + accessWords(a).slice(1)} opens every lounge, so come straight in. I have put the Papaya Racing app on your phone for you."`, 8000); }
    if (a === 'member') { giveApp(true); return say(`🧡 "Welcome back! ${resvWords()} The cinema is ${cinemaWords()}."`, 8000); }
    openJoin();
  }
  function openJoin() {
    closeJoin();
    joinPanel = document.createElement('div');
    joinPanel.style.cssText = 'position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;';
    joinPanel.innerHTML = `<div style="width:min(440px,94vw);background:#17181b;color:#fff;border-radius:18px;border:2px solid #ff8000;box-shadow:0 10px 40px #000;">
      <div style="background:#ff8000;color:#17181b;padding:12px 16px;font:italic 900 20px 'Segoe UI',sans-serif;">McLAREN PAPAYA LOUNGE · MEMBERSHIP</div>
      <div style="padding:14px 16px;font-size:14px;line-height:1.5;color:#d8dbe0;">
        <b style="color:#fff;font-size:16px;">${MEMBERSHIP_PRICE.toLocaleString()} coins, once. Yours for good.</b><br>
        🎬 The Papaya Cinema: F1 races live and replays<br>🛋️ The Chill Zone, the simulators and table football<br>🍿 Quick Bites and 🍔 the Papaya Grill<br>🛍️ The Papaya Store<br>📲 The Papaya Racing app: news, the cars, the online shop and table reservations
        <button type="button" data-act="join" style="width:100%;margin-top:14px;padding:12px;border:none;border-radius:12px;background:#ff8000;color:#17181b;font:800 16px sans-serif;cursor:pointer;">Join · ${MEMBERSHIP_PRICE.toLocaleString()} coins with Phone Pay</button>
        <button type="button" data-act="close" style="width:100%;margin-top:8px;padding:9px;border:none;border-radius:12px;background:none;color:#a8acb3;font:600 14px sans-serif;cursor:pointer;">Not now (Esc)</button>
      </div></div>`;
    document.body.appendChild(joinPanel);
    const onKey = (e) => { if (!joinPanel) { window.removeEventListener('keydown', onKey, true); return; } e.stopPropagation(); if (e.code === 'Escape') { closeJoin(); window.removeEventListener('keydown', onKey, true); } };
    window.addEventListener('keydown', onKey, true);
    joinPanel.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b && e.target === joinPanel) return closeJoin(); if (!b) return; closeJoin(); if (b.dataset.act === 'join') join(); });
  }
  function closeJoin() { if (joinPanel) { joinPanel.remove(); joinPanel = null; } }
  // keep anyone without a way in on the foyer side of the gate
  function inBuilding(px, py, pz) { return px > ROOM.x0 && px < ROOM.x1 && pz > ROOM.z0 && pz < ROOM.z1 && py < FY + 3 && py > FY - 1; }
  function inFoyer(px, pz) { return px > FOYER.x0 && px < FOYER.x1 && pz > FOYER.z0 && pz < BLD.z1 + 1; }
  function guard(px, py, pz, moveTo) {
    if (!inBuilding(px, py, pz) || inFoyer(px, pz)) return;
    if (access()) { if (!appInstalled()) giveApp(true); return; }
    refuse();
    if (moveTo) moveTo((GATE.x0 + GATE.x1) / 2, FY, GATE.z + 1.4);
  }

  // ================================================================ reservations (made in the app)
  // { day, slot: hour it starts, table: 1..12 }: good from half an hour before the slot to three hours after it.
  const SLOTS = [{ h: 12, name: 'Lunch · 12:00 PM' }, { h: 15, name: 'Afternoon · 3:00 PM' }, { h: 19, name: 'Dinner · 7:00 PM' }];
  const resv = () => { try { const v = JSON.parse(ls(RESV_KEY) || 'null'); return v && Number.isFinite(v.day) ? v : null; } catch (e) { return null; } };
  function resvLive(r = resv()) { if (!r) return false; const t = nowH(), s = r.day * 24 + r.slot; return t >= s - 0.5 && t < s + 3; }
  function resvFuture(r = resv()) { if (!r) return false; return nowH() < r.day * 24 + r.slot + 3; }
  function freeTable() { const r = resv(); const own = r && resvFuture(r) ? r.table : 0; const list = tables.filter((T) => !T.npc && T.n !== own); return list.length ? list[(dayNow() * 7) % list.length] : tables[0]; }
  function book(slot) {
    if (!access()) { say('🧡 Join the Papaya Lounge first (2,000 coins at the member desk).', 4000); return false; }
    const h = hourNow(), d = dayNow();
    let day, s;
    if (slot === 'now') { day = d; s = h; } else { const sl = SLOTS.find((x) => x.h === slot); if (!sl) return false; s = sl.h; day = h > s + 2.5 ? d + 1 : d; }
    const T = freeTable();
    ls(RESV_KEY, JSON.stringify({ day, slot: s, table: T.n }));
    say(`📅 Booked: Papaya Grill, table ${T.n}, ${slot === 'now' ? 'right now' : (day > d ? 'tomorrow ' : 'today ') + fmtH(s)}. Show the app to the host.`, 7000);
    if (env.note) env.note('mclaren_booking');
    return true;
  }
  function cancelBooking() { ls(RESV_KEY, null); say('📅 Your Papaya Grill booking is cancelled.', 3500); }
  function resvWords() {
    const r = resv();
    if (!r || !resvFuture(r)) return 'Book a table at the Papaya Grill in the Papaya Racing app.';
    const when = r.day * 24 + r.slot;
    return resvLive(r) ? `Your table ${r.table} at the Papaya Grill is ready.` : `Your table ${r.table} at the Papaya Grill is booked for ${r.day > dayNow() ? 'tomorrow ' : ''}${fmtH(r.slot)}${when - nowH() > 0.5 ? '' : ' (soon)'}.`;
  }
  function grillHost() {
    if (!access()) return refuse();
    const r = resv();
    if (resvLive(r)) { const T = tables[r.table - 1]; say(`🍽️ "Welcome! Table ${T.n} is yours, the one with the papaya card. Sit down and the menu comes to you."`, 6000); return; }
    if (r && resvFuture(r)) return say(`🍽️ "You are booked for ${fmtH(r.slot)}${r.day > dayNow() ? ' tomorrow' : ''}. Come back about then! Quick Bites is open now."`, 6000);
    say('🍽️ "The Papaya Grill is by reservation. Book a table in the Papaya Racing app (📅 Book), even for right now, and I will seat you."', 7000);
    if (env.openApp) env.openApp('mclaren');
  }

  // ================================================================ the food: stock, the truck, tickets, the staff
  // stock: portions of each ingredient in the cold room (saved), crates: how many crates that is (one per shelf slot)
  const save = () => ls('tcnm_mclaren_stock_v1', JSON.stringify({ stock, last }));
  let stock = {}, last = -1;                              // last: the delivery number (day * 2 + k) last unloaded
  try { const v = JSON.parse(ls('tcnm_mclaren_stock_v1') || 'null'); if (v && v.stock) { stock = v.stock; last = v.last ?? -1; } } catch (e) { /* fresh */ }
  if (!Object.keys(stock).length) for (const i of ING_IDS) stock[i] = Math.round(INGREDIENTS[i].crate * 1.5);   // what was left from yesterday's trucks
  const crateMeshes = [];
  const crateGeo = B(0.55, 0.3, 0.4);
  const crateMat = {};
  const crateOf = (id) => {
    if (!crateMat[id]) crateMat[id] = new THREE.MeshLambertMaterial({ color: 0x3f6fa8 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(crateGeo, crateMat[id]));
    const top = new THREE.Mesh(B(0.48, 0.06, 0.34), new THREE.MeshLambertMaterial({ color: INGREDIENTS[id].col })); top.position.y = 0.15; g.add(top);
    return g;
  };
  function showStock() {
    for (const m of crateMeshes) inside.remove(m); crateMeshes.length = 0;
    let k = 0;
    for (const id of ING_IDS) {
      const n = Math.min(3, Math.ceil(stock[id] / INGREDIENTS[id].crate));
      for (let j = 0; j < n && k < coldShelves.length; j++, k++) { const s = coldShelves[k], m = crateOf(id); m.position.set(s.x, s.y + 0.17, s.z); inside.add(m); crateMeshes.push(m); }
    }
  }
  showStock();
  function use(needs) { for (const i of needs) stock[i] = Math.max(0, (stock[i] || 0) - 1); save(); stockDirty = true; }
  let stockDirty = true;
  const offList = () => Object.keys(DISHES).filter((d) => missingFor(DISHES[d].needs, stock).length);

  // ---- the truck: Texas Pantry Kitchens' refrigerated semi, at the dock at 7 AM and 2 PM
  // A: the avenue x 2552 south, east along the north street, left into the yard, up its east lane (forward)
  // B: from the dock door out (east), round to the north: the truck backs along it from its end to the dock
  // C: from the dock forward, round to the south, west along the north street, up the avenue and away
  const yA = (x, z) => (x > YARD.x0 - 1 && z < KERB_Z - 0.5 ? G + 0.06 : (env.roadY && env.roadY(x, z)) ?? (env.heightAt ? env.heightAt(x, z) : G) + 0.06);
  const mk = (wp) => { const p = makePath(wp); const at0 = p.at; p.at3 = (s) => { const o = at0(s, {}); o.y = yA(o.x, o.z); return o; }; return p; };
  const LANE_X = 2857.5;
  const PA = mk([{ x: 2550, z: 1250 }, { x: 2550, z: 1352, r: 10 }, { x: LANE_X, z: 1352, r: 10 }, { x: LANE_X, z: 1301 }]);
  const PB = mk([{ x: BLD.x1 + 0.6, z: DOCK.z }, { x: LANE_X, z: DOCK.z, r: 8 }, { x: LANE_X, z: 1296 }]);
  const PC = mk([{ x: BLD.x1 + 0.6, z: DOCK.z }, { x: LANE_X, z: DOCK.z, r: 8 }, { x: LANE_X, z: 1348, r: 8 }, { x: 2552, z: 1348, r: 8 }, { x: 2552, z: 1250 }]);
  const truck = buildSemi({ kind: 'diesel', trailer: 'reefer', color: 0x2b6b3a, accent: 0xf2f2f2, livery: { color: 0xf4f4f2, text: 'TEXAS PANTRY · FRESH FOOD', fg: '#2b6b3a', stripe: '#ff8000' } });
  truck.group.visible = false; truck.group.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } }); scene.add(truck.group);
  const sDockKing = truck.axle + 3.6;                       // the kingpin's s on B with the trailer's back at the door
  const V_DRIVE = 8, V_BACK = 1.6;
  const tA = PA.L / V_DRIVE / GH, tB = (PB.sNear(LANE_X, 1301) - sDockKing) / V_BACK / GH, tU = 150 / GH, tC = PC.L / V_DRIVE / GH;
  // the plan for one delivery at hour D: [start, arrive at dock, unloaded, gone]
  const planFor = (D) => { const a = D - tB - tA; return { a, b: D - tB, dock: D, u: D + tU, c: D + tU + tC }; };
  let hold = { x: 0, z: 0, yaw: 0 };
  const truckBlock = addBlocker(0, 0, 0, 1.3, 11, -Infinity);
  // the crates on the truck for this delivery and which ones came off
  const unload = { n: 0, load: [], short: false };
  function deliveryNow() {                                 // -> { k, D, phase, u (0..1) } for the delivery happening now, or null
    const t = nowH(), d = Math.floor(t / 24);
    for (const dd of [d, d - 1]) for (let k = 0; k < DELIVERIES.length; k++) {
      const D = dd * 24 + DELIVERIES[k], p = planFor(D);
      if (t >= p.a && t < p.c) return { no: dd * 2 + k, D, p, t };
    }
    return null;
  }
  const workers = [0, 1].map((i) => {
    const r = rigPerson(inside, { shirt: 0xf2d23a, pants: 0x35415c, skin: SKIN[(i + 2) % 4], hair: HAIR[i], shoes: 0x111111, shortSleeve: false, hatStyle: 'cap', hatColor: 0x2b6b3a }, 2822, FY, 1333, 0, 0.64);
    const crate = crateOf('tomato'); crate.visible = false; inside.add(crate);
    const cart = new THREE.Group(); { const m = new THREE.Mesh(mergeParts([{ geo: B(0.5, 0.04, 0.4), color: 0x55585e, y: 0.06 }, { geo: B(0.04, 1.1, 0.04), color: 0x55585e, x: -0.22, y: 0.6, z: -0.22 }, { geo: B(0.04, 1.1, 0.04), color: 0x55585e, x: -0.22, y: 0.6, z: 0.22 }, { geo: CY(0.08, 0.08, 0.05, 12), color: BLK, x: -0.2, y: 0.08, z: -0.26, rx: Math.PI / 2 }, { geo: CY(0.08, 0.08, 0.05, 12), color: BLK, x: -0.2, y: 0.08, z: 0.26, rx: Math.PI / 2 }]), PART_MAT); cart.add(m); }
    inside.add(cart); r.g.visible = false;
    return { ...r, crate, cart, i };
  });
  const TRIP = 16;                                          // real seconds for one crate: trailer -> cold room -> back
  function placeTruck(dl, dt) {
    if (!dl) { truck.group.visible = false; truckBlock.topY = -Infinity; return null; }
    const { p, t } = dl;
    truck.group.visible = true;
    let phase;
    if (t < p.b) { phase = 'arrive'; truck.place(PA.at3, PA.L * ease((t - p.a) / (p.b - p.a)) * 0.98 + PA.L * 0.02 * ((t - p.a) / (p.b - p.a))); }
    else if (t < p.dock) { phase = 'back'; const s0 = PB.sNear(LANE_X, 1301), k = (t - p.b) / (p.dock - p.b); truck.place(PB.at3, s0 + (sDockKing - s0) * ease(k)); }
    else if (t < p.u) { phase = 'unload'; truck.place(PB.at3, sDockKing); }
    else { phase = 'leave'; const k = (t - p.u) / (p.c - p.u); truck.place(PC.at3, sDockKing + (PC.L - sDockKing) * (k * k * 0.5 + k * 0.5)); }
    // a blocker on the parked truck only (moving trucks do not shove you about)
    if (phase === 'unload') { const g = truck.group; truckBlock.cx = g.position.x - Math.sin(g.rotation.y) * 6; truckBlock.cz = g.position.z - Math.cos(g.rotation.y) * 6; truckBlock.cos = Math.cos(g.rotation.y); truckBlock.sin = Math.sin(g.rotation.y); truckBlock.topY = G + 4.2; truckBlock.botY = G - 1; }
    else truckBlock.topY = -Infinity;
    return phase;
  }
  // the crates: during the unload, the two dock hands each wheel a crate from the trailer's back to the cold room door
  function updateDock(dl, phase, dt, near) {
    const open = phase === 'unload' || (phase === 'back' && dl && dl.t > dl.p.dock - 0.02);
    K.roll.position.y = FY + 1.5 + (open ? 2.6 : 0); K.roll.scale.y = open ? 0.15 : 1; K.rollBlock.topY = open ? -Infinity : TOP;
    if (!dl || phase !== 'unload') { for (const w of workers) { w.g.visible = false; w.crate.visible = false; w.cart.visible = false; } if (dl && dl.no !== unload.no) { unload.no = dl.no; unload.done = 0; unload.short = !!(env.chain && env.chain.shortage && env.chain.shortage('food', dl.D)); unload.load = truckLoad(unload.short); } return; }
    if (dl.no !== unload.no) { unload.no = dl.no; unload.done = 0; unload.short = !!(env.chain && env.chain.shortage && env.chain.shortage('food', dl.D)); unload.load = truckLoad(unload.short); }
    const secs = (dl.t - dl.p.dock) * GH, crates = Math.min(CRATES_PER_TRUCK, unload.load.length ? CRATES_PER_TRUCK : 0);
    // what has come off by now (each worker does a trip every TRIP seconds, the second starting half a trip later)
    const doneBy = (s) => Math.min(crates, Math.max(0, Math.floor(s / TRIP)) + Math.max(0, Math.floor((s - TRIP / 2) / TRIP)));
    const nDone = doneBy(secs);
    if (last < dl.no && nDone > (unload.done || 0)) {
      for (let c = unload.done || 0; c < nDone; c++) { const id = unload.load[c % unload.load.length]; stock[id] = (stock[id] || 0) + INGREDIENTS[id].crate; }
      unload.done = nDone; stockDirty = true; save();
      if (nDone >= crates) { last = dl.no; save(); }
    }
    if (!near) return;
    for (const w of workers) {
      const s = secs - (w.i ? TRIP / 2 : 0), trip = Math.floor(s / TRIP), u = (s - trip * TRIP) / TRIP;
      const busy = s >= 0 && trip * 2 + w.i < crates;
      w.g.visible = true; w.cart.visible = true;
      // the route: the trailer's back (on the leveller) -> through the door -> the cold room door -> into the cold room
      const R = [[BLD.x1 + 1.4, DOCK.z + (w.i ? 0.6 : -0.6)], [2824.0, DOCK.z + (w.i ? 0.6 : -0.6)], [2821.0, 1329.0], [K.cold.door, 1327.6], [K.cold.door + (w.i ? 0.9 : -0.6), 1324.5]];
      const home = [2823.2 + w.i * 1.2, 1334.3];
      let x, z, face, carry = false, speed = 0;
      if (!busy) { x = home[0]; z = home[1]; face = Math.PI; }
      else {
        const go = u < 0.5, k = go ? u / 0.5 : (u - 0.5) / 0.5, pts = go ? R : R.slice().reverse();
        const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
        let d = k * tot, i = 0; while (i < L.length - 1 && d > L[i]) { d -= L[i]; i++; }
        const a = pts[i], b = pts[i + 1], f = Math.min(1, d / L[i]);
        x = a[0] + (b[0] - a[0]) * f; z = a[1] + (b[1] - a[1]) * f; face = Math.atan2(b[0] - a[0], b[1] - a[1]); carry = go; speed = 1.4;
      }
      w.g.position.set(x, x > BLD.x1 ? FY : FY, z); w.g.rotation.y = face;
      animateHuman(w.rig, { speed }, dt);
      w.cart.position.set(x + Math.sin(face) * 0.55, FY, z + Math.cos(face) * 0.55); w.cart.rotation.y = face + Math.PI / 2;
      w.crate.visible = carry;
      if (carry) { const id = unload.load[(trip * 2 + w.i) % Math.max(1, unload.load.length)]; w.crate.children[1].material.color.setHex(INGREDIENTS[id].col); w.crate.position.set(w.cart.position.x, FY + 0.27, w.cart.position.z); w.crate.rotation.y = face; }
    }
  }

  // ---- tickets: { id, dish, who: 'you' | table, stage: 'new'|'fetch'|'chop'|'carry'|'cook'|'plate'|'ready'|'serve'|'served', t, cook, line, server }
  const tickets = [];
  let ticketNo = 0;
  const CH = { fetch: 7, chop: 9, cook: 11, plate: 3 };
  // the staff: prep cooks (P0, P1), line cooks (L0, L1), servers (S0, S1); each has a spot, a path and what it holds
  const staffLook = (role, i) => role === 'server' ? { shirt: PAPAYA, pants: BLK, skin: SKIN[(i + 1) % 4], hair: HAIR[(i + 2) % 5], shoes: 0x111111, shortSleeve: true } : { shirt: WHT, pants: 0x2b2f36, skin: SKIN[(i + (role === 'prep' ? 0 : 2)) % 4], hair: HAIR[(i + 3) % 5], shoes: 0x111111, shortSleeve: false, hatStyle: 'chef', hatColor: WHT };
  const mkStaff = (role, i, home, face) => {
    const r = rigPerson(inside, staffLook(role, i), home[0], FY, home[1], face, 0.64);
    const held = new THREE.Group(); inside.add(held);
    return { ...r, role, i, home, face, x: home[0], z: home[1], path: null, k: 0, ticket: null, held, heldKey: '', act: null };
  };
  const prep = [mkStaff('prep', 0, [2807.0, 1327.75], Math.PI), mkStaff('prep', 1, [2812.0, 1327.75], Math.PI)];
  const line = [mkStaff('line', 0, [2806.9, 1334.0], 0), mkStaff('line', 1, [2812.6, 1334.0], 0)];
  const servers = [mkStaff('server', 0, [2799.4, 1316.6], Math.PI), mkStaff('server', 1, [2799.4, 1315.0], Math.PI)];
  // the board's live bits: what is chopped on each board, what is in each pan, plates on the pass
  const boardBits = [new THREE.Group(), new THREE.Group()]; boardBits.forEach((g, i) => { g.position.set(prep[i].home[0], FY + 0.97, K.prep.z + 0.22); inside.add(g); });
  const panBits = new THREE.Group(); inside.add(panBits);
  const passPlates = new THREE.Group(); inside.add(passPlates);
  const steam = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(SPH(0.07, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false })); m.visible = false; inside.add(m); steam.push({ m, t: i / 14 }); }
  const flames = []; for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(CY(0.0, 0.12, 0.16, 10), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.8, toneMapped: false })); m.visible = false; inside.add(m); flames.push(m); }
  const setHeld = (s, key, make) => { if (s.heldKey === key) return; s.heldKey = key; for (const c of [...s.held.children]) { s.held.remove(c); if (c.geometry) c.geometry.dispose(); } if (make) s.held.add(make()); };
  const meshOf = (list) => new THREE.Mesh(mergeParts(list), PART_MAT);
  const pathLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  function walkTo(s, pts) { s.path = [[s.x, s.z], ...pts]; s.k = 0; s.L = pathLen(s.path); }
  function stepWalk(s, dt, v = 1.5) {          // -> true when there
    if (!s.path) return true;
    s.k += v * dt;
    if (s.k >= s.L) { const e = s.path[s.path.length - 1]; s.x = e[0]; s.z = e[1]; s.path = null; return true; }
    let d = s.k, i = 1; while (i < s.path.length - 1 && d > Math.hypot(s.path[i][0] - s.path[i - 1][0], s.path[i][1] - s.path[i - 1][1])) { d -= Math.hypot(s.path[i][0] - s.path[i - 1][0], s.path[i][1] - s.path[i - 1][1]); i++; }
    const a = s.path[i - 1], b = s.path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = Math.min(1, d / l);
    s.x = a[0] + (b[0] - a[0]) * f; s.z = a[1] + (b[1] - a[1]) * f; s.face = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return false;
  }
  // kitchen routes (the aisles: z 1319.4 behind the pass, z 1328.0 south of the prep table, z 1333.9 at the line)
  const toCold = (s) => [[s.x, 1328.0], [K.cold.door, 1328.0], [K.cold.door, 1324.6]];
  const fromCold = (s) => [[K.cold.door, 1328.0], [s.home[0], 1328.0], [s.home[0], s.home[1]]];
  const prepToLine = (from, s) => [[from[0], 1328.2], [from[0], 1328.2], [s.home[0], 1333.9]];
  const lineToPass = (s, x) => [[2816.9, 1333.9], [2816.9, 1319.6], [x, 1319.6]];
  const passToLine = (s) => [[2816.9, 1319.6], [2816.9, 1333.9], [s.home[0], s.home[1]]];
  const aisleX = (x) => [2798.6, 2804.6, 2811.4, 2818.2, 2824.9].reduce((b, a) => (Math.abs(a - x) < Math.abs(b - x) ? a : b), 2798.6);
  const passSide = (x) => [[x, 1317.0]];
  const toTable = (s, T) => { const ax = aisleX(T.x + 1.7); return [[s.x < 2799.5 ? 2800 : s.x, 1315.9], [ax, 1315.9], [ax, T.z + 1.75], [T.x + 0.75, T.z + 1.45]]; };

  function newTicket(dish, who) {
    const D = DISHES[dish]; if (!D) return null;
    const miss = missingFor(D.needs, stock);
    if (miss.length) return { refused: miss };
    use(D.needs);
    const t = { id: ++ticketNo, dish, who, stage: 'new', t: 0 };
    tickets.push(t); return t;
  }
  function stepKitchen(dt, near) {
    // prep cooks: take a new ticket, fetch from the cold room, chop on the board, leave the bowl at the board's end
    for (const s of prep) {
      let t = s.ticket;
      if (!t) { t = tickets.find((x) => x.stage === 'new'); if (t) { t.stage = 'fetch'; t.prep = s; s.ticket = t; walkTo(s, toCold(s)); t.t = 0; } }
      if (!t) { if (s.path) stepWalk(s, dt); else { s.face = Math.PI; } setHeld(s, '', null); s.act = null; continue; }
      const D = DISHES[t.dish];
      if (t.stage === 'fetch') {
        if (s.path) { if (stepWalk(s, dt)) { t.t = 0; } setHeld(s, s.fromCold ? 'crate' : '', s.fromCold ? () => crateOf(D.chop[0]) : null); }
        else if (!s.fromCold) { t.t += dt; s.face = 0; if (t.t > 1.6) { s.fromCold = true; walkTo(s, fromCold(s)); } }
        else { s.fromCold = false; t.stage = 'chop'; t.t = 0; s.face = Math.PI; setHeld(s, '', null); }
      } else if (t.stage === 'chop') {
        t.t += dt; s.act = 'chop';
        if (near) { const key = D.chop.join() + Math.round(Math.min(1, t.t / CH.chop) * 8); if (boardBits[s.i].userData.key !== key) { boardBits[s.i].userData.key = key; for (const c of [...boardBits[s.i].children]) { boardBits[s.i].remove(c); c.geometry.dispose(); } boardBits[s.i].add(meshOf(choppedParts(D.chop, Math.min(1, t.t / CH.chop)))); } }
        if (t.t >= CH.chop) { t.stage = 'chopped'; t.t = 0; s.ticket = null; s.act = null; t.board = s.i; }
      }
    }
    // line cooks: take the chopped bowl, cook it at the right station, plate it on the pass
    for (const s of line) {
      let t = s.ticket;
      if (!t) { t = tickets.find((x) => x.stage === 'chopped'); if (t) { t.stage = 'carry'; s.ticket = t; const bx = prep[t.board].home[0]; walkTo(s, [[s.x, 1333.9], [bx + 0.4, 1328.6]]); } }
      if (!t) { if (s.path) stepWalk(s, dt); else s.face = 0; setHeld(s, '', null); s.act = null; continue; }
      const D = DISHES[t.dish], sx = stations[D.how] ?? stations.pan;
      if (t.stage === 'carry') {
        if (s.path) { if (stepWalk(s, dt)) { /* at the board */ } if (t.gotBowl) setHeld(s, 'bowl', () => meshOf([{ geo: CY(0.16, 0.1, 0.1, 14), color: 0xd6dadf, y: 0 }, ...choppedParts(D.chop, 1).map((p) => ({ ...p, y: (p.y || 0) + 0.02, x: (p.x || 0) * 0.4, z: (p.z || 0) * 0.4 }))])); }
        else if (!t.gotBowl) { t.gotBowl = true; const g = boardBits[t.board]; for (const c of [...g.children]) { g.remove(c); c.geometry.dispose(); } g.userData.key = ''; walkTo(s, [[s.x, 1328.6], [s.x, 1333.9], [sx, 1333.9]]); }
        else { t.stage = 'cook'; t.t = 0; s.face = 0; setHeld(s, '', null); }
      } else if (t.stage === 'cook') {
        t.t += dt; s.act = 'cook'; s.cookAt = sx;
        if (t.t >= (D.how === 'cold' ? 3 : CH.cook)) { t.stage = 'plate'; t.t = 0; s.act = null; walkTo(s, lineToPass(s, Math.min(K.pass.x1 - 0.8, K.pass.x0 + 0.8 + (t.id % 6) * 1.5))); }
      } else if (t.stage === 'plate') {
        if (s.path) { stepWalk(s, dt); setHeld(s, 'plate' + t.dish, () => meshOf(dishParts(t.dish))); }
        else { t.t += dt; s.face = Math.PI; if (t.t > CH.plate) { t.stage = 'ready'; t.passX = s.x; t.t = 0; s.ticket = null; setHeld(s, '', null); walkTo(s, passToLine(s)); } }
      }
    }
    // the plates waiting on the pass
    if (near) { const key = tickets.filter((t) => t.stage === 'ready').map((t) => t.id).join(); if (passPlates.userData.key !== key) { passPlates.userData.key = key; for (const c of [...passPlates.children]) { passPlates.remove(c); c.geometry.dispose(); } for (const t of tickets.filter((x) => x.stage === 'ready')) { const m = meshOf(dishParts(t.dish)); m.position.set(t.passX, FY + 1.04, K.pass.z); passPlates.add(m); } } }
    // servers: take a plate off the pass and carry it to the table
    for (const s of servers) {
      let t = s.ticket;
      if (!t) { t = tickets.find((x) => x.stage === 'ready' && !x.server); if (t) { t.server = s; s.ticket = t; walkTo(s, [[s.x, 1315.9], [t.passX, 1315.9], [t.passX, 1317.0]]); t.stage = 'serve'; t.got = false; } }
      if (!t) { if (s.path) stepWalk(s, dt); else s.face = Math.PI / 2; setHeld(s, '', null); continue; }
      if (t.stage === 'serve') {
        if (s.path) { stepWalk(s, dt, 1.4); if (t.got) setHeld(s, 'plate' + t.dish, () => meshOf(dishParts(t.dish))); }
        else if (!t.got) { t.got = true; passPlates.userData.key = '!'; const keep = tickets.filter((x) => x !== t); void keep; t.stage2 = 'carrying'; const T = t.who === 'you' ? (meal && meal.seat && meal.seat.table) : t.who; walkTo(s, toTable(s, T || tables[0])); t.passGone = true; }
        else { t.stage = 'served'; t.t = 0; setHeld(s, '', null); s.ticket = null; served(t); walkTo(s, [[s.x, s.z + 0.3], [aisleX(s.x), s.z + 0.3], [aisleX(s.x), 1315.9], [s.home[0], 1315.9], [s.home[0], s.home[1]]]); }
      }
    }
    // (a plate taken off the pass leaves it)
    for (const t of tickets) if (t.stage === 'serve' && t.got && t.stage !== 'ready') { /* drawn in the server's hands */ }
    for (let i = tickets.length - 1; i >= 0; i--) if (tickets[i].stage === 'served') tickets.splice(i, 1);
  }
  // NPC tables order now and then, so the kitchen is always busy; their plates sit on the table for a while
  let npcT = 6;
  const npcPlates = new THREE.Group(); inside.add(npcPlates);
  function served(t) {
    if (t.who === 'you') { if (meal) { meal.phase = 'eat'; meal.t = 0; say(`🍽️ Here you are: ${DISHES[t.dish].emoji} ${DISHES[t.dish].name}. Enjoy!`, 4000); } return; }
    const T = t.who; if (!T) return;
    const m = meshOf(dishParts(t.dish)); m.position.set(T.x + (T.seats[0].x - T.x) * 0.4, FY + 0.785, T.z + (T.seats[0].z - T.z) * 0.4); m.userData.until = performance.now() + 60000; npcPlates.add(m);
  }
  function stepNpc(dt) {
    npcT -= dt;
    for (const m of [...npcPlates.children]) if (performance.now() > m.userData.until) { npcPlates.remove(m); m.geometry.dispose(); }
    if (npcT > 0) return;
    npcT = 22 + (ticketNo * 37 % 17);
    if (tickets.length >= 4) return;
    const busy = tables.filter((T) => T.npc);
    const T = busy[(ticketNo * 5 + dayNow()) % busy.length];
    const menu = Object.keys(DISHES).filter((d) => !missingFor(DISHES[d].needs, stock).length);
    if (!T || !menu.length) return;
    newTicket(menu[(ticketNo * 3 + Math.floor(hourNow())) % menu.length], T);
  }

  // ================================================================ you at a table: the menu, the meal
  let meal = null;                                         // { seat, dish, phase: 'order'|'wait'|'eat'|'done', t }
  const myPlate = new THREE.Group(); inside.add(myPlate);
  let plateKey = '', panel = null;
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function sitDown(s) {
    if (!access()) return refuse();
    if (s.guest) return say('🪑 Somebody is sitting there.', 2500);
    if (s.kind === 'table') {
      const r = resv();
      if (!resvLive(r) || r.table !== s.table.n) return say(resvLive(r) ? `🪑 Your table is number ${r.table}, the one with the papaya RESERVED card.` : '🪑 The Papaya Grill\'s tables are by reservation. Book one in the Papaya Racing app (📅 Book), even for right now.', 6000);
    }
    seated = s;
    const msg = { table: 'Press E for the menu.', cinema: `Enjoy the show: ${cinemaWords()}.`, chill: 'Ahh, comfy. Press E to get up.', counter: 'Press E to get up.', sim: '' }[s.kind] || '';
    say(`🪑 You sit down on ${s.name}. ${msg}`, 5000);
  }
  function standUp() {
    const s = seated; if (!s) return;
    seated = null;
    if (env.moveTo) env.moveTo(s.x - Math.sin(s.face) * 0.8, (s.y ?? FY), s.z - Math.cos(s.face) * 0.8);
    if (meal && meal.seat === s && meal.phase !== 'done') say('🍽️ You stand up. Your food waits for you at your place.', 3500);
  }
  function openMenu() {
    closePanel();
    const s = seated; if (!s) return;
    const eating = meal && meal.phase !== 'done';
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;';
    const rows = Object.entries(DISHES).map(([id, d]) => { const miss = missingFor(d.needs, stock); return `<button type="button" data-dish="${id}" ${miss.length ? 'disabled' : ''} style="display:flex;width:100%;align-items:center;gap:10px;text-align:left;padding:9px 10px;margin:4px 0;border-radius:10px;border:none;background:${miss.length ? '#202125' : '#26282d'};color:${miss.length ? '#6b6f76' : '#fff'};cursor:${miss.length ? 'default' : 'pointer'};font:600 14px sans-serif;"><span style="font-size:22px;">${d.emoji}</span><span style="flex:1;">${d.name}<br><span style="color:#a8acb3;font-size:12px;font-weight:400;">${miss.length ? 'sold out until the next truck: no ' + miss.map((i) => INGREDIENTS[i].name.toLowerCase()).join(', ') : d.desc}</span></span><b style="color:#ff8000;">${d.price}</b></button>`; }).join('');
    panel.innerHTML = `<div style="width:min(460px,94vw);max-height:90vh;overflow:auto;background:#17181b;color:#fff;border-radius:18px;border:2px solid #ff8000;box-shadow:0 10px 40px #000;">
      <div style="background:#ff8000;color:#17181b;padding:12px 16px;font:italic 900 20px 'Segoe UI',sans-serif;">PAPAYA GRILL · TABLE ${s.table.n}</div>
      <div style="padding:12px 16px;">${eating ? `<p style="margin:4px 0 10px;color:#d8dbe0;">🍽️ ${mealWords()}</p>` : `<div style="color:#a8acb3;font-size:12px;margin-bottom:6px;">Everything is chopped and cooked in our kitchen, right there behind the glass. A papaya lemonade comes free.</div>${rows}`}
        <button type="button" data-act="stand" style="width:100%;margin-top:8px;padding:11px;border:none;border-radius:12px;background:#3a3d44;color:#fff;font:700 15px sans-serif;cursor:pointer;">🚶 Stand up</button>
        <button type="button" data-act="close" style="width:100%;margin-top:8px;padding:9px;border:none;border-radius:12px;background:none;color:#a8acb3;font:600 14px sans-serif;cursor:pointer;">Close (Esc)</button></div></div>`;
    document.body.appendChild(panel);
    const onKey = (e) => { if (!panel) { window.removeEventListener('keydown', onKey, true); return; } e.stopPropagation(); if (e.code === 'Escape') { closePanel(); window.removeEventListener('keydown', onKey, true); } };
    window.addEventListener('keydown', onKey, true);
    panel.addEventListener('click', (e) => {
      const d = e.target.closest('[data-dish]'); if (d && !d.disabled) { closePanel(); order(d.dataset.dish); return; }
      const b = e.target.closest('[data-act]'); if (!b && e.target === panel) return closePanel(); if (!b) return;
      closePanel(); if (b.dataset.act === 'stand') standUp();
    });
  }
  function order(dish) {
    const s = seated; if (!s || s.kind !== 'table') return false;
    if (meal && meal.phase !== 'done') { say('🍽️ Your food is already on its way!', 3000); return false; }
    const D = DISHES[dish]; if (!D) return false;
    const miss = missingFor(D.needs, stock);
    if (miss.length) { say(`🍽️ Sorry, the ${D.name} is sold out until the next truck (no ${miss.map((i) => INGREDIENTS[i].name.toLowerCase()).join(', ')}). The trucks come at 7 AM and 2 PM.`, 7000); return false; }
    const go = () => { const t = newTicket(dish, 'you'); if (!t || t.refused) return say('🍽️ Sorry, that just sold out!', 3000); meal = { seat: s, dish, phase: 'wait', t: 0, ticket: t }; say(`🍽️ Order in: ${D.emoji} ${D.name}. Watch the kitchen: a cook fetches it from the cold room, chops it, cooks it and a server brings it out.`, 7000); if (env.note) env.note('mclaren_meal'); };
    if (env.charge) env.charge('Papaya Grill', D.price, go, `${D.emoji} ${D.name}`); else go();
    return true;
  }
  const EAT_S = 24;
  function mealWords() {
    if (!meal) return '';
    const D = DISHES[meal.dish], t = meal.ticket;
    if (meal.phase === 'wait') return `${D.emoji} ${D.name}: ${{ new: 'the ticket is up in the kitchen', fetch: 'a cook is getting it from the cold room', chop: 'a cook is chopping it', chopped: 'chopped, waiting for the stove', carry: 'going to the stove', cook: `cooking on the ${D.how === 'cold' ? 'cold bench' : D.how}`, plate: 'being plated on the pass', ready: 'ready on the pass', serve: 'a server is bringing it' }[t && t.stage] || 'on its way'}.`;
    if (meal.phase === 'eat') return `You are eating your ${D.name}: ${Math.round(100 * meal.t / EAT_S)}% gone.`;
    return 'All finished.';
  }
  function updateMeal(dt) {
    if (!meal || meal.phase === 'done') { if (plateKey) { clearPlate(); plateKey = ''; } return; }
    if (meal.phase === 'eat' && seated === meal.seat) { meal.away = 0; meal.t += dt; if (meal.t >= EAT_S) { meal.phase = 'done'; say(`😋 That was good! The ${DISHES[meal.dish].name}, made from scratch at the Papaya Grill.`, 5000); if (env.note) env.note('mclaren_meal_done'); } }
    // up and gone for a minute and a half with the food on the table: the server clears it, so you can order again
    else if (meal.phase === 'eat' && (meal.away = (meal.away || 0) + dt) > 90) { meal.phase = 'done'; say('🍽️ A server cleared your table at the Papaya Grill.', 3500); }
    if (meal.phase === 'done') { clearPlate(); plateKey = ''; return; }
    const k = meal.phase === 'eat' ? 1 - meal.t / EAT_S : -1;
    const key = meal.phase === 'wait' ? 'drink' : `${meal.dish}:${Math.round(k * 6)}`;
    if (key !== plateKey) {
      plateKey = key; clearPlate();
      const s = meal.seat, T = s.table, px = T.x + (s.x - T.x) * 0.4, pz = T.z + (s.z - T.z) * 0.4;
      const list = key === 'drink' ? dishParts('drink') : [...dishParts(meal.dish, Math.max(0, k)), ...dishParts('drink').map((p) => ({ ...p, x: (p.x || 0) + 0.2 }))];
      const m = meshOf(list); m.position.set(px, FY + 0.785, pz); m.rotation.y = s.face; myPlate.add(m);
    }
  }
  function clearPlate() { for (const c of [...myPlate.children]) { myPlate.remove(c); c.geometry.dispose(); } }

  // ---- quick bites: pay at the counter, it is handed over at once (from the same cold room)
  let snack = null;                                        // { id, t, at: {x, z} }
  const snackMesh = new THREE.Group(); inside.add(snackMesh);
  function openQuick() {
    closePanel();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;';
    const rows = Object.entries(QUICK).map(([id, q]) => { const miss = missingFor(q.needs, stock); return `<button type="button" data-q="${id}" ${miss.length ? 'disabled' : ''} style="display:flex;width:100%;align-items:center;gap:10px;text-align:left;padding:9px 10px;margin:4px 0;border-radius:10px;border:none;background:${miss.length ? '#202125' : '#26282d'};color:${miss.length ? '#6b6f76' : '#fff'};cursor:pointer;font:600 14px sans-serif;"><span style="font-size:22px;">${q.emoji}</span><span style="flex:1;">${q.name}${miss.length ? '<br><span style="font-size:12px;">sold out until the next truck</span>' : ''}</span><b style="color:#ff8000;">${q.price}</b></button>`; }).join('');
    panel.innerHTML = `<div style="width:min(420px,94vw);background:#17181b;color:#fff;border-radius:18px;border:2px solid #ff8000;"><div style="background:#ff8000;color:#17181b;padding:12px 16px;font:italic 900 20px 'Segoe UI',sans-serif;">QUICK BITES</div><div style="padding:12px 16px;">${rows}<button type="button" data-act="close" style="width:100%;margin-top:8px;padding:9px;border:none;border-radius:12px;background:none;color:#a8acb3;font:600 14px sans-serif;cursor:pointer;">Close (Esc)</button></div></div>`;
    document.body.appendChild(panel);
    const onKey = (e) => { if (!panel) { window.removeEventListener('keydown', onKey, true); return; } e.stopPropagation(); if (e.code === 'Escape') { closePanel(); window.removeEventListener('keydown', onKey, true); } };
    window.addEventListener('keydown', onKey, true);
    panel.addEventListener('click', (e) => { const q = e.target.closest('[data-q]'); if (q && !q.disabled) { closePanel(); quick(q.dataset.q); return; } const b = e.target.closest('[data-act]'); if (b || e.target === panel) closePanel(); });
  }
  function quick(id) {
    const q = QUICK[id]; if (!q) return false;
    const miss = missingFor(q.needs, stock);
    if (miss.length) { say(`🍿 Sorry, no ${q.name} until the next truck.`, 4000); return false; }
    const go = () => { use(q.needs); snack = { id, t: 0 }; say(`${q.emoji} "One ${q.name}, here you go!" ${id === 'popcorn' ? 'Take it into the Papaya Cinema.' : 'Enjoy it at the counter or a high table.'}`, 5000); if (env.note) env.note('mclaren_snack'); };
    if (env.charge) env.charge('Papaya Lounge Quick Bites', q.price, go, `${q.emoji} ${q.name}`); else go();
    return true;
  }
  function updateSnack(dt, px, pz) {
    if (!snack) { if (snackMesh.children.length) { for (const c of [...snackMesh.children]) { snackMesh.remove(c); c.geometry.dispose(); } } return; }
    snack.t += dt;
    const sp = seated && seated.food ? seated.food : seated && seated.kind === 'cinema' ? { x: seated.x - 0.1, z: seated.z + 0.46, y: seated.y + 0.6 } : null;
    const k = Math.max(0, 1 - snack.t / 40), key = snack.id + Math.round(k * 5) + (sp ? sp.x : 'hand');
    if (snack.t > 40) { snack = null; return; }
    if (snackMesh.userData.key !== key) {
      snackMesh.userData.key = key; for (const c of [...snackMesh.children]) { snackMesh.remove(c); c.geometry.dispose(); }
      const m = meshOf(dishParts(snack.id, sp ? k : 1)); snackMesh.add(m);
    }
    if (sp) snackMesh.position.set(sp.x, sp.y ?? FY + (seated.kind === 'counter' && seated.z > qb.z + 0.5 && seated.z < qb.z + 1.5 ? 1.11 : 1.02), sp.z);
    else snackMesh.position.set(px + 0.25, FY + 0.95, pz);      // carried (roughly at your hand)
  }

  // ================================================================ the cinema: live race or replays
  let cineT = 0, drawT = 0;
  const RCARS = [[PAPAYA, '1'], [PAPAYA, '81'], [0xdc0000, ''], [0x1e41ff, ''], [0x00a19c, ''], [0xf4f4f2, ''], [0x2b2d31, ''], [0x37bedd, '']];
  const SHOWS = ['M23 · 1976 JAPAN', 'MP4/4 · 1988 MONACO', 'MCL38 · 2024 MIAMI', 'MCL40 · TX Speedway PRACTICE'];
  const SHOW_TOP = [['HUN', 'MAS'], ['SEN', 'PRO'], ['NOR', 'PIA'], ['NOR', 'PIA']], SHOW_NO = [['11', '12'], ['12', '11'], ['4', '81'], ['1', '81']];   // the two papaya cars at the front in each replay
  const trackPt = (a) => [Math.cos(a) + 0.28 * Math.cos(2 * a + 0.6), 0.55 * Math.sin(a) + 0.18 * Math.sin(3 * a)];
  function drawReplay(t) {
    const { g, tx } = replay, W = 512, H = 288, show = SHOWS[Math.floor(t / 90) % SHOWS.length];
    g.fillStyle = '#0d0f14'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff8000'; g.fillRect(0, 0, W, 34); g.fillStyle = '#17181b'; g.font = 'bold 19px sans-serif'; g.textAlign = 'left'; g.fillText(`PAPAYA REPLAYS · ${show}`, 12, 24);
    const lap = 1 + Math.floor(t / 20) % 56; g.fillStyle = '#17181b'; g.fillText(`LAP ${lap}`, W - 82, 24);
    const cx = 182, cy = 162, sx = 120, sy = 160;
    g.strokeStyle = '#4b4f58'; g.lineWidth = 14; g.beginPath();
    for (let i = 0; i <= 120; i++) { const [x, y] = trackPt(i / 120 * Math.PI * 2); i ? g.lineTo(cx + x * sx, cy + y * sy) : g.moveTo(cx + x * sx, cy + y * sy); }
    g.closePath(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    RCARS.forEach(([col, n], i) => {
      const a = t * 0.3 - i * 0.15 - (i > 1 ? 0.3 : 0) + (i === 1 ? 0.04 * Math.sin(t * 0.4) : 0), [x, y] = trackPt(a);
      g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.beginPath(); g.arc(cx + x * sx, cy + y * sy, n ? 8 : 6, 0, 7); g.fill();
      if (n) { g.fillStyle = '#47c7fc'; g.font = 'bold 11px sans-serif'; g.fillText(SHOW_NO[Math.floor(t / 90) % SHOWS.length][i] || n, cx + x * sx - 7, cy + y * sy - 11); }
    });
    g.fillStyle = '#1b1e26'; g.fillRect(370, 46, 132, 140);
    [['1', SHOW_TOP[Math.floor(t / 90) % SHOWS.length][0], '#ff8000', 'LEADER'], ['2', SHOW_TOP[Math.floor(t / 90) % SHOWS.length][1], '#ff8000', '+' + (0.9 + Math.abs(Math.sin(t * 0.3))).toFixed(1)], ['3', '···', '#dc0000', '+5.2'], ['4', '···', '#1e41ff', '+8.7']].forEach(([p, nm, c, gap], i) => { const y = 70 + i * 30; g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText(p, 378, y); g.fillStyle = c; g.fillRect(394, y - 13, 4, 16); g.fillStyle = '#fff'; g.fillText(nm, 404, y); g.fillStyle = '#9aa0aa'; g.font = '12px sans-serif'; g.fillText(gap, 448, y); });
    const msg = ['PAPAYA 1-2!', `FASTEST LAP: ${SHOW_TOP[Math.floor(t / 90) % SHOWS.length][0]}`, 'PIT STOP 1.9 s', 'GO PAPAYA!'][Math.floor(t / 6) % 4];
    g.fillStyle = '#ff8000'; g.fillRect(370, 200, 132, 30); g.fillStyle = '#17181b'; g.font = 'bold 13px sans-serif'; g.fillText(msg, 375, 220);
    tx.needsUpdate = true;
  }
  let capText = '';
  function drawCap(text) {
    if (text === capText) return; capText = text;
    const { g, tx } = capTex; g.fillStyle = '#17181b'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#ff8000'; g.fillRect(0, 0, 8, 64);
    g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 60), 24, 33); tx.needsUpdate = true;
  }
  const feedLive = () => !!(env.feed && env.feed.live && env.feed.live());
  function cinemaWords() { return feedLive() ? 'showing the race LIVE from TX Speedway' : `showing Papaya Replays (${SHOWS[Math.floor(cineT / 90) % SHOWS.length]})`; }
  function updateCinema(dt, px, pz, inCinema) {
    cineT += dt;
    const live = feedLive();
    if (inCinema && live) env.feed.want();
    const want = live ? env.feed.texture : replay.tx;
    if (cinema.screen.material.map !== want) { cinema.screen.material.map = want; cinema.screen.material.needsUpdate = true; }
    drawT -= dt;
    if (inCinema && drawT <= 0) { drawT = 0.12; if (!live) drawReplay(cineT); drawCap(live ? `🔴 LIVE · ${String(env.feed.caption ? env.feed.caption() : 'TX Speedway RACE TV').replace(/^📺\s*/, '')}` : `🎬 PAPAYA REPLAYS · ${SHOWS[Math.floor(cineT / 90) % SHOWS.length]} · next show in ${Math.ceil(90 - cineT % 90)} s`); }
  }

  // ---- the simulators
  let simRun = null, simCount = 0;
  function drawSim(t, fast) {
    const { g, tx } = simTex, W = 384, H = 216, bend = Math.sin(t * 0.7) * 60 + Math.sin(t * 1.9) * 20, sp = fast ? 3 : 1;
    const sky = g.createLinearGradient(0, 0, 0, 90); sky.addColorStop(0, '#6fa6e0'); sky.addColorStop(1, '#cfe3f5'); g.fillStyle = sky; g.fillRect(0, 0, W, 90);
    g.fillStyle = '#4f8a3a'; g.fillRect(0, 90, W, H - 90);
    for (let k = 0; k < 14; k++) {
      const y0 = 90 + k * k * 0.66, y1 = 90 + (k + 1) * (k + 1) * 0.66, w0 = 12 + k * k * 1.6, w1 = 12 + (k + 1) * (k + 1) * 1.6;
      const c0 = W / 2 + bend * (1 - k / 14) ** 2, c1 = W / 2 + bend * (1 - (k + 1) / 14) ** 2;
      g.fillStyle = '#55585e'; g.beginPath(); g.moveTo(c0 - w0, y0); g.lineTo(c0 + w0, y0); g.lineTo(c1 + w1, y1); g.lineTo(c1 - w1, y1); g.fill();
      g.fillStyle = (Math.floor(k - t * 6 * sp) % 2 + 2) % 2 ? '#ff8000' : '#fff';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c0 + s * w0, y0); g.lineTo(c0 + s * w0 * 1.12, y0); g.lineTo(c1 + s * w1 * 1.12, y1); g.lineTo(c1 + s * w1, y1); g.fill(); }
    }
    g.fillStyle = '#17181b'; g.beginPath(); g.ellipse(W / 2, H + 30, 120, 75, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#ff8000'; g.fillRect(W / 2 - 40, H - 40, 80, 18); g.fillStyle = '#17181b'; g.font = 'bold 13px sans-serif'; g.textAlign = 'left';
    g.fillText(simRun ? `LAP ${(simRun.t).toFixed(1)}s` : 'MCL40 · PRACTICE', W / 2 - 38, H - 26);
    tx.needsUpdate = true;
  }
  function simDrive(sim) {
    if (!access()) return refuse();
    if (seated === sim.seat) return;
    if (seated || simRun) return say('🎮 One lap at a time!', 2500);
    seated = sim.seat; simRun = { sim, t: 0 };
    say('🎮 You climb into the papaya simulator. Lights out… go! (One flying lap of our own test track.)', 5000);
  }
  function simFinish() {
    simRun = null; simCount++;
    const r = mulberry32(((dayNow() * 977 + Math.floor(hourNow() * 60) * 31 + simCount * 7919) >>> 0) + 17);
    const lap = 77 + r() * 4.5, key = 'tcnm_mclaren_sim_best';
    let best = parseFloat(ls(key));
    const pb = !(best > 0) || lap < best; if (pb) ls(key, lap.toFixed(3));
    const f = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(3).padStart(6, '0')}`;
    standUp();
    say(`🏁 Lap time ${f(lap)}!${pb ? ' Your best ever on the papaya simulator! 🎉' : ` Your best is ${f(best)}.`}`, 7000);
  }

  // ================================================================ the Papaya Racing app
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const orders = () => { try { return JSON.parse(ls(ORDERS_KEY) || '[]'); } catch (e) { return []; } };
  const readyOrders = () => orders().filter((o) => nowH() >= o.ready);
  function shipOrder(id) {
    const x = MCLAREN_APP_ITEMS().find((i) => i.id === id); if (!x) return false;
    const go = () => { const list = orders(); list.push({ id, ready: nowH() + 1 / 3 }); ls(ORDERS_KEY, JSON.stringify(list)); say(`📦 Ordered: ${x.name}. Pick it up at the Papaya Lounge member desk in about 20 minutes.`, 6000); };
    if (env.charge) env.charge('Papaya Racing app shop', x.price, go, `${x.emoji} ${x.name}`); else go();
    return true;
  }
  function pickUp() {
    const ready = readyOrders(); if (!ready.length) return false;
    ls(ORDERS_KEY, JSON.stringify(orders().filter((o) => nowH() < o.ready)));
    for (const o of ready) if (env.give) env.give(o.id);
    const names = ready.map((o) => (MCLAREN_APP_ITEMS().find((i) => i.id === o.id) || { name: o.id }).name);
    say(`📦 "Here are your Papaya Racing app orders!" ${names.join(', ')}. They are in your backpack.`, 7000);
    return true;
  }
  function nextTruck() { const t = nowH(), d = Math.floor(t / 24); for (const dd of [d, d + 1]) for (const h of DELIVERIES) if (dd * 24 + h > t - tU) return { day: dd, h }; return { day: d + 1, h: DELIVERIES[0] }; }
  // the news: lounge news from the game itself, and Papaya Racing stories (our own, family-friendly)
  const STORIES = [
    ['🏎️', 'The MCL40 gets a new front wing for Austin', 'The team says it helps the car through TX Speedway\'s fast esses.'],
    ['🔧', 'Pit crew practice: 1.9 seconds!', 'The crew changed four tyres in under two seconds in practice at the factory in Woking, England.'],
    ['🧡', 'Why papaya?', 'Bruce Papaya Racing\'s cars raced in papaya orange in the 1960s. The colour came back to F1 in 2017.'],
    ['🏆', 'The MP4/4: 15 wins from 16 races', 'In 1988 the MP4/4 won almost every race. Look for it in the Papaya Cinema replays.'],
    ['🚗', 'Papaya Racing F1: the driver sits in the middle', 'The 1992 Papaya Racing F1 road car has three seats with the driver in the centre.'],
    ['🎮', 'Beat the papaya simulator', 'Lounge members can drive a lap in the Chill Zone. Under 1:18 is very fast!'],
    ['🌎', 'Lando and Oscar visit young fans', 'The drivers spent the morning at a school karting day, signing helmets.'],
  ];
  const CARS = [
    ['MCL40', '2026', 'This year\'s race car. Lando Norris drives number 1, Oscar Piastri number 81.'],
    ['MCL38', '2024', 'Won the constructors\' championship, Papaya Racing\'s first since 1998.'],
    ['MP4/4', '1988', 'Ayrton Senna and Alain Prost won 15 of the 16 races with it.'],
    ['M23', '1974 · 1976', 'Emerson Fittipaldi (1974) and James Hunt (1976) were world champions in it.'],
    ['Papaya Racing F1', '1992 road car', 'Three seats, the driver in the middle, a V12 engine.'],
    ['Papaya Racing P1', '2013 hypercar', 'A hybrid: a petrol engine and an electric motor together.'],
    ['Papaya Racing Senna', '2018', 'A track car named after Ayrton Senna.'],
    ['Papaya Racing W1', '2024 hypercar', 'The newest Papaya Racing hypercar.'],
  ];
  let appTab = 'news', mclarenAppOn = false;
  function registerMcLarenApp() {
    if (mclarenAppOn) return; mclarenAppOn = true;
    registerPhoneApp({
      id: 'mclaren', name: 'Papaya Racing', icon: '🧡', bg: 'linear-gradient(160deg,#ff8000,#b85600)', title: '🧡 Papaya Racing', live: true,
      paint(content, repaint) {
        content.style.background = '#111';
        const tabs = `<div style="display:flex;gap:6px;padding:12px 12px 0;">${[['news', '📰 News'], ['cars', '🏎️ Cars'], ['shop', '🛍️ Shop'], ['book', '📅 Book']].map(([k, l]) => `<button type="button" data-tab="${k}" style="flex:1;padding:9px 4px;border-radius:12px;border:none;font:800 13px sans-serif;cursor:pointer;background:${appTab === k ? '#ff8000' : '#2c2c2e'};color:${appTab === k ? '#17181b' : '#fff'};">${l}</button>`).join('')}</div>`;
        const card = (inner, border = '#3a3a3c') => `<div style="margin-top:10px;padding:12px;border-radius:14px;background:#1c1c1e;border:1px solid ${border};">${inner}</div>`;
        let body = '';
        if (appTab === 'news') {
          const live = feedLive(), nt = nextTruck(), off = offList();
          body += card(`<div style="font:italic 900 18px 'Segoe UI',sans-serif;color:#ff8000;">PAPAYA LOUNGE · HOUSTON</div><div style="color:#c7c7cc;font-size:13px;margin-top:4px;">${access() ? `✅ ${access() === 'member' ? 'Member' : esc(accessWords(access()))}` : 'Not a member yet: join at the member desk'}</div>`, '#ff8000');
          body += card(`<b>🎬 Papaya Cinema</b><br><span style="color:#c7c7cc;font-size:13px;">${live ? `🔴 LIVE now: ${esc(env.feed.caption ? env.feed.caption() : 'the TX Speedway race')}` : `Now: ${esc(SHOWS[Math.floor(cineT / 90) % SHOWS.length])}. Races from TX Speedway are shown live.`}</span>`);
          body += card(`<b>🚚 Fresh food</b><br><span style="color:#c7c7cc;font-size:13px;">Next truck from Texas Pantry Kitchens: ${nt.day > dayNow() ? 'tomorrow ' : ''}${fmtH(nt.h)}. ${off.length ? `Sold out until then: ${off.map((d) => DISHES[d].name).join(', ')}.` : 'Everything on the menu is in.'}${unload.short ? ' (The last truck had no bread, pasta or rice: the ship with flour was late.)' : ''}</span>`);
          const d = dayNow();
          for (let i = 0; i < 3; i++) { const [e, h, s] = STORIES[(d * 3 + i) % STORIES.length]; body += card(`<b>${e} ${esc(h)}</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(s)}</span>`); }
          if (env.weekend) { const w = env.weekend(); if (w && w.weekendNo != null) body += card(`<b>🏁 Race Weekend ${w.weekendNo}</b><br><span style="color:#c7c7cc;font-size:13px;">Go papaya at TX Speedway! Follow Lando #1 and Oscar #81 live in the Papaya Cinema.</span>`); }
        } else if (appTab === 'cars') {
          for (const [n, y, s] of CARS) body += card(`<b style="color:#ff8000;">${esc(n)}</b> <span style="color:#8e8e93;font-size:12px;">${esc(y)}</span><br><span style="color:#c7c7cc;font-size:13px;">${esc(s)}</span>`);
          body += card('<span style="color:#c7c7cc;font-size:13px;">See them as models in the Papaya Store, and the life-size Brick Blocks MCL40 in the Chill Zone.</span>');
        } else if (appTab === 'shop') {
          const rdy = readyOrders().length, wait = orders().length - rdy;
          body += card(`<span style="color:#c7c7cc;font-size:13px;">📦 Pick up at the <b style="color:#fff;">Papaya Lounge member desk</b>, about 20 minutes after you order.${rdy ? `<br><b style="color:#30d158;">${rdy} order${rdy > 1 ? 's' : ''} ready to pick up!</b>` : ''}${wait ? `<br>${wait} on the way.` : ''} Lounge exclusives are only sold in the Papaya Store.</span>`);
          for (const x of MCLAREN_APP_ITEMS()) body += `<div style="display:flex;align-items:center;gap:10px;padding:10px;margin-top:8px;border-radius:14px;background:#1c1c1e;"><div style="font-size:24px;width:32px;text-align:center;">${x.emoji}</div><div style="flex:1;min-width:0;"><div style="font:700 14px sans-serif;">${esc(x.name)}</div><div style="color:#8e8e93;font-size:12px;">${esc(String(x.sub || '').replace(/^(Papaya Racing app only|Papaya Store · Papaya Racing app) · /, ''))}</div></div><button type="button" data-buy="${x.id}" style="flex:none;padding:8px 10px;border-radius:10px;border:none;background:#ff8000;color:#17181b;font:800 13px sans-serif;cursor:pointer;">${x.price} 🪙</button></div>`;
        } else {
          const r = resv(), ok = r && resvFuture(r);
          if (!access()) body += card('<b>Members only</b><br><span style="color:#c7c7cc;font-size:13px;">Join the Papaya Lounge at the member desk (2,000 coins) to book tables.</span>');
          else {
            body += card(ok ? `<b>✅ ${esc(resvWords())}</b><br><button type="button" data-cancel style="margin-top:8px;padding:8px 12px;border-radius:10px;border:none;background:#3a3a3c;color:#fff;font:700 13px sans-serif;cursor:pointer;">Cancel booking</button>` : '<b>Book a table at the Papaya Grill</b><br><span style="color:#c7c7cc;font-size:13px;">Free for members. Your table is held from half an hour before until three hours after.</span>', ok ? '#30d158' : '#3a3a3c');
            if (!ok) body += [['now', 'Right now'], ...SLOTS.map((s) => [s.h, s.name])].map(([k, l]) => `<button type="button" data-slot="${k}" style="display:block;width:100%;margin-top:8px;padding:12px;border-radius:12px;border:none;background:#ff8000;color:#17181b;font:800 15px sans-serif;cursor:pointer;">📅 ${esc(l)}</button>`).join('');
            body += card(`<b>🍔 The menu</b>${Object.values(DISHES).map((d) => `<div style="font-size:13px;color:#e5e5ea;margin-top:4px;">${d.emoji} ${esc(d.name)} <span style="color:#ff8000;">${d.price}</span> <span style="color:#8e8e93;">· ${esc(d.desc)}</span></div>`).join('')}`);
          }
        }
        body += `<button type="button" data-go style="display:block;width:100%;margin-top:12px;padding:12px;border-radius:12px;border:none;background:#2c2c2e;color:#fff;font:700 15px sans-serif;cursor:pointer;">Go to the Papaya Lounge</button>`;
        content.innerHTML = tabs + `<div style="padding:4px 12px 16px;">${body}</div>`;
        content.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { appTab = b.dataset.tab; repaint(); }));
        content.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { shipOrder(b.dataset.buy); setTimeout(repaint, 80); }));
        content.querySelectorAll('[data-slot]').forEach((b) => b.addEventListener('click', () => { book(b.dataset.slot === 'now' ? 'now' : +b.dataset.slot); setTimeout(repaint, 60); }));
        const c = content.querySelector('[data-cancel]'); if (c) c.addEventListener('click', () => { cancelBooking(); repaint(); });
        content.querySelector('[data-go]').addEventListener('click', () => { if (env.goTo) env.goTo(PLACE.name); });
      },
    });
  }
  if (appInstalled()) registerMcLarenApp();
  const PLACE = { name: 'Papaya Racing Papaya Lounge, Houston', x: DOOR.xc, z: 1340.5, kind: 'stop' };

  function kitchenWords() {
    const by = (st) => tickets.filter((t) => t.stage === st).length;
    const busy = tickets.length ? `Right now: ${by('fetch')} being fetched from the cold room, ${by('chop')} being chopped, ${by('cook')} cooking, ${by('ready') + by('serve')} on the way to tables.` : 'Quiet for a moment: the cooks are cleaning their boards.';
    const nt = nextTruck();
    return `👀 The kitchen: everything comes in fresh on the truck, is chopped on the prep table and cooked on the line. ${busy} Next truck: ${nt.day > dayNow() ? 'tomorrow ' : ''}${fmtH(nt.h)}.`;
  }
  function drawBoard() {
    const { g, tx } = boardTex, W = 512, H = 320;
    g.fillStyle = '#17181b'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff8000'; g.fillRect(0, 0, W, 40);
    g.fillStyle = '#17181b'; g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillText('COLD ROOM STOCK', 12, 28);
    const nt = nextTruck(); g.font = 'bold 16px sans-serif'; g.textAlign = 'right'; g.fillText(`next truck ${fmtH(nt.h)}`, W - 10, 27); g.textAlign = 'left';
    ING_IDS.forEach((id, i) => {
      const x = 12 + (i % 2) * 252, y = 66 + Math.floor(i / 2) * 36, n = stock[id] || 0, full = INGREDIENTS[id].crate * 3;
      g.fillStyle = '#fff'; g.font = '17px sans-serif'; g.fillText(`${INGREDIENTS[id].emoji} ${INGREDIENTS[id].name}`, x, y);
      g.fillStyle = '#3a3d44'; g.fillRect(x, y + 6, 200, 8); g.fillStyle = n ? (n < 4 ? '#f2d23a' : '#30d158') : '#ff453a'; g.fillRect(x, y + 6, 200 * Math.min(1, n / full), 8);
      g.fillStyle = '#9aa0aa'; g.font = '13px sans-serif'; g.fillText(n ? String(n) : 'OUT', x + 206, y + 14);
    });
    tx.needsUpdate = true;
  }

  // ================================================================ every frame
  let wasIn = false, tick = 0, boardT = 0, simT = 0;
  function update(dt, px, py, pz) {
    const near = Math.hypot(px - 2790, pz - 1318) < NEAR_R;
    inside.visible = near;
    const inNow = inBuilding(px, py, pz);
    if (near && env.showCar) env.showCar.rotation.y += dt * 0.2;
    // the truck and the dock: from the clock (every frame near, a few times a second far away)
    const dl = deliveryNow();
    const phase = (near || !(tick = (tick + 1) % 8)) ? placeTruck(dl, dt) : null;
    updateDock(dl, phase || (dl ? 'unload?' : null), dt, near);
    if (!near) { if (meal && meal.phase === 'eat') { meal.phase = 'done'; clearPlate(); plateKey = ''; } if (stockDirty) { stockDirty = false; showStock(); } return; }   // (left the lounge: the table is cleared)
    stepKitchen(dt, true); stepNpc(dt);
    animateStaff(dt);
    updateMeal(dt); updateSnack(dt, px, pz);
    const inCinema = px > cinema.x0 && px < cinema.x1 && pz > cinema.z0 && pz < cinema.z1 && inNow;
    updateCinema(dt, px, pz, inCinema || (seated && seated.kind === 'cinema'));
    if (simRun) { simRun.t += dt; if (simRun.t > 14) simFinish(); }
    simT -= dt; if (inNow && simT <= 0) { simT = 0.12; drawSim(cineT, !!simRun); }
    boardT -= dt; if (boardT <= 0 || stockDirty) { boardT = 2; if (stockDirty) { stockDirty = false; showStock(); } drawBoard(); }
    // your reserved table's card
    const r = resv(), mine = r && resvFuture(r) ? r.table : 0; for (const T of tables) T.card.visible = T.n === mine;
    if (seated && env.hold) { const sp = seatPos(seated); env.hold(sp.x, sp.y, sp.z, sp.face); }
    if (inNow && !wasIn && access()) say(`🧡 Welcome to the Papaya Racing Papaya Lounge! ${cinemaWords()[0].toUpperCase() + cinemaWords().slice(1)} in the Papaya Cinema.`, 5000);
    wasIn = inNow;
  }
  // the staff's arms and legs: walking, chopping, stirring
  function animateStaff(dt) {
    const tt = performance.now() / 1000;
    for (const s of [...prep, ...line, ...servers]) {
      s.g.position.set(s.x, FY, s.z); s.g.rotation.y = s.face ?? 0;
      const moving = !!s.path;
      animateHuman(s.rig, { speed: moving ? 1.4 : 0 }, dt);
      if (!moving && s.act === 'chop') { s.rig.armR.rotation.x = -1.0 - 0.45 * Math.max(0, Math.sin(tt * 11)); s.rig.armL.rotation.x = -0.9; }
      else if (!moving && s.act === 'cook') { s.rig.armR.rotation.x = -1.1 + 0.15 * Math.sin(tt * 4); s.rig.armL.rotation.x = -0.6 - 0.25 * Math.max(0, Math.sin(tt * 2.2)); }
      else if (s.heldKey) { s.rig.armR.rotation.x = s.rig.armL.rotation.x = -1.2; }
      // what they hold, in front of them at waist height
      if (s.held.children.length) { s.held.visible = true; s.held.position.set(s.x + Math.sin(s.face) * 0.4, FY + 0.95, s.z + Math.cos(s.face) * 0.4); s.held.rotation.y = s.face; } else s.held.visible = false;
    }
    // flames and steam over the cooking stations
    const cooking = line.filter((s) => s.act === 'cook');
    flames.forEach((f, i) => { const s = cooking[i >> 1]; f.visible = !!s && DISHES[s.ticket.dish].how !== 'cold' && DISHES[s.ticket.dish].how !== 'fryer'; if (f.visible) { f.position.set(s.cookAt + (i % 2 ? 0.5 : -0.5) * (DISHES[s.ticket.dish].how === 'grill' ? 1.4 : 1), FY + 0.97, K.line.z); f.scale.y = 0.7 + 0.5 * Math.abs(Math.sin(tt * 13 + i)); } });
    // what is in the pans
    const key = cooking.map((s) => s.ticket.dish + s.cookAt).join();
    if (panBits.userData.key !== key) { panBits.userData.key = key; for (const c of [...panBits.children]) { panBits.remove(c); c.geometry.dispose(); }
      for (const s of cooking) { const D = DISHES[s.ticket.dish]; const L = D.how === 'grill' ? [{ geo: CY(0.08, 0.08, 0.025, 14), color: 0x6b3a22, x: -0.3 }, { geo: CY(0.08, 0.08, 0.025, 14), color: 0x6b3a22, x: 0.3 }] : D.how === 'pan' ? [{ geo: CY(0.17, 0.15, 0.05, 18), color: BLK }, { geo: CY(0.02, 0.02, 0.3, 6), color: BLK, x: 0.3, rz: Math.PI / 2 }, ...choppedParts(D.chop, 1).map((p) => ({ ...p, y: (p.y || 0) + 0.02, x: (p.x || 0) * 0.5, z: (p.z || 0) * 0.5 }))] : D.how === 'fryer' ? [{ geo: B(0.35, 0.12, 0.25), color: 0xc9ced4, y: 0.12 }, ...choppedParts(['potato'], 1).map((p) => ({ ...p, y: (p.y || 0) + 0.15 }))] : D.how === 'pot' ? [{ geo: CY(0.19, 0.19, 0.01, 16), color: 0xf2d28a, y: 0.42 }] : [{ geo: CY(0.06, 0.025, 0.07, 14), color: 0xdfe7ef, y: 0.04 }];
        const m = meshOf(L); m.position.set(s.cookAt, FY + 0.95, K.line.z); panBits.add(m); } }
    steam.forEach((p, i) => { const s = cooking[i % Math.max(1, cooking.length)]; p.m.visible = !!s; if (!s) return; p.t = (p.t + dt * 0.45) % 1; p.m.position.set(s.cookAt + Math.sin(i * 2.3) * 0.25, FY + 1.05 + p.t * 1.5, K.line.z + Math.cos(i * 1.7) * 0.15); p.m.scale.setScalar(0.6 + p.t * 1.6); p.m.material.opacity = 0.35 * (1 - p.t); });
  }

  function near(x, z) {
    if (x < SITE.x0 - 4 || x > YARD.x1 + 4 || z < SITE.z0 - 4 || z > SITE.z1 + 8) return [];
    const list = [...amenities, ...shop.amenities];
    // every free seat (and your own while you sit: E opens the menu or gets you up)
    for (const s of seats) {
      if (s.guest || s.kind === 'sim') continue;
      if (seated && seated !== s) continue;
      if (!seated && Math.hypot(s.x - x, s.z - z) > 1.2) continue;
      list.push({ x: s.x, z: s.z, y: s.y ?? FY, r: seated === s ? 1.5 : 0.85, get label() { return seated === s ? (s.kind === 'table' ? `🍽️ Press E — the menu${meal && meal.seat === s && meal.phase !== 'done' ? ' (' + mealWords().replace(/\.$/, '') + ')' : ''}` : '🚶 Press E — get up') : `🪑 Press E — sit on ${s.name}`; }, use: () => { if (seated === s) { if (s.kind === 'table') openMenu(); else standUp(); } else sitDown(s); } });
    }
    return list;
  }
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) { const a = foot[i], b = foot[j]; if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${a[0]} × ${b[0]}`); }
    for (const f of foot) if (f[1] < BLD.x0 - 0.01 || f[3] > BLD.x1 + 0.01 || f[2] < BLD.z0 - 0.01 || f[4] > BLD.z1 + 0.01) bad.push(`${f[0]} outside the walls`);
    return bad;
  }

  return {
    group: root, inside, update, near, guard, env, amenities, seats, tables, foot, checkClear, tickets, stock: () => ({ ...stock }),
    get seated() { return seated ? seatPos(seated) : null; },
    get meal() { return meal ? { dish: meal.dish, phase: meal.phase, stage: meal.ticket && meal.ticket.stage, table: meal.seat.table.n } : null; },
    sit: (id) => sitDown(seats[id]), standUp, order, openMenu, closePanel, quick, join, book, cancelBooking, access, isMember, deskTalk, grillHost,
    shipOrder, pickUp, orders, readyOrders, offList, newTicket, deliveryNow, planFor, truck, paths: { A: PA, B: PB, C: PC },
    setClock: (h) => { fakeNow = h; }, hourNow, nowH, dayNow, staff: { prep, line, servers, workers }, unload, simDrive: (i) => simDrive(sims[i]),
    setStock: (s) => { Object.assign(stock, s); stockDirty = true; save(); }, cinemaWords, kitchenWords, resv, resvLive, giveApp,
    PLACE, places: [PLACE], SITE, BLD, YARD,
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    shop,
  };
}

// a person you meet face to face: the full rig (gfx/human.js)
function rigPerson(parent, look, x, y, z, face, scale = 0.64) {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h);
  return { rig, g: h };
}
