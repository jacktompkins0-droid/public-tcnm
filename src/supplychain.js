// supplychain.js — the rules of the supply chain behind everything you can buy (the owner, 9 Dec 2026).
//
// The story: six cargo ships a day bring six raw materials to the cargo dock at Galveston. Each is unloaded and hauled
// to Houston (Tesla Semi, diesel truck or freight train), where five works make everything the shops sell; a sixth, the
// Pass Office in Aspen, makes the Paddock Passes, the only thing that needs no material. Every night the carriers'
// vans (GoFo, FedEx, USPS) take the day's goods to every shop. Now and then a ship is late: the works run dry, the
// night vans come without that family of goods, and the shops are OUT OF STOCK of it until the late material has
// really come in (ship -> haul -> works -> express van). There is no timer on a shortage (the owner: "it is out till
// that product comes in"); everything here is worked out from the ships' times.
//
// This file is pure: no three.js, no DOM, no clock of its own. Times are game hours since day 0, 0:00 (T = day * 24 +
// hour). supplyworks.js draws it and keeps the clock; dev/test-supplychain.mjs tests it with node.
//
//   recipeOf(item)            -> { works, needs: [material...], carrier, exempt }
//   createSupplyChain({ seed }) -> { ship(m, d), ships(T), shortage(m, T), itemStatus(item, T, bought), orderPlan(item, T),
//                                    hauls(T), nightRun(T), board(T) }

export const HOURS = { unload: 1.5, make: 0.5, van: 1, nightLeave: 1, nightArrive: 2, berth: 2.5, approach: 0.75, orderMake: 1 / 6, orderTrip: 1 / 6 };

// the six materials: which ship brings each, when it is due, and how it goes on to Houston
export const MATERIALS = {
  cotton:  { name: 'Cotton',           emoji: '🧵', color: 0xf2efe6, ship: 'MV Gulf Weaver',  hull: 0x1f4e79, due: 5,  haul: 'tesla',  haulH: 1 },
  paper:   { name: 'Paper & card',     emoji: '📄', color: 0xd9c8a0, ship: 'MV Paper Crane',  hull: 0x2e7d5b, due: 7,  haul: 'tesla',  haulH: 1 },
  metal:   { name: 'Steel & zinc',     emoji: '🔩', color: 0x8a939c, ship: 'MV Iron Star',    hull: 0x8c2f24, due: 9,  haul: 'train',  haulH: 1.5 },
  rubber:  { name: 'Rubber',           emoji: '🛞', color: 0x2b2d31, ship: 'MV Black Pearl',  hull: 0x23262b, due: 11, haul: 'diesel', haulH: 1 },
  plastic: { name: 'Plastic pellets',  emoji: '🧱', color: 0xe04a3a, ship: 'MV Bright Brick', hull: 0xd6a21c, due: 13, haul: 'tesla',  haulH: 1 },
  food:    { name: 'Flour, sugar & fresh food', emoji: '🌾', color: 0xe8c66a, ship: 'MV Sugar Bay', hull: 0x7a4a8c, due: 15, haul: 'diesel', haulH: 1 },
};
export const MATERIAL_IDS = Object.keys(MATERIALS);

// the works. Five in Houston, the Pass Office in Aspen.
export const WORKS = {
  threads: { name: 'Lone Star Threads',   blurb: 'shirts, caps, hoodies, jackets, flags and soft toys', emoji: '👕', needs: ['cotton'],          carrier: 'gofo',  city: 'Houston', color: 0x2f6fb5 },
  diecast: { name: 'Gulf Die-Cast Works', blurb: 'model cars, trains, ships, planes and trophies',      emoji: '🏎️', needs: ['metal', 'rubber'], carrier: 'fedex', city: 'Houston', color: 0xc8102e },
  toys:    { name: 'Bayou Toy & Brick',   blurb: 'brick sets, helmets, toys and travel goods',          emoji: '🧱', needs: ['plastic'],         carrier: 'fedex', city: 'Houston', color: 0xf2b21c },
  print:   { name: 'Bluebonnet Print House', blurb: 'posters, trading cards, books, photos and paintings', emoji: '🖼️', needs: ['paper'],        carrier: 'usps',  city: 'Houston', color: 0x3a8f5a },
  food:    { name: 'Texas Pantry Kitchens', blurb: 'groceries, drinks, sweets and fresh food',          emoji: '🥨', needs: ['food'],            carrier: 'gofo',  city: 'Houston', color: 0xe07b2a },
  passes:  { name: 'Aspen Pass Office',   blurb: 'COTA Paddock Passes',                                 emoji: '🎟️', needs: [],                  carrier: 'usps',  city: 'Aspen',   color: 0x7b2d8e },
};
export const WORK_IDS = Object.keys(WORKS);
export const CARRIERS = {
  gofo:  { name: 'GoFo',  emoji: '🚐', body: 0xffffff, accent: 0x00b140, css: '#00b140' },
  fedex: { name: 'FedEx', emoji: '🚚', body: 0xffffff, accent: 0x4d148c, accent2: 0xff6600, css: '#4d148c' },
  usps:  { name: 'USPS',  emoji: '📬', body: 0xffffff, accent: 0x004b87, accent2: 0xda291c, css: '#004b87' },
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
const FOODISH = /[\u{1F32D}-\u{1F37F}\u{1F950}-\u{1F96F}\u{1F9C0}-\u{1F9CB}\u{1FAD0}-\u{1FADB}☕\u{1F4A7}]/u;
const FOOD_WORD = /candy|jelly|juice|water|milk|cola|coffee|soda|snack|gum|mix\b/i;
// things nobody sells: prizes, autographs, sponsor gifts, what you baked yourself
const NOT_SOLD = /^(cota_autographs|cota_prize|cota_sponsor_free|gingerbread_made)$/;

export function recipeOf(item) {
  if (!item) return { works: 'toys', needs: ['plastic'], carrier: 'fedex', exempt: true };
  if (item.id === PADDOCK_PASS_ID) return { works: 'passes', needs: [], carrier: 'usps', exempt: false };
  const exempt = !(item.price > 0) || NOT_SOLD.test(item.store || '');
  let r = BY_LOOK[item.look];
  if (!r || /^(bag|bottle|can|jar|box)$/.test(item.look || '')) {
    const food = FOODISH.test(item.emoji || '') || FOOD_WORD.test(item.name || '');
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
      if (r() < lateChance) v = { m: MATERIAL_IDS[Math.floor(r() * MATERIAL_IDS.length)], back: 6 + Math.round(r() * 40) / 4, why: WHY[Math.floor(r() * WHY.length)] };
    }
    lateCache.set(d, v); return v;
  }
  // the ship with material m that is due on day d: every time on its way to the shelf
  function ship(m, d) {
    const M = MATERIALS[m], due = d * 24 + M.due, after = HOURS.unload + M.haulH;
    const L = lateOn(d), late = !!(L && L.m === m);
    // a late ship's goods are back in the shops between 6 AM and 4 PM the next day
    const arr = late ? (d + 1) * 24 + L.back - HOURS.van - HOURS.make - after : due;
    const atWorks = arr + after;
    return { m, d, name: M.ship, due, arr, late, why: late ? L.why : '', delay: arr - due, leaveDock: arr + HOURS.unload, atWorks, atShops: late ? atWorks + HOURS.make + HOURS.van : (d + 1) * 24 + HOURS.nightArrive,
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
    for (const d of near(T)) for (const m of MATERIAL_IDS) {
      const s = ship(m, d), a = s.arr;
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
      const s = shortage(m, T, 'shops');
      if (s) return { ok: false, why: 'material', material: m, ship: s, backAt: s.out[1], recipe: r };
    }
    if (bought >= shelfCount(item)) return { ok: false, why: 'soldout', backAt: (nightOf(T) + 1) * 24 + HOURS.nightArrive, recipe: r };
    return { ok: true, recipe: r };
  }
  // an online order placed at T: when the works can start it, when it leaves, when it is at the door
  function orderPlan(item, T) {
    const r = recipeOf(item);
    let start = T, waitFor = null;
    for (const m of r.needs) { const s = shortage(m, T, 'works'); if (s && s.atWorks > start) { start = s.atWorks; waitFor = { material: m, ship: s }; } }
    return { recipe: r, start, leave: start + HOURS.orderMake, arrive: start + HOURS.orderMake + HOURS.orderTrip, wait: start - T, waitFor };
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
  return `🚫 OUT OF STOCK: ${item.emoji || ''} ${item.name}. ${W.name} has no ${M.name.toLowerCase()} ${M.emoji}: the ${st.ship.name} is late (${st.ship.why}). Back on the shelf when it comes in, about ${fmtWhen(st.backAt, T)}.`;
}
