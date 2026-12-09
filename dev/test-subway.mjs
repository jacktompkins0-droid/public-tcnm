// dev/test-subway.mjs — checks the Austin Metro's plan (src/subwayplan.js) with no browser:
// the loop is closed and evenly sampled, no curve is tighter than 35 m, every station's 36 m room sits on dead-straight
// track, the stations come in running order, and no two rooms overlap.  node dev/test-subway.mjs
import { SUBWAY_POINTS as P, STATIONS } from '../src/subwayplan.js';

let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } };

// spacing and radius
let minR = Infinity, L = 0;
for (let i = 0; i < P.length; i++) {
  const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length];
  const ab = Math.hypot(b[0] - a[0], b[2] - a[2]), bc = Math.hypot(c[0] - b[0], c[2] - b[2]), ac = Math.hypot(c[0] - a[0], c[2] - a[2]);
  L += bc;
  ok(bc > 2 && bc < 7, `point ${i}: gap ${bc.toFixed(2)} m`);
  const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
  if (area > 1e-6) minR = Math.min(minR, (ab * bc * ac) / (4 * area));
}
ok(minR >= 35, `tightest curve ${minR.toFixed(1)} m (35 m needed)`);

// where along the loop is the point nearest (x, z), and is the line straight for ±18 m there
const near = (x, z) => { let best = 0, bd = Infinity; P.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[2] - z); if (d < bd) { bd = d; best = i; } }); return { i: best, d: bd }; };
const along = [];
for (const st of STATIONS) {
  const { i, d } = near(st.anchor[0], st.anchor[1]);
  ok(d < 3, `${st.name}: anchor ${d.toFixed(1)} m off the line`);
  const span = Math.ceil(20 / 5.5);
  const p0 = P[(i - span + P.length) % P.length], p1 = P[(i + span) % P.length];
  for (let k = -span; k <= span; k++) {
    const p = P[(i + k + P.length) % P.length];
    const off = Math.abs((p1[0] - p0[0]) * (p[2] - p0[2]) - (p1[2] - p0[2]) * (p[0] - p0[0])) / Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    ok(off < 0.05, `${st.name}: track bends under the room (${off.toFixed(2)} m)`);
  }
  let s = 0; for (let k = 0; k < i; k++) s += Math.hypot(P[k + 1][0] - P[k][0], P[k + 1][2] - P[k][2]);
  along.push({ name: st.name, s });
  ok(!!(st.kiosk || st.walkFrom), `${st.name}: no way in`);
}
// running order and spacing between rooms (36 m rooms, at least 10 m of tunnel between)
const first = along[0].s;
const rel = along.map((a) => ({ ...a, r: (a.s - first + L) % L }));
for (let j = 1; j < rel.length; j++) {
  ok(rel[j].r > rel[j - 1].r, `${rel[j].name} is not after ${rel[j - 1].name}`);
  ok(rel[j].r - rel[j - 1].r > 46, `${rel[j - 1].name} and ${rel[j].name} rooms are too close (${(rel[j].r - rel[j - 1].r).toFixed(0)} m)`);
}
ok(L - rel[rel.length - 1].r > 46, 'the last and first rooms are too close');
console.log(`Austin Metro: ${STATIONS.length} stations on a ${L.toFixed(0)} m loop, tightest curve ${minR.toFixed(1)} m.`);
console.log(rel.map((a) => `  ${a.name.padEnd(16)} ${a.r.toFixed(0).padStart(5)} m`).join('\n'));
if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('all passed');
