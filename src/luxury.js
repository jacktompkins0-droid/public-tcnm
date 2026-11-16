// luxury.js — the great named expresses: four complete trains in the manner of the classic
// luxury trains of the 1920s and 30s (and one modern scenic train), built from the shared
// builders: buildSteamer / buildSteamTender (steamer.js), buildSpeedElectric (gfx/speedtrain.js)
// and buildGrandCar (gfx/grandcar.js).
//
// The types, shapes, eras and colour traditions are real; the names, crest (a lone star in a
// laurel ring) and lettering are the game's own:
//   Bosphorus Express    after the Paris to Constantinople sleeping-car expresses (the Orient Express and its kind)
//   The Channel Belle    after the British all-Pullman trains to the Channel coast (Golden Arrow, Brighton Belle)
//   Century Comet        after the streamlined American flyers of 1938 (20th Century Limited, Broadway Limited)
//   Alpenglow Panorama   after the Swiss panoramic trains over the high passes (Glacier Express, Bernina Express)
import { buildSteamer, buildSteamTender } from './steamer.js';
import { buildSpeedElectric } from './gfx/speedtrain.js';
import { buildGrandCar } from './gfx/grandcar.js';

const GOLD = '#d9b23c';
const NIGHT_BLUE = 0x16264f, CREAM = 0xefe3c2;
const UMBER = 0x4a2c1c, PULLMAN_CREAM = 0xf0e2b8;
const GUN = 0x474c54, PEWTER = 0x9097a0, SILVER = 0xd3d7dc, CRIMSON = 0x9e1f24;
const ALP_RED = 0xb8202a, PEARL = 0xf1efe8;

// ============================ Bosphorus Express ============================
// A French-style express Pacific (4-6-2) of the 1920s: tall drivers, smoke deflectors, side buffers and
// lamps on a red buffer beam, chocolate brown with gold bands.
const CHOC = 0x4a2f22;
export const buildBosphorusLoco = () => buildSteamer({
  length: 13.4, bogieSpacing: 8.4, rB: 0.95, yB: 2.62, zSmoke: 5.2, zCab: -4.3, cabLen: 1.9, cabW: 1.36, fireLen: 2.2, smokeLen: 1.6,
  drivers: { r: 0.97, zs: [-2.3, -0.2, 1.9], main: 1 },
  lead: { r: 0.42, zs: [3.55, 4.55] }, trail: { r: 0.5, zs: [-3.75] },
  stack: 'capped', stackH: 0.4, domes: [{ z: 2.2, r: 0.36, h: 0.3 }, { z: 0.4, r: 0.42, h: 0.42, brass: true }], bell: false,
  headlight: 'none', pilot: 'cast', euro: { beam: 0xa3231c, lamps: [[-0.78, 1.42], [0.78, 1.42]], deflectors: { h: 1.25, len: 1.9 } },
  colors: { boiler: CHOC, cab: CHOC, smokebox: 0x1b1c1f, roof: 0x1b1c1f, trim: 0xb9982f }, number: '231', numberColor: GOLD, frontOverhang: 0.8,
});
export const buildBosphorusTender = () => buildSteamTender({ length: 7.6, bogieSpacing: 4.6, color: CHOC, stripe: [0xb9982f, 2.1, 2.16], load: 'coal', number: '231', numberColor: GOLD, height: 3.1, buffers: true });
const WL = { lower: NIGHT_BLUE, upper: NIGHT_BLUE, letterboard: NIGHT_BLUE, roof: 0xd9d6cc, lining: GOLD, wood: 0x6a3f26, panel: '#7a4a2c', seat: 0x1f3a6e, seat2: 0x7a2630, curtain: 0x8a2a30, carpet: 0x1f2f55 };
const WL_CREAM = { ...WL, upper: CREAM, ink: GOLD };
const bos = (kind, extra) => buildGrandCar({ kind, length: 15, roof: 'elliptical', euro: true, livery: kind === 'diner' || kind === 'bar' ? WL_CREAM : WL, ...extra });
export const buildBosphorusVan = () => bos('baggage', { legend: 'BOSPHORUS EXPRESS', number: '1207' });
export const buildBosphorusSleeper = (number = '3425') => bos('sleeper', { legend: 'GRAND EUROPEAN SLEEPING CAR EXPRESS', number });
export const buildBosphorusDiner = () => bos('diner', { legend: 'VOITURE-RESTAURANT', number: '2869', doors: false });
export const buildBosphorusBar = () => bos('bar', { legend: 'VOITURE-SALON BAR', number: '4141' });

// ============================ The Channel Belle ============================
// A British express 4-6-0 in lined olive green with smoke deflectors, and parlour cars in umber and cream,
// each with its own name in gold.
const OLIVE = 0x2f4a2a;
export const buildBelleLoco = () => buildSteamer({
  length: 12.6, bogieSpacing: 8, rB: 0.88, yB: 2.56, zSmoke: 4.9, zCab: -3.9, cabLen: 1.75, cabW: 1.32, fireLen: 2.0, smokeLen: 1.45,
  drivers: { r: 1.0, zs: [-2.95, -0.85, 1.25], main: 1 },
  lead: { r: 0.46, zs: [3.05, 4.15] },
  stack: 'capped', stackH: 0.32, domes: [{ z: 0.9, r: 0.4, h: 0.36, brass: true }], bell: false,
  headlight: 'none', pilot: 'cast', euro: { beam: 0xa3231c, lamps: [[-0.45, 1.42], [0.45, 1.42]], deflectors: { h: 1.05, len: 1.5 } },
  colors: { boiler: OLIVE, cab: OLIVE, smokebox: 0x1b1c1f, roof: 0x1b1c1f, trim: 0xb9982f, band: 0xe6d9a8 }, number: '854', numberColor: '#e6d9a8', frontOverhang: 0.8,
});
export const buildBelleTender = () => buildSteamTender({ length: 6.9, bogieSpacing: 4.1, color: OLIVE, stripe: [0xe6d9a8, 2.05, 2.1], load: 'coal', number: '854', numberColor: '#e6d9a8', height: 2.95, buffers: true });
const PUL = { lower: UMBER, upper: PULLMAN_CREAM, letterboard: UMBER, roof: 0xe6e3da, lining: GOLD, boards: true, wood: 0x7a4a2c, panel: '#8a5a36', seat: 0x2f5d3a, curtain: 0x9a7b3a, carpet: 0x5a2630 };
const belle = (kind, name, extra) => buildGrandCar({ kind, length: 15, roof: 'elliptical', euro: true, livery: PUL, legend: 'CHANNEL BELLE', name, ...extra });
export const buildBelleBrake = () => belle('baggage', null, { number: 'CAR No 54' });
export const buildBelleParlour = (name = 'MAGNOLIA') => belle('parlour', name);
export const buildBelleKitchen = (name = 'BLUEBONNET') => belle('kitchen', name);

// ============================ Century Comet ============================
// A shrouded 4-6-4 of 1938 with a crest over a single headlight, disc drivers with bright tyres, and smooth
// two-tone grey cars with skirts and a round-ended observation car.
const COMET_BANDS = [[SILVER, 2.3, 2.35], [PEWTER, 2.35, 2.93], [SILVER, 2.93, 2.98], [0x1d2024, 3.5, 9]];
export const buildCometLoco = () => buildSteamer({
  length: 14, bogieSpacing: 9, rB: 1.0, yB: 2.6, zSmoke: 5.3, zCab: -4.6, cabLen: 2.1, fireLen: 2.3, smokeLen: 1.6,
  drivers: { r: 0.9, zs: [-2.2, -0.25, 1.7], main: 1, style: 'boxpok' },
  lead: { r: 0.4, zs: [3.5, 4.5] }, trail: { r: 0.46, zs: [-3.45, -4.45] }, tyres: true,
  stack: 'straight', stackH: 0.34, domes: [], casing: { w: 0.6, h: 0.26 },
  pilot: 'apron', pilotPaint: { face: GUN, deck: 0x1d2024, bands: [[0x1d2024, 0.3, 0.42], [SILVER, 0.76, 0.81]] },
  colors: { boiler: GUN, cab: GUN, smokebox: GUN, roof: 0x1d2024, trim: 0xb9bec5, band: 0x1f2226 },
  shroud: { color: GUN, bands: COMET_BANDS, noseLen: 1.15, fin: { h: 0.34, len: 3.2, color: SILVER }, ring: SILVER },
  skirt: { top: 0x1d2024, bands: [[GUN, 1.86, 2.3], [SILVER, 2.3, 2.35]] },
  number: '5450', numberColor: '#e8eaee', numberY: 2.62, frontOverhang: 1.3,
});
export const buildCometTender = () => buildSteamTender({ length: 8.8, bogieSpacing: 5.4, color: GUN, top: 0x1d2024, bands: [[GUN, 1.17, 2.3], [SILVER, 2.3, 2.35], [PEWTER, 2.35, 2.93], [SILVER, 2.93, 2.98], [GUN, 2.98, 3.5]], load: 'coal', number: '5450', numberColor: '#e8eaee', height: 3.5, axles: 3 });
const COMET = { lower: GUN, upper: PEWTER, letterboard: GUN, roof: 0x2a2d32, lining: '#d3d7dc', ink: '#e8eaee', plain: true, flutes: true, skirt: GUN, stripe: [[SILVER, 1.955, 2.0], [SILVER, 2.96, 3.0], [CRIMSON, 1.93, 1.955]], wood: 0x5a4a3c, panel: '#cfc6b4', seat: 0x2f4f6a, seat2: 0x8a3a2a, curtain: 0x6a7480, carpet: 0x3a4250, sign: CRIMSON };
const comet = (kind, extra) => buildGrandCar({ kind, length: 15, roof: 'arc', livery: COMET, legend: 'CENTURY COMET', crest: false, ...extra });
export const buildCometBaggage = () => comet('baggage', { number: '5017' });
export const buildCometSleeper = () => comet('sleeper', { number: 'IMPERIAL PLAINS' });
export const buildCometDiner = () => comet('diner', { number: '680', doors: false });
export const buildCometLounge = () => comet('bar', { number: 'CENTURY CLUB' });
export const buildCometObservation = () => comet('observation', { number: 'COMET CREEK', tail: 'round' });

// ============================ Alpenglow Panorama ============================
// A modern electric engine under the wire and panorama cars with glass running up into the roof, in red and pearl.
export const buildAlpenglowLoco = () => buildSpeedElectric({ body: ALP_RED, stripe: 0xf1efe8, skirt: 0x23262b, roof: 0x8d9299 });
const ALP = { lower: ALP_RED, upper: PEARL, letterboard: PEARL, roof: 0xe4e6e8, lining: '#f1efe8', ink: '#f1efe8', plain: true, stripe: [[0xd9b23c, 1.96, 1.985]], under: 0x23262b, wood: 0xb08a5a, panel: '#e6e2d8', seat: 0x2b4a7a, curtain: 0xb8202a, carpet: 0x3a4250 };
const alp = (kind, number) => buildGrandCar({ kind, length: 15, roof: 'glass', livery: ALP, name: 'ALPENGLOW PANORAMA', number, doors: [1] });
export const buildAlpenglowCar = (number = '11') => alp('panorama', number);
export const buildAlpenglowBar = () => alp('bar', '14');

// ============================ the roster ============================
export const LUXURY_ROSTER = [
  {
    id: 'bosphorus', name: 'Bosphorus Express', color: '#16264f',
    desc: '1920s European sleeping-car express: Pacific, blue and gold sleepers, diner, bar (after the Orient Express)',
    make: () => [buildBosphorusLoco(), buildBosphorusTender(), buildBosphorusVan(), buildBosphorusSleeper('3425'), buildBosphorusDiner(), buildBosphorusBar(), buildBosphorusSleeper('3544')],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 24 }, cruise: 19,
  },
  {
    id: 'channelbelle', name: 'The Channel Belle', color: '#4a2c1c',
    desc: 'British all-parlour-car train in umber and cream, every car named (after the Golden Arrow and Brighton Belle)',
    make: () => [buildBelleLoco(), buildBelleTender(), buildBelleBrake(), buildBelleParlour('MAGNOLIA'), buildBelleKitchen('BLUEBONNET'), buildBelleParlour('MARIPOSA'), buildBelleParlour('PALOMA')],
    opts: { maxAccel: 0.5, maxBrake: 1.5, maxSpeed: 23 }, cruise: 18,
  },
  {
    id: 'centurycomet', name: 'Century Comet', color: '#9097a0',
    desc: '1938 art-deco flyer: shrouded 4-6-4, two-tone grey cars, round-end observation (after the 20th Century Limited)',
    make: () => [buildCometLoco(), buildCometTender(), buildCometBaggage(), buildCometSleeper(), buildCometDiner(), buildCometLounge(), buildCometObservation()],
    opts: { maxAccel: 0.6, maxBrake: 1.6, maxSpeed: 28 }, cruise: 23,
  },
  {
    id: 'alpenglow', name: 'Alpenglow Panorama', color: '#b8202a',
    desc: 'Alpine panoramic train: electric engine, glass-roofed cars, a slow scenic ride (after the Glacier Express)',
    make: () => [buildAlpenglowLoco(), buildAlpenglowCar('11'), buildAlpenglowCar('12'), buildAlpenglowBar(), buildAlpenglowCar('15')],
    opts: { maxAccel: 0.6, maxBrake: 1.7, maxSpeed: 18 }, cruise: 14,
  },
];
