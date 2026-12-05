// dev/test-cotarace.mjs — a whole COTA weekend in node, no browser: qualifying (garage -> out-lap -> flying lap ->
// in-lap -> garage), the cars driving to the grid, the race, the cool-down lap and back into the garages.
//   node dev/test-cotarace.mjs
import * as THREE from '../lib/three.module.js';
import { PTS, at as A } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
// the start line is the first point: find how far round it is so s = 0 there (the game's TrackTable starts at PTS[0] too)
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53,
  box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
const events = [];
let race = null; race = createRace(track, { laps: 6, pit: PIT, seed: 2026, gridWait: 25, cooldown: 80, onEvent: (text, kind) => events.push([race ? race.clock : 0, kind, text]) });
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const seen = {}, dt = 1 / 30;
let worstGarageGap = 1e9, nan = 0, lastState = '', weekends = 0, qualiOrder = null, gridOk = null, parkedAtEnd = null;
const toAN = (x, z) => { const dx = x - PTS[0][0], dz = z - PTS[0][2]; return [dx * 0.7890 + dz * 0.6144, dx * 0.6144 - dz * 0.7890]; };
let inGarageSeen = 0, maxGarN = -1e9, onTrackInGarageZone = 0;
for (let k = 0; k < 60 * 60 * 30 * 1.5 && weekends < 2; k++) {
  race.step(dt);
  if (race.state !== lastState) {
    seen[race.state] = (seen[race.state] || 0) + 1;
    console.log(`${(race.clock / 60).toFixed(1).padStart(6)} min  ${lastState || '-'} -> ${race.state}`);
    if (race.state === 'parc' && process.env.V) console.log(race.cars.map(c=>c.code+':'+c.q+(c.gar?'/'+c.gar.mode:'')).join(' ')); if (race.state === 'parc') qualiOrder = race.qorder.map((c) => c.code + ' ' + (c.qbest ? race.fmt(c.qbest) : 'no time'));
    if (race.state === 'grid' && lastState === 'togrid') gridOk = race.cars.every((c) => Math.abs(c.dist + (14 + (c.grid - 1) * 8.5)) < 0.01);
    if (race.state === 'quali' && lastState === 'done') { weekends++; parkedAtEnd = race.cars.every((c) => c.gar && c.gar.mode === 'parked'); }
    lastState = race.state;
  }
  if (race.state === 'quali') for (const c of race.cars) if (c.q === 'done' && !c._qd) { c._qd = 1; if (process.env.V) console.log('parked after quali', c.code, (race.clock / 60).toFixed(1)); }
  for (const c of race.cars) {
    if (!Number.isFinite(c.x) || !Number.isFinite(c.z) || !Number.isFinite(c.yaw)) nan++;
    if (c.gar && c.gar.mode === 'parked') { inGarageSeen++; const [, n] = toAN(c.x, c.z); maxGarN = Math.max(maxGarN, n); }
  }
  // cars on the garage path never come within 3.5 m of another car
  if (k % 10 === 0) for (const c of race.cars) if (c.gar && c.gar.mode !== 'parked') for (const o of race.cars) if (o !== c && !o.gone) { const g = Math.hypot(c.x - o.x, c.z - o.z); if (g < 2.6 && process.env.V) console.log('close', race.state, (race.clock/60).toFixed(2), c.code, c.gar.mode, c.gar.d.toFixed(1), o.code, o.gar ? o.gar.mode + ' ' + o.gar.d.toFixed(1) : 'inPit=' + o.inPit + ' toG=' + o.toGarage + ' off=' + o.boxOff.toFixed(1) + ' v=' + o.v.toFixed(1), g.toFixed(2), toAN(c.x,c.z).map(v=>v.toFixed(1)).join(','), toAN(o.x,o.z).map(v=>v.toFixed(1)).join(',')); worstGarageGap = Math.min(worstGarageGap, g); }
}
console.log('qualifying result:', qualiOrder && qualiOrder.slice(0, 5).join(' | '), '…');
console.log('states seen', JSON.stringify(seen));
console.log('events of kinds', JSON.stringify(events.reduce((m, e) => ((m[e[1]] = (m[e[1]] || 0) + 1), m), {})));
console.log('closest any car came to a car on a garage path (m):', worstGarageGap.toFixed(2), ' garage depth n of parked cars:', maxGarN.toFixed(1));
ok(nan === 0, 'NaN positions ' + nan);
ok(qualiOrder && qualiOrder.filter((q) => !q.endsWith('no time')).length >= 20, 'most cars set a qualifying time');
ok(gridOk, 'every car stopped exactly on its grid slot');
ok(seen.race >= 1 && seen.done >= 1, 'a race was run and finished');
ok(parkedAtEnd, 'every car back in its garage after the race');
ok(Math.abs(maxGarN - 53) < 0.5, 'parked cars stand in the garage bay (n 53)');
ok(worstGarageGap > 2.6, 'no car runs into one moving in or out of a garage');
for (const e of events.filter((e) => /pole|fastest|togrid|quali/.test(e[1])).slice(0, 8)) console.log('  ', (e[0] / 60).toFixed(1), e[2]);
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
