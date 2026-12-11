// freighttrains.js — the freight trains you can watch carrying the ships' materials to the works (the owner, 11 Dec 2026:
// "I want them to be able to see the train that takes stuff to warehouses").
//
//   Gulf Freight              a road diesel, five coil cars of steel, two gondolas of zinc and a caboose, round the
//                             Houston–Galveston loop (the same loop as the Gulf Coast Flyer, one way round). It calls at the
//                             Galveston freight yard, where the steel and zinc from the cargo dock go on, and at the Houston
//                             freight yard at Union Station, where they come off for the Houston works.
//   Sweetwater Candy Freight  two diesels, tank cars of corn syrup, covered hoppers of sugar, milk powder and cocoa, round
//                             the California & Nevada loop. It calls at the Las Vegas freight yard for Sweetwater Candy Works.
//
// Both are ordinary automatic trains (npc.js), so they keep their distance from the passenger trains and you can hop on.
// Whether a train is carrying a load is read from the supply chain's clock (supplychain.js hauls): it is loaded at its load
// stop when the ship's material is on its way to the works, and it is empty again after the drop stop. The coils show.
//
//   const fx = createFreightTrains({ scene, tables: { gulf2, pacific }, chain, now, trains, toast })
//   fx.update(dt)   fx.state()   fx.teleports()   fx.teleport(name, spawn)   fx.runs
import { Train } from './train.js';
import { NpcController } from './npc.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildCoilCar, buildGondola, buildTankCar, buildCoveredHopper, buildCaboose } from './freightcars.js';
import { MATERIALS, fmtHour } from './supplychain.js';

// where each run calls: the middle of the yard beside the line (freightyards.js YARDS) and which way you look from it
export const FREIGHT_RUNS = [
  {
    id: 'gulffreight', name: 'Gulf Freight', color: '#8a939c', table: 'gulf2', cruise: 12, maxSpeed: 15, dwell: 45,
    mats: ['metal'], to: 'the Houston works',
    stops: [
      { name: 'Galveston Freight Yard', x: 2862, z: 1940, load: true, spawn: [2862, 1958] },
      { name: 'Houston Freight Yard', x: 2396, z: 1284, drop: true, spawn: [2396, 1303] },
    ],
    make: () => [
      buildRoadDiesel({ color: 0x23466e, accent: 0xf2c12e, number: '4401', axles: 6, length: 14, bogieSpacing: 9.6 }),
      ...[0, 1, 2, 3, 4].map(() => buildCoilCar({ deck: 0x3a3d42 })),
      buildGondola(0x3d4a5c), buildGondola(0x5a3320),
      buildCaboose(0xb3261e),
    ],
  },
  {
    id: 'candyfreight', name: 'Sweetwater Candy Freight', color: '#e0489a', table: 'pacific', cruise: 15, maxSpeed: 19, dwell: 35, distant: true,
    mats: ['sugar', 'syrup', 'cocoa', 'milk', 'fruit'], to: 'Sweetwater Candy Works',
    stops: [
      { name: 'Las Vegas Freight Yard', x: -10523, z: 1720, drop: true, load: true, spawn: [-10512, 1736] },
    ],
    make: () => [
      buildRoadDiesel({ color: 0xe0489a, accent: 0xfafafa, number: '7001', axles: 6, length: 14, bogieSpacing: 9.6 }),
      buildRoadDiesel({ color: 0xe0489a, accent: 0xfafafa, number: '7002', axles: 6, length: 14, bogieSpacing: 9.6 }),
      buildTankCar(0xe0a030), buildTankCar(0xd8324a),
      buildCoveredHopper(0xfafafa, '30117'), buildCoveredHopper(0xf4f1e4, '30122'), buildCoveredHopper(0x5a3320, '30140'),
      buildCaboose(0x2e5b7a),
    ],
  },
];

// an automatic train that tells us when it pulls up at a stop
class FreightController extends NpcController {
  constructor(train, stops, opts, onStop) { super(train, stops, opts); this.onStop = onStop; }
  update(dt, all) {
    const was = this.state;
    super.update(dt, all);
    if (was !== 'dwell' && this.state === 'dwell') this.onStop(this.stops[this.stopIdx]);
  }
}

export function createFreightTrains({ scene, tables, chain, now, trains, toast = () => {} }) {
  const runs = [];
  // is a load of this run's materials on its way to the works at T (or just landed and about to leave)?
  function live(run, T) {
    const D = Math.floor(T / 24);
    for (const d of [D - 1, D]) {
      if (d < 0) continue;
      for (const m of run.R.mats) { const s = chain.ship(m, d); if (T >= s.leaveDock - 1 && T < s.atWorks) return { m, s }; }
    }
    return null;
  }
  for (const R of FREIGHT_RUNS) {
    const table = tables[R.table]; if (!table) continue;
    const cars = R.make();
    const start = table.closestS(R.stops[0].x, R.stops[0].z) + 220;              // just past its first stop, so it sets off round the loop
    const train = new Train(R.name, table, cars, start % table.L, { maxSpeed: R.maxSpeed, maxAccel: 0.4, maxBrake: 1.2 });
    train.addToScene(scene);
    const stops = R.stops.map((s) => ({ ...s, s: (table.closestS(s.x, s.z) + train.length / 2) % table.L }));
    const run = { R, train, table, stops, loaded: false, calls: 0, last: '', carry: null, done: new Set() };
    const setLoaded = (b) => { run.loaded = b; for (const c of cars) if (c.setLoaded) c.setLoaded(b); };
    { const L0 = live(run, now()); if (L0) { run.carry = L0.m + ':' + L0.s.atWorks.toFixed(3); setLoaded(true); } else setLoaded(false); }
    run.controller = new FreightController(train, stops, { cruise: R.cruise, dwell: R.dwell }, (st) => {
      run.calls++; run.last = st.name;
      const T = now(), L = live(run, T);
      // at a drop stop the load comes off; at a load stop it goes on if a ship's material is waiting or on its way (and
      // this train has not already brought that one in)
      if (st.drop && run.loaded) { run.done.add(run.carry); setLoaded(false); }
      const key = L ? L.m + ':' + L.s.atWorks.toFixed(3) : null;
      if (st.load && L && !run.loaded && !run.done.has(key)) { run.carry = key; setLoaded(true); }
      if (run.done.size > 20) run.done = new Set([...run.done].slice(-10));
    });
    trains.push({
      train, controller: run.controller, permanent: true, distant: !!R.distant,
      def: { id: R.id, name: R.name, desc: `Freight: ${R.mats.map((m) => MATERIALS[m].name.toLowerCase()).join(', ')} for ${R.to}`, color: R.color, cruise: R.cruise },
    });
    runs.push(run);
  }
  // where a run is going next, in words
  function words(run) {
    const T = now(), c = run.controller, next = c.stops[c.stopIdx], L = live(run, T);
    const what = run.R.mats.map((m) => MATERIALS[m].name.toLowerCase()).join(', ');
    const load = run.loaded ? `loaded with ${what}` : 'running empty';
    const at = c.state === 'dwell' ? `standing at ${next.name}` : `on its way to ${next.name}`;
    return `🚂 ${run.R.name}, ${load}, is ${at}.` + (L ? ` Today's ${MATERIALS[L.m].name.toLowerCase()} is due at ${run.R.to} by ${fmtHour(L.s.atWorks)}.` : '');
  }
  const teleports = () => runs.map((r) => ({ name: 'Watch the ' + r.R.name, state: (r.loaded ? '🚂 loaded' : '🚂 empty') + ' · meets it at its next stop' }));
  function teleport(name, spawn) {
    const r = runs.find((q) => 'Watch the ' + q.R.name === name); if (!r) return false;
    const st = r.controller.stops[r.controller.stopIdx];
    spawn(st.spawn[0], st.spawn[1]);
    toast(words(r), 9000);
    return true;
  }
  return {
    runs, words: (id) => { const r = runs.find((q) => q.R.id === id); return r ? words(r) : null; }, teleports, teleport,
    state: () => runs.map((r) => {
      const c0 = r.train.cars[0].group.position;
      return { id: r.R.id, s: +r.train.sFront.toFixed(1), v: +r.train.v.toFixed(2), x: +c0.x.toFixed(1), z: +c0.z.toFixed(1), loaded: r.loaded, calls: r.calls, last: r.last, state: r.controller.state, next: r.controller.stops[r.controller.stopIdx].name };
    }),
  };
}
