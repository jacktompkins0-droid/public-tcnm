// cotarace.js — a real race at the Texas Speedway. Pure: no drawing, so it can be run and tested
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
  { name: 'Papaya Racing', car: 'MCL40', c: [0xff8000, 0x17181b], style: 1, helmet: 0xd9e021, drivers: [['Lando Norris', 'NOR', 1], ['Oscar Piastri', 'PIA', 81]] },
  { name: 'Rosso Racing', car: 'SF-26', c: [0xdc0000, 0xf4f4f4], style: 0, helmet: 0xdc0000, drivers: [['Charles Driver One', 'LEC', 16], ['Lewis Driver Two', 'HAM', 44]] },
  { name: 'Blue Bull Racing', car: 'RB22', c: [0x1e2a5a, 0xdb0a40], style: 2, helmet: 0x1e2a5a, drivers: [['Max Verstappen', 'VER', 3], ['Isack Hadjar', 'HAD', 6]] },
  { name: 'Silver Arrow', car: 'W17', c: [0xc8ccd0, 0x00a19b], style: 1, helmet: 0x101214, drivers: [['George Russell', 'RUS', 63], ['Kimi Antonelli', 'ANT', 12]] },
  { name: 'British Green', car: 'AMR26', c: [0x00594f, 0xcedc00], style: 0, helmet: 0x0090ff, drivers: [['Fernando Alonso', 'ALO', 14], ['Lance Stroll', 'STR', 18]] },
  { name: 'Blue Team', car: 'FW48', c: [0x0a3fb5, 0xf2f2f2], style: 2, helmet: 0xf2f2f2, drivers: [['Alex Albon', 'ALB', 23], ['Carlos Sainz', 'SAI', 55]] },
  { name: 'Blue Pink Racing', car: 'A526', c: [0x0090ff, 0xff87bc], style: 1, helmet: 0xff87bc, drivers: [['Pierre Driver Three', 'GAS', 10], ['Franco Colapinto', 'COL', 43]] },
  { name: 'American Racing', car: 'VF-26', c: [0xf2f2f2, 0xe6002b], style: 2, helmet: 0xe6002b, drivers: [['Esteban Ocon', 'OCO', 31], ['Oliver Bearman', 'BEA', 87]] },
  { name: 'Junior Bull', car: 'Junior Bull 03', c: [0xf4f4f4, 0x1634cb], style: 0, helmet: 0x1634cb, drivers: [['Liam Young Driver', 'LAW', 30], ['Arvid Lindblad', 'LIN', 41]] },
  { name: 'German Luxury', car: 'R26', c: [0xb9bfc7, 0xf50537], style: 1, helmet: 0xf2f2f2, drivers: [['Nico Hulkenberg', 'HUL', 27], ['Gabriel Bortoleto', 'BOR', 5]] },
  { name: 'Luxury American', car: 'MAC-26', c: [0x17181b, 0xf2f2f2], style: 2, helmet: 0xf2f2f2, drivers: [['Sergio Perez', 'PER', 11], ['Valtteri Bottas', 'BOT', 77]] },
];
// Houston's own team (the owner's invention): silver and red. It has the fan zone downtown and the airport's show car.
export const T_RACING = { name: 'T Racing', car: 'TR-26', c: [0xc4c9cf, 0xd4141e], style: 2, helmet: 0xd4141e };
export const DRIVERS = TEAMS.flatMap((t) => t.drivers);
// Each driver's own skill (it never changes). The car is the same for both drivers of a team, and how fast each team's
// car is changes every weekend (a seeded draw in newWeekend): some weekends a team gets it right, some it does not, so
// anyone can have a good weekend. Pace = car x skill. The owner asked (5 Dec 2026) that Charles Driver One starts in the
// top ten most of the time, so his skill is the highest (dev/test-cotaweekend.mjs counts how often he does).
export const SKILL = {
  LEC: 1.001, VER: 1.0, NOR: 0.998, RUS: 0.997, PIA: 0.997, HAM: 0.996, ALO: 0.995, SAI: 0.995, ANT: 0.994, ALB: 0.993,
  GAS: 0.993, HUL: 0.992, HAD: 0.992, OCO: 0.991, BEA: 0.991, PER: 0.991, LAW: 0.990, BOR: 0.990, BOT: 0.990, COL: 0.988,
  STR: 0.988, LIN: 0.988,
};
// How each driver races wheel to wheel (the owner's ask, 9 Dec 2026: "research each driver's overtake style, like
// Verstappen's risky moves, and put them in game"). From race reports and analysis (formula1.com, The Race,
// Autosport) and 2025's overtake counts (Bearman 128, Albon 118, Stroll 109, Driver Two 107 ... Piastri 56: the McLarens
// were out front, with nobody to pass). Every number is 0..1:
//   att   how soon a driver goes for a gap (and how often)        late  late-braking dives down the inside
//   out   likes going round the outside                         def   defends hard (covers the inside, uses Boost)
//   sw    the switchback: passed, he crosses back under the other car on the way out of the bend and re-passes
//   calm  keeps it clean in a fight (fewer lock-ups)              tyre  looks after the tyres (they wear more slowly)
//   sig   what the commentators say when he makes a move (dsig: when he defends)
// It changes how they race, not how fast they are (that is SKILL and the car), so the best cars still usually win.
// Nobody is hurt in this game: a move that goes wrong is a lock-up, a trip over the kerbs, or a spin.
export const STYLE = {
  VER: { att: 0.95, late: 0.97, out: 0.6, def: 0.95, sw: 0.7, calm: 0.8, tyre: 0.8, sig: 'the late lunge, pure Max', dsig: 'Max shuts the door' },
  LEC: { att: 0.85, late: 0.9, out: 0.6, def: 0.85, sw: 0.75, calm: 0.62, tyre: 0.55, sig: 'brave and late on the brakes', dsig: 'Charles holds his line' },
  HAM: { att: 0.8, late: 0.7, out: 0.85, def: 0.8, sw: 0.9, calm: 0.88, tyre: 0.9, sig: 'clever and clean, the Driver Two way' },
  NOR: { att: 0.72, late: 0.6, out: 0.88, def: 0.6, sw: 0.6, calm: 0.7, tyre: 0.7, sig: 'Lando loves the outside line' },
  PIA: { att: 0.75, late: 0.82, out: 0.7, def: 0.78, sw: 0.6, calm: 0.92, tyre: 0.82, sig: 'cool as ice' },
  RUS: { att: 0.8, late: 0.75, out: 0.6, def: 0.88, sw: 0.6, calm: 0.76, tyre: 0.7, sig: 'hard but fair', dsig: 'hard but fair' },
  ANT: { att: 0.82, late: 0.76, out: 0.72, def: 0.6, sw: 0.62, calm: 0.55, tyre: 0.6, sig: 'the fearless teenager' },
  ALO: { att: 0.9, late: 0.85, out: 0.82, def: 0.95, sw: 0.88, calm: 0.92, tyre: 0.92, sig: 'set up a corner early, the old fox', dsig: 'the old fox knows every trick' },
  STR: { att: 0.78, late: 0.65, out: 0.55, def: 0.62, sw: 0.55, calm: 0.62, tyre: 0.62, sig: 'picking them off from the back' },
  ALB: { att: 0.75, late: 0.72, out: 0.72, def: 0.97, sw: 0.72, calm: 0.86, tyre: 0.86, sig: 'patient, then he pounces', dsig: 'Albon, the master of defence' },
  SAI: { att: 0.85, late: 0.82, out: 0.72, def: 0.86, sw: 0.82, calm: 0.86, tyre: 0.82, sig: 'the Smooth Operator', dsig: 'the Smooth Operator holds on' },
  GAS: { att: 0.76, late: 0.76, out: 0.66, def: 0.76, sw: 0.62, calm: 0.76, tyre: 0.7, sig: 'patient, then decisive' },
  COL: { att: 0.82, late: 0.82, out: 0.62, def: 0.62, sw: 0.55, calm: 0.5, tyre: 0.55, sig: 'never gives up' },
  OCO: { att: 0.8, late: 0.76, out: 0.56, def: 0.96, sw: 0.62, calm: 0.76, tyre: 0.86, sig: 'elbows out', dsig: 'so hard to get past' },
  BEA: { att: 0.96, late: 0.9, out: 0.72, def: 0.72, sw: 0.72, calm: 0.62, tyre: 0.7, sig: 'the overtake king of 2025' },
  LAW: { att: 0.9, late: 0.86, out: 0.62, def: 0.88, sw: 0.66, calm: 0.6, tyre: 0.6, sig: 'no fear at all', dsig: 'gives nobody an inch' },
  LIN: { att: 0.86, late: 0.82, out: 0.66, def: 0.66, sw: 0.6, calm: 0.55, tyre: 0.55, sig: 'a rookie with no fear' },
  HUL: { att: 0.76, late: 0.76, out: 0.62, def: 0.82, sw: 0.66, calm: 0.86, tyre: 0.82, sig: 'the wily old pro', dsig: 'the wily old pro' },
  BOR: { att: 0.8, late: 0.76, out: 0.72, def: 0.72, sw: 0.62, calm: 0.76, tyre: 0.72, sig: "a champion's racecraft" },
  PER: { att: 0.76, late: 0.82, out: 0.62, def: 0.86, sw: 0.72, calm: 0.72, tyre: 0.96, sig: 'the tyre whisperer', dsig: 'Checo the minister of defence' },
  BOT: { att: 0.62, late: 0.62, out: 0.62, def: 0.72, sw: 0.5, calm: 0.86, tyre: 0.82, sig: 'smooth and steady' },
  HAD: { att: 0.86, late: 0.82, out: 0.66, def: 0.72, sw: 0.62, calm: 0.6, tyre: 0.66, sig: 'all action' },
};
const STYLE0 = { att: 0.7, late: 0.7, out: 0.6, def: 0.7, sw: 0.6, calm: 0.7, tyre: 0.7, sig: '' };
export const OM_BONUS = 0.032;                                     // Overtake Mode (2026's DRS): this much more speed on the straights
export const CAR_SPREAD = 0.026;                                   // the slowest car of a weekend can be this much slower than the fastest
const TYRES = {
  S: { name: 'soft', grip: 1.0, wear: 0.24, heat: 1.7, col: '#e8322b' },
  M: { name: 'medium', grip: 0.989, wear: 0.15, heat: 1.0, col: '#f2c12e' },
  H: { name: 'hard', grip: 0.978, wear: 0.095, heat: 0.45, col: '#e9e9e9' },
};
export { TYRES };
// pit plans: tyres for each stint and the lap at the end of which each stint ends (for a race of 6 laps; a longer race
// stops at the same share of the distance, and its tyres wear more slowly per lap, see WEAR_K)
const PLANS = [
  { tyres: ['S', 'H'], stops: [2] }, { tyres: ['M', 'H'], stops: [3] }, { tyres: ['S', 'M'], stops: [2] },
  { tyres: ['H', 'S'], stops: [4] }, { tyres: ['S', 'S', 'M'], stops: [2, 4] }, { tyres: ['M', 'S'], stops: [4] },
];

// race strategies (shares of the race distance at which each stint ends). The front of the grid mostly does one
// careful stop; the midfield mixes it up; the back of the grid gambles (a long first stint on hards, or two stops on
// softs). On a hot day the softs wear out fast, so fewer teams start on them; on a cool day they last.
const STRATS = {
  one: { tyres: ['M', 'H'], at: [0.42] }, long: { tyres: ['H', 'M'], at: [0.6] }, softstart: { tyres: ['S', 'H'], at: [0.3] },
  two: { tyres: ['S', 'M', 'S'], at: [0.28, 0.64] }, softend: { tyres: ['M', 'S'], at: [0.66] },
};
function stratWeights(slot, n, hot) {
  const f = slot / Math.max(1, n - 1), soft = hot > 1.1 ? 0.5 : hot < 0.9 ? 1.5 : 1;
  if (f < 0.3) return { one: 6, softstart: 3 * soft, softend: 1, two: 0.5 * soft, long: 0.5 };
  if (f < 0.7) return { one: 3, softstart: 2 * soft, softend: 2, two: 2 * soft, long: 2 };
  return { one: 1, softstart: 1 * soft, softend: 1, two: 3 * soft, long: 4 };
}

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
  // a late-braking dive: the same corner speeds, braked for later and harder (a driver on the limit, like Verstappen)
  const VD = new Float64Array(N);
  { const BD = BRAKE * 1.16; for (let i = 0; i < N; i++) VD[i] = Math.min(VTOP, Math.sqrt(ALAT / Math.max(Math.abs(K[i]), 1e-6)));
    for (let pass = 0; pass < 2; pass++) for (let k = 2 * N - 1; k >= 0; k--) { const i = k % N, j = (i + 1) % N; VD[i] = Math.min(VD[i], Math.sqrt(VD[j] * VD[j] + 2 * BD * ds)); }
    for (let i = 0; i < N; i++) VD[i] = Math.max(VD[i], V[i]); }
  // which side is the inside of each bend (+1: lateral +, the way lateral() measures)
  for (const c of corners) { const a = (c.apex - W + N) % N, b = (c.apex + W) % N; c.inside = Math.sign((TX[b] - TX[a]) * TZ[c.apex] - (TZ[b] - TZ[a]) * TX[c.apex]) || 1; }
  const isStraight = (i) => V[i] > VTOP * 0.86 && V[(i + Math.round(60 / ds)) % N] > VTOP * 0.8;
  const sOf = (i) => i * ds;
  const idx = (s) => { s = ((s % L) + L) % L; return Math.min(N - 1, Math.floor(s / ds)); };
  // the next bend whose braking starts within `range` metres ahead of s
  const T1_RUN = corners.length ? sOf(corners[0].apex) + 80 : 600;   // the run from the grid to the exit of Turn 1
  const nextCorner = (s, range) => { let best = null, bd = range; for (const cn of corners) { const d = ((sOf(cn.brake) - s) % L + L) % L; if (d < bd) { bd = d; best = cn; } } return best; };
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
  const atTurn = (c) => (c ? 'at Turn ' + c.n : 'on the straight');
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
  const leaderTimes = new Map();
  // ---- the Safety Car, the marshals and the red flag (the owner's ask, 9 Dec 2026) ----
  // A crash the marshals can push away: the virtual safety car. A car that needs the crane, or two cars: the Safety Car
  // comes out of its bay at the end of the pit lane and leads the field for 2 to 4 laps. Three cars or more, or a car
  // upside down: the red flag. Everyone drives slowly to the grid and stops; once the crane has cleared the track the race
  // is restarted from the grid on the same lap (a standing start, the lights). F1 only: the support races keep the VSC.
  const SC_ON = !!pit && !opts.entry;
  const SC_BAY = pit ? (pit.scBay ?? ((pit.out0 - 110 + L) % L)) : 0, SC_OFF = pit ? pit.boxSide * 1.25 : 0;
  const scCar = SC_ON ? { sc: true, code: 'SC', name: 'Safety Car', team: 'FIA', dist: SC_BAY, dist0: SC_BAY, v: 0, tgt: 0, lane: 0, wantLane: 0, inPit: true, boxOff: SC_OFF, boxT: 0, gar: null,
    out: false, gone: false, finished: false, passing: null, defBy: null, st: STYLE0, pace: 1, kNow: 0.6, x: 0, y: 0, z: 0, yaw: 0, state: 'bay', laps: 0, lapsLeft: 0, lapN: 0, lights: false, green: false } : null;
  R.sc = scCar; R.wrecks = []; R.debris = []; R.red = null; R.scBay = SC_BAY;
  let wreckNo = 0;
  const neutral = () => R.vsc > 0 || R.flag === 'sc' || !!R.red;     // no racing: no passes, no new incidents                                     // the leader's clock at every 100 m of the race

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
      // wheel to wheel: the move under way, Overtake Mode, Boost (battery 0..1), who just got past, a switchback's timer,
      // defending, how long stuck behind whom (for the undercut); the radio call to pit and the crew
      move: null, cut: false, omLap: -1, om: false, batt: 1, boost: false, beatenBy: null, beatenT: -99, swT: -99, exitT: 0, defT: 0, defBy: null,
      deepT: 0, relT: 0, relS: null, stuckOn: null, stuckT: 0, boxCall: false, callKey: -1, ext: 0, waitCrew: false, jack: 0, nextTyre: null, battleOn: null, battleT: 0, battleSaid: -1e9, tgt: 0,
    });
  }
  function park(c) {                                               // put a car in its garage bay, standing still
    const box = pit ? pit.box(c.teamIndex, c.mate, c) : 0;
    c.gar = { mode: 'parked', d: GP.L, base: box }; c.dist = box; c.v = 0; c.inPit = false; c.boxT = 0; c.boxOff = 0; c.lane = 0; c.wantLane = 0; c.toGarage = false; c.stopAt = null;
  }
  function plans(order) {
    const slotOf = new Map(); (order || cars.map((c, i) => i)).forEach((ci, k) => slotOf.set(cars[ci], k));
    for (const c of cars) {
      let plan;
      if (opts.stintLaps) {                                      // endurance: a stop every stint (a lap sooner or later for some)
        const n = opts.stintLaps, off = Math.floor(rng() * 2), stops = [];
        for (let l = n - off; l < LAPS + n; l += n) stops.push(l);
        plan = { tyres: stops.map(() => 'M').concat('M'), stops };
      } else if (opts.entry) { const p = PLANS[Math.floor(rng() * PLANS.length)]; plan = { tyres: p.tyres, stops: p.stops.map(stopLap) }; }
      else {
        // the team's strategist picks from where the car starts and how hot it is today
        const w = stratWeights(slotOf.get(c) ?? 10, cars.length, R.hot ?? 1), keys = Object.keys(w), tot = keys.reduce((m, k) => m + w[k], 0);
        let r = rng() * tot, key = keys[0];
        for (const k of keys) { r -= w[k]; if (r <= 0) { key = k; break; } }
        const st = STRATS[key]; let last = 0;
        const stops = st.at.map((a) => { const l = Math.max(last + 2, Math.min(LAPS - 2, Math.round(a * LAPS + (rng() - 0.5) * 2.4))); last = l; return l; });
        plan = { tyres: st.tyres.slice(), stops, kind: key };
      }
      c.plan = plan; c.stint = 0; c.tyre = plan.tyres[0]; c.wear = 0;
    }
  }
  function newWeekend() {                                          // a new weekend: everyone in the garages, fresh cars and drivers' form
    rng = mulberry((opts.seed ?? 7) + R.raceNo * 1013);
    R.raceNo++;
    R.carPace = Array.from({ length: NTEAM }, () => 1 - rng() * (opts.spread ?? CAR_SPREAD));   // this weekend's car for each team
    cars.forEach((c, ci) => { freshCar(c, ci); c.skill = c.skill0 ?? SKILL[c.code] ?? 0.99; c.pace = R.carPace[c.teamIndex] * c.skill * (c.k ?? 1); c.st = STYLE[c.code] || STYLE0; c.aggr = 0.6 + (1 - c.st.calm) * 1.1 + rng() * 0.2; c.tyre = 'S'; park(c); c.pos = ci + 1; });
    // how hot the track is this weekend: the softs mind most (TYRES heat)
    R.hot = 0.75 + rng() * 0.6; R.trackC = Math.round(26 + R.hot * 20);
    R.crews = Array.from({ length: NTEAM }, () => ({ phase: 'seat', t: R.clock, car: null, next: null }));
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
  function parkAll() { for (const c of cars) { if (!(c.gar && c.gar.mode === 'parked')) park(c); c.gone = false; c.out = false; c.finished = false; c.spin = 0; c.spinYaw = 0; c.crashYaw = 0; c.lock = null; c.smoke = 0; c.q = null; c.state = 'garage'; c.onGrid = false; c.flip = false; c.lost = null; c.wreck = null; c.redStop = false; } }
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
    for (const c of cars) Object.assign(c, { onGrid: false, q: null, boxCall: false, waitCrew: false, jack: 0, omLap: -1, batt: 1, ext: 0, extTried: false, move: null, passing: null, defBy: null, beatenBy: null, swGo: false, stuckOn: null, stuckT: 0, battleOn: null, battleT: 0, exitT: 0 });
    if (R.crews) for (const cr of R.crews) { cr.phase = 'seat'; cr.car = null; cr.next = null; cr.t = R.clock; }
    R.battle = null; R.stats = { passes: 0, moves: {}, lead: 0, boxbox: 0, doubleStack: 0, undercut: 0, stayOut: 0, sc: 0, red: 0 };
    R.wrecks = []; R.debris = []; R.red = null; R.restart = false;
    if (scCar) Object.assign(scCar, { state: 'bay', dist: SC_BAY, v: 0, inPit: true, boxOff: SC_OFF, lights: false, green: false, lapsLeft: 0 });
    for (const c of cars) Object.assign(c, { flip: false, lost: null, wreck: null, redStop: false, restartAt: null });
    R.flag = 'green'; R.vsc = 0; R.lap = 0; R.podium = null; R.winner = null; R.lights = 0; leaderTimes.clear();
    R.state = 'togrid'; R.timer = 0; R.session = 'race'; R.sessionClock0 = R.clock;
    for (const c of cars) c.runAt = R.clock + 4 + (c.grid - 1) * (opts.gridGap ?? 6);
    say('Race day! The cars are leaving the garages for the grid.', 'togrid');
  }
  // the grid from an order of cars (fastest first): slot, lane and the spot to stop on, a lap and a bit from the garages
  function gridFrom(order) {
    plans(order);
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
      if (c.jack) c.y += 0.07;                                     // up on the jacks for the tyre change
      c.yaw = Math.atan2(tx, tz) + c.steer * 0.5 + c.spinYaw + c.crashYaw;
    }
    if (scCar) { const p = R.at(scCar.dist, lateralFor(scCar)); scCar.x = p.x; scCar.y = p.y; scCar.z = p.z; scCar.yaw = p.yaw; }
  }
  // a point on (or beside) the track: s along the lap, lat to the side (as the cars use it)
  R.at = (s0, lat = 0) => {
    const s = ((s0 % L) + L) % L, f = s / ds, i = Math.floor(f) % N, j = (i + 1) % N, t = f - Math.floor(f);
    const x = X[i] + (X[j] - X[i]) * t, z = Z[i] + (Z[j] - Z[i]) * t, tx = TX[i] + (TX[j] - TX[i]) * t, tz = TZ[i] + (TZ[j] - TZ[i]) * t;
    return { x: x + tz * lat, y: Y[i] + (Y[j] - Y[i]) * t, z: z - tx * lat, yaw: Math.atan2(tx, tz), tx, tz };
  };

  function startRace() {
    if (R.restart) {                                               // after a red flag: a standing restart on the same lap
      R.restart = false; R.state = 'race'; R.red = null; R.flag = 'green';
      for (const c of cars) { c.redStop = false; if (!c.out && !c.gone && !c.gar) { c.state = 'run'; c.wantLane = c.gridLane ?? 0; c.stopAt = null; c.restartAt = c.dist; } }
      say(`Lights out! The race is back on: lap ${R.lap} of ${LAPS}.`, 'start');
      return;
    }
    R.state = 'race'; R.clock0 = R.clock; for (const c of cars) { c.state = 'run'; c.wantLane = c.gridLane ?? 0; c.lapsDone = 0; c.gap = 0; } say("It's lights out and away we go!", 'start');
    // the launch: reactions and wheelspin off the line (attackers gamble a little more, calm drivers are steadier)
    if (!opts.entry) {
      for (const c of cars) { const r = rng() - 0.5; c.launch = Math.max(-0.05, Math.min(0.07, r * (0.07 + 0.03 * c.st.att - 0.02 * c.st.calm) + (c.st.att - 0.5) * 0.02)); }
      const live = cars.filter((c) => !c.gone && !c.gar), best = live.reduce((a, b) => (b.launch > a.launch ? b : a), live[0]), worst = live.reduce((a, b) => (b.launch < a.launch ? b : a), live[0]);
      if (best && best.launch > 0.035) say(`🚀 What a start from ${best.code}! Rocket off the line from P${best.grid}.`, 'start');
      if (worst && worst.launch < -0.03) say(`${worst.code} bogs down off the line and is swamped!`, 'start');
    }
    if (!opts.entry && R.hot != null) say(`Track temperature ${R.trackC}°C${R.hot > 1.12 ? ': hot! The soft tyres will not last long today.' : R.hot < 0.88 ? ': cool. The soft tyres should last.' : '.'}`, 'info'); }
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
    if (c.redStop) { c.v = 0; return; }                            // stopped on the grid under the red flag
    if (c.out) { c.v = Math.max(0, c.v - 25 * dt); c.dist += c.v * dt; c.lane += (c.wantLane - c.lane) * Math.min(1, dt * 1.6); c.crashYaw += c.v * dt * 0.02 * c.wideDir; return; }
    // tyres: worse as they wear, much worse past 70 %
    const T = TYRES[c.tyre], gripLoss = c.wear * 0.05 + Math.max(0, c.wear - 0.7) * 0.45;
    let k = c.pace * T.grip * (1 - gripLoss) * (1 - c.damage * 0.03);
    c.kNow = k;
    const ck = c.k ?? 1;
    if (R.vsc > 0) k = Math.min(k, 0.6 * ck);
    if (R.flag === 'sc') k = Math.min(k, (scCar && scCar.state === 'out' ? 0.8 : 0.62) * ck);    // behind the Safety Car (catching it up first)
    if (R.red) k = Math.min(k, 0.5 * ck);                                                        // red flag: slowly round to the grid
    if (c.q === 'out' || c.q === 'in' || R.state === 'togrid') k = Math.min(k, 0.86 * ck);  // out-laps, in-laps and the lap to the grid are not flat out
    if (c.q === 'fly') k *= 1.006;                                                       // new soft tyres, low fuel
    let target = V[i] * k;
    // ---- wheel to wheel (a race only): Overtake Mode, the tow, Boost, a switchback's run, dirty air, a late dive ----
    let diving = false, accK = 1;
    if (R.state === 'race' && !c.inPit && !neutral() && !c.finished) {
      const onStraight = isStraight(i);
      c.om = c.omLap === c.lapsDone; c.boost = false;
      let bonus = 0;
      if (onStraight) {
        if (c.om) bonus += OM_BONUS;                                            // within a second at the line: extra power this lap
        if (ahead && ahead.gapM < 45 && !ahead.inPit) bonus += 0.009 * (1 - ahead.gapM / 45);   // the tow
        // Boost: the battery's full power, to attack (close behind someone) or to defend (someone going for you)
        const attack = ahead && ahead.gapM < 30 && !ahead.inPit, defend = c.defBy && c.defBy.passing === c && R.clock - c.defT < 8;
        if ((attack || defend) && c.batt > 0.15) { bonus += defend ? 0.004 + 0.006 * c.st.def : 0.011; c.batt -= dt * 0.09; c.boost = true; }
      } else c.batt = Math.min(1, c.batt + dt * (V[i] < VTOP * 0.6 ? 0.05 : 0.012));   // charged again under braking and in the bends
      // the start: a good launch (or a bogged-down one) counts all the way to Turn 1, and the whole field pushes on the run there
      if (c.lapsDone === 0 && c.dist < T1_RUN) bonus += (c.launch || 0) * (c.dist < 120 ? 1.25 : 0.8);
      if (c.exitT > 0) { c.exitT -= dt; bonus += 0.065; }                    // a switchback: the better run out of the bend
      if (c.deepT > 0) { c.deepT -= dt; bonus -= 0.035; }                     // in deep on the brakes to make a pass stick: a slow exit
      if (!onStraight && ahead && ahead.gapM < 22 && V[i] < VTOP * 0.8 && !ahead.inPit) bonus -= 0.006;   // dirty air: less grip right behind
      target *= 1 + bonus; accK = 1 + Math.max(-0.2, bonus * 5);         // (more power: it pulls harder out of the bends too)
      if (c.move === 'dive' && c.passing && cornerAt(s)) { target = Math.max(target, VD[i] * k); diving = true; }   // later and harder on the brakes
    }
    c.tgt = target;
    // driving to a spot and stopping on it (the grid slot)
    if (c.stopAt != null && !c.inPit) {
      const to = c.stopAt - c.dist;
      if (to < 250) c.wantLane = c.gridLane ?? 0;
      target = Math.min(target, Math.sqrt(2 * 6 * Math.max(0, to - 0.2)));
      if (to < 0.25) { c.dist = c.stopAt; c.v = 0; c.stopAt = null; c.onGrid = true; c.state = 'grid'; c.lane = c.wantLane; if (R.red) c.redStop = true; return; }
    }
    // the pit lane: slow to the limit, stop at the team's box
    if (c.inPit && pit) {
      const inLim = ((s - pit.lim0 + L) % L) < ((pit.lim1 - pit.lim0 + L) % L);
      if (inLim) target = Math.min(target, PIT_V);
      const box = (pit.box(c.teamIndex, c.mate, c) - (c.toGarage ? 14 : 0) + L) % L, toBox = ((box - s + L) % L);
      // (in from the fast lane to the box; out of it straight ahead for 7 m (relS), clear of the crew, then back to the fast lane)
      const wantOff = c.boxT > 0 || (c.boxT === 0 && toBox < (c.toGarage ? 80 : 45)) || (c.boxT === -1 && c.relS != null && c.dist - c.relS < 7) ? pit.boxSide : 0;
      c.boxOff += Math.max(-3 * dt, Math.min(3 * dt, wantOff - c.boxOff));
      if (c.boxT === 0 && toBox < 60 && toBox < L / 2) target = Math.min(target, Math.max(c.toGarage ? 3 : 0, Math.sqrt(2 * 9 * Math.max(0, toBox - 0.3))));
      if (c.boxT === 0 && c.toGarage && (toBox < 0.8 || toBox > L - 6)) { c.dist += toBox < L / 2 ? toBox : toBox - L; c.boxOff = pit.boxSide; c.gar = { mode: 'in', d: 0, base: c.dist + 14 }; c.v = Math.min(c.v, 4); c.state = 'in'; return; }
      if (c.boxT === 0 && !c.toGarage && toBox < 0.6 && !c.waitCrew) { c.v = 0; c.dist += toBox; c.waitCrew = true; }
      if (c.waitCrew) {
        c.v = 0;
        if (!crewReady(c)) return;
        c.waitCrew = false;
        const slow = rng() < 0.08;
        c.boxT = 2.2 + rng() * 1.0 + (slow ? 3.5 : 0) + (c.damage ? 5 : 0); c.jack = 1;
        const cr = crewOf(c); if (cr) setCrew(cr, 'work');
        if (slow && R.state === 'race') say(`A slow stop for ${c.code}: a sticky wheel nut on the front left!`, 'pit');
      }
      if (c.relT > 0) { c.relT -= dt; c.v = 0; return; }
      if (c.boxT > 0) {
        c.boxT -= dt;
        if (c.boxT <= 0) {
          { const cr = crewOf(c); if (cr && cr.car === c) setCrew(cr, 'back', null); }
          c.jack = 0; c.ext = 0; c.extTried = false; c.stuckT = 0; c.relT = 0.7; c.relS = c.dist;   // (down off the jacks; the crew step clear, then the green light)
          c.boxT = -1; c.stint++; c.stops++; c.tyre = c.plan.tyres[Math.min(c.stint, c.plan.tyres.length - 1)] || 'H';
          if (c.stint >= c.plan.tyres.length) c.tyre = c.wear > 0 ? 'H' : c.tyre;
          c.wear = 0; c.damage = 0; c.lost = null;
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
      const battle = (ahead && ahead.gapM < 12 ? 1.8 : 1) * (c.move === 'dive' && c.passing ? 1.6 + (1 - c.st.calm) * 2 : 1);
      const p = 0.0045 * Math.min(1, 5 / LAPS) * c.aggr * battle * (1 + 5 * c.wear * c.wear) * (neutral() ? 0 : 1);   // (the same few incidents in a long race as in a short one)
      if (R.state === 'race' && !c.inPit && !c.finished && rng() < p) {
        const r = rng() * (1 + c.wear * 0.25);                   // (worn tyres make it worse, but a crash stays the rare end)
        c.lock = { cn, what: c.move === 'dive' && c.passing ? (r < 0.55 ? 'save' : 'wide') : r < 0.5 ? 'save' : r < 0.78 ? 'wide' : r < 0.95 ? 'spin' : 'crash' };
        if (c.lock.what === 'wide' && c.passing) { c.passing = null; c.move = null; c.wantLane = 0; }
        c.smoke = 1.4; c.wear = Math.min(1, c.wear + 0.04); say(`${c.code} locks up into ${turnName(cn)}!`, 'lock');
      }
    }
    let brake = diving ? BRAKE * 1.16 : BRAKE;
    if (c.lock) {
      const cn2 = c.lock.cn;
      if (c.lock.what !== 'save') { brake *= 0.8; target = Math.max(target, c.v * 0.97); }      // it will not slow as it should
      if (i === cn2.apex || (cn2.apex - i + N) % N > N / 2) {           // got to the bend
        const what = c.lock.what;
        c.lock = null; c.wideDir = -cn2.dir || 1;
        if (what === 'save') say(`${c.code} gets it stopped. Just.`);
        else if (what === 'wide') { c.wide = 3.5; c.v *= 0.78; say(`${c.code} runs wide ${atTurn(cn2)} and loses time.`, 'wide'); }
        else if (what === 'spin') { c.spin = 2.6; c.wantLane = c.wideDir * 14; c.wear = Math.min(1, c.wear + 0.08); say(`${c.code} spins ${atTurn(cn2)}!`, 'spin'); }
        else { crash(c, cn2, { flip: rng() < 0.07 }); return; }
      }
    }
    if (c.wide > 0) { c.wide -= dt; c.wantLane = c.wideDir * (c.wide > 1.5 ? 21 : 0); target = Math.min(target, c.v); }
    // off the grid: keep to your side of the track for the first 200 m, then everyone finds the racing line
    if (R.state === 'race' && c.lapsDone === 0 && !c.passing && !c.defBy && c.dist > 200 && c.dist < 260 && c.wantLane === c.gridLane) c.wantLane = 0;
    if (c.restartAt != null && c.dist - c.restartAt > 220) { c.restartAt = null; if (!c.passing && !c.defBy && c.wantLane === c.gridLane) c.wantLane = 0; }
    if (c.defBy && R.clock - c.defT > 7) { c.defBy = null; if (!c.passing) c.wantLane = 0; }
    // a pass under way: done once clear ahead, given up if it goes nowhere.
    // the same pair does not immediately swap back (passCd): a real move, not a ping-pong
    if (c.passCd > 0) c.passCd -= dt;
    if (c.passing) {
      const p = c.passing;
      if (p.out || p.gone || p.dist - c.dist > 60 || (c.passT != null && c.lapsDone === 0 && R.clock - c.passT > 14 && c.move !== 'switch')) { c.passing = null; c.wantLane = 0; c.move = null; c.passT = null; }   // (lap one: a move that has gone nowhere for 14 s is given up, so the pack does not run the whole lap side by side)
      else if (c.dist - p.dist > 8) {
        const move = c.move; c.moveAt0 = c.moveAt;
        c.passing = null; c.wantLane = 0; c.justPassed = p; c.passCd = 7; c.move = null;
        if (p.defBy === c) { p.defBy = null; if (!p.passing) p.wantLane = 0; }
        if (!p.inPit) {
          if (p.dist < c.dist - L / 2) say(`${c.code} passes ${p.code} (a lap down)!`, 'pass');
          else { const inBend = !!(cornerAt(s) || c.moveAt0); passSay(c, p, move, s);
            if ((move === 'dive' || move === 'inside' || move === 'outside') && inBend) c.deepT = 3;
            p.beatenBy = c; p.beatenT = R.clock; p.swGo = R.state === 'race' && inBend && move !== 'switch' && R.clock - p.swT > 25 && rng() < 0.1 + 0.5 * p.st.sw; }
        }
      }
    }
    // a switchback: just passed into a bend, he crosses back under the other car and has the better run out
    if (c.swGo) {
      const b = c.beatenBy, g = b ? b.dist - c.dist : 99;
      if (!b || b.out || b.inPit || c.inPit || R.clock - c.beatenT > 3.5 || R.state !== 'race') c.swGo = false;
      else if (g > 0 && g < 16 && !c.passing) { c.swGo = false; c.swT = R.clock; c.passing = b; c.move = 'switch'; R.stats.swTry = (R.stats.swTry || 0) + 1; c.exitT = 3.5; c.wantLane = (lateralFor(b) > 0 ? -1 : 1) * 6.4; }
    }
    // traffic: wait behind the car ahead, or go round it wherever the track is wide enough
    if (ahead && !(ahead.boxT > 0) && R.state !== 'grid' && R.state !== 'lights') {
      const side = Math.abs(lateralFor(c) - lateralFor(ahead)) < 3.2;
      const straight = V[(i + Math.round(220 / ds)) % N] > VTOP * 0.9 && V[i] > VTOP * 0.8;
      const racing = R.state === 'race';
      // a race: anywhere the circuit is still wide and fairly quick, a car that is even a little faster goes for it
      const wide = squeeze(c.dist) > 0.45 && V[i] > VTOP * 0.6 && V[(i + Math.round(80 / ds)) % N] > VTOP * 0.52;
      // (quicker now, or a better car or better tyres: kNow is pace x tyre grip, worked out every step)
      const quicker = target > ahead.v + (ahead.gapM < 30 ? 0.05 : 0.35) || (ahead.gapM < 40 && (c.kNow ?? c.pace) > (ahead.kNow ?? ahead.pace) + 0.0009);
      const rivalOk = !(c.justPassed === ahead && c.passCd > 0);
      // a switchback: just passed into a bend, he crosses back under the other car and has the better run out
      // a late-braker has a go into a tight bend even without much more speed (the Verstappen lunge)
      const cnT = racing && ahead.gapM < 28 ? nextCorner(s, 160) : null, lunge = cnT && squeeze(sOf(cnT.apex)) < 0.45 && rng() < c.st.late * c.st.att * 0.9 * dt * 4;
      const startRun = racing && c.lapsDone === 0 && c.dist < T1_RUN && ahead.gapM < 40 && target > ahead.v - 1.2;   // (lap one: sneak a move up the hill)
      const canGo = racing ? (wide && (quicker || lunge || startRun || (c.st.att > 0.85 && ahead.gapM < 25 && target > ahead.v - 0.6)) && rivalOk && ahead.gapM < 75) : (straight && ahead.gapM < 45 && target > ahead.v + 1.5);
      if ((racing || R.state === 'quali' || R.state === 'practice') && !c.inPit && !ahead.gar && c.passing !== ahead && canGo && !neutral() && !ahead.out) {
        c.passing = ahead; c.passT = R.clock; c.wantLane = ahead.lane > 0 ? -6.4 : 6.4; c.cut = false; c.moveAt = null;
        c.move = racing ? (straight ? (c.om ? 'om' : 'tow') : 'side') : null;
      }
      // into the next bend with a pass on: the inside (a late dive if it is tight) or round the outside; the car ahead may cover
      if (racing && c.passing === ahead && c.move !== 'switch') {
        const cnA = cornerAt(s) || nextCorner(s, 200);
        if (cnA && c.moveAt !== cnA && c.dist < ahead.dist - 2) {
          c.moveAt = cnA;
          const tightA = squeeze(sOf(cnA.apex)) < 0.45;
          if (tightA && rng() < (c.lapsDone === 0 && c.dist < T1_RUN ? 0.55 : 0.2) + 0.75 * c.st.late) { c.move = 'dive'; c.wantLane = cnA.inside * 6.4; }
          else if (!tightA && rng() < c.st.out * 0.75) { c.move = 'outside'; c.wantLane = -cnA.inside * 6.4; }
          else if (c.move !== 'om' && c.move !== 'tow') { c.move = 'inside'; c.wantLane = cnA.inside * 6.4; }
          // the car ahead covers the inside (once): the attacker must find another way
          if (!ahead.passing && !ahead.inPit && ahead.defBy !== c && rng() < 0.15 + 0.55 * ahead.st.def && Math.sign(c.wantLane) === cnA.inside) {
            ahead.defBy = c; ahead.defT = R.clock; ahead.wantLane = cnA.inside * 4.2;
            if (ahead.pos <= 10 && rng() < 0.5) say(`${ahead.code} moves over to cover the inside from ${c.code}${ahead.st.dsig ? ` (${ahead.st.dsig})` : ''}.`, 'defend');
          }
        }
        // the door is shut (right behind again): feint one way, go the other
        if (side && ahead.gapM < 22 && !c.cut && R.clock - (ahead.defT || 0) < 6) { c.cut = true; c.move = 'cutback'; c.wantLane = -Math.sign(c.wantLane || 1) * 6.4; }
      }
      // still directly behind: brake for the car ahead even in the middle of a pass, so the move is alongside, not into the gearbox
      // (it brakes for the speed the car ahead is slowing to, not the speed it is doing now: no pile-ups into Turn 1)
      if (side && ahead.gapM > 0) { const va = Math.min(ahead.v, ahead.tgt || ahead.v), roomG = ahead.gapM - 8 - c.v * (dt + 0.06); target = Math.min(target, roomG > 0 ? Math.sqrt(va * va + 2 * BRAKE * 0.85 * roomG) : va * Math.max(0.85, 1 + roomG / 12)); }   // (too close: drop back a little, never stop dead behind a moving car; a gentle lift, so a queue does not slow car by car to a crawl)
      // (a touch only when the cars really overlap: an F1 car is 2 m wide)
      if (Math.abs(lateralFor(c) - lateralFor(ahead)) < 2.1 && ahead.gapM > 0 && ahead.gapM < 4.2 && R.state === 'race' && c.v - ahead.v > 4 && c.passing !== ahead && !c.inPit && !ahead.inPit && !ahead.sc) contact(c, ahead);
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
          // (lap one into Turn 1: a car right alongside, on the inside, keeps its foot in: TX Speedway's first corner is wide)
          if (c.lapsDone === 0 && c.dist < T1_RUN && g < 6 && c.passing === a && (c.move === 'dive' || c.move === 'inside')) continue;
          if (g > 0.05 && g < 11 && Math.abs(lateralFor(a) - lc) >= 3.2) { target = Math.min(target, Math.max(V[i] * k * (c.lapsDone === 0 ? 0.9 : 0.8), a.v - 3 - (11 - g) * 0.4));   // (tuck in behind: lift, never stop)
            if (c.passing === a) { c.passing = null; c.wantLane = 0; } }
        }
      }
    }
    // drive: speed toward the target
    if (R.state === 'grid' || R.state === 'lights') target = 0;
    const acc = (ACC * Math.max(0.15, 1 - c.v / VTOP) + 1.5) * accK;
    if (c.v < target) c.v = Math.min(target, c.v + acc * dt); else c.v = Math.max(target, c.v - brake * dt);
    c.v = Math.max(0, c.v);
    const before = c.lane;
    if (Math.abs(c.wantLane - c.lane) > 0.05 && !c.out) {
      const dir = Math.sign(c.wantLane - c.lane), next = lateralFor(c) + dir * 3.2, sc = ((c.dist % L) + L) % L;
      let clear = true;
      for (const a of cars) {
        if (a === c || a.out || a.gone || a.inPit !== c.inPit) continue;
        const g = ((((a.dist % L) + L) % L) - sc + L * 1.5) % L - L / 2;           // + ahead, - behind
        // (room to stop behind it, too: never pull out in front of, or right behind, a much slower car)
        const room = 9 + Math.max(0, c.v - a.v) ** 2 / (2 * BRAKE * 0.8) + c.v * 0.15;
        if (g > -9 && g < room && Math.abs(lateralFor(a) - next) < 3.4) { clear = false; break; }
      }
      if (clear || c.spin > 0) c.lane += Math.max(-LANE_V * dt, Math.min(LANE_V * dt, c.wantLane - c.lane));
    }
    c.steer = c.v > 1 ? Math.atan2(c.lane - before, c.v * dt) : 0;
    c.dist += c.v * dt;
    c.wheel += c.v * dt / 0.33;
    if (R.state === 'race' && !c.inPit) {
      // tyres wear faster on a hot track (softs most: TYRES heat), for drivers hard on their tyres, and in dirty air through the bends
      const wk = (R.hot ?? 1) ** (T.heat ?? 1) * (1.1 - 0.2 * ((c.st && c.st.tyre) ?? 0.5)) * (c.gapAhead != null && c.gapAhead < 1.0 && V[i] < VTOP * 0.8 ? 1.3 : 1);
      c.wear = Math.min(1, c.wear + T.wear * WEAR_K / L * c.v * dt * (c.lock ? 3 : 1) * wk);
    }
    if (c.smoke > 0) c.smoke -= dt;
  }
  // what the commentators say about a pass, by how it was done (and for which place)
  R.stats = { passes: 0, moves: {}, lead: 0, boxbox: 0, doubleStack: 0, undercut: 0, stayOut: 0 };
  function passSay(c, p, move, s) {
    const cn = c.moveAt0 || cornerAt(s), where = cn ? 'at ' + turnName(cn) : c.lastCorner ? 'out of ' + turnName(c.lastCorner) : 'on the straight';
    const m = move || 'side', pos = p.pos, sig = c.st.sig;
    R.stats.passes++; R.stats.moves[m] = (R.stats.moves[m] || 0) + 1; if (pos === 1) R.stats.lead++;
    const t = {
      dive: `${c.code} dives down the inside of ${p.code} ${where}! Late on the brakes`,
      outside: `${c.code} goes round the outside of ${p.code} ${where}!`,
      om: `${c.code} opens up Overtake Mode and flies past ${p.code} on the straight!`,
      tow: `${c.code} takes the tow and slips past ${p.code}!`,
      cutback: `${c.code} sells ${p.code} a dummy and goes the other way ${where}!`,
      switch: `${c.code} switches back under ${p.code} and takes the place right back!`,
      inside: `${c.code} squeezes up the inside of ${p.code} ${where}!`,
      side: `${c.code} passes ${p.code} ${where}!`,
    }[m] || `${c.code} passes ${p.code}!`;
    const tail = pos === 1 ? ' Into the lead!' : pos <= 10 ? ` Up to P${pos}.` : '';
    c.moveAt0 = null;
    const flavour = sig && (m === 'dive' || rng() < 0.3) ? (m === 'dive' ? `: ${sig}!` : ` (${sig})`) : m === 'dive' ? '!' : '';
    say(m === 'dive' ? t + flavour + tail : t.replace(/!$/, flavour ? flavour + '!' : '!') + tail, 'pass');
  }
  // the pit wall on the radio
  function radio(c, line, kind = 'boxbox') { say(`📻 ${c.team} to ${c.name.split(' ')[0]}: "${line}"`, kind); }
  // the pit crew of each team: sitting in the garage ('seat'), up on their feet after the call ('ready'), running out to
  // the box ('run', RUN_T seconds), waiting ('wait'), changing the tyres ('work'), walking back in ('back'). One crew
  // serves both cars: two calls at once is a double stack (the second car waits behind the first).
  const RUN_T = 4.5, BACK_T = 8, CALL = Math.min(1500, L * 0.2);
  const crewOf = (c) => (R.crews ? R.crews[c.teamIndex] : null);
  function setCrew(cr, phase, car) { cr.phase = phase; cr.t = R.clock; if (car !== undefined) { cr.car = car; cr.bay = car ? car.mate : cr.bay; } }
  function nextTyreOf(c) { return c.plan.tyres[Math.min(c.stint + 1, c.plan.tyres.length - 1)] || 'H'; }
  function callBox(c, line) {
    c.boxCall = true; c.nextTyre = nextTyreOf(c); R.stats.boxbox++;
    radio(c, line);
    const cr = crewOf(c); if (!cr) return;
    if (cr.car && cr.car !== c && !cr.car.out && !cr.car.gone) { cr.next = c; R.stats.doubleStack++; say(`Double stack for ${c.team}: ${c.code} will have to wait behind ${cr.car.code}.`, 'pit'); }
    else setCrew(cr, 'ready', c);
  }
  const crewReady = (c) => { const cr = crewOf(c); return !cr || (cr.car === c && (cr.phase === 'wait' || (cr.phase === 'run' && R.clock - cr.t >= RUN_T))); };
  function stepCrews() {
    if (!R.crews) return;
    for (const cr of R.crews) {
      const c = cr.car;
      if (c && (c.out || c.gone || c.finished || c.gar) && cr.phase !== 'work') { setCrew(cr, 'back', null); cr.next = null; continue; }
      if (cr.phase === 'ready' && c && c.inPit && !c.toGarage) setCrew(cr, 'run');
      else if (cr.phase === 'run' && R.clock - cr.t >= RUN_T) setCrew(cr, 'wait');
      else if (cr.phase === 'back' && R.clock - cr.t >= (cr.next ? 0.6 : BACK_T)) { if (cr.next) { const n = cr.next; cr.next = null; setCrew(cr, n.inPit ? 'run' : 'ready', n); } else setCrew(cr, 'seat', null); }
    }
  }
  function contact(c, a) {
    if (c.contactT > R.clock) return;
    c.contactT = a.contactT = R.clock + 4;
    c.damage = 1; c.v = Math.min(c.v, a.v * 0.9);
    say(`Contact! ${c.code} taps the back of ${a.code} and breaks the front wing.`, 'contact');
    breakCar(c, 'contact');
    if (rng() < 0.3) { a.spin = 2.4; a.wideDir = rng() < 0.5 ? 1 : -1; a.wantLane = a.wideDir * 12; say(`${a.code} is spun round.`, 'spin'); }
    if (rng() < 0.07) crash(c, cornerAt(((c.dist % L) + L) % L), { flip: rng() < 0.05 });
  }
  function crash(c, cn, o = {}) {
    c.out = true; c.outT = R.clock; c.lock = null; c.spin = 0; c.wantLane = c.wideDir * (26 + rng() * 5); c.crashYaw = (rng() - 0.5) * 1.6; c.smoke = 3;
    if (!SC_ON || R.state !== 'race') {                            // (the support races: the virtual safety car, as before)
      say(`${c.code} crashes ${atTurn(cn)}! Out of the race, but the driver is fine and waves to the crowd.`, 'crash');
      breakCar(c, 'crash');
      if (R.state === 'race') { R.vsc = 45; R.flag = 'vsc'; say('Virtual safety car: everyone slow down.', 'vsc'); }
      return;
    }
    c.flip = !!o.flip; if (c.flip) c.wantLane = c.wideDir * (14 + rng() * 6);   // (upside down, it slides to a stop nearer the track)
    say(c.flip ? `${c.code} crashes ${atTurn(cn)} and the car flips upside down! The halo did its job: the driver climbs out and waves to the crowd. 👋`
      : `${c.code} crashes ${atTurn(cn)}! Out of the race, but the driver is fine and waves to the crowd.`, 'crash');
    if (o.chain) { breakCar(c, 'crash'); return; }
    // a pile-up: the cars right behind may be caught up in it (more often in the lap-one pack)
    const caught = [c], sc0 = c.dist, lc = lateralFor(c);
    const behind = cars.filter((a) => a !== c && !a.out && !a.gone && !a.gar && !a.inPit && !a.finished && sc0 - a.dist > 0 && sc0 - a.dist < 45 && Math.abs(lateralFor(a) - lc) < 5).sort((a, b) => b.dist - a.dist);
    for (const a of behind) {
      if (caught.length >= 4 || neutral()) break;
      if (rng() < (R.lap <= 1 ? 0.32 : 0.2) * (1 - (sc0 - a.dist) / 60)) { a.wideDir = rng() < 0.5 ? 1 : -1; crash(a, cn, { chain: true, flip: rng() < 0.06 }); caught.push(a); }
    }
    for (const a of o.with || []) if (!a.out && caught.length < 6) { a.wideDir = rng() < 0.5 ? 1 : -1; crash(a, cn, { chain: true }); caught.push(a); }   // (tests: a pile-up on demand)
    if (caught.length > 1) say(`${caught.slice(1).map((a) => a.code).join(' and ')} ${caught.length > 2 ? 'are' : 'is'} caught up in it! Everyone is OK.`, 'crash');
    const flip = caught.some((a) => a.flip), n = caught.length;
    const crane = o.crane ?? (flip || n >= 2 || rng() < 0.45);
    const w = { id: ++wreckNo, cars: caught, s: ((sc0 % L) + L) % L, t0: R.clock, need: crane ? 140 + rng() * 70 + n * 20 : 40 + rng() * 20, crane, flip, cleared: false, hold: false, turn: cn ? cn.n : 0 };
    R.wrecks.push(w);
    for (const a of caught) { a.wreck = w; breakCar(a, 'crash'); }
    if (flip || n >= 3) redFlag(n >= 3 ? `${n} cars are involved ${atTurn(cn)}.` : `A car is upside down ${atTurn(cn)}.`);
    else if (crane) deploySC(2 + Math.floor(rng() * 3));
    else if (!neutral()) { R.vsc = 45; R.flag = 'vsc'; say('Virtual safety car: everyone slow down while the marshals push the car away.', 'vsc'); }
    if (crane) say('🏗 The crane truck is on its way to lift the car away.', 'crane');
  }
  // bits that come off: a broken front wing in a tap, wings, a wheel and carbon bits in a crash (left on the track for the marshals)
  function breakCar(c, how) {
    const lost = c.lost || (c.lost = { fw: false, rw: false, wheel: -1 });
    const s = ((c.dist % L) + L) % L, lat = lateralFor(c);
    if (how === 'contact') { lost.fw = true; debris(c, s - 2, lat, 'fw'); debris(c, s, lat, 'bits', 6); return; }
    if (!lost.fw && rng() < 0.7) { lost.fw = true; debris(c, s - 4, lat, 'fw'); }
    if (rng() < 0.5) { lost.rw = true; debris(c, s + 6, lat * 0.6, 'rw'); }
    if (rng() < 0.45) { lost.wheel = Math.floor(rng() * 4); debris(c, s + 18 + rng() * 15, lat + (rng() - 0.5) * 12, 'wheel'); }
    debris(c, s, lat, 'bits', 14);
  }
  function debris(c, s, lat, kind, n = 1) {
    R.debris.push({ s: ((s % L) + L) % L, lat: lat + (rng() - 0.5) * 4, kind, n, col: c.colors ? c.colors[0] : 0x222222, acc: c.colors ? c.colors[1] : 0x888888, seed: Math.floor(rng() * 1e6), t: R.clock, w: c.wreck || null, car: c, yaw: rng() * Math.PI * 2 });
    if (R.debris.length > 60) R.debris.shift();
  }
  // ---- the Safety Car ----
  function deploySC(laps) {
    if (!scCar || R.red) return;
    R.stats.sc = (R.stats.sc || 0) + 1; R.vsc = 0;
    if (scCar.state === 'out' || scCar.state === 'wait') { scCar.lapsLeft = Math.max(scCar.lapsLeft, 2); scCar.lights = true; scCar.green = false; R.flag = 'sc'; say('The Safety Car stays out: another incident.', 'sc'); return; }
    scCar.laps = scCar.lapsLeft = laps; scCar.lights = true; scCar.green = false; R.flag = 'sc';
    if (scCar.state === 'in') { scCar.state = 'out'; scCar.dist0 = scCar.dist - 40; scCar.lapN = Math.floor(scCar.dist / L) + (((scCar.dist % L) + L) % L > SC_BAY ? 0 : -1); }
    else scCar.state = 'wait';
    say(`🚨 SAFETY CAR! It leads the field for ${laps} laps while the marshals clear the track. No overtaking!`, 'sc');
  }
  function stepSC(dt, lead) {
    const c = scCar; if (!c) return;
    const s = ((c.dist % L) + L) % L, i = idx(s);
    if (c.state === 'bay') { c.v = 0; c.lights = false; c.inPit = true; c.boxOff = SC_OFF; c.dist = SC_BAY; return; }
    if (c.state === 'wait') {                                      // lights on in the bay, waiting for the leader to come by
      c.v = 0;
      if (!lead || R.red) { if (R.red) c.state = 'bay'; return; }
      const short = ((SC_BAY - (((lead.dist % L) + L) % L)) + L) % L;   // how far the leader is short of the bay
      if (lead.inPit || short > 750 || short < 260) return;
      c.state = 'out'; c.dist = lead.dist + short; c.dist0 = c.dist; c.lapN = Math.floor(c.dist / L);
      say('The Safety Car pulls out of its bay at the end of the pit lane.', 'sc');
      return;
    }
    let target, brake = 12;
    if (c.state === 'out') {
      c.boxOff = Math.max(0, SC_OFF * (1 - (c.dist - c.dist0) / 30));
      if (c.inPit && ((s - pit.out1 + L) % L) < 60 && ((s - pit.out1 + L) % L) >= 0 && c.dist - c.dist0 > 50) c.inPit = false;
      target = c.inPit ? 46 : V[i] * 0.62;
      const lap = Math.floor(c.dist / L);
      if (!c.inPit && lap > c.lapN) {                              // over the line
        c.lapN = lap; c.lapsLeft--;
        if (c.lapsLeft <= 1) {
          if (R.wrecks.some((w) => !w.cleared) && !R.red) { c.lapsLeft = 2; say('The Safety Car stays out another lap while the marshals finish.', 'sc'); }
          else if (c.lights) { c.lights = false; say('Safety Car in this lap! Get ready for the restart.', 'sc'); }
        }
      }
      const toIn = (pit.in0 - s + L) % L;
      if (c.lapsLeft <= 1 && !c.lights && !c.inPit && toIn < c.v * 0.12 + 1) { c.state = 'in'; c.inPit = true; c.boxOff = 0; if (!R.red) c.green = true; }
    }
    if (c.state === 'in') {                                        // down the pit lane and back into the bay
      const toBay = (SC_BAY - s + L) % L;
      target = Math.min(PIT_V * 1.3, Math.sqrt(2 * 6 * Math.max(0, toBay - 0.3)));
      if (toBay < 45) c.boxOff = Math.min(SC_OFF, c.boxOff + dt * 3);
      if (toBay < 0.6 || toBay > L - 5) { c.state = 'bay'; c.v = 0; c.dist = SC_BAY; c.lights = false; return; }
    }
    c.tgt = target;
    if (c.v < target) c.v = Math.min(target, c.v + 7 * dt); else c.v = Math.max(target, c.v - brake * dt);
    c.dist += c.v * dt;
  }
  // ---- the red flag: everyone slowly round to the grid, stop, clear the track, a standing restart on the same lap ----
  function redFlag(why) {
    if (R.red || R.state !== 'race') return;
    R.red = { phase: 'in', t0: R.clock, B: null, next: 0, stopT: null }; R.flag = 'red'; R.vsc = 0; R.stats.red = (R.stats.red || 0) + 1;
    if (scCar) { if (scCar.state === 'wait') scCar.state = 'bay'; else if (scCar.state === 'out') { scCar.lapsLeft = 1; scCar.lights = false; } scCar.green = false; }
    say(`🔴 RED FLAG! ${why} The race is stopped: every car drives slowly back to the grid.`, 'red');
  }
  function stepRed(dt, ord) {
    const r = R.red; if (!r || R.state !== 'race') return;
    const run = ord.filter((c) => !c.out && !c.finished && !c.gone);
    if (r.phase === 'in') {
      if (r.B == null && run[0]) r.B = Math.ceil((run[0].dist + 80) / L) * L;
      for (const c of run) {
        if (c.redStop || c.inPit || c.stopAt != null || c.gar) continue;
        const k = r.next++, off = 14 + k * 8.5;
        c.stopAt = r.B - off - L * Math.floor((r.B - off - c.dist - 10) / L); c.gridLane = k % 2 ? 3 : -3; c.passing = null; c.move = null; c.boxCall = false;
      }
      if (run.every((c) => c.redStop) || R.clock - r.t0 > 900) {
        for (const c of run) if (!c.redStop) { c.redStop = true; c.v = 0; }   // (a straggler: parked where it is)
        r.phase = 'wait'; r.stopT = R.clock; say('All the cars are stopped on the grid. The teams fit fresh tyres and fix the damage while the crane clears the track.', 'red');
        for (const c of run) { c.wear = 0; c.damage = 0; c.lost = null; }
      }
    } else if (r.phase === 'wait') {
      if (R.wrecks.every((w) => w.cleared) && R.clock - r.stopT > 45) {
        r.phase = 'grid'; R.restart = true; R.state = 'grid'; R.timer = 20; R.lights = 0;
        say('The track is clear! The restart is in a moment: a standing start from the grid.', 'red');
      }
    }
  }

  // (tests and the bug bot: a crash now, as the race would make it; o = { flip, with: [other cars caught up in it] })
  R.crashNow = (c, o = {}) => { if (R.state === 'race' && !c.out) crash(c, cornerAt(((c.dist % L) + L) % L), o); };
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
    stepCrews();
    if (R.vsc > 0) { R.vsc -= dt; if (R.vsc <= 0) { if (R.flag === 'vsc') { R.flag = 'green'; say('Green flag: racing again.', 'green'); } if (!SC_ON) for (const c of cars) if (c.out) c.gone = true; } }
    // the marshals and the crane: a wreck is gone once its time is up (and the crane, if one is drawn, has finished)
    for (const w of R.wrecks) if (!w.cleared && R.clock - w.t0 >= w.need && !w.hold) {
      w.cleared = true; for (const a of w.cars) a.gone = true;
      if (R.state === 'race' || R.state === 'finish') say(w.crane ? '🏗 The crane has lifted the car away. The track is clear.' : 'The marshals have pushed the car away. The track is clear.', 'clear');
    }
    if (R.debris.length) R.debris = R.debris.filter((d) => (d.w ? !d.w.cleared : R.clock - d.t < 50));   // (the marshals sweep up small bits)
    stepSC(dt, cars.filter((c) => !c.out && !c.gone && !c.gar && !c.finished).sort((a, b) => b.dist - a.dist)[0] || null);
    // who is ahead of whom (by distance round), for traffic
    // (by place on the track, not by distance raced, so a car a lap down is in the way too)
    const live = cars.filter((c) => !c.gone && !c.gar).sort((a, b) => b.dist - a.dist);
    for (const c of cars) if (c.gar && !c.gone) stepGarage(c, dt);
    const moving = cars.filter((c) => !c.gone && !(c.gar && c.gar.mode === 'parked'));   // what is in the way (a car turning in or out of a garage is too)
    if (scCar && (scCar.state === 'out' || scCar.state === 'in')) moving.push(scCar);   // (the Safety Car: nobody passes it)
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
      stepRed(dt, ord);
      if (lead) { const cp = Math.floor(lead.dist / 100); if (!leaderTimes.has(cp)) leaderTimes.set(cp, R.clock); }
      for (const c of cars) {
        const lapsDone = Math.max(0, Math.floor(c.dist / L));
        if (lapsDone > c.lapsDone) {
          c.lapsDone = lapsDone;
          if (c === lead) R.lap = R.until != null ? lapsDone + 1 : Math.min(LAPS, lapsDone + 1);
          if (c === lead && R.flag === 'sc' && scCar && scCar.green) { scCar.green = false; R.flag = 'green'; say('Green flag! The Safety Car is in and the race is back on!', 'green'); }
          // Overtake Mode: within a second of the car ahead at the line (from lap 3, not under the safety car) -> extra power all lap
          if (R.state === 'race' && lapsDone >= 2 && !neutral() && !c.inPit && c.gapAhead != null && c.gapAhead < 1.0 && !opts.entry) {
            c.omLap = lapsDone;
            if (c.pos <= 8 && rng() < 0.35) say(`${c.code} is within a second of ${c.aheadCar ? c.aheadCar.code : 'the car ahead'}: Overtake Mode is on!`, 'om');
          }
          // a timed race: the leader is flagged at the last crossing before the time is up (its next one would be after it)
          let timeUp = false;
          if (c === lead && R.until != null) { const lapT = R.clock - (R.leadCross ?? R.clock0); R.leadCross = R.clock; timeUp = R.clock - R.clock0 + lapT * 1.03 >= R.until; }
          if (!c.finished && (lapsDone >= LAPS || R.state === 'finish' || timeUp) && !c.out) {
            c.finished = true; c.finishT = R.clock;
            if (R.state === 'race') { R.state = 'finish'; R.flag = 'chequered'; R.winner = c; say(`${c.name} wins the race for ${c.team}!`, 'win'); }
          }
        }
        // the pit plan: come in at the end of the planned lap (or sooner: worn out, damaged, or a cheap stop under the safety car)
        if (pit && !c.out && !c.finished && R.state === 'race' && !c.inPit && !R.red) {
          const s = ((c.dist % L) + L) % L, toIn = (pit.in0 - s + L) % L, nearIn = toIn < c.v * 0.12 + 1;
          const p0 = c.plan.stops[c.stint], planned = p0 != null ? p0 + c.ext : null, dueLap = planned != null && c.lapsDone + 1 >= planned;
          const lastLap = R.until != null ? R.clock - R.clock0 > R.until - 200 : c.lapsDone >= LAPS - 1;   // (no stop on the last lap)
          const vscStop = (R.vsc > 0 || R.flag === 'sc') && planned != null && c.lapsDone + 3 >= planned;
          // the radio call, about twenty seconds before the pit entry: the crew get up and get ready
          const key = Math.floor((c.dist + toIn) / L);
          if (!c.boxCall && toIn < CALL && c.callKey !== key && !lastLap) {
            c.callKey = key;
            const early = c.wear > 0.8 || c.damage > 0 || vscStop;
            // the undercut: stuck behind someone for a while and nearly due anyway, stop first and pass him in the pits
            const under = !dueLap && !early && planned != null && planned - (c.lapsDone + 1) <= 2 && c.stuckOn && c.stuckT > 45 && !c.stuckOn.inPit && LAPS - c.lapsDone > 4 && !opts.stintLaps;
            // a driver who is kind to his tyres stays out longer if they are still good and nobody is in the way
            const stay = dueLap && !early && !c.extTried && !opts.stintLaps && c.wear < 0.5 && c.st.tyre > 0.75 && !c.stuckOn && planned < LAPS - 3 && rng() < 0.6;
            if (stay) { c.extTried = true; c.ext += rng() < 0.4 ? 2 : 1; R.stats.stayOut++; radio(c, 'Stay out, stay out. The tyres are still good.', 'stayout'); }
            else if (dueLap || early || under) {
              if (under) R.stats.undercut++;
              callBox(c, under ? `Box, box. We're going for the undercut on ${c.stuckOn.code}.` : c.damage ? 'Box, box. New front wing.' : vscStop ? 'Box, box! A cheap stop under the safety car.' : 'Box, box.');
            }
          }
          // a late call: the wing broke or the safety car came out after the call (a quick "box now!")
          if (!c.boxCall && nearIn && !lastLap && (c.damage > 0 || c.wear > 0.86 || vscStop)) callBox(c, R.vsc > 0 || R.flag === 'sc' ? 'Box now, box now! Safety car!' : 'Box now, box now!');
          if (nearIn && c.boxCall) {
            c.inPit = true; c.boxT = 0; c.lane = 0; c.wantLane = 0; c.passing = null; c.move = null; c.boxCall = false;
            say(R.vsc > 0 || R.flag === 'sc' ? `${c.code} dives into the pits under the safety car.` : `${c.code} comes into the pits.`, 'pit');
          }
        }
      }
      // battles: two cars on the same lap less than a second apart. Long ones are news; the closest fight near the front
      // is R.battle (the big screen and the race TV show it); staying stuck behind one car is what the undercut is for
      { const run = ord.filter((c) => !c.inPit && !c.finished); let best = null;
        for (const c of cars) { c.gapAhead = null; c.aheadCar = null; }
        for (let k = 1; k < run.length; k++) {
          const a = run[k - 1], b = run[k], tg = (a.dist - b.dist) / Math.max(20, b.v);
          b.gapAhead = tg; b.aheadCar = a;
          if (tg < 1.1) { if (b.stuckOn === a) b.stuckT += dt; else { b.stuckOn = a; b.stuckT = 0; } } else { b.stuckOn = null; b.stuckT = 0; }
          if (tg < 0.8) {
            if (b.battleOn === a) b.battleT += dt; else { b.battleOn = a; b.battleT = 0; }
            if (b.battleT > 25 && R.clock - b.battleSaid > 150 && a.pos <= 12 && R.state === 'race' && !neutral() && R.clock - R.clock0 > 90 && R.clock - (R.battleSaid || -99) > 20) { R.battleSaid = R.clock; b.battleSaid = R.clock; say(a.pos === 1 ? `Battle for the lead! ${b.code} is right on the gearbox of ${a.code}.` : `Battle for P${a.pos}: ${b.code} is all over the back of ${a.code}!`, 'battle'); }
            const score = a.pos - Math.min(4, b.battleT / 10) - (b.passing === a ? 3 : 0);
            if (!best || score < best.score) best = { a, b, pos: a.pos, gap: tg, score };
          } else { b.battleOn = null; b.battleT = 0; }
        }
        R.battle = best ? { a: best.a, b: best.b, pos: best.pos, gap: best.gap } : null;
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
  // where the box is for a team's car (mate 0 or 1): the spot it stops on for a tyre change, in the world, and which way
  // the car faces there; side: the unit vector across the pit lane towards the garages
  R.boxPose = (t, m) => {
    if (!pit) return null;
    const s = ((pit.box(t, m, cars.find((c) => c.teamIndex === t && (c.mate0 ?? cars.indexOf(c) % 2) === m) || null) % L) + L) % L, f = s / ds, i = Math.floor(f) % N, j = (i + 1) % N, u = f - Math.floor(f);
    const x = X[i] + (X[j] - X[i]) * u, z = Z[i] + (Z[j] - Z[i]) * u, tx = TX[i] + (TX[j] - TX[i]) * u, tz = TZ[i] + (TZ[j] - TZ[i]) * u, lat = pit.lane + pit.boxSide;
    return { x: x + tz * lat, y: Y[i] + (Y[j] - Y[i]) * u, z: z - tx * lat, yaw: Math.atan2(tx, tz), fx: tx, fz: tz, sx: tz * PSIDE, sz: -tx * PSIDE };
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
