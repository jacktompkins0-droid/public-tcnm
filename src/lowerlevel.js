// lowerlevel.js — the airport's LOWER LEVEL: a shopping hall under the terminal's landside hall, at Galveston Island
// International (with a big Red Store) and Austin–Bergstrom (a Big Mart). Where: LOWER_AT below.
//
//   Terminal: an opening in the floor between the baggage claim and the south entrance, with a glass balustrade, real
//            stairs going down (37 steps of 18 cm) and a glass lift beside them. terminal.js leaves the floor open there
//            (lowerLevelHole), and world.js addUnderCut takes the terminal's floor and walls away for anyone down here.
//   Lower Level (7 m down): a 10 m wide mall walk from the stairs, the big store along one side, and along the
//            other the F1 SIM CENTRE (eight racing rigs, a leaderboard, the APXGP team shop) and the TESLA
//            showroom. A full-size APXGP car stands in the walk.
//   B2 (14 m down, by the Volt Motors showroom's lift): the test-drive track, a loop road in a long underground hall.
//            You ride two laps in a Model Y. Beside it SHOP STREET (shopstreet.js): seven stores, down the glass lift
//            at the east end of the walk.
//
// buildLowerLevel({ scene, hub })  (hub: a PUBLIC_AIRPORTS entry with a LOWER_AT place)
//   -> { amenities, rides, update(dt, viewer), built }   built lazily the first time you come within 700 m.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addBlocker, addInterior, addTerrainHole, addUnderCut } from './world.js';
import { sign } from './terminal.js';
import { addDryBox } from './gfx/water.js';
import { buildStore, LOWER_STORES, APXGP } from './shop.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { makeRig, dressRig, animateHuman, settleHuman, HIP_Y } from './gfx/human.js';
import { TEAMS } from './cotarace.js';
import { buildShopStreet } from './shopstreet.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3;                       // (as shop.js: a store's floor sits 0.3 above its frame)
const DEPTH = 7;                         // the Lower Level's frame is 7 m under the terminal floor; B2 another 7 m down
const HALL = { x0: 0, x1: 56, z0: -36, z1: 36, H: 5.4 };   // the hall, in its own frame (x away from the terminal)
const WALK = 5;                          // the mall walk is z -5..5
const TERRAZZO = 0xd9d5cc, WHITE = 0xf1f0ec, STEEL = 0x4a4f57, CHROME = 0xc9ced4, BLACK = 0x17181b, GOLD = 0xc9a227;
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL = new THREE.MeshBasicMaterial({ vertexColors: true });
// (envMapIntensity low: under the ground the shop glass must not mirror the bright outdoor sky, which washed every shop front out white)
const GLASS = new THREE.MeshPhysicalMaterial({ color: 0x9fb8c4, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0, envMapIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false });
// a closed box that only throws shadow: round the hall and B2 so a low sun cannot shine in sideways through the earth
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide });
function shadowShell(parent, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), SHADOW_ONLY); m.position.set(x, y, z); m.castShadow = true; m.renderOrder = -1; m.userData.noAO = true; parent.add(m); return m;
}

// ---------------------------------------------------------------- a frame to build in (a rotated, shifted piece of the hall)
function makeFrame(parent, ox, oz, th, toWorld, yaw, baseY) {
  const group = new THREE.Group(); group.position.set(ox, 0, oz); group.rotation.y = th; parent.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const S = [], lights = [], ceil = [], glass = [], roof = [];
  const c = Math.cos(th), s = Math.sin(th);
  const toHall = (x, z) => [ox + x * c + z * s, oz - x * s + z * c];
  const F = {
    group, detail, S, lights, ceil, glass, roof, toHall,
    toW: (x, z) => { const [hx, hz] = toHall(x, z); return toWorld(hx, hz); },
    P: (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => S.push({ geo, color, x, y, z, ry, rx, rz }),
    box: (w, h, d, color, x, y, z, ry = 0) => S.push({ geo: B(w, h, d), color, x, y, z, ry }),
    block: (x, z, hw, hl, top, bot = -0.4) => { const [wx, wz] = F.toW(x, z); addBlocker(wx, wz, yaw + th, hw, hl, baseY + top, baseY + bot); },
    finish() {
      // Underground, the sun must not get in: the slabs over the rooms (roof) cast shadows and nothing else does, so the
      // rooms sit evenly in the slab's shadow with no shadow acne on their own walls.
      if (S.length) { const m = new THREE.Mesh(mergeParts(S), PART_MAT); m.receiveShadow = true; group.add(m); }
      if (roof.length) { const m = new THREE.Mesh(mergeParts(roof), PART_MAT); m.castShadow = true; group.add(m); }
      if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), GLOW));
      if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), CEIL));
      if (glass.length) { const g = new THREE.Mesh(mergeParts(glass), GLASS); g.renderOrder = 2; g.userData.noAO = true; group.add(g); }
    },
  };
  return F;
}
function person(look, scale = 0.63) {
  const rig = makeRig(); dressRig(rig, { shoes: 0x1c1c20, ...look }); rig.root.scale.setScalar(scale);
  const g = new THREE.Group(); g.add(rig.root); animateHuman(rig, { speed: 0 }, 0); return { g, rig };
}
// someone sitting (hips on a seat whose top is at y): thighs forward, knees bent, hands forward on a wheel
function seated(look, scale = 0.63, arms = -1.05) {
  const p = person(look, scale);
  p.rig.legL.rotation.x = p.rig.legR.rotation.x = -1.45;
  p.rig.armL.rotation.x = p.rig.armR.rotation.x = arms;
  settleHuman(p.rig, 1); settleHuman(p.rig, 1);
  p.g.position.y = -HIP_Y * scale + 0.04;          // (the group's origin goes where the seat's top is)
  const g = new THREE.Group(); g.add(p.g); return { g, rig: p.rig };
}
// the picture on a sim rig's screens: a grand prix circuit from the cockpit, with the lap timer
function simScreenTex(seed) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 80); sky.addColorStop(0, '#5aa0e6'); sky.addColorStop(1, '#cfe6f7'); g.fillStyle = sky; g.fillRect(0, 0, 512, 80);
  g.fillStyle = '#5f8f3a'; g.fillRect(0, 70, 512, 90);
  const bend = (seed % 3 - 1) * 90;
  g.fillStyle = '#4a4d52'; g.beginPath(); g.moveTo(120, 160); g.quadraticCurveTo(250 + bend * 0.3, 100, 250 + bend, 72); g.lineTo(262 + bend, 72); g.quadraticCurveTo(290 + bend * 0.3, 100, 392, 160); g.fill();
  for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#d4141e' : '#ffffff'; const t = k / 9, x = 120 + (250 + bend - 120) * t * t, y = 160 - 88 * t; g.fillRect(x - 12 + t * 8, y - 3, 16 - t * 10, 6 - t * 3); }
  g.fillStyle = '#1b1c1f'; g.fillRect(150, 132, 212, 28); g.fillStyle = '#c9a227'; g.font = 'bold 18px monospace'; g.textAlign = 'center'; g.fillText(`LAP 1  1:3${4 + seed % 5}.${100 + seed * 37 % 900}`, 256, 152);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Where the Lower Level is, in each airport's own frame (bigairports.js: x from the runway toward the curb, z along the
// terminal). It is under the terminal's landside hall: the stairs go down from the floor between the baggage claim and
// the south entrance (hub z -112 to -100, x 478 to 482), and the hall runs on along the terminal, under it and the
// curb road (hub x 444 to 516, z -100 to -44). rot turns the hall's own frame: -pi/2 = the hall's x runs along hub +z.
export const LOWER_AT = {
  hub_houston: { x: 480, z: -100, rot: -Math.PI / 2, store: 'target' },
  hub_austin: { x: 480, z: -100, rot: -Math.PI / 2, store: 'walmart' },
};
const NSTEP = 37, STEP_RUN = 0.3, STEP_HALF = 1.6;
// the opening in the terminal floor over the stairs, in the airport's frame: [x0, x1, z0, z1] (terminal.js leaves it open)
export function lowerLevelHole(hubId) {
  const at = LOWER_AT[hubId]; if (!at) return null;
  const x0 = -0.4 - NSTEP * STEP_RUN - 0.4, x1 = -0.3, w = STEP_HALF + 0.27;          // the flight's run in hall x, and its half width
  const c = Math.cos(at.rot), s = Math.sin(at.rot), P = (x, z) => [at.x + x * c + z * s, at.z - x * s + z * c];
  const pts = [P(x0, -w), P(x0, w), P(x1, -w), P(x1, w)];
  return [Math.min(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))];
}

export function buildLowerLevel({ scene, hub, store, at = LOWER_AT[hub.id] }) {
  store = store || at.store;
  const amenities = [], rides = [];
  const hc = Math.cos(hub.yaw), hs = Math.sin(hub.yaw);
  const W = (lx, lz) => [hub.x + lx * hc + lz * hs, hub.z - lx * hs + lz * hc];
  const yaw = hub.yaw + (at.rot || 0), c = Math.cos(yaw), sn = Math.sin(yaw);
  const [ox, oz] = W(at.x, at.z);
  const HW = (x, z) => [ox + x * c + z * sn, oz - x * sn + z * c];      // hall frame -> world
  const SURF = heightAt(hub.x, hub.z) + 0.3;                             // the terminal's floor (terminal.js FLOOR over the airfield's level)
  const HB = SURF - DEPTH, HY = HB + FLOOR, B2 = HB - DEPTH, B2Y = B2 + FLOOR;   // frames and walking floors
  const BIG = LOWER_STORES[store] || LOWER_STORES.target;
  const state = { built: false, lap: 0, testCar: null, ride: null, simT: 0, boards: [] };
  let root = null;
  const api = { amenities, rides, update, get built() { return state.built; }, floors: { surface: SURF, lower: HY, b2: B2Y }, where: { x: ox, z: oz } };

  function build() {
    state.built = true;
    root = new THREE.Group(); root.name = 'lower-level-' + hub.id; root.position.set(ox, HB, oz); root.rotation.y = yaw; scene.add(root);
    const top = new THREE.Group(); top.position.set(ox, SURF, oz); top.rotation.y = yaw; scene.add(top);
    const b2 = new THREE.Group(); b2.position.set(ox, B2, oz); b2.rotation.y = yaw; scene.add(b2);
    state.groups = [root, top, b2];
    const H = makeFrame(root, 0, 0, 0, HW, yaw, HB);                    // the hall itself
    const T = makeFrame(top, 0, 0, 0, HW, yaw, SURF);                   // what stands on the terminal floor
    const D = makeFrame(b2, 0, 0, 0, HW, yaw, B2);                      // the test-drive level
    const rng = mulberry32(hub.id.length * 977 + 13);
    const { x0, x1, z0, z1 } = HALL, Hh = HALL.H, len = z1 - z0, wid = x1 - x0, xm = (x0 + x1) / 2;

    // ================================================================ THE HALL: floor, walls, ceiling, light
    H.box(wid, 0.3, len, TERRAZZO, xm, 0.15, 0);
    H.box(wid, 0.012, 2 * WALK - 1.2, 0xc9c4b8, xm, FLOOR + 0.006, 0);                                  // the walk's darker band
    for (let x = x0 + 4; x < x1; x += 8) H.box(0.16, 0.014, 2 * WALK - 1.2, 0xb9b3a6, x, FLOOR + 0.008, 0);
    H.roof.push({ geo: B(wid + 0.6, 0.5, len + 0.6), color: 0x8e9196, x: xm, y: FLOOR + Hh + 0.25, z: 0 });   // ceiling slab
    shadowShell(root, wid + 1.2, Hh + 1.2, len + 1.2, xm, FLOOR + Hh / 2, 0);
    H.ceil.push({ geo: B(wid - 0.4, 0.04, len - 0.4), color: 0xf6f5f1, x: xm, y: FLOOR + Hh - 0.02, z: 0 });
    for (let x = x0 + 3; x < x1; x += 6) H.lights.push({ geo: B(0.3, 0.05, 2 * WALK - 2), color: 0xfff6e0, x, y: FLOOR + Hh - 0.05, z: 0 });
    for (const [wx, wz, ww, wl] of [[xm, z0 - 0.15, wid + 0.6, 0.3], [xm, z1 + 0.15, wid + 0.6, 0.3], [x1 + 0.15, 0, 0.3, len], [x0 - 0.15, (z0 - 1.9) / 2, 0.3, -1.9 - z0], [x0 - 0.15, (z1 + 1.9) / 2, 0.3, z1 - 1.9]]) {
      H.box(ww, Hh, wl, WHITE, wx, FLOOR + Hh / 2, wz); H.block(wx, wz, ww / 2, wl / 2, FLOOR + Hh);
    }
    H.ceil.push({ geo: B(0.04, Hh - 0.2, len - 0.6), color: 0xf2f1ec, x: x1 - 0.02, y: FLOOR + Hh / 2, z: 0 });
    // columns down the two edges of the walk
    for (let x = x0 + 8; x < x1 - 2; x += 12) for (const sz of [-1, 1]) { H.P(CY(0.3, 0.3, Hh, 18), WHITE, x, FLOOR + Hh / 2, sz * (WALK + 0.6)); H.block(x, sz * (WALK + 0.6), 0.35, 0.35, FLOOR + Hh); }
    addInterior(...HW(xm - 0.5, 0), yaw, wid / 2 + 0.6, len / 2, HY, HB + FLOOR + Hh);
    sign(H.group, 'LOWER LEVEL', '#16324f', '#ffffff', 5.0, 0.7, x0 + 0.2, FLOOR + 3.9, 0, Math.PI / 2, { lit: true, sub: `${BIG.name} · F1 Sim Centre · Volt Motors · Shop Street ↓ B2` });

    // ================================================================ STAIRS AND LIFT up to the terminal
    const NS = NSTEP, RISE = (SURF - HY) / NS, RUN = STEP_RUN, SX0 = -0.4 - NS * RUN, SW = STEP_HALF;   // the flight runs down toward +x into the hall
    for (let k = 0; k < NS; k++) {
      const xk = SX0 + (k + 0.5) * RUN, fy = SURF - (k + 1) * RISE;       // the step's top, in the world
      H.box(RUN + 0.02, fy - HB + 0.4, 2 * SW, 0xb9b6ae, xk, (fy - HB - 0.4) / 2 + 0.0, 0);
      H.box(0.04, 0.015, 2 * SW, 0xf2c12e, xk - RUN / 2 + 0.03, fy - HB + 0.006, 0);                   // the yellow nosing
      addInterior(...HW(xk, 0), yaw, RUN / 2 + 0.01, SW, fy, fy + 3.2);
    }
    addInterior(...HW(-0.2, 0), yaw, 0.25, SW, HY, HY + 3);
    for (const sz of [-1, 1]) {                                                                          // the well's side walls and handrails
      H.box(NS * RUN + 0.4, DEPTH - 0.05, 0.25, 0xe3e0d8, (SX0 - 0.4) / 2, (DEPTH - 0.05) / 2, sz * (SW + 0.13));
      H.block((SX0 - 0.4) / 2, sz * (SW + 0.13), (NS * RUN + 0.4) / 2, 0.15, DEPTH - 0.3);
      const L = Math.hypot(NS * RUN, SURF - HY), ang = Math.atan2(SURF - HY, NS * RUN);
      H.P(CY(0.03, 0.03, L, 10), CHROME, (SX0 - 0.4) / 2, (DEPTH + FLOOR) / 2 + 0.9, sz * (SW - 0.05), 0, 0, Math.PI / 2 - ang);
    }
    H.box(NS * RUN + 0.6, 0.3, 2 * SW + 0.6, 0xe3e0d8, (SX0 - 0.4) / 2, -0.4, 0);                         // (under the flight: nothing to see from the hall)
    { const [hx, hz] = HW((SX0 - 0.4) / 2, 0); addTerrainHole(hx, SURF - 2, hz, yaw, (NS * RUN) / 2 + 0.2, 4, SW + 0.25); }
    // In the terminal: a glass balustrade round the opening, the lift beside it, and signs over the top of the stairs.
    // The floor itself is left open by terminal.js (lowerLevelHole), and the walk floor and walls overhead are cut away for
    // anyone down here (world.js addUnderCut).
    for (const sz of [-1, 1]) {
      T.glass.push({ geo: B(NS * RUN, 1.05, 0.03), color: 0xffffff, x: (SX0 - 0.4) / 2 + 0.2, y: 0.55, z: sz * (SW + 0.25) });
      T.box(NS * RUN, 0.05, 0.08, CHROME, (SX0 - 0.4) / 2 + 0.2, 1.1, sz * (SW + 0.25));
      for (let x = SX0; x <= -0.3; x += 2.4) T.box(0.05, 1.1, 0.05, CHROME, x, 0.55, sz * (SW + 0.25));
      T.block((SX0 - 0.4) / 2 + 0.6, sz * (SW + 0.25), NS * RUN / 2 - 0.4, 0.08, 1.1, -0.3);
    }
    T.glass.push({ geo: B(0.03, 1.05, 2 * SW + 0.5), color: 0xffffff, x: -0.3, y: 0.55, z: 0 }); T.box(0.08, 0.05, 2 * SW + 0.5, CHROME, -0.3, 1.1, 0); T.block(-0.3, 0, 0.08, SW + 0.25, 1.1, -0.3);
    for (const sz of [-1, 1]) T.box(0.08, 1.1, 0.08, STEEL, SX0 - 0.4, 0.55, sz * (SW + 0.25));       // the posts at the top, where you step on
    sign(T.group, 'LOWER LEVEL  ↓', '#16324f', '#ffffff', 5.2, 0.8, SX0 - 0.3, 4.2, 0, -Math.PI / 2, { lit: true, sub: `${BIG.name} · F1 Sim Centre · Volt Motors` });
    sign(T.group, 'LOWER LEVEL  ↓', '#16324f', '#ffffff', 5.2, 0.8, SX0 - 0.26, 4.2, 0, Math.PI / 2, { lit: true, sub: `${BIG.name} · F1 Sim Centre · Volt Motors` });
    T.box(0.06, 0.06, 0.06, STEEL, SX0 - 0.28, 4.62, 0); for (const sz of [-1, 1]) T.box(0.03, 3.2, 0.03, STEEL, SX0 - 0.28, 4.6 + 1.6, sz * 2.0);
    // the lift: a glass shaft beside the stairs, a car that goes down to the hall
    const LZ = -(SW + 2.3);
    T.glass.push({ geo: B(2.2, 3.4, 2.2), color: 0xffffff, x: -1.6, y: 1.7, z: LZ }); T.box(2.4, 0.2, 2.4, STEEL, -1.6, 3.5, LZ); for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) T.box(0.12, 3.5, 0.12, STEEL, -1.6 + dx, 1.75, LZ + dz);
    T.block(-1.6, LZ, 1.15, 1.15, 3.4);
    sign(T.group, 'LIFT', '#16324f', '#ffffff', 1.2, 0.4, -2.75, 2.6, LZ, -Math.PI / 2, { lit: true, px: 512, sub: 'Lower Level' });
    H.glass.push({ geo: B(2.2, Hh, 2.2), color: 0xffffff, x: 1.4, y: FLOOR + Hh / 2, z: -(WALK - 1.6) }); H.block(1.4, -(WALK - 1.6), 1.15, 1.15, FLOOR + Hh);
    sign(H.group, 'LIFT', '#16324f', '#ffffff', 1.2, 0.4, 2.55, FLOOR + 2.6, -(WALK - 1.6), Math.PI / 2, { lit: true, px: 512, sub: 'Terminal · check-in' });
    sign(H.group, 'TERMINAL  ↑', '#16324f', '#ffffff', 3.2, 0.6, 0.3, FLOOR + 3.6, SW + 1.2, Math.PI / 2, { lit: true, sub: 'check-in · gates · baggage claim' });
    { const [lx, lz] = HW(-3.2, LZ), [hx, hz] = HW(3.4, -(WALK - 1.6));
      amenities.push({ x: lx, z: lz, y: SURF, r: 2.2, kind: 'lowerlift', hubId: hub.id, label: '🛗 Press E — lift down to the Lower Level', use: (ctx) => { ctx.moveTo(hx, HY, hz); ctx.toast(`🛗 *ding* Lower Level: ${BIG.name}, the F1 Sim Centre and Volt Motors.`, 5000); } });
      amenities.push({ x: hx, z: hz, y: HY, r: 2.2, kind: 'lowerlift', hubId: hub.id, label: '🛗 Press E — lift up to the terminal', use: (ctx) => { ctx.moveTo(lx, SURF, lz); ctx.toast('🛗 *ding* Terminal: check-in, security and baggage claim.', 4000); } }); }
    // The hall is below the Gulf's level, and the sea is one flat sheet right across the map: no water is drawn in here.
    { const pts = [HW(SX0 - 1, -(SW + 1)), HW(SX0 - 1, SW + 1), HW(HALL.x1 + 1, HALL.z0 - 1), HW(HALL.x1 + 1, HALL.z1 + 1), HW(HALL.x0 - 1, HALL.z0 - 1), HW(HALL.x0 - 1, HALL.z1 + 1)];
      addDryBox(Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1])), SURF); }
    // nothing of the terminal overhead is in the way down here, and its floor is open over the stairs
    addUnderCut(...HW((HALL.x0 + HALL.x1) / 2, 0), yaw, (HALL.x1 - HALL.x0) / 2 + 0.7, (HALL.z1 - HALL.z0) / 2 + 0.7, SURF - 1.0);
    addUnderCut(...HW((SX0 - 0.4) / 2, 0), yaw, (NS * RUN) / 2 + 0.2, SW + 0.12, SURF - 1.0, true);

    // ================================================================ THE BIG STORE (north side, its front on the walk)
    {
      const S = makeFrame(root, xm, WALK + 0.4, -Math.PI / 2, HW, yaw, HB);                             // its own frame: x into the store, z along the walk (z = -hall x)
      const DEP = z1 - WALK - 0.8, HWID = wid / 2 - 1;
      const col = BIG.col, colHex = '#' + col.toString(16).padStart(6, '0');
      // the store front: a coloured fascia, glass, a wide opening
      S.box(0.5, 1.3, 2 * HWID, col, 0, FLOOR + Hh - 0.8, 0);
      sign(S.group, BIG.name, colHex, BIG.fg, 9, 1.0, -0.27, FLOOR + Hh - 0.8, -6, -Math.PI / 2, { lit: true, px: 2048 });
      if (store === 'target') {                                                                          // the bullseye
        for (const [r, cc, dx] of [[0.62, 0xcc0000, 0], [0.42, 0xffffff, 0.01], [0.21, 0xcc0000, 0.02]]) S.P(CY(r, r, 0.03, 32), cc, -0.28 - dx, FLOOR + Hh - 0.8, 1.2, 0, 0, Math.PI / 2);
      } else {                                                                                           // the spark
        for (let k = 0; k < 6; k++) S.P(B(0.06, 0.13, 0.42), 0xffc220, -0.28, FLOOR + Hh - 0.8 + Math.cos(k * Math.PI / 3) * 0.32, 1.2 + Math.sin(k * Math.PI / 3) * 0.32, 0, k * Math.PI / 3, 0);
      }
      for (const [za, zb] of [[-HWID, -9], [9, HWID]]) { S.glass.push({ geo: B(0.05, Hh - 1.5, zb - za), color: 0xffffff, x: 0, y: FLOOR + (Hh - 1.5) / 2, z: (za + zb) / 2 }); S.block(0, (za + zb) / 2, 0.1, (zb - za) / 2, FLOOR + Hh); }
      for (let z = -HWID; z <= HWID + 0.01; z += 3) if (Math.abs(z) >= 9) S.box(0.08, Hh - 1.5, 0.06, STEEL, 0, FLOOR + (Hh - 1.5) / 2, z);
      S.box(DEP, 0.02, 2 * HWID, 0xe9e6de, DEP / 2, FLOOR + 0.012, 0);
      for (let x = 3; x < DEP; x += 4) S.lights.push({ geo: B(0.25, 0.04, 2 * HWID - 2), color: 0xffffff, x, y: FLOOR + Hh - 0.05, z: 0 });
      // checkout lanes inside the doors: belt, register, lane number on a lit pole
      for (let k = 0; k < 5; k++) {
        const z = -7 + k * 3.4;
        S.box(3.2, 0.9, 0.8, 0xe2dfd8, 4.2, FLOOR + 0.45, z); S.box(3.0, 0.03, 0.55, 0x2b2f36, 4.2, FLOOR + 0.915, z); S.box(0.5, 0.35, 0.4, 0x23262a, 5.5, FLOOR + 1.1, z - 0.15);
        S.P(CY(0.04, 0.04, 2.2, 10), STEEL, 2.6, FLOOR + 1.1, z + 0.35); S.lights.push({ geo: B(0.05, 0.35, 0.35), color: col, x: 2.6, y: FLOOR + 2.3, z: z + 0.35 });
        S.block(4.2, z, 1.6, 0.4, FLOOR + 1.0);
        const p = person({ shirt: col, pants: 0x232a3a, skin: [0xf0c8a0, 0xc68a5a, 0x8d5a3b][k % 3], hair: 0x1a1a1e, shortSleeve: true }); p.g.position.set(4.8, FLOOR, z + 0.95); p.g.rotation.y = Math.PI; S.detail.add(p.g);
      }
      // the aisles: double-sided gondolas, stocked shelves in seeded colours
      const pal = store === 'target' ? [0xcc0000, 0xf2c12e, 0x1f78d1, 0x2e9e4f, 0xf4f4f4, 0xff7a00, 0x5a2f8f, 0x17181b] : [0x0071ce, 0xffc220, 0x2e9e4f, 0xc8102e, 0xf4f4f4, 0xff7a00, 0x6e4a2f, 0x17181b];
      for (let k = 0; k < 7; k++) {
        const z = -HWID + 6 + k * 3.6; if (z > HWID - 5) break;
        const ax0 = 9, ax1 = DEP - 10, L = ax1 - ax0, xc = (ax0 + ax1) / 2;
        S.box(L, 0.15, 1.0, 0x8a8f96, xc, FLOOR + 0.08, z); S.box(L, 1.6, 0.06, 0xd6d8db, xc, FLOOR + 0.95, z);
        for (const y of [0.5, 0.95, 1.4]) S.box(L, 0.03, 1.0, 0xc9ccd0, xc, FLOOR + y, z);
        for (const side of [-1, 1]) for (const y of [0.18, 0.53, 0.98, 1.43]) {
          let x = ax0 + 0.15;
          while (x < ax1 - 0.4) { const w = 0.25 + rng() * 0.5, h = 0.18 + rng() * 0.2; S.box(w - 0.03, h, 0.36, pal[(rng() * pal.length) | 0], x + w / 2, FLOOR + y + h / 2, z + side * 0.27); x += w; }
        }
        S.box(0.06, 0.4, 0.8, col, ax0 - 0.05, FLOOR + 2.0, z); S.P(CY(0.02, 0.02, Hh - 2.3, 6), STEEL, ax0 - 0.05, FLOOR + 2.2 + (Hh - 2.3) / 2, z);
        S.block(xc, z, L / 2, 0.55, FLOOR + 1.7);
      }
      // the shopping carts by the door
      for (let k = 0; k < 4; k++) { const z = HWID - 4.5 + k * 0.32; S.box(0.9, 0.5, 0.55, col, 1.6, FLOOR + 0.75, z); S.box(0.9, 0.04, 0.55, STEEL, 1.6, FLOOR + 0.3, z); }
      S.block(1.6, HWID - 4, 0.5, 0.8, FLOOR + 1.0);
      for (const sz of [-1, 1]) { S.box(DEP, Hh, 0.25, WHITE, DEP / 2, FLOOR + Hh / 2, sz * (HWID + 0.12)); S.block(DEP / 2, sz * (HWID + 0.12), DEP / 2, 0.15, FLOOR + Hh); }
      // the shelf you buy from and its till: the real shop (buildStore) along the back wall
      const st = buildStore(BIG, { x0: DEP - 8.5, x1: DEP, z0: -HWID + 1, z1: HWID - 1 }, S);
      sign(S.group, BIG.name + (store === 'target' ? ' · TOYS & GAMES' : ' · TOYS, SPORTS & SNACKS'), colHex, BIG.fg, 12, 0.8, DEP - 0.3, FLOOR + 3.2, 0, -Math.PI / 2, { lit: true, px: 2048 });
      wireStore(st, S);
      S.finish();
    }

    // ================================================================ south side: F1 SIM CENTRE, APXGP shop, TESLA
    // their own frames: x into the room (= -hall z), z along the walk (= +hall x)
    const southFrame = (xa, xb) => makeFrame(root, (xa + xb) / 2, -(WALK + 0.4), Math.PI / 2, HW, yaw, HB);
    const front = (F, half, col, door) => {                                                              // glass shop front with a door gap at [door0, door1]
      F.box(0.4, 1.0, 2 * half, col, 0, FLOOR + Hh - 0.6, 0);
      for (const [za, zb] of [[-half, door[0]], [door[1], half]]) if (zb - za > 0.2) { F.glass.push({ geo: B(0.05, Hh - 1.2, zb - za), color: 0xffffff, x: 0, y: FLOOR + (Hh - 1.2) / 2, z: (za + zb) / 2 }); F.block(0, (za + zb) / 2, 0.1, (zb - za) / 2, FLOOR + Hh); }
      for (let z = -half; z <= half + 0.01; z += 2.5) if (z < door[0] - 0.05 || z > door[1] + 0.05) F.box(0.08, Hh - 1.2, 0.06, STEEL, 0, FLOOR + (Hh - 1.2) / 2, z);
      for (const d of door) F.box(0.1, Hh - 1.2, 0.1, STEEL, 0, FLOOR + (Hh - 1.2) / 2, d);
    };
    const DEPS = -(z0) - WALK - 0.8;                                                                      // their depth
    // ---- F1 SIM CENTRE (hall x 1..30) ----
    {
      const F = southFrame(1, 30), half = 14.5;
      front(F, half, BLACK, [-3, 3]);
      for (const sz of [-1, 1]) { F.box(DEPS, Hh, 0.25, 0x1b1c1f, DEPS / 2, FLOOR + Hh / 2, sz * (half + 0.12)); F.block(DEPS / 2, sz * (half + 0.12), DEPS / 2, 0.15, FLOOR + Hh); }
      sign(F.group, 'F1 SIM CENTRE', '#141416', '#c9a227', 8, 0.9, -0.23, FLOOR + Hh - 0.6, 0, -Math.PI / 2, { lit: true, px: 2048 });
      F.box(DEPS, 0.02, 2 * half, 0x24262a, DEPS / 2, FLOOR + 0.012, 0);                                  // dark rubber floor
      for (let x = 2; x < DEPS; x += 3) F.lights.push({ geo: B(0.08, 0.04, 2 * half - 2), color: 0xffffff, x, y: FLOOR + Hh - 0.05, z: 0 });
      F.lights.push({ geo: B(DEPS - 1, 0.06, 0.06), color: GOLD, x: DEPS / 2, y: FLOOR + 0.1, z: -half + 0.15 }, { geo: B(DEPS - 1, 0.06, 0.06), color: GOLD, x: DEPS / 2, y: FLOOR + 0.1, z: half - 0.15 });
      F.box(0.1, Hh, 2 * half, 0x1b1c1f, DEPS - 0.05, FLOOR + Hh / 2, 0);
      // eight rigs in two rows, each with three screens on a stand in front of it
      const rigs = [];
      for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
        const x = 7 + r * 9, z = -10.5 + k * 7, id = r * 4 + k;
        // (the driver faces +x, toward the screens)
        F.box(1.8, 0.06, 0.8, 0x8a8f96, x, FLOOR + 0.15, z); for (const sz of [-1, 1]) F.box(1.8, 0.08, 0.06, 0x9aa1aa, x, FLOOR + 0.12, z + sz * 0.38);
        // a reclined racing bucket: the pan, the back tilted 20 degrees, side bolsters, a head pad; the pedal box; the wheel on its column
        const SEAT = id % 2 ? 0xd4141e : GOLD;
        F.box(0.6, 0.08, 0.5, 0x141416, x - 0.32, FLOOR + 0.43, z); F.box(0.46, 0.18, 0.3, 0x2b2f36, x - 0.32, FLOOR + 0.3, z);
        F.P(B(0.1, 0.8, 0.5), 0x141416, x - 0.7, FLOOR + 0.82, z, 0, 0, 0.35); F.P(B(0.03, 0.42, 0.18), SEAT, x - 0.64, FLOOR + 0.88, z, 0, 0, 0.35);
        for (const sz of [-1, 1]) { F.box(0.55, 0.12, 0.07, 0x141416, x - 0.3, FLOOR + 0.52, z + sz * 0.26); F.P(B(0.1, 0.62, 0.07), 0x141416, x - 0.66, FLOOR + 0.8, z + sz * 0.26, 0, 0, 0.35); }
        F.P(B(0.1, 0.22, 0.26), 0x141416, x - 0.84, FLOOR + 1.27, z, 0, 0, 0.35);
        F.box(0.36, 0.2, 0.42, 0x2b2f36, x + 0.72, FLOOR + 0.28, z); for (const pz of [-0.12, 0, 0.12]) F.P(B(0.03, 0.16, 0.07), CHROME, x + 0.6, FLOOR + 0.42, z + pz, 0, 0, 0.5);
        F.P(CY(0.035, 0.035, 0.72, 10), 0x2b2f36, x + 0.42, FLOOR + 0.62, z, 0, 0, 0.75);
        F.P(new THREE.TorusGeometry(0.14, 0.022, 8, 28), 0x141416, x + 0.2, FLOOR + 0.9, z, Math.PI / 2, 0, -0.35); F.box(0.05, 0.1, 0.16, 0x23262a, x + 0.21, FLOOR + 0.9, z); F.lights.push({ geo: B(0.01, 0.03, 0.1), color: 0x7fe39a, x: x + 0.18, y: FLOOR + 0.93, z });
        F.box(0.08, 1.2, 0.08, 0x2b2f36, x + 1.35, FLOOR + 0.6, z);
        const tex = simScreenTex(id + hub.id.length);
        for (const sz of [-1, 0, 1]) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.52), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
          m.position.set(x + 1.3 - Math.abs(sz) * 0.2, FLOOR + 1.25, z + sz * 0.86); m.rotation.y = -Math.PI / 2 - sz * 0.45; F.detail.add(m);
          F.box(0.05, 0.58, 0.96, BLACK, x + 1.34 - Math.abs(sz) * 0.2, FLOOR + 1.25, z + sz * 0.88, sz * 0.45);
        }
        F.block(x + 0.2, z, 1.25, 0.55, FLOOR + 1.5);
        const seat = new THREE.Object3D(); seat.position.set(x - 0.4, FLOOR + 0.47, z); seat.rotation.y = Math.PI / 2; F.group.add(seat);   // (at the cushion's top: the rider's hips go here)
        // three of the rigs have someone racing in them already
        const taken = id === 1 || id === 4 || id === 6;
        if (taken) {
          const p = seated({ shirt: [0x141416, 0xdc0000, 0x1f78d1][id % 3], pants: 0x232a3a, skin: [0xf0c8a0, 0xc68a5a, 0x8d5a3b][id % 3], hair: [0x1a1a1e, 0x6b3a1e, 0x3a2a1c][id % 3], shortSleeve: true });
          p.g.position.set(x - 0.34, FLOOR + 0.47, z); p.g.rotation.y = Math.PI / 2; F.detail.add(p.g);
        }
        rigs.push({ id, x, z, seat, F, taken });
      }
      // the leaderboard on the back wall
      const lb = document.createElement('canvas'); lb.width = 1024; lb.height = 640; const lbTex = new THREE.CanvasTexture(lb); lbTex.colorSpace = THREE.SRGBColorSpace;
      const lbm = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.0), new THREE.MeshBasicMaterial({ map: lbTex, toneMapped: false })); lbm.position.set(DEPS - 0.12, FLOOR + 2.6, -6.5); lbm.rotation.y = -Math.PI / 2; F.detail.add(lbm);
      state.boards.push({ canvas: lb, tex: lbTex });
      // the sim desk, and a staff member
      F.box(0.8, 1.05, 3.0, BLACK, 3, FLOOR + 0.52, 10.5); F.box(0.85, 0.05, 3.05, GOLD, 3, FLOOR + 1.07, 10.5); F.block(3, 10.5, 0.45, 1.55, FLOOR + 1.2);
      { const p = person({ shirt: 0x141416, pants: 0x232a3a, skin: 0xc68a5a, hair: 0x1a1a1e, shortSleeve: true }); p.g.position.set(3.9, FLOOR, 10.5); p.g.rotation.y = -Math.PI / 2; F.detail.add(p.g); }
      sign(F.group, 'SIM DESK', '#141416', '#c9a227', 2.2, 0.4, 3, FLOOR + 2.4, 10.5, -Math.PI / 2, { lit: true, px: 512, sub: 'pick a rig · press E' });
      // team wall: a stripe in every team's colours
      TEAMS.forEach((t, k) => { F.box(0.06, 1.8, 2.0, t.c[0], DEPS - 0.15, FLOOR + 2.2, 3 + k * 0.95 - 5, 0); });
      F.finish();
      // the rigs: sit in and race one lap of TX Speedway
      const NAMES = TEAMS.flatMap((t) => t.drivers.map((d) => d[0]));
      let best = 0; try { best = +(localStorage.getItem('tcnm_sim_best') || 0); } catch (e) { /* none */ }
      const field = NAMES.slice(0, 7).map((n, k) => ({ n, t: 94.2 + k * 0.37 + (k * 7919 % 13) / 40 }));
      const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`;
      const paintBoard = (you) => {
        for (const { canvas, tex } of state.boards) {
          const g = canvas.getContext('2d'); g.fillStyle = '#141416'; g.fillRect(0, 0, 1024, 640);
          g.fillStyle = '#c9a227'; g.font = 'bold 54px "Segoe UI", sans-serif'; g.fillText('F1 SIM CENTRE · TX Speedway · FASTEST LAPS', 36, 72);
          const rows = [...field, ...(best ? [{ n: 'YOU', t: best, me: true }] : [])].sort((a, b) => a.t - b.t).slice(0, 8);
          rows.forEach((r, i) => { g.fillStyle = r.me ? '#c9a227' : '#ffffff'; g.font = `${r.me ? 'bold ' : ''}44px monospace`; g.fillText(`${String(i + 1).padStart(2)}  ${r.n.toUpperCase().padEnd(22).slice(0, 22)} ${fmt(r.t)}`, 36, 150 + i * 60); });
          if (you) { g.fillStyle = '#7fe39a'; g.font = '36px monospace'; g.fillText(`last lap: ${fmt(you)}`, 36, 625); }
          tex.needsUpdate = true;
        }
      };
      paintBoard(0);
      for (const r of rigs) {
        const [wx, wz] = r.F.toW(r.x - 1.7, r.z);
        if (r.taken) continue;
        const ride = { name: `F1 sim (rig ${r.id + 1})`, emoji: '🏎️', mounts: [r.seat], seat: { x: 0, y: -0.86, z: 0.06 }, armX: -1.05, camDist: 3.2, board: { x: wx, z: wz - 2, y: HY }, justArrived: false, t: 0, sim: true };
        rides.push(ride);
        amenities.push({ x: wx, z: wz, y: HY, r: 1.4, kind: 'simrig', hubId: hub.id, label: `🏎️ Press E — race the F1 sim (rig ${r.id + 1}): one lap of TX Speedway in the APXGP car`,
          use: (ctx) => { ride.t = 0; ride.justArrived = false; state.ride = ride; ctx.boardRide(ride); ctx.toast('🏎️ Lights out! One lap of the Texas Speedway in the APXGP car…', 5000); } });
        ride.finish = (toast) => {
          const lap = 93.6 + ((Date.now() / 37) % 1) * 3.2 + (r.id % 3) * 0.11;
          const pb = !best || lap < best; if (pb) { best = lap; try { localStorage.setItem('tcnm_sim_best', String(best)); } catch (e) { /* this visit */ } }
          const pos = [...field.map((f) => f.t), lap].sort((a, b) => a - b).indexOf(lap) + 1;
          paintBoard(lap);
          toast(`🏁 ${fmt(lap)}: P${pos} of 8 on the board${pb ? ' · your best lap!' : ` · your best is ${fmt(best)}`}`, 7000);
        };
      }
    }
    // ---- APXGP · F1 SIM SHOP (hall x 30..40) ----
    {
      const F = southFrame(30, 40), half = 4.8;
      F.box(0.4, 1.0, 2 * half, BLACK, 0, FLOOR + Hh - 0.6, 0);
      const st = buildStore(LOWER_STORES.apxgp, { x0: 0.4, x1: Math.min(11, DEPS), z0: -half, z1: half }, F);
      wireStore(st, F);
      // the middle of the shop: a half-size APXGP car on a turntable plinth, a helmet in a glass case, the team wall
      const mini = buildF1Car({ base: APXGP.base, accent: APXGP.accent, style: APXGP.style, number: 9, helmet: 0xf4f4f4, wheels: 'fixed' }); mini.scale.setScalar(0.5); mini.position.set(4.2, FLOOR + 0.32, -1.2); mini.rotation.y = 0.5; F.detail.add(mini);
      F.P(CY(1.7, 1.75, 0.3, 40), BLACK, 4.2, FLOOR + 0.15, -1.2); F.P(CY(1.72, 1.72, 0.03, 40), GOLD, 4.2, FLOOR + 0.31, -1.2); F.block(4.2, -1.2, 1.5, 1.5, FLOOR + 0.9);
      F.box(0.5, 1.0, 0.5, BLACK, 4.4, FLOOR + 0.5, 3.2); F.box(0.52, 0.03, 0.52, GOLD, 4.4, FLOOR + 1.0, 3.2); F.glass.push({ geo: B(0.46, 0.46, 0.46), color: 0xffffff, x: 4.4, y: FLOOR + 1.25, z: 3.2 }); F.block(4.4, 3.2, 0.3, 0.3, FLOOR + 1.5);
      F.P(new THREE.SphereGeometry(0.15, 20, 14), BLACK, 4.4, FLOOR + 1.2, 3.2); F.P(B(0.06, 0.07, 0.2), 0x2b2f36, 4.25, FLOOR + 1.23, 3.2); F.P(B(0.2, 0.025, 0.31), GOLD, 4.42, FLOOR + 1.29, 3.2);
      sign(F.group, 'APXGP', '#141416', '#c9a227', 4.4, 1.1, 5.0, FLOOR + 2.3, -half + 0.32, 0, { lit: true, px: 1024, sub: 'no. 7 Sonny Hayes · no. 9 Joshua Pearce' });
      F.finish();
    }
    // ---- TESLA showroom (hall x 40..55.5) with the lift to B2 ----
    {
      const F = southFrame(40, 55.5), half = 7.6;
      front(F, half, 0xf4f4f4, [-2.5, 2.5]);
      for (const sz of [-1, 1]) { F.box(DEPS, Hh, 0.25, WHITE, DEPS / 2, FLOOR + Hh / 2, sz * (half + 0.12)); F.block(DEPS / 2, sz * (half + 0.12), DEPS / 2, 0.15, FLOOR + Hh); }
      for (const sz of [-1, 1]) F.ceil.push({ geo: B(DEPS - 0.4, Hh - 0.3, 0.03), color: 0xf6f6f4, x: DEPS / 2, y: FLOOR + Hh / 2, z: sz * (half - 0.02) });
      sign(F.group, 'TESLA', '#f4f4f4', '#e82127', 5.0, 0.8, -0.23, FLOOR + Hh - 0.6, 0, -Math.PI / 2, { lit: true, px: 2048, font: 'bold 120px "Segoe UI", Verdana, sans-serif' });
      F.box(DEPS, 0.02, 2 * half, 0xf7f7f5, DEPS / 2, FLOOR + 0.012, 0);
      for (let x = 2; x < DEPS; x += 3) F.lights.push({ geo: B(0.5, 0.04, 2 * half - 2), color: 0xffffff, x, y: FLOOR + Hh - 0.05, z: 0 });
      F.ceil.push({ geo: B(0.04, Hh - 0.3, 2 * half - 0.4), color: 0xf6f6f4, x: DEPS - 0.06, y: FLOOR + Hh / 2, z: 0 });
      // two cars on show, white plinths
      [[5.5, -3.8, 0xe82127, 'roadster', 0.6], [11.8, 3.3, 0xb9bdc2, 'angular', 2.5], [18.0, -3.6, 0xf4f4f4, 'electric', 0.9]].forEach(([x, z, color, type, ry]) => {
        const car = buildRoadCar({ type, color, static: true }); car.position.set(x, FLOOR + 0.12, z); car.rotation.y = ry; F.detail.add(car);
        F.P(CY(3.0, 3.0, 0.12, 40), 0xf4f4f4, x, FLOOR + 0.06, z); F.block(x, z, 2.5, 2.5, FLOOR + 1.6);
      });
      // the design desk and a product specialist; the test-drive wall
      F.box(2.6, 0.95, 0.8, 0xf4f4f4, 19.5, FLOOR + 0.48, 5.2); F.box(2.65, 0.04, 0.85, 0x17181b, 19.5, FLOOR + 0.97, 5.2); F.block(19.5, 5.2, 1.35, 0.45, FLOOR + 1.1);
      F.box(0.05, 0.4, 0.6, 0x17181b, 19.4, FLOOR + 1.2, 5.0); F.lights.push({ geo: B(0.01, 0.34, 0.54), color: 0xdfe8f2, x: 19.37, y: FLOOR + 1.2, z: 5.0 });
      { const p = person({ shirt: 0x17181b, pants: 0x232a3a, skin: 0xe0b184, hair: 0x6b3a1e, shortSleeve: true }); p.g.position.set(19.5, FLOOR, 6.0); p.g.rotation.y = Math.PI; F.detail.add(p.g); }
      sign(F.group, 'MODEL Y', '#17181b', '#ffffff', 5.0, 1.2, 12.0, FLOOR + 2.6, -half + 0.32, 0, { lit: true, px: 1024, sub: 'book a test drive · lift to B2 at the back' });
      // the shelf of model cars, and the test-drive lift at the back
      const st = buildStore(LOWER_STORES.tesla, { x0: DEPS - 7, x1: DEPS, z0: half - 6.8, z1: half - 0.2 }, F); wireStore(st, F);
      F.glass.push({ geo: B(2.2, Hh, 2.2), color: 0xffffff, x: DEPS - 1.4, y: FLOOR + Hh / 2, z: -half + 1.6 }); F.block(DEPS - 1.4, -half + 1.6, 1.15, 1.15, FLOOR + Hh);
      sign(F.group, 'TEST DRIVE  ↓  B2', '#17181b', '#ffffff', 2.6, 0.45, DEPS - 2.55, FLOOR + 2.7, -half + 1.6, -Math.PI / 2, { lit: true, px: 1024 });
      F.finish();
      const [lx, lz] = F.toW(DEPS - 3.0, -half + 1.6), [bx, bz] = HW(44, -30);
      amenities.push({ x: lx, z: lz, y: HY, r: 1.8, kind: 'lowerlift', hubId: hub.id, label: '🛗 Press E — lift down to B2: the Volt Motors test drive', use: (ctx) => { ctx.moveTo(bx, B2Y, bz); ctx.toast('🛗 *ding* B2: the test track. Walk to the Model Y and press E to drive.', 5500); } });
      amenities.push({ x: bx, z: bz, y: B2Y, r: 1.8, kind: 'lowerlift', hubId: hub.id, label: '🛗 Press E — lift up to the Volt Motors showroom', use: (ctx) => { ctx.moveTo(lx, HY, lz); ctx.toast('🛗 *ding* Lower Level, Volt Motors.', 3000); } });
    }

    // ================================================================ the walk: the APXGP car on a plinth, benches, planters
    {
      const car = buildF1Car({ base: APXGP.base, accent: APXGP.accent, style: APXGP.style, number: 7, helmet: APXGP.helmet, wheels: 'fixed' }); car.position.set(28, FLOOR + 0.41, 0); car.rotation.y = Math.PI / 2; H.detail.add(car);
      H.P(CY(3.4, 3.5, 0.4, 48), BLACK, 28, FLOOR + 0.2, 0); H.P(CY(3.42, 3.42, 0.04, 48), GOLD, 28, FLOOR + 0.39, 0); H.block(28, 0, 3.0, 3.0, FLOOR + 1.3);
      sign(H.group, 'APXGP', '#141416', '#c9a227', 2.4, 0.5, 28, FLOOR + 0.2, 3.52, 0, { lit: true, px: 512, sub: 'no. 7 · Sonny Hayes' });
      for (const x of [14, 42]) { H.box(4.0, 0.45, 1.6, 0x6e4a2f, x, FLOOR + 0.23, 2.8); H.block(x, 2.8, 2.0, 0.8, FLOOR + 0.5); H.box(1.6, 0.6, 1.6, 0x8a8f96, x + 3.2, FLOOR + 0.3, 2.8); H.P(new THREE.SphereGeometry(0.75, 14, 10), 0x2e7d46, x + 3.2, FLOOR + 1.05, 2.8); H.block(x + 3.2, 2.8, 0.8, 0.8, FLOOR + 1.0); }
    }
    // ================================================================ B2 north: SHOP STREET (shopstreet.js), down the glass lift at the walk's east end
    state.street = buildShopStreet({ b2, HW, yaw, B2, B2Y, HY, H, amenities, hubId: hub.id, makeFrame, shadowShell });
    H.finish(); T.finish();

    // ================================================================ B2: THE TEST TRACK
    {
      const bx0 = 2, bx1 = 55, bz0 = -36, bz1 = -6, bw = bx1 - bx0, bl = bz1 - bz0, bxm = (bx0 + bx1) / 2, bzm = (bz0 + bz1) / 2, BH = 5.5;
      D.box(bw, 0.3, bl, 0x4a4d52, bxm, 0.15, bzm);
      D.roof.push({ geo: B(bw + 0.6, 0.5, bl + 0.6), color: 0x8e9196, x: bxm, y: FLOOR + BH + 0.25, z: bzm });
      shadowShell(b2, bw + 1.2, BH + 1.2, bl + 1.2, bxm, FLOOR + BH / 2, bzm);
      D.ceil.push({ geo: B(bw - 0.4, 0.04, bl - 0.4), color: 0xd9dadc, x: bxm, y: FLOOR + BH - 0.02, z: bzm });
      for (const [wx, wz, ww, wl] of [[bxm, bz0 - 0.15, bw + 0.6, 0.3], [bxm, bz1 + 0.15, bw + 0.6, 0.3], [bx0 - 0.15, bzm, 0.3, bl], [bx1 + 0.15, bzm, 0.3, bl]]) { D.box(ww, BH, wl, 0x9aa1aa, wx, FLOOR + BH / 2, wz); D.block(wx, wz, ww / 2, wl / 2, FLOOR + BH); }
      for (let x = bx0 + 3; x < bx1; x += 5) D.lights.push({ geo: B(0.3, 0.05, bl - 4), color: 0xeaf6ff, x, y: FLOOR + BH - 0.05, z: bzm });
      // the loop: two straights and two bends, painted on the floor (a 16 m wide stadium shape)
      const R = 8, cx0 = bx0 + 6 + R, cx1 = bx1 - 6 - R, czm = bzm;
      const loop = [];
      for (let i = 0; i <= 120; i++) {
        const u = i / 120, Ls = cx1 - cx0, P = 2 * Ls + 2 * Math.PI * R; let d = u * P, x, z, h;
        if (d < Ls) { x = cx0 + d; z = czm - R; h = 0; } else if ((d -= Ls) < Math.PI * R) { const a = -Math.PI / 2 + d / R; x = cx1 + Math.cos(a) * R; z = czm + Math.sin(a) * R; h = a + Math.PI / 2; }
        else if ((d -= Math.PI * R) < Ls) { x = cx1 - d; z = czm + R; h = Math.PI; } else { d -= Ls; const a = Math.PI / 2 + d / R; x = cx0 + Math.cos(a) * R; z = czm + Math.sin(a) * R; h = a + Math.PI / 2; }
        loop.push({ x, z, h });
      }
      for (let i = 0; i < loop.length - 1; i += 2) { const p = loop[i]; D.box(1.2, 0.012, 0.15, 0xf4f4f4, p.x, FLOOR + 0.01, p.z, -p.h); }
      // yellow edge lines either side of the lane: tangent (cos h, sin h), normal (-sin h, cos h)
      for (const e of [-1, 1]) for (let i = 0; i < loop.length - 1; i++) { const p = loop[i]; D.box(1.05, 0.01, 0.1, 0xf2c12e, p.x - e * 3.2 * Math.sin(p.h), FLOOR + 0.008, p.z + e * 3.2 * Math.cos(p.h), -p.h); }
      // the platform by the lift, and a sign
      D.box(6, 0.15, 3, 0xc9c4b8, 44, FLOOR + 0.08, -30 + 1.8); sign(D.group, 'TESLA TEST TRACK', '#17181b', '#ffffff', 5.0, 0.7, 44, FLOOR + 3.2, -35.75, 0, { lit: true, sub: 'Model Y · two laps' });
      D.glass.push({ geo: B(2.2, BH, 2.2), color: 0xffffff, x: 44, y: FLOOR + BH / 2, z: -33.6 });
      D.finish();
      addInterior(...HW(bxm, bzm), yaw, bw / 2, bl / 2, B2Y, B2 + FLOOR + BH);
      // the test car
      const car = buildRoadCar({ type: 'electric', color: 0x1f4d7a }); b2.add(car);
      const P = (s) => { const n = loop.length - 1, f = ((s % 1) + 1) % 1 * n, i = Math.floor(f), t = f - i, a = loop[i], b = loop[i + 1]; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: Math.atan2(b.x - a.x, b.z - a.z) }; };
      const place = (s) => { const p = P(s); car.position.set(p.x, FLOOR + 0.01, p.z); car.rotation.y = p.h; };
      place(0.5);
      const seat = new THREE.Object3D(); seat.position.set(0.38, 0.52, 0.1); car.add(seat);   // (the driver's cushion, roadcar.js 'electric' seat)
      const [sx, sz] = HW(44, -28);
      const ride = { name: 'Volt Motors Model Y test drive', emoji: '🚙', mounts: [seat], seat: { x: 0, y: -0.86, z: 0 }, armX: -1.0, camDist: 6, board: { x: sx, z: sz, y: B2Y }, justArrived: false, s: 0.5, laps: 0 };
      rides.push(ride);
      state.testCar = { car, place, ride };
      const [ax, az] = HW(P(0.5).x, P(0.5).z - 1.8);
      amenities.push({ x: ax, z: az, y: B2Y, r: 3.2, kind: 'testdrive', hubId: hub.id, label: '🚙 Press E — test drive the Model Y (two laps)',
        use: (ctx) => { ride.s = 0.5; ride.laps = 0; ride.justArrived = false; state.ride = ride; ctx.boardRide(ride); ctx.toast('🚙 The Model Y pulls away in silence. Two laps of the test track…', 5000); } });
    }

    // put a store's shelf and till into the world as amenities (same as the terminals' stores, bigairports.js)
    function wireStore(st, F) {
      const [cx, cz] = F.toW(st.center.x, st.center.z), where = { def: st.def, x: cx, z: cz, r: st.half + 6 };
      for (const pr of st.products) {
        const [x, z] = F.toW(pr.x, pr.z);
        amenities.push({ x, z, y: HY, r: 0.95, kind: 'shopitem', hubId: hub.id, item: pr.item, store: st, label: `🛒 Press E — ${pr.item.name} (${pr.item.price ? pr.item.price + '🪙' : 'FREE'})`, use: (ctx) => ctx.shop.add(pr.item, st.def, where) });
      }
      const [tx, tz] = F.toW(st.till.x, st.till.z);
      amenities.push({ x: tx, z: tz, y: HY, r: 1.7, kind: 'shoptill', hubId: hub.id, store: st, label: `🧾 Press E — pay at ${st.def.name}`, use: (ctx) => ctx.shop.checkout(st.def, where) });
    }
  }

  function update(dt, viewer) {
    const vd = viewer ? Math.hypot(viewer.x - ox, viewer.z - oz) : 0;
    if (!state.built) { if (viewer && vd < 700) build(); return; }
    // once built it stayed drawn from anywhere (200+ draw calls seen from TX Speedway, 5 km away): hide it beyond 900 m
    const show = vd < 900;
    if (state.groups && state.groups[0].visible !== show) for (const g of state.groups) g.visible = show;
    if (state.street) state.street.update(viewer);
    const r = state.ride;
    if (r && r.sim && !r.justArrived) { r.t += dt; if (r.t > 12) { r.justArrived = true; if (api.toast) r.finish(api.toast); state.ride = null; } }
    const tc = state.testCar;
    if (tc) {
      if (r === tc.ride && !r.justArrived) {
        const v = 9 + 4 * Math.min(1, r.laps + (r.s % 1));                    // m/s, about 20 to 30 mph
        r.s += dt * v / 110; tc.place(r.s); if (r.s >= 2.5) { r.justArrived = true; tc.place(0.5); state.ride = null; if (api.toast) api.toast('🚙 Back at the start. Thanks for test-driving the Model Y!', 4500); }
      }
    }
  }
  return api;
}
