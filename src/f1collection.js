// f1collection.js — the life-size grand prix cars you can buy at the TX Speedway paddock showroom, and which home each one
// lives at. Pure data and rules (no THREE, no DOM) so node can test it: dev/test-f1collection.mjs.
//
// Asked for on 5 Dec 2026: "an area in the paddock where you can buy life size F1 cars that they deliver to your
// house": a Blue Bull Racing, a Junior Bull, the Rosso Racing F2004, the SF-25 and the SF-26 "and some more". The owner picked every 2026
// team plus a few famous older Ferraris, 50,000 coins a car and 100,000 for a Rosso Racing; the BONO code makes them free
// like everything else. A car ships from the Houston works by train and flatbed truck to one of four homes:
//   durango    Jack's Mansion, on the Durango & Silverton          (jackmansion.js)
//   telluride  the Sky Mansion, by Telluride                       (mansion.js)
//   aspen      Jack's Aspen Lodge, on its own mountain              (aspenmansion.js)
//   austin     the Grand Prix Plaza in downtown Austin (a display plaza, not a house)
//   vault      the F1 Hall at Jack's Collection Mansion, beside Jack's Mansion; a car lift takes it up from Jack's road (f1lift.js)
//
//   F1_CARS                 the catalogue: { id, name, short, year, team, price, build: buildF1Car options, ferrari }
//   HOMES                   { id: { name, short, slots } }
//   createCollection(store) owned cars and deliveries, saved with store.get / store.set (localStorage in the game)

export const FERRARI_PRICE = 100000, CAR_PRICE = 50000;

// buildF1Car options for each car (gfx/f1car.js): a 2026 car is its team (and the first driver's number); a classic
// is its own model key, drawn in the shape of its own era
const T26 = (id, team, car, number, extra = {}) => ({ id, name: `${team} ${car}`, short: car, year: 2026, team, price: team === 'Rosso Racing' ? FERRARI_PRICE : CAR_PRICE, ferrari: team === 'Rosso Racing', build: { team, number }, ...extra });
const CLASSIC = (id, model, name, short, year, number, blurb) => ({ id, name, short, year, team: 'Rosso Racing', price: FERRARI_PRICE, ferrari: true, classic: true, build: { model, number }, blurb });

export const F1_CARS = [
  // the five asked for by name
  T26('sf26', 'Rosso Racing', 'SF-26', 16, { blurb: 'This year\'s Rosso Racing, the car Charles Driver One and Lewis Driver Two race.' }),
  CLASSIC('f2004', 'f2004', 'Rosso Racing F2004', 'F2004', 2004, 1, 'Michael Champion Driver\'s 2004 car: 15 wins in 18 races, the fastest V10 Rosso Racing of them all.'),
  CLASSIC('sf25', 'sf25', 'Rosso Racing SF-25', 'SF-25', 2025, 16, 'Last year\'s Rosso Racing, the first one Lewis Driver Two drove in red.'),
  T26('rb22', 'Blue Bull Racing', 'RB22', 3, { blurb: 'Max Verstappen\'s 2026 Blue Bull Racing, with Blue Bull Racing\'s own new engine.' }),
  T26('vcarb03', 'Junior Bull', 'Junior Bull 03', 30, { name: 'Junior Bull Junior Bull 03', blurb: 'The Junior Bull: Blue Bull Racing\'s second team, white with blue.' }),
  // every other 2026 team
  T26('mcl40', 'Papaya Racing', 'MCL40', 1, { blurb: 'The champions\' papaya Papaya Racing.' }),
  T26('w17', 'Silver Arrow', 'W17', 63, { blurb: 'The silver and teal Silver Arrow.' }),
  T26('amr26', 'British Green', 'AMR26', 14, { blurb: 'British Green\'s racing green, with a Engine Maker engine for 2026.' }),
  T26('fw48', 'Blue Team', 'FW48', 23, { blurb: 'The blue Blue Team.' }),
  T26('a526', 'Blue Pink Racing', 'A526', 10, { blurb: 'Pierre Driver Three\'s blue and pink Blue Pink Racing.' }),
  T26('vf26', 'American Racing', 'VF-26', 31, { blurb: 'The white and red American Racing, the American team.' }),
  T26('r26', 'German Luxury', 'R26', 27, { blurb: 'German Luxury\'s very first F1 car, silver and red. Gabi and Nico drive it.' }),
  T26('mac26', 'Luxury American', 'MAC-26', 11, { blurb: 'Luxury American\'s first F1 car, the newest team on the grid.' }),
  // famous older Ferraris
  CLASSIC('f2002', 'f2002', 'Rosso Racing F2002', 'F2002', 2002, 1, 'Champion Driver\'s 2002 car, which won 15 races.'),
  CLASSIC('f2007', 'f2007', 'Rosso Racing F2007', 'F2007', 2007, 6, 'Kimi Raikkonen\'s 2007 championship car.'),
  CLASSIC('sf90', 'sf90', 'Rosso Racing SF90', 'SF90', 2019, 16, 'Charles Driver One\'s 2019 car, his first Rosso Racing win at Spa and then Monza.'),
  CLASSIC('641', '641', 'Rosso Racing 641', '641', 1990, 1, 'Alain Prost\'s 1990 Rosso Racing, so beautiful a museum in New York keeps one.'),
  CLASSIC('312t', '312t', 'Rosso Racing 312T', '312T', 1975, 12, 'Niki Lauda\'s 1975 championship car, with the tall airbox.'),
];
export const carById = (id) => F1_CARS.find((c) => c.id === id) || null;

export const HOMES = {
  durango: { name: 'Jack\'s Mansion, Durango', short: 'Durango', slots: 6 },
  telluride: { name: 'Sky Mansion, Telluride', short: 'Telluride', slots: 6 },
  aspen: { name: 'Aspen Lodge', short: 'Aspen', slots: 6 },
  austin: { name: 'Grand Prix Plaza, Austin', short: 'Austin plaza', slots: 10 },
  vault: { name: 'Jack\'s Collection Mansion, F1 Hall', short: 'Collection Mansion', slots: 8 },
};
export const HOME_IDS = Object.keys(HOMES);

const KEY = 'tcnm_f1cars';

// store: { get(key) -> string | null, set(key, string) }
export function createCollection(store) {
  let state = { cars: [], orders: [], seq: 0 };
  try { const s = JSON.parse(store.get(KEY) || 'null'); if (s && Array.isArray(s.cars)) state = { cars: s.cars, orders: Array.isArray(s.orders) ? s.orders : [], seq: s.seq | 0 }; } catch (e) { /* a fresh start */ }
  // drop anything a later version no longer sells
  state.cars = state.cars.filter((c) => carById(c.id) && HOMES[c.home]);
  state.orders = state.orders.filter((o) => carById(o.id) && HOMES[o.home]);
  const save = () => { try { store.set(KEY, JSON.stringify(state)); } catch (e) { /* this visit only */ } };

  const at = (home) => state.cars.filter((c) => c.home === home);
  const coming = (home) => state.orders.filter((o) => o.home === home);
  // the first free bay at a home (a car on its way already holds its bay)
  function freeSlot(home) {
    const used = new Set([...at(home), ...coming(home)].map((c) => c.slot));
    for (let i = 0; i < HOMES[home].slots; i++) if (!used.has(i)) return i;
    return -1;
  }
  return {
    get cars() { return state.cars; },
    get orders() { return state.orders; },
    at, coming, freeSlot,
    owns: (id) => state.cars.some((c) => c.id === id) || state.orders.some((o) => o.id === id),
    count: (id) => state.cars.filter((c) => c.id === id).length + state.orders.filter((o) => o.id === id).length,
    // a paid order: the car is now on its way. Returns the order, or null when that home is full.
    order(id, home) {
      if (!carById(id) || !HOMES[home]) return null;
      const slot = freeSlot(home);
      if (slot < 0) return null;
      const o = { n: ++state.seq, id, home, slot };
      state.orders.push(o);
      save();
      return o;
    },
    // the truck has backed it into its bay
    deliver(n) {
      const i = state.orders.findIndex((o) => o.n === n);
      if (i < 0) return null;
      const [o] = state.orders.splice(i, 1);
      const car = { id: o.id, home: o.home, slot: o.slot, n: o.n };
      state.cars.push(car);
      save();
      return car;
    },
    // after a reload, anything that was still on the road arrives at once
    deliverAll() { const out = []; for (const o of [...state.orders]) out.push(this.deliver(o.n)); return out; },
  };
}
