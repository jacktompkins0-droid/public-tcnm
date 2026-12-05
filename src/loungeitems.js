// loungeitems.js — the things you are handed in the airport lounges (lounges.js): free drinks from the bar and
// free grand prix merchandise (a team cap, a 1:18-ish model of the team's car, the gold-trimmed #16 helmet).
// They go in your backpack like the toy shop's minis; items.js adds them to ITEM_CATALOG.
// Real sizes: a cap is about 20 cm across, a tall glass 15 cm, the model car 30 cm long, the mini helmet 16 cm.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { buildF1Car } from './gfx/f1car.js';
import { TEAMS, T_RACING } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const mesh = (parts) => { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; return m; };

export const teamSlug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '');
export const ALL_TEAMS = [...TEAMS, T_RACING];

// a six-panel baseball cap in the team's colours: crown, curved peak, a front panel in the second colour, a button
function capParts(c0, c1) {
  const p = [];
  p.push({ geo: new THREE.SphereGeometry(0.098, 22, 10, 0, Math.PI * 2, 0, HALF), color: c0, y: 0.05, sy: 0.78 });   // crown
  p.push({ geo: CY(0.098, 0.098, 0.022, 22), color: c0, y: 0.048 });                                                   // band
  p.push({ geo: new THREE.SphereGeometry(0.1, 14, 6, -0.62, 1.24, 0.42, 0.7), color: c1, y: 0.05, sy: 0.78 });      // front panel
  p.push({ geo: CY(0.092, 0.092, 0.008, 22, 1, false, -HALF, Math.PI), color: c0, y: 0.04, z: 0.07, sz: 0.85, rx: 0.12 });   // peak
  p.push({ geo: CY(0.093, 0.093, 0.003, 22, 1, false, -HALF, Math.PI), color: c1, y: 0.0445, z: 0.0705, sz: 0.85, rx: 0.12 }); // peak edge in colour 2
  p.push({ geo: new THREE.SphereGeometry(0.011, 10, 6), color: c1, y: 0.127 });                                         // button
  return p;
}
function drinkParts(liquid, extra) {
  const p = [];
  p.push({ geo: CY(0.034, 0.03, 0.15, 20), color: 0xdfe8ec, y: 0.075 });          // the glass
  p.push({ geo: CY(0.031, 0.028, 0.11, 20), color: liquid, y: 0.062 });           // what is in it, under the rim
  p.push({ geo: CY(0.035, 0.035, 0.006, 20), color: 0xf4f8fa, y: 0.149 });        // rim
  p.push({ geo: CY(0.0045, 0.0045, 0.2, 8), color: extra.straw || 0xf4f4f4, x: 0.012, y: 0.14, rz: -0.18 });   // straw
  if (extra.slice) p.push({ geo: CY(0.024, 0.024, 0.006, 16), color: extra.slice, x: -0.03, y: 0.15, rz: HALF, ry: 0.4 });
  if (extra.cream) p.push({ geo: new THREE.SphereGeometry(0.03, 14, 8, 0, Math.PI * 2, 0, HALF), color: 0xfbf6ec, y: 0.118 });
  return p;
}

export const LOUNGE_DRINKS = ['drink_lemonade', 'drink_cocoa', 'drink_oj', 'drink_cola', 'drink_shake'];

export const LOUNGE_ITEMS = {
  drink_lemonade: { name: 'Lounge Lemonade', emoji: '🍋', desc: 'Fresh lemonade with a slice of lemon, free in the airport lounge.', make: () => mesh(drinkParts(0xf6e58d, { slice: 0xf2d33a, straw: 0xf2d33a })) },
  drink_cocoa: { name: 'Hot Chocolate', emoji: '☕', desc: 'Hot chocolate with cream on top, free in the airport lounge.', make: () => mesh(drinkParts(0x5b3a24, { cream: true, straw: 0xb8121c })) },
  drink_oj: { name: 'Orange Juice', emoji: '🍊', desc: 'A tall glass of orange juice from the lounge bar.', make: () => mesh(drinkParts(0xf39c12, { slice: 0xe67e22 })) },
  drink_cola: { name: 'Cola', emoji: '🥤', desc: 'A cola with ice from the lounge bar.', make: () => mesh(drinkParts(0x3b1f12, { straw: 0xc0392b })) },
  drink_shake: { name: 'Strawberry Milkshake', emoji: '🍓', desc: 'A strawberry milkshake from the lounge bar.', make: () => mesh(drinkParts(0xf3a6b8, { cream: true, straw: 0xff6fb5 })) },
  helmet_16: {
    name: 'Gold #16 Mini Helmet', emoji: '⛑️', desc: 'A gold-trimmed mini racing helmet in red, white and light blue with the 16. Only from the Ten-Hour Club.',
    make: () => {
      const p = [];
      p.push({ geo: new THREE.SphereGeometry(0.08, 24, 16), color: 0xf4f4f4, y: 0.1, sy: 1.05, sz: 1.12 });                         // shell
      p.push({ geo: new THREE.SphereGeometry(0.0812, 24, 6, 0, Math.PI * 2, 0.5, 0.42), color: 0xd4141e, y: 0.1, sy: 1.05, sz: 1.12 });   // red band
      p.push({ geo: new THREE.SphereGeometry(0.0815, 24, 4, 0, Math.PI * 2, 0.92, 0.12), color: 0x8fd3f4, y: 0.1, sy: 1.05, sz: 1.12 });  // light blue stripe
      p.push({ geo: new THREE.SphereGeometry(0.0818, 24, 3, 0, Math.PI * 2, 1.04, 0.05), color: 0xd9b23c, y: 0.1, sy: 1.05, sz: 1.12 });  // gold pinstripe
      p.push({ geo: new THREE.SphereGeometry(0.0825, 18, 6, -0.95, 1.9, 1.25, 0.42), color: 0x1d2738, y: 0.1, sy: 1.05, sz: 1.12 });     // visor
      p.push({ geo: CY(0.07, 0.07, 0.012, 22), color: 0x17181b, y: 0.025 });                                                          // neck ring
      p.push({ geo: CY(0.06, 0.07, 0.02, 22), color: 0xd9b23c, y: 0.008 });                                                           // little gold stand
      return mesh(p);
    },
  },
};
// a cap and a model car for every team (the lounges hand out their sponsor's)
for (const t of ALL_TEAMS) {
  const s = teamSlug(t.name);
  LOUNGE_ITEMS['cap_' + s] = { name: `${t.name} Team Cap`, emoji: '🧢', desc: `A ${t.name} team cap, free in the airport lounge.`, make: () => mesh(capParts(t.c[0], t.c[1])) };
  LOUNGE_ITEMS['minicar_' + s] = {
    name: `${t.name} Model Car`, emoji: '🏎️', toy: true, desc: `A model of the ${t.name} ${t.car || ''} grand prix car, free in the airport lounge.`,
    make: () => {
      const g = new THREE.Group();
      const car = buildF1Car({ base: t.c[0], accent: t.c[1], style: t.style, helmet: t.helmet, number: (t.drivers && t.drivers[0][2]) || 16 });
      car.scale.setScalar(0.055); car.position.y = 0.012; g.add(car);
      g.add(mesh([{ geo: B(0.12, 0.01, 0.34), color: 0x17181b, y: 0.005 }]));    // the display plinth
      return g;
    },
  };
}
// the model aeroplanes you build at the Hangar Below's workbenches (modelkits.js, underairport.js) go in the catalogue here too
import { MODEL_KIT_ITEMS } from './modelkits.js';
Object.assign(LOUNGE_ITEMS, MODEL_KIT_ITEMS);
