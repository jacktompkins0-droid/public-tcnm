// monsterstand.js — the MONSTER TRUCK MERCH stand outside the Houston Monster Arena's south gate (the owner, 5 Dec
// 2026: "monster truck diecast at the monster truck show and Big Mart"). A little open-fronted shop between the gate and
// the ring railway's station, facing the walk from the station to the gate: die-cast monster trucks of the arena's own
// five trucks and the Monster Jam trucks (the same models Big Mart sells, bigboxgoods.js), show tees, caps, a foam
// finger and ear defenders. It sells through shop.js's shelf, cart and till like every other store (buildStore).
//
// Where: just outside the ring railway south-east of the arena station, x 2930..2942, z 1170..1178, the open front to
// the north (z 1170) facing the station and the gate; the ring railway passes 9 m north of it (z ~1161 there).
//   buildMonsterStand(scene) -> { near(x, z), setShopLabels(item, till), places, store }
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addBlocker, addWalkable, addInterior } from './world.js';
import { buildStore, extendShop } from './shop.js';
import { sign } from './terminal.js';
import { MONSTER_TRUCKS, monsterItem } from './bigboxgoods.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const FLOOR = 0.3;
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });

export const MONSTER_STORE = {
  id: 'monster_arena_merch', name: 'MONSTER TRUCK MERCH', col: 0xd23b2a, fg: '#f2c12e', clerk: 0x11203a,
  blurb: 'Die-cast monster trucks of the Houston Monster Arena\'s own trucks and the Monster Jam trucks, show tees and caps.',
  items: [
    ...MONSTER_TRUCKS.map((r) => monsterItem(r)),
    ...MONSTER_TRUCKS.slice(0, 5).map((r) => monsterItem(r, 1 / 64, 6)),
    { name: 'Houston Monster Arena Tee', emoji: '👕', price: 15, look: 'shirt', c: 0x11203a, a: 0xf2c12e, sub: 'Houston Monster Arena' },
    { name: 'Lone Star Crusher Tee', emoji: '👕', price: 15, look: 'shirt', c: 0x1b3a6b, a: 0xd23b2a, sub: 'Houston Monster Arena' },
    { name: 'Monster Arena Cap', emoji: '🧢', price: 12, look: 'cap', c: 0xd23b2a, a: 0xf2c12e },
    { name: 'Big Foam Finger', emoji: '☝️', price: 6, look: 'flag', c: 0xf2c12e, a: 0xd23b2a, sub: 'Number one fan!' },
    { name: 'Kids Ear Defenders', emoji: '🎧', price: 10, look: 'helmet', c: 0x1f78d1, a: 0xf2c12e, sub: 'Monster trucks are loud!' },
  ],
};
for (const x of MONSTER_STORE.items) x.sub = (x.sub ? x.sub + ' · ' : '') + 'Monster Truck Merch, Houston';
extendShop({ stores: [MONSTER_STORE] });

export function buildMonsterStand(scene) {
  const OX = 2936, OZ = 1170, RY = -Math.PI / 2, DEP = 8, WID = 12, c = Math.cos(RY), s = Math.sin(RY);   // frame: x in from the front (world +z), z across (world -x)
  const W = (x, z) => [OX + x * c + z * s, OZ - x * s + z * c];
  let G = -Infinity; for (let x = 0; x <= DEP; x += 2) for (let z = -WID / 2; z <= WID / 2; z += 3) { const [wx, wz] = W(x, z); G = Math.max(G, heightAt(wx, wz)); }
  const group = new THREE.Group(); group.position.set(OX, G, OZ); group.rotation.y = RY; scene.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const parts = [], lights = [], ceil = [];
  const P = (geo, color, x, y, z, ry = 0) => parts.push({ geo, color, x, y, z, ry });
  const box = (w, h, d, color, x, y, z) => parts.push({ geo: B(w, h, d), color, x, y, z });
  const block = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addBlocker(wx, wz, RY, hx, hz, G + top); };
  // the booth: floor slab, walls of corrugated red-and-navy panels, a flat roof out over the front, a lit fascia
  box(DEP + 1.2, FLOOR, WID, 0x9a958c, DEP / 2 - 0.6, FLOOR / 2, 0);
  { const [wx, wz] = W(DEP / 2 - 0.6, 0); addWalkable(wx, wz, RY, (DEP + 1.2) / 2, WID / 2, G + FLOOR); }
  { const [wx, wz] = W(DEP / 2, 0); addInterior(wx, wz, RY, DEP / 2, WID / 2 - 0.3, G + FLOOR, G + FLOOR + 4.2); }
  for (let k = 0; k < 7; k++) box(0.2, 4.2, WID / 7 - 0.03, k % 2 ? 0x11203a : 0xd23b2a, DEP + 0.1, FLOOR + 2.1, -WID / 2 + (k + 0.5) * WID / 7);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) box(DEP / 4 - 0.03, 4.2, 0.2, k % 2 ? 0x11203a : 0xd23b2a, (k + 0.5) * DEP / 4, FLOOR + 2.1, s * (WID / 2 - 0.1));
  block(DEP + 0.1, 0, 0.15, WID / 2, FLOOR + 4.2);
  for (const s of [-1, 1]) block(DEP / 2, s * (WID / 2 - 0.1), DEP / 2, 0.15, FLOOR + 4.2);
  box(DEP + 2.2, 0.3, WID + 0.4, 0x2b2d31, DEP / 2 - 1, FLOOR + 4.35, 0);
  for (let z = -WID / 2; z <= WID / 2; z += 0.6) box(0.42, 0.12, 0.3, (Math.round(z / 0.6) % 2) ? 0xf2c12e : 0x17181b, -0.9, FLOOR + 4.45, z);   // a chequered edge on the roof's front
  sign(group, 'die-casts · tees · caps · foam fingers', '#11203a', '#f2c12e', 6, 0.4, -1.12, FLOOR + 4.38, 0, -Math.PI / 2, { lit: true, px: 1024 });
  for (const s of [-1, 1]) { box(0.25, 4.2, 0.25, 0x3a3d42, 0.1, FLOOR + 2.1, s * (WID / 2 - 0.15)); }
  ceil.push({ geo: B(DEP - 0.3, 0.04, WID - 0.5), color: 0xffffff, x: DEP / 2, y: FLOOR + 4.18, z: 0 });
  for (let z = -WID / 2 + 2; z < WID / 2 - 1; z += 3) lights.push({ geo: B(DEP - 1.5, 0.05, 0.2), color: 0xfff6e0, x: DEP / 2, y: FLOOR + 4.14, z });
  // a monster truck tyre on its side by the door, as a step-up display
  P(new THREE.CylinderGeometry(0.98, 0.98, 0.9, 24), 0x17181b, -1.6, 0.45, -WID / 2 + 1.4); P(new THREE.CylinderGeometry(0.5, 0.5, 0.92, 18), 0xd0d3d8, -1.6, 0.45, -WID / 2 + 1.4);
  block(-1.6, -WID / 2 + 1.4, 1.0, 1.0, 0.9);
  // the shop itself: the shared shelf along the back wall, the counter and till at the end
  const host = { group, P, box, block, lights, ceil, glass: [] };
  const st = buildStore(MONSTER_STORE, { x0: 0.2, x1: DEP, z0: -WID / 2 + 0.3, z1: WID / 2 - 0.3 }, host);
  const [cxw, czw] = W(st.center.x, st.center.z), where = { def: MONSTER_STORE, x: cxw, z: czw, r: 14 };
  const amenities = [], labels = { item: null, till: null };
  for (const pr of st.products) { const [ax, az] = W(pr.x, pr.z); amenities.push({ x: ax, z: az, y: G + FLOOR, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return labels.item ? labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, MONSTER_STORE, where) }); }
  const [tx, tz] = W(st.till.x, st.till.z);
  amenities.push({ x: tx, z: tz, y: G + FLOOR, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(MONSTER_STORE) : `🧾 Press E — ${MONSTER_STORE.name}`; }, use: (c) => c.shop.checkout(MONSTER_STORE, where) });
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT)); group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
  return {
    store: st, amenities,
    near: (x, z) => (Math.hypot(x - cxw, z - czw) < 40 ? amenities : []),
    update: (x, z) => { detail.visible = Math.hypot(x - cxw, z - czw) < 160; },
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    places: [(() => { const [x, z] = W(-4, 0); return { name: 'Monster Truck Merch', x, z, kind: 'secret' }; })()],
  };
}
