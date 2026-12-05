# Alaska region

The Alaska Railroad: Seward dock → Portage → Anchorage → Talkeetna → Denali Park → Healy → Fairbanks (13.4 km of
main line), with a branch from Portage to Whittier. It lives in its own pocket of the world, far east of the main
map: origin `[16000, 0, -8000]`, bounds x 14500..17700, z −13000..1400 (`ALASKA_BOUNDS` in `src/alaska.js`).
**In Alaska +z is north** (the opposite of the main map's compass). 1 unit = 1 m, compressed like the rest of the game.

The region files came from the `alaska-beta` branch with nothing calling them. Branch `fix/alaska-wiring`
(December 2026) wired them into the game and rewrote most of them, because they did not work as merged. This
file is the log: what is wired, how to build on it, what was tested, what is left.

## How it is wired

Three small hooks in shared files, everything else in `src/alaska*.js`:

| File | Hook |
|---|---|
| `src/main.js` | import from `alaska-boot.js`; `startAlaskaRegion({ scene, trains, player, toast })` after the player is made; `tickAlaskaRegion(dt, camera x, camera z)` in `frame()`; `shouldBlockNonARR(...)` at the top of `spawnConsist`; four G-menu entries (`alaskaTeleportItems()`) and their handler (`alaskaTeleport(name)`); `alaskaLocation(x, z)` in `updateLocation`; `TCNM.alaska` for tests |
| `src/world.js` | `heightRaw` returns `alaskaTerrainHeight(x, z)` inside the pocket (one line), so `heightAt`, the player, and the track carve all see Alaska's land |
| `src/route.js` | `clampPlayableXZ` keeps a player who is in the pocket inside it (`clampAlaskaXZ`); the main map's own edge is unchanged |

**Getting there:** the G menu, like the game's other far places: "🏔 Alaska Railroad" (Anchorage depot),
"Seward (Alaska)", "Denali Park (Alaska)", "Fairbanks (Alaska)". There is no walking or riding there from the
main map (it is 12 km of nothing away).

**Lazy.** Only `alaska.js`, `alaska-filters.js` and `alaska-boot.js` load with the game: numbers and maths, no
three.js objects. Everything else is fetched with `import()` and built in `loadAlaskaRegion()` (alaska-boot.js) the
first time the player teleports there, or the camera comes within 1.5 km of the pocket. A player who never goes
has no Alaska meshes, textures, trains or track tables.

**Culled.** When the camera is more than 3 km outside the pocket: the region's root group is hidden, its terrain
tiles are disposed, and the trains are no longer drawn, but the railway's clock runs on and they are brought up to the present when you come back (`ops.catchUp`). It comes back inside 2.4 km.
Inside Alaska: terrain tiles (400 m, 10 m grid) are built round the camera out to 2.8 km and dropped beyond
3.4 km; each port is hidden beyond 3.2 km; ARR cars are hidden beyond 2 km by `gfx/cull.js` like every train;
rails and ties stream in near the camera through the game's own `updateTrackLod`.

## The files

| File | What it is | Loaded |
|---|---|---|
| `alaska.js` | Route points, stations, bounds, and the land: `alaskaGround/alaskaHeight`, `alaskaSnow`, `alaskaForest`, `alaskaGroundColor`. Pure maths | with the game |
| `alaska-filters.js` | `isInAlaska`, `alaskaDistance`, `shouldBlockNonARR`, `alaskaTerrainHeight`, `clampAlaskaXZ`. Pure | with the game |
| `alaska-boot.js` | The only entry point: start, tick, lazy build, show/hide, teleports, location name | with the game |
| `alaska-integration.js` | `layAlaskaTracks()` (every rail and route table) and `setupAlaska(host)` (dispatcher + how it spawns trains) | on first visit |
| `alaskaops.js` | The dispatcher: six trains round closed cycles (line, turning loop, back), single-line keys, `catchUp`, `forecast`, ship calls. No three.js | on first visit |
| `alaska-stock.js` | ARR locomotives and cars, made from the game's shared builders | on first visit |
| `alaska-terrain.js` | The drawn ground (tiles), the spruce forest, the sea | on first visit |
| `alaska-scenery.js` | Stations (depot, platform, lamps), buffer stops, the off-grid cabin and look-outs | on first visit |
| `alaska-ports.js` | Seward and Whittier: quay, crane, ship, containers, shed, Begich Towers | on first visit |

## For whoever builds on this

**Go there in a test script** (headless Chrome, `dev/alaska-check.mjs`, or the console):

```js
await TCNM.alaska.goTo('anchorage');      // a station id, a name from TCNM.alaska.fx.spots, or { x, z }
const fx = TCNM.alaska.fx;                // null until built: { tracks, ops, root, terrain, scenery, ports, spots, warmTrack, buildMs }
```

`goTo` fetches and builds the region if need be, makes the ground under the spot, then puts the player there.
`TCNM.alaska.shown` says whether it is drawn; `TCNM.alaska.failed` holds the error if the build threw.
`dev/alaska-check.mjs --steps <file.mjs>` runs a list of `{ name, js, shot, wait }` steps in the real game and
writes results and screenshots.

**Ground height.**
- `heightAt(x, z)` (world.js) is the true land height in Alaska too, with the rail shelves carved. The player
  walks on it.
- `alaskaMeshHeightAt(x, z)` (alaska-terrain.js) is the DRAWN ground, the same triangles the tiles use (10 m
  grid). Stand models on this, not on `heightAt`: on a slope the two differ by up to a few decimetres.
- `alaskaGroundTop(cx, cz, yaw, halfW, halfL)` is the highest drawn ground under a rectangle: put a building's
  floor at this (plus a footing) and it cannot sink at any corner.
- The sea is at y = 0 (`ALASKA_SEA_Y`). Dry land never goes below 0.7.

**Distance along the line ↔ x, z.** `fx.tracks.lay.main` is an `OpenTrack`: s = 0 at the end of track on the
Seward dock, s = L ≈ 13,395 at the end of track at Fairbanks. `main.posAt(s, vec3)`, `main.tanAt(s, vec3)`,
`main.closestS(x, z)`. The side of the line: `n = (tan.z, −tan.x)` is the +x (east) side for a northbound
train; a positive offset along it is the WATER side at both ports. The other drawn tables are in
`fx.tracks.lay`: `whittier` (the branch, s = 0 at Portage junction), `sewardPort`, `sewardDock`,
`anchorageYard`, `healySpur`, `fairbanksYard`, `whittierDock`. Sidings lie 5.5 m centre to centre from the line
they follow. The ground is a level shelf (rail − 0.7) out to 22 m either side of the main line and the branch,
blending into the land by 72 m.

**Where things are** (`fx.tracks.at[id]` → `{ s, x, y, z, dir, side }`; `fx.tracks.S[id]` → s):

| Stop | s on main | x | rail y | z | depot side |
|---|---|---|---|---|---|
| Seward | 261 | 16000 | 2.0 | −12200 | west (−1) |
| Portage (junction) | 1912 | 16180 | 10.0 | −10600 | none (shelter) |
| Anchorage | 4526 | 16000 | 3.5 | −8000 | east (+1) |
| Talkeetna | 6751 | 16150 | 15.0 | −5800 | east |
| Denali Park | 9154 | 16040 | 48.0 | −3400 | east |
| Healy | 10354 | 16020 | 28.0 | −2200 | none (shelter) |
| Fairbanks | 13155 | 16000 | 6.0 | 600 | east |
| Whittier (on the branch, s 604) | — | 16640 | 2.6 | −10890 | north (−1) |

Ports: Seward's quay is on the east side of the main from s 32 to 258 (`fx.ports.seward`, stand at
`fx.spots['Seward dock']` ≈ 16006, −12324). Whittier's is on the south side of the last 240 m of the branch
(`fx.ports.whittier`, `fx.spots['Whittier dock']` ≈ 16782, −10942). Off-grid places: Denali Overlook (16150,
−3440), Remote Cabin (16323, −4990), Glacier Edge (16400, −10560). `fx.spots[name]` is a dry place to stand at
each station and place.

**Adding something that is built lazily and culled.** Put it in its own module and call it from
`loadAlaskaRegion()` in `alaska-boot.js`: add the file to the `Promise.all` of `import()`s, build into `root`
(or pass `root` as the parent), and keep the result in `fx`. Everything under `root` is hidden with the region
and never built for a player who does not go. If it has something to run each frame, call it from
`tickAlaskaRegion` (it only runs while Alaska is shown). If trees must keep off it, return circles
`{ x, z, r }` and add them to the `clear` list given to `createAlaskaTerrain`. Solid things: `env.addBlocker`,
things to stand on: `env.addWalkable` (both from world.js, passed in as `env`). Trains: only the dispatcher
spawns them (`host.spawn` in `setupAlaska`); an entry in `trains` with `dsAi: true` is left alone by main.js.

**Rules that bit already:** no `Math.random()` for layout (use a seeded generator); `mergeParts` rotates in XYZ
order, so pre-rotate geometry rather than combining `rx` with `ry`; `buildBlock` styles are only `glass`,
`office`, `brick`; a route table (a path trains follow over several drawn tracks) must be popped from
`TrackTable.allOpen` or the game draws and grades it as track; two tracks less than 16 m apart must be at the
same height or the higher one is left in the air (world.js holds the ground down to the lower).

## The build-out (towns, wildlife): how it plugs in

Branch `fix/alaska-buildout` builds on this one; its contract is `docs/alaska-buildout.md` on that branch.
`alaska-boot.js` already makes the calls it asks for, behind two switches near the top of the file:

```js
const BUILDOUT = { towns: false, wildlife: false };
```

Set each to `true` in the branch that has `src/alaska-towns.js` / `src/alaska-wildlife.js` (they are off here
because asking the browser for a file that is not there puts an error in the console). With them on:

- `buildAlaskaTowns(env)` and `buildAlaskaWildlife(env)` are called from `loadAlaskaRegion()` with
  `env = { parent, tracks, addBlocker, addWalkable, groundTop, groundAt }`. If one throws, the error is logged and
  the railway is still built.
- `towns.stations` is passed to `buildAlaskaScenery(..., { skip })`, so the plain depot, platform and lamps of
  `alaska-scenery.js` are left out at those stations. Buffer stops and the off-grid places stay.
- `towns.sites` are added to the forest's tree-free circles; `towns.spots` replace the standing spots (the G-menu
  teleports use them).
- `update(dt, { x, z })` runs every frame the region is shown; `setNight(k)` is called when the game's
  `weatherFx.state.nightness` changes (main.js passes it in as `nightness`).

This was run once with stand-in modules (not committed): both builders were called with that `env`, `update` ran
each frame, `setNight(0)` was sent by day, the depot at the stand-in's station was skipped, and the teleport used
its spot. The real towns and wildlife have not been run through it.

`alaska-stock.js` on that branch makes the trains longer (Denali Star about 113 m, coal train about 80 m).
A trial merge of this branch with that one (its commit 8f9e7ec, trains only) merged with no conflicts and passed
the full headless check: no errors, four simulated hours of the dispatcher, no two trains closer than 5.5 m.
Not looked at: whether the longer trains stand inside the platforms (40 to 84 m here) at their stops
(`routes.*.stops` in `alaska-integration.js` were set for the shorter trains).

## What was changed in the merged files

As merged, `startAlaskaRegion` built everything at start-up, and it could not have run: the lines were closed
`TrackTable` loops (the main line closed itself with a straight from Fairbanks back to Seward, through
Anchorage), the "sidings" were the main line itself, and the dispatcher was handed track tables where it
expected distances. So most files were rewritten rather than patched:

- `alaska.js`: rewritten. An open line with dead ends; heights re-set (sea level at the docks, Grandview,
  Broad Pass); a real land function (`alaskaGround`): a valley floor along the line, mountains either side,
  the Denali massif west of Denali Park, sea at Seward and Whittier; snow, forest and ground-colour functions.
  Bounds widened to x −1500..+1700 and moved here from the filters file.
- `alaska-filters.js`: it imported `alaska-integration.js` (and through it the tracks, dispatcher and stock),
  which would have loaded everything with the game; it now imports only `alaska.js`. `shouldBlockNonARR` is
  unchanged in what it allows (a name starting "ARR", or containing "Alaska" or "Denali"). `alaskaDistance`
  and `clampAlaskaXZ` added.
- `alaska-integration.js`: rewritten. Tracks are `OpenTrack`s; the Whittier branch leaves the main as a turnout
  and stays level with it until clear; real sidings at Seward (2), Anchorage, Healy, Fairbanks and Whittier;
  a route table for each of the three trains; trains are made with the game's `Train` class and added to
  `trains` as `dsAi` entries; a seeded generator instead of `Math.random()`.
- `alaskaops.js`: rewritten as a small state machine per train with single-line keys (one train between two
  passing places), a Healy coal train, and ship calls on a timetable.
- `alaska-stock.js`: reworked (still made from the shared builders: `buildRoadDiesel`, `buildCoachIn`, the
  freight car builders).
- `alaska-ports.js`: rewritten on the shared `buildGantryCrane`, `buildShed`, `buildBlock`, `roadCarFleet`,
  laid out from the dock track so nothing overlaps the rails.
- `alaska-boot.js`: rewritten (lazy build, culling, teleports, location name).
- `alaska-terrain.js`, `alaska-scenery.js`, `dev/alaska-check.mjs`: new.
- `src/alaska-main-wiring.txt`: removed (it described a wiring that was never done and no longer applies).

## Tested

`node dev/test-alaska.mjs` checks the plain maths (bounds, the spawn filter, the clamp, the land function): 92 checks.
`node dev/alaska-check.mjs --steps <file>` drives the real game in headless Chrome.


See the pull request description for the numbers of the last run. In short (headless Chrome, `?gfx=medium&fresh`):
the game loads with no console errors; nothing of Alaska but the three small files is fetched before going;
the teleport builds the region in about 0.3 s; rail is 0.67 to 0.90 m above the ground along every track; a
non-ARR train is refused at an Alaska station and allowed on the main map; the dispatcher ran four simulated
hours with no errors and no two trains closer than 5.5 m (a pass on parallel tracks); leaving hides the region
and frees its ground; coming back shows it.

## Not done / known rough edges

- No Whittier tunnel (the branch goes through an open cut), no bridges, no road crossings.
- No shared ship builder exists in the game: the ship at each quay is built in `alaska-ports.js`. There is
  about 6 m of water between the quay wall and the ship's side (the shared crane's reach is fixed).
- (Fixed 5 Dec 2026: trains used to turn at the ends by the engine changing ends instantly. They now drive round turning loops; see the last section.)
- Ship cars are for show: each ship call sets a block of cars on the dock siding at Seward or Whittier and the
  next call replaces them. No train collects or delivers them, the crane does not load them, and no train
  runs on the Whittier branch at all (the coastal freight runs Seward to Anchorage).
- Not tried: High/Ultra graphics, night lighting at the stations, multiplayer, the minimap in Alaska, driving
  an ARR train by hand, ground cover (grass, rocks) in Alaska.

## Turning loops, the timetable and the track gangs (5 Dec 2026)

**Every train runs round a closed cycle**: up the line, round a balloon loop, back down the line, round another
loop. The engine always leads and nothing ever changes ends. The pieces:

- `ALASKA_LOOPS` in `src/alaska.js`: seven loops (Anchorage, Ship Creek, Fairbanks, Nenana power plant, Healy,
  Seward, Whittier). `loopShape()` gives the exact arcs (a turnout arc, a short stem, then 60° / 300° / 60° of one
  radius, 75 m). The land model flattens the valley floor under them the way it does under the line.
- `layAlaskaTracks()` in `src/alaska-integration.js` builds the loop tracks, the passing sidings (Twentymile,
  Girdwood, Broad Pass) and the four **cycles** (`star`, `coast`, `glacier`, `coal`): each is one closed `TrackTable`
  with its stops and, for every single-line **key**, the spans of the cycle it covers.
- `src/alaskaops.js` moves the trains. A train takes every key from its tail to its next real stop in one go or
  not at all, and gives each back as its tail clears it. `pass` stops are places it only stops at if the way on
  is taken. There is no clock-slot timetable: the dispatcher is deterministic, so the same clock always gives the
  same railway. `ops.catchUp(t)` runs it forward without drawing (about a millisecond a simulated minute),
  `ops.forecast(seconds)` runs a copy ahead to say what leaves when (`TCNM.alaska.timetable()`).
- `alaska-boot.js` keeps the railway's clock (`railClock`) running from the start of the game, whether or not Alaska
  is loaded or shown, and catches the trains up when you arrive.

Trains: Denali Star and Aurora (Anchorage–Fairbanks, they pass at Broad Pass), Coastal Classic and Seward Freight
(Seward–Ship Creek), Glacier Discovery (Whittier–Ship Creek), Healy Coal (Healy tipple–Nenana power plant), plus
standing cars in the Anchorage, Fairbanks and Seward yards and the ship cars on the two docks.

**To add a train:** a line in `ALASKA_SERVICES` on an existing cycle, then `node dev/test-alaska-ops.mjs`. Two trains
on one cycle need a passing place between every pair of stops they can meet at; a seventh train on the Whittier
branch locked the line solid in the test and was taken out.

**Track gangs and the power plant** (`src/alaska-works.js`): sites are found, not placed: the first level spot
(ground 0.7 m under the rails out to 16 m) that is 300 m from every station and 90 m from every other track.
`TCNM.alaska.fx.works.gangs` lists them. The excavator is `construction.js`'s; the truck is the road-car `truck`
with `box: 'tipper'`.

**Tests:** `node dev/test-alaska.mjs`, `node dev/test-alaska-ops.mjs` (48 h of trains on the real layout: nothing
closer than 3.6 m, no wait over two minutes at a passing place, catch-up gives the same railway as running it),
and in the game `node dev/alaska-check.mjs --steps dev/alaska-trains-steps.mjs --shots <dir>`.
