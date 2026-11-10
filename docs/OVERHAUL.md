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

**Bugs**
- People sinking into the ground.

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
| Austin street grid | First version; being replaced by the through-line city |
| Track: curve radius everywhere | In progress |
| Road / rail crossings everywhere (bridge, or lights + bell + gates) | Hardware exists for the listed crossings; automatic placement + bell not started |
| Austin through line, dense downtown | Not started |
| Durango & Silverton rebuild + dispatcher + radio (L) | Not started |
| Real-shape pass on the other real trains | Not started |
| Couplers on every car | Amtrak only so far |
| Remaining blocky things (stations, houses, vehicles, props) | Not started |
| HUD polish, character picker | Not started |
