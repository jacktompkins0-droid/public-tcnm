// dev/ny/checks.mjs — the checks for New York that are not pictures. Steps for shoot.mjs:
//   node dev/ny/shoot.mjs --steps dev/ny/checks.mjs --out <dir>
// 1 footprints   no building or landmark stands on a street, on another building, on a stair, or on a rail
// 2 walking      from the street to every platform (stairs down and up), through Penn Station, along the pier
// 3 trains       every New York train in the roster builds; the five subway trains run and stay on their rails
// Walking uses the game's own ground and wall functions (world.js) with the player's own rules: feet follow
// the ground, a wall pushes you back, a step taller than 2.4 m is refused.
const SETUP = `
window.NYC = await (async () => {
  const W = await import('/src/world.js'), PLAN = await import('/src/nyplan.js'), CITY = await import('/src/nycity.js');
  const NY = PLAN.NY, fx = TCNM.newYorkFx;
  fx.build();
  // walk a path of [x, z] (world metres) from feet height y0; returns what happened
  function walk(name, pts, y0, want) {
    const pos = { x: pts[0][0], y: y0 == null ? W.groundHeightAt(pts[0][0], pts[0][1]) : y0, z: pts[0][1] };
    let maxStep = 0, stuck = null, minY = pos.y, maxY = pos.y, at = null;
    for (let k = 1; k < pts.length && !stuck; k++) {
      for (let guard = 0; guard < 4000; guard++) {
        const dx = pts[k][0] - pos.x, dz = pts[k][1] - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.25) break;
        const ox = pos.x, oz = pos.z;
        pos.x += dx / d * 0.2; pos.z += dz / d * 0.2;
        W.resolveBlockers(pos);
        if (Math.hypot(pos.x - ox, pos.z - oz) < 0.04) { stuck = { leg: k, x: +(pos.x - NY.x).toFixed(1), z: +(pos.z - NY.z).toFixed(1), y: +pos.y.toFixed(2) }; break; }
        const g = W.groundHeightAt(pos.x, pos.z, pos.y), gap = g - pos.y;
        if (gap <= 2.4) { if (Math.abs(gap) > maxStep) { maxStep = Math.abs(gap); at = [+(pos.x - NY.x).toFixed(1), +(pos.z - NY.z).toFixed(1), +pos.y.toFixed(2), +g.toFixed(2)]; } pos.y = g; }
        minY = Math.min(minY, pos.y); maxY = Math.max(maxY, pos.y);
      }
    }
    const ok = !stuck && maxStep < 0.75 && (want == null || Math.abs(pos.y - want) < 0.15);
    return { name, ok, endY: +pos.y.toFixed(2), want: want == null ? null : +want.toFixed(2), maxStep: +maxStep.toFixed(2), at, minY: +minY.toFixed(2), maxY: +maxY.toFixed(2), stuck };
  }
  return { W, PLAN, CITY, NY, fx, walk };
})();`;

const FOOT = `
const { W, PLAN, CITY, NY, fx } = NYC, bad = [];
const R = [];                                                   // [name, x0, x1, z0, z1, top]
CITY.LOTS.forEach((l, i) => R.push(['lot' + i + ' (' + l[0] + ',' + l[1] + ')', l[0] - l[2] / 2, l[0] + l[2] / 2, l[1] - l[3] / 2, l[1] + l[3] / 2, l[4]]));
const nLots = R.length;
R.push(['Penn Station', -134.2, -88.2, 9.8, 60.2, 16], ['Grand Central', 88.2, 134, 22, 74, 30], ['Cruise terminal', 166.5, 177, -80, -50, 7], ['Film set', -135, -87, 68, 104, 14]);
const hit = (a, b, pad = 0) => a[1] < b[2] + pad && a[2] > b[1] - pad && a[3] < b[4] + pad && a[4] > b[3] - pad;
for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) if (hit(R[i], R[j])) bad.push(R[i][0] + ' overlaps ' + R[j][0]);
for (const r of R) {
  for (const e of PLAN.EW) if (hit(r, [0, e.x0, e.x1, e.z - e.hw, e.z + e.hw], 1.5)) bad.push(r[0] + ' is on or within 1.5 m of ' + e.name);
  for (const a of PLAN.NS) if (hit(r, [0, a.x - a.hw, a.x + a.hw, a.z0, a.z1], 1.5)) bad.push(r[0] + ' is on or within 1.5 m of ' + a.name);
  for (const [x, z] of [[r[1], r[3]], [r[2], r[3]], [r[1], r[4]], [r[2], r[4]]]) if (!PLAN.onLand(x, z)) bad.push(r[0] + ' is off the land');
  // rails: any track of the game within 3 m (plan) of the footprint that is not in a tunnel well below it
  let rail = null;
  for (let x = r[1]; x <= r[2] + 0.01 && !rail; x += Math.min(3, r[2] - r[1])) for (let z = r[3]; z <= r[4] + 0.01 && !rail; z += Math.min(3, r[4] - r[3])) {
    for (const h of W.railsNear(NY.x + x, NY.z + z, 3)) if (h.y > PLAN.GY - 3 && h.y < PLAN.GY + r[5] + 1) rail = { x, z, y: +h.y.toFixed(1) };
  }
  if (rail && r[0] !== 'Penn Station') bad.push(r[0] + ' has a rail through it at ' + JSON.stringify(rail));
}
// stairs: the wells in the sidewalk and the stairs up to the elevated stations
let stairs = 0;
for (const st of fx.allStops) {
  const k = st.def.kind, lt = st.def.lat || 6.8;
  const a = k === 'ug' ? st.F.P(2, lt - 1) : k === 'el' ? st.F.P(2, 5.8) : null, b = k === 'ug' ? st.F.P(12.4, lt + 1) : k === 'el' ? st.F.P(20.2, 7.8) : null;
  if (!a) continue;
  stairs++;
  const s = [st.name + ' stair', Math.min(a[0], b[0]) - NY.x, Math.max(a[0], b[0]) - NY.x, Math.min(a[1], b[1]) - NY.z, Math.max(a[1], b[1]) - NY.z];
  for (const r of R) if (hit(r, s, 0.2)) bad.push(s[0] + ' runs into ' + r[0]);
  for (const e of PLAN.EW) if (hit(s, [0, e.x0, e.x1, e.z - e.hw, e.z + e.hw])) bad.push(s[0] + ' is in the roadway of ' + e.name);
  for (const av of PLAN.NS) if (hit(s, [0, av.x - av.hw, av.x + av.hw, av.z0, av.z1])) bad.push(s[0] + ' is in the roadway of ' + av.name);
}
return { lots: nLots, landmarks: R.length - nLots, stairs, problems: bad };`;

const WALK = `
const { W, PLAN, NY, fx, walk } = NYC, out = [];
const L = (x, z) => [NY.x + x, NY.z + z];
for (const st of fx.allStops) {
  const k = st.def.kind, F = st.F, lt = st.def.lat || 6.8, kiosk = [st.kiosk.x, st.kiosk.z];
  if (k === 'ug') out.push(walk(st.name + ': street, stair down, platform', [kiosk, F.P(12.2, lt), F.P(2.4, lt), F.P(0.5, lt), F.P(0.5, 3.4), F.P(-12, 3.4)], null, st.y));
  else if (k === 'el') out.push(walk(st.name + ': street, stair up, platform', [kiosk, F.P(20, 6.8), F.P(2.2, 6.8), F.P(0.5, 6.8), F.P(0.5, 3.4), F.P(-12, 3.4)], null, st.y));
  else out.push(walk(st.name + ': street, steps, platform', [kiosk, F.P(PLAN.PLATFORM_LEN / 2 + 2.6, 3.4), F.P(0, 3.4)], null, st.y));
  // …and back up (or down) to the street
  if (k === 'ug') out.push(walk(st.name + ': platform back up to the street', [F.P(-12, 3.4), F.P(0.5, 3.4), F.P(0.5, lt), F.P(2.4, lt), F.P(12.2, lt), kiosk], st.y, PLAN.GY));
  if (k === 'el') out.push(walk(st.name + ': platform back down to the street', [F.P(-12, 3.4), F.P(0.5, 3.4), F.P(0.5, 6.8), F.P(2.2, 6.8), F.P(20, 6.8), kiosk], st.y, PLAN.GY));
}
const FY = PLAN.WALK_Y + 0.45;
out.push(walk('Penn: 8 Av sidewalk, steps, doorway, hall, platform', [L(-87, 43), L(-92, 43), L(-96.5, 43), L(-108, 40), L(-119, 39), L(-124.2, 42)], null, FY));
out.push(walk('Penn: arrival point to the 8 Av sidewalk', [[fx.penn.spawn.x, fx.penn.spawn.z], L(-96.5, 35), L(-92, 35), L(-87, 36.5)], null, PLAN.GY));
out.push(walk('Penn: along the platform beside the train', [L(-124.6, 14), L(-124.6, 56)], null, FY));
out.push(walk('Harbour: promenade, pier, island', [L(176, 45), L(250, 45), L(256, 45), L(262, 62)], null, PLAN.GY + 0.1));
out.push(walk('Harbour: promenade end to end', [L(178.1, -215), L(178.1, -46), L(176, -30), L(176, 160)], null, PLAN.GY));
out.push(walk('Grand Central: along the front on 5 Av', [L(87.6, 18), L(87.6, 78)], null, PLAN.GY));
// walls that must stop you
const wall = (name, a, b) => { const r = walk(name, [a, b], null, null); return { name, ok: !!r.stuck, stuck: r.stuck }; };
out.push(wall('Penn: a wall between the doorways stops you', L(-92, 23), L(-99, 23)));
out.push(wall('Grand Central: the front wall stops you', L(86, 48), L(100, 48)));
out.push(wall('Penn: the train at the platform stops you', L(-125, 30), L(-131, 30)));
const sp = (n, p) => ({ name: n + ': arrival point is on a floor', ok: Math.abs(W.groundHeightAt(p.x, p.z) - (n === 'Penn' ? FY : PLAN.GY + 0.1)) < 0.2, y: +W.groundHeightAt(p.x, p.z).toFixed(2) });
out.push(sp('Penn', fx.penn.spawn), sp('Liberty', fx.liberty));
return { passed: out.filter((r) => r.ok).length, of: out.length, failed: out.filter((r) => !r.ok), all: out.map((r) => r.name + ' ' + (r.ok ? 'ok' : 'FAIL') + (r.endY != null ? ' end ' + r.endY + ' step ' + r.maxStep : '')) };`;

const TRAINS = `
const { NY, fx } = NYC, out = { built: [], failed: [] };
for (const def of TCNM.ROSTER.filter((d) => d.nyOnly)) {
  try {
    const cars = def.make();
    if (!cars.length || cars.some((c) => !c || !c.group || !(c.length > 0))) throw new Error('bad car');
    out.built.push(def.name + ' (' + cars.length + ')');
  } catch (e) { out.failed.push(def.name + ': ' + e.message); }
}
// the five subway trains: run the game a minute, then every car must still be on its line
const names = ['Broadway Local', 'Broadway Express', 'Lexington Local', '7 Flushing', 'A Train'];
NYS.go(0, 48); NYS.run(1800, 1 / 30);
out.subway = names.map((n) => {
  const e = TCNM.trains.find((t) => t.def && t.def.name === n);
  if (!e) return n + ': NOT FOUND';
  const tr = e.train, T = tr.table, v = new (TCNM.camera.position.constructor)();
  let worst = 0, worstY = 0;
  for (const c of tr.cars) { const p = c.group.position; T.posAt(T.closestS(p.x, p.z), v); worst = Math.max(worst, Math.hypot(p.x - v.x, p.z - v.z)); worstY = Math.max(worstY, Math.abs(p.y - v.y)); }
  return n + ': ' + tr.cars.length + ' cars, ' + tr.length.toFixed(1) + ' m long, furthest off the rail ' + worst.toFixed(2) + ' m sideways, ' + worstY.toFixed(2) + ' m in height';
});
return out;`;

export default [
  { js: SETUP },
  { name: 'footprints', noshot: true, js: FOOT },
  { name: 'walking', noshot: true, js: WALK },
  { name: 'trains', noshot: true, js: TRAINS },
];
