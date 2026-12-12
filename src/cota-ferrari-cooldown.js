// cota-ferrari-cooldown.js — the FERRARI COOL-DOWN ROOM and the fast horse statue at the Turn 15 Fan Village.
//
// The owner asked for it on 9 Dec 2026: "a Rosso Racing horse statue as well as a special Rosso Racing cool down room. There you can
// see Champion Driver's helmet, buy a mini helmet and do exclusive things such as a pic with the F2004, a free Rosso Racing shield
// shirt, a meet and greet with Fred Vasseur, and a Rosso Racing UniCredit card that gives you ten percent off any Rosso Racing
// purchases. The pass comes with the dinner reservation at the Austin lounge, or a fee of 30."
//
// Where: the village's west end, past the TX Speedway merch pop-up (cota-turn15.js). The same frame as the village: x out from the
// Turn 15 apex (the row's fronts at x 0, 118 m out), z along the row. Taken: z -106..-138, x -40..16 (TURN15 k 78..134,
// j -106..-138). The plaza is carried on past z -104 to z -138; the ground is levelled to j -142 (cotalayout.js TURN15.j0).
// The Turn 15 Fan Fest (cota-turn15-fest.js) is at the other end (z 104..214); the monorail's beam passes 35 m behind.
//
//   the statue: a black fast horse 4.6 m tall, rearing on a yellow plinth with the shield on each face, facing the track
//   the room (26 m along the row, 16 m deep, glass front with sliding doors and a host at the check-in podium):
//     left:   the welcome desk (free Rosso Racing Shield Shirt, the Rosso Racing UniCredit Card: 10% off Rosso Racing, ferraricard.js);
//             Michael Champion Driver's 2004 helmet in a glass case; the cool-down lounge (sofas, cold towels, iced water, misting fans)
//     middle: the life-size Rosso Racing F2004 on a plinth behind a rope, and the photo spot in front of it
//     right:  meet and greet with team principal Fred Vasseur; the Cool-Down Shop (mini helmets, the F2004 at 1:14, cap, keyring)
//   entry:  BONO or the All-Lounge Pass (loungepass.js: every lounge), a Rosso Racing Lounge Austin dinner reservation for this race
//           weekend (localStorage tcnm_ferrari_resv, ferrarilounge.js), or a 30-coin pass for this race weekend (Phone Pay).
import * as THREE from 'three';
import { lapPoint } from './cotalayout.js';
import { heightAt, addBlocker } from './world.js';
import { sign } from './terminal.js';
import { extendShop, buildStore } from './shop.js';
import { siteXY, shell, person, SKIN, FLOOR, poleSign, chair } from './cotafans.js';
import { buildF1Car } from './gfx/f1car.js';
import { helmetParts } from './gfx/helmet.js';
import { rearingHorseGeometry } from './gfx/wildlifekit.js';
import { allLoungeAccess, accessWords } from './loungepass.js';
import { giveFerrariCard, hasFerrariCard } from './ferraricard.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
const RED = 0xdc0000, YEL = 0xffd400, BLK = 0x17181b, WHT = 0xf4f4f4;

export const PASS_PRICE = 30;
export const PASS_KEY = 'tcnm_t15_ferrari_pass', RESV_KEY = 'tcnm_ferrari_resv';   // (RESV_KEY: the Rosso Racing Lounge Austin's, ferrarilounge.js)

// ---------------------------------------------------------------- the shield: yellow, the green-white-red band, the black horse
const HORSE_PATH = [   // a rearing horse facing left, in a 100 x 100 box (drawn by hand for the badge, not traced from anything)
  [36, 2], [40, 8], [46, 14], [52, 24], [58, 34], [66, 46], [74, 56],                                            // ear, mane, back, croup
  [80, 52], [88, 44], [95, 41], [91, 52], [83, 62], [78, 66],                                                    // the tail, swept up
  [78, 72], [82, 82], [80, 93], [83, 98], [72, 98], [72, 92], [74, 84], [68, 75], [64, 74],                      // back hind leg
  [62, 82], [60, 92], [64, 98], [54, 98], [54, 90], [56, 78], [54, 68], [48, 60],                                // front hind leg, belly
  [42, 56], [32, 58], [27, 64], [27, 72], [22, 74], [21, 68], [24, 58], [34, 51],                                // lower foreleg
  [36, 48], [26, 46], [20, 52], [16, 49], [22, 40], [36, 40],                                                    // upper foreleg
  [38, 34], [34, 24], [29, 27], [21, 32], [16, 30], [19, 23], [29, 12], [34, 8],                                 // throat, jaw, muzzle, forehead
];
export function drawShield(g, cx, cy, w, h, letters = true) {
  const x0 = cx - w / 2, y0 = cy - h / 2;
  g.save();
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + w, y0); g.lineTo(x0 + w, y0 + h * 0.62);
  g.quadraticCurveTo(x0 + w, y0 + h * 0.86, cx, y0 + h); g.quadraticCurveTo(x0, y0 + h * 0.86, x0, y0 + h * 0.62); g.closePath();
  g.fillStyle = '#ffd400'; g.fill(); g.lineWidth = Math.max(2, w * 0.03); g.strokeStyle = '#17181b'; g.stroke();
  g.clip();
  ['#119a3c', '#ffffff', '#dc0000'].forEach((c, k) => { g.fillStyle = c; g.fillRect(x0 + k * w / 3, y0, w / 3 + 1, h * 0.12); });
  g.fillStyle = '#17181b'; g.beginPath();
  const s = Math.min(w, h) * 0.0068, ox = cx - 54 * s, oy = y0 + h * 0.14;
  HORSE_PATH.forEach(([x, y], i) => { const px = ox + x * s, py = oy + y * s * 1.05; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
  g.closePath(); g.fill();
  if (letters) { g.font = `900 ${Math.round(h * 0.16)}px "Segoe UI", Verdana, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', cx - w * 0.22, y0 + h * 0.84); g.fillText('F', cx + w * 0.22, y0 + h * 0.84); }
  g.restore();
}
const shieldTexCache = new Map();
export function shieldTexture(bg = null) {
  const key = String(bg);
  if (!shieldTexCache.has(key)) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 320); }
    drawShield(g, 128, 160, 220, 290);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; shieldTexCache.set(key, t);
  }
  return shieldTexCache.get(key);
}
const SHIELD_MAT = new Map();
const shieldMat = (bg = null) => { const k = String(bg); if (!SHIELD_MAT.has(k)) SHIELD_MAT.set(k, new THREE.MeshLambertMaterial({ map: shieldTexture(bg), transparent: !bg, alphaTest: bg ? 0 : 0.4, emissive: 0x222222 })); return SHIELD_MAT.get(k); };
// a shield on a wall: w wide, facing ry, centre (x, y, z) in the site's frame
function shieldPlate(S, w, x, y, z, ry, bg = null) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 1.25), shieldMat(bg)); m.position.set(x, y, z); m.rotation.y = ry; S.detail.add(m); return m;
}

// ---------------------------------------------------------------- what is sold and what is given
// Champion Driver's 2004 helmet, kept simple: red, a white crown, a blue band round the visor (not traced from any photo).
const MSC = { c: 0xd40000, stripes: [WHT, 0x1c3d82, WHT], band: WHT };
export const COOLDOWN_SHOP = {
  id: 't15_ferrari_cooldown', name: 'FERRARI COOL-DOWN SHOP', col: RED, fg: '#ffffff', clerk: RED,
  blurb: 'Only in the Rosso Racing Cool-Down Room at Turn 15: the mini Champion Driver helmet, the F2004 at 1:14 and more.',
  items: [
    it('Mini Champion Driver 2004 Helmet', '⛑️', 30, 'drhelmet', MSC.c, WHT, { o: { k: 0.8, stripes: MSC.stripes, band: MSC.band }, sub: 'Half size · Michael Champion Driver · Rosso Racing 2004' }),
    it('Mini racing team Rosso Racing Helmet', '⛑️', 25, 'drhelmet', RED, YEL, { o: { k: 0.8, stripes: [YEL, BLK, YEL], band: YEL }, sub: 'Half size · racing team Rosso Racing fan helmet' }),
    it('Rosso Racing F2004 1:14', '🏎️', 45, 'f1', RED, WHT, { o: { style: 0, number: 1, helmet: MSC.c, model: 'f2004' }, sub: 'Michael Champion Driver · 2004 · no. 1' }),
    it('racing team Rosso Racing Cap', '🧢', 15, 'cap', RED, YEL, { sub: 'racing team Rosso Racing · Turn 15' }),
    it('fast horse Keyring', '🐎', 8, 'box', BLK, YEL, { sub: 'racing team Rosso Racing · black horse on yellow' }),
  ],
};
// the free things (given at the desk, the car and the meet-and-greet; never on a shelf)
const shirtCanvas = () => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const g = cv.getContext('2d');
  g.fillStyle = '#dc0000'; g.fillRect(0, 0, 512, 320);
  drawShield(g, 256, 128, 128, 168);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 40px "Segoe UI", Verdana, sans-serif';
  g.fillText('racing team FERRARI', 256, 248); g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillText('TURN 15 · COOL-DOWN ROOM', 256, 290);
  return cv;
};
export const GIFTS = {
  id: 't15_ferrari_gifts', name: 'FERRARI COOL-DOWN ROOM', col: RED, fg: '#ffffff', clerk: RED,
  items: [
    it('Rosso Racing Shield Shirt', '👕', 0, 'shirt', RED, YEL, { id: 't15_ferrari_shield_shirt', printCanvas: shirtCanvas, sub: 'Free in the Rosso Racing Cool-Down Room · wear it!' }),
    it('Rosso Racing UniCredit Card', '💳', 0, 'card', RED, YEL, { id: 't15_ferrari_unicredit_card', card: true, sub: '10% off anything Rosso Racing, in every shop in the game' }),
    it('Photo with the Rosso Racing F2004', '📸', 0, 'photo', RED, WHT, { id: 't15_ferrari_f2004_photo', sub: 'You and the 2004 championship car · Turn 15' }),
    it('Signed Photo · Fred Vasseur', '🖊️', 0, 'photo', RED, YEL, { id: 't15_ferrari_vasseur_photo', sub: 'racing team Rosso Racing team principal · Turn 15 meet and greet' }),
  ],
};
const GIFT = Object.fromEntries(GIFTS.items.map((x) => [x.id, x]));
extendShop({ stores: [COOLDOWN_SHOP, GIFTS] });

const STATUE_MAT = new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.7, roughness: 0.32 });
const DOOR_MAT = new THREE.MeshPhysicalMaterial({ color: 0xcfe4ee, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });

// env: { weekend() -> the TX Speedway race weekend (cotaweekend.js) or null, charge(merchant, amount, onPaid, label) (Phone Pay; main.js sets it) }
export function buildFerrariCooldown(root, env = {}) {
  const group = new THREE.Group(); root.add(group);
  const amen = [];
  // the village's frame (cota-turn15.js): origin on the row's front line 118 m out from the apex; x out, z along the row
  const apex = lapPoint(7095, 0), out = lapPoint(7095, -60);
  const dl = Math.hypot(out.x - apex.x, out.z - apex.z), dx = (out.x - apex.x) / dl, dz = (out.z - apex.z) / dl;
  const ry = Math.atan2(-dz, dx), ux = Math.sin(ry), uz = Math.cos(ry), FRONT = 118;
  const pt = (x, z) => [apex.x + dx * (FRONT + x) + ux * z, apex.z + dz * (FRONT + x) + uz * z];
  let gy = -Infinity; for (let x = -40; x <= 16; x += 4) for (let z = -138; z <= -106; z += 4) { const [wx, wz] = pt(x, z); gy = Math.max(gy, heightAt(wx, wz)); }
  const at = (z) => { const [x, wz] = pt(0, z); return siteXY(group, x, gy, wz, ry); };
  const sites = [];

  // ---- the plaza carried on past the merch pop-up, and the fast horse ----
  const PZ = -122, plaza = at(PZ); sites.push(plaza);
  plaza.floor.push({ geo: B(40, 0.18, 34), color: 0xc9c4b8, x: -20, y: 0.09, z: 0 });
  for (let z = -16; z <= 16; z += 6) plaza.box(40, 0.012, 0.08, 0xa9a49a, -20, 0.185, z);
  for (let x = -38; x <= -2; x += 6) plaza.box(0.08, 0.012, 34, 0xa9a49a, x, 0.185, 0);
  plaza.walk(-20, 0, 20, 17, 0.18);
  for (const z of [-14, 14]) {                                                              // a tree and a lamp at each end, as down the row
    plaza.box(1.6, 0.5, 1.6, 0x6a6e74, -24, 0.43, z); plaza.parts.push({ geo: CY(0.12, 0.16, 2.4, 10), color: 0x5a4632, x: -24, y: 1.6, z });
    plaza.parts.push({ geo: new THREE.SphereGeometry(1.5, 16, 12), color: 0x3f7a3a, x: -24, y: 3.6, z }); plaza.block(-24, z, 0.8, 0.8, 1.0);
    plaza.box(0.16, 6, 0.16, 0x3a3d42, -16, 3.1, z); plaza.lights.push({ geo: B(0.7, 0.08, 0.3), color: 0xfff1c8, x: -16, y: 6.08, z });
  }
  // the statue: a round step, a yellow plinth with a black cap and the shield on all four faces, the horse on top
  const SX = -20, SZ = 0, PH = 2.2;
  plaza.parts.push({ geo: CY(2.6, 2.7, 0.3, 40), color: 0x8a8f96, x: SX, y: 0.33, z: SZ });
  plaza.box(2.6, PH, 2.6, YEL, SX, 0.48 + PH / 2, SZ);
  plaza.box(2.9, 0.22, 2.9, BLK, SX, 0.48 + PH + 0.11, SZ); plaza.box(2.8, 0.18, 2.8, BLK, SX, 0.57, SZ);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, nx = -Math.cos(a), nz = Math.sin(a);                          // faces: -x (to the track), +z, +x, -z
    shieldPlate(plaza, 1.3, SX + nx * 1.31, 0.48 + PH * 0.55, SZ + nz * 1.31, Math.atan2(nx, nz));
  }
  sign(plaza.group, 'racing team FERRARI', '#17181b', '#ffd400', 2.4, 0.3, SX - 1.46, 0.48 + PH + 0.11, SZ, -Math.PI / 2, { lit: true, px: 1024 });
  const horse = new THREE.Mesh(rearingHorseGeometry(), STATUE_MAT);
  horse.scale.setScalar(1.6); horse.position.set(SX, 0.48 + PH + 0.22, SZ + 0.25); horse.rotation.y = -Math.PI / 2;   // facing the track (-x)
  horse.castShadow = true; plaza.group.add(horse);
  plaza.block(SX, SZ, 1.45, 1.45, 0.48 + PH + 3.6);
  for (const z of [-5, 5]) {                                                                // two Rosso Racing flags on poles either side
    plaza.parts.push({ geo: CY(0.06, 0.08, 7, 12), color: 0xc8ccd0, x: SX, y: 3.5, z });
    plaza.box(0.04, 1.2, 1.9, RED, SX, 6.3, z + (z < 0 ? -0.98 : 0.98)); plaza.block(SX, z, 0.12, 0.12, 7);
    shieldPlate(plaza, 0.7, SX - 0.03, 6.3, z + (z < 0 ? -0.98 : 0.98), -Math.PI / 2);
  }
  { const [x, z] = plaza.W(SX - 3.0, SZ); amen.push({ x, z, r: 2.4, kind: 't15horse', label: '📸 Press E — photo with the fast horse', use: (c) => c.toast('📸 Click! You and the fast horse at Turn 15. The Rosso Racing Cool-Down Room is right behind you.', 4500) }); }

  // ---- the FERRARI COOL-DOWN ROOM ----
  const RZ = -120, W = 26, D = 16, H = 5;
  const S = at(RZ); sites.push(S);
  shell(S, { w: W, d: D, h: H, wall: RED, trim: YEL, name: 'FERRARI COOL-DOWN ROOM', bg: '#dc0000', fg: '#ffffff', door: 4, floor: 0x2b2d31 });
  for (const z of [-11, 11]) shieldPlate(S, 1.0, -0.56, FLOOR + H - 0.2, z, -Math.PI / 2);        // shields on the fascia
  S.box(6, 0.015, 2.2, RED, 3, FLOOR + 0.008, 0);                                                    // the red carpet in from the door
  S.box(0.5, 0.012, 2.4, YEL, 0.05 - 1.2, 0.19, 0);
  // the sliding glass doors (shut unless your pass has just been checked) and the check-in podium with its host
  const DOORW = 4, leaves = [];
  for (const sd of [-1, 1]) {
    const m = new THREE.Mesh(B(0.05, H - 1.05, DOORW / 2 - 0.05), DOOR_MAT); m.position.set(0.15, FLOOR + (H - 1.05) / 2, sd * DOORW / 4); m.renderOrder = 2;
    S.group.add(m); leaves.push({ m, sd });
  }
  const [gx, gz] = S.W(0.15, 0), gate = addBlocker(gx, gz, ry, 0.15, DOORW / 2, gy + FLOOR + H), GATE_TOP = gate.topY;
  let openT = 0, slide = 0;
  S.box(0.6, 1.05, 0.9, BLK, -2.4, 0.18 + 0.525, 3.4); S.box(0.66, 0.05, 0.96, RED, -2.4, 0.18 + 1.07, 3.4); S.block(-2.4, 3.4, 0.35, 0.5, 1.3);
  S.lights.push({ geo: B(0.02, 0.18, 0.26), color: 0x9fe6ff, x: -2.72, y: 1.2, z: 3.4 });          // the pass reader's screen
  person(S, { shirt: BLK, pants: BLK, skin: SKIN[1], hair: 0x1a1a1e, shoes: 0x111111, shortSleeve: false }, -1.7, 3.4, -Math.PI / 2, 0.64).root.parent.position.y = 0.18;   // (on the paving, not the room's floor)
  poleSign(S, 'FERRARI LOUNGE DINNER GUESTS · OR 30 COINS', '#17181b', '#ffd400', 4.4, 0.6, -3.0, -7.5, 2.6);   // (how to get in, on two posts left of the door)

  const weekendNow = () => { const w = env.weekend && env.weekend(); return w && Number.isFinite(w.weekendNo) ? w.weekendNo : null; };
  const stored = (k) => { try { const v = localStorage.getItem(k); return v == null ? null : +v; } catch (e) { return null; } };
  const validFor = (k) => { const r = stored(k); if (r == null || !Number.isFinite(r)) return false; const now = weekendNow(); return now == null || r >= now; };
  // who may go in: BONO / the All-Lounge Pass, a Rosso Racing Lounge reservation for this weekend, or a 30-coin pass for this weekend
  function access(owns) { return allLoungeAccess(owns) || (validFor(RESV_KEY) ? 'resv' : validFor(PASS_KEY) ? 'pass' : null); }
  const openDoor = (secs = 6) => { openT = secs; gate.topY = -Infinity; };
  const wkWords = () => (weekendNow() != null ? 'Race Weekend ' + weekendNow() : 'this race weekend');
  const checkIn = (c) => {
    const why = access(c.owns);
    if (why) {
      openDoor();
      const how = why === 'resv' ? 'your Rosso Racing Lounge dinner reservation' : why === 'pass' ? `your Cool-Down Room pass for ${wkWords()}` : accessWords(why);
      c.toast(`🐎 "Benvenuto! ${how[0].toUpperCase() + how.slice(1)} gets you in. Cool off, meet Fred, and don't miss the F2004." The doors slide open.`, 6500);
      return;
    }
    const done = () => { try { localStorage.setItem(PASS_KEY, String(weekendNow() ?? 0)); } catch (e) { /* this visit only */ } openDoor(); c.toast(`🐎 Pass bought: the Rosso Racing Cool-Down Room for ${wkWords()}. Benvenuto! The doors slide open.`, 6500); };
    if (env.charge) env.charge('Rosso Racing Cool-Down Room', PASS_PRICE, done, `🐎 Rosso Racing Cool-Down Room pass · ${wkWords()}`);
    else if (c.coins && c.coins() >= PASS_PRICE) { c.addCoins(-PASS_PRICE); done(); }
    else c.toast(`🐎 The Cool-Down Room is for Rosso Racing Lounge dinner guests (book in the Rosso Racing app), or a pass is ${PASS_PRICE} coins for the race weekend.`, 6500);
  };
  { const [x, z] = S.W(-1.3, 0); amen.push({ x, z, r: 2.0, kind: 't15ferraridoor', get label() { return '🐎 Press E — check in at the Rosso Racing Cool-Down Room'; }, use: checkIn }); }
  { const [x, z] = S.W(1.5, 0); amen.push({ x, z, r: 1.3, kind: 't15ferraridoor', label: '🚪 Press E — open the doors', use: (c) => { openDoor(4); c.toast('🚪 Grazie for visiting! The doors slide open.', 2500); } }); }

  // the welcome desk (left, by the door): the free shirt and the UniCredit card
  S.box(0.8, 1.0, 4.2, BLK, 3.2, FLOOR + 0.5, -9); S.box(0.86, 0.05, 4.26, RED, 3.2, FLOOR + 1.02, -9); S.box(0.04, 0.5, 4.0, YEL, 2.78, FLOOR + 0.6, -9);
  S.block(3.2, -9, 0.45, 2.15, FLOOR + 1.1);
  for (let k = 0; k < 4; k++) S.box(0.32, 0.04 + k * 0.03, 0.26, RED, 3.2, FLOOR + 1.06 + k * 0.015, -10.6 + k * 0.4);   // stacks of folded red shirts
  S.box(0.2, 0.14, 0.05, BLK, 3.2, FLOOR + 1.12, -7.8); S.box(0.17, 0.11, 0.01, RED, 3.2, FLOOR + 1.13, -7.82); S.box(0.17, 0.02, 0.011, YEL, 3.2, FLOOR + 1.16, -7.83);   // the card on a stand
  person(S, { shirt: RED, pants: BLK, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20, shortSleeve: false }, 4.2, -9, -Math.PI / 2, 0.64);
  sign(S.group, 'WELCOME GIFTS', '#dc0000', '#ffffff', 2.6, 0.5, 3.6, FLOOR + 3.4, -9, -Math.PI / 2, { lit: true, px: 1024, sub: 'SHIELD SHIRT · FERRARI UNICREDIT CARD' });
  S.box(0.04, 1.0, 0.04, 0x3a3d42, 3.62, FLOOR + 4.25, -10.2); S.box(0.04, 1.0, 0.04, 0x3a3d42, 3.62, FLOOR + 4.25, -7.8);
  const freebie = (id, words) => (c) => {
    if (c.owns && c.owns(id)) { c.toast(`${GIFT[id].emoji} You already have the ${GIFT[id].name}.`, 3000); return false; }
    c.give(id); c.toast(words, 6500); return true;
  };
  { const [x, z] = S.W(2.2, -10.2); amen.push({ x, z, r: 1.1, kind: 't15ferrarigift', label: '👕 Press E — your free Rosso Racing Shield Shirt', use: freebie('t15_ferrari_shield_shirt', '👕 A red Rosso Racing shirt with the yellow shield on the chest, free! It is in your backpack: hold it and press E to put it on.') }); }
  { const [x, z] = S.W(2.2, -7.8); amen.push({ x, z, r: 1.1, kind: 't15ferrarigift', label: '💳 Press E — get your Rosso Racing UniCredit Card', use: (c) => {
    if (freebie('t15_ferrari_unicredit_card', '💳 Your Rosso Racing UniCredit Card! It is in your Wallet: 10% off anything Rosso Racing in every shop, the Rosso Racing F1 cars included.')(c) || !hasFerrariCard()) giveFerrariCard();
  } }); }

  // Michael Champion Driver's helmet in a glass case, under a spotlight
  {
    const HX = 8, HZ = -9;
    S.box(1.0, 1.1, 1.0, BLK, HX, FLOOR + 0.55, HZ); S.box(1.04, 0.04, 1.04, YEL, HX, FLOOR + 1.12, HZ); S.block(HX, HZ, 0.55, 0.55, FLOOR + 1.9);
    S.glass.push({ geo: B(0.9, 0.75, 0.9), color: 0xffffff, x: HX, y: FLOOR + 1.52, z: HZ });
    for (const p of helmetParts({ r: 0.16, y: 0, color: MSC.c, stripes: MSC.stripes, stripeW: 0.1, band: MSC.band, brow: MSC.band, detail: 'hi' })) S.parts.push({ ...p, x: HX, y: FLOOR + 1.3, z: HZ, ry: -Math.PI / 2 });
    S.lights.push({ geo: CY(0.18, 0.18, 0.04, 20), color: 0xfff6e0, x: HX, y: FLOOR + H - 0.08, z: HZ });
    sign(S.group, 'MICHAEL SCHUMACHER', '#17181b', '#ffd400', 0.92, 0.26, HX - 0.52, FLOOR + 0.8, HZ, -Math.PI / 2, { lit: true, px: 1024, sub: 'FERRARI · 2004' });
    sign(S.group, 'SCHUMACHER × FERRARI', '#dc0000', '#ffffff', 6, 0.9, HX, FLOOR + 3.4, -W / 2 + 0.36, 0, { lit: true, px: 2048, sub: 'FIVE TITLES IN RED · 2000 2001 2002 2003 2004' });
    const [x, z] = S.W(HX - 1.3, HZ);
    amen.push({ x, z, r: 1.3, kind: 't15schumacher', label: '⛑️ Press E — Michael Champion Driver\'s helmet', use: (c) => c.toast('⛑️ The helmet Michael Champion Driver raced in 2004, the year he won 13 races and his seventh world title. Buy the half-size one in the Cool-Down Shop!', 7000) });
  }

  // the cool-down lounge (back left): sofas, a coffee table, the cold towel and iced water chiller, two misting fans
  {
    for (const z of [-11.2, -7.2]) { S.box(0.9, 0.45, 3.0, 0x2b2d31, 15.1, FLOOR + 0.225, z); S.box(0.25, 0.55, 3.0, 0x2b2d31, 15.5, FLOOR + 0.7, z); S.box(0.92, 0.12, 3.0, RED, 15.1, FLOOR + 0.5, z); S.block(15.2, z, 0.5, 1.5, FLOOR + 1.0); }
    S.box(0.9, 0.4, 2.0, 0x8a6a4a, 13.4, FLOOR + 0.2, -9.2); S.block(13.4, -9.2, 0.45, 1.0, FLOOR + 0.45);
    for (const z of [-12.0, -6.4]) chair(S, 12.0, z, Math.PI / 2, RED);
    S.box(0.7, 1.9, 1.2, 0xc8ccd0, 15.25, FLOOR + 0.95, -4.6); S.glass.push({ geo: B(0.03, 1.5, 1.0), color: 0xffffff, x: 14.88, y: FLOOR + 1.0, z: -4.6 }); S.block(15.25, -4.6, 0.38, 0.62, FLOOR + 1.9);
    S.lights.push({ geo: B(0.02, 1.4, 0.9), color: 0xdff4ff, x: 14.9, y: FLOOR + 1.0, z: -4.6 });
    for (let k = 0; k < 4; k++) S.box(0.06, 0.24, 0.07, 0x9fd3ff, 14.95, FLOOR + 0.5 + Math.floor(k / 2) * 0.5, -4.85 + (k % 2) * 0.5);   // bottles of water
    for (const z of [-12.2, -5.6]) {                                                    // misting fans on poles
      S.parts.push({ geo: CY(0.05, 0.08, 2.2, 12), color: 0x3a3d42, x: 11.2, y: FLOOR + 1.1, z });
      S.parts.push({ geo: CY(0.36, 0.36, 0.22, 24), color: 0xe8e8e8, x: 11.2, y: FLOOR + 2.3, z, rz: Math.PI / 2 }); S.block(11.2, z, 0.2, 0.2, FLOOR + 2.5);
    }
    sign(S.group, 'COOL-DOWN LOUNGE', '#17181b', '#ffffff', 3.2, 0.5, D - 0.12, FLOOR + 3.3, -9, -Math.PI / 2, { lit: true, px: 1024, sub: 'COLD TOWELS · ICED WATER · SIT DOWN' });
    let n = 0;
    const [x, z] = S.W(14.2, -4.6);
    amen.push({ x, z, r: 1.3, kind: 't15cool', label: '🧊 Press E — a cold towel and iced water', use: (c) => { n++; c.toast(n % 2 ? '🧊 Ahh. A cold towel round your neck and a bottle of iced water. Much better after the Texas sun!' : '💨 The misting fans blow a cool spray over you. Perfect.', 4500); } });
  }

  // the life-size Rosso Racing F2004 on its plinth behind a rope, and the photo spot in front
  {
    const CXo = 10.2;
    S.box(2.9, 0.25, 6.6, BLK, CXo, FLOOR + 0.125, 0); S.box(2.96, 0.04, 6.66, YEL, CXo, FLOOR + 0.27, 0);
    const car = buildF1Car({ model: 'f2004', number: 1, wheels: 'fixed', helmet: MSC.c });
    car.position.set(CXo, FLOOR + 0.29, 0); car.traverse((o) => { if (o.isMesh) o.castShadow = true; }); S.detail.add(car);   // (S.detail is in the site's frame; nose to +z)
    S.block(CXo, 0, 1.45, 3.3, FLOOR + 1.3);
    for (const z of [-3.2, -1.1, 1.1, 3.2]) { S.parts.push({ geo: CY(0.04, 0.04, 0.95, 12), color: 0xc9a227, x: 7.9, y: FLOOR + 0.48, z }); S.parts.push({ geo: CY(0.16, 0.18, 0.04, 16), color: 0xc9a227, x: 7.9, y: FLOOR + 0.02, z }); }
    for (const [z0, z1] of [[-3.2, -1.1], [1.1, 3.2]]) S.box(0.05, 0.05, z1 - z0, RED, 7.9, FLOOR + 0.85, (z0 + z1) / 2);
    S.block(7.9, -2.15, 0.1, 1.05, FLOOR + 0.95); S.block(7.9, 2.15, 0.1, 1.05, FLOOR + 0.95);
    sign(S.group, 'FERRARI F2004', '#dc0000', '#ffffff', 4, 0.8, D - 0.12, FLOOR + 3.0, 0, -Math.PI / 2, { lit: true, px: 2048, sub: '2004 · 15 WINS IN 18 RACES · MICHAEL SCHUMACHER' });
    shieldPlate(S, 1.2, D - 0.13, FLOOR + 1.6, -3.4, -Math.PI / 2); shieldPlate(S, 1.2, D - 0.13, FLOOR + 1.6, 3.4, -Math.PI / 2);
    S.box(0.6, 0.012, 0.6, YEL, 6.6, FLOOR + 0.01, 0);                                            // the photo spot's mark on the floor
    let shots = 0;
    const [x, z] = S.W(6.6, 0);
    amen.push({ x, z, r: 1.4, kind: 't15f2004', label: '📸 Press E — your photo with the F2004', use: (c) => {
      shots++;
      if (c.owns && !c.owns('t15_ferrari_f2004_photo')) { c.give('t15_ferrari_f2004_photo'); c.toast('📸 Flash! You and the Rosso Racing F2004, the 2004 championship car. The photo is in your backpack.', 6000); }
      else c.toast(['📸 Another great one! Thumbs up next to the F2004.', '📸 Click! This time pointing at the number 1.', '📸 Flash! A selfie with the rear wing.'][shots % 3], 4000);
    } });
  }

  // meet and greet with Fred Vasseur, the team principal (front right), in front of a red racing team wall
  {
    const VX = 5.2, VZ = 11.3;
    sign(S.group, 'MEET THE TEAM PRINCIPAL', '#dc0000', '#ffffff', 4.4, 0.8, VX, FLOOR + 2.9, W / 2 - 0.36, Math.PI, { lit: true, px: 2048, sub: 'FRED VASSEUR · racing team FERRARI' });
    shieldPlate(S, 1.0, VX - 3.0, FLOOR + 2.9, W / 2 - 0.37, Math.PI); shieldPlate(S, 1.0, VX + 3.0, FLOOR + 2.9, W / 2 - 0.37, Math.PI);
    person(S, { shirt: RED, pants: BLK, skin: SKIN[0], hair: 0xb8b4ac, shoes: 0x111111, shortSleeve: false }, VX, VZ, Math.PI, 0.65);
    S.box(1.6, 0.012, 1.0, YEL, VX, FLOOR + 0.01, VZ - 1.4);
    for (const z of [8.2, 6.6]) for (const xx of [VX - 1.0, VX + 1.0]) S.parts.push({ geo: CY(0.04, 0.04, 0.95, 12), color: 0xc9a227, x: xx, y: FLOOR + 0.48, z });   // the queue's posts
    for (const xx of [VX - 1.0, VX + 1.0]) { S.box(0.05, 0.05, 1.6, RED, xx, FLOOR + 0.85, 7.4); S.block(xx, 7.4, 0.08, 0.85, FLOOR + 0.95); }
    const LINES = [
      '"Ciao! Welcome to the Cool-Down Room. Did you see the car? Pure home base."',
      '"Turn 15 is a great place to watch: hard on the brakes, then back on the power. Our drivers love it."',
      '"The secret of a fast pit stop? Practice, practice, and 20 people who trust each other."',
      '"Keep cheering for the red cars on Sunday. We hear you from the pit wall!"',
    ];
    let met = 0;
    const [x, z] = S.W(VX, VZ - 1.4);
    amen.push({ x, z, r: 1.2, kind: 't15vasseur', label: '🤝 Press E — meet Fred Vasseur', use: (c) => {
      const line = LINES[met % LINES.length]; met++;
      if (c.owns && !c.owns('t15_ferrari_vasseur_photo')) { c.give('t15_ferrari_vasseur_photo'); c.toast(`🤝 Fred Vasseur shakes your hand. ${line} He signs a photo for you: it is in your backpack.`, 8000); }
      else c.toast(`🤝 Fred Vasseur: ${line}`, 6500);
    } });
  }

  // the Cool-Down Shop (back right): the shelf, the till and the clerk, selling through the shared cart
  {
    const st = buildStore(COOLDOWN_SHOP, { x0: D - 6.2, x1: D, z0: 4.4, z1: W / 2 - 0.35 }, { group: S.group, P: S.P, box: S.box, block: S.block, lights: S.lights, ceil: S.ceil, glass: S.glass });
    const [cx, cz] = S.W(st.center.x, st.center.z), where = { def: COOLDOWN_SHOP, x: cx, z: cz, r: 12 };
    for (const pr of st.products) {
      const [x, z] = S.W(pr.x, pr.z);
      amen.push({ x, z, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return env.labels && env.labels.item ? env.labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, COOLDOWN_SHOP, where) });
    }
    const [tx, tz] = S.W(st.till.x, st.till.z);
    amen.push({ x: tx, z: tz, r: 1.7, kind: 'shoptill', store: st, get label() { return env.labels && env.labels.till ? env.labels.till(COOLDOWN_SHOP) : `🧾 Press E — ${COOLDOWN_SHOP.name}`; }, use: (c) => c.shop.checkout(COOLDOWN_SHOP, where) });
  }

  for (const s of sites) s.finish();
  const [ccx, ccz] = pt(-10, -122);
  const near = (px, pz) => (Math.hypot(px - ccx, pz - ccz) < 120 ? amen : []);
  function update(dt) {
    if (openT > 0) { openT -= dt; if (openT <= 0) { openT = 0; gate.topY = GATE_TOP; } }
    const want = openT > 0 ? 1 : 0;
    if (slide !== want) {
      slide = want > slide ? Math.min(1, slide + dt * 2.2) : Math.max(0, slide - dt * 2.2);
      for (const L of leaves) L.m.position.z = L.sd * (DOORW / 4 + slide * (DOORW / 2 - 0.2));
    }
  }
  const spot = (() => { const [x, z] = pt(-8, -120); return { x, z }; })();
  const inside = (() => { const [x, z] = S.W(5, 0); return { x, z, y: gy + FLOOR }; })();
  return { group, amenities: amen, near, update, spot, inside, access, openDoor, env, gate, center: { x: ccx, z: ccz, y: gy } };
}
