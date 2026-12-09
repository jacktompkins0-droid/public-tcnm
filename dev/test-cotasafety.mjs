// dev/test-cotasafety.mjs: the Safety Car and the red flag in node, no browser.
//   node dev/test-cotasafety.mjs
// 1) a crash that needs the crane truck brings out the Safety Car for 2 to 4 laps, then green;
// 2) a flipped car (or 3+ cars) stops the race with a red flag, and it restarts from the grid on the same lap.
import * as THREE from '../lib/three.module.js';
import { PTS } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53,
  box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
let fail = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail++; };
const dt = 1 / 20;

function run(seed, crashOpts, label) {
  const ev = [];
  let race = null; race = createRace(track, { laps: 15, pit: PIT, seed, gridWait: 25, cooldown: 80, onEvent: (t, k) => ev.push([race ? race.clock : 0, k, t]) });
  let k = 0;
  while (!(race.state === 'race' && race.lap >= 3) && k++ < 2e6) race.step(dt);
  const lead = () => race.cars.filter((c) => !c.out && !c.gone).sort((a, b) => b.dist - a.dist)[0];
  const victim = race.cars.filter((c) => !c.out && !c.gone && !c.inPit).sort((a, b) => b.dist - a.dist)[5];
  const lapAt = race.lap;
  race.crashNow(victim, crashOpts);
  const out = { race, ev, lapAt, debris: race.debris.length, lost: victim.lost, flag0: race.flag, red0: !!race.red, scLaps: race.sc.lapsLeft, wrecks: race.wrecks.length };
  let redSeen = false, scOutSeen = false, scLapLine = 0, restartLap = null, greenT = null, nan = 0, lastLap = race.lap, minGapRed = 1e9;
  for (k = 0; k < 20 * 60 * 25 && race.state !== 'done'; k++) {
    race.step(dt);
    if (race.sc.state === 'out') scOutSeen = true;
    if (race.lap !== lastLap) { if (race.flag === 'sc') scLapLine++; lastLap = race.lap; }
    if (race.red) redSeen = true;
    if (redSeen && !race.red && race.state === 'race' && restartLap == null) restartLap = race.lap;
    for (const c of race.cars) if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) nan++;
    if (greenT == null && race.flag === 'green' && race.clock > 0 && !race.red && race.state === 'race' && (scOutSeen || out.red0)) greenT = race.clock;
    if (greenT != null && (out.red0 ? restartLap != null : true)) break;
  }
  Object.assign(out, { scOutSeen, scLapLine, restartLap, greenT, nan, cleared: race.wrecks.every((w) => w.cleared) || race.wrecks.length === 0 });
  console.log(`-- ${label}: crash on lap ${lapAt}; flag ${out.flag0}${out.red0 ? ' (red)' : ''}; debris ${out.debris}; lost ${JSON.stringify(out.lost)}`);
  for (const e of ev.filter((e) => /crash|sc|red|crane|green|clear|restart|lights/i.test(e[1] + e[2])).slice(-12)) console.log('   ', (e[0] / 60).toFixed(1), e[1], e[2]);
  return out;
}

const a = run(7, { crane: true }, 'crane crash');
ok(a.flag0 === 'sc', 'a crane crash brings out the Safety Car');
ok(a.scLaps >= 2 && a.scLaps <= 4, 'Safety Car laps between 2 and 4 (' + a.scLaps + ')');
ok(a.debris > 0, 'the crashed car drops debris');
ok(a.scOutSeen, 'the Safety Car drove out of its bay');
ok(a.greenT != null, 'green flag after the Safety Car');
ok(a.nan === 0, 'no NaN positions');

const b = run(11, { flip: true }, 'flipped car');
ok(b.red0, 'a flipped car stops the race (red flag)');
ok(b.restartLap === b.lapAt, 'restart on the same lap (' + b.lapAt + ' -> ' + b.restartLap + ')');
ok(b.cleared, 'the wreck was cleared before the restart');

// make a pile-up on demand: crash the 6th car with the two right behind it
const d = (() => {
  const ev = []; let race = null; race = createRace(track, { laps: 15, pit: PIT, seed: 21, gridWait: 25, cooldown: 80, onEvent: (t, k) => ev.push([0, k, t]) });
  let k = 0; while (!(race.state === 'race' && race.lap >= 3) && k++ < 2e6) race.step(dt);
  const ord = race.cars.filter((c) => !c.out && !c.gone && !c.inPit).sort((a, b) => b.dist - a.dist);
  race.crashNow(ord[4], { with: [ord[5], ord[6]] });
  const w = race.wrecks[race.wrecks.length - 1];
  return { red: !!race.red, n: w && w.cars.length };
})();
ok(d.red && d.n >= 3, '3 cars in a crash stops the race (' + d.n + ' cars)');
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
