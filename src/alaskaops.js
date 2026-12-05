// alaskaops.js — Alaska Railroad operations.
// A small dispatcher: three trains shuttle over the single line under block keys, with station stops and
// layovers, and ships exchange cars on the dock tracks at Seward and Whittier.
// Only ARR consists run here. The player free-roams and rides.
//
// PURE: no three.js and no imports, so it runs in node (dev/test-alaska.mjs drives it for simulated hours
// with stand-in trains). The host supplies everything that touches the game:
//   host.routes    { star, coast, coal }, each { up, down, stops: { name: s } }
//                    up / down   the same rails as two tables, one running north and one south, so the engine
//                                always leads (a Train's first car is at its front, facing up its table)
//                    stops       where the MIDDLE of a standing train goes, measured along `up`
//   host.sidings   { seward, whittier }, each { table, s }: the dock track ship cars stand on, s = its middle
//   host.spawn(name, cars, table, sFront, info) -> entry with .train { sFront, v, length, update(dt), place() }
//   host.unspawn(entry, keepCars)   take a train off the railway (keepCars: its cars are about to be reused)
//   host.makeARRLoco(number, type), host.makeARRPassenger(n), host.makeARRFreight(types)
//   host.random()  a seeded 0..1 source (never Math.random: the railway runs the same every time)
//   host.onRadio(line), host.warn(text)

const GAP = 1.0;                // between cars (train.js COUPLER_GAP)
const ACC = 0.45, BRK = 0.7;    // m/s²

export const ALASKA_STOPS = ['seward', 'portage', 'anchorage', 'talkeetna', 'denali', 'healy', 'fairbanks'];
const NAMES = { seward: 'Seward', portage: 'Portage', anchorage: 'Anchorage', talkeetna: 'Talkeetna', denali: 'Denali Park', healy: 'Healy', fairbanks: 'Fairbanks', whittier: 'Whittier' };

export function createAlaskaOps(host) {
  const { routes, sidings } = host;
  const V = { pass: 16, freight: 13 };
  const rnd = host.random || (() => 0.5);

  let now = 0, DT = 0.25;
  const units = new Set(), scripts = [], keys = new Map();
  const radio = [], errors = [];
  const ships = { seward: null, whittier: null };      // the cars a ship left on each dock track
  const say = (who, text) => {
    const line = { t: now, who, text };
    radio.push(line);
    if (radio.length > 50) radio.shift();
    if (host.onRadio) host.onRadio(line);
  };

  const lengthOf = (cars) => cars.reduce((a, c) => a + c.length + GAP, -GAP);
  const tableOf = (u) => (u.dir > 0 ? u.route.up : u.route.down);
  // a stop, measured along the table the unit is on now
  const sOf = (u, stop) => (u.dir > 0 ? u.route.stops[stop] : u.route.up.L - u.route.stops[stop]);
  // where the front of a train of this length stands when its middle is at the stop (kept on the track)
  const frontAt = (u, stop, len) => Math.max(len + 1, Math.min(tableOf(u).L - 1, sOf(u, stop) + len / 2));

  function mkUnit(id, name, route, dir, cars, stop) {
    const u = { id, name, route, dir, cars, entry: null, train: null, where: stop, moving: false };
    u.entry = host.spawn(name, cars, tableOf(u), frontAt(u, stop, lengthOf(cars)), { id, route: route.id });
    u.train = u.entry.train;
    units.add(u);
    u.train.place();
    return u;
  }

  // One key per stretch of single line: only its holder may be on it.
  // (The keys used to be handed out and then ignored: a refused train waited once and went anyway.)
  const blockKey = (a, b) => (ALASKA_STOPS.indexOf(a) < ALASKA_STOPS.indexOf(b) ? `blk-${a}-${b}` : `blk-${b}-${a}`);
  function grant(u, key) {
    const holder = keys.get(key);
    if (holder && holder !== u) return false;
    if (!holder) { keys.set(key, u); say('Dispatcher', `${u.name} has the key ${key.slice(4)}.`); }
    return true;
  }
  function release(u, key) {
    if (keys.get(key) === u) { keys.delete(key); say('Dispatcher', `${key.slice(4)} released.`); }
  }
  function* acquire(u, key) {
    let told = false;
    while (!grant(u, key)) {
      if (!told) { told = true; say('Dispatcher', `${u.name}, hold at ${NAMES[u.where] || u.where}: ${keys.get(key).name} is on the line.`); }
      yield* wait(5);
    }
  }

  // run forward along the unit's table until the middle of the train is at the stop
  function* run(u, stop, vmax) {
    const tr = u.train;
    const target = frontAt(u, stop, tr.length);
    u.moving = true;
    for (;;) {
      const d = target - tr.sFront;
      if (d <= 0.2) break;
      const want = Math.min(vmax, Math.sqrt(2 * BRK * d) + 0.25);
      tr.v = Math.min(want, tr.v + ACC * DT);
      if (tr.v * DT > d) tr.v = d / DT;                 // never past the mark
      tr.update(DT);
      yield;
    }
    tr.v = 0;
    tr.place();
    u.moving = false;
    u.where = stop;
  }

  function* wait(sec) {
    const t = now + sec;
    while (now < t) yield;
  }

  // At a terminal the engine runs round its train: the same cars stand on the same rails, but the train now
  // faces the other way (it moves to the table that runs the other way, engine leading).
  function turn(u) {
    const tr = u.train, sRear = tr.sFront - tr.length;
    host.unspawn(u.entry, true);
    u.dir = -u.dir;
    u.cars = [u.cars[0], ...u.cars.slice(1).reverse()];
    u.entry = host.spawn(u.name, u.cars, tableOf(u), u.route.up.L - sRear, { id: u.id, route: u.route.id });
    u.train = u.entry.train;
    u.train.place();
  }

  // Denali Star: Anchorage, Talkeetna, Denali Park, Fairbanks and back, for ever
  function* denaliStar() {
    const cars = [...host.makeARRLoco('4015', 'sd70'), ...host.makeARRPassenger(4)];
    const u = mkUnit('star', 'ARR Denali Star', routes.star, +1, cars, 'anchorage');
    say('Dispatcher', 'Denali Star ready at Anchorage.');
    yield* wait(60);
    const line = ['anchorage', 'talkeetna', 'denali', 'fairbanks'], dwell = { talkeetna: 45, denali: 90 };
    for (;;) {
      const way = u.dir > 0 ? line : line.slice().reverse();
      for (let i = 0; i < way.length - 1; i++) {
        const key = blockKey(way[i], way[i + 1]);
        yield* acquire(u, key);
        say('Dispatcher', `Denali Star leaving ${NAMES[way[i]]} for ${NAMES[way[i + 1]]}.`);
        yield* run(u, way[i + 1], V.pass);
        release(u, key);
        if (dwell[way[i + 1]]) yield* wait(dwell[way[i + 1]]);
      }
      say('Dispatcher', `Denali Star arrived ${NAMES[u.where]}.`);
      yield* wait(120);
      turn(u);
      yield* wait(90);
    }
  }

  // a freight that shuttles between two sidings clear of the main line, under one key
  function* shuttle(u, a, b, key, who, layover) {
    for (;;) {
      const to = u.dir > 0 ? b : a;
      yield* acquire(u, key);
      say(who, `${u.name} leaving ${NAMES[u.where]} for ${NAMES[to]}.`);
      yield* run(u, to, V.freight);
      release(u, key);
      say(who, `${u.name} arrived ${NAMES[to]}, clear of the main.`);
      yield* wait(layover * 0.6);
      turn(u);
      yield* wait(layover * 0.4);
    }
  }

  // Coastal freight: the Seward dock track to the Anchorage yard track and back
  function* coastalFreight() {
    yield* wait(0.8);
    const cars = [...host.makeARRLoco('3012', 'gp40'), ...host.makeARRFreight(['well', 'well', 'box'])];
    const u = mkUnit('coast', 'ARR Coastal Freight', routes.coast, +1, cars, 'seward');
    say('Yardmaster', 'Coastal freight ready at Seward.');
    yield* wait(110);
    yield* shuttle(u, 'seward', 'anchorage', blockKey('seward', 'anchorage'), 'Yardmaster', 240);
  }

  // Healy coal: the mine spur at Healy to the Fairbanks yard track and back. It shares Denali–Fairbanks with
  // the Denali Star, so one of them waits for the other.
  function* healyCoal() {
    yield* wait(1.6);
    const cars = [...host.makeARRLoco('4022', 'sd70'), ...host.makeARRFreight(['hopper', 'hopper', 'hopper', 'hopper'])];
    const u = mkUnit('coal', 'ARR Healy Coal', routes.coal, +1, cars, 'healy');
    say('Dispatcher', 'Healy coal ready on the mine spur.');
    yield* wait(200);
    yield* shuttle(u, 'healy', 'fairbanks', blockKey('denali', 'fairbanks'), 'Dispatcher', 200);
  }

  // Ship call: the cars a ship left last time go back aboard, and the new ones are set on the dock track.
  // One block of cars per port at a time, so the docks never fill up (they used to be dropped on the main
  // line every 45 seconds, on top of each other).
  function receiveCarsFromShip(port, carSpecs) {
    const sd = sidings && sidings[port];
    if (!sd) return null;
    if (ships[port]) { host.unspawn(ships[port].entry, false); ships[port] = null; }
    const cars = host.makeARRFreight(carSpecs && carSpecs.length ? carSpecs : ['well', 'hopper']);
    const len = lengthOf(cars);
    const sFront = Math.max(len + 1, Math.min(sd.table.L - 1, sd.s + len / 2));
    const entry = host.spawn(`ARR ship cars at ${NAMES[port]}`, cars, sd.table, sFront, { id: 'ship-' + port, standing: true });
    entry.train.place();
    ships[port] = { entry, cars };
    say('Yardmaster', `Ship unloaded ${cars.length} cars at ${NAMES[port]}. Set on the dock track for pickup.`);
    return entry;
  }

  const SHIP_LOADS = [['well', 'well', 'box'], ['hopper', 'box'], ['well', 'box', 'box'], ['well', 'well']];
  function* shipCalls() {
    yield* wait(2.4);
    receiveCarsFromShip('seward', SHIP_LOADS[0]);
    yield* wait(0.8);
    receiveCarsFromShip('whittier', SHIP_LOADS[1]);
    for (let n = 0; ; n++) {
      yield* wait(300);
      receiveCarsFromShip(n % 2 ? 'whittier' : 'seward', SHIP_LOADS[Math.floor(rnd() * SHIP_LOADS.length) % SHIP_LOADS.length]);
    }
  }

  // The services are started once (they used to be started again on every frame of the first second).
  let started = false;
  function start() {
    started = true;
    scripts.push(denaliStar(), coastalFreight(), healyCoal(), shipCalls());
  }

  function tick(dt) {
    if (!(dt > 0)) return;
    now += dt;
    DT = dt;
    if (!started) start();
    for (let i = scripts.length - 1; i >= 0; i--) {
      try {
        if (scripts[i].next().done) scripts.splice(i, 1);
      } catch (e) {
        // one broken routine must not throw on every frame: note it, stop that routine, keep the others
        errors.push(String(e && e.stack || e));
        if (host.warn) host.warn('routine stopped: ' + (e && e.message || e));
        scripts.splice(i, 1);
      }
    }
  }

  return {
    tick, receiveCarsFromShip, units, say, grant, release, keys, radio, errors, ships,
    get now() { return now; },
    // where every train is, for boards and tests
    rows: () => [...units].map((u) => ({ id: u.id, name: u.name, dir: u.dir, where: u.where, moving: u.moving, s: u.train.sFront, v: u.train.v })),
  };
}
