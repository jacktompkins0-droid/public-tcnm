// cota-circuitclub.js — THE CIRCUIT, TX Speedway's members' clubhouse at Turn 1 (new for 2026), the gondola that carries
// members to it from the paddock, the TURN 1 CABANAS on its lawn and the giant COWBOY HAT BAR beside it.
// Asked for by the owner on 9 Dec 2026 ("this tower for paddock members at Turn 1"), from the 2026 race preview.
//
// The real one (TX Speedway, Autosport, Sports Illustrated, BizBash, 2025-26): a four-storey, 55,000 sq ft clubhouse at the
// top of the Turn 1 hill, the Paddock Club's extension on race weekends, reached from the pit building by an aerial
// gondola over the track; a sky deck with two pools, a fitness centre, race and golf simulators, conference rooms and
// dining. Here:
//   - the clubhouse stands outside Turn 1, east of the apex, its glass front looking at the corner: 60 m long, 26 m
//     deep, four floors of 4.5 m (lobby with the members' show car · dining room and bar · race sims, golf sim and gym ·
//     members' lounge and boardroom) and the SKY DECK on the roof (two pools, loungers, parasols, a bar). A lift in the
//     core goes up a floor each time you press E. The doors open for holders of this weekend's Paddock Pass (or the
//     BONO promo), the same check as the paddock's gates (paddockpass.js).
//   - THE CIRCUIT GONDOLA: from a station inside the main F1 paddock, at its east end (cotalayout at(52, 178)), over the fence, the infield,
//     the monorail and the Turn 1 exit to a station at the clubhouse's north end. 16 cabins on a loop, 6 m/s on the line,
//     slowing through the stations; E in a station boards the cabin there, and you step out at the other end. The ropes
//     are kept 18 m over the ground (23 m over the monorail).
//   - TURN 1 CABANAS: six shaded cabanas on the clubhouse's lawn, facing the corner (the race map's "Turn 1 Cabanas").
//   - THE COWBOY HAT BAR: a 47-foot-wide cowboy hat on four posts over a round bar (soft drinks), south of the club; the
//     bar gives you a free cowboy hat to wear (the 2026 race's Tecovas hat bar gave away 100 hats a day).
// Areas taken (world x, z): clubhouse + podium x ~2765..2815, z ~-2550..-2465 (frame: CLUB below); lawn and cabanas in
// front of it, local x -34..-6; station B north of it; the gondola line from (2331, -2858) to station B (towers on the
// line, 2 m wide); hat bar around (2806, -2418), r 9.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior, heightAt } from './world.js';
import { at as A, lapNear } from './cotalayout.js';
import { sign } from './terminal.js';
import { siteXY, person, SKIN, chair } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildGondolaCabin, gondolaTowerParts, ropeGeometry, GONDOLA } from './gfx/gondola.js';
import { simLap } from './cotagames.js';
import { hasPaddockPass, passRefusal } from './paddockpass.js';
import { SHOP_ITEMS } from './shop.js';
import { TEAMS } from './cotarace.js';
import { helmetMesh } from './gfx/helmet.js';
import { MEET_BUSY } from './cotaweekend.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const RED = 0xc8102e, WHITE = 0xf2f2ef, CONC = 0xd8d6d0, DARK = 0x2b2d31, STEEL = 0x8a8f96, WOOD = 0x9a6a42;
const SMOOTH = new THREE.MeshLambertMaterial({ vertexColors: true });
const WATER = new THREE.MeshPhysicalMaterial({ color: 0x2aa7d6, transparent: true, opacity: 0.78, roughness: 0.05, metalness: 0.0, clearcoat: 1 });

// the clubhouse's frame: origin at the middle of its glass front at podium level, x runs in (away from Turn 1), z across
export const CLUB = { x: 2777, z: -2507, ry: 0.212, D: 26, W: 60, FH: 4.5, NF: 4 };
// the paddock end of the gondola: just outside the paddock's east fence
export const GONDOLA_A = (() => { const [x, z] = A(52, 178); return { x, z }; })();   // inside the main paddock's fence (a -492..86, n 42..196), its east end
// the free cowboy hat (worn like any cowboy hat: look 'cowboy')
// Kimi Antonelli's meet & greet (Friday, between Practice 1 and 2) and the signed photo it gives you
export const KIMI_MEET = { day: 1, from: 12.75, to: 13.583, code: 'ANT' };
export const KIMI_ITEM = { id: 'cota26_sig_kimi_antonelli', name: 'Signed Photo · Kimi Antonelli', emoji: '🖊️', price: 0, look: 'photo', c: 0x00a19b, a: 0xffffff, sub: 'Silver Arrow #12 · signed at The Circuit, TX Speedway', store: 'cota_autographs' };
SHOP_ITEMS[KIMI_ITEM.id] = KIMI_ITEM;
export const HAT_ITEM = { id: 'cota26_hatbar_hat', name: 'TX Speedway Hat Bar Cowboy Hat', emoji: '🤠', price: 0, look: 'cowboy', c: 0x7a5232, a: 0x2a221a, sub: 'Free from the giant hat bar at Turn 1 · wear it!', store: 'cota_prize' };
SHOP_ITEMS[HAT_ITEM.id] = HAT_ITEM;

export function buildCircuitClub(root, o = {}) {
  const group = new THREE.Group(); group.name = 'the-circuit'; root.add(group);
  const amen = [], doors = [], spin = [];
  const rng = mulberry32(2026);
  const c = Math.cos(CLUB.ry), s = Math.sin(CLUB.ry);
  const Wc = (x, z) => [CLUB.x + x * c + z * s, CLUB.z - x * s + z * c];
  // ---- the ground: the podium's top is a little over the highest ground under the building ----
  let gMax = -1e9, gMin = 1e9;
  for (let x = -6; x <= 32; x += 4) for (let z = -36; z <= 36; z += 4) { const g = heightAt(...Wc(x, z)); gMax = Math.max(gMax, g); gMin = Math.min(gMin, g); }
  const gy = gMax + 0.05;
  const S = siteXY(group, CLUB.x, gy, CLUB.z, CLUB.ry);
  const { D, W, FH, NF } = CLUB, FL = 0.3, RY = FL + NF * FH;       // floors at FL + k * FH; the sky deck at RY
  const fy = (k) => FL + k * FH;
  const walkU = (x, z, hx, hz, top) => { const [wx, wz] = S.W(x, z); addWalkable(wx, wz, CLUB.ry, hx, hz, gy + top, gy + top - 1.4); };
  const blockB = (x, z, hx, hz, top, bot) => { const [wx, wz] = S.W(x, z); return addBlocker(wx, wz, CLUB.ry, hx, hz, gy + top, bot == null ? -Infinity : gy + bot); };
  const amenL = (x, z, y, r, kind, label, use) => { const [wx, wz] = S.W(x, z); const a = { x: wx, z: wz, y: gy + y, r, kind, label, use }; amen.push(a); return a; };

  // ---- podium: a stone base from the ground up to the lobby floor, a deck round the building, steps ----
  const pod = { x0: -6, x1: 32, z0: -36, z1: 36 }, pb = gMin - gy - 0.6;
  S.box(pod.x1 - pod.x0, FL - pb, pod.z1 - pod.z0, 0xc9c3b6, (pod.x0 + pod.x1) / 2, (FL + pb) / 2, 0);
  S.floor.push({ geo: B(pod.x1 - pod.x0 - 0.2, 0.04, pod.z1 - pod.z0 - 0.2), color: 0xe2ddd2, x: (pod.x0 + pod.x1) / 2, y: FL + 0.02, z: 0 });
  S.walk((pod.x0 + pod.x1) / 2, 0, (pod.x1 - pod.x0) / 2, (pod.z1 - pod.z0) / 2, FL);
  // steps down from the front edge (to the lawn and the cabanas) and from the south edge (to the hat bar)
  const steps = (along, fixed, side, a0, a1) => {                    // along: 'z' (front edge, x fixed) or 'x' (south edge)
    const gLow = Math.min(...[a0, (a0 + a1) / 2, a1].map((a) => heightAt(...(along === 'z' ? S.W(fixed - 2, a) : S.W(a, fixed + 2))))) - gy;
    for (let k = 1, h = FL - 0.18; h > gLow + 0.05 && k < 20; k++, h -= 0.18) {
      const off = side * (k * 0.32 - 0.16), w = a1 - a0, m = (a0 + a1) / 2;
      if (along === 'z') { S.box(0.33, h - gLow + 0.3, w, 0xc9c3b6, fixed + off, (h + gLow - 0.3) / 2, m); walkU(fixed + off, m, 0.17, w / 2, h); }
      else { S.box(w, h - gLow + 0.3, 0.33, 0xc9c3b6, m, (h + gLow - 0.3) / 2, fixed + off); walkU(m, fixed + off, w / 2, 0.17, h); }
    }
  };
  steps('z', pod.x0, -1, -12, 12);
  steps('x', pod.z1, 1, 2, 18);
  // a low wall round the rest of the podium's edge where it stands high
  for (const [x, z, hx, hz] of [[pod.x0, -24, 0.15, 12], [pod.x0, 24, 0.15, 12], [pod.x1, 0, 0.15, 36], [-2, pod.z1, 4, 0.15], [25, pod.z1, 7, 0.15], [13, pod.z0, 19, 0.15]]) {
    if (!(x === 13 && z === pod.z0)) { S.box(hx * 2 + 0.01, 0.9, hz * 2 + 0.01, 0xc9c3b6, x, FL + 0.45, z); S.block(x, z, hx, hz, FL + 0.9); }
  }
  // (the north edge has the walkway to the gondola station: a wall each side of it)
  for (const [x0, x1] of [[pod.x0, 7], [14, pod.x1]]) { S.box(x1 - x0, 0.9, 0.3, 0xc9c3b6, (x0 + x1) / 2, FL + 0.45, pod.z0); S.block((x0 + x1) / 2, pod.z0, (x1 - x0) / 2, 0.15, FL + 0.9); }

  // ---- the structure: floor slabs (cantilevered terraces on the track side), glass, mullions, white fascias ----
  for (let k = 1; k <= NF; k++) {
    const y = fy(k), terr = k < NF ? 3.2 : 1.2;
    S.box(D + terr + (k === NF ? 1.2 : 0), 0.4, W + (k === NF ? 2.4 : 0.6), WHITE, (D - terr + (k === NF ? 1.2 : 0)) / 2, y - 0.2, 0);
    S.box(0.06, 0.2, W + (k === NF ? 2.4 : 0.6), RED, -terr - 0.03, y - 0.28, 0);                          // a TX Speedway red line along each slab's nose
  }
  for (let k = 0; k < NF; k++) {
    const y0 = fy(k), h = FH - 0.4;
    // the glass: the front and back full width, the two ends (doors at the ends of the lobby cut out below)
    S.glass.push({ geo: B(0.05, h, W), color: 0xffffff, x: 0, y: y0 + h / 2, z: 0 });
    S.glass.push({ geo: B(0.05, h, W), color: 0xffffff, x: D, y: y0 + h / 2, z: 0 });
    for (const sd of [-1, 1]) {
      if (k === 0) { for (const [x0, x1] of [[0, 9], [12, D]]) S.glass.push({ geo: B(x1 - x0, h, 0.05), color: 0xffffff, x: (x0 + x1) / 2, y: y0 + h / 2, z: sd * W / 2 }); S.glass.push({ geo: B(3, h - 2.9, 0.05), color: 0xffffff, x: 10.5, y: y0 + 2.9 + (h - 2.9) / 2, z: sd * W / 2 }); }
      else S.glass.push({ geo: B(D, h, 0.05), color: 0xffffff, x: D / 2, y: y0 + h / 2, z: sd * W / 2 });
    }
    // mullions every 1.5 m, a transom at 1.1 m on the upper floors
    for (let z = -W / 2; z <= W / 2 + 0.01; z += 1.5) for (const x of [0, D]) S.box(0.12, h, 0.08, 0x4a4f56, x, y0 + h / 2, z);
    for (let x = 1.5; x < D; x += 1.5) for (const sd of [-1, 1]) S.box(0.08, h, 0.12, 0x4a4f56, x, y0 + h / 2, sd * W / 2);
    // the glass rail round each terrace (floors 1 to 3) and the ceiling, lights
    if (k > 0) {
      S.glass.push({ geo: B(0.04, 1.1, W + 0.4), color: 0xffffff, x: -3.1, y: y0 + 0.55, z: 0 });
      S.box(0.09, 0.06, W + 0.5, STEEL, -3.1, y0 + 1.12, 0);
      for (const sd of [-1, 1]) { S.glass.push({ geo: B(3.2, 1.1, 0.04), color: 0xffffff, x: -1.6, y: y0 + 0.55, z: sd * (W / 2 + 0.2) }); }
    }
    S.ceil.push({ geo: B(D - 0.3, 0.04, W - 0.3), color: 0xffffff, x: D / 2, y: y0 + h - 0.02, z: 0 });
    for (let z = -W / 2 + 3; z < W / 2 - 2; z += 4) S.lights.push({ geo: B(D - 3, 0.05, 0.16), color: 0xfff6e0, x: D / 2, y: y0 + h - 0.06, z });
    // the floor finish
    S.floor.push({ geo: B(D - 0.2, 0.03, W - 0.2), color: [0xe9e4da, 0x8a6a4a, 0x55595f, 0xcfc8bb][k], x: D / 2, y: y0 + 0.015, z: 0 });
    if (k > 0) walkU(D / 2, 0, D / 2, W / 2, y0);
    { const [wx, wz] = S.W(D / 2, 0); addInterior(wx, wz, CLUB.ry, D / 2, W / 2, gy + y0, gy + y0 + h); }
  }
  // round columns along the terraces' edge (they hold the slabs up at the front)
  for (let z = -W / 2 + 0.6; z <= W / 2 - 0.5; z += 7.35) S.parts.push({ geo: CY(0.32, 0.32, RY - FL, 20), color: WHITE, x: -2.5, y: (RY + FL) / 2, z });
  for (let z = -W / 2 + 0.6; z <= W / 2 - 0.5; z += 7.35) S.block(-2.5, z, 0.35, 0.35, RY);
  // the core: the lift and the stairs, rising above the sky deck
  S.box(6, RY + 3.4 - FL, 7, CONC, 22, (RY + 3.4 + FL) / 2, 0); S.block(22, 0, 3, 3.5, RY + 3.4);
  S.box(6.4, 0.3, 7.4, WHITE, 22, RY + 3.55, 0);
  const liftFloors = [...Array(NF).keys()].map(fy).concat([RY]);
  liftFloors.forEach((y, k) => {
    S.box(0.06, 2.4, 1.7, 0x5a5f66, 18.98, y + 1.2, 0); S.box(0.04, 2.3, 0.02, 0x2b2d31, 18.94, y + 1.2, 0);      // the lift doors
    S.box(0.08, 0.12, 2.0, 0xc9a23a, 18.97, y + 2.5, 0);
    S.lights.push({ geo: B(0.03, 0.08, 0.08), color: 0xffd24a, x: 18.94, y: y + 1.2, z: 1.15 });
    const next = (k + 1) % liftFloors.length, names = ['the lobby', 'the dining room', 'the sims & gym', 'the members\' lounge', 'the Sky Deck'];
    amenL(18.1, 0, y, 1.7, 'clublift', `🛗 Press E — lift up to ${names[next]}${next === 0 ? ' (down)' : ''}`, (ctx) => {
      const [wx, wz] = S.W(17.4, 0); ctx.moveTo(wx, gy + liftFloors[next] + 0.05, wz);
      ctx.toast(`🛗 Ding! ${['Lobby', 'Floor 1 · Dining room and bar', 'Floor 2 · Race sims, golf sim and gym', 'Floor 3 · Members\' lounge and boardroom', 'The Sky Deck · two pools and the best view of Turn 1'][next]}.`, 3500);
    });
  });
  // the outer walls' blockers (a hair under the sky deck so you can walk on it); the lobby's two end doors
  blockB(0, 0, 0.2, W / 2, RY - 0.1); blockB(D, 0, 0.2, W / 2, RY - 0.1);
  for (const sd of [-1, 1]) {
    blockB(4.5, sd * W / 2, 4.5, 0.2, RY - 0.1); blockB((12 + D) / 2, sd * W / 2, (D - 12) / 2, 0.2, RY - 0.1);
    blockB(10.5, sd * W / 2, 1.5, 0.2, RY - 0.1, 2.9);              // above the door
    const blk = blockB(10.5, sd * W / 2, 1.5, 0.2, 2.9);             // the door itself (lifted while it is open)
    S.box(0.08, 2.6, 0.06, 0x4a4f56, 10.5, FL + 1.3, sd * W / 2); S.box(3, 0.14, 0.12, 0x4a4f56, 10.5, FL + 2.68, sd * W / 2);
    const door = { blk, t: 0, glass: new THREE.Mesh(B(2.96, 2.55, 0.04), new THREE.MeshPhysicalMaterial({ color: 0x9fc0d0, transparent: true, opacity: 0.4, roughness: 0.05, depthWrite: false })) };
    door.glass.position.set(10.5, FL + 1.3, sd * W / 2); S.group.add(door.glass); doors.push(door);
    const open = (ctx, why) => { door.blk.topY = -Infinity; door.t = 8; door.glass.visible = false; ctx.toast(why, 3500); };
    amenL(10.5, sd * (W / 2 + 1.6), FL, 2.0, 'clubdoor', '🔑 Press E — The Circuit · members\' entrance (Paddock Pass)', (ctx) => {
      if (hasPaddockPass(ctx.owns || (() => false))) open(ctx, '✅ Beep! Welcome to The Circuit. Walk on in.');
      else ctx.toast(passRefusal(ctx.owns || (() => false)).replace('No paddock pass, no entry.', 'The Circuit is for members and Paddock Pass holders.'), 6000);
    });
    amenL(10.5, sd * (W / 2 - 1.6), FL, 2.0, 'clubdoor', '🚪 Press E — open the door', (ctx) => open(ctx, sd > 0 ? '🚪 Out to the hat bar and the cabanas.' : '🚪 Out to the gondola.'));
  }
  // the terraces are behind glass rails: keep people off the edge (the terraces themselves are looked at, not walked on)
  // ---- the signs ----
  sign(S.group, 'THE CIRCUIT', '#17181b', '#ffffff', 16, 2.4, -1.35, RY + 2.0, 0, -Math.PI / 2, { lit: true, px: 2048 });
  S.box(0.3, 2.8, 17, 0x17181b, -1.15, RY + 2.0, 0); S.box(0.32, 0.2, 17, RED, -1.15, RY + 0.5, 0);
  sign(S.group, 'CIRCUIT OF THE AMERICAS  ·  MEMBERS\' CLUB  ·  TURN 1', '#c8102e', '#ffffff', 22, 0.7, -3.25, fy(1) - 0.45, 0, -Math.PI / 2, { lit: true, px: 2048 });
  for (const sd of [-1, 1]) sign(S.group, 'THE CIRCUIT', '#17181b', '#ffffff', 9, 1.4, 10.5, FL + 3.4, sd * (W / 2 + 0.08), sd > 0 ? 0 : Math.PI, { lit: true });

  // ---- LOBBY (floor 0): reception, the members' show car, sofas, a wall of TX Speedway history ----
  {
    const y = fy(0);
    const ring = new THREE.CylinderGeometry(3.2, 3.2, 1.1, 32, 1, true, -0.9, 1.8);
    S.parts.push({ geo: ring, color: 0xf4f2ec, x: 12, y: y + 0.55, z: 18, ry: Math.PI / 2 });
    S.parts.push({ geo: new THREE.CylinderGeometry(3.35, 3.35, 0.06, 32, 1, false, -0.9, 1.8), color: 0x17181b, x: 12, y: y + 1.12, z: 18, ry: Math.PI / 2 });
    S.block(12 + 2.9, 18, 0.6, 2.4, y + 1.2);
    person(S, { shirt: 0x17181b, pants: 0x17181b, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x17181b }, 16.0, 18, -Math.PI / 2, 0.64).root.parent.position.y = y;
    amenL(13, 18, y, 2.6, 'clubdesk', '🛎️ Press E — The Circuit reception', (ctx) => ctx.toast('🛎️ Welcome to The Circuit! Dining on 1, sims, golf and gym on 2, the members\' lounge on 3 and the Sky Deck with two pools on the roof. The lift is in the middle.', 7000));
    const cad = TEAMS.find((t) => t.name === 'Luxury American') || TEAMS[0];
    const car = buildF1Car({ base: cad.c[0], accent: cad.c[1], style: cad.style, number: 11, team: cad.name, wheels: 'fixed' });
    const [cx, cz] = S.W(9, -12); car.position.set(cx, gy + y + 0.42, cz); car.rotation.y = CLUB.ry + 0.6; group.add(car);
    S.parts.push({ geo: CY(3.4, 3.5, 0.36, 40), color: 0x17181b, x: 9, y: y + 0.18, z: -12 });
    S.lights.push({ geo: new THREE.TorusGeometry(3.42, 0.04, 6, 48), color: 0xffffff, x: 9, y: y + 0.37, z: -12, rx: Math.PI / 2 });
    S.block(9, -12, 3.4, 3.4, y + 1.2);
    amenL(9, -12, y, 5, 'clubcar', '🏎️ Press E — the members\' show car', (ctx) => ctx.toast('🏎️ Luxury American\'s 2026 car, the first American team on the grid in 40 years, parked in the lobby of The Circuit. Members get a photo with it!', 6000));
    sign(S.group, 'THE CIRCUIT  ·  MEMBERS ONLY  ·  EST. 2026', '#17181b', '#d9b13b', 6.4, 0.9, 18.96, y + 3.1, 4.5, -Math.PI / 2, { lit: true });
    for (const [x, z] of [[4, 6], [4, 22], [20, -20], [20, 22]]) sofaSet(S, x, z, y, 0x2b2d31);
    for (const [x, z] of [[1.2, -28], [1.2, 28], [24.6, -28], [24.6, 28]]) plant(S, x, z, y);
  }
  // ---- KIMI ANTONELLI MEET & GREET (the owner, 9 Dec 2026: "a special meet and greet with Kimi Antonelli at a time
  // between sessions on Friday"): in the lobby's south corner, Friday 12:45 to 1:35 PM, between Practice 1 and Practice 2.
  // A Silver Arrow backdrop, a signing table with his helmet on it, a queue. While it is on he is here (his walker in the
  // paddock is hidden: MEET_BUSY) and E gets you a signed photo and a selfie; the rest of the time the board says when.
  const kimi = (() => {
    const y = fy(0), K = KIMI_MEET, live = new THREE.Group(); live.visible = false; S.group.add(live);
    const LS = { ...S, detail: live };
    S.box(4.6, 0.2, 9.2, 0x17181b, 11.2, y + 0.1, -23); walkU(11.2, -23, 2.3, 4.6, y + 0.2);
    S.box(0.3, 3.4, 9.2, 0x0b0d10, 13.6, y + 1.9, -23); blockB(13.6, -23, 0.2, 4.6, y + 3.6, y);
    S.box(0.32, 0.12, 9.24, 0x00a19b, 13.58, y + 0.32, -23); S.box(0.32, 0.12, 9.24, 0x00a19b, 13.58, y + 3.5, -23);
    const bd = typeof document !== 'undefined' ? (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, '#0b0d10'); gr.addColorStop(1, '#1c2226'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 384);
      g.strokeStyle = '#00a19b'; g.globalAlpha = 0.25; g.lineWidth = 14; for (let k = -4; k < 14; k++) { g.beginPath(); g.moveTo(k * 90, 384); g.lineTo(k * 90 + 384, 0); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Segoe UI", Verdana, sans-serif'; g.fillText('KIMI ANTONELLI', 512, 120);
      g.fillStyle = '#00d2be'; g.font = 'bold 54px "Segoe UI", Verdana, sans-serif'; g.fillText('#12  ·  MERCEDES  ·  MEET & GREET', 512, 220);
      g.fillStyle = '#c8ccd0'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.fillText('FRIDAY 12:45 – 1:35 PM  ·  THE CIRCUIT', 512, 306);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() : null;
    if (bd) { const m = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.3), new THREE.MeshBasicMaterial({ map: bd, toneMapped: false })); m.position.set(13.44, y + 1.92, -23); m.rotation.y = -Math.PI / 2; S.group.add(m); }
    // the signing table, his helmet and a stack of photos on it; Kimi behind it in the team's kit (live only)
    S.box(0.9, 0.06, 3.2, 0xf4f4f0, 10.3, y + 0.96, -23); S.box(0.05, 0.7, 3.2, 0x00a19b, 9.87, y + 0.6, -23); blockB(10.3, -23, 0.5, 1.7, y + 1.1, y);
    const hm = helmetMesh({ r: 0.15, color: 0x101214, stripes: [0x00d2be, 0xffffff], detail: 'lo' }); { const [hx, hz] = S.W(10.2, -21.9); hm.position.set(hx, gy + y + 1.14, hz); hm.rotation.y = CLUB.ry - Math.PI / 2; hm.castShadow = true; group.add(hm); }
    for (let q = 0; q < 4; q++) S.box(0.2, 0.012, 0.28, 0xffffff, 10.15, y + 1.0 + q * 0.01, -23.6 + q * 0.03);
    const kr = person(LS, { shirt: 0x17181b, pants: 0x17181b, skin: SKIN[0], hair: 0x3a2a1c, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0x00a19b }, 11.3, -23, -Math.PI / 2, 0.66); kr.root.parent.position.y = y + 0.2 + 0.3;
    person(LS, { shirt: 0x00a19b, pants: 0x17181b, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x17181b }, 12.2, -26.4, -Math.PI * 0.6, 0.64).root.parent.position.y = y + 0.2 + 0.3;
    [[8.4, -23.2, 0], [7.4, -23.6, 1], [6.4, -23.1, 2], [5.4, -23.4, 3]].forEach(([x, z, k]) => { person(LS, { shirt: [0x00a19b, 0xc8102e, 0xc8ccd0, 0x1b3fa0][k], pants: 0x35415c, skin: SKIN[(k + 1) % 4], hair: [0x3a2a1c, 0x6b3a1e, 0x1a1a1e, 0xb8860b][k], shoes: 0x2b2b30, hatStyle: k === 1 ? 'cap' : undefined, hatColor: 0x00a19b }, x, z, Math.PI / 2, [0.62, 0.5, 0.64, 0.56][k]).root.parent.position.y = y + 0.3; });
    for (const z of [-24.6, -21.4]) for (let q = 0; q < 4; q++) { S.parts.push({ geo: CY(0.04, 0.04, 1.0, 8), color: 0xc8ccd0, x: 5.2 + q * 1.3, y: y + 0.5, z }); S.parts.push({ geo: CY(0.16, 0.18, 0.04, 14), color: 0x3a3d42, x: 5.2 + q * 1.3, y: y + 0.02, z }); }
    for (const z of [-24.6, -21.4]) S.box(3.9, 0.08, 0.03, 0x00a19b, 7.15, y + 0.9, z);
    let on = null, said = false, seq = 0;
    const wk = () => (o.weekend ? o.weekend() : null);
    const amenK = amenL(8.6, -23, y, 3.2, 'kimimeet', '⭐ Press E — Kimi Antonelli meet & greet', (ctx) => {
      const w = wk(), isOn = !!w && w.day === K.day && w.hour >= K.from && w.hour < K.to;
      if (!isOn) { const left = !w ? '' : w.day === K.day && w.hour < K.from ? ` It starts in ${Math.max(1, Math.round((K.from - w.hour) * 60))} game minutes.` : ''; ctx.toast(`⭐ Kimi Antonelli meets members here on Friday from 12:45 to 1:35 PM, between Practice 1 and Practice 2.${left}`, 6000); return; }
      const have = ctx.owns && ctx.owns(KIMI_ITEM.id);
      if (!have && ctx.give) { ctx.give(KIMI_ITEM.id); if (ctx.note) ctx.note('autograph', 1); }
      const lines = ['"Thanks for coming! Did you see my lap this morning?"', '"Austin is one of my favourite races. The fans are amazing!"', '"Turn 1 is so steep, it is like driving up a wall!"', '"Keep racing and keep smiling!"'];
      ctx.toast(`⭐ Kimi Antonelli: ${lines[seq++ % lines.length]} ${have ? '🤳 Another selfie with Kimi!' : '🖊️ He signed a photo for you (in your backpack) and took a selfie with you!'}`, 7000);
    });
    return {
      update(dt, cam) {
        const w = wk(), isOn = !!w && w.day === K.day && w.hour >= K.from && w.hour < K.to;
        if (isOn !== on) { on = isOn; live.visible = isOn; if (isOn) MEET_BUSY.add(K.code); else MEET_BUSY.delete(K.code); if (isOn) said = false; }
        if (isOn && !said && cam && Math.hypot(cam.x - CLUB.x, cam.z - CLUB.z) < 1500) { said = true; this.news = '⭐ Kimi Antonelli is at The Circuit for a meet & greet until 1:35 PM! Take the gondola from the paddock.'; }
      },
      takeNews() { const n = this.news; this.news = null; return n; },
      amen: amenK,
    };
  })();
  // ---- FLOOR 1: the dining room: round tables, the bar along the back, the kitchen pass ----
  {
    const y = fy(1);
    for (let i = 0; i < 10; i++) {
      const x = 4 + (i % 2) * 7.5, z = -24 + Math.floor(i / 2) * 9.6;
      S.parts.push({ geo: CY(0.75, 0.75, 0.05, 28), color: 0xf4f2ec, x, y: y + 0.76, z }); S.parts.push({ geo: CY(0.06, 0.25, 0.74, 14), color: DARK, x, y: y + 0.37, z });
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; chairAt(S, x + Math.sin(a) * 1.05, z + Math.cos(a) * 1.05, y, a + Math.PI); }
      S.block(x, z, 0.75, 0.75, y + 0.8);
    }
    S.box(1.0, 1.1, 18, 0x3a2a1c, 23.6, y + 0.55, 17); S.box(1.2, 0.06, 18.2, 0x17181b, 23.6, y + 1.12, 17); S.block(23.6, 17, 0.6, 9, y + 1.2);
    S.box(0.3, 2.4, 18, 0x5a4a38, 25.75, y + 1.6, 17);
    for (let z = 9; z < 26; z += 0.5) S.parts.push({ geo: CY(0.04, 0.04, 0.26, 10), color: [0x2e7d46, 0xd9b13b, 0xc8102e, 0x1b9be0][Math.floor(z * 2) % 4], x: 25.5, y: y + 1.9, z });
    sign(S.group, 'THE CIRCUIT GRILL', '#3a2a1c', '#d9b13b', 7, 0.8, 25.55, y + 3.2, 17, -Math.PI / 2, { lit: true });
    person(S, { shirt: 0xf4f2ec, pants: 0x17181b, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x17181b }, 24.6, 15, -Math.PI / 2, 0.64).root.parent.position.y = y;
    person(S, { shirt: 0x1b9be0, pants: 0x35415c, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x2b2b30 }, 4, -22.9, 0, 0.6).root.parent.position.y = y;
    person(S, { shirt: 0xd9b13b, pants: 0x2b2f38, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 11.5, -3.6, Math.PI, 0.58).root.parent.position.y = y;
    const menu = ['a Texas burger and fries', 'brisket tacos and a lemonade', 'a grilled chicken salad and an iced tea', 'mac and cheese and a strawberry milkshake', 'a big bowl of queso and chips'];
    let m = 0;
    amenL(22.6, 17, y, 2.2, 'clubbar', '🍔 Press E — order at The Circuit Grill (members eat free)', (ctx) => { ctx.toast(`🍔 Here you go: ${menu[m++ % menu.length]}. Members eat free at The Circuit!`, 5000); if (ctx.note) ctx.note('food', 1); });
  }
  // ---- FLOOR 2: four race simulators by the front glass, a golf simulator bay, the gym ----
  {
    const y = fy(2);
    for (let i = 0; i < 4; i++) {
      const z = -6 + i * 5;
      simRig(S, 2.6, z, y);
      amenL(3.2, z, y, 1.4, 'clubsim', `🏎️ Press E — race sim ${i + 1}: a flying lap of TX Speedway`, (ctx) => simLap(ctx, `The Circuit sim ${i + 1}`));
    }
    // golf: a netted bay with a screen showing a fairway, a mat and a tee
    S.box(10, 0.04, 8, 0x2e7d46, 7, y + 0.02, 24.5);
    for (const sd of [-1, 1]) S.box(10, 3.6, 0.08, 0x17181b, 7, y + 1.8, 24.5 + sd * 4);
    S.box(0.1, 3.4, 7.6, 0x17181b, 12, y + 1.8, 24.5);
    const golf = golfTex(); if (golf) { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.3), new THREE.MeshBasicMaterial({ map: golf, toneMapped: false })); const [gx, gz] = S.W(11.9, 24.5); m.position.set(gx, gy + y + 1.8, gz); m.rotation.y = CLUB.ry - Math.PI / 2; group.add(m); }
    S.box(1.6, 0.03, 1.2, 0x7fb069, 4, y + 0.05, 24.5); S.parts.push({ geo: new THREE.SphereGeometry(0.03, 10, 8), color: 0xffffff, x: 4.3, y: y + 0.09, z: 24.5 });
    const grng = mulberry32(77);
    amenL(4.2, 24.5, y, 2.2, 'clubgolf', '⛳ Press E — golf simulator: hit a drive', (ctx) => { const yd = Math.round(185 + grng() * 110), straight = grng(); ctx.toast(`⛳ Thwack! ${yd} yards${straight > 0.8 ? ', a little slice' : straight < 0.15 ? ', a little hook' : ' right down the middle'}.${yd > 280 ? ' Pro distance!' : ''}`, 4500); });
    sign(S.group, 'GOLF SIM', '#2e7d46', '#ffffff', 3, 0.5, 7, y + 3.4, 20.4, Math.PI, { lit: true });
    // the gym: treadmills and bikes facing the glass, a rack of weights
    for (let i = 0; i < 4; i++) treadmill(S, 2.4, -27 + i * 2.2, y);
    for (let i = 0; i < 4; i++) bike(S, 6.4, -27 + i * 2.2, y);
    S.box(0.6, 1.0, 4, DARK, 12, y + 0.5, -26); for (let k = 0; k < 8; k++) S.parts.push({ geo: CY(0.09, 0.09, 0.32, 14), color: 0x17181b, x: 12, y: y + 0.3 + (k % 2) * 0.45, z: -27.6 + Math.floor(k / 2) * 1.0, rx: Math.PI / 2 });
    S.block(4.4, -23.7, 2.6, 4.3, y + 1.2); S.block(12, -26, 0.3, 2, y + 1.0);
    sign(S.group, 'FITNESS', '#17181b', '#ffffff', 3, 0.5, 18.96, y + 3.2, -10, -Math.PI / 2, { lit: true });
    amenL(5, -22, y, 3, 'clubgym', '🏃 Press E — a workout in the gym', (ctx) => ctx.toast('🏃 Ten minutes on the bike with Turn 1 out of the window. Drivers train like this every day!', 4500));
  }
  // ---- FLOOR 3: the members' lounge (sofas, a trophy case) and a glass boardroom ----
  {
    const y = fy(3);
    for (const [x, z] of [[4, -2], [4, 10], [12, 4], [12, 16], [20, 18]]) sofaSet(S, x, z, y, [0x6b2a2a, 0x2b2d31, 0x3a4a6b][(x + z) % 3]);
    // the boardroom
    S.glass.push({ geo: B(10, 3.4, 0.05), color: 0xffffff, x: 7, y: y + 1.7, z: -14 }); S.glass.push({ geo: B(0.05, 3.4, 14), color: 0xffffff, x: 12, y: y + 1.7, z: -21 });
    S.block(7, -14, 5, 0.1, y + 3.5); S.block(12, -24, 0.1, 10, y + 3.5);
    S.box(1.4, 0.06, 8, 0x3a2a1c, 6, y + 0.76, -22); S.box(0.5, 0.7, 6, DARK, 6, y + 0.37, -22); S.block(6, -22, 0.8, 4.1, y + 0.8);
    for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) chairAt(S, 6 + sd * 1.25, -25 + k * 1.2, y, sd > 0 ? -Math.PI / 2 : Math.PI / 2);
    S.box(0.1, 1.6, 2.8, 0x17181b, 11.9, y + 1.9, -22);
    sign(S.group, 'BOARDROOM', '#17181b', '#ffffff', 2.6, 0.45, 7, y + 3.0, -13.9, 0, { lit: true });
    // the trophy case: a glass case with three gold trophies
    S.box(0.8, 0.9, 4, 0x17181b, 24.8, y + 0.45, 14); S.glass.push({ geo: B(0.8, 1.2, 4), color: 0xffffff, x: 24.8, y: y + 1.5, z: 14 });
    for (const dz of [-1.2, 0, 1.2]) { S.parts.push({ geo: CY(0.12, 0.2, 0.5, 18), color: 0xd9b13b, x: 24.8, y: y + 1.15, z: 14 + dz }); S.parts.push({ geo: new THREE.SphereGeometry(0.16, 16, 10), color: 0xd9b13b, x: 24.8, y: y + 1.5, z: 14 + dz }); }
    S.block(24.8, 14, 0.4, 2, y + 2.1);
    person(S, { shirt: 0x3a4a6b, pants: 0x232a3a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 3.5, 11, -Math.PI / 2, 0.64).root.parent.position.y = y;
    amenL(5, 4, y, 4, 'clublounge', '🛋️ Press E — relax in the members\' lounge', (ctx) => ctx.toast('🛋️ Comfy. From up here you can watch the cars brake for Turn 1 on the big screens and out of the window.', 5000));
  }
  // ---- THE SKY DECK: two pools, loungers, parasols, a bar under a pergola, a glass rail round the edge ----
  {
    const y = RY;
    S.floor.push({ geo: B(D + 1.6, 0.06, W + 2.2), color: 0xb08a5a, x: D / 2 - 0.2, y: y + 0.03, z: 0 });
    for (let x = 0.4; x < D + 0.4; x += 0.45) S.box(0.02, 0.012, W + 2.0, 0x8a6a42, x - 0.6, y + 0.065, 0);
    walkU(D / 2 - 0.2, 0, D / 2 + 0.8, W / 2 + 1.1, y + 0.06);
    for (const zc of [-15, 15]) {
      S.box(9, 0.55, 16, 0xf4f2ec, 7, y + 0.28, zc);                                       // the pool's coping (a raised edge)
      const water = new THREE.Mesh(B(8.2, 0.06, 15.2), WATER); const [wx, wz] = S.W(7, zc); water.position.set(wx, gy + y + 0.5, wz); water.rotation.y = CLUB.ry; group.add(water);
      S.box(8.2, 0.02, 15.2, 0x1a7fb0, 7, y + 0.3, zc);
      for (const sd of [-1, 1]) S.parts.push({ geo: new THREE.TorusGeometry(0.22, 0.03, 8, 16, Math.PI), color: 0xc8ccd0, x: 10.9, y: y + 0.7, z: zc + sd * 0.4, ry: Math.PI / 2 });   // ladder handles
      blockB(7, zc, 4.5, 8, y + 0.55, y - 0.3);   // starts at the deck, so it does not reach the lobby below
      amenL(11.8, zc, y, 2.5, 'clubpool', '🏊 Press E — swim a length of the Sky Deck pool', (ctx) => ctx.toast('🏊 Splash! A length of the pool 20 metres up, with Turn 1 right below you.', 4500));
      for (let k = 0; k < 5; k++) lounger(S, 13.2, zc - 6 + k * 3, y);
      parasol(S, 15.5, zc - 4.5, y, RED); parasol(S, 15.5, zc + 4.5, y, WHITE);
    }
    // the bar under its pergola at the back, beside the core
    S.box(1.0, 1.1, 8, 0xf4f2ec, 23.5, y + 0.55, 15); S.box(1.2, 0.06, 8.2, 0x17181b, 23.5, y + 1.12, 15); S.block(23.5, 15, 0.6, 4.1, y + 1.2);
    for (const [x, z] of [[19.5, 10.5], [19.5, 19.5], [26.2, 10.5], [26.2, 19.5]]) S.parts.push({ geo: CY(0.1, 0.1, 3.0, 12), color: WHITE, x, y: y + 1.5, z });
    for (let z = 10.2; z <= 19.8; z += 0.6) S.box(7.2, 0.12, 0.08, WOOD, 22.85, y + 3.05, z);
    for (let k = 0; k < 5; k++) { S.parts.push({ geo: CY(0.2, 0.2, 0.05, 16), color: DARK, x: 22.4, y: y + 0.78, z: 11.8 + k * 1.6 }); S.parts.push({ geo: CY(0.03, 0.03, 0.76, 8), color: STEEL, x: 22.4, y: y + 0.38, z: 11.8 + k * 1.6 }); }
    person(S, { shirt: 0xf4f2ec, pants: 0x17181b, skin: SKIN[0], hair: 0x3a2a1c, shoes: 0x17181b }, 24.6, 15, -Math.PI / 2, 0.64).root.parent.position.y = y;
    amenL(22.2, 15, y, 2.2, 'clubdeckbar', '🥤 Press E — a drink at the Sky Deck bar', (ctx) => ctx.toast('🥤 A frozen lemonade with a cherry on top. Cheers, member!', 4000));
    person(S, { shirt: 0xff8000, pants: 0x2b2f38, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 13.4, -12, -Math.PI / 2, 0.6).root.parent.position.y = y + 0.4;
    // the glass rail round the deck's edge
    const ex0 = -1.2, ex1 = D + 0.6, ez = W / 2 + 1.1;
    for (const [x, z, w, d] of [[ex0, 0, 0.05, ez * 2], [ex1, 0, 0.05, ez * 2], [(ex0 + ex1) / 2, -ez, ex1 - ex0, 0.05], [(ex0 + ex1) / 2, ez, ex1 - ex0, 0.05]]) {
      S.glass.push({ geo: B(w, 1.15, d), color: 0xffffff, x, y: y + 0.62, z }); S.box(Math.max(w, 0.08), 0.06, Math.max(d, 0.08), STEEL, x, y + 1.2, z);
      blockB(x, z, Math.max(w / 2, 0.1), Math.max(d / 2, 0.1), y + 1.3, y - 0.6);
    }
    sign(S.group, 'SKY DECK', '#17181b', '#ffffff', 4, 0.6, 18.96, y + 2.5, -4.8, -Math.PI / 2, { lit: true });
  }
  // the walkway out of the north door to the gondola station, at podium level
  { const gl = Math.min(heightAt(...Wc(10.5, -40)), heightAt(...Wc(10.5, -46))) - gy; S.box(4.4, FL - gl + 0.4, 12, 0xc9c3b6, 10.5, (FL + gl - 0.4) / 2, -42); S.floor.push({ geo: B(4.2, 0.04, 12), color: 0xe2ddd2, x: 10.5, y: FL + 0.02, z: -42 }); S.walk(10.5, -42, 2.2, 6, FL);
    for (const sd of [-1, 1]) { S.box(0.06, 1.0, 12, STEEL, 10.5 + sd * 2.15, FL + 0.5, -42); S.block(10.5 + sd * 2.15, -42, 0.1, 6, FL + 1.0); } }
  S.finish();

  // ---- TURN 1 CABANAS on the lawn in front: six shaded cabanas facing the corner ----
  const cabanaSites = [];
  for (let i = 0; i < 6; i++) {
    const zc = -25 + i * 10, xc = -27;
    const [wx, wz] = Wc(xc, zc);
    let g = -1e9; for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) g = Math.max(g, heightAt(...Wc(xc + dx, zc + dz)));
    const C = siteXY(group, wx, g + 0.02, wz, CLUB.ry);                 // open front toward the track, x runs in (away from it)
    cabana(C, i);
    cabanaSites.push(C);
    const [ax, az] = C.W(-0.2, 0);
    amen.push({ x: ax, z: az, y: g, r: 3.0, kind: 'cabana', label: '⛱️ Press E — sit in a Turn 1 cabana', use: (ctx) => { const [sx, sz] = C.W(3.4, 0); ctx.moveTo(sx, g + 0.5, sz); ctx.toast('⛱️ The Turn 1 Cabanas: shade, cold drinks and the cars braking hard right in front of you.', 5000); } });
  }
  { const [x, z] = Wc(-27, -32.5); const C = siteXY(group, x, heightAt(x, z), z, CLUB.ry + Math.PI / 2); const pole = (C2) => { for (const sd of [-1, 1]) C2.box(0.12, 2.8, 0.12, DARK, 0, 1.4, sd * 2.4); }; pole(C); C.finish(); sign(C.group, 'TURN 1 CABANAS', '#c8102e', '#ffffff', 5, 0.7, 0.08, 2.45, 0, 0, { lit: true }); sign(C.group, 'TURN 1 CABANAS', '#c8102e', '#ffffff', 5, 0.7, -0.08, 2.45, 0, Math.PI, { lit: true }); }
  for (const C of cabanaSites) C.finish();

  // ---- THE COWBOY HAT BAR ----
  const hat = buildHatBar(group, Wc(30, 68), amen);

  // ---- THE CIRCUIT GONDOLA ----
  const gond = buildGondola(group, Wc(12, -47), gy + FL, amen, o);

  const center = (() => { const [x, z] = Wc(13, 0); return { x, z }; })();
  return {
    group, amenities: amen, center, gy, deckY: gy + RY, gondola: gond, hat, frame: { W: Wc, gy, fy, RY },
    near: (px, pz) => (Math.hypot(px - center.x, pz - center.z) < 260 || Math.hypot(px - GONDOLA_A.x, pz - GONDOLA_A.z) < 80 ? amen : []),
    update(dt, cam, hour = 12) {
      for (const d of doors) if (d.t > 0) { d.t -= dt; if (d.t <= 0) { d.blk.topY = gy + 2.9; d.glass.visible = true; } }
      gond.update(dt, cam, hour);
      kimi.update(dt, cam);
    },
    takeArrived: (ride) => gond.takeArrived(ride),
    takeNews() { return gond.takeNews() || kimi.takeNews(); },
  };
}

// ---------------------------------------------------------------------------------------------------- furniture
function chairAt(S, x, z, y, face) { const n0 = S.parts.length; chair(S, x, z, face); for (let i = n0; i < S.parts.length; i++) S.parts[i].y += y; }
function sofaSet(S, x, z, y, col) {
  S.box(2.4, 0.42, 0.9, col, x, y + 0.21, z - 1.3); S.box(2.4, 0.5, 0.2, col, x, y + 0.65, z - 1.7);
  S.box(2.4, 0.42, 0.9, col, x, y + 0.21, z + 1.3); S.box(2.4, 0.5, 0.2, col, x, y + 0.65, z + 1.7);
  S.parts.push({ geo: CY(0.55, 0.55, 0.06, 24), color: 0xd8d6d0, x, y: y + 0.45, z }); S.parts.push({ geo: CY(0.1, 0.2, 0.42, 12), color: DARK, x, y: y + 0.21, z });
  S.block(x, z, 1.2, 2.2, y + 0.9);
}
function plant(S, x, z, y) { S.parts.push({ geo: CY(0.35, 0.28, 0.6, 18), color: 0x3a3d42, x, y: y + 0.3, z }); S.parts.push({ geo: new THREE.SphereGeometry(0.55, 14, 10), color: 0x3f7a3a, x, y: y + 1.05, z }); S.block(x, z, 0.35, 0.35, y + 1.5); }
function simRig(S, x, z, y) {
  S.box(1.6, 0.18, 0.7, 0x17181b, x, y + 0.09, z); S.box(0.6, 0.55, 0.6, 0xc8102e, x + 0.4, y + 0.45, z); S.box(0.15, 0.7, 0.6, 0xc8102e, x + 0.72, y + 0.75, z);   // the seat
  S.parts.push({ geo: new THREE.TorusGeometry(0.16, 0.03, 8, 20), color: 0x17181b, x: x - 0.3, y: y + 0.85, z, ry: Math.PI / 2 });                                   // the wheel
  S.box(0.06, 0.06, 0.4, 0x17181b, x - 0.2, y + 0.8, z);
  for (const [dz, a] of [[-0.75, 0.5], [0, 0], [0.75, -0.5]]) { S.parts.push({ geo: B(0.05, 0.45, 0.75), color: 0x17181b, x: x - 0.95 + Math.abs(dz) * 0.22, y: y + 1.05, z: z + dz, ry: a }); S.lights.push({ geo: B(0.01, 0.4, 0.7), color: 0x4fb3ff, x: x - 0.92 + Math.abs(dz) * 0.22, y: y + 1.05, z: z + dz, ry: a }); }
  S.block(x, z, 0.8, 0.5, y + 1.2);
}
function treadmill(S, x, z, y) { S.box(1.8, 0.2, 0.75, 0x17181b, x, y + 0.1, z); for (const sd of [-1, 1]) S.box(0.06, 1.1, 0.06, STEEL, x - 0.8, y + 0.65, z + sd * 0.34); S.box(0.1, 0.35, 0.75, 0x2b2d31, x - 0.85, y + 1.25, z); }
function bike(S, x, z, y) { S.box(1.1, 0.1, 0.3, 0x17181b, x, y + 0.05, z); S.box(0.08, 0.75, 0.08, STEEL, x + 0.3, y + 0.45, z); S.box(0.3, 0.08, 0.25, 0x17181b, x + 0.3, y + 0.85, z); S.box(0.08, 0.9, 0.08, STEEL, x - 0.35, y + 0.5, z); S.box(0.06, 0.06, 0.5, 0x17181b, x - 0.38, y + 0.98, z); S.parts.push({ geo: CY(0.22, 0.22, 0.06, 20), color: 0x5a5f66, x: x - 0.05, y: y + 0.32, z, rx: Math.PI / 2 }); }
function lounger(S, x, z, y) { S.box(1.9, 0.08, 0.7, 0xf4f2ec, x, y + 0.38, z); S.parts.push({ geo: B(0.7, 0.08, 0.7), color: 0xf4f2ec, x: x + 1.05, y: y + 0.6, z, rz: 0.6 }); S.box(1.7, 0.34, 0.6, 0x8a8f96, x, y + 0.17, z); }
function parasol(S, x, z, y, col) { S.parts.push({ geo: CY(0.04, 0.04, 2.5, 10), color: 0xd8d8d8, x, y: y + 1.25, z }); S.parts.push({ geo: new THREE.ConeGeometry(1.6, 0.5, 20, 1, true), color: col, x, y: y + 2.55, z }); S.parts.push({ geo: CY(0.25, 0.25, 0.3, 12), color: 0x5a5f66, x, y: y + 0.15, z }); S.block(x, z, 0.25, 0.25, y + 2.6); }
function golfTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 456; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#6fb3e8'); sky.addColorStop(1, '#cfe7f6'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 200);
  g.fillStyle = '#3f7a3a'; g.fillRect(0, 180, 1024, 276);
  g.fillStyle = '#5fae4c'; g.beginPath(); g.moveTo(380, 456); g.lineTo(470, 190); g.lineTo(560, 190); g.lineTo(680, 456); g.fill();
  g.fillStyle = '#2f5f2a'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(60 + k * 115 + (k % 2) * 30, 185, 40, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#e8dfb8'; g.beginPath(); g.ellipse(600, 300, 50, 16, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(512, 175, 2, 22); g.fillStyle = '#d4141e'; g.fillRect(514, 175, 12, 8);
  g.font = 'bold 28px Verdana'; g.fillStyle = '#ffffff'; g.fillText('HOLE 1 · PAR 4 · 410 YDS', 24, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a cabana (its frame: x 0 the open front facing the track... the site is turned so +x runs back from the front)
function cabana(C, i) {
  const w = 6, d = 5, col = [RED, 0x1b2a6b, WHITE][i % 3];
  C.floor.push({ geo: B(d, 0.16, w), color: 0xb08a5a, x: d / 2, y: 0.08, z: 0 });
  for (const x of [0.15, d - 0.15]) for (const sd of [-1, 1]) C.box(0.14, 2.8, 0.14, WHITE, x, 1.4 + 0.08, sd * (w / 2 - 0.15));
  // a canvas roof in two slopes, valance in the cabana's colour, curtains tied back at the front, a back curtain
  for (const sd of [-1, 1]) C.parts.push({ geo: B(d + 0.5, 0.06, w / 2 + 0.3), color: 0xf4f2ec, x: d / 2, y: 3.15, z: sd * w / 4, rx: sd * 0.32 });
  C.box(0.05, 0.4, w + 0.2, col, -0.1, 2.75, 0); for (const sd of [-1, 1]) C.box(d + 0.3, 0.4, 0.05, col, d / 2, 2.75, sd * (w / 2 + 0.05));
  C.box(0.06, 2.5, w - 0.4, 0xf4f2ec, d - 0.1, 1.4, 0);
  for (const sd of [-1, 1]) { C.parts.push({ geo: CY(0.22, 0.12, 2.5, 14), color: 0xf4f2ec, x: 0.2, y: 1.4, z: sd * (w / 2 - 0.35) }); C.box(d - 0.3, 2.5, 0.04, 0xf4f2ec, d / 2 + 0.1, 1.4, sd * (w / 2 - 0.1)); }
  // a sofa at the back, two chairs, a low table with a bucket of drinks
  C.box(0.9, 0.45, 3.6, 0x2b2d31, d - 0.8, 0.38, 0); C.box(0.22, 0.5, 3.6, 0x2b2d31, d - 0.35, 0.83, 0);
  for (const sd of [-1, 1]) { C.box(0.8, 0.42, 0.8, 0x2b2d31, 2.0, 0.37, sd * 1.9); }
  C.parts.push({ geo: CY(0.5, 0.5, 0.05, 22), color: 0xf4f2ec, x: 2.6, y: 0.58, z: 0 }); C.parts.push({ geo: CY(0.08, 0.18, 0.42, 12), color: DARK, x: 2.6, y: 0.37, z: 0 });
  C.parts.push({ geo: CY(0.2, 0.16, 0.25, 16), color: 0xc8ccd0, x: 2.6, y: 0.72, z: 0 });
  C.block(d - 0.6, 0, 0.6, 1.9, 1.1); C.block(d / 2, -w / 2 + 0.1, d / 2, 0.15, 2.9); C.block(d / 2, w / 2 - 0.1, d / 2, 0.15, 2.9);
  C.walk(d / 2, 0, d / 2, w / 2, 0.16);
}

// ---------------------------------------------------------------------------------------------------- the hat bar
function buildHatBar(root, [hx, hz], amen) {
  const g0 = heightAt(hx, hz); let gMax = g0; for (let a = 0; a < 8; a++) gMax = Math.max(gMax, heightAt(hx + Math.cos(a) * 8, hz + Math.sin(a) * 8));
  const S = siteXY(root, hx, gMax + 0.02, hz, 0.4);
  const FELT = 0x8a5a34, BAND = 0x3a2416;
  // the paving under it, a ring of posts
  S.floor.push({ geo: CY(9.5, 9.5, 0.16, 48), color: 0xd8cbb0, x: 0, y: 0.08, z: 0 });
  S.walk(0, 0, 9.2, 9.2, 0.16);
  // the hat: brim (a lathed shape, curled up at the sides) and crown (a lathed shape with a pinched top), raised on posts
  const HY = 4.6, R = 7.2;
  const brimPts = [];
  for (let k = 0; k <= 12; k++) { const r = 3.1 + (R - 3.1) * k / 12; brimPts.push(new THREE.Vector2(r, 0.25 + 0.0 * k)); }
  brimPts.push(new THREE.Vector2(R + 0.12, 0.17), new THREE.Vector2(R + 0.12, 0.05));
  for (let k = 12; k >= 0; k--) { const r = 3.1 + (R - 3.1) * k / 12; brimPts.push(new THREE.Vector2(r, 0.0)); }
  const brim = new THREE.LatheGeometry(brimPts, 64);
  { const p = brim.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), rr = Math.hypot(x, z) / R, side = Math.abs(x) / Math.max(0.01, Math.hypot(x, z)); p.setY(i, p.getY(i) + 1.9 * Math.pow(rr, 3) * Math.pow(side, 2.2) - 0.25 * Math.pow(rr, 2) * (1 - side)); p.setZ(i, z * 0.86); } brim.computeVertexNormals(); }
  const crownPts = [[3.15, 0], [3.2, 0.6], [3.15, 1.6], [3.0, 2.8], [2.8, 3.7], [2.4, 4.25], [1.6, 4.45], [0.8, 4.2], [0, 4.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const crown = new THREE.LatheGeometry(crownPts, 64);
  { const p = crown.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); const dent = y > 3.5 ? -0.55 * Math.exp(-(z * z) / 1.2) * (y - 3.5) : 0; p.setY(i, y + dent); p.setZ(i, z * 0.82); } crown.computeVertexNormals(); }
  const band = new THREE.CylinderGeometry(3.24, 3.26, 0.7, 64, 1, true); band.scale(1, 1, 0.82);
  const parts = [{ geo: brim, color: FELT, y: HY }, { geo: crown, color: FELT, y: HY + 0.2 }, { geo: band, color: BAND, y: HY + 0.65 }];
  parts.push({ geo: B(0.7, 0.5, 0.1), color: 0xc8ccd0, x: 0, y: HY + 0.65, z: 3.26 * 0.82 + 0.02 });          // the band's silver buckle
  const hatMesh = new THREE.Mesh(mergeParts(parts), SMOOTH); hatMesh.castShadow = true; S.group.add(hatMesh);
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * 4.2, z = Math.sin(a) * 4.2; S.parts.push({ geo: CY(0.22, 0.26, HY + 0.1, 16), color: 0x3a3d42, x, y: (HY + 0.1) / 2, z }); S.block(x, z, 0.3, 0.3, HY); }
  // the round bar under it: a counter ring, stools, a bartender, shelves of drinks round a middle post
  const ring = new THREE.RingGeometry(2.4, 3.4, 48); ring.rotateX(-Math.PI / 2);
  S.parts.push({ geo: new THREE.CylinderGeometry(3.4, 3.4, 1.05, 48, 1, true), color: 0x6b4a2e, y: 0.6 }); S.parts.push({ geo: new THREE.CylinderGeometry(2.4, 2.4, 1.05, 48, 1, true), color: 0x5a3f28, y: 0.6 });
  S.parts.push({ geo: ring, color: 0x17181b, y: 1.14 });
  S.parts.push({ geo: CY(0.6, 0.6, 2.6, 24), color: 0x3a2a1c, y: 1.45 });
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; S.parts.push({ geo: CY(0.05, 0.05, 0.22, 8), color: [0xd4141e, 0xf2c300, 0x1b9be0, 0x2e7d46][k % 4], x: Math.cos(a) * 0.68, y: 1.8, z: Math.sin(a) * 0.68 }); }
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + 0.1; if (k === 0) continue; const x = Math.cos(a) * 4.0, z = Math.sin(a) * 4.0; S.parts.push({ geo: CY(0.22, 0.22, 0.06, 16), color: 0x8a5a34, x, y: 0.78, z }); S.parts.push({ geo: CY(0.03, 0.05, 0.76, 8), color: 0x5a5f66, x, y: 0.38, z }); }
  // a bar-top hole to walk in: the ring's opening at angle 0 (a lifting flap: just a gap)
  const bt = person(S, { shirt: 0x8a5a34, pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30, hatStyle: 'cowboy', hatColor: 0x8a5a34 }, 0, 1.6, 0, 0.64);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; S.block(Math.cos(a) * 2.9, Math.sin(a) * 2.9, 0.5, 0.85, 1.2); }
  S.finish();
  const sTxt = 'THE HAT BAR  ·  TX Speedway';
  for (const a of [0, Math.PI]) sign(S.group, sTxt, '#3a2416', '#f4e3c0', 5.4, 0.6, Math.sin(a) * 3.43, 1.35 + 0.02, Math.cos(a) * 3.43, a, { lit: true });
  const [ax, az] = S.W(0, -4.4);
  amen.push({ x: ax, z: az, y: gMax, r: 3.2, kind: 'hatbar', label: '🤠 Press E — the Hat Bar: a lemonade and a free cowboy hat', use: (ctx) => {
    if (ctx.owns && ctx.owns(HAT_ITEM.id)) { ctx.toast('🥤 One ice-cold lemonade coming up! (You already have your free hat. Wear it with pride!)', 4500); return; }
    if (ctx.give) ctx.give(HAT_ITEM.id);
    ctx.toast('🤠 Howdy! Here\'s a lemonade and your free TX Speedway cowboy hat. Put it on from your backpack!', 6000);
  } });
  return { x: hx, z: hz, y: gMax, top: gMax + HY + 4.6 };
}

// ---------------------------------------------------------------------------------------------------- the gondola
// The loop: out from A to B on the rope at +R (R: right of the way to B), round B's bullwheel, back on -R, round A's.
const MOUTH = 22, V_LINE = 6, V_ST = 1.3, N_CAB = 16;
function buildGondola(root, [bx, bz], floorB, amen, o) {
  const group = new THREE.Group(); group.name = 'circuit-gondola'; root.add(group);
  const Ax = GONDOLA_A.x, Az = GONDOLA_A.z;
  const dx = bx - Ax, dz = bz - Az, L = Math.hypot(dx, dz), D = [dx / L, dz / L], R = [D[1], -D[0]];
  const yaw = Math.atan2(D[0], D[1]), G = GONDOLA.GAUGE, r = G / 2, HANG = GONDOLA.HANG;
  const P = (u, side = 0) => [Ax + D[0] * u + R[0] * side, Az + D[1] * u + R[1] * side];
  // station A's floor: over the highest ground under it
  let gA = -1e9; for (let u = -6; u <= MOUTH + 4; u += 3) for (const sd of [-7, 0, 7]) gA = Math.max(gA, heightAt(...P(u, sd)));
  const floorA = gA + 0.3;
  const ropeA = floorA + HANG + 0.15, ropeB = floorB + HANG + 0.15;
  // the monorail crosses the line (cotamonorail.js: from cotalayout at(505, -143) straight along +n): ropes 23 m over it there
  const [mx, mz] = A(505, -143), MD = [0.6144, -0.789];
  const nearMono = (x, z) => Math.abs((x - mx) * MD[1] - (z - mz) * MD[0]) < 30;
  // the rope's height: towers set so the cabins' floors stay 18 m over the ground (23 over the monorail) between them
  const N = Math.ceil(L / 2) + 1, need = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = Math.min(L, i * 2); let gmax = -1e9; for (const sd of [-r - 1.2, 0, r + 1.2]) gmax = Math.max(gmax, heightAt(...P(u, sd)));
    const [x, z] = P(u), dEnd = Math.min(u, L - u) - MOUTH; const clear = Math.min(nearMono(x, z) ? 23 : 18, Math.max(0, dEnd) * 0.45);   // (rising out of each station at about 24°)
    need[i] = gmax + clear + HANG + 0.15;
  }
  const n = Math.max(2, Math.ceil((L - 2 * (MOUTH + 40)) / 115) + 1);
  const towerU = [...Array(n).keys()].map((k) => MOUTH + 40 + (L - 2 * (MOUTH + 40)) * k / (n - 1));
  const knots = [[0, ropeA], [MOUTH, ropeA], ...towerU.map((u) => [u, need[Math.round(u / 2)] + 1]), [L - MOUTH, ropeB], [L, ropeB]];
  const ropeAt = (u) => { for (let k = 1; k < knots.length; k++) if (u <= knots[k][0]) { const [u0, y0] = knots[k - 1], [u1, y1] = knots[k]; return y0 + (y1 - y0) * (u - u0) / ((u1 - u0) || 1); } return ropeB; };
  for (let it = 0; it < 40; it++) {                                 // raise towers until every span clears
    let moved = false;
    for (let i = 0; i < N; i++) { const u = i * 2; if (u <= MOUTH + 2 || u >= L - MOUTH - 2) continue; const def = need[i] - ropeAt(u); if (def > 0.01) {
      let k = 1; while (k < knots.length - 1 && knots[k][0] < u) k++;
      const t = (u - knots[k - 1][0]) / ((knots[k][0] - knots[k - 1][0]) || 1), mv0 = k - 1 > 1 && k - 1 < knots.length - 2, mv1 = k > 1 && k < knots.length - 2;
      if (mv0 && mv1) { knots[k - 1][1] += def + 0.1; knots[k][1] += def + 0.1; }      // (both towers up: the whole span rises by def)
      else if (mv1) knots[k][1] += (def + 0.1) / Math.max(0.15, t);                     // (one end is a station: only the tower moves)
      else if (mv0) knots[k - 1][1] += (def + 0.1) / Math.max(0.15, 1 - t);
      moved = true; } }
    if (!moved) break;
  }
  // the towers
  const tParts = [];
  for (let k = 2; k < knots.length - 2; k++) {
    const [u, ry] = knots[k], [x, z] = P(u), gg = heightAt(x, z), h = ry - gg - 0.15;
    const tp = gondolaTowerParts(h, G, { band: 0x1b3fa0, cap: 0xc8102e });
    for (const p of tp) { const v = new THREE.Vector3(p.x || 0, p.y || 0, p.z || 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); tParts.push({ ...p, x: x + v.x, y: gg + v.y, z: z + v.z, ry: (p.ry || 0) + yaw }); }
    addBlocker(x, z, yaw, 1.6, 1.6, gg + h);
  }
  // (rx/rz of a part are applied before ry in mergeParts' Euler order XYZ... a tower's wheel axles are turned in rz only, about the tower's own axis: fine after the yaw)
  const tMesh = new THREE.Mesh(mergeParts(tParts), PART_MAT); tMesh.castShadow = true; group.add(tMesh);
  // the ropes
  const ropePts = (side) => knots.map(([u, y]) => { const [x, z] = P(u, side); return new THREE.Vector3(x, y, z); });
  const ropeMat = new THREE.MeshLambertMaterial({ color: 0x2b2d31 });
  for (const sd of [r, -r]) group.add(new THREE.Mesh(ropeGeometry(ropePts(sd), 0.035), ropeMat));
  // the stations (A at the paddock, B at the club): floor, a curved glass-and-steel roof on columns, the bullwheel
  const stations = [station(group, 0, floorA, 'A'), station(group, L, floorB, 'B')];
  function station(g0, uEnd, fl, k) {
    const dir = k === 'A' ? 1 : -1, ua = uEnd - dir * 6, ub = uEnd + dir * (MOUTH + 2);   // from behind the bullwheel to the mouth
    const um = (ua + ub) / 2, len = Math.abs(ub - ua), [cx, cz] = P(um);
    const S = siteXY(g0, cx, fl, cz, yaw - Math.PI / 2);              // its x runs along the line (toward B), z across (+z is the -R side)
    // ground under: a plinth to the floor, a platform round the loop
    let gmin = 1e9; for (const t of [-0.5, 0, 0.5]) for (const sd of [-8, 8]) gmin = Math.min(gmin, heightAt(...P(um + t * len, sd)));
    S.box(len, fl - gmin + 0.6, 16, 0xc9c3b6, 0, (gmin - fl - 0.6) / 2, 0);
    S.floor.push({ geo: B(len - 0.2, 0.04, 15.8), color: 0xd8d6d0, x: 0, y: 0.02, z: 0 });
    S.walk(0, 0, len / 2, 8, 0);
    // the cabins hang outside the two ropes: the boarding platforms are the strips outside them; yellow stand-back lines,
    // a blue edge strip, the island between the ropes (a low red-and-white rail round it)
    for (const sd of [-1, 1]) { S.box(len - 4, 0.012, 0.16, 0xf2c300, dir * 1, 0.03, sd * (r + 2.1)); S.box(len - 4, 0.014, 0.3, 0x1b3fa0, dir * 1, 0.03, sd * (r + 1.75)); }
    S.box(len - 8, 0.9, 0.08, 0xc8102e, dir * 2, 0.45, 0); for (let x = -len / 2 + 5; x < len / 2 - 3; x += 3) S.box(0.06, 0.95, 0.06, 0xffffff, x, 0.47, 0);
    S.block(dir * 2, 0, (len - 8) / 2, r - 0.9, 1.0);
    // the roof: a shallow white barrel on eight columns, a red fascia with a blue and a white line along both sides
    const roof = new THREE.CylinderGeometry(9, 9, len, 32, 1, true, -0.95, 1.9); roof.rotateZ(Math.PI / 2); roof.rotateX(-Math.PI / 2);
    S.parts.push({ geo: roof, color: 0xf4f4f0, x: 0, y: 6.4 - 9 * Math.cos(0.95), z: 0 });
    for (const sd of [-1, 1]) { S.box(len + 0.4, 0.7, 0.2, 0xc8102e, 0, 6.15, sd * 7.45); S.box(len + 0.42, 0.12, 0.22, 0x1b3fa0, 0, 5.82, sd * 7.45); S.box(len + 0.42, 0.06, 0.22, 0xffffff, 0, 6.5, sd * 7.45); }
    for (const t of [-0.45, -0.15, 0.15, 0.45]) for (const sd of [-1, 1]) { S.parts.push({ geo: CY(0.18, 0.18, 6.0, 14), color: 0x1b3fa0, x: t * len, y: 3.0, z: sd * 7.4 }); S.block(t * len, sd * 7.4, 0.25, 0.25, 6.4); }
    for (let x = -len / 2 + 3; x < len / 2 - 1; x += 4) for (const sd of [-1, 1]) S.lights.push({ geo: B(2.4, 0.05, 0.22), color: 0xfff4dc, x, y: 5.55, z: sd * (r + 2.6) });
    // glass walls along both sides (open by the gate on the +z side), the gate: three pass readers with turnstiles, a queue
    const gx = dir * 3, gw = 7;
    for (const sd of [-1, 1]) for (const [x0, x1] of sd > 0 ? [[-len / 2 + 0.5, gx - gw / 2], [gx + gw / 2, len / 2 - 0.5]] : [[-len / 2 + 0.5, len / 2 - 0.5]]) {
      const w = x1 - x0, xm = (x0 + x1) / 2; if (w < 0.5) continue;
      S.glass.push({ geo: B(w, 2.6, 0.04), color: 0xffffff, x: xm, y: 1.35, z: sd * 7.7 });
      S.box(w, 0.08, 0.1, 0x3a3d42, xm, 2.66, sd * 7.7); S.box(w, 0.12, 0.12, 0x3a3d42, xm, 0.06, sd * 7.7);
      S.block(xm, sd * 7.7, w / 2, 0.1, 2.7);
    }
    for (let q = 0; q < 4; q++) {                                    // the turnstile row: posts with a reader and a green light, arms between
      const x = gx - gw / 2 + 0.25 + q * (gw - 0.5) / 3;
      S.box(0.3, 1.05, 0.5, 0x3a3d42, x, 0.52, 5.4); S.box(0.24, 0.04, 0.3, 0x17181b, x, 1.06, 5.4); S.lights.push({ geo: B(0.1, 0.06, 0.1), color: 0x35e06a, x, y: 1.1, z: 5.25 });
      if (q < 3) S.parts.push({ geo: CY(0.025, 0.025, (gw - 0.5) / 3 - 0.34, 8), color: 0xc8ccd0, x: x + (gw - 0.5) / 6, y: 0.9, z: 5.4, rz: Math.PI / 2 });
    }
    for (const q of [-1, 0, 1]) { const x = gx + q * (gw / 2 - 0.6); for (const z of [5.9, 7.4]) { S.parts.push({ geo: CY(0.04, 0.04, 1.0, 8), color: 0xc8ccd0, x, y: 0.5, z }); S.parts.push({ geo: CY(0.16, 0.18, 0.04, 14), color: 0x3a3d42, x, y: 0.02, z }); } S.box(0.03, 0.08, 1.5, 0x1b3fa0, x, 0.9, 6.65); }   // two queue lanes up to the gate
    person(S, { shirt: 0xc8102e, pants: 0x1b3fa0, skin: SKIN[(k === 'A' ? 1 : 2)], hair: 0x3a2a1c, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0x1b3fa0 }, gx + dir * (gw / 2 + 1.2), 4.4, k === 'A' ? -Math.PI * 0.75 : -Math.PI * 0.25, 0.64);
    person(S, { shirt: 0xc8102e, pants: 0x1b3fa0, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0xc8102e }, -dir * (len / 2 - 8), -(r + 3.0), Math.PI / 2 * dir, 0.64);
    // the bullwheel (a big flat wheel the rope goes round) and its drive house, overhead at the far end
    const bwX = (uEnd - um) * 1;
    S.parts.push({ geo: new THREE.TorusGeometry(r, 0.12, 10, 40), color: 0x5a5f66, x: bwX, y: HANG + 0.3, z: 0, rx: Math.PI / 2 });
    S.parts.push({ geo: CY(0.6, 0.6, 0.5, 20), color: 0x3a3d42, x: bwX, y: HANG + 0.55, z: 0 });
    S.box(4.2, 1.8, 4.2, 0xc8102e, bwX - dir * 0.5, HANG + 1.8, 0); S.box(4.25, 0.18, 4.25, 0x1b3fa0, bwX - dir * 0.5, HANG + 2.2, 0); S.box(4.26, 0.08, 4.26, 0xffffff, bwX - dir * 0.5, HANG + 2.38, 0);
    for (let q = 0; q < 3; q++) S.parts.push({ geo: B(r * 2 - 0.4, 0.08, 0.1), color: 0x5a5f66, x: bwX, y: HANG + 0.3, z: 0, ry: q * Math.PI / 3 });
    // the haul rope's track through the station (a steel rail the cabins' grips run on), both sides
    for (const sd of [-1, 1]) S.box(len - 6, 0.2, 0.2, 0x5a5f66, dir * 3, HANG + 0.35, sd * r);
    const roofY = 6.8;
    S.finish();
    sign(S.group, 'THE CIRCUIT GONDOLA', '#c8102e', '#ffffff', 8, 0.62, gx, 6.15, 7.57, 0, { lit: true });
    sign(S.group, 'THE CIRCUIT GONDOLA', '#c8102e', '#ffffff', 8, 0.62, 0, 6.15, -7.57, Math.PI, { lit: true });
    sign(S.group, k === 'A' ? 'TO THE CIRCUIT  ·  TURN 1  ·  MEMBERS & PADDOCK PASS' : 'TO THE PADDOCK', '#1b3fa0', '#ffffff', 6.4, 0.5, gx, 2.95, 7.62, 0, { lit: true });
    // the departures board over the gate (redrawn every two seconds when you are near)
    let board = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(gx, 4.3, 6.5); S.group.add(m);
      const back = new THREE.Mesh(B(3.35, 0.95, 0.1), PART_MAT); back.position.set(gx, 4.3, 6.44); S.group.add(back);
      board = { c, tex, last: '' };
    }
    const [px, pz] = P(uEnd + dir * (MOUTH - 6), -(r + 3.2));
    const [gwx, gwz] = S.W(gx, 6.2);
    return { k, uEnd, fl, exit: { x: px, z: pz, y: fl }, mid: P(uEnd + dir * 10), gate: { x: gwx, z: gwz }, board };
  }
  function drawBoard(st, secs, to) {
    const b = st.board; if (!b) return;
    const txt = secs <= 1 ? 'BOARDING NOW' : 'NEXT CABIN  ' + Math.floor(secs / 60) + ':' + String(Math.round(secs % 60)).padStart(2, '0');
    if (txt === b.last) return; b.last = txt;
    const g = b.c.getContext('2d'); g.fillStyle = '#0d1020'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, 512, 10); g.fillStyle = '#1b3fa0'; g.fillRect(0, 118, 512, 10);
    g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText('🚡 TO ' + to, 18, 40);
    g.fillStyle = secs <= 1 ? '#35e06a' : '#ffd23b'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.fillText(txt, 18, 88);
    b.tex.needsUpdate = true;
  }
  // the cabins
  const PER = 2 * L + 2 * Math.PI * r;
  const cabins = [];
  for (let i = 0; i < N_CAB; i++) {
    const cb = buildGondolaCabin({ body: 0xc8102e, accent: 0xffffff, stripe: 0x1b3fa0, seats: 0x1b3fa0, number: i + 1 });   // (red, blue and white: the owner's colours, 9 Dec 2026)
    cb.group.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; m.userData.noCull = true; m.__noCull = true; } });
    group.add(cb.group);
    cabins.push({ ...cb, p: (i / N_CAB) * PER, x: 0, z: 0, y: 0, u: 0, v: V_LINE, roll: 0, rollV: 0, pitch: 0, pitchV: 0, door: 0, ph: i * 1.7 });
  }
  // where a cabin is on the loop, and how fast it goes there
  function loop(p, out) {
    p = ((p % PER) + PER) % PER;
    if (p < L) { const [x, z] = P(p, r); out.x = x; out.z = z; out.yaw = yaw; out.u = p; out.leg = 0; }
    else if (p < L + Math.PI * r) { const a = (p - L) / r; const [cx, cz] = P(L); out.x = cx + R[0] * r * Math.cos(a) + D[0] * r * Math.sin(a); out.z = cz + R[1] * r * Math.cos(a) + D[1] * r * Math.sin(a); out.yaw = yaw - a; out.u = L + r * Math.sin(a); out.leg = 1; }
    else if (p < 2 * L + Math.PI * r) { const u = L - (p - L - Math.PI * r); const [x, z] = P(u, -r); out.x = x; out.z = z; out.yaw = yaw + Math.PI; out.u = u; out.leg = 2; }
    else { const a = (p - 2 * L - Math.PI * r) / r; out.x = Ax - R[0] * r * Math.cos(a) - D[0] * r * Math.sin(a); out.z = Az - R[1] * r * Math.cos(a) - D[1] * r * Math.sin(a); out.yaw = yaw + Math.PI - a; out.u = -r * Math.sin(a); out.leg = 3; }
    out.y = ropeAt(Math.max(0, Math.min(L, out.u)));
    return out;
  }
  const speedAt = (u) => { const d = Math.min(Math.abs(u), Math.abs(L - u)); return d < MOUTH - 8 ? V_ST : d < MOUTH + 4 ? V_ST + (V_LINE - V_ST) * (d - (MOUTH - 8)) / 12 : V_LINE; };
  const _o = {};
  let riding = null, near = true;
  const ride = { name: 'The Circuit Gondola', emoji: '🚡', mounts: [], seat: { x: 0, y: 0, z: 0 }, board: { x: 0, z: 0, y: 0 }, camDist: 12, eye: null };
  function place(cb) { loop(cb.p, _o); cb.group.position.set(_o.x, _o.y, _o.z); cb.swing.rotation.set(cb.pitch, _o.yaw, cb.roll); cb.u = _o.u; cb.leg = _o.leg; }
  cabins.forEach(place);
  const inStation = (cb, st) => (st.k === 'A' ? cb.u < MOUTH - 6 : cb.u > L - MOUTH + 6);
  const timeTo = (st) => {                                          // seconds until a cabin is in station st (rough: the nearest one behind it)
    let best = Infinity;
    for (const cb of cabins) { let p = cb.p, t = 0; for (let k = 0; k < 400 && t < best; k++) { loop(p, _o); const tmp = { u: _o.u }; if (st.k === 'A' ? tmp.u < MOUTH - 6 : tmp.u > L - MOUTH + 6) { best = Math.min(best, t); break; } const v = speedAt(_o.u); p += v * 1; t += 1; } }
    return best;
  };
  for (const st of stations) {
    const [mx2, mz2] = st.mid;
    amen.push({ x: mx2, z: mz2, y: st.fl, r: 9, kind: 'gondola', get label() { return st.k === 'A' ? '🚡 Press E — ride The Circuit Gondola to the clubhouse at Turn 1 (Paddock Pass)' : '🚡 Press E — ride the gondola back to the paddock'; },
      use(ctx) {
        if (st.k === 'A' && !hasPaddockPass(ctx.owns || (() => false))) { ctx.toast('⛔ The Circuit Gondola is for members and holders of this weekend\'s Paddock Pass. Order one in the 📦 Orders app and pick it up at the Four Seasons mail room.', 6000); return; }
        let best = null, bd = 1e9; for (const cb of cabins) if (inStation(cb, st)) { const d = Math.hypot(cb.group.position.x - mx2, cb.group.position.z - mz2); if (d < bd) { bd = d; best = cb; } }
        if (!best) { ctx.toast(`🚡 The next cabin comes round in about ${Math.max(1, Math.round(timeTo(st)))} s.`, 3000); return; }
        const to = stations[st.k === 'A' ? 1 : 0];
        ride.mounts = [best.swing]; ride.seat = best.seat; ride.eye = best.eye; ride.board.x = to.exit.x; ride.board.z = to.exit.z; ride.board.y = to.fl + 0.05;
        riding = { cb: best, to, left: false, said: new Set(), lastU: best.u };
        ctx.boardRide(ride);
        ctx.toast(`🚡 Cabin ${cabins.indexOf(best) + 1}: ` + (st.k === 'A' ? 'off to The Circuit at Turn 1! Look round with the mouse; E hops off.' : 'back down to the paddock. Look round with the mouse; E hops off.'), 6000);
      } });
  }
  // what you fly over (said once on the way, in the direction you are going): the paddock fence, each crossing of the
  // track (named by where on the lap it is), the monorail, the highest point, the way in to each station
  let clock = 0, wasNight = null, news = null, boardT = 0;
  const towerUs = knots.slice(2, -2).map(([u]) => u);
  const milestones = [];
  const say = (u, dir, text) => milestones.push({ u, dir, text });
  { const [fx, fz] = A(86, 178); const uf = (fx - Ax) * D[0] + (fz - Az) * D[1];
    if (uf > 0 && uf < L) { say(uf, 1, '🚡 Over the paddock fence. Below you: the team motorhomes and the garages.'); say(uf, -1, '🚡 Down over the fence into the F1 paddock. Nearly there!'); } }
  { let inT = false, u0 = 0;
    for (let u = MOUTH; u <= L - MOUTH; u += 2) {
      const [x, z] = P(u), q = lapNear(x, z), on = !!q && Math.abs(q.lat) < 8;
      if (on && !inT) { inT = true; u0 = u; }
      if (!on && inT) { inT = false; const um2 = (u0 + u) / 2, [mx2, mz2] = P(um2), q2 = lapNear(mx2, mz2), sl = q2 ? q2.s : 0;
        const name = sl < 260 || sl > 9600 ? 'the main straight' : sl < 950 ? 'Turn 1' : 'the track';
        const h = Math.round(ropeAt(um2) - HANG - heightAt(mx2, mz2));
        say(um2 - 10, 1, `🏁 Right over ${name}, ${h} m up! Look down: that is the racing line.`); say(um2 + 10, -1, `🏁 Over ${name} again, ${h} m up. Wave to the cars!`); }
    } }
  { let best = -1, bu = 0; for (let u = MOUTH; u < L - MOUTH; u += 2) { const [x, z] = P(u); if (nearMono(x, z)) { const [x2, z2] = A(505, -143); const d = Math.abs((x - x2) * MD[1] - (z - z2) * MD[0]); if (best < 0 || d < best) { best = d; bu = u; } } }
    if (best >= 0) { say(bu, 1, '🚝 Over the TX Speedway Express monorail, 23 m up!'); say(bu, -1, '🚝 Over the monorail. Can you see a train?'); } }
  { let hi = 0, hu = L / 2; for (let u = MOUTH + 10; u < L - MOUTH - 10; u += 4) { const [x, z] = P(u), h = ropeAt(u) - HANG - heightAt(x, z); if (h > hi) { hi = h; hu = u; } }
    say(hu, 1, `⛰️ ${Math.round(hi)} m up: the highest point. The Austin skyline is out to the west!`); say(hu, -1, `⛰️ ${Math.round(hi)} m up. Look back at The Circuit's Sky Deck pools!`); }
  say(L - MOUTH - 25, 1, '🏢 Arriving at The Circuit. The doors open on the platform: E to step off.');
  say(MOUTH + 4, -1, '🏎️ Arriving in the F1 paddock. The doors open on the platform: E to step off.');
  milestones.sort((a, b) => a.u - b.u);
  return {
    milestones,
    cabins, stations, L, ride, knots, ropeAt, need, towers: knots.slice(2, -2).map(([u, y]) => ({ u, y, xz: P(u) })),
    update(dt, cam, hour = 12) {
      if (cam) near = Math.min(Math.hypot(cam.x - Ax, cam.z - Az), Math.hypot(cam.x - bx, cam.z - bz), Math.hypot(cam.x - (Ax + bx) / 2, cam.z - (Az + bz) / 2)) < 1500;
      group.visible = near || !!riding;
      if (!near && !riding) return;
      const step = Math.min(dt, 0.25); clock += step;
      const night = hour >= 19 || hour < 7;
      if (night !== wasNight) { wasNight = night; for (const cb of cabins) cb.setNight(night); }
      for (const cb of cabins) {
        loop(cb.p, _o); const v = speedAt(_o.u), acc = (v - cb.v) / Math.max(step, 1e-3); cb.v = v;
        cb.p = (cb.p + v * step) % PER;
        // the sway: the cabin swings under its grip, a spring with a little damping; leaning back as it speeds up out of a
        // station, forward as it slows, a bump going over each tower's wheels, the wind side to side
        const onLine = cb.leg === 0 || cb.leg === 2;
        if (onLine) for (const tu of towerUs) if (Math.abs(cb.u - tu) < v * step * 0.6 + 0.01) cb.pitchV += 0.09 * (cb.leg === 0 ? 1 : -1);
        const wind = onLine && v > 3 ? 0.035 * Math.sin(clock * 0.6 + cb.ph) + 0.015 * Math.sin(clock * 1.9 + cb.ph * 2) : 0;
        const pT = Math.max(-0.12, Math.min(0.12, -acc * 0.05));
        cb.pitchV += ((pT - cb.pitch) * 3.2 - cb.pitchV * 0.9) * step; cb.pitch += cb.pitchV * step;
        cb.rollV += ((wind - cb.roll) * 3.0 - cb.rollV * 0.8) * step; cb.roll += cb.rollV * step;
        place(cb);
        // the doors open in the stations, where the cabins creep along the platform
        const dEnd = Math.min(Math.abs(cb.u), Math.abs(L - cb.u)), want = dEnd < MOUTH - 9 ? 1 : 0;
        cb.door += Math.max(-step * 0.8, Math.min(step * 0.8, want - cb.door)); cb.setDoors(cb.door);
      }
      if (riding) {
        const cb = riding.cb, u = cb.u;
        if (!riding.left && ((riding.to.k === 'B' && u > MOUTH && u < L - MOUTH) || (riding.to.k === 'A' && u < L - MOUTH && u > MOUTH))) riding.left = true;
        const goDir = cb.leg === 0 ? 1 : cb.leg === 2 ? -1 : 0;
        if (goDir) for (const m of milestones) if (m.dir === goDir && !riding.said.has(m) && (u - m.u) * goDir >= 0 && (riding.lastU - m.u) * goDir < 0) { riding.said.add(m); news = m.text; }
        riding.lastU = u;
      }
      // the departures boards
      boardT -= step;
      if (boardT <= 0 && cam) { boardT = 2; for (const st of stations) if (st.board && Math.hypot(cam.x - st.gate.x, cam.z - st.gate.z) < 160) drawBoard(st, timeTo(st), st.k === 'A' ? 'THE CIRCUIT · TURN 1' : 'THE PADDOCK'); }
    },
    takeNews() { const n = news; news = null; return n; },
    takeArrived(r0) {
      if (r0 !== ride || !riding || !riding.left) return false;
      if (inStation(riding.cb, riding.to)) { riding = null; return true; }
      return false;
    },
  };
}
