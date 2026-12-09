// dev/test-amazon.mjs — the Amazon rules (src/amazonrules.js) on their own: node dev/test-amazon.mjs
//
// What is checked: every listing has a seller who sends it to a real fulfillment center; only things with at least one on a
// shelf are listed; a seller's truck tops the shelves up, never past the cap; when the works that makes a thing is out of a
// material that seller's truck does not come; an order takes things off the shelves (nearest fulfillment center first),
// cannot take more than there is, and plans every step in order; a mystery box always holds one of the twelve cars and the
// same order gives the same car; parcels are due once, at their delivery time; the plan is the same every time.
const A = await import('../src/amazonrules.js');
const S = await import('../src/supplychain.js');
const { createAmazon, CATALOG, SELLERS, FCS, FC_IDS, STATIONS, BY_ID, MYSTERY_CARS, madeOf, stationFor, CATS } = A;

let failed = 0, passed = 0;
const ok = (cond, what) => { if (cond) passed++; else { failed++; console.log('FAIL: ' + what); } };

// ---- the catalogue
const cats = new Set(CATALOG.map((x) => x.cat));
for (const [c] of CATS.slice(1)) ok(cats.has(c), `there is something in the ${c} department`);
ok(new Set(CATALOG.map((x) => x.id)).size === CATALOG.length, 'every listing has its own id');
ok(CATALOG.every((x) => SELLERS[x.seller] && Object.keys(SELLERS[x.seller].fcs).every((f) => FCS[f])), 'every seller sends to a real fulfillment center');
ok(CATALOG.every((x) => x.price > 0 && x.look && x.emoji && x.name), 'every listing has a price, a look, an emoji and a name');
ok(CATALOG.every((x) => S.WORKS[madeOf(x).works] && madeOf(x).needs.every((m) => S.MATERIALS[m])), 'every listing is made at a works from real materials');
ok(madeOf(BY_ID.amz_copy_paper_500_sheets).needs.join() === 'paper' && madeOf(BY_ID.amz_desk_stapler).needs.join() === 'metal', 'copy paper is paper, a stapler is steel');
ok(CATALOG.filter((x) => x.cat === 'helmets').every((x) => x.look === 'helmet' && x.wearable), 'every helmet is one you can wear');
ok(CATALOG.some((x) => x.o && x.o.era === 'f2') && CATALOG.some((x) => x.o && x.o.era === 'f3') && CATALOG.some((x) => x.look === 'gt3'), 'F2, F3 and GT3 die-casts are sold');
ok(MYSTERY_CARS.length === 12 && MYSTERY_CARS.every((x) => x.hidden && BY_ID[x.id]), 'twelve mystery cars, never listed on their own');
ok(Object.values(FCS).map((f) => f.city).sort().join() === 'Las Vegas,New Braunfels', 'two fulfillment centers: New Braunfels and Las Vegas');
ok(stationFor(1950, 670) === 'dau1' && stationFor(420, 1100) === 'dsa1', 'Austin is served from DAU1, San Antonio from DSA1');

// ---- the shelves
const mem = {}; const store = { load: () => mem.s, save: (s) => { mem.s = JSON.parse(JSON.stringify(s)); } };
const Z = createAmazon({ seed: 5, ...store });
Z.advance(0);
const listed0 = Z.listed(), waiting0 = Z.waiting(0);
ok(listed0.length > 20 && waiting0.length > 0, `most things are listed at the start (${listed0.length}), a few are not sent in yet (${waiting0.length})`);
ok(listed0.every((x) => Z.total(x.id) >= 1), 'only things with at least one on a shelf are listed');
ok(waiting0.every((w) => Z.total(w.item.id) === 0 && w.next != null), 'a thing not sent in yet is not listed, and its seller\'s next truck is known');
const w = waiting0[0];
Z.advance(w.next + 0.01);
ok(Z.total(w.item.id) > 0 && Z.listed().includes(w.item), `${w.item.name} is listed once its seller's truck has come`);
// a truck never fills past the cap
Z.advance(24 * 6);
ok(CATALOG.every((x) => FC_IDS.every((f) => Z.stock(x.id)[f] <= SELLERS[x.seller].cap)), 'no shelf holds more than its cap');
ok(CATALOG.every((x) => FC_IDS.every((f) => SELLERS[x.seller].fcs[f] != null || Z.stock(x.id)[f] === 0)), 'a thing is only in the fulfillment centers its seller sends to');

// a works out of a material: that seller's truck does not come
const chain = { shortage: (m, T, where) => (m === 'paper' && where === 'works' && T > 48 && T < 72 ? { id: 'crane', name: 'MV Paper Crane' } : null) };
const Y = createAmazon({ seed: 9, chain });
Y.advance(47); for (const x of CATALOG.filter((q) => q.seller === 'posters')) Y.restock(x.id, 'sat1', 0);
Y.advance(71);
ok(CATALOG.filter((q) => q.seller === 'posters').every((x) => Y.total(x.id) === 0), 'no paper at the print house: no poster truck, the posters stay unlisted');
ok(Y.held().some((h) => h.seller === 'posters' && h.material === 'paper'), 'the missed truck is written down with its material');
Y.advance(24 * 3 + 12);
ok(CATALOG.filter((q) => q.seller === 'posters').every((x) => Y.total(x.id) > 0), 'the next day\'s truck brings the posters back');

// ---- orders
const X = createAmazon({ seed: 11 });
X.advance(30);
const lego = CATALOG.find((x) => x.cat === 'lego');
X.restock(lego.id, 'sat1', 2); X.restock(lego.id, 'las1', 3);
const no = X.order([{ id: lego.id, qty: 6 }], { home: 'fourseasons', name: 'Four Seasons', station: 'dau1' }, 30);
ok(!no.ok && /left/.test(no.why), 'you cannot order more than there is');
const r = X.order([{ id: lego.id, qty: 4 }], { home: 'fourseasons', name: 'Four Seasons', station: 'dau1' }, 30);
ok(r.ok && X.stock(lego.id).sat1 === 0 && X.stock(lego.id).las1 === 1, 'an order empties the nearest fulfillment center first, then the other');
ok(r.ok && r.order.parcels.length === 2, 'one parcel from each fulfillment center');
for (const p of r.order.parcels) { const s = p.steps; ok(s.ordered < s.packed && s.packed < s.leave && s.leave < s.atStation && s.atStation < s.out && s.out < s.delivered, `the ${p.fc} parcel's steps come in order`); }
const [pS, pL] = [r.order.parcels.find((p) => p.fc === 'sat1'), r.order.parcels.find((p) => p.fc === 'las1')];
ok(pS.steps.delivered < pL.steps.delivered, 'the parcel from New Braunfels comes to Austin before the one from Las Vegas');
ok(X.track(pS, pS.steps.out + 0.01, r.order).step === 'out' && X.track(pS, pS.steps.delivered, r.order).step === 'delivered', 'tracking says out for delivery, then delivered');
ok(X.due(pS.steps.delivered - 0.01).length === 0 && X.due(pS.steps.delivered).length === 1, 'a parcel is due at its delivery time');
const key = X.due(pS.steps.delivered)[0].key; X.handed(key);
ok(X.due(pS.steps.delivered + 1).length === 0, 'a parcel handed over is not due again');
// mystery boxes
const myst = BY_ID.amz_hot_wheels_f1_mystery_car;
const picks = [];
for (let i = 0; i < 40; i++) { X.restock(myst.id, 'las1', 2); const q = X.order([{ id: myst.id, qty: 1 }], { home: 'fourseasons', name: 'Four Seasons', station: 'dau1' }, 40 + i); picks.push(q.order.parcels[0].items[0].id); }
ok(picks.every((id) => MYSTERY_CARS.some((m) => m.id === id)), 'a mystery box always holds one of the twelve cars');
ok(new Set(picks).size >= 6, `mystery boxes hold different cars (${new Set(picks).size} kinds in 40)`);
const X2 = createAmazon({ seed: 11 }); X2.advance(30); X2.restock(lego.id, 'sat1', 2); X2.restock(lego.id, 'las1', 3); X2.order([{ id: lego.id, qty: 4 }], { home: 'fourseasons', name: 'Four Seasons', station: 'dau1' }, 30);
const picks2 = []; for (let i = 0; i < 40; i++) { X2.restock(myst.id, 'las1', 2); picks2.push(X2.order([{ id: myst.id, qty: 1 }], { home: 'fourseasons', name: 'F', station: 'dau1' }, 40 + i).order.parcels[0].items[0].id); }
ok(picks.join() === picks2.join(), 'the same orders give the same mystery cars (seeded, never Math.random)');
// saved and loaded
const Z2 = createAmazon({ seed: 5, ...store });
ok(Z2.state().T === Z.state().T && JSON.stringify(Z2.state().stock) === JSON.stringify(Z.state().stock), 'the shelves and the clock are saved and loaded');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
