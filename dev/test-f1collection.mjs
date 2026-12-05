// dev/test-f1collection.mjs — the life-size F1 car catalogue and the homes they live at (src/f1collection.js), no game:
//   node dev/test-f1collection.mjs
import { F1_CARS, HOMES, createCollection, carById, FERRARI_PRICE, CAR_PRICE } from '../src/f1collection.js';
let failed = 0, passed = 0;
const ok = (c, what) => { if (c) passed++; else { failed++; console.log('FAIL: ' + what); } };
const mem = () => { const m = new Map(); return { get: (k) => m.get(k) ?? null, set: (k, v) => m.set(k, v), m }; };

ok(new Set(F1_CARS.map((c) => c.id)).size === F1_CARS.length, 'every car has its own id');
for (const id of ['rb22', 'vcarb03', 'f2004', 'sf25', 'sf26']) ok(!!carById(id), `the owner's ${id} is for sale`);
for (const t of ['McLaren', 'Ferrari', 'Red Bull', 'Mercedes', 'Aston Martin', 'Williams', 'Alpine', 'Haas', 'Racing Bulls', 'Audi', 'Cadillac']) ok(F1_CARS.some((c) => c.team === t && c.year === 2026), `a 2026 ${t}`);
ok(F1_CARS.filter((c) => c.classic).length >= 4, 'a few older Ferraris');
ok(F1_CARS.every((c) => c.price === (c.ferrari ? FERRARI_PRICE : CAR_PRICE)), 'Ferraris 100,000, the rest 50,000');
ok(carById('f2004').price === 100000 && carById('rb22').price === 50000, 'prices as the owner picked');
ok(F1_CARS.every((c) => c.build && (c.build.team || c.build.model)), 'every car can be built');
ok(Object.keys(HOMES).join() === 'durango,telluride,aspen,austin,vault', 'five places to send a car');

{
  const st = mem(), c = createCollection(st);
  const o = c.order('f2004', 'durango');
  ok(o && o.slot === 0 && c.orders.length === 1 && c.owns('f2004'), 'an order holds bay 0 and counts as owned');
  const o2 = c.order('sf26', 'durango');
  ok(o2.slot === 1, 'the next order takes the next bay');
  ok(c.deliver(o.n).home === 'durango' && c.cars.length === 1 && c.orders.length === 1, 'delivered: in the garage');
  const again = createCollection(st);
  ok(again.cars.length === 1 && again.orders.length === 1, 'saved and loaded again');
  ok(again.deliverAll().length === 1 && again.orders.length === 0 && again.at('durango').length === 2, 'after a reload, what was on the road arrives');
  for (let i = 0; i < 4; i++) ok(!!again.order('rb22', 'durango'), 'fill the garage ' + i);
  ok(again.order('rb22', 'durango') === null, 'a full garage takes no more');
  ok(again.order('rb22', 'austin').slot === 0, 'but the plaza does');
  ok(again.count('rb22') === 5, 'you can own more than one of a car');
  ok(again.order('nope', 'austin') === null && again.order('rb22', 'mars') === null, 'nothing unknown');
}
{
  const st = mem(); st.set('tcnm_f1cars', '{bad json');
  ok(createCollection(st).cars.length === 0, 'a broken save starts fresh');
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
