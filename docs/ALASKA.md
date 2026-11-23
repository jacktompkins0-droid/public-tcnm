# Alaska Region Notes (alaska-beta branch)

Initial foundation for the Alaska beta map/region in TCNM Railway.

## Placement
- Origin offset: [16000, 0, -8000] in world coordinates (far from existing regions).
- Scale: compressed to ~3/4 of current TCNM map size. Mainline from Seward to Fairbanks roughly 12-15 km playable.

## Features started
- Route points for Seward–Anchorage–Fairbanks mainline + Whittier branch.
- Terrain helpers for mountains (Denali, Kenai, Chugach), snow cover, forests, flats.
- Off-grid places: Denali Overlook, remote cabin, glacier edge.
- Dispatcher ops skeleton (alaskaops.js) modeled on dsops.js: keys, units, routines, radio.
- ARR stock: SD70MAC (wide-cab modern 6-axle blue/gold), GP40-2, passenger coaches/domes, special cars (wells, hoppers).
- Ship interface stub for off-map arrivals that drop cars on port sidings.

## Route.js integration (prepared)
- ALASKA_POINTS and ALASKA_WHITTIER_POINTS exported as world-offset coordinates.
- ALASKA_STATIONS added (Seward, Anchorage, Talkeetna, Denali, Fairbanks, Whittier).
- WORLD bounds expanded (maxX 22000, minZ -15000) to contain the region.
- clampPlayableXZ extended with an Alaska pocket so the player can travel there without being snapped back.

## Still required in main.js / world.js
- Create TrackTable for the Alaska main and Whittier branch from the new points.
- Call createAlaskaOps and tick it in the game loop, supplying spawn and ARR consist helpers.
- Restrict the general spawner so non-ARR trains do not appear on Alaska tracks.
- Hook alaskaHeight / alaskaSnow into terrain generation for the pocket.
- Add port meshes and ship spawn that call ops.receiveCarsFromShip.
- Full yard switching at Anchorage and ports.
- Load-on-fly / culling for performance.

## Next steps
1. Push the route.js changes and wire the TrackTable + ops tick in main.js.
2. Expand dispatcher routines for freight + passenger with full key/block logic.
3. Port scenery (cranes, docks) and random ship spawn.
4. Denali views, tree density, and snow particles.
5. Bug-check movement, collisions, and keys.

Branch: alaska-beta
Date: 2026-11-23
