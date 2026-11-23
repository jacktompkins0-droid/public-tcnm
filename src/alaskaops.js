// alaskaops.js — Alaska Railroad operations.
// Modeled on dsops.js (Durango & Silverton): blocks, units, keys for single-line stretches,
// generator routines, dispatcher grants, yard switching at Anchorage/Seward/Fairbanks.
// Only Alaska Railroad trains run here. Player free-roams and rides; AI handles the line.
// Ships (external) deliver/exchange cars at ports; centers set them on sidings for ARR pickup.

import * as THREE from 'three';

const GAP = 1.0;
const ACC = 0.45, BRK = 0.85;

export function createAlaskaOps(host) {
  const { rail } = host; // expected: alaska rail tables from integration
  const ST = ['seward', 'portage', 'anchorage', 'talkeetna', 'denali', 'fairbanks'];
  const HALTS = [
    { id: 'portage', s: 0.25 },
    { id: 'talkeetna', s: 0.45 },
    { id: 'denali', s: 0.65 },
  ];
  const V = { line: 12.0, yard: 5.5, port: 4.0 };
  const rnd = host.random || Math.random;

  let now = 0, DT = 0.25;
  const units = new Set(), blocks = {}, scripts = [], keys = new Map();
  const radio = [];
  const say = (who, text) => {
    const line = { t: now, who, text };
    radio.push(line);
    if (radio.length > 40) radio.shift();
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

  // Simplified dispatcher: keys for stretches between stations
  function grant(t, from, to) {
    const key = `blk-${from}-${to}`;
    if (keys.has(key) && keys.get(key) !== t) return false;
    keys.set(key, t);
    return true;
  }

  function release(t, from, to) {
    const key = `blk-${from}-${to}`;
    if (keys.get(key) === t) keys.delete(key);
  }

  // Example routine: Anchorage–Fairbanks passenger (Denali Star style)
  function* denaliStar() {
    const engine = mkBlock('ds-loco', 'ARR SD70MAC 4015', 'loco', host.makeARRLoco('4015'));
    const cars = mkBlock('ds-cars', 'Denali Star consist', 'pass', host.makeARRPassenger(4));
    const u = mkUnit([engine, cars], rail.anchorageMain, 0);
    say('Dispatcher', 'Denali Star cleared north from Anchorage.');
    // Drive north, stopping at Talkeetna, Denali, Fairbanks
    yield* drive(u, rail.talkeetna, V.line);
    yield* wait(40);
    yield* drive(u, rail.denali, V.line);
    yield* wait(60);
    yield* drive(u, rail.fairbanks, V.line);
    // Turn and return later
  }

  function* drive(u, targetS, vmax) {
    // Simplified movement along route; full version mirrors dsops drive()
    const tr = u.train;
    while (Math.abs(tr.sFront - targetS) > 1) {
      const d = targetS - tr.sFront;
      const dir = Math.sign(d);
      tr.v = dir * Math.min(vmax, Math.abs(tr.v) + ACC * DT);
      tr.update(DT);
      yield;
    }
    tr.v = 0;
  }

  function* wait(sec) {
    const t = now + sec;
    while (now < t) yield;
  }

  // Ship interface: external ships call this to drop cars on a port siding
  function receiveCarsFromShip(port, cars) {
    // Place on siding; yardmaster will switch them into an ARR train later
    say('Yardmaster', `Cars arrived at ${port} from ship. Setting on siding.`);
    // Implementation: spawn blocks on port siding track
  }

  function tick(dt) {
    now += dt;
    DT = dt;
    for (const s of scripts) s.next();
    // Start services on schedule
    if (Math.floor(now) % 1800 === 0) scripts.push(denaliStar());
  }

  return {
    tick,
    receiveCarsFromShip,
    units,
    say,
  };
}

// Helpers expected from host (main.js integration)
// host.makeARRLoco(number) -> array of car objects with ARR blue/gold
// host.makeARRPassenger(n) -> passenger cars
// host.spawn(...) matches existing train spawn
