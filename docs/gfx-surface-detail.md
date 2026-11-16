# Surface detail and weathering for built things

Branch `claude/gfx-surface-detail-fcaeed`, 15 November 2026. One of several parallel graphics sessions; this
one owns `src/gfx/three-shim.js`, `src/gfx/materials.js`, the new `src/gfx/surface.js` and
`assets/textures/surface/`.

## What it does

Trains, buildings, bridges, rails and platforms were smooth, flat-coloured plastic up close. Now each pixel
of a built thing picks fine detail from what the surface is, and gets weathering on top:

| Surface (decided per pixel) | Fine detail (texture) | Weathering (no texture of its own) |
|---|---|---|
| Iron and steel (metalness above about 0.5) | fine pitting, uneven shine | rust blooming on bare dark iron |
| Wood (brown, not very saturated) | grain, running up and down on every wall | streaks, fading |
| Stone, concrete, brick, plaster, and anything else rough | grit | streaks, fading |
| Paint (saturated colour on a smooth material) | none by default (`TCNM_SURFACE.peel = 1` adds a faint orange peel) | streaks, fading, road dust low on rolling stock |
| Glass, lamps, anything with roughness under about 0.14 | none | none |

Weathering is: dirt and rain streaks running down upright faces, broad uneven fading, rust on bare iron, and
a dust band from the rail up to about 1.6 m on rolling stock (`TRAIN_MAT` only).

Everything is in the one shared shader path, so no model builder was touched.

## How it works

- `src/gfx/three-shim.js` now gives every `MeshStandardMaterial` and `MeshPhysicalMaterial` in the game the
  same shader hook the swapped `MeshLambertMaterial` already had (`hook()`), so rails, facades, roofs and
  trim are covered as well as the vertex-coloured models. A material that sets its own `onBeforeCompile`
  afterwards (terrain, water, trees, clouds) replaces the hook and is untouched. See-through materials are
  skipped. `material.userData.tcnmDetail = 0` opts a material out (people's `CHAR_MAT` and the lit car
  interior are opted out in `materials.js`).
- The existing colour rules (iron / brass / glass / paint) are unchanged for the vertex-coloured models.
  They now also run, read-only, on every other material (from its final colour, texture included) so the
  detail knows what it is looking at.
- `src/gfx/surface.js` holds the shader pieces, the texture loader and the tunables.
  - **Mapping:** in the model's own space with the model's scale taken out, two of the three axis
    projections blended (bi-planar), so no UVs and no seams, and the detail rides with a moving train.
    Flat faces square to the axes need only one texture read.
  - **Far from the origin:** big static meshes are built in world coordinates up to 15 km out, where a
    32-bit float cannot hold a millimetre. The vertex shader shifts the mapping by whole 16 m steps
    towards the camera; every tiling repeats within 16 m, so the shift is invisible.
  - **Up:** streaks and the dust band follow the world's up, worked out per model, so a floor made from a
    turned plane does not get sideways streaks.
  - **Distance:** fine detail fades out between 40 % and 100 % of its reach (55 m on Ultra, 38 m on High)
    and its texture reads are skipped beyond that; streaks fade by 120 m, the rest of the weathering by
    340 m. Strength is also varied by low-frequency noise so the tiling never lines up.
  - **Borders between kinds** fade to nothing on both sides, so two shades of one paint never show a hard
    line.
- **Quality tiers:** read from `GFX.quality` in `settings.js` (that file was not edited). Ultra and High:
  on. **Medium: none of it is compiled in and the texture is not downloaded.** `?detail=0` / `?detail=1`
  in the address force it off / on. A later tidy-up could move `far` and an on/off flag into the
  `TABLE` in `settings.js`; nothing needs it today.
- **Tuning, live:** `TCNM_SURFACE.fine` (0..2), `.weather` (0..2), `.far` (metres), `.peel` (0..1),
  `TCNM_SURFACE.set(false)` to switch the whole layer off and on without a reload.

## What it adds

| | |
|---|---|
| Download | `assets/textures/surface/detail.jpg`, **264,401 bytes**, one request, fetched when the first material compiles (not on Medium) |
| Texture on the graphics card | one 512 x 512 array texture of 5 layers (4 from the file, 1 noise layer made at load), RGBA8 with mipmaps: about **7 MB** |
| Ordinary memory | about 5.2 MB kept for the texture's pixels, plus about 4 MB for a moment while the picture is unpacked |
| Shader programs | 141 in the test scene after the change, 143 before (the count moves with what is in view) |

Textures are from Poly Haven (CC0): rusty_metal_02, white_plaster_02, rough_wood, granular_concrete, packed
by `tools/pack_surface_detail.py` (normal x, y in red and green, a variation map in blue, JPEG 4:4:4).

## Pictures

All at 2048 x 1536 (a 1024 x 768 page at pixel ratio 2), same camera, detail off on the left and on on the
right. "Before" is this branch with the detail switched off; the first screenshot of the untouched branch
(steam engine) was compared by eye and matches it.

Ultra, day: [steam](gfx-surface-detail/steam-ultra-day.jpg), [diesel](gfx-surface-detail/diesel-ultra-day.jpg),
[coach](gfx-surface-detail/coach-ultra-day.jpg), [rails and ties](gfx-surface-detail/rails-ultra-day.jpg),
[brick building](gfx-surface-detail/brick-ultra-day.jpg), [glass tower and shops](gfx-surface-detail/city-ultra-day.jpg),
[trestle](gfx-surface-detail/trestle-ultra-day.jpg).

Ultra, golden hour: [steam](gfx-surface-detail/steam-ultra-gold.jpg), [diesel](gfx-surface-detail/diesel-ultra-gold.jpg),
[coach](gfx-surface-detail/coach-ultra-gold.jpg), [rails](gfx-surface-detail/rails-ultra-gold.jpg),
[brick](gfx-surface-detail/brick-ultra-gold.jpg), [city](gfx-surface-detail/city-ultra-gold.jpg),
[trestle](gfx-surface-detail/trestle-ultra-gold.jpg).

Medium (detail is off there, so before and after are the same picture): [day, all seven](gfx-surface-detail/medium-day.jpg),
[golden hour](gfx-surface-detail/medium-golden-hour.jpg). Night, Ultra, after only: [steam and trestle](gfx-surface-detail/night.jpg).

Moving train: [two frames 18 m apart and their difference](gfx-surface-detail/moving-train.jpg).

## What was tested

- **No console errors or WebGL errors** on Ultra and on Medium in the game, and in the lab
  (`dev/lab.html?m=train&k=buildGenesis`, with `&gfx=medium` and `&gfx=ultra`). Checked with
  `gl.getError()` after drawing and after switching the layer off and on.
- **No swimming on a moving train.** Camera locked to a running ore train, two frames 4 seconds and 18 m
  apart: the car body differs by 0.36 (out of 255, mean per channel) where detail on against off differs
  by 5.5. The difference picture is black on the body.
- **No jump at the 16 m shift.** Camera moved 2 cm across a shift boundary beside a brick wall: the frame
  changed by 2.72, the same as a 2 cm move that does not cross one (2.69, 2.70).
- **Glass stays clean, people stay clean.** Glass towers are the same picture with it on and off; the
  player was looked at up close.
- **Medium:** no detail shader variants compiled (0 of 130 programs), texture not requested.
- Looked at: the steam engine, diesel, coach, rails and ties, an old-west brick building, downtown Austin
  (glass towers, brick shops, street), a timber trestle, by day and at golden hour; steam and trestle at
  night.
- **After rebasing** onto the main that now holds the other graphics sessions' work (cascaded shadows, night
  lights, new train parts; commit 35ab18e), the game was loaded once more on Ultra and the lab on Medium:
  50 of 193 shader programs carry the detail, no WebGL errors (also after switching it off and on), nothing
  in the console, steam engine and brick wall look as in the pictures. The pictures and timings themselves
  were taken on the older base.

## Frame time: not settled

The target was "within about 5 %". **I could not confirm it, and on close-ups it may be over.** Other
sessions were running the game on the same Mac the whole time, the test page spent most of the session in
a hidden pane, and the same view measured anywhere between 20 and 150 ms by stopwatch. What was measured,
Ultra, 2048 x 1536, Apple M5:

| Method | Result |
|---|---|
| Stopwatch, untouched branch, first minutes | steam 25 to 49 ms, coach 35, yard overview 32 (the game had already lowered its own resolution to 1.14, so not comparable with the rest) |
| Stopwatch, off / on interleaved, median of the pairs (earlier builds of this branch) | steam +1.7 % and +4.9 %, coach +3.2 % to +4.6 %, rails +4.8 % and -4.2 %, far yard +2.8 %; two runs gave -10 % and +20 %, which is the noise |
| GPU timer, off / on interleaved, frames back to back, lowest of 24 (final build but one) | coach 11.2 to 14.1 ms, steam 12.1 to 14.2, rails 11.4 to 14.1, brick wall 12.5 to 17.1, city street 17.2 to 22.6, trestle from afar 17.0 to 18.0 |
| The same runs, lower quartile | coach +13 %, steam +0.6 %, rails +7 %, brick +22 %, city +16 %, trestle from afar +7.5 % |
| GPU timer, each frame waited for, brick wall, three rounds | off 33.5, 32.4, 28.0 ms median; on 29.4, 37.1, 28.0: no difference |
| GPU timer, one program, detail work switched by its strength settings, brick wall | all of it 24.9 ms median, none of it 24.6, texture detail only 23.9, weathering only 24.4: no difference |
| Medium | unchanged by construction; steam close-up 6.7 ms GPU at best, 12.4 median, on the busy machine |

Read together: at a distance there is no cost; on a close-up that fills the screen the cost is somewhere
between nothing and about 3 ms of GPU time, and the two ways of measuring disagree. Things done to bring
it down, each from a measurement taken in a quieter moment: no anisotropic filtering on the detail texture
(that alone was most of the first version's cost), one texture read instead of two on flat faces, noise
from one texture read instead of eight hashes, no texture detail on paint by default, shorter reach.

**To settle it on a quiet machine**, with the game open and nothing else running:

```js
const rig = await import('/dev/gfxrig.js'); rig.boot();
await rig.view('coach');            // or steam, rails, brick, city, trestle
await rig.gpuAB(10, 4);             // GPU ms off / on, interleaved
rig.ab2(12, 6);                     // stopwatch off / on, interleaved
```

If it is over: `TCNM_SURFACE.far = 30` shrinks the reach, `.fine = 0` drops all texture reads and keeps
the weathering, `?detail=0` removes everything.

## Not done, not tested, known

- **High** was not loaded in the game (it runs the same code as Ultra with a 38 m reach).
- **No real phone or tablet** was used; Medium was tested on the desktop with `?gfx=medium`.
- Only this Mac's Chromium was used. No Safari, no Firefox. On a browser without WebGL 2 the detail is
  left out (written, not tested).
- **Loading time and the memory peak were not measured.** The texture loads after the first frame is
  compiled and adds about 12 MB in all.
- Not looked at: airports and aeroplanes, grand prix cars, New York, Houston, the Jack places, ships,
  the insides of buildings, crowds. Crowd figures made with the shared `PART_MAT` are not opted out and
  will get faint grit within the reach.
- **Edge wear on paint is not done**: there is nothing in a merged, flat-shaded mesh to say where an edge
  is.
- The painted side pictures of coaches (`coachkit.js`, its own material) get streaks but not the dust
  band; one line there (`userData.tcnm = { dust: 1 }` on that material) would add it.
- Instanced meshes ignore each instance's own turn when working out the bump and which way is up (they
  use the mesh's), which is not visible on the small repeated things that are instanced today.
- Rust is tied to the "dark, unsaturated, metallic" colour rule, so a freshly painted black engine gets
  a little too. `TCNM_SURFACE.weather` scales it; there is no per-train switch yet.
- `dev/gfxrig.js` (the camera, timing and picture rig) is new and is not part of the game.
- During this session the `.claude/worktrees` folder was deleted from outside while the work was still
  uncommitted. The files were rebuilt from the session's record and the rebuilt build was loaded again on
  Ultra in the game and on both tiers in the lab (no errors, same look). The before / after pictures and
  the moving-train check are from the final shader; the timing table is from the builds named in it.
