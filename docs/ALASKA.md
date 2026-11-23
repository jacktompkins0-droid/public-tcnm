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

## Integration still needed
- Add ALASKA_MAIN_POINTS (offset) to route.js and wire TrackTable.
- Call createAlaskaOps from main.js game loop.
- Hook alaskaHeight into world.js terrain.
- Spawn only ARR trains via the ops system on the controlled strips.
- Full yard switching at Anchorage (port + intermodal).
- Dynamic weather / day-night already present; snow particles for high areas.
- Load-on-fly / culling for performance.
- Test for no collisions / stuck trains (full drive() from dsops).

## Next steps
1. Wire into route.js and main.js.
2. Expand dispatcher routines for freight + passenger.
3. Port scenery (cranes, docks) and ship spawn.
4. Denali views and tree density.
5. Bug-check movement and keys.

Branch: alaska-beta
Date: 2026-11-23
