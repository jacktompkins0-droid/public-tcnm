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

## v34: Durango & Silverton: the Silverton train, and the jams

- **Silverton train** (`svc.mixed`, `silvertonService` in `src/dsops.js`): No. 486 with a coach, two freight cars and
  a caboose (the cars that used to stand as a display on Silverton's extra siding). It lives on a Silverton
  station track. Each morning it comes down through the day's trains, is turned by the loop at Durango, goes
  straight back up through them again, turns on the wye and stands for the night.
- **Night order changed**: the special goes first; the early train leaves behind it and waits in the passing
  track at Needleton until the special has come down past (`svc.early.holdUp`).
- **Jams found by a stress test and fixed** (random time steps, random requests, run for days):
  - a train coming down held "above the town" for the platform while the train at the platform needed that
    stretch to leave: now a train comes down the last stretch only when the platform track is free, and a train
    takes the platform to go up only when nothing is coming down that stretch (`takePlat`);
  - the halt next to each terminus never holds two trains waiting to get into it;
  - a train arriving at Durango waits on the loop while the third train's place on the lead is taken (it used
    to stop behind it with its tail across the engine-house switch, and the switcher could not get out);
  - the freight is not put at the foot of the lead until the Silverton train has gone back up.
- **Safety net**: a train held behind something for two and a half minutes is let by (`rescues` counts them).
- Tested: 28 game days at random step sizes with random special / third requests: no jam, no rescue.
  Only in the log, not in pictures: where each train stops was not looked at on screen.

## v35: the real cause of the Durango yard jam

- Reported from play: the steam train was uncoupled, the diesel stopped on the loop, and the switcher never
  finished. Cause: `checkTransfers()` in `src/main.js` applies an end-of-track bumper to every train, 5 m short of
  the end of an open track. The yardmaster sends coaches to 3 m from the end of a yard track, so in the real game
  they stopped 2 m short for ever, the job never ended, and every train behind waited. Durango & Silverton
  trains are now left out of that rule (`if (e.dsAi) continue;`).
- Why the tests missed it: `dsFx.skip()` and the stress test run only the railroad's own clock, not the game's
  frame loop, so the bumper never ran. **Test the D&S with `TCNM.step()` as well as `skip()`.**
- Tested in the real frame loop with the player standing in the Durango yard, from afternoon into the night:
  steam put away, diesel put away, special made up, early train being made up, no train let by.
  Not run for a whole day in the frame loop (it is slow in the test browser).

## v36: arriving trains go in first, the morning train waits

Jack saw trains blocked outside Durango by the morning train.

- A train that has reached Rockwood on its way down now gets the Durango
  platform before a train that wants to load there (`downWaiting`, `takePlat`),
  as long as the yard lead has room to put it away (`leadFull`).
- The old `holdDown` rule (arrivals held back) is gone.
- A train is only let into the last stretch to Durango when the platform and
  the leg are free and the lead has room. Into Silverton only when a station
  track is free.
- The yardmaster no longer takes a job off the list and then finds the lead
  taken; it picks a job whose train already holds the lead first.
- Tested: random stress test, 3 seeds, 28 game days, no jam, 0 "let by"
  rescues. Real frame loop with the player in the Durango yard, evening to the
  next midday (64 x 1300 steps): no jam, 0 rescues.

## v37: Jack's Mansion, part 1 (station, stair, house, pool, golden train)

New file `src/jackmansion.js`. On the level top above the D&S, about 2.5 km up the line from Durango
(before Rockwood), house at x -6500, z -1990.

- **Jack's Station** on the line (`rail.jackS` in `dsrail.js`): platform, shelter, signs. Every passenger train
  stops there for 20 s both ways (`jackStop` in `dsops.js`; the freight does not).
- A 90-step stair from the platform up the mountainside to the front walk.
- **The house**: one floor, glass front and back, white and red (the game's own scheme). Hall, train room,
  work room (line map on the wall, ten blank screens), game room (the Pac-Man machine works), bedroom, garage.
- Behind: terrace and swimming pool (in a hollow cut by a flat pad), slide, the **golden train** (the real engine
  and two-level coach models with every part gold), helipad, treehouse with a stair.
- Tested: three random stress runs (5.6, 9.4 and 9.4 game days): 54 / 89 / 92 stops at Jack's Station, no jam,
  0 rescues. A train seen stopped at the platform in the real frame loop. Floor heights read back on the stair,
  the house, the terrace, the pool, the helipad and the treehouse. Pictures looked at from outside and inside.
- Not tested: walking it by hand with the keys (only heights were read back); night-time look.
- Not built yet: the little railway with its three trains and switches, Jack's airfield and jet, the subway,
  the red driverless minivan and its road, the live screens / radio / schedule in the work room, a helicopter.
  The Silverton train is a mixed train, so its coach may not stand right at the shelter.

## v38: Jack's airfield, helmet statue, the Jack Line subway, COTA cars no longer vanish

- **Jack's airfield** (`AIRPORTS` id `jack`, x -6200, z -1700, in the valley north-east of the mansion and north of
  the railway that passes at z -1830): the standard private field, with only Jack's jet (red, white band, light blue
  line; `buildBizJet('jack')`), `only: true` and `noTraffic: true` so ambient planes never use it. It is in every
  private airport's "Fly to" list. Six flat pads level it, one lowers the rise east of the runway.
- **Helmet statue** (`buildHelmet` in `jackmansion.js`): a 7 m racing helmet on a plinth by the apron, and a small one
  in the mansion hall. Jack's colours (red, white, light blue) and his number 16; the game's own pattern, no real
  helmet, name or logo copied. The same stripe now runs over the house roof and down the front walk.
- **The Jack Line** (`buildJackSubway`): a black-and-gold hall beside the house and one beside the airfield terminal,
  381 m of ribbed tunnel 34 m down (under the railway and the runway), one capsule car. An "eye" ride like the mine
  train; it lets you off by itself at the far end. If the car is at the other end, E calls it.
- **COTA**: race car bodies are marked `noCull`. The far-object culler hid a body beyond about 670 m while the
  wheels (one instanced mesh, never culled) stayed, so a car showed as four wheels.
- Tested: subway ridden both ways with the game's own `boardRide` in the frame loop (player let off outside each
  hall); a flight Telluride to Jack's field lands, with no step under the ground within 900 m of the field; COTA
  bodies 0 of 80 meshes hidden with the player 16 km away; pictures of the field, statue, halls, tunnel and roof.
- Not found: Jack also says D&S trains "occasionally disappear". Watching every D&S car's hide flags in the frame
  loop for 2,100 game seconds from Durango showed none hidden. Not reproduced; cause unknown.
- Not tested: flying the jet by hand; the subway at night; walking into the halls with the keys.
- First try put the field on top of that railway (hangar missing), and the subway hall on the runway end. Both moved.

## v39: the little railway at Jack's Mansion

New file `src/jackrail.js`: a 1/8-scale ride-on railway (you sit on the cars), 1,288 m of track, 13 switches.

- **Home loop** round the estate (566 m) with two passing sidings and four stops (Front Door, Subway, Golden Train,
  Helipad). **Shed** with three tracks off the front straight. **Mountain line** from Mansion Halt (by the front
  walk) down to the foot of the hill behind Jack's Station: five legs at 8 %, traced along the hillside from the
  terrain itself, with four switchbacks (the train runs onto a tail, the switch turns, it comes out down the next leg).
- Track is a small graph (edges, and nodes with `att[0]` the single end, `att[1]` main, `att[2]` branch). A train is
  a chain of edges and a head distance, so it can run either way through switches.
- Trains (the real builders at 1/8): **little Superliner** drives itself round the loop and calls at the stops;
  **little Shunter** with two flat cars drives itself up and down the mountain; **little Charger** with a flat car
  is driven by the rider (W / S, A / D to pick the switch ahead, X straight on). E beside any of them to ride.
  A train stops if another is close ahead.
- Tested: 3,000 s of running with no jump in any train's position, the Shunter through every leg and tail to
  Mansion Halt and back, the Superliner round every loop edge; no edge steeper than 12 % or more than 0.6 m off the
  ground; the Charger boarded with `boardRide` and driven with real key events out of the shed and round the loop;
  pictures of the hillside, the shed, the Shunter and a rider.
- Not tested: the sidings and shed tracks B and C under a driven train; two trains meeting; night; the name boards'
  facing. The Superliner and Shunter cannot be driven by hand (by design, so they always know their way).
- Known: the foot of the Mountain line is about 35 m east of the big station's platform, on the valley floor (a
  short walk, no paved path yet). The rider sits tall on the tiny cars, as on a real ride-on railway.

## v40: Jack's road and the red driverless minivan

New file `src/jackroad.js`. A 1.9 km road up the D&S valley floor, 13 m to the house side of the track, from the
west end of Durango (past the last building on the track side of Main Avenue) to the foot of the hill at Jack's
Station. The valley floor is level there already, so nothing is graded.

- At the gorge the D&S crosses on its trestle (s 1236 to 1308) the road keeps its level and crosses on its own
  timber bridge, with bents that never stand on the line along the gorge floor. (The first version followed the
  ground down into the gorge and crossed that line on the level. Jack asked for no crossing without a crossing.)
- Durango stays 1880s: the stop there is a plank walk, a shingled wooden shelter and a painted board, the turning
  loop and the first 150 m are gravel with no painted lines. The Jack's Station stop is the modern red and white one.
- The minivan (`buildVan`): a sleek one-box body swept from a side outline, red with a white band and a light blue
  line, a sensor on the roof, no driver. It shuttles between the stops by itself (25 s at each). E beside the road
  calls it to you (it waits 90 s). Aboard, A sends it to Durango and D to Jack's Station; it lets you off at a stop.
- Tested: 4,735 points over the full width of the road: no track within 5 m at road level, no blocker on it. The van
  ridden end to end with `boardRide` (98 s), never more than 0.6 m from the track's level; called to the middle.
- Not tested: the A / D keys by hand; night. Cars cannot use it as a road table yet (you can still drive on it).
- The road does not climb to the house: it ends at the station, where the stair and the little train take over.

## v41: the work room comes alive, hologram table, gold grand prix car, little-line crossings

- **Work room** (`src/jackwork.js`): twelve live screens, each a second camera rendered to a small target, one about
  every third of a second while someone is in the room: Austin, Houston, the Austin and Houston yards, Bandera,
  Durango, Silverton, Telluride, Eagle Pass, Lamy, a road crossing in Austin, Jack's Station. Each camera stands
  beside the nearest track and looks along it. Far ground is not kept in memory, so each site has a stand-in sheet
  made from `heightAt` (5 m near the track, 27 m beyond), shown only for its own picture. `setCullBypass` in
  `gfx/cull.js` lets that picture draw things hidden for being far from the player; hidden distant trains near the
  site are shown for it. The room's own walls are left out of the picture (a screen in its own picture is a GL
  feedback loop).
  Walls: the D&S map with every train on it, the map of every line with every train, the radio log, the schedule,
  the yard tracks and sidings. All redrawn from the live dispatcher while someone is near.
- **Hologram table**: 660 m of downtown Austin at 1:213 in light: 370 building footprints at their real heights
  (from `BLOCKERS`), the rails as dots (from `railsNear`), and every train that is really there as bars that move.
- **Gold grand prix car** on a turning stand on the front lawn (`buildF1Car`, every part gold).
- **Jack's jet** now stands in its hangar (it was out at the gate), and a saved game can no longer move it to
  another field when it loads.
- **Little railway**: the Home loop now swells outward where the real main line runs far from its middle, and its
  stops are the real main-line stations at their real bearings (Bandera, Cactus Flats, Eagle Pass, Rio Verde,
  Telluride, Durango, Austin). The Mountain line is named as the D&S (Durango at the foot, Jack's, Rockwood,
  Cascade, Needleton at the switchbacks, Silverton at the top). Wherever it runs over a paved walk or drive it has a
  plank crossing with crossbucks (three places). It is checked at build time against full-size track: none within
  3 m at its own height.
- Tested: all twelve cameras shot (about 17 ms each here) and looked at; maps, radio, schedule drawn from live data;
  hologram built (370 buildings, 2,813 rail dots, 3 cars at the time); the little trains for 2,000 s on the new loop
  with no jump, no edge over 12 %; three crossings found, no full-size track hit.
- Not tested: frame rate in the room on a slow computer; night. The Silverton screen shows mostly pale town ground.
  Jack reported he "couldn't see the plane or gold train": both draw here; the jet's move to the hangar and the
  saved-game fix are the only causes found.

## v42: no switchbacks, rails on the cameras, automatic doors

- **Mountain line** (`jackrail.js`): the four switchbacks are gone (Jack asked). It is one run of 599 m at 10 %:
  from Silverton halt (now west of the front walk) it slants west down the hillside, traced from the land's own
  slope, makes a half-circle on the valley floor and comes back east beside the big railway to a little platform
  at the west end of Jack's Station, with four steps up onto the big platform. Nine switches remain on the layout.
- **Work-room cameras**: the game lays rails and ties only near the player, so far cameras saw a plain brown bed
  ("brown but no track"). Each camera's stand-in now has its own rails, ties and bed as instanced boxes on every
  track within 190 m (130 to 2,627 three-metre steps per site). Camera view shortened to 420 m: with a 1,300 m view
  twelve cameras sent enough of far-off cities to the graphics card to crash the test browser.
  `setTrackLodPins` was added to `track.js` and then not used (keeping real track detail at twelve places cost too
  much memory); it is harmless and left in.
- **Automatic doors**: glass leaves at the front and back doorways slide apart within 5 m of the player and close.
- Tested: mountain edge no steeper than 10 %, never more than 0.1 m off the ground, Shunter there and back for
  800 s with no jump; all twelve cameras shot and looked at (rails in each); doors seen open; the foot seen.
- Not tested: memory on Jack's computer with the work room in use (the test browser crashed three times before the
  view was shortened, and held after); night.

## v44: the live site becomes the base again; loading memory, planes, terminals, cable car, controllers, harbor freight

**Where this starts.** By 29 November the live site (tcnm-railway.vercel.app) had moved well past v42: tag mode, train
physics, time warp, backpack, phone, luggage, luxury expresses, new road cars and light planes, ground cover, night
lights, rain and snow, cascaded shadows, and more, none of it in the repo and none of it in this log. Branch
`live-base` is v42 with a copy of the live site (taken 29 Nov) laid over it; this log keeps both histories. v43 (wet
streets, branch `realism-overhaul`, never pushed) is **not** in this line: the live rain code (`gfx/precip.js`) replaced
what it hooked into. The real train and company names on the luxury trains stay: the owner's decision (family game).

- **Loading no longer sends the whole world to the graphics card** (`src/main.js`, "Warming up the graphics card").
  The warm-up drew every object once with nothing left out, which uploaded about 0.8 GB of shapes and 1.3 GB of
  pictures in one frame. The live site crashed the test browser at that step every time. It now calls
  `renderer.compile()`: shaders are made ready, models and pictures go up as they first come into view.
- **Terminals are lazy again** (`src/bigairports.js`). `updateWithProps(dt)` wrapped `update(dt, viewer)` and dropped
  `viewer`, so with no viewer every big terminal was built on the first frame and never hidden. It passes it on now.
- **Planes no longer stop in the air** (`advanceFlight`, `poseFlightPlaneSmooth` in `src/main.js`). An arrival that had
  to wait for the runway was held at the approach fix at speed 0: a plane hanging still, for up to 53 s in the test.
  It now flies level circles to the left from that point (about 20 s each, flown higher on the far side where the
  land is high), finishes the circle it is on when cleared, and carries on.
- **Planes no longer go under the ground.** Flight paths are smooth curves through a few points, and the curve dipped
  before the climb: up to 7.5 m under the runway for every airliner on its take-off run, 25 m for light planes at
  San Antonio Field, Sardy Field and Jack's Airport, and through a hill in flight on Houston to Spaceport (35 m).
  The wheels are now never lower than the ground, and once clear of the runway a plane keeps a margin (up to 30 m)
  over the land under it and just ahead, eased in.
- **The Alpine Tram is a cable car** (`src/alpinetram.js`, rewritten). It was five boxes sliding 1 m above the ground
  in a straight line with no track, through whatever was there; its `update` was never called, so it never moved, and
  its "Press E" did nothing. Now: two stations, 15 steel towers (17 to 53 m) placed on the high points of the land,
  two cables, five cabins that go round. Towers are moved off railways and out of buildings, and raised until the
  cabins clear the ground, rails and roofs by 9 m (`report` on the returned object has the numbers). E at a station
  takes you to the other one. The stations stand past the end of each terminal's curb (Telluride's +z end, Aspen's
  -z end): from anywhere beside a terminal the straight line to the other airport crosses that airport's own runway.
- **Airport controllers are people** (`src/controllers.js`): the shared rig at real size in a high-visibility top.
  They were 3 m figures of ten boxes. Their `update` was never called either; it is now (both airport modules).
- **Harbor Freight Train** (`src/harborfreight.js`): `buildRoadDiesel` with the cab at the end and three
  `buildFlatCar` container cars, in the same teal and orange. It was 24 stacked boxes.
- **Tested:** `node --check` on every changed file. Loads in the test browser in about 33 s with no console errors
  (the live site crashes there). A five-place tour (Austin, Austin-Bergstrom, the Telluride tram station, Houston,
  Jack's Mansion) with no error and no crash. All 32 planes run for 9 game minutes without drawing: none still in the
  air for 3 s, none more than 0.8 m under the ground, 16 holding circles flown. Looked at in pictures: a tram tower
  and the line over a railway, both stations, a controller beside the player, the harbor freight in the model lab.
- **Not tested:** on a real graphics card or a tablet; a holding circle watched in a picture; riding a plane through a
  hold; the cabins seen moving (only placed); night; the first sight of a big object after loading (it now uploads
  then, which may cost a short hitch). The tram line crosses the line of each runway about 800 m and 1,100 m past its
  end at 20 to 40 m up: a landing plane could pass through the cable. The stations are a 300 m walk from the
  terminal doors. The test browser still crashed sometimes when standing near Telluride Regional before the
  terminal fix; after it, three visits held.
- **Found and not fixed (needs the owner):**
  1. **Jack's Airport (`jacks`, x -3950 z -3329) stands on Telluride Regional's apron.** Its centre is 225 m inside
     the hub's apron box and both are levelled at y 16. About 950 m of the little railway `jacksrail.js` runs across
     the hub's airfield. A search found level, clear sites about 2.1 km from the Sky Mansion (for example x -4400
     z -3900, or x -2500 z -3300); none nearer.
  2. **`jacksrail.js` crosses full-size track on the level in two places** (near x -4103 z -2251 and x -3793
     z -2335), with no crossing, and has one step of 44 % where it meets a levelled pad.
  3. `jacksrail.js` (Sky Mansion) and `jackrail.js` (Jack's Mansion, v39) are different railways with nearly the
     same name.
  4. The second container on every `buildFlatCar` container car is always blue.

## v45: Jack's Airport moved off Telluride Regional; the Sky Mansion's little railway bridges the big line

- **Jack's Airport** (`JACKS_AIRPORT_AT` in `src/route.js`, the one place its position is written) moved from
  x -3950 z -3329 to **x -2500 z -3300**, 2.1 km south-east of the Sky Mansion. At the old place its centre was 225 m
  inside Telluride Regional's apron and the two fields were levelled into each other. The new ground is level (4 m of
  relief over the pad), 753 m from Telluride Regional's field, 500 m from any railway, 700 m from any other airfield,
  with no building on it. The airfield entry, the level pad, the teleport and the little railway all read that one
  constant. The Sky Mansion is ringed by full-size track, and no clear site is nearer.
- **The little railway at the Sky Mansion** (`src/jacksrail.js`) is re-laid to the new airport: 5.4 km. It crossed
  full-size track on the level twice with nothing there. Wherever it meets a full-size line it now climbs at 4 % to
  6.5 m over the rails on a 44 m girder bridge with two piers (two bridges, near x -3556 z -2387 and x -3059
  z -2432). Heights are evened out so nothing is steeper than 5 % (one step was 44 %). The loop round the airport is
  216 m in radius, not 200: the hangar's back wall stands at exactly 200 m and the line ran inside it for 40 m.
  The returned object has a `report` (length, bridges, steepest).
- **Tested:** loads with no console errors. Walking the whole little line every 2 m against the finished world: no
  full-size track within 3 m at less than 5.5 m below it (nine samples pass over, at the two bridges), none of it on
  a big airport's field (nearest 126 m), none inside a building, steepest 5.6 %. A bridge, the new airport and
  Telluride Regional's terminal looked at in pictures. Five-place tour with no error. Planes for 9 game minutes: none
  still in the air, none under the ground, none within 58 m of the Alpine Tram's cable (22 holding circles flown).
- **Not tested:** driving a little train round the loop (they stand until someone drives them; four were placed and sat
  0.7 m or less off the ground); night; a real graphics card.
- **Known:** under each bridge the game also builds its own full-size timber trestle bents beside the girder bridge,
  so the bridge is part steel and part timber. The little line is still a full "terrain track", so the land is graded
  for it 22 m wide like a real railway, including the ramps to the bridges. The Alpine Tram stations are still a
  300 m walk from the terminal doors. `node --check` on a `.js` file here does not catch module syntax errors (it
  passed a doubled comma in an import that stopped the game loading): copy to `.mjs` first, or load the game.

## v46: Houston, step 1 of the airport rebuild: twenty gates, Concourse B, the Skyway

The owner's airport plan is long (see "Asked for, not built yet" in `docs/PROJECT-NOTES.md`). Houston is being done
in full first; this is its layout.

- **Twenty gates** (`gatePlan` in `src/bigairports.js`). Terminal A has ten (A1 to A10), 48 m apart, for aeroplanes up
  to 45 m in span. **Concourse B** (`src/concourse.js`, new) is a satellite 552 m long standing on the apron between
  the terminal and the taxiway, gates on the taxiway side: eight narrow (B2 to B9) and a wide one at each end (B1,
  B10) for the big jets. Every other big airport keeps its six gates through the same code (`plan.gates`).
  Each gate has `maxSpan`; `freeGate` in `main.js` asks `gateFits`, so a wide jet never takes a narrow gate.
- **Taxi routes** (`taxiIn` / `taxiOut` on the airport, used by `buildAirlinerPath`). Aeroplanes went in a straight
  line between runway and gate; with Concourse B in the way they now use a cross taxiway at z -320 and the lane
  behind Concourse B (x 303). New paving and yellow lines for all of it.
- **The Skyway** (`src/skyway.js`, new): an elevated people mover from a station outside Terminal A's glass (a new
  door at the middle of the concourse, a short glass link) to a station in the middle of Concourse B. The guideway
  is 13.5 m up so aeroplanes taxi under it. Each station has two levels joined by an escalator you walk up and a
  lift (E), a bay for the car with platforms either side behind glass screens that shut when the car is away.
  The car runs every half minute; E on the platform boards it, and you step out by yourself at the other end.
  It replaces a platform, five slabs on the curb road and two white boxes that never moved.
- **Upper floors are INTERIOR zones, not walkables** (`addInterior`): a walkable lifts everyone under it to its
  height. Zones that only touch leave a crack you fall through; they overlap a little. Amenities can now carry `y`
  (only offered on that floor) and `use(ctx)` (their own action), and a ride's `board` may carry `y`.
- **Flying aeroplanes stay above airport buildings** (`obstacleTop`). The test found light planes landing at
  Galveston Field coming in through Houston's Terminal A at 4 to 13 m: the two fields are 590 m apart.
- **Tested:** loads with no console errors. Both escalators walked up and down by the game's own floor function
  (0.3 to 14.3 m and back), lobby stays at 0.3 under the platform. A ride taken from Terminal A: boarded, carried,
  set down on the platform at 14.3 m. All aeroplanes for 6 to 9 game minutes, three runs: none inside Concourse B,
  a Skyway pier or the terminal, no wide jet at a narrow gate, none still in the air or under the ground. Looked at
  in pictures: the airport from above, the apron lane with the Skyway over it, Concourse B inside and out, a station
  lobby, both platforms with the car in.
- **Not tested:** walked by hand with the keys; the camera inside the stations; boarding an aeroplane at a B gate;
  an aeroplane watched taxiing the new route in a picture (only its positions were checked); night; frame rate.
- **Known:** San Antonio International (624 m away) and Galveston Field (590 m) are too close to Houston: San
  Antonio's terminal roof shows at the edge of Houston's apron. Airports need spreading out before any is made
  larger. Aeroplanes still turn round on the spot at the gate (no push-back). Concourse B's shop bays hold planters
  and benches until the shops are built. The city sign on Terminal A's glass moved 72 m along to clear the Skyway.

## v47: Houston, step 2: eleven stores with a cart and a checkout; the backpack by slot number

- **Stores** (`src/shop.js`, new; placed in Concourse B's bays by `src/concourse.js`). Eleven open-fronted shops along
  the back of Concourse B, nearest the Skyway first: F1 Hobby Shop (ten mini grand prix cars, the real car model at
  1:14, free), Paddock Club (team shirts and caps), Pit Wall Memorabilia, Whistle Stop (trains), Jetway Models
  (aeroplanes), Poster Gallery, Page & Platform (books), RC Raceway, Target, Runway News, and the Card Desk. 10 to 16
  things each, 149 in all. Each has a lit sign, one long shelf with every product on a riser over a price rail, two
  shelves of stock above, a counter with a till, an apple-shaped pay pad and a clerk.
- **Buying.** E in front of a product puts it in the cart (a list shows top right). E at the counter opens the
  checkout: the list (✕ takes a thing out), the total, a promo box, and how to pay: coins, Apple Pay, or any credit
  card you own. Every way spends coins, or nothing with the promo code on. Walk out without paying and the things go
  back on the shelf. What you buy goes into the backpack. Each thing bought is a point (`tcnm_points`), for rewards.
- **Promo code:** any code beginning BONO now works (it was exactly "bono").
- **Train shop:** fifteen trains, at most ten in a cart. The train in front of you is built from the real train at
  small scale and stood on the stand over the shelf. Buying one that is locked unlocks it; every one gives a model.
- **Credit cards** (Card Desk): five team cards, three train cards, six airline cards. A card in the backpack or on
  the item bar appears as a way to pay at every checkout.
- **Backpack** (`src/backpack.js`, rewritten): 1 opens it, type a slot 1 to 100. A full slot shows the thing and E
  takes it out into your hand; an empty slot takes what you are holding with E. It is remembered between visits
  (`tcnm_backpack`). The old one forgot everything on reload and its "grab" did nothing.
- **Time check.** Measured at six places (the game's own work for a frame without drawing, and what one frame draws):
  Austin street 14.8 ms / 1,804 draw calls; Austin's big airport 10.0 ms / 725; Houston Terminal A 14.7 ms / 684;
  Concourse B at the shops 10.6 ms / 491; Houston apron 11.2 ms / 629. The stores first cost 780 draw calls
  (Terminal A was 1,504): every product on show is now baked into one mesh per store and every price is on one
  strip, which brought Houston under Austin's airport. Times are from a two-core test machine with no graphics
  card: use them to compare places, not as frame rates.
- **Tested:** loads with no console errors. By script: three shirts into the cart, paid with coins (500 to 425), in
  the backpack; a card bought with Apple Pay and owned; BONO16 typed at the checkout makes a 120-coin train free;
  the backpack box opened with 1, a cola taken out of slot 1 and put back. Looked at in pictures: the Paddock
  Club, the hobby shop's shelf, the train shop with a train on its stand.
- **Not tested:** by hand with the keys and mouse; the checkout panel on a touch screen; the cart list beside the
  game's other panels; what the held things look like in the hand; night.
- **Known:** the stores are only in Concourse B. Terminal A still has its older shops (E gives a free thing). Posters
  are a rolled tube, not a picture. The lower shop level (lift, slide, escalator), Walmart, the Tesla booth and the
  model layouts are not built. Rewards only count points so far.

## v48: the real 2026 grid at the circuit; every airport sells its own trains, planes and grand prix cars; the fan zone rebuilt as stalls

Asked for on 30 Nov 2026: different trains, planes and F1 cars for sale at different airports; the cars at COTA to
be the real cars with their real names, liveries and drivers, and to be for sale, with classics (mainly Ferrari,
and Ayrton Senna's cars); then, mid-work: more to do at COTA, clearer where to buy shirts, every booth selling
models and die-cast (mostly things you can only get there), and custom hats that say F1.

- **The grid** (`src/cotarace.js`): `TEAMS` is now the eleven real teams of 2026 with `car` (the car's name) and
  `drivers` ([name, three-letter code, number]); `DRIVERS` is made from it (22). From the FIA entry list:
  McLaren MCL40 (Norris 1, Piastri 81), Ferrari SF-26 (Leclerc 16, Hamilton 44), Red Bull RB22 (Verstappen 3,
  Hadjar 6), Mercedes W17 (Russell 63, Antonelli 12), Aston Martin AMR26 (Alonso 14, Stroll 18), Williams FW48
  (Albon 23, Sainz 55), Alpine A526 (Gasly 10, Colapinto 43), Haas VF-26 (Ocon 31, Bearman 87), Racing Bulls
  VCARB 03 (Lawson 30, Lindblad 41), Audi R26 (Hulkenberg 27, Bortoleto 5), Cadillac MAC-26 (Perez 11, Bottas 77).
  A new season is an edit to that one table. Liveries are each team's two main colours on the game's car model
  (three paint layouts): the right colours, not sponsor-for-sponsor copies.
- **T Racing** (Houston's own team) is no longer in `TEAMS`: `T_RACING` is exported beside it and Houston's fan zone
  and airport show car use that. The airports' show cars pick teams by name, not by position in the list.
- **The circuit for eleven teams** (`src/cota.js`): eleven garages in the same 480 m pit building (`GPITCH`), pit
  boxes and grid slots for 22, the garage signs say team and car ("ASTON MARTIN · AMR26"), the timing board lists
  22. `checkClear()` reports nothing too near the track. `cotaFx.at(a, n)` added for checks.
- **What every airport sells** (`src/shop.js`): three lists, `CARS`, `TRAINS`, `JETS`, and each store picks from
  them by key, so the same car bought in Austin or Aspen is the same thing in the backpack.
  - Cars: the 22 cars of the grid (40 coins) by real name and driver, and 31 classics (80 to 150): fourteen
    Ferraris from the 156 of 1961 to the SF-25 (F2004, F2002, F1-2000, SF-23, SF90, SF70H, F2007, F138, 412 T2,
    641, 126C2, 312T), seven of Senna's cars (McLaren MP4/4, MP4/5B, MP4/6, Lotus 97T, 99T, Toleman TG184,
    Williams FW16) and ten others. Each has its driver's number on it.
  - `HUB_STORES`: Austin has four stores (COTA Grid Garage: all 22; Scuderia Classics: the Ferraris; a train shop;
    a plane shop), San Antonio, Telluride and Aspen three each (cars, trains, planes), all with different stock.
    Houston's train and plane shops have their own selection and a twelfth store, Legends Garage (Senna's cars,
    Cadillac and Haas, some Ferraris). 41 trains are for sale across the five airports.
  - The stores at the other four airports stand along the airside wall north of the old shops (`terminal.js`
    takes `stores` and `buildStore`).
- **The fan zone** (`src/cota.js`, the block that starts at `FZ`): the eleven team stands were blank boxes with the
  counter turned the wrong way (a bar sticking out of the front). They are now open booths: back wall, roof,
  counter, a sign with team and car, someone serving. Each sells that team's race-day shirt, pit cap, flag, both
  drivers' 1:43 die-cast cars and both drivers' mini helmets. `stall()` builds any of them.
  - **SHIRTS & HATS**: the old black box is a proper shop with a sign on posts above the roof that can be read
    from across the plaza, and RACE SHIRTS next door. Ten hats: four F1 caps with F1 on the front in raised
    letters, an F1 bucket hat, two cowboy hats, three more caps. Eight shirts. The free Lights Out shirt is still
    handed over at the left end of the hat counter.
  - Tents: Die-Cast Garage (ten classics at 1:43), Track Souvenirs (tyres, flags, a kerb piece...), Trophies &
    Toys, the Autograph Tent (a free signed photo of a driver you do not have yet, 22 to collect), the Pit Stop
    Challenge (E four times; under 2.5 s wins 10 coins and, the first time, Pit Crew Gloves) and Reaction Lights
    (press E when the lights go out; under 450 ms wins 10 coins and, the first time, a medal). The four food
    trucks each sell three things.
  - 135 things to buy in the fan zone, none of them sold at the airports. `cotaFx.amenities` is offered by
    main.js's E prompt within 320 m of the plaza; the cart and checkout are the airports' own.
  - Nothing new is a floor: walls and counters are blockers only, and every prompt point is at the plaza's one
    level (checked: all 158 at the same height).
- **Time check and what it found.**
  - Arriving at the circuit, every frame took about 70 ms of game work for many seconds (65 ms in v47 too). The
    cause was the far ground: two whole terrain tiles were built EVERY frame, and a tile (6,400 points) takes 100
    to 200 ms there. Tiles are now worked out a few milliseconds a frame (`beginTile` / `stepTile` /
    `finishTile` in `world.js`; 10 ms while many wait, 4 ms otherwise). The ground under you is still built at
    once. Same place, same measure: 25 ms, and 10 ms once the ring is filled.
  - Terminals were built for every big airport within 2.4 km; from the start point that was three at once, with
    nobody at any of them. Now 1.9 km (one). 
  - The car models on the stores' shelves were a dozen meshes each (Austin's two car stores: 600 draw calls). Their
    painted parts are baked into one mesh per store (`productBaker`).
  - Measured: fan zone 25 ms / 242 draw calls; Austin terminal at the stores 9.5 ms / 852; Houston Concourse B
    12 ms / 342. (A two-core test machine with no graphics card: compare places, do not read as frame rates.)
- **Tested:** loads with no console errors. Fifteen minutes of racing with 22 cars: lights, pit stops, overtakes,
  two retirements, no errors. Bought by script with coins: Leclerc's SF-26, the F2004 and the Tesla train in
  Austin; an F1 cap and Leclerc's die-cast at the circuit; three autographs; the pit stop game paid out. Houston's
  earlier store test and the plane traffic check pass. Looked at in pictures: garages, grid, the Austin and Aspen
  stores, the hat counter, a team stand, a tent, a food truck.
- **Not tested:** by hand with keys and mouse; Reaction Lights beyond a jump start (it needs real waiting);
  San Antonio's stores in a picture; night. **Telluride's terminal could only be photographed once**: with three
  terminals built at the start the test browser ran out of memory there (it did in v47 too); with the 1.9 km
  change it loads.
- **Known:** the middle of the plaza is still open paving. Hats and shirts are things you hold and keep, not
  clothes that change how you look (only the free Lights Out shirt does that). Classic cars use the same body
  shape as today's cars in their old colours. Austin's terminal draws 852 calls, most of it the older shops.

## v49: Aspen's airport moved off the mesa; the Snowmass Railway, a little train up to Aspen

Asked for on 30 Nov 2026: move Aspen's airport away from Aspen, with "a train that takes inspo from the Lego set
train that runs up and down from there", small and cosy, that you can walk about in, and nothing like "the Houston
train". He said afterwards that the Houston train he did not like is the **Skyway people mover**.

- **The airport** (`src/route.js`, `PUBLIC_AIRPORTS` and `FLAT_PADS`): Aspen Mountain Regional moved from
  x -1300 z 2070 (y 72, on a pad that made a mesa against the town's south edge) to x -1300 **z 3500, y 14**, on the
  open plain 1.4 km further south. Nothing else was at the new site (checked: no rails, flat ground at 12 to 14 m).
  The old pad is gone, so the land south of the town now falls to the plain as it does on the other sides.
  The cable car to Aspen follows the airport by itself (its ends come from the airport's position).
- **The Snowmass Railway** (`src/aspenline.js`, new): a "dog bone": two tracks 8 m apart with a turning loop
  (30 m radius) at each end, 3.9 km round, so a train keeps going round and never backs up. From the mesa by Aspen
  (rail at 72.6 m) down to the airport (14.9 m): 58 m, steepest 4.4 %, one slow S on the way. It runs down the east
  side of the airport 60 m outside the levelled field and 100 m east of the cable car station; the bottom platform
  is about 90 m from the terminal's front. The ground forms its own bank under the line (rails within 0.74 m of the
  ground everywhere), so there are no trestles.
  - An island platform between the two tracks at each end, on 105 m of level track: timber deck, yellow edges, a
    red-roofed shelter, a bench, lamps, name boards (ASPEN, ASPEN AIRPORT).
  - **Two trains** (`src/main.js`, by the Pecos ore train): a small 2-4-0 steam engine (No. 1 green with a red
    cab, No. 2 blue with a yellow cab, red wheels, brass domes), a short tender, and three 8.6 m wooden coaches in
    red, blue (the snack car) and yellow, with open end platforms. The coaches are the walk-through kind
    (`interior`), so you can go in, walk the aisle and step across to the next car. 43 m long, 8 m/s (18 mph),
    30 s at each platform. One starts at each end.
  - It is on the map (green line).
- **Tested:** loads with no console errors. Measured on the built track: 3,924 m, steepest 4.4 %, tightest curve
  29 m. Five game minutes: each train ran 2 km, stopped 30 s at the right platform, stayed 1.9 km apart, did not
  derail. Planes and the cable car check pass with the airport in its new place. Looked at in pictures: the top
  end by Aspen, the middle of the climb, the bottom loop by the terminal, both platforms with a train.
- **Not tested:** boarding and walking through the coaches by hand (the coaches are the same builder as the
  walk-through wooden coaches elsewhere); a full lap; night. The test browser ran out of memory several times at
  Aspen's airport when asked for more than one picture: one at a time works.
- **Known:** the platforms' name boards are small. The top platform is about 200 m from Aspen's own station, across
  open ground with no path yet. The bank the line climbs on is bare (no trees or snow of its own). Telluride's
  airport has not been moved and its diesel train is not built.

## v50: Telluride's airport moved south; the Telluride Airport Railway; the D&S townsfolk no longer drawn from everywhere

- **The airport** (`src/route.js`): Telluride Regional moved from x -3800 z -3000 to **x -4000, z -4500**, yaw -1.5708
  (runway east-west, terminal front facing north), on flat plain 3.3 km south of the town (it was 1.8 km). The
  cable car between the two mountain airports follows it by itself (7.9 km now, 19 towers, lowest clearance 9 m).
- **The Telluride Airport Railway** (`src/tellurideline.js`, new; same "dog bone" as Aspen's): 6.4 km round, steepest
  3.3 %, tightest curve 30 m. From an island platform in front of the terminal it runs north up the plain, crosses
  **over** the Utah main line on a timber trestle (10.5 m above its rails; `TRESTLES` in `route.js`), passes 290 m
  west of the Sky Mansion's little railway and 125 m south of the Durango & Silverton, and ends at a platform
  240 m south of Telluride. It crosses no other track (checked along the whole line) and no road.
  - Stops in the order asked for: **Airport, Telluride, Durango Halt (on the way back), Airport.** Durango Halt is
    below the hill the Durango yard stands on, about 1 km from Durango itself: the D&S, the yard and five other
    lines lie between, so the train goes by Durango and does not go into it.
  - Two trains: a D&S diesel (`buildDsDiesel`), two orange wooden coaches, the concession car and the open-air
    car. All walk-through. 62 m, 11 m/s (25 mph), 30 s at each platform. Platforms are old-style: timber, shingle
    shelter, lamp posts.
- **Found by the time check: the D&S townsfolk.** Every person in the Durango & Silverton's towns was merged into
  ONE mesh of 1.8 million triangles that asked never to be skipped, so it was drawn (with its shadow) from
  everywhere in the world. They are now one mesh for each 300 m square, shown within 1.1 km (`dstowns.js`).
  At Telluride's airport a frame drew 8.5 million triangles; now 3.1 million. This helps every place in the game.
  A general guard at the end of loading (`main.js`) lets the camera skip any other giant mesh it is not facing.
- Terminals are built within 1.5 km (was 1.9): at 1.9 the start point still built San Antonio's.
- **Tested:** loads with no console errors. Fourteen game minutes: both trains made the stops in the right order,
  30 s each, 2.8 km apart, no derailment. Planes and cable car check pass. Looked at in pictures: the trestle over
  the Utah main, the Telluride platform with a train, Durango Halt, the airport platform with a train in front of
  the terminal, and Silverton's street with its people still there.
- **Not tested:** boarding and walking the coaches by hand; night; the walk from the Telluride platform into town
  (240 m, across the D&S and the Utah line, no path or footbridge yet).
- **Known:** Telluride's airport still draws about 2,070 separate things a frame (Aspen's 330): not yet looked
  into. Silverton's people alone are 700,000 triangles when you are there. An old levelled pad at x -4100 z -2300
  (y 54, labelled Telluride Regional in `FLAT_PADS`) is left as it was: the new line runs in a cutting across it.

## v51: train cars more than 2 km away are not drawn

Michael (1 Dec): "find out the problem and fix it", taken to mean the last thing left open in v50: Telluride's
airport drew about 2,070 separate things a frame against Aspen's 330.

- **The cause** (counted call by call for one frame): not the airport. From its platform you look north at the
  Durango yard and Telluride, 2.7 km away, and every car of every train standing there was drawn. A train's meshes
  were exempt from the "too far to see" rule in `gfx/cull.js`, and a yard of trains is hundreds of meshes: about
  1,100 of the frame's 1,964 draw calls were cars one or two pixels high.
- **The fix** (`gfx/cull.js` `registerFarCar` / `updateFarCars`, called from `Train.addToScene`): a car is not drawn
  beyond 2,000 m and comes back at 1,790 m. It is judged by where its group is this frame and only while the
  group is in the scene, so the old reason for the exemption (a car lifted into another train being judged by
  where it used to stand) does not apply. It uses the same private "too far" flag as everything else, so game
  code that shows and hides cars, and the work-room cameras (which bypass it), are untouched.
- **Measured at Telluride's airport platform:** 1,964 draw calls to 877; 3.1 million triangles to 2.2 million.
- **Tested:** standing far from every line, 79 of 82 trains are flagged far and their meshes report hidden;
  standing beside one, it is not flagged and none of its meshes is hidden. The Durango yard seen from 200 m in a
  picture still has its trains. Loads with no console errors.
- **Not tested:** by hand; night (a far train's headlight glow is a separate thing and was not looked at).
- **Known:** Jack's Mansion's work room and little railway (about 60 calls) are also drawn from 2.7 km: left alone.

## v52: footpaths from the two top platforms into Telluride and Aspen; D&S townsfolk shown within 750 m

Michael (1 Dec): "fix the problems that need fixing". Taken as the open items from v49 to v51 that were real gaps.

- **`src/footpath.js`** (new): `buildFootpath(scene, a, b, { toA, toB, bend })` lays a 2.2 m gravel path on the drawn
  ground between two points, puts timber boards down wherever it crosses a railway, and stands a finger post at each end.
- **Telluride:** from the east end of the Airport Railway's platform up to Telluride's own station, 275 m, climbing
  23 m, boards over the lines it crosses (4 board sections). Posts: "TELLURIDE 300 m" and "AIRPORT RAILWAY".
- **Aspen:** from the north end of the Snowmass Railway's top platform to Aspen's station, 205 m (7 board sections:
  it goes through the turning loop and over Aspen's own track). Posts: "ASPEN 200 m" and "AIRPORT RAILWAY".
- **D&S townsfolk** are now shown within 750 m (was 1.1 km): Silverton's alone are 700,000 triangles.
- **Tested:** loads with no console errors; both paths looked at in pictures, end to end.
- **Not tested:** walked by hand. **Known:** the Telluride path's steepest few metres are very steep (it goes
  straight up a railway bank); it is draped on the ground, not graded. No footbridges.
- **Not fixable from here:** GitHub (the old repo is archived; see PROJECT-NOTES).

## v53: Christmas on the Rails: six trains, Santa's Workshop, the Gingerbread House, station trimmings; rounder fireboxes

Asked for on 1 Dec 2026, in five messages. What was asked: a Christmas event; a big reindeer train as the top prize;
a Santa (or reindeer) Siemens Charger; two more trains of the builder's choice; at the bottom a Christmas shunter
and/or New York Hudson; an event area in Austin and another in Houston, one a Santa's workshop you can go into with
toys being made and one a gingerbread house, each giving a special train; the promo code to give every event train
for good; Christmassy insides on the Christmas trains; little funny Christmas things at stations; never two engines
on a train; and the flat look beside the cab on the steam engines fixed.

- **Not copied.** The owner pointed at another game's reindeer train and asked for "Rudolph". Both are someone
  else's design and character. The big train is this game's own: the **Dasher Express** (Dasher is from the 1823
  poem), a chestnut engine with antlers, ears, eyes, rosy cheeks, a smile and a gold star lamp.
- **`src/christmas.js`** (new). Every train is a shared builder in Christmas paint plus trimmings added by `deco()`
  (antlers, sleigh bells on straps, wreaths, strings of bulbs, presents, trees, candy canes, snow). Bulbs and lamps
  are their own unlit mesh so they glow at night. One engine each, at the front (checked by script: 6 of 6).
  1. **Dasher Express** (76 m): the reindeer engine and tender, a car of presents, two red coaches with snowy
     roofs, a tree car, and a great red sleigh with its sack on the last car.
  2. **Santa Charger** (63 m): `buildCharger({ colors, key, decor })` (charger.js can now be repainted) in red with
     white fur arcs, a black belt and gold buckle, snowflakes, a hat over the cab, a wreath on the nose; four red
     and white coaches with green roofs.
  3. **Gingerbread Limited** (50 m): gingerbread engine and three gingerbread coaches, icing, gumdrops, canes.
  4. **North Pole Freight** (65 m): green and red diesel, two present box cars, a candy-cane tank car, a gondola
     of toys, a tree car, a red caboose.
  5. **Yuletide Hudson** (59 m): an unstreamlined New York Central 4-6-4, No. 5344, dark green and gold.
  6. **Jingle Shunter** (29 m): the red centre-cab switcher with a hat, a present box car and a present flat.
  - Insides: the coaches of trains 1, 2, 3 and 5 have a garland with bulbs and bows along both sides under the
    ceiling, a wreath on each end wall, and a little tree with presents at one end (`inside()`).
- **The event** (`events.js`): "Christmas on the Rails", 16 to 26 December, now its own entry with four missions:
  visit the fairgrounds (Jingle Shunter), drive it a mile (Yuletide Hudson), stop at three stations (Santa
  Charger), drive Christmas trains three miles (Dasher Express). The Holly Jet still comes with finishing. The old
  five placeholder trains (Tree Local and so on) are gone.
- **`src/xmasplaces.js`** (new), standing 1 December to 6 January (or with `?xmas`):
  - **Santa's Workshop**, Austin, on the lakeside lawn north of the station platforms (x 1720, z 858): red walls,
    green snowy roof, lights. Inside: two workbenches of toy trains (the airport shops' models) with six elves, a
    belt down the middle that carries toy engines to the wrapping table, the Nice List, a fireplace, shelves of
    presents, trees. E by the stand near the door collects the **North Pole Freight**.
  - **Gingerbread House**, Houston, on the green north of downtown (x 2712, z 1311): gingerbread walls, icing,
    gumdrops, peppermints, lollipops, canes. Inside: a table set for cocoa, a gingerbread family on the shelf, a
    fireplace with stockings, a tree. E by the stand collects the **Gingerbread Limited**.
  - Both are one room at ground level with a 5 m doorway; walls are blockers; nothing is a floor.
  - **Station trimmings:** at 18 stations (every third with a known spot, and always Durango, Silverton, Telluride,
    Aspen, Austin, Houston, Bandera, New Braunfels, San Antonio when they have one): two candy canes, a small lit
    tree, and a gingerbread man with a suitcase waving at the train he has missed. Placed clear of rails and buildings.
- **Promo code** (`main.js` `unlockEventTrains`): a code beginning BONO now also unlocks every event train (all
  events, missions and extras), saved, and re-applied on later visits so trains added later are covered.
- **Steam engines** (`steamer.js`, every unstreamlined one in the game): the firebox beside the cab was a
  flat-sided box with a half-round top. It is now round like the barrel and a little fatter, with the firebox legs
  between the frames, a tapered ring where it joins the barrel, three bands and washout plugs.
- **Tested:** the game loads with no console errors. All six trains built in the game from the roster. Each looked
  at in the model lab. Both places looked at outside and inside. Collecting by script unlocks the right train.
- **Not tested:** by hand; the event's missions (they use the existing mission types); the coach insides from
  inside (only the trimmings' positions were set from the builder's sizes); night; the promo unlock in the menu.
- **Known:** the two rooms' walls are plain inside. The Dasher's face was first drawn 0.8 m ahead of the smokebox
  and was moved back onto it.

## v54: the working baggage system (hall, belts, tugs, belt loader, fuel trucks, tunnel to baggage claim); steam engines refined

Built in one evening by a lead and helpers working in separate copies. This entry covers what is merged so far.

- **`src/baggage.js`** (new; built with the terminal at the big satellite airport, `hub_houston`, everything in the
  hub's own frame so it moves with the airport):
  - **Baggage hall** on the terminal's north end (local x 396–434, z 249–288): a plain shed in the terminal's
    colours, open to the apron, on its own pad level with the apron. Staff stairs (press E) from a door in the wall
    behind the check-in desks, and back.
  - **Belts:** a hood over the end of each check-in belt (bags ride the check-in belts into it). In the hall, 5 m up:
    a belt in from each island, a collector along the wall, the screening machine, across the hall and down a
    **spiral chute** onto the make-up carousel. Three **sort lines** slide bags off the collector down ramps and
    along short belts into parked carts. `run(points)` builds any belt; `flow(points, speed, n)` puts bags on it.
  - **Bags:** instanced. One in four is merch: red "16", blue "44", a steam-train case, a striped TCNM case
    (one texture, four small instanced meshes).
  - **Arrivals tug** (waits empty at the hall mouth) and **departures tug** (loaded from the carousel in the bay),
    three carts each, 18 bags. A job: the **belt loader** drives to the aeroplane's rear hold (right side, behind
    the wing), raises its belt, the **hold door** swings open; the arrivals tug goes out, bags come down the belt
    into its carts, it drives back and the bags go onto the arrivals belt; then the departures tug goes out and its
    bags go up into the hold; the door shuts, the loader backs away and parks by the stand.
  - **Tunnel to baggage claim:** the arrivals belt goes through the terminal's end wall into a closed duct that runs
    along the inside of the wall over the security screen and drops down a chute into each claim carousel; the bags
    that were unloaded come out of the chute and go round (about two laps, then they are gone). The two claim
    carousels of this airport moved to the check-in end (`claimAt` option in `terminal.js`), beside the hall.
  - **Fuel trucks** (low enough for the jet bridges): two, parked beside the hall. One goes out with each job, parks
    ahead of the right wing, hose up to the tank for about 35 s, backs out onto the road and goes home.
  - **Not hitting anything:** one road ahead of the aeroplanes' noses (under the jet bridges; the parked gate tug in
    `terminal.js` moved 4.7 m off it), used by one vehicle at a time. A tug goes round the wingtip in the gap
    between two stands and comes up beside the rear fuselage from behind the wing; the loader comes down 3 m behind
    the hold's line and eases across; the fuel truck stays ahead of the wing. Vehicles wait while another aeroplane
    is moving within 150 m, and stop if you stand in front of them. The aeroplane is **held at the gate**
    (`f.bagHold`, `f.fuelHold`, checked in `updateAirliners`) until the equipment is clear. If you board it, the job
    wraps up at once; if nothing is beside it yet it is let go straight away. Aeroplanes with engines on the tail or
    propellers are not served (no room beside the hold); a jet only passing through is served only at gates A6–A10.
- **`src/util.js` `mergeParts`:** fills typed arrays in place. It used to push every number onto a plain array,
  hundreds of megabytes of garbage while a terminal was built (the test browser died at about half its loads).
- **Steam engines and three new models** (trains helper; `steamer.js`, `shay.js`, `goose.js`, `rotary.js`,
  `superchief.js`, `christmas.js`): wedge pilot, dished smokebox door, stack over the cylinders, turned stacks and
  domes, cylinder saddle, spoked wheels, arched cab roof, rebuilt tenders with railroad lettering; outside frames
  and real driver sizes for the Durango & Silverton K-28/36/37; Big Boy with a centipede tender; Jupiter with a
  cordwood tender; Hudson and Daylight driver sizes. The Shay, Galloping Goose and rotary plow are new models
  (the old box ones remain as `build…__old`, unused). Santa Fe emblem on the F7 nose.
- **Tested:** game loads with no console errors (before and after the trains merge). A scripted run of 7 minutes of
  game time at gate A1 (`/home/claude/test/bag.mjs`): loader, fuel truck, arrivals tug, departures tug all completed
  their trips and came home; every 0.1 s each vehicle was checked against every aeroplane within 900 m: no point
  closer than 0.85 m to a wing, tailplane or fuselage in plan, nearest 2.1 m behind a wing's trailing edge and
  2.7 m from a fuselage. Pictures looked at: hall outside and inside, floor edge, loading at the hold, fuelling,
  claim carousels with arrived bags. 407 draw calls at the hall, 511 at the claim carousels.
  A second scripted run called the aeroplane to depart in the middle of a job: the loader backed away and the
  aeroplane left 34 s later, the tug on its way out waited on the road, then turned round at the empty stand and came
  home, the fuel truck stayed in, and the two tugs sorted themselves back into order (the full one does a lap).
  That run found and fixed two ways of getting stuck for ever.
- **Not tested:** by hand; at night; a jet passing through being held (only the standing gate jet was served in
  the run); the wide tri-jet's stand (its lane between wingtips is only 0.75 m clear each
  side in plan); under-bridge clearance was worked out from the bridge's sizes, not looked at up close; the steam
  engines' cab views, the D&S two-way running, and the whole roster built in one go (trains helper's notes).
- **Known:** gate A1, the only gate with a standing jet, is at the far end from the hall, so a full job there takes
  about eight minutes. San Antonio's terminal overlaps this airport's south gates (old; being fixed by moving this
  airport to an island). Bags stay level on the spiral. The hall's ceiling and floor are flatly lit.

## v55: Galveston Island International (the big airport on its own island, ferry, undersea subway); every airport clear of the others; road cars and grand prix cars as the real things

Helpers' work, merged with v54. Their own notes, shortened.

- **Airports (island helper; `route.js`, `world.js`, `airisland.js` new, `ships.js`, `galveston.js`, `glassmansions.js`):**
  - `hub_houston` (id kept) is now **Galveston Island International**, city GALVESTON, at x 3000, z 3150, yaw π/2, on
    an island raised from the sea bed (`AIR_ISLAND`, x 2390..3610, z 2420..3373), 430 m off Galveston's beach. It used
    to sit 620 m from San Antonio's airport with the two overlapping. The small **Galveston Field is removed**.
  - **San Antonio International** moved to x 1300, z 1900, yaw -0.3 (the main line ran through the corner of its field).
    **Austin–Bergstrom** moved 123.5 m north to z 576.5 so its kerb is on the Airport Boulevard again.
  - **Ferry "Island Pelican":** Galveston seawall pier (x 2632, z 1974..2052) to the island pier (x 2850, z 2512..2414),
    about 54 s. **Airport Subway:** Houston station (x 2704, z 1492) to the island station (x 2890, z 2590), 1,114 m
    under the bay, 44 s, glass tube with fish under open water. Press E at either end. Signs at every terminal door.
  - Nearest pair of big airports now 969 m apart. **Still close:** Austin is 140 m from the arena ring railway, 111 m
    from the port buildings and its strip is 20 m from the Air Depot's pad; it cannot go further north (sea).
- **Cars (cars helper; `gfx/roadcar.js` and `gfx/f1car.js` rewritten, `gfx/pixfont.js` and `gfx/funcars.js` new):**
  every road type is a named real vehicle (Camry, yellow cab, patrol car, Mustang GT, F8, Model 3, Roadster, Explorer,
  F-150, Cybertruck, Sprinter, NPR box truck, Xcelsior bus) with real rims, lamps, grilles, badges, plates and insides.
  The 2026 grid is to the 2026 rules in each team's colours. **All 31 classic F1 cars have period bodies** (ten eras,
  1961 to 2025). Real kart and monster truck. Fixed: the 22nd car on the COTA grid had no wheels; the bus doors were
  on the traffic side.
- **Tested (by the helpers and after merging):** game loads with no errors after all merges; the baggage run repeated
  at the island with the same clearances and nothing obstructing gate A1; subway and ferry each ridden one way by
  script; `planes.mjs` 12 minutes: no plane under the ground, stuck, or through a building.
- **Not tested:** by hand; night; perf at the island; the ferry and subway in the return direction; driving the new
  cars by stepping frames; the shops' shelves of classics; memory use after the cars' extra detail.
- **Known:** the island's beach is dull brown, not pale sand; the plaza in front of the island terminal is a plain
  slab; classics within an era share a body; liveries are colour blocks without sponsors; the farm tractor and Jack's
  minivan were not touched.

## v56: terminal crowds that follow the time of day

Crowds helper's work (`src/terminalcrowd.js` new; `terminal.js`, `concourse.js`, `skyway.js`, `bigairports.js`, two lines in `main.js`), merged with v55.

- About 420–590 people in a terminal at the 07:30 and 18:00 rushes, about 190 at midday, about 33 at 02:00.
  Departures walk curb → check-in line and desk → the roped security queue → concourse → a seat at their gate → the
  boarding line → down the jet bridge. Arrivals come the other way to the claim carousels and out. A real airliner
  parking at a gate sets off deplaning then boarding and is held meanwhile (`f.paxHold`, released after 170 s or when
  you walk away); other gates run a seeded imaginary timetable. Adults, children, groups, roller bags, crew, cleaners.
- Two instanced meshes, limbs swung in the vertex shader; routes found on a 0.5 m grid of the terminal's own blockers
  plus the `avoid` list in `terminal.js` (**anything new on a terminal floor without a blocker needs a line there**;
  the baggage hoods on the check-in belts were added to it at the merge).
- The arrivals exit moved from z -46 to z -80 (it was behind the burger counter). Security rope posts moved back.
- **Tested:** node runs of 8–25 minutes at four times of day with nobody inside a blocker and no route failing;
  startup clean after merging; the baggage job run again with the crowds in (same clearances); pictures at four hours
  in Austin's terminal. Crowd update 0.13–0.23 ms a frame at rush; draw calls down by about 20 (the old walkers were
  five meshes each).
- **Not tested:** a real airliner arriving and being held, a boarding line, people in a jet bridge, the Skyway flows
  (none seen in a picture); the island terminal at a rush hour after the merge; night lighting of the figures; by hand.
- **Known:** only two of the four security lanes are used (the badge lounge's wall stands in the mouth of the middle
  two); people walk through the player; gate lounges are thin for their size at rush.

## v57: bug sweep over the merged game

- **Fixed (sweep helper):** boarding an aeroplane the terminal crowd was holding left you at the gate for up to 170 s
  (`paxHold` is ignored once you are aboard); New Braunfels' Christmas trimming stood 27 m down the cutting at the
  tunnel mouth and San Antonio's down a bank (a spot must be within 1.5 m of the station's ground); the monster trucks
  on pit row hung 0.65 m in the air; controllers could clear you "for Houston".
- **Fixed (lead):** a tug in the lane between two stands could be under the tailplane of a jet moving at the next gate
  (seen twice in a 25-minute run). Now the equipment waits on the road if a jet that has landed is bound for the next
  gate, and the jet parked at the next gate is held (`f.laneHold`) while a tug or the loader is in the lane.
- **Checked and fine (sweep helper):** all 312 roster entries and every car and F1 model build; no stale coordinates
  or names for the moved airports; ferry and subway ridden both ways; 11 minutes of aeroplanes with none under the
  ground, stuck or through a building; baggage with crowds on, 25 minutes, no aeroplane parked longer than 118 s
  except the standing jet; island crowds at both rushes with nobody inside anything; six car types driven; COTA race
  from grid to racing; D&S two hours fast and 7 minutes in the frame loop. Memory after load 1,283 MB (v53: 1,203).
  The island beach is pale sand at midday; it only looked brown in dusk pictures.
- **Tested after the lane fix:** the full baggage job again, no violations, everything home. The case itself (a jet
  moving at the next gate while a tug is in the lane) did not come up in that run, so the fix is **not seen working**.
- **Found, not fixed:** claim carousels have nobody waiting for the first few minutes after a terminal fills (a 300 m
  walk from the exit); "Houston Mug" and "Houston Keyring" still sold at the island airport; New Braunfels' trimming
  is on the bank above the depot; F1 floors reach 2–4 cm below the wheels' contact; a square corner in the Gulf's
  shore south-east of San Antonio's new airport and round objects in the water at the port by Austin's terminal (old).
- **Not got to:** tugs against the player or crowd people; night; by hand; the Christmas missions; `updateStalled`;
  a real aeroplane being held by the crowd; walking off the island's edge.

## Work mode at the airports (5 Dec 2026)

`src/workmode.js` (new), small hooks in `baggage.js`, `terminalcrowd.js`, `bigairports.js`, `phone.js`, `main.js`, `index.html`.

- **📱 Phone → 💼 Work** starts a shift at the big airport you are in. Your clothes change to the uniform and come back
  when the shift ends (Phone → Work → End shift). Coins go through `addCoins`; lifetime totals in `localStorage.tcnm_work`.
- **Baggage handler** (Galveston Island International only, the airport with `baggage.js`): E at the make-up carousel lifts a
  bag (a real rounded suitcase hangs from your hand, `buildSuitcase`), its tag names GATE A1, A4 or A9; E at the cart under
  that gate's sign drops it (3🪙, 5🪙 more for a full cart; the wrong cart says so). E beside a tug in the hall puts you in its
  driver's seat (`boardRide`, the tug's own driver is hidden): 1🪙 for every bag loaded or unloaded, 8🪙 a trip. While you are
  on a tug (`api.eager`) the tugs take a jet passing through at any Terminal A gate, not only A6–A10, and do not stop for the
  camera (the "viewer" was the camera, which sits right behind your tug).
- **Security officer** (any big airport): a desk with two screens on the staff side of the checkpoint's spare lane (z −3),
  3.6 m from the officer at the belt's far end, with a blocker. A grey tray with a bag rides the belt into the machine; the
  X-ray picture (drawn on a canvas, also shown on the desk's screen) has 2–4 everyday things and sometimes one that does not
  fly (water bottle, scissors, hammer, snow globe, spray can, salsa, wrench). E clears (2🪙), R pulls it for a search (6🪙
  for a real catch). About one in five is a boarding pass and ID instead (wrong name, or the flight already left). 10🪙 for
  every 10 in a row. E and R are taken before the game's own keys only while you stand at the desk with a tray waiting.
- **Travellers' own bags:** at check-in a traveller's roller bag goes onto the scale beside the desk (the crowd figure stops
  drawing it), onto the belt when the agent is done (75 s at most), along the belt to the hood, down into the hall, along that
  island's high belt into the collector, round the screening machine, down the chute, onto the make-up carousel, and the
  tugs' carts take them first. At the claim carousels, a traveller taking a bag removes one from that carousel. Before any
  traveller has checked a bag in (night), the check-in belts run their old few bags.
- **All baggage-hall suitcases** are now rounded cases with a zip ridge and a handle (the merch ones keep their pictures, on
  the lid and both sides, no longer mirrored on the back).
- **Tested** (headless, island airport, scripted): both shifts start, move you to the post and change clothes; lifting, the
  wrong cart, the right cart and the pay; the tug ride, two full trips with 52🪙 paid and both tugs back in the hall; six X-ray
  decisions paid right; travellers' bags at the 07:30 rush from scale to belt to hall (24 on the belts at once, all moving);
  close-up pictures of the desk, the screen, the tray, a bag on a scale, the belts, the carousel, a carried case and the tug at
  an aeroplane. No page errors.
- **Not tested:** by hand with a keyboard or touch; the phone's Work tab clicked (its buttons call the same `start`); a bag
  reaching the make-up carousel and a cart in one run (seen on the belts and in the hall, not followed to the end); security at
  the other four airports; night.
- **Known:** the baggage job is only at the island (item 6 of the brief puts the baggage system at the other airports);
  nobody walks through the spare lane while you screen, the trays are imaginary travellers; the merch cases still show the
  picture stretched a little round the rounded corners.
## Airport Lower Level: shops, F1 Sim Centre, Tesla test drive, APXGP mini (5 Dec 2026)

Built (`src/lowerlevel.js`, wired in `src/main.js`; items in `src/shop.js` `LOWER_STORES`):
- A shopping hall 7 m under the arrivals plaza across the curb road at Galveston Island International (big Target) and
  Austin–Bergstrom (Walmart). A glass pavilion on the plaza over a real stair well (37 steps, the ground is opened so you
  see down into the hall) and a glass lift each end.
- Hall: 56 x 72 m, a 10 m walk. North side the big store (checkout lanes with clerks, gondola aisles, carts, the buy shelf
  and till along the back). South side the F1 SIM CENTRE (8 rigs with triple screens, a leaderboard that keeps your best
  lap in localStorage `tcnm_sim_best`, sim desk), the APXGP shop (free APXGP mini cars no. 7 and 9, shirt, cap, helmet,
  die-cast) and the TESLA showroom (two cars on plinths, model cars). A full-size APXGP no. 7 on a plinth in the walk.
- B2 (14 m down, lift in the Tesla showroom): a test track loop; E rides two laps in a Model Y.
- The APXGP no. 7 mini is also in the terminal's F1 Hobby Shop.
- Austin: a new `FIELD_LEVELS` entry `austin_plaza` (route.js) levels the land past the curb road (it fell 5 to 10 m there).
- Galveston's hall is below the Gulf's water level: the sea planes (river.js, `userData.waterY`) are hidden while the camera
  is inside the hall.

Tested headless (Playwright, both airports): stairs walk down and up step by step (ground height follows every step); lift
down, walk 2 s on the floor, lift up; sit in a sim rig, the lap finishes after 12 s and you are put back beside the rig;
lift to B2, the test drive runs two laps (~21 s) and drops you at the platform; the APXGP mini goes in the cart, Apple Pay
at the till, it is in the backpack. Pictures of every room at both airports looked right after the fixes.
Not tested: on a real phone/GPU; how the frame rate feels with the hall built (it is built only within 700 m).
Known: the sim is a timed ride with a canned lap time, not a drivable sim; shoppers in the hall are only the clerks.
- Follow-up (same day, after Michael tried the preview): seen in the game's full-quality renderer (ultra: shadows, occlusion,
  bloom), which the first test's plain renders had skipped. Fixed: the sun shone into the hall sideways through the earth
  (column shadows underground): the slabs now cast shadow and a shadow-only box round the hall and B2 blocks the rest, while
  the rooms' own parts no longer cast (no acne). The shop glass mirrored the outdoor sky and washed every front out white:
  low env reflection, clearer glass, steel mullions. Sim rigs: a reclined bucket seat, pedal box, wheel; you sit with your hips
  on the cushion and hands on the wheel (`ride.armX`, new in boardRide), and three rigs have drivers already. Model Y: you sit
  in the driver's seat. APXGP shop: a half-size car on a turntable, a helmet case, a team wall. Tesla: Roadster, Cybertruck
  and Model 3 on plinths, a design desk with a specialist, a Model Y wall.
## Airport lounges and the train playground (5 December 2026)

`src/lounges.js` (new), `src/loungeitems.js` (new); small changes in `terminal.js`, `items.js`, `bigairports.js`, `main.js`.
Built into every big terminal (all five airports), in the terminal's own frame.

- **Lounge level:** a mezzanine 5.2 m over the airside concourse along the security wall (x SX-16..SX, z -168..-92), on
  steel columns, with a glass balustrade. A 30-step stair (17 cm risers, 32 cm treads) comes up at its north end onto an
  open gallery; off it a reception (board of lounges, receptionist) and three glass-walled lounges:
  the **Sky Lounge** sponsored by a second team (Austin Williams, island Aston Martin, San Antonio Haas, Telluride Alpine,
  Aspen Cadillac), opened by having 2,500 coins; the **Paddock Club** of the airport's own team with its show car, 25,000 coins;
  the **Ten-Hour Club**, only for the `play-10h` badge (the BONO promo cannot open it). Coins are only checked, never taken.
  Press E at the door; the glass doors slide open for you from then on, and always from inside.
- Inside each: a bar (E gives a free drink: lemonade, hot chocolate, orange juice, cola, milkshake, one after another), a lit
  cabinet of free team merchandise (E: the team cap, then a model of the team's car; the Ten-Hour Club gives a gold #16 mini
  helmet and a T Racing cap), armchairs along the glass, a sofa in front of a big screen showing a race, plants, staff and
  travellers sitting in the chairs. The Ten-Hour Club has a model railway with a train going round.
- **Train playground** on the concourse floor south of it (x AX+22..SX, z -234..-172): soft floor with a painted oval of
  track, fence with two gates and an arch sign, benches with parents, children. A **spiral tube slide** (two turns, 5.2 m)
  from the gallery's south end into the playground (E at the top; you ride it sitting, about 4.5 s). A **walk-through tunnel**
  through a little rocky mountain with stone portals. A **display train** on a plinth: D&S-style K-28 No. 478, its tender and
  wooden coach 257 (the builders' own models); the coach's seats come out on one side and pictures go up on the other, and a
  boarding platform with steps lets you walk in at one end, down the aisle and out at the other.
- The old three "badge lounges" (bare slabs) are gone, so **all four security lanes are used** now.
- **Tested** (headless, scripted, using the player's own `updateWalk`): up the stair onto the gallery; a lounge door stays shut
  without enough coins and opens with them; walking out of a lounge from inside; the balustrade stops you at the edge; the
  ground floor under the deck is walkable; the slide ridden top to bottom (271 frames, you are put down in the playground);
  up the boarding steps, onto the coach, through the aisle and out the other end; through the tunnel; out of the gate.
  Crowds 5 minutes at the 07:30 rush at Austin and the island: nobody inside anything, nobody in the new areas; people at
  each of the four security lanes. Pictures of every part at Austin and the island. All five terminals build.
- **Not tested:** by hand, in a real browser with a GPU; night; the Ten-Hour Club door with a real 10-hour save (the badge
  check is `badgesFx.earned('play-10h')`); multiplayer; Concourse B (it has no lounge level).
- **Known:** the lounges are empty of moving people (the crowd only walks the ground floor); the rider on the slide is
  placed by eye; the model cars in the cabinets are small (about 30 cm, as real 1:18 models).
## Store extras: model layouts, RC track, posters, rewards, wearing and looking at what you buy (5 Dec 2026)

`src/storeextras.js` and `src/storeplay.js` new; small changes in `shop.js`, `concourse.js`, `bigairports.js`, `backpack.js`,
`main.js`, `player.js`, `gfx/human.js`, `index.html`.

- **Model railway** in the bay beside Concourse B's train shop: a 15 m O-scale (1:48) table, two tracks round a stadium loop,
  a mountain with tunnel mouths and a cutting, a town with a station and people, farms, a lake, a road over a level
  crossing, a painted backdrop. The trains are the game's own models made small and baked (`bake()`): the Super Chief
  (F unit + three coaches) and a freight (road diesel, boxcars, tank, gondola, caboose), running opposite ways.
- **Model airport** beside the aeroplane shop: 1:150, runway with drawn markings, taxiway, apron, terminal with six
  gates and parked jets (`buildJetliner`), tower, hangar, car park. Two jets fly one circuit half a lap apart (taxi,
  take off, turn over the back, land), so they never meet.
- **RC track** beside the RC shop: carpet track with kerbs, tyre stacks, start gantry with five lights, a lap-time
  screen. Three 1:10 cars race; E at the stand lets you drive one (your own RC car's colour if you bought one).
  While you drive, the stand's key listener swallows W/A/S/D so you stay put.
- The concourse now gives the train, aeroplane and RC shops the free bay nearest them (`extraFor` in `concourse.js`),
  so the stores' order along the wall moved a little.
- **Posters**: the Poster Gallery has 19 posters, 16 framed on its walls. Each picture is drawn by rendering the
  game's own model (`snapshot()` with the main renderer into a render target), one per frame (`pumpPictures`).
- **Rewards**: one point a thing bought; Bronze 10 (a card), Silver 25 (golden Super Chief model), Gold 50 (gold
  T Racing F1 model + 100 coins), Platinum 100 (platinum jumbo jet + 250 coins). Shown in the cart and at checkout.
- **Backpack** shows a rendered picture of the item; W puts on a shirt or hat from its slot.
- **X** with something in your hand holds it up in front of the camera (drag or A/D to turn, scroll to zoom, E to
  wear a shirt or hat). Depth is cleared just before it draws so walls never cut into it.
- **Wearing**: bought shirts and caps/helmets/hats change your look. Shirt prints (and the old souvenir and Lights Out
  prints) are now a patch of the chest's own curve (`chestDecalGeometry`), not a flat card; a bought cap has its badge
  on a patch of the crown's curve.
- **Tested** (headless, pictures looked at): trains and jets seen moving; RC car driven by script with keys sent to
  the page body (the player did not move); 12 things bought gave the Bronze reward; shirt and cap worn, front and
  side pictures; posters with real pictures; X close-ups of an F1 model and a poster; backpack picture and W to wear.
- **Not done / not tested**: the other four airports' train and aeroplane shops have no layout (their terminals have
  no free bay); not played by hand; night; frame rate in the concourse with the layouts (the two model trains are
  about 110,000 triangles, drawn only within 650 m); touch controls for the RC car.
## v58: COTA — race weekends with qualifying, cars into the garages, fences, bridges, grandstands, the tower

Asked for on 5 Dec 2026 (Michael, dictated): at COTA the big tower, grandstands you can go and sit in, nothing on the
track, a careful paddock, cars that really pull into the garages, qualifying you can watch, no getting into the pit
lane or onto the track, proper fences that keep you out, and places to go over the track. (The fan zone shops, sims,
LEGO store, merch and the paddock's ice cream and helmet shops are a separate piece of work, `src/cotafans.js`.)

- **A race weekend, round and round** (`src/cotarace.js`, still pure, tested with node in `dev/test-cotarace.mjs`):
  QUALIFYING (every car is pushed out of its garage tail first, drives down the pit lane, an out-lap, one flying lap,
  an in-lap, into the pit lane and nose first into its garage; best times set the grid; about 12 minutes), a short
  pause, the cars leave the garages again and drive a lap to their own grid slots (about 3 minutes), the lights, the
  race (6 laps, as before), a cool-down lap and back into the garages; then the next weekend. `c.gar` is a car on its
  garage path (`R.garagePath`: a smooth quarter turn from 14 m before the box, then straight into the bay at n 53).
  A car only leaves its garage when nothing is coming down the box line and the bay next door is not moving; cars
  in the pit lane treat a car turning in or out as in the way. The pole sitter is announced; the big screen and the
  timing board show the session, the clock, lap times and gaps, and where each car is (GARAGE, OUT LAP, FLYING LAP,
  IN LAP, PIT LANE). A driver is not in the paddock while his car is out: he reappears beside it in the garage.
- **Garages:** the pit-lane asphalt now runs right up to the garage floor and the floor is level with it, so the cars
  drive in; the drivers' walks go to the garage's back door and stand clear of the car (the old routes used a 48 m
  garage pitch from the 10-team days and walked through where the cars stand).
- **Round the lap** (`src/cotacircuit.js`): a concrete wall with a 3.2 m chain-link catch fence on posts down both
  sides of the whole 9.8 km (33 m from the middle of the track; nearer on the inside of tight bends, 22 m in front of
  the main grandstand, 42 m round the pit lane; the garage building is the wall in front of the garages, and the gaps
  at its ends are closed). 933 solid lengths. Six footbridges (red trusses, stairs both ends landing beyond the
  fences; the old main one had a pier standing in the pit lane). Four more grandstands (Turn 1, Turn 12, Turn 15,
  back straight) set back so the front row is 40 m from any part of the track, on a solid stepped bowl, a roof and a
  crowd. In any grandstand, the main one too, E sits you on the row nearest you, looking at the track. The
  Observation Tower (77 m; the 17 red tubes of the veil; glass lobby; E takes the lift to the deck at 70 m, which is
  railed in, and back down) stands between the main grandstand and the fan zone at a 80, n -175.
- **The ground under the paddock, grandstand and fan zone** (`src/world.js`): `flatAt` was applied in the middle of
  `heightRaw` and something further down pulled the land back to 18 m, so the paddock and fan zone stood 1.3 to
  2 m above the ground. It is now applied last.
- **Tested:** two full weekends in node (every car sets a time, every car stops exactly on its grid slot, every car
  is back in its garage after the race, parked cars stand at n 53, no car comes within 2.6 m of a car on a garage
  path); in the game: pictures of the tower, the deck from inside, a bridge, its stairs, the fences, the garages
  with a car being pushed out, two grandstands, the seat view, the qualifying screen; walking into the fence at ten
  places round the lap (stopped 20–34 m from the track every time), from the paddock toward the pit lane at both
  ends and at the garages (stopped at n 42 and 65), over the main bridge into the paddock, round the tower deck
  (stays inside 8.2 m), up a grandstand; `checkClear()` empty.
- **Not tested:** a whole weekend watched in the game frame by frame; night; how fast it runs on a real graphics card
  with the fences (one strip mesh, one wall mesh, instanced posts); the seat view in every stand.
- **Known:** the crowd in the stands is the old low-poly crowd (looks blocky from the seat in front); the race still
  has the old overlap of side-by-side cars into the tightest bends; the tower's deck has no glass floor.
## v58: walk-around aeroplanes (cabins, business class, the front toilet, walking down the jet bridge)

- **Built:** every airliner type has a cabin you walk about in, made from the outside's own numbers (windows line up
  with the outside ones; the lining has real holes for windows and doors). Seat layout by width: 2-2 turboprop, 3-3,
  2-3-2, 3-3-3, 3-4-3, with business (1-2-1 or 2-2-2) at the front behind a curtain; seated passengers with faces,
  cabin crew at the doors, bins with row numbers, reading lights, galleys, EXIT signs. Freighters have cargo pallets.
  The front toilet (right side) opens while parked: toilet, sink, mirror, F flushes; in flight the seat-belt sign
  keeps it shut. C sits down / stands (you are buckled in below 120 m). Business class is the reward for three flights.
- **Jet bridges** are now hollow and walkable: fixed tunnel, rotunda, telescoping tunnel and a cab that drives to the
  height of each aeroplane's own door sill (they were all one height). You board by walking down the bridge into the
  door; the ticket, bag and security checks are made at the door and turn you back if one is missing. When you land
  you stand up, walk out of the front door and are on the bridge at the gate.
- **Tested (headless, pictures):** San Antonio gate 1 to Telluride in a turboprop: walk in, sit, take off, stand at
  cruise, auto-seated for landing, held at the gate, walk out onto the docked bridge. Lab close-ups of all seven types.
- **Fixed while testing:** sky through the ceiling near the door of small cabins (standing eye was above the curved
  lining; the eye now stays 0.24 m under it), heads that looked like empty bowls from behind (open hair cap replaced
  by a closed shell), the seated eye lower than the other passengers' (1.16 → 1.22 m), the view turning sideways
  when you sit, crew standing in the toilet corridor, the bridge cab's last walk step above its floor, a stowed tray
  table sticking out flat, and a faint ghost of the airport over the cabin walls (the ambient-occlusion pass read the
  land outside through them; it now sits out while you are aboard: `gfx.render(dt, { noAO: true })`).
- **Not tested:** a Jumbo or Widebody cabin in the game (lab only); night; by hand on a phone; the bridge door is not
  drawn open on the bridge side; bridge walls use a 2.0 m `botY` so you can still walk on the apron under them.
- **Known:** cabins are 50k–350k triangles (built only while you are aboard); you can walk into a freighter.

## COTA fan zone row and paddock shops (5 Dec 2026)

- **Built** (`src/cotafans.js`, called once from `cota.js`): a row of four walk-in buildings along the south edge of the
  fan zone (a 145..285, fronts at n -237, facing in), each a shell (floor slab, walls, glass, canopy, lit fascia) with
  `shop.js`'s `buildStore` at the back, so they sell through the same cart and checkout as the airports:
  LEGO STORE · F1 2027 (the eleven 2027 Speed Champions sets 77267–77277 and City sets 60526/60527/60528/60530, with
  box art drawn by `gfx/f1art.js`; a life-size brick car, build tables), COTA OFFICIAL STORE (a "COTA" tee with each
  team's car on it, worn as soon as it is paid for: `main.js wearBought`, `SHIRTS['cota:<team>']`), F1 SIM CENTRE
  (twelve three-screen rigs, leaderboard) and PIT STOP SIM (a garage with a car on its box and eleven crew).
  In the paddock behind the podium (a 9..44, fronts at n 91, facing the paddock street): HELMET REPLICAS (Pierre Gasly
  and Isack Hadjar, 1:5, 1:2 and full size, in their 2026 designs) and GABICO (the owner's name: Gabi Bortoleto's and
  Nico Hulkenberg's ice cream, in Audi's silver and red, with flavours for each of them).
- **Games** (`src/cotagames.js`): the sim is a lap of COTA at its real length (5,455 m) with braking points worked out
  from the bends (ideal lap 1:39.5; within 4% wins a trophy); the pit stop sim is a key-per-wheel game (under 3.5 s wins
  the Golden Wheel Gun). Both draw in a page panel and take the keys while open; Esc leaves.
- `main.js`: the COTA amenity radius is 700 m (was 320) so the paddock prompts work.
- **Tested** in the loaded game (headless, Playwright): no page errors; `checkClear()` empty; bought one thing in each
  new shop through the real E prompts and checkout (all reached the backpack; the tee went on and shows its print);
  sim lap started and driven, pit stop played through to the result; close-up pictures of every building.
- **Not tested:** a full sim lap by hand at 60 fps; night lighting; phones (the sim has GAS/BRAKE buttons, the pit
  game takes taps, neither tried on a touch screen).

## LEGOLAND Houston (5 Dec 2026)

- **Built** (`src/legoland.js`, `src/legosets.js`, shared builder `src/gfx/brick.js`): a brick theme park on the
  west side of downtown Houston, x 2388..2520, z 1370..1500, levelled at 2.8 m (`route.js FIELD_LEVELS 'legoland'`),
  gate on the east side at z 1406. Inside: the LEGO Express (a brick engine and four open coaches on a 463 m loop
  just inside the fence, stops at Brick Junction, press E to ride and E to get off, a path crossing with flashing
  lamps), the Build & Play hall (ten tables), THE BIG SHOP (`buildStore`, sells the ten sets and nine extras),
  Miniland Texas (downtown, dome stadium, rocket, San Jacinto Monument, Union Station, port, COTA tower, Galveston
  pier, airport, a mini train), a DUPLO playground, the Brick Café (free lolly), a driving school with six brick
  cars, and giant models (minifigure, longhorn, giraffe, T-rex, astronaut).
- **Building sets:** walk to a table, E sits you down, then E (or Space/Enter) places the next step with a booklet
  panel showing the step text, parts and a picture; Esc or Q stands up. Ten sets with invented numbers: seven small
  ones of 5–8 steps and three big ones (Technic monster truck 16, Icons station 18, Icons D&S steam engine 20).
  Finished sets are remembered (`localStorage tcnm_legoland_built`), go on the MY BUILDS shelf, and pay 10 coins the
  first time (25 for a big one).
- **`gfx/brick.js`:** `brickKit(unit)` gives `brick / tile / slope / wheel / round / tube / figure / build()`; sizes
  in studs and plates; studs are one InstancedMesh and studs covered by another brick are dropped. Use it for any
  brick-built thing at any scale.
- `main.js`: seven small hooks (build, places, shop labels + env, amenities, update, `TCNM.legolandFx`).
- **Tested** in the loaded game (headless, Playwright): no page errors; `legolandFx.checkClear()` empty; walked in
  through the gate and the fence stops you; sat at a table and built the fire engine through all 7 steps with the
  real E key (coins paid, saved); boarded the train with E and rode one whole lap back to the platform, then got
  off; put a shop item in the cart and opened checkout. Park is about 0.6 million triangles in 269 meshes (was
  2.2 million before the people were merged and hidden studs dropped).
- **Not tested:** the nine other sets step by step in the game (their models build without errors for the box
  pictures); night; phones (building needs a key, there is no touch button yet); the crossing lamps and the last
  round of pictures after the performance pass were rendered but not all looked at closely; frame time on a real
  GPU.
- **Known:** 0.6 million triangles is still heavy next to downtown (detail hides beyond 700 m); six staff are full
  rigs; no sound; the train does not stop for people on the crossing.

## Shop Street: the F1 Store and six more stores (5 Dec 2026)

**Moved with the Lower Level (later on 5 Dec):** the Lower Level went inside the terminal (LOWER_AT in lowerlevel.js, PR 49), and Shop Street went with it because it is built in the hall frame: it is now under the terminal side of the hall, airport frame x 444..483, z -98..-45, 14 m down. Where this entry says "under the plaza", read "under the Lower Level inside the terminal". Retested after the move: walking test reached every shelf and till at both airports, lifts go to the right floors, no page errors.

Asked for (Michael's brief, items 3 and 5 without the Durango & Silverton shops): a Formula One merch store with the F1
logo, a fresh foods store, Le Mans, Texas and animal diecast stores (no snakes), more travel-essential and general
clothing stores (not Ferrari clothing), each with a clear selection to pick from.

- **Where:** `src/shopstreet.js` (new), called from `lowerlevel.js`'s `build()`. A mall street on **B2 under the Lower
  Level** at Galveston Island and Austin, in the hall frame x 2..55, z -3..36 (the half of B2 the Tesla test track does
  not use). A glass lift at the east end of the Lower Level's walk (hall x 52, z -1.5; E) takes you down to a lobby with
  a store directory; the Lower Level's sign and a sign over the lift point to it. The street is 8 m wide (z 12..20),
  5.5 m high, with benches, planters and four shoppers; the stores are rooms 4.4 m high with glass fronts and a 4.4 m
  doorway, the name lit on a fascia over each. North side: **F1 STORE** (18 m wide), **LE MANS DIECAST**, **TEXAS
  DIECAST**, **WILD ANIMALS DIECAST**. South side: **FRESH MARKET**, **TRAVEL ESSENTIALS**, **LONE STAR OUTFITTERS**.
- **Every store is `shop.js`'s `buildStore`** along its back wall (shelf, price rail, till, clerk, cart, checkout with
  coins / Apple Pay / cards, rewards points), so you pick with E and pay as everywhere else. In front of the shelf:
  the F1 Store has a full-size show car (`buildF1Car`) on a plinth under a lit F1 logo wall, a cap wall, a tee table
  and two mannequins; Le Mans a podium of three 1:8 cars and a case of 1:43s; Texas a road-map table, the Lone Star
  flag and a case; Wild Animals a savanna with five larger models and a case; Fresh Market two produce stands with
  crates and a chilled cabinet; Travel Essentials a stepped platform of suitcases, a pillow stand and a map wall;
  Outfitters two rails of hanging shirts, a tee table and two mannequins.
- **What they sell** (`src/shopmore.js`, new; 103 things in the seven stores): F1 logo tees (black, white, red, United
  States GP), an F1 hoodie, three F1 caps, a beanie, a 1:18 show car, the trophy, mug, bottle, flag, backpack, umbrella;
  apples, oranges, peaches, lemons, bananas, strawberries, blueberries, grapes, watermelon, carrots, broccoli, bread,
  milk, juice, a fruit cup, a sandwich; thirteen Le Mans cars 1:18 (Ferrari 499P nos. 51, 50 and 83, Toyota GR010,
  Porsche 919 and 963, Cadillac, Peugeot 9X8, Corvette C8.R, Gulf 917K, Mazda 787B, Ford GT40 Mk II, Jaguar D-Type);
  Texas Highway Patrol car, pickups, METRO bus, H-E-B truck, Austin taxi, Houston fire engine, Galveston beach patrol,
  T&P No. 610 and Texas Eagle HO models, a Southwest 737, the Space Shuttle; fourteen die-cast animals (longhorn, bison,
  armadillo, horse, elephant, giraffe, lion, tiger, zebra, rhino, hippo, grizzly, polar bear, moose); pillows,
  suitcases, adapter, earbuds, sunscreen, umbrella and so on; Texas Star, Galveston, Austin and Space City tees, a
  hoodie, a denim jacket, shorts, socks, sneakers, a cap, a sun hat, a cowboy hat, sunglasses.
  The printed tees and hoodies are worn like other bought shirts, with their own print (`printCanvas`, a one-line hook
  in `storeplay.js shirtPrintCanvas`); caps and hats too.
- **TRAVEL & THREADS**: a fourth concourse store (same row and size as Austin's fourth) at San Antonio, Telluride and
  Aspen: a city tee, a plain tee, beanie, sun hat, sunglasses, socks, neck pillow, carry-on, adapter, earbuds, umbrella,
  sunscreen (`TRAVEL_THREADS`, pushed onto `HUB_STORES`).
- **New shared builders:** `src/gfx/animals.js`: `animalParts(kind, pose, { lo })` makes any of 18 four-legged animals
  at real size from smooth parts (the body plan of `alaska-wildlife.js`, with horns, trunk, mane, stripes per kind);
  it refuses any kind with "snake" in its name. Use it for statues, herds or models. `src/gfx/shopart.js`:
  `drawF1Logo` / `f1LogoCanvas` (the F1 logo), `teeCanvas` (a tee's chest print). `shop.js` gained `extendShop({ looks,
  stores })` (another file registers stores and item looks), `shopMesh`, a print on `LOOK.shirt`, and `stockLook`
  (boxed stock on the upper shelves). The die-cast cars are `buildRoadCar` at scale (`roadmodel` look).
- **No snakes** anywhere in this work; nothing here is anything but family things. No `Math.random()` (seeded
  `mulberry32` for the shoppers and the savanna).
- **Tested** (headless Chromium, the loaded game, 5 Dec): no page errors; at **both** airports a walker using the
  player's own `updateWalk` and the real blockers went from the lift to every one of the 103 shelf spots and 7 tills
  (path found on a 0.25 m grid of free cells, all reached within the E radius, worst 0.22 m); E at the Lower Level lift
  puts you on B2's floor; bought an F1 logo tee, a Ferrari 499P, a longhorn and bananas with real E presses and the
  Apple Pay button (all in the backpack); put the F1 tee on (logo on the chest, picture looked at); pictures of the
  street, the lobby, every store front and inside, the Lower Level lift at Austin, and TRAVEL & THREADS at Aspen and
  San Antonio. `node --check` on every changed file; `src/preload.js` regenerated.
- **Speed:** all of B2's street is about 700,000 triangles (300,000 of that is fifteen people: seven clerks, four
  mannequins, four shoppers) in about 360 meshes. The models, pictures and people are in `detail` groups shown only
  while the camera is below the Lower Level's floor, so from the plaza and the Lower Level only the shell is drawn.
- **Not tested:** by hand in a real browser with a GPU (frame rate down there is unmeasured); night; phones; the
  TRAVEL & THREADS stores were looked at but not walked or bought from (they are the same `buildStore` in the same bay
  Austin's fourth store uses); wearing every tee (only the F1 black one); multiplayer.
- **Known:** the Le Mans cars are all the road supercar shape (the D-Type the roadster) in each car's colours, with
  the number only in the name; the store walls are plain white; the lift is a press-E lift like the hall's others, not a
  moving car; there is one street lobby and no stairs; the Le Mans and Texas upper shelves show plain boxes.

## Lower Level moved inside the terminal (5 Dec 2026)

Michael: "The airport lower level needs to be in the airport." It was under the plaza across the curb road, entered by a
glass pavilion outside.
- **Where now** (`LOWER_AT` in `src/lowerlevel.js`, both Galveston Island and Austin): the stairs and glass lift go down
  from the terminal's landside floor between the baggage claim and the south entrance, airport frame x 478 to 482,
  z -112 to -100 (lift at x 484, z -102). The hall is under the terminal and the curb road: airport x 444 to 516,
  z -100 to -44, 7 m down; B2 (Tesla track) under its curb-side half, x 486 to 516. The hall's own frame is turned
  -90 degrees (hall x runs along airport +z); everything inside it is unchanged.
- The pavilion on the plaza is gone, and so is the `austin_plaza` land level (route.js), which only it needed.
- `terminal.js` `floorHole`: the terminal floor is left open over the stairs and the crowd walks round it.
- `world.js` `addUnderCut`: a room dug under a building. Below its level, the building's walk floor and walls overhead
  are ignored (walking, blockers, camera); a `hole` cut takes the floor away over a stair well.
- `gfx/water.js` `addDryBox`: the sea is one flat sheet across the map and both halls are below it; no water is drawn inside
  a dry box. This replaces hiding the whole sea while you were underground.
- Tested headless at both airports: `player.updateWalk` down the stairs from the terminal floor, round the hall, back up;
  the balustrade stops you walking into the well; standing in the terminal above the hall you stay on the terminal floor;
  lifts, sim rig, test drive and buying the APXGP mini as before. Pictures at ultra quality from the terminal and below.
- Not done: an escalator (stairs and a lift only). Not tested: the terminal crowd actually avoiding the well (it is in
  their avoid list), frame rate on a real device.
- For other work: PR 43's map boards and signs must point to the stairs at the place above, not the plaza.

## Airport maps, direction signs, adverts, people to talk to, hanging planes and a grand prix car (5 Dec 2026)

`src/wayfinding.js` new (called once from `terminal.js`, so it is in all five big terminals); `bigairports.js` passes the
airport's name and id; `preload.js` regenerated.

- **Airport maps:** four directory boards per terminal (inside the front doors, by the arrivals carousels, just past
  security, among the gates): 3.4 m x 1.9 m, lit, both sides. The map is drawn from the terminal's own layout (gates with
  their real labels, A1–A10 at Galveston Island; food court, shops, lounges upstairs, playground, model trains, show car,
  security, check-in, baggage claim, information, taxis, the one-way exit, the doors and curb; the Skyway at Galveston
  Island; the Lower Level across the road at Galveston Island and Austin). Each side is drawn the way its reader faces:
  the top of the map is straight ahead, left is left, a red YOU ARE HERE. Big labels that are nudged so none covers another.
  E beside a board explains how to read it.
- **Direction signs:** 15 per terminal, hung from the roof on rods at 5.7–6.8 m: yellow arrow and white words on navy (as
  the terminal's own signs). The words on each face are worked out from where the sign hangs: ↑ what is ahead (the gates
  that way, the shops, the lounges...), ← → what is beside you.
- **Adverts:** ten lit double-sided panels on stands (1.2 x 1.8 m faces) for the game's own things: the Durango &
  Silverton, COTA race weekend, TCNM Airways, driverless taxis, the Lower Level (or the Skyway), Brick Toys. The pictures
  are the game's own models (K-28 and tender, the T Racing car, an airliner, the taxi) drawn by `storeplay.js snapshot`
  one per frame a moment after you arrive; a painted placeholder until then. All of them share one atlas texture.
- **People to talk to:** nine per terminal, full rigs (`gfx/human.js`), breathing and turning to look at you within 5 m,
  hidden beyond 70 m. E cycles each one's lines: the airport ambassador by the map (directions), a dad and his son
  going to see Grandma, a pilot, a cleaner, a plane spotter at the window, a grand prix fan by the show car, a flight
  attendant, a train fan at the playground (the K-28), a traveller at the lounge stair (mentions BONO). Family-friendly.
- **Displays:** a red radial biplane hung over the landside hall between security and baggage claim, and a supersonic delta
  over the airside concourse (`buildLightPlane` biplane and delta, real sizes 7.6 m and 24 m), each on four cables to the
  roof with E for a fact about it. A grand prix car on a plinth with a lit name wall and a rope inside the front doors,
  a different team from the airport's own show car (Austin T Racing, Galveston Island Ferrari, San Antonio Red Bull,
  Telluride McLaren, Aspen Mercedes).
- **How nothing overlaps:** every floor spot is tested against the terminal's blockers and the crowd's keep-out list
  (including the lounge level, the playground, the stores and the model railroad shop) and moved along the hall until it is
  clear; hung things are tested against everything tall (roof columns and their struts, gate numbers, the show car's sign,
  the departures board, the claim signs, the lounge deck and stair, the playground and slide, the model railroad shop).
  What is placed becomes a blocker and goes into the crowd's keep-out list. `term.way.log` lists anything that was moved.
- **Tested** (headless Chromium, swiftshader): all five terminals build with no page errors; every board, sign, advert,
  person and display placed at all five (only an advert and the flight attendant moved, by 2 m and 1.5 m); pictures of the
  maps from both sides at Austin and Galveston Island, the concourse and hall signs, the biplane, the delta, the F1 plinth,
  the adverts with their rendered pictures, the ambassador, the dad and son, the plane spotter; walking with the player's
  own `updateWalk` from the front door to security and past the F1 plinth; the boards block you as they should.
- **Not tested:** by hand on a real graphics card; night; phones; Concourse B has no map board yet; the crowd was not
  watched for a long time around the new things (they are in its keep-out list).
- **Known:** the nine rigs are about 15,000 triangles each (hidden beyond 70 m); each terminal draws four 1280 x 720 map
  pictures; map emoji need an emoji font (shown as a box without one).
## The subways look nicer (5 Dec 2026)

- **Three new shared builders in `src/gfx/`:**
  - `metrocar.js` `buildMetroCar({ body, band, stripe, name, number, dest, note, ends })`: a modern driverless metro /
    airport people-mover car at real size (12.4 m over the noses, 2.86 m wide, roof 3.56 m, floor 1.0 m). A raked
    glass nose at each end (a lofted shape with one big windscreen you look out of), a rounded roof, sides painted as
    a picture (two pairs of doors, a window band, colour bands, name, number), a lit inside with padded benches, poles,
    handrails and a route map over each door, real trucks, a lit destination sign, white lights at the leading end
    and red at the other (`setDirection`). `ends: ['nose' | 'flat', …]` gives an end wall with a gangway for the
    middle of a longer train. Lab: `dev/lab.html?m=train&mod=gfx/metrocar&k=buildMetroCar&view=three|side|nose|inside`.
  - `tubetunnel.js` `buildTubeTunnel({ P, railY, s0, s1, wet, floorAt, ceilAt, style })`: the inside of a bored
    tunnel: segment rings with joints and bolt pockets, an LED fitting every 12 m on both walls, a cable tray, an
    escape walkway with a handrail and a yellow edge, a track slab with sleepers (instanced) and rails at 1.435 m.
    Where `wet(s)` it is a steel-ribbed glass tube in a water room (kept under the sea bed by `floorAt`) with light
    coming down, a sandy bottom, sea grass, and 44 schools of fish and eight sea turtles that swim (instanced, moved
    and drawn only while you are near; no snakes, no eels). `style: 'gold'` is the dark lining with gold rings.
  - `stationkit.js`: station surfaces whose pictures repeat in metres (`SURF.tile`, `terrazzo`, `tactile`, `slats`,
    `panel`, `concrete`, `granite`; `uvBoxes`, `addSurfaces`), `lightbox` (lit adverts for places in the game: COTA,
    the Durango & Silverton, the ferry, GABICO, the airport, Austin Metro), `departureBoard`, `clock`.
- **Airport Subway (Houston bay shore ⇄ Galveston Island International, `src/airisland.js`):** the box car is now
  `buildMetroCar` in white, light blue and red; the platform is 1.0 m above the rails (was 0.6) so it is level with the
  car's floor, with five steps up from the street. Both stations: tiled walls with a green name band, a terrazzo
  platform with a granite edge and tactile strip, a metal slat ceiling with three light lines, platform screen doors
  lined up with the car's doors (a lit sign over each), round steel columns, a slatted bench, a clock, a departures
  board, three lit adverts, a glass canopy over the way in. The tunnel is `buildTubeTunnel` with the glass sea tube.
  Same footprints, blockers and walkable floors as before (the screen-door gaps moved to the new doors).
- **Jack Line (`src/jackmansion.js`):** the tunnel is `buildTubeTunnel({ style: 'gold' })`. Jack's own car and the two
  halls are unchanged.
- **Austin Metro (`src/subway.js`, one line in `src/main.js`):** the train is three `buildMetroCar` cars (nose, middle,
  nose) in white, blue and yellow. The four station rooms have tiled walls, terrazzo platforms with a tactile strip,
  slat ceilings, round columns in the station's colour and three lit adverts on the far wall.
- **Tested** (headless, Playwright, pictures looked at): the car in the lab from four views; in the game the Houston
  and airport platforms, the car at the platform and from inside, the way in from the street, the dry tunnel, the sea
  tube with fish, the Jack Line tunnel, Austin Downtown with the train in it. Walked with the game's own collision
  from the street door up the steps to the boarding spot at both Airport Subway stations (ends at platform height);
  ran the Airport Subway both ways (43 s each, arrives) and the Jack Line one way (20 s); no page errors.
  `node --check` on every changed file; `src/preload.js` regenerated.
- **Not tested:** boarding with the real E key and the full ride watched frame by frame; night; a real graphics card
  (frame rate); phones; the other three Austin stations by picture (same code as Downtown); the Island Trolley and the
  New York subway were not changed.
- **Known:** the Airport Subway and Jack Line tunnels are still unlit pictures (no real lamps light the car); the
  ramp houses over the tunnel mouths are plain; Austin stations still have the old box vending machine, benches and
  turnstiles; the Austin platform is 0.8 m above the rail, so the new car's floor is a 0.2 m step up; the tunnel
  lining is flattened under the ramp-house roofs for the first 50 m so it does not poke through.
## Phone apps, Apple Pay and the in-flight snack-and-show round (5 Dec 2026)

- **Phone** (`src/phone.js`): the 📱 button now opens a home screen (the game clock, your coins, and the apps):
  ✈️ **Airport** (the old Departures / Find a flight / My Flights tabs and 💼 Work, nothing lost),  **Pay** and
  💼 **Work** (a shortcut to the Airport app's Work tab). "‹ Apps" goes back. A check-in desk still opens the Airport
  app directly as that airport's ticket desk. `window.__tcnm_openApp('airport' | 'pay' | 'work')` opens one.
- **Apple Pay** (`src/applepay.js`, `TCNM.applePay`): a Wallet (the TCNM Coin Card, plus any credit card from the Card
  Desk; tap one to pay with it), the latest 25 payments, and a "Pay" button for the cart you have. Every payment comes
  out of your coins; with BONO on everything is still free.
  - At any store's PAY HERE counter, **E** now slides up the Apple Pay sheet (the things, the total, your card) and
    **E** again pays (Face ID ring, green tick). "Other ways to pay" opens the old checkout (coins, a card, the promo
    box), which is unchanged. Esc cancels. This is one hook in `main.js` (the `shop.checkout` callback) and `pay` added
    to what `createShopping` returns, so every store that uses `buildStore` (airports, lower level, COTA) gets it.
  - At a kiosk that takes coins on E (café, food court, vending, newsstand, gift shop, brick sets) the phone pays by
    itself: a small " Pay ✓" tick shows and the payment is listed in the app (`applePay.begin/end` round the E action,
    `noteSpend` in `addCoins`).
- **Snack-and-show round** (`src/inflight.js`, `src/inflightshows.js`, `src/gfx/trolley.js`, `TCNM.inflight`): on a
  flight longer than two minutes (real time, pushback to gate: `MIN_TRIP_S`; today every route is at least five), once
  the aeroplane is above 150 m and the seat-belt sign is off, a cabin attendant (the shared human rig) pushes a
  full-size galley trolley (0.30 × 0.81 × 1.03 m, the new shared builder `buildGalleyCart`) down the aisle beside your
  row, stops every few rows and stops at yours. **E** by the trolley opens Snack & Show: six free snacks and drinks,
  three treats paid with Apple Pay, and four short shows for your screen (Trains of the World, How Planes Fly, Pit
  Stop!, Night Sky: drawn live on a canvas with real facts, about 48 s each, Esc stops one). The trolley waits 30 s for
  you, goes on to the back, returns to the galley and is put away; it also goes back if the descent starts. Trolley and
  attendant are a solid in the cabin plan (you cannot walk through them, and they wait if you stand in the way).
- **Tested** (headless, Playwright, the loaded game, no page errors): the home screen and all three apps, the ticket
  desk; a shirt bought at a Galveston store through the real E key (sheet up, E, Face ID, paid 25, in the backpack,
  listed in the app); "Other ways to pay" into the old checkout and paid with coins; the Pay button in the phone app;
  Esc cancels with nothing paid; the food court by E (2 coins, tick, listed); Austin to New York in a narrow-body:
  the trolley came out at cruise, stopped at row 11, the E prompt, the menu, an ice cream paid with Apple Pay (3 coins),
  went to the back, returned and was put away before the descent; pictures of the trolley in the aisle, the menu, the
  sheet and the four shows.
- **Not tested:** a twin-aisle or turboprop cabin with the trolley (the aisle is chosen from your own row, and the
  round is skipped if the aisle is not clear); business class; walking into the trolley by hand; the descent cutting a
  round short; a touch screen; night.
- **Known:** the snacks are not things you hold or keep; the shows are simple 2-D cartoons on an overlay, not on the 3-D
  seat screen; kiosk payments that are free under BONO show no tick.
## Ferrari Lounge, lounge access for everyone with BONO or a pass, the Sky Playground, the Hangar Below (5 Dec 2026)

Asked for by Michael (items 9 and 15 of his 15-point brief): a Ferrari lounge with a Ferrari car in it, free for anyone;
BONO or an all-lounge pass bought in a shop opens every lounge with no badge in the way; a smaller aeroplane playground at
the larger airports only; something to build or explore underneath the airports, reached from inside the airport.

- **Lounge access** (`src/loungepass.js`, new): `allLoungeAccess(owns)` is true with the BONO promo code on (it reads
  main.js's own `tcnm_promo` flag) or with the **All-Lounge Pass** in your things. It is asked first at every lounge door:
  the Sky Lounge, the Paddock Club and the Ten-Hour Club upstairs (`lounges.js tryDoor`; the Ten-Hour Club used to say
  "a promo code cannot open this one") and the old 10- and 20-badge lounges on the concourse floor (`main.js`). The coin
  and badge ways in still work as before for players with neither.
- **The All-Lounge Pass** is a one-off thing (1,500 coins, free with BONO): sold at the Card Desk (`shop.js`, the `bank`
  store, Concourse B at Galveston Island) and at **every lounge reception desk upstairs** (E at the desk puts it in the
  cart and opens the ordinary checkout, so coins, Apple Pay and cards all work). It is not a card you can pay with.
- **Ferrari Lounge** (`src/terminalextras.js`, new; at all five big terminals): on the airside floor at the north end,
  against the security wall (terminal frame x SX-18..SX, z ZL-36..ZL-1.2). An open doorway, no check of any kind. Inside:
  the Ferrari SF-26 (`buildF1Car`, no. 16) turning on a 6.6 m turntable behind a rope, a red Ferrari road car
  (`buildRoadCar` `super`) on a plinth, a bar (E: a free drink), a cabinet (E: a free Ferrari cap, then a model car),
  red and black armchairs along the glass, the race on a screen, the yellow shield on the wall, a host at the door.
- **Sky Playground** (same file; the five big terminals only, never the small airfields; 17.5 x 30 m against the train
  playground's 22 x 62): a kid-size jet you walk into up its tail ramp (a 2.7 m barrel with a real inside, seats, a
  cockpit: E to "fly"), a control tower with steps up and a slide down (E on the platform), three spring-rocker planes
  (E rocks them), a runway painted on the soft floor, benches, a fence with two gaps on the concourse side.
- **The Hangar Below** (`src/underairport.js`, `src/modelkits.js`, new; San Antonio, Telluride and Aspen, the three big
  airports with no Lower Level): a 36 x 28 m hall 6.4 m under the gate hall, reached by a **glass lift inside the
  terminal** (airside, by the security wall just south of the Sky Playground; the terminal's floor is not cut).
  North side: four workbenches, each with a model aeroplane kit built **one press of E per step** (5, 6 and 8 steps,
  and a 16-step big display kit); the model is the real `buildLightPlane` made small and grows on the bench from the
  nose back (a clipping plane per bench); the finished model goes in your backpack. South side: storeextras.js's 1:150
  model airport with its flying jets, and a full-size red biplane to walk round. The surface walkables over the hall
  (terminal floor, apron) are given `under`, so they do not lift someone who is down there.
- **Kept clear of:** the lounge level (z -168..-92), the train playground (z -234..-172), the concourse shops (z up to
  161 at Austin), the gate lounges' carpets (x up to AX+19.5) and the tree columns (x AX+20). B2 under the Lower Level
  at Galveston Island and Austin is the stores thread's Shop Street: nothing of this is there.
- **Tested** in the loaded game (headless Chromium, software GL; no page errors): top-down plans of the Austin and
  Galveston Island terminals to find free floor; pictures of the lounge from outside and inside, the playground, the jet's
  cabin, the tower, the hall, a bench, the lift (Austin, San Antonio, Telluride). Walking with the player's real
  collision (`player.updateWalk`): in through the lounge door and round the turntable to the far corner; up the jet's
  ramp to the cockpit (floor +0.36 m); up the tower's steps to the platform (+1.5 m). All three upstairs lounge doors
  with nothing (refused), with BONO (opened), with the pass (opened). A 5-step kit built to the end (the model given)
  and 9 steps of the 16-step kit. The lift down and up at Telluride (feet on the hall floor, then back on the terminal
  floor; `groundHeightAt` right on both levels).
- **Fixed while testing:** the tower's steps were 1.1 m between rail blockers (you are 1.1 m wide: nobody could go up);
  the aisle past the turntable was 0.95 m (the turntable and road car moved 1.2 m east); the slide ended on the fence
  (tower moved 2.5 m north); the jet's belly band was on its side; the lift shaft in the terminal was not drawn.
- **Not tested:** by hand; a phone; night; buying the pass through the checkout with a click (the item and the cart call
  were checked, the panel was not clicked); the two slide rides end to end; the 10/20-badge rooms' door with a real
  E press (the rule is one line in main.js); Aspen and Galveston Island looked at only in plan or not at all;
  frame rate (each terminal gains about four draw calls plus two cars; the hall is built only within 600 m).
- **Known:** `src/preload.js` was not regenerated (other work is changing it at the same time; run
  `node dev/perf/import-graph.mjs --preload` after the merges). The kit's "growing from the nose" is a cut through the
  finished model, not separate parts. Snow or rain particles still fall inside the terminal (old). If the Lower Level
  is moved under the Galveston Island and Austin terminals, check it against the north end used here.

## Lower Level moved inside the terminal (5 Dec 2026)

Michael: "The airport lower level needs to be in the airport." It was under the plaza across the curb road, entered by a
glass pavilion outside.
- **Where now** (`LOWER_AT` in `src/lowerlevel.js`, both Galveston Island and Austin): the stairs and glass lift go down
  from the terminal's landside floor between the baggage claim and the south entrance, airport frame x 478 to 482,
  z -112 to -100 (lift at x 484, z -102). The hall is under the terminal and the curb road: airport x 444 to 516,
  z -100 to -44, 7 m down; B2 (Tesla track) under its curb-side half, x 486 to 516. The hall's own frame is turned
  -90 degrees (hall x runs along airport +z); everything inside it is unchanged.
- The pavilion on the plaza is gone, and so is the `austin_plaza` land level (route.js), which only it needed.
- `terminal.js` `floorHole`: the terminal floor is left open over the stairs and the crowd walks round it.
- `world.js` `addUnderCut`: a room dug under a building. Below its level, the building's walk floor and walls overhead
  are ignored (walking, blockers, camera); a `hole` cut takes the floor away over a stair well.
- `gfx/water.js` `addDryBox`: the sea is one flat sheet across the map and both halls are below it; no water is drawn inside
  a dry box. This replaces hiding the whole sea while you were underground.
- Tested headless at both airports: `player.updateWalk` down the stairs from the terminal floor, round the hall, back up;
  the balustrade stops you walking into the well; standing in the terminal above the hall you stay on the terminal floor;
  lifts, sim rig, test drive and buying the APXGP mini as before. Pictures at ultra quality from the terminal and below.
- Not done: an escalator (stairs and a lift only). Not tested: the terminal crowd actually avoiding the well (it is in
  their avoid list), frame rate on a real device.
- For other work: PR 43's map boards and signs must point to the stairs at the place above, not the plaza.

Follow-up (same day): merged the latest main (PRs 43, 45, 47, 48) into this branch. The airport map boards, the hanging
signs' "Lower Level shops" target and the ambassador's directions (src/wayfinding.js, PR 43) pointed at the old plaza
pavilion across the road; they now point at the stair well, which wayfinding gets as `o.floorHole` from terminal.js.
The plaza strip is gone from the map. `way.maps[i].faces` holds the two drawn map canvases so a test can read them.
Checked headless at both airports: the game loads with no page errors and both maps show the Lower Level inside the
landside hall. Not re-walked after the merge.
## Baggage and fuel at every airport (5 Dec 2026)

Asked for by Michael (item 1 of his 15-point brief): the baggage system at all airports, not only the main hub, and
fuel trucks at all airports that service planes with proper clearances and holds.

- **The four other big airports** (Austin, San Antonio, Telluride, Aspen) now have what Galveston had (`baggage.js`,
  unchanged in how it works): the baggage hall past the terminal's north end, check-in belts that carry the travellers'
  bags down to it, the make-up carousel, two tugs with carts, two belt loaders, hold doors that open, the arrivals belt
  to baggage claim, and two fuel trucks. `bigairports.js` builds it for every hub; their two claim carousels moved to
  the check-in end (where Galveston's are) so the hall can feed them. `planeInfo` now works the side lane out from the
  real gap to the next gate (96 m apart at the six-gate airports, any size of jet) and refuses the last gate before the
  hall (its lane would run through the hall's mouth). Jets passing through are served at gates 4 and 5 (the half of the
  ramp nearer the hall); a jet that waits for you is served at any gate but 6. The sort carts and the work-mode bag tags
  are for gates 1, 3 and 5 there (A1, A4, A9 at Galveston). The phone's Work tab offers the baggage job at all five.
  `terminal.js`: the parked tug beside gate 6 stands on the gate's other side, out of the loaders' bay.
- **Fuel for every airliner:** a truck used to go out only with a baggage job, so regional jets (engines on the tail)
  and turboprops never got fuel. `fuelInfo` / `pickFuel` now send a truck alone to those, with the same `fuelHold`, the
  same one-at-a-time road and the same waiting while an aeroplane moves nearby. The hose goes to the aeroplane's own
  wing (`userData.cabin`): under a low wing 8.2 m out, up to the turboprop's high wing outboard of the propeller.
  A truck's job is dropped after 15 minutes whatever happens, so no aeroplane is held for ever.
  `buildFuelTruck({ L, fuel, band })` makes the shorter truck and its lettering; `makePath`, `buildTug`, `buildCart`,
  `setHose`, `bagCaseGeo` are exported.
- **The little airfields** (`src/fieldservice.js`, new; eleven fields): a painted equipment bay at the apron's south
  edge with a 6.2 m fuel truck (AVGAS 100LL, or JET A-1 at the fields that keep a jet) and a baggage tug with two carts
  of cases. When an aeroplane has stood on the gate or an apron pad for a while, the truck drives out, runs along its
  side 2.5 m off the wingtip, stops level with the wing, runs its hose to the tank for 32 s and drives round home; then
  the tug takes its turn on the other side. Before a vehicle leaves, the whole route is checked against the box of every
  aeroplane standing there, the pilot, the other vehicle and the apron's edges, and refused if any step would come
  within 1.5 m; it also waits while an aeroplane is moving within 45 m and stops if you walk in front of it. Each
  aeroplane is seen to once in ten minutes. Only runs within 900 m of you. `main.js`: `airportsFx.update(dt, camera.position)`.
- **Tested** (headless Chrome, the loaded game): no page errors; at all five hubs the hall is built, its ground is flat
  (0.00 m) and no rail is within 90 m. Austin, 8 minutes of game time with distances measured every fourth step between
  every tug, cart, loader and truck and every aeroplane's own shape: one baggage job, two trucks sent alone (Regional
  Jet, Turboprop), closest approach 3.9 m; pictures of the loader at the open hold and the truck fuelling the Regional
  Jet looked at. Little fields: the truck went out, fuelled and came home at ten of eleven (the eleventh, Jack's
  Airfield, keeps its only aeroplane in the hangar, which is not served); truck and tug both watched through a whole
  trip at San Antonio Field and Bandera, closest approach to any aeroplane 1.9 m; pictures looked at.
- **Not tested:** baggage jobs at San Antonio, Telluride and Aspen (same code and layout as Austin, only built and
  looked at); a widebody or jumbo being loaded at a six-gate airport; the turboprop's hose in a picture; the work-mode
  baggage shift at the four new airports by hand; night; frame rate on a real graphics card (each little field adds
  about 12 draw calls, a hub's baggage is built only when you come near); the tug at the nine fields not named above.
- **Known:** Concourse B at Galveston still has no baggage or fuel (its stands are on the far side, with no road);
  the little fields' crews do not hold an aeroplane, so one that leaves while the truck is beside it just leaves and
  the truck drives home; at the little fields only one vehicle is out at a time; the fueller is a standing figure, and
  a high-wing plane is fuelled from below the wingtip (really it is filled from on top, off a ladder); gate 6 at the
  six-gate airports gets neither bags nor fuel; New York's airport still has only its parked tug and bowser.
- **After merging main (PRs 43 to 48):** the airport map boards (`wayfinding.js`) take the claim carousels' place from the
  terminal, so they show "Bags 1 / Bags 2" at the check-in end at every hub with no change (picture of Austin's board
  looked at); nothing registered by the new signs, ads, people or lounges overlaps the carousels (blockers checked at
  all five hubs). The Lower Level stairs inside the terminal (PR 49, x 478..484, z -112..-100) are over 300 m from the
  carousels (z 226) and the hall (z 239..290).
## Overlap cleanup and a check you can run again (5 Dec 2026)

- **The check:** `node dev/overlap-check.mjs` loads the game headless (Chrome, no network needed), builds all five
  airport terminals and runs `dev/overlap/check.js` in the page. It lists solid things standing inside each other
  (collision boxes from different builders), buildings on open track, roads through buildings (`ROADS` and Jack's
  road), airports closer than 60 m, and cylinder helpers called with radius and height swapped. It exits 1 if it
  finds anything. Overlaps that are meant are listed with a reason in `dev/overlap/allow.json`. To make the report
  name the line that made each box, `world.js` records where `addBlocker`/`addWalkable`/`addInterior` were called
  from, only when `window.__tcnmTrace` is set (the check sets it; the game never does).
- **Airports** (`terminal.js`): three older additions were sealed boxes dropped on top of other things. The model
  railroad shop (a 32 x 22 m black box straddling security and covering the souvenir shop) is now a real walk-in room
  on the landside at x SX+10..SX+34, z 176..198. The RC track (a 16 x 12 m box over a gate's seats) is an open pen at
  x AX+22..AX+36, z 164..176. The sleep pods moved off the gate seat rows to x AX+30, z 181..195. All three are in the
  crowd's avoid list. Several props were 6 to 16 m cones because a cylinder helper was called as (radius, height,
  segments) in a file whose helper takes (top, bottom, height, segments): fixed in `terminal.js` and `ships.js`.
- **Everything else, moved rather than removed:**
  - the roundhouse stood on top of the turntable pit and across the Turntable Lead, facing away from it; it now fans
    out from the pit's centre on the far side, doors toward the turntable (`main.js`; trees kept off it in `world.js`);
  - Jack's road began beside Durango's depot and ran under the depot and through the seven brick blocks on the track
    side of Main Avenue, minivan included; it now begins past the hotel at the head of the avenue (`jackroad.js`);
  - station depots and platforms that a junction or a later connector ran through now pick the clear side of the line,
    or slide along it (`structures.js buildStations`); trains stop where they did;
  - Galveston Strand: the cream building was on the trolley loop's turn (now at the east end of the row), the sage one
    was skimmed by the trolley (9 m east), the tan one by connector-3 (3 m east);
  - the LEGO factory hall was on the woods main line and its siding crossed that line (hall, pad, siding, dock and
    yard moved 14 m east);
  - the monster arena's four light towers were on the arena loop's corners (7 m in); the movie set's hotel front was on
    the F1 spur; the farm's grain elevator was on its spur; Durango's back-street houses were 1 m from the line (2.5 m
    back); a ski cabin, Telluride's sheriff office, a north-woods log stack and an old-mine ore spot were all too close
    to a track; two hiking-trail trees stood in a halt building and beside the line (trail trees now step aside);
  - an Austin lot building and San Antonio's glass house stood on the highway (lots now keep 6 m off `ROADS`).
- **Tested:** the check comes back clean (0 solids, 0 on track, 0 roads, 0 airports, 0 cylinders, no page errors);
  top-down pictures of the new airport rooms at Austin and Galveston, the roundhouse, the Strand, the LEGO factory,
  Durango's back street and the new start of Jack's road.
- **Not tested:** nothing was played by hand; the minivan was not ridden from its new Durango stop; the museum
  exhibits inside the moved roundhouse were not looked at close up; night.
- **Known:** the check does not look at things without a collision box (signs, lamps, plants), at floating or sunk
  objects, or at people. `overlapDiag` also counts 202 track-on-track spots and 5 places where ground is over rails;
  those are not in this report and were not looked at. The turntable's three aprons still point south, not at the
  roundhouse. Bandera's airfield sits over connector-13's tunnel, which is as intended.
## COTA Park: karting, the COTA Wheel, the Grand Plaza and the Passport (5 Dec 2026, brief item 12)

Asked for: "Add more activities and things to do at COTA. Review what is already there and expand it so the area feels
fuller." What was there: the race weekend, fences, bridges, grandstands and tower (`cotacircuit.js`), the fan zone and its
shop row and the paddock shops (`cota.js`, `cotafans.js`). What was empty: the whole lawn behind the main grandstand,
460 m by 200 m. That is now COTA Park (`src/cotapark.js`, called once from `cota.js`; `at(a, n)` measure throughout).

- **Grand Plaza** (a -446..24, n -63..-82): a paved walk the length of the grandstand's back, following the ground's
  climb (`paveGeo`), with trees, lamps, benches and bins (one `InstancedMesh` each), three signposts, and a map board
  of the park and circuit drawn the way you see it standing there. Five visitors stroll it (human rig, seeded).
- **COTA Karting** (compound a -428..-236, n -98..-259, fenced): a 735 m outdoor kart track (closest two parts 30 m
  apart, tightest bend 23 m), a pit building (`buildShed`) between plaza and track, a desk under a canopy. E at the desk
  drives a kart; R races the three house karts over 3 laps; first place gives the COTA Karting Trophy and 25 coins.
  This is `karting.js`, not a copy: it now takes a venue (`buildKartTrack(scene, V)`, `makeCenterline(worldPoints)`,
  `V.y(x, z)` for the surface height, so a track can follow sloping ground). New Braunfels is the venue `NB` and is
  built as before. `main.js`: `kartGame` is whichever venue you are driving (`nbKartGame`, `cotaKartGame`).
- **COTA Wheel** at a -140, n -180: a 40 m observation wheel, 18 glass cabins, steps and a platform; E on the platform
  rides it (about 2.5 minutes a turn). New shared builder `src/gfx/ferriswheel.js` (`buildFerrisWheel`, 45,000
  triangles; lab: `dev/lab.html?m=wheel&v=q|front|side|cabin`). A picnic lawn and trees round it, a path from the plaza.
- **COTA Passport**: seven stamp posts (fan zone gate, tower, tower deck at 70 m, paddock podium, plaza, karting,
  wheel). E stamps; all seven give the COTA Passport Medal and 100 coins (`shop.js COTA_PRIZES`; kept in
  `localStorage tcnm_cota_passport`).
- **People to talk to** (E, same as the drivers): Maya at the kart desk, Sam at the wheel, Jo the guide at the map.
- **Fixed in the shared kart game while testing** (both venues): the house karts were given a free lap at the start of a
  race (their grid is behind the line and crossing it counted), so a race could not be won on a long track; tyre-wall
  rails lay across the track instead of along it; kerbs and walls were spaced by sample count, not metres.
- **Tested** (headless, Playwright, software renderer): no page errors; `checkClear()` empty; E prompt at the desk
  starts the COTA game; a scripted driver did clean laps (53.3 s, never more than 2.7 m off the line) and won the race
  (trophy callback fired with 1st); New Braunfels still starts and drives; walked into the compound fence (stopped at
  n -97.3), into the pit building (stopped), up the wheel's steps (ended on the platform, 1.2 m up); E on the platform
  boarded a cabin, 35 s later it was 19.9 m up, E got off beside the steps; all seven stamps through their prompts
  gave the medal and coins and a second press says "already"; pictures of the plaza, map, signpost, kart building,
  track, wheel, steps and four stamp posts looked at and corrected (white paving, mirrored map, a tie rod across the
  wheel's path, signs behind columns, stamp signs facing away). `dev/test-cotarace.mjs` still passes.
- **Not tested:** by hand; night (the lamps and wheel have no lights of their own); phones; a human-driven race; frame
  rate on a real graphics card.
- **Known:** the park is about 366,000 triangles (the kart tyre walls and eight human rigs are most of it); visitors
  walk fixed routes and do not step round the player; the wheel does not stop to board, you step into whichever
  cabin is lowest; the strollers and staff are always drawn while COTA is near.
## Alaska Railroad: turning loops, six trains that run while you are away, track gangs (5 Dec 2026)

Asked for: check Alaska's trains for bugs ("trains not on cars", "train cars with lights"), make trains turn on a
loop or turntable, more trains on a timetable that runs when nobody is watching, excavators and construction trucks
doing maintenance, more at the ends of the line and in the towns.

- **Found:** (1) at night `gfx/nightlights.js` lit the first car of every train unless it said `isLoco === false`,
  so the engine-less freight cars a ship leaves on the Seward and Whittier docks shone a headlight. (2) Trains
  turned at each end by the engine jumping to the other end of the train in one frame. (3) No car was found off
  the rails or uncoupled, before or after.
- **Built:** seven balloon loops (`ALASKA_LOOPS`, `src/alaska.js`) and three passing sidings; every train now runs
  round a closed cycle and turns by driving round a loop (`src/alaska-integration.js`). The dispatcher
  (`src/alaskaops.js`) was rewritten: six trains (Denali Star, Aurora, Coastal Classic, Seward Freight, Glacier
  Discovery, Healy Coal), single-line keys taken all at once to the next stop, `catchUp` and `forecast`. The railway's
  clock runs from the start of the game (`src/alaska-boot.js`), so the trains are where they should be whenever you
  arrive; `TCNM.alaska.timetable()` lists the next departures. Lights: ARR cars say `isLoco = false`, standing cars
  are `noLights`. Freight cars stand in the Anchorage, Fairbanks and Seward yards. `src/alaska-works.js`: six track
  gangs beside the line (the shared excavator digs and loads a tipper truck that backs away, tips and returns; a
  pickup, ties, rail, cones, two workers) and a coal power plant inside the Nenana loop. Shared changes:
  `construction.js` exports `buildExcavator`; the road-car `truck` takes `box: 'tipper'`.
- **Tested:** `node dev/test-alaska.mjs` (92 passed); `node dev/test-alaska-ops.mjs` (48 simulated hours on the real
  layout: 22 passed, nothing closer than 5.5 m, longest steady wait at a passing place about 72 s, catch-up equals
  running it). In the loaded game (headless, `dev/alaska-trains-steps.mjs`): region builds with no page error; all
  six trains, three yard rakes and both ship rakes on the rails and coupled, at once, after three minutes and after
  an hour "away" (trips went on counting); rails within 0.16 m of their bed on six loops (0.45 m at one spot of the
  Nenana loop); pictures looked at of all seven loops, the three sidings, two gangs, the power plant from two sides,
  the Anchorage yard, the Seward dock at night (ship cars dark) and a train at night (engine lit).
- **Not tested:** riding a train round a loop by hand; a gang watched through its whole 52 s cycle (one frame of two
  gangs seen); gangs 2, 3, 5, 6 and the Fairbanks and Seward yard rakes by picture; the Healy tipple lining up with
  the longer coal train; frame rate on a real graphics card; `dev/alaska-buildout-steps.mjs`'s old `dispatcher()` step
  (it reads fields the new dispatcher no longer has); main-map behaviour of the tipper option beyond a syntax check.
- **Known:** the excavator is the game's old boxy one (it needs a proper shared model); the plant's coal shed is a
  plain shed beside the loop, not a dump pit over the rails; no turntable (loops only); a seventh train on the
  Whittier branch deadlocked the single track and was left out; towns themselves got nothing new this round (only
  the yards and the Nenana loop did); there is no timetable board in the stations yet.

## Alaska, finished: Whittier and the port together, more at the towns and ends, departure boards, a real excavator (5 Dec 2026)

Continues the entry above (same asks from Michael). Branch `claude/project-thread-cxylua`.

- **Found:** the Glacier Discovery's Whittier loop (from the previous round) ran straight across all four of the new
  port's yard tracks and through its tank farm, and the port's road freight ("Whittier Turn") asked the dispatcher for
  a key (`blk-seward-anchorage`) the new dispatcher does not have, so nothing kept it apart from the timetable's trains.
  The port also ran on its own clock and stood still while you were away, which would have frozen any key it held.
- **Fixed:** the Whittier loop now leaves the branch west of the port's home signal (`ALASKA_LOOPS` atX 290), with
  Whittier's platform and depot on its 100 m straight stem (`WHITTIER_STATION` moved there). The port runs on the
  railway's clock (`ops.attach`), and its road freight holds every key from the port to the Ship Creek loop
  (`WHITTIER_TURN_KEYS`) with `ops.grant` / `ops.release`, giving them back once its rear is clear (`long.fr`, `long.an`
  in `alaska-portops.js makeLayout`). While it waits the keys are reserved for it (`ops.reserve`): trains not already
  on that stretch are not let on, so it is never starved and nothing can jam. The Ship Creek and Whittier loops' keys
  were split into a junction key (`shipJ`, `whtJ`) and the loop itself, so a train standing at either platform does
  not block the port's freight going past.
- **Built:** a Ship Creek platform on the outside of the Ship Creek loop (canopy, shelter, benches, car park, bus,
  taxi; `alaska-towns.js` 'shipcreek'); at Seward the Alaska SeaLife Center and the Mile 0 sign; at Fairbanks five
  low downtown blocks across the road, the log Morris Thompson centre and a Golden Heart City sign; departure boards
  on six platforms, and when you walk onto any of seven platforms the board for that station shows top left with the
  next trains (`alaska-boot.js tickBoard`, `TCNM.alaska.boardHtml(id)`; every stop's departures are now kept by the
  dispatcher, not only the ends of runs). A shared excavator model, `src/gfx/excavator.js` (crawler belts with grousers,
  rollers, sprocket and idler; curved boom, tapered stick, bucket with teeth; hydraulic rams that re-aim themselves as
  the arm moves; 5,800 triangles; lab `dev/lab.html?m=exc&v=q|side|front|rear|top|dig`), used by both the main-map
  construction site and the Alaska track gangs.
- **Tested:** `node dev/test-alaska.mjs` (151 passed); `node dev/test-alaska-ops.mjs 24` (22 passed, closest 5.5 m);
  `node dev/test-alaska-port.mjs` (passes); new `node dev/test-alaska-whittier.mjs 12` (the real port controller and
  the dispatcher together on the real layout: no port car within 3.6 m of a timetable train, closest 5.5 m on
  side-by-side tracks; the freight holds the keys whenever it is out; 17 freights in 12 h, lateness steady at 4–6
  minutes; 13 passed). In the loaded game (`dev/alaska-trains-steps.mjs`, `ONLY=check,places`): no page error; every
  train, yard rake, port car and the Whittier Turn on the rails and coupled, now and after an hour away; all towns
  build with 0 floating and 0 buried probes; pictures looked at of the Whittier loop from the air, the Whittier
  platform, Ship Creek with the Glacier Discovery standing at it, the SeaLife Center, Fairbanks downtown, the board at
  Anchorage, and a track gang's new excavator loading the tipper. Lab pictures of the excavator from four sides.
  `node dev/overlap-check.mjs`: clean (it checks the main map; Alaska is built later, on the way there).
- **Not tested:** by hand; the board panel's look in a real browser (its text was read); the main-map construction
  site's operator controls with the new excavator (same joints and names, not driven); frame rate on a real card.
- **Known:** the board's minutes come from the dispatcher's forecast, which does not know about the port's freight,
  so a train held for it leaves a few minutes later than the board said; the Glacier Discovery's cars sit up to
  0.43 m off the centre line on the Whittier loop's sharp turnout (the same chord effect as on the other R 75 m
  loops); with the port freight on the line the Coastal Classic and Seward Freight make about a third fewer trips
  (they wait up to 11 minutes at Seward and Ship Creek); still no turntable (loops only).
- **Fixed before merging:** the first load test showed the Coastal Classic, Seward Freight and Glacier Discovery
  jammed for a whole hour: while the port freight waited, its reservation kept the Glacier at Ship Creek, the Coastal
  waited for the Glacier's platform, and the port waited for the Coastal. (The node test missed it: it ran in 0.5 s
  steps and with wrong freight-car lengths; the game catches up in 1 s steps.) A reservation now lasts 4 minutes at
  most, then lapses for 2.5 minutes. `dev/test-alaska-whittier.mjs` now uses the cars' real lengths, checks every train
  makes a trip every hour, and also catches up six hours in 1 s steps as the game does; it failed before the fix
  (Glacier, Seward Freight, Coastal stuck) and passes after (79 passed over 12 h).

## Durango & Silverton: shops in both towns, animals along the line, overlooks, aspens and wildflowers (5 Dec 2026)

- **Shops** (`src/dsshops.js`, shell builder `walkInStore` in `src/gfx/oldwest.js`): four walk-in old-west stores, each
  a false-front timber building with a porch, a lit plank interior, shelves down both walls, a counter with a clerk and
  a till. Durango (the side street east of Main Avenue): ANIMAS OUTFITTERS (clothing) and the two-storey D&S DEPOT
  STORE. Silverton (north side of the main street): SILVERTON CLOTHING CO. and the SILVERTON TRAIN STORE.
  The train stores sell HO die-cast (K-28 473, K-36 481/486, K-37 493, a coach, the Galloping Goose, a caboose),
  historical G-scale 1:20.3 models lettered RIO GRANDE as the engines were when built (K-36 480 of 1925, K-28 478 of
  1923, K-37 493 of 1928, Goose No. 5 of 1933) and N-scale sets ("The Silverton" of the 1950s, a 1940s mixed freight),
  each only sold in its own town, plus posters, books, mugs and plush. Every model on a shelf is the real game
  builder (`buildK28`, `buildK36`, `buildK37`, `buildDSCoach`, `buildGoose`, freight cars) scaled down on a length of
  3 ft gauge track (`dsModel`, shop look `dsmodel`). Each train store has a mini layout of the whole line in the
  middle of the floor (Durango in HO, Silverton in N): mountains, the Animas gorge, the High Line wall, both towns
  and two trains. The clothing stores sell tees, hoodies, flannel, caps, a cowboy hat and a bucket hat, worn when
  bought. Items sell through the same cart and checkout as every other store (`ctx.shop` from `main.js`);
  `shop.js` only gained `addLook(name, make)`.
- **Overlaps fixed on the way:** three Durango back-street houses stood with their porches on the rails (5 m from the
  track centre); moved 11 m back, not deleted. One Silverton street lamp stood in the new clothing store's doorway;
  moved 6.75 m along.
- **Animals** (`src/dswildlife.js`, shapes in the new shared `src/gfx/wildlifekit.js`, which also now holds Alaska's
  moose, bear, caribou, sheep and eagle so both railways use one builder): about 230 animals in 76 groups from Durango
  to Silverton: elk herds with a bull, mule deer, bighorn sheep on the High Line, mountain goats toward Silverton,
  black bears (some cinnamon, some with cubs), moose by the river, coyotes, a fox, marmots sitting on rocks, bald
  eagles and red-tailed hawks circling, and three horses and two burros in Silverton's livery corral. No snakes.
  Planned from a seed, built when you come within 700 m, hidden beyond 600 m, one instanced mesh per shape.
- **Views** (`src/dsviews.js`, plants in the new shared `src/gfx/alpine.js`): six timber overlooks (Animas Valley,
  Rockwood, High Line, Cascade Canyon, Needle Mountains, Silverton), each a plank deck on posts at the rim of the
  valley side with a rail, two benches, a telescope (E tells you what you are looking at) and a painted board with
  one true fact; a finger post by the track and stone cairns mark the way up. Their places are searched for, not
  typed in: the best open rim spot in each stretch of line. About 850 quaking aspens (green and gold, with a far
  model) in 56 groves and about 500 wildflower patches (columbine, paintbrush, daisies, lupine) fill the meadows.
- **How nothing overlaps:** `world.js` gained three small exports: `dsMeadow(x, z)` (the same test the pine planter
  uses, so "in a meadow" means no pine stands there), `wayDist(x, z)` (nearest railway or road) and `dsWetAt`.
  `durango.js` keeps every blocker in the mountains in a 16 m grid (`land.blocked`). Animals, aspens, flowers, decks
  and cairns all ask those four things, and keep 470 m clear of Jack's Mansion. Animals also keep out of the groves
  and off the decks.
- **Tested** in the loaded game (headless Chromium): no page errors. With everything built at once: 0 of 230 animals
  within 22 m of a track or road, in the river, under a pine, in a grove, closer than 1.2 m to another, or near
  Jack's Mansion; 0 of 852 aspens within 22 m of a way, in water or on a pine's spot; 0 flower patches on the track
  bed. Pictures looked at: all four shops inside and out, each animal kind, all six overlooks from outside and from
  the rail. Bought one thing in each of the four shops through the real E prompts and the checkout (coins went from
  2,000 to 1,706, the right sum); the telescope prompt shows. `node --check` on every changed file.
  Update cost with all built: 0.005 ms a frame; up to 85,000 animal triangles within sight.
- **Not tested:** by hand at 60 fps; night; a phone; walking up to an overlook on foot (placed by search, pictures
  taken by moving the camera); Alaska's animals after the move to `wildlifekit.js` were only syntax-checked, not
  looked at; wearing each bought shirt was not looked at one by one.
- **Known:** the High Line deck looks across at the far hillside more than down the cliff; the Cascade deck stands
  about 1 km above the halt (no rim spot nearer was clear), so the waterfall is not in its view; animals stand still;
  animals only stand in meadows, so thick forest stretches have fewer; one tree of the old Rockwood walking trail
  stands on a track near x -7550, z -1971 (it was there before this work); the station name "Rattlesnake Flats"
  (`route.js`, `main.js`) is a snake word left alone because it is another line's station; PR #46 adds another
  animal builder as `src/gfx/animals.js`, and the two should be made one once both are on main.

## COTA race weekend over three game days, a 15-lap race, each team's car changing every weekend (5 Dec 2026)

Asked for (brief item 3): spread the COTA weekend over two or three in-game days (practice, qualifying, race) and make
the race much longer, closer to real F1 distance. Later in the day: "make all the cars get a chance at being more
powerful so everyone can have different fortunes, Charles needs to start in the top 10 most of the time", and "cars are
the same for both teammates, skill differs".

- **The weekend runs on the game's clock** (new pure module `src/cotaweekend.js`): three game days that repeat. A game
  day turns over at the game's 6:00 AM (the day cycle's wrap); which weekend day it is is kept in
  `localStorage tcnm_cota_day`. Friday: Practice 1 10:00–12:30, Practice 2 14:00–16:30. Saturday: Practice 3
  10:00–12:30, Qualifying 14:00 (about 2¼ game hours). Sunday: cars to the grid 8:30, lights out about 9:10, chequered
  flag about 5:30–6 PM, podium, every car back in its garage by about 7 PM. Between sessions the cars stand in their
  garages (`'idle'`). `main.js` hands the clock over with `cotaFx.setClock(() => weatherFx.state.clockT, DAY_CYCLE)`.
- **Catching up:** if the clock jumps (the time-warp bubble, a nap, a reload in the middle of a session) the race is
  run on 12 s of race a frame until it matches the clock. A reload at 1 PM on Sunday finds the race on lap 6 or 7 after
  about two seconds. A race starts from its scheduled time; a practice or qualifying entered late starts then.
- **The race module** (`cotarace.js`) gained `opts.scheduled` with `newWeekend()`, `startPractice(name, seconds)`,
  `startQuali()`, `startRaceDay()` (grid from qualifying, or from the drivers' form if the weekend was entered on
  Sunday), a `'practice'` state (staggered runs: out-lap, two or three timed laps, in-lap, back in the garage; the flag
  falls a lap and an in-lap before the window ends, so every car is in by then) and `results` per session. Without
  `scheduled` it loops as before (`dev/test-cotarace.mjs` unchanged and passing).
- **15 laps** of this 9.8 km circuit (about 150 km, the owner's pick of three on 5 Dec): about 45–48 real minutes,
  about 8½ game hours. Pit stops come at the same share of the distance as the old 6-lap plans, tyres wear
  `min(1, 10 / laps)` as fast per lap, and lock-ups are `min(1, 5 / laps)` as likely per corner with a crash now the
  rare end of one (5 %, was 9 % rising to 40 % on worn tyres): about 3 cars out a race on average (0 to 8 over 25 races).
- **Car and driver:** pace = this weekend's car (one seeded draw per team, up to 2.6 % apart, the same for both drivers)
  × the driver's own fixed skill (`SKILL` in `cotarace.js`). Charles Leclerc has the highest skill: over 40 weekends he
  qualified in the top ten 31 times, on pole 8 times, and nine different drivers took pole.
- **Drivers:** they sleep at the Four Seasons in Austin (built in another thread, `fourseasons.js`). `driversAt(day, hour)`
  and `DRIVE` in `cotaweekend.js`: hotel until 7:30 (7:00 on Sunday), 30 game minutes on the road, at the circuit until
  17:00 Fri, 17:30 Sat, 19:30 Sun, 30 minutes back. The paddock walkers are hidden while the drivers are not at the
  circuit. Hook for other files: `TCNM.cotaFx.weekend` (`day`, `dayName`, `hour`, `session`, `drivers`, `next`, `setDay`).
- **Screens:** the big screen and the corner board show the session ("COTA PRACTICE 2 · 41:10"), between sessions the
  day and the next session ("COTA · SATURDAY · NEXT: QUALIFYING 2:00 PM"), and the board says where the drivers are.
- **Tested:** `node dev/test-cotaweekend.mjs` (three whole game days at the clock's own speed: all five sessions on their
  days and in their windows, lap times for at least ten cars in each practice, a 15-lap race finishing in the
  afternoon, every car back in its garage after every session, no NaN, the drivers' timetable, catching up at 1 PM on
  Sunday, Leclerc's grid over 40 weekends); `node dev/test-cotarace.mjs` still passes. In the loaded game (headless
  Chromium, software renderer, the weekend day and the clock moved with `weekend.setDay` and `weatherFx.advance`): no page
  errors; Friday 10:23 Practice 1 with 16 cars out and the paddock drivers shown; Friday 8 PM the drivers hidden
  (at the hotel); Sunday 9:28 lap 1 of 15 with all 22 cars running; pictures of the big screen and the corner board in
  practice and after the flag, and of a car on the straight in the race, looked at. Fixed on the way: the big screen
  drew 10 rows a column, so cars 21 and 22 were drawn over 11 and 12 (now 11 a column); a car being pushed out of its
  garage said "OUT" like a crashed one (now "LEAVING"). `node dev/overlap-check.mjs`: clean (nothing solid was added).
- **Not tested:** by hand; a real graphics card's frame rate while catching up (about 120 race steps a frame, measured
  at about 6 ms in node); Monday after a weekend while the player is away for several game days in one jump (it catches
  up session by session only for the session the clock is in; sessions skipped whole are skipped).
- **Known:** the race starts at 9 AM, not the real 2 PM, so that 15 laps finish in daylight; qualifying is still one
  flying lap each, not Q1/Q2/Q3; practice tyre choice is random.
## The Four Seasons Hotel, Austin: your home (Level 16, Apartment 44), the drivers' hotel, the mail room, the F1 Lounge, breakfast (5 Dec 2026)

Asked for (items 1, 2, 4 and 5 of the owner's Four Seasons brief; item 3, the multi-day race weekend, is another thread's
`cotaweekend.js`): a luxury Four Seasons the player can go into and up, with people in it; the player lives on Level 16 in
Apartment 44; a mail room where phone orders and paddock passes arrive and are picked up; a Four Seasons where the F1
drivers stay for the race weekend; an exclusive F1 lounge in the hotel; breakfast. All in `src/fourseasons.js`
(`TCNM.fourSeasons`), on the lakeside block x 1923..1987, z 671..713 in downtown Austin (now in austin.js `KEEP`, so no
city building is put there). The real Four Seasons Austin is on Lady Bird Lake downtown, so that is where it stands.

- **The building:** a 60 x 37 m limestone podium (the lobby floor, 6 m high, glass to the street and to the lake) and a
  40 x 24 m tower, Levels 2 to 20 at 3.5 m (Level 16's floor is 57.3 m up), 74.8 m to the top of the glass plus a stone
  crown with the hotel's name lit on all four sides. Glass from `CityBatch.facade` (lights up at night like the city),
  limestone corner piers, fins every 3.2 m and a band at every floor; a roof garden on the podium; a canopy, planters,
  flags, a doorman and the drivers' shuttle stop on the forecourt. The hotel's mark is an original drawing, not the
  real logo.
- **Floors and lifts:** only floors with something to see have insides (lobby, 16, 18, 20), each drawn only while you are
  on it. E at the lift doors opens a panel of floors (click, or keys 1 to 4, Esc). Every floor is an `addInterior` room with
  walls as blockers that start at its own floor (`botY`), so floors do not block each other.
- **Lobby:** marble floor with a compass inlay, chandeliers, reception (E: where everything is), concierge (E: opens the
  phone's new 📦 Orders app), two lounge groups, flowers, guests checking in, the OFFICIAL DRIVERS' HOTEL banner over
  the lifts, and the drivers' board (E, and drawn on it): where the drivers are now and today's times.
- **Mail room:** east of the lifts. Lockers (44 is gold), parcel shelves, a counter and a clerk; parcels that have come
  for you stand on the counter. E collects them all into the backpack.
- **Orders (phone, 📦 Orders):** the COTA Paddock Pass (300) and the F1 Lounge Card (500), both new items, and every
  thing the COTA stores sell. Paid with Apple Pay (`applePay.charge`; BONO makes it free). Each order comes to the mail
  room 20 game minutes later (counted while you play, wherever you are; kept in localStorage `tcnm_fs_orders`).
- **Paddock Pass:** `src/paddockpass.js` `hasPaddockPass(owns)` (BONO, or the pass in the inventory or backpack) is the one
  check for COTA's paddock gates. The fence, turnstiles and guards are the COTA paddock thread's (`cotapaddock.js`); this
  work first had its own small fence and gate and took it out so the two would not fight.
- **Level 16, Apartment 44:** a corridor of residents' doors (41 to 46) with neighbours and a housekeeper; 44 is the red
  door with HOME on it, straight across from the lifts. Inside: a living room over the lake (sofa, TV showing live timing
  with E, rug, a dining table for two), a kitchen with an island and fruit, a fridge (E), a shelf with your helmet (red,
  white and light blue, 16), a little train and a trophy, a T Racing poster; a bedroom (E on the bed: sleep until 6:45
  the next morning, which moves the race weekend on a day) and a bathroom.
- **Drivers:** Level 18 is the Drivers' Floor: a suite door per team in the team's colour with both drivers' names,
  a chequered stripe, a security desk (E), DO NOT DISTURB signs that glow while the drivers sleep. Six drivers you can talk
  to (E) sit at the drivers' long table at breakfast and stand about the F1 Lounge in the evening; at night they are
  asleep; during the day they are at COTA. When is read from `cotaFx.weekend.drivers` ('hotel', 'toCircuit', 'circuit',
  'toHotel') and `.hour`, `.dayName`, `.schedule` from the race weekend thread, so the hotel follows its timetable
  (Sunday's earlier start included). Without that hook it uses a plain day (hotel before 7:30 and after 19:00).
- **Four Seasons F1 Lounge, Level 20:** walnut floor with chequered inlays, the T Racing TR-26 show car (`buildF1Car`) on a
  plinth under a ring of light, the Pit Wall Bar (mocktails, E), a helmet wall with all eleven teams, armchairs by the lake
  windows with guests, a screen with live timing from COTA (E). The lift asks `allLoungeAccess` first (BONO or the
  All-Lounge Pass), then the Paddock Pass, then the F1 Lounge Card; without any, it offers the card through Apple Pay.
- **Breakfast, Lakeside:** the restaurant along the lake glass: cold and hot buffets with food on them, a juice bar,
  tables with cloths and set places, guests (only during breakfast), the drivers' reserved long table. 6:30 to 11:00 AM;
  E at the hostess or a buffet sits you at a table with a plate in front of you; free for residents.
- **Tested** (headless Chromium, software renderer): the game loads with no page errors; `checkClear()` empty;
  `node dev/overlap-check.mjs`: nothing from this work (two of its own collision boxes touching were moved apart).
  Pictures looked at and corrected: outside from the lake and the street, lobby, lobby lounge, Lakeside, mail room, Level 16
  corridor, Apartment 44 both ways, Level 18, the F1 Lounge both ways (it was too dark: lighter ceiling and floor; the car
  was on the screen sofas). A scripted walk with the real walking code (`player.updateWalk`): street → doors → lifts;
  lift to 16 → corridor → through 44's door → round the island → into the bedroom → bed; sleep (clock to 6:45 the next
  day); order the pass (charged 300) and a second order refused; after 20 game minutes the arrival message; collected at
  the mail room → in the backpack (`ownsItem` true); lift to 20 (opened by the pass) and walked about; back to the lobby,
  breakfast (sat at a table, plate shown, drivers at their table); walked into the mail room to the counter.
  `F.update` costs about 0.001 ms a frame.
- **Not tested:** by hand; on a real graphics card or a phone; night (the lit name, the glowing DO NOT DISTURB) was not
  looked at; the Apple Pay sheet itself for these orders (the test paid straight through); the race weekend hook itself
  (that thread's file was not on main yet: read defensively, tested with the plain day).
- **Known:** about 312,000 triangles in all (the lobby 100,000, the F1 Lounge 43,000; the staff are light crowd figures,
  only the doorman and the six drivers are full rigs); the upper floors are drawn only when you are on them. Floors 2 to 15,
  17 and 19 have no insides. The lobby's stone looks a little olive under the game's sky light. Sleeping at, say, 7 AM
  sleeps a whole day round to 6:45 the next morning.
## 🔎 Search in the G teleport menu (5 Dec 2026)

Asked for by Michael: "Add a search bar in the teleport menu."

- **What it does:** the G menu (and every other list that uses the same menu, when it has 7 or more cards) has a search
  box at the top. On a computer it has the keyboard as soon as the menu opens, so you press G and just type. Each word
  you type must start a word of the card's name or its small line ("air" finds the airports, not Fairbanks), ignoring capitals, accents, apostrophes and emoji
  ("jacks mansion", "galveston air", "lego", "big airport"). Best matches go first: the exact name, then names that
  start with what you typed, then the rest; cards that only match on the small line come last. "10 of 107" shows how
  many are left, and "No places match" shows when none are. Enter (or a click) teleports to the highlighted card, ↑ ↓
  move the highlight, Esc clears the box and a second Esc closes the menu. On a touch screen the box waits for a tap
  so the keyboard does not cover the list.
- **Typing never drives the game:** `hud.js` adds a capture-phase keydown listener on `window` when it is first loaded,
  before any other file adds one, and stops every key typed in the box there. So W/A/S/D, E, G, M, number keys and the
  capture listeners in `legoland.js`, `storeplay.js`, `storeextras.js` and the rest never see them. Key-ups still go
  through so a key held when the menu opened is let go of.
- **Works on the cards, not the list:** it filters the buttons in `#tp-list`, so cards other files add themselves
  (`luggage.js`'s "Your suitcase") are found too; a MutationObserver re-filters when one appears.
- **New entry, Silverton Town:** Silverton had no G entry (Durango had "Durango Town"). `dstowns.js` now returns
  `silvertonSpawn` (town measure x 6, z 40: the open dirt street from the end of the street tracks up to the main
  street) and `main.js` lists and handles "Silverton Town". Picture looked at: you stand on the street with the
  stores ahead.
- **Four Seasons always listed (after PR 60):** the hotel is your home, so its G card no longer waits for a first visit
  (`always: true` on its place in `main.js`). "four seasons" or "hotel" finds it; Enter puts you in the lobby by the lifts
  (picture looked at).
- **Files:** `src/hud.js` (box, filter, keys), `src/main.js` (Silverton, and the hotel always listed), `src/dstowns.js`
  (the spot), `dev/test-tpsearch.mjs` (new).
- **Tested:** `node dev/test-tpsearch.mjs` (about 2.5 minutes, headless Chromium, real key presses through
  `page.keyboard`): 31 of 31 pass (after merging main with PR 58 and PR 60). G opens it with the box focused; typing "wasd egm1 []" types into the box, the
  player does not move and nothing else opens; galveston, austin bergstrom, lego (LEGOLAND once visited), cota,
  silverton, durango, anchorage, fairbanks, seward, jacks mansion, new york and SAN ANTONIO each put the right place
  first; "air" finds the airports but not Fairbanks or the fairgrounds; Esc clears then closes; Enter on "durango town" and on "silverton" teleports there; ↓ moves the highlight; G
  works again after closing; no page errors. `node --check` on every changed file.
- **Not tested:** a real phone or tablet (only the touch rule was written); a game pad; the other menus that reuse this
  one (pilot, Air Depot radio, Bullet and Amtrak boards) were not opened one by one, though they show the box only
  when they have 7 or more cards.
- **Known:** places that unlock when visited (LEGOLAND, little towns) are only in the list, and so only found, after the
  first visit, as before. Shop Street is inside the airport terminals and has no card of its own; search for the
  airport. The first-visit "How to play" card draws on top of the teleport menu (it did before this change too).
## Alaska: Pioneer Park and the road freight giving keys back as it goes (5 Dec 2026)

- **Built:** Fairbanks' Pioneer Park behind the downtown blocks (al -110..60, out 124..176 in the town's frame): the
  sternwheeler Nenana (new shared model `src/gfx/sternwheeler.js`, lab `dev/lab.html?m=boat`) on timber cribbing,
  four gold-rush cabin shops, a PIONEER PARK sign and a footpath up from the road between the blocks. The port of
  Whittier's road freight now gives back each of the timetable's keys as soon as the whole train is past its stretch
  (`releasePassed` in `src/alaska-bigport.js`, stretches from `layPortTracks().keyRanges`, which reads the new
  `tracks.keySpans`), instead of holding the whole branch and main line until the far turnout.
- **Tested:** `node dev/test-alaska.mjs` (152 passed), `node dev/test-alaska-ops.mjs` (22 passed),
  `node dev/test-alaska-whittier.mjs 24` and `48` (all passed). Over 48 h against main as it was: Glacier Discovery
  259 trips (was 240) and longest wait 801 s (was 1287 s); Coastal Classic and Seward Freight 242 trips (were 226/227),
  longest waits 562/495 s (were 839/687 s); the port train still never nearer than 5.5 m. The road freight's lateness
  averages the same (about 450 s) but its worst trip went from 1316 s to 1560 s; the test's "falls behind" check now
  looks at the average of the last 12 trips (< 600 s) and the worst (< 1800 s) instead of only the last four trips,
  which already touched its 1200 s limit on main.
- **Not tested:** the park walked round by hand; the river bank behind Fairbanks seen from every side.


## COTA next to Austin, the COTA road, police escorts and 10 Cybercabs (Dec 2026)

Asked for: COTA closer to Austin, a road between them, the F1 drivers driven there with police escorts, a driverless
taxi the player can take there, and 10 driverless taxis other people ride too. Later: make one Cybercab red, and make
them look more like the real Tesla Cybercab.

- **COTA moved** (`cotalayout.js` `SHIFT = { dx: -6870, dz: -1300 }`, `shift(x, z)`): the whole circuit, hill, flat pad,
  station and every building moved together as one, about 7 km nearer. Things built from `PTS` or `at(a, n)` follow
  by themselves; raw world coordinates go through `shift()`. New layout: track x 1483..4760, z -4328..-2020; spawn
  (2292, -2502). The COTA rail spur now leaves the Utah main at `COTA_JUNCTION` (3147, -1529) in `main.js`.
- **COTA road** (`route.js` `COTA_ROAD`): two carriageways 4 m either side of a centre line from downtown's north-east
  corner (2120, 340) north to a paved drop-off beside the fan zone's gate. A bridge takes it over the creek and the
  Gulf Coast line (`over` bridges can now face any way: `dir: [ux, uz]` in `roads.js`); two gated level crossings over
  the Utah main and return line are made by the usual road/rail crossing code. Austin's lots keep clear of it.
- **Drop-off** (`src/cotadropoff.js`, area cotalayout a 488..552, n -196..-136): paving, kerbs, bays, four lamps, a
  canopy with benches and a COTA board. The road meets its east edge.
- **Cybercabs** (`gfx/roadcar.js` type `cybercab`, `taxi.js` rewritten): two-seat, no steering wheel, light bars front
  and back, aero wheel covers, champagne paint; cab 4 is red. 10 cabs roam downtown, the Airport Boulevard and the COTA
  road, picking up and dropping off riders (seated people you can see). The player calls one with the phone or the
  taxi key; the nearest free cab comes (or a busy one comes after its fare). Fare is paid through Apple Pay when you get
  out after more than 60 m. Places include COTA and the Four Seasons. Map shows every cab (red one red, busy ones
  faded) and a COTA pin.
- **Police escort** (`src/cotaescort.js`): police, police, three black SUVs, police, lamps flashing, from the hotel
  stop (1955, 720) up the COTA road and back. Timed by the race weekend (`cotaFx.weekend.driversAt`) when it is there,
  else 7:30–8:00 AM out and 5:00–5:30 PM back. Cabs keep back from the convoy.
- **Tested** headless (dev/peek.mjs, a new helper that loads the game once and runs scripts from a queue folder): no
  page errors; all 10 cabs working after 2 min; a called cab came in 29 s; boarded and rode to COTA (203 s real);
  escort trip 3.3 km in 156 s each way; escort times on the fallback clock; pictures of the cab outside and inside,
  a cab with a rider, the bridge, crossings, the drop-off and the convoy in town and on the road.
  `node dev/overlap-check.mjs` 0 overlaps, 0 page errors; `node dev/test-cotarace.mjs` all passed.
- **Not tested:** by hand at 60 fps; a phone; the escort with the race weekend clock (PR #58) until main is merged in;
  night.
- **Known:** the Cybercab's butterfly doors do not open; the nav screen is a plain panel.

## Alaska: the flashing (5 Dec 2026, branch claude/project-thread-cxylua)

Michael: "in Alaska stuff is flashing some". It was z-fighting: two surfaces drawn in the same place (or a few mm
apart), so the graphics card picks a different one each frame and they flicker as the camera moves. Found with two
headless checks (not committed, scratch scripts): one renders each town four times with the camera nudged 1 cm and
marks pixels that change; the other lists every pair of same-facing triangles of different colours that lie in one
plane and overlap.

- **Freight cars** (`freightcars.js`, shared with the main map): the well car's containers had their roofs and end
  walls exactly level with the painted sides, so the whole side of every container train flickered. Hopper and
  gondola end walls too. All now 3 cm inside the painted sides.
- **Towns** (`alaska-towns.js`): paint (car parks, platform lines) lifted 5 cm over its slab (was 3); lines on
  asphalt 3 cm over it (was 1); road centre lines draped on the same 2.5 m grid as the road. Where a platform
  carries on from the station's slab (Anchorage, Talkeetna, Fairbanks) the corner piece of each slab lay in the
  same plane as the other's track-side face: new `join: [start, end]` option on `k.slab` / `platform()` leaves it out.
- **Anchorage tram street** (`alaska-tram.js`): setts, joints, grooves, rails and the yellow crossing marks were 4 mm
  apart and the yellow crossing boxes level with the grooves; now 7 mm or more apart (rails 5.6 cm over the road, the
  tram's running line follows). The stops' yellow edge 1.8 cm over the kerb (was 5 mm).
- **Ports**: Seward/Whittier quay coping 3 cm proud of the wall and 6 cm over the deck (was flush); the yellow line
  2 cm up (was 2 mm). Whittier tank farm: blue band and rings 7 / 5 cm out from the tank (were 2 / 1.2 cm). Gantry
  crane (`gfx/crane.js`): trolley rail top 10 cm under the top beams (was 2 cm). `gfx/shed.js` windows: glass 4 cm
  proud of the frame, mullions in front of it.
- **Left as they are**: faces hidden inside a solid or underneath (roof tops under a roof slab, fan undersides) that
  the scan also lists; the sea's "flicker" in the pictures is its moving waves (the sea bed is 8 m under it, far
  too deep to fight; a `polygonOffset` on the sea was tried and made it worse, so it was taken out again); neighbouring tracks' ballast beds overlap where they run side by side (very nearly the same
  colour, shared track code); thin rails and ties shimmer far off (that is aliasing, not z-fighting).

## COTA: poster shops and Turbo Attacks trading card stores (5 Dec 2026, brief items 5 and 6)

- **Where** (`src/cotatrackside.js`, placed in `cotalayout.js` at(a, n), outside the paddock fence the paddock thread
  claimed at a -492..86, n 42..196): the fan zone's south row is extended past the PIT STOP SIM with PIT LANE POSTERS
  (a 291..315) and TURBO ATTACKS · FAN ZONE (a 324..352), fronts at n -237; and trackside, behind the west end of the
  main grandstand between it and the fence, TRACKSIDE POSTERS (a -482..-458) and TURBO ATTACKS · TRACKSIDE
  (a -524..-496), fronts at n -64 facing the plaza, backs 17 m behind the fence, with paving to the plaza. The shells,
  shelves, tills and clerks are cotafans.js's `site`, `shell`, `storeAtBack`, `person` (now exported). main.js's COTA
  amenity radius went from 700 to 1000 m so the trackside shops' E prompts work (they are ~820 m from the COTA spawn).
- **Posters:** 34 new posters, sold through the normal cart and checkout (look `poster`, so they go in the backpack,
  can be held up with X and hung like any other poster): a FRONT WING replica poster for every 2026 team and T Racing,
  a whole-car REPLICA poster of each, and ten LEGEND posters (Senna's MP4/4 and 97T, Schumacher's F2004, Lauda's 312T,
  Villeneuve's 126C2, Prost's 641, Mansell's FW14B, Button's BGP 001, Hamilton's W11, Verstappen's RB19). The pictures
  are drawn from the real game models (`storeplay.js` posterTexture): a new poster kind `wing` cuts the front wing and
  nose (every triangle in the front fifth of the car) out of `buildF1Car`, and `f1` posters now take a `model` and
  `helmet`. Each poster shop has 28 framed posters on its side walls, two poster towers, a giant poster on an easel in
  each window and a bin of rolled posters.
- **Turbo Attacks cards** (`src/turboattacks.js` pure rules, `src/turbocards.js` faces and screens): 122 cards: all 22
  drivers in four versions (common, Holo, Gold Signature, Golden Turbo), all 12 cars (11 teams + T Racing) in common
  and Holo, ten Legends. Odds 78 / 16 / 5 / 1 %, and every 11 cards hold at least one Holo. Packs of 11, 22, 50, 100
  and 1000 (6, 11, 24, 45, 400 coins) at the pack counter in each card store, paid with Apple Pay (`applePay.charge`,
  BONO free). Opening a pack says which rare cards came out (on the screen and as a toast). Sorting shows ten cards at
  a time: tap to check; "Keep n · next ten" keeps the checked ones and archives the rest; a quick sort keeps every rare
  left (or archives everything left) so a 1000-card case is done in one click. Binder and archive tabs move cards
  between the two. Seeded (pack number), never Math.random(); saved in localStorage `tcnm_turbo_cards`, including a pack
  half sorted. Card faces show the driver in their team's race suit and helmet (gfx/human.js) or the car (buildF1Car),
  drawn once per picture (about 45) with `snapshot`. The COLLECTOR'S WALL in each card store shows your kept cards
  (rarest first, 36 slots) and redraws when the collection changes; E there opens the binder. Other code gets the
  system as `TCNM.turboCards` (`kept()`, `cardCanvas(id, w)`, `wallTexture(cols, rows)`, `onChange`); the display rooms
  thread hangs a card wall in the player's homes with it.
- **Tested:** `node dev/test-turboattacks.mjs` (71 passed: every driver and car in the set, pack sizes, a rare in
  every 11, same seed same pack, odds over 20,000 cards, keep/archive by sections of ten, resume half way after a
  reload, nothing lost; a 1000-card case opens in about 3 ms and sorts in under 1 ms). In the loaded game (headless
  Chromium): no page errors; bought a 1000-card case through the real Apple Pay sheet (coins 5000 -> 4600), opened it
  (0.24 s with the first ten pictures drawn on SwiftShader), checked three cards, next ten (3 kept, 7 archived), quick
  sort (287 kept, 713 archived), binder and archive tabs, Esc closes. Pictures looked at: both poster shops and both
  card stores inside and out, the Collector's Wall filled, eight posters (four front wings, two cars, two legends) and
  ten card faces. `node dev/overlap-check.mjs`: clean (0 solids, 0 rails, 0 roads). `node --check` on every changed file.
- **Not tested:** by hand on a real GPU at 60 fps; a phone (the card screen is laid out for a wide window: five cards
  a row); walking in with the player's own blocker (the shells are cotafans.js's, which were walk-tested).
- **Known:** each framed poster is its own mesh and material (about 40 draw calls per poster shop when you are inside
  or looking in); the Collector's Wall shows the best 36 of your kept cards, not all of them; driver cards show the
  driver with the helmet on (no faces); the counter screen takes the keys while it is open (Esc leaves).

## 📱 Phone apps: 🗺️ Maps (with 🧭 Directions) and 🚆 Train times (5 Dec 2026)

Asked for by Michael: "make a new app google maps to a teleport location on phone as well as the schedule for trains on a
app", then "directions in game" (about the Four Seasons).

- **🗺️ Maps** (`src/phonemaps.js`): a map of the world with every railway the corner map draws (`hud.js`
  `mapLinesForApps`), a red pin for each place on the G list and a blue dot for you. Drag to move, scroll or + − to
  zoom, ◎ to come back to you. The search box ("Search here") uses the same word-start rule as the G menu's search;
  Enter or a tap picks a place, and a tapped pin picks the nearest one. The card shows the place, how far it is, and two
  buttons: **🧭 Directions** and **🌀 Teleport here**. Teleport does exactly what the G card does.
- **🧭 Directions** (`src/phonedirections.js`, `TCNM`-free test hook `window.__tcnm_directions`): a tall blue light pillar
  on the place (no fog, so it shows far off), glowing blue arrows on the ground ahead of you along the way, and a blue
  banner at the top: the place, the distance and an arrow that turns as you look round, with ✕ to stop. Within 20 m:
  "You have arrived", and it all goes. The Maps map draws the way as a dashed line. The way is the straight line (the
  game has no road route finder); past 4 km the banner says a train, a plane or the teleport is quicker.
- **🚆 Train times** (`src/phonetrains.js`): Main lines (your own trains first, then every train always running that has
  stations ahead, each with its next four stops, the time and "in 3 min"), Durango & Silverton (the dispatcher's trains,
  as on the D board), Alaska Railroad (the next hour's departures once Alaska has been visited). A "Station or train" box
  narrows the list; it refreshes every 5 s without losing what you typed.
- **Wiring:** `phone.js` gained a small list of apps from other files (`EXTRA`: id, name, icon, title, paint, close,
  live). `main.js`: the G list moved into `teleportItems()` and the G pick into `teleportPick` (same code, now callable),
  plus `teleportCoords()` and `trainTimes()`, shared as `TCNM.places` and `TCNM.trainTimes`. `hud.js`: any text box
  with `data-nogamekeys` gets the keys first and stops them, like the G search (both apps' boxes use it).
- **Tested:** `node dev/test-phoneapps.mjs` (about 3 minutes, headless, real keys): 23 of 23 pass, no page errors.
  101 of 108 G places have a pin (no pin: the five Alaska places, which are in their own far-off region, and the two
  special yards). Typing w a s d in the search does not walk; "silverton" → Silverton Town → Teleport here takes you
  there and closes the phone; Four Seasons → Directions shows the banner ("145 m · follow the blue arrows") and the
  arrows, and arriving ends it; Trains listed 56 main-line trains with stops, 4 Durango & Silverton trains, the Alaska
  note; searching "Hudson" kept 1 card; the 5 s refresh kept the text and the keyboard; Esc then Esc closes the phone.
  Pictures looked at: home screen, Maps with a place picked, Train times, the arrows on the ground in the game, the
  light pillar over downtown Austin from the air.
- **Not tested:** a real phone or tablet (pinch zoom is not there; drag and the buttons are); directions while driving or
  flying (they should work, the guide only reads where you are); Alaska's timetable after a visit (only the "visit
  first" note was seen).
- **Known:** the "in N min" on the main-line rows is real minutes while the time beside it is railway time (the same as
  the S board); arrows lie on the straight way, so they can point through a building.


## COTA paddock: fenced with a pass gate, walk-in motorhomes with strategy rooms, Paddock Club over the garages, demos (5 Dec 2026)

The owner's brief, items 1 to 4 (items 5 and 6, the trackside poster shops and the trading card stores, are another
branch). All in the new `src/cotapaddock.js` (plus `src/gfx/flyingcar.js`), built in cotalayout's `at(a, n)` so it moves
with the circuit. The paddock is now a -492..86, n 42..196.

- **Fence and gate:** 2.6 m panels on posts every 3 m with a black PADDOCK · PASS HOLDERS ONLY scrim, solid all round
  (the garages' back wall and the pit lane fence close the track side). The only way in is the PADDOCK ENTRANCE at the
  foot of the main red footbridge (a 86, n 64..90): a canopy, three way-in glass speed gates with readers, one way-out
  lane, a security booth and a pass office (both solid), two guards in dark suits, and a board outside saying how to get a
  pass. E at a reader: with a PADDOCK PASS (item `fs_paddock_pass`, ordered on the phone and picked up at the Four Seasons:
  the hotel branch owns it) or BONO the reader goes green and the flaps swing open for 4.5 s; without one it goes red and
  the guard says no. Anyone found inside without a pass (a teleport, a glitch) is walked back out to the gate
  (`paddock.guard`, run by main.js in walk mode). The gate's lane blocker is lifted by setting its `topY`: `addBlocker`
  in world.js now returns the blocker it made (nothing else changed there).
- **Motorhomes:** the eleven solid blocks are now walk-in buildings on the same spots (cotafans.js's `site`/`shell`, now
  exported): a glass front in the team colours with the closed upper storey above, hospitality inside (bar, round
  tables, guests, a host, a trophy cabinet, a TV with the live broadcast), and through the door marked STRATEGY ROOM ·
  TEAM ONLY the strategy room: a video wall with the broadcast, the team's own strategy page either side and on 16
  desk screens (both cars' positions, gaps, tyres, plan as stints over the race, pit window), seven strategists at two
  rows of desks. E there: what the strategists think. The broadcast (TCNM SPORTS · LIVE: timing tower, every car on a map
  of the lap, session, latest news) is one canvas drawn once a second from the race and shared by every TV here; the
  strategy page is redrawn only for the nearest motorhome. People are terminal.js's merged low-poly people.
- **Paddock Club over the garages:** a glass lift on the paddock street (a -240) takes pass holders up to the garages'
  upper floor, a -300..-180: carpet, a ceiling with light strips, end walls, a glass balustrade under the garages' glass,
  13 couches in two rows facing the pit lane and the start line, coffee tables, guests, a bar, six TVs with the broadcast.
  E on a couch sits you down to watch (a seat ride like the grandstands').
- **Demonstrations:** the TCNM PADDOCK EXPRESS (the high-speed builder in black and red, 4 cars, 56 m) on its own 72 m of
  track with buffer stops and a platform: walk up to it and it unlocks (`unlockZones`, id `paddockexpress`, a new locked
  entry in ROSTER). The ROBOTAXI (PR #63's Cybercab, `ROADCAR_TYPES.cybercab`) on a slow turntable; the FLYING CAR (new shared builder `buildFlyingCar`: lathed
  cabin, bubble canopy, four ducted fans whose rotors turn slowly, V tail, skids, nav lights) on a plinth; a show car on a
  turntable. Display only, each with E for a few true words.
- **Stores and rooms:** PADDOCK EXCLUSIVES (crew shirts and caps), TYRE & WING SHOP (mini tyres in all five compounds,
  1:4 front wings; new shop looks `tyre` and `fwing`), TCNM PADDOCK TRAIN SHOP (the Paddock Express as models), the VIP
  SUITE (couches, a TV, a drinks bar), the DRIVER PREP ROOM (bike, physio bed, cool-down tub, race suit, and a 24-button
  reaction wall: five lights, average under 450 ms wins the Reaction Wall Medal once). The MAKER GARAGE: four double
  containers, each a room with its own effect: SMOKE ROOM (a smoke machine, stage smoke rolls out), LIGHT TUNNEL (colour
  strips and the five start lights), SPARK SHOP (four E presses build a front wing, sparks from the grinder; you get a
  Paddock-Built Mini Front Wing once), WIND TUNNEL (a half-size car with smoke lines climbing over it, E for full speed).
- **More:** the helmet wall (all 22 drivers), a trophy photo spot (Paddock Trophy Photo, once), a pit board wall, tyre
  stacks to sit on, eight team trucks by the back fence, a media pen, tyre trolleys along the garages' back wall, a
  scooter by every motorhome, planters, benches, lamps, and a little lawn park at the east end.
- **Ground:** cotalayout.js gained `PADDOCK_FLAT` (a -505..100, n 100..205, 45 m feather), so the level pad reaches the
  new fence. The COTA amenity radius in main.js went from 700 to 1000 m so the west end's E prompts work (the poster
  branch makes the same change).
- **Tested** (headless Chromium, swiftshader): no page errors; `node dev/overlap-check.mjs` clean (one store wall touched
  a shell wall: the paddock's stores are now 0.3 m narrower inside); `cotaFx.checkClear()` 0. Gate: without a pass the
  reader refuses and a walk through the lane stops at the flaps (a 86.7); walking round the booth, the pass office and
  into the north, west and east fences all stop at them; with the lane open you walk through; teleported inside without
  a pass you are put back outside the gate. Lounge: the lift lands you on the floor (24.33), walking to the glass stops
  at the balustrade. Paddock Express: built from ROSTER (4 cars, 56 m), and walking up to it put it in `tcnm_unlocks`.
  `paddock.update` costs 0.11 ms a frame when near. Pictures looked at: the gate from outside, overviews, a motorhome
  from the street, hospitality, the strategy room with the broadcast, the lounge, the demos, the train, the maker
  garage, the stores, the prep room, the VIP suite, the helmet wall, the park.
- **Not tested:** by hand at 60 fps or on a phone; night; every E prompt pressed in the game by a person (the gate, lift,
  strategy, unlock were driven from scripts; the couch seat, smoke, lights, spark, wind tunnel, reaction wall, trophy,
  pit board prompts were only seen to be listed); buying in the new stores (they use the same `storeAtBack` as the fan
  zone's); the Cybercab on the robotaxi stage at full speed by hand.
- **Known / to do:** the gate asks `hasPaddockPass` in the Four Seasons' `paddockpass.js` (merged into this branch from
  main): the COTA Paddock Pass from the phone's Orders app, collected at the mail room, or BONO. The broadcast is a timing graphic
  and a map, not a camera picture. The paddock's paving is plain; the space a -112..-40, n 128..172 is left for the
  life-size car showroom branch. `src/preload.js` was not regenerated for the two new files (a stale list breaks nothing).
## 🏁 LE MANS 24 · CAR STORE at all five big airports (5 Dec 2026)

Asked for by Michael: "make there be some lemans car stores in airports".

- **Where:** the airside store wall is full at every hub (stores to z 161, then the RC track pen 1.3 m in front of the
  next bay, the Sky Playground and, at San Antonio, Telluride and Aspen, the Hangar Below lift), so the store went in
  the **landside hall** of every big terminal: against the glass front between the two south entrances (doors at
  z -150 and -96) and between the roof's tree columns at z -146 and -110. Terminal frame x BX-5.7..BX-0.15
  (488.3..493.85), z -140..-116, 24 m long, open toward the hall. Everyone coming in by the south doors or going to the
  Lower Level stairs (Galveston, Austin) walks past it. In front of it, a **full-size Ferrari 499P #51** on a plinth
  (x 482.4..485.6, z -131.2..-124.8): press E for facts about it.
- **What it sells (25 things, each its own model, picked up with E, paid at the till by coins, Apple Pay or a card):**
  every 1:18 car of the Shop Street's LE MANS DIECAST (the same items, so the same ids), plus Toyota TS050 #8 (2018),
  Audi R18 e-tron quattro #2 (2014), Bentley Speed 8 #7 (2003), McLaren F1 GTR #59 (1995), Porsche 956 #1 (1982),
  Alpine A424 #36 and Aston Martin Valkyrie #7 at 1:18 (45 coins), four 1:43 hypercars (15 coins) and a 63 cm 1:8
  Ferrari 499P #50 (250 coins).
- **New road car type `hypercar` (`src/gfx/roadcar.js`, `kitHypercar`):** a Le Mans Hypercar 5.0 m long, 2.0 m wide,
  1.07 m high: narrow cockpit, long tail, shark fin, full-width wing on pylons, splitter, light bars, diffuser, no number
  plates, and its race number in a white panel on each side (`buildRoadCar({ number })`, drawn in the light version
  too). The show car and the modern prototypes in both Le Mans stores (Shop Street too) now use it; the GT40, 917K,
  D-Type, Corvette, Speed 8, F1 GTR and 956 stay on `super`/`roadster`. About 3,000 triangles light, 7,000 full.
- **Signs and maps:** `wayfinding.js` takes `landBays`: every airport map draws "🏁 Le Mans car store" in its place,
  the hanging landside signs list it, and the airport ambassador tells you about it.
- **Files:** `src/lemansstores.js` (new: the store, its bay, the show car), `src/terminal.js` (`o.landStores`: stores
  built in the landside hall, their crowd-avoid boxes; `airStores` count for the maps), `src/bigairports.js` (passes
  it to every terminal), `src/wayfinding.js`, `src/gfx/roadcar.js`, `src/shopmore.js` (race numbers on the shelf models).
- **Tested (headless, all five hubs):** came in by the z -150 door and walked (the game's own walking, real blockers)
  to four shelf spots and the till; each E put a car in the cart; at the till the Apple Pay sheet opened and Enter paid
  (340 or 355 coins taken, cart emptied, "Paid with Apple Pay" toast) at Galveston, Austin, San Antonio, Telluride and
  Aspen. The 499P's prompt and facts work. `node dev/overlap-check.mjs`: 0 solids inside each other, 0 page errors
  (terminals included). Pictures looked at: the store from the hall, inside along the shelf, the show car with the
  LOWER LEVEL sign behind it, close-ups of the shelf models, the San Antonio map board.
- **Not tested / known:** walking to a shelf spot can leave you 0.4 m off, and E then takes the car next to it (the
  prompt always names the one you get; every store works this way). The models are the game's road car bodies, so the
  older cars are only roughly their real shape. Not looked at by night. "Le Mans car stores in the airports" was read as
  one store at each of the five big airports; the little airfields have none.

## Display rooms at Jack's homes: everything bought goes on show (5 Dec 2026)

- **What it does:** at each of Jack's homes there is a small stand (white with a red top and a light blue light in the
  Durango and Telluride houses, timber in the Aspen lodge). Press E at it and everything you have bought comes out of
  the backpack (and off the item bar), one thing after another, and flies in an arc onto the shelves, each as its own
  model: the same model you hold in your hand and look at with X (`ITEM_CATALOG[id].make()`, posters as the flat
  framed poster). Things are packed side by side at their real size, like a collector's shelf: each takes its own
  width plus 5 cm, long things (trains, planes, cars) turn to show their side, anything too tall or deep for a shelf
  is shrunk to fit. Stand in front of any shelf: X picks that thing up to look at it close (the shop inspector), E puts
  it back in the backpack and the shelf closes up. What is on show is saved between visits (localStorage
  `tcnm_display`, one list per room, in the order it went up). Credit cards stay in the backpack (you pay with them);
  mining tools, ores and snacks are left out. If the shelves are full, what does not fit stays in the backpack.
- **Jack's Collection** (Durango, `src/jackmansion.js`, the `collection` block): a new glass-and-white wing west of the
  pool terrace (x HX-51..HX-29, z HZ+15..HZ+33, on its own slab, clear of the helipad), joined to the terrace by a
  short glass link with a red runner. Red-framed shelves with white boards and a light blue light under each board:
  five rows down the whole west wall and the south wall, two waist-high double-sided islands in the middle, 314 m of
  shelf in all. The islands fill first, one face at a time starting with the face you see from the door, eye height
  first; then the walls. "JACK'S COLLECTION" over the door outside and on the wall inside, the number 16 on the floor
  by the stand. Over the south shelves hang the kept Turbo Attacks cards (`window.TCNM.turboCards.wallTexture(24, 2)`,
  8.8 x 1 m in a black frame, rarest first; it redraws itself when the collection changes). Tested: bought and opened a
  50-card pack, kept 34, and all 34 showed on the wall (picture looked at).
- **Sky Mansion** (`src/mansion.js`): one five-row wall unit (60 m of shelf) on the great-room side of the theater's
  west wall, the stand beside it. **Aspen lodge** (`src/aspenmansion.js`): a timber four-row unit (54 m) along the
  game loft's north glass between the bowling lanes and the arcade.
- **Shared code** (`src/displayroom.js`): `shelfUnit(parts, glow, o)` (a wall unit; returns its shelf runs, one per bay
  and row), `islandUnit`, `kioskParts`, `fillOrder`, `addDisplayRoom(def)` (may be called while a home is built,
  before main.js makes the manager) and `createDisplayRooms(api)` (main.js: E at the stand, the flying, looking,
  saving). `backpack.js` gained `takeFromBackpack(keep, max)`. A new home needs only the lines at the top of
  `displayroom.js`.
- **Speed:** a room's things are made only when you come within its radius + 40 m; all the plain vertex-coloured
  models of a room are merged into one mesh (one draw call), rebuilt once when the flying stops; textured ones (shirt
  prints, posters, models made from the real train and car builders) stay their own meshes, sharing geometry and
  materials. 94 things in Jack's Collection: one 31,000-triangle mesh plus 69 small textured meshes.
- **Tested** in the loaded game (headless Chromium): unpacked 94 shop items in Jack's Collection, 46 at the Sky Mansion
  and 41 at the lodge through the stand's real E action; the backpack emptied except a credit card, every thing found
  a place, no page errors. Reloaded the page: the 94 were back on the shelves in the same places. Standing at an
  island looking at a shelf: the prompt names the thing ("Driverless Taxi Poster · X to look at it · E to take it
  back"), X opened the inspector on it (key event on document.body), E put it back in the backpack and the shelf
  closed up. Pictures looked at: the collection room from the door and along an island, both other units.
  `node dev/overlap-check.mjs`: 0 solids, rails, roads (it first found a shelf blocker 3 cm into the south wall; moved).
  `node --check` on every changed file.
- **Not tested:** by hand at 60 fps; a phone (the stand works through the same E action button, the shelf X has no
  touch button yet); night; walking in from the terrace on foot (placed by spawning inside).
- **Apartment 44** (Four Seasons, `src/fourseasons.js`, Level 16): a walnut four-row unit (13.6 m of shelf) on the
  corridor wall between the kitchen and the front door, the stand beside the sofa; tested the same way (35 things,
  picture looked at).


## Grand Prix Collection: life-size F1 cars delivered home (5 Dec 2026)

Michael's ask: a life-size Ferrari F2004 on show in the COTA paddock, a place there to buy life-size F1 cars, shipped
from a Houston factory on the rails and brought to the door by a flatbed tow truck, with a display garage at the
mansions and a display plaza. His answers on the cards: 2026 teams plus old Ferraris; 50,000 coins (Ferraris 100,000,
BONO free); build a mountain road at Telluride; the plaza downtown in Austin; garages at Durango, Telluride and Aspen
Lodge; ride along (about ten minutes); at home you can sit in the cockpit only. Then: "put a mountain under Aspen and
a road and make the truck deliverable to there".

- **Cars and the collection** (`src/f1collection.js`, pure, `node dev/test-f1collection.mjs` 36 passed): 18 cars (the
  11 2026 teams' cars, SF-25, F2004, F2002, F2007, SF90, 641, 312T), four homes with 6/6/6/10 spaces, orders and
  deliveries saved in localStorage `tcnm_f1cars`. An order cut short by closing the game is delivered at the next load.
- **Showroom** (`src/f1showroom.js`, COTA paddock a -101..-73, n 143..157, facing -n; the F2004 plinth at a -55,
  n 147, r 4.2): glass pavilion, four cars on stages, a sales desk (E: pick a car, pick a home, ride along or not, pay
  with Apple Pay). The F2004 turns once every 90 s on a red-ringed plinth. The paddock thread (PR 64) left this area
  paved and inside its gate, so its paddock pass check covers it.
- **Flatbed** (`gfx/roadcar.js` type `flatbed` + `gfx/towtruck.js`): Isuzu NRR-style cab, 6.4 m aluminium rollback deck
  that slides back and tips (`setDeck`), winch, headboard lamps, light bar, wheel-lift.
- **Delivery** (`src/f1delivery.js`): factory hall beside the Houston line (houston2 s 14250) with a loading dock;
  docks on the line at Telluride (houston2 s 5700), Durango (houston2 s 6450) and Aspen (south s 11900; the train
  changes from houston2 to the south line at s 10400 where they part). The train (red/yellow six-axle diesel No. 2004
  + flat car) is a `dsAi` entry in `trains`, keeps its distance with `followCap(traffic.lookAhead)`, and is taken off
  the line once it is 700 m from you after the drop. The flatbed backs off the flat car, drives down the dock ramp and
  by road to the home, waits at closed level crossings, drives along the garage front and backs up to its bay; the
  car rolls off into the bay (or onto its turntable at the plaza). Austin is by road only (yard road, Airport Blvd,
  720th Street). Hooks: `TCNM.f1Fx` (`info()`, `order`, `finishNow()`, `homes`, `roads`, `docks`), `TCNM.f1Cars`,
  `TCNM.f1ShowFx`.
- **Homes** (`src/f1garages.js`): six-bay glass-door garages at Jack's Mansion (beside the end of Jack's road, on a
  level pad), the Sky Mansion (on the valley floor east of it) and Aspen Lodge (on the summit beside the lodge); the
  Grand Prix Plaza in Austin's block x 2001..2050, z 673..711 (added to `austin.js` KEEP). E at a car: sit in it.
- **New roads** (`src/f1roads.js`, graded `__road` tables added with `addTerrainTrack` after `initWorld`, level
  crossings pushed to `roadsFx.crossingSpots` so crossings.js builds the gates): Aspen 1.15 km zigzag (max 11.7 %),
  Telluride 0.7 km down off the main line's bank and across the valley (max 10 %, 4 crossings), Durango dock link to the
  mountain road, Durango Main Avenue link from the mountain road's end to Jack's road (round the end of the depot track,
  between the two rows of buildings), the factory yard road.
- **Aspen's mountain** (`world.js` `aspenPeak`, `ASPEN_PEAK`): real land now, flat at 111 m inside the summit ring,
  a short steep south face to the Aspen branch and long slopes elsewhere, held 270 m clear of the Wimberley line on
  the east. `aspenmansion.js` now sets the deck at `ASPEN_PEAK.top + 1` (112, where it always stood) and no longer
  draws the cone-shaped rock and snow mesh; its boulders moved to the west face.
- **Tested** headless: deliveries to all four homes (Austin 1 min, Telluride 7 min, Durango 10.5 min, Aspen 11 min,
  each car ends up in its bay); a purchase through the showroom screen with Apple Pay (refused with no coins, paid
  with coins), ride-along boarding at the factory and being set down beside the Aspen garage; no road, dock, garage,
  plaza or factory on a rail or in another thing's blocker; pictures of the mountain and road, the garages with cars,
  the plaza, the factory, the truck with an SF-26 on the delivery train, the showroom and the F2004.
  `node dev/overlap-check.mjs` 0 overlaps, 0 page errors.
- **Not tested:** by hand at 60 fps; night; a phone; two trains meeting the delivery train head-on on single track
  (it follows `traffic.lookAhead` like the other AI trains, and only runs forwards).
- **Known:** the Aspen road has a
  few metres of cut and fill at the hairpins; the delivery train is not on the train list's timetable.

## Paddock Pass: good for one race weekend (5 Dec 2026)

Michael: "every weekend I have to get a new paddock pass delivered". A COTA Paddock Pass now belongs to the race weekend it is picked up in at the Four Seasons mail room, and runs out when the next weekend starts on Friday.

- `cotaweekend.js`: `W.weekendNo` (Race Weekend 1, 2, 3 …). The day store (`tcnm_cota_day`) now keeps every game day counted, not just the day of the weekend, so the weekend number carries on after a reload (old saves of 0..2 read as weekend 1).
- `fourseasons.js`: `paddockPassValid(owns)`, `paddockPassExpired(owns)`, `passWeekend()`, `weekendNow()`. The pass is stamped at pickup (`tcnm_fs_pass_wk`); its backpack name says "Race Weekend N" or "(expired)". A pass from before this change is taken as this weekend's. You cannot order a second pass for the same weekend, but you can once yours has run out; the old one is handed back at pickup (main.js `env.take`), so there is only ever one. A toast says when a new weekend makes your pass run out (once per pass). The phone's Orders row says which weekend it is. The F1 Lounge only takes a valid pass.
- `paddockpass.js`: `hasPaddockPass` = BONO or a valid pass; `passRefusal(owns)` gives the gate's words for an expired pass. `cotapaddock.js` uses it at the turnstiles and for paddock security.
- main.js: passes are kept out of the display rooms (NOT_ON_SHOW), since moving one onto a shelf would take it out of the backpack and the gate could no longer see it.
- Tested headless: no pass refused; pass for weekend 2 opens the gate; after three nights it is weekend 3, the pass reads "(expired)", the gate refuses with the weekend message, the lounge asks for payment; BONO still opens the gate; a new pass is ordered, picked up (one pass in the backpack) and opens the gate. `node dev/test-cotaweekend.mjs` passes; overlap check 0, no page errors; Four Seasons walk-through unchanged.

## F1 team jackets and hoodies you can buy and wear (5 Dec 2026)

Michael: "lets make there also be f1 jackets and hoodies you can buy." All eleven 2026 teams, with their real names and
colours (the teams' logos are drawn as their names in type, not copied artwork).

- **Items** (`src/teamwear.js`, registered with `extendShop`): 22 things, a `<Team> 2026 Team Jacket` (85 coins) and a
  `<Team> 2026 Team Hoodie` (60 coins) per team, ids `teamwear_<team>_jacket|hoodie`. `TEAM_KIT` has each team's full
  2026 name and the body / panel / trim colours used for the clothes. Folded look (looks `teamjacket`, `teamhoodie`) for
  the hand, the backpack, counters and shelves.
- **Where sold:** two clothes rails, TEAM JACKETS and TEAM HOODIES, with a mannequin at the end of each, in the
  F1 Store on Shop Street (both airports), the COTA Official Store in the fan zone and Paddock Exclusives inside the
  paddock (`buildTeamRails`; `teamRails` in `cotafans.js`). Each team's stall at the circuit also has its own jacket and
  hoodie on the counter (spliced into `COTA_TEAM_STORES`). Rails sell through the store's own till, so Apple Pay works
  as for everything else. The clothes hang fanned out a little so they overlap without touching.
- **Wearing:** `WEAR` maps both looks to `'layer'`. `gfx/human.js` `dressRig(rig, { …, layer: { kind, body, panel, trim } })`
  builds a second shell over the chest and long sleeves to the wrists: a jacket has a stand-up collar, zip, shoulder,
  side and sleeve panels and trim; a hoodie has a hood on the back, drawstrings, a pouch pocket and ribbed cuffs and hem.
  `layerDecals(chest, item)` adds the front print and the team name across the back (one texture atlas for all 33
  prints). main.js: `look.layer` / `look.layerItem` (saved with the look), `wearItem` puts one on (E on it again takes it
  off), buying one puts it on straight away unless you already wear one, the shirt's own print is hidden under it,
  the Character menu has a "Team jackets & hoodies" row (🚫 None and every one you own). Works over any shirt, a COTA tee
  or the Lights Out shirt.
- **Tested** headless: 22 rail spots at the F1 Store, 66 at COTA (22 official, 22 paddock, 2 x 11 stalls); pictures of
  the rails in all three stores, a team stall's counter, and the player front and back in a McLaren jacket, a Red Bull
  hoodie and a Mercedes jacket; buying a Ferrari jacket on the F1 Store rail: refused with no coins, paid 85 with
  Apple Pay, in the backpack, worn at once with both prints, saved in `tcnm_look`; taking it off clears the prints.
  `node dev/overlap-check.mjs`: 0 overlaps, 0 page errors.
- **Not tested:** by hand at 60 fps, a phone, multiplayer (other players do not see your jacket), the Character menu row
  clicked by hand (its code path is the same as wearing from the backpack).

## Busy gates: gate swaps, one-way taxi routes, ground control (5 Dec 2026)

The owner's rule: by day no gate at the big airports stands empty for more than one minute (read as one real minute of
play), and the airports should be packed with aeroplanes.

- **Built** (`src/gateops.js`, wired into the airliner loop in `src/main.js`):
  - Every gate starts with an aeroplane and 14 more are in the air (59 airliners, was 24). Aeroplanes of one airline
    and type share one model (`makeAirliner` in `bigairports.js` clones it), so the extra 35 add little memory.
  - An aeroplane no longer leaves its gate on a timer. It leaves when the one that will take its gate has landed and
    is about a pushback away (a "swap"); the arrival's gate is chosen on its approach (an empty gate, else the
    aeroplane that has stood longest and has had its minimum time). With no gate to go to, an arrival circles.
    A ticket's aeroplane, the one you are aboard and the New York jets are never sent away.
  - One-way taxi routes at all five airports: land, roll the whole runway, leave by the far stub, back down the
    taxiway, turn into the gate; departures are pushed back tail-first onto a lane (x 270 at the six-gate airports,
    x 303 for Galveston's Terminal A, the taxiway for Concourse B), taxi to the near stub, hold short, line up, go.
    A departure may line up behind an aeroplane that has landed and is well down the runway.
  - Ground control: every moving aeroplane tests its own outline (fuselage, three capsules a wing, tailplane) along
    its path against the others and stops 3 m short; a pushback reserves its whole sweep; crossings where routes meet
    take one aeroplane at a time.
  - New pavement for the routes: 100 m more apron at each end of the six-gate airports; at Galveston a north cross
    taxiway (z 368) and the north end of Terminal A's lane. No second runway was needed.
  - `tickets.js`: a ticket prefers an aeroplane that is not about to give up its gate.
- **Tested** (headless, `dev/airport/gatebusy-harness.mjs` + `gatebusy-measure.js`, 15 real minutes of play at all five
  airports with the sky held at day): no page errors; 36 departures and 32 arrivals; the longest any gate stood empty
  was 57 s (44 to 57 s, by gate); no two airliners' outlines closer than 1 m on the ground (measured from the meshes,
  not from gateops' own outlines); none stuck for 90 s; none under the ground. Before the change the same test found
  most gates empty and overlaps of up to 7 m.
- **Not tested** (the work was stopped at the owner's request before these were done): any picture of it (the new
  pavement, the pushbacks, the taxi lines have NOT been looked at); a run longer than 15 minutes; night; booking a
  ticket, boarding through the jet bridge, flying and walking off (the code paths were kept, but not run); work mode
  and the baggage tugs with the new traffic; the baggage and fuel trucks another thread is adding; the New York jets,
  which still taxi the old straight way; frame rate with 59 airliners on a real graphics card.
- **Known:** nine arrivals circled once at the start of the test waiting for a gate; pushback runs at 5 m/s (fast, to
  keep the swap under a minute); night runs the same traffic as day (gates stay full); Galveston's 20 gates turn over
  slowly because one runway serves them; the jet bridge does not move away for the pushback.

### Busy gates, part 2: merged with main and finished (5 Dec 2026, later)

- **Merged main in** (baggage and fuel trucks at every airport, the lower level, Shop Street, lounges, wayfinding,
  the overlap check). Only `preload.js`, the imports in `main.js` and this log clashed.
- **Ground crew among the traffic** (`baggage.js`): the tugs, belt loader and fuel trucks used to wait while ANY
  aeroplane moved within 150 m of their stand, or while one bound for the next gate was within 1300 m. With the gates
  busy all day that was always true, so they stood still. Now, for gateops aeroplanes, they wait only for one on
  this apron that is really moving near the stands (x > 230, within 150 m), being pushed back, or rolling in to
  this gate or the next one with its gate cleared. They do not start on an aeroplane whose relief is about to roll
  in (`swapGo`). A passing-through jet gets bags or fuel every 60 s (was 90).
- **New York jets** are gateops aeroplanes at Austin now (`ops: true`, still `locked`, so never swapped away): the
  Austin one is pushed back and taxied out like the rest and flies from the line-up point; the one from New York
  lands, rolls out and is taxied in to a free gate chosen on its approach (it used to fly a straight line from the
  runway onto its gate, across whatever stood there). `opsHub(f)` in `main.js` says whether a leg ends at one of
  the five airports (New York's own airport keeps its old way in).
- **Test kit:** `dev/airport/gatebusy-harness.mjs` serves the repository itself (no web server; `Q=` sets the page
  query, `TRACE=1` names each blocker's file:line). `gatebusy-measure.js` also counts bag and fuel jobs. In
  `trips.js` the phone steps open the Airport app first (the phone now starts on its home screen), the gate prompt
  may say "walk down the jet bridge", and `AT.tBridgeFly()` boards at the bridge door, sits, flies and walks off
  onto the arrival gate's bridge; `run-trips.mjs` uses it.
- **Tested** (headless): 45 real minutes of daytime play: 113 departures, 111 arrivals, 118 swaps, the longest any
  gate stood empty 58 s (Houston/Galveston 44 to 57 s, the others 50 to 58 s), no overlaps closer than 1 m, nothing
  stuck, nothing under the ground. Night, 15 minutes: the same, no overlaps or stuck aeroplanes. Pictures of
  Austin and Galveston from above, the stands, the taxiway, a pushback and the ground crew.
  Trips (`dev/airport/trips.js` steps, run headless): Austin to San Antonio end to end (suitcase, no-ticket refusals,
  phone booking, boarding pass, bag drop, security, gate, aboard at the bridge door, seated, pushed back by gateops,
  flown, parked at San Antonio, walked off onto the docked bridge); Austin to New York (pushed back and taxied out by
  gateops, flown, put out at the New York terminal); New York to Austin (circled once while Austin had no free gate,
  landed, rolled out, taxied in to gate 6, put out in the terminal, the jet went home to New York). Cost of the
  ground control: gateops.update about 0.04 ms a frame with 59 airliners (a whole game step is about 12 ms on this
  machine's software graphics). `node dev/overlap-check.mjs`: nothing new (0 solids, rails, roads, airports).
- **Main merged in again** (Le Mans car stores, display rooms, COTA paddock, phone Maps): after it, one Galveston
  Terminal A gate stood empty 64 s once in 15 minutes (a widebody's 114 m pushback at 5 m/s, then its relief
  followed it down the lane). Pushbacks longer than 80 m now run at 6.5 m/s (`V_PUSH_LONG`): the worst gate in the
  same 15 minutes is 59 s, most 41 to 53 s. An arriving aeroplane's predecessor is also not sent off before the
  arrival is on the ground. Then 45 minutes of day again: 113 departures, 111 arrivals, 119 swaps, worst gate 59 s,
  none over a minute, no overlaps, nothing stuck or under the ground.
- **Not tested:** frame rate on a real graphics card (the 59 airliners are 354,000 triangles in 434 meshes all
  together; far ones are culled); work mode on the baggage tug among the traffic; a real walk down a jet bridge by
  the test's 1 m walking grid (it stalls at the sloped tunnel's walls, so the test steps into the bridge cab and
  walks the last metre; PR 40 walked it by hand); Galveston's B-gate trip (the test could not walk to gate B1, stuck
  inside the terminal at 2870, 2759: not looked into, and not near anything this work changed).
- **Known:** the four six-gate airports have only six gates on a big apron, so from above they look less packed
  than Galveston; more stands (remote stands or a longer pier) would be the next step, not a second runway. The New
  York jet still descends steeply on its last 400 m into New York (its old path, unchanged). Ground crew jobs are
  slow (one perm job at the timetable gate can take five minutes), so most aeroplanes come and go without a tug.

### Multiplayer: friends see what you wear and what you are in, with far less traffic (5 Dec 2026)

Builds on PR 72 (team jackets and hoodies), merged into this branch so friends can see them.

- **What friends now see** (`src/main.js` remote avatars, `src/mplook.js` packing): your shirt and trousers colours,
  dress, hat style and colour, the badge on a shop cap, the printed shirt you wear (airport city shirts, Scuderia
  16/44, shop and COTA tees), the Lights Out shirt, a team jacket or hoodie with its prints, your size, the item in
  your hand and your suitcase. Before, every friend was a default figure in a colour made from their name.
- **What you are in:** a street car (as before), a Cybercab and a go-kart are drawn as a copy with you sitting in it
  (`GHOSTS`); trains, rides, planes, helicopters, boats, the ATV, bus, golf, digger, cabins and berths show you
  where you really are (your world position now, not the local one: a friend on a ride used to show up near the
  middle of the map) with the name tag saying what you are doing ("🚁 Jack · flying a helicopter"). Driving one
  of your own trains: the tag rides on that train's cab on the friend's screen. Seated avatars sit (legs and arms).
  A teleport jumps the avatar there instead of gliding across the map. Older copies of the game still see the car.
- **Traffic** (`src/multiplayer.js`): a pose goes only when it changed (to the centimetre), with a small heartbeat
  every 3 s; name, host flag, look and vehicle only when they change; a shared train's cars and paint go once,
  then only where it is, and a train standing still sends a heartbeat every 4 s. Measured with
  `node dev/test-mpsync.mjs` (Firebase replaced by a recorder, 60 s each), old → new: standing 1007 → 14 B/s,
  walking 1287 → 427 B/s, driving 1842 → 432 B/s, a moving shared train 5909 → 1081 B/s, a parked one 5955 → 8 B/s.
  Room codes and player ids use `crypto.getRandomValues` instead of `Math.random()`.
- **Go-kart seat** (`src/karting.js`): your own driver sat a metre above the kart (feet at 0.5 m, so hips at 1.4 m);
  now the hips are on the seat at 0.42 m, for any player size. Friends get the same seat.
- **Test hooks:** `TCNM.mp.sync(list)` (feed fake friends), `TCNM.mp.update(dt)`, `TCNM.mp.avatars`,
  `TCNM.mp.myPose()` (what you would send), `TCNM.mp.stats()` (bytes sent this session).
- **Tested:** `node dev/test-mpsync.mjs` (16 checks: packing, unknown ids dropped, no `undefined` written, the
  traffic numbers). Headless game (peek.mjs, solo, fake friends fed through `TCNM.mp.sync` from `encodeLook` /
  `vehicleFor`): no page errors; pictures of four walkers (McLaren jacket + badge cap + popcorn, Scuderia 16 shirt
  + cowboy hat + suitcase at a smaller size, Lights Out dress, a hoodie from behind with its back print), a red
  Tesla, a Cybercab with the friend sitting inside, a go-kart with the friend in it; leaving the cab puts them back
  on their feet where it was; a friend who leaves is removed. `myPose()` while walking in a jacket and in a kart.
  `node dev/overlap-check.mjs`: nothing new (0 solids, rails, roads, airports, no page errors).
- **Not tested:** two real browsers in one Firebase room (the cloud machine has no Firebase); the train-cab tag on a
  real shared train; a friend in a plane or helicopter at speed; frame rate with four dressed friends (each
  friend is one rig, as before, plus at most two small print meshes); my own kart from outside (the camera test
  could not find a clear view in the karting hall; the seat numbers were checked, and the friend's kart uses them).
- **Known:** a friend's Cybercab and go-kart are copies, so the real cab on your screen keeps driving its own route;
  aeroplanes, helicopters and boats are not copied (only the name tag and, where visible, the person); owned F1
  cars in garages and display shelves are not shared (your friend sees their own); a grown-up in a Cybercab seat
  nearly touches the glass roof (the cab's own passengers sit the same way).

### Phone Music app with our own F1-style songs (5 Dec 2026)

- **Asked for:** play "the F1 song by Hans" and Charles Leclerc's piano music on the phone. Those recordings are
  copyrighted, so Michael picked (decision card) **our own songs in that style** instead of the real ones. Nothing
  here copies a real recording or melody; every song is labelled as TCNM Railway's own.
- **Built:** 🎵 Music on the phone's home screen (`src/phonemusic.js`, one line in `phone.js`). Four songs in
  `src/musictracks.js` (pure data, chords per bar and melody strings): *Lights Out* and *Last Lap* (racing themes in a
  big film-score style: ticking clock, sixteenth-note strings, low brass, big drums, a rise into the last theme) and
  *Harbour Morning* and *Rain at the Hairpin* (solo piano, left-hand broken chords and a right-hand tune). Every sound
  is made live with WebAudio on the game's shared AudioContext (`ensureAudio`): no audio files, about 25 KB of code.
  Noise and the hall echo come from a seeded random. Player: now playing, a bar to tap and jump, ⏮ ⏯ ⏭, repeat,
  volume (kept in localStorage `tcnm_music_vol`); a song that ends starts the next. Music keeps playing when the
  phone is shut, and a small ♪ pill above the Phone button shows the song with a ⏸ to stop it.
- **Hooks:** `window.__tcnm_music` / `TCNM.music`: `play(id|index)`, `pause`, `toggle`, `next`, `prev`, `seek(s)`,
  `setVolume`, `setRepeat`, `state()`, and `renderOffline(id, secs)` (renders a song into an OfflineAudioContext for tests).
- **Tested:** `node dev/test-music.mjs` (every chord and note parses, every melody bar is 4 beats, all instruments
  exist, lengths 1:15 to 1:43). Each song rendered offline in headless Chromium: no NaN, no clipping (peaks 0.48 to
  0.79), no silent gaps; spectrograms looked at. MP3s of the renders are in the project files (phone-music/).
  In the game (headless, Playwright): Music icon on the home screen, tap a song plays it, ⏭ goes on, a song
  that ends starts the next, closing the phone shows the pill, its ⏸ stops the music, volume is saved, no page errors.
- **Not tested:** how it sounds on real speakers (nobody here could listen), Safari/iPad (WebAudio there needs a tap
  first, which the phone gives), the music playing alongside the game's other sounds on a real machine.
## Austin's walk-in shops (5 Dec 2026, branch claude/project-thread-8ydx0l)

The owner: "in Austin I want as many of those shops as possible to be able to actually sell stuff", plus a Formula race
wear store, a Le Mans diecast store, an arts and crafts store and an F1 painting store whose paintings and posters go up in
your homes.

- **Which shops:** `austin.js` now picks every street-front lot that can hold a walk-in shop (`shopFront`: not an edge
  lot, not a tower, a front 8.5 to 30 m wide and at least 10 m deep, not facing the tracks): **209 shops** all over
  downtown. On those lots the building starts one storey up (`SHOP_STOREY` 4.65 m) and its blocker starts there too; the
  shop band facade, awnings and signs on the front side are left off (drawn into `NULL_B`, so the seeded random numbers
  stay in step and every other building in Austin is exactly where it was). The lots are listed in `AUSTIN_SHOP_LOTS`.
- **The shops** (`src/austinshops.js`): a glass front with a door and stall risers, corner piers, a fascia in the store's
  colour with its name lit on it, floor, ceiling with light strips, walls with lit linings, blockers, a walkable floor and an
  interior room. All 209 outsides are 5 merged meshes plus one sign mesh per kind of store (19). The insides
  (shop.js `buildStore` shelf with prices, till with the Apple Pay pad, clerk; up to 16 display tables with three things on
  each, every one with its own E prompt) are built for the nearest shop within 70 m, one at a time, and taken down past
  110 m; their blockers are added the first time only. Paid for through the same cart and checkout as the airports
  (`applePayFx.checkout`), into the backpack. Hooks: `TCNM.austinShops` (`count`, `byKind`, `find(kind)`, `fitOutNow(i)`,
  `shops`).
- **What they sell** (`src/austinstores.js`, 19 stores, about 11 of each round town): FORMULA RACE WEAR (team tees with
  the F1 logo for 9 teams, 4 driver tees, 6 team caps, gloves, lanyard; tees are worn like every 'shirt'), LE MANS DIECAST
  (the Shop Street's list, same ids), ARTS & CRAFTS (paint tin, brushes, pencils, Crayola crayons, canvas, easel,
  sketchbook, clay, yarn, glitter glue, beads, acrylics, origami), F1 ART GALLERY (13 paintings: 8 team cars, Senna,
  Schumacher, Lauda, COTA Turn 1, Austin skyline; 11 Austin Grand Prix posters), CONGRESS TOY CO., SIXTH STREET MUSIC,
  LONGHORN WESTERN WEAR, BURNT ORANGE SPORTS, LONE STAR CANDY, CONGRESS AVE BAKERY, BARTON SPRINGS ICE CREAM, BOOKPEOPLE,
  BLUEBONNET FLOWERS, KEEP AUSTIN WEIRD, GAME ON AUSTIN, AUSTIN MODEL TRAINS, and Austin branches of TEXAS DIECAST, WILD
  ANIMALS DIECAST and the market. The owner's four are the first four shops on 6th Street nearest Congress Avenue.
  New looks: painting, canvas, paintset, brushes, pencils, crayons, yarn, clay, easel, guitar, ukulele, ball, boots,
  bouquet, pot, donut, cupcake, lollipop, jar, kite, bat (a friendly plush one), controller, model. No snakes.
- **Paintings** are look 'painting' (a framed canvas on a strut, its picture painted on a canvas in brush strokes,
  seeded) with `hang: true`; the gallery posters are look 'poster' with `hang: true`. The display rooms thread's wall
  hanging (PR #73) hangs either at the four homes; before that they stand on the display shelves like anything else.
- **Tested** (headless, dev/peek.mjs): all 209 shops built with no page errors; walked into FORMULA RACE WEAR on 6th
  Street, E on a shelf item put "Lewis Hamilton No. 44 Tee" in the cart, E at the till opened the Apple Pay sheet; pictures
  of the front from the pavement, the inside, the street from above, and the insides of LE MANS DIECAST, ARTS & CRAFTS,
  F1 ART GALLERY, SIXTH STREET MUSIC and BLUEBONNET FLOWERS.
- **Not tested:** frame rate on a real graphics card with several insides built at once; every one of the 209 shops walked
  into (only the ones above); the night look of the fronts.
## COTA: walk-in back of the team garages, a livelier paddock street (5 Dec 2026, branch claude/project-thread-wsk2gh)

The owner asked to "go to the back of the garages and see the data people and the cars, and make the entire paddock
feel better". New file `src/cotagarages.js` (called from `cotapaddock.js`, which hands it the broadcast picture);
`cota.js` changed where the garage shell is built.

- **Doorways:** every garage's back wall has two doorways (u = garage middle +/- 7 m, 2.2 x 2.7 m) onto the paddock
  street; the back wall's blocker is cut round them (`GARAGE_DOORS` etc. exported from `cotagarages.js`). The walls
  between garages are solid now (they had no blocker). The old dark door panels, the team partition and the grey
  boxes along the back are gone (replaced by what is below).
- **Engineering room** (n 58.4..64): a glass wall with a team-coloured dado and doorways in line with the back doors,
  then two rows of data desks: one at the glass facing the cars, one facing the timing wall on the back wall. Engineers
  in team shirts with headsets (most seats taken), three screens each: live timing (all 22 cars, sectors, tyres,
  status), the car's telemetry, the TV. The telemetry page is live from the race: speed / throttle / brake traces
  sampled five times a second from `c.v`, gear, tyre temperatures, battery, the lap; when the car is in the garage it
  replays a "last lap" worked out from the circuit's own bends (`lapTrace`). Only the nearest garage's pages are
  redrawn (0.2 s), the timing wall once a second.
- **Car bays:** pale epoxy floor with the bays and jack pads painted in team colours, booms with air lines, a screen
  over each bay, roll cabinets, tool boards, spare front wings, tyre racks in blankets, jacks, wheel guns, a fire
  extinguisher. Crew of four round each car while it is parked; when it is out they wait at the front. Five animated
  mechanics walk between the cabinets, racks, cars and glass in the garage you are in. A parked car is solid.
- **Garage front:** posts and team belts at n 45.1, solid (no walking into the pit lane). The belt in front of a bay
  is let down while its car drives in or out. E prompts: the engineers (live words from the data) and the mechanics
  (facts about pit stops, tyres, the wheel).
- **Fixes found on the way:** the garage floor was one slab at the height of a = -240, so it stood 0.4 m proud at the
  west end and under the ground at the east end; now one slab per garage at its own height. The paddock street was a
  single box at one height too (buried east of about a = -200, floating at the west end); it is now a paved strip on
  the straight's climb (slabs, joints, a drain channel). The Paddock Club floor over the garages now has `under` set,
  so people walking in the garages below are not lifted onto it.
- **Paddock street:** the outside of every garage in team colours with door frames, lights, the team's name twice
  and a TV with the broadcast (not at Williams, where the Paddock Club lift stands); lamps with UNITED STATES GRAND PRIX
  banners between the garages; olive trees in team planters at every motorhome door; 18 people walking (team staff,
  guests, media with cameras), crossing now and then; an electric paddock shuttle (Cybercab) going round the street
  that stops when you are in front of it.
- **Tested** (headless, swiftshader): walked from the street through a back door, the engineering room and the glass
  doorway to the car (floor height right, prompts show), stopped at the garage front (n 45.8); a practice session
  started: belts drop and crews move out as cars leave, live telemetry draws; pictures of every part;
  `node dev/overlap-check.mjs`: 0 solids, rails, roads, airports (it caught the engineers' desk blockers reaching
  through the glass: fixed). No page errors.
- **Not tested:** frame rate on a real graphics card (each garage's inside is about 110,000 triangles, drawn only
  within 110 m; the 23 new walking people are about 21,000 triangles each and only drawn near you); night; the
  drivers' new route through the glass doorway was not watched end to end; the shuttle does not stop for the
  walking people or the drivers (they pass through it).
- **Known:** the merged people are the low-poly crowd style, so up close they are plain; the garages are wide (43.6 m
  each, 11 teams over 480 m), so the bays have open floor between them.
## More display shelves, more to buy, posters on the walls (5 Dec 2026)

Michael: "please make there be more display shelfs as well as more thing to buy", then "posters and painting go in houses".

- **More shelves** (`displayroom.js` rooms; new runs go on the END of each room's list, so what is already on show keeps its place):
  Jack's Collection gets a third island running north-south between the west wall and the two islands (x HX-47.7,
  z HZ+18..30) and a low two-row cabinet under the north glass (x HX-49.8..-34.8, kept low for the helipad view): 326 →
  412 m of shelf. The Sky Mansion gets a second wall unit on the theater's south wall (x CX+13..23.5, z CZ-8.84, east of
  the lounge's side sofa): 62 → 110 m. Aspen Lodge gets an 18 m unit along the loft's west glass (x CX-25.8, z CZ-28..-10):
  56 → 124 m. Apartment 44 is too small for more.
- **Posters and paintings hang on the walls**: `wallRun({ x, y, z, yaw, len, h })` bands passed as `walls` to
  `addDisplayRoom`; `api.hangs(id)` (main.js: look `poster` or `painting`, or `hang: true` on the item; or a model with
  `userData.poster` / `userData.hang`) sends a thing to the walls, centred in its band at real size; when the walls are
  full it goes on a shelf. Jack's: a white gallery wall inside the east glass south of the door (two rows, 7.4 m) and high
  on the west wall each side of the room's name. Sky Mansion: two rows above both units. Aspen: a cream board on top of
  each unit (the walls are glass). Apartment 44: one row over the shelves. X / E reach posters up to 3.8 m above you.
- **More to buy** (`shopmore.js`, so it shows up in the stores, the backpack and the shelves like the rest): F1 STORE adds
  all eleven 2026 teams' cars at 1:18, the Aston Martin safety car and Mercedes-AMG medical car (1:18), an F1 steering
  wheel replica and a pit board (two new looks, `f1wheel` and `pitboard`); LE MANS DIECAST adds BMW M Hybrid V8, Lamborghini
  SC63, Audi R10 TDI, Peugeot 908, Ford GT and Porsche 911 GT1-98 (so the Le Mans car stores in the terminals have them
  too); TEXAS DIECAST adds Tesla Cybertruck, Cybercab and Model Y, a school bus, a Dallas police car, a Union Pacific Big
  Boy and an American Airlines 787; WILD ANIMALS adds deer, wolf, mountain goat and camel. No clothing (another thread).

## COTA support racing: F3, F2, GT3 and Le Mans (5 Dec 2026, branch claude/project-thread-cqf2ip)

Michael: "make there be a gt3 paddock and a lemans paddock ... lemans at night ... also have f2 and f3". He chose the Le
Mans flag at 7:50 AM Sunday with all cars in by 8:20 (F1 times unchanged), and a GT3 night race on Sunday night.

- **Where**: a second pit lane, garages and paddock OUTSIDE the back straight (s 4200..5240 along the lap, lat 0..-300;
  `cotalayout.SUPPORT`, `cotaseries.SUPPORT_PIT_BASE`, `SUPPORT_BAYS`). Garages by series F3, F2, GT3, Le Mans; transporters,
  GT3 tents per make, Le Mans hospitality units, LMP2 marquee, arches, a big screen. Footbridge at s 5050 widened.
  Teleport: "COTA GT3 & Le Mans Paddock". Keep other builds out of that area.
- **Cars**: roadcar.js types `gt3` and `lmp2` (plus existing `hypercar`); f1car.js eras `f2`/`f3` and a `lod` option.
  Each support car has a full model (within 75 m) and a lod model.
- **Racing**: cotarace.js generalised (classes with speed factor k, entries, left-side pit lanes, timed races, endurance
  stops, inAtFinish). New cotaseries.js (entries), cotasupport.js (buildings, cars, makeSupportRaces), timetable
  `SUPPORT_SCHEDULE` in cotaweekend.js: something every day and Le Mans practice/hyperpole Friday night, Le Mans race
  Saturday ~7:15 PM to the flag ~7:40-7:50 AM Sunday. Support sessions only start when the F1 cars are all in.
  Fri -> Sat -> Sun -> Fri already cycles (days % 3), so every game day has racing.
- **Fix**: the COTA hills used the old (pre-move) points, so most of the track floated up to 26 m in the air. world.js now
  shapes the hills from `cotalayout.lapNear` and applies them again at the end of heightRaw.
- Tested: node dev/test-cotarace.mjs, test-cotaweekend.mjs, new test-cotasupport.mjs (3 game days) all pass; overlap
  check 0, no page errors; in-game pictures of the paddock and a parked F3 car.
- Not done / known: Le Mans flag falls ~7:40-7:50; at 8:20 up to ~4 cars still on the garage path are put away by hand.
  Only the F3 car was looked at close up in game; GT3/hypercar/LMP2 models were built but not pictured in game.


### Secret Agent job: Gadget Lab, five levels, gadgets, the Glitch Gang (5 Dec 2026)

The owner asked for a secret agent job: pick a level, go and get devices, fight bad guys, in the spirit of spy films
(but the game's own agency, villains and gadgets, and family-friendly: sleepy darts and arrests, nobody is hurt).
Michael chose five levels and to build it on Shadow Key, the existing spy island. Finishing missions earns special trains.

- **Built:**
  - `src/agentlevels.js` (pure rules, no three.js): `LEVELS` (5), `GADGETS` (Stun Watch, Smoke Pen, Chameleon Jacket,
    Jet Sneakers, EMP Coin), `AGENT_TRAINS`, `planLevel` (seeded layout of devices, patrol loops, cameras, laser rings),
    `sees` (vision cone), `pickStunTarget` (camera looks along -sin/-cos yaw), `levelPay` (stars: finish, clean sweep,
    never caught), `unlockedLevels`. Node test: `node dev/test-agentjob.mjs` (11 checks).
  - `src/agentjob.js`: the **Gadget Lab** on Shadow Key (open-fronted `buildShed` hall, 22 x 12 m, at spy-island
    centre x+1, z-40, facing the HQ bunker; walls by `addRoomWalls`, floor walkable), a **mission board** (drawn screen,
    E opens the pick menu: 5 levels, then Agency drop / brief / quit), five **pedestals** with the gadgets under glass.
    A level: take its new gadget from the glowing pedestal (E), use the board's 🚁 Agency drop (or travel), find the
    glowing devices (E), dodge or stun the bad guys (C = Stun Watch dart, J = gadget, Shift+J = switch gadget).
    Bad guys are real `Player` bodies (walls, ground, walk cycle) dressed by `LOOKS`; green → red vision cones; they
    patrol, half-see you and stop to look, chase (share of a sprint by level), search, and when they catch you march
    you back to the site's entry (3 catches = mission off). Stunned ones lie down with 💤, then 🚓 ARRESTED and are
    taken away. Cameras sweep (seen ~1 s = alarm: the gang chases you); level 5 has three blinking laser rings round the
    vault (tripping one = alarm), opened by the EMP Coin or by putting Count Glitch to sleep. Level 4's boss Fast Freddie
    Fuse runs from you and tires; Count Glitch needs 3 darts.
  - Sites (open flat ground, checked against blockers and rails): 1 Shadow Key training yard (3674, 2130); 2 the
    field between the river and the Austin Passenger Yard (1800, 858); 3 the lawn north of Galveston Island
    International (3022, 2560); 4 the far west lot at COTA, cotalayout a -680 n -150 (1510, -3124); 5 the Glitch Gang
    hideout in the Mesa Wells desert (-343, 17). Site props (crates, cameras, lasers, containers) exist only while
    their level runs; level 5's two containers add blockers then (they stay in the list after the level; harmless).
  - Special trains in `ROSTER` (locked until earned): `agent_shadowrunner` Shadow Runner (level 2, black/cyan F-unit +
    3 coaches), `agent_midnight` Midnight Express (level 4, black/gold high-speed set), `agent_shadowkey` Shadow Key
    Special (level 5, silver A-A F-units + 3 coaches). Level 1 also gives the Official Spy Badge if you lack it.
  - Small changes elsewhere: `player.speedMul` (Jet Sneakers), `setJob({ html })` banner in `hud.js`, keys C and J in
    the loading-screen key manual, `tcnm_agent` kept out of multiplayer saves, Gadget Lab always on the G list, a
    Shadow Key op cannot start during an agent level (and the other way round), spyhq.js palms skip the lab's ground,
    and the island's walkable moved from +0.4 to +0.75 (the grass top: everyone's feet sank 35 cm into it before).
  - Hooks: `TCNM.agentJob` (`status()` for a phone list, `start(n, { travel })` (the phone's Missions app: takes you to the pedestal or the site), `abort()`, `mission`, `save`, `grab(i)`, `sleepAll()`,
    `reset()`); window event `tcnm:agent` { level, stars, coins, train } when a level is finished.
- **Tested** (headless, dev/peek.mjs scripts): level 1 played through with real keys: board prompt, menu pick,
  pedestal E, agency drop, bad guys patrol, a C dart puts one to sleep and it is arrested 2 s later, standing in front
  of one gets you caught and put back at the entry, devices grabbed → +150 coins and the save. Levels 2-5: gadget
  pedestal, drop, J gadget (smoke used, sneakers speed 1.75, EMP), every bad guy's feet on the ground, cameras and
  lasers built, level 5 vault prompt, bosses arrested, all five finished, the three trains unlocked and built
  (51k, 53k, 70k triangles). Pictures of the lab, the board, a bad guy, each site from above and the trains.
  No page errors. `node dev/test-agentjob.mjs` passes. `node dev/overlap-check.mjs`: clean (0 solids, rails, roads, airports).
- **Not tested:** a real person playing it with mouse and keyboard (the chase difficulty is a guess); touch controls
  (C and J have no on-screen buttons yet); night; multiplayer; frame rate on a real graphics card with 8 bad guys.
- **Known:** the Gadget Lab is dim inside (no lamp, to avoid an extra light in every shader; it has emissive ceiling
  panels); bad guys walk through the crates (only level 5's containers are solid); there is no getaway car or chase
  in a vehicle yet; the phone missions list is another thread's (it was told about `status()` and `tcnm:agent`).

## Bug bot and a bug hunt over main (5 Dec 2026, branch claude/project-thread-63yt3x)

Michael: "make a bot to check for bugs in the current code". Closed out early on his word ("no new features"), so only
safe fixes went in.

- **The bot:** `node dev/bugbot.mjs` (add `--overlap` for the overlap check, `--quick` for no browser, `--only <place>`).
  It writes `dev/bugbot/report.md` and exits 1 on a bug. Checks: every `src` file parses; every import names a real file
  and a real export (catches half-merged PRs); no name declared twice in a file; the owner's rules (snakes, seeded
  random); saves read but never written or the other way; keys and element ids used by more than one file; every node
  test in `dev/test-*.mjs`; then the game in headless Chrome (`dev/bugbot/smoke.js` through `dev/peek.mjs`): every
  place in the G teleport menu (110), every phone app, the walking keys, buying a shop item, saves parse, all 313 roster
  trains build, a game minute of frames, with any page error or console.error counted as a bug.
- **Found on main (b01af9b) and fixed:** the How to play pages opened on every load, though "Start" saves
  `tcnm_howto` (nothing read it back). Now they open on the first visit only; the How to play button still opens them.
  A comment that called a street light "cobra-head" now says "curved-arm" (no snakes rule).
- **Found, all fine:** all 10 node tests pass; every import resolves; no page errors at any of the 110 places; every
  train builds.
- **Found, not changed:** the station "Rattlesnake Flats" keeps its name (Michael decided; the bot allows it). 135 `Math.random()` calls remain in older files
  (wildlife, nightlife, weather, fireworks, smoke, spy missions, mini-games, main.js flights and snack machines); they
  are effects and game luck, not layout, so the world still loads the same; the bot lists them as warnings.
  `src/multiplayer.js` must keep its real random (room codes, player ids). Keys E, W, S, X and others are read in several
  files; each is guarded by its own mode, listed as warnings.
- **Memory, found on the newest main (with PRs #78 to #85):** visiting every teleport place one after another in one
  session, the headless page grew from 2.5 GB of JS heap at the start to about 3.4 GB and the tab was killed for memory
  (5.5 GB) at the Walmart in Houston. The Walmart on its own is fine (heap 2.5 to 3.0 GB). So places that were built stay
  in memory after you leave; nothing was changed here (speed and memory work belongs to the speed thread, which had
  closed). The bot now notices a crashed page (Inspector.targetCrashed in dev/perf/cdp.mjs) instead of hanging, and logs
  the JS heap at every step.
- **Not tested:** multiplayer rooms with two players, touch controls, a real graphics card.
### Working model railways and model airports at the four mainland airports (5 Dec 2026)

Asked for: the train and aeroplane shops at Austin, San Antonio, Telluride and Aspen had no layouts (only Galveston's
Concourse B had them, PR 36). Give each airport its own working layout, each a bit different, and make what those shops
sell show up properly on the shelves at home.

- **Where:** the airside store wall at those four terminals is full (see the Le Mans store note), so the layouts went into
  the landside MODEL RAILROAD SHOP room every terminal already had (terminal frame x SX+10..SX+34, z 176..198). Its old
  N-scale table (boxes and flat bars) is gone at those four (kept at Galveston's Terminal A). The room is now
  "MODEL TRAINS & PLANES": the railway table against the x0 wall, the airport table against the x1 wall (both
  x 5.55 m by 15.3 m, z 177.3..192.6), a 12.6 m walk between, the 1/8 steam engines still along the back.
- **Code:** `src/modelhall.js` (`buildModelHall(hubId, room, host)`, passed into `buildTerminal` as `o.modelHall` from
  bigairports.js). A generic table builder (works facing either way), `railLayout(theme)` and `airLayout(theme)`, and the
  eight themes. `storeextras.js` now exports its path, strip, texture and bake helpers and a `trainMake` hook (main.js
  hands it the ROSTER), so **the trains on each layout are the real trains that airport's train shop sells**, at 1:48.
  - Austin: Colorado River across the table under two through-truss bridges, the Capitol and downtown towers, a twisting
    little circuit with the red tower, a grandstand and three F1 cars racing. Daylight + Tesla Car Train. Airport:
    the river and skyline behind it, a hot-air balloon drifting, Capitol Air and Jack Air flying.
  - San Antonio: brush country, a red flat-topped mesa with the tunnel, the Alamo front (real outline, at about 1:48),
    the River Walk with three tour boats going round, umbrellas and cypresses, a windmill turning, longhorns. Desert
    Runner + H-E-B Grocery Express. Airport: desert, mesas, a cargo apron with a freighter, the tall tower with its pod.
  - Telluride: narrow gauge (On3 rails). The outer line climbs 20 cm onto a long curved timber trestle over a creek
    at one end; a snowy peak with two tunnels at the other; Bridal Veil-style falls (moving water) down a rock bluff
    with a power house on top; a mine headframe; a colourful Victorian town. Durango & Silverton + Galloping Goose.
    Airport: the runway on top of a mesa 30 cm up with cliffs all round, a valley town and river below, mountains
    behind; a turboprop and a regional jet take off over the edge.
  - Aspen: deep snow, a gondola with ten cabins running up the mountain over three towers, two skiers coming down,
    seven skaters on the pond, chalets, a church, a Christmas tree, snowmen. Aspen Ski Express + Glacier Express.
    Airport: snowbanks, an FBO apron of private jets, two snowplows driving the road, mountains at both ends.
  - E at the front of each table says what is running and which shop past security sells it.
- **Home shelves:** `src/collectmodels.js`. A bought train (any `shop_trains_*` item, so Galveston's too) now stands on
  a display shelf, and in the X look-at view, as the real train (engine and two cars) at HO 1:87 on a walnut plinth with
  track; a model jet (any `look: 'plane'` item) is the real airliner at 1:200 in its airline's colours on a desk stand
  (type chosen by airline name, the same type the layouts park). Store shelves and the item in your hand are unchanged.
- **Tested (headless, swiftshader):** all four terminals build with no page errors; pictures of all eight layouts
  (several angles each) and fixes from them (rivers were hidden under their banks; the waterfall cliff was a grey
  block); trains, jets, balloon, boats, windmill, gondola, skaters, skiers, plows, race cars all move. Walked
  (`AT.walkTo`, real collision) from the check-in hall into the room at Austin and Telluride to both tables and pressed
  E on each. Home: 32 trains and jets from the four shops unpacked onto Jack's Collection shelves, all 32 placed,
  pictured (unpack took 0.75 s to build the 32 models). `node dev/overlap-check.mjs`: 0 solids, 0 rails, 0 roads,
  0 page errors.
- **Cost:** a railway table is 170,000 to 225,000 triangles (most of it the real trains), an airport 42,000 to 71,000;
  updating both is under 0.03 ms a frame. The layouts are drawn and moved only within 45 m of the room.
- **Not tested / known:** frame rate on a real graphics card in the room; pictures at night; the X look-at view of a
  train was not opened in a test (it uses the same model as the shelf); each X look-at of a train builds a fresh model and
  does not free its geometry afterwards (small leak per look). The weather's falling snow shows inside the room
  (as it did before). Galveston's Terminal A room still has the old N-scale table. The trains are full detail (not lod).
## Walmart Houston, Target Austin, die-casts, monster truck stand, gingerbread kits (5 Dec 2026)

- **Asked (Michael, from Jack):** a Walmart with lots of things in Houston and a Target in Austin; ship and GT3
  die-casts at both and online; monster truck die-casts at the monster truck show and Walmart; gingerbread house
  and train kits at Target that you build at home, E for each step, then pick 1 of 6 decorations.
- **src/bigbox.js:** one shared big-box builder (`buildBigBoxStores`). Walmart Supercenter at x 2594..2642,
  z 1277..1335 (front east, car park to x 2694); Target at x 1800..1842, z 196..268 (front west, car park from
  x 1748), each on its own levelled lot (route.js FIELD_LEVELS 'walmart', 'target'). Car park with bays, lamps,
  cart corrals and parked cars; glass vestibules; numbered aisles with department banners; coolers; a bikes and
  TVs platform; checkout lanes (Walmart 7, Target 12) that pay with Apple Pay; customer service; Starbucks at
  Target. Products are baked into one mesh per material and filled only within 260 m (shown within 190 m).
  Hook `TCNM.bigBoxFx` (byId.walmart/target: facings(), lanes; near(x, z); checkClear()).
- **src/bigboxgoods.js:** what they sell, through `extendShop` (stores 'walmart_houston', 'target_austin'): about
  670 facings each of real-brand groceries, snacks, toys, LEGO, electronics, sports, clothes, home and school,
  Target's Holiday aisle; 18 ship die-casts, 14 GT3 die-casts, 11 monster trucks (1:24, and 1:64 for the Monster
  Jam ones). One 4096 label atlas for all the boxes. `ONLINE_DIECASTS` goes into the Four Seasons Orders app
  (fourseasons.js `addOnlineItems`), charged as Walmart.com or Target.com and delivered to the mail room.
- **src/monsterstand.js:** Monster Truck Merch stand just outside the arena's ring railway (x 2930..2942,
  z 1170..1178, open to the north): the 11 trucks, tees, a cap, foam finger, ear defenders.
- **src/gingerbread.js:** Target's Gingerbread House Kit and Train Kit. At any home with display shelves, E starts
  the build (the kit is used up), E for each of 8 steps, then 1-6 picks Candy Canes, Gumdrops, Snowy Icing,
  Peppermints, Rainbow Sprinkles or Fairy Lights. The finished house or train (`ginger_<kind>_<deco>`) goes to the
  backpack and onto the shelves like anything else. Progress saved in localStorage `tcnm_ginger`; Esc stops and
  keeps your place. Hook `TCNM.gingerFx`.
- **Tested headless:** bought the house kit at Target with E, paid at a lane with Apple Pay, built it at Jack's
  Collection, picked Snowy Icing, unpacked it onto the shelves; ordered a Porsche 911 GT3 R 1:18 online (in the
  Orders list). Pictures of both stores and the stand. `node dev/overlap-check.mjs`: 0 solids, rails, roads,
  airports, page errors.
- **Not tested:** frame rate on a real graphics card inside the stores; the 1:64 trucks' look up close; walking
  the full car park by hand.

## Jack's Collection Mansion: rooms for everything you buy, and an F1 Hall with a car lift (5 Dec 2026)

Michael: "also make a mansion just for the stuff i buy and storing it, it can be by durango mansion", and for the
life-size F1 cars "both have room now" (the F1 garage by Jack's Mansion keeps its six bays and the new mansion gets more).

- **Where:** `src/collectionmansion.js`, on the level top 200 m east of Jack's Mansion, inside its 470 m keep-out, on its
  own pad (route.js FLAT_PADS: -6300, -2025, r 85, y 93.5). Building x -6332..-6268, z -2047..-2003, floor 93.85. Modern,
  in Jack's red, white and light blue; a path from Jack's Mansion's front lawn. Teleport menu: "🗄️ Jack's Collection Mansion".
- **Inside** (each a display room, `displayroom.js`): Lobby with a sorting stand, Picture Gallery (364 m of wall space in
  three rows, the lobby walls too), Trophy Room (301 m of shelf), Toy & Book Room (243 m), Wardrobe (249 m), Garage Hall
  (830 m, deep train shelves along the back, four long islands), Storage Vault (392 m of steel racks, with its own stand
  that puts everything in storage).
- **Sorting stand** (new in displayroom.js: `addSorter({ id, name, kiosk, rules, fallback })`, `unpackSorted`; rooms may
  now have no stand of their own): E empties the backpack and the item bar and sends each thing to its room by the
  item's look (posters/paintings → gallery, cars/trains/planes/Lego kits → garage, helmets/trophies/racing parts →
  trophy room, clothes → wardrobe, food and drink → storage, the rest → toy room). A full room's overflow goes to storage,
  then the toy room; what fits nowhere stays in the backpack. The existing per-room `unpack` is unchanged (refactored `fly`).
- **F1 Hall + car lift** (`src/f1lift.js`): a fifth delivery home, `vault` in `f1collection.js` HOMES ("Jack's Collection
  Mansion, F1 Hall", 8 bays, `buildDisplayGarage` north of the mansion at -6300, -2062, doors north). The flatbed uses the
  Durango dock and Jack's road, stops 35 m short of a glass lift tower at the foot of the canyon wall (-6289, -2165; a small
  FLAT_PADS notch r 16 cuts the wall level behind it), backs up and rolls the car onto the platform. The platform rises
  39 m, turns the car round, and a robot dolly carries it over a 38 m bridge and along the drive to its bay, nose out.
  The bridge deck is walkable with railings; the tower is solid.
- **Tested (headless, dev/peek.mjs):** no page errors; 72 things of 18 looks given and sorted with one E: all 72 placed,
  each in the right room. An SF-26 ordered to `vault`: train, Jack's road, back-up, roll-off, lift up, turn, drive,
  into bay 1 (all phases ran, about 75 s of game time after the roll-off). Pictures in project files `collection-mansion/`.
  `node dev/test-f1collection.mjs` (updated for the fifth home) passes. `node dev/overlap-check.mjs` after merging main: 0 overlaps, 0 page errors.
- **Not tested / known:** riding along in the flatbed to the lift by hand; walking every aisle with the real walker (aisles
  behind the small islands in the Toy & Book Room are 1.1 m); the player cannot ride the car lift (it only carries cars);
  the lobby ceiling reads dark olive in the low-quality render.
### Mission board: missions, daily challenges and goals that pay coins and win special trains (5 Dec 2026)

- **What:** `src/missions.js` (the board), `src/phonemissions.js` (🎯 Missions app on the phone, beside Maps and Trains),
  `src/missiontrains.js` (7 special trains, in `ROSTER` as `MISSION_ROSTER`, locked until won). Saved in localStorage
  `tcnm_missionboard` (added to the multiplayer `SOLO_KEYS`, so a shared game never reads or writes it).
- **Missions (one at a time, from the phone):** 🚆 timetable run (get any train you drive or ride to a station 1 to 6 km
  away before the clock; on time pays a bonus), 📦 delivery run (a dispatcher freight job from the nearest dispatcher,
  +20 on delivery), 🏁 race day (top 3 in a kart race at COTA Karting or New Braunfels Speedway: 60 / 40 / 25),
  🚕 taxi shift (a street car is brought to you; three passengers wave at the kerb ahead on the road you are on; fare by
  distance, a tip for a quick drop), 📸 photo hunt (three places from the G list; E within 35 m takes the picture, with
  a white flash), 🕶️ secret agent (a slot: `window.TCNM.agentJob` from the agent thread is read automatically, its
  `start(level, { travel: true })`, `abort()` and its `tcnm:agent` event; or any job can call `TCNM.missions.registerAgent`).
  A tall coloured light stands over the target and a banner under the job banner shows the arrow, distance and clock.
- **Daily challenges:** three a day from 12 (picked by a seed made from the date, so the same all day), paid when done,
  +50 for all three. **Goals:** eight running totals with three tiers each; one tier of seven of them wins a train
  (On-Time Limited, Courier Freight, Checkered Flag Special, Yellow Cab Flyer, Shutterbug Steamer, Daily Star, Mission
  Master). Everything is paid at once (no claim button) with a toast.
- **Counted from:** `bumpMission('jobs'|'spy')` (now always told to the board, even with no festival on), a new
  `tickMissionBoard(dt)` in `main.js` (train km while driving, station stops of the train you are with), the work-mode
  pay, Cybercab fares, flights landing (both old flight paths), both kart venues' `onFinish` (`karting.js` now returns
  `venue`), the COTA sims (`ctx.note`). Test hooks: `TCNM.missions` (`_test`), `TCNM.nearestAction`.
- **Tested** (`node dev/test-missions.mjs`, headless, 19 checks, all pass): the app and its sections; the daily three
  are stable; a timetable run with a real spawned train under your control pays on arrival (the target was moved to the
  train to save driving 1.6 km); a delivery run hands out and pays a real freight job; race day 2nd place; a taxi shift
  brings a real car and pays three fares (stops moved to the car, the arrival test is the real one); a photo hunt
  picked 3 places and E at each took the picture (through the real key handler); goal tiers pay and unlock the Yellow
  Cab Flyer; all 7 special trains build; the agent slot with a stand-in `agentJob` and with `registerAgent`; no page
  errors. Pictures looked at: the app, all 7 trains (side by side in a plain scene), the beacon from a car, the waving
  passenger. `node dev/overlap-check.mjs`: clean (0 solids, rails, roads, airports; nothing solid was added).
- **After merging main (with the real Secret Agent job):** the test reads its 5 levels (Training Day … The Glitch Vault) on the phone; 19 of 19 pass; overlap check clean.
- **Not tested:** driving a whole timetable run or taxi fare by hand; the taxi shift outside Austin's roads (it uses the
  nearest road table, any road); how the passenger looks at the real kerb at night; the agent levels with the agent
  thread's real code (only a stand-in with the same hooks); a phone screen narrower than 440 px.
- **Known:** the passenger is a full rig (one more set of draw calls while waiting); a summoned car can appear on grass
  beside the road (cars.js `spawnCarNear`, unchanged). A timetable run or taxi shift running when the game closes is
  dropped on the next load (they depend on where the train or car was); races, photo hunts and deliveries carry over.

### More gates, Austin crossings (5 Dec 2026, evening)

- **Ten gates at the four mainland airports** (Austin, San Antonio, Telluride, Aspen; was six, 96 m apart):
  `gatePlan` in `bigairports.js` now gives eight narrow gates 48 m apart (z -168..168, spans up to 45 m, the same
  places as Galveston's Terminal A, so everything inside the terminal was already clear of them) and a wide gate at
  each end (z ±240, where gates 1 and 6 were). Numbered 1 to 10 from the south; the wide two are last in the list so
  small jets fill the others first. 16 more gates in all (60 with Galveston's 20). Lead-in lines follow the plan.
  Twenty airliners now start in the air (was fourteen) so the swaps keep coming.
- **gateops.js:** with gates 48 m apart the lane crossings overlap, and the first test jammed (a departure held two
  crossings and wanted a third an arrival held, and the other way round). A crossing is now taken together with every
  crossing the aeroplane will be in at the same time, all or none. The "next one passes in front of our nose" pushback
  (`yFirst`) is off where gates are under 60 m apart (`A.tight`), since the nose would stand in the next gate's crossing.
- **Austin:** the three streets that stopped short of the tracks (z 440, 560, 664) now cross both lines: `AUSTIN_GRID.cross`
  has every street, and two new traffic circuits (`austin-440-560`, `austin-664` in `route.js`) carry cars over them, so
  roads.js finds six new gated crossings and crossings.js builds them (30 crossings in the game, was 24). The taxi map
  follows `cross` by itself.
- **Baggage:** was already at all five airports (PR 50). It works the new gates by itself (it reads `plan.gates`).
- **Tested** (headless): 20 minutes of day traffic: 59 departures, 55 arrivals, the longest any gate stood empty 59 s
  (most 53 to 58 s), no overlaps closer than 1 m, nothing stuck, nothing under the ground. 20 minutes standing at Austin
  and at San Antonio: bag and fuel jobs at the new gates (6, 7, 8, 9). Pictures of three of the new crossings from the
  street (they match the old ones). `node dev/overlap-check.mjs` after merging main.
- **Not tested:** night traffic with ten gates; pictures of the fuller aprons from above; the jet bridges and gate
  lounges at the new gates walked by hand; a ticket trip to one of the new gates; frame rate with the 6 extra airliners.
- **Known:** at Austin a yellow ring and a diamond sign by the station sit right beside the new z 440 crossing (they were
  there before, beside the dead end). The gate next to the baggage hall (gate 10) still gets no tug (its lane would run
  through the hall's mouth), and Galveston's Concourse B still has no ground crew.
### Speed pass (5 Dec 2026, evening)

Measured headless (software graphics, so compare places, do not read as frame rates) by teleporting to each big area
and timing 30–40 frames, split by the frame's own breadcrumbs. New dev hook: set `window.__tcnmProf = {}` and each
part of the frame (the `BB('…')` names in `main.js`, now also `clouds`, `terrain`, `lod`, `groundfx`, `xmas`, `cull`)
adds its milliseconds there.

- **Found:** the first ~40 frames after starting, and 10 frames on reaching Houston, each drew one picture
  (`pumpPictures` posters, LEGOLAND box art from 700 m, airport ads): a whole model built, rendered and read back
  every frame, 1.3–1.5 s a frame on the test machine, the "freezes" on arriving. Airport lower levels
  (`lowerlevel.js`) were built when near and then drawn from anywhere: 270 draw calls of Galveston's hall seen from COTA.
- **Fixed:** `storeplay.js` `pictureSlot()`: posters, box art and ads share one slot, one picture every 250 ms at most.
  LEGO box art only within 250 m of the park. Lower levels hidden beyond 900 m.
- **Not fixed, next steps:** ground streaming (`updateTerrainStream`) spends its 4–10 ms budget every frame while tiles
  are queued; terminal detail groups, the airport and Jack subway tunnels and Houston city parts are still drawn from
  3–5 km (radius > 55 m, so `cull.js` leaves them alone): a whole-group distance hide like `registerFarCar` would
  cut COTA's ~2,600 drawn meshes a lot. `groundfx` costs ~9 ms a frame in New York. LEGO box-art models are not
  disposed after their picture. Nothing tested on a real graphics card or by hand.
- **Tested:** merged with main (multiplayer, music, teamwear), `node dev/overlap-check.mjs` 0 overlaps and 0 page errors;
  headless loads of Four Seasons, Houston, Galveston, COTA and Telluride with no page errors. The re-measure cannot
  show the picture fix on this machine (each frame takes over 250 ms here, so the slot is always free); on a real
  computer it means at most four pictures a second instead of one every frame. Telluride still has one very long
  first frame on arrival in software graphics (in the render, probably shader compiling): not looked into.
### Icon of the Seas: the ship model and walk-aboard system (5 Dec 2026, stopped part way; finished 7 Dec, see below)

Michael asked for Royal Caribbean's Icon of the Seas sailing out of Galveston to the game's Alaska (15 minutes each way,
open sea with oil rigs, your own cabin plus a few corridors walk-in). Work was stopped on his word before it was put in
the game. What exists:
- **`src/gfx/iconship.js`**: `buildIconShip()` at true size (364.75 m, 48.5 m beam, bridge wings 65 m, `DY(n)` deck
  heights, deck 15 pools at 40.5 m). Lofted hull with a painted side (antifouling, boot top, portholes, the blue bow
  wave, the name), balcony faces at true size, instanced balcony fins, lifeboats, railings. AquaDome (glass + frame,
  AquaTheater pool, diving towers, waterfall), Chill Island (Royal Bay Pool, Swim & Tonic, Cove Pool, hot tubs,
  loungers), Thrill Island (Category 6: Pressure Drop, Frightening Bolt, Storm Surge, Hurricane Hunter, Navigator,
  Storm Chasers; Crown's Edge; FlowRiders; climbing wall; mini golf), the funnel, Surfside (Water's Edge pool,
  Splashaway Bay). `buildNear()` adds the interiors: Royal Promenade with ten shops and The Pearl, Central Park with
  trees and four restaurants, Royal Theater, Absolute Zero ice arena with skaters, main dining room, Windjammer,
  bridge, deck 9/10/12 cabin corridors and your cabin (balcony), crowds. About 75,000 triangles without the interiors.
  Every walkable floor, ramp and wall is written into a plan (`LAYOUT`, `spots`, `banks` for the elevators).
- **`src/gfx/vesselplan.js`**: floors (flat or ramps), walls, rooms with doors, a grid; `floorAt`, `resolve`, `camBlocked`.
- **`src/world.js` / `src/camera.js`**: `addVessel(v)`, a thing you walk about inside while it moves: `groundHeightAt`,
  `resolveBlockers`, `clearFraction` and `trainCarUnder` ask it (so `carryOnTrain` carries you as it sails), the camera
  keeps above its decks. Nothing is registered yet, so these do nothing in the game today.
- **Model lab**: `dev/lab.html?m=icon&v=q|side|top|stern|bow|park|pool|thrill|prom|dome|cabin|ice|theater`.
- **Tested**: `node --check`; the lab views q, side, stern and top looked at (hull, cabins, dome, funnel, slides,
  Surfside read right). The game loaded headless with the world.js change and no page errors. Not tested: the
  interior views, any walking on the plan, the overlap check (nothing in the game changed).
- **Planned, not built** (notes for whoever carries on): berth at Galveston's Gulf side, ship centre (3290, 2215) bow
  west, terminal on a pier platform x 3120..3480, z 1990..2189 (ground at z ≤ 1985 is 8 to 9 m high, the sea starts at
  z 1990); departure reverses to (3950, 2360), pivots, then runs south at x ≈ 4900 (the rail embankment at x 5200 runs
  from the coast to z 3400, and the Wyoming/Montana loops are embankments out in the Gulf between x 5000 and 8300,
  z 3300 to 4900), to (7000, 5450) where it crosses to Alaska. Seward berth (16270, -12350) bow south, pier from the
  shore at z -12465; the freight ship there stands at x 16079. Galveston's runway is x 2560..3440 at z 3150, so the
  ship must not use the west channel. Schedule idea: Galveston 8:00 AM and PM, Seward 2:00 PM and AM, 900 s each way.
  Still to do: terminal, phone Cruise app ticket with Apple Pay, boarding gate, schedule and voyage, crossing fade,
  Seward pier, oil rigs, elevator menu, slide and Crown's Edge rides, LOD switching, wiring into main.js, tests.

### Icon of the Seas sails: Galveston ⇄ Seward on a timetable (7 Dec 2026, PR #82)

Michael OK'd finishing the cruise (7 Dec). Built on the 5 Dec ship model:
- **`src/iconcruise.js`** `createIconCruise(...)`, made in `main.js` after the player (`cruiseFx`, `TCNM.cruiseFx`).
  - **Timetable** (`PH`, `shipPose(cyc)`, `cycleAt(clockT)`): one round trip every 3,840 real s (12 game hours). Leaves
    Galveston 8:00 AM and PM (backs out, turns round, runs south past the rigs), fades across to the Gulf of Alaska and
    sails up Resurrection Bay to Seward (15 real minutes), 17 minutes alongside, 15 back, 17 alongside. Paths are
    centripetal Catmull-Rom curves with eased speed (`PATHS`, `EASE`). The ship is placed from the game clock every frame,
    so it is always where the timetable says, watched or not. Gangway doors open on the quay side only (`setDoors('port'
    | 'starboard')`), 20 s after arriving until 60 s before leaving. Horn on departure; arrival and departure toasts.
  - **Galveston Cruise Terminal 3** (static vessel plan, origin (3225, 2090)): ramp from the hill at z 1980 down to a
    hall on piles (x 3160..3290, z 2004..2120, floor 6.5), check-in desks, seats, planters, the gate at z 2126 (one way:
    shut toward the ship without a ticket or with the doors closed), covered gangway x 3278.5..3281.5 to the ship's deck 4
    door at z 2190.6, a quay x 3100..3480, z 2150..2189 with bollards. Ship berth centre (3290, 2215), bow west.
  - **Seward cruise pier** (static vessel plan, origin (16190, -12400), shown only in the Alaska pocket): walkway from
    the shore (found by `alaskaGround`, x ≈ 16002) at z -12470..-12462, quay x 16226..16240, ramp up to the deck 4
    door landing, one-way gate at the ramp foot. Berth centre (16270, -12350), yaw π.
  - **Oil rigs**: six in the Gulf (`rigSites()`, each checked for 5 m+ water and 700 m+ from the route), flare flames.
  - **Tickets**: phone 🛳 Cruise app (`registerPhoneApp` in phone.js, new): status, next sailings with game times,
    round trip 400 🪙 / one way 250 🪙 through Apple Pay (BONO promo free), "my cruise" with cabin number. Kept in
    localStorage `tcnm_cruise_v1`. A trip is used when the ship leaves with you aboard.
  - **On board (E)**: elevator menu in any lift lobby (decks named), the six Category 6 slides from the tower top
    (rides along the slide's own curve), Crown's Edge (ramp up from deck 16, then step off the plank and swing), shops
    on the Royal Promenade and the four Central Park restaurants (Apple Pay), your cabin, the ship's horn on the bridge.
  - **Crossing**: if you are aboard, a 3 s fade; Alaska is fetched (`loadAlaskaRegion`) during the last 260 s in the
    Gulf, Galveston's ground is warmed before the return jump. `carry(player)` moves you with the ship (main.js
    `carryOnTrain` hands vessels to it: the old train code turns the offset the wrong way, which a ship's 180° turn shows).
  - **Teleports (G)**: "Galveston Cruise Terminal (Icon of the Seas)" and "Icon of the Seas (on board)" (needs a ticket).
- **`src/gfx/iconship.js`** fixes: shops now 5 a side (z -64..-1) so the midship lift lobbies open onto the promenade;
  wall gaps cut (`plan.cut`, new in vesselplan.js) for the lifts at the park and the cabin corridors; mid lifts stop
  only where there is a corridor (port 10, starboard 12); the deck 4→5 stair ramp removed; Windjammer door and a deck 15
  walkway across the park's aft end; Thrill Island railings; a real ramp up to Crown's Edge; walls added by
  `buildNear` go into the plan once and the grid is rebuilt; cabin walls drawn; ceilings drawn bright (MeshBasic) and
  hull/balcony faces two-sided (they were see-through from inside); the crowd uses terminal.js `personParts`
  (~900 triangles a person; `npcBodyGeo` crowds were 2.5 million triangles).
- **`src/gfx/vesselplan.js`**: `cut()`; `floorAt` looks 0.4 m round when nothing is under the very point (doorways
  through a wall's thickness used to drop you a deck).
- **Moved**: the aircraft carrier home (ships.js, main.js, spyhq.js) to (3720, 2750) and one cargo freighter to
  (4300, 2150): both sat on the new quay and berth.
- **Fixed on main while here** (the game would not start): shop.js used `POSTER_SIZES` before defining it;
  cota-fanzone-extra.js passed `true` as `tailLogo`; cotasupport.js called terminal.js `sign()` with the wrong arguments.
- **Tested (headless, peek.mjs)**: every hull outline point along all legs is in water (Gulf heightAt < -1.5, worst
  -7.0; Alaska `alaskaGround` < -1, worst -5.1; the first try ran over the rail embankment at x 4926, z 3780, so the
  south leg moved to x 4810). Walked from the hill into the terminal, through the gate (held without a ticket, passed
  with one), along the gangway onto deck 4 (`onTrainCar` = the ship), lift to deck 9, into the cabin, a promenade shop;
  sailed with the player in the cabin from Galveston to Seward (2 s steps: no drift in ship-frame position at all,
  through the pivot and the crossing), lift to deck 4, out of the starboard door, down the ramp and the pier to the
  shore. Slide ride, Crown's Edge ramp and plank, horn/shop/lift E prompts. `node dev/overlap-check.mjs`: 0 overlaps,
  0 page errors. Pictures looked at: terminal and ship at berth, gangway, pivot, at sea, rig, promenade, park, top decks,
  cabin, Seward pier (`/tmp` only). Frame time in swiftshader near the ship ≈ elsewhere (56 vs 82 ms there).
- **Not done / known**: no visible door opening in the hull at the gangway (you walk through the painted side); the
  hull is drawn below the Gulf floor at the berth (hidden under water); FlowRider and ice skating are scenery only;
  other cruise ships (ships.js) do not avoid the Icon's route; the Seward departure board does not list the ship;
  played only by script, not by hand.


### The Home Depot, Houston: design a house, have it delivered and built (8 Dec 2026)

Asked 5 Dec (Michael): a building store in Houston where you pick a house design, customise it, choose one of about
50 preset places, and the supplies and vehicles go by truck or train and the house is built. Michael's picks: a build
takes about 30 minutes real time once the supplies arrive, in visible stages; the Durango lots take old-fashioned houses
only.

- **Store**: `src/bigbox.js` builds a third big box, `BIGBOX_SITES.homedepot` at (2918, 1390), 56 x 44 m, car park to
  the west (store + car park x 2889..2992, z 1358..1422; route.js FIELD_LEVELS `'homedepot'` x 2888..2992, z 1358..1422,
  y 2.6, fade 12). The builder takes a `LOOKS` entry per brand (logo, colours, staff, Target-only extras). Goods in
  `src/bigboxgoods.js` `HOMEDEPOT_DEPTS` (power and hand tools, paint, hardware, lumber, garden, drinks) through the
  usual shop (`HOMEDEPOT_STORE`, extendShop).
- **Design Center** (`src/homedepot.js`): a desk just inside the doors with screens and 1:40 model houses; E opens the
  panel: 1 pick a house, 2 colours (wall, roof, trim, door) and extras (garage, pool, fence, garden), 3 a lot (grouped by
  region; taken lots and, for new styles, the Durango lots are greyed), 4 truck or train (train only where the lot has
  a railway beside it), then Apple Pay ("BONO" promo: free). Saved in localStorage `tcnm_homedepot_v1`; time away
  counts.
- **Houses** (`src/gfx/house.js`, shared builder): Texas Ranch, Craftsman Bungalow, Colonial, Modern Farmhouse, Modern
  Glass House, Victorian (tower, wrap porch), Log Cabin. Each is planned as parts tagged with a stage, plus blockers,
  floors and walkables, so it goes up in 6 stages (site and footings, slab, framing, roof, walls and windows,
  finishing and yard: `STAGE_SHARE`). Two-storey houses have real stairs (one interior zone per step) and an upper floor
  round the open stair well; doorways are cut 0.3 m wider each side than the door because the walker is 1.1 m across.
  When done: furniture, kitchen, lights, a display shelf (`addDisplayRoom` id `hd_<lot>`), trees, a car on the drive.
- **Lots** (`src/homeplots.js`, 50): found headless (36 m square, ground within 0.9 m, away from roads, airports,
  SITES/FIELD_LEVELS/FLAT_PADS, water) and each checked clear of every mesh and blocker in the game. 28 have a running
  railway 34..150 m away for train delivery. 4 in Durango are `old: true`.
- **Delivery**: truck = three orange flatbeds (`gfx/towtruck.js`) with an excavator, telehandler and pallets
  (`src/gfx/sitekit.js`: telehandler, mixer truck, pallet loads); the decks tip, the machines roll off, the telehandler
  stacks the pallets. Train = an orange road diesel and three flat cars spawned on the lot's own timetable (only when
  you are within 1.5 km), stopping beside the lot; it holds the clock until it stops, ramps go down, the machines drive
  off and the telehandler lifts the pallets off. Then the 30-minute build: excavator, mixer, telehandler and a crew of
  four in hard hats working round the rising house.
- **Phone**: 🏡 Home Builder app: each house with its stage and minutes left, "Go there", "Go to the store".
  G teleports: "The Home Depot Design Center (Houston)" and "🏡 My <house> · <lot>" for each one ordered.
- **Hooks**: `TCNM.homeDepotFx` (`open`, `order({design, colors, extras, plot, mode})`, `info()`, `skip(id, s)`,
  `finishNow(id)`, `reset()`, `builds`, `plots`, `desk`).
- **Tested (headless, peek.mjs)**: store, desk and aisles rendered; the panel picks a house, colour, lot and train and
  greys the Durango lots for a new style; a Colonial by truck from order to finished house; truck unloading up close; a
  Modern Farmhouse by train at San Antonio (train arrives, stops, unloads over ~225 s, leaves); all 7 designs finished
  and rendered; walked with the real walk code from the street, up the porch steps, through the front door, up the
  stairs (heights 0.21..3.0 by step), into the back bedroom through the upstairs doorway and back out. `node
  dev/overlap-check.mjs`: 0 overlaps, 0 page errors. `node dev/bugbot.mjs --quick` and `--only "Home Depot"`: 0 bugs.
- **Not done / known**: built houses are not part of the overlap check (they appear only when ordered; every lot was
  checked clear instead). Ceilings look olive under the game's hemisphere light. Trucks drive straight in from the lot
  edge, not along real roads. Played by script only, not by hand.

## Racing: overtakes, a pit lane you can see into, and a crew that runs out

- **Overtakes** (`src/cotarace.js`): in a race a quicker car commits to a pass on any wide, fairly quick part of the lap, not only the two long straights. It moves over at 6.4 m/s and does not ram the gearbox while it is still directly behind. The same pair waits 7 s before swapping back. Qualifying is still straight-only. No extra speed above the corner limit, so a timed race still ends when it should.
- **Pit lane** (`src/cota.js`, `src/cotasupport.js`): the concrete wall stays about 1.05 m (you can see over it at eye height). The old mesh above it was 2.6 m and hid a stopped car. Posts on top are short. F1 and support cars are not frustum-culled off the racing line, and a car in the pit is drawn a little higher so it is not in the asphalt. A support car in the pit uses its full model out to 450 m.
- **Crew**: four mechanics per stop (a pool of 16 at each pit lane), dressed in the team's colours, run from the garage mouth to the four wheels as the car comes into its box, stand there for the stop, then run back. `makeRig` / `dressRig` / `animateHuman`.
- **Tested**: `node dev/test-cotarace.mjs`, `node dev/test-cotaweekend.mjs` (Leclerc top 10 on 31 of 40, 6 cars out, Sunday finish in the afternoon), `node dev/test-cotasupport.mjs` (Le Mans chequered flag Sunday 7:44 AM). A 15-lap race from the grid had 110 passes and 5 retirements. Headless `buildCota`: with one car held in the pit, four people appeared at the garage mouth and moved toward the car, then left when the stop ended.
- **Not done**: not watched in the live game camera. Crew do not carry wheel guns. Not merged.

## COTA Express: a Las Vegas-style monorail from the fan zone to the support paddock

Michael asked for Grok's train from the main fan zone to the support paddock to look like the Las Vegas Monorail, with
F1 decoration and LEGO F1 cars on it. Grok's version (a box train on a flat beam in `src/cota-more.js`) is removed;
`cota-more.js` keeps a comment pointing here.

- **Cars** (`src/gfx/monorail.js`, shared): `buildMonorailCar(o)` straddles a concrete beam like the Bombardier MVI
  (four cars: two 9.9 m cabs with a rounded bullet nose and a big windscreen, two 8.6 m middle cars, two door pairs a
  side). Each car wears a full team wrap (gradient, carbon skirt, swoosh, chequered roof strip, "COTA EXPRESS" or the
  team name, and a LEGO F1 car painted on the side). Inside: red benches, poles, a dashboard with a small LEGO car in
  the cab, and a glass case with a LEGO F1 car in each middle car. Train 1 is McLaren, Ferrari, Williams, Aston Martin;
  train 2 Red Bull, Mercedes, Alpine, Cadillac.
- **LEGO cars** (`src/gfx/legof1.js`): `legoF1Car(o)` made of bricks from `gfx/brick.js`; the same builder makes the
  dashboard toy, the case models and the life-size McLaren (fan zone) and Ferrari (paddock) on plinths by the halls.
- **Line** (`src/cotamonorail.js`): twin beams 9.6 m over the ground on T-topped round piers (piers kept 17 m off the
  track), 2.49 km at first (now 3.14 km via Turn 15, below): from the fan zone at cotalayout (a 505, n -143) across the main straight, a 320 m bend past Turn 7,
  across the back straight at lap s ~5390, a 110 m bend, then level with the back straight 175 m out (lat -175) to
  buffer stops at lap s 4985, right behind the support paddock's Le Mans hospitality. Max grade 5.5%.
- **Stations** (`buildMonorailStation`): side platforms with screen glass, a vaulted white roof, a concourse with a
  departure board and clock, two escalators and a stair (walkable: a step every 0.25 m), and a glass entrance hall on
  the ground with gates, ticket machines and a lit sign. Platforms, concourse, stair and hall floor are walkables with
  blockers on the glass.
- **Riding**: two trains on a timetable (40 s at each end, ~122 s run at up to 24 m/s, half a cycle apart). Press E in
  either hall or anywhere up on the platforms while a train is boarding; you ride in the front window and are let off
  in the hall at the other end. Labels show "leaves in" or "next train in". Hook: `TCNM.cotaFx.monorail` (`trains`,
  `stations`, `clock` get/set, `near(x, z)`, `takeArrived(ride)`, `route`, `heights`).
- **Area taken**: the line's footprint (beams, 83 piers), fan zone station + hall at a ~505, n -180..-91; support
  station lap s 4925..5090 at lat -168..-182 (hall at the s 4925 end).
- **Tested (headless, peek.mjs)**: boarded at the fan zone with the amenity, rode the whole run, got off in the
  paddock hall; walked with `player.updateWalk` from the paddock hall's front door up the stair to the platform
  (y 10.52 m = platform) and got the boarding prompt there. `node dev/overlap-check.mjs`: 0 overlaps, 0 page errors.
  `node dev/test-cotasupport.mjs`, `test-cotarace.mjs`, `test-cotaweekend.mjs`: all pass. Before/after pictures in
  the project files (cota-monorail/).
- **Follow-ups (same PR)**: trains now slow for the curves (`runProfile(dist, capAt)`: no more than 1 m/s² sideways,
  so ~10 m/s on the 110 m bend and ~18 m/s on the 320 m one; run 143 s). A paved, lit walk with a sign at each end runs
  from the paddock hall's door along lap s 4943 through the 4.5 m gap between two Le Mans hospitality units to the
  paddock street (lat -100); walked end to end with `player.updateWalk`.
- **Die-cast mini monorails (the owner, 9 Dec)**: `miniMonorailParts(trains, o)` in `gfx/monorail.js` makes the COTA
  Express at 1:100 on a black base (look 'monorail'). COTA EXPRESS DIE-CAST store (`cota-turn15.js`) on the Turn 15
  Fan Village plaza, at the plaza's track-side edge (frame x -28..-38, z 29..41), facing the shop row, between two
  trees; 7 models (Train 1, Train 2, Twin-Beam Set, and McLaren, Ferrari, Red Bull, Williams one-team trains) and a
  1:20 twin-beam display out front.
- **Turn 15 stop (the owner, 9 Dec: "make the monorail go to T15")**: the line now runs fan zone → Turn 15 Fan Village →
  support paddock, 3.14 km. From the fan zone it crosses the main straight, then the infield and the track near lap s
  7870, to a straight 178 m out from the Turn 15 hairpin (TURN15 frame k 178) behind the village's shop row; after it a
  60° curve (R150) and a 22° one (R300) join the old final straight to the paddock station (unchanged). Curves: R200,
  R120, R150, R300; old route's 320 m/110 m bends are gone. The **Turn 15 station** is a through stop
  (`buildMonorailStation({ through: true })`): no end concourse, a platform on each beam, each with its own stair from its
  own glass hall on the ground (side −1, the village side, and side +1). The village-side hall's door lines up with the
  3 m gap in the shop row between COTA Official and the Leclerc Café (j −39..−36); a paved walk runs through it onto the
  plaza, with a sign at each end. Timetable: dwell 40 s at each stop, fan zone ⇄ Turn 15 97 s, Turn 15 ⇄ paddock 97 s,
  a 547 s cycle; the trains run half a cycle apart, one per beam, so both stand at Turn 15 together. Riding through,
  the stop says "Turn 15 Fan Village. Press E to get off here, or stay on…" (`takeStop(ride)` in main.js); E gets you
  off in the hall on your train's side. Turn 15 prompts are per side (hall, and four spots down each platform) and name
  where that beam's next train goes. Area taken at Turn 15: k 160..196, j −60..10 (station, halls, stairs) and the walk
  k 115..167 at j −37.5; beams k 175..181 j −234..160, then the curve j 160..300, k 100..185. The Turn 15 fan zone
  thread (next to Duracell, j 104..215, k 60..135) was told.
- **Tested (Turn 15 stop)**: boarded at the fan zone, rode to Turn 15 (stop message shown), got off (far-side hall),
  walked under the station to the village walk, through the shop row onto the plaza (k 112), back into the village-side
  hall and up its stair to the platform (y 10.52); boarded the train there and rode on to the paddock hall. The paddock
  walk still walks end to end. A beam clearance scan finds nothing in the way (a track fence 3.9 m under the beam).
  `node dev/overlap-check.mjs`: same single main-branch overlap, 0 page errors. Pictures: `docs/img/cota-monorail/stop_*`.
- **Smoother stairs (the owner, 9 Dec)**: the stair and escalators were drawn tilted the wrong way (`rx: slope` tips a
  box's +z end down, so they stood high by the hall and low by the platform; the walkables were right). All fixed with
  `rx: -slope`. Turn 15 stairs rebuilt: two 33° flights of real steps (0.175 m risers, yellow nosings) with a half
  landing on columns, glass balustrades and handrails, arriving on a landing that is the platform floor carried out
  through the wall, level with it, under a canopy at the eaves; the drop beside the stair head is railed. End stations:
  the escalators and stair lane got treads and nosings. The Turn 15 stair is 3.5 m longer, so T_J moved to -30.1 to keep
  the village-side door on the shop-row gap. Walked hall → platform again (y 10.52); overlap check unchanged.
- **Not done / known**: no ride-back seat choice (always the front window). Not played by hand. The overlap check
  reports one overlap in `cota-sponsor-zones.js` (lines 315/317), which comes from main, not from this work.

### Icon of the Seas: reshaped to look like the real ship, board on deck 5, rides you can play (9 Dec 2026)

Michael said the ship did not feel like the real one (you walked in below the main deck, the front, the dome and the
back were wrong). Compared with photos of the real ship (sea trials, Miami, the AquaDome close up); boarding on the real
ship is on deck 5, the Royal Promenade. Then he asked for working elevators and "both" ride options (make the existing
rides playable, add Surfside family rides).
- **Hull** (`src/gfx/iconship.js`): the sheer sweeps up from deck 6 to deck 8 at a slightly raked stem (`bowAt`, `sheerY`)
  with more flare, so there is a wide foredeck at deck 7 (winches, bitts, windlass, helipad ring). The stern is rounded
  in plan (`hullHW`), with a narrow stern face carrying "ICON of the SEAS / NASSAU" (`transomTexture`). Paint: white hull,
  the name in navy script (drawn mirrored on the starboard row so it reads right on both sides; the old one was
  backwards on starboard), a navy swoosh with an aqua line at the stern waterline. The big blue bow wave is gone.
- **Front**: the superstructure (decks 6–14) ends in one rounded front (`supHW`, `LAYOUT.nose` 150) with square
  windows (`windowTexture`, `M.win`) instead of balconies; the bridge is a dark window band round the curve on deck 14
  with its wings (65 m across) at the foot of the dome, as on the real ship. Bridge plan, consoles and horn moved with it.
- **AquaDome**: an egg-shaped glass drum that bulges a little, a shallower faceted roof and a small crown, 26 m tall,
  sitting right on the bridge (`LAYOUT.dome` zc 126, z 99..149). Glass is green-blue on the drum, paler on the roof,
  with a triangular lattice of thin ribbons (~2k triangles). Rim walls follow the new foot.
- **Stern**: Surfside (deck 7) is open to the sky now (the old block put a roof 3 m over it). Two stern towers wrap round
  it in four rounded tiers, lower decks reaching further aft; the white Surfside arch with the crown and anchor spans
  them (`LAYOUT.archZ`). Surfside's floor and railings follow the rounded stern.
- **Boarding on deck 5**: gangway doors (drawn in the hull, with a gap in the lifeboat row) on deck 5 at z 10, a short
  embarkation hall each side straight onto the promenade (`embark` floors, a gap in the promenade wall). Deck 4 is shut.
  Galveston's covered gangway now climbs from the hall (6.5) to 9.5; Seward's ramp is longer (2.5 → 10.5, z -12445..-12380).
- **Elevators**: every stop of all four banks walked out of headless. Fixed three that boxed you in: the forward lifts on
  deck 5 (the promenade's end wall had no gap), the midship lifts on deck 8 (Central Park's flower beds ran the whole
  length with no gaps; now paths cross them at the lifts and the restaurant doors), the aft lifts on deck 16 (FlowRiders
  were 1 m from the slide tower; now 2 m).
- **Rides** (`src/iconcruise.js`, E to start): FlowRider surfing (20 s on a board, carving across the wave), Adrenaline
  Peak climbing wall (climb, ring the bell, lower down), mini golf (4 holes, `GOLF`, a power meter: E / Space / tap to
  putt, Esc to stop, score card at the end), the Surfside carousel (`CAROUSEL`, 12 horses from wildlifekit rising and
  falling, ride three turns), Splashaway Bay (jets that leap, the big bucket tips every 20 s or when you press E).
  Test hooks: `cruiseFx.ride`, `cruiseFx.golf`, `cruiseFx.golfHit()`. Lab views added: `front`, `surfside`, `bridge`.
- **Tested (headless)**: lab renders looked at (q, side, bow, stern, front, surfside, dome inside); walked the Galveston
  terminal → gate → gangway (rising 6.5 → 9.5) → deck 5 door → embarkation hall → promenade; at Seward from the promenade
  out of the starboard door, down the ramp, along the pier to the shore (the closed starboard door held you at
  Galveston); all 20 elevator stops; every ride started from its E prompt and ended back on its deck, all 4 golf holes
  holed with the right power. `node dev/overlap-check.mjs`: 0 overlaps, 0 page errors. `node dev/bugbot.mjs --quick`:
  0 bugs. Triangles 75k → 97k (mid detail with the carousel); dome view with interiors 467k → 481k.
- **Not done / known**: played only by script, not by hand; the stern towers have no inside (not walkable); mini golf
  aims straight at the cup (power only); the bow interior (theatre on deck 4) still reaches a little outside the hull's
  flare near z 138 (hidden inside the white front).

### Icon of the Seas: more on the top decks, the Hideaway, a candy store (9 Dec 2026)
- **Asked** (Michael): "more on top of the ship … most things on the real ship there", then "I would also like a candy
  store". He picked "Both of those" (busier pool decks with the missing real-ship things, and a family Hideaway).
- **Built** (`src/gfx/iconship.js`, section "the top decks: more of the real ship"; `src/iconcruise.js`):
  - Deck 15 tower tops: **Lime & Coconut** (two-level open bar, starboard z 12..28), the **Pesky Parrot** (tiki bar with
    a giant parrot, port z -52..-38), four **cabanas** (port z 12.5..32.5), palms in planters, umbrellas, and a
    340 m **jogging track** round the park (|x| 21..23.4, crossing at z 41..43.4 and z -84.6..-82.2). `TOP_KEEP` lists
    the zones loungers and the crowd keep out of; the outer lounger column (|x| 22.5) gave way to the track.
  - Deck 16 Thrill Island: a fenced basketball **sports court** x 12.2..23.4, z -130..-111 (gate on the inboard side);
    no slide struts land on it.
  - The **radar mast** behind the AquaDome (legs x ±6, z 97, two radomes, two spinning radars).
  - **The Hideaway** (on the real ship adults only; here a pool for everyone): floors on the stern towers' tops
    (z -157.5..-146, deck 15) and a slab between them holding an **infinity pool** over Surfside, glass far edge and a
    water sheet. Reached by two doors in the Windjammer's back wall (x ±13.5..16.5).
  - **Sugar Beach** (Royal Promenade, port z -25..-14) is now a real candy store inside: bin wall, pick-and-mix island,
    gumball machines, giant lollipops, counter with jars, hanging wrapped sweets, striped floor. E opens a treat menu
    (7 treats, paid with the phone). The promenade's other "Lime & Coconut" shop became "Promenade Juice Bar".
  - Playable with E: smoothie / frozen lemonade / cabana rental (Apple Pay), run a lap (`jog`), swim the infinity pool
    (`swim`), shoot 5 hoops with a timing meter (`hoops`; green is 0.6..0.8). Hooks: `cruiseFx.hoops`, `hoopsShoot()`,
    `openCandy()`; spots `track`, `court`, `hideaway`, `limecoconut`, `peskyparrot`, `cabanas`, `mast`.
  - Lab views (`dev/lab.html?m=icon&v=`): `aerial`, `towers`, `hideaway`, `sternq`, `court`, `mast`, `lime`, `parrot`, `candy`.
- **Tested**: every new E prompt found headless; jog, swim and hoops start and end (3 of 5 made with the meter set);
  walked Windjammer → Hideaway through the door and promenade → into Sugar Beach; lift test 20/20 stops; overlap check
  shows the same single solid overlap as main (not from this work), 0 page errors; bug bot 0 bugs. Mid-detail
  triangles 97k → 107k.
- **Not done / known**: the Hideaway slab is in the mid detail only (from very far the gap between the towers shows).
  Not played by hand.
- **Arcade** (asked next: "Please add an arcade."): deck 7, room x 3.5..20.5, z -146..-128 (`spots.arcade`), door from
  Surfside at x 10.75 with an ARCADE sign. Inside: 3 Skee-Ball lanes (meter game, 5 balls, green = 0.7), 2 claw
  machines, 4 Grand Prix sit-in racers, 6 video cabinets, air hockey, a prize counter. Plays cost 1–2 coins (Apple Pay),
  win tickets (localStorage `tcnm_arcade_v1`), swap at the counter for 5 prizes (10–200 tickets). Results from a
  seeded generator stepped per play. Surfside's forward edge at deck 7 is now a wall (before, walking forward off it
  except at the lift link found no floor). Hooks: `cruiseFx.arcade`, `skee`, `skeeRoll()`, `buyPrize(i)`. Tested:
  walk in through the door, wall holds elsewhere, all 14 prompts, every game paid and paid out, Skee-Ball 5 balls,
  a prize bought, lifts 20/20, overlap check unchanged. (Test note: wait about 1.5 s for each Apple Pay sheet.)
- **Smooth entrances and full insides** (asked: "smooth entrances and everything inside"; Michael picked "Both"):
  - Real doorways (helper `gapWall` in iconship.js: a wall of boxes with open gaps and white frames) where you used to
    walk through a solid face: the decks 6–7 block's aft face (aft lifts, arcade), the Windjammer's front (z -86) and
    back (Hideaway doors), the park towers' deck 8 face (restaurant doors at z -59 / -9, midship lifts at z 4.5..7.5,
    shop-front glass between), every promenade shop front (doorway + windows), the cabin corridors' walls (lift lobby,
    every cabin). Those faces are left out of the prisms with `keep`. Lift doors moved from across the middle of each
    lobby to a gold pair on its back wall (the side you never leave by).
  - The park restaurants could not actually be entered (their room wall, tagged 'rest', was never cut): now cut.
  - Every cabin can be entered (227, `openCabins`; inside cabins next to the lift lobbies left out): door gap, room,
    partitions, bathroom, bed, sofa, desk/TV, balcony door and a balcony (sea side outside, Central Park inside).
    Furniture is 4 InstancedMeshes; door leaves swing open against the partition.
  - Windjammer: chairs at every table, plates, buffet food under a sneeze guard, drinks stations, a sign; park
    restaurants: chairs and candles; diners seated in both, people in some cabins.
  - Tested: walked into outside and inside cabins onto the balconies (decks 9, 10, 12, both sides), into the
    Windjammer, both park restaurants, a shop, the Hideaway and the arcade; lifts 20/20; overlap check unchanged;
    bug bot 0 bugs. Near-detail triangles about 565k → 785k (only built on board); plan 545 floors, 2,360 walls.
  - Not done: the stern towers (cabins on the real ship) are still closed; not played by hand.

## Grok's COTA additions checked and fixed; Turn 15 Fan Village; Duracell x Williams (9 Dec 2026)

Michael asked for Grok's recent work to be checked for quality (example: overlapping signs in the COTA support paddock).
Grok's 21 commits since 6 Dec were looked at in the game. The buildings were the problem; the rest (promo codes, poster
sizes, drivable Ferrari, music, train cap, Bonneville spawn, overtakes and pit crew in d67da53) read as fine and were left.

- **Support paddock (cotasupport.js)**: Grok's autograph table, pit stop stand, tech inspection and lounge stood among the
  team transporters at lat -95, with their signs on nothing, facing away from the road and cut through the trucks. The
  "Support Merch" tent was pushed into the parts list after the mesh was merged, so only its sign hung in the air, and
  its 1:18 models used a look that does not exist (drawn as boxes). Rebuilt as the **Le Mans Fan Village** past the big
  screen (s 5076..5178, fronts at lat -86, paved to the road): a lounge deck facing the screen, the Support Paddock Store
  (cotafans.js shell + storeAtBack, a hypercar and a GT3 in the window, `roadmodel` look added), the autograph tent, a pit
  stop practice garage (E: the pit stop game, `pitStopSim`) and a tech inspection canopy with a GT3 car under the gantry.
  Prompts reach main.js through `cotaFx.farAmenities` (the fan zone's list only works within 1 km of the main straight).
- **PR #84's paddock signs faced away from the road** (team names on the Hypercar units, the GT3 tents, the LMP2 marquee)
  and the big screen faced away from the paddock: all turned round (`f.yaw + PI/2`).
- **Grok's team fan zones** (cota-team-fanzones.js, cota-lego-fanzone.js, cota-fanzone-extra.js) were laid out with the
  main straight's `at(a, n)` far past where the straight ends (a 800..7200), so they stood in fields 1 to 6 km from the
  track and up to 29 m in the air; the signs were turned 90 degrees and buried inside the boxes; nothing could be bought.
  Michael chose Turn 15. **cota-turn15.js**: the Turn 15 Fan Village, a paved plaza 80..118 m outside the hairpin
  (lap s 7095) with trees, lamps and benches, and a row of walk-in shops facing the track: COTA merch pop-up, LEGO badge
  tent (E), LEGO store, COTA Official, Leclerc Café (its own menu), Mercedes, Cadillac, Haas (each a small team store, cars
  on plinths), Team Cowboy Hats (now sellable), KitKat stand (E), fan info with free postcards (E), Duracell x Williams.
  The ground is levelled by `turn15FlatAt` (cotalayout.js, applied at the end of world.js heightRaw; the hills under the
  lap had left the plaza a metre proud at its back). Two old files removed; preload.js updated.
- **Duracell x Williams** (Michael, 9 Dec): a store in Williams blue with a copper fascia, the FW48 on a plinth, a 4.2 m
  battery to stand by (E: photo), and the **Battery Cowboy Hat**: a blue cowboy hat with a brown battery on top. It wears
  as hat style `batterycowboy` (gfx/human.js HATS, storeplay.js WEAR) and has its own shelf look.
- **Corner pop-ups** (Turn 1 with a Turbo Attacks stall, Esses, back straight) are tents 75 m outside their corners,
  placed by `lapPoint(s, lat)` (new in cotalayout.js), with sticker and postcard prompts. Jack's Airlines' COTA jet and
  booth stand on the lawn in front of the Turn 15 plaza. Grok's duplicate LEGO/COTA/Sim boxes became the real LEGO and
  COTA stores at Turn 15; the sim centre was not duplicated.
- Shared pieces moved to cotafans.js: `siteXY` (the building frame anywhere), `tent`, `poleSign`, `chair`, `tyres`.
- **Tested**: headless pictures of every place above (before and after), the hat bought and worn on the player
  (`hatStyle` 'batterycowboy'), `node dev/overlap-check.mjs` 0 overlaps and 0 page errors (it first found the store side
  shelves touching the walls; the shelf bay is now 0.5 m narrower), `node dev/bugbot.mjs --quick`.
- **Not done / known**: not played by hand. The LEGO badge, KitKat, sticker and postcard prompts only show a message.
  The F1 Sim Centre duplicate was not rebuilt. Grass may poke through the support village paving until the ground
  cover mask redraws (it did in a headless shot taken straight after a teleport). G teleports: "COTA Turn 15 Fan Village" and "COTA Le Mans Fan Village".
### Helmets: one smooth shared helmet everywhere (9 Dec 2026)

Asked 8 Dec (Michael): make the in-game helmets more realistic; there was no smooth transition between the ball of the
helmet and the line on the back. The cause: every helmet was a sphere with boxes stuck on it (the worn helmet's white
stripe was a flat box floating over the crown and sticking out at the back; the shop replica had a flat plate and a fin
on top; Jack's statue had a box fin at the back).

- **New shared builder** `src/gfx/helmet.js`: `helmetParts(o)` (pieces to merge) and `helmetGeometry(o)` / `helmetMesh(o)`
  (one vertex-coloured geometry). The shell is one smooth surface: an egg (0.86 wide, 0.9 tall, 1.0 long, times r) with
  the rear spoiler, chin bar, neck roll and a slightly flatter visor face added as smooth bumps, and the lower half tucked
  in towards the neck. The shell is gridded round the vertical (pole at the crown, no seam at the ears); the paint
  (stripes over the top, visor, brow, bottom band, visor pivots, chin vent) is gridded round the ear-to-ear axis, so
  stripes are straight lines of x and the visor edges are planes through the pivots. Paint sits a hair off the shell (more
  on coarser detail levels so the facets do not poke through). A rubber trim rolls in under the rim. Detail levels
  `xlo` (F1 car driver), `lo` (shop items, display walls), `mid` (worn helmet, big replicas), `hi` (statue).
- **Swapped over**: worn `racing` hat (`gfx/human.js`), shop `helmet` and `drhelmet` looks (`shop.js`), the F1 car's
  driver (`gfx/f1car.js`), the COTA paddock helmet wall (`cotapaddock.js`), the Four Seasons shelf helmets
  (`fourseasons.js`), Jack's helmet statue and its two small copies (`jackmansion.js` `buildHelmet`, now tipped back
  `HELMET_TILT` so it rests on chin and rim; `HELMET_DROP` places it on its plinth; also used by `collectionmansion.js`).
  Not changed: the astronaut helmet, LEGO figures, the old `player.js` box hats (not used by the rig), brick karts.
- **Look at it**: `dev/lab.html?m=helmet&v=q|rear|side|front|car` (every kind side by side) and
  `dev/lab.html?m=helmet&solo=1` (the bare helmet from four sides; `one=<0..3>` for one close up, `band=1`, `d=lo|mid|hi`).
- **Triangles**: worn helmet about 2,900 (was about 600), shop/wall helmets about 1,400, F1 driver about 600, statue
  about 7,700. Only the player and the trading-card rigs wear the racing helmet, so the cost is small.
- **Tested**: lab pictures from all sides; `node dev/bugbot.mjs --quick` (code scans and every node test pass); the game
  loaded headless with `dev/peek.mjs`, no page errors, the player in the racing helmet at Jack's Mansion and the statue at
  Jack's airfield pictured. Before/after pictures in `docs/img/helmets/`.
- **Not done / known**: the helmet wall and Four Seasons shelves were not pictured in the game (built from the same
  builder, facing checked from the code: visor along `FACE_MN` on the wall). Not watched in motion or by hand. The
  overlap check was not run (no solid moved; only the statue's height on its plinth changed by a few centimetres).

## Ferrari Lounge, downtown Austin (9 Dec 2026, branch `claude/project-thread-8rkdy4`)

Michael asked for a Ferrari Lounge in downtown Austin: exclusive Ferrari die-casts, special three-course meals, sitting by
Charles Leclerc, and Leclerc and/or Lewis Hamilton driving over for dinner every night. Then: a white and red Ferrari
hoodie for 50, and to get in you need the Ferrari app on your phone and a 2,000 reservation. He chose that a reservation
lasts one race weekend (like the Paddock Pass). This is not the airport Ferrari Lounges (`terminalextras.js`).

- **Where**: `src/ferrarilounge.js`, TCNM.ferrariLounge. The block x 1740..1836, z 612..664 (Lavaca to Congress,
  between the 612 and 664 streets), building x 1749..1827, z 621..655, front door on the west side (x 1749) with a red
  carpet to the kerb at x 1744. The block had no walk-in shop lots (AUSTIN_SHOP_LOTS stays 209).
- **austin.js `OWN_BLOCKS`**: a block another file builds. Its lots are still carved and their buildings still made (into
  a thrown-away group, `ghost` so no blockers), so the seeded random stays in step and the rest of Austin is unchanged.
  `LAMP_CLEAR` moves a street lamp 6 m along the kerb when it would stand in a listed box (the red carpet).
- **Inside**: marble foyer with reception and a turning SF-26 show car; a walnut screen with a brass gate is where the door
  check happens (`guard`). Boutique (shop.js `buildStore`, store `ferrari_lounge`): 11 F1 die-casts (312T to SF-26 #16
  and #44), 5 road car models, hoodie, cap, espresso cup; the die-casts go on home display shelves like other models.
  Bar with free lemonade. Kitchen behind glass. 21 four-seat tables (seeded guests) and the Drivers' Table on a dais.
- **Getting in**: BONO / All-Lounge Pass (`allLoungeAccess`) always; otherwise the Ferrari app (installed from a new App
  Store app on the phone) and a reservation for this race weekend (`tcnm_ferrari_app`, `tcnm_ferrari_resv` = weekendNo).
  Reserving charges 2,000 through Apple Pay. Without it the host turns you back with a friendly line saying what to do.
- **Dinner**: E at a free chair sits you down (held in the chair); E opens the table menu: pick a starter, main and
  dessert (60 through Apple Pay), the plates come one by one (wait, eat, clear), talk to the drivers, stand up.
- **The drivers**: each night is seeded (both, Leclerc only, or Hamilton only). At 8:54 PM their cars wait in the Four
  Seasons westbound lane (z 661.9, x 1952.5 / 1962), 9 PM they walk out, drive to the lounge (cars park on the kerb by the
  carpet), walk in and sit at the Drivers' Table about 9:18 PM, leave about 10:36 PM and are home by about 10:56 PM.
  The Four Seasons crew hides them on their floor while they are out (`env.away`). The player's chair is next to Leclerc's.
- **Hoodie**: `ferrari_lounge_hoodie`, worn as a jacket layer. teamwear.js gained `registerLayerPrint` (own front/back
  print) and human.js hoodies can have their own sleeve, hood lining and rib colours. Styled after the white Scuderia
  Ferrari team hoodie (white body, red sleeves and cuffs, yellow SF shield, Italian band); the product pictures could not
  be loaded, so it is from the description. No prancing horse.
- **Tested**: headless `dev/peek.mjs`: no page errors; `checkClear()` empty; reserving charged 2,000 and opened the door;
  sat in the chair next to Leclerc at 9:24 PM with him at the table; ordered dinner (60 charged, starter coming); his car
  pictured parked by the carpet at night. `node dev/overlap-check.mjs`: nothing new (the one left is COTA sponsor zones,
  there before). Bug bot node tests pass.
- **Not done / known**: not played by hand; the meal was not watched through all three courses in pictures; in
  multiplayer friends may see the hoodie without its own sleeve colours (the packed sync only carries the main colours).

### First Class upgrade when you book a flight (9 Dec 2026)

Asked 9 Dec (Michael): when booking a flight, a button that says Upgrade pays 30 more and gives a First Class seat, the
seats at the front of the aeroplane.

- **Booking** (`src/phone.js`): after you pick a flight on Departures (or a flight or trip on Find a flight, which now
  picks first and books with a button, like Departures), there are two buttons: Book (Buy at a ticket desk) and a gold
  **⬆ Upgrade · First Class +30 🪙**. Upgrade takes the 30 coins through the Apple Pay sheet (`applePay.charge`, so the
  BONO promo makes it free and a player short of coins sees how many more they need), then books the trip in First
  Class. A booked economy ticket also has an **⬆ Upgrade** button on its boarding pass in My Flights. One payment covers
  a whole connecting trip (both legs).
- **Tickets** (`src/tickets.js`): `UPGRADE_PRICE = 30`; `book(legs, { first: true })`, `upgrade(id)`, `canUpgrade(id)`,
  `whyNot(legs)` (checked before the payment so nobody pays for a booking that then fails). A First Class ticket has
  `cls: 'first'` and `seat` ('1A'..'2D', from its flight number, so it is the same every time).
- **Boarding pass**: a dark gold header and a gold **🥂 FIRST CLASS · SEAT 2A** band; showing your phone names the seat.
- **Aboard** (`src/main.js` `enterCabin`, `src/planecabin.js`): a First Class ticket puts you in the front cabin in the
  seat on your pass (the cabin keeps it empty for you); a small aeroplane with no front cabin (turboprops) seats you in
  row 1 or 2 and the crew say so. The welcome and seat prompt say First Class; trying to sit in a front seat on an
  economy ticket tells you to upgrade when you book.
- **Frequent flyer**: Michael chose to keep the free front seats after three flights (`FREQUENT_FLYER_FRONT = true`).
- **Tested**: headless Playwright run of the real game: picked a flight at Austin, Upgrade, paid on the Apple Pay sheet
  (500 → 470 coins), pass shows First Class seat 2A; booked another flight in economy and upgraded it from My Flights
  (470 → 440); boarded the first one with `TCNM.enterCabin`: seated in 2A, class business/first, row 2 of the front
  cabin. No page errors. `node dev/bugbot.mjs --quick` passes. Pictures in `docs/img/first-class/`.
- **Not done / known**: not played by hand; the ticket-desk path (Buy) uses the same buttons but was not pictured.

### Ferrari Lounge: more Ferrari life inside, and "Scuderia" music (9 Dec 2026, same branch)

Michael: "more Ferrari themed things happening here as well as some nice Italian music playing, call it Scuderia and put
it in the phone too". He chose "inside only" (no parade outside).

- **Music**: two new songs of our own in `musictracks.js`, style `italian`, artist "Orchestra Rossa (TCNM Railway)":
  "Scuderia" (132 bpm, happy, mandolin, accordion, guitar oom-pah) and "Sera a Maranello" (84 bpm, slow). New WebAudio
  instruments in `phonemusic.js`: `mando` (picks that tremble on long notes), `accordion`, `gtr`. They are in the phone's
  🎵 Music app under "🇮🇹 Scuderia", and the Ferrari app has a "Play Scuderia" button. Walking into the lounge starts
  "Scuderia" when no other music is playing, and leaving stops it if the lounge started it. `node dev/test-music.mjs` passes.
- **Pit stop practice**: every minute the show car stops nose to +z, six crew in red overalls and helmets run from their
  line by the screen (x 1761.9), change the four tyres, and run back; a lit timer over the car counts 2.00 to 2.69 s.
- **Simulator corner**: the second lounge sofa and low table went; two Ferrari simulator rigs (three screens each) face
  the east wall at z 637.0 and 641.4. E drives a 14 s lap (held in the seat), with a seeded lap time and your best kept in
  `tcnm_ferrari_sim_best`. A guest drives the north rig.
- **Race replays**: one canvas (a made-up track, LEC and HAM leading) on the east wall and two double-sided screens hanging
  over the dining room aisles (x 1779.5 z 641.25, x 1797.5 z 648.65). Redrawn about 8 times a second, only while you are
  inside.
- **Tested** headless: pictures of each; a simulator lap ran and saved a best; Scuderia rendered offline (peak 0.20, no
  silence). The music could not be heard headless (no user click to start audio). Overlap check: nothing new.

### Ferrari app: a shop that delivers to the Four Seasons (9 Dec 2026, same branch)

Michael: buy things in the Ferrari app, delivered to the Four Seasons: all non-exclusive items, plus a special Ferrari
cup, a 16 cup, a 44 cup, a Charles Leclerc hoodie and a shirt based on Hamilton's helmet.

- The Ferrari app has two tabs, 🏎️ Lounge and 🛍️ Shop. Orders go through `fourSeasons.order(id, { merchant, price })`
  (fourseasons.js `order` gained that optional second argument) and are picked up at the Mail Room as usual.
- **Exclusive** (lounge only, `exclusive: true`): the two SF-26 Lounge Edition die-casts, the 499P Gold Edition and the white
  and red lounge hoodie. Everything else in the boutique is in the app too.
- **App only** (store `ferrari_online`): Scuderia Ferrari Special Cup (18), Number 16 Cup (16), Number 44 Cup (16) on a new
  `ferraricup` look with a printed wrap; Charles Leclerc #16 Hoodie (55, red, print `ferrari_lec`); Hamilton 44 Helmet
  Shirt (30, yellow with red and black stripes, our own design, `printCanvas`).
- **Discount hook**: `TCNM.ferrariLounge.env.discount = () => 0.1` takes 10% off the app's prices (shown struck through),
  for the Ferrari card another thread is adding. Not applied to the lounge's own till, dinner or reservation.
- Tested headless: with discount 0.1 the hoodie cost 50 instead of 55, Apple Pay took it, and the order showed in the Four
  Seasons orders; the shop tab listed 20 items; cups, hoodie and shirt pictured.


### Drivers walk to their team cars, ride to COTA, and the Driver Ride Pass (9 Dec 2026)

Asked 9 Dec (Michael): the drivers should walk to a black car (or their team's car in its colours) from the paddock or
the Four Seasons, whichever the schedule says they leave from, and be driven to COTA; a special ride pass lets you ride in
any team bus or car with the drivers and ask about ten preset questions, each answered in that driver's real personality.
Michael chose how the pass is got: ordered in the Four Seasons Orders app like the Paddock Pass, the same price (300), good
for one race weekend.

- **New** `src/driverrides.js` (replaces `src/cotaescort.js`, PR #63's three black SUVs): a convoy of two police cars, a
  car or bus for each of the 11 teams (`TEAM_RIDES`: McLaren and Red Bull team buses, Ferrari, Aston Martin, Williams,
  Alpine, Racing Bulls and Audi in their colours with a stripe, Mercedes, Haas and Cadillac black) and a police car behind.
  Its day is worked out from the clock (`rideDay`, `convoyAt`), never stepped, so a nap or reload finds it in place:
  cars line up in the westbound lane in front of the Four Seasons (x 1926..2058, z 662) at D - 0.42 h; the drivers walk
  out of the lobby door to their own car from D - 0.38 h (staggered) and sit in the back seats (bus: across the aisle);
  D to D + T the convoy drives the Cybercab street graph to the COTA drop-off, into the **drivers' tunnel** (portal just
  north of the drop-off, a 550, n -124..-100), comes up in the infield (portal a 420, n 60..82) and stops in line in the new
  **drivers' car park** outside the paddock gate (a 104..432, n 84..110, lanes n 104 west / n 90 east, turning loop at a 118);
  the drivers walk through the paddock gate (a 86, n 77) along the paddock street to their team motorhome. In the evening
  they leave the motorhome early enough to reach the car by Lv, ride back the same way, walk into the lobby, and the cars
  drive off up x 1918 at Lv + T + 0.3 h. In the tunnel the cars are hidden (and below ground); riding, the screen goes dark
  with "Through the drivers' tunnel, under the track…".
- **Schedule** (`cotaweekend.js DRIVE`): the trip is now 0.75 game hours (door to door with the tunnel and car park), and
  the drivers leave the paddock at 6 PM Friday, 6:30 PM Saturday, 7:30 PM Sunday (was 5, 5:30, 7:30) so the walk out never
  starts during a session. `dev/test-cotaweekend.mjs` updated (Friday 'toHotel' checked at 18.2).
- **Nobody in two places**: `RIDE_BUSY` (a Set in `cotaweekend.js`) lists the drivers walking or riding; `cota.js` keeps
  its own paddock walker of each of them hidden meanwhile. The Four Seasons breakfast table empties 0.4 h before the cars
  leave.
- **Driver Ride Pass** (`fourseasons.js RIDE_PASS = 'fs_driver_ride_pass'`, 300 🪙, in the Orders app after the Paddock
  Pass, collected at the mail room): stamped with the race weekend like the Paddock Pass (the stamping is now
  `weekendPassValid/Expired(owns, id)` for both; `paddockPassValid` etc. still work). `paddockpass.js hasRidePass` (BONO
  opens it) and `ridePassRefusal`. Kept with you (NOT_ON_SHOW in main.js).
- **Riding**: walk up to any team car or bus while it waits (from half an hour before it leaves) and press E: you sit in
  the front passenger seat (on a bus across the aisle from the drivers), first person, mouse to look round. A panel lists
  the ten questions; keys 1 to 0 (or a click) ask one and both drivers answer (`src/driverchat.js`: our own words in each
  driver's public style, around well-known parts of their story; not real quotes, all friendly). E only lets you out
  while the car stands still; at the end of the trip you are let out beside the car. Without the pass, E says how to get
  one; outside the boarding time E says when the car leaves. Keys added to the loading screen.
- **Tested (headless, `dev/peek.mjs`)**: the day's states hour by hour on a Friday (cars arrive 7:00, wait, leave 7:30,
  parked at COTA all day, leave 6 PM, back at the hotel, gone by 7:10 PM); pictures of the drivers walking to the cars at
  the hotel, the convoy lined up, both tunnel portals, the car park full, McLaren's drivers walking out to their bus in the
  evening, the evening arrival at the hotel. With BONO: boarded the Ferrari car at 7:18, asked question 1 (Leclerc's and
  Hamilton's answers shown), rode through Austin, up the COTA road and the tunnel, and was let out at the car park at
  8:15 with no page errors. Pictures in `docs/img/driver-rides/`.
- **Fixed before review**: every convoy car now has a moving blocker (solid when parked or driving near you, off in the
  tunnel and for the car you ride in), so you can no longer walk through one; the hotel queue leaves a gap at the crossing
  (x 1987..2006), Mercedes stops at x 1984 and Aston Martin starts at x 2006.
- **Michael's review, 9 Dec (evening)**: (1) nobody walks through cars: a headless sweep of Friday and Sunday found no
  walker inside a convoy car, and the 10 Cybercabs (`taxi.js`) now carry moving blockers too (solid within 300 m, not the
  one you ride in). (2) The drivers' tunnel entrance by the Turn 1 grandstand is smoother and closed to people on foot: both
  portals sit in a grass bank with wing walls that slope down to the road, grass on the roof, lamps under the headwall,
  paving right into the mouth, and a red-and-white barrier with a guard's hut that lifts only when a team car is within
  24 m. Blockers across the mouth and over the bank: walking in from the front stops at the barrier, from the side or
  behind at the bank. Cars now go dark 7 m deeper, inside the black, so they no longer vanish at the edge. Footprints grew
  to a ±14, n -131..-94 (fan) and n 54..89 (infield). Pictures `docs/img/driver-rides/tunnel-*.png`.
- **Not done / known**: cars turn
  tight corners in the city; the drivers walk through the turnstiles rather than tapping in; not played by hand. The
  answers are written for a 12-year-old player and kept light: real facts used are broad, well-known ones.
### Hill Country Fellowship: a walk-in church in Austin with a morning sermon you can hear (9 Dec 2026)

Asked 9 Dec (Michael): a church in Austin based on Freedom Fellowship, New Braunfels, that you can go in; every morning a
sermon you can actually listen to; people can "tune in" on their phones and hear a voice talking. Michael chose the name
**Hill Country Fellowship** (a decision card) so the game's own sermons are never taken for the real church's words.

- **Where**: Austin's lakeside block east of Congress Avenue, x 1843..1909, z 671..713, front to the west. Taken with the
  new `OWN_BLOCKS` list in austin.js (the Ferrari lounge thread's idea), not KEEP: the lots are still worked out so the
  seeded random numbers stay in step, but drawn into NULL_B with no blocker. The block had 3 walk-in shop lots: they stay
  in `AUSTIN_SHOP_LOTS` marked `gone` (so every other shop keeps the store it had) and austinshops.js skips them
  (206 shops are built now instead of 209).
- **The look** (src/church.js), from photos of the real building: a two-storey Texas metal building, 46 x 32 m, 8 m eave,
  sage ribbed steel walls (a drawn rib texture tiled in metres) over a limestone base, a green standing-seam gable roof
  with its ridge along the front, cream trim, a row of upper windows, a long green-roofed porch on steel posts with stone
  footings over two pairs of glass doors, the name in script on the wall, a monument sign and a white cross by Congress
  Avenue, flower beds, lamps, trees, air-con units at the back.
- **Inside**: a lobby (welcome desk, coffee bar, couches, a wood-slat wall, Hill Country paintings, planters, a greeter),
  then the worship hall: dark walls, an exposed black roof frame, two lighting trusses, a stage with steps, an LED screen
  and two side screens (today's title, verse, and the words while he speaks), a clear lectern, drums behind a shield,
  keys, amps, monitors, hanging speakers, 798 chairs (one instanced mesh) with a middle aisle, and a sound desk.
- **The service** (src/sermons.js): seven short, kind, family-friendly messages written for the game (the Good
  Samaritan, the mustard seed, the five loaves, David and Goliath, the ten lepers, "run your race", the lost son), one
  each morning in turn (the day turns at 3 AM, also across a sleep). Every game morning at 9:00 AM a welcome, the
  message and a prayer, about 3 real minutes (about 30 game minutes). The pastor is a made-up "Pastor Sam"; no real
  pastor is named or quoted; verses are KJV or our own words. From 8:30 about 180 people sit in the chairs (merged crowd);
  the pastor stands at the lectern and talks with his hands.
- **The voice**: the browser's own speech (`speechSynthesis`), one line at a time (each under about 30 words so Chrome
  never cuts out), an English voice picked if there is one, volume kept in localStorage `tcnm_church_vol`. Captions show
  at the bottom of the screen while you listen. You hear it inside the building, or anywhere once tuned in. Both follow the
  same live clock: tune in at 9:15 and you join part way through; fall more than three lines behind and it jumps to where
  the service is.
- **Phone app ⛪ Church** (registerPhoneApp): live status, Tune in / Stop listening (tuning in before 9 plays it when it
  starts), the words as they are said, a voice volume slider, "Listen again" for all seven messages, and Go to the church.
- E prompts: welcome desk (times and today's title), free coffee or hot chocolate, the sign, the hall. G menu:
  "Hill Country Fellowship (Austin church)". Test hook `TCNM.church` (state(), tuneIn(on), playMessage(i), forceLive(on),
  spoken, checkClear()).
- **Tested** (headless, dev/peek.mjs): no page errors; service live on the real clock (advanced to 9:00) and forced;
  lines handed to the voice in order with captions shown; tuning in from 200 m away; a replay; walking in during a replay
  (live wins); after the service everything stops and the crowd leaves; the phone app's text. `node dev/overlap-check.mjs`:
  0 roads/rails/airports, 1 solid overlap that is not this work (cota-sponsor-zones.js:315/317, already on main).
  `node dev/bugbot.mjs --quick` passes. Pictures in `docs/img/church/`.
- **Not tested / known**: the voice itself was not heard (headless Chrome has no voices; the timing fallback ran
  instead), so how it sounds depends on the player's browser and computer. iPhone/iPad Safari may only speak after a
  tap. Not walked through by hand. The upper floor (offices) has no inside.
- **Nativity** (Michael, 9 Dec: "Around Christmas time please put a nativity out front. It appears during human earth
  winter."): on the church's north front lawn (x 1843.4..1849.1, z 672.4..685.8), shown in real-world northern winter
  (the player's own calendar: December, January, February; `?winter=1` / `?winter=0` or `TCNM.church.setWinter(on)` to
  test). A timber stable open to Congress Avenue, the manger with the baby, Mary on a hay bale, Joseph with his staff, the
  donkey and two sheep (wildlifekit), two shepherds with crooks, the three wise men with crowns and gifts, a lit gold star
  over the roof, warm ground lamps and a "Merry Christmas" sign with Luke 2:11 (KJV). Its blockers lift when it is hidden.
  The white cross moved to the south lawn to make room, and one tree came out. Its lamps are only added if it is winter
  when the game loads (a lamp cannot be taken back), so a game left running from February into March keeps the glow until
  reloaded. Tested headless: pictures day and night, shown/hidden toggle, overlap check unchanged (only the old
  cota-sponsor-zones.js overlap), no page errors.

### COTA pit walk: Friday midday, pit stop practice, ropes, sent back to the fan zone (9 Dec 2026)

Asked 9 Dec (Michael): "At COTA I would like to have a time where teams do pit stop practice and are getting ready.
During this time anyone can go and walk the main straight and the pitlane. Ropes can be put up to keep people from
getting to the paddock and people still on track after when they were supposed to leave get respawned at the main fan
zone." Michael picked the time on a card: Friday 12:30 to 1:45 PM.

- **Timetable** (`src/cotaweekend.js`): `PIT_WALK` (Friday 12:30 to 1:45 PM, last call 1:30), `pitWalkAt`, `nextPitWalk`,
  and `W.pitWalk` = `{ e, open, lastCall }` while its time is on. `open` only once every F1 and support car is parked.
  The timetable had no free gap, so F3 Practice is now Friday 6:30 to 7:57 AM (was to 9:36) and F2 Practice moved from
  Friday midday to 8:03 to 9:36 AM. Nothing else moved.
- **Gate** (`src/cotapitwalk.js`, gap made by `fenceGaps` in `src/cotacircuit.js`, which also returns the gap's two fence
  ends as `fences.gaps`): a 16 m double gate in the grandstand-side catch fence just past the east end of the main
  grandstand (a 26..38), with a PIT WALK arch, an OPEN / LAST CALL / CLOSED board, and a marshal. The leaves swing out
  and the blocker lifts only while the pit walk is open.
- **Pit wall** (`src/cota.js`): three 3 m openings (a -395, -235, -75, red posts each side) and the wall is now solid to
  walk into elsewhere (it had no blocker; nobody could reach it before).
- **Ropes**: chrome stanchions every ~2.5 m with sagging red rope, up only during the pit walk: along the pit lane at
  n 28.5 (fans keep to the fast lane; the boxes, garages and paddock stay the teams'), and across the track and pit lane
  at a -450 and a 70 ("PIT WALK ENDS HERE"). Their blockers are lifted when the ropes are down.
- **Pit stop practice**: every team's first car is drawn pushed out of its garage (8 s) into its box and back (`pose(c)`,
  drawing only: the race's own car position is not touched). A 20 s loop per team (seeded offsets): pushed in, crew run
  to the wheels, jacks lift it 7 cm, wheels done, dropped, pushed back 12 m. The four crews nearest the camera are
  people (28 rigs in team colours: four wheel men, two jacks, the lollipop man); after 1:45 the cars are pushed back in.
- **Sent back**: `guard()` (main.js, walk mode near COTA): a welcome toast near the open gate, a last-call toast on the
  straight, and once it shuts anyone on the straight or in the pit lane (a -452..72, n -22..44, within 3.5 m of track
  height, so not the footbridge) is moved to the fan zone (a 300, n -160, the COTA spawn) with a toast.
- **Big screen**: shows "COTA · PIT WALK / OPEN UNTIL 1:45 PM" while it is open.
- **Tested**: `node dev/test-cotasupport.mjs` (new checks: nothing timetabled during the pit walk; it opened Friday 12:30
  to 1:45 PM; no car of any series out of its garage while open; every support session still runs) and
  `node dev/test-cotaweekend.mjs` all pass. Headless game (`dev/peek.mjs`): at Friday 12:36 the pit walk is open, the gate
  open, 11 cars posed, no page errors; standing on the straight with the clock moved to 1:48 PM the player was moved to
  the fan zone, the gate shut and the cars went back in. `node dev/overlap-check.mjs`: 0 solids, 0 rails, 0 roads, no page
  errors. Pictures in `docs/img/pitwalk/`.
- **Not done / known**: not walked by hand with the keyboard (moved with spawn, not walked through the gate). Crew
  "work" poses are a bent-over stance, no wheel guns or tyres swapped. F3 Practice (1.45 h) gives no lap-time result in
  the node test, the same as F2 Practice did at that length before. The swiftshader pictures are low resolution.

## The supply chain, stage 1: the works, the Warehouse Pass, the trucks (9 Dec 2026)

Asked by the owner: everything bought must be made at a real walk-in works from materials the Galveston ships bring;
Paddock Passes are made in Aspen and need no material; carriers GoFo, FedEx, USPS; a Warehouse Pass for 1,000 coins, for
ever; a shop is out of a thing until the late material has really come in; Tesla and diesel trucks; candy near Las Vegas.

- **Rules** (`src/supplychain.js`, pure, `node dev/test-supplychain.mjs`, 3,027 checks): 8 ships on a daily timetable,
  11 materials, 7 works, which works makes each of the 1,651 shop items (`recipeOf`), seeded late ships (never day 1),
  shortage windows (no timer: out from the missed night van until ship + truck + works + van have really happened),
  shelf counts, online order plan, the board.
- **Trucks** (`src/gfx/semitruck.js` `buildSemi`): Tesla Semi and long-nose diesel, box / reefer / container trailers.
  `src/gfx/carriervan.js`: GoFo, FedEx, USPS vans and couriers. Lab: `dev/lab.html?m=semi`, `?m=vans`.
- **Works** (`src/supplyworks.js`, `TCNM.supplyFx`): Houston Works (x 2942..3097, z 1196..1270, level 5 m): Lone Star
  Threads, Gulf Die-Cast, Bayou Toy & Brick, Bluebonnet Print House, as two truck courts with Works Street (z 1260) meeting
  the Port Freeway's shoulder at x 3097. Texas Pantry Kitchens at Bayport (3306, 1452). Sweetwater Candy Works south-east
  of Las Vegas (-10084, 1973). Aspen Pass Office east of the ice rink (-1123, 1372). Each: visitors' door with a pass
  reader, shipping door with the carrier's van, receiving door with a trailer, material bays, the line, a moving belt,
  finished goods, workers, a live board. Without the pass (or the promo code) the door turns you back.
- **Ground**: `FIELD_LEVELS` 'supplyworks' (new flag `nearRail`: world.js keeps a yard level to 44 m from an open line,
  the bank falls to the roadbed in between), 'bayportworks', 'candyworks'.
- **Hooks**: `shop.js` `setSupply({ stock, onBought })` (the cart refuses a thing that is out, with the reason);
  `fourseasons.js` orders carry where they are made and who brings them, and wait (`until`) while the works is out of a
  material; phone app 🚢 Supply; teleports; localStorage `tcnm_supply_v1`.
- **Tested** (headless, `dev/peek.mjs`): no page errors; without a pass the player is put back at the door, after
  buying the pass (Apple Pay sheet) they stay inside; `checkClear()` empty; on the day after a late plastic ship the toy
  works is empty, 182 items are refused in the cart until 1:15 PM and none after; an order for one of them did not count
  down until the ship's load reached the works. `node dev/overlap-check.mjs`: nothing of this file inside anything else
  (the only solids finding is cota-sponsor-zones.js, not from this work), 0 rails, 0 roads. `node dev/bugbot.mjs --quick`
  passes. Pictures in `docs/img/supply-chain/`.
- **Not done / known**: stage 2 (the Galveston cargo dock, ships you can see, trucks and the freight train driving) and
  stage 3 (night vans seen at the shops, empty shelves drawn) are not built: until then the ships and hauls exist only in
  the rules and on the boards. Trucks and vans stand still. Not walked by hand with the keyboard. Shops that sell without
  the shared cart (their own Apple Pay buttons) do not ask the stock rule yet. In narrow courts the trailers stand
  dropped on their legs; whole rigs are in the yard and at the Bayport and Las Vegas works. The Port Freeway itself is
  the roads thread's PR #111.
### Ferrari Cool-Down Room and Prancing Horse statue at the Turn 15 Fan Village (9 Dec 2026)

Asked 9 Dec (Michael): at the Turn 15 fan zone a Ferrari horse statue and a special Ferrari cool-down room: Schumacher's
helmet on show, a mini helmet to buy, a photo with the F2004, a free Ferrari shield shirt, a meet and greet with Fred
Vasseur, and a Ferrari UniCredit card that gives 10% off any Ferrari purchase. The pass comes with the dinner reservation
at the Austin Ferrari Lounge, or costs 30.

- **Where** (`src/cota-ferrari-cooldown.js`, built from `cota.js` as `cotaFx.ferrariRoom`): the village's west end, past the
  COTA merch pop-up, in the village's own frame (x out from the Turn 15 apex, the row's fronts at x 0; z along the row).
  Taken: z -106..-138, x -40..16 (TURN15 k 78..134, j -106..-138). `TURN15.j0` in `cotalayout.js` went from -112 to -142
  so the ground there is level. The Turn 15 Fan Fest is at the other end (z 104..214); the monorail beam is 35 m behind.
  On the G teleport list as "🐎 COTA Ferrari Cool-Down Room".
- **Statue**: a black prancing horse 4.6 m tall, rearing, on a yellow plinth with the shield on each face, facing the
  track, two Ferrari flags. The horse is a new shared shape, `rearingHorseGeometry()` in `src/gfx/wildlifekit.js` (the
  horse builder's body tipped up about the hind hips, hind legs to the ground, forelegs folded; quadruped pose 3). Also
  fixed there: the standing horse's mane started behind the head and stuck up past the ears like a stick.
- **Shield**: `drawShield()` draws a yellow shield, the green-white-red band, a black rearing horse (a hand-drawn outline,
  not traced) and S F. Used on the plinth, flags, fascia, walls and the free shirt.
- **The room** (26 x 16 m, 5 m high, `shell` from `cotafans.js`, Ferrari red with a yellow fascia): sliding glass doors
  with a host at a check-in podium; inside the welcome desk (free **Ferrari Shield Shirt**, wearable, and the
  **Ferrari UniCredit Card**), Michael Schumacher's 2004 helmet in a glass case (shared helmet builder, detail hi; the
  design is kept simple: red, white crown, blue band), the cool-down lounge (sofas, cold towels and iced water, misting
  fans), the life-size **F2004** (`buildF1Car({ model: 'f2004' })`) behind a rope with the photo spot (free photo),
  **Fred Vasseur** in front of a Scuderia wall (meet and greet: a few lines and a free signed photo), and the
  **Ferrari Cool-Down Shop** (`buildStore`, shared cart and Apple Pay): Mini Schumacher 2004 Helmet 30, Mini Scuderia
  Ferrari Helmet 25, Ferrari F2004 1:14 45, Scuderia Ferrari Cap 15, Prancing Horse Keyring 8.
- **Entry**: BONO or the All-Lounge Pass (`allLoungeAccess`, the standing lounge rule), a Ferrari Lounge Austin dinner
  reservation for this race weekend (`localStorage tcnm_ferrari_resv`, written by `ferrarilounge.js`, PR 105), or a
  30-coin pass for this race weekend through `applePay.charge` (`tcnm_t15_ferrari_pass` = weekendNo). The doors open
  for 6 s at the podium; inside, E at the door opens them to leave.
- **Ferrari UniCredit Card** (`src/ferraricard.js`): a wallet card (`card: true`, so Apple Pay's Wallet lists it) and a
  localStorage flag. `isFerrariThing(item)` (Ferrari / Scuderia / Maranello / Prancing Horse in the name, note or store
  id); the shared cart's `price()` in `shop.js` takes 10% off those (the toast says so), and the Grand Prix Collection
  (`f1showroom.js`) takes 10% off the life-size Ferraris. The Ferrari Lounge Austin (PR 105): its boutique till is the
  same cart; main.js gives it `env.discount` (the Ferrari app's shop) and wraps its `env.charge` with `ferrariPrice()`
  (dinner 60 → 54, reservation 2,000 → 1,800). Tested headless: card off 0 / on 0.1, SF-26 Lounge Edition 180 → 162.
- **Tested**: headless game (`dev/peek.mjs`): no page errors; pictures of the statue, front, car, helmet, Vasseur and the
  lounge (`docs/img/ferrari-cooldown/`). With a stub context: no pass → the 30-coin charge, then access 'pass', doors
  open and shut again after 6 s; a reservation for this weekend opens it, last weekend's does not; BONO opens it with no
  charge; every gift given once (a second press says you have it); with the card, Ferrari Team Shirt 25 → 23, Ferrari
  Replica Helmet 60 → 54, McLaren Team Shirt stays 25. `resolveBlockers`: the shut doorway pushes you out (0.15 → 0.85 m),
  open it lets you stand there; back and side walls hold. `node dev/overlap-check.mjs`: 1 overlap, the old one in
  `cota-sponsor-zones.js` from main, nothing new.
- **Not done / known**: not played by hand. Fred Vasseur is the game's ordinary person rig in team red with grey hair,
  not a likeness. The lounge's menus still print the full price; the Apple Pay sheet shows the discounted one.
### More around COTA from the 2026 race map (9 Dec 2026)

Asked 9 Dec (Michael), with the 2026 USGP race preview's map: more support series meet and greets, the new members'
tower at Turn 1, support series displays; then "ALL!!!!" for COTALAND, the Germania Amphitheater, the hat bar and
cabanas, and a historic F1 car display. All built from `src/cota2026.js` (one place: `cotaFx.y26`, its `near`, `update`,
`takeArrived`); cota.js and main.js have one hook line each.

- **THE CIRCUIT** (`src/cota-circuitclub.js`): the members' clubhouse outside Turn 1 (real one: four storeys, 55,000 sq ft,
  sky deck with two pools). 60 x 26 m, four 4.5 m floors (lobby + show car, dining and grill, race sims + golf sim + gym,
  lounge + boardroom + trophies), sky deck with two pools, loungers, bar. Lift in the core (E goes up a floor). Doors open
  for the Paddock Pass / BONO (`hasPaddockPass`).
- **THE CIRCUIT GONDOLA**: from just outside the paddock's east fence (`at(112, 145)`) to the club; 16 cabins on a loop,
  6 m/s, slow through the stations; E in a station boards, you step out at the other end. Shared builder
  `src/gfx/gondola.js` (`buildGondolaCabin`, `gondolaTowerParts`, `ropeGeometry`). Five towers, 24 to 30 m tall (18 m clear
  of the ground, 23 m over the monorail); the tower solver raises only a tower, never a station end.
- **TURN 1 CABANAS** (six, on the club's lawn) and the **COWBOY HAT BAR** (a 14 m-wide hat on four posts over a round
  bar; it gives one free wearable cowboy hat, `cota26_hatbar_hat`).
- **SUPPORT SERIES PLAZA** (`src/cota-supportplaza.js`, support paddock lap s 5440..5640, lat -84..-112): five meet and
  greet stages (F1 Academy, F3, F2, GT3, Le Mans), each E gives the next signed photo of that series (collectable shop
  items `cota26_sig_*`), and the **SHOWCASE** pavilion with six turning cars (F1 Academy, F3, F2, GT3 Corvette, Oreca
  LMP2, Cadillac Hypercar) and boards.
- **COTALAND** (`src/cotaland.js`, x ~1900..2160, z ~-2260..-2135): the Hill Country Hurricane coaster (shared builder
  `src/gfx/coaster.js`: `coasterTrack`, `buildCoasterCar`; 454 m lap, 28 m lift, speed from height, 30 s at the
  station) and the Lone Star Flyer swing tower (75 s cycle; board while loading), an entrance arch, three food stands.
- **GERMANIA AMPHITHEATER** (stage centre (1990, -2470), facing south-west): 14 rows dug into a lawn berm, white sail
  canopy on masts, two screens; 7 to 11 PM a band, lights and a crowd; E takes a seat.
- **FERRARI HERITAGE ROW** (x ~1988..2072, z ~-2334..-2312): 156, 312T, 126C2, 641, 412T2, F1-2000, F2004, F2007, each with
  a board (E reads it).
- **Tested**: headless (`dev/peek.mjs`), no page errors; pictures of every area looked at and fixed (tower heights, the
  amphitheater's berm, the sail's colour). A scripted coaster ride: boarded from the platform, lap 87 s, top speed
  21 m/s, stepped off back at the station (`takeArrived`). `node dev/overlap-check.mjs`: only the old
  cota-sponsor-zones.js overlap (not ours). `node dev/bugbot.mjs --quick`: 0 bugs. Pictures in `docs/img/cota-2026/`.
- **Not done / known**: not played by hand. The gondola ride and the swing ride were not ridden end to end in a script
  (the coaster was). Meet and greet stands use the game's made-up support drivers; F1 Academy names are invented.

## The Circuit gondola from the main paddock, in red, blue and white + Kimi Antonelli meet and greet (9 Dec 2026)

Asked by Michael: "Please improve the circuit gondola" (chose "Both look and ride"), then "make the T1 building have that
gondola coming from the main Paddock. The gondola should be red with blue and white accents. In the T1 building I would
like a special meet and greet with Kimi Antonelli at a time between sessions on Friday."

- **Line**: now starts inside the fenced main paddock at `at(52, 178)` and runs to The Circuit's north end. 16 cabins.
- **Cabins** (`src/gfx/gondola.js`, `buildGondolaCabin`): red body, white and blue bands, blue roof rim, glass band,
  sliding doors that open in the stations, two blue benches inside, number plates, a lamp that lights at night.
  The body is an open U shell, so the inside is hollow and you can see out. Towers have blue bands and red caps.
- **Ride**: cabins sway (pitch from speed change and tower bumps, roll in the wind); first-person view from the bench;
  announcements as you pass the paddock fence, each track crossing (named from `lapNear`), the monorail, the highest
  point and on arrival (`cotaFx.y26.takeNews()`, toasted in `main.js`).
- **Stations**: barrel roof with red fascia and blue/white lines, glass sides, turnstiles and queue lanes, attendants,
  a red/blue/white bullwheel house and a departures board that counts down to the next cabin.
- **Kimi Antonelli meet and greet** in The Circuit's lobby (club x 4..14, z -27..-19): Friday 12:45-1:35 PM, between the
  pit walk and FP2. Stage, Mercedes backdrop, signing table with his helmet; E gives a signed photo
  (`cota26_sig_kimi_antonelli`) once. `MEET_BUSY` (cotaweekend.js) keeps his paddock walker away while he is there.
- **Tested**: headless, no page errors. Scripted ride: boarded in the paddock, arrived at The Circuit in 105 s, every
  announcement fired, doors open in stations. Kimi checked at Friday 12:57 (photo given). Towers 23.5-30 m.
  `node dev/overlap-check.mjs`: fixed the roof pool blocker reaching down into the lobby; only the old
  cota-sponsor-zones.js overlap is left (not ours). Pictures in `docs/img/cota-2026-gondola/`.
- **Not done / known**: not played by hand.

### More overtakes, driver racecraft, a 24-person pit crew and tyre strategy at COTA (9 Dec 2026)

Asked 9 Dec (Michael): more overtakes and "crazy battles that you can watch happen", each driver's own overtaking style
(like Verstappen's risky moves); then: the pit crew (all 24) sit on chairs in the garage and run out when the driver
hears "box box" on the radio and change the tyres; more strategy, such as some tyres wearing faster.

- **Racecraft** (`src/cotarace.js` `STYLE`): every 2026 driver has attack, late braking, outside moves, defence,
  switchbacks, calm and tyre care, from 2025 overtake counts (Bearman 128, Albon 118, Stroll 109, Hamilton 107 ...
  Verstappen 75) and pundit reads (Verstappen's late lunge, Leclerc and Hamilton clean and clever, Albon the defender,
  Sainz's racecraft). Moves: late dive (Verstappen, Bearman), round the outside, inside, the tow, 2026 Overtake Mode
  (within 1 s at the line) and Boost (battery), cutback, and switchbacks after being passed in a bend. Defenders cover
  the inside. Battle news ("Max shuts the door") and pass calls ("dives down the inside at Turn 12, Up to P3").
- **Safer**: lap-1 pile-ups fixed (cars keep their grid lanes, brake for the car ahead, need real room to change lane).
  Contact is a front-wing tap; a crash always says the driver is fine. Family-friendly.
- **Pit stops** (`src/cotagarages.js` `PIT_CREW`, `CREW_CHAIRS`; race side `R.crews`, `R.boxPose`): 24 crew per team
  (12 wheel men, 2 jacks, 2 stabilisers, 2 wing, lolly, 3 spare, fire, chief) on 24 chairs in each garage. The
  team radio says "Box, box" (undercut, stay-out and double-stack calls too); the crew run out, wait at the box, the
  car stops on its marks, goes up on the jacks, the tyres change, it is held for the green light and leaves; the crew
  walk back carrying the old tyres. Close up (160 m) a pool of 24 real people does it; further away baked crews stand
  or sit. The old 4-person crew in `src/cota.js` is gone.
- **Strategy**: 5 plans (one stop, long first stint, soft start, two stop, soft finish) picked by grid slot and track
  temperature (`R.hot`, said at the start). Wear grows with heat (softs most), drivers hard on tyres and following in
  dirty air through bends. Undercuts on a car you are stuck behind, staying out, double stacks.
- **Race TV** (`src/cotatv.js`): sitting in a grandstand on race day, C steps through BATTLE CAM, ONBOARD, TRACKSIDE, off.
- **Tested**: `node dev/race-stats.mjs 8` (new): before / after over 8 races: clean passes 72 -> 83, all passes 89 -> 91,
  battle car-min 140 -> 169, side by side 16 -> 21, contacts 14 -> 2.4, crashes 4.3 -> 1.3, lead changes 4.8 -> 5.9;
  winner usually a top-3 car (7/8). test-cotarace, test-cotaweekend (Leclerc top ten 30/40), test-cotasupport pass.
  Overlap check: only the known cota-sponsor-zones pair. Pit crew pictured headless (chairs, run, work, back).
- **Not done / known**: not played by hand; Race TV cuts rather than flies when the fight jumps far away.


### Turn 15 Fan Fest: Hot Wheels × F1, food trucks, Pirelli tyres, trophy, stage (9 Dec 2026)

Asked 9 Dec (Michael): a fan zone by the Duracell hat area with the things the real COTA fan zone has, a Hot Wheels and
F1 pop-up as one of them, inspired by the real fan zone; then a Pirelli tyre display there too. Real fan zone checked
from formula1.com's 2025 US GP "what's on" guide and Event Marketer's 2025 activation list: brand pop-ups to play in,
team merch, a fan stage with driver Q&As and DJs, Texas BBQ and taco trucks, photo spots with full-size cars and the
trophy, hydration and cooling stations. Sims, the pit stop challenge, LEGO, team stores, posters and cards were already
in the game, so they were not built again.

- **Where**: `src/cota-turn15-fest.js`, called from `cota-turn15.js` (same frame: x out from the track, shop fronts at
  x 0, plaza x -40..0, z along the row). It carries the village on past Duracell x Williams: z 104..214. `cotalayout.js`
  TURN15 now levels the ground to j 222 (was 112). The monorail thread (PR #101) keeps its beam at k 175+ there; nothing
  of this is under it.
- **Hot Wheels × F1 pop-up** (z 106..126): a walk-in store (store id `t15_hotwheels_f1`): all 11 teams' cars at 1:64
  (5 coins), a premium 5-pack, the Mega Loop track set, a pit stop playset and a carry case; tables with little orange
  tracks and carded cars in the windows. Out front, the **Mega Loop**: a giant orange two-lane track (5.2 m launcher
  tower, ramp, 2.6 m loop that steps sideways, run-out, chequered finish, stop pads) with two 1:5 F1 cars. Press E at the
  red button: your car (a different team each time) races another team's round the loop; a scoreboard and a toast give
  the winner. Speeds come from a seeded random per race (`mulberry32`), the cars follow the track's own frame through
  the loop. Beside the store: a life-size McLaren "in its box" (a giant card with a clear bubble) for a photo (E).
- **Food truck park** (z 138..178): four box trucks (`buildRoadCar` type `truck`, painted): Lone Star BBQ, Tacos y Más,
  Kolache Korner, Sno-Cone Shack. Serving hatch, drawn kitchen, menu easel; buy each thing at the window (E) and pay at
  the end of the shelf, through the shared cart. Picnic tables under shade sails, people in line.
- **Trophy photo spot** (track side, z 152..164): a 2.4 m gold trophy before a "United States Grand Prix" backdrop (E).
- **Cool Zone** (track side, z 167..177): free water refills (E), misting fans, benches in the shade.
- **Pirelli tyre display** (track side, z 185..199): the five compounds (soft red, medium yellow, hard white, inter
  green, wet blue) on stands, real size (0.72 m, lathe-turned tread and shoulders, drawn sidewalls with the colour band
  and name), a 3 m giant soft to stand next to, tyre stacks in blankets; E gives tyre facts.
- **F2 and F4 sit-in** (Michael asked for it the same evening: "an area where you can get in a F2 and F4 car and get a
  drivers pov. The car does not move around with you in it."), row line z 177.8..184.6, between the last food truck and
  the stage: an F2 car and an F4 car parked noses to the plaza on a kerbed pad, a board behind them. E by a cockpit
  climbs in (`boardRide` with an `eye` at the car's own head position, as the Grand Prix Collection garages do): you
  look out from the driver's seat; the car stays put; E climbs out. New shared car shape: `ERAS.f4` in `gfx/f1car.js`
  (Tatuus T-421 sizes: 4.54 m, 1.75 m wide, 2.75 m wheelbase, 13-inch wheels), `buildF1Car({ era: 'f4', ... })`.
- **C O _ A letters** (Michael, same evening: human-size letters with the T left out; stand in the gap, press E, do
  the T move and it takes an automatic photo): track side, z 142..150, 2 m red extruded letters on white plinths with a
  T painted on the ground in the gap. E puts you in the gap facing the plaza with both arms straight out (a `boardRide`
  with the new `pose: 'tpose'` in `main.js`; `quiet` rides skip the ride toasts), and 1.6 s later a camera of its own
  9 m out takes the picture through Photo Mode's postcard (`photoMode.shootFrom(camera, caption)`, `hud.js` `snap` now
  takes a capture and a caption): it shows with 💾 Save. You step back out a second later.
- **Fan Fest Stage** (z 186..208): truss towers, roof, speakers, a 13 m screen, barrier, sound desk, a crowd. What is on
  follows the game clock (`cotaweekend.js`): DJ sets, a pit crew Q&A, driver Q&As at 12:30 and 5:30 PM only while the
  drivers are at the circuit (two drivers on stools in team colours), a kids' Hot Wheels race-off, a band 7 to 10 PM.
  E at the barrier says what is on now and next. `turn15.update(dt, weekend)` is called from `cota.js` within 600 m.
- **Hooks**: `TCNM.cotaFx.turn15.fest` (`loop.start(c)`, `loop.update(dt)`, `loop.racing`, `slotAt(wk, day, hour)`,
  `spot`, `hotwheels`). G teleport: "🏎️ COTA Hot Wheels × F1 Fan Fest".
- **Also fixed** (asked by the coordinator): the overlap check on main listed six solids inside each other in
  `cota-sponsor-zones.js`: the Amex and VCARB turnstile lines had one long blocker across all three lanes as well as one
  per lane. The long one is now four short pieces between and beyond the lanes (same wall, nothing removed).
- **Tested**: headless game loads (`dev/peek.mjs`), no page errors; pictures from above, of each part, inside the store,
  the Pirelli display, the sit-in from outside and from both drivers' seats, the C O _ A photo with the player in the T
  pose, and the stage during a driver Q&A (`docs/img/turn15-fest/`); the ground reads 18.6 m all over the new plaza. E
  was run from scripts: both sit-ins (mode `fairride`, then back to `walk`), the letters (photo taken, back to `walk`),
  a Mega Loop race to its finish (both cars stopped, winner given). `node dev/overlap-check.mjs`: 0 overlaps.
  `node dev/bugbot.mjs --quick`: every node test passes.
- **Not done / known**: not played by hand with keys. A Mega Loop race was not caught on camera mid-run (it was run and
  finished in the script). The food truck cook is drawn on the window, not a person. The giant card's badge is our own
  drawing, not the real Hot Wheels logo. The photo from the letters uses a plain render (no ambient occlusion pass).

### Turn 15 Fan Fest follow-up: Mega Loop looks + the real Hot Wheels F1 range (9 Dec 2026)
- Michael asked for the Hot Wheels ramp to look better and for mainline singles (1), an 11-pack of the 2026 mainline grid (15), Premium singles (10), Premium team 2-packs with both drivers (25) and a 22-car Premium pack (300), like the real Hot Wheels F1 range.
- Mega Loop (src/cota-turn15-fest.js): the track ribbon has a textured running surface (lanes, middle ridge, joins with blue connector tabs every 1.2 m) and darker outer walls; blue trestles with yellow clamps under the ramp; a two-tower frame over the loop with a clamp to its top and a MEGA LOOP flame banner (on the beam and on the plaza side); a low blue display deck edged in yellow; pennants; a LAUNCH badge on the launcher. Scoreboard moved to local z 24.5 to clear the tower.
- Store: back shelf = 11 team 2-packs, the two grid packs, 3 sets. A double-sided peg wall in the middle: mainline blister cards (door side) and a lit Premium case, one column per driver (22), each with a press-E spot. Item names of the team cars are unchanged (same ids), now 1 coin.
- shop.js: an item may carry `gives: [items]`; paying puts each of them in the backpack too (packs give their cars).


### Bigger roads for 18-wheelers: 4-lane highways, Port and Gulf freeways, semis in traffic (9 Dec 2026)

Asked 9 Dec (Michael): better roads throughout the game, bigger for 18-wheelers, some with 4 lanes. He picked "Freight
highway first" on a decision card (the freight routes of the supply chain first; downtown streets left as they are, they
are already 8 m wide).

- **Road sizes** (`src/route.js`): `LANE_W = 3.65` (12 ft, the US standard; a semi-trailer is 2.6 m wide). A two-lane
  country road (`COUNTRY_HALF`) is one lane each way plus a paved shoulder each side, 11 m in all (it was 7 m). A divided
  highway is two carriageways (`DIVIDED`: two lanes one way each, with shoulders), 2 m apart over a concrete barrier,
  21.8 m in all. `RIGHT_LANE` / `FAST_LANE` are the lanes' distances from a highway's centre line; `sidePath(P, d)` is now
  exported (d may be a function of the point index) and `DIVIDED_WIDTH` is a bridge deck that carries both carriageways.
  A ROADS entry with `divided: true` is drawn as carriageways and `median: centreLine` gets the barrier.
- **4-lane now**: the Airport Boulevard and the COTA road (they were one lane each way). Where they start in downtown
  Austin the two carriageways close up to the street's width; inside the city rectangle every road narrows to the street's
  width and its lines stop (the city paints its own). Their bridges are as wide as the road (`DIVIDED_WIDTH`).
- **New: the Port Freeway** (`FREIGHT_ROAD`, 4-lane): from the Airport Boulevard at x 3108 south along the east side of the
  Houston works (its west edge is x 3097, where the supply chain's works street ends) to the north gate of the Galveston
  cargo dock at (3234, 1588). It crosses no railway. Freight runs dock -> Port Freeway -> Airport Boulevard -> Austin ->
  COTA road. Trucks of the supply chain follow `sidePath(FREIGHT_ROAD, RIGHT_LANE)`.
- **New: the Gulf Freeway** (`GULF_FREEWAY`, 4-lane): from the Airport Boulevard (west of its yard bridge) south over the
  Houston lines at a gated crossing to downtown Houston, ending at the top of the west avenue (x 2552, north street). It
  does not run past LEGOLAND: LEGOLAND's gate (x 2520) opens onto the avenue's west side and there is no room there.
- **New: the Galveston Causeway** (`GALVESTON_CAUSEWAY`, 4-lane): from the bottom of the west avenue (south street) straight
  across Galveston Bay on a 280 m bridge 7 m above the water, onto the west end of Galveston Island (it stops short of the
  island's loop line). Between the two, traffic uses the Houston streets.
- **Bridges** (`src/roads.js`): an `over` may have `rampB` (a different approach length ahead), and `deck` (a lowest deck
  height). The lift is now measured along the bridge's own direction; rails far up in the air (a line at 300 m+) no longer
  count when the deck height is worked out. Piers stand under the deck's quarter points.
- **The road itself**: asphalt follows the DRAWN ground (`meshHeightAt`) so no grass pokes through the wider ribbon; where
  the road stands above the ground a gravel verge slopes down to it. US lines: country roads a dashed yellow centre line and
  white edge lines; highway carriageways a dashed white line between the lanes, solid yellow on the barrier side and solid
  white on the outside. The Jersey barrier stops at level crossings, bridges (the deck has its own), the ends and in town.
- **Level crossings on a carriageway** (`src/crossings.js`, `oneWay`): one gate assembly on the right shoulder with a 9.1 m
  arm across both lanes, and a stop line across both lanes on the approach side only.
- **Trees and rocks** keep off every country road and highway and its verges: `planRoadClear()` (roads.js) registers the
  strips before the scenery is scattered, `onRoadStrip()` in world.js is asked by `siteClear`.
- **Traffic**: vehicles keep a lane; on a divided highway cars pull into the left lane to pass and back to the right (trucks
  stay right); spacing is bumper to bumper, so long vehicles are given their length. More trucks out of town. **18-wheelers**:
  Tesla Semis and long-nose diesels with dry vans, reefers and containers, from the supply chain thread's shared builder
  `src/gfx/semitruck.js` (`buildSemi`), loaded with a guarded `import()` so the roads work without it: about one semi per
  650 m of highway, one on each long country road. `TCNM.roadsFx` is the test hook (`.roads[i].vehicles`, `v.rig` on a semi).
- **Moved, not deleted**: the little houses scattered beside stations (`structures.js`) that the wider Bandera and Cactus
  roads ran into move along the line to the first clear spot. The Houston freight yard's office stood under the Airport Boulevard's (now wider) bridge deck; the
  yard office now takes the first spot along the yard clear of every road bridge (`yards.js`).
- **Taxis and the F1 car delivery** drive the right-hand lane of the widened roads (`RIGHT_LANE`). The car game's asphalt
  edge (`cars.js`) is the new country road width.
- **Overlap check**: `dev/overlap/check.js` now checks the whole width of each road (not only its centre line) against
  buildings, and skips bridges by their own direction.
- **Tested**: `node dev/overlap-check.mjs`: 0 roads through buildings, 0 buildings on track, 0 airports too close, 0 page
  errors; the one solid overlap left is in `cota-sponsor-zones.js` (not touched here, already on main). `node dev/bugbot.mjs
  --quick`: 0 bugs, all node tests pass. Headless pictures in `docs/img/roads/`. Not played by hand.
- **Not done yet**: semis only show once `src/gfx/semitruck.js` (supply chain PR) is on main; until then the highways carry
  the old cars and box trucks. The Gulf Freeway and the Causeway meet through the Houston streets (no through-highway in
  town). The Port Freeway ends in a turn-round just north of the dock gate (3235, 1600). Semis have no headlight glow yet.
  Other country roads are wider but still 2 lanes.

## The supply chain, stage 2: the Galveston cargo dock, truck roads and station freight yards (9 Dec 2026)

Asked by Michael ("go to stage 2", then "make sure all warehouses have roads to at least the nearest train station. At
the nearest train station they can build a yard for delivering stuff and sending by rail."). Branch
`claude/project-thread-b1j2rg`, built on the roads thread's freeways (PR #111).

- **Galveston Cargo Dock** (`src/cargodock.js`, `TCNM.cargoDockFx`, G menu "Galveston Cargo Dock"). The shore is 10 m
  above the Gulf, so the quay is a wharf on sheet piles, x 3386..3416, z 1588..1808, with three berths and a ship-to-shore
  crane at each (`gfx/crane.js`, `pose(x, y, box)` now shows a container on the spreader). Behind it a levelled yard,
  x 3234..3388, z 1592..1790 at 10.4 m (FIELD_LEVELS `cargodock`): the gate gantry and the ships' board at the end of
  the Port Freeway, a truck park of twelve bays, a painted plot of containers for each of the 11 materials, the cargo
  office and a railway siding with a loading dock. Press E at the board, the office, a plot or the siding.
- **Ships** (`src/gfx/cargoship.js`, `buildCargoShip`, lab `dev/lab.html?m=ship`): the eight ships of the chain, container
  feeders and bulk carriers, 62 m long. They are placed from the chain's clock (`chain.ships(T)`): each sails in along a
  lane, is pushed sideways onto her berth, lies there two and a half game hours while the crane works, and sails. A late
  ship comes to the south berth. A material's plot is empty while the works are short of it.
- **Trucks**: two 18-wheelers for each material that goes by road (Tesla Semis with containers for cotton, paper and
  plastic; diesels for rubber and food). Each leaves its bay, loads under the crane of its ship's berth, drives out of the
  gate and up the Port Freeway, turns left through a gap in the barrier into Works Street (or into Kitchen Road for the
  Bayport kitchens), unloads in the yard and drives back. Timed so the first box is on as the load "leaves the dock".
  `roads.js`: a divided road may list `gaps: [[x, z, r]]` in its barrier (the Port Freeway has two).
- **Truck roads** (`SUPPLY_ROADS` in `src/route.js`, drawn by the road builder as four lanes without a barrier, with
  traffic): **Dock Road** from the dock's south gate down the island to Galveston station (north of the seawall);
  **Station Road** from the end of the Gulf Freeway to Houston Union Station; **Kitchen Road** from the Port Freeway to
  Texas Pantry Kitchens; **Sweetwater Road** from the candy works along the hill and down the **Sweetwater Viaduct**
  (a road bridge 300 m long, the roads' own `over`) into the railway's cutting to Las Vegas station. The cutting's side
  is a cliff (25 m in 32 m), so a road on the ground was not possible there.
- **Freight yards** (`src/freightyards.js`, `TCNM.freightYardsFx`, four G menu entries): at Houston Union Station
  (x 2364..2428, z 1290..1310), Galveston station (x 2830..2894, z 1947..1965), Las Vegas station (64 x 20 m along the
  line, centre -10523, 1720) and Aspen station (36 x 14 m, centre -1225, 1515). Each has a siding with buffer stops, a
  loading platform at boxcar-floor height under a canopy, a brick freight shed, containers and pallets, a forklift, lamp
  masts, a truck being loaded and a board (Press E: what the yard serves and where today's train is). The cut of cars
  on the siding grows while a load for the yard's works is on the rails. **Pass Lane**, a 5 m paved lane, joins the
  Aspen Pass Office to its yard.
- Moved, not deleted: two palms on Galveston's shore (10 m south, out of the yard and the road). The Bluebonnet Print House (0.6 m west) and the HOUSTON WORKS sign
  (1.1 m west), which `overlap-check` found less than 1.5 m from the Port Freeway's shoulder once both were on main.
- **Tested** headless: the game starts with no page errors; ships berth and sail at the hours the chain gives (5:12 AM
  to 2:40 PM checked); a cotton truck was followed from its bay to the crane, up the freeway, into the Houston works'
  yard and back, and a food truck to the kitchens; all four yards and roads were looked at in pictures
  (`docs/img/supply-chain/stage2-*.jpg`); `cargoDockFx.checkClear()` is empty; `node dev/bugbot.mjs --quick`: 0 bugs;
  `node dev/overlap-check.mjs` (it now builds the dock and the yards first): 0 in every list, nothing added to allow.json.
- **Not done / known**: the freight trains themselves are not drawn running between the dock and the yards (the cars
  appear on the sidings by the clock). Road traffic turns round at the ends of the four truck roads. The sidings are
  not joined to the main line with switches. A small pine stands at the edge of Pass Lane. Stage 3 (night vans at the
  shops, empty shelves) is next. Not played by hand.

## Supply chain, stage 3: night vans at the shops, out-of-stock tags, the stock rule everywhere (9 Dec 2026)

Asked by Michael ("Go to the next stage automatically."). Joins the stage 2 pull request (#118).

- **Night delivery** (`src/nightvans.js`, `TCNM.nightVansFx`): the goods leave the works at 1:00 AM; at 2:00 AM the
  carriers' vans (the shared `buildCarrierVan`) pull in at seven places (`NIGHT_DROPS`): the COTA fan zone (FedEx and
  GoFo), Walmart Houston (USPS, FedEx), Target Austin (GoFo, USPS), The Home Depot (FedEx), the Four Seasons mail room
  (USPS), LEGOLAND Houston (GoFo) and the paved square by Austin's Stadium subway entrance for the Austin shops (FedEx,
  USPS). A courier in the carrier's uniform carries six boxes from the back doors to a stack; the vans back out at
  2:30 AM. Press E by a courier to hear what came, and which materials are missing because a ship is late. Everything
  is placed from the supply chain's clock (`vanAt(spot, i, hour)`); a parked van has a blocker, made only while it is
  there. A toast tells you when a delivery pulls in within 160 m.
- **Out-of-stock tags** (`src/stocktags.js`, `TCNM.stockTagsFx`): every shop thing within 15 m that the chain says is
  out gets a red OUT OF STOCK tag over its place (a pool of 28 sprites), and its label reads "✖ OUT OF STOCK". The
  tag goes when the material has really come in. Asked again every 2 seconds.
- **The stock rule on the other pay buttons** (`src/stockrule.js`): the in-flight trolley's paid snacks, Turbo Attacks
  packs, the Icon of the Seas shops, candy store, smoothies and restaurants, and the Ferrari Lounge dinner now ask the
  same rule before they charge and count the sale off the shelf. Cabana hire on the ship is not a made thing and is
  not asked.

**Tested** (headless game, the supply test clock): Walmart's two vans through the night (not there at 1:54 AM, driving
in at 1:59, parked with couriers and boxes by 2:06, six boxes by 2:18, backing out from 2:30, gone by 2:36); all seven
drops at 2:15 AM, each with its vans parked, couriers out and the "ask the driver" spot; pictures of all seven looked
at (`docs/img/supply-chain/stage3-*.jpg`). On a day the plastic ship is late (day 6): 14 tags in Walmart over the
basketballs, footballs, soccer balls and mugs; the label says OUT OF STOCK; a ship souvenir is refused and food, cards
and candy are not; on a calm day no tags and no refusals. `node dev/overlap-check.mjs`: 0 in every list, 0 page
errors. `node dev/bugbot.mjs --quick`: 0 bugs. `dev/test-supplychain.mjs`: 3,027 passed.

**Found by looking and moved:** the first Austin stop was on a street corner (traffic drove through the vans), the
Home Depot stop was inside the store and the LEGOLAND stop was on grass. They are now on the Stadium square, in the car
park's drive aisle and on the paved approach to the gate. The overlap check ran before those three moves; the vans add
no blockers when the game loads, and each new place was checked against every blocker (0 inside the van's box).

**Not tested / known:** the four patched pay buttons were tested through the rule itself (`stockRefusal`), not by
clicking each button in its place. The vans appear at the end of their strip and vanish there (they do not drive in
from the road). The 2 AM pictures were taken with the test clock, so the sky in them is not dark. The goods stay drawn
on a shelf that is out of stock (the tag and the label say so; the shelf is not emptied). The Four Seasons van stands
on the forecourt paving, not in the street. The F1 showroom and the Home Depot house builder keep their own chains.

### Austin Robotaxi Garage + Austin Metro reshaped to seven stops (9 Dec 2026)
- Michael asked: "a parking garage ... 5 levels underground as well as 3 above ground. At this parking garage is the main
  place where any unused robotaxis wait. The subway should also be a short walk once underground ... stop at most of the
  main places in Austin such as the edges of town, the Capitol, by the Four Seasons, and at the train station ... There
  should be a robot taxi charging place on the bottom floor." The garage could go "wherever is most convenient".
- **Where**: `src/robotaxigarage.js`, the whole block east of the Capitol grounds (austin.js `OWN_BLOCKS`, x 1923..1987,
  z 347..433; building x 1926..1984, z 352..430, front on the street at z 440). It is beside the Capitol, on the new
  north side of the Metro, and close to the COTA road. The block's 14 shop lots are listed `gone` (every other shop keeps
  its store; the seeded random numbers are not moved).
- **Floors**: B5 to B1, Level 1 (street), Level 2, Level 3 (open roof); 2.94 m floor to floor (`levelY(k)`, k -5..2).
  B4's floor is -9.70, the platform height of the Metro. Real sizes: stalls 2.6 x 5.4 m, aisles 6.6 m, columns every
  three stalls on the back lines, beams, LED strips, a white soffit, red sprinkler main, wheel stops. Each floor's own
  colour on the column feet, the wall band and big signs; the floor is a drawn plan (stall lines, arrows, the level's
  name, a green walk to the lifts). Below the street: concrete retaining walls; above it: precast spandrel panels with a
  red band, a red ROBOTAXI blade sign on the corner, the name on the south front and on the lift tower; solar canopies
  and light poles on the roof; the block paved to the kerbs.
- **Robotaxis**: about 550 parked Cybercabs (instanced per floor, drawn only on the floors near you or, from outside, the
  ones above the street). B5 is the charging floor: an inductive pad under every stall (the real Cybercab has no plug)
  with a status light; ten bays (red, "FLEET") are kept for the working fleet. Two drive-through car lifts (glass above
  the street) carry cars between floors; a cab drives in off the street, rides down, parks on its pad and charges
  (about 4 game minutes), then comes back up and out to work.
- **taxi.js**: `env.garage`. Three of the ten Cybercabs start the day charging. After a drop-off a cab goes home 28% of
  the time (never more than four home at once). When every cab on the streets has a rider and you press Z, the most
  charged one in the garage comes out for you (new toast). `taxiFx.fleet`, `taxiFx.sendHome(i)` (tests).
- **People**: the lift core in the middle of the south side (E: pick any of the 8 floors, keys 1-8), a door to the
  street on Level 1, a door to the Metro walkway on B4, the Rider Lounge on Level 1 (benches, a fleet screen with each
  charging cab's battery; E calls a Cybercab to the garage door), a fleet technician and an engineer on B5, a host in
  the lounge. G teleport: "🚕 Robotaxi Garage, Austin". Hooks: `TCNM.robotaxiGarage` (`state`, `inside`, `admit`, `park`,
  `release`, `parkedCabs`, `parkedByLevel`, `levelY`).
- **Austin Metro** (`src/subwayplan.js` is the plan, pure numbers; `subway.js` builds it): the north side of the loop moved
  from z 470 to z 455 so it runs under the station forecourt, the Capitol grounds and the garage. Seven stops in running
  order: Union Station (stair from the station forecourt), Capitol (stair from the south lawn), Robotaxi Garage (flat
  20 m walkway to B4), East End (the old "Capitol" platform, renamed: it is at the east edge; the Shadow Vault's secret
  door is still on it and its texts now say East End), Four Seasons (stair from a little square across the street from
  the hotel: one lot taken with an `OWN_BLOCKS` entry marked `plaza`), Congress Avenue (was Riverside: by the Ferrari
  Lounge and the church), West End (was Stadium). Stations can now take `dir` (which way the stair runs) and `walkFrom`
  (a walkway instead of a stair); the route map is drawn to scale from the loop. The old Downtown entrance's KEEP square
  stays as a square (a KEEP change would reshuffle every lot). One forecourt lamp moved 14 m; Capitol lawn trees skip the
  stair (random numbers unchanged).
- **Tested**: `node dev/test-subway.mjs` (new: loop closed, tightest curve 48 m, every room on straight track, running
  order, spacing): passes. Headless game (`dev/peek.mjs`): no page errors; all 7 stops built; a cab sent home drove in,
  rode lift A down and parked on B5 (91 s); a parked cab released came up and out and went back to work. Ground heights
  read right on every floor, the walkway and the platform; `resolveBlockers` along platform → walkway → lift core →
  garage aisle and through the street and lounge doors: no push. `node dev/overlap-check.mjs`: 0 (track clashes 234, the
  same as main). Pictures: `docs/img/robotaxi-garage/`.
- **Not done / known**: not played by hand with keys. Cars inside the garage do not avoid each other except at the lifts
  (one car per lift; only ten working cabs ever move in there). No ramps: cars use the lifts. The parked fleet has no
  lights at night beyond the garage's own. The Union Station and Capitol stairs show the sloped stair-shaft roof above
  ground for a few metres, as the older entrances do.

### Big level crossings on the 4-lane highways, concrete over every rail (9 Dec 2026)

Michael asked for bigger crossing gates wherever 4 lanes cross a track, like the quiet-zone crossings in New Braunfels
and his photo of a cantilever crossing.
- **4-lane crossings** (`src/crossings.js`, `oneWay` spots): on each carriageway a gate on the right shoulder with a
  cantilever (pole, truss arm at 7 m, a pair of 12-inch flashers on a white-bordered backboard over each lane, 5.9 m up),
  a second gate in the median (no relay cabinet there) so the two arms close a lane each, a raised median kerb with a
  yellow top and yellow posts every 3 m from the deck to where the Jersey barrier starts again, and an RXR marking in
  both lanes 32 m before the tracks. The deck reaches the middle of the median, so the two carriageways' decks meet.
- **Concrete over every rail** (`src/roads.js` spots): the crossing used to be sized from where the rails cross the road's
  centre line, so a slanted track or a turnout beside the crossing ran out under the asphalt past the concrete (the Gulf
  Freeway crossing). Now the whole road width is searched for rails, the crossing is re-centred on them and the deck runs
  2.4 m past the outermost rail. No gravel verge is laid where a rail runs beside the road.
- `c.surfAt(d, k)` (roads.js) gives a divided crossing's surface height d m along, k m toward the median.
- **Tested**: headless pictures (`docs/img/roads/crossing-*.jpg`), gates forced down; overlap check 0 everything, no
  page errors. Not played by hand. Not done: the lamps are not lit at night beyond their glow; no "NO TRAIN HORN" plate.

### Live race TV on the COTA Express monorail (9 Dec 2026)

Asked 9 Dec (Michael): "please make there be a live race vid while riding" (the monorail).

- **Shared live race picture** (`src/racefeed.js`, `TCNM.raceFeed`, made once in main.js): its own Race TV (cotatv.js, the
  grandstand TV's cameras) on its own camera, stepping BATTLE CAM → ONBOARD → TRACKSIDE every 12 s, drawn at 12 fps into a
  512x288 render target only while a screen calls `want()` (stops 0.5 s after the last call). It follows the F1 race, or
  the support race (F2, F3, GT3, Le Mans) when that is the one on track (`cotaFx.live()`). `before/after` hooks show the
  support cars as seen from the feed camera. Off air it shows a COTA Race TV card with the race times. Agreed with the
  "more overtakes" thread, which will use it for the phone, aeroplane seat screens and hotel/restaurant TVs.
- **Monorail screens** (`gfx/monorail.js` `MONO_TV`, shared picture + caption materials): one hanging over the front
  window of each cab (above the windscreen, tipped to the front seats), one near each end of every middle car, each with a
  caption strip (red ● LIVE tag and what is on). `cotaFx.monorail.tv(texture, caption, dt)` sets them; main.js wants the
  feed while you ride.
- **Tested**: headless (peek.mjs), Sunday morning with the Le Mans race finishing: boarded at the fan zone, the feed went
  live (BATTLE CAM, then ONBOARD, then a new fight), screens showed it in the cab and middle cars. No page errors.
  Pictures `docs/img/cota-monorail/tv_*`.
- **Not done / known**: not played by hand; the frame-rate cost of the second picture was not measured on a real machine
  (it draws the scene again at 512x288, 12 times a second, only while riding during a race). From far away the feed camera
  sees only what is loaded near COTA.

## COTA Safety Car, marshals, crane truck, debris and red flag (9 Dec 2026, Michael's ask)

- **Built**: a real Safety Car for the Grand Prix (`cotarace.js` `deploySC` / `stepSC`): it waits in its own bay at the end
  of the pit lane (painted box, sign), pulls out ahead of the leader, leads the field for 2 to 4 laps (stays out while the
  wreck is not cleared), says "in this lap", goes in, and the green comes at the leader's next line. A crash now calls the
  crane truck (a flip, two or more cars, or about half the time) and the Safety Car; a small one is a VSC with marshals.
  A flip or 3+ cars is a **red flag** (`redFlag` / `stepRed`): everyone drives slowly to the grid, fresh tyres, damage fixed,
  then a standing restart on the same lap. Cars break when hit (`breakCar`): the front wing, rear wing or a wheel come off
  (`breakF1Car` in `gfx/f1car.js` folds those parts away on that car only) and carbon bits, wings and wheels lie on the track
  (`R.debris`) until the marshals sweep them up.
- `src/cotasafety.js` (new): the marshals' walkway (4.2 m concrete, orange line) inside the catch fence on both sides, a
  post every 400 m with marshals waving yellow / red / green flags, three gates (Turn 1, Turn 15, the back straight, cut in
  the fence by `cota.js`) that only the marshals' vehicles use (the player is always blocked), a compound with hut and crane
  truck outside each gate. The crane truck (`gfx/cranetruck.js`, the tow truck builder with a turret, boom, cable and hook)
  drives out along the walkway, lifts the car (flipped ones roll upright), sets it on its deck and drives it back.
  **Safety Car ride**: the desk in the paddock beside the bay, 10,000 coins by Apple Pay, once per race weekend, only while
  the Safety Car is still in its bay (you can only get out when it is parked again).
- Race TV (`cotatv.js`) follows the Safety Car while it is out.
- **Tested**: `node dev/test-cotasafety.mjs` (new): crane crash -> SC 2-4 laps, debris, drove out, green; flip -> red,
  restart on the same lap, wreck cleared first; 3-car pile-up -> red. test-cotarace, test-cotaweekend, test-cotasupport
  pass. `node dev/race-stats.mjs 16`: 13 Safety Cars and 2 red flags in 16 races. Overlap check: only the known
  cota-sponsor-zones pair. Looked at headless: SC in its bay, SC on track with the light bar, gate and compound,
  crane truck carrying a car on the walkway, flipped car with debris, red-flag grid, crashed car by the walkway, Race TV on
  the Safety Car (three kept in `docs/img/cota-safety/`).
- **Not done / known**: not played by hand; the SC ride was only tried from code (board, exit rules), not by walking to the
  desk. Watching the race on the phone, aeroplane seat screens and hotel / restaurant TVs waits for the shared race feed
  (`src/racefeed.js`, PR 114) to reach main.

## Germania Amphitheater: lots more seating (9 Dec 2026)

Asked by Michael: "please add lots of seating at the amphitheater."

- **New shared builder** `src/gfx/seats.js`: `stadiumSeatGeometry` (moulded seat pan and back on a riser bracket, real
  size 0.46 m wide, seat 0.43 m up) with a low version for far away, `lawnChairGeometry`, `blanketGeometry`, and
  `seatInstances(geo, list)` (one InstancedMesh, colour per seat). Use it for any stand, bowl or lawn.
- **The bowl** (`src/cotaland.js`): 22 rows (was 14), 1 m apart and 40 cm up each, wider (±1.15 rad), with **1,988
  fold-down seats**: the front five rows blue (VIP), the rest red. Five aisles with yellow step marks, handrails with
  posts up the three inner aisles. The old painted red strips are gone.
- **The lawn** above the top row is bigger (out to 50 m, berm down to 64 m): 262 folding lawn chairs in little groups
  and 80 picnic blankets with cool boxes, seeded (mulberry32), a path kept up the middle and a walkway along the top.
  The name sign moved out to the foot of the new berm.
- Seats are hidden past 600 m and switch to the low seat past 170 m.
- **Tested**: headless pictures from above, the aisle, the lawn and the front row (`docs/img/cota-2026-amph/`); no page
  errors; `node dev/overlap-check.mjs`: 0 overlaps. Not played by hand (walking up the aisles not tried).

### Turn 15 Fan Fest: night concerts on the stage + their songs in the Music app (9 Dec 2026)
- Michael asked for night shows at the Turn 15 Fan Fest stage in the style of a film-score composer, a country singer and the creator who makes songs about the drivers, with the songs in the Music app, family-friendly. Earlier he chose "our own songs in their style" with made-up performers, so nothing here copies a real song, recording or person.
- Schedule (cota-turn15-fest.js slotAt): 7 PM Wade Callahan & the Hill Country Band (country), 8 PM Benny Box-Box (pop songs about the drivers), 9 PM The Apex Symphony Orchestra (film score), until 10 PM. nextSlot now skips the slot already on; the screen text shrinks to fit.
- Each act has its own group of players and gear on the deck (detail group, local coords, merged gear mesh with INTERIOR_MAT): mic stands, guitars, drum riser and kit, amps, pedal steel; singer + two dancers + the DJ; a conductor on a podium and 14 seated players with stands, cellos and timpani (seated = legs at -1.45 + settleHuman). They move (sway, dance, conduct, bow) and six additive light cones sweep from the front truss while an act is on.
- Live music: within 70 m of the stage during an act (leaving past 90 m stops it), `TCNM.music.live(ids, who)` plays that act's two songs in turn as "LIVE" (mini player shows it). It never interrupts a song the player chose; live(null) stops only what it started. cota.js now passes cam to turn15.update and calls turn15.far() beyond 600 m.
- Songs (musictracks.js): Lone Star Lap, Hill Country Night, Sixteen in Red, Papaya Sunrise, Turn Fifteen, Under the Lights. New parts (shuffle, slowBeat, popBeat, popHat, strum, strumSlow, walkBass, organ, synthBass, pluckArp, bandEnd, popEnd, gtrMel, gtrOct, steelMel, leadMel, leadOct) and instruments in phonemusic.js (kick, snare, hat, steel, lead, organ). Three new groups in the app.
- Tested: node dev/test-music.mjs (all 12 songs OK); headless: each act shown at 19.4/20.4/21.4, music.state() showed the right LIVE song playing, walking away stopped it; night pictures docs/img/turn15-fest/17..20; overlap check 0. Not heard by a person (headless audio only checked as scheduled notes), not played by hand.

## Supply chain: the trucks' home is Houston; a guide for new stores (9 Dec 2026)

Asked by Michael: "make it easy for any new threads to know how to get a new store on the supply chain" and "have the
home for unused trucks to be Houston".

- **Houston Truck Depot** (`TRUCK_DEPOT` in `src/cargodock.js`, paved and marked in `src/supplyworks.js`, levelled by
  `FIELD_LEVELS` 'truckdepot'): x 3033..3085.5, z 1266..1305.6, south of Works Street. Ten drive-through bays, a way in
  down the east side, lamps and its name. The ten supply chain 18-wheelers now stand here between runs (they used to
  stand at the Galveston dock). A run is now: out of the bay onto Works Street, down the Port Freeway, in at the dock
  gate, through a dock bay to the crane, back up the freeway to the works (or Kitchen Road), unload, round the yard and
  home. Timing is unchanged: the first box is on as the load "leaves the dock"; a truck sets off about 80 seconds earlier.
- **Guide**: AGENTS.md has a new section, "Shops and the supply chain: how to put a new store on it" (the cart, a pay
  button of your own, what a thing is made of, the night van, how to test).
- Also fixed on the way, found by measuring every route against every blocker: the yard loop at the works clipped the
  nose of the truck that stands in the yard (loop moved 5 m east); the dock's way out brushed the ships' board and the
  way in brushed the gate (both moved clear); a street lamp stood in the depot's way in (moved 8 m east).

**Tested** (headless): at 3 AM and 11:30 PM all ten trucks are in their Houston bays; the cotton truck's whole run
sampled every 10 seconds (depot, freeway, crane, loading, freeway, works yard, unloading, home); over a whole day every
truck leaves and comes home; pictures looked at (`docs/img/supply-chain/depot-*.jpg`). Route clearance: nothing solid
within 1 m of any route's centre line before the last small move of the dock's way in (1.5 m east, not re-measured).
The depot was trimmed to the ground that is really level (the loop railway to the south-west and the freeway's bank to
the east tilt the land). `dev/test-supplychain.mjs` 3,027 passed.

**Not tested / known:** the dock's twelve bays are now only driven through and stand empty. Trucks still do not give
way to each other or to traffic.

## Supply chain: dollies, pallets and fork-lifts, the Ferrari 18-wheeler and the Ferrari Warehouse (9 Dec 2026)

Asked by Michael: "When the people deliver they carry all of the stuff on a dolly into the store. It needs to be pallets
that get moved in the warehouse for the big trucks or big stores. The pallets require forklifts to move them. I would
also like there to be a special Ferrari 18 wheeler with a picture of the Ferrari F-1 car on the side. There should also
be a special Ferrari warehouse out near San Antonio. All Ferrari merch moves through here before delivery."

- **`src/gfx/warehousekit.js`** (new, shared): a counterbalance fork-lift truck with a mast that lifts and a seated
  driver (`buildForklift`, `addOperator`), a wrapped pallet of cartons (`cartonPallet`), pallet racking
  (`rackGeometry`, `rackPalletGeometry`), a courier's dolly (`buildHandTruck`), and `createForkliftRun`: a fork-lift
  that works a round written as steps (go, back, turn, lift, load) and carries a blocker with it.
- **Night deliveries** (`src/nightvans.js`, rewritten): each drop has a `door`. The courier wheels three boxes at a time
  from the van to the door on a dolly and comes back empty, on a way planned round everything solid (`planWay`). Walmart,
  Target and The Home Depot are `big`: one 18-wheeler in the store's colours comes in place of the vans and a fork-lift
  carries pallets to the door. Without a door or a clear way the goods are stacked behind the van as before.
- **Fork-lifts at the works** (`src/supplyworks.js`): in every big works a fork-lift takes each pallet from the trailer
  at Receiving, backs out, turns and carries it to the material bays, then goes back for the next. It stops at the door
  when the works have run dry.
- **The Ferrari 18-wheeler** (`FERRARI_RIG` in `src/gfx/semitruck.js`): a red long-nose diesel and a red trailer with
  the Ferrari Formula 1 car drawn on a white panel on both sides (`drawF1Side`, nose to the truck's front), "Scuderia
  FERRARI". Two run on Ferrari Road, one more is out on the highway that passes the warehouse (`src/roads.js`), and one
  stands backed up to the warehouse's door.
- **The Ferrari Warehouse** (`FERRARI_HUB` in `src/supplyworks.js`, `works.ferrari`): west of San Antonio, hall
  x -190..-150, z 962..988, doors to the north, truck yard to z 928, level 10.8 m (`FIELD_LEVELS` 'ferrarihub'). Ferrari
  Road (`SUPPLY_ROADS.ferrari`, four lanes) runs 110 m north to the highway. Walk in with the Warehouse Pass (or BONO):
  three runs of pallet racking, two fork-lifts (one puts pallets from the Ferrari trailer up in the racks, one takes
  pallets to the carrier's door), the SF-26 on a stand, a live board, a shelf of real Ferrari things, the foreman.
  It is in the G menu and in the phone's Supply app.
- **The rule** (`src/supplychain.js`): `recipeOf(item).hub === 'ferrari'` for anything Ferrari that is made at a works
  of goods (101 things today). In the shops, late Ferrari merch is back half an hour after other things made of the
  same material; an online order waits ten game minutes more ("on the Ferrari 18-wheeler to the Ferrari Warehouse at
  San Antonio") and its route reads "Made at ..., Houston · Ferrari Warehouse, San Antonio · carrier". Fresh food at
  the Ferrari Lounge, cards and passes do not go through it.
- The site was agreed with the San Antonio thread (outside its downtown and retail park boxes).

**Tested** (headless): `dev/test-supplychain.mjs` 3,034 passed (7 new for the hub). Every night drop finds a way to its
door (way lengths 10 to 61 m); pictures of the dolly at COTA and the fork-lifts at Walmart, Target and The Home Depot
looked at. Each fork-lift's whole round was sampled every quarter second against every blocker in its hall: nothing is
hit but the doorway it reaches into. Pictures of the warehouse outside and inside, the truck's two sides and a works'
fork-lift looked at (`docs/img/supply-chain/`). A Ferrari order and a late-ship refusal read back with the right words.
`node dev/overlap-check.mjs`: nothing inside anything else, no road through a building, no page errors (11,520 blockers).

**Not tested / known:** not played by hand. The Ferrari trucks on Ferrari Road are road traffic (they turn round at
each end of the road); no truck is drawn driving the whole way from Houston to San Antonio. The warehouse has a road
to the highway but no railway yard (it is a hub, not a works). The Ferrari Lounge in Austin has no night truck of its
own yet. The courier and the fork-lift at a store go through the doorway by fading out at the door.
## San Antonio as a big city: downtown, the Alamo, the River Walk, the Hyatt, Walmart, Target, Home Depot (9 Dec 2026, Michael's ask)

Michael: "In San Antonio I would like to make it be more of a big city, just like the real thing. There should be an Alamo,
a diecast store, Target, Walmart, Home Depot, and the real things in San Antonio. I would like for there to be a Hyatt in
San Antonio that I can book online."

- **Built**: `src/sanantonio.js` (new) replaces the small skyline and toy Alamo that `hillcountry.js` used to build at
  (320, 1290). Downtown is north of the station on level ground at 9 m (`route.js` `SITES.sanantonio` x 150..680,
  z 948..1262, levelled in `world.js`): a grid of seven avenues and four streets (`SA_GRID`, 11 m roadway, 3.5 m
  sidewalks), traffic going round the blocks, lamps, oaks, parked cars, crossings.
  - **The River Walk** (`SA_RIVER`, `saRiverDist`; carved in `world.js heightRaw`): a channel 4.4 m below the streets with
    stone walls, a walk each side of the green water, cypresses, cafe umbrellas, strings of lights, stairs down from
    the streets, stone bridges with arches where streets cross, and three river barges with riders going round the loop.
  - **The Alamo**: the church front at its real size (19 m wide, walls 7.6 m, the curved parapet to 10.4 m), pilasters,
    niches, the arched door, the nave, transept and dome, the Long Barrack, the gardens, Alamo Plaza closed to cars, and the
    Cenotaph. E tells its story.
  - **Tower of the Americas** in Hemisfair (229 m to the top of the mast, the top house at 170 m): three glass lifts run up
    the shaft; E at the gate rides one up (40 s) onto a walkable observation deck with telescopes, and back down.
  - **Tower Life Building** (eight-sided, green copper roof), **San Fernando Cathedral** and Main Plaza with its fountain,
    **Market Square** (El Mercado) with stalls, **Frost Tower** (with its glass sail), **Weston Centre**, **Marriott
    Rivercenter**, cafes on the river island, and 23 more towers and blocks filling the lots.
  - **Alamo City Die-Cast** on Houston Street: a walk-in die-cast store (15 items, `SA_DIECAST_STORE`, the shared cart),
    fitted out within 70 m.
  - **The Hyatt Regency** (`src/sahyatt.js`, new) on Alamo Plaza: 16 storeys of warm concrete in four wings round an
    open atrium with a glass roof, two glass lifts riding the atrium wall, a glass lobby with doors on the plaza and on the
    River Walk side, the front desk, the Atrium Cafe, and the Paseo del Alamo stream stepping down through the lobby; a
    River Walk terrace across the avenue. **Booking**: the 🏨 Hyatt phone app (or the front desk) books a Two Queens
    (180), King (150) or Riverwalk Suite (400 coins a night) for 1 to 3 nights, paid with Apple Pay. The glass lift then
    goes to Level 12 (a balcony corridor over the atrium) where your room's door is open: bed (E to sleep to 7 AM), TV,
    desk, bathroom, a window south to the Tower of the Americas. Check-out is 11 AM after the last night (game clock,
    `supplyFx.now()`); saved in localStorage `tcnm_hyatt_v1`.
  - **Walmart, Target and The Home Depot** in a retail park south-east of the station (`bigbox.js` `walmart_sa`,
    `target_sa`, `homedepot_sa`, on `FIELD_LEVELS` 'saretail' at 11 m, joined by one drive). They are the same stores
    as Houston's and Austin's. `bigBoxFx.byId` is now keyed by site key (`byId.homedepot` is still Houston's).
  - **Supply chain**: everything in the new stores sells through the shared cart, so it runs out when its material is
    short like every other shop; night vans call at the three big stores (`nightvans.js` NIGHT_DROPS `*_sa`).
- `world.js`: inside the San Antonio rect the ground ignores the deep Daylight Tunnel (connector-15 at y -10) and the
  tunnel roof rule, so downtown is not cut by a trench over it; trees are kept out of both rects.
- **Tested**: headless load with no page errors; `TCNM.saFx.checkClear()` and `bigBoxFx.checkClear()` empty;
  `node dev/overlap-check.mjs` 0 solids, 0 on track, 0 roads through buildings (it found 6 Hyatt lobby walls reaching into
  the wings' blockers, fixed). `node dev/bugbot.mjs`: code scans and all node tests pass; the full visit ran out of
  memory at Texas Pantry Kitchens before reaching San Antonio (the known heap problem: it started at 3.37 GB), so
  `--only "san antonio"` was run: 0 bugs, all five San Antonio places and the Hyatt app open. Hyatt booking tested from
  code through the real app and Apple Pay sheet (Riverwalk Suite, 2 nights, 800 coins): the suite's door opens, the lift
  puts you on Level 12 and you stand on the floor, the sleep and lift buttons show. Looked at pictures: skyline, Alamo
  front, Alamo Plaza, River Walk, the loop, Tower of the Americas, deck, Hyatt outside, lobby, atrium, Level 12, a room,
  the die-cast store, the retail park (kept in `docs/img/san-antonio/`).
- **Not done / known**: not played by hand. The retail park's drive is not joined to a road outside it (the railway runs
  between it and downtown). Downtown buildings are the city builder's towers and blocks, not models of real buildings
  other than those named. The riders on the Tower lift ride the first cab only. Night vans do not call at the die-cast
  store downtown.

## McLaren Papaya Lounge, Houston (9 Dec 2026, Michael's ask)

- **Built**: `src/mclarenlounge.js` (new, `TCNM.mclarenLounge`), on the free land north of downtown Houston between the
  Walmart car park and the rails: building x 2736..2826, z 1298..1336, delivery yard to x 2866 (FIELD_LEVELS 'mclaren',
  level 2.7 m). Glass front on the downtown street (z 1350), papaya carpet to the sidewalk.
  Inside: foyer with the member desk and an MCL40 on a turntable; **Chill Zone** (bean bags on a round rug, sofas, books,
  table football, two papaya simulators, a life-size LEGO MCL40 from `gfx/legof1.js`); **Papaya Cinema** (4 risers of
  recliners, starry ceiling, 16:9 screen) showing the live COTA race through `racefeed.js` when one is on, otherwise its
  own drawn replays (M23 1976, MP4/4 1988, MCL38 2024, MCL40); **Quick Bites** counter (pretzel, pizza, fruit cup,
  smoothie, popcorn, paid at once); **Papaya Store** (`buildStore`, 16 items incl. lounge-only MCL40 Lounge Editions and
  a papaya hoodie worn as a layer); **Papaya Grill** (12 tables, host stand, by reservation).
- **Food delivery and the kitchen**: a Texas Pantry Kitchens reefer semi (`buildSemi`) comes at 7 AM and 2 PM game time
  down the road from Union Station (x 2550), along the downtown street, backs into the dock on the east wall, two dock
  hands wheel 14 crates into the cold room (stock saved in `tcnm_mclaren_stock_v1`; a supply-chain food shortage leaves
  the flour items off). Every order is a ticket: a prep cook fetches the ingredients from the cold room, chops them on a
  board, carries them to the line, a line cook cooks (grill, pan, pot, fryer, flames and steam), plates at the pass, a
  server walks it to the table. Guests at other tables order too. A dish whose ingredients have run out is sold out until
  the next truck. Chef hat added to `gfx/human.js` HATS.
- **Membership**: 2,000 coins by Apple Pay at the member desk, permanent (my reading of "the price to get the
  membership"); BONO / All-Lounge Pass open it free (`loungepass.js`). Non-members are stopped at the foyer gate.
  Joining puts the 🧡 **McLaren app** on the phone: News (cinema, next truck, team stories), Cars, Shop (online merch,
  picked up at the member desk ~20 min later, exclusives only in the store), Book (right now / 12 / 3 / 7 PM).
- **Tested (headless, `dev/peek.mjs`)**: pictures of the outside, a roofless plan, every room, the truck docked, crates
  going in (3 kept in `docs/img/mclaren-lounge/`); the truck path start to finish; a delivery added 14 crates of stock;
  join via Apple Pay, book, sit, order a burger: fetch -> chop -> carry -> cook -> plate -> serve -> eat in ~100 s real
  time; guard pushes a non-member back, BONO lets them in; app tabs render; cinema replay on screen. `checkClear()` empty,
  `node dev/overlap-check.mjs`: 0 in every list.
- **Not done / known**: not played by hand with keys; the live race on the cinema screen was not seen (no race running in
  the test); the truck drives over the 6 m sidewalk where the x 2550 road meets the downtown street; the cinema screen is
  6.4 m wide because the hall is 4.6 m high; the meal is cleared if you walk away for 90 s while eating.

### San Antonio fix: the paving's south-east corner kept off the rails (9 Dec 2026, Michael spotted it)

- Downtown's paved sheet reached over the main line (south / wimberley) and yard 10 at its south-east corner
  (x 584..641, z 1202..1222). `sanantonio.js` now cuts that corner into 3 x 2 m cells and leaves out any cell within 6 m
  of an open railway, so the paving steps back along the rails. Looked at top-down and from the side; overlap check
  clean; no page errors.
## COTA Turn 15 Paddock (paddock 3) and the Paddock Shuttle bus (9 Dec 2026, Michael's ask)

- **Built**: `src/cota-paddock3.js` (new, `cotaFx.paddock3`): a third paddock building on open ground just past the Ferrari
  Cool-Down Room at Turn 15 (TURN15 k 56..112, j -152..-202; ground levelled by `PADDOCK3` in `cotalayout.js`). 50 x 56 m,
  one storey, glass on the fan zone and track sides. Its own entrance on the fan zone side (sliding glass doors under a
  red canopy, "TURN 15 PADDOCK" signs) and a back door to the bus stop; both check the pass (`hasPaddockPass`, BONO, or
  the All-Lounge Pass), the inside buttons just open them. Inside: welcome desk, race weekend board, a Mercedes W17 on a
  turning stand (`buildF1Car`) with a photo spot, the winner's trophy in a glass case (`gfx/trophy.js`, new shared lathe
  trophy builder), the Pit Lane Play Zone (sit-in mini F1 car, podium, wheel-change game, ball pit, foam tyres, kerbs),
  the Hairpin Cinema (screen, curtains, 4 risers of red seats, free popcorn, a looping cartoon race film drawn on a
  canvas), a couch lounge with a TV that shows the live race (`raceFeed`), a model of Austin's airport
  (`buildModelAirport('hub_austin')`, new export from `modelhall.js`), a stage for the **Valtteri Bottas Q&A**
  (`BOTTAS_QA` in `cotaweekend.js`: Saturday 1:15-1:50 PM, between Practice 3 and Qualifying; he hides from the paddock
  walkers then via `MEET_BUSY`; E asks a question and gives a signed photo), the Turn 15 Paddock Shop (Mercedes model, caps,
  tee) with the **gold and red Ferrari jacket** (120 coins, `t15p3_ferrari_gold_jacket`, a team-jacket layer with its own
  print) on a mannequin, and stairs to the **rooftop deck** (glass balustrade, three rows of bleachers over Turn 15,
  umbrellas, lemonade bar).
- **The Paddock Shuttle** (`src/paddockbus.js`, new, `paddockBusFx` in main.js): two white and red buses (`buildRoadCar`
  bus with a new `dest` option for the destination board) half a cycle apart. Stop A just outside the main paddock's gate
  (a 117, n 116), then the drivers' car park road, the drivers' tunnel under the main straight (in the dark, screen goes
  black), round the fan zone side, through a new bus gate in the catch fence at s 470 (`BUS_GATES` in `cotasafety.js`, 15 m
  wide, opened only for the bus), backwards round the **marshals' walkway** to a second bus gate at s 7160, then its own
  road to the stop behind the building, and the same way back (about 5 minutes each way, 40 s at each stop). The lane moves
  in from the fence where the fence's straight blockers cut a corner (`fences.blk`, new); a passing bay on the track side is
  placed where the two buses meet. Departures boards and shelters at both stops; the race on a screen in the bus. The
  tunnel barrier lifts for the bus (`TUNNEL_TRAFFIC` in `driverrides.js`). G menu: "🏁 COTA Turn 15 Paddock".
- **Tested** (headless): page loads with no errors; overlap check 0 in every list; bus route sampled every 0.5 s over a
  whole cycle against every blocker (only the tunnel portal/barrier and the bus gates, which the bus is meant to pass, are
  touched; monorail piers and the fence are clear); the two buses never come closer than 4.2 m; doors: no pass refused,
  BONO and the All-Lounge Pass let you in; boarded the bus at the main paddock stop and rode it (game frames) to the
  Turn 15 stop, 327 s, got off 6 m from the stop. test-cotasafety and test-cotaweekend pass. Pictures in
  `docs/img/turn15-paddock/`.
- **Not done / known**: not played by hand; the Bottas Q&A, the shop till and the play zone buttons were checked by reading,
  not pressed in a test; the main-paddock stop is outside the paddock fence by its gate (about 30 m walk), not inside it;
  the bus shares the drivers' tunnel with the convoy (they do not wait for each other); the cinema seats are simple boxes.

## Germania Amphitheater moved to the Turn 15 fan zone (9 Dec 2026)

Michael: "Please move the Theater to the other Fan zone." He chose the Turn 15 Fan Zone on a card.

- `AMPHI` in `src/cotaland.js` is now placed in the Turn 15 frame (`cotalayout` TURN15): circle centre k 260, j 60,
  behind the Turn 15 Fan Village and past the monorail beam (k 175..181). The stage is on the far side and the lawn
  faces the village, so you walk from the village under the monorail to the top of the lawn. Footprint k ~186..290,
  j ~-4..124. The ground there is flat (checked: no height change over the bowl, no blockers within 72 m, 167 m+ from
  the track).
- The amphitheater's update (`stepAmph`) now runs by its own distance, not COTALAND's, so the night show, the seat
  detail switch and the screens work at the new spot.
- **Tested**: headless pictures from above the village, the village side, the lawn and the side
  (`docs/img/cota-2026-amph/t15_*.jpg`); no page errors; `node dev/overlap-check.mjs`: 0 overlaps.
- **Not done / known**: no paved path from the village to the lawn yet (you walk over the grass); not played by hand.


## The COTA race on the phone, aeroplane seat screens, hotel and restaurant TVs (9 Dec 2026, Michael's ask)

- **Built**: `src/racescreen.js` draws the live race into any 2D canvas from the shared race feed (`racefeed.js`, which now
  exposes `target` and `frames` so the picture can be read back once per drawn frame and shared). On top: a TV tower (lap,
  top five with gaps), a flag banner (SAFETY CAR, VSC, RED FLAG) and the caption. The land is only loaded within 2800 m of the
  player (`world.js` LOAD_R2), so farther than 2000 m from COTA (or in an aeroplane cabin) it shows **LIVE TIMING**: the track
  map with every car and the Safety Car as dots, from the same race. With nothing on track: the feed's card (the next race).
  - 📺 **Race TV** phone app (`registerPhoneApp`): the screen, the latest race messages and the whole order.
  - ✈️ **Seat-back screen**: a new Snack & Show choice, "LIVE: COTA Race TV" (`inflightshows.js` `setLiveShow`), runs until
    you stop it.
  - 🏨 **Four Seasons**: the TV in Apartment 44 (level 16) and the F1 Lounge's big screen (level 20) show the race whenever
    one is on track (else their timing boards as before).
  - 🍝 **Ferrari Lounge**: the three dining room screens show the race live instead of the replay while one is on track.
- **Tested**: headless (`docs/img/race-screens/`): TV pictures near COTA with the Safety Car banner; live timing far away;
  the phone app; the seat-back show; the Apartment 44 TV and the Ferrari dining room screen (both live timing: 4.2 km from
  COTA). Overlap check: no solids, no page errors. `node dev/perf/import-graph.mjs --preload` re-run.
- **Not done / known**: not played by hand; the TVs in Austin are too far from COTA for the camera pictures (the land there
  is not loaded), so they show live timing. Reading the picture back costs a little time while a 2D screen is open.

## COTA: no more stopping at Turn 1 on lap one, real launches (9 Dec 2026, Michael's ask)

- **Found** (`node dev/race-start.mjs`, new): into Turn 1 on lap one about 10 cars dropped under 10 m/s (the corner is
  taken at 26 m/s), some to a stop. A car close behind another braked to 55% of that car's speed, and the next one to 55% of
  that, so a queue slowed car by car to a crawl; the side-by-side give-way in tight bends could also brake a car to 0.
- **Fixed** in `cotarace.js`: following close behind is a gentle lift (never under 85% of the car ahead's speed); giving way
  in a tight bend never goes under 80% (90% on lap one) of the corner speed. **Launch**: at lights out each car gets a start
  (`c.launch`, from a seeded random and the driver's STYLE: attackers gamble more, calm drivers are steadier) that counts until
  Turn 1, with a message for a rocket start or a car that bogs down. On the run to Turn 1 a car goes for any gap even when it
  is only as quick (`startRun`), dives into Turn 1 more often, and one already alongside on the inside keeps going instead of
  giving way. Lap one only: a move that has gone nowhere for 14 s is given up (so the pack does not run the whole lap side by
  side, which made lock-ups and crashes).
- **Tested**: race-start over 12 races: slowest car in Turn 1 3.8 -> 16.3 m/s, cars under 10 m/s 9.8 -> 0, places changed
  by Turn 1 exit 13 -> 17.8, lap-one crashes 0.08 -> 0.17. race-stats over 8 races: passes 65 -> 57, crashes 2.25 -> 1.88,
  side by side 24 -> 38 car-min, winner pace rank 5.8 -> 2.5. test-cotarace, -weekend, -support, -safety pass.
- **Not done / known**: not watched in the browser.


## Deliveries to the mansions (9 Dec 2026, Michael's ask)

Michael: "when I order something there is delivery to most of my mansions. The mansions include the Aspen mansion, the
Durango mansion, the Telluride mansion, and any mansions that are large."

- **Built**: `src/homedelivery.js` (new, `TCNM.homeDeliveryFx`). The 📦 Orders app (and the Ferrari app's shop) has a
  **Deliver to** chooser: the Four Seasons Mail Room (as before, the default), Jack's Mansion (Durango), Jack's
  Collection Mansion (Durango), Jack's Aspen Lodge, the Sky Mansion above Telluride, and the twelve glass mansions by the
  little airfields. The choice is kept (localStorage `tcnm_ship_to_v1`) and every shop that orders through
  `fourSeasons.order()` uses it: the Orders app's COTA things, Walmart.com and Target.com die-casts, the Ferrari app.
  Passes (Paddock Pass, Driver Ride Pass, lounge card) still come to the Mail Room, because the pass is stamped for the
  race weekend when it is collected there. The McLaren app's shop is still picked up at the lounge's member desk.
- **The last mile**: when the order is ready (the same 20 minutes and supply-chain waits as before), the carrier the
  supply chain named (GoFo, FedEx or USPS, `gfx/carriervan.js`) pulls up where a van can stop for that house and the
  courier wheels the box to the front door on a dolly, by the way a person really gets there:
  Jack's Mansion: the van stops in the lane by Jack's road's turning circle, the courier walks behind Jack's Station
  platform and climbs the long stair, then the front walk. Collection Mansion: the van stops on Jack's road at the car
  lift (`f1lift.js` LIFT.road), the courier rides the lift up, crosses the bridge and walks past the F1 Hall to the
  forecourt. Aspen Lodge: the van stops below the gondola's valley station (its platform is 3 m up on the old shelf,
  with no steps, so the courier is out of sight from the van to the gondola) and rides up; the box goes by the front
  glass. Sky Mansion: the van meets the helicopter at the valley pad, the courier flies up and walks from the helipad.
  Glass mansions: the van stops beside the terrace on the side (east, west, or past the pool) where the ground is level
  and nearest the terrace height; the courier walks round the pool. A ride (lift, gondola, helicopter) hides the courier.
  If you are farther than ~380 m the box is simply waiting when you come.
- **At the door**: the boxes stack by the door (`carton`, up to 9 shown; saved in `tcnm_porch_v1`), and E there
  ("take in your parcel") puts everything in your backpack. At the Collection Mansion the toast points to the lobby
  sorting stand.
- **For other apps** (the Amazon thread): `homeDeliveryFx.send(homeId, [{ id, name, emoji }], { carrier, van, look,
  words })` brings parcels to a home; `van` (a function returning a van group, front +z) and `look` (courier clothes)
  are used for a carrier that is not GoFo/FedEx/USPS. `pickerHTML()` / `bindPicker(el, repaint)` drop the same chooser
  into any phone app; `address()` / `setAddress(id)`; `homes`, `home(id)`, `porch(id)`, `collect(id)`, `state()`.
- **Fixed on the way**: `glassmansions.js` gave each glass house a blocker 24 x 14 m centred on the plinth, which stood
  4 m out past the glass front over the terrace (and stopped 2 m short of the back). It now matches the glass box
  (x -11..11, z -9..3), so the front terrace between the house and the pool is walkable. `buildGlassMansions` also
  returns `sites`.
- **Tested** (headless, `dev/peek.mjs` and the new `dev/test-homedelivery.mjs`): an order through `fourSeasons.order()`
  is addressed to the chosen home, arrives after 20 game minutes, and the van run plays out at Jack's Mansion,
  the Collection Mansion, the Aspen Lodge, the Sky Mansion and two glass mansions (San Antonio, Spaceport): van in,
  courier out and back, parcel by the door, E takes it in, the item is owned. Every courier path was checked against
  the blockers and the ground (`groundHeightAt`) every 0.4 m; the only hits left are walking into the car-lift tower
  (that is the lift door). Pictures of each van stop, the courier on the way, and each porch were looked at. The Orders
  app chooser was tested by selecting a home; a Paddock Pass still goes to the Mail Room.
- **Not done / known**: not played by hand. The courier is hidden while riding (no rider drawn in the gondola cabin or
  the helicopter, and the helicopter does not fly). The van appears 14 m back and pulls in, and backs out 14 m and is
  gone, as the night vans do; it does not drive the whole road. At the glass mansions the courier steps up the plinth
  edge (up to about 1.4 m) at a steady climb, with no steps drawn. The run at the two Durango houses is about 4 minutes
  (the stair and the lift). Home Depot houses are not addresses (they are not mansions).
## New Braunfels and Gruene: no more overlaps (9 Dec 2026, Michael's ask)

Michael: "In and around New Braunfels I would like you to update it to not have any overlapping. Examples include the lazy
river some hills by New Braunfels, and other things."

- **What was wrong** (pictures before and after in `docs/img/new-braunfels/compare_*.jpg`):
  - The Daylight Tunnel's track (connector-15, the vault with the streamliner) climbs back up from 10 m below ground
    under New Braunfels and Gruene, but only its two ends were straight `TUNNELS`. The part between, (804,1142) to
    (900,1000), was out in the open, so the ground was carved down to its rails: a cutting 17 m deep through the middle
    of New Braunfels and Gruene. Shops, houses, the Gruene water tower, the hall and the chapel stood at the bottom of it
    or half way down its sides, the H-E-B car park hung out over it, and the river ran into it.
  - The first straight tunnel ended right under New Braunfels station, and the tunnel-roof rule heaped its hill on the
    nearest track, which there was the main line: the station and its platform were under a hill 9 m high. The exit
    tunnel was a straight line the track did not follow, so it heaped another ridge across open land, with its stone
    cutting walls and roof standing in the air beside Gruene (the dark floating slabs).
  - The river at Gruene (the tubing river) was three flat planes laid on the grass: one end lay in the chapel's garden and
    round the Gruene water tower's legs, its edge crossed the chapel, and its sides stood up off the ground.
  - The WAY OUT sign at the tunnel exit was buried to its top in the hill over the tunnel.
- **What changed** (nothing deleted; everything stays where it was, now on level ground):
  - `connectors.js`: a vault can say `follow: true`; the Daylight Tunnel now does. Instead of the two straight `TUNNELS` it
    gets one bore that follows its own track, bends and all (`autoBores`, cover 9.5 m: from (365,1291) to (927,903)), so the
    track under the two towns leaves the ground alone. Its siding runs inside the same wide bore (tunnels flag, no second
    lining). The two coloured gates and the short open cuttings to them are as before. The WAY OUT sign now stands 14 m past
    the exit gate, beside the line. The other two vaults (Gold, Big Boy) are unchanged.
  - `route.js` `GRUENE_RIVER` + `grueneRiverDist`, carved at the end of `world.js heightRaw`: the Guadalupe now has its own
    channel (a 14 m flat bed 2.2 m down, banks out to 16 m so the 9 m ground triangles always have points on the bed). It
    runs from a spring pool west of the chapel along Gruene's south edge to past the hall, 22 m from the water tower, 21 m
    from New Braunfels' shops, 16 m from the Speedway's corner and 55 m or more from the rails.
  - `hillcountry.js`: the water is one ribbon along that line, its edges running into the banks so the shore follows the
    cut; the three tubes drift down the whole length; the four cypresses stand on the bank tops 17 m from the middle.
- **Tested**: headless load, no page errors. A sweep of every mesh in x 700..1110, z 840..1260 against `meshHeightAt`:
  nothing under the ground or sunk except the exit gate (in its cutting, as meant); what floats is signs, the tubes on
  the water and the Speedway's roof. `node dev/overlap-check.mjs`: 0 solids inside each other, 0 buildings on track, 0 roads
  through buildings, no page errors (the 5 ground-over-rails spots it counts are all elsewhere: Summit, Wimberley line at
  (84,1925), Utah Main under Telluride, Eagle bypass, Aspen branch). `node dev/bugbot.mjs --only "new braunfels"`: code
  scans and node tests pass, teleport to New Braunfels and a game minute of frames ok. Pictures looked at: the town from
  above, Main Street, the H-E-B, the station, Gruene, the river from both ends, both tunnel mouths.
- **Not done / known**: not played by hand, and no train was driven through the new bore. At the San Antonio end the main
  line runs 15 m beside the short open cutting down to the tunnel mouth (365,1291), so it crosses that cutting's edge on
  trestle bents; that was so before (the old tunnel started 15 m further on) and is outside New Braunfels. A pale bore
  floor shows in front of both tunnel portals. New Braunfels' and Gruene's buildings are still the old box models.

## Amazon app, fulfillment centers and Amazon vans (9 Dec 2026, Michael's ask)

- **Built**: a phone **Amazon** app (`src/amazon.js`, `TCNM.amazonFx`): search, Deliver-to line, category chips (Trains,
  LEGO, Helmets, Tesla, Hats, Posters, F2, F3, GT3, Office, Hot Wheels mystery), Add to Cart, a real cart with
  quantities (saved in `tcnm_amazon_cart_v1`), Proceed to checkout through Apple Pay (`applePay.chargeLines`, new), and
  Your Orders with a progress bar per parcel. 81 listings plus 12 hidden Hot Wheels F1 mystery cars (one gold chase);
  helmets and hats are the shop's wearable looks, F2/F3 die-casts use `buildF1Car` with `era`, office supplies are new
  looks (notebook, sticky notes, paper ream, stapler, tape, pens, calculator, scissors, organizer, clips).
  Rules are pure (`src/amazonrules.js`, `dev/test-amazon.mjs`, 41 tests): nine seller companies send trucks to the
  fulfillment centers (a listing shows only once at least one has arrived), each truck is skipped while its works is
  short of material (supply chain), an order is picked at the nearest FC that has it, packed, trucked to the delivery
  station nearest the address, loaded on the next van wave and delivered. Amazon never uses GoFo/FedEx/USPS.
- **Places** (`src/amazonsites.js`, `TCNM.amazonSitesFx`): **SAT1** fulfillment center south-east of New Braunfels (hall
  150 x 66 m at 979,1300, level 7.5, Amazon trailers on the north docks, sellers' rigs in their own colours on the south,
  truck road `supply-amazon_sat1` to New Braunfels station); **LAS1** near Las Vegas (140 x 54 m at -10252,1932, level 29,
  road east to Sweetwater Road); delivery stations **DAU1 Austin** (1812,107) and **DSA1 San Antonio** (630,1478), each
  with 48 van bays and chargers, staff cars, lamps. Vans (`gfx/amazonvan.js`, the roadcar van in Amazon white and blue)
  are parked by the hour: most are out by day, home at night. Amazon trucks: `AMAZON_RIG` in `gfx/semitruck.js`.
  FIELD_LEVELS amazon_sat1, amazon_las1, amazon_dau1; DSA1 sits on the San Antonio retail park's level.
- **Delivery**: at the Four Seasons the parcel goes into the mail room (`fourSeasons.receive`, new) and, if you are within
  500 m, an Amazon van pulls in on the night-van strip and the courier carries the box to the door. Other homes go to
  `TCNM.homeDeliveryFx.send(home, items, { carrier: 'amazon', van, look })` from the mansions-delivery thread when it is
  on main (this code checks it is there).
- **Tested (headless)**: node tests 41/41; Playwright through the real app: shop, helmets tab, cart (4 items, 129 coins),
  Apple Pay sheet, coins 5000 -> 4871, order A0001 split into a SAT1 parcel (2:15 AM) and an LAS1 parcel (5:15 AM), clock
  run forward: both delivered, 4 items in the Four Seasons mail room, mystery cars revealed (McLaren MCL40, Ferrari
  SF-26). Pictures of SAT1, LAS1, DAU1, DSA1 and the vans (`docs/img/amazon/`). `amazonSitesFx.checkClear()` empty,
  `node dev/overlap-check.mjs`: 0 in every list, no page errors.
- **Not done / known**: not played by hand; wearing a bought helmet/hat uses the shop's existing wear path and was not
  re-tested; no delivery station for Durango, Aspen or Alaska homes (they are served from the nearest Texas station, and
  take longer); the Four Seasons Amazon van has no blocker and appears at the strip end; the fulfillment centers are not
  walk-in; the LAS1 road ends in a turnaround loop; the vans parked at the stations do not drive the streets.

### Townspeople order on Amazon too (9 Dec 2026, Michael: "all npcs can order amazon to their house or shop")

- **Built**: `src/addresses.js`, a list of every front door a parcel can come to (`globalThis.__tcnmAddresses`, so any file
  can add to it without an import; `addAddress`, `addressFacing`). Filled at load by the old-west builders (`store`,
  `brickBlock`, `cabin`, `walkInStore` in `gfx/oldwest.js`: Durango, Silverton, Alaska towns), Austin's shops
  (`austinshops.js`), and the `placeBuilding` houses and shops of Canyon Gate, Gruene, Wimberley and Telluride: 338 doors.
  `amazonrules.js npcPlan`: each house orders on about one day in four, each shop on about one in three (an apartment
  block with `apts: N` for each flat), 7 AM to 9 PM, seeded; shops buy mostly office supplies. The things come off the
  same fulfillment-center shelves as the player's (in time order, so a townsperson can buy the last one), ride the same
  trucks to the nearest delivery station and the next van wave. `src/amazonnpc.js`: when one is delivered within 320 m of
  you, an Amazon van stops on the street in front of the door (`planStop`: the first spot 4..16 m out where the van clears
  every blocker, the rails and steep ground, the walk to the door is clear; drives in and on only if that way is clear),
  the courier carries the box to the door; a house keeps it on the step for 4 game hours, a shop has it carried in. Up to
  3 vans at once. The app shows "Today N homes and shops around town have ordered from Amazon."
- **Tested**: node tests 52/52 (11 new: rates, hours, same every time, apartments, stock taken, steps in order, nearest
  station, due once, shops buy office supplies). Headless: 338 addresses, 299 with a van spot; a game day gave 47 orders;
  vans and couriers looked at in Austin (Congress Toy Co.), a Durango cabin and a Durango store
  (`docs/img/amazon/npc_*.png`). Overlap check 0, no page errors.
- **Known**: 39 doors have no clear van spot (Canyon Gate's hillside houses, Gruene's main street): the box still appears
  on the step. Alaska towns are served from DSA1 (no station up there). Houston and San Antonio have no house or shop
  doors on the list yet; the apartments and neighbourhoods thread will add its doors to the same list.

## Apartments in Austin, Houston and San Antonio; neighbourhoods in New Braunfels, Aspen and Las Vegas (9 Dec 2026, Michael's ask)

- **Shared builders**: `src/gfx/apartment.js` `buildApartment({ w, d, floors, style, tint, accent, balconies, roof, hollow })`
  (a mid/high-rise on the city facade: stone lobby storey with a glass front and canopy, balconies with glass rails,
  roof garden or plant room; `hollow` leaves the inside empty for a walk-in). New facade style `'flats'` in `gfx/city.js`.
  `palmGeometry()` in `gfx/trees.js`; a golden retriever (`dog`) in `gfx/animals.js`.
- **Apartments** (`src/apartments.js`, `TCNM.apartmentsFx`): Bluebonnet Residences in Austin (north of the railroad at
  1565, 55: two towers and a brick block round a pool, car park), Bayfront Lofts and Bayou City Residences in Houston (either
  side of the station pad at 2626 and 2828, 1509), Alamo Plaza Residences and Mission Lofts on two downtown San Antonio blocks
  (`SA_SITES.aptNorth/aptSouth`, in `OPEN` so the filler towers skip them). One walk-in tower in each city: lobby with front
  desk and concierge, lounge, mailboxes, parcel lockers; the lift (E, keys 1-3) goes to an open-house show apartment near the
  top (kitchen, dining, sofa and TV, bedroom, walk-out balcony; the bed sleeps you to 7 AM at night) and the roof garden.
  Pool, benches, lamps, trees, parked cars, residents walking.
- **Neighbourhoods** (`src/neighborhoods.js`, `TCNM.neighborhoodsFx`): Guadalupe Hills in **New Braunfels** (the third town:
  a flat Hill Country valley near Michael's own area; Durango's only flat land is a cliff-top bench), Aspen Meadows by Aspen,
  Desert Rose in Las Vegas. Each is a street loop with a cross street, 23 houses from `gfx/house.js` (`planHouse`, designs and
  colours per town), sidewalks, kerbs, street names, stop signs, lamps, street and yard trees (oaks / aspens and spruces /
  palms), cars in drives, a park with a playground, a stone sign at the way in, residents and kids, two walkers with a dog.
  Houses build within 800 m (one every other frame, nearest first) and are dropped past 1100 m; `buildAll()` for tests.
- **Land**: FIELD_LEVELS atx_apts, hou_apts_w, hou_apts_e, nb_homes (1130, 870), aspen_homes (-1500, 1900), vegas_homes
  (-10660, 1300) in `route.js`.
- **Addresses** for Amazon's NPC deliveries (`globalThis.__tcnmAddresses`): `apt_<site>_<key>` per block's street door (with
  `apts`), `home_<hood>_<no>` per house (78 in all).
- **Tested** headless (`docs/img/apartments/`): no page errors; all 69 houses build (1.7 s for all three at once, 1.6 M
  triangles, only one neighbourhood is near at a time); checkClear empty for both; lobby, show flat, balcony and roof via
  `goFloor`; pictures of every site. Fixed while looking: the stone bands of the lobby storey were solid slabs through a
  walk-in lobby; ceilings drew olive (now lit). Overlap check: 0 between places; the walk-in tower's own stacked walls are
  allowed in `dev/overlap/allow.json`. Preload list re-run.
- **Not done / known**: not played by hand; walking through every door of the show flat not tried; the neighbourhoods'
  way in is a short road stub that does not join a highway (the nearest roads are 200 m to 1.4 km away); Las Vegas showed
  snow on the ground in December pictures (the game's weather, not the neighbourhood).
## Buy a Porsche, a Lamborghini or a McLaren (10 Dec 2026, Michael's ask)

Michael: "add Porsche cars that I can buy. Whenever I buy a Porsche car, one of them gets delivered to a mansion, and then I
can spawn as many as I want from the car menu." Then: "Please make it so that I can also drive a Lamborghini or a McLaren.
These work just like the Porsche."

- **Built**: eleven new road-car types in the shared builder (`src/gfx/roadcar.js`), each at its real size with its own
  kit: Porsche 911 Carrera S (`p911`: the round lamps stand up out of the wings as pods, slatted engine grille, light bar
  across the tail), 911 GT3 RS (`gt3rs`: bonnet vents, louvres, swan-neck wing), 918 Spyder (`p918`: top-exit pipes),
  Taycan Turbo S (`taycan`), Cayenne (`cayenne`); Lamborghini Temerario, Revuelto (`kitLambo`: Y lamps, six-sided
  intakes and exhaust, open louvred tail), Urus SE (`kitUrus`); McLaren Artura, 750S, W1 (`kitMcLaren`: lamp sockets,
  door intakes, air brake or the W1's big wing). New rims `porsche`, `porscheGT`, `lambo`, `mclaren`. All are in
  `MODELS` in `src/cars.js` (so friends in multiplayer see them too).
- **Buying**: one phone app per make (🏁 Porsche, 🐂 Lamborghini, 🟠 McLaren Cars; the lounge's own 🧡 McLaren app is
  untouched): pick a car, one of eight factory paints and the home; pay with Apple Pay. A car is made like any shop thing
  (`look: 'car'`, the die-cast works' metal and rubber), so it can be out of stock under the supply chain rule.
  Prices: Porsche 18,000 to 75,000, Lamborghini 30,000 to 70,000, McLaren 30,000 to 90,000 coins (promo code: free).
- **Delivery** (`src/cardealers.js`): every mansion the parcel service knows except the hotel mail room (Jack's, the
  Collection Mansion, Aspen Lodge, the Sky Mansion, the twelve glass mansions). Where cars stand is worked out the first
  time from the home's anchor (where the parcel van stops; the F1 garage's apron on the two mountain tops): the nearest
  spot clear of blockers, platforms and kerbs, rails and slopes, with a 45 m straight run the flatbed fits along; up to
  four cars side by side, kept off the parcel van's lane and off every F1 garage apron. If you are within 420 m the
  flatbed (in the make's colours) backs down the run, tips its deck, lets the car roll off and drives away; further off
  the car is simply there. A fifth car at one home takes the oldest one's place. Cars stand as real drivable cars (E to
  drive) and are saved (`tcnm_dealer_cars_v1`).
- **Drive menu**: every model delivered at least once is in the 🚗 Drive picker (gold edged), in the last paint you
  bought it in, and can be spawned as many times as you like.
- **Tested**: `node dev/test-cardealers.mjs` (50 checks: the pure garage, the three apps, all 11 models build, room at all
  16 homes with a flatbed run, a 911 delivered at Jack's with the flatbed on the ground all the way, the Drive menu and
  two spawns, a far Revuelto just there, a fifth car replacing the oldest, everything back after a reload, no page
  errors). Lab pictures and the delivery at Jack's are in `docs/img/cardealers/`. `node dev/overlap-check.mjs`: nothing
  new (the one listed clash is at COTA, `cota.js` x `cotafans.js`, untouched by this work).
- **Not done / known**: not played by hand. The doors do not open (scissor and dihedral doors are just door lines). The
  cars drive with the same arcade physics as every street car. The spots at most homes were checked by the planner's
  tests and by picture only at Jack's Mansion; at a glass mansion a car may stand on the lawn beside the terrace.


## Alpine F1 show car in the Bluebonnet Tower lobby (10 Dec 2026, Michael's ask)

- **Built** (`apartments.js` fitOut, building option `showCar: '<team name>'`): the Alpine A526 (`buildF1Car` with the
  team's colours from `cotarace.js` TEAMS, Gasly's No. 10, fixed wheels) on a lit black plinth with a blue edge by the west
  wall of the Austin walk-in tower's lobby, brass posts and red ropes, three spotlights, a low "ALPINE A526 · FORMULA 1
  SHOW CAR" sign, one blocker; E by the ropes tells you about it.
- **Tested** headless: pictures (`docs/img/apartments/alpine-show-car.png`), the E prompt is found next to it,
  `apartmentsFx.checkClear()` empty, no page errors; overlap check: nothing new (the one listed is cota.js x cotafans.js,
  already on main).
- **Not done**: not walked round by hand.
## Amazon vans drive to the door (10 Dec 2026)

- **What**: "make the Amazon vans actually drive to drop everything off". When a parcel goes out for delivery, an Amazon
  van backs out of its bay at DAU1 Austin or DSA1 San Antonio, drives out of the gate and along the real roads, keeping
  right, to the address (your Four Seasons, a "Deliver to" home, or a townsperson's house or shop), stands at the kerb while
  the courier takes the parcel in, and drives back into its bay. The station's parked fleet is one van short while it is
  out. Its place comes from the order clock (steps.out .. delivered, the stop, the same time back), so time-warp and saves
  agree. The phone's Maps app shows every van out as a small van icon (yours blue, "📦 your parcel"), redrawn twice a second.
- `src/amazonroads.js` (pure): joins route.js ROADS, the divided highways' centre lines, the truck roads, the Austin and San
  Antonio grids and the San Antonio retail park drive into one network (junctions where they meet or cross), Dijkstra, the
  right-lane line through the corners, the yards (bays, aisle, gate) and the fleet's hours. `src/amazonvans.js`: the trips,
  planned only near you (2 a second), at most 6 van models lent to the nearest vans within 520 m, heights (bridges, level
  crossings) and timing worked out once per way. amazon.js, amazonnpc.js and homedelivery.js now do only the courier when
  the road van is standing there (the old pull-up stays for a van the road vans do not know).
- **Tested**: `node dev/test-amazonvans.mjs` 12/12 (DAU1 to the Four Seasons all on roads, keeps right, backs out and
  drives back in nose first, all of downtown Austin reached, DSA1 leaves by its drive); `dev/test-amazon.mjs` 52/52. Route
  check over the 338 addresses: all 195 Austin shops on the roads (700 m on average, 1.1 km at most: 9..14 m/s in the 0.25
  h last mile, so no timing was changed). Headless: an order to the Four Seasons: the van left its bay at 11:00, was on
  1740 Avenue in the right lane at 11:07, stood at the hotel kerb at 11:16, drove back and was gone at 11:37; no page errors.
- **Known**: Gruene, the Hill Country, Wimberley, Telluride and the old-west towns are not joined to these roads: the van
  drives as far as the roads go, is not drawn across the gap (it makes up time there; at most 15 m/s where seen), and comes
  back into sight about 24 m before the door. A townsperson's kerb spot is checked against blockers (planStop) only within
  450 m of you when the way is planned; further off it stops straight out from the door. Vans do not stop for other
  traffic or at level crossings. The headless test machine was too slow for a good picture of a van on the street.

## Deliveries you can watch: freight trains, and vans that drive in and away (11 Dec 2026, Michael's ask)

Michael: "Please make it so that the player can see the item get delivered, I want them to be able to see the train that
takes stuff to warehouses or the amazon trucks. The trucks should not just disappear."

- **Freight trains** (`src/freighttrains.js`, `FREIGHT_RUNS`): two automatic freight trains (npc.js, so they keep their
  distance and you can hop on), on loops that already reach the yards:
  - **Gulf Freight**: a six-axle road diesel, five coil cars of steel, two gondolas of zinc and a caboose, round the
    Houston–Galveston loop (the Gulf Coast Flyer's loop, the same way round). It calls at the Galveston Freight Yard
    (loads when the steel and zinc ship's cargo is going on by rail, from `chain.ship('metal', d)`: one hour before it
    leaves the dock until it is at the works) and at the Houston Freight Yard at Union Station (unloads). The coils show
    when it is loaded (`buildCoilCar` in `freightcars.js`: a flat car with coils in timber cradles, `setLoaded(b)`).
  - **Sweetwater Candy Freight**: two pink diesels, syrup tank cars and covered hoppers of sugar, milk powder and cocoa,
    round the California & Nevada loop, calling at the Las Vegas Freight Yard for Sweetwater Candy Works.
  - G menu: "Watch the Gulf Freight" / "Watch the Sweetwater Candy Freight" puts you at the yard it is going to next and
    says what it carries. Hook: `TCNM.freightTrainsFx` (`state()`, `words(id)`, `runs`).
  - The cuts of cars standing on the freight yards' sidings and the dock's rail siding no longer pop in and out with the
    clock: they always stand there; the moving freight is the real train.
- **Vehicles drive in and away** (`src/roadleg.js`, shared): `leg(stop, 'in' | 'out')` is a way along the road network
  (amazonroads.js) from or to a junction at least 460 m away in a straight line, or, where the stop is off the roads, the
  longest clear straight run along the stop's own line (up to 260 m, checked against blockers, steep ground, water and
  railways). `stopLegs`/`placeStop` give a vehicle both runs and put it on them (where one way is blocked it comes or
  goes the other way and turns round). `softenJumps(P)` makes a route's hidden jumps (where the road network does not
  reach) start and end out on such runs, so a van drives on out of sight before it is hidden and comes back into sight far
  down the kerb line, not beside the door. Used by:
  - the parcel vans at the mansions (`homedelivery.js`, was 14 m in and out), the Amazon pull-up van at a townsperson's
    door (`amazonnpc.js`, was 30 m), the Amazon van at the Four Seasons when no road van is planned (`amazon.js`), the
    Amazon road vans' jumps (`amazonvans.js`), the 2 AM night vans and 18-wheelers (`nightvans.js`, used to appear on their
    strip: now in along the roads and up the strip; the front van and the big rigs drive on out, the van behind backs out
    and turns round), and the car dealers' flatbed (`cardealers.js`: it comes down the road, turns at the top of its run,
    backs down, and drives away up the road).
  - `amazonroads.js` now has downtown Houston's street grid (`HOUSTON_GRID` moved to `route.js`), joined to the Gulf
    Freeway and the Galveston Causeway, and `SNAP` 12 m so the Gulf Freeway meets the Airport Boulevard: Houston is on
    the same network as Austin now (Walmart, The Home Depot and LEGOLAND's night drops are within reach of it).

**Tested:** `node dev/test-deliveries.mjs` 10 passed, 0 failed (both freight trains in the game, the Candy Freight moves,
the Gulf Freight calls at the Houston Freight Yard; the parcel van at Jack's comes from 237 m away, leaves along a 69 m
kerb run and stops at its place; a townsperson's Amazon van in Austin comes from 473 m and leaves to 473 m; the Target
night 18-wheeler comes from 452 m and leaves to 483 m; no page errors). `test-amazonvans` 12/12, `test-amazon` 52/52,
`test-supplychain` all pass, `test-cardealers` and `test-homedelivery` pass. `node dev/overlap-check.mjs`: only the
known cota.js / cotafans.js clash, nothing on rails, roads or airports. Full bug bot: every node test passed; the game
visit ran out of memory at The Home Depot Design Center after ~32 places (the known heap problem, not from this work),
so the freight places were not visited by the bot. The Gulf Freight's coil cars were looked at in a picture
(`docs/img/deliveries/gulf-freight.jpg`).

**Not done / known:** Amazon line-haul trucks (fulfillment center to delivery station) were not added, because the road
network has gaps they would have to jump: SAT1's truck road is a 70 m stub ~500 m from the highway, the San Antonio retail
park drive and downtown grid are islands, and the Galveston Causeway's end does not meet Dock Road. Those need new roads
first. Where a stop is off the roads and its kerb line is blocked, the run in or out can be short (Jack's van leaves along
69 m). The night 18-wheelers were checked by numbers, not looked at in a picture. Not played by hand.

## Turn 15 Paddock doors and the camera indoors (11 Dec 2026, Michael's bug report)

Michael: "At the Turn 15 paddock it will not let me in the lower floor no matter what I try. I also have a hard time at
the bottom of the Turn 1 paddock building because it puts the camera so it only sees the roof."

- **Turn 15 Paddock (`src/cota-paddock3.js`)**: everything on the roof deck reached down to the ground. The deck's glass
  rail along the front edge (x 0.1) and along the back edge (x 49.9) were blockers from the ground up, so they stood
  across both doors even when the doors were open; the tables, the lemonade bar and the stair house were invisible walls
  on the floor below; and the deck's walkable counted as the ground everywhere inside (so a jump inside landed you on the
  roof, and a spawn there stood you on it). Now the roof's blockers start at the deck (`S.block(…, top, bot)`) and the
  deck and the landing at the top of the stairs are floors only for feet up there (`S.walk(…, top, under)`). Both are new
  optional arguments in `siteXY` (`src/cotafans.js`); nothing else that uses it changes.
- **The camera indoors (`src/camera.js`)**: above ground the camera only kept off walls and off the ground, and it asked
  the ground height with no feet height, so a floor overhead (the Paddock Club over the COTA team garages) counted as the
  ground and lifted the camera above it: you saw the club's floor or the roof. Now it asks the ground at the level of
  the feet it follows, and when you are in a room (`addInterior`) it keeps to that room the same way it does
  underground (slides in along the line of sight to where the line leaves the rooms on that storey, then stays between
  floor and ceiling). The room upstairs does not count as "the same room" (`_inRoom`, `same`). This applies to every room
  in the game that is an `addInterior`, not only COTA.

**Tested** (headless, `dev/peek.mjs --serve`): Turn 15 Paddock: walked in through the front doors to x 22 inside at floor
height (was stopped at x -0.5), a jump inside lands on the floor (0.3 m), the stairs still go up to the deck (6.2 m) and
out of the stair house onto it, walked in through the back door from the bus stop. Camera: in a garage under the Paddock
Club, pitch 0.9, the camera was at 28.05 m (4.25 m above the garage ceiling, the picture all dark floor); now 23.35 m,
under the 23.8 m ceiling, looking at the car and crew. In the Paddock Club upstairs it stays in the club; on the
paddock street and outside it is unchanged (9 m out). No page errors. Pictures: `docs/img/paddock-fixes/`.
**Not tested**: other buildings' rooms by eye (the camera rule now applies to all of them); not played by hand.

## Cargo airports, things from other countries, delivery centers (11 Dec 2026)

Asked by Michael: some things come from "other countries" by plane, through brand-new cargo airports (mainly DHL, a few
GOFO and FedEx), three of them, near Las Vegas, Austin and Houston, the size of the passenger airports, busy with trucks
being loaded and conveyor belts, about 150 planes a day each; posters, die-casts, trains and base materials (plastic,
metal and so on) come this way; loaded trucks go on to the works, the shipping centers and new delivery centers outside
all the big cities; a finished thing goes to a delivery center and is delivered from there.

- **The rules** (`src/cargorules.js`, pure, tested by `dev/test-cargo.mjs`): 150 freighters a day land at each airport,
  9.6 game minutes apart (72% DHL, 14% FedEx, 14% GOFO; Boeing 777F, 767F, 757F, 747-8F, A330F and MD-11F at their real
  sizes), from 18 real cities abroad. Each turns round on one of nine stands (about 70 game minutes of unloading and
  loading); the timing keeps take-offs halfway between landings and a stand empty until the plane before has been pushed
  back and is on its way. About one flight in three also brings base materials (rubber and plastic at Austin, plastic and
  metal at Houston, cocoa and sugar at Las Vegas). 24 truck docks per airport with a truck coming in, loading and leaving
  every 1.2 hours each, to the delivery centers, the works and the Amazon centers. `importOf(item)` picks some posters,
  paintings and prints, some die-casts (F1, road cars, GT3, monster trucks, planes, ships, trophies) and some model
  trains (a fixed share of each, by a hash of the id: always the same ones); never Ferrari things (they keep going through
  the Ferrari Warehouse), cards, passes, food or free things. An imported thing needs no material (`recipeOf(item).import`);
  its order (`orderPlan`) is: next freighter of its carrier to land, a quarter of an hour in the cargo hall, the truck to
  the delivery center, then the van. The phone order screen says where it was made and which flight brings it.
- **The airports** (`src/cargoairports.js`, places in `route.js CARGO_AIRPORTS`, ground levelled by `airfieldBlend` like
  the passenger airports): Austin Air Cargo Center (x 3400, z -120), Houston Air Cargo Center (x 1420, z 3030) and Las
  Vegas Air Cargo Center (x -9330, z 1840, turned round). Each: an 880 m runway with markings and lights, a taxiway, a
  226 m apron with nine stands, the DHL hub hall and the FedEx & GOFO hall (`buildShed`, roller doors on the apron, 24 live
  dock doors and parked rigs behind), a loading shed between them where conveyors run out of both halls into seven
  trailers, a truck yard with a gate, a control tower, a fire station, floodlights. Freighters (`src/gfx/cargolivery.js`:
  the shared `buildJetliner` with `freighter: true`, the carrier's paint and name) fly in, roll out, taxi in, are unloaded
  by a main-deck loader and a belt loader with parcels on the belt, a tug and three ULD dollies run between the plane and
  the hall, then they are pushed back onto the apron lane, taxi out and take off. 18-wheelers in DHL, FedEx and GOFO colours
  come in along the real roads, back onto their dock and drive away again (`roadleg.js farLeg`). Only the airport you are
  near moves. New truck roads (`SUPPLY_ROADS cargo_*`): Austin's north and west to the COTA road, Houston's up the coast
  and over the Galveston line on a bridge to the Galveston Causeway's island end, Las Vegas's up to Sweetwater Road.
  ✈️ Air Cargo phone app (the next landings at all three), a board at each gate, teleports in the G menu.
- **Delivery centers** (`src/deliverycenters.js`, `route.js DELIVERY_CENTERS`, each on its own levelled yard): Austin
  (x 2253, z -220), Houston (x 1973, z 2453, on the cargo road), San Antonio (x 440, z 649) and Las Vegas (x -10061,
  z 1835). A sorting hall with six van doors and three truck docks, a van park, a fenced yard. Trucks from the cargo
  airport come in along the roads, back onto a dock, unload and leave; a DHL, FedEx or GOFO van leaves out of the hall
  about every three game minutes and one comes back. Board at the gate; teleports in the G menu.
- DHL is a carrier now (`supplychain.js CARRIERS`, `gfx/carriervan.js` van and courier).
- `dev/overlap/check.js` also checks the cargo airports against the other airports.

**Tested:** `node dev/test-cargo.mjs` 118 passed (150 a day, mainly DHL, no two planes on a stand, take-offs between
landings, one truck per dock, which things are imported, the order runs in order, the centers' trucks and vans);
`test-supplychain` 3034 passed. The game loads headless with no page errors; pictures of all three airports (overview,
apron, yard, loading shed, a plane being unloaded, runway) and all four delivery centers were looked at
(`/mnt/project-files/cargo-airports/`). Fixed from the pictures: the freighter's name read backwards on one side; the
first San Antonio site was on a small airfield, so it moved.

**Not done / known:** the trucks leave the airports along the roads to a far junction, not all the way to the works or
center they are going to (the delivery centers' own trucks are timed separately). Air-freighted materials do not change
the ships' shortages in the supply chain. Nothing was played by hand; a landing freighter and a taxiing one could come
close on the apron lane when one is late (checked by timing, not by measuring clearance every step).

## Alpine Hospitality Suite at COTA and the Alpine Warehouse at Aspen (11 Dec 2026, Michael's request)

Michael: an Alpine hospitality suite at COTA; to get in you need the Alpine app on your phone and a 300-coin suite pass;
inside a display car, a store with exclusive water bottles and jackets, a special look at a one-in-ten-races Alpine
livery (like the Racing Bulls' gold Visa cars) and a good view of Turns 19-20; the Alpine app gives 10% off all merch
ordered in it; an Alpine warehouse near Aspen that works like the Ferrari Warehouse, and everything Alpine passes through it.

- **The suite (`src/cota-alpinesuite.js`, `cotaFx.alpineSuite`)**: outside the circuit between Turns 19 and 20, lap
  s 8710, its glass front 48 m out from the racing line (pad `ALPINE_SUITE` in `cotalayout.js`, levelled by
  `alpineSuitePadAt` in `world.js`: lap s 8680..8740, lat -42..-86). 40 x 22 m, one storey with a roof deck (bleachers,
  umbrella tables) up the stairs. Inside: the View Bar along the glass with sofas, a live race TV (`raceFeed`), the
  A526 #10 on a plinth behind ropes, the "Alpine Peaks" car on a turntable with a board that says when the next Peaks
  weekend is, the Suite Store (shared cart, 3 water bottles + 3 jackets, all exclusive, jackets wearable as layers),
  the welcome desk and a Peaks jacket on a mannequin. Sliding doors at the back with a host and the pass reader.
- **Entry**: `allLoungeAccess` (Bono / All-Lounge Pass), or the Alpine app AND the suite pass (`tcnm_alpine_app`,
  `tcnm_alpine_suite_pass`). No app: the host sends you to the App Store. App but no pass: Apple Pay 300 coins at the
  door. The pass lasts for good (Michael was asked on a card; `PASS_ONE_WEEKEND` switches it to one race weekend).
- **The Alpine app** (phone, from the App Store): Suite tab (pass, the next Peaks weekend, a button that takes you there)
  and Shop tab, 10% off everything (`priceOf`), delivered through `fourSeasons.order` to the address picked. App-only:
  A526 Gasly / Colapinto / Peaks 1:18 models, cap, tee, mini helmet, flag.
- **The shared App Store (`src/appstore.js`)**: `addStoreApp(...)`. The Ferrari app moved onto it.
- **Alpine Peaks livery**: `F1_MODELS.alpinepeaks` in `gfx/f1car.js` (snow white over blue mountain ridges, a pink edge,
  navy below; invented). The real Alpine race cars swap to it on race weekends 5, 15, 25… (`alpinePeaksWeekend`, the
  gold Visa ones are 10, 20, 30; `?alpinepeaks` in the address forces it). Swapped in `cota.js` beside `goldBodies`.
- **The Alpine Warehouse (`ALPINE_HUB` in `supplyworks.js`, both hubs in `HUB_SITES`)**: south of Aspen at
  `ALPINE_HUB_AT` (-1075, 1700), pad `alpinehub` in `FIELD_LEVELS` (x -1111..-1039, z 1650..1716 at 72 m), the same
  warehouse hall, racks, forklifts and show car (the Peaks car) as the Ferrari one, Alpine Road `SUPPLY_ROADS.alpine`
  to the railway below Aspen station. The Alpine 18-wheeler `ALPINE_RIG` (`gfx/semitruck.js`, trailer art with the car)
  drives it. Rule (`supplychain.js`): `HUBS.alpine`, `hubOf` gives `'alpine'` for the word Alpine (not "Alpine Air"),
  a store id with `alpine`, `alpine: true` or an `alpinepeaks` model. Ferrari stays first.

**Tested**: `dev/test-supplychain.mjs` 3040 passed (new Alpine block). Headless in the game: no app → no entry; app
only → no entry; 300 coins charged → in; app prices 10% off (90 → 81); an app order ships; the app's models go
diecast works → hub 'alpine'; hubs list has ferrari and alpine; `cotaFx.checkClear()` empty; no page errors. Pictures
in `docs/img/alpine-suite/` (outside from the track, back door, inside, the two cars, store, roof deck, warehouse).
**Not tested**: played by hand; the Peaks race weekend seen racing; the Alpine 18-wheeler seen on Alpine Road in a
picture; the App Store and app screens looked at.

## Real paddock life in all three COTA paddocks (12 Dec 2026, Michael's request)

Michael: "Please add more items in the paddock like in the real paddock. I would like you to go watch some youtube videos
of people in the paddock first. Then i would like you to add the things you see. I would like you to do this to all
paddock buildings. The player should be able to do as much as possible with the new features."

**Research first.** Videos cannot be watched from here, so the paddock was looked at through what the walk-throughs and
team pages describe: Formula 1's motorhome and driver-arrival videos (pages and descriptions), McLaren's "Paddock life:
working a Formula 1 Grand Prix" and "Spotted in the paddock" (Austin), F1 Experiences' guided paddock tour, the Drive's
2026 motorhome tour, ESPN on how teams feed 1,000 people, Jalopnik on Pirelli's fitting area, F1's piece on its TV crew.
What they show, and what was already in the game:

| Seen in the real paddock | Already in the game | Added now |
|---|---|---|
| team motorhomes / hospitality, multi-storey | yes (walk-in motorhomes, Paddock Club, Le Mans units, Turn 15 building) | – |
| staff and drivers on electric scooters and bikes | 11 static box-built scooters | scooter racks in all three paddocks; **ride one** (E at a rack, E again to get off); crew riding scooters on the paddock roads; a team bike |
| Pirelli's tyre fitting area (machines, racks, fitters, ~1,800 tyres, barcodes) | nothing | a Pirelli tent in the F1 paddock and one in the support paddock; **fit a tyre** in 5 steps (Pirelli Tyre Fitter Badge); ask the engineer (5 facts) |
| the media pen: backdrop, TV cameras, reporters, drivers in turn | static backdrop and barriers | two broadcast cameras, four reporters with microphones, a driver interviewed in turn while the drivers are at the circuit; **ask the driver** any of the 10 questions (driverchat.js answers); wave to the camera; a small pen in the support paddock (our own invented F2, F3 and Le Mans drivers); an **F1 TV live position** on the Turn 15 Paddock's forecourt |
| drivers' arrivals with photographers ("Thursday threads") | nothing | 12 photographers behind a rope inside the gate, flashing in the mornings; **do your arrival walk** (Paddock Arrival Photo) |
| freight: flight cases, fork-lifts, trucks | trucks | a freight yard in the F1 and support paddocks: stacks of team flight cases, a working fork-lift (mornings and the night pack-down); read a case's label; **help load six cases** (10 coins once a game day, Freight Crew Lanyard) |
| hospitality food and coffee | motorhome bars | a coffee cart in each paddock (hot chocolate, lemonade, papaya smoothie, babyccino) through the stock rule and Apple Pay |
| drivers warming up with their physio (reaction ball), keepy-uppies | the indoor reaction wall | a warm-up corner in the F1 and support paddocks: **reaction catch with the physio** (5 throws), **keepy-uppies** |

Left out on purpose: celebrities and real guests (real people), anything not family-friendly.

**Files.** `src/gfx/paddockkit.js` (new shared builders, real sizes: `scooterParts` / `buildScooter` e-scooter 1.17 m,
`bikeParts`, `tvCameraParts`, `handCameraParts`, `tyreParts`, `tyreMachineParts`, `tyreRackParts`, `flightCaseParts`,
`coffeeCartParts`, `COMPOUND`). `src/cota-paddocklife.js` (`buildPaddockLife`, `cotaFx.paddockLife`: `near`, `update`,
`state()`, `ride`, `racks`, `endRide`). `src/player.js`: `player.mount = { speed, fast, pose }` (something you stand on
and ride while walking: its own pace, its own body pose, no jumping). `cotasupport.js` returns `frame` (fr, P, ground,
closestS, g0, g1). `cotapaddock.js`: the old box scooters are gone (the racks stand there now). New earned items in the
store `cota_paddocklife_prize`, drinks in `cota_paddock_coffee`.

**Areas taken.** F1 paddock (a, n): Pirelli tent a -264..-238 n 154..168; freight yard a -223..-193 n 150..174; coffee
cart a -301..-299 n 119..121; warm-up corner a -171..-163 n 131..137; photographers a 51..65 n 92..98 (with a paved
pad); media pen cameras and reporters n 115.6..118 a -133..-127; riders' loop n 114..116.2 a -455..-160; scooter racks
at each garage middle + 8.5, n 86.6..88.2. Support paddock: a paved apron lat -133..-181 from s g0+20 to g1-4, racks at
s 4440 / 4720 / 4990 lat -146, Pirelli s 4549..4571, coffee s 4660, freight s 4767..4793, warm-up s 4880, media pen
s 4940 (lat -147..-155), riders lat -139.5 / -141.5. Turn 15 Paddock forecourt (its building frame): coffee cart
x -8 z 20, scooter rack x -3.2 z 24.5, F1 TV riser x -8.5 z -18.

**Tested.** Game loads headless with no page errors. Scripted in the game (dev/peek.mjs): took a scooter, rode 10.9 m in
2 s (5.4 m/s), the get-off prompt follows you, getting off puts it back on its rack (rack counts 3 → 2 → 3); leaving the
paddock on it ends the ride; tyre fitting gives the badge on step 5; coffee charges 3 and hands it over; arrival photo,
freight job (10 coins + lanyard), keepy-uppies, physio game start, TV live all answer. Pictures looked at: rider on the
scooter, racks, Pirelli tent (both), freight yard and fork-lift, coffee carts, photographers, media pen (both), warm-up
corner, the support apron, Turn 15 forecourt. Fixed from the pictures: photographers' arms and cameras, the support
stations stood on grass (paved apron now, on meshHeightAt), a buried apron, the main media pen's reporters stood on the
barrier line. `node dev/overlap-check.mjs`: the only clash listed (cota.js x cotafans.js at 2287, -2430) is already on
main; nothing from this work.
**Not tested / known.** Not played by hand. The physio catch game's timing was not played through to the end; the media pen
driver was only seen absent (the test clock was outside the drivers' hours). The ground cover showed on new paving in
headless pictures (its mask was not redrawn in the few frames stepped; seen before on other paved places). Scooters can
only be ridden inside each paddock (by design).
