# Where things stand, and what to do next (16 November 2026)

One page to start from. It points at the detailed logs; it does not repeat them.

## What was done, 15 to 16 November (pull requests 1 to 18, all merged)

| Work | Pull requests | Log |
|---|---|---|
| Rule book: the "game's own designs only" rule removed (real names and liveries allowed) | 1 | `AGENTS.md` |
| Road vehicles, car factory, buildings, country airfields, light aircraft, Telluride and Bandera fields | 2, 9, 15, 17 | `docs/models-quality.md` |
| Bug sweep (8 fixes) | 3 | `docs/bug-sweep.md` |
| Trains closer to the real thing, four luxury expresses, walkable end platforms, snack car, ten-car Durango & Silverton trains | 4, 14 | `docs/trains-realism.md` |
| Steam, smoke and weather | 5 | `docs/gfx-particles-weather.md` |
| Loading time and memory report (measured, nothing changed) | 6 | `docs/perf-baseline.md` |
| Cascaded shadows and night lighting | 7 | `docs/gfx-shadows-night.md` |
| Ground cover and water | 8 | `docs/gfx-groundcover-water.md` |
| Surface detail | 10 | `docs/gfx-surface-detail.md` |
| Aspen airfield levelled | 11 | `FIELD_LEVELS` in `src/route.js` |
| Standing surfaces: you can stand on the COTA shops plaza, stands, food trucks and marquees, and on old-west station platforms and docks | 12 | this page (see below) |
| Tag: multiplayer and a bot (easy, medium, hard), the bot's map, then no ring (play anywhere) | 13, 18 | `docs/tag-mode.md` |
| Train physics, Realistic (default) or Simple | 16 | `docs/train-physics.md` |

**Standing surfaces (12), which has no log of its own.** The COTA plaza was drawn about 2 m above the ground you could walk on, and old-west platforms had no surface to stand on. `src/gfx/oldwest.js` gained `S.walkable(...)` and its `build()` now takes `addWalkable`; `platform()` registers its own top. `src/cota.js` has a `solid()` helper (blocker plus walkable top) used for the shop, team stands, food trucks and marquees. `src/fanzone.js` does the same for its shop, stand and winners' steps.

## Not yet checked by hand

Everything above passed syntax checks, the node tests and a load of the game, but nobody has played it through.

- A full play-through of the merged game.
- Train physics on Realistic: does it feel right? If not, making Simple the default is a one-line change.
- Tag: the bot chasing round buildings; two real players, one joining from far away.
- Ten-car Durango trains, the new planes, the moved Telluride strip.
- Pull requests 15, 16, 17 and the tag bot's map were merged on tests alone (the game was not loaded).
- A shader error at start-up was seen once by one session and never again. If surfaces show black or missing just after loading, start there.

## What to do next

1. **Memory and loading.** About 14 s to load and 7 to 8 GB at the first frame. `docs/perf-baseline.md` section 5 ranks twenty fixes; the first three are small and low-risk (lazy terminals, the D&S townsfolk mesh, terrain photos as WebP).
2. **Bugs found and left.** `docs/bug-sweep.md`, "Found and left".
3. **Models still built the old way.** `docs/models-quality.md`, "What is left".
4. **Tag.** The fleeing bot does not use its map; riding a train during tag is not allowed (a choice, could be revisited now there is no ring).
5. **Smoothness** was judged good on 16 November (about 20 to 22 ms a frame on the test Mac). Re-measure after any large addition.

## How the work was done

Feature branch, pull request against `main`, then: syntax check on changed files, `node dev/tag-test.mjs` and `node dev/test-trainphysics.mjs`, load the game and read the console and frame time, merge. The live site follows `main` soon after a merge.
