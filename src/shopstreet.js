// shopstreet.js — SHOP STREET: a mall street on B2, under the Lower Level's big store, at Galveston Island and Austin.
//
// You come down in the glass lift at the east end of the Lower Level's walk. A lobby with the store directory opens
// onto an 8 m wide street with seven walk-in stores, each a room with a glass front and its name lit over it:
//
//   north side (toward the big store above):  F1 STORE (the widest, with a show car) · LE MANS DIECAST · TEXAS DIECAST ·
//                                             WILD ANIMALS DIECAST
//   south side (toward the Volt Motors test track): FRESH MARKET · TRAVEL ESSENTIALS · LONE STAR OUTFITTERS
//
// Every store is shop.js's buildStore (shelf, prices, till, clerk) along its back wall, so you pick things off the shelf
// with E and pay at the till as everywhere else; what they sell is in shopmore.js. In front of the shelf each store has
// its own displays (the F1 car, a podium of 1:8 Le Mans cars, a Texas table, a savanna of animal models, produce stands
// and fridges, a suitcase wall, clothes racks and mannequins).
//
// The street sits in lowerlevel.js's hall frame (x away from the terminal, z along it), on B2 at x 2..55, z -3..36: the
// half of B2 the Volt Motors test track (z -36..-6) does not use. buildShopStreet(ctx) is called by lowerlevel.js's build().
import * as THREE from 'three';
import { addInterior } from './world.js';
import { sign } from './terminal.js';
import { buildStore, productBaker, makeOf } from './shop.js';
import { SHOP_STREET } from './shopmore.js';
import { buildTeamRails } from './teamwear.js';
import { buildF1Car } from './gfx/f1car.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { animalParts } from './gfx/animals.js';
import { f1LogoCanvas, canvasTex } from './gfx/shopart.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3, BH = 5.5, UH = 4.4;                      // the street's height, a store's ceiling
export const STREET = { x0: 2, x1: 55, z0: -3, z1: 36, walk0: 12, walk1: 20, lift: { x: 52, z: -1.5 } };
const WHITE = 0xf1f0ec, STEEL = 0x4a4f57, CHROME = 0xc9ced4, DARK = 0x2b2d31, WOOD = 0x8a6a48, BLK = 0x17181b;
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b], HAIR = [0x1a1a1e, 0x6b3a1e, 0x3a2a1c, 0xc9a35a];
const texMat = new Map();
const picture = (key, draw, w, h, lit = true) => {
  if (!texMat.has(key)) { const t = canvasTex(key, draw); texMat.set(key, lit ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false, transparent: true }) : new THREE.MeshLambertMaterial({ map: t, transparent: true })); }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat.get(key));
};

// ctx: { b2 (group at the B2 frame's origin), HW (hall frame -> world), yaw, B2 (frame y), B2Y (walking floor), HY (Lower
// Level floor), H (the Lower Level hall's frame), amenities, hubId, makeFrame, shadowShell }
export function buildShopStreet(ctx) {
  const { b2, HW, yaw, B2, B2Y, HY, H, amenities, hubId, makeFrame, shadowShell } = ctx;
  const { x0, x1, z0, z1, walk0, walk1 } = STREET, xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, wid = x1 - x0, len = z1 - z0;
  const rng = mulberry32(hubId.length * 131 + 7);
  const R = makeFrame(b2, 0, 0, 0, HW, yaw, B2);
  const rigs = [], details = [];

  // ================================================================ the room: floor, walls, ceiling, lights
  R.box(wid + 0.6, 0.3, len + 0.6, 0xd9d5cc, xm, 0.15, zm);
  R.box(wid, 0.012, walk1 - walk0 - 0.6, 0xc9c4b8, xm, FLOOR + 0.006, (walk0 + walk1) / 2);                     // the street's darker band
  for (let x = x0 + 4; x < x1; x += 6) R.box(0.14, 0.014, walk1 - walk0 - 0.6, 0xb9b3a6, x, FLOOR + 0.008, (walk0 + walk1) / 2);
  R.roof.push({ geo: B(wid + 0.6, 0.5, len + 0.6), color: 0x8e9196, x: xm, y: FLOOR + BH + 0.25, z: zm });
  shadowShell(b2, wid + 1.2, BH + 1.2, len + 1.2, xm, FLOOR + BH / 2, zm);
  R.ceil.push({ geo: B(wid - 0.4, 0.04, walk1 - walk0 + 0.2), color: 0xf6f5f1, x: xm, y: FLOOR + BH - 0.02, z: (walk0 + walk1) / 2 });
  for (let x = x0 + 2.5; x < x1 - 1; x += 4) R.lights.push({ geo: B(0.25, 0.05, walk1 - walk0 - 1.5), color: 0xfff6e0, x, y: FLOOR + BH - 0.05, z: (walk0 + walk1) / 2 });
  for (const [wx, wz, ww, wl] of [[xm, z0 - 0.15, wid + 0.6, 0.3], [xm, z1 + 0.15, wid + 0.6, 0.3], [x0 - 0.15, zm, 0.3, len], [x1 + 0.15, zm, 0.3, len]]) {
    R.box(ww, BH, wl, WHITE, wx, FLOOR + BH / 2, wz); R.block(wx, wz, ww / 2, wl / 2, FLOOR + BH);
  }
  // the street's own interior (the stores add their own, lower ones)
  addInterior(...HW(xm, (walk0 + walk1) / 2), yaw, wid / 2, (walk1 - walk0) / 2 + 0.2, B2Y, B2 + FLOOR + BH);
  // over the shop fronts, from the stores' ceilings up to the street's: a bulkhead each side of the street
  for (const [z, s] of [[walk1 + 0.3, 1], [walk0 - 0.3, -1]]) R.box(s > 0 ? wid : 42, BH - UH, 0.2, WHITE, s > 0 ? xm : x0 + 21, FLOOR + UH + (BH - UH) / 2, z);

  // ================================================================ the lobby at the east end, where the lift comes down
  {
    const lx0 = 44.15, lz1 = walk0 - 0.2;
    R.box(x1 - lx0, 0.012, lz1 - z0, 0xe3ded2, (lx0 + x1) / 2, FLOOR + 0.006, (z0 + lz1) / 2);
    addInterior(...HW((lx0 + x1) / 2, (z0 + lz1) / 2), yaw, (x1 - lx0) / 2, (lz1 - z0) / 2, B2Y, B2 + FLOOR + BH);
    R.ceil.push({ geo: B(x1 - lx0, 0.04, lz1 - z0), color: 0xf6f5f1, x: (lx0 + x1) / 2, y: FLOOR + BH - 0.02, z: (z0 + lz1) / 2 });
    for (let z = z0 + 2; z < lz1; z += 3.5) R.lights.push({ geo: B(x1 - lx0 - 2, 0.05, 0.25), color: 0xfff6e0, x: (lx0 + x1) / 2, y: FLOOR + BH - 0.05, z });
    liftShaft(R, STREET.lift.x, STREET.lift.z, BH);
    sign(R.group, 'SHOP STREET', '#16324f', '#ffffff', 6.0, 0.9, x1 - 0.2, FLOOR + 4.3, 5.2, -Math.PI / 2, { lit: true, sub: 'B2 · seven stores' });
    // the store directory: a lit board, the stores in order along the street
    const names = ['F1 STORE', 'LE MANS DIECAST', 'TEXAS DIECAST', 'WILD ANIMALS DIECAST', '', 'LONE STAR OUTFITTERS', 'TRAVEL ESSENTIALS', 'FRESH MARKET'];
    const board = picture('ss-directory', () => directoryCanvas(names), 2.4, 3.2);
    board.position.set(46.2, FLOOR + 1.85, 4.2); board.rotation.y = Math.PI / 2; R.detail.add(board);
    R.box(0.25, 3.5, 2.6, DARK, 46.0, FLOOR + 1.75, 4.2); R.block(46.0, 4.2, 0.2, 1.35, FLOOR + 3.5);
    for (const z of [7.6, 9.6]) bench(R, 50.5, z, 0);
    planter(R, 54.0, 10.6); planter(R, 54.0, -1.9 + 3.4);
  }

  // ================================================================ the stores
  const north = [[37, 55, SHOP_STREET.f1, 'f1'], [25.33, 37, SHOP_STREET.lemans, 'lemans'], [13.67, 25.33, SHOP_STREET.texas, 'texas'], [2, 13.67, SHOP_STREET.animals, 'animals']];
  const south = [[2, 18, SHOP_STREET.fresh, 'fresh'], [18, 31, SHOP_STREET.travel, 'travel'], [31, 44, SHOP_STREET.clothes, 'clothes']];
  // partitions between stores (once each), from the shop front to the back wall, up to the store ceiling
  for (const x of [13.67, 25.33, 37]) { R.box(0.3, UH, z1 - walk1, WHITE, x, FLOOR + UH / 2, (walk1 + z1) / 2); R.block(x, (walk1 + z1) / 2, 0.15, (z1 - walk1) / 2, FLOOR + UH); }
  for (const x of [18, 31, 44]) { R.box(0.3, UH, walk0 - z0, WHITE, x, FLOOR + UH / 2, (z0 + walk0) / 2); R.block(x, (z0 + walk0) / 2, 0.15, (walk0 - z0) / 2, FLOOR + UH); }
  for (const [xa, xb, def, kind] of north) storeRoom(makeFrame(b2, (xa + xb) / 2, walk1 + 0.2, -Math.PI / 2, HW, yaw, B2), def, kind, xb - xa, z1 - walk1 - 0.2);
  for (const [xa, xb, def, kind] of south) storeRoom(makeFrame(b2, (xa + xb) / 2, walk0 - 0.2, Math.PI / 2, HW, yaw, B2), def, kind, xb - xa, walk0 - 0.2 - z0);

  // ================================================================ the street: benches, planters, people
  for (const x of [8, 20, 32]) { bench(R, x, 14.6, 0); planter(R, x + 3.2, 14.6); }
  for (let i = 0; i < 4; i++) {
    const x = 6 + i * 10.5 + rng() * 2, z = 16.6 + (rng() - 0.5) * 2.4;
    shopper(R, x, z, rng() * Math.PI * 2, rng, i % 3 === 0);
  }
  R.finish();

  // ================================================================ the lift on the Lower Level, and its amenities
  liftShaft(H, STREET.lift.x, STREET.lift.z, 5.4);
  sign(H.group, 'SHOP STREET  ↓  B2', '#16324f', '#ffffff', 3.6, 0.55, STREET.lift.x - 1.2, FLOOR + 3.15, STREET.lift.z, -Math.PI / 2, { lit: true, px: 1024, sub: 'F1 Store · Diecast · Fresh Market · Travel · Clothes' });
  const [ux, uz] = HW(STREET.lift.x - 2.0, STREET.lift.z), [dx, dz] = HW(STREET.lift.x - 2.0, STREET.lift.z);
  amenities.push({ x: ux, z: uz, y: HY, r: 1.8, kind: 'lowerlift', hubId, label: '🛗 Press E — lift down to B2: SHOP STREET (F1 Store, diecast, Fresh Market, travel, clothes)',
    use: (c) => { c.moveTo(dx, B2Y, dz); c.toast('🛗 *ding* B2: Shop Street. Seven stores: walk along a shelf and press E to pick something.', 5000); } });
  amenities.push({ x: dx, z: dz, y: B2Y, r: 1.8, kind: 'lowerlift', hubId, label: '🛗 Press E — lift up to the Lower Level',
    use: (c) => { c.moveTo(ux, HY, uz); c.toast('🛗 *ding* Lower Level.', 3000); } });

  details.push(R.detail);
  // the models and people down here are drawn only while you are on B2 (from the Lower Level or the terminal the floor hides them)
  let shown = true;
  function update(viewer) {
    const on = !!viewer && viewer.y != null && viewer.y < HY - 1.5;
    if (on !== shown) { shown = on; for (const d of details) d.visible = on; }
  }
  update(null);
  return { rigs, update };

  // ---------------------------------------------------------------- one store: a room with a glass front, the shelf at the back
  // F: its frame (origin at the middle of the front, x into the store, z across). w across, d deep.
  function storeRoom(F, def, kind, w, d) {
    const door = Math.min(4.4, w * 0.36), side = (w - door) / 2, hw = w / 2 - 0.15;
    F.box(d, 0.008, 2 * hw, kind === 'f1' ? 0x2b2d31 : kind === 'fresh' ? 0xe8e2d2 : 0xe9e6de, d / 2, FLOOR + 0.004, 0);   // the store's floor
    F.ceil.push({ geo: B(d - 0.1, 0.04, 2 * hw - 0.1), color: 0xffffff, x: d / 2, y: FLOOR + UH - 0.02, z: 0 });
    for (let z = -hw + 1.6; z < hw - 1; z += 2.6) F.lights.push({ geo: B(d - 1.6, 0.05, 0.18), color: 0xfff6e0, x: d / 2, y: FLOOR + UH - 0.05, z });
    for (const sd of [-1, 1]) F.ceil.push({ geo: B(d - 0.4, UH - 0.3, 0.03), color: 0xffffff, x: d / 2, y: FLOOR + UH / 2, z: sd * (hw - 0.02) });   // evenly lit side walls
    addInterior(...F.toW(d / 2, 0), yaw + (F.group.rotation.y), d / 2, hw, B2Y, B2 + FLOOR + UH);
    // the front: glass each side of the doorway, mullions, a sill, the lit name over it
    for (const sd of [-1, 1]) {
      const zc = sd * (door / 2 + side / 2);
      F.glass.push({ geo: B(0.05, UH - 0.6, side - 0.3), color: 0xffffff, x: 0.05, y: FLOOR + 0.3 + (UH - 0.6) / 2, z: zc });
      F.box(0.22, 0.3, side - 0.15, 0x8a8f96, 0.05, FLOOR + 0.15, zc);
      for (let k = 0; k <= Math.round(side / 2.5); k++) F.box(0.1, UH - 0.6, 0.1, STEEL, 0.05, FLOOR + 0.3 + (UH - 0.6) / 2, sd * door / 2 + sd * k * (side - 0.3) / Math.round(side / 2.5));
      F.block(0.05, zc, 0.12, side / 2, FLOOR + UH);
    }
    F.box(0.3, 0.3, w, STEEL, 0.05, FLOOR + UH - 0.15, 0);                                        // the head over the front
    F.box(0.12, BH - UH - 0.1, w - 0.4, def.col, -0.06, FLOOR + UH + (BH - UH) / 2, 0);           // fascia, against the bulkhead
    if (def.f1logo) {                                                                             // the F1 logo, lit, with FORMULA 1 STORE beside it
      const logo = picture('ss-f1logo', () => f1LogoCanvas({ words: false, w: 1024, h: 400 }), 2.6, 1.0);
      logo.position.set(-0.16, FLOOR + UH + 0.55, -2.2); logo.rotation.y = -Math.PI / 2; F.detail.add(logo);
      sign(F.group, 'OFFICIAL STORE', '#15151e', '#ffffff', 4.4, 0.6, -0.16, FLOOR + UH + 0.55, 2.4, -Math.PI / 2, { lit: true, px: 1024 });
    } else sign(F.group, def.name, '#' + def.col.toString(16).padStart(6, '0'), def.fg, Math.min(w - 1.2, def.name.length * 0.42 + 1.5), 0.7, -0.16, FLOOR + UH + 0.55, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the shelf, the till and the clerk at the back (shop.js), and its amenities
    const st = buildStore(def, { x0: d - 6.2, x1: d, z0: -hw, z1: hw }, F);
    wire(F, st);
    // what stands in front of the shelf
    const baker = productBaker(F.detail); details.push(F.detail);
    DISPLAY[kind](F, baker, w, d - 6.2, def);
    baker.finish();
    if (kind === 'f1') {                                                                          // the teams' jackets and hoodies on two rails (teamwear.js)
      const { spots } = buildTeamRails(F, { x: d - 6.2 - 1.6, face: 1, floor: FLOOR });
      const where = { def, x: 0, z: 0, r: 0 }; [where.x, where.z] = F.toW(st.center.x, st.center.z); where.r = st.half + 6;
      for (const sp of spots) {
        const [x, z] = F.toW(sp.x, sp.z), item = sp.item;
        amenities.push({ x, z, y: B2Y, r: 0.6, kind: 'shopitem', hubId, item, store: st, label: `🛒 Press E — ${item.name} (${item.price ? item.price + '🪙' : 'FREE'})`, use: (c) => c.shop.add(item, def, where) });
      }
    }
    F.finish();
  }
  function wire(F, st) {
    const [cx, cz] = F.toW(st.center.x, st.center.z), where = { def: st.def, x: cx, z: cz, r: st.half + 6 };
    for (const pr of st.products) {
      const [x, z] = F.toW(pr.x, pr.z);
      amenities.push({ x, z, y: B2Y, r: 0.95, kind: 'shopitem', hubId, item: pr.item, store: st, label: `🛒 Press E — ${pr.item.name} (${pr.item.price ? pr.item.price + '🪙' : 'FREE'})`, use: (c) => c.shop.add(pr.item, st.def, where) });
    }
    const [tx, tz] = F.toW(st.till.x, st.till.z);
    amenities.push({ x: tx, z: tz, y: B2Y, r: 1.7, kind: 'shoptill', hubId, store: st, label: `🧾 Press E — pay at ${st.def.name}`, use: (c) => c.shop.checkout(st.def, where) });
  }
}

// ---------------------------------------------------------------- the displays in front of each store's shelf
// F: the store's frame, baker: productBaker for its models, w: across, D: the depth in front of the shelf (x 0..D)
const table = (F, x, z, l, wd, h, col = WOOD, top = 0xe8e2d2) => { F.box(wd, h - 0.04, l, col, x, FLOOR + (h - 0.04) / 2, z); F.box(wd + 0.06, 0.04, l + 0.06, top, x, FLOOR + h - 0.02, z); F.block(x, z, wd / 2 + 0.05, l / 2 + 0.05, FLOOR + h + 0.3); };
const plinth = (F, x, z, r, h, col, rim) => { F.P(CY(r, r + 0.05, h, 40), col, x, FLOOR + h / 2, z); if (rim) F.P(new THREE.TorusGeometry(r - 0.02, 0.025, 8, 48), rim, x, FLOOR + h, z, 0, Math.PI / 2); F.block(x, z, r * 0.8, r * 0.8, FLOOR + h + 0.5); };
const glassCase = (F, x, z, lx, lz, h = 1.0) => {                  // a glass-topped display case on a dark base, lx by lz
  F.box(lx, 0.8, lz, DARK, x, FLOOR + 0.4, z); F.glass.push({ geo: B(lx, h - 0.8, lz), color: 0xffffff, x, y: FLOOR + 0.8 + (h - 0.8) / 2, z });
  F.lights.push({ geo: B(lx - 0.1, 0.02, lz - 0.1), color: 0xfff6e0, x, y: FLOOR + h - 0.02, z }); F.block(x, z, lx / 2 + 0.05, lz / 2 + 0.05, FLOOR + h + 0.2);
  return FLOOR + 0.8;
};
const mannequin = (F, x, z, face, look) => {
  const rig = makeRig(); dressRig(rig, { skin: 0xdedad2, hair: 0xdedad2, shoes: 0x1c1c20, pants: 0x2b2f36, ...look }); rig.root.scale.setScalar(0.63);
  const g = new THREE.Group(); g.add(rig.root); g.position.set(x, FLOOR + 0.06, z); g.rotation.y = face; animateHuman(rig, { speed: 0 }, 0); F.detail.add(g);
  F.P(CY(0.25, 0.27, 0.06, 24), CHROME, x, FLOOR + 0.03, z); F.block(x, z, 0.3, 0.3, FLOOR + 1.9);
};
const DISPLAY = {
  f1(F, baker, w, D) {
    // the show car on a black plinth, nose toward the door's side, with the logo wall behind it on the side wall
    const car = buildF1Car({ base: BLK, accent: F1R, style: 1, number: 1, helmet: F1R, wheels: 'fixed' });
    car.position.set(D * 0.5, FLOOR + 0.25, -w / 2 + 4.6); F.detail.add(car);
    F.box(2.6, 0.24, 6.4, BLK, D * 0.5, FLOOR + 0.12, -w / 2 + 4.6); F.box(2.62, 0.03, 6.42, F1R, D * 0.5, FLOOR + 0.23, -w / 2 + 4.6); F.block(D * 0.5, -w / 2 + 4.6, 1.35, 3.25, FLOOR + 1.2);
    const wall = picture('ss-f1wall', () => f1LogoCanvas({ words: 'FORMULA 1 STORE', bg: '#15151e', w: 1024, h: 512 }), 4.0, 2.0, true);
    wall.position.set(D * 0.5, FLOOR + 2.4, -w / 2 + 0.21); F.detail.add(wall);
    // mannequins in F1 tees and caps by the door, and a cap wall on the other side wall
    mannequin(F, 1.4, w / 2 - 1.6, -Math.PI / 2, { shirt: BLK, hatStyle: 'cap', hatColor: F1R });
    mannequin(F, 1.4, w / 2 - 3.0, -Math.PI / 2, { shirt: 0xf4f4f4, hatStyle: 'cap', hatColor: BLK });
    F.box(D - 1.5, 2.0, 0.06, 0x2b2d31, D * 0.5 + 0.5, FLOOR + 1.9, w / 2 - 0.22);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) { const x = 1.8 + k * (D - 2.5) / 7, y = FLOOR + 1.1 + r * 0.6; F.box(0.12, 0.02, 0.18, CHROME, x, y, w / 2 - 0.3); baker.show(makeOf({ look: 'f1cap', c: [BLK, F1R, 0xf4f4f4][(k + r) % 3], a: [F1R, 0xf4f4f4, F1R][(k + r) % 3] })(), x, y + 0.01, w / 2 - 0.36, Math.PI, 1); }
    // a table of folded tees in the middle
    table(F, D * 0.55, 2.0, 2.4, 1.2, 0.85, BLK, 0x2b2d31);
    for (let k = 0; k < 6; k++) baker.show(makeOf({ look: 'shirt', c: [BLK, 0xf4f4f4, 0xc8102e][k % 3], a: F1R })(), D * 0.55 + (k % 2 ? 0.25 : -0.25), FLOOR + 0.87, 1.2 + Math.floor(k / 2) * 0.8, -Math.PI / 2, 1);
  },
  lemans(F, baker, w, D) {
    // a turning podium with three 1:8 hypercars, a "24" wall, glass cases of the 1:43s
    plinth(F, D * 0.5, 0, 1.4, 0.5, BLK, 0xc9a227);
    [[0xd40000, 0xf2d000, 0], [0xf4f4f4, 0xd40000, 2.1], [0xf2c400, 0xd40000, 4.2]].forEach(([c, s, a]) => {
      const m = makeOf({ look: 'roadmodel', c, a: null, o: { type: 'super', k: 1 / 8, stripe: s } })();
      baker.show(m, D * 0.5 + Math.cos(a) * 0.75, FLOOR + 0.5, Math.sin(a) * 0.75, a + Math.PI / 2, 1);
    });
    const wall = picture('ss-24', () => bigText('24', 'HEURES DU MANS', '#1c3d82', '#ffffff'), 3.2, 1.6, false);
    wall.position.set(D * 0.5, FLOOR + 2.6, w / 2 - 0.21); wall.rotation.y = Math.PI; F.detail.add(wall);
    const y = glassCase(F, D * 0.5, -w / 2 + 0.6, D - 1.6, 0.7);
    for (let k = 0; k < 8; k++) baker.show(makeOf(SHOP_STREET.lemans.items[k])(), D * 0.5 - (D - 2) / 2 + k * (D - 2) / 7, y, -w / 2 + 0.6, 0, 18 / 43);
  },
  texas(F, baker, w, D) {
    // a big table laid out as Texas roads, with the models driving on it; a Lone Star flag on the wall
    table(F, D * 0.5, 0, 4.0, 2.2, 0.85, 0x6e4a2f, 0xc9b98a);
    F.box(0.12, 0.004, 3.8, 0x3a3d42, D * 0.5 - 0.3, FLOOR + 0.852, 0); F.box(2.0, 0.004, 0.12, 0x3a3d42, D * 0.5, FLOOR + 0.852, 0.6);
    const pick = SHOP_STREET.texas.items;
    [[0, -0.3, -1.2, 0], [1, -0.3, 0.2, Math.PI], [3, 0.4, 0.6, Math.PI / 2], [5, -0.3, 1.4, 0], [11, 0.6, -1.3, 0.4]].forEach(([i, dx, dz, ry]) => baker.show(makeOf(pick[i])(), D * 0.5 + dx, FLOOR + 0.856, dz, ry, i === 11 ? 1.4 : 1));
    const flag = picture('ss-texflag', texasFlag, 2.7, 1.8, true);
    flag.position.set(D * 0.5, FLOOR + 2.5, w / 2 - 0.21); flag.rotation.y = Math.PI; F.detail.add(flag);
    const y = glassCase(F, D * 0.5, -w / 2 + 0.6, D - 1.6, 0.7);
    for (let k = 0; k < 6; k++) baker.show(makeOf(pick[[0, 1, 2, 4, 6, 7][k]])(), D * 0.5 - (D - 2.2) / 2 + k * (D - 2.2) / 5, y, -w / 2 + 0.6, 0, 1);
  },
  animals(F, baker, w, D) {
    // a savanna: a low rocky platform with big models of the animals (1:10), a backdrop, grass tufts; never a snake
    F.P(CY(2.0, 2.2, 0.35, 32), 0xc9a66a, D * 0.5, FLOOR + 0.175, 0); F.block(D * 0.5, 0, 1.75, 1.75, FLOOR + 0.9);
    const rk = mulberry32(17);
    for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 1.2 + rk() * 0.6; F.P(new THREE.IcosahedronGeometry(0.08 + rk() * 0.08, 0), 0x8a7a64, D * 0.5 + Math.cos(a) * r, FLOOR + 0.37, Math.sin(a) * r); }
    for (let i = 0; i < 18; i++) { const a = rk() * 6.28, r = rk() * 1.8; F.P(CY(0.0, 0.05, 0.12, 5), 0x9aa04a, D * 0.5 + Math.cos(a) * r, FLOOR + 0.41, Math.sin(a) * r); }
    [['elephant', -0.6, -0.7, 0.6], ['giraffe', 0.8, 0.5, -0.4], ['zebra', -0.5, 0.9, 2.2], ['lion', 0.5, -1.0, 1.4], ['rhino', 0.9, -0.2, 3.6]].forEach(([k, dx, dz, ry]) => {
      const parts = animalParts(k, 0).map((p) => ({ geo: p.geo.scale(0.16, 0.16, 0.16), color: p.color }));
      const m = new THREE.Mesh(mergeParts(parts), PART_MAT); baker.show(m, D * 0.5 + dx, FLOOR + 0.35, dz, ry, 1);
    });
    const back = picture('ss-savanna', savanna, D - 1.2, 2.2, false);
    back.position.set(D * 0.5, FLOOR + 2.3, w / 2 - 0.21); back.rotation.y = Math.PI; F.detail.add(back);
    const y = glassCase(F, D * 0.5, -w / 2 + 0.6, D - 1.6, 0.7);
    ['bison', 'longhorn', 'moose', 'polar', 'grizzly', 'hippo', 'rhino', 'tiger'].forEach((k, i) => baker.show(makeOf({ look: 'animal', o: { kind: k } })(), D * 0.5 - (D - 2) / 2 + i * (D - 2) / 7, y, -w / 2 + 0.6, 0, 1));
  },
  fresh(F, baker, w, D) {
    // two rows of tilted produce crates, a bread rack, and two glass-door fridges along the side wall
    const items = SHOP_STREET.fresh.items;
    for (const [z0, list] of [[-3.8, [0, 1, 2, 3, 4, 5]], [1.8, [6, 7, 8, 9, 10, 11]]]) {
      F.box(1.4, 0.75, 4.2, 0x6e5236, D * 0.5, FLOOR + 0.375, z0 + 1.0); F.block(D * 0.5, z0 + 1.0, 0.75, 2.15, FLOOR + 1.1);
      list.forEach((i, k) => {
        const z = z0 - 0.7 + k * 0.7 + (k > 2 ? 0.0 : 0), x = D * 0.5 + (k % 2 ? 0.32 : -0.32);
        F.box(0.6, 0.03, 0.6, 0xd2b07a, x, FLOOR + 0.765, z);                                       // a light wooden crate on the stand
        for (const sd of [-1, 1]) { F.box(0.6, 0.12, 0.03, 0xc9a46a, x, FLOOR + 0.81, z + sd * 0.285); F.box(0.03, 0.12, 0.54, 0xc9a46a, x + sd * 0.285, FLOOR + 0.81, z); }
        baker.show(makeOf(items[i])(), x, FLOOR + 0.78, z, 0, 1.3);
      });
    }
    for (const z of [-w / 2 + 0.55]) {                                     // the fridges
      F.box(D - 1.4, 2.1, 0.9, 0xdfe2e6, D * 0.5, FLOOR + 1.05, z); F.block(D * 0.5, z, (D - 1.4) / 2, 0.45, FLOOR + 2.1);
      F.glass.push({ geo: B(D - 1.6, 1.8, 0.03), color: 0xffffff, x: D * 0.5, y: FLOOR + 1.1, z: z + 0.46 });
      F.lights.push({ geo: B(D - 1.7, 0.03, 0.03), color: 0xeaf6ff, x: D * 0.5, y: FLOOR + 1.95, z: z + 0.3 });
      for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) baker.show(makeOf(items[[12, 13, 14, 15][(k + r) % 4]])(), D * 0.5 - (D - 2) / 2 + k * (D - 2) / 9, FLOOR + 0.35 + r * 0.55, z + 0.1, 0, 1);
      for (let r = 0; r < 3; r++) F.box(D - 1.6, 0.02, 0.7, 0xc9ced4, D * 0.5, FLOOR + 0.34 + r * 0.55, z + 0.05);
    }
    sign(F.group, 'PICKED THIS MORNING', '#2e7d46', '#ffffff', 3.0, 0.45, D * 0.5, FLOOR + 3.4, w / 2 - 0.21, Math.PI, { lit: true, px: 1024 });
  },
  travel(F, baker, w, D) {
    // a stepped platform of suitcases, a stand of neck pillows, a world-map wall
    F.box(1.6, 0.3, 3.6, 0xdfe2e6, D * 0.45, FLOOR + 0.15, -0.6); F.box(1.0, 0.3, 3.6, 0xdfe2e6, D * 0.45 + 0.3, FLOOR + 0.45, -0.6); F.block(D * 0.45, -0.6, 0.85, 1.85, FLOOR + 1.4);
    [0x1d2738, 0xc8102e, 0x2e9e4f, 0xf2c12e, 0x1f78d1, 0xff6fb5].forEach((c, i) => baker.show(makeOf({ look: 'suitcase', c, a: 0x2b2f36 })(), D * 0.45 + (i < 3 ? -0.45 : 0.3), FLOOR + (i < 3 ? 0.3 : 0.6), -1.8 + (i % 3) * 1.2, -Math.PI / 2, 1));
    F.P(CY(0.03, 0.03, 1.8, 10), CHROME, D * 0.45, FLOOR + 0.9, 2.6); F.P(CY(0.3, 0.32, 0.04, 20), CHROME, D * 0.45, FLOOR + 0.02, 2.6); F.block(D * 0.45, 2.6, 0.32, 0.32, FLOOR + 1.8);
    for (let k = 0; k < 6; k++) baker.show(makeOf({ look: 'neckpillow', c: [0x1f78d1, 0x8a8f96, 0xff6fb5, 0x2e9e4f, 0xf2c12e, 0x5a2f8f][k] })(), D * 0.45 + Math.cos(k) * 0.12, FLOOR + 0.6 + k * 0.2, 2.6 + Math.sin(k) * 0.12, k, 1);
    const map = picture('ss-worldmap', worldMap, D - 1.4, 2.0, false);
    map.position.set(D * 0.5, FLOOR + 2.3, w / 2 - 0.21); map.rotation.y = Math.PI; F.detail.add(map);
  },
  clothes(F, baker, w, D) {
    // two clothes racks with shirts on hangers, a table of folded tees, two mannequins in the window
    for (const z of [-3.0, 3.0]) {
      F.P(CY(0.02, 0.02, 2.4, 8), CHROME, D * 0.5, FLOOR + 1.55, z, 0, 0, Math.PI / 2);
      for (const dx of [-1.15, 1.15]) F.P(CY(0.02, 0.02, 1.55, 8), CHROME, D * 0.5 + dx, FLOOR + 0.78, z);
      F.block(D * 0.5, z, 1.25, 0.35, FLOOR + 1.6);
      for (let k = 0; k < 11; k++) { const c = [0x002868, 0xbf0a30, 0xf4f4f4, 0x36b3a8, 0xf2932e, 0x2e7d46, 0x8a8f96][(k + (z > 0 ? 3 : 0)) % 7]; F.box(0.5, 0.7, 0.04, c, D * 0.5 - 1.0 + k * 0.2, FLOOR + 1.15, z, Math.PI / 2); F.box(0.03, 0.08, 0.03, CHROME, D * 0.5 - 1.0 + k * 0.2, FLOOR + 1.52, z); }
    }
    table(F, D * 0.5, 0, 2.0, 1.1, 0.8, WOOD, 0xe8e2d2);
    for (let k = 0; k < 4; k++) baker.show(makeOf(SHOP_STREET.clothes.items[k])(), D * 0.5 + (k % 2 ? 0.25 : -0.25), FLOOR + 0.82, -0.4 + Math.floor(k / 2) * 0.8, -Math.PI / 2, 1);
    mannequin(F, 1.2, -w / 2 + 1.6, -Math.PI / 2, { shirt: 0x002868, pants: 0x3a5a8a, hatStyle: 'cowboy', hatColor: 0x8a5a32 });
    mannequin(F, 1.2, w / 2 - 1.6, -Math.PI / 2, { shirt: 0x36b3a8, pants: 0x8a7a5a, hatStyle: 'sunhat', hatColor: 0xd9c7a0 });
  },
};
const F1R = 0xe10600;

// ---------------------------------------------------------------- small things
function liftShaft(F, x, z, h) {                                        // a glass lift: shaft, doors facing -x, a call button
  F.glass.push({ geo: B(2.2, h, 2.2), color: 0xffffff, x, y: FLOOR + h / 2, z });
  for (const [dx, dz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) F.box(0.1, h, 0.1, STEEL, x + dx, FLOOR + h / 2, z + dz);
  F.box(0.12, 2.2, 1.2, 0xc9ced4, x - 1.12, FLOOR + 1.1, z); F.box(0.02, 2.2, 0.02, 0x6e7177, x - 1.19, FLOOR + 1.1, z);   // the doors
  F.box(0.06, 0.12, 0.08, 0xf2c12e, x - 1.15, FLOOR + 1.1, z - 0.8);
  F.block(x, z, 1.15, 1.15, FLOOR + h);
}
function bench(F, x, z, ry) { F.box(2.0, 0.08, 0.5, WOOD, x, FLOOR + 0.46, z, ry); for (const s of [-1, 1]) F.box(0.08, 0.42, 0.45, STEEL, x + s * 0.85, FLOOR + 0.21, z, ry); F.block(x, z, 1.0, 0.3, FLOOR + 0.9); }
function planter(F, x, z) { F.box(1.2, 0.6, 1.2, 0x8a8f96, x, FLOOR + 0.3, z); F.P(new THREE.IcosahedronGeometry(0.6, 1), 0x2e7d46, x, FLOOR + 1.05, z); F.block(x, z, 0.65, 0.65, FLOOR + 1.6); }
function shopper(F, x, z, face, rng, bag) {
  const rig = makeRig();
  dressRig(rig, { skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 4)], shirt: [0x2a5bd7, 0xc0392b, 0x2e9e4f, 0xf2c12e, 0x5a2f8f, 0xf4f4f4][Math.floor(rng() * 6)], pants: [0x232a3a, 0x3a5a8a, 0x6e6a5e][Math.floor(rng() * 3)], shoes: 0x1c1c20 });
  rig.root.scale.setScalar(0.6 + rng() * 0.06);
  const g = new THREE.Group(); g.add(rig.root); g.position.set(x, FLOOR, z); g.rotation.y = face; animateHuman(rig, { speed: 0 }, 0); F.detail.add(g);
  if (bag) { const b = new THREE.Mesh(mergeParts([{ geo: B(0.3, 0.32, 0.1), color: 0xe10600, y: 0 }, { geo: B(0.2, 0.02, 0.02), color: 0x17181b, y: 0.2 }]), PART_MAT); b.position.set(0.32, 0.55, 0); g.add(b); }
}

// ---------------------------------------------------------------- pictures
function directoryCanvas(names) {
  const c = document.createElement('canvas'); c.width = 600; c.height = 800; const g = c.getContext('2d');
  g.fillStyle = '#16324f'; g.fillRect(0, 0, 600, 800); g.fillStyle = '#ffffff'; g.textAlign = 'center';
  g.font = 'bold 54px "Segoe UI", Verdana, sans-serif'; g.fillText('SHOP STREET', 300, 80); g.font = '30px "Segoe UI", Verdana, sans-serif'; g.fillText('B2 · STORE DIRECTORY', 300, 124);
  g.fillStyle = '#f2c12e'; g.fillRect(40, 150, 520, 4);
  g.textAlign = 'left';
  const rows = [['LEFT SIDE ←', null], ...names.slice(0, 4).map((n) => [n, '#ffffff']), ['RIGHT SIDE →', null], ...names.slice(5).map((n) => [n, '#ffffff'])];
  rows.forEach(([n, col], i) => {
    const y = 205 + i * 62;
    if (!col) { g.fillStyle = '#9fd0ff'; g.font = 'bold 28px "Segoe UI", Verdana, sans-serif'; g.fillText(n, 50, y); return; }
    g.fillStyle = '#ffffff'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText(n, 80, y);
  });
  g.fillStyle = '#9fd0ff'; g.font = '24px "Segoe UI", Verdana, sans-serif'; g.fillText('🛗 Lift to the Lower Level: here', 50, 770);
  return c;
}
function bigText(big, small, bg, fg) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 1024, 512); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'italic 900 320px "Segoe UI", Verdana, sans-serif'; g.fillText(big, 512, 220); g.font = 'bold 64px "Segoe UI", Verdana, sans-serif'; g.fillText(small, 512, 440);
  return c;
}
function texasFlag() {
  const c = document.createElement('canvas'); c.width = 900; c.height = 600; const g = c.getContext('2d');
  g.fillStyle = '#002868'; g.fillRect(0, 0, 300, 600); g.fillStyle = '#ffffff'; g.fillRect(300, 0, 600, 300); g.fillStyle = '#bf0a30'; g.fillRect(300, 300, 600, 300);
  g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 46 : 120, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(150 + Math.cos(a) * r, 300 + Math.sin(a) * r); } g.closePath(); g.fill();
  return c;
}
function savanna() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 340); sky.addColorStop(0, '#f2a24a'); sky.addColorStop(1, '#f7d9a0'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#f9e7b0'; g.beginPath(); g.arc(760, 250, 70, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b89a5a'; g.fillRect(0, 340, 1024, 172);
  g.fillStyle = '#4a3a22';                                                    // acacia trees
  for (const [x, s] of [[180, 1], [520, 0.7], [880, 0.85]]) { g.fillRect(x - 6 * s, 340 - 110 * s, 12 * s, 110 * s); g.beginPath(); g.ellipse(x, 340 - 120 * s, 110 * s, 26 * s, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff'; g.font = 'bold 44px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText('WILD ANIMALS · DIE-CAST', 512, 470);
  return c;
}
function worldMap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#9fd0ef'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#e9e2c8';
  const land = [[[120, 90], [330, 70], [360, 170], [290, 250], [220, 240], [170, 180]], [[260, 270], [330, 280], [320, 420], [270, 440]], [[460, 80], [600, 70], [620, 150], [520, 170], [470, 140]],
    [[480, 190], [600, 190], [590, 360], [520, 380]], [[620, 80], [900, 90], [880, 230], [700, 240], [640, 180]], [[800, 330], [900, 320], [910, 400], [820, 410]]];
  for (const poly of land) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
  g.strokeStyle = '#c8102e'; g.lineWidth = 4; g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(250, 200); g.quadraticCurveTo(400, 60, 540, 120); g.stroke(); g.beginPath(); g.moveTo(250, 200); g.quadraticCurveTo(560, 330, 820, 360); g.stroke();
  g.setLineDash([]); g.fillStyle = '#c8102e'; for (const [x, y] of [[250, 200], [540, 120], [820, 360]]) { g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#16324f'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.fillText('WHERE WILL YOU GO NEXT?', 512, 480);
  return c;
}
