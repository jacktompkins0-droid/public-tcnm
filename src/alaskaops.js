// alaskaops.js — Alaska Railroad operations: a dispatcher, a timetable, and the trains that keep to them.
//
// Every train runs round a CLOSED cycle (alaska-integration.js builds them): out along the line, round the
// turning loop at the far end, back, and round the loop at the home end. So an engine always leads and nothing
// ever jumps: a train turns by driving round a loop, the way a real railroad turns a train on a loop or a wye.
//
// SAFETY. The line is single track. Each stretch of single line (and each loop, platform and siding berth) has a
// KEY. Before a train leaves a stop it must hold the key of every section between where it stands and where it
// will stop next; it asks for all of them at once and takes none until it can have them all (so two trains can
// never each hold half of what the other needs). As its rear clears a section it hands that key back. Two
// Denali Stars pass at Hurricane: the northbound one stands on the main, the southbound one on the siding.
//
// TIMETABLE. There is no clock to wait for: a train leaves a stop when its call is over and the line ahead is
// clear. But the railway always starts the same way and runs on its own clock whether or not anybody is in
// Alaska (when you arrive the dispatcher is run forward to the present, fast, with no drawing: catchUp), so it
// is the same railway every time, and forecast() can say when each train will next leave each end of its run.
//
// PURE: no three.js and no imports, so it runs in node (dev/test-alaska-ops.mjs drives it for simulated days).
// The host supplies:
//   host.cycles   { id: { table (closed), L, keys: { key: [[c0, c1], …] }, stops: [{ id, name, c, dwell, terminus }], limit(c) } }
//   host.services [{ id, name, cycle, make() -> cars, start (stop id), delay, speed, kind: 'pass' | 'freight' }]
//   host.sidings  { seward, whittier }, each { table, s }: the dock tracks ship cars stand on
//   host.spawn(name, cars, table, sFront, info) -> entry with .train { sFront, v, length, update(dt), place() }
//   host.unspawn(entry, keepCars), host.makeARRFreight(types), host.random(), host.onRadio(line), host.warn(text)

const GAP = 1.0;                // between cars (train.js COUPLER_GAP)
const ACC = 0.4, BRK = 0.6;     // m/s²

const wrap = (s, L) => ((s % L) + L) % L;

export function createAlaskaOps(host) {
  const { cycles, sidings } = host;
  const rnd = host.random || (() => 0.5);

  let now = 0, DT = 0.25, fast = false;
  const units = [], scripts = [], keys = new Map();
  const radio = [], errors = [], log = [], departures = [];
  const ships = { seward: null, whittier: null };
  const say = (who, text) => {
    const line = { t: now, who, text };
    radio.push(line);
    if (radio.length > 50) radio.shift();
    if (host.onRadio && !fast) host.onRadio(line);
  };
  const lengthOf = (cars) => cars.reduce((a, c) => a + c.length + GAP, -GAP);

  // ---- where a key's sections lie ahead of a point: intervals [a, b] measured forward from `u0` ----
  // does any part of [d0, d1] (forward distances from u0, d1 >= d0) lie on one of the cycle's spans of `key`?
  function touches(cy, key, u0, d0, d1) {
    const spans = cy.keys[key];
    if (!spans) return false;
    const L = cy.L;
    for (const [a, b] of spans) {
      const da = wrap(a - u0, L), db = da + (b - a);
      // the span may also lie one lap back (it covers u0 itself)
      if (db >= d0 && da <= d1) return true;
      if (db - L >= d0 && da - L <= d1) return true;
    }
    return false;
  }
  const keysOn = (cy, u0, d0, d1) => Object.keys(cy.keys).filter((k) => touches(cy, k, u0, d0, d1));

  // Someone from outside the timetable (the port of Whittier's road freight) can ask for a set of keys with
  // `request`, naming the stretch of railway they lie in (the keys and the passing sidings between them); while it
  // waits, no train that is not already in that stretch may enter it, so the stretch empties for it (otherwise
  // trains coming and going would keep the whole set from ever being free at once). A train already in it moves on
  // as before, so nothing is shut in.
  const waiting = new Map();                     // outside holder -> the stretch it is waiting for (keys)
  const reserved = (u, k) => { for (const [w, ks] of waiting) if (w !== u && ks.includes(k)) return true; return false; };
  function tryTake(u, want) {
    for (const k of want) { const h = keys.get(k); if (h && h !== u) return false; }
    if (waiting.size && !waiting.has(u) && ![...u.held].some((k) => reserved(u, k)) && want.some((k) => !u.held.has(k) && reserved(u, k))) return false;
    for (const k of want) if (!keys.has(k)) { keys.set(k, u); u.held.add(k); }
    return true;
  }
  function give(u, k) { if (keys.get(k) === u) { keys.delete(k); u.held.delete(k); } }

  // ---- one train ----
  // It is set down at its start stop once the keys of where it would stand are free (the timetable has two
  // trains on most cycles, which would otherwise be set down on top of each other).
  function* enter(sv) {
    const cy = cycles[sv.cycle];
    const i0 = Math.max(0, cy.stops.findIndex((q) => q.id === sv.start));
    const st = cy.stops[i0];
    const cars = sv.cars0 || sv.make();
    sv.cars0 = null;
    const len = lengthOf(cars);
    const front = wrap(st.c + len / 2, cy.L), rear = wrap(front - len, cy.L);
    const u = { id: sv.id, name: sv.name, sv, cy, cars, len, stop: i0, where: st.name, moving: false, held: new Set(), waitedFor: 0, waits: [], trips: 0, maxStand: 0, standSince: now, entry: null, train: null };
    const need = keysOn(cy, rear, 0, len);
    while (!tryTake(u, need)) yield* wait(5);
    u.entry = host.spawn(sv.name, cars, cy.table, front, { id: sv.id, cycle: sv.cycle, kind: sv.kind });
    u.train = u.entry.train;
    if (!fast) u.train.place();
    units.push(u);
    yield* service(u);
  }

  function* wait(sec) { const t = now + sec; while (now < t) yield; }

  // run forward until the middle of the train is at cycle position c (always forward round the cycle)
  function* run(u, c, vmax) {
    const tr = u.train, cy = u.cy, L = cy.L, len = u.len;
    const start = tr.sFront, total = wrap(c + len / 2 - start, L);
    let done = 0;
    u.moving = true;
    while (total - done > 0.15) {
      const d = total - done;
      const lim = cy.limit ? Math.min(cy.limit(tr.sFront), cy.limit(wrap(tr.sFront - len, L)), cy.limit(wrap(tr.sFront - len / 2, L))) : vmax;
      const ahead = cy.limitAhead ? cy.limitAhead(tr.sFront) : vmax;
      const want = Math.min(vmax, lim, ahead, Math.sqrt(2 * BRK * d) + 0.2);
      let v = tr.v < want ? Math.min(want, tr.v + ACC * DT) : Math.max(want, tr.v - BRK * 1.6 * DT);
      if (v * DT > d) v = d / DT;
      tr.v = v;
      done += v * DT;
      if (fast) tr.sFront = wrap(tr.sFront + v * DT, L);
      else { tr.update(DT); tr.sFront = wrap(start + done, L); }
      // hand back each key whose sections the train has now cleared (none of them left between its rear and the stop)
      if (u.held.size) {
        const rear = wrap(tr.sFront - len, L), left = Math.max(total - done, u.until == null ? 0 : wrap(u.until + len / 2 - tr.sFront, L));
        for (const k of [...u.held]) if (!touches(cy, k, rear, 0, len + left)) give(u, k);
      }
      yield;
    }
    tr.v = 0;
    tr.sFront = wrap(start + total, L);
    if (!fast) tr.place();
    u.moving = false;
  }

  function* service(u) {
    const cy = u.cy, sv = u.sv, n = cy.stops.length;
    u.standSince = now;
    if (sv.delay) yield* wait(sv.delay);
    for (;;) {
      const here = cy.stops[u.stop];
      // dwell, then (at a terminus) wait for the timetable
      yield* wait(here.dwell || 20);
      // ask for every key between here and the next stop that is not a call on the way (a `pass` stop: the
      // train stops there but keeps its keys), all at once
      const next = (u.stop + 1) % n, to = cy.stops[next];
      let far = next;
      if (!here.pass) while (cy.stops[far].pass && far !== u.stop) far = (far + 1) % n;
      const rear = wrap(u.train.sFront - u.len, cy.L);
      const span = here.pass ? 0 : u.len + wrap(cy.stops[far].c + u.len / 2 - u.train.sFront, cy.L);
      const want = here.pass ? [] : keysOn(cy, rear, 0, span);
      let told = false;
      const t0 = now;
      u.wanting = want;
      while (!tryTake(u, want)) {
        if (!told) { told = true; const who = want.map((k) => keys.get(k)).find((h) => h && h !== u); say('Dispatcher', `${u.name}, hold at ${here.name}: ${who ? who.name : 'the line'} has the road.`); }
        yield* wait(sv.kind === 'pass' ? 1 : 3);            // (a passenger train asks more often, so it tends to go first)
      }
      u.wanting = null;
      u.waitedFor = Math.max(u.waitedFor, now - t0);
      if (now - t0 > 1) { u.waits.push({ t: Math.round(t0), at: here.name, sec: Math.round(now - t0) }); if (u.waits.length > 400) u.waits.shift(); }
      u.maxStand = Math.max(u.maxStand, now - u.standSince);
      if (here.terminus || told) say('Dispatcher', `${u.name} departing ${here.name} for ${to.name}.`);
      if (here.terminus) departures.push({ t: now, train: u.name, id: u.id, from: here.name, to: (cy.stops.slice(next).concat(cy.stops).find((q) => q.terminus) || to).name });
      u.where = `${here.name} → ${to.name}`;
      if (!here.pass) u.until = cy.stops[far].c;
      yield* run(u, to.c, sv.speed);
      u.stop = next; u.where = to.name; u.arrived = now; u.standSince = now;
      if (to.terminus) { u.trips++; say('Dispatcher', `${u.name} arrived ${to.name}.`); }
    }
  }

  // ---- ship calls: the cars a ship left last time go back aboard, new ones are set on the dock track ----
  function receiveCarsFromShip(port, carSpecs) {
    const sd = sidings && sidings[port];
    if (!sd) return null;
    if (ships[port]) { host.unspawn(ships[port].entry, false); ships[port] = null; }
    const cars = host.makeARRFreight(carSpecs && carSpecs.length ? carSpecs : ['well', 'hopper']);
    const len = lengthOf(cars);
    const sFront = Math.max(len + 1, Math.min(sd.table.L - 1, sd.s + len / 2));
    const entry = host.spawn(`ARR ship cars at ${port === 'seward' ? 'Seward' : 'Whittier'}`, cars, sd.table, sFront, { id: 'ship-' + port, standing: true });
    entry.train.place();
    ships[port] = { entry, cars };
    say('Yardmaster', `Ship unloaded ${cars.length} cars at ${port === 'seward' ? 'Seward' : 'Whittier'}. Set on the dock track.`);
    return entry;
  }
  const SHIP_LOADS = [['well', 'well', 'box'], ['hopper', 'box'], ['well', 'box', 'box'], ['well', 'well']];
  function* shipCalls() {
    receiveCarsFromShip('seward', SHIP_LOADS[0]);
    receiveCarsFromShip('whittier', SHIP_LOADS[1]);
    for (let n = 0; ; n++) {
      yield* wait(300);
      receiveCarsFromShip(n % 2 ? 'whittier' : 'seward', SHIP_LOADS[Math.floor(rnd() * SHIP_LOADS.length) % SHIP_LOADS.length]);
    }
  }

  // ---- holders from outside the timetable (alaska-bigport.js) ----
  // holder(name) -> a holder; lineFree(h, keys): could h take them all now; request(h, keys): h is waiting for
  // them (empties the line for it); grant(h, keys): take them all, true if it could; release(h, keys?): give back.
  const holder = (name) => ({ id: name, name, held: new Set(), external: true });
  const lineFree = (h, want) => want.every((k) => { const x = keys.get(k); return !x || x === h; });
  function request(h, want, region = want) { if (!lineFree(h, want)) waiting.set(h, region); else waiting.delete(h); }
  function grant(h, want) { waiting.delete(h); return tryTake(h, want); }
  function release(h, want) { waiting.delete(h); for (const k of want || [...h.held]) give(h, k); }

  let started = false;
  function start() {
    started = true;
    for (const sv of host.services) scripts.push(enter(sv));
    scripts.push(shipCalls());
  }

  function stepAll() {
    for (let i = scripts.length - 1; i >= 0; i--) {
      try {
        if (scripts[i].next().done) scripts.splice(i, 1);
      } catch (e) {
        errors.push(String(e && e.stack || e));
        if (host.warn) host.warn('routine stopped: ' + (e && e.message || e));
        scripts.splice(i, 1);
      }
    }
  }

  function tick(dt) {
    if (!(dt > 0)) return;
    if (!started) start();
    now += dt;
    DT = dt;
    stepAll();
  }

  // Run the railway forward to time t (seconds) without drawing anything: the trains are where they would be
  // had they run all along. Steps of `step` seconds.
  function catchUp(t, step = 1, place = true) {
    if (!started) start();
    if (t <= now) return 0;
    fast = true;
    let n = 0;
    try {
      while (now < t) { const d = Math.min(step, t - now); now += d; DT = d; stepAll(); n++; }
    } finally { fast = false; }
    if (place) for (const u of units) u.train.place();
    if (departures.length > 400) departures.splice(0, departures.length - 400);
    return n;
  }

  // The timetable. The railway always starts the same way and runs on its own clock, so what it will do next can
  // be worked out: a copy of the dispatcher with stand-in trains is run up to now and then `ahead` seconds on,
  // and its departures from the termini are the timetable. (Kept for a minute: it costs a few milliseconds.)
  let fc = null;
  function forecast(ahead = 1800) {
    if (fc && now - fc.at < 60 && fc.ahead >= ahead) return fc.rows.filter((r) => r.t >= now);
    const lens = {};
    for (const u of units) lens[u.id] = u.cars.map((c) => ({ length: c.length }));
    const shadow = createAlaskaOps({
      cycles, sidings: null, onRadio: null, warn: null,
      services: host.services.map((sv) => ({ ...sv, cars0: null, make: () => lens[sv.id] || sv.make() })),
      spawn(name, cars, table, sFront) { return { train: { sFront, v: 0, length: lengthOf(cars), update() {}, place() {} } }; },
      unspawn() {}, makeARRFreight: (t) => t.map(() => ({ length: 13 })), random: () => 0.5,
    });
    shadow.catchUp(now + ahead, 1);
    fc = { at: now, ahead, rows: shadow.departures.filter((r) => r.t >= now).map((r) => ({ ...r, inSec: Math.round(r.t - now) })) };
    return fc.rows;
  }

  return {
    tick, catchUp, forecast, departures, holder, lineFree, request, grant, release, receiveCarsFromShip, units, say, keys, radio, errors, ships, log,
    get now() { return now; },
    get started() { return started; },
    rows: () => units.map((u) => ({ id: u.id, name: u.name, where: u.where, moving: u.moving, s: u.train.sFront, v: u.train.v, held: [...u.held], trips: u.trips })),
  };
}

// The port of Whittier's road freight (alaska-portops.js asks a `line` object before it goes out on the main
// line) as a holder of the dispatcher's keys. PK = { main: [...], branch: [...] } (alaska-integration.js portKeys).
// Going in, the main line's keys go back when the port says it is on the branch, the branch's once the train is in
// the yard (afterStep); coming out, all of them when it has run round at Anchorage. Until setLive(true) (the
// port's own start-up run) it asks nobody and holds nothing. Used by alaska-bigport.js and dev/test-alaska-ops.mjs.
export function makePortLine(ops, PK, name = 'ARR Whittier Turn') {
  const ALL = [...PK.main, ...PK.branch], REGION = [...ALL, ...(PK.sidings || [])];
  const radio = !!(ops && ops.holder);
  const unit = radio ? ops.holder(name) : null;
  let live = false, S = null, R = null, ranges = null;
  const me = {
    unit, holding: null, waitedFor: 0, waitSince: null, takes: 0,
    // state: the port's S; layout: its makeLayout() (R: where each route's trunk ends); keyRanges: from layPortTracks
    attach(state, layout, keyRanges) { S = state; R = layout && layout.R; ranges = keyRanges || null; },
    setLive(v) { live = !!v; },
    line: {
      free() {
        if (!live || !radio) return true;
        if (me.waitSince == null) me.waitSince = ops.now;
        ops.request(unit, ALL, REGION);
        const ok = ops.lineFree(unit, ALL);
        if (ok) { me.waitedFor = Math.max(me.waitedFor, ops.now - me.waitSince); me.waitSince = null; }
        return ok;
      },
      take() { me.holding = 'all'; me.takes++; if (live && radio) ops.grant(unit, ALL); },
      release() {
        const goingIn = S && (S.road.st === 'inbound' || S.road.st.startsWith('held at'));
        if (goingIn) { me.holding = 'branch'; if (live && radio) ops.release(unit, PK.main); }
        else { me.holding = null; if (live && radio) ops.release(unit); }
      },
    },
    afterStep() {
      if (me.holding === 'branch' && S && S.road.st === 'whittier') { me.holding = null; if (live && radio) ops.release(unit); }
      // each key goes back as soon as the whole train is past its stretch (out: toward Anchorage; in: toward the yard)
      if (!me.holding || !live || !radio || !ranges || !R || !unit.held.size) return;
      const c = S.consists.R, st = S.road.st;
      if (!c || !R[c.route]) return;
      const w = R[c.route].w, out = st === 'outbound', inb = st === 'inbound' || st.startsWith('held at');
      if (!out && !inb) return;
      const lo = c.s - c.len - w, hi = c.s - w;
      for (const k of [...unit.held]) {
        const r = ranges[k];
        if (r && (out ? r[1] < lo - 2 : r[0] > hi + 2)) ops.release(unit, [k]);
      }
    },
  };
  return me;
}
