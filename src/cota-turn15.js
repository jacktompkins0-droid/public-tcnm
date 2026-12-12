// cota-turn15.js — the TURN 15 FAN VILLAGE: a row of walk-in team shops on a paved plaza outside the Turn 15 hairpin.
//
// Grok built these on 6 Dec 2026 (cota-team-fanzones.js, cota-lego-fanzone.js and part of cota-fanzone-extra.js) as
// coloured boxes placed along the main straight's line long past Turn 1, so they stood in empty fields 1 to 6 km
// from the track and up to 29 m in the air, with their signs cut sideways through the middle of each box. On 9 Dec
// 2026 the owner asked for them at Turn 15. Same shops, rebuilt with the fan zone's own building frame (cotafans.js):
// each is a walk-in shell with a real shelf, till and clerk, facing the hairpin.
//
//   plaza: 80..118 m outside the Turn 15 apex (lap s 7095), the row's open fronts 118 m out, the row 200 m long.
//   left to right, seen from the track: TX Speedway merch pop-up · Brick Blocks badge tent · Brick Blocks store · TX Speedway official · Driver One café · Silver Arrow ·
//   Luxury American · American Racing · team cowboy hats · Choco Bar stand · fan info and free postcards · Duracell x Blue Team.
// The closest wall is 118 m from the middle of the track (80 m past the fence).
import * as THREE from 'three';
import { lapPoint, lapNear } from './cotalayout.js';
import { heightAt } from './world.js';
import { sign } from './terminal.js';
import { extendShop, shopMesh, COTA_FAN_STORES, TEAM_COWBOY_HATS } from './shop.js';
import { siteXY, shell, storeAtBack, person, SKIN, FLOOR, poleSign, tent, chair } from './cotafans.js';
import { mergeParts, PART_MAT } from './util.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS } from './cotarace.js';
import { miniMonorailParts } from './gfx/monorail.js';
import { TRAIN_TEAMS } from './cotamonorail.js';
import { buildTurn15Fest } from './cota-turn15-fest.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
const team = (n) => TEAMS.find((t) => t.name === n);
const hexs = (c) => '#' + c.toString(16).padStart(6, '0');

// a small store for a team: its shirt and cap and its car at 1:14
const teamStore = (t, id) => ({
  id, name: t.name.toUpperCase() + ' FAN ZONE', col: t.c[0], fg: t.c[0] === 0xf2f2f2 || t.c[0] === 0xc8ccd0 ? '#101214' : '#ffffff', clerk: t.c[1],
  blurb: `${t.name}'s own corner of Turn 15: the team shirt, the cap and the ${t.car} at 1:14.`,
  items: [it(`${t.name} Fan Shirt`, '👕', 25, 'shirt', t.c[0], t.c[1]), it(`${t.name} Fan Cap`, '🧢', 15, 'cap', t.c[0], t.c[1]),
    it(`${t.name} ${t.car} 1:14`, '🏎️', 45, 'f1', t.c[0], t.c[1], { o: { style: t.style, number: t.drivers[0][2], helmet: t.helmet } })],
});
const MERC = teamStore(team('Silver Arrow'), 't15_mercedes'), CAD = teamStore(team('Luxury American'), 't15_cadillac'), HAAS = teamStore(team('American Racing'), 't15_haas');
const CAFE = {
  id: 't15_leclerc_cafe', name: 'LECLERC CAFÉ', col: 0xdc0000, fg: '#ffffff', clerk: 0xdc0000,
  blurb: "Charles Driver One's café at Turn 15: espresso, gelato and a panino, in Rosso Racing red.",
  items: [it('Espresso', '☕', 3, 'cup', 0x3a2414, 0xffffff), it('Cappuccino', '☕', 4, 'cup', 0xc8a27a, 0xffffff), it('Gelato · Pistachio', '🍨', 4, 'cup', 0x9bc46a, 0xf4f4f4),
    it('Gelato · Strawberry', '🍨', 4, 'cup', 0xe8798a, 0xf4f4f4), it('Panino Monegasco', '🥪', 7, 'box', 0xd9b27a, 0xdc0000), it('racing team Red Soda', '🥤', 3, 'can', 0xdc0000, 0xf2c300)],
};
// DURACELL x WILLIAMS (the owner, 9 Dec 2026): Blue Team blue, Duracell's black and copper, and the hat everyone wants: a
// blue cowboy hat with a brown battery standing on top. It wears as hat style 'batterycowboy' (gfx/human.js).
const WIL = team('Blue Team'), COPPER = 0xc98a4a, BATT = 0x6b3f1f;
const batteryHatLook = (c, a = 0x17181b) => () => shopMesh([
  { geo: CY(0.2, 0.2, 0.012, 22), color: c, y: 0.03, sx: 1.25 }, { geo: CY(0.075, 0.1, 0.12, 18), color: c, y: 0.095 }, { geo: CY(0.102, 0.102, 0.02, 18), color: a, y: 0.06 },
  { geo: CY(0.032, 0.032, 0.02, 16), color: 0x17181b, y: 0.165 }, { geo: CY(0.03, 0.03, 0.07, 16), color: BATT, y: 0.21 },
  { geo: CY(0.031, 0.031, 0.008, 16), color: COPPER, y: 0.248 }, { geo: CY(0.011, 0.011, 0.012, 12), color: 0xc8ccd0, y: 0.258 },
]);
const DURACELL = {
  id: 't15_duracell_williams', name: 'DURACELL × WILLIAMS', col: WIL.c[0], fg: '#ffffff', clerk: 0x17181b,
  blurb: 'Blue Team Racing and Duracell at Turn 15. The one everyone asks for: the blue cowboy hat with a battery on top.',
  items: [
    it('Battery Cowboy Hat', '🤠', 40, 'batterycowboy', WIL.c[0], 0x17181b, { sub: 'Blue Team blue, a brown battery on top · wear it!' }),
    it('Blue Team Fan Shirt', '👕', 25, 'shirt', WIL.c[0], WIL.c[1]), it('Blue Team Fan Cap', '🧢', 15, 'cap', WIL.c[0], WIL.c[1]),
    it(`Blue Team ${WIL.car} 1:14`, '🏎️', 45, 'f1', WIL.c[0], WIL.c[1], { o: { style: WIL.style, number: 23, helmet: WIL.helmet } }),
    it('Duracell Battery Pack', '🔋', 6, 'can', 0x17181b, COPPER, { sub: 'Eight AA, black and copper' }),
  ],
};
// TX Speedway EXPRESS DIE-CAST (the owner, 9 Dec 2026: "mini monorails I can buy as die-casts at Turn 15"): the TX Speedway Express
// monorail (cotamonorail.js) at 1:100 on a black base, each car in its team's colours. o.trains: lists of team names.
const carsOf = (names) => names.map((n) => { const t = team(n); return { c: t.c[0], a: t.c[1] }; });
const miniLook = (c, a, o = {}) => () => shopMesh(miniMonorailParts((o.trains || [TRAIN_TEAMS[0]]).map(carsOf), { lego: true }));
const oneTeam = (n, price) => { const t = team(n); return it(`${t.name} TX Speedway Express 1:100`, '🚝', price, 'monorail', t.c[0], t.c[1], { o: { trains: [[n, n, n, n]] }, sub: `Die-cast monorail · all four cars in ${t.name} colours` }); };
const DIECAST = {
  id: 't15_cota_express_diecast', name: 'TX Speedway EXPRESS DIE-CAST', col: 0xc8102e, fg: '#ffffff', clerk: 0xc8102e,
  blurb: 'The TX Speedway Express monorail in your hand: die-cast trains at 1:100 in F1 team colours, on their own beam.',
  items: [
    it('TX Speedway Express Train 1 · 1:100', '🚝', 35, 'monorail', 0xff8000, 0xdc0000, { o: { trains: [TRAIN_TEAMS[0]] }, sub: 'Die-cast monorail · Papaya Racing, Rosso Racing, Blue Team, British Green' }),
    it('TX Speedway Express Train 2 · 1:100', '🚝', 35, 'monorail', 0x1e2d5a, 0x00a19c, { o: { trains: [TRAIN_TEAMS[1]] }, sub: 'Die-cast monorail · Blue Bull Racing, Silver Arrow, Blue Pink Racing, Luxury American' }),
    it('TX Speedway Express Twin-Beam Set', '🚝', 60, 'monorail', 0xc8102e, 0xffffff, { o: { trains: TRAIN_TEAMS }, sub: 'Both trains side by side on the twin beams' }),
    oneTeam('Papaya Racing', 25), oneTeam('Rosso Racing', 25), oneTeam('Blue Bull Racing', 25), oneTeam('Blue Team', 25),
  ],
};
extendShop({ looks: { batterycowboy: batteryHatLook, monorail: miniLook }, stores: [MERC, CAD, HAAS, CAFE, TEAM_COWBOY_HATS, DURACELL, DIECAST] });

export function buildTurn15Village(root) {
  const group = new THREE.Group(); root.add(group);
  const amen = [];
  const ctx = { amenities: amen, labels: { item: null, till: null } };
  // the village's frame: origin on the row's front line, 118 m out from the apex; x runs out (away from the track), z along the row
  const apex = lapPoint(7095, 0), out = lapPoint(7095, -60);
  const dl = Math.hypot(out.x - apex.x, out.z - apex.z), dx = (out.x - apex.x) / dl, dz = (out.z - apex.z) / dl;
  const ry = Math.atan2(-dz, dx);                               // siteXY: x along (dx, dz)
  const ux = Math.sin(ry), uz = Math.cos(ry);                   // and z along (ux, uz)
  const FRONT = 118;
  const pt = (x, z) => [apex.x + dx * (FRONT + x) + ux * z, apex.z + dz * (FRONT + x) + uz * z];
  // the plaza is laid level at the highest ground under it (it is within 0.4 m everywhere)
  let gy = -Infinity; for (let x = -40; x <= 16; x += 4) for (let z = -104; z <= 104; z += 4) { const [wx, wz] = pt(x, z); gy = Math.max(gy, heightAt(wx, wz)); }
  const at = (z) => { const [x, wz] = pt(0, z); return siteXY(group, x, gy, wz, ry); };
  const sites = [];
  const plaza = at(0); sites.push(plaza);
  plaza.floor.push({ geo: B(40, 0.18, 210), color: 0xc9c4b8, x: -20, y: 0.09, z: 0 });
  for (let z = -102; z <= 102; z += 6) plaza.box(40, 0.012, 0.08, 0xa9a49a, -20, 0.185, z);                     // paving joints
  for (let x = -38; x <= -2; x += 6) plaza.box(0.08, 0.012, 210, 0xa9a49a, x, 0.185, 0);
  plaza.walk(-20, 0, 20, 105, 0.18);
  for (let z = -98; z <= 98; z += 14) {                                                                        // trees in planters and lamps down the middle
    plaza.box(1.6, 0.5, 1.6, 0x6a6e74, -24, 0.43, z);
    plaza.parts.push({ geo: CY(0.12, 0.16, 2.4, 10), color: 0x5a4632, x: -24, y: 1.6, z });
    plaza.parts.push({ geo: new THREE.SphereGeometry(1.5, 16, 12), color: 0x3f7a3a, x: -24, y: 3.6, z });
    plaza.block(-24, z, 0.8, 0.8, 1.0);
    plaza.box(0.16, 6, 0.16, 0x3a3d42, -16, 3.1, z + 7); plaza.lights.push({ geo: B(0.7, 0.08, 0.3), color: 0xfff1c8, x: -16, y: 6.08, z: z + 7 });
  }
  for (let k = -4; k <= 4; k++) {                                                                              // benches facing the shops
    const z = k * 20 + 10; plaza.box(0.6, 0.08, 2.2, 0x8a6a4a, -12, 0.62, z); for (const sd of [-1, 1]) plaza.box(0.5, 0.42, 0.1, 0x3a3d42, -12, 0.39, z + sd * 0.9);
    plaza.box(0.08, 0.5, 2.2, 0x8a6a4a, -11.72, 0.95, z);
  }
  poleSign(plaza, 'TURN 15 FAN VILLAGE', '#c8102e', '#ffffff', 9, 1.0, -39.6, 0, 4.2);

  const store = (z, w, d, def, wall, trim, bg, fg, extra) => {
    const S = at(z); sites.push(S);
    shell(S, { w, d, h: 4.4, wall, trim, name: def.name, bg, fg, door: Math.min(8, w - 6) });
    storeAtBack(S, def, w - 0.5, d, ctx);                             // (a little narrower: its side shelves stand clear of the walls)
    if (extra) extra(S);
    return S;
  };
  const plinthCar = (S, t, x, z, face, number) => {                                                            // a team's car on a low plinth in front
    S.box(2.6, 0.3, 6.0, 0x2b2d31, x, 0.15, z); S.box(2.7, 0.04, 6.1, t.c[1], x, 0.31, z);
    const car = buildF1Car({ base: t.c[0], accent: t.c[1], style: t.style, number: number ?? t.drivers[0][2], helmet: t.helmet, wheels: true });
    const [wx, wz] = S.W(x, z); car.position.set(wx, S.gy + 0.33, wz); car.rotation.y = S.ry + face; group.add(car);
    S.block(x, z, 1.3, 3.0, 1.3);
  };
  // Brick Blocks BADGE DESIGNER: a tent with build tables and bins of bricks
  {
    const S = at(-80); sites.push(S);
    tent(S, 12, 8, 0xffd500, 0xd01012);
    sign(S.group, 'Brick Blocks BADGE DESIGNER', '#d01012', '#ffffff', 7, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    const Brick Blocks = [0xd01012, 0xffd500, 0x0055bf, 0x237841, 0xf4f4f4, 0xff8000];
    for (const z of [-3, 3]) {
      S.box(3.2, 0.06, 1.4, 0xf4f4f4, 4, 0.76, z); for (const [a, b] of [[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.6], [1.4, 0.6]]) S.box(0.06, 0.74, 0.06, 0x8a8f96, 4 + a, 0.37, z + b);
      for (let k = 0; k < 6; k++) S.box(0.36, 0.14, 0.26, Brick Blocks[k], 2.8 + k * 0.48, 0.86, z - 0.4);                   // tubs of bricks
      for (let k = 0; k < 5; k++) S.box(0.2, 0.08, 0.2, Brick Blocks[(k + 2) % 6], 3 + k * 0.5, 0.83, z + 0.3);
      S.block(4, z, 1.7, 0.75, 0.9);
    }
    S.box(0.3, 2.0, 7, 0xffd500, 7.6, 1.1, 0);
    for (let k = 0; k < 8; k++) S.parts.push({ geo: CY(0.28, 0.28, 0.06, 20), color: Brick Blocks[k % 6], x: 7.42, y: 1.3 + (k % 2) * 0.8, z: -2.7 + Math.floor(k / 2) * 1.8, rz: Math.PI / 2 });   // sample badges
    person(S, { shirt: 0xffd500, pants: 0x232a3a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 5.6, -3, -Math.PI / 2, 0.64);
    person(S, { shirt: 0x0055bf, pants: 0x35415c, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 2.6, 3, Math.PI / 2, 0.5);
    const [ex, ez] = S.W(2.5, 0);
    let made = 0;
    amen.push({ x: ex, z: ez, r: 3.4, kind: 't15badge', label: '🧱 Press E — build a Brick Blocks badge', use: (c) => { made++; const col = ['red', 'yellow', 'blue', 'green', 'white', 'orange'][made % 6]; c.toast(`🧱 You built a ${col} Brick Blocks badge with a race car on it. Nice work!`, 4000); } });
  }
  // TX Speedway MERCH POP-UP (Grok's, moved here 9 Dec: it stood inside the fan zone's Turbo Attacks store)
  {
    const S = at(-98); sites.push(S);
    tent(S, 12, 8, 0xf4f4f4, 0xc8102e);
    sign(S.group, 'TX Speedway MERCH POP-UP', '#c8102e', '#ffffff', 7, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(1.0, 0.95, 7, 0x1a1a1a, 2.2, 0.475, 0); S.box(1.1, 0.05, 7.1, 0xc8102e, 2.2, 0.97, 0); S.block(2.2, 0, 0.55, 3.55, 1.0);
    for (let k = 0; k < 6; k++) S.box(0.34, 0.05, 0.26, k % 2 ? 0xc8102e : 0xf4f4f4, 2.1, 1.02, -2.6 + k * 1.05);   // folded tees
    person(S, { shirt: 0xc8102e, pants: 0x232a3a, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20 }, 3.4, 0, -Math.PI / 2, 0.64);
  }
  store(-63, 16, 12, COTA_FAN_STORES.lego, 0xf4f1ea, 0xffd500, '#ffd500', '#d01012');
  store(-46, 14, 12, COTA_FAN_STORES.official, 0x1a1a1a, 0xc8102e, '#c8102e', '#ffffff');
  // LECLERC CAFÉ: the café counter at the back, tables under red parasols in front, the SF-26 on its plinth
  store(-28, 16, 12, CAFE, 0xdc0000, 0xf4f4f4, '#dc0000', '#ffffff', (S) => {
    [[-4, -5], [-4, 0], [-4, 5]].forEach(([x, z], k) => {
      S.parts.push({ geo: CY(0.04, 0.04, 2.4, 10), color: 0xd8d8d8, x, y: 1.3, z });
      S.parts.push({ geo: CY(0.06, 1.3, 0.45, 20), color: k % 2 ? 0xf4f4f4 : 0xdc0000, x, y: 2.6, z });
      S.parts.push({ geo: CY(0.4, 0.4, 0.04, 20), color: 0xf4f4f4, x, y: 0.94, z }); S.parts.push({ geo: CY(0.05, 0.12, 0.72, 10), color: 0x5a5f66, x, y: 0.56, z });
      for (let c = 0; c < 3; c++) { const a = c * Math.PI * 2 / 3; chair(S, x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a + Math.PI, 0xdc0000); }
      S.block(x, z, 0.45, 0.45, 1.0);
    });
    person(S, { shirt: 0xf4f4f4, pants: 0x232a3a, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20 }, -4.9, 0.6, 0, 0.62);
  });
  { const S = at(-28); sites.push(S); plinthCar(S, team('Rosso Racing'), -9, 6.2, 0, 16); poleSign(S, '#16  CHARLES LECLERC', '#dc0000', '#ffffff', 3.6, 0.45, -12.6, 6.2, 1.6); }
  // MERCEDES, CADILLAC, HAAS: a store each in the team's colours, the car (two for Silver Arrow) on plinths in front
  for (const [z, def, t, cars] of [[-10, MERC, team('Silver Arrow'), 2], [8, CAD, team('Luxury American'), 1], [26, HAAS, team('American Racing'), 1]]) {
    const wall = t.c[0], trim = t.c[1];
    store(z, 16, 12, def, wall, trim, hexs(trim), t.c[1] === 0xf2f2f2 || t.c[1] === 0xf4f4f4 ? '#101214' : '#ffffff');
    const S = at(z); sites.push(S);
    for (let k = 0; k < cars; k++) plinthCar(S, t, -6.5 - k * 3.4, cars === 2 ? (k ? 4.6 : -4.6) : 5.4, 0, t.drivers[k][2]);
  }
  store(43, 14, 12, TEAM_COWBOY_HATS, 0x8a5a32, 0xc8102e, '#8a5a32', '#ffffff', (S) => {
    // a hat on a post for each team along the front
    TEAMS.slice(0, 5).forEach((t, k) => { const z = -5 + k * 2.5; S.box(0.1, 1.3, 0.1, 0x3a3d42, -1.2, 0.65, z); S.parts.push({ geo: CY(0.26, 0.26, 0.02, 22), color: t.c[0], x: -1.2, y: 1.32, z }); S.parts.push({ geo: CY(0.1, 0.13, 0.16, 18), color: t.c[0], x: -1.2, y: 1.42, z }); });
  });
  // KITKAT: a red-and-white stand with a free bar for everyone, and a Choco Bar-painted car on show
  {
    const S = at(60); sites.push(S);
    tent(S, 10, 7, 0xf4f4f4, 0xd40000);
    sign(S.group, 'KITKAT  ·  HAVE A BREAK', '#d40000', '#ffffff', 6.5, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(1.0, 1.0, 6, 0xd40000, 1.6, 0.5, 0); S.box(1.1, 0.05, 6.1, 0xf4f4f4, 1.6, 1.02, 0); S.block(1.6, 0, 0.55, 3.05, 1.05);
    for (let k = 0; k < 8; k++) S.box(0.22, 0.03, 0.09, 0xd40000, 1.5, 1.06, -2.4 + k * 0.6);             // the bars on the counter
    person(S, { shirt: 0xd40000, pants: 0x232a3a, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x1c1c20 }, 2.8, -1, -Math.PI / 2, 0.64);
    const kit = { c: [0xd40000, 0xf4f4f4], style: 0, helmet: 0xd40000, drivers: [['', '', 7]] };
    plinthCar(S, kit, 5, 0, 0, 7);
    const [ex, ez] = S.W(0.4, 0);
    amen.push({ x: ex, z: ez, r: 2.4, kind: 't15kitkat', label: '🍫 Press E — have a free Choco Bar', use: (c) => c.toast('🍫 Have a break! The Choco Bar team hands you a bar. Crunchy.', 3500) });
  }
  // FAN INFO and the free driver postcards (one of the 22 drivers each time, in order)
  {
    const S = at(76); sites.push(S);
    tent(S, 10, 6, 0xf4f4f4, 0x0b2a6b);
    sign(S.group, 'FAN INFO  ·  FREE POSTCARDS', '#0b2a6b', '#ffffff', 6.5, 0.5, -0.35, 2.75, 0, -Math.PI / 2, { lit: true });
    S.box(1.0, 1.0, 5, 0x0b2a6b, 1.8, 0.5, 0); S.box(1.1, 0.05, 5.1, 0xf4f4f4, 1.8, 1.02, 0); S.block(1.8, 0, 0.55, 2.55, 1.05);
    S.box(0.1, 1.9, 4.4, 0xf4f4f4, 5.6, 1.0, 0);                                                            // a rack of postcards
    TEAMS.forEach((t, k) => S.box(0.04, 0.3, 0.2, t.c[0], 5.52, 0.5 + Math.floor(k / 6) * 0.4, -1.8 + (k % 6) * 0.65));
    person(S, { shirt: 0x0b2a6b, pants: 0x232a3a, skin: SKIN[1], hair: 0x6b3a1e, shoes: 0x1c1c20 }, 3, 0.8, -Math.PI / 2, 0.64);
    const cards = TEAMS.flatMap((t) => t.drivers.map(([name, , num]) => ({ name, num, team: t.name })));
    let n = 0; try { n = +(localStorage.getItem('tcnm_t15_postcard') || 0); } catch (e) { /* none */ }
    const [ex, ez] = S.W(0.5, 0);
    amen.push({ x: ex, z: ez, r: 2.4, kind: 't15postcard', label: '💌 Press E — take a free driver postcard', use: (c) => {
      const p = cards[n % cards.length]; n++; try { localStorage.setItem('tcnm_t15_postcard', String(n)); } catch (e) { /* none */ }
      c.toast(`💌 A postcard of ${p.name}, no. ${p.num} for ${p.team}, signed on the back!`, 4000);
    } });
  }
  // DURACELL x WILLIAMS: the store in Blue Team blue with a copper fascia, the FW48 out front, a giant battery to stand by
  store(92, 18, 12, DURACELL, WIL.c[0], COPPER, '#c98a4a', '#17181b', (S) => {
    for (const z of [-6.4, 6.4]) { S.box(0.9, 1.6, 0.9, 0x17181b, 1.6, FLOOR + 0.8, z); S.box(0.92, 0.05, 0.92, COPPER, 1.6, FLOOR + 1.62, z); }   // hat stands either side of the door
    for (const z of [-6.4, 6.4]) { const col = WIL.c[0]; S.parts.push({ geo: CY(0.2, 0.2, 0.012, 22), color: col, x: 1.6, y: FLOOR + 1.66, z, sx: 1.25 }); S.parts.push({ geo: CY(0.075, 0.1, 0.12, 18), color: col, x: 1.6, y: FLOOR + 1.73, z }); S.parts.push({ geo: CY(0.03, 0.03, 0.08, 16), color: BATT, x: 1.6, y: FLOOR + 1.83, z }); S.parts.push({ geo: CY(0.031, 0.031, 0.01, 16), color: COPPER, x: 1.6, y: FLOOR + 1.875, z }); }
  });
  {
    const S = at(92); sites.push(S);
    plinthCar(S, WIL, -6.5, -5, 0, 23);
    // the giant battery: black base, brown body, copper ring and the + terminal, 4.2 m tall, on a round plinth
    S.parts.push({ geo: CY(1.5, 1.6, 0.35, 32), color: 0x2b2d31, x: -7, y: 0.175, z: 4.5 });
    S.parts.push({ geo: CY(1.1, 1.1, 0.9, 32), color: 0x17181b, x: -7, y: 0.8, z: 4.5 });
    S.parts.push({ geo: CY(1.1, 1.1, 2.6, 32), color: BATT, x: -7, y: 2.55, z: 4.5 });
    S.parts.push({ geo: CY(1.12, 1.12, 0.25, 32), color: COPPER, x: -7, y: 3.95, z: 4.5 });
    S.parts.push({ geo: CY(0.38, 0.38, 0.3, 24), color: 0xc8ccd0, x: -7, y: 4.22, z: 4.5 });
    sign(S.group, 'DURACELL', '#17181b', '#c98a4a', 1.2, 0.3, -8.14, 1.9, 4.5, -Math.PI / 2, { lit: true });
    S.block(-7, 4.5, 1.2, 1.2, 4.4);
    person(S, { shirt: WIL.c[0], pants: 0x232a3a, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20, hatStyle: 'batterycowboy', hatColor: WIL.c[0] }, -9.4, 3.2, Math.PI * 0.75, 0.6);
    const [ex, ez] = S.W(-8.4, 4.5);
    amen.push({ x: ex, z: ez, r: 2.0, kind: 't15battery', label: '📸 Press E — photo with the giant battery', use: (c) => c.toast('📸 Fully charged! A photo with the giant Duracell battery. Pick up the Battery Cowboy Hat inside.', 4500) });
  }
  // TX Speedway EXPRESS DIE-CAST: a small store at the track side of the plaza, facing the shop row (between two of the plaza's trees),
  // with the twin-beam display out front: both trains at 1:20 on a plinth
  {
    const [sx, sz] = pt(-28, 35), S = siteXY(group, sx, gy, sz, ry + Math.PI); sites.push(S);
    shell(S, { w: 12, d: 9, h: 4.2, wall: 0xf4f4f2, trim: 0xc8102e, name: DIECAST.name, bg: '#c8102e', fg: '#ffffff', door: 6 });
    storeAtBack(S, DIECAST, 11.5, 9, ctx);
    S.box(1.6, 0.8, 5.2, 0x17181b, -2.6, 0.4, 0); S.box(1.7, 0.04, 5.3, 0xc8102e, -2.6, 0.82, 0); S.block(-2.6, 0, 0.8, 2.6, 1.6);
    const show = new THREE.Mesh(mergeParts(miniMonorailParts(TRAIN_TEAMS.map(carsOf), { lego: true })), PART_MAT);
    show.scale.setScalar(5);                                  // (1:20: the 1:100 model five times over)
    const [mx, mz] = S.W(-2.6, 0); show.position.set(mx, gy + 0.84, mz); show.rotation.y = S.ry; show.castShadow = true; group.add(show);
    poleSign(S, '🚝 MINI MONORAILS · DIE-CAST', '#17181b', '#ffd500', 3.6, 0.45, -3.4, -4.6, 2.2);   // (beside the display, not in front of it)
  }
  // the TURN 15 FAN FEST past Duracell x Blue Team: Hot Wheels x F1, food trucks, the trophy, the cool zone, the stage
  const fest = buildTurn15Fest({ group, pt, gy, ry, sites, amen, ctx });
  for (const S of sites) S.finish();
  const [cx, cz] = pt(-20, 55);
  const near = (px, pz) => (Math.hypot(px - cx, pz - cz) < 230 ? amen : []);
  return { group, fest, update: (dt, wk, cam) => fest.update(dt, wk, cam), far: () => fest.far(), center: { x: cx, z: cz, y: gy }, amenities: amen, near, spot: (() => { const [x, z] = pt(-30, 0); return { x, z }; })(), clearOfTrack: () => { const q = lapNear(...pt(0, 0)); return q ? q.d : null; } };
}
