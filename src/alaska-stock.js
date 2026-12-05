// alaska-stock.js — Alaska Railroad specific locomotives and cars.
// Uses the shared builders (buildRoadDiesel for the SD70MAC / GP40-2, buildCoachIn for coaches and domes,
// freightcars.js for wells, hoppers and boxcars). Paint: modern dark blue and yellow (ARR standard).
// Sizes follow the game's own compressed train scale (its heavy six-axle diesel is 15.4 m, its coach 13 m),
// not the real 22 m, so ARR trains match every other train in the game.

import { buildRoadDiesel } from './roaddiesel.js';
import { buildCoachIn } from './superchief.js';
import { buildWellCar, buildBoxcar, buildOpenHopper } from './freightcars.js';

const ARR_BLUE = 0x0f2f66;   // dark blue
const ARR_GOLD = 0xf2c12e;   // yellow
const ARR_ROOF = 0x1a2030;

// EMD SD70MAC: six axles, wide safety cab, flared radiator (the same options as the game's heavy diesel)
export function buildARRSD70MAC(number = '4015') {
  return buildRoadDiesel({
    length: 15.4, bogieSpacing: 10.4, axles: 6, wheelbase: 3.7,
    cab: 'wide', style: 'modern', stripe: true,
    color: ARR_BLUE, accent: ARR_GOLD, sill: ARR_GOLD, rail: ARR_GOLD, roof: ARR_ROOF,
    number,
  });
}

// EMD GP40-2: four axles, standard cab
export function buildARRGP40(number = '3012') {
  return buildRoadDiesel({
    length: 12, bogieSpacing: 8, axles: 4,
    cab: 'standard', stripe: true,
    color: ARR_BLUE, accent: ARR_GOLD, sill: ARR_GOLD, rail: ARR_GOLD, roof: ARR_ROOF,
    number,
  });
}

// (buildCoachIn takes { body, stripe, roof, dome }; the old `color / accent / windows` options did nothing)
export function buildARRPassengerCoach(opts = {}) {
  return buildCoachIn({ body: ARR_BLUE, stripe: ARR_GOLD, roof: 0x2a3140, ...opts });
}

// a dome car in ARR colours (buildChiefObservation takes no options and is always silver and red)
export function buildARRDome(opts = {}) {
  return buildCoachIn({ body: ARR_BLUE, stripe: ARR_GOLD, roof: 0x2a3140, dome: true, ...opts });
}

// (the freight builders take a colour or a variant number, not an options object)
export function buildARRWellCar(variant = 0) { return buildWellCar(variant); }
export function buildARRCoalHopper(i = 0) { return buildOpenHopper(0x26262b, String(71560 + i * 13), 8, 0x15161a); }
export function buildARRBoxcar(i = 0) { return buildBoxcar([0x0f2f66, 0x7a3b2e, 0x3a4048][i % 3]); }

// Full consist helpers. Every car is tagged with its kind so the physics weighs it properly.
export function makeARRLoco(number, type = 'sd70') {
  const loco = type === 'gp40' ? buildARRGP40(number) : buildARRSD70MAC(number);
  loco.kind = 'loco';
  loco.isLoco = true;
  return [loco];
}

// count cars: coaches with a dome car second from the engine
export function makeARRPassenger(count = 4) {
  const cars = [];
  for (let i = 0; i < count; i++) {
    const c = i === 1 ? buildARRDome() : buildARRPassengerCoach();
    c.kind = 'passenger';
    cars.push(c);
  }
  return cars;
}

export function makeARRFreight(types = ['well', 'box', 'hopper']) {
  return types.map((t, i) => {
    let c;
    if (t === 'well') c = buildARRWellCar(i);
    else if (t === 'hopper') c = buildARRCoalHopper(i);
    else c = buildARRBoxcar(i);
    c.kind = 'freight';
    c.arrType = t;
    return c;
  });
}
