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
// Designs are the game's own. No maker's badge, name or paint scheme.
//
//   buildRoadCar({ type, color, accent, static })   a Group; userData.wheels turn (rotation.x) unless static
//   roadCarFleet(type, [{ x, y, z, yaw, color }])   any number of parked ones in two draw calls
//   roadCarGeometry(type, color)                     { paint, trim } geometries, cached (for merged traffic)
//   setRoadCarNight(0..1)                            lamps of every road car light up
//   ROADCAR_TYPES[type]                              sizes: L, W, H, axles, wr (wheel radius), seat
import * as THREE from 'three';
import { Bake } from './f1car.js';
import { COACH_GLASS } from './materials.js';

// ---- colours that mean something to the trim shader (see TRIM_MAT below) ----
const GLASS = 0x1c2836, DARK = 0x16181b, RUBBER = 0x363638, CHROME = 0xc9ccd2, PLATE = 0xe8e8e2;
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
  float bright = smoothstep( 0.62, 0.72, L ) * ( 1.0 - smoothstep( 0.08, 0.16, mx - mn ) );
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
export function setRoadCarNight(n) { NIGHT.value = Math.max(0, Math.min(1, n || 0)); }

// ---- the types ----
// top: the side outline of the top of the body, [z, y] from the back to the front
// win: side windows [zBack, zFront];  screenF / screenR: where the top surface is glass (windscreen, rear window)
const BASE = {
  clear: 0.2, belt: 0.93, wr: 0.33, ww: 0.225, tumble: 0.3, crown: 0.035, round: 0.07, shoulder: 0.035, rail: 0.085, edge: 0.06,
  endF: 0.45, endR: 0.4, taperF: 0.17, taperR: 0.13, bowF: 0.11, bowR: 0.07, liftF: 0.07, liftR: 0.1,
  lowT: [0, 0.22, 0.45, 0.68, 0.88], wheel: 'alloy', doors: [], win: [], pillars: [],
};
const sedanFront = (i, u) => (i === 0 ? 'dark' : i === 1 ? (Math.abs(u) < 0.62 ? 'grille' : 'paint') : i === 2 ? (Math.abs(u) < 0.2 ? 'plate' : 'paint') : i === 3 ? (Math.abs(u) > 0.5 ? 'head' : 'grille') : 'paint');
const sedanRear = (i, u) => (i === 0 ? 'dark' : i === 2 ? (Math.abs(u) < 0.2 ? 'plate' : 'paint') : i === 3 ? (Math.abs(u) > 0.4 ? 'tail' : 'paint') : 'paint');
const barFront = (i, u) => (i === 0 ? 'dark' : i === 1 ? (Math.abs(u) < 0.5 ? 'grille' : 'paint') : i === 3 ? 'head' : 'paint');
const barRear = (i, u) => (i === 0 ? 'dark' : i === 3 ? 'tail' : i === 1 && Math.abs(u) < 0.2 ? 'plate' : 'paint');
const truckFront = (i, u) => (i === 0 ? 'dark' : i === 1 ? (Math.abs(u) > 0.55 ? 'head' : 'chrome') : i === 2 ? (Math.abs(u) < 0.2 ? 'plate' : 'grille') : i === 3 ? 'grille' : 'paint');
const truckRear = (i, u) => (i === 0 ? 'dark' : i === 1 ? (Math.abs(u) < 0.2 ? 'plate' : 'chrome') : i === 3 ? (Math.abs(u) > 0.62 ? 'tail' : 'paint') : 'paint');

const SEDAN = {
  L: 4.75, W: 1.84, H: 1.45, axles: [1.445, -1.355],
  top: [[-2.375, 0.8], [-1.75, 1.02], [-0.95, 1.43], [0.15, 1.45], [0.98, 1.0], [2.0, 0.86], [2.375, 0.7]],
  win: [[-1.6, -0.4], [-0.32, 0.9]], pillars: [[-0.4, -0.32]], screenF: [0.15, 0.98], screenR: [-1.75, -0.95],
  doors: [-1.42, -0.36, 0.86], mirror: 0.82, front: sedanFront, rear: sedanRear, wrapF: [0.34, 3], wrapR: [0.3, 3],
  seat: { x: 0.38, y: 0.52, z: 0.2 },
};
export const ROADCAR_TYPES = {
  sedan: SEDAN,
  taxi: { ...SEDAN, kit: 'taxi' },
  police: { ...SEDAN, kit: 'police' },
  // a stout two-door coupe
  coupe: {
    L: 4.5, W: 1.88, H: 1.3, belt: 0.87, wr: 0.34, ww: 0.25, axles: [1.36, -1.3],
    top: [[-2.25, 0.9], [-1.72, 0.93], [-0.7, 1.28], [0.02, 1.3], [0.86, 0.94], [1.9, 0.8], [2.25, 0.64]],
    win: [[-1.05, 0.8]], screenF: [0.02, 0.86], screenR: [-1.72, -0.7], doors: [-0.5, 0.78], mirror: 0.72,
    front: sedanFront, rear: sedanRear, wrapF: [0.34, 3], wrapR: [0.3, 3], kit: 'coupe', seat: { x: 0.38, y: 0.45, z: 0 },
  },
  // a low, wide mid-engined supercar: the cabin far forward, wide hips over big back wheels, a dark canopy
  super: {
    L: 4.74, W: 2.04, H: 1.11, clear: 0.11, belt: 0.74, wr: 0.34, wrs: [0.34, 0.37], ww: 0.27, wws: [0.27, 0.34], tumble: 0.5, crown: 0.03, axles: [1.42, -1.33], wheel: 'sport',
    taperF: 0.3, endF: 0.75, bowF: 0.16, liftF: 0.02, taperR: 0.08, bowR: 0.05, liftR: 0.16, hips: [-1.3, 0.035, 0.75], waist: [0.1, 0.05, 0.7],
    lowT: [0, 0.3, 0.55, 0.8, 0.92],
    top: [[-2.37, 0.9], [-1.7, 0.93], [-0.45, 1.09], [0.3, 1.11], [1.3, 0.66], [1.95, 0.56], [2.37, 0.44]],
    win: [[-0.4, 1.12]], screenF: [0.3, 1.3], screenR: [-1.7, -0.45], doors: [-0.4, 1.05], mirror: 1.0, roofDark: true,
    front: (i, u) => (i === 0 ? 'dark' : i <= 2 ? (Math.abs(u) > 0.3 ? 'grille' : 'paint') : i === 3 ? 'paint' : (Math.abs(u) > 0.4 ? 'head' : 'paint')),
    rear: (i, u) => (i === 0 ? 'dark' : i <= 2 ? 'grille' : i === 3 ? 'tail' : 'paint'),
    wrapF: [0.5, 4], wrapR: [0.25, 3], kit: 'super', flush: true, seat: { x: 0.38, y: 0.34, z: 0.3 },
  },
  // a smooth electric fastback: no grille, a glass roof, a light bar across each end
  electric: {
    L: 4.72, W: 1.85, H: 1.44, axles: [1.44, -1.43], wheel: 'disc', taperF: 0.19,
    top: [[-2.36, 0.94], [-2.0, 1.03], [-0.75, 1.42], [0.2, 1.44], [1.05, 1.0], [2.0, 0.85], [2.36, 0.68]],
    win: [[-1.7, -0.4], [-0.32, 0.95]], pillars: [[-0.4, -0.32]], screenF: [-0.75, 1.05], screenR: [-2.0, -0.75],
    doors: [-1.4, -0.36, 0.9], mirror: 0.86, front: (i) => (i === 0 ? 'dark' : i === 3 ? 'head' : 'paint'), rear: barRear, wrapF: [0.3, 3], wrapR: [0.3, 3],
    flush: true, seat: { x: 0.38, y: 0.52, z: 0.2 },
  },
  // a low open-looking two-seater with a wing (the stunt car)
  roadster: {
    L: 4.36, W: 1.9, H: 1.16, clear: 0.14, belt: 0.76, wr: 0.36, ww: 0.28, tumble: 0.4, axles: [1.3, -1.38], taperF: 0.22, bowF: 0.16, liftF: 0.03,
    top: [[-2.18, 0.8], [-1.5, 0.86], [-0.55, 1.14], [0.2, 1.16], [1.12, 0.72], [1.8, 0.6], [2.18, 0.48]],
    win: [[-0.5, 0.95]], screenF: [-0.55, 1.12], screenR: [-1.5, -0.55], doors: [-0.45, 0.9], mirror: 0.85,
    front: (i) => (i === 0 ? 'dark' : i === 3 ? 'head' : 'paint'), rear: (i) => (i === 0 ? 'dark' : i <= 2 ? 'grille' : i === 3 ? 'tail' : 'paint'),
    wrapF: [0.3, 3], wrapR: [0.2, 3], kit: 'roadster', flush: true, seat: { x: 0.38, y: 0.36, z: 0.1 },
  },
  suv: {
    L: 4.9, W: 1.95, H: 1.78, clear: 0.27, belt: 1.08, wr: 0.38, ww: 0.255, tumble: 0.2, axles: [1.52, -1.42], cladding: true, taperF: 0.13, taperR: 0.09, bowF: 0.09,
    top: [[-2.45, 1.16], [-2.18, 1.73], [0.3, 1.76], [1.18, 1.17], [2.1, 1.06], [2.45, 0.93]],
    win: [[-2.05, -1.42], [-1.3, -0.36], [-0.28, 1.08]], pillars: [[-1.42, -1.3], [-0.36, -0.28]], screenF: [0.3, 1.18], screenR: [-2.45, -2.18],
    doors: [-1.36, -0.32, 1.04], mirror: 1.0, front: sedanFront, rear: sedanRear, wrapF: [0.3, 3], wrapR: [0.24, 3], kit: 'suv', seat: { x: 0.4, y: 0.72, z: 0.3 },
  },
  pickup: {
    L: 5.7, W: 2.02, H: 1.9, clear: 0.3, belt: 1.16, wr: 0.4, ww: 0.275, tumble: 0.18, axles: [1.82, -1.72], cladding: true, taperF: 0.1, taperR: 0.03, bowF: 0.08, bowR: 0.02, liftF: 0.1, liftR: 0.04,
    top: [[-2.85, 1.4], [-0.6, 1.4], [-0.48, 1.88], [0.72, 1.9], [1.5, 1.27], [2.5, 1.2], [2.85, 1.04]], round: 0.05,
    bed: [-2.76, -0.6], bedFloor: 0.86, win: [[-0.4, 0.34], [0.42, 1.4]], pillars: [[0.34, 0.42]], screenF: [0.72, 1.5],
    doors: [-0.44, 0.38, 1.38], mirror: 1.32, front: truckFront, rear: truckRear, wrapF: [0.26, 3], wrapR: [0.14, 3], kit: 'pickup', seat: { x: 0.42, y: 0.82, z: 0.8 },
  },
  // an angular stainless pickup: flat planes, one peak
  angular: {
    L: 5.68, W: 2.1, H: 1.8, clear: 0.34, belt: 1.12, wr: 0.44, ww: 0.3, tumble: 0.2, crown: 0, round: 0, flat: true, wheel: 'disc', axles: [1.82, -1.82],
    taperF: 0.03, taperR: 0.02, bowF: 0, bowR: 0, liftF: 0.14, liftR: 0.1, endF: 0.3, endR: 0.3, lowT: [0, 0.3, 0.62, 0.86],
    top: [[-2.84, 1.2], [0.2, 1.8], [2.2, 1.05], [2.84, 0.94]],
    win: [[-1.0, -0.25], [-0.17, 1.2]], pillars: [[-0.25, -0.17]], screenF: [0.2, 1.75], doors: [-1.0, -0.2, 1.3],
    front: (i) => (i === 0 ? 'dark' : i === 3 ? 'head' : 'paint'), rear: (i) => (i === 0 ? 'dark' : i === 3 ? 'tail' : 'paint'), kit: 'angular', seat: { x: 0.44, y: 0.8, z: 0.5 },
  },
  van: {
    L: 5.5, W: 2.0, H: 2.42, clear: 0.26, belt: 1.22, wr: 0.36, ww: 0.24, tumble: 0.12, axles: [1.83, -1.6], taperF: 0.12, taperR: 0.04, bowF: 0.1, bowR: 0.02, wheel: 'steel',
    top: [[-2.75, 2.34], [-2.6, 2.4], [1.25, 2.42], [2.1, 1.3], [2.55, 1.14], [2.75, 0.98]],
    win: [[1.0, 1.95]], screenF: [1.25, 2.1], doors: [0.92, 1.98, -0.7], mirror: 1.9, front: sedanFront, rear: truckRear, wrapF: [0.26, 3], wrapR: [0.1, 3], kit: 'van', seat: { x: 0.45, y: 0.9, z: 1.4 },
  },
  // a box truck: a flat-fronted cab (the shell) and a cargo body on a frame (kit)
  truck: {
    L: 6.9, W: 2.3, H: 3.3, clear: 0.5, belt: 1.5, wr: 0.45, ww: 0.3, tumble: 0.08, crown: 0.05, axles: [2.55], rearAxles: [-1.9], dual: true, wheel: 'truck',
    z0: 1.45, boxW: 2.44, taperF: 0.05, taperR: 0, bowF: 0.06, bowR: 0, liftF: 0.05, liftR: 0, endF: 0.3, endR: 0.2,
    top: [[1.45, 2.5], [3.2, 2.5], [3.45, 2.42]], capGlassF: true,
    win: [[2.2, 3.2]], doors: [2.1, 3.25], mirror: 3.2, front: truckFront, rear: () => 'dark', kit: 'truck', seat: { x: 0.55, y: 1.25, z: 2.6 },
  },
  // a city bus
  bus: {
    L: 10.8, W: 2.5, H: 3.1, clear: 0.34, belt: 1.02, wr: 0.48, ww: 0.3, tumble: 0.03, crown: 0.07, axles: [2.75, -2.65], wheel: 'truck', rail: 0.5,
    taperF: 0.05, taperR: 0.04, bowF: 0.1, bowR: 0.05, liftF: 0.04, liftR: 0.06, endF: 0.4, endR: 0.35,
    top: [[-5.4, 2.98], [-5.2, 3.04], [5.1, 3.04], [5.4, 2.96]], capGlassF: true, capGlassR: true,
    win: [[-4.9, -3.5], [-3.4, -1.95], [-1.85, -0.4], [-0.3, 1.1], [1.2, 2.6], [2.7, 3.85], [3.95, 5.15]],
    pillars: [[-3.5, -3.4], [-1.95, -1.85], [-0.4, -0.3], [1.1, 1.2], [2.6, 2.7], [3.85, 3.95]],
    front: (i, u) => (i === 0 ? 'dark' : i === 1 ? (Math.abs(u) > 0.6 ? 'head' : 'paint') : i === 2 && Math.abs(u) < 0.2 ? 'plate' : 'paint'),
    rear: (i, u) => (i === 0 ? 'dark' : i === 3 ? (Math.abs(u) > 0.7 ? 'tail' : 'grille') : i === 1 && Math.abs(u) < 0.2 ? 'plate' : 'paint'), kit: 'bus', seat: { x: 0.7, y: 1.0, z: 4.2 },
  },
};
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
  constructor(hollow) { this.paint = new Bake(); this.trim = new Bake(); this.glass = hollow ? new Bake() : this.trim; }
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
      else cls = inAny([S.screenF, S.screenR].filter(Boolean), zc) ? 'glass' : S.roofDark && hA[iEdge][1] > S.belt + 0.2 ? 'grille' : 'roof';
      const [mesh, color] = look(cls, P);
      const a = G[j][k], b = G[j + 1][k], c = G[j][k + 1], d = G[j + 1][k + 1];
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

// ---- wheels: a unit wheel (radius 1, width 1) with a rounded tyre, a dished rim, spokes on the outer face ----
const _wheelGeo = new Map();
function wheelGeometry(style, side, lod = 0) {
  const key = style + side + lod;
  if (_wheelGeo.has(key)) return _wheelGeo.get(key);
  const b = new Bake(), SEG = lod ? 10 : 14, rot = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  const lathe = (pts, color) => b.add(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), SEG), color, rot);
  lathe(lod ? [[0.6, -0.5], [0.94, -0.5], [1, -0.3], [1, 0.3], [0.94, 0.5], [0.6, 0.5]] : [[0.6, -0.5], [0.9, -0.5], [0.98, -0.42], [1, -0.26], [1, 0.26], [0.98, 0.42], [0.9, 0.5], [0.6, 0.5]], RUBBER);
  const rim = style === 'truck' ? 0xd9dbde : CHROME, deep = style === 'truck' ? 0.18 : 0.36;
  // outer face (toward +x after the turn when side = 1)
  const o = side;
  // a face is written for the +x side from the rim inward (so it faces out), and mirrored for the other side
  const mir = (pts) => pts.map(([r, x]) => [r, -x]).reverse();
  const face = (pts, color) => lathe(o > 0 ? pts : mir(pts), color);
  face([[0.6, 0.5], [0.56, deep], [0.0, deep]], style === 'alloy' || style === 'sport' ? 0x1f2125 : rim);
  if (!lod) lathe(o > 0 ? mir([[0.6, 0.5], [0.5, 0.3], [0.0, 0.3]]) : [[0.6, 0.5], [0.5, 0.3], [0.0, 0.3]], 0x1a1b1e);   // the inner face
  if (style === 'alloy') {
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, m = new THREE.Matrix4().makeRotationX(a).setPosition(o * (deep + 0.02), Math.sin(a) * -0.33, Math.cos(a) * 0.33); b.add(new THREE.BoxGeometry(0.05, 0.13, 0.5), CHROME, m); }
    if (!lod) face([[0.15, deep], [0.13, deep + 0.07], [0.0, deep + 0.07]], CHROME);
    face([[0.6, 0.5], [0.5, deep + 0.03]], CHROME);
  } else if (style === 'sport') {                                                                      // thin dark spokes, a bright lip
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, m = new THREE.Matrix4().makeRotationX(a).setPosition(o * (deep + 0.02), Math.sin(a) * -0.34, Math.cos(a) * 0.34); b.add(new THREE.BoxGeometry(0.05, 0.06, 0.5), 0x2b2d31, m); }
    face([[0.14, deep], [0.12, deep + 0.08], [0.0, deep + 0.08]], 0xb3161c);
    face([[0.6, 0.5], [0.57, deep + 0.03]], CHROME);
  } else if (style === 'disc') {
    face([[0.5, deep], [0.44, deep + 0.03], [0.0, deep + 0.03]], 0x2a2c31);
    face([[0.12, deep + 0.03], [0.1, deep + 0.05], [0.0, deep + 0.05]], CHROME);
  } else {                                                                                             // steel and truck: a hub with a ring of nuts
    face([[0.24, deep], [0.2, deep + 0.12], [0.0, deep + 0.12]], style === 'truck' ? 0x9a9da2 : 0x2a2c31);
    if (!lod) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.box(0.05, 0.06, 0.06, 0x70747a, o * (deep + 0.02), Math.sin(a) * 0.34, Math.cos(a) * 0.34); }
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

// ---- the small parts for each kind ----
function details(S, P, sk) {
  const t = sk.trim, p = sk.paint, hwAt = (z) => plan(S, z).hw;
  // door lines and handles
  const sillY = S.clear + 0.06;
  for (const z of S.doors) sideStrip(S, sk, 'trim', 0x0c0d0f, z - 0.007, z + 0.007, sillY, Math.min(S.belt, topY(S, z) - 0.04) - 0.01);
  if (!S.flush) for (let i = 0; i + 1 < S.doors.length; i++) {
    const z = S.doors[i] + 0.16, y = S.belt - 0.1;
    for (const s of [1, -1]) t.box(0.03, 0.028, 0.15, CHROME, s * (sideX(S, z, y) + 0.008), y, z);
  }
  // mirrors
  if (S.mirror != null) { const z = S.mirror, y = Math.min(S.belt, topY(S, z) - 0.04) + 0.07; for (const s of [1, -1]) { const x = sideX(S, z, y - 0.07); p.box(0.2, 0.12, 0.09, P.paint, s * (x + 0.11), y, z, 0, s * 0.12, 0); t.box(0.012, 0.1, 0.17, GLASS, s * (x + 0.115), y, z - 0.05, 0, s * 0.12 + Math.PI / 2, 0); t.box(0.1, 0.03, 0.05, DARK, s * (x + 0.02), y - 0.04, z); } }
  // wipers on a sloped windscreen
  if (S.screenF && !S.capGlassF && S.name !== 'angular') { const z = S.screenF[1] - 0.06, y = topY(S, z) + 0.035; for (const x of [-0.42, 0.18]) t.box(0.5, 0.012, 0.02, 0x0c0d0f, x, y, z, 0, 0.12, 0); }
  // number plates stand a little proud (the cells are already painted)
  // exhaust
  if (!S.flush && S.kit !== 'truck' && S.kit !== 'bus') { const z = S.z0 + 0.06; for (const x of S.kit === 'super' || S.kit === 'coupe' ? [-0.45, 0.45] : [0.5]) t.rod([x, S.clear + 0.04, z + 0.25], [x, S.clear + 0.04, z - 0.05], 0.035, CHROME, 8); }
  if (P.stripe != null && S.doors.length > 1) sideStrip(S, sk, 'paint', P.stripe, Math.min(...S.doors) + 0.02, Math.max(...S.doors) - 0.02, S.belt - 0.24, S.belt - 0.13, 0.009, 2);
  const kit = S.kit;
  if (kit === 'taxi') {
    p.box(0.52, 0.16, 0.2, 0xf4f0e2, 0, S.H + 0.105, -0.3); t.box(0.3, 0.03, 0.12, DARK, 0, S.H + 0.02, -0.3);
    sideStrip(S, sk, 'trim', 0x1a1c20, S.doors[0] + 0.02, S.doors[2] - 0.02, 0.56, 0.68, 0.009, 2);
  }
  if (kit === 'police') {
    t.box(1.12, 0.05, 0.3, DARK, 0, S.H + 0.05, -0.25); t.box(0.46, 0.1, 0.24, 0xc8161c, -0.3, S.H + 0.12, -0.25); t.box(0.46, 0.1, 0.24, 0x1f55c8, 0.3, S.H + 0.12, -0.25); t.box(0.12, 0.1, 0.24, 0xe9eef2, 0, S.H + 0.12, -0.25);
    sideStrip(S, sk, 'paint', 0xf2f2ee, S.doors[0] + 0.02, S.doors[2] - 0.02, sillY + 0.02, S.belt - 0.03, 0.009, 6);
    for (const s of [1, -1]) t.box(0.05, 0.36, 0.05, DARK, s * 0.42, 0.52, S.z1 + 0.1); t.box(0.95, 0.05, 0.05, DARK, 0, 0.66, S.z1 + 0.11); t.box(0.95, 0.05, 0.05, DARK, 0, 0.42, S.z1 + 0.11);
  }
  if (kit === 'coupe') {
    const acc = P.accent ?? 0xf2efe6;
    for (const x of [-0.42, 0.14]) for (const [a, b] of [[S.z0 + 0.08, S.screenR[0] - 0.04], [S.screenR[1] + 0.04, S.screenF[0] - 0.04], [S.screenF[1] + 0.04, S.z1 - 0.12]]) topStrip(S, sk, 'paint', acc, x, x + 0.28, a, b);
    t.box(1.66, 0.03, 0.2, 0x111214, 0, 1.0, S.z0 + 0.06, 0.2);                                       // a ducktail lip
    t.box(1.7, 0.05, 0.3, 0x111214, 0, S.clear + 0.03, S.z1 - 0.02);                                  // splitter
  }
  if (kit === 'roadster') {
    const yW = 1.1, zW = S.z0 + 0.22;
    for (const s of [1, -1]) { t.box(0.04, yW - 0.82, 0.22, 0x111214, s * 0.62, (yW + 0.84) / 2, zW, 0.25); t.box(0.03, 0.2, 0.44, 0x111214, s * (S.W / 2 - 0.06), yW - 0.05, zW - 0.02); }
    p.box(S.W - 0.1, 0.035, 0.36, P.paint, 0, yW, zW - 0.02, -0.12);
    for (const s of [1, -1]) { const z = -0.75; t.box(0.02, 0.22, 0.5, 0x0e0f11, s * (sideX(S, z, 0.5) + 0.004), 0.5, z, 0, s * -0.1, 0); }   // side intakes
    t.box(S.W * 0.8, 0.04, 0.3, 0x111214, 0, S.clear + 0.02, S.z1 - 0.04);
  }
  if (kit === 'super') {
    const CARB = 0x111214, hwR = hwAt(-1.3), zT = S.z0;
    // the wing: a wide blade high over the tail on two swept pylons, with end plates
    const yW = 1.3, zW = zT + 0.12;
    for (const s of [1, -1]) { t.box(0.035, 0.46, 0.2, CARB, s * 0.5, 1.1, zW + 0.12, 0.42); t.box(0.025, 0.24, 0.5, CARB, s * (hwR - 0.03), yW - 0.04, zW - 0.02); }
    p.box(hwR * 2 - 0.06, 0.03, 0.4, P.paint, 0, yW, zW - 0.02, -0.14); t.box(hwR * 2 - 0.1, 0.02, 0.12, CARB, 0, yW + 0.06, zW - 0.22, -0.5);
    // louvres over the engine, and a scoop on the roof
    for (let k = 0; k < 6; k++) { const z = -0.62 - k * 0.17; t.box(0.86, 0.016, 0.11, CARB, 0, topY(S, z) + 0.035, z, 0.32); }
    t.box(0.3, 0.07, 0.46, CARB, 0, S.H + 0.045, -0.3, -0.12); t.box(0.26, 0.045, 0.02, 0x050506, 0, S.H + 0.075, -0.075);
    // big intakes cut into the sides behind the doors, with a blade
    sideStrip(S, sk, 'trim', 0x050506, -1.0, -0.42, 0.36, 0.66, 0.006, 3);
    sideStrip(S, sk, 'paint', P.accent ?? P.paint, -1.02, -0.4, 0.66, 0.7, 0.012, 1);
    // skirts, a deep front splitter with corner fins
    for (const s of [1, -1]) t.box(0.06, 0.07, 2.2, CARB, s * (hwAt(0) + 0.0), S.clear + 0.03, 0.05);
    t.box(S.W * 0.86, 0.03, 0.5, CARB, 0, S.clear - 0.02, S.z1 - 0.1); for (const s of [1, -1]) { t.box(0.02, 0.1, 0.3, CARB, s * 0.84, S.clear + 0.03, S.z1 - 0.22); t.box(0.22, 0.015, 0.16, CARB, s * 0.84, 0.36, S.z1 - 0.42, -0.25, 0, s * -0.2); }
    // the diffuser: a ramp and five fins under the tail; four pipes in the middle
    t.box(1.5, 0.02, 0.6, CARB, 0, 0.26, zT + 0.2, 0.32); for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) t.box(0.02, 0.2, 0.56, CARB, x, 0.22, zT + 0.2, 0.32);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) { t.rod([x, 0.5, zT + 0.2], [x, 0.5, zT - 0.05], 0.055, CHROME, 10); t.rod([x, 0.5, zT - 0.02], [x, 0.5, zT - 0.056], 0.04, 0x050506, 10); }
    // a pin stripe along the sill and bonnet vents
    if (P.accent != null) sideStrip(S, sk, 'paint', P.accent, -0.9, 1.3, S.clear + 0.1, S.clear + 0.135, 0.009, 1);
    for (const s of [1, -1]) t.box(0.3, 0.012, 0.34, 0x050506, s * 0.45, topY(S, 1.75) + 0.03, 1.75, 0.16, s * 0.25, 0);
  }
  if (kit === 'suv') {
    for (const s of [1, -1]) { t.rod([s * 0.72, S.H + 0.045, -1.9], [s * 0.72, S.H + 0.045, 0.1], 0.02, CHROME, 6); for (const z of [-1.8, 0]) t.box(0.04, 0.05, 0.06, DARK, s * 0.72, S.H + 0.02, z); }
  }
  if (kit === 'pickup') {
    t.box(S.W - 0.16, 0.2, 0.14, CHROME, 0, 0.62, S.z1 + 0.03); t.box(S.W - 0.1, 0.2, 0.14, CHROME, 0, 0.62, S.z0 - 0.03);     // bumpers
    t.box(1.2, 0.34, 0.02, GLASS, 0, 1.6, -0.555);                                                    // rear cab window
    for (const s of [1, -1]) t.box(0.05, 0.1, 0.3, AMBER, s * (hwAt(1.9) - 0.01), 0.98, S.z1 - 0.5, 0, s * 0.1, 0);
  }
  if (kit === 'angular') {
    for (const z of S.allAxles) for (const s of [1, -1]) for (const dz of [-1, 1]) t.box(0.03, 0.4, 0.08, DARK, s * (S.W / 2 + 0.004), S.wr + 0.25, z + dz * (archR(S) + 0.02), dz * 0.5);
    t.box(S.W - 0.3, 0.02, 2.2, 0x2a2d31, 0, 1.52, -1.6, -Math.atan2(0.6, 3.04));                     // the cover over the bed
  }
  if (kit === 'van') {
    for (const s of [1, -1]) sideStrip(S, sk, 'trim', 0x0c0d0f, -2.3, -0.72, 1.3, 1.31, 0.004, 1);    // the slide rail of the side door
    t.box(0.02, 1.5, 0.014, 0x0c0d0f, 0, 1.25, S.z0 - 0.022);                                        // the join of the back doors
    t.box(S.W - 0.2, 0.16, 0.12, DARK, 0, 0.52, S.z0 - 0.02);
  }
  if (kit === 'truck') {
    const bw = S.boxW, z0 = -S.L / 2, z1 = S.z0 - 0.12, y0 = 1.02, y1 = S.H, zm = (z0 + z1) / 2, len = z1 - z0, body = P.box ?? 0xe9e9e4;
    p.box(bw, y1 - y0, len, body, 0, (y0 + y1) / 2, zm);
    for (const s of [1, -1]) { t.box(0.05, 0.05, len + 0.04, CHROME, s * (bw / 2 - 0.01), y1 - 0.01, zm); t.box(0.05, 0.07, len + 0.04, CHROME, s * (bw / 2 - 0.01), y0 + 0.01, zm); t.box(0.05, y1 - y0, 0.05, CHROME, s * (bw / 2 - 0.01), (y0 + y1) / 2, z0 + 0.01); t.box(0.05, y1 - y0, 0.05, CHROME, s * (bw / 2 - 0.01), (y0 + y1) / 2, z1 - 0.01); }
    for (let k = 1; k < 6; k++) t.box(bw - 0.16, 0.012, 0.01, 0x9a9da2, 0, y0 + (y1 - y0) * k / 6, z0 - 0.006);     // the roller door's slats
    t.box(bw - 0.1, 0.1, 0.03, DARK, 0, y0 + 0.05, z0 - 0.012); t.box(0.2, 0.05, 0.05, CHROME, 0, y0 + 0.2, z0 - 0.03);
    if (P.accent != null) for (const s of [1, -1]) p.box(0.012, 0.42, len - 0.3, P.accent, s * (bw / 2 + 0.004), y0 + 0.5, zm);
    for (const s of [1, -1]) t.box(0.16, 0.24, S.L - 1.1, 0x1b1d20, s * 0.42, 0.78, -0.35);          // frame rails
    t.box(0.5, 0.34, 0.9, 0x23262a, 0.86, 0.66, 0.4); t.rod([-0.84, 0.66, -0.1], [-0.84, 0.66, 0.9], 0.24, 0x9a9da2, 14);   // battery box, fuel tank
    t.box(bw - 0.2, 0.1, 0.1, 0x1b1d20, 0, 0.56, z0 + 0.05); for (const s of [1, -1]) { t.box(0.08, 0.5, 0.1, 0x1b1d20, s * 0.6, 0.8, z0 + 0.06); t.box(0.2, 0.1, 0.03, TAIL, s * 0.95, 0.9, z0 - 0.0); }   // under-run bar and lamps
    for (const s of [1, -1]) { t.box(0.5, 0.03, 1.2, 0x1b1d20, s * (bw / 2 - 0.3), S.wr * 2 + 0.1, S.rearAxles[0]); t.box(0.5, 0.45, 0.02, 0x1b1d20, s * (bw / 2 - 0.3), S.wr + 0.2, S.rearAxles[0] - 0.62); }   // mudguards and flaps
    t.box(S.W - 0.1, 0.22, 0.14, DARK, 0, 0.62, S.z1 + 0.02);                                        // bumper
    for (const s of [1, -1]) t.box(0.3, 0.05, 0.16, AMBER, s * 0.6, S.top[1][1] + 0.08, S.z1 - 0.4);
    for (const s of [1, -1]) { t.box(0.03, 0.5, 0.03, DARK, s * (S.W / 2 + 0.16), 1.9, S.z1 - 0.28); t.box(0.04, 0.42, 0.2, DARK, s * (S.W / 2 + 0.2), 2.0, S.z1 - 0.3); }   // tall mirrors
    t.box(1.7, 0.02, 0.02, 0x0c0d0f, 0, 1.56, S.z1 + 0.07, 0, 0, 0.08);
  }
  if (kit === 'bus') {
    const hw = S.W / 2;
    for (const [z, w] of [[4.45, 1.2], [0.4, 1.3]]) { t.box(0.03, 2.1, w, 0x10161c, hw + 0.004, 1.5, z); t.box(0.035, 2.1, 0.03, 0x0c0d0f, hw + 0.006, 1.5, z); t.box(0.035, 0.05, w, CHROME, hw + 0.006, 2.58, z); }   // doors (right side)
    p.box(1.9, 0.2, 3.2, P.roof ?? P.paint, 0, S.H + 0.09, -2.2); p.box(1.7, 0.16, 1.8, P.roof ?? P.paint, 0, S.H + 0.07, 2.4);                 // roof units
    t.box(1.9, 0.26, 0.03, 0x14100a, 0, 2.72, S.z1 + 0.085); t.box(1.5, 0.12, 0.03, AMBER, 0, 2.72, S.z1 + 0.09);                             // destination board
    for (const s of [1, -1]) { t.box(0.03, 0.4, 0.03, DARK, s * (hw + 0.2), 2.2, S.z1 - 0.1, 0, 0, s * -0.5); t.box(0.05, 0.4, 0.22, DARK, s * (hw + 0.3), 2.0, S.z1 - 0.06); }
    for (const s of [1, -1]) sideStrip(S, sk, 'paint', P.accent ?? P.paint, S.z0 + 0.4, S.z1 - 0.4, 0.74, 0.92, 0.009, 2);
    t.box(S.W - 0.1, 0.2, 0.1, DARK, 0, 0.5, S.z1 + 0.06); t.box(S.W - 0.1, 0.2, 0.1, DARK, 0, 0.5, S.z0 - 0.03);
    for (const x of [-0.5, 0.5]) t.box(0.9, 0.012, 0.02, 0x0c0d0f, x, 1.2, S.z1 + 0.11, 0, 0, 0.9);
  }
}

// ---- putting it together, with a cache ----
const _parts = new Map();
function specOf(type) {
  const S = ROADCAR_TYPES[type] || ROADCAR_TYPES.sedan;
  if (!S.allAxles) S.allAxles = [...S.axles];                // only the axles under the shell get an arch
  return S;
}
// { paint, trim, wheelsGeo } for a type in a colour. tint: the paint is left white (to be coloured per instance)
function partsOf(type, color, accent, opts = {}) {
  const key = [type, opts.tint ? 'tint' : color, accent ?? '', opts.wheels ? 'w' : '', opts.box ?? '', opts.roof ?? '', opts.lod ? 'lod' : '', opts.hollow ? 'h' : '', opts.stripe ?? ''].join('|');
  if (_parts.has(key)) return _parts.get(key);
  const S = specOf(type), sk = new Skin(opts.hollow);
  const P = { paint: opts.tint ? 0xffffff : color, accent: opts.tint ? 0xffffff : accent, roof: opts.roof, box: opts.box, stripe: opts.stripe };
  shell(S, P, sk, opts.lod);
  details(S, P, sk);
  const spots = wheelSpots(S);
  if (opts.wheels) for (const [x, r, z, w, s] of spots) sk.trim.add(wheelGeometry(S.wheel, s, opts.lod ? 1 : 0).clone(), 0, new THREE.Matrix4().makeScale(w, r, r).setPosition(x, r, z));
  const out = { paint: sk.paint.geometry(), trim: sk.trim.geometry(), glass: opts.hollow ? sk.glass.geometry() : null, spots, S };
  _parts.set(key, out);
  return out;
}
// lod: true gives the lighter version (fewer sections, plainer wheels) for traffic and car parks
export function roadCarGeometry(type, color, opts = {}) { return partsOf(type, color, opts.accent, { lod: true, ...opts, wheels: true }); }

// stripe: a band of that colour along the doors; hollow: clear glass and a shell seen from inside (add your own seats)
export function buildRoadCar({ type = 'sedan', color = 0x8a8f96, accent = null, static: fixed = false, roof, box, lod = false, hollow = false, stripe } = {}) {
  const g = new THREE.Group(), parts = partsOf(type, color, accent, { wheels: fixed, roof, box, lod, hollow, stripe });
  const paint = new THREE.Mesh(parts.paint, hollow ? PAINT_2S : ROADCAR_PAINT), trim = new THREE.Mesh(parts.trim, hollow ? TRIM_2S : ROADCAR_TRIM);
  paint.castShadow = trim.castShadow = true;
  g.add(paint, trim);
  if (parts.glass) g.add(new THREE.Mesh(parts.glass, COACH_GLASS));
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
