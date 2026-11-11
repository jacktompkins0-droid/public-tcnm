# TCNM Railway

The Texas, Colorado & New Mexico railroad game — a three.js browser game.
Live: https://tcnm-railway.vercel.app/

**Building anything new? Read [`AGENTS.md`](AGENTS.md) first.** It says how trains, cities, terrain and people are made at the overhaul's quality, and how to check the work.

## Run locally
Any static web server works (the game uses ES modules, so it can't open from a file):

```
npx serve .        # or: python3 -m http.server 8000
```

Then open http://localhost:3000 (or :8000).

## Layout
- `index.html` — page, HUD styles, boot loader
- `src/boot.js` — Private Game / Multiplayer menu, then loads `src/main.js`
- `src/main.js` — the world build and game loop
- `src/world.js` — terrain, trees, sky
- `lib/three.module.js` — three.js r160

## Branches
- `main` = what's live
- feature branches get their own Vercel preview link

## Realism overhaul (branch `realism-overhaul`)
All new graphics code lives in `src/gfx/`:
- `three-shim.js` — the importmap points `three` here; swaps the old flat Lambert shading for physically based materials everywhere and rounds off cylinders/spheres
- `realism.js` — physical sky, sky-based reflections, haze, soft shadows, post-processing (AO, bloom, colour grade)
- `terrain.js`, `trees.js`, `water.js`, `clouds.js`, `smoke.js` — textured ground, new trees with wind, reflective water, soft clouds, real smoke
- `city.js` — realistic buildings (glass towers, stone offices, brick blocks, lit windows at night); used by downtown Austin in `attractions.js`
- `materials.js` — glossy train paint, steel wheels, glass
- `settings.js` — Ultra / High / Medium quality (in-game "Graphics" button, or `?gfx=medium` in the URL)

Not done yet: other cities (Houston, New York, Santa Barbara) still use the old box buildings; character picker, cinematic cameras and HUD polish; more locomotive detail. Not yet tested on a real graphics card — if it is slow, switch Graphics to High or Medium.
