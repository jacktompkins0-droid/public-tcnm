// cota-sponsor-zones.js — the AMEX RACING CLUB (with its Recovery Room upstairs) and the Junior Bull FAN ZONE behind the
// Turn 15 grandstand at TX Speedway, and a few small fun things in the support paddock. The owner's brief (8 Dec 2026).
//
// Modelled on the real things (see /workspace/amex-vcarb-research/notes.md when it is on the box):
//   - Green Card at F1 races builds a two-storey "Green Card Racing Club": downstairs a lanyard station, challenges and goodies,
//     upstairs the card members' RECOVERY ROOM with massage chairs, mirrors to freshen up, sunscreen, a sports drink
//     stand and F1 ACADEMY helmets and suits on show; Green Card Race Radio kiosks; a priority entrance; cooling towels.
//     Here the downstairs is the owner's "Green Card fan zone": the history of the F1 world champions.
//   - Blue Bull Racing / Blue Card Cash App RB fan zones: a replica garage, pit-stop challenge, reaction wall, sims, a show car.
//     Junior Bull is known for one-off liveries made with its sponsors (Miami "Chameleon", Las Vegas glitter); the game's
//     GOLD VISA livery (gold, VISA in big letters, pictures of hotels) runs on the race cars every 10th race weekend.
//
// The rules (the owner's): you get in with 500 coins spent in the game (all of it) or the promo code; staff turn you
// away otherwise. Two lines: GOLD (2,000+ spent in that sponsor's stores, or with that card: no wait, straight into
// the Recovery Room paddock) and BLUE (a one-minute wait). A separate exit. The walls are solid and tall (blockers
// 30 m up): the gates are the only way in. Complimentary pretzel, drink and a towel (into the backpack) in both.
//
// Placement: everything is in the zone's own frame (cotalayout.js SPONSOR_PAD, the level pad behind the stand):
// X across (along the grandstand), Z away from the track (-Z faces the grandstand), y up from the pad.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior, heightAt } from './world.js';
import { SPONSOR_PAD as PAD } from './cotalayout.js';
import { sign } from './terminal.js';
import { extendShop, shopMesh } from './shop.js';
import { storeAtBack, shell, simRig } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { promoOn } from './loungepass.js';
import { SUPPORT_BAYS } from './cotaseries.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3, PI = Math.PI;
const AMEX = 0x016fd0, AMEX_DK = 0x00175a, WHITE = 0xf6f7f9, GOLD = 0xd4a62a, GOLD_LT = 0xf2cf63;
const VISA = 0x1a1f71, VBLUE = 0x1634cb, VGOLD = 0xf7b600, CASH = 0x00d64f, RB_RED = 0xdb0a40, RB_YEL = 0xffc906;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xd3d1ca });
const FLOOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a3a3a });
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

// ------------------------------------------------------------------------------------------------ who may come in
const num = (k) => { try { return +(localStorage.getItem(k) || 0) || 0; } catch (e) { return 0; } };
// all the coins spent in the game (main.js addCoins counts every spend from 8 Dec 2026; card spending before that counts too)
export const totalSpent = () => Math.max(num('tcnm_total_spent'), num('tcnm_amex_spent') + num('tcnm_visa_spent'));
export const sponsorSpent = (sp) => num('tcnm_sponsor_spent_' + sp);          // in that sponsor's own stores (shop.js pay)
const cardSpent = (sp) => num(sp === 'amex' ? 'tcnm_amex_spent' : 'tcnm_visa_spent');
export const canEnter = () => promoOn() || totalSpent() >= 500;
export const isGoldFor = (sp) => promoOn() || sponsorSpent(sp) >= 2000 || cardSpent(sp) >= 2000;
// the gold Blue Card livery: race weekend 10, 20, 30 ... (?visagold in the address shows it now, for pictures)
export const visaGoldWeekend = (n) => (typeof location !== 'undefined' && /[?&]visagold/.test(location.search)) || (n > 0 && n % 10 === 0);
export const racesToGold = (n) => (10 - (n % 10)) % 10;

// ------------------------------------------------------------------------------------------------ pictures
const texOf = (w, h, draw) => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const fit = (g, text, max, size, weight = 'bold', fam = '"Segoe UI", Verdana, sans-serif') => { g.font = `${weight} ${size}px ${fam}`; while (g.measureText(text).width > max && size > 8) { size -= 2; g.font = `${weight} ${size}px ${fam}`; } return size; };
const hexs = (c) => '#' + c.toString(16).padStart(6, '0');
// a little side view of a race car in a team's colour (for the champions' panels)
function carSide(g, x, y, w, col, acc) {
  const h = w * 0.22; g.fillStyle = col;
  g.beginPath(); g.moveTo(x, y + h * 0.75); g.lineTo(x + w * 0.18, y + h * 0.55); g.lineTo(x + w * 0.42, y + h * 0.45); g.lineTo(x + w * 0.5, y + h * 0.1); g.lineTo(x + w * 0.62, y + h * 0.1); g.lineTo(x + w * 0.7, y + h * 0.35); g.lineTo(x + w * 0.92, y + h * 0.35); g.lineTo(x + w * 0.92, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * 0.75); g.closePath(); g.fill();
  g.fillStyle = acc; g.fillRect(x + w * 0.2, y + h * 0.6, w * 0.6, h * 0.08);
  g.fillStyle = '#111'; for (const cx of [x + w * 0.16, x + w * 0.82]) { g.beginPath(); g.arc(cx, y + h * 0.78, h * 0.3, 0, 2 * PI); g.fill(); g.fillStyle = '#888'; g.beginPath(); g.arc(cx, y + h * 0.78, h * 0.12, 0, 2 * PI); g.fill(); g.fillStyle = '#111'; }
}
function hoardTex(kind) {
  return texOf(2048, 512, (g, w, h) => {
    if (kind === 'amex') {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a7fe0'); gr.addColorStop(1, '#00509e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 18; for (let k = -10; k < 30; k++) { g.beginPath(); g.moveTo(k * 110, h); g.lineTo(k * 110 + h, 0); g.stroke(); }
      g.fillStyle = '#ffffff'; g.fillRect(0, h - 46, w, 10);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
      fit(g, 'AMERICAN EXPRESS', w * 0.42, 150, '900'); g.fillText('AMERICAN EXPRESS', w * 0.27, h * 0.44);
      fit(g, 'AMEX RACING CLUB · RECOVERY ROOM', w * 0.42, 70); g.fillText('AMEX RACING CLUB · RECOVERY ROOM', w * 0.75, h * 0.36);
      fit(g, 'OFFICIAL PAYMENTS PARTNER OF F1 IN THE AMERICAS', w * 0.42, 48, '600'); g.fillText('OFFICIAL PAYMENTS PARTNER OF F1 IN THE AMERICAS', w * 0.75, h * 0.58);
    } else {
      g.fillStyle = '#1a1f71'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1634cb'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.35, 0); g.lineTo(w * 0.55, 0); g.lineTo(w * 0.2, h); g.fill();
      g.fillStyle = '#f7b600'; g.fillRect(0, h - 40, w, 14); g.fillRect(0, 26, w, 8);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffffff'; fit(g, 'VISA', 500, 190, 'italic 900'); g.fillText('VISA', w * 0.18, h * 0.47);
      g.fillStyle = '#00d64f'; g.beginPath(); g.roundRect(w * 0.36, h * 0.24, h * 0.46, h * 0.46, 40); g.fill(); g.fillStyle = '#ffffff'; fit(g, '$', 300, 190, '900'); g.fillText('$', w * 0.36 + h * 0.23, h * 0.49);
      g.fillStyle = '#ffffff'; fit(g, 'CASH APP', 400, 90, '800'); g.fillText('CASH APP', w * 0.51, h * 0.47);
      g.fillStyle = '#ffc906'; g.beginPath(); g.arc(w * 0.66, h * 0.47, h * 0.17, 0, 2 * PI); g.fill(); g.fillStyle = '#db0a40'; g.fillRect(w * 0.66 - h * 0.25, h * 0.47 - 6, h * 0.5, 12);
      g.fillStyle = '#ffffff'; fit(g, 'RED BULL', 360, 90, '800'); g.fillText('RED BULL', w * 0.78, h * 0.47);
      g.fillStyle = '#f7b600'; fit(g, 'Junior Bull FAN ZONE', 300, 56, '800'); g.fillText('Junior Bull FAN ZONE', w * 0.93, h * 0.47);
    }
  });
}
function champTex(year, name, car, col, acc, flag) {
  return texOf(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b2a5c'); gr.addColorStop(1, '#00122e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d4a62a'; g.lineWidth = 14; g.strokeRect(12, 12, w - 24, h - 24);
    g.textAlign = 'center'; g.fillStyle = '#f2cf63'; fit(g, year, w - 80, 150, '900'); g.fillText(year, w / 2, 170);
    g.fillStyle = '#ffffff'; fit(g, name, w - 70, 58, '800'); g.fillText(name, w / 2, 260);
    g.fillStyle = '#9fc3ff'; fit(g, car, w - 70, 34, '600'); g.fillText(car, w / 2, 310);
    carSide(g, 70, 380, w - 140, hexs(col), hexs(acc));
    g.fillStyle = '#d4a62a'; fit(g, 'WORLD CHAMPION' + (flag ? ' · ' + flag : ''), w - 70, 30, '700'); g.fillText('WORLD CHAMPION' + (flag ? ' · ' + flag : ''), w / 2, 560);
  });
}
function histTex(year, title, lines, col, acc) {
  return texOf(640, 760, (g, w, h) => {
    const light = ((col >> 16) & 255) > 220 && ((col >> 8) & 255) > 220 && (col & 255) > 220;   // (a white car: a blue-grey card, so it shows)
    g.fillStyle = light ? '#cdd5e6' : '#f4f4f4'; g.fillRect(0, 0, w, h);
    g.fillStyle = hexs(col); g.fillRect(0, 0, w, 190); g.fillStyle = hexs(acc); g.fillRect(0, 190, w, 14);
    g.textAlign = 'left'; g.fillStyle = light ? hexs(acc) : '#ffffff'; fit(g, year, w - 60, 120, '900'); g.fillText(year, 34, 140);
    g.fillStyle = '#1a1f71'; fit(g, title, w - 60, 50, '800'); g.fillText(title, 34, 270);
    g.fillStyle = '#2b2d31'; g.font = '600 30px "Segoe UI", Verdana, sans-serif';
    lines.forEach((l, i) => g.fillText(l, 34, 330 + i * 44));
    carSide(g, 60, 600, w - 120, hexs(col), hexs(acc));
  });
}
// the gold Blue Card livery's side picture: VISA in big letters and pictures of hotels in frames
export function visaGoldTex() {
  return texOf(1024, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#b8871c'); gr.addColorStop(0.5, '#f2cf63'); gr.addColorStop(1, '#b8871c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a1f71'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = 'italic 900 170px "Segoe UI", Verdana, sans-serif'; g.fillText('VISA', 24, h * 0.52);
    for (let k = 0; k < 3; k++) {                       // three framed pictures of hotel towers at night
      const x = 470 + k * 182, y = 34, fw = 164, fh = 188;
      g.fillStyle = '#1a1f71'; g.fillRect(x - 6, y - 6, fw + 12, fh + 12);
      const sky = g.createLinearGradient(0, y, 0, y + fh); sky.addColorStop(0, ['#2a1b5e', '#0d2a66', '#4a1a4e'][k]); sky.addColorStop(1, ['#ff8a3d', '#5aa0ff', '#ff5fa2'][k]); g.fillStyle = sky; g.fillRect(x, y, fw, fh);
      const rng = mulberry32(77 + k);
      for (let b = 0; b < 5; b++) { const bw = 22 + rng() * 14, bh = 60 + rng() * 110, bx = x + 6 + b * 31; g.fillStyle = '#121a33'; g.fillRect(bx, y + fh - bh, bw, bh);
        g.fillStyle = '#ffe28a'; for (let wy = y + fh - bh + 8; wy < y + fh - 6; wy += 11) for (let wx = bx + 4; wx < bx + bw - 4; wx += 7) if (rng() < 0.6) g.fillRect(wx, wy, 3, 5); }
      g.fillStyle = '#ffffff'; g.font = 'bold 16px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText(['HOTEL STRIP', 'TOWER SUITES', 'SKYLINE RESORT'][k], x + fw / 2, y + 16); g.textAlign = 'left';
    }
  });
}
// the gold car's decals: VISA and the hotel pictures down each side, VISA on the engine cover (front is +z)
let _goldMat = null;
export function addVisaGoldDecals(car) {
  if (typeof document === 'undefined') return car;
  if (!_goldMat) _goldMat = new THREE.MeshLambertMaterial({ map: visaGoldTex(), transparent: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const sd of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), _goldMat);
    m.position.set(sd * 0.47, 0.5, -0.75); m.rotation.y = sd * PI / 2; if (sd < 0) m.scale.x = -1;   // (the left side reads the right way round too)
    car.add(m);
  }
  return car;
}
const amexWingTex = () => texOf(1024, 128, (g, w, h) => { g.fillStyle = '#016fd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'AMERICAN EXPRESS  ×  F1', w * 0.9, 80, '900'); g.fillText('AMERICAN EXPRESS  ×  F1', w / 2, h / 2 + 3); });
const gridTex = (kind) => texOf(1024, 768, (g, w, h) => {                   // a step-and-repeat backdrop
  g.fillStyle = kind === 'amex' ? '#ffffff' : '#1a1f71'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
    const x = (c + (r % 2 ? 0.5 : 0.25)) * w / 4 + 40, y = (r + 0.5) * h / 8;
    if (kind === 'amex') { g.fillStyle = '#016fd0'; g.fillRect(x - 70, y - 30, 140, 60); g.fillStyle = '#fff'; g.font = '900 26px "Segoe UI", sans-serif'; g.fillText('AMEX', x, y + 1); }
    else { g.fillStyle = (r + c) % 2 ? '#f7b600' : '#ffffff'; g.font = 'italic 900 40px "Segoe UI", sans-serif'; g.fillText((r + c) % 3 === 0 ? 'VISA' : (r + c) % 3 === 1 ? 'CASH APP' : 'Junior Bull', x, y); }
  }
});

// ------------------------------------------------------------------------------------------------ the shop items
const wingParts = (k = 1, main = AMEX, flap = WHITE, end = AMEX) => {
  // a 2026 front wing (1.8 m span): a cambered main plane, two flaps stepping up behind it, endplates, the nose tip
  const parts = [], foil = (chord, thick, camber) => {
    const s = new THREE.Shape(); const N = 14;
    for (let i = 0; i <= N; i++) { const t = i / N, x = t * chord, yc = camber * 4 * t * (1 - t), yt = thick * 2.4 * (0.3 * Math.sqrt(t) - 0.13 * t - 0.35 * t * t + 0.28 * t * t * t); if (i === 0) s.moveTo(x, yc + yt); else s.lineTo(x, yc + yt); }
    for (let i = N; i >= 0; i--) { const t = i / N, x = t * chord, yc = camber * 4 * t * (1 - t), yt = thick * 2.4 * (0.3 * Math.sqrt(t) - 0.13 * t - 0.35 * t * t + 0.28 * t * t * t); s.lineTo(x, yc - yt); }
    return s;
  };
  const plane = (chord, thick, camber, span, color, y, z, tilt) => {
    const g = new THREE.ExtrudeGeometry(foil(chord * k, thick * k, camber * k), { depth: span * k, bevelEnabled: false, curveSegments: 4 });
    g.translate(-chord * k / 2, 0, -span * k / 2); g.rotateY(PI / 2); g.rotateX(-tilt);           // chord runs front (+z) to back (-z)
    parts.push({ geo: g, color, x: 0, y: y * k, z: z * k });
  };
  plane(0.42, 0.05, 0.03, 1.8, main, 0.1, 0.1, 0.06);
  plane(0.28, 0.04, 0.03, 1.66, flap, 0.17, -0.16, 0.38);
  plane(0.2, 0.035, 0.025, 1.6, main, 0.27, -0.33, 0.62);
  for (const sd of [-1, 1]) { parts.push({ geo: B(0.025 * k, 0.4 * k, 0.72 * k), color: end, x: sd * 0.9 * k, y: 0.22 * k, z: -0.08 * k }); parts.push({ geo: B(0.07 * k, 0.03 * k, 0.6 * k), color: 0x16171a, x: sd * 0.88 * k, y: 0.03 * k, z: -0.05 * k }); }
  const nose = new THREE.CylinderGeometry(0.06 * k, 0.15 * k, 0.9 * k, 18); nose.rotateX(PI / 2 - 0.12);
  parts.push({ geo: nose, color: main, x: 0, y: 0.26 * k, z: -0.15 * k });
  for (const sd of [-0.32, 0.32]) parts.push({ geo: B(0.02 * k, 0.16 * k, 0.24 * k), color: 0x16171a, x: sd * k, y: 0.18 * k, z: 0.02 * k });   // the wing's pylons
  return parts;
};
const towelParts = (c, a) => [{ geo: B(0.3, 0.05, 0.2), color: c, y: 0.025 }, { geo: B(0.3, 0.05, 0.2), color: c, y: 0.075 }, { geo: B(0.3, 0.012, 0.04), color: a, y: 0.103, z: 0.06 }, { geo: B(0.3, 0.012, 0.04), color: a, y: 0.103, z: -0.06 }];
const pretzelParts = () => { const p = [{ geo: B(0.24, 0.015, 0.2), color: 0xf2efe6, y: 0.008 }]; for (const [x, r, a] of [[-0.04, 0.05, 0.4], [0.04, 0.05, -0.4], [0, 0.07, 0]]) { const t = new THREE.TorusGeometry(r, 0.015, 8, 18); t.rotateX(PI / 2); p.push({ geo: t, color: 0x9a5a1e, x, y: 0.03, z: a * 0.05, ry: a }); } return p; };
extendShop({ looks: {
  frontwing: (c, a) => () => { const g = new THREE.Group(); g.add(shopMesh([...wingParts(0.16, c, a ?? WHITE, c), { geo: B(0.34, 0.02, 0.2), color: 0x1d2024, y: -0.01 }])); return g; },
  towel: (c, a) => () => shopMesh(towelParts(c, a ?? WHITE)),
  pretzel: () => () => shopMesh(pretzelParts()),
} });
const AMEX_STORE = { id: 'cota_amex_f1', sponsor: 'amex', name: 'AMEX × F1 PARTNER STORE', col: AMEX, fg: '#ffffff', clerk: AMEX,
  blurb: 'Only here: the Green Card × F1 partnership front wing.',
  items: [
    it('Green Card × F1 Partnership Front Wing', '🪽', 250, 'frontwing', AMEX, WHITE, { sub: 'Exclusive to the Green Card × F1 store · not part of any card or set' }),
    it('Green Card × F1 Cap', '🧢', 35, 'cap', AMEX, WHITE), it('Green Card × F1 Team Shirt', '👕', 45, 'shirt', AMEX, WHITE),
    it('Green Card Texas Bandana', '🧣', 15, 'flag', AMEX, WHITE, { sub: 'Customise it with patches, as at the real Green Card Fan Experience' }),
    it('Green Card Racing Club Poster', '🖼️', 20, 'poster', AMEX, WHITE), it('Green Card Card Member Pin', '📌', 10, 'card', AMEX, GOLD),
  ] };
const VCARB_STORE = { id: 'cota_vcarb_fan', sponsor: 'vcarb', name: 'Junior Bull FAN STORE', col: VBLUE, fg: '#ffffff', clerk: VISA,
  blurb: 'Everything Blue Card Cash App Junior Bull, and the 2024 and 2026 cars as minis.',
  items: [
    it('Junior Bull 01 · 2024 Mini F1 Car', '🏎️', 45, 'f1', 0xf4f4f4, VBLUE, { o: { model: 'vcarb01', number: 22 }, sub: 'Blue Card Cash App RB · 2024 · the first Junior Bull' }),
    it('Junior Bull 03 · 2026 Mini F1 Car', '🏎️', 50, 'f1', 0xf4f4f4, VBLUE, { o: { model: 'vcarb03', number: 30 }, sub: 'Blue Card Cash App Junior Bull · 2026' }),
    it('Junior Bull Team Cap', '🧢', 35, 'cap', VISA, VGOLD), it('Junior Bull Team Shirt', '👕', 45, 'shirt', 0xf4f4f4, VBLUE),
    it('Liam Young Driver No. 30 Flag', '🚩', 15, 'flag', VBLUE, 0xffffff), it('Arvid Lindblad No. 41 Flag', '🚩', 15, 'flag', VBLUE, VGOLD),
    it('Junior Bull Keyring', '🔑', 8, 'can', VBLUE, VGOLD), it('History of Junior Bull Book', '📘', 20, 'book', VISA, VGOLD),
  ] };
const VCARB_EXCL = { id: 'cota_vcarb_exclusive', sponsor: 'vcarb', name: 'VISA · CASH APP · RED BULL EXCLUSIVES', col: VISA, fg: '#f7b600', clerk: VISA,
  blurb: 'Mini cars you can only buy here.',
  items: [
    it('Blue Card Gold Livery Mini F1 Car', '🏎️', 80, 'f1', GOLD, VISA, { o: { model: 'vcarbgold', number: 30 }, sub: 'Only sold in the Junior Bull Fan Zone · races every 10th weekend' }),
    it('Cash App Green Livery Mini F1 Car', '🏎️', 70, 'f1', CASH, 0x111214, { o: { model: 'cashapp', number: 41 }, sub: 'Only sold in the Junior Bull Fan Zone' }),
    it('Blue Bull Racing Can Livery Mini F1 Car', '🏎️', 70, 'f1', 0x1e3c8c, RB_RED, { o: { model: 'redbullcan', number: 30 }, sub: 'Only sold in the Junior Bull Fan Zone' }),
    it('Blue Card Gold Livery Poster', '🖼️', 25, 'poster', GOLD, VISA), it('Cash App Card Perks Pin', '📌', 10, 'card', CASH, 0x111214),
  ] };
const FREE = {
  amex: { food: it('Green Card Complimentary Pretzel', '🥨', 0, 'pretzel', 0x9a5a1e, 0xf2efe6, { sub: 'Complimentary · Green Card Racing Club' }),
    drink: it('Green Card Complimentary Lemonade', '🍋', 0, 'cup', 0xf2e94e, AMEX, { sub: 'Complimentary · Green Card Racing Club' }),
    towel: it('Green Card Cooling Towel', '🧣', 0, 'towel', AMEX, WHITE, { sub: 'Complimentary · carry it round TX Speedway' }),
    sports: it('Recovery Room Sports Drink', '🥤', 0, 'bottle', 0x3fb5ff, WHITE, { sub: 'Complimentary · Recovery Room' }),
    lanyard: it('Green Card Custom Lanyard', '🪢', 0, 'card', AMEX, GOLD, { sub: 'Made at the lanyard station · Green Card Racing Club' }),
    radio: it('Green Card Race Radio', '📻', 0, 'box', AMEX, WHITE, { sub: 'Live commentary all weekend · Green Card kiosk' }),
    cookie: it('Shop Small Cookie', '🍪', 0, 'box', 0xc68a5a, 0x6b3a1e, { sub: 'From a local small business · Green Card' }) },
  vcarb: { food: it('Junior Bull Complimentary Pretzel', '🥨', 0, 'pretzel', 0x9a5a1e, 0xf2efe6, { sub: 'Complimentary · Cash App Card Perks truck' }),
    drink: it('Junior Bull Complimentary Lemonade', '🍋', 0, 'cup', 0xf2e94e, VBLUE, { sub: 'Complimentary · Cash App Card Perks truck' }),
    towel: it('Junior Bull Cooling Towel', '🧣', 0, 'towel', VBLUE, VGOLD, { sub: 'Complimentary · carry it round TX Speedway' }),
    sticker: it('Junior Bull Sticker Sheet', '⭐', 0, 'card', VBLUE, VGOLD, { sub: 'Blue Card Spin & Win prize' }),
    card: it('Gold Livery Trading Card', '🃏', 0, 'card', GOLD, VISA, { sub: 'Blue Card Spin & Win prize' }),
    medal: it('Pit Stop Challenge Medal', '🏅', 0, 'trophy', GOLD, VBLUE, { sub: 'Under 2.5 seconds at the Junior Bull garage' }) },
};
extendShop({ stores: [AMEX_STORE, VCARB_STORE, VCARB_EXCL, { id: 'cota_sponsor_free', name: 'COMPLIMENTARY', col: 0x17181b, fg: '#ffffff', items: [...Object.values(FREE.amex), ...Object.values(FREE.vcarb)] }] });

// ------------------------------------------------------------------------------------------------ a frame to build in
// (the same shape as cotafans.js site(), so shell() and storeAtBack() work in it): x, z in the frame, y up from the pad
function mkSite(parent, W0, ry0, X, Zc, rL, y, ctx) {
  const group = new THREE.Group(); group.position.set(X, y, Zc); group.rotation.y = rL; parent.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const cr = Math.cos(rL), sr = Math.sin(rL), ry = ry0 + rL, gy = PAD.y;
  const W = (x, z) => W0(X + x * cr + z * sr, Zc - x * sr + z * cr);
  const parts = [], glass = [], lights = [], ceil = [], floor = [];
  const P = (geo, color, x, yy, z, ryy = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y: yy, z, ry: ryy, rx, rz });
  const box = (w, h, d, color, x, yy, z, ryy = 0) => parts.push({ geo: B(w, h, d), color, x, y: yy, z, ry: ryy });
  const lit = (w, h, d, color, x, yy, z) => lights.push({ geo: B(w, h, d), color, x, y: yy, z });
  const block = (x, z, hx, hz, top, bot = null, ryL = 0) => { const [wx, wz] = W(x, z); return addBlocker(wx, wz, ry + ryL, hx, hz, gy + top, bot == null ? -Infinity : gy + bot); };
  const walk = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addWalkable(wx, wz, ry, hx, hz, gy + top); };
  const room = (x, z, hx, hz, top, bottom = FLOOR) => { const [wx, wz] = W(x, z); addInterior(wx, wz, ry, hx, hz, gy + bottom, gy + top); };
  const amen = (x, z, yy, r, kind, label, use) => { const [wx, wz] = W(x, z); const a = { x: wx, z: wz, y: gy + yy, r, kind, label, use }; ctx.amenities.push(a); return a; };
  const pic = (tex, w, h, x, yy, z, ryy, { lit: l = false, double = false } = {}) => { if (!tex) return null; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), l ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: double ? THREE.DoubleSide : THREE.FrontSide }) : new THREE.MeshLambertMaterial({ map: tex, side: double ? THREE.DoubleSide : THREE.FrontSide })); m.position.set(x, yy, z); m.rotation.y = ryy; detail.add(m); return m; };
  const say = (text, bg, fg, w, h, x, yy, z, ryy, o = { lit: true }) => (typeof document === 'undefined' ? null : sign(group, text, bg, fg, w, h, x, yy, z, ryy, o));
  const finish = () => {
    if (parts.length) { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
    if (glass.length) { const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm); }
    if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
    if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
    if (floor.length) { const fm = new THREE.Mesh(mergeParts(floor), FLOOR_MAT); fm.receiveShadow = true; group.add(fm); }
    parts.length = glass.length = lights.length = ceil.length = floor.length = 0;
  };
  const S = { group, detail, gy, ry, W, parts, glass, lights, ceil, floor, P, box, lit, block, walk, room, amen, pic, say, finish };
  S.sub = (x, z, r) => mkSite(group, W, ry, x, z, r, 0, ctx);
  return S;
}
const staff = (S, look, x, z, face, y = FLOOR, scale = 0.64) => {
  const rig = makeRig(); dressRig(rig, { shoes: 0x1c1c20, ...look }); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.detail.add(h); return rig;
};
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const plant = (S, x, z, y = 0, s = 1) => {                // a planter: square pot, two clumps of leaves
  S.box(0.7 * s, 0.6 * s, 0.7 * s, 0x2b2d31, x, y + 0.3 * s, z); S.box(0.74 * s, 0.05 * s, 0.74 * s, 0x8a8f96, x, y + 0.6 * s, z);
  S.P(new THREE.IcosahedronGeometry(0.45 * s, 1), 0x3f7a35, x, y + 1.0 * s, z); S.P(new THREE.IcosahedronGeometry(0.32 * s, 1), 0x5e9a46, x + 0.15 * s, y + 1.35 * s, z - 0.1 * s);
};
const lamp = (S, x, z, col = 0xfff2d0) => { S.P(CY(0.07, 0.1, 5.2, 12), 0x3a3d42, x, 2.6, z); S.box(0.9, 0.12, 0.3, 0x3a3d42, x, 5.2, z); S.lit(0.7, 0.04, 0.22, col, x, 5.13, z); S.P(CY(0.25, 0.3, 0.3, 12), 0x3a3d42, x, 0.15, z); };
const bench = (S, x, z, ry = 0, col = 0x8b6914) => { const c = Math.cos(ry), s = Math.sin(ry), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c];
  for (const k of [-0.7, 0.7]) { const [px, pz] = at(k, 0); S.box(0.08, 0.45, 0.45, 0x2b2d31, px, 0.22, pz, ry); }
  { const [px, pz] = at(0, 0); S.box(1.8, 0.06, 0.45, col, px, 0.47, pz, ry); } { const [px, pz] = at(0, 0.2); S.box(1.8, 0.4, 0.05, col, px, 0.75, pz, ry); }
  const [bx, bz] = at(0, 0); S.block(bx, bz, 0.9, 0.25, 0.8, null, ry); };
const giveIf = (c, item, words) => { if (c.owns && c.owns(item.id)) { c.toast(`You already have the ${item.name}. It is in your backpack.`, 3200); return; } c.give(item.id); c.toast(words || `🎁 ${item.name} is in your backpack.`, 4500); };

// ------------------------------------------------------------------------------------------------ walls and the gate
// a branded hoarding wall from (x0, z0) to (x1, z1) (along X or along Z), 4.2 m, printed both sides, blocked 30 m up
function wall(S, x0, z0, x1, z1, tex, col) {
  const alongX = Math.abs(z1 - z0) < 0.01, len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0), xc = (x0 + x1) / 2, zc = (z0 + z1) / 2, H = 4.2;
  if (len < 0.2) return;
  S.box(alongX ? len : 0.3, H, alongX ? 0.3 : len, col, xc, H / 2, zc);
  S.box(alongX ? len + 0.1 : 0.42, 0.14, alongX ? 0.42 : len + 0.1, 0xd8dadd, xc, H + 0.07, zc);
  S.box(alongX ? len : 0.36, 0.3, alongX ? 0.36 : len, 0x8a8f96, xc, 0.15, zc);
  for (let t = 0; t <= len + 0.01; t += len / Math.max(1, Math.round(len / 6))) { const px = alongX ? Math.min(x0, x1) + t : xc, pz = alongX ? zc : Math.min(z0, z1) + t; S.box(0.36, H + 0.2, 0.36, 0x3a3d42, px, (H + 0.2) / 2, pz); }
  if (tex) for (const sd of [-1, 1]) {
    const t = tex.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(Math.max(1, Math.round(len / 9)), 1); t.needsUpdate = true;
    S.pic(t, len - 0.1, 2.9, alongX ? xc : xc + sd * 0.16, 2.2, alongX ? zc + sd * 0.16 : zc, alongX ? (sd > 0 ? 0 : PI) : (sd > 0 ? PI / 2 : -PI / 2));
  }
  S.block(xc, zc, alongX ? len / 2 + 0.2 : 0.3, alongX ? 0.3 : len / 2 + 0.2, 30);
}
// the entry pavilion on the front wall (z = FZ) at x = xc: GOLD lane, BLUE lane (one-minute line), EXIT
const FZ = -30;
const LANES = { gold: -8.5, blue: 0, exit: 8.5 }, LANE_W = 3.6;
let queue = null;
function gate(S, o) {
  const { xc, sp, title, col, dark, bg, fg, words, goldTo, blueTo } = o;
  // floor: a carpet per lane, inside and out
  for (const [k, c] of [['gold', GOLD], ['blue', sp === 'amex' ? AMEX : VBLUE], ['exit', 0x4a4f57]]) S.box(LANE_W * 2 - 0.2, 0.04, 10.8, c, xc + LANES[k], 0.02, FZ - 1.6);
  S.box(28, 0.06, 11.4, 0xc9c6bd, xc, 0.01, FZ - 1.6);
  // canopy: slim roof on eight round columns, a lit fascia
  S.box(28.6, 0.36, 11.6, 0x2b2d31, xc, 4.6, FZ - 1.6); S.box(28.4, 0.06, 11.4, 0xf2f2f2, xc, 4.4, FZ - 1.6);
  for (const dx of [-13.6, -4.25, 4.25, 13.6]) for (const dz of [-6.8, 3.4]) S.P(CY(0.16, 0.16, 4.4, 16), 0xd8dadd, xc + dx, 2.2, FZ + dz);
  for (const dx of [-13.6, -4.25, 4.25, 13.6]) for (const dz of [-6.8, 3.4]) S.block(xc + dx, FZ + dz, 0.2, 0.2, 4.4);
  S.box(28.6, 1.1, 0.3, col, xc, 4.9, FZ - 7.4);
  S.say(title, bg, fg, Math.min(26, title.length * 0.75 + 2), 0.9, xc, 4.9, FZ - 7.57, PI, { lit: true, px: 2048 });
  for (let x = -12; x <= 12; x += 3) S.lit(1.6, 0.04, 0.16, 0xfff6e0, xc + x, 4.36, FZ - 1.6);
  // lane dividers: steel-framed glass from the front edge to the turnstiles, and on inside a little way
  for (const dx of [-12.9, -4.25, 4.25, 12.9]) {
    S.box(0.1, 1.1, 10, 0x8a8f96, xc + dx, 0.55, FZ - 1.6); S.glass.push({ geo: B(0.04, 0.9, 9.8), color: 0xffffff, x: xc + dx, y: 1.55, z: FZ - 1.6 });
    S.box(0.12, 0.08, 10, 0xd8dadd, xc + dx, 2.0, FZ - 1.6); S.block(xc + dx, FZ - 1.6, 0.12, 5, 30);
  }
  // the turnstile line: speed gates (cabinets and glass flaps) across each lane, solid; the walls carry on from its ends
  for (const k of ['gold', 'blue', 'exit']) {
    const x = xc + LANES[k];
    for (const dx of [-1.5, 0, 1.5]) { S.box(0.28, 1.0, 1.4, k === 'gold' ? GOLD : 0xd8dadd, x + dx, 0.5, FZ); S.lit(0.2, 0.03, 1.2, k === 'exit' ? 0xff4040 : 0x3cff8a, x + dx, 1.02, FZ); }
    for (const dx of [-0.75, 0.75]) S.glass.push({ geo: B(1.1, 0.9, 0.03), color: 0xffffff, x: x + dx, y: 0.9, z: FZ });
    S.box(LANE_W * 2 - 0.2, 0.08, 0.1, 0x3a3d42, x, 2.25, FZ); S.block(x, FZ, LANE_W, 0.35, 30);
  }
  // the wall between and beyond the three lanes (each lane's own block above covers the lane itself: one long block over
  // all of them stood every lane's block inside it)
  for (const [a, b] of [[-13.2, LANES.gold - LANE_W], [LANES.gold + LANE_W, LANES.blue - LANE_W], [LANES.blue + LANE_W, LANES.exit - LANE_W], [LANES.exit + LANE_W, 13.2]]) S.block(xc + (a + b) / 2, FZ, (b - a) / 2, 0.35, 30);
  // queue: a zig-zag of posts and belts in the blue lane out front; gold posts and a rope along the gold lane
  for (let r = 0; r < 3; r++) for (let x = -3; x <= 3; x += 1.5) { S.P(CY(0.04, 0.04, 1.0, 10), 0xc0c4c8, xc + LANES.blue + x, 0.5, FZ - 2.4 - r * 1.6); S.P(CY(0.18, 0.18, 0.04, 14), 0x3a3d42, xc + LANES.blue + x, 0.02, FZ - 2.4 - r * 1.6); }
  for (let r = 0; r < 3; r++) S.box(5.6, 0.06, 0.03, sp === 'amex' ? AMEX : VBLUE, xc + LANES.blue + (r % 2 ? 0.6 : -0.6), 0.92, FZ - 2.4 - r * 1.6);
  for (const dx of [-2.6, 2.6]) for (let z = -1.5; z >= -7; z -= 1.8) { S.P(CY(0.05, 0.05, 1.0, 12), GOLD_LT, xc + LANES.gold + dx, 0.5, FZ + z); S.P(new THREE.SphereGeometry(0.08, 12, 8), GOLD_LT, xc + LANES.gold + dx, 1.04, FZ + z); }
  for (const dx of [-2.6, 2.6]) S.box(0.05, 0.05, 5.5, 0x7a1020, xc + LANES.gold + dx, 0.85, FZ - 4.25);
  // lane signs hanging from the canopy, both faces
  const laneSign = (k, text, sub, b, f) => { for (const [z, r] of [[FZ - 7.0, PI], [FZ - 6.95, 0]]) S.say(text, b, f, 6.6, 0.9, xc + LANES[k], 3.6, z, r, { lit: true, px: 1024, sub }); };
  laneSign('gold', '★ GOLD LANE', `NO WAIT · 2,000+ SPENT AT ${words.toUpperCase()}`, '#d4a62a', '#17181b');
  laneSign('blue', 'BLUE LANE', '1 MINUTE WAIT · 500 COINS SPENT OR PROMO CODE', sp === 'amex' ? '#016fd0' : '#1634cb', '#ffffff');
  laneSign('exit', 'EXIT ONLY', 'NO ENTRY', '#3a3d42', '#ffffff');
  S.say('NO ENTRY ⛔', '#c8102e', '#ffffff', 2.4, 0.6, xc + LANES.exit, 1.6, FZ - 0.4, PI, { lit: true, px: 512 });
  S.say('EXIT → PRESS E', '#2b2d31', '#3cff8a', 2.6, 0.5, xc + LANES.exit, 1.7, FZ + 0.4, 0, { lit: true, px: 512 });
  // staff at the lanes (outside) and at the exit (inside)
  staff(S, { shirt: GOLD, pants: 0x17181b, skin: SKIN[1], hair: 0x2a1d14 }, xc + LANES.gold + 1.9, FZ - 1.4, PI, 0.06);
  staff(S, { shirt: sp === 'amex' ? AMEX : VBLUE, pants: 0x17181b, skin: SKIN[3], hair: 0x1a1a1e }, xc + LANES.blue - 2.6, FZ - 1.3, PI, 0.06);
  staff(S, { shirt: dark, pants: 0x2b2d31, skin: SKIN[0], hair: 0x6b4a2c }, xc + LANES.exit + 2.4, FZ + 1.4, 0, 0.06);
  const to = (x, z) => [...S.W(x, z)];
  const turned = (c) => c.toast('🚫 The staff stop you: "Sorry! To come in you need 500 coins spent in the game, or the promo code. Come back soon!"', 6500);
  S.amen(xc + LANES.gold, FZ - 1.3, 0, 1.9, sp + '-gold-lane', `⭐ Press E — ${words}: GOLD LANE (no wait)`, (c) => {
    if (!canEnter()) return turned(c);
    if (!isGoldFor(sp)) return c.toast(`⭐ The gold lane is for 2,000+ coins spent at ${words} (you have spent ${sponsorSpent(sp)}). Please use the blue lane.`, 6500);
    const [x, z] = to(...goldTo); c.moveTo(x, PAD.y + 0.4, z); c.toast(o.goldHello, 6000);
  });
  S.amen(xc + LANES.blue, FZ - 1.3, 0, 1.9, sp + '-blue-lane', `🔵 Press E — ${words}: BLUE LANE (1 minute wait)`, (c) => {
    if (!canEnter()) return turned(c);
    if (queue && queue.sp === sp) return c.toast(`🔵 You are in the line: ${Math.ceil(queue.t)} seconds to go. Stay close!`, 3000);
    const [qx, qz] = to(xc + LANES.blue, FZ - 2); queue = { sp, t: 60, c, qx, qz, to: to(...blueTo), said: 60, hello: o.blueHello };
    c.toast('🔵 You joined the blue line. About 1 minute! Stay here and you will be let in.', 5000);
  });
  S.amen(xc + LANES.exit, FZ + 1.2, 0, 1.9, sp + '-exit', '🚪 Press E — exit (you can come back in through the lanes)', (c) => {
    const [x, z] = to(xc + LANES.exit, FZ - 4); c.moveTo(x, PAD.y + 0.4, z); c.toast('👋 Thanks for visiting! See you again.', 3500);
  });
}
function compound(S, x0, x1, z0, z1, xc, tex, col) {
  wall(S, x0, z0, xc - 13.2, z0, tex, col); wall(S, xc + 13.2, z0, x1, z0, tex, col);
  wall(S, x0, z1, x1, z1, tex, col); wall(S, x0, z0, x0, z1, tex, col); wall(S, x1, z0, x1, z1, tex, col);
}

// ======================================================================================================== AMEX
function buildAmex(Z, ctx) {
  const S = Z.sub(0, 0, 0);
  const x0 = -74, x1 = -4, xc = -39, z0 = FZ, z1 = 30;
  compound(S, x0, x1, z0, z1, xc, hoardTex('amex'), AMEX);
  // paving: pale stone with a blue border; the paddock lawn in front of the club; the gold carpet to it
  S.floor.push({ geo: B(x1 - x0 - 0.6, 0.06, z1 - z0 - 0.6), color: 0xd9d6cf, x: (x0 + x1) / 2, y: 0.03, z: (z0 + z1) / 2 });
  S.walk((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 0.3, (z1 - z0) / 2 - 0.3, 0.06);
  for (let x = x0 + 4; x < x1 - 2; x += 4) S.box(0.06, 0.005, z1 - z0 - 1, 0xc9c5bc, x, 0.062, (z0 + z1) / 2);
  S.box(32, 0.08, 9, 0x5f8f3e, -52, 0.04, 6.0); S.box(32.4, 0.12, 0.3, AMEX, -52, 0.06, 1.4); S.box(32.4, 0.12, 0.3, AMEX, -52, 0.06, 10.6);
  S.box(3.2, 0.07, 31, GOLD, xc + LANES.gold, 0.065, -13.5);
  for (const dx of [-1.9, 1.9]) for (let z = -27; z <= 0; z += 2.7) { S.P(CY(0.05, 0.05, 1.0, 12), GOLD_LT, xc + LANES.gold + dx, 0.5, z); S.P(new THREE.SphereGeometry(0.08, 12, 8), GOLD_LT, xc + LANES.gold + dx, 1.04, z); }
  for (const dx of [-1.9, 1.9]) S.box(0.05, 0.05, 27, 0x7a1020, xc + LANES.gold + dx, 0.85, -13.5);
  S.say('★ GOLD MEMBERS · TO THE RECOVERY ROOM PADDOCK', '#d4a62a', '#17181b', 6, 0.5, xc + LANES.gold, 1.4, -27.6, PI, { lit: true, px: 1024 });
  gate(S, { xc, sp: 'amex', title: 'AMERICAN EXPRESS · AMEX RACING CLUB · ENTRY', col: AMEX, dark: AMEX_DK, bg: '#016fd0', fg: '#ffffff', words: 'Green Card', goldTo: [xc + LANES.gold, FZ + 3], blueTo: [xc + LANES.blue, FZ + 3],
    goldHello: '⭐ Gold member! Straight in: follow the gold carpet to the Recovery Room paddock. Massage chairs are upstairs.', blueHello: '✅ Welcome to the Green Card Racing Club! Champions history downstairs, the Recovery Room upstairs.' });

  // ------------------------------------------------ the two-storey AMEX RACING CLUB: fan zone below, RECOVERY ROOM above
  const bx0 = -68, bx1 = -38, bz0 = 12, bz1 = 28, cx = (bx0 + bx1) / 2, cz = (bz0 + bz1) / 2, H1 = 4.6, U = FLOOR + H1;    // U: the upstairs floor
  S.floor.push({ geo: B(bx1 - bx0, FLOOR, bz1 - bz0), color: 0xe7e9ee, x: cx, y: FLOOR / 2, z: cz });
  S.walk(cx, cz, (bx1 - bx0) / 2, (bz1 - bz0) / 2, FLOOR);
  S.room(cx, cz, (bx1 - bx0) / 2 - 0.3, (bz1 - bz0) / 2 - 0.3, FLOOR + H1 - 0.35); S.room(cx, cz + 0.2, (bx1 - bx0) / 2 - 0.3, (bz1 - bz0) / 2 - 0.5, U + 3.6, U);
  // outside walls, Green Card blue with a white band at the floor line; back and sides solid
  S.box(bx1 - bx0 + 0.3, U + 4, 0.3, AMEX, cx, (U + 4) / 2, bz1); S.block(cx, bz1, (bx1 - bx0) / 2, 0.25, 30);
  for (const x of [bx0, bx1]) { S.box(0.3, U + 4, bz1 - bz0, AMEX, x, (U + 4) / 2, cz); S.block(x, cz, 0.25, (bz1 - bz0) / 2, 30); }
  for (const x of [bx0 - 0.17, bx1 + 0.17]) S.box(0.05, 0.5, bz1 - bz0, WHITE, x, U - 0.2, cz);
  S.box(bx1 - bx0 + 0.3, 0.5, 0.05, WHITE, cx, U - 0.2, bz1 + 0.17);
  // the upstairs floor slab with its balcony out front (2.6 m deep), glass balustrade
  S.box(bx1 - bx0, 0.35, bz1 - bz0 + 2.6, 0x2b2d31, cx, U - 0.175, cz - 1.3);
  S.walk(cx, cz - 1.3, (bx1 - bx0) / 2, (bz1 - bz0 + 2.6) / 2, U);
  S.box(bx1 - bx0 + 2.6, 0.12, 0.2, 0xd8dadd, cx + 1.3, U + 1.1, bz0 - 2.6);
  S.glass.push({ geo: B(bx1 - bx0 + 2.6, 1.0, 0.03), color: 0xffffff, x: cx + 1.3, y: U + 0.55, z: bz0 - 2.6 });
  S.block(cx + 1.3, bz0 - 2.6, (bx1 - bx0) / 2 + 1.3, 0.15, U + 3, U - 0.4);
  S.glass.push({ geo: B(0.03, 1.0, 2.6), color: 0xffffff, x: bx0, y: U + 0.55, z: bz0 - 1.3 }); S.block(bx0, bz0 - 1.3, 0.15, 1.3, U + 3, U - 0.4);
  for (let x = bx0; x <= bx1 + 2.6; x += 3.2) S.box(0.06, 1.1, 0.06, 0xd8dadd, x, U + 0.55, bz0 - 2.6);
  // the glass fronts: downstairs with a 6 m doorway, upstairs with a 4 m opening onto the balcony; mullions
  const front = (y0, h, gap0, gap1, bot) => {
    for (const [a, b] of [[bx0, gap0], [gap1, bx1]]) { S.glass.push({ geo: B(b - a, h, 0.04), color: 0xffffff, x: (a + b) / 2, y: y0 + h / 2, z: bz0 }); S.block((a + b) / 2, bz0, (b - a) / 2, 0.15, y0 + h, bot); }
    for (let x = bx0; x <= bx1 + 0.01; x += 2.5) if (x < gap0 - 0.1 || x > gap1 + 0.1) S.box(0.1, h, 0.12, 0x2b2d31, x, y0 + h / 2, bz0);
    S.box(bx1 - bx0, 0.12, 0.14, 0x2b2d31, cx, y0 + h - 0.06, bz0);
  };
  front(FLOOR, H1 - 0.35, -56, -50, null); front(U, 3.7, -48, -44, U - 0.4);
  S.box(bx1 - bx0 + 0.6, 0.45, bz1 - bz0 + 3.4, 0x2b2d31, cx, U + 3.95, cz - 1.0);                // roof
  S.box(bx1 - bx0 + 0.6, 1.0, 0.3, AMEX, cx, U + 3.6, bz0 - 2.75);
  S.say('AMERICAN EXPRESS  ·  AMEX RACING CLUB', '#016fd0', '#ffffff', 24, 0.9, cx, U + 3.6, bz0 - 2.92, PI, { lit: true, px: 2048 });
  S.say('AMEX FAN ZONE · F1 CHAMPIONS HISTORY', '#ffffff', '#016fd0', 10, 0.6, -53, FLOOR + 3.6, bz0 - 0.1, PI, { lit: true, px: 2048 });
  S.say('UPSTAIRS: THE RECOVERY ROOM · CARD MEMBERS', '#00175a', '#ffffff', 9, 0.5, -46, U + 2.8, bz0 - 0.1, PI, { lit: true, px: 2048 });
  // lights and even-lit linings (a wall in shade under a ceiling goes olive otherwise)
  for (const y of [FLOOR + H1 - 0.42, U + 3.62]) for (let x = bx0 + 2; x < bx1 - 1; x += 3) S.lit(0.25, 0.04, bz1 - bz0 - 2, 0xfff6e0, x, y, cz);
  for (const y0 of [FLOOR, U]) { S.ceil.push({ geo: B(bx1 - bx0 - 0.5, 3.4, 0.03), color: 0xffffff, x: cx, y: y0 + 1.8, z: bz1 - 0.2 }); for (const x of [bx0 + 0.2, bx1 - 0.2]) S.ceil.push({ geo: B(0.03, 3.4, bz1 - bz0 - 0.5), color: 0xffffff, x, y: y0 + 1.8, z: cz }); }
  S.ceil.push({ geo: B(bx1 - bx0 - 0.4, 0.03, bz1 - bz0 - 0.4), color: 0xffffff, x: cx, y: FLOOR + H1 - 0.37, z: cz });
  S.ceil.push({ geo: B(bx1 - bx0 - 0.4, 0.03, bz1 - bz0 - 0.4), color: 0xffffff, x: cx, y: U + 3.7, z: cz });
  S.floor.push({ geo: B(bx1 - bx0 - 0.4, 0.02, bz1 - bz0 - 0.4), color: 0xc9d3e3, x: cx, y: U + 0.01, z: cz });
  // the outside stair up the east side to the balcony: 24 steps of 0.2 m, a landing at the top, handrails
  const SX = bx1 + 1.25, steps = Math.round(U / 0.2), run = 0.3, zTop = bz0 - 0.2;
  for (let k = 1; k <= steps; k++) { const h = Math.min(U, k * 0.2), z = zTop + (steps - k + 0.5) * run; S.box(2.2, h, run, 0xbfc2c4, SX, h / 2, z); S.walk(SX, z, 1.1, run / 2, h); }
  S.box(2.2, U, 2.8, 0xbfc2c4, SX, U / 2, bz0 - 1.6); S.walk(SX, bz0 - 1.6, 1.1, 1.4, U);
  const stairLen = steps * run, slope = Math.atan2(U, stairLen);
  for (const dx of [-1.15, 1.15]) S.P(B(0.06, 0.06, Math.hypot(stairLen, U)), 0xd8dadd, SX + dx, U / 2 + 1.0, zTop + stairLen / 2, 0, slope);
  S.block(SX + 1.2, zTop + stairLen / 2, 0.1, stairLen / 2 + 1.4, 30); S.block(SX + 1.2, bz0 - 1.6, 0.1, 1.4, 30);
  S.glass.push({ geo: B(0.03, 1.0, 2.8), color: 0xffffff, x: SX + 1.15, y: U + 0.55, z: bz0 - 1.6 });
  S.block(SX, bz0 - 3.05, 1.1, 0.1, U + 3, U - 0.4);
  S.say('RECOVERY ROOM ↑ STAIRS', '#016fd0', '#ffffff', 2.2, 0.4, SX, 2.0, zTop + stairLen + 0.05, 0, { lit: true, px: 512 });

  // ------------------------------------------------ downstairs: F1 WORLD CHAMPIONS HISTORY
  const CH = [['1957', 'JUAN MANUEL FANGIO', 'Maserati 250F', 0xc8102e, 0xf2f2f2, 'ARG'], ['1965', 'JIM CLARK', 'Lotus 33', 0x1f5a2e, 0xf2c300, 'GBR'], ['1973', 'JACKIE STEWART', 'Tyrrell 006', 0x1c3d82, 0xf2f2f2, 'GBR'],
    ['1984', 'NIKI LAUDA', 'Papaya Racing MP4/2', 0xf2f2f2, 0xc8102e, 'AUT'], ['1988', 'AYRTON SENNA', 'Papaya Racing MP4/4', 0xf2f2f2, 0xc8102e, 'BRA'], ['1993', 'ALAIN PROST', 'Blue Team FW15C', 0xf2f2f2, 0x1c3d82, 'FRA'],
    ['1999', 'MIKA HÄKKINEN', 'Papaya Racing MP4/14', 0xc0c4cc, 0x17181b, 'FIN'], ['2004', 'MICHAEL SCHUMACHER', 'Rosso Racing F2004', 0xc8102e, 0xf2f2f2, 'GER'], ['2006', 'FERNANDO ALONSO', 'Renault R26', 0x1c3d82, 0xf2c300, 'ESP'],
    ['2013', 'SEBASTIAN VETTEL', 'Blue Bull Racing RB9', 0x1b2f7a, 0xdb0a40, 'GER'], ['2020', 'LEWIS HAMILTON', 'Silver Arrow W11', 0x17181b, 0x00a19b, 'GBR'], ['2023', 'MAX VERSTAPPEN', 'Blue Bull Racing RB19', 0x1b2f7a, 0xffcc00, 'NED']];
  S.say('F1 WORLD CHAMPIONS · THE HISTORY OF THE CHAMPIONSHIP · SINCE 1950', '#00175a', '#f2cf63', 26, 0.7, cx, FLOOR + 3.75, bz1 - 0.24, PI, { lit: true, px: 2048 });
  CH.forEach((c, i) => { const x = bx0 + 1.6 + i * 2.4; S.box(2.0, 2.5, 0.08, 0x00175a, x, FLOOR + 2.0, bz1 - 0.2); S.pic(champTex(...c), 1.8, 2.25, x, FLOOR + 2.0, bz1 - 0.25, PI, { lit: true }); S.lit(1.6, 0.05, 0.05, 0xfff6e0, x, FLOOR + 3.3, bz1 - 0.35); });
  // two champions' cars on plinths, a trophy case between them
  const champCar = (model, x, z, ry, plate) => {
    S.box(2.6, 0.3, 5.8, 0x17181b, x, FLOOR + 0.15, z); S.box(2.7, 0.04, 5.9, GOLD, x, FLOOR + 0.31, z); S.block(x, z, 1.35, 2.95, FLOOR + 1.4);
    const car = buildF1Car({ model, number: model === 'mp4_4' ? 12 : 1, wheels: 'fixed' }); car.position.set(x, FLOOR + 0.33, z); car.rotation.y = ry; S.detail.add(car);
    S.say(plate, '#17181b', '#f2cf63', 2.4, 0.26, x, FLOOR + 0.17, z - 2.96, PI, { lit: true, px: 1024 });
  };
  champCar('mp4_4', -61, 19.5, 0.35, '1988 · McLAREN MP4/4 · CHAMPION CAR');
  champCar('f2004', -45, 19.5, -0.35, '2004 · FERRARI F2004 · CHAMPION CAR');
  S.box(1.4, 1.0, 1.4, 0xf2f2f2, -53, FLOOR + 0.5, 21); S.glass.push({ geo: B(1.3, 1.1, 1.3), color: 0xffffff, x: -53, y: FLOOR + 1.55, z: 21 }); S.block(-53, 21, 0.75, 0.75, FLOOR + 2.2);
  for (const [dx, h] of [[-0.35, 0.5], [0.35, 0.42], [0, 0.62]]) { S.P(CY(0.06, 0.09, h * 0.45, 16), GOLD, -53 + dx, FLOOR + 1.0 + h * 0.22, 21); S.P(CY(0.16, 0.07, h * 0.5, 20), GOLD, -53 + dx, FLOOR + 1.0 + h * 0.7, 21); }
  S.say('THE TROPHIES', '#ffffff', '#016fd0', 1.3, 0.25, -53, FLOOR + 0.75, 20.29, PI, { lit: true, px: 512 });
  S.amen(-53, 18.6, FLOOR, 2.4, 'amex-champions', '🏆 Press E — the history of the F1 World Championship', (c) => c.toast('🏆 The F1 World Championship began in 1950. Fangio won five titles in the 1950s, Senna three, and Champion Driver and Driver Two seven each. Every champion has a panel on the back wall!', 9000));
  // the Racing Club's own things downstairs: the lanyard station and the goodies (real Green Card Racing Club, floor 1)
  S.box(3.2, 1.0, 0.8, WHITE, -64.5, FLOOR + 0.5, 13.6); S.box(3.3, 0.05, 0.9, AMEX, -64.5, FLOOR + 1.02, 13.6); S.block(-64.5, 13.6, 1.65, 0.45, FLOOR + 1.2);
  for (let k = 0; k < 6; k++) S.box(0.04, 0.4, 0.02, [AMEX, GOLD, 0xc8102e, WHITE, 0x17181b, 0x2e9e4f][k], -65.8 + k * 0.5, FLOOR + 1.25, 13.4);
  S.say('LANYARD STATION · MAKE YOUR OWN', '#016fd0', '#ffffff', 3.2, 0.35, -64.5, FLOOR + 2.3, 12.35, PI, { lit: true, px: 1024 });
  S.amen(-64.5, 14.6, FLOOR, 1.5, 'amex-lanyard', '🪢 Press E — make a custom Green Card lanyard', (c) => giveIf(c, FREE.amex.lanyard, '🪢 You made your own Green Card lanyard! It is in your backpack.'));
  // the AMEX PIT STOP counter: complimentary pretzel, lemonade and a cooling towel
  S.box(5, 1.05, 0.8, AMEX, -41.5, FLOOR + 0.52, 15.2); S.box(5.1, 0.05, 0.9, WHITE, -41.5, FLOOR + 1.07, 15.2); S.block(-41.5, 15.2, 2.55, 0.45, FLOOR + 1.2);
  S.box(5, 2.4, 0.1, AMEX_DK, -41.5, FLOOR + 2.2, 17.0); S.say('AMEX PIT STOP · COMPLIMENTARY', '#00175a', '#ffffff', 4.6, 0.5, -41.5, FLOOR + 2.9, 16.94, PI, { lit: true, px: 1024 });
  for (let k = 0; k < 5; k++) S.P(new THREE.TorusGeometry(0.07, 0.02, 8, 16), 0x9a5a1e, -43.5 + k * 0.25, FLOOR + 1.12, 15.1, 0, PI / 2);
  for (let k = 0; k < 6; k++) S.box(0.3, 0.06, 0.2, k % 2 ? AMEX : WHITE, -40.3, FLOOR + 1.12 + k * 0.06, 15.2);
  staff(S, { shirt: AMEX, pants: 0x17181b, skin: SKIN[2], hair: 0x1a1a1e }, -41.5, 16.0, PI);
  [[FREE.amex.food, -43.2], [FREE.amex.drink, -41.5], [FREE.amex.towel, -39.8]].forEach(([f, x]) => S.amen(x, 14.2, FLOOR, 0.95, 'amex-free', `🎁 Press E — ${f.name} (free)`, (c) => giveIf(c, f)));
  // guide desk with a person, plants, benches
  plant(S, bx0 + 0.8, 13.2, FLOOR); plant(S, bx1 - 0.8, 26.8, FLOOR); plant(S, bx0 + 0.8, 26.8, FLOOR);
  staff(S, { shirt: 0xffffff, pants: AMEX, skin: SKIN[0], hair: 0xc9a35a }, -52.5, 16.0, PI);

  // ------------------------------------------------ upstairs: THE RECOVERY ROOM
  S.say('THE RECOVERY ROOM', '#00175a', '#ffffff', 8, 0.8, cx, U + 2.9, bz1 - 0.24, PI, { lit: true, px: 2048 });
  S.say('RELAX · REFRESH · RECHARGE · AMEX CARD MEMBERS', '#00175a', '#9fc3ff', 8, 0.32, cx, U + 2.35, bz1 - 0.24, PI, { lit: true, px: 2048 });
  // six massage chairs in a row facing the glass and the circuit
  const chair = (x, z) => {
    S.box(0.9, 0.25, 1.5, 0x1b1c20, x, U + 0.13, z);                          // base
    S.box(0.8, 0.22, 0.8, 0x26272b, x, U + 0.45, z - 0.05);                   // seat
    S.P(B(0.8, 1.05, 0.25), 0x26272b, x, U + 0.95, z + 0.45, 0, -0.38);        // reclined back
    S.P(B(0.8, 0.12, 0.25), AMEX, x, U + 1.48, z + 0.62, 0, -0.38);           // head cushion, Green Card blue
    S.P(B(0.62, 0.18, 0.6), 0x26272b, x, U + 0.3, z - 0.72, 0, 0.6);           // leg rest
    for (const sd of [-1, 1]) { S.box(0.18, 0.45, 0.95, 0x1b1c20, x + sd * 0.47, U + 0.62, z); S.box(0.2, 0.05, 0.6, AMEX, x + sd * 0.47, U + 0.86, z - 0.1); }
    S.lit(0.12, 0.03, 0.05, 0x3cff8a, x + 0.47, U + 0.9, z - 0.38);
    S.block(x, z, 0.55, 0.85, U + 1.0, U - 0.2);
  };
  const chairs = []; for (let k = 0; k < 6; k++) { const x = bx0 + 2.4 + k * 2.4; chair(x, 15.8); chairs.push(x); }
  chairs.forEach((x, k) => S.amen(x, 14.6, U, 1.15, 'amex-massage', `💆 Press E — relax in massage chair ${k + 1}`, (c) => {
    c.toast(['💆 Ahhh... the chair hums and rolls up your back. You feel ready for the next session!', '💆 Shiatsu mode on. Your legs stop aching from all that walking round TX Speedway.', '💆 Five quiet minutes and a view of the circuit. Recharged!'][k % 3], 5500);
    if (c.note) try { c.note('relax', 1); } catch (e) { /* no mission */ }
  }));
  S.say('MASSAGE CHAIRS · PRESS E TO RELAX', '#016fd0', '#ffffff', 5, 0.35, bx0 + 8.4, U + 2.6, bz0 + 0.12, 0, { lit: true, px: 1024 });
  // the freshen-up bar: lit mirrors, a counter with sunscreen (real Recovery Room)
  for (let k = 0; k < 3; k++) { const z = 20 + k * 2.2; S.box(0.08, 1.2, 1.6, 0xd8dadd, bx0 + 0.25, U + 1.6, z); S.box(0.03, 1.0, 1.4, 0xe6f2ff, bx0 + 0.3, U + 1.6, z); for (let j = 0; j < 5; j++) S.lit(0.05, 0.08, 0.08, 0xfff2d0, bx0 + 0.32, U + 1.1 + j * 0.25, z - 0.75); }
  S.box(0.7, 0.9, 7, 0xf2f2f2, bx0 + 0.6, U + 0.45, 22.2); S.box(0.75, 0.05, 7.1, AMEX, bx0 + 0.6, U + 0.92, 22.2); S.block(bx0 + 0.6, 22.2, 0.4, 3.55, U + 1.1, U - 0.2);
  for (let k = 0; k < 6; k++) S.P(CY(0.04, 0.04, 0.18, 12), k % 2 ? 0xff8a3d : 0xffd23b, bx0 + 0.6, U + 1.03, 19.4 + k * 1.1);
  S.say('FRESHEN UP · SUNSCREEN', '#ffffff', '#016fd0', 2.6, 0.35, bx0 + 0.3, U + 2.55, 22.2, PI / 2, { lit: true, px: 1024 });
  S.amen(bx0 + 1.5, 22.2, U, 1.6, 'amex-freshen', '🪞 Press E — freshen up (sunscreen and a mirror)', (c) => c.toast('🧴 Sunscreen on, hair fixed. Looking race-ready!', 4000));
  // the sports drink stand
  S.box(3, 1.05, 0.8, 0x3fb5ff, -42, U + 0.52, 26.6); S.box(3.1, 0.05, 0.9, WHITE, -42, U + 1.07, 26.6); S.block(-42, 26.6, 1.55, 0.45, U + 1.2, U - 0.2);
  for (let k = 0; k < 8; k++) S.P(CY(0.04, 0.045, 0.24, 12), [0x3fb5ff, 0xff8a3d, 0x7be36a][k % 3], -43.2 + k * 0.34, U + 1.21, 26.6);
  S.say('SPORTS DRINK STAND · REHYDRATE', '#3fb5ff', '#ffffff', 3, 0.38, -42, U + 2.2, 27.8, PI, { lit: true, px: 1024 });
  S.amen(-42, 25.4, U, 1.4, 'amex-sports', '🥤 Press E — a free sports drink', (c) => giveIf(c, FREE.amex.sports));
  staff(S, { shirt: 0x3fb5ff, pants: 0x17181b, skin: SKIN[1], hair: 0x3a2a1c }, -42, 27.3, PI, U);
  // F1 ACADEMY helmets and race suits on show (real Recovery Room)
  for (let k = 0; k < 4; k++) { const x = -60 + k * 1.6; S.box(0.6, 1.1, 0.6, 0xf2f2f2, x, U + 0.55, 26.9); S.glass.push({ geo: B(0.55, 0.6, 0.55), color: 0xffffff, x, y: U + 1.42, z: 26.9 });
    S.P(new THREE.SphereGeometry(0.15, 18, 12), [0xff5fa2, 0x7b2cbf, 0x00a19b, AMEX][k], x, U + 1.3, 26.9); S.box(0.22, 0.06, 0.05, 0x17181b, x, U + 1.31, 26.76); S.block(x, 26.9, 0.32, 0.32, U + 1.8, U - 0.2); }
  for (const [x, c1] of [[-52.5, 0xff5fa2], [-51, 0x7b2cbf]]) { staff(S, { shirt: c1, pants: c1, skin: 0xd8d8d8, hair: 0xd8d8d8, shoes: 0x17181b }, x, 26.8, PI, U); S.P(CY(0.3, 0.3, 0.06, 18), 0x3a3d42, x, U + 0.03, 26.8); }
  S.say('F1 ACADEMY · HELMETS & RACE SUITS', '#7b2cbf', '#ffffff', 4.4, 0.35, -56, U + 2.3, 27.8, PI, { lit: true, px: 1024 });
  // meet & greet backdrop and a sofa corner
  S.pic(gridTex('amex'), 3.6, 2.7, -66.2, U + 1.65, 27.75, PI); S.say('DRIVER MEET & GREET', '#016fd0', '#ffffff', 3.4, 0.4, -66.2, U + 3.2, 27.74, PI, { lit: true, px: 1024 });
  S.amen(-66.2, 26, U, 1.6, 'amex-meet', '🤝 Press E — driver meet & greet', (c) => c.toast('🤝 The next driver meet & greet is in a time slot later today. Grab a photo at the backdrop!', 5000));
  for (const z of [21.2, 24.4]) { S.box(2.4, 0.42, 0.9, 0xe9e4d8, -48, U + 0.21, z); S.box(2.4, 0.5, 0.2, 0xe9e4d8, -48, U + 0.6, z + 0.45); S.block(-48, z, 1.2, 0.5, U + 0.9, U - 0.2); }
  S.box(1.0, 0.4, 1.0, 0x8b6914, -48, U + 0.2, 22.8); plant(S, -45.4, 22.8, U, 0.9); plant(S, bx1 - 0.8, 19.5, U, 0.9);
  staff(S, { shirt: 0x00175a, pants: 0x17181b, skin: SKIN[3], hair: 0x1a1a1e }, -54.5, 18.6, 0, U);
  // the balcony: high tables and stools looking at the circuit
  for (let k = 0; k < 4; k++) { const x = bx0 + 4 + k * 7; S.P(CY(0.35, 0.35, 0.04, 20), WHITE, x, U + 1.05, bz0 - 1.4); S.P(CY(0.04, 0.04, 1.05, 10), 0x3a3d42, x, U + 0.52, bz0 - 1.4);
    for (const dx of [-0.6, 0.6]) { S.P(CY(0.18, 0.18, 0.05, 16), AMEX, x + dx, U + 0.75, bz0 - 1.4); S.P(CY(0.03, 0.03, 0.75, 8), 0x3a3d42, x + dx, U + 0.37, bz0 - 1.4); } }
  S.amen(-55, bz0 - 1.3, U, 2.5, 'amex-balcony', '🌤️ Press E — enjoy the balcony view', (c) => c.toast('🌤️ The Recovery Room terrace: the Turn 15 grandstand in front of you and cars braking hard into the hairpin.', 5000));

  // ------------------------------------------------ the RECOVERY ROOM PADDOCK: the lawn, loungers and shade (gold lane ends here)
  for (let k = 0; k < 5; k++) { const x = -64 + k * 5.6; if (Math.abs(x - (xc + LANES.gold)) < 2.5) continue;
    for (const dz of [-1.4, 1.4]) { S.box(0.75, 0.25, 1.9, WHITE, x + dz, 0.3, 5.2); S.P(B(0.75, 0.08, 0.7), WHITE, x + dz, 0.6, 6.3, 0, -0.7); S.box(0.7, 0.06, 1.8, AMEX, x + dz, 0.44, 5.15); S.block(x + dz, 5.4, 0.4, 1.0, 0.7); }
    S.P(CY(0.05, 0.05, 2.6, 10), 0xd8dadd, x, 1.3, 5.6); S.P(new THREE.ConeGeometry(1.9, 0.6, 16, 1, true), k % 2 ? AMEX : WHITE, x, 2.7, 5.6); }
  S.say('★ RECOVERY ROOM PADDOCK · GOLD MEMBERS WELCOME', '#d4a62a', '#17181b', 7, 0.5, -52, 2.0, 1.25, PI, { lit: true, px: 1024 });
  for (const x of [-67, -58, -43, -37]) { S.P(CY(0.05, 0.05, 2.0, 10), 0x3a3d42, x, 1.0, 1.25); }

  // ------------------------------------------------ the AMEX × F1 PARTNER STORE (front at X -26 facing the plaza)
  { const st = S.sub(-26, -6, 0), w = 18, d = 14;
    shell(st, { w, d, h: 5.0, wall: AMEX, trim: WHITE, name: 'AMEX × F1 PARTNER STORE', bg: '#016fd0', fg: '#ffffff', floor: 0xe7e9ee, door: 6 });
    st.say('THE AMEX × F1 FRONT WING · ONLY SOLD HERE', '#ffffff', '#016fd0', 8, 0.5, -0.52, FLOOR + 4.1, 0, -PI / 2, { lit: true, px: 2048 });
    storeAtBack(st, AMEX_STORE, w, d, ctx);
    st.box(1.4, 1.0, 2.6, WHITE, 4.5, FLOOR + 0.5, 0); st.glass.push({ geo: B(1.3, 0.7, 2.5), color: 0xffffff, x: 4.5, y: FLOOR + 1.35, z: 0 }); st.block(4.5, 0, 0.75, 1.35, FLOOR + 1.8);
    const wm = shopMesh(wingParts(0.62)); wm.position.set(4.5, FLOOR + 1.05, 0); wm.rotation.y = -PI / 2; st.detail.add(wm);
    st.say('AMEX × F1 PARTNERSHIP WING · 250', '#016fd0', '#ffffff', 2.4, 0.26, 3.78, FLOOR + 0.6, 0, -PI / 2, { lit: true, px: 1024 });
    st.finish(); }

  // ------------------------------------------------ in the plaza: the LIFE-SIZE AMEX × F1 FRONT WING, a podium, the Race Radio kiosk
  { const x = -36, z = -15;
    S.box(3.4, 0.6, 2.2, 0x17181b, x, 0.3, z); S.box(3.5, 0.04, 2.3, AMEX, x, 0.61, z); S.block(x, z, 1.75, 1.15, 1.6);
    const wm = shopMesh(wingParts(1)); wm.position.set(x, 0.63, z); wm.rotation.y = PI; S.detail.add(wm);
    const lbl = S.pic(amexWingTex(), 1.5, 0.19, x, 0.92, z - 0.01, 0); if (lbl) { lbl.rotation.x = -PI / 2 + 0.06; lbl.position.set(x, 0.79, z + 0.02); }
    S.say('LIFE-SIZE AMEX × F1 FRONT WING · PRESS E FOR A PHOTO', '#016fd0', '#ffffff', 3.3, 0.3, x, 0.32, z - 1.12, PI, { lit: true, px: 1024 });
    S.pic(gridTex('amex'), 4.6, 2.8, x, 1.9, z + 2.4, PI);
    S.box(4.8, 3.0, 0.12, 0xd8dadd, x, 1.5, z + 2.48); S.block(x, z + 2.48, 2.4, 0.1, 3.0);
    S.amen(x, z - 2.3, 0, 1.8, 'amex-wing-photo', '📸 Press E — photo with the life-size Green Card front wing', (c) => c.toast('📸 Click! You and the Green Card × F1 front wing. (The only one: Green Card is an F1 partner, so this wing is theirs alone.)', 6000)); }
  { const x = -62, z = -10;                                                          // the podium (real: photos on the podium)
    for (const [dx, h, c] of [[0, 1.0, GOLD], [-1.6, 0.7, 0xc0c4cc], [1.6, 0.5, 0xb8732e]]) { S.box(1.6, h, 1.6, 0xf2f2f2, x + dx, h / 2, z); S.box(1.62, 0.12, 1.62, c, x + dx, h - 0.06, z); S.walk(x + dx, z, 0.8, 0.8, h); }
    S.say('1', '#ffffff', '#d4a62a', 0.6, 0.6, x, 0.55, z - 0.81, PI, { lit: true, px: 256 }); S.say('2', '#ffffff', '#8a8f96', 0.5, 0.5, x - 1.6, 0.38, z - 0.81, PI, { lit: true, px: 256 }); S.say('3', '#ffffff', '#b8732e', 0.5, 0.5, x + 1.6, 0.28, z - 0.81, PI, { lit: true, px: 256 });
    S.pic(gridTex('amex'), 6, 3, x, 2.4, z + 1.6, PI); S.box(6.2, 3.2, 0.12, 0xd8dadd, x, 2.4, z + 1.68); S.block(x, z + 1.68, 3.1, 0.1, 4.0);
    S.amen(x, z - 1.8, 0, 2.2, 'amex-podium', '🏆 Press E — podium photo', (c) => c.toast('🏆 You on the top step with the champagne-free celebration (lemonade spray!). Photo saved.', 5000)); }
  { const x = -60, z = -22;                                                          // the Race Radio kiosk
    S.box(1.6, 1.1, 1.0, AMEX, x, 0.55, z); S.box(1.7, 0.05, 1.1, WHITE, x, 1.12, z); S.P(CY(0.06, 0.06, 2.4, 10), 0x3a3d42, x - 0.7, 1.2, z + 0.4); S.P(CY(0.06, 0.06, 2.4, 10), 0x3a3d42, x + 0.7, 1.2, z + 0.4);
    S.box(1.9, 0.6, 0.1, AMEX_DK, x, 2.55, z + 0.4); S.say('AMEX RACE RADIO · LIVE F1 COMMENTARY', '#00175a', '#ffffff', 1.8, 0.5, x, 2.55, z + 0.34, PI, { lit: true, px: 1024 });
    for (let k = 0; k < 4; k++) S.box(0.12, 0.2, 0.06, 0x2b2d31, x - 0.45 + k * 0.3, 1.25, z - 0.2);
    S.block(x, z, 0.85, 0.55, 1.3); staff(S, { shirt: AMEX, pants: 0x17181b, skin: SKIN[1], hair: 0x6b3a1e }, x, z + 0.9, PI, 0.06);
    S.amen(x, z - 1.2, 0, 1.5, 'amex-radio', '📻 Press E — pick up a free Green Card Race Radio', (c) => giveIf(c, FREE.amex.radio, '📻 Your Green Card Race Radio is in your backpack. Live commentary all weekend!')); }
  { const x = -24, z = -24;                                                          // Shop Small cookie cart
    S.box(2.2, 0.9, 1.0, 0xf2efe6, x, 0.6, z); S.P(CY(0.35, 0.35, 0.12, 16), 0x2b2d31, x - 0.8, 0.35, z + 0.5, 0, PI / 2); S.P(CY(0.35, 0.35, 0.12, 16), 0x2b2d31, x + 0.8, 0.35, z + 0.5, 0, PI / 2);
    S.P(new THREE.ConeGeometry(1.6, 0.5, 4), AMEX, x, 2.5, z, PI / 4); S.P(CY(0.04, 0.04, 1.4, 8), 0x3a3d42, x, 1.8, z);
    S.say('SHOP SMALL · LOCAL COOKIES', '#ffffff', '#016fd0', 2.0, 0.3, x, 1.25, z - 0.51, PI, { lit: true, px: 1024 }); S.block(x, z, 1.1, 0.55, 1.2);
    S.amen(x, z - 1.3, 0, 1.4, 'amex-cookie', '🍪 Press E — a free cookie from a local small business', (c) => giveIf(c, FREE.amex.cookie)); }
  // lamps, planters and benches round the plaza
  for (const [x, z] of [[-70, -20], [-70, 0], [-20, -27], [-8, -18], [-8, 8], [-30, 26], [-70, 26]]) lamp(S, x, z);
  for (const [x, z] of [[-72.5, -28], [-5.5, -28], [-5.5, 28.5], [-72.5, 28.5], [-30, -27.5], [-48, -27.5]]) plant(S, x, z);
  bench(S, -50, -18, 0); bench(S, -44, -22, 0); bench(S, -70, -8, PI / 2); bench(S, -70, -14, PI / 2);
  for (let k = 0; k < 5; k++) staff(S, { shirt: [0x1c3d82, 0xc8102e, 0xf2c300, 0x2e9e4f, 0xffffff][k], pants: [0x232a3a, 0x3a3d42, 0x1c3d82][k % 3], skin: SKIN[k % 4], hair: [0x1a1a1e, 0x6b3a1e, 0xc9a35a][k % 3] }, [-55, -47, -33, -64, -29][k], [-17, -12, -19, -6, -5][k], [0.4, 2.6, -1.2, 1.9, 3.5][k], 0.06);
  S.finish();
}

// ======================================================================================================== Junior Bull
let spin = null, goldBoard = null, turntables = [];
function buildVcarb(Z, ctx) {
  const S = Z.sub(0, 0, 0);
  const x0 = 4, x1 = 74, xc = 39, z0 = FZ, z1 = 30;
  compound(S, x0, x1, z0, z1, xc, hoardTex('vcarb'), VISA);
  S.floor.push({ geo: B(x1 - x0 - 0.6, 0.06, z1 - z0 - 0.6), color: 0x5a5e66, x: (x0 + x1) / 2, y: 0.03, z: (z0 + z1) / 2 });
  S.walk((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 - 0.3, (z1 - z0) / 2 - 0.3, 0.06);
  for (const [z, c] of [[-26.2, VBLUE], [-25.6, VGOLD], [-4, VBLUE], [-3.4, RB_RED]]) S.box(x1 - x0 - 1, 0.005, 0.3, c, (x0 + x1) / 2, 0.063, z);
  S.box(3.2, 0.07, 9, GOLD, xc + LANES.gold, 0.065, -25.4);
  gate(S, { xc, sp: 'vcarb', title: 'VISA CASH APP RB · Junior Bull FAN ZONE · ENTRY', col: VISA, dark: VISA, bg: '#1a1f71', fg: '#f7b600', words: 'Junior Bull', goldTo: [xc + LANES.gold, FZ + 3], blueTo: [xc + LANES.blue, FZ + 3],
    goldHello: '⭐ Gold member! Straight in. The gold Blue Card car and the exclusives store are right here.', blueHello: '✅ Welcome to the Junior Bull Fan Zone! Pit stop challenge in the garage, sims, the reaction wall and the history of Junior Bull.' });

  // ------------------------------------------------ the REPLICA GARAGE with the life-size Junior Bull 03 (and the pit stop challenge)
  const gx0 = 28, gx1 = 52, gz0 = 14, gz1 = 29.5, gcx = (gx0 + gx1) / 2, gcz = (gz0 + gz1) / 2, GH = 5.2;
  S.floor.push({ geo: B(gx1 - gx0, FLOOR, gz1 - gz0), color: 0xb9bcc2, x: gcx, y: FLOOR / 2, z: gcz }); S.walk(gcx, gcz, (gx1 - gx0) / 2, (gz1 - gz0) / 2, FLOOR);
  S.box(gx1 - gx0, GH, 0.3, 0xf4f4f4, gcx, GH / 2, gz1); S.block(gcx, gz1, (gx1 - gx0) / 2, 0.2, GH);
  for (const x of [gx0, gx1]) { S.box(0.3, GH, gz1 - gz0, 0xf4f4f4, x, GH / 2, gcz); S.block(x, gcz, 0.2, (gz1 - gz0) / 2, GH); }
  S.box(gx1 - gx0 + 0.6, 0.4, gz1 - gz0 + 1.6, 0x2b2d31, gcx, GH + 0.2, gcz - 0.5); S.box(gx1 - gx0 + 0.6, 1.0, 0.3, VISA, gcx, GH - 0.3, gz0 - 1.2);
  S.say('VISA CASH APP RACING BULLS · REPLICA GARAGE', '#1a1f71', '#ffffff', 20, 0.8, gcx, GH - 0.3, gz0 - 1.37, PI, { lit: true, px: 2048 });
  S.pic(gridTex('vcarb'), gx1 - gx0 - 1, GH - 1.2, gcx, (GH - 1.2) / 2 + 0.6, gz1 - 0.17, PI);
  for (const x of [gx0 + 0.17, gx1 - 0.17]) S.box(0.03, 0.6, gz1 - gz0 - 0.4, VBLUE, x, 1.0, gcz);
  for (let x = gx0 + 2; x < gx1 - 1; x += 3) S.lit(0.3, 0.04, gz1 - gz0 - 2, 0xffffff, x, GH - 0.05, gcz);
  S.ceil.push({ geo: B(gx1 - gx0 - 0.4, 0.03, gz1 - gz0 - 0.4), color: 0xffffff, x: gcx, y: GH - 0.02, z: gcz });
  S.room(gcx, gcz, (gx1 - gx0) / 2 - 0.3, (gz1 - gz0) / 2 - 0.3, GH - 0.1);
  { const car = buildF1Car({ team: 'Junior Bull', base: 0xf4f4f4, accent: VBLUE, number: 30, code: 'LAW', wheels: true }); car.position.set(gcx - 5, FLOOR, 21.5); car.rotation.y = PI; S.detail.add(car);
    S.block(gcx - 5, 21.5, 1.0, 2.8, FLOOR + 1.2);
    S.say('LIFE-SIZE Junior Bull 03 · 2026', '#1634cb', '#ffffff', 2.6, 0.3, gcx - 5, 0.95, 18.55, PI, { lit: true, px: 1024 });
    S.box(2.0, 0.6, 0.12, 0x17181b, gcx - 5, 0.65, 18.6);
    // pit equipment: tyre stacks, wheel guns, a front jack, the gantry with screens
    for (const [dx, dz] of [[-3.2, 19], [-3.2, 24], [3.2, 19], [3.2, 24]]) for (let k = 0; k < 3; k++) { const t = new THREE.TorusGeometry(0.28, 0.12, 10, 20); t.rotateX(PI / 2); S.P(t, 0x17181b, gcx - 5 + dx, FLOOR + 0.12 + k * 0.25, dz); S.P(CY(0.22, 0.22, 0.2, 16), k === 0 ? 0xe8322b : 0xf2c12e, gcx - 5 + dx, FLOOR + 0.12 + k * 0.25, dz); }
    for (const [dx, dz] of [[-3.2, 19], [-3.2, 24], [3.2, 19], [3.2, 24]]) S.block(gcx - 5 + dx, dz, 0.45, 0.45, FLOOR + 0.9);
    S.box(0.15, 0.15, 1.6, 0x3a3d42, gcx - 5, FLOOR + 0.25, 18.0); S.box(0.5, 0.3, 0.2, RB_RED, gcx - 5, FLOOR + 0.25, 17.3);
    S.box(gx1 - gx0 - 2, 0.2, 0.3, 0x3a3d42, gcx, GH - 0.8, 27.5); for (let k = 0; k < 4; k++) { S.box(1.4, 0.8, 0.08, 0x111214, gx0 + 3 + k * 5.5, GH - 1.4, 27.4); S.lit(1.3, 0.7, 0.02, [0x2a6bff, 0x26d07c, 0xffc906, 0xff5a5a][k], gx0 + 3 + k * 5.5, GH - 1.4, 27.34); }
    for (let k = 0; k < 4; k++) staff(S, { shirt: VISA, pants: VISA, skin: SKIN[k % 4], hair: 0x1a1a1e }, gcx - 5 + [-1.6, 1.6, -1.6, 1.6][k], [19.6, 19.6, 23.4, 23.4][k], [PI / 2, -PI / 2, PI / 2, -PI / 2][k]);
  }
  let best = num('tcnm_vcarb_pitstop') || 0;
  S.amen(gcx - 5, 17.2, FLOOR, 2.2, 'vcarb-pitstop', '🔧 Press E — PIT STOP CHALLENGE: change the tyres!', (c) => {
    const t = Math.round((1.9 + Math.abs(Math.sin(performance.now() * 0.0137)) * 1.6) * 100) / 100;
    const nb = !best || t < best; if (nb) { best = t; try { localStorage.setItem('tcnm_vcarb_pitstop', String(t)); } catch (e) { /* this visit */ } }
    c.toast(`🔧 Wheel guns! Four new tyres in ${t.toFixed(2)} seconds.${nb ? ' NEW BEST!' : ` Your best: ${best.toFixed(2)} s.`}${t < 2.5 ? ' Under 2.5 s: medal time!' : ''}`, 6000);
    if (t < 2.5) giveIf(c, FREE.vcarb.medal, '🏅 Under 2.5 seconds! The Pit Stop Challenge Medal is in your backpack.');
  });
  // the Junior Bull 01 (2024, the first Junior Bull) in the garage's other bay
  { const car = buildF1Car({ model: 'vcarb01', number: 22, wheels: true }); car.position.set(gcx + 6, FLOOR, 21.5); car.rotation.y = PI; S.detail.add(car); S.block(gcx + 6, 21.5, 1.0, 2.8, FLOOR + 1.2);
    S.say('Junior Bull 01 · 2024 · THE FIRST Junior Bull', '#ffffff', '#1634cb', 2.8, 0.3, gcx + 6, 0.95, 18.55, PI, { lit: true, px: 1024 }); S.box(2.0, 0.6, 0.12, 0x17181b, gcx + 6, 0.65, 18.6);
    S.amen(gcx + 6, 17.6, FLOOR, 1.8, 'vcarb-01', '🏎️ Press E — about the Junior Bull 01', (c) => c.toast('🏎️ Junior Bull 01: the team\'s first car as Blue Card Cash App RB, launched in Las Vegas in February 2024. White and Blue Card blue.', 6000)); }

  // ------------------------------------------------ the GOLD VISA LIVERY show car on a turntable, and its schedule board
  { const x = 24, z = -12;
    S.P(CY(3.4, 3.6, 0.3, 40), 0x17181b, x, 0.15, z); S.P(CY(3.45, 3.45, 0.04, 40), GOLD, x, 0.31, z); S.block(x, z, 2.6, 2.6, 1.4);
    const tt = new THREE.Group(); tt.position.set(x, 0.33, z); S.detail.add(tt);
    const car = buildF1Car({ model: 'vcarbgold', number: 30, code: 'LAW', wheels: true }); addVisaGoldDecals(car); tt.add(car); turntables.push(tt);
    S.say('THE GOLD VISA LIVERY · SPECIAL EDITION', '#d4a62a', '#1a1f71', 4.2, 0.4, x, 0.6, z - 3.7, PI, { lit: true, px: 1024 });
    // the board: which race weekend it is, and when the gold car races
    S.P(CY(0.08, 0.08, 3.4, 10), 0x3a3d42, x - 4.4, 1.7, z + 3.4); S.P(CY(0.08, 0.08, 3.4, 10), 0x3a3d42, x + 4.4, 1.7, z + 3.4); S.box(9.2, 2.2, 0.15, 0x1a1f71, x, 2.6, z + 3.4); S.block(x, z + 3.4, 4.6, 0.12, 3.8);
    if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 1024; c.height = 240; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; goldBoard = { c, t, last: '' }; S.pic(t, 8.9, 2.08, x, 2.6, z + 3.31, PI, { lit: true }); }
    S.amen(x, z - 4.4, 0, 2.2, 'vcarb-gold-car', '✨ Press E — about the gold Blue Card livery', (c) => c.toast('✨ The gold Blue Card livery: gold paint, VISA in big letters and pictures of hotels down the sides. The Junior Bull race cars run it once every 10 races. Minis only in the exclusives store here!', 8000)); }

  // ------------------------------------------------ the two new stores, backs to the west wall
  { const st = S.sub(20, 12, PI), w = 16, d = 14;
    shell(st, { w, d, h: 5.0, wall: VBLUE, trim: VGOLD, name: 'Junior Bull FAN STORE', bg: '#1634cb', fg: '#ffffff', floor: 0xe6e9f2, door: 6 });
    st.say('2024 Junior Bull 01 & 2026 Junior Bull 03 MINIS', '#f7b600', '#1a1f71', 7, 0.45, -0.52, FLOOR + 4.15, 0, -PI / 2, { lit: true, px: 2048 });
    storeAtBack(st, VCARB_STORE, w, d, ctx);
    st.finish(); }
  { const st = S.sub(20, -11, PI), w = 14, d = 14;
    shell(st, { w, d, h: 5.0, wall: VISA, trim: GOLD, name: 'Junior Bull EXCLUSIVES', bg: '#1a1f71', fg: '#f7b600', floor: 0x1f2340, door: 6 });
    st.say('ONLY HERE: VISA GOLD · CASH APP · RED BULL MINIS', '#d4a62a', '#1a1f71', 8, 0.45, -0.52, FLOOR + 4.15, 0, -PI / 2, { lit: true, px: 2048 });
    storeAtBack(st, VCARB_EXCL, w, d, ctx);
    st.finish(); }

  // ------------------------------------------------ the HISTORY OF Junior Bull gallery along the east wall
  { const X = 70.5;
    S.box(0.3, 4.0, 40, 0xf4f4f4, X + 1.6, 2.0, -2); S.box(5.0, 0.3, 41, 0x2b2d31, X, 4.4, -2); for (const z of [-22, -12, -2, 8, 18]) S.P(CY(0.12, 0.12, 4.3, 14), 0xd8dadd, X - 2.3, 2.15, z);
    for (const z of [-22, -12, -2, 8, 18]) S.block(X - 2.3, z, 0.15, 0.15, 4.3);
    S.say('THE HISTORY OF Junior Bull · FAENZA, ITALY', '#1a1f71', '#f7b600', 14, 0.7, X - 2.42, 3.9, -2, -PI / 2, { lit: true, px: 2048 });
    const H = [['1985', 'MINARDI', ['A small team from Faenza,', 'Italy, joins F1.', 'The factory is still there.'], 0x17181b, 0xf2c300],
      ['2006', 'racing team TORO ROSSO', ['Blue Bull Racing buys the team:', 'Toro Rosso is Italian', 'for "Blue Bull Racing".'], 0x1b2f7a, 0xdb0a40],
      ['2020', 'racing team ALPHATAURI', ['A new name after', 'Blue Bull Racing\'s fashion brand.', 'Navy and white.'], 0x1e2a5a, 0xf4f4f4],
      ['2024', 'VISA CASH APP RB', ['Blue Card and Cash App join.', 'The Junior Bull 01 is launched', 'in Las Vegas.'], 0xf4f4f4, 0x1634cb],
      ['2024', 'MIAMI "CHAMELEON"', ['A rainbow one-off livery', 'inspired by the Cash App', 'Blue Card Chameleon Card.'], 0x7b2cbf, 0x00d6c2],
      ['2024', 'LAS VEGAS GLITTER', ['Blue and green glitter,', 'from the Cash App', 'Glitter Card.'], 0x1d4ed8, 0x22c55e],
      ['2025', 'MIAMI SUMMER EDITION', ['Magenta, for a new', 'Blue Bull Racing summer flavour:', 'the first can livery.'], 0xd6247a, 0xffd1dc],
      ['2026', 'Junior Bull 03', ['White with blue accents,', 'launched in Detroit.', 'A new era of F1 cars.'], 0xf4f4f4, 0x1634cb]];
    H.forEach((h, i) => { const z = -19.5 + i * 5; S.pic(histTex(...h), 2.6, 3.1, X + 1.43, 2.0, z, -PI / 2, { lit: true }); S.lit(0.05, 0.05, 2.3, 0xfff6e0, X + 1.2, 3.75, z); });
    S.amen(X - 0.5, -2, 0, 3.5, 'vcarb-history', '📖 Press E — the history of Junior Bull', (c) => c.toast('📖 Minardi (1985) → Toro Rosso (2006) → AlphaTauri (2020) → Blue Card Cash App RB (2024) → Junior Bull Junior Bull 03 (2026). Same little factory in Faenza, Italy!', 8000)); }

  // ------------------------------------------------ fun: the Blue Bull Racing reaction wall, two sims, the Blue Card Spin & Win wheel
  { const x = 50, z = -6;
    S.box(5.2, 3.0, 0.4, 0x1b2f7a, x, 1.7, z); S.box(5.4, 0.2, 0.5, RB_RED, x, 3.3, z); S.block(x, z, 2.7, 0.3, 3.4);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { S.P(CY(0.17, 0.17, 0.08, 16), 0x111214, x - 2.0 + k * 0.8, 0.85 + r * 0.6, z - 0.22, 0, PI / 2); S.lit(0.22, 0.22, 0.02, (r + k) % 3 === 0 ? RB_YEL : (r + k) % 3 === 1 ? RB_RED : 0x2a6bff, x - 2.0 + k * 0.8, 0.85 + r * 0.6, z - 0.27); }
    S.say('RED BULL REACTION WALL', '#db0a40', '#ffffff', 4.6, 0.4, x, 3.3, z - 0.26, PI, { lit: true, px: 1024 });
    S.amen(x, z - 1.6, 0, 2.0, 'vcarb-reaction', '⚡ Press E — Blue Bull Racing reaction wall', (c) => { const ms = 180 + Math.round(Math.abs(Math.sin(performance.now() * 0.0071)) * 220); c.toast(`⚡ Lights! You hit them in ${ms} ms average.${ms < 230 ? ' F1 driver reflexes!' : ms < 300 ? ' Very quick!' : ' Have another go!'}`, 5000); }); }
  { const sim = S.sub(56, 3, PI / 2);
    for (const [k, dz] of [[0, -1.6], [1, 1.6]]) simRig(sim, 0, dz, k);
    sim.finish();
    S.say('RACING SIMULATORS · Junior Bull', '#1634cb', '#ffffff', 3.4, 0.4, 56, 2.6, 0.8, PI, { lit: true, px: 1024 });
    S.amen(56, 1.2, 0, 2.6, 'vcarb-sim', '🎮 Press E — drive the Junior Bull simulator', (c) => { const s = 95 + Math.abs(Math.sin(performance.now() * 0.0031)) * 6; c.toast(`🎮 Lap of TX Speedway in the Junior Bull 03: 1:${String(Math.floor(s - 60)).padStart(2, '0')}.${String(Math.floor((s % 1) * 1000)).padStart(3, '0')}. Nice driving!`, 5500); }); }
  { const x = 46, z = -16;
    S.box(0.4, 2.6, 0.4, 0x3a3d42, x, 1.3, z + 0.3); S.P(CY(0.7, 0.9, 0.3, 20), 0x2b2d31, x, 0.15, z + 0.3); S.block(x, z + 0.3, 1.6, 0.5, 4.2);
    const wheel = new THREE.Group(); wheel.position.set(x, 2.5, z); S.detail.add(wheel);
    const segs = []; for (let k = 0; k < 8; k++) { const g = new THREE.CircleGeometry(1.5, 12, k * PI / 4, PI / 4); segs.push({ geo: g, color: [VISA, VGOLD, CASH, RB_RED, VBLUE, GOLD, 0xffffff, RB_YEL][k], z: 0 }); }
    segs.push({ geo: new THREE.TorusGeometry(1.5, 0.08, 8, 40), color: GOLD }); segs.push({ geo: CY(0.18, 0.18, 0.12, 16), color: 0xffffff, rx: PI / 2 });
    const wm = new THREE.Mesh(mergeParts(segs), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); wm.rotation.y = PI; wheel.add(wm);
    S.P(new THREE.ConeGeometry(0.15, 0.35, 3), RB_RED, x, 4.15, z - 0.06, 0, PI);
    S.say('VISA SPIN & WIN', '#1a1f71', '#f7b600', 3, 0.45, x, 4.6, z - 0.05, PI, { lit: true, px: 1024 });
    spin = { wheel: wm, v: 0 };
    S.amen(x, z - 1.6, 0, 1.9, 'vcarb-spin', '🎡 Press E — Blue Card Spin & Win', (c) => { spin.v = 9 + (performance.now() % 7);
      const prize = (Math.floor(performance.now() / 97) % 3) === 0 ? FREE.vcarb.card : FREE.vcarb.sticker; giveIf(c, prize, `🎡 Spinning... you win the ${prize.name}! It is in your backpack.`); }); }
  // ------------------------------------------------ the CASH APP CARD PERKS truck: complimentary pretzel, lemonade, towel
  { const x = 63, z = 22;
    S.box(9, 0.5, 3.0, 0x2b2d31, x, 0.65, z); S.box(9, 2.8, 3.0, CASH, x, 2.3, z); S.box(9.1, 0.2, 3.1, 0xffffff, x, 3.75, z); S.box(2.2, 2.0, 2.9, 0x111214, x + 5.4, 1.9, z);
    S.glass.push({ geo: B(0.04, 0.9, 2.4), color: 0xffffff, x: x + 6.52, y: 2.3, z });
    for (const dx of [-3.2, 3.2, 5.4]) for (const dz of [-1.5, 1.5]) S.P(CY(0.5, 0.5, 0.35, 18), 0x17181b, x + dx, 0.5, z + dz, 0, PI / 2);
    S.box(5.0, 1.4, 0.06, 0x111214, x - 0.5, 2.4, z - 1.53); S.lit(4.8, 0.06, 0.04, 0xfff6e0, x - 0.5, 3.15, z - 1.55); S.box(5.2, 0.08, 0.6, 0xd8dadd, x - 0.5, 1.6, z - 1.8);
    S.box(5.4, 0.12, 1.4, 0xffffff, x - 0.5, 3.35, z - 2.1);
    S.say('CASH APP CARD PERKS · COMPLIMENTARY', '#00d64f', '#ffffff', 6.5, 0.6, x - 0.5, 3.3, z - 1.55, PI, { lit: true, px: 2048 });
    S.block(x + 1, z, 5.6, 1.6, 4.0);
    staff(S, { shirt: CASH, pants: 0x111214, skin: SKIN[2], hair: 0x1a1a1e }, x - 0.5, z - 0.8, PI, 0.9);
    [[FREE.vcarb.food, x - 2.4], [FREE.vcarb.drink, x - 0.5], [FREE.vcarb.towel, x + 1.4]].forEach(([f, fx]) => S.amen(fx, z - 2.8, 0, 1.0, 'vcarb-free', `🎁 Press E — ${f.name} (free)`, (c) => giveIf(c, f))); }
  // seating, lamps, planters, fans
  for (const [x, z] of [[58, 12], [60, -20], [8, -26], [8, 26], [34, -20], [66, -26]]) lamp(S, x, z);
  for (const [x, z] of [[5.5, -28], [72.5, -28], [72.5, 28.5], [5.5, 28.5], [30, -27.5], [48, -27.5]]) plant(S, x, z);
  bench(S, 36, -6, 0); bench(S, 40, -9, 0); bench(S, 60, -12, PI / 2);
  for (let k = 0; k < 6; k++) staff(S, { shirt: [VBLUE, 0xffffff, VGOLD, CASH, RB_RED, VISA][k], pants: [0x232a3a, 0x3a3d42, 0x1c3d82][k % 3], skin: SKIN[(k + 1) % 4], hair: [0x1a1a1e, 0x6b3a1e, 0xc9a35a][k % 3] }, [30, 44, 52, 36, 62, 26][k], [-18, -10, 6, 4, -4, 2][k], [0.3, 2.2, -2.4, 1.2, -0.8, 3.0][k], 0.06);
  S.finish();
}

// ======================================================================================================== support paddock fun
function buildSupportFun(root, ctx, extras) {
  if (!extras || !extras.frame) return;
  const s = (SUPPORT_BAYS.g1 || 5040) + 240, lat = -112, f = extras.frame(s);
  const cx = f.x + f.nx * lat, cz = f.z + f.nz * lat, gy = heightAt(cx, cz), ry = Math.atan2(f.tx, f.tz) + PI / 2;   // local +z faces the paddock road (toward the track)
  const S = mkSite(root, (x, z) => [x, z], 0, cx, cz, ry, gy, ctx); S.gy = gy;
  S.say('SUPPORT PADDOCK FUN STOP', '#00305f', '#f2c300', 8, 0.8, 0, 3.6, -3.06, PI, { lit: true, px: 2048 });
  S.box(16, 0.06, 10, 0x6a6e76, 0, 0.03, 0); S.box(8.4, 1.0, 0.12, 0x00305f, 0, 3.6, -3.0); for (const x of [-4.1, 4.1]) S.P(CY(0.08, 0.08, 4.1, 10), 0x3a3d42, x, 2.05, -3.0);
  // a pit board photo stand
  S.box(1.6, 2.2, 0.08, 0x17181b, -5.5, 1.6, 1.5); S.say('P1 · YOU · +0.000', '#17181b', '#f2c300', 1.4, 1.2, -5.5, 1.9, 1.45, PI, { lit: true, px: 512 }); S.P(CY(0.04, 0.04, 1.2, 8), 0x8a8f96, -5.5, 0.5, 1.5); S.block(-5.5, 1.5, 0.8, 0.1, 2.7);
  S.amen(-5.5, 0.2, 0, 1.5, 'fun-pitboard', '📸 Press E — photo with the pit board', (c) => c.toast('📸 "P1 · YOU". Your pit board photo is saved!', 4000));
  // tyre toss: a stack of tyres and a target ring
  for (let k = 0; k < 4; k++) { const t = new THREE.TorusGeometry(0.33, 0.14, 10, 20); t.rotateX(PI / 2); S.P(t, 0x17181b, -1.5, 0.14 + k * 0.28, 2.5); }
  { const t = new THREE.TorusGeometry(0.9, 0.08, 10, 28); S.P(t, 0xe8322b, -1.5, 1.4, 4.0); } S.block(-1.5, 2.5, 0.5, 0.5, 1.2);
  S.amen(-1.5, 1.2, 0, 1.4, 'fun-tyretoss', '🛞 Press E — tyre toss', (c) => { const n = Math.floor(performance.now() / 113) % 4; c.toast(['🛞 Bonk! Just missed. Try again!', '🛞 Through the ring! 1 point.', '🛞 Swish! 2 in a row!', '🛞 Perfect throw! Pit crew material!'][n], 4000); });
  // a giant helmet to pose with
  S.P(new THREE.SphereGeometry(1.1, 28, 20, 0, 2 * PI, 0, PI * 0.62), 0xf2c300, 2.2, 1.2, 2.6); S.box(1.5, 0.35, 0.1, 0x17181b, 2.2, 1.4, 1.55); S.box(2.0, 0.3, 2.0, 0x2b2d31, 2.2, 0.15, 2.6); S.block(2.2, 2.6, 1.1, 1.1, 2.4);
  S.amen(2.2, 1.0, 0, 1.6, 'fun-helmet', '⛑️ Press E — pose with the giant helmet', (c) => c.toast('⛑️ You and a helmet bigger than you. Great photo!', 4000));
  // snow cone cart
  S.box(1.8, 0.9, 0.9, 0x1c9be0, 6, 0.6, 1.8); S.P(new THREE.ConeGeometry(1.2, 0.5, 4), 0xffffff, 6, 2.4, 1.8, PI / 4); S.P(CY(0.04, 0.04, 1.4, 8), 0x3a3d42, 6, 1.7, 1.8); S.block(6, 1.8, 0.95, 0.5, 1.2);
  S.say('SNOW CONES', '#1c9be0', '#ffffff', 1.6, 0.3, 6, 1.2, 1.33, PI, { lit: true, px: 512 });
  S.amen(6, 0.7, 0, 1.4, 'fun-snowcone', '🍧 Press E — a snow cone (free today!)', (c) => c.toast('🍧 Blue raspberry snow cone. Brain freeze!', 4000));
  S.finish();
}

// ======================================================================================================== the whole thing
export function buildSponsorZones(root, ctx) {
  const th = Math.atan2(PAD.nx, PAD.nz);
  const Z = mkSite(root, (x, z) => [x, z], 0, PAD.x, PAD.z, th, PAD.y, ctx);
  // the promenade from the back of the grandstand: a paved walk with a big direction sign between the two zones
  Z.floor.push({ geo: B(150, 0.06, 8), color: 0xbdb8ad, x: 0, y: 0.03, z: -36 }); Z.walk(0, -36, 75, 4, 0.06);
  Z.floor.push({ geo: B(7.4, 0.06, 64), color: 0xbdb8ad, x: 0, y: 0.03, z: 0 }); Z.walk(0, 0, 3.7, 32, 0.06);
  Z.P(CY(0.12, 0.12, 5, 12), 0x3a3d42, 0, 2.5, -33.5);
  Z.say('← AMEX RACING CLUB · RECOVERY ROOM', '#016fd0', '#ffffff', 4.6, 0.6, -2.4, 4.4, -33.6, PI, { lit: true, px: 1024 });
  Z.say('Junior Bull FAN ZONE →', '#1a1f71', '#f7b600', 4.6, 0.6, 2.4, 4.4, -33.6, PI, { lit: true, px: 1024 });
  Z.say('ENTRY: 500 COINS SPENT OR PROMO CODE · GOLD LANE 2,000+', '#17181b', '#ffffff', 6, 0.45, 0, 3.6, -33.6, PI, { lit: true, px: 1024 });
  Z.finish();
  buildAmex(Z, ctx); buildVcarb(Z, ctx);
  buildSupportFun(root, ctx, ctx.extras);
  const spot = (() => { const [x, z] = Z.W(0, -37); return { x, z }; })();
  return {
    group: Z.group, spot,
    update(dt) {
      for (const t of turntables) t.rotation.y += dt * 0.3;
      if (spin && spin.v > 0.01) { spin.wheel.rotation.z += spin.v * dt; spin.v *= Math.pow(0.45, dt); }
      if (queue) {
        const c = queue.c, p = c.player && c.player.group ? c.player.group.position : null;
        queue.t -= dt;
        if (p && Math.hypot(p.x - queue.qx, p.z - queue.qz) > 9) { c.toast('🔵 You left the blue line. Press E at the blue lane to line up again.', 4500); queue = null; }
        else if (queue.t <= 0) { const [x, z] = queue.to; c.moveTo(x, PAD.y + 0.4, z); c.toast(queue.hello, 6000); queue = null; }
        else { for (const m of [45, 30, 15, 5]) if (queue.said > m && queue.t <= m) { queue.said = m; c.toast(`🔵 Blue line: ${m} seconds to go...`, 2500); } }
      }
    },
    // the gold board: which race weekend it is, and when the gold Blue Card car races next
    setWeekend(n) {
      if (!goldBoard) return;
      const gold = visaGoldWeekend(n), k = racesToGold(n), key = n + '|' + gold;
      if (key === goldBoard.last) return; goldBoard.last = key;
      const g = goldBoard.c.getContext('2d'), w = 1024, h = 240;
      g.fillStyle = '#1a1f71'; g.fillRect(0, 0, w, h); g.fillStyle = '#d4a62a'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
      g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = '800 40px "Segoe UI", Verdana, sans-serif'; g.fillText('GOLD VISA LIVERY · EVERY 10TH RACE WEEKEND', w / 2, 62);
      g.fillStyle = gold ? '#f2cf63' : '#9fc3ff'; g.font = '900 64px "Segoe UI", Verdana, sans-serif';
      g.fillText(gold ? 'RACING IN GOLD THIS WEEKEND!' : `NEXT GOLD RACE IN ${k} RACE${k === 1 ? '' : 'S'}`, w / 2, 145);
      g.fillStyle = '#ffffff'; g.font = '600 32px "Segoe UI", Verdana, sans-serif'; g.fillText(`THIS IS RACE WEEKEND ${Math.max(1, n)}`, w / 2, 205);
      goldBoard.t.needsUpdate = true;
    },
  };
}
