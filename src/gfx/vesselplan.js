// gfx/vesselplan.js — the walkable layout of a big vessel in its own frame (x across, y up, z forward), for
// world.js addVessel: floors (flat or sloped), walls, and a grid so each question only looks at a few of them.
//
//   const P = createVesselPlan({ x0, x1, z0, z1, cell })
//   P.floor(x0, x1, z0, z1, y, { ceil, y1, along: 'z' | 'x', tag })   a deck, a room floor, or a ramp (y at the low
//                                                                     end of `along`, y1 at the high end)
//   P.wall(x0, x1, z0, z1, y0, y1, { tag, cam })                      a solid box (cam: false = the camera sees through)
//   P.room(x0, x1, z0, z1, y, ceil, doors)                            walls round a room; doors: [{ side: 'n'|'s'|'e'|'w', at, w }]
//   P.cut(x0, x1, z0, z1, y)                                          split walls at height y round a door gap
//   P.finish()                                                        build the grid (after the last floor or wall)
//   P.floorAt(x, z, ly)  P.resolve(p, r)  P.camBlocked(x, y, z, from)  (what world.js asks)
// n = +z (forward), s = -z, e = +x, w = -x.

export function createVesselPlan({ x0 = -40, x1 = 40, z0 = -200, z1 = 200, cell = 8 } = {}) {
  const floors = [], walls = [];
  const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
  let gridF = null, gridW = null;
  const STEP = 0.75;                    // the tallest step you walk up (stairs are ramps, so this is only for kerbs)

  function floor(ax, bx, az, bz, y, o = {}) {
    const f = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y, y1: o.y1 ?? y,
      along: o.along || 'z', ceil: o.ceil ?? Infinity, tag: o.tag || null, on: true };
    floors.push(f);
    return f;
  }
  function wall(ax, bx, az, bz, y0, y1, o = {}) {
    const w = { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz), y0, y1, tag: o.tag || null, cam: o.cam !== false, on: true };
    walls.push(w);
    return w;
  }
  // four walls 0.3 m thick round a room, with door gaps; the room's floor is added too
  function room(ax, bx, az, bz, y, ceil, doors = [], o = {}) {
    const X0 = Math.min(ax, bx), X1 = Math.max(ax, bx), Z0 = Math.min(az, bz), Z1 = Math.max(az, bz), T = 0.3;
    if (!o.noFloor) floor(X0, X1, Z0, Z1, y, { ceil, tag: o.tag });
    const side = (s, a0, a1, mk) => {
      const gaps = doors.filter((d) => d.side === s).map((d) => [d.at - d.w / 2, d.at + d.w / 2]).sort((p, q) => p[0] - q[0]);
      let a = a0;
      for (const [g0, g1] of gaps) { if (g0 > a) mk(a, g0); a = Math.max(a, g1); }
      if (a < a1) mk(a, a1);
    };
    const top = ceil === Infinity ? y + 1.1 : ceil;
    side('n', X0, X1, (a, b) => wall(a, b, Z1 - T, Z1, y, top, o));
    side('s', X0, X1, (a, b) => wall(a, b, Z0, Z0 + T, y, top, o));
    side('e', Z0, Z1, (a, b) => wall(X1 - T, X1, a, b, y, top, o));
    side('w', Z0, Z1, (a, b) => wall(X0, X0 + T, a, b, y, top, o));
  }
  // open a gap: every wall that overlaps the box (x0..x1, z0..z1) at height y is split round it along its long side
  function cut(ax, bx, az, bz, y) {
    const X0 = Math.min(ax, bx), X1 = Math.max(ax, bx), Z0 = Math.min(az, bz), Z1 = Math.max(az, bz);
    for (const w of [...walls]) {
      if (w.x1 <= X0 || w.x0 >= X1 || w.z1 <= Z0 || w.z0 >= Z1 || y < w.y0 - 0.01 || y > w.y1) continue;
      if (w.z1 - w.z0 >= w.x1 - w.x0) {
        const end = w.z1; w.z1 = Z0;
        if (end > Z1) walls.push({ ...w, z0: Z1, z1: end });
        if (w.z1 <= w.z0) w.on = false;
      } else {
        const end = w.x1; w.x1 = X0;
        if (end > X1) walls.push({ ...w, x0: X1, x1: end });
        if (w.x1 <= w.x0) w.on = false;
      }
    }
  }
  function cellsOf(b, fn) {
    const i0 = Math.max(0, Math.floor((b.x0 - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((b.x1 - x0) / cell));
    const k0 = Math.max(0, Math.floor((b.z0 - z0) / cell)), k1 = Math.min(nz - 1, Math.floor((b.z1 - z0) / cell));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) fn(k * nx + i);
  }
  function finish() {
    gridF = Array.from({ length: nx * nz }, () => []);
    gridW = Array.from({ length: nx * nz }, () => []);
    floors.forEach((f) => cellsOf(f, (c) => gridF[c].push(f)));
    walls.forEach((w) => cellsOf({ x0: w.x0 - 1, x1: w.x1 + 1, z0: w.z0 - 1, z1: w.z1 + 1 }, (c) => gridW[c].push(w)));
  }
  const cellAt = (x, z) => {
    const i = Math.floor((x - x0) / cell), k = Math.floor((z - z0) / cell);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i;
  };
  const fy = (f, x, z) => {
    if (f.y1 === f.y) return f.y;
    const t = f.along === 'x' ? (x - f.x0) / (f.x1 - f.x0) : (z - f.z0) / (f.z1 - f.z0);
    return f.y + (f.y1 - f.y) * t;
  };
  // the highest floor at (x, z) that is not above ly + a step (ly = Infinity: the very top one). Where there is
  // none under the very point (a doorway through a wall's thickness, a seam between two floors) the feet still
  // stand on a floor up to 0.4 m away: a person is half a metre wide.
  function floorAt(x, z, ly = Infinity) {
    const y = floorAt0(x, z, ly);
    if (y > ly - 0.5) return y;
    let best = y;
    for (let k = 0; k < 4; k++) { const v = floorAt0(x + (k === 0 ? 0.4 : k === 1 ? -0.4 : 0), z + (k === 2 ? 0.4 : k === 3 ? -0.4 : 0), ly); if (v > best) best = v; }
    return best;
  }
  function floorAt0(x, z, ly) {
    const c = cellAt(x, z);
    if (c < 0) return -Infinity;
    let best = -Infinity;
    const L = gridF[c];
    for (let i = 0; i < L.length; i++) {
      const f = L[i];
      if (!f.on || x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const y = fy(f, x, z);
      if (y <= ly + STEP && y > best) best = y;
    }
    return best;
  }
  // the floor record itself (for its ceiling and tag)
  function floorRec(x, z, ly = Infinity) {
    const c = cellAt(x, z);
    if (c < 0) return null;
    let best = null, by = -Infinity;
    for (const f of gridF[c]) {
      if (!f.on || x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const y = fy(f, x, z);
      if (y <= ly + STEP && y > by) { by = y; best = f; }
    }
    return best;
  }
  // push p (local, with its feet height p.y) out of every wall at its level
  function resolve(p, r = 0.55) {
    const c = cellAt(p.x, p.z);
    if (c < 0) return;
    const L = gridW[c];
    for (let i = 0; i < L.length; i++) {
      const w = L[i];
      if (!w.on || p.y + 0.35 > w.y1 || p.y + 1.6 < w.y0) continue;
      const px = Math.min(p.x + r - w.x0, w.x1 + r - p.x), pz = Math.min(p.z + r - w.z0, w.z1 + r - p.z);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) p.x += (p.x - (w.x0 + w.x1) / 2 >= 0) ? (w.x1 + r - p.x) : -(p.x + r - w.x0);
      else p.z += (p.z - (w.z0 + w.z1) / 2 >= 0) ? (w.z1 + r - p.z) : -(p.z + r - w.z0);
    }
  }
  // is a camera at (x, y, z) inside a wall, or above the ceiling of the room it is in?
  function camBlocked(x, y, z) {
    const c = cellAt(x, z);
    if (c < 0) return false;
    const L = gridW[c];
    for (let i = 0; i < L.length; i++) {
      const w = L[i];
      if (w.on && w.cam && y > w.y0 && y < w.y1 && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return true;
    }
    const f = floorRec(x, z, y - STEP - 0.05);
    if (f && f.ceil !== Infinity && y > f.ceil - 0.25) return true;
    return false;
  }
  return { floors, walls, floor, wall, room, cut, finish, floorAt, floorRec, resolve, camBlocked, fy };
}
