// shopmore.js — the stores of the Shop Street (B2, under the Lower Level at Galveston Island and Austin: shopstreet.js
// builds them) and a fourth concourse store at San Antonio, Telluride and Aspen. What they sell and how each thing
// looks in the hand and on the shelf. Registered with shop.js (extendShop), so everything here goes in the cart, the
// checkout, the backpack and the wardrobe like the other stores' things.
//
//   F1 STORE            official Formula 1 things with the F1 logo: logo tees and a hoodie (worn when you put them on), caps,
//                       a beanie, a 1:18 car, the trophy, a mug, a flag; every 2026 team's car at 1:18, the safety and
//                       medical cars, a steering wheel replica and a pit board (Dec 2026)
//   FRESH MARKET        fruit, vegetables, bread, dairy, juice
//   LE MANS DIECAST     1:18 models of Le Mans 24 Hours cars, from the Jaguar D-Type to the Rosso Racing 499P
//   TEXAS DIECAST       Texas Highway Patrol, pickups, a METRO bus, an H-E-B truck, a Texas & Pacific steam engine,
//                       a Budget Air jet, the Space Shuttle
//   WILD ANIMALS        die-cast animals on little bases (gfx/animals.js; there are no snakes in this game)
//   TRAVEL ESSENTIALS   pillows, suitcases, adapters, earbuds, sunscreen
//   LONE STAR OUTFITTERS  everyday clothes (no Rosso Racing clothing here): printed tees, hoodie, shorts, sneakers, hats
//   TRAVEL & THREADS    the concourse store at the other three airports: half travel things, half clothes
import * as THREE from 'three';
import { extendShop, shopMesh, HUB_STORES } from './shop.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { animalParts, ANIMALS, lowBall } from './gfx/animals.js';
import { teeCanvas, canvasTex } from './gfx/shopart.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SPH = (r, w = 12) => lowBall(r, w);                       // (THREE.SphereGeometry is at least 728 triangles in this game)
const HALF = Math.PI / 2;
const BLK = 0x17181b, WHT = 0xf4f4f4, F1RED = 0xe10600;
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });

// ------------------------------------------------------------------ how the new things look (about real size)
const fit = new Map();                                           // a road car's size at 1:1, by type (for its display base)
const LOOKS = {
  // a die-cast road or race car: the game's own road car (gfx/roadcar.js) at scale k on a black base
  roadmodel: (c, a, o = {}) => () => {
    const car = buildRoadCar({ type: o.type || 'super', color: c, accent: a ?? null, static: true, lod: true, cabin: false, stripe: o.stripe, number: o.number });
    if (!fit.has(o.type)) { const b = new THREE.Box3().setFromObject(car); fit.set(o.type, { w: b.max.x - b.min.x, l: b.max.z - b.min.z }); }
    const k = o.k ?? 1 / 18, f = fit.get(o.type), g = new THREE.Group();
    car.scale.setScalar(k); car.position.y = 0.014; g.add(car);
    g.add(shopMesh([{ geo: B(f.w * k + 0.03, 0.014, f.l * k + 0.04), color: o.base ?? BLK, y: 0.007 }]));
    return g;
  },
  // a die-cast animal on a little wooden base: about 6 cm for an armadillo to 17 cm for an elephant
  animal: (c, a, o = {}) => () => {
    const kind = o.kind || 'horse', h = ANIMALS[kind].h, s = (0.06 + 0.035 * h) / h;
    const parts = animalParts(kind, o.pose || 0, { lo: true }).map((p) => ({ geo: p.geo.scale(s, s, s).translate(0, 0.012, 0), color: p.color }));
    parts.push({ geo: CY(0.06 + 0.03 * h, 0.065 + 0.03 * h, 0.012, 20), color: 0x6e4a2f, y: 0.006, sz: 1.5 });
    return shopMesh(parts);
  },
  // fresh food: o.kind fruit | berries | bananas | grapes | carrots | bread | melon | broccoli
  produce: (c, a = 0x2e7d46, o = {}) => () => {
    const P = [];
    switch (o.kind) {
      case 'berries': P.push({ geo: B(0.12, 0.05, 0.12), color: 0xdfe8e4, y: 0.025 }); for (let i = 0; i < 16; i++) P.push({ geo: SPH(0.014, 8, 6), color: c, x: -0.04 + (i % 4) * 0.027, y: 0.056, z: -0.04 + (i >> 2) * 0.027 }); break;
      case 'bananas': for (let i = 0; i < 5; i++) P.push({ geo: new THREE.TorusGeometry(0.11, 0.017, 8, 16, 1.3), color: c, x: -0.04 + i * 0.02, y: 0.03 + i * 0.006, rx: HALF, rz: 0.9 + i * 0.05 }); P.push({ geo: CY(0.012, 0.012, 0.04, 8), color: 0x6e5a2a, x: -0.02, y: 0.06, z: -0.1, rx: HALF }); break;
      case 'grapes': for (let i = 0; i < 22; i++) { const r = 0.05 - (i / 22) * 0.04, a2 = i * 2.4; P.push({ geo: SPH(0.016, 8, 6), color: c, x: Math.cos(a2) * r, y: 0.13 - (i / 22) * 0.11, z: Math.sin(a2) * r }); } P.push({ geo: CY(0.004, 0.004, 0.04, 6), color: 0x6e5a2a, y: 0.16 }); break;
      case 'carrots': for (let i = 0; i < 5; i++) { const x = -0.04 + i * 0.02; P.push({ geo: CY(0.016, 0.004, 0.17, 10), color: c, x, y: 0.016, z: 0.02, rx: HALF }); P.push({ geo: CY(0.002, 0.012, 0.06, 6), color: a, x, y: 0.016, z: -0.085, rx: HALF }); } break;
      case 'bread': P.push({ geo: SPH(0.1, 16, 10), color: c, y: 0.045, sx: 0.55, sy: 0.45, sz: 1.2 }); for (let i = -1; i <= 1; i++) P.push({ geo: B(0.07, 0.008, 0.012), color: a, y: 0.088, z: i * 0.05, ry: 0.5 }); break;
      case 'melon': P.push({ geo: SPH(0.11, 18, 12), color: c, y: 0.11, sz: 1.25 }); for (let i = 0; i < 8; i++) P.push({ geo: lowBall(0.1115, 18).scale(0.05, 1, 1.25).rotateY(i * Math.PI / 8), color: a, y: 0.11 });   // the stripes: thin discs whose rims lie on the skin break;
      case 'broccoli': P.push({ geo: CY(0.018, 0.024, 0.08, 10), color: 0x8fbf5a, y: 0.04 }); for (let i = 0; i < 7; i++) { const a2 = i * 0.9; P.push({ geo: new THREE.IcosahedronGeometry(0.035, 1), color: c, x: Math.cos(a2) * (i ? 0.035 : 0), y: 0.1 + (i ? 0 : 0.015), z: Math.sin(a2) * (i ? 0.035 : 0) }); } break;
      default:                                                     // fruit: six in a green tray
        P.push({ geo: B(0.2, 0.03, 0.14), color: 0x2e7d46, y: 0.015 });
        for (let i = 0; i < 6; i++) { const x = -0.065 + (i % 3) * 0.065, z = (i < 3 ? -1 : 1) * 0.033; P.push({ geo: SPH(o.r ?? 0.034, 14, 10), color: c, x, y: 0.06, z }); if (o.stem !== false) P.push({ geo: CY(0.003, 0.003, 0.02, 5), color: 0x5a3a1e, x, y: 0.1, z }); }
    }
    return shopMesh(P);
  },
  // a carry-on suitcase standing up: shell, ribs, the pull handle, wheels
  suitcase: (c, a = 0x2b2f36, o = {}) => () => {
    const k = o.k ?? 1, P = [{ geo: B(0.36 * k, 0.52 * k, 0.22 * k), color: c, y: 0.29 * k }];
    for (const x of [-0.09, 0, 0.09]) P.push({ geo: B(0.02 * k, 0.5 * k, 0.225 * k), color: a, x: x * k, y: 0.29 * k });
    for (const x of [-0.12, 0.12]) { P.push({ geo: CY(0.008 * k, 0.008 * k, 0.2 * k, 8), color: 0x9aa1aa, x: x * k, y: 0.65 * k, z: -0.08 * k }); P.push({ geo: CY(0.025 * k, 0.025 * k, 0.02 * k, 12), color: BLK, x: x * k * 1.25, y: 0.025 * k, z: -0.08 * k, rz: HALF }); }
    P.push({ geo: B(0.26 * k, 0.025 * k, 0.025 * k), color: BLK, y: 0.75 * k, z: -0.08 * k });
    return shopMesh(P);
  },
  neckpillow: (c) => () => shopMesh([{ geo: new THREE.TorusGeometry(0.1, 0.045, 12, 24, 5.0), color: c, y: 0.045, rx: HALF, rz: 2.4 }]),
  umbrella: (c, a = BLK) => () => shopMesh([{ geo: CY(0.035, 0.006, 0.42, 16), color: c, y: 0.33 }, { geo: CY(0.008, 0.008, 0.12, 8), color: a, y: 0.06 }, { geo: new THREE.TorusGeometry(0.03, 0.008, 8, 12, Math.PI), color: a, x: 0.03, y: 0.0, rz: Math.PI }, { geo: B(0.08, 0.01, 0.006), color: a, y: 0.3 }]),
  beanie: (c, a = WHT) => () => shopMesh([{ geo: new THREE.SphereGeometry(0.1, 18, 8, 0, Math.PI * 2, 0, HALF), color: c, y: 0.04, sy: 1.15 }, { geo: CY(0.102, 0.102, 0.05, 18), color: a, y: 0.04 }, { geo: SPH(0.03, 10, 8), color: a, y: 0.165 }]),
  sneakers: (c, a = WHT) => () => shopMesh([-1, 1].flatMap((s) => [
    { geo: B(0.09, 0.025, 0.27), color: a, x: s * 0.06, y: 0.0125 }, { geo: B(0.085, 0.06, 0.2), color: c, x: s * 0.06, y: 0.055, z: -0.03 },
    { geo: SPH(0.045, 12, 8), color: c, x: s * 0.06, y: 0.05, z: 0.085, sy: 0.7, sz: 1.1 }, { geo: B(0.07, 0.006, 0.1), color: a, x: s * 0.06, y: 0.088, z: 0.02 },
  ])),
  shorts: (c, a = WHT) => () => shopMesh([{ geo: B(0.32, 0.26, 0.04), color: c, y: 0.14 }, { geo: B(0.32, 0.03, 0.044), color: a, y: 0.255 }, { geo: B(0.01, 0.16, 0.042), color: 0x000000, y: 0.08 }]),
  socks: (c, a = WHT) => () => shopMesh([-1, 1].flatMap((s) => [{ geo: B(0.07, 0.2, 0.025), color: c, x: s * 0.045, y: 0.14 }, { geo: B(0.07, 0.06, 0.1), color: c, x: s * 0.045, y: 0.03, z: 0.04 }, { geo: B(0.072, 0.03, 0.027), color: a, x: s * 0.045, y: 0.23 }])),
  shades: (c = BLK, a = 0x2b2f36) => () => shopMesh([...[-1, 1].map((s) => ({ geo: CY(0.026, 0.026, 0.006, 16), color: a, x: s * 0.034, y: 0.04, rx: HALF })), { geo: B(0.02, 0.006, 0.006), color: c, y: 0.05 },
    ...[-1, 1].map((s) => ({ geo: B(0.005, 0.006, 0.13), color: c, x: s * 0.062, y: 0.05, z: -0.065 })), { geo: B(0.15, 0.03, 0.14), color: 0xf4f2ee, y: 0.012, z: -0.04 }]),
  // an F1 steering wheel replica on a little stand: the carbon body, two grips, the screen, coloured buttons and rotaries
  f1wheel: (c = 0x1d2024, a = F1RED) => () => {
    const y = 0.15, P = [{ geo: B(0.14, 0.012, 0.09), color: BLK, y: 0.006 }, { geo: CY(0.008, 0.008, 0.08, 8), color: 0x9aa1aa, y: 0.05, z: -0.01 },
      { geo: B(0.2, 0.11, 0.035), color: c, y }, { geo: B(0.12, 0.035, 0.036), color: c, y: y - 0.065 }];
    for (const s of [-1, 1]) P.push({ geo: B(0.045, 0.14, 0.05), color: BLK, x: s * 0.12, y: y - 0.01 }, { geo: B(0.05, 0.08, 0.008), color: 0x3a3d42, x: s * 0.07, y, z: -0.024 });
    P.push({ geo: B(0.09, 0.045, 0.004), color: 0x2b6fd6, y: y + 0.025, z: 0.019 }, { geo: B(0.1, 0.008, 0.004), color: a, y: y + 0.053, z: 0.019 });
    [[-0.07, 0.03, a], [0.07, 0.03, 0xf2c12e], [-0.07, -0.01, 0x1f78d1], [0.07, -0.01, 0x2e9e4f], [-0.03, -0.035, WHT], [0.03, -0.035, 0xf28c1e]].forEach(([x, dy, col]) => P.push({ geo: CY(0.009, 0.009, 0.008, 12), color: col, x, y: y + dy, z: 0.02, rx: HALF }));
    for (const x of [-0.035, 0.035]) P.push({ geo: CY(0.012, 0.012, 0.012, 14), color: 0xc8ccd0, x, y: y - 0.025, z: 0.022, rx: HALF });
    return shopMesh(P);
  },
  // a pit board on its stand: a black board with yellow number strips, as held over the pit wall
  pitboard: (c = BLK, a = 0xf2c12e) => () => {
    const P = [{ geo: B(0.2, 0.014, 0.1), color: BLK, y: 0.007 }, { geo: CY(0.008, 0.008, 0.2, 8), color: 0x9aa1aa, y: 0.1 }, { geo: B(0.3, 0.38, 0.016), color: c, y: 0.39 }, { geo: B(0.32, 0.4, 0.012), color: 0x9aa1aa, y: 0.39, z: -0.006 }];
    [0.52, 0.44, 0.36, 0.28].forEach((yy, i) => P.push({ geo: B(i === 1 ? 0.12 : 0.24, 0.055, 0.02), color: i === 0 ? WHT : a, x: i === 1 ? -0.06 : 0, y: yy }));
    P.push({ geo: B(0.08, 0.055, 0.02), color: 0xc8102e, x: 0.08, y: 0.44 });
    return shopMesh(P);
  },
  shuttle: (c = WHT, a = BLK) => () => {                       // the Space Shuttle orbiter, 1:200
    const P = [{ geo: CY(0.024, 0.024, 0.16, 16), color: c, y: 0.04, z: -0.01, rx: HALF }, { geo: CY(0.0, 0.024, 0.05, 16), color: a, y: 0.04, z: 0.095, rx: HALF },
      { geo: B(0.13, 0.008, 0.09), color: c, y: 0.022, z: -0.045 }, { geo: B(0.07, 0.008, 0.06), color: a, y: 0.021, z: -0.05 }, { geo: B(0.006, 0.07, 0.045), color: c, y: 0.085, z: -0.07 }];
    for (const x of [-0.012, 0.012, 0]) P.push({ geo: CY(0.008, 0.01, 0.02, 10), color: 0x6e7177, x, y: x ? 0.03 : 0.05, z: -0.1, rx: HALF });
    P.push({ geo: CY(0.004, 0.004, 0.03, 6), color: 0x9aa1aa, y: 0.015, z: -0.01 }, { geo: B(0.08, 0.006, 0.06), color: 0x17181b, y: 0.003, z: -0.01 });
    return shopMesh(P);
  },
};

// ------------------------------------------------------------------ the stores
const printed = (name, emoji, price, base, accent, print, extra = {}) => {   // a tee or hoodie with its own print, worn as it is
  const key = 'tee:' + slug(name), draw = () => teeCanvas({ base, accent, ...print });
  return it(name, emoji, price, 'shirt', base, accent ?? base, { o: { print: () => canvasTex(key, draw) }, printCanvas: draw, ...extra });
};
const roadModel = (name, price, type, c, a, k, extra = {}, sub) => it(name, '🚗', price, 'roadmodel', c, a, { o: { type, k, stripe: extra.stripe, number: extra.number }, sub, stockLook: 'box' });   // (boxed on the upper shelves)
const lemans = (car, num, year, type, c, stripe, a, sub) => roadModel(`${car} #${num} 1:18`, 45, type, c, a ?? null, 1 / 18, { stripe, number: type === 'hypercar' ? num : undefined }, sub || `Le Mans 24 Hours · ${year}`);
const animal = (kind, price) => it(`${ANIMALS[kind].name} Die-Cast`, { longhorn: '🐂', bison: '🦬', horse: '🐎', zebra: '🦓', elephant: '🐘', giraffe: '🦒', lion: '🦁', tiger: '🐅', grizzly: '🐻', polar: '🐻‍❄️', moose: '🫎', deer: '🦌', rhino: '🦏', hippo: '🦛', wolf: '🐺', goat: '🐐', camel: '🐫', armadillo: '🦔' }[kind] || '🐾', price, 'animal', 0x6e4a2f, 0x6e4a2f, { o: { kind }, sub: 'Die-cast animal · hand painted' });

export const SHOP_STREET = {
  f1: { id: 'f1store', name: 'F1 STORE', col: 0x15151e, fg: '#ffffff', clerk: F1RED, f1logo: true,
    blurb: 'The official Formula 1 store: logo tees and a hoodie you can wear, caps, a model car and the trophy.',
    items: [
      printed('F1 Logo Tee · Black', '👕', 25, BLK, null, { logo: true, sub: 'Formula 1' }), printed('F1 Logo Tee · White', '👕', 25, WHT, null, { logo: true, sub: 'Formula 1' }),
      printed('F1 Logo Tee · Red', '👕', 25, 0xc8102e, null, { logo: true, logoColor: '#ffffff', sub: 'Formula 1' }), printed('F1 United States Grand Prix Tee', '👕', 28, 0x1c3d82, 0xc8102e, { logo: true, title: 'United States GP', sub: 'Austin · Texas' }),
      printed('F1 Logo Hoodie', '🧥', 45, 0x2b2d31, F1RED, { logo: true, title: 'Formula 1', sub: 'Official merchandise' }),
      it('F1 Logo Cap · Black', '🧢', 18, 'f1cap', BLK, F1RED), it('F1 Logo Cap · Red', '🧢', 18, 'f1cap', F1RED, WHT), it('F1 Logo Cap · White', '🧢', 18, 'f1cap', WHT, F1RED),
      it('F1 Beanie', '🧶', 15, 'beanie', BLK, F1RED), it('F1 Show Car 1:18', '🏎️', 60, 'f1', BLK, F1RED, { o: { style: 1, number: 1, helmet: F1RED }, sub: 'Formula 1 show car · 1:18' }),
      it('F1 World Champion Trophy Replica', '🏆', 70, 'trophy', 0xc9ced4, BLK), it('F1 Logo Mug', '☕', 10, 'mug', BLK, F1RED), it('F1 Water Bottle', '💧', 12, 'bottle', F1RED, WHT),
      it('F1 Logo Flag', '🏁', 12, 'flag', BLK, F1RED), it('F1 Backpack', '🎒', 35, 'bag', BLK, F1RED), it('F1 Umbrella', '☂️', 20, 'umbrella', F1RED, BLK),
      // (added Dec 2026: more to collect) every 2026 team's car at 1:18, the safety and medical cars, a steering wheel, a pit board
      ...TEAMS.map((t) => it(`${t.name} ${t.car} 1:18 Model`, '🏎️', 55, 'f1', t.c[0], t.c[1], { o: { style: t.style, number: t.drivers[0][2], helmet: t.helmet, size: 14 / 18 }, sub: `Formula 1 2026 · ${t.name} · 1:18` })),
      roadModel('F1 Safety Car 1:18 · British Green', 45, 'super', 0x00594f, 0xcedc00, 1 / 18, { stripe: 0xcedc00 }, 'Official F1 Safety Car'),
      roadModel('F1 Medical Car 1:18 · Silver Arrow-AMG', 40, 'suv', 0xc8ccd0, 0xd40000, 1 / 18, { stripe: 0xd40000 }, 'Official F1 Medical Car'),
      it('F1 Steering Wheel Replica', '🎮', 90, 'f1wheel', 0x1d2024, F1RED, { sub: 'Formula 1 · full size, on a stand' }), it('F1 Pit Board', '🪧', 20, 'pitboard', BLK, 0xf2c12e, { sub: 'Formula 1 · pit wall board' }),
    ] },
  fresh: { id: 'freshmarket', name: 'FRESH MARKET', col: 0x2e7d46, fg: '#ffffff', clerk: 0x2e7d46,
    blurb: 'Fresh fruit, vegetables, bread and cold drinks for the trip.',
    items: [
      it('Red Apples (6)', '🍎', 4, 'produce', 0xc8102e, 0x2e7d46, { o: { kind: 'fruit' } }), it('Oranges (6)', '🍊', 4, 'produce', 0xf28c1e, 0x2e7d46, { o: { kind: 'fruit', r: 0.036, stem: false } }),
      it('Peaches (6)', '🍑', 5, 'produce', 0xf5a46b, 0x2e7d46, { o: { kind: 'fruit', r: 0.035 } }), it('Lemons (6)', '🍋', 3, 'produce', 0xf2e14e, 0x2e7d46, { o: { kind: 'fruit', r: 0.03, stem: false } }),
      it('Bananas', '🍌', 2, 'produce', 0xf2d23a, 0x2e7d46, { o: { kind: 'bananas' } }), it('Strawberries', '🍓', 4, 'produce', 0xd4141e, 0x2e7d46, { o: { kind: 'berries' } }),
      it('Blueberries', '🫐', 4, 'produce', 0x3a4a8a, 0x2e7d46, { o: { kind: 'berries' } }), it('Green Grapes', '🍇', 4, 'produce', 0x9cc94a, 0x2e7d46, { o: { kind: 'grapes' } }),
      it('Watermelon', '🍉', 6, 'produce', 0x2e7d46, 0x9cc94a, { o: { kind: 'melon' } }), it('Carrots', '🥕', 2, 'produce', 0xf27a1e, 0x3f9a3a, { o: { kind: 'carrots' } }),
      it('Broccoli', '🥦', 2, 'produce', 0x3f7d3a, 0x3f7d3a, { o: { kind: 'broccoli' } }), it('Fresh Bread Loaf', '🍞', 4, 'produce', 0xc98d4a, 0xf2d6a8, { o: { kind: 'bread' } }),
      it('Cold Milk', '🥛', 2, 'bottle', WHT, 0x1f78d1), it('Fresh Orange Juice', '🧃', 3, 'bottle', 0xf28c1e, WHT), it('Fruit Cup', '🍨', 4, 'cup', 0xf2a6b6, WHT), it('Turkey Sandwich', '🥪', 6, 'box', 0xf2efe6, 0x2e7d46),
    ] },
  lemans: { id: 'lemansdiecast', name: 'LE MANS DIECAST', col: 0x1c3d82, fg: '#ffffff', clerk: 0x1c3d82,
    blurb: 'Models of the cars that won and raced the Le Mans 24 Hours, 1:18.',
    items: [
      lemans('Rosso Racing 499P', 51, '2023 winner', 'hypercar', 0xd40000, 0xf2d000), lemans('Rosso Racing 499P', 50, '2024 winner', 'hypercar', 0xd40000, WHT), lemans('Rosso Racing 499P', 83, '2025 winner · AF Corse', 'hypercar', 0xf2c400, 0xd40000),
      lemans('Toyota GR010 Hybrid', 8, '2022 winner', 'hypercar', WHT, 0xd40000, BLK), lemans('Porsche 919 Hybrid', 2, '2017 winner', 'hypercar', WHT, 0xd4141e), lemans('Porsche 963', 6, 'Hypercar', 'hypercar', WHT, BLK, 0xd40000),
      lemans('Luxury American V-Series.R', 2, 'Hypercar', 'hypercar', BLK, 0xf2c12e), lemans('Peugeot 9X8', 93, 'Hypercar', 'hypercar', 0x3a3d42, 0xb6e000), lemans('Corvette C8.R', 3, 'GT class winner', 'super', 0xf2c400, BLK),
      lemans('Porsche 917K Gulf', 20, '1970–71', 'super', 0x8fc3e8, 0xf47c20), lemans('Mazda 787B', 55, '1991 winner', 'hypercar', 0xf47c20, 0x2e9e4f), lemans('Ford GT40 Mk II', 2, '1966 winner', 'super', BLK, 0xc8ccd0),
      lemans('Jaguar D-Type', 6, '1955 winner', 'roadster', 0x0f4d32, WHT),
      lemans('BMW M Hybrid V8', 20, 'Hypercar', 'hypercar', WHT, 0x1c69d4, 0xd4141e), lemans('Lamborghini SC63', 63, 'Hypercar', 'hypercar', 0x8cc63f, BLK),
      lemans('German Luxury R10 TDI', 8, '2006 winner', 'hypercar', 0xc8ccd0, 0xd4141e, BLK), lemans('Peugeot 908 HDi FAP', 9, '2009 winner', 'hypercar', 0x3a3d42, WHT),
      lemans('Ford GT', 68, '2016 GT class winner', 'super', 0x1c3d82, WHT), lemans('Porsche 911 GT1-98', 26, '1998 winner', 'super', WHT, 0xd4141e),
    ] },
  texas: { id: 'texasdiecast', name: 'TEXAS DIECAST', col: 0xbf0a30, fg: '#ffffff', clerk: 0x002868,
    blurb: 'Texas on wheels (and wings and rails): patrol cars, pickups, a METRO bus, a steam engine and the Space Shuttle.',
    items: [
      roadModel('Texas Highway Patrol Car 1:24', 30, 'police', BLK, WHT, 1 / 24, {}, 'Texas DPS · die-cast'), roadModel('Texas Pickup Truck 1:24', 30, 'pickup', 0x8a1c1c, null, 1 / 24, { stripe: 0xf4f4f4 }, 'Lone Star pickup · die-cast'),
      roadModel('Ranch Pickup 1:24', 28, 'pickup', 0x6e4a2f, null, 1 / 24, {}, 'Hill Country ranch truck'), roadModel('Houston METRO Bus 1:50', 35, 'bus', WHT, 0xc8102e, 1 / 50, { stripe: 0x1c3d82 }, 'METRO · Houston'),
      roadModel('H-E-B Delivery Truck 1:50', 30, 'truck', 0xd6261e, WHT, 1 / 50, {}, 'H-E-B · Texas grocery'), roadModel('Austin Taxi 1:24', 25, 'taxi', 0xf2c400, BLK, 1 / 24, {}, 'Austin cab'),
      roadModel('Houston Fire Engine 1:50', 35, 'truck', 0xc8102e, WHT, 1 / 50, { stripe: 0xf4f4f4 }, 'Houston Fire Department'), roadModel('Galveston Beach Patrol SUV 1:24', 28, 'suv', WHT, 0xf2c12e, 1 / 24, { stripe: 0x1f78d1 }, 'Galveston Island Beach Patrol'),
      it('Texas & Pacific No. 610 HO Model', '🚂', 60, 'loco', 0x23262a, BLK, { sub: 'Texas steam · 2-10-4 · HO scale' }), it('Texas Eagle HO Model', '🚆', 50, 'loco', 0x1c3d82, 0xc8ccd0, { sub: 'National Passenger Texas Eagle · HO scale' }),
      it('Budget Air Airlines 737 1:200', '✈️', 25, 'plane', 0x304cb2, 0xf9b612, { sub: 'Budget Air · Dallas Love Field' }), it('Space Shuttle 1:200', '🚀', 40, 'shuttle', WHT, BLK, { sub: 'Johnson Space Center · Houston' }),
      roadModel('Volt Motors Cybertruck 1:24', 35, 'angular', 0xc0c4c8, null, 1 / 24, {}, 'Built in Austin · Giga Texas'), roadModel('Volt Motors Cybercab 1:24', 30, 'cybercab', 0xc0c4c8, null, 1 / 24, {}, 'The Austin robotaxi'),
      roadModel('Volt Motors Model Y 1:24', 28, 'electric', WHT, null, 1 / 24, {}, 'Made at Giga Texas'), roadModel('Texas School Bus 1:50', 25, 'bus', 0xf2b800, BLK, 1 / 50, { stripe: BLK }, 'Yellow school bus'),
      roadModel('Dallas Police Car 1:24', 28, 'police', 0x1c3d82, WHT, 1 / 24, {}, 'Dallas Police · die-cast'), it('Western Railroad Big Boy HO Model', '🚂', 70, 'loco', 0x23262a, 0xd9b13b, { sub: 'Western Railroad 4014 · HO scale' }),
      it('American Airlines 787 1:200', '✈️', 30, 'plane', 0xc8ccd0, 0xc8102e, { sub: 'American Airlines · Dallas/Fort Worth' }),
    ] },
  animals: { id: 'animaldiecast', name: 'WILD ANIMALS DIECAST', col: 0x6e4a2f, fg: '#f2e6c8', clerk: 0x2e7d46,
    blurb: 'Die-cast animals from Texas, the mountains and the savanna, hand painted.',
    items: ['longhorn', 'bison', 'armadillo', 'horse', 'elephant', 'giraffe', 'lion', 'tiger', 'zebra', 'rhino', 'hippo', 'grizzly', 'polar', 'moose', 'deer', 'wolf', 'goat', 'camel']
      .map((k) => animal(k, { elephant: 14, giraffe: 14, longhorn: 12, bison: 12, armadillo: 8 }[k] || 10)) },
  travel: { id: 'travelessentials', name: 'TRAVEL ESSENTIALS', col: 0x1f78d1, fg: '#ffffff', clerk: 0x1f78d1,
    blurb: 'Everything you forgot to pack.',
    items: [
      it('Neck Pillow · Blue', '😴', 15, 'neckpillow', 0x1f78d1), it('Neck Pillow · Grey', '😴', 15, 'neckpillow', 0x8a8f96), it('Rolling Carry-On', '🧳', 60, 'suitcase', 0x1d2738, 0x2b2f36),
      it('Kids\' Ride-On Suitcase', '🧳', 40, 'suitcase', 0xff6fb5, 0xf2c12e, { o: { k: 0.8 } }), it('Sleep Mask', '😴', 5, 'box', 0x1d2738, 0x6e7aa8), it('Luggage Tag', '🏷️', 4, 'card', 0xf2c12e, BLK),
      it('Passport Holder', '🛂', 10, 'book', 0x1c3d82, 0xd9b13b), it('Travel Adapter', '🔌', 15, 'box', WHT, 0x1f78d1), it('Wireless Earbuds', '🎧', 40, 'box', WHT, 0xdfe2e6),
      it('Toothbrush Kit', '🪥', 5, 'bag', 0x9fd8f0, WHT), it('Sunscreen', '🧴', 8, 'bottle', 0xf2c12e, 0xff7a00), it('Travel Umbrella', '☂️', 15, 'umbrella', 0x1d2738, BLK),
      it('Refillable Water Bottle', '💧', 12, 'bottle', 0x20a090, WHT), it('Lip Balm', '💄', 3, 'can', 0x9fd8f0, WHT),
    ] },
  clothes: { id: 'lonestaroutfitters', name: 'LONE STAR OUTFITTERS', col: 0x002868, fg: '#ffffff', clerk: 0xbf0a30,
    blurb: 'Everyday clothes for the trip: tees, a hoodie, shorts, sneakers and hats.',
    items: [
      printed('Texas Star Tee', '👕', 20, 0x002868, 0xbf0a30, { star: true, title: 'Texas', sub: 'The Lone Star State' }), printed('Galveston Beach Tee', '👕', 20, 0x36b3a8, null, { title: 'Galveston', sub: 'Island beach · Texas' }),
      printed('Austin City Tee', '👕', 20, 0xf2932e, null, { title: 'Austin', sub: 'Live music capital' }), printed('Houston Space City Tee', '👕', 20, 0x1d2738, 0xf2932e, { title: 'Space City', sub: 'Houston · Texas' }),
      printed('Plain Tee · Green', '👕', 12, 0x2e7d46, null, {}), printed('Lone Star Hoodie', '🧥', 35, 0x8a8f96, null, { star: true, title: 'Lone Star', sub: 'Outfitters' }),
      printed('Denim Jacket', '🧥', 45, 0x3a5a8a, null, { sub: 'Lone Star Outfitters' }), it('Cargo Shorts', '🩳', 18, 'shorts', 0x8a7a5a, 0x6e5f44), it('Sports Socks (2)', '🧦', 6, 'socks', WHT, 0x1f78d1),
      it('Running Sneakers', '👟', 50, 'sneakers', 0x1f78d1, WHT), it('Baseball Cap · Navy', '🧢', 15, 'cap', 0x002868, WHT), it('Sun Hat', '👒', 18, 'bucket', 0xd9c7a0, 0x6e4a2f),
      it('Cowboy Hat', '🤠', 30, 'cowboy', 0x8a5a32, BLK), it('Sunglasses', '🕶️', 15, 'shades', BLK, 0x2b2f36),
    ] },
};
// the concourse store at the three airports without a Shop Street (main terminal, fourth bay after the other three)
const travelThreads = (city, tee) => ({ id: 'travelthreads_' + slug(city), name: 'TRAVEL & THREADS', col: 0x5a2f8f, fg: '#ffffff', clerk: 0x5a2f8f,
  blurb: 'Travel things and everyday clothes.',
  items: [
    printed(`${tee[0]} Tee`, '👕', 20, tee[1], null, { title: tee[0], sub: tee[2] }), printed('Plain Tee · Navy', '👕', 12, 0x1d2738, null, {}), it('Beanie', '🧶', 12, 'beanie', 0x5a2f8f, WHT),
    it('Sun Hat', '👒', 18, 'bucket', 0xd9c7a0, 0x6e4a2f), it('Sunglasses', '🕶️', 15, 'shades', BLK, 0x2b2f36), it('Sports Socks (2)', '🧦', 6, 'socks', WHT, 0x5a2f8f),
    it('Neck Pillow', '😴', 15, 'neckpillow', 0x5a2f8f), it('Rolling Carry-On', '🧳', 60, 'suitcase', 0x5a2f8f, 0x2b2f36), it('Travel Adapter', '🔌', 15, 'box', WHT, 0x5a2f8f),
    it('Wireless Earbuds', '🎧', 40, 'box', WHT, 0xdfe2e6), it('Travel Umbrella', '☂️', 15, 'umbrella', 0x1d2738, BLK), it('Sunscreen', '🧴', 8, 'bottle', 0xf2c12e, 0xff7a00),
  ] });
export const TRAVEL_THREADS = {
  hub_sa: travelThreads('San Antonio', ['San Antonio', 0xd9811a, 'Remember the Alamo']),
  hub_telluride: travelThreads('Telluride', ['Telluride', 0x1c3d82, 'Colorado mountains']),
  hub_aspen: travelThreads('Aspen', ['Aspen', 0x38bdf8, 'Snowmass · Colorado']),
};
for (const [hub, def] of Object.entries(TRAVEL_THREADS)) if (HUB_STORES[hub] && !HUB_STORES[hub].includes(def)) HUB_STORES[hub].push(def);

extendShop({ looks: LOOKS, stores: [...Object.values(SHOP_STREET), ...Object.values(TRAVEL_THREADS)] });
