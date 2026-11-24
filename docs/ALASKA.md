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
- Basic port scenery (alaska-ports.js): docks and crane placeholders at Seward and Whittier.

## Integration helper
- src/alaska-integration.js exports setupAlaska() which builds the TrackTables, constructs the rail host object, and returns the ops instance.
- Also exports spawnRandomShip(ops) for off-map vessel arrivals that drop cars.

## Main.js wiring (ready)
- src/alaska-main-wiring.txt contains the exact snippets:
  - Import setupAlaska and spawnRandomShip.
  - Call startAlaska() after other track tables.
  - Call alaskaFx.ops.tick(dt) inside frame().
  - Add a 45-second ship timer that calls spawnRandomShip.

## Route.js integration (prepared locally)
- ALASKA_POINTS and ALASKA_WHITTIER_POINTS exported as world-offset coordinates.
- ALASKA_STATIONS added (Seward, Anchorage, Talkeetna, Denali, Fairbanks, Whittier).
- WORLD bounds expanded (maxX 22000, minZ -15000) to contain the region.
- clampPlayableXZ extended with an Alaska pocket so the player can travel there without being snapped back.
- Ready to push once main.js wiring is applied.

## Dispatcher now includes
- Denali Star passenger routine (Anchorage → Talkeetna → Denali → Fairbanks) with key grants and stops.
- Coastal freight routine (Seward port exchange → Anchorage).
- Ship-to-siding car drop that creates ARR freight blocks for later pickup.
- Scheduled starts and collision-preventing keys.

## Still required
- Apply the snippets from alaska-main-wiring.txt into main.js and push the prepared route.js.
- Restrict the general spawner so non-ARR trains do not appear on Alaska tracks.
- Hook alaskaHeight / alaskaSnow into terrain generation for the pocket.
- Call buildAlaskaPorts from main.js.
- Full yard switching details at Anchorage and ports.
- Load-on-fly / culling for performance.

## Next steps
1. Apply the main.js wiring and push route.js.
2. Call buildAlaskaPorts and confirm ship spawn.
3. Denali views, tree density, and snow particles.
4. Bug-check movement, collisions, and keys.

Branch: alaska-beta
Date: 2026-11-23
