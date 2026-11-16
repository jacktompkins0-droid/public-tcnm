# Loading time and memory: where they go, and a ranked plan to cut them

Measured 15 November 2026 on `main` at commit `da9b8ad`. No game code was changed. The measuring scripts
are in `dev/perf/`; the last section says how to run them again.

## The short version

1. **Loading takes about 14 s on a fast laptop** from clicking Private Game to the first frame (best 11.8 s,
   worst 40 s when the machine was busy). About 10 s is building the world, 3 s is the graphics warm-up, and
   under half a second is downloading and compiling the code from a local server. On the live site the code
   download adds about 2.4 s. The very first load on a machine also compiles 141 shaders from nothing, which
   took 13 s instead of 3.
2. **Memory at the first frame is about 7 to 8 GB across two processes**: 2.5 GB in the game's tab and 4.5 to
   5.6 GB in the browser's graphics process. The picture is the same on Ultra, High and Medium, because all
   three build the same world with the same texture sizes. Three things make up most of it: 1.7 GB of
   textures on the graphics card, 1.2 GB of drawing canvases those textures were made from and that are
   never released, and 0.84 GB of mesh data that is held twice (once in the tab, once on the card).
3. **The game cannot hold its own resolution.** Left alone at the starting station, both Ultra and Medium
   drop to the lowest resolution the game allows (864 x 540 on a 1440 x 900 window) with ambient occlusion
   off, at about 40 frames a second. On Medium that drop buys nothing: a frame costs the same at 864 x 540 as
   at 1800 x 1125, because the time goes on the number of things drawn, not on pixels.
4. **Four things found on the way that are cheap to fix and worth a lot** (details in the fix list):
   - all five airport terminals are still built in the very first frame, because one function drops an argument;
   - the people of the Durango & Silverton towns are one mesh of 1.8 million triangles that is drawn from
     everywhere in the world, in every pass. It is half of all triangles drawn in a frame at Bandera Junction;
   - the six terrain photos are 6.8 MB of the 8.8 MB the live site sends; as WebP they are 2.0 MB;
   - in the cab the world is drawn three more times, once for each cab window.

## How it was measured

| | |
|---|---|
| Machine | MacBook, Apple M5 (10 cores), 24 GB, macOS (Darwin 25.3) |
| Browser | Google Chrome 157, headless (`--headless=new --use-angle=metal`), real GPU: "ANGLE Metal Renderer: Apple M5" |
| Window | 1440 x 900 at device pixel ratio 2, so Ultra draws 2880 x 1800, High 2160 x 1350, Medium 1800 x 1125 |
| Server | `python3 -m http.server` on 127.0.0.1 (no compression, HTTP/1.0); the live site once, for network numbers |
| Game | `?gfx=ultra`, `high` or `medium`, plus `&fresh` (ignores the remembered time of day), new browser profile every run |
| Runs | 23 full loads: 13 Ultra, 5 Medium, 4 High, 1 live |

The scripts change no game file. `dev/perf/probe.js` is put into the page before the game's own scripts and
listens to what the game already does: every loading-screen message is time-stamped (that splits the world
build into the game's own 55 named steps), the menu appearing and the loading screen being removed mark
"menu" and "first frame", and with `--mem` every canvas made, every WebGL allocation and the scene's
geometry and textures are totalled at each step. Frame cost uses the game's own `TCNM.step()` hook and waits
for the graphics card after every frame.

**Read the times with care.** Four other sessions were running the game on this Mac at the same time (load
average 12 to 18 on 10 cores). Times moved by 30 % or more from run to run; one load took 40 s. Counts
(bytes, triangles, draw calls, requests) are exact and repeat to the digit. Where a time matters it is given
as best / middle / worst.

"Memory" needs a word too. macOS has two numbers. *Footprint* is what Activity Monitor shows and what the
system counts against you; it is used below. *RSS* (what `ps` prints) leaves out compressed pages and most
graphics memory and read 3 to 5 times lower here. `docs/OVERHAUL.md` says "about 3.3 to 3.4 GB"; that fits
the tab alone (2.5 GB after loading, more while it builds) and does not count the graphics process.

## 1. Network

Static count from the files (`node dev/perf/import-graph.mjs`), and the same seen by the browser:

| | Requests | Raw | Brotli (what Vercel sends) |
|---|---|---|---|
| `index.html` | 1 | 38 KB | 12 KB |
| Menu: `boot.js`, `multiplayer.js`, `firebase-config.js` | 3 | 29 KB | 8 KB |
| Menu: Firebase from `www.gstatic.com` (2 files) | 2 | 282 KB | 72 KB |
| Menu: manifest and icons | 5 | 52 KB | 41 KB |
| Game: `main.js` and the 176 modules it imports | 177 | 5,388 KB | 1,638 KB measured (1,304 KB is the best brotli can do) |
| Game: 6 terrain photos (6,979 KB) and the water normal map | 7 | 7,222 KB | 7,222 KB (JPEG, not compressed again) |
| **Whole first load, live site** | **195** | **12.7 MB** | **8.8 MB** |

Largest files on the wire (live site):

| File | Sent | Unpacked |
|---|---|---|
| `assets/textures/terrain/gravel_floor_02_nor_gl_1k.jpg` | 1,510 KB | same |
| `assets/textures/terrain/sparse_grass_nor_gl_1k.jpg` | 1,407 KB | same |
| `assets/textures/terrain/gravel_floor_02_diff_1k.jpg` | 1,212 KB | same |
| `assets/textures/terrain/aerial_rocks_02_nor_gl_1k.jpg` | 1,151 KB | same |
| `assets/textures/terrain/sparse_grass_diff_1k.jpg` | 934 KB | same |
| `assets/textures/terrain/aerial_rocks_02_diff_1k.jpg` | 768 KB | same |
| `lib/three.module.js` | 264 KB | 1,243 KB |
| `assets/textures/water/waternormals.jpg` | 243 KB | same |
| `src/main.js` | 153 KB | 515 KB |
| Firebase (2 files) | 72 KB | 282 KB |

The six terrain photos are 1024 x 1024 JPEGs saved at very high quality. They are 78 % of everything sent.

**What Vercel does** (`curl -I` with `Accept-Encoding: gzip, br, zstd`, seven files, once each):

- HTTP/2, served from the edge cache (`x-vercel-cache: HIT`).
- Text files are sent with `content-encoding: br`. JPEGs are sent as they are.
- Every file, including the textures and three.js, has `cache-control: public, max-age=0, must-revalidate`.
  So a returning player's browser asks the server about all 195 files again on every visit. The answers are
  short ("not changed"), but nothing starts without them.
- There is no `vercel.json` in the repo; these are Vercel's defaults for a plain folder.

**Import chain.** The browser cannot ask for a module until the file that imports it has arrived.

- Menu: `index.html` -> `boot.js` -> `multiplayer.js` -> `firebase-config.js` and the two Firebase files.
  That is 4 round trips before the menu. The solo player pays for Firebase too.
- Game, after the click: `main.js` (1 file) -> 125 files -> 42 files -> 9 files. Another 4 round trips, and
  none of it starts until the click. `three.module.js`, the biggest file, is only found in the third.

On the live site the menu was up 0.6 s after navigation. From the click to `main.js` starting to run took
2.6 s; the same step from the local server takes 0.2 to 0.4 s, so about 2.2 s of it is the network.
The terrain photos took 8.7 s to arrive on this connection. They do not hold the load up (the ground is
drawn without its photo detail until they land).

Files that are deployed but never asked for: 8 files under `lib/addons/` (GLTFLoader, SMAAPass and others),
211 KB. They cost nothing at run time.

## 2. Time

### Navigation to the menu

| | Local | Live |
|---|---|---|
| HTML received | 3 to 60 ms | 274 ms |
| Menu on screen | 170 to 440 ms (over 1 s when the machine was busy) | 615 ms |

### Click on Private Game to the first frame (Ultra, local, 11 loads)

| Part | Best | Middle | Worst | What it is |
|---|---|---|---|---|
| Download, parse and compile the 177 modules | 0.16 s | 0.29 s | 2.1 s | From the click to the first line of `main.js` |
| World build | 8.7 s | 9.9 s | 15.7 s | `main.js` from "Surveying the route" to "Warming up" |
| Graphics warm-up and first frame | 2.6 s | 3.4 s | 22 s | One render of everything with culling off, then `frame()` |
| **Total** | **11.8 s** | **14.2 s** | **40 s** | |

The live site: 2.6 s + 14.3 s + 6.6 s = 23.6 s (measured once, on a busy machine).

Medium and High take the same time as Ultra (Medium 12.2 to 24.5 s over five loads, High 11.2 to 18.0 s
over four). The quality level changes shadow size and screen effects, not what is built.

**Parse and compile is small.** A V8 trace of the step from the click to `main.js` starting shows about
150 ms of parsing spread over background threads for all 177 files. Functions are compiled later, the first
time each runs, so that cost sits inside "world build" and cannot be separated here.

**The first load ever is different.** The first Ultra load of the session spent 13.3 s in the warm-up
instead of about 3. Chrome and macOS keep compiled shaders between runs; the first time there are none and
all 141 shader programs are compiled from source. A new player, or anyone after a browser or system update,
gets the slow one. In the profile of a warm load, waiting for shaders to link is still 1.3 s.

### World build, by loading step (Ultra, the quietest run; 56 steps, the 12 that take over 90 ms)

| Loading message | Time | Share |
|---|---|---|
| Shaping the land, out to California | 3.30 s | 28 % |
| Warming up the graphics card (plus the first frame) | 2.89 s | 24 % |
| Wiring up the junction switches (everything in `main.js` after line 1800: all trains, the Durango & Silverton, planes, the player) | 1.95 s | 17 % |
| Building towns and stations | 1.37 s | 12 % |
| Surveying the route | 0.35 s | 3 % |
| Planting forests along the river | 0.32 s | 3 % |
| Stringing the cable to Jack's Aspen Lodge | 0.22 s | 2 % |
| Paving Circuit of the Americas | 0.20 s | 2 % |
| Laying track across four states (download and compile) | 0.16 s | 1 % |
| Inviting the townsfolk | 0.14 s | 1 % |
| Building Houston and Galveston | 0.12 s | 1 % |
| Parking the supercars at Scuderia Motors | 0.10 s | 1 % |
| The other 44 steps together | 0.69 s | 6 % |

Most places are cheap to *build* on this machine: New York is 39 ms, Houston and Galveston 123 ms, the
whole list of factories, parks and mansions under 0.7 s together. Their cost is memory and drawing, not
loading time.

### World build, by function (CPU profile of one Ultra load, 14.5 s sampled)

Times include everything the function called.

| Function | Time | Note |
|---|---|---|
| `heightAt` / `heightLand` / `heightRaw` (`src/world.js`) | 4.9 s | The ground-height formula, called for every terrain vertex and by many builders. `heightRaw` alone is 2.5 s, `tracksNear` 1.0 s |
| `buildTerrain` -> `makeTile` (`src/world.js`) | 3.9 s | The home tiles (x -4200 to 4200, z -2200 to 3200). Nearly all of it is `heightAt` |
| `WebGLRenderer.render` in the warm-up | 1.95 s | Of which 1.3 s waiting for shader programs, 0.7 s sending vertex data |
| `buildTrestles` (`src/structures.js`) | 1.47 s | Walks every line asking the ground height, to find where bridges go |
| first `frame()` | 1.37 s | Of which 0.40 s is building the five terminals (see fix 1) |
| `mergeParts` (`src/util.js`) | 1.33 s | Spread over every builder |
| `startDurango` (`src/durango.js`) | 1.20 s | Of which `buildDsTowns` 1.0 s, most of that posing people (fix 2) |
| `dressRig` + `mesh` (`src/gfx/human.js`) | 0.65 s | Full human rigs, built to be merged |
| garbage collection | 0.49 s | |
| `buildCota` | 0.23 s | |
| `buildJackRailway`, `buildPeople`, `buildHouston` | 0.11 to 0.15 s each | |

By file (own time only): `src/world.js` 5.4 s, three.js 3.1 s, shader linking 1.3 s, `bufferData` 0.7 s,
`src/track.js` 0.6 s, `src/dstowns.js` 0.4 s, `src/util.js` 0.4 s, `src/align.js` 0.2 s. `src/main.js`
itself is 0.08 s: it is long, but it only calls things.

## 3. Memory

### Totals (footprint, MB)

| When | JS heap | Tab | Graphics process | Both |
|---|---|---|---|---|
| Menu | 1 | 30 | 60 to 135 | about 130 |
| First frame, Ultra | 1,100 before a collection, 170 after | 2,500 to 2,600 | 5,400 to 5,600 | **about 8,000** |
| 5 s later, Ultra | 170 | 2,450 to 2,500 | 4,500 to 4,700 | about 7,100 |
| First frame, High | 180 | 1,850 to 2,550 | 4,650 to 5,050 | about 7,000 |
| First frame, Medium | 170 | 2,370 to 2,600 | 4,300 to 4,550 | about 6,900 |
| After 3 minutes of play (Ultra, standing at the station, trains running) | 170 to 215 | 2,440 | 4,430 | about 6,900 |

Nothing leaks in three minutes: the heap moves between 180 and 215 MB and the totals drift down. The heap
is small; nearly all of the tab's 2.5 GB is typed arrays (mesh data) and canvases, which the heap figure
does not count. The heap does pass 1.1 GB during loading (1.3 GB of garbage is made in the last build step
alone) before the first collection.

### What it is made of (Ultra, at first frame)

| What | Size | Where it lives | How it was counted |
|---|---|---|---|
| Textures on the graphics card | 1,741 MB | Graphics process | Every `texImage2D` / `texStorage2D` call, with mipmaps |
| Vertex and index buffers on the card | 800 MB | Graphics process | Every `bufferData` call |
| Render targets and render buffers | 835 MB at full resolution, 200 to 450 MB once the game has dropped its resolution | Graphics process | Same |
| Canvases still alive | 1,210 MB in 1,045 canvases (1,048 were made) | Graphics process (Chrome keeps large 2D canvases on the GPU side) | Every `<canvas>` made, tracked weakly |
| Mesh data kept in the tab after upload | 844 MB in 9,550 geometries | Tab | Walk of the scene |
| JS heap | 170 MB | Tab | Chrome |
| The scene | 16,109 objects, 13,018 meshes, 13.6 million triangles, 3,497 materials, 925 textures, 141 shader programs | | |

`renderer.info` says 8,584 geometries and 893 textures are on the card after the warm-up, of 9,550 and 925
in the scene. The warm-up does what it says: nearly everything is uploaded before the first frame.

**Textures are nearly all drawn canvases.** Of the 1,297 MB of textures on the scene's materials, 1,293 MB
are `CanvasTexture`s. Only the six terrain photos and the water map come from files (about 39 MB on the
card with mipmaps). Largest groups:

| Size | Count | On the card | What they are |
|---|---|---|---|
| 2048 x 2048 | 13 | 277 MB | Full sheets (building fronts in `src/gfx/oldwest.js` are drawn at `SHEET = 2048`) |
| 2048 x 348 to 622 | about 90 | over 400 MB | Mostly painted car sides (`px = 2048` in `src/coachkit.js`) |
| 1024 x 245 to 485 | about 120 | about 220 MB | Smaller painted sides and facades |
| 512 x 512, 512 x 571, 512 x 471 | 70 | about 96 MB | Signs, boards, faces |
| 512 x 96, 512 x 128 | 180 | 51 MB | Name boards |

### Who owns it

What each loading step left in the scene (shared things go to whoever made them first):

| Loading step | Geometry | Textures | Triangles |
|---|---|---|---|
| Wiring up the junction switches (trains + Durango & Silverton + planes) | 358 MB | 812 MB | 5.88 M |
| The five terminals (built in the first frame) | 97 MB | 92 MB | 1.01 M |
| Paving Circuit of the Americas | 69 MB | 10 MB | 0.77 M |
| Inviting the townsfolk | 59 MB | 3 MB | 0.59 M |
| Shaping the land | 40 MB | 0 | 1.46 M |
| Building towns and stations | 35 MB | 29 MB | 0.63 M |
| Building Houston and Galveston | 33 MB | 12 MB | 0.37 M |
| Building the city, the mines and Six Flags | 22 MB | 40 MB | 0.19 M |
| Parking the supercars at Scuderia Motors | 19 MB | 46 MB | 0.22 M |
| Stringing the cable to Jack's Aspen Lodge | 18 MB | 36 MB | 0.31 M |
| Paving the runways | 11 MB | 30 MB | 0.11 M |
| Opening Austin Amtrak | 3 MB | 52 MB | 0.06 M |
| Sharpening the crayons | 4 MB | 41 MB | 0.11 M |
| Raising New York City | 4 MB | 18 MB | 0.06 M |

Inside that first row:

- **Rolling stock: 78 trains, 266 cars, 3.64 million triangles, 134 MB of geometry, 599 MB of textures.**
  229 of the 266 cars are more than 1.5 km from where the player starts.
- **Durango & Silverton country: 3.8 million triangles, 260 MB of geometry, 142 MB of textures.** Of that,
  one mesh is 186 MB and 1.81 million triangles: every person in the D&S towns, merged
  (`src/dstowns.js:399`). It is the largest single object in the game by a factor of 15.

### Quality levels

| | Ultra | High | Medium |
|---|---|---|---|
| Textures, buffers, canvases, mesh data | same | same | same |
| Shadow map | 4096 | 2048 | 1024 |
| Render targets + render buffers at full resolution | 835 MB | 436 MB | 91 MB |
| Graphics process at first frame | 5.4 to 5.6 GB | 4.7 to 5.1 GB | 4.3 to 4.5 GB |

The levels differ by about 1 GB at most, all of it screen-sized buffers. A tablet on Medium still gets the
full 1.7 GB of textures and 1.2 GB of canvases.

### Two experiments in the loaded page (measured, Ultra)

Done on a live page after loading, without touching a file (`--whatif`):

| Experiment | Tab | Graphics process |
|---|---|---|
| Before | 2,446 MB | 4,334 MB |
| Give back the pixels of the 912 canvases that textures in the scene were drawn on (969 MB of pixels) | -20 MB | **-1,139 MB** |
| Then give back the tab's copy of all 9,550 meshes' vertex data (844 MB) | **-879 MB** | -24 MB |
| After both | 1,547 MB | 3,171 MB |

And one with a one-line change served from memory (`serve-whatif.py nowarm`: the warm-up render keeps
culling on, so only what the camera sees is uploaded):

| | As it is | Culling left on |
|---|---|---|
| Geometries / textures on the card at first frame | 8,584 / 893 | 3,114 / 376 |
| Buffers / textures on the card | 800 MB / 1,741 MB | 503 MB / 623 MB |
| Graphics process at first frame | 5.4 to 5.6 GB | 3.7 GB |
| Graphics process 5 s later | 4.5 to 4.7 GB | 3.1 GB |
| After visiting the five test spots | | 3.5 GB (613 MB / 985 MB on the card) |
| Warm-up time | 2.6 to 3.4 s | 3.3 s (no gain on this Mac) |

## 4. Frame time and draw calls

Each spot was timed two ways: held at the level's **full** resolution with ambient occlusion on, and held at
the **floor** the game's own governor can drop to (`govern()` in `src/gfx/realism.js`: 0.6 of a CSS pixel,
occlusion off). What a player gets lies between the two. Milliseconds are the middle of 120 frames,
waiting for the card after each; 16.7 ms is 60 frames a second, 33 ms is 30.

| Spot | Level | Full: ms | draw calls | triangles | Floor: ms | draw calls | triangles |
|---|---|---|---|---|---|---|---|
| Station where a new game starts (Bandera Junction), on foot | Ultra | 83 | 3,944 | 14.6 M | 32 | 2,118 | 7.5 M |
| | High | 91 | 3,912 | 14.6 M | 51 | 2,096 | 7.5 M |
| | Medium | 27 | 2,223 | 7.5 M | 23 | 2,218 | 7.5 M |
| Downtown Austin, on foot | Ultra | 80 | 2,178 | 13.0 M | 30 | 1,212 | 6.7 M |
| | High | 96 | 2,069 | 12.6 M | 38 | 1,138 | 6.5 M |
| | Medium | 37 | 1,455 | 6.8 M | 48 | 1,454 | 6.8 M |
| Durango & Silverton High Line (cliff ledge), on foot | Ultra | 87 | 738 | 10.5 M | 42 | 387 | 5.3 M |
| | High | 77 | 651 | 10.4 M | 34 | 358 | 5.3 M |
| | Medium | 22 | 369 | 5.3 M | 23 | 366 | 5.3 M |
| Cab of a main-line train leaving its yard, 28 mph | Ultra | 126 | 5,422 | 22.6 M | 110 | 3,800 | 16.5 M |
| | High | 129 | 5,675 | 22.9 M | 81 | 3,926 | 16.4 M |
| | Medium | 127 | 4,626 | 17.2 M | 99 | 4,640 | 17.2 M |
| The same cab a minute later, out on the line, 20 mph | Ultra | 118 | 4,692 | 21.4 M | 61 | 3,408 | 15.8 M |
| | High | 155 | 4,629 | 21.5 M | 90 | 3,288 | 15.8 M |
| | Medium | 87 | 3,792 | 16.0 M | 107 | 3,714 | 16.0 M |

Left alone at the station for 90 s (the game's real loop, its governor free to choose):

| Level | Settles at | Frames a second |
|---|---|---|
| Ultra | 864 x 540 (0.6 of 2.0), occlusion off, within 10 s | 29 to 45 |
| Medium | 864 x 540 (0.6 of 1.25), reached after 60 s | 40 to 48 |

What the numbers say:

- **Ambient occlusion doubles the work on Ultra and High.** With it on, three.js draws the whole scene a second time to get
  surface directions: draw calls go from about 2,100 to 3,950 and triangles from 7.5 to 14.6 million at the
  station. Switching it off, at full Ultra resolution, took a frame from about 92 ms to 32 ms.
- **Resolution is not the problem on Medium.** A frame costs the same at 864 x 540 as at 1800 x 1125. The
  governor lowers the resolution anyway, so the picture gets soft and nothing gets faster.
- **Triangles are high everywhere.** 5.3 million on a canyon ledge with 370 draw calls. See the next table.
- **The cab is the most expensive view in the game**, and it is the main one.

Where the triangles and the CPU time go (Ultra, at the station; objects hidden one after another in the
running page with `dev/perf/whatif-frames.js`):

| Step | Draw calls | Triangles |
|---|---|---|
| As it is | 4,032 | 14.72 M |
| Hide the D&S townsfolk mesh (which is 6 km or more away) | 4,031 | 7.69 M |
| Hide 67 of the 78 trains that are over 1.5 km away | 3,363 | 7.02 M |
| Ambient occlusion off | 1,815 | 3.62 M |
| Sun shadow off | 1,326 | 2.62 M |

On Medium the same steps go 2,290 calls / 7.64 M, then 4.03 M without the townsfolk mesh, then
1,938 calls / 3.68 M without the far trains. (Times in that run were too noisy to trust; the counts are exact.)

CPU profile of 90 frames at the station, Ultra at full resolution (ms per frame):

| | ms |
|---|---|
| Waiting for the graphics card (`readPixels`) | 80 |
| The game's `frame()` | 72 |
| ... of which the ambient occlusion pass | 37 (24 drawing the scene again, 12 saving and restoring every object's `visible`) |
| ... of which the main scene pass | 25 (shadow map 12, scene 13) |
| ... of which `updateMatrixWorld` over 16,000 objects | 12 |
| ... of which game logic (ground height, player, wildlife, HUD) | under 10 |

In the cab, `renderViews` in `src/cabinterior.js` adds 38 ms a frame: it renders the world again for each
of the cab's three windows.

Two cautions. First, the bug-sweep session found that on Ultra and High the occlusion pass leaves far
objects hidden for good once you have moved (its note in the shared folder, fix on its branch). So the
Ultra and High rows for Austin, the canyon and the cab are *lower* than they will be once that is fixed;
the Medium rows and the station rows are not affected. Second, this is headless Chrome on a busy machine.
Jack can read the same thing on his own computer: open the console in the game and type `TCNM.gfx.perf()`.
It prints the resolution the governor has chosen and whether occlusion is still on.

## 5. The fixes, ranked

Ranked by what they give for the work, with loading time, memory and the owner's goal (better graphics)
all counted. "Measured" means an experiment above; "estimate" means worked out from the tables.
**main.js** says how much of Jack's busiest file a fix touches.

| # | Fix | Saves | Effort | Risk | main.js |
|---|---|---|---|---|---|
| 1 | Make the lazy terminals lazy again | 97 MB geometry + 92 MB textures (about 0.4 GB counting both copies and canvases), 1.0 M triangles, 0.4 s of the first frame | One line | Low | None |
| 2 | Replace the D&S townsfolk mesh | 372 MB (186 MB in the tab + 186 MB on the card), about 1 s of loading, half of all triangles drawn at the station (7.0 of 14.7 M on Ultra, 3.6 of 7.6 M on Medium) | Small | Low | None |
| 3 | Terrain photos as WebP | 4.8 MB of the 8.8 MB download (measured: 6.8 MB -> 2.0 MB at quality 80) | Small | Low | None |
| 4 | Release canvas pixels after upload | 1.14 GB in the graphics process (measured) | Medium | Medium | None |
| 5 | Stop ambient occlusion drawing the scene twice, and teach the governor to give up occlusion before resolution | Half the draw calls and triangles on Ultra and High; about 60 ms a frame at full Ultra resolution (measured by switching it off); a sharp picture instead of 864 x 540 | Medium | Medium | None |
| 6 | Drop the tab's copy of static mesh data after upload | 0.88 GB in the tab (measured) | Medium | Medium | Little |
| 7 | Smaller generated textures on Medium (and perhaps High) | Estimate 1.0 to 1.3 GB on Medium (textures 1.7 GB -> about 0.5 GB, canvases to match) | Small | Low | None |
| 8 | Cab windows: draw fewer, cheaper views | 38 ms a frame in the cab on Ultra (measured), about a third of the cab's draw calls | Small | Low | None |
| 9 | Preload the game's modules and terrain photos while the menu is up | About 2 s of the click-to-play wait on the live site (estimate: the 2.2 s of network moves to menu time) | Small | Low | None (`index.html`) |
| 10 | Cache headers in a `vercel.json` | Returning players: 27 fewer requests now (three.js and its add-ons, textures, icons), nearly all 195 once file names carry a hash (fix 12) | Small | Low if limited to `lib/` and `assets/` | None |
| 11 | Hide trains that are far away; later build far trains on approach | Hiding: 670 draw calls and 0.7 M triangles at the station (measured). Building on approach: up to 134 MB geometry + 599 MB textures + their canvases, about 1 s of loading (estimate) | Hiding small; building late large | Hiding low; building late high | Hiding none (`src/train.js`); building late **heavy** |
| 12 | A production bundle (esbuild) | 177 requests -> 1, JavaScript 1,638 KB -> 684 KB sent (measured), about 1.5 s on the live site (estimate), and hashed names for fix 10 | Medium | Medium | None |
| 13 | Only upload what is in view at the first frame | 1.4 to 1.9 GB less in the graphics process at first frame, 1.0 GB less after visiting five places (measured). No time saved on this Mac | One line, plus care | Medium (hitches when turning toward something new) | One line |
| 14 | Terrain: compute ground height once | Up to 3 s of loading (estimate: `heightAt` is 4.9 s of a 14.5 s load) | Medium to large | Medium | Little |
| 15 | `buildTrestles`: stop re-measuring the ground | About 1.2 s of loading (estimate) | Small to medium | Low | None |
| 16 | Shader warm-up without the freeze | The 13 s frozen wait on a first-ever load becomes a wait the loading screen can animate through; 1.3 s on later loads moves off the main thread | Medium | Medium | A few lines |
| 17 | More places built on first approach | 0.5 to 1 GB across about ten places (estimate from the "who owns it" table); little loading time (they build in 0.1 to 0.4 s each here) | Large | Medium to high | **Heavy** |
| 18 | Static objects stop updating their matrices | About 12 ms a frame of CPU on Ultra (measured as the cost; the saving is most of it) | Medium | Medium | Little |
| 19 | Load Firebase only when Multiplayer is chosen | 72 KB and one outside connection before the menu | Small | Low | None (`src/boot.js`) |
| 20 | Compressed textures (KTX2 / Basis) | About 30 MB on the card for the seven file textures. Nothing for the 1.7 GB of drawn textures unless they are baked to files first | Large | Medium | None |

### The fixes in detail

**1. Make the lazy terminals lazy again.** `src/bigairports.js:565`:

```js
function updateWithProps(dt) {
  _prevUpdate(dt);
```

`update(dt, viewer)` is called by `main.js` with the camera position, but this wrapper (added for the
propeller planes) passes only `dt` on. Inside, `viewer` is undefined, the distance becomes 0, and
`if (d < 2400) T.ensure()` builds every terminal on the first frame; they also stay visible and keep
animating their people and belts forever. The stack was caught in the act five times in a row:
`ensure <- update <- updateWithProps <- frame`. The fix is `function updateWithProps(dt, viewer) { _prevUpdate(dt, viewer);`.
Then check a flight still parks and boards at an airport you have not walked to (the code paths that need a
terminal already call `ensure()` themselves).

**2. Replace the D&S townsfolk mesh.** `buildDsTowns` in `src/dstowns.js` poses a full human rig for every
person, converts it to un-indexed triangles and merges them all into one mesh with
`mesh.frustumCulled = false`. The result is 1.81 million triangles in 186 MB, drawn from anywhere in the
world: about four times a frame on Ultra (the picture, the shadow map, the occlusion passes) and twice on
Medium. `src/terminal.js` already solved this for
the airports ("a full rig each was 1.2 million triangles a terminal and crashed the test browser") with
low-poly merged figures (`person` at line 536). Do the same here: low-poly figures, one mesh per town, a
bounding sphere on each so they are culled, shadows only near. Nearby people who should look good can stay
full rigs. All in `src/dstowns.js`.

**3. Terrain photos as WebP.** The six files in `assets/textures/terrain/` are 6.8 MB. `cwebp -q 80` makes
them 2.0 MB (`-q 60`: 1.4 MB). Re-saving as JPEG at lower quality barely helps (4.7 MB at 85): the noise in
these photos is what JPEG is bad at. The file names are listed once, in `src/gfx/terrain.js`. Look at the
ground close up before and after, especially the normal maps. Every browser that runs WebGL2 reads WebP.

**4. Release canvas pixels after upload.** A `CanvasTexture` keeps its canvas alive for as long as the
texture lives, and Chrome keeps a large canvas's pixels on the graphics side. 1,045 canvases, 1.2 GB.
Setting `canvas.width = canvas.height = 0` once the texture is on the card gave back 1.14 GB in the
experiment. Where to do it: three.js calls `texture.onUpdate` after each upload, so one helper can do it
for every texture that asks. Two things to respect:
- Canvases that are drawn on again (departure boards, the drive-in screen, the work-room screens, the
  scoreboard, anything that sets `needsUpdate` later) must be left alone. Safest is opt-in: the shared
  builders that make nearly all of the bytes (`addPaintedSides` in `src/coachkit.js`, the sheets in
  `src/gfx/oldwest.js` and `src/gfx/city.js`, the `signTex` helpers) call the helper; nothing else changes.
- `main.js` recovers from a lost graphics context in place by letting three.js upload everything again. A
  released canvas cannot be uploaded again. Either keep the paint function so the canvas can be redrawn, or
  reload the page when the context comes back and textures have been released. This is the real risk; it
  matters most on iPads, which lose the context under memory pressure, and which this fix helps most.

**5. Ambient occlusion and the governor.** Two changes in `src/gfx/realism.js`, which the shadows and night
lighting session is working in, so agree it with that session first.
- r160's `GTAOPass` renders the scene a second time with a normal material when it has no G-buffer of its
  own (`renderOverride`, 24 ms a frame, plus 12 ms saving and restoring `visible` on 16,000 objects, which
  is also where the bug-sweep session's vanishing objects come from). `GTAOPass.setGBuffer(depthTexture)`
  lets it work from a depth texture and rebuild directions from depth instead. Giving the composer's render
  target a depth texture and passing it in removes the second scene draw. Check how it looks with the 4x
  multisampled target; depth-only directions are slightly rougher on fine detail.
- The governor's first move when frames are slow is to lower resolution, and it only drops occlusion once
  resolution is at the floor. Occlusion is the expensive one. Turn that order round, and after each step
  check that the frame time actually fell; if it did not, put the picture back. On Medium today it gives
  up three quarters of its pixels for no gain.

**6. Drop the tab's copy of static mesh data.** three.js keeps every vertex array in the tab after sending
it to the card: 844 MB. For meshes that never change, `attribute.onUpload(function () { this.array = null; })`
frees it (the experiment emptied them all and got 879 MB back). Do it inside the shared merge and batch
helpers (`mergeParts` in `src/util.js`, `batchCityStatics` in `src/gfx/city.js`, the terrain tiles) for the
big static meshes only. Before dropping, compute the bounding box and sphere. Do not do it for anything
that is merged again later, read back (`toNonIndexed`, height or hit tests against the mesh), or animated.
The same lost-context caveat as fix 4 applies. A separate and safer saving in the same place: much of the
merged geometry is un-indexed (about 62 bytes a triangle on average, 103 for the townsfolk mesh); merging
with an index and 16-bit colours would roughly halve it on both sides.

**7. Smaller generated textures on Medium.** Every level draws its car sides 2048 pixels long and its
building sheets at 2048 x 2048. Reading the size from `GFX` (`src/gfx/settings.js`) in `src/coachkit.js`
(`spec.px || 2048`) and `src/gfx/oldwest.js` (`SHEET`) and halving it on Medium quarters those textures and
their canvases. Medium is what tablets get, and tablets are where memory runs out. Also worth a look on
every level: name boards and signs are made once per object (110 canvases of 512 x 96, 70 of 512 x 128);
`AGENTS.md` already says to cache drawn textures by a key.

**8. Cab windows.** `renderViews` in `src/cabinterior.js` renders the scene into three 512 x 320 targets
every frame. Options, cheapest first: render one window per frame in turn (each then updates 20 times a
second, which is plenty for a side window); set `renderer.shadowMap.autoUpdate = false` around those
renders so the shadow map is not redrawn for each; skip a window the camera is not facing.

**9. Preload while the menu is up.** The player spends a few seconds reading the menu while nothing
downloads. `<link rel="modulepreload" href="./src/main.js">` plus one line per module in `index.html`
starts all 177 downloads at once, at menu time, and flattens the four-step import chain. It needs no build.
The cost is a list of 177 lines that must match the imports; `dev/perf/import-graph.mjs --json` prints the
list, so it can be regenerated in one command, and a stale list only wastes a download, it does not break
anything. Add `<link rel="preload" as="image">` for the six terrain photos too. If fix 12 is done, this
shrinks to two or three lines.

**10. Cache headers.** Add a `vercel.json` at the repo root (the Vercel CLI reads it on every deploy, no
change to Jack's command):

```json
{
  "headers": [
    { "source": "/lib/(.*)",    "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800, stale-while-revalidate=2592000" }] },
    { "source": "/assets/(.*)", "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800, stale-while-revalidate=2592000" }] },
    { "source": "/icons/(.*)",  "headers": [{ "key": "Cache-Control", "value": "public, max-age=604800" }] }
  ]
}
```

Leave `src/` and `index.html` on the default (always re-checked) for as long as file names do not change
when their content does. Jack deploys several times a day; a long cache on `src/` without hashed names
would leave players running half old, half new code. If a texture in `assets/` is ever changed in place,
give it a new name. Hashed names from fix 12 are what make `max-age=31536000, immutable` safe for everything.

**11. Far trains.** Trains are marked never-cull on purpose (`src/train.js:212`) so a moving train never
vanishes. But 67 of the 78 are over 1.5 km from the player at the start, most of them standing still
(exhibits, yard stock, the subway, New York). A distance test once a second in `src/train.js` that sets
`car.group.visible` for trains beyond fog range (about 4 km) or parked ones beyond 1.5 km is small and
keeps all game logic as it is. Building trains only when the player comes near would save the memory too
(599 MB of painted sides), but every train is created in `main.js` (lines 4190 to 5480) and schedules,
controllers and the dispatcher all expect them to exist. That is the big version; plan it with Jack.

**12. A production bundle.** Tried with esbuild 0.24: the whole game bundles and minifies in 0.2 s to one
2.5 MB file, 684 KB with brotli (against 1,638 KB sent today in 177 files), and the bundled game loaded
to its first frame with no errors (`serve-whatif.py bundle=...`). The command:

```
esbuild src/main.js --bundle --minify --format=esm --target=es2022 \
  --alias:three=./src/gfx/three-shim.js --external:'https://*' --outfile=...
```

What it means for Jack's hand deploy with the Vercel CLI. Two ways:

- **A build command in `vercel.json`** (`"buildCommand": "npm run build"`, `"outputDirectory": "dist"`).
  Jack still types the same `vercel --prod`; Vercel runs the build on its side. Needs a `package.json` with
  esbuild as a dev dependency and a small build script that bundles, copies `index.html`, `assets/`,
  `icons/` and the manifest into `dist/`, and points the script tag at the bundle. Playing locally from the
  plain folder keeps working exactly as now, because the source files do not change.
- **A prebuilt folder** (`npm run build` on Jack's machine, then `vercel dist --prod`). One more step to
  remember, and a deploy without it would ship a stale build. Not recommended for a hand deploy.

Things the build script must get right (all found in the trial):
- The importmap alias for `three` (the flag above).
- Two texture paths are written relative to a source file (`new URL('../../assets/...', import.meta.url)` in
  `src/gfx/terrain.js` and `src/gfx/water.js`). Either emit the bundle two folders deep or make those two
  paths relative to the page.
- `boot.js` and `main.js` both import `multiplayer.js`. Bundle both entry points together with
  `--splitting`, or the game gets two copies of the multiplayer state.
- Firebase stays an outside import (`--external:'https://*'`).
- Add `--entry-names=[name]-[hash]` so fix 10 can cache forever.
- esbuild warns about one real slip: `src/jackroad.js` defines `info` twice in one object (lines 180 and
  205); the second silently wins.

The risk is not technical, it is one more moving part between Jack's edit and the live site. Do fixes 3, 9
and 10 first: they get most of the download gain with no build.

**13. Only upload what is in view.** The last block of `main.js` switches frustum culling off and renders
once so everything is on the card before play ("without this the game freeze-hitches at random moments").
Leaving culling on cut the graphics process by 1.4 to 1.9 GB at the first frame. It did not make loading
faster here, and it brings back the hitch the warm-up was written to remove, so do it only together with
something that spreads the uploads (a few objects a frame from a queue, nearest first). With fixes 1, 2, 4
and 7 done there is far less to upload and this matters less. One line in `main.js`.

**14. Terrain height.** `heightAt` is a third of loading. The world is the same on every load (`AGENTS.md`:
no `Math.random()` in layout), so the home tiles' height grid could be computed once and shipped as a
file (roughly 920 x 590 samples on the 9.13 m grid: about 2 MB as 32-bit floats, well under 1 MB packed as
16-bit and compressed), or computed in a Web Worker while the menu is up, or cached in IndexedDB after
the first load. A shipped file must be regenerated whenever a track, river or pad moves, which is often;
the worker or the cache has no such trap. Cheaper first step: profile `heightRaw` (2.5 s) and `tracksNear`
(1.0 s) for a spatial grid so each vertex only tests nearby tracks.

**15. `buildTrestles`** (`src/structures.js:390`) is 1.5 s of asking the ground height along every line.
Once fix 14 gives a cached grid it can read that; on its own, a coarser first pass (every 20 m, refine
only where the track is high above the ground) should take most of it.

**16. Shader warm-up.** r160 has `renderer.compileAsync(scene, camera)`, which uses the browser's parallel
shader compile so the page keeps running while programs build. Calling it before the warm-up render (and
showing progress) turns a frozen 13 s on a first load into a moving loading screen. 141 programs is also a
lot: materials that differ only in a flag each get their own; a pass over `src/gfx/materials.js` and the
shim's auto-surface rules for near-duplicates would shorten this for everyone.

**17. More places on first approach.** The pattern exists (`ensure()` in `src/bigairports.js`). By what
they hold, the candidates are: Circuit of the Americas (79 MB), the Durango & Silverton towns (after fix
2), Scuderia Motors (65 MB), Six Flags and the mines (62 MB), Austin Amtrak (55 MB), the Aspen lodge
(54 MB), Houston and Galveston (45 MB), the crayon factory (45 MB), the runways (41 MB), New York (22 MB).
Each builder is called at the top level of `main.js` and hands back an object that `main.js` uses in many
places (prompts, blockers, per-frame updates), so each conversion means editing the call and every use.
This is the fix that collides most with Jack's daily edits. Do one place as a pattern with him, then let
new places be written lazy from the start. It saves memory, not much loading time.

**18. Static matrices.** `updateMatrixWorld` walks 16,000 objects every frame (12 ms on Ultra, where it is
run for each pass). `src/cota.js` already sets `matrixAutoUpdate = false` on its static meshes. Doing that
in the shared builders (`mergeParts` users, `batchCityStatics`, the old-west `Site`) after placing things
removes most of it. Risk: anything that is moved later without calling `updateMatrix()` stops moving.

**19. Firebase.** `src/boot.js` imports `src/multiplayer.js` at the top, which imports two Firebase files
from `www.gstatic.com` before the menu can draw. Import it when the Multiplayer button is clicked instead.

**20. Compressed textures.** KTX2 with Basis needs `KTX2Loader` and its transcoder files added to `lib/`
and textures converted offline. It only helps textures that come from files, and the game has seven of
those, about 39 MB on the card. The 1.7 GB is drawn at run time on canvases and cannot be compressed without
first baking the paint jobs into files, which gives up the "any colours, any number" builders. Fixes 4 and
7 get the memory back much more cheaply. Not worth doing now.

### Which fixes touch `src/main.js`

Jack edits `main.js` several times a day, so:

- **Heavy:** 17 (places on first approach) and the full version of 11 (trains built on approach).
- **A line or a few:** 13 (the warm-up block at the very end), 16 (the same block), 14 (the `buildTerrain`
  call), and call-site flags for 6 and 18.
- **None:** 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 15, 19, 20, and the small version of 11.

A good first week that never opens `main.js`: 1, 2, 3, 8, 9, 10, then 4 and 7. From the tables above that
is roughly 2 to 3 GB of memory (4 and 7 overlap, so they do not simply add), 4.8 MB of download, about 2 s
off click-to-play on the live site, about 1.5 s off the world build, and half the triangles in every frame.

## 6. What could not be measured

- **Jack's own machine, a Windows PC, an iPad or a phone.** Everything here is one fast Mac. On a slower
  computer the world build (CPU) grows the most; on a tablet memory is the wall, and the 7 to 8 GB here
  cannot fit, so the browser will be dropping the graphics context or the tab.
- **Quiet-machine times.** Four other sessions were running the game. The best times (11.8 s) are probably
  close to a quiet machine; the middles are not.
- **A real screen.** Headless Chrome draws with the real GPU but shows nothing, and its frames are not tied
  to a display. The "left alone" frame rates are indications, not what a player would see.
- **Compile time on its own.** Chrome compiles functions when they first run; that cost is inside the
  world build and the first frames and could not be split out. Parsing was measured (about 150 ms).
- **A cold shader cache, repeatably.** Seen once (13.3 s). Measuring it again means clearing the system's
  shader cache for Chrome, which was not done.
- **Network on a slow or far connection.** One live load from one place. No throttled runs: the local
  server is HTTP/1.0 without compression and would give misleading numbers.
- **Graphics memory, exactly.** WebGL does not report it. The figures are a tally of what the game asked
  for (exact) and the process footprint (real, but it includes Chrome's own overhead and the system's
  copies).
- **Places far from the test spots** (New York, Las Vegas, California, the airports in use) and
  multiplayer. Night was not measured either (the windows and lamps add lights and bloom).
- **Ultra and High frame counts away from the start** are understated by the vanishing-objects bug noted
  in section 4.
- **Whether the lower-quality WebP and the depth-only occlusion look as good.** Sizes and times were
  measured; nobody looked at the pictures.
- **The saving of each "estimate" row.** Only the rows marked measured were tried.

## 7. How to measure again

Needs Node 22 or newer and Google Chrome. Nothing to install. From the repo root:

```
python3 -m http.server 8917 --bind 127.0.0.1          # in one terminal; pick a port nobody else is using

node dev/perf/import-graph.mjs                         # files, bytes and import depth, no browser
node dev/perf/measure.mjs --gfx ultra  --out /tmp/ultra.json            # one load: times and totals
node dev/perf/measure.mjs --gfx ultra  --mem --soak 180 --out /tmp/ultra-mem.json   # memory by loading step, then 3 minutes of play
node dev/perf/measure.mjs --gfx medium --spots --watch 90 --out /tmp/medium-frames.json   # frame cost at the five spots
node dev/perf/measure.mjs --gfx ultra  --profile --out /tmp/ultra-prof.json         # CPU profile of the load
node dev/perf/measure.mjs --gfx ultra  --spots --frameprofile --out /tmp/ultra-fp.json   # CPU profile of frames
node dev/perf/measure.mjs --gfx ultra  --mem --whatif --out /tmp/whatif.json        # free canvases and mesh copies, see what comes back
node dev/perf/measure.mjs --gfx ultra  --eval dev/perf/whatif-frames.js             # hide things one by one, count draw calls
node dev/perf/measure.mjs --gfx ultra  --mem --eval dev/perf/attr-trains.js         # how much is trains, how much is the D&S

node dev/perf/summary.mjs /tmp/ultra-mem.json --phases --scene       # print any result file as tables
node dev/perf/summary.mjs /tmp/ultra-prof.json --profile

python3 dev/perf/serve-whatif.py 8918 nowarm           # the game with one edit applied in memory
node dev/perf/measure.mjs --url http://127.0.0.1:8918/ --gfx ultra --mem --out /tmp/nowarm.json
```

Live-site headers: `curl -sI -H 'Accept-Encoding: gzip, br, zstd' https://tcnm-railway.vercel.app/src/main.js`.

Things to know:

- Each run starts its own headless Chrome with a throwaway profile, opens one game tab and closes Chrome at
  the end. Run one at a time: a load needs about 8 GB.
- Use `127.0.0.1`, not `localhost`, and check the port is free first (`lsof -iTCP:8917 -sTCP:LISTEN`).
  During this work another session was already serving a different branch on the first port tried, and
  `localhost` quietly reached that one.
- Use a run without `--mem` for times. `--mem` adds about 0.15 s of its own and slows WebGL calls a little.
- The first load after a restart or a Chrome update is the slow, cold-shader one. Throw it away or report
  it on its own.
- After any fix, the lines to compare are: click to first frame; tab and graphics-process footprint at
  first frame; draw calls and triangles at the station on Medium (2,223 and 7.5 M today).

| File | What it is |
|---|---|
| `dev/perf/import-graph.mjs` | Follows imports from `boot.js` and `main.js`: files, raw / gzip / brotli bytes, depth |
| `dev/perf/measure.mjs` | Drives Chrome and writes one JSON result per load |
| `dev/perf/probe.js` | The listener put into the page (loading steps, canvases, WebGL tally, scene walk, frame timer) |
| `dev/perf/cdp.mjs` | A small Chrome DevTools client using Node's own WebSocket |
| `dev/perf/summary.mjs` | Prints result files |
| `dev/perf/serve-whatif.py` | Serves the folder with named one-line edits applied in memory |
| `dev/perf/whatif-frames.js`, `dev/perf/attr-trains.js` | Small in-page experiments for `--eval` |
