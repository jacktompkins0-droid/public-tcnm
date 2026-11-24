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

## Single entry point (new)
- src/alaska-boot.js exports:
  - startAlaskaRegion(scene, trains, spawnFn) — builds TrackTables, starts ops, builds ports.
  - tickAlaskaRegion(dt) — advances the dispatcher and runs the 45-second ship timer.
- main.js needs only two lines:
  - import { startAlaskaRegion, tickAlaskaRegion } from './alaska-boot.js';
  - startAlaskaRegion(scene, trains, spawnTrain);   // once after other tables
  - tickAlaskaRegion(dt);                           // inside frame()

## Integration helper
- src/alaska-integration.js still available if finer control is needed.

## Route.js integration (prepared locally)
- ALASKA_POINTS and ALASKA_WHITTIER_POINTS exported as world-offset coordinates.
- ALASKA_STATIONS added (Seward, Anchorage, Talkeetna, Denali, Fairbanks, Whittier).
- WORLD bounds expanded (maxX 22000, minZ -15000) to contain the region.
- clampPlayableXZ extended with an Alaska pocket so the player can travel there without being snapped back.
- Ready to push once the two-line main.js wiring is applied.

## Dispatcher now includes
- Denali Star passenger routine (Anchorage → Talkeetna → Denali → Fairbanks) with key grants and stops.
- Coastal freight routine (Seward port exchange → Anchorage).
- Ship-to-siding car drop that creates ARR freight blocks for later pickup.
- Scheduled starts and collision-preventing keys.

## Still required
- Add the two import/call lines to main.js and push the prepared route.js.
- Restrict the general spawner so non-ARR trains do not appear on Alaska tracks.
- Hook alaskaHeight / alaskaSnow into terrain generation for the pocket.
- Full yard switching details at Anchorage and ports.
- Load-on-fly / culling for performance.

## Next steps
1. Add the two lines to main.js and push route.js.
2. Confirm only ARR trains appear and ships drop cars correctly.
3. Denali views, tree density, and snow particles.
4. Bug-check movement, collisions, and keys.

Branch: alaska-beta
Date: 2026-11-23
