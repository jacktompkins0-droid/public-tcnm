// gfx/roadcar.js — every road vehicle in the game from one builder: sedan, taxi, police car, coupe, supercar,
// electric fastback, roadster, SUV, pickup, angular pickup, van, box truck and city bus.
// Real sizes in metres, front toward +z, y = 0 at the road.
//
// How a body is made: the shell is a skin stretched over cross-sections along the car (as `loft()` in f1car.js,
// but each section is a car section: floor, sill, a side that bulges a little, the belt line, glass that leans
// in, the roof with a crown). The lower edge of the side lifts in a true circle over each wheel, so the wheel
// arches are real openings with a dark liner behind the tyre. The top follows a side profile (bonnet, windscreen,
// roof, rear window, boot), the plan narrows and bows at both ends, and the two end faces are painted in bands:
// valance, bumper, grille, lamps. Small parts go on top: mirrors, door lines, handles, wipers, plates, signs.
//
// Each type is a real vehicle (the list is above ROADCAR_TYPES): its size, outline, face, lamps, rims, badge.
//
//   buildRoadCar({ type, color, accent, static })   a Group; userData.wheels turn (rotation.x) unless static
//   roadCarFleet(type, [{ x, y, z, yaw, color }])   any number of parked ones in two draw calls
//   roadCarGeometry(type, color)                     { paint, trim } geometries, cached (for merged traffic)
//   setRoadCarNight(0..1)                            lamps of every road car light up
//   ROADCAR_TYPES[type]                              sizes: L, W, H, axles, wr (wheel radius), seat
import * as THREE from 'three';
import { Bake } from './f1car.js';
import { pixRuns } from './pixfont.js';
import { COACH_GLASS } from './materials.js';

// ---- colours that mean something to the trim shader (see TRIM_MAT below) ----
const GLASS = 0x1c2836, DARK = 0x16181b, RUBBER = 0x242426, CHROME = 0xc9ccd2, PLATE = 0xf0f0ea;
const HEAD = 0xf2f4f8, TAIL = 0xb01218, AMBER = 0xe08a1c;

// ---- materials: one for paint, one for everything else, shared by every road car ----
export const ROADCAR_PAINT = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.07 });
ROADCAR_PAINT.envMapIntensity = 1.1;
const NIGHT = { value: 0 };
// trim: matt by default (rubber, plastic); dark blue-grey is glass, bright grey is chrome and alloy, the lamp
// colours glow (a little by day, fully at night)
export const ROADCAR_TRIM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
ROADCAR_TRIM.onBeforeCompile = (shader) => {
  shader.uniforms.rcNight = NIGHT;
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'uniform float rcNight;\nfloat rcHead = 0.0;\nfloat rcTail = 0.0;\nvoid main() {')
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
#ifdef USE_COLOR
{
  vec3 sc = pow( max( vColor.rgb, vec3( 0.0 ) ), vec3( 1.0 / 2.2 ) );
  float mx = max( sc.r, max( sc.g, sc.b ) ), mn = min( sc.r, min( sc.g, sc.b ) ), L = 0.5 * ( mx + mn );
  float glass = smoothstep( 0.03, 0.07, sc.b - sc.r ) * ( 1.0 - smoothstep( 0.2, 0.3, L ) );
  float bright = smoothstep( 0.62, 0.72, L ) * ( 1.0 - smoothstep( 0.08, 0.16, mx - mn ) ) * ( 1.0 - smoothstep( 0.87, 0.91, L ) );
  rcHead = 1.0 - smoothstep( 0.03, 0.06, distance( sc, vec3( 0.949, 0.957, 0.973 ) ) );
  rcTail = 1.0 - smoothstep( 0.04, 0.08, distance( sc, vec3( 0.69, 0.07, 0.094 ) ) );
  roughnessFactor = mix( roughnessFactor, 0.05, glass ); metalnessFactor = mix( metalnessFactor, 0.25, glass );
  roughnessFactor = mix( roughnessFactor, 0.2, bright ); metalnessFactor = mix( metalnessFactor, 0.9, bright );
  roughnessFactor = mix( roughnessFactor, 0.25, rcTail );
}
#endif`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3( 1.0, 0.93, 0.78 ) * rcHead * ( 0.18 + 3.2 * rcNight ) + vec3( 0.9, 0.02, 0.01 ) * rcTail * ( 0.04 + 0.85 * rcNight );`);
};
ROADCAR_TRIM.customProgramCacheKey = () => 'tcnm-roadcar-trim';
ROADCAR_TRIM.envMapIntensity = 1.2;
// for a car you sit inside (hollow: true): the shell is seen from both sides and the glass is clear
const PAINT_2S = ROADCAR_PAINT.clone(); PAINT_2S.side = THREE.DoubleSide;
const TRIM_2S = ROADCAR_TRIM.clone(); TRIM_2S.side = THREE.DoubleSide; TRIM_2S.onBeforeCompile = ROADCAR_TRIM.onBeforeCompile; TRIM_2S.customProgramCacheKey = () => 'tcnm-roadcar-trim-2s';
// clear glass for a car whose inside is modelled
export const ROADCAR_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x0e151c, metalness: 0.35, roughness: 0.04, transparent: true, opacity: 0.68, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false });
ROADCAR_GLASS.envMapIntensity = 1.7;
export function setRoadCarNight(n) { NIGHT.value = Math.max(0, Math.min(1, n || 0)); }

// ---- the types ----
// Each is a real vehicle, at its real size (metres):
//   sedan    Toyota Camry            taxi   the same as a yellow cab        police  the same as a patrol car
//   coupe    Ford Mustang GT         super  Rosso Racing F8 Tributo              electric  Volt Motors Model 3
//   roadster Volt Motors Roadster (2020 prototype)      suv  Ford Explorer        pickup  Ford F-150 SuperCrew
//   angular  Volt Motors Cybertruck        van    Silver Arrow-Benz Sprinter          truck   Isuzu NPR box truck
//   bus      New Flyer Xcelsior 35 ft city bus     cybercab  Volt Motors Cybercab (two seats, no wheel)
// top: the side outline of the top of the body, [z, y] from the back to the front
// win: side windows [zBack, zFront];  screenF / screenR: where the top surface is glass (windscreen, rear window)
// kit: which set of small parts and end faces (KITS, further down);  wheel: which rim (WHEELS)
const BASE = {
  clear: 0.2, belt: 0.93, wr: 0.33, ww: 0.225, tumble: 0.3, crown: 0.035, round: 0.07, shoulder: 0.035, rail: 0.085, edge: 0.06,
  endF: 0.45, endR: 0.4, taperF: 0.17, taperR: 0.13, bowF: 0.11, bowR: 0.07, liftF: 0.07, liftR: 0.1,
  lowT: [0, 0.22, 0.45, 0.68, 0.88], wheel: 'alloy', doors: [], win: [], pillars: [],
};
const plainEnd = (i) => (i === 0 ? 'dark' : 'paint');

const SEDAN = {
  L: 4.88, W: 1.84, H: 1.445, axles: [1.47, -1.355], wheel: 'ten', belt: 0.95,
  top: [[-2.44, 0.97], [-1.8, 1.07], [-0.98, 1.43], [0.2, 1.445], [1.08, 1.01], [2.05, 0.88], [2.44, 0.74]],
  win: [[-1.68, -0.42], [-0.34, 0.98]], pillars: [[-0.42, -0.34]], screenF: [0.2, 1.08], screenR: [-1.8, -0.98],
  doors: [-1.46, -0.38, 0.94], mirror: 0.9, front: plainEnd, rear: plainEnd, kit: 'sedan', rows: 2,
  seat: { x: 0.38, y: 0.52, z: 0.2 },
};
export const ROADCAR_TYPES = {
  sedan: SEDAN,
  taxi: { ...SEDAN, kit: 'taxi', wheel: 'cop' },
  police: { ...SEDAN, kit: 'police', wheel: 'cop' },
  // Ford Mustang GT: a long bonnet, the cabin set back, a fastback roof, wide hips
  coupe: {
    L: 4.78, W: 1.92, H: 1.38, belt: 0.9, wr: 0.345, ww: 0.26, axles: [1.53, -1.19], wheel: 'pony', tumble: 0.36,
    hips: [-1.19, 0.025, 0.7], taperF: 0.15, endF: 0.5,
    top: [[-2.39, 0.93], [-1.98, 0.97], [-0.8, 1.35], [-0.2, 1.38], [0.62, 0.99], [1.95, 0.87], [2.39, 0.72]],
    win: [[-1.3, -0.52], [-0.44, 0.52]], pillars: [[-0.52, -0.44]], screenF: [-0.2, 0.62], screenR: [-1.98, -0.8], doors: [-0.48, 0.6], mirror: 0.5,
    front: plainEnd, rear: plainEnd, kit: 'coupe', rows: 1, seat: { x: 0.38, y: 0.45, z: -0.15 },
  },
  // Rosso Racing F8 Tributo: low, wide, the cabin far forward, the engine under glass behind it, wide hips over big back wheels
  super: {
    L: 4.61, W: 1.98, H: 1.21, clear: 0.12, belt: 0.78, wr: 0.34, wrs: [0.34, 0.355], ww: 0.25, wws: [0.25, 0.31], tumble: 0.5, crown: 0.03, axles: [1.22, -1.43], wheel: 'sport',
    taperF: 0.27, endF: 0.8, bowF: 0.17, liftF: 0.02, taperR: 0.07, bowR: 0.05, liftR: 0.15, hips: [-1.35, 0.03, 0.75], waist: [0.05, 0.045, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.305, 0.9], [-1.75, 0.95], [-0.5, 1.19], [0.2, 1.21], [1.15, 0.73], [1.8, 0.62], [2.305, 0.47]],
    win: [[-0.42, 1.0]], screenF: [0.2, 1.15], screenR: [-1.7, -0.55], doors: [-0.4, 0.98], mirror: 0.92,
    front: plainEnd, rear: plainEnd, kit: 'super', flush: true, rows: 1, seat: { x: 0.38, y: 0.34, z: 0.25 },
  },
  // a Le Mans Hypercar (Rosso Racing 499P, Toyota GR010, Porsche 963 size): 5.0 m long, 2.0 m wide, about 1.07 m high, a
  // narrow cockpit bubble, long tail deck, shark fin, full-width rear wing, no plates (kitHypercar)
  hypercar: {
    L: 5.0, W: 2.0, H: 1.07, clear: 0.08, belt: 0.66, wr: 0.36, ww: 0.3, wws: [0.29, 0.34], tumble: 0.66, crown: 0.02, axles: [1.55, -1.6], wheel: 'sport',
    taperF: 0.3, endF: 0.7, bowF: 0.12, liftF: 0.0, taperR: 0.04, bowR: 0.02, liftR: 0.12, hips: [-1.55, 0.02, 0.8], waist: [0.1, 0.06, 0.8],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.5, 0.92], [-1.7, 0.95], [-0.55, 1.07], [0.15, 1.06], [0.9, 0.72], [1.7, 0.6], [2.5, 0.36]],
    win: [[-0.35, 0.8]], screenF: [0.15, 0.95], screenR: [-1.6, -0.55], doors: [-0.45, 0.85], mirror: 0.98,
    front: plainEnd, rear: plainEnd, kit: 'hypercar', flush: true, rows: 1, seat: { x: 0.3, y: 0.3, z: 0.2 },
  },
  // a GT3 race car (Porsche 911 GT3 R, Rosso Racing 296 GT3, Corvette Z06 GT3.R size): 4.6 m long, 2.04 m wide, 1.24 m high, fat
  // arches over wide slicks, a deep splitter, louvres over the front wheels, a big rear wing on swan-neck mounts (kitGT3)
  gt3: {
    L: 4.62, W: 2.04, H: 1.24, clear: 0.09, belt: 0.8, wr: 0.355, ww: 0.3, wws: [0.3, 0.33], tumble: 0.48, crown: 0.03, axles: [1.36, -1.26], wheel: 'sport',
    taperF: 0.22, endF: 0.7, bowF: 0.15, liftF: 0.0, taperR: 0.06, bowR: 0.04, liftR: 0.12, hips: [-1.26, 0.045, 0.75], waist: [0.05, 0.06, 0.6],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.31, 0.98], [-1.85, 1.02], [-0.7, 1.23], [-0.05, 1.24], [0.78, 0.92], [1.7, 0.76], [2.31, 0.5]],
    win: [[-0.62, 0.72]], screenF: [-0.05, 0.85], screenR: [-1.8, -0.7], doors: [-0.62, 0.78], mirror: 0.74,
    front: plainEnd, rear: plainEnd, kit: 'gt3', flush: true, rows: 1, seat: { x: 0.36, y: 0.32, z: 0.05 },
  },
  // an LMP2 prototype (Oreca 07): 4.75 m long, 1.9 m wide, 1.045 m high, a closed cockpit with a roof air scoop, a long
  // tail with a shark fin and a full-width wing (kitLmp2: the Hypercar's parts plus the scoop)
  lmp2: {
    L: 4.75, W: 1.9, H: 1.045, clear: 0.07, belt: 0.64, wr: 0.34, ww: 0.29, wws: [0.29, 0.33], tumble: 0.7, crown: 0.02, axles: [1.48, -1.53], wheel: 'sport',
    taperF: 0.32, endF: 0.75, bowF: 0.1, liftF: 0.0, taperR: 0.04, bowR: 0.02, liftR: 0.12, hips: [-1.5, 0.025, 0.75], waist: [0.1, 0.07, 0.75],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.375, 0.9], [-1.6, 0.92], [-0.6, 1.04], [0.1, 1.045], [0.85, 0.7], [1.65, 0.56], [2.375, 0.33]],
    win: [[-0.4, 0.78]], screenF: [0.1, 0.92], screenR: [-1.5, -0.6], doors: [-0.5, 0.82], mirror: 0.95,
    front: plainEnd, rear: plainEnd, kit: 'lmp2', flush: true, rows: 1, seat: { x: 0.3, y: 0.3, z: 0.15 },
  },
  // Porsche 911 Carrera S (992): 4.52 m long, 1.85 m wide, 1.30 m high, 2.45 m between the axles. The engine hangs out
  // behind the back wheels, so the roof runs on in one long curve down to a short tail with a slatted grille and a light
  // bar right across it; round lamps stand up on the front wings; wide hips over bigger back wheels (kitPorsche911)
  p911: {
    L: 4.52, W: 1.85, H: 1.3, clear: 0.12, belt: 0.84, wr: 0.34, wrs: [0.34, 0.355], ww: 0.245, wws: [0.245, 0.3], tumble: 0.44, crown: 0.04, axles: [1.29, -1.16], wheel: 'porsche',
    taperF: 0.2, endF: 0.7, bowF: 0.17, liftF: 0.03, taperR: 0.12, endR: 0.55, bowR: 0.09, liftR: 0.13, hips: [-1.16, 0.05, 0.75], waist: [0.15, 0.025, 0.6],
    lowT: [0, 0.3, 0.55, 0.8, 0.92], round: 0.08,
    top: [[-2.26, 0.86], [-2.1, 0.96], [-1.7, 1.01], [-1.0, 1.19], [-0.45, 1.29], [0.05, 1.3], [0.42, 1.26], [1.02, 0.88], [1.55, 0.8], [2.0, 0.71], [2.26, 0.55]],
    win: [[-0.88, -0.27], [-0.2, 0.96]], pillars: [[-0.27, -0.2]], screenF: [0.42, 1.02], screenR: [-1.62, -0.55], doors: [-0.22, 0.98], mirror: 0.86,
    front: plainEnd, rear: plainEnd, kit: 'p911', flush: true, rows: 1, seat: { x: 0.37, y: 0.36, z: 0.02 },
  },
  // Porsche 918 Spyder: 4.64 m long, 1.94 m wide, 1.17 m high; a low mid-engined hybrid with its targa roof on, the
  // exhausts coming out of the top of the engine deck, a thin light bar across the tail (kitP918)
  p918: {
    L: 4.64, W: 1.94, H: 1.17, clear: 0.1, belt: 0.76, wr: 0.345, wrs: [0.345, 0.36], ww: 0.265, wws: [0.265, 0.325], tumble: 0.5, crown: 0.03, axles: [1.39, -1.34], wheel: 'porscheGT',
    taperF: 0.24, endF: 0.75, bowF: 0.15, liftF: 0.02, taperR: 0.06, bowR: 0.04, liftR: 0.14, hips: [-1.34, 0.04, 0.7], waist: [0.1, 0.04, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.32, 0.88], [-1.9, 0.95], [-1.1, 1.1], [-0.45, 1.17], [0.05, 1.15], [0.95, 0.78], [1.7, 0.64], [2.32, 0.46]],
    win: [[-0.4, 0.9]], screenF: [0.05, 0.95], screenR: [-1.6, -0.6], doors: [-0.42, 0.92], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'p918', flush: true, rows: 1, seat: { x: 0.37, y: 0.32, z: 0.15 },
  },
  // Porsche Taycan: 4.96 m long, 1.97 m wide, 1.38 m high, 2.90 m wheelbase. A low electric four-door: no grille, four
  // dots of light in each lamp, tall air intakes at the corners, the light bar across the tail with PORSCHE in it
  taycan: {
    L: 4.96, W: 1.97, H: 1.38, clear: 0.13, belt: 0.9, wr: 0.35, ww: 0.25, wws: [0.25, 0.28], tumble: 0.38, axles: [1.48, -1.42], wheel: 'porsche',
    taperF: 0.2, endF: 0.62, bowF: 0.15, liftF: 0.03, taperR: 0.1, bowR: 0.07, liftR: 0.12, hips: [-1.42, 0.035, 0.8],
    top: [[-2.48, 0.86], [-2.25, 0.98], [-1.6, 1.12], [-0.7, 1.36], [0.0, 1.38], [0.55, 1.32], [1.25, 0.9], [1.95, 0.8], [2.48, 0.6]],
    win: [[-1.45, -0.3], [-0.22, 1.15]], pillars: [[-0.3, -0.22]], screenF: [0.55, 1.25], screenR: [-1.75, -0.75], doors: [-1.3, -0.26, 1.12], mirror: 1.08,
    front: plainEnd, rear: plainEnd, kit: 'taycan', flush: true, rows: 2, seat: { x: 0.38, y: 0.42, z: 0.25 },
  },
  // Porsche Cayenne: 4.93 m long, 1.98 m wide, 1.70 m high, 2.895 m wheelbase. The big SUV with the 911's face: wide
  // intakes low down, four-dot lamps, a sloping tailgate with the light bar across it, roof rails
  cayenne: {
    L: 4.93, W: 1.98, H: 1.7, clear: 0.21, belt: 1.06, wr: 0.375, ww: 0.255, wws: [0.255, 0.285], tumble: 0.24, axles: [1.5, -1.395], wheel: 'porsche',
    taperF: 0.13, taperR: 0.1, bowF: 0.1, bowR: 0.05, liftF: 0.06, liftR: 0.08, hips: [-1.395, 0.025, 0.8],
    top: [[-2.465, 1.0], [-2.38, 1.25], [-2.2, 1.55], [-1.7, 1.66], [0.0, 1.7], [0.4, 1.66], [1.25, 1.1], [2.0, 0.98], [2.465, 0.82]], round: 0.06,
    win: [[-1.8, -1.3], [-1.2, -0.2], [-0.12, 1.1]], pillars: [[-1.3, -1.2], [-0.2, -0.12]], screenF: [0.4, 1.25], screenR: [-2.3, -1.72],
    doors: [-1.25, -0.16, 1.16], mirror: 1.05, front: plainEnd, rear: plainEnd, kit: 'cayenne', rows: 2, seat: { x: 0.4, y: 0.68, z: 0.3 },
  },
  // Lamborghini Temerario: 4.71 m long, 2.0 m wide, 1.2 m high, 2.66 m wheelbase. A sharp wedge: the nose a blade, a flat
  // windscreen, hexagon lamps and intakes, a big intake behind each door, the tail open over the engine (kitLambo)
  temerario: {
    L: 4.71, W: 2.0, H: 1.2, clear: 0.11, belt: 0.78, wr: 0.345, wrs: [0.345, 0.36], ww: 0.265, wws: [0.265, 0.335], tumble: 0.52, crown: 0.02, axles: [1.29, -1.37], wheel: 'lambo',
    taperF: 0.3, endF: 0.85, bowF: 0.06, liftF: 0.01, taperR: 0.05, bowR: 0.02, liftR: 0.15, hips: [-1.37, 0.035, 0.75], waist: [0.05, 0.05, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.355, 0.95], [-1.9, 1.0], [-1.1, 1.14], [-0.4, 1.2], [0.15, 1.19], [0.95, 0.82], [1.75, 0.64], [2.355, 0.43]],
    win: [[-0.42, 0.9]], screenF: [0.15, 0.95], screenR: [-1.7, -0.55], doors: [-0.45, 0.95], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'lambo', flush: true, rows: 1, seat: { x: 0.38, y: 0.32, z: 0.2 },
  },
  // Lamborghini Revuelto: 4.95 m long, 2.03 m wide, 1.16 m high, 2.78 m wheelbase. The V12 flagship: lower and longer
  revuelto: {
    L: 4.95, W: 2.03, H: 1.16, clear: 0.11, belt: 0.76, wr: 0.35, wrs: [0.35, 0.37], ww: 0.27, wws: [0.27, 0.345], tumble: 0.55, crown: 0.02, axles: [1.36, -1.42], wheel: 'lambo',
    taperF: 0.32, endF: 0.95, bowF: 0.05, liftF: 0.01, taperR: 0.05, bowR: 0.02, liftR: 0.15, hips: [-1.42, 0.035, 0.8], waist: [0.05, 0.05, 0.75],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.475, 0.94], [-2.0, 0.99], [-1.2, 1.1], [-0.45, 1.16], [0.1, 1.15], [0.98, 0.78], [1.85, 0.6], [2.475, 0.41]],
    win: [[-0.45, 0.93]], screenF: [0.1, 0.98], screenR: [-1.75, -0.55], doors: [-0.5, 0.98], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'lambo', flush: true, rows: 1, seat: { x: 0.38, y: 0.3, z: 0.2 }, wing: 'lip',
  },
  // Lamborghini Urus SE: 5.12 m long, 2.02 m wide, 1.64 m high, 3.0 m wheelbase. The super SUV: a coupe roof, a wide
  // black mouth, hexagon intakes, the Y lamps (kitUrus)
  urus: {
    L: 5.12, W: 2.02, H: 1.64, clear: 0.19, belt: 1.02, wr: 0.38, ww: 0.27, wws: [0.27, 0.3], tumble: 0.3, axles: [1.55, -1.45], wheel: 'lambo',
    taperF: 0.16, endF: 0.6, bowF: 0.06, liftF: 0.05, taperR: 0.1, bowR: 0.04, liftR: 0.1, hips: [-1.45, 0.03, 0.8],
    top: [[-2.56, 0.98], [-2.48, 1.12], [-2.2, 1.3], [-1.6, 1.5], [-0.9, 1.61], [0.0, 1.64], [0.35, 1.6], [1.3, 1.1], [2.1, 0.97], [2.56, 0.8]], round: 0.05,
    win: [[-1.4, -1.05], [-0.95, -0.1], [-0.02, 1.15]], pillars: [[-1.05, -0.95], [-0.1, -0.02]], screenF: [0.35, 1.3], screenR: [-2.25, -1.45],
    doors: [-1.2, -0.06, 1.2], mirror: 1.1, front: plainEnd, rear: plainEnd, kit: 'urus', rows: 2, seat: { x: 0.4, y: 0.62, z: 0.3 },
  },
  // Papaya Racing 750S: 4.57 m long, 1.93 m wide, 1.2 m high, 2.67 m wheelbase. A smooth teardrop cabin, lamps in deep sockets
  // over the nose intakes, flying buttresses behind the doors, an air brake across the tail (kitMcLaren)
  m750s: {
    L: 4.57, W: 1.93, H: 1.2, clear: 0.11, belt: 0.8, wr: 0.34, wrs: [0.34, 0.355], ww: 0.245, wws: [0.245, 0.305], tumble: 0.5, crown: 0.035, axles: [1.31, -1.36], wheel: 'mclaren',
    taperF: 0.24, endF: 0.75, bowF: 0.18, liftF: 0.02, taperR: 0.07, bowR: 0.05, liftR: 0.14, hips: [-1.36, 0.04, 0.7], waist: [0.1, 0.045, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.285, 0.92], [-1.9, 0.98], [-1.1, 1.12], [-0.4, 1.2], [0.15, 1.19], [1.0, 0.8], [1.7, 0.62], [2.285, 0.44]],
    win: [[-0.42, 0.95]], screenF: [0.15, 1.0], screenR: [-1.7, -0.55], doors: [-0.45, 1.0], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'mclaren', flush: true, rows: 1, seat: { x: 0.37, y: 0.32, z: 0.2 }, wing: 'lip',
  },
  // Papaya Racing Artura: 4.54 m long, 1.91 m wide, 1.19 m high, 2.64 m wheelbase. The hybrid, a little smaller and softer
  artura: {
    L: 4.54, W: 1.91, H: 1.19, clear: 0.11, belt: 0.8, wr: 0.34, wrs: [0.34, 0.35], ww: 0.235, wws: [0.235, 0.295], tumble: 0.48, crown: 0.035, axles: [1.3, -1.34], wheel: 'mclaren',
    taperF: 0.24, endF: 0.72, bowF: 0.2, liftF: 0.02, taperR: 0.08, bowR: 0.06, liftR: 0.14, hips: [-1.34, 0.035, 0.7], waist: [0.1, 0.04, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.27, 0.93], [-1.9, 0.99], [-1.1, 1.12], [-0.4, 1.19], [0.15, 1.18], [1.0, 0.8], [1.7, 0.63], [2.27, 0.45]],
    win: [[-0.42, 0.95]], screenF: [0.15, 1.0], screenR: [-1.7, -0.55], doors: [-0.45, 1.0], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'mclaren', flush: true, rows: 1, seat: { x: 0.37, y: 0.32, z: 0.2 },
  },
  // Papaya Racing W1: 4.64 m long, 2.04 m wide, 1.18 m high, 2.68 m wheelbase. The hypercar: a long tail and a big wing on two
  // tall pylons
  w1: {
    L: 4.64, W: 2.04, H: 1.18, clear: 0.09, belt: 0.76, wr: 0.345, wrs: [0.345, 0.36], ww: 0.27, wws: [0.27, 0.34], tumble: 0.55, crown: 0.03, axles: [1.36, -1.32], wheel: 'mclaren',
    taperF: 0.28, endF: 0.8, bowF: 0.14, liftF: 0.01, taperR: 0.05, bowR: 0.03, liftR: 0.14, hips: [-1.32, 0.045, 0.75], waist: [0.1, 0.06, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.32, 0.88], [-1.9, 0.94], [-1.1, 1.1], [-0.4, 1.18], [0.15, 1.17], [1.0, 0.76], [1.75, 0.58], [2.32, 0.4]],
    win: [[-0.42, 0.95]], screenF: [0.15, 1.0], screenR: [-1.7, -0.55], doors: [-0.45, 1.0], mirror: 0.68,
    front: plainEnd, rear: plainEnd, kit: 'mclaren', flush: true, rows: 1, seat: { x: 0.37, y: 0.3, z: 0.2 }, wing: 'big',
  },
  electric: {
    L: 4.72, W: 1.85, H: 1.44, axles: [1.44, -1.435], wheel: 'aero', taperF: 0.19, wr: 0.335,
    top: [[-2.36, 0.95], [-2.0, 1.04], [-0.75, 1.42], [0.2, 1.44], [1.05, 1.0], [2.0, 0.86], [2.36, 0.7]],
    win: [[-1.7, -0.4], [-0.32, 0.95]], pillars: [[-0.4, -0.32]], screenF: [-0.75, 1.05], screenR: [-2.0, -0.75], roofGlass: [-0.8, 0.2],
    doors: [-1.4, -0.36, 0.9], mirror: 0.86, front: plainEnd, rear: plainEnd,
    kit: 'electric', flush: true, rows: 2, seat: { x: 0.38, y: 0.52, z: 0.2 },
  },
  // Volt Motors Roadster: a very low 2+2 with a long glass canopy and no wing
  roadster: {
    L: 4.36, W: 1.9, H: 1.16, clear: 0.13, belt: 0.76, wr: 0.36, ww: 0.28, tumble: 0.42, axles: [1.3, -1.38], taperF: 0.22, bowF: 0.16, liftF: 0.03, wheel: 'turbine', bowR: 0.03,
    hips: [-1.38, 0.025, 0.7],
    top: [[-2.18, 0.82], [-1.5, 0.9], [-0.55, 1.14], [0.2, 1.16], [1.12, 0.73], [1.8, 0.61], [2.18, 0.49]],
    win: [[-0.5, 0.95]], screenF: [-0.55, 1.12], screenR: [-1.5, -0.55], roofGlass: [-0.6, 0.2], doors: [-0.45, 0.9], mirror: 0.85,
    front: plainEnd, rear: plainEnd, kit: 'roadster', flush: true, rows: 1, seat: { x: 0.38, y: 0.36, z: 0.1 },
  },
  // Volt Motors Cybercab: the two-seat robotaxi with no steering wheel or pedals. A low wedge nose with one light bar across
  // it, a long glass canopy that runs down into the fastback with no rear window, a short high tail with a light bar
  // right across it, big aero covers, black cladding low down, cameras instead of mirrors, two butterfly doors.
  // About 4.45 m long (a foot shorter than a Model Y), lower than a Model 3.
  cybercab: {
    L: 4.45, W: 1.86, H: 1.36, clear: 0.15, belt: 0.86, wr: 0.36, ww: 0.24, tumble: 0.4, crown: 0.04, axles: [1.43, -1.4], wheel: 'cab',
    taperF: 0.22, endF: 0.55, bowF: 0.15, liftF: 0.05, taperR: 0.1, bowR: 0.06, liftR: 0.16, endR: 0.32, hips: [-1.4, 0.02, 0.7],
    top: [[-2.225, 0.93], [-2.12, 1.0], [-1.55, 1.19], [-0.7, 1.33], [0.15, 1.36], [1.28, 0.87], [1.95, 0.71], [2.225, 0.6]],
    win: [[-1.6, 1.22]], screenF: [0.15, 1.28], roofGlass: [-1.5, 0.15], roofDark: true, doors: [-1.02, 1.24],
    front: plainEnd, rear: plainEnd, kit: 'cybercab', flush: true, rows: 1, noWheel: true, seat: { x: 0.4, y: 0.44, z: -0.25 },
  },
  // Ford Explorer
  suv: {
    L: 4.9, W: 1.95, H: 1.78, clear: 0.27, belt: 1.08, wr: 0.38, ww: 0.255, tumble: 0.2, axles: [1.52, -1.42], cladding: true, taperF: 0.13, taperR: 0.09, bowF: 0.09,
    top: [[-2.45, 1.16], [-2.18, 1.73], [0.3, 1.76], [1.18, 1.17], [2.1, 1.07], [2.45, 0.95]],
    win: [[-2.05, -1.42], [-1.3, -0.36], [-0.28, 1.08]], pillars: [[-1.42, -1.3], [-0.36, -0.28]], screenF: [0.3, 1.18], screenR: [-2.45, -2.18],
    doors: [-1.36, -0.32, 1.04], mirror: 1.0, front: plainEnd, rear: plainEnd, kit: 'suv', rows: 2, seat: { x: 0.4, y: 0.72, z: 0.3 },
  },
  // Ford F-150 SuperCrew
  pickup: {
    L: 5.7, W: 2.02, H: 1.9, clear: 0.3, belt: 1.16, wr: 0.4, ww: 0.275, tumble: 0.18, axles: [1.82, -1.72], cladding: true, taperF: 0.08, taperR: 0.03, bowF: 0.07, bowR: 0.02, liftF: 0.1, liftR: 0.04, wheel: 'six',
    top: [[-2.85, 1.4], [-0.6, 1.4], [-0.48, 1.88], [0.72, 1.9], [1.5, 1.27], [2.5, 1.21], [2.85, 1.08]], round: 0.05,
    bed: [-2.76, -0.6], bedFloor: 0.86, win: [[-0.4, 0.34], [0.42, 1.4]], pillars: [[0.34, 0.42]], screenF: [0.72, 1.5],
    doors: [-0.44, 0.38, 1.38], mirror: 1.32, front: plainEnd, rear: plainEnd, kit: 'pickup', rows: 2, seat: { x: 0.42, y: 0.82, z: 0.8 },
  },
  // Volt Motors Cybertruck: flat stainless planes and one peak
  angular: {
    L: 5.68, W: 2.1, H: 1.8, clear: 0.34, belt: 1.12, wr: 0.44, ww: 0.3, tumble: 0.2, crown: 0, round: 0, flat: true, wheel: 'cyber', axles: [1.82, -1.82],
    taperF: 0.03, taperR: 0.02, bowF: 0, bowR: 0, liftF: 0.14, liftR: 0.1, endF: 0.3, endR: 0.3, lowT: [0, 0.3, 0.62, 0.86],
    top: [[-2.84, 1.2], [0.2, 1.8], [2.2, 1.05], [2.84, 0.94]],
    win: [[-1.0, -0.25], [-0.17, 1.2]], pillars: [[-0.25, -0.17]], screenF: [0.2, 1.75], doors: [-1.0, -0.2, 1.3],
    front: plainEnd, rear: plainEnd, kit: 'angular', flush: true, rows: 2, seat: { x: 0.44, y: 0.8, z: 0.5 },
  },
  // Silver Arrow-Benz Sprinter panel van
  van: {
    L: 5.5, W: 2.0, H: 2.42, clear: 0.26, belt: 1.22, wr: 0.36, ww: 0.24, tumble: 0.12, axles: [1.83, -1.6], taperF: 0.12, taperR: 0.04, bowF: 0.1, bowR: 0.02, wheel: 'steel',
    top: [[-2.75, 2.34], [-2.6, 2.4], [1.25, 2.42], [2.1, 1.3], [2.55, 1.14], [2.75, 1.0]],
    win: [[1.0, 1.95]], screenF: [1.25, 2.1], doors: [0.92, 1.98, -0.7], mirror: 1.9, front: plainEnd, rear: plainEnd, kit: 'van', rows: 1, seat: { x: 0.45, y: 0.9, z: 1.4 },
  },
  // Isuzu NPR box truck: a flat-fronted cab (the shell) and a cargo body on a frame (kit)
  truck: {
    L: 6.9, W: 2.3, H: 3.3, clear: 0.5, belt: 1.5, wr: 0.45, ww: 0.3, tumble: 0.08, crown: 0.05, axles: [2.55], rearAxles: [-1.9], dual: true, wheel: 'truck',
    z0: 1.45, boxW: 2.44, taperF: 0.05, taperR: 0, bowF: 0.06, bowR: 0, liftF: 0.05, liftR: 0, endF: 0.3, endR: 0.2,
    top: [[1.45, 2.5], [3.2, 2.5], [3.45, 2.42]], capGlassF: true,
    win: [[2.2, 3.2]], doors: [2.1, 3.25], mirror: 3.2, front: plainEnd, rear: () => 'dark', kit: 'truck', rows: 1, seat: { x: 0.55, y: 1.25, z: 2.6 },
  },
  // a flatbed (rollback) tow truck: the same Isuzu cab on the long NRR chassis, a 6.4 m tilting steel deck (its own moving
  // part, src/f1delivery.js) and the wheel lift behind. The kit draws the frame, the deck's sub-frame, tool boxes, a light bar.
  flatbed: {
    L: 8.8, W: 2.3, H: 3.3, clear: 0.5, belt: 1.5, wr: 0.45, ww: 0.3, tumble: 0.08, crown: 0.05, axles: [3.5], rearAxles: [-2.2], dual: true, wheel: 'truck',
    z0: 2.4, boxW: 2.44, taperF: 0.05, taperR: 0, bowF: 0.06, bowR: 0, liftF: 0.05, liftR: 0, endF: 0.3, endR: 0.2,
    top: [[2.4, 2.5], [4.15, 2.5], [4.4, 2.42]], capGlassF: true, flat: true,
    win: [[3.15, 4.15]], doors: [3.05, 4.2], mirror: 4.15, front: plainEnd, rear: () => 'dark', kit: 'truck', rows: 1, seat: { x: 0.55, y: 1.25, z: 3.55 },
  },
  // New Flyer Xcelsior city bus
  bus: {
    L: 10.8, W: 2.5, H: 3.1, clear: 0.34, belt: 1.02, wr: 0.48, ww: 0.3, tumble: 0.03, crown: 0.07, axles: [2.75, -2.65], wheel: 'bus', rail: 0.5,
    taperF: 0.05, taperR: 0.04, bowF: 0.1, bowR: 0.05, liftF: 0.04, liftR: 0.06, endF: 0.4, endR: 0.35,
    top: [[-5.4, 2.98], [-5.2, 3.04], [5.1, 3.04], [5.4, 2.96]], capGlassF: true,
    win: [[-4.9, -3.5], [-3.4, -1.95], [-1.85, -0.4], [-0.3, 1.1], [1.2, 2.6], [2.7, 3.85], [3.95, 5.15]],
    pillars: [[-3.5, -3.4], [-1.95, -1.85], [-0.4, -0.3], [1.1, 1.2], [2.6, 2.7], [3.85, 3.95]],
    front: plainEnd, rear: plainEnd, kit: 'bus', rows: 0, seat: { x: 0.7, y: 1.0, z: 4.2 },
  },
};
// Porsche 911 GT3 RS: the 911's shape a little wider and lower, with the big wing (kitGT3RS)
ROADCAR_TYPES.gt3rs = { ...ROADCAR_TYPES.p911, W: 1.9, H: 1.32, clear: 0.1, wheel: 'porscheGT', kit: 'gt3rs', hips: [-1.16, 0.055, 0.75], wws: [0.275, 0.335] };
for (const k in ROADCAR_TYPES) { const t = ROADCAR_TYPES[k] = { ...BASE, ...ROADCAR_TYPES[k] }; t.z0 = t.z0 ?? -t.L / 2; t.z1 = t.L / 2; t.name = k; }

// ---- the shell ----
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = (t) => Math.max(0, Math.min(1, t));
function topLin(S, z) {
  const T = S.top;
  if (z <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (z <= T[i][0]) return lerp(T[i - 1][1], T[i][1], (z - T[i - 1][0]) / ((T[i][0] - T[i - 1][0]) || 1));
  return T[T.length - 1][1];
}
const topY = (S, z) => (S.round ? (topLin(S, z - S.round) + 2 * topLin(S, z) + topLin(S, z + S.round)) / 4 : topLin(S, z));
const inAny = (list, z) => list && list.some(([a, b]) => z > a && z < b);
const wrAt = (S, i) => (S.wrs ? S.wrs[i] ?? S.wr : S.wr);          // wheel radius of axle i (a supercar's back wheels are bigger)
const archR = (S, i = 0) => wrAt(S, i) + 0.065;
const bump = (z, c, w) => Math.exp(-((z - c) / w) * ((z - c) / w));

// half the width at z, and how far the ends are sheared forward in the middle (the bow of the bumpers)
function plan(S, z) {
  let k = 1, sF = 0, sR = 0;
  const dF = S.z1 - z, dR = z - S.z0;
  if (dF < S.endF) { sF = 1 - dF / S.endF; k -= S.taperF * sF * sF; }
  if (dR < S.endR) { sR = 1 - dR / S.endR; k -= S.taperR * sR * sR; }
  if (S.hips) k *= 1 + S.hips[1] * bump(z, S.hips[0], S.hips[2]);          // wide over the back wheels
  if (S.waist) k *= 1 - S.waist[1] * bump(z, S.waist[0], S.waist[2]);    // drawn in at the doors
  return { hw: S.W / 2 * k, sF, sR };
}
// the right half of the section at z: [x, y] from the middle of the floor up the side to the middle of the roof
function halfRing(S, z) {
  const { hw, sF, sR } = plan(S, z);
  const yt = topY(S, z), inBed = S.bed && z > S.bed[0] && z < S.bed[1];
  const sill = S.clear + S.liftF * sF * sF + S.liftR * sR * sR;
  let lip = sill;
  S.allAxles.forEach((a, i) => { const dz = z - a, Ra = archR(S, i); if (Math.abs(dz) < Ra) lip = Math.max(lip, wrAt(S, i) + Math.sqrt(Ra * Ra - dz * dz)); });
  const belt = inBed ? yt - 0.035 : Math.min(S.belt, yt - 0.035);
  lip = Math.min(lip, belt - 0.05);
  const pts = [[0, sill], [hw - S.ww - 0.07, lip]];
  for (const t of S.lowT) pts.push([hw * (S.flat ? 1 : 0.972 + 0.028 * Math.sin(Math.PI * (0.12 + 0.72 * t))), lerp(lip, belt, t)]);
  pts.push([hw - S.shoulder, belt]);
  if (inBed) {
    pts.push([hw - 0.05, yt], [hw - 0.12, yt], [hw - 0.125, S.bedFloor], [0, S.bedFloor]);
  } else {
    const h = yt - belt, gt = belt + Math.max(0, h - S.rail), xg = hw - S.shoulder - S.tumble * (gt - belt) - (h > S.rail ? 0.012 : 0);
    const xr = xg - S.edge;
    pts.push([xg, gt], [xr, yt - 0.012], [xr * 0.55, yt + S.crown * 0.8], [0, yt + S.crown]);
  }
  return pts;
}
const bowAt = (S, z, x, hw) => { const { sF, sR } = plan(S, z), u = 1 - (x / hw) * (x / hw); return S.bowF * sF * sF * u - S.bowR * sR * sR * u; };

function stationsOf(S, lod) {
  const zs = [S.z0, S.z1], d = S.round || 0.03, AR = lod ? 6 : 8;
  for (let z = S.z0; z < S.z1; z += lod ? 0.8 : 0.5) zs.push(z);
  for (const [z] of S.top) { zs.push(z); if (!lod && S.round) zs.push(z - d * 1.3, z + d * 1.3); }
  for (const w of [...S.win, ...(S.pillars || [])]) zs.push(w[0], w[1]);
  for (const w of [S.screenF, S.screenR, S.bed]) if (w) zs.push(w[0], w[1]);
  S.allAxles.forEach((a, i) => { for (let k = 0; k <= AR; k++) zs.push(a + archR(S, i) * Math.cos(k / AR * Math.PI)); });
  const EN = lod ? 3 : 4;
  for (let k = 0; k < EN; k++) zs.push(S.z1 - S.endF * k / EN, S.z0 + S.endR * k / EN);
  if (S.wrapF) zs.push(S.z1 - S.wrapF[0]);
  if (S.wrapR) zs.push(S.z0 + S.wrapR[0]);
  const out = [];
  for (const z of zs.filter((z) => z >= S.z0 - 1e-6 && z <= S.z1 + 1e-6).sort((a, b) => a - b)) if (!out.length || z - out[out.length - 1] > (lod ? 0.05 : 0.03)) out.push(z);
  out[out.length - 1] = S.z1;
  return out;
}

const _c = new THREE.Color();
class Skin {                                    // triangles sorted into the paint mesh and the trim mesh
  constructor(hollow) { this.paint = new Bake(); this.trim = new Bake(); this.glass = hollow ? new Bake() : this.trim; this.cabin = false; }
  // the same panel seen from inside the car: dark trim, a little inboard
  line(a, b, c, roof) {
    const q = (p) => [p[0] * (roof ? 0.985 : 0.955), p[1] + (roof ? -0.015 : 0.012), p[2]], n = [0, roof ? -1 : 1, 0];
    this.tri(this.trim, roof ? 0x4a4c50 : 0x1d1f22, q(a), q(c), q(b), n, n, n);
  }
  tri(bake, color, a, b, c, na, nb, nc) {
    _c.set(color);
    for (const [p, n] of [[a, na], [b, nb], [c, nc]]) { bake.pos.push(p[0], p[1], p[2]); bake.nor.push(n[0], n[1], n[2]); bake.col.push(_c.r, _c.g, _c.b); }
  }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// what a panel is: [which mesh, colour]
function look(cls, P) {
  switch (cls) {
    case 'paint': return ['paint', P.paint];
    case 'roof': return ['paint', P.roof ?? P.paint];
    case 'accent': return ['paint', P.accent ?? P.paint];
    case 'glass': return ['glass', GLASS];
    case 'tint': return ['trim', GLASS];
    case 'head': return ['trim', HEAD];
    case 'tail': return ['trim', TAIL];
    case 'amber': return ['trim', AMBER];
    case 'chrome': return ['trim', CHROME];
    case 'plate': return ['trim', PLATE];
    case 'grille': return ['trim', 0x0e0f11];
    default: return ['trim', DARK];
  }
}

function shell(S, P, sk, lod) {
  const zs = stationsOf(S, lod), nL = S.lowT.length, K = 2 + nL + 5, N = 2 * K - 1;
  const iBelt = 2 + nL, iGlass = iBelt + 1, iEdge = iBelt + 2;
  // the grid of points
  const G = zs.map((z) => {
    const h = halfRing(S, z), hw = plan(S, z).hw, row = [];
    for (let k = 0; k < N; k++) { const i = k < K ? k : N - 1 - k, s = k < K ? 1 : -1; row.push([s * h[i][0], h[i][1], z + bowAt(S, z, h[i][0], hw)]); }
    row.half = h;
    return row;
  });
  // smooth normals
  const NR = G.map((r) => r.map(() => [0, 0, 0]));
  const faceN = (j, k) => norm(cross(sub(G[j][k + 1], G[j][k]), sub(G[j + 1][k], G[j][k])));
  for (let j = 0; j < zs.length - 1; j++) for (let k = 0; k < N - 1; k++) {
    let n = faceN(j, k);
    if (!(n[0] || n[1] || n[2]) || Number.isNaN(n[0])) n = norm(cross(sub(G[j + 1][k + 1], G[j + 1][k]), sub(G[j + 1][k], G[j][k])));
    for (const [a, b] of [[j, k], [j + 1, k], [j, k + 1], [j + 1, k + 1]]) { NR[a][b][0] += n[0]; NR[a][b][1] += n[1]; NR[a][b][2] += n[2]; }
  }
  for (const r of NR) { for (let c = 0; c < 3; c++) { const s = r[0][c] + r[N - 1][c]; r[0][c] = r[N - 1][c] = s; } for (let k = 0; k < N; k++) r[k] = norm(r[k]); }
  // (the part of the body that is lined inside: from the back of the cabin to the foot of the windscreen)
  const cab0 = S.bed ? S.bed[1] : S.screenR ? S.screenR[0] - 0.12 : S.z0 - 1, cab1 = S.capGlassF ? S.z1 + 1 : S.screenF ? S.screenF[1] + 0.1 : S.z1 + 1;
  // the panels
  for (let j = 0; j < zs.length - 1; j++) {
    const zc = (zs[j] + zs[j + 1]) / 2, hA = G[j].half, hB = G[j + 1].half;
    const inBed = S.bed && zc > S.bed[0] && zc < S.bed[1];
    const glassH = Math.min(hA[iGlass][1] - hA[iBelt][1], hB[iGlass][1] - hB[iBelt][1]);
    for (let k = 0; k < N - 1; k++) {
      const i = k < K - 1 ? k : N - 2 - k;                       // which band of the half section (0 = floor … K-2 = roof middle)
      let cls = 'paint';
      if (i <= 1) cls = 'dark';
      else if (i === 2 && S.cladding) cls = 'dark';
      else if (i < iBelt) {
        cls = 'paint';
        if (S.wrapF && zc > S.z1 - S.wrapF[0] && i === 2 + S.wrapF[1]) cls = 'head';
        if (S.wrapR && zc < S.z0 + S.wrapR[0] && i === 2 + S.wrapR[1]) cls = 'tail';
        if (S.band && i === 2 + S.band[0] && zc > S.band[1] && zc < S.band[2]) cls = 'accent';
      } else if (inBed) cls = i >= iEdge ? 'dark' : 'paint';
      else if (i === iBelt) cls = glassH > 0.1 && inAny(S.win, zc) ? 'glass' : glassH > 0.1 && inAny(S.pillars, zc) ? 'dark' : 'paint';
      else if (i === iGlass) cls = 'paint';
      else cls = S.roofGlass && zc > S.roofGlass[0] && zc < S.roofGlass[1] ? 'tint' : inAny([S.screenF, S.screenR].filter(Boolean), zc) ? 'glass' : S.roofDark && hA[iEdge][1] > S.belt + 0.2 ? 'grille' : 'roof';
      const [mesh, color] = look(cls, P);
      const a = G[j][k], b = G[j + 1][k], c = G[j][k + 1], d = G[j + 1][k + 1];
      if (sk.cabin && mesh !== 'glass' && zc > cab0 && zc < cab1) { sk.line(a, c, b, i > iBelt); sk.line(b, c, d, i > iBelt); }
      if (S.flat) { const n1 = norm(cross(sub(c, a), sub(b, a))), n2 = norm(cross(sub(c, b), sub(d, b))); sk.tri(sk[mesh], color, a, c, b, n1, n1, n1); sk.tri(sk[mesh], color, b, c, d, n2, n2, n2); }
      else { sk.tri(sk[mesh], color, a, c, b, NR[j][k], NR[j][k + 1], NR[j + 1][k]); sk.tri(sk[mesh], color, b, c, d, NR[j + 1][k], NR[j][k + 1], NR[j + 1][k + 1]); }
    }
  }
  // the two end faces, painted in bands
  const NU = 10;                                  // (ten cells across, so lamps, grille and plate have their widths)
  for (const end of [1, -1]) {
    const j = end > 0 ? zs.length - 1 : 0, z = zs[j], h = G[j].half, hw = plan(S, z).hw, bow = end > 0 ? S.bowF : -S.bowR, fn = end > 0 ? S.front : S.rear;
    const capGlass = end > 0 ? S.capGlassF : S.capGlassR;
    const pt = (i, u) => { const x = u * h[i][0]; return [x, h[i][1], z + bow * (1 - (x / hw) * (x / hw))]; };
    const nr = (p) => norm([2 * Math.abs(bow) * p[0] / (hw * hw), 0, end]);
    for (let i = 1; i < iEdge; i++) for (let q = 0; q < NU; q++) {
      const u0 = -1 + 2 * q / NU, u1 = -1 + 2 * (q + 1) / NU, um = (u0 + u1) / 2;
      let cls;
      if (i === 1) cls = 'dark';
      else if (i < iBelt) cls = fn ? fn(i - 2, um) : 'paint';
      else if (i === iBelt) cls = capGlass && h[iGlass][1] - h[iBelt][1] > 0.1 ? 'glass' : 'paint';
      else cls = capGlass ? 'roof' : 'paint';
      const [mesh, color] = look(cls, P);
      const a = pt(i, u0), b = pt(i, u1), c = pt(i + 1, u1), d = pt(i + 1, u0);
      if (sk.cabin && mesh !== 'glass' && (end > 0 ? S.capGlassF : !S.bed && (!S.screenR || S.screenR[0] < S.z0 + 0.3))) { const q = (p) => [p[0], p[1], p[2] - end * 0.02]; if (end > 0) { sk.line(q(a), q(b), q(c)); sk.line(q(a), q(c), q(d)); } else { sk.line(q(a), q(c), q(b)); sk.line(q(a), q(d), q(c)); } }
      if (end > 0) { sk.tri(sk[mesh], color, a, b, c, nr(a), nr(b), nr(c)); sk.tri(sk[mesh], color, a, c, d, nr(a), nr(c), nr(d)); }
      else { sk.tri(sk[mesh], color, a, c, b, nr(a), nr(c), nr(b)); sk.tri(sk[mesh], color, a, d, c, nr(a), nr(d), nr(c)); }
    }
    // the sliver under the crown of the roof
    const [mesh, color] = look(capGlass ? 'roof' : 'paint', P), top = [pt(iEdge, 1), pt(iEdge + 1, 1), pt(iEdge + 2, 1), pt(iEdge + 1, -1), pt(iEdge, -1)];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 4], [2, 3, 4]]) {
      const A = top[a], Bp = top[b], C = top[c];
      if (end > 0) sk.tri(sk[mesh], color, A, Bp, C, nr(A), nr(Bp), nr(C)); else sk.tri(sk[mesh], color, A, C, Bp, nr(A), nr(C), nr(Bp));
    }
  }
  return { zs, G };
}

// ---- helpers for the small parts: where the skin is ----
function sideX(S, z, y) {                       // half-width of the body at height y
  const h = halfRing(S, z);
  for (let i = 2; i < h.length - 3; i++) if (y <= h[i + 1][1]) return lerp(h[i][0], h[i + 1][0], clamp01((y - h[i][1]) / ((h[i + 1][1] - h[i][1]) || 1)));
  return h[h.length - 3][0];
}
// a thin strip lying on the side skin between two heights (door lines, stripes): both sides
function sideStrip(S, sk, mesh, color, zA, zB, y0, y1, off = 0.004, steps = 5) {
  const zs = []; for (let z = zA; z < zB - 0.02; z += 0.14) zs.push(z); zs.push(zB);
  const lipAt = (z) => halfRing(S, z)[2][1] + 0.012;                 // never below the edge of a wheel arch
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i], zb = zs[i + 1], la = lipAt(za), lb = lipAt(zb);
    for (const s of [1, -1]) for (let k = 0; k < steps; k++) {
      const ya0 = Math.max(la, lerp(y0, y1, k / steps)), ya1 = Math.max(la, lerp(y0, y1, (k + 1) / steps)), yb0 = Math.max(lb, lerp(y0, y1, k / steps)), yb1 = Math.max(lb, lerp(y0, y1, (k + 1) / steps));
      if (ya1 - ya0 < 1e-4 && yb1 - yb0 < 1e-4) continue;
      const a = [s * (sideX(S, za, ya0) + off), ya0, za], b = [s * (sideX(S, zb, yb0) + off), yb0, zb], c = [s * (sideX(S, za, ya1) + off), ya1, za], d = [s * (sideX(S, zb, yb1) + off), yb1, zb];
      const n = [s, 0.12, 0];
      if (s > 0) { sk.tri(sk[mesh], color, a, c, b, n, n, n); sk.tri(sk[mesh], color, b, c, d, n, n, n); } else { sk.tri(sk[mesh], color, a, b, c, n, n, n); sk.tri(sk[mesh], color, b, d, c, n, n, n); }
    }
  }
}
// a strip lying on the top skin (stripes over the bonnet and roof) between x0 and x1
function topStrip(S, sk, mesh, color, x0, x1, zA, zB, off = 0.006) {
  const yAt = (z, x) => { const h = halfRing(S, z), n = h.length, e = h[n - 3], c = h[n - 2], m = h[n - 1], ax = Math.abs(x); return (ax > c[0] ? lerp(c[1], e[1], clamp01((ax - c[0]) / ((e[0] - c[0]) || 1))) : lerp(m[1], c[1], ax / (c[0] || 1))) + off; };
  const zs = []; for (let z = zA; z < zB - 0.01; z += 0.12) zs.push(z); zs.push(zB);
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i], zb = zs[i + 1], hwA = plan(S, za).hw, hwB = plan(S, zb).hw;
    const a = [x0, yAt(za, x0), za + bowAt(S, za, x0, hwA)], b = [x1, yAt(za, x1), za + bowAt(S, za, x1, hwA)], c = [x0, yAt(zb, x0), zb + bowAt(S, zb, x0, hwB)], d = [x1, yAt(zb, x1), zb + bowAt(S, zb, x1, hwB)];
    const n = norm(cross(sub(c, a), sub(b, a)));
    sk.tri(sk[mesh], color, a, c, b, n, n, n); sk.tri(sk[mesh], color, b, c, d, n, n, n);
  }
}

// ---- wheels: a unit wheel (radius 1, width 1): a tyre with a real sidewall, a rim with a lip and a well, a brake
// disc and caliper behind the spokes, and the rim design of the real car ----
const WHEELS = {
  alloy: { rim: 0.66, n: 5, twin: 0.3, sw: 0.075, col: 0xc4c7cc, cap: 0xc9ccd2 },                      // five twin spokes (Explorer)
  ten: { rim: 0.67, n: 10, sw: 0.065, col: 0xb9bcc2, cap: 0x2a2c30 },                                  // ten thin spokes (Camry)
  sport: { rim: 0.75, n: 5, twin: 0.34, sw: 0.07, col: 0xb8bbc0, cap: 0xf2c300, caliper: 0xc8161c },   // Rosso Racing star, yellow cap, red calipers
  pony: { rim: 0.73, n: 5, sw: 0.16, col: 0x26282c, cap: 0x26282c, caliper: 0xc8161c },                // Mustang: five broad dark spokes
  aero: { rim: 0.7, cover: 0x3b3e44, blades: 5, cap: 0x9a9da2 },                                       // Model 3 aero cover
  disc: { rim: 0.7, cover: 0x3b3e44, blades: 5, cap: 0x9a9da2 },
  cab: { rim: 0.74, cover: 0xb9bcc0, blades: 7, cap: 0x2a2c30 },                                       // Cybercab: a bright smooth aero cover
  turbine: { rim: 0.77, n: 14, sw: 0.05, col: 0x2a2c31, cap: 0x2a2c31, caliper: 0xc8161c },            // Roadster
  cyber: { rim: 0.63, cover: 0x1d1f23, blades: 7, cap: 0x3b3e44 },                                     // Cybertruck's black covers
  six: { rim: 0.62, n: 6, sw: 0.18, col: 0xc9ccd2, cap: 0xc9ccd2 },                                    // F-150: six broad bright spokes
  steel: { rim: 0.6, disc: 0xb4b7bc, holes: 8, cap: 0x8d9096 },                                        // van: pressed steel
  cop: { rim: 0.6, disc: 0x1d1f23, holes: 8, cap: 0xc9ccd2 },                                          // black steel, bright centre cap
  porsche: { rim: 0.76, n: 5, twin: 0.26, sw: 0.055, col: 0xc6c9ce, cap: 0x17181b, caliper: 0xc8161c },          // Porsche: five split spokes, red calipers
  porscheGT: { rim: 0.78, n: 10, sw: 0.05, col: 0x2a2c31, cap: 0x17181b, caliper: 0xf2c300 },                // GT and 918: dark ten-spoke, yellow ceramic-brake calipers
  lambo: { rim: 0.78, n: 5, twin: 0.36, sw: 0.07, col: 0x2a2c31, cap: 0xd8b54a, caliper: 0xf2c300 },                // Lamborghini: dark Y-spokes, gold centre, yellow calipers
  mclaren: { rim: 0.77, n: 10, sw: 0.05, col: 0xb8bbc0, cap: 0x17181b, caliper: 0xff8000 },                   // Papaya Racing: ten thin spokes, papaya calipers
  truck: { rim: 0.56, disc: 0xf0f0ea, holes: 6, cap: 0x8d9096, nuts: 8, hub: 0.2 },
  bus: { rim: 0.56, disc: 0xc4c7cc, holes: 8, cap: 0x8d9096, nuts: 10, hub: 0.16 },
};
const _wheelGeo = new Map();
function wheelGeometry(style, side, lod = 0) {
  const key = style + side + lod;
  if (_wheelGeo.has(key)) return _wheelGeo.get(key);
  const W = WHEELS[style] || WHEELS.alloy, R = W.rim;
  const b = new Bake(), SEG = lod ? 10 : 22, rot = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), o = side;
  const lathe = (pts, color) => b.add(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), SEG), color, rot);
  // a face is written for the +x side from the rim inward (so it faces out), and mirrored for the other side
  const mir = (pts) => pts.map(([r, x]) => [r, -x]).reverse();
  const face = (pts, color) => lathe(o > 0 ? pts : mir(pts), color);
  const back = (pts, color) => lathe(o > 0 ? mir(pts) : pts, color);
  // the tyre: bead, sidewall, shoulder, tread
  lathe(lod ? [[R, -0.47], [0.9, -0.5], [1, -0.3], [1, 0.3], [0.9, 0.5], [R, 0.47]]
    : [[R, -0.47], [R + 0.04, -0.5], [0.88, -0.5], [0.965, -0.45], [1, -0.32], [1, 0.32], [0.965, 0.45], [0.88, 0.5], [R + 0.04, 0.5], [R, 0.47]], RUBBER);
  const D0 = 0.1;                                                    // how deep the well is
  face([[R, 0.47], [R - 0.035, 0.45], [R - 0.06, 0.32]], W.lip ?? (W.disc ?? W.cover ?? CHROME));     // the rim's lip
  if (!lod) back([[R, 0.47], [R - 0.1, 0.3], [0, 0.3]], 0x141517);  // the inner face
  const boxAt = (a, rc, x, bw, bl, bt, color, twist = 0) => b.add(new THREE.BoxGeometry(bt, bw, bl), color, new THREE.Matrix4().makeRotationX(a + twist).setPosition(o * x, -Math.sin(a) * rc, Math.cos(a) * rc));
  if (W.n) {                                                         // spokes over a dark well with the brake behind them
    face([[R - 0.06, 0.32], [R - 0.08, D0], [0, D0]], 0x101113);
    if (!lod) {
      face([[R * 0.74, D0 + 0.05], [R * 0.3, D0 + 0.05]], 0x8d9096);                                       // brake disc
      boxAt(0.9, R * 0.56, D0 + 0.11, R * 0.42, R * 0.26, 0.1, W.caliper ?? 0x3a3d42);                      // caliper
    }
    const len = R - 0.2, rc = 0.12 + len / 2;
    for (let k = 0; k < W.n; k++) {
      const a = k / W.n * Math.PI * 2;
      if (W.twin && !lod) { boxAt(a - W.twin / 2, rc, 0.33, W.sw, len, 0.07, W.col, W.twin * 0.32); boxAt(a + W.twin / 2, rc, 0.33, W.sw, len, 0.07, W.col, -W.twin * 0.32); }
      else if (!lod || W.n <= 6 || k % 2 === 0) boxAt(a, rc, 0.33, W.twin ? W.sw * 2.2 : lod && W.n > 6 ? W.sw * 1.6 : W.sw, len, 0.07, W.col);
    }
    if (lod) face([[0.2, 0.3], [0, 0.42]], W.cap); else { face([[0.2, 0.26], [0.2, 0.37], [0.13, 0.42], [0, 0.42]], W.col); face([[0.1, 0.42], [0.08, 0.45], [0, 0.45]], W.cap); }
  } else if (W.cover) {                                              // a smooth cover with swept slots
    face([[R - 0.06, 0.32], [R - 0.1, 0.4], [0.16, 0.43], [0, 0.43]], W.cover);
    if (!lod) for (let k = 0; k < W.blades; k++) { const a = k / W.blades * Math.PI * 2; boxAt(a, R * 0.56, 0.412, 0.05, R * 0.5, 0.03, 0x0c0d0f, 0.5); }
    if (!lod) face([[0.12, 0.43], [0.1, 0.46], [0, 0.46]], W.cap);
  } else {                                                           // pressed steel: a dished disc with holes, a hub, nuts
    const hub = 0.4 + (W.hub ?? 0.04);
    face([[R - 0.06, 0.32], [R - 0.12, 0.36], [0.3, 0.4], [0.24, 0.4], [0.22, hub], [0, hub]], W.disc);
    if (!lod) {
      for (let k = 0; k < W.holes; k++) { const a = (k + 0.5) / W.holes * Math.PI * 2; boxAt(a, 0.42, 0.37, 0.085, 0.085, 0.03, 0x0c0d0f); }
      for (let k = 0; k < (W.nuts ?? 5); k++) { const a = k / (W.nuts ?? 5) * Math.PI * 2; boxAt(a, 0.3, 0.41, 0.045, 0.045, 0.04, 0x70747a); }
    }
    if (!lod) face([[0.12, hub], [0.1, hub + 0.03], [0, hub + 0.03]], W.cap);
  }
  const g = b.geometry();
  _wheelGeo.set(key, g);
  return g;
}
// where the wheels go: [x, radius, z, width, side]
function wheelSpots(S) {
  const out = [];
  S.axles.forEach((z, i) => { const hw = plan(S, z).hw * 0.972, w = S.wws ? S.wws[i] : S.ww; for (const s of [1, -1]) out.push([s * (hw - w / 2 - 0.015), wrAt(S, i), z, w, s]); });
  for (const z of S.rearAxles || []) for (const s of [1, -1]) {
    const x = (S.boxW ?? S.W) / 2 - S.ww / 2 - 0.03;
    out.push([s * x, S.wr, z, S.ww, s]);
    if (S.dual) out.push([s * (x - S.ww - 0.04), S.wr, z, S.ww, s]);
  }
  return out;
}

// ---- painting on the two end faces: lamps, grilles, badges, plates, lettering ----
// Everything is laid a few millimetres proud of the face and follows its bow. x in metres from the middle.
function faceTools(S, sk, end, lod) {
  const zE = end > 0 ? S.z1 : S.z0, hwE = plan(S, zE).hw, bow = end > 0 ? S.bowF : -S.bowR, nrm = [0, 0, end];
  const zAt = (x, off) => zE + bow * (1 - (x / hwE) * (x / hwE)) + end * off;
  const quad = (bake, color, A, B, C, D) => {
    if (end > 0) { sk.tri(bake, color, A, B, C, nrm, nrm, nrm); sk.tri(bake, color, A, C, D, nrm, nrm, nrm); }
    else { sk.tri(bake, color, A, C, B, nrm, nrm, nrm); sk.tri(bake, color, A, D, C, nrm, nrm, nrm); }
  };
  const T = {
    hw: hwE, end, z: zE,
    // a band from x0 to x1 (x0 < x1): a = [bottom, top] at x0, b = [bottom, top] at x1
    strip(mesh, color, x0, x1, a, b = a, off = 0.008) {
      const n = Math.max(1, Math.ceil((x1 - x0) / (lod ? 0.6 : 0.17)));
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, xa = lerp(x0, x1, t0), xb = lerp(x0, x1, t1);
        quad(sk[mesh], color, [xa, lerp(a[0], b[0], t0), zAt(xa, off)], [xb, lerp(a[0], b[0], t1), zAt(xb, off)], [xb, lerp(a[1], b[1], t1), zAt(xb, off)], [xa, lerp(a[1], b[1], t0), zAt(xa, off)]);
      }
    },
    sym(mesh, color, x0, x1, a, b = a, off) { T.strip(mesh, color, x0, x1, a, b, off); T.strip(mesh, color, -x1, -x0, b, a, off); },
    // a headlamp each side: a bright reflector behind a clear lens, a line of white light along its top, two dark projectors
    lamp(x0, x1, a, b = a) {
      T.sym('trim', 0x9a9da2, x0, x1, a, b, 0.008);
      T.sym('trim', HEAD, x0, x1, [lerp(a[0], a[1], 0.68), a[1]], [lerp(b[0], b[1], 0.68), b[1]], 0.011);
      if (!lod) for (const u of [0.3, 0.68]) for (const sg of [1, -1]) { const x = lerp(x0, x1, u), y0 = lerp(a[0], b[0], u), y1 = lerp(a[1], b[1], u), r = Math.min((y1 - y0) * 0.3, (x1 - x0) * 0.2); T.oval('trim', 0x33363b, sg * x, y0 + (y1 - y0) * 0.34, r, r, 0.012); }
    },
    rect(mesh, color, x, y, w, h, off) { T.strip(mesh, color, x - w / 2, x + w / 2, [y - h / 2, y + h / 2], undefined, off); },
    oval(mesh, color, x, y, rx, ry = rx, off = 0.01) {
      const seg = lod ? 6 : 12, c = [x, y, zAt(x, off)];
      for (let k = 0; k < seg; k++) {
        const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2;
        const p0 = [x + Math.cos(a0) * rx, y + Math.sin(a0) * ry, zAt(x + Math.cos(a0) * rx, off)], p1 = [x + Math.cos(a1) * rx, y + Math.sin(a1) * ry, zAt(x + Math.cos(a1) * rx, off)];
        if (end > 0) sk.tri(sk[mesh], color, c, p0, p1, nrm, nrm, nrm); else sk.tri(sk[mesh], color, c, p1, p0, nrm, nrm, nrm);
      }
    },
    // lettering in 5 x 7 dots, h high, centred on x
    text(str, x, y, h, color, off = 0.013, mesh = 'trim') {
      const px = h / 7, R = pixRuns(str), w = R.w * px;
      for (const [c0, c1, r] of R.list) {
        const xa = x + end * (c0 * px - w / 2), xb = x + end * (c1 * px - w / 2);
        T.strip(mesh, color, Math.min(xa, xb), Math.max(xa, xb), [y + h / 2 - (r + 1) * px, y + h / 2 - r * px], undefined, off);
      }
    },
    plate(x, y, str) {
      T.rect('trim', PLATE, x, y, 0.31, 0.155, 0.011);
      if (lod) T.rect('trim', 0x3a3d42, x, y, 0.22, 0.05, 0.014); else T.text(str, x, y - 0.004, 0.05, 0x1b1d22, 0.015);
    },
    // n thin bars across a grille
    bars(color, x0, x1, y0, y1, n, th = 0.012, off = 0.012) { if (!lod) for (let k = 0; k < n; k++) { const y = y0 + (y1 - y0) * (k + 0.5) / n; T.strip('trim', color, x0, x1, [y - th, y + th], undefined, off); } },
  };
  return T;
}
// lettering on both sides of the body, reading the right way round on each
function sideText(S, sk, str, zc, yc, h, color, mesh = 'trim', off = 0.013, sides = [1, -1]) {
  const px = h / 7, R = pixRuns(str), w = R.w * px;
  for (const s of sides) for (const [c0, c1, r] of R.list) {
    const zA = zc - s * (c0 * px - w / 2), zB = zc - s * (c1 * px - w / 2), y0 = yc + h / 2 - (r + 1) * px, y1 = y0 + px;
    const xa = s * (sideX(S, zA, yc) + off), xb = s * (sideX(S, zB, yc) + off), n = [s, 0, 0];
    const A = [xa, y0, zA], B = [xb, y0, zB], C = [xb, y1, zB], D = [xa, y1, zA];
    sk.tri(sk[mesh], color, A, B, C, n, n, n); sk.tri(sk[mesh], color, A, C, D, n, n, n);
  }
}
// a number plate's letters, the same every time for the same car
function plateOf(S, P) {
  if (S.kit === 'coupe') return 'JACK 16';
  let h = (P.paint ^ (S.name.length * 2654435761)) >>> 0; const A = 'BCDFGHJKLMNPRSTVWXYZ';
  const L = () => { h = (h * 1103515245 + 12345) >>> 0; return A[(h >>> 16) % A.length]; }, N = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 16) % 10; };
  return L() + L() + L() + ' ' + N() + N() + N();
}

// ---- the inside: floor, dashboard, wheel, seats (only for a car you can walk up to) ----
function cabin(S, sk) {
  const t = sk.trim, fl = S.clear + 0.08, hwC = S.W / 2 - 0.16, SEAT = S.kit === 'super' ? 0x8a2a1c : S.kit === 'electric' || S.kit === 'roadster' || S.kit === 'angular' ? 0xdcdad2 : 0x34363b, DASH = 0x1d1f23;
  if (S.kit === 'bus') {                                       // rows of seats each side of an aisle, the driver's seat and wheel
    for (let z = -4.6; z < 3.4; z += 0.85) for (const x of [-0.78, 0.78]) { if (x < 0 && ((z > -0.4 && z < 1.2) || z > 3.4)) continue; t.box(0.8, 0.1, 0.42, 0x2d5fa8, x, 1.0, z); t.box(0.8, 0.5, 0.07, 0x2d5fa8, x, 1.3, z - 0.22); }
    t.box(S.W - 0.2, 0.05, S.L - 0.8, 0x3a3d42, 0, 0.52, 0);
    t.box(0.5, 0.12, 0.46, 0x202226, 0.75, 1.12, 4.2); t.box(0.5, 0.6, 0.08, 0x202226, 0.75, 1.45, 3.95);
    t.add(new THREE.TorusGeometry(0.24, 0.022, 6, 16), 0x0c0d0f, new THREE.Matrix4().makeRotationX(-0.6).setPosition(0.75, 1.45, 4.78));
    t.box(S.W - 0.3, 0.5, 0.3, DASH, 0, 1.0, 5.1);
    for (let z = -4.2; z < 4.4; z += 1.4) for (const x of [-0.42, 0.42]) t.rod([x, 0.55, z], [x, 2.75, z], 0.016, 0xe0c020, 5);
    return;
  }
  const zD = S.capGlassF ? S.z1 - 0.3 : S.screenF[1] - 0.05, yD = Math.min(S.belt, topY(S, zD) - 0.05);            // the base of the windscreen
  t.box(hwC * 2, 0.04, (zD + 0.2) - (S.z0 + 0.5), 0x17181b, 0, fl, (zD + 0.2 + S.z0 + 0.5) / 2);                   // floor
  t.box(hwC * 2 + 0.1, yD - fl, 0.04, 0x101113, 0, (yD + fl) / 2, zD + 0.02);                                      // bulkhead
  t.box(hwC * 2 + 0.06, 0.2, 0.46, DASH, 0, yD - 0.1, zD - 0.2); t.box(hwC * 2, 0.18, 0.2, DASH, 0, yD - 0.28, zD - 0.4);   // dashboard
  if (S.flush && S.kit !== 'super') t.box(0.4, 0.25, 0.02, 0x23405a, 0, yD + 0.02, zD - 0.46, -0.2);              // the big screen
  else t.box(0.36, 0.1, 0.06, 0x101113, S.seat.x, yD + 0.03, zD - 0.3);                                            // instrument hood
  if (!S.noWheel) {
    t.add(new THREE.TorusGeometry(0.175, 0.02, 6, 16), 0x0c0d0f, new THREE.Matrix4().makeRotationX(-0.42).setPosition(S.seat.x, yD - 0.06, zD - 0.52));
    t.rod([S.seat.x, yD - 0.06, zD - 0.52], [S.seat.x, yD - 0.16, zD - 0.3], 0.025, 0x0c0d0f, 5);
  }
  t.box(0.24, 0.2, 1.0, DASH, 0, fl + 0.16, S.seat.z + 0.05);                                                       // the tunnel between the seats
  if ((S.screenR && S.screenR[0] > S.z0 + 0.3) || S.bed) { const zB = S.bed ? S.bed[1] + 0.03 : S.screenR[0] - 0.1, yB = Math.min(S.belt, topY(S, zB) - 0.04); t.box(hwC * 2 + 0.1, yB - fl, 0.04, 0x101113, 0, (yB + fl) / 2, zB); if (!S.bed) t.box(hwC * 2 + 0.1, 0.03, 0.5, 0x202226, 0, yB - 0.02, zB + 0.25); }
  const rows = S.rows ?? 1, pitch = S.kit === 'suv' || S.kit === 'pickup' || S.kit === 'angular' ? 0.98 : 0.9;
  for (let r = 0; r < rows; r++) {
    const z = S.seat.z - r * pitch, top = Math.min(S.seat.y + 0.78, topY(S, z - 0.3) - 0.13), bh = top - 0.17 - S.seat.y;
    if (r === 0) for (const s of [1, -1]) {
      t.box(0.5, 0.14, 0.5, SEAT, s * S.seat.x, S.seat.y - 0.08, z + 0.02); t.box(0.48, bh, 0.12, SEAT, s * S.seat.x, S.seat.y + bh / 2 - 0.02, z - 0.27, -0.16);
      t.box(0.26, 0.16, 0.1, SEAT, s * S.seat.x, top - 0.08, z - 0.36);
    } else {
      t.box(hwC * 2 - 0.1, 0.14, 0.5, SEAT, 0, S.seat.y - 0.06, z + 0.02); t.box(hwC * 2 - 0.1, bh, 0.12, SEAT, 0, S.seat.y + bh / 2, z - 0.27, -0.2);
      for (const s of [1, -1]) t.box(0.24, 0.14, 0.09, SEAT, s * S.seat.x, top - 0.07, z - 0.37);
    }
  }
  if (S.kit === 'van' || S.kit === 'truck') t.box(hwC * 2 + 0.1, topY(S, S.seat.z - 0.6) - fl - 0.1, 0.04, 0xb4b7bc, 0, (topY(S, S.seat.z - 0.6) + fl) / 2 - 0.05, Math.max(S.z0 + 0.1, S.seat.z - 0.6));   // the wall behind the seats
  if (S.kit === 'taxi') t.box(hwC * 2, 0.5, 0.03, 0x4a5560, 0, S.seat.y + 0.45, S.seat.z - 0.42);                  // the partition
}

// ---- the small parts and the two faces of each real car ----
function details(S, P, sk, lod) {
  const t = sk.trim, p = sk.paint, hwAt = (z) => plan(S, z).hw;
  const F = faceTools(S, sk, 1, lod), R = faceTools(S, sk, -1, lod);
  const yFB = S.clear + S.liftF, yFT = topY(S, S.z1), yRB = S.clear + S.liftR, yRT = topY(S, S.z0);
  const K = {
    S, P, sk, lod, t, p, g: sk.glass, F, R, hwAt, plate: plateOf(S, P),
    fy: (f) => yFB + (yFT - yFB) * f, ry: (f) => yRB + (yRT - yRB) * f,
    side: (mesh, color, zA, zB, y0, y1, off = 0.008, steps = 2) => sideStrip(S, sk, mesh, color, zA, zB, y0, y1, off, steps),
    top: (mesh, color, x0, x1, zA, zB, off) => topStrip(S, sk, mesh, color, x0, x1, zA, zB, off),
    text: (str, zc, yc, h, color, mesh, off, sides) => sideText(S, sk, str, zc, yc, h, color, mesh, off, sides),
    // a lamp that wraps round the corner onto the side
    wrap: (end, color, len, y0, y1) => (end > 0 ? (sideStrip(S, sk, 'trim', color === HEAD ? 0x9a9da2 : color, S.z1 - len, S.z1 - 0.005, y0, y1, 0.008, 2), color === HEAD && sideStrip(S, sk, 'trim', HEAD, S.z1 - len, S.z1 - 0.005, lerp(y0, y1, 0.68), y1, 0.011, 1)) : sideStrip(S, sk, 'trim', color, S.z0 + 0.005, S.z0 + len, y0, y1, 0.008, 2)),
  };
  const sillY = S.clear + 0.06, BLACK = 0x0c0d0f;
  // door lines and handles
  for (const z of S.doors) sideStrip(S, sk, 'trim', BLACK, z - 0.007, z + 0.007, sillY, Math.min(S.belt, topY(S, z) - 0.04) - 0.01);
  for (let i = 0; i + 1 < S.doors.length; i++) {
    const z = S.doors[i] + 0.16, y = S.belt - 0.1;
    if (S.kit === 'bus' || S.kit === 'angular') continue;
    if (S.flush) sideStrip(S, sk, 'trim', S.kit === 'super' ? BLACK : CHROME, z - 0.08, z + 0.08, y - 0.012, y + 0.012, 0.006, 1);
    else for (const s of [1, -1]) t.box(0.03, 0.028, 0.16, S.kit === 'van' || S.kit === 'truck' ? BLACK : CHROME, s * (sideX(S, z, y) + 0.008), y, z);
  }
  // the bright (or black) strip under the side windows
  if (S.win.length && S.kit !== 'bus' && S.kit !== 'angular' && S.kit !== 'truck' && !lod) {
    const a = Math.min(...S.win.map((w) => w[0])), b = Math.max(...S.win.map((w) => w[1]));
    sideStrip(S, sk, 'trim', S.flush || S.kit === 'coupe' || S.kit === 'police' || S.kit === 'van' ? BLACK : CHROME, a, b, S.belt - 0.016, S.belt + 0.004, 0.006, 1);
  }
  // mirrors
  if (S.mirror != null) { const z = S.mirror, y = Math.min(S.belt, topY(S, z) - 0.04) + 0.07; for (const s of [1, -1]) { const x = sideX(S, z, y - 0.07); const big = S.kit === 'pickup' || S.kit === 'van' || S.kit === 'suv' ? 1.3 : 1; p.box(0.17 * big, 0.1 * big, 0.07, P.paint, s * (x + 0.1 * big), y, z, 0, s * 0.12, 0); t.box(0.012, 0.085 * big, 0.15 * big, GLASS, s * (x + 0.1 * big), y, z - 0.04, 0, s * 0.12 + Math.PI / 2, 0); t.box(0.08, 0.03, 0.05, DARK, s * (x + 0.02), y - 0.035, z); } }
  // wipers on a sloped windscreen
  if (S.screenF && !S.capGlassF && S.name !== 'angular') { const z = S.screenF[1] - 0.06, y = topY(S, z) + 0.035; for (const x of [-0.42, 0.18]) t.box(0.5, 0.012, 0.02, BLACK, x, y, z, 0, 0.12, 0); }
  // side marker lamps: amber at the front corner, red at the back
  if (!lod && S.kit !== 'bus' && S.kit !== 'truck') { const y = S.clear + (S.belt - S.clear) * 0.52; sideStrip(S, sk, 'trim', AMBER, S.z1 - 0.62, S.z1 - 0.5, y, y + 0.035, 0.007, 1); if (!S.bed) sideStrip(S, sk, 'trim', 0x8a1016, S.z0 + 0.42, S.z0 + 0.54, y, y + 0.035, 0.007, 1); }
  if (P.stripe != null && S.doors.length > 1) sideStrip(S, sk, 'paint', P.stripe, Math.min(...S.doors) + 0.02, Math.max(...S.doors) - 0.02, S.belt - 0.24, S.belt - 0.13, 0.009, 2);
  (KITS[S.kit] || KITS.sedan)(K);
  if (sk.cabin) cabin(S, sk);
}
const pipe = (K, x, y, r = 0.035) => { const z = K.S.z0 + 0.06; K.t.rod([x, y, z + 0.25], [x, y, z - 0.06], r, CHROME, 8); K.t.rod([x, y, z - 0.03], [x, y, z - 0.065], r * 0.72, 0x050506, 8); };
const BLK = 0x0c0d0f, GRILLE = 0x0e0f11, GREY = 0x3a3d42, WHITE = 0xf0f0ea, FORD_BLUE = 0x1c3f94;

// Toyota Camry: a broad lower grille with bars, slim lamps swept up to the corners, wide tail lamps joined by a bright bar
function kitSedan(K) {
  const { S, F, R, fy, ry, t } = K, w = F.hw, v = R.hw;
  F.strip('trim', GRILLE, -0.66 * w, 0.66 * w, [fy(0.08), fy(0.56)], undefined, 0.006); F.sym('trim', GRILLE, 0.66 * w, 0.8 * w, [fy(0.08), fy(0.56)], [fy(0.14), fy(0.4)], 0.006);
  F.bars(GREY, -0.64 * w, 0.64 * w, fy(0.1), fy(0.54), 5);
  F.strip('trim', GRILLE, -0.36 * w, 0.36 * w, [fy(0.68), fy(0.86)]); F.oval('trim', CHROME, 0, fy(0.77), 0.07, 0.045, 0.012); F.oval('trim', GRILLE, 0, fy(0.77), 0.045, 0.025, 0.014);
  F.lamp(0.38 * w, 0.99 * w, [fy(0.68), fy(0.86)], [fy(0.74), fy(0.98)]); K.wrap(1, HEAD, 0.36, fy(0.76), fy(0.98));
  F.sym('trim', AMBER, 0.86 * w, 0.99 * w, [fy(0.6), fy(0.66)], [fy(0.64), fy(0.72)]);
  F.plate(0, fy(0.3), K.plate);
  // rear
  R.sym('trim', TAIL, 0.4 * v, 0.99 * v, [ry(0.7), ry(0.9)], [ry(0.68), ry(0.92)]); K.wrap(-1, TAIL, 0.4, ry(0.68), ry(0.92));
  R.sym('trim', WHITE, 0.44 * v, 0.6 * v, [ry(0.72), ry(0.77)]);
  R.strip('trim', CHROME, -0.4 * v, 0.4 * v, [ry(0.8), ry(0.84)]); R.oval('trim', CHROME, 0, ry(0.9), 0.06, 0.04);
  R.plate(0, ry(0.56), K.plate);
  R.strip('trim', GRILLE, -0.72 * v, 0.72 * v, [ry(0.02), ry(0.2)], undefined, 0.006); R.sym('trim', 0x8a1016, 0.76 * v, 0.94 * v, [ry(0.24), ry(0.29)]);
  if (!K.lod) R.text(S.kit === 'sedan' ? 'CAMRY' : 'LE', -0.62 * v, ry(0.6), 0.035, CHROME);
  pipe(K, 0.5, S.clear + 0.05);
  t.box(0.05, 0.035, 0.16, BLK, 0, S.H + 0.03, -0.75, 0.2);                                             // the aerial fin
}
function kitTaxi(K) {
  const { S, t, p, sk } = K;
  kitSedan(K);
  p.box(0.6, 0.17, 0.2, 0xf6f2e0, 0, S.H + 0.105, -0.3); t.box(0.3, 0.03, 0.12, DARK, 0, S.H + 0.02, -0.3);        // the roof light
  for (const end of [1, -1]) for (const [c0, c1, r] of pixRuns('TAXI').list) { const px = 0.016, w = pixRuns('TAXI').w * px; t.box(Math.abs(c1 - c0) * px, px, 0.004, BLK, end * ((c0 + c1) / 2 * px - w / 2), S.H + 0.105 + 0.056 - (r + 0.5) * px, -0.3 + end * 0.101); }
  K.text('NYC TAXI', (S.doors[1] + S.doors[2]) / 2, 0.62, 0.11, 0x16181b);
  K.text('T', (S.doors[0] + S.doors[1]) / 2, 0.62, 0.2, 0x16181b);
  for (let k = 0; k < 14; k++) { const z = S.doors[0] + 0.03 + k * (S.doors[2] - S.doors[0] - 0.06) / 14, dz = (S.doors[2] - S.doors[0] - 0.06) / 14; if (!K.lod || k % 2 === 0) sideStrip(S, sk, 'trim', 0x16181b, z, z + dz / 2, 0.38, 0.43, 0.009, 1); if (!K.lod) sideStrip(S, sk, 'trim', 0x16181b, z + dz / 2, z + dz, 0.43, 0.48, 0.009, 1); }
  t.box(S.W * 0.84, 0.1, 0.07, DARK, 0, 0.42, S.z1 + 0.1); t.box(S.W * 0.84, 0.1, 0.07, DARK, 0, 0.44, S.z0 - 0.07);   // rubber bumper guards
}
function kitPolice(K) {
  const { S, P, t, sk } = K;
  kitSedan(K);
  t.box(1.14, 0.045, 0.3, DARK, 0, S.H + 0.045, -0.25);                                                 // light bar: red, white, blue
  t.box(0.48, 0.1, 0.24, 0xc8161c, -0.31, S.H + 0.115, -0.25); t.box(0.48, 0.1, 0.24, 0x1f55c8, 0.31, S.H + 0.115, -0.25); t.box(0.12, 0.1, 0.24, 0xe9eef2, 0, S.H + 0.115, -0.25);
  sideStrip(S, sk, 'paint', 0xf2f2ee, S.doors[0] + 0.02, S.doors[2] - 0.02, S.clear + 0.08, S.belt - 0.03, 0.009, 6);
  K.text('POLICE', (S.doors[0] + S.doors[2]) / 2, 0.64, 0.17, 0x1a2744, 'trim', 0.014);
  K.text('16', S.z1 - 1.25, 0.68, 0.12, 0xf0f0ea);
  K.text('911', S.z0 + 0.72, 0.74, 0.07, 0xf0f0ea);
  K.F.text('POLICE', 0, K.fy(0.44), 0.055, 0xf0f0ea, 0.03);
  for (const s of [1, -1]) t.box(0.05, 0.4, 0.05, DARK, s * 0.44, 0.52, S.z1 + 0.11); t.box(1.0, 0.05, 0.05, DARK, 0, 0.68, S.z1 + 0.12); t.box(1.0, 0.05, 0.05, DARK, 0, 0.42, S.z1 + 0.12);   // push bar
  for (const s of [1, -1]) { t.rod([s * (S.W / 2 - 0.1), 1.02, 0.98], [s * (S.W / 2 + 0.04), 1.1, 1.0], 0.012, CHROME, 5); t.rod([s * (S.W / 2 + 0.04), 1.1, 0.94], [s * (S.W / 2 + 0.04), 1.1, 1.06], 0.055, CHROME, 10); }   // spot lamps
  if (P.accent != null) K.text('SHERIFF', 0, 0.6, 0.1, P.accent);
}
// Ford Mustang GT: the wide six-sided grille, narrow lamps, three bars of tail lamp each side, twin stripes
function kitCoupe(K) {
  const { S, P, F, R, fy, ry, t, sk } = K, w = F.hw, v = R.hw, acc = P.accent ?? 0xf2efe6;
  F.strip('trim', GRILLE, -0.5 * w, 0.5 * w, [fy(0.36), fy(0.9)], undefined, 0.006); F.sym('trim', GRILLE, 0.5 * w, 0.66 * w, [fy(0.36), fy(0.9)], [fy(0.52), fy(0.86)], 0.006);
  F.bars(0x1d1f23, -0.5 * w, 0.5 * w, fy(0.4), fy(0.86), 6, 0.008);
  F.rect('trim', CHROME, 0, fy(0.64), 0.16, 0.05, 0.014); F.rect('trim', CHROME, 0.03, fy(0.67), 0.07, 0.05, 0.014);          // the pony
  F.lamp(0.68 * w, 0.99 * w, [fy(0.66), fy(0.86)], [fy(0.74), fy(0.98)]); K.wrap(1, HEAD, 0.3, fy(0.78), fy(0.98));
  F.strip('trim', GRILLE, -0.46 * w, 0.46 * w, [fy(0.04), fy(0.26)], undefined, 0.006); F.sym('trim', GRILLE, 0.6 * w, 0.92 * w, [fy(0.08), fy(0.3)], [fy(0.16), fy(0.34)], 0.006);
  F.sym('trim', HEAD, 0.66 * w, 0.84 * w, [fy(0.2), fy(0.25)]);
  F.plate(0, fy(0.15), K.plate);
  R.strip('trim', GRILLE, -0.99 * v, 0.99 * v, [ry(0.62), ry(0.9)], undefined, 0.006);
  for (const u of [0.56, 0.71, 0.86]) R.sym('trim', TAIL, (u - 0.055) * v, (u + 0.055) * v, [ry(0.65), ry(0.87)], undefined, 0.01);
  R.oval('trim', CHROME, 0, ry(0.76), 0.075, 0.075, 0.01); R.oval('trim', 0x1d1f23, 0, ry(0.76), 0.055, 0.055, 0.013); if (!K.lod) R.text('GT', 0, ry(0.76), 0.05, CHROME, 0.016);
  R.plate(0, ry(0.38), K.plate);
  R.strip('trim', GRILLE, -0.8 * v, 0.8 * v, [ry(0.0), ry(0.2)], undefined, 0.006);
  for (const x of [-0.56, -0.44, 0.44, 0.56]) pipe(K, x, S.clear + 0.07, 0.045);
  for (const x of [-0.42, 0.14]) for (const [a, b] of [[S.z0 + 0.08, S.screenR[0] - 0.04], [S.screenR[1] + 0.04, S.screenF[0] - 0.04], [S.screenF[1] + 0.04, S.z1 - 0.12]]) topStrip(S, sk, 'paint', acc, x, x + 0.28, a, b);
  t.box(1.6, 0.03, 0.2, 0x111214, 0, topY(S, S.z0 + 0.1) + 0.04, S.z0 + 0.08, 0.2);                       // the lip on the tail
  t.box(S.W * 0.84, 0.04, 0.26, 0x111214, 0, S.clear + 0.02, S.z1 - 0.02);                               // splitter
  for (const s of [1, -1]) t.box(0.05, 0.05, 1.9, 0x111214, s * (K.hwAt(0) - 0.01), S.clear + 0.04, 0.15);    // sill blades
  K.side('paint', acc, -1.0, 1.2, S.clear + 0.16, S.clear + 0.22, 0.009, 1);
  if (!K.lod) { K.text('GT350', 0.1, S.clear + 0.19, 0.045, P.paint, 'paint', 0.012); K.side('trim', GRILLE, 1.56, 1.9, 0.6, 0.66, 0.008, 1); }
}
// a Le Mans Hypercar: thin lamp slits in a low nose, a carbon splitter, a shark fin on the spine, a full-width wing on two
// pylons with end plates, a light bar across the tail, the race number in a white panel on each door (P.number)
function kitHypercar(K) {
  const { S, P, F, R, fy, ry, t, p, sk } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  for (const s of [1, -1]) F.strip('trim', HEAD, s > 0 ? 0.5 * w : -0.9 * w, s > 0 ? 0.9 * w : -0.5 * w, [fy(0.62), fy(0.72)], undefined, 0.01);
  F.strip('trim', GRILLE, -0.42 * w, 0.42 * w, [fy(0.12), fy(0.42)], undefined, 0.006);
  t.box(S.W - 0.06, 0.025, 0.3, CARB, 0, 0.1, S.z1 - 0.08);                                               // the splitter
  for (const s of [1, -1]) topStrip(S, sk, 'trim', 0x050506, s > 0 ? 0.42 : -0.78, s > 0 ? 0.78 : -0.42, 1.05, 1.5, 0.008);   // the vents over the front wheels
  p.box(0.03, 0.15, 1.5, P.accent ?? P.paint, 0, topY(S, -1.3) + 0.06, -1.3);                     // the shark fin, from the air box back to the wing
  const zW = S.z0 + 0.22, yW = topY(S, S.z0 + 0.3) + 0.2;
  t.box(S.W - 0.1, 0.035, 0.34, CARB, 0, yW, zW, 0.12); p.box(S.W - 0.12, 0.012, 0.1, P.accent ?? P.paint, 0, yW + 0.022, zW + 0.12, 0.12);   // the wing and its painted lip
  for (const s of [1, -1]) { t.box(0.02, 0.3, 0.46, CARB, s * (S.W / 2 - 0.04), yW - 0.08, zW); t.box(0.03, 0.2, 0.1, CARB, s * 0.22, yW - 0.12, zW + 0.04); }
  R.strip('trim', TAIL, -0.92 * v, 0.92 * v, [ry(0.78), ry(0.84)], undefined, 0.01);
  R.strip('trim', CARB, -0.86 * v, 0.86 * v, [ry(0.0), ry(0.3)], undefined, 0.006);
  for (let x = -0.6; x <= 0.61; x += 0.3) t.box(0.02, 0.1, 0.3, CARB, x, 0.15, S.z0 + 0.2);                 // diffuser fins
  if (P.number != null) {                                                                          // (in the light version too: the shop models are light)
    const zc = -0.85, yc = 0.4;                                                                    // (behind the door, clear of a door stripe)
    sideStrip(S, sk, 'trim', WHITE, zc - 0.25, zc + 0.25, yc - 0.15, yc + 0.15, 0.009, 1);
    K.text(String(P.number), zc, yc, 0.17, 0x0c0d0f, 'trim', 0.014);
  }
}
// an LMP2: the Hypercar's parts, and the air scoop on the roof behind the driver
function kitLmp2(K) {
  kitHypercar(K);
  const { S, P, p, t } = K, y = topY(S, -0.75);
  p.box(0.3, 0.2, 0.7, P.accent ?? P.paint, 0, y + 0.08, -0.85); t.box(0.22, 0.12, 0.02, 0x050506, 0, y + 0.1, -0.49);
}
// a GT3 car: lamp strips, a carbon splitter with canards, louvres over the front wheels, a big wing on swan necks, a
// diffuser, tow straps, the race number in a white panel on each door and the roof (P.number)
function kitGT3(K) {
  const { S, P, F, R, fy, ry, t, p, sk } = K, w = F.hw, v = R.hw, CARB = 0x111214, acc = P.accent ?? P.paint;
  for (const s of [1, -1]) F.strip('trim', HEAD, s > 0 ? 0.48 * w : -0.92 * w, s > 0 ? 0.92 * w : -0.48 * w, [fy(0.56), fy(0.7)], undefined, 0.01);
  F.strip('trim', GRILLE, -0.62 * w, 0.62 * w, [fy(0.1), fy(0.4)], undefined, 0.006);
  t.box(S.W - 0.04, 0.03, 0.34, CARB, 0, 0.07, S.z1 - 0.12);                                                  // splitter
  for (const s of [1, -1]) { t.box(0.26, 0.012, 0.16, CARB, s * (S.W / 2 - 0.12), 0.34, S.z1 - 0.32, 0, 0, s * 0.2); t.box(0.24, 0.012, 0.14, CARB, s * (S.W / 2 - 0.1), 0.24, S.z1 - 0.3, 0, 0, s * 0.15); }   // canards
  for (const s of [1, -1]) topStrip(S, sk, 'trim', 0x050506, s > 0 ? 0.45 : -0.85, s > 0 ? 0.85 : -0.45, 1.1, 1.6, 0.008);   // louvres over the front wheels
  topStrip(S, sk, 'paint', acc, -0.12, 0.12, -2.2, 2.2, 0.007);                                                // a stripe over the top
  const zW = S.z0 + 0.25, yW = topY(S, S.z0 + 0.3) + 0.32;
  t.box(S.W - 0.18, 0.04, 0.38, CARB, 0, yW, zW, 0.14); p.box(S.W - 0.2, 0.014, 0.1, acc, 0, yW + 0.03, zW + 0.13, 0.14);      // the wing and its painted lip
  for (const s of [1, -1]) { t.box(0.02, 0.32, 0.48, CARB, s * (S.W / 2 - 0.09), yW - 0.06, zW); t.box(0.03, 0.34, 0.08, CARB, s * 0.32, yW - 0.12, zW - 0.12, -0.5); }   // end plates, swan necks
  R.strip('trim', TAIL, -0.9 * v, -0.55 * v, [ry(0.68), ry(0.78)], undefined, 0.01); R.strip('trim', TAIL, 0.55 * v, 0.9 * v, [ry(0.68), ry(0.78)], undefined, 0.01);
  R.strip('trim', CARB, -0.9 * v, 0.9 * v, [ry(0.0), ry(0.32)], undefined, 0.006);
  for (let x = -0.7; x <= 0.71; x += 0.35) t.box(0.02, 0.12, 0.34, CARB, x, 0.15, S.z0 + 0.2);                  // diffuser fins
  t.box(0.05, 0.06, 0.12, 0xd11a1a, 0.55, 0.32, S.z1 + 0.02); t.box(0.05, 0.06, 0.12, 0xd11a1a, -0.4, 0.4, S.z0 - 0.02);   // tow straps
  if (P.number != null) {
    const zc = 0.05, yc = 0.48;
    sideStrip(S, sk, 'trim', WHITE, zc - 0.28, zc + 0.28, yc - 0.17, yc + 0.17, 0.009, 1);
    K.text(String(P.number), zc, yc, 0.2, 0x0c0d0f, 'trim', 0.014);
  }
}
// Rosso Racing F8 Tributo: a low nose with two big intakes and an S-duct, lamps along the wing tops, four round tail lamps
function kitSuper(K) {
  const { S, P, F, R, fy, ry, t, p, sk } = K, w = F.hw, v = R.hw, CARB = 0x111214, YEL = 0xf2c300;
  F.sym('trim', GRILLE, 0.28 * w, 0.98 * w, [fy(0.08), fy(0.72)], [fy(0.22), fy(0.6)], 0.006); F.strip('trim', GRILLE, -0.24 * w, 0.24 * w, [fy(0.06), fy(0.3)], undefined, 0.006);
  F.bars(0x26282c, -0.22 * w, 0.22 * w, fy(0.08), fy(0.28), 2, 0.008);
  F.plate(0, fy(0.56), K.plate);
  for (const s of [1, -1]) {                                                                             // lamps lying on the wings, the S-duct outlet, the shield
    topStrip(S, sk, 'trim', 0x2a2d31, s > 0 ? 0.56 : -0.72, s > 0 ? 0.72 : -0.56, S.z1 - 0.98, S.z1 - 0.46, 0.008); topStrip(S, sk, 'trim', HEAD, s > 0 ? 0.68 : -0.72, s > 0 ? 0.72 : -0.68, S.z1 - 0.98, S.z1 - 0.46, 0.011); topStrip(S, sk, 'trim', HEAD, s > 0 ? 0.58 : -0.68, s > 0 ? 0.68 : -0.58, S.z1 - 0.56, S.z1 - 0.5, 0.011);
  }
  topStrip(S, sk, 'trim', 0x050506, -0.3, 0.3, S.z1 - 0.62, S.z1 - 0.3, 0.008);
  topStrip(S, sk, 'trim', YEL, -0.035, 0.035, S.z1 - 0.22, S.z1 - 0.13, 0.01);
  sideStrip(S, sk, 'trim', YEL, 1.52, 1.62, 0.58, 0.68, 0.009, 1);                                        // the shield on each wing
  // rear: a mesh panel, four round lamps, a body-colour lip, twin pipes, a deep diffuser
  R.strip('trim', GRILLE, -0.97 * v, 0.97 * v, [ry(0.56), ry(0.86)], undefined, 0.006);
  for (const u of [0.42, 0.74]) for (const s of [1, -1]) { R.oval('trim', 0x3a0a0c, s * u * v, ry(0.71), 0.1, 0.1, 0.009); R.oval('trim', TAIL, s * u * v, ry(0.71), 0.082, 0.082, 0.012); R.oval('trim', 0x3a0a0c, s * u * v, ry(0.71), 0.03, 0.03, 0.015); }
  R.oval('trim', CHROME, 0, ry(0.72), 0.045, 0.06, 0.012);
  R.plate(0, ry(0.38), K.plate);
  R.strip('trim', CARB, -0.82 * v, 0.82 * v, [ry(0.0), ry(0.24)], undefined, 0.006);
  const zT = S.z0;
  t.box(1.5, 0.02, 0.6, CARB, 0, 0.27, zT + 0.2, 0.32); for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) t.box(0.02, 0.2, 0.56, CARB, x, 0.23, zT + 0.2, 0.32);
  for (const x of [-0.42, 0.42]) pipe(K, x, 0.47, 0.06);
  p.box(K.hwAt(S.z0 + 0.1) * 2 - 0.1, 0.03, 0.22, P.paint, 0, topY(S, S.z0 + 0.1) + 0.035, S.z0 + 0.1, 0.22);          // the lip spoiler
  for (let k = 0; k < 5; k++) { const z = -0.72 - k * 0.19; t.box(0.8, 0.014, 0.1, CARB, 0, topY(S, z) + 0.04, z, 0.3); }   // louvres over the engine
  sideStrip(S, sk, 'trim', 0x050506, -1.02, -0.44, 0.38, 0.68, 0.006, 3);                                 // the intake behind each door
  sideStrip(S, sk, 'paint', P.accent ?? P.paint, -1.04, -0.42, 0.68, 0.715, 0.012, 1);
  for (const s of [1, -1]) t.box(0.06, 0.06, 2.0, CARB, s * K.hwAt(0), S.clear + 0.03, -0.1);
  t.box(S.W * 0.8, 0.03, 0.4, CARB, 0, S.clear - 0.01, S.z1 - 0.12);
  if (P.accent != null) sideStrip(S, sk, 'paint', P.accent, -0.9, 1.1, S.clear + 0.1, S.clear + 0.135, 0.009, 1);
}
// Volt Motors Model 3: no grille at all, slim lamps, a T on the nose, tail lamps like a C, TESLA across the boot
function kitElectric(K) {
  const { S, F, R, fy, ry, sk } = K, w = F.hw, v = R.hw;
  F.lamp(0.46 * w, 0.99 * w, [fy(0.7), fy(0.82)], [fy(0.76), fy(0.98)]); K.wrap(1, HEAD, 0.34, fy(0.8), fy(0.98));
  F.strip('trim', GRILLE, -0.62 * w, 0.62 * w, [fy(0.06), fy(0.24)], undefined, 0.006); F.sym('trim', GRILLE, 0.72 * w, 0.95 * w, [fy(0.16), fy(0.4)], [fy(0.22), fy(0.36)], 0.006);
  F.plate(0, fy(0.42), K.plate);
  topStrip(S, sk, 'trim', CHROME, -0.04, 0.04, S.z1 - 0.2, S.z1 - 0.185, 0.01); topStrip(S, sk, 'trim', CHROME, -0.012, 0.012, S.z1 - 0.185, S.z1 - 0.1, 0.01);   // the T
  R.sym('trim', TAIL, 0.62 * v, 0.99 * v, [ry(0.7), ry(0.92)]); R.sym('trim', TAIL, 0.3 * v, 0.62 * v, [ry(0.8), ry(0.86)]); R.sym('trim', GRILLE, 0.66 * v, 0.9 * v, [ry(0.75), ry(0.8)], undefined, 0.011);
  K.wrap(-1, TAIL, 0.36, ry(0.72), ry(0.92));
  if (!K.lod) R.text('TESLA', 0, ry(0.83), 0.04, CHROME);
  R.plate(0, ry(0.58), K.plate);
  R.strip('trim', GRILLE, -0.8 * v, 0.8 * v, [ry(0.0), ry(0.22)], undefined, 0.006); R.sym('trim', 0x8a1016, 0.7 * v, 0.92 * v, [ry(0.27), ry(0.31)]);
}
// Volt Motors Cybercab: one thin light bar right across the nose and one right across the tail, black below, no grille
function kitCybercab(K) {
  const { S, F, R, fy, ry, t, sk } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  F.strip('trim', 0x9a9da2, -0.99 * w, 0.99 * w, [fy(0.8), fy(0.86)]); F.strip('trim', HEAD, -0.97 * w, 0.97 * w, [fy(0.815), fy(0.85)], undefined, 0.011);
  K.wrap(1, HEAD, 0.3, fy(0.8), fy(0.86));
  F.strip('trim', CARB, -0.9 * w, 0.9 * w, [fy(0.0), fy(0.3)], undefined, 0.006); F.strip('trim', GRILLE, -0.5 * w, 0.5 * w, [fy(0.08), fy(0.22)], undefined, 0.009);
  topStrip(S, sk, 'trim', CHROME, -0.04, 0.04, S.z1 - 0.2, S.z1 - 0.185, 0.01); topStrip(S, sk, 'trim', CHROME, -0.012, 0.012, S.z1 - 0.185, S.z1 - 0.1, 0.01);   // the T
  R.strip('trim', CARB, -0.99 * v, 0.99 * v, [ry(0.72), ry(0.86)]); R.strip('trim', TAIL, -0.97 * v, 0.97 * v, [ry(0.765), ry(0.815)], undefined, 0.011); K.wrap(-1, TAIL, 0.26, ry(0.765), ry(0.815));
  R.strip('trim', CARB, -0.92 * v, 0.92 * v, [ry(0.0), ry(0.36)], undefined, 0.006);
  if (!K.lod) R.text('CYBERCAB', 0, ry(0.6), 0.06, CHROME);
  R.plate(0, ry(0.46), K.plate);
  K.side('trim', CARB, S.z0 + 0.25, S.z1 - 0.3, S.clear + 0.02, S.clear + 0.2, 0.009, 2);                          // black cladding along the sill
  for (const s of [1, -1]) {                                                                                        // the side cameras where mirrors would be
    const z = 1.05, y = S.belt + 0.02, x = sideX(S, z, y);
    t.box(0.05, 0.05, 0.09, CARB, s * (x + 0.02), y, z);
  }
  t.box(0.28, 0.06, 0.16, CARB, 0, S.H + 0.02, 0.35);                                                              // the roof camera pod
}
// Volt Motors Roadster: slits of lamp, a low intake, one thin red line right across the tail
function kitRoadster(K) {
  const { S, F, R, fy, ry, t, sk } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  F.lamp(0.5 * w, 0.99 * w, [fy(0.66), fy(0.76)], [fy(0.74), fy(0.98)]); K.wrap(1, HEAD, 0.4, fy(0.84), fy(0.98));
  F.strip('trim', GRILLE, -0.6 * w, 0.6 * w, [fy(0.06), fy(0.4)], undefined, 0.006); F.sym('trim', GRILLE, 0.6 * w, 0.8 * w, [fy(0.06), fy(0.4)], [fy(0.14), fy(0.3)], 0.006);
  F.plate(0, fy(0.24), K.plate);
  topStrip(S, sk, 'trim', CHROME, -0.04, 0.04, S.z1 - 0.2, S.z1 - 0.185, 0.01); topStrip(S, sk, 'trim', CHROME, -0.012, 0.012, S.z1 - 0.185, S.z1 - 0.1, 0.01);
  R.strip('trim', TAIL, -0.99 * v, 0.99 * v, [ry(0.8), ry(0.86)]); K.wrap(-1, TAIL, 0.3, ry(0.8), ry(0.86));
  R.strip('trim', CARB, -0.86 * v, 0.86 * v, [ry(0.0), ry(0.46)], undefined, 0.006);
  if (!K.lod) R.text('TESLA', 0, ry(0.68), 0.04, CHROME);
  R.plate(0, ry(0.56), K.plate);
  for (const x of [-0.56, -0.28, 0, 0.28, 0.56]) t.box(0.02, 0.18, 0.4, CARB, x, S.clear + 0.1, S.z0 + 0.14, 0.3);
  for (const s of [1, -1]) { const z = -0.75; t.box(0.02, 0.2, 0.46, GRILLE, s * (sideX(S, z, 0.5) + 0.004), 0.5, z, 0, s * -0.1, 0); }   // side intakes
  t.box(S.W * 0.8, 0.035, 0.3, CARB, 0, S.clear + 0.02, S.z1 - 0.04);
  for (const s of [1, -1]) t.box(0.05, 0.05, 1.8, CARB, s * K.hwAt(0), S.clear + 0.03, 0);
}
// Ford Explorer: a broad mesh grille with the blue oval, lamps beside it, a dark bar with the name between the tail lamps
function kitSuv(K) {
  const { S, F, R, fy, ry, t } = K, w = F.hw, v = R.hw;
  F.strip('trim', GRILLE, -0.56 * w, 0.56 * w, [fy(0.42), fy(0.9)], undefined, 0.006); F.sym('trim', GRILLE, 0.56 * w, 0.64 * w, [fy(0.42), fy(0.9)], [fy(0.5), fy(0.9)], 0.006);
  F.bars(GREY, -0.56 * w, 0.56 * w, fy(0.45), fy(0.88), 6, 0.009); F.strip('trim', CHROME, -0.6 * w, 0.6 * w, [fy(0.9), fy(0.93)]);
  F.oval('trim', CHROME, 0, fy(0.66), 0.115, 0.05, 0.014); F.oval('trim', FORD_BLUE, 0, fy(0.66), 0.1, 0.04, 0.016);
  F.lamp(0.66 * w, 0.99 * w, [fy(0.66), fy(0.9)], [fy(0.7), fy(0.97)]); K.wrap(1, HEAD, 0.32, fy(0.72), fy(0.97)); F.sym('trim', AMBER, 0.66 * w, 0.99 * w, [fy(0.6), fy(0.65)], [fy(0.64), fy(0.69)]);
  F.strip('trim', DARK, -0.99 * w, 0.99 * w, [fy(0.02), fy(0.3)], undefined, 0.006); F.strip('trim', 0xb4b7bc, -0.36 * w, 0.36 * w, [fy(0.02), fy(0.1)], undefined, 0.009);
  F.sym('trim', HEAD, 0.7 * w, 0.84 * w, [fy(0.14), fy(0.22)], undefined, 0.01);
  F.plate(0, fy(0.24), K.plate);
  R.sym('trim', TAIL, 0.64 * v, 0.99 * v, [ry(0.62), ry(0.9)]); K.wrap(-1, TAIL, 0.3, ry(0.62), ry(0.9)); R.sym('trim', WHITE, 0.68 * v, 0.84 * v, [ry(0.64), ry(0.69)]);
  R.strip('trim', 0x16181b, -0.64 * v, 0.64 * v, [ry(0.72), ry(0.86)]); if (!K.lod) R.text('EXPLORER', 0, ry(0.79), 0.05, CHROME, 0.014);
  R.oval('trim', CHROME, 0, ry(0.96), 0.1, 0.042, 0.012); R.oval('trim', FORD_BLUE, 0, ry(0.96), 0.086, 0.032, 0.014);
  R.plate(0, ry(0.5), K.plate);
  R.strip('trim', DARK, -0.99 * v, 0.99 * v, [ry(0.0), ry(0.24)], undefined, 0.006); R.strip('trim', 0xb4b7bc, -0.34 * v, 0.34 * v, [ry(0.0), ry(0.08)], undefined, 0.009); R.sym('trim', 0x8a1016, 0.7 * v, 0.92 * v, [ry(0.14), ry(0.18)]);
  for (const x of [-0.55, 0.55]) pipe(K, x, S.clear + 0.06, 0.04);
  for (const s of [1, -1]) { t.rod([s * 0.72, S.H + 0.045, -1.9], [s * 0.72, S.H + 0.045, 0.1], 0.02, 0x1d1f23, 6); for (const z of [-1.8, 0]) t.box(0.04, 0.05, 0.06, DARK, s * 0.72, S.H + 0.02, z); }
  t.box(0.05, 0.035, 0.16, BLK, 0, S.H + 0.03, -1.6, 0.2);
}
// ---- Porsche: one face for the family (the 911, 918, Taycan, Cayenne): lamps with four dots of light, the crest on the
// bonnet, a light bar right across the tail with PORSCHE under it
const CREST = 0xc9a227;
// a Porsche lamp: a dark lens, a bright rim at the top, four dots of light in a square (the daytime running lights)
function porscheLamp(F, x, y, rx, ry, lod) {
  for (const s of [1, -1]) {
    F.oval('trim', 0x9a9da2, s * x, y, rx, ry, 0.009); F.oval('trim', 0x23262b, s * x, y, rx * 0.86, ry * 0.86, 0.011);
    if (!lod) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) F.rect('trim', HEAD, s * x + a * rx * 0.34, y + b * ry * 0.34, rx * 0.36, ry * 0.2, 0.014);
    else F.rect('trim', HEAD, s * x, y, rx * 0.9, ry * 0.5, 0.014);
  }
}
// the round lamps that stand up out of the front wings (the 911's frog eyes): a pod in the body colour lying along the
// wing top, a bright rim and a dark lens at its front end with the four dots of light. xf: how far out (part of the half
// width), r: lamp radius, zb / zf: the pod from and to (from the nose)
function porschePods(K, xf, r, zb, zf, sink = 0.35) {
  const { S, P, t, p, lod } = K, z0 = S.z1 - zb, z1 = S.z1 - zf, seg = lod ? 10 : 18;
  for (const s of [1, -1]) {
    const x = s * K.hwAt(z1) * xf, ya = topY(S, z0) + r * (1 - 2 * sink) - 0.02, yb = topY(S, z1) + r * (1 - 2 * sink);
    p.rod([x, ya, z0], [x, yb, z1], r, P.paint, seg);
    const dz = z1 - z0, dy = yb - ya, L = Math.hypot(dz, dy), uz = dz / L, uy = dy / L;
    const at = (k) => [x, yb + uy * k, z1 + uz * k];
    t.rod(at(0), at(0.012), r * 0.98, 0x9a9da2, seg); t.rod(at(0.01), at(0.016), r * 0.84, 0x23262b, seg);
    if (!lod) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = at(0.018); t.box(r * 0.34, r * 0.16, 0.006, HEAD, c[0] + a * r * 0.32, c[1] + b * r * 0.32, c[2], -Math.atan2(uy, uz)); }
    else { const c = at(0.018); t.box(r, r * 0.5, 0.006, HEAD, c[0], c[1], c[2]); }
  }
}
function porscheTail(K, y0, y1, words = true) {
  const { R, t, lod } = K, v = R.hw;
  R.strip('trim', 0x3a0a0c, -0.985 * v, 0.985 * v, [y0 - 0.012, y1 + 0.012], undefined, 0.008);
  R.strip('trim', TAIL, -0.975 * v, 0.975 * v, [y0, y1], undefined, 0.011); K.wrap(-1, TAIL, 0.28, y0, y1);
  if (words && !lod) R.text('PORSCHE', 0, y0 - 0.06, 0.045, 0x1b1d22, 0.012, 'trim');
  void t;
}
function porscheCrest(K, z) { if (!K.lod) { K.top('trim', CREST, -0.045, 0.045, z, z + 0.09, 0.009); K.top('trim', 0xb3121b, -0.02, 0.02, z + 0.02, z + 0.05, 0.011); } }
// Porsche 911: round lamps standing up on the wings, three intakes low in the nose with a slim light over each side one,
// the slatted engine grille on the tail deck, the light bar, twin pipes, a spoiler that lies flush in the deck
function kitPorsche911(K) {
  const { S, P, F, R, fy, ry, t, p, sk } = K, w = F.hw, CARB = 0x111214;
  porschePods(K, 0.7, 0.115, 0.62, 0.2);
  F.strip('trim', GRILLE, -0.36 * w, 0.36 * w, [fy(0.08), fy(0.3)], undefined, 0.006);
  F.sym('trim', GRILLE, 0.48 * w, 0.9 * w, [fy(0.06), fy(0.42)], [fy(0.14), fy(0.36)], 0.006);
  F.bars(0x26282c, 0.5 * w, 0.88 * w, fy(0.1), fy(0.38), 3, 0.008);
  F.sym('trim', HEAD, 0.52 * w, 0.86 * w, [fy(0.45), fy(0.48)], undefined, 0.011);
  F.plate(0, fy(0.42), K.plate);
  porscheCrest(K, S.z1 - 0.5);
  for (let k = 0; k < 6; k++) { const z = S.z0 + 0.32 + k * 0.075; K.top('trim', 0x0a0b0c, -0.42, 0.42, z, z + 0.035, 0.008); }     // the engine grille
  K.top('trim', 0x0a0b0c, -0.04, 0.04, S.z0 + 0.3, S.z0 + 0.78, 0.009);
  p.box(K.hwAt(S.z0 + 0.14) * 2 - 0.12, 0.025, 0.2, P.paint, 0, topY(S, S.z0 + 0.14) + 0.02, S.z0 + 0.14, 0.12);     // the spoiler lip
  porscheTail(K, ry(0.78), ry(0.82));
  R.plate(0, ry(0.42), K.plate);
  R.strip('trim', CARB, -0.82 * R.hw, 0.82 * R.hw, [ry(0.0), ry(0.22)], undefined, 0.006);
  for (const x of [-0.45, 0.45]) pipe(K, x, S.clear + 0.09, 0.055);
  for (const s of [1, -1]) t.box(0.05, 0.05, 1.7, CARB, s * K.hwAt(0), S.clear + 0.03, 0.1);
  if (!K.lod) K.text('PORSCHE', 0.4, S.clear + 0.2, 0.06, P.accent ?? 0x1b1d22, 'trim', 0.012);
  void sk;
}
// Porsche 911 GT3 RS: the 911 with vents in the bonnet, louvres over the front wheels, a big wing on swan necks
function kitGT3RS(K) {
  kitPorsche911(K);
  const { S, P, t, p } = K, CARB = 0x111214, acc = P.accent ?? 0x111214;
  K.top('trim', 0x050506, -0.34, 0.34, S.z1 - 1.05, S.z1 - 0.7, 0.008);                                    // the radiator outlet in the bonnet
  for (const s of [1, -1]) for (let k = 0; k < 5; k++) { const x0 = s * (0.52 + k * 0.07); K.top('trim', 0x050506, Math.min(x0, x0 + s * 0.035), Math.max(x0, x0 + s * 0.035), 1.0, 1.55, 0.009); }   // louvres
  const zW = S.z0 + 0.42, yW = topY(S, S.z0 + 0.5) + 0.36;
  t.box(S.W - 0.22, 0.045, 0.42, CARB, 0, yW, zW, 0.1); p.box(S.W - 0.24, 0.014, 0.08, acc, 0, yW + 0.03, zW + 0.16, 0.1);
  for (const s of [1, -1]) { t.box(0.02, 0.34, 0.5, CARB, s * (S.W / 2 - 0.11), yW - 0.04, zW); t.box(0.03, 0.4, 0.07, CARB, s * 0.36, yW - 0.18, zW - 0.04, -0.45); }
  t.box(S.W - 0.06, 0.03, 0.3, CARB, 0, 0.09, S.z1 - 0.1);                                                    // splitter
  if (!K.lod) K.text('GT3 RS', 0.4, S.clear + 0.32, 0.12, acc, 'trim', 0.013);
}
// Porsche 918 Spyder: slim four-dot lamps, a big intake each side, the pipes out of the top of the engine deck, a wing
// lying across the tail
function kitP918(K) {
  const { S, P, F, R, fy, ry, t, p } = K, w = F.hw, CARB = 0x111214;
  porschePods(K, 0.72, 0.1, 0.7, 0.22, 0.42);
  F.sym('trim', GRILLE, 0.3 * w, 0.95 * w, [fy(0.06), fy(0.55)], [fy(0.2), fy(0.5)], 0.006);
  F.strip('trim', GRILLE, -0.24 * w, 0.24 * w, [fy(0.06), fy(0.24)], undefined, 0.006);
  F.plate(0, fy(0.38), K.plate);
  porscheCrest(K, S.z1 - 0.48);
  t.box(S.W * 0.84, 0.03, 0.34, CARB, 0, S.clear - 0.01, S.z1 - 0.12);
  for (const s of [1, -1]) { const x = s * 0.2, z = -1.25, y = topY(S, z); t.rod([x, y - 0.05, z - 0.05], [x, y + 0.1, z + 0.05], 0.06, 0x2a2c31, 12); t.rod([x, y + 0.08, z + 0.04], [x, y + 0.11, z + 0.06], 0.045, 0x050506, 12); }   // the top pipes
  for (let k = 0; k < 4; k++) { const z = -1.65 - k * 0.12; K.top('trim', 0x0a0b0c, -0.5, 0.5, z, z + 0.05, 0.008); }
  const zW = S.z0 + 0.16; t.box(S.W - 0.3, 0.025, 0.26, CARB, 0, topY(S, zW) + 0.06, zW, 0.1); p.box(S.W - 0.34, 0.012, 0.06, P.accent ?? P.paint, 0, topY(S, zW) + 0.08, zW + 0.1, 0.1);
  porscheTail(K, ry(0.74), ry(0.78));
  R.plate(0, ry(0.46), K.plate);
  R.strip('trim', CARB, -0.88 * R.hw, 0.88 * R.hw, [ry(0.0), ry(0.3)], undefined, 0.006);
  for (let x = -0.6; x <= 0.61; x += 0.3) t.box(0.02, 0.12, 0.32, CARB, x, 0.15, S.z0 + 0.2);
  sideStrip(S, K.sk, 'trim', 0x050506, -1.0, -0.5, 0.36, 0.62, 0.006, 3);                                     // the intake behind each door
  for (const s of [1, -1]) t.box(0.06, 0.06, 1.9, CARB, s * K.hwAt(0), S.clear + 0.03, 0);
}
// Porsche Taycan: no grille, four-dot lamps over tall air curtains, the light bar with PORSCHE in it, a black sill line
function kitTaycan(K) {
  const { S, P, F, R, fy, ry, t } = K, w = F.hw, CARB = 0x111214;
  porschePods(K, 0.72, 0.11, 0.66, 0.22, 0.4);
  F.sym('trim', HEAD, 0.66 * w, 0.88 * w, [fy(0.6), fy(0.64)], undefined, 0.011);
  F.sym('trim', GRILLE, 0.78 * w, 0.95 * w, [fy(0.12), fy(0.56)], [fy(0.18), fy(0.52)], 0.007);           // the air curtains
  F.strip('trim', GRILLE, -0.62 * w, 0.62 * w, [fy(0.04), fy(0.22)], undefined, 0.006);
  F.plate(0, fy(0.36), K.plate);
  porscheCrest(K, S.z1 - 0.46);
  R.strip('trim', 0x3a0a0c, -0.985 * R.hw, 0.985 * R.hw, [ry(0.76), ry(0.84)], undefined, 0.008);
  R.strip('trim', TAIL, -0.975 * R.hw, 0.975 * R.hw, [ry(0.77), ry(0.83)], undefined, 0.011); K.wrap(-1, TAIL, 0.3, ry(0.77), ry(0.83));
  if (!K.lod) R.text('PORSCHE', 0, ry(0.8), 0.04, 0x2a0608, 0.014);
  R.plate(0, ry(0.5), K.plate);
  R.strip('trim', CARB, -0.86 * R.hw, 0.86 * R.hw, [ry(0.0), ry(0.24)], undefined, 0.006);
  K.side('trim', CARB, S.z0 + 0.5, S.z1 - 0.55, S.clear + 0.02, S.clear + 0.12, 0.009, 2);
  t.box(0.05, 0.035, 0.14, BLK, 0, S.H + 0.025, -1.2, 0.2);
  if (!K.lod) K.text('TAYCAN', (S.doors[1] + S.doors[2]) / 2, S.clear + 0.2, 0.055, P.accent ?? 0x1b1d22, 'trim', 0.012);
}
// Porsche Cayenne: big intakes with bars, four-dot lamps, roof rails, the light bar across the tailgate
function kitCayenne(K) {
  const { S, F, R, fy, ry, t } = K, w = F.hw;
  porscheLamp(F, 0.72 * w, fy(0.76), 0.16, 0.11, K.lod);
  F.strip('trim', GRILLE, -0.42 * w, 0.42 * w, [fy(0.1), fy(0.46)], undefined, 0.006); F.bars(0x2a2d31, -0.42 * w, 0.42 * w, fy(0.12), fy(0.44), 4, 0.01);
  F.sym('trim', GRILLE, 0.56 * w, 0.94 * w, [fy(0.08), fy(0.5)], [fy(0.12), fy(0.44)], 0.006); F.bars(0x2a2d31, 0.58 * w, 0.92 * w, fy(0.12), fy(0.44), 3, 0.009);
  F.sym('trim', HEAD, 0.6 * w, 0.88 * w, [fy(0.52), fy(0.55)], undefined, 0.011);
  F.strip('trim', 0xb4b7bc, -0.4 * w, 0.4 * w, [fy(0.0), fy(0.06)], undefined, 0.009);
  F.plate(0, fy(0.3), K.plate);
  porscheCrest(K, S.z1 - 0.55);
  porscheTail(K, ry(0.82), ry(0.86));
  R.plate(0, ry(0.5), K.plate);
  R.strip('trim', DARK, -0.99 * R.hw, 0.99 * R.hw, [ry(0.0), ry(0.24)], undefined, 0.006); R.strip('trim', 0xb4b7bc, -0.36 * R.hw, 0.36 * R.hw, [ry(0.02), ry(0.08)], undefined, 0.009);
  for (const x of [-0.6, -0.48, 0.48, 0.6]) pipe(K, x, S.clear + 0.08, 0.04);
  for (const s of [1, -1]) { t.rod([s * 0.7, S.H + 0.045, -1.9], [s * 0.7, S.H + 0.045, 0.3], 0.02, 0x1d1f23, 6); for (const z of [-1.8, 0.2]) t.box(0.04, 0.05, 0.06, DARK, s * 0.7, S.H + 0.02, z); }
  t.box(0.05, 0.035, 0.16, BLK, 0, S.H + 0.03, -1.6, 0.2);
}
// ---- Lamborghini: hexagons and Y shapes. The lamps are thin Y-shaped lines in dark sockets, the intakes are big
// six-sided holes, the shield is gold and black, the tail is open with a six-sided exhaust in the middle
const LAMBO_GOLD = 0xd8b54a;
function lamboY(T, x0, x1, ym, h, color, off = 0.012) {          // a Y lying on its side across x0..x1 (both sides)
  const xm = x0 + (x1 - x0) * 0.45;
  T.sym('trim', color, xm, x1, [ym - h / 2, ym + h / 2], [ym - h / 2 + h * 1.6, ym + h / 2 + h * 1.6], off);
  T.sym('trim', color, xm, x1, [ym - h / 2, ym + h / 2], [ym - h / 2 - h * 1.6, ym + h / 2 - h * 1.6], off);
  T.sym('trim', color, x0, xm, [ym - h / 2, ym + h / 2], undefined, off);
}
function kitLambo(K) {
  const { S, P, F, R, fy, ry, t, p } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  F.sym('trim', 0x1c1e22, 0.56 * w, 0.97 * w, [fy(0.6), fy(0.82)], [fy(0.7), fy(0.96)], 0.008);                     // the lamp sockets
  lamboY(F, 0.62 * w, 0.95 * w, fy(0.74), 0.018, HEAD);
  F.sym('trim', GRILLE, 0.42 * w, 0.99 * w, [fy(0.04), fy(0.52)], [fy(0.16), fy(0.44)], 0.006);                    // the big six-sided intakes
  F.bars(0x26282c, 0.46 * w, 0.95 * w, fy(0.08), fy(0.46), 3, 0.008);
  F.strip('trim', GRILLE, -0.34 * w, 0.34 * w, [fy(0.04), fy(0.26)], undefined, 0.006);
  F.plate(0, fy(0.38), K.plate);
  if (!K.lod) { K.top('trim', 0x0c0d0f, -0.055, 0.055, S.z1 - 0.5, S.z1 - 0.38, 0.009); K.top('trim', LAMBO_GOLD, -0.04, 0.04, S.z1 - 0.49, S.z1 - 0.39, 0.011); }   // the shield
  t.box(S.W * 0.86, 0.025, 0.36, CARB, 0, S.clear - 0.02, S.z1 - 0.12);                                             // splitter
  for (const s of [1, -1]) topStrip(S, K.sk, 'trim', 0x050506, s > 0 ? 0.28 : -0.62, s > 0 ? 0.62 : -0.28, S.z1 - 1.15, S.z1 - 0.75, 0.008);   // bonnet vents
  // the big intake behind each door, and the engine under louvres
  sideStrip(S, K.sk, 'trim', 0x050506, -1.05, -0.48, 0.3, 0.66, 0.006, 3);
  for (let k = 0; k < 6; k++) { const z = -0.75 - k * 0.17; K.top('trim', 0x0a0b0c, -0.46, 0.46, z, z + 0.08, 0.008); }
  // the tail: dark mesh, Y lamps, the six-sided exhaust high in the middle
  R.strip('trim', GRILLE, -0.98 * v, 0.98 * v, [ry(0.36), ry(0.9)], undefined, 0.006);
  lamboY(R, 0.58 * v, 0.96 * v, ry(0.74), 0.02, TAIL);
  R.oval('trim', 0x3a3d42, 0, ry(0.6), 0.2, 0.13, 0.011); R.oval('trim', 0x050506, 0, ry(0.6), 0.15, 0.09, 0.014);
  R.plate(0, ry(0.24), K.plate);
  R.strip('trim', CARB, -0.88 * v, 0.88 * v, [ry(0.0), ry(0.16)], undefined, 0.006);
  for (let x = -0.6; x <= 0.61; x += 0.3) t.box(0.02, 0.12, 0.34, CARB, x, 0.15, S.z0 + 0.2);
  if (!K.lod) R.text('LAMBORGHINI', 0, ry(0.95), 0.032, 0xd9dbe0, 0.012);
  if (S.wing === 'lip') p.box(K.hwAt(S.z0 + 0.1) * 2 - 0.2, 0.025, 0.22, P.paint, 0, topY(S, S.z0 + 0.1) + 0.03, S.z0 + 0.12, 0.18);
  for (const s of [1, -1]) t.box(0.06, 0.06, 1.9, CARB, s * K.hwAt(0), S.clear + 0.03, 0);
}
// Lamborghini Urus: a wide black mouth with bars, hexagon side intakes, Y lamps, a roof spoiler, four pipes
function kitUrus(K) {
  const { S, F, R, fy, ry, t } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  F.strip('trim', GRILLE, -0.52 * w, 0.52 * w, [fy(0.1), fy(0.62)], undefined, 0.006); F.bars(0x2a2d31, -0.5 * w, 0.5 * w, fy(0.14), fy(0.58), 5, 0.01);
  F.sym('trim', GRILLE, 0.6 * w, 0.97 * w, [fy(0.06), fy(0.5)], [fy(0.14), fy(0.42)], 0.006);
  F.sym('trim', 0x1c1e22, 0.58 * w, 0.97 * w, [fy(0.68), fy(0.86)], [fy(0.74), fy(0.94)], 0.008);
  lamboY(F, 0.62 * w, 0.95 * w, fy(0.79), 0.02, HEAD);
  F.plate(0, fy(0.3), K.plate);
  if (!K.lod) { K.top('trim', 0x0c0d0f, -0.06, 0.06, S.z1 - 0.62, S.z1 - 0.48, 0.009); K.top('trim', LAMBO_GOLD, -0.045, 0.045, S.z1 - 0.61, S.z1 - 0.49, 0.011); }
  R.strip('trim', 0x2a0608, -0.98 * v, 0.98 * v, [ry(0.8), ry(0.84)], undefined, 0.009); lamboY(R, 0.6 * v, 0.97 * v, ry(0.82), 0.022, TAIL);
  if (!K.lod) R.text('LAMBORGHINI', 0, ry(0.72), 0.04, 0xd9dbe0, 0.012);
  R.plate(0, ry(0.5), K.plate);
  R.strip('trim', CARB, -0.99 * v, 0.99 * v, [ry(0.0), ry(0.26)], undefined, 0.006);
  for (const x of [-0.62, -0.5, 0.5, 0.62]) pipe(K, x, S.clear + 0.1, 0.045);
  t.box(1.4, 0.025, 0.26, CARB, 0, topY(S, -2.3) + 0.02, -2.32, 0.35);                                                 // spoiler over the tailgate
  K.side('trim', CARB, S.z0 + 0.3, S.z1 - 0.4, S.clear + 0.02, S.clear + 0.16, 0.009, 2);
  t.box(0.05, 0.035, 0.16, BLK, 0, S.H + 0.03, -1.4, 0.2);
}
// Papaya Racing: lamps in deep sockets that run down into the nose intakes, a low splitter, thin lamps along the top of a
// dark tail, the pipes high in the middle, an air brake (lip) or a big wing (W1), the intake carved behind each door
function kitMcLaren(K) {
  const { S, P, F, R, fy, ry, t, p } = K, w = F.hw, v = R.hw, CARB = 0x111214;
  F.sym('trim', 0x1c1e22, 0.52 * w, 0.95 * w, [fy(0.38), fy(0.86)], [fy(0.5), fy(0.94)], 0.008);                    // the sockets
  F.sym('trim', HEAD, 0.58 * w, 0.9 * w, [fy(0.8), fy(0.84)], [fy(0.86), fy(0.9)], 0.012);                         // the L of light
  F.sym('trim', HEAD, 0.58 * w, 0.62 * w, [fy(0.6), fy(0.84)], undefined, 0.012);
  F.sym('trim', GRILLE, 0.55 * w, 0.92 * w, [fy(0.1), fy(0.42)], [fy(0.16), fy(0.5)], 0.006);
  F.strip('trim', GRILLE, -0.4 * w, 0.4 * w, [fy(0.04), fy(0.22)], undefined, 0.006);
  F.plate(0, fy(0.32), K.plate);
  if (!K.lod) K.top('trim', 0xff8000, -0.06, 0.06, S.z1 - 0.32, S.z1 - 0.27, 0.01);                                  // the speedmark
  t.box(S.W * 0.86, 0.025, 0.34, CARB, 0, S.clear - 0.02, S.z1 - 0.12);
  sideStrip(S, K.sk, 'trim', 0x050506, -0.98, -0.46, 0.32, 0.7, 0.006, 3);                                           // the intake behind each door
  sideStrip(S, K.sk, 'paint', P.paint, -0.98, -0.46, 0.7, 0.74, 0.012, 1);
  for (let k = 0; k < 4; k++) { const z = -1.0 - k * 0.2; K.top('trim', 0x0a0b0c, -0.42, 0.42, z, z + 0.08, 0.008); }   // the engine cover louvres
  R.strip('trim', GRILLE, -0.97 * v, 0.97 * v, [ry(0.3), ry(0.84)], undefined, 0.006);
  for (const s of [1, -1]) R.strip('trim', TAIL, s > 0 ? 0.5 * v : -0.97 * v, s > 0 ? 0.97 * v : -0.5 * v, [ry(0.86), ry(0.9)], undefined, 0.011);
  K.wrap(-1, TAIL, 0.24, ry(0.86), ry(0.9));
  for (const x of [-0.14, 0.14]) { R.oval('trim', 0x3a3d42, x, ry(0.62), 0.08, 0.08, 0.011); R.oval('trim', 0x050506, x, ry(0.62), 0.06, 0.06, 0.014); }
  if (!K.lod) R.text('McLAREN', 0, ry(0.44), 0.04, 0xd9dbe0, 0.012);
  R.plate(0, ry(0.2), K.plate);
  for (let x = -0.6; x <= 0.61; x += 0.3) t.box(0.02, 0.12, 0.32, CARB, x, 0.14, S.z0 + 0.2);
  if (S.wing === 'big') {
    const zW = S.z0 + 0.3, yW = topY(S, S.z0 + 0.35) + 0.34;
    t.box(S.W - 0.2, 0.04, 0.4, CARB, 0, yW, zW, 0.12); p.box(S.W - 0.22, 0.014, 0.08, P.accent ?? P.paint, 0, yW + 0.028, zW + 0.15, 0.12);
    for (const s of [1, -1]) { t.box(0.02, 0.3, 0.48, CARB, s * (S.W / 2 - 0.1), yW - 0.05, zW); t.box(0.035, 0.36, 0.1, CARB, s * 0.42, yW - 0.18, zW + 0.05, 0.15); }
  } else if (S.wing === 'lip') {
    p.box(K.hwAt(S.z0 + 0.12) * 2 - 0.14, 0.03, 0.3, P.paint, 0, topY(S, S.z0 + 0.12) + 0.035, S.z0 + 0.15, 0.2);    // the air brake, folded down
  }
  for (const s of [1, -1]) t.box(0.06, 0.06, 1.9, CARB, s * K.hwAt(0), S.clear + 0.03, 0);
}
// Ford F-150: a tall square grille with two bars and the blue oval, lamps like a C each side, a bright bumper, tall tail lamps
function kitPickup(K) {
  const { S, F, R, fy, ry, t, g } = K, w = F.hw, v = R.hw;
  const g0 = fy(0.34), g1 = fy(0.94);
  F.strip('trim', GRILLE, -0.6 * w, 0.6 * w, [g0, g1], undefined, 0.006);
  for (const y of [g0, g1]) F.strip('trim', CHROME, -0.62 * w, 0.62 * w, [y - 0.015, y + 0.015]);
  F.strip('trim', CHROME, -0.6 * w, 0.6 * w, [lerp(g0, g1, 0.58), lerp(g0, g1, 0.7)], undefined, 0.011); F.strip('trim', CHROME, -0.6 * w, 0.6 * w, [lerp(g0, g1, 0.24), lerp(g0, g1, 0.36)], undefined, 0.011);
  F.bars(GREY, -0.58 * w, 0.58 * w, g0 + 0.02, lerp(g0, g1, 0.22), 2, 0.008); F.bars(GREY, -0.58 * w, 0.58 * w, lerp(g0, g1, 0.38), lerp(g0, g1, 0.56), 2, 0.008); F.bars(GREY, -0.58 * w, 0.58 * w, lerp(g0, g1, 0.72), g1 - 0.02, 2, 0.008);
  F.oval('trim', CHROME, 0, lerp(g0, g1, 0.47), 0.15, 0.065, 0.015); F.oval('trim', FORD_BLUE, 0, lerp(g0, g1, 0.47), 0.132, 0.052, 0.017);
  F.sym('trim', HEAD, 0.64 * w, 0.99 * w, [g0 + 0.02, g1]); F.sym('trim', GRILLE, 0.64 * w, 0.84 * w, [lerp(g0, g1, 0.3), lerp(g0, g1, 0.72)], undefined, 0.011);    // the C
  F.sym('trim', AMBER, 0.86 * w, 0.99 * w, [lerp(g0, g1, 0.3), lerp(g0, g1, 0.5)], undefined, 0.011);
  K.wrap(1, HEAD, 0.22, lerp(g0, g1, 0.5), g1);
  t.box(S.W - 0.12, 0.24, 0.16, CHROME, 0, fy(0.14), S.z1 + 0.04); t.box(S.W * 0.5, 0.1, 0.17, DARK, 0, fy(0.08), S.z1 + 0.045);       // bumper with a dark middle
  for (const s of [1, -1]) t.box(0.16, 0.07, 0.02, HEAD, s * 0.72, fy(0.14), S.z1 + 0.125);
  t.box(0.31, 0.155, 0.012, PLATE, 0, fy(0.2), S.z1 + 0.125); if (!K.lod) for (const [c0, c1, r] of pixRuns(K.plate).list) { const px = 0.0071, ww = pixRuns(K.plate).w * px; t.box((c1 - c0) * px, px, 0.004, 0x1b1d22, (c0 + c1) / 2 * px - ww / 2, fy(0.2) + 0.021 - r * px, S.z1 + 0.132); }
  // tailgate
  R.sym('trim', TAIL, 0.82 * v, 0.99 * v, [ry(0.5), ry(0.92)]); K.wrap(-1, TAIL, 0.1, ry(0.5), ry(0.92)); R.sym('trim', WHITE, 0.84 * v, 0.97 * v, [ry(0.64), ry(0.72)], undefined, 0.011);
  R.strip('trim', BLK, -0.78 * v, 0.78 * v, [ry(0.45), ry(0.455)]); R.strip('trim', BLK, -0.78 * v, 0.78 * v, [ry(0.9), ry(0.905)]);
  R.oval('trim', CHROME, 0, ry(0.7), 0.15, 0.065, 0.012); R.oval('trim', FORD_BLUE, 0, ry(0.7), 0.132, 0.052, 0.014);
  R.strip('trim', DARK, -0.16, 0.16, [ry(0.93), ry(0.98)], undefined, 0.012);
  if (!K.lod) R.text('F-150', 0.62 * v, ry(0.52), 0.05, CHROME);
  t.box(S.W - 0.1, 0.22, 0.14, CHROME, 0, ry(0.2), S.z0 - 0.03); t.box(0.5, 0.05, 0.16, DARK, 0, ry(0.3), S.z0 - 0.03);
  t.box(0.31, 0.155, 0.012, PLATE, 0, ry(0.19), S.z0 - 0.105, 0, Math.PI, 0);
  if (!K.lod) for (const [c0, c1, r] of pixRuns(K.plate).list) { const px = 0.0071, ww = pixRuns(K.plate).w * px; t.box((c1 - c0) * px, px, 0.004, 0x1b1d22, -((c0 + c1) / 2 * px - ww / 2), ry(0.19) + 0.021 - r * px, S.z0 - 0.112); }
  pipe(K, 0.62, S.clear + 0.02, 0.045);
  g.box(1.2, 0.34, 0.02, GLASS, 0, 1.6, -0.555);                                                    // rear cab window
  for (const s of [1, -1]) { t.box(0.07, 0.03, 2.1, BLK, s * (K.hwAt(-1.6) - 0.045), 1.415, -1.68); t.box(0.2, 0.04, 2.3, DARK, s * (K.hwAt(0.4) + 0.02), S.clear + 0.04, 0.5); }   // bed rail caps, running boards
  if (!K.lod) K.text('F-150', S.z1 - 0.95, 1.0, 0.05, CHROME);
}
// Volt Motors Cybertruck: one white line of light across the nose, lamps down in the black bumper, one red line across the tail
function kitAngular(K) {
  const { S, F, R, fy, ry, t, sk } = K, w = F.hw, v = R.hw;
  F.strip('trim', HEAD, -0.99 * w, 0.99 * w, [fy(0.93), fy(0.99)]); K.wrap(1, HEAD, 0.12, fy(0.93), fy(0.99));
  F.strip('trim', DARK, -0.99 * w, 0.99 * w, [fy(0.0), fy(0.5)], undefined, 0.006); F.sym('trim', HEAD, 0.58 * w, 0.92 * w, [fy(0.3), fy(0.4)], undefined, 0.01);
  F.strip('trim', GRILLE, -0.4 * w, 0.4 * w, [fy(0.06), fy(0.22)], undefined, 0.009);
  F.plate(0, fy(0.36), K.plate);
  R.strip('trim', TAIL, -0.99 * v, 0.99 * v, [ry(0.9), ry(0.95)]); R.sym('trim', TAIL, 0.72 * v, 0.99 * v, [ry(0.86), ry(0.95)], undefined, 0.01);
  R.strip('trim', DARK, -0.99 * v, 0.99 * v, [ry(0.0), ry(0.36)], undefined, 0.006); R.strip('trim', BLK, -0.9 * v, 0.9 * v, [ry(0.4), ry(0.405)]);
  R.plate(0, ry(0.56), K.plate);
  for (const z of S.allAxles) for (const s of [1, -1]) for (const dz of [-1, 1]) t.box(0.03, 0.4, 0.08, DARK, s * (S.W / 2 + 0.004), S.wr + 0.25, z + dz * (archR(S) + 0.02), dz * 0.5);
  for (const z of S.allAxles) for (const s of [1, -1]) t.box(0.03, 0.07, archR(S) * 1.5, DARK, s * (S.W / 2 + 0.004), S.wr + archR(S) + 0.0, z);
  topStrip(S, sk, 'trim', 0x2a2d31, -0.86, 0.86, S.z0 + 0.12, -0.3, 0.008);                              // the cover over the bed
  for (const s of [1, -1]) t.box(0.05, 0.05, 2.6, DARK, s * (S.W / 2 - 0.01), S.clear + 0.03, 0);
}
// Silver Arrow-Benz Sprinter: three bright slats and the star, tall lamps, a grey plastic bumper; tall lamps low at the back
function kitVan(K) {
  const { S, F, R, fy, ry, t, sk } = K, w = F.hw, v = R.hw;
  F.strip('trim', GRILLE, -0.5 * w, 0.5 * w, [fy(0.44), fy(0.92)], undefined, 0.006); F.sym('trim', GRILLE, 0.5 * w, 0.58 * w, [fy(0.44), fy(0.92)], [fy(0.5), fy(0.92)], 0.006);
  F.bars(CHROME, -0.5 * w, 0.5 * w, fy(0.46), fy(0.9), 3, 0.022);
  F.oval('trim', CHROME, 0, fy(0.68), 0.1, 0.1, 0.014); F.oval('trim', GRILLE, 0, fy(0.68), 0.08, 0.08, 0.016);
  F.rect('trim', CHROME, 0, fy(0.68) + 0.04, 0.014, 0.08, 0.018); for (const s of [1, -1]) F.strip('trim', CHROME, s > 0 ? 0 : -0.07, s > 0 ? 0.07 : 0, s > 0 ? [fy(0.68) - 0.008, fy(0.68) + 0.008] : [fy(0.68) - 0.048, fy(0.68) - 0.032], s > 0 ? [fy(0.68) - 0.048, fy(0.68) - 0.032] : [fy(0.68) - 0.008, fy(0.68) + 0.008], 0.018);   // the star
  F.lamp(0.62 * w, 0.99 * w, [fy(0.52), fy(0.88)], [fy(0.6), fy(0.98)]); K.wrap(1, HEAD, 0.26, fy(0.62), fy(0.98)); F.sym('trim', AMBER, 0.8 * w, 0.99 * w, [fy(0.52), fy(0.6)], [fy(0.56), fy(0.66)], 0.011);
  F.strip('trim', GREY, -0.99 * w, 0.99 * w, [fy(0.0), fy(0.36)], undefined, 0.006); F.strip('trim', GRILLE, -0.5 * w, 0.5 * w, [fy(0.06), fy(0.18)], undefined, 0.009);
  F.plate(0, fy(0.27), K.plate);
  R.sym('trim', TAIL, 0.86 * v, 0.99 * v, [0.78, 1.3]); R.sym('trim', AMBER, 0.86 * v, 0.99 * v, [1.02, 1.12], undefined, 0.011); R.sym('trim', WHITE, 0.86 * v, 0.99 * v, [0.84, 0.92], undefined, 0.011);
  K.wrap(-1, TAIL, 0.06, 0.78, 1.3);
  R.strip('trim', TAIL, -0.2, 0.2, [2.24, 2.28]);
  R.strip('trim', BLK, -0.005, 0.005, [0.6, 2.2], undefined, 0.01); for (const s of [1, -1]) for (const y of [0.8, 1.5, 2.1]) R.rect('trim', GREY, s * 0.82 * v, y, 0.03, 0.12, 0.012);
  R.rect('trim', BLK, 0.12, 1.12, 0.14, 0.035, 0.014);
  R.sym('trim', GLASS, 0.08 * v, 0.76 * v, [1.42, 2.0], undefined, 0.009);
  R.plate(-0.42 * v, 0.86, K.plate); R.oval('trim', CHROME, 0.4 * v, 1.12, 0.06, 0.06, 0.012);
  t.box(S.W - 0.2, 0.16, 0.12, GREY, 0, 0.5, S.z0 - 0.02);
  sideStrip(S, sk, 'trim', BLK, -2.3, -0.72, 1.3, 1.31, 0.004, 1);                                   // the slide rail of the side door
  K.side('trim', GREY, S.z0 + 0.5, S.z1 - 0.6, 0.62, 0.72, 0.008, 1);                               // the rubbing strip
}
// Isuzu NPR: a flat cab, lamps low at the corners, the name under the windscreen; a white box with a roller door
function kitTruck(K) {
  const { S, P, F, t, p } = K, w = F.hw;
  F.strip('trim', GRILLE, -0.8 * w, 0.8 * w, [0.98, 1.2], undefined, 0.006); F.bars(GREY, -0.78 * w, 0.78 * w, 1.0, 1.18, 3, 0.012);
  if (!K.lod) F.text('ISUZU', 0, 1.34, 0.09, CHROME);
  F.sym('trim', HEAD, 0.56 * w, 0.9 * w, [0.76, 0.93], undefined, 0.01); F.sym('trim', AMBER, 0.9 * w, 0.99 * w, [0.76, 0.93], undefined, 0.01);
  const bw = S.boxW, z0 = -S.L / 2, z1 = S.z0 - 0.12, y0 = 1.02, y1 = S.H, zm = (z0 + z1) / 2, len = z1 - z0, body = P.box ?? 0xe9e9e4;
  if (S.flat) {
    // the flatbed's fixed parts: the sub-frame the deck slides on, the tilt rams' mounts, tool boxes between the axles,
    // the wheel-lift under the tail, a headache-rack light bar on the cab roof
    const dk = 0x1b1d20, al = 0xc9ccd0;
    for (const s of [1, -1]) {
      t.box(0.14, 0.18, len + 0.2, dk, s * 0.5, y0 - 0.02, zm - 0.1);                                           // sub-frame rails
      t.box(0.5, 0.55, 1.5, al, s * (bw / 2 - 0.25), 0.95, -0.35);                                              // diamond-plate tool boxes
      t.box(0.02, 0.4, 1.3, 0x9a9da2, s * (bw / 2 + 0.005), 0.98, -0.35);
      t.box(0.04, 0.04, 0.08, CHROME, s * (bw / 2 + 0.02), 1.05, 0.25);                                         // their latches
      t.rod([s * 0.5, 0.7, -0.9], [s * 0.5, y0 - 0.05, -2.3], 0.06, 0x9a9da2, 10);                              // tilt rams
    }
    t.box(1.1, 0.16, 0.24, 0x2a2c30, 0, 0.5, z0 - 0.35); t.box(0.22, 0.18, 0.9, 0x2a2c30, 0, 0.56, z0 + 0.1);      // the wheel-lift, stowed
    for (const s of [1, -1]) t.box(0.14, 0.1, 0.36, 0xe8a317, s * 0.42, 0.5, z0 - 0.42);                       // its yellow forks
    t.box(1.7, 0.1, 0.26, 0x16171a, 0, 2.56, S.z0 + 0.7); for (const s of [-0.6, -0.2, 0.2, 0.6]) t.box(0.34, 0.1, 0.2, AMBER, s, 2.64, S.z0 + 0.7);   // the light bar
  } else if (P.box === 'tipper') {
    // a tipper (dump) body instead of the cargo box: a steel tub with ribbed sides, a headboard with a cab guard, a tailgate
    const col = P.paint, dk = 0x2a2c30, yb = y0 + 0.08, yt = 2.05, sw = 0.07;
    p.box(bw, 0.1, len, col, 0, yb, zm);                                                               // floor
    for (const s of [1, -1]) {
      p.box(sw, yt - yb, len, col, s * (bw / 2 - sw / 2), (yb + yt) / 2, zm);                         // sides
      p.box(0.1, 0.1, len + 0.06, col, s * (bw / 2 + 0.01), yt, zm);                                   // top rail
      for (let k = 0; k <= 5; k++) p.box(0.06, yt - yb - 0.1, 0.09, col, s * (bw / 2 + 0.03), (yb + yt) / 2, z0 + 0.12 + (len - 0.24) * k / 5);   // ribs
    }
    p.box(bw, yt - yb + 0.35, 0.08, col, 0, (yb + yt + 0.35) / 2, z1 - 0.04);                          // headboard
    p.box(bw - 0.3, 0.07, 0.95, col, 0, yt + 0.33, z1 + 0.4);                                          // cab guard
    p.box(bw - 0.1, yt - yb - 0.12, 0.07, col, 0, (yb + yt) / 2 - 0.02, z0 + 0.035);                   // tailgate
    for (const s of [1, -1]) t.box(0.05, 0.16, 0.1, dk, s * (bw / 2 - 0.12), yt - 0.02, z0 + 0.03);    // its hinges
    t.box(bw - 0.5, 0.05, 0.02, dk, 0, yb + 0.3, z0 - 0.006);
    t.rod([0, 0.9, z1 - 0.5], [0, yb, z1 - 1.5], 0.07, 0x9a9da2, 12);                                  // the tipping ram
  } else {
    p.box(bw, y1 - y0, len, body, 0, (y0 + y1) / 2, zm);
    for (const s of [1, -1]) { t.box(0.05, 0.05, len + 0.04, CHROME, s * (bw / 2 - 0.01), y1 - 0.01, zm); t.box(0.05, 0.07, len + 0.04, CHROME, s * (bw / 2 - 0.01), y0 + 0.01, zm); t.box(0.05, y1 - y0, 0.05, CHROME, s * (bw / 2 - 0.01), (y0 + y1) / 2, z0 + 0.01); t.box(0.05, y1 - y0, 0.05, CHROME, s * (bw / 2 - 0.01), (y0 + y1) / 2, z1 - 0.01); }
    for (let k = 1; k < 6; k++) t.box(bw - 0.16, 0.012, 0.01, 0x9a9da2, 0, y0 + (y1 - y0) * k / 6, z0 - 0.006);     // the roller door's slats
    t.box(bw - 0.1, 0.1, 0.03, DARK, 0, y0 + 0.05, z0 - 0.012); t.box(0.2, 0.05, 0.05, CHROME, 0, y0 + 0.2, z0 - 0.03);
  }
  if (P.accent != null && !S.flat) for (const s of [1, -1]) p.box(0.012, 0.42, len - 0.3, P.accent, s * (bw / 2 + 0.004), y0 + 0.5, zm);
  for (const s of [1, -1]) t.box(0.16, 0.24, S.L - 1.1, 0x1b1d20, s * 0.42, 0.78, -0.35);          // frame rails
  t.box(0.5, 0.34, 0.9, 0x23262a, 0.86, 0.66, 0.4); t.rod([-0.84, 0.66, -0.1], [-0.84, 0.66, 0.9], 0.24, 0x9a9da2, 14);   // battery box, fuel tank
  t.box(bw - 0.2, 0.1, 0.1, 0x1b1d20, 0, 0.56, z0 + 0.05); for (const s of [1, -1]) { t.box(0.08, 0.5, 0.1, 0x1b1d20, s * 0.6, 0.8, z0 + 0.06); t.box(0.2, 0.1, 0.03, TAIL, s * 0.95, 0.9, z0 - 0.0); t.box(0.1, 0.1, 0.03, AMBER, s * 0.78, 0.9, z0 - 0.0); }   // under-run bar and lamps
  t.box(0.31, 0.155, 0.012, PLATE, 0, 0.72, z0 - 0.0);
  if (P.box !== 'tipper') for (const x of [-0.3, 0, 0.3]) t.box(0.06, 0.04, 0.02, TAIL, x, y1 - 0.06, z0 - 0.012);         // the three marker lamps up high
  for (const s of [1, -1]) { t.box(0.5, 0.03, 1.2, 0x1b1d20, s * (bw / 2 - 0.3), S.wr * 2 + 0.1, S.rearAxles[0]); t.box(0.5, 0.45, 0.02, 0x1b1d20, s * (bw / 2 - 0.3), S.wr + 0.2, S.rearAxles[0] - 0.62); }   // mudguards and flaps
  t.box(S.W - 0.1, 0.22, 0.14, DARK, 0, 0.62, S.z1 + 0.02);                                        // bumper
  t.box(0.31, 0.155, 0.012, PLATE, 0, 0.62, S.z1 + 0.095);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) t.box(0.1, 0.04, 0.1, AMBER, x, S.top[1][1] + 0.07, S.z1 - 0.4);
  for (const s of [1, -1]) { t.box(0.03, 0.5, 0.03, DARK, s * (S.W / 2 + 0.16), 1.9, S.z1 - 0.28); t.box(0.04, 0.42, 0.2, DARK, s * (S.W / 2 + 0.2), 2.0, S.z1 - 0.3); }   // tall mirrors
  t.box(1.7, 0.02, 0.02, BLK, 0, 1.56, S.z1 + 0.07, 0, 0, 0.08);
}
// New Flyer Xcelsior: a deep windscreen under a lit destination board, round lamps, a bike rack; doors on the kerb side
function kitBus(K) {
  const { S, P, F, R, t, p, sk } = K, w = F.hw, v = R.hw, hw = S.W / 2;
  for (const [z, wd] of [[4.45, 1.2], [0.4, 1.3]]) { t.box(0.03, 2.1, wd, 0x10161c, -(hw + 0.004), 1.5, z); t.box(0.035, 2.1, 0.03, BLK, -(hw + 0.006), 1.5, z); t.box(0.035, 0.05, wd, CHROME, -(hw + 0.006), 2.58, z); }   // doors (kerb side)
  p.box(1.9, 0.2, 3.2, P.roof ?? P.paint, 0, S.H + 0.09, -2.2); p.box(1.7, 0.16, 1.8, P.roof ?? P.paint, 0, S.H + 0.07, 2.4);                 // roof units
  t.box(1.9, 0.26, 0.03, 0x14100a, 0, 2.72, S.z1 + 0.085);                                           // destination board
  if (K.lod) t.box(1.5, 0.12, 0.03, AMBER, 0, 2.72, S.z1 + 0.09);
  else { const dest = (K.P.dest && K.P.dest[1]) || '16 DOWNTOWN'; for (const [c0, c1, r] of pixRuns(dest).list) { const px = 0.024, ww = pixRuns(dest).w * px; t.box((c1 - c0) * px, px, 0.006, AMBER, (c0 + c1) / 2 * px - ww / 2, 2.72 + 0.072 - r * px, S.z1 + 0.1); } }
  for (const s of [1, -1]) { F.oval('trim', HEAD, s * 0.74 * w, 0.66, 0.085, 0.085, 0.012); F.oval('trim', HEAD, s * 0.54 * w, 0.66, 0.085, 0.085, 0.012); F.oval('trim', AMBER, s * 0.9 * w, 0.66, 0.05, 0.05, 0.012); }
  F.plate(0, 0.86, K.plate);
  for (const s of [1, -1]) { t.box(0.03, 0.4, 0.03, DARK, s * (hw + 0.2), 2.2, S.z1 - 0.1, 0, 0, s * -0.5); t.box(0.05, 0.4, 0.22, DARK, s * (hw + 0.3), 2.0, S.z1 - 0.06); }
  sideStrip(S, sk, 'paint', P.accent ?? 0x1d2a44, S.z0 + 0.4, S.z1 - 0.4, 0.74, 0.92, 0.009, 2);
  if (!K.lod) K.text('METRO', 3.2, 0.62, 0.2, P.accent ?? 0x1d2a44, 'paint', 0.012, [1]);
  t.box(S.W - 0.1, 0.2, 0.1, DARK, 0, 0.5, S.z1 + 0.06); t.box(S.W - 0.1, 0.2, 0.1, DARK, 0, 0.5, S.z0 - 0.03);
  for (const x of [-0.5, 0.5]) t.box(0.9, 0.012, 0.02, BLK, x, 1.2, S.z1 + 0.11, 0, 0, 0.9);
  // the bike rack, folded up against the front
  for (const s of [1, -1]) { t.rod([s * 0.75, 0.5, S.z1 + 0.14], [s * 0.75, 1.0, S.z1 + 0.2], 0.018, 0x1d1f23, 5); t.rod([s * 0.3, 0.5, S.z1 + 0.14], [s * 0.3, 1.0, S.z1 + 0.2], 0.018, 0x1d1f23, 5); }
  t.rod([-0.75, 1.0, S.z1 + 0.2], [0.75, 1.0, S.z1 + 0.2], 0.018, 0x1d1f23, 5); t.rod([-0.75, 0.75, S.z1 + 0.17], [0.75, 0.75, S.z1 + 0.17], 0.018, 0x1d1f23, 5);
  // rear: the engine door's grille, a stack of round lamps each side, marker lamps up high
  R.strip('trim', GRILLE, -0.62 * v, 0.62 * v, [0.62, 1.5], undefined, 0.006); R.bars(GREY, -0.6 * v, 0.6 * v, 0.64, 1.48, 9, 0.014);
  for (const s of [1, -1]) { R.oval('trim', TAIL, s * 0.82 * v, 1.0, 0.08, 0.08, 0.012); R.oval('trim', AMBER, s * 0.82 * v, 1.22, 0.08, 0.08, 0.012); R.oval('trim', TAIL, s * 0.82 * v, 1.44, 0.08, 0.08, 0.012); R.oval('trim', WHITE, s * 0.82 * v, 0.78, 0.06, 0.06, 0.012); R.oval('trim', TAIL, s * 0.86 * v, 2.86, 0.045, 0.045, 0.012); }
  R.plate(0, 1.72, K.plate);
  R.strip('trim', 0x14100a, -0.4 * v, 0.4 * v, [2.5, 2.74], undefined, 0.01); if (!K.lod) R.text((K.P.dest && K.P.dest[0]) || '16', 0, 2.62, 0.15, AMBER, 0.014);
}
const KITS = { lambo: kitLambo, urus: kitUrus, mclaren: kitMcLaren, p911: kitPorsche911, gt3rs: kitGT3RS, p918: kitP918, taycan: kitTaycan, cayenne: kitCayenne, hypercar: kitHypercar, gt3: kitGT3, lmp2: kitLmp2, cybercab: kitCybercab, sedan: kitSedan, taxi: kitTaxi, police: kitPolice, coupe: kitCoupe, super: kitSuper, electric: kitElectric, roadster: kitRoadster, suv: kitSuv, pickup: kitPickup, angular: kitAngular, van: kitVan, truck: kitTruck, bus: kitBus };

// ---- putting it together, with a cache ----
const _parts = new Map();
function specOf(type) {
  const S = ROADCAR_TYPES[type] || ROADCAR_TYPES.sedan;
  if (!S.allAxles) S.allAxles = [...S.axles];                // only the axles under the shell get an arch
  return S;
}
// { paint, trim, wheelsGeo } for a type in a colour. tint: the paint is left white (to be coloured per instance)
// cabin: clear glass in its own mesh, a lined shell and the inside (seats, dashboard, wheel)
function partsOf(type, color, accent, opts = {}) {
  const key = [type, opts.tint ? 'tint' : color, accent ?? '', opts.wheels ? 'w' : '', opts.box ?? '', opts.roof ?? '', opts.lod ? 'lod' : '', opts.hollow ? 'h' : '', opts.cabin ? 'c' : '', opts.stripe ?? '', opts.number ?? '', opts.dest ?? ''].join('|');
  if (_parts.has(key)) return _parts.get(key);
  const S = specOf(type), sk = new Skin(opts.hollow || opts.cabin);
  sk.cabin = !!opts.cabin;
  const P = { paint: opts.tint ? 0xffffff : color, accent: opts.tint ? null : accent, roof: opts.roof, box: opts.box, stripe: opts.stripe, number: opts.number, dest: opts.dest };
  shell(S, P, sk, opts.lod);
  details(S, P, sk, !!opts.lod);
  const spots = wheelSpots(S);
  if (opts.wheels) for (const [x, r, z, w, s] of spots) sk.trim.add(wheelGeometry(S.wheel, s, opts.lod ? 1 : 0).clone(), 0, new THREE.Matrix4().makeScale(w, r, r).setPosition(x, r, z));
  const out = { paint: sk.paint.geometry(), trim: sk.trim.geometry(), glass: opts.hollow || opts.cabin ? sk.glass.geometry() : null, spots, S };
  _parts.set(key, out);
  return out;
}
// lod: true gives the lighter version (fewer sections, plainer wheels) for traffic and car parks
export function roadCarGeometry(type, color, opts = {}) { return partsOf(type, color, opts.accent, { lod: true, ...opts, wheels: true }); }

// stripe: a band of that colour along the doors; hollow: clear glass and a shell seen from inside (add your own seats).
// A car built whole (not lod, not hollow) has clear glass and its inside: seats, dashboard, steering wheel.
export function buildRoadCar({ type = 'sedan', color = 0x8a8f96, accent = null, static: fixed = false, roof, box, lod = false, hollow = false, stripe, cabin, number, dest } = {}) {
  const withCabin = cabin ?? (!lod && !hollow);
  const g = new THREE.Group(), parts = partsOf(type, color, accent, { wheels: fixed, roof, box, lod, hollow, stripe, cabin: withCabin, number, dest });
  const paint = new THREE.Mesh(parts.paint, hollow ? PAINT_2S : ROADCAR_PAINT), trim = new THREE.Mesh(parts.trim, hollow ? TRIM_2S : ROADCAR_TRIM);
  paint.castShadow = trim.castShadow = true;
  g.add(paint, trim);
  if (parts.glass) { const gl = new THREE.Mesh(parts.glass, hollow ? COACH_GLASS : ROADCAR_GLASS); gl.renderOrder = 2; g.add(gl); }
  g.userData.wheels = [];
  g.userData.spec = parts.S;
  if (!fixed) for (const [x, r, z, w, s] of parts.spots) {
    const m = new THREE.Mesh(wheelGeometry(parts.S.wheel, s), ROADCAR_TRIM);
    m.scale.set(w, r, r); m.position.set(x, r, z); m.castShadow = true;
    g.add(m); g.userData.wheels.push(m);
  }
  return g;
}

// any number of standing cars of one type: two instanced meshes. list: [{ x, y, z, yaw, color }]
export function roadCarFleet(type, list) {
  const parts = partsOf(type, 0xffffff, null, { tint: true, wheels: true, lod: true }), n = list.length;
  const paint = new THREE.InstancedMesh(parts.paint, ROADCAR_PAINT, n), trim = new THREE.InstancedMesh(parts.trim, ROADCAR_TRIM, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  list.forEach((o, i) => {
    e.set(o.pitch || 0, o.yaw || 0, o.roll || 0, 'YXZ'); m.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e), one);
    paint.setMatrixAt(i, m); trim.setMatrixAt(i, m); paint.setColorAt(i, c.set(o.color ?? 0x8a8f96));
  });
  paint.instanceMatrix.needsUpdate = trim.instanceMatrix.needsUpdate = true;
  if (paint.instanceColor) paint.instanceColor.needsUpdate = true;
  paint.computeBoundingSphere(); trim.computeBoundingSphere();
  paint.castShadow = trim.castShadow = true;
  const g = new THREE.Group(); g.add(paint, trim);
  return g;
}
// the usual colours of cars in a car park
export const ROADCAR_COLORS = [0xe9e9e6, 0x1d1f24, 0x8a8f96, 0x5b6068, 0xb3161c, 0x2d5fa8, 0x23324a, 0x2b6b3a, 0xc9a227, 0x7a1f2e, 0xd9d2c0, 0x3b7f8c];
