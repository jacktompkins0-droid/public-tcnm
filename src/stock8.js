// stock8.js — ~35 brand-new train kinds (unique models + consists).
// Low-poly, car forward = +Z, origin at railhead, y up.
// Each builder returns { group, length, bogieSpacing, wheels, topY, ... }.
import * as THREE from 'three';
import { onRealFlat, adopt } from './gfx/rebody.js';
import { addRealBogie, couplerParts, underbodyParts, flutingParts, louvreParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT, WHEEL_MAT, ROD_MAT, RED_WHEEL_MAT, GLASS_MAT } from './gfx/materials.js';
import { mergeParts, PART_MAT } from './util.js';
import { taperBoxGeo, roofGeo, wedgeGeo } from './shapes.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFUnitIn, buildCoachIn } from './superchief.js';
import { buildSteamIn, buildTenderIn } from './steamer.js';
import { buildBoxcar, buildCoveredHopper, buildTankCar, buildFlatCar, buildCaboose, buildGondola, buildLogCar, buildWellCar, buildOpenHopper } from './freightcars.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail, buildSpeedElectric } from './gfx/speedtrain.js';
import { buildHarborFreightConsist } from './harborfreight.js';

// ... (rest of the original file content would go here, but for this update we only prepend the import and add the train entry below)

const T = {
  harborfreight: {
    id: 'harborfreight', name: 'Harbor Freight Train', desc: 'Teal switcher with white/orange chevron and three container cars (red engines, gray closed, teal tractor)', color: '#00a8a8',
    make: () => buildHarborFreightConsist(),
    opts: { maxAccel: 0.6, maxBrake: 1.5, maxSpeed: 14 }, cruise: 10,
  },
  // ... existing trains continue here
};

export const NEW_TRAIN_ROSTER = Object.values(T);
