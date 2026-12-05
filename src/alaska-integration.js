// alaska-integration.js — the Alaska Railroad's tracks and the glue between the dispatcher and the game.
// Builds the track tables from alaska.js's points (offset applied here so route.js stays unchanged), the
// sidings, and the routes the three trains run over; then starts the dispatcher (alaskaops.js).
// Fetched lazily by alaska-boot.js the first time the player goes to Alaska.

import * as THREE from 'three';
import { ALASKA_ORIGIN, ALASKA_MAIN_POINTS, WHITTIER_POINTS, ALASKA_STATIONS, WHITTIER_STATION } from './alaska.js';
import { OpenTrack, TrackTable } from './track.js';
import { Train } from './train.js';
import { mulberry32 } from './util.js';
import { createAlaskaOps } from './alaskaops.js';
import { makeARRLoco, makeARRPassenger, makeARRFreight } from './alaska-stock.js';

const offset = ([x, y, z]) => [ALASKA_ORIGIN[0] + x, y, ALASKA_ORIGIN[2] + z];

export { ALASKA_ORIGIN };
export const ALASKA_POINTS = ALASKA_MAIN_POINTS.map(offset);
export const ALASKA_WHITTIER_POINTS = WHITTIER_POINTS.map(offset);

const MAIN_RADIUS = 100;       // tightest curve, as on the rest of the game's main lines
const TRACK_GAP = 5.5;         // centre to centre of a siding and the line it lies beside

const _p = new THREE.Vector3(), _t = new THREE.Vector3();

// A line of points beside `src` from s0 to s1, `lat` metres to its +x side as it heads up the track
// (negative = the other side). easeStart / easeEnd: over that many metres at that end the line swings
// in to meet `src` (a turnout); 0 = a dead end that stays `lat` away.
function beside(src, s0, s1, lat, { easeStart = 0, easeEnd = 0, latEnd = 0 } = {}) {
  const x = [], y = [], z = [];
  const n = Math.max(2, Math.ceil((s1 - s0) / 2));
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n;
    src.posAt(s, _p); src.tanAt(s, _t);
    let k = 1;                                               // how far out, 0..1
    const ease = (u) => u * u * (3 - 2 * u);
    if (easeStart > 0 && s - s0 < easeStart) k = ease((s - s0) / easeStart);
    if (easeEnd > 0 && s1 - s < easeEnd) k = Math.min(k, ease((s1 - s) / easeEnd));
    const l = Math.hypot(_t.x, _t.z) || 1, off = latEnd + (lat - latEnd) * k;
    x.push(_p.x + (_t.z / l) * off); y.push(_p.y); z.push(_p.z - (_t.x / l) * off);
  }
  return { x, y, z };
}
const join = (...parts) => ({ x: parts.flatMap((p) => p.x), y: parts.flatMap((p) => p.y), z: parts.flatMap((p) => p.z) });
const lineLength = (p) => { let L = 0; for (let i = 1; i < p.x.length; i++) L += Math.hypot(p.x[i] - p.x[i - 1], p.y[i] - p.y[i - 1], p.z[i] - p.z[i - 1]); return L; };
const openTrack = (line, name, route = false) => {
  const t = new OpenTrack([], Math.max(64, Math.ceil(lineLength(line) / 1.5)), false, { polyline: line });
  t.name = name;
  if (route) { TrackTable.allOpen.pop(); t.__alaskaRoute = true; }      // a route is not a track: nothing to draw or grade (as dsrail.js does)
  return t;
};
// the same rails, measured the other way
const reversed = (line) => ({ x: line.x.slice().reverse(), y: line.y.slice().reverse(), z: line.z.slice().reverse() });

// Every rail of the Alaska Railroad. Returns
//   lay     the tracks to DRAW (and to carve the land for): the main line, the Whittier branch, the sidings
//   routes  what the dispatcher runs trains over: { up, down, stops } (see alaskaops.js)
//   sidings where ship cars stand
//   at      station id -> { s (along the main), x, y, z, dir: unit vector up the line, side }
export function layAlaskaTracks() {
  // The main line is an OPEN track, Seward dock to the end of track at Fairbanks. (It was a closed TrackTable:
  // the loop closed itself with a 13 km straight from Fairbanks back to Seward, through Anchorage.)
  const main = new OpenTrack(ALASKA_POINTS, 8192, false, { minRadius: MAIN_RADIUS });
  main.name = 'alaska-main';
  const S = {};
  for (const st of ALASKA_STATIONS) S[st.id] = main.closestS(ALASKA_ORIGIN[0] + st.x, ALASKA_ORIGIN[2] + st.z);

  // Whittier branch: its first 60 m are points taken from the main line itself, heading south from Portage,
  // and are kept fixed, so it leaves the main as a turnout (it used to cross it at right angles).
  // The main climbs south of Portage while the branch has to come down to the sea. The branch may not start
  // down until it is well clear: world.js holds the ground down to the LOWER of two tracks less than 16 m
  // apart, which left the main line 4.7 m in the air beside the branch. So the first point off the main takes
  // the main's own height there, and the descent starts after it.
  const lead = [0, 20, 40, 60].map((d) => { main.posAt(S.portage - d, _p); return [_p.x, _p.y, _p.z]; });
  const wOff = ALASKA_WHITTIER_POINTS.slice(2).map((q) => q.slice());
  const mainY = (x, z) => { main.posAt(main.closestS(x, z), _p); return _p.y; };
  wOff[0][1] = mainY(wOff[0][0], wOff[0][2]) - 0.3;
  const wOpts = { minRadius: MAIN_RADIUS, fixed: [[0, 3]] };
  // …and two more points on the way out to it, where the branch is 3 to 12 m from the main, at the main's height
  // (a first table gives where the curve runs; it is not kept)
  const rough = new OpenTrack([...lead, ...wOff], 256, false, wOpts);
  TrackTable.allOpen.pop();
  const wMid = [100, 140].map((d) => { rough.posAt(d, _t); return [_t.x, mainY(_t.x, _t.z), _t.z]; });
  const whittier = new OpenTrack([...lead, ...wMid, ...wOff], 1024, false, wOpts);
  whittier.name = 'alaska-whittier';

  // --- sidings (each its own short table, drawn). Positive `lat` is the +x side of the main heading north:
  //     the water side at Seward; on the branch (heading east) it is the south side, also the water side. ---
  const G = TRACK_GAP;
  const sewardPort = beside(main, 30, S.seward + 170, G, { easeEnd: 60 });                                // where the coastal freight stands
  const sewardDock = beside(main, 40, S.seward + 80, 2 * G, { easeEnd: 50, latEnd: G });                  // ship cars, beside the quay; joins the port track
  const anchorageYard = beside(main, S.anchorage - 470, S.anchorage - 110, -G, { easeStart: 60 });
  const healySpur = beside(main, S.healy - 160, S.healy + 120, -G, { easeEnd: 60 });
  const fairbanksYard = beside(main, S.fairbanks - 480, S.fairbanks - 130, -G, { easeStart: 60 });
  const whittierDock = beside(whittier, whittier.L - 240, whittier.L - 14, G, { easeStart: 50 });         // ship cars
  const lay = {
    main, whittier,
    sewardPort: openTrack(sewardPort, 'alaska-seward-port'),
    sewardDock: openTrack(sewardDock, 'alaska-seward-dock'),
    anchorageYard: openTrack(anchorageYard, 'alaska-anchorage-yard'),
    healySpur: openTrack(healySpur, 'alaska-healy-spur'),
    fairbanksYard: openTrack(fairbanksYard, 'alaska-fairbanks-yard'),
    whittierDock: openTrack(whittierDock, 'alaska-whittier-dock'),
  };

  // --- routes. A route is one unbroken line of rail a train runs along: a siding, the turnout, the main, the
  //     turnout, a siding. Each is built twice (north and south) so the engine always leads. Not drawn. ---
  const mainLine = beside(main, 0.05, main.L - 0.05, 0);
  const coast = join(sewardPort, beside(main, S.seward + 172, S.anchorage - 472, 0), anchorageYard);
  const coal = join(healySpur, beside(main, S.healy + 122, S.fairbanks - 482, 0), fairbanksYard);
  const route = (id, line, stops) => {
    const up = openTrack(line, 'alaska-route-' + id + '-up', true), down = openTrack(reversed(line), 'alaska-route-' + id + '-down', true);
    const out = {};
    for (const [k, [x, z]] of Object.entries(stops)) out[k] = up.closestS(x, z);
    return { id, up, down, stops: out };
  };
  const mid = (line, k = 0.5) => { const i = Math.round((line.x.length - 1) * k); return [line.x[i], line.z[i]]; };
  const st = (id) => { main.posAt(S[id], _p); return [_p.x, _p.z]; };
  const routes = {
    star: route('star', mainLine, { anchorage: st('anchorage'), talkeetna: st('talkeetna'), denali: st('denali'), fairbanks: st('fairbanks') }),
    coast: route('coast', coast, { seward: mid(sewardPort, 0.42), anchorage: mid(anchorageYard, 0.58) }),
    coal: route('coal', coal, { healy: mid(healySpur, 0.36), fairbanks: mid(fairbanksYard, 0.58) }),
  };
  const sidings = {
    seward: { table: lay.sewardDock, s: lay.sewardDock.L * 0.42 },
    whittier: { table: lay.whittierDock, s: lay.whittierDock.L * 0.6 },
  };

  const at = {};
  const frame = (table, s, id, name, side) => {
    table.posAt(s, _p); table.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1;
    at[id] = { id, name, s, table, x: _p.x, y: _p.y, z: _p.z, dir: { x: _t.x / l, z: _t.z / l }, side };
  };
  for (const s of ALASKA_STATIONS) frame(main, S[s.id], s.id, s.name, s.side);
  frame(whittier, whittier.closestS(ALASKA_ORIGIN[0] + WHITTIER_STATION.x, ALASKA_ORIGIN[2] + WHITTIER_STATION.z), 'whittier', WHITTIER_STATION.name, WHITTIER_STATION.side);
  return { lay, routes, sidings, at, S };
}

// Start the railroad: tracks, then the dispatcher. host = { scene, trains, toast } from main.js.
// Returns { ops, tracks, tableAlaska, tableWhittier, rail } (rail kept for the older callers).
export function setupAlaska(host) {
  const { scene, trains } = host;
  const tracks = layAlaskaTracks();
  const CRUISE = 16;

  // freight cars a ship takes away are kept and handed out again, so a port that swaps cars all day
  // does not keep building (and leaking) new models
  const pool = new Map();
  const freight = (types) => types.map((t) => {
    const spare = pool.get(t);
    if (spare && spare.length) return spare.pop();
    return makeARRFreight([t])[0];
  });

  const ops = createAlaskaOps({
    routes: tracks.routes,
    sidings: tracks.sidings,
    // the same shape as the Durango & Silverton's trains (durango.js): the dispatcher moves them itself
    // (dsAi), nothing else may drive, park or remove them (permanent)
    spawn(name, cars, track, s, info = {}) {
      const train = new Train(name, track, cars, s, { maxSpeed: 18 });
      train.addToScene(scene);
      const entry = {
        train, controller: null, permanent: true, dsAi: true, alaska: true,
        def: { id: 'arr-' + (info.id || 'train'), name, desc: 'Alaska Railroad', color: '#f2c12e', cruise: CRUISE },
      };
      trains.push(entry);
      return entry;
    },
    unspawn(entry, keepCars) {
      const i = trains.indexOf(entry);
      if (i >= 0) trains.splice(i, 1);
      if (keepCars) return;
      for (const car of entry.train.cars) {
        scene.remove(car.group);
        if (car.arrType) { if (!pool.has(car.arrType)) pool.set(car.arrType, []); pool.get(car.arrType).push(car); }
      }
    },
    makeARRLoco,
    makeARRPassenger,
    makeARRFreight: freight,
    random: mulberry32(1923),            // (the year the line was finished) — never Math.random
    onRadio: host.onRadio || null,
    warn: (t) => console.warn('[Alaska Railroad]', t),
  });

  const rail = {
    anchorageMain: tracks.lay.main, sewardPort: tracks.lay.sewardPort, sewardSiding: tracks.lay.sewardDock,
    whittierSiding: tracks.lay.whittierDock, talkeetna: tracks.lay.main, denali: tracks.lay.main, fairbanks: tracks.lay.main,
  };
  return { ops, tracks, tableAlaska: tracks.lay.main, tableWhittier: tracks.lay.whittier, rail };
}

// (kept for callers of the old API) one ship call at a port chosen by the dispatcher's own seeded sequence
export function spawnRandomShip(ops, port = 'seward') {
  return ops.receiveCarsFromShip(port, ['well', 'well', 'box']);
}
