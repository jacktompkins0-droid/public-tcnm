// dsriver.js — the river beside the Durango & Silverton.
// Just over half way up, beyond Cascade, a huge waterfall comes down a cliff into a pool. The river
// starts there and runs down the valley beside the track (on the right, going up) to a small lake
// above Durango. This file only works out where it all is; world.js shapes the ground to it and
// durango.js draws the water.
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildDsRiver(rail) {
  const cascade = rail.HALTS.find((h) => h.id === 'cascade');
  const S_HEAD = cascade.s + 215, S_MOUTH = 1700, STEP = 6;
  const HALF_W = 7, DROP = 4.2;                      // half the river's width; how far the water is below the rails
  const POOL_OUT = 82, POOL_R = 24, FALL_H = 64;     // the pool: how far from the track, how big; how high the fall is
  const right = (s) => { const d = rail.dirAt(s); return { x: -d.z, z: d.x }; };
  // how far the river keeps from the track: wandering a little, and wider past each halt's passing track
  const off = (s) => {
    let o = 50 + 8 * Math.sin(s * 0.0113) + 5 * Math.sin(s * 0.0041 + 1.3);
    for (const h of rail.HALTS) o += 8 * smooth(230, 120, Math.abs(s - h.s));
    if (rail.cliffK) o -= 22 * rail.cliffK(s);                  // under the High Line the river runs close below the cliff
    return o + (POOL_OUT - o) * smooth(S_HEAD - 90, S_HEAD, s);
  };
  // the water falls with the track, and never runs uphill
  const n = Math.ceil((S_HEAD - S_MOUTH) / STEP);
  const ss = [], ys = [];
  for (let i = 0; i <= n; i++) { const s = S_HEAD - (S_HEAD - S_MOUTH) * i / n; ss.push(s); ys.push(rail.at(s)[1] - DROP); }
  for (let i = 1; i <= n; i++) ys[i] = Math.min(ys[i], ys[i - 1] - 0.004);
  const pts = ss.map((s, i) => { const p = rail.at(s), r = right(s), o = off(s); return [p[0] + r.x * o, ys[i], p[2] + r.z * o]; });
  const offs = ss.map(off);                             // how far from the track each of those points is
  // the pool at the head, the cliff behind it, and the lip the water goes over
  const rH = right(S_HEAD), pH = rail.at(S_HEAD);
  const pool = { x: pH[0] + rH.x * POOL_OUT, y: ys[0], z: pH[2] + rH.z * POOL_OUT, r: POOL_R };
  const cliff = { x: pool.x, z: pool.z, y: pool.y, nx: rH.x, nz: rH.z, h: FALL_H };
  const falls = {
    foot: [pool.x + rH.x * 17, pool.y, pool.z + rH.z * 17], top: [pool.x + rH.x * 31, pool.y + FALL_H - 1.5, pool.z + rH.z * 31],
    h: FALL_H - 1.5, w: 11, nx: rH.x, nz: rH.z,
  };
  // the stream that feeds it, up on top
  const upper = [];
  for (let i = 0; i <= 14; i++) { const t = 29 + i * 7, w = 3.5 * Math.sin(i * 0.9); upper.push([pool.x + rH.x * t - rH.z * w, pool.y + FALL_H - 1.3 + i * 0.12, pool.z + rH.z * t + rH.x * w]); }
  // the lake at the bottom end
  const last = pts[pts.length - 1], rM = right(S_MOUTH), dM = rail.dirAt(S_MOUTH);
  const lake = { x: last[0] + rM.x * 34 - dM.x * 38, y: last[1] - 0.02, z: last[2] + rM.z * 34 - dM.z * 38, r: 58 };
  return { pts, offs, step: STEP, drop: DROP, halfW: HALF_W, pool, cliff, falls, upper, lake, sHead: S_HEAD, sMouth: S_MOUTH };
}
