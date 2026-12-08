// cota-cooldowns.js — AMEX and Visa cooldown rooms at COTA
// Entry requires 500+ spent on that card. Gold (2000+ or promo bono) gets priority line and extras.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { extendShop } from './shop.js';
import { promoOn } from './loungepass.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const YAW = yawAlong();
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

// free items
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
// register as a prizes store so give works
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
  const parts = [];
  const put = (geo, color, a, n, yOff = 0, ry = 0) => {
    const [x, z] = A(a, n);
    parts.push({ geo, color, x, y: trackY(a) + yOff, z, ry: YAW + ry });
  };
  const signAt = (text, bg, fg, w, h, a, n, y, face = 0) => {
    const [x, z] = A(a, n);
    sign(group, text, bg, fg, w, h, x, trackY(a) + y, z, YAW + face, { lit: true });
  };
  const giveIf = (c, item, label) => {
    if (c.owns && c.owns(item.id)) { c.toast(`You already have the ${item.name}.`, 3000); return; }
    c.give(item.id);
    c.toast(label || `🎁 ${item.name} is in your backpack.`, 4500);
  };

  // ======================================================== AMEX COOLDOWN ROOM
  {
    const a = 720, n = -200;
    const y = trackY(a);
    // building shell
    put(B(28, 6, 16), 0x016fd0, a, n, 3);
    put(B(28.4, 0.3, 16.4), 0xffffff, a, n, 6);
    signAt('AMEX COOLDOWN ROOM', '#ffffff', '#016fd0', 16, 0.8, a, n + 8.2, 4.5);
    signAt('SPEND 500+ ON AMEX · GOLD PRIORITY', '#f7b600', '#016fd0', 12, 0.45, a, n + 8.2, 3.6);
    // regular line
    signAt('REGULAR LINE', '#ffffff', '#016fd0', 6, 0.4, a - 6, n + 10, 1.5);
    const [rx, rz] = A(a - 6, n + 9);
    ctx.amenities.push({ x: rx, z: rz, y, r: 1.8, kind: 'amex-entry', label: '🚪 Press E — enter AMEX Cooldown (regular)', use: (c) => {
      if (amexSpent() < 500) { c.toast('💳 You need to have spent 500 coins or more on your American Express card to enter.', 5000); return; }
      c.toast('✅ Welcome to the AMEX Cooldown Room. Complimentary items inside.', 4500);
      // teleport a bit inside
      const [ix, iz] = A(a, n + 2);
      if (c.teleport) c.teleport(ix, y + 0.5, iz);
    } });
    // gold line
    signAt('GOLD PRIORITY LINE', '#ffd700', '#016fd0', 6, 0.4, a + 6, n + 10, 1.5);
    const [gx, gz] = A(a + 6, n + 9);
    ctx.amenities.push({ x: gx, z: gz, y, r: 1.8, kind: 'amex-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold access requires 2,000+ spent on AMEX/Visa or the promo code “bono”.', 5000); return; }
      c.toast('⭐ Gold member priority access. Extra perks inside.', 4500);
      const [ix, iz] = A(a, n + 2);
      if (c.teleport) c.teleport(ix, y + 0.5, iz);
    } });
    // interior free items
    const [tx, tz] = A(a - 4, n - 2);
    ctx.amenities.push({ x: tx, z: tz, y: y + 0.3, r: 1.5, kind: 'amex-toy', label: '🏎️ Press E — free AMEX race car toy', use: (c) => {
      const rare = Math.random() < (isGold() ? 0.35 : 0.12);
      giveIf(c, rare ? COOLDOWN_ITEMS.amex.rareToy : COOLDOWN_ITEMS.amex.toy, rare ? '🎁 Rare AMEX race car toy!' : '🎁 Free AMEX race car toy.');
    } });
    const [trix, triz] = A(a + 4, n - 2);
    ctx.amenities.push({ x: trix, z: triz, y: y + 0.3, r: 1.5, kind: 'amex-trophy', label: '🏆 Press E — free mini trophy', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.amex.goldTrophy : COOLDOWN_ITEMS.amex.trophy);
    } });
    // food
    COOLDOWN_ITEMS.amex.food.forEach((f, i) => {
      const [fx, fz] = A(a - 2 + i * 4, n - 6);
      ctx.amenities.push({ x: fx, z: fz, y: y + 0.3, r: 1.2, kind: 'amex-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = A(a + 2, n - 6);
      ctx.amenities.push({ x: ex, z: ez, y: y + 0.3, r: 1.2, kind: 'amex-extra', label: '⭐ Press E — gold extra complimentary item', use: (c) => giveIf(c, COOLDOWN_ITEMS.amex.food[0], '⭐ Extra gold member complimentary item.') });
    }
    // photo area
    signAt('RACE DRIVER PICTURE AREA', '#ffffff', '#016fd0', 8, 0.4, a, n - 8, 1.8);
    const [phx, phz] = A(a, n - 9);
    ctx.amenities.push({ x: phx, z: phz, y, r: 2, kind: 'amex-photo', label: '📸 Press E — race driver photo', use: (c) => c.toast('📸 Smile with the race drivers! Photo in your backpack.', 4000) });
    // balcony
    put(B(12, 0.2, 6), 0x2b2d31, a, n + 12, 4.5);
    signAt('BALCONY', '#ffffff', '#016fd0', 6, 0.35, a, n + 14, 5.2);
    const [bx, bz] = A(a, n + 13);
    ctx.amenities.push({ x: bx, z: bz, y: y + 4.5, r: 2, kind: 'amex-balcony', label: '🌤️ Press E — step onto the balcony', use: (c) => {
      c.toast('🌤️ Great view from the AMEX balcony.', 3500);
      if (isGold()) c.toast('⭐ Gold exclusive photo spot available here.', 3000);
    } });
    if (isGold()) {
      const [gphx, gphz] = A(a + 3, n + 13);
      ctx.amenities.push({ x: gphx, z: gphz, y: y + 4.5, r: 1.5, kind: 'amex-gold-photo', label: '⭐ Press E — exclusive gold balcony photo', use: (c) => c.toast('⭐ Exclusive gold member photo on the balcony!', 4000) });
    }
    // Museum of F1 on bottom floor (simple displays)
    signAt('MUSEUM OF F1 · BOTTOM FLOOR', '#ffffff', '#016fd0', 10, 0.45, a - 10, n, 1.2);
    for (let k = 0; k < 4; k++) {
      put(B(1.5, 1.2, 0.1), 0x17181b, a - 10, n - 4 + k * 2.5, 1.5);
    }
  }

  // ======================================================== VISA COOLDOWN ROOM
  {
    const a = 780, n = -200;
    const y = trackY(a);
    put(B(26, 5.5, 14), 0x1a1f71, a, n, 2.75);
    put(B(26.4, 0.3, 14.4), 0xf7b600, a, n, 5.5);
    signAt('VISA COOLDOWN ROOM', '#ffffff', '#1a1f71', 14, 0.7, a, n + 7.2, 4.2);
    signAt('SPEND 500+ ON VISA · GOLD PRIORITY', '#f7b600', '#1a1f71', 11, 0.4, a, n + 7.2, 3.4);
    // lines
    signAt('REGULAR LINE', '#ffffff', '#1a1f71', 6, 0.4, a - 5, n + 9, 1.5);
    const [rx, rz] = A(a - 5, n + 8);
    ctx.amenities.push({ x: rx, z: rz, y, r: 1.8, kind: 'visa-entry', label: '🚪 Press E — enter Visa Cooldown (regular)', use: (c) => {
      if (visaSpent() < 500) { c.toast('💳 You need to have spent 500 Visa points (coins on your Visa card) to enter.', 5000); return; }
      c.toast('✅ Welcome to the Visa Cooldown Room.', 4500);
      const [ix, iz] = A(a, n + 1);
      if (c.teleport) c.teleport(ix, y + 0.5, iz);
    } });
    signAt('GOLD PRIORITY LINE', '#ffd700', '#1a1f71', 6, 0.4, a + 5, n + 9, 1.5);
    const [gx, gz] = A(a + 5, n + 8);
    ctx.amenities.push({ x: gx, z: gz, y, r: 1.8, kind: 'visa-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold access requires 2,000+ spent or the promo code “bono”.', 5000); return; }
      c.toast('⭐ Gold member priority access.', 4500);
      const [ix, iz] = A(a, n + 1);
      if (c.teleport) c.teleport(ix, y + 0.5, iz);
    } });
    // free tote
    const [ttx, ttz] = A(a - 3, n - 1);
    ctx.amenities.push({ x: ttx, z: ttz, y: y + 0.3, r: 1.5, kind: 'visa-tote', label: '👜 Press E — free Visa tote bag', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.visa.goldTote : COOLDOWN_ITEMS.visa.tote);
    } });
    // helmet or card choice for gold
    const [hx, hz] = A(a + 3, n - 1);
    ctx.amenities.push({ x: hx, z: hz, y: y + 0.3, r: 1.5, kind: 'visa-helmet', label: '⛑️ Press E — special Liam Lawson helmet', use: (c) => {
      if (!isGold() && c.owns && c.owns(COOLDOWN_ITEMS.visa.helmet.id)) { c.toast('Gold members can choose freely; others have a limit.', 4000); return; }
      giveIf(c, COOLDOWN_ITEMS.visa.helmet);
    } });
    const [cx, cz] = A(a, n - 3);
    ctx.amenities.push({ x: cx, z: cz, y: y + 0.3, r: 1.5, kind: 'visa-card', label: '🃏 Press E — mini VCarb logo card or poster', use: (c) => {
      const item = isGold() || Math.random() < 0.5 ? COOLDOWN_ITEMS.visa.card : COOLDOWN_ITEMS.visa.poster;
      const rare = Math.random() < (isGold() ? 0.4 : 0.1);
      giveIf(c, rare ? COOLDOWN_ITEMS.visa.rarePoster : item);
    } });
    // food
    COOLDOWN_ITEMS.visa.food.forEach((f, i) => {
      const [fx, fz] = A(a - 2 + i * 4, n - 5);
      ctx.amenities.push({ x: fx, z: fz, y: y + 0.3, r: 1.2, kind: 'visa-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = A(a + 1, n - 5);
      ctx.amenities.push({ x: ex, z: ez, y: y + 0.3, r: 1.2, kind: 'visa-extra', label: '⭐ Press E — gold extra item', use: (c) => giveIf(c, COOLDOWN_ITEMS.visa.food[1], '⭐ Extra gold complimentary item.') });
    }
    // History of VCarb exhibit
    signAt('HISTORY OF VCARB EXHIBIT', '#ffffff', '#1a1f71', 10, 0.45, a - 8, n, 1.5);
    for (let k = 0; k < 3; k++) {
      put(B(2, 1.5, 0.1), 0x1634cb, a - 8, n - 3 + k * 3, 1.8);
    }
    const [exh, ez] = A(a - 8, n - 6);
    ctx.amenities.push({ x: exh, z: ez, y, r: 2, kind: 'vcab-exhibit', label: '📖 Press E — History of VCarb', use: (c) => c.toast('📖 History of VCarb: from Toro Rosso to Visa Cash App Racing Bulls. Special helmet and merch available.', 5500) });
    if (isGold()) {
      const [gphx, gphz] = A(a - 8, n - 8);
      ctx.amenities.push({ x: gphx, z: gphz, y, r: 1.5, kind: 'visa-gold-photo', label: '⭐ Press E — exclusive gold photo by VCarb history', use: (c) => c.toast('⭐ Exclusive gold photo next to the VCarb history display!', 4000) });
    }
    // VCarb merch display
    signAt('VCARB MERCH', '#f7b600', '#1a1f71', 6, 0.35, a + 6, n - 2, 1.8);
  }

  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  return { group };
}
