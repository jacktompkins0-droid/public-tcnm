// dev/test-supplychain.mjs — the supply chain rules (src/supplychain.js) on their own: node dev/test-supplychain.mjs
//
// What is checked: every material has a ship every day; a ship on time never empties a shelf; a late ship empties the
// shelves of what is made from its material from that night's delivery until its goods have really arrived, and not
// a minute longer; the Paddock Pass never waits; an online order waits for a late material and no longer; what you buy
// counts against the shelf until the next night delivery; the first days are calm; the plan is the same every time.
const S = await import('../src/supplychain.js');
const { createSupplyChain, recipeOf, shelfCount, MATERIAL_IDS, MATERIALS, WORKS, HOURS, SHIPS, refusalWords, fmtHour, fmtWhen } = S;

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log('FAIL: ' + what); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const tee = { id: 'tee', name: 'Team Shirt', emoji: '👕', look: 'shirt', price: 25, store: 'paddock' };
const car = { id: 'car', name: 'Mini F1 Car', emoji: '🏎️', look: 'f1', price: 40, store: 'f1hobby' };
const poster = { id: 'p', name: 'Poster', emoji: '🖼️', look: 'poster', price: 10, store: 'posters' };
const lego = { id: 'l', name: 'Brick Set', emoji: '🧱', look: 'legoset', price: 80, store: 'cota_lego' };
const eggs = { id: 'e', name: 'Eggs', emoji: '🥚', look: 'pack', price: 3, store: 'walmart_houston' };
const cola = { id: 'c', name: 'Cola', emoji: '🥤', look: 'can', price: 2, store: 'news' };
const nut = { id: 'n', name: 'Race-Used Wheel Nut', emoji: '🔩', look: 'can', price: 30, store: 'pitwall' };
const gummy = { id: 'g', name: 'Gummy Bears', emoji: '🍬', look: 'bag', price: 4, store: 'target' };
const choc = { id: 'ch', name: 'Hershey\'s Milk Chocolate', emoji: '🍫', look: 'pack', price: 3, store: 'walmart_houston' };
const jar = { id: 'j', name: 'Candy Jar · Mixed', emoji: '🫙', look: 'jar', price: 12, store: 'atx_candy' };
const cone = { id: 'co', name: 'Gabi Brigadeiro Chocolate Cone', emoji: '🍦', look: 'cone', price: 6, store: 'cota_gelato' };
const pass = { id: 'fs_paddock_pass', name: 'COTA Paddock Pass', emoji: '🎟️', look: 'card', price: 300, pass: true, store: 'fourseasons' };
const signed = { id: 's', name: 'Signed Photo', emoji: '🖊️', look: 'photo', price: 0, store: 'cota_autographs' };
const loungeCard = { id: 'fs_f1_lounge_card', name: 'F1 Lounge Card', emoji: '💳', look: 'card', price: 500, pass: true, store: 'fourseasons' };

// ---- recipes
ok(recipeOf(tee).works === 'threads' && recipeOf(tee).needs.join() === 'cotton', 'a shirt is made of cotton at the threads works');
ok(recipeOf(car).works === 'diecast' && recipeOf(car).needs.join() === 'metal,rubber', 'a model car needs metal and rubber');
ok(recipeOf(poster).needs.join() === 'paper' && recipeOf(poster).carrier === 'usps', 'a poster is paper, sent by USPS');
ok(recipeOf(lego).works === 'toys' && recipeOf(lego).carrier === 'fedex', 'a brick set is plastic, sent by FedEx');
ok(recipeOf(eggs).works === 'food' && recipeOf(cola).works === 'food', 'eggs and a can of cola are food');
ok(recipeOf(gummy).works === 'candy' && recipeOf(gummy).needs.join() === 'sugar,syrup,fruit', 'gummy bears are candy: sugar, corn syrup and fruit juice');
ok(recipeOf(choc).works === 'candy' && recipeOf(choc).needs.join() === 'sugar,cocoa,milk', 'a chocolate bar: sugar, cocoa and milk');
ok(recipeOf(jar).needs.length === 4 && recipeOf(jar).works === 'candy', 'a mixed candy jar needs four ingredients');
ok(recipeOf(cone).works === 'food', 'a chocolate ice cream cone is food, not candy');
ok(WORKS.candy.city === 'Las Vegas' && WORKS.candy.needs.every((m) => MATERIALS[m].to === 'Las Vegas' && MATERIALS[m].haul === 'train'), 'candy is made near Las Vegas and its ingredients go there by train');
ok(recipeOf(nut).works === 'diecast', 'a wheel nut in a can is metal, not food');
ok(recipeOf(pass).works === 'passes' && recipeOf(pass).needs.length === 0, 'the Paddock Pass is made in Aspen from nothing');
ok(recipeOf(loungeCard).needs.join() === 'paper', 'every other card needs paper');
ok(recipeOf(signed).exempt, 'a signed photo is not sold, so it is never out of stock');
ok(WORKS.passes.city === 'Aspen' && Object.values(WORKS).filter((w) => w.city === 'Houston').length === 5, 'five works in Houston, the pass office in Aspen');
ok(Object.values(WORKS).every((w) => w.needs.every((m) => MATERIALS[m])), 'every works needs real materials');
ok(shelfCount(pass) === Infinity && shelfCount(eggs) === 9 && shelfCount(lego) === 3, 'shelf counts by price; passes do not run out');

// ---- the ships
const C = createSupplyChain({ seed: 7 });
for (const m of MATERIAL_IDS) { const s = C.ship(m, 0); ok(!s.late && near(s.arr, MATERIALS[m].due) && s.atWorks < 24, `day 0: the ${m} ship is on time and at the works the same day`); }
ok(C.lateOn(0) === null && C.lateOn(2) === null && C.lateOn(4) === null, 'no ship is ever late on an even day (never two days running)');
let lateDays = 0, checked = 0;
for (let d = 0; d < 400; d++) {
  const L = C.lateOn(d);
  const lates = MATERIAL_IDS.map((m) => C.ship(m, d)).filter((s) => s.late);
  ok(new Set(lates.map((s) => s.id)).size === (L ? 1 : 0), `day ${d}: at most one late ship`);
  if (!L) { for (const m of MATERIAL_IDS) for (let h = 0; h < 48; h += 0.5) if (C.shortage(m, d * 24 + 24 + h) && !C.lateOn(d + 1) && !C.lateOn(d - 1)) { ok(false, `day ${d}: ${m} short with no late ship`); break; } continue; }
  lateDays++;
  for (const s of lates) {
  const T0 = (d + 1) * 24 + HOURS.nightArrive;
  ok(s.out && near(s.out[0], T0), `day ${d}: the shelves empty at the night delivery that came without it`);
  ok(s.atShops >= (d + 1) * 24 + 6 - 1e-6 && s.atShops <= (d + 1) * 24 + 16 + 1e-6, `day ${d}: the late goods are back between 6 AM and 4 PM next day (${fmtHour(s.atShops)})`);
  ok(near(s.out[1], s.arr + HOURS.unload + MATERIALS[s.m].haulH + HOURS.make + HOURS.van), `day ${d}: back on the shelf exactly when ship + unloading + haul + making + van are done`);
  ok(!C.shortage(s.m, T0 - 0.01) && C.shortage(s.m, T0) && C.shortage(s.m, s.out[1] - 0.01) && !C.shortage(s.m, s.out[1]), `day ${d}: out of stock from the empty van until the goods come in, not a minute longer`);
  ok(C.shortage(s.m, s.atWorks - 0.01, 'works') && !C.shortage(s.m, s.atWorks, 'works'), `day ${d}: the works can make it again the moment the material is at its door`);
  for (const m of MATERIAL_IDS) if (MATERIALS[m].shipId !== s.id) ok(!C.shortage(m, T0 + 1), `day ${d}: only that ship's goods are short, not ${m}`);
  checked++; }
}
ok(lateDays > 100 && lateDays < 180, `about one day in three has a late ship (${lateDays} of 400)`);
ok(checked > 0, 'late days were checked');
{ const A = createSupplyChain({ seed: 7 }), B = createSupplyChain({ seed: 8 }); let same = 0, diff = 0; for (let d = 1; d < 200; d += 2) { const a = A.lateOn(d), c = C.lateOn(d), b = B.lateOn(d); if (JSON.stringify(a) === JSON.stringify(c)) same++; if (JSON.stringify(a) !== JSON.stringify(b)) diff++; } ok(same === 100, 'the same seed gives the same late ships'); ok(diff > 30, 'another seed gives other late ships'); }

// ---- a shop on a late day
let d = 1; while (!C.lateOn(d)) d += 2;
const L0 = C.lateOn(d), L = { ...L0, m: MATERIAL_IDS.find((m) => MATERIALS[m].shipId === L0.id) }, s = C.ship(L.m, d);
const made = { cotton: tee, paper: poster, metal: car, rubber: car, plastic: lego, food: eggs, sugar: gummy, syrup: gummy, cocoa: choc, milk: choc, fruit: gummy }[L.m];
const other = L.m === 'cotton' ? lego : tee;
const mid = (s.out[0] + s.out[1]) / 2;
{ const st = C.itemStatus(made, mid); ok(!st.ok && st.why === 'material' && st.material === L.m && near(st.backAt, s.out[1]), 'a thing made of the late material is out of stock, and the shop knows when it is back');
  const w = refusalWords(made, st, mid); ok(/OUT OF STOCK/.test(w) && w.includes(s.name) && w.includes(L.why), 'the shop says which ship is late and why'); }
ok(C.itemStatus(other, mid).ok, 'a thing made of something else is still on the shelf');
ok(C.itemStatus(pass, mid).ok && C.itemStatus(signed, mid).ok, 'the Paddock Pass and things not sold are never out of stock');
ok(C.itemStatus(made, s.out[1] + 0.01).ok, 'it is back the moment the goods arrive');
// the board
{ const b = C.board(mid).find((x) => x.m === L.m); ok(b.short && near(b.backAt, s.out[1]) && b.ship.late, 'the board shows the shortage and the late ship'); }
{ const b = C.board(10); ok(b.length === MATERIAL_IDS.length && b.find((x) => x.m === 'cotton').state === 'delivered' && b.find((x) => x.m === 'plastic').state === 'unloading' && b.find((x) => x.m === 'cocoa').state === 'at sea', 'the board at 10 AM on day 0: cotton delivered, plastic unloading, cocoa at sea'); }

// ---- buying the last one
{ const T = 3 * 24 + 12; let n = 0; while (C.itemStatus(lego, T, n).ok) n++; ok(n === 3, 'three brick sets, then sold out');
  const st = C.itemStatus(lego, T, n); ok(st.why === 'soldout' && near(st.backAt, 4 * 24 + HOURS.nightArrive), 'sold out until tonight\'s van at 2 AM');
  ok(C.nightOf(T) === 3 && C.nightOf(4 * 24 + 2.01) === 4 && C.nightOf(4 * 24 + 1.9) === 3, 'the night delivery number changes at 2 AM');
  ok(/SOLD OUT/.test(refusalWords(lego, st, T)), 'the shop says sold out'); }

// ---- online orders
{ const p = C.orderPlan(tee, 5); ok(near(p.wait, 0) && near(p.arrive - 5, 1 / 3), 'an order with the material in is at the door in 20 game minutes');
  const dryT = (s.dry[0] + s.atWorks) / 2, q = C.orderPlan(made, dryT);
  ok(q.wait > 0 && near(q.start, s.atWorks) && q.waitFor.material === L.m && near(q.arrive, s.atWorks + 1 / 3), 'an order for something short waits for the material to reach the works, then takes the usual time');
  ok(near(C.orderPlan(pass, dryT).wait, 0), 'the Paddock Pass never waits');
  ok(near(C.orderPlan(other, dryT).wait, 0), 'an order made of something else does not wait'); }

// ---- ships, hauls and the night vans, as the dock draws them
{ const at = C.ships(MATERIALS.cotton.due + 1); ok(at.some((x) => x.m === 'cotton' && x.phase === 'berthed'), 'the cotton ship is at its berth an hour after it is due');
  ok(C.ships(MATERIALS.cotton.due - 0.3).some((x) => x.m === 'cotton' && x.phase === 'coming' && x.k > 0 && x.k < 1), 'and coming in before that');
  let most = 0; for (let T = 0; T < 24 * 40; T += 0.25) most = Math.max(most, C.ships(T).filter((x) => x.phase === 'berthed').length);
  ok(most >= 2 && most <= 3, `never more than three ships at the quay at once (${most})`);
  const h = C.hauls(MATERIALS.metal.due + HOURS.unload + 0.5); ok(h.length >= 1 && h.find((x) => x.m === 'metal').mode === 'train', 'the metal goes on by train');
  ok(C.hauls(MATERIALS.cotton.due + HOURS.unload + 0.5).find((x) => x.m === 'cotton').mode === 'tesla' && MATERIALS.rubber.haul === 'diesel', 'cotton on a Tesla Semi, rubber on a diesel truck');
  ok(C.nightRun(24 + 1.5) && near(C.nightRun(24 + 1.5).k, 0.5) && !C.nightRun(24 + 3) && !C.nightRun(24 + 0.5), 'the night vans are out between 1 and 2 AM');
  const nr = C.nightRun((d + 1) * 24 + 1.5); ok(nr.missing.length >= 1 && nr.missing.every((m) => MATERIALS[m].shipId === L0.id), 'the night vans after a late ship come without that material'); }

// ---- the Ferrari Warehouse near San Antonio: all Ferrari merch goes through it (the owner, 9 Dec 2026)
{ const fcap = { id: 'fc', name: 'Ferrari Cap', emoji: '🧢', look: 'cap', price: 30, store: 'paddock' }, fcar = { id: 'fm', name: 'SF-26 Model', sub: 'Scuderia Ferrari', emoji: '🏎️', look: 'f1', price: 60, store: 'x' };
  const fmeal = { id: 'fd', name: 'Ferrari Lounge dinner', emoji: '🍝', look: 'plate', price: 60, store: 'ferrari_lounge' }, fcard = { id: 'fk', name: 'Ferrari UniCredit Card', look: 'card', price: 5, card: true };
  ok(recipeOf(fcap).hub === 'ferrari' && recipeOf(fcap).works === 'threads' && recipeOf(fcar).hub === 'ferrari' && recipeOf({ ...tee, store: 'ferrari_online' }).hub === 'ferrari', 'Ferrari merch (by name, note or store) goes through the Ferrari Warehouse');
  ok(recipeOf(tee).hub === null && recipeOf(car).hub === null && recipeOf(fmeal).hub === null && recipeOf(fcard).hub === null && recipeOf({ ...fcap, price: 0 }).hub === null, 'other things, fresh food, cards and free things do not');
  ok(S.HUBS.ferrari.city === 'San Antonio', 'the Ferrari Warehouse is at San Antonio');
  const p = C.orderPlan(fcap, 5), q = C.orderPlan(tee, 5); ok(near(p.arrive - q.arrive, HOURS.orderHub) && near(p.hubAt, 5 + HOURS.orderMake + HOURS.orderHub) && q.hubAt === null, 'a Ferrari order takes the hub\'s leg longer');
  // a late cotton ship: the Ferrari cap is out as long as the plain shirt, and half an hour more
  let dd = 1; while (!C.ship('cotton', dd).late) dd += 2;
  const sc = C.ship('cotton', dd), end = sc.out[1];
  ok(!C.itemStatus(fcap, end - 0.01).ok && !C.itemStatus(tee, end - 0.01).ok && C.itemStatus(tee, end + 0.01).ok && !C.itemStatus(fcap, end + HOURS.hub - 0.01).ok && C.itemStatus(fcap, end + HOURS.hub + 0.01).ok, 'late Ferrari merch is back half an hour after the rest');
  ok(C.itemStatus(fcap, sc.out[0] - 0.01).ok && near(C.itemStatus(fcap, end).backAt, end + HOURS.hub), 'and not out a minute early');
  ok(/Ferrari Warehouse at San Antonio/.test(refusalWords(fcap, C.itemStatus(fcap, end - 0.01), end - 0.01)) && !/Ferrari Warehouse/.test(refusalWords(tee, C.itemStatus(tee, end - 0.01), end - 0.01)), 'the shop says it comes through the Ferrari Warehouse'); }

// ---- the Alpine Warehouse near Aspen: all Alpine merch goes through it (the owner, 11 Dec 2026)
{ const ajk = { id: 'aj', name: 'Alpine Suite Jacket', emoji: '🧥', look: 'teamjacket', price: 95, store: 'alpine_suite' }, abtl = { id: 'ab', name: 'Alpine Suite Water Bottle', emoji: '🧴', look: 'bottle', price: 18, store: 'alpine_suite', notFood: true };
  const apk = { id: 'ap', name: 'A526 Alpine Peaks 1:18', emoji: '🏎️', look: 'f1', price: 90, store: 'x', o: { model: 'alpinepeaks' } }, ahat = { id: 'ah', name: 'Alpine Cowboy Hat', emoji: '🤠', look: 'cowboy', price: 40, store: 'x', sub: 'Alpine' };
  const air = { id: 'aa', name: 'Alpine Air jet', emoji: '✈️', look: 'plane', price: 40, store: 'planes_aspen' }, water = { id: 'aw', name: 'Bottle of water', emoji: '💧', look: 'bottle', price: 3, store: 'x' };
  ok([ajk, abtl, apk, ahat].every((x) => recipeOf(x).hub === 'alpine') && recipeOf({ ...tee, store: 'alpine_online' }).hub === 'alpine', 'Alpine merch (by name, note, store or the Peaks model) goes through the Alpine Warehouse');
  ok(recipeOf(abtl).works === 'toys' && recipeOf(water).works === 'food', 'an empty water bottle is made at the toy works; a bottle of water is still food');
  ok(recipeOf(air).hub === null && recipeOf({ ...ajk, name: 'Scuderia Ferrari Jacket', store: 'x' }).hub === 'ferrari', 'Alpine Air jets do not, and Ferrari stays Ferrari');
  ok(S.HUBS.alpine.city === 'Aspen', 'the Alpine Warehouse is at Aspen');
  const p = C.orderPlan(ajk, 5), q = C.orderPlan(tee, 5); ok(near(p.arrive - q.arrive, HOURS.orderHub), 'an Alpine order takes the hub\'s leg longer');
  let dd = 1; while (!C.ship('cotton', dd).late) dd += 2;
  const end = C.ship('cotton', dd).out[1];
  ok(/Alpine Warehouse at Aspen/.test(refusalWords(ajk, C.itemStatus(ajk, end - 0.01), end - 0.01)), 'the shop says it comes through the Alpine Warehouse'); }

ok(fmtHour(15.5) === '3:30 PM' && fmtHour(24) === '12:00 AM' && fmtWhen(24 + 9.25, 20) === 'tomorrow at 9:15 AM' && fmtWhen(21, 20) === '9:00 PM', 'times read as a clock');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
