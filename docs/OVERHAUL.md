# TCNM Railway — overhaul plan and status

This is the working list for the big makeover. It records what was asked for,
what has been built, and what is still to do, so anyone (or any AI tool) picking
up the code knows where things stand. Branch: `realism-overhaul`.

## What was asked for

**Look**
- "GTA 6 feel, not Roblox": realistic lighting, sky, water, terrain, trees, buildings.
- Nothing should still look blocky anywhere in the game.
- Cities need real roads. Austin is the most important city.
- The port gets a proper crane.
- A higher-quality player; pick-a-character.
- Cinematic cameras; the camera follows the person.
- Polished menus/HUD (same layout, nicer look).

**Trains**
- Heavy focus on trains, especially Amtrak.
- Real trains should look like the real thing (shape, colors, numbers).
  Made-up trains can stay made-up. No real company logos or name lettering.
- Cars must actually connect with couplers.

**Track**
- No really tight turns. Every track needs a reasonable curve radius, with the space that takes.
- No mountains covering the track (outside real tunnels).
- Tunnels should be easy to see into from above.
- The track in Austin should run right through downtown, like the real Austin.
- Wherever a track meets a road: either a bridge, or a real railroad crossing with
  flashing lights, a bell, and gates.

**Austin**
- More buildings; it should feel cramped, and the train can run right past the walls.

**People**
- Better human animation (the old stiff swing was not liked).

**Durango & Silverton**
- The route and everything about it should match the real railroad.
- It is ONE single track, not a loop.
- Schedule (real minutes):
  1. Steam train leaves Durango.
  2. Diesel leaves Durango 5 minutes later, following it.
  3. Steam turns at Silverton 6 minutes after arriving, then leaves 4 minutes later.
  4. Diesel turns and leaves about 5 minutes after the steam train.
  5. The gap is protected: if the train in front stops, the one behind stops.
- Trains talk to a dispatcher. A train that sees a red signal stops.
  A train holding up a queue of trains behind it takes a siding.
- A dispatcher's office you can walk into, with a board showing the dispatcher's reasoning.
- A radio on the **L** key to hear trains and dispatcher talking.

**Durango (added later)**
- Durango has ONLY the Durango & Silverton — no other railroad reaches it (like the real town).
  You get there by bus from Eagle Pass, or you drive.
- Durango town built like the new Austin (buildings packed along the streets), but old buildings.
- The Durango & Silverton runs through the town for the first stretch after the depot.
- The Durango yard should look like the real one (depot, roundhouse and turntable, car shop, yard tracks).

**Bugs / feel**
- People sinking into the ground.
- Walking should be much smoother.
- The whole game should feel less glitchy and less slow.
- Stations and boarding must be above ground (tunnels only between stations).
- Where a line has to go through a mountain: a real tunnel you can walk into.

**New features (added later)**
- Driverless taxis in Austin that NPCs ride; call one to where you stand with **Z** (B is photo mode).
- A maps screen on **G**: type a place name, get directions by train and by car. Keep teleport inside it.
  Own name and look — not Google's.
- Riding a train puts you inside THAT train: walk car to car, lie on beds, look at cargo,
  walk into the engine for the controls.
- The Siemens Charger must look like the real one; every train gets a quality pass.

## Real Durango & Silverton reference (used for the rebuild)

- 45 miles, 3-foot gauge, Durango to Silverton along the Animas River.
- In order from Durango: Durango depot/roundhouse/yard, Animas Valley, Hermosa (water),
  Rockwood (siding, last road access), the High Line (shelf cut in the cliff above the gorge),
  the High Bridge, Tacoma (hydro plant), Tank Creek (water stop), Tall Timber, Cascade Canyon (wye),
  Needleton (flag stop, footbridge, old water tank), Elk Park (siding and wye), Silverton
  (wye at the south end; trains stop on 12th Street).
- Steam: 2-8-2 engines, classes K-28 (470s), K-36 (480s), K-37 (490s).
- Diesel: MLW DL-535E six-axle road switchers (numbers 101, 103, 106, 107).
- Cars: yellow-gold coaches and open gondolas, some deluxe cars in dark red.
- Trains run as a fleet in the same direction, turn on the Silverton wye, and come back in order.

## Tools for whoever works on this

- `dev/lab.html?m=human` — the player's walk / jog / sprint strips and poses, without loading the world.
  `dev/lab.html?m=train&k=buildGenesis,buildSuperliner&view=side` — any train builder from `src/stock*.js`.
- In the browser console: `TCNM.diag({minRadius: 60})` lists tight curves and buried track per line;
  `TCNM.blockerDiag()` lists track that runs through buildings; `TCNM.gfx.topDown(x, z, half)` and
  `TCNM.gfx.snap(px,py,pz, tx,ty,tz)` draw quick debug views.
- `await TCNM.overlap()` is the overlap checker: ground over rails, two tracks in the same place,
  buildings on rails. Its numbers are what "nothing overlaps" is judged by.
- `TCNM.crossingsFx.list` is every road/rail crossing the game found by itself.

## How some of the new parts work (read before changing them)

- **Curves** (`src/align.js`): every railway table is built with a minimum radius. Points where
  routes split or join are pinned and share one tangent, so two tables that share rails are identical there.
- **Tunnels** (`autoBores` / `buildBores`): a tunnel follows its track for any length and any curve;
  it is lined, lit and walkable, and the hill stays whole above it.
- **Crossings**: nobody lists them. `roads.js` walks every road and makes a crossing wherever it
  meets rails on the level (tracks close together become one wide crossing). `crossings.js` builds the
  deck, masts, gates and bell, and its `active` flag is what road traffic obeys.
- **Switches** (`Train.link`): a train changes track nose first; the cars behind stay on the old
  track until they have rolled through the switch. Without this the tail snapped sideways at every merge.
- **Austin** (`src/austin.js`, grid in `AUSTIN_GRID` in route.js): streets, lots and buildings are generated
  and drawn as about fifteen batched meshes (`CityBatch` in gfx/city.js). A building is only placed if
  every part of its lot is at least 5.3 m from the nearest track centre line.
- **Branch tables pass their own junction twice** when they come home along the main line; `via` and
  `mergeAt` on a JUNCTIONS entry tell the two passes apart (see `branchSpan` in main.js).

## Status

Updated at each tested milestone.

| Area | State |
|---|---|
| Lighting, sky, water, terrain, trees, clouds, smoke | Done, tested |
| Austin / Houston / New York / Santa Barbara buildings | Done; New York not yet looked at |
| Amtrak engines and cars detail pass | Done, tested |
| Real trucks on all cars | Done, tested |
| Player body: real proportions, skeleton with knees / elbows / ankles | Done, tested |
| Human animation: walk / jog / sprint cycle, jump, landing, momentum | Done, tested in stills (not yet watched in motion on a real GPU) |
| Station people use the same animated body | Done, tested |
| Cinematic cameras (V), over-the-shoulder view | Built; not yet checked on a real GPU |
| Port gantry crane | Done, tested |
| See-into-tunnels cutaway | Done, tested (edge of the cut is plain) |
| People sinking: four platforms were registered with a missing argument (fairgrounds, Hadley Park, Spy HQ ×2) | Fixed, tested |
| Track: no mountains over rails — terrain rule + automatic trestles where lines cross | Done, tested; cuttings are deep in places |
| Loading time | About 5× faster (the terrain now finds nearby track through a grid) |
| Track: curve radius | Main line, Summit, Telluride approach, High Line, the whole east end: 85–100 m or wider. Still tight: the little loop spurs, North Star, Wimberley, Hill Country junctions, Telluride box canyon, Heritage loop, Eagle bypass, the short connectors. Durango & Silverton waits for its rebuild |
| Walk-in tunnels that follow the track; Heart Line (the way west) brought to the surface | Built; the Heart Line's stations have not been re-checked since |
| Road / rail crossings everywhere (lights + bell + gates, found automatically) | Done, tested: 15 crossings, gates and lights seen working with a train passing. The bell has not been heard (no sound in the test rig) |
| Austin: main line through downtown, station, Lady Bird Lake bridges | Done, tested |
| Austin: dense downtown (436 buildings, 54 towers), Capitol, 6th Street, park, lakefront | Done, tested. Cars are still the old blocky ones; no pedestrians yet |
| Trains changing track without the tail snapping | Done, tested on the Houston and Gulf Coast lines (was up to 9 m of snap, now none) |
| Shade no longer navy blue (paler sky used for fill light) | Done |
| Overlap checker (`TCNM.overlap()`) | Built. East end: clean except where a branch crosses the second main track on the level at its junction. West: about 190 spots still listed (see "Known problems") |
| Speed: frame cost measured — about 7.6 million triangles a frame, mostly trees and track ties | Measured, NOT fixed yet (next) |
| Smoother walking | Not started (next) |
| Driverless taxis (Z), maps screen (G) | Not started |
| Durango & Silverton rebuild, Durango-only, old town, real yard, bus from Eagle Pass, dispatcher + radio (L) | Not started |
| Siemens Charger rebuild; quality pass on every train; better track (rails, ties, ballast) | Not started |
| Walk-through train interiors | Not started |
| Couplers on every car | Amtrak only so far |
| Remaining blocky things (stations, houses, vehicles, props) | Not started |
| HUD polish, character picker | Not started |

## Known problems (honest list)

- At junctions on the double-track main line, a branch leaving one track crosses the other on the level.
- West of Eagle Pass the overlap checker still lists track-on-track spots (yard leads at Eagle Pass,
  the Telluride yard, short connectors meeting lines at sharp angles) and 50-odd small buildings or
  fences on rails (Telluride depot area, Durango, a farm shed, the Lego factory, end-of-track bumpers).
- Lake bridges at Austin are timber trestles (the automatic bridge builder); a steel girder bridge would suit better.
- The bell at crossings only rings once the player has made some other sound (browser rule).
