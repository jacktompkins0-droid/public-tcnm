# Shadows and night lighting

Branch `claude/gfx-shadows-night-d74e84`. One of several parallel graphics sessions; this is its log
(kept out of `docs/OVERHAUL.md` so the sessions do not conflict). Pictures are in `docs/gfx-shadows-night/`.

## What changed

### 1. Sun shadows: cascades (`src/gfx/shadows.js`, new)

Before: one shadow map over a 380 m box around the player (9 cm texels on Ultra, 33 cm on Medium), nothing
beyond 190 m, and a 0.35 m bias that made shadows float off the things casting them.

Now the sun has two or three maps of the same size over boxes of growing size around the camera:

| Tier | Maps | Half-widths (m) | Texel near / mid / far | Texels held (before) |
|---|---|---|---|---|
| Ultra | 3 × 2048 | 36, 95, 320 | 3.5 cm / 9 cm / 31 cm | 12.6 M (16.8 M) |
| High | 3 × 1024 | 24, 90, 300 | 4.7 cm / 18 cm / 59 cm | 3.1 M (4.2 M) |
| Medium | 2 × 768 | 22, 150 | 5.7 cm / 39 cm | 1.2 M (1.0 M) |

- **No material was touched.** Each cascade is a normal `DirectionalLight` with a shadow (the game's `sun` is
  cascade 0). The one lighting chunk every lit material includes (`ShaderChunk.lights_fragment_begin`) is
  swapped once, before anything compiles: shadow-casting directional lights are lit as ONE sun, whose shadow
  comes from the smallest cascade the pixel is inside, blended into the next near the edge. Materials patched
  with `onBeforeCompile` (the shim, terrain, trees, water) include that chunk too, so they just work.
  **Rule this creates: the sun must stay the only directional light that casts a shadow.**
- Each box moves in whole texels (no shimmer while walking or riding) and sits a little ahead of the camera.
- Bias is now a few centimetres plus about two texels along the normal, per cascade.
- The near cascade is redrawn every frame; the wider ones take turns (`GFX.cascadeEvery`: mid every 2nd
  frame, far every 4th, never both in one frame).
- **Shadow maps are drawn once a frame.** three.js redraws them for every `render()` call, and the
  ambient-occlusion pass makes one, so on Ultra and High every shadow caster was being drawn twice a frame
  (more in the cab and the work room, which render extra views). This alone pays for the cascades.
- **Kilometre-wide meshes are skipped where they do not reach.** One merged mesh holds every town on the
  Durango & Silverton line (1.8 million triangles, `frustumCulled = false`, `src/dstowns.js:398`); it was drawn
  into the shadow map from anywhere on the map. Its real box is now tested against each cascade.
- `?csm=0` in the address, or `TCNM.gfx.cascades.setMode(false)` in the console, goes back to the old single map
  (used for the timings below).

### 2. Night (`src/gfx/nightlights.js`, new)

- **Light pools**: every lamp lays a warm disc on the ground under it; every lit window a paler patch in front
  of its wall. One instanced additive draw call for the whole map (about 1,200 pools from 2,900 registered
  sources; runway lights and rooftop beacons are left out by height). Pools land on the walkable surface
  under the lamp, or on the deck the builder stood the lamp on.
- **Real lights for the nearest lamps**: 2 point lights on Ultra, 1 on High, none on Medium, handed to the
  lamps nearest the camera and faded as you move. They are switched on only after dark (measured: four
  always-on lights cost 14% of a frame, so there are two and they are off by day).
- **Headlight beams**: each locomotive near you throws a soft cone down the track (stronger in rain), one
  instanced draw call (24 / 12 / 4 beams by tier).
- **Glare and markers**: headlights flare when they point at you; two red markers on the last car.
- Bloom is a little stronger and starts a little lower after dark, so lamps and headlights flare.
- The moon and night sky fill are dimmer than before (moon 42% → 30% of the sun, sky fill +0.75 → +0.45) so
  the lit places read as lit. `TCNM.gfx.tune` and `TCNM.gfx.night.tune` change these live.
- The driver's headlight spotlight is a tighter, soft-edged cone (it was a 60° flood that whited out the grass).

Hooks added in other files (all one or two lines):
`src/main.js` (`gfx.night.wire({ trains, groundAt, headlight })`), `src/nightlife.js` (`addNightLamp` and
`addNightWindow` also register a pool), `src/gfx/oldwest.js` (`Site.lamp` and lit window pictures),
`src/houstoncity.js` (street lamps). `src/gfx/settings.js` has the per-tier numbers.

### 3. Day to night

Everything fades on the same `dayness` the sky uses: pools, beams and glare come in between dayness 0.7 and
0.2; bloom between 0.6 and 0.15. Not watched as a continuous transition (see below).

## Frame time

The Mac was shared with other sessions running the game, and the same untouched scene measured anywhere from
33 to 118 ms depending on the minute. So the numbers that count are **back to back inside one running game**:
`setMode(false)` (old single map, shadows redrawn per render call, wide meshes not skipped, night effects off)
against the new set-up, alternating three or four times, 25 frames each, GPU forced to finish every frame,
resolution governor off, 2560 × 1440 drawing buffer on Ultra. Apple M5.

| Tier | Scene | Old: min / typical (ms) | New: min / typical (ms) |
|---|---|---|---|
| Ultra | Bandera station, midday | 83.0 / 105 | 72.6 / 82 |
| Ultra | Needleton (D&S), midday | 54.1 / 57 | 51.4 / 55 |
| Ultra | Downtown Austin, night | 53.5 / 68 | 41.9 / 43 |
| Ultra | Needleton (D&S), night | 35.1 / 40 | 35.8 / 39 |
| Medium | Bandera station, midday | 40.2 / 42 | 28.4 / 32 |
| Medium | Downtown Austin, night | 33.4 / 36 | 31.1 / 33 |

("typical" is the 10th-percentile frame of the best run, which is less noisy than the median here.)

Not slower in any scene measured; faster in most. For reference, the untouched `main` build measured on a quiet
machine at the start: station 33 ms, Austin 38 ms (Ultra, midday). Triangles drawn per frame over all passes,
Ultra midday, `main` → this branch: station 13.2 M → 9.0 M, Austin 12.0 M → 9.1 M, Needleton 11.0 M → 10.3 M.

Memory: shadow maps hold fewer texels than before on Ultra and High, about the same on Medium. New geometry is
one quad, one cone and a few thousand instance matrices. No new downloads.

## Tested

- Ultra and Medium load and run with no console errors and no shader compile failures.
- Looked at, Ultra: train and player shadows at midday and golden hour (attached to wheels and feet, no
  stripes), downtown Austin at golden hour and night, Needleton depot at night, a train's headlight and beam
  from the side at night, the cab of a moving train by day and at night.
- Looked at, Medium: train at midday, Austin and Needleton at night.

## Not tested, and known problems

- **High tier** was not loaded at all. It uses the same code with different numbers.
- **A real continuous dusk** was not watched; only the fixed "day", "sunset" and "night" skies. The first dusk
  on Ultra/High swaps to the shaders built for lamp lights; they are built during the loading screen's warm-up
  to avoid a hitch, but I did not time that moment.
- **Shadows of fast trains 36 to 95 m away** are redrawn every second frame (every fourth beyond 95 m). On a
  moving train that is up to half a metre of lag at 30 m/s. I could not judge it from still pictures.
- **Rain** (stronger beams) was not looked at.
- **No touch device** was used; Medium was forced with `?gfx=medium` on the Mac.
- Light pools are flat discs: on a kerb or a stair they cut through it. Lamps on a deck nobody registered as
  walkable use the height the builder gave; other cases fall back to the land under the deck and are hidden.
- City towers have no window spill (their windows are a texture, with no list of positions).
- Headlight height on locomotives is guessed from the body height, so the beam can start a little high or low.
- The cab view of some steam engines (for example "Heritage Excursion") is black, by day too. It is the same on
  `main`; not caused by this branch.
- The other sessions' note about the ambient-occlusion pass hiding far objects (`bug-sweep-notes.md`) applies
  to the Ultra pictures here: small far objects may be missing in them.

## For other sessions

- Do not add a second shadow-casting `DirectionalLight` (see the rule above).
- `src/dstowns.js:398`: that 1.8-million-triangle mesh is still drawn in the main and occlusion passes from
  everywhere on the map. Splitting it per town (or letting it be culled) would save about 3.6 M triangles a
  frame in Texas.
- To give a new lamp a pool: `addLamp(x, y, z, { color, floor })` from `src/gfx/nightlights.js`; anything using
  `addNightLamp` or `Site.lamp` gets one already.
