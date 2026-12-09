// dev/test-cotaweekend.mjs — a whole three-day COTA race weekend on the game clock, in node (no browser):
// Friday practice 1 and 2, Saturday practice 3 and qualifying, Sunday the 15-lap Grand Prix; when each starts and ends
// in game time, that every car is back in its garage between sessions, the drivers' hotel timetable, catching up
// after the clock jumps (a reload at 1 PM on Sunday finds the race under way), and how often Charles Leclerc
// qualifies in the top ten (the owner asked for "most of the time").
//   node dev/test-cotaweekend.mjs        (about half a minute)
import * as THREE from '../lib/three.module.js';
import { PTS } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';
import { createWeekend, driversAt, fmtHour, hourOf } from '../src/cotaweekend.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53,
  box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
const CYCLE = 7680, LAPS = 15;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const mk = (seed = 2026) => createRace(track, { laps: LAPS, pit: PIT, seed, gridWait: 25, cooldown: 80, scheduled: true });
const memStore = (v) => ({ v, get() { return this.v; }, set(n) { this.v = n; } });

// ---- 1. three game days from Friday 6 AM, the clock running at its own speed ----
{
  const race = mk(), store = memStore(0), W = createWeekend(race, { cycle: CYCLE, store });
  let outs = 0, clock = 0, last = '', nan = 0, lightsAt = null, finishAt = null, maxLap = 0, raceLaps = null;
  const log = [], sessionsRun = new Set();
  let parkedIdle = true;
  const dt = 0.1;
  for (let k = 0; k < (3 * CYCLE) / dt - 1; k++) {
    clock += dt; const t = (clock / CYCLE) % 1;
    W.update(t, dt);
    const tag = `${W.dayName} ${race.state}`;
    if (race.state !== last) {
      log.push(`${W.dayName.padEnd(8)} ${fmtHour(W.hour).padStart(8)}  ${last || '-'} -> ${race.state}${race.session && race.session !== 'none' ? ' (' + race.session + ')' : ''}`);
      if (race.state === 'race') lightsAt = W.hour;
      if (race.state === 'finish') finishAt = W.hour;
      if (race.state === 'idle' && last && last !== 'idle') {
        const allIn = race.cars.every((c) => c.gar && c.gar.mode === 'parked');
        if (!allIn) parkedIdle = false;
      }
      last = race.state;
    }
    if (W.session !== 'none') sessionsRun.add(W.dayName + ':' + W.session);
    if (race.state === 'race') maxLap = Math.max(maxLap, race.lap);
    if (race.state === 'done' && raceLaps == null) outs = race.cars.filter((c) => c.out || c.gone).length;
    if (race.state === 'done' && raceLaps == null) raceLaps = Math.max(...race.cars.filter((c) => !c.out).map((c) => c.lapsDone));
    if (k % 50 === 0) for (const c of race.cars) if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) nan++;
  }
  console.log(log.join('\n'));
  console.log('practice results:', Object.entries(race.results).map(([k, v]) => k + ': ' + (v && v[0] ? (v[0].code + (v[0].time ? ' ' + race.fmt(v[0].time) : '')) : '-')).join(' | '));
  ok(nan === 0, 'no NaN positions');
  ok(['Friday:fp1', 'Friday:fp2', 'Saturday:fp3', 'Saturday:quali', 'Sunday:race'].every((s) => sessionsRun.has(s)), 'all five sessions ran on their days: ' + [...sessionsRun].join(', '));
  ok(['Practice 1', 'Practice 2', 'Practice 3'].every((n) => race.results[n] && race.results[n].length >= 10), 'each practice gave lap times for at least ten cars');
  ok(race.results.quali && race.results.quali.length >= 10, 'qualifying set a grid');
  ok(lightsAt != null && lightsAt > 8.6 && lightsAt < 9.6, 'lights out on Sunday about 9 AM (' + (lightsAt && fmtHour(lightsAt)) + ')');
  ok(finishAt != null && finishAt > 15 && finishAt < 18.8, 'chequered flag in the afternoon (' + (finishAt && fmtHour(finishAt)) + ')');
  ok(maxLap === LAPS && raceLaps >= LAPS, `the race ran ${LAPS} laps (leader lap ${maxLap}, laps done ${raceLaps})`);
  ok(outs <= 6, `${outs} cars out of the race (crashes), not half the field`);
  ok(race.results.race && race.results.race.length === 3, 'a podium: ' + (race.results.race || []).map((p) => p.code).join(', '));
  ok(parkedIdle, 'every car back in its garage after each session');
  ok(race.state === 'idle', 'nothing running on Sunday night');
}

// ---- 2. the drivers' timetable ----
ok(driversAt(1, 7) === 'hotel' && driversAt(1, 7.7) === 'toCircuit' && driversAt(1, 12) === 'circuit' && driversAt(1, 18.2) === 'toHotel' && driversAt(1, 20) === 'hotel', 'drivers: hotel, to the circuit, circuit, back, hotel (Friday)');
ok(driversAt(3, 7.2) === 'toCircuit' && driversAt(3, 19.4) === 'circuit' && driversAt(3, 19.7) === 'toHotel', 'drivers stay for the podium on Sunday');

// ---- 3. arriving at 1 PM on Sunday (a reload, or a nap): the race is caught up and under way ----
{
  const race = mk(7), W = createWeekend(race, { cycle: CYCLE, store: memStore(2) });
  const t0 = (13 - 6) / 24; let frames = 0, clock = t0 * CYCLE;
  while (frames < 2000) { W.update((clock / CYCLE) % 1, 1 / 60); clock += 1 / 60; frames++; if (!W.catchingUp && frames > 5) break; }
  console.log(`caught up after ${frames} frames: ${race.state}, lap ${race.lap}/${LAPS}, ${fmtHour(W.hour)}`);
  ok(race.state === 'race' && race.lap >= 5 && race.lap <= 9, 'at 1 PM on Sunday the race is on, a few laps in');
  ok(frames < 400, 'catching up took under 400 frames');
}

// ---- 4. how often Charles Leclerc qualifies in the top ten, over 40 weekends ----
{
  const grid = [], poles = new Set();
  for (let w = 0; w < 40; w++) {
    const race = mk(2026 + w * 77); race.newWeekend(); race.startQuali();
    while (race.state === 'quali') race.step(0.1);
    grid.push(race.qorder.findIndex((c) => c.code === 'LEC') + 1); poles.add(race.qorder[0].code);
  }
  const top10 = grid.filter((g) => g <= 10).length;
  console.log('LEC grid slots:', grid.join(' '), ' poles by', [...poles].join(' '));
  ok(top10 >= 26 && top10 < 40, `Leclerc in the top ten ${top10} of 40 weekends (most, not always)`);
  ok(poles.size >= 5, `${poles.size} different drivers took pole`);
}
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
