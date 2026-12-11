// dev/overlap/check.js — runs INSIDE the game page (dev/overlap-check.mjs loads it). Finds things that stand in each
// other. Needs window.__tcnmTrace = true set before the game loads, so every blocker, floor and merged part knows which
// file and line made it (src/world.js traceSrc, src/util.js mergeParts).
//
// It returns { summary, solids, rails, roads, airports } where each list holds readable lines:
//   solids    two solid things (blockers) from DIFFERENT builders standing in each other, by more than a wall's joint
//   rails     buildings standing on open track (gfx/diag.js overlapDiag)
//   roads     road centre lines running through a solid building (not on a bridge)
//   airports  airports (the five big ones and the small fields) whose grounds come too close to each other
// Pass opts as window.__overlapOpts = { minArea, minFrac, ignore: [regex strings] }.
const opts = Object.assign({ minArea: 0.4, minFrac: 0.2, ignore: [] }, window.__overlapOpts || {});
const T = window.TCNM;
const W = await import('/src/world.js');
const ignore = opts.ignore.map((s) => new RegExp(s));
const skip = (txt) => ignore.some((r) => r.test(txt));
const out = { summary: {}, solids: [], rails: [], roads: [], airports: [] };

// ---- build everything that is built lazily (the five terminals and their concourses) ----
for (const id in T.bigAirportsFx.byId) { try { T.bigAirportsFx.byId[id].terminal; T.bigAirportsFx.byId[id].concourse; } catch (e) { out.airports.push('could not build ' + id + ': ' + e.message); } }
if (T.lowerFx) for (const L of [].concat(T.lowerFx)) { try { L && L.ensure && L.ensure(); } catch (e) {} }
// (the supply chain's cargo dock and the four station freight yards are built when you come near)
try { T.cargoDockFx && T.cargoDockFx.build(); T.freightYardsFx && T.freightYardsFx.buildAll(); } catch (e) { out.solids.push('could not build the cargo dock / freight yards: ' + e.message); }
try { T.neighborhoodsFx && T.neighborhoodsFx.buildAll(); } catch (e) { out.solids.push('could not build the neighbourhoods: ' + e.message); }

// who made a blocker: "file:line" of the call that described it (helpers inside the same file are looked through)
const owner = (src) => {
  if (!src) return '?';
  const fr = src.split(' < ').map((s) => s.trim()).filter((s) => !/^at /.test(s));
  if (fr.length > 1 && fr[0].split(':')[0] === fr[1].split(':')[0]) return fr[1];
  return fr[0];
};
const file = (o) => o.split(':')[0];

// ---- 1. solid against solid ----
{
  const B = W.BLOCKERS.filter((b) => b.halfW > 0.02 && b.halfL > 0.02 && b.topY - (Number.isFinite(b.botY) ? b.botY : -1e9) > 0.1 && b.topY > -1e8);
  const C = 32, grid = new Map();
  B.forEach((b, i) => {
    const r = b.halfW + b.halfL;
    for (let gx = Math.floor((b.cx - r) / C); gx <= Math.floor((b.cx + r) / C); gx++) for (let gz = Math.floor((b.cz - r) / C); gz <= Math.floor((b.cz + r) / C); gz++) {
      const k = gx + ':' + gz; let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i);
    }
  });
  const inside = (b, x, z) => { const dx = x - b.cx, dz = z - b.cz; return Math.abs(dx * b.cos - dz * b.sin) <= b.halfW && Math.abs(dx * b.sin + dz * b.cos) <= b.halfL; };
  // how much of the smaller box lies inside the bigger one (sampled on a 9 x 9 grid)
  const covered = (s, g) => {
    let n = 0;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      const lx = (-1 + (2 * i + 1) / 9) * s.halfW, lz = (-1 + (2 * j + 1) / 9) * s.halfL;
      if (inside(g, s.cx + lx * s.cos + lz * s.sin, s.cz - lx * s.sin + lz * s.cos)) n++;
    }
    return n / 81;
  };
  const seen = new Set(), pairs = new Map();
  for (const a of grid.values()) for (let x = 0; x < a.length; x++) for (let y = x + 1; y < a.length; y++) {
    const i = a[x], j = a[y], key = i < j ? i + '|' + j : j + '|' + i;
    if (seen.has(key)) continue; seen.add(key);
    const p = B[i], q = B[j];
    if (Math.hypot(p.cx - q.cx, p.cz - q.cz) > p.halfW + p.halfL + q.halfW + q.halfL) continue;
    const pb = Number.isFinite(p.botY) ? p.botY : -1e9, qb = Number.isFinite(q.botY) ? q.botY : -1e9;
    if (Math.min(p.topY, q.topY) - Math.max(pb, qb) < 0.3) continue;            // one is above the other
    const op = owner(p.src), oq = owner(q.src);
    if (op === oq) continue;                                                    // the same builder line: its own parts
    const [s, g] = p.halfW * p.halfL <= q.halfW * q.halfL ? [p, q] : [q, p];
    const f = covered(s, g), area = f * 4 * s.halfW * s.halfL;
    if (f < opts.minFrac || area < opts.minArea) continue;
    const k2 = [op, oq].sort().join('  x  ');
    const txt = `${k2}  at ${Math.round(s.cx)}, ${Math.round(s.cz)}  (${(2 * s.halfW).toFixed(1)} x ${(2 * s.halfL).toFixed(1)} m, ${Math.round(f * 100)}% inside the ${(2 * g.halfW).toFixed(1)} x ${(2 * g.halfL).toFixed(1)} m one)`;
    if (skip(txt)) continue;
    const cur = pairs.get(k2);
    if (!cur) pairs.set(k2, { txt, n: 1, area }); else { cur.n++; if (area > cur.area) { cur.area = area; cur.txt = txt; } }
  }
  out.solids = [...pairs.values()].sort((a, b) => b.area - a.area).map((r) => r.txt + (r.n > 1 ? `  [+${r.n - 1} more like it]` : ''));
}

// ---- 2. buildings on the rails ----
try {
  const { overlapDiag } = await import('/src/gfx/diag.js');
  const r = await overlapDiag();
  for (const b of r.buildings) {
    const bl = W.BLOCKERS.find((q) => Math.round(q.cx) === b.building[0] && Math.round(q.cz) === b.building[1]);
    if (W.heightAt(b.at[0], b.at[2]) > b.at[1] + 3) continue;                    // the track is in a tunnel under the building
    const txt = `${b.line} runs through a ${b.size.join(' x ')} m solid by ${bl ? owner(bl.src) : '?'} at ${b.at[0]}, ${b.at[2]}`;
    if (!skip(txt)) out.rails.push(txt);
  }
  out.summary.trackClashes = r.tracks.length;
  out.summary.groundOverRails = r.ground.length;
} catch (e) { out.rails.push('overlapDiag failed: ' + e.message); }

// ---- 3. roads through buildings ----
try {
  const R = await import('/src/route.js');
  const roads = (R.ROADS || []).slice();
  // roads that are not in ROADS: Jack's road up the Durango & Silverton valley
  const jr = T.jackRoadFx;
  if (jr && jr.frameAt) { const points = []; for (let d = 0; d <= jr.length; d += 3) { const f = jr.frameAt(d); points.push([f.x, f.z]); } roads.push({ id: 'jack-road', open: true, points }); }
  const seen = new Set();
  for (const road of roads) {
    const pts = road.points, overs = road.over || [];
    // (Dec 2026) the whole width of the asphalt is checked, not just its centre line: a two-lane country road or one
    // carriageway of a divided highway reaches this far either side of its line (city streets are the city's own)
    const RD = await import('/src/roads.js');
    const reachAt = (x, z) => (road.open ? 0 : RD.roadReachAt(road, x, z));
    const onBridge = (x, z) => overs.some((o) => {
      const [ux, uz] = o.dir || [1, 0], dx = x - o.x, dz = z - o.z, al = dx * ux + dz * uz, ac = -dx * uz + dz * ux;
      return Math.abs(al) < (o.half || 0) + Math.max(o.ramp || 0, o.rampB || 0) && Math.abs(ac) < 40;
    });
    for (let i = 0; i < pts.length; i++) {
      if (road.open && i === pts.length - 1) break;
      const a = pts[i], b = pts[(i + 1) % pts.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (let d = 0; d < len; d += 3) {
        const x = a[0] + (b[0] - a[0]) * d / len, z = a[1] + (b[1] - a[1]) * d / len;
        if (onBridge(x, z)) continue;
        const y = W.heightAt(x, z), reach = reachAt(x, z);
        for (const bl of W.BLOCKERS) {
          const dx = x - bl.cx, dz = z - bl.cz;
          if (Math.abs(dx) > bl.halfW + bl.halfL + 4 + reach || Math.abs(dz) > bl.halfW + bl.halfL + 4 + reach) continue;
          if (bl.topY < y + 0.6 || (Number.isFinite(bl.botY) && bl.botY > y + 2.5)) continue;
          const lx = dx * bl.cos - dz * bl.sin, lz = dx * bl.sin + dz * bl.cos;
          if (Math.abs(lx) > bl.halfW + 1.5 + reach || Math.abs(lz) > bl.halfL + 1.5 + reach) continue;
          const k = (road.id || road.name || '?') + '|' + owner(bl.src);
          if (seen.has(k)) continue; seen.add(k);
          const txt = `road ${road.id || road.name || '?'} runs into a ${(2 * bl.halfW).toFixed(1)} x ${(2 * bl.halfL).toFixed(1)} m solid by ${owner(bl.src)} at ${Math.round(x)}, ${Math.round(z)}`;
          if (!skip(txt)) out.roads.push(txt);
        }
      }
    }
  }
} catch (e) { out.roads.push('road check failed: ' + e.message); }

// ---- 4. airports clear of each other ----
// A big airport (and a cargo airport) is its own rectangle (in its frame: x -60 runway side .. 540 past the curb road, z +-460); a small field is a
// circle of 45 * S + 20 m (S = 3 or 4, as airports.js builds it). Two fields may not come within 60 m of each other.
{
  const big = [];
  for (const id in T.bigAirportsFx.byId) {
    const h = T.bigAirportsFx.byId[id], W2 = h.toWorld, [ox, oz] = W2(0, 0), [ax, az] = W2(1, 0), [bx, bz] = W2(0, 1);
    big.push({ name: h.name, ox, oz, ux: [ax - ox, az - oz], uz: [bx - ox, bz - oz], x0: -60, x1: 540, z0: -460, z1: 460 });
  }
  // the three cargo airports (cargoairports.js): the same frame, x -80 (the tower) .. 560 (the truck gate), z +-440
  for (const A of (await import('/src/route.js')).CARGO_AIRPORTS || []) {
    const c = Math.cos(A.yaw), sn = Math.sin(A.yaw);
    big.push({ name: A.name, ox: A.x, oz: A.z, ux: [c, -sn], uz: [sn, c], x0: -90, x1: 560, z0: -446, z1: 446 });
  }
  const gap = (f, x, z) => {                              // metres from (x, z) to the rectangle (0 inside)
    const dx = x - f.ox, dz = z - f.oz, lx = dx * f.ux[0] + dz * f.ux[1], lz = dx * f.uz[0] + dz * f.uz[1];
    return Math.hypot(Math.max(f.x0 - lx, 0, lx - f.x1), Math.max(f.z0 - lz, 0, lz - f.z1));
  };
  const edge = (f) => { const P = []; for (let k = 0; k <= 20; k++) { const t = k / 20; for (const [lx, lz] of [[f.x0 + (f.x1 - f.x0) * t, f.z0], [f.x0 + (f.x1 - f.x0) * t, f.z1], [f.x0, f.z0 + (f.z1 - f.z0) * t], [f.x1, f.z0 + (f.z1 - f.z0) * t]]) P.push([f.ox + lx * f.ux[0] + lz * f.uz[0], f.oz + lx * f.ux[1] + lz * f.uz[1]]); } return P; };
  const small = ((await import('/src/route.js')).AIRPORTS || []).map((a) => ({ name: a.name, x: a.x, z: a.z, r: 45 * (a.id === 'bandera' ? 3 : 4) + 20 }));
  for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
    const d = Math.min(...edge(big[i]).map(([x, z]) => gap(big[j], x, z)));
    if (d < 60) out.airports.push(`${big[i].name} and ${big[j].name}: ${d.toFixed(0)} m apart`);
  }
  for (const f of big) for (const s of small) { const d = gap(f, s.x, s.z) - s.r; if (d < 60) out.airports.push(`${f.name} and ${s.name}: ${Math.max(0, d).toFixed(0)} m apart`); }
  for (let i = 0; i < small.length; i++) for (let j = i + 1; j < small.length; j++) { const d = Math.hypot(small[i].x - small[j].x, small[i].z - small[j].z) - small[i].r - small[j].r; if (d < 60) out.airports.push(`${small[i].name} and ${small[j].name}: ${Math.max(0, d).toFixed(0)} m apart`); }
  out.summary.airportsChecked = big.length + small.length;
}

out.summary.solids = out.solids.length; out.summary.rails = out.rails.length; out.summary.roads = out.roads.length; out.summary.airports = out.airports.length;
out.summary.blockers = W.BLOCKERS.length;
return out;
