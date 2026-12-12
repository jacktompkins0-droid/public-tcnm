// newyear.js — the trains of "New Year's Rail" (28 December to 6 January; events.js).
//
// Asked for on 12 Dec 2026: the easiest train to win is a freight train in red, silver and gold; the hardest is a New
// York Central Hudson in gold with red and silver; the three between are the builder's choice. In order of how hard
// they are to win:
//   1. Countdown Freight     a red road diesel with a silver roof and gold trim, and red, silver and gold freight cars
//   2. Sparkler Charger      the Siemens Charger in silver with a red nose and gold sparkler bursts, silver coaches
//   3. Confetti Chief        a red and gold streamlined cab unit, silver coaches and a dome car
//   4. Midnight Bullet       a silver high-speed set with a red stripe and a gold roof line
//   5. Golden Hudson         the New York Central 4-6-4 Hudson in gold, its trim red, smokebox and bands silver
// Every train is one of the shared builders in New Year paint; strings of red, white and gold bulbs and gold stars are
// added on top by deco() (the bulbs are their own unlit mesh, so they glow at night).
//
//   ny<Name>Consist()  the five whole trains, for ROSTER in main.js
//   nyFreightDiesel() ... single cars, with no arguments, for dev/lab.html?m=train&k=nyHudson
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildSteamer, buildSteamTender } from './steamer.js';
import { buildCharger } from './charger.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildFUnitIn, buildCoachIn } from './superchief.js';
import { buildSpeedLead, buildSpeedCar, buildSpeedTail } from './gfx/speedtrain.js';
import { buildBoxcar, buildTankCar, buildCaboose, buildGondola, buildCoveredHopper } from './freightcars.js';

export const NY_RED = 0xc8102e, NY_SILVER = 0xc3c8cf, NY_GOLD = 0xc9962b;
const RED = NY_RED, DKRED = 0x8f0c22, SILVER = NY_SILVER, DKSILVER = 0x8a9099, GOLD = NY_GOLD, BRIGHT_GOLD = 0xf2c94c;
const BULBS = [0xffd24a, 0xff3b3b, 0xf4f7ff];             // gold, red, white
const S = (r, n = 10) => new THREE.SphereGeometry(r, n, Math.max(6, n - 4));
const C = (r0, r1, h, n = 16) => new THREE.CylinderGeometry(r0, r1, h, n);
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

// trimmings on a car: `parts` painted like the train, `glow` drawn unlit
function deco(car, parts, glow = []) {
  if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; car.group.add(m); }
  if (glow.length) car.group.add(new THREE.Mesh(mergeParts(glow), GLOW));
  return car;
}
// a string of bulbs along both sides at height y, half width hw, from z0 to z1
const lights = (glow, hw, y, z0, z1, step = 0.45) => { let k = 0; for (let z = z0; z <= z1 + 1e-6; z += step, k++) for (const s of [-1, 1]) glow.push({ geo: S(0.05, 8), color: BULBS[k % 3], x: s * hw, y: y - Math.abs(Math.sin(k * 1.3)) * 0.04, z }); };
// a gold five-pointed star facing +z (or turned by ry), r across its points
const starGeo = (r, t = 0.05) => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.translate(0, 0, -t / 2); return g;
};
const star = (list, x, y, z, r, ry = 0, color = BRIGHT_GOLD) => list.push({ geo: starGeo(r), color, x, y, z, ry });
// a glittering "midnight ball" on a short mast: a silver ball with gold and red facets that glow
const ball = (parts, glow, x, y, z, r = 0.32) => {
  parts.push({ geo: C(0.035, 0.045, 0.5, 10), color: DKSILVER, x, y: y + 0.25, z });
  parts.push({ geo: new THREE.IcosahedronGeometry(r, 2), color: SILVER, x, y: y + 0.5 + r, z });
  for (let i = 0; i < 14; i++) { const a = i * 2.4, b = Math.acos(1 - 2 * (i + 0.5) / 14); glow.push({ geo: S(r * 0.14, 6), color: BULBS[i % 3], x: x + Math.sin(b) * Math.cos(a) * r * 1.02, y: y + 0.5 + r + Math.cos(b) * r * 1.02, z: z + Math.sin(b) * Math.sin(a) * r * 1.02 }); }
};

// ============================================================ 1. THE COUNTDOWN FREIGHT (the easy one)
// A four-axle road diesel in red with a silver roof and gold sill, hood stripe and handrails; gold stars on the nose;
// then a red box car with gold bands, a silver covered hopper, a gold tank car, a silver box car, a red gondola and a
// red caboose with lights along its roof.
export function nyFreightDiesel() {
  const e = buildRoadDiesel({ cab: 'standard', axles: 4, color: RED, accent: GOLD, roof: SILVER, stripe: true, number: '1231' }), p = [], g = [], h = e.length / 2;
  star(p, 0, 2.05, h - 0.74, 0.32);                                                  // on the short hood's front
  lights(g, 1.42, 1.6, -h + 0.7, h - 0.7, 0.5);                                      // along the walkway rails
  return deco(e, p, g);
}
// a box car with two gold bands round it and a gold star on each door
const bandedBox = (col, band) => {
  const c = buildBoxcar(col), p = [];
  for (const z of [-3.6, 3.6]) for (const s of [-1, 1]) p.push({ geo: new THREE.BoxGeometry(0.03, 2.6, 0.32), color: band, x: s * 1.47, y: 2.55, z });
  for (const s of [-1, 1]) star(p, s * 1.49, 2.7, 0, 0.42, s * Math.PI / 2, band === GOLD ? BRIGHT_GOLD : GOLD);
  return deco(c, p);
};
export function nyRedBox() { return bandedBox(RED, GOLD); }
export function nySilverBox() { return bandedBox(SILVER, RED); }
export function nyGoldTank() { const c = buildTankCar(GOLD), p = []; for (const z of [-3.2, 0, 3.2]) p.push({ geo: new THREE.TorusGeometry(1.07, 0.06, 8, 28), color: RED, y: 2.45, z }); return deco(c, p); }
export function nySilverHopper() { return buildCoveredHopper(SILVER, '20270', 8); }
export function nyRedGondola() { return buildGondola(RED); }
export function nyCaboose() { const c = buildCaboose(RED), g = []; lights(g, 1.45, 3.3, -3.6, 3.6, 0.5); return deco(c, [], g); }
export const nyFreightConsist = () => [nyFreightDiesel(), nyRedBox(), nySilverHopper(), nyGoldTank(), nySilverBox(), nyRedGondola(), nyCaboose()];

// ============================================================ 2. THE SPARKLER CHARGER
// The Charger in silver with a red nose and roof, gold where its white band was, and gold sparkler bursts on its sides.
const burst = (g, x, y, r) => {
  g.save(); g.lineCap = 'round';
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, r0 = r * 0.18, r1 = r * (k % 2 ? 0.75 : 1); g.strokeStyle = k % 3 === 1 ? '#c8102e' : '#f2c94c'; g.lineWidth = Math.max(2, r * 0.07); g.beginPath(); g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); g.stroke(); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x + Math.cos(a) * r1, y + Math.sin(a) * r1, Math.max(1.5, r * 0.05), 0, Math.PI * 2); g.fill(); }
  g.restore();
};
export function nySparklerCharger() {
  const e = buildCharger({
    key: 'newyear', number: '2027', colors: { BLUE: SILVER, MIDNIGHT: DKRED, RED, WHITE: GOLD },
    decor(g, { X, Y }) { for (const [z, yy, r] of [[-5.5, 2.45, 120], [-3.0, 1.85, 80], [-0.8, 2.5, 105], [1.7, 1.9, 70]]) burst(g, X(z), Y(yy), r); },
  });
  const g = []; lights(g, 1.0, 3.9, -6.7, 2.2);
  return deco(e, [], g);
}
const sparkleCoach = () => { const c = buildCoachIn({ body: SILVER, stripe: RED, roof: DKSILVER }), g = []; lights(g, 1.32, 3.42, -c.length / 2 + 0.5, c.length / 2 - 0.5, 0.6); return deco(c, [], g); };
export const nySparkleCoach = sparkleCoach;
export const nySparklerConsist = () => [nySparklerCharger(), sparkleCoach(), sparkleCoach(), sparkleCoach()];

// ============================================================ 3. THE CONFETTI CHIEF
// A red streamlined cab unit with gold bands, silver coaches with a gold stripe and a dome car in the middle; gold
// stars on the cab unit's nose and bulbs along every roof.
export function nyChiefUnit() {
  const e = buildFUnitIn({ body: RED, accent: GOLD, number: '1201' }), p = [], g = [], h = e.length / 2;
  lights(g, 1.2, 3.9, -h + 0.8, h - 3.2, 0.55);
  return deco(e, p, g);
}
const chiefCoach = (dome = false) => { const c = buildCoachIn({ body: SILVER, stripe: GOLD, roof: RED, dome }), g = []; lights(g, 1.32, 3.42, -c.length / 2 + 0.5, c.length / 2 - 0.5, 0.6); return deco(c, [], g); };
export function nyChiefCoach() { return chiefCoach(false); }
export function nyChiefDome() { return chiefCoach(true); }
export const nyChiefConsist = () => [nyChiefUnit(), chiefCoach(), chiefCoach(true), chiefCoach()];

// ============================================================ 4. THE MIDNIGHT BULLET
// A silver high-speed set: a red stripe, gold skirts, a darker silver roof; the tail car carries the midnight ball.
const BUL = { body: SILVER, stripe: RED, skirt: GOLD, roof: DKSILVER };
export function nyBulletLead() { const c = buildSpeedLead(BUL), g = []; lights(g, 1.38, 3.55, -c.length / 2 + 0.6, c.length / 2 - 7.2, 0.6); return deco(c, [], g); }
export function nyBulletCar() { const c = buildSpeedCar(BUL), g = []; lights(g, 1.38, 3.55, -c.length / 2 + 0.6, c.length / 2 - 0.6, 0.6); return deco(c, [], g); }
export function nyBulletTail() {
  const c = buildSpeedTail(BUL), p = [], g = [];
  // the tail is the lead turned round: its nose points to -z. The ball stands on the roof just behind the cab.
  ball(p, g, 0, (c.topY || 3.75) - 0.1, -2.0, 0.3);
  lights(g, 1.38, 3.55, -c.length / 2 + 7.2, c.length / 2 - 0.6, 0.6);
  return deco(c, p, g);
}
export const nyBulletConsist = () => [nyBulletLead(), nyBulletCar(), nyBulletCar(), nyBulletTail()];

// ============================================================ 5. THE GOLDEN HUDSON (the hard one)
// The New York Central J-3a Hudson, unstreamlined 4-6-4 with Boxpok drivers, in gold: red cab roof, red trim lines
// and red driving wheels; a silver smokebox front, silver boiler bands and silver domes. Gold stars on the smokebox,
// bulbs round the cab, then its tender and three gold coaches with red stripes and silver roofs.
export function nyHudson() {
  const e = buildSteamer({
    length: 14.5, bogieSpacing: 9.2, rB: 1.0, yB: 2.6, zSmoke: 5.35, zCab: -5.0, cabLen: 2.1, fireLen: 2.3, smokeLen: 1.6,
    drivers: { r: 0.87, zs: [-1.29, 0.57, 2.43], main: 1, style: 'boxpok' }, lead: { r: 0.36, zs: [3.6, 5.1] }, trail: { r: 0.42, zs: [-4.9, -3.55] }, tyres: true,
    stack: 'capped', stackH: 0.36, domes: [{ z: 2.6, r: 0.38, h: 0.3, flat: 0.55 }, { z: 0.3, r: 0.4, h: 0.36, flat: 0.6, valves: true }], bellZ: 3.4, pilot: 'cow', headlight: 'center',
    colors: { boiler: GOLD, cab: GOLD, smokebox: DKSILVER, roof: RED, trim: RED, band: SILVER, wheels: 'red' }, number: '5426', numberColor: '#c8102e',
  });
  const p = [], g = [];
  for (const s of [-1, 1]) star(p, s * 0.52, 2.95, 5.6, 0.2);
  star(p, 0, 3.35, 5.6, 0.26);
  for (const z of [3.8, 1.6, -0.6, -2.8]) p.push({ geo: new THREE.TorusGeometry(1.03, 0.035, 8, 32), color: SILVER, y: 2.6, z });   // polished bands
  lights(g, 1.36, 3.46, -6.6, -4.4); lights(g, 1.06, 2.9, -3.6, 4.8, 0.6);
  return deco(e, p, g);
}
export function nyHudsonTender() {
  const t = buildSteamTender({ length: 8.5, bogieSpacing: 5.2, color: GOLD, top: 0x9b7a2a, stripe: [RED, 1.9, 1.98], load: 'coal', number: '5426', height: 3.0 }), g = [];
  lights(g, 1.5, 3.06, -3.9, 3.9);
  return deco(t, [], g);
}
const hudsonCoach = () => { const c = buildCoachIn({ body: GOLD, stripe: RED, roof: SILVER }), g = []; lights(g, 1.32, 3.42, -c.length / 2 + 0.5, c.length / 2 - 0.5, 0.6); return deco(c, [], g); };
export function nyHudsonCoach() { return hudsonCoach(); }
export const nyHudsonConsist = () => [nyHudson(), nyHudsonTender(), hudsonCoach(), hudsonCoach(), hudsonCoach()];
