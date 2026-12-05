# Durango & Silverton trains disappearing, 4 to 5 December 2026

Branch `fix/ds-trains-disappearing`. The report: Durango & Silverton trains sometimes disappear.

**Found:** one cause, reproduced every time, with the line of code and pictures. **Fixed** in
`src/train.js` (14 lines). The same long runs after the fix show no car without a position.

## What was happening

The coaches of a made-up train stood on the Durango yard lead **invisible**, with only the engine (and
tender) showing, for as long as the train stood there: up to 57 minutes of play in the runs below. If
the train then left while you were more than 350 m away it ran as an engine alone, and its coaches
popped back into being the moment it came within 350 m of you.

Pictures (in `progress-pics/ds-trains/`, not in the repository):
`01-before-steam-engine-on-durango-yard-lead-its-ten-coaches-missing.png`,
`02-before-diesel-on-yard-lead-its-ten-coaches-missing.png`, and the same two views after the fix,
`03-…` and `04-…`. `05` and `09` to `12` are whole trains after long runs with the fix; `06` and
`07` are the tunnel; `08` is the High Line (see "Left alone").

## Why (the cause)

1. A train that runs within 350 m of you gets the realistic physics (`physOn`, set each frame in
   `src/main.js`). The first time, `Train.physics()` in `src/train.js` makes four lists with **one
   number per car** (`fx.back`, `fx.lean`, `fx.pitch`, `fx.bounce`): the coupler slack, the lean, the
   nose-dip and the bounce. An engine that comes out of the roundhouse past you gets lists of length 2
   (engine and tender); a diesel gets length 1.
2. The D&S dispatcher (`src/dsops.js`) makes a train up by putting the coaches into the engine's list of
   cars and laying the train out again: `couple()` line 136, then `relayout()` calls `Train.place()`.
   It does not go through `Train.addCar()`, and it does not tell the physics.
3. `Train.place()` read `fx.back[i]` for every car. For car 3 to car 12 that is past the end of the
   list: `undefined`. `sFront - carOffsets[i] - undefined` is "not a number", so the car's position and
   rotation became NaN, and three.js draws nothing for an object with no position.
4. The lists were only made again inside `Train.follow()`, which only runs while the train is **moving
   and near you**. A train standing still never got there, and nor did one running far away
   (`Train.update()` skips `follow()` when `physOn` is off, then calls `place()` with the short lists).

So the bug needs three things together: Realistic train physics (the default), an engine that ran
near you before its train was made up, and a look at the train before it next runs near you. That is
why it was "sometimes".

It has been there since 15 November 2026 (commit `de07141`, "Train physics in the game"), which is
when `place()` began reading the per-car lists.

A side effect, also gone with the fix: the dispatcher's own "is the line ahead clear" check
(`gapAhead()` in `src/dsops.js`) measures to each car's position, so it could not see the invisible
coaches either.

## Evidence (before the fix)

All runs: the real game in headless Chrome, `index.html?gfx=medium&fresh`, Private Game, Realistic
physics, stepped at 0.1 s with `dev/ds-watch.mjs` (new, see "How it was checked"). The game loaded in
9 to 14 s with nothing on the console.

| Run | Where the player stood | Simulated | Cars with no position (car-frames) | Longest one car had no position |
|---|---|---|---|---|
| 1 | beside the Durango yard lead | 10,500 s | 743,310 | 3,409.6 s (57 min) |
| 2 | beside the yard lead (pictures) | 7,000 s | 199,280 | 1,193.1 s at the time it stopped |
| 3 | on the Durango platform | 10,500 s | 745,700 | 3,409.6 s |
| 4 | in Silverton (9 km away) | 10,500 s | 90 | 3.0 s |
| 5 | beside the yard lead, on main `1786ba7` (after the Alaska and loading work was merged) | 7,000 s | 199,220 | 1,192.8 s at the time it stopped |

Runs 1 to 4 were on main `08ea67e`. Run 5 repeats run 2 on the newer main with the old `train.js` put
back: the same stack, the same cars, the same clock times.

- The first bad position, every run, at D&S clock 5,172 s (the night special being made up):
  `Train.place (src/train.js:309) < tr.place (src/dsops.js:78) < relayout (src/dsops.js:59) < couple
  (src/dsops.js:141) < makeUp (src/dsops.js:537) < yardmaster (src/dsops.js:579)`, train "No. 493",
  13 cars, physics lists of length 2.
- Then No. 473's ten coaches at 5,810 s and Diesel 101's ten coaches at 6,343 s. The census at
  7,000 s: `{"name":"No. 473","cars":12,"fx":2,"notANumber":10}` and
  `{"name":"Diesel 101","cars":11,"fx":1,"notANumber":10}`, the player 41 m and 106 m from them.
- Run 3: the third train (No. 481) left the yard lead with its ten coaches missing for 24 s
  (2,390 bad positions from `place < advance < update < drive (src/dsops.js:189)`), the player 584 m
  away on the platform.
- Run 4 shows the same thing in small: a switcher coupled onto a train that had been near the player
  earlier had no position for the 3 s it was coupled on, 4 to 5 km from the player. Also the car the
  freight picks up at the Cascade spur (`couple < haltWork (src/dsops.js:682)`).
- `dev/test-train-couple.mjs` (new) does the same in node with no browser: with the old `train.js` it
  fails with `no car is at "not a number": 10 !== 0`.

## The fix

`src/train.js` only:

- `place()` first checks that the per-car lists are as long as the list of cars; if not it calls
  `physics()`, which makes them again (and gives the couplers their new car count through
  `consist.setSpec`, keeping the engine's pull, as it already did for `addCar`).
- `physics()` also makes the lists again when their length is wrong, not only when the coupler model's
  car count is (the two can differ after a cut and a couple with no run between).
- One line of logging, so a future report can be traced: the first time any car of a train ends up
  with no position, `place()` writes one `console.warn`,
  `[train] <name>: car 3 of 12 has no position (track …, s …, v …)`.

Why here and not in `dsops.js`: every way of changing a train's cars (the D&S dispatcher, the
player's coupling with `addCar` / `prependCars` / `removeLastCar`, anything written later) ends in
`place()`, so one check covers them all. `dsops.js` and `main.js` are untouched.

The owner's two-minute rule (`updateStalled()` in `src/main.js`) is untouched. It never applied to
the D&S's own trains (`e.dsAi` is skipped), and it was not the cause.

## After the fix

Same game, same plans, the fix in. "Cars with no position" is counted the same way as above.

| Run | What | Simulated | Cars with no position | Console |
|---|---|---|---|---|
| A | beside the yard lead (as run 1), then beside the diesel out on the line | 10,500 s | 0 | nothing |
| B | on the Durango platform (as run 3) | 10,500 s | 0 | nothing |
| C | roaming: walking beside the steam train up the High Line and through the tunnel, 1,500 s spent 11.8 km away and back, riding inside a coach into the yard for the night, the D&S clock skipped 3,000 s (what a time warp does), then beside the yard lead | 7,663 s + 3,000 s skipped | 0 | nothing |
| D | on main `1786ba7`: beside the yard lead, the two-minute check, then beside the diesel on the line | 10,720 s | 0 | nothing |
| E | on main `1786ba7`: roaming as C, ending in Silverton | 7,665 s + 3,000 s skipped | 0 | nothing |
| F | on main `2ec7727` (New York merged): as D | 10,720 s | 0 | nothing |

- Every census in every run: every train `notANumber: 0`. At 7,000 s, where the "before" census had
  two trains with ten cars missing each: `{"name":"No. 473","cars":12,"fx":12,"notANumber":0}` and
  `{"name":"Diesel 101","cars":11,"fx":11,"notANumber":0}`.
- The new `[train] … has no position` warning never fired; no other warning or error; the game
  loaded in 9 to 11 s.
- `src/preload.js` was regenerated after the last merge (`node dev/perf/import-graph.mjs --preload`):
  the same 225 modules in a different order, nothing added or removed (this branch adds no module), so
  the file is left as main has it.
- Back from 11.8 km away (run C): all 182 parts of the steam train were flagged "too far" while away
  and all were drawn again within 30 frames of coming back (picture taken and looked at).
- **The two-minute rule still works** (`dev/ds-stall-check.js`, run three times: once on each main,
  the same result each time):
  - a "Durango & Silverton" train spawned from the roster (7 cars) and left on the westbound main with
    no driver: after 200 s it was still on the list, had been given a driver, and had run 852 m
    (13 m/s);
  - one of the railroad's own trains (the Broadway Local) held still on its line: set down again
    125 to 134 m further on, `stalledMoved` went up by 1;
  - the D&S's own trains: the same number before and after (15, 14 and 14), and the stall clock never
    ran for any of them. On the second and third runs all 11 that stood still were exactly where they
    had been. On the first, 12 of 13 were; the other had been moved in between by the dispatcher (the
    state print shows the diesel had gone to the platform to load).
- Pictures after the fix, each opened and looked at: the steam train and the diesel on the yard lead
  with all ten coaches (same camera as the "before" pictures); Diesel 101 with its ten coaches on the
  trestle below the tunnel after 10,500 s; the same train out on the line after 10,700 s on each of
  the two newer mains; the steam train going into the tunnel and coming out of it whole.

## What was ruled out, and how

The watcher (`dev/ds-watch.js`) puts traps on all 72 D&S vehicles and checks every one after every
frame. Over the five "before" runs (45,500 simulated seconds) and the six "after" runs (about 58,000):

- **The two-minute rule / stuck-train clearing** (`updateStalled`): skips `e.dsAi`; the stall clock of
  every D&S train stayed at zero (`stallClockNeverRan: true` in the stall check). Not the cause.
- **Trains taken off the list** (`trains.splice`, `removeTrain`): the only removals were the
  dispatcher's own coupling (two trains become one), 16 in a full day; no car was ever left belonging to no train. `removeTrain` refuses permanent trains. Dispatcher "rescues": 0.
- **Cars taken out of the scene**: only the re-adding three.js does when a cut makes a new train
  (`Train.addToScene`), 47 in a day. No car was ever found outside the scene.
- **Hidden by code**: nothing set `visible = false` on a D&S car or any of its parts.
- **The far-object culler** (`src/gfx/cull.js`, cars are not drawn beyond 2 km): the worst it lagged
  was 6 frames. No car stayed flagged "too far" with the camera inside 1.7 km.
- **Scale / parent hidden**: never.
- **Tunnels and canyon ground**: see "Left alone" below; a train in the tunnel is hidden by the
  mountain, as meant.

## Left alone (seen, not a disappearance, not changed)

- **The upper tunnel.** Between about x −10,433 and −10,800 the rail is 16 to 17 m under the ground:
  this is the "D&S upper bore" in `src/route.js` (`TUNNELS`), and the train is meant to be out of
  sight there. Pictures `06` and `07`: the train goes in at the lower portal off the trestle and comes
  out of the upper one whole. For a car length at each mouth the ground as drawn is up to 8.5 m above
  the rail (the mound the portal stands in).
- **The High Line.** Between about x −8,554 and −8,185 (z −2,500 to −2,547) the ground as it is
  drawn is 0.8 to 1.2 m above the rail under a passing car, on every run. The drawn ground is a 9 m
  grid and does not follow the narrow shelf exactly, so in places the hillside covers the track bed and
  the wheels of a passing train (picture `08`: the track bed ahead of the engine runs into the slope and
  comes out again). The train is still there and nearly all of it shows. Not changed: it is the ground,
  not the train, and not what was reported.
- **The walker in Silverton.** In run 4 the walker was put down in Silverton's street and left
  alone, yet by the end the camera was about 4 km down the line (the distances to the trains standing
  in Durango fell from 9.2 km to 5.4 km). Something moved him; a train pushing him along is a guess,
  not something seen. In run E he stood on the same spot for 2,500 s at night (no train came through)
  and did not move a metre. Not looked into: it is not a train disappearing.
- **One run stopped answering.** The first try of run 5 went silent about 900 to 1,300 s in: Chrome
  was still there but idle and the page never answered again. The same plan run again went through
  to the end, as did every other run (eleven long runs in all). The cause is not known; other
  sessions were running their own Chromes on the machine at the time, so the page being killed for
  memory is a guess. `dev/ds-watch.mjs` now notices a dead page and stops with an error instead of
  waiting, and shows the page's memory in its progress line (about 1 GB of heap, steady, through a
  whole run).

## How it was checked

- `node --check` on every changed file.
- `node dev/test-train-couple.mjs` (new): all passed. `node dev/test-trainphysics.mjs`: passed.
  `node dev/tag-test.mjs`: 72 passed, 0 failed.
- `node dev/ds-watch.mjs --plan "…"`: serves the folder on 127.0.0.1:8923, opens one headless Chrome
  (debug port 9483) on `index.html?gfx=medium&fresh`, clicks Private Game, loads `dev/ds-watch.js` into
  the page, follows the plan, prints a report, closes Chrome and stops the server. The plans used are
  in the tables above. A plan step can put the player somewhere (`go=lead`, `go=ride:steam`,
  `go=beside:diesel`, `go=far`), run simulated time (`run=1500`), run until something is true
  (`until=…`), list every train (`census`), and save a picture (`shot=name/steam`).
- `dev/ds-stall-check.js` (new, run with `eval=dev/ds-stall-check.js` in a plan): the two-minute rule.

## Not tested

- **Played by hand.** Every run was stepped by a script in headless Chrome at 0.1 s a step, without
  drawing between the stops; pictures were drawn at the stops. Nobody sat and watched it at 60 frames
  a second.
- **That this is what Jack saw.** The report gave no place or time. This cause fits "sometimes" and
  was the only thing found in about 100,000 simulated seconds of watching every car, but that is not
  proof it is the only way he has seen a train vanish.
- **Simple train physics in the browser** (only in the node test: nothing changes there, because the
  per-car lists are never made).
- **A real saved time of day.** Every load used `?fresh`. The catch-up a returning player gets
  (`dsFx.skip`) was called by hand in runs C and E instead.
- **Graphics settings other than medium**, and a phone.
- **Multiplayer.**
- **More than about one and a half D&S days** in one sitting (10,720 s is the longest).
- **Coupling on the other railways in the browser** (`addCar`, `prependCars`, `removeLastCar` are in
  the node test only).
- **The "before" run on main `2ec7727`.** The bug was reproduced on `08ea67e` and `1786ba7`;
  `src/train.js` and `src/dsops.js` are the same on all three, so it was not run a third time.
