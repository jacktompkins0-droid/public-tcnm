// dev/race-start.mjs — the start of the COTA Grand Prix in node: how the field gets through Turn 1 on lap one.
// For several races: the slowest any car goes through Turn 1, how many cars nearly stop there (under 10 m/s, apart
// from crashes), and how many places change from the grid to the end of lap one.
//   node dev/race-start.mjs [races=10] [seed0=2026]
import * as THREE from '../lib/three.module.js';
import { PTS } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53,
  box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
const N = +(process.argv[2] || 10), seed0 = +(process.argv[3] || 2026);
let tot = { slow: 0, minV: 0, changed: 0, t1Passes: 0, l1Passes: 0, crashes: 0, races: 0 };
for (let r = 0; r < N; r++) {
  const ev = []; let race = null;
  race = createRace(track, { laps: 15, pit: PIT, seed: seed0 + r, gridWait: 25, cooldown: 80, scheduled: true, onEvent: (text, kind) => ev.push({ lap: race ? race.lap : 0, kind, text, t: race ? race.clock : 0 }) });
  race.newWeekend(); race.startRaceDay({ laps: 15 });
  const t1 = race.corners[0]; const sT1 = t1.apex * (L / race.profile.length);
  let k = 0; while (race.state !== 'race' && k++ < 1e6) race.step(1 / 20);
  const t0 = race.clock, grid = new Map(race.cars.map((c) => [c.code, c.grid]));
  const minV = new Map(), why = new Map();
  let t1Order = null;
  while (race.state === 'race' && race.lap < 2 && k++ < 2e6) {
    race.step(1 / 20);
    for (const c of race.cars) if (!c.out && c.dist > sT1 - 400 && c.dist < sT1 + 200) { if (c.v < (minV.get(c.code) ?? 1e9)) { minV.set(c.code, c.v); if (process.env.WHY && c.v < 10) why.set(c.code, `${c.code} v ${c.v.toFixed(1)} at ${(c.dist - sT1).toFixed(0)} m from apex, lane ${c.lane.toFixed(1)}, spin ${c.spin > 0}, lock ${!!c.lock}, wide ${c.wide > 0}, passing ${c.passing ? c.passing.code : '-'}, tgt ${(c.tgt || 0).toFixed(1)}`); } }
    if (!t1Order && race.cars.filter((c) => !c.out).every((c) => c.dist > sT1 + 150)) t1Order = race.cars.filter((c) => !c.out).sort((a, b) => b.dist - a.dist).map((c) => c.code);
  }
  const l1 = race.cars.filter((c) => !c.out).sort((a, b) => b.dist - a.dist);
  const changed = l1.filter((c, i) => grid.get(c.code) !== i + 1).length;
  const vs = [...minV.values()], slow = vs.filter((v) => v < 10).length;
  const t1Changed = t1Order ? t1Order.filter((c, i) => grid.get(c) !== i + 1).length : -1;
  const passes = { length: race.stats ? race.stats.passes || 0 : 0 };
  const crashes = ev.filter((e) => e.kind === 'crash' && e.t > t0).length;
  console.log(`race ${r}: T1 apex at ${sT1.toFixed(0)} m (corner vmin ${t1.vmin.toFixed(1)} m/s); slowest car in T1 ${Math.min(...vs).toFixed(1)} m/s; cars under 10 m/s ${slow}; places changed by T1 exit ${t1Changed}, by lap 1 end ${changed}; passes on lap 1 ${passes.length}; crashes ${crashes}; took ${(race.clock - t0).toFixed(0)} s`);
  tot.slow += slow; tot.minV += Math.min(...vs); tot.changed += changed; tot.t1Passes += t1Changed; tot.l1Passes += passes.length; tot.crashes += crashes; tot.races++;
  if (process.env.WHY) for (const w of why.values()) console.log('   ', w);
  if (process.env.V) for (const e of ev.filter((e) => e.t > t0).slice(0, 30)) console.log('   ', (e.t - t0).toFixed(1), e.kind, e.text);
}
const n = tot.races;
console.log(`AVERAGE over ${n}: slowest in T1 ${(tot.minV / n).toFixed(1)} m/s, cars under 10 m/s ${(tot.slow / n).toFixed(1)}, places changed by T1 exit ${(tot.t1Passes / n).toFixed(1)}, by end of lap 1 ${(tot.changed / n).toFixed(1)}, passes on lap 1 ${(tot.l1Passes / n).toFixed(1)}, crashes ${(tot.crashes / n).toFixed(2)}`);
