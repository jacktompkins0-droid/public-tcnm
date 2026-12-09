// dev/test-cotasupport.mjs — the support series at the COTA weekend (F2, F3, GT3, the Le Mans night race) on the game
// clock, in node: every session runs on its day, the F1 track is clear (no support car out) whenever an F1 session is on,
// every support car is back in its garage when its session ends (how many had to be put away by hand), Le Mans runs
// all Saturday night with pit stops and ends about 7:50 AM, all in by 8:20, and the F1 race is as before.
//   node dev/test-cotasupport.mjs        (about two minutes)
import * as THREE from '../lib/three.module.js';
import { PTS } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';
import { createWeekend, fmtHour, SUPPORT_SCHEDULE, SCHEDULE, PIT_WALK } from '../src/cotaweekend.js';
import { SERIES, supportPit } from '../src/cotaseries.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53, box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };
const CYCLE = 7680;
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
const f1 = createRace(track, { laps: 15, pit: PIT, seed: 2026, gridWait: 25, cooldown: 80, scheduled: true });
const support = {};
for (const id in SERIES) { const sr = SERIES[id]; support[id] = createRace(track, { entry: sr.entry, pit: supportPit(), seed: 300 + id.length * 17, laps: 99, stintLaps: sr.stintLaps, scheduled: true, gridWait: 20, cooldown: 30, finishWait: 70, cruise: 0.9, spread: 0.02, garageGap: 10, gridGap: 3, inAtFinish: true, lapGuess: 170 / sr.entry[0].k }); }
const mem = { v: 0, get() { return this.v; }, set(n) { this.v = n; } };
const W = createWeekend(f1, { cycle: CYCLE, store: mem, support });

const log = [], last = {}, sess = new Set(), stops = {}, clash = [];
const pw = { open: 0, openFrom: null, openTo: null, carsOut: [] };
let clock = 0, nan = 0, lmFlag = null, lmAllIn = null, lmStart = null, f1Lights = null, f1Finish = null;
const dt = 0.1;
for (let k = 0; k < (3 * CYCLE) / dt; k++) {
  clock += dt; W.update((clock / CYCLE) % 1, dt);
  const day = W.dayName, h = W.hour;
  for (const [id, r] of [['F1', f1], ...Object.entries(support)]) {
    const st = r.state + (r.session && r.session !== 'none' ? ' · ' + r.session : '');
    if (st !== last[id]) { log.push(`${day.padEnd(8)} ${fmtHour(h).padStart(8)}  ${id.padEnd(6)} ${last[id] || '-'} -> ${st}`); last[id] = st; }
    if (r.state !== 'idle' && r.session) sess.add(r.session);
  }
  if (f1.state === 'race' && f1Lights == null) f1Lights = h;
  if (f1.state === 'finish' && f1Finish == null) f1Finish = h;
  const lm = support.lemans;
  if (lm.state === 'race' && lmStart == null) lmStart = { day, h };
  if (lm.state === 'finish' && lmFlag == null) lmFlag = { day, h };
  if (lmFlag && lmAllIn == null && lm.cars.every((c) => c.gone || (c.gar && c.gar.mode === 'parked'))) lmAllIn = { day, h };
  for (const id in support) for (const c of support[id].cars) if (c.stops) stops[id] = Math.max(stops[id] || 0, c.stops);
  // the pit walk (cotapitwalk.js): open only with every car of every series in its garage
  if (W.pitWalk && W.pitWalk.open) {
    if (pw.openFrom == null) pw.openFrom = { day, h }; pw.openTo = { day, h }; pw.open++;
    const out = [['F1', f1], ...Object.entries(support)].filter(([, r]) => r.cars.some((c) => !c.gone && !(c.gar && c.gar.mode === 'parked'))).map(([id]) => id);
    if (out.length && pw.carsOut.length < 5) pw.carsOut.push(`${day} ${fmtHour(h)} ${out.join(',')}`);
  }
  // the rule: while F1 cars are out of their garages, no support car is
  if (k % 20 === 0) {
    const f1Out = f1.cars.some((c) => !c.gone && !(c.gar && c.gar.mode === 'parked'));
    const sOut = Object.entries(support).filter(([, r]) => r.cars.some((c) => !c.gone && !(c.gar && c.gar.mode === 'parked'))).map(([id]) => id);
    if (f1Out && sOut.length) clash.push(`${day} ${fmtHour(h)} F1 ${f1.state} with ${sOut.join(',')}`);
    const multi = sOut.length > 1; if (multi) clash.push(`${day} ${fmtHour(h)} two series out: ${sOut.join(',')}`);
    for (const id in support) for (const c of support[id].cars) if (!Number.isFinite(c.x)) nan++;
  }
}
console.log(log.join('\n'));
console.log('put away at the end of a session (cars still out):', JSON.stringify(W.supportLog));
console.log('results:', Object.entries(support).map(([id, r]) => id + ': ' + Object.entries(r.results).map(([k, v]) => k + ' ' + (Array.isArray(v) && v[0] ? v[0].code : '-')).join(', ')).join(' | '));
ok(nan === 0, 'no NaN positions');
ok(SUPPORT_SCHEDULE.every((e) => sess.has(e.name)), 'every support session ran: missing ' + SUPPORT_SCHEDULE.filter((e) => !sess.has(e.name)).map((e) => e.name).join(', '));
// no session of any series is timetabled inside the pit walk
{ const hit = [];
  for (const p of PIT_WALK) for (const e of [...SCHEDULE, ...SUPPORT_SCHEDULE]) {
    const segs = [[e.day, e.from, e.to]]; if (e.to > 30) segs.push([(e.day % 3) + 1, e.from - 24, e.to - 24]);
    for (const [d, f, t] of segs) if (d === p.day && f < p.to + 0.2 && t > p.from) hit.push(`${e.name} (${fmtHour(e.from)}-${fmtHour(e.to)})`);
  }
  ok(hit.length === 0, 'nothing timetabled during the pit walk' + (hit.length ? ': ' + hit.join(', ') : '')); }
ok(pw.open > 0 && pw.openFrom.day === 'Friday', 'the pit walk opened on Friday ' + (pw.openFrom ? fmtHour(pw.openFrom.h) + ' to ' + fmtHour(pw.openTo.h) : '(never)'));
ok(pw.carsOut.length === 0, 'no car out of its garage while the pit walk is open: ' + pw.carsOut.join('; '));
ok(clash.length === 0, 'the track is never shared: ' + clash.slice(0, 5).join('; '));
ok(f1Lights > 8.6 && f1Lights < 9.6, 'F1 lights out about 9 AM as before (' + fmtHour(f1Lights) + ')');
ok(lmStart && lmStart.day === 'Saturday' && lmStart.h > 19 && lmStart.h < 20.5, 'Le Mans starts Saturday evening (' + (lmStart && fmtHour(lmStart.h)) + ')');
ok(lmFlag && lmFlag.day === 'Sunday' && lmFlag.h > 7.4 && lmFlag.h < 8.1, 'Le Mans chequered flag about 7:50 Sunday (' + (lmFlag && lmFlag.day + ' ' + fmtHour(lmFlag.h)) + ')');
ok(lmAllIn && lmAllIn.day === 'Sunday' && lmAllIn.h < 8.34, 'every Le Mans car in its garage by 8:20 (' + (lmAllIn && fmtHour(lmAllIn.h)) + ')');
ok((stops.lemans || 0) >= 3, 'Le Mans cars made pit stops (most by one car: ' + stops.lemans + ')');
const forced = W.supportLog.filter((x) => x.out > 0);
ok(forced.reduce((n, x) => n + x.out, 0) <= 6, 'almost every car drove back to its garage by itself (put away by hand: ' + JSON.stringify(forced) + ')');
for (const id of ['f2', 'f3', 'gt3', 'lemans']) { const r = support[id].results; ok(Object.values(r).some((v) => Array.isArray(v) && v.length), id + ' has results'); }
console.log(fail ? `${fail} FAILED` : 'all passed');
process.exit(fail ? 1 : 0);
