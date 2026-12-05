# TCNM Railway: project notes

Everything needed to pick this work up again. Last updated 5 December 2026, at version v57 (on `main`).

**5 Dec 2026:** before today most of v53 to v57 was *not* really on `main` (baggage.js was a placeholder; Galveston Island, terminal crowds, Christmas, the new trains and cars were missing). The full `tcnm-railway-live-v57.zip` was committed on top of v52 (909eb15) and merged into `main`; the game loads with no errors and the island airport's baggage system (hall, tugs, carts, loaders, fuel trucks) was seen working in pictures. Not played by hand.

**Read this first:** the live game's code is in **`jacktompkins0-droid/tcnm-railway`**, branch `main`. Recent work (airports, Alaska beta, baggage systems, performance fixes, solid floors) has been merged. The old `techno-tnb/tcnm-railway` is archived. Always start from the newest `main`.

## What this is

- A three.js browser train game. The live site is **tcnm-railway.vercel.app**.
- Goal set by the owner: **"more GTA 6 feel, not Roblox."** Real shapes, real sizes, small details, nothing glitching.
- The account belongs to Michael (GitHub `techno-tnb`). Jack plays the game, reports bugs and asks for features.

## Rules that always apply

- Work goes on `main` of `jacktompkins0-droid/tcnm-railway`. Pull the newest `main` first.
- Real names and brands are allowed. Jack's own colours are **red, white and light blue, with the number 16**.
- **Keep Durango un-modern** (1880s).
- **Roads must not go through buildings or cross tracks without a crossing.**
- Trains that stand still for two minutes should move on or remove themselves, unless alone on a siding.
- Look at a picture of anything before saying it is done. Say honestly what was and was not tested.

## Where the code is and how it is handed over

- Repo **`jacktompkins0-droid/tcnm-railway`**, branch `main`.
- Inside the repo, read these first:
  - `AGENTS.md`: how to build at this quality (shared builders, terrain, how to test).
  - `docs/OVERHAUL.md`: the running log.
  - `docs/PROJECT-NOTES.md` (this file): the short handover.
  - `docs/CLEANUP-STATUS.md`: current branch cleanup notes and system inventory (added 4 Dec 2026).

## How to test

- No build step. Serve the folder and open `index.html?gfx=medium&fresh`.
- `window.TCNM` holds the test hooks: `TCNM.step()`, `__tcnmDt`, `__tcnmNoRender`, `TCNM.heightAt(x, z)`, etc.
- The game uses significant memory while loading. Build big things lazily. Far objects are culled.

## What has been built (newest last)

| Version | What |
|---|---|
| v52 | Gravel footpaths; D&S townsfolk shown within 750 m |
| v53–v56 | Airport improvements (larger terminals, stores, vending, phone booking, lounges, controllers, Telluride subway, alpine tram, San Antonio underground, Houston Skyway, sleep pods, RC tracks, model railroad shop, backpack searcher). Solid building floors and foundations. Airport teleport spawn fixed. Vehicle hill floating fixed. Performance: D&S towns people split into culled meshes. |
| v53–v57 (zip, merged 5 Dec) | Christmas on the Rails; the working baggage system; Galveston Island International (ferry, undersea subway); real road cars and 2026 F1 cars; refined steam, Shay, Galloping Goose, rotary plow; terminal crowds by time of day; bug sweep. Full detail in `docs/OVERHAUL.md` |
| v57 (main, 4 Dec) | Full baggage system (belts, hall, tugs, claim); luggage tracker with G-menu teleport; alpine tram and controllers restored; various startup and module fixes. Alaska beta map (ports, Denali, scenery, Healy coal) on branch `alaska-beta` (not yet fully merged). |

## Major systems on main

- **Core**: boot, main loop, world/terrain, trains (physics, builders in gfx/ and stock), traffic/dispatcher, player, camera, backpack, badges, phone.
- **Airports**: bigairports, airports, terminal, concourse, baggage, flight booking, lounges, controllers, trams/subways.
- **Regions**: Austin, Houston, Durango & Silverton (ds*), Aspen, Telluride, COTA/F1, Jack's Mansion and related (jack*), Alaska beta (separate branch).
- **Graphics**: src/gfx/ (city, human, trains, planes, materials, cull, realism, particles, weather).
- **Other**: F1 (cota, f1car), factories, events, attractions.

## Known open items (as of 4 Dec 2026)

- Alaska beta is on its own branch and not fully integrated into main.
- Some performance lag reported earlier; D&S people fix landed, but further audit may be useful.
- Older items from previous notes (D&S trains occasionally disappearing, work room cameras, some airport features still partial, New York incomplete) remain possible.
- Many feature branches remain after merges; see CLEANUP-STATUS.md for a list of candidates to delete.

## Branches

Approximately 28 branches exist. Most feature work has been merged to main. Safe candidates for deletion (after confirming no unique unmerged commits) include the various `claude/*`, `airport-*` (post-merge), `fix/*`, `perf-*`, `tag-*`, `handoff-doc`, `lego-harbor-freight-train`, `v57-upgrades`. Keep `main` and `alaska-beta` for now.
