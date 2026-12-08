// cota-cooldowns.js — AMEX and Visa cooldown rooms at COTA (quality pass)
// Entry requires 500+ spent on that card. Gold (2000+ or promo bono) gets priority line and extras.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { extendShop } from './shop.js';
import { promoOn } from './loungepass.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const YAW = yawAlong();
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

// free items (registered so give/owns works)
const COOLDOWN_ITEMS = {
  amex: {
    toy: it('Free AMEX Race Car Toy', '🏎️', 0, 'car', 0x016fd0, 0xffffff, { sub: 'Complimentary from the AMEX Cooldown Room' }),
    trophy: it('Free Mini Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0x016fd0, { sub: 'Complimentary from the AMEX Cooldown Room' }),
    goldTrophy: it('Gold-Tier Mini Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0xffd700, { sub: 'Gold member exclusive · AMEX Cooldown Room' }),
    rareToy: it('Rare AMEX Race Car Toy', '🏎️', 0, 'car', 0xffd700, 0x016fd0, { sub: 'Rarer version · AMEX Cooldown Room' }),
    food: [it('Complimentary Lemonade', '🍋', 0, 'cup', 0xf2e94e), it('Complimentary Sandwich', '🥪', 0, 'box', 0xf2efe6)],
  },
  visa: {
    tote: it('Free Visa Tote Bag', '👜', 0, 'bag', 0x1a1f71, 0xf7b600, { sub: 'Complimentary from the Visa Cooldown Room' }),
    goldTote: it('Upgraded VCarb Tote Bag', '👜', 0, 'bag', 0x1634cb, 0xf7b600, { sub: 'Gold member exclusive · Visa Cooldown Room' }),
    helmet: it('Special Liam Lawson Helmet', '⛑️', 0, 'helmet', 0x1634cb, 0xf7b600, { sub: 'VCarb special · Visa Cooldown Room' }),
    card: it('Mini VCarb Logo Trading Card', '🃏', 0, 'card', 0x1634cb, 0xf7b600, { sub: 'VCarb mini card · Visa Cooldown Room' }),
    poster: it('VCarb History Poster', '🖼️', 0, 'poster', 0x1634cb, 0xf7b600, { sub: 'From the History of VCarb exhibit' }),
    rarePoster: it('Rare VCarb Poster', '🖼️', 0, 'poster', 0xffd700, 0x1634cb, { sub: 'Rarer version · Visa Cooldown Room' }),
    food: [it('Complimentary Cola', '🥤', 0, 'can', 0xb8121c), it('Complimentary Chips', '🥔', 0, 'bag', 0xf2c12e)],
  }
};
extendShop({ stores: [{ id: 'cota_cooldown_prizes', name: 'COOLDOWN', col: 0x17181b, fg: '#ffffff', items: [
  ...Object.values(COOLDOWN_ITEMS.amex).flat(),
  ...Object.values(COOLDOWN_ITEMS.visa).flat(),
] }] });

function spent(key) {
  try { return +(localStorage.getItem(key) || 0); } catch (e) { return 0; }
}
export function amexSpent() { return spent('tcnm_amex_spent'); }
export function visaSpent() { return spent('tcnm_visa_spent'); }
export function isGold() { return amexSpent() >= 2000 || visaSpent() >= 2000 || promoOn(); }

export function buildCotaCooldowns(root, ctx) {
  const group = new THREE.Group();
  root.add(group);
  const parts = [], lights = [];
  const put = (geo, color, a, n, yOff = 0, ry = 0) => {
    const [x, z] = A(a, n);
    parts.push({ geo, color, x, y: trackY(a) + yOff, z, ry: YAW + ry });
  };
  const signAt = (text, bg, fg, w, h, a, n, y, face = 0) => {
    const [x, z] = A(a, n);
    sign(group, text, bg, fg, w, h, x, trackY(a) + y, z, YAW + face, { lit: true, px: 1024 });
  };
  const block = (a, n, hn, ha, top, bot = 0) => {
    const [x, z] = A(a, n);
    addBlocker(x, z, YAW, hn, ha, trackY(a) + top, trackY(a) + bot);
  };
  const walk = (a, n, ha, hn, y = 0.05) => {
    const [x, z] = A(a, n);
    addWalkable(x, z, YAW, ha, hn, trackY(a) + y);
  };
  const giveIf = (c, item, label) => {
    if (c.owns && c.owns(item.id)) { c.toast(`You already have the ${item.name}.`, 3000); return; }
    c.give(item.id);
    c.toast(label || `🎁 ${item.name} is in your backpack.`, 4500);
  };

  // helper for queue stanchions
  const stanchions = (a, n, count = 4, spacing = 1.2) => {
    for (let i = 0; i < count; i++) {
      put(CY(0.04, 1.0, 8), 0xc0c0c0, a, n + i * spacing, 0.5);
      put(CY(0.08, 0.04, 8), 0xd9b13b, a, n + i * spacing, 1.0);
    }
  };

  // ======================================================== AMEX COOLDOWN ROOM (quality)
  {
    const a = 720, n = -200;
    const y = trackY(a);
    // floor + walls with door openings
    walk(a, n, 14, 8, 0.05);
    put(B(28, 0.1, 16), 0xe8eef5, a, n, 0.05); // light floor
    // walls
    put(B(28, 5.5, 0.3), 0x016fd0, a, n + 8, 2.75); // front
    put(B(28, 5.5, 0.3), 0x016fd0, a, n - 8, 2.75); // back
    put(B(0.3, 5.5, 16), 0x016fd0, a - 14, n, 2.75); // left
    put(B(0.3, 5.5, 16), 0x016fd0, a + 14, n, 2.75); // right
    // door openings (gaps already by not blocking full)
    block(a, n + 8, 0.2, 10, 5.5); // front wall blockers leaving center open
    block(a - 6, n + 8, 0.2, 3, 5.5);
    block(a + 6, n + 8, 0.2, 3, 5.5);
    put(B(28.2, 0.25, 16.2), 0xffffff, a, n, 5.6); // roof trim
    signAt('AMEX COOLDOWN ROOM', '#ffffff', '#016fd0', 16, 0.9, a, n + 8.3, 4.8);
    signAt('500+ SPENT ON AMEX · GOLD PRIORITY LINE', '#f7b600', '#016fd0', 14, 0.5, a, n + 8.3, 3.8);

    // queue lines with stanchions
    stanchions(a - 7, n + 9.5, 5, 1.1);
    signAt('REGULAR LINE', '#ffffff', '#016fd0', 5, 0.4, a - 7, n + 10.5, 1.6);
    const [rx, rz] = A(a - 7, n + 9);
    ctx.amenities.push({ x: rx, z: rz, y, r: 1.6, kind: 'amex-entry', label: '🚪 Press E — enter AMEX Cooldown (regular line)', use: (c) => {
      if (amexSpent() < 500) { c.toast('💳 Spend 500 coins or more on your American Express card to enter the cooldown room.', 5000); return; }
      c.toast('✅ Welcome to the AMEX Cooldown Room. Enjoy the complimentary items and the Museum of F1.', 5000);
    } });
    stanchions(a + 7, n + 9.5, 3, 1.1);
    signAt('GOLD PRIORITY', '#ffd700', '#016fd0', 5, 0.4, a + 7, n + 10.5, 1.6);
    const [gx, gz] = A(a + 7, n + 9);
    ctx.amenities.push({ x: gx, z: gz, y, r: 1.6, kind: 'amex-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold members (2,000+ spent or promo “bono”) use the shorter priority line.', 5000); return; }
      c.toast('⭐ Gold member access. Extra complimentary item and exclusive photo spot available.', 4500);
    } });

    // interior: couches, tables, pedestals
    put(B(2.2, 0.45, 0.8), 0x2b2d31, a - 6, n - 2, 0.25); // couch
    put(B(2.2, 0.45, 0.8), 0x2b2d31, a + 6, n - 2, 0.25);
    put(B(1.4, 0.05, 0.8), 0x8b6914, a, n - 4, 0.5); // coffee table
    // pedestals for free items
    put(CY(0.35, 0.8, 16), 0x016fd0, a - 4, n - 1, 0.4);
    put(CY(0.35, 0.8, 16), 0x016fd0, a + 4, n - 1, 0.4);
    put(B(0.6, 0.1, 0.6), 0xffffff, a - 4, n - 1, 0.85);
    put(B(0.6, 0.1, 0.6), 0xffffff, a + 4, n - 1, 0.85);

    const [tx, tz] = A(a - 4, n - 1);
    ctx.amenities.push({ x: tx, z: tz, y: y + 0.4, r: 1.4, kind: 'amex-toy', label: '🏎️ Press E — free AMEX race car toy', use: (c) => {
      const rare = Math.random() < (isGold() ? 0.4 : 0.15);
      giveIf(c, rare ? COOLDOWN_ITEMS.amex.rareToy : COOLDOWN_ITEMS.amex.toy, rare ? '🎁 Rare gold-accent AMEX race car toy!' : '🎁 Free AMEX race car toy.');
    } });
    const [trix, triz] = A(a + 4, n - 1);
    ctx.amenities.push({ x: trix, z: triz, y: y + 0.4, r: 1.4, kind: 'amex-trophy', label: '🏆 Press E — free mini trophy', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.amex.goldTrophy : COOLDOWN_ITEMS.amex.trophy);
    } });

    // food counter
    put(B(4, 1.0, 0.8), 0x016fd0, a, n - 6, 0.5);
    COOLDOWN_ITEMS.amex.food.forEach((f, i) => {
      const [fx, fz] = A(a - 1.2 + i * 2.4, n - 6);
      ctx.amenities.push({ x: fx, z: fz, y: y + 0.5, r: 1.1, kind: 'amex-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = A(a + 2.5, n - 6);
      ctx.amenities.push({ x: ex, z: ez, y: y + 0.5, r: 1.1, kind: 'amex-extra', label: '⭐ Press E — gold extra complimentary', use: (c) => giveIf(c, COOLDOWN_ITEMS.amex.food[0], '⭐ Extra gold member complimentary item.') });
    }

    // photo area with backdrop
    put(B(4, 2.2, 0.15), 0x17181b, a, n - 7.5, 1.2);
    signAt('RACE DRIVER PICTURE AREA', '#ffffff', '#016fd0', 6, 0.4, a, n - 7.2, 2.4);
    const [phx, phz] = A(a, n - 8.5);
    ctx.amenities.push({ x: phx, z: phz, y, r: 1.8, kind: 'amex-photo', label: '📸 Press E — race driver photo', use: (c) => c.toast('📸 Perfect shot with the drivers. Photo saved to your backpack.', 4000) });

    // balcony with railings
    walk(a, n + 12, 6, 3, 4.5);
    put(B(12, 0.15, 6), 0x2b2d31, a, n + 12, 4.5);
    // railings
    put(B(12, 0.9, 0.08), 0xc0c0c0, a, n + 15, 4.95);
    put(B(0.08, 0.9, 6), 0xc0c0c0, a - 6, n + 12, 4.95);
    put(B(0.08, 0.9, 6), 0xc0c0c0, a + 6, n + 12, 4.95);
    signAt('BALCONY VIEW', '#ffffff', '#016fd0', 6, 0.4, a, n + 14.5, 5.4);
    const [bx, bz] = A(a, n + 13);
    ctx.amenities.push({ x: bx, z: bz, y: y + 4.5, r: 2, kind: 'amex-balcony', label: '🌤️ Press E — balcony', use: (c) => c.toast('🌤️ Panoramic view of the circuit from the AMEX balcony.', 3500) });
    if (isGold()) {
      const [gphx, gphz] = A(a + 2.5, n + 13.5);
      ctx.amenities.push({ x: gphx, z: gphz, y: y + 4.5, r: 1.4, kind: 'amex-gold-photo', label: '⭐ Press E — exclusive gold balcony photo', use: (c) => c.toast('⭐ Exclusive gold member photo on the balcony!', 4000) });
    }

    // Museum of F1 (bottom floor displays)
    signAt('MUSEUM OF F1', '#ffffff', '#016fd0', 8, 0.5, a - 10, n + 2, 2.2);
    for (let k = 0; k < 4; k++) {
      const ma = a - 10, mn = n - 2 + k * 2.2;
      put(B(1.8, 1.6, 0.12), 0x17181b, ma, mn, 1.2);
      put(B(1.6, 0.08, 0.08), 0xd9b13b, ma, mn, 1.9); // frame
      signAt(['SENNA 1988', 'SCHUMACHER 2004', 'HAMILTON 2020', 'VERSTAPPEN 2023'][k], '#ffffff', '#016fd0', 1.6, 0.25, ma, mn + 0.1, 1.0);
    }
    lights.push({ geo: B(0.1, 0.05, 8), color: 0xfff6e0, a: a - 10, n, y: 2.8 });
  }

  // ======================================================== VISA COOLDOWN ROOM (quality)
  {
    const a = 780, n = -200;
    const y = trackY(a);
    walk(a, n, 13, 7, 0.05);
    put(B(26, 0.1, 14), 0xf0f4ff, a, n, 0.05);
    put(B(26, 5.2, 0.3), 0x1a1f71, a, n + 7, 2.6);
    put(B(26, 5.2, 0.3), 0x1a1f71, a, n - 7, 2.6);
    put(B(0.3, 5.2, 14), 0x1a1f71, a - 13, n, 2.6);
    put(B(0.3, 5.2, 14), 0x1a1f71, a + 13, n, 2.6);
    put(B(26.2, 0.25, 14.2), 0xf7b600, a, n, 5.3);
    signAt('VISA COOLDOWN ROOM', '#ffffff', '#1a1f71', 14, 0.8, a, n + 7.3, 4.5);
    signAt('500+ VISA POINTS · GOLD PRIORITY', '#f7b600', '#1a1f71', 12, 0.45, a, n + 7.3, 3.6);

    stanchions(a - 6, n + 8.5, 5, 1.1);
    signAt('REGULAR LINE', '#ffffff', '#1a1f71', 5, 0.4, a - 6, n + 9.5, 1.6);
    const [rx, rz] = A(a - 6, n + 8);
    ctx.amenities.push({ x: rx, z: rz, y, r: 1.6, kind: 'visa-entry', label: '🚪 Press E — enter Visa Cooldown (regular)', use: (c) => {
      if (visaSpent() < 500) { c.toast('💳 Spend 500 coins or more on your Visa card to enter.', 5000); return; }
      c.toast('✅ Welcome to the Visa Cooldown Room and the History of VCarb exhibit.', 5000);
    } });
    stanchions(a + 6, n + 8.5, 3, 1.1);
    signAt('GOLD PRIORITY', '#ffd700', '#1a1f71', 5, 0.4, a + 6, n + 9.5, 1.6);
    const [gx, gz] = A(a + 6, n + 8);
    ctx.amenities.push({ x: gx, z: gz, y, r: 1.6, kind: 'visa-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold members (2,000+ or promo “bono”) use the priority line.', 5000); return; }
      c.toast('⭐ Gold member access. Upgraded tote and free choice of helmet or card.', 4500);
    } });

    // interior details
    put(B(2, 0.4, 0.7), 0x1634cb, a - 5, n - 1.5, 0.2);
    put(B(2, 0.4, 0.7), 0x1634cb, a + 5, n - 1.5, 0.2);
    put(CY(0.3, 0.7, 16), 0x1a1f71, a - 3, n - 0.5, 0.35);
    put(CY(0.3, 0.7, 16), 0x1a1f71, a + 3, n - 0.5, 0.35);

    const [ttx, ttz] = A(a - 3, n - 0.5);
    ctx.amenities.push({ x: ttx, z: ttz, y: y + 0.4, r: 1.4, kind: 'visa-tote', label: '👜 Press E — free Visa tote bag', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.visa.goldTote : COOLDOWN_ITEMS.visa.tote);
    } });
    const [hx, hz] = A(a + 3, n - 0.5);
    ctx.amenities.push({ x: hx, z: hz, y: y + 0.4, r: 1.4, kind: 'visa-helmet', label: '⛑️ Press E — special Liam Lawson helmet', use: (c) => {
      giveIf(c, COOLDOWN_ITEMS.visa.helmet);
    } });
    const [cx, cz] = A(a, n - 2.5);
    ctx.amenities.push({ x: cx, z: cz, y: y + 0.4, r: 1.4, kind: 'visa-card', label: '🃏 Press E — VCarb card or poster', use: (c) => {
      const item = Math.random() < 0.6 ? COOLDOWN_ITEMS.visa.card : COOLDOWN_ITEMS.visa.poster;
      const rare = Math.random() < (isGold() ? 0.45 : 0.12);
      giveIf(c, rare ? COOLDOWN_ITEMS.visa.rarePoster : item, rare ? '🎁 Rare VCarb poster!' : undefined);
    } });

    put(B(4, 0.9, 0.7), 0x1a1f71, a, n - 5, 0.45);
    COOLDOWN_ITEMS.visa.food.forEach((f, i) => {
      const [fx, fz] = A(a - 1.2 + i * 2.4, n - 5);
      ctx.amenities.push({ x: fx, z: fz, y: y + 0.5, r: 1.1, kind: 'visa-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = A(a + 2.2, n - 5);
      ctx.amenities.push({ x: ex, z: ez, y: y + 0.5, r: 1.1, kind: 'visa-extra', label: '⭐ Press E — gold extra complimentary', use: (c) => giveIf(c, COOLDOWN_ITEMS.visa.food[1], '⭐ Extra gold member item.') });
    }

    // History of VCarb exhibit — better panels
    signAt('HISTORY OF VCARB', '#ffffff', '#1a1f71', 10, 0.5, a - 9, n + 1, 2.3);
    const history = ['TORO ROSSO 2006', 'ALPHA TAURI 2020', 'VISA CASH APP RB 2024', 'LIAM LAWSON'];
    for (let k = 0; k < 4; k++) {
      const ma = a - 9, mn = n - 2 + k * 2;
      put(B(2.2, 1.8, 0.12), 0x0a0f40, ma, mn, 1.3);
      put(B(2, 0.06, 0.06), 0xf7b600, ma, mn, 2.1);
      signAt(history[k], '#f7b600', '#1a1f71', 1.8, 0.28, ma, mn + 0.1, 1.1);
    }
    const [exh, ez] = A(a - 9, n - 5);
    ctx.amenities.push({ x: exh, z: ez, y, r: 2, kind: 'vcab-exhibit', label: '📖 Press E — History of VCarb', use: (c) => c.toast('📖 From Toro Rosso to Visa Cash App Racing Bulls. Special Lawson helmet and merch on display.', 5500) });
    if (isGold()) {
      const [gphx, gphz] = A(a - 9, n - 7);
      ctx.amenities.push({ x: gphx, z: gphz, y, r: 1.5, kind: 'visa-gold-photo', label: '⭐ Press E — exclusive gold photo by VCarb history', use: (c) => c.toast('⭐ Exclusive gold photo next to the VCarb history display!', 4000) });
    }

    // VCarb merch wall
    signAt('VCARB MERCHANDISE', '#f7b600', '#1a1f71', 7, 0.4, a + 8, n - 1, 2.0);
    put(B(3, 2, 0.1), 0x1634cb, a + 8, n - 2, 1.2);
  }

  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  if (lights.length) {
    const lm = new THREE.Mesh(mergeParts(lights.map(l => ({ ...l, geo: l.geo, color: l.color, x: A(l.a, l.n)[0], y: trackY(l.a) + l.y, z: A(l.a, l.n)[1] }))), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    group.add(lm);
  }
  return { group };
}
