// gfx/legof1.js — a Formula 1 car built from toy bricks, at any size (the shared builder for brick F1 cars).
//
// The real Brick Blocks show cars at the Grands Prix are life-size cars built from bricks; the Speed Champions sets are the
// same idea at 1:30. This is one model, written the way a brick model is built (gfx/brick.js: x, z, w, d in studs,
// y, h in plates), so it can stand life-size on a plinth (unit 0.08: 70 studs = 5.6 m, as long as the real car) or sit
// in a display case (unit 0.01: 70 cm).
//
//   legoF1Car({ base, accent, helmet, dark, unit, number })
//     base    the team's main colour            accent  its second colour (wings, stripes)
//     helmet  the driver's helmet colour        dark    the floor, wheels and wing pillars (default black)
//     unit    metres per stud (0.08 life-size)  number  a white number tile on the engine cover (optional)
//   -> THREE.Group, front +z, centred on the car, wheels on y = 0. userData: { length, width, height }
import * as THREE from 'three';
import { brickKit, BRICK } from './brick.js';

const L = 70, CZ = 35;                 // length in studs, the middle along it

export function legoF1Car({ base = BRICK.orange, accent = BRICK.black, helmet = BRICK.yellow, dark = BRICK.black, unit = 0.08, number = null } = {}) {
  const K = brickKit(unit, { maxStuds: 140 });
  const U = unit, P = unit * 0.4;
  // (x is given centred: b(x0, ...) uses the left edge; z from the back of the car)
  const b = (x0, w, z0, d, y, h, col, o) => K.brick(x0, z0 - CZ, y, w, d, h, col, o);
  const t = (x0, w, z0, d, y, h, col, o) => K.tile(x0, z0 - CZ, y, w, d, h, col, o);

  // the floor (the plank), with the bargeboards in front of the sidepods
  t(-7, 14, 10, 46, 2, 1, dark);
  for (const s of [-1, 1]) t(s > 0 ? 7 : -8, 1, 40, 8, 2, 4, dark);
  // the diffuser at the back, and the crash structure under the rear wing
  t(-7, 14, 3, 7, 2, 3, dark); b(-1.5, 3, 1, 3, 5, 3, base);
  // the monocoque (two bricks tall) and the nose, which steps down twice to its tip
  b(-3, 6, 22, 32, 3, 6, base);
  b(-2, 4, 54, 8, 3, 4, base); b(-2, 4, 62, 4, 3, 3, base); t(-1.5, 3, 66, 3, 3, 2, accent);
  // the front wing: two elements, end plates, the pillars up to the nose
  t(-11, 22, 63, 6, 1, 1, accent); t(-10, 20, 64, 3, 2, 1, base);
  for (const s of [-1, 1]) { t(s > 0 ? 11 : -12, 1, 62, 8, 1, 4, dark); t(s > 0 ? 0.6 : -1.6, 1, 64, 2, 2, 2, dark); }
  // the sidepods, cut away at the front with slopes, and their intakes
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 3 : -7;
    b(x0, 4, 18, 22, 3, 6, base);
    K.slope(x0, 40 - CZ, 3, 4, 3, 6, base, '-z');
    t(s > 0 ? 6.6 : -7.4, 0.8, 34, 6, 5, 3, dark);              // the intake's dark mouth
    t(x0, 4, 18, 4, 9, 1, accent);                                // a stripe of the second colour along the top
  }
  // the engine cover rising to the airbox over the driver's head, and the shark fin back to the wing
  b(-3, 6, 10, 12, 3, 9, base); b(-2.5, 5, 22, 8, 9, 6, base);
  b(-2, 4, 28, 5, 15, 4, base); t(-1.5, 3, 32, 1, 16, 2, dark);   // the airbox and its opening
  t(-0.5, 1, 8, 20, 15, 6, accent);                               // the fin
  if (number != null) t(-2, 4, 14, 4, 12, 1, BRICK.white);
  // the cockpit: the rim round it, the driver's helmet, the halo
  t(-3, 6, 36, 1, 9, 1, dark); t(-3, 6, 45, 1, 9, 1, dark); for (const s of [-1, 1]) t(s > 0 ? 2 : -3, 1, 36, 10, 9, 1, dark);
  K.round(0, 40.5 - CZ, 9, 1.7, 5, helmet, { studs: false });
  K.parts.push({ geo: new THREE.SphereGeometry(1.75 * U, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), color: helmet, x: 0, y: 14 * P, z: (40.5 - CZ) * U });
  K.parts.push({ geo: new THREE.BoxGeometry(2.6 * U, 0.9 * P, 0.25 * U), color: 0x1b1d22, x: 0, y: 12.4 * P, z: (42.2 - CZ) * U });   // the visor
  K.parts.push({ geo: new THREE.TorusGeometry(3.2 * U, 0.28 * U, 8, 24, Math.PI), color: dark, x: 0, y: 11 * P, z: (40 - CZ) * U, ry: Math.PI / 2 });
  K.parts.push({ geo: new THREE.CylinderGeometry(0.28 * U, 0.28 * U, 6 * P, 8), color: dark, x: 0, y: 11.5 * P, z: (44.2 - CZ) * U, rx: 0.5 });
  // the rear wing: main plane and flap on end plates and a centre pillar
  t(-9, 18, 3, 6, 19, 2, accent); t(-9, 18, 5, 3, 22, 1, base);
  for (const s of [-1, 1]) t(s > 0 ? 9 : -10, 1, 2, 8, 9, 15, dark);
  t(-0.5, 1, 4, 2, 8, 11, dark);
  // wheels: big rears, smaller fronts, the hubs in the accent colour
  for (const s of [-1, 1]) {
    K.wheel(s * 10.5, 12 - CZ, 5.6 / 0.4, 5.6, 5, BRICK.black, accent === BRICK.black ? BRICK.lgray : accent);
    K.wheel(s * 10, 53 - CZ, 4.7 / 0.4, 4.7, 4, BRICK.black, accent === BRICK.black ? BRICK.lgray : accent);
    // the suspension arms out to them
    K.parts.push({ geo: new THREE.BoxGeometry(8 * U, 0.4 * P, 0.5 * U), color: dark, x: s * 6 * U, y: 11.7 * P, z: (53 - CZ) * U });
    K.parts.push({ geo: new THREE.BoxGeometry(6.5 * U, 0.4 * P, 0.5 * U), color: dark, x: s * 6.5 * U, y: 13 * P, z: (12 - CZ) * U });
    // a mirror on a stalk each side of the cockpit
    K.parts.push({ geo: new THREE.BoxGeometry(1.2 * U, 1.4 * P, 0.4 * U), color: base, x: s * 4.6 * U, y: 11.6 * P, z: (45 - CZ) * U });
  }
  const group = K.build();
  group.userData.length = L * U; group.userData.width = 24 * U; group.userData.height = 25 * P;
  return group;
}
