// aviationlights.js — lights for every runway and every plane.
//
//   • Runway lighting: white edge lights down both sides + green threshold
//     (approach end) / red threshold (stop end) lights, plus a rotating
//     white/green beacon on each control tower. The edge & threshold lights
//     are STATIC, so they ride on nightlife.js's single baked glow mesh
//     (registered with addNightLamp) and fade in/out with the day/night clock.
//   • Plane lights: red (port/left) + green (starboard/right) wingtip nav
//     lights and a white tail light that glow at night, plus a red
//     anti-collision beacon that BLINKS around the clock. These are attached
//     as children of the plane group so they fly along with it.
//
// Convention (shared with airports.js / bigairports.js): plane & airport
// forward = +Z, oriented by yaw; port = -X, starboard = +X, tail = -Z.
import * as THREE from 'three';
import { clamp } from './util.js';
import { addNightLamp } from './nightlife.js';

// rotate a local (lx, lz) offset by yaw -> world coords (matches mesh ry = yaw)
function lw(cx, cz, yaw, lx, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

// --- shared soft round glow sprite (white core fading to transparent) --------
let _tex = null;
function glowTexture() {
  if (_tex) return _tex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  _tex = new THREE.CanvasTexture(c);
  _tex.colorSpace = THREE.SRGBColorSpace;
  return _tex;
}

function glowMat() {
  return new THREE.MeshBasicMaterial({
    map: glowTexture(), vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    side: THREE.DoubleSide, toneMapped: false,
  });
}

// crossed-quad glow geometry from a list of { x, y, z, r, color } — two quads
// per light (one facing ±Z, one facing ±X) so it reads from any angle. Colours
// are baked per-vertex so one material lights many differently-coloured dots.
const _QUV = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
function glowGeo(lights) {
  const pos = [], uv = [], col = [];
  for (const L of lights) {
    const r = L.r ?? 0.4;
    const c = new THREE.Color(L.color);
    const quads = [
      [[-r, -r, 0], [r, -r, 0], [r, r, 0], [-r, -r, 0], [r, r, 0], [-r, r, 0]],
      [[0, -r, -r], [0, -r, r], [0, r, r], [0, -r, -r], [0, r, r], [0, r, -r]],
    ];
    for (const q of quads) {
      for (let k = 0; k < 6; k++) {
        pos.push(L.x + q[k][0], L.y + q[k][1], L.z + q[k][2]);
        uv.push(_QUV[k * 2], _QUV[k * 2 + 1]);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

// =============================================================================
// registries driven each frame by updateAviationLights()
// =============================================================================
let _t = 0;
let _navStagger = 0;                 // spreads plane beacons out of phase
let _navWasOn = null;
const _navMats = [];                 // steady nav-light materials, opacity = night
const _navMeshes = [];               // …and their meshes, not drawn at all by day
const _blinkers = [];                // { mat, period, on, phase, gated }

const NAV_RED = 0xff2b22;            // port wingtip
const NAV_GREEN = 0x2bff55;          // starboard wingtip
const NAV_WHITE = 0xfff4e0;          // tail
const BEACON_RED = 0xff2418;         // anti-collision beacon
const EDGE_WHITE = 0xfff1d8;         // runway edge lights (warm white)
const THRESH_GREEN = 0x33ff66;       // approach-end threshold
const THRESH_RED = 0xff3322;         // stop-end threshold
const BEACON_WHITE = 0xfdfbff;       // tower beacon flash
const BEACON_GREEN = 0x2bff7a;       // tower beacon flash (civil land airport)

// ---------------------------------------------------------------------------
// Plane lights — attach BEFORE the group is positioned/rotated so the merged
// body geometry is measured in the plane's own local frame.
// ---------------------------------------------------------------------------
export function attachPlaneLights(group) {
  // the merged body mesh is the first child (props/logos come after it)
  const body = group.children.find(c => c.geometry && c.geometry.getAttribute) || group.children[0];
  if (!body || !body.geometry) return;
  const p = body.geometry.getAttribute('position');
  if (!p) return;

  // measure local extents + the wing/tail heights at those extremes
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxY = -Infinity, minY = Infinity;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (y > maxY) maxY = y; if (y < minY) minY = y;
  }
  // average the y of the verts sitting at each extreme so nav lights land on
  // the wing/tail rather than floating at mid-height
  const yAt = (pick) => {
    let sum = 0, n = 0;
    for (let i = 0; i < p.count; i++) { if (pick(p.getX(i), p.getZ(i))) { sum += p.getY(i); n++; } }
    return n ? sum / n : (minY + maxY) * 0.5;
  };
  const tipL = maxX - 0.4, tipR = minX + 0.4, tailZ = minZ + 0.4;
  const yL = yAt((x) => x >= tipL);
  const yR = yAt((x) => x <= tipR);
  const yT = yAt((x, z) => z <= tailZ);
  const r = clamp((maxX - minX) * 0.05, 0.28, 0.7);   // bigger planes, bigger dots
  const crownY = minY + (maxY - minY) * 0.62;          // upper fuselage spine

  // steady nav lights (port red / starboard green / white tail), night-gated
  const navMat = glowMat();
  _navMats.push(navMat);
  const nav = new THREE.Mesh(glowGeo([
    { x: maxX - 0.1, y: yL, z: 0.3, r, color: NAV_RED },     // one wingtip red
    { x: minX + 0.1, y: yR, z: 0.3, r, color: NAV_GREEN },   // other wingtip green
    { x: 0, y: yT, z: minZ + 0.1, r: r * 0.9, color: NAV_WHITE }, // white tail
  ]), navMat);
  nav.renderOrder = 3;
  nav.userData.cullNear = 2400;       // lights show a long way off, but not across the whole map
  nav.visible = _navWasOn === true;   // (updateAviationLights switches them all on at dusk)
  _navMeshes.push(nav);
  group.add(nav);

  // red anti-collision beacon on the upper fuselage — blinks day and night
  const beaconMat = glowMat();
  const beacon = new THREE.Mesh(
    glowGeo([{ x: 0, y: crownY, z: -0.5, r: r * 0.95, color: BEACON_RED }]), beaconMat);
  beacon.renderOrder = 3;
  beacon.userData.cullNear = 2400;
  group.add(beacon);
  _blinkers.push({ mat: beaconMat, mesh: beacon, period: 1.05, on: 0.12, phase: (_navStagger++ * 0.37) % 1, gated: false });
}

// ---------------------------------------------------------------------------
// Runway lighting — static edge + threshold lamps (baked into nightlife mesh).
//   cx,cz   : airport origin (world)
//   gy      : ground height at the airport
//   yaw     : airport yaw (local +Z runs along the runway length)
//   opt.halfLen / opt.halfWidth : runway half-dimensions (local, metres)
//   opt.spacing : edge-light spacing (default 8)
// ---------------------------------------------------------------------------
export function addRunwayLights(cx, gy, cz, yaw, opt = {}) {
  const halfLen = opt.halfLen ?? 42;
  const halfWidth = opt.halfWidth ?? 6.8;
  const spacing = opt.spacing ?? 8;
  const y = gy + (opt.yOff ?? 0.45);
  const r = opt.r ?? 0.7;

  // edge lights down both sides
  const n = Math.max(2, Math.round((halfLen * 2) / spacing));
  for (let k = 0; k <= n; k++) {
    const lz = -halfLen + (k / n) * halfLen * 2;
    for (const lx of [-halfWidth, halfWidth]) {
      const [wx, wz] = lw(cx, cz, yaw, lx, lz);
      addNightLamp(wx, y, wz, EDGE_WHITE, r);
    }
  }
  // threshold bars: green at the +Z (approach) end, red at the -Z (stop) end
  const tw = halfWidth - 0.6;
  for (const [lz, color] of [[halfLen, THRESH_GREEN], [-halfLen, THRESH_RED]]) {
    for (let s = -3; s <= 3; s++) {
      const [wx, wz] = lw(cx, cz, yaw, (s / 3) * tw, lz);
      addNightLamp(wx, y + 0.05, wz, color, r * 1.15);
    }
  }
}

// ---------------------------------------------------------------------------
// Rotating control-tower beacon — alternating white/green flashes (the classic
// civil land-airport beacon). Two glow meshes added to the scene at (x,y,z).
// ---------------------------------------------------------------------------
export function addTowerBeacon(scene, x, y, z, opt = {}) {
  const r = opt.r ?? 0.9;
  const period = opt.period ?? 1.4;
  for (const [color, phase] of [[BEACON_WHITE, 0], [BEACON_GREEN, 0.5]]) {
    const mat = glowMat();
    const mesh = new THREE.Mesh(glowGeo([{ x: 0, y: 0, z: 0, r, color }]), mat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 3;
    mesh.userData.cullNear = 3200;
    scene.add(mesh);
    _blinkers.push({ mat, mesh, period, on: 0.06, phase, gated: false });
  }
}

// ---------------------------------------------------------------------------
// per-frame driver — called once from main.js (shared singleton registries)
// ---------------------------------------------------------------------------
export function updateAviationLights(dt, nightness) {
  _t += dt;
  const night = clamp(nightness, 0, 1);
  // steady nav lights follow the day/night clock
  const navOp = night * (0.9 + 0.1 * Math.sin(_t * 2.1));
  for (let i = 0; i < _navMats.length; i++) _navMats[i].opacity = navOp;
  // (an unlit light is not drawn — there are hundreds of aircraft, and each of
  // these used to cost a draw call every frame even at noon)
  const navOn = navOp > 0.02;
  if (navOn !== _navWasOn) {
    _navWasOn = navOn;
    for (let i = 0; i < _navMeshes.length; i++) _navMeshes[i].visible = navOn;
  }
  // beacons blink on their own phase, day or night
  for (let i = 0; i < _blinkers.length; i++) {
    const b = _blinkers[i];
    const ph = ((_t / b.period) + b.phase) % 1;
    let o = ph < b.on ? 1 : 0;
    if (b.gated) o *= night;
    b.mat.opacity = o;
    if (b.mesh) b.mesh.visible = o > 0;
  }
}
