// weather.js — snow in the mountains, desert rain showers, the wind, gentle day/night cycle
//
// The drawing is done by gfx/precip.js (rain, snow, splashes, drops on the cab glass) and gfx/smoke.js
// (dust). This file decides what the weather is and keeps the shared "air" record FX current
// (gfx/particles.js: wind, sun direction, rain, snow, how closed the sky is, how wet the ground is),
// which the smoke and the clouds read too.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';
import { meshHeightAt } from './world.js';
import { GFX_LIGHT } from './gfx/settings.js';
import { FX, FX_BUDGET, arizonaAt, desertAt } from './gfx/particles.js';
import { Precip, Splashes, GlassDrops } from './gfx/precip.js';

// --- tuning ------------------------------------------------------------------
const SNOW_X = -750;        // snow shows only when playerPos.x < this (Colorado)
const RAIN_FALL = 10.5;     // m/s
const SNOW_FALL = 1.3;
const SHOWER_LEN = 35;      // seconds
const SHOWER_GAP_MIN = 200, SHOWER_GAP_MAX = 400;
const GATHER = 28;          // seconds the clouds take to close in before a shower

export const CYCLE = 7680;  // a 128-minute day: 64 minutes of daylight, then 64 of night. Long enough for the Durango &
                            // Silverton's day trains to go up and be home by dark, and for its night freight (and now
                            // and then a night special) to do the same before morning.
const DAWN_T = 0.014, DUSK_T = 0.5137;   // the moments night turns to day and day to night (where nightness crosses 0.55)
const FADE_RATE = 0.5;      // snow/rain opacity fade: 1/2s

// dawn over the first 3% of the cycle, dusk from 49.5% to 53%: day and night are the same length
function dayness(t) {
  return smoothstep(0.0, 0.03, t) * (1 - smoothstep(0.495, 0.53, t));
}

function mod(a, m) { return ((a % m) + m) % m; }

// --- main ----------------------------------------------------------------------
export function buildWeather(scene, { sun }) {
  // --- rain, snow, splashes, drops on the cab glass (all sized by the quality level) ---
  const rain = new Precip(scene, { count: FX_BUDGET.rain, box: [40, 24, 40], width: 0.009, minPx: 1.0, shutter: 0.036, maxLen: 0.9 });
  const snow = new Precip(scene, { count: FX_BUDGET.snow, box: [36, 22, 36], width: 0.045, minPx: 1.7, sway: 0.35, soft: true, shutter: 0.008, maxLen: 0.3 });
  const splashes = new Splashes(scene, FX_BUDGET.splash);
  const glass = new GlassDrops(scene, FX_BUDGET.glass);
  const rainVel = new THREE.Vector3(), snowVel = new THREE.Vector3();
  const rainCol = rain.u.uColor.value, snowCol = snow.u.uColor.value, splashCol = splashes.n ? splashes.u.uColor.value : null;
  const glassLight = new THREE.Color();
  const lastCam = new THREE.Vector3(); let camSeen = false;
  let roads = null;                                   // road traffic, for dust (setRoads)
  const nearCars = []; let nearCarsT = 0, dustAcc = 0;
  let tunnelT = 0, inTunnel = false, tunnelFade = 0;
  let forceRain = null, forceSnow = null;             // tests and filming: hold the weather (null = as it comes)

  // --- day/night palette (read existing look at init as "day") ---
  const dayBg = scene.background.clone();
  const nightBg = new THREE.Color(0x474e80);          // soft purple-navy, full-moon bright
  const duskOrange = new THREE.Color(0xf2a05a);
  const rainGray = new THREE.Color(0x9aa6b2);
  const hasFog = !!(scene.fog && scene.fog.color);
  const fogDay = hasFog ? scene.fog.color.clone() : null;
  const fogNight = nightBg.clone().lerp(new THREE.Color(0xffffff), 0.18);
  const fogNear0 = hasFog && scene.fog.isFog ? scene.fog.near : 0;
  const fogFar0 = hasFog && scene.fog.isFog ? scene.fog.far : 0;
  const sunDayColor = sun.color.clone();
  const sunNightColor = new THREE.Color(0xbfcfff);    // pale moonlight blue
  const sunBaseI = sun.intensity;
  const hemi = sun.userData.hemi || null;             // ambience, dimmed at night
  const hemiBaseI = hemi ? hemi.intensity : 0;
  const hemiDayCol = hemi ? hemi.color.clone() : null;
  const hemiNightCol = new THREE.Color(0x55608f);

  // --- stars & moon: fade in as the sky darkens ---
  const STAR_COUNT = 700, STAR_R = 2000;
  const starPos = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const u = 0.06 + Math.random() * 0.94;            // height fraction on the dome
    const r = STAR_R * Math.sqrt(1 - u * u);
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = STAR_R * u;
    starPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xeef2ff, size: 2.1, sizeAttenuation: false,
    transparent: true, opacity: 0, fog: false, depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.visible = false;
  scene.add(stars);

  const moonMat = new THREE.MeshBasicMaterial({ color: 0xf4efd9, fog: false, transparent: true, opacity: 0 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(26, 12, 10), moonMat);
  moon.visible = false;
  scene.add(moon);

  // --- sky mode: 'auto' follows the 20-min clock; the rest pin the hour ---
  const MODE_T = { day: 0.27, sunset: 0.5125, night: 0.78 };
  let skyMode = 'auto';
  try {
    const sv = localStorage.getItem('tcnm_sky');
    if (MODE_T[sv]) skyMode = sv;
  } catch (e) {}
  const sunOffset0 = new THREE.Vector3();             // captured lazily (main.js positions sun in its loop)
  let sunOffsetReady = false;

  // preallocated scratch — no allocations in update
  const _off = new THREE.Vector3();
  const _yAxis = new THREE.Vector3(0, 1, 0);

  // --- runtime state ---
  let clock = CYCLE * 0.035;                          // start early in the morning, full daylight
  let t = mod(clock / CYCLE, 1);
  let snowFade = 0, rainFade = 0, showersOff = false;   // (showersOff: held dry, for filming)
  let gust = 1;
  let showerActive = false, showerLeft = 0;
  let rainTimer = SHOWER_GAP_MIN + Math.random() * (SHOWER_GAP_MAX - SHOWER_GAP_MIN);
  let dayNow = 1;                                     // latest dayness; nightlife.js reads 1 - this
  let summerAt = null;                                // (x, z) -> how much it is summer there: no snowfall

  // camera: the game camera (the weather is drawn around it). car: the car you are sitting inside,
  // if any (nothing falls inside it), and inCab: you are looking out of a driving cab.
  function update(dt, playerPos, camera, car, inCab) {
    if (dt > 0.1) dt = 0.1;

    // ----- day/night clock (or the pinned sky mode) -----
    clock += dt;
    t = skyMode === 'auto' ? mod(clock / CYCLE, 1) : MODE_T[skyMode];
    const day = dayness(t);
    dayNow = day;                                     // share with the night-life system
    let glow = 1 - Math.abs(2 * day - 1);             // peaks mid-dusk / mid-dawn
    glow = glow * glow * (3 - 2 * glow);

    if (!playerPos) return;
    const px = playerPos.x, py = playerPos.y, pz = playerPos.z;

    // ----- the air: wind, sun, how fast the camera moves -----
    FX.time += dt;
    // the wind blows the way the clouds drift (+x), in slow gusts, harder in a shower
    gust = 0.75 + 0.35 * Math.sin(clock * 0.13) + 0.2 * Math.sin(clock * 0.37 + 1.3);
    FX.wind.set(2.6 * gust * (1 + rainFade * 0.9), 0, 1.1 * Math.sin(clock * 0.21) * (1 + rainFade * 0.9));
    FX.sunDir.copy(sun.position).sub(sun.target.position).normalize();
    FX.night = clamp(1 - day, 0, 1);
    const cp = camera ? camera.position : playerPos;
    if (dt > 0) {
      if (camSeen) {
        _off.copy(cp).sub(lastCam).multiplyScalar(1 / dt);
        if (_off.lengthSq() > 150 * 150) _off.set(0, 0, 0);             // a jump (teleport, new view) is not speed
        FX.camVel.lerp(_off, Math.min(1, dt * 8));
      }
      lastCam.copy(cp); camSeen = true;
    }
    FX.camPos.copy(cp);
    // in a tunnel nothing falls: you are there when the drawn ground is over your head (looked up a
    // few times a second)
    tunnelT -= dt;
    if (tunnelT <= 0) { tunnelT = 0.3; inTunnel = meshHeightAt(cp.x, cp.z) > cp.y + 1.5; }
    tunnelFade = clamp(tunnelFade + (inTunnel ? 3 : -3) * dt, 0, 1);
    const open = 1 - tunnelFade;

    // ----- snow (Colorado mountains only; not on the Arizona desert, not in the D&S summer) -----
    let snowTarget = px < SNOW_X && arizonaAt(px, pz) < 0.3 && !(summerAt && summerAt(px, pz) > 0.15) ? 1 : 0;
    if (forceSnow != null) snowTarget = forceSnow;
    snowFade = clamp(snowFade + Math.sign(snowTarget - snowFade) * FADE_RATE * dt, 0, 1);
    if (snowTarget === 1 && snowFade > 0.999) snowFade = 1;
    // it comes and goes: flurries, then thick, over a few minutes
    const flurry = 0.55 + 0.45 * Math.sin(clock * 0.021 + 0.7) * Math.sin(clock * 0.0083);
    FX.snow = snowFade * flurry;

    // ----- rain scheduler (desert / Texas only) -----
    if (!showerActive) {
      rainTimer -= dt;
      if (rainTimer <= 0) {
        if (px >= SNOW_X) { showerActive = true; showerLeft = SHOWER_LEN; }
        else rainTimer = 45;                          // in the mountains — try again soon
      }
    } else {
      showerLeft -= dt;
      if (showerLeft <= 0) {
        showerActive = false;
        rainTimer = SHOWER_GAP_MIN + Math.random() * (SHOWER_GAP_MAX - SHOWER_GAP_MIN);
      }
    }
    let rainTarget = (showerActive && !showersOff && showerLeft > 2.5 && px >= SNOW_X) ? 1 : 0;
    if (forceRain != null) rainTarget = forceRain;
    rainFade = clamp(rainFade + Math.sign(rainTarget - rainFade) * FADE_RATE * dt, 0, 1);
    FX.rain = rainFade;
    // the clouds close in before the shower and open again after it; a grey lid over the snow
    const coming = !showersOff && px >= SNOW_X && !showerActive && rainTimer < GATHER ? 1 - rainTimer / GATHER : 0;
    const lid = Math.max(rainTarget, rainFade, coming, snowFade * (0.45 + 0.55 * flurry));
    FX.overcast += (lid - FX.overcast) * Math.min(1, dt / 6);
    // the ground wets in a few seconds and dries in a minute or so
    FX.wet = clamp(FX.wet + (rainFade > 0.3 ? dt / 5 : -dt / 70), 0, 1);

    // ----- draw it -----
    if (camera) {
      // lit by the sky, a little by the sun; dim at night
      const A = GFX_LIGHT.amb.value, S = GFX_LIGHT.sun.value;
      rainCol.set(A.r * 1.1 + S.r * 0.4, A.g * 1.13 + S.g * 0.4, A.b * 1.17 + S.b * 0.4, 1);
      snowCol.set(A.r * 1.15 + S.r * 0.55, A.g * 1.15 + S.g * 0.55, A.b * 1.18 + S.b * 0.55, 1);
      const shelterCar = car && car.group ? car : null;
      rain.shelter(shelterCar); snow.shelter(shelterCar);
      rainVel.set(FX.wind.x * 1.5, -RAIN_FALL, FX.wind.z * 1.5);
      rain.update(dt, rainFade, rainVel, camera, 0.55 * open);
      snowVel.set(FX.wind.x * 0.8, -SNOW_FALL, FX.wind.z * 0.8);
      snow.update(dt, FX.snow, snowVel, camera, 0.85 * open);
      if (splashCol) splashCol.set(rainCol.x * 1.1, rainCol.y * 1.1, rainCol.z * 1.1, 1);
      splashes.update(dt, rainFade * open, camera, meshHeightAt, 0.7);
      glassLight.setRGB(rainCol.x, rainCol.y, rainCol.z);
      glass.update(dt, rainFade * open, !!inCab, Math.hypot(FX.camVel.x, FX.camVel.z), glassLight);
      // looking out through window glass (which is drawn after everything behind it), the smoke has
      // to be drawn before the glass or the glass hides it
      if (FX.pool) FX.pool.mesh.renderOrder = shelterCar ? -6 : 5;
      rain.mesh.renderOrder = shelterCar ? -5 : 6;
      snow.mesh.renderOrder = shelterCar ? -5 : 6;
      roadDust(dt, cp);
    }

    // ----- sky, fog, sun -----
    scene.background.lerpColors(nightBg, dayBg, day)
      .lerp(duskOrange, glow * 0.45)
      .lerp(rainGray, rainFade * 0.25);
    if (hasFog) {
      scene.fog.color.lerpColors(fogNight, fogDay, day)
        .lerp(duskOrange, glow * 0.35)
        .lerp(rainGray, rainFade * 0.35);
      if (scene.fog.isFog) {
        scene.fog.near = fogNear0 * (1 - 0.35 * rainFade);
        scene.fog.far = fogFar0 * (1 - 0.3 * rainFade);
      }
    }

    sun.intensity = sunBaseI * Math.max(0.45, lerp(0.45, 1, day) * (1 - 0.25 * rainFade));
    sun.color.lerpColors(sunNightColor, sunDayColor, day).lerp(duskOrange, glow * 0.5);
    if (hemi) {
      hemi.intensity = hemiBaseI * lerp(0.42, 1, day);
      hemi.color.lerpColors(hemiNightCol, hemiDayCol, day);
    }

    // ----- stars & moon -----
    starMat.opacity = (1 - day) * (1 - rainFade * 0.6) * 0.95;
    stars.visible = starMat.opacity > 0.03;
    if (stars.visible) stars.position.set(px, py - 140, pz);
    moonMat.opacity = Math.min(1, (1 - day) * 1.2);
    moon.visible = moonMat.opacity > 0.04;
    if (moon.visible) moon.position.set(px + 950, py + 720, pz - 1600);

    // slow swing of the sun around its target; main.js refreshes the base
    // offset every frame, so writing an absolute rotation here is stable
    if (!sunOffsetReady) {
      _off.copy(sun.position).sub(sun.target.position);
      if (_off.lengthSq() > 1) { sunOffset0.copy(_off); sunOffsetReady = true; }
    }
    if (sunOffsetReady) {
      _off.copy(sunOffset0).applyAxisAngle(_yAxis, Math.sin(t * Math.PI * 2) * 0.45);
      _off.y *= lerp(0.55, 1, day);                   // sun rides lower at dusk/night
      sun.position.copy(sun.target.position).add(_off);
    }
  }

  const state = {
    get timeOfDay() { return t; },
    get clockT() { return mod(clock / CYCLE, 1); },   // the clock itself, even while the sky is held at one hour
    get skyMode() { return skyMode; },
    get dayness() { return dayness(t); },   // 1 = full daylight … 0 = deep night
    get nightness() { return clamp(1 - dayNow, 0, 1); },  // 0 = day … 1 = full dark
    // seconds until the next morning (null while the sky is held at one hour), and until the next evening
    get toDawn() { return skyMode === 'auto' ? mod(1 + DAWN_T - t, 1) * CYCLE : null; },
    get toDusk() { return skyMode === 'auto' ? mod(1 + DUSK_T - t, 1) * CYCLE : null; },
    get snowing() { return snowFade > 0.05; },
    get raining() { return rainFade > 0.05; },
    get rain() { return rainFade; },
    get snow() { return FX.snow; },
    get overcast() { return FX.overcast; },
    get wet() { return FX.wet; },
  };

  // dust behind road traffic on dry desert roads (the few cars near you, found twice a second)
  function roadDust(dt, cp) {
    if (!roads || !FX.pool) return;
    nearCarsT -= dt;
    if (nearCarsT <= 0) {
      nearCarsT = 0.5;
      nearCars.length = 0;
      if (desertAt(cp.x, cp.z) * (1 - FX.wet) > 0.05) {
        for (const road of roads) for (const v of road.vehicles) {
          const m = v.mesh.position, dx = m.x - cp.x, dz = m.z - cp.z;
          if (dx * dx + dz * dz < 240 * 240 && nearCars.length < 12) nearCars.push(v);
        }
      }
    }
    if (!nearCars.length) return;
    dustAcc += dt;
    if (dustAcc < 0.09) return;                        // each car puffs about eleven times a second at most
    const step = dustAcc; dustAcc = 0;
    for (let i = 0; i < nearCars.length; i++) {
      const v = nearCars[i];
      if (!(v.v > 7)) continue;
      const m = v.mesh.position;
      const dry = desertAt(m.x, m.z) * (1 - FX.wet);
      if (dry < 0.05 || Math.random() > v.v * 0.035 * FX_BUDGET.rate * step * 11) continue;
      const sy = Math.sin(v.mesh.rotation.y), cy = Math.cos(v.mesh.rotation.y);
      const side = Math.random() < 0.5 ? -1 : 1;
      FX.pool.emitDust(m.x - sy * 2.2 + cy * side * 0.8, m.y, m.z - cy * 2.2 - sy * side * 0.8,
        sy * v.v * 0.2 + cy * side * 0.6, cy * v.v * 0.2 - sy * side * 0.6, 0.5 * dry, false);
    }
  }

  function setSky(m) {
    skyMode = MODE_T[m] ? m : 'auto';
    try { localStorage.setItem('tcnm_sky', skyMode); } catch (e) {}
    return skyMode;
  }
  function cycleSky() {
    const order = ['auto', 'day', 'sunset', 'night'];
    return setSky(order[(order.indexOf(skyMode) + 1) % order.length]);
  }

  // move the clock on (tests use this to run the railroad's day and night fast)
  function advance(sec) {
    clock += sec;
    t = skyMode === 'auto' ? mod(clock / CYCLE, 1) : MODE_T[skyMode];
    dayNow = dayness(t);
  }
  return {
    update, state, setSky, cycleSky, advance, setSummer(fn) { summerAt = fn; },
    holdDry(v = true) { showersOff = !!v; if (v) rainFade = 0; },
    setRoads(r) { roads = r; },
    parts: { rain, snow, splashes, glass },           // (for tuning and tests)
    // tests and filming: hold the rain or the snow at 0 … 1 (null lets the weather run itself again)
    force({ rain: r, snow: sn } = {}) { if (r !== undefined) forceRain = r; if (sn !== undefined) forceSnow = sn; },
  };
}
