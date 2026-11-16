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

The crest is the game's own: a lone star in a laurel ring under a three-point crown (`drawCrest`).

**New options on `buildSteamer`:** `euro: { beam, lamps, deflectors }` (side buffers, screw coupling, lamps
on a red buffer beam, smoke deflectors, no pilot), `bell: false`, `headlight: 'none'`, `gear: false`,
`shroud.fin` (one headlight under a crest, for the art-deco engine).
**New in `gfx/trainkit.js`:** `diaphragmParts`, `brakeGearParts`, `roofVentParts`, `markerLampParts`,
`bufferParts`, `screwCouplingParts`, and the `style` option of `addRealBogie`.

The trains are in `src/luxury.js` (`LUXURY_ROSTER`, spread into `ROSTER` in `src/main.js`: one import line
and one roster line).

| Train (roster id) | What it is | Named after (real inspiration) | Consist | Cruise / top (m/s) |
|---|---|---|---|---|
| **Bosphorus Express** (`bosphorus`) | 1920s European sleeping-car express | The Paris to Constantinople sleeping-car expresses: the Orient Express and its kind | French-style 4-6-2 in chocolate brown with smoke deflectors, tender, baggage van, sleeping car, dining car, bar car with a piano, sleeping car. Night-blue cars with gold lining; the dining and bar cars blue and cream | 19 / 24 |
| **The Channel Belle** (`channelbelle`) | British all-parlour-car train | The all-Pullman trains to the Channel coast: Golden Arrow, Brighton Belle | British 4-6-0 in lined olive green, tender, brake van, parlour cars MAGNOLIA, BLUEBONNET (with kitchen), MARIPOSA, PALOMA. Umber and cream, matchboard lower panels, oval lavatory windows | 18 / 23 |
| **Century Comet** (`centurycomet`) | 1938 art-deco American flyer | The streamlined flyers of 1938: 20th Century Limited, Broadway Limited | Shrouded 4-6-4 with a crest over one headlight and disc drivers, tender, baggage car, sleeping car, dining car, lounge, round-end observation car. Two greys with silver and a crimson line, fluted below the windows, skirts | 23 / 28 |
| **Alpenglow Panorama** (`alpenglow`) | Alpine panoramic train | The Swiss panoramic trains over the high passes: Glacier Express, Bernina Express | Electric engine with a pantograph (`buildSpeedElectric`), three panorama cars and a panorama bar car with glass up into the roof. Red and pearl | 14 / 18 |

**Names and paint.** The task asked for the game's own names, crest and lettering and no real operator's
logo, crest or exact lettering, so that is what was built: the lettering reads BOSPHORUS EXPRESS, GRAND
EUROPEAN SLEEPING CAR EXPRESS, VOITURE-RESTAURANT, VOITURE-SALON BAR, CHANNEL BELLE, CENTURY COMET and
ALPENGLOW PANORAMA; the car names are Texan (Magnolia, Bluebonnet, Mariposa, Paloma). The colour
traditions are the real ones (blue and gold sleeping cars, umber and cream parlour cars, two-tone grey
streamliner, red Alpine train). While this was being built, `main` dropped the "game's own designs only"
rule from `AGENTS.md`; the names here can be changed to the real ones in `src/luxury.js` if the owner
wants that.

**Not like the real thing, on purpose or for lack of support:**
- The sleeping cars have berths either side of a middle aisle. A real European sleeping car has a corridor
  down one side; the game's walk-in cars only support a middle aisle.
- The panorama train's engine is the game's modern electric engine, not a Swiss metre-gauge box-cab.
- European trains use buffers and screw couplings in the picture; the game couples them like any other.

Pictures: `bosphorus-*.jpg`, `belle-*.jpg`, `comet-*.jpg`, `alpenglow-*.jpg` (lab), and `game-*.jpg` (in the game).

## Checks

RESULTS_PLACEHOLDER
