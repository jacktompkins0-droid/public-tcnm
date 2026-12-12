// amazonrules.js — the rules behind the 📦 River Shop app (the owner, 9 Dec 2026): who sells what, where the stock sits,
// when it is listed, and how an order gets to your door.
//
// The story (in the owner's words): "The companies that have items on River Shop ship to a fulfillment center. There are 2
// main Fulfillment centers. There is one near New Braunfels and one near Las Vegas. A company has already sent at least
// 1 of their items to a fulfillment warehouse for it to be listed." The sellers below send their trucks to one or both
// fulfillment centers every day. A thing is listed in the app only while at least one of it is on a shelf in a
// fulfillment center; buying takes it off that shelf. "River Shop is going to not use a provided shipping company for the
// last mile, instead they deliver it with River Shop vans" from "smaller distribution centers near towns. That is where the
// River Shop vans live." So an order is picked and packed at the fulfillment center, goes by River Shop truck to the delivery
// station nearest the address, and an River Shop van brings it to the door.
//
// The sellers' goods are made at the works of the supply chain (supplychain.js recipeOf): when a works has run out of a
// material, that seller's truck to the fulfillment center that day does not come, and the shelf can run empty.
//
// This file is pure: no three.js, no DOM, no clock of its own. Times are game hours since day 0, 0:00 (as supplychain.js).
// dev/test-amazon.mjs tests it with node.
//
//   CATALOG, SELLERS, FCS, STATIONS, CATS        the data
//   createAmazon({ seed, chain, load, save })    -> { advance(T), stock(id), listed(T), waiting(T), order(lines, to, T),
//                                                    track(order, T), orders(), due(T), handed(id), state() }
//   Townspeople order too (the owner, 9 Dec: "all npcs can order amazon to their house or shop"): createAmazon's
//   addresses() lists every house and shop door in the game ({ id, kind: 'house' | 'shop', name, x, z }); each one orders
//   now and then (npcPlan), the things come off the same shelves, and the parcel rides the same trucks and vans.
//   npcDue(T) lists the townspeople's parcels at their doors, npcToday(T) how many.
import { TEAMS } from './cotarace.js';
import { recipeOf } from './supplychain.js';

// ------------------------------------------------------------------ the places
// the two big fulfillment centers (amazonsites.js builds them where x, z say)
export const FCS = {
  sat1: { id: 'sat1', code: 'SAT1', name: 'River Shop SAT1', city: 'New Braunfels', x: 975, z: 1300 },
  las1: { id: 'las1', code: 'LAS1', name: 'River Shop LAS1', city: 'Las Vegas', x: -10258, z: 1935 },
};
export const FC_IDS = Object.keys(FCS);
// the delivery stations near the towns, where the vans live. line: game hours by River Shop truck from each fulfillment center
export const STATIONS = {
  dau1: { id: 'dau1', code: 'DAU1', name: 'River Shop DAU1', city: 'Austin', x: 1796, z: 128, line: { sat1: 0.5, las1: 3.5 } },
  dsa1: { id: 'dsa1', code: 'DSA1', name: 'River Shop DSA1', city: 'San Antonio', x: 640, z: 1444, line: { sat1: 0.35, las1: 3.25 } },
};
export const STATION_IDS = Object.keys(STATIONS);
// where each River Shop place stands (amazonsites.js builds them): the hall (centre, size), its yards, what else is in its
// rectangle. lot: the delivery station's van bays (rows of bays either side of an aisle); drive: its way out to the road
export const AMAZON_SITES = {
  sat1: { kind: 'fc', G: 7.5, rect: [872, 1232, 1068, 1368], hall: { x: 979, z: 1300, w: 150, d: 66 }, eave: 13, park: 'west', seed: 31 },
  las1: { kind: 'fc', G: 29, rect: [-10338, 1872, -10167, 1993], hall: { x: -10252, z: 1932, w: 140, d: 54 }, eave: 13, park: 'west', seed: 37 },
  dau1: { kind: 'ds', G: 2.2, rect: [1754, 94, 1838, 164], hall: { x: 1812, z: 107, w: 48, d: 24 }, eave: 8, lot: { x0: 1758, x1: 1836, rows: [133, 157] }, drive: { x0: 1744, x1: 1758, z: 145 }, seed: 41 },
  dsa1: { kind: 'ds', G: 11, rect: [598, 1396, 680, 1492], hall: { x: 630, z: 1478, w: 44, d: 22, back: true }, eave: 8, lot: { x0: 600, x1: 678, rows: [1414, 1446] }, drive: { z0: 1383, z1: 1396, x: 640 }, seed: 43 },
};

// the times of a parcel's trip, in game hours
export const HOURS = { pick: 0.15, load: 0.1, sort: 0.1, wave: 0.5, van: 0.25, van2: 0.75 };
// the station that serves a place at (x, z): the nearest
export function stationFor(x, z) {
  if (x == null || z == null) return 'dau1';
  let best = 'dau1', bd = Infinity;
  for (const s of Object.values(STATIONS)) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; best = s.id; } }
  return best;
}
// a townsperson's parcel's own name (amazonvans.js, amazonnpc.js): the address and when it was ordered
export const npcKey = (p) => 'n:' + p.a + ':' + p.steps.ordered.toFixed(4);
// how long the van takes from its station to a door d metres away (more than 3 km: a long drive)
export const lastMile = (d) => d <= 3000 ? HOURS.van : HOURS.van2 + (d - 3000) / 40000;
// the townspeople's orders on game day `day`: [{ a (the address), t, n (things), r (a number for picking them) }]. Every
// house orders on about one day in four, every shop on about one in three, between 7 AM and 9 PM. Always the same.
export const NPC_RATE = { house: 0.25, shop: 0.35 };
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export function npcPlan(addresses, day, seed = 20261209) {
  const out = [];
  for (const a of addresses) for (let f = 0; f < Math.max(1, Math.min(200, a.apts | 0)); f++) {   // (an apartment block: every flat)
    const r = rngOf(seed ^ Math.imul(day + 11, 0x27d4eb2d) ^ hashStr(f ? a.id + '#' + f : a.id));
    if (r() >= (NPC_RATE[a.kind] ?? 0.25)) continue;
    out.push({ a, t: day * 24 + 7 + r() * 14, n: r() < 0.25 ? 2 : 1, r: r(), flat: f });
  }
  return out.sort((x, y) => x.t - y.t);
}

// ------------------------------------------------------------------ who sells what
// fcs: where the seller sends its stock, and the game hour its truck gets there each day. every: days between trucks.
// batch: how many of each thing a truck brings; cap: the most of one thing a fulfillment center keeps.
export const SELLERS = {
  railworks: { name: 'Lone Star Rail Models', blurb: 'die-cast trains', fcs: { sat1: 6.5 }, batch: 3, cap: 6 },
  lego:      { name: 'Brick Blocks', blurb: 'Brick Blocks sets', fcs: { sat1: 8, las1: 9 }, batch: 3, cap: 8 },
  helmets:   { name: 'Grid Helmet Co.', blurb: 'race helmets you can wear', fcs: { sat1: 10 }, batch: 2, cap: 4 },
  tesla:     { name: 'Volt Motors Shop', blurb: 'Volt Motors die-casts', fcs: { las1: 7.5, sat1: 15 }, batch: 3, cap: 6 },
  caps:      { name: 'Pit Lane Hat Co.', blurb: 'caps and hats', fcs: { sat1: 9.5, las1: 12 }, batch: 4, cap: 10 },
  posters:   { name: 'Grand Prix Prints', blurb: 'driver posters', fcs: { sat1: 11 }, batch: 4, cap: 8 },
  junior:    { name: 'Paddock Diecast Co.', blurb: 'F3, F2 and GT3 die-casts', fcs: { las1: 10.5, sat1: 13.5 }, batch: 2, cap: 5 },
  office:    { name: 'River Shop Basics', blurb: 'office supplies', fcs: { sat1: 7, las1: 7 }, batch: 6, cap: 12 },
  hotwheels: { name: 'Hot Wheels', blurb: 'mystery F1 cars', fcs: { las1: 8.5 }, batch: 6, cap: 12 },
};
export const SELLER_IDS = Object.keys(SELLERS);
// the departments down the side of the app
export const CATS = [
  ['all', 'All'], ['trains', '🚂 Trains'], ['lego', '🧱 Brick Blocks'], ['helmets', '⛑️ Helmets'], ['tesla', '🚗 Volt Motors'], ['hats', '🧢 Hats'],
  ['posters', '🖼️ Posters'], ['junior', '🏁 F3 · F2 · GT3'], ['office', '📎 Office'], ['mystery', '🎁 Mystery'],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const hexs = (n) => '#' + n.toString(16).padStart(6, '0');
// one listing: the shop item it is (id, name, emoji, look, colours, price, as the shop cart's things) plus who sells it
const L = (seller, cat, name, emoji, price, look, c, a, extra = {}) => ({ id: 'amz_' + slug(name), name, emoji, price, look, c, a, seller, cat, store: 'amazon', ...extra });

// TRAINS: die-cast models of trains you know from the railway (look 'loco': a model on a length of track; not the real
// train, which only the airport train shops sell)
const TRAIN_MODELS = [
  ['Santa Fe Super Chief', 0xb3261e, 22], ['Western Railroad Big Boy', 0x23262a, 28], ['Southern Pacific Daylight', 0xe2582a, 24], ['Texas Eagle', 0x1c3d82, 20],
  ['National Passenger Charger', 0x2a5bd7, 18], ['Durango & Silverton K-36', 0xd9a520, 24], ['Texas Special', 0xc8102e, 20], ['Lone Star Bullet', 0xf2f2f2, 26],
];
// HELMETS: full-size replicas you can wear (look 'helmet': put on, it is your racing helmet in its colour)
const HELMET_TEAMS = ['Papaya Racing', 'Rosso Racing', 'Blue Bull Racing', 'Silver Arrow', 'Blue Team', 'British Green'];
// TESLA: road car die-casts at 1:18 (look 'roadmodel' with the road car builder's types)
const TESLAS = [['Volt Motors Model S', 'electric', 0xc8102e, 38], ['Volt Motors Model Y', 'suv', 0xf2f2f2, 38], ['Volt Motors Cybertruck', 'angular', 0xb9bec4, 45],
  ['Volt Motors Roadster', 'roadster', 0xc8102e, 45], ['Volt Motors Cybercab', 'cybercab', 0xd9b13b, 40]];
// F2 and F3: real teams, their cars in the junior shapes (buildF1Car era 'f2' / 'f3')
const F2 = [['Invicta Racing', 0x17181b, 0xd9b13b, 1], ['Campos Racing', 0xd4141e, 0xf2f2f2, 2], ['MP Motorsport', 0xff7a00, 0xf2f2f2, 3], ['Hitech TGR', 0xf2f2f2, 0xd4141e, 4], ['ART Grand Prix', 0x15171a, 0x2ec4ff, 5], ['DAMS Lucas Oil', 0x1c4fd8, 0xf2f2f2, 6]];
const F3 = [['Prema Racing', 0xd4141e, 0xf2f2f2, 1], ['Trident', 0x1c3d82, 0xc8ccd0, 2], ['Van Amersfoort', 0xff7a00, 0x17181b, 3], ['Rodin Motorsport', 0x17181b, 0xf2f2f2, 4], ['AIX Racing', 0xf2f2f2, 0x7b2cbf, 5]];
const GT3 = [['Porsche 911 GT3 R', 'Manthey', 911, 'super', 0xf2f2f2, 0xd4141e], ['Rosso Racing 296 GT3', 'AF Corse', 71, 'super', 0xdc0000, 0xfff200], ['Silver Arrow-AMG GT3 Evo', 'GetSpeed', 48, 'coupe', 0xc8ccd0, 0x00a19b],
  ['BMW M4 GT3 Evo', 'WRT', 46, 'coupe', 0x17181b, 0x1c69d4], ['Corvette Z06 GT3.R', 'Pratt Miller', 3, 'super', 0xf2c12e, 0x17181b], ['British Green Vantage AMR GT3', 'Heart of Racing', 27, 'coupe', 0x00594f, 0xcedc00]];
// OFFICE SUPPLIES (River Shop Basics): their own looks (amazon.js), made at the print house (paper) or the toy works (plastic)
const OFFICE = [
  ['Spiral Notebook · 3 Pack', '📓', 6, 'notebook', 0x1c4fd8, 0xf2f2f2], ['Sticky Notes · 12 Pads', '🗒️', 5, 'sticky', 0xf5e14a, 0xff6fb5], ['Copy Paper · 500 Sheets', '📄', 8, 'ream', 0xf7f7f2, 0x1c4fd8],
  ['Desk Stapler', '📎', 9, 'stapler', 0x17181b, 0xc0c4ca], ['Clear Tape Dispenser', '🧻', 5, 'tapedisp', 0x2b2d31, 0xdfe7ef], ['Gel Pens · 10 Colours', '🖊️', 7, 'pens', 0x17181b, 0xd4141e],
  ['Pocket Calculator', '🧮', 12, 'calculator', 0x2b2d31, 0xf2f2f2], ['Kids\' Scissors', '✂️', 4, 'scissors', 0x1c4fd8, 0xc0c4ca], ['Mesh Desk Organizer', '🗃️', 14, 'organizer', 0x2b2d31, 0x8a8f96],
  ['Highlighters · 6 Pack', '🖍️', 5, 'pens', 0xf5e14a, 0xff6fb5], ['Paper Clips · 200', '📎', 3, 'clips', 0xc0c4ca, 0x1c4fd8],
];
// MYSTERY HOT WHEELS F1: a sealed box; one of the twelve cars inside (which one is fixed when you order it, and shown when
// you open the parcel). The cars are their own things in the backpack.
export const HOT_WHEELS_F1 = [...TEAMS.slice(0, 11).map((t) => ({ team: t.name, car: t.car, c: t.c[0], a: t.c[1], style: t.style, helmet: t.helmet, number: t.drivers[0][2] })),
  { team: 'Hot Wheels', car: 'Gold Chase', c: 0xd9b13b, a: 0x17181b, style: 1, helmet: 0xd9b13b, number: 1, chase: true }];

export const CATALOG = [
  ...TRAIN_MODELS.map(([n, c, p]) => L('railworks', 'trains', `${n} Die-Cast Model`, '🚂', p, 'loco', c, 0x17181b, { sub: 'HO scale · on its own length of track' })),
  ...TEAMS.slice(0, 11).map((t) => L('lego', 'lego', `Brick Blocks Speed Champions · ${t.name} ${t.car}`, '🧱', 28, 'legoset', t.c[0], t.c[1], { sub: 'Brick Blocks Speed Champions · 8+' })),
  L('lego', 'lego', 'Brick Blocks Technic · Freight Locomotive', '🧱', 90, 'legoset', 0xf2c12e, 0x17181b, { sub: 'Brick Blocks Technic · 10+', o: { w: 0.4, h: 0.26, d: 0.09 } }),
  L('lego', 'lego', 'Brick Blocks City · Airport Terminal', '🧱', 75, 'legoset', 0x1c4fd8, 0xf2f2f2, { sub: 'Brick Blocks City · 6+', o: { w: 0.38, h: 0.26, d: 0.08 } }),
  ...HELMET_TEAMS.map((n) => { const t = TEAMS.find((x) => x.name === n); return L('helmets', 'helmets', `${n} Full-Size Race Helmet`, '⛑️', 85, 'helmet', t.helmet === t.c[0] ? t.c[0] : t.c[0], t.c[1], { sub: 'Replica · put it on and wear it in the game', wearable: true }); }),
  L('helmets', 'helmets', 'Plain White Race Helmet', '⛑️', 60, 'helmet', 0xf4f4f4, 0x17181b, { sub: 'Replica · put it on and wear it in the game', wearable: true }),
  ...TESLAS.map(([n, type, c, p]) => L('tesla', 'tesla', `${n} 1:18 Die-Cast`, '🚗', p, 'roadmodel', c, null, { o: { type, k: 1 / 18 }, sub: 'Volt Motors Shop · 1:18' })),
  ...['Papaya Racing', 'Rosso Racing', 'Blue Bull Racing', 'Silver Arrow', 'Blue Team'].map((n) => { const t = TEAMS.find((x) => x.name === n); return L('caps', 'hats', `${n} Team Cap`, '🧢', 18, 'cap', t.c[0], t.c[1], { sub: 'Adjustable · wear it in the game', wearable: true }); }),
  L('caps', 'hats', 'F1 Logo Cap · Black', '🧢', 18, 'f1cap', 0x17181b, 0xe10600, { sub: 'Adjustable · wear it in the game', wearable: true }),
  L('caps', 'hats', 'Texas Cowboy Hat', '🤠', 32, 'cowboy', 0x8a5a32, 0x3a2414, { sub: 'Felt · wear it in the game', wearable: true }),
  L('caps', 'hats', 'Paddock Bucket Hat', '👒', 16, 'bucket', 0xf2efe6, 0x17181b, { sub: 'Cotton · wear it in the game', wearable: true }),
  ...TEAMS.slice(0, 11).flatMap((t) => t.drivers.slice(0, 1).map(([who, , num]) => L('posters', 'posters', `${who} · ${t.name} Poster`, '🖼️', 12, 'poster', t.c[0], t.c[1],
    { sub: `No. ${num} · ${t.car} · 2026`, poster: { kind: 'f1', c: [t.c[0], t.c[1], num, t.style ?? 0], helmet: t.helmet, bg: [hexs(t.c[0] === 0xf4f4f4 ? t.c[1] : t.c[0]), '#1a1c22'], line: `${who.toUpperCase()} · NO. ${num}`, foot: 'GRAND PRIX PRINTS · SOLD ON AMAZON' } }))),
  ...F2.map(([n, c, a, num]) => L('junior', 'junior', `${n} F2 Car 1:43`, '🏎️', 24, 'f1', c, a, { o: { era: 'f2', style: num % 3, number: num, helmet: a, size: 0.62 }, sub: 'FIA Formula 2 · 1:43' })),
  ...F3.map(([n, c, a, num]) => L('junior', 'junior', `${n} F3 Car 1:43`, '🏎️', 20, 'f1', c, a, { o: { era: 'f3', style: num % 3, number: num, helmet: a, size: 0.58 }, sub: 'FIA Formula 3 · 1:43' })),
  ...GT3.map(([n, team, num, type, c, a]) => L('junior', 'junior', `${n} #${num} 1:43`, '🏎️', 18, 'gt3', c, a, { o: { type, k: 1 / 43, stripe: a, number: num }, sub: `GT3 · ${team}` })),
  ...OFFICE.map(([n, e, p, look, c, a]) => L('office', 'office', n, e, p, look, c, a, { sub: 'River Shop Basics' })),
  L('hotwheels', 'mystery', 'Hot Wheels F1 Mystery Car', '🎁', 8, 'mysterybox', 0xff6a00, 0x1c4fd8, { sub: 'One of 12 F1 cars, sealed. Which one? Open it and see!', mystery: true }),
];
// the cars that can be in a mystery box (things of their own, never listed)
export const MYSTERY_CARS = HOT_WHEELS_F1.map((h) => ({ id: 'amz_hw_' + slug(h.team + ' ' + h.car), name: `Hot Wheels F1 · ${h.team} ${h.car}`, emoji: '🏎️', price: 8, look: 'f1', c: h.c, a: h.a,
  o: { style: h.style, number: h.number, helmet: h.helmet, size: 0.36 }, sub: h.chase ? 'The rare gold chase car!' : 'Hot Wheels 1:64 · from a mystery box', store: 'amazon', seller: 'hotwheels', hidden: true, chase: !!h.chase }));
export const BY_ID = Object.fromEntries([...CATALOG, ...MYSTERY_CARS].map((x) => [x.id, x]));

// what a listing is made from (for the seller's truck: no material at the works, no truck)
export function madeOf(item) {
  if (item.look === 'notebook' || item.look === 'sticky' || item.look === 'ream') return { works: 'print', needs: ['paper'] };
  if (/^(stapler|clips|scissors)$/.test(item.look)) return { works: 'diecast', needs: ['metal'] };
  if (/^(tapedisp|pens|calculator|organizer|mysterybox)$/.test(item.look)) return { works: 'toys', needs: ['plastic'] };
  const r = recipeOf(item); return { works: r.works, needs: r.needs };
}

// ------------------------------------------------------------------ the shelves
function rngOf(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const fmtHour = (T) => {
  const h = ((T % 24) + 24) % 24; let hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
};
export const fmtWhen = (T, now) => { const dd = Math.floor(T / 24) - Math.floor(now / 24); return (dd <= 0 ? 'today ' : dd === 1 ? 'tomorrow ' : `in ${dd} days `) + fmtHour(T); };
// the first stock in each fulfillment center when the game starts. About one thing in eight has not been sent in yet: it
// is not listed until the seller's first truck brings it (the owner's rule).
function firstStock(seed) {
  const r = rngOf(seed), s = {};
  for (const x of CATALOG) {
    const S = SELLERS[x.seller], late = r() < 0.13, row = {};
    for (const fc of FC_IDS) row[fc] = S.fcs[fc] == null || late ? 0 : Math.max(0, Math.round(r() * S.cap) - (r() < 0.2 ? S.cap : 0));
    s[x.id] = row;
  }
  return s;
}

export function createAmazon({ seed = 20261209, chain = null, load = null, save = null, addresses = () => [] } = {}) {
  let st = null;
  try { st = load ? load() : null; } catch (e) { st = null; }
  if (!st || !st.stock || st.v !== 1) st = { v: 1, T: null, stock: firstStock(seed), orders: [], n: 0, held: [] };
  if (!st.npc) st.npc = [];                              // the townspeople's latest parcels (the last 80)
  if (!st.npcDays) st.npcDays = {};                      // parcels a day: { day: n }
  for (const x of CATALOG) if (!st.stock[x.id]) st.stock[x.id] = Object.fromEntries(FC_IDS.map((f) => [f, 0]));
  const keep = () => { try { if (save) save(st); } catch (e) { /* this visit only */ } };

  // is the works that makes x out of a material at T? (then the seller's truck does not come)
  function dry(x, T) {
    if (!chain) return null;
    for (const m of madeOf(x).needs) { const s = chain.shortage(m, T, 'works'); if (s) return { material: m, ship: s }; }
    return null;
  }
  // every seller's truck to every fulfillment center between T0 (not counted) and T1, in order
  function trucks(T0, T1) {
    const out = [], d0 = Math.max(0, Math.floor(T0 / 24)), d1 = Math.floor(T1 / 24);
    for (let d = Math.max(d0, d1 - 3); d <= d1; d++) for (const sid of SELLER_IDS) for (const [fc, h] of Object.entries(SELLERS[sid].fcs)) {
      const t = d * 24 + h; if (t > T0 && t <= T1) out.push({ t, seller: sid, fc });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  // move the shelves on to time T: every truck that has come since last time, and every order the townspeople have
  // made, in the order they happened (a townsperson can buy the last one before you do)
  function advance(T) {
    if (st.T == null) { st.T = T; keep(); return []; }
    if (!(T > st.T)) return [];
    const came = [], ev = trucks(st.T, T).map((k) => ({ ...k, truck: true }));
    const A = addresses() || [];
    if (A.length) for (let d = Math.max(Math.floor(st.T / 24), Math.floor(T / 24) - 1); d <= Math.floor(T / 24); d++) for (const o of npcPlan(A, d, seed)) if (o.t > st.T && o.t <= T) ev.push(o);
    ev.sort((a, b) => a.t - b.t);
    for (const k of ev) {
      if (!k.truck) { npcOrder(k); continue; }
      const S = SELLERS[k.seller], mine = CATALOG.filter((x) => x.seller === k.seller);
      const why = mine.map((x) => dry(x, k.t)).find(Boolean);
      if (why) { st.held.unshift({ t: k.t, seller: k.seller, fc: k.fc, material: why.material }); st.held = st.held.slice(0, 12); continue; }
      let n = 0; for (const x of mine) { const row = st.stock[x.id]; const add = Math.min(S.batch, S.cap - row[k.fc]); if (add > 0) { row[k.fc] += add; n += add; } }
      came.push({ ...k, n });
    }
    const today = Math.floor(T / 24); for (const d of Object.keys(st.npcDays)) if (+d < today - 2) delete st.npcDays[d];
    st.T = T; keep();
    return came;
  }
  // the times of one parcel's trip from fulfillment center fc, ordered at T, to a door `dist` metres from station S
  function trip(fc, T, S, dist) {
    const packed = T + HOURS.pick, leave = packed + HOURS.load, atStation = leave + S.line[fc];
    const out = Math.ceil((atStation + HOURS.sort) / HOURS.wave - 1e-9) * HOURS.wave;
    return { ordered: T, packed, leave, atStation, out, delivered: out + lastMile(dist) };
  }
  // take n things off the shelves nearest station S: [{ id, fc }]
  function take(id, n, S) {
    const row = st.stock[id], got = [];
    for (const fc of FC_IDS.slice().sort((a, b) => S.line[a] - S.line[b])) while (n > 0 && row[fc] > 0) { row[fc]--; n--; got.push({ id, fc }); }
    return got;
  }
  // a mystery box opened: one of the twelve cars (the gold chase car about one time in 25), the same every time
  function mysteryCar(k1, k2) { const r = rngOf(seed ^ Math.imul(k1 + 1, 0x9e3779b1) ^ Math.imul(k2 + 7, 0x85ebca6b)); const roll = r(); return roll < 0.04 ? MYSTERY_CARS[MYSTERY_CARS.length - 1] : MYSTERY_CARS[Math.floor(r() * (MYSTERY_CARS.length - 1))]; }
  // one townsperson's order: shops mostly buy office supplies, houses anything. A thing that has run out is passed over.
  function npcOrder(k) {
    const a = k.a, sid = stationFor(a.x, a.z), S = STATIONS[sid], dist = Math.hypot(S.x - a.x, S.z - a.z);
    const pool = CATALOG.filter((x) => total(x.id) > 0 && (a.kind !== 'shop' || k.r < 0.4 || x.cat === 'office'));
    if (!pool.length) return null;
    const got = [];
    for (let i = 0; i < k.n; i++) { const x = pool[Math.floor(((k.r * 7919 + i * 0.618) % 1) * pool.length)]; got.push(...take(x.id, 1, S)); }
    if (!got.length) return null;
    const fc = got[0].fc;                                // (one parcel: what came from the other center rides with it)
    const items = got.map((g, i) => BY_ID[g.id].mystery ? { id: mysteryCar(hashStr(a.id) & 0xffff, Math.floor(k.t) * 3 + i).id, from: g.id } : { id: g.id });
    const p = { a: a.id, kind: a.kind, name: a.name, x: a.x, z: a.z, station: sid, fc, items, steps: trip(fc, k.t, S, dist) };
    st.npc.unshift(p); st.npc = st.npc.slice(0, 80);
    const d = Math.floor(k.t / 24); st.npcDays[d] = (st.npcDays[d] || 0) + 1;
    return p;
  }
  const stock = (id) => ({ ...(st.stock[id] || {}) });
  const total = (id) => FC_IDS.reduce((a, f) => a + ((st.stock[id] || {})[f] || 0), 0);
  // what the app shows: only what has at least one on a shelf
  const listed = () => CATALOG.filter((x) => total(x.id) > 0);
  // what a seller has not sent in yet (not listed), with when its next truck comes
  function waiting(T) {
    return CATALOG.filter((x) => total(x.id) <= 0).map((x) => {
      const next = trucks(T, T + 48).find((k) => k.seller === x.seller);
      return { item: x, next: next ? next.t : null, fc: next ? next.fc : null };
    });
  }
  // the next truck of a seller to a fulfillment center
  function nextTruck(sid, T) { return trucks(T, T + 48).find((k) => k.seller === sid) || null; }

  // ---- an order: lines [{ id, qty }], to { home, name, station }. Takes the things off the shelves (the fulfillment
  // center nearest the station first) and plans every step. -> { ok, order } or { ok: false, why }
  function order(lines, to, T) {
    advance(T);
    const station = STATIONS[to.station] ? to.station : 'dau1', S = STATIONS[station];
    const pick = [];
    for (const { id, qty } of lines) {
      const x = BY_ID[id]; if (!x || x.hidden) return { ok: false, why: `That is not sold on River Shop.` };
      if (total(id) < qty) return { ok: false, why: total(id) ? `Only ${total(id)} of ${x.name} left.` : `${x.name} has just sold out.` };
    }
    for (const { id, qty } of lines) for (const g of take(id, qty, S)) pick.push(g);
    const dist = to.dist != null ? to.dist : to.far ? 3000 : 0;
    // one parcel from each fulfillment center
    const parcels = FC_IDS.map((fc) => {
      const mine = pick.filter((p) => p.fc === fc); if (!mine.length) return null;
      const items = [];
      for (const p of mine) { const x = BY_ID[p.id]; items.push(x.mystery ? { id: mysteryCar(st.n, items.length).id, from: x.id } : { id: x.id }); }
      return { fc, items, steps: trip(fc, T, S, dist) };
    }).filter(Boolean);
    st.n += 1;
    const o = { id: 'A' + String(st.n).padStart(4, '0'), at: T, to: { home: to.home, name: to.name, station }, lines: lines.map((l) => ({ ...l })), total: lines.reduce((a, l) => a + BY_ID[l.id].price * l.qty, 0), parcels, handed: [] };
    st.orders.unshift(o); st.orders = st.orders.slice(0, 30);
    keep();
    return { ok: true, order: o };
  }
  // where a parcel is now: { step, words, k } (k: 0..5 for the progress bar)
  function track(p, T, o) {
    const s = p.steps, F = FCS[p.fc], S = STATIONS[o ? o.to.station : 'dau1'];
    if (T < s.packed) return { k: 0, step: 'ordered', words: `Ordered · being picked at ${F.code} ${F.city}` };
    if (T < s.leave) return { k: 1, step: 'packed', words: `Packed at ${F.code} ${F.city} · leaves ${fmtHour(s.leave)}` };
    if (T < s.atStation) return { k: 2, step: 'shipped', words: `On an River Shop truck to ${S.code} ${S.city} · there ${fmtWhen(s.atStation, T)}` };
    if (T < s.out) return { k: 3, step: 'station', words: `At ${S.code} ${S.city} · on the ${fmtHour(s.out)} van` };
    if (T < s.delivered) return { k: 4, step: 'out', words: `Out for delivery in an River Shop van · arriving about ${fmtHour(s.delivered)}` };
    return { k: 5, step: 'delivered', words: `Delivered ${fmtHour(s.delivered)} · ${o ? o.to.name : ''}`.trim() };
  }
  // parcels that are at the door by T and have not been handed over yet: [{ order, parcel, key }]
  function due(T) {
    const out = [];
    for (const o of st.orders) o.parcels.forEach((p, i) => { const key = o.id + ':' + i; if (T >= p.steps.delivered && !o.handed.includes(key)) out.push({ order: o, parcel: p, key }); });
    return out;
  }
  // the townspeople's parcels at their doors by T and not seen to yet; how many went out on game day of T
  const npcDue = (T) => st.npc.filter((p) => T >= p.steps.delivered && !p.done);
  const npcDone = (p) => { p.done = true; keep(); };
  const npcToday = (T) => st.npcDays[Math.floor(T / 24)] || 0;
  function handed(key) { for (const o of st.orders) if (key.startsWith(o.id + ':') && !o.handed.includes(key)) { o.handed.push(key); keep(); return true; } return false; }
  // (tests and the test hook) put stock on a shelf
  function restock(id, fc, n) { if (st.stock[id]) { st.stock[id][fc] = Math.max(0, n); keep(); } }
  return { advance, stock, total, listed, waiting, nextTruck, order, track, due, handed, restock, npcDue, npcDone, npcToday, npc: () => st.npc, orders: () => st.orders, held: () => st.held.slice(), state: () => st };
}
