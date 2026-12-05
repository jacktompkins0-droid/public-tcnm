# Alaska build-out: trains, towns, ports, wildlife

Branch `fix/alaska-buildout`. What was added on top of the Alaska wiring (`docs/ALASKA.md`), how it is switched on,
how to check it, and what it costs. Nothing here is loaded until the player goes to Alaska.

## How it is wired

`src/alaska-boot.js` has `const BUILDOUT = { towns: true, wildlife: true }`. With a flag on, `loadAlaskaRegion()`
fetches the file with `import()` and calls its builder with

```js
env = { parent, tracks, addBlocker, addWalkable, groundTop, groundAt }
```

| File | Builder | Returns |
|---|---|---|
| `src/alaska-towns.js` | `buildAlaskaTowns(env)` | `{ group, sites, spots, stations, towns, update(dt, viewer), setNight(k), buildNow(id?), stats() }` |
| `src/alaska-wildlife.js` | `buildAlaskaWildlife(env)` | `{ group, groups, update(dt, viewer), setNight(k), buildNow(), stats() }` |
| `src/alaska-ports.js` | `buildAlaskaPorts(parent, tracks, env)` (as before) | `{ group, seward, whittier, sites, spots, update(time) }` |
| `src/alaska-stock.js` | `makeARRLoco`, `makeARRPassenger`, `makeARRFreight`, `ARR_TRAINS` | cars for `Train` |

- `towns.stations` (anchorage, talkeetna, denali, healy, fairbanks, seward) is passed to `buildAlaskaScenery` as
  `skip`, so the plain depot is not built where a town builds its own.
- `towns.sites` are added to the terrain's `clear` list (no spruce in a town); `towns.spots` replace the scenery's
  standing spots.
- `update(dt, viewer)` runs every frame the region is shown. A town is built the first time the viewer is within
  1.5 km of it (one town per frame at most) and hidden beyond 1.7 km; its cars and people only show within 420 m.
  A group of animals is built within 800 m and drawn within 700 m.
- `setNight(k)`: windows and lamps of the towns; the northern lights fade in above k = 0.05.

## What is there

**Trains** (`alaska-stock.js`): SD70MAC and GP40-2 in ARR blue and yellow, coach, Vista-Dome, diner, baggage car,
GoldStar double-deck dome, well car, coal hopper, boxcar, tank car, flat. All at 0.85 of real size, like the rest
of the game's stock. `ARR_TRAINS` lists six whole trains (78 to 179 m).

**Towns** (`alaska-towns.js`), each laid out in metres along the track and metres out from it:

- Anchorage: the 1942 depot (three storeys and two wings), 216 m of platform with a canopy, car park, taxis and a
  bus, First Avenue and eleven downtown blocks, and across the tracks the engine shop with a GP40 outside, fuel
  tanks and a sand tower.
- Talkeetna: the small depot, a 128 m platform, and Main Street (Nagley's Store, the Fairview Inn, the Roadhouse,
  an air taxi office, log cabins, the welcome sign).
- Denali Park: depot, 140 m platform, plaza, the log visitor centre, the park bus yard, a car park.
- Healy: a section house and short platform; the Usibelli tipple over the mine spur (the coal train stops with a
  hopper under the chute), the conveyor and the coal piles.
- Fairbanks: the timber and stone depot, 192 m of platform with a canopy, car park, and a freight shed by the yard.
- Seward: depot and platform, Port Avenue and Fourth Avenue (hotel, café, stores, a church).

**Ports** (`alaska-ports.js`): at both ports a timber wharf on piles now runs from the quay wall out to the ship's
side (there used to be 6 m of open water), with a bull rail, bollards and fenders on its face; the lamp masts on
the quay burn at night.

**Wildlife** (`alaska-wildlife.js`): 42 groups planned from a seed along the main line: moose (bulls, cows, calves),
brown bears (some with two cubs), caribou herds, Dall sheep on the mountain sides, bald eagles gliding in circles
(always three over each port). Animals stand where no spruce can grow, at least 24 m from any track, out of the
sea. They do not walk (the eagles fly). The northern lights are three curtains in the northern sky, one draw call.

## Train lengths against platforms and sidings

The dispatcher (`alaskaops.js`) runs an engine and four cars as the Denali Star: 112 m. It stops with its middle
at the station. Platforms now: Anchorage 216 m, Talkeetna 128 m, Denali 140 m, Fairbanks 192 m: it fits at all four.
The coastal freight is 51 m and the coal train 78 m; the sidings they stand on are 280 to 400 m. Nothing overhangs.
The longest train in `ARR_TRAINS` (two engines and six cars, 179 m) would overhang Talkeetna and Denali; the
dispatcher does not run it.

## Checking it

```
python3 -m http.server 8926 --bind 127.0.0.1
node dev/alaska-check.mjs --url http://127.0.0.1:8926/ --debug-port 9486 --steps dev/alaska-buildout-steps.mjs --shots /tmp/pics --out /tmp/alaska.json
```

`dev/alaska-buildout-steps.mjs` goes to every town and both ports by day and by night and takes a picture of each;
measures how near every blocker and slab of a town comes to any Alaska track and which blockers overlap; stands
the player on each platform; builds every train in `ARR_TRAINS` and runs it on the main line and the Whittier
branch; lets the dispatcher run for 150 seconds; builds every group of animals and looks at one of each kind.
`ONLY=anchorage,seward-port,wildlife,trains` limits it, `NIGHT=0` leaves out the night pictures, `CHECKS=0` the checks.

Single models: `dev/lab.html?m=train&mod=alaska-stock&k=buildARRSD70MAC,buildARRGoldStar&gap=1&stats=1`.

## What it costs (medium graphics, headless Chrome)

Nothing until the region is loaded: none of these files is in `src/preload.js` and none is imported by `main.js`.

| Part | Triangles when built | Notes |
|---|---|---|
| Anchorage | 488,000 | 84 cars, 19 people, 1 texture sheet, built in about 40 to 60 ms |
| Fairbanks | 284,000 | 54 cars |
| Denali Park | 249,000 | 32 cars |
| Seward | 103,000 | |
| Talkeetna | 101,000 | |
| Healy | 27,000 | |
| Wildlife | 1,200 to 2,100 an animal | 115 animals in all (188,000 if every group were drawn; a herd of seven is 12,000) |

Each town is one texture sheet (2048²) and a handful of draw calls; cars are the shared instanced fleets.
Most of a town's triangles are its parked cars, which are only drawn within 420 m.

## Not done

- At Seward nothing collects the ship cars from the dock tracks (that is in `alaskaops.js`). Whittier now has its
  own port trains (below). The six `ARR_TRAINS` do run on the branch when set there.
- Whittier still has an open cut where the tunnel should be (needs the terrain).
- No cruise ship and no small-boat harbour at Seward, and Seward's ship still does not move (the rail barge is at Whittier). Whittier town is the Begich Towers only.
- Portage has no station of its own (the scenery's plain one stands).
- Animals stand still; there are none along the Whittier branch.
- The towns' concrete reads rather light by day.

## The Anchorage streetcar and the port of Whittier

Two more lazy pieces, both switched in `src/alaska-boot.js` (`BUILDOUT.cityTram`, `BUILDOUT.bigPort`; `false` puts
back what was there before). Neither is in `src/preload.js`.

**Streetcar** (`src/alaska-tram.js`). One car on its own 252 m of street track along First Avenue, 72 m to the side
of the railway: Ship Creek, Depot, Downtown. It stops, waits and turns back at each end. It is never on a railway
table. `TCNM.alaska.fx.tram.state()`.

**Port of Whittier.** Two files:

- `src/alaska-portops.js` is the port itself with no drawing in it: one controller, one clock, one seed. Three
  berths (container ship at the quay, the Canada rail barge at the transfer bridge, tanker at the pier), the ships'
  timetable and their lanes, the channel lock (one ship under way inside 600 m; the rest hold at anchor points), the
  crane, the stacks, the tank farm and rack, the shunter's jobs, the road freight to Anchorage and back, the blocks
  on the yard throat and every track, and the schedule the board shows. `port.step(dt)` is all that moves it, so it
  runs under node and can be run forward any distance.
- `src/alaska-bigport.js` lays the rails from the controller's plan (three yard tracks, the rack track, the engine
  track, the quay track under the crane, the barge lead and bridge, and a passing loop south of Anchorage station where
  the freight runs round), builds the scenery and the six hulls, and each frame puts everything where the controller
  says it is. Containers are one instanced mesh. The trains are real `Train`s on real track tables, entered in
  the game's train list (which is what gives a train its solid deck); they cannot be driven.

What a turn looks like: the road freight (two GP40s) comes down the branch every 40 port minutes with container
flats, tank cars and the cars for Canada, and stops on track 1. The shunter (ARR 1552) sorts it: flats under the
crane, tank cars to the rack, Canada cars to track 3. The crane lifts boxes one at a time between ship, stack and
flat. The barge noses in to the bridge, the shunter pulls her cars off over it and shoves the next set on. The
tanker pumps to the farm, the rack fills the tank cars from the farm. The shunter makes up the departure on
track 2, goes home behind its red dwarf signal, and the engines take the train away.

The schedule is live, not painted: the board on the port office, the one by the yard office and the on-screen panel
(walk up to a board, or press `,` inside the port) all read `port.schedule()`, which is worked out from the same
state that moves the ships. The canvas is redrawn only when a line changes.

| | |
|---|---|
| Open it | Teleports: "Whittier (Alaska)" |
| State | `TCNM.alaska.port.state()`, `.rows()`, `.schedule()`, `.cars()`, `.stats()` |
| Run it on | `.skip(seconds)`, `.until((S, port) => ..., maxSeconds, step)` |
| Force things | `.arrive(berth 0..2, inSeconds)` brings that berth's next ship forward; `.threeIn()` runs on until three are in |
| Schedule panel | `.showSchedule(true)` or the `,` key |

### Checking it

```
node dev/test-alaska.mjs          # 151: the 92 from before, the yard plan, a 12,000 s run of the rails, the streetcar
node dev/test-alaska-port.mjs     # the long one: 5 seeds x 40,000 s plus two rough-weather runs (SECS=, SEEDS= to shorten)
python3 -m http.server 8951 --bind 127.0.0.1
ONLY=tl    node dev/alaska-check.mjs --url http://127.0.0.1:8951/ --debug-port 9491 --steps dev/alaska-port-steps.mjs --shots <folder>
ONLY=check node dev/alaska-check.mjs --url http://127.0.0.1:8951/ --debug-port 9491 --steps dev/alaska-port-steps.mjs --out <json>
```

`test-alaska-port.mjs` holds the rules as tests: one ship to a berth, one ship under way in the inner harbour, clear
water between every two hulls and between a hull and the land, quay and pier, no two rail vehicles on the same
rail, one movement at a time through the throat, standing cars clear of the switches, every container accounted
for, and what the board said against what then happened. `ONLY=check` looks at the real game instead of the plan:
for two port hours, every two seconds, every car against the rails as laid (and against every other car and every
solid thing taller than the rail), every hull's outline against the real ground, the streetcar against the main line.

### What it costs (medium graphics, headless Chrome, 1280x800, 150 frames with `gl.finish()`)

| Place | | median | p95 | worst | draw calls | triangles |
|---|---|---|---|---|---|---|
| Whittier dock | before | 15.4 ms | 17.9 | 19.9 | 300 | 3.03 M |
| Whittier dock | after | 12.5 ms | 15.9 | 18.1 | 319 | 2.57 M |
| Whittier, busiest (ship under way, crane lifting, shunter moving) | after | 12.8 ms | 15.3 | 16.3 | 441 | 2.74 M |
| Whittier, on the quay | after | 12.9 ms | 16.2 | 17.4 | 393 | 3.23 M |
| Anchorage | before | 16.0 ms | 19.5 | 28.0 | 401 | 4.96 M |
| Anchorage | after | 14.0 ms | 15.8 | 17.0 | 401 | 4.99 M |

The before and after runs were hours apart on a machine doing other work, so the drop in the median is not a
saving; read it as "no slower". The port's own scenery is one merged mesh and one lit mesh, plus the hulls, the
instanced containers, the crane and 17 rail vehicles.

### Not done at the port

- Seward is as it was: its ship stands still and no train works its dock.
- The barge "goes to Canada" only in name: a set of cars leaves on her and the other barge brings a set back.
  Nothing is built toward Canada on the map.
- The transfer bridge lies low over the beach rather than over open water, and the quay's edge is a slope of
  ground, not a wall (it was before).
- Ships have no wake and do not pitch; their decks cannot be walked on; a ship under way is not solid.
- Past about 850 m east of the dock the ships are beyond the pocket's terrain, over the sea plane only. They fade
  in and out at 3.6 km.
- A ship arriving, the crane lifting and a train moving all at the same moment does not occur in the timetable;
  the busiest case measured has a ship leaving instead.
- The port trains cannot be driven, and the dispatcher only knows of them as a hold on the Seward-Anchorage block.
- Whittier's plain station is gone (the yard ladder lies where its platform was); the port office stands in.
- Not tried by hand, on a tablet, or at low and high graphics.
