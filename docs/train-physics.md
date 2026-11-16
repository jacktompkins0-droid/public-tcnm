# Train physics

Branch `claude/train-physics`. It was cut from the ten-car D&S branch (`claude/ds-ten-cars`, PR 14); that has since been
merged into `main`, and this branch is rebased on `main` with the ten-car trains in it.

Trains have weight now. The player's train is driven by a real model of traction, brakes, coupler slack and
curves; trains the game drives itself keep their timetables and get the look of it. A setting switches the whole
thing off.

## The setting

Two buttons in the tools column, next to Graphics, both remembered (`tcnm_train_physics`, `tcnm_train_derail`):

- **Train physics: Realistic / Simple.** Simple is exactly what the game did before (the old `drive()` is untouched
  and no car gets any extra motion). It changes at once, no reload.
- **Derailing: Off / On** (shown in Realistic).

**The default is Realistic with derailing off.** A young driver gets the heavy feel, the lean and the warnings, and
a curve taken too fast is a rough ride with a message, not a wreck. Wrecks are something you ask for.

## What is modelled (Realistic, the train you drive)

All the maths is in `src/trainphysics.js`: no drawing, no browser. `src/train.js` feeds it and poses the cars.

1. **Weight and traction.** Each car has a mass from its kind and length: engines 8.5 t a metre (steam 7.5), tenders
   6, loaded freight 6.5, coaches 3.4 (a builder can set `car.mass` or `car.kind` to say otherwise). An engine's pull
   is flat at low speed and falls as power / speed above that. Each train's pull and power are set once, from its
   own roster numbers and the consist it was spawned with: enough pull to start that consist at three quarters of
   the game's old acceleration, enough power to hold 1.15 times its cruising speed on the level. Couple more cars
   on and the same engine is slower; run it light and it is lively.
   **Adhesion:** the rail takes 8 % more than the engine's full pull when dry and level. Wet rail (rain: 58 % of
   dry; snow a little better) or a very steep grade puts full throttle over the limit at low speed: the wheels spin
   (you see the drivers race, and a message says so), the pull drops to 70 % of the limit, and it does not come back
   until you ease the throttle or hold **F** for sand.
   **Resistance:** rolling and air from a Davis formula per car, plus curve resistance, times 4 (the game's
   distances are short). Grades pull at 0.55 of their real weight, as they always have in this game, and a train
   still does not roll back down a hill by itself.
2. **Brakes.** **Space** is the train brake. The signal runs down the brake pipe at 45 m a second and each car's
   cylinder takes about 1.2 s to fill and 2.2 s and more to empty (longer on a longer train), so a long train bites
   late and lets go late. **Shift** is the engine's own brake: quick, engine only. **X** is still the emergency
   brake: faster down the pipe and 25 % harder. A loaded freight car's brakes are sized for the empty car, so it
   stops more slowly than a coach.
3. **Coupler slack.** Every coupler has 6 cm of free play, then a spring and a hard stop 11 cm further. The cars
   are simulated one by one in fixed steps of 1/240 s, so a start runs back through the train and a stop runs in,
   whatever the frame rate, and the hard stops mean cars cannot overlap or part. A coupler taking up its slack is
   a knock: you hear it and the car behind it nods.
4. **Curves.** The track is banked up to 6 degrees (from 300 m radius down) and the body leans in with it, then
   sways outward when the curve is taken fast. Every curve has a comfortable speed (sideways pull 1.6 m/s²), a
   rough speed (3.2) and a derailing speed (5.2): for a 100 m curve, 28, 40 and 51 mph. Over the comfortable speed
   the ride shakes and the prompt gives the curve's speed; with derailing on, 0.35 s over the derailing speed and
   the train comes off: it stops, the cars go over one after another toward the outside of the curve, a message
   says why, and **R** puts it back on the rails.
5. **Ride feel.** Each body sways and bounces a little on its springs, ticks over the rail joints every 12 m, dips
   its nose under the brakes and squats under power. All of it is small (under half a degree and a centimetre) and
   eased. The cab camera rides on the engine, so it gets the same motion. Two new sounds in `src/audio.js`:
   couplers knocking, and wheels over the joints (the game had horns and bells only, so there was no running
   sound to tie into).

## Trains the game drives

The autopilot trains, the traffic and the whole D&S dispatcher set a train's speed directly and always have. They
still do: **they are exempt from traction, slip and derailing, so they cannot stall, slip to a stand or come off, and
their timetables are untouched.** When one is within 350 m of the camera (or you are riding it) its cars follow the
head through the same coupler model, lean on the curves and ride on their springs, so they look the same as yours.
The slack fades out below 4 m/s on these trains, because the dispatcher couples and parks by where the cars are.

Cost: the full model runs only for the train you drive; the follower only for trains within 350 m; a standing train
is skipped; every other train is on the plain model.

## Walking on trains

Inside a car and on the end platforms the player rides in the car's own frame, so slack, lean, bounce and curves
carry them along with nothing extra. On a roof, the moving decks (`addTrainDeck` in `src/world.js`) are placed each
frame from the car's drawn position, so they follow the slack and the bounce too; `world.js` was not changed. The
decks stay level: on a leaning car the roof's edge is up to 0.2 m off the deck.

## Multiplayer

Each player simulates their own trains and publishes the head's place on the track, speed, reverser, throttle and
consist eight times a second (`mpPublishAllLocalTrains` in `src/main.js`); everyone else places that train from the
published place. That is unchanged, so two players see a train's head in the same place under either setting.
What is not shared is the few centimetres of slack per coupler and the body motion: a friend's train is drawn
with its cars at their plain spacing (the tail can be up to about half a metre from where its owner sees it).
One field was added to what is published: `der`, so a train that is off the rails lies on its side for friends as
well and stands up when it is re-railed. **Nothing was written to the live backend in testing:** the friend's-train
path was run in a solo game by marking a local train as remote (it tipped to 44 degrees, did not move, and
stood up again). A real two-player session was not run.

## Files

- New: `src/trainphysics.js`, `dev/test-trainphysics.mjs`, this file.
- `src/train.js`: `physics()`, `driveReal()`, `follow()`, `poseFx()`, `tipPose()`, `derail()`, `rerail()`; `place()`
  adds slack, lean, pitch and bounce; the wheels of a slipping engine spin fast.
- `src/main.js`: which trains get the physics, wet rail from the weather (read only), Shift and F while driving,
  R to re-rail, the sounds and messages, the two buttons, one published field. `src/audio.js`: two sounds.
  `index.html`: the key list.
- Not changed: `src/dsops.js`, `src/npc.js`, `src/world.js`, `src/player.js`, `src/multiplayer.js`, any graphics file.

## Checks

**Node** (`node dev/test-trainphysics.mjs`, ten tests, all pass): weights; pull flat then falling with speed, power
limited; a train reaches about its cruising speed, a light engine is livelier and a heavy train slower; a heavy
train starts on a 2 % grade and does not roll back; wheel slip on wet rail, cured by easing off or by sand, and not
on an ordinary dry hill; stopping distance grows with speed, weight and on a downgrade and is shorter in emergency;
the last car of a long train brakes later and the engine brake is quick; slack never leaves its stops at 240, 60,
30, 12 and 5 frames a second and gives the same answer at 30 and 60; a game-driven train's head keeps its given
speed while the cars follow; curve speeds and lean.

**Driven in the game** (headless Chrome, the game's own loop at 30 steps a second, weather held dry, on the
westbound main: a level stretch, a 1.4 % climb, a 2.1 % descent, and its tightest curve, 101 m radius):

| | Light passenger (Snowflake Express, 4 vehicles, 233 t) | Heavy freight (Big Red Freight, 7 vehicles, 420 t) | D&S steam, ten cars (11 vehicles here, 469 t) |
|---|---|---|---|
| **Realistic:** from a stand to cruising speed | 17 m/s in 102 s, 1,302 m | 15 m/s in 120 s, 1,381 m | 13 m/s in 118 s, 1,191 m |
| Realistic: train brake to a stand, level | from 17 m/s: 98 m, 11.1 s | from 15: 98 m, 12.4 s | from 13: 76 m, 10.8 s |
| Realistic: a minute up the 1.4 % grade from a stand | 13.2 m/s, 544 m | 11.0 m/s, 448 m | 9.4 m/s, 388 m |
| Realistic: train brake from 12 m/s on the 2.1 % descent | 56 m, 8.7 s | 73 m, 11.5 s | 73 m, 11.0 s |
| Realistic: the 101 m curve at full throttle | 12.7 m/s in it, lean 7.0° | 10.9 m/s, 7.3° | 9.6 m/s, 7.6° |
| **Simple:** full throttle for 4 minutes | tops out at 10.8 m/s (never reaches 17) | 9.3 m/s | 8.5 m/s |
| Simple: brake to a stand, level | from 10.8: 27 m, 5.3 s | from 9.3: 23 m, 5.2 s | from 8.5: 21 m, 5.2 s |
| Simple: a minute up the grade | 10.6 m/s | 8.6 m/s | 7.8 m/s |
| Simple: brake from speed on the descent | from 12: 36 m | from 9.9: 27 m | from 9.2: 25 m |
| Simple: the curve | no lean, no limit | same | same |

The curve's speeds: comfortable 12.7 m/s, rough 18.0, derailing 22.9. None of the three trains reached the rough
speed there on its own power from 500 m back.

Two things this table shows that are a change, not a bug: in Simple a driven train has always topped out near
10 m/s whatever its roster cruise speed, because of that model's heavy drag; in Realistic a train reaches its
cruising speed, so **a train you drive is faster flat out than before, and takes three to four times as far to stop.**

- **Wet rail** (rain forced on, the freight from a stand on the level, 30 s): full throttle slipped the whole time
  and reached 4.3 m/s; notch 4 did not slip and reached 5.3; full throttle with sand reached 9.9.
- **Derailing on:** the passenger train, given four times its power for the test, entered the curve and came off
  at 23.7 m/s (derailing speed 23.1), stopped, cars tipped 44°. R stood it up again. Picture `train-physics/derailed.jpg`.
- **Slack:** on starting, the hardest coupler knock was 0.3 to 0.5 m/s on the three trains; the last car of the
  twelve-car freight in the node test starts 0.95 s after the first.
- **Walked a moving train** (the ten-car D&S steam train, physics on, the player aboard): from the first coach to
  the last and back across all nine pairs of end platforms, once while it started (0.4 to 11.5 m/s), once while it
  stopped (8.9 to 0), once on a curve (212 m radius, the car leaning 7.4°, up to 0.38 m of slack under the player).
  The player never left the floor or the middle of the walkway. Pictures `train-physics/*.jpg`.
- **The D&S railroad, ten-car trains, physics forced on for every one of its trains, 4.5 game days fast:** no train
  held, no rescue, no warning, no car out of place, nothing nearer than 3.98 m to another train; days began at
  8,963 / 15,903 / 22,883 / 30,563 s (without the physics: 8,883 / 15,843 / 22,883 / 30,563). Most slack seen 0.45 m,
  most lean 7.9°.
- **Every roster train builds:** 310 entries, 1,331 cars, no failure.
- **Frame time, five trains running nose to tail under the autopilot with the camera beside them** (average of 150
  frames, twice each): Simple 15.3 and 25.1 ms, Realistic 17.0 and 18.1 ms; the game logic alone 2.96 and 3.33 ms
  in Simple against 3.01 and 3.43 ms in Realistic. The physics costs about 0.1 ms; the rest is noise from the
  machine (other games were running on it).
- **After rebasing on `main`** (which by then had the ten-car trains and tag mode merged): the quick driving run, the
  wet-rail run and the derailing run gave the same numbers, and two more D&S game days with the physics on ran with no
  train held and no rescue (nothing nearer than 3.4 m to another train in that run).
- Console clean in every run.

## Not tested, or known

- Everything was run in a headless browser on one Mac; nobody has driven it with their hands or heard the sounds.
  The two new sounds were never listened to.
- A real two-player session (see Multiplayer).
- The engine brake, the reverser and the emergency brake were tested in node only, not in the game.
- Driving off the main line (branches, the high line, yards), junction switches under a slack train, turntables,
  coupling and uncoupling cars while moving, saved games.
- Touch controls have no button for sand or the engine brake.
- On the hills of the main line a train in the rain will slip at full throttle: that is intended, but nobody has
  judged whether it is fun for the owner.
- Realistic changes how fast a driven train goes and how far it takes to stop (table above). The game's speed
  limits and station distances were not retuned for it.
- Roof decks stay level under a leaning car, and a derailed train's roofs can still be stood on.
- Only the train you are on makes the new sounds; a passing train is silent as before.
