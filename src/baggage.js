// baggage.js — the working baggage system of a big airport (behind the scenes).
//
//   check-in belts  →  hoods down through the floor  →  an incline belt into the BAGGAGE HALL at the terminal's
//   north end  →  the make-up carousel  →  carts  →  a tug that really drives the head-of-stand road (under the jet
//   bridges) to a parked aeroplane  →  a belt loader up into the rear hold, whose door opens  →  the arriving bags
//   come down the same belt, ride back to the hall and go up the arrivals belt to baggage claim.
//
// Everything is in the hub's own frame (x toward the terminal, z along it), inside one group placed on the hub.
// Nothing here may touch an aeroplane: the road runs ahead of the noses, the tug goes round the wingtip in the
// gap between two stands and comes up beside the rear fuselage from behind the wing; the aeroplane is held at the
// gate (f.bagHold) until the equipment is clear, and the equipment waits while another aeroplane is moving nearby.
import * as THREE from 'three';
import { mergeParts, PART_MAT, clamp } from './util.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';
import { addWalkable, addBlocker } from './world.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { CHAR_MAT } from './gfx/human.js';
import { JET_TYPES } from './gfx/airliner.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
const HALL_MOUTH = 246;                           // (hub-local z) no stand's side lane may come nearer the hall than this
const F = 0.28;                                   // the hall floor and the apron paint, above the hub's ground level
export const BAG_ROAD_X = 385.2;                  // the head-of-stand road (hub-local x)
const ROAD_X = BAG_ROAD_X;
const BAY = { x: 406, z: 275.5 }, ARR = { x: 421, z: 281.5 };      // where a tug stops to be loaded / to unload arrivals
const HITCH = 2.3, PITCH = 3.5, NCART = 3, PER = 6;                // the cart train
const HIVIS = { shirt: 0xd9f02a, pants: 0x1d2738, skin: 0xe0b184, hair: 0x1a1a1e };
const HIVIS2 = { shirt: 0xff7a1a, pants: 0x22262e, skin: 0x8d5a3b, hair: 0x15151a };
const BAGCOL = [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a, 0x1d2738, 0x8e44ad, 0xd98e2b, 0x2b2f36, 0x3f8f8a, 0x9a2f5b, 0x55585e, 0x1f4d7a];

// ---- a path: straight runs joined by round corners; at(s) gives the place and heading s metres along it ----
export function makePath(wp) {
  const P = [];
  const push = (x, z) => { const l = P[P.length - 1]; if (!l || Math.hypot(l[0] - x, l[1] - z) > 1e-4) P.push([x, z]); };
  for (let i = 0; i < wp.length; i++) {
    const p = wp[i];
    if (i === 0 || i === wp.length - 1 || !p.r) { push(p.x, p.z); continue; }
    const a = wp[i - 1], b = wp[i + 1];
    let ux = a.x - p.x, uz = a.z - p.z, vx = b.x - p.x, vz = b.z - p.z;
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const ang = Math.acos(clamp(ux * vx + uz * vz, -1, 1));
    if (ang > 3.0 || ang < 0.05) { push(p.x, p.z); continue; }
    const tan = Math.tan(ang / 2);
    const t = Math.min(p.r / tan, (i - 1 > 0 && wp[i - 1].r) ? lu / 2 : lu, (i + 1 < wp.length - 1 && wp[i + 1].r) ? lv / 2 : lv);
    const r = t * tan, hx = ux + vx, hz = uz + vz, hl = Math.hypot(hx, hz), dc = r / Math.sin(ang / 2);
    const cx = p.x + hx / hl * dc, cz = p.z + hz / hl * dc;
    const a0 = Math.atan2(p.z + uz * t - cz, p.x + ux * t - cx);
    let d = Math.atan2(p.z + vz * t - cz, p.x + vx * t - cx) - a0;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(d) / 0.1));
    for (let k = 0; k <= n; k++) { const an = a0 + d * k / n; push(cx + Math.cos(an) * r, cz + Math.sin(an) * r); }
  }
  const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const L = cum[cum.length - 1];
  const at = (s, out) => {
    let i;
    if (s <= 0) i = 0; else if (s >= L) i = P.length - 2;
    else { let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } i = lo; }
    const a = P[i], b = P[i + 1], f = (s - cum[i]) / (cum[i + 1] - cum[i]);          // (runs on straight past either end)
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f; out.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  };
  const sNear = (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i < P.length; i++) { const d = Math.hypot(P[i][0] - x, P[i][1] - z); if (d < bd) { bd = d; best = cum[i]; } } return best; };
  return { P, cum, L, at, sNear };
}

// ---- the vehicles (front is +z) ----
function personGeo(look, pose, x, y, z, ry) {
  const g = mergeParts(personParts(look, pose));
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)));
  return g;
}
function wheels(parts, hw, zs, r, w = 0.26) { for (const z of zs) for (const s of [-1, 1]) parts.push({ geo: CYL(r, r, w, 14), color: 0x17181b, x: s * hw, y: r, z, rz: Math.PI / 2 }); }
export function buildTug() {
  const g = new THREE.Group(), p = [];
  const Y = 0xf2c12e, D = 0x2b2f36;
  p.push({ geo: B(1.3, 0.42, 2.6), color: Y, y: 0.5 });                              // the low frame
  p.push({ geo: B(1.3, 0.34, 1.0), color: Y, y: 0.86, z: 0.78 });                    // the bonnet
  p.push({ geo: B(1.2, 0.05, 0.9), color: 0xe0b020, y: 1.05, z: 0.78 });
  p.push({ geo: B(1.34, 0.2, 0.16), color: D, y: 0.42, z: 1.34 });                   // bumpers
  p.push({ geo: B(1.34, 0.2, 0.16), color: D, y: 0.42, z: -1.34 });
  for (const s of [-1, 1]) { p.push({ geo: B(0.16, 0.1, 0.05), color: 0xfff3c4, x: s * 0.45, y: 0.86, z: 1.29 }); p.push({ geo: B(0.14, 0.08, 0.05), color: 0xc0392b, x: s * 0.5, y: 0.6, z: -1.31 }); }
  p.push({ geo: B(1.0, 0.1, 0.5), color: D, y: 0.78, z: -0.45 });                    // the seat
  p.push({ geo: B(1.0, 0.45, 0.1), color: D, y: 1.02, z: -0.72 });
  p.push({ geo: CYL(0.03, 0.03, 0.5, 8), color: D, x: -0.25, y: 1.0, z: 0.2, rx: -0.5 });   // steering column and wheel
  p.push({ geo: new THREE.TorusGeometry(0.16, 0.025, 6, 14), color: D, x: -0.25, y: 1.22, z: 0.1, rx: -0.5 + Math.PI / 2 });
  p.push({ geo: B(1.3, 0.12, 0.55), color: Y, y: 0.72, z: -1.02 });                  // the rear deck and the hitch
  p.push({ geo: B(0.12, 0.1, 0.3), color: D, y: 0.42, z: -1.5 });
  p.push({ geo: CYL(0.03, 0.03, 0.42, 8), color: D, x: 0.55, y: 1.0, z: -1.0 });     // beacon mast
  for (const s of [-1, 1]) for (const z of [0.85, -0.85]) p.push({ geo: B(0.1, 0.18, 0.8), color: Y, x: s * 0.66, y: 0.66, z });   // mudguards
  wheels(p, 0.6, [0.85, -0.85], 0.3);
  const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true; g.add(m);
  const d = new THREE.Mesh(personGeo(HIVIS, 'sit', -0.25, 0.36, -0.52, 0), CHAR_MAT); g.add(d);
  g.userData.driver = d;                                                             // (hidden while you drive it: workmode.js)
  const beacon = new THREE.Mesh(CYL(0.07, 0.07, 0.1, 10), new THREE.MeshBasicMaterial({ color: 0xff9a1a })); beacon.position.set(0.55, 1.25, -1.0); g.add(beacon);
  g.userData.beacon = beacon;
  return g;
}
export function buildCart() {
  const p = [], Fc = 0x5d6c82, D = 0x2b2f36;
  p.push({ geo: B(1.5, 0.1, 2.9), color: Fc, y: 0.56 });                             // the bed
  p.push({ geo: B(1.3, 0.12, 2.5), color: D, y: 0.46 });
  for (const z of [-1.42, 1.42]) { p.push({ geo: B(1.5, 0.8, 0.06), color: Fc, y: 1.0, z }); for (const s of [-1, 1]) p.push({ geo: B(0.07, 0.86, 0.07), color: D, x: s * 0.72, y: 1.02, z }); }
  for (const s of [-1, 1]) p.push({ geo: B(0.05, 0.05, 2.9), color: D, x: s * 0.73, y: 1.42 });      // the top rails
  p.push({ geo: B(0.08, 0.08, 0.9), color: D, y: 0.42, z: 1.85 });                   // the tow bar
  wheels(p, 0.62, [1.0, -1.0], 0.22, 0.18);
  const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true;
  const g = new THREE.Group(); g.add(m); return g;
}
const BOOM_L = 7.6, BOOM_PIVOT = -3.6;
function buildLoader() {
  const g = new THREE.Group(), p = [], Wt = 0xe9ecef, D = 0x2b2f36, Y = 0xf2c12e;
  p.push({ geo: B(1.5, 0.45, 4.4), color: Wt, y: 0.52, z: -1.2 });                   // the chassis
  p.push({ geo: B(1.54, 0.16, 0.2), color: D, y: 0.42, z: 1.05 });
  p.push({ geo: B(1.54, 0.16, 0.2), color: D, y: 0.42, z: -3.45 });
  for (let k = 0; k < 5; k++) p.push({ geo: B(0.02, 0.2, 0.42), color: k % 2 ? D : Y, x: 0.76, y: 0.5, z: -3.0 + k * 0.84 });   // chevrons
  for (let k = 0; k < 5; k++) p.push({ geo: B(0.02, 0.2, 0.42), color: k % 2 ? D : Y, x: -0.76, y: 0.5, z: -3.0 + k * 0.84 });
  p.push({ geo: B(0.5, 0.08, 0.5), color: D, x: -0.48, y: 0.8, z: -0.4 });           // the driver's seat, low on the left
  p.push({ geo: B(0.5, 0.4, 0.08), color: D, x: -0.48, y: 1.0, z: -0.66 });
  p.push({ geo: CYL(0.025, 0.025, 0.45, 8), color: D, x: -0.48, y: 0.98, z: 0.05, rx: -0.5 });
  p.push({ geo: CYL(0.07, 0.07, 0.75, 10), color: 0xc9ced4, y: 0.75, z: 0.2, rx: 0.5 });   // the lifting ram
  wheels(p, 0.68, [0.4, -2.8], 0.3);
  const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true; g.add(m);
  g.add(new THREE.Mesh(personGeo(HIVIS2, 'sit', -0.48, 0.38, -0.45, 0), CHAR_MAT));
  const boom = new THREE.Group(); boom.position.set(0.12, 0.98, BOOM_PIVOT); g.add(boom);
  const bp = [];
  bp.push({ geo: B(0.95, 0.16, BOOM_L), color: Wt, z: BOOM_L / 2 });
  bp.push({ geo: B(0.74, 0.03, BOOM_L - 0.1), color: 0x17181b, y: 0.09, z: BOOM_L / 2 });   // the belt
  for (const s of [-1, 1]) bp.push({ geo: B(0.04, 0.22, BOOM_L - 0.6), color: Y, x: s * 0.47, y: 0.2, z: BOOM_L / 2 });
  for (const z of [0, BOOM_L]) bp.push({ geo: CYL(0.1, 0.1, 0.8, 10), color: D, y: 0.02, z, rz: Math.PI / 2 });
  bp.push({ geo: B(0.9, 0.12, 0.25), color: 0x17181b, y: 0.0, z: BOOM_L + 0.12 });   // the rubber bumper that meets the sill
  const bm = new THREE.Mesh(mergeParts(bp), PART_MAT); bm.castShadow = true; boom.add(bm);
  g.userData.boom = boom;
  return g;
}

// a low-profile refueller (low enough to pass under the jet bridges): cab forward, an oval tank, a hose cabinet.
// o.L: its length (7 m for the airliner trucks; the little airfields' avgas trucks are 6 m), o.fuel: the words on the tank
// ('JET A-1', or 'AVGAS 100LL'), o.band: the tank's band colour.
const TRUCK_L = 7.0;
export function buildFuelTruck(o = {}) {
  const L = o.L ?? TRUCK_L, fr = L / 2, fuel = o.fuel || 'JET A-1', band = o.band ?? 0xc0392b;
  const g = new THREE.Group(), p = [], Wt = 0xf1f0ec, D = 0x2b2f36, R = 0xc0392b, GL = 0x1c2a36;
  const t0 = -fr + 0.8, t1 = fr - 2.3, tl = t1 - t0, tc = (t0 + t1) / 2;          // the tank, from behind the hose cabinet to the back
  p.push({ geo: B(2.0, 0.3, L - 0.3), color: D, y: 0.62 });                          // the frame
  p.push({ geo: B(2.1, 1.0, 1.7), color: Wt, y: 1.2, z: fr - 0.95 });                // the cab: low, with a raked screen
  { const s = B(2.0, 0.62, 0.06); s.rotateX(-0.42); p.push({ geo: s, color: GL, y: 1.42, z: fr - 0.17 }); }
  { const n = B(2.1, 0.5, 0.5); p.push({ geo: n, color: Wt, y: 0.98, z: fr - 0.08 }); }
  for (const sd of [-1, 1]) { p.push({ geo: B(0.05, 0.42, 0.95), color: GL, x: sd * 1.06, y: 1.42, z: fr - 0.8 }); p.push({ geo: B(0.2, 0.12, 0.06), color: 0xfff3c4, x: sd * 0.75, y: 0.95, z: fr + 0.19 }); p.push({ geo: B(0.16, 0.1, 0.05), color: R, x: sd * 0.85, y: 0.8, z: -fr + 0.1 }); }
  p.push({ geo: B(2.14, 0.18, 0.2), color: D, y: 0.62, z: fr + 0.1 });              // bumpers
  p.push({ geo: B(2.14, 0.18, 0.2), color: D, y: 0.62, z: -fr + 0.05 });
  { const t = CYL(0.62, 0.62, tl, 20); t.rotateX(Math.PI / 2); t.scale(1.55, 0.92, 1); p.push({ geo: t, color: Wt, y: 1.27, z: tc }); }   // the tank (oval, low)
  for (const z of [t0, t1]) { const e = new THREE.SphereGeometry(0.62, 16, 10); e.scale(1.55, 0.92, 0.35); p.push({ geo: e, color: Wt, y: 1.27, z }); }
  p.push({ geo: B(2.0, 0.1, tl - 0.2), color: band, y: 1.27, z: tc });              // a band round the tank
  p.push({ geo: B(0.5, 0.06, tl - 0.3), color: 0x9aa1aa, y: 1.86, z: tc });          // the walkway and hatches on top
  for (let k = 0; k < (tl > 3.4 ? 3 : 2); k++) p.push({ geo: CYL(0.2, 0.2, 0.08, 12), color: D, y: 1.9, z: t0 + 0.75 + k * 1.2 });
  p.push({ geo: B(2.06, 0.9, 0.8), color: 0xd9dbde, y: 1.2, z: fr - 1.95 });         // the hose and meter cabinet behind the cab
  p.push({ geo: CYL(0.3, 0.3, 0.2, 16), color: D, x: 1.05, y: 1.2, z: fr - 1.95, rz: Math.PI / 2 });   // the hose reel
  wheels(p, 0.9, L > 6.5 ? [fr - 1, -fr + 2.1, -fr + 1] : [fr - 1, -fr + 1.2], 0.42, 0.3);
  const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.castShadow = true; g.add(m);
  const lab = (t, bg, fg, w, h, x, y, z, ry) => sign(g, t, bg, fg, w, h, x, y, z, ry, {});
  const bandCss = '#' + band.toString(16).padStart(6, '0');
  lab(fuel, '#f1f0ec', bandCss, Math.min(2.2, tl * 0.6), 0.5, 1.0, 1.5, tc, Math.PI / 2); lab(fuel, '#f1f0ec', bandCss, Math.min(2.2, tl * 0.6), 0.5, -1.0, 1.5, tc, -Math.PI / 2);
  lab('FLAMMABLE', '#c0392b', '#ffffff', 1.3, 0.3, 0, 0.95, -fr - 0.06, Math.PI);
  const hose = new THREE.Group(); hose.visible = false; g.add(hose); g.userData.hose = hose;
  g.userData.reel = [1.05, 1.2, fr - 1.95]; g.userData.L = L;
  return g;
}
// the hose from the truck's cabinet up to the fuelling point under the wing, and the fueller holding it
export function setHose(truck, tx, ty, tz) {
  const h = truck.userData.hose; while (h.children.length) { const c = h.children.pop(); c.geometry.dispose(); }
  const r0 = truck.userData.reel || [1.05, 1.2, 1.55], pts = [r0, [1.5, 0.35, r0[2] + 1.65], [tx * 0.7 + 0.4, 0.3, tz * 0.6], [tx, 0.9, tz - 0.5], [tx, ty, tz]], parts = [];
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); const gg = CYL(0.05, 0.05, L, 8); gg.rotateX(Math.PI / 2); gg.rotateX(-Math.atan2(dy, Math.hypot(dx, dz))); gg.rotateY(Math.atan2(dx, dz)); parts.push({ geo: gg, color: 0x1b1c20, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 }); }
  parts.push({ geo: CYL(0.09, 0.07, 0.25, 10), color: 0xc9ced4, x: tx, y: ty - 0.1, z: tz });
  h.add(new THREE.Mesh(mergeParts(parts), PART_MAT));
  h.add(new THREE.Mesh(personGeo({ ...HIVIS, shirt: 0xff7a1a }, 'stand', tx + 0.7, 0, tz - 0.9, -0.6), CHAR_MAT));
}

// the cargo door of an aeroplane's rear hold: a patch of the fuselage skin on the right side that swings up and out,
// with the dark hold behind it. Added to the aeroplane once; (model frame: nose +z, right side -x).
const DOOR_MAT = new THREE.MeshLambertMaterial({ color: 0xdfe3e8, side: THREE.DoubleSide });
const HOLE_MAT = new THREE.MeshBasicMaterial({ color: 0x0b0c0f, side: THREE.DoubleSide });
function addHoldDoor(plane, sp, aH) {
  if (plane.userData.bagDoor) return plane.userData.bagDoor;
  const R = sp.R, cy = (sp.gear ?? R * 0.78) + R, W = 1.7, t0 = -1.431, tl = 0.646;
  const patch = (r) => { const g = new THREE.CylinderGeometry(r, r, W, 10, 1, true, t0, tl); g.rotateX(Math.PI / 2); return g; };
  const hole = new THREE.Mesh(patch(R + 0.025), HOLE_MAT); hole.position.set(0, cy, aH); plane.add(hole);
  const hx = -R * Math.cos(0.1396), hy = cy - R * Math.sin(0.1396);                  // the hinge line along the top edge
  const pivot = new THREE.Group(); pivot.position.set(hx, hy, aH); plane.add(pivot);
  const door = new THREE.Mesh(patch(R + 0.05), DOOR_MAT); door.position.set(-hx, cy - hy, 0); pivot.add(door);
  const rim = new THREE.Mesh(patch(R + 0.035).scale(1.03, 1.03, 1.05), new THREE.MeshBasicMaterial({ color: 0x4a4f57, side: THREE.DoubleSide }));
  rim.position.set(0, cy, aH); rim.scale.set(1, 1, 1); plane.add(rim);            // a dark line round the door
  hole.visible = false;
  const d = { pivot, hole, rim, open: 0 };
  plane.userData.bagDoor = d;
  return d;
}

// the suitcase every bag in the game is drawn with (instanced): rounded corners, a zip ridge, a handle on top
let _caseGeo = null;
export function bagCaseGeo() {
  if (_caseGeo) return _caseGeo;
  _caseGeo = (() => {                                                            // the plain cases: rounded corners, a zip ridge, a handle on top
    const w = 0.72, d = 0.5, h = 0.42, r = 0.07, sh = new THREE.Shape(), x0 = -w / 2 + r, x1 = w / 2 - r, z0 = -d / 2 + r, z1 = d / 2 - r;
    sh.moveTo(x0, -d / 2); sh.lineTo(x1, -d / 2); sh.absarc(x1, z0, r, -Math.PI / 2, 0); sh.lineTo(w / 2, z1); sh.absarc(x1, z1, r, 0, Math.PI / 2);
    sh.lineTo(x0, d / 2); sh.absarc(x0, z1, r, Math.PI / 2, Math.PI); sh.lineTo(-w / 2, z0); sh.absarc(x0, z0, r, Math.PI, 1.5 * Math.PI);
    const body = new THREE.ExtrudeGeometry(sh, { depth: h - 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2, curveSegments: 4 });
    body.rotateX(-Math.PI / 2); body.translate(0, -(h - 0.05) / 2, 0);
    const zip = B(w + 0.03, 0.018, d + 0.03);
    const handle = new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI); handle.translate(0, h / 2, 0);
    const parts = [body, zip, handle].map((g) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); return g; });
    return mergeGeometries(parts);
  })();
  return _caseGeo;
}

// ============================================================================================================
// o = { scene, hub: {x, z, id}, gy, yaw, W(lx, lz) → [x, z], plan (gates), TERM: {AX, SX, BX, ZL} }
export function buildBaggage(o) {
  const { scene, hub, gy, yaw, W, plan, TERM } = o;
  const { AX, SX, BX, ZL } = TERM;
  const group = new THREE.Group(); group.position.set(hub.x, gy, hub.z); group.rotation.y = yaw; scene.add(group);
  group.updateMatrixWorld(true);
  const detail = new THREE.Group(); group.add(detail);                               // only drawn when you are near
  const parts = [], lights = [], folk = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const blockers = [];
  const block = (x, z, hw, hl, top, bot) => blockers.push({ x, z, hw, hl, top, bot });
  const person = (x, z, ry, look, y = F) => folk.push(personGeo(look, 'stand', x, y, z, ry));

  // ---- the hall: a concrete pad, a plain shed in the terminal's own colours, open to the apron on the west ----
  const HX0 = 396.5, HX1 = 434, HZ0 = ZL + 0.6, HZ1 = 288, HH = 7.2;
  const CONC = 0x7c818a, WALL = 0xd6d4ce, BASE = 0x8d9097, YEL = 0xf2c12e, DK = 0x2b2f36, STEEL = 0x8a8f96, BELT = 0x1b1c20, FRAME = 0x5d6470;
  box(68, 1.2, 50, CONC, 402, F - 0.6 - 0.005, 264.6);                              // the pad (apron, road and hall floor)
  box(HX1 - HX0, 0.012, HZ1 - HZ0, 0xc9ccd1, (HX0 + HX1) / 2, F - 0.001, (HZ0 + HZ1) / 2);       // the hall's own smooth floor
  box(HX1 - HX0 + 1.2, 0.35, HZ1 - HZ0 + 1.0, 0xeae8e2, (HX0 + HX1) / 2, HH + 0.18, (HZ0 + HZ1) / 2);   // the roof
  box(0.3, 2.3, HZ1 - HZ0 + 1.0, 0xc9c6bf, HX0 - 0.6, HH - 0.8, (HZ0 + HZ1) / 2);  // a deep plain fascia over the open side (it hides the high belts)
  box(HX1 - HX0, HH, 0.3, WALL, (HX0 + HX1) / 2, HH / 2, HZ1); box(HX1 - HX0, 1.0, 0.36, BASE, (HX0 + HX1) / 2, 0.5, HZ1);          // north wall
  box(0.3, HH, HZ1 - HZ0, WALL, HX1, HH / 2, (HZ0 + HZ1) / 2); box(0.36, 1.0, HZ1 - HZ0, BASE, HX1, 0.5, (HZ0 + HZ1) / 2);          // east wall
  box(AX - HX0, HH, 0.3, WALL, (HX0 + AX) / 2, HH / 2, HZ0 - 0.2);                  // the bit of south wall beside the terminal's end
  for (const z of [HZ0 + 0.4, 270.5, HZ1 - 0.4]) box(0.5, HH, 0.5, 0xc9c6bf, HX0, HH / 2, z);                  // the columns on the open side
  for (const z of [HZ0 + 0.4, 262, 275, HZ1 - 0.4]) box(HX1 - HX0, 0.5, 0.3, STEEL, (HX0 + HX1) / 2, HH - 0.25, z);          // roof beams
  const ceil = [{ geo: B(HX1 - HX0, 0.04, HZ1 - HZ0), color: 0xffffff, x: (HX0 + HX1) / 2, y: HH - 0.02, z: (HZ0 + HZ1) / 2 }];          // the ceiling, evenly lit (a roof's underside is in its own shadow)
  for (const z of [256, 264, 272, 280]) lights.push({ geo: B(HX1 - HX0 - 6, 0.06, 0.35), color: 0xffffff, x: (HX0 + HX1) / 2, y: HH - 0.05, z });
  block((HX0 + HX1) / 2, HZ1, (HX1 - HX0) / 2, 0.3, HH); block(HX1, (HZ0 + HZ1) / 2, 0.3, (HZ1 - HZ0) / 2, HH);
  block((HX0 + AX) / 2, HZ0 - 0.2, (AX - HX0) / 2, 0.3, HH);
  for (const z of [HZ0 + 0.4, 270.5, HZ1 - 0.4]) block(HX0, z, 0.4, 0.4, HH);

  // floor paint: the tug lanes inside, the head-of-stand road outside
  const paint = (w, d, x, z, c = YEL) => box(w, 0.012, d, c, x, F + 0.008, z);
  for (const z of [BAY.z, ARR.z]) for (const s of [-1, 1]) paint(26, 0.12, 412, z + s * 1.25);
  paint(0.12, 6, 399, 278.5, 0xffffff);
  for (const s of [-1, 1]) paint(0.14, 2 * ZL + 20, ROAD_X + s * 1.45, 12, 0xe8e8e8);         // the road's edge lines, the whole length of the stands
  for (let z = -ZL + 8; z < ZL + 20; z += 9) paint(0.12, 3, ROAD_X, z, 0xe8e8e8);

  // ---- the make-up carousel: bags from check-in come down the incline onto it and go round until loaded ----
  const CAR = { cx: 414, cz: 271.6, S: 6, R: 1.55, y: 1.0 };
  box(2 * CAR.S, 0.9, 4.2, 0x5d6470, CAR.cx, 0.48, CAR.cz);
  for (const s of [-1, 1]) P(CYL(2.1, 2.1, 0.9, 24), 0x5d6470, CAR.cx + s * CAR.S, 0.48, CAR.cz);
  box(2 * CAR.S, 0.06, 4.0, 0x1b1c20, CAR.cx, 0.96, CAR.cz);
  for (const s of [-1, 1]) P(CYL(2.0, 2.0, 0.06, 24), 0x1b1c20, CAR.cx + s * CAR.S, 0.96, CAR.cz);
  box(2 * CAR.S, 0.5, 1.6, 0x8a9099, CAR.cx, 1.2, CAR.cz);                                   // the raised middle
  for (const s of [-1, 1]) P(CYL(0.8, 0.8, 0.5, 18), 0x8a9099, CAR.cx + s * CAR.S, 1.2, CAR.cz);
  block(CAR.cx, CAR.cz, CAR.S + 2.2, 2.2, 1.5);
  sign(detail, 'MAKE-UP 1  ·  DEPARTURES', '#1d2738', '#ffd23b', 6.5, 0.8, CAR.cx, 4.6, CAR.cz, 0, { lit: true });
  sign(detail, 'MAKE-UP 1  ·  DEPARTURES', '#1d2738', '#ffd23b', 6.5, 0.8, CAR.cx, 4.6, CAR.cz, Math.PI, { lit: true });
  box(0.1, 2.2, 0.1, DK, CAR.cx, 6.0, CAR.cz);

  // ---- belts: a run of conveyor through 3-D points (frame, black belt, side rails, legs to the floor) ----
  const run = (pts, { legs = true, rails = STEEL, frame = FRAME, top = BELT, w = 1.0 } = {}) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
      const ry = Math.atan2(dx, dz), rx = -Math.atan2(dy, Math.hypot(dx, dz)), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, mz = (a[2] + b[2]) / 2;
      const seg = (g, yo, xo = 0) => { g.translate(xo, yo, 0); g.rotateX(rx); g.rotateY(ry); parts.push({ geo: g, color: 0, x: mx, y: my, z: mz }); return parts[parts.length - 1]; };
      seg(B(w, 0.2, L + 0.25), -0.11).color = frame; seg(B(w - 0.2, 0.04, L + 0.25), 0.01).color = top;
      for (const sd of [-1, 1]) seg(B(0.05, 0.2, L), 0.08, sd * (w / 2)).color = rails;
      if (legs) { const n = Math.max(1, Math.round(L / 3.4)); for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, y = a[1] + dy * f - 0.2; if (y > 0.35) for (const sd of [-1, 1]) box(0.1, y, 0.1, STEEL, a[0] + dx * f + sd * 0.45 * Math.cos(ry), y / 2, a[2] + dz * f - sd * 0.45 * Math.sin(ry)); } }
    }
  };
  const flows = [];                                                                   // { P, cum, L, speed, n, seed }: bags that ride a run for ever
  const flow = (P, speed, n, seed) => { const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])); flows.push({ P, cum, L: cum[cum.length - 1], speed, n, seed }); };

  // the high level (5 m up): a belt in from each check-in island, the collector along the terminal wall, round through
  // the screening machine, back across the hall and down the SPIRAL CHUTE onto the make-up carousel
  const UP = 5.0, WALLZ = HZ0 - 0.3, COLZ = 253.5;
  const SP = { cx: 403.2, cz: 268.5, r: 1.7, y0: UP, y1: 1.3, turns: 2.25 };
  const helix = []; { const N = 40; for (let k = 0; k <= N; k++) { const th = SP.turns * 2 * Math.PI * k / N; helix.push([SP.cx - SP.r * Math.cos(th), SP.y0 + (SP.y1 - SP.y0) * k / N, SP.cz + SP.r * Math.sin(th)]); } }
  const MAINP = [[403, UP, WALLZ], [403, UP, COLZ], [428, UP, COLZ], [428, UP, 262], [SP.cx - SP.r, UP, 262], ...helix, [CAR.cx - CAR.S - CAR.R + 0.1, CAR.y + 0.05, CAR.cz + 0.3]];
  run(MAINP.slice(0, 5)); run([MAINP[4], helix[0]]);
  run(helix, { legs: false, frame: 0x9aa1aa, top: 0xc9ced4, rails: 0x9aa1aa, w: 1.1 });                  // the chute: polished steel, the bags slide
  run([helix[helix.length - 1], MAINP[MAINP.length - 1]], { legs: false });
  P(CYL(0.28, 0.28, SP.y0 + 0.4, 14), 0xc9c6bf, SP.cx, (SP.y0 + 0.4) / 2, SP.cz);                         // the chute's mast and arms
  for (let k = 0; k < helix.length; k += 4) { const h = helix[k]; const g = B(0.08, 0.08, SP.r); g.translate(0, -0.2, SP.r / 2); g.rotateY(Math.atan2(h[0] - SP.cx, h[2] - SP.cz)); parts.push({ geo: g, color: STEEL, x: SP.cx, y: h[1], z: SP.cz }); }
  block(SP.cx, SP.cz, 2.1, 2.1, 5.5);
  flow(MAINP, 1.15, 27, 20);
  for (const [i, x] of [409, 415, 421].entries()) { const p = [[x, UP + 0.02, WALLZ], [x, UP + 0.02, COLZ - 0.5]]; run(p); flow(p, 1.1, 2, 60 + i * 5); box(1.6, 1.3, 0.5, DK, x, UP + 0.4, WALLZ + 0.35); }
  box(1.6, 1.3, 0.5, DK, 403, UP + 0.4, WALLZ + 0.35);
  box(1.9, 1.7, 3.4, 0xdfe3e8, 428, UP + 0.65, 257.8); box(1.94, 0.3, 3.44, 0x1f4d7a, 428, UP + 1.15, 257.8);   // the screening machine the collector runs through
  sign(detail, 'SCREENING', '#1f4d7a', '#ffffff', 2.2, 0.45, 427.0, UP + 0.6, 257.8, -Math.PI / 2, {});
  sign(detail, 'FROM CHECK-IN', '#20262e', '#ffffff', 3.2, 0.5, 412, UP + 1.5, WALLZ + 0.4, 0, {});
  // the sort lines: bags for one flight slide off the collector, down a ramp and along a short belt into a waiting cart
  const SORT = [410, 416, 422], parked = [];
  // the three gates the sort carts are for: A1, A4 and A9 at Galveston (ten gates), 1, 3 and 5 at the six-gate airports
  const gA = plan.gates.filter((g) => g.conc === 'A'), SORTG = (gA.length >= 9 ? [0, 3, 8] : [0, 2, 4]).map((k) => gA[Math.min(k, gA.length - 1)].label);
  for (const [i, x] of SORT.entries()) {
    const p = [[x, UP - 0.25, COLZ + 0.55], [x, 1.25, 257.4], [x, 1.1, 257.7], [x, 1.1, 261.9], [x, 0.95, 262.9]];
    run(p.slice(0, 2), { legs: false, frame: 0x9aa1aa, top: 0xc9ced4, rails: 0x9aa1aa }); run(p.slice(2, 4));
    box(0.12, UP - 1.2, 0.12, STEEL, x - 0.45, (UP - 1.2) / 2 + 0.3, 255.2); box(0.12, UP - 1.2, 0.12, STEEL, x + 0.45, (UP - 1.2) / 2 + 0.3, 255.2);
    flow(p, 0.95, 3, 80 + i * 6);
    block(x, 259.6, 0.65, 2.4, 1.4);
    sign(detail, 'GATE ' + SORTG[i], '#1d2738', '#ffd23b', 1.5, 0.4, x, 2.5, 261.9, 0, { lit: true });
    box(0.06, 1.2, 0.06, DK, x, 1.75, 261.95);
    const c = buildCart(); c.position.set(x, F, 263.95); c.rotation.y = Math.PI / 2; detail.add(c); parked.push({ obj: c, n: 3 + i, seed: 100 + i * 9 });
    block(x, 263.95, 1.6, 0.85, 1.4);
  }
  for (const [i, z] of [283.5, 286].entries()) { const c = buildCart(); c.position.set(391 - i * 0.2, F, z); c.rotation.y = Math.PI / 2; detail.add(c); parked.push({ obj: c, n: 0, seed: 0 }); }   // two spare carts outside

  // ---- the arrivals belt: along the north wall, down the east wall and up through the terminal wall to baggage claim ----
  const AB = [[402, 1.0, 285.2], [431.3, 1.0, 285.2], [431.3, 1.0, 266], [431.3, 4.6, 256], [431.3, 4.6, HZ0 - 0.3]];
  run(AB);
  box(1.6, 1.3, 0.5, DK, 431.3, 5.0, HZ0 + 0.1);
  block(416.6, 285.2, 14.9, 0.6, 1.3); block(431.3, 271, 0.6, 14.6, 5.0);
  sign(detail, 'ARRIVALS BELT  →  BAGGAGE CLAIM', '#20262e', '#ffd23b', 9, 0.8, 416, 4.4, HZ1 - 0.2, Math.PI, { lit: true });
  sign(detail, 'BAGGAGE HALL  ·  STAFF ONLY', '#c9c6bf', '#3a4048', 6, 0.55, HX0 - 0.8, HH - 0.6, 268, -Math.PI / 2, {});
  sign(detail, '5 MPH  ·  GIVE WAY TO AIRCRAFT', '#3a4048', '#ffffff', 4, 0.45, HX0 - 0.3, 3.2, 270.5, -Math.PI / 2, {});

  // ---- the tunnel to BAGGAGE CLAIM: the arrivals belt goes through the terminal's end wall into a closed duct that
  //      runs along the inside of the wall, over the security screen, and drops down a chute into each claim carousel ----
  const claims = o.claims || [], DUCTZ = ZL - 2.3, DY = 4.6;
  if (claims.length) {
    const xEnd = Math.max(...claims.map((c) => c.x)) + 0.8, DC = 0xd6d4ce;
    box(xEnd - 430.5, 1.25, 1.5, DC, (xEnd + 430.5) / 2, DY + 0.35, DUCTZ); box(xEnd - 430.5, 0.14, 1.54, 0x8a8f96, (xEnd + 430.5) / 2, DY - 0.2, DUCTZ);
    box(1.5, 1.25, ZL - DUCTZ + 0.4, DC, 431.3, DY + 0.35, (ZL + DUCTZ) / 2);
    for (let x = 436; x < xEnd; x += 6) { box(0.1, 0.1, 2.2, 0x8a8f96, x, DY - 0.3, DUCTZ + 0.9); box(0.1, 8 - DY, 0.1, 0x8a8f96, x, (8 + DY) / 2 + 0.6, DUCTZ); }   // brackets and hangers
    for (const c of claims) {
      const z1 = c.z + c.S + 1.2, L = Math.hypot(DUCTZ - z1, DY - 3.4), a = Math.atan2(DY - 3.4, DUCTZ - z1), g = B(1.3, 1.1, L + 0.6); g.rotateX(a);
      parts.push({ geo: g, color: DC, x: c.x, y: (DY + 3.4) / 2 + 0.3, z: (DUCTZ + z1) / 2 });
      sign(detail, 'BAGS FROM THE AIRCRAFT', '#20262e', '#ffd23b', 3.4, 0.45, c.x, DY + 0.35, DUCTZ - 0.78, Math.PI, {});
    }
  }
  const claimBags = [], tunnel = [];                                                  // bags going round a claim carousel; bags on their way through the duct
  const claimPt = (c, d, out) => {                                                    // d metres round the belt from the chute's mouth (the same loop terminal.js draws)
    const st = 2 * c.S, ar = Math.PI * c.R, tot = 2 * st + 2 * ar; d = ((d + st + 0.5 * ar) % tot + tot) % tot;
    if (d < st) { out[0] = c.x + c.R; out[1] = c.z - c.S + d; out[2] = 0; return; } d -= st;
    if (d < ar) { const a = d / c.R; out[0] = c.x + Math.cos(a) * c.R; out[1] = c.z + c.S + Math.sin(a) * c.R; out[2] = a; return; } d -= ar;
    if (d < st) { out[0] = c.x - c.R; out[1] = c.z + c.S - d; out[2] = Math.PI; return; } d -= st;
    const a = Math.PI + d / c.R; out[0] = c.x + Math.cos(a) * c.R; out[1] = c.z - c.S + Math.sin(a) * c.R; out[2] = a;
  };

  // the staff door back up into the terminal (on the terminal's end wall)
  const HALL_DOOR = { x: 409, z: HZ0 - 0.15 }, TERM_DOOR = { x: SX + 0.22, z: 107 };
  box(1.5, 2.4, 0.12, YEL, HALL_DOOR.x, 1.2 + F, HALL_DOOR.z); box(1.2, 2.15, 0.14, 0x3a4048, HALL_DOOR.x, 1.1 + F, HALL_DOOR.z);
  box(0.06, 0.2, 0.2, 0xc9ced4, HALL_DOOR.x + 0.42, 1.15 + F, HALL_DOOR.z + 0.08);
  sign(detail, 'STAFF STAIRS  ↑  CHECK-IN HALL', '#1d2738', '#ffffff', 3.6, 0.5, HALL_DOOR.x, 3.0, HALL_DOOR.z + 0.1, 0, {});
  // … and its other end: a door in the wall behind the check-in desks, and a hood over the end of each check-in belt
  const TF = 0.3;
  box(0.12, 2.4, 1.5, YEL, TERM_DOOR.x, TF + 1.2, TERM_DOOR.z); box(0.14, 2.15, 1.2, 0x3a4048, TERM_DOOR.x, TF + 1.1, TERM_DOOR.z);
  box(0.2, 0.2, 0.06, 0xc9ced4, TERM_DOOR.x + 0.08, TF + 1.15, TERM_DOOR.z - 0.42);
  sign(detail, 'STAFF ONLY  ·  BAGGAGE HALL  ↓', '#f2c12e', '#1d2738', 3.4, 0.5, TERM_DOOR.x + 0.1, TF + 2.85, TERM_DOOR.z, Math.PI / 2, {});
  const ISL = [62, 92, 122, 152], IX0 = SX + 8, IX1 = BX - 7;
  for (const iz of ISL) {
    box(1.5, 1.7, 1.5, 0x5d6470, IX0 - 0.55, TF + 0.85, iz); box(0.1, 0.5, 0.9, 0x0b0c0f, IX0 + 0.22, TF + 1.3, iz);          // the hood, and the dark mouth the bags go into
    box(1.54, 0.18, 1.54, YEL, IX0 - 0.55, TF + 1.72, iz);
    sign(detail, 'BAGS  ↓  BAGGAGE HALL', '#1d2738', '#ffd23b', 1.4, 0.34, IX0 - 0.55, TF + 1.25, iz + 0.77, 0, {});
    sign(detail, 'BAGS  ↓  BAGGAGE HALL', '#1d2738', '#ffd23b', 1.4, 0.34, IX0 - 0.55, TF + 1.25, iz - 0.77, Math.PI, {});
    block(IX0 - 0.55, iz, 0.8, 0.8, TF + 1.8);
  }

  // ---- the people who work here ----
  person(CAR.cx + CAR.S + 2.9, CAR.cz + 1.3, -Math.PI / 2, HIVIS); person(CAR.cx - CAR.S - 2.6, CAR.cz + 1.4, Math.PI / 2, HIVIS2);
  person(412, 283.7, 0, HIVIS2); person(419.5, 283.7, 0, HIVIS); person(HALL_DOOR.x + 2.2, HZ0 + 1.4, 0.6, { ...HIVIS, shirt: 0xffffff });
  person(411.4, 262.3, -Math.PI / 2, HIVIS); person(417.4, 259.2, -Math.PI / 2, HIVIS2); person(423.4, 262.4, -Math.PI / 2, HIVIS);

  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
  group.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ color: 0xb9bcc1 })));
  const folkMesh = new THREE.Mesh(mergeColored(folk), CHAR_MAT); folkMesh.castShadow = true; detail.add(folkMesh);

  // walking and bumping
  { const [x, z] = W(402, 264.6); addWalkable(x, z, yaw, 34, 25, gy + F); }
  for (const b of blockers) { const [x, z] = W(b.x, b.z); addBlocker(x, z, yaw, b.hw, b.hl, gy + b.top, b.bot == null ? undefined : gy + b.bot); }

  // the two ends of the staff stairs
  const amenities = [];
  {
    const [hx, hz] = W(HALL_DOOR.x, HALL_DOOR.z + 2.2), [tx, tz] = W(TERM_DOOR.x + 2.2, TERM_DOOR.z);
    amenities.push({ x: tx, z: tz, r: 2.6, kind: 'bagstairs', hubId: hub.id, label: '🧳 Press E — staff stairs down to the baggage hall', use: (ctx) => { ctx.moveTo(hx, gy + F, hz); ctx.toast('🧳 The baggage hall. Bags come down from check-in, go round the carousel and out to the aeroplanes on the tugs. Mind the tugs!', 7000); } });
    amenities.push({ x: hx, z: hz, r: 2.6, kind: 'bagstairs', hubId: hub.id, label: '🚪 Press E — staff stairs up to check-in', use: (ctx) => ctx.moveTo(tx, gy + TF, tz) });
  }

  // ---- every bag you can see: instanced, refilled each frame. Most are plain cases in a dozen colours; one in four
  //      is merch: the red 16, the blue 44, a case with a steam train on it, a red-white-and-blue striped one ----
  const MAXB = 260, MAXS = 70, NSPEC = 4;
  const caseGeo = bagCaseGeo();
  const bagMesh = new THREE.InstancedMesh(caseGeo, new THREE.MeshLambertMaterial(), MAXB);
  bagMesh.frustumCulled = false; bagMesh.castShadow = true; bagMesh.count = 0; detail.add(bagMesh);
  const specTex = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
    const tile = (i, bg, draw) => { g.save(); g.translate(i * 256, 0); g.fillStyle = bg; g.fillRect(0, 0, 256, 256); draw(); g.restore(); };
    const txt = (t, x, y, px, col, font = 'Arial Black, Arial, sans-serif') => { g.fillStyle = col; g.font = `900 ${px}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
    tile(0, '#d2202a', () => { g.fillStyle = '#ffffff'; g.fillRect(20, 196, 216, 14); g.fillStyle = '#7ec8f2'; g.fillRect(20, 216, 216, 14); txt('16', 128, 108, 150, '#ffffff'); });
    tile(1, '#14315e', () => { g.fillStyle = '#19c2b0'; g.fillRect(20, 30, 216, 12); g.fillRect(20, 214, 216, 12); txt('44', 128, 126, 150, '#ffffff'); });
    tile(2, '#7ec8f2', () => {                                                        // a little steam engine, side on
      g.fillStyle = '#1d2738'; g.fillRect(52, 96, 110, 46); g.fillRect(150, 70, 56, 72); g.fillRect(66, 62, 16, 36); g.fillRect(58, 54, 32, 10); g.fillRect(108, 80, 20, 18);
      g.beginPath(); g.moveTo(52, 142); g.lineTo(30, 160); g.lineTo(52, 160); g.fill();
      g.fillStyle = '#7ec8f2'; g.fillRect(164, 82, 28, 24);
      for (const x of [84, 124, 164]) { g.fillStyle = '#c0392b'; g.beginPath(); g.arc(x, 156, 19, 0, 7); g.fill(); g.fillStyle = '#1d2738'; g.beginPath(); g.arc(x, 156, 6, 0, 7); g.fill(); }
      g.fillStyle = '#ffffff'; for (const [x, y, r] of [[76, 38, 12], [96, 26, 15], [122, 22, 11]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      txt('TCNM RAILWAY', 128, 214, 27, '#1d2738');
    });
    tile(3, '#ffffff', () => { g.fillStyle = '#d2202a'; g.fillRect(0, 40, 256, 44); g.fillStyle = '#7ec8f2'; g.fillRect(0, 172, 256, 44); txt('TCNM', 128, 130, 62, '#1d2738'); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const specMat = new THREE.MeshLambertMaterial({ map: specTex });
  const specMesh = [];
  for (let d = 0; d < NSPEC; d++) {
    // the same rounded case, with the picture on the lid and the two long sides and the case colour on the ends
    const g = caseGeo.clone(), pos = g.attributes.position, nor = g.attributes.normal, uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
      let u = 0.02, v = 0.02;
      if (ny > 0.7 && y > 0.15) { u = 0.05 + 0.9 * clamp(x / 0.72 + 0.5, 0, 1); v = 0.05 + 0.9 * clamp(0.5 - z / 0.5, 0, 1); }
      else if (nz > 0.7) { u = 0.05 + 0.9 * clamp((nor.getZ(i) > 0 ? x : -x) / 0.72 + 0.5, 0, 1); v = 0.05 + 0.9 * clamp(y / 0.42 + 0.5, 0, 1); }
      uvs[i * 2] = (d + u) / NSPEC; uvs[i * 2 + 1] = v;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const m = new THREE.InstancedMesh(g, specMat, MAXS); m.frustumCulled = false; m.castShadow = true; m.count = 0; detail.add(m); specMesh.push(m);
  }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  let nb = 0; const ns = [0, 0, 0, 0];
  const put = (x, y, z, ry, ci, rx = 0) => {
    const k = 0.82 + ((ci * 7) % 5) * 0.07;
    _e.set(rx, ry, 0, 'YXZ'); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(k, 0.8 + ((ci * 3) % 4) * 0.12, k); _m.compose(_p, _q, _s);
    if (ci % 4 === 1) { const d = ((ci - 1) / 4) % NSPEC; if (ns[d] < MAXS) specMesh[d].setMatrixAt(ns[d]++, _m); return; }
    if (nb >= MAXB) return;
    bagMesh.setMatrixAt(nb, _m); bagMesh.setColorAt(nb, _c.setHex(BAGCOL[ci % BAGCOL.length])); nb++;
  };

  // ---- vehicles ----
  const pose = { x: 0, z: 0, h: 0 };
  const place = (obj, pth, s, rev) => { pth.at(s, pose); obj.position.set(pose.x, F, pose.z); obj.rotation.y = pose.h + (rev ? Math.PI : 0); };
  let seq = 3;
  const mkTug = (i) => {
    const t = { i, obj: buildTug(), carts: [], path: null, s: 0, v: 0, state: 'ready', job: null, t: 0, phase: 0 };
    group.add(t.obj);
    for (let k = 0; k < NCART; k++) { const c = { obj: buildCart(), bags: [] }; group.add(c.obj); t.carts.push(c); }
    return t;
  };
  const tugs = [mkTug(0), mkTug(1)];
  // tug 0 fetches ARRIVING bags (it waits empty at the hall mouth and goes out first); tug 1 takes the DEPARTING ones
  const FRONT = { x: 390.5, z: BAY.z };
  const arrTug = tugs[0], depTug = tugs[1];
  const standPath = (p) => makePath([{ x: p.x + 20, z: p.z }, { x: p.x, z: p.z }]);        // (heading west, the carts behind to the east)
  arrTug.path = standPath(FRONT); arrTug.s = 20; arrTug.state = 'spare';
  depTug.path = standPath(BAY); depTug.s = 20; depTug.state = 'ready'; for (const c of depTug.carts) for (let k = 0; k < PER; k++) c.bags.push(seq++);
  const LBAY = [{ x: 391.5, z: 252 }, { x: 391.5, z: 257.5 }];              // (outside, beside the hall)
  const loaders = LBAY.map((b, i) => {
    const l = { i, obj: buildLoader(), path: null, s: 0, v: 0, rev: false, state: 'idle', gate: -1, at: { x: b.x, z: b.z }, legs: [], job: null, t: 0, lift: 0 };
    l.boom = l.obj.userData.boom; l.obj.position.set(b.x, F, b.z); l.obj.rotation.y = -Math.PI / 2; group.add(l.obj); return l;
  });
  let roadOwner = null;
  // the fuel trucks: parked beside the hall; one goes out with each baggage job and fuels the same aeroplane from in
  // front of the right wing (the baggage is behind it), then backs out onto the road and goes home
  const DEPOT = [{ x: 377, z: 266 }, { x: 371.5, z: 266 }];
  const trucks = DEPOT.map((d, i) => { const k = { i, obj: buildFuelTruck(), d, path: null, s: 0, v: 0, rev: false, state: 'idle', job: null, t: 0 }; k.obj.position.set(d.x, F, d.z); k.obj.rotation.y = Math.PI; group.add(k.obj); return k; });
  // where the truck stands and where its hose goes, from the aeroplane's own wing (gfx/airliner.js keeps the numbers in
  // userData.cabin): low wings are fuelled from under the wing 8.2 m out; a high wing (the turboprop) from under it just
  // well outboard of the propeller, the hose reaching up to it. a: the truck's middle (ahead of the wing), l: its distance
  // out from the centre line, tank: the fuelling point (along), Lx: (out), hy: its height above the hub's ground.
  const fuelSpot = (I) => {
    const sp = I.sp, cab = (I.f && I.f.plane.userData.cabin) || {}, chord = cab.chord ?? sp.chord ?? sp.L * 0.19;
    const wingZ = cab.wingZ ?? (sp.wingZ ?? (sp.rear ? -sp.L * 0.02 : sp.L * 0.045) + chord * 0.45), sweep = Math.tan((sp.sweep ?? 27) * Math.PI / 180);
    const high = cab.high ?? !!sp.prop, rootX = cab.rootX ?? (high ? 0 : 0.55 * sp.R), dih = high ? 0 : 0.095;
    const Lx = high ? Math.min(sp.span / 2 - 2, sp.R + 6.2) : 8.2, back = Math.min(1.1, 0.35 * chord);
    const wingY = cab.wingY ?? (high ? I.cy + 1.02 * sp.R : I.cy - 0.52 * sp.R);
    return { wingZ, a: wingZ + 3.6 + TRUCK_L / 2, l: 9.5, Lx, tank: wingZ - (Lx - rootX) * sweep - back, hy: 0.26 + wingY + (Lx - rootX) * dih - 0.075 * chord - 0.1 };
  };
  function startTruck(k, job) {
    const I = job.I, fs = fuelSpot(I), zf = I.pz + fs.l;
    k.job = job; k.fs = fs; job.f.fuelHold = true; k.state = 'waitRoad';
    k.go = makePath([{ x: k.d.x, z: k.d.z }, { x: k.d.x, z: 252, r: 6 }, { x: ROAD_X, z: 242, r: 6 }, { x: ROAD_X, z: zf, r: 4.5 }, { x: I.px + fs.a, z: zf }]);
    k.sHold = k.go.sNear(ROAD_X, zf + 12);
    k.out = makePath([{ x: I.px + fs.a, z: zf }, { x: ROAD_X, z: zf, r: 4.5 }, { x: ROAD_X, z: zf - 10 }]);                 // (driven in reverse: the tail swings toward the nose line, the cab ends up facing home)
    k.home = makePath([{ x: ROAD_X, z: zf - 10 }, { x: ROAD_X, z: 281, r: 4.1 }, { x: k.d.x, z: 281, r: 4.1 }, { x: k.d.x, z: k.d.z }]);
    // where the hose goes: under the wing, well outboard of the engine (the truck faces the tail: the aeroplane is on its left)
    setHose(k.obj, fs.l - fs.Lx, fs.hy - F, fs.a - fs.tank);
  }
  function updateTruck(k, dt) {
    const job = k.job; if (!job) return;
    const I = job.I, f = job.f;
    if (f.phase !== 'park' || f.gateIdx !== job.gate) job.dead = true;
    if (job.fuelOnly && (f.pax || (job.perm && f.waitT !== Infinity))) job.hurry = true;            // (a truck out on its own: someone has boarded, finish up)
    if (k.state === 'waitRoad' && (job.hurry || job.dead)) { k.state = 'idle'; k.job = null; f.fuelHold = false; f.fuelBusy = false; return; }   // not needed after all
    if (k.state === 'waitRoad') { if (roadOwner === null && (!job.loader || job.loader.state !== 'waitRoad')) { roadOwner = k; k.state = 'go'; k.path = k.go; k.s = 0; k.v = 0; k.rev = false; } }
    else if (k.state === 'go') {
      const blocked = k.s <= k.sHold && (movingNear(I) || ((job.hurry || job.released) && f.phase === 'park'));   // (if the aeroplane is leaving, wait on the road until it has gone, then turn round at the stand)
      const lim = blocked ? k.sHold : k.path.L;
      // Waiting on the road for an aeroplane that is leaving: let it go. (The hold was only dropped by the baggage
      // job, and when that job had ended first the aeroplane waited for the truck and the truck for the aeroplane,
      // for ever, with you aboard: Galveston A3, "still at the gate after 25 minutes".)
      if (blocked && (job.hurry || job.released)) f.fuelHold = false;
      const there = drive(k, dt, lim, k.obj.position.x < ROAD_X - 2.5 ? 2.6 : 7.5) && lim === k.path.L;
      place(k.obj, k.path, k.s, false);
      if (roadOwner === k && k.s > k.sHold + 6 && k.obj.position.x < ROAD_X - 5.5) roadOwner = null;
      
      if (there) { if (roadOwner === k) roadOwner = null; k.state = 'fuel'; k.t = 0; k.obj.userData.hose.visible = !(job.hurry || job.dead); }
    } else if (k.state === 'abort') {                                                 // the aeroplane left before we got there: straight home (a U-turn at the hall end)
      k.state = 'home'; k.path = makePath([{ x: ROAD_X, z: k.obj.position.z }, { x: ROAD_X, z: 281, r: 4.1 }, { x: k.d.x, z: 281, r: 4.1 }, { x: k.d.x, z: k.d.z }]); k.s = 0; k.v = 0; f.fuelHold = false;
    } else if (k.state === 'fuel') {
      k.t += dt;
      const hurry = job.hurry || job.dead || f.phase !== 'park';
      if (k.t > 34 || (hurry && k.t > 1.5)) { k.obj.userData.hose.visible = false; f.fuelHold = false; }       // hose off: the aeroplane may go (it backs away from the truck)
      if (!k.obj.userData.hose.visible && roadOwner === null && !movingNear(I)) { roadOwner = k; k.state = 'rev'; k.path = k.out; k.s = 0; k.v = 0; k.rev = true; }
    } else if (k.state === 'rev') {
      const done = drive(k, dt, k.path.L, 2.2); place(k.obj, k.path, k.s, true);
      if (done) { f.fuelHold = false; k.state = 'home'; k.path = k.home; k.s = 0; k.v = 0; k.rev = false; }
    } else if (k.state === 'home') {
      const done = drive(k, dt, k.path.L, 7.5); place(k.obj, k.path, k.s, false);
      if (roadOwner === k && k.obj.position.x < ROAD_X - 5 && k.s > 30) roadOwner = null;
      if (done) { if (roadOwner === k) roadOwner = null; k.state = 'idle'; k.job = null; f.fuelHold = false; f.fuelBusy = false; f.fuelNext = now + 600; }
    }
  }

  // what we need to know about a parked aeroplane to serve it (null: this one is not served)
  const _v = new THREE.Vector3();
  function planeInfo(f) {
    const G = plan.gates[f.gateIdx]; if (!G || G.conc !== 'A') return null;
    const T = JET_TYPES.find((t) => t.typeName === f.plane.userData.airlinerType), sp = T && T.spec;
    if (!sp || sp.rear || sp.prop) return null;                                      // (engines on the tail / propellers: no room beside the rear hold)
    let dh = f.plane.rotation.y - (yaw + Math.PI / 2); dh = Math.atan2(Math.sin(dh), Math.cos(dh)); if (Math.abs(dh) > 0.05) return null;
    group.worldToLocal(_v.copy(f.plane.position));
    const R = sp.R, half = sp.span / 2 + 0.5, cy = (sp.gear ?? R * 0.78) + R;
    // the lane between this wingtip and the widest neighbour's (Galveston's gates are 48 m apart and take spans up to 45 m:
    // the neighbour's tip is 25.5 m away; the six-gate airports' are 96 m apart and take any aeroplane, up to 62 m)
    const next = plan.gates.filter((g) => g.conc === 'A' && g.z > G.z + 1).reduce((a, g) => (a && a.z < g.z ? a : g), null);
    const nb = next ? (next.z - G.z) - Math.min(next.maxSpan, 64) / 2 : 25.5;
    const lc = (half + Math.min(nb, half + 24)) / 2; if (lc - half < 1.5) return null;
    if (_v.z + lc > HALL_MOUTH) return null;                                         // (the last gate before the hall: its lane would run through the hall's mouth)
    const aH = -0.18 * sp.L, aT = aH - 3, l1 = R + 9, rU = (lc - l1) / 2;
    let l2 = l1 + 5.2, r2 = 2.6; if (lc - l2 < 3.6) { l2 = lc - 3.6; r2 = (l2 - l1) / 2; }   // (the way out: a tight turn that stays behind the wing and inside the winglet)
    const tipLat = 0.707 * R;
    return { f, sp, px: _v.x, pz: _v.z, R, cy, half, lc, aH, aT, l1, l2, r2, rU, aEnd: aT - (HITCH + PITCH * (NCART - 1) + 2.4) - rU,
      zc: _v.z + lc, tipLat, sillY: 0.26 + cy - 0.707 * R + 0.12, eLat: tipLat + 0.3 + (BOOM_L + BOOM_PIVOT) };
  }
  // an aeroplane the baggage crew cannot work (engines on the tail, propellers on the wings: no room beside the rear hold)
  // still gets its fuel: a truck goes out on its own, with the same holds and the same one-at-a-time road
  function fuelInfo(f) {
    const G = plan.gates[f.gateIdx]; if (!G || G.conc !== 'A') return null;
    const T = JET_TYPES.find((t) => t.typeName === f.plane.userData.airlinerType), sp = T && T.spec; if (!sp) return null;
    let dh = f.plane.rotation.y - (yaw + Math.PI / 2); dh = Math.atan2(Math.sin(dh), Math.cos(dh)); if (Math.abs(dh) > 0.05) return null;
    group.worldToLocal(_v.copy(f.plane.position));
    const R = sp.R, cy = (sp.gear ?? R * 0.78) + R;
    const next = plan.gates.filter((g) => g.conc === 'A' && g.z > G.z + 1).reduce((a, g) => (a && a.z < g.z ? a : g), null);
    const tipNext = next ? next.z - Math.min(next.maxSpan, 64) / 2 : G.z + 25.5;     // (where the next stand's widest wingtip can reach)
    if (_v.z + 9.5 + 1.05 + 2.5 > tipNext || _v.z + 9.5 > HALL_MOUTH - 10) return null;  // the truck must fit, 2.5 m clear of it, and not in the hall's mouth
    return { f, sp, px: _v.x, pz: _v.z, R, cy, half: sp.span / 2 + 0.5 };
  }
  let fuelPickT = 0, lastFuel = -1e9;
  function pickFuel(far) {
    if (far || now < fuelPickT) return; fuelPickT = now + 2;
    const k = trucks.find((x) => x.state === 'idle'); if (!k || trucks.some((x) => x.state === 'waitRoad')) return;
    for (const f of planes) {
      if (f.phase !== 'park' || f.atId !== hub.id || f.bagBusy || f.fuelBusy || f.pax || f.swapGo || now < (f.fuelNext || 0)) continue;   // (swapGo: gateops.js has its relief about to roll in, so do not start on it)
      const G = plan.gates[f.gateIdx], perm = f.waitT === Infinity; if (!G) continue;
      if (!perm && (f.held || now - lastFuel < 60 || (G.z < 0 && !api.eager))) continue;
      if (planeInfo(f)) continue;                                                    // (the baggage job brings its own truck)
      const I = fuelInfo(f); if (!I) continue;
      f.fuelBusy = true; if (!perm) lastFuel = now;
      startTruck(k, { f, I, gate: f.gateIdx, perm, fuelOnly: true, loader: null, t0: now, hurry: false, dead: false, released: false });
      return;
    }
  }
  const pathOut = (I, from) => makePath([{ x: from.x, z: from.z }, { x: ROAD_X, z: BAY.z, r: 4 }, { x: ROAD_X, z: I.zc, r: 4 },
    { x: I.px + I.aEnd, z: I.zc, r: I.rU }, { x: I.px + I.aEnd, z: I.pz + I.l1, r: I.rU }, { x: I.px + I.aT, z: I.pz + I.l1 }]);
  const pathBack = (I) => makePath([{ x: I.px + I.aT, z: I.pz + I.l1 }, { x: I.px + I.aT + I.r2, z: I.pz + I.l1, r: I.r2 }, { x: I.px + I.aT + I.r2, z: I.pz + I.l2, r: I.r2 },
    { x: I.px + I.aT - 12, z: I.pz + I.l2, r: (I.lc - I.l2) / 2 }, { x: I.px + I.aT - 12, z: I.zc, r: (I.lc - I.l2) / 2 },
    { x: ROAD_X, z: I.zc, r: 4 }, { x: ROAD_X, z: ARR.z, r: 4 }, { x: ARR.x, z: ARR.z }]);
  const pathBay = (to, from = ARR) => makePath([{ x: from.x, z: from.z }, { x: 428.5, z: ARR.z, r: 3 }, { x: 428.5, z: BAY.z, r: 3 }, { x: to.x, z: to.z }]);
  const parkSpot = (I) => ({ x: 376, z: I.zc + 6 });
  function loaderLegs(l, I, gate) {
    // it comes down from the lane 3 m behind the hold's line (clear of the winglet), then eases across to the hold
    const E = { x: I.px + I.aH, z: I.pz + I.eLat }, pk = parkSpot(I), X3 = E.x - 3, k1 = { x: X3, z: I.pz + 13.5, r: 4 }, k2 = { x: E.x, z: I.pz + 9.9, r: 4 };
    let go;
    if (l.gate === gate) go = [{ x: l.at.x, z: l.at.z }, { x: pk.x, z: I.zc, r: 3 }, { x: X3, z: I.zc, r: 3 }, k1, k2, E];
    else if (l.gate < 0) go = [{ x: l.at.x, z: l.at.z }, { x: ROAD_X, z: l.at.z, r: 3.5 }, { x: ROAD_X, z: I.zc, r: 3.5 }, { x: X3, z: I.zc, r: 3 }, k1, k2, E];
    else go = [{ x: l.at.x, z: l.at.z }, { x: l.at.x, z: l.at.z - 6, r: 3 }, { x: ROAD_X, z: l.at.z - 6, r: 3.5 }, { x: ROAD_X, z: I.zc, r: 3.5 }, { x: X3, z: I.zc, r: 3 }, k1, k2, E];
    return {
      go: makePath(go), road: l.gate !== gate,
      back: [
        { p: makePath([E, k2, k1, { x: X3, z: I.zc + 2.2 }]), rev: true },
        { p: makePath([{ x: X3, z: I.zc + 2.2 }, { x: X3, z: I.zc, r: 2.2 }, { x: 379, z: I.zc }]), rev: false },
        { p: makePath([{ x: 379, z: I.zc }, { x: pk.x, z: I.zc, r: 3 }, pk]), rev: true },
      ], pk,
    };
  }

  // is an aeroplane moving on the ground near this stand? (then the equipment waits)
  let planes = [];
  const movingNear = (I) => {
    for (const a of planes) {
      if (a.phase === 'park' || a.plane.position.y > gy + 14) continue;
      if (a.ops) {
        // (gateops.js) The airports are busy all day now, so only an aeroplane on this airport's apron that is really on
        // the move near the stands counts, or one rolling in to this gate or the next one along (it passes our lane).
        // One in the air is held short of its gate by gateops.js until the gate is free, so it does not count yet.
        if (!a.g || a.g.hub !== hub.id) continue;
        if (a.g.kind === 'in' && (a.g.gate === I.f.gateIdx || a.g.gate === I.f.gateIdx + 1) && a.g.gateOK) return true;
        group.worldToLocal(_v.copy(a.plane.position));
        if (_v.x > 230 && Math.hypot(_v.x - I.px, _v.z - I.pz) < 150 && (a.g.v > 0.3 || a.g.kind === 'push')) return true;
        continue;
      }
      group.worldToLocal(_v.copy(a.plane.position));
      if (Math.hypot(_v.x - I.px, _v.z - I.pz) < 150) return true;
      // one that has landed (or is about to) and is bound for the next gate along will taxi in past our lane
      if (a.toId === hub.id && a.destGateIdx === I.f.gateIdx + 1 && a.plane.position.y < gy + 150 && Math.hypot(_v.x, _v.z) < 1300) return true;
    }
    return false;
  };
  // while a tug or the loader is in the lane between two stands, the aeroplane parked at the next gate may not leave
  const laneBusy = (job) => {
    const tin = (t) => t.job === job && (t.state === 'load' || (t.state === 'out' && t.s > t.sHold + 0.5) || (t.state === 'back' && t.s < 45));
    const l = job.loader;
    return tin(arrTug) || tin(depTug) || (l.job === job && ((l.state === 'go' && l.s > l.sHold + 0.5) || l.state === 'back'));
  };

  // little flights of a bag from one place to another (a hop, or a slide along a belt)
  const hops = [];
  const hop = (a, b, dur, arc, ci, done) => hops.push({ a, b, t: 0, dur, arc, ci, done });
  const arrBags = [];                                                                 // bags riding the arrivals belt: { s, ci }
  const abLen = []; { let s = 0; for (let i = 0; i < AB.length - 1; i++) { abLen.push(s); s += Math.hypot(AB[i + 1][0] - AB[i][0], AB[i + 1][1] - AB[i][1], AB[i + 1][2] - AB[i][2]); } abLen.push(s); }
  const SLOT = [[-0.36, -0.95], [0.36, -0.95], [-0.36, 0], [0.36, 0], [-0.36, 0.95], [0.36, 0.95]];
  const slotPos = (c, k) => { const o = c.obj, h = o.rotation.y, sx = SLOT[k % 6][0], sz = SLOT[k % 6][1], sn = Math.sin(h), cs = Math.cos(h); return [o.position.x + sx * cs + sz * sn, F + 0.84 + (k >= 6 ? 0.4 : 0), o.position.z - sx * sn + sz * cs]; };
  const cartWith = (t, want) => { for (let k = 0; k < NCART; k++) { const c = t.carts[want ? k : NCART - 1 - k]; if (want ? c.bags.length > 0 : c.bags.length + (c.inbound || 0) < PER) return c; } return null; };
  const total = (t) => t.carts.reduce((n, c) => n + c.bags.length, 0);

  // drive along a path toward sTarget; returns true when there
  let viewerL = null;
  function drive(vh, dt, sTarget, vmax) {
    const rem = sTarget - vh.s;
    if (rem <= 0.02) { vh.v = 0; return true; }
    let vt = Math.min(vmax, Math.sqrt(2 * 1.6 * rem) + 0.25);
    if (viewerL) { const o = vh.obj.position, fx = Math.sin(vh.obj.rotation.y), fz = Math.cos(vh.obj.rotation.y), dx = viewerL.x - o.x, dz = viewerL.z - o.z, al = (dx * fx + dz * fz) * (vh.rev ? -1 : 1); if (al > -1.5 && al < 6 && Math.abs(dx * fz - dz * fx) < 2.2) vt = 0; }   // someone is in the way
    vh.v += clamp(vt - vh.v, -5 * dt, 2.2 * dt);
    vh.s = Math.min(sTarget, vh.s + Math.max(0, vh.v) * dt);
    return false;
  }
  const speedAt = (x) => (x > 397 || x < ROAD_X - 2.5 ? 3.6 : 8);

  // ---- jobs ----
  let now = 0, lastTransient = -1e9, nextClaim = 0;
  const CLAIM_V = 0.012 * (2 * 2 * 6.5 + 2 * Math.PI * 2.6);                         // the claim belts' speed (terminal.js: a lap in about 80 s)
  function pickJob(far) {
    if (far) return null;
    let best = null, bs = -1e9;
    for (const f of planes) {
      if (f.phase !== 'park' || f.atId !== hub.id || f.bagBusy || f.pax || f.swapGo || now < (f.bagNext || 0)) continue;
      const perm = f.waitT === Infinity;
      if (!perm && (now - lastTransient < (api.eager ? 20 : 60) || f.held || (plan.gates[f.gateIdx].z < 0 && !api.eager))) continue;     // (a jet that is only passing through is held for its bags only at the near gates; at any gate while you are on the tug: workmode.js)
      const I = planeInfo(f); if (!I) continue;
      const sc = (perm ? 1000 : 0) + I.pz;
      if (sc > bs) { bs = sc; best = I; }
    }
    if (!best) return null;
    const gate = best.f.gateIdx;
    const l = loaders.find((x) => x.state === 'idle' && x.gate === gate) || loaders.find((x) => x.state === 'idle');
    if (!l) return null;
    const f = best.f, perm = f.waitT === Infinity;
    if (!perm) lastTransient = now;
    f.bagBusy = true; f.bagHold = true;
    const job = { f, I: best, gate, perm, loader: l, door: addHoldDoor(f.plane, best.sp, best.aH), t0: now, inFlight: 0, tugClear: false, hurry: false, dead: false };
    const legs = loaderLegs(l, best, gate);
    { const k = trucks.find((x) => x.state === 'idle'); if (k) startTruck(k, job); }
    l.job = job; l.legs = legs; l.path = legs.go; l.s = 0; l.rev = false; l.state = legs.road ? 'waitRoad' : 'go'; l.sHold = legs.go.sNear(Math.min(ROAD_X, 379), best.zc) - 9;
    return job;
  }
  const finish = (job) => { const f = job.f; f.bagHold = false; f.bagBusy = false; f.bagNext = now + 45; };

  function updateLoader(l, dt) {
    const job = l.job;
    if (!job) return;
    const I = job.I, f = job.f;
    const tugIn = (t) => t.job === job && (t.state === 'load' || (t.state === 'out' && t.s > t.sHold + 0.5) || (t.state === 'back' && t.s < 30));
    // the aeroplane has gone, or someone has boarded it: wrap up; if nothing is beside it yet, let it go at once
    if (f.phase !== 'park') job.dead = true;
    if (f.pax || (job.perm && f.waitT !== Infinity)) job.hurry = true;
    if ((job.hurry || job.dead) && !job.released) {
      const inStand = l.state === 'raise' || l.state === 'work' || l.state === 'lower' || l.state === 'back' || (l.state === 'go' && l.s > l.sHold + 0.5) || tugIn(arrTug) || tugIn(depTug);
      if (!inStand) { job.released = true; f.bagHold = false; if (!trucks.some((k) => k.job === job && (k.state === 'fuel' || k.state === 'rev' || (k.state === 'go' && k.s > k.sHold + 0.5)))) f.fuelHold = false; }
    }
    if (l.state === 'waitRoad') { if (roadOwner === null) { roadOwner = l; l.state = 'go'; } }
    else if (l.state === 'go') {
      const hold = l.s <= l.sHold && (movingNear(I) || (job.released && f.phase === 'park')) ? l.sHold : l.path.L;
      const arrived = drive(l, dt, hold, speedAt(l.obj.position.x) * 0.85) && hold === l.path.L;
      place(l.obj, l.path, l.s, false);
      if (roadOwner === l && l.obj.position.x < ROAD_X - 5 && l.s > 20) roadOwner = null;
      if (arrived) { if (roadOwner === l) roadOwner = null; l.state = 'raise'; l.t = 0; l.gate = job.gate; }
    } else if (l.state === 'raise') {
      l.t += dt; l.lift = Math.min(1, l.t / 2.2); job.door.open = clamp((l.t - 1.0) / 1.8, 0, 1);
      if (l.t > 3.0) l.state = 'work';
    } else if (l.state === 'work') {
      if (job.tugClear || job.dead || (job.hurry && !tugIn(arrTug) && !tugIn(depTug))) { l.state = 'lower'; l.t = 0; }
    } else if (l.state === 'lower') {
      l.t += dt; job.door.open = 1 - clamp(l.t / 1.6, 0, 1); l.lift = 1 - clamp((l.t - 0.8) / 2, 0, 1);
      if (l.t > 3.0) { l.state = 'back'; l.leg = 0; l.path = l.legs.back[0].p; l.rev = true; l.s = 0; l.v = 0; }
    } else if (l.state === 'back') {
      const leg = l.legs.back[l.leg];
      const done = drive(l, dt, leg.p.L, leg.rev ? 1.6 : 3.2);
      place(l.obj, leg.p, l.s, leg.rev);
      if (done) {
        l.leg++;
        if (l.leg >= l.legs.back.length) { l.state = 'idle'; l.at = { x: l.legs.pk.x, z: l.legs.pk.z }; l.job = null; finish(job); }
        else { l.path = l.legs.back[l.leg].p; l.rev = l.legs.back[l.leg].rev; l.s = 0; l.v = 0; }
      }
    }
    // the boom: up to the sill of the hold
    const up = Math.atan2(I.sillY - (F + 0.98), BOOM_L), rest = 0.05;
    l.boom.rotation.x = -(rest + (up - rest) * l.lift);
    job.door.pivot.rotation.z = -1.85 * job.door.open; job.door.hole.visible = job.door.open > 0.02;
  }

  // where the loader's belt starts and ends (hub-local), for the bags that ride it
  const beltEnds = (I) => ({ low: [I.px + I.aH + 0.12, F + 1.2, I.pz + I.eLat - BOOM_PIVOT - 0.3], top: [I.px + I.aH + 0.12, I.sillY + 0.3, I.pz + I.tipLat + 0.4], inside: [I.px + I.aH + 0.12, I.sillY + 0.25, I.pz + I.tipLat - 0.7] });

  function updateTug(t, dt, far) {
    const isArr = t === arrTug, other = isArr ? depTug : arrTug, job = t.job;
    if (job && (job.f.phase !== 'park' || job.f.gateIdx !== job.gate)) job.dead = true;      // the aeroplane has gone
    const st = t.state;
    if (st === 'spare') {                                                              // (the arrivals tug starts a job; the departures tug follows)
      if (depTug.state === 'ready' && !loaders.some((l) => l.job && l.job.f.bagBusy && false)) { const j = pickJob(far); if (j) { arrTug.job = depTug.job = j; arrTug.state = 'waitGo'; depTug.state = 'waitGo'; } }
    } else if (st === 'ready' && !isArr && other.state === 'waitFront' && roadOwner === null) {
      // (a job was called off, so the full tug is still in the bay with the empty one stuck behind it: the full one does a
      //  lap round the hall mouth and comes in behind, which puts them back in order)
      roadOwner = t; t.path = makePath([{ x: BAY.x, z: BAY.z }, { x: ROAD_X, z: BAY.z, r: 3 }, { x: ROAD_X, z: ARR.z, r: 3 }, { x: 404, z: ARR.z }]); t.s = 0; t.v = 0; t.state = 'lap';
    } else if (st === 'lap') {
      if (drive(t, dt, t.path.L, 3.2)) { if (roadOwner === t) roadOwner = null; t.state = 'waitBay'; t.from = { x: 404, z: ARR.z }; }
    } else if (st === 'waitGo' && (job.hurry || job.dead)) {                           // not needed after all: stay in the hall
      t.job = null; t.state = isArr ? 'spare' : 'ready'; if (isArr) job.arrCancelled = true; else job.depCancelled = true;
    } else if (st === 'waitGo') {
      const l = job.loader;
      const myTurn = isArr ? (l.state === 'raise' || l.state === 'work' || (l.state === 'go' && roadOwner !== l)) : (other.state === 'unload' || other.state === 'waitFront' || other.state === 'toFront' || other.state === 'spare');
      if (myTurn && roadOwner === null) {
        roadOwner = t; t.path = pathOut(job.I, isArr ? FRONT : BAY); t.s = 0; t.v = 0; t.state = 'out';
        t.sHold = t.path.sNear(ROAD_X, job.I.zc + 12); t.sClear = t.path.sNear(ROAD_X - 12, job.I.zc) + 12;
      }
    } else if (st === 'out') {
      const ok = !movingNear(job.I) && (job.dead || (job.loader.state === 'work' && !job.released && !job.hurry));
      const lim = (t.s <= t.sHold && !ok) ? t.sHold : t.path.L;
      const there = drive(t, dt, lim, speedAt(t.obj.position.x)) && lim === t.path.L;
      if (roadOwner === t && t.s > t.sClear) roadOwner = null;
      if (there) { t.state = 'load'; t.t = 0; t.phase = 0; }
    } else if (st === 'load') {
      const I = job.I, be = beltEnds(I), f = job.f;
      if (f.phase !== 'park') job.dead = true;
      if (f.pax || (job.perm && f.waitT !== Infinity)) job.hurry = true;             // someone has boarded: finish up and get clear
      t.t += dt;
      if ((job.dead || job.hurry) && t.phase === 0) { for (const c of t.carts) { c.bags.length = 0; c.inbound = 0; if (isArr && !job.dead) while (c.bags.length < PER) c.bags.push(seq++); } t.phase = 1; }
      if (t.phase === 0 && t.t > 0.75) {
        if (isArr) {                                                                  // the arriving bags come down the belt into the carts
          const c = cartWith(t, false);
          if (c) { t.t = 0; if (api.onLoad) api.onLoad(t, 'unload'); const ci = seq++; c.inbound = (c.inbound || 0) + 1; job.inFlight++; hop(be.inside, be.top, 0.4, 0, ci, () => hop(be.top, be.low, 1.5, 0, ci, () => hop(be.low, slotPos(c, c.bags.length), 0.55, 0.5, ci, () => { c.bags.push(ci); c.inbound--; job.inFlight--; }))); }
          else if (job.inFlight === 0) t.phase = 1;
        } else {                                                                      // the departing bags go up it into the hold
          const c = cartWith(t, true);
          if (c) { t.t = 0; if (api.onLoad) api.onLoad(t, 'load'); const ci = c.bags.pop(), from = slotPos(c, c.bags.length); job.inFlight++; hop(from, be.low, 0.55, 0.5, ci, () => hop(be.low, be.top, 1.5, 0, ci, () => hop(be.top, be.inside, 0.4, 0, ci, () => { job.inFlight--; }))); }
          else if (job.inFlight === 0 && t.t > 2.5) t.phase = 1;
        }
      }
      const hallClear = isArr || other.state === 'toFront' || other.state === 'spare';
      if (t.phase === 1 && job.inFlight === 0 && roadOwner === null && hallClear && (job.dead || !movingNear(I))) {
        roadOwner = t; t.path = pathBack(I); t.s = 0; t.v = 0; t.state = 'back';
      }
    } else if (st === 'back') {
      const there = drive(t, dt, t.path.L, speedAt(t.obj.position.x));
      if (t.s > 16) { if (isArr) job.arrLeft = true; else job.tugClear = true; }
      if (roadOwner === t && t.obj.position.x > 399 && t.s > 40) roadOwner = null;
      if (there) { if (roadOwner === t) roadOwner = null; t.state = isArr ? 'unload' : 'waitBay'; t.t = 0; t.job = null; }
    } else if (st === 'unload') {                                                      // onto the arrivals belt
      t.t += dt;
      if (t.t > 0.7) {
        const c = cartWith(t, true);
        if (c) { t.t = 0; const ci = c.bags.pop(), from = slotPos(c, c.bags.length), bx = clamp(from[0], 403, 430); hop(from, [bx, 1.24, AB[0][2]], 0.7, 0.6, ci, () => arrBags.push({ s: bx - AB[0][0], ci })); }
        else t.state = 'waitFront';
      }
    } else if (st === 'waitFront') {                                                   // through the loading bay to the hall mouth, once the departures tug has gone
      if (other.state !== 'ready' && other.state !== 'waitGo' && other.state !== 'fill' && other.state !== 'toBay' && other.state !== 'waitBay' && !((other.state === 'out' || other.state === 'lap') && other.s < 14)) { t.path = pathBay(FRONT); t.s = 0; t.v = 0; t.state = 'toFront'; }
    } else if (st === 'toFront') {
      if (drive(t, dt, t.path.L, 3.2)) t.state = 'spare';
    } else if (st === 'waitBay') {
      if (other.state !== 'toFront' && other.state !== 'unload' && other.state !== 'waitFront') { t.path = pathBay(BAY, t.from || ARR); t.from = null; t.s = 0; t.v = 0; t.state = 'toBay'; }
    } else if (st === 'toBay') {
      if (drive(t, dt, t.path.L, 3.2)) { t.state = 'fill'; t.t = 0; }
    } else if (st === 'fill') {                                                        // from the carousel into the carts
      t.t += dt;
      if (t.t > 0.7) {
        const c = cartWith(t, false);
        if (c) { t.t = 0; const ci = onCar.length ? onCar.shift() : seq++, k = c.bags.length + (c.inbound || 0), to = slotPos(c, k); c.inbound = (c.inbound || 0) + 1; hop([clamp(to[0], CAR.cx - CAR.S, CAR.cx + CAR.S), 1.3, CAR.cz + CAR.R], to, 0.7, 0.55, ci, () => { c.bags.push(ci); c.inbound--; }); }
        else if (total(t) >= NCART * PER) t.state = 'ready';
      }
    }
    // put the tug and its carts on the path
    place(t.obj, t.path, t.s, false);
    for (let k = 0; k < NCART; k++) place(t.carts[k].obj, t.path, t.s - HITCH - PITCH * k, false);
    t.obj.userData.beacon.visible = t.v > 0.3 && ((now * 2.4) % 1) < 0.5;
  }

  // ---- the travellers' own bags (terminalcrowd.js calls passengerBag): on the scale at the desk, along the belt to the
  //      hood at its end, down into the hall, along that island's high belt into the collector, round the screening
  //      machine, down the chute and onto the make-up carousel, where a tug's carts take them ----
  const checked = [], inHall = [], onCar = [];                                       // { st: scale|belt|drop, desk, i, x, sx, sz, t, ci }; { s, P, cum, ci }; ci
  let paxSeen = false, taken = 0, takenT = 0;
  const INLET = [403, 409, 415, 421];
  const hallPath = (i) => {                                                           // the island's high belt, then the collector from where it joins
    const x = INLET[i], P = [[x, UP + 0.02, WALLZ], [x, UP + 0.02, COLZ]];
    let j = 1; while (j < MAINP.length - 1 && !(MAINP[j - 1][2] === COLZ && MAINP[j][2] === COLZ && x >= Math.min(MAINP[j - 1][0], MAINP[j][0]) && x <= Math.max(MAINP[j - 1][0], MAINP[j][0]))) j++;
    for (let k = j; k < MAINP.length; k++) P.push(MAINP[k]);
    const cum = [0]; for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1], P[k][2] - P[k - 1][2]));
    return { P, cum, L: cum[cum.length - 1] };
  };
  const HP = ISL.map((_, i) => hallPath(i));
  function passengerBag(ev, desk, iz, side) {
    paxSeen = true;
    if (ev === 'drop') {
      const i = ISL.indexOf(iz); if (i < 0 || checked.length > 60) return;
      checked.push({ st: 'scale', desk, i, x: desk.x + 0.7, sx: desk.x + 0.7, sz: iz + side * 1.8, t: 0, ci: seq++ });
    } else if (ev === 'belt') {
      const b = checked.find((c) => c.desk === desk && c.st === 'scale'); if (b) { b.st = 'belt'; b.t = 0; }
    } else if (ev === 'claim') {                                                       // somebody lifted their bag off claim carousel k
      const k = claims.indexOf(desk); if (k < 0) return;
      let best = -1; for (let j = 0; j < claimBags.length; j++) if (claimBags[j].k === k && claimBags[j].d > 2 && (best < 0 || claimBags[j].age > claimBags[best].age)) best = j;
      if (best >= 0) claimBags.splice(best, 1);
    }
  }
  function stepChecked(dt) {
    for (let j = checked.length - 1; j >= 0; j--) {
      const b = checked[j]; b.t += dt;
      if (b.st === 'scale') { if (b.t > 75) { b.st = 'belt'; b.t = 0; } }               // (the traveller was called away: the agent sends it on anyway)
      else if (b.st === 'belt') { b.x -= dt * 0.55; if (b.x <= IX0 - 0.1) { b.st = 'drop'; b.t = 0; } }
      else if (b.st === 'drop') { if (b.t > 0.6) { checked.splice(j, 1); inHall.push({ s: 0, i: b.i, ci: b.ci, p: [0, 0, 0], ry: 0 }); } }
    }
    for (let j = inHall.length - 1; j >= 0; j--) {
      const b = inHall[j], H = HP[b.i]; b.s += dt * 1.15;
      if (b.s >= H.L) { inHall.splice(j, 1); if (onCar.length < 14) onCar.push(b.ci); continue; }
      let k = 0; while (k < H.P.length - 2 && b.s > H.cum[k + 1]) k++;
      const a = H.P[k], c = H.P[k + 1], f = (b.s - H.cum[k]) / (H.cum[k + 1] - H.cum[k]);
      b.p[0] = a[0] + (c[0] - a[0]) * f; b.p[1] = a[1] + (c[1] - a[1]) * f; b.p[2] = a[2] + (c[2] - a[2]) * f; b.ry = Math.atan2(c[0] - a[0], c[2] - a[2]);
    }
    if (taken > 0 && (takenT -= dt) <= 0) { taken--; takenT = 25; }
  }

  // ---- each frame ----
  let tt = 0;
  const carPt = (u, out) => {                                                         // a point on the carousel's loop, u in 0..1
    const { cx, cz, S, R } = CAR, st = 2 * S, ar = Math.PI * R, tot = 2 * st + 2 * ar; let d = (((u % 1) + 1) % 1) * tot;
    if (d < st) { out[0] = cx - S + d; out[1] = cz + R; out[2] = 0; return; } d -= st;
    if (d < ar) { const a = d / R; out[0] = cx + S + Math.sin(a) * R; out[1] = cz + Math.cos(a) * R; out[2] = a; return; } d -= ar;
    if (d < st) { out[0] = cx + S - d; out[1] = cz - R; out[2] = Math.PI; return; } d -= st;
    const a = d / R; out[0] = cx - S - Math.sin(a) * R; out[1] = cz - Math.cos(a) * R; out[2] = Math.PI + a;
  };
  const cp = [0, 0, 0];
  function update(dt, viewer, list, d) {
    if (list) planes = list;
    dt = Math.min(dt, 0.1); now += dt; tt += dt;
    const near = d < 650;
    detail.visible = near; group.visible = d < 2600;
    viewerL = null;
    if (viewer && d < 1200 && !api.eager) { viewerL = group.worldToLocal(new THREE.Vector3(viewer.x, 0, viewer.z)); }
    for (const a of planes) if (a.laneHold) a.laneHold = false;
    for (const l of loaders) if (l.job && laneBusy(l.job)) { const g = l.job.gate + 1; for (const a of planes) if (a.phase === 'park' && a.atId === hub.id && a.gateIdx === g) a.laneHold = true; }
    for (const l of loaders) updateLoader(l, dt);
    for (const t of tugs) updateTug(t, dt, d > 1000);
    pickFuel(d > 1000);
    for (const k of trucks) updateTruck(k, dt);
    stepChecked(dt);
    // a safety net: never hold an aeroplane for ever
    for (const t of tugs) if (t.job && now - t.job.t0 > 900 && !t.job.dead) { t.job.dead = true; t.job.f.bagHold = false; t.job.f.fuelHold = false; }
    for (const k of trucks) if (k.job && now - k.job.t0 > 900 && !k.job.dead) { k.job.dead = true; k.job.f.fuelHold = false; }
    // flights of bags
    for (let i = hops.length - 1; i >= 0; i--) { const h = hops[i]; h.t += dt; if (h.t >= h.dur) { hops.splice(i, 1); if (h.done) h.done(); } }
    for (let i = arrBags.length - 1; i >= 0; i--) { arrBags[i].s += dt * 1.3; if (arrBags[i].s >= abLen[abLen.length - 1]) { if (claims.length) { const k = (nextClaim++) % claims.length; tunnel.push({ t: 9 + k * 7, k, ci: arrBags[i].ci }); } arrBags.splice(i, 1); } }
    for (let i = tunnel.length - 1; i >= 0; i--) { const b = tunnel[i]; b.t -= dt; if (b.t <= 0) { tunnel.splice(i, 1); claimBags.push({ k: b.k, d: -1.6, ci: b.ci, age: 0 }); } }
    for (let i = claimBags.length - 1; i >= 0; i--) { const b = claimBags[i]; b.age += dt; b.d += dt * (b.d < 0 ? 1.4 : CLAIM_V); if (b.age > 150) claimBags.splice(i, 1); }   // (after a couple of laps somebody has taken it)
    if (!near) return;
    nb = 0; ns[0] = ns[1] = ns[2] = ns[3] = 0;
    // check-in belts (upstairs), the incline and the carousel: always moving
    // check-in: the travellers' own bags, on the scales and riding the belts to the hoods (until a crowd has checked one in, the belts run a few)
    if (paxSeen) for (const b of checked) { if (b.st === 'scale') put(b.sx, TF + 0.12 + 0.2, b.sz, Math.PI / 2 + 0.15, b.ci); else if (b.st === 'belt') put(b.x, TF + 1.24, ISL[b.i], Math.PI / 2 + (b.ci % 2) * 0.2, b.ci); else if (b.st === 'drop') put(IX0 - 0.55, TF + 1.24 - b.t * 1.4, ISL[b.i], Math.PI / 2, b.ci); }
    else for (let i = 0; i < ISL.length; i++) for (let k = 0; k < 4; k++) { const L = IX1 - IX0 - 1, u = (tt * 0.55 + k * L / 4 + i * 2.3) % L; put(IX1 - 0.5 - u, TF + 1.24, ISL[i], Math.PI / 2 + (k % 2) * 0.2, i * 4 + k); }
    for (const b of inHall) put(b.p[0], b.p[1] + 0.25, b.p[2], b.ry + Math.PI / 2, b.ci);
    for (let k = 0; k < onCar.length; k++) { carPt(tt * 0.022 + (k + 0.5) / Math.max(11, onCar.length + 11) + 0.04, cp); put(cp[0], CAR.y + 0.24, cp[1], -cp[2] + Math.PI / 2, onCar[k]); }
    for (const fl of flows) for (let k = 0; k < fl.n; k++) {
      const sd = (tt * fl.speed + k * fl.L / fl.n) % fl.L; let i = 0; while (i < fl.P.length - 2 && sd > fl.cum[i + 1]) i++;
      const a = fl.P[i], c = fl.P[i + 1], f = (sd - fl.cum[i]) / (fl.cum[i + 1] - fl.cum[i]), dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
      put(a[0] + dx * f, a[1] + dy * f + 0.25, a[2] + dz * f, Math.atan2(dx, dz) + Math.PI / 2 + ((k * 5) % 3) * 0.15, fl.seed + k, 0);
    }
    for (const pc of parked) for (let k = 0; k < pc.n; k++) { const sp = slotPos(pc, k); put(sp[0], sp[1], sp[2], pc.obj.rotation.y + Math.PI / 2, pc.seed + k); }
    for (let k = 0; k < 11 - taken; k++) { carPt(tt * 0.022 + k / 11 + (k % 3) * 0.012, cp); put(cp[0], CAR.y + 0.24, cp[1], -cp[2] + Math.PI / 2 + (k % 2) * 0.25, 30 + k); }
    for (const b of arrBags) {
      let i = 0; while (i < AB.length - 2 && b.s > abLen[i + 1]) i++;
      const f = (b.s - abLen[i]) / (abLen[i + 1] - abLen[i]), a = AB[i], c = AB[i + 1];
      put(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f + 0.24, a[2] + (c[2] - a[2]) * f, Math.atan2(c[0] - a[0], c[2] - a[2]) + Math.PI / 2, b.ci, i === 2 ? -Math.atan2(c[1] - a[1], Math.abs(c[2] - a[2])) : 0);
    }
    for (const b of claimBags) {
      const c = claims[b.k];
      if (b.d < 0) { const u = 1 + b.d / 1.6; claimPt(c, 0, cp); put(c.x + (cp[0] - c.x) * u, TF + 1.5 - 0.68 * u, c.z + c.S + 0.9 + (cp[1] - c.z - c.S - 0.9) * u, 0.3, b.ci); }      // sliding out of the chute
      else { claimPt(c, b.d, cp); put(cp[0], TF + 0.84, cp[1], -cp[2] + 0.2, b.ci); }
    }
    for (const t of tugs) for (const c of t.carts) for (let k = 0; k < c.bags.length; k++) { const s = slotPos(c, k); put(s[0], s[1], s[2], c.obj.rotation.y + Math.PI / 2, c.bags[k]); }
    for (const h of hops) { const u = h.t / h.dur; put(h.a[0] + (h.b[0] - h.a[0]) * u, h.a[1] + (h.b[1] - h.a[1]) * u + Math.sin(Math.PI * u) * h.arc, h.a[2] + (h.b[2] - h.a[2]) * u, 0.4, h.ci); }
    bagMesh.count = nb; bagMesh.instanceMatrix.needsUpdate = true; if (bagMesh.instanceColor) bagMesh.instanceColor.needsUpdate = true;
    for (let d = 0; d < NSPEC; d++) { specMesh[d].count = ns[d]; specMesh[d].instanceMatrix.needsUpdate = true; }
  }
  // start with everything standing where it belongs
  for (const t of tugs) { place(t.obj, t.path, t.s, false); for (let k = 0; k < NCART; k++) place(t.carts[k].obj, t.path, t.s - HITCH - PITCH * k, false); }

  // (for the baggage job, workmode.js) the hall's carousel, the three sort carts and the bags you can lift and drop, in the hall's frame
  const api = { group, amenities, update, tugs, loaders, trucks, planeInfo, fuelInfo, claimBags, arrBags, get roadOwner() { return roadOwner; },
    passengerBag, checked, inHall, onCar, onLoad: null, eager: false, F,
    carousel: { x: CAR.cx, z: CAR.cz, S: CAR.S, R: CAR.R, y: CAR.y },
    sortCarts: parked.slice(0, 3).map((pc, i) => ({ pc, gate: SORTG[i], x: pc.obj.position.x, z: pc.obj.position.z })),
    bay: { ...BAY }, arr: { ...ARR }, HALL_DOOR,
    // lift a bag off the make-up carousel (one fewer goes round for a while); a traveller's own bag if there is one
    takeBag() { if (onCar.length) return onCar.shift(); if (taken >= 8) return -1; taken++; takenT = 25; return seq++; },
    // put a bag into sort cart k; when it is full a tug's crew takes it away and an empty one is put back
    dropBag(k) { const sc = parked[k]; if (!sc) return 0; sc.n++; if (sc.n >= PER) { sc.n = PER; setTimeout(() => { sc.n = 0; }, 9000); return 2; } return 1; },
    bagColor: (ci) => (ci % 4 === 1 ? null : BAGCOL[ci % BAGCOL.length]) };
  return api;
}
