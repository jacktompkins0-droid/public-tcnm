# Models still built the old way: survey, ranking and results

This file belongs to the branch `claude/models-buildings-vehicles-da0d76`. It lists every road vehicle and
place that is still made from stacked or merged boxes (`B(w, h, d)` lists merged with `mergeParts` /
`bodyMesh`) instead of the shared builders, ranks them, and records what was rebuilt with the numbers.

## How the survey was made

- Every module in `src/` was counted for box and cylinder calls and for imports of the shared builders
  (`gfx/city.js`, `gfx/oldwest.js`, `gfx/trainkit.js`, `gfx/airliner.js`, `gfx/f1car.js`, `gfx/human.js`).
  A module with many boxes and no shared builder is old style.
- Each module's code was read to see what it builds and where it stands on the map.
- The eleven drivable cars were looked at in the model lab (picture: `img/models/cars-before.jpg`).
- **The places were ranked from the code and the map, not from a picture of each one.** Only the places
  rebuilt in this branch were looked at in the game (before and after). That is said again under each rank.

Ranking rule: how often a player is close to it (on the main line, at a station, in a car, in the go-to
menu) times how bad it looks next to the overhauled parts (size wrong, flat boxes, square wheels).

## A. Road vehicles (all old style at the start)

| Rank | What | File | How many, where | State at start |
|---|---|---|---|---|
| 1 | Road traffic: sedan, pickup, box truck | `roads.js` `makeVehicle` | about 60 moving on every road and downtown street | 10 boxes each, square wheels |
| 2 | Drivable cars: racer, supercar, electric sedan, roadster, police, box truck, bus, taxi, pickup, angular pickup, sedan | `cars.js` | 50 parked on the roads, any summoned, New York cabs (`newyork.js`), other players' cars (`main.js`) | 6 to 25 boxes, 14-sided cylinders for wheels |
| 3 | Austin driverless taxi (you sit inside) | `taxi.js` | 1, always downtown | about 60 boxes, hollow |
| 4 | Car factory lot: 14 electric cars, 2 lorries | `attractions.js` `carParts` | beside downtown Austin, where the electric cars are parked | boxes |
| 5 | Scuderia Motors display cars | `scuderia.js` `pushSupercar` | 4 in the showroom, more outside | boxes |
| 6 | Drive-in: about 30 parked cars | `drivein.js` `pushCar` | one place | boxes, 8-sided wheels |
| 7 | Small airfield car parks | `airports.js` `car()` | a few per airfield | boxes |
| 8 | Sky Mansion garage sports cars | `mansion.js` `sportsCar` | 3 | boxes |
| 9 | Monster arena junk cars and school bus | `monsterarena.js` | one place | boxes |
| 10 | Odd single props: Gruene vintage pickup (`hillcountry.js`), salt works dump truck (`attractions.js`), museum display trucks (`museum.js`), army utility truck (`military.js`), film-set trailer (`movieset.js`) | | one each | boxes |
| – | The Durango bus (`mtnroad.js`) | | 1 | boxes, but a recent design of the owner's |
| – | The red minivan (`jackroad.js`) | | 1 | already a curved swept body, the owner's own recent work: left alone |
| – | Monster trucks, go-karts, farm tractor, digger and bulldozer, airport tugs | | | special machines, not road cars: not covered by a road car builder |

## B. Places (buildings and props)

Box count is the number of box calls in the module (a rough size of the job).

| Rank | Place | File | Boxes | Why this rank |
|---|---|---|---|---|
| 1 | Car factory and its lot | `attractions.js` | part of 102 | Beside downtown Austin and the main line; the electric cars, the angular pickup and the stunt ramp are parked there, so players walk it. A plain grey box hall with a saw-tooth roof. |
| 2 | Scuderia Motors (works and showroom) | `scuderia.js` | 58 | On the highway by the raceway spur; six drivable supercars start here. |
| 3 | The three country airfields (hangar, tower, apron, glass mansions beside them) | `airports.js`, `glassmansions.js` | 465 + 34 | The biggest old module; in the go-to menu; planes are flown from here. Box planes too (special, see below). |
| 4 | New York: Grand Central, Penn Station, harbour and statue, subway stations, west side | `newyork.js` | 245 | A whole destination; the streets were filled in (v32) so the old landmarks now stand out. |
| 5 | Houston Union Station and the port (refinery, cranes) | `houston.js` | 75 | Next to the rebuilt downtown; the station is a stop. |
| 6 | Hill Country: New Braunfels, Gruene, San Antonio | `hillcountry.js` | 138 | On the Hill Country loop, stations. |
| 7 | Line-side towns: Canyon Gate, Trestle View and the secret sites | `towns.js` | 150 | On the main line, seen from every train. |
| 8 | The factories on the main line: LEGO, crayon, candy, cookie | `legofactory.js`, `crayolafactory.js`, `candyfactory.js`, `cookiefactory.js` | 39 + 35 + 52 + 41 | Beside the main line, each with a siding. Partly toy-like on purpose (a crayon box, a brick hall). |
| 9 | Film set | `movieset.js` | 110 | Between Scuderia and the car factory. False fronts are right for a film set; the trailer, crane and lights are boxes. |
| 10 | Telluride | `telluride.js` | 150 | A terminus town; false-front main street would suit the old-west kit. |
| 11 | Galveston and Sandy Pier beach town | `galveston.js`, `beachtown.js` | 97 + 89 | Stations at the coast. |
| 12 | Snowridge ski resort, Aspen | `skiresort.js`, `aspen.js` | 112 + 80 | Stations in the mountains. |
| 13 | Wimberley | `wimberley.js` | 79 | A hill-top town. |
| 14 | Fort Sentinel | `military.js` | 223 | One place, a lot of boxes; also holds the army train (already rebodied). |
| 15 | Spaceport, drive-in, farm, Billings, Cheyenne, Williams, logging camp, monster arena, Hadley park, event grounds, spy island, Vegas strip | `spacecenter.js`, `drivein.js`, `farm.js`, `montana.js`, `wyoming.js`, `arizona.js`, `northwoods.js`, `monsterarena.js`, `hadleypark.js`, `eventgrounds.js`, `spyhq.js`, `vegas.js` | 14 to 65 each | Single destinations, visited less. |
| 16 | Austin subway stations | `subway.js` | 47 | Underground, lit tiles; reads fine. |
| – | Ships and the carrier | `ships.js` | 137 | Not buildings or road vehicles: outside this job. |
| – | The owner's houses: Sky Mansion, Aspen Lodge, Jack's Mansion, game hideout | `mansion.js`, `aspenmansion.js`, `jackmansion.js`, `gamehideout.js` | | The owner edits these daily: not touched. |
| – | Mines and interiors (`mine2.js`, `arkansas.js`), lounges | | | Inside rooms, built as rooms: fine as they are. |

Kinds of building with no fitting shared builder at the start: a **factory or hangar shed** (ranks 1, 2,
3, 8), a **station hall** (4, 5), a **casino front** (15).

## C. Results

### How the checking was done, and its limits

- `node --check` on every changed file: all pass.
- Model lab: `dev/lab.html?m=car` (all types), `&k=<types>`, `&v=q|side|front|rear|top`, `&night=1`,
  `&static=1&lod=1` (the light version), `&old=1` (what `src/cars.js` hands out). Triangles and meshes are in
  `window.LABSTATS`.
- In the game: loaded five times with no console errors; pictures taken from a free camera after the game's own
  frames (`TCNM.step()`), by day and at night.
- **Frame time could not be compared honestly.** The test browser's page was not on screen, so the game only ran
  when stepped by script, and five other sessions were running the game on the same Mac. Timed frames (game step
  plus `gl.finish()`) ranged from 28 ms to 137 ms at the same spot on the same build. What is recorded instead:
  draw calls and triangles for fixed camera views on the same build settings, and the count of geometries and
  textures the renderer holds.
- Not tested: a real mouse and keyboard drive of each car (one supercar was driven by script), other players'
  cars in multiplayer, the New York cabs and the drive-in and Scuderia and Aspen airfield cars in a picture
  (they use the same builder and the game loads them without error), phones.

### 1. Road vehicles (done)

New shared builder **`src/gfx/roadcar.js`**: `buildRoadCar({ type, color, accent, static, hollow, stripe })`,
`roadCarFleet(type, list)` (any number of parked cars in two draw calls), `roadCarGeometry(type, color)` (cached
paint and trim geometry for traffic), `setRoadCarNight(n)`, `ROADCAR_TYPES` (sizes).
Thirteen types at real size: sedan, taxi, police, coupe, super, electric, roadster, suv, pickup, angular, van,
truck (box truck), bus. Each body is a skin over car cross-sections with true circular wheel arches, a glazed
cabin with pillars, painted end faces (valance, bumper, grille, lamps, plate), mirrors, door lines, handles,
wipers; wheels have rounded tyres, dished rims and spokes. Lamps glow a little by day and fully at night from one
shared value. Two shared materials (paint, trim) for every road car.

Replaced:

| Where | Before | Now |
|---|---|---|
| Drivable cars (`cars.js`, 11 models; also New York cabs and other players' cars) | box lists | `buildRoadCar` |
| Road traffic (`roads.js`) | 3 box models | 6 types from `roadCarGeometry` (light version), same glow quads |
| Austin driverless taxi (`taxi.js`) | about 60 boxes, hollow | the tall five-door made hollow (clear glass), same seats and dashboard, same seat and eye position |
| Car factory lot (`attractions.js`) | 14 box cars, 2 box lorries | 20 electric cars and 2 box trucks, instanced |
| Scuderia showroom and test car (`scuderia.js`) | box supercars | instanced supercars; the test car's wheels are separate |
| Drive-in (`drivein.js`) | about 30 box cars in one mesh | instanced sedans, coupes, SUVs, pickups |
| Aspen airfield lodge (`airports.js`) | 2 box cars | a supercar and an SUV |

Numbers (model lab):

| | Before | After, full (drivable) | After, light (traffic, car parks) |
|---|---|---|---|
| Triangles per car | 130 (traffic) to about 515 (drivable, average of 11) | 3,700 to 5,700 | 2,500 to 4,200 |
| Draw calls per car | 7.5 average (drivable), 1 + 2 glow (traffic) | 6 (paint, trim, 4 wheels) | 2 (+ 2 glow in traffic); a fleet of any size is 2 |
| Renderer geometries after loading the game | 9,120 | 8,455 | |
| Renderer textures | 923 | 889 | |

Triangles went up about ten times per car. For scale: one view of downtown Austin draws about 3 to 7 million
triangles in this build, and the roughly 60 traffic vehicles on the whole map add about 160,000 between them.
Geometry is shared: one pair of geometries per type and colour for traffic, one pair per type for a fleet.
Pictures: `img/models/cars-before.jpg`, `cars-after.jpg`, `cars-night.jpg`, `police-in-austin.jpg`,
`taxi-outside.jpg`, `taxi-inside.jpg`.

Driving behaviour: unchanged except top speed. Asked for during the work ("make the supercars way more super"):
the supercar was redrawn (lower and wider, flared hips over bigger back wheels, dark canopy, tall wing, diffuser
with four pipes, side intakes, engine louvres, front splitter; `img/models/super-q.jpg`, `super-r.jpg`) and
`PERF` in `cars.js` gives each kind its own top speed and acceleration: supercar 48 m/s, racer 38, roadster 40,
electric 34, bus 20, truck 21, everything else 26 as before. Driven by script: a supercar reached 107 mph in
three seconds of game time on the highway and its wheels turned.

Sizes changed to real ones: the bus is 10.8 m (was 6.4), the box truck 6.9 m (was 5.2), the pickups 5.7 m.

Not converted, and why:

- The red minivan (`jackroad.js`): already a curved swept body, the owner's own recent work.
- The Durango bus (`mtnroad.js`): a two-ended low-floor bus with seats you ride on; the city bus type would fit
  but its seat and both-ends layout need care. Next on the list.
- Sky Mansion garage cars (`mansion.js`): the owner's house, not touched.
- Monster arena junk cars and school bus, the Gruene vintage pickup, the salt works dump truck, the museum
  display trucks, the army utility truck, the film-set trailer: one-off props; each needs either a new type
  (dump truck, vintage pickup, army truck) or a crushed variant.
- Monster trucks, karts, tractor, digger, bulldozer, airport tugs: special machines.
- The names "Tesla" and "Cybertruck" in the game's messages are the owner's and were left as they are.
- `roadcar.js` uses its own two materials, not `TRAIN_MAT` from `gfx/materials.js`: that one only makes strongly
  coloured paint glossy, so white, silver and black cars came out matt. If the shared surface shader later adds
  wear or grime by material, these two will need the same hook.

### 2. Car factory (rank B1, done)

New shared builder **`src/gfx/shed.js`**: `buildShed({ w, d, eave, roof: 'sawtooth' | 'gable' | 'flat', doors,
windows, sign })` for any steel-framed hall, warehouse or hangar: plinth, a column every bay, cladding with girt
lines, a strip of windows, fascia, gutter and downpipes, roller doors with slats and bollards, a glazed entrance
under a canopy, raised loading docks, roof with glazed north lights, vents. Two meshes (structure, glass).

The car factory (`buildCarFactory` in `attractions.js`): the 56 m by 24 m hall from `buildShed` with six
saw-teeth, the red emblem over a glazed entrance, two roller doors, two docks on the east wall; the lot is
asphalt from `groundMaterial` laid 0.1 m above the land (the old slab lay at the land's own height and showed
through the grass in patches), with kerbs, twenty marked bays of 2.8 m by 5.2 m, an aisle, four lamps (lit at
night), bollards. The blocker is the same footprint as before. It stays inside the rectangle downtown Austin
keeps free for it (`austin.js`).

| View (same camera, same build settings) | Before (old hall, new cars) | After |
|---|---|---|
| From above the lot: draw calls / triangles | 583 / 3,051,292 | 589 / 2,997,076 |
| From the lot at eye height | 510 / 3,090,132 | 521 / 3,061,520 |

(Triangle totals move by a few per cent between loads with traffic and trains, so the difference is within noise;
the hall's own triangle count was not measured separately.) No console errors. Pictures:
`img/models/factory-before-top.jpg`, `factory-before-street.jpg`, `factory-after-top.jpg`,
`factory-after-street.jpg`, `factory-after-front.jpg`, `factory-after-east.jpg`, `factory-night-top.jpg`.
Known: one box truck stands in front of a dock rather than backed up to it; you cannot walk into the hall.

### 3. Scuderia (rank B2, done; renamed Scuderia Ferrari at the owner's request)

`scuderia.js`: the red box hall is now `buildShed` (26 m by 15 m, three saw-teeth, rosso walls with white
steelwork, a glazed entrance under a canopy, roller doors on the west and back walls, a window strip, lit
windows at night), with the tricolore band and the lettered board over the entrance. New: a paved forecourt
from the doors to the test strip (`groundMaterial('paving')`, laid on the lawn), and an asphalt staff car park
east of the showroom with six marked bays and five cars (only built if no rail is within 16 m). Kept as they
were: the glass showroom (its four cars were already replaced), the test strip, the pylon, hedges and cypresses.
The blocker is the same footprint. Signs, the map name and the loading message now say Scuderia Ferrari; the
place keeps its old discovery key, so players who had found it still have it (one wiring line in `main.js`).

| View (same camera, same load settings) | Before | After |
|---|---|---|
| From above: draw calls / triangles | 930 / 3,469,080 | 940 / 3,477,614 |
| From the test strip at eye height | 1,137 / 3,733,912 | 1,145 / 3,741,422 |

No console errors. Pictures: `img/models/scud-before-top.jpg`, `scud-before-street.jpg`, `scud-after-top.jpg`,
`scud-after-street.jpg`, `scud-after-east.jpg`, `scud-night-top.jpg` (the night picture was saved but not looked
at). Known: the staff car park has no drive joining it to a road; the cypresses and hedges are still cones and
boxes; you cannot walk into the works. Frame time not compared (same reason as above).

### 4. Country airfields: hangar, control tower, pavements, pilot (rank B3, buildings done; planes not)

`gfx/shed.js` gained two things: `open: '<side>'` on `buildShed` (that wall is left out, the hall is hollow, the
door leaves stand slid back: a hangar) and `buildControlTower({ h })` (a hut, a round concrete shaft, a walkway
with a rail, a leaning glass cab, a roof with aerials). In `airports.js`, at every country airfield:

- the three-wall red box with an arched lid is now a steel-framed hangar from `buildShed` (48 m by 54 m, gable
  roof, open toward the apron, window strips, windows lit at night); same floor, same wall blockers;
- the cab on four stilts is now `buildControlTower`; its blocker follows the shaft and the hut;
- the runway, taxiway and apron have real asphalt and concrete surfaces (`groundMaterial`) laid on the old slabs;
- the pilot by the gate is a real figure from `gfx/human.js` (white shirt, dark trousers, cap) in place of nine boxes.

| View at Bandera Regional (same camera, same base build) | Before | After |
|---|---|---|
| From above: draw calls / triangles | 920 / 3,711,810 | 970 / 3,759,056 |
| Hangar from the apron | 805 / 3,242,546 | 805 / 3,226,908 |
| Tower | 786 / 3,532,176 | 810 / 3,550,177 |

Each airfield costs about 6 more draw calls (hangar 2, tower 2, three pavements, less the old single mesh's
parts) and one figure. No console errors on three loads, the last on the newest `main`. Pictures:
`img/models/air-before-*.jpg`, `air-after-*.jpg`, `air-after-pilot.jpg`, `air-night-top.jpg`, `air-aspen-top.jpg`.

Looked at: Bandera Regional by day and night, Aspen by day. Not looked at: the other airfields (same code), the
figure close up, walking into the hangar.

Known, and not from this change:
- **Aspen / Sardy Field stood half inside a hill; levelled afterwards** (see the next section).
- On a build without commit 873fc3f ("Stop far objects vanishing for good"), a small separate thing such as the
  tower disappeared after the player went more than about 2.4 km away and came back. `main` has that fix.

Not converted here: the forty or so box aeroplanes (they need a light-aircraft builder), the walk-in terminal
with its shops and box clerks, the Aspen lodge, the Air Depot hangar, the fuel drums and windsock.

### 5. Aspen / Sardy Field: the land levelled

The round pad under each country runway (`FLAT_PADS`) is 160 m across; at Aspen a hill rose about 30 m over the
hangar and tower side. New in `route.js`: `FIELD_LEVELS`, a list of boxes in an airfield's own frame that are
levelled and blended out; `world.js` applies it at the end of `heightRaw` (`fieldLevelBlend`) and keeps trees
off it. Aspen's box runs from 30 m beyond the runway to just behind the hangar and 150 m each way along the
runway, at the field's own height (16), fading out over 28 m.

A railway runs along the top of that hill, 30 to 130 m behind the hangar, 27 to 35 m above the field. The box stops
short of it and rail beds are carved after this step, so the line keeps its ground: rail height and ground height
at 22 points along it are the same before and after (for example 49.8 / 49.1 and 44.9 / 44.2), and no trestle
appeared. The hill now ends in a steep bank (about 30 m up in 30 m across) behind the hangar.

Checked in the game from above, from the south and toward the railway: the tower and hangar stand clear on level
ground. Draw calls and triangles at the same view: 182 / 2,778,046 before, 190 / 2,778,154 after. No console
errors. Pictures: `img/models/aspen-before-top.jpg`, `aspen-after-top.jpg`, `aspen-after-rail.jpg`.

Not done: the other uneven country airfields. Measured on a grid over each field: Telluride Mesa Strip's apron
side runs from 25 to 108 m, Bandera Regional has hollows 5 to 13 m deep north and east of its apron, and Jack's
hilltop field has a mountain against one corner. Each needs its own box in `FIELD_LEVELS`, checked against the
railways and water beside it.

### 6. Light aircraft (second job, branch `claude/models-quality-2`): done

New shared builder **`src/gfx/lightplane.js`**: `buildLightPlane({ type, color, accent, ...options })` returns
`{ group, prop, props }` as the old builders did. Types, each patterned on real light aircraft of its kind and at
real size: `high` (four-seat high-wing single, 8.3 m long, 11 m span, struts, fixed gear), `low` (low-wing single,
7.4 m, dihedral), `utility` (big single turboprop with a cargo pod, 11.5 m), `twin` (high-wing twin turboprop,
14.5 m), `biplane` (open-cockpit radial biplane on a tailwheel, 7.6 m), `jet` (light business jet, 12.9 m: swept
wing, T-tail, two rear engines), `delta` (needle-nosed delta, 24 m) and `wing` (flying wing). Each has a lofted
fuselage, airfoil wings and tail, a clear cabin with seats and a panel inside, a propeller with a spinner and
twisted blades, gear with wheel pants or floats, a beacon. Options paint stripes, tips, a checker or rainbow band,
crosses, a light bar, a belly tank, spray bars, floats, a tailwheel. Bodies of one type and paint share geometry.
`gfx/airliner.js` now exports its `wingPanel`, `tint`, `mergeColored` and `enginePod` for it.

All 59 planes in `src/airports.js` (3 branded jets, 44 in the catalogue, 15 to buy or win) are now one-line calls
to it; the file went from about 1,730 lines to about 800. Names, cruise speeds, the propeller hand-back, the
brand on the jets' fins and the nav lights (`attachPlaneLights` measures the body) work as before.

| Model lab | Before | After |
|---|---|---|
| Triangles, 48 planes / all 59 | 30,890 (about 640 each) | 143,476 for 59 (about 2,430 each) |
| Meshes per plane | 1.7 | 2.5 (body, glass, propellers) |

Triangles went up about four times, about 11 MB more geometry if every one of the 59 is built at once.

**The Air Depot** (in `airports.js`) had 44 planes on an 8 m by 10 m grid inside a 92 m hangar; at real size their
wings crossed. The hangar is now `buildShed` (open toward the flight line, lit windows), the apron is 216 m wide,
and the planes stand in four rows of ten at 21 m spacing with the four largest spots inside the hangar. The
hangar floor, flight line and runway are registered as standing surfaces.

Checked: the lab (all 59, by type, close up, from behind, on floats); in the game at Bandera Regional by day and
night and at the Air Depot; a plane taken up with `startManualFlight` (the game went into flight mode with the
new model). Pictures: `img/models/planes-before.jpg`, `planes-after-1.jpg`, `planes-after-2.jpg`, `lp-types.jpg`,
`lp-a.jpg`, `lp-c.jpg`, `lp-bandera-gate.jpg`, `lp-depot-top.jpg`, `final-bandera-day.jpg`, `final-bandera-night.jpg`.

Not checked: flying each type by hand, take-off and landing, the ambient traffic planes in the air, bought planes
arriving at the depot, the seaplanes on water. Known: taking a plane other than the first from an airfield puts
it at the gate on top of the one already standing there (that placing is in `main.js` and was the same before,
but the bigger models make it plain). The "Concorde" is 24 m, not the real 62 m, so that it fits the fields.

### 7. The three other uneven airfields: looked into, none could be levelled the Aspen way

Heights were measured on a 20 m grid over each field, with every railway within 10 m marked.

- **Telluride Mesa Strip**: a railway runs in a gorge 26 to 28 m below the field, diagonally under the apron and
  the runway's south end. Levelling would bury it. The strip needs moving. Two rail-free sites were found by
  scanning: (-4800, -1600), on a mesa 400 m north at about 100 m with 14 m of relief (but 250 m from Jack's road
  and the Durango & Silverton line, which another session is changing), and the plain about 1 km south around
  (-4900, -3000), 5 m of relief. Not moved: it is the owner's call where the airfield goes.
- **Bandera Regional**: the hollows are a railway's own cuttings. A line passes under the runway in a tunnel
  (rail 16.5 m below the field) and comes up either side; the land shaping rightly keeps those cuttings open, so a
  `FIELD_LEVELS` box was tried and had no effect (taken out again). The runway and apron slabs bridge the cuttings.
  Fixing it means moving the field or that line.
- **Jack's hilltop field**: the runway, apron, hangar, tower and terminal already stand on level ground (within
  1 m); the mountain starts beyond the terminal. Nothing needed, nothing changed.

Pictures: `img/models/lvl-bandera-before-plan.jpg`, `lvl-telluride-before-south.jpg`, `lvl-jack-before-south.jpg`.

### 8. Monster arena props

The five crush-lane cars and the jump pile (a yellow bus with two wrecks on its roof) come from `gfx/roadcar.js`
(the cars still flatten when the crusher runs over them: the group is scaled). Looked at once by day.

### 9. Last load, and a console error seen on some loads

After the final rebase the game was loaded again: 240 shader programs, none failing, no console errors, frame
step 15 ms at Bandera Regional (one reading; other sessions were idle by then, so it is not a comparison).
On three of the six loads before that, one frame at start-up logged `THREE.WebGLProgram: Shader Error ... VALIDATE_STATUS
false` with an empty log and `Cannot read properties of null (reading 'trim')`, after which the game ran and drew
normally. The identical code then loaded clean, and one load of plain `main` was clean. An empty program log is
what the browser gives when the graphics context is in trouble, and the test page was running off screen with
the machine under load, so it is probably not a shader in this branch; but it was not seen on `main`, so it is
recorded here rather than ruled out.

### 10. Fixes to the problems listed above (same branch)

- **Telluride Mesa Strip moved off its railway.** The line under it is the Utah main line, in a gorge 27 m below
  the apron. The strip now stands 370 m north at (-4760, -1620), on the mesa top (86 to 109 m before, level at 103
  now, `FIELD_LEVELS` plus its round pad), with every railway at least 80 m from the field's box. Measured after:
  0 across the whole box. Looked at from above and from the south: runway, apron, hangar, tower and terminal on
  level ground. Pictures: `img/models/fix-telluride-top.jpg`, `fix-telluride-south.jpg`.
- **Bandera Regional levelled over its tunnel.** The line under it is the Gold Tunnel (`connectors.js`), 16.5 m
  below the runway. Cause of the hollows: a tunnel's roof (its radius to three radii out, 18 to 54 m here) is
  narrower than the cutting a railway digs for itself (22 to 72 m), so a trench 8 m deep was left either side of
  the bore. `FIELD_LEVELS` entries can now say `tunnelUnder: true`: in `heightLand`, beside a tunnel's covered
  length and inside that airfield's box, the land is put back to the field's level, never within 18.5 m of a track
  that is not roofed over there. Measured after: 0 across the box; the rails in the tunnel (-14 under ground at
  2.5), the open approach at (980, -70) (rail -6, ground -6.7) and the climb's cutting (788, 313), (760, 220),
  (730, 100) are the same as before. The cutting west of the runway and the portal behind the hangar are outside
  the box and unchanged. Picture: `img/models/fix-bandera-plan.jpg`. The same trench either side of a bore will
  exist at the other straight tunnels in flat country; only this airfield's box is corrected.
- **Planes no longer stack at the gate.** A plane you take for a flight now starts on the taxiway
  (`byId[...].start` in `airports.js`, read in `startManualFlight`; the Air Depot's is on its taxi line), while the
  next plane is pulled up to the gate. Checked by script at Bandera: the flown plane stood 45 m and 75 m from the
  two parked ones. Overflow planes park 21 m apart instead of 9.
- **The start-up shader error: not reproduced, not explained.** Three more loads were made with a probe that
  records any shader program failing to link or validate, with its sources and the context's state: none failed,
  and the console stayed clean. It remains the three loads noted in section 9.
- Jack's hilltop field needed nothing (section 7).

After the final rebase the game was loaded once more: 295 shader programs, none failing, no console errors; Bandera
looked at from eye level across the runway (`img/models/fix-bandera-eye.jpg`) and Telluride at night
(`fix-telluride-night.jpg`).

Not looked at: the old Telluride site now that the strip has gone, flights
in and out of the moved strip (the go-to list, the air map and flight routes read the airfield's position from
the same table), and the Air Depot start spot.

### 11. What is left

- Table B from rank 4 down (New York's stations and harbour, Houston Union Station and port, the Hill Country
  towns, the line-side towns, the four factories, the film set, Telluride, the coast, the ski towns, Wimberley,
  Fort Sentinel, and the rest). A station hall builder is still to be written. None of these was started in this
  job: the aircraft and the airfield findings took the session.
- The country airfields' walk-in terminal with its shops and box clerks, and the Aspen lodge.
- Table A: the Durango bus (not touched: the Durango files are another session's), the salt works dump truck, the
  Gruene vintage pickup, the museum and army trucks, the film-set trailer.
