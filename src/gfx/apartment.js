// gfx/apartment.js — the apartment building, at real size, for every city (Dec 2026, src/apartments.js uses it).
//
//   buildApartment({ w, d, floors, style, tint, accent, balconies, lobbyH, seed, roof, hollow })
//     -> { group, parts, glass, light, height, top, lobbyH, door, bays, balconyAt(face, bay, floor), blockers }
//
// The building's own frame: x across the front, +z out of the front door, y = 0 the lobby floor. Footprint w x d.
//   lobby      the ground storey (lobbyH, 4.6 m): stone base, a glass lobby across the middle of the front with the doors,
//              a canopy over them, the house number; behind the glass a lit lobby (or, with hollow, nothing: the caller
//              builds a real one you can walk into).
//   homes      `floors` storeys of 3.5 m in the shared city facade (gfx/city.js: 'flats' render with curtains, or brick,
//              office, glass), the same real window size on every building, lit at night (setCityNight).
//   balconies  every other 3.2 m bay on the front (and the back with 'both'): a 0.2 m slab 1.6 m deep with a glass
//              balustrade and a metal top rail, staggered on alternate floors when `stagger`.
//   roof       parapet, the lift overrun, air-conditioning units, and with roof: 'garden' planters and a pergola.
// parts / glass / light are part lists ({ geo, color, x, y, z, … }) for mergeParts, so a whole complex merges into a few
// meshes; the facade boxes are in `group`. blockers are boxes in the building's frame { x, z, hx, hz, bot, top }.
import * as THREE from 'three';
import { facadeBox, facadeMaterial, ROOF_MAT } from './city.js';
import { mulberry32 } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const APT_STOREY = 3.5;           // floor to floor (the city facade's window rows are drawn 3.5 m apart)
export const APT_BAY = 3.2;              // one window bay
export const APT_LOBBY = 4.6;            // the ground storey
const STONE = 0xcfc6b4, STONE_DK = 0xa89f8e, METAL = 0x3a3d42, RAIL = 0x2b2e33, SLAB = 0xd9d4ca, GLASS = 0xbcd8e6;

export function buildApartment({ w = 30, d = 18, floors = 10, style = 'flats', tint = 0xffffff, variant = 0, accent = 0x3a3d42, balconies = 'front', stagger = false, lobbyH = APT_LOBBY, seed = 1, roof = 'plain', hollow = false, number = '' } = {}) {
  const rng = mulberry32(seed);
  const group = new THREE.Group();
  const parts = [], glass = [], light = [], blockers = [];
  const P = (geo, color, x, y, z, o = {}) => parts.push({ geo, color, x, y, z, ...o });
  const G = (geo, x, y, z, o = {}) => glass.push({ geo, color: GLASS, x, y, z, ...o });
  const L = (geo, color, x, y, z, o = {}) => light.push({ geo, color, x, y, z, ...o });
  const up = floors * APT_STOREY, top = lobbyH + up;

  // ---- the homes: one facade box over the lobby storey ----
  const body = facadeBox(w, up, d, facadeMaterial(style, tint, variant));
  body.position.set(0, lobbyH + up / 2, 0); group.add(body);
  // a slab band at the top of the lobby, and the corners picked out in the accent colour (thin fins, full height)
  P(B(w + 0.5, 0.55, d + 0.5), STONE_DK, 0, lobbyH - 0.05, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(B(0.5, up, 0.5), accent, sx * (w / 2 + 0.05), lobbyH + up / 2, sz * (d / 2 + 0.05));

  // ---- the lobby storey ----
  const gw = Math.min(w - 6, Math.max(8, Math.round(w * 0.45 / APT_BAY) * APT_BAY));   // the glass front's width
  const T = 0.35, side = (w - gw) / 2;                                                                          // the base's walls
  // stone walls: back, two sides, and the front either side of the glass
  P(B(w, lobbyH, T), STONE, 0, lobbyH / 2, -d / 2 + T / 2);
  for (const s of [-1, 1]) P(B(T, lobbyH, d), STONE, s * (w / 2 - T / 2), lobbyH / 2, 0);
  for (const s of [-1, 1]) P(B(side, lobbyH, T), STONE, s * (gw / 2 + side / 2), lobbyH / 2, d / 2 - T / 2);
  // stone coursing lines on the base, and a dark plinth
  // (each a ring of four thin strips round the outside, so a walk-in lobby is not cut through by them)
  const ring = (o, h, t, color, y) => { for (const s of [-1, 1]) P(B(side + o, h, t), color, s * (gw / 2 + (side + o) / 2), y, d / 2 + o - t / 2); P(B(w + 2 * o, h, t), color, 0, y, -d / 2 - o + t / 2); for (const s of [-1, 1]) P(B(t, h, d + 2 * o - 2 * t), color, s * (w / 2 + o - t / 2), y, 0); };
  for (const y of [1.2, 2.4, 3.6]) ring(0.03, 0.05, 0.4, STONE_DK, y);
  ring(0.05, 0.35, 0.45, 0x6e6a62, 0.17);
  // the glass front: mullions every 1.6 m, a transom, doors in the middle (a pair of sliding doors 2.4 m wide)
  const gh = lobbyH - 0.5;
  for (let x = -gw / 2; x <= gw / 2 + 0.01; x += gw / Math.round(gw / 1.6)) P(B(0.12, gh, 0.16), METAL, x, gh / 2, d / 2 - 0.12);
  P(B(gw, 0.14, 0.18), METAL, 0, gh, d / 2 - 0.12); P(B(gw, 0.12, 0.18), METAL, 0, 2.6, d / 2 - 0.12); P(B(gw, 0.1, 0.18), METAL, 0, 0.05, d / 2 - 0.12);
  G(B(gw, gh, 0.04), 0, gh / 2, d / 2 - 0.12);
  // a lit lobby behind the glass for the buildings you do not go into: a back wall, a warm ceiling, a desk, a plant
  if (!hollow) {
    P(B(gw, lobbyH - 0.3, 0.1), 0xe8e0d0, 0, (lobbyH - 0.3) / 2, d / 2 - 5.5);
    L(B(gw, 0.05, 5.2), 0xfff0d4, 0, lobbyH - 0.6, d / 2 - 2.9);
    P(B(2.4, 1.05, 0.7), 0x6b4a32, -gw / 4, 0.53, d / 2 - 3.6); P(B(2.5, 0.06, 0.8), 0xe8e4dc, -gw / 4, 1.08, d / 2 - 3.6);
    P(CY(0.32, 0.26, 0.6, 14), 0x8a8478, gw / 4, 0.3, d / 2 - 4.2); P(new THREE.IcosahedronGeometry(0.62, 1), 0x3f6f3a, gw / 4, 1.05, d / 2 - 4.2, { sy: 1.3 });
    P(B(gw - 0.4, 0.05, 4.9), 0xb8ab94, 0, 0.03, d / 2 - 3.0);
    blockers.push({ x: 0, z: 0, hx: w / 2, hz: d / 2, bot: -Infinity, top });
  }
  // the canopy over the door, lit underneath, on two posts; the house number on its fascia
  { const cw = Math.min(gw, 7.2), cd = 3.4;
    P(B(cw, 0.3, cd), accent, 0, lobbyH - 1.25, d / 2 + cd / 2 - 0.1);
    L(B(cw - 0.4, 0.03, cd - 0.4), 0xfff1d6, 0, lobbyH - 1.41, d / 2 + cd / 2 - 0.1);
    for (const s of [-1, 1]) P(CY(0.09, 0.09, lobbyH - 1.25, 12), METAL, s * (cw / 2 - 0.3), (lobbyH - 1.25) / 2, d / 2 + cd - 0.35);
    for (const s of [-1, 1]) blockers.push({ x: s * (cw / 2 - 0.3), z: d / 2 + cd - 0.35, hx: 0.15, hz: 0.15, bot: -Infinity, top: lobbyH - 1.1 });
  }
  // planters either side of the door
  for (const s of [-1, 1]) {
    const x = s * (Math.min(gw, 7.2) / 2 + 1.6), z = d / 2 + 1.1;
    P(B(2.2, 0.6, 1.0), STONE_DK, x, 0.3, z);
    for (let k = -1; k <= 1; k++) P(new THREE.IcosahedronGeometry(0.38, 1), 0x3e6e32, x + k * 0.65, 0.85, z);
    blockers.push({ x, z, hx: 1.1, hz: 0.5, bot: -Infinity, top: 0.7 });
  }

  // ---- balconies ----
  const bays = Math.max(1, Math.floor((w - 1.2) / APT_BAY));
  const bx0 = -bays * APT_BAY / 2;
  const balc = new Set();                         // 'f|b:bay:floor'
  const faces = balconies === 'both' ? [1, -1] : balconies === 'front' ? [1] : [];
  for (const f of faces) for (let fl = 0; fl < floors; fl++) for (let b = 0; b < bays; b++) {
    if ((b + (stagger ? fl : 0)) % 2) continue;
    if (b === 0 || b === bays - 1) continue;      // not on the corner bays
    const x = bx0 + (b + 0.5) * APT_BAY, y = lobbyH + fl * APT_STOREY + 0.02, z = f * (d / 2 + 0.8);
    const bw = APT_BAY - 0.3;
    P(B(bw, 0.2, 1.6), SLAB, x, y - 0.1, z);
    G(B(bw, 1.0, 0.03), x, y + 0.55, f * (d / 2 + 1.58));
    for (const s of [-1, 1]) G(B(0.03, 1.0, 1.55), x + s * (bw / 2 - 0.02), y + 0.55, z);
    P(B(bw, 0.06, 0.08), RAIL, x, y + 1.08, f * (d / 2 + 1.58));
    for (const s of [-1, 1]) P(B(0.06, 0.06, 1.55), RAIL, x + s * (bw / 2 - 0.03), y + 1.08, z);
    // something on some balconies: a pot plant, a pair of chairs, a small table
    const r = rng();
    if (r < 0.35) { P(CY(0.22, 0.17, 0.4, 10), 0xb0603a, x + bw / 2 - 0.45, y + 0.2, z, {}); P(new THREE.IcosahedronGeometry(0.32, 1), 0x3e6e32, x + bw / 2 - 0.45, y + 0.6, z); }
    else if (r < 0.6) { for (const s of [-1, 1]) P(B(0.45, 0.45, 0.45), [0x2b2e33, 0xf2efe6, 0x2f6a5f][(b + fl) % 3], x + s * 0.55, y + 0.23, z - f * 0.1); P(CY(0.25, 0.25, 0.04, 14), 0xe8e4dc, x, y + 0.55, z - f * 0.1); P(CY(0.03, 0.03, 0.55, 6), 0x2b2e33, x, y + 0.27, z - f * 0.1); }
    balc.add(`${f}:${b}:${fl}`);
  }
  const balconyAt = (f, b, fl) => balc.has(`${f}:${b}:${fl}`) ? { x: bx0 + (b + 0.5) * APT_BAY, y: lobbyH + fl * APT_STOREY, z: f * (d / 2 + 0.8), w: APT_BAY - 0.3 } : null;

  // ---- the roof ----
  P(B(w + 0.4, 1.1, 0.3), accent, 0, top + 0.55, d / 2 + 0.05); P(B(w + 0.4, 1.1, 0.3), accent, 0, top + 0.55, -d / 2 - 0.05);
  for (const s of [-1, 1]) P(B(0.3, 1.1, d + 0.4), accent, s * (w / 2 + 0.05), top + 0.55, 0);
  // the lift overrun and the stair hut, toward the back
  { const ow = Math.min(9, w * 0.32), od = Math.min(6, d * 0.4);
    const m = facadeBox(ow, 3.4, od, facadeMaterial('office', 0xd8d2c4, 1)); m.position.set(0, top + 1.7, -d / 2 + od / 2 + 1.5); group.add(m);
    P(B(ow + 0.3, 0.25, od + 0.3), accent, 0, top + 3.5, -d / 2 + od / 2 + 1.5);
  }
  for (let i = 0; i < Math.max(2, Math.round(w / 9)); i++) {
    const x = -w / 2 + 3 + (w - 6) * (i + 0.5) / Math.max(2, Math.round(w / 9)), z = -d / 2 + 1.6 + (i % 2) * 1.2;
    P(B(1.6, 1.0, 1.2), 0xb9bdc2, x, top + 0.5, z); P(CY(0.45, 0.45, 0.08, 16), 0x2b2e33, x, top + 1.04, z);
  }
  if (roof === 'garden') {
    // planters round the edge, a lawn, a timber pergola with benches (the walk-in towers' roof terrace)
    const gz = d / 2 - 4.5;
    P(B(w - 2, 0.12, d * 0.5), 0x6f9a4c, 0, top + 0.06, gz - 1);
    for (const s of [-1, 1]) { P(B(0.9, 0.7, d * 0.5), 0x8a8478, s * (w / 2 - 1.2), top + 0.35, gz - 1); for (let k = 0; k < 4; k++) P(new THREE.IcosahedronGeometry(0.42, 1), 0x3e6e32, s * (w / 2 - 1.2), top + 0.95, gz - 1 - d * 0.2 + k * d * 0.13); }
    const pw = Math.min(10, w * 0.4), pz = gz - 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(B(0.18, 2.6, 0.18), 0x8a5a32, sx * pw / 2, top + 1.3, pz + sz * 2);
    for (let x = -pw / 2; x <= pw / 2 + 0.01; x += 0.6) P(B(0.08, 0.16, 4.4), 0x9a6a3e, x, top + 2.65, pz);
    for (const sz of [-1, 1]) P(B(pw + 0.4, 0.2, 0.14), 0x8a5a32, 0, top + 2.5, pz + sz * 2);
    for (const sz of [-1, 1]) { P(B(pw * 0.7, 0.08, 0.5), 0x9a6a3e, 0, top + 0.45, pz + sz * 1.5); for (const sx of [-1, 1]) P(B(0.1, 0.42, 0.45), 0x2b2e33, sx * pw * 0.33, top + 0.21, pz + sz * 1.5); }
    L(B(0.12, 0.12, 0.12), 0xffe6b0, 0, top + 2.4, pz);
  }
  return { group, parts, glass, light, height: top + 3.5, top, lobbyH, door: { x: 0, z: d / 2 + 0.6 }, glassW: gw, bays, bx0, balconyAt, blockers, w, d, floors };
}
