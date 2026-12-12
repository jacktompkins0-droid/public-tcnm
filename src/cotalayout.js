// cotalayout.js — where everything at the Texas Speedway stands. Pure (no drawing), so the ground can
// be shaped for it before the land is built (world.js) and the buildings put on it afterwards (cota.js).
// Everything along the main straight is placed in the straight's own measure: a = metres along it from the
// start line (+ the way the cars go), n = metres across it (+ inside the circuit, - outside, toward the station).
// TX Speedway was first built east of Arkansas, ~8 km from Austin. On 5 Dec 2026 it was moved to just north of downtown
// Austin (the owner asked for it closer). The circuit's shape is kept as it was drawn (PTS0) and the whole place is
// slid by SHIFT, so everything built from PTS / at(a, n) moves with it. Anything placed in world x, z must use shift().
export const SHIFT = { dx: -6870, dz: -1300 };
export function shift(x, z) { return [x + SHIFT.dx, z + SHIFT.dz]; }
const PTS0 = [[9023.9,19.05,-1512.8],[9318.2,20.2,-1279.9],[9399.5,20.59,-1223.4],[9462.5,20.92,-1186.2],[9485.8,21.05,-1175.2],[9494.9,21.1,-1172.4],[9505,21.15,-1174.2],[9514.1,21.2,-1179.7],[9520.3,21.24,-1188.9],[9523.4,21.25,-1197.4],[9522.4,21.25,-1207.7],[9458.4,20.9,-1390.4],[9429.9,20.75,-1474.8],[9424.9,20.72,-1500.8],[9423.9,20.72,-1523.1],[9424.9,20.72,-1549.1],[9429.9,20.75,-1573.3],[9439,20.8,-1603.8],[9453.2,20.87,-1629.8],[9468.5,20.95,-1653],[9489.8,21.07,-1677.3],[9513.1,21.2,-1694],[9544.7,21.38,-1713.5],[9716.2,22.43,-1819.2],[9786.4,22.91,-1862.9],[9801.4,23.01,-1877.7],[9814.7,23.11,-1895.4],[9825.8,23.18,-1910.2],[9835.1,23.25,-1930.7],[9842.1,23.3,-1948.2],[9860.5,23.43,-1999.2],[9872.6,23.52,-2015.9],[9887.9,23.64,-2035.4],[9908.1,23.79,-2048.4],[9924.4,23.91,-2056.9],[9964.9,24.22,-2072.6],[9996.5,24.47,-2088.4],[10014.7,24.62,-2102.4],[10026,24.71,-2116.1],[10036.1,24.79,-2134.9],[10040.1,24.82,-2157.1],[10046.2,24.87,-2195.1],[10049.3,24.9,-2219.3],[10055.3,24.95,-2246.1],[10063.6,25.02,-2265.6],[10073.7,25.1,-2284.3],[10086.9,25.21,-2302.8],[10101.1,25.33,-2319.5],[10122.4,25.51,-2338.1],[10146.7,25.72,-2355.8],[10173.2,25.95,-2370.5],[10201.5,26.21,-2382.5],[10226,26.43,-2388.3],[10246.2,26.61,-2389],[10262.5,26.76,-2388.3],[10288.9,27.01,-2380.8],[10457.4,28.66,-2303.8],[10473.7,28.83,-2297.3],[10490.8,29,-2297.3],[10504.1,29.14,-2302.8],[10537.7,29.5,-2323.3],[10577.1,29.92,-2354.8],[10605.6,30.23,-2383.5],[10634.1,30.54,-2421.5],[10655.3,30.78,-2446.5],[10674.7,31,-2461.5],[10696,31.24,-2470.8],[10712.3,31.42,-2474.5],[10735.6,31.69,-2474.5],[10762,32,-2467],[10782.3,32.24,-2456],[10798.6,32.43,-2440],[10807.7,32.54,-2429],[10816.8,32.65,-2415],[10825,32.74,-2399.3],[10837.2,32.89,-2386.3],[10851.4,33.06,-2380.8],[10865.5,33.24,-2380.8],[11169.1,37.17,-2447.5],[11188.5,37.43,-2454],[11200.7,37.6,-2460.5],[11209.7,37.73,-2469],[11387.5,40.28,-2683.2],[11543.7,42.64,-2870.9],[11603.6,43.58,-2946.9],[11628.1,43.97,-2991.4],[11630,44,-3002.6],[11627.1,43.95,-3012.8],[11619.9,43.84,-3018.3],[11610.8,43.69,-3024.8],[11600.7,43.53,-3027.6],[11589.5,43.36,-3026.8],[11574.3,43.12,-3023.1],[11249.4,38.28,-2919.9],[11022.9,35.22,-2856.9],[10773.2,32.13,-2796.6],[10474.7,28.84,-2737.2],[10287.9,27,-2706.4],[10115.2,25.45,-2681.4],[9606.6,21.74,-2625.7],[9549.8,21.41,-2615.5],[9542.6,21.36,-2611],[9539.5,21.35,-2601.7],[9540.5,21.35,-2594.2],[9547.8,21.39,-2584],[9581.2,21.59,-2547],[9697,22.31,-2389],[9747.8,22.64,-2307.3],[9750.8,22.66,-2295.3],[9747.8,22.64,-2277.8],[9740.6,22.6,-2265.6],[9727.3,22.51,-2256.3],[9716.2,22.43,-2253.6],[9694.9,22.29,-2250.8],[9600.6,21.7,-2258.3],[9591.3,21.65,-2262.8],[9583.3,21.6,-2270.3],[9575.2,21.55,-2279.6],[9568,21.51,-2292.6],[9548.8,21.4,-2344.5],[9540.5,21.35,-2365],[9527.3,21.28,-2383.5],[9465.4,20.94,-2446.5],[9456.3,20.89,-2454],[9445.2,20.83,-2458.7],[9434,20.77,-2460.5],[9373.1,20.46,-2466],[9361,20.4,-2465.2],[9353.7,20.37,-2460.5],[9346.7,20.33,-2452.3],[9343.6,20.32,-2441],[9347.7,20.34,-2428],[9465.4,20.94,-2226.6],[9513.1,21.2,-2137.6],[9517.2,21.22,-2113.4],[9516.2,21.21,-2089.4],[9512.2,21.19,-2069.9],[9507.1,21.16,-2050.4],[9493.9,21.09,-2014.2],[9475.5,20.99,-1974.2],[9463.4,20.92,-1958.4],[9443.1,20.82,-1943.7],[9419.8,20.7,-1932.4],[9323.4,20.22,-1888.9],[9304,20.13,-1884.2],[9284.8,20.05,-1883.2],[9249.3,19.89,-1886],[9215.7,19.75,-1890.7],[9183.2,19.62,-1900.9],[9147.7,19.48,-1914.9],[9116.2,19.36,-1933.4],[9094.9,19.29,-1949.2],[9080.7,19.24,-1973.2],[8970,18.88,-2127.4],[8883.7,18.65,-2235.1],[8872.6,18.62,-2246.1],[8859.4,18.59,-2251.8],[8842.1,18.55,-2255.4],[8826.8,18.51,-2254.6],[8805.5,18.46,-2248.9],[8780.1,18.41,-2240.6],[8758.9,18.37,-2232.3],[8402.4,18,-2077.2],[8382.2,18,-2063.4],[8374.1,18,-2050.4],[8370,18,-2036.4],[8374.1,18,-2026.2],[8382.2,18,-2016.9],[8392.3,18,-2007.7],[8579.1,18.11,-1858.2]];
export const PTS = PTS0.map(([x, y, z]) => [x + SHIFT.dx, y, z + SHIFT.dz]);
const O = PTS[0];
const ux = 0.7890, uz = 0.6144;                                   // the straight's direction
export const STRAIGHT = { ox: O[0], oz: O[2], ux, uz, nx: uz, nz: -ux, a0: -800, a1: 470 };
export function at(a, n) { return [O[0] + ux * a + uz * n, O[2] + uz * a - ux * n]; }
export function yawAlong() { return Math.atan2(ux, uz); }          // a frame turned this way has its +z along the straight
// the height of the rails, er, the asphalt, along the straight (it climbs a little toward Turn 1)
const YS = [[-801, 18.0], [-563, 18.11], [0, 19.05], [375, 20.2], [474, 20.59], [700, 21.1]];
export function trackY(a) {
  if (a <= YS[0][0]) return YS[0][1];
  for (let i = 1; i < YS.length; i++) if (a <= YS[i][0]) { const [a0, y0] = YS[i - 1], [a1, y1] = YS[i]; return y0 + (y1 - y0) * (a - a0) / (a1 - a0); }
  return YS[YS.length - 1][1];
}
// the ground is made level (following the straight's gentle climb) over the paddock, the grandstand and the fan zone
export const FLAT = { a0: -560, a1: 520, n0: -270, n1: 125, feather: 45 };
// the paddock reaches further into the infield than that (cotapaddock.js: its fence runs round a -492..86, n 42..196)
export const PADDOCK_FLAT = { a0: -505, a1: 100, n0: 100, n1: 205, feather: 45 };
export function flatAt(x, z) {                                    // -> [weight 0..1, height] or null
  const dx = x - O[0], dz = z - O[2], a = dx * ux + dz * uz, n = dx * uz - dz * ux;
  const k = (v, lo, hi, e) => { const t = Math.min(v - lo, hi - v) / e; return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); };
  let w = 0;
  for (const F of [FLAT, PADDOCK_FLAT]) {
    const e = F.feather;
    if (a < F.a0 - e || a > F.a1 + e || n < F.n0 - e || n > F.n1 + e) continue;
    w = Math.max(w, Math.min(k(a, F.a0 - e, F.a1 + e, e), k(n, F.n0 - e, F.n1 + e, e)));
  }
  if (w <= 0) return null;
  return [w, trackY(Math.max(FLAT.a0, Math.min(FLAT.a1, a))) - 0.06];
}

// ---- the whole lap, as a line (no drawing): how far along it and how far off it a point is ----
// (the track as drawn is a smooth TrackTable through PTS; this straight-segment line is within a metre or two of it)
const PS = [0];
for (let i = 1; i <= PTS.length; i++) { const a = PTS[i - 1], b = PTS[i % PTS.length]; PS.push(PS[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])); }
export const LAP = PS[PTS.length];
const CELL = 100, GRID = new Map(), gkey = (cx, cz) => cx * 100003 + cz;
for (let i = 0; i < PTS.length; i++) {                             // each cell lists the segments within 260 m of it
  const a = PTS[i], b = PTS[(i + 1) % PTS.length], R = 260;
  for (let cx = Math.floor((Math.min(a[0], b[0]) - R) / CELL); cx <= Math.floor((Math.max(a[0], b[0]) + R) / CELL); cx++)
    for (let cz = Math.floor((Math.min(a[2], b[2]) - R) / CELL); cz <= Math.floor((Math.max(a[2], b[2]) + R) / CELL); cz++) {
      const k = gkey(cx, cz); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(i);
    }
}
// the nearest point of the lap to (x, z): { s, lat (+ the same side as n, into the circuit on the pit straight), d, y } or null past 260 m
export function lapNear(x, z) {
  const list = GRID.get(gkey(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return null;
  let best = null;
  for (const i of list) {
    const a = PTS[i], b = PTS[(i + 1) % PTS.length], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / L2)), px = a[0] + dx * t, pz = a[2] + dz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) { const l = Math.sqrt(L2); best = { d, s: PS[i] + l * t, lat: ((x - px) * dz - (z - pz) * dx) / l, y: a[1] + (b[1] - a[1]) * t }; }
  }
  return best && best.d < 260 ? best : null;
}
// the point s metres along the lap and lat across it (+ the same side as lapNear's lat), on the straight-segment line:
// { x, z, y (the line's height), tx, tz (the way the cars go), nx, nz (toward +lat) }. For placing things beside a corner.
export function lapPoint(s, lat = 0) {
  s = ((s % LAP) + LAP) % LAP;
  let lo = 0, hi = PTS.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (PS[m] <= s) lo = m; else hi = m; }
  const a = PTS[lo], b = PTS[(lo + 1) % PTS.length], l = PS[lo + 1] - PS[lo] || 1, t = (s - PS[lo]) / l;
  const tx = (b[0] - a[0]) / l, tz = (b[2] - a[2]) / l, nx = tz, nz = -tx;            // lapNear's +lat side
  return { x: a[0] + (b[0] - a[0]) * t + nx * lat, z: a[2] + (b[2] - a[2]) * t + nz * lat, y: a[1] + (b[1] - a[1]) * t, tx, tz, nx, nz };
}
// the Turn 15 Fan Village (cota-turn15.js; its west end past j -104 is the Rosso Racing Cool-Down Room, cota-ferrari-cooldown.js): a level plaza outside the Turn 15 hairpin. Its frame: k metres out from the
// apex (lap s 7095) away from the track, j along the row. The hills under the lap rise toward the track, so without this
// the plaza stood a metre proud of the ground at its back.
export const TURN15 = (() => {
  const a = lapPoint(7095, 0), o = lapPoint(7095, -60), l = Math.hypot(o.x - a.x, o.z - a.z);
  return { x: a.x, z: a.z, ox: (o.x - a.x) / l, oz: (o.z - a.z) / l, k0: 50, k1: 158, j0: -142, j1: 222, y: 18.6, feather: 24 };
})();
export function turn15Local(x, z) { const F = TURN15, dx = x - F.x, dz = z - F.z; return { k: dx * F.ox + dz * F.oz, j: -dx * F.oz + dz * F.ox }; }
// the Turn 15 Paddock (cota-paddock3.js, the third paddock building, 9 Dec 2026) and its bus loop, west of the Rosso Racing
// Cool-Down Room: levelled at the village's height too (the ground there is 0.6 m lower). In the same k, j frame.
export const PADDOCK3 = { k0: 40, k1: 120, j0: -244, j1: -146, feather: 20 };
export function turn15FlatAt(x, z) {                                // -> [weight 0..1, height] or null
  const F = TURN15, { k, j } = turn15Local(x, z);
  let w = 0;
  for (const R of [F, PADDOCK3]) {
    const e = R.feather;
    if (k < R.k0 - e || k > R.k1 + e || j < R.j0 - e || j > R.j1 + e) continue;
    const s = (v, lo, hi) => { const t = Math.min(v - (lo - e), (hi + e) - v) / e; return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); };
    w = Math.max(w, Math.min(s(k, R.k0, R.k1), s(j, R.j0, R.j1)));
  }
  return w > 0 ? [w, F.y] : null;
}
// the support paddock (cotasupport.js): GT3, Le Mans, F2 and F3 garages and their own pit lane, outside the back
// straight (s along the lap, lat across it: negative is outside the circuit). The ground there is level across and
// follows the straight's slope along it.
export const SUPPORT = { s0: 4230, s1: 5980, lat0: -300, lat1: 0, feather: 50 };
export function supportFlatAt(x, z) {
  const q = lapNear(x, z);
  if (!q) return null;
  const F = SUPPORT, e = F.feather;
  if (q.s < F.s0 - e || q.s > F.s1 + e || q.lat < F.lat0 - e || q.lat > F.lat1) return null;
  const k = (v, lo, hi) => { const t = Math.min(v - lo, hi - v) / e; return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); };
  const w = Math.min(k(q.s, F.s0 - e, F.s1 + e), q.lat < F.lat0 ? k(q.lat, F.lat0 - e, F.lat0 + e) : 1);
  return w > 0 ? [w, q.y - 0.06] : null;
}

// the AMEX RACING CLUB and Junior Bull FAN ZONE behind the Turn 15 grandstand (cota-sponsor-zones.js): a level pad. Its frame:
// (x, z) the middle; across = along the stand (-its al), n = away from the track (the stand's out). The stand is
// cotacircuit.js grandstand('TURN 15 GRANDSTAND', 7650) whose front-middle is (2624.40, -3230.02); the pad's middle is
// 61 m out from there. Local Z from z0 to z1 (the stand's back wall is at Z = -47), X from -hx to hx; feathered.
export const SPONSOR_PAD = { x: 2667.848, z: -3187.203, ax: 0.7018418, az: -0.7123329, nx: 0.7123329, nz: 0.7018418, hx: 80, z0: -41, z1: 33, feather: 8, y: 19.4 };
export function sponsorPadAt(x, z) {
  const P = SPONSOR_PAD, dx = x - P.x, dz = z - P.z, X = dx * P.ax + dz * P.az, Z = dx * P.nx + dz * P.nz, e = P.feather;
  if (Math.abs(X) > P.hx + e || Z < P.z0 - e || Z > P.z1 + e) return null;
  const k = (v, lo, hi) => { const t = Math.min(v - lo, hi - v) / e; return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); };
  const w = Math.min(k(X, -P.hx - e, P.hx + e), k(Z, P.z0 - e, P.z1 + e));
  return w > 0 ? [w, P.y] : null;
}

// the ALPINE HOSPITALITY SUITE (cota-alpinesuite.js, 11 Dec 2026): outside the circuit on the run from Turn 19 to Turn 20,
// its glass front 48 m out from the lap (the outer fence is ~37 m out), facing both corners. In the lap's measure: the
// middle s along the lap, lat across (negative is outside). The ground is levelled under it and its forecourt.
export const ALPINE_SUITE = { s: 8710, lat: -48, W: 40, D: 22, pad: { s0: 8710 - 30, s1: 8710 + 30, lat0: -86, lat1: -42 }, feather: 18, y: 17.8 };
export function alpineSuitePadAt(x, z) {
  const P = ALPINE_SUITE.pad, e = ALPINE_SUITE.feather;
  if (Math.abs(x - 1735) > 160 || Math.abs(z + 3500) > 160) return null;          // (a quick box round it first)
  const q = lapNear(x, z);
  if (!q || q.s < P.s0 - e || q.s > P.s1 + e || q.lat < P.lat0 - e || q.lat > P.lat1 + e) return null;
  const k = (v, lo, hi) => { const t = Math.min(v - lo, hi - v) / e; return t >= 1 ? 1 : t <= 0 ? 0 : t * t * (3 - 2 * t); };
  const w = Math.min(k(q.s, P.s0 - e, P.s1 + e), k(q.lat, P.lat0 - e, P.lat1 + e));
  return w > 0 ? [w, ALPINE_SUITE.y] : null;
}
