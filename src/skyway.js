// skyway.js — the Skyway: an elevated people mover between a terminal and a satellite concourse, as at the big
// hub airports (a short automated shuttle on a concrete guideway, high enough for aeroplanes to taxi under).
//
//   buildSkyway({ ends: [endA, endB], z, names, stripe }) -> { group, blockers, walkables, interiors, spots, car, update, ride }
// Everything is in the airport's own frame (metres; x across the field, z along the terminal), like terminal.js.
// An end is { cx, dock }: cx = the middle of that station (x), dock = +1 if the guideway leaves toward +x, -1 toward -x.
//
// A STATION is a glass core 12 m by 26 m with two levels:
//   ground (FLOOR)      the way in under the escalator, the foot of the escalator, the lift
//   platform (PL)       the car's bay in the middle with a platform either side behind glass screens, a passage
//                       round the end of the bay, the head of the escalator, the lift
// You can see down from the platform through the escalator well and the glass.
// The two levels are INTERIOR zones (world.js addInterior), not walkables: a walkable lifts everyone under it.
// The escalator is fourteen zones each one metre higher than the last, so you walk up it and down it.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { traced } from './world.js';
import { sign, between } from './terminal.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const SKY_FLOOR = 0.3;          // ground floor (the same as the terminal's)
export const SKY_PL = 14.3;            // platform level: an airliner's tail (12.5 m) passes under the guideway
const DECK = SKY_PL - 0.85;            // top of the guideway
const TOP = 19.2;                      // station roof
const HU = 6, HV = 13;                 // half-width (x) and half-length (z) of a station
const STEPS = 14, RUN0 = -9, RUN1 = 9; // the escalator: from v = -9 at the bottom to v = +9 at the top
const CONC = 0xc4c1b9, STEEL = 0x9aa1aa, DSTEEL = 0x4a4f57, WHITE = 0xf1f0ec, TERRAZZO = 0xd8d4cc, BLACK = 0x17181b, CHROME = 0xc9ced4;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

export function buildSkyway(o) {
  const { ends, z: Z0 = 0, names, stripe = 0xc8102e } = o;
  const group = new THREE.Group();
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const parts = [], glass = [], lights = [], ceil = [];
  const blockers = traced(), walkables = traced(), interiors = traced(), spots = [];
  const block = (x, z, hw, hl, top, bot) => blockers.push({ x, z, hw, hl, top, bot });

  // ------------------------------------------------------------------ one station
  // u runs from the far wall (u = -HU) to the dock wall (u = +HU); world x = cx + dock * u. v is world z - Z0.
  function station(end, k) {
    const { cx, dock } = end;
    const X = (u) => cx + dock * u, Zv = (v) => Z0 + v;
    const box = (du, h, dv, color, u, y, v) => parts.push({ geo: B(du, h, dv), color, x: X(u), y, z: Zv(v) });
    const pane = (du, h, dv, u, y, v) => glass.push({ geo: B(Math.max(du, 0.05), h, Math.max(dv, 0.05)), color: 0xffffff, x: X(u), y, z: Zv(v) });
    const zone = (u0, u1, v0, v1, floorY, ceilY) => interiors.push({ x: X((u0 + u1) / 2), z: Zv((v0 + v1) / 2), hw: (u1 - u0) / 2, hl: (v1 - v0) / 2, floorY, ceilY });
    const wall = (u, v0, v1, top, bot, hw = 0.2) => block(X(u), Zv((v0 + v1) / 2), hw, (v1 - v0) / 2, top, bot);   // a wall along v
    const wallU = (v, u0, u1, top, bot) => block(X((u0 + u1) / 2), Zv(v), (u1 - u0) / 2, 0.2, top, bot);     // a wall along u

    // ---- structure: ground slab, platform slab (with the escalator well left out), roof, columns ----
    box(2 * HU + 0.4, 0.3, 2 * HV + 0.4, TERRAZZO, 0, 0.15, 0);
    walkables.push({ x: cx, z: Z0, hw: HU + 0.2, hl: HV + 0.2, top: SKY_FLOOR });
    const slab = (u0, u1, v0, v1) => { ceil.push({ geo: B(u1 - u0 - 0.1, 0.03, v1 - v0 - 0.1), color: 0xffffff, x: X((u0 + u1) / 2), y: SKY_PL - 0.37, z: Zv((v0 + v1) / 2) }); box(u1 - u0, 0.35, v1 - v0, CONC, (u0 + u1) / 2, SKY_PL - 0.175, (v0 + v1) / 2); box(u1 - u0 - 0.02, 0.02, v1 - v0 - 0.02, TERRAZZO, (u0 + u1) / 2, SKY_PL + 0.005, (v0 + v1) / 2); };
    slab(-HU, HU, -HV, -1.7);                           // the platform on the -v side
    slab(-4.0, HU, 1.7, HV);                            // the platform on the +v side (beside the escalator well)
    slab(-HU, -4.0, RUN1, HV);                          // the landing at the head of the escalator
    slab(-HU, -2.4, -1.7, 1.7);                         // the passage round the end of the bay
    box(HU + 2.4, 0.5, 3.4, CONC, (HU - 2.4) / 2, DECK - 0.25, 0);                                    // the floor of the car's bay (the guideway comes in on it)
    zone(-HU, HU, -HV, -1.7, SKY_PL, TOP - 0.4); zone(-4.0, HU, 1.7, HV, SKY_PL, TOP - 0.4);
    zone(-HU, -4.0, RUN1 - 0.3, HV, SKY_PL, TOP - 0.4); zone(-HU, -2.4, -1.75, 1.75, SKY_PL, TOP - 0.4);   // (zones overlap a little: two that only touch leave a crack you fall through)
    zone(-2.4, HU, -1.75, 1.75, SKY_PL, TOP - 0.4);                                                   // the bay itself: the car's floor when it is in (the screens are shut when it is not)
    box(2 * HU + 1.6, 0.5, 2 * HV + 1.6, 0xe6e4de, 0, TOP + 0.25, 0);                                 // roof
    ceil.push({ geo: B(2 * HU - 0.2, 0.03, 2 * HV - 0.2), color: 0xffffff, x: X(0), y: TOP - 0.02, z: Zv(0) });
    lights.push({ geo: B(2 * HU - 2, 0.05, 0.4), color: 0xffffff, x: X(0), y: TOP - 0.03, z: Zv(-7) });
    lights.push({ geo: B(2 * HU - 2, 0.05, 0.4), color: 0xffffff, x: X(0), y: TOP - 0.03, z: Zv(7) });
    lights.push({ geo: B(0.4, 0.05, 2 * HV - 4), color: 0xffffff, x: X(2), y: SKY_PL - 0.36, z: Zv(0) });   // under the platform slab, over the lobby
    for (const u of [-HU, HU]) for (const v of [-HV, -4.5, 4.5, HV]) parts.push({ geo: CYL(0.3, 0.3, TOP, 14), color: WHITE, x: X(u), y: TOP / 2, z: Zv(v) });

    // ---- glass walls. Far wall: the way in at the ground (v -2.5..2.5). Dock wall: the guideway's mouth at the platform ----
    const glassWall = (u, v0, v1, y0, y1) => { pane(0, y1 - y0, v1 - v0, u, (y0 + y1) / 2, (v0 + v1) / 2); for (let v = v0; v <= v1 + 0.01; v += 2.6) box(0.12, y1 - y0, 0.1, DSTEEL, u, (y0 + y1) / 2, Math.min(v, v1)); };
    const glassWallU = (v, u0, u1, y0, y1) => { pane(u1 - u0, y1 - y0, 0, (u0 + u1) / 2, (y0 + y1) / 2, v); for (let u = u0; u <= u1 + 0.01; u += 2.4) box(0.1, y1 - y0, 0.12, DSTEEL, Math.min(u, u1), (y0 + y1) / 2, v); };
    glassWall(-HU, -HV, -2.5, SKY_FLOOR, TOP); glassWall(-HU, 2.5, HV, SKY_FLOOR, TOP); glassWall(-HU, -2.5, 2.5, SKY_FLOOR + 3.0, TOP);
    box(0.22, 0.2, 5.0, DSTEEL, -HU, SKY_FLOOR + 3.0, 0);
    wall(-HU - 0.05, -HV, -2.5, TOP, undefined, 0.1); wall(-HU - 0.05, 2.5, HV, TOP, undefined, 0.1); wall(-HU - 0.05, -2.5, 2.5, TOP, SKY_FLOOR + 3.0, 0.1);
    glassWall(HU, -HV, -1.9, SKY_FLOOR, TOP); glassWall(HU, 1.9, HV, SKY_FLOOR, TOP);
    glassWall(HU, -1.9, 1.9, SKY_FLOOR, DECK - 0.5); glassWall(HU, -1.9, 1.9, SKY_PL + 3.3, TOP);
    wall(HU, -HV, -1.9, TOP); wall(HU, 1.9, HV, TOP); wall(HU, -1.9, 1.9, DECK - 0.5);
    for (const v of [-HV, HV]) { glassWallU(v, -HU, HU, SKY_FLOOR, TOP); wallU(v, -HU, HU, TOP); }
    for (const y of [SKY_FLOOR + 0.2, SKY_PL - 0.2, TOP - 0.2]) { box(0.3, 0.4, 2 * HV, DSTEEL, -HU, y, 0); box(0.3, 0.4, 2 * HV, DSTEEL, HU, y, 0); box(2 * HU, 0.4, 0.3, DSTEEL, 0, y, -HV); box(2 * HU, 0.4, 0.3, DSTEEL, 0, y, HV); }

    // ---- the bay: glass screens along both platform edges with two door gaps each, and a buffer at the end ----
    for (const s of [-1, 1]) {
      const v = s * 1.75;
      for (const [u0, u1] of [[-2.4, -0.6], [1.0, 2.6], [4.2, HU]]) { pane(u1 - u0, 2.3, 0, (u0 + u1) / 2, SKY_PL + 1.15, v); wallU(v, u0, u1, SKY_PL + 2.3, SKY_PL - 0.4); }
      box(HU + 2.4, 0.12, 0.12, CHROME, (HU - 2.4) / 2, SKY_PL + 2.36, v);
      box(HU + 2.4, 0.03, 0.5, 0xe2c21c, (HU - 2.4) / 2, SKY_PL + 0.02, s * 2.05);                    // yellow line along the platform edge
      // the door gaps are shut by the car's own doors: a gate that only opens while the car is in (see update)
      end.gates = end.gates || [];
      for (const [u0, u1] of [[-0.6, 1.0], [2.6, 4.2]]) { const b = { x: X((u0 + u1) / 2), z: Zv(v), hw: (u1 - u0) / 2, hl: 0.2, top: SKY_PL + 2.3, bot: SKY_PL - 0.4, gate: true }; blockers.push(b); end.gates.push(b); }
    }
    box(0.5, 1.0, 3.0, 0xc8102e, -2.15, SKY_PL + 0.1, 0); wallU(0, -2.5, -2.3, SKY_PL + 1.2, SKY_PL - 0.4);     // buffer stop
    block(X(-2.4), Zv(0), 0.15, 1.7, SKY_PL + 1.2, SKY_PL - 0.4);

    // ---- the escalator: fourteen steps up the far wall, glass balustrades, a dark tread, handrails ----
    const rise = (SKY_PL - SKY_FLOOR) / STEPS, run = (RUN1 - RUN0) / STEPS, eu = -5.1;
    for (let k2 = 0; k2 < STEPS; k2++) zone(-5.9, -4.2, RUN0 + k2 * run, RUN0 + (k2 + 1) * run + 0.08, SKY_FLOOR + (k2 + 1) * rise, SKY_FLOOR + (k2 + 1) * rise + 3.2);
    const eA = [X(eu), SKY_FLOOR, Zv(RUN0 - 0.4)], eB = [X(eu), SKY_PL, Zv(RUN1 - 0.2)];
    between(parts, [eA[0], eA[1] - 0.5, eA[2]], [eB[0], eB[1] - 0.5, eB[2]], 1.7, 0.9, STEEL);                 // the truss
    between(parts, [eA[0], eA[1] + 0.02, eA[2]], [eB[0], eB[1] + 0.02, eB[2]], 1.1, 0.06, 0x2b2f36);            // the treads
    for (let k2 = 0; k2 < STEPS * 3; k2++) { const t = (k2 + 0.5) / (STEPS * 3); box(1.1, 0.02, 0.05, 0xd9b13b, eu, SKY_FLOOR + 0.07 + (SKY_PL - SKY_FLOOR) * t, RUN0 - 0.4 + (RUN1 - RUN0 + 0.2) * t); }
    for (const s of [-1, 1]) {
      between(glass, [X(eu + s * 0.62), eA[1] + 0.55, eA[2]], [X(eu + s * 0.62), eB[1] + 0.55, eB[2]], 0.04, 0.95, 0xffffff);
      between(parts, [X(eu + s * 0.62), eA[1] + 1.05, eA[2]], [X(eu + s * 0.62), eB[1] + 1.05, eB[2]], 0.1, 0.08, BLACK);
    }
    // nobody walks into the side of it: a rail along its inner side (open under it where the way in passes, v -2.5..2.5)
    wall(-4.05, RUN0, -2.5, SKY_PL + 1.1, undefined, 0.1); wall(-4.05, 2.5, RUN1, SKY_PL + 1.1, undefined, 0.1); wall(-4.05, -2.5, 2.5, SKY_PL + 1.1, SKY_FLOOR + 3.0, 0.1);
    // the well in the +v platform: a glass rail round it at platform level
    pane(0, 1.1, RUN1 - 1.7, -4.0, SKY_PL + 0.55, (RUN1 + 1.7) / 2); box(0.06, 0.06, RUN1 - 1.7, CHROME, -4.0, SKY_PL + 1.12, (RUN1 + 1.7) / 2);
    pane(2.0, 1.1, 0, -5.0, SKY_PL + 0.55, 1.7); wallU(1.7, -HU, -4.0, SKY_PL + 1.1, SKY_PL - 0.4);
    sign(group, 'SKYWAY  ↑  ' + names[1 - k].toUpperCase(), '#1d2738', '#ffffff', 4.6, 0.7, X(-5.2), SKY_FLOOR + 3.3, Zv(RUN0 - 1.2), dock > 0 ? 0 : Math.PI, { lit: true });

    // ---- the lift: a glass shaft in the +v dock corner, a cab drawn at each level ----
    const lu = 4.5, lv = 11.2;
    for (const [du, dv] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) box(0.14, TOP - SKY_FLOOR, 0.14, DSTEEL, lu + du, (TOP + SKY_FLOOR) / 2, lv + dv);
    pane(2.4, TOP - SKY_FLOOR, 0, lu, (TOP + SKY_FLOOR) / 2, lv + 1.2); pane(0, TOP - SKY_FLOOR, 2.4, lu + 1.2, (TOP + SKY_FLOOR) / 2, lv); pane(0, TOP - SKY_FLOOR, 2.4, lu - 1.2, (TOP + SKY_FLOOR) / 2, lv);
    for (const y of [SKY_FLOOR, SKY_PL]) { box(2.2, 0.12, 2.2, 0x6b7078, lu, y + 0.06, lv); box(2.2, 0.1, 2.2, 0xdfe2e6, lu, y + 2.5, lv); box(0.9, 2.1, 0.06, CHROME, lu - 0.5, y + 1.1, lv - 1.2); lights.push({ geo: B(0.5, 0.12, 0.04), color: 0x3de0ff, x: X(lu), y: y + 2.3, z: Zv(lv - 1.24) }); }
    block(X(lu), Zv(lv), 1.2, 1.2, TOP);
    const liftAt = (y) => ({ x: X(lu - 0.3), z: Zv(lv - 2.1), y });
    spots.push({ x: X(lu), z: Zv(lv - 1.9), r: 1.9, level: 0, kind: 'skylift', label: '🛗 Press E — lift up to the Skyway platform', to: liftAt(SKY_PL) });
    spots.push({ x: X(lu), z: Zv(lv - 1.9), r: 1.9, level: 1, kind: 'skylift', label: '🛗 Press E — lift down to the ground floor', to: liftAt(SKY_FLOOR) });
    sign(group, 'LIFT', '#1d2738', '#3de0ff', 1.4, 0.45, X(lu), SKY_FLOOR + 2.9, Zv(lv - 1.28), Math.PI, { lit: true, px: 256 });
    sign(group, 'LIFT', '#1d2738', '#3de0ff', 1.4, 0.45, X(lu), SKY_PL + 2.9, Zv(lv - 1.28), Math.PI, { lit: true, px: 256 });

    // ---- signs on the platform and outside ----
    for (const s of [-1, 1]) sign(group, 'TO ' + names[1 - k].toUpperCase(), '#1d2738', '#ffd23b', 5.2, 0.7, X(1.8), SKY_PL + 2.9, Zv(s * 1.8), s > 0 ? 0 : Math.PI, { lit: true });
    sign(group, 'SKYWAY', '#' + stripe.toString(16).padStart(6, '0'), '#ffffff', 7, 1.3, X(-HU - 0.25), TOP - 1.6, Zv(0), dock > 0 ? -Math.PI / 2 : Math.PI / 2, { lit: true, sub: names[k] });
    sign(group, 'SKYWAY', '#' + stripe.toString(16).padStart(6, '0'), '#ffffff', 7, 1.3, X(HU + 0.25), TOP - 1.6, Zv(-7.5), dock > 0 ? Math.PI / 2 : -Math.PI / 2, { lit: true, sub: names[k] });
    // seats on the platforms
    for (const s of [-1, 1]) for (const u of [1.5, 4]) { box(1.8, 0.08, 0.5, 0x2c5f8f, u, SKY_PL + 0.46, s * 11.6); box(1.8, 0.5, 0.08, 0x2c5f8f, u, SKY_PL + 0.74, s * 11.85); box(0.08, 0.45, 0.4, DSTEEL, u - 0.8, SKY_PL + 0.23, s * 11.6); box(0.08, 0.45, 0.4, DSTEEL, u + 0.8, SKY_PL + 0.23, s * 11.6); }
    end.stopX = X(1.8);                                   // where the middle of the car stands
    end.board = [{ x: X(1.8), z: Zv(3.0) }, { x: X(1.8), z: Zv(-3.0) }];
    end.name = names[k];
    // for the crowds (terminalcrowd.js): where people step out of the lift, the foot and the head of the escalator, the ground floor
    end.crowd = { lift: { x: X(lu - 0.3), z: Zv(lv - 2.1) }, foot: { x: X(eu), z: Zv(RUN0 - 1.0) }, head: { x: X(eu), z: Zv(RUN1 - 0.2), y: SKY_PL },
      room: [Math.min(X(-HU), X(HU)), Zv(-HV), Math.max(X(-HU), X(HU)), Zv(HV)] };
  }
  ends.forEach(station);

  // ------------------------------------------------------------------ the guideway between the two dock walls
  const [E0, E1] = ends;
  const gx0 = Math.min(E0.cx + E0.dock * HU, E1.cx + E1.dock * HU), gx1 = Math.max(E0.cx + E0.dock * HU, E1.cx + E1.dock * HU);
  const gl = gx1 - gx0, gm = (gx0 + gx1) / 2;
  parts.push({ geo: B(gl, 0.5, 3.4), color: CONC, x: gm, y: DECK - 0.25, z: Z0 });                          // deck
  parts.push({ geo: B(gl, 1.5, 1.5), color: 0xb5b2aa, x: gm, y: DECK - 1.25, z: Z0 });                      // box girder under it
  for (const s of [-1, 1]) { parts.push({ geo: B(gl, 0.55, 0.22), color: CONC, x: gm, y: DECK + 0.27, z: Z0 + s * 1.6 }); parts.push({ geo: B(gl, 0.06, 0.06), color: DSTEEL, x: gm, y: DECK + 1.0, z: Z0 + s * 1.6 }); }
  for (let x = gx0 + 2; x < gx1; x += 4) for (const s of [-1, 1]) parts.push({ geo: B(0.06, 0.5, 0.06), color: DSTEEL, x, y: DECK + 0.78, z: Z0 + s * 1.6 });
  for (const s of [-1, 1]) parts.push({ geo: B(gl, 0.14, 0.5), color: 0x6b7078, x: gm, y: DECK + 0.07, z: Z0 + s * 0.9 });   // running surfaces
  parts.push({ geo: B(gl, 0.3, 0.16), color: 0x3a3d42, x: gm, y: DECK + 0.15, z: Z0 });                      // the guide rail down the middle
  const piers = o.piers || [gx0 + 6, gm, gx1 - 6];
  for (const px of piers) {
    parts.push({ geo: CYL(0.9, 1.1, DECK - 2.4, 20), color: CONC, x: px, y: (DECK - 2.4) / 2, z: Z0 });
    parts.push({ geo: B(2.2, 0.9, 3.6), color: CONC, x: px, y: DECK - 2.4, z: Z0 });
    parts.push({ geo: B(2.6, 0.5, 2.6), color: 0xa9a69e, x: px, y: 0.25, z: Z0 });
    for (const s of [-1, 1]) parts.push({ geo: B(2.7, 0.9, 0.06), color: 0xe2c21c, x: px, y: 1.1, z: Z0 + s * 1.31 });   // hazard band where aeroplanes pass
    block(px, Z0, 1.3, 1.3, DECK);
  }

  // ------------------------------------------------------------------ the car
  const car = new THREE.Group();
  {
    const cp = [], cg = [];
    const L = 8.4, W = 2.9, H = 2.75, y0 = 0;                                  // y0 = the car's floor
    cp.push({ geo: B(L, 0.25, W), color: 0x3a3d42, y: y0 - 0.13 });            // underframe
    cp.push({ geo: B(L - 0.3, 0.55, W - 0.5), color: 0x23262a, y: y0 - 0.5 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cp.push({ geo: CYL(0.42, 0.42, 0.34, 16), color: BLACK, x: sx * 2.6, y: y0 - 0.42, z: sz * 0.9, rx: Math.PI / 2 });   // rubber tyres
    cp.push({ geo: B(L, 0.85, W), color: WHITE, y: y0 + 0.43 });                // lower body
    cp.push({ geo: B(L + 0.02, 0.16, W + 0.02), color: stripe, y: y0 + 0.78 }); // the line's stripe
    cp.push({ geo: B(L, 0.4, W), color: WHITE, y: y0 + H - 0.2 });              // cant rail
    const roof = CYL(W / 2, W / 2, L, 20, 1, false, 0, Math.PI); roof.rotateZ(Math.PI / 2); roof.rotateX(-Math.PI / 2); roof.scale(1, 0.22, 1);
    cp.push({ geo: roof, color: 0xdfe2e6, y: y0 + H });
    cp.push({ geo: B(2.2, 0.3, 1.6), color: 0xb9bec5, y: y0 + H + 0.35 });     // air conditioning
    for (const sx of [-1, 1]) {                                                 // the two ends: a raked windscreen and lamps
      cp.push({ geo: B(0.12, H - 1.25, W - 0.3), color: 0x10161c, x: sx * (L / 2 + 0.02), y: y0 + 1.72 });
      for (const sz of [-1, 1]) cp.push({ geo: B(0.08, 0.16, 0.36), color: 0xfff6cc, x: sx * (L / 2 + 0.05), y: y0 + 0.5, z: sz * 1.0 });
    }
    for (const sz of [-1, 1]) {                                                 // sides: posts, glass, two pairs of doors
      for (const x of [-L / 2 + 0.1, -2.5, -0.9, 0.9, 2.5, L / 2 - 0.1]) cp.push({ geo: B(0.2, H - 1.25, 0.1), color: WHITE, x, y: y0 + 1.72, z: sz * (W / 2 - 0.05) });
      for (const [x0, x1] of [[-L / 2 + 0.2, -2.6], [-0.8, 0.8], [2.6, L / 2 - 0.2]]) cg.push({ geo: B(x1 - x0, H - 1.3, 0.04), color: 0xffffff, x: (x0 + x1) / 2, y: y0 + 1.72, z: sz * (W / 2 - 0.04) });
      for (const xd of [-1.7, 1.7]) { cg.push({ geo: B(1.5, H - 0.7, 0.04), color: 0xffffff, x: xd, y: y0 + 1.25, z: sz * (W / 2 - 0.02) }); cp.push({ geo: B(0.05, H - 0.7, 0.06), color: DSTEEL, x: xd, y: y0 + 1.25, z: sz * (W / 2 - 0.01) }); }
    }
    for (const sz of [-1, 1]) for (const x of [-3.2, 3.2]) { cp.push({ geo: B(1.6, 0.08, 0.45), color: 0x2c5f8f, x, y: y0 + 0.46, z: sz * (W / 2 - 0.35) }); cp.push({ geo: B(1.6, 0.5, 0.08), color: 0x2c5f8f, x, y: y0 + 0.74, z: sz * (W / 2 - 0.14) }); }   // seats at the ends
    for (const x of [-1.7, 0, 1.7]) cp.push({ geo: CYL(0.025, 0.025, H - 0.3, 8), color: CHROME, x, y: y0 + (H - 0.3) / 2 });   // grab poles
    const m = new THREE.Mesh(mergeParts(cp), PART_MAT); m.castShadow = true; car.add(m);
    const g = new THREE.Mesh(mergeParts(cg), GLASS_MAT); g.renderOrder = 2; g.userData.noAO = true; car.add(g);
    const lm = new THREE.Mesh(mergeParts([{ geo: B(L - 1, 0.04, 0.3), color: 0xffffff, y: y0 + H - 0.42 }]), LIGHT_MAT); car.add(lm);
    car.userData.noCull = true; m.userData.noCull = true; g.userData.noCull = true;
  }
  car.position.set(E0.stopX, SKY_PL, Z0);
  group.add(car);
  const seatMount = new THREE.Object3D(); seatMount.position.set(3.2, 0, -1.05); car.add(seatMount);     // an end seat, facing across the car

  // ------------------------------------------------------------------ merge
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; m.userData.noCull = true; group.add(m);
  const gmesh = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gmesh.renderOrder = 2; gmesh.userData.noAO = true; gmesh.userData.noCull = true; group.add(gmesh);
  group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ color: 0xc9c7c0 })));

  // ------------------------------------------------------------------ running: wait at a station, run, wait at the other
  const DWELL = 14, VMAX = 11, ACC = 1.6;
  const st = { at: 0, to: 0, phase: 'dwell', t: DWELL, v: 0 };
  const dist = Math.abs(E1.stopX - E0.stopX), dir = Math.sign(E1.stopX - E0.stopX);
  let s = 0;                                             // metres from end 0's stop
  const setGates = (endIdx, open) => { for (const e of ends) for (const b of e.gates) b.open = false; if (open) for (const b of ends[endIdx].gates) b.open = true; };
  setGates(0, true);
  function update(dt) {
    if (st.phase === 'dwell') {
      st.t -= dt;
      if (st.t <= 0) { st.phase = 'run'; st.to = 1 - st.at; st.v = 0; setGates(0, false); }
    } else {
      const goal = st.to === 1 ? dist : 0, left = Math.abs(goal - s);
      const vmax = Math.min(VMAX, Math.sqrt(2 * ACC * Math.max(left, 0.01)) + 0.25);       // brake in time for the stop
      st.v = Math.min(vmax, st.v + ACC * dt);
      s += Math.sign(goal - s) * Math.min(left, st.v * dt);
      if (Math.abs(goal - s) < 0.02) { s = goal; st.at = st.to; st.phase = 'dwell'; st.t = DWELL; st.v = 0; setGates(st.at, true); ride.justArrived = true; }   // (main.js lets a rider off when it sees this)
    }
    car.position.x = E0.stopX + dir * s;
  }
  const ride = {
    name: 'Skyway', emoji: '🚝', mounts: [seatMount], seat: { x: 0, y: 0.5, z: 0 }, camDist: 7,
    get board() { const e = ends[st.phase === 'dwell' ? st.at : st.to]; return { x: e.board[0].x, z: e.board[0].z - 2, y: SKY_PL }; },
  };
  return {
    group, blockers, walkables, interiors, spots, car, update, ride, ends,
    get state() { return { at: st.at, to: st.to, phase: st.phase, wait: Math.max(0, st.t), s }; },
    docked: (k) => st.phase === 'dwell' && st.at === k,
  };
}
