// cargorules.js — the rules of AIR CARGO: things that come from other countries (the owner, 11 Dec 2026).
//
// "Some items can come from other countries. When this happens items go to brand new cargo warehouses from planes. The
// item can be complete, it just has to go through the cargo terminal. The cargo airports should have Express Shipping planes mainly
// as well as a few GOFO and Fast Express. There should be 3 airports for cargo ... near Vegas, Austin and Houston ... about 150
// planes in one in game day ... some posters, some die casts, some trains, and some base materials like plastic and
// metal ... can come to the airport then go to their factories. The loaded trucks go to the respective factories or
// shipping centers. If the item is complete it will go to a delivery center to be delivered. I want delivery centers
// outside of all major cities."
//
// This file is pure (no three.js, no DOM, no clock of its own), like supplychain.js: times are game hours since day 0,
// 0:00. cargoairports.js draws it; dev/test-cargo.mjs tests it with node.
//
//   importOf(item)                 -> null or { origin, airport, carrier, center }: an item flown in finished
//   flightsOn(airportId, d)        -> the 150 arrivals of day d at that airport (each with its stand, times and load)
//   flightAt(airportId, T)         -> the flights in the air or on the ground near T, each with { phase, k }
//   nextLanding(airportId, T)      -> the first arrival after T
//   trucksAt(airportId, T)         -> the trucks at the docks and on the road near T, each with { phase, k, dest }
//   importPlan(item, T)            -> when an order for an imported thing lands, leaves the hall and reaches the door

// ------------------------------------------------------------------ the clock
export const SEC_PER_HOUR = 320;                  // one game hour in seconds of play (1 game minute = 5.33 s)
export const PER_DAY = 150;                       // arrivals a day at each cargo airport (and as many departures)
export const SLOT = 24 / PER_DAY;                 // 0.16 h = 9.6 game minutes between landings
export const STANDS = 9;                          // freighter stands on each apron (75 m apart, room for a 747-8F)
const sec = (s) => s / SEC_PER_HOUR;
// one turn round, in game hours (motions are real-time, so these are seconds of play turned into hours)
export const TURN = {
  approach: sec(95),                              // in on the glide path from ~7 km out
  roll: sec(18),                                  // touchdown to the far end of the runway
  taxiIn: sec(64),                                // the far end, up the taxiway, into the stand
  dwell: 1.1708,                                  // on the stand: unloaded, loaded (70 min: chosen so take-offs fall halfway between
                                                  // landings, and a stand's freighter is out on the lane before the next one turns in)
  push: sec(16),                                  // pushed back onto the apron lane
  taxiOut: sec(64),                               // up the lane to the runway's end
  takeoff: sec(20),                               // the take-off roll
  climb: sec(80),                                 // away and out of sight
};
TURN.atStand = TURN.roll + TURN.taxiIn;
TURN.offStand = TURN.atStand + TURN.dwell;
TURN.rollStart = TURN.offStand + TURN.push + TURN.taxiOut;
TURN.gone = TURN.rollStart + TURN.takeoff + TURN.climb;

// ------------------------------------------------------------------ the carriers and their freighters
export const CARGO_CARRIERS = {
  dhl:   { id: 'dhl', name: 'Express Shipping', share: 0.72, prefix: 'Express Shipping', body: 0xffcc00, belly: 0xffcc00, cheat: 0xd40511, tail: 0xffcc00, mark: '#d40511', bg: '#ffcc00', css: '#ffcc00', fg: '#d40511' },
  fedex: { id: 'fedex', name: 'Fast Express', share: 0.14, prefix: 'FX', body: 0xf4f4f6, belly: 0xa9adb5, cheat: 0x4d148c, tail: 0x4d148c, mark: '#4d148c', bg: '#4d148c', css: '#4d148c', fg: '#ffffff', ex: '#ff6600' },
  gofo:  { id: 'gofo', name: 'GOFO', share: 0.14, prefix: 'GF', body: 0xf6f7f8, belly: 0xc3c8ce, cheat: 0x00a34a, tail: 0x00a34a, mark: '#00a34a', bg: '#00a34a', css: '#00a34a', fg: '#ffffff' },
};
export const CARRIER_IDS = Object.keys(CARGO_CARRIERS);
// real sizes (length, fuselage radius, wingspan), close to the real freighters
export const FREIGHTERS = {
  b777f: { name: 'Boeing 777 Freighter', spec: { L: 63.7, R: 3.1, span: 64.8, engines: 2, engR: 1.75, engLen: 6.2, freighter: true, sweep: 31.6, chord: 12, finH: 9.4 } },
  b767f: { name: 'Boeing 767-300 Freighter', spec: { L: 54.9, R: 2.5, span: 47.6, engines: 2, engR: 1.4, freighter: true, sweep: 31.5, chord: 9, finH: 8.2 } },
  a330f: { name: 'Airbus A330-200 Freighter', spec: { L: 58.8, R: 2.82, span: 60.3, engines: 2, engR: 1.5, freighter: true, sweep: 30, chord: 10.5, finH: 8.6 } },
  b757f: { name: 'Boeing 757-200 Freighter', spec: { L: 47.3, R: 1.88, span: 38, engines: 2, engR: 1.12, freighter: true, sweep: 25, chord: 7.5, finH: 6.6 } },
  md11f: { name: 'MD-11 Freighter', spec: { L: 61.6, R: 3.0, span: 51.7, engines: 2, tri: true, engR: 1.4, freighter: true, sweep: 35, chord: 10, finH: 9.0 } },
  b748f: { name: 'Boeing 747-8 Freighter', spec: { L: 76.3, R: 3.25, span: 68.4, engines: 4, engR: 1.32, hump: true, freighter: true, sweep: 37.5, chord: 13.5, finH: 9.8 } },
};
export const FLEETS = {
  dhl: ['b777f', 'b767f', 'a330f', 'b757f', 'b767f', 'a330f', 'b748f', 'b757f'],
  fedex: ['b777f', 'md11f', 'b767f', 'md11f'],
  gofo: ['a330f', 'b767f', 'b757f'],
};

// ------------------------------------------------------------------ where things come from
export const ORIGINS = [
  { city: 'Leipzig', country: 'Germany', flag: '🇩🇪' },
  { city: 'Hong Kong', country: 'Hong Kong', flag: '🇭🇰' },
  { city: 'Shanghai', country: 'China', flag: '🇨🇳' },
  { city: 'Shenzhen', country: 'China', flag: '🇨🇳' },
  { city: 'Tokyo', country: 'Japan', flag: '🇯🇵' },
  { city: 'Seoul', country: 'South Korea', flag: '🇰🇷' },
  { city: 'Taipei', country: 'Taiwan', flag: '🇹🇼' },
  { city: 'Singapore', country: 'Singapore', flag: '🇸🇬' },
  { city: 'Milan', country: 'Italy', flag: '🇮🇹' },
  { city: 'Cologne', country: 'Germany', flag: '🇩🇪' },
  { city: 'East Midlands', country: 'England', flag: '🇬🇧' },
  { city: 'Paris', country: 'France', flag: '🇫🇷' },
  { city: 'Liège', country: 'Belgium', flag: '🇧🇪' },
  { city: 'Billund', country: 'Denmark', flag: '🇩🇰' },
  { city: 'Mexico City', country: 'Mexico', flag: '🇲🇽' },
  { city: 'Toronto', country: 'Canada', flag: '🇨🇦' },
  { city: 'Dubai', country: 'United Arab Emirates', flag: '🇦🇪' },
  { city: 'Sydney', country: 'Australia', flag: '🇦🇺' },
];

// the three cargo airports (their places and sizes are route.js CARGO_AIRPORTS). dir: the way the runway is used
// (landings and take-offs both go towards local +z * dir, over open land); mats: the base materials flown in here and
// the works they go to by truck; center: the delivery center its finished imports go to; also: the other centers and
// shipping centers its trucks run to.
export const CARGO_SITES = {
  cargo_austin:  { dir: 1, mats: ['rubber', 'plastic'], center: 'austin', also: ['sanantonio', 'sat1'], works: 'Houston' },
  cargo_houston: { dir: -1, mats: ['plastic', 'metal'], center: 'houston', also: ['sanantonio', 'houston_works'], works: 'Houston' },
  cargo_vegas:   { dir: 1, mats: ['cocoa', 'sugar'], center: 'vegas', also: ['las1', 'candy'], works: 'Las Vegas' },
};
export const CARGO_IDS = Object.keys(CARGO_SITES);
// where loaded trucks go. kind: 'center' (a delivery center: finished things, then vans to the door), 'works' (a
// factory: base materials), 'shipping' (a big shipping center that sends parcels on)
export const DESTS = {
  austin:        { kind: 'center', name: 'Austin Delivery Center', city: 'Austin' },
  houston:       { kind: 'center', name: 'Houston Delivery Center', city: 'Houston' },
  sanantonio:    { kind: 'center', name: 'San Antonio Delivery Center', city: 'San Antonio' },
  vegas:         { kind: 'center', name: 'Las Vegas Delivery Center', city: 'Las Vegas' },
  houston_works: { kind: 'works', name: 'the Houston Works', city: 'Houston' },
  candy:         { kind: 'works', name: 'Sweetwater Candy Works', city: 'Las Vegas' },
  sat1:          { kind: 'shipping', name: 'River Shop SAT1 (New Braunfels)', city: 'New Braunfels' },
  las1:          { kind: 'shipping', name: 'River Shop LAS1 (Las Vegas)', city: 'Las Vegas' },
};
// the delivery centers "outside of all major cities": one for each big city, fed by the nearest cargo airport
export const CENTER_FROM = { austin: 'cargo_austin', sanantonio: 'cargo_houston', houston: 'cargo_houston', vegas: 'cargo_vegas' };

// ------------------------------------------------------------------ which things are flown in
// Some posters, some die-casts, some trains: a fixed share of each (picked by a hash of the item's id, so the same ones
// every visit), never Rosso Racing things (they go through the Rosso Racing Warehouse, supplychain.js HUBS), never food, sweets,
// cards or passes. A thing flown in is finished: it needs no material from the ships.
const IMPORT_LOOKS = {
  poster: 0.4, painting: 0.35, photo: 0.3,                                   // posters and prints
  f1: 0.45, roadmodel: 0.5, gt3: 0.45, monster: 0.35, car: 0.35, plane: 0.4, ship: 0.35, model: 0.3, trophy: 0.25,   // die-casts
  loco: 0.5, dsmodel: 0.4,                                                   // model trains
};
const FERRARI = /ferrari|racing team|home base|fast horse/i;
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// which country a kind of thing comes from (a few real places that make them)
const MAKERS = {
  poster: ['Milan', 'Paris', 'East Midlands', 'Tokyo'], painting: ['Paris', 'Milan'], photo: ['Tokyo', 'Paris'],
  f1: ['Shenzhen', 'Hong Kong', 'Milan', 'Cologne'], roadmodel: ['Shenzhen', 'Hong Kong', 'Tokyo'], gt3: ['Shenzhen', 'Cologne'], monster: ['Shenzhen', 'Mexico City'],
  car: ['Shenzhen', 'Hong Kong'], plane: ['Hong Kong', 'Leipzig'], ship: ['Seoul', 'Singapore'], model: ['Shanghai', 'Taipei'], trophy: ['Milan', 'Dubai'],
  loco: ['Leipzig', 'Billund', 'Tokyo', 'Shanghai'], dsmodel: ['Leipzig', 'Tokyo'],
};
const CENTER_OF_STORE = [[/austin|atx|cota|fourseason|church|circuit/i, 'austin'], [/vegas|sweetwater|nevada/i, 'vegas'], [/sanantonio|alamo|\bsa_|hyatt/i, 'sanantonio']];
export function importOf(item) {
  if (!item || !(item.price > 0) || item.card || item.pass || item.train) return null;
  const share = IMPORT_LOOKS[item.look];
  if (!share) return null;
  if (FERRARI.test(item.name || '') || FERRARI.test(item.sub || '') || /ferrari/i.test(item.store || '') || item.ferrari) return null;
  const h = hash(String(item.id || item.name || ''));
  if ((h % 1000) / 1000 >= share) return null;
  const makers = MAKERS[item.look] || ['Hong Kong'], city = makers[(h >>> 10) % makers.length], origin = ORIGINS.find((o) => o.city === city) || ORIGINS[1];
  // it lands at the cargo airport nearest the city it is sold in (Houston's by default), and goes on to that city's center
  let center = 'houston';
  for (const [re, c] of CENTER_OF_STORE) if (re.test(item.store || '') || re.test(item.id || '')) { center = c; break; }
  const airport = CENTER_FROM[center];
  // Express Shipping brings most; Fast Express and GOFO a few (the same split as the planes)
  const r = ((h >>> 20) % 100) / 100, carrier = r < CARGO_CARRIERS.dhl.share ? 'dhl' : r < CARGO_CARRIERS.dhl.share + CARGO_CARRIERS.fedex.share ? 'fedex' : 'gofo';
  return { origin, airport, carrier, center };
}

// ------------------------------------------------------------------ the day's flights
function rngOf(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SEEDS = { cargo_austin: 4101, cargo_houston: 4102, cargo_vegas: 4103 };
const _days = new Map();
// the 150 arrivals of day d. N (the flight's number counted from day 0) decides its stand, so the stands carry on
// round past midnight. Each lands SLOT hours after the one before (a second either way).
export function flightsOn(airportId, d) {
  const key = airportId + ':' + d; if (_days.has(key)) return _days.get(key);
  const S = CARGO_SITES[airportId]; if (!S || d < 0) return [];
  const out = [];
  for (let n = 0; n < PER_DAY; n++) {
    const N = d * PER_DAY + n, r = rngOf((SEEDS[airportId] || 4100) * 7919 + N * 2654435761);
    const c = r(), carrier = c < CARGO_CARRIERS.dhl.share ? 'dhl' : c < CARGO_CARRIERS.dhl.share + CARGO_CARRIERS.fedex.share ? 'fedex' : 'gofo';
    const fleet = FLEETS[carrier], type = fleet[Math.floor(r() * fleet.length)], from = ORIGINS[Math.floor(r() * ORIGINS.length)];
    const land = N * SLOT + (r() - 0.5) * 0.006;
    // what it brings: parcels and finished goods always; base materials on about one flight in three
    const mat = r() < 0.34 ? S.mats[Math.floor(r() * S.mats.length)] : null;
    const num = CARGO_CARRIERS[carrier].prefix + ' ' + (carrier === 'dhl' ? 100 + Math.floor(r() * 900) : carrier === 'fedex' ? 1000 + Math.floor(r() * 9000) : 10 + Math.floor(r() * 90));
    out.push({ airport: airportId, N, n, d, carrier, type, from, num, mat, stand: N % STANDS, land,
      start: land - TURN.approach, atStand: land + TURN.atStand, offStand: land + TURN.offStand, rollStart: land + TURN.rollStart, gone: land + TURN.gone,
      to: ORIGINS[Math.floor(r() * ORIGINS.length)] });
  }
  _days.set(key, out);
  if (_days.size > 24) _days.delete(_days.keys().next().value);
  return out;
}
// where a flight is at T: phase 'approach' | 'roll' | 'taxiIn' | 'stand' | 'push' | 'taxiOut' | 'takeoff' | 'climb', and
// k (0..1 through that phase); null before it is in sight or after it has gone
const PHASES = [['approach', -TURN.approach, 0], ['roll', 0, TURN.roll], ['taxiIn', TURN.roll, TURN.atStand], ['stand', TURN.atStand, TURN.offStand],
  ['push', TURN.offStand, TURN.offStand + TURN.push], ['taxiOut', TURN.offStand + TURN.push, TURN.rollStart], ['takeoff', TURN.rollStart, TURN.rollStart + TURN.takeoff], ['climb', TURN.rollStart + TURN.takeoff, TURN.gone]];
export function phaseOf(f, T) {
  const t = T - f.land;
  for (const [phase, a, b] of PHASES) if (t >= a && t < b) return { phase, k: (t - a) / (b - a) };
  return null;
}
// every flight that is in sight at T (in the air near the field, rolling, taxiing or on a stand)
export function flightAt(airportId, T) {
  const D = Math.floor(T / 24), out = [];
  for (const d of [D - 1, D]) for (const f of flightsOn(airportId, d)) { if (T < f.start || T >= f.gone) continue; const p = phaseOf(f, T); if (p) out.push({ ...f, ...p }); }
  if (T >= (D + 1) * 24 - TURN.approach) for (const f of flightsOn(airportId, D + 1)) { if (T < f.start) continue; const p = phaseOf(f, T); if (p) out.push({ ...f, ...p }); }
  return out;
}
export function nextLanding(airportId, T) {
  const D = Math.floor(T / 24);
  for (const d of [D, D + 1]) for (const f of flightsOn(airportId, d)) if (f.land > T) return f;
  return null;
}
// the next landing at that airport of a plane of that carrier
export function nextLandingBy(airportId, carrier, T) {
  const D = Math.floor(T / 24);
  for (const d of [D, D + 1, D + 2]) for (const f of flightsOn(airportId, d)) if (f.land > T && f.carrier === carrier) return f;
  return nextLanding(airportId, T);
}

// ------------------------------------------------------------------ the trucks at the docks
// Each airport has DOCKS truck doors along the back of its cargo halls. Every TRUCK_CYCLE hours a truck comes in along
// the roads, backs onto each door, is loaded for TRUCK_LOAD hours and leaves for its destination. The doors are
// staggered so a truck comes in or goes out every couple of game minutes.
export const DOCKS = 24;
export const TRUCK = { cycle: 1.2, arrive: sec(70), load: 0.7, leave: sec(70) };
const TRUCK_DESTS = { cargo_austin: ['austin', 'austin', 'sanantonio', 'sat1', 'houston_works'], cargo_houston: ['houston', 'houston', 'sanantonio', 'houston_works', 'houston_works'], cargo_vegas: ['vegas', 'vegas', 'las1', 'candy', 'candy'] };
export function truckRun(airportId, dock, m) {
  const r = rngOf((SEEDS[airportId] || 4100) * 131 + dock * 977 + m * 7);
  const t0 = m * TRUCK.cycle + (dock / DOCKS) * TRUCK.cycle + r() * 0.05;
  const list = TRUCK_DESTS[airportId], dest = list[Math.floor(r() * list.length)];
  const S = CARGO_SITES[airportId], mat = DESTS[dest].kind === 'works' ? S.mats[Math.floor(r() * S.mats.length)] : null;
  const carrier = DESTS[dest].kind === 'center' ? (r() < 0.7 ? 'dhl' : r() < 0.5 ? 'fedex' : 'gofo') : 'dhl';
  return { airport: airportId, dock, m, dest, mat, carrier, comeIn: t0, docked: t0 + TRUCK.arrive, pullOut: t0 + TRUCK.arrive + TRUCK.load, gone: t0 + TRUCK.arrive + TRUCK.load + TRUCK.leave };
}
// every truck at (or coming to, or leaving) the docks at T: phase 'in' | 'dock' | 'out', k 0..1
export function trucksAt(airportId, T) {
  const out = [];
  for (let dock = 0; dock < DOCKS; dock++) {
    const m0 = Math.floor((T - (dock / DOCKS) * TRUCK.cycle) / TRUCK.cycle);
    for (const m of [m0 - 1, m0]) {
      const t = truckRun(airportId, dock, m);
      if (T < t.comeIn || T >= t.gone) continue;
      const phase = T < t.docked ? 'in' : T < t.pullOut ? 'dock' : 'out';
      const k = phase === 'in' ? (T - t.comeIn) / TRUCK.arrive : phase === 'dock' ? (T - t.docked) / TRUCK.load : (T - t.pullOut) / TRUCK.leave;
      out.push({ ...t, phase, k });
    }
  }
  return out;
}

// ------------------------------------------------------------------ an order for a thing that is flown in
// It is picked off the next freighter of its carrier to land at its airport, goes through the cargo hall, on a truck to
// the delivery center, and on a van to the door.
export const IMPORT_HOURS = { hall: 0.25, truck: 0.35, van: 1 / 6 };
export function importPlan(item, T) {
  const im = importOf(item); if (!im) return null;
  const f = nextLandingBy(im.airport, im.carrier, T);
  const land = f ? f.land : T, hallOut = land + IMPORT_HOURS.hall, atCenter = hallOut + IMPORT_HOURS.truck, arrive = atCenter + IMPORT_HOURS.van;
  return { ...im, flight: f, land, hallOut, atCenter, arrive, wait: atCenter - T };
}

// ------------------------------------------------------------------ the words
export const airportName = (id, names) => (names && names[id]) || ({ cargo_austin: 'Austin Air Cargo Center', cargo_houston: 'Houston Air Cargo Center', cargo_vegas: 'Las Vegas Air Cargo Center' })[id] || id;
export function importWords(im) {
  if (!im) return '';
  const C = CARGO_CARRIERS[im.carrier], D = DESTS[im.center];
  return `Made in ${im.origin.country} ${im.origin.flag} · flown from ${im.origin.city} by ${C.name} to the ${airportName(im.airport)} · on to the ${D.name}`;
}

// ------------------------------------------------------------------ the delivery centers (route.js DELIVERY_CENTERS)
// One outside each big city (Austin, Houston, San Antonio, Las Vegas). Trucks from the nearest cargo airport back onto its
// three docks and are unloaded; vans in the carriers' colours leave all day with the parcels and come back empty.
export const CENTER_DOCKS = 3;
export const CENTER_TRUCK = { cycle: 0.75, arrive: sec(60), unload: 0.3, leave: sec(60) };
const CENTER_SEED = { austin: 51, houston: 52, sanantonio: 53, vegas: 54 };
export function centerTruckRun(centerId, dock, m) {
  const r = rngOf((CENTER_SEED[centerId] || 50) * 389 + dock * 613 + m * 11);
  const t0 = m * CENTER_TRUCK.cycle + (dock / CENTER_DOCKS) * CENTER_TRUCK.cycle + r() * 0.04;
  const c = r(), carrier = c < 0.7 ? 'dhl' : c < 0.85 ? 'fedex' : 'gofo';
  return { center: centerId, dock, m, carrier, from: CENTER_FROM[centerId], comeIn: t0, docked: t0 + CENTER_TRUCK.arrive, pullOut: t0 + CENTER_TRUCK.arrive + CENTER_TRUCK.unload, gone: t0 + CENTER_TRUCK.arrive + CENTER_TRUCK.unload + CENTER_TRUCK.leave };
}
// the trucks at (or coming to, or leaving) a center's docks at T: phase 'in' | 'dock' | 'out', k 0..1
export function centerTrucksAt(centerId, T) {
  const out = [];
  for (let dock = 0; dock < CENTER_DOCKS; dock++) {
    const m0 = Math.floor((T - (dock / CENTER_DOCKS) * CENTER_TRUCK.cycle) / CENTER_TRUCK.cycle);
    for (const m of [m0 - 1, m0]) {
      const t = centerTruckRun(centerId, dock, m);
      if (T < t.comeIn || T >= t.gone) continue;
      const phase = T < t.docked ? 'in' : T < t.pullOut ? 'dock' : 'out';
      const k = phase === 'in' ? (T - t.comeIn) / CENTER_TRUCK.arrive : phase === 'dock' ? (T - t.docked) / CENTER_TRUCK.unload : (T - t.pullOut) / CENTER_TRUCK.leave;
      out.push({ ...t, phase, k });
    }
  }
  return out;
}
// the vans: one leaves every EVERY hours and one comes back every EVERY hours (half a slot later); each drive in sight
// takes DRIVE hours (out of the building, across the lot and away down the road, or the other way)
export const CENTER_VAN = { every: 0.05, drive: sec(55) };
export function centerVansAt(centerId, T) {
  const out = [], E = CENTER_VAN.every, D = CENTER_VAN.drive;
  for (const [dir, off] of [['out', 0], ['in', E / 2]]) {
    const n1 = Math.floor((T - off) / E);
    for (let n = n1 - Math.ceil(D / E); n <= n1; n++) {
      const t0 = n * E + off, k = (T - t0) / D;
      if (k < 0 || k >= 1) continue;
      const r = rngOf((CENTER_SEED[centerId] || 50) * 7121 + n * 31 + (dir === 'in' ? 17 : 0)), c = r();
      out.push({ dir, n, k, carrier: c < 0.6 ? 'dhl' : c < 0.8 ? 'fedex' : 'gofo' });
    }
  }
  return out;
}
