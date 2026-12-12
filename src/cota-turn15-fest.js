// cota-turn15-fest.js — the TURN 15 FAN FEST: the end of the Turn 15 Fan Village past Duracell x Blue Team.
//
// Asked 9 Dec 2026 (Michael): a fan zone by the Duracell hat area with the things the real TX Speedway fan zone has, and a
// Hot Wheels and F1 pop-up as one of them. The real US Grand Prix fan zone (formula1.com's "what's on" guides, Event
// Marketer's 2025 activations list) has: brand pop-ups you can play in, official merch, a fan stage with driver Q&As
// and DJs between sessions, Texas BBQ and taco trucks, photo spots with full-size cars and the trophy, and hydration
// and cooling stations. The game already has the sims, the pit stop challenge, Brick Blocks, the team stores, posters and cards
// (cotafans.js, cotapark.js, cotatrackside.js, cota-sponsor-zones.js), so this adds what it did not have:
//
//   HOT WHEELS × F1 POP-UP   a store of 1:64 F1 cars on their cards (every team) and track sets; out front the MEGA
//                            LOOP, a giant orange two-lane track with a launcher, a ramp and a loop: press E and race
//                            your car against another team's; and a life-size F1 car "in its box" to have a photo with
//   FOOD TRUCK PARK          four trucks (BBQ, tacos, kolaches, sno-cones) with picnic tables under shade sails
//   TROPHY PHOTO SPOT        the race winner's trophy, giant, in front of a backdrop
//   COOL ZONE                free water refills, misting fans and shade
//   PIRELLI TYRE DISPLAY     the five compounds (soft, medium, hard, inter, wet) on stands and a giant 3 m tyre (Michael, 9 Dec)
//   F2 AND F4 SIT-IN         two parked cars you climb into for the driver's view (Michael, 9 Dec)
//   C O _ A LETTERS          human-size letters with the T missing: stand in the gap, press E, T pose, auto photo (Michael, 9 Dec)
//   FAN FEST STAGE           a stage with a big screen: DJs, pit crew and driver Q&As (when the drivers are at the
//                            circuit) and a band in the evening, by the game's clock (cotaweekend.js)
//
// Frame: the village's own (cota-turn15.js): x out from the track (shop fronts at x 0, the plaza x -40..0), z along the
// row. Duracell x Blue Team ends at z 101; the fest runs z 104..214 (cotalayout.js TURN15 levels the ground to j 222).
import * as THREE from 'three';
import { sign } from './terminal.js';
import { extendShop } from './shop.js';
import { siteXY, shell, storeAtBack, person, SKIN, FLOOR, poleSign, tent, chair } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { TEAMS } from './cotarace.js';
import { DAY_NAMES } from './cotaweekend.js';
import { mulberry32, mergeParts } from './util.js';
import { dressRig, settleHuman } from './gfx/human.js';
import { INTERIOR_MAT } from './gfx/materials.js';

const SKIN_HEX = ['#f0c8a0', '#e0b184', '#c68a5a', '#8d5a3b'];

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
const team = (n) => TEAMS.find((t) => t.name === n);
const HW_ORANGE = 0xff6a13, HW_BLUE = 0x1747c4, HW_RED = 0xe2231a, HW_YELLOW = 0xffc52e;
const PLAZA_TOP = 0.18;

// ---------------------------------------------------------------- the stores
// Like the real Hot Wheels F1 range (2025-26): mainline singles on blister cards (1), the whole 11-car mainline grid in a
// pack (15), Premium cars with rubber tyres and metal bases in window boxes, one per driver (10), Premium team 2-packs
// with both drivers' cars (25), and the 22-car Premium grid box (300). Packs put every car in them in the backpack.
const MAINLINE = TEAMS.map((t) => it(`Hot Wheels F1 · ${t.name} ${t.car}`, '🏎️', 1, 'f1', t.c[0], t.c[1], { o: { style: t.style, number: t.drivers[0][2], helmet: t.helmet }, sub: 'Mainline 1:64 die-cast on its blister card' }));
const PREMIUM = TEAMS.flatMap((t) => t.drivers.map((d) => it(`Hot Wheels Premium · ${d[0]} ${t.car}`, '🏁', 10, 'f1', t.c[0], t.c[1], { o: { style: t.style, number: d[2], helmet: t.helmet }, sub: `Premium 1:64: metal base, rubber tyres, #${d[2]} in a window box`, team: t.name })));
const TWO_PACKS = TEAMS.map((t) => it(`Hot Wheels Premium 2-Pack · ${t.name}`, '🎁', 25, 'box', t.c[0], t.c[1], { sub: `Both drivers' cars: ${t.drivers.map((d) => `${d[0]} #${d[2]}`).join(' and ')}`, gives: PREMIUM.filter((x) => x.team === t.name) }));
export const HOTWHEELS = {
  id: 't15_hotwheels_f1', name: 'HOT WHEELS × F1', col: HW_ORANGE, fg: '#ffffff', clerk: HW_BLUE,
  blurb: 'Hot Wheels and Formula 1: the 2026 grid at 1:64. Mainline cars on the peg wall, Premium cars in the glass case, packs, track sets and the Mega Loop out front.',
  items: [
    ...TWO_PACKS,
    it('Hot Wheels F1 Mainline 11-Pack · 2026 Grid', '📦', 15, 'box', HW_ORANGE, HW_BLUE, { sub: 'One mainline car of every 2026 team, 11 in all', gives: MAINLINE }),
    it('Hot Wheels Premium 22-Pack · 2026 Grid', '🏆', 300, 'box', 0x17181b, 0xd4af37, { sub: 'All 22 drivers\' Premium cars in a collector box', gives: PREMIUM }),
    it('F1 Mega Loop Track Set', '🌀', 30, 'box', HW_ORANGE, HW_BLUE, { sub: 'Orange track, a launcher and a loop: race two cars at home' }),
    it('F1 Pit Stop Playset', '🔧', 20, 'box', HW_RED, HW_YELLOW, { sub: 'A pit garage with a car lift and a tyre change' }),
    it('Hot Wheels F1 Carry Case', '🧳', 15, 'box', HW_BLUE, 0xffffff, { sub: 'Holds 24 cars' }),
    ...MAINLINE, ...PREMIUM,                                     // (on the peg wall and in the glass case, not on the back shelf)
  ],
};
const SHELF_COUNT = TWO_PACKS.length + 5;
// the four food trucks: a store each, sold through the window
const truckStore = (id, name, col, fg, clerk, blurb, items) => ({ id, name, col, fg, clerk, blurb, items });
const TRUCKS = [
  { def: truckStore('t15_bbq_truck', 'LONE STAR BBQ', 0x3a2418, '#f2c12e', 0x3a2418, 'Texas BBQ at Turn 15: smoked brisket, sausage and mac and cheese.', [
      it('Brisket Sandwich', '🥪', 9, 'box', 0x8a5a32, 0xf2c12e), it('Sausage Wrap', '🌭', 6, 'box', 0xb0482a, 0xf4f4f4), it('Mac and Cheese', '🧀', 5, 'cup', 0xf2c12e, 0xf4f4f4), it('Sweet Tea', '🥤', 3, 'cup', 0x8a4a1e, 0xffffff),
    ]), paint: 0x3a2418, accent: 0xf2c12e, art: ['#3a2418', '#f2c12e'] },
  { def: truckStore('t15_taco_truck', 'TACOS Y MÁS', 0x0f8a6a, '#ffffff', 0x0f8a6a, 'Street tacos, breakfast tacos, corn in a cup and cold horchata.', [
      it('Street Tacos (3)', '🌮', 7, 'box', 0xe8c27a, 0x2e9e4f), it('Breakfast Taco', '🌯', 4, 'box', 0xf0d9a0, 0xe2231a), it('Elote in a Cup', '🌽', 4, 'cup', 0xf2c12e, 0xffffff), it('Horchata', '🥛', 3, 'cup', 0xf4efe2, 0xc98a4a),
    ]), paint: 0x0f8a6a, accent: 0xff6fb5, art: ['#0f8a6a', '#ffffff'] },
  { def: truckStore('t15_kolache_truck', 'KOLACHE KORNER', 0xf2b6c6, '#7a1f3a', 0xc2185b, 'Texas kolaches warm from the oven, a cinnamon roll and fresh lemonade.', [
      it('Fruit Kolache', '🥐', 3, 'box', 0xe8b25a, 0xd4141e), it('Sausage Kolache', '🥐', 4, 'box', 0xe8b25a, 0x8a4a1e), it('Cinnamon Roll', '🍥', 4, 'box', 0xd9a066, 0xf4f4f4), it('Fresh Lemonade', '🍋', 3, 'cup', 0xfff27a, 0xffffff),
    ]), paint: 0xf2b6c6, accent: 0x7a1f3a, art: ['#f2b6c6', '#7a1f3a'] },
  { def: truckStore('t15_snocone_truck', 'SNO-CONE SHACK', 0x38bdf8, '#ffffff', 0x1c7fd0, 'Shaved ice in every colour, frozen lemonade and a big pretzel.', [
      it('Rainbow Sno-Cone', '🍧', 3, 'cone', 0xff4f8a, 0x38bdf8), it('Blue Raspberry Sno-Cone', '🍧', 3, 'cone', 0x1c7fd0, 0xffffff), it('Frozen Lemonade', '🍋', 3, 'cup', 0xfff27a, 0xffffff), it('Giant Pretzel', '🥨', 4, 'box', 0xb8752e, 0xf4f4f4),
    ]), paint: 0x38bdf8, accent: 0xffffff, art: ['#38bdf8', '#ffffff'] },
];
extendShop({ stores: [HOTWHEELS, ...TRUCKS.map((t) => t.def)] });

// ---------------------------------------------------------------- pictures drawn once
function canvasMat(w, h, draw, lit = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { canvas: c, tex: t, mat: lit ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: t }) };
}
// a flame-edged badge with two lines of words (our own drawing, not anyone's logo)
function flameBadge(g, cx, cy, w, h, top, bottom) {
  g.save(); g.translate(cx, cy);
  g.fillStyle = '#e2231a'; g.beginPath(); g.moveTo(-w / 2, h / 2);
  for (let k = 0; k <= 6; k++) { const x = -w / 2 + (k / 6) * w * 0.82; g.lineTo(x + w * 0.05, -h / 2 + (k % 2 ? h * 0.12 : -h * 0.08)); }
  g.lineTo(w / 2, -h / 4); g.lineTo(w / 2 - w * 0.04, h / 2); g.closePath(); g.fill();
  g.strokeStyle = '#ffc52e'; g.lineWidth = h * 0.06; g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 900 ${Math.round(h * 0.36)}px "Arial Black", "Segoe UI", sans-serif`; g.fillText(top, 0, -h * 0.08);
  if (bottom) { g.font = `bold ${Math.round(h * 0.16)}px "Segoe UI", sans-serif`; g.fillText(bottom, 0, h * 0.3); }
  g.restore();
}

// ---------------------------------------------------------------- the Mega Loop track: a path, a ribbon, two cars
// The path runs along +z of its own frame: a start gate 5.2 m up, a ramp down, a loop (2.6 m radius) that steps 3 m
// sideways so the cars come out beside where they went in, then a run-out to the finish gate and the stop pads.
function loopPath() {
  const pts = [], R = 2.6, Y0 = 0.35, TOP = 5.2, SHIFT = 3.0, X0 = 1.3;
  const push = (x, y, z) => pts.push(new THREE.Vector3(x, y, z));
  for (let u = 0; u < 2; u += 0.1) push(X0, TOP, u);
  for (let u = 2; u < 12; u += 0.1) { const t = (u - 2) / 10; push(X0, Y0 + (TOP - Y0) * (0.5 + 0.5 * Math.cos(Math.PI * t)), u); }
  for (let u = 12; u < 15; u += 0.1) push(X0, Y0, u);
  for (let th = 0; th < Math.PI * 2; th += 0.04) { const f = th / (Math.PI * 2), sm = f * f * (3 - 2 * f); push(X0 + SHIFT * sm, Y0 + R * (1 - Math.cos(th)), 15 + R * Math.sin(th)); }
  for (let u = 15; u <= 34.001; u += 0.1) push(X0 + SHIFT, Y0, u);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = S[S.length - 1], R0 = new THREE.Vector3(1, 0, 0);
  const frame = (s) => {                                             // -> { p, T, R, U } at arc length s
    s = Math.max(0, Math.min(L - 1e-4, s));
    let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
    const t = (s - S[lo]) / (S[hi] - S[lo] || 1), p = pts[lo].clone().lerp(pts[hi], t);
    const T = pts[hi].clone().sub(pts[lo]).normalize(), R = R0.clone().addScaledVector(T, -R0.dot(T)).normalize(), U = new THREE.Vector3().crossVectors(T, R);
    return { p, T, R, U };
  };
  const finishS = S[pts.findIndex((p, i) => i > 0 && p.z >= 31 && Math.abs(p.y - Y0) < 0.01 && p.x > X0 + SHIFT - 0.01)];
  return { pts, S, L, frame, finishS, X0, SHIFT, Y0, TOP, R };
}
// the track's cross-section, swept along the path. Groups: 0 the running surface (UVs: u across, v along in 1.2 m
// track pieces), 1 the inside of the side walls and their lips, 2 the outside and the underside (a darker orange).
function ribbonGeometry(path, half = 1.3, wall = 0.22, thick = 0.07) {
  const sec = [[-half, wall], [-half, 0], [half, 0], [half, wall], [half + 0.05, wall], [half + 0.05, -thick], [-half - 0.05, -thick], [-half - 0.05, wall]];
  const faceGroup = [1, 0, 1, 1, 2, 2, 2, 1];                     // which group each edge k -> k+1 of the section is in
  const buf = [[], [], []], uvb = [[], [], []];
  let prev = null, prevS = 0;
  for (let s = 0; s <= path.L + 1e-6; s += 0.12) {
    const { p, R, U } = path.frame(s);
    const ring = sec.map(([a, b]) => p.clone().addScaledVector(R, a).addScaledVector(U, b));
    if (prev) for (let k = 0; k < sec.length; k++) {
      const a0 = prev[k], a1 = prev[(k + 1) % sec.length], b0 = ring[k], b1 = ring[(k + 1) % sec.length], gi = faceGroup[k], pos = buf[gi], uv = uvb[gi];
      pos.push(a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, b1.x, b1.y, b1.z, a0.x, a0.y, a0.z, b1.x, b1.y, b1.z, a1.x, a1.y, a1.z);
      const u0 = (sec[k][0] + half) / (2 * half), u1 = (sec[(k + 1) % sec.length][0] + half) / (2 * half), v0 = prevS / 1.2, v1 = s / 1.2;
      uv.push(u0, v0, u0, v1, u1, v1, u0, v0, u1, v1, u1, v0);
    }
    prev = ring; prevS = s;
  }
  const g = new THREE.BufferGeometry(), pos = [].concat(...buf), uv = [].concat(...uvb);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  let start = 0; buf.forEach((b, i) => { g.addGroup(start, b.length / 3, i); start += b.length / 3; });
  g.computeVertexNormals();
  return g;
}
// one 1.2 m piece of orange track: two lanes with a raised middle ridge, the join at the end with its blue connector tab
function trackTexture() {
  const { tex } = canvasMat(256, 256, (g, w, h) => {
    g.fillStyle = '#ff6a13'; g.fillRect(0, 0, w, h);
    const lane = g.createLinearGradient(0, 0, w, 0);
    lane.addColorStop(0, 'rgba(160,40,0,0.35)'); lane.addColorStop(0.08, 'rgba(0,0,0,0)'); lane.addColorStop(0.42, 'rgba(255,180,120,0.18)'); lane.addColorStop(0.47, 'rgba(160,40,0,0.25)');
    lane.addColorStop(0.5, 'rgba(255,220,180,0.55)'); lane.addColorStop(0.53, 'rgba(160,40,0,0.25)'); lane.addColorStop(0.58, 'rgba(255,180,120,0.18)'); lane.addColorStop(0.92, 'rgba(0,0,0,0)'); lane.addColorStop(1, 'rgba(160,40,0,0.35)');
    g.fillStyle = lane; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,30,0,0.55)'; g.fillRect(0, 0, w, 3);                        // the join between two pieces
    g.fillStyle = '#1747c4'; g.fillRect(w * 0.44, 0, w * 0.12, 14);                       // the blue connector tab
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'italic 900 22px "Arial Black", sans-serif'; g.textAlign = 'center';
    g.save(); g.translate(w * 0.25, h * 0.55); g.rotate(-Math.PI / 2); g.globalAlpha = 0.22; g.fillText('HOT WHEELS', 0, 8); g.restore();
    g.save(); g.translate(w * 0.75, h * 0.55); g.rotate(-Math.PI / 2); g.globalAlpha = 0.22; g.fillText('HOT WHEELS', 0, 8); g.restore();
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// ---------------------------------------------------------------- the fest
// F: { group, pt(x, z) -> [wx, wz], gy, ry, sites, amen, ctx } from cota-turn15.js
export function buildTurn15Fest(F) {
  const { group, pt, gy, ry, sites, amen, ctx } = F;
  const at = (z) => { const [x, wz] = pt(0, z); const S = siteXY(group, x, gy, wz, ry); sites.push(S); return S; };
  const facingShops = (x, z) => { const [wx, wz] = pt(x, z); const S = siteXY(group, wx, gy, wz, ry + Math.PI); sites.push(S); return S; };   // (local x runs toward the track)
  const rnd = mulberry32(0x7151f);
  const guest = (S, x, z, face, k) => person(S, { shirt: [0xc8102e, 0x1747c4, 0xff8000, 0xf4f4f4, 0x2e9e4f, 0x17181b, 0xffc52e, 0x7a3fb0][k % 8], pants: [0x232a3a, 0x35415c, 0x6b5a45, 0x1c1c20][k % 4],
    skin: SKIN[k % 4], hair: [0x1a1a1e, 0x6b3a1e, 0x3a2a1c, 0xc9a25a][k % 4], shoes: 0x1c1c20, hatStyle: k % 3 === 0 ? 'cap' : undefined, hatColor: [0xc8102e, 0x1747c4, 0xff8000][k % 3] }, x, z, face, 0.6 + (k % 3) * 0.02);

  // ---- the plaza, carried on from the village's: paving, joints, trees, lamps
  const P = at(159);
  P.floor.push({ geo: B(40, PLAZA_TOP, 110), color: 0xc9c4b8, x: -20, y: PLAZA_TOP / 2, z: 0 });
  for (let z = -54; z <= 54; z += 6) P.box(40, 0.012, 0.08, 0xa9a49a, -20, PLAZA_TOP + 0.005, z);
  for (let x = -38; x <= -2; x += 6) P.box(0.08, 0.012, 110, 0xa9a49a, x, PLAZA_TOP + 0.005, 0);
  P.walk(-20, 0, 20, 55, PLAZA_TOP);
  P.floor.push({ geo: B(7.5, PLAZA_TOP, 48.5), color: 0xc9c4b8, x: 3.75, y: PLAZA_TOP / 2, z: 2.25 }); P.walk(3.75, 2.25, 3.75, 24.25, PLAZA_TOP);   // (paved on under the food trucks and the sit-in)
  for (const z of [112, 126, 140, 154, 168]) {                                                    // trees in planters, the village's line at x -24
    const lz = z - 159;
    P.box(1.6, 0.5, 1.6, 0x6a6e74, -24, 0.43, lz);
    P.parts.push({ geo: CY(0.12, 0.16, 2.4, 10), color: 0x5a4632, x: -24, y: 1.6, z: lz });
    P.parts.push({ geo: new THREE.SphereGeometry(1.5, 16, 12), color: 0x3f7a3a, x: -24, y: 3.6, z: lz });
    P.block(-24, lz, 0.8, 0.8, 1.0);
  }
  for (const z of [119, 133, 147, 161, 175, 212]) { const lz = z - 159; P.box(0.16, 6, 0.16, 0x3a3d42, -16, 3.1, lz); P.lights.push({ geo: B(0.7, 0.08, 0.3), color: 0xfff1c8, x: -16, y: 6.08, z: lz }); P.block(-16, lz, 0.12, 0.12, 6); }
  poleSign(P, 'TURN 15 FAN FEST  ·  HOT WHEELS × F1  ·  FOOD  ·  STAGE', '#ff6a13', '#ffffff', 11, 0.9, -39.6, -55 + 1.2 + 6, 4.0);

  // ---- HOT WHEELS × F1: the store (z 106..126)
  // the peg wall in the middle of the store (store x 6.2, z -8..4.4): mainline cars on blister cards facing the door, and on
  // its back a lit glass case of Premium window boxes, one column per driver. Each column has a press-E spot.
  const hwWall = (S, st) => {
    const X = 6.2, Z0 = -8, Z1 = 4.4, L = Z1 - Z0, zc = (Z0 + Z1) / 2, where = (() => { const [x, z] = S.W(st.center.x, st.center.z); return { def: HOTWHEELS, x, z, r: 18 }; })();
    S.box(0.9, 0.22, L + 0.2, 0x2b2f36, X, FLOOR + 0.11, zc);                                     // base
    S.box(0.14, 2.0, L, 0xf4f4f4, X, FLOOR + 1.22, zc);                                           // the peg board
    for (const sd of [-1, 1]) { S.box(0.012, 1.9, L - 0.1, sd < 0 ? 0xe9e5dc : 0x17181b, X + sd * 0.076, FLOOR + 1.22, zc); S.box(0.16, 2.0, 0.08, HW_ORANGE, X, FLOOR + 1.22, sd < 0 ? Z0 : Z1); }
    S.box(0.5, 0.5, L, HW_ORANGE, X, FLOOR + 2.47, zc); S.block(X, zc, 0.45, L / 2, FLOOR + 2.7);
    sign(S.group, 'MAINLINE  ·  1 🪙 EACH  ·  11-PACK 15 🪙', '#ff6a13', '#ffffff', L * 0.92, 0.42, X - 0.26, FLOOR + 2.47, zc, -Math.PI / 2, { lit: true, px: 2048 });
    sign(S.group, 'PREMIUM  ·  10 🪙  ·  2-PACKS 25 🪙  ·  22-PACK 300 🪙', '#17181b', '#d4af37', L * 0.92, 0.42, X + 0.26, FLOOR + 2.47, zc, Math.PI / 2, { lit: true, px: 2048 });
    const spot = (item, x, z) => { const [wx, wz] = S.W(x, z); amen.push({ x: wx, z: wz, r: 0.7, kind: 'shopitem', item, store: st, get label() { return ctx.labels.item ? ctx.labels.item(item, st) : `🛒 Press E — ${item.name} · ${item.price} 🪙`; }, use: (c) => c.shop.add(item, HOTWHEELS, where) }); };
    // the door side: a column of three blister cards per team, on pegs
    MAINLINE.forEach((item, i) => {
      const z = Z0 + (i + 0.5) * (L / MAINLINE.length);
      for (let r = 0; r < 3; r++) {
        const y = FLOOR + 0.75 + r * 0.46;
        S.box(0.06, 0.02, 0.02, 0x9aa0a8, X - 0.11, y + 0.2, z);                                     // the peg
        S.box(0.02, 0.38, 0.27, HW_BLUE, X - 0.15, y, z); S.box(0.022, 0.1, 0.27, HW_ORANGE, X - 0.152, y + 0.13, z); S.box(0.024, 0.04, 0.12, HW_RED, X - 0.154, y + 0.13, z - 0.05);
        S.box(0.05, 0.05, 0.2, item.c, X - 0.18, y - 0.06, z); S.box(0.052, 0.02, 0.22, item.a, X - 0.18, y - 0.03, z);   // the car in its bubble
        S.glass.push({ geo: B(0.07, 0.12, 0.24), color: 0xffffff, x: X - 0.19, y: y - 0.05, z });
      }
      spot(item, X - 0.95, z);
    });
    // the back: the Premium case, glass shelves lit from above, a black window box per driver, three deep
    S.glass.push({ geo: B(0.42, 1.9, L), color: 0xffffff, x: X + 0.3, y: FLOOR + 1.22, z: zc });
    for (const y of [0.62, 1.1, 1.58]) S.box(0.36, 0.02, L - 0.1, 0xdfe6ea, X + 0.28, FLOOR + y, zc);
    S.lights.push({ geo: B(0.3, 0.03, L - 0.3), color: 0xffffff, x: X + 0.28, y: FLOOR + 2.15, z: zc });
    PREMIUM.forEach((item, i) => {
      const z = Z0 + (i + 0.5) * (L / PREMIUM.length);
      for (const y of [0.62, 1.1, 1.58]) {
        const yb = FLOOR + y + 0.13;
        S.box(0.12, 0.24, 0.42 * 0.95 * (L / PREMIUM.length) / 0.42, 0x17181b, X + 0.27, yb, z);
        S.box(0.122, 0.04, 0.5, 0xd4af37, X + 0.27, yb + 0.1, z);
        S.box(0.1, 0.045, 0.3, item.c, X + 0.34, yb - 0.06, z); S.box(0.102, 0.02, 0.32, item.a, X + 0.34, yb - 0.03, z);   // the car through the window
      }
      spot(item, X + 0.95, z);
    });
  };
  {
    const S = at(116);
    shell(S, { w: 20, d: 12, h: 4.4, wall: HW_BLUE, trim: HW_ORANGE, name: HOTWHEELS.name, bg: '#ff6a13', fg: '#ffffff', door: 8 });
    const st = storeAtBack(S, { ...HOTWHEELS, items: HOTWHEELS.items.slice(0, SHELF_COUNT) }, 19.5, 12, ctx);
    hwWall(S, st);
    // inside, by the windows: a table with a little orange track on it each side of the door
    for (const sd of [-1, 1]) {
      const z = sd * 6.6;
      S.box(1.6, 0.8, 3.2, 0xf4f4f4, 2.6, FLOOR + 0.4, z); S.box(1.65, 0.04, 3.25, HW_ORANGE, 2.6, FLOOR + 0.82, z); S.block(2.6, z, 0.8, 1.6, FLOOR + 1.0);
      S.box(0.22, 0.03, 2.8, HW_ORANGE, 2.3, FLOOR + 0.855, z); S.parts.push({ geo: new THREE.TorusGeometry(0.28, 0.035, 8, 24), color: HW_ORANGE, x: 2.9, y: FLOOR + 1.15, z, ry: Math.PI / 2 });
      for (let k = 0; k < 4; k++) S.box(0.04, 0.025, 0.09, TEAMS[(k + (sd > 0 ? 4 : 0)) % TEAMS.length].c[0], 2.3, FLOOR + 0.885, z - 1 + k * 0.6);   // little cars on the track
    }
    // the shop windows: a column of carded cars hung behind the glass each side
    for (const sd of [-1, 1]) for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const z = sd * (5.2 + k * 0.8), y = FLOOR + 1.3 + r * 0.7, t = TEAMS[(r * 4 + k) % TEAMS.length];
      S.box(0.02, 0.5, 0.36, HW_BLUE, 0.55, y, z); S.box(0.022, 0.12, 0.36, HW_ORANGE, 0.55, y + 0.19, z); S.box(0.06, 0.05, 0.22, t.c[0], 0.51, y - 0.05, z);
    }
  }
  // ---- the life-size F1 car "in its box" (z 127.4..134.6): a giant card with a clear bubble, to have a photo with
  {
    const S = at(131), W = 7.6, H = 5.6;
    S.box(1.4, 0.3, W + 0.4, 0x2b2d31, 0.3, 0.15, 0); S.block(0.3, 0, 0.7, W / 2 + 0.2, H + 0.3);
    S.box(0.14, H, W, HW_BLUE, 0.9, 0.3 + H / 2, 0);                                                // the card
    for (const sd of [-1, 1]) S.box(0.5, H - 0.4, 0.16, 0x2b2d31, 1.2, 0.3 + (H - 0.4) / 2, sd * (W / 2 - 0.4));   // stays behind it
    const card = canvasMat(1024, 760, (g, w, h) => {
      g.fillStyle = '#1747c4'; g.fillRect(0, 0, w, h);
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#2b6cf0'); sky.addColorStop(1, '#0d2f8a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff6a13'; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(0, 220 + k * 60); g.lineTo(w, 120 + k * 60); g.lineTo(w, 140 + k * 60); g.lineTo(0, 240 + k * 60); g.fill(); }
      flameBadge(g, w / 2, 120, 620, 190, 'HOT WHEELS', '× FORMULA 1');
      g.fillStyle = '#ffffff'; g.font = 'bold 44px "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillText('1:1 LIFE SIZE', 40, 290);
      g.textAlign = 'right'; g.fillStyle = '#ffc52e'; g.font = 'bold 34px "Segoe UI", sans-serif'; g.fillText('COLLECT THE WHOLE GRID', w - 40, 290);
      g.fillStyle = '#ffffff'; g.font = 'bold 28px "Segoe UI", sans-serif'; g.textAlign = 'left'; g.fillText('AGES 3 TO 103', 40, h - 30);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), card.mat); const [fx, fz] = S.W(0.76, 0); face.position.set(fx, gy + 0.3 + H / 2, fz); face.rotation.y = ry - Math.PI / 2; group.add(face);
    // the bubble: a clear box over the car, its edges in white plastic
    S.glass.push({ geo: B(1.9, 1.9, 6.6), color: 0xffffff, x: -0.12, y: 0.3 + 0.95, z: 0 });
    for (const [yy, zz, ww, hh, dd] of [[0.3 + 1.9, 0, 1.92, 0.05, 6.62], [0.32, 0, 1.92, 0.05, 6.62]]) S.box(ww, hh, dd, 0xf4f4f4, -0.12, yy, zz);
    for (const sd of [-1, 1]) S.box(1.92, 1.92, 0.05, 0xf4f4f4, -0.12, 0.3 + 0.96, sd * 3.31);
    const mcl = team('Papaya Racing'), car = buildF1Car({ base: mcl.c[0], accent: mcl.c[1], style: mcl.style, number: mcl.drivers[0][2], helmet: mcl.helmet, wheels: true });
    const [cx, cz] = S.W(-0.12, 0); car.position.set(cx, gy + 0.36, cz); car.rotation.y = ry; group.add(car);
    const [ex, ez] = S.W(-2.4, 0);
    amen.push({ x: ex, z: ez, r: 2.6, kind: 't15hwbox', label: '📸 Press E — photo with the life-size car in its box', use: (c) => c.toast('📸 Click! You and a life-size Hot Wheels F1 car, still in its box. "Do not open until race day!"', 4500) });
  }
  // ---- the MEGA LOOP: the orange track on the track side of the plaza (x -34..-28.4, z 106..140)
  const loop = (() => {
    const [ox, oz] = pt(-34, 106), S = siteXY(group, ox, gy, oz, ry); sites.push(S);
    const path = loopPath();
    const rib = new THREE.Mesh(ribbonGeometry(path), [new THREE.MeshLambertMaterial({ map: trackTexture(), side: THREE.DoubleSide }),
      new THREE.MeshLambertMaterial({ color: 0xff7a2a, side: THREE.DoubleSide }), new THREE.MeshLambertMaterial({ color: 0xd9530c, side: THREE.DoubleSide })]);
    rib.position.y = PLAZA_TOP; rib.castShadow = true; rib.receiveShadow = true; S.group.add(rib);
    const Y = PLAZA_TOP;
    // the launcher tower under the start: a blue frame, a deck, the launcher and a START banner
    S.box(2.9, 0.12, 2.6, HW_BLUE, path.X0, Y + path.TOP - 0.13, 1.0);
    for (const [a, b] of [[-1.35, 0], [1.35, 0], [-1.35, 2.2], [1.35, 2.2]]) S.box(0.16, path.TOP - 0.1, 0.16, HW_BLUE, path.X0 + a, Y + (path.TOP - 0.1) / 2, b);
    for (let y = 1.0; y < path.TOP - 0.3; y += 1.2) { S.box(2.86, 0.08, 0.08, 0x0d2f8a, path.X0, Y + y, 0); S.box(2.86, 0.08, 0.08, 0x0d2f8a, path.X0, Y + y, 2.2); }
    S.box(2.7, 0.7, 0.5, HW_RED, path.X0, Y + path.TOP + 0.35, -0.2); S.box(2.72, 0.12, 0.52, HW_YELLOW, path.X0, Y + path.TOP + 0.74, -0.2);   // the launcher
    for (const sd of [-1, 1]) S.box(0.12, 2.4, 0.12, 0xf4f4f4, path.X0 + sd * 1.45, Y + path.TOP + 1.2, 1.6);
    sign(S.group, 'START', '#17181b', '#ffffff', 2.9, 0.5, path.X0, Y + path.TOP + 2.2, 1.6, Math.PI, { lit: true });
    { const lb = canvasMat(512, 160, (g, w, h) => { g.fillStyle = '#e2231a'; g.fillRect(0, 0, w, h); flameBadge(g, w / 2, h / 2, 440, 130, 'LAUNCH', 'HOT WHEELS × F1'); }, true);
      for (const side of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.66, 0.66), lb.mat); const [wx, wz] = S.W(path.X0, -0.2 + side * 0.255); m.position.set(wx, gy + Y + path.TOP + 0.35, wz); m.rotation.y = ry + (side > 0 ? 0 : Math.PI); group.add(m); } }
    // a low blue display deck under it all, edged in yellow, with a chequered strip at the start and the finish
    S.floor.push({ geo: B(7.6, 0.12, 36.6), color: HW_BLUE, x: 2.7, y: Y + 0.06, z: 16.5 });
    for (const sd of [-1, 1]) S.box(0.14, 0.14, 36.6, HW_YELLOW, 2.7 + sd * 3.8, Y + 0.07, 16.5);
    for (const sd of [-1, 1]) S.box(7.6, 0.14, 0.14, HW_YELLOW, 2.7, Y + 0.07, 16.5 + sd * 18.3);
    // the ramp's legs: blue trestles (two legs, a cross-bar and a diagonal) every 1.6 m, each with a yellow clamp under the track
    for (let u = 2.6; u <= 11; u += 1.6) {
      const { p } = path.frame(u); const top = p.y - 0.08; if (top < 0.5) continue;
      for (const sd of [-1, 1]) S.box(0.14, top - 0.12, 0.14, HW_BLUE, p.x + sd * 1.15, Y + 0.12 + (top - 0.12) / 2, p.z);
      S.box(2.44, 0.1, 0.16, HW_YELLOW, p.x, Y + top, p.z);
      for (let yy = 0.9; yy < top - 0.4; yy += 1.3) S.box(2.3, 0.07, 0.07, 0x0d2f8a, p.x, Y + yy, p.z);
      if (top > 1.4) S.parts.push({ geo: B(0.06, Math.hypot(2.3, top - 0.4), 0.06), color: 0x0d2f8a, x: p.x, y: Y + 0.2 + (top - 0.4) / 2, z: p.z, rz: Math.atan2(2.3, top - 0.4) });
    }
    // the loop's frame: two blue towers either side, a beam across the top with a clamp down to the top of the loop,
    // diagonal braces, and the big MEGA LOOP flame banner on the beam
    const LZ = 15, LT = path.Y0 + 2 * path.R + 0.12, beamY = LT + 0.75;
    for (const x of [-0.7, path.X0 + path.SHIFT + 2.0]) {
      for (const dz of [-0.9, 0.9]) S.box(0.2, beamY, 0.2, HW_BLUE, x, Y + beamY / 2, LZ + dz);
      for (let yy = 0.8; yy < beamY - 0.3; yy += 1.1) S.box(0.12, 0.1, 1.8, 0x0d2f8a, x, Y + yy, LZ);
      S.box(0.9, 0.12, 2.4, HW_YELLOW, x, Y + 0.18, LZ);                                           // a foot
    }
    const bx0 = -0.7, bx1 = path.X0 + path.SHIFT + 2.0, bxc = (bx0 + bx1) / 2;
    S.box(bx1 - bx0 + 0.3, 0.32, 0.36, HW_BLUE, bxc, Y + beamY, LZ);
    S.box(0.5, beamY - LT, 0.36, HW_YELLOW, path.X0 + path.SHIFT * 0.5, Y + (beamY + LT) / 2, LZ);      // the clamp to the top of the loop
    for (const sd of [-1, 1]) S.parts.push({ geo: B(0.1, 2.2, 0.1), color: 0x0d2f8a, x: sd < 0 ? bx0 + 0.75 : bx1 - 0.75, y: Y + beamY - 0.75, z: LZ, rz: sd * 0.78 });
    const banner = canvasMat(1024, 256, (g, w, h) => {
      g.fillStyle = '#1747c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff6a13'; g.fillRect(0, h - 26, w, 26); g.fillRect(0, 0, w, 12);
      flameBadge(g, w * 0.27, h * 0.5, 470, 170, 'HOT WHEELS', '× FORMULA 1');
      g.fillStyle = '#ffc52e'; g.font = 'italic 900 92px "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MEGA LOOP', w * 0.74, h * 0.46);
    }, true);
    for (const side of [-1, 1]) {                                                                   // both faces of the banner, above the beam
      const m = new THREE.Mesh(new THREE.PlaneGeometry(bx1 - bx0 + 0.3, 1.7), banner.mat);
      const [wx, wz] = S.W(bxc, LZ + side * 0.2); m.position.set(wx, gy + Y + beamY + 1.0, wz); m.rotation.y = ry + (side > 0 ? 0 : Math.PI); group.add(m);
    }
    S.box(bx1 - bx0 + 0.42, 1.82, 0.32, 0x0d2f8a, bxc, Y + beamY + 1.0, LZ);
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.6), banner.mat), [wx, wz] = S.W(bx1 + 0.2, LZ);         // and the same banner on the plaza side of the tower
      m.position.set(wx, gy + Y + beamY - 1.4, wz); m.rotation.y = ry + Math.PI / 2; group.add(m); S.box(0.06, 1.72, 3.52, 0x0d2f8a, bx1 + 0.15, Y + beamY - 1.4, LZ); }
    // under the loop and the run-out: blue pedestals with yellow clamps
    for (const [x, z] of [[path.X0, 12.6], [path.X0 + path.SHIFT * 0.5, 15], [path.X0 + path.SHIFT, 17.6], [path.X0 + path.SHIFT, 21], [path.X0 + path.SHIFT, 25], [path.X0 + path.SHIFT, 29], [path.X0 + path.SHIFT, 33]]) {
      S.box(0.5, path.Y0 - 0.12 - 0.1, 0.5, HW_BLUE, x, Y + 0.12 + (path.Y0 - 0.22) / 2, z); S.box(2.44, 0.06, 0.3, HW_YELLOW, x, Y + path.Y0 - 0.1, z);
    }
    // pennants on poles along the deck's plaza edge, and two Hot Wheels flags by the start
    [2.5, 8, 20, 28.5, 32.5].forEach((z, k) => {
      const x = 6.45;
      S.box(0.08, 3.4, 0.08, 0xd9dde2, x, Y + 1.82, z);
      S.parts.push({ geo: B(0.03, 0.75, 1.0), color: k % 2 ? HW_ORANGE : HW_BLUE, x, y: Y + 3.1, z: z + 0.52 });
      S.parts.push({ geo: B(0.032, 0.18, 1.0), color: HW_YELLOW, x, y: Y + 2.64, z: z + 0.52 });
    });
    // the finish gate, chequered, and the stop pads at the end
    const fz = path.pts.find((p) => p.z >= 31 && p.x > path.X0 + path.SHIFT - 0.01).z;
    for (const sd of [-1, 1]) S.box(0.14, 2.6, 0.14, 0xf4f4f4, path.X0 + path.SHIFT + sd * 1.5, Y + 1.3, fz);
    for (let k = 0; k < 12; k++) for (let r = 0; r < 2; r++) S.box(0.25, 0.25, 0.04, (k + r) % 2 ? 0x17181b : 0xf4f4f4, path.X0 + path.SHIFT - 1.375 + k * 0.25, Y + 2.35 + r * 0.25, fz);
    S.box(2.8, 0.5, 0.6, HW_YELLOW, path.X0 + path.SHIFT, Y + path.Y0 + 0.25, 34.1);
    S.block(2.75, 17, 3.65, 17.4, path.TOP + 3);                                       // (the whole track: look, but no climbing on it)
    // the launch button on a post by the start, and a scoreboard for the last race
    S.box(0.5, 1.0, 0.5, HW_RED, 5.8, Y + 0.5, 1.2); S.box(0.3, 0.1, 0.3, HW_YELLOW, 5.8, Y + 1.05, 1.2); S.block(5.8, 1.2, 0.25, 0.25, 1.1);
    const board = canvasMat(512, 256, () => {}, true);
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), board.mat); const [bx, bz] = S.W(6.69, 24.5); bm.position.set(bx, gy + 3.2, bz); bm.rotation.y = ry + Math.PI / 2; group.add(bm);
    S.box(0.12, 3.9, 0.12, 0x3a3d42, 6.6, 1.95, 22.8); S.box(0.12, 3.9, 0.12, 0x3a3d42, 6.6, 1.95, 26.2); S.box(0.1, 1.75, 3.35, 0x17181b, 6.58, 3.2, 24.5);
    const drawBoard = (title, l1, l2) => {
      const g = board.canvas.getContext('2d'); g.fillStyle = '#0d2f8a'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#ff6a13'; g.fillRect(0, 0, 512, 56);
      g.fillStyle = '#ffffff'; g.font = 'italic 900 36px "Arial Black", sans-serif'; g.textAlign = 'center'; g.fillText(title, 256, 40);
      g.font = 'bold 30px "Segoe UI", sans-serif'; g.fillText(l1, 256, 120); g.fillStyle = '#ffc52e'; g.fillText(l2, 256, 180); board.tex.needsUpdate = true;
    };
    drawBoard('MEGA LOOP', 'Press the red button', 'to race two cars!');
    // the two cars, 1:5 (a bit over a metre long), one in each lane
    const mk = (t) => { const c = buildF1Car({ base: t.c[0], accent: t.c[1], style: t.style, number: t.drivers[0][2], helmet: t.helmet, wheels: true }); c.scale.setScalar(0.2); c.matrixAutoUpdate = false; S.group.add(c); return c; };
    const lanes = [-0.65, 0.65];
    let cars = [mk(TEAMS[0]), mk(TEAMS[1])], who = [TEAMS[0], TEAMS[1]];
    const _m = new THREE.Matrix4();
    const place = (car, s, lane) => {
      const { p, T, R, U } = path.frame(s);
      _m.makeBasis(R, U, T).scale(new THREE.Vector3(0.2, 0.2, 0.2)); _m.setPosition(p.x + R.x * lane + U.x * 0.01, PLAZA_TOP + p.y + R.y * lane + U.y * 0.01, p.z + R.z * lane + U.z * 0.01);
      car.matrix.copy(_m); car.matrixWorldNeedsUpdate = true;
    };
    place(cars[0], 0.6, lanes[0]); place(cars[1], 0.6, lanes[1]);
    let race = null, n = 0; try { n = +(localStorage.getItem('tcnm_t15_megaloop') || 0); } catch (e) { /* none */ }
    const start = (c) => {
      if (race) { c && c.toast('🏁 Cars on the track! Watch them go round the loop.', 2500); return; }
      const mine = TEAMS[n % TEAMS.length], rival = TEAMS[(n * 7 + 3) % TEAMS.length] === mine ? TEAMS[(n + 1) % TEAMS.length] : TEAMS[(n * 7 + 3) % TEAMS.length];
      const r = mulberry32(0x40c0 + n); n++; try { localStorage.setItem('tcnm_t15_megaloop', String(n)); } catch (e) { /* none */ }
      for (const k of [0, 1]) { const t = k ? rival : mine; if (who[k] !== t) { S.group.remove(cars[k]); cars[k] = mk(t); who[k] = t; } }
      race = { c, t: 0, cars: [0, 1].map((k) => ({ s: 0.6, v: 6.9 + r() * 0.5, drag: 0.07 + r() * 0.03, done: null })), mine, rival };
      drawBoard('MEGA LOOP', `${mine.name}  vs  ${rival.name}`, '3 · 2 · 1 · GO!');
      c && c.toast(`🏎️ Launch! Your ${mine.name} ${mine.car} against the ${rival.name} ${rival.car}…`, 3000);
    };
    const [lx, lz] = S.W(5.0, 1.2);
    amen.push({ x: lx, z: lz, r: 2.2, kind: 't15megaloop', label: '🌀 Press E — race two cars round the Mega Loop', use: (c) => start(c) });
    const g = 9.81, frame = (s) => path.frame(s);
    return {
      start, path, get racing() { return !!race; },
      update(dt) {
        if (!race) return;
        race.t += dt;
        const h = Math.min(dt, 1 / 30);
        race.cars.forEach((cs, k) => {
          for (let it = 0; it < 4; it++) {
            const q = h / 4, { T } = frame(cs.s);
            let a = -g * T.y - cs.drag * cs.v * cs.v * 0.12 - 0.25;
            if (cs.s > path.finishS + 0.6) a = -14;                                       // the stop pads
            cs.v = Math.max(cs.s > path.finishS ? 0 : 1.5, cs.v + a * q); cs.s = Math.min(path.L - 0.9, cs.s + cs.v * q);
            if (cs.done === null && cs.s >= path.finishS) cs.done = race.t;
          }
          place(cars[k], cs.s, lanes[k]);
        });
        const [a, b] = race.cars;
        if (a.done !== null && b.done !== null && a.v === 0 && b.v === 0) {
          const won = a.done <= b.done, gap = Math.abs(a.done - b.done).toFixed(2);
          drawBoard('MEGA LOOP', `${(won ? race.mine : race.rival).name} wins by ${gap} s`, 'Press the red button to go again');
          race.c && race.c.toast(won ? `🏆 Your ${race.mine.name} wins the Mega Loop by ${gap} s!` : `🏁 The ${race.rival.name} just beat you by ${gap} s. Go again!`, 4500);
          const r0 = race; race = null;
          setTimeout(() => { if (!race) { place(cars[0], 0.6, lanes[0]); place(cars[1], 0.6, lanes[1]); } }, 2500);
          void r0;
        }
        if (race && race.t > 20) race = null;                                             // (never stuck)
      },
    };
  })();
  // a few fans watching the loop
  { const S = at(124); for (let k = 0; k < 5; k++) guest(S, -26.5 + (k % 2) * 0.8, -12 + k * 2.6 + rnd() * 0.6, -Math.PI / 2, k + 3); }

  // ---- FOOD TRUCK PARK: four trucks backed onto the row line, picnic tables under shade sails in front (z 138..180)
  TRUCKS.forEach((T, i) => {
    const z = 143 + i * 10, S = at(z);
    const truck = buildRoadCar({ type: 'truck', color: T.paint, accent: T.accent, box: T.paint, static: true });
    const [tx, tz] = S.W(3.2, 0); truck.position.set(tx, gy + PLAZA_TOP, tz); truck.rotation.y = ry; truck.traverse((m) => { if (m.isMesh) m.castShadow = true; }); group.add(truck);
    S.block(3.2, 0, 1.3, 3.5, 3.4);
    // the serving window on the plaza side of the box: the kitchen inside, drawn, with the cook
    const BX = 3.2 - 1.235, wz = -1.1, art = T.art;
    const win = canvasMat(512, 160, (g, w, h) => {
      g.fillStyle = '#d9dde2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#b9bfc7'; for (let k = 0; k < 6; k++) g.fillRect(k * 88 + 10, 20, 70, 40);           // steel cupboards
      g.fillStyle = '#fff6e0'; g.fillRect(0, 0, w, 12);                                                   // the strip light
      g.fillStyle = '#8a8f96'; g.fillRect(0, h - 30, w, 30);                                              // the counter
      g.fillStyle = SKIN_HEX[i % 4]; g.beginPath(); g.arc(300, 78, 22, 0, Math.PI * 2); g.fill();         // the cook: head, cap, apron
      g.fillStyle = art[0]; g.fillRect(278, 52, 44, 12); g.fillStyle = '#ffffff'; g.fillRect(272, 100, 56, 40); g.fillStyle = art[0]; g.fillRect(262, 100, 10, 40); g.fillRect(328, 100, 10, 40);
      g.fillStyle = art[1]; g.font = 'bold 22px "Segoe UI", sans-serif'; g.fillText('ORDER HERE', 30, 120);
    });
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.95), win.mat); const [mx, mz] = S.W(BX - 0.06, wz); wm.position.set(mx, gy + PLAZA_TOP + 1.85, mz); wm.rotation.y = ry - Math.PI / 2; group.add(wm);
    S.box(0.4, 0.05, 3.1, 0xb9bfc7, BX - 0.2, PLAZA_TOP + 1.38, wz);                                      // the fold-down shelf
    S.parts.push({ geo: B(0.95, 0.05, 3.3), color: T.accent, x: BX - 0.44, y: PLAZA_TOP + 2.5, z: wz, rz: 0.26 });   // the hatch, propped open
    for (const sd of [-1, 1]) S.parts.push({ geo: B(0.03, 0.6, 0.03), color: 0x8a8f96, x: BX - 0.42, y: PLAZA_TOP + 2.15, z: wz + sd * 1.5, rz: -0.6 });
    for (let k = 0; k < 3; k++) S.box(0.08, 0.14, 0.08, [0xd4141e, 0xf2c12e, 0xf4f4f4][k], BX - 0.2, PLAZA_TOP + 1.48, wz + 1.2 - k * 0.15);   // ketchup, mustard, napkins
    sign(S.group, T.def.name, art[0], art[1], 3.4, 0.55, BX - 0.02, PLAZA_TOP + 2.95, wz + 0.1, -Math.PI / 2, { lit: true });
    // the menu board on an easel
    S.box(0.06, 1.3, 0.9, 0x2b2d31, -0.8, PLAZA_TOP + 0.9, 2.6);
    sign(S.group, 'MENU', '#17181b', '#ffffff', 0.86, 1.2, -0.84, PLAZA_TOP + 0.95, 2.6, -Math.PI / 2, { sub: T.def.items.map((x) => `${x.name} ${x.price}`).join(' · '), px: 512 });
    S.block(-0.8, 2.6, 0.1, 0.45, 1.6);
    // buy at the window: one prompt per thing on the menu, pay at the end of the shelf
    const where = { def: T.def, x: mx, z: mz, r: 9 };
    T.def.items.forEach((item, k) => { const [ix, iz] = S.W(BX - 0.9, wz - 1.2 + k * 0.8); amen.push({ x: ix, z: iz, r: 0.5, kind: 'shopitem', item, get label() { return ctx.labels.item ? ctx.labels.item(item, { def: T.def }) : `🛒 Press E — ${item.name} · ${item.price} 🪙`; }, use: (c) => c.shop.add(item, T.def, where) }); });
    const [px, pz] = S.W(BX - 0.9, wz + 2.2);
    amen.push({ x: px, z: pz, r: 0.7, kind: 'shoptill', get label() { return ctx.labels.till ? ctx.labels.till(T.def) : `🧾 Press E — pay at ${T.def.name}`; }, use: (c) => c.shop.checkout(T.def, where) });
    // a line of people waiting
    for (let k = 0; k < 1 + (i % 2); k++) guest(S, -1.6 - k * 0.9, wz + 1.6 + rnd() * 0.3, Math.PI / 2, i * 3 + k);
    // picnic tables under a shade sail
    const PT = -10;
    for (const dz of [-2.4, 2.4]) {
      S.box(0.9, 0.06, 2.0, 0x8a6a4a, PT, PLAZA_TOP + 0.74, dz);
      for (const sd of [-1, 1]) { S.box(0.3, 0.05, 2.0, 0x8a6a4a, PT + sd * 0.75, PLAZA_TOP + 0.45, dz); S.box(1.8, 0.06, 0.08, 0x3a3d42, PT, PLAZA_TOP + 0.4, dz + sd * 0.8); }
      for (const sd of [-1, 1]) S.parts.push({ geo: B(0.06, 0.8, 0.06), color: 0x3a3d42, x: PT, y: PLAZA_TOP + 0.37, z: dz + sd * 0.85 });
      S.block(PT, dz, 0.95, 1.0, 0.8);
    }
    for (const [a, b] of [[-13.5, -4.2], [-6.5, -4.2], [-10, 4.2]]) { S.box(0.1, 3.6, 0.1, 0xd8d8d8, a, PLAZA_TOP + 1.8, b); S.block(a, b, 0.08, 0.08, 3.6); }
    S.parts.push({ geo: B(7.4, 0.03, 8.0), color: [0xf4f4f4, 0xffc52e, 0xf4f4f4, 0xff6a13][i], x: -10, y: PLAZA_TOP + 3.35, z: 0, rx: 0.06 });
    if (i % 2) for (let k = 0; k < 2; k++) person(S, { shirt: [0x1747c4, 0xc8102e][k], pants: 0x35415c, skin: SKIN[(i + k + 1) % 4], hair: 0x3a2a1c, shoes: 0x1c1c20 }, PT + (k ? 0.75 : -0.75), -2.4 + (k ? 0.4 : -0.3), k ? -Math.PI / 2 : Math.PI / 2, 0.58);
  });

  // ---- TROPHY PHOTO SPOT (track side of the plaza, z 152..164), facing the shops
  {
    const S = facingShops(-30, 158);
    S.floor.push({ geo: B(8, 0.1, 12), color: 0x2b2d31, x: 4, y: PLAZA_TOP + 0.05, z: 0 });
    S.box(0.3, 4.2, 11, 0x0b2a6b, 7.4, PLAZA_TOP + 2.1, 0); S.block(7.4, 0, 0.2, 5.5, 4.4);
    sign(S.group, 'UNITED STATES GRAND PRIX', '#0b2a6b', '#ffffff', 10, 0.9, 7.24, PLAZA_TOP + 3.4, 0, -Math.PI / 2, { lit: true, px: 2048 });
    sign(S.group, 'AUSTIN · TEXAS · TURN 15', '#0b2a6b', '#d9b13b', 7, 0.55, 7.24, PLAZA_TOP + 2.6, 0, -Math.PI / 2, { lit: true });
    for (let k = 0; k < 11; k++) S.box(0.02, 0.3, 0.6, [0xc8102e, 0xf4f4f4][k % 2], 7.23, PLAZA_TOP + 0.6, -5 + k);
    // the trophy, 2.4 m tall: base, stem, the cup with two handles, a star on top
    const GOLD = 0xd9b13b;
    S.box(1.4, 1.0, 1.4, 0x17181b, 4.2, PLAZA_TOP + 0.5, 0); S.box(1.45, 0.06, 1.45, GOLD, 4.2, PLAZA_TOP + 1.03, 0); S.block(4.2, 0, 0.75, 0.75, 3.6);
    S.parts.push({ geo: CY(0.42, 0.5, 0.3, 32), color: GOLD, x: 4.2, y: PLAZA_TOP + 1.21, z: 0 });
    S.parts.push({ geo: CY(0.1, 0.22, 0.9, 24), color: GOLD, x: 4.2, y: PLAZA_TOP + 1.81, z: 0 });
    S.parts.push({ geo: CY(0.62, 0.16, 0.9, 32), color: GOLD, x: 4.2, y: PLAZA_TOP + 2.7, z: 0 });
    S.parts.push({ geo: CY(0.64, 0.64, 0.06, 32), color: 0xe8c862, x: 4.2, y: PLAZA_TOP + 3.16, z: 0 });
    for (const sd of [-1, 1]) S.parts.push({ geo: new THREE.TorusGeometry(0.28, 0.05, 10, 24, Math.PI), color: GOLD, x: 4.2, y: PLAZA_TOP + 2.75, z: sd * 0.62, rx: Math.PI / 2, rz: sd > 0 ? -Math.PI / 2 : Math.PI / 2 });
    S.parts.push({ geo: new THREE.OctahedronGeometry(0.2, 0), color: 0xe8c862, x: 4.2, y: PLAZA_TOP + 3.45, z: 0 });
    // a photographer's tripod in front
    S.box(0.3, 0.2, 0.2, 0x17181b, 1.0, PLAZA_TOP + 1.5, -2.4); for (const a of [0, 2.1, 4.2]) S.parts.push({ geo: B(0.03, 1.5, 0.03), color: 0x3a3d42, x: 1.0 + Math.sin(a) * 0.2, y: PLAZA_TOP + 0.72, z: -2.4 + Math.cos(a) * 0.2, rx: Math.cos(a) * 0.15, rz: -Math.sin(a) * 0.15 });
    person(S, { shirt: 0x0b2a6b, pants: 0x232a3a, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 0.6, -2.4, -Math.PI / 2 + Math.PI, 0.62);
    const [ex, ez] = S.W(2.4, 0);
    amen.push({ x: ex, z: ez, r: 2.0, kind: 't15trophy', label: '🏆 Press E — photo with the Grand Prix trophy', use: (c) => c.toast('🏆 Say "Austin"! Your photo holding up the United States Grand Prix trophy is in your phone.', 4500) });
  }
  // ---- COOL ZONE: shade, misting fans and free water (z 167..177)
  {
    const S = facingShops(-30, 172);
    tent(S, 10, 7, 0xf4f4f4, 0x1c7fd0);
    sign(S.group, 'COOL ZONE  ·  FREE WATER', '#1c7fd0', '#ffffff', 6.5, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(0.8, 1.2, 2.4, 0x1c7fd0, 5.8, 0.6, -2.6); S.box(0.85, 0.05, 2.45, 0xb9bfc7, 5.8, 1.22, -2.6); S.block(5.8, -2.6, 0.45, 1.25, 1.3);   // the refill station
    for (let k = 0; k < 3; k++) { S.box(0.06, 0.18, 0.06, 0xc8ccd0, 5.4, 1.35, -3.4 + k * 0.8); S.box(0.06, 0.06, 0.14, 0xc8ccd0, 5.36, 1.42, -3.4 + k * 0.8); }
    sign(S.group, 'REFILL HERE', '#1c7fd0', '#ffffff', 2.2, 0.35, 5.38, 1.9, -2.6, -Math.PI / 2, { lit: true });
    for (const z of [-4.2, 4.2]) {                                                                            // misting fans on posts
      S.box(0.1, 2.4, 0.1, 0x3a3d42, 1.0, 1.2, z); S.parts.push({ geo: CY(0.42, 0.42, 0.22, 24), color: 0x2b2d31, x: 0.9, y: 2.35, z, rz: Math.PI / 2 }); S.block(1.0, z, 0.1, 0.1, 2.5);
    }
    for (const z of [0.8, 3.0]) { S.box(0.5, 0.06, 1.8, 0x8a6a4a, 4.0, 0.48, z); for (const sd of [-1, 1]) S.box(0.4, 0.42, 0.08, 0x3a3d42, 4.0, 0.24, z + sd * 0.75); S.block(4.0, z, 0.25, 0.9, 0.5); }
    guest(S, 4.0, 1.0, -Math.PI / 2, 9);
    const [ex, ez] = S.W(4.8, -2.6);
    amen.push({ x: ex, z: ez, r: 1.6, kind: 't15water', label: '💧 Press E — fill up with free cold water', use: (c) => c.toast('💧 Ahh, cold water! Stay cool out there. The misting fans help too.', 3500) });
  }

  // ---- PIRELLI TYRE DISPLAY (Michael, 9 Dec 2026): the five F1 compounds on stands, a giant tyre to stand next to
  // (track side of the plaza, z 185..199, facing the shops). An 18-inch F1 tyre is 0.72 m across and 0.38 to 0.41 m wide.
  {
    const S = facingShops(-30, 192), Y = PLAZA_TOP, PY = 0xffd100;
    S.floor.push({ geo: B(8, 0.12, 14), color: 0x17181b, x: 4, y: Y + 0.06, z: 0 });
    S.box(8.02, 0.02, 0.2, PY, 4, Y + 0.125, -6.9); S.box(8.02, 0.02, 0.2, PY, 4, Y + 0.125, 6.9);
    S.box(0.3, 3.6, 14, 0x17181b, 7.6, Y + 1.8, 0); S.box(0.32, 0.4, 14, PY, 7.6, Y + 3.3, 0); S.block(7.6, 0, 0.2, 7, 3.7);
    sign(S.group, 'PIRELLI  ·  THE TYRES OF FORMULA 1', '#ffd100', '#17181b', 9, 0.38, 7.43, Y + 3.3, 0, -Math.PI / 2, { lit: true, px: 2048 });
    const C = [['SOFT', '#e8322b', 'C5'], ['MEDIUM', '#f2c12e', 'C3'], ['HARD', '#f4f4f4', 'C1'], ['INTERMEDIATE', '#2e9e4f', 'INTER'], ['WET', '#1c7fd0', 'WET']];
    const tyreGeo = (() => {                                        // one F1 tyre, turned on a lathe: tread, rounded shoulders, sidewalls, the rim's lip
      const R = 0.36, w = 0.2, pts = [];
      for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; pts.push(new THREE.Vector2(R - 0.045 + Math.sin(a) * 0.045, -w + 0.045 - Math.cos(a) * 0.045)); }
      for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; pts.push(new THREE.Vector2(R - 0.045 + Math.cos(a) * 0.045, w - 0.045 + Math.sin(a) * 0.045)); }
      pts.push(new THREE.Vector2(0.235, w - 0.01));
      return new THREE.LatheGeometry(pts, 40).rotateZ(Math.PI / 2);
    })();
    const wallMat = (name, col, code) => canvasMat(256, 256, (g) => {    // the sidewall: black, the compound's colour band, the name round it, the rim
      g.fillStyle = '#17181b'; g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
      g.strokeStyle = col; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffd100'; g.font = 'bold 22px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const text = `PIRELLI  ·  P ZERO  ·  ${name}  ·  `;
      for (let i = 0; i < text.length; i++) { const a = -Math.PI / 2 + (i / text.length) * Math.PI * 2; g.save(); g.translate(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.rotate(a + Math.PI / 2); g.fillStyle = i < 7 ? '#ffd100' : col; g.fillText(text[i], 0, 0); g.restore(); }
      g.fillStyle = '#5a5f66'; g.beginPath(); g.arc(128, 128, 84, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2b2d31'; g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; g.strokeStyle = '#8a8f96'; g.lineWidth = 8; g.beginPath(); g.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34); g.lineTo(128 + Math.cos(a) * 80, 128 + Math.sin(a) * 80); g.stroke(); }
      g.fillStyle = '#ffffff'; g.font = 'bold 26px "Segoe UI", sans-serif'; g.fillText(code, 128, 128);
    }).mat;
    const tyreMat = new THREE.MeshLambertMaterial({ color: 0x1c1d20 });
    const standTyre = (x, z, k, scale, yaw = 0) => {                // stood on its tread, sidewall to the plaza (local -x)
      const [name, col, code] = C[k], [wx, wz] = S.W(x, z), R = 0.36 * scale, wm = wallMat(name, col, code);
      const t = new THREE.Mesh(tyreGeo, tyreMat); t.scale.setScalar(scale); t.position.set(wx, gy + Y + 0.12 + R, wz); t.rotation.y = ry + yaw; t.castShadow = true; group.add(t);
      for (const sd of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(R - 0.004 * scale, 40), wm); const off = 0.201 * scale; d.position.set(wx - Math.cos(ry + yaw) * off * sd, gy + Y + 0.12 + R, wz + Math.sin(ry + yaw) * off * sd); d.rotation.y = ry + yaw - sd * Math.PI / 2; group.add(d); }
      return R;
    };
    C.forEach(([name, col], k) => {                                  // the five compounds on low black stands, a name plate under each
      const z = -6 + k * 2;
      S.box(0.9, 0.35, 0.9, 0x2b2d31, 4.6, Y + 0.12 + 0.175, z); S.box(0.92, 0.04, 0.92, PY, 4.6, Y + 0.12 + 0.37, z); S.block(4.6, z, 0.45, 0.45, 1.2);
      const [wx, wz] = S.W(4.6, z), R = 0.36;
      const t = new THREE.Mesh(tyreGeo, tyreMat); t.position.set(wx, gy + Y + 0.51 + R, wz); t.rotation.y = ry; t.castShadow = true; group.add(t);
      const wm = wallMat(name, col, C[k][2]);
      for (const sd of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(R - 0.004, 40), wm); d.position.set(wx - Math.cos(ry) * 0.201 * sd, gy + Y + 0.51 + R, wz + Math.sin(ry) * 0.201 * sd); d.rotation.y = ry - sd * Math.PI / 2; group.add(d); }
      sign(S.group, name, col, k === 2 ? '#17181b' : '#ffffff', 1.6, 0.26, 4.13, Y + 0.3, z, -Math.PI / 2, { lit: true, px: 512 });
    });
    standTyre(3.6, 5.0, 0, 4.2, 0.35);                                  // the giant soft, 3 m tall, turned a little to the plaza
    S.block(3.6, 5.0, 0.9, 1.6, 3.2);
    S.box(1.4, 0.04, 2.0, PY, 3.6, Y + 0.14, 5.0);
    // a tyre stack in blankets, as the teams keep them, and a wheel gun on the floor
    for (const [x, z] of [[6.4, -6.2], [6.4, 6.2]]) { for (let k = 0; k < 4; k++) { S.parts.push({ geo: CY(0.37, 0.37, 0.38, 24), color: k % 2 ? 0xc8102e : 0x17181b, x, y: Y + 0.12 + 0.19 + k * 0.39, z }); } S.block(x, z, 0.38, 0.38, 1.7); }
    person(S, { shirt: 0x17181b, pants: 0x17181b, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20, hatStyle: 'cap', hatColor: PY }, 2.4, -2.5, Math.PI / 2 + Math.PI, 0.63);
    const FACTS = [
      'Red is the SOFT tyre: the fastest grip, but it wears out quickest.',
      'Yellow is the MEDIUM tyre: a bit slower than the soft, and it lasts longer.',
      'White is the HARD tyre: the slowest of the three, but it can run a long way.',
      'Green is the INTERMEDIATE, for a damp track: its grooves push water away.',
      'Blue is the full WET tyre, for heavy rain. It can clear a lot of water every second!',
      'An F1 tyre is 18 inches at the rim and about 72 cm across. The teams keep them warm in blankets before they go on.',
    ];
    let f = 0;
    const [ex, ez] = S.W(2.6, 0);
    amen.push({ x: ex, z: ez, r: 2.6, kind: 't15pirelli', label: '🛞 Press E — Pirelli tyre facts', use: (c) => { c.toast('🛞 ' + FACTS[f++ % FACTS.length], 5000); } });
  }

  // ---- F2 AND F4 SIT-IN (Michael, 9 Dec 2026: "an area where you can get in a F2 and F4 car and get a drivers pov. The
  // car does not move around with you in it."): the two cars parked side by side on a kerbed pad between the last food
  // truck and the stage (z 177.8..184.6), noses to the plaza. E climbs in: you look out from the driver's seat, and the
  // car stays where it is. E again to climb out.
  {
    const S = at(181.2), Y = PLAZA_TOP;
    S.floor.push({ geo: B(7.0, 0.1, 6.8), color: 0x3a3d42, x: 3.8, y: Y + 0.05, z: 0 });
    for (let k = 0; k < 14; k++) S.box(0.5, 0.06, 0.25, k % 2 ? 0xc8102e : 0xf4f4f4, 0.55 + k * 0.5, Y + 0.13, -3.28);   // kerbs along both sides
    for (let k = 0; k < 14; k++) S.box(0.5, 0.06, 0.25, k % 2 ? 0xc8102e : 0xf4f4f4, 0.55 + k * 0.5, Y + 0.13, 3.28);
    S.box(0.14, 2.6, 6.4, 0x17181b, 7.3, Y + 1.3, 0); S.block(7.3, 0, 0.1, 3.2, 2.6);
    sign(S.group, 'SIT IN AN F2 OR F4 CAR', '#c8102e', '#ffffff', 6.0, 0.6, 7.22, Y + 2.1, 0, -Math.PI / 2, { lit: true });
    sign(S.group, "THE DRIVER'S VIEW · PRESS E BY THE COCKPIT", '#17181b', '#ffffff', 6.0, 0.32, 7.22, Y + 1.6, 0, -Math.PI / 2, { lit: true });
    const CARS = [
      { era: 'f2', z: -1.9, base: 0x0a2a5e, accent: 0xf2c12e, number: 1, helmet: 0xf2c12e, name: 'F2 car', plate: 'FORMULA 2 · 620 HP · 5.2 m', blurb: 'The last step before F1: 620 horsepower and the same halo as the F1 cars.' },
      { era: 'f4', z: 1.9, base: 0xf4f4f4, accent: 0xc8102e, number: 15, helmet: 0xc8102e, name: 'F4 car', plate: 'FORMULA 4 · 180 HP · 4.5 m', blurb: 'Where young drivers start after karting: a smaller, lighter car with 180 horsepower.' },
    ];
    for (const c of CARS) {
      const car = buildF1Car({ era: c.era, base: c.base, accent: c.accent, style: 1, number: c.number, helmet: c.helmet, wheels: 'fixed' });
      const [wx, wz] = S.W(3.6, c.z); car.position.set(wx, gy + Y + 0.1, wz); car.rotation.y = ry - Math.PI / 2; group.add(car);
      S.block(3.6, c.z, 2.6, 0.9, 1.0);
      sign(S.group, c.plate, '#17181b', '#ffffff', 1.8, 0.28, 0.4, Y + 0.55, c.z, -Math.PI / 2, { lit: true, px: 512 });
      S.box(0.1, 0.5, 1.9, 0x2b2d31, 0.46, Y + 0.35, c.z);
      // the seat and the eye at the driver's head from the car's own shape (as the Grand Prix Collection garages'
      // cockpitRide does); the eye a little lower than there, so you look out under the halo's top bar
      const E = car.userData.era || {}, head = E.head || [0.84, -0.06], [bx, bz] = S.W(-1.6, c.z - 2);
      const ride = { name: c.name, emoji: '🏎', quiet: true, board: { x: bx, z: bz, y: gy + Y }, mounts: [car], camDist: 5,
        seat: { x: 0, y: Math.max(0.1, head[0] - 0.75), z: head[1] - 0.05 }, eye: new THREE.Vector3(0, head[0] - 0.04, head[1] + 0.02) };
      const side = c.z < 0 ? -1 : 1, [ex, ez] = S.W(3.9, c.z + side * 1.5);
      amen.push({ x: ex, z: ez, r: 1.6, kind: 't15sitin', label: `🏎️ Press E — climb into the ${c.name}`, use: (ctx) => {
        if (!ctx.boardRide) { ctx.toast(`🏎️ ${c.blurb}`, 4000); return; }
        ctx.boardRide(ride); ctx.toast(`🏎️ You're in the ${c.name}! ${c.blurb} Look around, then press E to climb out.`, 6500);
      } });
    }
    guest(S, -0.9, 0.2, Math.PI / 2, 5);
  }

  // ---- C O _ A: human-size letters with the T left out (Michael, 9 Dec 2026): stand in the gap, press E, strike the T
  // pose, and an automatic photo is taken. Track side of the plaza, z 142..150, facing the shops.
  const letters = (() => {
    const S = facingShops(-34, 146), Y = PLAZA_TOP, H = 2.0, LX = 2.0, DEPTH = 0.45, RED = 0xc8102e;
    const ring = (rx, ry, ix, iy, a0, a1) => {                       // a C (a0..a1 is the part of the ring that is there) or an O (whole)
      const sh = new THREE.Shape();
      if (a1 - a0 >= Math.PI * 2 - 1e-6) { sh.absellipse(0, 0, rx, ry, 0, Math.PI * 2, false); const h = new THREE.Path(); h.absellipse(0, 0, ix, iy, 0, Math.PI * 2, true); sh.holes.push(h); return sh; }
      sh.absellipse(0, 0, rx, ry, a0, a1, false); sh.absellipse(0, 0, ix, iy, a1, a0, true); sh.closePath(); return sh;
    };
    const shapeA = () => {
      const sh = new THREE.Shape([[-0.8, -1], [-0.2, 1], [0.2, 1], [0.8, -1], [0.42, -1], [0.29, -0.5], [-0.29, -0.5], [-0.42, -1]].map(([x, y]) => new THREE.Vector2(x, y)));
      sh.holes.push(new THREE.Path([[-0.17, -0.15], [0.17, -0.15], [0, 0.42]].map(([x, y]) => new THREE.Vector2(x, y))));
      return sh;
    };
    const ex = (sh) => new THREE.ExtrudeGeometry(sh, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 36 });
    const letter = (sh, z) => {                                       // shape x -> along the row (local z), y up, its depth toward the track (local +x)
      S.parts.push({ geo: ex(sh), color: RED, x: LX + DEPTH / 2, y: Y + 0.3 + H / 2, z, ry: -Math.PI / 2 });
      S.box(DEPTH + 0.5, 0.3, 1.9, 0xf4f4f4, LX, Y + 0.15, z); S.block(LX, z, (DEPTH + 0.5) / 2, 0.95, Y + 0.3 + H);
    };
    // reading from the plaza (looking toward the track, +x), right is local +z: C, O, (T), A
    letter(ring(0.8, 1.0, 0.42, 0.62, Math.PI * 0.22, Math.PI * 1.78), -3.15);
    letter(ring(0.8, 1.0, 0.42, 0.62, 0, Math.PI * 2), -1.05);
    letter(shapeA(), 3.15);
    // the gap: a T painted on the ground and a small sign
    S.box(1.6, 0.02, 0.34, RED, LX - 0.6, Y + 0.012, 1.05); S.box(0.34, 0.02, 1.4, RED, LX - 0.6 - 0.7 + 0.17, Y + 0.012, 1.05);
    S.box(0.5, 0.012, 2.0, 0xf4f4f4, LX, Y + 0.012, 1.05);
    sign(S.group, 'BE THE T!  ·  PRESS E', '#c8102e', '#ffffff', 1.8, 0.3, LX + 0.4, Y + 0.25, 1.05 + 1.3, -Math.PI / 2, { lit: true, px: 512 });
    // where you stand, facing the plaza (local -x), and the camera that takes the photo, 9 m out
    const [mx, mz] = S.W(LX, 1.05), [fx, fz] = S.W(LX - 1.0, 1.05);
    const mount = new THREE.Object3D(); mount.position.set(mx, gy + Y, mz); mount.rotation.y = Math.atan2(fx - mx, fz - mz); group.add(mount);
    const ride = { name: 'TX Speedway letters', emoji: '📸', quiet: true, pose: 'tpose', board: { x: fx, z: fz - 2, y: gy + Y }, mounts: [mount], seat: { x: 0, y: 0, z: 0 }, camDist: 6 };
    const cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.1, 2000);
    { const [cx, cz] = S.W(LX - 9, 0.2), [tx, tz] = S.W(LX, 0.2); cam.position.set(cx, gy + Y + 1.7, cz); cam.lookAt(tx, gy + Y + 1.25, tz); cam.updateMatrixWorld(); }
    let pending = null;
    const [ax, az] = S.W(LX - 0.9, 1.05);
    amen.push({ x: ax, z: az, r: 1.4, kind: 't15cota', label: '📸 Press E — be the T in TX Speedway (automatic photo)', use: (c) => {
      if (pending) return;
      if (c.boardRide) c.boardRide(ride);
      c.toast('📸 Arms out wide, you are the T! Smile… 3… 2… 1…', 2600);
      pending = { t: 0, c, shot: false };
    } });
    return {
      cam, ride, mount,
      update(dt) {
        if (!pending) return;
        pending.t += dt;
        const T = typeof window !== 'undefined' && window.TCNM;
        if (!pending.shot && pending.t > 1.6) {
          pending.shot = true;
          cam.aspect = T && T.renderer ? T.renderer.domElement.width / Math.max(1, T.renderer.domElement.height) : 16 / 9; cam.updateProjectionMatrix();
          if (T && T.photoMode && T.photoMode.shootFrom) T.photoMode.shootFrom(cam, 'C O T A  ·  Turn 15 Fan Fest');
          pending.c.toast('📸 Click! You completed TX Speedway. Press 💾 Save on the photo to keep it.', 5000);
        }
        if (pending.t > 2.6) { if (T && T.exitRide) T.exitRide(); pending = null; }
      },
    };
  })();

  // ---- FAN FEST STAGE (z 186..208): a stage with a big screen, facing the plaza
  const stage = (() => {
    const S = at(197), Y = PLAZA_TOP, DH = 1.4;
    S.box(10, DH, 22, 0x2b2d31, 5.5, Y + DH / 2, 0); S.box(10.1, 0.06, 22.1, 0x17181b, 5.5, Y + DH + 0.03, 0); S.block(5.5, 0, 5, 11, Y + DH + 0.1);
    S.box(0.06, DH, 22, 0x0b2a6b, 0.47, Y + DH / 2, 0);                                                     // the skirt
    for (const [x, z] of [[0.4, -11.3], [0.4, 11.3], [10.6, -11.3], [10.6, 11.3]]) {                        // four truss towers
      S.box(0.5, 9.2, 0.5, 0x8a8f96, x, Y + 4.6, z); S.block(x, z, 0.3, 0.3, 9.2);
      for (let y = 0.6; y < 9; y += 0.6) S.box(0.52, 0.04, 0.52, 0x5a5f66, x, Y + y, z);
    }
    for (const x of [0.4, 10.6]) S.box(0.5, 0.6, 23.1, 0x8a8f96, x, Y + 9.0, 0);
    for (const z of [-11.3, 11.3]) S.box(10.7, 0.6, 0.5, 0x8a8f96, 5.5, Y + 9.0, z);
    S.parts.push({ geo: B(12, 0.08, 24), color: 0x17181b, x: 5.5, y: Y + 9.6, z: 0, rz: 0.06 });          // the roof
    S.box(0.2, 6.4, 13.4, 0x17181b, 10.2, Y + DH + 3.6, 0);                                                  // the screen's frame
    for (const sd of [-1, 1]) { S.box(0.6, 3.0, 0.6, 0x17181b, 0.9, Y + 6.5, sd * 10.4); }                 // speakers hung at the front corners
    for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) S.box(1.0, 1.2, 1.0, 0x17181b, 1.0, Y + DH + 0.6 + k * 1.2, sd * 9.6);   // speaker stacks on the deck
    for (let k = 0; k < 8; k++) S.parts.push({ geo: CY(0.12, 0.16, 0.3, 14), color: [0xff6a13, 0x1747c4, 0xc8102e, 0xffc52e][k % 4], x: 0.6, y: Y + 8.55, z: -9 + k * 2.55, rz: 0.5 });   // spotlights
    S.box(0.8, 0.9, 1.6, 0x2b2d31, 6.5, Y + DH + 0.45, 0); S.box(0.82, 0.04, 1.62, 0x8a8f96, 6.5, Y + DH + 0.92, 0);   // the DJ table
    for (const z of [-2.2, 2.2]) { S.box(0.35, 0.75, 0.35, 0x8a8f96, 3.5, Y + DH + 0.375, z); }             // stools for the Q&A
    sign(S.group, 'TURN 15 FAN FEST STAGE', '#0b2a6b', '#ffffff', 10, 0.9, 0.12, Y + DH - 0.55, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the barrier and the sound desk out on the plaza
    for (let z = -10; z <= 10; z += 2) S.box(0.1, 1.1, 2.0, 0xb9bfc7, -3, Y + 0.55, z);
    S.block(-3, 0, 0.08, 10, 1.1);
    // screen and the people on stage
    const scr = canvasMat(1024, 480, () => {}, true);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(13, 6.1), scr.mat); const [sx, sz] = S.W(9.98, 0); sm.position.set(sx, gy + Y + DH + 3.6, sz); sm.rotation.y = ry - Math.PI / 2; group.add(sm);
    const onStage = [person(S, { shirt: 0x17181b, pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 3.5, -2.2, -Math.PI / 2, 0.64), person(S, { shirt: 0x17181b, pants: 0x232a3a, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20 }, 3.5, 2.2, -Math.PI / 2, 0.64)];
    const dj = person(S, { shirt: HW_ORANGE, pants: 0x232a3a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20, hatStyle: 'cap', hatColor: 0x17181b }, 7.3, 0, -Math.PI / 2, 0.64);
    for (const r of [...onStage, dj]) r.root.parent.position.y += DH;
    // the crowd on the plaza, facing the stage
    for (let k = 0; k < 14; k++) guest(S, -5 - (k % 4) * 1.6 - rnd() * 0.5, -8 + Math.floor(k / 4) * 4.2 + rnd() * 1.2, Math.PI / 2 + (rnd() - 0.5) * 0.4, k);
    // ---- the night acts (7, 8 and 9 PM): each has its own players and gear, shown only while it is on
    const Yd = Y + DH, T0 = Yd;
    const actGroup = () => { const g = new THREE.Group(); g.visible = false; S.detail.add(g); return g; };
    const gear = (g, parts) => { const m = new THREE.Mesh(mergeParts(parts), INTERIOR_MAT); m.castShadow = true; g.add(m); };
    const micStand = (P, x, z) => { P.push({ geo: CY(0.16, 0.16, 0.03, 16), color: 0x17181b, x, y: T0 + 0.015, z }, { geo: CY(0.015, 0.015, 1.5, 8), color: 0x8a8f96, x, y: T0 + 0.75, z }, { geo: CY(0.025, 0.02, 0.14, 10), color: 0x2b2d31, x: x - 0.06, y: T0 + 1.52, z, rz: 1.2 }); };
    const guitar = (P, x, z, body, w = 1) => {                         // held across the player's front (players face -x)
      P.push({ geo: CY(0.17 * w, 0.17 * w, 0.08, 18), color: body, x: x - 0.22, y: T0 + 0.98, z: z + 0.06, rx: Math.PI / 2, ry: 0, rz: 0 });
      P.push({ geo: CY(0.13 * w, 0.13 * w, 0.081, 18), color: body, x: x - 0.22, y: T0 + 1.16, z: z - 0.1, rx: Math.PI / 2 });
      P.push({ geo: B(0.04, 0.05, 0.62), color: 0x5a3a1e, x: x - 0.24, y: T0 + 1.22, z: z - 0.42, rx: -0.5 });
    };
    const look = (k, o) => ({ shirt: 0x2b2d31, pants: 0x232a3a, skin: SKIN[k % 4], hair: [0x1a1a1e, 0x6b3a1e, 0x3a2a1c, 0xc9a25a][k % 4], shoes: 0x1c1c20, ...o });
    const player = (g, lk, x, z, face, sit = false) => {
      const rig = person({ detail: g }, lk, x, z, face, 0.64), h = rig.root.parent; h.position.y = T0 + (sit ? -0.42 : 0);
      if (sit) { rig.legL.rotation.x = rig.legR.rotation.x = -1.45; settleHuman(rig, 1); }
      return { rig, h, y0: h.position.y, sit };
    };
    const acts = {};
    { // COUNTRY: Wade Callahan & the Hill Country Band — singer with an acoustic guitar, lead guitar, bass, drums, pedal steel
      const g = actGroup(), P = [];
      micStand(P, 1.9, 0); micStand(P, 2.4, -4); micStand(P, 2.4, 4);
      P.push({ geo: B(3.0, 0.4, 3.0), color: 0x17181b, x: 7.6, y: T0 + 0.2, z: -5 });                                       // drum riser
      const D = T0 + 0.4;
      P.push({ geo: CY(0.3, 0.3, 0.4, 20), color: 0xb8322a, x: 6.9, y: D + 0.32, z: -5, rz: Math.PI / 2 }, { geo: CY(0.31, 0.31, 0.02, 20), color: 0xf4f4f4, x: 6.69, y: D + 0.32, z: -5, rz: Math.PI / 2 });   // bass drum
      for (const [x, z, r, h] of [[6.9, -4.4, 0.17, 0.15], [7.0, -5.5, 0.14, 0.2], [7.0, -4.75, 0.14, 0.2], [7.3, -3.9, 0.2, 0.3]]) { P.push({ geo: CY(r, r, h, 18), color: x === 6.9 ? 0xd9dde2 : 0xb8322a, x, y: D + 0.62, z }, { geo: CY(0.012, 0.012, 0.6, 6), color: 0x8a8f96, x, y: D + 0.3, z }); }
      for (const [x, z, y] of [[6.9, -6.1, 1.25], [7.1, -3.6, 1.15], [6.85, -4.0, 0.95]]) P.push({ geo: CY(0.24, 0.24, 0.012, 22), color: 0xd4af37, x, y: D + y, z, rz: 0.15 }, { geo: CY(0.012, 0.012, y, 6), color: 0x8a8f96, x, y: D + y / 2, z });
      P.push({ geo: CY(0.18, 0.18, 0.55, 14), color: 0x17181b, x: 7.8, y: D + 0.28, z: -5 });                              // drum stool
      for (const [z, c] of [[-1.6, 0x2b2d31], [1.8, 0x6b3a1e]]) P.push({ geo: B(0.45, 0.9, 0.75), color: c, x: 8.9, y: T0 + 0.45, z }, { geo: B(0.02, 0.7, 0.6), color: 0x8a7a5a, x: 8.66, y: T0 + 0.47, z });   // amps
      P.push({ geo: B(0.4, 0.08, 1.1), color: 0x3a2418, x: 4.8, y: T0 + 0.72, z: 6 }); for (const dz of [-0.45, 0.45]) P.push({ geo: B(0.05, 0.7, 0.05), color: 0x2b2d31, x: 4.8, y: T0 + 0.35, z: 6 + dz });   // the pedal steel
      P.push({ geo: CY(0.17, 0.17, 0.48, 12), color: 0x2b2d31, x: 5.5, y: T0 + 0.24, z: 6 });
      guitar(P, 2.5, 0, 0xc98a3a); guitar(P, 3.0, -4, 0xb8322a); guitar(P, 3.0, 4, 0x17181b, 1.05);
      gear(g, P);
      const band = [
        player(g, look(1, { shirt: 0x6b3a1e, pants: 0x35415c, hatStyle: 'cowboy', hatColor: 0x3a2418 }), 2.5, 0, -Math.PI / 2),
        player(g, look(2, { shirt: 0x8a1c1c, hatStyle: 'cowboy', hatColor: 0xc9a25a }), 3.0, -4, -Math.PI / 2),
        player(g, look(0, { shirt: 0x17181b }), 3.0, 4, -Math.PI / 2),
        player(g, look(3, { shirt: 0xf4f4f4, hatStyle: 'cap', hatColor: 0x17181b }), 7.8, -5, -Math.PI / 2, true),
        player(g, look(1, { shirt: 0x35415c, hatStyle: 'cowboy', hatColor: 0x6b3a1e }), 5.5, 6, -Math.PI / 2, true),
      ];
      band[3].h.position.y += 0.4; band[3].y0 += 0.4;                                                                 // (the drummer is up on the riser)
      for (const b of band.slice(0, 3)) { b.rig.armL.rotation.set(-0.9, 0, -0.5); b.rig.armR.rotation.set(-0.5, 0, 0.3); }
      acts.country = { g, ppl: band, beam: [0xffb347, 0xff6a13, 0xffe3a0] };
    }
    { // DRIVER SONGS: Benny Box-Box sings his songs about the drivers, a DJ and two dancers, LED strip along the front
      const g = actGroup(), P = [];
      micStand(P, 1.9, 0);
      const cols = [0xff4fb0, 0x38bdf8, 0xffc52e, 0x7a3fb0, 0x2ee6a6];
      for (let k = 0; k < 20; k++) P.push({ geo: B(0.12, 0.12, 0.9), color: cols[k % cols.length], x: 0.62, y: Y + DH - 0.2, z: -9.5 + k * 1.0 });
      gear(g, P);
      const singer = player(g, look(2, { shirt: 0xc8102e, pants: 0xf4f4f4, hatStyle: 'cap', hatColor: 0xffc52e }), 2.4, 0, -Math.PI / 2);
      const d1 = player(g, look(0, { shirt: 0xff4fb0, pants: 0x17181b }), 3.6, -5, -Math.PI / 2), d2 = player(g, look(3, { shirt: 0x38bdf8, pants: 0x17181b }), 3.6, 5, -Math.PI / 2);
      singer.rig.armR.rotation.set(-1.6, 0, 0.2); singer.mic = true;
      acts.driverpop = { g, ppl: [singer, d1, d2], dancers: [d1, d2], dj: true, beam: [0xff4fb0, 0x38bdf8, 0x7a3fb0] };
    }
    { // FILM SCORE: The Apex Symphony Orchestra — a conductor on a podium, strings on chairs with stands, timpani at the back
      const g = actGroup(), P = [], ppl = [];
      P.push({ geo: B(0.9, 0.25, 0.9), color: 0x17181b, x: 1.6, y: T0 + 0.125, z: 0 });
      const seats = [];
      for (const [x, n] of [[3.6, 5], [5.4, 5], [7.2, 4]]) for (let k = 0; k < n; k++) seats.push([x, -((n - 1) / 2) * 2.1 + k * 2.1]);
      seats.forEach(([x, z], k) => {
        P.push({ geo: B(0.42, 0.05, 0.42), color: 0x17181b, x, y: T0 + 0.45, z }, { geo: B(0.05, 0.45, 0.42), color: 0x17181b, x: x + 0.2, y: T0 + 0.7, z });
        for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) P.push({ geo: B(0.03, 0.45, 0.03), color: 0x2b2d31, x: x + dx, y: T0 + 0.22, z: z + dz });
        P.push({ geo: CY(0.012, 0.012, 1.05, 6), color: 0x2b2d31, x: x - 0.7, y: T0 + 0.52, z }, { geo: B(0.02, 0.32, 0.44), color: 0x17181b, x: x - 0.7, y: T0 + 1.12, z, rz: -0.35 });   // music stand
        if (k >= 10) { P.push({ geo: B(0.12, 0.62, 0.36), color: 0x6b3a1e, x: x - 0.28, y: T0 + 0.62, z: z - 0.05, rz: 0.15 }, { geo: B(0.04, 0.6, 0.05), color: 0x17181b, x: x - 0.32, y: T0 + 1.18, z: z - 0.05, rz: 0.15 }); }   // cellos in the back row
        const p = player(g, look(k, { shirt: 0x17181b, pants: 0x17181b }), x, z, -Math.PI / 2, true);
        if (k < 10) { p.rig.armL.rotation.set(-1.4, 0, -0.6); p.rig.armR.rotation.set(-1.0, 0, 0.25); p.bow = true; P.push({ geo: B(0.06, 0.04, 0.36), color: 0x8a4a1e, x: x - 0.28, y: T0 + 1.02, z: z - 0.28, rx: 0.4 }); }
        else { p.rig.armR.rotation.set(-0.7, 0, 0.1); p.bow = true; }
        ppl.push(p);
      });
      for (const z of [-3, 3]) P.push({ geo: CY(0.42, 0.32, 0.55, 22), color: 0xb87333, x: 9.1, y: T0 + 0.55, z }, { geo: CY(0.43, 0.43, 0.02, 22), color: 0xe9e2d0, x: 9.1, y: T0 + 0.83, z });   // timpani
      gear(g, P);
      const cond = player(g, look(2, { shirt: 0x17181b, pants: 0x17181b, hair: 0xd8d8d8 }), 1.6, 0, Math.PI / 2);
      cond.h.position.y += 0.25; cond.y0 += 0.25; cond.conductor = true;
      ppl.push(cond);
      acts.score = { g, ppl, beam: [0xfff1c8, 0xd4af37, 0x9fd0ff] };
    }
    // the light beams: six cones from the front truss that sweep while a night act plays
    const beamMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beams = [];
    for (let k = 0; k < 6; k++) {
      const piv = new THREE.Group(), [bx, bz] = S.W(0.7, -8.5 + k * 3.4); piv.position.set(bx, gy + Y + 8.5, bz); piv.rotation.y = ry;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 10, 20, 1, true), beamMat(0xffffff)); cone.position.y = -5; piv.add(cone);
      piv.visible = false; group.add(piv); beams.push({ piv, cone, k });
    }
    return { S, scr, onStage, dj, last: '', acts, beams, act: null, t: 0 };
  })();
  // the sound desk: a small tent on the plaza in front of the stage
  {
    const S = facingShops(-22, 199);
    S.box(1.2, 1.0, 2.4, 0x2b2d31, 1.4, PLAZA_TOP + 0.5, 0); S.box(1.0, 0.1, 2.2, 0x5a5f66, 1.4, PLAZA_TOP + 1.05, 0); S.block(1.4, 0, 0.6, 1.2, 1.1);
    for (const sd of [-1, 1]) S.box(0.1, 2.6, 0.1, 0xd8d8d8, sd > 0 ? 0 : 2.8, PLAZA_TOP + 1.3, sd * 1.7);
    S.box(3.2, 0.08, 3.8, 0x17181b, 1.4, PLAZA_TOP + 2.62, 0);
    person(S, { shirt: 0x17181b, pants: 0x232a3a, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 2.3, 0, -Math.PI / 2, 0.62);
  }
  // what is on the stage, by the game's clock. Driver Q&As only while the drivers are at the circuit (cotaweekend.js).
  const QA = TEAMS.flatMap((t) => t.drivers.map(([name]) => ({ name, t })));
  const slotAt = (wk, day, hour) => {
    const atCircuit = wk ? wk.drivers === 'circuit' : true;
    if (hour >= 9 && hour < 10) return { what: 'MORNING DJ SET', who: 'DJ Lone Star', dj: true };
    if (hour >= 10.5 && hour < 11.25) return { what: 'PIT CREW Q&A', who: 'How to change four tyres in two seconds', crew: true };
    if (hour >= 12.5 && hour < 13.25 && atCircuit) { const k = ((wk ? wk.weekendNo : 1) * 3 + day * 2) % QA.length, a = QA[k], b = QA[(k + 11) % QA.length]; return { what: 'DRIVER Q&A', who: `${a.name} and ${b.name}`, drivers: [a, b] }; }
    if (hour >= 13.5 && hour < 14) return { what: 'HOT WHEELS RACE-OFF', who: 'Kids race at the Mega Loop', dj: true };
    if (hour >= 17.5 && hour < 18.25 && atCircuit) { const k = ((wk ? wk.weekendNo : 1) * 5 + day * 3 + 7) % QA.length, a = QA[k], b = QA[(k + 5) % QA.length]; return { what: 'DRIVER Q&A', who: `${a.name} and ${b.name}`, drivers: [a, b] }; }
    if (hour >= 19 && hour < 20) return { what: 'LIVE: COUNTRY NIGHT', who: 'Wade Callahan & the Hill Country Band', act: 'country' };
    if (hour >= 20 && hour < 21) return { what: 'LIVE: SONGS ABOUT THE DRIVERS', who: 'Benny Box-Box', act: 'driverpop' };
    if (hour >= 21 && hour < 22) return { what: 'LIVE: THE FILM-SCORE SHOW', who: 'The Apex Symphony Orchestra', act: 'score' };
    if (hour >= 15 && hour < 17) return { what: 'DJ SET', who: 'DJ Turn Fifteen', dj: true };
    return null;
  };
  const nextSlot = (wk, day, hour) => { const now = slotAt(wk, day, hour); for (let h = Math.floor(hour * 4) / 4 + 0.25; h < 24; h += 0.25) { const s = slotAt(wk, day, h); if (s && (!now || s.what + s.who !== now.what + now.who)) return { ...s, at: h }; } return null; };   // (the next different thing)
  const fmt = (h) => { const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };
  const drawStage = (s, nx, day) => {
    const g = stage.scr.canvas.getContext('2d'), w = 1024, h = 480;
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0b2a6b'); bg.addColorStop(1, '#c8102e'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 12; k++) g.fillRect(k * 90 - 40, 0, 30, h);
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 40px "Segoe UI", sans-serif'; g.fillText(`TURN 15 FAN FEST · ${day ? day.toUpperCase() : 'RACE WEEKEND'}`, w / 2, 64);
    const fit = (text, px, weight, fam, y) => { let f = px; do { g.font = `${weight} ${f}px ${fam}`; f -= 4; } while (g.measureText(text).width > w - 60 && f > 20); g.fillText(text, w / 2, y); };   // (shrunk to fit the screen)
    fit(s ? s.what : 'UP NEXT', 96, '900', '"Arial Black", "Segoe UI", sans-serif', 210);
    g.fillStyle = '#ffc52e'; fit(s ? s.who : (nx ? `${nx.what} at ${fmt(nx.at)}` : 'See you tomorrow!'), 50, 'bold', '"Segoe UI", sans-serif', 290);
    if (s && nx) { g.fillStyle = '#ffffff'; fit(`Next: ${nx.what} at ${fmt(nx.at)}`, 34, 'bold', '"Segoe UI", sans-serif', 400); }
    stage.scr.tex.needsUpdate = true;
  };
  let lastWk = null;
  const showSlot = (wk) => {
    const day = wk ? wk.day : 1, hour = wk ? wk.hour : 12;
    const s = slotAt(wk, day, hour), nx = nextSlot(wk, day, hour), key = (s ? s.what + s.who : '-') + '|' + (nx ? nx.what + nx.at : '-') + '|' + day;
    if (key === stage.last) return; stage.last = key;
    drawStage(s, nx, wk ? DAY_NAMES[day - 1] : '');
    for (const r of stage.onStage) r.root.parent.visible = !!(s && (s.drivers || s.crew));
    stage.dj.root.parent.visible = !!(s && (s.dj || s.act === 'driverpop'));
    stage.act = s && s.act ? stage.acts[s.act] : null;
    for (const [k, a] of Object.entries(stage.acts)) a.g.visible = !!(s && s.act === k);
    stage.beams.forEach((b) => { b.piv.visible = !!stage.act; if (stage.act) b.cone.material.color.setHex(stage.act.beam[b.k % 3]); });
    if (s && s.drivers) s.drivers.forEach((d, k) => dressRig(stage.onStage[k], { shirt: d.t.c[0], pants: 0x232a3a, skin: SKIN[(k + day) % 4], hair: 0x3a2a1c, shoes: 0x1c1c20, hatStyle: 'cap', hatColor: d.t.c[1] }));
    if (s && s.crew) stage.onStage.forEach((r, k) => dressRig(r, { shirt: 0xff8000, pants: 0x17181b, skin: SKIN[k + 1], hair: 0x1a1a1e, shoes: 0x1c1c20 }));
  };
  showSlot(null);
  {
    const [ex, ez] = stage.S.W(-4.2, 0);
    amen.push({ x: ex, z: ez, r: 3.0, kind: 't15stage', label: '🎤 Press E — what is on at the stage', use: (c) => {
      const wk = lastWk, day = wk ? wk.day : 1, hour = wk ? wk.hour : 12, s = slotAt(wk, day, hour), nx = nextSlot(wk, day, hour);
      c.toast(s ? `🎤 On stage now: ${s.what} · ${s.who}.${nx ? ` Next: ${nx.what} at ${fmt(nx.at)}.` : ''}` : `🎤 Nothing on right now.${nx ? ` Next: ${nx.what} at ${fmt(nx.at)}.` : ' Come back tomorrow!'}`, 5000);
    } });
  }

  // the act on stage moves: the band sways, the singer bobs, the dancers dance, the conductor beats time, the bows saw;
  // the beams sweep. (Only the act that is on, and only while the fest is being updated, i.e. someone is near.)
  const animateAct = (dt) => {
    const a = stage.act; if (!a) return;
    const t = (stage.t += dt);
    for (const [i, p] of a.ppl.entries()) {
      const ph = t * 2 * Math.PI * (a === stage.acts.score ? 1.0 : a === stage.acts.country ? 0.87 : 1.0) + i * 0.7;
      if (p.conductor) { p.rig.armR.rotation.set(-1.5 + 0.45 * Math.sin(ph), 0, 0.35 + 0.2 * Math.cos(ph)); p.rig.armL.rotation.set(-1.2 + 0.2 * Math.sin(ph * 0.5), 0, -0.4); continue; }
      if (p.bow) { p.rig.armR.rotation.z = 0.25 + 0.3 * Math.sin(ph * 0.5); continue; }
      if (a.dancers && a.dancers.includes(p)) { p.h.position.y = p.y0 + Math.abs(Math.sin(ph)) * 0.12; p.rig.armL.rotation.set(-2.6 + 0.4 * Math.sin(ph), 0, -0.3); p.rig.armR.rotation.set(-2.6 - 0.4 * Math.sin(ph), 0, 0.3); p.h.rotation.y = -Math.PI / 2 + 0.4 * Math.sin(ph * 0.5); continue; }
      if (!p.sit) p.h.position.y = p.y0 + Math.abs(Math.sin(ph)) * 0.04;
      if (!p.sit && !p.mic) p.rig.armR.rotation.z = 0.3 + 0.15 * Math.sin(ph * 2);
    }
    for (const b of stage.beams) { b.piv.rotation.x = 0.35 * Math.sin(t * 0.6 + b.k); b.piv.rotation.z = -0.35 + 0.3 * Math.sin(t * 0.45 + b.k * 1.7); }
  };
  // live music: standing within 70 m of the stage while an act is on plays its songs (the phone's Music app, as
  // "LIVE"); walking 90 m away stops them. Music you chose yourself is never interrupted.
  const SETS = { country: ['lone-star-lap', 'hill-country-night'], driverpop: ['sixteen-in-red', 'papaya-sunrise'], score: ['turn-fifteen', 'under-the-lights'] };
  const stageXZ = stage.S.W(-6, 0); let liveOn = null;
  const liveMusic = (cam) => {
    const mu = (typeof window !== 'undefined' && (window.__tcnm_music || (window.TCNM && window.TCNM.music))) || null; if (!mu || !mu.live) return;
    const s = lastWk ? slotAt(lastWk, lastWk.day, lastWk.hour) : null;
    const d = cam ? Math.hypot(cam.x - stageXZ[0], cam.z - stageXZ[1]) : Infinity;
    const want = s && s.act && d < (liveOn === s.act ? 90 : 70) ? s.act : null;
    if (want === liveOn) return;
    liveOn = want; mu.live(want ? SETS[want] : null, want ? s.who : null);
  };

  const [sx, sz] = pt(-14, 150);
  return {
    loop, stage, slotAt, letters, spot: { x: sx, z: sz }, hotwheels: (() => { const [x, z] = pt(-6, 116); return { x, z }; })(),
    update(dt, wk, cam) { lastWk = wk || lastWk; loop.update(dt); letters.update(dt); if (wk) showSlot(wk); animateAct(dt); liveMusic(cam); },
    far() { liveMusic(null); },
  };
}
