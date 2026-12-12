// alaska-boot.js — single entry point for the Alaska region.
//
//   startAlaskaRegion({ scene, trains, player, toast, nightness })   once during init: remembers the game, builds NOTHING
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

// The build-out (branch fix/alaska-buildout, contract in docs/alaska-buildout.md): towns with their depots and
// people, and the wildlife. Their files are NOT in this branch, and asking for a file that is not there puts
// an error in the console, so each is asked for only when switched on here. Set to true in the branch that has
// src/alaska-towns.js / src/alaska-wildlife.js; nothing else needs to change.
// works: the track gangs and the Nenana power plant (src/alaska-works.js).
// cityTram: the Anchorage streetcar (src/alaska-tram.js).
// bigPort: the working port of Whittier (src/alaska-bigport.js draws it, src/alaska-portops.js runs it).
const BUILDOUT = { towns: true, wildlife: true, cityTram: true, bigPort: true, works: true };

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
    for (const t of tracks.carve) world.addTerrainTrack(t);          // the main line, the branch, the turning loops
    // (the port of Whittier lays its yard, quay and barge tracks before any rail is drawn or the land is made)
    let portMod = null, portLay = null;
    if (BUILDOUT.bigPort) {
      try { portMod = await import('./alaska-bigport.js'); portLay = portMod.layPortTracks(tracks, world); } catch (e) { console.error('[Alaska] the port tracks failed:', e); portLay = null; }
    }
    for (const t of Object.values(tracks.lay)) root.add(track.buildTrackMeshes(t, { closed: false }));
    await breathe();
    // 2. towns (the build-out, when it is there), stations, ports, wildlife
    const env = { addBlocker: world.addBlocker, addWalkable: world.addWalkable };
    const benv = { parent: root, tracks, ...env, groundTop: terrainMod.alaskaGroundTop, groundAt: terrainMod.alaskaMeshHeightAt, scene: host.scene, trains: host.trains };
    // (one of these failing must not take the railway down with it)
    const extra = async (on, file, fn) => {
      if (!on) return null;
      try { const mod = await import(file); return mod[fn](benv) || null; } catch (e) { console.error(`[Alaska] ${fn} failed:`, e); return null; }
    };
    const towns = await extra(BUILDOUT.towns, './alaska-towns.js', 'buildAlaskaTowns');
    // where the towns build a depot and platform, the plain station of alaska-scenery.js is left out
    const scenery = sceneryMod.buildAlaskaScenery(root, tracks, env, { skip: [...((towns && towns.stations) || [])], noStop: portLay ? [tracks.lay.whittier] : [] });
    await breathe();
    const ports = portsMod.buildAlaskaPorts(root, tracks, env, { bigWhittier: !!portLay });
    let bigPort = null;
    if (portLay) { try { bigPort = portMod.buildBigPort({ ...benv, ports, ops: rail.ops, host, lay: portLay, blockers: world.BLOCKERS }); } catch (e) { console.error('[Alaska] the port failed:', e); } }
    await breathe();
    const wildlife = await extra(BUILDOUT.wildlife, './alaska-wildlife.js', 'buildAlaskaWildlife');
    const tram = await extra(BUILDOUT.cityTram, './alaska-tram.js', 'buildAlaskaTram');
    // the track gangs beside the line and the power plant in the Nenana loop (alaska-works.js)
    const works = await extra(BUILDOUT.works, './alaska-works.js', 'buildAlaskaWorks');
    // 3. the land (tiles are built round the camera, a little each frame), the forest and the sea
    const terrain = terrainMod.createAlaskaTerrain({ clear: [...scenery.sites, ...ports.sites, ...((towns && towns.sites) || []), ...((bigPort && bigPort.sites) || []), ...((works && works.sites) || [])] });
    root.add(terrain.extras);
    host.scene.add(root);
    // the railway has been running all along: bring it up to the present (alaskaops.js catchUp; a few milliseconds)
    rail.ops.catchUp(railClock);
    fx = { ...rail, root, scenery, ports, towns, wildlife, tram, bigPort, works, terrain, warmTrack: track.warmTrack, spots: { ...scenery.spots, ...ports.spots, ...((towns && towns.spots) || {}) }, buildMs: Math.round(performance.now() - t0) };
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

// The railway's own clock, in seconds. It runs from the moment the game starts, whether or not anybody is in
// Alaska, and starts two hours in, so the trains are already spread along the line the first time you look.
let railClock = 7200;

export function tickAlaskaRegion(dt, x, z) {
  if (!host) return;
  if (dt > 0) railClock += Math.min(dt, 5);
  const d = alaskaDistance(x, z);
  if (!fx) {
    if (d < BUILD_AT && !loading && !failed) loadAlaskaRegion();
    return;
  }
  if (shown ? d > HIDE_AT : d > SHOW_AT) { show(false); if (board.el && board.id) { board.id = null; board.el.style.display = 'none'; } return; }      // (hidden: the clock runs on, the trains catch up when you come back)
  show(true);
  clock += dt;
  fx.terrain.update(x, z);
  // the trains: one step a frame while you are here; if the clock has got ahead (you were away), catch up first
  if (railClock - fx.ops.now > 1.5) fx.ops.catchUp(railClock - Math.min(dt, 0.5));
  fx.ops.tick(Math.max(0.001, Math.min(railClock - fx.ops.now, 0.5)));
  for (const p of [fx.ports.seward, fx.ports.whittier]) {
    const near = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < SITE_HIDE * SITE_HIDE;
    if (p.group.visible !== near) p.group.visible = near;
  }
  if (fx.ports.seward.group.visible || fx.ports.whittier.group.visible) fx.ports.update(clock);
  tickBoard(x, z);
  // the build-out: towns hide themselves when far, animals move; windows and lamps follow the game's night
  {
    _viewer.x = x; _viewer.z = z;
    const k = host.nightness ? host.nightness() : 0;
    for (const b of [fx.towns, fx.wildlife, fx.tram, fx.bigPort, fx.works]) {
      if (!b) continue;
      if (b.update) b.update(dt, _viewer);
      if (b.setNight && Math.abs(k - (b.__night ?? -1)) > 0.004) { b.__night = k; b.setNight(k); }
    }
  }
}
const _viewer = { x: 0, z: 0 };

// ---- getting there: the G menu (as for the game's other far places) ----
const TELEPORTS = [
  { name: '🏔 Frontier Railroad', state: 'AK · Anchorage depot · ride the Denali Star', spot: 'anchorage', hello: 'Anchorage, Alaska. The Denali Star and the Aurora run north to Fairbanks; the Coastal Classic, the Glacier Discovery and the freights run south to Seward and Whittier.' },
  { name: 'Seward (Alaska)', state: 'AK · the port on Resurrection Bay', spot: 'Seward dock', hello: 'Seward, Alaska. Ships swap freight cars with the railroad on the dock tracks.' },
  { name: 'Whittier (Alaska)', state: 'AK · the working port: ships, the crane, the Canada rail barge', spot: 'Whittier dock', hello: 'Whittier, Alaska. Three berths, a crane, a yard and a shunter. Walk up to a schedule board, or press , (comma), to see what is due.' },
  { name: 'Denali Park (Alaska)', state: 'AK · under the great mountain', spot: 'denali', hello: 'Denali Park, Alaska. The mountain is to the west of the line.' },
  { name: 'Fairbanks (Alaska)', state: 'AK · the north end of the line', spot: 'fairbanks', hello: 'Fairbanks, Alaska. The end of the line: trains turn on the loop north of the station.' },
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

// the location HUD: "Talkeetna, Alaska" near a station, "Frontier Railroad" between them, null outside the pocket
export function alaskaLocation(x, z) {
  if (!isInAlaska(x, z)) return null;
  let best = null, bd = 450;
  for (const s of [...ALASKA_STATIONS, WHITTIER_STATION]) {
    const d = Math.hypot(ALASKA_ORIGIN[0] + s.x - x, ALASKA_ORIGIN[2] + s.z - z);
    if (d < bd) { bd = d; best = s; }
  }
  return best ? `${best.name}, Alaska` : 'Frontier Railroad';
}

export function getAlaskaOps() { return fx ? fx.ops : null; }
// the next departures (alaskaops.js forecast): [{ inSec, train, from, to, terminus }], soonest first; [] until Alaska
// is built. With `from`, only the departures from that station (its name as the stops call it, e.g. 'Talkeetna').
export function alaskaTimetable(ahead = 1800, from = null) { return fx ? fx.ops.forecast(ahead).filter((r) => !from || r.from === from) : []; }

// ---- the departure boards: walk onto a station's platform and the board for that station shows (top left) ----
// The stations with a board, and how near (metres from the platform's middle) the board shows.
const BOARD_AT = ['anchorage', 'shipcreek', 'talkeetna', 'denali', 'fairbanks', 'seward', 'whittier'], BOARD_R = 45;
const board = { el: null, id: null, next: 0 };
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function boardHtml(id) {
  const name = fx.tracks.at[id].name;
  const rows = alaskaTimetable(3600, name).filter((r) => r.to !== r.from).slice(0, 7);          // (not a train only running round its loop)
  const here = new Set(fx.ops.units.filter((u) => !u.moving && u.where === name).map((u) => u.name));
  const mins = (s) => (s < 45 ? 'now' : `${Math.round(s / 60)} min`);
  let h = `<div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #f6c21c;padding-bottom:4px;margin-bottom:6px">`
    + `<b style="color:#f6c21c;letter-spacing:.06em">ALASKA RAILROAD · DEPARTURES</b><span style="opacity:.8">${esc(name)}</span></div>`;
  if (!rows.length) h += '<div style="opacity:.75">No departures in the next hour.</div>';
  else {
    h += '<table style="width:100%;border-collapse:collapse"><tr style="opacity:.65;text-align:left"><th>Train</th><th>To</th><th style="text-align:right">Leaves</th></tr>';
    for (const r of rows) {
      const boarding = here.has(r.train) && r.inSec < 300;
      h += `<tr><td style="padding:2px 8px 2px 0">${esc(r.train.replace(/^ARR /, ''))}</td>`
        + `<td style="padding-right:8px">${esc(r.to)}</td><td style="text-align:right;color:${boarding ? '#7fe07f' : '#e8eef7'}">${boarding ? 'Boarding · ' : ''}${mins(r.inSec)}</td></tr>`;
    }
    h += '</table>';
  }
  return h + '<div style="opacity:.55;font-size:11px;margin-top:5px">Trains leave when the line ahead is clear: times are the dispatcher\'s best guess.</div>';
}
function tickBoard(x, z) {
  if (typeof document === 'undefined' || !fx || !fx.tracks) return;
  let id = null, bd = BOARD_R * BOARD_R;
  for (const k of BOARD_AT) { const a = fx.tracks.at[k]; if (!a) continue; const d2 = (a.x - x) * (a.x - x) + (a.z - z) * (a.z - z); if (d2 < bd) { bd = d2; id = k; } }
  if (id && !board.el) {
    board.el = document.createElement('div');
    board.el.id = 'alaska-departures';
    board.el.style.cssText = 'position:fixed;top:64px;left:14px;z-index:9000;width:min(460px,92vw);padding:10px 12px;border-radius:10px;background:rgba(8,14,26,.9);color:#e8eef7;font:13px "Helvetica Neue",Arial,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.5);pointer-events:none;border:1px solid #24406e;';
    document.body.appendChild(board.el);
  }
  if (!board.el) return;
  if (id !== board.id) { board.id = id; board.next = 0; board.el.style.display = id ? 'block' : 'none'; }
  if (id && performance.now() >= board.next) { board.next = performance.now() + 1000; board.el.innerHTML = boardHtml(id); }
}

// for tests and the console (window.TCNM.alaska)
const api = {
  get fx() { return fx; }, get port() { return fx && fx.bigPort; }, get loading() { return !!loading; }, get failed() { return failed; }, get shown() { return shown; },
  get clock() { return railClock; }, set clock(v) { railClock = v; }, timetable: alaskaTimetable, boardHtml: (id) => (fx ? boardHtml(id) : ''),
  load: loadAlaskaRegion, goTo: goToAlaska, tick: tickAlaskaRegion, teleport: alaskaTeleport, items: alaskaTeleportItems, location: alaskaLocation,
};
export { api as alaskaRegion };

// Re-exports for low-conflict wiring
export { shouldBlockNonARR, isInAlaska, alaskaDistance, alaskaTerrainHeight, alaskaSnowFactor, clampAlaskaXZ };
