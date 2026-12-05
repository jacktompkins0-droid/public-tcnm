// node dev/test-train-couple.mjs — coupling and uncoupling a train that has the physics switched on.
//
// The bug this guards (docs/ds-trains-disappearing.md): a train near the player keeps one number per car for the
// physics (slack, lean, bounce). The Durango & Silverton's dispatcher couples cars on by putting them in the
// train's list and laying it out again; the old lists were too short, so every added car was placed at "not a
// number" and was not drawn. Ten coaches stood invisible behind their engine on the Durango yard lead.
//
// src/train.js imports three.js by its bare name, which the browser maps in index.html; here a two-line loader
// points it at lib/three.module.js.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const three = pathToFileURL(path.join(root, 'lib', 'three.module.js')).href;
register('data:text/javascript,' + encodeURIComponent(
  `export async function resolve(spec, ctx, next) { return spec === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : next(spec, ctx); }`));
const THREE = await import(three);
const { Train } = await import('../src/train.js');
const { PHYS } = await import('../src/trainphysics.js');

// a straight, level, dead-end track 3 km long
const track = {
  name: 'test', open: true, L: 3000,
  posAt(s, out) { return out.set(s, 0, 0); },
  tanAt(s, out) { return out.set(1, 0, 0); },
};
const car = (length, extra = {}) => ({ group: new THREE.Group(), wheels: [], length, bogieSpacing: length * 0.6, topY: 3.5, ...extra });
const engine = () => [car(12, { isLoco: true, isSteam: true }), car(7)];
const coaches = (n) => Array.from({ length: n }, () => car(11, { interior: {} }));
const lost = (tr) => tr.cars.filter((c) => { const p = c.group.position, r = c.group.rotation; return !Number.isFinite(p.x + p.y + p.z + r.x + r.y + r.z); }).length;
// lay a train out again after its list of cars was changed: exactly what relayout() in src/dsops.js does
const relayout = (tr) => {
  tr.carOffsets = []; let off = 0;
  for (const c of tr.cars) { tr.carOffsets.push(off + c.length / 2); off += c.length + 1; }
  tr.length = off - 1; tr.place();
};
// run a train the way the dispatcher does: it sets the speed and calls update()
const run = (tr, v, secs, near) => { tr.physOn = near; tr.v = v; for (let t = 0; t < secs; t += 0.1) tr.update(0.1); tr.v = 0; };
const ok = (name, fn) => { fn(); console.log('ok  ' + name); };
// (an unfixed train.js would also print its "has no position" warning: keep the test's own output readable)
const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
PHYS.mode = 'realistic';

ok('an engine that ran near the player, then had ten coaches coupled on: every car has a position', () => {
  const tr = new Train('No. 473', track, engine(), 1500, { maxSpeed: 16 });
  run(tr, 5, 10, true);                                   // out of its stall onto the lead, the player watching
  assert.equal(tr.fx.back.length, 2, 'the physics made its per-car lists for two vehicles');
  tr.cars = [...tr.cars, ...coaches(10)];                 // dsops.js couple()
  quiet(() => relayout(tr));
  assert.equal(lost(tr), 0, 'no car is at "not a number"');
  assert.equal(tr.fx.back.length, 12, 'the per-car lists were made again for twelve vehicles');
  // the coaches stand in a row behind the tender, 12 m apart centre to centre
  const xs = tr.cars.map((c) => c.group.position.x);
  for (let i = 3; i < xs.length; i++) assert.ok(Math.abs((xs[i - 1] - xs[i]) - 12) < 1e-6, `coach ${i} is 12 m behind the one in front`);
});

ok('it stays whole while it stands, when it runs far from the player, and when it runs near again', () => {
  const tr = new Train('No. 473', track, engine(), 1500, { maxSpeed: 16 });
  run(tr, 5, 10, true);
  tr.cars = [...tr.cars, ...coaches(10)];
  quiet(() => relayout(tr));
  for (let i = 0; i < 50; i++) tr.place();                // standing on the lead
  assert.equal(lost(tr), 0);
  run(tr, 8, 20, false);                                  // away up the line, nobody near
  assert.equal(lost(tr), 0);
  run(tr, 8, 20, true);                                   // and past the player
  assert.equal(lost(tr), 0);
  assert.equal(tr.fx.back.length, tr.cars.length);
});

ok('cars cut off, then others coupled on, with no run in between (the yard does this)', () => {
  const tr = new Train('Diesel 101', track, [car(14, { isLoco: true }), ...coaches(10)], 1500, { maxSpeed: 16 });
  run(tr, 5, 10, true);
  assert.equal(tr.fx.back.length, 11);
  tr.cars = tr.cars.slice(0, 1); quiet(() => relayout(tr));                    // split(): the engine alone
  assert.equal(lost(tr), 0);
  tr.cars = [...tr.cars, ...coaches(10), car(9, { isLoco: true })]; quiet(() => relayout(tr));   // couple(): coaches and the switcher
  assert.equal(lost(tr), 0);
  tr.cars = tr.cars.slice(0, 11); quiet(() => relayout(tr));                   // split(): the switcher off again, back to eleven
  assert.equal(lost(tr), 0);
  run(tr, 6, 5, true);                                                         // …and it must still run (the lists are the right size)
  assert.equal(lost(tr), 0);
  assert.equal(tr.fx.back.length, 11);
});

ok('the game\'s own coupling (addCar, prependCars, removeLastCar) on a train with the physics on', () => {
  const tr = new Train('Local', track, [car(14, { isLoco: true }), car(9)], 1500, { maxSpeed: 16 });
  run(tr, 5, 10, true);
  quiet(() => tr.addCar(car(9)));
  assert.equal(lost(tr), 0, 'after addCar');
  quiet(() => tr.prependCars([car(9), car(9)]));
  assert.equal(lost(tr), 0, 'after prependCars');
  tr.removeLastCar(); quiet(() => tr.place());
  assert.equal(lost(tr), 0, 'after removeLastCar');
  run(tr, 5, 5, true);
  assert.equal(lost(tr), 0);
});

ok('Simple physics: nothing changes (no per-car lists are ever made)', () => {
  PHYS.mode = 'simple';
  const tr = new Train('No. 481', track, engine(), 1500, { maxSpeed: 16 });
  run(tr, 5, 10, true);
  assert.equal(tr.fx, null);
  tr.cars = [...tr.cars, ...coaches(10)]; relayout(tr);
  assert.equal(lost(tr), 0);
  PHYS.mode = 'realistic';
});

console.log('all passed');
