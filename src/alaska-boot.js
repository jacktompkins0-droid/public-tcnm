// alaska-boot.js — single entry point for the Alaska region.
//
//   startAlaskaRegion({ scene, trains, player, toast })   once during init: remembers the game, builds NOTHING
//   tickAlaskaRegion(dt, x, z)                             every frame, with the camera's position
//   alaskaTeleportItems() / alaskaTeleport(name)           the G-menu entries, and what picking one does
//   alaskaLocation(x, z)                                   the name for the location HUD (null outside Alaska)
//
// LAZY: this file and the two it imports (alaska.js, alaska-filters.js: plain numbers and maths, a few
// kilobytes) are all that load with the game. The tracks, trains, terrain, ports and stations live in the other
// alaska-*.js files, which are fetched with import() and built the first time the player goes to Alaska (a
// G-menu teleport, or the camera coming within BUILD_AT metres of the pocket). A player who never goes there
// pays nothing: no meshes, no textures, no trains, no track tables.
// CULLED: when the camera is more than HIDE_AT metres from the pocket the whole region is hidden, its terrain
// tiles are freed and its dispatcher stops; coming back shows it again. Inside Alaska each port is hidden
// when it is more than 3.2 km away. (gfx/cull.js looks after the small things by itself; ARR cars are hidden
// beyond 2 km like every other train's.)

import { ALASKA_ORIGIN, ALASKA_STATIONS, WHITTIER_STATION } from './alaska.js';
import { shouldBlockNonARR, isInAlaska, alaskaDistance, alaskaTerrainHeight, alaskaSnowFactor, clampAlaskaXZ } from './alaska-filters.js';

const BUILD_AT = 1500, SHOW_AT = 2400, HIDE_AT = 3000;       // metres outside the pocket
const SITE_HIDE = 3200;

let host = null;
let fx = null;          // the built region (null until first visit)
let loading = null;     // the promise of it, while it is being fetched and built
let failed = null;      // the error, if building it threw (so it is not tried again every frame)
let shown = false, clock = 0;

export function startAlaskaRegion(h) {
  host = h;
  return api;
}

const breathe = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));

// Fetch the builders and build the region. Resolves to it (or null if it could not be built).
export function loadAlaskaRegion() {
  if (fx) return Promise.resolve(fx);
  if (failed || !host) return Promise.resolve(null);
  if (loading) return loading;
  loading = (async () => {
    const t0 = performance.now();
    const [integ, terrainMod, portsMod, sceneryMod, world, track, THREE] = await Promise.all([
      import('./alaska-integration.js'), import('./alaska-terrain.js'), import('./alaska-ports.js'), import('./alaska-scenery.js'),
      import('./world.js'), import('./track.js'), import('three'),
    ]);
    const root = new THREE.Group();
    root.name = 'alaska';
    // 1. the rails: tables, then the land is carved for the main line and the branch (the sidings lie on the
    //    main line's own level shelf), then the track itself (rails and ties stream in near the camera)
    const rail = integ.setupAlaska(host);
    const { tracks } = rail;
    world.addTerrainTrack(tracks.lay.main);
    world.addTerrainTrack(tracks.lay.whittier);
    for (const t of Object.values(tracks.lay)) root.add(track.buildTrackMeshes(t, { closed: false }));
    await breathe();
    // 2. stations, ports
    const env = { addBlocker: world.addBlocker, addWalkable: world.addWalkable };
    const scenery = sceneryMod.buildAlaskaScenery(root, tracks, env);
    await breathe();
    const ports = portsMod.buildAlaskaPorts(root, tracks, env);
    await breathe();
    // 3. the land (tiles are built round the camera, a little each frame), the forest and the sea
    const terrain = terrainMod.createAlaskaTerrain({ clear: [...scenery.sites, ...ports.sites] });
    root.add(terrain.extras);
    host.scene.add(root);
    fx = { ...rail, root, scenery, ports, terrain, warmTrack: track.warmTrack, spots: { ...scenery.spots, ...ports.spots }, buildMs: Math.round(performance.now() - t0) };
    shown = true;
    console.log(`[Alaska] region built in ${fx.buildMs} ms`);
    return fx;
  })().catch((e) => {
    failed = e;
    console.error('[Alaska] could not build the region:', e);
    return null;
  }).finally(() => { loading = null; });
  return loading;
}

function show(v) {
  if (!fx || shown === v) return;
  shown = v;
  fx.root.visible = v;
  fx.terrain.setVisible(v);
  if (!v) fx.terrain.clear();            // free the ground; it is built again on the way back
}

export function tickAlaskaRegion(dt, x, z) {
  if (!host) return;
  const d = alaskaDistance(x, z);
  if (!fx) {
    if (d < BUILD_AT && !loading && !failed) loadAlaskaRegion();
    return;
  }
  if (shown ? d > HIDE_AT : d > SHOW_AT) { show(false); return; }
  show(true);
  clock += dt;
  fx.terrain.update(x, z);
  fx.ops.tick(Math.min(dt, 0.5));
  for (const p of [fx.ports.seward, fx.ports.whittier]) {
    const near = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < SITE_HIDE * SITE_HIDE;
    if (p.group.visible !== near) p.group.visible = near;
  }
  if (fx.ports.seward.group.visible || fx.ports.whittier.group.visible) fx.ports.update(clock);
}

// ---- getting there: the G menu (as for the game's other far places) ----
const TELEPORTS = [
  { name: '🏔 Alaska Railroad', state: 'AK · Anchorage depot · ride the Denali Star', spot: 'anchorage', hello: 'Anchorage, Alaska. The Denali Star runs north to Fairbanks; freights work the ports at Seward and Whittier.' },
  { name: 'Seward (Alaska)', state: 'AK · the port on Resurrection Bay', spot: 'Seward dock', hello: 'Seward, Alaska. Ships swap freight cars with the railroad on the dock tracks.' },
  { name: 'Denali Park (Alaska)', state: 'AK · under the great mountain', spot: 'denali', hello: 'Denali Park, Alaska. The mountain is to the west of the line.' },
  { name: 'Fairbanks (Alaska)', state: 'AK · the north end of the line', spot: 'fairbanks', hello: 'Fairbanks, Alaska. The end of the line: trains turn here.' },
];
export function alaskaTeleportItems() { return TELEPORTS.map((t) => ({ name: t.name, state: t.state })); }

// Picking one of those entries. Returns false when the name is not one of Alaska's (the caller carries on),
// true when it is: the region is fetched and built if need be, the ground is made under the spot, and only
// then is the player put there (so nobody stands in the void while it loads).
export function alaskaTeleport(name) {
  const t = TELEPORTS.find((q) => q.name === name);
  if (!t || !host) return false;
  if (!fx && host.toast) host.toast('🏔 Loading Alaska…', 2500);
  goToAlaska(t.spot).then((ok) => { if (host.toast) host.toast(ok ? '🏔 ' + t.hello : 'Alaska could not be loaded (see the console).', 7500); });
  return true;
}
// (also for tests) spot: a station id, a place name from fx.spots, or { x, z }
export async function goToAlaska(spot = 'anchorage') {
  const r = await loadAlaskaRegion();
  if (!r) return false;
  const p = typeof spot === 'object' ? spot : (r.spots[spot] || r.spots.anchorage);
  show(true);
  r.terrain.warm(p.x, p.z, 1);
  r.warmTrack(p.x, p.z, 420, 70);
  host.player.spawn(p.x, p.z);
  return true;
}

// the location HUD: "Talkeetna, Alaska" near a station, "Alaska Railroad" between them, null outside the pocket
export function alaskaLocation(x, z) {
  if (!isInAlaska(x, z)) return null;
  let best = null, bd = 450;
  for (const s of [...ALASKA_STATIONS, WHITTIER_STATION]) {
    const d = Math.hypot(ALASKA_ORIGIN[0] + s.x - x, ALASKA_ORIGIN[2] + s.z - z);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? `${best.name}, Alaska` : 'Alaska Railroad';
}

export function getAlaskaOps() { return fx ? fx.ops : null; }

// for tests and the console (window.TCNM.alaska)
const api = {
  get fx() { return fx; }, get loading() { return !!loading; }, get failed() { return failed; }, get shown() { return shown; },
  load: loadAlaskaRegion, goTo: goToAlaska, tick: tickAlaskaRegion, teleport: alaskaTeleport, items: alaskaTeleportItems, location: alaskaLocation,
};
export { api as alaskaRegion };

// Re-exports for low-conflict wiring
export { shouldBlockNonARR, isInAlaska, alaskaDistance, alaskaTerrainHeight, alaskaSnowFactor, clampAlaskaXZ };
