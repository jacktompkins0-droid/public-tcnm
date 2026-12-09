// iconcruise.js — Royal Caribbean's Icon of the Seas, sailing between Galveston and Seward (Alaska) on a timetable.
//
//   const cruise = createIconCruise({ scene, player, toast, applePay: () => applePayFx, clock: () => clockT, camera })
//   cruise.update(dt, camPos)       every frame, after the trains (it moves the ship; the player is carried by carry())
//   cruise.carry(player)            main.js carryOnTrain() hands a vessel over to this (the ship turns about its middle)
//   cruise.action(x, y, z)          { d, label, go } for the E prompt, or null
//   cruise.teleports / cruise.teleport(name)
//
// The ship (gfx/iconship.js) is built at true size. Its decks are a "vessel plan" (gfx/vesselplan.js) that world.js
// asks for floors and walls while it moves (addVessel). The Galveston cruise terminal and the Seward pier are two
// more vessel plans that never move.
//
// The timetable (one round trip every 3,840 real s = 12 game hours; the game day is 7,680 s):
//   leaves Galveston 8:00 AM and 8:00 PM, 15 minutes (real) to Seward, 17 minutes alongside, 15 back, 17 alongside.
//   The open sea in between is the Gulf: past the oil rigs, then a fade, then the Gulf of Alaska into Resurrection Bay.
import * as THREE from 'three';
import { stockRefusal, stockBought } from './stockrule.js';
import { buildIconShip, SHIP, DY, LAYOUT, CAROUSEL } from './gfx/iconship.js';
import { createVesselPlan } from './gfx/vesselplan.js';
import { addVessel, heightAt } from './world.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { registerPhoneApp } from './phone.js';
import { alaskaGround } from './alaska.js';

const DAY = 7680, CYCLE = 3840, ORIGIN = 640;           // ORIGIN: 8:00 AM is 2 game hours after the clock's 6:00 AM zero
export const GAL_SEA = -1.0, AK_SEA = 0;                 // water levels (galveston.js GULF_Y, alaska.js ALASKA_SEA_Y)
export const GAL_BERTH = { x: 3290, z: 2215, yaw: -Math.PI / 2 };   // bow west, port side (local -x) to the quay (north)
export const AK_BERTH = { x: 16270, z: -12350, yaw: Math.PI };      // starboard (local +x) to the Seward pier (west)
const PRICE_ROUND = 400, PRICE_ONE = 250;

// ---- the timetable: phases in seconds of the cycle
export const PH = {
  R: [0, 180],          // backing out of the Galveston berth (stern first)
  P: [180, 260],        // turning round in the channel
  F: [260, 660],        // out into the Gulf, past the rigs
  K: [660, 900],        // the Gulf of Alaska: into Resurrection Bay and alongside at Seward
  SEWARD: [900, 1920],  // alongside at Seward
  D: [1920, 2120],      // away from Seward, out of the bay
  A: [2120, 2820],      // the Gulf again, back to Galveston and alongside
  GAL: [2820, 3840],    // alongside at Galveston
};
const DOOR_PAD_IN = 20, DOOR_PAD_OUT = 60;               // gangway doors open 20 s after arriving, close 60 s before leaving

// ---- the courses (x, z), each sailed bow first except R
export const PATHS = {
  R: [[3290, 2215], [3420, 2216], [3560, 2226], [3720, 2255], [3850, 2300], [3950, 2360]],
  F: [[3950, 2360], [4300, 2430], [4600, 2560], [4800, 2800], [4810, 3150], [4810, 3700], [4860, 4300], [5300, 4950], [5900, 5300], [7000, 5450]],
  K: [[17400, -12850], [17000, -12835], [16760, -12720], [16670, -12500], [16660, -12300], [16610, -12130], [16470, -12040], [16340, -12110], [16275, -12240], [16270, -12350]],
  D: [[16270, -12350], [16272, -12520], [16330, -12680], [16480, -12800], [16800, -12860], [17400, -12860]],
  A: [[7000, 5450], [5900, 5300], [5300, 4950], [4860, 4300], [4810, 3700], [4810, 3150], [4800, 2800], [4600, 2560], [4250, 2380], [3900, 2275], [3650, 2228], [3450, 2216], [3290, 2215]],
};
// easing in and out of each leg (seconds at the start and end spent speeding up / slowing down)
const EASE = { R: [40, 40], F: [60, 0], K: [0, 90], D: [60, 0], A: [0, 140] };

const mod = (a, n) => ((a % n) + n) % n;
const smooth = (t) => t * t * (3 - 2 * t);
function makeCurve(pts) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  c.arcLengthDivisions = 400;
  return c;
}
const CURVES = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, makeCurve(p)]));
const LEN = Object.fromEntries(Object.entries(CURVES).map(([k, c]) => [k, c.getLength()]));

// distance along a leg of length L, T seconds long, t seconds in, with ein/eout seconds of easing
function along(L, T, t, ein, eout) {
  const v = L / (T - ein / 2 - eout / 2);
  if (t <= 0) return 0;
  if (t >= T) return L;
  let s = 0;
  if (t < ein) return v * t * t / (2 * ein);
  s = v * ein / 2;
  const cruise = T - ein - eout;
  if (t < ein + cruise) return s + v * (t - ein);
  s += v * cruise;
  const u = t - ein - cruise;
  return Math.min(L, s + v * u - v * u * u / (2 * eout));
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
function onLeg(k, t, out) {
  const [a, b] = PH[k], [ein, eout] = EASE[k];
  const s = along(LEN[k], b - a, t, ein, eout), u = Math.min(1, Math.max(0, s / LEN[k]));
  CURVES[k].getPointAt(u, _p); CURVES[k].getTangentAt(u, _t);
  out.x = _p.x; out.z = _p.z;
  out.yaw = k === 'R' ? Math.atan2(-_t.x, -_t.z) : Math.atan2(_t.x, _t.z);
  out.moving = t > 0 && t < b - a;
  return out;
}
const yawR1 = (() => { CURVES.R.getTangentAt(1, _t); return Math.atan2(-_t.x, -_t.z); })();
const yawF0 = (() => { CURVES.F.getTangentAt(0, _t); return Math.atan2(_t.x, _t.z); })();
const angDiff = (a, b) => mod(b - a + Math.PI, Math.PI * 2) - Math.PI;

// where the ship is at second `cyc` of its cycle: { x, z, yaw, sea, region: 'tx'|'ak', phase, moving }
export function shipPose(cyc, out = {}) {
  cyc = mod(cyc, CYCLE);
  out.moving = false;
  if (cyc < PH.R[1]) { onLeg('R', cyc - PH.R[0], out); out.phase = 'R'; }
  else if (cyc < PH.P[1]) {
    const f = smooth((cyc - PH.P[0]) / (PH.P[1] - PH.P[0]));
    const [x, z] = PATHS.R[PATHS.R.length - 1];
    out.x = x; out.z = z; out.yaw = yawR1 + angDiff(yawR1, yawF0) * f; out.phase = 'P'; out.moving = true;
  } else if (cyc < PH.F[1]) { onLeg('F', cyc - PH.F[0], out); out.phase = 'F'; }
  else if (cyc < PH.K[1]) { onLeg('K', cyc - PH.K[0], out); out.phase = 'K'; }
  else if (cyc < PH.SEWARD[1]) { out.x = AK_BERTH.x; out.z = AK_BERTH.z; out.yaw = AK_BERTH.yaw; out.phase = 'SEWARD'; }
  else if (cyc < PH.D[1]) { onLeg('D', cyc - PH.D[0], out); out.phase = 'D'; }
  else if (cyc < PH.A[1]) { onLeg('A', cyc - PH.A[0], out); out.phase = 'A'; }
  else { out.x = GAL_BERTH.x; out.z = GAL_BERTH.z; out.yaw = GAL_BERTH.yaw; out.phase = 'GAL'; }
  if (out.phase === 'SEWARD' || out.phase === 'GAL') out.moving = false;
  out.region = (out.phase === 'K' || out.phase === 'SEWARD' || out.phase === 'D') ? 'ak' : 'tx';
  out.sea = out.region === 'ak' ? AK_SEA : GAL_SEA;
  return out;
}
// the cycle second for a game clock (0..1 from 6:00 AM)
export const cycleAt = (clockT) => mod(clockT * DAY - ORIGIN, CYCLE);
export function doorsOpenAt(cyc) {
  cyc = mod(cyc, CYCLE);
  const at = (p) => cyc >= PH[p][0] + DOOR_PAD_IN && cyc < PH[p][1] - DOOR_PAD_OUT;
  return at('SEWARD') ? 'ak' : at('GAL') ? 'tx' : null;
}
// "8:00 PM" for a game clock (0..1 from 6:00 AM)
export function clockText(clockT) {
  const m = Math.round(mod(clockT, 1) * 1440 + 360) % 1440, h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

// ---- small builders
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n);
const box = (parts, x0, x1, y0, y1, z0, z1, color, o = {}) => parts.push({ geo: B(x1 - x0, y1 - y0, z1 - z0), color, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, ...o });
function signMesh(text, w, h, bg = '#0b2f6b', fg = '#ffffff', sub = null) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = Math.round(cv.height * (sub ? 0.46 : 0.62));
  g.font = `bold ${fs}px sans-serif`;
  while (g.measureText(text).width > cv.width * 0.92 && fs > 10) { fs -= 2; g.font = `bold ${fs}px sans-serif`; }
  g.fillText(text, cv.width / 2, cv.height * (sub ? 0.38 : 0.52));
  if (sub) { g.font = `${Math.round(cv.height * 0.2)}px sans-serif`; g.fillText(sub, cv.width / 2, cv.height * 0.78); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  return m;
}

let _inside = null;
const INSIDE_MAT = () => (_inside = _inside || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2e2e2e }));
// ---------------------------------------------------------------------------------------- Galveston Cruise Terminal
// A hall on piles over the water south of the island's shore, a covered gangway up to the ship's deck 5 door, the
// ticket gate, and a quay along the berth. Its plan is in its own frame: origin TC, no turn.
const TC = { x: 3225, z: 2090 };
export const GAL_TERMINAL = {
  hall: { x0: 3160, x1: 3290, z0: 2004, z1: 2120, y: 6.5, top: 15 },
  ramp: { x0: 3200, x1: 3240, z0: 1980, z1: 2004 },
  gang: { x0: 3278.5, x1: 3281.5, z0: 2120, z1: 2190.6 },
  gateZ: 2126,
  quay: { x0: 3100, x1: 3480, z0: 2150, z1: 2189.4, y: 2.4 },
  door: { x: 3280, z: 2190.2, y: 9.5 },          // the ship's deck 5 door (deck 5 is 10.5 m above the water; the Gulf is at -1)
};
function buildGalTerminal(groundY) {
  const T = GAL_TERMINAL, H = T.hall, y = H.y;
  const group = new THREE.Group(); group.name = 'cruise-terminal'; group.position.set(TC.x, 0, TC.z);
  const L = (x, z) => [x - TC.x, z - TC.z];
  const plan = createVesselPlan({ x0: -80, x1: 270, z0: -130, z1: 120, cell: 8 });
  const F = (x0, x1, z0, z1, yy, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); return plan.floor(a, b, c, d, yy, o); };
  const W = (x0, x1, z0, z1, y0, y1, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); return plan.wall(a, b, c, d, y0, y1, o); };
  const parts = [];
  const P = (x0, x1, y0, y1, z0, z1, color, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); box(parts, a, b, y0, y1, c, d, color, o); };
  // the entrance ramp down from the road on the hill to the hall floor
  const r = T.ramp, gy = Math.max(y, groundY);
  F(r.x0, r.x1, r.z0, r.z1, gy, { y1: y, along: 'z', tag: 'ramp' });
  W(r.x0 - 0.4, r.x0, r.z0 + 4, r.z1, y, gy + 1.1, { cam: false }); W(r.x1, r.x1 + 0.4, r.z0 + 4, r.z1, y, gy + 1.1, { cam: false });
  P(r.x0, r.x1, Math.min(y, gy) - 1.2, Math.max(y, gy), r.z0, r.z1, 0xb9b4a8);
  // the hall: floor, walls with the doors, roof, glass front
  F(H.x0, H.x1, H.z0, H.z1, y, { ceil: H.top - 0.4, tag: 'terminal' });
  W(H.x0, r.x0, H.z0, H.z0 + 0.5, y, H.top); W(r.x1, H.x1, H.z0, H.z0 + 0.5, y, H.top);
  W(H.x0, H.x0 + 0.5, H.z0, H.z1, y, H.top); W(H.x1 - 0.5, H.x1, H.z0, H.z1, y, H.top);
  W(H.x0, T.gang.x0, H.z1 - 0.5, H.z1, y, H.top); W(T.gang.x1, H.x1, H.z1 - 0.5, H.z1, y, H.top);
  P(H.x0, H.x1, y - 0.4, y, H.z0, H.z1, 0xd8d2c4);                                // floor
  P(H.x0, H.x1, H.top, H.top + 0.6, H.z0, H.z1, 0xeef2f5);                         // roof
  const ceil = []; { const [a0, c0] = L(H.x0 + 0.5, H.z0 + 0.5), [b0, d0] = L(H.x1 - 0.5, H.z1 - 0.5); box(ceil, a0, b0, H.top - 0.08, H.top, c0, d0, 0xe6e8ea); }
  P(H.x0 + 4, H.x1 - 4, H.top + 0.6, H.top + 2.6, H.z0 + 6, H.z1 - 6, 0x0b2f6b);   // the blue clerestory
  P(H.x0, H.x0 + 0.5, y, H.top, H.z0, H.z1, 0xf4f1ea); P(H.x1 - 0.5, H.x1, y, H.top, H.z0, H.z1, 0xf4f1ea);
  P(H.x0, H.x1, y, H.top, H.z1 - 0.5, H.z1, 0xf4f1ea);
  P(H.x0, r.x0, y + 4, H.top, H.z0, H.z0 + 0.5, 0xf4f1ea); P(r.x1, H.x1, y + 4, H.top, H.z0, H.z0 + 0.5, 0xf4f1ea); P(r.x0, r.x1, y + 5, H.top, H.z0, H.z0 + 0.5, 0xf4f1ea);
  // piles under the hall, into the water
  for (let x = H.x0 + 6; x < H.x1; x += 16) for (let z = H.z0 + 6; z < H.z1; z += 16) P(x - 0.6, x + 0.6, GAL_SEA - 6, y - 0.4, z - 0.6, z + 0.6, 0x9a9488);
  // inside: check-in counters (Royal Caribbean blue), seats, the security arch, the ticket gate
  for (let i = 0; i < 6; i++) { const x = H.x0 + 14 + i * 9; P(x, x + 6, y, y + 1.1, H.z0 + 26, H.z0 + 28, 0x1c4f9b); W(...[x, x + 6].map((q) => q), H.z0 + 26, H.z0 + 28, y, y + 1.1); }
  for (let row = 0; row < 5; row++) for (let k = 0; k < 4; k++) { const x = H.x0 + 76 + k * 11, z = H.z0 + 44 + row * 9; P(x, x + 8, y, y + 0.45, z, z + 1.6, 0x2f6fbf); P(x, x + 8, y + 0.45, y + 1.0, z + 1.3, z + 1.6, 0x2f6fbf); W(x, x + 8, z, z + 1.6, y, y + 0.6, { cam: false }); }
  // planters down the middle, light panels in the ceiling, a banner of the ship on the west wall
  for (let z = H.z0 + 40; z < H.z1 - 16; z += 18) { P(H.x0 + 60, H.x0 + 63, y, y + 0.7, z, z + 3, 0x8a7d6b); parts.push({ geo: new THREE.IcosahedronGeometry(1.5, 1), color: 0x3f8f3a, x: H.x0 + 61.5 - TC.x, y: y + 1.9, z: z + 1.5 - TC.z }); W(H.x0 + 60, H.x0 + 63, z, z + 3, y, y + 0.9, { cam: false }); }
  // the gate: a glass wall across the ship end of the hall, with the turnstile in the middle (one way: see update)
  const gz = T.gateZ;
  W(H.x0 + 100, T.gang.x0 - 2, gz - 0.2, gz + 0.2, y, y + 2.2); W(T.gang.x1 + 2, H.x1, gz - 0.2, gz + 0.2, y, y + 2.2);
  const gate = W(T.gang.x0 - 2, T.gang.x1 + 2, gz - 0.2, gz + 0.2, y, y + 2.2, { tag: 'gate' });
  P(H.x0 + 100, H.x1, y, y + 2.2, gz - 0.1, gz + 0.1, 0x9fd3e6);
  W(H.x0 + 100, H.x0 + 100.4, gz - 0.2, H.z1, y, y + 2.2);                          // the gate pen's side
  P(H.x0 + 100, H.x0 + 100.4, y, y + 2.2, gz, H.z1, 0x9fd3e6);
  P(T.gang.x0 - 2.3, T.gang.x0 - 1.9, y, y + 2.4, gz - 0.6, gz + 0.6, 0x333a44); P(T.gang.x1 + 1.9, T.gang.x1 + 2.3, y, y + 2.4, gz - 0.6, gz + 0.6, 0x333a44);
  // the covered gangway out to the ship's door: it climbs gently from the hall (6.5) to deck 5 (9.5), as real ones do
  const g = T.gang, gy1 = T.door.y, glen = g.z1 - (g.z0 - 0.5), grx = -Math.atan2(gy1 - y, glen);
  F(g.x0, g.x1, g.z0 - 0.5, g.z1, y, { y1: gy1, along: 'z', ceil: gy1 + 2.6, tag: 'gangway' });
  W(g.x0 - 0.3, g.x0, g.z0, g.z1, y, gy1 + 2.6); W(g.x1, g.x1 + 0.3, g.z0, g.z1, y, gy1 + 2.6);
  const endWall = W(g.x0, g.x1, g.z1 - 0.2, g.z1 + 0.2, gy1, gy1 + 2.6, { tag: 'gangend' });      // when no ship is there
  {
    const cz = (g.z0 - 0.5 + g.z1) / 2 - TC.z, cy = (y + gy1) / 2, L2 = Math.hypot(glen, gy1 - y);
    const S = (x0, x1, dy0, dy1, color) => parts.push({ geo: B(x1 - x0, dy1 - dy0, L2), color, x: (x0 + x1) / 2 - TC.x, y: cy + (dy0 + dy1) / 2, z: cz, rx: grx });
    S(g.x0 - 0.3, g.x1 + 0.3, -0.3, 0, 0x8a8f96);                     // the deck
    S(g.x0 - 0.3, g.x1 + 0.3, 2.6, 2.8, 0xeef2f5);                    // the roof
    S(g.x0 - 0.3, g.x0, 1.1, 2.6, 0x9fd3e6); S(g.x1, g.x1 + 0.3, 1.1, 2.6, 0x9fd3e6);
    S(g.x0 - 0.3, g.x0, 0, 1.1, 0xeef2f5); S(g.x1, g.x1 + 0.3, 0, 1.1, 0xeef2f5);
  }
  for (let z = g.z0 + 10; z < g.z1; z += 16) { const yz = y + (gy1 - y) * (z - g.z0 + 0.5) / glen; P((g.x0 + g.x1) / 2 - 0.4, (g.x0 + g.x1) / 2 + 0.4, GAL_SEA - 3, yz - 0.3, z - 0.4, z + 0.4, 0x9a9488); }
  // the quay along the berth (a deck on piles), with bollards and fenders
  const q = T.quay;
  P(q.x0, q.x1, q.y - 0.8, q.y, q.z0, q.z1, 0xa8a398);
  for (let x = q.x0 + 4; x < q.x1; x += 12) { P(x - 0.5, x + 0.5, GAL_SEA - 5, q.y - 0.8, q.z0 + 3, q.z0 + 4, 0x8a857a); P(x - 0.5, x + 0.5, GAL_SEA - 5, q.y - 0.8, q.z1 - 4, q.z1 - 3, 0x8a857a); }
  for (let x = q.x0 + 10; x < q.x1; x += 24) { parts.push({ geo: CYL(0.35, 0.45, 0.8, 10), color: 0x222428, x: x - TC.x, y: q.y + 0.4, z: q.z1 - 1.2 - TC.z }); P(x - 1.2, x + 1.2, q.y - 2.6, q.y - 0.3, q.z1 - 0.2, q.z1 + 0.4, 0x1a1a1a); }
  F(q.x0, q.x1, q.z0, q.z1, q.y, { tag: 'quay' });
  W(q.x0, q.x1, q.z0 - 0.3, q.z0, q.y, q.y + 1.1, { cam: false }); W(q.x0 - 0.3, q.x0, q.z0, q.z1, q.y, q.y + 1.1, { cam: false }); W(q.x1, q.x1 + 0.3, q.z0, q.z1, q.y, q.y + 1.1, { cam: false });
  W(q.x0, q.x1, q.z1, q.z1 + 0.3, q.y, q.y + 1.1, { cam: false, tag: 'quayedge' });
  P(q.x0, q.x1, q.y, q.y + 1.1, q.z0 - 0.3, q.z0, 0xdddddd);
  plan.finish();
  for (let x = H.x0 + 10; x < H.x1 - 10; x += 20) for (let z = H.z0 + 10; z < H.z1 - 6; z += 20) { const [a0, c0] = L(x, z); box(ceil, a0, a0 + 8, H.top - 0.14, H.top - 0.09, c0, c0 + 3, 0xffffff); }   // light panels
  const mesh = new THREE.Mesh(mergeParts(parts), INSIDE_MAT()); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xd2d2d2 })));
  // the signs
  const s1 = signMesh('ROYAL CARIBBEAN', 60, 7, '#0b2f6b', '#ffffff', 'GALVESTON CRUISE TERMINAL 3');
  { const [x, z] = L((H.x0 + H.x1) / 2, H.z0 - 0.4); s1.position.set(x, H.top - 4.5, z); s1.rotation.y = Math.PI; group.add(s1); }
  const s2 = signMesh('⚓ ICON OF THE SEAS', 18, 2.4, '#ffffff', '#0b2f6b', 'Boarding · Gate 1 · tickets on your phone (Cruise app)');
  { const [x, z] = L((g.x0 + g.x1) / 2, gz - 0.5); s2.position.set(x, y + 4.2, z); s2.rotation.y = Math.PI; group.add(s2); }
  const s3 = signMesh('Check-in · Royal Caribbean', 50, 3, '#1c4f9b', '#ffffff');
  { const [x, z] = L(H.x0 + 40, H.z0 + 27.2); s3.position.set(x, y + 3.4, z); s3.rotation.y = Math.PI; group.add(s3); }
  const s4 = signMesh('ICON OF THE SEAS', 40, 6, '#2fc3df', '#0b2f6b', '20 decks · 365 m · the world\'s biggest cruise ship · to Alaska');
  { const [x, z] = L(H.x0 + 0.6, (H.z0 + H.z1) / 2); s4.position.set(x, y + 6, z); s4.rotation.y = Math.PI / 2; group.add(s4); }
  group.traverse((o) => { o.__noCull = true; });
  return { group, plan, gate, endWall };
}

// ---------------------------------------------------------------------------------------- the Seward cruise pier
// A walkway from the shore out to a quay, a ramp up to a landing at the ship's deck 5 door. Plan origin SC.
const SC = { x: 16190, z: -12400 };
export const AK_PIER = {
  walk: { z0: -12470, z1: -12462, y: 2.5 },
  quay: { x0: 16226, x1: 16240, z0: -12470, z1: -12300, y: 2.5 },
  ramp: { x0: 16236, x1: 16240, z0: -12445, z1: -12380 },       // y 2.5 at z0, 10.5 at z1 (deck 5)
  landing: { x0: 16236, x1: 16240, z0: -12380, z1: -12357 },
  bridge: { x0: 16240, x1: 16245.6, z0: -12361.3, z1: -12358.7 },
  door: { x: 16245.2, z: -12360, y: 10.5 },
};
function buildSewardPier() {
  const A = AK_PIER, group = new THREE.Group(); group.name = 'cruise-pier-seward'; group.position.set(SC.x, 0, SC.z);
  const L = (x, z) => [x - SC.x, z - SC.z];
  const plan = createVesselPlan({ x0: -200, x1: 80, z0: -100, z1: 120, cell: 8 });
  const F = (x0, x1, z0, z1, yy, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); return plan.floor(a, b, c, d, yy, o); };
  const W = (x0, x1, z0, z1, y0, y1, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); return plan.wall(a, b, c, d, y0, y1, o); };
  const parts = [];
  const P = (x0, x1, y0, y1, z0, z1, color, o) => { const [a, c] = L(x0, z0), [b, d] = L(x1, z1); box(parts, a, b, y0, y1, c, d, color, o); };
  // where the walkway meets the land: walk west from the quay until the ground is above the deck
  let shoreX = A.quay.x0 - 20;
  for (let x = A.quay.x0; x > SC.x - 190; x -= 2) { if (alaskaGround(x, (A.walk.z0 + A.walk.z1) / 2).h > A.walk.y - 0.3) { shoreX = x; break; } shoreX = x; }
  const wy = A.walk.y, q = A.quay;
  F(shoreX - 4, q.x0, A.walk.z0, A.walk.z1, wy, { tag: 'pier' });
  W(shoreX, q.x0, A.walk.z0 - 0.3, A.walk.z0, wy, wy + 1.1, { cam: false }); W(shoreX, q.x0, A.walk.z1, A.walk.z1 + 0.3, wy, wy + 1.1, { cam: false });
  P(shoreX - 4, q.x0, wy - 0.7, wy, A.walk.z0, A.walk.z1, 0x8b7a62);
  P(shoreX, q.x0, wy, wy + 1.1, A.walk.z0 - 0.15, A.walk.z0, 0x5a4a38); P(shoreX, q.x0, wy, wy + 1.1, A.walk.z1, A.walk.z1 + 0.15, 0x5a4a38);
  for (let x = shoreX + 4; x < q.x0; x += 8) for (const z of [A.walk.z0 + 0.6, A.walk.z1 - 0.6]) P(x - 0.3, x + 0.3, AK_SEA - 6, wy - 0.7, z - 0.3, z + 0.3, 0x4a3f33);
  // the quay
  F(q.x0, q.x1, q.z0, q.z1, wy, { tag: 'quay' });
  P(q.x0, q.x1, wy - 1.0, wy, q.z0, q.z1, 0x9d9a92);
  for (let z = q.z0 + 4; z < q.z1; z += 10) for (const x of [q.x0 + 1, q.x1 - 1]) P(x - 0.5, x + 0.5, AK_SEA - 8, wy - 1, z - 0.5, z + 0.5, 0x6e6b64);
  W(q.x0 - 0.3, q.x0, A.walk.z1 + 0.3, q.z1, wy, wy + 1.1, { cam: false }); W(q.x0, q.x1, q.z1, q.z1 + 0.3, wy, wy + 1.1, { cam: false }); W(q.x0, q.x1, q.z0 - 0.3, q.z0, wy, wy + 1.1, { cam: false });
  W(q.x1, q.x1 + 0.3, q.z0, A.ramp.z0, wy, wy + 1.1, { cam: false }); W(q.x1, q.x1 + 0.3, A.landing.z1, q.z1, wy, wy + 1.1, { cam: false });
  P(q.x0 - 0.15, q.x0, wy, wy + 1.1, A.walk.z1 + 0.3, q.z1, 0xdddddd); P(q.x1, q.x1 + 0.15, wy, wy + 1.1, q.z0, A.ramp.z0, 0xdddddd);
  for (let z = q.z0 + 8; z < q.z1; z += 24) parts.push({ geo: CYL(0.35, 0.45, 0.8, 10), color: 0x222428, x: q.x1 - 1.2 - SC.x, y: wy + 0.4, z: z - SC.z });
  // the ramp up to the landing, and the landing to the door bridge
  const r = A.ramp, la = A.landing, b = A.bridge, dy = A.door.y;
  F(r.x0, r.x1, r.z0, r.z1, wy, { y1: dy, along: 'z', tag: 'ramp' });
  W(r.x0 - 0.3, r.x0, r.z0, r.z1, wy, dy + 1.1, { cam: false });
  F(la.x0, la.x1, la.z0, la.z1, dy, { tag: 'landing' });
  W(la.x0 - 0.3, la.x0, la.z0, la.z1, dy, dy + 1.1, { cam: false }); W(la.x0, la.x1, la.z1, la.z1 + 0.3, dy, dy + 1.1, { cam: false });
  W(la.x1, la.x1 + 0.3, la.z0, b.z0, dy, dy + 1.1, { cam: false });
  const gate = W(r.x0, r.x1, r.z0 - 0.4, r.z0, wy, wy + 2.2, { tag: 'gate' });
  F(b.x0 - 0.2, b.x1, b.z0, b.z1, dy, { tag: 'gangway' });
  W(b.x0, b.x1, b.z0 - 0.3, b.z0, dy, dy + 1.1, { cam: false }); W(b.x0, b.x1, b.z1, b.z1 + 0.3, dy, dy + 1.1, { cam: false });
  const endWall = W(b.x1 - 0.3, b.x1, b.z0, b.z1, dy, dy + 2.2, { tag: 'gangend' });
  // the ramp and landing drawn as one sloped box and a flat one
  { const len = Math.hypot(r.z1 - r.z0, dy - wy); const [cx, cz] = L((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2); parts.push({ geo: B(r.x1 - r.x0, 0.3, len), color: 0x8a8f96, x: cx, y: (wy + dy) / 2 - 0.15, z: cz, rx: -Math.atan2(dy - wy, r.z1 - r.z0) }); }
  P(la.x0, la.x1, dy - 0.3, dy, la.z0, la.z1, 0x8a8f96); P(b.x0, b.x1, dy - 0.3, dy, b.z0, b.z1, 0x8a8f96);
  for (let z = la.z0 + 2; z < la.z1; z += 8) P(la.x0 + 1.5, la.x0 + 2.2, wy, dy - 0.3, z, z + 0.7, 0x6e6b64);
  P(la.x0 - 0.15, la.x0, dy, dy + 1.1, la.z0, la.z1, 0xffd23b);
  P(r.x0 - 0.3, r.x0, wy, wy + 2.2, r.z0 - 0.6, r.z0 - 0.2, 0x333a44); P(r.x1, r.x1 + 0.3, wy, wy + 2.2, r.z0 - 0.6, r.z0 - 0.2, 0x333a44);
  plan.finish();
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  const s = signMesh('ROYAL CARIBBEAN · SEWARD', 14, 2.2, '#0b2f6b', '#ffffff', 'Icon of the Seas · boarding at the ramp');
  { const [x, z] = L(q.x0 + 4, r.z0 - 6); s.position.set(x, wy + 3.6, z); s.rotation.y = -Math.PI / 2; group.add(s); }
  for (const z of [r.z0 - 6]) { const [x, zz] = L(q.x0 + 4, z); for (const dx of [-0.2]) { const pole = new THREE.Mesh(B(0.2, 3.6, 0.2), new THREE.MeshLambertMaterial({ color: 0x333a44 })); pole.position.set(x + dx + 0.3, wy + 1.8, zz); group.add(pole); } }
  group.traverse((o) => { o.__noCull = true; });
  return { group, plan, gate, endWall, shoreX };
}

// ---------------------------------------------------------------------------------------- oil rigs in the Gulf
const RIG_SPOTS = [[3800, 4300], [8600, 5200], [10200, 4400], [9500, 2800], [11400, 3400], [4200, 5600], [6500, 4300]];
export function rigSites() {
  const out = [];
  for (const [x, z] of RIG_SPOTS) {
    let ok = true;
    for (let dx = -40; dx <= 40 && ok; dx += 20) for (let dz = -40; dz <= 40 && ok; dz += 20) if (heightAt(x + dx, z + dz) > -5) ok = false;
    if (!ok) continue;
    let near = Infinity;
    for (const k of ['F', 'A', 'R']) for (let u = 0; u <= 1; u += 0.01) { CURVES[k].getPointAt(u, _p); near = Math.min(near, Math.hypot(_p.x - x, _p.z - z)); }
    if (near < 700) continue;
    out.push({ x, z, yaw: (x * 0.013 + z * 0.007) % Math.PI });
  }
  return out;
}
function buildRig(rng) {
  const parts = [], Y = GAL_SEA;
  const leg = 0xc9b037, deck = 0x5f6a72, white = 0xe8e8e8, red = 0xc23a2b;
  for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) { parts.push({ geo: CYL(1.6, 2.2, 44, 10), color: leg, x, y: Y + 8, z }); parts.push({ geo: CYL(1.6, 1.6, 4, 10), color: 0x333333, x, y: Y + 31, z }); }
  for (const yy of [Y + 4, Y + 16]) { box(parts, -14, 14, yy, yy + 0.8, -14.4, -13.6, leg); box(parts, -14, 14, yy, yy + 0.8, 13.6, 14.4, leg); box(parts, -14.4, -13.6, yy, yy + 0.8, -14, 14, leg); box(parts, 13.6, 14.4, yy, yy + 0.8, -14, 14, leg); }
  box(parts, -22, 22, Y + 30, Y + 36, -20, 20, deck);
  box(parts, -21, 2, Y + 36, Y + 44, -19, 2, white);
  box(parts, -21, -4, Y + 44, Y + 50, -19, -6, white);
  for (let i = 0; i < 12; i++) box(parts, -20 + i * 1.8, -19 + i * 1.8, Y + 37, Y + 38.2, 2, 2.1, 0x2a6f9f);
  // the derrick: a tapering lattice tower
  const H = 42, base = Y + 36;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push({ geo: B(0.6, H, 0.6), color: white, x: 10 + sx * 3.2, y: base + H / 2, z: 8 + sz * 3.2, rx: sz * 0.07, rz: -sx * 0.07 });
  for (let k = 1; k < 9; k++) { const yy = base + k * H / 9, w = 6.4 * (1 - k / 11); box(parts, 10 - w / 2, 10 + w / 2, yy, yy + 0.3, 8 - w / 2, 8 + w / 2, white); }
  box(parts, 8.5, 11.5, base + H, base + H + 2, 6.5, 9.5, red);
  // the crane, the helideck, the flare boom
  parts.push({ geo: CYL(1, 1.2, 8, 10), color: 0xf2c300, x: -16, y: Y + 40, z: 14 });
  parts.push({ geo: B(1, 1, 30), color: 0xf2c300, x: -16, y: Y + 48, z: 14 + 12, rx: -0.5 });
  parts.push({ geo: CYL(11, 11, 0.6, 20), color: 0x2f3a30, x: -10, y: Y + 51, z: -12 });
  parts.push({ geo: CYL(7, 7, 0.65, 20), color: 0xf2c300, x: -10, y: Y + 51.02, z: -12 });
  parts.push({ geo: CYL(6.2, 6.2, 0.7, 20), color: 0x2f3a30, x: -10, y: Y + 51.04, z: -12 });
  parts.push({ geo: B(1, 1, 36), color: 0x8a8f96, x: 34, y: Y + 40, z: -32, ry: Math.PI * 0.75, rx: 0.35 });   // the flare boom, out from the deck corner
  void rng;
  const g = new THREE.Group();
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; g.add(m);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.8, 6, 8), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.9, toneMapped: false }));
  flame.position.set(46.7, Y + 44.4 + 3.2, -43.9); g.add(flame);
  g.userData.flame = flame;
  g.traverse((o) => { o.__noCull = true; });
  return g;
}

// ---------------------------------------------------------------------------------------- the ship's horn
let _ac = null;
function horn(gain = 0.35) {
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    const ac = _ac, t = ac.currentTime, out = ac.createGain();
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(gain, t + 0.25); out.gain.setValueAtTime(gain, t + 2.4); out.gain.linearRampToValueAtTime(0, t + 3.1);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.connect(out); out.connect(ac.destination);
    for (const f of [73.4, 110, 146.8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const g = ac.createGain(); g.gain.value = f === 110 ? 0.5 : 0.3; o.connect(g); g.connect(lp); o.start(t); o.stop(t + 3.2); }
  } catch (e) { /* no sound */ }
}

// ---------------------------------------------------------------------------------------- the cruise
export function createIconCruise({ scene, player, toast = () => {}, applePay = () => null, clock = () => 0, loadAlaska = null, warm = null }) {
  const S = buildIconShip();
  scene.add(S.group);
  const ship = S.group;
  const car = { group: ship, isVessel: true, ship: false, name: 'Icon of the Seas' };
  const vessel = addVessel({ group: ship, r: 200, active: true, car, floorAt: S.plan.floorAt, resolve: S.plan.resolve, camBlocked: S.plan.camBlocked });

  // the terminal and the pier
  const galGround = Math.max(heightAt(3220, 1982), GAL_TERMINAL.hall.y);
  const term = buildGalTerminal(galGround);
  scene.add(term.group);
  addVessel({ group: term.group, r: 290, active: true, car: null, floorAt: term.plan.floorAt, resolve: term.plan.resolve, camBlocked: term.plan.camBlocked });
  const pier = buildSewardPier();
  pier.group.visible = false;
  scene.add(pier.group);
  const pierV = addVessel({ group: pier.group, r: 220, active: false, car: null, floorAt: pier.plan.floorAt, resolve: pier.plan.resolve, camBlocked: pier.plan.camBlocked });

  // the rigs
  const rigs = rigSites().map((s, i) => { const g = buildRig(mulberry32(0x0111 + i)); g.position.set(s.x, 0, s.z); g.rotation.y = s.yaw; scene.add(g); return g; });

  // ---- your ticket (kept between visits)
  const KEY = 'tcnm_cruise_v1';
  let tk = { trips: 0, bought: 0 };
  try { tk = { ...tk, ...(JSON.parse(localStorage.getItem(KEY) || 'null') || {}) }; } catch (e) { /* fresh */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tk)); } catch (e) { /* private mode */ } };
  function buy(trips) {
    const price = trips === 2 ? PRICE_ROUND : PRICE_ONE;
    const ap = applePay();
    const done = () => { tk.trips += trips; tk.bought++; save(); toast(`🛳 Booked: ${trips === 2 ? 'a round trip' : 'one way'} on Icon of the Seas. Cabin ${S.myCabin.no}, deck 9. Show your phone at the gate.`, 6000); };
    if (ap && ap.charge) ap.charge('Royal Caribbean', price, done, `Icon of the Seas · ${trips === 2 ? 'Galveston ⇄ Seward round trip' : 'one way'}`);
    else done();
  }

  // ---- where the ship is
  const pose = { x: 0, z: 0, yaw: 0, sea: 0, region: 'tx', phase: 'GAL', moving: false };
  let lastPhase = null, lastCyc = null, doorsSide = null, t = 0;
  const playerOn = () => player.onTrainCar === car;
  const aboardNow = () => {
    if (playerOn()) return true;
    const p = player.group.position;
    const dx = p.x - ship.position.x, dz = p.z - ship.position.z;
    if (dx * dx + dz * dz > 200 * 200) return false;
    const c = Math.cos(ship.rotation.y), s = Math.sin(ship.rotation.y);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < SHIP.HW + 9 && lz > SHIP.STERN && lz < SHIP.BOW && p.y > ship.position.y + 2;
  };
  function place(cyc) {
    shipPose(cyc, pose);
    ship.position.set(pose.x, pose.sea, pose.z);
    ship.rotation.y = pose.yaw;
  }

  // ---- the fade at the crossing (only when you are aboard)
  let fadeEl = null;
  function fade(text) {
    if (typeof document === 'undefined') return;
    if (!fadeEl) {
      fadeEl = document.createElement('div');
      fadeEl.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;opacity:0;pointer-events:none;transition:opacity .8s;display:flex;align-items:center;justify-content:center;color:#fff;font:600 22px sans-serif;text-align:center;padding:30px;';
      document.body.appendChild(fadeEl);
    }
    fadeEl.textContent = text; fadeEl.style.opacity = '1';
    setTimeout(() => { if (fadeEl) fadeEl.style.opacity = '0'; }, 2600);
  }

  // ---- rides: a slide, the Crown's Edge swing
  let ride = null;
  const _w = new THREE.Vector3();
  const toWorld = (lx, ly, lz, out = _w) => { const c = Math.cos(ship.rotation.y), s = Math.sin(ship.rotation.y); out.set(ship.position.x + lx * c + lz * s, ship.position.y + ly, ship.position.z - lx * s + lz * c); return out; };
  function startSlide(sl) {
    ride = { kind: 'slide', sl, t: 0, T: Math.max(6, sl.length / 9) };
    toast(`💦 ${sl.name}!`, 2500);
  }
  function startSwing() { ride = { kind: 'swing', t: 0, T: 7 }; toast("🎢 Crown's Edge: hold on!", 2500); }
  // FlowRider: surf the standing wave for 20 s (you carve left and right, up and down the wave's face)
  let board = null;
  function startSurf(fr) {
    if (!board) { board = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 1.7), new THREE.MeshLambertMaterial({ color: 0xf28c1c })); board.name = 'flowrider-board'; ship.add(board); }
    board.visible = true;
    ride = { kind: 'surf', fr, t: 0, T: 20 }; toast('🏄 FlowRider: ride the wave!', 2500);
  }
  // Adrenaline Peak: climb the wall up the funnel's face, ring the bell at the top, then lower down on the rope
  function startClimb() { ride = { kind: 'climb', t: 0, T: 16, rang: false }; toast('🧗 Adrenaline Peak: climb to the bell!', 2500); }
  // the carousel: ride a horse for three turns
  function startCarousel() {
    const K = CAROUSEL; let best = 0, bd = 1e9;
    const l = local(player.group.position.x, player.group.position.y, player.group.position.z);
    for (let i = 0; i < K.n; i++) { const h = K.horseAt(i); const d = Math.hypot(h.x - l.x, h.z - l.z); if (d < bd) { bd = d; best = i; } }
    ride = { kind: 'carousel', i: best, t: 0, T: (Math.PI * 2 * 3) / K.spin / 1 };
    toast('🎠 Surfside Carousel: hold on to your horse!', 2500);
  }
  // the jogging track: one lap round the park (about a minute)
  function startJog() { const tr = S.spots.track; ride = { kind: 'jog', t: 0, T: tr.len / 5.8 }; toast('🏃 Jogging track: one lap. Go!', 2200); }
  function jogAt(tr, s) {
    for (let i = 1; i < tr.pts.length; i++) {
      const [x0, z0] = tr.pts[i - 1], [x1, z1] = tr.pts[i], L = Math.hypot(x1 - x0, z1 - z0);
      if (s <= L || i === tr.pts.length - 1) { const k = Math.min(1, s / L); return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, yaw: Math.atan2(x1 - x0, z1 - z0) }; }
      s -= L;
    }
    return { x: tr.pts[0][0], z: tr.pts[0][1], yaw: 0 };
  }
  // the Hideaway: swim two lengths of the infinity pool
  function startSwim() { ride = { kind: 'swim', t: 0, T: 16 }; toast('🏊 The Hideaway: what a view off the back of the ship!', 3000); }
  // the sports court: shoot five baskets; a meter swings, press E (or Space, or tap) when it is in the green
  let hoops = null, hball = null;
  function hoopsKey(e) { if (!hoops) return; if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); hoopsShoot(); } else if (e.code === 'Escape') { endHoops(true); } }
  function startHoops() {
    if (!hball) { hball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshLambertMaterial({ color: 0xe8742c })); hball.name = 'basketball'; ship.add(hball); }
    hoops = { shot: 0, made: 0, power: 0, dir: 1, fly: null };
    hball.visible = true;
    if (typeof window !== 'undefined') window.addEventListener('keydown', hoopsKey, true);
    ride = { kind: 'hoops', t: 0, T: Infinity };
    toast('🏀 Sports court: 5 shots. Press E when the meter is in the green!', 3500);
  }
  function hoopsShoot() {
    if (!hoops || hoops.fly) return;
    const p = hoops.power, made = p >= 0.6 && p <= 0.8;
    hoops.shot++;
    hoops.fly = { t: 0, T: 1.1, made, over: (p - 0.7) * 3.2 };
  }
  function hoopsTick(dt) {
    const h = hoops, c = S.spots.court, sx = c.hoopX, sz = c.line, sy = c.y + 1.9;
    if (h.fly) {
      const f = h.fly; f.t += dt;
      const k = Math.min(1, f.t / f.T), tz = c.hoopZ - (f.made ? 0 : f.over), ty = c.hoopY + (f.made ? 0 : 0.15);
      if (k < 1) hball.position.set(sx, sy + (ty - sy) * k + 3.2 * Math.sin(k * Math.PI) * (1 - 0.2 * k), sz + (tz - sz) * k);
      else { const d = f.t - f.T; hball.position.set(sx + (f.made ? 0 : f.over * 0.4 * d), Math.max(c.y + 0.12, ty - 4 * d * d - (f.made ? 0 : 1.5 * d)), tz + (f.made ? 0 : 1.2 * d)); }
      if (f.t >= f.T + 0.9) {
        if (f.made) h.made++;
        toast(f.made ? '🏀 SWISH! Nothing but net!' : f.over > 0 ? '🏀 Too long, off the back of the rim' : '🏀 Too short, off the front of the rim', 1500);
        h.fly = null;
        if (h.shot >= 5) { toast(`🏆 You made ${h.made} of 5${h.made === 5 ? ' — perfect! 🎉' : h.made >= 3 ? ' — great shooting!' : ''}`, 5000); endHoops(false); return; }
      }
    } else {
      h.power += h.dir * dt * 1.1;
      if (h.power > 1) { h.power = 1; h.dir = -1; } if (h.power < 0) { h.power = 0; h.dir = 1; }
      hball.position.set(sx, sy, sz - 0.5);
    }
    toWorld(sx, c.y + 0.05, sz + 0.6); player.group.position.copy(_w);
    if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + Math.PI;
    const bar = Math.round(h.power * 20);
    golfUi(`🏀 Shot ${Math.min(5, h.shot + 1)} of 5 · made ${h.made}<br><span style="font-family:monospace;letter-spacing:1px">${Array.from({ length: 20 }, (_, i) => `<span style="color:${i >= 12 && i < 16 ? '#3fd16b' : '#9fb3cc'}">${i < bar ? '█' : '░'}</span>`).join('')}</span><br><span style="color:#9fb3cc;font-size:12px">E / Space / tap to shoot when it reaches the green · Esc to stop</span>`);
  }
  function endHoops(quit) {
    if (quit && hoops) toast('🏀 Maybe next time!', 2000);
    hoops = null; ride = null;
    if (hball) hball.visible = false;
    if (golfEl) { golfEl.remove(); golfEl = null; }
    if (typeof window !== 'undefined') window.removeEventListener('keydown', hoopsKey, true);
    const g = S.spots.court.gate; toWorld(g.x, S.spots.court.y + 0.05, g.z); player.group.position.copy(_w);
    player._carRef = null;
  }
  // the arcade: tickets are kept (localStorage), won at the machines, swapped for prizes at the counter. Results come
  // from a seeded generator stepped once per play (no Math.random)
  const ARCADE_KEY = 'tcnm_arcade_v1', ARCADE_COST = { skee: 2, claw: 2, race: 2, video: 1, hockey: 2 };
  let arc = { tickets: 0, plays: 0, prizes: [] };
  try { arc = { ...arc, ...(JSON.parse(localStorage.getItem(ARCADE_KEY) || 'null') || {}) }; } catch (e) { /* fresh */ }
  const saveArc = () => { try { localStorage.setItem(ARCADE_KEY, JSON.stringify(arc)); } catch (e) { /* private mode */ } };
  const arcRoll = () => { arc.plays++; return mulberry32(0xA2CADE ^ (arc.plays * 2654435761))(); };
  const winTickets = (n, msg) => { arc.tickets += n; saveArc(); toast(`${msg} +${n} 🎟 (${arc.tickets} tickets)`, 3500); };
  function payThen(name, price, fn) { const ap = applePay(); if (ap && ap.charge) ap.charge(name, price, fn, `${name} · Icon of the Seas arcade`); else fn(); }
  function playArcade(g) {
    if (g.kind === 'skee') { payThen('Skee-Ball', ARCADE_COST.skee, () => startSkee(g)); return; }
    payThen(g.name, ARCADE_COST[g.kind], () => {
      const r = arcRoll();
      if (g.kind === 'claw') { if (r < 0.34) { arc.prizes.push('Claw machine plush'); winTickets(5, '🧸 The claw grabbed a plush! It\'s yours.'); } else winTickets(1, '🦾 So close! The plush slipped out of the claw.'); }
      else if (g.kind === 'race') { const place = 1 + Math.floor(r * 4); winTickets([12, 8, 5, 3][place - 1], `🏎 Grand Prix racer: you finished P${place}!`); }
      else if (g.kind === 'hockey') { const me = 7, them = Math.floor(r * 9); winTickets(them < me ? 8 : 3, them < me ? `🏒 Air hockey: you win ${me}–${them}!` : `🏒 Air hockey: so close, ${me - 1}–${me}!`); }
      else { const score = Math.round(1000 + r * 9000); winTickets(1 + Math.floor(score / 2500), `👾 ${g.name}: ${score.toLocaleString()} points!`); }
    });
  }
  // Skee-Ball: 5 balls with a meter; the middle rings score most
  let skee = null, sball = null;
  function skeeKey(e) { if (!skee) return; if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); skeeRoll(); } else if (e.code === 'Escape') { endSkee(true); } }
  function startSkee(g) {
    if (!sball) { sball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshLambertMaterial({ color: 0x8a5a2b })); sball.name = 'skee-ball'; ship.add(sball); }
    skee = { g, ball: 0, score: 0, power: 0, dir: 1, roll: null };
    sball.visible = true;
    if (typeof window !== 'undefined') window.addEventListener('keydown', skeeKey, true);
    ride = { kind: 'skee', t: 0, T: Infinity };
    toast('🎳 Skee-Ball: 5 balls. Press E when the meter is in the green!', 3000);
  }
  function skeeRoll() {
    if (!skee || skee.roll) return;
    const p = skee.power, off = Math.abs(p - 0.7), pts = off < 0.05 ? 50 : off < 0.12 ? 30 : off < 0.22 ? 20 : 10;
    skee.ball++; skee.roll = { t: 0, T: 1.3, pts, p };
  }
  function skeeTick(dt) {
    const k = skee, g = k.g, y = S.spots.arcade.y;
    if (k.roll) {
      const r = k.roll; r.t += dt; const f = Math.min(1, r.t / r.T), len = 3.2 + r.p * 2.2;
      sball.position.set(g.x, y + 0.85 + Math.max(0, f - 0.6) * 1.2, g.z + 0.6 + len * f);
      if (r.t >= r.T + 0.4) {
        k.score += r.pts; toast(`🎳 ${r.pts}!`, 900); k.roll = null;
        if (k.ball >= 5) { const t = Math.max(1, Math.round(k.score / 20)); winTickets(t, `🎳 Skee-Ball: ${k.score} points!`); endSkee(false); return; }
      }
    } else {
      k.power += k.dir * dt * 1.1;
      if (k.power > 1) { k.power = 1; k.dir = -1; } if (k.power < 0) { k.power = 0; k.dir = 1; }
      sball.position.set(g.x, y + 0.85, g.z + 0.5);
    }
    toWorld(g.x, y + 0.05, g.z - 0.2); player.group.position.copy(_w);
    if (player.body) player.body.rotation.y = player.facing = ship.rotation.y;
    const bar = Math.round(k.power * 20);
    golfUi(`🎳 Ball ${Math.min(5, k.ball + 1)} of 5 · ${k.score} points<br><span style="font-family:monospace;letter-spacing:1px">${Array.from({ length: 20 }, (_, i) => `<span style="color:${i >= 13 && i < 15 ? '#3fd16b' : '#9fb3cc'}">${i < bar ? '█' : '░'}</span>`).join('')}</span><br><span style="color:#9fb3cc;font-size:12px">E / Space / tap to roll · Esc to stop</span>`);
  }
  function endSkee(quit) {
    if (quit && skee) toast('🎳 Maybe next time!', 2000);
    const g = skee && skee.g;
    skee = null; ride = null;
    if (sball) sball.visible = false;
    if (golfEl) { golfEl.remove(); golfEl = null; }
    if (typeof window !== 'undefined') window.removeEventListener('keydown', skeeKey, true);
    if (g) { toWorld(g.x, S.spots.arcade.y + 0.05, g.z - 1.2); player.group.position.copy(_w); }
    player._carRef = null;
  }
  const PRIZES = [['⭐ Sticker', 10], ['🦆 Rubber duck', 25], ['🦜 Plush parrot', 50], ['🛳 Toy cruise ship', 100], ['🧸 Giant teddy bear', 200]];
  let prizeEl = null;
  function closePrizes() { if (prizeEl) { prizeEl.remove(); prizeEl = null; } }
  function openPrizes() {
    closePrizes();
    if (typeof document === 'undefined') return;
    prizeEl = document.createElement('div');
    prizeEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#1b1633;border:3px solid #ff3fa4;border-radius:16px;padding:14px 16px;color:#fff;font:600 15px sans-serif;min-width:320px;box-shadow:0 10px 40px #000a;';
    prizeEl.innerHTML = `<div style="margin-bottom:8px;color:#ff9cc6;">🎟 Prize counter · you have ${arc.tickets} tickets</div>` + PRIZES.map(([n, t], i) => `<button type="button" data-i="${i}" ${arc.tickets < t ? 'disabled' : ''} style="display:block;width:100%;margin:5px 0;padding:10px;border-radius:10px;border:none;text-align:left;font:600 14px sans-serif;cursor:pointer;background:${arc.tickets < t ? '#3a3355' : '#7b2bd6'};color:${arc.tickets < t ? '#9a93b5' : '#fff'};">${n} · ${t} 🎟</button>`).join('') + (arc.prizes.length ? `<div style="margin-top:6px;color:#c9c2e6;font-size:12px;">Your prizes: ${arc.prizes.slice(-6).join(', ')}</div>` : '') + '<div style="margin-top:6px;color:#9fb3cc;font-size:12px;">Esc to leave</div>';
    prizeEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.disabled) return; const [n, t] = PRIZES[+b.dataset.i]; closePrizes(); buyPrize(n, t); });
    const esc = (e) => { if (e.code === 'Escape') { closePrizes(); window.removeEventListener('keydown', esc, true); } };
    window.addEventListener('keydown', esc, true);
    document.body.appendChild(prizeEl);
  }
  function buyPrize(n, t) { if (arc.tickets < t) return false; arc.tickets -= t; arc.prizes.push(n.replace(/^\S+\s/, '')); saveArc(); toast(`🎉 You got a ${n.replace(/^\S+\s/, '')}! (${arc.tickets} tickets left)`, 3500); return true; }
  // Sugar Beach: the candy store's menu
  const CANDY = [['🍭 Giant swirl lollipop', 5], ['🐻 Gummy bears', 4], ['🍫 Chocolate bar', 4], ['☁️ Cotton candy', 5], ['💎 Rock candy', 3], ['🍬 Pick-and-mix bag', 8], ['🍡 Saltwater taffy', 3]];
  let candyEl = null;
  function closeCandy() { if (candyEl) { candyEl.remove(); candyEl = null; } }
  function openCandy() {
    closeCandy();
    if (typeof document === 'undefined') return;
    candyEl = document.createElement('div');
    candyEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#3a1030;border:3px solid #ff6fa8;border-radius:16px;padding:14px 16px;color:#fff;font:600 15px sans-serif;min-width:320px;box-shadow:0 10px 40px #000a;';
    candyEl.innerHTML = '<div style="margin-bottom:8px;color:#ff9cc6;">🍭 Sugar Beach · pick a treat</div>' + CANDY.map(([n, pr], i) => `<button type="button" data-i="${i}" style="display:block;width:100%;margin:5px 0;padding:10px;border-radius:10px;border:none;text-align:left;font:600 14px sans-serif;cursor:pointer;background:#6b2257;color:#fff;">${n} · ${pr} 🪙</button>`).join('') + '<div style="margin-top:6px;color:#e7b6cf;font-size:12px;">Esc to leave</div>';
    candyEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const [n, pr] = CANDY[+b.dataset.i]; closeCandy(); shopAt(n.replace(/^\S+\s/, ''), pr, undefined, '🍬'); });
    const esc = (e) => { if (e.code === 'Escape') { closeCandy(); window.removeEventListener('keydown', esc, true); } };
    window.addEventListener('keydown', esc, true);
    document.body.appendChild(candyEl);
  }
  // mini golf: a power meter swings; press E (or Space, or tap) to putt. Four holes; strokes kept for the round
  let golf = null, golfEl = null, ball = null;
  function golfUi(text) {
    if (typeof document === 'undefined') return;
    if (!golfEl) {
      golfEl = document.createElement('div');
      golfEl.style.cssText = 'position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:10002;background:#10203acc;border:2px solid #3f9b3a;border-radius:14px;padding:10px 16px;color:#fff;font:600 15px sans-serif;min-width:300px;text-align:center;';
      golfEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (hoops) hoopsShoot(); else if (skee) skeeRoll(); else golfHit(); });
      document.body.appendChild(golfEl);
    }
    golfEl.innerHTML = text;
  }
  function golfKey(e) { if (!golf) return; if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); golfHit(); } else if (e.code === 'Escape') { endGolf(true); } }
  function startGolf() {
    if (!ball) { ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshLambertMaterial({ color: 0xffffff })); ball.name = 'golf-ball'; ship.add(ball); }
    golf = { hole: 0, strokes: 0, total: 0, power: 0, dir: 1, rolling: null, card: [] };
    golfTee();
    if (typeof window !== 'undefined') window.addEventListener('keydown', golfKey, true);
    ride = { kind: 'golf', t: 0, T: Infinity };
    toast('⛳ Mini golf: 4 holes. Press E to putt when the meter is right.', 4000);
  }
  function golfTee() {
    const h = S.spots.golf.holes[golf.hole];
    golf.bx = h.tee[0]; golf.bz = h.tee[1]; golf.strokes = 0; golf.rolling = null;
    ball.visible = true;
  }
  function golfHit() {
    if (!golf || golf.rolling) return;
    const h = S.spots.golf.holes[golf.hole], dx = h.cup[0] - golf.bx, dz = h.cup[1] - golf.bz, d = Math.hypot(dx, dz);
    const dist = golf.power * 9;                                     // a full meter rolls 9 m
    golf.strokes++;
    golf.rolling = { x0: golf.bx, z0: golf.bz, ux: dx / d, uz: dz / d, dist, cupD: d, t: 0, T: 0.6 + dist * 0.18, sink: Math.abs(dist - d) < 0.45 };
  }
  function golfTick(dt) {
    const g = golf, h = S.spots.golf.holes[g.hole], y = S.spots.golf.y;
    if (g.rolling) {
      const r = g.rolling; r.t += dt;
      const f = Math.min(1, r.t / r.T), e = 1 - (1 - f) * (1 - f);    // eases to a stop
      let along = r.dist * e;
      if (r.sink && along >= r.cupD) along = r.cupD;
      g.bx = r.x0 + r.ux * along; g.bz = r.z0 + r.uz * along;
      g.bx = Math.max(-22.8, Math.min(-14.2, g.bx)); g.bz = Math.max(-127.8, Math.min(-102.2, g.bz));   // the course's kerbs
      if (f >= 1 || (r.sink && along >= r.cupD)) {
        g.rolling = null;
        if (r.sink || g.strokes >= 6) {
          const par = h.par, word = !r.sink ? 'picked up' : g.strokes === 1 ? 'HOLE IN ONE! 🎉' : g.strokes < par ? 'birdie!' : g.strokes === par ? 'par' : `${g.strokes - par} over par`;
          g.total += g.strokes; g.card.push(g.strokes);
          toast(`⛳ Hole ${g.hole + 1}: ${g.strokes} stroke${g.strokes === 1 ? '' : 's'}, ${word}`, 2600);
          g.hole++;
          if (g.hole >= S.spots.golf.holes.length) { const par = S.spots.golf.holes.reduce((a, q) => a + q.par, 0); toast(`🏆 Round over: ${g.total} strokes (par ${par}). Card ${g.card.join(' · ')}`, 6000); endGolf(false); return; }
          golfTee();
        }
      }
    } else {
      g.power += g.dir * dt * 0.9;
      if (g.power > 1) { g.power = 1; g.dir = -1; } if (g.power < 0) { g.power = 0; g.dir = 1; }
    }
    if (!golf) return;
    ball.position.set(g.bx, y + 0.17, g.bz);
    // you stand behind the ball, facing the cup
    const dx = h.cup[0] - g.bx, dz = h.cup[1] - g.bz, d = Math.hypot(dx, dz) || 1;
    toWorld(g.bx - (dx / d) * 0.9, y + 0.05, g.bz - (dz / d) * 0.9); player.group.position.copy(_w);
    const bar = Math.round(g.power * 20);
    golfUi(`⛳ Hole ${g.hole + 1} of ${S.spots.golf.holes.length} · par ${h.par} · stroke ${g.strokes + 1}<br><span style="font-family:monospace;letter-spacing:1px;color:#ffd23b">${'█'.repeat(bar)}${'░'.repeat(20 - bar)}</span><br><span style="color:#9fb3cc;font-size:12px">E / Space / tap to putt · Esc to stop · ${d.toFixed(1)} m to the cup</span>`);
  }
  function endGolf(quit) {
    if (quit && golf) toast('⛳ Mini golf: maybe next time!', 2000);
    golf = null; ride = null;
    if (ball) ball.visible = false;
    if (golfEl) { golfEl.remove(); golfEl = null; }
    if (typeof window !== 'undefined') window.removeEventListener('keydown', golfKey, true);
    const sp = S.spots.golf.holes[0]; toWorld(sp.tee[0] + 3, S.spots.golf.y + 0.05, sp.tee[1] - 1); player.group.position.copy(_w);
    player._carRef = null;
  }
  function tickRide(dt) {
    if (!ride) return;
    ride.t += dt;
    const f = Math.min(1, ride.t / ride.T);
    const pos = player.group.position;
    if (ride.kind === 'golf') { golfTick(dt); if (player.vel) player.vel.set(0, 0, 0); return; }
    if (ride.kind === 'hoops') { hoopsTick(dt); if (player.vel) player.vel.set(0, 0, 0); return; }
    if (ride.kind === 'skee') { skeeTick(dt); if (player.vel) player.vel.set(0, 0, 0); return; }
    if (ride.kind === 'slide') {
      const p = ride.sl.curve.getPointAt(Math.min(1, f * f * 0.4 + f * 0.6));
      toWorld(p.x, p.y + 0.4, p.z); pos.copy(_w);
    } else if (ride.kind === 'surf') {
      const fr = ride.fr, tt = ride.t, x = fr.x + 3.4 * Math.sin(tt * 1.1) * Math.min(1, tt), z = fr.z + 2.2 * Math.sin(tt * 0.63 + 1), y = fr.y + 0.75 + (fr.z - z) * Math.tan(0.12);
      board.position.set(x, y - 0.05, z); board.rotation.set(0.12, Math.cos(tt * 1.1) * 0.6, -Math.cos(tt * 1.1) * 0.25);
      toWorld(x, y, z); pos.copy(_w);
      if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + Math.cos(tt * 1.1) * 0.6;
    } else if (ride.kind === 'climb') {
      const c = S.spots.climb, up = 12, k = Math.min(1, ride.t / up), down = Math.max(0, (ride.t - up - 1) / (ride.T - up - 1));
      const yy = ride.t < up + 1 ? c.y + (c.top - c.y) * k : c.top - (c.top - c.y) * Math.min(1, down);
      if (ride.t >= up && !ride.rang) { ride.rang = true; toast('🔔 DING! You reached the top of Adrenaline Peak!', 3000); }
      toWorld(c.x + Math.sin(ride.t * 1.7) * 0.8, yy, c.wallZ + 0.45); pos.copy(_w);
      if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + Math.PI;
    } else if (ride.kind === 'jog') {
      const tr = S.spots.track, q = jogAt(tr, f * tr.len);
      toWorld(q.x, tr.y + 0.05 + Math.abs(Math.sin(ride.t * 9)) * 0.08, q.z); pos.copy(_w);
      if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + q.yaw;
    } else if (ride.kind === 'swim') {
      const h = S.spots.hideaway, pl = h.pool, a = ride.t * (Math.PI * 2 / 8);
      const x = (pl.x0 + 1) + ((pl.x1 - 1) - (pl.x0 + 1)) * (0.5 - 0.5 * Math.cos(a));
      toWorld(x, h.y - 0.75, pl.z + Math.sin(ride.t * 2) * 0.15); pos.copy(_w);
      if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + (Math.sin(a) >= 0 ? Math.PI / 2 : -Math.PI / 2);
    } else if (ride.kind === 'carousel') {
      const h = CAROUSEL.horseAt(ride.i);
      toWorld(h.x, h.y - 0.25, h.z); pos.copy(_w);
      if (player.body) player.body.rotation.y = player.facing = ship.rotation.y + h.yaw;
    } else {
      const e = S.spots.crownsedgeEnd, k = Math.sin(f * Math.PI);
      toWorld(e.x + k * 4, e.y - k * 5, e.z); pos.copy(_w);
    }
    if (player.vel) player.vel.set(0, 0, 0);
    if (f >= 1) {
      const sp = ride.kind === 'slide' ? { x: -15, y: DY(16), z: -94 } : ride.kind === 'surf' ? { x: ride.fr.x, y: ride.fr.y, z: -130.5 } : ride.kind === 'climb' ? S.spots.climb : ride.kind === 'carousel' ? S.spots.carousel
        : ride.kind === 'jog' ? S.spots.track : ride.kind === 'swim' ? { x: 0, y: S.spots.hideaway.y, z: -148 } : S.spots.crownsedge;
      if (ride.kind === 'jog') toast(`🏃 One lap: ${Math.round(S.spots.track.len)} m in ${Math.round(ride.T)} s. Great run!`, 3000);
      if (ride.kind === 'swim') toast('🏊 Lovely swim!', 2000);
      if (ride.kind === 'surf') { if (board) board.visible = false; toast('🏄 Nice surfing!', 2000); }
      if (ride.kind === 'carousel') toast('🎠 What a ride!', 2000);
      toWorld(sp.x, sp.y + 0.05, sp.z); pos.copy(_w);
      ride = null;
      player._carRef = null;
    }
  }

  // ---- the lifts: a little menu of decks
  const DECK_NAMES = { 4: 'Deck 4 · ice arena, theater, dining', 5: 'Deck 5 · Royal Promenade, gangway', 7: 'Deck 7 · Surfside, arcade', 8: 'Deck 8 · Central Park', 9: 'Deck 9 · cabins (yours)', 10: 'Deck 10 · cabins', 12: 'Deck 12 · cabins', 14: 'Deck 14 · the Bridge', 15: 'Deck 15 · pools, AquaDome, Windjammer, Hideaway', 16: 'Deck 16 · Thrill Island, sports court' };
  let liftEl = null;
  function closeLift() { if (liftEl) { liftEl.remove(); liftEl = null; } }
  function openLift(bank, deckNow) {
    closeLift();
    if (typeof document === 'undefined') return;
    liftEl = document.createElement('div');
    liftEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10002;background:#10203a;border:3px solid #c9a24a;border-radius:16px;padding:14px 16px;color:#fff;font:600 15px sans-serif;min-width:320px;box-shadow:0 10px 40px #000a;';
    liftEl.innerHTML = `<div style="margin-bottom:8px;color:#c9a24a;">🛗 ${bank.name}</div>` + bank.stops.slice().reverse().map((d) => `<button type="button" data-d="${d}" style="display:block;width:100%;margin:5px 0;padding:10px;border-radius:10px;border:none;text-align:left;font:600 14px sans-serif;cursor:pointer;background:${d === deckNow ? '#c9a24a' : '#24406b'};color:#fff;">${DECK_NAMES[d] || 'Deck ' + d}${d === deckNow ? ' (you are here)' : ''}</button>`).join('') + '<div style="margin-top:6px;color:#9fb3cc;font-size:12px;">Esc to stay</div>';
    liftEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; goDeck(bank, +b.dataset.d); closeLift(); });
    const esc = (e) => { if (e.code === 'Escape') { closeLift(); window.removeEventListener('keydown', esc, true); } };
    window.addEventListener('keydown', esc, true);
    document.body.appendChild(liftEl);
  }
  function goDeck(bank, d) {
    toWorld(bank.x, DY(d) + 0.05, bank.z);
    player.group.position.copy(_w);
    if (player.vel) player.vel.set(0, 0, 0);
    player._carRef = null;
    toast(`🛗 ${DECK_NAMES[d] || 'Deck ' + d}`, 2200);
  }
  function bankAt(lx, ly, lz) {
    for (const b of S.banks) if (Math.abs(lx - b.x) < 2.6 && Math.abs(lz - b.z) < 2.6) for (const d of b.stops) if (Math.abs(ly - DY(d)) < 1.2) return { bank: b, deck: d };
    return null;
  }

  // ---- what E does near you
  const _l = { x: 0, y: 0, z: 0 };
  function local(x, y, z) {
    const c = Math.cos(ship.rotation.y), s = Math.sin(ship.rotation.y), dx = x - ship.position.x, dz = z - ship.position.z;
    _l.x = dx * c - dz * s; _l.z = dx * s + dz * c; _l.y = y - ship.position.y; return _l;
  }
  function action(x, y, z) {
    if (ride) return null;
    let best = null;
    const take = (d, label, go) => { if (!best || d < best.d) best = { d, label, go }; };
    // the ticket gates
    {
      const g = GAL_TERMINAL.gang, d = Math.hypot(x - (g.x0 + g.x1) / 2, z - (GAL_TERMINAL.gateZ - 1.5));
      if (d < 6 && Math.abs(y - GAL_TERMINAL.hall.y) < 2) take(d, tk.trips > 0 ? `🛳 Press E — your cruise: ${statusLine()}` : `🎫 Press E — buy an Icon of the Seas ticket (round trip ${PRICE_ROUND} 🪙)`, () => openApp());
      for (let i = 0; i < 6; i++) { const cx = GAL_TERMINAL.hall.x0 + 17 + i * 9, cz = GAL_TERMINAL.hall.z0 + 29.5; const dd = Math.hypot(x - cx, z - cz); if (dd < 3 && Math.abs(y - GAL_TERMINAL.hall.y) < 2) take(dd, '🎫 Press E — Royal Caribbean check-in (tickets)', () => openApp()); }
    }
    if (pier.group.visible) {
      const r = AK_PIER.ramp, d = Math.hypot(x - (r.x0 + r.x1) / 2, z - (r.z0 - 1.5));
      if (d < 6) take(d, tk.trips > 0 ? `🛳 Press E — your cruise: ${statusLine()}` : `🎫 Press E — buy an Icon of the Seas ticket (one way ${PRICE_ONE} 🪙)`, () => openApp());
    }
    // on board
    const l = local(x, y, z);
    if (Math.abs(l.x) < 40 && l.z > SHIP.STERN - 5 && l.z < SHIP.BOW + 5) {
      const lb = bankAt(l.x, l.y, l.z);
      if (lb) take(Math.hypot(l.x - lb.bank.x, l.z - lb.bank.z), `🛗 Press E — ${lb.bank.name}: pick a deck`, () => openLift(lb.bank, lb.deck));
      const sp = S.spots;
      if (sp.slides && Math.abs(l.y - sp.slides.y) < 1.5 && Math.hypot(l.x - sp.slides.x, l.z - sp.slides.z) < 7) {
        const k = Math.floor(t / 4) % S.slides.length, sl = S.slides[k];
        take(Math.hypot(l.x - sp.slides.x, l.z - sp.slides.z), `💦 Press E — ride ${sl.name}`, () => startSlide(sl));
      }
      if (sp.crownsedgeEnd && Math.abs(l.y - sp.crownsedgeEnd.y) < 1.5 && Math.hypot(l.x - sp.crownsedgeEnd.x, l.z - sp.crownsedgeEnd.z) < 3) take(1, "🎢 Press E — step off the plank (Crown's Edge)", startSwing);
      if (sp.bridge && Math.abs(l.y - sp.bridge.y) < 1.5 && Math.hypot(l.x, l.z - sp.bridge.z - 2) < 6) take(Math.hypot(l.x, l.z - sp.bridge.z - 2), '📯 Press E — sound the ship\'s horn', () => { horn(); toast('📯 HOOOOONK!', 2000); });
      // the rides and games
      for (const fr of sp.flowriders || []) { const d = Math.hypot(l.x - fr.x, l.z - (fr.z + 8)); if (d < 6 && Math.abs(l.y - fr.y) < 1.5) take(d, '🏄 Press E — surf the FlowRider', () => startSurf(fr)); }
      if (sp.climb) { const d = Math.hypot(l.x - sp.climb.x, l.z - sp.climb.z); if (d < 4 && Math.abs(l.y - sp.climb.y) < 1.5) take(d, '🧗 Press E — climb Adrenaline Peak', startClimb); }
      if (sp.golf) { const h = sp.golf.holes[0], d = Math.hypot(l.x - h.tee[0], l.z - h.tee[1]); if (d < 4 && Math.abs(l.y - sp.golf.y) < 1.5) take(d, '⛳ Press E — play mini golf (4 holes)', startGolf); }
      if (sp.carousel) { const d = Math.hypot(l.x - CAROUSEL.x, l.z - CAROUSEL.z); if (d < CAROUSEL.r + 3 && Math.abs(l.y - sp.carousel.y) < 1.5) take(Math.max(0, d - CAROUSEL.r), '🎠 Press E — ride the carousel', startCarousel); }
      if (sp.splash) { const d = Math.hypot(l.x - sp.splash.x, l.z - sp.splash.z); if (d < 9 && Math.abs(l.y - sp.splash.y) < 1.5) take(d + 1, '🪣 Press E — tip the big bucket (Splashaway Bay)', () => { sp.splash.splash.fire(); toast('💦 SPLASH! Everybody is soaked!', 2500); }); }
      for (const s of S.shops) {
        const d = Math.hypot(l.x - s.door.x, l.z - (s.z0 + s.z1) / 2);
        const inside = l.z > s.z0 && l.z < s.z1 && (s.side > 0 ? l.x > 10.4 : l.x < -10.4);
        if (s.name === 'Sugar Beach') { if ((d < 4 || inside) && Math.abs(l.y - DY(5)) < 1.5) take(inside ? 0.5 : d, '🍭 Press E — Sugar Beach candy store', openCandy); continue; }
        if (d < 4 && Math.abs(l.y - DY(5)) < 1.5) take(d, `🛍 Press E — ${s.name}`, () => shopAt(s.name, 15, 'toy'));
      }
      // the arcade
      { const A = sp.arcade; if (A && Math.abs(l.y - A.y) < 1.5 && l.x > A.x0 && l.x < A.x1 && l.z > A.z0 && l.z < A.z1) {
        for (const g of A.games) { const d = Math.hypot(l.x - g.x, l.z - g.z); if (d < 1.6) take(d, `🕹 Press E — ${g.name} (${ARCADE_COST[g.kind]} 🪙)`, () => playArcade(g)); }
        const d = Math.hypot(l.x - A.prize.x, l.z - A.prize.z); if (d < 3) take(d, `🎟 Press E — prize counter (${arc.tickets} tickets)`, openPrizes);
      } }
      // the top decks
      const near15 = (q, r) => { if (!q || Math.abs(l.y - q.y) > 1.5) return Infinity; const d = Math.hypot(l.x - q.x, l.z - q.z); return d < r ? d : Infinity; };
      { const d = near15(sp.limecoconut, 6.5); if (d < Infinity) take(d, '🥥 Press E — a smoothie at Lime & Coconut (8 🪙)', () => shopAt('Lime & Coconut smoothie', 8, 'plate')); }
      { const d = near15(sp.peskyparrot, 6.0); if (d < Infinity) take(d, '🦜 Press E — a frozen lemonade at the Pesky Parrot (8 🪙)', () => shopAt('Pesky Parrot frozen lemonade', 8, 'plate')); }
      for (const c of sp.cabanas || []) { const d = near15(c, 3); if (d < Infinity) take(d, `🏖 Press E — rent cabana ${c.no} for the day (20 🪙)`, () => shopAt(`Cabana ${c.no}`, 20, null)); }
      { const d = near15(sp.track, 4); if (d < Infinity) take(d, '🏃 Press E — run a lap of the jogging track', startJog); }
      if (sp.court && Math.abs(l.y - sp.court.y) < 1.5 && Math.abs(l.x - sp.court.x) < 5.6 && Math.abs(l.z - sp.court.z) < 11) take(1, '🏀 Press E — shoot hoops (5 shots)', startHoops);
      if (sp.hideaway && Math.abs(l.y - sp.hideaway.y) < 1.5 && Math.abs(l.x) < 10 && l.z < -146 && l.z > -158) take(1, '🏊 Press E — swim in the Hideaway\'s infinity pool', startSwim);
      for (const r of S.restaurants) {
        const d = Math.hypot(l.x - r.door.x, l.z - r.door.z);
        if (d < 4 && Math.abs(l.y - DY(8)) < 1.5) take(d, `🍽 Press E — eat at ${r.name} (30 🪙)`, () => shopAt(r.name, 30, 'plate'));
      }
      if (sp.mycabin && Math.abs(l.y - sp.mycabin.y) < 1.5 && Math.hypot(l.x - sp.mycabin.x, l.z - sp.mycabin.z) < 3) take(2, `🛏 Press E — rest in cabin ${S.myCabin.no}`, () => toast(`🛏 Cabin ${S.myCabin.no}: a comfy bed, a balcony over the sea. ${statusLine()}.`, 5000));
    }
    return best;
  }
  // look: what kind of thing it is for the stock rule ('plate' food and drink, 'toy' a souvenir, undefined: read the name; null: not a made thing)
  function shopAt(name, price, look, emoji) {
    const ap = applePay();
    const thing = look === null ? null : { id: 'icon_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), name, emoji, look, price }, no = thing && stockRefusal(thing);
    if (no) { toast(no, 9000); return; }
    const done = () => { if (thing) stockBought(thing); toast(`✅ ${name}: enjoy!`, 2500); };
    if (ap && ap.charge) ap.charge(name, price, done, `${name} · Icon of the Seas`); else done();
  }

  // ---- the phone app
  function statusLine(cyc = cycleAt(clock())) {
    const at = (s) => clockText(clock() + (s - cyc) / DAY);
    const nextLeave = (ph) => { let s = PH[ph][1]; if (s <= cyc) s += CYCLE; return at(s); };
    switch (shipPose(cyc, {}).phase) {
      case 'GAL': return `alongside in Galveston, sails ${nextLeave('GAL')} for Seward`;
      case 'SEWARD': return `alongside in Seward, sails ${nextLeave('SEWARD')} for Galveston`;
      case 'R': case 'P': case 'F': case 'K': return `at sea for Seward, arrives ${at(PH.K[1] + (cyc > PH.K[1] ? CYCLE : 0))}`;
      default: return `at sea for Galveston, arrives ${at(PH.A[1] + (cyc > PH.A[1] ? CYCLE : 0))}`;
    }
  }
  function timetable(n = 4) {
    const cyc = cycleAt(clock()), rows = [];
    for (let k = 0; k < 3; k++) for (const [from, to, ph, arr] of [['Galveston', 'Seward', 'GAL', 'K'], ['Seward', 'Galveston', 'SEWARD', 'A']]) {
      const s = PH[ph][1] % CYCLE + k * CYCLE, a = PH[arr][1] + k * CYCLE;      // (Galveston's departure is second 0 of a cycle)
      if (s > cyc) rows.push({ s, from, to, dep: clockText(clock() + (s - cyc) / DAY), arr: clockText(clock() + (a - cyc) / DAY) });
    }
    return rows.sort((a, b) => a.s - b.s).slice(0, n);
  }
  const app = {
    id: 'cruise', name: 'Cruise', icon: '🛳', bg: 'linear-gradient(160deg,#0b2f6b,#2fc3df)', title: '🛳 Royal Caribbean', live: true,
    paint(content, repaint) {
      const rows = timetable();
      content.innerHTML = `
        <div style="padding:14px 16px;">
          <div style="font:700 18px sans-serif;">Icon of the Seas</div>
          <div style="color:#c7c7cc;font-size:13px;margin-top:2px;">Galveston ⇄ Seward, Alaska · ${statusLine()}</div>
          <div style="margin:12px 0;padding:12px;border-radius:14px;background:#123;border:2px solid #0a84ff;">
            <b>My cruise</b><br><span style="color:#c7c7cc;font-size:13px;">${tk.trips > 0 ? `${tk.trips} trip${tk.trips > 1 ? 's' : ''} left · cabin ${S.myCabin.no}, deck 9 port side. Walk through the gate when the ship is alongside.` : 'No ticket yet.'}</span>
          </div>
          <button type="button" data-buy="2" style="display:block;width:100%;margin:6px 0;padding:12px;border-radius:12px;border:none;background:#007aff;color:#fff;font:700 15px sans-serif;cursor:pointer;">Round trip · ${PRICE_ROUND} 🪙</button>
          <button type="button" data-buy="1" style="display:block;width:100%;margin:6px 0;padding:12px;border-radius:12px;border:none;background:#2c2c2e;color:#fff;font:700 15px sans-serif;cursor:pointer;">One way · ${PRICE_ONE} 🪙</button>
          <div style="margin-top:14px;font:700 14px sans-serif;">Sailings</div>
          ${rows.map((r) => `<div class="ph-row" style="cursor:default;">${r.from} → ${r.to}<br><span>sails ${r.dep} · arrives ${r.arr}</span></div>`).join('')}
          <p style="color:#8e8e93;font-size:12px;line-height:1.4;">On board: the elevators (E in a lift lobby), the Category 6 slides from the top of the tower, Crown's Edge, the Royal Promenade's shops, Central Park's restaurants, your cabin on deck 9, and the bridge.</p>
        </div>`;
      content.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => { buy(+b.dataset.buy); setTimeout(repaint, 400); }));
    },
  };
  registerPhoneApp(app);
  function openApp() { if (typeof window !== 'undefined' && window.__tcnm_openApp) window.__tcnm_openApp('cruise'); }

  // ---- the gates: one way, toward the ship only with a ticket and when the doors are open
  function gates(doors) {
    const p = player.group.position;
    // Galveston: the gate is on unless you are on the ship side of it, or you have a ticket and the doors are open
    term.gate.on = !(p.z > GAL_TERMINAL.gateZ || (tk.trips > 0 && doors === 'tx'));
    term.endWall.on = doors !== 'tx';
    if (pier.group.visible) {
      pier.gate.on = !(p.z > AK_PIER.ramp.z0 || (tk.trips > 0 && doors === 'ak'));
      pier.endWall.on = doors !== 'ak';
    }
  }

  // ---- every frame
  let lastNear = false;
  function update(dt, cam) {
    t += dt;
    const cyc = cycleAt(clock());
    const aboard = aboardNow();
    place(cyc);
    // the doors: only the side at the quay opens
    const doors = doorsOpenAt(cyc);
    if (doors !== doorsSide) { doorsSide = doors; S.setDoors(doors === 'tx' ? 'port' : doors === 'ak' ? 'starboard' : null); }
    gates(doors);
    // leaving and arriving
    if (lastPhase !== pose.phase) {
      const from = lastPhase; lastPhase = pose.phase;
      if (from) {
        const p = player.group.position, near = Math.hypot(p.x - ship.position.x, p.z - ship.position.z) < 1500;
        if ((pose.phase === 'R' || pose.phase === 'D') && near) horn(aboard ? 0.35 : 0.2);
        if ((pose.phase === 'R' || pose.phase === 'D') && aboard) { if (tk.trips > 0) { tk.trips--; save(); } toast(`🛳 All aboard! Icon of the Seas is leaving ${pose.phase === 'R' ? 'Galveston for Seward, Alaska' : 'Seward for Galveston'}. ${tk.trips} trip${tk.trips === 1 ? '' : 's'} left.`, 6000); }
        if ((pose.phase === 'SEWARD' || pose.phase === 'GAL') && aboard) toast(`⚓ Welcome to ${pose.phase === 'SEWARD' ? 'Seward, Alaska' : 'Galveston, Texas'}! The gangway opens on deck 5 in a moment.`, 6000);
        if (aboard && ((from === 'F' && pose.phase === 'K') || (from === 'D' && pose.phase === 'A'))) fade(pose.phase === 'K' ? '🌊 Days at sea… the Gulf of Alaska, Resurrection Bay ahead' : '🌊 Days at sea… the Gulf of Mexico, Galveston ahead');
      }
    }
    // Alaska: fetch it before you get there; the ground at the far end of the jump is made just before it
    if (aboard && loadAlaska && ((pose.phase === 'F' && cyc > PH.F[1] - 260) || pose.region === 'ak')) loadAlaska();
    if (aboard && warm && pose.phase === 'D' && cyc > PH.D[1] - 3) warm(PATHS.A[0][0], PATHS.A[0][1]);
    // what is shown: the decks' detail near, the pier only when you are in Alaska
    const cx = cam ? cam.x : player.group.position.x, cz = cam ? cam.z : player.group.position.z;
    const d = Math.hypot(cx - ship.position.x, cz - ship.position.z);
    S.setDetail(d < 1600 ? 2 : 0);
    const near = d < 450 || aboard;
    if (near && !S.nearBuilt) S.buildNear();
    else if (!near && lastNear === false && S.nearBuilt && d > 800) S.dropNear();
    lastNear = near;
    S.update(dt);
    ship.position.y = pose.sea + (pose.moving && (pose.phase === 'F' || pose.phase === 'A' || pose.phase === 'K' || pose.phase === 'D') ? Math.sin(t * 0.5) * 0.05 : 0);
    const inAk = cx > 14000;
    pier.group.visible = inAk; pierV.active = inAk;
    for (const r of rigs) { r.visible = !inAk; const f = r.userData.flame; if (f && r.visible) { f.scale.set(1 + Math.sin(t * 9 + r.position.x) * 0.12, 1 + Math.sin(t * 7.3 + r.position.z) * 0.2, 1); } }
    tickRide(dt);
    lastCyc = cyc;
  }

  // ---- carrying the player round (main.js carryOnTrain hands vessels here)
  function carry(pl) {
    const pose0 = pl._carRef === car ? pl._carPose : null;
    if (pose0 && !ride) {
      const pos = pl.group.position;
      const c0 = Math.cos(pose0.yaw), s0 = Math.sin(pose0.yaw);
      const dx = pos.x - pose0.x, dz = pos.z - pose0.z;
      const lx = dx * c0 - dz * s0, lz = dx * s0 + dz * c0;          // where you stood in the ship's frame
      const c1 = Math.cos(ship.rotation.y), s1 = Math.sin(ship.rotation.y);
      pos.x = ship.position.x + lx * c1 + lz * s1;
      pos.z = ship.position.z - lx * s1 + lz * c1;
      pos.y += ship.position.y - pose0.y;
      const dyaw = angDiff(pose0.yaw, ship.rotation.y);
      if (dyaw) { pl.facing += dyaw; if (pl.body) pl.body.rotation.y = pl.facing; }
    }
    pl._carRef = car;
    pl._carPose = { x: ship.position.x, z: ship.position.z, y: ship.position.y, yaw: ship.rotation.y };
  }

  // ---- getting there (G menu)
  const teleports = [
    { name: 'Galveston Cruise Terminal (Icon of the Seas)', state: 'TX · Royal Caribbean · sail to Alaska' },
    { name: 'Icon of the Seas (on board)', state: 'Wherever the ship is now · with a ticket' },
  ];
  function teleport(name, spawn) {
    if (name === teleports[0].name) {
      spawn(3220, 1978);
      toast(`🛳 Galveston Cruise Terminal 3. Icon of the Seas is ${statusLine()}. Tickets: the Cruise app on your phone.`, 7000);
      return true;
    }
    if (name === teleports[1].name) {
      if (tk.trips <= 0) { spawn(3220, 1978); toast('🎫 You need a ticket first: buy one on your phone (Cruise app), then board at the terminal.', 6000); openApp(); return true; }
      if (pose.region === 'ak' && loadAlaska) loadAlaska();
      S.buildNear();
      const sp = S.spots.promenade;
      toWorld(sp.x, sp.y + 0.1, sp.z);
      spawn(_w.x, _w.z);
      player.group.position.y = _w.y;
      if (player.vel) player.vel.set(0, 0, 0);
      player._carRef = null;
      toast(`🛳 On board Icon of the Seas, the Royal Promenade. The ship is ${statusLine()}.`, 6000);
      return true;
    }
    return false;
  }

  place(cycleAt(clock()));
  return {
    ship: S, car, vessel, terminal: term, pier, rigs, pose, update, carry, action, teleports, teleport,
    ticket: tk, buy: (n) => buy(n), statusLine, timetable, closeLift,
    get aboard() { return aboardNow(); },
    get riding() { return !!ride; },
    get ride() { return ride && { kind: ride.kind, t: ride.t, T: ride.T }; }, get golf() { return golf; }, golfHit: () => golfHit(), get hoops() { return hoops; }, hoopsShoot: () => hoopsShoot(), openCandy: () => openCandy(), get arcade() { return arc; }, get skee() { return skee; }, skeeRoll: () => skeeRoll(), buyPrize: (i) => buyPrize(...PRIZES[i]),   // (test hooks)
    goDeck: (bankId, d) => { const b = S.banks.find((q) => q.id === bankId); if (b) goDeck(b, d); },
    toWorld: (lx, ly, lz) => toWorld(lx, ly, lz, new THREE.Vector3()),
  };
}
