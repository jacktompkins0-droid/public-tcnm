// ARGS: [simSeconds, dt, sky]
const SIM = +(ARGS[0] || 600), DT = +(ARGS[1] || 0.1), SKY = ARGS[2] || 'day';
window.__tcnmNoRender = true; window.__tcnmDt = DT;
if (SKY !== 'auto') T.weatherFx.setSky(SKY);
const A = T.airliners, hubs = T.bigAirportsFx.byId, ids = T.PUBLIC_AIRPORTS.map(h => h.id);
const SPEC = {}; for (const t of T.bigAirportsFx.types) SPEC[t.typeName] = t;
function caps(f) {   // capsules in the plane's frame: [x0,z0,x1,z1,r]
  const p = f.plane, u = p.userData; if (u._caps) return u._caps;
  const { L, R, span } = u.size, c = u.cabin || {}; const half = span / 2;
  const chord = c.chord ?? L * 0.19, rootX = c.rootX ?? R, wingZ = c.wingZ ?? L * 0.05;
  // tip: measured from the mesh
  let tipZ = 0, n = 0, stabX = 0, stabZ = 0, minZ = 0; p.updateMatrixWorld(true); const inv = p.matrixWorld.clone().invert(); const v = p.position.clone();
  p.traverse(o => { if (!o.geometry || !o.geometry.attributes.position || o.isLine) return; const a = o.geometry.attributes.position; const m = inv.clone().multiply(o.matrixWorld);
    for (let i = 0; i < a.count; i += 1) { v.fromBufferAttribute(a, i).applyMatrix4(m); if (Math.abs(v.x) > half * 0.97 && Math.abs(v.x) < half * 1.05) { tipZ += v.z; n++; } if (v.z < minZ) minZ = v.z; if (v.z < -L * 0.3 && Math.abs(v.x) > stabX) { stabX = Math.abs(v.x); stabZ = v.z; } } });
  tipZ = n ? tipZ / n : wingZ - half * 0.5;
  u._caps = [[0, minZ + R, 0, L / 2 - R, R], [rootX, wingZ - chord * 0.5, half - 1, tipZ, 1.2], [-rootX, wingZ - chord * 0.5, -half + 1, tipZ, 1.2], [-stabX + 1, stabZ, stabX - 1, stabZ, 1.2], [0, wingZ - chord * 0.5, rootX + 4, wingZ - chord * 0.5, chord * 0.4], [0, wingZ - chord * 0.5, -rootX - 4, wingZ - chord * 0.5, chord * 0.4]];
  u._half = Math.max(half, L / 2 + 4);
  return u._caps;
}
function segD(a, b) {  // 2-D segment distance
  const [ax, az, bx, bz] = a, [cx, cz, dx, dz] = b;
  const pt = (px, pz, x0, z0, x1, z1) => { const ex = x1 - x0, ez = z1 - z0, l = ex * ex + ez * ez; let t = l ? ((px - x0) * ex + (pz - z0) * ez) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - x0 - ex * t, pz - z0 - ez * t); };
  const o = (x0, z0, x1, z1, x2, z2) => (x1 - x0) * (z2 - z0) - (z1 - z0) * (x2 - x0);
  if (o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0) return 0;
  return Math.min(pt(ax, az, cx, cz, dx, dz), pt(bx, bz, cx, cz, dx, dz), pt(cx, cz, ax, az, bx, bz), pt(dx, dz, ax, az, bx, bz));
}
function world(f) { const p = f.plane, c = Math.cos(p.rotation.y), s = Math.sin(p.rotation.y); return caps(f).map(([x0, z0, x1, z1, r]) => [p.position.x + x0 * c + z0 * s, p.position.z - x0 * s + z0 * c, p.position.x + x1 * c + z1 * s, p.position.z - x1 * s + z1 * c, r]); }
function clear(f, g) { let m = 1e9; const a = world(f), b = world(g); for (const p of a) for (const q of b) m = Math.min(m, segD(p, q) - p[4] - q[4]); return m; }
const gateT = {}, gaps = [], worst = {}, holds = {}; let t = 0, air = 0, moves = { dep: 0, arr: 0 }; const prevPhase = new Map(); const stillAir = new Map(); const stuck = []; const under = [];
for (const id of ids) gateT[id] = hubs[id].gates.map(() => ({ empty: 0, maxEmpty: 0 }));
let bagJobs = 0, fuelJobs = 0, swapHeld = 0;
const steps = Math.round(SIM / DT); const t0 = performance.now();
for (let i = 0; i < steps; i++) {
  T.step(); t += DT;
  for (const f of A) { const pp = prevPhase.get(f); if (pp === 'park' && f.phase !== 'park') moves.dep++; if (pp && pp !== 'park' && f.phase === 'park') moves.arr++; prevPhase.set(f, f.phase); if (f.bagBusy && !f._mb) bagJobs++; if (f.fuelBusy && !f._mf) fuelJobs++; f._mb = !!f.bagBusy; f._mf = !!f.fuelBusy; if (f.phase === 'park' && f.swapFor && (f.bagHold || f.fuelHold)) swapHeld += DT; }
  if (i % 3) continue;
  const day = T.weatherFx.state.dayness > 0.3;
  for (const id of ids) {
    const H = hubs[id], occ = new Set();
    for (const f of A) if (f.phase === 'park' && f.atId === id && f.gateIdx != null) occ.add(f.gateIdx);
    H.gates.forEach((g, k) => { const G = gateT[id][k]; if (occ.has(k) || !day) { if (G.empty > 20) gaps.push([id, k, +G.empty.toFixed(0), +t.toFixed(0)]); G.empty = 0; } else { G.empty += DT * 3; G.maxEmpty = Math.max(G.maxEmpty, G.empty); } });
    // ground clearance between airliners at this hub
    const near = A.filter(f => Math.hypot(f.plane.position.x - H.x, f.plane.position.z - H.z) < 900 && f.plane.position.y - H.y < 2.5);
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) {
      const f = near[a], g = near[b]; caps(f); caps(g);
      if (Math.hypot(f.plane.position.x - g.plane.position.x, f.plane.position.z - g.plane.position.z) > f.plane.userData._half + g.plane.userData._half) continue;
      const c = clear(f, g); const key = id; if (c < 1.0) { const w = worst[key] = worst[key] || { n: 0, min: 9, ex: [] }; w.n++; if (c < w.min) w.min = +c.toFixed(1); if (w.ex.length < 6 && (!w.ex.length || t - w.ex[w.ex.length - 1].t > 30)) w.ex.push({ t: +t.toFixed(0), c: +c.toFixed(1), a: f.plane.userData.airlinerType + '/' + f.phase + '/' + (f.g ? f.g.kind : '') + '/g' + f.gateIdx + '>' + f.destGateIdx, b: g.plane.userData.airlinerType + '/' + g.phase + '/' + (g.g ? g.g.kind : '') + '/g' + g.gateIdx + '>' + g.destGateIdx, la: H.toWorld ? null : null, pa: [Math.round(f.plane.position.x - H.x), Math.round(f.plane.position.z - H.z)] }); }
    }
  }
  // planes standing still in the air, or under the ground
  for (const f of A) { if (f.phase === 'park') { stillAir.delete(f); continue; } const p = f.plane.position, gnd = T.heightAt(p.x, p.z);
    if (p.y < gnd - 0.5 && under.length < 10) under.push([+t.toFixed(0), f.plane.userData.airlinerType, +(p.y - gnd).toFixed(1), Math.round(p.x), Math.round(p.z)]);
    const s = stillAir.get(f) || { x: p.x, z: p.z, T: 0 }; if (Math.hypot(p.x - s.x, p.z - s.z) < 0.5) { s.T += DT * 3; if (s.T > 90 && !s.rep) { s.rep = 1; stuck.push([+t.toFixed(0), f.plane.userData.airlinerType, f.role, f.fromId + '>' + f.toId, 'h=' + (p.y - gnd).toFixed(0), 's=' + (f.s | 0), f.g ? f.g.kind + ' g' + f.g.gate + ' by ' + (f.g.blockedBy ? f.g.blockedBy.plane.userData.airlinerType + '/' + f.g.blockedBy.phase : '-') + ' gateOK=' + f.g.gateOK + ' rw=' + f.g.rwOK : 'air orbit=' + (f._orbit || 0).toFixed(1) + ' plan=' + !!f.plan]); } } else { s.x = p.x; s.z = p.z; s.T = 0; s.rep = 0; } stillAir.set(f, s); }
}
let orbit = 0;
const out = { ops: T.gateOps.stats, dbg: T.gateOps.debug().filter(d => d.still > 20), sim: SIM, wall: ((performance.now() - t0) / 1000) | 0, planes: A.length, moves, bagJobs, fuelJobs, swapHeldS: Math.round(swapHeld), maxEmpty: {}, gaps: gaps.filter(g => g[2] > 60).length, gapsList: gaps.filter(g => g[2] > 60).slice(0, 30), overlaps: worst, stuck: stuck.slice(0, 20), under, parkedNow: {} };
for (const id of ids) { out.maxEmpty[id] = gateT[id].map(g => Math.round(g.maxEmpty)).join(' '); out.parkedNow[id] = A.filter(f => f.phase === 'park' && f.atId === id).length + '/' + hubs[id].gates.length; }
return out;
