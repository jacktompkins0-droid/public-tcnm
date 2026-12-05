// node dev/test-alaska.mjs — the parts of the Alaska region that are plain maths (src/alaska.js and
// src/alaska-filters.js: the two files that load with the game). No browser needed.
// The tracks, trains and dispatcher need the real game: see dev/alaska-check.mjs.
import { ALASKA_ORIGIN, ALASKA_BOUNDS, ALASKA_MAIN_POINTS, WHITTIER_POINTS, ALASKA_STATIONS, WHITTIER_STATION, ALASKA_SEA_Y,
  alaskaGround, alaskaHeight, alaskaSnow, alaskaForest, alaskaGroundColor } from '../src/alaska.js';
import { isInAlaska, alaskaDistance, shouldBlockNonARR, alaskaTerrainHeight, clampAlaskaXZ } from '../src/alaska-filters.js';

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

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
