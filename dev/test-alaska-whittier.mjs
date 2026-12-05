// node dev/test-alaska-whittier.mjs [hours] — the port of Whittier's road freight (alaska-portops.js) and the
// timetable's trains (alaskaops.js) on the same rails: the real track layout, the real port controller, run together
// on the railway's clock for simulated hours, no browser.
//
// Checks: no port car ever comes within 3.6 m of a timetable train (sampled every 4 m along both, every simulated
// second); the road freight holds the main line's keys whenever any of it is out on the branch or the main line;
// it gets the line every trip (freights keep going out); the Glacier Discovery keeps running; nothing threw.
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const shim = pathToFileURL(path.join(root, 'src', 'gfx', 'three-shim.js')).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: ${JSON.stringify(shim)}, shortCircuit: true } : next(spec, ctx); }`));
globalThis.window = globalThis; globalThis.navigator ??= { maxTouchPoints: 0, userAgent: 'node' };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location = { search: '', href: '' };
globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {}, body: {} };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });

const THREE = await import(shim);
const { layAlaskaTracks, speedProfile, ALASKA_SERVICES } = await import('../src/alaska-integration.js');
const { createAlaskaOps } = await import('../src/alaskaops.js');
const { layPortTracks, releasePassed } = await import('../src/alaska-bigport.js');
const { makeLayout, createPort } = await import('../src/alaska-portops.js');

const HOURS = +(process.argv[2] || 8);
let pass = 0, fail = 0;
const ok = (c, what) => { if (c) pass++; else { fail++; console.log('FAIL  ' + what); } };

const LEN = { sd70: 19.2, gp40: 15.3, pass: 22.4, freight: 10, hopper: 13.8 };   // (as measured on the built cars in the game)
const fakeCars = (sv) => {
  const locos = { 'star-n': ['sd70'], 'star-s': ['sd70'], coastal: ['sd70'], 'seward-freight': ['sd70'], glacier: ['gp40'], coal: ['sd70', 'sd70'] }[sv.id] || ['sd70'];
  const n = { 'star-n': 5, 'star-s': 5, coastal: 4, 'seward-freight': 6, glacier: 3, coal: 6 }[sv.id] ?? 4;
  return [...locos.map((l) => ({ length: LEN[l] })), ...Array.from({ length: n }, () => ({ length: sv.kind === 'pass' ? LEN.pass : sv.id === 'coal' ? LEN.hopper : LEN.freight }))];
};

const tracks = layAlaskaTracks();
for (const cy of Object.values(tracks.cycles)) speedProfile(cy, 18);
const L = layPortTracks(tracks, { addTerrainTrack() {} });
// the dispatcher and the port, joined as alaska-bigport.js joins them. REAL=1 uses the real cars (their real lengths)
function build2() {

  const entries = [];
  const ops = createAlaskaOps({
    cycles: tracks.cycles, sidings: tracks.sidings,
    services: ALASKA_SERVICES.map((sv) => (process.env.REAL ? { ...sv } : { ...sv, make: () => fakeCars(sv) })),
    spawn(name, cars, table, sFront) {
      const length = cars.reduce((a, c) => a + c.length + 1, -1);
      const train = { name, table, sFront, v: 0, length, update(dt) { this.sFront = (((this.sFront + this.v * dt) % table.L) + table.L) % table.L; }, place() {} };
      const e = { train }; entries.push(e); return e;
    },
    unspawn(e) { const i = entries.indexOf(e); if (i >= 0) entries.splice(i, 1); },
    makeARRFreight: (t) => t.map(() => ({ length: LEN.freight })),
    random: (() => { let a = 1923; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })(),
  });
  // the same line object alaska-bigport.js gives the port
  const KEYS = tracks.portKeys, unit = { name: 'ARR Whittier Turn', held: new Set() };
  let tookBlind = 0;
  const line = {
    free: () => { const f = ops.isFree(unit, KEYS); ops.reserve(unit, f ? null : KEYS); return f; },
    take: () => { if (!ops.grant(unit, KEYS)) tookBlind++; },
    release: () => ops.release(unit, KEYS),
  };
  const layout = makeLayout(L.measure, L.long);
  const port = createPort(layout, { seed: 907, line });
  ops.attach((d) => { port.step(d); releasePassed(ops, unit, port.S, layout.R, L.keyRanges); });
  return { ops, port, layout, entries, unit, KEYS, blind: () => tookBlind };
}
const { ops, port, layout, entries, unit, KEYS, blind: tookBlind0 } = build2();
const R = layout.R, PS = port.S;
ok(KEYS.every((k) => L.keyRanges[k]), `every port key has a stretch along the port's way (${KEYS.filter((k) => !L.keyRanges[k])})`);
ok(KEYS.length > 0 && L.long.fr != null && L.long.an != null, 'the port is given the keys and where to hand them back');

const _p = new THREE.Vector3();
const along = (T, s0, len, out) => {
  for (let d = 0; d <= len; d += 4) { const s = T.open ? Math.max(0, Math.min(T.L, s0 - d)) : (((s0 - d) % T.L) + T.L) % T.L; T.posAt(s, _p); out.push([_p.x, _p.z]); }
  return out;
};
let closest = Infinity, closestAt = '', unheld = 0, unheldAt = '', t = 0;
const DT = 0.5, END = HOURS * 3600;
const out0 = PS.stats.trainsOut, lates = [], perHour = [];
let lastOut = 0;
while (t < END) {
  ops.tick(DT); t += DT;
  if (Math.round(t / DT) % 2) continue;
  if (t % 3600 === 0) perHour.push(ops.units.map((u) => u.trips));
  if (PS.stats.trainsOut !== lastOut) { lastOut = PS.stats.trainsOut; lates.push(Math.round(PS.road.late)); }
  // the port's cars that are out of the yard (on the trunk west of the yard throat or beyond)
  const portPts = [];
  for (const c of Object.values(PS.consists)) {
    const r = R[c.route], T = L.routes[c.route];
    if (!r || !T || c.s < r.w - 40) continue;                    // (wholly in the yard: no timetable train goes there)
    along(T, c.s, c.len, portPts);
    if (['Y1', 'Y2', 'RR'].includes(c.route) && c.s > r.w + 60 && !(c.s - c.len > r.an) && KEYS.some((k) => { const q = L.keyRanges[k]; return q && q[0] <= c.s - r.w + 2 && q[1] >= c.s - c.len - r.w - 2 && ops.keys.get(k) !== unit; })) {
      unheld++; unheldAt = `${c.id} on ${c.route} at ${Math.round(c.s)} (t=${t})`;
    }
  }
  if (!portPts.length) continue;
  for (const e of entries) {
    const P = along(e.train.table, e.train.sFront, e.train.length, []);
    for (const a of P) for (const b of portPts) {
      const dx = a[0] - b[0], dz = a[1] - b[1];
      if (dx * dx + dz * dz < closest * closest) { closest = Math.hypot(dx, dz); closestAt = `${e.train.name} at t=${t}`; }
    }
  }
}
console.log(`closest a port car came to a timetable train: ${closest.toFixed(2)} m (${closestAt})`);
ok(closest > 3.6, 'no port car ever within 3.6 m of a timetable train');
ok(unheld === 0, `the road freight holds the line whenever it is out on it (${unheld} seconds without: ${unheldAt})`);
ok(tookBlind0() === 0, 'the road freight never took the line without its keys');
const outs = PS.stats.trainsOut - out0;
console.log(`road freights away: ${outs}, in: ${PS.stats.trainsIn}; ${PS.stats.log.slice(-3).map((l) => l[1]).join(' | ')}`);
console.log('  road freight late leaving Whittier (s): ' + lates.join(' '));
ok(outs >= Math.floor(HOURS * 3600 / 2400) - 2, `the road freight keeps going (${outs} in ${HOURS} h)`);
// (it waits for the timetable's trains, up to about 20 min at the worst, but that must not grow: the average of the
// last dozen trips stays under 10 min and no trip is more than 30 min late)
{ const last = lates.slice(-12), avg = last.reduce((a, b) => a + b, 0) / Math.max(1, last.length);
  ok(avg < 600 && Math.max(0, ...lates) < 1800, `the road freight does not fall further and further behind (last ${last.length} average ${Math.round(avg)} s, worst ${Math.max(0, ...lates)} s)`); }
for (const u of ops.units) {
  console.log(`  ${u.name.padEnd(28)} trips ${String(u.trips).padStart(3)}  longest wait ${Math.round(u.waitedFor)} s`);
  ok(u.trips >= HOURS * 3, `${u.name} keeps running`);
}
// every train makes a trip every hour after the first (none is ever jammed for long)
for (let h = 2; h < perHour.length; h++) ops.units.forEach((u, i) => ok(perHour[h][i] > perHour[h - 1][i], `${u.name} made a trip in hour ${h + 1}`));
ok(ops.errors.length === 0, 'nothing threw: ' + ops.errors.join(' | '));
// the same railway caught up the way the game does it on arrival (1 s steps, no drawing): nobody jammed
{
  const c = build2(); c.ops.catchUp(4 * 3600, 1); const a = c.ops.units.map((u) => u.trips); c.ops.catchUp(6 * 3600, 1);
  c.ops.units.forEach((u, i) => ok(u.trips > a[i], `caught up in 1 s steps: ${u.name} still running in hours 5-6 (${a[i]} -> ${u.trips})`));
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
