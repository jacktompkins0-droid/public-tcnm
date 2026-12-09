// austinshops.js — downtown Austin's walk-in shops (the owner, 5 Dec 2026: "in Austin I want as many of those shops as
// possible to be able to actually sell stuff").
//
// austin.js picks every street-front lot that can hold a shop (a low or mid-rise building, not a tower, a front 8.5 to
// 30 m wide and 10 m or more deep: about two hundred of them) and starts that building one storey up (SHOP_STOREY). This
// file fills the ground storey: a glass shop front with a door, the store's name lit on the fascia, a lit room with a
// floor and ceiling, and inside the store itself: shop.js's shelf, prices, till and clerk along the back wall
// (buildStore), and display tables with more things on them in front. Everything is paid for through the same cart and
// checkout as the airports (coins, Apple Pay, cards) and goes in the backpack.
//
// What each store sells is austinstores.js. The four the owner asked for (FORMULA RACE WEAR, LE MANS DIECAST, ARTS &
// CRAFTS, F1 ART GALLERY) are the first four shops on 6th Street nearest Congress Avenue, and come round again with the
// others all over town.
//
// Speed: the outsides of all the shops (walls, floors, ceilings, glass, lights, fascias, signs) are a handful of merged
// meshes for the whole town. The insides (shelves, products, tables, clerk) are built only for the shops near you, one a
// frame, and taken down again when you walk away (their blockers stay, so building one twice adds nothing).
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { SITES } from './route.js';
import { addAddress } from './addresses.js';
import { AUSTIN_SHOP_LOTS, SHOP_STOREY } from './austin.js';
import { buildStore, productBaker, makeOf } from './shop.js';
import { signTex } from './terminal.js';
import { AUSTIN_STORES, FIRST_ON_SIXTH, ROTATION } from './austinstores.js';
import { mergeGeometries } from '../lib/addons/utils/BufferGeometryUtils.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const G = SITES.austin.ground;
const FL = 0.3, H = 3.9, S = SHOP_STOREY;                    // floor top, floor to ceiling, the whole storey (the building starts there)
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xd3d1ca });
const FLOOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a3a3a });   // (lit from inside, or it goes olive in the shade)
const FLOORS = [0xd9d3c6, 0xc9c1b2, 0xe3ded4, 0xb9a58a, 0xd0d4d8];
const BUILD_R = 70, DROP_R = 110, NEAR_R = 40;

// the frame of one shop: origin in the middle of its front at street level, x in from the front, z across it
function frameOf(lot) {
  const { x0, x1, z0, z1, front } = lot, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (front === 's') return { gx: cx, gz: z1, ry: Math.PI / 2, W: x1 - x0, D: z1 - z0 };
  if (front === 'n') return { gx: cx, gz: z0, ry: -Math.PI / 2, W: x1 - x0, D: z1 - z0 };
  if (front === 'e') return { gx: x1, gz: cz, ry: Math.PI, W: z1 - z0, D: x1 - x0 };
  return { gx: x0, gz: cz, ry: 0, W: z1 - z0, D: x1 - x0 };
}
const toWorld = (f) => { const c = Math.cos(f.ry), s = Math.sin(f.ry); return (x, z) => [f.gx + x * c + z * s, f.gz - x * s + z * c]; };

// which store goes on which lot: the owner's four on 6th Street nearest Congress Avenue, then the rest in turn
function assign(lots) {
  const sixth = lots.map((l, i) => ({ l, i })).filter(({ l }) => l.old).sort((a, b) => Math.abs((a.l.x0 + a.l.x1) / 2 - 1836) - Math.abs((b.l.x0 + b.l.x1) / 2 - 1836));
  const kinds = new Array(lots.length).fill(null);
  FIRST_ON_SIXTH.forEach((k, j) => { if (sixth[j]) kinds[sixth[j].i] = k; });
  let r = 0;
  for (let i = 0; i < lots.length; i++) if (!kinds[i]) kinds[i] = ROTATION[r++ % ROTATION.length];
  return kinds;
}

export function buildAustinShops(scene) {
  const root = new THREE.Group(); root.name = 'austinShops'; scene.add(root);
  const parts = [], glass = [], lights = [], ceil = [], floor = [], signs = new Map();
  const labels = { item: null, till: null };
  const kinds = assign(AUSTIN_SHOP_LOTS);
  const shops = AUSTIN_SHOP_LOTS.map((lot, i) => {
    if (lot.gone) return null;                                 // (a lot another building took over: austin.js OWN_BLOCKS)
    const f = frameOf(lot), def = AUSTIN_STORES[kinds[i]], W = toWorld(f);
    const shop = { i, lot, f, def, kind: kinds[i], W, built: null, blocked: false, amenities: [] };
    shell(shop, { parts, glass, lights, ceil, floor, signs });
    [shop.cx, shop.cz] = W(f.D / 2, 0);
    { const o0 = W(0, 0), o1 = W(-1, 0); addAddress({ id: 'aus_shop_' + i, kind: 'shop', name: `${def.name}, Austin`, x: shop.cx, z: shop.cz, door: W(-1.2, 0), out: [o1[0] - o0[0], o1[1] - o0[1]] }); }   // (addresses.js)
    return shop;
  }).filter(Boolean);

  // ---- the outsides of every shop, merged
  const add = (geo, mat, cast = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; m.userData.noCull = true; root.add(m); return m; };
  if (parts.length) add(mergeParts(parts), PART_MAT, true);
  if (glass.length) { const g = add(mergeParts(glass), GLASS_MAT); g.renderOrder = 2; g.userData.noAO = true; }
  if (lights.length) add(mergeParts(lights), LIGHT_MAT);
  if (ceil.length) add(mergeParts(ceil), CEIL_MAT);
  if (floor.length) add(mergeParts(floor), FLOOR_MAT);
  for (const [key, { geos, def }] of signs) {
    const colHex = '#' + def.col.toString(16).padStart(6, '0');
    const tex = signTex(def.name, colHex, def.fg, 2048, 256, undefined, null);
    add(mergeGeometries(geos), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })).name = 'sign:' + key;
  }

  // ---- the insides, built near you
  let tick = 0;
  function update(px, pz) {
    if ((tick = (tick + 1) % 8)) return;                       // (a few times a second is plenty)
    let best = null, bd = BUILD_R;
    for (const s of shops) {
      const d = Math.hypot(s.cx - px, s.cz - pz);
      if (s.built && d > DROP_R) takeDown(s);
      else if (!s.built && d < bd) { bd = d; best = s; }
    }
    if (best) fitOut(best);
  }
  function fitOut(shop) {
    const { f, def } = shop;
    const g = new THREE.Group(); g.position.set(f.gx, G, f.gz); g.rotation.y = f.ry;
    const detail = new THREE.Group(); g.add(detail); g.userData.detail = detail;
    const P = [], L = [], C = [];
    const host = {
      group: g, lights: L, ceil: C, glass: [],
      P: (geo, color, x, y, z, ry = 0) => P.push({ geo, color, x, y, z, ry }),
      box: (w, h, d, color, x, y, z) => P.push({ geo: B(w, h, d), color, x, y, z }),
      block: (x, z, hx, hz, top) => { if (shop.blocked) return; const [wx, wz] = shop.W(x, z); addBlocker(wx, wz, f.ry, hx, hz, G + top); },
    };
    // what is on the shelf (as many as fit along it) and what is on the tables in front
    const items = def.items, shelfLen = f.W - 0.7 - 5.0, nShelf = Math.max(3, Math.min(items.length, Math.floor(shelfLen / 0.42)));
    const start = (shop.i * 5) % items.length, order = items.map((_, k) => items[(start + k) % items.length]);
    const sdef = { ...def, items: order.slice(0, nShelf) };
    const bayD = f.D >= 12 ? 6.2 : 5.4;
    const st = buildStore(sdef, { x0: f.D - 0.3 - bayD, x1: f.D - 0.3, z0: -f.W / 2 + 0.35, z1: f.W / 2 - 0.35 }, host);
    const am = [], where = { def, x: shop.cx, z: shop.cz, r: Math.max(f.W, f.D) / 2 + 6 };
    const itemAm = (item, x, z) => { const [wx, wz] = shop.W(x, z); am.push({ x: wx, z: wz, r: 0.9, kind: 'shopitem', item, store: st, get label() { return labels.item ? labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (c) => c.shop.add(item, def, where) }); };
    for (const pr of st.products) itemAm(pr.item, pr.x, pr.z);
    { const [tx, tz] = shop.W(st.till.x, st.till.z); am.push({ x: tx, z: tz, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(def) : `🧾 Press E — ${def.name}`; }, use: (c) => c.shop.checkout(def, where) }); }
    // display tables between the door and the shelf: the rest of the store's things, three to a table (at most 16 tables)
    const rest = order.slice(nShelf), { show, finish } = productBaker(detail);
    const xa = 2.2, xb = f.D - 0.3 - bayD - 1.3, rows = [];
    for (let x = xa; x <= xb; x += 2.4) rows.push(x);
    const cols = []; for (let z = -f.W / 2 + 2.2; z <= f.W / 2 - 2.2; z += 3.4) if (Math.abs(z) > 1.6) cols.push(z);   // (not in the doorway's line)
    // (every table is laid out: past the end of the list it starts again, so a big shop is never bare)
    const pool = rest.length >= 3 ? rest : order;
    let k = 0, t = 0;
    for (const x of rows) for (const z of cols) {
      if (t++ >= 16) break;
      P.push({ geo: B(0.85, 0.78, 1.7), color: 0x6e4a2f, x, y: FL + 0.39, z }, { geo: B(0.9, 0.04, 1.75), color: def.col, x, y: FL + 0.8, z });
      host.block(x, z, 0.45, 0.88, FL + 0.82);
      for (let j = 0; j < 3; j++, k++) {
        const zz = z + (j - 1) * 0.55, item = pool[k % pool.length];
        show(makeOf(item)(), x, FL + 0.82, zz, -Math.PI / 2, 1);
        itemAm(item, x - 0.85, zz);
      }
    }
    if (def.id === 'atx_f1art') {                               // the gallery: paintings hung along both side walls
      const hang = def.items.filter((x) => x.look === 'painting');
      let h = 0;
      for (const sd of [-1, 1]) for (let x = 1.6; x < f.D - bayD - 1 && h < hang.length; x += 1.5, h++) {
        const p = makeOf(hang[(h + shop.i) % hang.length])(); p.scale.setScalar(1.6); p.position.set(x, FL + 1.25, sd * (f.W / 2 - 0.34)); p.rotation.y = sd > 0 ? Math.PI : 0; detail.add(p);
      }
    }
    finish();
    const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; m.receiveShadow = true; g.add(m);
    if (L.length) g.add(new THREE.Mesh(mergeParts(L), LIGHT_MAT));
    if (C.length) g.add(new THREE.Mesh(mergeParts(C), CEIL_MAT));
    root.add(g);
    shop.built = g; shop.blocked = true; shop.amenities = am; shop.clerk = st.clerk;
  }
  function takeDown(shop) {
    const g = shop.built; root.remove(g);
    g.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      const mt = o.material;
      if (mt && mt !== PART_MAT && mt !== LIGHT_MAT && mt !== CEIL_MAT && !mt.userData.shared) { if (mt.map && mt.map.image && mt.map.image.width === 4096) mt.map.dispose(); }   // (the price rail's own picture)
    });
    shop.built = null; shop.amenities = [];
  }
  const near = (x, z) => {
    if (x < 1440 || x > 2160 || z < 300 || z > 760) return [];
    const out = [];
    for (const s of shops) if (s.built && Math.abs(s.cx - x) < NEAR_R && Math.abs(s.cz - z) < NEAR_R) out.push(...s.amenities);
    return out;
  };
  const fx = {
    group: root, shops, update, near,
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    count: () => shops.length,
    byKind: () => shops.reduce((o, s) => { o[s.kind] = (o[s.kind] || 0) + 1; return o; }, {}),
    find: (kind) => shops.filter((s) => s.kind === kind).map((s) => ({ i: s.i, name: s.def.name, x: s.cx, z: s.cz, door: s.W(-1.5, 0), built: !!s.built })),
    fitOutNow: (i) => { if (!shops[i].built) fitOut(shops[i]); return shops[i].amenities.length; },
  };
  return fx;
}

// ---- one shop's outside: floor, walls, ceiling, glass front with a door, fascia and its sign. Blockers, the walkable
// floor and the room (the camera stays inside it) are added here once, for good.
function shell(shop, out) {
  const { f, def } = shop, { W: w, D } = f, W = shop.W;
  const put = (list, geo, color, x, y, z) => { const [wx, wz] = W(x, z); list.push({ geo, color, x: wx, y: G + y, z: wz, ry: f.ry }); };
  const block = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addBlocker(wx, wz, f.ry, hx, hz, G + top); };
  const wall = 0xe6e0d6, dark = 0x2b2d31;
  // floor, a step up from the pavement, and the slab over the ceiling
  put(out.floor, B(D, FL, w), FLOORS[shop.i % FLOORS.length], D / 2, FL / 2, 0);
  put(out.parts, B(D, S - FL - H, w), 0x8a8f96, D / 2, (FL + H + S) / 2, 0);
  put(out.ceil, B(D - 0.4, 0.04, w - 0.6), 0xffffff, D / 2, FL + H - 0.03, 0);
  for (let z = -w / 2 + 1.8; z < w / 2 - 1; z += 3) put(out.lights, B(Math.max(1, D - 2), 0.05, 0.2), 0xfff6e0, D / 2, FL + H - 0.07, z);
  // side walls and the back wall, with evenly lit linings inside
  for (const sd of [-1, 1]) {
    put(out.parts, B(D, S, 0.3), wall, D / 2, S / 2, sd * (w / 2 - 0.15)); block(D / 2, sd * (w / 2 - 0.15), D / 2, 0.2, S);
    put(out.ceil, B(D - 0.6, H - 0.1, 0.03), 0xffffff, D / 2, FL + H / 2, sd * (w / 2 - 0.32));
  }
  put(out.parts, B(0.3, S, w), wall, D - 0.15, S / 2, 0); block(D - 0.15, 0, 0.2, w / 2, S);
  put(out.ceil, B(0.03, H - 0.1, w - 0.7), 0xffffff, D - 0.32, FL + H / 2, 0);
  // the front: corner piers, a fascia in the store's colour with its name, glass each side of the door over a low stall riser
  const dw = w >= 12 ? 3.0 : 2.2, side = w / 2 - 0.4 - dw / 2, zc = dw / 2 + side / 2, GT = 3.25;
  for (const sd of [-1, 1]) put(out.parts, B(0.5, S, 0.4), dark, 0.05, S / 2, sd * (w / 2 - 0.2));
  put(out.parts, B(0.42, S - GT, w - 0.8), def.col, 0.05, (GT + S) / 2, 0);
  for (const sd of [-1, 1]) {
    put(out.parts, B(0.3, 0.75, side), dark, 0.12, 0.375, sd * zc);                                   // stall riser
    put(out.glass, B(0.04, GT - 0.75, side - 0.1), 0xffffff, 0.12, (GT + 0.75) / 2, sd * zc);
    put(out.parts, B(0.12, GT - 0.75, 0.1), dark, 0.12, (GT + 0.75) / 2, sd * (dw / 2 + 0.05));       // door posts
    if (side > 4) put(out.parts, B(0.1, GT - 0.75, 0.08), dark, 0.12, (GT + 0.75) / 2, sd * zc);   // a mullion in a long window
    block(0.12, sd * zc, 0.15, side / 2, S);
  }
  put(out.parts, B(0.14, 0.12, dw + 0.2), dark, 0.12, 2.65, 0);                                       // door head, glass over it
  put(out.glass, B(0.04, GT - 2.72, dw), 0xffffff, 0.12, (GT + 2.71) / 2, 0);
  put(out.floor, B(1.2, 0.012, dw - 0.2), 0x3a3d42, 0.75, FL + 0.007, 0);                             // door mat
  // the store's name on the fascia, out toward the street (one merged mesh per store kind)
  {
    const sw = Math.min(w - 1.6, 6.4), [sx, sz] = W(-0.17, 0);
    const geo = new THREE.PlaneGeometry(sw, sw / 8); geo.rotateY(f.ry - Math.PI / 2); geo.translate(sx, G + (GT + S) / 2, sz);
    if (!out.signs.has(shop.kind)) out.signs.set(shop.kind, { def, geos: [] });
    out.signs.get(shop.kind).geos.push(geo);
  }
  // walk in: the floor to stand on, and the room
  const [mx, mz] = W(D / 2, 0);
  addWalkable(mx, mz, f.ry, D / 2, w / 2, G + FL);
  addInterior(mx, mz, f.ry, D / 2 - 0.05, w / 2 - 0.3, G + FL, G + FL + H);
}
