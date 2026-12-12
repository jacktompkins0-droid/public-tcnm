// shop.js — the airport stores: what they sell, the shop fronts, the cart and the checkout.
//
// A store is an open-fronted shop along a concourse wall, the kind every airport has: a lit sign over the front,
// one long shelf down the back wall with every product on its own riser and a price tag, and a counter with a
// till at one end. You walk along the shelf, E puts the thing in front of you in your cart, and at the counter E
// opens the checkout: pay with coins, "Phone Pay" (the apple-shaped reader on the counter) or a credit card you
// keep in your backpack. With the promo code on, everything is free. What you buy goes into the backpack.
//
//   STORES                      the stores and their items (data)
//   installShopItems(CATALOG)   adds every item to items.js's ITEM_CATALOG, so it can be held and stored
//   buildStore(def, bay, host)  the shop front in a bay { x0 (front), x1 (back wall), z0, z1 } in the building's frame
//   createShopping(api)         the cart, the checkout panel, rewards points. api: see the bottom of this file
import { isFerrariThing, ferrariPrice } from './ferraricard.js';
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { helmetParts } from './gfx/helmet.js';
import { sign } from './terminal.js';
import { toyJet } from './items.js';
import { buildF1Car, F1_PAINT } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { posterTexture } from './storeplay.js';
import { cotaTeeTex, legoBoxTex } from './gfx/f1art.js';
import { ALL_LOUNGE_PASS_PRICE } from './loungepass.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const FLOOR = 0.3;
const mesh = (parts) => { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; return m; };
const dark = (c, k = 0.6) => (((c >> 16 & 255) * k) << 16) | (((c >> 8 & 255) * k) << 8) | ((c & 255) * k | 0);

// ------------------------------------------------------------------ what a thing looks like in the hand (about real size)
const LOOK = {
  shirt: (c, a = 0xffffff, o = {}) => () => {                   // a folded team shirt: body, sleeves, a chest band, the collar
    const m = mesh([
      { geo: B(0.34, 0.4, 0.05), color: c, y: 0.24 }, { geo: B(0.14, 0.13, 0.05), color: c, x: -0.22, y: 0.37, rz: 0.5 }, { geo: B(0.14, 0.13, 0.05), color: c, x: 0.22, y: 0.37, rz: -0.5 },
      ...(o.print ? [] : [{ geo: B(0.345, 0.07, 0.054), color: a, y: 0.29 }]), { geo: CY(0.05, 0.05, 0.02, 14), color: dark(c), y: 0.445, rx: HALF, z: 0.02 },
    ]);
    if (!o.print) return m;                                      // a shirt with its own print (shopmore.js): the print on its chest
    const g = new THREE.Group(); g.add(m, picMesh(o.print(), 0.3, 0.1875, 0, 0.25, 0.027)); return g;
  },
  cap: (c, a = 0xffffff) => () => mesh([
    { geo: new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, HALF), color: c, y: 0.14 }, { geo: B(0.17, 0.014, 0.13), color: c, y: 0.145, z: 0.14 },
    { geo: CY(0.012, 0.012, 0.01, 8), color: a, y: 0.252 }, { geo: B(0.09, 0.05, 0.004), color: a, y: 0.19, z: 0.108, rx: -0.3 },
  ]),
  car: (c, a = 0x17181b) => () => mesh([                         // a little road or RC car
    { geo: B(0.14, 0.05, 0.34), color: c, y: 0.075 }, { geo: B(0.12, 0.05, 0.16), color: a, y: 0.12, z: -0.02 },
    ...[-1, 1].flatMap((s) => [-0.11, 0.11].map((z) => ({ geo: CY(0.035, 0.035, 0.03, 14), color: 0x17181b, x: s * 0.075, y: 0.04, z, rz: HALF }))),
    { geo: B(0.012, 0.16, 0.012), color: 0x8a8f96, x: 0.05, y: 0.2, z: -0.13 },
  ]),
  loco: (c, a = 0x17181b) => () => mesh([                        // a model engine on a length of track
    { geo: B(0.1, 0.012, 0.5), color: 0x6e5236, y: 0.006 }, { geo: B(0.012, 0.012, 0.5), color: 0x9aa1aa, x: -0.03, y: 0.018 }, { geo: B(0.012, 0.012, 0.5), color: 0x9aa1aa, x: 0.03, y: 0.018 },
    { geo: B(0.075, 0.03, 0.42), color: a, y: 0.05 }, { geo: B(0.07, 0.07, 0.3), color: c, y: 0.1, z: -0.04 }, { geo: B(0.078, 0.095, 0.1), color: c, y: 0.112, z: 0.15 },
    { geo: B(0.079, 0.03, 0.06), color: 0x10161c, y: 0.135, z: 0.17 }, { geo: B(0.072, 0.012, 0.3), color: dark(c, 0.75), y: 0.141, z: -0.04 },
    ...[-0.15, -0.09, 0.09, 0.15].flatMap((z) => [-1, 1].map((s) => ({ geo: CY(0.018, 0.018, 0.012, 12), color: 0x17181b, x: s * 0.034, y: 0.036, z, rz: HALF }))),
  ]),
  poster: (c, a = 0xffffff) => () => mesh([                      // a rolled poster in a band
    { geo: CY(0.03, 0.03, 0.62, 14), color: 0xf2efe6, y: 0.32 }, { geo: CY(0.032, 0.032, 0.09, 14), color: c, y: 0.32 }, { geo: CY(0.031, 0.031, 0.02, 14), color: a, y: 0.5 },
  ]),
  book: (c, a = 0xf2efe6) => () => mesh([
    { geo: B(0.17, 0.24, 0.035), color: c, y: 0.13 }, { geo: B(0.16, 0.23, 0.028), color: 0xf7f3e6, x: 0.006, y: 0.13 }, { geo: B(0.12, 0.05, 0.037), color: a, y: 0.18 },
  ]),
  can: (c, a = 0xdfe2e6) => () => mesh([{ geo: CY(0.033, 0.033, 0.12, 16), color: c, y: 0.07 }, { geo: CY(0.031, 0.033, 0.012, 16), color: a, y: 0.136 }, { geo: CY(0.034, 0.034, 0.03, 16), color: a, y: 0.07 }]),
  bottle: (c, a = 0xffffff) => () => mesh([{ geo: CY(0.034, 0.034, 0.15, 16), color: c, y: 0.085 }, { geo: CY(0.014, 0.034, 0.05, 16), color: c, y: 0.185 }, { geo: CY(0.016, 0.016, 0.02, 12), color: a, y: 0.22 }, { geo: CY(0.0345, 0.0345, 0.05, 16), color: a, y: 0.09 }]),
  bag: (c, a = 0xf2c12e) => () => mesh([{ geo: B(0.15, 0.2, 0.05), color: c, y: 0.11 }, { geo: B(0.15, 0.02, 0.012), color: dark(c), y: 0.215 }, { geo: B(0.1, 0.07, 0.052), color: a, y: 0.12 }]),
  box: (c, a = 0xffffff) => () => mesh([{ geo: B(0.24, 0.17, 0.1), color: c, y: 0.095 }, { geo: B(0.2, 0.09, 0.102), color: a, y: 0.1 }, { geo: B(0.242, 0.03, 0.102), color: dark(c), y: 0.17 }]),
  mug: (c, a = 0xffffff) => () => mesh([{ geo: CY(0.045, 0.04, 0.1, 18), color: c, y: 0.06 }, { geo: new THREE.TorusGeometry(0.03, 0.008, 8, 14), color: c, x: 0.055, y: 0.06 }, { geo: CY(0.046, 0.046, 0.03, 18), color: a, y: 0.06 }]),
  plush: (c, a = 0x17181b) => () => mesh([{ geo: new THREE.SphereGeometry(0.09, 14, 10), color: c, y: 0.1, sy: 0.9 }, { geo: new THREE.SphereGeometry(0.065, 14, 10), color: c, y: 0.21 }, ...[-1, 1].map((s) => ({ geo: new THREE.SphereGeometry(0.025, 8, 6), color: c, x: s * 0.05, y: 0.265 })), ...[-1, 1].map((s) => ({ geo: new THREE.SphereGeometry(0.008, 6, 5), color: a, x: s * 0.024, y: 0.22, z: 0.058 }))]),
  // a replica race helmet on a little round stand: one smooth shell (gfx/helmet.js), the team's second colour as a stripe
  // over the top and a brow above the visor
  helmet: (c, a = 0xffffff) => () => mesh([...helmetParts({ r: 0.125, y: 0.112, color: c, stripes: [a], stripeW: 0.2, brow: a, detail: 'lo' }),
    { geo: CY(0.075, 0.085, 0.024, 20), color: 0x17181b, y: 0.012 }]),
  card: (c, a = 0xf2c12e) => () => mesh([{ geo: B(0.18, 0.115, 0.006), color: c, y: 0.07 }, { geo: B(0.18, 0.022, 0.007), color: a, y: 0.095 }, { geo: B(0.03, 0.024, 0.008), color: 0xd9b13b, x: -0.055, y: 0.062 }, { geo: B(0.07, 0.01, 0.008), color: 0xffffff, x: 0.03, y: 0.04 }]),
  toy: (c, a = 0xf2c12e) => () => mesh([{ geo: B(0.1, 0.1, 0.1), color: c, y: 0.06 }, { geo: B(0.1, 0.1, 0.1), color: a, x: 0.07, y: 0.16, ry: 0.5 }, { geo: new THREE.SphereGeometry(0.05, 12, 8), color: dark(c, 1.3) & 0xffffff, x: -0.06, y: 0.16 }]),
  f1cap: (c, a = 0xffffff) => () => mesh([                       // a cap with F1 on the front in raised letters
    { geo: new THREE.SphereGeometry(0.11, 16, 10, 0, Math.PI * 2, 0, HALF), color: c, y: 0.14 }, { geo: B(0.17, 0.014, 0.13), color: c, y: 0.145, z: 0.14 }, { geo: CY(0.012, 0.012, 0.01, 8), color: a, y: 0.252 },
    { geo: B(0.014, 0.06, 0.012), color: a, x: -0.04, y: 0.192, z: 0.104, rx: -0.42 }, { geo: B(0.036, 0.013, 0.012), color: a, x: -0.027, y: 0.215, z: 0.094, rx: -0.42 }, { geo: B(0.026, 0.012, 0.012), color: a, x: -0.031, y: 0.194, z: 0.103, rx: -0.42 },
    { geo: B(0.014, 0.06, 0.012), color: a, x: 0.03, y: 0.192, z: 0.104, rx: -0.42 }, { geo: B(0.016, 0.012, 0.012), color: a, x: 0.019, y: 0.211, z: 0.096, rx: -0.42 }, { geo: B(0.03, 0.006, 0.132), color: a, y: 0.153, z: 0.14 },
  ]),
  bucket: (c, a = 0xffffff) => () => mesh([{ geo: CY(0.085, 0.1, 0.09, 18), color: c, y: 0.115 }, { geo: CY(0.1, 0.16, 0.05, 18), color: c, y: 0.045 }, { geo: CY(0.101, 0.103, 0.022, 18), color: a, y: 0.085 }]),
  cowboy: (c, a = 0x17181b) => () => mesh([{ geo: CY(0.2, 0.2, 0.012, 22), color: c, y: 0.03, sx: 1.25 }, { geo: CY(0.075, 0.1, 0.12, 18), color: c, y: 0.095 }, { geo: CY(0.102, 0.102, 0.022, 18), color: a, y: 0.05 },
    { geo: B(0.05, 0.02, 0.012), color: 0xd9b13b, y: 0.05, z: 0.1 }]),
  flag: (c, a = 0xffffff) => () => mesh([{ geo: CY(0.008, 0.008, 0.6, 8), color: 0xdfe2e6, y: 0.3 }, { geo: B(0.3, 0.19, 0.008), color: c, x: 0.155, y: 0.49 }, { geo: B(0.3, 0.05, 0.01), color: a, x: 0.155, y: 0.49 }, { geo: CY(0.05, 0.06, 0.02, 12), color: 0x2b2f36, y: 0.01 }]),
  trophy: (c = 0xd9b13b, a = 0x17181b) => () => mesh([{ geo: B(0.11, 0.05, 0.11), color: a, y: 0.025 }, { geo: CY(0.012, 0.03, 0.08, 12), color: c, y: 0.09 }, { geo: CY(0.07, 0.025, 0.11, 16), color: c, y: 0.185 },
    ...[-1, 1].map((sd) => ({ geo: new THREE.TorusGeometry(0.035, 0.007, 8, 12), color: c, x: sd * 0.07, y: 0.19 }))]),
  tyre: (c = 0xe8322b) => () => mesh([{ geo: CY(0.12, 0.12, 0.11, 22), color: 0x17181b, y: 0.12, rz: HALF }, { geo: CY(0.07, 0.07, 0.112, 18), color: 0x8a8f96, y: 0.12, rz: HALF }, { geo: CY(0.1, 0.1, 0.114, 22), color: c, y: 0.12, rz: HALF },
    { geo: CY(0.092, 0.092, 0.116, 22), color: 0x17181b, y: 0.12, rz: HALF }]),
  photo: (c, a = 0xffffff) => () => mesh([{ geo: B(0.17, 0.23, 0.012), color: 0x2b2f36, y: 0.125, rx: -0.2 }, { geo: B(0.15, 0.15, 0.014), color: c, y: 0.145, rx: -0.2 }, { geo: B(0.15, 0.045, 0.014), color: a, y: 0.045, z: 0.02, rx: -0.2 },
    { geo: B(0.09, 0.008, 0.016), color: 0x17181b, y: 0.045, z: 0.021, rx: -0.2, rz: 0.12 }]),
  plane: (c, a) => toyJet(c, a ?? 0x1f4d7a),
  f1: (c, a, o = {}) => () => {                                  // the real grand prix car model at 1:14
    const car = buildF1Car({ base: c, accent: a ?? 0xffffff, style: o.style ?? 0, number: o.number ?? 1, helmet: o.helmet ?? 0xffd400, model: o.model, era: o.era || null, wheels: 'fixed' });   // era: 'f2' | 'f3' for the junior cars (amazon.js)   // model: a classic in the shape of its own time
    const k = o.size ?? 1;                                       // 1 = the 1:14 model; a die-cast is smaller, on a wooden base
    const g = new THREE.Group(); car.scale.setScalar(0.072 * k); car.position.y = 0.03 * k + (k < 1 ? 0.012 : 0); g.add(car);
    g.add(mesh([{ geo: B(0.2 * k, k < 1 ? 0.03 : 0.02, 0.46 * k), color: k < 1 ? 0x6e4a2f : 0x1d2024, y: k < 1 ? 0.015 : 0.01 }]));
    return g;
  },
};

// the TX Speedway fan zone and paddock shops (cotafans.js): a tee with a picture on its chest, a Brick Blocks box with its box art,
// a driver's helmet in his own design, ice cream
const picMat = new Map();
const picMesh = (tex, w, h, x, y, z) => { if (!picMat.has(tex)) picMat.set(tex, new THREE.MeshLambertMaterial({ map: tex })); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picMat.get(tex)); m.position.set(x, y, z); return m; };
Object.assign(LOOK, {
  tee: (c, a, o = {}) => () => {                                 // a folded tee with its print on the front
    const g = new THREE.Group(); g.add(LOOK.shirt(c, c)());
    if (o.print) g.add(picMesh(o.print(), 0.3, 0.1875, 0, 0.25, 0.027));
    return g;
  },
  legoset: (c, a, o = {}) => () => {                             // a Brick Blocks box standing up, its art on the front
    const w = o.w ?? 0.26, h = o.h ?? 0.16, d = o.d ?? 0.06;
    const g = new THREE.Group(); g.add(mesh([{ geo: B(w, h, d), color: 0x10203a, y: h / 2 }, { geo: B(w + 0.002, 0.03, d + 0.002), color: 0xd01012, y: h - 0.015 }]));
    if (o.art) g.add(picMesh(o.art(), w * 0.98, w * 0.98 * 0.625 > h ? h * 0.98 : w * 0.98 * 0.625, 0, h / 2, d / 2 + 0.002));
    return g;
  },
  // a driver's helmet: shell, his stripes over the top, the visor, the chin; o: { k (size), stripes: [colours], band }
  drhelmet: (c, a, o = {}) => () => {
    const r = 0.125 * (o.k ?? 1);                                                                       // (gfx/helmet.js: the shared smooth shell)
    const parts = helmetParts({ r, y: r * 0.72 + 0.012, color: c, stripes: o.stripes || [a], stripeW: 0.1, band: o.band ?? null, brow: o.band ?? a, detail: o.k > 1.2 ? 'mid' : 'lo' });
    parts.push({ geo: CY(r * 1.1, r * 1.1, 0.012, 24), color: 0x17181b, y: 0.006 });                  // display stand
    return mesh(parts);
  },
  cone: (c, a = 0xf4e1c1) => () => mesh([{ geo: CY(0.035, 0.004, 0.12, 16), color: 0xc98d4a, y: 0.06 }, { geo: new THREE.SphereGeometry(0.036, 16, 12), color: c, y: 0.13 }, { geo: new THREE.SphereGeometry(0.03, 14, 10), color: a, y: 0.18 }]),
  cup: (c, a = 0xffffff) => () => mesh([{ geo: CY(0.045, 0.035, 0.06, 18), color: a, y: 0.03 }, { geo: new THREE.SphereGeometry(0.04, 16, 10, 0, Math.PI * 2, 0, HALF), color: c, y: 0.058 }, { geo: B(0.012, 0.07, 0.004), color: 0xff6fb5, x: 0.02, y: 0.09, rz: -0.3 }]),
});
// another file's own kind of product (dsshops.js: the Durango & Silverton's model trains): add its look here
export function addLook(name, make) { LOOK[name] = make; }
// ------------------------------------------------------------------ the stores
const F1 = [                                                       // the teams: real ones (the owner's choice) and the game's own
  ['Rosso Racing', 0xdc0000, 0xfff200], ['Papaya Racing', 0xff8000, 0x17181b], ['Silver Arrow', 0xc8ccd0, 0x00a19b], ['Blue Bull Racing', 0x1e2a5a, 0xdb0a40], ['Blue Team', 0x005aff, 0xffffff],
  ['British Green', 0x00594f, 0xcedc00], ['Blue Pink Racing', 0x0090ff, 0xff87bc], ['American Racing', 0xf2f2f2, 0xe6002b], ['T Racing', 0xc4c9cf, 0xd4141e], ['racing team Austin', 0xb8121c, 0xf2f2f2],
  ['Junior Bull', 0xf4f4f4, 0x1634cb], ['German Luxury', 0xb9bfc7, 0xf50537], ['Luxury American', 0x17181b, 0xf2f2f2],
];
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
// ------------------------------------------------------------------ the three things every airport sells its own selection of
// One list of each; a store picks from it by key, so the same car bought in Austin or in Aspen is the same thing in
// the backpack. Different airports stock different ones (the owner, 30 Nov 2026).
//
// GRAND PRIX CARS. This season's: every car on the grid at the circuit, by its real name, in its team's colours, with
// its driver's number (cotarace.js TEAMS, so the shop and the track always agree). And the classics, mostly Rosso Racing,
// with Ayrton Senna's cars: [key, car, driver, number, year, base, accent, paint layout, helmet, price].
const RED = 0xdc0000, WHT = 0xf4f4f4, BLK = 0x17181b;
const f1item = (key, name, c, a, o, price, sub) => [key, { ...it(name, '🏎️', price, 'f1', c, a, { o }), id: 'shop_f1_' + key, sub }];
const CLASSICS = [
  ['f2004', 'Rosso Racing F2004', 'Michael Champion Driver', 1, 2004, RED, WHT, 0, 0xd40000, 150], ['f2002', 'Rosso Racing F2002', 'Michael Champion Driver', 1, 2002, RED, WHT, 0, 0xd40000, 130],
  ['f1_2000', 'Rosso Racing F1-2000', 'Michael Champion Driver', 3, 2000, RED, WHT, 0, 0xd40000, 120], ['sf23', 'Rosso Racing SF-23', 'Charles Driver One', 16, 2023, RED, BLK, 1, 0xdc0000, 90],
  ['sf25', 'Rosso Racing SF-25', 'Lewis Driver Two', 44, 2025, RED, WHT, 0, 0xf2e94e, 90], ['sf90', 'Rosso Racing SF90', 'Sebastian Vettel', 5, 2019, 0xe0261a, BLK, 1, 0xf4f4f4, 90],
  ['sf70h', 'Rosso Racing SF70H', 'Sebastian Vettel', 5, 2017, RED, WHT, 2, 0xf4f4f4, 90], ['f2007', 'Rosso Racing F2007', 'Kimi Raikkonen', 6, 2007, RED, WHT, 0, 0xf4f4f4, 110],
  ['f138', 'Rosso Racing F138', 'Fernando Alonso', 3, 2013, RED, BLK, 1, 0x0090ff, 90], ['412t2', 'Rosso Racing 412 T2', 'Jean Alesi', 27, 1995, RED, BLK, 2, 0xf4f4f4, 110],
  ['641', 'Rosso Racing 641', 'Alain Prost', 1, 1990, RED, BLK, 2, 0xf4f4f4, 120], ['126c2', 'Rosso Racing 126C2', 'Gilles Villeneuve', 27, 1982, RED, BLK, 2, 0xd4141e, 130],
  ['312t', 'Rosso Racing 312T', 'Niki Lauda', 12, 1975, RED, WHT, 0, 0xd4141e, 140], ['156', 'Rosso Racing 156 "Sharknose"', 'Phil Hill', 2, 1961, 0xc8102e, 0xc8102e, 2, 0xf4f4f4, 140],
  ['mp4_4', 'Papaya Racing MP4/4', 'Ayrton Senna', 12, 1988, WHT, 0xe8351e, 0, 0xf5d000, 150], ['mp4_5b', 'Papaya Racing MP4/5B', 'Ayrton Senna', 27, 1990, WHT, 0xe8351e, 0, 0xf5d000, 120],
  ['mp4_6', 'Papaya Racing MP4/6', 'Ayrton Senna', 1, 1991, WHT, 0xe8351e, 0, 0xf5d000, 130], ['97t', 'Lotus 97T', 'Ayrton Senna', 12, 1985, BLK, 0xd9b13b, 2, 0xf5d000, 120],
  ['99t', 'Lotus 99T', 'Ayrton Senna', 12, 1987, 0xf2c12e, 0x1c3d82, 2, 0xf5d000, 110], ['tg184', 'Toleman TG184', 'Ayrton Senna', 19, 1984, WHT, 0x1c3d82, 1, 0xf5d000, 100],
  ['fw16', 'Blue Team FW16', 'Ayrton Senna', 2, 1994, 0x1c2f6b, WHT, 1, 0xf5d000, 110], ['mp4_4p', 'Papaya Racing MP4/4', 'Alain Prost', 11, 1988, WHT, 0xe8351e, 0, 0xf4f4f4, 120],
  ['fw14b', 'Blue Team FW14B', 'Nigel Mansell', 5, 1992, 0x1c2f6b, 0xf2c12e, 1, 0xf4f4f4, 110], ['bgp001', 'Brawn BGP 001', 'Jenson Button', 22, 2009, WHT, 0xd7f000, 2, 0xf4f4f4, 100],
  ['rb19', 'Blue Bull Racing RB19', 'Max Verstappen', 1, 2023, 0x1e2a5a, 0xdb0a40, 2, 0x1e2a5a, 90], ['rb9', 'Blue Bull Racing RB9', 'Sebastian Vettel', 1, 2013, 0x1e2a5a, 0x7a3fb0, 2, 0xf4f4f4, 90],
  ['w11', 'Silver Arrow W11', 'Lewis Driver Two', 44, 2020, BLK, 0x00a19b, 1, 0x7a3fb0, 100], ['w05', 'Silver Arrow W05', 'Lewis Driver Two', 44, 2014, 0xc8ccd0, 0x00a19b, 1, 0xf2e94e, 90],
  ['mp4_23', 'Papaya Racing MP4-23', 'Lewis Driver Two', 22, 2008, 0xc8ccd0, 0xe8351e, 0, 0xf2e94e, 100], ['mcl38', 'Papaya Racing MCL38', 'Lando Norris', 4, 2024, 0xff8000, BLK, 1, 0xd9e021, 80],
  ['r25', 'Renault R25', 'Fernando Alonso', 5, 2005, 0x1f78d1, 0xf2c12e, 0, 0x0090ff, 100], ['b195', 'Benetton B195', 'Michael Champion Driver', 1, 1995, 0x1f5fd6, 0x7fd0f0, 1, 0xd40000, 110],
  ['j191', 'Jordan 191', 'Michael Champion Driver', 32, 1991, 0x1f9a4a, 0x1f5fd6, 1, 0xf4f4f4, 110],
];
const CARS = Object.fromEntries([
  ...TEAMS.flatMap((t) => t.drivers.map(([name, code, num]) => f1item(code.toLowerCase(), `${t.name} ${t.car} · ${name}`, t.c[0], t.c[1], { style: t.style, number: num, helmet: t.helmet }, 40, `2026 · no. ${num}`))),
  ...CLASSICS.map(([key, car, driver, num, year, c, a, style, helmet, price]) => f1item(key, `${car} · ${driver}`, c, a, { style, number: num, helmet, model: key }, price, `${year} · no. ${num}`)),
]);
const grid = (...teams) => TEAMS.filter((t) => teams.includes(t.name)).flatMap((t) => t.drivers.map((d) => CARS[d[1].toLowerCase()]));
const cars = (...keys) => keys.map((k) => CARS[k]);

// TRAINS: real ones from the roster (buying one unlocks it). [roster id, name, colour, price]
const TRAINS = Object.fromEntries([
  ['chief', 'Santa Fe Super Chief', 0xb3261e, 90], ['bigboy', 'Big Boy', 0x23262a, 120], ['daylight', 'Daylight Special', 0xe2582a, 100], ['eagle', 'Texas Eagle', 0x1c3d82, 80], ['charger', 'National Passenger Charger', 0x2a5bd7, 70],
  ['durango', 'Durango & Silverton', 0xd9a520, 90], ['texasspecial', 'Texas Special', 0xc8102e, 80], ['bullet', 'Lone Star Bullet', 0xf2f2f2, 110], ['jupiter', 'Jupiter', 0xa01c2c, 70], ['goose', 'Galloping Goose', 0xc9ced4, 50],
  ['tesla', 'Volt Motors Car Train', 0xe82127, 180], ['evergreen', 'Green Line Express', 0x2e9e4f, 60], ['carnival', 'Carnival Train', 0xff6fb5, 240], ['longsuper', 'Extra Long Superliner', 0x9aa1aa, 100], ['bluebonnet', 'Bluebonnet Limited', 0x2a5bd7, 80],
  ['gulfbreeze', 'Gulf Breeze', 0x36b3a8, 70], ['sunsetlim', 'Sunset Limited', 0xf97316, 150], ['tcnm', 'TCNM Freight', 0xf2c12e, 60], ['texasnorthern', 'Texas Northern', 0x26262b, 70],
  ['grandprix', 'Grand Prix Express', 0xd42a2a, 90], ['racing team', 'racing team Switcher', 0xb8121c, 150], ['nbbullet', 'NB Bullet', 0x4e545c, 110], ['rdc', 'RDC Railbus', 0xc9cdd4, 50], ['cannonball', 'Cactus Cannonball', 0x37c46a, 70],
  ['liberty', 'Liberty Special', 0xb22234, 150], ['century20', '20th Century Limited', 0x9097a0, 160], ['heb', 'H-E-B Grocery Express', 0xd6261e, 70], ['sar33', 'South African Class 33-400', 0x8e1b20, 80],
  ['splash', 'Splash Express', 0x36b3a8, 150], ['logtrain', 'Northwoods Logger', 0x6e5236, 60], ['runner', 'Desert Runner', 0x9fd8f0, 70], ['vegasneon', 'Las Vegas Neon Limited', 0xff4fd8, 90],
  ['snowplow', 'Rotary Snowplow Special', 0xc9d4dd, 80], ['goldrush', 'Gold Rush Ore Train', 0xffd700, 80], ['summitstar', 'Summit Star', 0x38bdf8, 150], ['skitrain', 'Aspen Ski Express', 0xdfe7ef, 80],
  ['snowflake', 'Snowflake Express', 0x9fd8f0, 70], ['orientexpress', 'Orient Express', 0x16264f, 200], ['glacierexpress', 'Glacier Express', 0xb8202a, 180], ['lego', 'Brick Blocks Train', 0xc8102e, 150], ['goldenarrow', 'Golden Arrow', 0x4a2c1c, 180],
].map(([id, n, c, p]) => [id, { ...it(n, '🚂', p, 'loco', c, 0x17181b, { train: id }), id: 'shop_trains_' + slug(n) }]));
const trainsOf = (...ids) => ids.map((k) => TRAINS[k]);

// MODEL JETS in the airlines' colours.
const JETS = Object.fromEntries([
  ['TCNM Airways', 0xf2efe6, 0x1f4d7a], ['Jack Air', 0xf6f7f9, 0xd93b2f], ['Lone Star Air', 0xf6f7f9, 0x14315e], ['Sunliner', 0xf8f5ee, 0xf2932e], ['Silver Arrow', 0xc8ccd2, 0xc0202e], ['Bluebird Air', 0xf0f6fc, 0x1f78d1],
  ['Cactus Jet', 0xf6f7f0, 0x2e7d46], ['Mesa Wings', 0xfaf6f0, 0xb9682f], ['Gulf Streamer', 0xf0faf8, 0x20a090], ['Rio Grande Air', 0xf8f4f0, 0xc0392b], ['Peak Express', 0xeef2f6, 0x5b7a9a], ['Candy Air', 0xfff0f5, 0xff6fb5],
  ['Texas Star', 0xf6f7f9, 0xc8102e], ['Bayou Express', 0xf2f6ee, 0x46603a], ['Capitol Air', 0xf4f4f8, 0x5a2f8f], ['Hill Country Air', 0xf8f6ee, 0x8a5a32], ['Alamo Air', 0xf8f2e6, 0xd9811a],
  ['Rocky Mountain Jet', 0xeef2f6, 0x1c3d82], ['Blue Pink Racing Air', 0xf6fafc, 0x38bdf8], ['Ski Jet', 0xffffff, 0xe6002b],
].map(([n, c, a]) => [n, { ...it(`${n} Model Jet`, '✈️', 18, 'plane', c, a), id: 'shop_planes_' + slug(`${n} Model Jet`) }]));
const jetsOf = (...names) => names.map((n) => JETS[n]);

const trainShop = (id, name, list) => ({ id, name, col: 0x1f4d7a, fg: '#f0e6c8', clerk: 0x1f4d7a, trains: true, blurb: 'Buy a real train (up to ten at a time). The one you are looking at is shown on the stand.', items: list });
const planeShop = (id, name, list) => ({ id, name, col: 0x2a5bd7, fg: '#ffffff', clerk: 0x2a5bd7, blurb: 'Model airliners in the airlines\' colours.', items: list });
const carShop = (id, name, col, fg, clerk, blurb, list) => ({ id, name, col, fg, clerk, blurb, items: list });

// APXGP, the team from the film "F1" (2025): a black car with gold, Sonny Hayes no. 7 and Joshua Pearce no. 9.
export const APXGP = { base: 0x141416, accent: 0xc9a227, style: 1, helmet: 0x141416 };
const APXGP_MINI = [7, 9].map((n) => ({ ...it(`APXGP Mini F1 Car · no. ${n}`, '🏎️', 0, 'f1', APXGP.base, APXGP.accent, { o: { style: APXGP.style, number: n, helmet: n === 7 ? 0x141416 : 0xf4f4f4 } }), id: 'shop_apxgp_mini_' + n, sub: n === 7 ? 'APXGP · Sonny Hayes' : 'APXGP · Joshua Pearce' }));
export const STORES = [
  { id: 'f1hobby', name: 'F1 HOBBY SHOP', col: 0x17181b, fg: '#ffd23b', clerk: 0xdc0000,
    blurb: 'Mini grand prix cars, free to take.',
    items: [...F1.map(([t, c, a], k) => it(`${t} Mini F1 Car`, '🏎️', 0, 'f1', c, a, { o: { style: k % 3, number: [16, 1, 63, 3, 23, 14, 10, 87, 16, 44, 30, 27, 11][k] } })), APXGP_MINI[0]] },
  { id: 'paddock', name: 'PADDOCK CLUB · F1 CLOTHING', col: 0xb8121c, fg: '#ffffff', clerk: 0x17181b,
    blurb: 'Team shirts and caps.',
    items: [...F1.slice(0, 8).map(([t, c, a]) => it(`${t} Team Shirt`, '👕', 25, 'shirt', c, a)), ...F1.slice(0, 8).map(([t, c, a]) => it(`${t} Cap`, '🧢', 15, 'cap', c, a))] },
  { id: 'pitwall', name: 'PIT WALL MEMORABILIA', col: 0x1d2738, fg: '#ffd23b', clerk: 0xb8121c,
    blurb: 'Helmets, signed things and race-used parts.',
    items: [...F1.slice(0, 6).map(([t, c, a]) => it(`${t} Replica Helmet`, '⛑️', 60, 'helmet', c, a)), it('Signed Winner\'s Cap', '🧢', 80, 'cap', 0xffffff, 0xdc0000), it('Race-Used Wheel Nut', '🔩', 30, 'can', 0x9aa1aa, 0xd9b13b),
      it('Chequered Flag', '🏁', 20, 'poster', 0x17181b, 0xffffff), it('Podium Champagne Bottle', '🍾', 45, 'bottle', 0x1f5d46, 0xd9b13b), it('Pit Board "P1"', '🪧', 25, 'box', 0x17181b, 0xffd23b),
      it('Season Programme', '📕', 12, 'book', 0xb8121c, 0xffffff), it('Team Radio Headset Mug', '☕', 10, 'mug', 0x17181b, 0xdc0000), it('Tyre Keyring', '🛞', 6, 'can', 0x17181b, 0xffd23b)] },
  trainShop('trains', 'WHISTLE STOP · TRAIN SHOP', trainsOf('chief', 'eagle', 'texasspecial', 'bullet', 'charger', 'bluebonnet', 'gulfbreeze', 'sunsetlim', 'longsuper', 'tcnm', 'texasnorthern')),
  planeShop('planes', 'JETWAY MODELS · AEROPLANE SHOP', jetsOf('TCNM Airways', 'Lone Star Air', 'Gulf Streamer', 'Silver Arrow', 'Bayou Express', 'Texas Star', 'Jack Air')),
  carShop('legends', 'LEGENDS GARAGE · GRAND PRIX CARS', 0xf5d000, '#17181b', 0x1f9a4a, 'Ayrton Senna\'s cars, the American teams and some Ferraris.',
    [...cars('mp4_4', 'mp4_5b', 'mp4_6', '97t', '99t', 'tg184', 'fw16', 'mp4_4p', 'fw14b', 'f2004', 'sf23', 'f1_2000', '412t2'), ...grid('Luxury American', 'American Racing')]),
  { id: 'posters', name: 'POSTER GALLERY', col: 0x5a2f8f, fg: '#ffffff', clerk: 0x5a2f8f,
    blurb: 'Posters of famous trains, grand prix cars, aeroplanes, Teslas and driverless cars. Hold one and press X to unroll it.',
    items: [['Big Boy', '🚂', 0x23262a], ['Super Chief', '🚂', 0xb3261e], ['Daylight', '🚂', 0xe2582a], ['Texas Eagle', '🚆', 0x1c3d82], ['Durango & Silverton', '🚂', 0xd9a520], ['Lone Star Bullet', '🚄', 0xc9ced4],
      ['Rosso Racing F1 Car', '🏎️', 0xdc0000], ['Papaya Racing F1 Car', '🏎️', 0xff8000], ['T Racing F1 Car', '🏎️', 0xd4141e], ['Jumbo Jet', '✈️', 0x1f78d1], ['Volt Motors Roadster', '🚗', 0xe82127], ['Volt Motors Cybertruck', '🛻', 0x9aa1aa],
      ['Volt Motors Model S', '🚗', 0x17181b], ['Driverless Taxi', '🚕', 0x20a090], ['Austin Skyline', '🌆', 0xf2932e],
      ['Silver Arrow F1 Car', '🏎️', 0x00a19b], ['Blue Bull Racing F1 Car', '🏎️', 0x1e2a5a], ['Widebody Jet', '✈️', 0x1f4d7a], ['Driverless Shuttle', '🚐', 0x5ec8e8]]
      .map(([n, e, c]) => it(`${n} Poster`, e, 8, 'poster', c, 0xffffff)) },
  { id: 'books', name: 'PAGE & PLATFORM · BOOKS', col: 0x6e4a2f, fg: '#f0e6c8', clerk: 0x46603a,
    blurb: 'Books for the flight.',
    items: [['Great Trains of America', 0x1f4d7a], ['How Steam Engines Work', 0x23262a], ['Grand Prix: The Fastest Sport', 0xdc0000], ['The Big Book of Aeroplanes', 0x2a5bd7], ['Narrow Gauge in the Rockies', 0xd9a520], ['Texas by Rail', 0xc8102e],
      ['Driving a Diesel', 0x2e9e4f], ['The Race Engineer', 0x17181b], ['Airports of the World', 0x20a090], ['Signals and Switches', 0xb9682f], ['My First Train Atlas', 0xff6fb5], ['Puzzle Book for Travellers', 0x5a2f8f]]
      .map(([n, c]) => it(n, '📕', 9, 'book', c, 0xf2efe6)) },
  { id: 'rc', name: 'RC RACEWAY', col: 0xff7a00, fg: '#17181b', clerk: 0xff7a00,
    blurb: 'Radio-controlled cars and what they need.',
    items: [['RC Rally Car', 0x2a5bd7], ['RC Monster Truck', 0x2e9e4f], ['RC Drift Car', 0xdc0000], ['RC Buggy', 0xf2c12e], ['RC Police Car', 0x17181b], ['RC Stadium Truck', 0xff7a00], ['RC Formula Car', 0xc8ccd0], ['RC Rock Crawler', 0x6e4a2f]]
      .map(([n, c]) => it(n, '🚙', 35, 'car', c, 0x17181b)).concat([it('Spare Battery Pack', '🔋', 8, 'box', 0x17181b, 0x2e9e4f), it('Racing Tyres (set of 4)', '🛞', 6, 'box', 0x17181b, 0xffd23b), it('Pit Tool Kit', '🧰', 10, 'box', 0xb8121c, 0xffffff), it('Track Cones', '🚧', 4, 'bag', 0xff7a00, 0xffffff)]) },
  { id: 'target', name: 'TARGET', col: 0xcc0000, fg: '#ffffff', clerk: 0xcc0000,
    blurb: 'A small Red Store: toys, snacks and travel things.',
    items: [it('Travel Pillow', '🛏️', 12, 'plush', 0x5b7a9a, 0x17181b), it('Headphones', '🎧', 30, 'box', 0x17181b, 0xcc0000), it('Phone Charger', '🔌', 10, 'box', 0xf2f2f2, 0x17181b), it('Teddy Bear', '🧸', 14, 'plush', 0xb8875a, 0x17181b), it('Building Bricks Set', '🧱', 20, 'toy', 0xcc0000, 0xf2c12e),
      it('Colouring Set', '🖍️', 6, 'box', 0xf2c12e, 0x2a5bd7), it('Trail Mix', '🥜', 4, 'bag', 0x6e4a2f, 0xf2c12e), it('Gummy Bears', '🍬', 3, 'bag', 0xdc0000, 0xffffff), it('Popcorn', '🍿', 3, 'bag', 0xf2efe6, 0xcc0000), it('Water Bottle', '💧', 2, 'bottle', 0x9fd8f0, 0xffffff),
      it('Orange Juice', '🧃', 3, 'bottle', 0xff8000, 0xffffff), it('Sunglasses', '🕶️', 12, 'box', 0x17181b, 0xf2c12e), it('Playing Cards', '🃏', 4, 'box', 0x2a5bd7, 0xffffff), it('Toy Race Car', '🏎️', 5, 'car', 0xcc0000, 0x17181b)] },
  { id: 'news', name: 'RUNWAY NEWS · SNACKS & DRINKS', col: 0x20a090, fg: '#ffffff', clerk: 0x20a090,
    blurb: 'What you grab before a flight.',
    items: [it('Cola', '🥤', 2, 'can', 0xb8121c, 0xdfe2e6), it('Lemonade', '🥤', 2, 'can', 0xf2c12e, 0xdfe2e6), it('Iced Tea', '🥤', 2, 'can', 0x6e4a2f, 0xdfe2e6), it('Water', '💧', 1, 'bottle', 0x9fd8f0, 0xffffff), it('Coffee', '☕', 3, 'mug', 0xf2efe6, 0x6e4a2f),
      it('Potato Chips', '🥔', 2, 'bag', 0xf2c12e, 0xdc0000), it('Pretzels', '🥨', 2, 'bag', 0x8a5a32, 0xffffff), it('Chocolate Bar', '🍫', 2, 'bag', 0x4a2c1c, 0xd9b13b), it('Chewing Gum', '🍬', 1, 'bag', 0x2e9e4f, 0xffffff), it('Sandwich', '🥪', 5, 'box', 0xf2efe6, 0x2e9e4f),
      it('Newspaper', '📰', 2, 'book', 0xf2efe6, 0x17181b), it('Train Magazine', '📖', 4, 'book', 0x1f4d7a, 0xffffff), it('Racing Magazine', '📖', 4, 'book', 0xdc0000, 0xffffff), it('Houston Mug', '☕', 7, 'mug', 0x1d2738, 0xffd23b), it('Houston Keyring', '🔑', 3, 'can', 0xd9b13b, 0x1d2738)] },
  { id: 'bank', name: 'CARD DESK · CREDIT CARDS', col: 0x0b5e45, fg: '#ffffff', clerk: 0x0b5e45,
    blurb: 'A card to pay with. Keep it in your backpack and pick it at any checkout.',
    items: [...F1.slice(0, 5).map(([t, c, a]) => it(`${t} Card`, '💳', 5, 'card', c, a, { card: true })), it('Big Boy Card', '💳', 5, 'card', 0x23262a, 0xd9b13b, { card: true }), it('Super Chief Card', '💳', 5, 'card', 0xb3261e, 0xf2c12e, { card: true }),
      it('Texas Eagle Card', '💳', 5, 'card', 0x1c3d82, 0xc9ced4, { card: true }), ...[['TCNM Airways', 0x1f4d7a], ['Jack Air', 0xd93b2f], ['Lone Star Air', 0x14315e], ['Sunliner', 0xf2932e], ['Silver Arrow', 0xc0202e], ['Bluebird Air', 0x1f78d1]].map(([n, c]) => it(`${n} Card`, '💳', 5, 'card', c, 0xf2f2f2, { card: true, airline: n })),
      // the pass that opens every airport lounge (loungepass.js); one each, it is not a way to pay
      it('Blue Card Card', '💳', 5, 'card', 0x1a1f71, 0xf7b600, { card: true }), it('Green Card Card', '💳', 5, 'card', 0x016fd0, 0xffffff, { card: true }), it('All-Lounge Pass', '🎫', ALL_LOUNGE_PASS_PRICE, 'card', 0x17181b, 0xd9b13b, { pass: true, sub: 'Opens every airport lounge, at every airport, for good. The Rosso Racing Lounge is free anyway.' })] },
];
// The lower shop level (lowerlevel.js): a big Red Store under Galveston Island's plaza, a Big Mart under Austin's, and at
// both the F1 Sim Centre's shop (the APXGP things) and the Volt Motors showroom's.
export const LOWER_STORES = {
  target: { id: 'target_big', name: 'TARGET', col: 0xcc0000, fg: '#ffffff', clerk: 0xcc0000, blurb: 'The big Red Store: toys, games, snacks and things for the trip.',
    items: [it('Brick Blocks City Passenger Train', '🧱', 40, 'toy', 0xcc0000, 0xf2c12e), it('Brick Blocks Technic Race Car', '🧱', 35, 'toy', 0x17181b, 0xf2c12e), it('Hot Wheels 5-Pack', '🚗', 6, 'car', 0x1f78d1, 0xff7a00), it('Hot Wheels Track Set', '🛤️', 25, 'box', 0xff7a00, 0x1f78d1),
      it('Thomas Wooden Railway Set', '🚂', 30, 'loco', 0x1f5fd6, 0xc8102e), it('Remote-Control Car', '🚙', 28, 'car', 0xcc0000, 0x17181b), it('Board Game', '🎲', 15, 'box', 0x2e9e4f, 0xffffff), it('Puzzle 500 pieces', '🧩', 10, 'box', 0x5a2f8f, 0xf2c12e),
      it('Plush Dog', '🐶', 12, 'plush', 0xb8875a, 0x17181b), it('Water Bottle', '💧', 8, 'bottle', 0xcc0000, 0xffffff), it('Backpack', '🎒', 25, 'bag', 0x1f4d7a, 0xcc0000), it('Headphones', '🎧', 30, 'box', 0x17181b, 0xcc0000),
      it('Popcorn', '🍿', 3, 'bag', 0xf2efe6, 0xcc0000), it('Gummy Worms', '🍬', 3, 'bag', 0xf2c12e, 0xcc0000), it('Lemonade', '🥤', 2, 'can', 0xf2e94e, 0xdfe2e6), it('Bullseye Plush', '🐕', 10, 'plush', 0xf4f4f4, 0xcc0000)] },
  walmart: { id: 'walmart', name: 'Big Mart', col: 0x0071ce, fg: '#ffffff', clerk: 0x0071ce, blurb: 'The Big Mart under Austin: toys, snacks, and everything for the trip.',
    items: [it('Hot Wheels 20-Pack', '🚗', 18, 'car', 0xff7a00, 0x1f78d1), it('Matchbox Airport Set', '✈️', 22, 'box', 0x1f78d1, 0xf2c12e), it('Brick Blocks Creator Train', '🧱', 35, 'toy', 0x0071ce, 0xffc220), it('Toy Freight Train', '🚂', 20, 'loco', 0x23262a, 0xffc220),
      it('Nerf Blaster', '🔫', 20, 'toy', 0xff7a00, 0x1f78d1), it('Football', '🏈', 12, 'plush', 0x8a5a32, 0xffffff), it('Fishing Rod', '🎣', 25, 'poster', 0x2e9e4f, 0x17181b), it('Camping Lantern', '🏕️', 15, 'can', 0x2e9e4f, 0xffc220),
      it('Great Value Trail Mix', '🥜', 4, 'bag', 0x0071ce, 0xf2c12e), it('Beef Jerky', '🥩', 6, 'bag', 0x6e4a2f, 0xc8102e), it('Sweet Tea Gallon', '🥤', 3, 'bottle', 0x8a5a32, 0xffffff), it('Tortilla Chips', '🌮', 3, 'bag', 0xf2c12e, 0x2e9e4f),
      it('Texas Flag', '🏳️', 10, 'flag', 0x002868, 0xbf0a30), it('Cowboy Hat', '🤠', 18, 'cowboy', 0x8a5a32, 0x17181b), it('Phone Charger', '🔌', 8, 'box', 0xf2f2f2, 0x0071ce), it('Travel Pillow', '🛏️', 10, 'plush', 0x5b7a9a, 0x0071ce)] },
  apxgp: { id: 'apxgp', name: 'APXGP · F1 SIM SHOP', col: 0x141416, fg: '#c9a227', clerk: 0x141416, blurb: 'The APXGP team store and sim racing kit. The mini cars are free.',
    items: [...APXGP_MINI, it('APXGP Team Shirt', '👕', 25, 'shirt', 0x141416, 0xc9a227), it('APXGP Cap', '🧢', 15, 'cap', 0x141416, 0xc9a227), it('APXGP Replica Helmet', '⛑️', 60, 'helmet', 0x141416, 0xc9a227),
      it('APXGP Die-Cast 1:43', '🏎️', 30, 'f1', APXGP.base, APXGP.accent, { o: { style: APXGP.style, number: 7, helmet: 0x141416, size: 0.55 } }), it('Sim Racing Gloves', '🧤', 18, 'box', 0x141416, 0xc9a227), it('Sim Wheel Keyring', '🔑', 5, 'can', 0x141416, 0xc9a227),
      it('Racing Seat Cushion', '💺', 12, 'box', 0x141416, 0xc8102e), it('Lap Time Trophy', '🏆', 20, 'trophy', 0xc9a227, 0x141416)] },
  tesla: { id: 'tesla', name: 'TESLA', col: 0xf4f4f4, fg: '#e82127', clerk: 0x17181b, blurb: 'Model cars and things from the Volt Motors showroom. The test drive is down the lift.',
    items: [it('Model S 1:18', '🚗', 30, 'car', 0xe82127, 0x17181b), it('Model 3 1:18', '🚗', 28, 'car', 0xf4f4f4, 0x17181b), it('Model Y 1:18', '🚙', 28, 'car', 0x1f4d7a, 0x17181b), it('Cybertruck 1:18', '🛻', 35, 'car', 0xc0c4c8, 0x17181b),
      it('Roadster 1:18', '🏎️', 40, 'car', 0xe82127, 0x17181b), it('Volt Motors Cap', '🧢', 15, 'cap', 0x17181b, 0xe82127), it('Volt Motors Mug', '☕', 8, 'mug', 0xf4f4f4, 0xe82127), it('Cybertruck Poster', '🛻', 8, 'poster', 0x9aa1aa, 0xffffff)] },
};
// The other airports: three or four stores each along the concourse wall past security, with their own selections.
export const HUB_STORES = {
  hub_austin: [
    carShop('grid_austin', 'TX Speedway GRID GARAGE · THE 2026 CARS', 0x17181b, '#ffd23b', 0xdc0000, 'Every car racing at the circuit this season.', TEAMS.flatMap((t) => grid(t.name))),
    carShop('classics_austin', 'racing team CLASSICS · FERRARI', 0xb8121c, '#ffffff', 0xb8121c, 'Ferraris from 1961 to last year.', cars('f2004', 'f2002', 'f1_2000', 'sf23', 'sf25', 'sf90', 'sf70h', 'f2007', 'f138', '412t2', '641', '126c2', '312t', '156')),
    trainShop('trains_austin', 'CAPITOL LIMITED · TRAIN SHOP', trainsOf('daylight', 'tesla', 'grandprix', 'racing team', 'nbbullet', 'rdc', 'cannonball', 'liberty', 'century20')),
    planeShop('planes_austin', 'JETWAY MODELS · AEROPLANE SHOP', jetsOf('Jack Air', 'Bluebird Air', 'Sunliner', 'Capitol Air', 'Hill Country Air', 'Candy Air', 'TCNM Airways')),
  ],
  hub_sa: [
    carShop('cars_sa', 'PAPAYA & CHAMPIONS · GRAND PRIX CARS', 0xff8000, '#17181b', 0xff8000, 'McLarens, title winners and three Ferraris.', [...grid('Papaya Racing', 'Blue Pink Racing', 'German Luxury'), ...cars('mcl38', 'mp4_23', 'mp4_4', 'mp4_4p', 'bgp001', 'r25', 'sf23', 'f2007', 'sf25')]),
    trainShop('trains_sa', 'ALAMO DEPOT · TRAIN SHOP', trainsOf('heb', 'sar33', 'carnival', 'splash', 'logtrain', 'runner', 'vegasneon')),
    planeShop('planes_sa', 'JETWAY MODELS · AEROPLANE SHOP', jetsOf('Cactus Jet', 'Rio Grande Air', 'Mesa Wings', 'Alamo Air', 'Lone Star Air', 'Sunliner')),
  ],
  hub_telluride: [
    carShop('cars_telluride', 'SILVER ARROWS & CLASSICS · GRAND PRIX CARS', 0x1d2738, '#7fe0d8', 0x00a19b, 'Silver Arrow, Blue Team, British Green and old Ferraris.', [...grid('Silver Arrow', 'Blue Team', 'British Green'), ...cars('w11', 'w05', 'f2004', '312t', '641', 'j191', 'b195')]),
    trainShop('trains_telluride', 'NARROW GAUGE · TRAIN SHOP', trainsOf('durango', 'goose', 'jupiter', 'snowplow', 'goldrush', 'bigboy', 'summitstar')),
    planeShop('planes_telluride', 'JETWAY MODELS · AEROPLANE SHOP', jetsOf('Peak Express', 'Rocky Mountain Jet', 'Blue Pink Racing Air', 'Silver Arrow', 'Bluebird Air')),
  ],
  hub_aspen: [
    carShop('cars_aspen', 'BULL RUN GARAGE · GRAND PRIX CARS', 0x1e2a5a, '#ffd23b', 0xdb0a40, 'Red Bulls, Junior Bull and Ferraris.', [...grid('Blue Bull Racing', 'Junior Bull', 'Rosso Racing'), ...cars('rb19', 'rb9', 'sf23', 'f2002', 'sf90', '126c2', '156', '99t')]),
    trainShop('trains_aspen', 'SNOWMASS STATION · TRAIN SHOP', trainsOf('skitrain', 'evergreen', 'snowflake', 'orientexpress', 'glacierexpress', 'lego', 'goldenarrow')),
    planeShop('planes_aspen', 'JETWAY MODELS · AEROPLANE SHOP', jetsOf('Ski Jet', 'Blue Pink Racing Air', 'Peak Express', 'Candy Air', 'Jack Air')),
  ],
};
// ------------------------------------------------------------------ the circuit's fan zone (cota.js builds the stalls)
// Nearly all of this is sold only at the track: each team's stand has its race-day shirt, pit cap, flag, its two
// drivers' die-cast cars and little helmets; the tents and trucks have their own things.
const dieCast = (key, name, c, a, o, price, sub) => ({ ...it(name, '🏎️', price, 'f1', c, a, { o: { ...o, size: 0.55 } }), id: 'cota_diecast_' + key, sub });
export const COTA_TEAM_STORES = TEAMS.map((t) => {
  const [c, a] = t.c, hx = '#' + (c === BLK || c === 0x1e2a5a || c === 0x00594f ? 0xffffff : 0x17181b).toString(16).padStart(6, '0');
  return { id: 'cota_' + slug(t.name), team: t.name, name: `${t.name.toUpperCase()} · ${t.car}`, col: c, fg: hx, items: [
    it(`${t.name} Race Day Shirt · TX Speedway 2026`, '👕', 25, 'shirt', c, a), it(`${t.name} Pit Crew Cap`, '🧢', 15, 'cap', c, a), it(`${t.name} Flag`, '🚩', 10, 'flag', c, a),
    ...t.drivers.map(([name, code, num]) => dieCast(code.toLowerCase(), `${t.name} ${t.car} 1:43 Die-Cast · ${name}`, c, a, { style: t.style, number: num, helmet: t.helmet }, 30, `die-cast · no. ${num}`)),
    ...t.drivers.map(([name, code, num], k) => it(`${name} Mini Helmet`, '⛑️', 20, 'helmet', k ? a : t.helmet, k ? c : a)),
  ] };
});
export const COTA_STORES = {
  hats: { id: 'cota_hats', name: 'SHIRTS & HATS', col: 0xc8102e, fg: '#ffffff', items: [
    it('F1 Cap · Red', '🧢', 15, 'f1cap', 0xc8102e, 0xffffff), it('F1 Cap · Black', '🧢', 15, 'f1cap', BLK, 0xffffff), it('F1 Cap · White', '🧢', 15, 'f1cap', 0xf4f4f4, 0xc8102e), it('F1 Cap · Gold Letters', '🧢', 25, 'f1cap', 0x1d2738, 0xd9b13b),
    it('F1 Bucket Hat', '👒', 18, 'bucket', 0xf4f4f4, 0xc8102e), it('F1 Cowboy Hat · Austin', '🤠', 30, 'cowboy', 0xd9c7a0, 0xc8102e), it('Black Cowboy Hat · Lights Out', '🤠', 30, 'cowboy', 0x23262a, 0xd9b13b),
    it('TX Speedway Cap', '🧢', 15, 'cap', 0x1c3d82, 0xffffff), it('Austin Grand Prix 2026 Cap', '🧢', 18, 'cap', 0xf2932e, BLK), it('Chequered Flag Cap', '🧢', 15, 'cap', 0xf4f4f4, BLK)] },
  shirts: { id: 'cota_shirts', name: 'RACE SHIRTS', col: 0x17181b, fg: '#ffd23b', items: [
    it('I Love F1 Tee', '👕', 20, 'shirt', 0xf4f4f4, 0xc8102e), it('TX Speedway Grand Prix 2026 Tee', '👕', 22, 'shirt', 0x1c3d82, 0xffffff), it('Austin GP Tee', '👕', 20, 'shirt', 0xf2932e, BLK), it('Box Box Tee', '👕', 20, 'shirt', BLK, 0xffd23b),
    it('Number 16 Tee', '👕', 22, 'shirt', 0xdc0000, 0xffffff), it('Number 44 Tee', '👕', 22, 'shirt', 0xdc0000, 0xf2e94e), it('Number 1 Tee', '👕', 22, 'shirt', 0xff8000, BLK), it('Number 3 Tee', '👕', 22, 'shirt', 0x1e2a5a, 0xdb0a40)] },
  diecast: { id: 'cota_classics', name: 'DIE-CAST GARAGE', col: 0x6e4a2f, fg: '#f0e6c8', items: CLASSICS.filter((r) => ['f2004', 'sf23', '312t', '641', 'mp4_4', '97t', 'fw14b', 'rb19', 'w11', 'bgp001'].includes(r[0]))
    .map(([key, car, driver, num, year, c, a, style, helmet]) => dieCast('c_' + key, `${car} 1:43 Die-Cast · ${driver}`, c, a, { style, number: num, helmet, model: key }, 45, `die-cast · ${year} · no. ${num}`)) },
  souvenirs: { id: 'cota_souvenirs', name: 'TRACK SOUVENIRS', col: 0x1c3d82, fg: '#ffffff', items: [
    it('TX Speedway Track Map Poster', '🗺️', 8, 'poster', 0x1c3d82, 0xffffff), it('Soft Tyre (red)', '🛞', 35, 'tyre', 0xe8322b), it('Medium Tyre (yellow)', '🛞', 35, 'tyre', 0xf2c12e), it('Hard Tyre (white)', '🛞', 35, 'tyre', 0xf4f4f4),
    it('Chequered Flag', '🏁', 12, 'flag', 0xf4f4f4, BLK), it('Red Flag', '🚩', 10, 'flag', 0xdc0000, 0xdc0000), it('Race Programme · Austin 2026', '📕', 10, 'book', 0xc8102e, 0xffffff), it('Turn 1 Hill Mug', '☕', 9, 'mug', 0x1c3d82, 0xffd23b),
    it('Ear Defenders', '🎧', 14, 'box', BLK, 0xc8102e), it('Kerb Piece (red and white)', '🧱', 20, 'box', 0xdc0000, 0xffffff)] },
  trophies: { id: 'cota_trophies', name: 'TROPHIES & TOYS', col: 0xd9b13b, fg: '#17181b', items: [
    it('Winner\'s Trophy Replica', '🏆', 60, 'trophy', 0xd9b13b, BLK), it('Second Place Trophy', '🥈', 40, 'trophy', 0xc8ccd0, BLK), it('Third Place Trophy', '🥉', 30, 'trophy', 0xb9682f, BLK), it('Podium Fizz Bottle', '🍾', 12, 'bottle', 0x1f5d46, 0xd9b13b),
    it('Race Car Plush', '🧸', 16, 'plush', 0xdc0000, BLK), it('Pit Crew Teddy', '🧸', 16, 'plush', 0xb8875a, 0xc8102e), it('Pull-Back Racer', '🏎️', 8, 'car', 0xf2c12e, BLK), it('Build-a-Car Brick Kit', '🧱', 25, 'box', 0xc8102e, 0xf2c12e)] },
  food: [
    { id: 'cota_food_bbq', name: 'TEXAS BBQ', col: 0xf2c12e, fg: '#17181b', items: [it('Brisket Taco', '🌮', 5, 'bag', 0x8a5a32, 0xf2c12e), it('BBQ Sandwich', '🥪', 6, 'box', 0xb9682f, 0xf2efe6), it('Sweet Tea', '🥤', 2, 'can', 0x8a5a32, 0xdfe2e6)] },
    { id: 'cota_food_cool', name: 'SNOW CONES', col: 0x0ea5e9, fg: '#ffffff', items: [it('Snow Cone', '🍧', 3, 'mug', 0x9fd8f0, 0xe8322b), it('Texas Lemonade', '🥤', 3, 'bottle', 0xf2e94e, 0xffffff), it('Ice Cream Tub', '🍨', 4, 'mug', 0xfff0f5, 0xff6fb5)] },
    { id: 'cota_food_tex', name: 'QUESO & CHIPS', col: 0xe8322b, fg: '#ffffff', items: [it('Queso & Chips', '🧀', 5, 'bag', 0xf2c12e, 0xe8322b), it('Corn Dog', '🌭', 4, 'bag', 0xb9682f, 0xf2c12e), it('Churros', '🥖', 4, 'bag', 0x8a5a32, 0xffffff)] },
    { id: 'cota_food_am', name: 'TACOS & KOLACHES', col: 0x16a34a, fg: '#ffffff', items: [it('Breakfast Taco', '🌮', 4, 'bag', 0xf2e94e, 0x16a34a), it('Kolache', '🥐', 3, 'bag', 0xd9a520, 0xffffff), it('Paddock Coffee', '☕', 3, 'mug', 0xf2efe6, 0x6b4a2c)] },
  ],
};
// the autograph tent's signed photos: one per driver, free, only from the tent
export const COTA_AUTOGRAPHS = TEAMS.flatMap((t) => t.drivers.map(([name, code, num]) => ({ ...it(`Signed Photo · ${name}`, '🖊️', 0, 'photo', t.c[0], 0xffffff), id: 'cota_signed_' + code.toLowerCase(), sub: `${t.name} · no. ${num}`, store: 'cota_autographs' })));
export const COTA_PRIZES = [{ ...it('Pit Crew Gloves', '🧤', 0, 'box', BLK, 0xc8102e), id: 'cota_prize_gloves', store: 'cota_prize' }, { ...it('Lights Out Medal', '🏅', 0, 'trophy', 0xd9b13b, 0xc8102e), id: 'cota_prize_medal', store: 'cota_prize' }, { ...it('TX Speedway Sim Champion Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0xc8102e), id: 'cota_prize_sim', store: 'cota_prize' }, { ...it('Golden Wheel Gun', '🔧', 0, 'box', 0xd9b13b, BLK), id: 'cota_prize_wheelgun', store: 'cota_prize' }, { ...it('TX Speedway Passport Medal', '📘', 0, 'trophy', 0x1b2a6b, 0xc8102e), id: 'cota_prize_passport', store: 'cota_prize' }, { ...it('TX Speedway Karting Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0x2f6a3a), id: 'cota_prize_kart', store: 'cota_prize' }];
// ---- the fan zone's own stores (cotafans.js builds them): the TX Speedway store, the Brick Blocks store, and in the paddock the
// helmet replicas and the ice cream shop. The tees are worn: buying one puts it in your wardrobe (main.js, item.wear).
const teeOf = (t) => { const dk = light(t.c[0]) ? 0x1d1e22 : (t.c[0] === BLK || t.c[0] === 0x1e2a5a || t.c[0] === 0x00594f ? 0xf4f2ec : 0x1d1e22);
  const shirt = dk, num = t.drivers[0][2];
  return { ...it(`TX Speedway × ${t.name} Car Tee`, '👕', 25, 'tee', shirt, shirt, { o: { print: () => cotaTeeTex({ name: t.name, car: t.car, c: t.c, helmet: t.helmet, number: num, shirt }) } }), id: 'cota_tee_' + slug(t.name), wear: 'cota:' + slug(t.name), shirt, sub: `TX Speedway exclusive · ${t.car}` }; };
function light(c) { return ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 150; }
export const COTA_TEES = TEAMS.map(teeOf);
// Brick Blocks's 2027 Formula 1 sets (out 1 March 2027): the eleven Speed Champions cars, and the four City sets
const SPEED = { Papaya Racing: 77269, Rosso Racing: 77267, 'Blue Bull Racing': 77268, Silver Arrow: 77270, 'British Green': 77271, Blue Team: 77272, Blue Pink Racing: 77274, American Racing: 77275, 'Junior Bull': 77273, German Luxury: 77276, Luxury American: 77277 };
const SPONSOR = { Papaya Racing: 'Papaya Racing Mastercard', 'Blue Bull Racing': 'Oracle Blue Bull Racing Racing', Silver Arrow: 'Silver Arrow-AMG PETRONAS', 'British Green': 'British Green Aramco', Blue Team: 'Atlassian Blue Team', Blue Pink Racing: 'BWT Blue Pink Racing', American Racing: 'TGR American Racing', 'Junior Bull': 'Blue Card Cash App RB', German Luxury: 'German Luxury Revolut' };
const legoSet = (num, line, title, t, price, size, extra = {}) => ({ ...it(`Brick Blocks ${line} ${num} · ${title}`, '🧱', price, 'legoset', t.c[0], t.c[1],
  { o: { ...size, art: () => legoBoxTex({ num, line: line.toUpperCase(), title, base: t.c[0], accent: t.c[1], helmet: t.helmet, number: t.drivers ? t.drivers[0][2] : null, age: extra.age }) } }), id: 'cota_lego_' + num, sub: `Brick Blocks ${line} · 2027` });
const TEAM = (n) => TEAMS.find((t) => t.name === n) || TEAMS[0];
const LEGO_SETS = [
  ...TEAMS.map((t) => legoSet(SPEED[t.name], 'Speed Champions', `${SPONSOR[t.name] || t.name} ${t.car} F1 Race Car`, t, 30, { w: 0.26, h: 0.16, d: 0.06 })),
  legoSet(60526, 'City', 'F1 Blue Pink Racing & Luxury American Race Cars', TEAM('Blue Pink Racing'), 20, { w: 0.26, h: 0.19, d: 0.06 }, { age: '5+' }),
  legoSet(60527, 'City', 'F1 Pit Wall & Blue Team & British Green Race Cars', TEAM('Blue Team'), 60, { w: 0.38, h: 0.26, d: 0.08 }, { age: '6+' }),
  legoSet(60528, 'City', 'F1 Truck with RB22, Junior Bull & American Racing Race Cars', TEAM('Blue Bull Racing'), 120, { w: 0.48, h: 0.3, d: 0.1 }, { age: '7+' }),
  legoSet(60530, 'City', 'F1 Driver with Silver Arrow-AMG Race Car', TEAM('Silver Arrow'), 13, { w: 0.2, h: 0.14, d: 0.05 }, { age: '5+' }),
];
// the two drivers' helmets in their 2026 designs: Pierre Driver Three's block blue with a French tricolour stripe, Isack
// Hadjar's yellow with purple and black (a nod to Senna's)
const GAS = { c: 0x1c4fd8, stripes: [0x0a2a8a, 0xffffff, 0xe0202e], band: 0xffffff }, HAD = { c: 0xf5d000, stripes: [0x111111, 0x6b2fb3, 0x111111], band: 0x6b2fb3 };
const helm = (who, num, d, k, scale, price) => ({ ...it(`${who} ${scale} Helmet`, '⛑️', price, 'drhelmet', d.c, d.stripes[1], { o: { k, stripes: d.stripes, band: d.band } }), sub: `no. ${num} · 2026 design` });
export const TEAM_COWBOY_HATS = {
  id: 'team-cowboy-hats', name: 'TEAM COWBOY HATS', col: 0x8a5a32, fg: '#ffffff', clerk: 0x5a3a1a,
  blurb: 'Team-colored cowboy hats for every F1 team.',
  items: [
    { name: 'Rosso Racing Cowboy Hat', emoji: '🤠', price: 45, look: 'cowboy', c: 0xdc0000, a: 0xf4f4f4, sub: 'racing team Rosso Racing' },
    { name: 'Silver Arrow Cowboy Hat', emoji: '🤠', price: 45, look: 'cowboy', c: 0xc8ccd0, a: 0x00a19b, sub: 'Silver Arrow' },
    { name: 'Blue Bull Racing Cowboy Hat', emoji: '🤠', price: 45, look: 'cowboy', c: 0x1e2a5a, a: 0xdb0a40, sub: 'Blue Bull Racing' },
    { name: 'Papaya Racing Cowboy Hat', emoji: '🤠', price: 45, look: 'cowboy', c: 0xff8000, a: 0x17181b, sub: 'Papaya Racing' },
    { name: 'American Racing Cowboy Hat', emoji: '🤠', price: 40, look: 'cowboy', c: 0xf2f2f2, a: 0xe6002b, sub: 'American Racing' },
    { name: 'Luxury American Cowboy Hat', emoji: '🤠', price: 40, look: 'cowboy', c: 0x17181b, a: 0xf2f2f2, sub: 'Luxury American' },
    { name: 'Blue Team Cowboy Hat', emoji: '🤠', price: 40, look: 'cowboy', c: 0x005aff, a: 0xffffff, sub: 'Blue Team' },
    { name: 'Blue Pink Racing Cowboy Hat', emoji: '🤠', price: 40, look: 'cowboy', c: 0x0090ff, a: 0xff87bc, sub: 'Blue Pink Racing' },
    { name: 'British Green Cowboy Hat', emoji: '🤠', price: 45, look: 'cowboy', c: 0x00594f, a: 0xcedc00, sub: 'British Green' },
    { name: 'Texas Star Cowboy Hat', emoji: '🤠', price: 35, look: 'cowboy', c: 0xc8102e, a: 0xf2c300, sub: 'TX Speedway special' },
  ],
};

export const COTA_FAN_STORES = {
  official: { id: 'cota_official', name: 'TX Speedway OFFICIAL STORE', col: 0xc8102e, fg: '#ffffff', clerk: 0xc8102e, blurb: 'Only sold at the circuit: TX Speedway tees with the cars on them (wear them straight away), caps and things for home.',
    items: [...COTA_TEES, it('TX Speedway Logo Cap · Red', '🧢', 15, 'cap', 0xc8102e, 0xffffff), it('TX Speedway Logo Cap · Black', '🧢', 15, 'cap', BLK, 0xc8102e), it('TX Speedway Tower Poster', '🗼', 8, 'poster', 0xc8102e, 0xffffff),
      it('TX Speedway Turn 1 Mug', '☕', 9, 'mug', BLK, 0xc8102e), it('TX Speedway Track Map Keyring', '🔑', 4, 'can', 0xc8102e, 0xdfe2e6)] },
  lego: { id: 'cota_lego', name: 'Brick Blocks STORE · F1 2027', col: 0xffd500, fg: '#d01012', clerk: 0xd01012, blurb: 'The new Brick Blocks Formula 1 sets for 2027: all eleven Speed Champions cars and the four City sets.', items: LEGO_SETS },
  helmets: { id: 'cota_helmets', name: 'HELMET REPLICAS', col: 0x17181b, fg: '#f5d000', clerk: 0x17181b, blurb: 'Replica helmets of Pierre Driver Three (Blue Pink Racing, no. 10) and Isack Hadjar (Blue Bull Racing, no. 6): 1:5, 1:2 and full size.',
    items: [helm('Pierre Driver Three', 10, GAS, 0.55, '1:5 Mini', 15), helm('Pierre Driver Three', 10, GAS, 0.95, '1:2 Mini', 35), helm('Pierre Driver Three', 10, GAS, 1.55, 'Full-Size Replica', 120),
      helm('Isack Hadjar', 6, HAD, 0.55, '1:5 Mini', 15), helm('Isack Hadjar', 6, HAD, 0.95, '1:2 Mini', 35), helm('Isack Hadjar', 6, HAD, 1.55, 'Full-Size Replica', 120),
      it('Driver Three 10 Keyring', '🔑', 5, 'can', GAS.c, 0xffffff), it('Hadjar 6 Keyring', '🔑', 5, 'can', HAD.c, 0x6b2fb3)] },
  // GABICO: Gabriel "Gabi" Bortoleto's and Nico Hulkenberg's ice cream (the owner's name for it), in German Luxury's silver and red
  gelato: { id: 'cota_gelato', name: 'GABICO · GABI & NICO ICE CREAM', col: 0xb9bfc7, fg: '#f50537', clerk: 0xf50537, blurb: 'Gabi Bortoleto (no. 5) and Nico Hulkenberg (no. 27) of German Luxury: ice cream in the paddock.',
    items: [it('Gabi 5 Açaí & Banana Cone', '🍦', 4, 'cone', 0x4b1d4f, 0xf2d27a), it('Gabi Brigadeiro Chocolate Cone', '🍦', 4, 'cone', 0x4a2a18, 0x4a2a18), it('Gabi Passion Fruit Sorbet Cup', '🍨', 4, 'cup', 0xf5c518),
      it('Nico 27 Black Forest Cone', '🍦', 4, 'cone', 0x3a1a1a, 0xc8102e), it('Nico Apple Strudel Cup', '🍨', 4, 'cup', 0xe8c98a), it('Nico Vanilla Cone', '🍦', 3, 'cone', 0xf6edd3, 0xf6edd3),
      it('German Luxury Red Cherry Cup', '🍨', 4, 'cup', 0xf50537), it('Silver Arrow Mint Cone', '🍦', 4, 'cone', 0xbfe8d0, 0xb9bfc7), it('GABICO Two-Scoop Waffle Cone', '🍦', 5, 'cone', 0x4b1d4f, 0x3a1a1a)] },
};
// ------------------------------------------------------------------ rewards for buying enough
// One point for every thing you buy, anywhere (the stores, the circuit's stalls). At each level you get something
// that is not sold anywhere, and at the top two some coins too.
export const REWARDS = [
  { at: 10, tier: 'Bronze', coins: 0, item: { ...it('Rewards Bronze Card', '💳', 0, 'card', 0xb9682f, 0xf2efe6, { card: true }), id: 'reward_bronze_card', store: 'rewards', sub: 'Rewards · Bronze · 10 things bought' } },
  { at: 25, tier: 'Silver', coins: 0, item: { ...it('Golden Super Chief Model', '🚂', 0, 'loco', 0xd9b13b, 0x17181b), id: 'reward_gold_chief', store: 'rewards', sub: 'Rewards · Silver · 25 things bought' } },
  { at: 50, tier: 'Gold', coins: 100, item: { ...it('Gold T Racing F1 Model', '🏎️', 0, 'f1', 0xd9b13b, 0x17181b, { o: { style: 2, number: 16, helmet: 0xd9b13b } }), id: 'reward_gold_f1', store: 'rewards', sub: 'Rewards · Gold · 50 things bought' } },
  { at: 100, tier: 'Platinum', coins: 250, item: { ...it('Platinum Jumbo Model Jet', '✈️', 0, 'plane', 0xe5e4e2, 0x7a8088), id: 'reward_platinum_jet', store: 'rewards', sub: 'Rewards · Platinum · 100 things bought' } },
];
export const nextReward = (pts) => REWARDS.find((r) => r.at > pts) || null;
const COTA_ALL = [...COTA_TEAM_STORES, COTA_STORES.hats, COTA_STORES.shirts, COTA_STORES.diecast, COTA_STORES.souvenirs, COTA_STORES.trophies, ...COTA_STORES.food, ...Object.values(COTA_FAN_STORES)];
const ALL_STORES = [...STORES, ...Object.values(HUB_STORES).flat(), ...Object.values(LOWER_STORES), ...COTA_ALL];
for (const s of ALL_STORES) for (const x of s.items) { if (!x) throw new Error('shop.js: ' + s.id + ' lists something that is not in the lists above'); if (!x.id) x.id = 'shop_' + s.id + '_' + slug(x.name); if (!x.store) x.store = s.id; }
export const SHOP_ITEMS = Object.fromEntries([...ALL_STORES.flatMap((s) => s.items), ...Object.values(CARS), ...Object.values(TRAINS), ...Object.values(JETS), ...COTA_AUTOGRAPHS, ...COTA_PRIZES, ...REWARDS.map((r) => r.item)].map((x) => [x.id, x]));

const POSTER_SIZES = [
  { key: 'small', name: 'Small', mult: 1, scale: 1 },
  { key: 'medium', name: 'Medium', mult: 1.5, scale: 1.5 },
  { key: 'large', name: 'Large', mult: 2.5, scale: 2.5 },
  { key: 'huge', name: 'Huge', mult: 4, scale: 4 },
];

// Generate size variants for every poster so they can be bought and stored
for (const [id, item] of Object.entries(SHOP_ITEMS)) {
  if (item.look === 'poster' && !item.size) {
    for (const sz of POSTER_SIZES) {
      const vid = id + '_' + sz.key;
      if (!SHOP_ITEMS[vid]) {
        SHOP_ITEMS[vid] = {
          ...item,
          id: vid,
          name: item.name + ' (' + sz.name + ')',
          price: Math.round(item.price * sz.mult),
          size: sz.key,
          scale: sz.scale,
          store: item.store,
        };
      }
    }
  }
}

export const makeOf = (x) => (LOOK[x.look] || LOOK.box)(x.c, x.a, x.o);
// More stores from another file (shopmore.js: the Shop Street, and stores added to the concourses): their own looks,
// and their items given ids and made known to the backpack, the wardrobe and the checkout like everything above.
// Call at module load, before main.js runs installShopItems. looks: { name: (c, a, o) => () => Object3D }
export const shopMesh = mesh;
export function extendShop({ looks = {}, stores = [] } = {}) {
  Object.assign(LOOK, looks);
  for (const s of stores) {
    if (!ALL_STORES.includes(s)) ALL_STORES.push(s);
    for (const x of s.items) { if (!x) throw new Error('shop.js: ' + s.id + ' lists something that is not there'); if (!x.id) x.id = 'shop_' + s.id + '_' + slug(x.name); if (!x.store) x.store = s.id; SHOP_ITEMS[x.id] = x; }
  }
}
export function installShopItems(CATALOG) {
  for (const x of Object.values(SHOP_ITEMS)) {
    let make = makeOf(x);
    if (x.look === 'poster' && x.scale && x.scale !== 1) {
      const baseMake = make;
      make = () => { const m = baseMake(); m.scale.setScalar(x.scale); return m; };
    }
    CATALOG[x.id] = { name: x.name, emoji: x.emoji, desc: x.sub ? (x.look === 'f1' ? `Grand prix car model · ${x.sub}` : x.sub) : (ALL_STORES.find((s) => s.id === x.store) || {}).name || 'From the airport shops.', make };
  }
}

// Things put on show, baked: every ordinary painted product into ONE mesh, the grand prix models' painted parts into
// another, and each model's number plates and tyre bands into one mesh per car. show(object, x, y, z, turn, scale)
// places one; finish() adds the meshes to `detail`. (Hundreds of separate little meshes cost hundreds of draw calls.)
export function productBaker(detail) {
  // every product on show that is an ordinary painted mesh is baked into ONE mesh for the store (447 separate
  // little meshes across the stores cost 780 draw calls a frame); anything else (the grand prix models) is added as it is
  const baked = [], _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const show = (obj, x, y, z, ry, k) => {
    if (obj.isMesh && obj.material === PART_MAT) {
      const g = obj.geometry; _e.set(0, ry, 0); _q.setFromEuler(_e); _m4.compose(new THREE.Vector3(x, y, z), _q, new THREE.Vector3(k, k, k)); g.applyMatrix4(_m4); baked.push(g);
    } else {
      // a grand prix model is a dozen meshes: its painted parts go into one mesh for the whole store, and its number
      // plates and tyre bands into one mesh each per car (36 cars on show were 600 draw calls a frame)
      obj.scale.multiplyScalar(k); obj.position.set(x, y, z); obj.rotation.y = ry; obj.updateMatrixWorld(true);
      const rest = new Map();
      obj.traverse((m) => {
        if (!m.isMesh) return;
        let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m.matrixWorld);
        if (m.material.vertexColors && !m.material.map && g.attributes.color && g.attributes.normal) bakedCar.push(g);
        else { if (!rest.has(m.material)) rest.set(m.material, []); rest.get(m.material).push(g); }
      });
      for (const [mat, geos] of rest) detail.add(new THREE.Mesh(joined(geos, mat.map ? ['position', 'normal', 'uv'] : ['position', 'normal']), mat));
    }
  };
  const bakedCar = [];
  const joined = (geos, names) => {
    let nV = 0; for (const g of geos) nV += g.attributes.position.count;
    const geo = new THREE.BufferGeometry();
    for (const nm of names) {
      const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(nV * sz); let o = 0;
      for (const g of geos) { const a = g.attributes[nm]; for (let i = 0; i < a.count; i++) for (let c = 0; c < sz; c++) arr[o++] = a.array[i * a.itemSize + c]; }
      geo.setAttribute(nm, new THREE.BufferAttribute(arr, sz));
    }
    for (const g of geos) g.dispose();
    return geo;
  };
  const finish = () => {
    if (baked.length) {
      let nV = 0; for (const g of baked) nV += g.attributes.position.count;
      const pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), col = new Float32Array(nV * 3); let o = 0;
      for (const g of baked) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      detail.add(new THREE.Mesh(geo, PART_MAT));
    }
    if (bakedCar.length) { const m = new THREE.Mesh(joined(bakedCar, ['position', 'normal', 'color']), F1_PAINT); m.castShadow = false; detail.add(m); }
  };
  return { show, finish };
}
// ------------------------------------------------------------------ the poster gallery's walls: every poster framed
// Ten along the back wall over the shelf, three on each side wall; the picture is drawn from the game's own models
// (storeplay.js posterTexture), so the Super Chief poster is the Super Chief you can buy.
function posterWalls(def, w, host, detail) {
  const { x0, back, z0, z1, s0, s1 } = w, list = def.items, PW = 0.7, PH = 1.05;
  const frame = (x, y, z, ry, item) => {
    const nx = Math.sin(ry), nz = Math.cos(ry);                                      // (out of the wall)
    host.P(B(PW + 0.08, PH + 0.08, 0.03), 0x17181b, x, y, z, ry);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: posterTexture(item.name), roughness: 0.5 }));
    m.position.set(x + nx * 0.017, y, z + nz * 0.017); m.rotation.y = ry; detail.add(m);
  };
  const nBack = Math.min(list.length, Math.floor((s1 - s0) / (PW + 0.32)));
  for (let i = 0; i < nBack; i++) frame(back - 0.11, FLOOR + 2.28, s0 + (i + 0.5) * (s1 - s0) / nBack, -Math.PI / 2, list[i]);
  let k = nBack;
  for (const [z, ry] of [[z0 + 0.22, 0], [z1 - 0.22, Math.PI]]) for (let j = 0; j < 3 && k < list.length; j++, k++) frame(x0 + 0.9 + j * 1.05, FLOOR + 2.05, z, ry, list[k]);
}

// ------------------------------------------------------------------ a shop front in a bay
// bay: { x0: the open front, x1: the back wall, z0, z1 }.  host: { group, P(geo, color, x, y, z, ry), box(...), block(x, z, hw, hl, top), lights, ceil, glass }
// Returns { def, products: [{ item, x, z, y }], till: { x, z }, stand: { x, y, z } | null, center, clerk }.
export function buildStore(def, bay, host) {
  const { x0, x1, z0, z1 } = bay, { group, box, block, lights, ceil } = host;
  const zc = (z0 + z1) / 2, w = z1 - z0, depth = x1 - x0, xc = (x0 + x1) / 2, back = x1 - 0.25;
  const colHex = '#' + def.col.toString(16).padStart(6, '0');
  box(depth, 0.02, w, 0xe9e4d8, xc, FLOOR + 0.012, zc);                                         // the shop's own floor
  for (const s of [-1, 1]) { box(depth, 3.6, 0.2, 0xf0eee9, xc, FLOOR + 1.8, zc + s * (w / 2 - 0.1)); block(xc, zc + s * (w / 2 - 0.1), depth / 2, 0.15, FLOOR + 3.6); }
  box(0.1, 3.6, w, 0xe2dfd8, back + 0.1, FLOOR + 1.8, zc);                                       // back wall lining
  // (walls in shade under a ceiling go dull green from the sky's bounce light: an evenly lit panel on each, as the terminal's ceilings have)
  ceil.push({ geo: B(0.03, 3.5, w - 0.5), color: 0xffffff, x: back + 0.03, y: FLOOR + 1.8, z: zc });
  for (const sd of [-1, 1]) ceil.push({ geo: B(depth - 0.2, 3.5, 0.03), color: 0xffffff, x: xc, y: FLOOR + 1.8, z: zc + sd * (w / 2 - 0.22) });
  box(depth + 0.3, 0.25, w, 0x8a8f96, xc, FLOOR + 3.75, zc);                                     // ceiling
  ceil.push({ geo: B(depth - 0.2, 0.04, w - 0.5), color: 0xffffff, x: xc, y: FLOOR + 3.6, z: zc });
  for (let z = z0 + 2; z < z1 - 1; z += 3) lights.push({ geo: B(depth - 1.4, 0.05, 0.22), color: 0xfff6e0, x: xc, y: FLOOR + 3.57, z });
  box(0.35, 0.95, w + 0.1, def.col, x0, FLOOR + 3.45, zc);                                       // fascia with the lit name
  sign(group, def.name, colHex, def.fg, Math.min(w * 0.9, def.name.length * 0.55 + 1), 0.75, x0 - 0.19, FLOOR + 3.45, zc, -Math.PI / 2, { lit: true, px: 2048 });
  // the long shelf: a counter-height unit with a lit back panel, a riser and a price rail
  const s0 = z0 + 0.8, s1 = z1 - 4.2, n = def.items.length, pitch = Math.min(0.9, (s1 - s0) / n);
  box(0.75, 0.95, s1 - s0 + 0.4, 0xf4f2ee, back - 0.4, FLOOR + 0.475, (s0 + s1) / 2); block(back - 0.4, (s0 + s1) / 2, 0.42, (s1 - s0) / 2 + 0.2, FLOOR + 1.3);
  box(0.76, 0.05, s1 - s0 + 0.42, def.col, back - 0.4, FLOOR + 0.975, (s0 + s1) / 2);
  ceil.push({ geo: B(0.03, 1.6, s1 - s0 + 0.4), color: 0xffffff, x: back - 0.03, y: FLOOR + 1.85, z: (s0 + s1) / 2 });
  lights.push({ geo: B(0.05, 0.05, s1 - s0), color: 0xffffff, x: back - 0.06, y: FLOOR + 2.62, z: (s0 + s1) / 2 });
  if (def.id !== 'posters') for (const y of [1.75, 2.25]) ceil.push({ geo: B(0.42, 0.03, s1 - s0 + 0.3), color: 0xaaa59b, x: back - 0.24, y: FLOOR + y, z: (s0 + s1) / 2 });   // two upper shelves of stock (evenly lit, or their undersides go olive)
  const products = [], detail = group.userData.detail || group;
  const { show, finish } = productBaker(detail);
  def.items.forEach((item, i) => {
    const z = s0 + (i + 0.5) * pitch, y = FLOOR + 1.0;
    box(0.32, 0.03, Math.min(0.5, pitch * 0.8), 0x2b2f36, back - 0.42, y + 0.015, z);                              // riser
    show(makeOf(item)(), back - 0.42, y + 0.03, z, -Math.PI / 2, 1);
    // the stock on the two shelves above (a grand prix model is many small meshes: the plain little car stands in for it up there)
    const stock = item.look === 'f1' ? LOOK.car(item.c, item.a) : item.stockLook ? LOOK[item.stockLook](item.c, item.a) : makeOf(item);   // (stockLook: boxed models up there, shopmore.js)
    if (def.id !== 'posters') for (const yy of [1.765, 2.265]) show(stock(), back - 0.24, FLOOR + yy, z, -Math.PI / 2 + (i % 2 ? 0.3 : -0.3), 0.75);
    products.push({ item, x: back - 1.35, z, y: FLOOR });
  });
  {                                                              // the price rail: every price on one strip along the shelf's edge
    const Lz = n * pitch, cw = 4096, chh = 64, c = document.createElement('canvas'); c.width = cw; c.height = chh;
    const g2 = c.getContext('2d'); g2.fillStyle = '#ffffff'; g2.fillRect(0, 0, cw, chh);
    g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = 'bold 44px "Segoe UI", Verdana, sans-serif';
    def.items.forEach((item, i) => { g2.fillStyle = item.price ? '#17181b' : '#c8102e'; g2.fillText(item.price ? String(item.price) : 'FREE', (i + 0.5) / n * cw, chh / 2 + 2); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const rail = new THREE.Mesh(new THREE.PlaneGeometry(Lz, Lz * chh / cw * 1.0), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    rail.scale.y = 0.11 / (Lz * chh / cw); rail.position.set(back - 0.785, FLOOR + 0.93, s0 + Lz / 2); rail.rotation.y = -Math.PI / 2; detail.add(rail);
  }
  finish();
  if (def.id === 'posters') posterWalls(def, { x0, back, z0, z1, s0, s1 }, host, detail);
  // the counter and the till at the far end, with the apple-shaped pay pad
  const tz = z1 - 2.4, tx = x1 - 2.6;
  box(1.9, 1.0, 0.75, 0xf4f2ee, tx, FLOOR + 0.5, tz); box(1.95, 0.05, 0.8, 0x2b2f36, tx, FLOOR + 1.03, tz); box(1.9, 0.5, 0.04, def.col, tx, FLOOR + 0.6, tz - 0.39);
  block(tx, tz, 1.0, 0.45, FLOOR + 1.2);
  box(0.36, 0.26, 0.3, 0x23262a, tx + 0.45, FLOOR + 1.2, tz + 0.05); lights.push({ geo: B(0.3, 0.2, 0.02), color: 0x9fe6ff, x: tx + 0.45, y: FLOOR + 1.22, z: tz - 0.11 });   // till screen
  host.P(new THREE.SphereGeometry(0.075, 16, 12), 0xc8ccd0, tx - 0.35, FLOOR + 1.12, tz - 0.12);                    // the pay pad: an apple (a plain one, with a leaf)
  host.P(B(0.012, 0.05, 0.012), 0x6e4a2f, tx - 0.35, FLOOR + 1.215, tz - 0.12); host.P(B(0.05, 0.012, 0.03), 0x2e9e4f, tx - 0.325, FLOOR + 1.235, tz - 0.12, 0.5);
  box(0.16, 0.04, 0.16, 0x17181b, tx - 0.35, FLOOR + 1.065, tz - 0.12);
  sign(group, 'PAY HERE', '#17181b', '#ffffff', 1.5, 0.32, tx, FLOOR + 2.55, tz - 0.4, 0, { lit: true, px: 512, sub: 'coins · apple pay · cards' });
  box(0.04, 1.2, 0.04, 0x4a4f57, tx - 0.7, FLOOR + 1.95, tz - 0.4); box(0.04, 1.2, 0.04, 0x4a4f57, tx + 0.7, FLOOR + 1.95, tz - 0.4);
  // the clerk behind the counter
  const rig = makeRig(); dressRig(rig, { shirt: def.clerk, pants: 0x232a3a, skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][def.name.length % 4], hair: [0x1a1a1e, 0x6b3a1e, 0x3a2a1c][def.name.length % 3], shoes: 0x1c1c20, shortSleeve: true });
  rig.root.scale.setScalar(0.63); const ch = new THREE.Group(); ch.add(rig.root); ch.position.set(tx, FLOOR, tz + 0.95); ch.rotation.y = Math.PI; animateHuman(rig, { speed: 0 }, 0); detail.add(ch);
  // the train shop's display stand: a long plinth over the shelf where the train you are looking at is shown
  let stand = null;
  if (def.trains) { box(0.5, 0.06, 5.2, 0x2b2f36, back - 0.3, FLOOR + 2.78, zc - 1.5); stand = { x: back - 0.3, y: FLOOR + 2.81, z: zc - 1.5, len: 4.8 }; }
  return { def, products, till: { x: tx, z: tz - 1.3 }, stand, center: { x: xc, z: zc }, half: w / 2 + 3, clerk: { rig } };
}


// Poster size options for all posters (Small / Medium / Large / Huge)


// ------------------------------------------------------------------ the cart and the checkout
// api: { toast, getCoins, addCoins, promoOn(), applyPromo(code), give(itemId) (into the backpack), owns(itemId),
//        buyTrain(rosterId) -> true if newly unlocked, trainOwned(rosterId), onPaid(total, n) }
export function createShopping(api) {
  let cart = [], store = null, panel = null, hud = null;
  let points = 0; try { points = +(localStorage.getItem('tcnm_points') || 0); } catch (e) { /* none */ }
  const price = (x) => (api.promoOn() ? 0 : isFerrariThing(x) ? ferrariPrice(x.price) : x.price);   // (10% off Rosso Racing things with the Rosso Racing UniCredit Card, ferraricard.js)
  const total = () => cart.reduce((s, x) => s + price(x), 0);
  const tag = (x) => (price(x) ? price(x) + '🪙' : 'FREE');
  function rewardLine(n = 0) {
    const nx = nextReward(points), after = points + n;
    if (!nx) return `⭐ Rewards: ${points} points · Platinum, the top level!`;
    return after >= nx.at ? `⭐ Rewards: paying for these gets you to ${nx.tier}: a free ${nx.item.name}!` : `⭐ Rewards: ${points} points · ${nx.at - after} more thing${nx.at - after > 1 ? 's' : ''} to ${nx.tier} (a free ${nx.item.name})`;
  }
  function showHud() {
    if (!hud) { hud = document.createElement('div'); hud.style.cssText = 'position:fixed;top:84px;right:14px;z-index:40;background:rgba(12,20,30,.86);color:#fff;font:600 13px "Segoe UI",Verdana,sans-serif;padding:10px 12px;border-radius:12px;border:2px solid rgba(255,210,59,.7);max-width:260px;display:none'; document.body.appendChild(hud); }
    if (!cart.length) { hud.style.display = 'none'; return; }
    hud.style.display = 'block';
    hud.innerHTML = `<div style="font-size:14px;margin-bottom:4px">🛒 ${store ? store.name : 'Cart'}</div>` + cart.slice(-6).map((x) => `<div style="opacity:.9">${x.emoji} ${x.name} <span style="float:right;margin-left:10px">${tag(x)}</span></div>`).join('') +
      (cart.length > 6 ? `<div style="opacity:.6">…and ${cart.length - 6} more</div>` : '') + `<div style="border-top:1px solid rgba(255,255,255,.25);margin-top:6px;padding-top:5px">${cart.length} item${cart.length > 1 ? 's' : ''} · <b>${total() ? total() + '🪙' : 'FREE'}</b><br><span style="opacity:.7">Pay at the counter by the PAY HERE sign.</span><br><span style="color:#ffd23b;font-size:12px">${rewardLine(cart.length)}</span></div>`;
  }
  function add(item, def) {
    if (store && store.id !== def.id && cart.length) { api.toast(`🛒 Pay for your things at ${store.name} first, or walk away to put them back.`, 4500); return; }
    if (item.train && api.trainOwned(item.train)) { api.toast(`🚂 You already own the ${item.name}.`, 3500); return; }
    if (item.train && cart.some((x) => x.id === item.id)) { api.toast('🚂 That train is already in your cart.', 3000); return; }
    if (item.train && cart.filter((x) => x.train).length >= 10) { api.toast('🚂 Ten trains is the most you can buy in one go.', 3500); return; }
    if (item.card && (api.owns(item.id) || cart.some((x) => x.id === item.id))) { api.toast('💳 You already have that card.', 3000); return; }
    if (item.pass && (api.owns(item.id) || cart.some((x) => x.id === item.id))) { api.toast('🎫 You already have the All-Lounge Pass. Every lounge door opens for you.', 3500); return; }
    if (cart.length >= 30) { api.toast('🛒 Your cart is full. Pay for these first.', 3000); return; }
    // Posters: offer 4 sizes before adding to cart
    if (item.look === 'poster' && !item.size) {
      showPosterSizes(item, def);
      return;
    }
    if (api.stock) { const no = api.stock(item, cart); if (no) { api.toast(no, 6500); return; } }      // out of stock: the material's ship is late (supplyworks.js)
    store = def; cart.push(item); showHud();
    const off = !api.promoOn() && isFerrariThing(item) && price(item) < item.price ? ' · 10% off with your Rosso Racing UniCredit Card' : '';
    api.toast(`🛒 ${item.emoji} ${item.name} is in your cart (${tag(item)}${off}). ${cart.length} item${cart.length > 1 ? 's' : ''}.`, 2600);
  }
  function showPosterSizes(item, def) {
    if (panel) panel.remove();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;background:rgba(8,12,20,.78);z-index:260;display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;color:#fff';
    const sizesHtml = POSTER_SIZES.map(s => {
      const priced = Math.round(item.price * s.mult);
      return `<button data-size="${s.key}" style="display:block;width:100%;margin:6px 0;padding:12px;border-radius:10px;border:none;background:#5a2f8f;color:#fff;font:700 15px inherit;cursor:pointer">${s.name} · ${priced}🪙</button>`;
    }).join('');
    panel.innerHTML = `<div style="background:#1c1c1e;padding:24px 28px;border-radius:18px;min-width:320px;text-align:center;border:1px solid rgba(255,255,255,.1)">
      <div style="font-size:22px;font-weight:700;margin-bottom:6px">${item.emoji} ${item.name}</div>
      <div style="opacity:.7;margin-bottom:14px">Choose a size</div>
      ${sizesHtml}
      <button data-cancel style="margin-top:10px;padding:8px 16px;border-radius:8px;border:none;background:#333;color:#fff;cursor:pointer">Cancel</button>
    </div>`;
    document.body.appendChild(panel);
    panel.querySelectorAll('[data-size]').forEach(b => {
      b.onclick = () => {
        const key = b.dataset.size;
        const sz = POSTER_SIZES.find(s => s.key === key);
        const sized = {
          ...item,
          id: item.id + '_' + key,
          name: item.name + ' (' + sz.name + ')',
          price: Math.round(item.price * sz.mult),
          size: key,
          scale: sz.scale,
        };
        closePanel();
        add(sized, def);  // re-enter with sized version
      };
    });
    panel.querySelector('[data-cancel]').onclick = closePanel;
  }
  function setSupply(h) { api.stock = h.stock; api.onBought = h.onBought; }
  function clear(why) { if (cart.length && why) api.toast(why, 4000); cart = []; store = null; showHud(); closePanel(); }
  function closePanel() { if (panel) { panel.remove(); panel = null; } }
  function pay(method) {
    const t = total();
    if (t > api.getCoins()) { api.toast(`🪙 You need ${t - api.getCoins()} more coins. Take something out, or use a promo code.`, 4500); return; }
    if (t) api.addCoins(-t);
    // track card spending for cooldown rooms
    if (method && method.includes("Blue Card")) { try { const s = +(localStorage.getItem("tcnm_visa_spent") || 0) + t; localStorage.setItem("tcnm_visa_spent", s); } catch(e){} }
    if (store && store.sponsor) { try { const k = 'tcnm_sponsor_spent_' + store.sponsor; localStorage.setItem(k, String(+(localStorage.getItem(k) || 0) + t)); } catch (e) { /* this visit only */ } }   // (the gold lanes: cota-sponsor-zones.js)
    if (method && method.includes("Green Card")) { try { const s = +(localStorage.getItem("tcnm_amex_spent") || 0) + t; localStorage.setItem("tcnm_amex_spent", s); } catch(e){} }
    let trains = 0;
    for (const x of cart) { if (x.train) { if (api.buyTrain(x.train)) trains++; } api.give(x.id); for (const g of x.gives || []) api.give(g.id || g); }   // (gives: a pack's cars, each one in the backpack too)
    const before = points; points += cart.length; try { localStorage.setItem('tcnm_points', points); } catch (e) { /* this visit only */ }
    const won = REWARDS.filter((r) => before < r.at && points >= r.at);
    api.toast(`✅ Paid${t ? ' ' + t + '🪙' : ''} with ${method}. ${cart.length} thing${cart.length > 1 ? 's are' : ' is'} in your backpack (press 1).${trains ? ` 🚂 ${trains} new train${trains > 1 ? 's' : ''}: spawn from any yellow circle.` : ''}`, 7000);
    if (api.onBought) api.onBought(cart);
    if (api.onPaid) api.onPaid(t, cart.length);
    won.forEach((r, k) => setTimeout(() => {
      api.give(r.item.id); if (r.coins) api.addCoins(r.coins);
      api.toast(`⭐ REWARDS ${r.tier.toUpperCase()}! You have bought ${r.at} things. Here is a ${r.item.emoji} ${r.item.name}${r.coins ? ` and ${r.coins}🪙` : ''}: it is in your backpack, and nobody sells it.`, 9000);
      if (api.onReward) api.onReward(r);
    }, 7200 + k * 9200));
    cart = []; store = null; showHud(); closePanel();
  }
  function openCheckout(def, cards) {
    if (!cart.length) { api.toast(`🛍️ ${def.name}: ${def.blurb} Walk along the shelf and press E to put things in your cart.`, 5500); return; }
    if (store && store.id !== def.id) { api.toast(`🛒 These things are from ${store.name}. Pay there.`, 4000); return; }
    closePanel();
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;inset:0;z-index:260;background:rgba(8,12,20,.72);display:flex;align-items:center;justify-content:center;font-family:"Segoe UI",Verdana,sans-serif;color:#fff';
    const stop = (e) => e.stopPropagation();
    for (const ev of ['keydown', 'keyup', 'keypress', 'pointerdown', 'mousedown', 'wheel']) panel.addEventListener(ev, stop);
    const render = () => {
      const t = total(), btn = 'margin:4px;padding:10px 14px;border-radius:10px;border:0;font:700 14px inherit;cursor:pointer';
      panel.innerHTML = `<div style="background:#1c1c1e;padding:22px 26px;border-radius:18px;min-width:380px;max-width:480px;max-height:86vh;overflow:auto;border:1px solid rgba(255,255,255,.1)">
        <div style="font-size:20px;font-weight:700;margin-bottom:2px">🧾 ${def.name}</div><div style="opacity:.6;font-size:13px;margin-bottom:10px">Checkout</div>
        ${cart.map((x, i) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:3px 0;font-size:14px"><span>${x.emoji} ${x.name}</span><span>${tag(x)} <a data-rm="${i}" style="color:#ff8a80;cursor:pointer;margin-left:6px">✕</a></span></div>`).join('')}
        <div style="border-top:1px solid rgba(255,255,255,.2);margin:10px 0 8px;padding-top:8px;font-size:17px;font-weight:700;display:flex;justify-content:space-between"><span>Total</span><span>${t ? t + '🪙' : 'FREE'}</span></div>
        <div style="font-size:13px;margin-bottom:6px;color:#ffd23b">${rewardLine(cart.length)}</div>
        <div style="font-size:13px;opacity:.75;margin-bottom:8px">You have ${api.getCoins()}🪙${api.promoOn() ? ' · promo code is on: everything is free' : ''}</div>
        ${api.promoOn() ? '' : `<div style="margin-bottom:10px"><input data-promo placeholder="Promo code" style="padding:8px 10px;border-radius:8px;border:1px solid #555;background:#111;color:#fff;font:14px inherit;width:150px"> <button data-apply style="${btn};background:#444;color:#fff">Apply</button></div>`}
        <div style="font-size:13px;opacity:.75">Pay with</div>
        <button data-pay="coins" style="${btn};background:#f2c12e;color:#17181b">🪙 Coins</button>
        <button data-pay="Phone Pay" style="${btn};background:#fff;color:#17181b">🍏 Phone Pay</button>
        ${cards.map((c) => `<button data-pay="your ${c.name}" style="${btn};background:#${c.c.toString(16).padStart(6, '0')};color:#fff;text-shadow:0 1px 2px #000">💳 ${c.name}</button>`).join('')}
        ${cards.length ? '' : '<div style="font-size:12px;opacity:.55;margin-top:4px">Get a credit card at the Card Desk and it shows up here.</div>'}
        <div style="margin-top:12px"><button data-close style="${btn};background:#333;color:#fff">Keep shopping</button></div></div>`;
      panel.querySelectorAll('[data-rm]').forEach((a) => a.onclick = () => { cart.splice(+a.dataset.rm, 1); showHud(); if (!cart.length) { store = null; closePanel(); } else render(); });
      panel.querySelectorAll('[data-pay]').forEach((b) => b.onclick = () => pay(b.dataset.pay));
      const ap = panel.querySelector('[data-apply]'); if (ap) ap.onclick = () => { api.applyPromo(panel.querySelector('[data-promo]').value); showHud(); render(); };
      panel.querySelector('[data-close]').onclick = closePanel;
    };
    render();
    document.body.appendChild(panel);
  }
  return {
    add, clear, setSupply, openCheckout, pay, price, tag,
    get cart() { return cart; }, get store() { return store; }, get points() { return points; }, rewardLine, get open() { return !!panel; },
    // walked away from the store with things not paid for: they go back on the shelf
    leftStore() { clear('🛒 You left without paying, so the things went back on the shelf.'); },
  };
}
