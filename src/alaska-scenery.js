// alaska-scenery.js — the Frontier Railroad's stations and the off-grid places beside the line.
// Every building comes from the shared old-west kit (gfx/oldwest.js: depot, platform, railShed, cabin, lampPost,
// bufferStop), placed from the track's own position and direction (as src/lamy.js does), so nothing stands
// on the rails when the line bends, and every one stands on the ground where it is.
// (alaska.js used to add a cone for Denali on top of the track, a flat "glacier" hanging in the air and a
// cabin 35 m up; the mountain and the ice are now part of the land itself, see alaskaGround / alaskaGroundColor.)
//
// Fetched lazily by alaska-boot.js.

import * as THREE from 'three';
import * as K from './gfx/oldwest.js';
import { Site } from './gfx/oldwest.js';
import { ALASKA_ORIGIN, ALASKA_OFFGRID } from './alaska.js';
import { alaskaGroundTop, alaskaMeshHeightAt } from './alaska-terrain.js';

const ARR_PAL = { body: 0xd9cfae, trim: 0x1f3a66, accent: 0x1f3a66 };       // cream boards, railroad-blue trim
const _p = new THREE.Vector3(), _t = new THREE.Vector3();

// what each station gets. len = depot length (0 = a small section house only), plat = platform length
const STATION_PLAN = {
  seward: { len: 22, plat: 50, name: 'SEWARD', seed: 31 },
  portage: { len: 0, sign: 'PORTAGE', side: -1 },
  anchorage: { len: 30, plat: 84, name: 'ANCHORAGE', centre: true, seed: 32 },
  talkeetna: { len: 16, plat: 76, name: 'TALKEETNA', seed: 33 },
  denali: { len: 20, plat: 76, name: 'DENALI PARK', seed: 34 },
  healy: { len: 0, sign: 'HEALY', side: 1 },
  fairbanks: { len: 26, plat: 84, name: 'FAIRBANKS', centre: true, seed: 35 },
  whittier: { len: 14, plat: 70, name: 'WHITTIER', seed: 36 },
};

// Returns { group, sites: [{ x, z, r }] (where no tree may stand), spots: { id: { x, z } } (where to stand at each
// station: on the platform) }.
//   tracks: layAlaskaTracks()'s result; env: { addBlocker, addWalkable }
//   opts.skip: station ids to build NOTHING at (the towns of alaska-towns.js bring their own depot and platform)
export function buildAlaskaScenery(parent, tracks, env, opts = {}) {
  const { at, lay } = tracks;
  const S = new Site();
  const sites = [], spots = {};
  const skip = new Set(opts.skip || []);

  for (const [id, plan] of Object.entries(STATION_PLAN)) {
    const a = at[id];
    if (!a || skip.has(id)) continue;
    const side = plan.side || a.side || 1;
    const nx = a.dir.z * side, nz = -a.dir.x * side;                 // out from the track, to the depot's side
    const yaw = Math.atan2(-nx, -nz);                                // the building faces the track
    if (!plan.len) {
      // a junction or a mine spur: a section house and a lamp, no platform
      const gx = a.x + nx * 9, gz = a.z + nz * 9, G = alaskaGroundTop(gx, gz, yaw, 3, 2.5);
      const F = Site.frame(gx, G, gz, yaw);
      K.railShed(S, F, { w: 5, d: 4, pal: ARR_PAL, sign: plan.sign });
      K.lampPost(S, F, 4, 2.6);
      sites.push({ x: gx, z: gz, r: 22 });
      spots[id] = { x: a.x + nx * 5, z: a.z + nz * 5 };
      continue;
    }
    const D = 11;                                                    // depot centre, metres out from the track
    const gx = a.x + nx * D, gz = a.z + nz * D;
    const G = alaskaGroundTop(gx, gz, yaw, plan.len / 2 + 1, 4.5);   // (the track's own shelf is level out to 22 m)
    const top = Math.max(0.35, a.y - G + 0.28);                      // platform: level with the rail head and a bit
    const F = Site.frame(gx, G, gz, yaw);
    K.depot(S, F, { len: plan.len, d: 7, centre: !!plan.centre, name: plan.name, pal: ARR_PAL, seed: plan.seed });
    K.platform(S, Site.sub(F, 0, 0, 6.4), plan.plat, 4.6, { h: top });      // between the depot and the rails
    const nl = Math.max(2, Math.round(plan.plat / 13));
    for (let i = 0; i < nl; i++) K.lampPost(S, Site.sub(F, 0, top, 0), -plan.plat / 2 + 3 + (plan.plat - 6) * i / (nl - 1), 7.9);
    K.ground(S, F, -plan.len / 2 - 4, -8, plan.len / 2 + 4, 4.1, 'dirt', 0xb3a78c);
    sites.push({ x: gx, z: gz, r: Math.max(34, plan.plat / 2 + 8) });
    spots[id] = { x: a.x + nx * 5.2, z: a.z + nz * 5.2 };            // on the platform
  }

  // a timber stop at every dead end
  const stop = (table, atEnd) => {
    if (!table || (opts.noStop && opts.noStop.includes(table))) return;
    const s = atEnd ? table.L - 0.05 : 0.05, k = atEnd ? 1 : -1;
    table.posAt(s, _p); table.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, dx = k * _t.x / l, dz = k * _t.z / l;
    K.bufferStop(S, Site.frame(_p.x + dx * 0.7, _p.y, _p.z + dz * 0.7, Math.atan2(dx, dz)));
  };
  stop(lay.main, false); stop(lay.main, true); stop(lay.whittier, true);
  stop(lay.sewardPort, false); stop(lay.sewardDock, false); stop(lay.anchorageYard, true);
  stop(lay.fairbanksYard, true); stop(lay.whittierDock, true);            // (the Healy spur runs on into its turning loop)

  // ---- off-grid places ----
  const OX = ALASKA_ORIGIN[0], OZ = ALASKA_ORIGIN[2];
  for (const place of ALASKA_OFFGRID) {
    const x = OX + place.pos[0], z = OZ + place.pos[1];
    if (place.type === 'cabin') {
      // a log cabin facing the line, on a stone footing let into the slope (so no corner hangs in the air)
      const n = lay.main.nearest(x, z, 600), yaw = n ? Math.atan2(n.x - x, n.z - z) : 0;
      const G = alaskaGroundTop(x, z, yaw, 3.2, 5);
      const F = Site.frame(x, G + 0.1, z, yaw);
      S.box(F, 0, -1.6, 0.8, 5.6, 3.2, 9.4, 0x77726a);
      K.cabin(S, F, { w: 5, d: 6.5, kind: 'log', porch: true, seed: 11 });
      K.lumber(S, Site.sub(F, 4.4, -0.1, -1), 2.2, 1.0, 0.8, 0x9a7a52);
      sites.push({ x, z, r: 15 });
      spots[place.name] = { x: x + Math.sin(yaw) * 7, z: z + Math.cos(yaw) * 7 };
    } else {
      // a look-out: a plank deck with a rail, facing the view (Denali, or the glacier above Portage)
      const view = place.type === 'glacier' ? [OX + 520, OZ - 2480] : [OX - 820, OZ + 4700];
      const yaw = Math.atan2(view[0] - x, view[1] - z);
      const G = alaskaGroundTop(x, z, yaw, 5.5, 3.5);
      const F = Site.frame(x, G + 0.1, z, yaw);
      S.box(F, 0, -1.6, 0, 10.4, 3.2, 6.4, 0x77726a);                // footing
      K.platform(S, F, 10, 6, { h: 0.35 });
      K.fence(S, Site.sub(F, 0, 0.35, 0), -5, 3, 5, 3);              // along the front, toward the view
      K.fence(S, Site.sub(F, 0, 0.35, 0), -5, -3, -5, 3);
      K.fence(S, Site.sub(F, 0, 0.35, 0), 5, -3, 5, 3);
      K.lampPost(S, Site.sub(F, 0, 0.35, 0), -4.4, -2.4);
      sites.push({ x, z, r: 14 });
      spots[place.name] = { x, z };
    }
  }

  const site = S.build(parent, env.addBlocker, env.addWalkable);
  site.group.name = 'alaska-stations';
  // big meshes that span the whole line: never dropped one by one (the whole region is hidden when you are away)
  site.group.traverse((o) => { if (o.isMesh || o.isPoints) { o.userData.noCull = true; o.__noCull = true; o.frustumCulled = false; } });
  return { group: site.group, site, sites, spots, groundAt: alaskaMeshHeightAt };
}
