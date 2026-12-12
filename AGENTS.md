# How to build things for TCNM Railway at this quality

Read this before adding or changing anything in the game. It is written for any AI or person who
works on the code after the realism overhaul. `docs/OVERHAUL.md` is the running log of what was built,
what was tested and what is still wrong; read the end of it too.

The goal the owner set: **"more GTA feel, not Block Game."** Things should have real shapes, real sizes,
real colours and small details, and they should not glitch.

## Record the request (every pull request)

Jack's dad reads what was asked for, not only what was built. So every pull request records the
request it came from, in two places:

1. **A file in `docs/requests/`**, one per pull request, named `YYYY-MM-DD-HHMM-short-title.md` in
   Central time (run `TZ=America/Chicago date '+%Y-%m-%d-%H%M'`). Use the layout in
   [docs/requests/README.md](docs/requests/README.md).
2. **The top of the pull request description**, under a `## Request` heading, with the same words.

Rules for both:

- **Copy the request word for word.** Keep the spelling, capitals and punctuation exactly as typed,
  including a `Michael:` at the start if it had one. Do not tidy, shorten or summarize it, and do not
  guess who typed it.
- **Include every message that shaped the work**, in order, with its time if you know it: the first
  request, any earlier versions that were sent back to be rewritten, and follow-ups that changed what
  was built. One-word answers to your own questions can share one line.
- **Say what was attached** (for example "3 pictures") instead of leaving it out.
- **Say which tool did the work** (a Claude Code project thread, Grok, a session on Michael's Mac, or
  another tool by name) and link the thread if it has a link.
- **Leave out secrets.** Replace a password, key, phone number or home address with `[removed]`.

A request that changes no files (a question, "merge", "deploy") needs no file. `docs/OVERHAUL.md` stays
the log of what was built and tested.

## The six rules

1. **Real size, in metres.** One unit is one metre. A coach is about 2.9 m wide and 3.9 m tall, a door
   2 m, a storey 3.5 m, a road lane 3.5 m, standard gauge 1.435 m. Look the real thing up before
   building it. Wrong size is the first thing that makes a model look like a toy.
2. **Use the shared builders. Do not stack boxes.** Every kind of thing has a good builder already
   (listed below). A new train, building or person should be the existing builder with new options
   and paint. If no builder fits, write a new shared one in `src/gfx/` and use it everywhere.
3. **Shape first, then paint, then small parts.** Curved things are curved (lofted or swept shapes,
   16 or more sides on anything round). Paint is laid on in bands or as a drawn side picture. Then add
   the small parts that make it read as real: handrails, steps, couplers, lights, vents, door lines.
4. **Nothing floats, sinks or overlaps.** Put things on the ground with the height functions below,
   level the ground under buildings, keep buildings off the rails, and give anything solid a blocker.
5. **Keep it fast.** Merge static parts into one mesh, share materials, instance repeated things, and
   let far things be culled. Count triangles (a four-car train is about 60,000).
6. **Look at it before saying it is done.** Render it, open the picture, fix what looks wrong, and write
   down honestly what was and was not tested. Never report something as working that was only written.

## Trains

All in `src/`. A car builder returns
`{ group, wheels, length, bogieSpacing, topY }` and, where it applies, `seat`, `interior`, `isLoco`,
`cabPos`, `stack`, `smokeType`, `rods`. Front is +z, rail top is y = 0.

| What | Builder | File |
|---|---|---|
| Hood diesel, any size (4 or 6 axles, standard / wide / end cab) | `buildRoadDiesel(o)` | `roaddiesel.js` |
| Centre-cab switcher | `buildCenterCab(o)` | `centercab.js` |
| Streamlined cab unit in any two colours | `buildFUnitIn({ body, accent, number })` | `superchief.js` |
| Streamlined coach, dome, observation | `buildCoachIn(o)`, `buildChiefObservation()` | `superchief.js` |
| Steam engine and tender, any wheel layout, plain or streamlined | `buildSteamer(o)`, `buildSteamTender(o)`, `buildSteamIn`, `buildTenderIn` | `steamer.js` |
| High-speed nose car, middle car, tail, electric engine | `buildSpeedLead`, `buildSpeedCar`, `buildSpeedTail`, `buildSpeedElectric` | `gfx/speedtrain.js` |
| NextGen Acela (two power cars, nine cars, 212 m), the 🚆 Train Store's train | `buildAcelaPower`, `buildAcelaCoach`, `buildAcelaTail`, `buildAcelaSet` | `acela.js` |
| Wooden coach, open-air car | `buildWoodCoach(o)`, `buildOpenAirCar(o)` | `woodcoach.js` |
| Geared logging engine, rail motor car, rotary snowplow | `buildShay`, `buildGoose`, `buildPlow` | `shay.js`, `goose.js`, `rotary.js` |
| Box car, gondola, hoppers, tank, log, flat, well car, caboose | `buildBoxcar` … | `freightcars.js` |
| Real trucks with profiled wheels | `addRealBogie(group, wheels, z, r, opts)` | `gfx/trainkit.js` |
| Small parts: couplers, underbody, grab irons, steps, louvres, fans, horns | `couplerParts`, `underbodyParts`, `grabParts`, `stepParts`, `louvreParts`, `roofFanParts`, `hornParts` | `gfx/trainkit.js` |
| A side wall painted as a picture (windows, stripes, numbers, dirt) | `addPaintedSides(group, spec, halfWidth)` | `coachkit.js` |
| Straddle-beam monorail car (cab or middle), its beam, T piers, an elevated station with stairs | `buildMonorailCar(o)`, `beamGeometry`, `pierParts`, `buildMonorailStation(o)` | `gfx/monorail.js` |

How trains move (weight, traction, brakes, slack, curves) is in `src/trainphysics.js`, with node tests in
`dev/test-trainphysics.mjs`; read `docs/train-physics.md` before changing it. A car's weight comes from its kind and
length; set `kind` (`loco`, `steam`, `tender`, `freight`, `passenger`) or `mass` (kg) on a car that is guessed wrong.

To add a train: pick the builder for its type, choose colours, add it to `ROSTER` in `src/main.js`
(or the `T` table in `src/stock8.js`) as `{ id, name, desc, color, make: () => [engine, cars…], opts, cruise }`.
The old way (a list of `B(w, h, d)` boxes merged with `bodyMesh`) is what the overhaul removed. Do
not add more of it.

## Race cars

`src/gfx/f1car.js`: `buildF1Car({ base, accent, style, number, wheels, helmet })`. One model for TX Speedway,
Vegas, show cars and the carrier train. `loft()` in that file makes a smooth body through
cross-sections and paints each small panel one flat colour, so two colours meet on a clean line.
A live picture of the TX Speedway race for any screen (phone, seat-back, TV): `TCNM.raceFeed` (`src/racefeed.js`): call
`want()` each frame the screen is in view and use `raceFeed.texture` (only drawn while wanted) and `caption()`.
The junior cars are the same builder with `era: 'f2' | 'f3' | 'f4'`. Teams and drivers are in `src/cotarace.js` (`TEAMS`, `DRIVERS`); the race itself (tyres, pit plans,
lock-ups, crashes) is a pure module tested with node.
A Brick Blocks-brick F1 car at any size (a dashboard toy or a life-size one): `legoF1Car({ base, accent, helmet, unit })` in
`src/gfx/legof1.js` (built from `gfx/brick.js`).

## Road vehicles

`src/gfx/roadcar.js`: `buildRoadCar({ type, color, accent, static, hollow, stripe })` for one car (its wheels turn),
`roadCarFleet(type, [{ x, y, z, yaw, color }])` for any number of parked ones in two draw calls, `roadCarGeometry(type, color)`
for traffic. Types are in `ROADCAR_TYPES` (sedan, taxi, police, coupe, super, electric, roadster, suv, pickup, angular, van,
truck, bus, cybercab, hypercar: a Le Mans Hypercar with a wing, fin and its race number, `number` option); the cars you can buy are
there too: Porsche `p911`, `gt3rs`, `p918`, `taycan`, `cayenne`; Lamborghini `temerario`, `revuelto`, `urus`; Papaya Racing `artura`, `m750s`, `w1`; a new type is a new entry there (sizes, the side outline of the top, windows, the two end faces). Lamps follow
`setRoadCarNight`. Look at it in `dev/lab.html?m=car&k=<types>&v=q|side|front|rear|top&night=1`. Never build a car from boxes.

## Road cars you buy (Porsche, Lamborghini, Papaya Racing)

`src/dealercat.js` (pure, `dev/test-cardealers.mjs`) lists the makes, cars, prices and paints and keeps what you own;
`src/cardealers.js` is one phone app per make, the flatbed delivery to the home picked (it plans where cars stand at each
home itself: `planSpots`) and `driveOptions()` for the 🚗 Drive menu. A new car is a road-car type plus one line in
`DEALER_CARS` and one entry in `MODELS` in `src/cars.js`; a new make is an entry in `BRANDS`. `TCNM.dealersFx` is the hook.

## Airport ground equipment and baggage

`src/baggage.js` is the worked example of vehicles that follow planned paths around aeroplanes: `makePath(points with
corner radii)` gives a path, `place(obj, path, s)` puts a vehicle (and its trailers, at `s - offset`) on it, legs can be
driven in reverse. `planeInfo(f)` works out every clearance from the aeroplane's own sizes (`JET_TYPES`). Shared road:
one owner at a time (`roadOwner`). Hold an aeroplane at its gate with `f.bagHold` / `f.fuelHold`. Every big airport has the
hall, tugs, loaders and fuel trucks (`fuelInfo`: a truck alone for the types the loader cannot reach). The little
airfields' fuel truck and tug are `src/fieldservice.js`: it checks a whole route against every parked aeroplane's box
(`route`, `clearPath`) before a vehicle leaves its bay; `service.probe()` says why a route was refused. Test with
`/home/claude/test/bag.mjs`-style scripted runs that measure clearance every step, never by eye alone.

## Light aeroplanes

`src/gfx/lightplane.js`: `buildLightPlane({ type, color, accent, ...options })` for every small plane (types `high`, `low`,
`utility`, `twin`, `biplane`, `jet`, `delta`, `wing`; options for stripes, floats, tanks and so on are listed at the top of
the file). `src/airports.js` is the list of planes: a new one is one line there. Look at it in
`dev/lab.html?m=lp&k=<types>&v=q|side|front|rear|top`, or `?m=lp&all=1` for every plane the game makes. Never build a plane
from boxes.

## Factories, warehouses, hangars

`src/gfx/shed.js`: `buildShed({ w, d, eave, roof: 'sawtooth' | 'gable' | 'flat', doors, windows, sign })`. The car factory in
`src/attractions.js` is the worked example (hall, paved and marked lot, lamps, blocker). `docs/models-quality.md` ranks the
places still built from boxes.

## Aeroplanes

`src/gfx/airliner.js`: `buildJetliner(spec, livery, tailLogo)` and the `JET_TYPES` table. A new type is a new
spec (length, radius, span, engines, tail). Liveries are the game's own airlines (`LIVERIES` in `src/bigairports.js`).
Look at it in `dev/plane.html?t=<type>&v=q`.

Inside: `src/gfx/cabin.js` builds the walk-in cabin from the same numbers the outside uses (`group.userData.cabin`
from `buildJetliner`): `cabinPlan` lays out floor, seats (layout by fuselage radius, business at the front, no row 13),
front toilet and galley and the collision rects; `buildCabin` makes the meshes. `src/planecabin.js` walks you about
in it (the plane's own frame: +z is the nose, +x the door side) and keeps your head under the curved lining.
`src/gfx/jetbridge.js` is the hollow, walkable jet bridge (`setCab(floor)` moves the cab to a door sill);
`src/bigairports.js` registers its floors and walls and docks it (`dockBridge`, `bridgeAt`). Look at a cabin in
`dev/cabin.html?t=<type>&v=aisle|aft|seat|win|lav|door|biz|front|out|cut`.

## Helmets

`src/gfx/helmet.js`: `helmetParts({ r, y, color, stripes, brow, band, detail })` for every race helmet (worn, on shelves, in
the F1 car, statues). One smooth shell with the spoiler grown out of the back, paint laid on its surface. Never build a
helmet from a sphere and boxes. Look at it in `dev/lab.html?m=helmet&v=q|rear|side` or `?m=helmet&solo=1`.

## People

`src/gfx/human.js`: `makeRig()`, `dressRig(rig, look)`, `animateHuman(rig, state, dt)`. Never build a
person from boxes. Crowds use the merged crowd parts, not one rig each.

## Cities and towns

- **Modern city** (`src/gfx/city.js`): `buildTower({ w, d, h, style: 'glass' | 'stone' | 'brick', tint, crown, seed })`
  and `buildBlock({ w, d, h, style, tint, seed })`. Facades are drawn so every window is the same real
  size on any building (3.2 m bay, 3.5 m storey) and they light up at night (`setCityNight`). Ground
  surfaces come from `groundMaterial('asphalt' | 'paving' | 'gravel' | 'lawn')`. Those materials are tinted by
  vertex colour and tiled in world space: give the geometry a `color` attribute and `uv = x, z / GROUND_TILE[kind]`,
  or it draws black (`patch()` in `src/houstoncity.js` does both). After placing
  buildings call `batchCityStatics(scene)` so a whole district draws as a few meshes.
- **Old-west towns, depots, mines** (`src/gfx/oldwest.js`): make a `Site`, then call `store`,
  `brickBlock`, `cabin`, `church`, `depot`, `platform`, `engineHouse`, `waterTank`, `freightHouse`,
  `headframe`, `stampMill`, `fence`, `ground`, `lampPost` and so on. See `src/dstowns.js` for a full
  town laid out this way.
  `walkInStore(S, F, o)` there is a whole walk-in shop shell (false front, porch, lit plank interior, blockers);
  `src/dsshops.js` shows how to fit one out and sell through the shared cart (`addLook` in `shop.js`).
- **Airports:** `src/terminal.js` is the worked example of a big walk-in building: one merged mesh for the
  structure, one for glass, one for lights, low-poly merged people, and a `detail` group hidden when far away.
  The land under an airfield is levelled by `airfieldBlend` in `src/world.js`; a road can bridge the rails with
  `over` (see `AIRPORT_ROAD` in `src/route.js`).
- **Fan zones and wayside stations:** `src/fanzone.js` (`buildFanZone` on any paved rectangle), `src/houstoncity.js`
  (a whole downtown: grid, lots, streetcar loop with stations) and `src/lamy.js` (a depot and a parked car beside a
  line, placed from the track's own position and direction) are the newest worked examples.
- **How to lay a city out** (see `src/austin.js`, `src/cota.js`):
  1. Work in the place's own measure, not raw x and z. For a town on a railroad use distance along
     the track and distance to the side (for example `rail.place.silverton.town(x, z)`); for TX Speedway use
     `at(a, n)` in `src/cotalayout.js`. Then nothing ends up across the rails when the line bends.
  2. Streets first (real widths, kerbs, crossings), then blocks, then buildings facing the street.
  3. Vary height, style, tint and set-back with a seeded random (`mulberry32(seed)`), never `Math.random()`.
  4. Add the street life: lamps, trees, signs, parked cars, people, awnings.
  5. Level the ground under it (next section), then add a blocker and a walkable roof for each
     building: `addBlocker(...)`, `addWalkable(...)`, and `addInterior(...)` for walk-in rooms.
  6. Check that nothing overlaps: keep a list of footprints and test new things against it
     (`checkClear()` in `src/cota.js` is the pattern), and keep clear of rails with `railsNear(x, z, R)`.

## Shops and the supply chain: how to put a new store on it

Everything sold in the game is made at a works from materials that ships bring to Galveston, and a shop is out of a
thing until its material has really come in (`src/supplychain.js`, pure rules, tested by `dev/test-supplychain.mjs`).
A new store must be on the chain. It takes four small steps:

1. **Sell through the shared cart and you are done with the rule.** Add the store with `extendShop({ looks, stores })`
   (`shop.js`) and sell with `c.shop.add(item, def, where)` from a shop amenity
   `{ x, z, y, r, kind: 'shopitem', item, label, use }`. The cart refuses what is out and counts what is bought. Because
   the amenity says `kind: 'shopitem'` and carries `item`, the red OUT OF STOCK tag and label appear by themselves
   (`src/stocktags.js`), as long as the store's amenities are in the amenity loop in `main.js` (search `stockTagsFx.see`)
   and its item label comes from `labels.item` (`setShopLabels`).
2. **A pay button of your own** (a menu, a restaurant, a ticket desk that charges with Phone Pay) asks the rule itself:
   ```js
   import { stockRefusal, stockBought } from './stockrule.js';
   const thing = { id: 'mystore_cocoa', name: 'Hot cocoa', emoji: '☕', look: 'cup', price: 4 };
   const no = stockRefusal(thing); if (no) { toast(no, 9000); return; }      // the words say which ship is late and when it is back
   applePay.charge('My Store', thing.price, () => { stockBought(thing); /* hand it over */ }, thing.name);
   ```
   Things that are not made (a hire, a ride, a ticket) do not ask. Free things are never out.
3. **Check what each thing is made of.** `recipeOf(item)` works it out from the item's `look`, then its emoji and name
   (candy needs three or four ingredients and comes from the Las Vegas works). Run
   `node -e "import('./src/supplychain.js').then(m => console.log(m.recipeOf({ name: 'My thing', look: 'mylook', price: 5 })))"`
   (copy the file to `.mjs` first if node complains). A new `look` falls back to the toy works: add it to the right
   `put('look look …', T_('works', 'material'))` line in `supplychain.js` and add a line to the test. A new material is
   a new entry in `MATERIALS` (and a ship in `SHIPS`); a new works is a new entry in `WORKS` plus a building in
   `supplyworks.js` with a paved road to the nearest station (the owner's rule).
4. **A big new store gets the night van.** Add one line to `NIGHT_DROPS` in `src/nightvans.js`: the middle of a paved
   strip clear of everything (26 m for two vans, 13 m for one), the way the vans point, the paving's height and the
   carriers. Look at a top-down picture of the strip first: a spot with no blockers can still be inside a store, on
   grass or on a street corner. Give it `door: [x, z]` (just outside the store's door) and the courier wheels the boxes
   in on a dolly; add `big: { text, color }` for a big store and it gets an 18-wheeler in the store's colours and a
   fork-lift that carries pallets to the door. The way to the door is planned round whatever is solid (`planWay`).
5. **Rosso Racing things go through the Rosso Racing Warehouse by themselves.** Anything with Rosso Racing, Scuderia or Maranello in
   its name or note, or a store id with `ferrari` in it, or `ferrari: true`, gets `recipeOf(item).hub === 'ferrari'`:
   it is made at its works, goes on the Rosso Racing 18-wheeler to the Rosso Racing Warehouse west of San Antonio (`FERRARI_HUB`
   in `supplyworks.js`), and only then to the shop or the door (half an hour later back in stock; an order takes ten
   game minutes longer). Fresh food, sweets, cards and passes do not. Another hub is a new entry in `HUBS`.
   **Blue Pink Racing things go through the Blue Pink Racing Warehouse south of Aspen** the same way (`ALPINE_HUB`, `hub === 'alpine'`): the word
   Blue Pink Racing in the name or note (not "Blue Pink Racing Air"), a store id with `alpine`, `alpine: true`, or a model car of `alpinepeaks`.
   Both hubs are in `HUB_SITES` (`supplyworks.js`); a third is one more entry there plus its `HUBS` line.
6. **A phone app with its own shop goes on the App Store** (`src/appstore.js`): `addStoreApp({ id, name, icon, bg, blurb,
   installed, install, open })`. The Rosso Racing and Blue Pink Racing apps are the worked examples.

Online orders (`fourSeasons.order(id, { merchant, price })`, `addOnlineItems`) go through the chain by themselves.
**River Shop** is its own chain on top (`src/amazonrules.js`, pure, `dev/test-amazon.mjs`): sellers truck stock to the
SAT1 (New Braunfels) and LAS1 (Las Vegas) fulfillment centers, River Shop trucks take parcels to a delivery station (`STATIONS`)
and River Shop vans do the last mile. A new River Shop listing is one line in `CATALOG` (with a `seller` from `SELLERS`); a new
seller says which FCs it ships to; a new station is a `STATIONS` entry plus a site in `src/amazonsites.js`.
Every house and shop front door is on `src/addresses.js` (`globalThis.__tcnmAddresses`); townspeople order River Shop to
them. A new house, shop or apartment block adds `{ id, kind: 'house' | 'shop', name, x, z, door, out, apts }` there at load
(`addressFacing` does it for a building whose front is its +z), and keeps a 6 x 2.2 m kerb spot clear in front of the door.
To test: `TCNM.supplyFx.setDay(d, hour / 24)` sets the chain's clock (`setDay(d)` hands it back), `shortNow()` lists the
materials that are short, `TCNM.nightVansFx.state()` and `TCNM.stockTagsFx.state()` say what is showing. The trucks'
home between runs is the Houston Truck Depot (`TRUCK_DEPOT` in `src/cargodock.js`).
Things that move goods are in `src/gfx/warehousekit.js`: `buildForklift`, `addOperator` (a seated driver),
`createForkliftRun` (a fork-lift that works a round of steps and blocks the way), `cartonPallet`, `rackGeometry`,
`buildHandTruck` (the courier's dolly). The Rosso Racing truck is `buildSemi({ ...FERRARI_RIG })` (`gfx/semitruck.js`);
`drawF1Side` there draws a Formula 1 car's side on any canvas.

## Animals and mountain plants

`src/gfx/wildlifekit.js`: `animalGeometry(kind, variant)` gives one smooth merged shape (elk, mule deer, bighorn, goat,
black bear, moose, brown bear, caribou, Dall sheep, coyote, fox, marmot, horse, burro, eagle, hawk), drawn instanced with
`ANIMAL_MAT`; `ANIMAL_BODY[kind]` is its blocker. `src/gfx/alpine.js`: `aspenGeometry`, `aspenGeometryLow`,
`flowerPatchGeometry`, drawn with `TREE_MAT`. `src/dswildlife.js` and `src/dsviews.js` are the worked examples of
scattering living things without overlaps: plan groups from a seed, build them when the player is near, and ask
`dsMeadow`, `wayDist`, `dsWetAt` (all in `world.js`) and a blocker grid before standing anything anywhere.
No snakes anywhere in the game (the owner's rule).

## Terrain

All in `src/world.js`.

- The ground is drawn on a fixed 9.13 m grid in 720 m tiles. Height is built in layers:
  `heightRaw` (hills) then `heightLand` (carved for tracks, rivers, flat pads) then `dsCarve`
  (the Durango & Silverton canyon, cliffs, mine).
- **Ask the right function.** `heightAt(x, z)` is the true height. `meshHeightAt(x, z)` is the height
  exactly as the ground is drawn (use this to stand a model on the ground so it neither floats nor
  sinks). `groundHeightAt(x, z, feetY)` is what a walking person stands on (ground, decks, floors).
- **To change the land, add a shaping rule, not a mesh on top.** Tracks carve their own bed from
  their height tables. Flat pads for stations and towns are listed in `src/route.js`. A place can pass
  its own leveller into `initWorld` (TX Speedway does with `flatAt`). Roads are height tables flagged
  `table.__road = true`, which cut a narrow shelf (`src/mtnroad.js`).
- **Tunnels:** `addBore` / `autoBores` for the tube, `addTerrainHole` for the opening in the drawn
  ground, and `mouthWorks` in `src/structures.js` for the stone portal and cutting walls. A tunnel
  mouth without the hole and the portal will show ground spilling over the rails.
- **Rivers and water** follow a table too (`src/dsriver.js`, `src/river.js`); bridges and trestles
  are built automatically where track is high above the ground (`src/structures.js`).
- Blend every edit into the land around it with `smoothstep` over 30 m or more. Hard steps look fake.

## Speed

- Static parts: build a list of `{ geo, color, x, y, z, … }` and merge once with `mergeParts`.
- Repeated things (wheels, crowd, trees, lamps): `THREE.InstancedMesh`.
- Share materials from `src/gfx/materials.js`. Do not create a new material per object.
- Far things are hidden by `src/gfx/cull.js`. Trains are never culled (`__noCull`).
- Cache drawn textures by a key made from their options, as the builders do.

## Game rules worth knowing

- Trains that stand still for two minutes restart or leave the line (`updateStalled` in `src/main.js`).
- Keys are listed on the loading screen (`index.html`, table `K`). Add new keys there.
- Things the player can earn use `unlockZones` (walk to a spot) or the badge list in `src/badges.js`.

## How to check your work

1. `node --check` every file you changed.
2. **Model lab:** serve the folder and open `dev/lab.html?m=train&k=buildMyEngine,buildMyCar` (any
   builder names), or `?m=f1&t=<team>&v=front|rear|side|top`. Look at the picture. Compare it with a
   photo of the real type of thing.
3. **In the game:** load it and check there are no errors in the console. `window.TCNM` has test
   hooks: `TCNM.step()` runs one frame, `__tcnmDt` sets the time step, `__tcnmNoRender` skips drawing
   (call `TCNM.scene.updateMatrixWorld(true)` before each step when using it), `TCNM.ROSTER` is every
   train (build each one to prove none breaks), `TCNM.cotaFx.checkClear()` lists overlapping buildings.
4. Pure logic (the race, the railroad dispatcher) is tested with node, with no browser.
   `node dev/overlap-check.mjs` loads the whole game headless and lists things standing inside each
   other, buildings on track, roads through buildings and airports too close. Run it after you add or
   move anything solid; put an overlap that is meant in `dev/overlap/allow.json` with the reason.
5. Write the result at the end of `docs/OVERHAUL.md`: what was built, what was tested, what was not,
   and what is known to be wrong.

## Do not

- Do not touch the live site or the `main` branch without the owner. Work goes on `realism-overhaul`.
- Do not put passwords, keys or personal details in the code.
- Do not use `Math.random()` for layout (the world must be the same every time it loads).
- Do not leave a thing half-wired. If it is in the code but untested, say so in `docs/OVERHAUL.md`.
