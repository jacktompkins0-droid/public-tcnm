// cotarace.js — a real race at the Circuit of the Americas. Pure: no drawing, so it can be run and tested
// on its own (node). cota.js draws what it says.
//
// Twenty cars of ten made-up teams race for LAPS laps. Nothing is scripted:
//   - every car drives to a speed it works out from the bends ahead (how hard it can corner, how hard it can
//     brake), scaled by its driver's pace and by its tyres, which wear out lap by lap and work worse as they do;
//   - each car has a pit plan (which tyres, which lap to stop); a car on worn-out tyres or with a broken wing
//     comes in early; under a virtual safety car a car close to its stop comes in then (a cheap stop);
//   - into a bend a driver can lock the brakes. Then the car cannot slow down as it should, and what happens
//     depends on how much too fast it is when it gets to the bend: it scrubs through, runs wide over the kerbs
//     and loses time, spins, or goes off into the barrier and is out. A car that locks up right behind another
//     can run into it;
//   - in a race a car goes for the pass wherever the track is wide enough, not only on a straight, so there
//     are overtakes all the way round; qualifying is still straight-only. Two cars do not immediately swap back;
//
// A race weekend goes round and round: QUALIFYING (every car leaves its garage, does an out-lap, one flying lap
// and an in-lap, and drives back into its garage; the best times make the grid), then the cars leave the garages
// again and drive a lap to their grid slots, the lights, the RACE, a cool-down lap and back into the garages.
// state: 'quali' -> 'parc' -> 'togrid' -> 'grid' -> 'lights' -> 'race' -> 'finish' -> 'done' -> 'quali' ...
// With opts.scheduled the weekend does not run on by itself: something outside (cotaweekend.js, from the game's clock)
// calls newWeekend(), startPractice(name, seconds), startQuali() and startRaceDay(), and between sessions the cars
// stand in their garages ('idle'). Practice: 'practice' -> 'idle'; qualifying: 'quali' -> 'parc' -> 'idle' (the grid
// is kept for race day); race day: 'togrid' -> ... -> 'done' -> 'idle'.
// A car in or at its garage has c.gar = { mode: 'in' | 'out' | 'parked', d (metres along the garage path), base }.
//
// createRace(track, opts) -> race; race.step(dt) moves it on. track = { L, at(s) -> { x, y, z, tx, tz } }.
// race.cars[i] = { name, code, team, colors, x, y, z, yaw, state, pos, tyre, wear, ... }

const VTOP0 = 91, ALAT0 = 31, BRAKE0 = 40, ACC0 = 13.5, PIT_V = 22, LANE_V = 6.4;
const STEP = 2;                                   // metres between samples of the circuit
// The grid is the real one: the eleven teams of the 2026 season, their cars' names, their colours and their drivers
// with their own numbers (the owner's choice, 30 Nov 2026: "the same livery and name as the real F1 cars and same
// drivers"). From the FIA entry list for 2026. A new season means editing this one table.
//   c: base colour and accent; style: which of the three paint layouts (gfx/f1car.js); helmet: the first driver's helmet
export const TEAMS = [
  { name: 'McLaren', car: 'MCL40', c: [0xff8000, 0x17181b], style: 1, helmet: 0xd9e021, drivers: [['Lando Norris', 'NOR', 1], ['Oscar Piastri', 'PIA', 81]] },
  { name: 'Ferrari', car: 'SF-26', c: [0xdc0000, 0xf4f4f4], style: 0, helmet: 0xdc0000, drivers: [['Charles Leclerc', 'LEC', 16], ['Lewis Hamilton', 'HAM', 44]] },
  { name: 'Red Bull', car: 'RB22', c: [0x1e2a5a, 0xdb0a40], style: 2, helmet: 0x1e2a5a, drivers: [['Max Verstappen', 'VER', 3], ['Isack Hadjar', 'HAD', 6]] },
  { name: 'Mercedes', car: 'W17', c: [0xc8ccd0, 0x00a19b], style: 1, helmet: 0x101214, drivers: [['George Russell', 'RUS', 63], ['Kimi Antonelli', 'ANT', 12]] },
  { name: 'Aston Martin', car: 'AMR26', c: [0x00594f, 0xcedc00], style: 0, helmet: 0x0090ff, drivers: [['Fernando Alonso', 'ALO', 14], ['Lance Stroll', 'STR', 18]] },
  { name: 'Williams', car: 'FW48', c: [0x0a3fb5, 0xf2f2f2], style: 2, helmet: 0xf2f2f2, drivers: [['Alex Albon', 'ALB', 23], ['Carlos Sainz', 'SAI', 55]] },
  { name: 'Alpine', car: 'A526', c: [0x0090ff, 0xff87bc], style: 1, helmet: 0xff87bc, drivers: [['Pierre Gasly', 'GAS', 10], ['Franco Colapinto', 'COL', 43]] },
  { name: 'Haas', car: 'VF-26', c: [0xf2f2f2, 0xe6002b], style: 2, helmet: 0xe6002b, drivers: [['Esteban Ocon', 'OCO', 31], ['Oliver Bearman', 'BEA', 87]] },
  { name: 'Racing Bulls', car: 'VCARB 03', c: [0xf4f4f4, 0x1634cb], style: 0, helmet: 0x1634cb, drivers: [['Liam Lawson', 'LAW', 30], ['Arvid Lindblad', 'LIN', 41]] },
  { name: 'Audi', car: 'R26', c: [0xb9bfc7, 0xf50537], style: 1, helmet: 0xf2f2f2, drivers: [['Nico Hulkenberg', 'HUL', 27], ['Gabriel Bortoleto', 'BOR', 5]] },
  { name: 'Cadillac', car: 'MAC-26', c: [0x17181b, 0xf2f2f2], style: 2, helmet: 0xf2f2f2, drivers: [['Sergio Perez', 'PER', 11], ['Valtteri Bottas', 'BOT', 77]] },
];
// Houston's own team (the owner's invention): silver and red. It has the fan zone downtown and the airport's show car.
export const T_RACING = { name: 'T Racing', car: 'TR-26', c: [0xc4c9cf, 0xd4141e], style: 2, helmet: 0xd4141e };
export const DRIVERS = TEAMS.flatMap((t) => t.drivers);
// Each driver's own skill (it never changes). The car is the same for both drivers of a team, and how fast each team's
// car is changes every weekend (a seeded draw in newWeekend): some weekends a team gets it right, some it does not, so
// anyone can have a good weekend. Pace = car x skill. The owner asked (5 Dec 2026) that Charles Leclerc starts in the
// top ten most of the time, so his skill is the highest (dev/test-cotaweekend.mjs counts how often he does).
export const SKILL = {
  LEC: 1.001, VER: 1.0, NOR: 0.998, RUS: 0.997, PIA: 0.997, HAM: 0.996, ALO: 0.995, SAI: 0.995, ANT: 0.994, ALB: 0.993,
  GAS: 0.993, HUL: 0.992, HAD: 0.992, OCO: 0.991, BEA: 0.991, PER: 0.991, LAW: 0.990, BOR: 0.990, BOT: 0.990, COL: 0.988,
  STR: 0.988, LIN: 0.988,
};
export const CAR_SPREAD = 0.026;                                   // the slowest car of a weekend can be this much slower than the fastest
const TYRES = {
  S: { name: 'soft', grip: 1.0, wear: 0.24, col: '#e8322b' },
  M: { name: 'medium', grip: 0.988, wear: 0.16, col: '#f2c12e' },
  H: { name: 'hard', grip: 0.975, wear: 0.105, col: '#e9e9e9' },
};
export { TYRES };
// pit plans: tyres for each stint and the lap at the end of which each stint ends (for a race of 6 laps; a longer race
// stops at the same share of the distance, and its tyres wear more slowly per lap, see WEAR_K)
const PLANS = [
  { tyres: ['S', 'H'], stops: [2] }, { tyres: ['M', 'H'], stops: [3] }, { tyres: ['S', 'M'], stops: [2] },
  { tyres: ['H', 'S'], stops: [4] }, { tyres: ['S', 'S', 'M'], stops: [2, 4] }, { tyres: ['M', 'S'], stops: [4] },
];

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// opts (besides laps, pit, seed, ...), for the support series (cotasupport.js):
//   entry: [{ name, code, num, teamIndex, team, colors, cls, skill, k }]  the cars (default: the F1 grid). k: how fast this
//          car's class is next to the fastest class in the race (multi-class racing, Le Mans: Hypercar 1, LMP2 less);
//   perf: { vtop, alat, brake, acc }  the fastest class's car (default: a 2026 F1 car);
//   stintLaps: an endurance race: a stop for fuel, tyres and a driver change every this many laps.
// A race can be run for a time instead of laps: startRaceDay({ laps, until }) (until: race seconds; when it is up, the
// leader is shown the chequered flag the next time it crosses the line). The pit lane can be on either side of the
// track: pit.lane < 0 is to the left (outside of the back straight), and the garages are out that way too.
export function createRace(track, opts = {}) {
  const L = track.L, N = Math.round(L / STEP), ds = L / N;
  const VTOP = opts.perf?.vtop ?? VTOP0, ALAT = opts.perf?.alat ?? ALAT0, BRAKE = opts.perf?.brake ?? BRAKE0, ACC = opts.perf?.acc ?? ACC0;
  let LAPS = opts.laps ?? 6, WEAR_K = Math.min(1, 10 / LAPS);    // a soft tyre lasts about a third of the race, a hard two-thirds
  const stopLap = (k) => Math.max(1, Math.round(k * LAPS / 6));
  const pit = opts.pit;              // { in0, in1, out0, out1, lane, lim0, lim1, box(teamIndex, mate, car) -> s }  (s along the circuit)
  const PSIDE = pit && pit.lane < 0 ? -1 : 1;                    // which side of the track the pit lane and garages are on
  // ---- the circuit, sampled: where it is, which way it goes, how sharply it bends ----
  const X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), TX = new Float64Array(N), TZ = new Float64Array(N), K = new Float64Array(N);
  for (let i = 0; i < N; i++) { const p = track.at(i * ds); X[i] = p.x; Y[i] = p.y; Z[i] = p.z; const l = Math.hypot(p.tx, p.tz) || 1; TX[i] = p.tx / l; TZ[i] = p.tz / l; }
  const W = Math.round(8 / ds);
  for (let i = 0; i < N; i++) {
    const a = (i - W + N) % N, b = (i + W) % N;
    const cr = TX[a] * TZ[b] - TZ[a] * TX[b], dt = TX[a] * TX[b] + TZ[a] * TZ[b];
    K[i] = Math.atan2(cr, dt) / (2 * W * ds);                     // signed: + bends one way, - the other
  }
  // the fastest a car can go at each point: corner speed, then braking back from every slow bend, then accelerating out
  const V = new Float64Array(N);
  for (let i = 0; i < N; i++) V[i] = Math.min(VTOP, Math.sqrt(ALAT / Math.max(Math.abs(K[i]), 1e-6)));
  for (let pass = 0; pass < 2; pass++) for (let k = 2 * N - 1; k >= 0; k--) { const i = k % N, j = (i + 1) % N; V[i] = Math.min(V[i], Math.sqrt(V[j] * V[j] + 2 * BRAKE * ds)); }
  for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 2 * N; k++) { const i = k % N, j = (i + 1) % N; const a = ACC * Math.max(0.15, 1 - V[i] / VTOP) + 1.5; V[j] = Math.min(V[j], Math.sqrt(V[i] * V[i] + 2 * a * ds)); }
  // the bends: runs where the corner speed is below top speed; numbered from the start line. Each has a braking zone.
  const corners = [];
  {
    let i0 = -1;
    for (let k = 0; k <= N; k++) {
      const i = k % N, slow = Math.sqrt(ALAT / Math.max(Math.abs(K[i]), 1e-6)) < VTOP * 0.82;
      if (slow && i0 < 0) i0 = k;
      if ((!slow || k === N) && i0 >= 0) {
        if (k - i0 > 3) {
          let apex = i0, vmin = 1e9;
          for (let m = i0; m < k; m++) { const v = Math.sqrt(ALAT / Math.max(Math.abs(K[m % N]), 1e-6)); if (v < vmin) { vmin = v; apex = m % N; } }
          let b = apex;                                                 // back up the straight to where braking starts
          for (let m = 0; m < 400 / ds; m++) { const q = (apex - m + N) % N, r = (q - 1 + N) % N; if (V[r] <= V[q] + 0.01) { b = q; break; } b = r; }
          if (V[b] - vmin > 10) corners.push({ n: 0, i0: i0 % N, apex, brake: b, vmin, dir: Math.sign(K[apex]) });
        }
        i0 = -1;
      }
    }
    corners.forEach((c, k) => { c.n = k + 1; });
  }
  const sOf = (i) => i * ds;
  const idx = (s) => { s = ((s % L) + L) % L; return Math.min(N - 1, Math.floor(s / ds)); };
  const cornerAt = (s) => { const i = idx(s); for (const c of corners) { const inZone = c.brake <= c.apex ? i >= c.brake && i <= c.apex : i >= c.brake || i <= c.apex; if (inZone) return c; } return null; };

  // ---- the cars ----
  let rng = mulberry(opts.seed ?? 7);
  const cars = opts.entry ? opts.entry.map((e) => ({ ...e, mate0: e.mate, skill0: e.skill, x: 0, y: 0, z: 0, yaw: 0, steer: 0, wheel: 0 }))
    : DRIVERS.map(([name, code, num], i) => ({
      name, code, teamIndex: Math.floor(i / 2), team: TEAMS[Math.floor(i / 2)].name, colors: TEAMS[Math.floor(i / 2)].c, num,
      x: 0, y: 0, z: 0, yaw: 0, steer: 0, wheel: 0,
    }));
  const NTEAM = Math.max(...cars.map((c) => c.teamIndex)) + 1;
  const R = { cars, corners, laps: LAPS, L, events: [], state: 'grid', timer: 0, lights: 0, flag: 'green', vsc: 0, clock: 0, lap: 0, podium: null, raceNo: 0, profile: V, curvature: K };
  const say = (text, kind = 'info') => { R.events.push({ t: R.clock, text, kind }); if (R.events.length > 40) R.events.shift(); if (opts.onEvent) opts.onEvent(text, kind); };
  const turnName = (c) => (c ? 'Turn ' + c.n : 'the straight');
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
  const leaderTimes = new Map();                                     // the leader's clock at every 100 m of the race

  // the path from the pit lane into a garage bay: from 14 m before the box, on the box line, a smooth quarter turn
  // and straight in, nose first, to the middle of the bay. (u: metres along the straight from the box, l: metres
  // further in than the box line.) Driving out is the same path backwards: the crew push the car out, tail first,
  // so that it ends on the box line facing down the pit lane.
  const GP = (() => {
    const depth = pit ? Math.abs((pit.garage ?? pit.lane + pit.boxSide + 20 * PSIDE) - (pit.lane + pit.boxSide)) : 20, pts = [];
    const b = [[-14, 0], [-5, 0], [0, 4], [0, Math.min(12, depth)]];
    for (let k = 0; k <= 20; k++) { const t = k / 20, m = 1 - t, w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t]; pts.push([0, 1].map((j) => w[0] * b[0][j] + w[1] * b[1][j] + w[2] * b[2][j] + w[3] * b[3][j])); }
    if (depth > 12) pts.push([0, depth]);
    const len = [0]; for (let k = 1; k < pts.length; k++) len.push(len[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    return { pts, len, L: len[len.length - 1], at(d) {
      d = Math.max(0, Math.min(this.L, d)); let k = 1; while (k < len.length - 1 && len[k] < d) k++;
      const a = pts[k - 1], b2 = pts[k], seg = len[k] - len[k - 1] || 1, t = (d - len[k - 1]) / seg, hu = (b2[0] - a[0]) / seg, hl = (b2[1] - a[1]) / seg;
      return [a[0] + (b2[0] - a[0]) * t, a[1] + (b2[1] - a[1]) * t, hu, hl];
    } };
  })();
  R.garagePath = GP;
  const QUALI_MAX = opts.qualiMax ?? 900, TOGRID_MAX = opts.toGridMax ?? 420, PARC = opts.parc ?? 35;
  function freshCar(c, ci) {
    Object.assign(c, {
      lane: 0, wantLane: 0, v: 0, state: 'garage', stint: 0, wear: 0, damage: 0, lock: null, spin: 0, spinYaw: 0, wide: 0, wideDir: 0,
      inPit: false, boxT: 0, boxOff: 0, mate: c.mate0 ?? ci % 2, stops: 0, contactT: 0, gapM: 0, out: false, outT: 0, finished: false, finishT: 0, lapsDone: 0,
      smoke: 0, gap: null, lastCorner: null, passing: null, crashYaw: 0, gone: false, toGarage: false, stopAt: null, onGrid: false, q: null, qT0: 0, qbest: null,
    });
  }
  function park(c) {                                               // put a car in its garage bay, standing still
    const box = pit ? pit.box(c.teamIndex, c.mate, c) : 0;
    c.gar = { mode: 'parked', d: GP.L, base: box }; c.dist = box; c.v = 0; c.inPit = false; c.boxT = 0; c.boxOff = 0; c.lane = 0; c.wantLane = 0; c.toGarage = false; c.stopAt = null;
  }
  function plans() {
    for (const c of cars) {
      let plan;
      if (opts.stintLaps) {                                      // endurance: a stop every stint (a lap sooner or later for some)
        const n = opts.stintLaps, off = Math.floor(rng() * 2), stops = [];
        for (let l = n - off; l < LAPS + n; l += n) stops.push(l);
        plan = { tyres: stops.map(() => 'M').concat('M'), stops };
      } else { const p = PLANS[Math.floor(rng() * PLANS.length)]; plan = { tyres: p.tyres, stops: p.stops.map(stopLap) }; }
      c.plan = plan; c.stint = 0; c.tyre = plan.tyres[0]; c.wear = 0;
    }
  }
  function newWeekend() {                                          // a new weekend: everyone in the garages, fresh cars and drivers' form
    rng = mulberry((opts.seed ?? 7) + R.raceNo * 1013);
    R.raceNo++;
    R.carPace = Array.from({ length: NTEAM }, () => 1 - rng() * (opts.spread ?? CAR_SPREAD));   // this weekend's car for each team
    cars.forEach((c, ci) => { freshCar(c, ci); c.skill = c.skill0 ?? SKILL[c.code] ?? 0.99; c.pace = R.carPace[c.teamIndex] * c.skill * (c.k ?? 1); c.aggr = 0.6 + rng() * 0.8; c.tyre = 'S'; park(c); c.pos = ci + 1; });
    R.flag = 'green'; R.vsc = 0; R.lap = 0; R.podium = null; R.winner = null; R.pole = null; R.lights = 0; R.gridReady = false; R.results = {};
    leaderTimes.clear();
    R.state = 'idle'; R.session = 'none'; R.timer = 0; R.sessionClock0 = R.clock;
  }
  function reset() {                                               // (not scheduled) a new weekend, qualifying straight away
    newWeekend();
    if (opts.skipQuali || !pit) { gridFrom(cars.map((c, i) => i).sort((a, b) => cars[b].pace - cars[a].pace + (rng() - 0.5) * 0.006)); for (const c of cars) { c.dist = c.stopAt - 2 * L; c.stopAt = null; c.onGrid = true; c.gar = null; c.lane = c.wantLane; } toGrid(); place(); return; }
    startQuali();
  }
  // every car in its garage again, standing still (a session that is over, or a weekend begun part-way through)
  function parkAll() { for (const c of cars) { if (!(c.gar && c.gar.mode === 'parked')) park(c); c.gone = false; c.out = false; c.finished = false; c.spin = 0; c.spinYaw = 0; c.crashYaw = 0; c.lock = null; c.smoke = 0; c.q = null; c.state = 'garage'; c.onGrid = false; } }
  // the order the cars leave their garages in: shuffled, `spread` seconds apart (and a little more or less)
  function stagger(first, spread) {
    const order = cars.map((c, i) => i);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    order.forEach((ci, k) => { cars[ci].runAt = first + k * spread + rng() * spread * 0.4; });
  }
  // o: { max (seconds before every car still out is put back in its garage), spread (seconds between cars leaving) }
  function startQuali(o = {}) {
    if (R.state !== 'idle' && R.state !== 'quali') parkAll();
    R.qualiMax = o.max ?? QUALI_MAX;
    for (const c of cars) { c.q = null; c.qbest = null; c.tyre = 'S'; c.wear = 0; c.gap = null; }
    stagger(8, o.spread ?? 5); cars.forEach((c, k) => { c.pos = k + 1; });
    R.state = 'quali'; R.timer = 0; R.session = 'quali'; R.sessionClock0 = R.clock; R.gridReady = false;
    say('Qualifying: the pit lane is open. One flying lap each, the fastest starts on pole.', 'quali');
    place();
  }
  // practice: every car does a run or two (out-lap, two or three timed laps, in-lap) while the session lasts
  function startPractice(name = 'Practice', seconds = 800) {
    if (R.state !== 'idle') parkAll();
    for (const c of cars) { c.q = null; c.qbest = null; c.wear = 0; c.gap = null; }
    stagger(10, Math.max(4, seconds * 0.3 / cars.length));
    R.state = 'practice'; R.timer = 0; R.session = name; R.sessionMax = seconds; R.sessionClock0 = R.clock;
    say(`${name}: the pit lane is open.`, 'practice');
    place();
  }
  // race day: from the garages to the grid (the grid from qualifying, or from the drivers' form if there was none)
  function startRaceDay(o = {}) {
    if (o.laps) { LAPS = o.laps; WEAR_K = Math.min(1, 10 / LAPS); R.laps = LAPS; }
    R.until = o.until ?? null; R.leadCross = null;
    if (R.state !== 'idle' && R.state !== 'parc') parkAll();
    if (!R.gridReady) {
      const order = cars.map((c, i) => i).sort((a, b) => cars[b].pace - cars[a].pace + (rng() - 0.5) * 0.006);
      R.qorder = order.map((ci) => cars[ci]); gridFrom(order);
      say(`The grid is set from the drivers' form: ${cars[order[0]].name} starts on pole.`, 'pole');
    } else if (cars.some((c) => c.stopAt == null)) gridFrom(R.qorder.map((c) => cars.indexOf(c)));   // (a practice after qualifying put the cars away)
    for (const c of cars) { c.onGrid = false; c.q = null; }
    R.flag = 'green'; R.vsc = 0; R.lap = 0; R.podium = null; R.winner = null; R.lights = 0; leaderTimes.clear();
    R.state = 'togrid'; R.timer = 0; R.session = 'race'; R.sessionClock0 = R.clock;
    for (const c of cars) c.runAt = R.clock + 4 + (c.grid - 1) * (opts.gridGap ?? 6);
    say('Race day! The cars are leaving the garages for the grid.', 'togrid');
  }
  // the grid from an order of cars (fastest first): slot, lane and the spot to stop on, a lap and a bit from the garages
  function gridFrom(order) {
    plans();
    // (the grid is the first time round past the pit exit: a lap and a bit from the main pit lane, half a lap from the back straight's)
    order.forEach((ci, slot) => {
      const c = cars[ci], off = 14 + slot * 8.5, box = pit ? pit.box(c.teamIndex, c.mate, c) : L - 300, exit = pit ? ((pit.out1 - box) % L + L) % L : 300;
      c.grid = slot + 1; c.pos = slot + 1; c.gridLane = slot % 2 ? 3 : -3; c.stopAt = Math.ceil((box + exit + off + 60) / L) * L - off; c.onGrid = false; c.runAt = R.clock + 6 + slot * 6;
    });
  }
  function toGrid() { R.state = 'grid'; R.session = 'race'; R.timer = opts.gridWait ?? 20; R.lights = 0; for (const c of cars) { c.state = 'grid'; c.v = 0; } }

  // ---- where a car is, from how far round it has gone and how far it is off the middle of the track ----
  // (in a tight bend there is no room side by side: the lanes close up, and cars go through in single file)
  function lateralFor(c) { return c.lane * squeeze(c.dist) + (c.inPit ? pitLane(c.dist) + c.boxOff : 0); }
  function squeeze(dist) { const r = 1 / Math.max(Math.abs(K[idx(dist)]), 1e-4); return Math.max(0.12, Math.min(1, (r - 6) / 34)); }
  function pitLane(dist) {
    if (!pit) return 0;
    const s = ((dist % L) + L) % L, d = (a, b) => ((b - a) % L + L) % L;   // how far from a on to b
    const k = (a, b) => { const t = d(a, s) / d(a, b); return t <= 1 ? t * t * (3 - 2 * t) : 1; };
    if (d(pit.in0, s) <= d(pit.in0, pit.in1)) return pit.lane * k(pit.in0, pit.in1);
    if (d(pit.out0, s) <= d(pit.out0, pit.out1)) return pit.lane * (1 - k(pit.out0, pit.out1));
    if (d(pit.in1, s) <= d(pit.in1, pit.out0)) return pit.lane;
    return 0;
  }
  function place() {
    for (const c of cars) {
      const s = ((c.gar ? c.gar.base + GP.at(c.gar.d)[0] : c.dist) % L + L) % L, f = s / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
      const x = X[i] + (X[j] - X[i]) * t, z = Z[i] + (Z[j] - Z[i]) * t, tx = TX[i] + (TX[j] - TX[i]) * t, tz = TZ[i] + (TZ[j] - TZ[i]) * t;
      c.y = Y[i] + (Y[j] - Y[i]) * t;
      if (c.gar) {                                                 // in or by the garage: on the garage path
        const [, gl, hu, hl0] = GP.at(c.gar.d), lat = pit.lane + pit.boxSide + gl * PSIDE, hl = hl0 * PSIDE;
        c.x = x + tz * lat; c.z = z - tx * lat; c.yaw = Math.atan2(tx * hu + tz * hl, tz * hu - tx * hl);
        continue;
      }
      const lat = lateralFor(c);
      c.x = x + tz * lat; c.z = z - tx * lat;
      c.yaw = Math.atan2(tx, tz) + c.steer * 0.5 + c.spinYaw + c.crashYaw;
    }
  }

  function startRace() { R.state = 'race'; R.clock0 = R.clock; for (const c of cars) { c.state = 'run'; c.wantLane = 0; c.lapsDone = 0; c.gap = 0; } say("It's lights out and away we go!", 'start'); }
  // a car leaving its garage: pushed out backwards onto the box line, then off down the pit lane
  // (only when nothing is coming down the box line behind, and no car next door is moving in or out)
  function leaveGarage(c) {
    if (!c.gar || c.gar.mode !== 'parked') return false;
    const base = c.gar.base;
    for (const o of cars) {
      if (o === c || o.gone) continue;
      if (o.gar) { if (o.gar.mode !== 'parked' && Math.abs(((o.gar.base - base + L * 1.5) % L) - L / 2) < (opts.garageGap ?? 32)) return false; continue; }
      const d = ((base - (((o.dist % L) + L) % L)) % L + L) % L;
      if (o.inPit && (d < 80 || d > L - 10) && lateralFor(o) * PSIDE > Math.abs(pit.lane) + 1.5) return false;
    }
    c.gar.mode = 'out'; c.state = 'out'; return true;
  }
  const gS = (a) => (a.gar ? a.gar.base + GP.at(a.gar.d)[0] : a.dist);
  const gLat = (a) => (a.gar ? pit.lane + pit.boxSide + GP.at(a.gar.d)[1] * PSIDE : lateralFor(a));
  // the garage path, either way; true while the car is on it
  function stepGarage(c, dt) {
    const g = c.gar;
    if (g.mode === 'parked') { c.v = 0; return true; }
    if (g.mode === 'in') {
      const left = GP.L - g.d, want = Math.max(0.5, Math.min(5, Math.sqrt(2 * 2.2 * Math.max(0, left - 0.05))));
      c.v = c.v < want ? Math.min(want, c.v + 4 * dt) : Math.max(want, c.v - 9 * dt);
      g.d += c.v * dt; c.wheel += c.v * dt / 0.33;
      if (g.d >= GP.L - 0.03) { g.d = GP.L; g.mode = 'parked'; c.v = 0; c.state = 'garage'; c.inPit = false; c.toGarage = false; c.boxT = 0; c.boxOff = 0; c.dist = g.base; if (opts.onGarage) opts.onGarage(c); }
      return true;
    }
    // out: the crew push it back at walking pace
    c.v = 1.6; g.d -= c.v * dt; c.wheel -= c.v * dt / 0.33;
    if (g.d <= 0) {
      const base = g.base; c.gar = null; c.v = 0; c.inPit = true; c.boxT = -1; c.boxOff = pit.boxSide; c.lane = 0; c.wantLane = 0;
      c.dist = base - 14; if (c.dist < 0) c.dist += L; c.state = 'run'; c.lapsDone = Math.floor(c.dist / L);
    }
    return true;
  }
  function finishOrder() { return cars.filter((c) => !c.out).sort((a, b) => (a.finished && b.finished ? a.finishT - b.finishT : b.dist - a.dist)); }

  function stepCar(c, dt, ahead) {
    if (c.gar) { stepGarage(c, dt); return; }
    const s = ((c.dist % L) + L) % L, i = idx(s);
    if (c.out) { c.v = Math.max(0, c.v - 25 * dt); c.dist += c.v * dt; c.lane += (c.wantLane - c.lane) * Math.min(1, dt * 1.6); c.crashYaw += c.v * dt * 0.02 * c.wideDir; return; }
    // tyres: worse as they wear, much worse past 70 %
    const T = TYRES[c.tyre], gripLoss = c.wear * 0.05 + Math.max(0, c.wear - 0.7) * 0.45;
    let k = c.pace * T.grip * (1 - gripLoss) * (1 - c.damage * 0.03);
    const ck = c.k ?? 1;
    if (R.vsc > 0) k = Math.min(k, 0.6 * ck);
    if (c.q === 'out' || c.q === 'in' || R.state === 'togrid') k = Math.min(k, 0.86 * ck);  // out-laps, in-laps and the lap to the grid are not flat out
    if (c.q === 'fly') k *= 1.006;                                                       // new soft tyres, low fuel
    let target = V[i] * k;
    // driving to a spot and stopping on it (the grid slot)
    if (c.stopAt != null && !c.inPit) {
      const to = c.stopAt - c.dist;
      if (to < 250) c.wantLane = c.gridLane ?? 0;
      target = Math.min(target, Math.sqrt(2 * 6 * Math.max(0, to - 0.2)));
      if (to < 0.25) { c.dist = c.stopAt; c.v = 0; c.stopAt = null; c.onGrid = true; c.state = 'grid'; c.lane = c.wantLane; return; }
    }
    // the pit lane: slow to the limit, stop at the team's box
    if (c.inPit && pit) {
      const inLim = ((s - pit.lim0 + L) % L) < ((pit.lim1 - pit.lim0 + L) % L);
      if (inLim) target = Math.min(target, PIT_V);
      const box = (pit.box(c.teamIndex, c.mate, c) - (c.toGarage ? 14 : 0) + L) % L, toBox = ((box - s + L) % L);
      const wantOff = c.boxT > 0 || (c.boxT === 0 && toBox < (c.toGarage ? 80 : 45)) ? pit.boxSide : 0;
      c.boxOff += Math.max(-3 * dt, Math.min(3 * dt, wantOff - c.boxOff));
      if (c.boxT === 0 && toBox < 60 && toBox < L / 2) target = Math.min(target, Math.max(c.toGarage ? 3 : 0, Math.sqrt(2 * 9 * Math.max(0, toBox - 0.3))));
      if (c.boxT === 0 && c.toGarage && (toBox < 0.8 || toBox > L - 6)) { c.dist += toBox < L / 2 ? toBox : toBox - L; c.boxOff = pit.boxSide; c.gar = { mode: 'in', d: 0, base: c.dist + 14 }; c.v = Math.min(c.v, 4); c.state = 'in'; return; }
      if (c.boxT === 0 && !c.toGarage && toBox < 0.6) { c.v = 0; c.boxT = 2.3 + rng() * 1.2 + (rng() < 0.08 ? 3.5 : 0) + (c.damage ? 5 : 0); c.dist += toBox; }
      if (c.boxT > 0) {
        c.boxT -= dt;
        if (c.boxT <= 0) {
          c.boxT = -1; c.stint++; c.stops++; c.tyre = c.plan.tyres[Math.min(c.stint, c.plan.tyres.length - 1)] || 'H';
          if (c.stint >= c.plan.tyres.length) c.tyre = c.wear > 0 ? 'H' : c.tyre;
          c.wear = 0; c.damage = 0;
          say(opts.stintLaps ? `${c.code} is out again: fuel, new tyres and a fresh driver.` : `${c.code} is out of the pits on ${TYRES[c.tyre].name} tyres.`);
        } else return;
      }
    }
    // a spin: round and round, slowing to a stop, then off again
    if (c.spin > 0) {
      c.spin -= dt; c.v = Math.max(0, c.v - 14 * dt); c.spinYaw += dt * 5.2 * c.wideDir; c.dist += c.v * dt;
      if (c.spin <= 0) { c.spinYaw = 0; c.wantLane = 0; }
      return;
    }
    // braking into a bend with the wheels locked: it cannot slow down as it should
    const cn = cornerAt(s);
    if (cn && c.lastCorner !== cn) {
      c.lastCorner = cn;
      const battle = ahead && ahead.gapM < 12 ? 1.8 : 1;
      const p = 0.0045 * Math.min(1, 5 / LAPS) * c.aggr * battle * (1 + 5 * c.wear * c.wear) * (R.vsc > 0 ? 0 : 1);   // (the same few incidents in a long race as in a short one)
      if (R.state === 'race' && !c.inPit && !c.finished && rng() < p) {
        const r = rng() * (1 + c.wear * 0.25);                   // (worn tyres make it worse, but a crash stays the rare end)
        c.lock = { cn, what: r < 0.5 ? 'save' : r < 0.78 ? 'wide' : r < 0.95 ? 'spin' : 'crash' };
        c.smoke = 1.4; c.wear = Math.min(1, c.wear + 0.04); say(`${c.code} locks up into ${turnName(cn)}!`, 'lock');
      }
    }
    let brake = BRAKE;
    if (c.lock) {
      const cn2 = c.lock.cn;
      if (c.lock.what !== 'save') { brake *= 0.8; target = Math.max(target, c.v * 0.97); }      // it will not slow as it should
      if (i === cn2.apex || (cn2.apex - i + N) % N > N / 2) {           // got to the bend
        const what = c.lock.what;
        c.lock = null; c.wideDir = -cn2.dir || 1;
        if (what === 'save') say(`${c.code} gets it stopped. Just.`);
        else if (what === 'wide') { c.wide = 3.5; c.v *= 0.78; say(`${c.code} runs wide at ${turnName(cn2)} and loses time.`, 'wide'); }
        else if (what === 'spin') { c.spin = 2.6; c.wantLane = c.wideDir * 14; c.wear = Math.min(1, c.wear + 0.08); say(`${c.code} spins at ${turnName(cn2)}!`, 'spin'); }
        else { crash(c, cn2); return; }
      }
    }
    if (c.wide > 0) { c.wide -= dt; c.wantLane = c.wideDir * (c.wide > 1.5 ? 21 : 0); target = Math.min(target, c.v); }
    // a pass under way: done once clear ahead, given up if it goes nowhere.
    // the same pair does not immediately swap back (passCd): a real move, not a ping-pong
    if (c.passCd > 0) c.passCd -= dt;
    if (c.passing) {
      const p = c.passing;
      if (p.out || p.gone || p.dist - c.dist > 60) { c.passing = null; c.wantLane = 0; }
      else if (c.dist - p.dist > 8) { c.passing = null; c.wantLane = 0; c.justPassed = p; c.passCd = 7; if (!p.inPit) say(`${c.code} passes ${p.code}${p.dist < c.dist - L / 2 ? ' (a lap down)' : ''}!`, 'pass'); }
    }
    // traffic: wait behind the car ahead, or go round it wherever the track is wide enough
    if (ahead && !(ahead.boxT > 0) && R.state !== 'grid' && R.state !== 'lights') {
      const side = Math.abs(lateralFor(c) - lateralFor(ahead)) < 3.2;
      const straight = V[(i + Math.round(220 / ds)) % N] > VTOP * 0.9 && V[i] > VTOP * 0.8;
      const racing = R.state === 'race';
      // a race: anywhere the circuit is still wide and fairly quick, a car that is even a little faster goes for it
      const wide = squeeze(c.dist) > 0.45 && V[i] > VTOP * 0.6 && V[(i + Math.round(80 / ds)) % N] > VTOP * 0.52;
      const quicker = target > ahead.v + (ahead.gapM < 30 ? 0.05 : 0.35) || (ahead.gapM < 40 && c.pace > ahead.pace + 0.0015);
      const rivalOk = !(c.justPassed === ahead && c.passCd > 0);
      const canGo = racing ? (wide && quicker && rivalOk && ahead.gapM < 75) : (straight && ahead.gapM < 45 && target > ahead.v + 1.5);
      if ((racing || R.state === 'quali' || R.state === 'practice') && !c.inPit && !ahead.gar && c.passing !== ahead && canGo && R.vsc <= 0 && !ahead.out) {
        c.passing = ahead; c.wantLane = ahead.lane > 0 ? -6.4 : 6.4;
      }
      // still directly behind: brake for the car ahead even in the middle of a pass, so the move is alongside, not into the gearbox
      if (side && ahead.gapM > 0) { const roomG = ahead.gapM - 8 - c.v * (dt + 0.06); target = Math.min(target, roomG > 0 ? Math.sqrt(ahead.v * ahead.v + 2 * BRAKE * 0.75 * roomG) : ahead.v * Math.max(0, 1 + roomG / 4)); }
      if (side && ahead.gapM > 0 && ahead.gapM < 4.2 && R.state === 'race' && c.v - ahead.v > 4 && c.passing !== ahead) contact(c, ahead);
    }
    // side by side into a tight bend: the one a little behind gives way. Open and medium corners stay side by side in a race.
    if (R.state === 'race' || R.state === 'finish') {
      let tight = 1;
      for (let m = 0; m <= 80; m += 10) tight = Math.min(tight, squeeze(c.dist + m));
      if (tight < (R.state === 'race' ? 0.42 : 0.7)) {
        const sc = ((c.dist % L) + L) % L, lc = lateralFor(c);
        for (const a of cars) {
          if (a === c || a.out || a.gone || a.inPit || c.inPit) continue;
          const g = ((((a.dist % L) + L) % L) - sc + L * 1.5) % L - L / 2;
          if (g > 0.05 && g < 11 && Math.abs(lateralFor(a) - lc) >= 3.2) { target = Math.min(target, Math.max(0, a.v - 3 - (11 - g) * 0.4)); if (c.passing === a) { c.passing = null; c.wantLane = 0; } }
        }
      }
    }
    // drive: speed toward the target
    if (R.state === 'grid' || R.state === 'lights') target = 0;
    const acc = ACC * Math.max(0.15, 1 - c.v / VTOP) + 1.5;
    if (c.v < target) c.v = Math.min(target, c.v + acc * dt); else c.v = Math.max(target, c.v - brake * dt);
    c.v = Math.max(0, c.v);
    const before = c.lane;
    if (Math.abs(c.wantLane - c.lane) > 0.05 && !c.out) {
      const dir = Math.sign(c.wantLane - c.lane), next = lateralFor(c) + dir * 3.2, sc = ((c.dist % L) + L) % L;
      let clear = true;
      for (const a of cars) {
        if (a === c || a.out || a.gone || a.inPit !== c.inPit) continue;
        const g = ((((a.dist % L) + L) % L) - sc + L * 1.5) % L - L / 2;           // + ahead, - behind
        if (g > -9 && g < 9 && Math.abs(lateralFor(a) - next) < 3.0) { clear = false; break; }
      }
      if (clear || c.spin > 0) c.lane += Math.max(-LANE_V * dt, Math.min(LANE_V * dt, c.wantLane - c.lane));
    }
    c.steer = c.v > 1 ? Math.atan2(c.lane - before, c.v * dt) : 0;
    c.dist += c.v * dt;
    c.wheel += c.v * dt / 0.33;
    if (R.state === 'race' && !c.inPit) c.wear = Math.min(1, c.wear + T.wear * WEAR_K / L * c.v * dt * (c.lock ? 3 : 1));
    if (c.smoke > 0) c.smoke -= dt;
  }
  function contact(c, a) {
    if (c.contactT > R.clock) return;
    c.contactT = a.contactT = R.clock + 4;
    c.damage = 1; c.v = Math.min(c.v, a.v * 0.9);
    say(`Contact! ${c.code} runs into the back of ${a.code}.`, 'contact');
    if (rng() < 0.45) { a.spin = 2.4; a.wideDir = rng() < 0.5 ? 1 : -1; a.wantLane = a.wideDir * 12; say(`${a.code} is spun round.`, 'spin'); }
    if (rng() < 0.18) crash(c, cornerAt(((c.dist % L) + L) % L));
  }
  function crash(c, cn) {
    c.out = true; c.outT = R.clock; c.lock = null; c.spin = 0; c.wantLane = c.wideDir * (26 + rng() * 5); c.crashYaw = (rng() - 0.5) * 1.6; c.smoke = 3;
    say(`${c.code} crashes at ${turnName(cn)}! Out of the race.`, 'crash');
    if (R.state === 'race') { R.vsc = 45; R.flag = 'vsc'; say('Virtual safety car: everyone slow down.', 'vsc'); }
  }

  R.step = function (dt) {
    dt = Math.min(dt, 0.1);
    R.clock += dt;
    if (R.state === 'quali') {
      R.timer += dt;
      for (const c of cars) if (c.gar && c.gar.mode === 'parked' && c.q == null && R.timer >= c.runAt && leaveGarage(c)) { c.q = 'out'; c.tyre = 'S'; c.wear = 0; }
      const done = cars.every((c) => c.q === 'done' || c.gone);
      if (done || R.timer > (R.qualiMax ?? QUALI_MAX)) {
        for (const c of cars) if (!(c.gar && c.gar.mode === 'parked')) park(c);
        const order = cars.map((c, i) => i).sort((a, b) => (cars[a].qbest ?? 1e9) - (cars[b].qbest ?? 1e9) || cars[b].pace - cars[a].pace);
        const p = cars[order[0]]; R.pole = p.qbest != null ? { name: p.name, code: p.code, team: p.team, time: p.qbest } : null;
        if (R.pole) say(`Pole position: ${p.name} (${p.team}), ${fmt(p.qbest)}!`, 'pole');
        R.qorder = order.map((ci) => cars[ci]);
        gridFrom(order); R.state = 'parc'; R.timer = PARC; R.gridReady = true;
        R.results.quali = R.qorder.slice(0, 10).map((c) => ({ code: c.code, name: c.name, team: c.team, time: c.qbest }));
      }
    } else if (R.state === 'practice') {
      R.timer += dt;
      const open = R.timer < R.sessionMax;
      for (const c of cars) {
        if (!(c.gar && c.gar.mode === 'parked') || c.gone) continue;
        if (c.q === 'done' && open && R.sessionMax - R.timer > 700) { c.q = null; c.runAt = R.timer + 60 + rng() * 150; }  // time for another run
        if (open && c.q == null && R.timer >= c.runAt && leaveGarage(c)) { c.q = 'out'; c.tyre = 'SMH'[Math.floor(rng() * 3)]; c.wear = 0; c.flyLeft = 2 + Math.floor(rng() * 2); }
      }
      if (!open && cars.every((c) => c.gone || (c.gar && c.gar.mode === 'parked'))) {
        const ord = cars.filter((c) => c.qbest != null).sort((a, b) => a.qbest - b.qbest);
        R.results[R.session] = ord.slice(0, 10).map((c) => ({ code: c.code, name: c.name, team: c.team, time: c.qbest }));
        say(ord.length ? `${R.session} is over. Fastest: ${ord[0].name} (${ord[0].team}), ${fmt(ord[0].qbest)}.` : `${R.session} is over.`, 'practiceEnd');
        for (const c of cars) c.q = null;
        R.state = 'idle'; R.session = 'none'; R.timer = 0;
      }
    } else if (R.state === 'parc' && opts.scheduled) { R.timer -= dt; if (R.timer <= 0) { R.state = 'idle'; R.session = 'none'; R.timer = 0; for (const c of cars) c.q = null; } }
    else if (R.state === 'parc') { R.timer -= dt; if (R.timer <= 0) { R.state = 'togrid'; R.timer = 0; for (const c of cars) c.runAt = R.clock + 4 + (c.grid - 1) * 6; say('The cars are leaving the garages for the grid.', 'togrid'); } }
    else if (R.state === 'togrid') {
      R.timer += dt;
      for (const c of cars) if (c.gar && c.gar.mode === 'parked' && !c.onGrid && R.clock >= c.runAt) leaveGarage(c);
      if (cars.every((c) => c.onGrid || c.gone) || R.timer > TOGRID_MAX) {
        for (const c of cars) { if (!c.onGrid) { c.gar = null; c.inPit = false; c.boxOff = 0; c.onGrid = true; c.lane = c.gridLane; } c.dist = -(14 + (c.grid - 1) * 8.5); c.stopAt = null; c.v = 0; c.wantLane = c.lane = c.gridLane; c.lapsDone = 0; }
        toGrid();
      }
    }
    else if (R.state === 'grid') { R.timer -= dt; if (R.timer <= 0) { R.state = 'lights'; R.timer = 0; R.lights = 0; } }
    else if (R.state === 'lights') {
      R.timer += dt;
      R.lights = Math.min(5, Math.floor(R.timer));
      if (R.timer > 5 + (R.holdT ?? (R.holdT = 0.4 + rng() * 2.4))) { R.lights = 0; R.holdT = null; startRace(); }
    } else if (R.state === 'done') {
      R.timer -= dt; R.doneT = (R.doneT || 0) + dt;
      if ((R.timer <= 0 && cars.every((c) => c.gone || (c.gar && c.gar.mode === 'parked'))) || R.doneT > (opts.doneMax ?? 600)) {
        if (opts.scheduled) { R.results.race = R.podium; parkAll(); for (const c of cars) { c.finished = false; c.qbest = null; } R.state = 'idle'; R.session = 'none'; R.timer = 0; R.gridReady = false; }
        else reset();
      }
    }
    if (R.vsc > 0) { R.vsc -= dt; if (R.vsc <= 0) { R.flag = 'green'; say('Green flag: racing again.', 'green'); for (const c of cars) if (c.out) c.gone = true; } }
    // who is ahead of whom (by distance round), for traffic
    // (by place on the track, not by distance raced, so a car a lap down is in the way too)
    const live = cars.filter((c) => !c.gone && !c.gar).sort((a, b) => b.dist - a.dist);
    for (const c of cars) if (c.gar && !c.gone) stepGarage(c, dt);
    const moving = cars.filter((c) => !c.gone && !(c.gar && c.gar.mode === 'parked'));   // what is in the way (a car turning in or out of a garage is too)
    for (const c of live) {
      let ahead = null, best = 70;
      const sc = ((c.dist % L) + L) % L, lc = lateralFor(c);
      for (const a of moving) {
        if (a === c || a.out) continue;
        const g = ((((gS(a) % L) + L) % L) - sc + L) % L;
        if (g <= 0 || g >= best) continue;
        if (Math.abs(gLat(a) - lc) < 3.4) { ahead = a; best = g; }
      }
      if (ahead) ahead.gapM = best;
      stepCar(c, dt, ahead);
    }
    // qualifying: the start line ends the out-lap and the flying lap (crossing it in the pit lane does not count)
    for (const c of cars) {
      if (c.gar || c.gone) continue;
      const lapsNow = Math.floor(c.dist / L);
      const timed = R.state === 'quali' || R.state === 'practice';
      if (timed && lapsNow > c.lapsDone && !c.inPit) {
        const prac = R.state === 'practice', over = prac && R.timer + (opts.lapGuess ?? 0) >= R.sessionMax;   // (lapGuess: no lap that would end after the flag)
        const cross = R.clock - (c.dist - lapsNow * L) / Math.max(1, c.v);
        if (c.q === 'out') { if (over) c.q = 'in'; else { c.q = 'fly'; c.qT0 = cross; } }
        else if (c.q === 'fly') {
          const t = cross - c.qT0;
          c.flyLeft = (c.flyLeft ?? 1) - 1;
          if (prac && c.flyLeft > 0 && !over) c.qT0 = cross; else c.q = 'in';
          const best = cars.reduce((m, o) => (o !== c && o.qbest != null && o.qbest < m ? o.qbest : m), 1e9);
          const pb = c.qbest == null || t < c.qbest;
          c.qbest = c.qbest == null ? t : Math.min(c.qbest, t);
          if (t < best) say(`${c.code} goes fastest: ${fmt(t)}!`, 'fastest');
          else if (!prac || pb) say(`${c.code}: ${fmt(t)}, ${'+' + (t - best).toFixed(3)}`, 'qlap');
        }
      }
      if (R.state !== 'race' && R.state !== 'finish') c.lapsDone = lapsNow;
      // into the pits to drive back into the garage: after the in-lap, after the race, or the session is over
      // (opts.inAtFinish: a pit lane far from the line. Once the flag is out every car comes in at the pit entry,
      // finished or not: it is classified where it is)
      const flagIn = opts.inAtFinish && (R.state === 'finish' || R.state === 'done') && !c.finished;
      if (pit && !c.inPit && !c.out && (c.q === 'in' || (c.finished && R.state !== 'race') || flagIn)) {
        const s = ((c.dist % L) + L) % L;
        if (((pit.in0 - s + L) % L) < c.v * 0.12 + 1) { if (flagIn) { c.finished = true; c.finishT = R.clock; } c.inPit = true; c.toGarage = true; c.boxT = 0; c.lane = 0; c.wantLane = 0; c.passing = null; }
      }
      if (c.inPit && !c.toGarage) { const s = ((c.dist % L) + L) % L; if (((s - pit.out1 + L) % L) < 40 && c.boxT !== 0) { c.inPit = false; c.boxT = 0; } }
    }
    for (const c of cars) if (c.q === 'in' && c.gar && c.gar.mode === 'parked') c.q = 'done';
    if (R.state === 'quali' || R.state === 'parc' || R.state === 'practice') {
      const ord = [...cars].sort((a, b) => (a.qbest ?? 1e9) - (b.qbest ?? 1e9) || a.pos - b.pos);
      ord.forEach((c, k) => { c.pos = k + 1; c.gap = k === 0 || c.qbest == null || ord[0].qbest == null ? null : c.qbest - ord[0].qbest; });
    }
    // laps, pit stops, the finish
    if (R.state === 'race' || R.state === 'finish') {
      const ord = cars.filter((c) => !c.out).sort((a, b) => (a.finished && b.finished ? a.finishT - b.finishT : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist));
      const lead = ord[0];
      if (lead) { const cp = Math.floor(lead.dist / 100); if (!leaderTimes.has(cp)) leaderTimes.set(cp, R.clock); }
      for (const c of cars) {
        const lapsDone = Math.max(0, Math.floor(c.dist / L));
        if (lapsDone > c.lapsDone) {
          c.lapsDone = lapsDone;
          if (c === lead) R.lap = R.until != null ? lapsDone + 1 : Math.min(LAPS, lapsDone + 1);
          // a timed race: the leader is flagged at the last crossing before the time is up (its next one would be after it)
          let timeUp = false;
          if (c === lead && R.until != null) { const lapT = R.clock - (R.leadCross ?? R.clock0); R.leadCross = R.clock; timeUp = R.clock - R.clock0 + lapT * 1.03 >= R.until; }
          if (!c.finished && (lapsDone >= LAPS || R.state === 'finish' || timeUp) && !c.out) {
            c.finished = true; c.finishT = R.clock;
            if (R.state === 'race') { R.state = 'finish'; R.flag = 'chequered'; R.winner = c; say(`${c.name} wins the race for ${c.team}!`, 'win'); }
          }
        }
        // the pit plan: come in at the end of the planned lap (or sooner: worn out, damaged, or a cheap stop under the safety car)
        if (pit && !c.out && !c.finished && R.state === 'race' && !c.inPit) {
          const s = ((c.dist % L) + L) % L, nearIn = ((pit.in0 - s + L) % L) < c.v * 0.12 + 1;
          const planned = c.plan.stops[c.stint], dueLap = planned != null && c.lapsDone + 1 >= planned;
          const early = c.wear > 0.86 || c.damage > 0 || (R.vsc > 0 && planned != null && c.lapsDone + 3 >= planned);
          const lastLap = R.until != null ? R.clock - R.clock0 > R.until - 200 : c.lapsDone >= LAPS - 1;   // (no stop on the last lap)
          if (nearIn && (dueLap || early) && !lastLap) { c.inPit = true; c.boxT = 0; c.lane = 0; c.wantLane = 0; if (early && !dueLap && R.vsc > 0) say(`${c.code} dives into the pits under the safety car.`, 'pit'); else say(`${c.code} comes into the pits.`, 'pit'); }
        }
      }
      // positions and gaps
      ord.forEach((c, k) => { c.pos = k + 1; const t = leaderTimes.get(Math.floor(c.dist / 100)); c.gap = k === 0 ? 0 : t != null ? Math.max(0, R.clock - t) : null; });
      let p = ord.length;
      for (const c of cars) if (c.out) c.pos = ++p;
      if (R.state === 'finish' && (cars.every((c) => c.out || c.finished) || R.clock - R.winner.finishT > (opts.finishWait ?? 150))) {
        // everyone still running has crossed the line (back-markers a lap down too)
        const fin = finishOrder();
        R.podium = fin.slice(0, 3).map((c) => ({ name: c.name, code: c.code, team: c.team, colors: c.colors }));
        R.state = 'done'; R.timer = opts.cooldown ?? 75; R.doneT = 0;
        for (const c of cars) if (!c.out && !c.finished) { c.finished = true; c.finishT = R.clock; }
        say(`Podium: ${R.podium.map((q, k) => `${k + 1}. ${q.name}`).join(', ')}.`, 'podium');
      }
      // cars that have finished slow down and cruise round
      for (const c of cars) if (c.finished) c.pace = Math.min(c.pace, (opts.cruise ?? 0.62) * (c.k ?? 1));
    }
    if (R.state === 'done') for (const c of cars) if (!c.out) c.pace = Math.min(c.pace, (opts.cruise ?? 0.62) * (c.k ?? 1));
    // crashed cars are taken away; once the race is over they are back in their garages for next time
    if (R.state === 'done') for (const c of cars) if (c.out && R.clock - c.outT > 20 && !c.gar) { c.gone = true; }
    place();
  };
  R.reset = reset;
  Object.assign(R, { newWeekend, startQuali, startPractice, startRaceDay, results: {}, parkAll, park });
  R.laps = LAPS;
  R.order = () => cars.filter((c) => !c.gone || R.state === 'quali' || R.state === 'parc' || R.state === 'practice' || R.state === 'idle').sort((a, b) => a.pos - b.pos);
  R.fmt = fmt;
  R.isQuali = () => R.state === 'quali' || R.state === 'parc';
  R.isTimed = () => R.state === 'quali' || R.state === 'parc' || R.state === 'practice';
  R.turnName = turnName;
  R.cornerAt = cornerAt;
  if (opts.scheduled) newWeekend(); else reset();
  return R;
}
