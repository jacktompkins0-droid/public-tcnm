// nightlife.js — everything that lights up or comes alive after dark.
//   • one additive "glow" mesh for ALL static window & lamp lights (a single
//     draw call across the whole map), its opacity driven by `nightness`
//   • fireflies that drift near the player in the warm, green parts of the map
//   • shooting stars that streak across the night sky
//   • fireworks that bloom over the nearest town or station
// Everything fades in/out with `nightness` (0 = day, 1 = full dark), which
// weather.js computes from the 20-minute day/night clock. (The locomotive
// headlight beam lives in main.js, attached to whichever train you drive.)
import * as THREE from 'three';
import { clamp } from './util.js';
import { addLamp, addWindowSpill } from './gfx/nightlights.js';

function mod(a, m) { return ((a % m) + m) % m; }

// --- shared scratch for the glow merge ---------------------------------------
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _col = new THREE.Color();
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);     // reused for every glow quad

// soft round glow sprite (white core fading to transparent) — tinted per-vertex
export function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// merge a list of colored, UV-bearing quads into one additive geometry —
// same idea as util.mergeParts, but it keeps UVs so the glow texture maps on.
// part: { color, x,y,z, rx,ry,rz, sx,sy }  (geometry is always the unit plane)
function mergeGlow(parts) {
  const pos = [], uv = [], col = [];
  for (const part of parts) {
    const g = UNIT_PLANE.toNonIndexed();   // expand the 4-vert indexed plane to 6 real verts
    _e.set(part.rx || 0, part.ry || 0, part.rz || 0);
    _q.setFromEuler(_e);
    _p.set(part.x || 0, part.y || 0, part.z || 0);
    _s.set(part.sx || 1, part.sy || 1, 1);
    _m4.compose(_p, _q, _s);
    g.applyMatrix4(_m4);
    _col.set(part.color);
    const pa = g.attributes.position.array;
    const ua = g.attributes.uv.array;
    for (let i = 0; i < pa.length; i++) pos.push(pa[i]);
    for (let i = 0; i < ua.length; i++) uv.push(ua[i]);
    const vc = pa.length / 3;
    for (let i = 0; i < vc; i++) col.push(_col.r, _col.g, _col.b);
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// =============================================================================
// static-light registry — builders call these while the world is constructed,
// then buildNightLife() bakes everything collected here into one mesh.
// =============================================================================
let _windows = [];   // { color, x,y,z, ry, sx,sy }
let _lamps = [];     // { color, x,y,z, r }

// a single lit window/sign panel facing `yaw` (its outward normal), size w×h
export function addNightWindow(x, y, z, yaw, w, h, color = 0xffcf8c) {
  _windows.push({ color, x, y, z, ry: yaw, sx: w, sy: h });
  addWindowSpill(x, y - h / 2, z, yaw, w, color);
}

// an omni lamp halo (rendered as two crossed soft quads so it reads from any angle)
export function addNightLamp(x, y, z, color = 0xfff0c0, r = 1.5) {
  _lamps.push({ color, x, y, z, r });
  addLamp(x, y, z, { color });
}

// convenience: light up a whole building. Places a couple of warm windows on
// the front (+Z local) and back faces and one on each side, using the
// building's footprint (w across, d deep, h tall) and ground height gY.
export function addBuildingLights(x, z, gY, yaw, opt = {}) {
  const w = opt.w ?? 5, d = opt.d ?? 5, h = opt.h ?? 3;
  const color = opt.color ?? 0xffcf8c;
  const wy = gY + h * 0.52;
  const sw = clamp(w * 0.34, 0.7, 1.5);
  const sh = clamp(h * 0.4, 0.7, 1.15);
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const fx = sin, fz = cos;        // building front (+Z local) in world space
  const lx = cos, lz = -sin;       // wall lateral (+X local) in world space
  const fronts = opt.fronts ?? [-w * 0.24, w * 0.24];
  for (const lat of fronts) {
    addNightWindow(x + fx * (d / 2 + 0.05) + lx * lat, wy, z + fz * (d / 2 + 0.05) + lz * lat, yaw, sw, sh, color);
  }
  if (opt.back !== false) {
    addNightWindow(x - fx * (d / 2 + 0.05), wy, z - fz * (d / 2 + 0.05), yaw + Math.PI, sw, sh, color);
  }
  if (opt.sides !== false) {
    addNightWindow(x + lx * (w / 2 + 0.05), wy, z + lz * (w / 2 + 0.05), yaw + Math.PI / 2, sh * 1.1, sh, color);
    addNightWindow(x - lx * (w / 2 + 0.05), wy, z - lz * (w / 2 + 0.05), yaw - Math.PI / 2, sh * 1.1, sh, color);
  }
}

// =============================================================================
export function buildNightLife(scene, opt = {}) {
  const glowTex = makeGlowTexture();
  let _clock = 0;
  const snowX = opt.snowX ?? -750;            // matches weather.js: snow/cold west of here
  const towns = (opt.towns || []).map(t => ({
    x: t.x, z: t.z, y: (opt.heightAt ? opt.heightAt(t.x, t.z) : 0),
  }));

  // --- static window & lamp glows: one mesh, one draw call -------------------
  const parts = [];
  for (const wq of _windows) parts.push(wq);
  for (const L of _lamps) {
    parts.push({ color: L.color, x: L.x, y: L.y, z: L.z, ry: 0, sx: L.r, sy: L.r });
    parts.push({ color: L.color, x: L.x, y: L.y, z: L.z, ry: Math.PI / 2, sx: L.r, sy: L.r });
  }
  let glowMesh = null;
  if (parts.length) {
    const mat = new THREE.MeshBasicMaterial({
      map: glowTex, vertexColors: true, transparent: true, opacity: 0, toneMapped: false,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    });
    glowMesh = new THREE.Mesh(mergeGlow(parts), mat);
    glowMesh.renderOrder = 3;
    scene.add(glowMesh);
  }
  // release the registry — the geometry now owns the data
  _windows = []; _lamps = [];

  // --- fireflies -------------------------------------------------------------
  const FF_COUNT = 150, FF_HALF = 40, FF_Y0 = 0.8, FF_YSPAN = 7;
  const ffPos = new Float32Array(FF_COUNT * 3);   // x, (height offset), z  (y is recomputed)
  const ffCol = new Float32Array(FF_COUNT * 3);
  const ffPhase = new Float32Array(FF_COUNT);
  const ffVel = new Float32Array(FF_COUNT * 2);
  const ffBase = new THREE.Color(0xc4f060);       // warm yellow-green
  const ffHeights = new Float32Array(FF_COUNT);   // each firefly's base hover height
  for (let i = 0; i < FF_COUNT; i++) {
    ffPos[i * 3] = (Math.random() * 2 - 1) * FF_HALF;
    ffPos[i * 3 + 1] = FF_Y0 + Math.random() * FF_YSPAN;
    ffPos[i * 3 + 2] = (Math.random() * 2 - 1) * FF_HALF;
    ffHeights[i] = Math.random() * FF_YSPAN;
    ffPhase[i] = Math.random() * Math.PI * 2;
    ffVel[i * 2] = (Math.random() * 2 - 1) * 0.5;
    ffVel[i * 2 + 1] = (Math.random() * 2 - 1) * 0.5;
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  ffGeo.setAttribute('color', new THREE.BufferAttribute(ffCol, 3));
  const ffMat = new THREE.PointsMaterial({
    map: glowTex, size: 0.5, sizeAttenuation: true, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false, toneMapped: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  fireflies.visible = false;
  scene.add(fireflies);
  let ffZone = 0;

  // --- shooting stars --------------------------------------------------------
  const STAR_MAX = 4, TAIL = 7, STAR_SEG = STAR_MAX * (1 + TAIL);
  const ssPos = new Float32Array(STAR_SEG * 3);
  const ssCol = new Float32Array(STAR_SEG * 3);
  const stars = [];
  for (let i = 0; i < STAR_MAX; i++) {
    stars.push({ active: false, off: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1 });
  }
  const ssGeo = new THREE.BufferGeometry();
  ssGeo.setAttribute('position', new THREE.BufferAttribute(ssPos, 3));
  ssGeo.setAttribute('color', new THREE.BufferAttribute(ssCol, 3));
  const ssMat = new THREE.PointsMaterial({
    map: glowTex, size: 3.2, sizeAttenuation: false, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false, toneMapped: false,
  });
  const shootingStars = new THREE.Points(ssGeo, ssMat);
  shootingStars.frustumCulled = false;
  shootingStars.visible = false;
  scene.add(shootingStars);
  let starTimer = 4 + Math.random() * 6;

  function spawnStar() {
    const st = stars.find(s => !s.active);
    if (!st) return;
    st.active = true;
    st.life = 0;
    st.max = 0.9 + Math.random() * 0.7;
    const a = Math.random() * Math.PI * 2;
    const r = 280 + Math.random() * 140;
    st.off.set(Math.cos(a) * r, 240 + Math.random() * 120, Math.sin(a) * r);
    // travel mostly sideways with a downward bias
    const dir = Math.random() * Math.PI * 2;
    st.vel.set(Math.cos(dir) * 320, -70 - Math.random() * 60, Math.sin(dir) * 320);
  }

  // --- fireworks -------------------------------------------------------------
  const FW_MAX = 320;
  const fwPos = new Float32Array(FW_MAX * 3);
  const fwCol = new Float32Array(FW_MAX * 3);
  const fw = [];
  for (let i = 0; i < FW_MAX; i++) {
    fw.push({ alive: false, kind: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, max: 1, col: new THREE.Color() });
  }
  let fwCursor = 0;
  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('color', new THREE.BufferAttribute(fwCol, 3));
  const fwMat = new THREE.PointsMaterial({
    map: glowTex, size: 2.4, sizeAttenuation: true, transparent: true, opacity: 1,
    depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false, toneMapped: false,
  });
  const fireworks = new THREE.Points(fwGeo, fwMat);
  fireworks.frustumCulled = false;
  fireworks.visible = false;
  scene.add(fireworks);
  let fwTimer = 3 + Math.random() * 4;
  const _fwTmp = new THREE.Color();

  function fwSpawn(kind, pos, vel, max, col) {
    const p = fw[fwCursor];
    fwCursor = (fwCursor + 1) % FW_MAX;
    p.alive = true; p.kind = kind; p.life = 0; p.max = max;
    p.pos.copy(pos); p.vel.copy(vel); p.col.copy(col);
  }

  function launchShell(town) {
    _fwTmp.setHSL(Math.random(), 0.85, 0.6);
    const apex = 26 + Math.random() * 16;
    _p.set(town.x + (Math.random() - 0.5) * 18, town.y + 1, town.z + (Math.random() - 0.5) * 18);
    _s.set((Math.random() - 0.5) * 3, Math.sqrt(2 * 9.8 * apex), (Math.random() - 0.5) * 3);
    fwSpawn(0, _p, _s, _s.y / 9.8, _fwTmp);   // shell rises ~to apex, then bursts
  }

  function burst(at, col) {
    const n = 30 + Math.floor(Math.random() * 16);
    const spd = 9 + Math.random() * 5;
    for (let i = 0; i < n; i++) {
      // roughly spherical spray
      const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      _s.set(Math.cos(th) * r, u, Math.sin(th) * r).multiplyScalar(spd * (0.7 + Math.random() * 0.5));
      _fwTmp.copy(col).offsetHSL((Math.random() - 0.5) * 0.06, 0, (Math.random() - 0.5) * 0.2);
      fwSpawn(1, at, _s, 1.1 + Math.random() * 0.7, _fwTmp);
    }
  }

  // ---------------------------------------------------------------------------
  function update(nightness, dt, playerPos) {
    if (dt > 0.1) dt = 0.1;
    const px = playerPos ? playerPos.x : 0;
    const py = playerPos ? playerPos.y : 0;
    const pz = playerPos ? playerPos.z : 0;
    _clock += dt;
    const n = clamp(nightness, 0, 1);

    // ----- static window & lamp glows -----
    if (glowMesh) {
      // a barely-there shimmer so the town doesn't look frozen
      glowMesh.material.opacity = n * (0.92 + 0.08 * Math.sin(_clock * 1.7));
      glowMesh.visible = n > 0.015;
    }

    // ----- fireflies -----
    const ffTarget = px >= snowX ? 1 : 0;        // only in the warm, green half
    ffZone = clamp(ffZone + Math.sign(ffTarget - ffZone) * dt * 0.4, 0, 1);
    ffMat.opacity = n * ffZone;
    fireflies.visible = ffMat.opacity > 0.02;
    if (fireflies.visible) {
      for (let i = 0; i < FF_COUNT; i++) {
        const j = i * 3;
        let x = ffPos[j] + ffVel[i * 2] * dt;
        let z = ffPos[j + 2] + ffVel[i * 2 + 1] * dt;
        // wrap into a box that follows the player
        x = px + mod(x - px + FF_HALF, FF_HALF * 2) - FF_HALF;
        z = pz + mod(z - pz + FF_HALF, FF_HALF * 2) - FF_HALF;
        ffPos[j] = x; ffPos[j + 2] = z;
        // a slow vertical bob around this firefly's base hover height (tracks the player's y)
        ffPos[j + 1] = py + FF_Y0 + ffHeights[i] + Math.sin(_clock * 0.9 + ffPhase[i]) * 0.5;
        // twinkle: each firefly blinks on its own phase
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(_clock * 3.1 + ffPhase[i] * 2.3));
        ffCol[j] = ffBase.r * tw; ffCol[j + 1] = ffBase.g * tw; ffCol[j + 2] = ffBase.b * tw;
      }
      ffGeo.attributes.position.needsUpdate = true;
      ffGeo.attributes.color.needsUpdate = true;
    }

    // ----- shooting stars -----
    if (n > 0.4) {
      starTimer -= dt;
      if (starTimer <= 0) { spawnStar(); starTimer = 5 + Math.random() * 9; }
    }
    let anyStar = false;
    for (let i = 0; i < STAR_MAX; i++) {
      const st = stars[i];
      const base = i * (1 + TAIL) * 3;
      if (st.active) {
        anyStar = true;
        st.life += dt;
        if (st.life >= st.max) st.active = false;
        st.off.addScaledVector(st.vel, dt);
      }
      const headVisible = st.active && st.life < st.max;
      // fade the whole streak in over its first 20% and out over its last 35%
      const k = st.active ? Math.min(1, st.life / (st.max * 0.2)) * (1 - Math.max(0, (st.life - st.max * 0.65) / (st.max * 0.35))) : 0;
      for (let t = 0; t <= TAIL; t++) {
        const idx = base + t * 3;
        // each tail point sits a little further back along the velocity
        const back = t * 0.022;
        ssPos[idx] = px + st.off.x - st.vel.x * back;
        ssPos[idx + 1] = py + st.off.y - st.vel.y * back;
        ssPos[idx + 2] = pz + st.off.z - st.vel.z * back;
        const taper = headVisible ? k * (1 - t / (TAIL + 1)) : 0;
        ssCol[idx] = 0.8 * taper; ssCol[idx + 1] = 0.9 * taper; ssCol[idx + 2] = taper;
      }
    }
    shootingStars.visible = anyStar && n > 0.3;
    if (shootingStars.visible) {
      ssGeo.attributes.position.needsUpdate = true;
      ssGeo.attributes.color.needsUpdate = true;
    }

    // ----- fireworks (over the nearest town/station when it's dark) -----
    let nearTown = null, nd = 360;
    if (n > 0.5) {
      for (const t of towns) {
        const d = Math.hypot(t.x - px, t.z - pz);
        if (d < nd) { nd = d; nearTown = t; }
      }
      if (nearTown) {
        fwTimer -= dt;
        if (fwTimer <= 0) { launchShell(nearTown); fwTimer = 2.2 + Math.random() * 3.5; }
      }
    }
    let anyFw = false;
    for (let i = 0; i < FW_MAX; i++) {
      const p = fw[i];
      const j = i * 3;
      if (p.alive) {
        anyFw = true;
        p.life += dt;
        p.pos.addScaledVector(p.vel, dt);
        if (p.kind === 0) {
          p.vel.y -= 9.8 * dt;                 // shell coasts up to apex
          if (p.life >= p.max) { p.alive = false; burst(p.pos, p.col); }
        } else {
          p.vel.y -= 5.2 * dt;                 // sparks drift down
          p.vel.multiplyScalar(1 - 1.1 * dt);  // air drag
          if (p.life >= p.max) p.alive = false;
        }
      }
      if (p.alive) {
        const fade = p.kind === 0 ? 1 : Math.max(0, 1 - p.life / p.max);
        fwPos[j] = p.pos.x; fwPos[j + 1] = p.pos.y; fwPos[j + 2] = p.pos.z;
        fwCol[j] = p.col.r * fade; fwCol[j + 1] = p.col.g * fade; fwCol[j + 2] = p.col.b * fade;
      } else {
        fwCol[j] = fwCol[j + 1] = fwCol[j + 2] = 0;
      }
    }
    fireworks.visible = anyFw;
    if (anyFw) {
      fwGeo.attributes.position.needsUpdate = true;
      fwGeo.attributes.color.needsUpdate = true;
    }
  }

  return { update };
}
