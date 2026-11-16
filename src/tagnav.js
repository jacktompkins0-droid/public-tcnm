// tagnav.js — the tag bot's map. Pure: no three.js, no DOM. Tested by `node dev/tag-test.mjs`.
//
// When a round starts the ring is cut into 1.5 m squares. Starting from where the bot stands,
// the map spreads out square by square over everything a player could walk to (not through a
// wall, not up more than a player can step, not down a long drop), remembering the height of
// each square. To chase, the bot asks for the shortest walk to the square its target is on and
// heads for the furthest point on that walk it can reach in a straight line.
//
//   const nav = createNav({ cx, cz, r }, env, x, y, z)        // env = { blocked(x, z, y), ground(x, z, y) }
//   const p = nav.waypoint(fromX, fromZ, toX, toZ)            // -> { x, z, direct } or null (no way known)

const STEP_UP = 2.2, STEP_DOWN = 4;      // what a player can step up, and a drop the bot will take
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createNav(arena, env, sx, sy, sz, cell = 1.5) {
  const n = Math.ceil((arena.r * 2) / cell) + 1;
  const x0 = arena.cx - (n * cell) / 2, z0 = arena.cz - (n * cell) / 2;
  const h = new Float32Array(n * n).fill(NaN);         // height of each square the map reached (NaN = not walkable)
  const ci = (x) => Math.floor((x - x0) / cell), cj = (z) => Math.floor((z - z0) / cell);
  const px = (i) => x0 + (i + 0.5) * cell, pz = (j) => z0 + (j + 0.5) * cell;
  const inside = (i, j) => i >= 0 && j >= 0 && i < n && j < n;
  const lim2 = (arena.r - 1) * (arena.r - 1);

  // --- spread out from the start over everything walkable ---------------------------------
  const queue = new Int32Array(n * n);
  let qh = 0, qt = 0;
  {
    let i = ci(sx), j = cj(sz);
    if (!inside(i, j)) { i = n >> 1; j = n >> 1; }
    h[j * n + i] = env.ground(px(i), pz(j), sy);
    queue[qt++] = j * n + i;
  }
  while (qh < qt) {
    const k = queue[qh++], i = k % n, j = (k / n) | 0, y = h[k];
    for (let d = 0; d < 4; d++) {
      const a = i + NB[d][0], b = j + NB[d][1];
      if (!inside(a, b)) continue;
      const kk = b * n + a;
      if (h[kk] === h[kk]) continue;                    // already reached
      const x = px(a), z = pz(b);
      const dx = x - arena.cx, dz = z - arena.cz;
      if (dx * dx + dz * dz > lim2) continue;
      const g = env.ground(x, z, y);
      if (g - y > STEP_UP || g - y < -STEP_DOWN) continue;
      if (env.blocked(x, z, g)) continue;
      h[kk] = g;
      queue[qt++] = kk;
    }
  }
  const walkable = qt;
  const ok = (i, j) => inside(i, j) && h[j * n + i] === h[j * n + i];
  // may a player step from square k to square kk?
  const canStep = (k, kk) => { const d = h[kk] - h[k]; return d <= STEP_UP && d >= -STEP_DOWN; };

  // the nearest mapped square to a point (people hug walls, so their own square may be shut)
  function nearest(x, z) {
    const i = ci(x), j = cj(z);
    if (ok(i, j)) return j * n + i;
    let best = -1, bd = Infinity;
    for (let b = j - 2; b <= j + 2; b++) for (let a = i - 2; a <= i + 2; a++) {
      if (!ok(a, b)) continue;
      const d = (px(a) - x) ** 2 + (pz(b) - z) ** 2;
      if (d < bd) { bd = d; best = b * n + a; }
    }
    return best;
  }

  // --- walking distance from every square to the target's square ------------------------------
  // (costs 10 straight, 14 diagonal; a few sweeps of a bucketless queue is plenty at this size)
  const dist = new Int32Array(n * n);
  let fieldFor = -1;
  function field(target) {
    if (target === fieldFor) return;
    fieldFor = target;
    dist.fill(0x3fffffff);
    dist[target] = 0;
    qh = 0; qt = 0;
    queue[qt++] = target;
    // label-correcting search on a ring buffer: squares are re-queued when a shorter way turns up
    const cap = queue.length;
    let count = 1;
    while (count > 0) {
      const k = queue[qh]; qh = (qh + 1) % cap; count--;
      const i = k % n, j = (k / n) | 0, dk = dist[k];
      for (let d = 0; d < 8; d++) {
        const a = i + NB[d][0], b = j + NB[d][1];
        if (!ok(a, b)) continue;
        const kk = b * n + a;
        if (!canStep(kk, k)) continue;                   // we walk from kk to k (toward the target)
        if (d >= 4 && (!ok(a, j) || !ok(i, b))) continue;   // no cutting a corner between two walls
        const nd = dk + (d < 4 ? 10 : 14);
        if (nd < dist[kk]) {
          dist[kk] = nd;
          if (count < cap) { queue[qt] = kk; qt = (qt + 1) % cap; count++; }
        }
      }
    }
  }

  // is the straight line between two points all on mapped squares?
  function clear(ax, az, bx, bz) {
    const len = Math.hypot(bx - ax, bz - az), steps = Math.max(1, Math.ceil(len / (cell * 0.5)));
    let prev = -1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, i = ci(ax + (bx - ax) * t), j = cj(az + (bz - az) * t);
      if (!ok(i, j)) return false;
      const k = j * n + i;
      if (prev >= 0 && prev !== k && !canStep(prev, k)) return false;
      prev = k;
    }
    return true;
  }

  function waypoint(fx, fz, tx, tz) {
    const from = nearest(fx, fz), to = nearest(tx, tz);
    if (from < 0 || to < 0) return null;
    field(to);
    if (dist[from] >= 0x3fffffff) return null;           // no way there on this map
    if (clear(fx, fz, tx, tz)) return { x: tx, z: tz, direct: true };
    // walk downhill on the distance, and keep the furthest square we can still see in a straight line
    let k = from, bestX = px(k % n), bestZ = pz((k / n) | 0);
    for (let s = 0; s < 14 && k !== to; s++) {
      const i = k % n, j = (k / n) | 0;
      let nk = -1, nd = dist[k];
      for (let d = 0; d < 8; d++) {
        const a = i + NB[d][0], b = j + NB[d][1];
        if (!ok(a, b)) continue;
        const kk = b * n + a;
        if (!canStep(k, kk)) continue;
        if (d >= 4 && (!ok(a, j) || !ok(i, b))) continue;
        if (dist[kk] < nd) { nd = dist[kk]; nk = kk; }
      }
      if (nk < 0) break;
      k = nk;
      const x = px(k % n), z = pz((k / n) | 0);
      if (s < 2 || clear(fx, fz, x, z)) { bestX = x; bestZ = z; } else break;
    }
    return { x: bestX, z: bestZ, direct: false };
  }

  // how far the walk is, in metres (Infinity when there is no way): for tests and the console
  function pathLength(fx, fz, tx, tz) {
    const from = nearest(fx, fz), to = nearest(tx, tz);
    if (from < 0 || to < 0) return Infinity;
    field(to);
    return dist[from] >= 0x3fffffff ? Infinity : (dist[from] / 10) * cell;
  }

  return { waypoint, pathLength, walkable, cells: n * n, cell, isMapped: (x, z) => ok(ci(x), cj(z)) };
}
