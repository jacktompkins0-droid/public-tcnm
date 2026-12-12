// acela.js — the NextGen Acela (Alstom Avelia Liberty) for the 🚆 Train Store and the Acela Display Hall (acelahall.js).
//
// The real set (National Passenger, 2025): a power car at each end and nine passenger cars between, 212.8 m long, 386 seats.
// Here: two 20.6 m power cars and nine 19.0 m cars = 212.2 m. Built with the shared high-speed builders
// (gfx/speedtrain.js), so it is the same smooth swept body as the other fast trains, in the Acela's own paint:
// light silver body, National Passenger blue band under the windows, navy skirt, grey roof. The game's own colours, no lettering.
import { buildSpeedLead, buildSpeedCar, buildSpeedTail } from './gfx/speedtrain.js';

export const ACELA_PAINT = { body: 0xe4e7eb, stripe: 0x1f4f93, skirt: 0x1a2740, roof: 0xb4bac2, doorLine: 0x9ea5ad };
export const ACELA_POWER_LEN = 20.6, ACELA_CAR_LEN = 19.0, ACELA_CARS = 9;
const NOSE = { len: 8.2, drop: 0.95, pw: 1.6, minW: 0.1, glass: [0.16, 0.42], lamp: 0.66 };

/** the leading power car: long drooping nose, no side windows, pantograph on the roof behind the cab */
export function buildAcelaPower(o = {}) {
  const car = buildSpeedLead({ ...ACELA_PAINT, ...o, length: ACELA_POWER_LEN, bogieSpacing: 13.4, windows: false, doors: [], pantograph: -5.2, nose: NOSE });
  car.kind = 'loco';
  return car;
}
/** the power car at the other end, its nose facing back (red tail lamps) */
export function buildAcelaTail(o = {}) {
  const car = buildSpeedTail({ ...ACELA_PAINT, ...o, length: ACELA_POWER_LEN, bogieSpacing: 13.4, windows: false, doors: [], pantograph: -5.2, nose: NOSE });
  car.kind = 'loco';
  return car;
}
/** a passenger car: a window band the length of the car, a door at each end */
export function buildAcelaCoach(o = {}) {
  const car = buildSpeedCar({ ...ACELA_PAINT, ...o, length: ACELA_CAR_LEN, bogieSpacing: 14.2, doors: [-7.9, 7.9] });
  car.seat = { x: 0.9, y: 1.5, z: 0 };
  car.kind = 'passenger';
  return car;
}
/** the whole set, front first: power car, nine cars, power car */
export function buildAcelaSet() {
  const cars = [buildAcelaPower()];
  for (let i = 0; i < ACELA_CARS; i++) cars.push(buildAcelaCoach());
  cars.push(buildAcelaTail());
  return cars;
}
export const ACELA_LENGTH = ACELA_POWER_LEN * 2 + ACELA_CAR_LEN * ACELA_CARS;
