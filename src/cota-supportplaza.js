// cota-supportplaza.js — the SUPPORT SERIES PLAZA in TX Speedway's support paddock (the owner, 9 Dec 2026: "more support
// series meet and greets" and "some support series displays"). Past the Le Mans Fan Village and the monorail, along the
// paddock road outside the back straight, fronts at lat -86 facing the road (the fan village's line), open to everyone:
//   - MEET & GREET stages, one for each support series at the 2026 race: F1 ACADEMY (it races on the Thursday of the
//     2026 USGP), FIA FORMULA 3, FIA FORMULA 2, the GT3 CHALLENGE and LE MANS. A stage with the series' backdrop, a
//     signing table with three drivers in their team suits and helmets, a roped queue with fans in it, a photo wall.
//     E: a driver signs a photo for you (the next one you do not have: collect the whole series), and a selfie.
//   - the SUPPORT SERIES SHOWCASE: a long open pavilion with one car of each series on a turning plinth (F1 Academy,
//     F3, F2, GT3, LMP2, Hypercar), each with a board of what it is (engine, power, weight, top speed). E reads it.
// Area taken: lap s 5440..5640, lat -84..-112 (the plaza's paving), the monorail (s 5284..5400) is left clear.
import * as THREE from 'three';
import { heightAt } from './world.js';
import { lapPoint } from './cotalayout.js';
import { sign } from './terminal.js';
import { siteXY, person, SKIN, poleSign, chair } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { helmetMesh } from './gfx/helmet.js';
import { SERIES } from './cotaseries.js';
import { TEAMS } from './cotarace.js';
import { SHOP_ITEMS } from './shop.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const S0 = 5440, S1 = 5640, FRONT = -86;

// F1 Academy: one driver for each F1 team, in that team's colours (made-up names, as the game's F2 and F3 drivers are)
const ACADEMY_NAMES = ['Mia Torres', 'Chiara Bellini', 'Ava Lindgren', 'Sofia Hartmann', 'Lily Chen', 'Emma Novak', 'Zoe Laurent', 'Hana Ito', 'Isla Brooks', 'Nina Weber', 'Grace Miller'];
export const ACADEMY = TEAMS.map((t, i) => ({ name: ACADEMY_NAMES[i], team: t.name, num: 10 + i * 3, colors: [t.c[0], t.c[1]] }));
// who signs at each stage: [series id, title, colour, accent, list of { name, team, colors }]
const carCrew = (e) => ({ name: e.car + ' #' + e.num, team: e.team, colors: e.colors, car: true });
export const MEET = [
  { id: 'f1a', title: 'F1 ACADEMY', sub: 'MEET THE DRIVERS', col: 0x7b2cbf, acc: 0xff4fa3, list: ACADEMY },
  { id: 'f3', title: 'FIA FORMULA 3', sub: 'MEET THE DRIVERS', col: 0x1b9be0, acc: 0xffffff, list: SERIES.f3.entry },
  { id: 'f2', title: 'FIA FORMULA 2', sub: 'MEET THE DRIVERS', col: 0x0b2a6b, acc: 0x1b9be0, list: SERIES.f2.entry },
  { id: 'gt3', title: 'GT3 CHALLENGE', sub: 'MEET THE CREWS', col: 0xd4141e, acc: 0xffffff, list: SERIES.gt3.entry.map(carCrew) },
  { id: 'lm', title: 'LE MANS ENDURANCE', sub: 'MEET THE CREWS', col: 0x00305f, acc: 0xf2c300, list: SERIES.lemans.entry.map(carCrew) },
];
// the signed photos (free, collected): items in the shop's catalogue so they go in the backpack and on home shelves
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
for (const m of MEET) m.items = m.list.map((d) => {
  const it = { id: `cota26_sig_${m.id}_${slug(d.name)}`, name: `Signed Photo · ${d.name}`, emoji: '🖊️', price: 0, look: 'photo', c: d.colors[0], a: 0xffffff, sub: `${m.title.replace(/^FIA /, '')} · ${d.team}${d.car ? ' · signed by the crew' : ''}`, store: 'cota_autographs' };
  SHOP_ITEMS[it.id] = it; return it;
});

// the showcase cars: [series, the car, make(), board lines]
const SHOWCASE = [
  { title: 'F1 ACADEMY', col: 0x7b2cbf, car: 'Tatuus F4-T421', lines: ['1.4 L turbo four · 165 hp', '570 kg with the driver', 'top speed about 230 km/h', 'all-women series · one driver per F1 team'], make: () => { const g = buildF1Car({ era: 'f3', base: 0xff4fa3, accent: 0x7b2cbf, style: 1, number: 10, code: 'F1A', helmet: 0xff4fa3, wheels: 'fixed' }); g.scale.setScalar(0.9); return g; } },
  { title: 'FIA FORMULA 3', col: 0x1b9be0, car: 'Dallara F3 2025', lines: ['3.4 L V6 · 380 hp', '673 kg with the driver', 'top speed about 300 km/h', '30 cars · the step after F4'], make: () => buildF1Car({ era: 'f3', base: 0xd4141e, accent: 0xf2f2f2, style: 0, number: 1, code: 'ROM', wheels: 'fixed' }) },
  { title: 'FIA FORMULA 2', col: 0x0b2a6b, car: 'Dallara F2 2024', lines: ['3.4 L V6 turbo · 620 hp', '795 kg with the driver', 'top speed about 335 km/h', 'the last step before F1'], make: () => buildF1Car({ era: 'f2', base: 0x15171a, accent: 0x2ec4ff, style: 1, number: 3, code: 'WEB', wheels: 'fixed' }) },
  { title: 'GT3 CHALLENGE', col: 0xd4141e, car: 'Corvette Z06 GT3.R', lines: ['5.5 L flat-plane V8 · about 500 hp', 'about 1,300 kg', 'top speed about 285 km/h', 'built in Bowling Green, Kentucky'], make: () => buildRoadCar({ type: 'gt3', color: 0xf2c300, accent: 0x16181b, static: true, number: 33 }) },
  { title: 'LE MANS · LMP2', col: 0x00305f, car: 'Oreca 07 Gibson', lines: ['4.2 L Gibson V8 · about 600 hp', '930 kg', 'top speed about 330 km/h', 'every LMP2 team runs the same car'], make: () => buildRoadCar({ type: 'lmp2', color: 0xff6a00, accent: 0x0d2b5c, static: true, number: 22 }) },
  { title: 'LE MANS · HYPERCAR', col: 0x00305f, car: 'Luxury American V-Series.R', lines: ['5.5 L V8 hybrid · about 680 hp', '1,030 kg', 'top speed about 340 km/h', 'won its class at Daytona'], make: () => buildRoadCar({ type: 'hypercar', color: 0x13213f, accent: 0xd9b13b, static: true, number: 12 }) },
];

export function buildSupportPlaza(root) {
  const group = new THREE.Group(); group.name = 'support-plaza'; root.add(group);
  const amen = [], sites = [], turning = [];
  // a building frame at lap s, front at lat, x running away from the road (outward), z along the lap
  const at = (s, lat) => { const p = lapPoint(s, lat); let g = -1e9; for (const [ds, dl] of [[0, 0], [-6, -8], [6, -8], [-6, 0], [6, 0]]) g = Math.max(g, heightAt(lapPoint(s + ds, lat + dl).x, lapPoint(s + ds, lat + dl).z)); const S = siteXY(group, p.x, g - 0.04, p.z, Math.atan2(p.nz, -p.nx)); sites.push(S); return S; };
  const amenS = (S, x, z, r, kind, label, use) => { const [wx, wz] = S.W(x, z); amen.push({ x: wx, z: wz, y: S.gy, r, kind, label, use }); };
  // ---- the paving: the whole plaza, a kerb along the road ----
  {
    // (in 20 m pieces that follow the bend of the paddock road, each on its own ground)
    let P = null;
    for (let s0 = S0, k = 0; s0 < S1; s0 += 20, k++) {
      const Q = at(s0 + 10, FRONT + 2); if (!P) P = Q;
      Q.floor.push({ geo: B(28, 0.5, 20.8), color: 0xb9b6ae, x: 12, y: -0.15, z: 0 });
      Q.box(0.25, 0.3, 20.8, 0xd8d6d0, -2.1, 0.0, 0);
      Q.walk(12, 0, 14, 10.4, 0.1);
      if (k % 2 === 0) {                                             // lamps along the road with the series' banners
        Q.parts.push({ geo: CY(0.09, 0.12, 6, 12), color: 0x3a3d42, x: -1.2, y: 3, z: 0 }); Q.box(0.8, 0.1, 0.25, 0x3a3d42, -0.9, 6, 0); Q.lights.push({ geo: B(0.5, 0.06, 0.2), color: 0xfff1d0, x: -0.75, y: 5.93, z: 0 });
        const m = MEET[(k / 2) % MEET.length]; Q.box(0.04, 1.6, 0.7, m.col, -1.2, 4.4, 0.45); Q.box(0.05, 0.25, 0.7, m.acc, -1.2, 3.75, 0.45);
        Q.block(-1.2, 0, 0.15, 0.15, 6);
      }
    }
    const len = 20;
    poleSign(P, 'SUPPORT SERIES PLAZA  ·  MEET THE DRIVERS  ·  SHOWCASE', '#17181b', '#ffffff', 12, 0.9, -1.6, -len / 2 + 4, 4.4);
    P.block(-1.6, -len / 2 + 4, 0.2, 6, 4.4);
  }
  // ---- the five meet & greet stages ----
  MEET.forEach((m, i) => {
    const S = at(S0 + 15 + i * 22, FRONT);
    const w = 16, d = 11, col = m.col, accHex = hex(m.acc);
    // the stage: a raised deck, a backdrop wall with the series' picture, a canopy on two posts
    S.box(d - 3, 0.6, w - 2, 0x2b2d31, (d + 3) / 2, 0.3, 0);
    S.walk((d + 3) / 2, 0, (d - 3) / 2, (w - 2) / 2, 0.6);
    for (const sd of [-1, 1]) for (let k = 1; k <= 3; k++) { S.box(0.3, k * 0.2, 2, 0x3a3d42, 3 - (4 - k) * 0.3 + 0.15, k * 0.1, sd * 5.5); }
    S.box(0.4, 4.4, w, col, d, 2.2, 0); S.block(d, 0, 0.25, w / 2, 4.4);
    const back = backdropTex(m); if (back) { const pm = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, 3.6), new THREE.MeshBasicMaterial({ map: back, toneMapped: false })); pm.position.set(d - 0.22, 2.55, 0); pm.rotation.y = -Math.PI / 2; S.group.add(pm); }
    for (const sd of [-1, 1]) { S.parts.push({ geo: CY(0.12, 0.12, 5, 14), color: 0x3a3d42, x: 3.2, y: 2.5, z: sd * (w / 2 - 0.4) }); S.block(3.2, sd * (w / 2 - 0.4), 0.2, 0.2, 5); }
    S.box(d - 2.6, 0.25, w + 0.6, 0xf4f4f0, (d + 3.6) / 2, 5.0, 0); S.box(0.06, 0.7, w + 0.6, col, 3.2, 4.6, 0);
    sign(S.group, m.title + '  ·  ' + m.sub, hex(col), accHex, Math.min(w - 1, 12), 0.62, 3.14, 4.6, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the signing table with three drivers behind it and their helmets on it
    S.box(1.0, 0.06, 7.4, 0xf4f4f0, 6.2, 1.38, 0); S.box(0.06, 0.74, 7.4, col, 5.72, 0.98, 0); S.block(6.2, 0, 0.55, 3.8, 1.5);
    const list = m.list, pick = [0, Math.floor(list.length / 3), Math.floor(2 * list.length / 3)].map((k) => list[k]);
    pick.forEach((dr, k) => {
      const z = -2.6 + k * 2.6, [c0, c1] = dr.colors;
      chair(S, 7.2, z, -Math.PI / 2); for (const p of S.parts.slice(-6)) p.y += 0.6;
      const rig = person(S, { shirt: c0, pants: c0, skin: SKIN[(i + k) % 4], hair: [0x3a2a1c, 0x1a1a1e, 0x6b3a1e, 0xb8860b][(i * 3 + k) % 4], shoes: c1 }, 7.0, z, -Math.PI / 2, 0.64);
      rig.root.parent.position.y = 0.6 + 0.3;
      const hm = helmetMesh({ r: 0.15, color: c0, stripes: [c1], detail: 'lo' }); hm.position.set(6.0, 1.56, z + 0.9); hm.rotation.y = -Math.PI / 2; hm.castShadow = true; S.detail.add(hm);
      for (let q = 0; q < 3; q++) S.box(0.2, 0.012, 0.28, 0xffffff, 5.95, 1.42, z - 0.5 + q * 0.3);
    });
    // the queue: posts and a rope in front of the stage, three fans waiting, a photo wall at the side
    for (let k = 0; k < 6; k++) { S.parts.push({ geo: CY(0.05, 0.05, 1.0, 10), color: 0xc9a227, x: 0.8 + k * 0.9, y: 0.5, z: -4.6 }); S.parts.push({ geo: CY(0.16, 0.18, 0.04, 14), color: 0x3a3d42, x: 0.8 + k * 0.9, y: 0.02, z: -4.6 }); }
    S.box(4.6, 0.05, 0.05, m.id === 'f1a' ? 0xff4fa3 : 0xb01e2a, 3.05, 0.92, -4.6);
    [[1.2, -3.6, 0], [2.2, -3.7, 1], [3.2, -3.5, 2]].forEach(([x, z, k]) => person(S, { shirt: [m.col, 0xf2c300, 0x2e7d46][k], pants: 0x35415c, skin: SKIN[(i + k + 1) % 4], hair: 0x3a2a1c, shoes: 0x2b2b30, hatStyle: k === 1 ? 'cap' : undefined, hatColor: m.col }, x, z, Math.PI * 0.6, [0.58, 0.5, 0.62][k]));
    S.box(1.6, 2.4, 0.12, 0xf4f4f0, 1.2, 1.2, 6.4);
    const wall = photoWallTex(m); if (wall) { const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), new THREE.MeshBasicMaterial({ map: wall })); pm.position.set(1.2, 1.25, 6.33); pm.rotation.y = Math.PI; S.group.add(pm); }
    S.block(1.2, 6.4, 0.8, 0.1, 2.4);
    // E: a signed photo (the next one you have not got) and a selfie
    let seq = 0;
    amenS(S, 4.2, 0, 3.4, 'meetgreet', `🖊️ Press E — ${m.title} meet & greet: a signed photo and a selfie`, (ctx) => {
      const left = m.items.filter((it) => !(ctx.owns && ctx.owns(it.id)));
      if (!left.length) { ctx.toast(`🤳 You have all ${m.items.length} ${m.title} signed photos! Here's a selfie with the drivers instead.`, 5000); return; }
      const it = left[seq++ % left.length], who = it.name.replace('Signed Photo · ', '');
      if (ctx.give) ctx.give(it.id);
      ctx.toast(`🖊️ ${who} signed a photo for you! (${m.items.length - left.length + 1} of ${m.items.length} ${m.title})  🤳 Selfie taken too!`, 6000);
      if (ctx.note) ctx.note('autograph', 1);
    });
    amenS(S, 1.2, 5.4, 1.6, 'photowall', `📸 Press E — photo at the ${m.title} wall`, (ctx) => ctx.toast(`📸 Say "cheese"! A photo at the ${m.title} wall, saved to your phone.`, 4000));
  });
  // ---- the SHOWCASE: a long open pavilion, six cars on turning plinths, a board by each ----
  {
    const len = 84, d = 16, S = at(S0 + 15 + 5 * 22 - 11 + 3 + len / 2, FRONT);
    S.floor.push({ geo: B(d, 0.14, len), color: 0x2b2d31, x: d / 2, y: 0.07, z: 0 });
    S.walk(d / 2, 0, d / 2, len / 2, 0.14);
    // the roof: a flat white canopy on slim columns, a fascia with the name
    for (let z = -len / 2 + 0.4; z <= len / 2 - 0.3; z += len / 6) for (const x of [0.4, d - 0.4]) { S.parts.push({ geo: CY(0.16, 0.16, 5.2, 14), color: 0xe9ebee, x, y: 2.6, z }); S.block(x, z, 0.2, 0.2, 5.2); }
    S.box(d + 1.2, 0.35, len + 1.2, 0xf4f4f0, d / 2, 5.35, 0);
    S.box(0.4, 1.0, len + 1.2, 0x17181b, -0.4, 5.1, 0);
    sign(S.group, 'SUPPORT SERIES SHOWCASE  ·  F1 ACADEMY  ·  F3  ·  F2  ·  GT3  ·  LE MANS', '#17181b', '#ffffff', 40, 0.8, -0.62, 5.1, 0, -Math.PI / 2, { lit: true, px: 2048 });
    S.box(0.3, 3.4, len, 0x17181b, d - 0.2, 1.84, 0); S.block(d - 0.2, 0, 0.2, len / 2, 3.6);
    for (let z = -len / 2 + 3; z < len / 2 - 2; z += 4) S.lights.push({ geo: B(d - 2, 0.05, 0.2), color: 0xfff6e0, x: d / 2, y: 5.15, z });
    SHOWCASE.forEach((c, k) => {
      const z = -len / 2 + 7 + k * (len - 14) / 5, x = 8.4;
      S.parts.push({ geo: CY(3.0, 3.1, 0.3, 40), color: 0x17181b, x, y: 0.29, z });
      S.lights.push({ geo: new THREE.TorusGeometry(3.02, 0.04, 6, 48), color: c.col === 0x7b2cbf ? 0xff4fa3 : 0xffffff, x, y: 0.44, z, rx: Math.PI / 2 });
      const car = c.make(); const [wx, wz] = S.W(x, z); car.position.set(wx, S.gy + 0.44 + (car.userData && car.userData.wheels ? 0 : 0), wz);
      car.rotation.y = S.ry + k * 0.7; group.add(car); turning.push({ car, rate: 0.12 + (k % 2) * 0.05 });
      S.block(x, z, 2.9, 2.9, 1.4);
      // the board in front: a stand with what the car is
      const tex = boardTex(c);
      S.box(0.1, 1.6, 0.1, 0x3a3d42, 3.1, 0.8 + 0.14, z - 2.1); S.box(0.1, 1.6, 0.1, 0x3a3d42, 3.1, 0.94, z + 2.1);
      if (tex) { const bm = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); bm.position.set(3.04, 1.55, z); bm.rotation.y = -Math.PI / 2; S.group.add(bm); }
      S.box(0.06, 1.6, 4.2, 0x17181b, 3.1, 1.55, z);
      S.block(3.1, z, 0.1, 2.1, 2.4);
      amenS(S, 2.0, z, 2.6, 'showcase', `🏎️ Press E — ${c.title}: the ${c.car}`, (ctx) => ctx.toast(`🏎️ ${c.title}: the ${c.car}. ${c.lines.join(' · ')}.`, 7000));
    });
    person(S, { shirt: 0x17181b, pants: 0x17181b, skin: SKIN[1], hair: 0x1a1a1e, shoes: 0x17181b }, 4.4, 30, -Math.PI / 2, 0.64);
    person(S, { shirt: 0xff4fa3, pants: 0x35415c, skin: SKIN[2], hair: 0x6b3a1e, shoes: 0x2b2b30 }, 2.2, -33, Math.PI * 0.4, 0.52);
    person(S, { shirt: 0x1b9be0, pants: 0x35415c, skin: SKIN[0], hair: 0x3a2a1c, shoes: 0x2b2b30 }, 2.6, -10, Math.PI * 0.6, 0.62);
  }
  for (const S of sites) S.finish();
  const c = (() => { const p = lapPoint((S0 + S1) / 2, -100); return { x: p.x, z: p.z }; })();
  return {
    group, amenities: amen, center: c,
    near: (px, pz) => (Math.hypot(px - c.x, pz - c.z) < 160 ? amen : []),
    update(dt, cam) { if (cam && Math.hypot(cam.x - c.x, cam.z - c.z) > 600) return; for (const t of turning) t.car.rotation.y += t.rate * Math.min(dt, 0.1); },
  };
}

// ---------------------------------------------------------------------------------------------------- pictures
const texOf = (w, h, draw) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const fit = (g, text, max, size, weight = 'bold') => { g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; while (g.measureText(text).width > max && size > 8) { size -= 2; g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; } };
function backdropTex(m) {
  return texOf(2048, 460, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, hex(m.col)); gr.addColorStop(1, '#0d0f14'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = hex(m.acc); g.globalAlpha = 0.18; g.lineWidth = 26; for (let k = -6; k < 26; k++) { g.beginPath(); g.moveTo(k * 110, h); g.lineTo(k * 110 + h, 0); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = hex(m.acc); g.fillRect(0, h - 26, w, 10);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(g, m.title, w * 0.8, 170, '900'); g.fillText(m.title, w / 2, h * 0.4);
    fit(g, m.sub + '  ·  UNITED STATES GRAND PRIX  ·  TX Speedway', w * 0.8, 64); g.fillText(m.sub + '  ·  UNITED STATES GRAND PRIX  ·  TX Speedway', w / 2, h * 0.74);
  });
}
function photoWallTex(m) {
  return texOf(256, 384, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) { g.fillStyle = (x + y) % 2 ? hex(m.col) : '#17181b'; fit(g, m.title, 76, 16); g.fillText(m.title, 42 + x * 86, 30 + y * 64); }
  });
}
function boardTex(c) {
  return texOf(1024, 384, (g, w, h) => {
    g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); g.fillStyle = hex(c.col); g.fillRect(0, 0, w, 86);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; fit(g, c.title, w - 60, 52, '900'); g.fillText(c.title, 30, 44);
    fit(g, c.car, w - 60, 46); g.fillStyle = '#f2c300'; g.fillText(c.car, 30, 128);
    g.fillStyle = '#e8e8e8'; c.lines.forEach((l, k) => { fit(g, '•  ' + l, w - 60, 34, '600'); g.fillText('•  ' + l, 30, 186 + k * 50); });
  });
}
