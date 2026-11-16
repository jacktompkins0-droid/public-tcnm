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

- `dev/lab.html?m=train&k=buildCharger&view=front` (also `view=side`, `view=rear`, or no view for three-quarter).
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
- **Track drawing** (`buildTrackMeshes` in track.js): each line has a cheap far bed built at load, and
  detailed pieces (ballast, rail profile, ties) that are built only near the player (`updateTrackLod`).
- **Speed helpers**: trees switch to a low model beyond ~240 m (`gfx/trees.js`); small objects are hidden
  when far away (`gfx/cull.js`, set `userData.noCull` to opt out); old-style city buildings are folded
  into a few big meshes at load (`batchCityStatics`); if frames get slow the game lowers its own
  resolution a little, then turns ambient occlusion off (`govern()` in gfx/realism.js).
- **Train spawner** (`src/spawner.js` + `autoSpawnTrain` in main.js): the panel and timer live in
  spawner.js. A train is built once, waits until the yard track where it will stand is empty, then
  leaves under `YardDeparture`. Once on the main line the normal `NpcController` takes over.
- **Special yards** (`src/yards.js` lays them out; the logic is in main.js under "special yards"):
  a yard is a fan of parallel tracks, each its own track table running the whole way from the home
  line's switch to the home line's join. No passing train can take the yard switch by accident: a train
  goes in only when it holds an order (`e.yardOrder`), which gives it its own route (`e.yardRoute`, and
  `e.routeJ` to take the Houston Line first). A train with a rest order also keeps to the line it is on
  at every other switch (`e.routeDefault = 'main'`): the Heart Line switch is thrown for the long way
  west by default, and without this a resting train went 27 km out of its way.
  `YardArrival` rolls it to the far end of a free track and
  shuts it down; `YardLeave` rolls it out again. The throat at each end is shared by all the tracks, so
  arriving trains follow each other by position and leaving trains go in the order they were woken.
  Passenger = most cars behind the engine have a seat or a walk-in inside (`carsKind`).
- **Trains seeing each other** (`src/traffic.js`): every autopilot asks `traffic.lookAhead(train)` what is
  in its way. It looks along the train's own table, at tails of trains that have turned off but not
  cleared the switch yet, through the next switch or join on the route, and at joins coming in from
  the side. A train stops short of a join while another train is on it or coming up to it; how far
  short is measured for each join from its own shape (`holdFor(jn)`: back to where the two tracks are
  4.6 m apart, plus 3 m), because a gently curving join needs much more room than a sharp one. Every
  train checks the join for itself, even when it is following another train through. Every join also
  has a lock, like a signal box: a train may only run up to a join while it holds the lock, takes it
  when it gets near if nobody else has it, and keeps it until its tail is clear. A train that is
  refused stops short if it still can; if it cannot, it carries on and the holder (who can see that)
  waits. The main line still comes first: a train on the joining track only asks when the main is clear
  or after it has waited 30 s. Without the lock, two trains arriving at the same moment from the two
  tracks could both decide to go. Last, `railsAhead()` looks straight down
  the rails for any car of any line travelling the same way (a grid of car positions, probes every few
  metres out to 134 m); this is what covers two different lines sharing one stretch of rail.
  `followCap()` turns the answer into a speed limit. Before this, trains on different tables could not
  see each other and drove through one another at every switch.
- **New engines and coaches** (`src/dieselkit.js`, `src/coachkit.js`): a diesel's nose is a list of
  cross-sections from the coupler up to the roof (`noseShell`: each row gives width, how far forward and
  how square the corners are) and its body is one swept outline (`bodyShell`), so there are no stacked
  boxes. Paint is drawn on a canvas per side (`addPaintedSides`): stripes, doors, grilles, numbers and
  dirt are painted, and window openings are cut right through the picture so you see the seats inside.
  Each side has its own picture so numbers read the right way round. `src/charger.js` and
  `src/genesis.js` are the two engines built this way so far; the Airo coach in `stock.js` uses the
  coach half. The Charger's nose is described by a few key heights and `smoothRows()` draws the curve
  through them. The Genesis is all flat plates, so it uses `facetNose()` instead: straight up to a
  crease at half height, then one flat face leaning back to the roof, corners cut off; its painted side
  is cut along the same lean (the corner of the picture is erased) so the cab window can sit right
  behind the windshield. Rule for all of them: real shapes, colours and road numbers, but no company
  name or logo.
- **Inside a car** (`interior` on a car, `player.updateInside`, the `mode === 'inside'` camera in main.js):
  a car that sets `interior.eye` is real size inside, so the game goes to first person there: the
  camera rides at eye height where you stand, your own body is not drawn, and the view turns with the
  car on curves. `interior.halfW` is the half width of the aisle you can walk in, `seats` are the places
  C will sit you (`bed: true` lies you down facing the window). The inside is a separate mesh that uses
  `INTERIOR_MAT`, which glows softly with its own colours so a car is not a dark cave by day and is lit
  at night. Old cars without `eye` still use the old third-person view.
- **Steam engines** (`src/steamer.js`): `buildSteamer(o)` takes numbers (boiler radius and height, where
  each driving axle is, stack and dome types, colours) and returns the engine; the six engines are
  short lists of numbers at the bottom of the file. Rods: `train.js` moves any rod with `sync: true`
  to follow the crank pin that is modelled on the wheel, and a rod with `main` is aimed from that pin
  at a crosshead it slides along the guides. The old rods turned the opposite way to their wheels.
- **Branch tables pass their own junction twice** when they come home along the main line; `via` and
  `mergeAt` on a JUNCTIONS entry tell the two passes apart (see `branchSpan` in main.js).

- **Streamlined steam engines** (`steamer.js`): `shroud: { color, bands, noseLen, browY, nose: { color, bands } }` puts a
  smooth casing over the boiler in level bands and a round nose (which can have its own paint), with the headlight housing,
  side lamps and lit boards; `skirt` with a shroud turns the front corners and runs across under the nose; `pilot: 'apron'`
  with `pilotPaint: { face, deck, bands }` is the smooth rounded pilot; `casing: { w, h }` is the casing along the top;
  `drivers.style: 'boxpok'` gives disc wheels; `tyres: true` adds bright tyre rims (small extra meshes that are children of
  each wheel, so they turn with it; the wheel material itself takes no colours). Band heights 2.06 and 3.0 are the two
  silver lines of the Daylight coaches: keep engine, tender and cars on the same lines.
- **Road diesel options** (`roaddiesel.js`): `stripe: 'whisker'` (thin line + V on each end + cab-side number plate),
  `style: 'ge'` (plain export engine), `pilot: 'bars'` (steel cowcatcher both ends), `rail`, `sill`, `beam` colours. With
  six axles the front wheel's edge is at bogieSpacing / 2 + 2.1 and must stay behind the end plate at length / 2 - 0.2,
  or the wheels poke through it (so bogieSpacing is at most length - 4.6).
- **Lab page**: `view=nose` (with `cx`, `cy`, `cz`) is a close look at the front of the first vehicle. Metal wheels and rods
  show black in the lab (no sky to reflect); judge those in the game.

### The Durango & Silverton

- `src/dsrail.js` is geometry only: every track as a polyline (`lay`) and every movement as a cached path (`route`).
  Chainage along the main line runs from Durango up to Silverton (`mainAt(s)`, `mainDir(s)`).
- `src/dsops.js` runs the railroad. It knows nothing about pictures: it is given a `host` with the rail, a clock
  (`sky()`), and makers for engines and cars. Trains are blocks of cars joined into units; every movement is a
  small routine (a generator) that asks for the keys of the tracks it needs (`blk0`..`blk3` for the single line
  between halts, one key per passing track, platform, yard lead, street track and so on) and waits when it
  cannot have them. A dispatcher grants the single-line blocks; a yardmaster works through a queue of jobs.
  Because it is pure, it is tested without a browser (see below).
- `src/dsspeeders.js`: the track cars. They are for show only and lift off the track if a train comes too close.
- `src/dsriver.js` works out where the river runs (beside the line, lower than the rails, never uphill);
  `src/world.js` cuts the ground to it; `src/durango.js` draws the water and the falls.
- `src/gfx/oldwest.js` is a building kit. A `Site` gathers every wall, roof and post of a whole town into a few
  meshes (one per repeating surface, plus sheets of painted fronts), so a town of 70 buildings is a handful of
  draw calls. `src/dstowns.js` places the buildings and people.
- Testing without a browser: `node work/dstest.mjs` style scripts (kept outside the repo) import `dsrail.js`
  and `dsops.js`, run days of railroad in seconds and report any warning, jump or touch. The same can be
  written again from the `host` description at the top of `dsops.js`.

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
| Track: curve radius | Main line, Summit, Telluride approach, High Line, the whole east end: 85–100 m or wider. Still tight: the little loop spurs, North Star, Wimberley, Hill Country junctions, Telluride box canyon, Heritage loop, Eagle bypass, the short connectors. Durango & Silverton: rebuilt, tightest curve about 140 m |
| Walk-in tunnels that follow the track; Heart Line (the way west) brought to the surface | Built; the Heart Line's stations have not been re-checked since |
| Road / rail crossings everywhere (lights + bell + gates, found automatically) | Done, tested: 15 crossings, gates and lights seen working with a train passing. The bell has not been heard (no sound in the test rig) |
| Austin: main line through downtown, station, Lady Bird Lake bridges | Done, tested |
| Austin: dense downtown (436 buildings, 54 towers), Capitol, 6th Street, park, lakefront | Done, tested. Cars are still the old blocky ones; no pedestrians yet |
| Trains changing track without the tail snapping | Done, tested on the Houston and Gulf Coast lines (was up to 9 m of snap, now none) |
| Shade no longer navy blue (paler sky used for fill light) | Done |
| Overlap checker (`TCNM.overlap()`) | Built. East end: clean except where a branch crosses the second main track on the level at its junction. West: about 190 spots still listed (see "Known problems") |
| Speed | Downtown test view went from 7.6 million triangles and 1,850 draw calls a frame to 1.7 million and 770. Measured in the software test rig only — not yet timed on a real graphics card. Terrain far-detail is still to do |
| Track look: ballast bed, real rail profile, ties | Done, tested |
| Smoother walking: follows slopes and kerbs without hopping, smooth camera, new stride curves | Done in code and in the test rig (no airborne frames over kerbs or hills). Not yet watched on a real screen |
| Automatic train spawner (N) | Done, tested: 50 trains from Bandera in one run, none stuck, none lost. See "Known problems" for the 10-second limit |
| Trains keeping clear of each other at switches, joins, sidings and yard exits (`traffic.js`), with a lock on every join | Done, tested with 50 extra trains: no train stuck, no errors, and no touching at any join. Trains still touch where one line crosses another on the level (see "Known problems") |
| Special yards: Austin Passenger Yard (7 tracks) and Houston Freight Yard (6 tracks), with the Yard control page in the N panel (rest / wake chosen trains) | Done, tested: 10 trains started from the two yards, sent to rest (all 10 parked, the last one 20 minutes after the order: that is one lap of the main line), then woken (all out in under 2 minutes). Trains resting in a yard are saved and come back after a reload |
| Driverless taxis (Z), maps screen (G) | Not started |
| Durango & Silverton: the line itself (`src/dsrail.js`) | Done, tested. One winding single track; a turning loop at Durango with the yard inside it (five yard tracks, three engine-house stalls, a switcher track); three halts (Rockwood, Cascade, Needleton), each with a passing track and a supplies siding; at Silverton a wye, three tracks in the street, two freight tracks and an extra siding |
| Durango & Silverton: a railroad that runs itself (`src/dsops.js`) | Done, tested headless: about 20 game days in fast-forward, run several ways (a special every night, the second steam train every day, other random seeds, slower trains, the sky held at day or at night, the sky switched in mid-run): nothing stuck, nothing touched. Every day: a steam train 2 minutes after dawn, the diesel 5 minutes behind it, a second steam train behind that every other day; all turn on the Silverton wye and come home in order; the yard switcher puts the coaches away and the engines go to their stalls. Every night: a supplies freight leaves about a minute after the last train is in, sets out and picks up cars at the halts, is switched at Silverton and is home about 5 minutes before the first morning train; some nights a passenger special too. Nobody can drive or spawn on this line. Also run 4 game hours in the real game with no warnings |
| Durango & Silverton: track cars (`src/dsspeeders.js`) | Built. One-man cars run a minute ahead of and behind every train and turn on a tiny turntable at each end. Tested headless (never closer than 2.9 m to a train, and only while lifted off the track). Seen parked in the game; not yet watched running there |
| Durango & Silverton: yard office board (D) and railroad radio (L) | Built. The board lists every train, the yardmaster's job and queue, what stands on every track, and has two request buttons (night special, second steam train). The Liberty Bullet key moved from L to Y. Neither has been looked at on screen in the test rig yet |
| Day and night | A day is now 64 minutes of light and 64 of dark (`CYCLE = 7680` in `src/weather.js`), so the whole railroad day fits in daylight |
| Durango & Silverton: the mountains (`src/world.js`), river and waterfall (`src/dsriver.js`) | Done, tested in pictures. Summer: green valleys, pine forest, bare rock on steep ground, peaks standing back from the line, no snowfall. A river beside the line from a great waterfall above Cascade down to a lake above Durango |
| Durango & Silverton: buildings (`src/gfx/oldwest.js` kit, `src/dstowns.js`) | Done, tested in pictures by day. Silverton as a mining town of the 1880s (about 70 buildings on four dirt streets, brick blocks on the main street, cabins, church, livery, freight house), new depots at both ends, the Durango engine house, water tanks, platforms and supply docks at the halts, people in old-time clothes; Durango's Main Avenue rebuilt in brick. Windows and street lamps are meant to light up at night: not yet looked at |
| Durango & Silverton: the Silverton mine (in `src/dstowns.js`; its fan of waste rock in `src/world.js`, `dsMine`) | Built, seen in pictures by day. A stamp mill steps down a fan of tailings at the foot of the mountain behind the town; an incline with a skip runs up the face to a hoist; a headframe, hoist house and bunkhouses stand on the bench above; four old workings on the face each have a timber deck and a streak of tipped rock; a mine office, ore wagons and miners at the foot. The mill and the workings on the face are scenery: nothing there moves |
| Silverton's mine train (`src/dsmine.js`), asked for by the user ("a section of an old mine you can ride a quick train around") | Built, tested in the game. A 263 m loop of 60 cm track: a little station behind the main street, in at one timbered mouth at the foot of the mountain, 148 m underground by lantern light (a drift with timber sets, then a big chamber with ore seams, props and two ore cars), out at a second mouth. Walk up to the standing train and press E: you sit in the first car and see from your seat (first person; the view turns with the car); E again puts you back on the platform. The train leaves 4 seconds after you sit down, and by itself every 18 seconds otherwise. Tested by boarding through the game's own action, riding in the drift, the chamber and the way out, and getting off. This is the first user of the two ground tools: each mouth has a box where the ground is not drawn and cribbing built to the drawn ground. Not checked: the whole lap in real time, and how it looks at night (the tunnel is lit by its own lanterns, so it should not change) |
| Train picture gallery on the loading screen (`index.html`, pictures in `assets/gallery/`), asked for by the user | Done, tested. The loading screen now has three tabs: train pictures (16 of the game's own trains, flip with the arrows or the arrow keys, a star marks the ones you think are cool and is remembered), what the keys do, and the map key. Pressing any other key jumps to the keys tab. The pictures were made with the lab page (`dev/lab.html?m=train&k=...`), cropped, 640 x 360; all sixteen together are 253 KB |
| Badges (`src/badges.js`), asked for by the user ("ride the D&S, go to COTA, spawn trains, play 10 hours") | Done, tested in the game. 18 badges: getting on a train, driving, the horn 20 times, a minute on the Durango & Silverton, riding it into Silverton, the mine train, the waterfall, riding at night, spawning 1 / 10 / 50 trains, COTA, New York, flying, driving a car, 10 places discovered, 1 hour and 10 hours of play. A gold banner shows when one is earned; I opens the page of all of them with progress bars. Kept in localStorage (`tcnm_badges`). Tested: the mine-train badge earned by riding, the spawn badges by counting, the page and banner on screen, saving. The other badges' checks have not each been walked through in the game |
| Durango & Silverton: the High Line (`HIGH_LINE` in `src/dsrail.js`, the heights in `DS_POINTS` in `src/route.js`, the cliff in `dsCarve` in `src/world.js`), asked for by the user: "go really high up on a cliff edge for a little bit" | Built and tested in pictures. Between Rockwood and Cascade (about 4.0 to 5.45 km from Durango) the line climbs at about 3 % onto a ledge cut into a cliff: a wall of rock straight up on the left, and on the right a sheer drop of 20 to 29 m to the river, which runs close below in a gorge. It comes back down before Cascade's passing track. The old 'D&S ridge' tunnel there is gone (the line is on the ledge instead). The flat ground under the halts was worked out again. The railroad was run headless for 1,000 minutes afterwards: no warnings, nothing touched |
| Durango & Silverton: still to build | Proper portals on its last tunnel (see "Known problems"); the old Durango museum, shop and park are still in the old style; the repair train only stands on yard track 5 (not yet on call); bus from Eagle Pass to Durango |
| Key manual on the loading screen (`index.html`), asked for by the user: press any key while the game loads (or click one in the keyboard picture) and it says what that key does when walking, driving, riding or flying, or that it does nothing | Done, tested in the loading screen at 1280 x 720 while the game was loading (W, Q, L, Space, Z, D). It goes away with the loading screen. The table of keys is written by hand from the key handler in `src/main.js`: when a key changes there, change it in `index.html` too |
| Ground tools for tunnels and ledges (`meshHeightAt`, `addTerrainHole` in `src/world.js`; `GFX_HOLES` in the ground shader) | Built, loads and draws correctly, not used by anything yet. `meshHeightAt(x, z)` gives the height of the ground exactly as it is drawn (the terrain is a fixed 9 m grid of flat triangles). `addTerrainHole(...)` registers a box in which the ground is not drawn; the six nearest are live at a time. Both are for the tunnel-mouth rebuild and the cliff ledge |
| Siemens Charger rebuilt (`src/charger.js`): real proportions, rounded nose with raked two-pane windshield, twin headlights, ditch lights, plough, intake screens, radiator fans; Phase VII colours with road number 309, no lettering or logo | Done, then made rounder (round nose from above, brow rolling into the roof, curved roof edges). Checked in the lab page and in the game |
| GE Genesis P42 rebuilt (`src/genesis.js`): all flat plates; front straight up to a crease at half height, then one face leaning back to the roof; cut-off corners; silver body, blue band with the wavy lower edge, red sill line, road number 82, no lettering | Done, checked in the lab page and in the game |
| Airo coach rebuilt (in `stock.js`): rounded roof, painted sides with real window openings lined up with the seat rows, open gangway ends, seats with headrests, luggage racks | Done, checked in the lab page and behind the Charger in the game |
| Superliner cars rebuilt at their real size (`src/superliner.js`): coach, sleeper, diner and Sightseer lounge; 4.35 m tall instead of 6.2 m, so they stand a little taller than the engine as in life; painted stainless sides with real window openings, one door downstairs in the middle, the blue stripe with two red lines, car numbers, no lettering | Done, checked in the lab page and in the game. The Amtrak trains are now made up the real way: sleepers, diner, lounge, coaches |
| Santa Fe Super Chief rebuilt (`src/superchief.js`): F7 with a real bulldog nose, Warbonnet paint with the yellow edge, portholes, roof fans; fluted stainless coaches; round-end observation car. The railroad's emblem that the old model had on its nose is gone | Done, checked in the lab page and in the game |
| Freight engines (`src/roaddiesel.js`): one hood-unit road diesel (walkways, handrails, hood doors, radiator fans, fuel tank) in any colours, with 4 or 6 axles and a standard or wide cab. TCNM Freight, Big Red, Texas Northern and the green freight engine all use it | Done, checked in the lab page and in the game |
| Freight cars (`src/freightcars.js`): boxcar, gondola, covered hopper, open coal hopper, tank car, log car, caboose | Done, checked in the lab page; seen from a distance in the game |
| Steam engines (`src/steamer.js`): one builder for every steam engine and one for tenders. Smokebox with door, banded boiler, domes, bell, whistle, cab, running boards, cylinders, spoked drivers with counterweights, coupling rods, and a main rod that really runs from the crank pin to a crosshead sliding in its guides. Six engines use it: the heritage 2-8-2, Jupiter (4-4-0), Big Boy (4-8-8-4, two sets of drivers), the Daylight (streamlined 4-8-4), and the Durango & Silverton 2-8-2 | Done, checked in the lab page and in the game, standing and running |
| The Daylight engine redone after "I liked that front, recreate it, more realistic": smooth casing over the boiler in the real colours (black on top, then red, orange, red edged in silver, lined up with the tender and the Daylight coaches), the round orange nose of the game's first Daylight with a tall bright housing for two headlights, three lit 4449 boards on the brow, a small lamp each side, the skirt carried round under the nose, a smooth rounded pilot in orange with silver lines, a black casing along the top with twin stacks, disc (Boxpok) driving wheels with a star on the hub and bright tyre rims. `buildDaylightLoco('real')` gives the real engine's plain silver nose instead; the user saw both and said he likes the new (orange) nose | Done, checked in the lab page and in the game, standing and running |
| Texas Special (`src/superchief.js`): the same F-unit shell as the Super Chief in red with a silver band and fluted lower sides; smooth red-banded coaches | Done, checked in the lab page and in the game |
| Daylight coaches and round-end observation (`src/superchief.js`): smooth sides in red, orange, red; black roof | Done, checked in the lab page and in the game |
| Wooden coaches (`src/woodcoach.js`): clerestory roof, tall windows, open platforms with railings and steps, truss rods, wooden seats; the heritage coach, the old yellow coach, the Durango & Silverton coach and an open-air car | Done, checked in the lab page and in the game |
| Container (well) cars (`buildWellCar` in `src/freightcars.js`): a low well between the trucks with two painted containers stacked in it; the orange stack-train engine is now the six-axle wide-cab road diesel | Done, checked in the lab page and in the game |
| South African Class 33-400 (`buildClass33` in `src/roaddiesel.js`), asked for by the user: the road diesel as a six-axle export engine (one big radiator fan, no ditch lights or number boards) in Gulf Red with one thin yellow line along the hood that dips to a V on each end, bright red buffer beams, bare steel cowcatchers, the number on a cab-side plate (33-401, 33-487). No lettering. New train "South African Class 33-400" (`sar33`: two engines and a goods train) and the engine alone in Build Your Train | Done, checked in the lab page and in the game, standing in the Houston yard and running |
| Long Haul Stack Train (`longstack`), asked for by the user ("extra long freight train with a bunch of stack cars and 2 freight engines… maybe a 12 wheel engine like a new one"): two new six-axle engines (`buildHeavyDiesel` in `src/roaddiesel.js`: wide cab, radiator flared out at the back, long trucks; yellow with a grey top and a red sill line, numbers 2620 and 2707) and twenty double-stack cars, 292 m in all. It only fits the three longest tracks of the Houston Freight Yard and no station yard | Done. Checked in the game: starts from the Houston yard, joins the main line, stops at a station and goes on; 4 minutes of game time, no errors. Not yet watched all the way round the map |
| "Make the 12 wheelers more detailed": every road diesel now has wipers, mirrors, armrests, grab irons, rungs up the hood end, lifting eyes, a satellite dome and aerials, three air hoses each side of each coupler, chains and drop steps at the ends, ribbed anti-climbers, yellow step edges, reflective marks along the sill, tank straps, sight glass, battery boxes, pipe runs, and painted hinges, louvres, warning plates and a maker's plate. Locomotive trucks (`addRealBogie` with `heavy`) gained pedestal legs, brake shoes and hangers, cap bolts, dampers, brake cylinders with levers | Done, checked in the lab page and in the game |
| Trains never switched off for distance (`gfx/cull.js`, `src/train.js`), after the user reported "all the trains in Durango are invisible… I can see the track and the smoke and the city" | Fixed, as far as could be found. The cause could not be reproduced here (the v19 zip was played in a clean browser, at Durango, for ten game minutes: every train stayed drawn). The one thing in the game that can switch a train body off while track, city and smoke still draw is the distance culler, and it had a real hole: a car lifted out of the world while the yard makes a train up keeps a stale place in the world, so it could be judged by where it used to be and left switched off. Now no train is ever culled for distance, and a car is drawn again the moment it joins a train. Also added: **O** reports in plain words how many train parts near you are really drawn and what is wrong if any are missing |
| Real trucks under the last eight families of train (`america250`, `birthday`, `brassshop`, `constructiontrain`, `farmstock`, `legostock`, `military`, `vegas`) | Done, checked in the lab page. They were the last files still using the old blocky truck; they now use the same real truck and profiled wheelsets as everything else (the brass shop keeps its short wheelbase). Their bodies are still simple boxes: that pass is not done |
| Quality pass on every other train and car ("make all the train cars nice too") | Mostly done. Every themed train made by the shared builders in `stock8.js` (engine, steam engine, tender, coach, dome car, box, hopper, tank, flat, gondola, caboose) now uses the new kits in its own colours; checked in the lab page (`r=<id>` shows a whole themed train). Still the old blocky models: the Nova (hi-tech) cars, canopy cars, ore hoppers, carnival / candy / cookie cars, subway cars, the Acela and New York trains, bullet-train cars, auto racks, reefers, stock car, the Hudson / Yellowjacket / ski coaches, the Galloping Goose, RDC. A second look at all of them, and at the road vehicles, has been asked for and is not started |
| COTA rebuilt (`src/cota.js`, `src/cotalayout.js`, `src/cotarace.js`), asked for by the user: better fan zone, nothing colliding, a better paddock with drivers walking through it, a shirt that says "It's lights out and away we go", real racing with strategies and crashes | Built and tested. Everything now stands along the main straight in its own measure (the old garages stood across the track). Inside: pit lane with a pit wall and fence, ten team garages (two bays each, doors at the back), race control tower, start gantry with five pairs of red lights, the paddock street with ten team motorhomes and the podium. Outside: a 12-row covered grandstand with a crowd, a footbridge over the track to the paddock, and the fan zone (big screen showing the race, a stand per team, marquees, food trucks, a stage, a turning show car, trees, string lights, people, the Lights Out Shop and a gate toward the station). A check (`TCNM.cotaFx.checkClear()`) confirms nothing stands on the asphalt. The race is simulated, not scripted: 20 cars of 10 made-up teams, 6 laps (about 18 minutes), each car with its own pace, aggression, tyres that wear and a pit plan (soft / medium / hard); lock-ups into bends lead to a save, running wide, a spin or a crash; contact when a car cannot stop behind another; a virtual safety car after a crash (cars may take a cheap stop under it); passing only on the straights; a podium where the top three stand afterwards; then a new race. Tested headless over many races (about 9 lock-ups, 2 crashes, 2 spins, 9 passes and 20 pit stops a race) and in the game (the timing board on screen, the grid, the lights, the cars racing). 20 drivers walk between their motorhomes and garages; E talks to them. At the shop E puts the shirt on (black, five red lights and the words on the front; E again takes it off; it is remembered; there is a badge for it). Not checked yet: a whole race watched in the game, the shirt on screen, how it all runs on a real graphics card. Some cars can still overlap for a moment when side by side into the tightest bends |
| Scuderia Fan Zone in Austin | Not started |
| Houston: dense downtown, downtown station, red tram, freight hub, Help Center | Freight hub: the Houston Freight Yard is built and freight trains start there. Everything else not started (the skyline is still the old one) |
| Walk-through train interiors | Started. Superliners and the Airo coach are real size inside and are shown in first person: walk the whole train through the end doors, sit in a seat (C), lie on a sleeper bed and look out of the window (C). Tested by walking from the last car of the Texas Eagle to the first. Not done yet: every other car type, walking into the engine for the controls, cargo to look at in freight cars |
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
- Train spawner: at the 10-second setting trains really leave about every 12 to 15 seconds, because each
  one has to wait for the train ahead to roll clear of the yard track. From about 15 seconds up the
  timing is what you set. Trains sent less than a minute apart skip some stations on purpose
  (a line where every train stops everywhere cannot carry them).
- Trains now see each other through switches and joins, and along rails shared by two lines when they
  are going the same way. They still do not see a train on a line that crosses theirs on the level. In
  the last 50-train test (switches as a new player has them) trains touched 10 times, 2 to 16 seconds
  each: 8 around Telluride (where the Heritage loop and the Telluride branch meet the main line), once
  where the Heart Line crosses the other main track at its switch, and once near Bandera.
  The next step is a lock on every level crossing of two lines, like the one the joins now have.
- A new player's Heart Line switch is thrown for the long way west, so by default every train on the
  main line makes the 27 km trip out west and back. Fifty extra trains on that single track make a
  slow parade.
- A train told to rest keeps driving until it next comes round to its yard, which can be a whole lap
  of the main line (about 15 km). It runs non-stop to get there, but it is still minutes, not seconds.
- "Which trains" on the Yard control page goes by train name and number of cars. It cannot yet pick by
  type of car (for example "every train with Superliner cars").
- Trains whose paint is a picture (Charger, Genesis, Superliners, Airo, Super Chief, the new freight
  cars) keep their real paint in "Build Your Train": the colour pickers there do not repaint them.
  The freight road diesel is the exception, because it is built in whatever colours are asked for.
- The end-of-train marker (the red box with a white X) sits on top of the lit sign on the Super
  Chief's round tail car.
- The first-visit "How to play" box sits on top of the train control panel until it is closed.
- The speed work, the new look-ahead and the spawner have only been run in the software test rig.
  Nobody has watched them on a real graphics card yet.
- Tunnel mouths (fixed in part): the old straight tunnels' earth roof now stops square at the portal (3 m in
  from each end, `TUNNEL_INSET`) instead of spilling a dome over the rails, and every tunnel mouth (old and
  track-following) has `mouthWorks` in `src/structures.js`: a hole in the drawn ground over the way in (up to
  10 nearest at a time), cut-stone walls up each side of the cutting to the hillside, and a head wall carried
  up to the ground above. Checked in pictures at the Durango & Silverton's upper tunnel and one Heart Line
  tunnel. Not every tunnel in the game has been looked at; the old wing walls of the track-following portals
  still look odd from some angles.
- Durango & Silverton, not yet checked: how it looks at night (lit windows, lamps); the yard office
  board and the radio on screen; the track cars running in the game. None of the new work has been
  run on a real graphics card.
- Durango & Silverton, known and not fixed: the dirt streets in Silverton are too pale; some back lots
  in Silverton are empty grass; where the line crosses the deep cut of a lower railway (about 5.8 km
  and 6.5 km from Durango) it is on a very tall timber trestle, and the Heart Line beside it stands
  on a taller, thinner one.

## 11 November: one F1 car, real bodies for the old box trains, stalled trains

- **One grand prix car** (`src/gfx/f1car.js`, `buildF1Car`) is used at COTA, in the Vegas race, as the red
  show car in the fan zone and on the carrier flat cars. Smooth lofted body, halo, wings, wheel covers,
  coloured tyre rings. Ten invented teams, each with its own two-colour design (three layouts). No real
  team's paint is copied and there are no logos.
- **Old box trains rebuilt on the shared real bodies**, each in its own paint: farm, birthday, Vegas,
  bakery/brass shop cab unit, MP15, coach, Bumblebee, mail car, ore train, carnival, cookie, Snowflake,
  ski coach, Gulf Breeze, Bluebonnet, RDC, reefer, chip hopper, observation, Grand Prix engine, Crusher,
  NB Bullet Hudson and its coaches, Liberty Hudson. They now call `buildRoadDiesel`, `buildCenterCab`,
  `buildFUnitIn`, `buildCoachIn`, `buildSteamIn`/`buildSteamer`, and the real freight cars.
- **Smooth high-speed body** (`src/gfx/speedtrain.js`): `buildSpeedLead`, `buildSpeedCar`, `buildSpeedTail`,
  `buildSpeedElectric`. Used by the Lone Star Bullet, the Nova set and the electric engine, and by new
  trains in `stock8.js` (Midnight Comet, Sunset Flyer, Silver Arrow, Hill Country Electric, Red River
  Heavy Freight, Piney Woods Log Train, Cherry Limited).
- **Scuderia Switcher**: an end-cab yard switcher (`cab: 'end'` in `buildRoadDiesel`) in the red and white
  of the red F1 car, number 16. Locked until the player walks up to the red show car in the COTA fan zone
  (`cotaFx.unlockZones`).
- **No train blocks the line** (`updateStalled` in `src/main.js`): a train that has stood still for two
  minutes gets a fresh driver; 25 s later, if it still stands, a spawned train is removed and one of the
  railroad's own trains is set down again on a clear stretch of its line. Left alone: the player's train
  and trains within about 70 m of the player, yard tracks, a train alone on a siding or spur, friends'
  trains, display trains with no driver, and the Durango & Silverton's own trains.
- Tested: every changed builder rendered in the lab page; the game loads with no errors; the COTA grid
  and show car photographed with the new cars; the stalled-train rule run on one stuck railroad train
  (re-placed at 145 s) and one stuck spawned train (new driver at 120 s, removed at 145 s).
- Not tested: these trains running in the game (only built and rendered); earning the Scuderia Switcher
  by walking to the show car; the Vegas race with the new cars; anything on a real graphics card.
- Known: the RDC's front is a plain coach end with a door, not a windscreen. LEGO train and the army
  engine are unchanged. The mountain road and electric bus (Eagle Pass to Durango) have been in the code
  since v20 but are still untested.

## 11 November (later): real-size people, driverless taxis, T Racing, AGENTS.md

- **People are real size.** `PLAYER_SCALE` is 0.66 (about 1.8 m; the rig is 2.75 at scale 1). The saved size
  moved to `tcnm_scale2`, so an old saved size is dropped once. `[` and `]` still resize. The COTA drivers
  in the paddock were full rig size (2.75 m) and are now 0.65 to 0.70.
- **Driverless taxis in downtown Austin** (`src/taxi.js`): Z on foot calls one; it drives the street grid
  (a graph of `AUSTIN_GRID` corners, right-hand lane, slows for corners, waits at a lowered crossing gate)
  to the kerb nearest the player. E gets in; Z inside picks the next of six places and it drives there.
  Tested in the rig: called, arrived in 20 s, three trips made, got out; one picture taken.
  Not done: it does not avoid the other street traffic or people (it passes through them), and it has
  no doors that open.
- **T Racing** (silver and red) replaces Canyon Racing in `TEAMS`; it is Houston's team. Its Houston
  fan zone is not built yet.
- **AGENTS.md** at the top of the repository tells other builders how to work at this quality.
- Still to do, asked for: Houston makeover with the red tram and the T Racing fan zone; Lamy station
  (New Mexico) with a rail car to stay in; New York editing; airports; Austin TC-16 fan zone.

## 11 November (afternoon): downtown Houston, the red streetcar, the T Racing fan zone

- `src/houstoncity.js` replaces the old scatter of towers (`buildDowntown` in `houston.js` is no longer
  called). A street grid (`HOUSTON_GRID`: five avenues, three streets) draped on the land with kerbs,
  centre dashes, crossings, lamps and trees; three buildings on each lot (towers and brick blocks) with
  blockers; seven city blocks plus one block that is the fan zone.
- **Red streetcar:** three jointed sections on the smooth body, running a 799 m loop in the inner lane with
  rails in the street and wire poles. Four stations (Main Street, East Side, T Racing Fan Zone, Union
  Station Side), each a raised platform with ramps, a shelter, a bench and a next-tram board; a ticket
  kiosk at Main Street. E at a standing tram to ride, E to get off. Tested: a full lap ridden in the rig,
  all four stops called, got off on the kerb.
- **T Racing fan zone** (block between the 2nd and 3rd avenues, south row): silver and red show car on a
  round stand, two gates with the team name, a big screen, the Team Shop, a team stand, winners' steps,
  flags, pennants, eight fans. The **Team Shop** gives the player the T Racing race helmet (new hat style
  `racing` in `gfx/human.js`) and silver race suit; E again changes back (`look.tKit`, `look.kitBefore`).
  Tested in the rig and in a picture.
- Known: the streetcar and the Austin taxi pass through other traffic and people; the streetcar's wheels
  show a lot under the body; the streets south of downtown end at open grass; the ground materials need a
  vertex colour (see AGENTS.md).

## 11 November (later afternoon): Austin Scuderia fan zone, Lamy

- **`src/fanzone.js`** builds a team fan zone on any paved rectangle (show car on a stand, two gates, big
  screen, team shop, team stand, winners' steps, flags, fans). **Austin:** Republic Square is now the
  Scuderia fan zone (the pond, lawn and trees there were removed in `austin.js`). Both team shops (Houston
  T Racing, Austin Scuderia) give the team's race helmet and suit; E again changes back (`look.tKit` holds
  the team name). Tested in the rig; one picture.
- **Lamy, New Mexico** (`src/lamy.js`): on the main line about 200 m east of Cactus Flats (x 450). A depot
  from the old-west kit in adobe colours with the name board, a 46 m platform, lamps, a water tank and a
  fence; behind it a dark green passenger car on its own 20 m of track with a deck, steps, chairs, a fire
  ring, string lights and a sign. E at the deck sleeps in the car (a lying-down ride); E gets up.
  Tested in the rig; three pictures. It is in the go-to menu as Lamy.
  Not done: trains do not stop at Lamy (it is not in `STATIONS`, to avoid moving sidings and timetables),
  and the inside of the car is still coach seats, not a bedroom.
- Still open: New York editing (waiting to hear what is wrong there), airports, the Eagle Pass to Durango
  road and bus (in the code, untested), an Austin fan zone train reward, real-GPU testing of everything.

## 11 November (evening): Lamy in the timetable, the Lamy siding, the Hamilton

- **Lamy is a stop for the Amtrak-type trains only** (`stopsAtLamy`, `withLamy` in `main.js`): Charger,
  Genesis, Superliner and Texas Eagle trains. Checked: Charger, Eagle, Superliner yes; Super Chief, freight,
  bullet no.
- **Lamy Siding**: a fifth passing siding, 360 m, placed by hand (`lamySite`) past the depot platform; the
  four automatic sidings are unchanged. Ordinary trains never duck into it (`siding.lamy`). A train that
  calls at Lamy and fits (256 m) throws the switch itself, runs to the platform, stands 22 s
  (`SidingController` with `dwell`) and rejoins the main. Tested in the rig: a 52 m passenger train went
  in at 29 s, stopped beside the platform at 63 s, was back on the main at 109 s; a freight ran straight
  through. If the siding is occupied or the train is too long it stops on the main instead.
- The depot, platform and car moved 6 m out so the platform stands beside the siding.
- **The car is the Hamilton**: a 1920s-style heavyweight sleeper with open end platforms
  (`buildWoodCoach`), deep blue, HAMILTON in gold on the letterboard and the side, in a ring of trees.
- Not done: the inside is still coach seats (the real car has bedrooms, a dining room and a kitchen);
  eastbound trains have no siding (it is on the westbound main) and stop on their own track.

## 11 November (evening): the taxi's pin map

- `src/taximap.js`: Z on foot downtown opens a map of Austin's street grid; click drops the pickup pin (it
  snaps to the nearest street and starts where the player stands); Enter or the button sends the taxi
  there. Getting in (E) opens the map again for the drop-off pin; Z in the taxi reopens it to change the
  pin. Esc or Z closes it. `taxiFx.goTo(x, z)` drives to any pin.
- Tested in the rig: pickup pin dropped two blocks away, taxi arrived in 33 s; got in; drop-off pin; taxi
  stopped 2 m from the pin after 64 s; got out. The map picture was saved from its own canvas.
- Not tested: clicking with a real mouse while the game holds the pointer, and touch screens.

## 11 November (night): the last box cars, a taxi you sit inside, the trailer

- **`src/gfx/rebody.js`**: `onRealFlat(old)` puts an old car's load (everything above its deck) on a real flat
  car of the same length (`buildFlatCar` now takes `length` and `bogieSpacing`); `adopt(old, neu)` swaps in a
  real body and keeps the old car's seat and other fields. About 45 old builders are wrapped this way
  (`name__old` is the original): the Liberty, birthday, farm, army, carnival, cookie, candy, jet, monster-truck,
  construction and produce cars; the army, H-E-B, Yellowjacket, candy and work-train engines; the subway, PATH
  and New York cars; stock car, log car, green hopper. All 304 trains in the menu build without error; ten
  groups were rendered in the lab.
- Left as they are on purpose: the LEGO train (a brick toy by design), the Galloping Goose, the rotary plough,
  the bakery's tank, Shay and Mallet engines and two special tenders.
- **Taxi**: a full-size car with a hollow cabin (seats, dashboard and screen, pillars, glass); the rider sits in
  the front seat and looks out (`ride.eye`). Checked from outside and inside in the game.
- **Trailer**: 80 s, 24 fps, filmed from the game with `tools/capdrv.py` style capture (camera set after the
  frame's logic, one JPEG a frame), original music synthesised in `music.py`. `weatherFx.holdDry()` keeps it dry.
- Asked for next: airports like real ones, better planes, souvenir shops with free merch, a suitcase to check
  in when flying commercial.

## v29: airports (terminal, suitcase, shops), level airfields, the Airport Boulevard

- **Terminal** (`src/terminal.js`, placed at all five big airports by `src/bigairports.js`): wave roof on tree
  columns, glass walls, check-in islands with bag drop, a four-lane security checkpoint, landside Scuderia Store
  and souvenir shop, airside food court, newsstand, Brick Toys, Toy Shop and Gift Shop, a grand prix show car
  (a different team at each airport), six gate lounges with seats and desks, jet bridges, two baggage belts that
  move, a kerb road, a new control tower. People are low-poly figures merged into one mesh (a full rig each was
  1.2 million triangles a terminal and crashed the test browser). Signs, people and belts draw only within 650 m.
- **Suitcase**: a free shirt (Scuderia 16 and 44, one city shirt per airport) is packed in a suitcase you carry.
  Security turns you back with it; hand it in at BAG DROP; it comes off BAGGAGE CLAIM where you land; picking it
  up puts the shirts in the wardrobe (Character menu, "Souvenir shirts"). Tested end to end by script: Austin
  shops, bag drop, security, gate door, flight to San Antonio, belt, wardrobe.
- **Backpack toys**: Toy Shop gives three mini trains, Gift Shop three mini planes (`src/items.js`), held like the
  other items. Given by script; the held models were not looked at in a picture yet.
- **Level airfields** (`airfieldBlend` in `src/world.js`): nothing levelled the land under the big airports
  before, so Houston's terminal was buried to the roof and San Antonio's half buried. All five now sit on flat
  ground. **Telluride Regional moved** to (-3800, -3000): a railway ran under its old runway. The new site looks
  bare (pale flat ground); it needs dressing.
- **Airport Boulevard** (`AIRPORT_ROAD` in `src/route.js`): a two-carriageway road from the south-east corner
  of downtown Austin to the terminal kerb, with a bridge over the Houston freight yard (`over` on a road in
  `src/roads.js`). The taxi drives it (one-way out, U-turn, back along the kerb); the pin map has a
  "Pin the airport" button. Tested by script: downtown to the departures kerb in 202 s.
- **Not done yet**: the planes are still the old small models (they look tiny at the jet bridges); you board at
  the gate door, not by walking down the bridge; New York's airport and the small airfields are unchanged; the
  bridge has no walkable deck for a person on foot; other traffic on the boulevard was not watched.

## v31: new airliners, New York jet bridge, lazy terminals

- **Airliners** (`src/gfx/airliner.js`): one builder, `buildJetliner(spec, livery)`, makes all seven types at
  real size (26 to 68 m): lofted fuselage with a wrapped windscreen and upswept tail, airfoil wings, tail and
  winglets, round engine pods with fans, cabin windows, doors, gear, the airline's name on the cabin. 4,000 to
  12,500 triangles each. The old box planes in `bigairports.js` are gone. Lab: `dev/plane.html?t=0..6&v=q|side|top|nose`.
- Each plane parks with its front left door at the jet bridge cab (`byId[hub].gateSpot(g, plane)`), wheels on
  the slab. Flown by script: Austin to San Antonio, parked exactly on its spot. The ride camera stands back by
  the plane's length.
- **New York International**: glass-fronted terminal, a jet bridge to the plane's door, tower, tug and carts.
  The New York jets are always the 37.6 m airliner so they fit that gate.
- **Terminals are built on first approach** (within 2.4 km), not at load. The game's memory peak while loading
  was already about 3.3 GB in the test browser before the airports; five terminals at once pushed it over 4 GB
  and the tab crashed two times in three. Now about 3.4 GB.
- Fixed in v30: the D&S yard office buttons could not be clicked (the panel sat inside `#hud`, which lets
  clicks through).
- **Not done / known**: jet bridges are one height, so they sit low on the jumbo and high on the turboprop;
  you still board with E at the gate door; small private airfields and their planes are unchanged; New York's
  streets are unchanged; the toys were not looked at in the hand.

## v32: New York filled in

- `src/nycity.js` (called from `src/newyork.js`): 29 new buildings from the shared city builders, on lots checked
  from above against the streets, the elevated lines and the landmarks: Times Square is now a canyon of
  buildings with twelve lit screens (made-up ads), towers east of the plaza either side of Grand Central, a row
  of blocks along the north edge, brick houses on the park's south side. Real trees in the park and along the
  sidewalks replace the green cubes. The moving cabs are the same taxi model you can drive. The flat floating
  billboards and the box cab props are gone.
- Checked in pictures from above and at street level. The last tree change (smaller park trees, two removed
  where they touched the new houses) was made after the pictures and not looked at again.
- Still old in New York: Grand Central, Penn Station, the film set, the harbour and statue, the subway
  stations, and the big empty west side under the elevated curves. Nothing was changed in how the subway runs.

## v33: Durango & Silverton: the early train, a steam freight, a new dispatcher rule, the clock is remembered

- **Early train** (`svc.early` in `src/dsops.js`): Diesel 103 and two coaches, kept on yard track 5. It is made up
  first at nightfall and goes up to Silverton and back. The night special follows it up and is held at Needleton
  (`holdUp`) until the early train has come down past it on the other track, then goes on. If the early train is
  still out at daybreak it waits at Rockwood (`holdDown`) until the morning's trains have left the platform.
- The repair train moved to the far end of track 3 (the third set of coaches stands outside it): the yard tracks
  only run clear of each other for their last stretch, and track 5's clear stretch is about 60 m.
- **The night freight is steam-hauled** (No. 478; Diesel 107 is gone). **The special runs every night** there is
  time for it; it and the early train stay home on a night that began late, which puts the railroad back on time.
- **Dispatcher** (`grant`): up to five trains on the line (was three). Two trains bound the same way may share a
  halt only while the next halt on has no train coming the other way, so opposing trains can always pass.
- **The time of day is remembered** (`tcnm_tod` in localStorage) and the railroad is run forward to it on load
  (`dsFx.skip`), so at midday the trains are out on the line. A new game starts in the morning with five minutes
  before the first train (two minutes on later mornings). `?fresh` in the address ignores the remembered time.
- Tested by running the railroad fast for four and a half days: no train held, no drift (a late night is made up
  the next night), the Needleton meet seen in the log; a load at remembered time 0.30 found the steam train
  coming down and the diesel at Silverton. Tried and taken out again: the second steam train every day and a
  second daytime trip for the early train (both made the day run late or jammed the yard lead).
- Not done: steam work trains by day, and "about four on the line most of the time". By day there are two or
  three, by night two or three. More needs another yard track or a longer day. Not looked at in pictures.

## Tag mode (15 November 2026, branch `tag-mode`)

A game of tag on foot against a bot (easy, medium, hard) or with friends in a room; T opens it. The rules,
the code map, what was tested and what was not are in `docs/tag-mode.md`. Pure parts are tested by
`node dev/tag-test.mjs`. Not tested by real hands or on a touch screen: all play was scripted.
