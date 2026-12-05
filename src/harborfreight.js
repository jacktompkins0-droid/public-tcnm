// harborfreight.js — the Harbor Freight Train: a teal dock switcher with an orange sill and handrails,
// and three flat cars of containers (red, grey, teal). Built from the shared builders, at real size:
// the engine is buildRoadDiesel with the cab at the end (a yard switcher), the cars are buildFlatCar
// with the 'containers' load. It was a set of stacked boxes; AGENTS.md says not to add more of those.
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFlatCar } from './freightcars.js';

const TEAL = 0x00a8a8, ORANGE = 0xf37021, RED = 0xc8102e, GRAY = 0x9aa0a8;

export function buildHarborFreightLoco() {
  return buildRoadDiesel({ cab: 'end', length: 10.6, bogieSpacing: 6.4, color: TEAL, accent: ORANGE, roof: 0x55585e, stripe: true, number: '509' });
}

export function buildHarborContainerCar(kind = 'red') {
  return buildFlatCar({ load: 'containers', loadColor: kind === 'red' ? RED : kind === 'teal' ? TEAL : GRAY, deck: 0x6b4f2e });
}

export function buildHarborFreightConsist() {
  return [
    buildHarborFreightLoco(),
    buildHarborContainerCar('red'),
    buildHarborContainerCar('gray'),
    buildHarborContainerCar('teal'),
  ];
}
