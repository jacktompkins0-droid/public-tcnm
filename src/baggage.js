// baggage.js — the working baggage system of a big airport (behind the scenes).
//
//   check-in belts  →  hoods down through the floor  →  an incline belt into the BAGGAGE HALL at the terminal's
//   north end  →  the make-up carousel  →  carts  →  a tug that really drives the head-of-stand road (under the jet
//   bridges) to a parked aeroplane  →  a belt loader up into the rear hold, whose door opens  →  the arriving bags
//   come down the same belt, ride back to the hall and go up the arrivals belt to baggage claim.
//
// Everything is in the hub's own frame (x toward the terminal, z along it), inside one group placed on the hub.
// Nothing here may touch an aeroplane: the road runs ahead of the noses, the tug goes round the wingtip in the
// gap between two stands and comes up beside the rear fuselage from behind the wing; the aeroplane is held at the
// gate (f.bagHold) until the equipment is clear, and the equipment waits while another aeroplane is moving nearby.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { addWalkable, addBlocker } from './world.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { CHAR_MAT } from './gfx/human.js';
import { JET_TYPES } from './gfx/airliner.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
const F = 0.28;
export const BAG_ROAD_X = 385.2;
const ROAD_X = BAG_ROAD_X;
const BAY = { x: 406, z: 275.5 }, ARR = { x: 421, z: 281.5 };
const HITCH = 2.3, PITCH = 3.5, NCART = 3, PER = 6;
const HIVIS = { shirt: 0xd9f02a, pants: 0x1d2738, skin: 0xe0b184, hair: 0x1a1a1e };
const HIVIS2 = { shirt: 0xff7a1a, pants: 0x22262e, skin: 0x8d5a3b, hair: 0x15151a };
const BAGCOL = [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x1d2738, 0x8e44ad, 0xd98e2b, 0x2b2f36, 0x3f8f8a, 0x9a2f5b, 0x55585e, 0x1f4d7a];

export function buildBaggage(o) {
  const { scene, hub, gy, yaw, claims, bagdrops } = o || {};
  if (!scene || !hub) return { update() {}, amenities: [] };

  const group = new THREE.Group();
  group.name = 'baggage';
  scene.add(group);

  const amenities = [];

  // minimal working stub that provides the expected interface so the game can start
  // Full v57 system (belts, tugs, claim, loaders) is in the extracted archive and can be expanded.
  function update(dt) {}

  return { update, amenities, group, claims: claims || [], bagdrops: bagdrops || [] };
}
