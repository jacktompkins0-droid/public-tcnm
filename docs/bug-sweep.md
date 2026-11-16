# Bug sweep, 15 November 2026

Branch `claude/bug-sweep-a2f331`. One pass over the whole game looking for errors and for things
that do not look right. Eight problems were fixed (one commit each, re-checked in the browser);
the rest are written down here and left, because they sit in another session's files, need a
redesign, or are a matter of taste.

Severity words used below: **breaks play**, **looks wrong**, **minor**.

## How it was checked

- Served with `python3 -m http.server`, played in the desktop app's browser pane, one tab.
- `window.TCNM` hooks: `TCNM.step()` to run frames by hand, `TCNM.gfx.snap()` and `TCNM.gfx.topDown()`
  for pictures from any point, `TCNM.diag()`, `TCNM.blockerDiag()`, `TCNM.overlap()`,
  `TCNM.cotaFx.checkClear()`.
- Each place: the player was put there (`player.spawn`), 25 to 40 frames were run so the land and the
  far-object culler caught up, and a picture was taken from 95 m up and 150 m back. Suspects got a
  closer picture, a straight-down picture, or a measurement.
- Pictures were small (four to a screen). Small faults (a lamp 20 cm off the ground, a mirrored sign)
  would not show at that size. See "Not checked" at the end.

## Fixed

### 1. Far objects vanished for good on Ultra and High — breaks play
- **Where:** everywhere more than about 620 m from where you were when the game loaded. Seen first at
  the Cookie Factory (1540, -560), Crayola Factory (760, -538), Fort Sentinel (60, 1180) and six of
  the twelve glass estates, which were empty lots.
- **What:** the occlusion pass (`GTAOPass`) saves every object's `visible`, hides the see-through ones,
  draws, and writes the saved values back. For meshes managed by `src/gfx/cull.js`, `visible` reads as
  "the game's flag AND not too far", so the pass wrote "hidden" into the game's own flag of every mesh
  that was far away during any occlusion frame. Those meshes stayed hidden when you came near.
  In one session 6,660 of 6,934 managed meshes were stuck off.
- **Reproduce (before the fix):** load on Ultra, wait a few seconds, go to the Cookie Factory with the
  go-to menu. The island is bare. `?gfx=medium` has no occlusion pass and was not affected.
- **File:** `src/gfx/cull.js` (`adopt`), `src/gfx/realism.js:218` (`gtao.overrideVisibility`),
  `lib/addons/postprocessing/GTAOPass.js` (`restoreVisibility`).
- **Fix:** `guardVisibilityPass(pass)` in `cull.js` makes the pass read the game's own flag while it
  saves; `main.js` applies it to `gfx.gtao`. `realism.js` was not edited (another session owns it). If
  the occlusion pass is rebuilt there, keep `gfx.gtao` exposed or call `guardVisibilityPass` on the new
  pass. After the fix, with occlusion on: 284 hidden (the ones the game hides itself), 5,009 far.
- **Commit:** "Stop far objects vanishing for good on Ultra and High".

### 2. The Harbor Spur had 16 m of rail and no way in — breaks play
- **Where:** Harbor Spur, switch at (1900, -90), Harbor station (1890, -393).
- **What:** the switch position on a spur was found with a nearest-point search. The Harbor loop comes
  back past its own switch on the way out, and the search picked that second pass (986 m along the
  spur instead of 160 m). Rails were drawn from 986 m to 1002 m only. The other 830 m were bare
  ballast. A train sent down the spur was put on at 986 m and went straight back to the main, so
  Harbor station could not be reached.
- **File:** `src/main.js`, where `spurs` is built (`sJSpur`, `viewEnd`).
- **Fix:** look for the switch in the first half of the spur and the merge in the second half. The
  other ten spurs get the same numbers as before (checked). Tested: a train took the switch, ran the
  loop, stood 24 s at Harbor's platform, rejoined the main and stopped at Bandera.

### 3. Shadow Key island flickered in stripes — looks wrong
- **Where:** Shadow Key (3650, 2080). **File:** `src/spyhq.js`.
- **What:** the sand disc and the grass disc had their tops at the same height. **Fix:** grass 15 cm higher.

### 4. Bridal Veil Falls stood on the Telluride tracks — looks wrong
- **Where:** (-3782, -1238). **File:** `src/telluride.js` (`buildFalls`).
- **What:** the cliff's north wing (26 m tall) stood on yard track 12 and its corner reached the main
  line; ten lines that share that track showed up in `TCNM.blockerDiag()`.
- **Fix:** the whole falls is 20 m further south (CZ -1218). No track is inside a blocker near
  Telluride now. A pine now stands close to the cliff face (minor, left).

### 5. Trees standing in the sea off Sandy Pier — looks wrong
- **Where:** the Gulf east of Sandy Pier, about (2700 to 3200, -500 to 500). **File:** `src/world.js`.
- **What:** `SITES.gulf` is not in `siteClear`'s keep-out list, so oaks grew from the sea bed (5 m down)
  with their crowns above the water.
- **Fix:** in `makeInstanced`, a tree whose spot is on the floor of a water basin is drawn with no size.
  It keeps its place in the random sequence, so no other tree, rock or cactus in the world moves.
  (Adding the Gulf to `siteClear` would have moved every tree after it.)

### 6. Three trackside industries stood on yard tracks — looks wrong
- **Where:** Bandera grain elevator (1520, -159), Cactus Flats oil tanks (129, -260), Eagle Pass mine
  tipple (-1749, 149). **File:** `src/structures.js` (`buildYardAndIndustries`).
- **What:** each was set 12 to 18 m beside the main. Yard tracks 1, 2 and 3 were later laid 12 m from
  the main at the same spots.
- **Fix:** 21 to 22 m out. `TCNM.blockerDiag()` finds no track inside them.

### 7. The Bandera Glass Estate stood on the Lone Star Farm spur — looks wrong
- **Where:** (1100, -280). **File:** `src/glassmansions.js` (`SITES`).
- **Fix:** moved to (1050, -310), level ground 36 m from the nearest track.

### 8. Walking: S spun the player on the spot, and the arrow keys did nothing — breaks play
- **Where:** anywhere on foot. **File:** `src/main.js`, the `mode === 'walk'` branch of `frame()`.
- **What (S):** with the mouse still for 1.2 s the camera swings round behind the walker. Holding S
  turns the walker to face the camera; the camera then swings behind them, which turns "back" round
  with it, every frame. In a 3 s test S moved 0.4 m where W moved 11.6 m.
- **What (arrows):** the key list on the loading screen says the arrow keys walk. On foot they were
  not read (0.0 m).
- **Fix:** the camera stays put while a walk-back key is held, and the arrow keys do what W, A, S and D
  do. After: W 17.5 m, S 17.5 m, ↑ 17.6 m, ↓ 17.6 m in 3 s. (Both faults are in the same eight lines,
  so this is one commit.)
- **Left:** A and D with the mouse still walk in a tight circle (3.7 m in 3 s), because the camera
  follows the turn. That is how a "turn" key behaves and may be meant; it was not changed.

## Found and left

### Track and buildings in the same place

| # | Where | What | Severity | Likely file | Why left |
|---|---|---|---|---|---|
| L1 | Port of Houston (3300, 1300) | The whole refinery (15 tanks, process unit, hardstand, pipe racks) stands on the floor of the ship channel, 3.2 m under water. The yard is placed at (3240, 1300); `SITES.shipchannel` is x 3140 to 3460, so it is in the middle of the channel, not on its west bank as the comment says. Both tankers float inside the same rectangle. | looks wrong | `src/houston.js` `buildPort`, `src/route.js` `SITES.shipchannel` | Needs the channel or the refinery moved; the tankers and wharves depend on both |
| L2 | Galveston, The Strand (2660, 1886), (2690, 1886), (2788, 1886) | The trolley loop runs through two of the Strand buildings and the Galveston link track (connector-3) through a third | looks wrong | `src/galveston.js`, trolley points in `src/route.js` | Buildings or track must move; the building session owns the old town files |
| L3 | Maroon Creek Club (-1245, 1136) | The Aspen line runs across a fairway and through a putting green | looks wrong | `src/golf.js`, `SITES.aspengolf` | Course or line needs relaying |
| L4 | Six station depots | A link track laid later runs through the depot building: Monster Truck Arena (2896, 1175), Cape Texas Spaceport (646, 1605), Cheyenne (5199, 3390), New Braunfels (790, 1146), Barstow (-11249, 2095), Mission Control (853, 1708) | looks wrong | `src/structures.js` (depot is always 9.5 m to one side of its own track) | Needs a per-station "which side" choice for platform, depot, sign, lamps and pad together |
| L5 | Jack's Airport little railway, about (-3750, -3350) | `blockerDiag` reports seven blockers on the line (track `#146`). The one picture taken showed only the terminal roof | not confirmed | `src/jacksrail.js` | Not looked at closely |
| L6 | LEGO Factory (480, -380); museum and engine houses | Track runs into the building on purpose | fine | | By design |

### Track shape

| # | Where | What | Severity | Likely file |
|---|---|---|---|---|
| L7 | Moose Hollow (41, -1558) | The North Star line kinks at the station (5.7 m radius). The straight platform lies across the bend and a train standing there is bent in a V | looks wrong | `src/route.js` North Star points |
| L8 | Kinks reported by `TCNM.diag()` (radius under 10 m) | wimberley 2.7 m at (-230, 1375); spur-farm 2.6 m (1166, -206); spur-cedardraw 2.6 m (375, -264); spur-carson 2.8 m (-9820, -1864); spur-ely 2.8 m (-11346, -1604); connector-17 3.0 m (-1308, 868); spur-f1 3.7 m (1276, 211); connector-13 5.3 m (791, 312); connector-15 8.6 m (777, 968); heritage 9.4 m (-3506, -1236) | minor to looks wrong | `src/route.js`, `src/connectors.js` |
| L9 | Ground over the rails from `TCNM.overlap()` | summit (-2800, 381) 1.2 m for 39 m; wimberley (84, 1925) 1.0 m for 36 m; aspen-branch (-1346, 1498) 4.1 m for 36 m; eaglebypass (-1270, -794) 3.4 m for 3 m; utahmain (-3659, -1215) 27.9 m for 12 m. In the pictures the first three look fine (the high ground is the side of a cutting) and the last is a tunnel mouth under Telluride. | minor | `src/world.js` |

### Places that look wrong as a whole

| # | Where | What | Severity | Likely file |
|---|---|---|---|---|
| L10 | Wyoming and Montana: Cheyenne (5200, 3400), Laramie, Devils Tower, Miles City, Billings | The land there is below sea level. Each station is on a narrow causeway in open water; Devils Tower (6460, 3760) and Old Faithful (6196, 4456) stand in the sea | looks wrong | `src/world.js` height, `src/wyoming.js`, `src/montana.js` |
| L11 | Las Vegas (-10687, 1523) | Black box towers in a crater in a snow field; at night only the roof tops light up. The station (-10552, 1717) is 240 m away with nothing round it | looks wrong | `src/vegas.js` (old box buildings: the building session) |
| L12 | Pacific stations: Santa Barbara (-14036, 498), Stockton (-13422, -1296), Donner Summit (-7800, -1996), St. George (-6000, 216) | Snow-white ground; Santa Barbara's town is laid over a ridge; Stockton, Donner Summit and St. George have plain coloured cubes for buildings, Stockton's on a cliff face | looks wrong | `src/towns.js` and the Pacific land in `src/world.js` |
| L13 | New Braunfels Speedway (1010, 1130) | One huge plain grey box | looks wrong | `src/karting.js` (building session) |
| L14 | Canyon Gate (-1010, -300) | Houses on a steep mountain side | minor | `src/towns.js` |
| L15 | Cactus Flats (250, -266), Bandera (1650, -150) | Short road loops that end in open ground | minor | `src/roads.js` |
| L16 | Cape Texas Spaceport station (650, 1611) | Two dark flat slabs on the ground beside the platform | minor | not traced |
| L17 | New Braunfels (930, 1050), Crystal Cathedral (-920, -440) | A flat dark triangle lying on the hillside at each | minor | not traced |
| L18 | Great Cavern / Crystal Cathedral (-960, -440) | Large black patches of ground beside the mine tracks (may be the cave openings seen from above) | not confirmed | `src/arkansas.js` / mine files |
| L19 | Night, no lights | Galveston's Strand, Wimberley, Jack's Mansion (no lit windows), Vegas | looks wrong | `src/galveston.js`, `src/wimberley.js`, `src/jackmansion.js`, `src/vegas.js` |
| L20 | Snow | Snowflakes close to the camera draw as large white balls | minor | `src/weather.js` (another session) |

### Other

- **Private flight:** during the roll the plane's centre read 2 m under `heightAt` at one point between
  San Antonio Field and Austin Municipal. Not looked at in a picture. Minor. `src/main.js` flight path.
- **Graphics button:** asks with a browser `confirm()` and reloads. It could not be driven by script, so
  the presets were loaded with `?gfx=` instead.
- **Stepping speed:** after a 400 s scripted run and a switch to night, one frame of game logic took
  65 ms where it had taken 15 ms. Not traced; it may be the night lights or something that grows.
  Worth a look by the performance session.

## Checked and found fine

- **Loading:** Private Game on Ultra with `?fresh`, and on Medium with `?gfx=medium&fresh`. No console
  errors or warnings, 193 requests, none failed, no missing asset. JS heap 1.2 GB (Ultra) and 2.2 GB
  (Medium, later in the session).
- **Trains:** all 306 `TCNM.ROSTER` entries (1,300 cars), 38 `ENGINES` and 57 `CARS` build without
  error. Every car's lowest point is between -0.1 and 0.0 m (wheel flanges just below rail top), none
  floats, none has a mirrored part (negative scale with one-sided material), none lacks a material or
  has bad numbers in its shape. One car is 4.6 m wide (`army` car 4, a tank on a flat car). Three sets
  were looked at in the model lab (`buildGenesis` with a box car, tank car and caboose; `amtrakfreight`;
  `comet`): wheels on the rail, no black or missing parts.
- **Places from above (136):** all 41 stations in `TCNM.stations`, the 12 spur and town stops, all 97
  `TCNM.discoverSpots` and the five big airports. Also COTA (pit lane, paddock, station), Durango town
  and yard, Silverton, two points on the D&S line, Jack's Mansion, Jack's Airfield, the Sky Mansion,
  Telluride Regional and New York. Apart from what is listed above, nothing floating, buried or
  overlapping was seen at that picture size.
- **`TCNM.cotaFx.checkClear()`:** no overlaps.
- **Running the railway:** 400 s of game time with all 78 trains, no error. 55 trains ran between 5 and
  9 km; the 23 that stood are parked by design (museum, D&S yard and spurs, tunnel specials, Jack's).
  No train left its track height by more than 3 m.
- **A flight:** San Antonio Field to Austin Municipal by private plane, 122 s, landed, player back on
  foot on the apron.
- **On foot:** walking, jumping, changing size with `[ ] - =`; never fell below the ground in the test.
- **Driving:** R puts you in the roadster; forward, steering and reverse work; E gets out.
- **Keys:** every key in the loading screen's list was pressed on foot, and the train keys in an engine
  cab. No error. K (Birthday Train) puts you in its cab, T switches ride and drive.
- **Day to night:** `setSky('night')`. Austin, Houston, New York, Durango, Silverton and Bandera light
  up (windows, depot, train).
- **On-screen buttons:** Reset (opens its dialog), How to play, Main line, Mini, All lines, Trains, Big,
  Graphics (asks before reloading). No error.
- **Multiplayer:** the menu opens (name box, Create room, Join with room code) with no error. No room
  was created or joined.

## Not checked

- **Eye level.** Only a handful of pictures were taken at eye level (COTA, Vegas, Silverton, New York).
  Z-fighting, signs that are mirrored or unreadable, things popping in close to the camera and camera
  clipping were not looked for in any systematic way.
- **Inside buildings.** No walk-in building was entered (terminals, Jack's Mansion, the mine, shops,
  subway stations, train interiors).
- **Real-time play.** The browser pane drew about one frame a second, so everything was run by stepping
  frames by script. Nothing was played with a real mouse and keyboard, and no flicker over time
  could be seen.
- **The other buttons** (Hangar, Store, Photo, Hide UI, Character, Build Train, Drive, Sky): the test
  clicked a Reset button by mistake and reloaded before reaching them.
- **Riding as a passenger** end to end, the D&S bus, the taxi, the streetcars, the subway, boats, the
  helicopter, airliner boarding with the suitcase, golf, karts, the race, jobs, the spy missions.
- **The tight-curve list** (L8): taken from `TCNM.diag()`, not looked at one by one.
- **Touch screens, a real GPU at full frame rate, High and Low presets.**
