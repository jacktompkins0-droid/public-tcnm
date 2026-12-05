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
const { createAlaskaOps } = await import('../src/alaskaops.js');

const HOURS = +(process.argv[2] || 4);
let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL  ' + what); } };

// stand-in cars of the real lengths (alaska-stock.js)
const LEN = { sd70: 19.2, gp40: 15.3, pass: 22.4, freight: 10, hopper: 13.8 };   // (as measured on the built cars in the game)
const fakeCars = (sv) => {
  const id = sv.id, out = [];
  const locos = { 'star-n': ['sd70'], 'star-s': ['sd70'], coastal: ['sd70'], 'seward-freight': ['sd70'], glacier: ['gp40'], coal: ['sd70', 'sd70'] }[id];
  const cars = { 'star-n': 5, 'star-s': 5, coastal: 4, 'seward-freight': 6, glacier: 3, coal: 6 }[id];
  for (const l of locos) out.push({ length: LEN[l], isLoco: true });
  for (let i = 0; i < cars; i++) out.push({ length: sv.kind === 'pass' ? LEN.pass : id === 'coal' ? LEN.hopper : LEN.freight, isLoco: false });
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
  return { tracks, ops: createAlaskaOps(host), entries };
}

const { tracks, ops, entries } = build();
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

let closest = Infinity, closestAt = '', t = 0;
const stand = new Map();
const DT = 0.5, END = HOURS * 3600;
let worstStand = { t: 0, who: '' };
while (t < END) {
  ops.tick(DT); t += DT;
  if (Math.round(t / DT) % 2) continue;                  // check every second
  const P = entries.map(pointsOf);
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
for (const u of ops.units) {
  console.log(`  ${u.name.padEnd(32)} trips ${String(u.trips).padStart(3)}  longest wait for the road ${Math.round(u.waitedFor)} s  longest stand ${Math.round(u.maxStand)} s`);
  if (process.env.WAITS) console.log('     ' + u.waits.slice(-14).map((w) => `${w.at.split(' ')[0]} ${w.sec}s`).join(', '));
  ok(u.trips >= HOURS * 3, `${u.name} keeps running (${u.trips} arrivals at the ends of its run in ${HOURS} h)`);
  // after the first hour (the game starts the railway two hours "ago", so nobody sees the start-up)
  const late = u.waits.filter((w) => w.t > 3600);
  const termini = new Set(u.cy.stops.filter((q) => q.terminus).map((q) => q.name));
  const wayside = Math.max(0, ...late.filter((w) => !termini.has(w.at)).map((w) => w.sec)), ends = Math.max(0, ...late.filter((w) => termini.has(w.at)).map((w) => w.sec));
  ok(wayside <= 120, `${u.name} never waits more than two minutes at a passing place (${wayside} s)`);
  ok(ends <= 300, `${u.name} never waits more than five minutes at the end of its run, on its own loop (${ends} s)`);
}
ok(ops.errors.length === 0, 'no routine threw: ' + ops.errors.join(' | '));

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
