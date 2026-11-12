// weather.js — snow in the mountains, desert rain showers, gentle day/night cycle
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './util.js';

// --- tuning ------------------------------------------------------------------
const SNOW_X = -750;        // snow shows only when playerPos.x < this (Colorado)
const SNOW_COUNT = 600;
const SNOW_HALF = 70;       // 140m box, recentred on the player
const SNOW_SIZE = 140;
const SNOW_Y0 = -12;        // box bottom relative to player y
const SNOW_YSPAN = 52;

const RAIN_COUNT = 800;
const RAIN_HALF = 55;
const RAIN_SIZE = 110;
const RAIN_Y0 = -8;
const RAIN_YSPAN = 45;
const RAIN_FALL = 14;       // m/s
const SHOWER_LEN = 35;      // seconds
const SHOWER_GAP_MIN = 200, SHOWER_GAP_MAX = 400;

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

// --- sprites -------------------------------------------------------------------
function snowSprite() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function rainSprite() {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, 'rgba(200,220,255,0)');
  g.addColorStop(0.35, 'rgba(200,220,255,0.9)');
  g.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(6, 0, 4, 32); // thin vertical streak
  return new THREE.CanvasTexture(c);
}

function makePoints(count, halfXZ, ySpan, mat) {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const j = i * 3;
    pos[j] = (Math.random() * 2 - 1) * halfXZ;
    pos[j + 1] = Math.random() * ySpan;
    pos[j + 2] = (Math.random() * 2 - 1) * halfXZ;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.visible = false;
  return { pts, pos, vel, attr: geo.attributes.position };
}

// --- main ----------------------------------------------------------------------
export function buildWeather(scene, { sun }) {
  // --- snow ---
  const snowMat = new THREE.PointsMaterial({
    map: snowSprite(), size: 0.5, transparent: true, opacity: 0,
    depthWrite: false, color: 0xffffff, sizeAttenuation: true,
  });
  const snow = makePoints(SNOW_COUNT, SNOW_HALF, SNOW_YSPAN, snowMat);
  for (let i = 0; i < SNOW_COUNT; i++) {
    const j = i * 3;
    snow.vel[j] = (Math.random() * 2 - 1) * 0.6;      // sideways drift
    snow.vel[j + 1] = 2 + Math.random() * 2;          // fall 2-4 m/s
    snow.vel[j + 2] = (Math.random() * 2 - 1) * 0.6;
  }
  scene.add(snow.pts);

  // --- rain ---
  const rainMat = new THREE.PointsMaterial({
    map: rainSprite(), size: 1.3, transparent: true, opacity: 0,
    depthWrite: false, color: 0xdce6f5, sizeAttenuation: true,
  });
  const rain = makePoints(RAIN_COUNT, RAIN_HALF, RAIN_YSPAN, rainMat);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const j = i * 3;
    rain.vel[j] = (Math.random() * 2 - 1) * 0.8;
    rain.vel[j + 1] = RAIN_FALL + (Math.random() * 2 - 1) * 2;
    rain.vel[j + 2] = (Math.random() * 2 - 1) * 0.8;
  }
  scene.add(rain.pts);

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
  let showerActive = false, showerLeft = 0;
  let rainTimer = SHOWER_GAP_MIN + Math.random() * (SHOWER_GAP_MAX - SHOWER_GAP_MIN);
  let dayNow = 1;                                     // latest dayness; nightlife.js reads 1 - this
  let summerAt = null;                                // (x, z) -> how much it is summer there: no snowfall

  function moveField(f, count, halfXZ, sizeXZ, y0, ySpan, dt, px, py, pz, swayX) {
    const pos = f.pos, vel = f.vel;
    const yBase = py + y0;
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      const x = pos[j] + (vel[j] + swayX) * dt;
      const y = pos[j + 1] - vel[j + 1] * dt;
      const z = pos[j + 2] + vel[j + 2] * dt;
      pos[j] = px + mod(x - px + halfXZ, sizeXZ) - halfXZ;
      pos[j + 1] = yBase + mod(y - yBase, ySpan);     // wraps back to the top
      pos[j + 2] = pz + mod(z - pz + halfXZ, sizeXZ) - halfXZ;
    }
    f.attr.needsUpdate = true;
  }

  function update(dt, playerPos) {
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

    // ----- snow (Colorado mountains only) -----
    const snowTarget = px < SNOW_X && !(summerAt && summerAt(px, pz) > 0.15) ? 1 : 0;   // (it is summer along the Durango & Silverton)
    snowFade = clamp(snowFade + Math.sign(snowTarget - snowFade) * FADE_RATE * dt, 0, 1);
    if (snowTarget === 1 && snowFade > 0.999) snowFade = 1;
    snowMat.opacity = snowFade * 0.9;
    snow.pts.visible = snowFade > 0.002;
    if (snow.pts.visible) {
      const sway = Math.sin(clock * 0.7) * 0.8;       // gentle coherent drift
      moveField(snow, SNOW_COUNT, SNOW_HALF, SNOW_SIZE, SNOW_Y0, SNOW_YSPAN, dt, px, py, pz, sway);
    }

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
    const rainTarget = (showerActive && !showersOff && showerLeft > 2.5 && px >= SNOW_X) ? 1 : 0;
    rainFade = clamp(rainFade + Math.sign(rainTarget - rainFade) * FADE_RATE * dt, 0, 1);
    rainMat.opacity = rainFade * 0.8;
    rain.pts.visible = rainFade > 0.002;
    if (rain.pts.visible) {
      moveField(rain, RAIN_COUNT, RAIN_HALF, RAIN_SIZE, RAIN_Y0, RAIN_YSPAN, dt, px, py, pz, 0.4);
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
  };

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
  return { update, state, setSky, cycleSky, advance, setSummer(fn) { summerAt = fn; }, holdDry(v = true) { showersOff = !!v; if (v) rainFade = 0; } };
}
