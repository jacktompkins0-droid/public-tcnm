// alaskaops.js — Alaska Railroad operations (expanded).
// Full-style dispatcher: single-line keys between stations, generator routines,
// yardmaster logic at Anchorage/Seward/Whittier, and ship-to-siding car exchange.
// Only ARR consists run on the controlled strips. Player free-roams and rides.

import * as THREE from 'three';

const GAP = 1.0;
const ACC = 0.45, BRK = 0.85;

export function createAlaskaOps(host) {
  const { rail } = host;
  const ST = ['seward', 'portage', 'anchorage', 'talkeetna', 'denali', 'fairbanks'];
  const V = { line: 12.0, yard: 5.5, port: 4.0 };
  const rnd = host.random || Math.random;

  let now = 0, DT = 0.25;
  const units = new Set(), blocks = {}, scripts = [], keys = new Map();
  const radio = [];
  const say = (who, text) => {
    const line = { t: now, who, text };
    radio.push(line);
    if (radio.length > 50) radio.shift();
    if (host.onRadio) host.onRadio(line);
  };

  function relayout(tr) {
    tr.carOffsets = [];
    let off = 0;
    for (const c of tr.cars) { tr.carOffsets.push(off + c.length / 2); off += c.length + GAP; }
    tr.length = off - GAP;
    tr.place();
  }

  function mkBlock(id, name, kind, cars) {
    const b = { id, name, kind, cars, unit: null };
    blocks[id] = b;
    for (const c of cars) c.akBlock = b;
    return b;
  }

  function mkUnit(bl, P, s) {
    const cars = bl.flatMap((b) => b.cars);
    const entry = host.spawn(label(bl), cars, P, s, bl);
    const tr = entry.train;
    const u = { blocks: bl, entry, train: tr, moved: false };
    for (const b of bl) b.unit = u;
    units.add(u);
    tr.place();
    return u;
  }

  const label = (bl) => bl.map((b) => b.name).join(' + ');

  function grant(t, from, to) {
    const key = `blk-${from}-${to}`;
    if (keys.has(key) && keys.get(key) !== t) return false;
    keys.set(key, t);
    say('Dispatcher', `${t.name || 'Train'} granted ${from} to ${to}.`);
    return true;
  }

  function release(t, from, to) {
    const key = `blk-${from}-${to}`;
    if (keys.get(key) === t) {
      keys.delete(key);
      say('Dispatcher', `${from} to ${to} released.`);
    }
  }

  function* drive(u, targetS, vmax) {
    const tr = u.train;
    while (Math.abs(tr.sFront - targetS) > 1.5) {
      const d = targetS - tr.sFront;
      const dir = Math.sign(d);
      const want = Math.min(vmax, Math.abs(d) * 0.15 + 1);
      tr.v = dir * Math.min(want, Math.abs(tr.v) + ACC * DT);
      tr.update(DT);
      yield;
    }
    tr.v = 0;
    tr.place();
  }

  function* wait(sec) {
    const t = now + sec;
    while (now < t) yield;
  }

  // Denali Star: Anchorage → Fairbanks with stops
  function* denaliStar() {
    const engine = mkBlock('ds-loco', 'ARR SD70MAC 4015', 'loco', host.makeARRLoco('4015'));
    const cars = mkBlock('ds-cars', 'Denali Star', 'pass', host.makeARRPassenger(5));
    const u = mkUnit([engine, cars], rail.anchorageMain, 120);
    say('Dispatcher', 'Denali Star ready at Anchorage.');
    if (!grant(u, 'anchorage', 'talkeetna')) { yield* wait(30); }
    yield* drive(u, rail.talkeetna, V.line);
    yield* wait(45);
    release(u, 'anchorage', 'talkeetna');
    if (!grant(u, 'talkeetna', 'denali')) { yield* wait(20); }
    yield* drive(u, rail.denali, V.line);
    yield* wait(90);
    release(u, 'talkeetna', 'denali');
    if (!grant(u, 'denali', 'fairbanks')) { yield* wait(20); }
    yield* drive(u, rail.fairbanks, V.line);
    say('Dispatcher', 'Denali Star arrived Fairbanks.');
  }

  // Coastal freight: Seward port exchange → Anchorage
  function* coastalFreight() {
    const engine = mkBlock('cf-loco', 'ARR GP40-2 3012', 'loco', host.makeARRLoco('3012'));
    const cars = mkBlock('cf-cars', 'Coastal freight', 'freight', host.makeARRFreight(['well', 'well', 'box']));
    const u = mkUnit([engine, cars], rail.sewardPort, 40);
    say('Yardmaster', 'Coastal freight ready at Seward.');
    if (!grant(u, 'seward', 'anchorage')) { yield* wait(40); }
    yield* drive(u, rail.anchorageMain, V.line);
    say('Yardmaster', 'Coastal freight arrived Anchorage yard.');
  }

  // Northbound coal / mixed freight: Healy area → Fairbanks
  function* healyFreight() {
    const engine = mkBlock('hf-loco', 'ARR SD70MAC 4022', 'loco', host.makeARRLoco('4022'));
    const cars = mkBlock('hf-cars', 'Healy coal', 'freight', host.makeARRFreight(['hopper', 'hopper', 'hopper', 'box']));
    const u = mkUnit([engine, cars], rail.denali, 80);
    say('Dispatcher', 'Healy freight ready north of Denali.');
    if (!grant(u, 'denali', 'fairbanks')) { yield* wait(25); }
    yield* drive(u, rail.fairbanks, V.line);
    say('Yardmaster', 'Healy freight arrived Fairbanks.');
  }

  // Ship drop: place cars on a port siding for later pickup
  function receiveCarsFromShip(port, carSpecs) {
    const cars = host.makeARRFreight(carSpecs || ['well', 'hopper']);
    const blk = mkBlock(`ship-${port}-${Math.floor(now)}`, `Ship cars at ${port}`, 'freight', cars);
    const siding = port === 'seward' ? rail.sewardSiding : rail.whittierSiding;
    mkUnit([blk], siding, 20 + Math.random() * 30);
    say('Yardmaster', `Ship unloaded ${cars.length} cars at ${port}. Set on siding for pickup.`);
  }

  function tick(dt) {
    now += dt;
    DT = dt;
    for (const s of [...scripts]) s.next();
    // Schedules — keep a modest number of trains on the line
    if (scripts.length < 5) {
      if (Math.floor(now) % 2400 === 0) scripts.push(denaliStar());
      else if (Math.floor(now) % 1800 === 600) scripts.push(coastalFreight());
      else if (Math.floor(now) % 2100 === 900) scripts.push(healyFreight());
    }
  }

  return { tick, receiveCarsFromShip, units, say, grant, release };
}
