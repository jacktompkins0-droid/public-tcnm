// dev/test-cargo.mjs — the cargo airport rules (src/cargorules.js) and how imports go through the supply chain:
//   node dev/test-cargo.mjs
//
// What is checked: each of the three cargo airports gets 150 freighters a day, landing one after the other; DHL brings most
// and FedEx and GOFO a few; a stand never holds two planes; no take-off rolls while a plane is landing; a truck dock never
// holds two trucks; some posters, die-casts and model trains are flown in (never Ferrari things, cards or passes); an
// imported thing needs no material and its order goes freighter -> cargo hall -> truck -> delivery center -> van, in that
// order; the delivery centers' trucks and vans are timed the same way every time.
const R = await import('../src/cargorules.js');
const S = await import('../src/supplychain.js');
const RT = await import('../src/route.js');

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log('FAIL: ' + what); } };

ok(R.CARGO_IDS.length === 3 && RT.CARGO_AIRPORTS.every((a) => R.CARGO_SITES[a.id]), 'three cargo airports, each with its rules');
ok(['Austin', 'Houston', 'Las Vegas'].every((c) => RT.CARGO_AIRPORTS.some((a) => a.city === c)), 'one near Austin, one near Houston, one near Las Vegas');
for (const id of R.CARGO_IDS) for (const m of R.CARGO_SITES[id].mats) ok(!!S.MATERIALS[m], `${id}: ${m} is a real material`);

// ---- the flights
for (const id of R.CARGO_IDS) {
  let n = 0; const by = { dhl: 0, fedex: 0, gofo: 0 };
  for (let d = 0; d < 7; d++) {
    const day = R.flightsOn(id, d);
    ok(day.length === 150, `${id} day ${d}: 150 freighters land`);
    ok(day.every((f, i) => i === 0 || f.land > day[i - 1].land + 0.1), `${id} day ${d}: one after the other, about ten minutes apart`);
    ok(day.every((f) => f.land >= d * 24 - 0.01 && f.land < (d + 1) * 24 + 0.01), `${id} day ${d}: all land that day`);
    for (const f of day) { by[f.carrier]++; n++; }
  }
  ok(by.dhl / n > 0.6 && by.fedex > 0 && by.gofo > 0 && by.fedex / n < 0.25 && by.gofo / n < 0.25, `${id}: mainly DHL, a few FedEx and GOFO (${JSON.stringify(by)})`);
  // the stands: no two planes on one at once (from turning onto its line to a third of the way along the lane after the push-back)
  const all = [0, 1, 2, 3].flatMap((d) => R.flightsOn(id, d));
  let clash = 0;
  for (let s = 0; s < R.STANDS; s++) {
    const on = all.filter((f) => f.stand === s).map((f) => [f.land + R.TURN.roll + R.TURN.taxiIn * 0.5, f.offStand + R.TURN.push + R.TURN.taxiOut / 3]).sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < on.length; i++) if (on[i][0] < on[i - 1][1]) clash++;
  }
  ok(clash === 0, `${id}: a stand never holds two freighters (${clash} clashes)`);
  // the runway: no take-off roll while a plane is rolling out after landing
  let rw = 0;
  for (const f of all) for (const g of all) if (Math.abs(g.land - f.rollStart) < 1) {
    const a0 = f.rollStart, a1 = f.rollStart + R.TURN.takeoff, b0 = g.land, b1 = g.land + R.TURN.roll;
    if (a0 < b1 && b0 < a1) rw++;
  }
  ok(rw === 0, `${id}: take-offs fall between landings (${rw} on the runway together)`);
  // flightAt: the planes in sight, never more on the stands than there are stands
  let maxStand = 0, maxSeen = 0;
  for (let T = 30; T < 54; T += 0.05) { const fl = R.flightAt(id, T); maxSeen = Math.max(maxSeen, fl.length); maxStand = Math.max(maxStand, fl.filter((f) => f.phase === 'stand').length); }
  ok(maxStand <= R.STANDS && maxStand >= 7, `${id}: the stands are busy (${maxStand} of ${R.STANDS} at most)`);
  ok(maxSeen < 30, `${id}: a sensible number of planes in sight at once (${maxSeen})`);
  // the trucks: one at a time at each dock
  let dockClash = 0, seenTrucks = 0;
  for (let T = 30; T < 40; T += 0.01) { const tr = R.trucksAt(id, T); seenTrucks = Math.max(seenTrucks, tr.length); const docks = tr.map((t) => t.dock); if (new Set(docks).size !== docks.length) dockClash++; }
  ok(dockClash === 0, `${id}: a truck dock never holds two trucks`);
  ok(seenTrucks >= 15, `${id}: lots of trucks being loaded (${seenTrucks} at once)`);
}
ok(JSON.stringify(R.flightsOn('cargo_vegas', 5).slice(0, 5)) === JSON.stringify(R.flightsOn('cargo_vegas', 5).slice(0, 5)), 'the flights are the same every time');

// ---- what is flown in
const mk = (look, k, extra = {}) => ({ id: `${look}_test_${k}`, name: `Test ${look} ${k}`, look, price: 20, ...extra });
for (const look of ['poster', 'f1', 'roadmodel', 'loco']) {
  const items = Array.from({ length: 200 }, (_, k) => mk(look, k)), imp = items.filter((x) => R.importOf(x));
  ok(imp.length > 20 && imp.length < 160, `some ${look} things are flown in, not all (${imp.length} of 200)`);
}
ok(Array.from({ length: 200 }, (_, k) => mk('f1', k, { name: 'Ferrari SF-26 model ' + k })).every((x) => !R.importOf(x)), 'Ferrari things are never flown in (they go through the Ferrari Warehouse)');
ok(Array.from({ length: 100 }, (_, k) => mk('poster', k, { card: true })).every((x) => !R.importOf(x)), 'cards are never flown in');
ok(Array.from({ length: 100 }, (_, k) => mk('candy', k)).every((x) => !R.importOf(x)), 'sweets are never flown in');
ok(!R.importOf(mk('poster', 1, { price: 0 })), 'free things are never flown in');
const imp1 = Array.from({ length: 200 }, (_, k) => mk('loco', k)).find((x) => R.importOf(x));
ok(JSON.stringify(R.importOf(imp1)) === JSON.stringify(R.importOf({ ...imp1 })), 'the same thing is always flown in the same way');
const vegasItem = Array.from({ length: 200 }, (_, k) => mk('poster', k, { store: 'vegas_strip' })).find((x) => R.importOf(x));
ok(R.importOf(vegasItem).airport === 'cargo_vegas' && R.importOf(vegasItem).center === 'vegas', 'a thing sold in Las Vegas lands at the Las Vegas cargo airport and goes to its delivery center');

// the supply chain: an imported thing needs no material, and the order runs in order
const r = S.recipeOf(imp1);
ok(r.import && r.needs.length === 0 && !r.hub, 'an imported thing needs no material from the ships');
const ip = R.importPlan(imp1, 30.2);
ok(ip.flight && ip.flight.carrier === ip.carrier && ip.land > 30.2, 'it comes on the next freighter of its carrier');
ok(ip.land < ip.hallOut && ip.hallOut < ip.atCenter && ip.atCenter < ip.arrive, 'freighter, cargo hall, truck, delivery center, van: in that order');
ok(ip.arrive - 30.2 < 8, `it arrives the same day (${(ip.arrive - 30.2).toFixed(1)} h)`);
ok(/Made in .+ flown from .+ by (DHL|FedEx|GOFO) to the .+ Air Cargo Center · on to the .+ Delivery Center/.test(R.importWords(R.importOf(imp1))), 'the words say where it was made and how it comes');

// ---- the delivery centers
ok(RT.DELIVERY_CENTERS.map((c) => c.city).sort().join() === 'Austin,Houston,Las Vegas,San Antonio', 'a delivery center outside each big city');
ok(RT.DELIVERY_CENTERS.every((c) => R.CENTER_FROM[c.id] && R.DESTS[c.id] && R.DESTS[c.id].kind === 'center'), 'each is fed by a cargo airport');
for (const c of RT.DELIVERY_CENTERS) {
  let clash = 0, maxT = 0, maxV = 0;
  for (let T = 30; T < 36; T += 0.005) { const tr = R.centerTrucksAt(c.id, T), d = tr.map((t) => t.dock); if (new Set(d).size !== d.length) clash++; maxT = Math.max(maxT, tr.length); maxV = Math.max(maxV, R.centerVansAt(c.id, T).length); }
  ok(clash === 0 && maxT >= 2, `${c.id}: trucks unload at its docks one at a time (${maxT} at once at most)`);
  ok(maxV >= 2 && maxV <= 10, `${c.id}: vans coming and going all day (${maxV} at once at most)`);
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
