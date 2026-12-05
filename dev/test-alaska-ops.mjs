// node dev/test-alaska-ops.mjs [hours] — the Alaska Railroad's dispatcher and timetable, run on the real track
// layout (src/alaska-integration.js) with stand-in trains, for simulated hours, no browser.
//
// Checks: every train keeps going round its cycle (trips made, nobody stuck), no two trains ever come within
// 3.6 m of each other anywhere (sampled every 4 m along every train, every simulated second), nobody stands
// still more than two minutes except at the end of its run, the timetable holds, catchUp() gives the same
// railway as running it frame by frame, and nothing threw.
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const shim = pathToFileURL(path.join(root, 'src', 'gfx', 'three-shim.js')).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: ${JSON.stringify(shim)}, shortCircuit: true } : next(spec, ctx); }`));
// the bits of a browser the shared modules look at when they load
globalThis.window = globalThis; globalThis.navigator ??= { maxTouchPoints: 0, userAgent: 'node' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { search: '', href: '' };
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, body: {} };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

const THREE = await import(shim);
const { layAlaskaTracks, speedProfile, ALASKA_SERVICES } = await import('../src/alaska-integration.js');
const { createAlaskaOps, makePortLine } = await import('../src/alaskaops.js');
const { createPort, makeLayout } = await import('../src/alaska-portops.js');
const { layPortTracks } = await import('../src/alaska-bigport.js');

const HOURS = +(process.argv[2] || 4);
let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL  ' + what); } };

// stand-in cars of the real lengths (alaska-stock.js)
const LEN = { sd70: 19.2, gp40: 15.3, pass: 22.4, freight: 13 };
const fakeCars = (sv) => {
  const id = sv.id, out = [];
  const locos = { 'star-n': ['sd70'], 'star-s': ['sd70'], coastal: ['sd70'], 'seward-freight': ['sd70'], glacier: ['gp40'], coal: ['sd70', 'sd70'] }[id];
  const cars = { 'star-n': 5, 'star-s': 5, coastal: 4, 'seward-freight': 6, glacier: 3, coal: 6 }[id];
  for (const l of locos) out.push({ length: LEN[l], isLoco: true });
  for (let i = 0; i < cars; i++) out.push({ length: sv.kind === 'pass' ? LEN.pass : LEN.freight, isLoco: false });
  return out;
};

function build() {
  const tracks = layAlaskaTracks();
  for (const cy of Object.values(tracks.cycles)) speedProfile(cy, 18);
  const entries = [];
  const host = {
    cycles: tracks.cycles, sidings: tracks.sidings,
    services: ALASKA_SERVICES.map((sv) => ({ ...sv, make: () => fakeCars(sv) })),
    spawn(name, cars, table, sFront) {
      const length = cars.reduce((a, c) => a + c.length + 1, -1);
      const train = { name, table, sFront, v: 0, length, cars, update(dt) { this.sFront = table.open ? Math.min(table.L, this.sFront + this.v * dt) : (((this.sFront + this.v * dt) % table.L) + table.L) % table.L; }, place() {} };
      const e = { train }; entries.push(e); return e;
    },
    unspawn(e) { const i = entries.indexOf(e); if (i >= 0) entries.splice(i, 1); },
    makeARRFreight: (t) => t.map(() => ({ length: LEN.freight })),
    random: (() => { let a = 1923; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(),
  };
  const ops = createAlaskaOps(host);
  // the port of Whittier's road freight, run by the port's own controller, holding the dispatcher's keys as in the
  // game (alaska-bigport.js); its start-up run is done without the radio, as there
  const PL = makePortLine(ops, tracks.portKeys);
  const pl = layPortTracks(tracks, { addTerrainTrack() {} });
  const layout = makeLayout(pl.measure, pl.long);
  const port = createPort(layout, { seed: 907, line: PL.line });
  PL.attach(port.S, layout, pl.keyRanges);
  for (let i = 0; i < 6200 || (PL.holding && i < 12000); i++) { port.step(0.5); PL.afterStep(); }
  PL.setLive(true);
  const tick = (dt) => { ops.tick(dt); port.step(dt); PL.afterStep(); };
  return { tracks, ops, entries, port, PL, tick, routes: pl.routes, layout };
}

const { tracks, ops, entries, port, PL, tick, routes } = build();

// The port's road freight runs on the branch and on the main line to Anchorage: wherever its route lies on a
// track a timetable train uses, that stretch must be under one of the keys it takes (alaska-integration.js portKeys).
{
  const ports = layAlaskaTracks();
  const pl = layPortTracks(ports, { addTerrainTrack() {} });
  const route = pl.routes.Y1, PK = [...tracks.portKeys.main, ...tracks.portKeys.branch];
  const v = new THREE.Vector3(), rp = [];
  for (let s = 0; s <= route.L; s += 4) { route.posAt(s, v); rp.push([v.x, v.z]); }
  let bad = 0, checked = 0;
  for (const cy of Object.values(tracks.cycles)) {
    for (let c = 0; c < cy.L; c += 4) {
      cy.table.posAt(c, v);
      if (!rp.some(([x, z]) => (x - v.x) ** 2 + (z - v.z) ** 2 < 4.5 * 4.5)) continue;
      checked++;
      const under = PK.some((k) => (cy.keys[k] || []).some(([a, b]) => c >= a - 4 && c <= b + 4));
      if (!under) { bad++; if (bad < 5) console.log(`  uncovered: ${cy.id} at ${Math.round(c)} m`); }
    }
  }
  console.log(`port route: ${checked} points shared with the timetable's cycles`);
  ok(checked > 100 && bad === 0, `every bit of track the port's road freight shares is under a key it takes (${bad} not)`);
  // and the Whittier loop keeps clear of the port's yard, quay and barge tracks
  let near = Infinity;
  const loop = tracks.loops.whittier.track;
  for (const t of Object.values(pl.drawn)) {
    if (t.name === 'alaska-anchorage-loop') continue;
    for (let a = 0; a <= t.L; a += 3) { t.posAt(a, v); const x = v.x, z = v.z; for (let b = 0; b <= loop.L; b += 3) { loop.posAt(b, v); near = Math.min(near, Math.hypot(x - v.x, z - v.z)); } }
  }
  ok(near > 30, `the Whittier loop keeps clear of the port's own tracks (${near.toFixed(0)} m)`);
}
if (process.env.DBG) { for (let i = 0; i < 900; i++) { ops.tick(1); if (i % 60 === 0) console.log(i, JSON.stringify(ops.rows().map(r => [r.id, r.where, Math.round(r.s), +r.v.toFixed(1), r.held.join(",")]))); } process.exit(0); }
console.log('cycles:', Object.fromEntries(Object.entries(tracks.cycles).map(([k, c]) => [k, Math.round(c.L) + ' m, ' + c.stops.length + ' stops'])));
for (const [k, q] of Object.entries(tracks.loops)) console.log(`loop ${k}: ${Math.round(q.track.L)} m`);

// points along a train, every 4 m from its front back to its rear
const _p = new THREE.Vector3();
function pointsOf(e) {
  const tr = e.train, T = tr.table, pts = [];
  for (let d = 0; d <= tr.length; d += 4) {
    let s = tr.sFront - d;
    if (T.open) s = Math.max(0, Math.min(T.L, s)); else s = ((s % T.L) + T.L) % T.L;
    T.posAt(s, _p); pts.push([_p.x, _p.z]);
  }
  return pts;
}

let closest = Infinity, closestAt = '', t = 0, portClosest = Infinity, portAt = '';
const stand = new Map();
const DT = 0.5, END = HOURS * 3600;
let worstStand = { t: 0, who: '' };
while (t < END) {
  tick(DT); t += DT;
  if (Math.round(t / DT) % 2) continue;                  // check every second
  const P = entries.map(pointsOf);
  // the port's road freight, where it is out on the branch and the main line (its trains in the yard are the port's own business)
  for (const c of Object.values(port.S.consists)) {
    const rt = routes[c.route];
    if (!rt || !['Y1', 'Y2', 'RR'].includes(c.route)) continue;
    const pts = [];
    for (let d = 0; d <= c.len; d += 4) { rt.posAt(Math.max(0, Math.min(rt.L, c.s - d)), _p); pts.push([_p.x, _p.z]); }
    for (let i = 0; i < P.length; i++) for (const a of pts) for (const b of P[i]) {
      const dx = a[0] - b[0], dz = a[1] - b[1];
      if (dx * dx + dz * dz < portClosest * portClosest) { portClosest = Math.hypot(dx, dz); portAt = `${entries[i].train.name} at t=${t} (port ${port.S.road.st}, held ${[...PL.unit.held].join(',')})`; }
    }
  }
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    for (const a of P[i]) for (const b of P[j]) {
      const dx = a[0] - b[0], dz = a[1] - b[1];
      if (dx * dx + dz * dz < closest * closest) { closest = Math.hypot(dx, dz); closestAt = `${entries[i].train.name} / ${entries[j].train.name} at t=${t}`; }
    }
  }
  for (const u of ops.units) {
    const st = stand.get(u) || { since: t, v: 0 };
    if (Math.abs(u.train.v) > 0.01) st.since = t;
    const here = u.cy.stops[u.stop];
    const long = t - st.since;
    if (!u.moving && !(here && here.terminus) && long > worstStand.t) worstStand = { t: long, who: `${u.name} at ${u.where}` };
    stand.set(u, st);
  }
}
console.log(`closest two trains came: ${closest.toFixed(2)} m (${closestAt})`);
ok(closest > 3.6, 'no two trains ever closer than 3.6 m');
console.log(`closest the port's road freight came to a timetable train: ${portClosest.toFixed(2)} m (${portAt})`);
ok(portClosest > 3.6, "the port's road freight never comes within 3.6 m of a timetable train");
for (const u of ops.units) {
  console.log(`  ${u.name.padEnd(32)} trips ${String(u.trips).padStart(3)}  longest wait for the road ${Math.round(u.waitedFor)} s  longest stand ${Math.round(u.maxStand)} s`);
  if (process.env.WAITS) console.log('     ' + u.waits.slice(-14).map((w) => `${w.at.split(' ')[0]} ${w.sec}s`).join(', '));
  ok(u.trips >= HOURS * 3, `${u.name} keeps running (${u.trips} arrivals at the ends of its run in ${HOURS} h)`);
  // after the first hour (the game starts the railway two hours "ago", so nobody sees the start-up)
  const late = u.waits.filter((w) => w.t > 3600);
  const termini = new Set(u.cy.stops.filter((q) => q.terminus).map((q) => q.name));
  const wayside = Math.max(0, ...late.filter((w) => !termini.has(w.at)).map((w) => w.sec)), ends = Math.max(0, ...late.filter((w) => termini.has(w.at)).map((w) => w.sec));
  // (the three trains south of Anchorage share the line with the port of Whittier's road freight, which takes the
  // whole of Portage to Anchorage, or the branch, for five minutes or so twice in every forty: they may wait for it)
  const shared = ['glacier', 'coastal', 'seward-freight'].includes(u.id);
  // (the real Glacier Discovery lays over at Whittier for about an hour)
  const W1 = shared ? 540 : 120, W2 = u.id === 'glacier' ? 1500 : shared ? 780 : 300;
  ok(wayside <= W1, `${u.name} never waits more than ${W1 / 60} minutes at a passing place (${wayside} s)`);
  ok(ends <= W2, `${u.name} never waits more than ${W2 / 60} minutes at the end of its run, on its own loop (${ends} s)`);
}
ok(ops.errors.length === 0, 'no routine threw: ' + ops.errors.join(' | '));
{
  const st = port.S.stats;
  console.log(`  ARR Whittier Turn (the port)        in ${st.trainsIn}, out ${st.trainsOut}, longest wait for the main line ${Math.round(PL.waitedFor)} s`);
  ok(st.trainsOut >= HOURS * 3600 / 2400 - 1, `the port's road freight keeps running (${st.trainsOut} out in ${HOURS} h)`);
  ok(PL.waitedFor <= 600, `the port's road freight never waits more than ten minutes for the line (${Math.round(PL.waitedFor)} s)`);
}

// catching up gives the same railway as running it
{
  const a = build(), b = build();
  for (let x = 0; x < 2400 / 0.25; x++) a.ops.tick(0.25);
  b.ops.catchUp(2400, 0.25);
  let worst = 0;
  for (let i = 0; i < a.ops.units.length; i++) worst = Math.max(worst, Math.abs(a.ops.units[i].train.sFront - b.ops.units[i].train.sFront));
  ok(worst < 1, `catchUp() matches running it frame by frame (${worst.toFixed(2)} m apart after 40 min)`);
  const c = build(); const t0 = Date.now(); c.ops.catchUp(6 * 3600, 1); const ms = Date.now() - t0;
  console.log(`catching up six hours took ${ms} ms`);
  ok(ms < 4000, 'catching up six hours is quick');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
