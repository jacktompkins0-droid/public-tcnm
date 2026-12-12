// supplychain.js — the rules of the supply chain behind everything you can buy (the owner, 9 Dec 2026).
//
// The story: eight cargo ships a day bring the raw materials to the cargo dock at Galveston. Each is unloaded and hauled
// to Houston (Volt Motors Semi, diesel truck or freight train), where five works make nearly everything the shops sell (candy is made near Las Vegas, from three or four
// ingredients a piece); the Pass Office in Aspen makes the Paddock Passes, the only thing that needs no material. Every night the carriers'
// vans (GoFo, Fast Express, USPS) take the day's goods to every shop. Now and then a ship is late: the works run dry, the
// night vans come without that family of goods, and the shops are OUT OF STOCK of it until the late material has
// really come in (ship -> haul -> works -> express van). There is no timer on a shortage (the owner: "it is out till
// that product comes in"); everything here is worked out from the ships' times.
//
// This file is pure: no three.js, no DOM, no clock of its own. Times are game hours since day 0, 0:00 (T = day * 24 +
// hour). supplyworks.js draws it and keeps the clock; dev/test-supplychain.mjs tests it with node.
//
//   recipeOf(item)            -> { works, needs: [material...], carrier, exempt, hub, import }   hub: 'Rosso Racing', 'alpine' or null (HUBS)
//                                import: set when the thing is flown in finished from another country (cargorules.js): it
//                                needs no material, and comes through a cargo airport and a delivery center
//   createSupplyChain({ seed }) -> { ship(m, d), ships(T), shortage(m, T), itemStatus(item, T, bought), orderPlan(item, T),
//                                    hauls(T), nightRun(T), board(T) }

import { importOf, importPlan } from './cargorules.js';

export const HOURS = { unload: 1.5, make: 0.5, van: 1, nightLeave: 1, nightArrive: 2, berth: 2.5, approach: 0.75, orderMake: 1 / 6, orderTrip: 1 / 6, hub: 0.5, orderHub: 1 / 6 };

// the ships: what each brings and when it is due at the Galveston cargo dock. One ship can be late; all it carries is late.
export const SHIPS = {
  weaver:  { name: 'MV Gulf Weaver',   hull: 0x1f4e79, due: 4 },
  crane:   { name: 'MV Paper Crane',   hull: 0x2e7d5b, due: 5.5 },
  iron:    { name: 'MV Iron Star',     hull: 0x8c2f24, due: 7 },
  pearl:   { name: 'MV Black Pearl',   hull: 0x23262b, due: 8.5 },
  brick:   { name: 'MV Bright Brick',  hull: 0xd6a21c, due: 10 },
  harvest: { name: 'MV Golden Harvest', hull: 0x7a4a8c, due: 11.5 },
  sweet:   { name: 'MV Sweet Trader',  hull: 0xd9488f, due: 13 },
  cocoa:   { name: 'MV Cocoa Queen',   hull: 0x5a3320, due: 14.5 },
};
export const SHIP_IDS = Object.keys(SHIPS);
// the materials: which ship brings each, and how it goes on to its works (haulH: game hours on the way)
const M_ = (name, emoji, color, ship, haul, haulH, to = 'Houston') => ({ name, emoji, color, shipId: ship, ship: SHIPS[ship].name, hull: SHIPS[ship].hull, due: SHIPS[ship].due, haul, haulH, to });
export const MATERIALS = {
  cotton:  M_('Cotton', '🧵', 0xf2efe6, 'weaver', 'tesla', 1),
  paper:   M_('Paper & card', '📄', 0xd9c8a0, 'crane', 'tesla', 1),
  metal:   M_('Steel & zinc', '🔩', 0x8a939c, 'iron', 'train', 1.5),
  rubber:  M_('Rubber', '🛞', 0x2b2d31, 'pearl', 'diesel', 1),
  plastic: M_('Plastic pellets', '🧱', 0xe04a3a, 'brick', 'tesla', 1),
  food:    M_('Flour & fresh food', '🌾', 0xe8c66a, 'harvest', 'diesel', 1),
  // candy is made out west, near Las Vegas (the owner, 9 Dec 2026): its ingredients go on from the dock by train
  sugar:   M_('Sugar', '🍚', 0xfafafa, 'sweet', 'train', 3, 'Las Vegas'),
  syrup:   M_('Corn syrup', '🍯', 0xe0a030, 'sweet', 'train', 3, 'Las Vegas'),
  cocoa:   M_('Cocoa', '🍫', 0x5a3320, 'cocoa', 'train', 3, 'Las Vegas'),
  milk:    M_('Milk powder', '🥛', 0xf4f1e4, 'cocoa', 'train', 3, 'Las Vegas'),
  fruit:   M_('Fruit juice', '🍓', 0xd8324a, 'cocoa', 'train', 3, 'Las Vegas'),
};
export const MATERIAL_IDS = Object.keys(MATERIALS);

// the works. Five in Houston, the candy works near Las Vegas, the Pass Office in Aspen.
export const WORKS = {
  threads: { name: 'Lone Star Threads',   blurb: 'shirts, caps, hoodies, jackets, flags and soft toys', emoji: '👕', needs: ['cotton'],          carrier: 'gofo',  city: 'Houston', color: 0x2f6fb5 },
  diecast: { name: 'Gulf Die-Cast Works', blurb: 'model cars, trains, ships, planes and trophies',      emoji: '🏎️', needs: ['metal', 'rubber'], carrier: 'fedex', city: 'Houston', color: 0xc8102e },
  toys:    { name: 'Bayou Toy & Brick',   blurb: 'brick sets, helmets, toys and travel goods',          emoji: '🧱', needs: ['plastic'],         carrier: 'fedex', city: 'Houston', color: 0xf2b21c },
  print:   { name: 'Bluebonnet Print House', blurb: 'posters, trading cards, books, photos and paintings', emoji: '🖼️', needs: ['paper'],        carrier: 'usps',  city: 'Houston', color: 0x3a8f5a },
  food:    { name: 'Texas Pantry Kitchens', blurb: 'groceries, drinks, sweets and fresh food',          emoji: '🥨', needs: ['food'],            carrier: 'gofo',  city: 'Houston', color: 0xe07b2a },
  candy:   { name: 'Sweetwater Candy Works', blurb: 'every sweet, chocolate bar, lollipop and gummy',     emoji: '🍬', needs: ['sugar', 'syrup', 'cocoa', 'milk', 'fruit'], carrier: 'gofo', city: 'Las Vegas', color: 0xe0489a },
  passes:  { name: 'Aspen Pass Office',   blurb: 'TX Speedway Paddock Passes',                                 emoji: '🎟️', needs: [],                  carrier: 'usps',  city: 'Aspen',   color: 0x7b2d8e },
};
export const WORK_IDS = Object.keys(WORKS);
// the hubs: a warehouse that one family of goods goes through after it is made and before it is delivered. All Rosso Racing
// merch goes by Rosso Racing's own 18-wheeler to the Rosso Racing Warehouse near San Antonio (the owner, 9 Dec 2026). Only things
// that are made in a works of goods go there: not fresh food, sweets or passes.
// All Blue Pink Racing merch goes the same way through the Blue Pink Racing Warehouse near Aspen, on the Blue Pink Racing 18-wheeler (the owner, 11 Dec 2026:
// "The Blue Pink Racing warehouse works just like the Rosso Racing warehouse. Everything Blue Pink Racing passes through there").
export const HUBS = {
  ferrari: { name: 'Rosso Racing Warehouse', city: 'San Antonio', emoji: '🏎️', color: 0xdc0000, truck: 'the Rosso Racing 18-wheeler', blurb: 'every Rosso Racing shirt, cap, model, poster and helmet, on its way to the shops' },
  alpine: { name: 'Blue Pink Racing Warehouse', city: 'Aspen', emoji: '🏔️', color: 0x0090ff, truck: 'the Blue Pink Racing 18-wheeler', blurb: 'every Blue Pink Racing jacket, water bottle, cap, model and helmet, on its way to the shops' },
};
const FERRARI_WORDS = /ferrari|racing team|home base|fast horse/i, HUB_WORKS = /^(threads|diecast|toys|print)$/;
// (the F1 team, its Le Mans cars and its suite: not "Blue Pink Racing Air", the little airline whose jets the model shops sell)
const ALPINE_WORDS = /\balpine\b(?! air)/i;
export function hubOf(item, works) {
  if (!item || item.card || item.pass || !HUB_WORKS.test(works || '')) return null;
  if (FERRARI_WORDS.test(item.name || '') || FERRARI_WORDS.test(item.sub || '') || /ferrari/i.test(item.store || '') || item.ferrari) return 'Rosso Racing';
  if (ALPINE_WORDS.test(item.name || '') || ALPINE_WORDS.test(item.sub || '') || /alpine/i.test(item.store || '') || item.alpine || (item.o && item.o.model === 'alpinepeaks')) return 'alpine';
  return null;
}
export const CARRIERS = {
  gofo:  { name: 'GoFo',  emoji: '🚐', body: 0xffffff, accent: 0x00b140, css: '#00b140' },
  fedex: { name: 'Fast Express', emoji: '🚚', body: 0xffffff, accent: 0x4d148c, accent2: 0xff6600, css: '#4d148c' },
  usps:  { name: 'USPS',  emoji: '📬', body: 0xffffff, accent: 0x004b87, accent2: 0xda291c, css: '#004b87' },
  // (11 Dec 2026) Express Shipping brings most of what is flown in from other countries (cargorules.js) to the door
  dhl:   { name: 'Express Shipping',   emoji: '🚚', body: 0xffcc00, accent: 0xd40511, css: '#d40511' },
};
export const WAREHOUSE_PASS = 'supply_warehouse_pass';
export const WAREHOUSE_PASS_PRICE = 1000;
export const PADDOCK_PASS_ID = 'fs_paddock_pass';

// ------------------------------------------------------------------ what each thing is made of
const T_ = (works, ...needs) => ({ works, needs });
const BY_LOOK = {};
const put = (looks, r) => { for (const l of looks.split(' ')) BY_LOOK[l] = r; };
put('shirt cap tee f1cap teamjacket teamhoodie bucket socks beanie plush cowboy batterycowboy flag neckpillow shorts towel squish yarn bat umbrella kite', T_('threads', 'cotton'));
put('sneakers boots', T_('threads', 'cotton', 'rubber'));
put('f1 roadmodel gt3 monster car bike scooter', T_('diecast', 'metal', 'rubber'));
put('loco ship plane animal dsmodel trophy model shuttle fwing frontwing tumbler guitar ukulele', T_('diecast', 'metal'));
put('tyre', T_('diecast', 'rubber'));
put('legoset toy helmet drhelmet ball suitcase shades tv controller f1wheel balloon clay mug', T_('toys', 'plastic'));
put('poster card book photo painting pitboard pencils crayons canvas easel paintset brushes', T_('print', 'paper'));
put('pack produce cup cone ginger donut jug plate pretzel lollipop cupcake bouquet pot', T_('food', 'food'));
// candy: three or four ingredients each (the owner: "candy requires ingredients just like 3 or 4")
const CANDY_EMOJI = /[\u{1F36B}-\u{1F36D}]/u;                          // 🍫 🍬 🍭
const CANDY_WORD = /candy|gumm|chocolate|lollipop|jelly bean|m&m|skittles|snickers|reese|kit ?kat|hershey|toffee|fudge|caramel|marshmallow|licorice|sour patch|starburst|twix|haribo|sweets|bonbon|truffle/i;
const NOT_CANDY_LOOK = /^(cup|cone|donut|cupcake|produce|plate|pretzel|ginger|shirt|tee|cap|poster|book|mug)$/;
function candyNeeds(item) {
  const n = item.name || '', choc = /chocolate|m&m|snickers|reese|kit ?kat|hershey|fudge|twix|truffle|\u{1F36B}/iu.test(n + (item.emoji || ''));
  if (/mix|assort|jar|caramel|snickers|twix|rocky/i.test(n)) return choc ? ['sugar', 'cocoa', 'milk', 'syrup'] : ['sugar', 'syrup', 'fruit', 'milk'];
  return choc ? ['sugar', 'cocoa', 'milk'] : ['sugar', 'syrup', 'fruit'];
}
const FOODISH = /[\u{1F32D}-\u{1F37F}\u{1F950}-\u{1F96F}\u{1F9C0}-\u{1F9CB}\u{1FAD0}-\u{1FADB}☕\u{1F4A7}]/u;
const FOOD_WORD = /candy|jelly|juice|water|milk|cola|coffee|soda|snack|gum|mix\b/i;
// things nobody sells: prizes, autographs, sponsor gifts, what you baked yourself
const NOT_SOLD = /^(cota_autographs|cota_prize|cota_sponsor_free|gingerbread_made)$/;

export function recipeOf(item) {
  const r = recipe0(item); r.hub = r.exempt && !(item && item.price > 0) ? null : hubOf(item, r.works);
  // some posters, die-casts and model trains are made abroad and flown in finished (cargorules.js): no material from the ships
  const im = r.exempt ? null : importOf(item);
  if (im) { r.import = im; r.needs = []; r.hub = null; r.carrier = im.carrier; }      // (Express Shipping, Fast Express or GOFO bring it on from the delivery center)
  return r;
}
function recipe0(item) {
  if (!item) return { works: 'toys', needs: ['plastic'], carrier: 'fedex', exempt: true };
  if (item.id === PADDOCK_PASS_ID) return { works: 'passes', needs: [], carrier: 'usps', exempt: false };
  const exempt = !(item.price > 0) || NOT_SOLD.test(item.store || '');
  if (!NOT_CANDY_LOOK.test(item.look || '') && (CANDY_EMOJI.test(item.emoji || '') || CANDY_WORD.test(item.name || '') || item.look === 'lollipop'))
    return { works: 'candy', needs: candyNeeds(item), carrier: WORKS.candy.carrier, exempt };
  let r = BY_LOOK[item.look];
  if (!r || /^(bag|bottle|can|jar|box)$/.test(item.look || '')) {
    const food = !item.notFood && (FOODISH.test(item.emoji || '') || FOOD_WORD.test(item.name || ''));   // (notFood: a water bottle sold empty, to drink from)
    r = food ? BY_LOOK.pack : item.look === 'can' ? T_('diecast', 'metal') : BY_LOOK.toy;
  }
  return { works: r.works, needs: r.needs.slice(), carrier: WORKS[r.works].carrier, exempt };
}
// how many of one thing a shop's shelf holds between two night deliveries
export function shelfCount(item) {
  if (!item || item.pass || item.card || item.train) return Infinity;
  const p = item.price || 0;
  return p >= 200 ? 2 : p >= 60 ? 3 : p >= 20 ? 6 : 9;
}

// ------------------------------------------------------------------ the chain
function rngOf(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const WHY = ['a storm in the Gulf', 'thick fog at the harbour mouth', 'a long wait for a tug', 'high waves off the coast', 'a slow crossing against the wind'];
export const fmtHour = (T) => {
  const h = ((T % 24) + 24) % 24; let hh = Math.floor(h), mm = Math.round((h - hh) * 60); if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
};
// "3:40 PM", "tomorrow at 9:15 AM"
export const fmtWhen = (T, now) => { const dd = Math.floor(T / 24) - Math.floor(now / 24); return (dd <= 0 ? '' : dd === 1 ? 'tomorrow at ' : `in ${dd} days at `) + fmtHour(T); };

export function createSupplyChain({ seed = 20261209, lateChance = 0.7, calmDays = 1 } = {}) {
  // which ship (if any) is late on day d, and why: only on odd days, so never two days running, and never on the first days
  const lateCache = new Map();
  function lateOn(d) {
    if (lateCache.has(d)) return lateCache.get(d);
    let v = null;
    if (d > calmDays - 1 && d % 2 === 1) {
      const r = rngOf(seed ^ Math.imul(d + 1, 0x9e3779b1));
      if (r() < lateChance) v = { id: SHIP_IDS[Math.floor(r() * SHIP_IDS.length)], back: 6 + Math.round(r() * 40) / 4, why: WHY[Math.floor(r() * WHY.length)] };
    }
    lateCache.set(d, v); return v;
  }
  // the ship with material m that is due on day d: every time on its way to the shelf
  function ship(m, d) {
    const M = MATERIALS[m], due = d * 24 + M.due, after = HOURS.unload + M.haulH;
    const L = lateOn(d), late = !!(L && L.id === M.shipId);
    // a late ship's goods are back in the shops between 6 AM and 4 PM the next day
    const arr = late ? (d + 1) * 24 + L.back - HOURS.van - HOURS.make - after : due;
    const atWorks = arr + after;
    return { m, d, id: M.shipId, name: M.ship, due, arr, late, why: late ? L.why : '', delay: arr - due, leaveDock: arr + HOURS.unload, atWorks, atShops: late ? atWorks + HOURS.make + HOURS.van : (d + 1) * 24 + HOURS.nightArrive,
      // the works run dry of m, and the shops run out of what is made from it, in these windows (empty when on time)
      dry: late ? [(d + 1) * 24 + HOURS.nightLeave - 3, atWorks] : null,
      out: late ? [(d + 1) * 24 + HOURS.nightArrive, atWorks + HOURS.make + HOURS.van] : null };
  }
  const near = (T) => { const D = Math.floor(T / 24); return [D - 2, D - 1, D, D + 1].filter((d) => d >= 0); };
  // is material m short at time T? where: 'shops' (the shelves) or 'works' (online orders). -> the late ship or null
  function shortage(m, T, where = 'shops') {
    for (const d of near(T)) { const s = ship(m, d), w = where === 'works' ? s.dry : s.out; if (w && T >= w[0] && T < w[1]) return s; }
    return null;
  }
  // every ship near the dock at T: { ...ship, phase: 'coming' | 'berthed' | 'leaving', k: 0..1 through that phase }
  function ships(T) {
    const out = [];
    for (const d of near(T)) for (const id of SHIP_IDS) {
      const mats = MATERIAL_IDS.filter((m) => MATERIALS[m].shipId === id), s = { ...ship(mats[0], d), mats }, a = s.arr;
      if (T >= a - HOURS.approach && T < a) out.push({ ...s, phase: 'coming', k: (T - (a - HOURS.approach)) / HOURS.approach });
      else if (T >= a && T < a + HOURS.berth) out.push({ ...s, phase: 'berthed', k: (T - a) / HOURS.berth });
      else if (T >= a + HOURS.berth && T < a + HOURS.berth + HOURS.approach) out.push({ ...s, phase: 'leaving', k: (T - a - HOURS.berth) / HOURS.approach });
    }
    return out;
  }
  // every haul on the way from the dock to Houston at T: { m, mode, k: 0..1, ship }
  function hauls(T) {
    const out = [];
    for (const d of near(T)) for (const m of MATERIAL_IDS) { const s = ship(m, d); if (T >= s.leaveDock && T < s.atWorks) out.push({ m, mode: MATERIALS[m].haul, k: (T - s.leaveDock) / MATERIALS[m].haulH, ship: s }); }
    return out;
  }
  // the night vans: out of the works at 1 AM, at the shops at 2 AM. -> null or { k: 0..1, night, missing: [materials] }
  function nightRun(T) {
    const D = Math.floor(T / 24), h = T - D * 24;
    if (h < HOURS.nightLeave || h >= HOURS.nightArrive) return null;
    return { k: (h - HOURS.nightLeave) / (HOURS.nightArrive - HOURS.nightLeave), night: D, missing: MATERIAL_IDS.filter((m) => shortage(m, D * 24 + HOURS.nightArrive)) };
  }
  // the number of the last night delivery before T (what you bought since then counts against the shelf)
  const nightOf = (T) => Math.floor((T - HOURS.nightArrive) / 24);

  // can this thing be bought in a shop now? bought: how many of it you bought since the last night delivery
  function itemStatus(item, T, bought = 0) {
    const r = recipeOf(item);
    if (r.exempt) return { ok: true, recipe: r };
    for (const m of r.needs) {
      // (what goes through a hub is back on the shelf half an hour after the rest: the hub's truck has to bring it)
      const s = shortage(m, T, 'shops') || (r.hub ? shortage(m, T - HOURS.hub, 'shops') : null);
      if (s) return { ok: false, why: 'material', material: m, ship: s, backAt: s.out[1] + (r.hub ? HOURS.hub : 0), recipe: r };
    }
    if (bought >= shelfCount(item)) return { ok: false, why: 'soldout', backAt: (nightOf(T) + 1) * 24 + HOURS.nightArrive, recipe: r };
    return { ok: true, recipe: r };
  }
  // an online order placed at T: when the works can start it, when it leaves, when it is at the door
  function orderPlan(item, T) {
    const r = recipeOf(item);
    if (r.import) {                                               // flown in: off the next freighter, through the cargo hall and the delivery center
      const ip = importPlan(item, T);
      return { recipe: r, start: T, leave: ip.hallOut, hubAt: null, arrive: ip.arrive, wait: 0, waitFor: null, imported: ip };
    }
    let start = T, waitFor = null;
    for (const m of r.needs) { const s = shortage(m, T, 'works'); if (s && s.atWorks > start) { start = s.atWorks; waitFor = { material: m, ship: s }; } }
    const hub = r.hub ? HOURS.orderHub : 0;                       // (the hub's leg: works -> hub's truck -> hub -> carrier)
    return { recipe: r, start, leave: start + HOURS.orderMake, hubAt: hub ? start + HOURS.orderMake + hub : null, arrive: start + HOURS.orderMake + hub + HOURS.orderTrip, wait: start - T, waitFor };
  }
  // one line per material for the boards at the dock, in the works and on the phone
  function board(T) {
    const D = Math.floor(T / 24);
    return MATERIAL_IDS.map((m) => {
      const today = ship(m, D), prev = D > 0 ? ship(m, D - 1) : null, sh = shortage(m, T, 'shops'), dry = shortage(m, T, 'works');
      // the ship people are waiting for: yesterday's if it still has not reached the works, else today's
      const s = prev && T < prev.atWorks ? prev : today;
      let state, when;
      if (T < s.arr - HOURS.approach) { state = s.late ? 'late' : 'at sea'; when = s.arr; }
      else if (T < s.arr) { state = 'coming in'; when = s.arr; }
      else if (T < s.leaveDock) { state = 'unloading'; when = s.leaveDock; }
      else if (T < s.atWorks) { state = 'on the road'; when = s.atWorks; }
      else { state = 'delivered'; when = s.atWorks; }
      return { m, ship: s, state, when, short: !!sh, dry: !!dry, backAt: sh ? sh.out[1] : null };
    });
  }
  return { ship, ships, hauls, nightRun, nightOf, shortage, itemStatus, orderPlan, board, lateOn };
}

// the words a shop says when it turns you away
export function refusalWords(item, st, T) {
  if (st.why === 'soldout') return `🚫 ${item.emoji || ''} ${item.name} is SOLD OUT here: you took the last one. More come on tonight's van, about ${fmtWhen(st.backAt, T)}.`;
  const M = MATERIALS[st.material], W = WORKS[st.recipe.works];
  return `🚫 OUT OF STOCK: ${item.emoji || ''} ${item.name}. ${W.name} has no ${M.name.toLowerCase()} ${M.emoji}: the ${st.ship.name} is late (${st.ship.why}). Back on the shelf when it comes in${st.recipe.hub ? ` and ${HUBS[st.recipe.hub].truck} has brought it through the ${HUBS[st.recipe.hub].name} at ${HUBS[st.recipe.hub].city}` : ''}, about ${fmtWhen(st.backAt, T)}.`;
}
