# Trains: closer to the real thing, and four luxury expresses

Branch `claude/trains-realism-luxury-7f1f72`. Two parts: more real detail on every train through the
shared builders, and four new named luxury trains. Pictures are in `docs/trains-realism/`.

This file is the record for this work (it is not appended to `docs/OVERHAUL.md`, because other
sessions are writing there at the same time).

## Part 1. What was missing or wrong, kind by kind

Looked at in the model lab (`dev/lab.html?m=train&k=…`) against what the real type looks like.
"Fixed" means changed on this branch; "open" means still wrong.

| Kind (builder) | Missing or wrong | Now |
|---|---|---|
| Every car and engine (`couplerParts`) | Brake hoses stuck up and out instead of hanging from the angle cock; no glad hands; the uncoupling lever stopped short of the car side; no guard arm or knuckle pin on the coupler head | Fixed in `gfx/trainkit.js`, so every train gains it |
| Freight cars (`freightcars.js`) | Rode on a modern air-sprung, disc-braked passenger truck | Fixed: a three-piece freight truck (`addRealBogie(…, { style: 'freight' })`): cast side frames, the spring nest in the window, bolster ends, roller-bearing caps, brake beams and shoes. Open: no brake cylinder and levers under the floor of freight cars; no brake wheel chain |
| Wooden coaches, open-air cars (`woodcoach.js`) | Same modern truck, with brake discs, under an 1880s car | Fixed: the equalised truck of the steam age (`style: 'heritage'`): pedestal frame, journal boxes with lids, drop equaliser with coil springs, leaf-sprung swing bolster, clasp brakes. Open: no roof ventilators or lamp vents, no brake cylinder |
| Streamlined coaches, dome, observation (`superchief.js`) | The corridor connections were three flat bars that stopped 0.4 m short of the next car, so daylight showed between coaches; modern trucks; no brake gear under the floor | Fixed: pleated bellows with a face plate that meet in the gap (`diaphragmParts`), equalised trucks, brake cylinder with levers and pull rods (`brakeGearParts`, now part of `underbodyParts`). Open: the side is still a flat picture (no depth at the windows), nothing on the roof but ribs, cars are 12 m long (see "Size") |
| Steam engines (`buildSteamer`: 2-8-2, 4-4-0, 4-8-8-4, the streamlined 4-8-4, the three narrow-gauge classes) | Valve gear was three fixed bars. No return crank or eccentric rod. Bare cab (a black block). No class lamps, no number on the smokebox plate, no builder's plates, no feed pipes, injectors or check valves, no generator, no sand pipes, no cylinder cocks, no door bar or hinges | Fixed: Walschaerts gear that moves in time with the wheels (below); fire door with the fire showing, three gauges, throttle, water glass, brake stand, two seats, arm rests and grab rails in the cab; class lamps; the number on the plate; brass builder's plates; copper feed pipes, injectors and check valves; turbo-generator; sand pipes; drain cocks; door bar and hinge straps; whistle bell and lever; bell clapper. The 1869 4-4-0 keeps no outside gear (`gear: false`), as the real ones had it between the frames. Open: the firebox is still a plain box, no brake rigging between the drivers beyond the shoes, the bell does not swing, the headlight and lamps glow by day as well as by night (see "Lamps") |
| Tenders (`buildSteamTender`) | Modern trucks; nothing under the floor; no lamps on the back | Fixed: equalised trucks, brake gear, handrails, red marker lamps, rear steps, tool box. `buffers: true` for the European engines |
| Hood diesels, centre-cab, cab units, Genesis, Charger (`roaddiesel.js`, `centercab.js`, `superchief.js`, `genesis.js`, `charger.js`) | Gain the coupler and hose fixes only | Open, on purpose: these files change on `main` several times a day, so nothing else was touched. Still missing: number boards that light at night, ditch lights, a cab seen from outside |
| High-speed set (`gfx/speedtrain.js`) | Not changed | Open. It has a pantograph already |
| Superliner (`superliner.js`) | Not changed (it has its own rubber diaphragm and modern trucks, which are right for it) | Open: nothing found wrong enough to change |

Pictures: `steam-before-after.jpg`, `streamliner-before-after.jpg`, `woodcoach-before-after.jpg`,
`freight-trucks-after.jpg`, `valve-gear-five-angles.jpg`, `existing-trains-after.jpg`.

### The valve gear

`addValveGear` in `steamer.js`. The return crank is fixed to the main driving wheel, so it turns with it.
The eccentric rod is an ordinary entry in the engine's `rods` list, moved by `train.js` exactly like a main
rod (no change to `train.js`). The expansion link, radius rod, combination lever and union link follow two
moving points (the eccentric rod's front end and the crosshead) each time the link is drawn
(`onBeforeRender`), so they are one frame behind the wheels, which cannot be seen. Checked in the lab at
five wheel angles (`&spin=<radians>`): the link rocks, the lever swings with the crosshead.

### Size

Rule 1 says a coach is about 2.9 m wide and 3.9 m tall. The game's older coaches are 2.6 m wide, 3.7 m
tall and 12 m long (a real one is 23 to 26 m): the whole game is shortened along the track, and the
platforms, sidings and yards are sized for that. That was left alone. The new luxury cars are the right
width and height (2.84 m, 3.96 m) and 15 m long, so they are still short, like everything else.

### Lamps

Headlights, class lamps, marker lamps, table lamps and ceiling lamps are painted in the lamp colour the
train shader already makes glow, and the inside of a car glows with its own colour, so trains are lit
at night. They also glow by day: one number in the shader sets the glow, and switching it with the sky
belongs to `src/gfx/three-shim.js` and `src/gfx/materials.js`, which another session owns. Not done here.

## Part 2. The new shared builder and the four trains

**`src/gfx/grandcar.js`: `buildGrandCar(o)`.** One builder for the cars of the great expresses: a painted
side (two colours, gold lining, letterboard, the car's name, the crest), a turned roof with ventilators (or
a smooth arc, or glass running up into the roof), vestibule ends with bellows, buffers and screw coupling or
a knuckle, steam-age trucks, truss rods, brake gear and battery boxes, and a furnished inside you walk
through like any other car (`interior`): `kind` is `sleeper` (berths made up, reading lamps), `diner`
(tables laid for four and for two, a lamp on each, the pantry), `bar` (bar, stools, bottles, a piano,
armchairs), `parlour` (an armchair at every window, lamp tables), `kitchen`, `baggage` (trunks, the guard's
desk), `observation` (with `tail: 'round'`) and `panorama`. Window reveals and curtains give the glazing
depth. The furniture is its own mesh and is not drawn when the car is more than 75 m from the camera.

`crest: 'wl'` and `crest: 'pullman'` draw simplified versions of the two real companies' crests; the default is
a lone star in a laurel ring (`drawCrest`).

**New options on `buildSteamer`:** `euro: { beam, lamps, deflectors }` (side buffers, screw coupling, lamps
on a red buffer beam, smoke deflectors, no pilot), `bell: false`, `headlight: 'none'`, `gear: false`,
`shroud.fin` (one headlight under a crest, for the art-deco engine).
**New in `gfx/trainkit.js`:** `diaphragmParts`, `brakeGearParts`, `roofVentParts`, `markerLampParts`,
`bufferParts`, `screwCouplingParts`, and the `style` option of `addRealBogie`.

The trains are in `src/luxury.js` (`LUXURY_ROSTER`, spread into `ROSTER` in `src/main.js`: one import line
and one roster line).

| Train (roster id) | What it is | Consist | Cruise / top (m/s) |
|---|---|---|---|
| **Orient Express** (`orientexpress`) | The 1920s sleeping-car express, Paris to Constantinople | French 4-6-2 "231" in chocolate brown with smoke deflectors, side buffers and lamps on a red beam; tender; fourgon (baggage van); sleeping car; dining car; Pullman bar car with a piano; sleeping car. Night blue with gold lining and the company's full name on the letterboard (COMPAGNIE INTERNATIONALE DES WAGONS-LITS ET DES GRANDS EXPRESS EUROPÉENS), VOITURE-LITS / VOITURE-RESTAURANT / VOITURE-SALON PULLMAN below, the WL crest; the dining and bar cars blue and cream | 19 / 24 |
| **Golden Arrow** (`goldenarrow`) | The all-Pullman boat train, London to Dover | Southern Railway 4-6-0 No. 850 in lined olive green, SOUTHERN on the tender; brake car No 208; Pullman cars CYGNUS, PHOENIX (with kitchen), PERSEUS, MINERVA. Umber and cream, PULLMAN on the letterboard, the crest, matchboard lower panels, oval lavatory windows | 18 / 23 |
| **20th Century Limited** (`century20`) | New York Central's flyer as streamlined in 1938 | Shrouded 4-6-4 Hudson No. 5450 with the crest over one headlight and disc drivers, NEW YORK CENTRAL on the tender; baggage car; sleeping car IMPERIAL HIGHLANDS; dining car; lounge CENTURY CLUB; round-end observation car MANHATTAN ISLAND. Two greys with blue-edged silver stripes, fluted below the windows, skirts | 23 / 28 |
| **Glacier Express** (`glacierexpress`) | The slow scenic train over the Swiss passes | Red electric engine with a pantograph (`buildSpeedElectric`), three panorama cars and a panorama bar car with glass up into the roof, lettered GLACIER EXPRESS. Red and pearl | 14 / 18 |

**Names and paint.** The brief first asked for the game's own names and crest; while this was being built the
owner lifted that rule (`AGENTS.md`, PR 1) and asked for the real trains, so the four were renamed and
relettered. What is real: the names, the company lettering, the colours, the car names and engine numbers.
What is only close: the two crests are simplified drawings (a crowned WL monogram in an oval between two
rearing shapes; a quartered shield with crest, supporters and scroll), not copies of the artwork; the lettering
is in Georgia, not the companies' own letter forms; the Glacier Express has no company logo.

**Not like the real thing, on purpose or for lack of support:**
- The sleeping cars have berths either side of a middle aisle. A real Wagons-Lits car has a corridor
  down one side; the game's walk-in cars only support a middle aisle.
- The Glacier Express engine is the game's modern electric engine, not a Swiss metre-gauge engine, and the
  train runs on the game's one gauge.
- The Golden Arrow's Pullmans carry the names of the 1951 cars behind a 1920s engine.
- European trains show buffers and screw couplings; the game couples them like any other.
- All cars are 15 m long (a real one is 20 to 26 m), like everything else in the game.

Pictures: `orient-*.jpg`, `arrow-*.jpg`, `century-*.jpg`, `glacier-*.jpg` (lab), and `game-*.jpg` (in the game).

## Checks

All run on this Mac in headless Chrome (Metal), the model lab with `--screenshot`, the game driven
through the DevTools protocol (`TCNM.step()`, a fixed time step). Other sessions were running games on
the same machine, so frame times moved about from run to run.

**`node --check`:** every changed file passes (`gfx/trainkit.js`, `gfx/grandcar.js`, `luxury.js`, `steamer.js`,
`superchief.js`, `woodcoach.js`, `freightcars.js`, `main.js`, `player.js`, `items.js`, `dsops.js`, `dev/lab.js`).

**Model lab pictures** (side, front, three-quarter, top, inside; in `docs/trains-realism/`): all four new trains
(`orient-*`, `arrow-*`, `century-*`, `glacier-*`), and the changed builders before and after.

**Every roster train still builds:** all 310 entries of `TCNM.ROSTER` built in the game, 1,326 cars, 73 with rods,
no failure, console clean.

**Triangles per vehicle (lab), existing builders, before -> after:**

| | before | after |
|---|---|---|
| 2-8-2 steam engine | 10,288 | 12,534 |
| its tender | 12,228 | 9,220 |
| wooden coach | 13,572 | 10,392 |
| streamlined coach | 13,618 | 10,694 |
| round-end observation | 15,570 | 12,374 |
| cab-unit diesel | 19,020 | 19,324 |
| heavy road diesel | 24,942 | 25,246 |
| box car / tank car / caboose | 12,978 / 14,460 / 12,668 | 9,410 / 10,892 / 9,100 |
| Superliner | 14,618 | 14,922 |

Cars got lighter because the older trucks use a wheelset without brake discs (1,200 triangles, was about
2,100) and share one frame mesh per truck type. Steam engines got heavier by the valve gear and fittings.
In the game the whole Bluebonnet Limited went from 65,266 (`main`) to 54,972 triangles (before its snack car was added), the TCNM Freight from
85,868 to 68,332.

**Triangles, new trains** (near / with the furniture hidden beyond 75 m):

| Train | vehicles | near | far | per four vehicles (near) |
|---|---|---|---|---|
| Orient Express | 7 | 109,116 | 91,848 | 62,400 |
| Golden Arrow | 7 | 103,396 | 89,860 | 59,100 |
| 20th Century Limited | 7 | 107,812 | 91,296 | 61,600 |
| Glacier Express | 5 | 82,520 | 73,592 | 66,000 |

So a four-vehicle cut is about 60,000, the figure in the rule book, but the trains are seven long, so a whole
one is about 105,000 when all of it is near the camera. A furnished car is 16,000 to 19,000 triangles near
(about 5,000 of that is furniture), 11,000 to 15,000 far.

**Frame time** (game, 1600 x 800, the train filling the view, average of 40 to 60 frames, three runs):
new trains 9 to 25 ms (Orient Express 19 to 25, Golden Arrow 13 to 18, 20th Century 13 to 19, Glacier 9 to 19);
existing trains on this branch 14 to 20 ms (Bluebonnet 15 to 20, TCNM Freight 14 to 19); the same two on `main`
28 and 18 ms. The spread between runs is as large as any difference between trains, so the honest reading is
"no slower than what is there", not a measured gain.

**In the game, each new train** (spawned from the menu's own `spawnConsist` at Bandera Junction):

| | Orient Express | Golden Arrow | 20th Century | Glacier Express |
|---|---|---|---|---|
| spawned, length | 7 vehicles, 102 m | 7, 100.5 m | 7, 103.8 m | 5, 76.5 m |
| couple a car on, take it off | 8 then 7, length back | same | same | 6 then 5 |
| driven from the cab, notch 8 for 40 s | 8.3 m/s, 223 m, wheels 37 turns, rods moving | 8.3 m/s | 9.6 m/s | 9.6 m/s |
| under the autopilot, 180 s | reached 16.1 m/s (cruise 19), stopped at 2 stations | reached 18 (cruise 18), 1 stop | reached 23 (cruise 23), 1 stop | reached 14 (cruise 14), 1 stop |
| pictures | platform, car, three-quarter, cab, passing, by day; cab, platform, car, passing by night (`game-*.jpg`) | same | same | same |
| console | clean | clean | clean | clean |

**Found and fixed on the way:** the steam cab view was completely black on `main` (the camera stands behind
the firebox back, which filled the view; `game-steam-cab-before.jpg`). The firebox back inside the cab is now
low enough to see over, with the gauges on it (`game-steam-cab-after.jpg`). This changes every steam engine's cab view.

**Not tested, or not right:**
- Nothing was looked at on a real screen by a person; all pictures are from the headless browser.
- Braking was not measured: setting `train.brake` by hand in drive mode is overwritten by the game's key
  handling, so the "stops" above are the autopilot's station stops only.
- The Orient Express reached 16 of its 19 m/s cruise in the 180 s watched (it had two station stops); it was not
  followed for longer.
- Spawning at other stations, on the eastbound track, saving and loading a game with these trains, multiplayer,
  and "Build Your Train" recolouring (the painted sides cannot be recoloured, as on the other painted cars).
- Walking through the new cars was checked only in lab pictures from inside, not by walking in the game.
- The frame time of the existing trains before and after was measured on two trains only.
- Memory: a new train draws about 10 MB of side pictures per car type the first time it is built (five types a
  train). The heap after spawning all four was 1.3 GB in the test browser; the loading peak was not measured.
- The lamps glow by day as well as by night (see "Lamps").


## Part 3. Old coaches and the Durango & Silverton (added by the owner during the work)

### Walking the train across the end platforms

`src/woodcoach.js`. The end door of a wooden coach now stands open (the door is swung back inside), and the
car's walk-in area runs out through the doorway, over the platform and onto a drop plate above the coupler
that meets the next car's. `interior.gangway` is true, so the game's own car-to-car step (`switchCar`) carries
you over. `interior.halfWAt(z)` gives the room to each side at each point: 0.28 m in the aisle, 0.24 m in the
doorway, about 1 m on the platform (you can stand at the rail), 0.3 m on the plate; the player is kept inside
that, so there is no falling off. A chain hangs down each side of the plate and across the top of each set
of steps. The open-air car got a gateway in each end wall, plates and chains, and is walk-through too.

This uses the game's inside-a-car walking (the player rides in the car's own frame, so curves, grades and
speed need nothing extra), not the roof decks in `world.js` that the request pointed at: those work in world
space and would have needed the platform floors added to them and the player carried along. Shared files
changed: **one line in `src/player.js`** (`halfWAt`), nothing in `world.js`.

The parked Hamilton car at Lamy is the same builder, so its end doors are open now too.

Not done: the engine and tender have no walkway (walking forward from the first coach says so); at the last
car you can stand on the drop plate with nothing beyond it; the round-end observation car of the
streamlined trains has no open platform and was left alone; no gate to open or close.

### Concession car

`buildWoodCoach({ kind: 'snack' })`: a counter down one side with a brass rail, the serving hatch's posts and
header, two shelves of bottles, boxes, cups and pies behind it, a popcorn machine, a jar, pie plates and a till
on the counter, three hanging lamps, a standing ledge with four stools across the aisle, a menu board, a few
coach seats at each end, CONCESSION CAR on the letterboard; walk-through from platform to platform.
`buildSnackCar`, `buildOldSnackCar`, `buildDSSnackCar`.

Standing at the counter, **F** gives a box of popcorn (new item `snack_popcorn` in `src/items.js`, three lines in
`src/main.js`); it goes into the backpack and the hand like the other items. The prompt line says so.

Where one runs: every D&S passenger train (in the middle of its coaches), and these menu trains: Bluebonnet
Limited, the heritage steam train of three coaches, the Durango train, the Jupiter train, the old-west train of
three old coaches. Not changed: the many themed and timetable trains that mix one or two of these coaches
with other cars (their lengths are tied to sidings and stops), and the museum's display train.

### Longer D&S trains

"The diesel steam train in Durango" was read as the D&S passenger trains, diesel and steam.

| Train | before | after |
|---|---|---|
| Steam train (No. 481) | engine, tender, 4 cars: 68 m | engine, tender, 7 cars (5 coaches, concession car, open-air car): **104 m** |
| Diesel train (Diesel 101) | engine, 2 coaches: 38 m | engine, 3 cars: **50 m** |
| Early train (Diesel 103) | engine, 2 coaches: 38 m | engine, 3 cars: **50 m** |
| Second steam train / night special | engine, tender, 3 coaches: 56 m | same length, the middle car is now the concession car |

What sets the limit (measured in the game), and why not ten cars:
- **The tail of the Silverton wye is 135 m.** A whole train stands on it to turn, so the most is an engine,
  tender and 8 cars (116 m). Ten cars need a tail of about 165 m.
- **The yard lead at Durango** holds the three made-up trains nose to tail between its foot (28 m from the
  switch) and the yard switches (253 m). With 7 + 3 + 3 cars they now stand 7 m apart (104 + 50 + 56 m), where
  they stood 19 m apart. The diesel and second steam trains' standing places moved (115 -> 139 m, 170 -> 196 m).
- **Yard track 5** (Diesel 103's) runs clear of track 4 for only 52 m; engine plus three coaches takes 53.5 m,
  so the last coach stands 1.7 m into where the tracks begin to draw together. In the run nothing came
  nearer than 5 m to another train.
- The passing tracks (231 m), Silverton's street tracks (153 to 200 m) and yard tracks 2 to 4 (90 to 167 m
  clear) have room to spare. The Durango platform is 70 m, so the steam train overhangs it at both ends.

To go to ten cars: lengthen the wye tail to about 165 m and the lead by about 40 m (or keep only two trains
made up on it). Neither was done; the yard was not rebuilt.

One change to the dispatcher besides the numbers: an engine coming out to stand on the lead now stops 4 m
short of the train ahead instead of 12 m (`drive(…, { gap: 4 })` in `makeUp`). Without it the engines were
held and had to be let by (two rescues on the first day).

### Checks for Part 3

- **The railroad run fast for four and a half game days (36,000 s), on `main` and on this branch, the sky
  moving with it:** on this branch no train held, no rescue, no warning, no car put somewhere it had not
  rolled to (checked every quarter second), nothing nearer than 4.98 m to another train (4.82 m on `main`),
  and each day began within 40 s of the same moment as on `main` (7,923 / 15,423 / 23,103 / 30,583 s).
- **Ridden in the game:** boarded the steam train with E at the Durango platform (9 vehicles, 104 m), let
  it leave, then held W: coach 1, platform, plate, coach 2 … concession car … to the far end of the open-air
  car at the back, in one go, while the train went from 6 to 11.5 m/s up a 1 % grade round a bend. Stopped at
  the counter, pressed F, the popcorn was saved as the held item. By night walked back forward to the counter
  and out onto a platform as the train slowed into Rockwood. Console clean. Pictures: `ds-walk-*.jpg`.
- Lab pictures of the open doorway, the platforms and the counter: `ds-*-lab.jpg`, `ds-snack-car-outside.jpg`.
- All 310 roster trains were built before the snack cars went into five of them; those five were not built
  again in that check (the D&S and lab runs built every car type involved).
- **Not tested:** the diesel trains ridden (same cars); the second steam train's day; walking on a sharp
  curve (the bend under the walk was 3.3 degrees over the train); stepping off from a platform with E while
  moving; touch controls; the popcorn looked at in the hand; the yard looked at in a picture with the longer
  trains standing in it; a saved game from before the change loading with the longer trains.

## Part 4. Ten-car Durango & Silverton trains (track lengthened)

Branch `claude/ds-ten-cars`. Every D&S passenger train is now ten cars: nine coaches with the concession car among
them (the steam train's last car is the open-air one). Steam train 140 m (was 104), diesel trains 134 m (was 50).

### What limited a ten-car train, and what was done

| Limit | Before | Needed | Now | How |
|---|---|---|---|---|
| Durango yard lead (three made-up trains stand on it nose to tail, short of the yard switches) | 303 m long, 225 m usable | 140 + 134 + 140 m and two gaps: 424 m usable | 515 m long, 425 m usable | the loop switch moved 220 m up the line (`SWITCH_BACK` 300 -> 520 in `src/dsrail.js`) |
| Yard tracks' clear stretches (track 1 to 5) | 206 / 167 / 129 / 90 / 52 m | 119 m for a set of ten cars, 138 m with its diesel, 170 m on track 3 with the repair train | 394 / 345 / 297 / 248 / 200 m | they lie between the loop's two legs, so they grew with the lead |
| Durango platform | 70 m | 140 m | 150 m | `PLAT_OUT` 132 -> 202, platform model 150 m (`src/dstowns.js`) |
| Tail of the Silverton wye (a whole train stands on it to turn) | 135 m | 148 m | 175 m | `TAIL` in `src/dsrail.js`; open ground, trees only |
| Silverton street tracks (a train stands at the far end; its head must clear the turnouts to tracks 2 and 3) | 200 m (track 3: 153 m) | 244 m | 250 m (track 3: 203 m) | `STREET` in `src/dsrail.js` |
| Passing tracks at Rockwood, Cascade, Needleton | 231 m | 140 m train | unchanged | they were long enough; the halts were not touched |
| Halt platforms | 36 m | - | unchanged | flag stops, as on the real line; the train overhangs them |

### Why the switch moved rather than the loop

The turning loop cannot grow where it stands: another railway runs 28 m east of the loop's circle, and the depot
and town began right at the switch on the west. But the depot, the platform, the town with its bus loop, the
track cars' spur and turntable, the engine house and the yard buildings are all laid out from the switch, so moving
the switch up the line carried the whole station and town 220 m (and a further 35 m for the longer platform) up
the valley onto open ground, and left the room behind for the longer lead and yard. Nothing was run through a
building.

**Moved or adjusted** (all in the wake of the two constants):
- Durango depot, platform, town, bus loop, track-car spur and turntable: 255 m up the line (laid out from the switch).
- Engine house, water tank, coal, sand house, yard office: 220 m west with the switch.
- The loop and yard are level at the height of the line at the switch, which is now 47.1 (was 45.8), so the whole
  yard is 1.3 m higher. Ground pads in `src/route.js`: the loop, legs and yard pads raised to 47.1, four added
  under the engine house side, the depot and town pads moved to the new site (heights following the rail), the
  turntable pad moved.
- The mountain road from Eagle Pass (the driverless bus) ended behind the old depot. It now carries on beside the
  yard's arriving leg to the foot of Main Avenue at the new depot; its second hand-set point moved 21 m out so it no
  longer runs on the arriving leg, and its heights follow the raised yard (`via` in `src/main.js`, one line).
- Silverton: the street, its buildings and the whole town are laid out from the end of the street tracks, so they
  moved 50 m up the valley with the longer tracks.

### The dispatcher

`src/dsops.js`: the four sets of coaches are ten each; the standing places on the lead are 40 m (was 28: the two
legs are closer together near the switch than they were, so the first train stands further up), 185 m and 324 m.
Nothing in `grant`, `holdUp` or `holdDown` was changed.

### Checks

- `node --check`: `dsrail.js`, `dsops.js`, `dstowns.js`, `route.js`, `main.js`, `woodcoach.js`.
- **The railroad run fast for four and a half game days (36,000 s), the sky moving with it:** no train held, no
  rescue, no warning, no car put somewhere it had not rolled to (checked every quarter second), nothing nearer than
  4.0 m to another train. Days began at 8,883 / 15,843 / 22,883 / 30,563 s; on `main` they began at 7,943 / 15,443 /
  23,123 / 30,623 s: the first night runs 15 minutes late (the special and the early train both ran) and the
  next nights make it up, as the dispatcher is written to do. Meets still happen: in the timeline (one line every
  ten minutes) a train stands in a passing track in 6 lines of 60, among them the early train held in the Rockwood
  passing track while the morning's trains go up past it, and the steam train passing the Silverton train at
  Rockwood and Cascade.
- The first try, before the Silverton streets were lengthened, had one rescue: the freight engine held behind a
  ten-car train whose head stood on the turnout to street track 3. That is what the longer street tracks fix.
- **Looked at in the game** (`ds10-*.jpg`): the Durango yard from above by day and night and from the side; the
  platform at platform height by day and night with the ten-car train; the train from above; the depot with the
  road end; a meet at Rockwood from above and from the side; Silverton from above and down the street. Console
  clean in every run.
- **Walked the ten-car train while it ran** (boarded with E at the platform, held W): coach 1 through every end
  platform and drop plate to the open-air car at the back, ten cars, the train doing 6 to 11.5 m/s; popcorn at the
  counter (car 6); back again by night. Pictures `ds10-walk-*.jpg`.
- **Every roster train still builds:** 310 entries, 1,331 cars, no failure.
- **Frame time at Durango station**, the steam train loading at the platform, camera at platform height beside the
  engine (average of 60 frames, headless Chrome): `main` 17.0 ms by day, 10.6 ms by night; this branch 17.3 ms by
  day, 11.5 ms by night. The train went from 95,954 to 128,426 triangles.
- **Memory:** identical wooden coaches now share one set of merged meshes (`woodcoach.js`), so the 27 extra
  coaches add no body geometry of their own. Heap after loading and building every roster train: 1.7 GB in the test
  browser. The first-frame load figure was not measured.

### Not tested, or known

- Nothing was looked at on a real screen; all pictures are from the headless browser.
- Near the loop switch, where the two legs come together, a train arriving and the freight leaving pass 4.0 m apart
  centre to centre (4.8 m on `main`): the legs now meet at a narrower angle. About 1.5 m between the cars.
- The bus was not ridden to its new stop, and the track cars were only run in the fast runs (no warning), not
  watched at their moved turntable.
- A saved game whose player stood in old Durango or old Silverton will wake up in the yard or the street.
- The town was looked at from above only, not walked at street level; the ground pads under it were set by
  measure from the line and not checked building by building.
- Silverton's mine and its waste rock sit where they were; the town is now 50 m nearer them. Seen from above only.
- The halts' platforms are still 36 m.
