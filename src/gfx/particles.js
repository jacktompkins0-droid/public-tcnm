// gfx/particles.js — what the particle and weather effects share: the budget for each quality level
// and one small "air" record (wind, sun direction, how hard it rains) that weather.js keeps current
// and smoke.js, precip.js and clouds.js read. No drawing happens here.
import * as THREE from 'three';
import { GFX } from './settings.js';

// Hard limits per quality level. Nothing below ever allocates more than this.
//   smoke   puffs alive at once (engine smoke, steam and dust share them)
//   rain    streaks in the air     snow   flakes in the air     splash  rings on the ground
//   glass   layers of drops on the cab windows (0 = none)
//   reach   how far from the camera an engine still smokes, in metres
//   rate    how many puffs an engine makes, against Ultra
const BUDGET = {
  ultra:  { smoke: 1500, rain: 7000, snow: 6000, splash: 240, glass: 2, reach: 1100, rate: 1.0, life: 1.0 },
  high:   { smoke: 900,  rain: 4000, snow: 3500, splash: 140, glass: 2, reach: 800,  rate: 0.7, life: 0.9 },
  medium: { smoke: 300,  rain: 1100, snow: 900,  splash: 0,   glass: 1, reach: 450,  rate: 0.38, life: 0.7 },
};
export const FX_BUDGET = BUDGET[GFX.quality] || BUDGET.medium;

export const FX = {
  time: 0,
  sunDir: new THREE.Vector3(0.4, 0.8, 0.3),   // towards the sun (the moon at night), world space
  wind: new THREE.Vector3(3, 0, 0),           // m/s; the clouds drift the same way (+x)
  camPos: new THREE.Vector3(),
  camVel: new THREE.Vector3(),                // m/s, smoothed
  rain: 0,                                    // 0 … 1, how hard it is raining where you are
  snow: 0,                                    // 0 … 1
  overcast: 0,                                // 0 … 1, how closed the sky is (leads the rain in, trails it out)
  wet: 0,                                     // 0 … 1, how wet the ground is (dries slowly); free for other effects to read
  night: 0,                                   // 0 = day … 1 = deep night
  pool: null,                                 // the SmokePool, once main.js has made it
};

// How much a place is dry, dusty desert (0 … 1). The same east-west bands as heightRaw() in world.js
// (Texas east of x = 850, mountains west of -850, desert between) plus the Arizona plateau. Kept here
// as plain numbers so effects need not pull in the whole world.
function sstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
export function arizonaAt(x, z) {
  return sstep(2680, 2940, -x) * sstep(720, 900, z) * (1 - sstep(1980, 2140, z));
}
export function desertAt(x, z) {
  const mid = Math.max(0, 1 - sstep(450, 850, x) - sstep(450, 850, -x));
  return Math.max(mid, arizonaAt(x, z));
}

// Send only part of a changing attribute to the graphics card, without making a new range record
// each frame (three.js empties the list after each upload; `range` is kept and reused by the caller).
export function sendRange(attr, range, start, count) {
  range.start = start; range.count = count;
  attr.updateRanges.length = 0;
  attr.updateRanges.push(range);
  attr.needsUpdate = true;
}
