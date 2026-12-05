# New York: the rebuild

Branch `fix/new-york`. Pictures: `docs/img/new-york/` (`<view>-before.jpg` is `main` before this work,
`<view>-after.jpg` is this branch). Everything below was looked at in the real game in headless Chrome
(`?gfx=medium&fresh`) unless it says otherwise.

## 1. What was wrong (the audit)

| # | What the player saw | Cause |
|---|---|---|
| 1 | Underground stations could not be reached: you walked over the stair wells | The whole city floor was one walkable slab; the highest floor always won |
| 2 | Subway lines ran through each other on the level, and the A line had a hairpin kink | Lines were drawn freehand, with no plan of which goes over which |
| 3 | No streets: one grey slab, no kerbs, no crossings, no lane lines | The ground was a single box |
| 4 | The film set stood across Broadway | Placed before the streets existed |
| 5 | Penn Station, Grand Central, the harbour and the statue were plain boxes | Old box builders |
| 6 | Subway trains were toy sized and the platforms did not match them | Cars not to scale |
| 7 | No street life: no lamps, trees, signals, signs, parked cars or people | Never built |
| 8 | Towers stood on the roadway in places | No lot plan |

Before: `top-city-before.jpg`, `aerial-before.jpg`, `penn-front-before.jpg`, `grand-central-before.jpg`,
`harbour-statue-before.jpg`, `subway-underground-before.jpg`, `subway-elevated-before.jpg`,
`times-square-before.jpg` and the others in the folder (26 in all).

## 2. What was rebuilt

| File | What it is |
|---|---|
| `src/nyplan.js` | The plan in metres: avenues and streets, sidewalks, the lines and their stations, where land is. Sidewalk at 2.03 m, roadway 10 cm below it |
| `src/nyground.js` | Roadway, kerbs, sidewalks, lane lines, crossings, medians, lawns, with holes for the stair wells and the open cut |
| `src/nycity.js` | The towers on 48 lots that keep clear of every street, stair and rail |
| `src/nysubway.js` | Five lines on three levels (elevated steel, the surface, tunnel), an open cut with a tunnel mouth, 12 stations: 4 elevated, 6 underground, 2 on the surface. Platforms 44 m for three 13 m cars; stairs you can walk both ways |
| `src/nylandmarks.js` | Penn Station (colonnade, five doorways, a glass barrel vault on steel trusses, clock, departures board, benches, a platform with an Amtrak train standing at it); Grand Central (three arched windows, paired columns, clock and Mercury group, copper roof); the harbour promenade, the cruise terminal, the pier; Liberty Island with the star fort, pedestal and statue (built at real metres, shown at 0.62) |
| `src/nystreets.js` | Parked cars, traffic, cobra-head street lamps that light at night, signals with mast arms at every crossing, street-name blades, hydrants, bins, mailboxes, street trees, about a hundred people |
| `src/nybatch.js` | A `CityBatch` cut into districts, so lamp posts and elevated steel behind the camera are not drawn |
| `src/newyork.js` | Plans at load (floors, walls, data the game needs); builds what you see the first time you come near; `batchCityStatics` after |
| `src/stock8.js` | Subway car built by the shared `buildSubwayCar142`; `buildNyAmtrakCar` exported (small edits) |
| `src/main.js` | Three small edits: three-car subway trains and a red Broadway Local; `newYorkFx` on `window.TCNM` for tests; the camera position passed to New York's `update` |
| `src/world.js` | New York pocket at 2.0 m on land; `addWalkable(..., under)` so a floor can have a room under it |
| `src/preload.js` | Regenerated (225 modules) |
| `dev/ny/` | `shoot.mjs` (pictures and in-game checks through Chrome), `audit.mjs` (the views), `checks.mjs` (footprints, walking, trains), `perf.mjs`, `sheet.py`, `keep.py` |

Times Square, Central Park and the film set are the old builders. The film set was only moved off Broadway.
The airport was left alone, as instructed.

## 3. What was tested and what was seen

All on the final code, after merging `main` at 1786ba7. `main` then moved to 7733189 (Alaska, no New York
files); after merging that I reran the footprint, walking and train checks (same results), both node test
files, and eight of the pictures. The frame-time, triangle and memory figures were not measured again.

- **Loads with no console errors**: every Chrome run below ended with `ERRORS 0`. Load time 9 to 12 s
  (`main` 9 to 11 s on the same machine).
- **Pictures**, day and night, of every rebuilt thing: 40 after-pictures in `docs/img/new-york/`, each one
  opened and looked at. A further 16 views were taken on the final code but not kept; those I looked at
  on earlier builds only.
- **Nothing on a rail or another building** (`dev/ny/checks.mjs`, step `footprints`): 48 lots, 4 landmarks
  and 10 stairs. 0 overlaps with a street (1.5 m clear), with each other, with a stair, with the sea, or
  with any rail that is not in a tunnel below.
- **Walking** (step `walking`): 33 of 33 routes pass. Street to platform and back at all 12 stations; 8 Av
  sidewalk, steps, doorway, hall, platform at Penn; the Penn arrival point out to the street; along the
  platform; promenade, pier, island; the promenade end to end; along the front of Grand Central. Walls and
  the standing train stop you. This uses the game's own `groundHeightAt` and `resolveBlockers` with the
  player's rules. It does not drive the real player with key presses.
- **Trains** (step `trains`): all 21 New York trains in the roster build without error. After 60 s of game
  time the five subway trains (3 cars, 41.0 m) are within 0.04 m of their rails sideways and 0.03 m in height.
- `node dev/tag-test.mjs`: 72 passed, 0 failed. `node dev/test-trainphysics.mjs`: every line ok.
  `node --check` passes on every changed file.

### Frame time, triangles, memory

The machine was shared with other agents, so frame times moved a lot between runs (the same spot gave
8.6, 10.1, 11.5 and 14 ms). Median frame time at eight spots, each pair run minutes apart:

| Run | `main` | this branch |
|---|---|---|
| first pair | 9.1 to 9.8 ms | 10.1 to 11.2 ms |
| second pair | 11.8 to 12.3 ms | 8.9 to 9.6 ms |
| final code, machine busiest (load 9) | not run | 14.1 to 15.8 ms |

I cannot say from these that the branch is faster or slower; the difference is inside the noise.

Triangles are not noisy, and here the branch is heavier. Average of 12 frames, shadow maps included:

| Place | `main` | this branch |
|---|---|---|
| Times Square | 0.93 M, 491 calls | 2.71 M, 624 calls |
| Penn Station | 0.81 M, 412 | 2.62 M, 584 |
| Grand Central | 0.97 M, 517 | 2.20 M, 619 |
| Harbour | 1.11 M, 636 | 2.41 M, 754 |
| North elevated | 1.13 M, 487 | 2.99 M, 880 |
| Statue island | 0.98 M, 511 | 1.90 M, 614 |
| For scale: where the game starts | 3.85 M, 1,902 calls | same code |

The first build of this branch drew 5.6 to 6.1 M (one-frame samples). People and parked cars now stand in
districts that are switched off beyond 105 m and 170 m and left out when behind the camera; traffic uses
the lighter car; lamp posts and elevated steel are cut into districts. What is left is mostly people
(about 10,000 triangles each), parked cars (about 5,000 each) and street trees.

Memory (JS heap after a forced garbage collection): before New York is visited 868 MB (`main` 877 MB).
After it is built 941 MB (`main` 874 MB): **about 70 MB more once you have been to New York**, all of it
geometry. I did not free it after upload because the game recovers from a lost graphics context by
uploading again. The first visit builds New York in 190 to 330 ms, one hitch.

### Not tested

- Not played by hand: no key presses, no real phone or tablet, no real GPU other than this Mac's.
- Frame time on a tablet. The triangle counts above are the honest warning.
- Driving a subway train as the player, boarding at a platform, the roster trains running on New York's
  lines (they were built, not run; only the five resident subway trains were run).
- Player-driven cars on the new streets, the drone, rain, snow, the `low` and `high` graphics settings.
- Walking into every building lot edge; only the routes listed.

## 4. What is still old or wrong

- Times Square, Central Park and the film set are the old box builders.
- The airport terminal turns a blank wall to 42 St (airport not touched).
- Grand Central has no inside; the doors do not open.
- People are the game's station figures: toy-like, and they stand still. There are fewer in Times Square
  than a real one has.
- The statue's face and robe are simple; the whole monument is at 0.62 of real size.
- Underground platforms show sun shadows by day (the street above does not shade them).
- Penn's platform is low (0.45 m), so the step into the train is high.
- Player-driven cars sit about 7 cm above the asphalt.
- People appear at 105 m and parked cars at 170 m; you can see them arrive.
- Big flat lawns in Battery Park and round the airport.
- New York draws two to three times the triangles it did, and holds about 70 MB more once built.
