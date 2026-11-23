// alaska-stock.js — Alaska Railroad specific locomotives and cars.
// Uses existing builders (buildRoadDiesel for SD70MAC/GP40-2 style, coach builders for passengers).
// Paint: modern blue-and-gold (ARR standard), some older schemes as options.
// Special Alaska-only cars: intermodal wells, coal hoppers for Healy, etc.

import { buildRoadDiesel } from './roaddiesel.js';
import { buildCoachIn, buildChiefObservation } from './superchief.js';
import { buildWellCar, buildBoxcar, buildGondola } from './freightcars.js';

const ARR_BLUE = 0x0a2a5a;   // dark blue
const ARR_GOLD = 0xf2c12e;   // gold
const ARR_SILVER = 0xc8d0d8;

export function buildARRSD70MAC(number = '4015') {
  return buildRoadDiesel({
    length: 22.5,
    axles: 6,
    cab: 'wide',
    style: 'modern',
    color: ARR_BLUE,
    accent: ARR_GOLD,
    stripe: true,
    number,
    roof: 0x1a2030,
  });
}

export function buildARRGP40(number = '3012') {
  return buildRoadDiesel({
    length: 18.5,
    axles: 4,
    cab: 'standard',
    color: ARR_BLUE,
    accent: ARR_GOLD,
    stripe: true,
    number,
  });
}

export function buildARRPassengerCoach(opts = {}) {
  return buildCoachIn({
    color: ARR_BLUE,
    accent: ARR_GOLD,
    windows: 12,
    ...opts,
  });
}

export function buildARRDome(opts = {}) {
  return buildChiefObservation({
    color: ARR_BLUE,
    accent: ARR_GOLD,
    ...opts,
  });
}

export function buildARRWellCar() {
  return buildWellCar({ color: 0x2a3038, accent: ARR_GOLD });
}

export function buildARRCoalHopper() {
  return buildGondola({ color: 0x1a1c20, accent: ARR_GOLD, length: 14 });
}

// Full consist helpers
export function makeARRLoco(number) {
  const loco = buildARRSD70MAC(number);
  loco.kind = 'loco';
  loco.isLoco = true;
  return [loco];
}

export function makeARRPassenger(count = 4) {
  const cars = [];
  for (let i = 0; i < count - 1; i++) {
    const c = buildARRPassengerCoach();
    c.kind = 'passenger';
    cars.push(c);
  }
  const dome = buildARRDome();
  dome.kind = 'passenger';
  cars.push(dome);
  return cars;
}

export function makeARRFreight(types = ['well', 'box', 'hopper']) {
  return types.map((t) => {
    let c;
    if (t === 'well') c = buildARRWellCar();
    else if (t === 'hopper') c = buildARRCoalHopper();
    else c = buildBoxcar({ color: 0x3a4048 });
    c.kind = 'freight';
    return c;
  });
}
