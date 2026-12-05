// node dev/test-alaska-port.mjs — the port of Whittier's controller (src/alaska-portops.js), checked from the
// outside over long runs with several seeds. Nothing here trusts the controller's own flags: every rule is
// worked out again from the positions it reports.
//
//   node dev/test-alaska-port.mjs            5 seeds x 40,000 simulated seconds, then two rough-weather runs
//   SECS=100000 SEEDS=1,2,3 node dev/test-alaska-port.mjs
import assert from 'node:assert/strict';
import { createPort, nominalLayout, PORT, BERTHS, OBSTACLES } from '../src/alaska-portops.js';

const SECS = +(process.env.SECS || 40000), SEEDS = (process.env.SEEDS || '907,1,2,3,4').split(',').map(Number), DT = 0.25;
const HULL_GAP = 40;        // metres of clear water there must always be between two hulls
let passed = 0;
const ok = (name, cond, extra = '') => { assert.ok(cond, name + ' ' + extra); passed++; };

// ---- oriented boxes ----
const corners = (s, grow = 0) => {
  const c = Math.cos(s.h), n = Math.sin(s.h), a = s.len / 2 + grow, b = s.beam / 2 + grow;
  return [[a, b], [a, -b], [-a, -b], [-a, b]].map(([u, v]) => [s.x + u * c - v * n, s.y + u * n + v * c]);
};
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k); };
const overlap = (A, B) => {                      // do two convex four-sided shapes meet (separating axes)
  for (const poly of [A, B]) for (let i = 0; i < 4; i++) {
    const p = poly[i], q = poly[(i + 1) % 4], nx = q[1] - p[1], ny = p[0] - q[0];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const v of A) { const d = v[0] * nx + v[1] * ny; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const v of B) { const d = v[0] * nx + v[1] * ny; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 < b0 || b1 < a0) return false;
  }
  return true;
};
const polyDist = (A, B) => { if (overlap(A, B)) return 0; let m = Infinity; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m = Math.min(m, segDist(A[i], B[j], B[(j + 1) % 4]), segDist(B[i], A[j], A[(j + 1) % 4])); return m; };
const OBS = OBSTACLES.map(([a0, a1, o0, o1]) => [[a0, o0], [a1, o0], [a1, o1], [a0, o1]]);

// ---- which piece of rail a stretch of a route is: [name, exclusive, lo, hi] in a measure shared by every route on it ----
function pieces(L, c) {
  const r = L.R[c.route], long = c.route === 'Y1' || c.route === 'Y2' || c.route === 'RR', own = c.route === 'RR' ? 'Y1' : c.route;
  const cuts = [[-1e9, r.z1, 'zone:' + own, false, (s) => s], [r.z1, r.w, 'TH', true, (s) => s]];
  if (long) cuts.push([r.w, r.jn, 'BRANCH', true, (s) => s], [r.jn, r.zs, 'LINE', true, (s) => s], [r.zs, r.L - 60, c.route === 'RR' ? 'AMAIN' : 'LOOP', c.route === 'RR', (s) => r.L - s], [r.L - 60, 1e9, 'STUB', true, (s) => r.L - s]);
  const lo = c.s - c.len, hi = c.s, out = [];
  for (const [a, b, name, excl, f] of cuts) { const x = Math.max(lo, a), y = Math.min(hi, b); if (y - x > 1e-6) { const u = f(x), v = f(y); out.push({ name, excl, lo: Math.min(u, v), hi: Math.max(u, v) }); } }
  return out;
}
const median = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };

function run(seed, secs, rough) {
  const L = nominalLayout();
  // the main line to Anchorage, as the game's dispatcher would hand it out; in rough runs another train has it now and then
  const rng = (() => { let a = seed * 7 + 3; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; })();
  const line = { held: false, busyTill: 0, free() { return !this.held && port.S.t >= this.busyTill; }, take() { assert.ok(this.free(), 'the main line was taken while busy'); this.held = true; }, release() { this.held = false; } };
  const port = createPort(L, { seed, line });
  const S = port.S, m = {
    seed, hullGap: Infinity, hullGapMoving: Infinity, landGap: Infinity, hours: Math.floor(secs / 3600), moorHour: [], sailHour: [], trainHour: [], waitedShips: 0, maxLate: 0,
    arrErr: [], depErr: [], trainErr: [], maxTrainLate: 0, maxCars: 0, held: 0, lifts: 0, peak: {},
  };
  const pred = {}, seen = {}, tPred = {};
  let lastOut = 0, lastIn = 0, nextRough = 400;
  const steps = Math.round(secs / DT);
  for (let i = 0; i < steps; i++) {
    port.step(DT);
    const t = S.t;
    if (rough && t > nextRough) {            // rough weather: ships brought forward out of turn, the main line busy
      nextRough = t + 300 + rng() * 1500;
      if (rng() < 0.6) port.hurry(Math.floor(rng() * 3), rng() * 200); else line.busyTill = t + 200 + rng() * 500;
    }
    if (i % 4) continue;
    // ---------- ships ----------
    const perBerth = [0, 0, 0];
    for (const s of S.ships) if (s.st === 'moored' || s.st === 'ready to sail' || s.st === 'docking') perBerth[s.berth]++;
    ok('one ship to a berth', perBerth.every((n) => n <= 1), `t=${t} ${perBerth}`);
    const moving = S.ships.filter((s) => s.x < PORT.LOCK && ['entering', 'sailing'].includes(s.st));
    ok('one ship under way in the inner harbour', moving.length <= 1, `t=${t} ${moving.map((s) => s.id + ':' + s.st)}`);
    const boxes = S.ships.map((s) => corners(s));
    for (let a = 0; a < boxes.length; a++) {
      for (let b = a + 1; b < boxes.length; b++) {
        const d = polyDist(boxes[a], boxes[b]);
        if (d < m.hullGap) m.hullGap = d;
        const mv = (s) => s.st !== 'moored' && s.st !== 'ready to sail';
        if ((mv(S.ships[a]) || mv(S.ships[b])) && d < m.hullGapMoving) m.hullGapMoving = d;
        ok('clear water between two hulls', d >= HULL_GAP, `t=${t} ${S.ships[a].id}/${S.ships[a].st} at ${Math.round(S.ships[a].x)},${Math.round(S.ships[a].y)} ${S.ships[b].id}/${S.ships[b].st} at ${Math.round(S.ships[b].x)},${Math.round(S.ships[b].y)}: ${d.toFixed(1)} m`);
      }
      for (const o of OBS) { const d = polyDist(boxes[a], o); if (d < m.landGap) m.landGap = d; ok('a hull clear of the land, the quay and the pier', d > 0.3, `t=${t} ${S.ships[a].id} ${S.ships[a].st} ${d.toFixed(2)} m`); }
    }
    for (const s of S.ships) {
      if (s.st === 'waiting' && !seen[s.id + 'w']) { seen[s.id + 'w'] = 1; m.waitedShips++; }
      if (s.st === 'moored' && !seen[s.id + 'm']) {
        seen[s.id + 'm'] = 1; m.moorHour[Math.floor(t / 3600)] = (m.moorHour[Math.floor(t / 3600)] || 0) + 1; m.maxLate = Math.max(m.maxLate, s.late);
        const p = pred['a' + s.berth];
        if (p) { ok('the ship that berths is the one the board named', p.id === s.id, `${p.id} vs ${s.id}`); if (!seen[s.id + 'w'] && !rough) m.arrErr.push(Math.abs(s.moorT - p.when)); }
      }
      if (s.st === 'sailing' && !seen[s.id + 's']) {
        seen[s.id + 's'] = 1; m.sailHour[Math.floor(t / 3600)] = (m.sailHour[Math.floor(t / 3600)] || 0) + 1;
        const p = pred['d' + s.id]; if (p && !p.revised && !rough) m.depErr.push(Math.abs(s.sailT - p.when));
      }
    }
    // ---------- cargo ----------
    ok('every container is somewhere', port.boxCount() === S.ledger.start + S.ledger.made - S.ledger.gone, `t=${t} ${port.boxCount()} vs ${S.ledger.start + S.ledger.made - S.ledger.gone}`);
    ok('the stacks are never more than three high', [...S.stackI, ...S.stackE].every((k) => k.length <= 3));
    ok('the tank farm is within its tanks', S.farm >= -1e-6 && S.farm <= S.FARM_MAX + 1e-6);
    // ---------- rails ----------
    const cs = Object.values(S.consists), ps = cs.map((c) => pieces(L, c));
    for (let a = 0; a < cs.length; a++) {
      ok('a consist is where its name says', S.consists[cs[a].id] === cs[a] && Number.isFinite(cs[a].s));
      for (const p of ps[a]) {
        m.peak[p.name] = Math.max(m.peak[p.name] || 0, p.hi - p.lo);
        // whoever is in the throat or on the line holds its block
        const mine = cs[a].parts.includes('S') ? 'S' : cs[a].parts.includes('E') ? 'R' : null;
        if (p.name === 'TH') ok('the throat is held by whoever is in it', mine && S.blk.TH === mine, `t=${t} ${cs[a].id} on TH, held by ${S.blk.TH}`);
        if (p.name === 'LINE' || p.name === 'AMAIN' || p.name === 'STUB') ok('the main line is held by the train on it', line.held, `t=${t} ${cs[a].id} on ${p.name}`);
        if (p.name.startsWith('zone:') && Math.abs(cs[a].v) > 0 && !(p.name === 'zone:D' && mine === 'S')) ok('a movement holds the track it is on', S.blk[p.name.slice(5)] === mine, `t=${t} ${cs[a].id} moving on ${p.name}, held by ${S.blk[p.name.slice(5)]}`);
      }
      for (let b = a + 1; b < cs.length; b++) for (const p of ps[a]) for (const q of ps[b]) {
        if (p.name !== q.name) continue;
        if (p.excl) ok('one movement at a time on ' + p.name, false, `t=${t} ${cs[a].id} and ${cs[b].id}`);
        else ok('no two rail vehicles overlap', p.hi <= q.lo - 0.99 || q.hi <= p.lo - 0.99, `t=${t} ${cs[a].id} [${p.lo.toFixed(1)},${p.hi.toFixed(1)}] ${cs[b].id} [${q.lo.toFixed(1)},${q.hi.toFixed(1)}] on ${p.name}`);
      }
      // standing cars are inside their track's standing room (clear of the switches)
      const c = cs[a], r = L.R[c.route];
      if (c.v === 0 && !c.parts.includes('S') && !c.parts.includes('E') && c.s < r.w) ok('standing cars are clear of the switches', c.s <= r.z1 + 1e-6 && c.s - c.len >= r.z0 - 1e-6, `t=${t} ${c.id} on ${c.route} [${(c.s - c.len).toFixed(1)}, ${c.s.toFixed(1)}] room [${r.z0.toFixed(1)}, ${r.z1.toFixed(1)}]`);
    }
    const sets = ['F', 'K', 'X', 'Y', 'Z'].map((p) => {
      const onRails = cs.filter((c) => c.parts.includes(p)).length;
      if (onRails) return onRails;
      return S.ships.filter((s) => s.set === p).length + S.hull.filter((h, slot) => h === p && !S.ships.some((s) => s.berth === 1 && s.slot === slot)).length;
    });
    ok('every car set is in exactly one place', sets.every((n) => n === 1), `t=${t} ${sets}`);
    ok('the crane holds the quay track while a box is low over it', !(S.crane.x === 0 && S.crane.y < 9 && S.crane.st === 'working' && S.crane.hold === 'Q') || S.blk.Q === 'crane');
    if (S.stats.trainsOut > lastOut) { lastOut = S.stats.trainsOut; m.trainHour[Math.floor(t / 3600)] = (m.trainHour[Math.floor(t / 3600)] || 0) + 1; m.maxTrainLate = Math.max(m.maxTrainLate, S.road.late); const p = tPred.dep; if (p && !rough) m.trainErr.push(Math.abs(t - p.when)); m.maxCars = Math.max(m.maxCars, S.road.lastOut); }
    if (S.stats.trainsIn > lastIn) lastIn = S.stats.trainsIn;
    // ---------- the board: what it says four minutes ahead is written down, and compared with what happens ----------
    if (i % 40 === 0) {
      const sc = port.schedule();
      for (let b = 0; b < 3; b++) {
        const rows = sc.ships.filter((r) => r.b === b);
        const arr = rows.find((r) => r.verb === 'arr');
        if (arr && arr.in != null && arr.in >= 235 && arr.in <= 250 && /Due|Arriving|Scheduled/.test(arr.status)) pred['a' + b] = { id: arr.id, when: arr.when };
        else if (arr && !pred['a' + b]) pred['a' + b] = { id: arr.id, when: arr.when };
        else if (arr && pred['a' + b].id !== arr.id && !S.ships.some((s) => s.id === pred['a' + b].id && s.st !== 'moored' && s.st !== 'ready to sail' && s.st !== 'sailing')) pred['a' + b] = { id: arr.id, when: arr.when };
        for (const r of rows.filter((x) => x.verb === 'dep' && x.status !== 'Sailed')) {
          const k = 'd' + r.id;
          if (r.in >= 235 && r.in <= 250 && !/Delayed|Waiting/.test(r.status)) pred[k] = { when: r.when };
          else if (pred[k] && /Delayed|Waiting/.test(r.status)) pred[k].revised = true;
        }
      }
      const dep = sc.trains[1];
      if (dep.in >= 115 && dep.in <= 130 && /Ready|Loading/.test(dep.status)) tPred.dep = { when: dep.when };
      ok('the board lists every ship in the port', S.ships.every((s) => sc.ships.some((r) => r.id === s.id)));
    }
  }
  const tot = S.stats.filled.reduce((a, b) => a + b, 0);
  m.share = S.stats.filled.map((x) => +(100 * x / tot).toFixed(1));
  m.moored = S.stats.moored; m.sailed = S.stats.sailed; m.trainsOut = S.stats.trainsOut; m.trainsIn = S.stats.trainsIn; m.carsOut = S.stats.carsOut; m.carsIn = S.stats.carsIn; m.lifts = S.stats.lifts;
  m.shunterWait = Math.round(S.stats.waits); m.boxes = { made: S.ledger.made, gone: S.ledger.gone, now: port.boxCount() };
  return m;
}

const rows = [];
for (const seed of SEEDS) {
  const m = run(seed, SECS, false);
  rows.push(m);
  const hrs = (a) => { let lo = Infinity; for (let h = 1; h < m.hours; h++) lo = Math.min(lo, a[h] || 0); return lo; };
  ok('two berths filled most of the time', m.share[2] + m.share[3] >= 75 && m.share[2] > 50, JSON.stringify(m.share));
  ok('three berths filled sometimes', m.share[3] >= 5 && m.share[3] <= 45, JSON.stringify(m.share));
  ok('fewer than two berths filled rarely', m.share[0] + m.share[1] <= 20, JSON.stringify(m.share));
  ok('ships keep arriving every hour', hrs(m.moorHour) >= 2, JSON.stringify(m.moorHour));
  ok('ships keep sailing every hour', hrs(m.sailHour) >= 2, JSON.stringify(m.sailHour));
  ok('a road freight leaves every hour', hrs(m.trainHour) >= 1, JSON.stringify(m.trainHour));
  ok('road freights leave with cars', m.carsOut >= m.trainsOut * 5, `${m.carsOut} cars on ${m.trainsOut} trains`);
  // (a ship that is slowed for the channel without stopping can berth up to a minute and a half after the time shown)
  ok('the board names the time a ship berths', median(m.arrErr) <= 15 && Math.max(...m.arrErr) <= 90, `median ${median(m.arrErr)} max ${Math.max(...m.arrErr)}`);
  ok('the board names the time a ship sails', m.depErr.length > 5 && median(m.depErr) <= 15 && Math.max(...m.depErr) <= 60, `median ${median(m.depErr)} max ${Math.max(...m.depErr)} n ${m.depErr.length}`);
  ok('the board names the time the freight leaves', m.trainErr.length > 3 && median(m.trainErr) <= 20 && Math.max(...m.trainErr) <= 240, `median ${median(m.trainErr)} max ${Math.max(...m.trainErr)}`);
  console.log(`seed ${String(seed).padStart(4)}  ${SECS} s  berths filled 0/1/2/3: ${m.share.join(' / ')} %   ships in ${m.moored} out ${m.sailed} (waited at anchor ${m.waitedShips}, latest ${Math.round(m.maxLate)} s)`);
  console.log(`           least clear water between hulls ${m.hullGap.toFixed(1)} m (one under way: ${m.hullGapMoving.toFixed(1)} m), hull to land/quay/pier ${m.landGap.toFixed(2)} m`);
  console.log(`           road freights out ${m.trainsOut} with ${m.carsOut} cars (most ${m.maxCars}), in ${m.trainsIn} with ${m.carsIn}; latest away ${Math.round(m.maxTrainLate)} s; crane lifts ${m.lifts}; boxes in ${m.boxes.made} out ${m.boxes.gone} here ${m.boxes.now}`);
  console.log(`           board: ship berthing time off by median ${median(m.arrErr).toFixed(1)} s, most ${Math.max(...m.arrErr).toFixed(1)} s (${m.arrErr.length}); sailing ${median(m.depErr).toFixed(1)} / ${Math.max(...m.depErr).toFixed(1)} s (${m.depErr.length}); freight away ${median(m.trainErr).toFixed(1)} / ${Math.max(...m.trainErr).toFixed(1)} s (${m.trainErr.length})`);
  console.log(`           least per hour: ships berthing ${hrs(m.moorHour)}, sailing ${hrs(m.sailHour)}, freights away ${hrs(m.trainHour)}; longest on a piece of rail: ${Object.entries(m.peak).map(([k, v]) => k.replace('zone:', '') + ' ' + Math.round(v)).join(', ')}`);
}
// rough weather: ships brought forward out of turn (up to three due at once) and the main line busy at random.
// The timetable is not kept, but nothing may touch and nothing may stop for good.
for (const seed of [11, 12]) {
  const m = run(seed, SECS, true);
  const hrs = (a) => { let lo = Infinity; for (let h = 1; h < m.hours; h++) lo = Math.min(lo, a[h] || 0); return lo; };
  ok('rough: ships keep arriving', hrs(m.moorHour) >= 1, JSON.stringify(m.moorHour));
  ok('rough: freights keep leaving', m.trainsOut >= m.hours * 0.7, `${m.trainsOut} in ${m.hours} h`);
  console.log(`rough ${seed}   berths filled 0/1/2/3: ${m.share.join(' / ')} %   ships in ${m.moored} (waited at anchor ${m.waitedShips}, latest ${Math.round(m.maxLate)} s)   clear water ${m.hullGap.toFixed(1)} m (under way ${m.hullGapMoving.toFixed(1)} m)   freights out ${m.trainsOut} with ${m.carsOut} cars, latest away ${Math.round(m.maxTrainLate)} s`);
}
console.log(`\n${passed} checks passed`);
