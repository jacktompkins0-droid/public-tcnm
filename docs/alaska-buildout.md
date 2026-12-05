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

- No train runs on the Whittier branch and nothing collects the ship cars from the dock tracks (that is in
  `alaskaops.js`). The six `ARR_TRAINS` do run on the branch when set there.
- Whittier still has an open cut where the tunnel should be (needs the terrain).
- No cruise ship, no rail barge, no small-boat harbour at Seward. Whittier town is the Begich Towers only.
- Portage has no station of its own (the scenery's plain one stands).
- Animals stand still; there are none along the Whittier branch.
- The towns' concrete reads rather light by day.
