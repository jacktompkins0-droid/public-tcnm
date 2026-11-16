# Particles and weather: steam, smoke, rain, snow, dust

Branch `claude/gfx-particles-weather-776d74`, 15 November. One of several graphics sessions run side by
side; this one owns `src/gfx/smoke.js`, `src/gfx/clouds.js`, `src/weather.js` and the new files below.
Pictures are in `docs/gfx-particles-weather/` (`before-*`, `ultra-*`, `medium-*`).

## What was built

**`src/gfx/smoke.js` (rewritten): one pool for engine smoke, steam and dust, one draw call.**

- A working steam engine throws a dark plume in beats (four to a turn of the drivers, merging into a
  steady roar above about 9 m/s). It rolls, swells, breaks into wisps and whitens as it drifts back over
  the train. White exhaust steam is mixed in, more of it when the engine is working lightly.
- How hard it smokes follows the throttle notch, how fast the engine is gaining speed, and whether it is
  under a driver at all. A cold engine standing with nobody on it does not smoke (as before).
- Each puff has a small bump map, so the sun lights one side, the underside is in shade, and the thin
  edges shine when you look towards the sun. Colours come from the same sun and sky colours the rest of
  the scene uses (`GFX_LIGHT`), so it is warm at golden hour and dim by moonlight. At night the smoke
  right at the stack has a dull red underlight from the fire.
- Starting away (under 3.5 m/s, working), white steam blows out sideways from the cylinders and fades
  into the ground instead of being cut by it.
- The whistle (H in a steam engine) blows a jet of white steam: `smoke.whistle(loco)`.
- Diesels: a thin haze when idling, a sooty burst when notched up, a thin dark plume at full throttle.
- Smoke is left behind in the world at the speed of the wind, so it trails correctly at any speed and
  when backing up. Under a tunnel roof it stops rising, spreads along the roof and is dark (no sky to
  light it). "Under a roof" is found from the drawn ground being higher than the rails, which is true
  in every kind of tunnel in the game and nowhere else.
- Dust: a train doing more than 5 m/s in the desert (the middle band and the Arizona plateau) rolls up a
  pale dust wake behind its last car and along its sides; in the snow country the same thing is powder
  snow. No dust while the ground is wet after rain. Road traffic near you in the desert leaves a lighter
  dust trail (`weatherFx.setRoads`).
- The pool is a fixed set of typed arrays. Nothing is allocated after start-up; only the live puffs are
  uploaded each frame; the oldest puff is reused when the pool is full.

**`src/gfx/precip.js` (new): rain, snow, splashes, drops on the cab glass.**

- `Precip`: every drop's place is worked out on the graphics card from a fixed random seed, so the
  processor sets a dozen numbers a frame however many drops there are. Streaks point the way the drop
  moves past the camera: they lean with the wind and lie back when you ride a fast train. Snow uses the
  same code with a short "shutter": round flakes that sway, big soft ones close to your face, pin-points
  far away. Nothing falls inside the car you are sitting in, or in a tunnel.
- `Splashes`: little rings and crowns where rain lands on the ground near the camera (Ultra and High).
- `GlassDrops`: still drops that swell and dry, and drops that run down leaving a trail, on the cab
  windows when you drive from inside in the rain. The glass wets over a few seconds and dries slowly.

**`src/weather.js`**: now decides the weather and keeps a small shared record current
(`FX` in `src/gfx/particles.js`): wind (blowing the way the clouds drift, in gusts, harder in a shower),
sun direction, rain, snow, how closed the sky is, how wet the ground is. Snow comes and goes in
flurries, and no longer falls on the Arizona desert. New for tests and filming:
`weatherFx.force({ rain: 0…1 | null, snow: 0…1 | null })`, and `weatherFx.state.rain / snow / overcast / wet`.

**`src/gfx/clouds.js`**: the clouds follow the weather. As a shower comes on (they start to gather about
28 s before it) every cloud swells, sinks a little and turns grey; they thin out again afterwards. A
grey lid sits over the snow country while it snows. Clouds are now drawn before every other
see-through thing, so they never show through smoke.

**`src/gfx/particles.js`** (new): the budgets and the shared `FX` record.

| | Ultra | High | Medium |
|---|---|---|---|
| Smoke, steam and dust puffs | 1500 | 900 | 300 |
| Rain streaks | 7000 | 4000 | 1100 |
| Snow flakes | 6000 | 3500 | 900 |
| Splash shapes | 240 | 140 | off |
| Layers of drops on the glass | 2 | 2 | 1 (still drops only) |
| Distance an engine still smokes at | 1100 m | 800 m | 450 m |
| Puffs an engine makes, against Ultra | 1 | 0.7 | 0.38 |

No new downloads and no new textures from disk: the one puff picture (128 × 128) is drawn at start-up.
Memory added is under 1 MB on Ultra (typed arrays and three small vertex buffers).

## Lines changed in shared files

- `src/train.js`: `emitSmoke` hands over to `pool.emitTrain` (1 line; the old body is still there for a
  pool without it).
- `src/roads.js`: `buildRoads` also returns `roads` (1 word).
- `src/main.js`: `weatherFx.setRoads(roadsFx.roads)`; the weather update call passes the camera, the car
  you sit in and whether you are driving from the cab; H in a steam engine calls `smoke.whistle`.

## What I would like from `realism.js` (not done here, it is another session's file)

1. **The scene depth as a texture** for the see-through pass. With it, puffs and rain could fade where
   they meet any solid thing (a few lines in the smoke shader). Today smoke only fades into the ground
   it was made on and near the camera; where a puff crosses a boiler or a cutting wall it is a hard line.
2. **The scene colour as a texture** (a copy taken before the see-through things are drawn). With it,
   diesel exhaust could bend the picture behind it (real heat haze) and the drops on the glass could
   show the world upside down inside them. Today the diesel "haze" is thin smoke and the drops are
   drawn as a dark rim and a bright glint.

`FX.wet` (0 … 1, wets in 5 s of rain, dries in about 70 s) is there for whoever owns the ground and
water shaders to darken wet ground or add puddles.

## How it was checked

`dev/fxtest.js` is a small test rig (nothing in the game loads it). In the console of a loaded game:
`await import('/dev/fxtest.js')`, then `fx.scene('steam' | 'diesel' | 'dust' | 'snow' | 'rain')`,
`fx.view('wide' | 'close' | 'front' | 'far' | 'tail' | 'cab' | 'cabL' | 'cabR')`, `fx.shot(name)`,
`fx.cpu()`, `fx.gpu()`, `fx.time()`.

Looked at in pictures, on Ultra and on Medium (`?gfx=medium`), with the same scenes run on an untouched
copy of `main` for the "before" set: a steam engine working hard from trackside (wide and close) and
from its cab, the plume at night, a diesel at full throttle, rain from outside and from inside a diesel
cab, snow on the Colorado main line, dust behind a freight at Cactus Flats. Also looked at while
building, but not kept as pictures: the cylinder steam when starting and smoke flattening under a tunnel
roof on the Colorado main line. No errors in the console in any run (last checked on Medium after the
rebase on `main`). Golden hour was not looked at properly: the "sunset" sky was still blue in the test.
`node --check` passes on every changed file.

After the bug sweep, the shadows and night lighting, the trains and the buildings work were merged into
`main`, this branch was rebased on it (no conflicts) and loaded once more on Ultra: steam by day and by
night (with the new headlight beam), rain from outside and from the cab. All as before, no errors in
the console. Medium was not loaded again after that rebase.

## Cost

Measured twice. The Mac was running other game sessions both times (load average 10 to 60) and the
browser pane was hidden, so no frame time here is what a player would see; a frame took 45 to 150 ms
for reasons that have nothing to do with this change.

**Second pass (the one to trust): effects drawn against effects hidden, every other frame.** Same scene,
same page, the order swapped each pair, so the machine's drifting load hits both sides alike. The
picture was held at the quality level's full resolution (the game's governor had quietly dropped Ultra
to 0.6 of it, which would flatter any effect). `fx.fullRes()` then `fx.paired(n)` in `dev/fxtest.js`.

| Scene | Level (canvas) | Pairs | Frame, effects hidden | Extra with effects drawn |
|---|---|---|---|---|
| Steam engine working, close | Ultra (2560 x 1440, occlusion on) | 110 | 78 ms | 0.2 ms, give or take 0.5 |
| Driving in the rain, from the cab | Ultra (2560 x 1440) | 50 + 70 | 80 to 84 ms | 0.6 ms give or take 0.5; median 0.8 in both runs |
| Steam engine working, close | Medium (1600 x 900) | 100 | 91 ms | nothing measurable (-0.6 ms, give or take 2.5: a noisy run) |
| Driving in the rain, from the cab | Medium (1600 x 900) | 90 | 56 ms | 0.5 ms, give or take 0.7; median 0 |

Add the effects' own update code, which runs either way and was timed directly: about 0.1 ms a frame on
Medium and 0.4 ms on Ultra with about 470 puffs alive (the old code took about 0.02 ms). So against
having **no** smoke or weather at all, the new effects cost roughly 1 ms a frame on Ultra and about half
a millisecond on Medium, on a machine that was three or four times slower than normal. The old effects
were not free either, so the change from `main` is smaller than that. As a share of the frames measured
here that is about 1 %; on a quiet machine both the frame and these costs shrink, and the share should
stay in low single figures, inside the 5 % asked for. What this does **not** give is a true frame time
at 60 frames a second on an idle machine; that is still worth one run when nothing else is going.

**First pass (kept for the record, not to be relied on):**

| | Before | After |
|---|---|---|
| Whole frame, Ultra, steam trackside (median of 100, hand-driven frames) | 45.4 and 49.7 ms | not comparable: 75 to 150 ms with the machine three to five times busier |
| Processor time for all the effects, a frame | about 0.02 ms (smoke 0.006, weather 0.015) | Medium 0.10 to 0.13 ms; Ultra 0.38 to 0.40 ms |
| Graphics-card share of the frame for the effect draws (timer queries), rain from the cab | Ultra 2.5 % | Ultra 1.8 %; Medium 5.6 % |

The timer-query figures swing with what the other sessions were doing at that moment.

One thing found on the way that affects every effect: in the driving cab the three windows are live
pictures (`src/cabinterior.js`), so the whole scene is drawn four times a frame there. Everything
see-through, these effects included, is paid for four times in the cab.

## Not tested

- Touch devices and a real tablet (Medium was run on a desktop with `?gfx=medium`).
- The High level (only Ultra and Medium were loaded).
- Road-traffic dust was written and runs without error, but I did not find a car on a desert road to
  look at it.
- The whistle steam was looked at once (`medium-whistle.jpg`: a string of separate white dots); it was
  then made denser and bigger, and that last change was not looked at again.
- Smoke was watched flattening under the roof of one tunnel (the straight one on the Colorado main line,
  south slope). Making it dark in there came after, and was not looked at in a picture. The curved
  bores and the Durango & Silverton tunnels were not visited.
- Rain and snow seen from inside a coach, the lounges or the sleeper (only the driving cab was looked at).
  The lounges and the sleeper do not tell the weather which car you are in, so rain may fall inside them
  as it did before.
- Multiplayer, and a long play session (hours) for anything that drifts.

## Known to be wrong or weak

- The overcast is still thin: 46 clouds cannot close the sky, so a shower has grey clouds in a hazy sky
  rather than a real lid. A proper overcast needs a sky-dome layer in `realism.js`.
- Looking straight along a plume inside a tunnel, the puffs read as rings.
- Drops on the glass are drawn on the forward and side window pictures and anywhere you see past 3.2 m;
  they do not follow the shape of each pane, and there are none in coaches.
- From a steam engine's cab you mostly see the boiler; the plume is above the roof. That is the cab, not
  the smoke.
- Splashes land on the drawn ground only, not on roofs, platforms or the train.
- `meshHeightAt` (world.js) makes a small closure each call; the splashes call it about 700 times a
  second on Ultra in rain. It is cheap, but it is the one place a frame of this still allocates.
