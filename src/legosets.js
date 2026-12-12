// legosets.js — the sets you can build at the tables in LEGOLAND Houston's Build & Play hall (legoland.js).
//
// Each set is a list of instruction steps, the way a real booklet is: a step says what to do and adds a few bricks.
// Every step is a function that puts its bricks into a brick kit (gfx/brick.js: x, z, w, d in studs, y, h in plates;
// a brick is 3 plates). Models are at real brick size (unit 0.008: one stud is 8 mm), so a car is about 13 cm long
// and the big sets are 30 to 45 cm. Most sets have 5 to 10 steps; the big Icons and Technic sets have 15 to 20.
//
// The set numbers are the park's own (LEGOLAND Houston exclusives): none of these is a real Brick Blocks catalogue set.
import { BRICK as C } from './gfx/brick.js';

const S = (say, put) => ({ say, put });
const walls = (K, x0, z0, x1, z1, y, h, col, gaps = []) => {           // a ring of walls one stud thick, with gaps [axis, from, to]
  const gap = (ax, a, b) => gaps.some(([g, f, t]) => g === ax && a < t && b > f);
  for (let x = x0; x < x1; x += 2) for (const z of [z0, z1 - 1]) if (!gap(z === z0 ? 'n' : 's', x, x + 2)) K.brick(x, z, y, Math.min(2, x1 - x), 1, h, col);
  for (let z = z0 + 1; z < z1 - 1; z += 2) for (const x of [x0, x1 - 1]) if (!gap(x === x0 ? 'w' : 'e', z, z + 2)) K.brick(x, z, y, 1, Math.min(2, z1 - 1 - z), h, col);
};

export const LEGO_BUILD_SETS = [
  // ------------------------------------------------------------------------------------------------ City
  { id: 'fire', num: 77101, line: 'City', name: 'Houston Fire Engine', age: '5+', unit: 0.008, colors: [C.red, C.white], steps: [
    S('Lay the dark grey chassis plate.', (K) => { K.brick(-3, -8, 3, 6, 16, 1, C.dgray); K.brick(-2, -6, 2, 4, 2, 1, C.black); K.brick(-2, 4, 2, 4, 2, 1, C.black); }),
    S('Push the four wheels onto the axles.', (K) => { for (const z of [-5, 5]) for (const x of [-3.5, 3.5]) K.wheel(x, z, 4, 1.6, 1.0); }),
    S('Build the red cab and its windscreen.', (K) => { K.brick(-3, 4, 4, 6, 4, 3, C.red); K.brick(-3, 4, 7, 1, 3, 3, C.red); K.brick(2, 4, 7, 1, 3, 3, C.red); K.tile(-3, 7, 7, 6, 1, 3, C.trans); K.tile(-2, 8, 4, 4, 0.4, 1, C.lgray); }),
    S('Put on the cab roof and the light bar.', (K) => { K.brick(-3, 4, 10, 6, 4, 1, C.red); K.tile(-2, 5, 11, 4, 1, 1, C.blue); K.round(-1.5, 6.5, 11, 0.5, 1, C.trans); K.round(1.5, 6.5, 11, 0.5, 1, C.trans); }),
    S('Stack the pump body behind the cab.', (K) => { K.brick(-3, -8, 4, 6, 11, 3, C.red); K.brick(-3, -8, 7, 6, 11, 1, C.white); K.brick(-3, -8, 8, 6, 11, 2, C.red); }),
    S('Fit the long silver ladder on top.', (K) => { K.tile(-2, -9, 10, 1, 13, 1, C.lgray); K.tile(1, -9, 10, 1, 13, 1, C.lgray); for (let z = -8; z < 4; z += 2) K.tile(-1, z, 10, 2, 0.5, 1, C.lgray); }),
    S('Add the hose reel and the firefighter. Done!', (K) => { K.round(0, -6.5, 11, 1.2, 2, C.yellow); K.figure(5, 1, 0, { torso: C.black, legs: C.black, hat: C.white }, 0.4); }),
  ] },
  { id: 'police', num: 77102, line: 'City', name: 'Police Car and Officer', age: '5+', unit: 0.008, colors: [C.white, C.blue], steps: [
    S('Start with the black base plate.', (K) => { K.brick(-2.5, -6, 3, 5, 12, 1, C.black); }),
    S('Add the four wheels.', (K) => { for (const z of [-4, 4]) for (const x of [-3, 3]) K.wheel(x, z, 3.5, 1.4, 1.0); }),
    S('Build the white body with a blue stripe.', (K) => { K.brick(-2.5, -6, 4, 5, 12, 2, C.white); K.tile(-2.5, -6, 6, 5, 12, 1, C.blue, { studs: false }); }),
    S('Windscreen and seats.', (K) => { K.tile(-2.5, 1, 7, 5, 1, 3, C.trans); K.brick(-2, -2, 7, 4, 2, 2, C.black); }),
    S('Roof, light bar and the officer. Done!', (K) => { K.brick(-2.5, -3, 10, 5, 4, 1, C.white); K.tile(-2, -2, 11, 1.5, 1, 1, C.red); K.tile(0.5, -2, 11, 1.5, 1, 1, C.blue); K.figure(5, 0, 0, { torso: C.dblue, legs: C.black, hat: C.black }, 0.3); }),
  ] },
  // ------------------------------------------------------------------------------------------------ Creator
  { id: 'rocket', num: 77201, line: 'Creator', name: 'Space Center Houston Rocket', age: '8+', unit: 0.008, colors: [C.white, C.black], steps: [
    S('Lay the big grey launch base.', (K) => { K.brick(-8, -8, 0, 16, 16, 1, C.dgray, { studs: false }); K.tile(-8, -8, 1, 16, 1, 1, C.yellow); K.tile(-8, 7, 1, 16, 1, 1, C.yellow); }),
    S('Build the launch pad over the flame trench.', (K) => { K.brick(-3, -3, 1, 6, 6, 3, C.lgray); K.tile(-1, -4, 1, 2, 1, 3, C.black); }),
    S('First stage: the tall white tube with four black fins.', (K) => { K.round(0, 0, 4, 2.0, 12, C.white); for (const [x, z] of [[-3, -0.5], [2, -0.5], [-0.5, -3], [-0.5, 2]]) K.tile(x, z, 4, 1, 1, 5, C.black); }),
    S('A black band, then the second stage.', (K) => { K.round(0, 0, 16, 2.0, 1, C.black); K.round(0, 0, 17, 1.7, 9, C.white); }),
    S('Third stage and its band.', (K) => { K.round(0, 0, 26, 1.4, 6, C.white); K.round(0, 0, 32, 1.4, 1, C.black); }),
    S('The capsule and the red escape tower.', (K) => { K.round(0, 0, 33, 1.4, 3, C.lgray, { top: 0.6, studs: false }); K.round(0, 0, 36, 0.25, 5, C.red, { studs: false }); }),
    S('Raise the red launch tower and its swing arms.', (K) => { K.brick(4, -1, 1, 2, 2, 33, C.red); for (const y of [12, 22, 30]) K.tile(2.2, -0.5, y, 2, 1, 1, C.lgray); }),
    S('Two astronauts ready to go. Done!', (K) => { K.figure(-5.5, 5, 1, { torso: C.white, legs: C.white, helmet: C.white }, 0.5); K.figure(-3, 5.5, 1, { torso: C.white, legs: C.white, helmet: C.white }, 0.2); }),
  ] },
  { id: 'longhorn', num: 77202, line: 'Creator', name: 'Texas Longhorn', age: '7+', unit: 0.008, colors: [C.rbrown, C.white], steps: [
    S('A green grass base plate.', (K) => { K.brick(-6, -9, 0, 12, 18, 1, C.green); }),
    S('Four strong legs with dark hooves.', (K) => { for (const x of [-3, 1]) for (const z of [-5, 3]) { K.brick(x, z, 1, 2, 2, 1, C.black); K.brick(x, z, 2, 2, 2, 9, C.rbrown); } }),
    S('The body: brown with white patches.', (K) => { K.brick(-3, -6, 11, 6, 12, 3, C.rbrown); K.brick(-3, -6, 14, 6, 12, 3, C.rbrown); K.tile(-3.05, -2, 12, 0.2, 3, 4, C.white); K.tile(2.85, 1, 12, 0.2, 3, 4, C.white); }),
    S('Neck and head.', (K) => { K.brick(-2, 6, 13, 4, 2, 4, C.rbrown); K.brick(-1.5, 8, 11, 3, 3, 5, C.rbrown); K.tile(-1, 11, 11, 2, 0.4, 2, C.tan); }),
    S('Eyes and ears.', (K) => { K.round(-1.5, 9.5, 14, 0.3, 1, C.black, { studs: false }); K.round(1.5, 9.5, 14, 0.3, 1, C.black, { studs: false }); K.tile(-2.5, 8.5, 15, 1, 1, 1, C.rbrown); K.tile(1.5, 8.5, 15, 1, 1, 1, C.rbrown); }),
    S('The famous long white horns!', (K) => { K.tile(-7.5, 8.6, 16, 6, 0.8, 1, C.white); K.tile(1.5, 8.6, 16, 6, 0.8, 1, C.white); K.tile(-8.5, 8.6, 17, 1, 0.8, 2, C.white); K.tile(7.5, 8.6, 17, 1, 0.8, 2, C.white); }),
    S('A swishing tail. Done!', (K) => { K.tile(-0.5, -7, 12, 1, 1, 5, C.rbrown); K.round(0, -7.5, 10, 0.5, 2, C.black, { studs: false }); }),
  ] },
  // ------------------------------------------------------------------------------------------------ Speed Champions
  { id: 'f1', num: 77301, line: 'Speed Champions', name: 'T Racing Houston F1 Car', age: '9+', unit: 0.008, colors: [C.silver, C.red], steps: [
    S('The long black floor.', (K) => { K.brick(-2, -9, 2, 4, 18, 1, C.black); }),
    S('Four racing tyres: bigger at the back.', (K) => { K.wheel(-3.4, 6, 3.4, 1.4, 1.4); K.wheel(3.4, 6, 3.4, 1.4, 1.4); K.wheel(-3.5, -6, 3.8, 1.6, 1.8); K.wheel(3.5, -6, 3.8, 1.6, 1.8); }),
    S('The silver tub and the red sidepods.', (K) => { K.brick(-1, -8, 3, 2, 14, 3, C.silver); K.brick(-2.5, -5, 3, 1.5, 6, 2, C.red); K.brick(1, -5, 3, 1.5, 6, 2, C.red); }),
    S('Nose and front wing.', (K) => { K.tile(-1, 6, 3, 2, 4, 2, C.silver); K.tile(-4, 9, 2, 8, 1.4, 1, C.red); }),
    S('The engine cover and air box.', (K) => { K.slope(-1, -8, 6, 2, 5, 3, C.silver, '+z'); K.round(0, -2.5, 6, 0.8, 2, C.black, { studs: false }); }),
    S('Rear wing and the driver\'s helmet. Done!', (K) => { K.tile(-0.5, -9, 6, 1, 1, 3, C.black); K.tile(-3.5, -10, 9, 7, 1.6, 1, C.red); K.tile(-3.6, -10, 6, 0.3, 1.6, 4, C.silver); K.tile(3.3, -10, 6, 0.3, 1.6, 4, C.silver); K.round(0, 0.5, 6, 0.7, 2, C.red, { studs: false }); }),
  ] },
  // ------------------------------------------------------------------------------------------------ Friends
  { id: 'icecream', num: 77401, line: 'Friends', name: 'Galveston Beach Ice Cream Cart', age: '6+', unit: 0.008, colors: [C.pink, C.azure], steps: [
    S('A sandy beach plate.', (K) => { K.brick(-6, -6, 0, 12, 12, 1, C.tan); }),
    S('The cart: two wheels and a pink box.', (K) => { K.wheel(-3.2, -1, 2.6, 1.0, 0.8, C.white, C.pink); K.wheel(3.2, -1, 2.6, 1.0, 0.8, C.white, C.pink); K.brick(-3, -3, 2, 6, 4, 6, C.pink); K.tile(-3, -3, 8, 6, 4, 1, C.white); }),
    S('Ice cream tubs in the top.', (K) => { for (const [x, c] of [[-2, C.white], [0, C.pink], [2, C.rbrown]]) K.round(x, -1, 9, 0.6, 1, c); }),
    S('The striped umbrella.', (K) => { K.round(0, 1.5, 9, 0.2, 12, C.white, { studs: false }); K.round(0, 1.5, 21, 4.5, 3, C.azure, { top: 0.4, studs: false }); }),
    S('Your friend with an ice cream cone. Done!', (K) => { K.figure(0, 4, 1, { torso: C.azure, legs: C.white, hair: C.rbrown }, 0); K.round(-1.4, 5, 7, 0.3, 2, C.tan, { top: 0.1, studs: false }); K.round(-1.4, 5, 9, 0.35, 1, C.pink, { studs: false }); }),
  ] },
  // ------------------------------------------------------------------------------------------------ DUPLO (double-size bricks)
  { id: 'duplo', num: 77501, line: 'DUPLO', name: 'My First Brick Train', age: '2+', unit: 0.016, colors: [C.red, C.yellow], steps: [
    S('The engine\'s base and its wheels.', (K) => { K.brick(-1, -2, 1, 2, 4, 1.5, C.blue); for (const z of [-1.2, 1.2]) for (const x of [-1.2, 1.2]) K.wheel(x, z, 1.2, 0.55, 0.3, C.black, C.yellow); }),
    S('A red cab with a window.', (K) => { K.brick(-1, -2, 2.5, 2, 2, 3, C.red); K.tile(-0.6, -2.05, 3.3, 1.2, 0.1, 1.4, C.trans); }),
    S('The yellow front and the chimney.', (K) => { K.brick(-1, 0, 2.5, 2, 2, 3, C.yellow); K.round(0, 1, 5.5, 0.45, 2, C.red); }),
    S('A wagon behind the engine.', (K) => { K.brick(-1, -5, 1, 2, 2.6, 1.5, C.green); for (const x of [-1.2, 1.2]) K.wheel(x, -3.7, 1.2, 0.55, 0.3, C.black, C.red); K.brick(-1, -5, 2.5, 2, 2, 3, C.lime); }),
    S('The roof and the driver. Done!', (K) => { K.brick(-1, -2, 5.5, 2, 2, 1, C.blue); K.figure(0, -4, 5.5, { torso: C.orange, legs: C.blue, hat: C.blue }, 0); }),
  ] },
  // ------------------------------------------------------------------------------------------------ Technic (big)
  { id: 'monster', num: 77601, line: 'Technic', name: 'Monster Truck', age: '10+', unit: 0.008, big: true, colors: [C.lime, C.black], steps: [
    S('Lay two long frame beams.', (K) => { K.tile(-5, -13, 8, 2, 26, 3, C.black); K.tile(3, -13, 8, 2, 26, 3, C.black); }),
    S('Join them with three cross beams.', (K) => { for (const z of [-11, -1, 9]) K.tile(-3, z, 8, 6, 2, 3, C.dgray); }),
    S('The front axle and its differential.', (K) => { K.tile(-8, 8, 6, 16, 2, 2, C.dgray); K.round(0, 9, 6, 1.2, 2, C.lgray, { studs: false }); }),
    S('The rear axle and its differential.', (K) => { K.tile(-8, -10, 6, 16, 2, 2, C.dgray); K.round(0, -9, 6, 1.2, 2, C.lgray, { studs: false }); }),
    S('Yellow suspension springs at each corner.', (K) => { for (const x of [-5, 5]) for (const z of [-9, 9]) K.round(x, z, 8, 0.7, 6, C.yellow, { studs: false }); }),
    S('The two front wheels: huge tyres!', (K) => { K.wheel(-10, 9, 7, 4.6, 3.2, C.black, C.lime); K.wheel(10, 9, 7, 4.6, 3.2, C.black, C.lime); }),
    S('The two rear wheels.', (K) => { K.wheel(-10, -9, 7, 4.6, 3.2, C.black, C.lime); K.wheel(10, -9, 7, 4.6, 3.2, C.black, C.lime); }),
    S('The V8 engine block in the middle.', (K) => { K.brick(-2, 1, 11, 4, 6, 4, C.lgray); for (let z = 1.5; z < 7; z += 1.5) { K.round(-2.6, z, 12, 0.5, 2, C.dgray, { studs: false }); K.round(2.6, z, 12, 0.5, 2, C.dgray, { studs: false }); } }),
    S('Two chrome exhaust stacks.', (K) => { K.round(-3, -1, 11, 0.45, 15, C.silver, { studs: false }); K.round(3, -1, 11, 0.45, 15, C.silver, { studs: false }); }),
    S('The cab floor.', (K) => { K.brick(-6, -6, 11, 12, 6, 1, C.black); }),
    S('Cab walls.', (K) => { K.brick(-6, -6, 12, 1, 6, 6, C.lime); K.brick(5, -6, 12, 1, 6, 6, C.lime); K.brick(-5, -6, 12, 10, 1, 6, C.lime); }),
    S('Windows all round.', (K) => { K.tile(-6, -6, 18, 1, 6, 4, C.trans); K.tile(5, -6, 18, 1, 6, 4, C.trans); K.tile(-5, -1, 18, 10, 1, 4, C.trans); }),
    S('The roof.', (K) => { K.brick(-6, -6, 22, 12, 6, 1, C.lime); }),
    S('Roll bar and roof lights.', (K) => { K.tile(-6, -7, 23, 12, 1, 3, C.black); for (const x of [-4, -1.5, 1.5, 4]) K.round(x, -6.5, 26, 0.5, 1, C.yellow, { studs: false }); }),
    S('Green body panels front and back.', (K) => { K.brick(-7, 7, 11, 14, 6, 3, C.lime); K.brick(-7, -13, 11, 14, 7, 3, C.lime); K.tile(-7, 12.5, 11, 14, 0.5, 3, C.black); }),
    S('Flame stripes and the driver. Done!', (K) => { K.tile(-7.1, 7, 12, 0.2, 6, 1, C.orange); K.tile(6.9, 7, 12, 0.2, 6, 1, C.orange); K.figure(0, -4, 12, { torso: C.black, legs: C.black, helmet: C.lime }, Math.PI); }),
  ] },
  // ------------------------------------------------------------------------------------------------ Icons (big)
  { id: 'station', num: 77701, line: 'Icons', name: 'Houston Union Station', age: '18+', unit: 0.008, big: true, colors: [C.tan, C.red], steps: [
    S('Lay the green base plates.', (K) => { K.brick(-24, -12, 0, 48, 24, 1, C.green, { studs: false }); }),
    S('Pave the sidewalk and the platform.', (K) => { K.tile(-22, 2, 1, 44, 8, 1, C.lgray); K.tile(-22, -12, 1, 44, 4, 1, C.dgray); }),
    S('First course of walls (leave room for the doors).', (K) => walls(K, -20, -8, 20, 2, 2, 3, C.tan, [['s', -3, 3]])),
    S('Second course.', (K) => walls(K, -20, -8, 20, 2, 5, 3, C.tan, [['s', -3, 3]])),
    S('A course of windows.', (K) => { walls(K, -20, -8, 20, 2, 8, 3, C.tan, [['s', -3, 3], ['s', -17, -13], ['s', -11, -7], ['s', 7, 11], ['s', 13, 17]]); for (const x of [-17, -11, 7, 13]) K.tile(x, 1, 8, 4, 1, 3, C.trans); }),
    S('Another course of windows.', (K) => { walls(K, -20, -8, 20, 2, 11, 3, C.tan, [['s', -17, -13], ['s', -11, -7], ['s', 7, 11], ['s', 13, 17]]); for (const x of [-17, -11, 7, 13]) K.tile(x, 1, 11, 4, 1, 3, C.trans); }),
    S('The big front doors and the arch over them.', (K) => { K.tile(-3, 1.4, 2, 6, 0.4, 9, C.rbrown); K.brick(-4, 1, 11, 8, 1, 3, C.white); }),
    S('Top course of the walls.', (K) => walls(K, -20, -8, 20, 2, 14, 3, C.tan)),
    S('Six white columns along the front.', (K) => { for (const x of [-16, -10, -5, 5, 10, 16]) K.round(x, 3, 2, 0.6, 15, C.white, { studs: false }); }),
    S('The white cornice.', (K) => { K.brick(-21, -9, 17, 42, 13, 1, C.white, { studs: false }); }),
    S('The red tiled roof, two slopes.', (K) => { K.slope(-20, -8, 18, 40, 5, 4, C.red, '+z'); K.slope(-20, -3, 18, 40, 5, 4, C.red, '-z'); }),
    S('Base of the clock tower.', (K) => { K.brick(-3, -6, 18, 6, 6, 6, C.tan); }),
    S('The tower.', (K) => { K.brick(-3, -6, 24, 6, 6, 9, C.tan); }),
    S('Clock faces on all four sides.', (K) => { K.round(0, -0.2, 28, 1.6, 1, C.white, { studs: false }); K.tile(-0.15, -0.05, 28.6, 0.3, 0.2, 3, C.black); }),
    S('The copper top of the tower.', (K) => { K.brick(-3.5, -6.5, 33, 7, 7, 1, C.white, { studs: false }); K.round(0, -3, 34, 3.2, 6, C.sand, { top: 0.4, studs: false }); }),
    S('The platform canopy behind.', (K) => { for (const x of [-18, -6, 6, 18]) K.round(x, -10, 2, 0.3, 9, C.dgray, { studs: false }); K.tile(-20, -12, 11, 40, 4, 1, C.dgray); }),
    S('Lamp posts along the sidewalk.', (K) => { for (const x of [-20, -8, 8, 20]) { K.round(x, 8, 2, 0.2, 10, C.black, { studs: false }); K.round(x, 8, 12, 0.5, 1, C.yellow, { studs: false }); } }),
    S('Travellers and a flag on top. Done!', (K) => { K.figure(-12, 6, 2, { torso: C.blue, legs: C.dgray, hair: C.brown }, 0.2); K.figure(12, 5, 2, { torso: C.red, legs: C.blue, hat: C.rbrown }, -0.4); K.figure(0, 7, 2, { torso: C.yellow, legs: C.dblue, hair: C.black }, 3.1); K.round(0, -3, 40, 0.1, 8, C.lgray, { studs: false }); K.tile(0.1, -3, 45, 0.2, 3, 3, C.red); }),
  ] },
  { id: 'k28', num: 77702, line: 'Icons', name: 'Durango & Silverton Steam Train', age: '18+', unit: 0.008, big: true, colors: [C.black, C.dred], steps: [
    S('Lay the track: ties first.', (K) => { for (let z = -26; z < 26; z += 2) K.tile(-3, z, 0, 6, 1, 1, C.rbrown); }),
    S('Then the two rails.', (K) => { K.tile(-2.2, -26, 1, 0.6, 52, 1, C.lgray); K.tile(1.6, -26, 1, 0.6, 52, 1, C.lgray); }),
    S('The engine\'s main frame.', (K) => { K.brick(-2, -6, 4, 4, 18, 2, C.black); }),
    S('Front pony wheels and the first two driving wheels.', (K) => { K.wheel(-2.3, 9.5, 4, 1.2, 0.6, C.black, C.dred); K.wheel(2.3, 9.5, 4, 1.2, 0.6, C.black, C.dred); for (const z of [5, 1.5]) { K.wheel(-2.3, z, 5.6, 1.6, 0.6, C.black, C.silver); K.wheel(2.3, z, 5.6, 1.6, 0.6, C.black, C.silver); } }),
    S('The last two driving wheels and the side rods.', (K) => { for (const z of [-2, -5.5]) { K.wheel(-2.3, z, 5.6, 1.6, 0.6, C.black, C.silver); K.wheel(2.3, z, 5.6, 1.6, 0.6, C.black, C.silver); } K.tile(-2.9, -6, 5, 0.3, 11.5, 1, C.silver); K.tile(2.6, -6, 5, 0.3, 11.5, 1, C.silver); }),
    S('The cylinders at the front.', (K) => { K.round(-2.8, 7, 6, 1.0, 4, C.black, { studs: false }); K.round(2.8, 7, 6, 1.0, 4, C.black, { studs: false }); }),
    S('First rings of the boiler.', (K) => { for (let z = -2; z < 4; z += 2) K.brick(-2, z, 6, 4, 2, 6, C.black, { studs: false }); }),
    S('More boiler rings.', (K) => { for (let z = 4; z < 9; z += 2) K.brick(-2, z, 6, 4, 2, 6, C.black, { studs: false }); K.round(0, 9.5, 6, 2.0, 6, C.dgray, { studs: false }); }),
    S('The smokebox front with its number plate.', (K) => { K.round(0, 10.8, 8, 1.4, 0.6, C.silver, { studs: false }); K.tile(-0.5, 11.3, 9, 1, 0.2, 1, C.gold); }),
    S('The tall balloon smokestack.', (K) => { K.round(0, 9.5, 12, 0.6, 5, C.black, { studs: false }); K.round(0, 9.5, 17, 1.4, 4, C.black, { top: 1.6, studs: false }); }),
    S('Steam dome and sand dome.', (K) => { K.round(0, 5, 12, 0.9, 3, C.black, { top: 0.7, studs: false }); K.round(0, 1, 12, 0.9, 3, C.black, { top: 0.7, studs: false }); }),
    S('The brass bell and the headlight.', (K) => { K.round(0, 3, 12, 0.5, 2, C.gold, { top: 0.25, studs: false }); K.brick(-0.75, 10.5, 12, 1.5, 1, 2, C.black, { studs: false }); K.tile(-0.5, 11.5, 12.5, 1, 0.1, 1, C.yellow); }),
    S('The pilot (cowcatcher) at the front.', (K) => { K.slope(-2, 11, 2, 4, 2, 3, C.black, '-z'); }),
    S('The cab.', (K) => { K.brick(-2.5, -6, 6, 5, 4, 10, C.black); K.tile(-2.6, -5, 10, 0.2, 2, 3, C.trans); K.tile(2.4, -5, 10, 0.2, 2, 3, C.trans); }),
    S('The cab roof.', (K) => { K.brick(-3, -6.5, 16, 6, 5, 1, C.black, { studs: false }); }),
    S('The tender\'s frame and trucks.', (K) => { K.brick(-2, -20, 4, 4, 12, 1, C.black); for (const z of [-18, -16, -12, -10]) { K.wheel(-2.3, z, 4, 1.1, 0.6); K.wheel(2.3, z, 4, 1.1, 0.6); } }),
    S('The tender body, black with yellow letters.', (K) => { K.brick(-2.5, -20, 5, 5, 11, 7, C.black); K.tile(-2.6, -18, 7, 0.2, 7, 2, C.yellow); K.tile(2.4, -18, 7, 0.2, 7, 2, C.yellow); }),
    S('Coal heaped in the tender.', (K) => { K.brick(-2, -14, 12, 4, 5, 2, C.dgray, { studs: false }); K.slope(-2, -19, 12, 4, 5, 2, C.dgray, '+z'); }),
    S('A wooden coach behind.', (K) => { K.brick(-2, -26, 4, 4, 5, 1, C.black); K.brick(-2.5, -26, 5, 5, 5, 8, C.dred); K.tile(-2.6, -25, 8, 0.2, 3, 2, C.trans); K.tile(2.4, -25, 8, 0.2, 3, 2, C.trans); K.brick(-3, -26.3, 13, 6, 5.6, 1, C.black, { studs: false }); }),
    S('The engineer and the conductor. All aboard! Done!', (K) => { K.figure(-5, -4, 1, { torso: C.blue, legs: C.dblue, hat: C.blue }, Math.PI / 2); K.figure(-5, -22, 1, { torso: C.black, legs: C.black, hat: C.black }, Math.PI / 2); }),
  ] },
];
