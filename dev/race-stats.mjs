// dev/race-stats.mjs — run several 15-lap COTA Grands Prix in node and count what happens in them: passes (for the
// lead too), wheel-to-wheel battles, lock-ups, contact, crashes, and how often the fastest cars still win.
//   node dev/race-stats.mjs [races=8] [seed0=2026]     (V=1 prints every pass)
import * as THREE from '../lib/three.module.js';
import { PTS } from '../src/cotalayout.js';
import { createRace, TEAMS } from '../src/cotarace.js';

const curve = new THREE.CatmullRomCurve3(PTS.map((p) => new THREE.Vector3(...p)), true, 'centripetal', 0.5);
const L = curve.getLength(), _p = new THREE.Vector3(), _t = new THREE.Vector3();
const track = { L, at: (s) => { const u = (((s % L) + L) % L) / L; curve.getPointAt(u, _p); curve.getTangentAt(u, _t); return { x: _p.x, y: _p.y, z: _p.z, tx: _t.x, tz: _t.z }; } };
const NT = TEAMS.length, GPITCH = 480 / NT, S = (a) => ((a % L) + L) % L;
const PIT = { in0: S(-720), in1: S(-580), lim0: S(-620), lim1: S(160), out0: S(170), out1: S(300), lane: 27, boxSide: 6, garage: 53,
  box: (t, m) => S(-480 + GPITCH / 2 + t * GPITCH + (m ? 9 : -9)) };

export function runRace(seed, laps = 15) {
  const ev = [];
  let race = null;
  race = createRace(track, { laps, pit: PIT, seed, gridWait: 25, cooldown: 80, scheduled: true, onEvent: (text, kind) => ev.push({ t: race ? race.clock : 0, lap: race ? race.lap : 0, kind, text }) });
  race.newWeekend(); race.startRaceDay({ laps });
  const dt = 1 / 20; let lastLeader = null, leadChanges = 0, battleT = 0, sideT = 0, raceT = 0, nan = 0, minGap = 1e9;
  const grid = new Map(), pace0 = new Map(), durs = [];
  for (let k = 0; k < 20 * 60 * 80 && race.state !== 'done'; k++) {
    race.step(dt);
    if (race.state === 'race' && !grid.size) for (const c of race.cars) { grid.set(c.code, c.grid); pace0.set(c.code, c.pace); }
    if (race.state === 'race') {
      raceT += dt;
      for (const c of race.cars) { if (c.passing && !c._ps) { c._ps = race.clock; c._pv = c.passing; } else if (!c.passing && c._ps) { if (c.justPassed === c._pv && c.passCd > 6.5) durs.push(race.clock - c._ps); c._ps = 0; } }
      const ord = race.cars.filter((c) => !c.out && !c.inPit).sort((a, b) => b.dist - a.dist);
      if (ord[0] && ord[0] !== lastLeader) { if (lastLeader && race.lap > 1) leadChanges++; lastLeader = ord[0]; }
      // a battle: two running cars on the same lap within 0.6 s of each other; side by side: within 6 m along and 2.5 m+ apart across
      for (let i = 1; i < ord.length; i++) {
        const a = ord[i - 1], b = ord[i], g = a.dist - b.dist;
        if (g < Math.max(20, b.v * 0.6)) battleT += dt;
        if (g < 6 && Math.hypot(a.x - b.x, a.z - b.z) > 2.5) sideT += dt;
        if (g < 6) minGap = Math.min(minGap, Math.hypot(a.x - b.x, a.z - b.z));
      }
      for (const c of race.cars) if (!Number.isFinite(c.x)) nan++;
    }
  }
  const count = (re, kind) => ev.filter((e) => (!kind || e.kind === kind) && re.test(e.text)).length;
  const passes = ev.filter((e) => e.kind === 'pass' && !/lap down/.test(e.text));
  const fin = race.order().filter((c) => !c.out);
  const byPace = [...race.cars].sort((a, b) => pace0.get(b.code) - pace0.get(a.code)).map((c) => c.code);
  const winnerPaceRank = byPace.indexOf(fin[0]?.code) + 1;
  // Spearman between finish order and pace order (running cars only)
  const ranks = fin.map((c, i) => [i, byPace.filter((x) => fin.some((f) => f.code === x)).indexOf(c.code)]);
  const n = ranks.length, d2 = ranks.reduce((m, [a, b]) => m + (a - b) ** 2, 0), rho = 1 - 6 * d2 / (n * (n * n - 1));
  // clean passes: after the first lap, of a car that had not just spun, run wide, locked up or been hit (a real move)
  const trouble = new Map();
  let clean = 0;
  for (const e of ev) {
    if (/lock|wide|spin|contact|crash/.test(e.kind)) for (const m of e.text.matchAll(/\b([A-Z]{3})\b/g)) trouble.set(m[1], e.t);
    if (e.kind === 'pass' && !/lap down/.test(e.text) && e.lap > 1) { const m = /^(\w+) .*?\b([A-Z]{3})\b/.exec(e.text.replace(/^\S+ /, (x) => x)); const v = (e.text.match(/\b[A-Z]{3}\b/g) || [])[1]; if (!(v && trouble.has(v) && e.t - trouble.get(v) < 8)) clean++; }
  }
  const lap1Contact = ev.filter((e) => e.kind === 'contact' && e.lap <= 1).length;
  const byDriver = {};
  for (const e of passes) { const m = /^(\w+) /.exec(e.text); if (m) byDriver[m[1]] = (byDriver[m[1]] || 0) + 1; }
  const styles = race.stats ? { ...race.stats.moves } : {};
  const strat = race.stats ? { swTry: race.stats.swTry || 0, boxbox: race.stats.boxbox, doubleStack: race.stats.doubleStack, undercut: race.stats.undercut, stayOut: race.stats.stayOut, sc: race.stats.sc || 0, red: race.stats.red || 0 } : {};
  durs.sort((a, b) => a - b);
  return { seed, passDur: durs.length ? durs[durs.length >> 1] : 0, longPass: durs.filter((d) => d > 4).length, clean, lap1Contact, passes: passes.length, lapped: ev.filter((e) => e.kind === 'pass').length - passes.length, leadChanges,
    battleMin: battleT / 60, sideMin: sideT / 60, raceMin: raceT / 60, lock: count(/locks up/), contact: count(/./, 'contact'), spin: count(/./, 'spin'), crash: count(/./, 'crash'),
    strat, winner: fin[0]?.code, winnerPaceRank, rho, byDriver, styles, nan, minGap, ev, podium: fin.slice(0, 3).map((c) => c.code).join(' '),
    pole: [...grid.entries()].find(([, g]) => g === 1)?.[0] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = +(process.argv[2] || 8), seed0 = +(process.argv[3] || 2026);
  const rows = [];
  for (let r = 0; r < N; r++) {
    const s = runRace(seed0 + r * 17);
    rows.push(s);
    console.log(`seed ${s.seed}: clean passes ${s.clean}, median pass ${s.passDur.toFixed(1)} s, passes over 4 s ${s.longPass}, all passes ${s.passes} (+${s.lapped} lapping), lead changes ${s.leadChanges}, battles ${s.battleMin.toFixed(1)} car-min, side by side ${s.sideMin.toFixed(2)} car-min, locks ${s.lock}, contact ${s.contact} (${s.lap1Contact} on lap 1), spins ${s.spin}, crashes ${s.crash}, pole ${s.pole}, podium ${s.podium} (winner pace #${s.winnerPaceRank}), rho ${s.rho.toFixed(2)}, race ${s.raceMin.toFixed(1)} min${s.nan ? ' NaN ' + s.nan : ''}`);
    if (process.env.V) for (const e of s.ev.filter((e) => new RegExp(process.env.V === "1" ? "pass|battle|drs|dive|contact|crash|spin" : process.env.V).test(e.kind))) console.log(`   L${e.lap} ${e.text}`);
  }
  const avg = (f) => rows.reduce((m, r) => m + f(r), 0) / rows.length;
  console.log(`\nAVERAGE over ${N} races: clean passes ${avg((r) => r.clean).toFixed(1)}, median pass ${avg((r) => r.passDur).toFixed(1)} s, passes over 4 s ${avg((r) => r.longPass).toFixed(1)}, all passes ${avg((r) => r.passes).toFixed(1)}, lead changes ${avg((r) => r.leadChanges).toFixed(1)}, battle ${avg((r) => r.battleMin).toFixed(1)} car-min, side by side ${avg((r) => r.sideMin).toFixed(2)} car-min, contact ${avg((r) => r.contact).toFixed(2)} (lap 1 ${avg((r) => r.lap1Contact).toFixed(1)}), crashes ${avg((r) => r.crash).toFixed(2)}, winner pace rank ${avg((r) => r.winnerPaceRank).toFixed(1)}, top-3-pace winners ${rows.filter((r) => r.winnerPaceRank <= 3).length}/${N}, rho ${avg((r) => r.rho).toFixed(2)}`);
  const tot = {}; for (const r of rows) for (const [k, v] of Object.entries(r.byDriver)) tot[k] = (tot[k] || 0) + v;
  console.log('passes by driver:', Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
  const st = {}; for (const r of rows) for (const [k, v] of Object.entries(r.styles)) st[k] = (st[k] || 0) + v;
  if (Object.keys(st).length) console.log('moves by kind:', JSON.stringify(st));
  const sg = {}; for (const r of rows) for (const [k, v] of Object.entries(r.strat)) sg[k] = (sg[k] || 0) + v;
  if (Object.keys(sg).length) console.log('strategy, safety cars and red flags (all races):', JSON.stringify(sg));
}
