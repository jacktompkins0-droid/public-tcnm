// node dev/test-turboattacks.mjs — the Turbo Attacks trading cards (src/turboattacks.js): the set, the packs, the
// sections-of-ten keep/archive sorting, and that a 1000-card case opens fast.
import { CARDS, CARD, PACKS, TIERS, openPack, createCollection, rankOf, RARE_RANK, rareSummary, SECTION, chaseCards } from '../src/turboattacks.js';
import { TEAMS } from '../src/cotarace.js';
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
// the set
const drivers = TEAMS.flatMap((t) => t.drivers.map((d) => d[1]));
for (const code of drivers) ok(CARDS.some((c) => c.kind === 'driver' && c.code === code && c.tier === 'common'), 'driver card ' + code);
for (const t of TEAMS) ok(CARDS.some((c) => c.kind === 'car' && c.team === t.name), 'car card ' + t.name);
ok(new Set(CARDS.map((c) => c.id)).size === CARDS.length, 'ids unique');
ok(CARDS.every((c, i) => c.no === i + 1), 'numbered 1..N');
ok(Math.abs(Object.values(TIERS).reduce((p, q) => p + q.odds, 0) - 1) < 1e-9, 'odds add to 1');
ok(PACKS.map((p) => p.size).join() === '11,22,50,100,1000', 'pack sizes');
ok(CARDS.some((c) => c.kind === 'pit' && c.tier === 'ultra' && c.name === '1.80s'), 'world record pit card');
ok(CARDS.filter((c) => c.kind === 'pit').length >= 8, 'pit stop cards');
ok(CARDS.filter((c) => c.kind === 'head').length >= 11, 'a team head for every squad');
ok(CARDS.some((c) => c.kind === 'stat' && c.code === 'LEC' && c.sheet === 'career'), 'leclerc career sheet');
ok(CARDS.some((c) => c.kind === 'driver' && c.code === 'ANT' && c.wins === 10), 'antonelli 2026 wins on the card');
ok(chaseCards().length > 80, 'a long chase list');
// packs
for (const p of PACKS) { const r = openPack(p.size, 7); ok(r.cards.length === p.size, 'size ' + p.size); ok(r.cards.every((id) => CARD[id]), 'real ids ' + p.size); }
ok(JSON.stringify(openPack(50, 3)) === JSON.stringify(openPack(50, 3)), 'same seed same pack');
ok(JSON.stringify(openPack(50, 3)) !== JSON.stringify(openPack(50, 4)), 'other seed other pack');
const big = openPack(1000, 99); ok(big.cards.every((id, i) => i === 0 || rankOf(big.cards[i - 1]) >= rankOf(id)), 'rarest first');
let t0 = performance.now(); for (let i = 0; i < 20; i++) openPack(1000, i); const ms = (performance.now() - t0) / 20;
ok(ms < 20, '1000-pack opens in ' + ms.toFixed(2) + ' ms'); console.log('1000-card case:', ms.toFixed(2), 'ms;', rareSummary(big.rares));
// odds over many packs
const n = {}; let pulls = 0;
for (let s = 0; s < 400; s++) for (const id of openPack(500, s).cards) { n[CARD[id].tier] = (n[CARD[id].tier] || 0) + 1; pulls++; }
const hits = (n.rare || 0) + (n.super || 0) + (n.ultra || 0);
console.log('tiers over', pulls, 'cards:', n, 'hit rate', (hits / pulls).toFixed(5));
ok(hits / pulls > 0.0004 && hits / pulls < 0.002, 'a rare about 1 in 1000');
// collection
const mem = new Map(), store = { get: (k) => mem.get(k) ?? null, set: (k, v) => mem.set(k, v) };
const col = createCollection(store);
col.buy(22); col.buy(1000);
ok(col.state.unopened.length === 2, 'two sealed');
const r = col.open(22); ok(r && r.cards.length === 22, 'opened 22');
ok(col.open(1000) === null, 'one at a time');
let sec = col.section(); ok(sec.cards.length === SECTION && sec.at === 0, 'first ten');
col.toggle(0); col.toggle(3); col.toggle(3); col.toggle(5);
col.nextSection(); ok(col.count('kept') === 2 && col.count('archive') === 8, 'checked kept, rest archived');
col.checkAll(true); col.nextSection(); ok(col.count('kept') === 12, 'check all');
sec = col.section(); ok(sec.cards.length === 2, 'last two'); col.nextSection(); ok(col.state.sorting === null, 'done');
ok(col.count('kept') + col.count('archive') === 22, 'nothing lost');
// reload from storage half way through the 1000
const col2 = createCollection(store); ok(col2.count('kept') === 12, 'saved');
col2.open(1000); col2.toggle(1); col2.nextSection();
const col3 = createCollection(store); ok(col3.state.sorting && col3.state.sorting.at === 10, 'resume half way');
t0 = performance.now(); col3.finish(RARE_RANK); console.log('finish 990 cards:', (performance.now() - t0).toFixed(1), 'ms');
ok(col3.count('kept') + col3.count('archive') === 1022, 'all 1022 placed');
ok(col3.keptIds().every((id) => col3.state.kept[id] > 0), 'kept ids');
const a = col3.archiveIds()[0]; ok(col3.unarchive(a) && col3.owned(a) >= 1, 'unarchive');
console.log(`${pass} passed, ${fail} failed; ${CARDS.length} cards in the set`);
process.exit(fail ? 1 : 0);
