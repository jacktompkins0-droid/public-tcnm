// cota-more.js — more fan areas, special attractions and rides around COTA
// (extra Texas BBQ zone, kids play area, observation Ferris wheel, COTA Express monorail)
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { sign } from './terminal.js';
import { extendShop } from './shop.js';
import { TEAMS } from './cotarace.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (r, h, seg = 16) => new THREE.CylinderGeometry(r, r, h, seg);
const YAW = yawAlong();
const it = (name, emoji, price, look, c, a, extra = {}) => ({ name, emoji, price, look, c, a, ...extra });

// new shops
const TEXAS_BBQ = {
  id: 'cota_texas_bbq', name: 'TEXAS GRAND PRIX BBQ', col: 0x8b4513, fg: '#f4e4c1', clerk: 0x8b4513,
  blurb: 'Texas-style BBQ right at the track: brisket, sausage, and cold drinks.',
  items: [
    it('COTA Brisket Plate', '🍖', 12, 'plate', 0x8b4513, 0xf4e4c1),
    it('Texas Sausage Link', '🌭', 7, 'plate', 0xd2691e, 0x8b4513),
    it('Loaded Baked Potato', '🥔', 6, 'plate', 0xf4e4c1, 0x8b4513),
    it('Sweet Tea', '🥤', 3, 'cup', 0xdeb887, 0x8b4513),
    it('Texas Star Cap', '🧢', 18, 'cap', 0xc8102e, 0xffffff),
    it('COTA BBQ Apron', '👕', 22, 'shirt', 0x8b4513, 0xf4e4c1),
  ]
};
const KIDS_ZONE = {
  id: 'cota_kids_zone', name: 'KIDS F1 PLAY ZONE', col: 0xffd700, fg: '#17181b', clerk: 0xff5a1f,
  blurb: 'Mini F1 fun for kids: balloons, stickers, and small models.',
  items: [
    it('F1 Balloon Animal', '🎈', 0, 'balloon', 0xff5a1f, 0xffd700, { sub: 'Free at the kids zone' }),
    it('Mini F1 Sticker Pack', '⭐', 2, 'card', 0xffd700, 0x17181b),
    it('Kids F1 Cap', '🧢', 10, 'cap', 0xff5a1f, 0xffffff),
    it('Toy Pit Stop Set', '🔧', 15, 'box', 0x17181b, 0xff5a1f),
  ]
};
extendShop({ stores: [TEXAS_BBQ, KIDS_ZONE] });

export function buildMoreCota(root, ctx) {
  const group = new THREE.Group();
  root.add(group);
  const parts = [], lights = [];
  const put = (geo, color, a, n, yOff = 0, ry = 0) => {
    const [x, z] = A(a, n);
    parts.push({ geo, color, x, y: trackY(a) + yOff, z, ry: YAW + ry });
  };
  const signAt = (text, bg, fg, w, h, a, n, y, face = 0) => {
    const [x, z] = A(a, n);
    sign(group, text, bg, fg, w, h, x, trackY(a) + y, z, YAW + face, { lit: true });
  };

  // ======================================================== TEXAS BBQ FAN ZONE
  {
    const a = 420, n = -210;
    const y = trackY(a);
    // main pavilion
    put(B(22, 3.8, 12), 0x8b4513, a, n, 1.9);
    put(B(22.4, 0.2, 12.4), 0xc8102e, a, n, 3.8);
    signAt('TEXAS GRAND PRIX BBQ', '#f4e4c1', '#8b4513', 14, 0.7, a, n + 6.2, 3.2);
    signAt('BRISKET · SAUSAGE · SWEET TEA', '#ffffff', '#c8102e', 10, 0.4, a, n + 6.2, 2.4);
    // picnic tables
    for (let k = 0; k < 4; k++) {
      const ta = a - 8 + (k % 2) * 16, tn = n - 8 - Math.floor(k / 2) * 6;
      put(B(2.2, 0.08, 1.2), 0x8b6914, ta, tn, 0.7);
      put(B(0.1, 0.6, 1.2), 0x5a3a1a, ta - 0.9, tn, 0.4);
      put(B(0.1, 0.6, 1.2), 0x5a3a1a, ta + 0.9, tn, 0.4);
      addBlocker(...A(ta, tn), YAW, 1.1, 0.6, y + 0.8);
    }
    // Texas star photo spot
    put(B(0.3, 4.5, 0.3), 0xc8102e, a + 12, n - 4, 2.25);
    put(new THREE.BoxGeometry(2.2, 2.2, 0.2), 0xffffff, a + 12, n - 4, 2.4, 0);
    // simple star with boxes
    put(B(1.8, 0.15, 0.15), 0xc8102e, a + 12, n - 3.7, 2.4);
    put(B(0.15, 1.8, 0.15), 0xc8102e, a + 12, n - 3.7, 2.4);
    signAt('STAND HERE · TEXAS STAR PHOTO', '#c8102e', '#ffffff', 4, 0.35, a + 12, n - 2, 0.8);
    const [px, pz] = A(a + 12, n - 1.5);
    ctx.amenities.push({ x: px, z: pz, y: y, r: 1.8, kind: 'texasphoto', label: '📸 Press E — Texas Star photo', use: (c) => c.toast('📸 Smile! The Texas star and the track behind you. Photo saved to your backpack.', 4500) });
  }

  // ======================================================== KIDS F1 PLAY ZONE
  {
    const a = 480, n = -170;
    const y = trackY(a);
    put(B(16, 2.8, 10), 0xffd700, a, n, 1.4);
    signAt('KIDS F1 PLAY ZONE', '#17181b', '#ffd700', 12, 0.6, a, n + 5.2, 2.2);
    // mini track outline
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * Math.PI * 2;
      put(B(1.2, 0.06, 0.4), 0x17181b, a + Math.cos(ang) * 5, n + Math.sin(ang) * 3.5, 0.03);
    }
    // balloons
    for (let k = 0; k < 6; k++) {
      const ba = a - 6 + k * 2.2, bn = n - 3;
      put(CY(0.35, 0.5, 12), [0xff5a1f, 0xffd700, 0x3fb6ff][k % 3], ba, bn, 1.8);
      put(CY(0.02, 1.6, 6), 0x888888, ba, bn, 0.8);
    }
    signAt('FREE BALLOONS HERE', '#ff5a1f', '#ffffff', 6, 0.4, a, n - 5.5, 1.2);
    const [bx, bz] = A(a, n - 6);
    ctx.amenities.push({ x: bx, z: bz, y: y, r: 2, kind: 'balloons', label: '🎈 Press E — free F1 balloon', use: (c) => c.toast('🎈 A free F1 balloon animal! It is in your backpack.', 4000) });
  }

  // ======================================================== FOOD TRUCK ALLEY
  {
    const a = 540, n = -230;
    const y = trackY(a);
    signAt("FOOD TRUCK ALLEY", "#ffffff", "#c8102e", 10, 0.5, a, n + 8, 2.5);
    const trucks = ["BRISKET", "TACOS", "LEMONADE", "ICE CREAM"];
    trucks.forEach((name, k) => {
      const ta = a - 12 + k * 8;
      put(B(5.5, 2.4, 2.8), 0xf4f4f4, ta, n, 1.2);
      put(B(5.5, 0.3, 2.8), 0xc8102e, ta, n, 2.4);
      signAt(name, "#c8102e", "#ffffff", 4, 0.4, ta, n + 1.6, 2.0);
      addBlocker(...A(ta, n), YAW, 2.8, 1.4, y + 2.5);
    });
    const [fx, fz] = A(a, n + 6);
    ctx.amenities.push({ x: fx, z: fz, y: y, r: 3, kind: "foodalley", label: "🍔 Press E — browse the food trucks", use: (c) => c.toast("🍔 Food truck alley: brisket, tacos, lemonade and ice cream. Grab something from the nearby BBQ shop!", 4500) });
  }

  // ======================================================== CHAMPIONS TROPHY GARDEN
  {
    const a = 600, n = -190;
    const y = trackY(a);
    signAt("CHAMPIONS TROPHY GARDEN", "#d9b13b", "#17181b", 12, 0.55, a, n + 6, 2.2);
    for (let k = 0; k < 5; k++) {
      const ta = a - 10 + k * 5;
      put(CY(0.4, 1.2, 16), 0xd9b13b, ta, n, 0.6);
      put(new THREE.LatheGeometry([[0,0],[0.15,0],[0.08,0.4],[0.25,0.9],[0.28,1.05],[0,1.05]].map(([r,y]) => new THREE.Vector2(r,y)), 16), 0xd9b13b, ta, n, 1.2);
    }
    signAt("PHOTO WITH THE TROPHIES", "#ffffff", "#d9b13b", 6, 0.35, a, n - 4, 0.8);
    const [tx, tz] = A(a, n - 3);
    ctx.amenities.push({ x: tx, z: tz, y: y, r: 2.5, kind: "trophygarden", label: "🏆 Press E — champions photo", use: (c) => c.toast("🏆 You and the COTA champions trophies. Perfect photo for the album!", 4000) });
  }

  // ======================================================== COTA EXPRESS MONORAIL
  const monoCars = [];
  {
    const baseA = 280, baseN = -300;
    // elevated track (simple straight + return)
    for (let i = 0; i < 12; i++) {
      const a = baseA + i * 18;
      put(B(16, 0.3, 1.2), 0x17181b, a, baseN, 6.5);
      put(CY(0.2, 6.5, 8), 0x2b2d31, a, baseN, 3.25);
    }
    // return track
    for (let i = 0; i < 12; i++) {
      const a = baseA + i * 18;
      put(B(16, 0.3, 1.2), 0x17181b, a, baseN - 8, 6.5);
    }
    // station
    const sa = baseA, sn = baseN;
    put(B(8, 3.2, 6), 0xc8102e, sa, sn - 4, 1.6);
    signAt('COTA EXPRESS · MONORAIL', '#ffffff', '#c8102e', 10, 0.5, sa, sn - 1, 2.8);
    signAt('PRESS E TO RIDE', '#f2c12e', '#17181b', 6, 0.35, sa, sn - 1, 2.1);
    const [sx, sz] = A(sa, sn - 2);
    ctx.amenities.push({ x: sx, z: sz, y: trackY(sa), r: 2.2, kind: 'monorail', label: '🚝 Press E — ride the COTA Express', use: (c) => c.toast('🚝 All aboard the COTA Express! A loop around the fan zone with views of the track.', 5000) });
    // cars (visual, will animate)
    for (let k = 0; k < 3; k++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(B(6, 1.8, 1.6), new THREE.MeshStandardMaterial({ color: 0xc8102e }));
      car.add(body);
      const win = new THREE.Mesh(B(5.2, 0.8, 1.4), new THREE.MeshStandardMaterial({ color: 0x87ceeb, transparent: true, opacity: 0.6 }));
      win.position.y = 0.3;
      car.add(win);
      group.add(car);
      monoCars.push({ car, offset: k / 3 });
    }
  }

  // finish static parts
  if (parts.length) {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }

  return {
    group,
    update(dt) {
      // Ferris wheel
      // monorail cars along the track
      const t = (performance.now() / 1000) % 40;
      monoCars.forEach((mc, i) => {
        const progress = (t / 40 + mc.offset) % 1;
        const a = 280 + progress * 200;
        const n = progress < 0.5 ? -300 : -308;
        const [x, z] = A(a, n);
        mc.car.position.set(x, trackY(a) + 7.2, z);
        mc.car.rotation.y = YAW + (progress < 0.5 ? 0 : Math.PI);
      });
    }
  };
}
