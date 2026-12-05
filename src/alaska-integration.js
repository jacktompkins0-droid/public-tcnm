// alaska-integration.js — the Alaska Railroad's tracks and the glue between the dispatcher and the game.
// Builds the track tables from alaska.js's points (offset applied here so route.js stays unchanged), the
// sidings, and the routes the three trains run over; then starts the dispatcher (alaskaops.js).
// Fetched lazily by alaska-boot.js the first time the player goes to Alaska.

import * as THREE from 'three';
import { ALASKA_ORIGIN, ALASKA_MAIN_POINTS, WHITTIER_POINTS, ALASKA_STATIONS, WHITTIER_STATION, ALASKA_LOOPS, ALASKA_HURRICANE, ALASKA_TWENTYMILE, ALASKA_GIRDWOOD, loopShape } from './alaska.js';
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
//   lay     the tracks to DRAW: the main line, the Whittier branch, the sidings, the turning loops
//   carve   the tracks that cut their own bed into the land (main, branch, loops; sidings lie on the main's shelf)
//   cycles  what the dispatcher runs trains round: each a CLOSED table (out along the line, round a loop, back,
//           round the loop at the other end), with the stops and the single-line sections ("keys") on it
//   sidings where ship cars stand
//   at      station id -> { s (along the main), x, y, z, dir: unit vector up the line, side }
export function layAlaskaTracks() {
  // The main line is an OPEN track, Seward dock to the end of track at Fairbanks.
  const main = new OpenTrack(ALASKA_POINTS, 8192, false, { minRadius: MAIN_RADIUS });
  main.name = 'alaska-main';
  const S = {};
  for (const st of ALASKA_STATIONS) S[st.id] = main.closestS(ALASKA_ORIGIN[0] + st.x, ALASKA_ORIGIN[2] + st.z);

  // Whittier branch: its first 60 m are points taken from the main line itself, heading south from Portage,
  // and are kept fixed, so it leaves the main as a turnout. (See the notes in git history for why the heights.)
  const lead = [0, 20, 40, 60].map((d) => { main.posAt(S.portage - d, _p); return [_p.x, _p.y, _p.z]; });
  const wOff = ALASKA_WHITTIER_POINTS.slice(2).map((q) => q.slice());
  const mainY = (x, z) => { main.posAt(main.closestS(x, z), _p); return _p.y; };
  wOff[0][1] = mainY(wOff[0][0], wOff[0][2]) - 0.3;
  const wOpts = { minRadius: MAIN_RADIUS, fixed: [[0, 3]] };
  const rough = new OpenTrack([...lead, ...wOff], 256, false, wOpts);
  TrackTable.allOpen.pop();
  const wMid = [100, 140].map((d) => { rough.posAt(d, _t); return [_t.x, mainY(_t.x, _t.z), _t.z]; });
  const whittier = new OpenTrack([...lead, ...wMid, ...wOff], 1024, false, wOpts);
  whittier.name = 'alaska-whittier';

  // --- sidings (each its own short table, drawn). Positive `lat` is the +x side of the main heading north. ---
  const G = TRACK_GAP;
  const sewardPort = beside(main, 30, S.seward + 170, G, { easeEnd: 60 });
  const sewardDock = beside(main, 40, S.seward + 80, 2 * G, { easeEnd: 50, latEnd: G });                  // ship cars, beside the quay
  const anchorageYard = beside(main, S.anchorage - 470, S.anchorage - 110, -G, { easeStart: 60 });
  const healySpur = beside(main, S.healy - 160, S.healy + 120, -G, { easeEnd: 60 });                       // the coal loadout track
  const fairbanksYard = beside(main, S.fairbanks - 480, S.fairbanks - 130, -G, { easeStart: 60 });
  const whittierDock = beside(whittier, whittier.L - 240, whittier.L - 14, G, { easeStart: 50 });
  const H = ALASKA_HURRICANE, sHur = main.closestS(ALASKA_ORIGIN[0] + 55, ALASKA_ORIGIN[2] + H.atZ);
  const hurricane = beside(main, sHur - H.half, sHur + H.half, H.side * G, { easeStart: 70, easeEnd: 70 });
  const sGird = main.closestS(ALASKA_ORIGIN[0] + 100, ALASKA_ORIGIN[2] + ALASKA_TWENTYMILE.atZ);
  const sGw = main.closestS(ALASKA_ORIGIN[0] + 30, ALASKA_ORIGIN[2] + ALASKA_GIRDWOOD.atZ);
  const girdwood = beside(main, sGird - 200, sGird + 200, G, { easeStart: 70, easeEnd: 70 });
  const lay = {
    main, whittier,
    girdwood: openTrack(girdwood, 'alaska-twentymile-siding'),
    girdwood2: openTrack(beside(main, sGw - 200, sGw + 200, G, { easeStart: 70, easeEnd: 70 }), 'alaska-girdwood-siding'),
    sewardPort: openTrack(sewardPort, 'alaska-seward-port'),
    sewardDock: openTrack(sewardDock, 'alaska-seward-dock'),
    anchorageYard: openTrack(anchorageYard, 'alaska-anchorage-yard'),
    healySpur: openTrack(healySpur, 'alaska-healy-spur'),
    fairbanksYard: openTrack(fairbanksYard, 'alaska-fairbanks-yard'),
    whittierDock: openTrack(whittierDock, 'alaska-whittier-dock'),
    hurricane: openTrack(hurricane, 'alaska-hurricane-siding'),
  };

  // --- the turning loops (alaska.js ALASKA_LOOPS): a turnout off the parent line, a stem, a teardrop, back ---
  const loops = {};
  for (const spec of ALASKA_LOOPS) {
    const parent = spec.line === 'whittier' ? whittier : spec.line === 'healySpur' ? lay.healySpur : main;
    const sT = spec.line === 'whittier' ? whittier.closestS(ALASKA_ORIGIN[0] + spec.atX, ALASKA_ORIGIN[2] - 2900)
      : spec.line === 'healySpur' ? 1.0 : main.closestS(ALASKA_ORIGIN[0] + (spec.atZ < -3000 ? 0 : spec.atZ > 8000 ? 0 : 0), ALASKA_ORIGIN[2] + spec.atZ);
    const d = spec.dir;
    parent.posAt(sT, _p); parent.tanAt(sT, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, y = _p.y;
    // the land's rough copy of the loop (alaska.js) starts from the rough line; this is the same shape on the real one
    const shape = loopShape(spec, { x: _p.x, z: _p.z }, { x: _t.x / l * d, z: _t.z / l * d }, y);
    const line = { x: shape.pts.map((q) => q[0]), y: shape.pts.map((q) => q[1]), z: shape.pts.map((q) => q[2]) };
    const t = openTrack(line, 'alaska-loop-' + spec.id);
    loops[spec.id] = { spec, track: t, parent, sT, dir: d, name: spec.name };
    lay['loop_' + spec.id] = t;
  }

  // --- the cycles: one unbroken closed line each, built from pieces of the tracks above ---
  // A piece is { t: track, a, b } (b < a runs the track backwards); the pieces join end to end.
  const LP = loops;
  const lp = (id) => ({ t: LP[id].track, a: 0, b: LP[id].track.L });
  const sOf = (t, x, z) => t.closestS(x, z);
  const sLoopOnMain = (id) => LP[id].sT;
  const cycle = (id, pieces, keys, stops) => buildCycle(id, pieces, keys, stops);

  // single-line sections. Each is [track, s0, s1] stretches; a train must hold a section's key while any part
  // of it is on one of those stretches.
  const sW = whittier.L, Lm = main.L;
  // a passing siding's ends, where it swings in to the main line, foul the main: they go with the main line's
  // sections on either side, so the siding's own key is only its clear middle (where trains stand)
  const EASE = 75;
  const KEYS = {
    // south of Anchorage
    sewL: [[lp('seward').t, 0, 1e9], [main, 0, S.seward + 60]],                                   // the Seward loop, its turnout and the platform
    S1: [[main, S.seward + 60, S.portage + 20]],                                                     // Seward to Portage
    P1: [[main, S.portage - 175, sGird - 200], [whittier, 0, 175], [lay.girdwood, 0, EASE]],                                    // Portage junction to Girdwood
    girdM: [[main, sGird - 200, sGird + 200]],                                                        // Twentymile siding: northbound on the main,
    girdS: [[lay.girdwood, EASE, lay.girdwood.L - EASE]],                                                                  //   southbound on the siding
    P2: [[main, sGird + 200, sGw - 200], [lay.girdwood, lay.girdwood.L - EASE, 1e9], [lay.girdwood2, 0, EASE]],                                                             // Twentymile to Girdwood
    gwM: [[main, sGw - 200, sGw + 200]], gwS: [[lay.girdwood2, EASE, lay.girdwood2.L - EASE]],                              // Girdwood siding, the same way
    P3: [[main, sGw + 200, sLoopOnMain('anchorageSouth') + 30], [lay.girdwood2, lay.girdwood2.L - EASE, 1e9]],                                      // Girdwood to the Ship Creek loop
    shipL: [[lp('anchorageSouth').t, 0, 1e9], [main, sLoopOnMain('anchorageSouth') - 50, sLoopOnMain('anchorageSouth') + 30]],
    W1: [[whittier, 175, LP.whittier.sT - 40]],                                                // the branch, Portage to the Whittier loop
    wJ: [[whittier, LP.whittier.sT - 40, sW], [lp('whittier').t, 0, 45], [lp('whittier').t, lp('whittier').t.L - 45, 1e9]],   // the loop's turnout, the port's end of the branch
    whtL: [[lp('whittier').t, 45, lp('whittier').t.L - 45]],                                    // the loop, with Whittier's platform on it
    // north of Anchorage
    ancL: [[lp('anchorageNorth').t, 0, 1e9], [main, sLoopOnMain('anchorageNorth') - 30, S.anchorage - 110]],
    ancP: [[main, S.anchorage - 110, S.anchorage + 110]],
    N1: [[main, S.anchorage + 110, sHur - H.half], [lay.hurricane, 0, EASE]],                                                   // Anchorage to Hurricane (Talkeetna)
    hurM: [[main, sHur - H.half, sHur + H.half]],
    hurS: [[lay.hurricane, EASE, lay.hurricane.L - EASE]],
    N2: [[main, sHur + H.half, S.healy + 30], [lay.hurricane, lay.hurricane.L - EASE, 1e9]],                                                        // Hurricane to Healy (Denali Park)
    N3: [[main, S.healy + 30, sLoopOnMain('nenana') + 30]],                                           // Healy to Nenana
    N4: [[main, sLoopOnMain('nenana') + 30, S.fairbanks - 110]],                                      // Nenana to Fairbanks
    plantL: [[lp('nenana').t, 0, 1e9]],
    hlyL: [[lay.healySpur, 0, 1e9], [lp('healy').t, 0, 1e9]],
    fbk: [[main, S.fairbanks - 110, Lm], [lp('fairbanks').t, 0, 1e9]],
  };

  const nT = LP.nenana.sT, fT = LP.fairbanks.sT, aNT = LP.anchorageNorth.sT, aST = LP.anchorageSouth.sT, sT = LP.seward.sT, wT = LP.whittier.sT;
  const spurJ = lay.healySpur.L;               // the spur's end that joins the main (north)
  const mid = (t, k) => t.L * k;
  const cycles = {
    // the Denali Star: Anchorage, north on the main (past Hurricane on the main), round the Fairbanks loop, south
    // (through the Hurricane siding), round the Anchorage loop, back to the platform
    star: cycle('star', [
      { t: main, a: S.anchorage, b: fT }, lp('fairbanks'), { t: main, a: fT, b: sHur + H.half },
      { t: lay.hurricane, a: lay.hurricane.L, b: 0 }, { t: main, a: sHur - H.half, b: aNT }, lp('anchorageNorth'), { t: main, a: aNT, b: S.anchorage },
    ], KEYS, [
      { id: 'anchorage', t: main, s: S.anchorage, dir: 1, name: 'Anchorage', dwell: 50, terminus: true },
      { id: 'talkeetna', t: main, s: S.talkeetna, dir: 1, name: 'Talkeetna', dwell: 35, pass: true },
      { id: 'hurricane', t: main, s: sHur, dir: 1, name: 'Broad Pass', dwell: 8 },
      { id: 'denali', t: main, s: S.denali, dir: 1, name: 'Denali Park', dwell: 60, pass: true },
      { id: 'fairbanks', t: main, s: S.fairbanks, dir: 1, name: 'Fairbanks', dwell: 50 },
      { id: 'fairbanks-s', t: main, s: S.fairbanks, dir: -1, name: 'Fairbanks', dwell: 50, terminus: true },
      { id: 'denali-s', t: main, s: S.denali, dir: -1, name: 'Denali Park', dwell: 60, pass: true },
      { id: 'hurricane-s', t: lay.hurricane, s: lay.hurricane.L / 2, dir: -1, name: 'Broad Pass', dwell: 8 },
      { id: 'talkeetna-s', t: main, s: S.talkeetna, dir: -1, name: 'Talkeetna', dwell: 35, pass: true },
      { id: 'anchorage-s', t: main, s: S.anchorage, dir: -1, name: 'Anchorage', dwell: 50 },
    ]),
    // the Coastal Classic and the Seward freight: Seward loop to the Ship Creek loop at Anchorage and back
    coast: cycle('coast', [
      { t: main, a: sT, b: aST }, lp('anchorageSouth'), { t: main, a: aST, b: sGw + 200 }, { t: lay.girdwood2, a: lay.girdwood2.L, b: 0 }, { t: main, a: sGw - 200, b: sGird + 200 }, { t: lay.girdwood, a: lay.girdwood.L, b: 0 },
      { t: main, a: sGird - 200, b: sT }, lp('seward'),
    ], KEYS, [
      { id: 'seward', t: main, s: S.seward, dir: 1, name: 'Seward', dwell: 45, terminus: true },
      { id: 'twentymile', t: main, s: sGird, dir: 1, name: 'Twentymile', dwell: 6 },
      { id: 'girdwood', t: main, s: sGw, dir: 1, name: 'Girdwood', dwell: 20 },
      { id: 'shipcreek', t: lp('anchorageSouth').t, s: lp('anchorageSouth').t.L * 0.5, dir: 1, name: 'Anchorage (Ship Creek)', dwell: 70, terminus: true },
      { id: 'girdwood-s', t: lay.girdwood2, s: lay.girdwood2.L / 2, dir: -1, name: 'Girdwood', dwell: 20 },
      { id: 'twentymile-s', t: lay.girdwood, s: lay.girdwood.L / 2, dir: -1, name: 'Twentymile', dwell: 6 },
      { id: 'seward-s', t: main, s: S.seward, dir: -1, name: 'Seward', dwell: 40 },
    ]),
    // the Glacier Discovery and the Whittier barge freight: Ship Creek loop, the branch, round the Whittier loop
    glacier: cycle('glacier', [
      { t: main, a: S.portage, b: aST }, lp('anchorageSouth'), { t: main, a: aST, b: sGw + 200 }, { t: lay.girdwood2, a: lay.girdwood2.L, b: 0 }, { t: main, a: sGw - 200, b: sGird + 200 }, { t: lay.girdwood, a: lay.girdwood.L, b: 0 },
      { t: main, a: sGird - 200, b: S.portage },
      { t: whittier, a: 0, b: wT }, lp('whittier'), { t: whittier, a: wT, b: 0 },
    ], KEYS, [
      { id: 'twentymile', t: main, s: sGird, dir: 1, name: 'Twentymile', dwell: 6 },
      { id: 'girdwood', t: main, s: sGw, dir: 1, name: 'Girdwood', dwell: 20 },
      { id: 'shipcreek', t: lp('anchorageSouth').t, s: lp('anchorageSouth').t.L * 0.5, dir: 1, name: 'Anchorage (Ship Creek)', dwell: 70, terminus: true },
      { id: 'girdwood-s', t: lay.girdwood2, s: lay.girdwood2.L / 2, dir: -1, name: 'Girdwood', dwell: 20 },
      { id: 'twentymile-s', t: lay.girdwood, s: lay.girdwood.L / 2, dir: -1, name: 'Twentymile', dwell: 6 },
      { id: 'whittier', t: lp('whittier').t, s: lp('whittier').t.L * 0.5, dir: 1, name: 'Whittier', dwell: 60, terminus: true },
    ]),
    // the Healy coal train: loads under the tipple on the spur, north to Nenana, round the loop at the
    // power plant, back south, into the spur, round the Healy loop, and under the tipple again
    coal: cycle('coal', [
      { t: lay.healySpur, a: 0, b: spurJ }, { t: main, a: S.healy + 120, b: nT }, lp('nenana'), { t: main, a: nT, b: S.healy + 120 },
      { t: lay.healySpur, a: spurJ, b: 0 }, lp('healy'),
    ], KEYS, [
      { id: 'tipple', t: lay.healySpur, s: spurJ * 0.36, dir: 1, name: 'Healy (coal loadout)', dwell: 70, terminus: true },
      { id: 'plant', t: lp('nenana').t, s: lp('nenana').t.L * 0.55, dir: 1, name: 'Nenana (power plant)', dwell: 60, terminus: true },
    ]),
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
  // Whittier's platform is on the far side of its turning loop (the port has the end of the branch); the depot
  // stands outside the loop
  frame(LP.whittier.track, LP.whittier.track.L * 0.5, 'whittier', WHITTIER_STATION.name, -LP.whittier.spec.side);
  // the Coastal Classic's and the Glacier Discovery's platform at Anchorage, on the far side of the Ship Creek loop
  frame(LP.anchorageSouth.track, LP.anchorageSouth.track.L * 0.5, 'shipcreek', 'Anchorage (Ship Creek)', -LP.anchorageSouth.spec.side);
  frame(main, sHur, 'hurricane', 'Broad Pass', H.side);
  frame(main, sGird, 'twentymile', 'Twentymile', 1);
  frame(main, sGw, 'girdwood', 'Girdwood', -1);
  const carve = [main, whittier, ...Object.values(loops).map((q) => q.track)];
  // the port of Whittier's road freight (alaska-bigport.js) runs from its yard up the branch and the main to its own
  // run-round loop south of Anchorage. It holds these keys while it is out there: `main` from Portage to the Ship
  // Creek loop (given back once it is on the branch), `branch` until it is in the yard (or back at Anchorage);
  // `sidings` it does not use, but while it waits no train may come into them either (alaskaops.js request).
  const portKeys = { main: ['P1', 'girdM', 'P2', 'gwM', 'P3', 'shipL'], branch: ['W1', 'wJ'], sidings: ['girdS', 'gwS'] };
  return { lay, carve, cycles, loops, portKeys, keySpans: KEYS, keys: Object.keys(KEYS), sidings, at, S: { ...S, hurricane: sHur, twentymile: sGird, girdwood: sGw } };
}

// One closed cycle from pieces of track. Returns { id, table (closed, not drawn), L, keys: { name: [[c0, c1], …] },
// stops: [{ id, name, c (cycle s of the stop's middle), dwell, terminus }] in running order }.
function buildCycle(id, pieces, KEYS, stops) {
  const x = [], y = [], z = [], map = [];
  let c = 0;
  for (const pc of pieces) {
    const dir = pc.b >= pc.a ? 1 : -1, len = Math.abs(pc.b - pc.a), n = Math.max(1, Math.ceil(len / 2));
    const c0 = c;
    for (let i = 0; i <= n; i++) {
      const s = pc.a + dir * len * i / n;
      pc.t.posAt(Math.max(0, Math.min(pc.t.L, s)), _p);
      if (x.length) {
        const d = Math.hypot(_p.x - x[x.length - 1], _p.y - y[y.length - 1], _p.z - z[z.length - 1]);
        if (d < 0.3) continue;
        c += d;
      }
      x.push(_p.x); y.push(_p.y); z.push(_p.z);
    }
    map.push({ t: pc.t, a: pc.a, b: pc.b, dir, c0, c1: c });
  }
  // close the cycle
  c += Math.hypot(x[0] - x[x.length - 1], z[0] - z[z.length - 1]);
  const table = new TrackTable([], 8192, { polyline: { x, y, z } });
  TrackTable.all.pop();                                                      // a route, not a track: nothing to draw
  table.name = 'alaska-cycle-' + id;
  table.__alaskaRoute = true;
  const k = table.L / c;                                                     // (the resampled length, against ours)
  const toC = (m, s) => (m.c0 + (s - m.a) / (m.b - m.a || 1) * (m.c1 - m.c0)) * k;
  const keys = {};
  for (const [name, spans] of Object.entries(KEYS)) {
    for (const [t, s0, s1] of spans) for (const m of map) {
      if (m.t !== t) continue;
      const lo = Math.max(Math.min(m.a, m.b), s0), hi = Math.min(Math.max(m.a, m.b), s1);
      if (hi <= lo) continue;
      const a = toC(m, lo), b = toC(m, hi);
      (keys[name] ||= []).push([Math.min(a, b), Math.max(a, b)]);
    }
  }
  const out = [];
  for (const st of stops) {
    const m = map.find((q) => q.t === st.t && q.dir === st.dir && st.s >= Math.min(q.a, q.b) - 0.5 && st.s <= Math.max(q.a, q.b) + 0.5);
    if (!m) throw new Error(`[Alaska] stop ${st.id} is not on the ${id} cycle`);
    out.push({ ...st, t: undefined, c: toC(m, st.s) });
  }
  out.sort((a, b) => a.c - b.c);
  return { id, table, L: table.L, keys, stops: out };
}

// A speed limit along a cycle, from how sharply it bends (1 m/s² sideways at most), eased so a train brakes for a
// curve before it gets there. limit(c): the limit at c; limitAhead(c): the most a train at c may run now.
export function speedProfile(cy, vmax) {
  const STEP = 5, n = Math.ceil(cy.L / STEP), lim = new Float32Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    cy.table.tanAt(i * STEP, a); cy.table.tanAt(((i + 2) * STEP) % cy.L, b);
    const da = Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.z * b.z) / (Math.hypot(a.x, a.z) * Math.hypot(b.x, b.z) || 1))));
    const R = da > 1e-4 ? (2 * STEP) / da : 1e6;
    lim[i] = Math.min(vmax, Math.max(5, Math.sqrt(1.0 * R)));
  }
  // a stretch under a curve is held for the length of the longest train behind it (so the rear is slow too)
  const ahead = Float32Array.from(lim);
  for (let k = 0; k < 2; k++) for (let i = n - 1; i >= 0; i--) {             // (twice round: the cycle closes)
    const nx = ahead[(i + 1) % n];
    ahead[i] = Math.min(ahead[i], Math.sqrt(nx * nx + 2 * 0.5 * STEP));
  }
  const at = (arr) => (c) => arr[Math.floor((((c % cy.L) + cy.L) % cy.L) / STEP) % n];
  cy.limit = at(lim);
  cy.limitAhead = at(ahead);
  return cy;
}

// The timetable. Each train runs round its cycle; `start` is the stop it is set down at when Alaska is first built.
// `delay` holds its first departure back (seconds). There are no clock times to keep: a train leaves when its
// stop is done and the line ahead is clear, and since the railway always starts the same way and runs on the
// game's own clock, it is the same railway every time: that is the timetable (alaskaops.js forecast()).
export const ALASKA_SERVICES = [
  { id: 'star-n', name: 'ARR Denali Star', cycle: 'star', start: 'anchorage', kind: 'pass', speed: 18, delay: 0,
    make: () => [...makeARRLoco('4317', 'sd70'), ...makeARRPassenger(5)] },
  { id: 'star-s', name: 'ARR Aurora', cycle: 'star', start: 'fairbanks-s', kind: 'pass', speed: 18, delay: 50,
    make: () => [...makeARRLoco('4324', 'sd70'), ...makeARRPassenger(5)] },
  { id: 'coastal', name: 'ARR Coastal Classic', cycle: 'coast', start: 'seward', kind: 'pass', speed: 17, delay: 0,
    make: () => [...makeARRLoco('4320', 'sd70'), ...makeARRPassenger(4)] },
  { id: 'seward-freight', name: 'ARR Seward Freight', cycle: 'coast', start: 'shipcreek', kind: 'freight', speed: 13, delay: 50,
    make: () => [...makeARRLoco('4008', 'sd70'), ...makeARRFreight(['well', 'well', 'box', 'tank', 'flat', 'box'])] },
  { id: 'glacier', name: 'ARR Glacier Discovery', cycle: 'glacier', start: 'whittier', kind: 'pass', speed: 16, delay: 25,
    make: () => [...makeARRLoco('3009', 'gp40'), ...makeARRPassenger(3)] },
  { id: 'coal', name: 'ARR Healy Coal', cycle: 'coal', start: 'tipple', kind: 'freight', speed: 13, delay: 30,
    make: () => [...makeARRLoco('4011', 'sd70'), ...makeARRLoco('4014', 'sd70'), ...makeARRFreight(['hopper', 'hopper', 'hopper', 'hopper', 'hopper', 'hopper'])] },
];

// Start the railroad: tracks, then the dispatcher. host = { scene, trains, toast } from main.js.
// Returns { ops, tracks, tableAlaska, tableWhittier, rail } (rail kept for the older callers).
// [siding, cars, at the far end of it?] — the far end is the buffer stop on the yards, the near end at Seward
const YARD_RAKES = [
  ['anchorageYard', ['tank', 'tank', 'tank', 'box', 'box', 'flat', 'well', 'hopper', 'hopper'], true],
  ['fairbanksYard', ['box', 'tank', 'tank', 'flat', 'flat', 'well', 'box'], true],
  ['sewardPort', ['well', 'well', 'box', 'flat'], false],
];

export function setupAlaska(host) {
  const { scene, trains } = host;
  const tracks = layAlaskaTracks();
  for (const cy of Object.values(tracks.cycles)) speedProfile(cy, 18);

  // freight cars a ship takes away are kept and handed out again
  const pool = new Map();
  const freight = (types) => types.map((t) => {
    const spare = pool.get(t);
    if (spare && spare.length) return spare.pop();
    return makeARRFreight([t])[0];
  });

  const ops = createAlaskaOps({
    cycles: tracks.cycles,
    services: ALASKA_SERVICES,
    sidings: tracks.sidings,
    // the dispatcher moves them itself (dsAi); nothing else may drive, park or remove them (permanent)
    spawn(name, cars, track, s, info = {}) {
      const train = new Train(name, track, cars, s, { maxSpeed: 18 });
      train.addToScene(scene);
      const entry = {
        train, controller: null, permanent: true, dsAi: true, alaska: true, noLights: !!info.standing,
        def: { id: 'arr-' + (info.id || 'train'), name, desc: 'Alaska Railroad', color: '#f2c12e', cruise: 16 },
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
    makeARRFreight: freight,
    random: mulberry32(1923),            // (the year the line was finished) — never Math.random
    onRadio: host.onRadio || null,
    warn: (t) => console.warn('[Alaska Railroad]', t),
  });

  // cars standing in the yards, as in any working yard. They never move, carry no lights, and each rake is alone
  // on its own siding (no train of the timetable uses these three tracks).
  for (const [key, types, far] of YARD_RAKES) {
    const tab = tracks.lay[key];
    if (!tab) continue;
    const cars = makeARRFreight(types), len = cars.reduce((a, c) => a + c.length + 1, 0);
    if (len + 30 > tab.L) continue;
    const train = new Train('ARR yard cars (' + key + ')', tab, cars, far ? tab.L - 14 : 14 + len, { maxSpeed: 0 });
    train.addToScene(scene); train.place();
    trains.push({ train, controller: null, permanent: true, dsAi: true, alaska: true, noLights: true, standing: true, def: { id: 'arr-yard-' + key, name: train.name, desc: 'Alaska Railroad', color: '#f2c12e', cruise: 0 } });
  }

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
