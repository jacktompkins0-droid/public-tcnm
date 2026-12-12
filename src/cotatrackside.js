// cotatrackside.js — poster shops and Turbo Attacks trading card stores at the Texas Speedway (the owner's
// brief, 5 Dec 2026, items 5 and 6). Four walk-in buildings, outside the paddock, in two places:
//
//   fan zone row (the south edge of the fan zone, next along from the PIT STOP SIM; fronts at n -237, facing the fan zone):
//     PIT LANE POSTERS        a 291..315   every team's front wing and every whole car, as replica posters
//     TURBO ATTACKS · FAN ZONE a 324..352  the trading card store: packs of 11, 22, 50, 100 and 1000 at the counter,
//                                          sorting tables, the Collector's Wall with the cards you kept
//   trackside (behind the west end of the main grandstand, between it and the fence; fronts at n -64, facing the plaza):
//     TRACKSIDE POSTERS       a -482..-458 the 2026 cars whole and their front wings, plus ten legends of the past
//     TURBO ATTACKS · TRACKSIDE a -524..-496 the second card store, the same counter and its own Collector's Wall
//
// The shells, shelves, tills and clerks are cotafans.js's (site, shell, storeAtBack); the posters are storeplay.js's
// (posterTexture draws the real car, or its front wing cut out of the real car, from gfx/f1car.js); the cards are
// turbocards.js. Every poster sold here is an ordinary shop item with look 'poster', so it goes in the backpack, can be
// held up (X) and hung wherever posters go. Placed in the straight's own measure (cotalayout.js at(a, n)), so the shops
// move with the circuit.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { site, shell, storeAtBack, person, SKIN } from './cotafans.js';
import { extendShop, productBaker, makeOf } from './shop.js';
import { POSTERS, posterTexture } from './storeplay.js';
import { sign } from './terminal.js';
import { TEAMS, T_RACING } from './cotarace.js';
import { CARDS, PACKS } from './turboattacks.js';
import { getTurboCards } from './turbocards.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();
const FLOOR = 0.3;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const dark = (c, k = 0.35) => hex((((c >> 16) & 255) * k) << 16 | (((c >> 8) & 255) * k) << 8 | ((c & 255) * k));
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

// ------------------------------------------------------------------ the posters
// front wing replica and whole-car replica posters for every team (and T Racing), and ten legends whole
const LEGEND_POSTERS = [
  ['mp4_4', 'Papaya Racing MP4/4', 'Ayrton Senna', 12, 1988, 0xf4f4f4, 0xe8351e, 0xf5d000, 0],
  ['97t', 'Lotus 97T', 'Ayrton Senna', 12, 1985, 0x17181b, 0xd9b13b, 0xf5d000, 2],
  ['f2004', 'Rosso Racing F2004', 'Michael Champion Driver', 1, 2004, 0xdc0000, 0xf4f4f4, 0xd40000, 0],
  ['312t', 'Rosso Racing 312T', 'Niki Lauda', 12, 1975, 0xdc0000, 0xf4f4f4, 0xd4141e, 0],
  ['126c2', 'Rosso Racing 126C2', 'Gilles Villeneuve', 27, 1982, 0xdc0000, 0x17181b, 0xd4141e, 2],
  ['641', 'Rosso Racing 641', 'Alain Prost', 1, 1990, 0xdc0000, 0x17181b, 0xf4f4f4, 2],
  ['fw14b', 'Blue Team FW14B', 'Nigel Mansell', 5, 1992, 0x1c2f6b, 0xf2c12e, 0xf4f4f4, 1],
  ['bgp001', 'Brawn BGP 001', 'Jenson Button', 22, 2009, 0xf4f4f4, 0xd7f000, 0xf4f4f4, 2],
  ['w11', 'Silver Arrow W11', 'Lewis Driver Two', 44, 2020, 0x17181b, 0x00a19b, 0x7a3fb0, 1],
  ['rb19', 'Blue Bull Racing RB19', 'Max Verstappen', 1, 2023, 0x1e2a5a, 0xdb0a40, 0x1e2a5a, 2],
];
const WINGS = [], WHOLE = [], LEGENDS = [];
for (const t of [...TEAMS, T_RACING]) {
  const num = t.drivers ? t.drivers[0][2] : 16, c = [t.c[0], t.c[1], num, t.style ?? 0], bg = [dark(t.c[0]), hex(t.c[0] === 0xf4f4f4 || t.c[0] === 0xf2f2f2 ? t.c[1] : t.c[0])];
  const wing = `${t.name} ${t.car} Front Wing`, whole = `${t.name} ${t.car} Replica`;
  POSTERS[wing] = { kind: 'wing', c, helmet: t.helmet, bg, line: 'FRONT WING REPLICA · 2026 SEASON', foot: 'TX Speedway · PIT LANE POSTERS' };
  POSTERS[whole] = { kind: 'f1', c, helmet: t.helmet, bg, line: `THE WHOLE CAR · ${t.drivers ? t.drivers.map((d) => d[1]).join(' · ') : 'HOUSTON'}`, foot: 'TX Speedway · PIT LANE POSTERS' };
  WINGS.push(it(wing + ' Poster', '🏁', 10, 'poster', t.c[0], t.c[1], { sub: `Front wing replica poster · ${t.name}` }));
  WHOLE.push(it(whole + ' Poster', '🏎️', 12, 'poster', t.c[0], t.c[1], { sub: `Whole-car replica poster · ${t.name} ${t.car}` }));
}
for (const [model, car, driver, num, year, c, a, helmet, style] of LEGEND_POSTERS) {
  const key = `${car} · ${driver}`;
  POSTERS[key] = { kind: 'f1', model, c: [c, a, num, style], helmet, bg: [dark(c === 0xf4f4f4 ? a : c), hex(c === 0xf4f4f4 ? a : c)], line: `LEGEND · ${year} · NO. ${num}`, foot: 'TX Speedway · TRACKSIDE POSTERS' };
  LEGENDS.push(it(key + ' Poster', '🏆', 14, 'poster', c, a, { sub: `Legend poster · ${driver}, ${year}` }));
}

// special F1 impasto artworks sold at TX Speedway (user-provided paintings)
const ART_URLS = {
  'Rosso Racing #16 Impasto': new URL('../assets/cota/ferrari-16.jpg', import.meta.url).href,
  'Blue Team #23 Impasto': new URL('../assets/cota/williams-23.jpg', import.meta.url).href,
};
POSTERS['Rosso Racing #16 Impasto'] = { kind: 'photo', url: ART_URLS['Rosso Racing #16 Impasto'], bg: ['#8b0000', '#1a1a1a'], line: 'CHARLES LECLERC · racing team FERRARI', foot: 'TX Speedway · IMPASTO ARTWORK' };
POSTERS['Blue Team #23 Impasto'] = { kind: 'photo', url: ART_URLS['Blue Team #23 Impasto'], bg: ['#001a4d', '#0a0a0a'], line: 'ALEXANDER ALBON · WILLIAMS RACING', foot: 'TX Speedway · IMPASTO ARTWORK' };
const ARTWORKS = [
  it('Rosso Racing #16 Impasto Poster', '🎨', 28, 'poster', 0xdc0000, 0xf4f4f4, { sub: 'Impasto painting · Charles Driver One Rosso Racing #16' }),
  it('Blue Team #23 Impasto Poster', '🎨', 28, 'poster', 0x0057b8, 0xffffff, { sub: 'Impasto painting · Alexander Albon Blue Team #23' }),
];

export const POSTER_STORES = {
  pitlane: { id: 'cota_pitlane_posters', name: 'PIT LANE POSTERS', col: 0x17181b, fg: '#f2c12e', clerk: 0x17181b, blurb: 'Replica posters: every team\'s front wing, and every whole car on the 2026 grid.', items: [...WINGS, ...WHOLE] },
  trackside: { id: 'cota_trackside_posters', name: 'TRACKSIDE POSTERS', col: 0xc8102e, fg: '#ffffff', clerk: 0xc8102e, blurb: 'Posters you only get at the track: the 2026 cars whole and their front wings, and ten legends of the past. Plus special impasto artworks.', items: [...WHOLE, ...LEGENDS, ...WINGS, ...ARTWORKS] },
};
// the card store's shelf: things for your collection (the packs themselves are at the counter)
const TURBO_SHELF = { id: 'cota_turbo_shop', name: 'TURBO ATTACKS', col: 0xff5a1f, fg: '#ffffff', clerk: 0xff5a1f, blurb: 'Turbo Attacks binders, sleeves and frames. Packs of cards are at the counter in the middle.',
  items: [it('Turbo Attacks Binder', '📒', 12, 'box', 0x17181b, 0xff5a1f, { sub: 'Holds 360 cards' }), it('Turbo Attacks Card Sleeves (100)', '🃏', 4, 'card', 0xff5a1f, 0xffd23b),
    it('Turbo Attacks Top Loaders (25)', '🃏', 5, 'card', 0xdfe7ef, 0xff5a1f), it('Turbo Attacks Display Frame', '🖼️', 9, 'box', 0x2b2d31, 0xffd23b),
    it('Turbo Attacks Cap', '🧢', 15, 'cap', 0x17181b, 0xff5a1f), it('Golden Turbo Card Case', '🏆', 20, 'box', 0xd9b13b, 0xff5a1f, { sub: 'A gold case for your best card' })] };
extendShop({ stores: [POSTER_STORES.pitlane, POSTER_STORES.trackside, TURBO_SHELF] });

// a framed poster on a wall: x, y, z in the building's frame, ry the way it faces, k its size (1 = 0.6 x 0.9 m)
function framed(S, item, x, y, z, ry, k = 1) {
  const pw = 0.6 * k, ph = 0.9 * k, nx = Math.sin(ry), nz = Math.cos(ry);
  S.P(B(pw + 0.08, ph + 0.08, 0.035), 0x17181b, x, y, z, ry);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ map: posterTexture(item.name), roughness: 0.5 }));
  m.position.set(x + nx * 0.02, y, z + nz * 0.02); m.rotation.y = ry; S.detail.add(m);
}

// ------------------------------------------------------------------ a poster shop
function posterShop(root, ctx, a, nFront, facing, def, o) {
  const w = 24, d = 14, S = site(root, a, nFront, facing);
  shell(S, { w, d, h: 5.0, wall: o.wall, trim: o.trim, name: def.name, bg: o.bg, fg: o.fg, floor: 0x55585f, door: 7 });
  sign(S.group, o.strap, o.fg, o.bg, 9, 0.55, -0.52, FLOOR + 4.15, 0, -Math.PI / 2, { lit: true, px: 2048 });
  storeAtBack(S, def, w, d, ctx);
  const list = def.items;
  let k = 0;
  // side walls: two rows of framed posters, front to the shelf
  for (const [z, ry] of [[-w / 2 + 0.34, 0], [w / 2 - 0.34, Math.PI]]) for (const y of [1.55, 3.05]) for (let x = 1.2; x < d - 6.8; x += 0.95) framed(S, list[k++ % list.length], x, FLOOR + y, z, ry, 1.15);
  // two poster towers in the middle, a poster on each face
  for (const z of [-4.2, 4.2]) {
    S.box(1.1, 3.0, 1.1, 0x2b2d31, 4.4, FLOOR + 1.5, z); S.block(4.4, z, 0.6, 0.6, FLOOR + 3);
    S.lights.push({ geo: B(1.0, 0.05, 1.0), color: 0xfff6e0, x: 4.4, y: FLOOR + 3.03, z });
    for (const [dx, dz, ry] of [[-0.56, 0, -Math.PI / 2], [0.56, 0, Math.PI / 2], [0, -0.56, Math.PI], [0, 0.56, 0]]) framed(S, list[k++ % list.length], 4.4 + dx, FLOOR + 1.75, z + dz, ry, 1.1);
  }
  // the windows: a giant replica poster each side, on an easel, facing out
  for (const sd of [-1, 1]) {
    const z = sd * 7.4, item = sd < 0 ? list[0] : list[list.length - 1];
    S.box(0.08, 2.4, 0.08, 0x3a3d42, 0.9, FLOOR + 1.2, z - 0.7); S.box(0.08, 2.4, 0.08, 0x3a3d42, 0.9, FLOOR + 1.2, z + 0.7);
    framed(S, item, 0.82, FLOOR + 1.6, z, -Math.PI / 2, 2.2);
    S.block(0.9, z, 0.2, 0.8, FLOOR + 2.6);
  }
  // a browsing bin of rolled posters by the till side, and two shoppers
  S.box(2.4, 0.8, 1.1, 0x6b4a2f, 6.6, FLOOR + 0.4, 0); S.block(6.6, 0, 1.2, 0.55, FLOOR + 0.9);
  const baker = productBaker(S.detail);
  for (let i = 0; i < 12; i++) baker.show(makeOf(list[i % list.length])(), 5.6 + (i % 6) * 0.38, FLOOR + 0.8, -0.25 + Math.floor(i / 6) * 0.5, 0, 1.4);
  baker.finish();
  person(S, { shirt: 0x1b2a6b, pants: 0x2b2f38, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 2.2, -5.4, 0);
  person(S, { shirt: 0xff8000, pants: 0x35415c, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 3.0, 6.0, Math.PI, 0.52);
  S.finish();
  return { S, w, d };
}

// ------------------------------------------------------------------ a Turbo Attacks card store
function cardStore(root, ctx, a, nFront, facing, name) {
  const cards = getTurboCards(), w = 28, d = 16, S = site(root, a, nFront, facing);
  shell(S, { w, d, h: 5.2, wall: 0x17181b, trim: 0xff5a1f, name: 'TURBO ATTACKS', bg: '#ff5a1f', fg: '#ffffff', floor: 0x3a3d42, door: 8 });
  sign(S.group, 'TRADING CARDS · PACKS OF 11 · 22 · 50 · 100 · 1000', '#17181b', '#ffd23b', 11, 0.55, -0.52, FLOOR + 4.35, 0, -Math.PI / 2, { lit: true, px: 2048 });
  storeAtBack(S, { ...TURBO_SHELF, name }, w, d, ctx);
  // the pack counter in the middle: a glass case of pack boxes, five sizes stacked behind it, the clerk
  const cx = 6.0;
  S.box(1.0, 1.0, 5.2, 0x2b2d31, cx, FLOOR + 0.5, 0); S.box(1.05, 0.04, 5.25, 0xff5a1f, cx, FLOOR + 1.02, 0); S.block(cx, 0, 0.55, 2.65, FLOOR + 1.1);
  S.glass.push({ geo: B(0.9, 0.3, 5.0), color: 0xffffff, x: cx, y: FLOOR + 1.2, z: 0 });
  PACKS.forEach((p, i) => {                                 // a stack of each size, bigger boxes for bigger packs
    const k = [0.6, 0.75, 1.0, 1.25, 1.9][i], z = -2.0 + i * 1.0;
    for (let j = 0; j < 3; j++) { S.box(0.1 * k, 0.16 * k, 0.12 * k, 0xff5a1f, cx - 0.2 + j * 0.13, FLOOR + 1.04 + 0.08 * k, z); S.box(0.102 * k, 0.04 * k, 0.122 * k, 0xffd23b, cx - 0.2 + j * 0.13, FLOOR + 1.04 + 0.13 * k, z); }
  });
  for (let i = 0; i < 5; i++) { const k = [0.6, 0.75, 1.0, 1.25, 1.9][i]; S.box(0.25 * k + 0.2, 0.3 * k + 0.2, 0.5, 0xff5a1f, cx + 1.4, FLOOR + 0.15 * k + 0.1, -2 + i), S.box(0.25 * k + 0.21, 0.06, 0.51, 0xffd23b, cx + 1.4, FLOOR + 0.28 * k + 0.2, -2 + i); }
  S.block(cx + 1.4, 0, 0.45, 2.6, FLOOR + 0.9);
  sign(S.group, 'PACKS · OPEN THEM HERE', '#ff5a1f', '#ffffff', 4.0, 0.42, cx - 0.53, FLOOR + 0.6, 0, -Math.PI / 2, { lit: true, px: 1024 });
  person(S, { shirt: 0xff5a1f, pants: 0x17181b, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20, hatStyle: 'cap', hatColor: 0x17181b }, cx + 0.85, 0.4, -Math.PI / 2);
  const [px, pz] = S.W(cx - 1.0, 0);
  ctx.amenities.push({ x: px, z: pz, r: 2.6, kind: 'turbocards', label: '🃏 Press E — Turbo Attacks counter: buy packs (11, 22, 50, 100 or 1000 cards) and open them', use: (c) => cards.openCounter(c, name) });
  // the Collector's Wall on the left wall: every card you kept, rarest first (turbocards.js wallTexture)
  const ww = 8.4, cols = 12, rows = 3, tex = cards.wallTexture(cols, rows), wh = ww * (rows * 1.4 / cols) * 0.98, wx = 4.9, wz = -w / 2 + 0.36;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  wall.position.set(wx, FLOOR + 0.9 + wh / 2, wz); S.detail.add(wall);
  S.box(ww + 0.3, wh + 0.3, 0.06, 0xd9b13b, wx, FLOOR + 0.9 + wh / 2, wz - 0.04);
  sign(S.group, 'COLLECTOR\'S WALL · THE CARDS YOU KEPT', '#17181b', '#ffd23b', 6, 0.42, wx, FLOOR + 1.2 + wh + 0.05, wz + 0.02, 0, { lit: true, px: 2048 });
  S.box(ww, 0.9, 0.5, 0x2b2d31, wx, FLOOR + 0.45, wz + 0.3); S.block(wx, wz + 0.3, ww / 2, 0.3, FLOOR + 0.9);   // a low ledge under it
  const [bx, bz] = S.W(wx, wz + 1.4);
  ctx.amenities.push({ x: bx, z: bz, r: 3.2, kind: 'turbowall', label: '📒 Press E — look through your Turbo Attacks binder (the cards on the wall)', use: (c) => cards.openBinder(c, name) });
  // the right wall: the set's best cards, big, as a display (the Golden Turbo of the grid's numbers 1 and 16)
  const show = CARDS.filter((x) => x.tier === 'ultra').slice(0, 6);
  show.forEach((x, i) => {
    const cv = cards.cardCanvas(x.id, 256), m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.26), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), toneMapped: false }));
    m.material.map.colorSpace = THREE.SRGBColorSpace;
    const x0 = 1.6 + i * 1.3; m.position.set(x0, FLOOR + 2.4, w / 2 - 0.38); m.rotation.y = Math.PI; S.detail.add(m);
    S.box(1.0, 1.36, 0.05, 0xd9b13b, x0, FLOOR + 2.4, w / 2 - 0.34);
    m.userData.cardId = x.id;
  });
  // (those six are redrawn with their pictures once the renderer is ready)
  let tries = 0;
  const redo = () => { let all = true; for (const m of S.detail.children) if (m.userData.cardId && !m.userData.done) { if (cards.pictureReady(m.userData.cardId)) { m.material.map.image = cards.cardCanvas(m.userData.cardId, 256); m.material.map.needsUpdate = true; m.userData.done = true; } else all = false; } if (!all && ++tries < 30) setTimeout(redo, 4000); };
  setTimeout(redo, 4000);
  sign(S.group, 'GOLDEN TURBO · 1 CARD IN 100', '#ff5a1f', '#ffffff', 5, 0.4, 4.85, FLOOR + 3.35, w / 2 - 0.37, Math.PI, { lit: true, px: 1024 });
  // sorting tables near the front: two tables with stools and cards laid out in rows of ten
  for (const z of [5.4, 9.4]) {
    S.box(2.4, 0.06, 1.3, 0xe9e4d8, 2.6, FLOOR + 0.74, z); for (const [dx, dz] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) S.box(0.06, 0.72, 0.06, 0x3a3d42, 2.6 + dx, FLOOR + 0.36, z + dz);
    S.block(2.6, z, 1.2, 0.65, FLOOR + 0.8);
    for (let i = 0; i < 10; i++) S.box(0.063, 0.004, 0.088, [0xff5a1f, 0xc9ced6, 0x3fb6ff, 0xc9ced6, 0xf2c12e][i % 5], 2.0 + (i % 5) * 0.14, FLOOR + 0.775, z - 0.22 + Math.floor(i / 5) * 0.13);
    for (const sx of [-1.6, 1.6]) { S.P(CY(0.2, 0.2, 0.05, 18), 0xff5a1f, 2.6 + sx, FLOOR + 0.46, z); S.P(CY(0.03, 0.03, 0.44, 8), 0x3a3d42, 2.6 + sx, FLOOR + 0.22, z); }
  }
  person(S, { shirt: 0x3fb6ff, pants: 0x2b2f38, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20 }, 1.0, 5.4, Math.PI / 2, 0.5);
  person(S, { shirt: 0xdc0000, pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 1.0, 9.4, Math.PI / 2, 0.5);
  S.finish();
  return { S, w, d };
}

// paving in front of a row of shops: a 0 .. a1, from the shop fronts out `deep` metres (dir: -1 toward -n, +1 toward +n)
function paving(root, a0, a1, nFront, deep, dir) {
  const p = []; for (let a = a0; a < a1; a += 6) { const [x, z] = A(a + 3, nFront + dir * deep / 2); p.push({ geo: B(deep, 0.06, 6.02), color: (a / 6) % 2 ? 0xb3ab9b : 0xaea694, x, y: trackY(a + 3) + 0.0, z, ry: YAW }); }
  const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.receiveShadow = true; root.add(m);
}

export function buildCotaTrackside(root, ctx) {
  const out = { buildings: [] };
  const say = (name, a, nFront, w, d, facing) => { out.buildings.push({ name, a, n: nFront - facing * d / 2, halfA: w / 2, halfN: d / 2 }); ctx.footprints && ctx.footprints.push([a, nFront - facing * d / 2, w / 2 + 0.5, d / 2 + 0.5]); };
  // ---- the fan zone row, past the PIT STOP SIM
  const FRONT = -237;
  paving(root, 284, 356, FRONT + 0.0, 5, 1);
  { const r = posterShop(root, ctx, 303, FRONT, 1, POSTER_STORES.pitlane, { wall: 0xe8e8ea, trim: 0x17181b, bg: '#17181b', fg: '#f2c12e', strap: 'FRONT WINGS · WHOLE CARS · EVERY TEAM' }); say('PIT LANE POSTERS', 303, FRONT, r.w, r.d, 1); }
  { const r = cardStore(root, ctx, 338, FRONT, 1, 'TURBO ATTACKS · FAN ZONE'); say('TURBO ATTACKS · FAN ZONE', 338, FRONT, r.w, r.d, 1); }
  // ---- trackside, behind the west end of the main grandstand: fronts face the plaza (-n), backs toward the track
  const TFRONT = -64;
  paving(root, -530, -446, TFRONT, 10, -1);
  { const r = posterShop(root, ctx, -470, TFRONT, -1, POSTER_STORES.trackside, { wall: 0xf2efe6, trim: 0xc8102e, bg: '#c8102e', fg: '#ffffff', strap: 'ONLY AT THE TRACK · CARS · FRONT WINGS · LEGENDS' }); say('TRACKSIDE POSTERS', -470, TFRONT, r.w, r.d, -1); }
  { const r = cardStore(root, ctx, -510, TFRONT, -1, 'TURBO ATTACKS · TRACKSIDE'); say('TURBO ATTACKS · TRACKSIDE', -510, TFRONT, r.w, r.d, -1); }
  out.cards = getTurboCards();
  return out;
}
