// cargoairports.js — the three CARGO AIRPORTS: where things from other countries come in (the owner, 11 Dec 2026).
//
// Austin Air Cargo Center (north of Austin–Bergstrom), Houston Air Cargo Center (south-west of Houston, by the Gulf) and
// Las Vegas Air Cargo Center (east of the city). Each is the size of a big passenger airport and is built in the same
// frame (route.js CARGO_AIRPORTS: x across the field from the runway to the truck yard, z along the runway):
//
//     x  -30..30     the runway, 880 m, with its markings and edge lights
//        104         the taxiway, joined to the runway at both ends
//        116..342    the cargo apron: nine freighter stands nose-in towards the halls (z -300..300, 75 m apart), an
//                    apron lane at x 175 that the departing freighters are pushed back onto
//        342..358    the service road the tugs and their trains of ULD dollies use
//        360..450    two cargo halls: the Express Shipping hub (z -330..-10) and the Fast Express & GOFO hall (z 70..330), roller doors on
//                    the apron side, truck docks along the back; between them an open loading shed where conveyor belts
//                    run out of both halls into the backs of seven trailers
//        450..530    the truck yard: the live docks, the way in (x 498) and out (x 513), the gate onto the truck road
//                    (route.js SUPPLY_ROADS cargo_*), which joins the road network
//
// Everything that moves is placed from the supply chain's clock and the pure rules in cargorules.js: about 150 Express Shipping,
// Fast Express and GOFO freighters a day land at each one, taxi to a stand, are unloaded and loaded (a main-deck loader at the
// big door, a belt loader at the hold, tugs towing dollies of containers to the hall) and are pushed back and take off;
// 18-wheelers come along the roads, back onto the docks, are loaded and drive away to the delivery centers, the works and
// the shipping centers. Only the airport you are near is animated.
//
//   createCargoAirports({ scene, now, toast }) -> { update(dt, px, pz), near(x, z), teleports(), teleport(name, spawn),
//                                                   places, byId, state(id), checkClear() }
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { CARGO_AIRPORTS, SUPPLY_ROADS } from './route.js';
import { buildShed, buildControlTower } from './gfx/shed.js';
import { buildSemi } from './gfx/semitruck.js';
import { addRunwayLights, addTowerBeacon } from './aviationlights.js';
import { addLamp } from './gfx/nightlights.js';
import { sign } from './terminal.js';
import { buildFreighter, buildMainDeckLoader, setLoaderLift, buildBeltLoader, setBeltTo, buildDolly } from './gfx/cargolivery.js';
import { farLeg, legHeights, legY } from './roadleg.js';
import { makePath, buildTug } from './baggage.js';
import { registerPhoneApp } from './phone.js';
import * as R from './cargorules.js';
import { MATERIALS, fmtHour, fmtWhen } from './supplychain.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const SEC = R.SEC_PER_HOUR;
const ASPHALT = 0x34353b, ASPHALT2 = 0x41434a, CONCRETE = 0x9a9da2, CONCRETE2 = 0x8b8e94, WHITE = 0xeeeeea, YELLOW = 0xe7c63e, DARK = 0x2b2f36, STEEL = 0x7a8087;
const NEAR = 2600;                                            // m: closer than this the airport's planes and trucks move

// ---- the layout (local frame) ----
export const LAYOUT = {
  runway: { x: 0, w: 60, z: 440 }, taxiway: { x: 104, w: 23 }, apron: { x0: 116, x1: 342, z: 350 }, lane: 175, service: { x0: 342, x1: 358 },
  stands: [-300, -225, -150, -75, 0, 75, 150, 225, 300], nose: 332,
  halls: [{ id: 'A', x0: 360, x1: 450, z0: -330, z1: -10, name: 'Express Shipping', bg: '#ffcc00', fg: '#d40511', wall: 0xf3d35a, trim: 0xd40511 },
          { id: 'B', x0: 360, x1: 450, z0: 70, z1: 330, name: 'Fast Express · GOFO', bg: '#4d148c', fg: '#ffffff', wall: 0xe4e6ea, trim: 0x4d148c }],
  shed: { x0: 372, x1: 440, z0: -6, z1: 66 }, inLane: 498, outLane: 513, gateX: 540,
};
const L = LAYOUT;
// the 24 live truck docks: 13 along the Express Shipping hall, 11 along the other (the doors between them have parked trailers)
const DOCK_Z = [...Array.from({ length: 13 }, (_, k) => -318 + 24 * k), ...Array.from({ length: 11 }, (_, k) => 84 + 22 * k)];
const SPARE_Z = [...Array.from({ length: 12 }, (_, k) => -306 + 24 * k).filter((_, k) => k % 2 === 0), ...Array.from({ length: 10 }, (_, k) => 95 + 22 * k).filter((_, k) => k % 2 === 1)];
const KING_X = 450 + 1.4 + 0.1 + 15.15;                      // a docked trailer's kingpin: the dock's face, then the trailer
const SHED_TRUCKS = [2, 12, 22, 32, 42, 52, 62];             // the loading shed's seven trailers (z)
// which end of the truck yard its gate is at (local z): -1 the -z end, 1 the +z end. The yard's gate, fence and signs are
// mirrored with it (M), so the gate always faces the truck road in route.js SUPPLY_ROADS.
const GATE_SIDE = { cargo_austin: -1, cargo_houston: -1, cargo_vegas: 1 };
const mirror = (A) => { const g = GATE_SIDE[A.id] || -1; return (z) => -g * z; };

// local (x, z) -> world, for an airport
function toWorld(A, lx, lz) { const c = Math.cos(A.yaw), s = Math.sin(A.yaw); return [A.x + lx * c + lz * s, A.z - lx * s + lz * c]; }
function toLocal(A, x, z) { const c = Math.cos(A.yaw), s = Math.sin(A.yaw), dx = x - A.x, dz = z - A.z; return [dx * c - dz * s, dx * s + dz * c]; }

// a polyline with heights; at(s) runs straight on past either end. pts: [{ x, z, y, hide }]
function poly(pts) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const Ln = cum[cum.length - 1];
  const at = (s, out = {}) => {
    let i; if (s <= 0) i = 0; else if (s >= Ln) i = pts.length - 2; else { let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } i = lo; }
    const a = pts[i], b = pts[i + 1], f = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1);
    out.x = a.x + (b.x - a.x) * f; out.z = a.z + (b.z - a.z) * f; out.y = a.y + (b.y - a.y) * f; out.hide = !!(a.hide && f < 1) || !!(a.hide && b.hide);
    return out;
  };
  return { pts, cum, L: Ln, at };
}

// ------------------------------------------------------------------ the static airport
function buildGround(A, root) {
  const M = mirror(A), P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y, z, ...r });
  const slab = (x0, x1, z0, z1, color, y = 0.06) => add(B(x1 - x0, 0.3, z1 - z0), color, (x0 + x1) / 2, y - 0.15, (z0 + z1) / 2);
  const line = (x0, z0, x1, z1, color = WHITE, w = 0.5) => { const len = Math.hypot(x1 - x0, z1 - z0); add(B(w, 0.03, len), color, (x0 + x1) / 2, 0.075, (z0 + z1) / 2, { ry: Math.atan2(x1 - x0, z1 - z0) }); };
  const rw = L.runway, tw = L.taxiway, ap = L.apron;
  // the runway: shoulders, the paved strip, edge lines, a dashed centre line, the threshold bars and aiming points at both ends
  slab(-rw.w / 2 - 7.5, rw.w / 2 + 7.5, -rw.z - 4, rw.z + 4, ASPHALT2, 0.04);
  slab(-rw.w / 2, rw.w / 2, -rw.z, rw.z, ASPHALT, 0.06);
  for (const s of [-1, 1]) line(s * (rw.w / 2 - 1), -rw.z + 2, s * (rw.w / 2 - 1), rw.z - 2, WHITE, 0.9);
  for (let z = -rw.z + 70; z < rw.z - 70; z += 50) line(0, z, 0, z + 30, WHITE, 0.9);
  for (const e of [-1, 1]) {
    for (let k = 0; k < 8; k++) for (const s of [-1, 1]) line(s * (2.6 + k * 3.2), e * (rw.z - 8), s * (2.6 + k * 3.2), e * (rw.z - 38), WHITE, 1.8);
    for (const s of [-1, 1]) line(s * 9.5, e * (rw.z - 150), s * 9.5, e * (rw.z - 195), WHITE, 9);
    for (const s of [-1, 1]) for (const zz of [240, 300]) line(s * 7, e * (rw.z - zz), s * 7, e * (rw.z - zz - 22), WHITE, 1.8);
  }
  // the taxiway, the two connectors at the ends (on across the taxiway to the apron lane), its yellow centre line
  slab(tw.x - tw.w / 2, tw.x + tw.w / 2, -rw.z + 2, rw.z - 2, CONCRETE2, 0.055);
  line(tw.x, -rw.z + 14, tw.x, rw.z - 14, YELLOW, 0.4);
  for (const e of [-1, 1]) {
    slab(rw.w / 2, L.lane + 12, e * 425 - 11.5, e * 425 + 11.5, CONCRETE2, 0.052);
    line(0, e * 425, L.lane, e * 425, YELLOW, 0.4);
    slab(L.lane - 12, L.lane + 12, e > 0 ? ap.z : -436.5, e > 0 ? 436.5 : -ap.z, CONCRETE2, 0.052);      // the lane's ends, out to the connectors
    line(L.lane, e * ap.z, L.lane, e * 425, YELLOW, 0.4);
  }
  // the apron, its lane, the stands' lead-in lines, stop bars and numbers
  slab(ap.x0, ap.x1, -ap.z, ap.z, CONCRETE, 0.06);
  line(L.lane, -ap.z, L.lane, ap.z, YELLOW, 0.4);
  for (const [i, z] of L.stands.entries()) {
    line(tw.x, z, L.nose - 2, z, YELLOW, 0.35);
    line(L.nose - 6, z - 4, L.nose - 6, z + 4, YELLOW, 0.8);
    for (const s of [-1, 1]) line(L.nose - 90, z + s * 36.5, L.nose + 6, z + s * 36.5, 0xc0392b, 0.25);       // the stand's wing-tip clearance line
    void i;
  }
  // the service road and the tug lanes, the ULD racks beside each hall door
  slab(L.service.x0, L.service.x1, -ap.z, ap.z, ASPHALT2, 0.065);
  for (const x of [L.service.x0 + 0.3, L.service.x1 - 0.3]) line(x, -ap.z, x, ap.z, WHITE, 0.2);
  for (let z = -ap.z; z < ap.z; z += 9) line((L.service.x0 + L.service.x1) / 2, z, (L.service.x0 + L.service.x1) / 2, z + 4.5, WHITE, 0.15);
  // the truck yard: the paving behind the halls, the way in and the way out, the arrows, the fence along the outside
  slab(450, 530, -ap.z, ap.z, ASPHALT2, 0.065);
  slab(358, 450, L.shed.z0 - 4, L.shed.z1 + 4, ASPHALT2, 0.062);
  for (const x of [L.inLane, L.outLane]) for (let z = -ap.z + 6; z < ap.z - 6; z += 12) line(x - 7.4, z, x - 7.4, z + 6, WHITE, 0.15);
  line(505.5, -ap.z, 505.5, ap.z, YELLOW, 0.3);
  for (const z of [...DOCK_Z, ...SPARE_Z]) line(451.6, z - 1.6, 471, z - 1.6, YELLOW, 0.15), line(451.6, z + 1.6, 471, z + 1.6, YELLOW, 0.15);
  { const a = M(-ap.z - 26), b = M(-ap.z + 22); slab(530, 560, Math.min(a, b), Math.max(a, b), ASPHALT2, 0.065); }   // the gate's apron, out to the truck road
  for (let z = -ap.z + 26; z <= ap.z; z += 3) { add(CY(0.04, 0.04, 2.4, 6), STEEL, 532, 1.2, M(z)); }
  add(B(0.03, 2.2, 2 * ap.z - 26), 0x9aa0a6, 532, 1.2, M(13));        // the chain-link (one sheet, seen through: grey)
  // high-mast floodlights along the service road and the yard
  for (let z = -300; z <= 300; z += 100) for (const x of [350, 490]) { add(CY(0.22, 0.32, 24, 10), STEEL, x, 12, z); add(B(3.2, 0.5, 1.2), DARK, x, 24.2, z); add(B(3.0, 0.1, 1.0), 0xfff6d8, x, 23.9, z); }
  const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.receiveShadow = true; m.castShadow = false; root.add(m);
  // walk on it (the slabs stand a few centimetres proud of the levelled ground)
  const W = (lx, lz) => toWorld(A, lx, lz), y = A.y + 0.06;
  { const [x, z] = W(0, 0); addWalkable(x, z, A.yaw, rw.w / 2 + 7.5, rw.z + 4, y); }
  { const [x, z] = W((ap.x0 + 530) / 2 - 8, 0); addWalkable(x, z, A.yaw, (530 - ap.x0) / 2 + 8, ap.z, y + 0.005); }
  for (let z = -300; z <= 300; z += 100) for (const x of [350, 490]) { const [wx, wz] = W(x, z); addLamp(wx, A.y + 23.8, wz, { radius: 34, power: 1.4, color: 0xfff1d0, ground: A.y }); addBlocker(wx, wz, A.yaw, 0.4, 0.4, A.y + 24); }
}

function buildHalls(A, root, foot) {
  const out = [];
  for (const H of L.halls) {
    const w = H.z1 - H.z0, d = H.x1 - H.x0, zc = (H.z0 + H.z1) / 2, xc = (H.x0 + H.x1) / 2;
    const doors = [];
    // airside: a roller door at every stand the hall faces (and two more), 8 m wide, 6 m tall for the main-deck pallets
    for (const z of L.stands) if (z > H.z0 + 8 && z < H.z1 - 8) doors.push({ side: 'front', at: z - zc, w: 8, h: 6, kind: 'roller' });
    for (const z of [H.z0 + 14, H.z1 - 14]) doors.push({ side: 'front', at: z - zc, w: 8, h: 6, kind: 'roller' });
    // landside: the truck docks (a dock door, a leveller, bumpers, a canopy)
    for (const z of [...DOCK_Z, ...SPARE_Z]) if (z > H.z0 + 3 && z < H.z1 - 3) doors.push({ side: 'back', at: -(z - zc), w: 3.0, h: 3.0, kind: 'dock' });
    // the ends: a door for the loading shed's conveyors, an office entrance
    doors.push({ side: zc < 0 ? 'right' : 'left', at: 0, w: 5, h: 4.5, kind: 'roller' });
    doors.push({ side: zc < 0 ? 'left' : 'right', at: 20, w: 2.4, h: 2.4, kind: 'glass' });
    const S = buildShed({ w, d, eave: 16, roof: 'flat', wall: H.wall, trim: H.trim, doors, windows: { sill: 11.5, h: 2.6 }, seed: H.id === 'A' ? 31 : 37 });
    S.group.position.set(xc, 0, zc); S.group.rotation.y = -HALF; root.add(S.group);
    // the big names on the apron side and the yard side
    sign(root, H.name, H.bg, H.fg, H.id === 'A' ? 54 : 70, 10, H.x0 - 0.35, 23, zc, -HALF, { lit: true });
    sign(root, H.name, H.bg, H.fg, 40, 7.5, H.x1 + 0.35, 21, zc, HALF, { lit: true });
    { const sp = new THREE.Mesh(B(0.4, 12, H.id === 'A' ? 58 : 74), new THREE.MeshLambertMaterial({ color: H.id === 'A' ? 0xffcc00 : 0x4d148c })); sp.position.set(H.x0 - 0.15, 23, zc); root.add(sp); }
    const [wx, wz] = toWorld(A, xc, zc); addBlocker(wx, wz, A.yaw, d / 2 + 0.3, w / 2 + 0.3, A.y + 16.4);
    foot.push(['hall ' + H.id, H.x0, H.z0, H.x1, H.z1]);
    out.push({ ...H, xc, zc });
  }
  return out;
}

// the loading shed between the halls: a roof on posts, seven trailers backed in, conveyors out of both halls into them
function buildShedArea(A, root, foot) {
  const S = L.shed, P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y, z, ...r });
  const xc = (S.x0 + S.x1) / 2, zc = (S.z0 + S.z1) / 2;
  add(B(S.x1 - S.x0 + 2, 0.4, S.z1 - S.z0 + 2), 0x6a6f75, xc, 9.2, zc);
  for (let x = S.x0; x <= S.x1; x += 17) for (const z of [S.z0, S.z1]) add(B(0.4, 9.0, 0.4), STEEL, x, 4.5, z);
  // the spine: a belt at 2.8 m on legs, from the Express Shipping hall's end door (z -10) to the other hall's (z 70), along x 388
  const spineX = 388, belt = (x0, y0, z0, x1, y1, z1) => { const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), rx = -Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));
    add(B(1.1, 0.25, len), DARK, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, { ry, rx }); add(B(0.95, 0.05, len), 0x15161a, (x0 + x1) / 2, (y0 + y1) / 2 + 0.14, (z0 + z1) / 2, { ry, rx });
    for (const sd of [-1, 1]) add(B(0.06, 0.3, len), 0xe2b21c, (x0 + x1) / 2 + sd * 0.55 * Math.cos(ry), (y0 + y1) / 2 + 0.2, (z0 + z1) / 2 - sd * 0.55 * Math.sin(ry), { ry, rx }); };
  belt(spineX, 2.8, -10, spineX, 2.8, 70);
  for (let z = -6; z < 70; z += 6) for (const sd of [-1, 1]) add(B(0.1, 2.7, 0.1), STEEL, spineX + sd * 0.45, 1.35, z);
  const paths = [];
  for (const z of SHED_TRUCKS) {
    belt(spineX, 2.8, z, 397.5, 1.7, z);                                                  // a branch down into the trailer's open back
    add(B(0.1, 1.7, 0.1), STEEL, 395, 0.85, z);
    // a parcel's way: out of the nearer hall, along the spine, down the branch into the trailer
    const zFrom = z < 30 ? -10 : 70;
    paths.push(poly([{ x: spineX, y: 3.08, z: zFrom }, { x: spineX, y: 3.08, z }, { x: 398.5, y: 1.98, z }]));
  }
  const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m);
  foot.push(['loading shed', S.x0, S.z0, S.x1, S.z1]);
  return paths;
}

// a parked rig (its tractor too), for the loading shed and the spare docks: shares its model with the others
const _parked = new Map();
function parkedRig(kind) {
  if (!_parked.has(kind)) _parked.set(kind, buildSemi({ ...RIGS[kind], lod: true, fixed: true }).group);
  return _parked.get(kind).clone(true);
}
export const RIGS = {
  dhl: { kind: 'diesel', color: 0xffcc00, accent: 0xd40511, trailer: 'van', livery: { color: 0xffcc00, bg: '#ffcc00', text: [['Express Shipping', '#d40511']], sub: 'EXCELLENCE. SIMPLY DELIVERED.', subFg: '#d40511', stripe: '#d40511' } },
  dhl2: { kind: 'tesla', color: 0xffcc00, accent: 0xd40511, trailer: 'van', livery: { color: 0xffcc00, bg: '#ffcc00', text: [['Express Shipping', '#d40511']], sub: 'EXPRESS', subFg: '#d40511', stripe: '#d40511' } },
  fedex: { kind: 'tesla', color: 0xf4f4f6, accent: 0x4d148c, trailer: 'van', livery: { color: 0xf4f4f6, bg: '#ffffff', text: [['Fed', '#4d148c'], ['Ex', '#ff6600']], sub: 'Freight', subFg: '#4d148c', stripe: '#4d148c' } },
  gofo: { kind: 'diesel', color: 0x0e7a3d, accent: 0xf4f4f6, trailer: 'van', livery: { color: 0xf6f7f8, bg: '#ffffff', text: [['GO', '#00a34a'], ['FO', '#0b2545']], sub: 'EXPRESS', subFg: '#0b2545', stripe: '#00a34a' } },
};
export const RIG_OF = (carrier, k) => (carrier === 'dhl' ? (k % 3 === 0 ? 'dhl2' : 'dhl') : carrier);

function buildYardStatics(A, root, foot) {
  const M = mirror(A);
  // the spare docks: a trailer (and its tractor) at every other door between the live ones
  SPARE_Z.forEach((z, i) => {
    const g = parkedRig(['dhl', 'fedex', 'dhl', 'gofo', 'dhl2'][i % 5]);
    g.position.set(KING_X, 0, z); g.rotation.y = HALF; root.add(g);
    const [wx, wz] = toWorld(A, KING_X - 4.2, z); addBlocker(wx, wz, A.yaw, 10.5, 1.4, A.y + 4.1);
    foot.push(['spare rig ' + i, 451.5, z - 1.3, KING_X + 6.5, z + 1.3]);
  });
  // the loading shed's seven rigs, backed under the roof to the conveyors
  SHED_TRUCKS.forEach((z, i) => {
    const g = parkedRig(['dhl', 'dhl2', 'fedex', 'dhl', 'gofo', 'dhl2', 'dhl'][i]);
    g.position.set(398.6 + 15.15, 0, z); g.rotation.y = HALF; root.add(g);
    const [wx, wz] = toWorld(A, 398.6 + 15.15 - 4.2 + 6, z); addBlocker(wx, wz, A.yaw, 13, 1.4, A.y + 4.1);
  });
  // the control tower on the far side of the runway, the fire station, the gate house and the airport's sign
  const tower = buildControlTower({ h: 34, color: 0xe8e6e0, trim: 0x2f3439 });
  tower.group.position.set(-78, 0, 60); root.add(tower.group);
  { const [wx, wz] = toWorld(A, -78, 60); addBlocker(wx, wz, A.yaw, 3.2, 3.2, A.y + 40); addTowerBeacon(root.parent || root, wx, A.y + 40.5, wz); }
  const fire = buildShed({ w: 36, d: 20, eave: 8, roof: 'flat', wall: 0xc0392b, trim: 0x2b2f36, doors: [0, 1, 2].map((k) => ({ side: 'front', at: -12 + k * 12, w: 9, h: 6, kind: 'roller' })), seed: 7 });
  fire.group.position.set(-80, 0, -140); fire.group.rotation.y = HALF; root.add(fire.group);
  { const [wx, wz] = toWorld(A, -80, -140); addBlocker(wx, wz, A.yaw, 10.3, 18.3, A.y + 8.4); }
  const gh = new THREE.Mesh(mergeParts([{ geo: B(4, 3, 5), color: 0xe2e4e7, y: 1.5 }, { geo: B(4.6, 0.3, 5.6), color: 0x2b2f36, y: 3.15 }, { geo: B(0.08, 1.1, 3.2), color: 0x9fd8f0, x: -2.02, y: 1.9 },
    { geo: B(9, 0.12, 0.12), color: 0xd40511, x: -6.5, y: 1.1, z: 6 }, { geo: B(9, 0.12, 0.12), color: 0xd40511, x: -6.5, y: 1.1, z: -6 }]), PART_MAT);
  gh.position.set(522, 0, M(-L.apron.z - 2)); if (M(1) < 0) gh.rotation.y = Math.PI; root.add(gh);
  { const [wx, wz] = toWorld(A, 522, M(-L.apron.z - 2)); addBlocker(wx, wz, A.yaw, 2.1, 2.6, A.y + 3.3); }
  const nm = A.name.toUpperCase();
  const post = new THREE.Mesh(mergeParts([{ geo: B(0.5, 8, 0.5), color: DARK, x: -12, y: 4 }, { geo: B(0.5, 8, 0.5), color: DARK, x: 12, y: 4 }]), PART_MAT);
  post.position.set(548, 0, M(-L.apron.z + 30)); post.rotation.y = HALF; root.add(post);
  sign(root, nm, '#1b1d22', '#ffffff', 26, 3.2, 548.3, 7, M(-L.apron.z + 30), HALF, { lit: true });
  sign(root, 'Express Shipping  ·  Fast Express  ·  GOFO   —   TRUCKS THIS WAY', '#ffcc00', '#d40511', 26, 2.2, 548.3, 4.6, M(-L.apron.z + 30), HALF, { lit: true });
  { const a = M(-L.apron.z - 4.6), b = M(-L.apron.z + 0.6); foot.push(['tower', -81.5, 56.5, -74.5, 63.5], ['fire station', -90.3, -158.3, -69.7, -121.7], ['gate house', 520, Math.min(a, b), 524, Math.max(a, b)]); }
  return tower;
}

// ------------------------------------------------------------------ the planes' ways (in the airport's frame)
const PUSH_R = 30;                                            // m: the push-back's turn onto the apron lane
// ops frame: landings and take-offs go towards +z; the physical z is ops z * dir
function planePaths(dir) {
  const zt = (z) => z * dir;
  const W = (x, z, r) => ({ x, z: zt(z), r });
  const taxiIn = L.stands.map((z) => makePath([W(0, 400), W(0, 425, 22), W(L.taxiway.x, 425, 26), W(L.taxiway.x, z * dir, 22), W(L.nose - 40, z * dir)]));
  // the departures: pushed back onto the lane, along it to the runway's start, round onto the runway
  const taxiOut = L.stands.map((z) => makePath([W(L.lane, z * dir + PUSH_R), W(L.lane, -425, 30), W(0, -425, 26), W(0, -380)]));
  return { taxiIn, taxiOut, zt };
}

// ------------------------------------------------------------------ the airport, alive
function buildAirport(scene, A, env, pools) {
  const S = R.CARGO_SITES[A.id], dir = S.dir;
  const root = new THREE.Group(); root.position.set(A.x, A.y, A.z); root.rotation.y = A.yaw; scene.add(root);
  root.updateMatrixWorld(true);
  const foot = [];
  buildGround(A, root);
  const halls = buildHalls(A, root, foot);
  const shedPaths = buildShedArea(A, root, foot);
  buildYardStatics(A, root, foot);
  { const [rx, rz] = toWorld(A, 0, 0); addRunwayLights(rx, A.y, rz, A.yaw, { halfLen: L.runway.z, halfWidth: L.runway.w / 2, spacing: 30 }); }
  const paths = planePaths(dir);
  const live = new THREE.Group(); root.add(live); live.visible = false;

  // ---- the gate and the truck road's legs (worked out the first time they are needed) ----
  const road = SUPPLY_ROADS[A.id];
  const gate = { x: road[0][0], z: road[0][1] }, gNext = road[1], gl = Math.hypot(gNext[0] - gate.x, gNext[1] - gate.z);
  const fo = { x: (gNext[0] - gate.x) / gl, z: (gNext[1] - gate.z) / gl };
  let legs = null;
  function legsNow() {
    if (legs) return legs;
    const mk = (P, H) => { const pts = []; for (let i = 0; i < P.n; i++) { const d = P.s[i], y = legY(H, d); pts.push({ x: P.xs[i], z: P.zs[i], y: y === y ? y : A.y, hide: P.hide[i] }); } return pts; };
    let inP = null, outP = null;
    try { inP = farLeg({ x: gate.x, z: gate.z, fx: -fo.x, fz: -fo.z }, 'in'); outP = farLeg({ x: gate.x, z: gate.z, fx: fo.x, fz: fo.z }, 'out'); } catch (e) { /* no roads: straight runs below */ }
    const straight = (sgn) => [0, 1].map((k) => ({ x: gate.x + fo.x * 300 * (sgn > 0 ? k : 1 - k), z: gate.z + fo.z * 300 * (sgn > 0 ? k : 1 - k), y: A.y, hide: false }));
    legs = { inPts: inP && inP.L > 30 ? mk(inP, legHeights(inP)) : straight(-1), outPts: outP && outP.L > 30 ? mk(outP, legHeights(outP)) : straight(1) };
    return legs;
  }
  // yard points (local) -> world points at the airport's level
  const Y = (lx, lz) => { const [x, z] = toWorld(A, lx, lz); return { x, z, y: A.y, hide: false }; };
  const M = mirror(A), sg = -M(1);                              // (sg: the gate's end of the yard; trucks drive away from it down the way in)
  const zEnd = M(L.apron.z - 6);
  const truckPaths = new Map();
  function truckPath(dock) {
    if (truckPaths.has(dock)) return truckPaths.get(dock);
    const z = DOCK_Z[dock], Lg = legsNow();
    const p1z = z - sg * 26;
    // reversing: from the dock (kingpin, facing out of the dock) round to the way in, facing down it
    const rv = makePath([{ x: KING_X, z }, { x: L.inLane, z, r: 13 }, { x: L.inLane, z: p1z }]);
    const rvW = rv.P.map(([x, zz]) => Y(x, zz));
    const yardIn = makePath([{ x: L.gateX - 4, z: M(-L.apron.z + 3) }, { x: L.inLane, z: M(-L.apron.z + 10), r: 10 }, { x: L.inLane, z: p1z }]).P.map(([x, zz]) => Y(x, zz));
    const yardOut = makePath([{ x: L.inLane, z: p1z }, { x: L.inLane, z: zEnd, r: 8 }, { x: L.outLane, z: zEnd, r: 7 }, { x: L.outLane, z: M(-L.apron.z + 8), r: 9 }, { x: L.gateX - 4, z: M(-L.apron.z - 3) }]).P.map(([x, zz]) => Y(x, zz));
    const P = { fwdIn: poly([...Lg.inPts, ...yardIn]), rev: poly(rvW), out: poly([...rvW, ...yardOut.slice(1), ...Lg.outPts]) };
    truckPaths.set(dock, P); return P;
  }

  // ---- the moving things, from the pools ----
  const planes = new Map();                     // flight N -> { g, loader, belt, tug, dollies }
  const trucks = new Map();                     // truck key -> rig
  const parcels = pools.parcels(A.id, live);
  const _o = {}, _a = {}, _b = {};

  function placePlane(f, P) {
    const g = P.g, sz = g.userData.size, hL = sz.L / 2;
    let x = 0, y = 0, z = 0, h = 0, pitch = 0;
    const zt = paths.zt, hdg = (op) => (dir > 0 ? op : Math.PI - op);
    if (f.phase === 'approach') { const d = (1 - f.k) * 7125; x = 0; z = zt(-380 - d); y = d * 0.0524; h = hdg(0); pitch = -0.05; }
    else if (f.phase === 'roll') { const s = 780 * (1 - (1 - f.k) * (1 - f.k)); z = zt(-380 + s); h = hdg(0); pitch = -0.05 * Math.max(0, 1 - f.k * 8); }
    else if (f.phase === 'taxiIn') {
      // the path ends on the stand's line 40 m short of the nose mark; at() runs on straight past its end to the stop
      const pth = paths.taxiIn[f.stand]; pth.at((pth.L + 40 - hL) * ease(f.k), _o); x = _o.x; z = _o.z; h = _o.h;
    } else if (f.phase === 'stand') { x = L.nose - hL; z = L.stands[f.stand]; h = HALF; }
    else if (f.phase === 'push') {
      // straight back along the stand's line, then round a quarter circle onto the apron lane, the tail swinging towards
      // the runway's landing end so the nose ends up pointing at the take-off end (ops -z)
      const zs = L.stands[f.stand], x0 = L.nose - hL, d1 = Math.max(0, x0 - (L.lane + PUSH_R)), arc = PUSH_R * HALF, s = (d1 + arc) * ease(f.k);
      if (s < d1) { x = x0 - s; z = zs; h = HALF; }
      else { const th = (s - d1) / PUSH_R; x = L.lane + PUSH_R - PUSH_R * Math.sin(th); z = zs + PUSH_R * dir * (1 - Math.cos(th)); h = Math.atan2(Math.cos(th), -dir * Math.sin(th)); }
    } else if (f.phase === 'taxiOut') { const pth = paths.taxiOut[f.stand], s = pth.L * ease(f.k); pth.at(s, _o); x = _o.x; z = _o.z; h = _o.h; }
    else if (f.phase === 'takeoff') { const s = 800 * f.k * f.k; z = zt(-380 + s); h = hdg(0); y = Math.max(0, s - 600) * 0.12; pitch = s > 560 ? -0.14 * clamp01((s - 560) / 80) : 0; }
    else if (f.phase === 'climb') { const d = f.k * 6400; z = zt(420 + d); h = hdg(0); y = 24 + d * 0.11; pitch = -0.12; }
    g.position.set(x, y, z); g.rotation.set(0, 0, 0); g.rotation.order = 'YXZ'; g.rotation.y = h; g.rotation.x = pitch;
    return { x, z, h };
  }

  // the ground crew at a stand: the main-deck loader at the big door, the belt loader at the hold, a tug and its dollies
  function placeCrew(f, P, T) {
    const g = P.g, zs = L.stands[f.stand], sz = g.userData.size, cx = L.nose - sz.L / 2, md = g.userData.mainDoor, hd = g.userData.hold, Rr = sz.R;
    const k = f.phase === 'stand' ? f.k : f.phase === 'taxiIn' ? 0 : 1;
    const on = f.phase === 'stand' || (f.phase === 'taxiIn' && f.k > 0.97);
    for (const v of [P.loader, P.belt, P.tug, ...P.dollies]) v.visible = on;
    if (!on) return;
    // the K-loader: drives up as the plane stops, lifts to the door sill, lowers before push-back
    const lift = k < 0.03 ? 0 : k > 0.93 ? 0 : 1, arrive = clamp01(k / 0.02), leave = clamp01((k - 0.95) / 0.04);
    const lz = zs + Rr * 0.95 + 3.3 + (1 - arrive) * 25 + leave * 25;
    P.loader.position.set(cx + md.z, 0, lz); P.loader.rotation.y = Math.PI;
    setLoaderLift(P.loader, lift ? md.y : 1.4 + 0.13);
    // the belt loader at the aft hold, on the right side (which is -z here)
    const a = setBeltTo(P.belt, lift ? hd.y : 1.0), reach = 8 * Math.cos(a) - 3.6;
    P.belt.position.set(cx + hd.z, 0, zs - Rr * 0.92 - reach - (1 - arrive) * 25 - leave * 25); P.belt.rotation.y = 0;
    // the tug and its dollies: round a loop between the loader and the hall door (two lanes of the service road)
    const loop = P.loop, sp = 5.5, cyc = loop.L / sp + 24, tt = ((T - f.atStand) * SEC) % cyc;
    let s = tt < 12 ? 0 : tt < 12 + loop.L / sp / 2 ? (tt - 12) * sp : tt < 24 + loop.L / sp / 2 ? loop.L / 2 : (tt - 24) * sp;
    s = Math.min(loop.L, s);
    loop.at(s, _o); P.tug.position.set(_o.x, 0, _o.z); P.tug.rotation.y = _o.h;
    P.dollies.forEach((d, i) => { loop.at(s - 4.6 - i * 4.3, _a); d.position.set(_a.x, 0, _a.z); d.rotation.y = _a.h; });
  }
  function tugLoop(f, sizeL) {
    const zs = L.stands[f.stand], cx = L.nose - sizeL / 2, zd = Math.max(-330 + 6, Math.min(330 - 6, zs)), side = zs + 16;
    const zDoor = zd > -10 && zd < 70 ? -16 : zd;
    return makePath([{ x: cx + 6, z: side }, { x: 345, z: side, r: 6 }, { x: 345, z: zDoor + 7, r: 6 }, { x: 355, z: zDoor + 7, r: 4 }, { x: 355, z: zDoor - 6, r: 4 }, { x: 352, z: side - 6, r: 6 }, { x: cx + 10, z: side - 6, r: 6 }, { x: cx + 6, z: side, r: 4 }]);
  }

  function update(dt, T, px, pz) {
    const near = Math.hypot(px - A.x, pz - A.z) < NEAR;
    live.visible = near;
    if (!near) { for (const [n, P] of planes) { pools.releasePlane(P); planes.delete(n); } for (const [k, rig] of trucks) { pools.releaseRig(rig); trucks.delete(k); } parcels.clear(); return; }
    // ---- the planes ----
    const fl = R.flightAt(A.id, T), seen = new Set();
    for (const f of fl) {
      seen.add(f.N);
      let P = planes.get(f.N);
      if (!P) { P = pools.plane(f.type, f.carrier, live); P.loop = tugLoop(f, P.g.userData.size.L); planes.set(f.N, P); }
      placePlane(f, P); placeCrew(f, P, T);
    }
    for (const [n, P] of planes) if (!seen.has(n)) { pools.releasePlane(P); planes.delete(n); }
    // ---- the trucks ----
    const tr = R.trucksAt(A.id, T), tseen = new Set();
    for (const t of tr) {
      const key = t.dock + ':' + t.m; tseen.add(key);
      let rig = trucks.get(key);
      if (!rig) { rig = pools.rig(RIG_OF(t.carrier, t.dock + t.m), scene); trucks.set(key, rig); }
      const Pp = truckPath(t.dock), secs = t.phase === 'in' ? R.TRUCK.arrive * SEC : R.TRUCK.leave * SEC;
      let path, s;
      if (t.phase === 'in') {
        const tRev = Pp.rev.L / 2.2 + 3, tF = secs - tRev, ts = t.k * secs;
        if (ts < tF) { path = Pp.fwdIn; s = path.L * ease(ts / tF); }
        else { path = Pp.rev; s = path.L * (1 - ease((ts - tF) / tRev)); }
      } else if (t.phase === 'dock') { path = Pp.rev; s = 0; }
      else { path = Pp.out; s = path.L * ease(t.k); }
      const at = (q) => path.at(q, _b);
      rig.r.place((q) => { const o = at(q); return { x: o.x, y: o.y, z: o.z }; }, s);
      path.at(s, _b); rig.r.group.visible = !_b.hide;
    }
    for (const [k, rig] of trucks) if (!tseen.has(k)) { pools.releaseRig(rig); trucks.delete(k); }
    // ---- the parcels: up and down the belt loaders, along the loading shed's conveyors ----
    parcels.begin();
    const tsec = T * SEC;
    for (const P of planes.values()) {
      if (!P.belt.visible) continue;
      const piv = P.belt.userData.pivot, a = -piv.rotation.x, k0 = P.belt.position, h = P.belt.rotation.y;
      const inbound = ((P.n || 0) & 1) === 0;
      for (let j = 0; j < 6; j++) {
        const u = ((tsec * 0.18 + j / 6) % 1), along = 0.6 + (inbound ? 1 - u : u) * 7.0;
        const lx = 0, ly = 1.0 + Math.sin(a) * along + 0.32, lz = -3.6 + Math.cos(a) * along;
        const c = Math.cos(h), s = Math.sin(h);
        parcels.put(k0.x + lx * c + lz * s, ly, k0.z - lx * s + lz * c, h, j);
      }
    }
    for (const sp of shedPaths) for (let j = 0; j < 12; j++) { const s = ((tsec * 1.1 + j * sp.L / 12) % sp.L); sp.at(s, _a); parcels.put(_a.x, _a.y, _a.z, 0, j); }
    parcels.end();
  }

  // the board at the gate: what has just landed and what is coming
  function boardWords(T) {
    const fl = R.flightAt(A.id, T), stand = fl.filter((f) => f.phase === 'stand'), next = R.nextLanding(A.id, T);
    const nm = (f) => `${R.CARGO_CARRIERS[f.carrier].name} ${f.num.split(' ')[1]} (${R.FREIGHTERS[f.type].name}) from ${f.from.city} ${f.from.flag}`;
    const mats = stand.filter((f) => f.mat).map((f) => MATERIALS[f.mat].name.toLowerCase());
    return `✈️ ${A.name} · ${fmtHour(T)}. ${stand.length} freighter${stand.length === 1 ? ' is' : 's are'} on the stands being unloaded.${next ? ` Next in: ${nm(next)}, landing ${fmtWhen(next.land, T)}.` : ''}${mats.length ? ` Today's loads include ${[...new Set(mats)].join(' and ')} for the works.` : ''} Every finished thing goes through the halls and on by truck to the delivery centers.`;
  }
  const [gx, gz] = toWorld(A, 540, M(-L.apron.z + 6));
  const [bx, bz] = toWorld(A, 548, M(-L.apron.z + 22));
  const amenities = [{ x: bx, z: bz, y: A.y, r: 4, kind: 'board', label: `✈️ Press E — what is landing at the ${A.short}`, use: () => env.toast && env.toast(boardWords(env.now()), 11000) }];
  const place = { name: A.name, x: gx + 0, z: gz };
  void halls;
  return { A, S, root, update, foot, amenities, place, boardWords, planes, trucks, truckPath, gate };
}

// ------------------------------------------------------------------ shared pools (only the airport you are near moves)
function makePools(scene) {
  const freePlanes = new Map(), freeRigs = new Map();
  function plane(type, carrier, parent) {
    const key = type + '|' + carrier, list = freePlanes.get(key) || [];
    let P = list.pop();
    if (!P) {
      const g = buildFreighter(type, carrier);
      P = { key, g, loader: buildMainDeckLoader(), belt: buildBeltLoader(), tug: buildTug(), dollies: [buildDolly('ake', 0xb8bcc2), buildDolly('ake', 0xc9ccd1), buildDolly('pmc')] };
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    }
    for (const o of [P.g, P.loader, P.belt, P.tug, ...P.dollies]) { parent.add(o); o.visible = true; }
    P.n = (P.n || 0) + 1;
    return P;
  }
  function releasePlane(P) { for (const o of [P.g, P.loader, P.belt, P.tug, ...P.dollies]) { if (o.parent) o.parent.remove(o); } if (!freePlanes.has(P.key)) freePlanes.set(P.key, []); freePlanes.get(P.key).push(P); }
  function rig(kind, parent) {
    const list = freeRigs.get(kind) || [];
    let r = list.pop();
    if (!r) { const s = buildSemi({ ...RIGS[kind], lod: true }); s.group.__noCull = true; r = { kind, r: s }; }
    parent.add(r.r.group); r.r.group.visible = true;
    return r;
  }
  function releaseRig(r) { if (r.r.group.parent) r.r.group.parent.remove(r.r.group); if (!freeRigs.has(r.kind)) freeRigs.set(r.kind, []); freeRigs.get(r.kind).push(r); }
  // the parcels: one instanced mesh per airport
  const pGeo = mergeParts([{ geo: B(0.55, 0.38, 0.45), color: 0xc49a5e }, { geo: B(0.56, 0.06, 0.1), color: 0xe9dcc0, y: 0.1 }]);
  const pGeo2 = mergeParts([{ geo: B(0.45, 0.3, 0.4), color: 0xffcc00 }, { geo: B(0.46, 0.05, 0.08), color: 0xd40511, y: 0.08 }]);
  function parcels(id, parent) {
    const N = 260, m1 = new THREE.InstancedMesh(pGeo, PART_MAT, N), m2 = new THREE.InstancedMesh(pGeo2, PART_MAT, N);
    for (const m of [m1, m2]) { m.count = 0; m.frustumCulled = false; m.castShadow = true; parent.add(m); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    let n1 = 0, n2 = 0;
    return {
      begin() { n1 = 0; n2 = 0; },
      put(x, y, z, h, j) { e.set(0, h + j * 0.3, 0); q.setFromEuler(e); p.set(x, y, z); M.compose(p, q, one); if (j % 3 === 1) { if (n2 < N) m2.setMatrixAt(n2++, M); } else if (n1 < N) m1.setMatrixAt(n1++, M); },
      end() { m1.count = n1; m2.count = n2; m1.instanceMatrix.needsUpdate = true; m2.instanceMatrix.needsUpdate = true; },
      clear() { m1.count = 0; m2.count = 0; },
    };
  }
  void scene;
  return { plane, releasePlane, rig, releaseRig, parcels };
}

export function createCargoAirports(env) {
  const { scene } = env, pools = makePools(scene);
  const list = CARGO_AIRPORTS.map((A) => buildAirport(scene, A, env, pools)), byId = Object.fromEntries(list.map((a) => [a.A.id, a]));
  const places = list.map((a) => a.place);
  function update(dt, px, pz) { const T = env.now(); for (const a of list) a.update(dt, T, px, pz); }
  const near = (x, z) => { const out = []; for (const a of list) if (Math.hypot(x - a.A.x, z - a.A.z) < 900) out.push(...a.amenities); return out; };
  const teleports = () => places.map((p) => ({ name: p.name, state: '✈️ cargo airport' }));
  function teleport(name, spawn) { const p = places.find((q) => q.name === name); if (!p) return false; spawn(p.x, p.z); return true; }
  function checkClear() {
    const bad = [];
    for (const a of list) for (let i = 0; i < a.foot.length; i++) for (let j = i + 1; j < a.foot.length; j++) { const p = a.foot[i], q = a.foot[j]; if (p[1] < q[3] && p[3] > q[1] && p[2] < q[4] && p[4] > q[2]) bad.push(`${a.A.id}: ${p[0]} / ${q[0]}`); }
    return bad;
  }
  const state = (id) => { const a = byId[id], T = env.now(); return { T, flights: R.flightAt(id, T).map((f) => ({ num: f.num, type: f.type, phase: f.phase, k: +f.k.toFixed(2), stand: f.stand })), planes: a.planes.size, trucks: a.trucks.size, shown: a.root.children.some((c) => c.visible) }; };

  // ✈️ the phone: the three cargo airports' boards
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  try {
    registerPhoneApp({
      id: 'aircargo', name: 'Air Cargo', icon: '🛬', bg: 'linear-gradient(160deg,#ffcc00,#d40511)', title: '✈️ Air Cargo', live: true,
      paint(content) {
        const T = env.now();
        const row = (a) => {
          const fl = R.flightAt(a.A.id, T), next = []; let t = T;
          for (let i = 0; i < 4; i++) { const f = R.nextLanding(a.A.id, t); if (!f) break; next.push(f); t = f.land + 1e-6; }
          const onStand = fl.filter((f) => f.phase === 'stand').length;
          return `<div style="padding:10px 12px;margin:8px 12px;border-radius:12px;background:#2c2c2e;font:600 15px sans-serif">${esc(a.A.name)}<br>
            <span style="color:#aeaeb2;font-weight:500;font-size:12px">${onStand} freighters unloading · about ${R.PER_DAY} a day · trucks to the ${esc(R.DESTS[a.S.center].name)}${a.S.mats.length ? ' and the works (' + a.S.mats.map((m) => MATERIALS[m].name.toLowerCase()).join(', ') + ')' : ''}</span>
            ${next.map((f) => `<div style="font:500 13px sans-serif;margin-top:5px"><b style="color:${R.CARGO_CARRIERS[f.carrier].css === '#ffcc00' ? '#ffcc00' : '#c7a6ff'}">${esc(f.num)}</b> ${f.from.flag} ${esc(f.from.city)} · ${esc(R.FREIGHTERS[f.type].name)} · lands ${esc(fmtHour(f.land))}${f.mat ? ' · ' + MATERIALS[f.mat].emoji + ' ' + esc(MATERIALS[f.mat].name.toLowerCase()) : ''}</div>`).join('')}</div>`;
        };
        content.innerHTML = `<div style="padding:14px 14px 4px"><div style="font:700 20px sans-serif;color:#ffcc00">Air cargo from other countries</div>
          <div style="color:#8e8e93;font-size:13px;margin-top:4px">Some posters, die-casts and model trains are made abroad. They fly in on Express Shipping, Fast Express and GOFO freighters, go through a cargo hall and on by truck to a delivery center, and a van brings them to you. Plastic, metal, rubber, cocoa and sugar fly in for the works too. Press G to visit an airport.</div></div>
          ${list.map(row).join('')}`;
      },
    });
  } catch (e) { /* (the phone loads later in some tests) */ }

  return { list, byId, update, near, places, teleports, teleport, checkClear, state };
}
