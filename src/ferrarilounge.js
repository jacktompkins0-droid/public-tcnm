// ferrarilounge.js — the FERRARI LOUNGE, downtown Austin (asked for by the owner, 9 Dec 2026): "There you can buy
// exclusive Ferrari diecasts, eat special 3 course meals and even sit by Charles Leclerc. Every night Charles Leclerc
// (and or) Lewis Hamilton will go and drive to the lounge and enjoy a dinner." And: "a white and red Ferrari hoodie, 50
// dollars. In order to enter you must have the Ferrari app on your phone and have spent 2,000 dollars on a reservation."
//
// Where: its own block west of Congress Avenue, across the avenue from Republic Square (the Scuderia fan zone), x 1747
// .. 1829, z 619 .. 657 (austin.js OWN_BLOCKS: the town's lots there are worked out but not built). One storey, 7.4 m,
// glass on the street sides under a Rosso Corsa band with the name lit, a black canopy and a red carpet at the door
// on the avenue.
//
// Inside, from the door:
//   THE FOYER         reception (the host checks you in), the SF-26 on a turntable plinth, sofas. A dark wood screen
//                     with one opening closes it off: past it you need to be let in.
//   THE BOUTIQUE      (north-west) Ferrari Lounge exclusives: grand prix die-casts from the 312T to the SF-26, road
//                     cars, the 499P, and the white and red hoodie (also on a mannequin at the front). Paid at the till
//                     like any store; die-casts go on your display shelves at home like any other die-cast.
//   THE BAR           (north) Italian lemonade and sodas, free.
//   THE KITCHEN       (north-east) behind glass, three chefs.
//   THE DINING ROOM   (south) 21 tables for four, the window seats over the street, and THE DRIVERS' TABLE at the
//                     east end on a low dais with the team's red wall behind: Leclerc's and Hamilton's places, and the
//                     chair right next to Leclerc's, which is yours if you want it.
//
// Getting in: BONO or the All-Lounge Pass (loungepass.js) open it with nothing else asked (the owner's lounge rule). Or:
// the Ferrari app on your phone (free, from the 📲 App Store app) and a reservation made in it: 2,000 coins, good for
// one race weekend, Friday to Sunday (the owner's choice, 9 Dec 2026), like the Paddock Pass; then book again.
//
// Dinner: sit at any free chair (E), E again for the table menu: order the three-course menu (a starter, a main, a
// dessert: pick one of each), pay with Apple Pay, and the courses come one after another and are eaten in front of you
// while you stay seated (stand up and the meal waits).
//
// The drivers: every night at 9 PM (after the race weekend's evening convoy and walk-in are over: the "Let drivers
// ride to COTA" thread, cotaweekend.js DRIVE) Leclerc and/or Hamilton (which one is seeded by the day) walk out of the
// Four Seasons' front door to their Ferraris, which the valet has brought round to the kerb, drive through downtown
// on the taxis' street graph, park at the lounge's red carpet, walk in to the Drivers' Table and have dinner until
// 10:36 PM, then drive back. Everything is placed from the clock, so a time jump puts them where the clock says.
// While they are out the Four Seasons' F1 Lounge does not show them (fourseasons.js env.away).
//
// Test hook: TCNM.ferrariLounge.
import * as THREE from 'three';
import { stockRefusal, stockBought } from './stockrule.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { SITES } from './route.js';
import { OWN_BLOCKS } from './austin.js';
import { buildStore, productBaker, makeOf, extendShop } from './shop.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { lowBall } from './gfx/animals.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { registerPhoneApp } from './phone.js';
import { registerLayerPrint, layerOf, layerDecals } from './teamwear.js';

// ---------------------------------------------------------------- where it stands
export const SITE = OWN_BLOCKS.find((b) => b.name === 'Ferrari Lounge');      // x 1747..1829, z 619..657
const G = SITES.austin.ground;                                                 // street level (2.0)
const FY = G + 0.3;                                                            // the floor
const HIN = 4.6;                                                               // floor to ceiling
const TOP = G + 7.4;                                                           // the roof
const BLD = { x0: 1749, x1: 1827, z0: 621, z1: 655 };                          // the walls (2 m of paving all round)
const DOOR = { x: 1749, z0: 635.5, z1: 640.5, zc: 638 };                        // the glass doors on the avenue
const GATE = { x: 1763, z0: 636, z1: 640 };                                    // the opening in the foyer screen
const KERB = { x: 1744 };                                                      // the avenue's east kerb (x 1740 + 4)
const NEAR_R = 260;

// ---------------------------------------------------------------- the things you can buy and hold
export const APP_KEY = 'tcnm_ferrari_app', RESV_KEY = 'tcnm_ferrari_resv';
export const RESERVATION_PRICE = 2000, MEAL_PRICE = 60, HOODIE_PRICE = 50;
const WHT = 0xf4f4f2, RED = 0xdc0000, ROSSO = 0xb8121c, BLK = 0x17181b, GIALLO = 0xffd200;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');

// the hoodie's prints: the shield and the name on the chest, FERRARI across the back
function shieldPath(g, cx, cy, w, h) {
  g.beginPath(); g.moveTo(cx - w / 2, cy - h / 2); g.lineTo(cx + w / 2, cy - h / 2); g.lineTo(cx + w / 2, cy + h * 0.12);
  g.quadraticCurveTo(cx + w / 2, cy + h * 0.38, cx, cy + h / 2); g.quadraticCurveTo(cx - w / 2, cy + h * 0.38, cx - w / 2, cy + h * 0.12); g.closePath();
}
export function drawShield(g, cx, cy, w, h) {               // a yellow shield, the green-white-red band on top, S F on it
  g.save(); shieldPath(g, cx, cy, w, h); g.fillStyle = '#ffd200'; g.fill(); g.clip();
  const bh = h * 0.12; ['#009246', '#ffffff', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(cx - w / 2 + i * w / 3, cy - h / 2, w / 3 + 1, bh); });
  g.fillStyle = '#17181b'; g.font = `900 ${Math.round(h * 0.36)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('S', cx - w * 0.19, cy + h * 0.1); g.fillText('F', cx + w * 0.19, cy + h * 0.1);
  g.restore();
  g.save(); shieldPath(g, cx, cy, w, h); g.lineWidth = Math.max(2, w * 0.035); g.strokeStyle = '#17181b'; g.stroke(); g.restore();
}
registerLayerPrint('ferrari_white', {
  front(g, W, H) {
    drawShield(g, W * 0.73, H * 0.4, 86, 112);                                    // the wearer's left chest
    g.fillStyle = '#dc0000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 50px "Segoe UI", Verdana, sans-serif'; g.fillText('Scuderia', W * 0.32, H * 0.33);
    g.font = 'italic 900 62px "Segoe UI", Verdana, sans-serif'; g.fillText('Ferrari', W * 0.32, H * 0.52);
    g.fillRect(W * 0.1, H * 0.66, W * 0.44, 7);
    g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText('HP · AUSTIN', W * 0.32, H * 0.76);
  },
  back(g, W, H) {
    g.fillStyle = '#dc0000'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 112px "Segoe UI", Verdana, sans-serif'; g.fillText('FERRARI', W / 2, H * 0.4);
    ['#009246', '#ffffff', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(W * 0.18 + i * W * 0.213, H * 0.62, W * 0.213, 12); });
    g.strokeStyle = '#dc0000'; g.lineWidth = 2; g.strokeRect(W * 0.18, H * 0.62, W * 0.64, 12);
    g.fillStyle = '#dc0000'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('SCUDERIA FERRARI HP', W / 2, H * 0.8);
  },
});
export const HOODIE = {
  id: 'ferrari_lounge_hoodie', name: 'Scuderia Ferrari Hoodie · White & Red', emoji: '👕', price: HOODIE_PRICE, look: 'teamhoodie', c: WHT, a: RED,
  o: { team: 'Ferrari', print: 'ferrari_white', sleeve: RED, hoodIn: RED, rib: RED }, team: 'Ferrari', print: 'ferrari_white',
  layer: { kind: 'hoodie', body: WHT, panel: RED, trim: RED, sleeve: RED, hoodIn: RED, rib: RED },
  sub: 'Ferrari Lounge exclusive · white body, red sleeves, hood and cuffs, the shield on the chest · wear it over any shirt', exclusive: true,
};
// (exclusive: true = sold only in the lounge; the rest can also be ordered in the Ferrari app's shop, delivered to the Four Seasons)
const f1 = (name, model, number, c, a, price, sub, helmet = 0xffd200, ex = false) => ({ name, emoji: '🏎️', price, look: 'f1', c, a, o: { model, number, size: 0.8, helmet, style: 0 }, sub: `${ex ? 'Ferrari Lounge exclusive' : 'Ferrari Lounge · Ferrari app'} · ${sub}`, exclusive: ex });
const road = (name, type, c, a, price, sub, extra = {}, ex = false) => ({ name, emoji: '🚗', price, look: 'roadmodel', c, a, o: { type, k: 1 / 18, base: 0x17181b, ...extra }, sub: `${ex ? 'Ferrari Lounge exclusive' : 'Ferrari Lounge · Ferrari app'} · 1:18 · ${sub}`, stockLook: 'box', exclusive: ex });
export const FERRARI_STORE = {
  id: 'ferrari_lounge', name: 'FERRARI LOUNGE BOUTIQUE', col: ROSSO, fg: '#ffd200', clerk: BLK,
  blurb: 'Lounge exclusives: grand prix die-casts, road car models, the white and red hoodie.',
  items: [
    f1('SF-26 Charles Leclerc #16 · Lounge Edition', null, 16, RED, WHT, 180, '2026 · Charles Leclerc', 0xd40000, true),
    f1('SF-26 Lewis Hamilton #44 · Lounge Edition', null, 44, RED, WHT, 180, '2026 · Lewis Hamilton', 0xf2d000, true),
    f1('312T · Niki Lauda #12', '312t', 12, RED, WHT, 140, '1975 world champion car'),
    f1('641 · Alain Prost #1', '641', 1, RED, BLK, 140, '1990'),
    f1('F2002 · Michael Schumacher #1', 'f2002', 1, RED, WHT, 150, '2002 world champion car', 0xd40000),
    f1('F2004 · Michael Schumacher #1', 'f2004', 1, RED, WHT, 150, '2004 world champion car', 0xd40000),
    f1('F2007 · Kimi Räikkönen #6', 'f2007', 6, RED, WHT, 150, '2007 world champion car', 0xd8d8d8),
    f1('F138 · Fernando Alonso #3', 'f138', 3, RED, WHT, 130, '2013'),
    f1('SF70H · Sebastian Vettel #5', 'sf70h', 5, RED, WHT, 130, '2017', 0xf4f4f4),
    f1('SF90 · Charles Leclerc #16', 'sf90', 16, RED, BLK, 140, '2019 · his first wins', 0xd40000),
    f1('SF-25 · Charles Leclerc #16', 'sf25', 16, RED, WHT, 150, '2025', 0xd40000),
    road('499P #51 · Le Mans Gold Edition', 'hypercar', 0xd40000, null, 160, 'Le Mans 24 Hours winner', { stripe: 0xf2d000, number: 51, base: 0xc9a23a }, true),
    road('Ferrari F40', 'super', 0xc8102e, null, 120, 'the 1987 legend'),
    road('Ferrari SF90 Stradale', 'super', 0xd40000, 0x17181b, 120, 'Rosso Corsa'),
    road('Ferrari 296 GTB · Blu Pozzi', 'super', 0x1c3d82, null, 110, 'blue, with a yellow shield'),
    road('Ferrari Daytona SP3 · Giallo', 'super', 0xf2c300, 0x17181b, 130, 'Icona series'),
    HOODIE,
    { name: 'Scuderia Ferrari Lounge Cap', emoji: '🧢', price: 25, look: 'f1cap', c: RED, a: WHT, sub: 'Ferrari Lounge, Austin' },
    { name: 'Ferrari Lounge Espresso Cup', emoji: '☕', price: 12, look: 'mug', c: WHT, a: RED, sub: 'A souvenir from the bar (hot chocolate only for us!)' },
  ],
};
extendShop({ stores: [FERRARI_STORE] });

// ---------------------------------------------------------------- the Ferrari app's online shop (Michael, 9 Dec)
// Everything from the boutique that is not a lounge exclusive, plus five things sold only online: the Ferrari cup, the
// #16 and #44 cups, a Charles Leclerc hoodie, and a shirt in the colours of a Lewis Hamilton style helmet (our own design).
// Orders come to the Four Seasons Mail Room (fourseasons.js order()). env.discount() (0..1) takes a share off, for
// a card another file may add (a Ferrari credit card: 10% off Ferrari things).
const cupTex = {};
function cupCanvas(kind) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const g = cv.getContext('2d');
  const bg = kind === '44' ? '#f2d000' : kind === '16' ? '#dc0000' : '#b8121c';
  g.fillStyle = bg; g.fillRect(0, 0, 512, 192);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const cx of [128, 384]) {                                  // the same on both sides of the cup
    if (kind === 'shield') { drawShield(g, cx, 96, 92, 120); }
    else { g.fillStyle = kind === '44' ? '#dc0000' : '#ffffff'; g.font = 'italic 900 112px "Segoe UI", Verdana, sans-serif'; g.fillText(kind, cx, 92); g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.fillStyle = kind === '44' ? '#17181b' : '#ffd200'; g.fillText(kind === '44' ? 'HAMILTON' : 'LECLERC', cx, 166); }
  }
  ['#009246', '#ffffff', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 512 / 3, 0, 512 / 3 + 1, 12); });
  return cv;
}
const ferrariCup = (c, a, o = {}) => () => {
  const kind = o.cup || 'shield';
  if (!cupTex[kind]) { const t = new THREE.CanvasTexture(cupCanvas(kind)); t.colorSpace = THREE.SRGBColorSpace; cupTex[kind] = new THREE.MeshLambertMaterial({ map: t }); }
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.04, 0.1, 24, 1, true), cupTex[kind]); body.position.y = 0.06; body.rotation.y = Math.PI / 2; g.add(body);   // (the prints face front and back, the handle to the side)
  const parts = [{ geo: new THREE.CylinderGeometry(0.04, 0.04, 0.006, 20), color: c, y: 0.013 }, { geo: new THREE.TorusGeometry(0.03, 0.008, 8, 14), color: a, x: 0.055, y: 0.06 }, { geo: new THREE.CylinderGeometry(0.044, 0.044, 0.004, 20), color: 0x2a1a12, y: 0.104 }];
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; g.add(m);
  return g;
};
registerLayerPrint('ferrari_lec', {
  front(g, W, H) {
    drawShield(g, W * 0.73, H * 0.4, 80, 104);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 120px "Segoe UI", Verdana, sans-serif'; g.fillText('16', W * 0.32, H * 0.42);
    g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('CHARLES LECLERC', W * 0.32, H * 0.72);
  },
  back(g, W, H) {
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 900 90px "Segoe UI", Verdana, sans-serif'; g.fillText('LECLERC', W / 2, H * 0.3);
    g.font = 'italic 900 150px "Segoe UI", Verdana, sans-serif'; g.fillText('16', W / 2, H * 0.62);
    ['#009246', '#ffffff', '#ce2b37'].forEach((c, i) => { g.fillStyle = c; g.fillRect(W * 0.3 + i * W * 0.134, H * 0.86, W * 0.134, 10); });
  },
});
function hamShirtCanvas() {                                          // yellow like a helmet, red and black stripes, a big 44
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  g.fillStyle = '#f2d000'; g.fillRect(0, 0, 512, 320);
  g.save(); g.translate(256, 160); g.rotate(-0.32);
  for (const [y, h, c] of [[-150, 26, '#dc0000'], [-122, 10, '#17181b'], [96, 10, '#17181b'], [108, 26, '#dc0000']]) { g.fillStyle = c; g.fillRect(-400, y, 800, h); }
  g.restore();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#17181b'; g.font = 'italic 900 170px "Segoe UI", Verdana, sans-serif'; g.fillText('44', 256, 150);
  g.fillStyle = '#dc0000'; g.font = 'bold 30px "Segoe UI", Verdana, sans-serif'; g.fillText('HAMILTON · HELMET COLOURS', 256, 268);
  drawShield(g, 448, 58, 44, 58);
  return cv;
}
export const LEC_HOODIE = {
  id: 'ferrari_lec_hoodie', name: 'Charles Leclerc #16 Hoodie', emoji: '👕', price: 55, look: 'teamhoodie', c: RED, a: WHT,
  o: { team: 'Ferrari', print: 'ferrari_lec', sleeve: RED, hoodIn: WHT, rib: BLK }, team: 'Ferrari', print: 'ferrari_lec',
  layer: { kind: 'hoodie', body: RED, panel: RED, trim: BLK, sleeve: RED, hoodIn: WHT, rib: BLK },
  sub: 'Ferrari app · Ferrari red, 16 and his name on the front, LECLERC 16 on the back',
};
export const FERRARI_ONLINE = {
  id: 'ferrari_online', name: 'FERRARI APP SHOP', col: ROSSO, fg: '#ffd200', clerk: BLK,
  blurb: 'Ordered in the Ferrari app, delivered to the Four Seasons Mail Room.',
  items: [
    { id: 'ferrari_cup_special', name: 'Scuderia Ferrari Special Cup', emoji: '☕', price: 18, look: 'ferraricup', c: ROSSO, a: GIALLO, o: { cup: 'shield' }, sub: 'Ferrari app only · Rosso with the yellow shield' },
    { id: 'ferrari_cup_16', name: 'Number 16 Cup · Charles Leclerc', emoji: '☕', price: 16, look: 'ferraricup', c: RED, a: WHT, o: { cup: '16' }, sub: 'Ferrari app only · red with a big 16' },
    { id: 'ferrari_cup_44', name: 'Number 44 Cup · Lewis Hamilton', emoji: '☕', price: 16, look: 'ferraricup', c: 0xf2d000, a: RED, o: { cup: '44' }, sub: 'Ferrari app only · yellow with a red 44' },
    LEC_HOODIE,
    { id: 'ferrari_ham_helmet_tee', name: 'Hamilton 44 Helmet Shirt', emoji: '👕', price: 30, look: 'shirt', c: 0xf2d000, a: RED, printCanvas: hamShirtCanvas, sub: 'Ferrari app only · in the colours of a Hamilton style helmet: yellow, red and black stripes, 44' },
  ],
};
extendShop({ looks: { ferraricup: ferrariCup }, stores: [FERRARI_ONLINE] });
export const FERRARI_APP_ITEMS = () => [...FERRARI_ONLINE.items, ...FERRARI_STORE.items.filter((x) => !x.exclusive)];

// ---------------------------------------------------------------- the menu
// Each dish: what it is called, a line about it, and how it looks on the plate (dishParts)
export const MENU = {
  starter: [
    { id: 'bruschetta', name: 'Bruschetta al Pomodoro', desc: 'toasted bread, tomatoes and basil' },
    { id: 'caprese', name: 'Caprese Salad', desc: 'mozzarella, tomato and basil' },
    { id: 'minestrone', name: 'Minestrone', desc: 'vegetable soup from Maranello' },
    { id: 'arancini', name: 'Arancini', desc: 'three crispy rice balls' },
  ],
  main: [
    { id: 'spaghetti', name: 'Spaghetti al Pomodoro', desc: 'Charles\'s favourite' },
    { id: 'lasagne', name: 'Lasagne alla Bolognese', desc: 'the classic, layer on layer' },
    { id: 'pizza', name: 'Pizza Margherita', desc: 'red, white and green, like the flag' },
    { id: 'risotto', name: 'Mushroom Risotto', desc: 'Lewis\'s pick: all plants, no meat' },
    { id: 'milanese', name: 'Chicken Milanese', desc: 'golden, with a slice of lemon' },
  ],
  dessert: [
    { id: 'tiramisu', name: 'Kids\' Tiramisu', desc: 'cocoa and cream, no coffee' },
    { id: 'gelato', name: 'Gelato Trio', desc: 'pistachio, strawberry, chocolate' },
    { id: 'pannacotta', name: 'Panna Cotta', desc: 'with red berry sauce' },
    { id: 'rossocorsa', name: 'Rosso Corsa Chocolate Cake', desc: 'with a shiny red top' },
  ],
};
const COURSES = ['starter', 'main', 'dessert'];

// ---------------------------------------------------------------- little helpers
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SPH = (r, n = 10) => lowBall(r, n);
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbfd3dc, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const LINING_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });                     // (inside faces: evenly lit, never olive)
const FLOOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x303030 });
const FOOD_MAT = PART_MAT;
const C = {
  rosso: ROSSO, red: RED, black: BLK, granite: 0x2b2d31, walnut: 0x4a2e22, oak: 0x8a6446, marble: 0xcfc6b8, marbleDk: 0x9a8f80,
  linen: 0xf6f3ec, leather: 0x6b1a1e, leatherBk: 0x24262a, chrome: 0xc9ced4, brass: 0xc9a45a, steel: 0xa8aeb6, cream: 0xf2ead8,
  plant: 0x3f6f3a, white: 0xf7f7f5, giallo: GIALLO,
};
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c, 0x9a9a9a];
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the lit sign: FERRARI LOUNGE in white on red, the shield beside it
function nameTex() {
  return canvasTex(2048, 256, (g, W, H) => {
    g.fillStyle = '#b8121c'; g.fillRect(0, 0, W, H);
    drawShield(g, 150, H / 2, 150, 196);
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = 'italic 900 150px "Segoe UI", Verdana, sans-serif';
    g.fillText('FERRARI LOUNGE', 290, H / 2 + 6);
    g.fillStyle = '#ffd200'; g.font = 'bold 54px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'right'; g.fillText('AUSTIN', W - 60, H / 2 + 8);
  });
}

// one dish on its plate (a part list in the plate's frame, y up from the table top). k: 1 full, 0 eaten
export function dishParts(id, k = 1) {
  const P = [], plate = (r = 0.14, col = C.white) => { P.push({ geo: CY(r, r * 0.8, 0.018, 24), color: col, y: 0.009 }, { geo: CY(r * 0.98, r * 0.98, 0.004, 24), color: 0xe9e6df, y: 0.019 }); };
  const s = Math.max(0, Math.min(1, k)), on = (n) => Math.round(n * s);
  switch (id) {
    case 'bruschetta': plate(0.13); for (let i = 0; i < on(3); i++) { P.push({ geo: B(0.08, 0.016, 0.05), color: 0xd9a560, x: -0.07 + i * 0.07, y: 0.03, ry: 0.3 * (i - 1) }); for (let j = 0; j < 4; j++) P.push({ geo: B(0.014, 0.012, 0.014), color: j % 3 ? 0xd4141e : 0x2e7d32, x: -0.09 + i * 0.07 + j * 0.013, y: 0.043, z: (j % 2 ? 0.01 : -0.01) }); } break;
    case 'caprese': plate(0.13); for (let i = 0; i < on(6); i++) { const a = i * 1.05; P.push({ geo: CY(0.03, 0.03, 0.012, 14), color: i % 2 ? 0xd4141e : 0xf6f3ec, x: Math.cos(a) * 0.07, y: 0.028 + (i % 2) * 0.004, z: Math.sin(a) * 0.07 }); } if (s > 0) P.push({ geo: B(0.03, 0.004, 0.02), color: 0x2e7d32, y: 0.04 }); break;
    case 'minestrone': P.push({ geo: CY(0.15, 0.12, 0.012, 24), color: C.white, y: 0.006 }, { geo: CY(0.09, 0.05, 0.06, 20), color: C.white, y: 0.042 }); if (s > 0) P.push({ geo: CY(0.083, 0.083, 0.004, 20), color: 0xc4682e, y: 0.03 + 0.04 * s }); for (let i = 0; i < on(5); i++) P.push({ geo: B(0.012, 0.008, 0.012), color: [0x2e9e4f, 0xf28c1e, 0xf2d23a][i % 3], x: Math.cos(i * 1.3) * 0.04, y: 0.034 + 0.04 * s, z: Math.sin(i * 1.3) * 0.04 }); break;
    case 'arancini': plate(0.12); for (let i = 0; i < on(3); i++) P.push({ geo: SPH(0.026, 10), color: 0xd98a2a, x: -0.045 + i * 0.045, y: 0.045 }); break;
    case 'spaghetti': plate(0.15); if (s > 0) { P.push({ geo: CY(0.08 * Math.sqrt(s), 0.09 * Math.sqrt(s), 0.03, 20), color: 0xf2d28a, y: 0.034 }); for (let i = 0; i < 6; i++) P.push({ geo: new THREE.TorusGeometry(0.03 + i * 0.009, 0.004, 4, 16), color: 0xf2d28a, y: 0.05, rx: Math.PI / 2, sx: Math.sqrt(s), sy: Math.sqrt(s) }); P.push({ geo: SPH(0.035, 10), color: 0xd4141e, y: 0.055, sy: 0.4 }, { geo: B(0.025, 0.004, 0.018), color: 0x2e7d32, x: 0.012, y: 0.07 }); } break;
    case 'lasagne': plate(0.14); if (s > 0) for (let l = 0; l < 4; l++) P.push({ geo: B(0.11 * s + 0.01, 0.012, 0.09), color: l % 2 ? 0xc0392b : 0xf2d28a, y: 0.026 + l * 0.012 }); break;
    case 'pizza': plate(0.17); if (s > 0) { const th = Math.PI * 2 * s; P.push({ geo: new THREE.CylinderGeometry(0.15, 0.15, 0.012, 24, 1, false, 0, th), color: 0xe0b070, y: 0.026 }, { geo: new THREE.CylinderGeometry(0.135, 0.135, 0.004, 24, 1, false, 0, th), color: 0xc8291e, y: 0.034 }); for (let i = 0; i < 7; i++) { const a = i * 0.9; if (a < th) P.push({ geo: CY(0.022, 0.022, 0.004, 12), color: i % 3 ? 0xf7f3ea : 0x2e7d32, x: Math.sin(a) * 0.08, y: 0.037, z: Math.cos(a) * 0.08 }); } } break;
    case 'risotto': P.push({ geo: CY(0.15, 0.13, 0.014, 24), color: C.white, y: 0.007 }); if (s > 0) { P.push({ geo: CY(0.1 * Math.sqrt(s), 0.11 * Math.sqrt(s), 0.022, 20), color: 0xeedfb4, y: 0.025 }); for (let i = 0; i < on(5); i++) P.push({ geo: CY(0.014, 0.008, 0.01, 10), color: 0x8a6446, x: Math.cos(i * 1.25) * 0.05, y: 0.04, z: Math.sin(i * 1.25) * 0.05 }); } break;
    case 'milanese': plate(0.15); if (s > 0) P.push({ geo: CY(0.08, 0.08, 0.012, 18), color: 0xd39a3e, y: 0.026, sx: 1.25 * s + 0.1, sz: 0.85 }, { geo: CY(0.025, 0.025, 0.012, 14), color: 0xf2e04a, x: 0.09, y: 0.03, rz: Math.PI / 2 }, { geo: B(0.05, 0.01, 0.04), color: 0x3f8f3a, x: -0.08, y: 0.026 }); break;
    case 'tiramisu': plate(0.11); if (s > 0) { P.push({ geo: B(0.07 * s + 0.005, 0.02, 0.07), color: 0xc98d4a, y: 0.03 }, { geo: B(0.07 * s + 0.005, 0.016, 0.07), color: 0xf6efd8, y: 0.048 }, { geo: B(0.07 * s + 0.005, 0.004, 0.07), color: 0x5a3a1c, y: 0.058 }); } break;
    case 'gelato': P.push({ geo: CY(0.06, 0.02, 0.06, 16), color: 0xdfe7ef, y: 0.05 }, { geo: CY(0.012, 0.012, 0.04, 8), color: 0xdfe7ef, y: 0.02 }, { geo: CY(0.04, 0.045, 0.006, 16), color: 0xdfe7ef, y: 0.003 }); [0x9cc97a, 0xf2a6b6, 0x6e4a2f].slice(0, on(3)).forEach((c, i) => P.push({ geo: SPH(0.028, 10), color: c, x: (i - 1) * 0.028, y: 0.09 + (i === 1 ? 0.015 : 0) })); break;
    case 'pannacotta': plate(0.11); if (s > 0) P.push({ geo: CY(0.035 * s + 0.005, 0.045 * s + 0.006, 0.05 * s + 0.005, 16), color: 0xf8f3e6, y: 0.02 + 0.025 * s }, { geo: CY(0.06, 0.06, 0.003, 16), color: 0xb0121c, y: 0.02 }); break;
    case 'rossocorsa': plate(0.11); if (s > 0) { const th = Math.PI * 0.5 * s + 0.2; P.push({ geo: new THREE.CylinderGeometry(0.07, 0.07, 0.05, 18, 1, false, 0, th), color: 0x4a2a18, y: 0.045 }, { geo: new THREE.CylinderGeometry(0.071, 0.071, 0.01, 18, 1, false, 0, th), color: 0xc8102e, y: 0.075 }); } break;
    case 'lemonade': P.push({ geo: CY(0.032, 0.026, 0.13, 14), color: 0xf6eaa0, y: 0.065 }, { geo: CY(0.004, 0.004, 0.16, 6), color: RED, x: 0.01, y: 0.11, rz: 0.15 }); break;
    default: plate(0.13);
  }
  return P;
}

// ================================================================== the build
export function buildFerrariLounge(scene, env = {}) {
  const root = new THREE.Group(); root.name = 'ferrariLounge'; scene.add(root);
  const inside = new THREE.Group(); inside.name = 'ferrariLounge:inside'; root.add(inside);
  const parts = [], glass = [], glow = [], lining = [], floor = [];
  const amenities = [];
  const say = (m, t = 5000) => env.toast && env.toast(m, t);
  const rng = mulberry32(916_2026);
  const P = (list, geo, color, x, y, z, ry = 0, o = {}) => list.push({ geo, color, x, y, z, ry, ...o });
  const box = (w, h, d, color, x, y, z, ry = 0) => parts.push({ geo: B(w, h, d), color, x, y, z, ry });
  const block = (x, z, hx, hz, top, bot = FY - 0.4, ry = 0) => addBlocker(x, z, ry, hx, hz, top, bot);
  const foot = [];                                         // footprints of solid furniture: [name, x0, z0, x1, z1] (checkClear)
  const solid = (name, x, z, hx, hz, top) => { block(x, z, hx, hz, top); foot.push([name, x - hx, z - hz, x + hx, z + hz]); };

  // ---- the ground round it: paving from the building to the kerbs, the red carpet, stanchions
  {
    const { x0, x1, z0, z1 } = SITE;
    P(floor, B(x1 - x0, 0.06, z1 - z0), 0xd9d4c8, (x0 + x1) / 2, G + 0.26, (z0 + z1) / 2);
    P(floor, B(BLD.x0 - KERB.x + 0.02, 0.02, 3.2), C.red, (KERB.x + BLD.x0) / 2 + 0.1, G + 0.3, DOOR.zc);           // the red carpet, kerb to door
    for (const s of [-1, 1]) for (let x = KERB.x + 0.6; x < BLD.x0 - 0.3; x += 1.3) {
      P(parts, CY(0.03, 0.03, 0.95, 10), C.brass, x, G + 0.76, DOOR.zc + s * 1.9);
      P(parts, SPH(0.05, 8), C.brass, x, G + 1.25, DOOR.zc + s * 1.9);
      P(parts, CY(0.12, 0.14, 0.04, 14), C.brass, x, G + 0.31, DOOR.zc + s * 1.9);
      if (x + 1.3 < BLD.x0 - 0.3) P(parts, CY(0.02, 0.02, 1.3, 6), C.red, x + 0.65, G + 1.1, DOOR.zc + s * 1.9, 0, { rz: Math.PI / 2 });
    }
    // planters with little trees at the corners of the front
    for (const z of [626, 650]) { P(parts, B(1.4, 0.7, 1.4), C.granite, 1747.9, G + 0.6, z); P(parts, SPH(0.75, 10), C.plant, 1747.9, G + 1.65, z); P(parts, CY(0.07, 0.09, 0.8, 8), 0x5a3a24, 1747.9, G + 1.05, z); block(1747.9, z, 0.72, 0.72, G + 2.2, G - 0.5); }
  }

  // ---- the shell
  const H = TOP - G;
  const xs = [BLD.x0, BLD.x1], zs = [BLD.z0, BLD.z1];
  const GL = 4.4;                                          // glass from the floor to here (above FY)
  // granite plinth all round
  box(BLD.x1 - BLD.x0 + 0.5, 0.5, 0.5, C.granite, (BLD.x0 + BLD.x1) / 2, G + 0.25, BLD.z0); box(BLD.x1 - BLD.x0 + 0.5, 0.5, 0.5, C.granite, (BLD.x0 + BLD.x1) / 2, G + 0.25, BLD.z1);
  box(0.5, 0.5, BLD.z1 - BLD.z0, C.granite, BLD.x0, G + 0.25, (BLD.z0 + BLD.z1) / 2); box(0.5, 0.5, BLD.z1 - BLD.z0, C.granite, BLD.x1, G + 0.25, (BLD.z0 + BLD.z1) / 2);
  // the red band over the glass, the roof slab, the parapet
  const bandY = FY + GL, bandH = TOP - bandY;
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.4, bandH, 0.4, C.rosso, (BLD.x0 + BLD.x1) / 2, bandY + bandH / 2, z);
  for (const x of xs) box(0.4, bandH, BLD.z1 - BLD.z0 + 0.4, C.rosso, x, bandY + bandH / 2, (BLD.z0 + BLD.z1) / 2);
  box(BLD.x1 - BLD.x0, 0.4, BLD.z1 - BLD.z0, 0x55585c, (BLD.x0 + BLD.x1) / 2, TOP - 0.2, (BLD.z0 + BLD.z1) / 2);
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.5, 0.18, 0.5, C.black, (BLD.x0 + BLD.x1) / 2, TOP + 0.09, z);
  for (const x of xs) box(0.5, 0.18, BLD.z1 - BLD.z0 + 0.5, C.black, x, TOP + 0.09, (BLD.z0 + BLD.z1) / 2);
  // a thin black line under the band, and the band's lining inside
  for (const z of zs) box(BLD.x1 - BLD.x0 + 0.44, 0.14, 0.44, C.black, (BLD.x0 + BLD.x1) / 2, bandY, z);
  for (const x of xs) box(0.44, 0.14, BLD.z1 - BLD.z0 + 0.44, C.black, x, bandY, (BLD.z0 + BLD.z1) / 2);
  // rooftop plant, out of sight from the street
  for (let i = 0; i < 4; i++) box(2.2, 1.4, 1.6, 0x9aa0a6, 1790 + i * 8, TOP + 0.7, 638 + (i % 2) * 6);
  // the walls: glass on the street sides (west, south, the boutique's north), solid red-clad elsewhere.
  // gw: a glass run along a wall from a to b; solidRun: a stone run. Both block you.
  const glassRun = (axis, at, a, b, gaps = []) => {
    const runs = []; let from = a;
    for (const [g0, g1] of gaps) { runs.push([from, g0]); from = g1; } runs.push([from, b]);
    for (const [r0, r1] of runs) {
      if (r1 - r0 < 0.05) continue;
      const m = (r0 + r1) / 2, L = r1 - r0, [x, z] = axis === 'x' ? [m, at] : [at, m], ry = axis === 'x' ? 0 : Math.PI / 2;
      P(glass, B(L, GL - 0.12, 0.04), 0xffffff, x, FY + GL / 2, z, ry);
      P(parts, B(L, 0.12, 0.22), C.black, x, FY + 0.06, z, ry);                                // sill
      for (let s = r0; s <= r1 + 0.01; s += 2.4) { const [mx, mz] = axis === 'x' ? [Math.min(s, r1), at] : [at, Math.min(s, r1)]; P(parts, B(0.12, GL, 0.16), C.black, mx, FY + GL / 2, mz, ry); }
      if (axis === 'x') block(m, at, L / 2, 0.2, TOP, G - 1); else block(at, m, 0.2, L / 2, TOP, G - 1);
    }
  };
  const stoneRun = (axis, at, a, b) => {
    const m = (a + b) / 2, L = b - a;
    if (axis === 'x') { box(L, GL, 0.4, C.rosso, m, FY + GL / 2, at); block(m, at, L / 2, 0.22, TOP, G - 1); }
    else { box(0.4, GL, L, C.rosso, at, FY + GL / 2, m); block(at, m, 0.22, L / 2, TOP, G - 1); }
  };
  glassRun('z', BLD.x0, BLD.z0, BLD.z1, [[DOOR.z0, DOOR.z1]]);                                   // the front, on the avenue
  glassRun('x', BLD.z1, BLD.x0, BLD.x1);                                                         // the south side (the dining room's windows)
  glassRun('x', BLD.z0, BLD.x0, 1789);                                                           // the boutique's windows on the street
  stoneRun('x', BLD.z0, 1789, BLD.x1);                                                           // bar and kitchen: solid
  stoneRun('z', BLD.x1, BLD.z0, BLD.z1);                                                         // the back
  // the doors: a black frame, two glass leaves standing open, a transom
  P(parts, B(0.3, 0.3, DOOR.z1 - DOOR.z0 + 0.3), C.black, BLD.x0, FY + 2.8, DOOR.zc);
  P(glass, B(0.04, GL - 3.0, DOOR.z1 - DOOR.z0), 0xffffff, BLD.x0, FY + 2.95 + (GL - 3.0) / 2, DOOR.zc);
  for (const s of [-1, 1]) { P(glass, B(1.2, 2.6, 0.03), 0xffffff, BLD.x0 + 0.62, FY + 1.3, DOOR.zc + s * (DOOR.z1 - DOOR.z0) / 2 - s * 0.05, 0); P(parts, B(1.2, 0.05, 0.05), C.chrome, BLD.x0 + 0.62, FY + 1.05, DOOR.zc + s * 2.38); }
  // the canopy over the door, out over the pavement, black with a lit edge
  {
    const cx = (KERB.x + 0.6 + BLD.x0) / 2, len = BLD.x0 - KERB.x - 0.6;
    box(len, 0.28, 8, C.black, cx, FY + 3.7, DOOR.zc);
    P(glow, B(len, 0.05, 7.6), 0xfff2d8, cx, FY + 3.55, DOOR.zc);
  }
  // the name: on the band over the front, and over the south and north sides
  const nm = nameTex(), nmMat = new THREE.MeshBasicMaterial({ map: nm, toneMapped: false });
  const nameBoard = (w, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), nmMat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); };
  nameBoard(16, BLD.x0 - 0.23, bandY + bandH / 2 + 0.1, DOOR.zc, -Math.PI / 2);
  nameBoard(20, 1790, bandY + bandH / 2 + 0.1, BLD.z1 + 0.23, 0);
  nameBoard(16, 1770, bandY + bandH / 2 + 0.1, BLD.z0 - 0.23, Math.PI);
  sign(root, 'FERRARI LOUNGE · AUSTIN', '#17181b', '#ffd200', 6.2, 0.36, KERB.x + 0.58, FY + 3.7, DOOR.zc, -Math.PI / 2, { lit: true, px: 1024 });
  // a sign by the door: how you get in
  sign(root, 'RESERVATIONS ONLY', '#b8121c', '#ffffff', 1.6, 0.5, BLD.x0 - 0.3, FY + 1.6, DOOR.z0 - 1.2, -Math.PI / 2, { lit: true, px: 512, sub: 'get the Ferrari app · 📲 App Store' });
  P(parts, B(0.1, 1.4, 0.1), C.black, BLD.x0 - 0.3, FY + 0.7, DOOR.z0 - 1.2);

  // ---- the floor, ceiling and the room the camera keeps to
  const ROOM = { x0: BLD.x0 + 0.25, x1: BLD.x1 - 0.25, z0: BLD.z0 + 0.25, z1: BLD.z1 - 0.25 };
  const rcx = (ROOM.x0 + ROOM.x1) / 2, rcz = (ROOM.z0 + ROOM.z1) / 2;
  P(floor, B(ROOM.x1 - ROOM.x0, 0.3, ROOM.z1 - ROOM.z0), C.walnut, rcx, FY - 0.15, rcz);
  P(floor, B(GATE.x - ROOM.x0, 0.01, ROOM.z1 - ROOM.z0), C.marble, (ROOM.x0 + GATE.x) / 2, FY + 0.006, rcz);          // the foyer in marble
  for (let x = ROOM.x0 + 1; x < GATE.x; x += 2) for (let z = ROOM.z0 + 1; z < ROOM.z1; z += 2) if (((x + z) / 2 | 0) % 2) P(floor, B(1.0, 0.012, 1.0), C.marbleDk, x, FY + 0.008, z);
  P(lining, B(ROOM.x1 - ROOM.x0, 0.04, ROOM.z1 - ROOM.z0), 0x2a2b2f, rcx, FY + HIN, rcz);                            // a dark ceiling
  box(ROOM.x1 - ROOM.x0, TOP - 0.4 - (FY + HIN), ROOM.z1 - ROOM.z0, 0x3a3d42, rcx, (FY + HIN + TOP - 0.4) / 2, rcz);
  for (let x = ROOM.x0 + 3; x < ROOM.x1 - 1; x += 4.5) for (let z = ROOM.z0 + 3; z < ROOM.z1 - 1; z += 4.5) P(glow, CY(0.18, 0.18, 0.04, 14), 0xfff0d0, x, FY + HIN - 0.03, z);
  addWalkable(rcx, rcz, 0, (ROOM.x1 - ROOM.x0) / 2, (ROOM.z1 - ROOM.z0) / 2, FY);
  addInterior(rcx, rcz, 0, (ROOM.x1 - ROOM.x0) / 2 - 0.1, (ROOM.z1 - ROOM.z0) / 2 - 0.1, FY, FY + HIN);
  // the solid walls' inside faces, evenly lit
  P(lining, B(0.03, GL, ROOM.z1 - ROOM.z0), 0x2b2d31, ROOM.x1 - 0.02, FY + GL / 2, rcz);
  P(lining, B(ROOM.x1 - 1789, GL, 0.03), 0x2b2d31, (1789 + ROOM.x1) / 2, FY + GL / 2, ROOM.z0 + 0.02);

  // ---- THE FOYER: the screen with its opening, reception, the show car, sofas
  {
    // the screen: dark walnut slats to 3.2 m, an opening at the middle with a brass frame
    for (const [a, b] of [[ROOM.z0, GATE.z0], [GATE.z1, 634]]) {
      P(parts, B(0.25, 3.2, b - a), C.walnut, GATE.x, FY + 1.6, (a + b) / 2);
      for (let z = a + 0.15; z < b; z += 0.3) P(parts, B(0.27, 3.2, 0.04), 0x3a2418, GATE.x, FY + 1.6, z);
      block(GATE.x, (a + b) / 2, 0.15, (b - a) / 2, FY + 3.2);
    }
    // (south of z 634 the screen carries on to the window)
    P(parts, B(0.25, 3.2, ROOM.z1 - 634), C.walnut, GATE.x, FY + 1.6, (634 + ROOM.z1) / 2); block(GATE.x, (634 + ROOM.z1) / 2, 0.15, (ROOM.z1 - 634) / 2, FY + 3.2);
    for (let z = 634.15; z < ROOM.z1; z += 0.3) P(parts, B(0.27, 3.2, 0.04), 0x3a2418, GATE.x, FY + 1.6, z);
    // (the opening is a gap from GATE.z0 to GATE.z1, minus the screen's part north of 634: rebuild the bit 634..GATE.z0)
    P(parts, B(0.3, 0.3, GATE.z1 - GATE.z0 + 0.3), C.brass, GATE.x, FY + 3.05, (GATE.z0 + GATE.z1) / 2);
    for (const z of [GATE.z0, GATE.z1]) P(parts, B(0.3, 3.2, 0.12), C.brass, GATE.x, FY + 1.6, z);
    P(lining, B(0.02, 1.0, 2.6), 0x24262a, GATE.x - 0.14, FY + 2.2, 627.5); // a little dark plaque
    sign(inside, 'THE DINING ROOM · BOUTIQUE · BAR', '#17181b', '#ffd200', 2.6, 0.3, GATE.x - 0.16, FY + 3.45, (GATE.z0 + GATE.z1) / 2, -Math.PI / 2, { lit: true, px: 1024 });
    // reception: a curved desk in front of the screen, north of the opening
    const rx = 1759.4, rz = 632.6;
    P(parts, B(0.8, 1.05, 3.0), C.black, rx, FY + 0.525, rz); P(parts, B(0.9, 0.06, 3.1), C.marble, rx, FY + 1.08, rz);
    P(glow, B(0.02, 0.06, 2.9), 0xffd27a, rx - 0.42, FY + 0.95, rz);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.18), new THREE.MeshBasicMaterial({ map: nm, toneMapped: false })); m.position.set(rx - 0.41, FY + 0.6, rz); m.rotation.y = -Math.PI / 2; inside.add(m); }
    solid('reception', rx, rz, 0.45, 1.55, FY + 1.1);
    const host = rigPerson(inside, { shirt: C.black, pants: C.black, skin: SKIN[1], hair: HAIR[3], shoes: 0x111111, shortSleeve: false, dress: true }, rx + 0.8, FY, rz, -Math.PI / 2, null, 0.64);
    void host;
    amenities.push({ x: rx - 1.2, z: rz, y: FY, r: 2.4, label: '🛎️ Press E — the host', use: () => hostTalk() });
    // the show car: the SF-26 on a round plinth, turning slowly
    const plx = 1755.2, plz = 648.2;
    P(parts, CY(2.9, 3.0, 0.35, 40), C.black, plx, FY + 0.175, plz); P(glow, CY(2.92, 2.92, 0.03, 40), 0xffd27a, plx, FY + 0.33, plz);
    solid('show car', plx, plz, 2.9, 2.9, FY + 1.4);
    const car = buildF1Car({ base: RED, accent: WHT, style: 0, number: 16, helmet: 0xd40000, wheels: 'fixed' });
    const turn = new THREE.Group(); turn.position.set(plx, FY + 0.35, plz); turn.add(car); inside.add(turn); env.showCar = turn;
    amenities.push({ x: plx + 3.4, z: plz - 2, y: FY, r: 2.0, label: '🏎️ Press E — the SF-26', use: () => say('🏎️ The SF-26, Charles Leclerc\'s car number 16, exactly as it raced. It turns round slowly so you can see every side.', 5500) });
    // sofas and a low table on the south side of the foyer; plants
    for (const [x, z, ry] of [[1752, 642.6, Math.PI / 2], [1757.6, 642.6, -Math.PI / 2]]) sofa(x, z, ry);
    P(parts, B(1.2, 0.4, 2.0), C.black, 1754.8, FY + 0.2, 642.6); solid('foyer table', 1754.8, 642.6, 0.6, 1.0, FY + 0.45);
    for (const [x, z] of [[1750.6, 622.6], [1761.6, 622.6], [1750.6, 653.4], [1761.6, 653.4]]) plant(x, z);
  }
  function sofa(x, z, ry) {
    const L = 2.2, c = Math.cos(ry), s = Math.sin(ry), W = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const at = (geo, col, lx, y, lz) => { const [wx, wz] = W(lx, lz); P(parts, geo, col, wx, y, wz, ry); };
    at(B(L, 0.42, 0.85), C.leather, 0, FY + 0.21, 0); at(B(L, 0.55, 0.2), C.leather, 0, FY + 0.6, -0.33);
    for (const sd of [-1, 1]) at(B(0.18, 0.62, 0.85), C.leather, sd * (L / 2 - 0.09), FY + 0.31, 0);
    const [bx, bz] = W(0, 0); block(bx, bz, Math.abs(c) * L / 2 + Math.abs(s) * 0.45, Math.abs(s) * L / 2 + Math.abs(c) * 0.45, FY + 0.6);
  }
  function plant(x, z, h = 1.6) {
    P(parts, CY(0.32, 0.26, 0.6, 16), C.black, x, FY + 0.3, z); P(parts, SPH(0.48, 10), C.plant, x, FY + h - 0.35, z, 0, { sy: 1.4 });
    block(x, z, 0.35, 0.35, FY + h);
  }

  // ---- THE BOUTIQUE: shop.js's store (shelf, till, clerk) in its own frame; a mannequin in the hoodie at the front
  const shop = { amenities: [], built: false };
  const labels = { item: null, till: null };
  {
    // frame: origin on the boutique's open front (z 634) in the middle (x 1776); +x of the frame points north
    const f = { gx: 1776, gz: 634, ry: Math.PI / 2 };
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
    const def = { ...FERRARI_STORE, items: FERRARI_STORE.items.filter((x) => x !== HOODIE) };
    const st = buildStore(def, { x0: 6.4, x1: 12.75, z0: -12.5, z1: 12.5 }, host);
    const where = { def: FERRARI_STORE, x: 1776, z: 628, r: 16 };
    const itemAm = (item, x, z) => { const [wx, wz] = Wf(x, z); shop.amenities.push({ x: wx, z: wz, y: FY, r: 0.9, kind: 'shopitem', item, store: st, get label() { return labels.item ? labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (c) => c.shop.add(item, FERRARI_STORE, where) }); };
    for (const pr of st.products) itemAm(pr.item, pr.x, pr.z);
    { const [tx, tz] = Wf(st.till.x, st.till.z); shop.amenities.push({ x: tx, z: tz, y: FY, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(FERRARI_STORE) : `🧾 Press E — ${FERRARI_STORE.name}`; }, use: (c) => c.shop.checkout(FERRARI_STORE, where) }); }
    // two glass cases in front of the shelf: the grand prix die-casts again, close up
    const { show, finish } = productBaker(detail);
    const cars = FERRARI_STORE.items.filter((x) => x.look === 'f1' || x.look === 'roadmodel');
    [[-6, 0], [2.5, 1]].forEach(([z, k]) => {
      const x = 3.6;
      SP.push({ geo: B(1.1, 0.9, 3.4), color: C.black, x, y: 0.3 + 0.45, z }, { geo: B(1.12, 0.04, 3.42), color: C.chrome, x, y: 0.3 + 0.92, z });
      host.block(x, z, 0.6, 1.75, 0.3 + 1.5);
      const gq = new THREE.Mesh(B(1.06, 0.5, 3.36), GLASS_MAT); gq.position.set(x, 0.3 + 1.2, z); g.add(gq);
      SL.push({ geo: B(0.9, 0.03, 3.2), color: 0xfff6e0, x, y: 0.3 + 1.44, z });
      for (let j = 0; j < 4; j++) {
        const item = cars[(k * 4 + j) % cars.length], zz = z - 1.2 + j * 0.8;
        show(makeOf(item)(), x, 0.3 + 0.94, zz, Math.PI / 2 + 0.4, 1);
        itemAm(item, x - 1.0, zz);
      }
    });
    finish();
    // the boutique's side wall on the east, glass on the dining room side (z 634): a low counter-height case only
    const m = new THREE.Mesh(mergeParts(SP), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (SL.length) g.add(new THREE.Mesh(mergeParts(SL), LIGHT_MAT));
    if (SC.length) g.add(new THREE.Mesh(mergeParts(SC), LINING_MAT));
    shop.st = st; shop.clerk = st.clerk;
    // the mannequin at the front, in the hoodie; E puts one in your cart
    const mx = 1766.2, mz = 632.4;
    const rig = makeRig(); dressRig(rig, { shirt: WHT, pants: 0x2b2f36, skin: 0xdedad2, hair: 0xdedad2, shoes: 0x1c1c20, hatStyle: 'none', layer: layerOf(HOODIE) });
    layerDecals(rig.chest, HOODIE); rig.root.scale.setScalar(0.64); animateHuman(rig, { speed: 0 }, 0);
    const mg = new THREE.Group(); mg.add(rig.root); mg.position.set(mx, FY + 0.06, mz); mg.rotation.y = Math.PI; inside.add(mg);
    P(parts, CY(0.3, 0.32, 0.06, 24), C.chrome, mx, FY + 0.03, mz); solid('mannequin', mx, mz, 0.32, 0.32, FY + 1.9);
    sign(inside, `WHITE & RED HOODIE · ${HOODIE_PRICE} COINS`, '#b8121c', '#ffffff', 1.5, 0.22, mx, FY + 2.15, mz + 0.4, 0, { lit: true, px: 1024 });
    // folded hoodies on a little table beside it
    P(parts, B(1.0, 0.8, 0.7), C.walnut, mx + 1.6, FY + 0.4, mz + 0.1); solid('hoodie table', mx + 1.6, mz + 0.1, 0.5, 0.35, FY + 0.85);
    for (let i = 0; i < 3; i++) { const h = makeOf(HOODIE)(); h.scale.setScalar(0.9); h.position.set(mx + 1.3 + i * 0.3, FY + 0.8 + (i === 1 ? 0.04 : 0), mz + 0.1); h.rotation.x = -Math.PI / 2; h.rotation.z = (i - 1) * 0.1; inside.add(h); }
    shop.amenities.push({ x: mx + 0.9, z: mz + 1.1, y: FY, r: 1.3, kind: 'shopitem', item: HOODIE, store: st, get label() { return labels.item ? labels.item(HOODIE, st) : `🛒 Press E — ${HOODIE.name}`; }, use: (c) => c.shop.add(HOODIE, FERRARI_STORE, where) });
  }

  // ---- THE BAR (north, x 1791..1809), THE KITCHEN (north-east, x 1811..1827) behind glass
  {
    P(parts, B(0.4, GL, 13), C.rosso, 1789.2, FY + GL / 2, 627.5); block(1789.2, 627.5, 0.22, 6.5, FY + HIN);              // boutique | bar
    P(lining, B(0.03, GL - 0.1, 12.6), 0x2b2d31, 1789.42, FY + GL / 2, 627.5);
    const bx0 = 1792, bx1 = 1808, bz = 627.4;
    P(parts, B(bx1 - bx0, 1.1, 0.8), C.black, (bx0 + bx1) / 2, FY + 0.55, bz); P(parts, B(bx1 - bx0 + 0.1, 0.06, 0.9), C.marble, (bx0 + bx1) / 2, FY + 1.13, bz);
    P(glow, B(bx1 - bx0 - 0.2, 0.04, 0.02), 0xffd27a, (bx0 + bx1) / 2, FY + 1.0, bz + 0.42);
    solid('bar', (bx0 + bx1) / 2, bz, (bx1 - bx0) / 2, 0.45, FY + 1.15);
    for (let x = bx0 + 1; x < bx1; x += 1.5) { P(parts, CY(0.2, 0.2, 0.06, 16), C.red, x, FY + 0.78, bz + 1.0); P(parts, CY(0.03, 0.03, 0.75, 8), C.chrome, x, FY + 0.38, bz + 1.0); P(parts, CY(0.18, 0.2, 0.03, 14), C.chrome, x, FY + 0.02, bz + 1.0); }
    // the back bar: lit shelves with bottles of soda and jars of lemons
    P(parts, B(bx1 - bx0, 2.6, 0.5), C.walnut, (bx0 + bx1) / 2, FY + 1.3, ROOM.z0 + 0.3); block((bx0 + bx1) / 2, ROOM.z0 + 0.3, (bx1 - bx0) / 2, 0.3, FY + 2.6);
    for (const y of [1.3, 1.8, 2.3]) { P(glow, B(bx1 - bx0 - 0.4, 0.03, 0.3), 0xfff2d8, (bx0 + bx1) / 2, FY + y - 0.04, ROOM.z0 + 0.6); for (let x = bx0 + 0.4; x < bx1 - 0.3; x += 0.32) P(parts, CY(0.035, 0.035, 0.22, 10), [0xf2d23a, 0xd4141e, 0x2e9e4f, 0xf6eaa0, 0xf28c1e][Math.floor(x * 3) % 5], x, FY + y + 0.1, ROOM.z0 + 0.6); }
    sign(inside, 'BAR · ITALIAN LEMONADE & SODAS', '#17181b', '#ffd200', 4.0, 0.36, (bx0 + bx1) / 2, FY + 3.2, ROOM.z0 + 0.57, 0, { lit: true, px: 1024 });
    rigPerson(inside, { shirt: WHT, pants: C.black, skin: SKIN[2], hair: HAIR[0], shoes: 0x111111, shortSleeve: false }, 1800, FY, bz - 0.95, 0, null, 0.64);
    amenities.push({ x: 1800, z: bz + 1.3, y: FY, r: 2.2, label: '🍹 Press E — the bar (Italian lemonade, free)', use: () => { if (!access()) return refuse(); say('🍹 "Una limonata!" A tall Italian lemonade with a red straw. It is on the house.', 4500); } });
    // between the bar and the kitchen
    P(parts, B(0.3, GL, 13), C.rosso, 1810, FY + GL / 2, 627.5); block(1810, 627.5, 0.18, 6.5, FY + HIN);
    // the kitchen: glass along z 634, stainless counters, the pass, three chefs
    P(glass, B(ROOM.x1 - 1810.2, GL - 0.5, 0.04), 0xffffff, (1810.2 + ROOM.x1) / 2, FY + 0.9 + (GL - 0.9) / 2, 634); P(parts, B(ROOM.x1 - 1810.2, 0.9, 0.3), C.black, (1810.2 + ROOM.x1) / 2, FY + 0.45, 634);
    block((1810.2 + ROOM.x1) / 2, 634, (ROOM.x1 - 1810.2) / 2, 0.2, FY + HIN);
    P(lining, B(ROOM.x1 - 1810.2, GL - 0.2, 0.02), 0xe6e8ea, (1810.2 + ROOM.x1) / 2, FY + GL / 2, ROOM.z0 + 0.04);
    P(floor, B(ROOM.x1 - 1810.2, 0.012, 634 - ROOM.z0), 0xb9bec4, (1810.2 + ROOM.x1) / 2, FY + 0.008, (ROOM.z0 + 634) / 2);
    for (const [x, z, w, d] of [[1818.5, 623.2, 15, 0.8], [1818.5, 630.4, 10, 0.9]]) { P(parts, B(w, 0.92, d), C.steel, x, FY + 0.46, z); P(parts, B(w, 0.04, d + 0.04), 0xd6dadf, x, FY + 0.94, z); }
    for (let x = 1813; x < 1825; x += 2.6) { P(parts, B(1.0, 0.06, 0.6), 0x2b2d31, x, FY + 0.99, 623.2); P(parts, CY(0.14, 0.14, 0.16, 14), 0x8a8f96, x, FY + 1.09, 623.2); }
    P(parts, B(10, 0.5, 0.6), 0xc0c4ca, 1818.5, FY + 3.4, 623.3);                                           // the hood
    const chefs = [[1814.5, 631.6, Math.PI], [1819.5, 624.4, 0], [1823.5, 624.4, 0]];
    for (const [x, z, f] of chefs) rigPerson(inside, { shirt: WHT, pants: 0x2b2f36, skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)], shoes: 0x111111, shortSleeve: false, hatStyle: 'chef', hatColor: WHT }, x, FY, z, f, null, 0.64);
    sign(inside, 'CUCINA', '#17181b', '#ffffff', 1.6, 0.3, 1818.5, FY + 4.0, 634.06, 0, { lit: true, px: 512 });
  }

  // ---- THE DINING ROOM: tables for four in three rows, the Drivers' Table at the east end
  const seats = [];                                        // every chair: { x, z, face, guest, table, drivers? }
  const people = [];                                       // merged low-poly diners
  const settings = [];                                     // place settings on every table
  {
    const rows = [637.5, 645.0, 652.3];
    const cols = [1767.5, 1773.5, 1779.5, 1785.5, 1791.5, 1797.5, 1803.5];
    let tn = 0;
    for (const z of rows) for (const x of cols) {
      tn++;
      P(parts, B(1.1, 0.04, 1.1), C.linen, x, FY + 0.76, z); P(parts, B(1.14, 0.3, 1.14), C.linen, x, FY + 0.6, z);
      P(parts, CY(0.06, 0.08, 0.72, 10), C.black, x, FY + 0.36, z); P(parts, CY(0.3, 0.32, 0.03, 18), C.black, x, FY + 0.015, z);
      P(parts, CY(0.04, 0.05, 0.12, 10), 0xdfe7ef, x, FY + 0.84, z); P(parts, SPH(0.035, 8), C.red, x, FY + 0.92, z);      // a red rose in a little vase
      solid('table ' + tn, x, z, 0.57, 0.57, FY + 0.8);
      for (const [dx, dz, face] of [[0, -0.88, 0], [0, 0.88, Math.PI], [-0.88, 0, Math.PI / 2], [0.88, 0, -Math.PI / 2]]) {
        const sx = x + dx, sz = z + dz;
        chair(sx, sz, face);
        // the window row's chairs on the window side are left out (the table stands close to the glass)
        const guest = rng() < 0.5;
        const s = { x: sx, z: sz, face, table: { x, z }, guest, id: seats.length };
        seats.push(s);
        if (guest) {
          const look = { shirt: [0xf4f4f4, 0x1d2738, 0x8a2432, 0x6f8fa8, 0x3b5fa0, 0x2f4f3f, 0x17181b, 0xb8121c][Math.floor(rng() * 8)], pants: [0x23262a, 0x35415c, 0xc9bfa8][Math.floor(rng() * 3)], skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 5)] };
          const gg = mergeParts(personParts({ ...look, long: rng() < 0.2 }, 'sit')); gg.rotateY(face); gg.translate(sx - Math.sin(face) * 0.08, FY + 0.47 - 0.48, sz - Math.cos(face) * 0.08); people.push(gg);
        }
        // a place setting: plate, glass, and on a guest's place something to eat
        const px = x + dx * 0.4, pz = z + dz * 0.4;
        settings.push(...dishParts(guest ? [...MENU.main, ...MENU.starter][Math.floor(rng() * 9)].id : 'none', 1).map((p) => ({ ...p, x: px + (p.x || 0), y: FY + 0.78 + (p.y || 0), z: pz + (p.z || 0) })));
        settings.push({ geo: CY(0.03, 0.025, 0.1, 10), color: 0xdfe7ef, x: px + (dz ? 0.16 : 0), y: FY + 0.83, z: pz + (dx ? 0.16 : 0) });
      }
    }
  }
  // the Drivers' Table: a long table at the east end on a low dais, the team's red wall with the shield behind it
  const DT = { x0: 1814.5, x1: 1824.5, z: 650.6 };
  const driverSeat = {};                                   // LEC, HAM, YOU: the chairs
  {
    const dy = 0.12, cx = (DT.x0 + DT.x1) / 2;
    P(floor, B(14, dy, 10.6), 0x2a1a14, 1820, FY + dy / 2, 649.6);          // the dais (a low step: the walkable below carries you up)
    addWalkable(1820, 649.6, 0, 7, 5.3, FY + dy);
    P(parts, B(DT.x1 - DT.x0, 0.05, 1.2), C.black, cx, FY + dy + 0.76, DT.z); P(parts, B(DT.x1 - DT.x0 - 0.1, 0.012, 0.3), C.red, cx, FY + dy + 0.79, DT.z);   // the table and its red runner
    for (const x of [DT.x0 + 0.5, DT.x1 - 0.5]) P(parts, B(0.12, 0.74, 1.0), C.black, x, FY + dy + 0.37, DT.z);
    solid("Drivers' Table", cx, DT.z, (DT.x1 - DT.x0) / 2, 0.6, FY + dy + 0.8);
    // the red wall to the east with the shield and the name
    P(parts, B(0.3, GL - 0.2, 10), C.rosso, ROOM.x1 - 0.35, FY + (GL - 0.2) / 2, 649.6);
    const shield = canvasTex(512, 640, (g, W, Hh) => { g.fillStyle = '#b8121c'; g.fillRect(0, 0, W, Hh); drawShield(g, W / 2, Hh / 2, W * 0.8, Hh * 0.82); });
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.0), new THREE.MeshBasicMaterial({ map: shield, toneMapped: false })); sh.position.set(ROOM.x1 - 0.52, FY + 2.4, 649.6); sh.rotation.y = -Math.PI / 2; inside.add(sh);
    sign(inside, "THE DRIVERS' TABLE", '#17181b', '#ffd200', 3.2, 0.36, ROOM.x1 - 0.52, FY + 3.85, 649.6, -Math.PI / 2, { lit: true, px: 1024 });
    // chairs: along the north side, facing the window; the two drivers in the middle, your chair beside Charles
    const names = ['', '', 'HAM', 'LEC', 'YOU', '', ''];
    for (let i = 0; i < 7; i++) {
      const x = DT.x0 + 1.1 + i * 1.3, z = DT.z - 0.95;
      chair(x, z, 0, FY + dy, true);
      const s = { x, z, face: 0, table: { x, z: DT.z }, guest: false, id: seats.length, y: FY + dy, drivers: true, who: names[i] || null };
      seats.push(s); if (names[i]) driverSeat[names[i]] = s;
      // (the far ends: two of the team's guests, a race engineer and a friend)
      if (i === 0 || i === 6) { s.guest = true; const gg = mergeParts(personParts({ shirt: i ? RED : C.black, pants: 0x23262a, skin: SKIN[i ? 0 : 3], hair: HAIR[i ? 2 : 0] }, 'sit')); gg.translate(x, FY + dy - 0.01, z - 0.08); people.push(gg); }
      settings.push(...dishParts(s.guest ? 'risotto' : 'none', 1).map((p) => ({ ...p, x: x + (p.x || 0), y: FY + dy + 0.785 + (p.y || 0), z: DT.z - 0.32 + (p.z || 0) })));
      settings.push({ geo: CY(0.03, 0.025, 0.1, 10), color: 0xdfe7ef, x: x + 0.18, y: FY + dy + 0.835, z: DT.z - 0.3 });
    }
    // little name cards at the drivers' places
    for (const [k, txt] of [['LEC', 'CHARLES LECLERC'], ['HAM', 'LEWIS HAMILTON']]) {
      const s = driverSeat[k]; sign(inside, txt, '#ffffff', '#b8121c', 0.34, 0.07, s.x, FY + dy + 0.84, DT.z - 0.12, Math.PI, { px: 512 });
    }
    // the lounge corner north of the dais: sofas round a low table, a screen with COTA on it
    // (Michael, 9 Dec: more Ferrari things inside) the sofa now watches the simulator corner (built below)
    sofa(1817.5, 639.2, Math.PI / 2);
    plant(1812.2, 636.2); plant(1825.6, 643.8);
  }
  function chair(x, z, face, y = FY, red = false) {
    const c = Math.cos(face), s = Math.sin(face);
    const back = (d) => [x - s * d, z - c * d];
    P(parts, B(0.46, 0.08, 0.46), red ? C.red : C.leather, x, y + 0.45, z, face);
    const [bx, bz] = back(0.21); P(parts, B(0.46, 0.55, 0.06), red ? C.red : C.leatherBk, bx, y + 0.76, bz, face);
    for (const [lx, lz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) P(parts, B(0.04, 0.45, 0.04), C.black, x + lx * c + lz * s, y + 0.22, z - lx * s + lz * c, face);
  }


  // ---- FERRARI LIFE (Michael, 9 Dec: "more Ferrari themed things happening", inside only): race replays on three
  // screens, a simulator corner with two rigs, and pit stop practice on the show car every minute
  const life = { screens: [], sims: [], crew: [], pit: null };
  const liveTex = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return { cv, g: cv.getContext('2d'), tx }; };
  const screenAt = (tex, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex.tx, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; inside.add(m); return m; };
  const replay = liveTex(512, 288), simTex = liveTex(384, 216), pitTex = liveTex(512, 128);
  {
    // the replay screens: one on the east wall over the simulator corner, two hanging over the dining room aisles
    P(parts, B(0.08, 1.6, 2.8), C.black, ROOM.x1 - 0.05, FY + 2.75, 639.2);
    life.screens.push(screenAt(replay, 2.6, 1.46, ROOM.x1 - 0.1, FY + 2.75, 639.2, -Math.PI / 2));
    for (const [x, z] of [[1779.5, 641.25], [1797.5, 648.65]]) {
      P(parts, B(2.62, 1.52, 0.12), C.black, x, FY + 3.3, z);
      for (const dx of [-0.9, 0.9]) P(parts, CY(0.015, 0.015, HIN - 3.3 - 0.76, 6), C.chrome, x + dx, FY + 3.3 + 0.76 + (HIN - 3.3 - 0.76) / 2, z);
      life.screens.push(screenAt(replay, 2.5, 1.4, x, FY + 3.3, z + 0.065, 0), screenAt(replay, 2.5, 1.4, x, FY + 3.3, z - 0.065, Math.PI));
    }
    // the simulator corner: two rigs facing the east wall, three screens each; a guest drives the north one
    for (const [i, z] of [[0, 637.0], [1, 641.4]]) {
      const x = 1823.4;
      P(parts, B(2.1, 0.08, 1.0), C.black, x, FY + 0.04, z);
      P(parts, B(0.6, 0.12, 0.55), C.red, x - 0.65, FY + 0.32, z); P(parts, B(0.14, 0.75, 0.55), C.red, x - 0.98, FY + 0.7, z);
      P(parts, B(0.15, 0.32, 0.5), C.black, x - 0.65, FY + 0.16, z);
      P(parts, B(0.1, 0.6, 0.1), C.black, x + 0.35, FY + 0.38, z); P(parts, B(0.06, 0.28, 0.36), C.red, x + 0.25, FY + 0.72, z);
      P(parts, B(0.25, 0.06, 0.4), C.chrome, x + 0.62, FY + 0.12, z);
      P(parts, B(0.08, 1.0, 0.08), C.black, x + 1.0, FY + 0.5, z);
      for (const [a, dz] of [[0, 0], [0.55, -0.6], [-0.55, 0.6]]) {
        P(parts, B(0.05, 0.56, 0.62), C.black, x + 1.0 - Math.abs(dz) * 0.28, FY + 1.18, z + dz, a);
        const m = screenAt(simTex, 0.58, 0.33, x + 0.97 - Math.abs(dz) * 0.28, FY + 1.18, z + dz, -Math.PI / 2 + a); m.scale.set(1, 1.55, 1);
      }
      sign(inside, `FERRARI SIMULATOR ${i + 1}`, '#b8121c', '#ffd200', 1.2, 0.18, x + 1.05, FY + 1.62, z, -Math.PI / 2, { lit: true, px: 512 });
      solid('simulator ' + (i + 1), x + 0.1, z, 1.1, 0.55, FY + 1.5);
      const seat = { x: x - 0.62, z, face: Math.PI / 2, y: FY - 0.12, sim: i, id: -1 - i };
      const sim = { i, seat, guest: null, best: null };
      if (i === 0) { const g = rigPerson(inside, { shirt: RED, pants: 0x23262a, skin: SKIN[1], hair: HAIR[1], shoes: 0x111111, shortSleeve: true, hatStyle: 'cap', hatColor: RED }, seat.x - 0.06, FY, z, Math.PI / 2, null, 0.64); seatPose(g.rig, 0.35, 0.64); g.rig.armL.rotation.x = g.rig.armR.rotation.x = -1.1; sim.guest = g; }
      life.sims.push(sim);
      amenities.push({ x: x - 1.35, z, y: FY, r: 1.5, get label() { return seated === seat ? '🎮 Driving a lap…' : '🎮 Press E — drive a lap in the Ferrari simulator'; }, use: () => simDrive(sim) });
    }
    // the pit stop practice: a lit timer over the show car and six crew in red overalls and helmets
    const plx = 1755.2, plz = 648.2;
    for (const [dz, ry] of [[0.04, 0], [-0.04, Math.PI]]) { const m = screenAt(pitTex, 2.4, 0.6, plx, FY + 3.7, plz + dz, ry); m.rotation.y = ry + Math.PI / 2; m.position.set(plx + (ry ? -0.065 : 0.065), FY + 3.7, plz); }
    P(parts, B(0.1, 0.66, 2.46), C.black, plx, FY + 3.7, plz);
    // stations: [x, z, face] round the car when it stops nose to +z (wheels at x ±0.81, z ±1.7), and where each waits
    const ST = [[plx - 1.5, plz + 1.7, Math.PI / 2], [plx + 1.5, plz + 1.7, -Math.PI / 2], [plx - 1.5, plz - 1.7, Math.PI / 2], [plx + 1.5, plz - 1.7, -Math.PI / 2], [plx, plz + 3.25, Math.PI], [plx, plz - 3.0, 0]];
    ST.forEach((st, i) => {
      const home = [1761.9, 644.9 + i * 1.1, -Math.PI / 2];
      const p = rigPerson(inside, { shirt: RED, pants: RED, skin: SKIN[i % 4], hair: HAIR[i % 5], shoes: 0x111111, shortSleeve: false, hatStyle: 'racing', hatColor: RED }, home[0], FY, home[1], home[2], null, 0.64);
      const tyre = i < 4 ? new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 18), new THREE.MeshLambertMaterial({ color: 0x1b1c1f })) : null;
      if (tyre) { tyre.rotation.z = Math.PI / 2; tyre.visible = false; inside.add(tyre); }
      life.crew.push({ ...p, st, home, tyre });
    });
    life.pit = { plx, plz, t: 0, last: '', stopTime: 0 };
    amenities.push({ x: 1761.0, z: 643.6, y: FY, r: 1.6, label: '🔧 Press E — the pit crew', use: () => say(`🔧 "Ciao! We are the Scuderia's practice crew. Every minute we stop the SF-26 and change all four tyres as fast as we can.${life.pit.best ? ` Our best tonight is ${life.pit.best.toFixed(2)} seconds!` : ''}"`, 6000) });
  }

  // ---- merge it all
  const add = (list, mat, cast = false) => { if (!list.length) return null; const m = new THREE.Mesh(mergeParts(list), mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  { const m = add(parts, PART_MAT, true); m.userData.noCull = false; root.add(m); }
  { const m = add(glass, GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; root.add(m); }
  root.add(add(glow, LIGHT_MAT)); inside.add(add(lining, LINING_MAT)); root.add(add(floor, FLOOR_MAT));
  if (people.length) { const m = new THREE.Mesh(mergeColored(people), PART_MAT); m.castShadow = true; inside.add(m); }
  inside.add(add(settings, FOOD_MAT));

  // ================================================================ who may come in
  const weekendNow = () => { const w = env.weekend && env.weekend(); return w && Number.isFinite(w.weekendNo) ? w.weekendNo : null; };
  const appInstalled = () => { try { return localStorage.getItem(APP_KEY) === '1'; } catch (e) { return false; } };
  const resvWeekend = () => { try { const v = localStorage.getItem(RESV_KEY); if (v == null) return null; const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; } catch (e) { return null; } };
  function reservationValid() {
    const r = resvWeekend(); if (r == null) return false;
    const now = weekendNow(); return now == null || r >= now;
  }
  const owns = (id) => !!(env.owns && env.owns(id));
  // why you may go past the screen: 'promo' | 'pass' (the owner's lounge rule: nothing else asked) | 'resv' | null
  function access() { return allLoungeAccess(owns) || (appInstalled() && reservationValid() ? 'resv' : null); }
  function whyNot() {
    if (!appInstalled()) return '🏎️ "Welcome to the Ferrari Lounge! We are reservations only. Download the Ferrari app from the 📲 App Store on your phone, then reserve a table in it (2,000 coins, good for this race weekend)."';
    const r = resvWeekend();
    if (r != null && !reservationValid()) return `🏎️ "Your reservation was for Race Weekend ${r}, which is over. Book this weekend in the Ferrari app on your phone (2,000 coins)."`;
    return '🏎️ "You have the Ferrari app, wonderful! Now reserve a table in it (2,000 coins, good Friday to Sunday of this race weekend) and come straight in."';
  }
  let refusedAt = -1e9;
  function refuse() { const t = performance.now(); if (t - refusedAt > 3500) { refusedAt = t; say(whyNot(), 8000); } return false; }
  function hostTalk() {
    const a = access();
    if (a === 'promo' || a === 'pass') return say(`🛎️ "Benvenuti! ${accessWords(a)[0].toUpperCase() + accessWords(a).slice(1)} opens every lounge. Come in: the boutique is on the left, the dining room straight ahead.${tonightWords(true)}"`, 8000);
    if (a === 'resv') return say(`🛎️ "Welcome back! Your reservation is good for ${weekendNow() != null ? 'Race Weekend ' + resvWeekend() : 'this weekend'}. Sit anywhere you like and the menu comes to you.${tonightWords(true)}"`, 8000);
    say(whyNot(), 9000);
    if (env.openApp) env.openApp(appInstalled() ? 'ferrari' : 'appstore');
  }
  function reserve() {
    if (!appInstalled()) { say('📲 Get the Ferrari app from the App Store first.', 4000); return false; }
    if (reservationValid()) { say(`🏎️ You already have a table for ${weekendNow() != null ? 'Race Weekend ' + resvWeekend() : 'this race weekend'}.`, 4000); return false; }
    const done = () => { try { localStorage.setItem(RESV_KEY, String(weekendNow() ?? 0)); } catch (e) { /* this visit only */ } say(`🏎️ Reservation confirmed: the Ferrari Lounge, Austin, ${weekendNow() != null ? 'Race Weekend ' + weekendNow() + ', Friday to Sunday' : 'this race weekend'}. Show the app at the door. Grazie!`, 7000); if (env.onChange) env.onChange(); };
    if (env.charge) env.charge('Ferrari Lounge Austin', RESERVATION_PRICE, done, '🏎️ Ferrari Lounge reservation'); else done();
    return true;
  }
  function installApp() {
    try { localStorage.setItem(APP_KEY, '1'); } catch (e) { /* this visit only */ }
    registerFerrariApp();
    say('📲 The Ferrari app is on your phone. Open it to reserve a table at the Ferrari Lounge.', 5000);
  }
  // keep anyone without a way in on the foyer side of the screen
  function guard(px, py, pz, moveTo) {
    if (px < GATE.x + 0.2 || px > ROOM.x1 || pz < ROOM.z0 || pz > ROOM.z1 || py > FY + 3 || py < FY - 1) return;
    if (access()) return;
    refuse();
    if (moveTo) moveTo(GATE.x - 1.4, FY, (GATE.z0 + GATE.z1) / 2);
  }

  // ================================================================ the clock, and who comes to dinner tonight
  const weekend = () => (env.weekend ? env.weekend() : null);
  function hourNow() { const w = weekend(); if (w && Number.isFinite(w.hour)) return w.hour; const t = env.clockHour ? env.clockHour() : 0; const h = ((6 + t * 24) % 24 + 24) % 24; return h < 6 ? h + 24 : h; }
  function dayNo() { const w = weekend(); return w && Number.isFinite(w.weekendNo) ? w.weekendNo * 3 + (w.day || 1) : (env.dayNo ? env.dayNo() : 1); }
  // Leclerc and/or Hamilton: half the nights both, then Leclerc alone, then Hamilton alone (seeded by the day)
  function tonight(d = dayNo()) { const r = mulberry32(d * 7919 + 211)(); return r < 0.5 ? { LEC: true, HAM: true } : r < 0.8 ? { LEC: true, HAM: false } : { LEC: false, HAM: true }; }
  const fmtH = (h) => { h = ((h % 24) + 24) % 24; const hh = Math.floor(h), mm = Math.round((h - hh) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh >= 12 ? 'PM' : 'AM'}`; };
  function tonightWords(lead = false) {
    const t = tonight(), who = t.LEC && t.HAM ? 'Charles Leclerc and Lewis Hamilton' : t.LEC ? 'Charles Leclerc' : 'Lewis Hamilton';
    const h = hourNow(), st = driverState();
    const at = (st.LEC && st.LEC.where === 'table') || (st.HAM && st.HAM.where === 'table');
    return (lead ? ' ' : '') + (at ? `${who} ${t.LEC && t.HAM ? 'are' : 'is'} at the Drivers' Table right now!` : h < T.walkOut ? `Tonight ${who} ${t.LEC && t.HAM ? 'come' : 'comes'} for dinner at about ${fmtH(T.seated)}.` : h < T.home ? `${who} ${t.LEC && t.HAM ? 'are' : 'is'} on the way.` : `${who} had dinner here tonight. Tomorrow at about ${fmtH(T.seated)} again.`);
  }

  // ================================================================ the drivers' evening
  // Game hours (6..30). The walk-out is 9 PM: the race weekend's evening convoy and walk-in are over by then (the
  // driver-ride thread's times: Sunday's convoy is in about 8:15 PM and gone by 8:40 PM).
  const GH = env.cycle ? env.cycle / 24 : 320;            // real seconds in a game hour
  const T = { valet: 20.9, walkOut: 21.0, dineEnd: 22.6, home: 23.0, seated: 21.25 };
  const FS_DOOR = { x: 1955, z: 671.6 };
  const PARK_FS = { LEC: { x: 1952.5, z: 661.9 }, HAM: { x: 1962, z: 661.9 } };   // the westbound lane in front of the Four Seasons (free after the evening convoy has gone)
  const PARK_FL = { LEC: { x: 1742.2, z: 641.5 }, HAM: { x: 1742.2, z: 650.0 } };  // the avenue's kerb lane by the red carpet
  const LOOK = {
    LEC: { name: 'Charles Leclerc', look: { shirt: RED, pants: 0x23262a, skin: 0xf0c8a0, hair: 0x3a2a1c, shoes: WHT, hatStyle: 'none', shortSleeve: true }, car: 0xc8102e },
    HAM: { name: 'Lewis Hamilton', look: { shirt: BLK, pants: 0x17181b, skin: 0x8d5a3b, hair: 0x1a1a1e, shoes: WHT, hatStyle: 'none', shortSleeve: false }, car: 0x17181b },
  };
  const DRV = {};
  for (const k of ['LEC', 'HAM']) {
    const rig = makeRig(); dressRig(rig, LOOK[k].look); rig.root.scale.setScalar(0.65);
    const g = new THREE.Group(); g.add(rig.root); g.visible = false; g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.userData.noCull = true; } }); root.add(g);
    const car = buildRoadCar({ type: 'super', color: LOOK[k].car, accent: k === 'HAM' ? 0xf2c300 : null });
    car.visible = false; car.traverse((o) => { if (o.isMesh) { o.__noCull = true; o.userData.noCull = true; } }); scene.add(car);
    const plate = new THREE.Group(); inside.add(plate); plate.visible = false;
    DRV[k] = { k, rig, g, car, plate, plan: null, legs: null, k2: 0, where: null, dish: null };
  }
  // a car trip on the taxis' street graph (as cotaescort.js plans the convoy): corners rounded, timed at city pace
  const CITY_V = 11;
  function plan(x0, z0, x1, z1) {
    if (!env.path) return null;
    const { pts } = env.path(x0, z0, x1, z1);
    let Pp = [[x0, z0], ...pts.map((p) => [p[0], p[1]]), [x1, z1]];
    for (let it = 0; it < 2; it++) { const Q = [Pp[0]]; for (let i = 0; i < Pp.length - 1; i++) { const a = Pp[i], b = Pp[i + 1]; Q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } Q.push(Pp[Pp.length - 1]); Pp = Q; }
    const s = [0]; for (let i = 1; i < Pp.length; i++) s.push(s[i - 1] + Math.hypot(Pp[i][0] - Pp[i - 1][0], Pp[i][1] - Pp[i - 1][1]));
    return { P: Pp, s, L: s[s.length - 1] };
  }
  const along = (pl, sv, out) => {
    const s = pl.s; let lo = 0, hi = s.length - 1; sv = Math.max(0, Math.min(pl.L, sv));
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] <= sv) lo = m; else hi = m; }
    const a = pl.P[lo], b = pl.P[hi], u = (sv - s[lo]) / Math.max(1e-6, s[hi] - s[lo]);
    out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return out;
  };
  const line = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { P: pts, s, L: s[s.length - 1] }; };
  // each driver's evening as legs: { a, b (game hours), kind: 'park' | 'walk' | 'drive' | 'sit' | 'gone', path, where }
  function legsFor(k) {
    const pFS = PARK_FS[k], pFL = PARK_FL[k], seat = driverSeat[k];
    const there = plan(pFS.x, pFS.z, pFL.x, pFL.z), back = plan(pFL.x, pFL.z, pFS.x, pFS.z);
    if (!there || !back) return null;
    const walkOut = line([[FS_DOOR.x, FS_DOOR.z], [FS_DOOR.x, 668.4], [pFS.x + 0.3, 668.4], [pFS.x + 0.3, 663.6]]);
    const walkIn = line([[pFL.x + 0.2, pFL.z - 2.4], [KERB.x + 0.6, pFL.z - 2.4], [KERB.x + 0.6, DOOR.zc + (k === 'LEC' ? 0.5 : -0.5)], [BLD.x0 + 2, DOOR.zc], [GATE.x + 1.5, (GATE.z0 + GATE.z1) / 2], [1790, 641.3], [1810.5, 641.3], [1812.2, 648.4], [seat.x, 648.4], [seat.x, seat.z - 0.35]]);
    const walkOutFL = line(walkIn.P.slice().reverse());
    const walkHome = line(walkOut.P.slice().reverse());
    const wv = 1.35 * GH, dv = CITY_V * GH;                  // metres in a game hour, walking and driving
    const L = []; let t = T.walkOut + (k === 'HAM' ? 0.012 : 0);
    const push = (kind, dur, extra = {}) => { L.push({ kind, a: t, b: t + dur, ...extra }); t += dur; };
    L.push({ kind: 'park', a: T.valet, b: t, car: pFS, me: null });
    push('walk', walkOut.L / wv, { path: walkOut, car: pFS });
    push('drive', there.L / dv + 0.01, { path: there });
    push('walk', walkIn.L / wv, { path: walkIn, car: pFL });
    const sitUntil = T.dineEnd + (k === 'HAM' ? 0.012 : 0);
    push('sit', Math.max(0.05, sitUntil - t), { car: pFL });
    push('walk', walkOutFL.L / wv, { path: walkOutFL, car: pFL });
    push('drive', back.L / dv + 0.01, { path: back });
    push('walk', walkHome.L / wv, { path: walkHome, car: pFS });
    L.push({ kind: 'gone', a: t, b: t + 0.03, car: pFS });      // the valet takes the car away
    return L;
  }
  const _p = { x: 0, z: 0, yaw: 0 };
  function state(k, h) {                                    // { where, x, z, yaw, car: {x, z, yaw} | null, walking }
    const d = DRV[k];
    if (!d.legs) d.legs = legsFor(k);
    if (!d.legs) return null;
    const legs = d.legs, first = legs[0], last = legs[legs.length - 1];
    if (h < first.a || h >= last.b) return null;
    const lg = legs.find((l) => h >= l.a && h < l.b); if (!lg) return null;
    const u = (h - lg.a) / Math.max(1e-6, lg.b - lg.a);
    const carAt = (p, yaw) => ({ x: p.x, z: p.z, yaw });
    const backEnd = legs.filter((l) => l.kind === 'drive')[1], bP = backEnd.path.P, homeYaw = Math.atan2(bP[bP.length - 1][0] - bP[bP.length - 3][0], bP[bP.length - 1][1] - bP[bP.length - 3][1]);
    const parkYaw = (p) => (p === PARK_FS[k] ? (h > backEnd.b ? homeYaw : -Math.PI / 2) : Math.PI);     // westbound at the hotel, northbound (−z) at the lounge
    if (lg.kind === 'park' || lg.kind === 'gone') return { where: 'car', car: carAt(lg.car, parkYaw(lg.car)), me: null };
    if (lg.kind === 'drive') { along(lg.path, u * lg.path.L, _p); return { where: 'driving', car: { x: _p.x, z: _p.z, yaw: _p.yaw }, me: null }; }
    if (lg.kind === 'sit') { const s = driverSeat[k]; return { where: 'table', car: carAt(lg.car, parkYaw(lg.car)), me: { x: s.x, z: s.z - 0.08, yaw: 0, y: s.y, sit: true } }; }
    along(lg.path, u * lg.path.L, _p);
    const inLounge = _p.x < 1830 && _p.x > BLD.x0 - 0.5 && _p.z > BLD.z0 && _p.z < BLD.z1;
    const y = inLounge ? (_p.x > 1813 && _p.z > 644.3 ? FY + 0.12 : FY) : (Math.abs(_p.z - 666) < 4.2 || _p.x < KERB.x ? G + 0.12 : G + 0.28);
    return { where: 'walking', car: carAt(lg.car, parkYaw(lg.car)), me: { x: _p.x, z: _p.z, yaw: _p.yaw, y, sit: false } };
  }
  function driverState() { const h = hourNow(), t = tonight(); return { LEC: t.LEC ? state('LEC', h) : null, HAM: t.HAM ? state('HAM', h) : null }; }

  // ================================================================ you at a table: sitting, the menu, the meal
  let seated = null;                                       // the seat you are on
  let meal = null;                                         // { seat, dishes: [starter, main, dessert], k: course 0..2, phase: 'wait'|'eat'|'clear', t }
  const myPlate = new THREE.Group(); inside.add(myPlate);
  let plateKey = '';
  const seatPos = (s) => ({ x: s.x - Math.sin(s.face) * 0.06, y: (s.y ?? FY) + 0.47, z: s.z - Math.cos(s.face) * 0.06, face: s.face });
  function sitDown(s) {
    if (!access()) return refuse();
    if (s.guest) return say('🪑 Somebody is sitting there.', 2500);
    if (s.who === 'LEC' || s.who === 'HAM') return say(`🪑 That is ${LOOK[s.who].name}'s place. Sit in the chair next to it!`, 4000);
    seated = s;
    const near = s.who === 'YOU' ? (driverState().LEC && driverState().LEC.where === 'table' ? ' You are sitting right next to Charles Leclerc!' : ' This is the chair next to Charles Leclerc\'s place.') : '';
    say(`🪑 You sit down.${near} Press E for the table menu: order dinner, talk, or stand up.`, 6000);
  }
  function standUp() {
    const s = seated; if (!s) return;
    seated = null;
    if (env.moveTo) env.moveTo(s.x - Math.sin(s.face) * 0.75, (s.y ?? FY), s.z - Math.cos(s.face) * 0.75);
    if (meal && meal.seat === s && meal.phase !== 'done') say('🍽️ You stand up. Your dinner waits for you at your place.', 3500);
  }
  // the panel on the table: order, talk, stand up
  let panel = null;
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function openPanel() {
    closePanel();
    const s = seated; if (!s) return;
    const st = driverState(), lecHere = st.LEC && st.LEC.where === 'table', hamHere = st.HAM && st.HAM.where === 'table';
    const nextToLec = s.who === 'YOU' && lecHere, atDT = s.drivers && (lecHere || hamHere);
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:10002;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;';
    const pick = { starter: MENU.starter[0].id, main: MENU.main[0].id, dessert: MENU.dessert[0].id };
    const course = (c, title) => `<div style="margin:8px 0 4px;font:700 13px sans-serif;color:#ffd200;letter-spacing:1px;">${title}</div>` + MENU[c].map((d) => `<label style="display:block;padding:6px 8px;margin:3px 0;border-radius:8px;background:#26282d;cursor:pointer;"><input type="radio" name="fl-${c}" value="${d.id}" ${d.id === pick[c] ? 'checked' : ''} style="margin-right:8px;">${d.name} <span style="color:#a8acb3;font-size:12px;">· ${d.desc}</span></label>`).join('');
    const eating = meal && meal.phase !== 'done';
    panel.innerHTML = `<div style="width:min(460px,94vw);max-height:90vh;overflow:auto;background:#17181b;color:#fff;border-radius:18px;border:2px solid #b8121c;box-shadow:0 10px 40px #000;">
      <div style="background:#b8121c;padding:12px 16px;font:italic 900 20px 'Segoe UI',sans-serif;">FERRARI LOUNGE · ${s.drivers ? "THE DRIVERS' TABLE" : 'YOUR TABLE'}</div>
      <div style="padding:12px 16px;">
        ${eating ? `<p style="margin:4px 0 10px;color:#d8dbe0;">🍽️ ${mealWords()}</p>` : `<div style="font:700 16px sans-serif;">The three-course menu · ${MEAL_PRICE} coins</div><div style="color:#a8acb3;font-size:12px;">Pick a starter, a main and a dessert. Italian lemonade comes free.</div>
          ${course('starter', 'ANTIPASTO · STARTER')}${course('main', 'PRIMO · MAIN')}${course('dessert', 'DOLCE · DESSERT')}
          <button type="button" data-act="order" style="width:100%;margin-top:12px;padding:12px;border:none;border-radius:12px;background:#dc0000;color:#fff;font:800 16px sans-serif;cursor:pointer;">Order · ${MEAL_PRICE} coins with Apple Pay</button>`}
        ${atDT ? `<button type="button" data-act="talk" style="width:100%;margin-top:8px;padding:11px;border:none;border-radius:12px;background:#ffd200;color:#17181b;font:800 15px sans-serif;cursor:pointer;">💬 Talk to ${nextToLec ? 'Charles' : lecHere ? 'Charles' : 'Lewis'}</button>` : ''}
        <button type="button" data-act="stand" style="width:100%;margin-top:8px;padding:11px;border:none;border-radius:12px;background:#3a3d44;color:#fff;font:700 15px sans-serif;cursor:pointer;">🚶 Stand up</button>
        <button type="button" data-act="close" style="width:100%;margin-top:8px;padding:9px;border:none;border-radius:12px;background:none;color:#a8acb3;font:600 14px sans-serif;cursor:pointer;">Close (Esc)</button>
      </div></div>`;
    document.body.appendChild(panel);
    const onKey = (e) => { if (!panel) { window.removeEventListener('keydown', onKey, true); return; } e.stopPropagation(); if (e.code === 'Escape') { closePanel(); window.removeEventListener('keydown', onKey, true); } };
    window.addEventListener('keydown', onKey, true);
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b && e.target === panel) { closePanel(); return; } if (!b) return;
      const act = b.dataset.act;
      if (act === 'order') { const choose = (c) => (panel.querySelector(`input[name="fl-${c}"]:checked`) || {}).value; order([choose('starter'), choose('main'), choose('dessert')]); closePanel(); }
      else if (act === 'talk') { closePanel(); talk(lecHere ? 'LEC' : 'HAM'); }
      else if (act === 'stand') { closePanel(); standUp(); }
      else closePanel();
    });
  }
  const dishOf = (id) => [...MENU.starter, ...MENU.main, ...MENU.dessert].find((d) => d.id === id);
  function order(ids) {
    const s = seated; if (!s) return;
    if (meal && meal.phase !== 'done') return say('🍽️ Your dinner is already coming!', 3000);
    const thing = { id: 'ferrari_dinner', name: 'Ferrari Lounge three-course dinner', emoji: '🍽️', look: 'plate', price: MEAL_PRICE }, no = stockRefusal(thing);
    if (no) return say(no, 9000);
    const go = () => { stockBought(thing); meal = { seat: s, dishes: ids, k: 0, phase: 'wait', t: 0 }; say(`🍽️ "Perfetto!" ${ids.map((i) => dishOf(i).name).join(', then ')}. The starter is on its way.`, 6000); if (env.note) env.note('ferrari_dinner'); };
    if (env.charge) env.charge('Ferrari Lounge Austin', MEAL_PRICE, go, '🍽️ Ferrari Lounge three-course dinner'); else go();
  }
  const WAIT_S = 6, EAT_S = 26, CLEAR_S = 4;
  function mealWords() {
    if (!meal) return '';
    const d = dishOf(meal.dishes[meal.k]), nm = ['starter', 'main course', 'dessert'][meal.k];
    if (meal.phase === 'wait') return `Your ${nm} (${d.name}) is on its way.`;
    if (meal.phase === 'eat') return `You are eating your ${nm}: ${d.name}. ${Math.round(100 * meal.t / EAT_S)}% gone.`;
    return 'The waiter clears your plate.';
  }
  function updateMeal(dt) {
    if (!meal || meal.phase === 'done') { if (plateKey) { clearPlate(); plateKey = ''; } return; }
    const here = seated === meal.seat;
    if (here) meal.t += dt;
    if (meal.phase === 'wait' && meal.t >= WAIT_S) { meal.phase = 'eat'; meal.t = 0; say(`🍽️ Your ${['starter', 'main course', 'dessert'][meal.k]}: ${dishOf(meal.dishes[meal.k]).name}. Buon appetito!`, 4000); }
    else if (meal.phase === 'eat' && meal.t >= EAT_S) { meal.phase = 'clear'; meal.t = 0; }
    else if (meal.phase === 'clear' && meal.t >= CLEAR_S) {
      meal.k++; meal.t = 0;
      if (meal.k >= 3) { meal.phase = 'done'; say('🍽️ "Grazie mille!" Three courses at the Ferrari Lounge: you are full. Come back any night of the race weekend.', 7000); if (env.note) env.note('ferrari_meal_done'); }
      else { meal.phase = 'wait'; say(`🍽️ Next: the ${['starter', 'main course', 'dessert'][meal.k]}.`, 3000); }
    }
    // what is on your plate
    const k = meal.phase === 'eat' ? 1 - meal.t / EAT_S : meal.phase === 'clear' ? 0 : -1;
    const key = meal.phase === 'wait' || meal.phase === 'done' ? 'lemonade' : `${meal.dishes[meal.k]}:${Math.round(k * 6)}`;
    if (key !== plateKey) {
      plateKey = key; clearPlate();
      const s = meal.seat, tx = s.table.x, tz = s.table.z, px = s.drivers ? s.x : tx + (s.x - tx) * 0.4, pz = s.drivers ? s.table.z - 0.32 : tz + (s.z - tz) * 0.4, ty = (s.y ?? FY) + 0.785;
      const list = key === 'lemonade' ? dishParts('lemonade') : dishParts(meal.dishes[meal.k], Math.max(0, k));
      if (key !== 'lemonade') list.push(...dishParts('lemonade').map((p) => ({ ...p, x: (p.x || 0) + 0.2 })));
      const m = new THREE.Mesh(mergeParts(list), FOOD_MAT); m.position.set(px, ty, pz); m.rotation.y = s.face; myPlate.add(m);
    }
  }
  function clearPlate() { for (const c of [...myPlate.children]) { myPlate.remove(c); c.geometry.dispose(); } }

  // talking to the drivers (our own words, in a friendly way)
  const LINES = {
    LEC: ['"Ciao! Pull up a chair. The pasta here is almost as good as my mum\'s in Monaco."', '"I play the piano when I want to relax. Do you play anything?"', '"Turn 1 at COTA is so steep, you cannot see the apex until the very last moment."', '"Forza Ferrari! Are you coming to watch on Sunday?"', '"Spaghetti al pomodoro, every time. Simple is best."'],
    HAM: ['"Hey! Great to see you. Whatever you love doing, keep working at it."', '"I love Austin. The fans here are incredible."', '"The mushroom risotto here is all plants and so good. Try it!"', '"Still learning Italian. Grazie mille is my favourite so far."', '"Red suits me, right?"'],
  };
  const lineK = { LEC: 0, HAM: 0 };
  function talk(k) { const st = driverState()[k]; if (!st || (st.where !== 'table' && st.where !== 'walking')) return say('💬 Not here right now.', 2500); say(`🏎️ ${LOOK[k].name}: ${LINES[k][lineK[k]++ % LINES[k].length]}`, 6500); }

  // amenities: every free chair, your own seat while you sit, the drivers
  for (const s of seats) {
    if (s.guest) continue;
    amenities.push({
      get x() { return seated ? (seated === s ? s.x : 1e9) : s.x; }, z: s.z, y: s.y ?? FY, r: seated === s ? 1.2 : 0.8,
      get label() {
        if (seated === s) return `🍽️ Press E — the table menu${meal && meal.seat === s && meal.phase !== 'done' ? ' (' + mealWords().replace(/\.$/, '') + ')' : ''}`;
        if (s.who === 'LEC' || s.who === 'HAM') { const st = driverState()[s.who]; return st && st.where === 'table' ? `🏎️ ${LOOK[s.who].name} is sitting here` : `🪑 ${LOOK[s.who].name}'s place (dinner at about ${fmtH(T.seated)})`; }
        if (s.who === 'YOU') { const st = driverState().LEC; return st && st.where === 'table' ? '🪑 Press E — sit next to Charles Leclerc!' : '🪑 Press E — sit in the chair next to Charles Leclerc\'s place'; }
        return '🪑 Press E — sit down';
      },
      use: () => { if (seated === s) openPanel(); else sitDown(s); },
    });
  }
  for (const k of ['LEC', 'HAM']) {
    amenities.push({
      get x() { const d = DRV[k]; return d.g.visible && d.where !== 'table' ? d.g.position.x : 1e9; }, get z() { return DRV[k].g.position.z; }, get y() { return DRV[k].g.position.y; }, r: 1.8,
      get label() { return `💬 Press E — say hi to ${LOOK[k].name}`; }, use: () => talk(k),
    });
  }

  // ================================================================ the phone: the App Store and the Ferrari app
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  registerPhoneApp({
    id: 'appstore', name: 'App Store', icon: '📲', bg: 'linear-gradient(160deg,#1a8cff,#0a4fd1)', title: '📲 App Store',
    paint(content, repaint) {
      const have = appInstalled();
      content.innerHTML = `<div style="padding:14px 16px;">
        <div style="font:800 22px sans-serif;">Apps</div>
        <div style="display:flex;align-items:center;gap:12px;margin:14px 0;padding:12px;border-radius:14px;background:#2c2c2e;">
          <span style="width:56px;height:56px;border-radius:13px;background:linear-gradient(160deg,#dc0000,#8a0a12);display:flex;align-items:center;justify-content:center;font-size:30px;">🏎️</span>
          <div style="flex:1;"><b>Ferrari</b><br><span style="color:#c7c7cc;font-size:13px;">Reserve a table at the Ferrari Lounge, Austin</span></div>
          <button type="button" data-get style="padding:8px 16px;border-radius:16px;border:none;background:${have ? '#3a3a3c' : '#0a84ff'};color:#fff;font:700 14px sans-serif;cursor:pointer;">${have ? 'OPEN' : 'GET'}</button>
        </div>
        <p style="color:#8e8e93;font-size:12px;">Free. The Ferrari Lounge is reservations only: book in the app.</p></div>`;
      content.querySelector('[data-get]').addEventListener('click', () => { if (!appInstalled()) { installApp(); repaint(); } else if (env.openApp) env.openApp('ferrari'); });
    },
  });
  let ferrariAppOn = false;
  // the app's shop: order for delivery to the Four Seasons Mail Room or a mansion (the Orders app's address, homedelivery.js)
  let appTab = 'lounge';
  const off = () => { const d = env.discount ? +env.discount() : 0; return d > 0 && d < 1 ? d : 0; };
  const priceOf = (item) => Math.round(item.price * (1 - off()));
  function shopPage() {
    const d = off(), list = FERRARI_APP_ITEMS(), own = (id) => !!(env.owns && env.owns(id));
    const row = (x) => `<div style="display:flex;align-items:center;gap:10px;padding:10px;margin-top:8px;border-radius:14px;background:#1c1c1e;">
        <div style="font-size:26px;width:34px;text-align:center;">${x.emoji}</div>
        <div style="flex:1;min-width:0;"><div style="font:700 14px sans-serif;">${esc(x.name)}</div><div style="color:#8e8e93;font-size:12px;">${esc(String(x.sub || '').replace(/^Ferrari (app only|Lounge · Ferrari app) · /, ''))}</div></div>
        <button type="button" data-buy="${x.id}" style="flex:none;padding:8px 10px;border-radius:10px;border:none;background:#dc0000;color:#fff;font:800 13px sans-serif;cursor:pointer;">${d ? `<s style="opacity:.6;">${x.price}</s> ` : ''}${priceOf(x)} 🪙</button></div>${own(x.id) ? '' : ''}`;
    const only = list.filter((x) => x.store === 'ferrari_online'), rest = list.filter((x) => x.store !== 'ferrari_online');
    return `<div style="padding:12px 16px 16px;">
      ${env.homes ? `<div style="margin:0 -12px 8px;">${env.homes.pickerHTML()}</div>` : ''}<div style="padding:12px;border-radius:14px;background:#1c1c1e;color:#c7c7cc;font-size:13px;">📦 ${env.homes && !env.homes.home(env.homes.address()).mailRoom ? `Delivered to <b style="color:#fff;">${esc(env.homes.home(env.homes.address()).name)}</b> in about 20 minutes. It waits by the front door.` : 'Delivered to the <b style="color:#fff;">Four Seasons Mail Room</b> in about 20 minutes. Pick it up at the counter in the lobby.'}${d ? `<br><b style="color:#30d158;">${Math.round(d * 100)}% off with your Ferrari card.</b>` : ''} Lounge exclusives are only sold in the lounge.</div>
      <div style="margin-top:14px;font:800 15px sans-serif;color:#ffd200;">ONLY IN THE APP</div>${only.map(row).join('')}
      <div style="margin-top:14px;font:800 15px sans-serif;color:#ffd200;">FROM THE BOUTIQUE</div>${rest.map(row).join('')}</div>`;
  }
  function shipOrder(id) {
    const x = FERRARI_APP_ITEMS().find((i) => i.id === id); if (!x) return false;
    if (!env.order) { say('📦 The Four Seasons cannot take deliveries right now.', 3000); return false; }
    return env.order(id, { merchant: 'Ferrari Store (app)', price: priceOf(x) });
  }
  function registerFerrariApp() {
    if (ferrariAppOn) return; ferrariAppOn = true;
    registerPhoneApp({
      id: 'ferrari', name: 'Ferrari', icon: '🏎️', bg: 'linear-gradient(160deg,#dc0000,#8a0a12)', title: '🏎️ Ferrari', live: true,
      paint(content, repaint) {
        const ok = reservationValid(), why = allLoungeAccess(owns), wk = weekendNow();
        content.style.background = '#111';
        const tabs = `<div style="display:flex;gap:8px;padding:12px 16px 0;">${[['lounge', '🏎️ Lounge'], ['shop', '🛍️ Shop']].map(([k, l]) => `<button type="button" data-tab="${k}" style="flex:1;padding:10px;border-radius:12px;border:none;font:800 14px sans-serif;cursor:pointer;background:${appTab === k ? '#dc0000' : '#2c2c2e'};color:#fff;">${l}</button>`).join('')}</div>`;
        const wire = () => content.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { appTab = b.dataset.tab; repaint(); }));
        if (appTab === 'shop') { content.innerHTML = tabs + shopPage(); wire(); content.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { shipOrder(b.dataset.buy); setTimeout(repaint, 60); })); if (env.homes) env.homes.bindPicker(content, repaint); return; }
        content.innerHTML = tabs + `<div style="padding:14px 16px;">
          <div style="background:#b8121c;border-radius:14px;padding:14px;"><div style="font:italic 900 22px 'Segoe UI',sans-serif;">FERRARI LOUNGE</div><div style="color:#ffd200;font:700 13px sans-serif;">AUSTIN · across from Republic Square</div></div>
          <div style="margin:12px 0;padding:12px;border-radius:14px;background:#1c1c1e;border:2px solid ${ok || why ? '#30d158' : '#3a3a3c'};">
            ${why ? `<b>✅ You may go straight in</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(accessWords(why))} opens every lounge.</span>` : ok ? `<b>✅ Reservation confirmed</b><br><span style="color:#c7c7cc;font-size:13px;">${wk != null ? `Race Weekend ${resvWeekend()}, Friday to Sunday.` : 'This race weekend.'} Show this at the door.</span>` : `<b>Reserve a table</b><br><span style="color:#c7c7cc;font-size:13px;">${RESERVATION_PRICE.toLocaleString()} coins · good Friday to Sunday of ${wk != null ? 'Race Weekend ' + wk : 'this race weekend'}.</span>
              <button type="button" data-resv style="display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;border:none;background:#dc0000;color:#fff;font:800 15px sans-serif;cursor:pointer;">Reserve · ${RESERVATION_PRICE.toLocaleString()} coins</button>`}
          </div>
          <div style="padding:12px;border-radius:14px;background:#1c1c1e;"><b>🏁 Tonight</b><br><span style="color:#c7c7cc;font-size:13px;">${esc(tonightWords())}</span></div>
          <div style="margin-top:12px;padding:12px;border-radius:14px;background:#1c1c1e;"><b>🍝 The three-course menu · ${MEAL_PRICE} coins</b>
            ${COURSES.map((c) => `<div style="color:#ffd200;font:700 12px sans-serif;margin-top:8px;">${c.toUpperCase()}</div>` + MENU[c].map((d) => `<div style="font-size:13px;color:#e5e5ea;">${esc(d.name)} <span style="color:#8e8e93;">· ${esc(d.desc)}</span></div>`).join('')).join('')}</div>
          <button type="button" data-go style="display:block;width:100%;margin-top:12px;padding:12px;border-radius:12px;border:none;background:#2c2c2e;color:#fff;font:700 15px sans-serif;cursor:pointer;">Go to the Ferrari Lounge</button>
          <button type="button" data-scu style="display:block;width:100%;margin-top:8px;padding:12px;border-radius:12px;border:none;background:linear-gradient(90deg,#009246,#f4f5f0 50%,#ce2b37);color:#17181b;font:800 15px sans-serif;cursor:pointer;">🎵 Play "Scuderia", the lounge's music</button>
        </div>`;
        const r = content.querySelector('[data-resv]'); if (r) r.addEventListener('click', () => { reserve(); setTimeout(repaint, 50); });
        content.querySelector('[data-go]').addEventListener('click', () => { if (env.goTo) env.goTo(PLACE.name); });
        wire();
        content.querySelector('[data-scu]').addEventListener('click', () => { const mu = window.__tcnm_music; if (mu) { mu.play('scuderia'); say('🎵 Playing "Scuderia" by Orchestra Rossa. Find it any time in 🎵 Music.', 4000); } });
      },
    });
  }
  if (appInstalled()) registerFerrariApp();
  const PLACE = { name: 'Ferrari Lounge, Austin', x: KERB.x - 1, z: DOOR.zc - 4, kind: 'stop' };

  // ================================================================ every frame
  let lastNear = false, tick = 0;
  function update(dt, px, py, pz) {
    const near = Math.hypot(px - 1788, pz - 638) < NEAR_R;
    const insideNow = px > BLD.x0 - 3 && px < BLD.x1 + 3 && pz > BLD.z0 - 3 && pz < BLD.z1 + 3;
    inside.visible = near;
    if (near && env.showCar && env.showCar.userData.spin !== false) env.showCar.rotation.y += dt * 0.2;
    // shop amenities are only offered close by
    lastNear = near;
    updateMeal(dt);
    updateLife(dt, px, py, pz, near);
    if (seated && env.hold) { const sp = seatPos(seated); env.hold(sp.x, sp.y, sp.z, sp.face); }
    // the drivers: placed from the clock (every frame near the route, a few times a second otherwise)
    if (!near && (tick = (tick + 1) % 6)) return;
    const h = hourNow(), t = tonight();
    const camNear = (x, z) => Math.hypot(x - px, z - pz) < 1600;
    for (const k of ['LEC', 'HAM']) {
      const d = DRV[k], st = t[k] ? state(k, h) : null;
      d.where = st ? st.where : null;
      if (!st || !camNear(st.car ? st.car.x : 1790, st.car ? st.car.z : 640)) { d.g.visible = false; d.car.visible = false; d.plate.visible = false; continue; }
      if (st.car) { d.car.visible = true; d.car.position.set(st.car.x, (env.roadY && env.roadY(st.car.x, st.car.z)) ?? (env.heightAt ? env.heightAt(st.car.x, st.car.z) : G), st.car.z); d.car.rotation.y = st.car.yaw; d.car.position.y += 0.02; }
      else d.car.visible = false;
      if (st.me) {
        d.g.visible = true; d.g.position.set(st.me.x, st.me.y, st.me.z); d.g.rotation.y = st.me.yaw;
        if (st.me.sit) { seatPose(d.rig, 0.47, 0.65); d.rig.armR.rotation.x = -0.9 - 0.35 * Math.max(0, Math.sin(performance.now() / 700 + (k === 'HAM' ? 1.7 : 0))); }
        else { standPose(d.rig); animateHuman(d.rig, { speed: 1.35 }, dt); }
      } else d.g.visible = false;
      // their dinner on the table while they sit
      if (st.where === 'table' !== d.plate.visible) {
        d.plate.visible = st.where === 'table';
        if (d.plate.visible && !d.plate.children.length) { const s = driverSeat[k]; const m = new THREE.Mesh(mergeParts(dishParts(k === 'LEC' ? 'spaghetti' : 'risotto')), FOOD_MAT); m.position.set(s.x, s.y + 0.785, DT.z - 0.32); d.plate.add(m); }
      }
    }
    void insideNow; void lastNear;
  }

  // ================================================================ Ferrari life: replays, simulators, pit stops, music
  let lifeT = 0, drawT = 0, simRun = null, ourMusic = false, wasIn = false, simCount = 0;
  const RCARS = [[RED, '16'], [RED, '44'], [0xff8000, ''], [0x1e41ff, ''], [0x00a19c, ''], [0xf4f4f2, ''], [0x2b2d31, ''], [0x37bedd, '']];
  const trackPt = (a) => [Math.cos(a) + 0.32 * Math.cos(2 * a), 0.56 * Math.sin(a) + 0.14 * Math.sin(3 * a)];
  function drawReplay(t) {
    const { g, tx } = replay, W = 512, H = 288;
    // a race on track at COTA: the dining room screens show it live (racescreen.js) instead of the replay
    if (env.raceScreen && env.raceScreen.live()) { env.raceScreen.paint(g, W, H, { title: 'SCUDERIA FERRARI LOUNGE · LIVE' }); tx.needsUpdate = true; return; }
    g.fillStyle = '#0d0f14'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#b8121c'; g.fillRect(0, 0, W, 34); g.fillStyle = '#ffd200'; g.font = 'bold 20px sans-serif'; g.fillText('SCUDERIA FERRARI · RACE REPLAY', 12, 24);
    const lap = 1 + Math.floor(t / 22) % 56; g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.fillText(`LAP ${lap}/56`, W - 112, 24);
    const cx = 182, cy = 160, sx = 118, sy = 165;
    g.strokeStyle = '#4b4f58'; g.lineWidth = 14; g.beginPath();
    for (let i = 0; i <= 120; i++) { const [x, y] = trackPt(i / 120 * Math.PI * 2); i ? g.lineTo(cx + x * sx, cy + y * sy) : g.moveTo(cx + x * sx, cy + y * sy); }
    g.closePath(); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
    RCARS.forEach(([col, n], i) => {
      const a = t * 0.28 - i * 0.16 - (i > 1 ? 0.25 : 0) + (i === 1 ? 0.05 * Math.sin(t * 0.3) : 0), [x, y] = trackPt(a);
      g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.beginPath(); g.arc(cx + x * sx, cy + y * sy, n ? 8 : 6, 0, 7); g.fill();
      if (n) { g.fillStyle = '#ffd200'; g.font = 'bold 11px sans-serif'; g.fillText(n, cx + x * sx - 7, cy + y * sy - 11); }
    });
    g.fillStyle = '#1b1e26'; g.fillRect(370, 46, 132, 140);
    const rows = [['1', 'LEC', '#dc0000', 'LEADER'], ['2', 'HAM', '#dc0000', '+' + (1.2 + Math.sin(t * 0.3)).toFixed(1)], ['3', '···', '#ff8000', '+6.4'], ['4', '···', '#1e41ff', '+9.8']];
    rows.forEach(([p, nm, c, gap], i) => { const y = 70 + i * 30; g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText(p, 378, y); g.fillStyle = c; g.fillRect(394, y - 13, 4, 16); g.fillStyle = '#fff'; g.fillText(nm, 404, y); g.fillStyle = '#9aa0aa'; g.font = '12px sans-serif'; g.fillText(gap, 448, y); });
    const msg = ['FERRARI 1-2!', 'FASTEST LAP: LEC', 'PIT STOP 2.1 s', 'FORZA FERRARI!'][Math.floor(t / 6) % 4];
    g.fillStyle = '#ffd200'; g.fillRect(370, 200, 132, 30); g.fillStyle = '#17181b'; g.font = 'bold 15px sans-serif'; g.fillText(msg, 376, 221);
    tx.needsUpdate = true;
  }
  function drawSim(t, fast) {
    const { g, tx } = simTex, W = 384, H = 216, bend = Math.sin(t * 0.7) * 60 + Math.sin(t * 1.9) * 20, sp = fast ? 3 : 1;
    const sky = g.createLinearGradient(0, 0, 0, 90); sky.addColorStop(0, '#6fa6e0'); sky.addColorStop(1, '#cfe3f5'); g.fillStyle = sky; g.fillRect(0, 0, W, 90);
    g.fillStyle = '#4f8a3a'; g.fillRect(0, 90, W, H - 90);
    for (let k = 0; k < 14; k++) {                  // the road in strips, nearer is wider; red and white kerbs
      const y0 = 90 + k * k * 0.66, y1 = 90 + (k + 1) * (k + 1) * 0.66, w0 = 12 + k * k * 1.6, w1 = 12 + (k + 1) * (k + 1) * 1.6;
      const c0 = W / 2 + bend * (1 - k / 14) ** 2, c1 = W / 2 + bend * (1 - (k + 1) / 14) ** 2;
      g.fillStyle = '#55585e'; g.beginPath(); g.moveTo(c0 - w0, y0); g.lineTo(c0 + w0, y0); g.lineTo(c1 + w1, y1); g.lineTo(c1 - w1, y1); g.fill();
      g.fillStyle = (Math.floor(k - t * 6 * sp) % 2 + 2) % 2 ? '#dc0000' : '#fff';
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(c0 + s * w0, y0); g.lineTo(c0 + s * w0 * 1.12, y0); g.lineTo(c1 + s * w1 * 1.12, y1); g.lineTo(c1 + s * w1, y1); g.fill(); }
    }
    g.fillStyle = '#17181b'; g.beginPath(); g.ellipse(W / 2, H + 30, 120, 75, 0, Math.PI, 0); g.fill();   // the steering wheel
    g.fillStyle = '#dc0000'; g.fillRect(W / 2 - 40, H - 40, 80, 18); g.fillStyle = '#ffd200'; g.font = 'bold 13px sans-serif';
    g.fillText(simRun ? `LAP ${(simRun.t).toFixed(1)}s` : 'SF-26 · PRACTICE', W / 2 - 38, H - 26);
    tx.needsUpdate = true;
  }
  function drawPit(txt, sub) {
    const { g, tx } = pitTex; g.fillStyle = '#17181b'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#b8121c'; g.fillRect(0, 0, 512, 34);
    g.fillStyle = '#ffd200'; g.font = 'bold 22px sans-serif'; g.fillText('PIT STOP PRACTICE', 12, 25); g.fillStyle = '#fff'; g.font = 'bold 54px sans-serif'; g.fillText(txt, 14, 96);
    g.fillStyle = '#9aa0aa'; g.font = '18px sans-serif'; g.fillText(sub || '', 300, 96); tx.needsUpdate = true;
  }
  function simDrive(sim) {
    if (!access()) return refuse();
    if (seated === sim.seat) return;
    if (seated || simRun) return say('🎮 One lap at a time!', 2500);
    if (sim.guest) sim.guest.g.visible = false;
    seated = sim.seat; simRun = { sim, t: 0 };
    say('🎮 You climb into the Ferrari simulator. Lights out… go! (One flying lap of our own test track.)', 5000);
  }
  function simFinish() {
    const { sim } = simRun; simRun = null; simCount++;
    const r = mulberry32(((weekendNow() ?? 0) * 977 + Math.floor(hourNow() * 60) * 31 + simCount * 7919) >>> 0);
    const lap = 78 + r() * 4.5, key = 'tcnm_ferrari_sim_best';
    let best = null; try { best = parseFloat(localStorage.getItem(key)); } catch (e) { /* none */ }
    const pb = !(best > 0) || lap < best; if (pb) try { localStorage.setItem(key, lap.toFixed(3)); } catch (e) { /* this visit only */ }
    const f = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(3).padStart(6, '0')}`;
    standUp(); if (sim.guest) sim.guest.g.visible = true;
    say(`🏁 Lap time ${f(lap)}!${pb ? ' That is your best ever on the Ferrari simulator! 🎉' : ` Your best is ${f(best)}.`} ${lap < 80 ? '"Fantastico," says the engineer.' : 'Press E to try again.'}`, 7000);
  }
  function updateLife(dt, px, py, pz, near) {
    const inNow = py > FY - 1 && py < TOP && px > BLD.x0 && px < BLD.x1 && pz > BLD.z0 && pz < BLD.z1;
    // the Scuderia music: starts when you walk in (unless you are playing your own), stops when you leave
    const mu = typeof window !== 'undefined' && window.__tcnm_music;
    if (mu && inNow !== wasIn) {
      if (inNow) { const st = mu.state(); if (!st.playing) { mu.play('scuderia'); ourMusic = true; say('🎵 Now playing in the lounge: "Scuderia" by Orchestra Rossa. It is in 🎵 Music on your phone too.', 5000); } }
      else if (ourMusic) { const st = mu.state(); if (st.playing && /scuderia|maranello/.test(st.id)) mu.pause(); ourMusic = false; }
    }
    if (mu && ourMusic && inNow) { const st = mu.state(); if (!st.playing) ourMusic = false; else if (!/scuderia|maranello/.test(st.id)) mu.play('scuderia'); }
    wasIn = inNow;
    if (simRun) { simRun.t += dt; if (simRun.t > 14) simFinish(); }
    if (!near) return;
    lifeT += dt;
    // the pit stop practice: 60 s round; car turns, stops nose to +z, crew run in, change tyres, run back
    const P0 = life.pit, ct = lifeT % 60, car = env.showCar;
    if (car) {
      if (ct < 38 || ct > 55) car.userData.spin = true;
      else { car.userData.spin = false; const tw = Math.PI * 2, r = car.rotation.y, goal = Math.ceil(r / tw) * tw; car.rotation.y = r + Math.min(goal - r, dt * 0.9); }
    }
    const stopT = 2.0 + ((Math.floor(lifeT / 60) * 2654435761) >>> 0) % 70 / 100;          // this round's time, 2.00..2.69 s
    for (const [i, c] of life.crew.entries()) {
      let ax = c.home[0], az = c.home[1], face = c.home[2], speed = 0, crouch = false;
      const go = (u) => { ax = c.home[0] + (c.st[0] - c.home[0]) * u; az = c.home[1] + (c.st[1] - c.home[1]) * u; };
      if (ct >= 41 && ct < 44) { const u = (ct - 41) / 3; go(u); face = Math.atan2(c.st[0] - c.home[0], c.st[1] - c.home[1]); speed = 3; }
      else if (ct >= 44 && ct < 48) { go(1); face = c.st[2]; crouch = i < 4; }
      else if (ct >= 48 && ct < 51.5) { const u = 1 - (ct - 48) / 3.5; go(u); face = Math.atan2(c.home[0] - c.st[0], c.home[1] - c.st[1]); speed = 2.4; }
      const onPlinth = Math.hypot(ax - P0.plx, az - P0.plz) < 3.0;
      c.g.position.set(ax, FY + (onPlinth ? 0.35 : 0), az); c.g.rotation.y = face;
      if (crouch) { for (const l of [c.rig.legL, c.rig.legR]) { l.rotation.x = -0.9; l.userData.knee.rotation.x = 1.6; } c.rig.root.position.y = -0.28; c.rig.armL.rotation.x = c.rig.armR.rotation.x = -1.2; }
      else { standPose(c.rig); animateHuman(c.rig, { speed }, dt); }
      if (c.tyre) {
        const on = ct >= 44.3 && ct < 47.6; c.tyre.visible = on;
        if (on) { const out = Math.sin(Math.min(1, (ct - 44.3) / 3.3) * Math.PI) * 0.55, sd = c.st[0] < P0.plx ? -1 : 1; c.tyre.position.set(P0.plx + sd * (0.81 + 0.15 + out), FY + 0.35 + 0.36, c.st[1]); }
      }
    }
    let txt, sub;
    if (ct < 41) { txt = P0.lastTxt || 'READY'; sub = P0.best ? `best ${P0.best.toFixed(2)} s` : 'every minute'; }
    else if (ct < 44) { txt = 'BOX BOX!'; sub = ''; }
    else if (ct < 44 + stopT) { txt = (ct - 44).toFixed(2) + ' s'; sub = 'go go go'; }
    else { txt = stopT.toFixed(2) + ' s'; sub = 'BRAVI!'; if (P0.lastRound !== Math.floor(lifeT / 60)) { P0.lastRound = Math.floor(lifeT / 60); P0.lastTxt = txt; P0.best = Math.min(P0.best || 99, stopT); if (Math.hypot(px - P0.plx, pz - P0.plz) < 14) say(`🔧 Pit stop practice: all four tyres in ${stopT.toFixed(2)} seconds! Bravi!`, 4000); } }
    if (ct >= 40.5 && ct < 41 && P0.called !== Math.floor(lifeT / 60) && Math.hypot(px - P0.plx, pz - P0.plz) < 14) { P0.called = Math.floor(lifeT / 60); say('🔧 "Box, box!" The pit crew runs out to practise a stop on the SF-26. Watch!', 4000); }
    // the screens, a few times a second, only while you are inside
    drawT -= dt;
    if (inNow && drawT <= 0) { drawT = 0.12; drawReplay(lifeT); drawSim(lifeT, !!simRun); if (txt !== P0.shown || ct >= 44 && ct < 44 + stopT) { drawPit(txt, sub); P0.shown = txt; } }
  }
  function seatPose(rig, sit, scale) { for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.45; l.userData.knee.rotation.x = 1.45; } rig.armL.rotation.x = -0.35; rig.root.position.y = sit - 1.385 * scale; }
  function standPose(rig) { if (rig.root.position.y !== 0) { for (const l of [rig.legL, rig.legR]) { l.rotation.x = 0; l.userData.knee.rotation.x = 0; } rig.armL.rotation.x = rig.armR.rotation.x = 0; rig.root.position.y = 0; } }

  // is a driver out tonight (for the Four Seasons' F1 Lounge)?
  function away(name) { const k = name === 'Charles Leclerc' ? 'LEC' : name === 'Lewis Hamilton' ? 'HAM' : null; if (!k) return false; const h = hourNow(); return !!(tonight()[k] && h >= T.walkOut && h < T.home + 0.05); }

  function near(x, z) {
    if (x < SITE.x0 - 12 || x > SITE.x1 + 4 || z < SITE.z0 - 4 || z > SITE.z1 + 4) return [];
    return [...amenities, ...shop.amenities];
  }
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) { const a = foot[i], b = foot[j]; if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${a[0]} × ${b[0]}`); }
    for (const f of foot) if (f[1] < BLD.x0 - 0.01 || f[3] > BLD.x1 + 0.01 || f[2] < BLD.z0 - 0.01 || f[4] > BLD.z1 + 0.01) bad.push(`${f[0]} outside the walls`);
    return bad;
  }

  return {
    group: root, inside, update, near, guard, env, amenities, seats, driverSeat, foot, checkClear,
    get seated() { return seated ? seatPos(seated) : null; },
    get meal() { return meal ? { ...meal, seat: meal.seat.id } : null; },
    sitDown: (i) => sitDown(seats[i]), life, simDrive: (i) => simDrive(life.sims[i]), get simRun() { return simRun; }, shipOrder, priceOf, appItems: FERRARI_APP_ITEMS, setLifeT: (t) => { lifeT = t; }, standUp, order, openPanel, closePanel, reserve, installApp, access, hostTalk, talk,
    tonight, driverState, state, hourNow, away, legsFor, T, PLACE, places: [PLACE],
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    shop,
  };
}

// a person you meet face to face: the full rig (gfx/human.js)
function rigPerson(parent, look, x, y, z, face, sit = null, scale = 0.64) {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h);
  return { rig, g: h };
}
