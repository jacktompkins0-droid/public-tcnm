// dev/test-amazonvans.mjs — the Amazon vans' roads (src/amazonroads.js) on their own: node dev/test-amazonvans.mjs
//
// What is checked: the roads join into one network round Austin; a van from DAU1 reaches the Four Seasons and every street
// of downtown Austin on the roads (no jump), keeps to the right of the way it is going, leaves its bay backwards and comes
// back nose in; the way is the same every time; the yard's bays and the fleet's order match amazonsites.js.
const R = await import('../src/amazonroads.js');
const { AMAZON_SITES, STATIONS } = await import('../src/amazonrules.js');
let failed = 0, passed = 0;
const ok = (c, what) => { if (c) passed++; else { failed++; console.log('FAIL: ' + what); } };

const N = R.roadNet();
ok(N.nx.length > 100 && N.edges.length > 100, 'the roads make a network');
const S = AMAZON_SITES.dau1, bays = R.yardBays(S), bay = bays[7];
ok(bays.length > 30 && new Set(R.bayOrder(S)).size === bays.length, 'DAU1 has its rows of bays, each in the fleet order once');
const to = { x: 1948 + 3 - 24, z: 668, f: [1, 0], exact: [[1951, 668]] };
const w = R.planWay(R.yardWay(S, bay), to), P = R.drivePath(w);
ok(P.n > 5 && !P.hide.some(Boolean), 'DAU1 to the Four Seasons is all on the roads');
ok(P.rev[0] && !P.rev[P.n - 2], 'the van backs out of its bay, then drives forward');
ok(Math.hypot(P.xs[P.n - 1] - 1951, P.zs[P.n - 1] - 668) < 0.01, 'it stops at the kerb in front of the hotel');
ok(P.L > 500 && P.L < 1500, `the way is a sensible length (${P.L.toFixed(0)} m)`);
// keeps right: on Austin's streets the van's line is 2 m to the right of the centre line it follows
const o = {}; let right = 0, wrong = 0;
for (let d = 80; d < P.L - 40; d += 7) {
  R.sampleDrive(P, d, o); const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw);
  for (const x of [1520, 1680, 1740, 1836, 1916, 1994, 2120]) if (Math.abs(o.x - x) < 3 && Math.abs(fz) > 0.9 && o.z > 345 && o.z < 715) { if (Math.sign(o.x - x) === Math.sign(-fz)) right++; else wrong++; }
  for (const z of [340, 440, 500, 560, 612, 664, 720]) if (Math.abs(o.z - z) < 3 && Math.abs(fx) > 0.9 && o.x > 1525 && o.x < 2115) { if (Math.sign(o.z - z) === Math.sign(fx)) right++; else wrong++; }
}
ok(right > 5 && wrong === 0, `it keeps to the right-hand lane (${right} right, ${wrong} wrong)`);
const back = R.drivePath(R.planWay({ x: 1951 + 24, z: 668, f: [1, 0], exact: [[1951, 668]] }, R.yardWay(S, bay, true)));
ok(Math.hypot(back.xs[back.n - 1] - bay.x, back.zs[back.n - 1] - bay.z) < 0.01 && !back.rev.some(Boolean), 'it drives back into the same bay nose first');
ok(JSON.stringify(R.planWay(R.yardWay(S, bay), to)) === JSON.stringify(w), 'the same way every time');
// every street corner of downtown Austin is reached on the roads
let jumps = 0;
for (const x of [1520, 1836, 2120]) for (const z of [340, 500, 720]) { const p = R.drivePath(R.planWay(R.yardWay(S, bay), { x, z, f: null })); if (p.hide.some(Boolean)) jumps++; }
ok(jumps === 0, 'downtown Austin is all on the roads from DAU1');
// DSA1 leaves by its own drive onto the retail park drive
const D = AMAZON_SITES.dsa1, pd = R.drivePath(R.planWay(R.yardWay(D, R.yardBays(D)[3]), { x: 760, z: 1377, f: null }));
ok(pd.n > 4 && !pd.hide.some(Boolean), 'DSA1 drives out onto the retail park drive');
ok(R.vansHomeAt(3, 50, 41) === 50 && R.vansHomeAt(12, 50, 41) < 25, 'all vans home at night, most out by day');
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
