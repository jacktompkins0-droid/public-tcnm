// node dev/test-alaska.mjs — the parts of the Alaska region that are plain maths (src/alaska.js and
// src/alaska-filters.js: the two files that load with the game). No browser needed.
// The tracks, trains and dispatcher need the real game: see dev/alaska-check.mjs.
import { ALASKA_ORIGIN, ALASKA_BOUNDS, ALASKA_MAIN_POINTS, WHITTIER_POINTS, ALASKA_STATIONS, WHITTIER_STATION, ALASKA_SEA_Y,
  alaskaGround, alaskaHeight, alaskaSnow, alaskaForest, alaskaGroundColor } from '../src/alaska.js';
import { isInAlaska, alaskaDistance, shouldBlockNonARR, alaskaTerrainHeight, clampAlaskaXZ } from '../src/alaska-filters.js';
import { readFileSync } from 'node:fs';
import { PLAN, planLat, nominalLayout, createPort } from '../src/alaska-portops.js';

let pass = 0, fail = 0;
const ok = (cond, what) => { if (cond) pass++; else { fail++; console.log('FAIL  ' + what); } };
const [OX, , OZ] = ALASKA_ORIGIN, B = ALASKA_BOUNDS;

// --- the pocket ---
ok(isInAlaska(OX, OZ), 'Anchorage is in Alaska');
ok(!isInAlaska(0, 0) && !isInAlaska(1650, -150), 'the main map is not in Alaska');
ok(alaskaDistance(OX, OZ) === 0 && alaskaDistance(B.minX - 500, OZ) === 500, 'distance to the pocket');
for (const st of [...ALASKA_STATIONS, WHITTIER_STATION]) ok(isInAlaska(OX + st.x, OZ + st.z), `${st.name} is inside the bounds`);
for (const p of [...ALASKA_MAIN_POINTS, ...WHITTIER_POINTS]) ok(isInAlaska(OX + p[0], OZ + p[2]), `route point ${p} is inside the bounds`);

// --- only Alaska Railroad trains ---
ok(shouldBlockNonARR(OX, OZ, 'TCNM Freight') === true, 'a TCNM train is blocked in Alaska');
ok(shouldBlockNonARR(OX, OZ, 'ARR Denali Star') === false, 'an ARR train is allowed in Alaska');
ok(shouldBlockNonARR(OX, OZ, '') === true && shouldBlockNonARR(OX, OZ, undefined) === true, 'a train with no name is blocked in Alaska');
ok(shouldBlockNonARR(0, 0, 'TCNM Freight') === false, 'nothing is blocked on the main map');

// --- staying inside ---
ok(clampAlaskaXZ(0, 0, 10) === null && clampAlaskaXZ(6000, 900, 10) === null, 'the clamp leaves the main map alone');
{
  const c = clampAlaskaXZ(B.maxX + 300, B.maxZ + 300, 10);
  ok(c && c.x === B.maxX - 10 && c.z === B.maxZ - 10, 'the clamp holds the north-east corner');
  const d = clampAlaskaXZ(OX + 5, OZ + 5, 10);
  ok(d && d.x === OX + 5 && d.z === OZ + 5, 'the clamp does not move a player who is inside');
}

// --- the land: finite everywhere, the same every time, dry under the rails, sea where the ships are ---
let bad = 0, lowest = Infinity, highest = -Infinity;
for (let x = B.minX; x <= B.maxX; x += 80) for (let z = B.minZ; z <= B.maxZ; z += 80) {
  const h = alaskaHeight(x, z);
  if (!Number.isFinite(h)) bad++;
  lowest = Math.min(lowest, h); highest = Math.max(highest, h);
  const c = alaskaGroundColor(x, z, h, [0, 0, 0], 0.4);
  if (!c.every((v) => v >= 0 && v <= 1)) bad++;
  const s = alaskaSnow(x, z, h), f = alaskaForest(x, z, h);
  if (!(s >= 0 && s <= 1 && f >= 0 && f <= 1)) bad++;
}
ok(bad === 0, `height, colour, snow and forest are sound over the whole pocket (${bad} bad)`);
ok(lowest >= ALASKA_SEA_Y - 8.01 && highest < 900, `heights are in range (${lowest.toFixed(1)} .. ${highest.toFixed(1)})`);
ok(alaskaHeight(OX + 333, OZ + 777) === alaskaHeight(OX + 333, OZ + 777), 'the land is the same every time it is asked');
ok(alaskaTerrainHeight(OX + 50, OZ + 50, 123) === alaskaHeight(OX + 50, OZ + 50), 'the filter returns the Alaska land inside the pocket');
ok(alaskaTerrainHeight(0, 0, 123) === 123, 'the filter leaves the main map alone');

// the valley floor follows the rails: before the track's shelf is cut, the land at a route point is within 3 m of the rail
for (const p of ALASKA_MAIN_POINTS) {
  const g = alaskaGround(OX + p[0], OZ + p[2]);
  ok(Math.abs(g.h - p[1]) < 3 && g.sea === 0, `land at main-line point ${p} is at the rail (${g.h.toFixed(2)} for ${p[1]}) and dry`);
}
// every route point is above the sea
for (const p of [...ALASKA_MAIN_POINTS, ...WHITTIER_POINTS]) ok(p[1] > ALASKA_SEA_Y + 1.5, `route point ${p} is above the sea`);
// open water beside both docks (east of the Seward dock, south of the Whittier dock) and none inland
ok(alaskaGround(OX + 120, OZ - 4300).sea > 0.9, 'Resurrection Bay is east of the Seward dock');
ok(alaskaGround(OX + 760, OZ - 3060).sea > 0.9, 'Passage Canal is south of the Whittier dock');
ok(alaskaGround(OX, OZ).sea === 0 && alaskaGround(OX + 40, OZ + 4600).sea === 0, 'no sea at Anchorage or Denali Park');
// Denali stands west of the line at Denali Park and is far higher than the track
ok(alaskaHeight(OX - 820, OZ + 4700) > 250, `Denali is a mountain (${alaskaHeight(OX - 820, OZ + 4700).toFixed(0)} m)`);
// no forest on the rails, none in the sea
ok(alaskaForest(OX + 150, OZ + 2200) === 0, 'no trees on the track at Talkeetna');
ok(alaskaForest(OX + 120, OZ - 4300) === 0, 'no trees in the bay');

// ---- the port of Whittier: the yard's plan (src/alaska-portops.js, plain maths; the view lays its rails from it) ----
// `al` is metres east of the branch's end along the track, `lat` metres to the south of the branch.
{
  const T = PLAN.tracks, ids = Object.keys(T).filter((k) => k !== 'B');
  const SIDE = 3.3, BODY = 2.72;                     // two tracks 3.3 m apart clear each other's cars with 0.6 m to spare (stock is 2.72 m wide)
  // where two tracks both run parallel they are a full track spacing apart
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const A = T[ids[a]], Bt = T[ids[b]], from = Math.max(A.par == null ? PLAN.W : A.par, Bt.par == null ? PLAN.W : Bt.par), to = Math.min(A.end == null ? 0 : A.end, Bt.end == null ? 0 : Bt.end);
    let least = Infinity;
    for (let al = from; al <= to; al += 1) least = Math.min(least, Math.abs(planLat(ids[a], al) - planLat(ids[b], al)));
    ok(least >= 5.4, `port tracks ${ids[a]} and ${ids[b]} are a track spacing apart where both run straight (${least.toFixed(2)} m)`);
  }
  // the standing room of every yard track is clear of the main line, and its west end is at the fouling point of its switch
  for (const id of ['Y1', 'Y2', 'Y3', 'T', 'Q']) {
    const [east, west] = PLAN.zones[id];
    let least = Infinity;
    for (let al = west; al <= east; al += 1) least = Math.min(least, Math.abs(planLat(id, al) - planLat('M', al)));
    ok(least >= SIDE, `cars standing on port track ${id} are clear of the main line (${least.toFixed(2)} m)`);
    const gap = Math.abs(planLat(id, west) - planLat(T[id].parent, west));
    ok(gap >= SIDE, `port track ${id}'s standing room stops clear of its switch (${gap.toFixed(2)} m from track ${T[id].parent})`);
    ok(east <= T[id].end - 1.5 && T[id].end < 0, `port track ${id} ends at a bumper short of the water (al ${T[id].end})`);
  }
  // the engine track: only the shunter uses it; it stands at HOME a full spacing from the main line, and nowhere in
  // the track's own room is its body over the main line's
  { const [east, west] = PLAN.zones.D; let least = Infinity; for (let al = west; al <= east; al += 1) least = Math.min(least, Math.abs(planLat('D', al) - planLat('M', al)));
    ok(least > BODY + 0.15, `the engine track's room is clear of the main line (${least.toFixed(2)} m)`);
    ok(Math.abs(planLat('D', PLAN.HOME) - planLat('M', PLAN.HOME)) >= 5.4 && PLAN.HOME < east && PLAN.HOME > west, 'the shunter stands a full track spacing from the main line'); }
  ok(planLat('Q', PLAN.Q_SPOT) === T.Q.lat && Math.abs(T.Q.lat - T.Y1.lat) > 60, 'the quay track runs under the crane, well away from the yard');
  for (const k of PLAN.COLS) ok(k < PLAN.zones.Q[0] && k > PLAN.zones.Q[1], `container column at al ${k} is beside the quay track's standing room`);
}
// ---- a long run of the port: the shunter and every car stay on their rails and never touch ----
// (dev/test-alaska-port.mjs is the full test, ships and cargo and the board as well; this is the rails alone, on the plan)
{
  const L = nominalLayout(), port = createPort(L, { seed: 907 }), S = port.S;
  const tab = {};                                   // route -> [s, al, lat] every metre from the dead end to the west end of the trunk
  const lineOf = (id) => {
    if (tab[id]) return tab[id];
    const plan = id === 'RR' ? 'Y1' : id, out = []; let s = 0, pl = null;
    for (let al = PLAN.tracks[plan].end; al >= PLAN.W; al -= 1) { const lat = planLat(plan, al); if (pl != null) s += Math.hypot(1, lat - pl); out.push([s, al, lat]); pl = lat; }
    return (tab[id] = out);
  };
  const at = (id, s) => { const t = lineOf(id); if (s >= t[t.length - 1][0]) return null; const i = Math.min(t.length - 1, Math.max(0, Math.round(s))); let j = i; while (j > 0 && t[j][0] > s) j--; while (j < t.length - 1 && t[j + 1][0] <= s) j++; return t[j]; };
  let off = 0, swipe = 0, lap = 0, checks = 0, moved = 0, least = Infinity, worst = '';
  const seenJobs = new Set();
  for (let i = 0; i < 24000; i++) {                 // 12,000 s: five turns of the road freight
    port.step(0.5);
    if (i % 4) continue;
    seenJobs.add(S.shunter.job);
    const cs = Object.values(S.consists), pts = [];
    for (const c of cs) {
      const r = L.R[c.route];
      checks++;
      if (!(c.s - c.len >= -1e-6 && c.s <= r.L + 1e-6 && Number.isFinite(c.s))) { off++; worst = `t=${S.t} ${c.id} on ${c.route} at ${c.s}`; }
      if (c.v !== 0) moved++;
      const q = [];
      for (let d = 0; d <= c.len; d += 1) { const p = at(c.route, c.s - d); if (p) q.push(p); }
      pts.push(q);
    }
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) for (const p of pts[a]) for (const q of pts[b]) {
      const dal = Math.abs(p[1] - q[1]), dlat = Math.abs(p[2] - q[2]);
      if (dal > 3) continue;
      if (dlat < 0.3) { if (dal < 0.5) { lap++; worst = `t=${S.t} ${cs[a].id} and ${cs[b].id} on one rail at al ${p[1]}`; } }
      else { const d = Math.hypot(dal, dlat); if (d < least) least = d; if (d < 2.9) { swipe++; worst = `t=${S.t} ${cs[a].id} and ${cs[b].id} ${d.toFixed(2)} m apart at al ${p[1]}`; } }
    }
  }
  ok(off === 0, `every rail vehicle at the port stays on its track over 12,000 s (${checks} checks, ${off} off) ${worst}`);
  ok(lap === 0, `no two rail vehicles at the port stand on the same piece of rail (${lap}) ${worst}`);
  ok(swipe === 0, `no rail vehicle at the port passes within 2.9 m of one on another track (least ${least.toFixed(2)} m, ${swipe} too close) ${worst}`);
  ok(moved > 2000, `the shunter and the road freight really move in that run (${moved} moving samples)`);
  for (const j of ['Sorting the inbound train', 'Pulling cars off the barge', 'Loading cars onto the barge', 'Flats from the crane to the departure track', 'Tank cars from the rack to the departure track'])
    ok(seenJobs.has(j), `the shunter does the job "${j}" in that run`);
  ok(S.stats.lifts > 20 && S.stats.moored >= 12, `the crane and the berths work in that run (${S.stats.lifts} lifts, ${S.stats.moored} ships made fast)`);
}
// ---- the Anchorage streetcar keeps to First Avenue, nowhere near the main line ----
{
  const src = readFileSync(new URL('../src/alaska-tram.js', import.meta.url), 'utf8');
  const m = /export const TRAM_LINE = \{\s*out: ([\d.]+), end: ([\d.]+)/.exec(src);
  ok(!!m, 'the streetcar line is laid out in src/alaska-tram.js (TRAM_LINE)');
  const out = m ? +m[1] : 0, end = m ? +m[2] : 0;
  ok(out - 1.4 > 40, `the streetcar track is ${out} m to the side of the main line: its cars cannot reach the railway`);
  ok(end > 100 && end < 175, `the streetcar line is ${2 * end} m long and stays on the avenue the town drapes (to al 175)`);
  ok(!/tracks\.lay\.\w+\s*=|allOpen\.push/.test(src), 'the streetcar does not add its track to the railway\'s own tables');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
