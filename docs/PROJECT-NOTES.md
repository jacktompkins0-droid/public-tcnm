# TCNM Railway: project notes

Everything needed to pick this work up again. Last updated 1 December 2026, at version v53.

**Read this first (29 Nov):** the live site had moved far past v42 with work that was never in the repo. Branch `live-base` is now the line to work on: v42 plus a copy of the live site plus v44. `realism-overhaul` stops at v42 (v43 was never pushed and is not carried forward). The newest zip is `tcnm-railway-live-v53.zip`. **Michael said (30 Nov) to put everything on `main`**: local `main` now points at the same commit as `live-base`; neither can be pushed until GitHub access is back. **Why pushes fail (found 1 Dec):** `techno-tnb/tcnm-railway` is **archived** on GitHub (read-only; its last push was 15 Nov), and GitHub also reports that Claude has no access to it for the organisation. A second repo, **`jacktompkins0-droid/tcnm-railway`** (private, pushed to on 1 Dec), exists and is very likely where the live game's code now goes. It could not be opened from this session (two repos with the same name cannot share one). Next step: start a session with `jacktompkins0-droid/tcnm-railway` attached, compare it with `live-base`, and bring v44 to v51 across; or Michael unarchives the old repo.

## What this is

- A three.js browser train game. The live site is **tcnm-railway.vercel.app**.
- Goal set by the owner: **"more GTA 6 feel, not Roblox."** Real shapes, real sizes, small details, nothing glitching.
- The account belongs to Michael (GitHub `techno-tnb`). Jack plays the game, reports bugs and asks for features. Write replies in plain, friendly words.
- **Grok deploys the game** from zip files Jack hands over. Claude does not deploy.

## Rules that always apply

- **Never touch the live site or the `main` branch.** All work goes on the branch `realism-overhaul`.
- Never type or confirm passwords. Any GitHub "confirm access" step is Michael's.
- Real names and brands are allowed (Michael, 29 Nov: "game is family game"). The older rule against them no longer applies.
- Jack's own colours are **red, white and light blue, with the number 16**. Helmet-style stripes are fine; a copy of a real helmet is not.
- **Keep Durango un-modern** (1880s). A stop there may look old (wood, shingles, gravel).
- **Roads must not go through buildings or cross tracks without a crossing.** The little railway must not cross full-size track on the level.
- Trains that stand still for two minutes should move on or remove themselves, unless alone on a siding.
- When Jack says "stop", stop and wait.
- Look at a picture of anything before saying it is done. Say honestly what was and was not tested.

## Where the code is and how it is handed over

- Repo `techno-tnb/tcnm-railway`, branch `realism-overhaul`. Every version is committed and pushed there.
- Each version is also zipped as `tcnm-railway-realism-vNN.zip` and sent to Jack for Grok. **The newest zip always contains everything before it.**
- Inside the repo, read these first:
  - `AGENTS.md`: how to build at this quality (the seven rules, the shared builders, terrain, how to test).
  - `docs/OVERHAUL.md`: the running log. One entry per version: what was built, what was tested, what was not, what is known to be wrong.
  - `docs/PROJECT-NOTES.md` (this file): the short handover.
- Commits are made as `techno-tnb` and end with the Claude co-author and session lines.
- Connecting Vercel to the branch is waiting on Michael.

## How to test (this matters)

- No build step. Serve the folder and open `index.html?gfx=medium&fresh`.
- **`node --check file.js` does not catch module syntax errors here.** Copy the file to `.mjs` and check that, or load the game.
- `window.TCNM` holds the test hooks: `TCNM.step()` runs one frame, `__tcnmDt` sets the time step, `__tcnmNoRender` skips drawing, `TCNM.heightAt(x, z)`, `TCNM.boardRide(ride)`, `TCNM.startFlight(from, to)`.
- **The Durango & Silverton must be tested two ways:** fast with `TCNM.dsFx.skip(seconds, sky)`, and in the real frame loop with `TCNM.step()`. A rule in the frame loop once jammed its yard and the fast test could not see it.
- The game uses a lot of memory while loading (about 3.3 to 3.5 GB in the test browser, which crashes near 4 GB). Build big things lazily.
- Far from the player the game does not keep ground, rails, ties or small objects. Anything that looks at a far place (the work-room cameras) has to bring its own.

## What has been built (newest last)

| Version | What |
|---|---|
| v29 | Real terminals at the five big airports, suitcase and souvenir shirts, toy and gift shops, level airfields, Airport Boulevard in Austin with a bridge, robotaxi to the airport |
| v30 to v32 | D&S yard office buttons fixed; new real-size airliners and jet bridges; New York filled in |
| v33 to v36 | Durango & Silverton: Early train, night freight, Silverton train, dispatcher rules, time of day remembered, several jam fixes. v36: arriving trains get the Durango platform first, the morning train waits |
| v37 | **Jack's Mansion, part 1**: Jack's Station on the D&S (every passenger train stops 20 s), the stair, the glass house (hall, train room, work room, game room with Pac-Man, bedroom, garage), pool and slide, golden train, helipad, treehouse |
| v38 | Jack's airfield and jet, the helmet statue (with 16), the Jack Line subway from house to airfield, COTA car bodies no longer vanish |
| v39 | The little 1/8-scale ride-on railway: Home loop, shed, mountain line, three trains |
| v40 | Jack's road up the D&S valley (own timber bridge at the gorge), old-style Durango stop, the red driverless minivan |
| v41 | Work room alive: 12 live cameras, D&S map, all-lines map, radio, schedule, sidings; Austin hologram table; gold grand prix car; little-line crossings; loop shaped and named after the real main line; jet kept in its hangar |
| v42 | Mountain line without switchbacks; rails and ties on the cameras; automatic doors |
| v44 | On the live copy: loading no longer uploads the whole world at once; terminals lazy again; planes circle instead of stopping in the air and never go under the ground; Alpine Tram rebuilt as a cable car; controllers as real people; harbor freight from shared builders. See `docs/OVERHAUL.md` |
| v45 | Jack's Airport moved to x -2500 z -3300 (it stood on Telluride Regional's apron); the Sky Mansion's little railway (`jacksrail.js`) re-laid to it with two bridges over the full-size line, no step over 5 % |
| v46 | Houston step 1: twenty gates (Terminal A ten, new Concourse B ten), taxi routes round it, the Skyway people mover with two-level stations; flying planes kept above airport buildings |
| v47 | Houston step 2: eleven stores in Concourse B (cart, checkout, coins / Apple Pay / credit cards, promo code), train shop with a preview of the real train, backpack by slot number; draw calls at Houston cut by baking shop displays |
| v48 | COTA has the real 2026 grid (11 teams, 22 drivers, real car names; edit `TEAMS` in `cotarace.js` each season). Every big airport has stores with its own trains, planes and grand prix cars (22 current, 31 classics, mostly Ferrari and Senna's). COTA fan zone rebuilt: team stands sell shirts, caps, die-cast; SHIRTS & HATS shop with F1 caps; tents, food, autographs, two games. Far terrain built a little per frame (arriving at COTA was 70 ms a frame, now 25) |
| v49 | Aspen Mountain Regional moved 1.4 km south onto the plain (x -1300, z 3500, y 14). The Snowmass Railway (`aspenline.js`): two small bright steam trains with walk-through wooden coaches on a 3.9 km dog-bone line from the airport up to Aspen, island platform at each end |
| v50 | Telluride Regional moved to x -4000, z -4500 (3.3 km south of town). The Telluride Airport Railway (`tellurideline.js`): D&S diesel and wooden coaches, Airport, Telluride, Durango Halt, Airport; trestle over the Utah main. D&S townsfolk split into local groups (they were 1.8 million triangles drawn from everywhere) |
| v51 | Train cars more than 2 km away are not drawn (`gfx/cull.js` `registerFarCar`): Telluride's airport went from 1,964 draw calls a frame to 877 |
| v52 | Gravel footpaths (`footpath.js`) from the two airport railways' top platforms into Telluride and Aspen; D&S townsfolk shown within 750 m |
| v53 | **Christmas on the Rails** (16 to 26 Dec): six trains in `christmas.js` (Dasher Express, Santa Charger, Gingerbread Limited, North Pole Freight, Yuletide Hudson, Jingle Shunter); Santa's Workshop in Austin and the Gingerbread House in Houston (`xmasplaces.js`, all December) each give a train; trimmings at 18 stations; the BONO code gives every event train; steam engines' fireboxes made round |

## Jack's Mansion: where things are

- House at about x -6500, z -1990, on the level top above the D&S between Durango and Rockwood.
- Jack's Station on the D&S at about x -6506, z -2112.
- Airfield (`AIRPORTS` id `jack`) at x -6200, z -1700. Only Jack's jet lives there; no ambient planes use it.
- Files: `src/jackmansion.js` (house, station, statue, subway, gold car, doors), `src/jackrail.js` (little railway), `src/jackroad.js` (road and minivan), `src/jackwork.js` (work room, cameras, hologram).
- Little railway: the Superliner drives itself round the loop, the Shunter drives itself up and down the mountain, **the Charger is the one Jack drives** (W, S, A or D for the switch ahead, X straight on).
- Minivan: shuttles by itself; E beside the road calls it; aboard, A goes to Durango and D to Jack's Station.

## Known problems and things not done

- **D&S trains "occasionally disappear"** (Jack's report). Not reproduced. Watching every D&S car's hide flags for 35 game minutes showed nothing hidden. Need: which train, where, and whether he was walking, riding or flying.
- **The work room may be heavy.** Twelve cameras crashed the test browser until the camera view was shortened to 420 m. Not tested on Jack's computer. If it is choppy, slow the camera turns or use fewer.
- Jack said he "couldn't see the plane or gold train". Both draw in tests. The jet was moved into the hangar and a saved-game problem that could move it away was fixed; nothing was found wrong with the gold train.
- Nothing at the mansion has been tested at night or walked by hand with the keys.
- **COTA and the airport stores (v48)**: not walked by hand. The fan zone's middle is still open paving. Things bought (hats, shirts) are held and kept; they do not change how you look. Classic cars are today's car shape in old colours. The "Houston train" Michael did not like is the **Skyway people mover** (he said so on 30 Nov). The Aspen train must feel nothing like it.
- The road ends at Jack's Station; it does not climb to the house. Cars cannot use it as a road table yet.
- The Silverton train is a mixed train, so its coach may not stop right at the Jack's Station shelter.
- Older open items: jet bridges are one height and you board with E at the gate door; the small private airfields and their planes are still the old style; the rest of New York (Grand Central, Penn, film set, harbour, subway stations, west side); scenery at the moved Telluride airport; toys cannot be looked at in the hand; the mountain road and its bus are untested.

## Asked for, not built yet: the airport rebuild (29 and 30 Nov)

Build order agreed: Houston in full first, then the other four. Step 1 (layout) is v46 and the stores, cart, checkout, cards, promo code and backpack are v47. Still to do:

1. **Stores and paying (the rest).** Done in v47: the eleven stores in Concourse B, cart, checkout, Apple Pay, cards, promo, backpack. Not done: the model layouts, the RC track, picture posters, rewards, the lower shop level, Walmart, the Target outside, the Tesla booth. The original list: Real-feeling stores, 10 to 20 items each, E puts an item in the cart, pay at the checkout
   by the door. Pay with coins, or everything is free after the promo code (a word beginning "Bono"). "Apple Pay"
   (an apple shape, not the real mark) tapped at the till, and credit cards kept in the backpack with F1 car, train
   or airline pictures; each airline has its own card. Stores wanted: F1 hobby shop (mini cars, free), F1 clothing
   and memorabilia (real team shirts are fine), train shop and aeroplane shop with a huge model layout, buy up to
   ten trains and see the exact train first, books, RC cars with a track, posters (trains, F1 cars, planes, Teslas,
   driverless cars), a small Target, convenience stores. Keep the F1 display car. Buying enough earns rewards.
   A way down to a lower shop level by lift, slide, or escalator/stairs, and you can see down from above.
   Underground Walmart in Austin, a Target in Houston. A Tesla booth with a test drive deeper underground.
2. **Tickets.** Book on the phone: pick the airline and the flight, up to one game hour ahead. Booking does not
   move you anywhere. A separate "airport" spawn puts you on the curb side. Show the phone at check-in and at
   security. **No ticket, no boarding** (walking up to a gate no longer works). Staff can point the way.
3. **Aeroplanes.** Walk about inside them like the trains; business class on some (a reward); a toilet at the
   front you can go in while the plane is parked.
4. **Work mode** (a button on the phone, which also has "accept payment"): work as security, or load baggage behind
   the scenes (under or above the terminal), with carts. Jobs pay coins. Passengers who really check bags.
5. **Lounges.** Exclusive ones: by how much money you have (infinite money opens all of those), or by a badge the
   promo code cannot give (ten hours played, and so on). Drinks, free F1 merchandise, some sponsored by teams.
6. **Train playground** in the airport: a slide, a tunnel, a display train you walk through.
7. *(Done in v49, v50 and v52: both mountain airports moved, the Snowmass Railway and the Telluride Airport Railway built, footpaths from their top platforms into the towns.)*
8. **Austin roads:** some stop at the track with no crossing and no road across. Make most of them cross.
9. **Then:** about 20 gates at most airports with gates that differ, a subway at Telluride or Aspen (like Denver's),
   airports about twice the size, and a check that none of them collide (San Antonio and Galveston already crowd
   Houston). Backpack: 1 opens a number box, type 1 to 100, see the slot, E takes the thing out.

10. **Airports alive** (1 Dec). Crowds at certain times of day, people walking to imaginary flights like a real
   airport. And the whole baggage system, visible and walkable: bags go from check-in onto belts, you can go through
   a door there and down to see the belts carry them to a baggage tug ("taxi"); the tugs really drive to the plane,
   the plane's hold door opens at the back and the bags are loaded; the carousels show bags coming in. He said this
   one can come whenever, since it will take longer.

## What Jack has asked for that is still open

- Nothing new is waiting as of v42. The mansion list (house, station, airfield, statue, subway, little railway, minivan, work room, hologram, gold car, crossings, doors) is all built.
- Likely next: fixes from Jack playing v42, the D&S disappearing-train report, and the older open items above.
