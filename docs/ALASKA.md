# Alaska Region Notes (alaska-beta branch)

Initial foundation for the Alaska beta map/region in TCNM Railway.

## Placement
- Origin offset: [16000, 0, -8000] in world coordinates (far from existing regions).
- Scale: compressed to ~3/4 of current TCNM map size. Mainline from Seward to Fairbanks roughly 12-15 km playable.

## Features started
- Route points for Seward–Anchorage–Fairbanks mainline + Whittier branch (defined in alaska.js, offset applied in alaska-integration.js).
- Terrain helpers for mountains (Denali, Kenai, Chugach), snow cover, forests, flats.
- Off-grid places: Denali Overlook, remote cabin, glacier edge.
- Dispatcher ops (alaskaops.js) with single-line keys, generator routines, radio, and yardmaster messages.
- ARR stock: SD70MAC (wide-cab modern 6-axle blue/gold), GP40-2, passenger coaches/domes, special cars (wells, hoppers).
- Ship interface: receiveCarsFromShip places cars on port sidings for ARR pickup.
- Basic port scenery (alaska-ports.js): docks and crane placeholders at Seward and Whittier.

## Modular filters (new)
- src/alaska-filters.js exports:
  - isInAlaska(x, z)
  - shouldBlockNonARR(x, z, trainName) — return true to prevent non-ARR trains from spawning on the Alaska strips.
  - alaskaTerrainHeight(x, z, base) — height override for the pocket.
  - alaskaSnowFactor(x, z) and alaskaForestDensity(x, z).
- These can be called from the general spawner or world height function with a single if, keeping main.js and world.js changes minimal.

## Single entry point
- src/alaska-boot.js exports startAlaskaRegion and tickAlaskaRegion.
- main.js needs only two lines to start and tick the region.

## Integration
- alaska-integration.js offsets the points itself, so the region can run without a full route.js rewrite.
- WORLD bounds and clampPlayableXZ pocket are still recommended for free travel, but the tracks and ops work independently.

## Dispatcher now includes
- Denali Star passenger routine (Anchorage → Talkeetna → Denali → Fairbanks) with key grants and stops.
- Coastal freight routine (Seward port exchange → Anchorage).
- Ship-to-siding car drop that creates ARR freight blocks for later pickup.
- Scheduled starts and collision-preventing keys.

## Still required
- Add the two import/call lines to main.js (or have the other person do it).
- Call shouldBlockNonARR from the general spawner (one if).
- Call alaskaTerrainHeight from the world height function when in the pocket.
- Expand WORLD and clampPlayableXZ when free travel is needed.
- Full yard switching details at Anchorage and ports.
- Load-on-fly / culling for performance.

## Next steps
1. Wire the two boot calls and the one spawner filter (low conflict).
2. Confirm only ARR trains appear and ships drop cars correctly.
3. Hook terrain/snow helpers and expand the playable pocket.
4. Bug-check movement, collisions, and keys.

Branch: alaska-beta
Date: 2026-11-29
Note: Another person is also working on Alaska — changes stay in alaska-*.js files to avoid conflicts.
