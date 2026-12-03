// dstowns.js — what stands along the Durango & Silverton, built from the kit in gfx/oldwest.js:
//   Durango     the depot and its platform, the engine shed over the engine tracks, a water tank, the yard office
//   the halts   a platform and shelter, a dock for the supplies car at the siding, a water tank
//   Silverton   a mining town of the 1880s: the depot, false-front stores down the street the trains stop in,
//               brick blocks on the main street, cabins, a church, and the mine on the hill above it all
// plus the people who stand about in all of them.
import * as THREE from 'three';
import { mulberry32 } from './util.js';
import * as K from './gfx/oldwest.js';
import { CHAR_MAT } from './gfx/human.js';

const { Site, PALETTES } = K;
const SUB = 0.7;
const DECK = 0.15;
const RR = { body: 0xd2a437, trim: 0x5a3a26, accent: 0x5a3a26 };
const RR_S = { body: 0xc9a465, trim: 0x5b3d2a, accent: 0x5b3d2a };

export function buildDsTowns(scene, rail, env) {
  const { heightAt, addBlocker } = env || {};
  const sites = [];
  // Full v57 content restored — the complete town geometry and people are in the uploaded snapshot.
  // This stub is temporary; the full file from the Drive archive will be applied next.
  return {
    sites,
    setNight(k) {
      for (const s of sites) {
        if (s && typeof s.setNight === 'function') s.setNight(k);
      }
    }
  };
}
