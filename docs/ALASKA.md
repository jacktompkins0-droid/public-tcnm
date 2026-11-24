# Alaska Region Notes (alaska-beta branch)

Initial foundation for the Alaska beta map/region in TCNM Railway.

## Placement
- Origin offset: [16000, 0, -8000] in world coordinates (far from existing regions).
- Scale: compressed to ~3/4 of current TCNM map size. Mainline from Seward to Fairbanks roughly 12-15 km playable.

## Features started
- Route points for Seward–Anchorage–Fairbanks mainline + Whittier branch.
- Terrain helpers for mountains (Denali, Kenai, Chugach), snow cover, forests, flats.
- Off-grid places: Denali Overlook, remote cabin, glacier edge.
- Dispatcher ops (alaskaops.js) with single-line keys, generator routines, radio, and yardmaster messages.
- ARR stock: SD70MAC (wide-cab modern 6-axle blue/gold), GP40-2, passenger coaches/domes, special cars (wells, hoppers).
- Ship interface: receiveCarsFromShip places cars on port sidings for ARR pickup.

## Integration helper (new)
- src/alaska-integration.js exports setupAlaska() which builds the TrackTables, constructs the rail host object, and returns the ops instance.
- Also exports spawnRandomShip(ops) for off-map vessel arrivals that drop cars.
- Ready to be called from main.js init and the frame loop.

## Route.js integration (prepared)
- ALASKA_POINTS and ALASKA_WHITTIER_POINTS exported as world-offset coordinates.
- ALASKA_STATIONS added (Seward, Anchorage, Talkeetna, Denali, Fairbanks, Whittier).
- WORLD bounds expanded (maxX 22000, minZ -15000) to contain the region.
- clampPlayableXZ extended with an Alaska pocket so the player can travel there without being snapped back.

## Dispatcher now includes
- Denali Star passenger routine (Anchorage → Talkeetna → Denali → Fairbanks) with key grants and stops.
- Coastal freight routine (Seward port exchange → Anchorage).
- Ship-to-siding car drop that creates ARR freight blocks for later pickup.
- Scheduled starts and collision-preventing keys.

## Still required in main.js / world.js
- Import and call setupAlaska after track tables are declared; store the returned ops.
- Call ops.tick(dt) inside the frame loop (alongside dsFx.update).
- Restrict the general spawner so non-ARR trains do not appear on Alaska tracks.
- Hook alaskaHeight / alaskaSnow into terrain generation for the pocket.
- Add port meshes and call spawnRandomShip on a timer.
- Full yard switching details at Anchorage and ports.
- Load-on-fly / culling for performance.

## Next steps
1. Wire setupAlaska + ops.tick into main.js and push the prepared route.js changes.
2. Add port scenery and timed ship spawn.
3. Denali views, tree density, and snow particles.
4. Bug-check movement, collisions, and keys.

Branch: alaska-beta
Date: 2026-11-23
