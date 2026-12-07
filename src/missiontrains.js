// missiontrains.js — the special trains the mission board's goals give (missions.js GOALS, MISSION_TRAINS). Each is
// locked until its goal tier is reached; then it is in the train menu like any other. All are the shared builders
// with their own paint (AGENTS.md: no new box models).
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFUnitIn, buildCoachIn } from './superchief.js';
import { buildSteamIn, buildTenderIn } from './steamer.js';
import { buildBoxcar, buildCoveredHopper, buildTankCar, buildCaboose } from './freightcars.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail } from './gfx/speedtrain.js';

const NAVY = 0x14244a, GOLD = 0xe9b91c, CAB_YELLOW = 0xf5c400, INK = 0x17181b;

export const MISSION_ROSTER = [
  {
    id: 'mb_ontime', name: 'On-Time Limited', desc: '🎯 Mission train: navy and gold streamliner for 5 on-time timetable runs', color: '#14244a', locked: true, mission: true,
    make: () => [buildFUnitIn({ body: NAVY, accent: GOLD, number: '500' }),
      buildCoachIn({ body: NAVY, stripe: GOLD, roof: 0x22262e }), buildCoachIn({ body: NAVY, stripe: GOLD, roof: 0x22262e, dome: true }), buildCoachIn({ body: NAVY, stripe: GOLD, roof: 0x22262e })],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'mb_courier', name: 'Courier Freight', desc: '🎯 Mission train: orange and white parcel freight for 10 deliveries', color: '#ff7a00', locked: true, mission: true,
    make: () => [buildRoadDiesel({ length: 13, bogieSpacing: 8.8, axles: 6, color: 0xff7a00, accent: 0xf4f6f8, number: '1010' }),
      buildBoxcar(0xff7a00), buildBoxcar(0xf4f6f8), buildCoveredHopper(0xff7a00), buildTankCar(0x2a2d33), buildBoxcar(0xff7a00), buildCaboose(0xff7a00)],
    opts: { maxAccel: 0.55, maxBrake: 1.5, maxSpeed: 20 }, cruise: 16,
  },
  {
    id: 'mb_checkered', name: 'Checkered Flag Special', desc: '🎯 Mission train: white and black racing express for 3 kart race wins', color: '#f4f4f4', locked: true, mission: true,
    make: () => { const p = { body: 0xf4f4f4, stripe: 0x17181b, skirt: 0xd11f1f, roof: 0x2a2d33 }; return [buildSpeedLead(p), buildSpeedCar(p), buildSpeedCar(p), buildSpeedTail(p)]; },
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 38 }, cruise: 32,
  },
  {
    id: 'mb_cabbie', name: 'Yellow Cab Flyer', desc: '🎯 Mission train: taxi-yellow streamliner for 10 taxi fares', color: '#f5c400', locked: true, mission: true,
    make: () => [buildFUnitIn({ body: CAB_YELLOW, accent: INK, number: '10' }),
      buildCoachIn({ body: CAB_YELLOW, stripe: INK, roof: 0x26282c }), buildCoachIn({ body: CAB_YELLOW, stripe: INK, roof: 0x26282c })],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'mb_shutter', name: 'Shutterbug Steamer', desc: '🎯 Mission train: teal steam engine and dome cars for 3 photo hunts', color: '#138a8a', locked: true, mission: true,
    make: () => [buildSteamIn({ boiler: 0x1b1c1f, cab: 0x138a8a, number: '35' }), buildTenderIn({ body: 0x138a8a, accent: 0xf2e6c8, number: '35' }),
      buildCoachIn({ body: 0x138a8a, stripe: 0xf2e6c8, roof: 0x26282c, dome: true }), buildCoachIn({ body: 0x138a8a, stripe: 0xf2e6c8, roof: 0x26282c, dome: true })],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 24 }, cruise: 20,
  },
  {
    id: 'mb_daily', name: 'Daily Star', desc: '🎯 Mission train: purple and silver express for 5 days of all three daily challenges', color: '#6a2c91', locked: true, mission: true,
    make: () => [buildFUnitIn({ body: 0x6a2c91, accent: 0xc9ced6, number: '7' }),
      buildCoachIn({ body: 0xc9ced6, stripe: 0x6a2c91, roof: 0x55555c }), buildCoachIn({ body: 0xc9ced6, stripe: 0x6a2c91, roof: 0x55555c, dome: true }), buildCoachIn({ body: 0xc9ced6, stripe: 0x6a2c91, roof: 0x55555c })],
    opts: { maxAccel: 0.75, maxBrake: 1.8, maxSpeed: 26 }, cruise: 22,
  },
  {
    id: 'mb_master', name: 'Mission Master', desc: '🎯 Mission train: the gold high-speed train for 50 finished missions', color: '#d4a017', locked: true, mission: true,
    make: () => { const p = { body: 0xd4a017, stripe: 0x17181b, skirt: 0x2a2d33, roof: 0xb8890f }; return [buildSpeedLead(p), buildSpeedCar(p), buildSpeedCar(p), buildSpeedCar(p), buildSpeedTail(p)]; },
    opts: { maxAccel: 1.1, maxBrake: 2.2, maxSpeed: 38 }, cruise: 32,
  },
];
