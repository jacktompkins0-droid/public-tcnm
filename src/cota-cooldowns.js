// cota-cooldowns.js — AMEX and Blue Card cooldown rooms at TX Speedway
// Built with the same site/shell quality as the fan zone stores so they match the rest of the game.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { extendShop } from './shop.js';
import { promoOn } from './loungepass.js';
import { site, shell, person, SKIN } from './cotafans.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();
const FLOOR = 0.3;
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

const COOLDOWN_ITEMS = {
  amex: {
    toy: it('Free AMEX Race Car Toy', '🏎️', 0, 'car', 0x016fd0, 0xffffff, { sub: 'Complimentary from the AMEX Cooldown Room' }),
    trophy: it('Free Mini Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0x016fd0, { sub: 'Complimentary from the AMEX Cooldown Room' }),
    goldTrophy: it('Gold-Tier Mini Trophy', '🏆', 0, 'trophy', 0xd9b13b, 0xffd700, { sub: 'Gold member exclusive · AMEX Cooldown Room' }),
    rareToy: it('Rare AMEX Race Car Toy', '🏎️', 0, 'car', 0xffd700, 0x016fd0, { sub: 'Rarer version · AMEX Cooldown Room' }),
    food: [it('Complimentary Lemonade', '🍋', 0, 'cup', 0xf2e94e), it('Complimentary Sandwich', '🥪', 0, 'box', 0xf2efe6)],
  },
  visa: {
    tote: it('Free Blue Card Tote Bag', '👜', 0, 'bag', 0x1a1f71, 0xf7b600, { sub: 'Complimentary from the Blue Card Cooldown Room' }),
    goldTote: it('Upgraded VCarb Tote Bag', '👜', 0, 'bag', 0x1634cb, 0xf7b600, { sub: 'Gold member exclusive · Blue Card Cooldown Room' }),
    helmet: it('Special Liam Young Driver Helmet', '⛑️', 0, 'helmet', 0x1634cb, 0xf7b600, { sub: 'VCarb special · Blue Card Cooldown Room' }),
    card: it('Mini VCarb Logo Trading Card', '🃏', 0, 'card', 0x1634cb, 0xf7b600, { sub: 'VCarb mini card · Blue Card Cooldown Room' }),
    poster: it('VCarb History Poster', '🖼️', 0, 'poster', 0x1634cb, 0xf7b600, { sub: 'From the History of VCarb exhibit' }),
    rarePoster: it('Rare VCarb Poster', '🖼️', 0, 'poster', 0xffd700, 0x1634cb, { sub: 'Rarer version · Blue Card Cooldown Room' }),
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

  const giveIf = (c, item, label) => {
    if (c.owns && c.owns(item.id)) { c.toast(`You already have the ${item.name}.`, 3000); return; }
    c.give(item.id);
    c.toast(label || `🎁 ${item.name} is in your backpack.`, 4500);
  };

  // ======================================================== AMEX COOLDOWN ROOM
  {
    const a = 720, nFront = -192;
    const S = site(root, a, nFront, 1);
    shell(S, { w: 22, d: 16, h: 5.2, wall: 0x016fd0, trim: 0xffffff, name: 'AMEX COOLDOWN', bg: '#016fd0', fg: '#ffffff', floor: 0xe8eef5, door: 6 });
    sign(S.group, '500+ ON AMEX · GOLD PRIORITY LINE', '#f7b600', '#016fd0', 12, 0.45, -0.5, FLOOR + 4.3, 0, -Math.PI / 2, { lit: true, px: 2048 });

    // queue stanchions outside
    for (let i = 0; i < 4; i++) {
      S.box(0.08, 1.05, 0.08, 0xc0c0c0, -1.2, FLOOR + 0.5, -4 + i * 1.3);
      S.box(0.16, 0.06, 0.16, 0xd9b13b, -1.2, FLOOR + 1.05, -4 + i * 1.3);
    }
    const [rx, rz] = S.W(-1.2, -3.5);
    ctx.amenities.push({ x: rx, z: rz, y: S.gy, r: 1.5, kind: 'amex-entry', label: '🚪 Press E — enter AMEX Cooldown (regular)', use: (c) => {
      if (amexSpent() < 500) { c.toast('💳 Spend 500 coins or more on your Green Card card to enter.', 5000); return; }
      c.toast('✅ Welcome to the AMEX Cooldown Room. Complimentary items and the Museum of F1 inside.', 5000);
    } });
    for (let i = 0; i < 2; i++) {
      S.box(0.08, 1.05, 0.08, 0xc0c0c0, -1.2, FLOOR + 0.5, 4 + i * 1.3);
      S.box(0.16, 0.06, 0.16, 0xd9b13b, -1.2, FLOOR + 1.05, 4 + i * 1.3);
    }
    const [gx, gz] = S.W(-1.2, 4.5);
    ctx.amenities.push({ x: gx, z: gz, y: S.gy, r: 1.5, kind: 'amex-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold members (2,000+ spent or promo “bono”) use the shorter line.', 5000); return; }
      c.toast('⭐ Gold member access. Extra item and exclusive balcony photo available.', 4500);
    } });

    // interior furniture
    S.box(2.4, 0.4, 0.9, 0x2b2d31, 6, FLOOR + 0.2, -5);
    S.box(2.4, 0.4, 0.9, 0x2b2d31, 6, FLOOR + 0.2, 5);
    S.box(1.6, 0.06, 0.9, 0x8b6914, 7, FLOOR + 0.45, 0);
    // pedestals
    S.box(0.5, 0.7, 0.5, 0x016fd0, 8, FLOOR + 0.35, -3);
    S.box(0.5, 0.7, 0.5, 0x016fd0, 8, FLOOR + 0.35, 3);
    S.box(0.6, 0.08, 0.6, 0xffffff, 8, FLOOR + 0.74, -3);
    S.box(0.6, 0.08, 0.6, 0xffffff, 8, FLOOR + 0.74, 3);

    const [tx, tz] = S.W(8, -3);
    ctx.amenities.push({ x: tx, z: tz, y: S.gy + FLOOR, r: 1.3, kind: 'amex-toy', label: '🏎️ Press E — free AMEX race car toy', use: (c) => {
      const rare = Math.random() < (isGold() ? 0.4 : 0.15);
      giveIf(c, rare ? COOLDOWN_ITEMS.amex.rareToy : COOLDOWN_ITEMS.amex.toy, rare ? '🎁 Rare gold-accent AMEX race car toy!' : '🎁 Free AMEX race car toy.');
    } });
    const [trix, triz] = S.W(8, 3);
    ctx.amenities.push({ x: trix, z: triz, y: S.gy + FLOOR, r: 1.3, kind: 'amex-trophy', label: '🏆 Press E — free mini trophy', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.amex.goldTrophy : COOLDOWN_ITEMS.amex.trophy);
    } });

    // food counter
    S.box(3.5, 1.0, 0.7, 0x016fd0, 10, FLOOR + 0.5, 0);
    COOLDOWN_ITEMS.amex.food.forEach((f, i) => {
      const [fx, fz] = S.W(10, -1.2 + i * 2.4);
      ctx.amenities.push({ x: fx, z: fz, y: S.gy + FLOOR, r: 1.1, kind: 'amex-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = S.W(10, 2.8);
      ctx.amenities.push({ x: ex, z: ez, y: S.gy + FLOOR, r: 1.1, kind: 'amex-extra', label: '⭐ Press E — gold extra complimentary', use: (c) => giveIf(c, COOLDOWN_ITEMS.amex.food[0], '⭐ Extra gold member complimentary item.') });
    }

    // photo area
    S.box(3.5, 2.0, 0.12, 0x17181b, 12, FLOOR + 1.1, -6);
    sign(S.group, 'RACE DRIVER PICTURE AREA', '#ffffff', '#016fd0', 5, 0.4, 11.8, FLOOR + 2.2, -6, 0, { lit: true });
    const [phx, phz] = S.W(11, -6.5);
    ctx.amenities.push({ x: phx, z: phz, y: S.gy, r: 1.6, kind: 'amex-photo', label: '📸 Press E — race driver photo', use: (c) => c.toast('📸 Perfect shot with the drivers. Photo saved to your backpack.', 4000) });

    // balcony (upper level) with seating
    S.walk(4, 9, 5, 2.5, FLOOR + 3.8);
    S.box(10, 0.12, 5, 0x2b2d31, 4, FLOOR + 3.8, 9);
    S.box(10, 0.9, 0.08, 0xc0c0c0, 4, FLOOR + 4.25, 11.5);
    S.box(0.08, 0.9, 5, 0xc0c0c0, -1, FLOOR + 4.25, 9);
    S.box(0.08, 0.9, 5, 0xc0c0c0, 9, FLOOR + 4.25, 9);
    // balcony chairs and table
    S.box(0.6, 0.45, 0.6, 0x2b2d31, 2, FLOOR + 4.0, 8.5);
    S.box(0.6, 0.45, 0.6, 0x2b2d31, 6, FLOOR + 4.0, 8.5);
    S.box(1.2, 0.06, 0.6, 0x8b6914, 4, FLOOR + 4.25, 8.5);
    sign(S.group, 'BALCONY LOUNGE', '#ffffff', '#016fd0', 6, 0.4, 4, FLOOR + 4.7, 10.8, 0, { lit: true });
    const [bx, bz] = S.W(4, 9.5);
    ctx.amenities.push({ x: bx, z: bz, y: S.gy + FLOOR + 3.8, r: 1.8, kind: 'amex-balcony', label: '🌤️ Press E — balcony lounge', use: (c) => c.toast('🌤️ Relax on the AMEX balcony with a view of the whole circuit.', 3500) });
    if (isGold()) {
      const [gphx, gphz] = S.W(6.5, 10.2);
      ctx.amenities.push({ x: gphx, z: gphz, y: S.gy + FLOOR + 3.8, r: 1.3, kind: 'amex-gold-photo', label: '⭐ Press E — exclusive gold balcony photo', use: (c) => c.toast('⭐ Exclusive gold member photo on the balcony lounge!', 4000) });
    }

    // Museum of F1 — richer panels + small trophy stands
    sign(S.group, 'MUSEUM OF F1', '#ffffff', '#016fd0', 8, 0.5, 3, FLOOR + 2.6, -8, 0, { lit: true });
    const legends = ['SENNA · 1988 MP4/4', 'SCHUMACHER · 2004 F2004', 'HAMILTON · 2020 W11', 'VERSTAPPEN · 2023 RB19'];
    legends.forEach((txt, k) => {
      const z = -6.2 + k * 2.1;
      S.box(1.8, 1.6, 0.12, 0x17181b, 2.4, FLOOR + 1.4, z);
      S.box(1.7, 0.06, 0.06, 0xd9b13b, 2.4, FLOOR + 2.15, z);
      S.box(1.7, 0.06, 0.06, 0xd9b13b, 2.4, FLOOR + 0.65, z);
      sign(S.group, txt, '#ffffff', '#016fd0', 1.6, 0.24, 2.3, FLOOR + 0.95, z, 0, { lit: true, px: 512 });
      // small trophy next to each panel
      S.box(0.25, 0.4, 0.25, 0xd9b13b, 3.6, FLOOR + 0.3, z);
      S.box(0.15, 0.15, 0.15, 0xffffff, 3.6, FLOOR + 0.55, z);
    });

    // staff — more of them, branded
    person(S, { shirt: 0x016fd0, pants: 0x17181b, skin: SKIN[0], hair: 0x2a1d14 }, 4.5, -6.5, Math.PI, 0.64);
    person(S, { shirt: 0xffffff, pants: 0x016fd0, skin: SKIN[1], hair: 0x1a1a1e }, 8.5, 5.5, 0, 0.64);
    person(S, { shirt: 0x016fd0, pants: 0x2b2d31, skin: SKIN[2], hair: 0x3a2a1c }, 6, 0, Math.PI / 2, 0.64);
    person(S, { shirt: 0xf2c12e, pants: 0x016fd0, skin: SKIN[0], hair: 0xc9a35a }, 10, -3, -Math.PI / 2, 0.64);

    S.finish();
  }

  // ======================================================== VISA COOLDOWN ROOM
  {
    const a = 780, nFront = -192;
    const S = site(root, a, nFront, 1);
    shell(S, { w: 20, d: 15, h: 5.0, wall: 0x1a1f71, trim: 0xf7b600, name: 'VISA COOLDOWN', bg: '#1a1f71', fg: '#ffffff', floor: 0xf0f4ff, door: 5.5 });
    sign(S.group, '500+ ON VISA · GOLD PRIORITY LINE', '#f7b600', '#1a1f71', 11, 0.4, -0.5, FLOOR + 4.1, 0, -Math.PI / 2, { lit: true, px: 2048 });

    // queues
    for (let i = 0; i < 4; i++) {
      S.box(0.08, 1.05, 0.08, 0xc0c0c0, -1.2, FLOOR + 0.5, -3.5 + i * 1.2);
      S.box(0.16, 0.06, 0.16, 0xd9b13b, -1.2, FLOOR + 1.05, -3.5 + i * 1.2);
    }
    const [rx, rz] = S.W(-1.2, -3);
    ctx.amenities.push({ x: rx, z: rz, y: S.gy, r: 1.5, kind: 'visa-entry', label: '🚪 Press E — enter Blue Card Cooldown (regular)', use: (c) => {
      if (visaSpent() < 500) { c.toast('💳 Spend 500 coins or more on your Blue Card card to enter.', 5000); return; }
      c.toast('✅ Welcome to the Blue Card Cooldown Room and the History of VCarb exhibit.', 5000);
    } });
    for (let i = 0; i < 2; i++) {
      S.box(0.08, 1.05, 0.08, 0xc0c0c0, -1.2, FLOOR + 0.5, 3.5 + i * 1.2);
      S.box(0.16, 0.06, 0.16, 0xd9b13b, -1.2, FLOOR + 1.05, 3.5 + i * 1.2);
    }
    const [gx, gz] = S.W(-1.2, 4);
    ctx.amenities.push({ x: gx, z: gz, y: S.gy, r: 1.5, kind: 'visa-gold', label: '⭐ Press E — gold priority entry', use: (c) => {
      if (!isGold()) { c.toast('⭐ Gold members (2,000+ or promo “bono”) use the priority line.', 5000); return; }
      c.toast('⭐ Gold member access. Upgraded tote and free choice of helmet or card.', 4500);
    } });

    // interior
    S.box(2.2, 0.4, 0.8, 0x1634cb, 5.5, FLOOR + 0.2, -4);
    S.box(2.2, 0.4, 0.8, 0x1634cb, 5.5, FLOOR + 0.2, 4);
    S.box(0.45, 0.65, 0.45, 0x1a1f71, 7.5, FLOOR + 0.32, -2.5);
    S.box(0.45, 0.65, 0.45, 0x1a1f71, 7.5, FLOOR + 0.32, 2.5);

    const [ttx, ttz] = S.W(7.5, -2.5);
    ctx.amenities.push({ x: ttx, z: ttz, y: S.gy + FLOOR, r: 1.3, kind: 'visa-tote', label: '👜 Press E — free Blue Card tote bag', use: (c) => {
      giveIf(c, isGold() ? COOLDOWN_ITEMS.visa.goldTote : COOLDOWN_ITEMS.visa.tote);
    } });
    const [hx, hz] = S.W(7.5, 2.5);
    ctx.amenities.push({ x: hx, z: hz, y: S.gy + FLOOR, r: 1.3, kind: 'visa-helmet', label: '⛑️ Press E — special Liam Young Driver helmet', use: (c) => {
      giveIf(c, COOLDOWN_ITEMS.visa.helmet);
    } });
    const [cx, cz] = S.W(6, 0);
    ctx.amenities.push({ x: cx, z: cz, y: S.gy + FLOOR, r: 1.3, kind: 'visa-card', label: '🃏 Press E — VCarb card or poster', use: (c) => {
      const item = Math.random() < 0.6 ? COOLDOWN_ITEMS.visa.card : COOLDOWN_ITEMS.visa.poster;
      const rare = Math.random() < (isGold() ? 0.45 : 0.12);
      giveIf(c, rare ? COOLDOWN_ITEMS.visa.rarePoster : item, rare ? '🎁 Rare VCarb poster!' : undefined);
    } });

    S.box(3.2, 0.95, 0.65, 0x1a1f71, 9, FLOOR + 0.48, 0);
    COOLDOWN_ITEMS.visa.food.forEach((f, i) => {
      const [fx, fz] = S.W(9, -1.1 + i * 2.2);
      ctx.amenities.push({ x: fx, z: fz, y: S.gy + FLOOR, r: 1.1, kind: 'visa-food', label: `🍽️ Press E — ${f.name}`, use: (c) => giveIf(c, f) });
    });
    if (isGold()) {
      const [ex, ez] = S.W(9, 2.4);
      ctx.amenities.push({ x: ex, z: ez, y: S.gy + FLOOR, r: 1.1, kind: 'visa-extra', label: '⭐ Press E — gold extra complimentary', use: (c) => giveIf(c, COOLDOWN_ITEMS.visa.food[1], '⭐ Extra gold member item.') });
    }

    // History of VCarb exhibit — richer panels
    sign(S.group, 'HISTORY OF Junior Bull', '#ffffff', '#1a1f71', 9, 0.5, 2.5, FLOOR + 2.6, -6.5, 0, { lit: true });
    const history = ['TORO ROSSO · 2006', 'ALPHA TAURI · 2020', 'VISA CASH APP RB · 2024', 'LIAM LAWSON · 2024'];
    history.forEach((txt, k) => {
      const z = -5.2 + k * 1.9;
      S.box(2.0, 1.7, 0.12, 0x0a0f40, 1.9, FLOOR + 1.3, z);
      S.box(1.9, 0.06, 0.06, 0xf7b600, 1.9, FLOOR + 2.1, z);
      S.box(1.9, 0.06, 0.06, 0xf7b600, 1.9, FLOOR + 0.55, z);
      sign(S.group, txt, '#f7b600', '#1a1f71', 1.7, 0.24, 1.8, FLOOR + 0.9, z, 0, { lit: true, px: 512 });
    });
    const [exh, ez] = S.W(2, -6);
    ctx.amenities.push({ x: exh, z: ez, y: S.gy, r: 1.8, kind: 'vcab-exhibit', label: '📖 Press E — History of VCarb', use: (c) => c.toast('📖 From Toro Rosso to Blue Card Cash App Junior Bull. Special Young Driver helmet and merch on display.', 5500) });
    if (isGold()) {
      const [gphx, gphz] = S.W(2.5, -7.2);
      ctx.amenities.push({ x: gphx, z: gphz, y: S.gy, r: 1.4, kind: 'visa-gold-photo', label: '⭐ Press E — exclusive gold photo by VCarb history', use: (c) => c.toast('⭐ Exclusive gold photo next to the VCarb history display!', 4000) });
    }

    // VCarb merch wall
    sign(S.group, 'Junior Bull MERCHANDISE', '#f7b600', '#1a1f71', 6, 0.4, 10, FLOOR + 2.1, 5, 0, { lit: true });
    S.box(2.8, 2.0, 0.1, 0x1634cb, 10.5, FLOOR + 1.2, 5);
    S.box(0.4, 0.6, 0.4, 0xf7b600, 9.5, FLOOR + 0.4, 5);
    S.box(0.4, 0.6, 0.4, 0xf7b600, 11.5, FLOOR + 0.4, 5);

    // staff — more branded people
    person(S, { shirt: 0x1a1f71, pants: 0xf7b600, skin: SKIN[2], hair: 0x3a2a1c }, 4.2, -5.2, Math.PI, 0.64);
    person(S, { shirt: 0xffffff, pants: 0x1a1f71, skin: SKIN[0], hair: 0x1a1a1e }, 8.2, 4.8, 0, 0.64);
    person(S, { shirt: 0x1634cb, pants: 0x1a1f71, skin: SKIN[1], hair: 0x6b4a2c }, 6.5, -1, Math.PI / 2, 0.64);
    person(S, { shirt: 0xf7b600, pants: 0x1a1f71, skin: SKIN[3], hair: 0xc9a35a }, 9.5, 2, -Math.PI / 2, 0.64);

    S.finish();
  }

  return { group };
}
