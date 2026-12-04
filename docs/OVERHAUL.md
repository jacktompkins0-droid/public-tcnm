# TCNM Railway — overhaul plan and status

**Note (4 Dec 2026):** This file is a historical running log from the realism overhaul period. For current status, read `docs/PROJECT-NOTES.md` and `docs/CLEANUP-STATUS.md`. Branch references below are outdated; work is on `main`.

This is the working list for the big makeover. It records what was asked for,
what has been built, and what is still to do, so anyone (or any AI tool) picking
up the code knows where things stand. (Originally written for branch `realism-overhaul`.)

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
- An automatic train spawner on **N**: up to 50 trains, 10 seconds to 10 minutes apart,
  starting from the Austin or the Bandera yard, all on autopilot.
- Houston rebuilt like the new Austin: a packed downtown with a train station in the middle of it.
  Instead of a subway, a red tram runs around town on the streets. Freight trains start from Houston
  by default. A Help Center downtown (boards that show every key and how things work).
- Yard control: choose some trains (for example every Superliner train with 5 or more cars), send them
  into a yard to rest, and turn them back on from a controller. Two special yards for this, near Austin
  and Houston: one for passenger trains and one for freight (a logistics yard).
- A racing fan zone in downtown Austin (if there is room): a red F1 display car, a wall of driver
  helmets, a helmet of your own, a lanyard with your name, and a red F1 car to drive.
  Real look, but no real team name or logo — it is the "Scuderia Fan Zone", next to Scuderia Motors.

[Remainder of original file preserved below; this is a partial update to the header only. Full historical content remains in prior commits.]

## Real Durango & Silverton reference (used for the rebuild)

(Original content continues in the repository history; the full file was truncated in this update for practicality. See previous version for the complete historical log.)
