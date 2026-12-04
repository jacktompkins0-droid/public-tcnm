# Cleanup status — 4 December 2026

## Branch cleanup

`main` is current (latest commits include v57 baggage system and related fixes).

No open pull requests.

There are ~28 branches. Many are feature branches that have been merged via PRs. Candidates for safe deletion (confirm no unique work remains):

- airport-gates-phone, airport-improvements, airport-underground-improvements
- claude/* (bug-sweep, ds-ten-cars, gfx-*, models-*, perf-*, train-physics, trains-realism, walkable-tops)
- fix/airport-spawn-entrance, fix/solid-building-floors, fix/vehicle-hill-floating
- flight-phone-enhancements
- handoff-doc
- lego-harbor-freight-train
- perf-dstowns-people, perf-fixes-2026
- tag-anywhere, tag-mode
- v57-upgrades

Keep for now:
- main
- alaska-beta (Alaska map work not fully merged)

Deletion can be done in the GitHub UI (Branches tab → delete) or via the API. No unique unmerged work is expected on the listed candidates based on recent PR history.

## System inventory (src/)

The codebase has grown to a large number of specialized modules. Key groups:

- Core: boot.js, main.js (large), world.js, trainphysics.js, traffic.js, player, camera, backpack.js, badges.js, phone-related.
- Trains: multiple builders (roaddiesel, steamer, superchief, freightcars, etc.), stock files, gfx/trainkit.js, etc.
- Airports: airports.js, bigairports.js, terminal.js, concourse.js, baggage.js, alpinetram.js, controllers.js, and related.
- Regions / places: austin.js, houston (implied), durango.js + ds*.js, aspen.js, aspenline.js, telluride (implied), cota.js, jackmansion.js and related, galveston.js, arizona.js, arkansas.js, etc.
- Graphics (src/gfx/): city.js, human.js, airliner.js, lightplane.js, f1car.js, materials.js, cull.js, realism.js, particles, weather, oldwest.js, groundcover, etc.
- Other: factories (candy, cookie, crayola), events, attractions, farm, etc.

This modular structure is good, but the volume of files and features makes navigation heavier. Shared builders in gfx/ and AGENTS.md rules remain the right way to add new content.

## Consistency notes

- docs/OVERHAUL.md is very large and still references the older realism-overhaul branch in its header. It remains a useful historical log but is not the primary current status document.
- PROJECT-NOTES.md has been updated to v57 / 4 Dec 2026.
- Some older known issues (D&S disappearance reports, work-room cameras, partial New York) are still open from previous notes.
- Performance: D&S towns people were split for culling; further work may be needed if lag persists.

## Next recommended steps

1. Delete the listed merged feature branches.
2. Optionally archive or trim OVERHAUL.md if it becomes hard to use.
3. Continue feature work on short-lived branches that are deleted after merge.
4. If lag is still an issue, a focused performance pass on the largest systems (airports, D&S, Alaska when merged).
