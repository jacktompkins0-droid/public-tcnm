// lemansstores.js — LE MANS 24 · CAR STORE, a store of Le Mans 24 Hours race car models at all five big airports.
//
// Where: in the landside hall of every big terminal (terminal.js o.landStores), against the glass front between the
// two south entrances (doors at z -150 and -96) and between the roof's tree columns at z -146 and -110, so everyone
// who comes in by those doors or walks to the Lower Level stairs passes it. The airside store wall is full (stores to
// z 161, then the RC track, the Sky Playground and the Hangar Below lift), so the store went landside instead.
//   bay: terminal frame x BX-5.7 .. BX-0.15, z -140 .. -116 (24 m), open toward the hall (-x)
//   in front of it: a full-size Rosso Racing 499P on a plinth (x BX-10.6 .. BX-7.4, z -131.2 .. -124.8), press E for facts
//
// What it sells: every 1:18 car of the Shop Street's LE MANS DIECAST (the same things, so one bought here is the same
// one as there), more winners and hypercars at 1:18, little 1:43 cars for pocket money and a big 1:8 499P. Each is its
// own model on the shelf, picked up, put in the cart and paid at the till (coins, Phone Pay, cards) like every other
// store (shop.js).
import * as THREE from 'three';
import { extendShop } from './shop.js';
import { SHOP_STREET } from './shopmore.js';
import { sign } from './terminal.js';
import { buildRoadCar } from './gfx/roadcar.js';

const BLK = 0x17181b, WHT = 0xf4f4f4, RED = 0xd40000;
// a die-cast car (shopmore.js's 'roadmodel' look: the game's road car at scale k on a black base)
const model = (name, price, type, c, stripe, a, k, sub, number) => ({ name, emoji: '🏎️', price, look: 'roadmodel', c, a: a ?? null, o: { type, k, stripe, number }, sub, stockLook: 'box' });
const lm18 = (car, num, sub, c, stripe, a, type = 'hypercar') => model(`${car} #${num} 1:18`, 45, type, c, stripe, a, 1 / 18, `Le Mans 24 Hours · ${sub}`, type === 'hypercar' ? num : undefined);
const lm43 = (car, num, c, stripe, a) => model(`${car} #${num} 1:43`, 15, 'hypercar', c, stripe, a, 1 / 43, 'Le Mans 24 Hours · pocket size 1:43', num);

export const LEMANS_STORE = {
  id: 'lemans24', name: 'LE MANS 24 · CAR STORE', col: 0x1c3d82, fg: '#ffffff', clerk: 0x1c3d82,
  blurb: 'Models of the cars that won and raced the Le Mans 24 Hours: 1:43, 1:18 and a big 1:8.',
  items: [
    model('Rosso Racing 499P #50 1:8 Big Model', 250, 'hypercar', RED, WHT, null, 1 / 8, 'Le Mans 24 Hours · 2024 winner · 63 cm long', 50),
    ...SHOP_STREET.lemans.items,
    lm18('Toyota TS050 Hybrid', 8, '2018 winner', WHT, RED, BLK),
    lm18('German Luxury R18 e-tron quattro', 2, '2014 winner', 0xc8ccd0, RED, BLK),
    lm18('Bentley Speed 8', 7, '2003 winner', 0x0f4d32, WHT, null, 'super'),
    lm18('Papaya Racing F1 GTR', 59, '1995 winner', 0x3a3d42, BLK, null, 'super'),
    lm18('Porsche 956', 1, '1982 winner', WHT, 0x1c3d82, 0xc9a43a, 'super'),
    lm18('Blue Pink Racing A424', 36, 'Hypercar', 0x1e5fd8, WHT, BLK),
    lm18('British Green Valkyrie', 7, 'Hypercar', 0x00594f, 0xcfe600),
    lm43('Rosso Racing 499P', 51, RED, 0xf2d000), lm43('Toyota GR010 Hybrid', 8, WHT, RED, BLK),
    lm43('Porsche 963', 6, WHT, BLK, RED), lm43('Luxury American V-Series.R', 2, BLK, 0xf2c12e),
  ],
};

// the store's place in the landside hall (terminal frame), and the show car's
export const LEMANS_BAY = (BX) => ({ x0: BX - 5.7, x1: BX - 0.15, z0: -140, z1: -116 });
const CAR = (BX) => ({ x: BX - 9, z: -128 });

// the full-size Rosso Racing 499P in front of the store: a black plinth, the car (a 499P is 5.0 m long and 2.0 m wide),
// a lit card beside it. h = { detail, box, block, avoid, spots, FLOOR }
export function lemansFront(def, bay, h, BX) {
  const { detail, box, block, avoid, spots, FLOOR } = h, c = CAR(BX);
  box(3.2, 0.2, 6.4, 0x1d1f24, c.x, FLOOR + 0.1, c.z);                                  // plinth
  box(3.24, 0.03, 6.44, 0xc8102e, c.x, FLOOR + 0.215, c.z);                              // its red top edge
  for (let k = 0; k < 16; k++) box(0.3, 0.006, 0.3, (k + (k >> 3)) % 2 ? WHT : BLK, c.x - 1.05 + 0.3 * (k % 8), FLOOR + 0.233, c.z + 2.65 + 0.3 * (k >> 3));   // a chequered strip at the tail end
  block(c.x, c.z, 1.6, 3.2, FLOOR + 1.4);
  avoid.push([c.x - 2.2, c.x + 2.2, c.z - 3.8, c.z + 3.8]);
  const car = buildRoadCar({ type: 'hypercar', color: 0xd40000, accent: null, static: true, stripe: 0xf2d000, cabin: false, number: 51 });
  car.position.set(c.x, FLOOR + 0.23, c.z); car.rotation.y = Math.PI;                    // nose toward the doors at z -150
  detail.add(car);
  sign(detail, 'FERRARI 499P  #51', '#d40000', '#ffffff', 2.6, 0.62, c.x - 1.62, FLOOR + 0.62, c.z + 1.4, -Math.PI / 2, { lit: true, px: 1024, sub: 'Le Mans winner 2023 · 2024 · 2025' });
  spots.amenities.push({ x: c.x - 2.2, z: c.z, r: 2.6, kind: 'display', label: '🏁 Press E — the Rosso Racing 499P',
    use: (ctx) => ctx.toast('🏁 The Rosso Racing 499P won the Le Mans 24 Hours three years running: 2023, 2024 and 2025. It is a hybrid: a V6 petrol engine drives the back wheels and an electric motor the front ones. It is about 5 m long, 2 m wide and weighs about 1,030 kg. The race lasts a whole day and night, and three drivers share each car!', 9000) });
}

extendShop({ stores: [LEMANS_STORE] });
