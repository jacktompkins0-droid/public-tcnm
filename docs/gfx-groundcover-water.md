# Ground cover and water (branch `claude/gfx-groundcover-water-5f6048`)

15 November 2026. One of several graphics branches worked on side by side; this one owns
`src/gfx/terrain.js`, `src/gfx/water.js`, `src/gfx/trees.js` and the new files below.

## What was built

### Ground cover: `src/gfx/groundcover.js` (new)

Grass, wildflowers, scrub and stones on the ground near the camera, on Ultra and High. Off on Medium.

- **What grows where** comes from the land's own colour (`zoneColor` in `world.js`), so it follows every
  region without a list of regions:
  - Texas grassland: bunch grass, tall grass in seed, the odd broad-leaved weed, bluebonnets and blanket
    flowers in drifts.
  - Desert and badlands: dry straw-coloured bunch grass, grey-green sage scrub, small stones.
  - The mountains (Durango & Silverton and the old Colorado): a valley meadow of bunch grass, seeding
    grass, ferns, daisies, paintbrush and lupine, low willow scrub, boulders; stones and a little grass on
    bare rock; nothing on snow.
  - Dark forest floor (north, Arkansas): grass and ferns.
- **Beside the railway**: nothing within 4.4 m of a track centre, then thin, short, dry weeds out to about
  11 m (the brown track bed), then the land's own cover.
- **Beside a road, a platform, a building or anything else built**: a bare shoulder of about 0.8 m, then a
  verge about 3 m wide where the cover is short, thin and dry, then the full cover.
- **Eight plant pictures** are drawn once at start-up on a canvas with a seeded generator (1024 x 512,
  no download). They are grey, so the land's colour tints leaf and stem; petals keep their own colour.
  Each plant is three crossed cards (6 triangles), lit as the ground it stands on. Stones are a small
  lumpy mesh (`rockGeometry` in `trees.js`).
- **One fixed pool, never resized.** The land is cut into square cells. Two grids of cells follow the
  camera and wrap round: a dense one near your feet (4 m cells) and a thin one out to the fade distance
  (8 m cells). A cell that falls off the back is reused for the one coming in at the front.

  | | near grid | far grid | plants | stones | fade distance |
  |---|---|---|---|---|---|
  | Ultra | 14 x 14 cells, 40 a cell | 22 x 22 cells, 44 a cell | 29,136 | 1,452 | 80 m |
  | High | 10 x 10 cells, 28 a cell | 16 x 16 cells, 30 a cell | 10,480 | 512 | 56 m |
  | Medium | off | off | 0 | 0 | |

- **The same world on every load**: what stands in a cell comes from a hash of the cell's place
  (`mulberry32`), never `Math.random()`.
- **No popping**: each plant shrinks to nothing at its own distance in the vertex shader (so the cover
  thins out instead of ending at a line), and cells are filled 8 m beyond the furthest of those distances.
- **Wind**: the same sway formula and phase as `TREE_MAT`, so a meadow moves with the wood behind it.
- It stands on `meshHeightAt`, casts no shadow, receives shadows, and is hidden when the camera is more
  than 110 m above the ground or more than 6 m below it. It respects the tunnel cutaway.

### The ground maps: `src/gfx/groundmap.js` (new)

Two small straight-down pictures round the camera that shaders read. Both are redrawn only when the
camera has moved a fair way, never every frame.

- **Height map** (all tiers): the terrain alone into a depth texture, 640 m across (512 x 512 on Ultra and
  High, 256 x 256 on Medium). The water reads it to know its own depth at every pixel.
- **Cover mask** (Ultra and High): everything else in the scene, kept only where it lies within a band from
  0.6 m below to 2.4 m above the drawn ground (red), plus water standing over the ground (green). The
  ground cover's vertex shader shrinks to nothing wherever the mask is set. This is why no rule has to
  know about each road, platform, slab or floor: if it is drawn on the ground, cover does not grow there.
  Roofs and bridges high above the ground and subways far below it are outside the band and do not count.
  Buildings, floors and decks from `BLOCKERS`, `INTERIORS` and `WALKABLES` are also excluded on the CPU.

### Water: `src/gfx/water.js` (rewritten, same `makeWaterMaterial` call)

- **Depth colour**: pale and clear over the shallows at the bank, the material's own colour (a little
  darker) in the channel. Works on every water body that sits in the terrain, with no change to callers.
- **Shore foam**: a soft white line where water meets land, broken up by two drifting noises and
  breathing in and out.
- **Flow**: `riverFlowMaterial(base)` and `addRiverFlow(geometry)` give a river ribbon a direction and a
  speed (downhill is downstream; about 0.7 m/s on the Texas river, 2 to 4 m/s on steep stretches of the
  D&S river). The ripples are carried downstream, faster and rougher in rapids, with streaks of white
  water where it is fast. Wired into `river.js` (the Texas river) and `durango.js` (the D&S river).
- **Sun glitter**: a finer set of ripples catches the sun in sharp points, strongest when the sun is low.
- **Reflections** are the live sky's environment map, as before. At a grazing angle the surface now goes
  fully reflective even where it is shallow and clear. There is **no planar reflection pass at any tier**.
- `shore: false` turns the depth and foam off for water in a built basin. The two swimming-pool materials
  (`mansion.js`, `glassmansions.js`) are marked that way.
- Medium uses two ripple layers instead of three.

### Wiring in shared files (a few lines each)

- `src/main.js`: import, `startGroundFx({ scene, renderer })` after `initRealism`, `updateGroundFx(camera, dt)`
  beside `updateTreeLod`.
- `src/world.js`: exports `groundColorAt` (= `zoneColor`), `nearestTrackAt` (= `nearestTrack`) and
  `terrainGroup()`.
- `src/river.js`, `src/durango.js`: the river ribbon uses `riverFlowMaterial(...)` and `addRiverFlow(...)`.
- `src/mansion.js`, `src/glassmansions.js`: `shore: false` on the pool water.
- `src/gfx/terrain.js`: `terrainMaterial()` returns the terrain material. `src/gfx/trees.js`: `rockGeometry()`.

### Test rig: `dev/gfxbench.js` (new, not loaded by the game)

`const B = (await import('/dev/gfxbench.js')).default` in the console. Holds the camera at a spot, on foot
or at a train window; takes the standard pictures; times frames with the GPU's work included; and times a
thing on against off by switching it every other frame (`B.pair`). The header of the file lists the calls.

## Pictures

Before on the left, after on the right. Ultra "before" pictures were taken at the resolution the game's
own governor had dropped to (0.6), the "after" ones at full resolution; nothing else differs.

- `docs/img/gfx-groundcover-water/ultra-day-cover.jpg`: train window and on foot in Texas grassland, desert
  from a train window, badlands on foot.
- `docs/img/gfx-groundcover-water/ultra-day-canyon-rivers.jpg`: the D&S canyon and meadow from a train
  window, the Texas river, the D&S river.
- `ultra-golden-cover.jpg`, `ultra-golden-canyon-rivers.jpg`: the same eight at the game's "sunset" sky.
- `medium-day.jpg`, `medium-golden.jpg`: Medium (no ground cover; new water).
- `ultra-checks.jpg`: a road with its verge, Durango town beside the depot, a station platform, the D&S
  lake shore, sun glitter on the Texas river at sunset, the D&S yard from a train window.

## Frame time

Measured in the desktop app's built-in browser at 1280 x 720 while seven other sessions were running their
own copies of the game on the same Mac. Plain before-and-after timings were useless (the same test read
20 percent faster and 100 percent slower on two runs), so each thing was switched off and on every other
frame for 240 to 300 frames and the two sets compared. "p10" is the 10th percentile (the least disturbed
frames). All times are milliseconds for a whole frame with `gl.finish()`.

**Ultra, full setting (pixel ratio 2 = 2560 x 1440, occlusion on)**

| view | frame without | cover drawing adds (p10 / median) | keeping it filled, mean per frame |
|---|---|---|---|
| Texas grassland, standing | 51.6 p10, 77.4 median | -3.4 / +5.0 (noise either way) | 0.30 |
| Texas, train window at 40 m/s | 38.9, 45.9 | +0.9 / +1.1 (2.3% / 2.4%) | 0.82 |
| Desert, train window at 40 m/s | 37.0, 51.7 | +1.2 / +1.3 (3.2% / 2.5%) | 0.49 |
| D&S meadow, train window at 15 m/s | 25.7, 36.3 | -0.7 / +1.4 (-2.7% / +3.9%) | 0.13 |

"Keeping it filled" is the whole `updateGroundFx` call: filling cells and redrawing the two maps. The mask
was redrawn 6 times in 312 frames at 40 m/s and took 7 to 14 ms each time on this loaded machine, so the
worst single update was 10 to 35 ms: a redraw is a visible cost in that one frame, not on average.
Altogether the cover is about 2 ms on a 40 to 47 ms frame at a train window, **about 4 to 5 percent**.

| water (drawn against not drawn) | old water adds (p10) | new water adds (p10 / median) |
|---|---|---|
| Texas river, Ultra full | 0.0 | +1.2 / +1.9 |
| D&S river, Ultra full | +0.2 | +2.4 / -0.5 |
| Texas river, Ultra at the governor's floor (0.6, no occlusion) | -0.1 | +0.7 / -1.1 |
| D&S river, Ultra at the floor | +0.3 | +0.4 / -0.1 |
| Texas river, Medium (1.25) | +0.1 | +0.6 / +0.6 |
| D&S river, Medium | +0.1 | +0.2 / +0.2 |

So the new water costs roughly 1 to 2 ms more than the old at full Ultra when a river fills a good part
of the screen (3 to 5 percent), and 0.1 to 0.5 ms more on Medium (1 to 3 percent) in a river view.
**Medium is unchanged away from water** (the height map costs 0.01 ms a frame on average; it was redrawn
once in 312 frames at 40 m/s, 1 ms). Medium is not strictly unchanged beside a river.

High was loaded and looked at, not timed.

## Memory and loading

- No new files to download. The plant pictures are drawn in the browser.
- Graphics memory added: Ultra about 5.9 MB (instance buffers 1.0 MB, plant pictures with their smaller
  copies 2.8 MB, the two maps 2.3 MB), High about 4.8 MB, Medium about 0.3 MB (the height map).
- JavaScript heap after loading read 1,223 to 1,249 MB with the change and 1,227 to 1,278 MB without: no
  difference that can be told from run to run. The loading peak was not measured.

## What was tested

- Ultra, High and Medium each loaded with no console errors and no shader errors.
- The eight standard views by day and at the "sunset" sky on Ultra and Medium, before and after.
- Looked at and found clear of cover: rails and ballast, a highway, the Bandera Junction platform, the
  Durango depot platform and town street, the D&S yard, river and lake water.
- At 83 m/s (300 km/h) on High the queue of cells waiting to be filled averaged 3 and peaked at 19, all of
  them beyond the fade distance.

## After the rebase (evening, 15 November)

`main` took in the bug sweep, cascaded shadows and night lighting, the trains and the buildings work while
this was being written. The branch was rebased on it (`35ab18e`); the only conflict was two neighbouring
lines in `src/main.js`. The game was then loaded again on Ultra: no console errors, and grassland on foot
and from a train window, the road verge, the D&S meadow, both rivers, sun glitter at sunset and a night
view were looked at and are as before. The frame times above were measured **before** the rebase, against
the old single shadow map; they were not measured again. High and Medium were not loaded again.

Two things in this code lean on the shadow work and were checked by reading it: the map passes switch
`renderer.shadowMap.autoUpdate` and `needsUpdate` off while they draw and put back what they found, and the
sun glitter reads `directionalLights[0]`, which is the sun (cascade 0; the other cascades carry no light).

## What was not tested, and what is known to be wrong

- **Not on a real phone or tablet**, and not in Safari or Firefox. Medium was the `?gfx=medium` setting on
  a desktop.
- **Rain and snow** were not looked at. In falling snow the cover will still be green. Night was looked at
  once (Texas grassland on foot): the cover darkens with the land and nothing glows.
- **Not looked at**: the swimming pools after `shore: false`, the bay and the open sea, Lady Bird Lake, the
  northwoods lakes, Wimberley's Blue Hole, the airports, COTA, the cities, Arkansas, the northwoods.
  The mask and the colour rule should cover them, but nobody has looked.
- **Multiplayer** was not run.
- **Things that move** (animals, people without a skinned rig, cars off the road) are in the mask, which is
  redrawn every 2.5 s or every 20 m: a bald patch can lag behind them for a moment.
- **Stones have no blocker.** The largest is about 1 m across; you walk through it.
- Under a low canopy with a paved floor and no `WALKABLES` entry, the floor is still caught (it is in the
  band); under a roof lower than 2.4 m above bare ground, the roof itself would clear the grass below it.
- Shore foam is a narrow line on the Texas river because its banks are steep; it shows better on the D&S
  river and lake.
- The "golden hour" pictures use the game's `sunset` sky, which is close to dusk.
- Frame times are from one shared, busy machine. They show the size of the cost, not exact numbers.
