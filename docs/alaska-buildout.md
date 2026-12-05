# Alaska build-out: what `alaska-boot.js` needs to call

Branch `fix/alaska-buildout`, on top of `fix/alaska-wiring`. This file is the contract between the build-out
(trains, towns, ports, wildlife) and the wiring (`alaska-boot.js`, which the build-out does not edit).

## Entry points to add to `loadAlaskaRegion()` in `src/alaska-boot.js`

Both files are fetched with `import()` like the others, so a player who never goes to Alaska pays nothing.

```js
const [townsMod, wildMod] = await Promise.all([import('./alaska-towns.js'), import('./alaska-wildlife.js')]);
const env = {
  parent: root,                         // each builder adds ONE group to this
  tracks,                               // layAlaskaTracks()'s result ({ lay, at, S, … })
  addBlocker: world.addBlocker, addWalkable: world.addWalkable,
  groundTop: terrainMod.alaskaGroundTop,      // (cx, cz, yaw, halfW, halfL) -> top of the drawn ground under a rectangle
  groundAt: terrainMod.alaskaMeshHeightAt,    // (x, z) -> height of the drawn ground
};
const towns = townsMod.buildAlaskaTowns(env);        // -> { group, update(dt, viewer), setNight(k), sites, spots, stations, stats }
const wildlife = wildMod.buildAlaskaWildlife(env);   // -> { group, update(dt, viewer), setNight(k), stats }
```

- `update(dt, viewer)` every frame the region is shown, with `viewer = { x, z }` (the camera). It hides each town
  that is more than 1.6 km away and moves the animals. Cheap when nothing is near.
- `setNight(k)` with the game's darkness, 0 by day to 1 at night (the value `dsTowns.setNight` gets in `main.js`):
  windows and lamps come on; the northern lights fade in.
- `towns.sites` is `[{ x, z, r }]`: circles where no tree may stand. Add them to `createAlaskaTerrain({ clear })`.
- `towns.spots` is `{ id: { x, z } }`: where to stand at each station (on the platform). Use these instead of the
  ones from `alaska-scenery.js` for the stations in `towns.stations`.
- `towns.stations` is the list of station ids the towns build a depot and platform for. **`alaska-scenery.js`
  must not build its own depot, platform and lamps at those**, or there will be two depots in the same place
  (pass the list in, e.g. `buildAlaskaScenery(root, tracks, env, { skip: towns.stations })`, and build the towns first).
  Its buffer stops and the off-grid places stay.
- Nothing else is needed for the trains: `alaska-integration.js` already imports `makeARRLoco`,
  `makeARRPassenger`, `makeARRFreight` from `alaska-stock.js` and the signatures are unchanged.

## Trains: what changed in `src/alaska-stock.js`

- Lengths are now 0.85 of real (the shared builders draw a train at about 0.85 of real width and height), so an
  SD70MAC is 19.2 m (was 15.4), a GP40-2 15.3 m (was 12), a passenger car 22 m (was 12), a GoldStar dome 23 m,
  a coal hopper 13.8 m (was 8). **Trains are longer than before**: the Denali Star with one engine and four cars is
  about 113 m, the coal train (one engine, four hoppers) about 80 m. Sidings and stop positions should allow for it.
- `makeARRPassenger(n)` returns the real train's order: (baggage,) coach, Vista-Dome, diner, GoldStar dome last
  (its open deck at the back). A good Denali Star is `[...makeARRLoco('4323'), ...makeARRLoco('4326'), ...makeARRPassenger(6)]`
  (about 185 m).
- `makeARRFreight(types)` also takes `'tank'` and `'flat'` now, besides `'well'`, `'hopper'`, `'box'`.
- `ARR_TRAINS` lists six whole trains (`{ id, name, desc, make() }`) for tests or a train picker.
- Look at any of them: `dev/lab.html?m=train&mod=alaska-stock&k=buildARRSD70MAC,buildARRGoldStar&gap=1&stats=1`.
