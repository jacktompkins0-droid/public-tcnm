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

(filled in below as each thing is rebuilt)
