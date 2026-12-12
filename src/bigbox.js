// bigbox.js — the two big city stores you walk into and shop in (the owner, 5 Dec 2026): a WALMART SUPERCENTER on
// the north edge of downtown Houston and a TARGET north of downtown Austin, beside the Bandera road. What they sell is
// in bigboxgoods.js.
//
// One shared builder (buildBigBox) makes either store from a spec: a one-storey box 7.5 m high with a parapet and the
// store's sign, glass entrance vestibules, a car park with marked bays, lamps, cart corrals and parked cars; inside, a
// polished floor under a white ceiling with rows of lights, checkout lanes with their lit numbers and a cashier each,
// carts by the doors, an action alley, aisles of gondola shelving (5 shelves a side, each aisle numbered and named
// over its end), endcaps, produce tables, coolers along the back wall and the big things (bikes, TVs) on a platform
// along one side wall. Shoppers with carts stand about.
//
// Shopping: every facing on a shelf is a place to press E (the thing goes in the cart, shop.js), every checkout lane
// pays (coins, Phone Pay, cards: main.js sends the till through applepay.js), and walking out of the doors with things
// not paid for puts them back. What you buy goes in the backpack and can go on the display shelves at home.
//
// Frame of a store: x runs in from the front wall (x = 0) to the back (x = D), z across (-W/2 .. W/2), y up from the
// levelled ground G. W(x, z) gives world x, z. The land under each store and its car park is levelled by route.js
// FIELD_LEVELS ('walmart', 'target').
//
//   buildBigBoxStores(scene) -> { stores, places, near(x, z), update(dt, x, z), setShopLabels(item, till), checkClear() }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { addLamp } from './gfx/nightlights.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { makeOf } from './shop.js';
import { WALMART_STORE, TARGET_STORE, WALMART_DEPTS, TARGET_DEPTS, HOMEDEPOT_STORE, HOMEDEPOT_DEPTS, stockOf } from './bigboxgoods.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.15;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });       // evenly lit inside surfaces (ceilings, walls, floor)
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c];
const BUILD_R = 260, SHOW_R = 190;

// ------------------------------------------------------------------ the two stores
// lot: the car park in the store's frame (x < 0 is in front of the store), clear of everything round it
export const BIGBOX_SITES = {
  // Houston: x 2594..2642, z 1277..1335, its front to the east; the car park x 2642..2694 (the Christmas place's fence
  // stands at x 2702, downtown's north street at z 1350, the railway at z ~1256)
  walmart: { def: WALMART_STORE, depts: WALMART_DEPTS, brand: 'walmart', gx: 2642, gz: 1306, ry: Math.PI, G: 2.6, W: 58, D: 48, H: 7.5,
    entrances: [-19, 19], lot: { x0: -52, x1: -1, z0: -28, z1: 28 }, place: 'Big Mart Supercenter (Houston)' },
  // Austin: x 1800..1842, z 196..268, its front to the west; the car park x 1748..1799 beside the Bandera road (x 1740);
  // downtown's north row of buildings starts at z 305
  target: { def: TARGET_STORE, depts: TARGET_DEPTS, brand: 'target', gx: 1800, gz: 232, ry: 0, G: 2.0, W: 72, D: 42, H: 7.5,
    entrances: [-22], lot: { x0: -52, x1: -1, z0: -60, z1: 62 }, place: 'Red Store (Austin)' },
  // Houston: THE HOME DEPOT (homedepot.js adds its Design Center and the delivery yard behind): x 2918..2962,
  // z 1362..1418, its front to the west over a car park x 2889..2917; east of downtown (whose avenues end at x 2856)
  homedepot: { def: HOMEDEPOT_STORE, depts: HOMEDEPOT_DEPTS, brand: 'homedepot', gx: 2918, gz: 1390, ry: 0, G: 2.6, W: 56, D: 44, H: 8,
    entrances: [-18, 18], lot: { x0: -29, x1: -1, z0: -28, z1: 28 }, place: 'The Tool and Lumber (Houston)' },
  // SAN ANTONIO's retail park, south-east of the station on its own level pad at 11 m (route.js FIELD_LEVELS 'saretail',
  // x 583..807, z 1286..1490), all three fronts to the west over their car parks (9 Dec 2026, the owner asked for all three)
  walmart_sa: { def: WALMART_STORE, depts: WALMART_DEPTS, brand: 'walmart', gx: 640, gz: 1329, ry: 0, G: 11, W: 58, D: 48, H: 7.5,
    entrances: [-19, 19], lot: { x0: -52, x1: -1, z0: -28, z1: 28 }, place: 'Big Mart Supercenter (San Antonio)' },
  target_sa: { def: TARGET_STORE, depts: TARGET_DEPTS, brand: 'target', gx: 760, gz: 1336, ry: 0, G: 11, W: 72, D: 42, H: 7.5,
    entrances: [-22], lot: { x0: -50, x1: -1, z0: -36, z1: 36 }, place: 'Red Store (San Antonio)' },
  homedepot_sa: { def: HOMEDEPOT_STORE, depts: HOMEDEPOT_DEPTS, brand: 'homedepot', gx: 720, gz: 1450, ry: 0, G: 11, W: 56, D: 44, H: 8,
    entrances: [-18, 18], lot: { x0: -29, x1: -1, z0: -28, z1: 28 }, place: 'The Tool and Lumber (San Antonio)' },
};
// each store's own colours and words
const LOOKS = {
  walmart: { brand: 0x0071ce, css: '#0071ce', acc: 0xffc220, wall: 0xd8d4cb, wall2: 0x9aa0a6, vest: 0x2a6fd6, pants: 0x23324a, seed: 0x3a1f, seed2: 91, pw: 36, ent: (ez) => (ez < 0 ? 'Grocery & Pharmacy' : 'Home & Pickup'), cool: 'Dairy · Drinks · Frozen', big: 'Bikes · TVs' },
  target: { brand: 0xcc0000, css: '#cc0000', acc: 0xffffff, wall: 0xd9ccb4, wall2: 0xb7a68a, vest: 0xcc0000, pants: 0xb5a27a, seed: 0x7a29, seed2: 92, pw: 30, ent: () => 'Welcome', cool: 'Market · Drinks', big: 'Bikes · TVs' },
  homedepot: { brand: 0xf96302, css: '#f96302', acc: 0xffffff, wall: 0xd6d0c4, wall2: 0x8f8a80, vest: 0xf96302, pants: 0x2b3a55, seed: 0x4d1e, seed2: 93, pw: 22, ent: (ez) => (ez < 0 ? 'Design Center · Pro Desk' : 'Garden Center'), cool: 'Cold Drinks', big: 'Big Things' },
};

// ------------------------------------------------------------------ drawn things: the logos, the floor tiles
function logoTex(brand) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  if (brand === 'homedepot') {
    // the orange square with THE HOME DEPOT stacked in it (the sign is drawn on a 4:1 canvas: the square in the middle)
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 1024, 256);
    const x0 = 384, s = 256; g.fillStyle = '#f96302'; g.fillRect(x0, 0, s, s);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(x0 + s / 2, s / 2); g.rotate(-Math.PI / 4);
    g.font = '900 42px "Arial Black", Arial, sans-serif'; g.fillText('THE', 0, -66); g.font = '900 64px "Arial Black", Arial, sans-serif'; g.fillText('HOME', 0, -10); g.fillText('DEPOT', 0, 56);
    g.restore();
    const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; return t2;
  }
  if (brand === 'walmart') {
    g.fillStyle = '#0071ce'; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = '#ffffff'; g.font = '700 170px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Big Mart', 70, 132);
    const cx = 900, cy = 128; g.fillStyle = '#ffc220';                  // the spark: six rounded petals
    for (let i = 0; i < 6; i++) { g.save(); g.translate(cx, cy); g.rotate(i * Math.PI / 3); g.beginPath(); g.ellipse(0, -52, 15, 34, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
  } else {
    g.fillStyle = '#efe6d6'; g.fillRect(0, 0, 1024, 256);
    const cx = 150, cy = 128;
    g.fillStyle = '#cc0000'; g.beginPath(); g.arc(cx, cy, 108, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#efe6d6'; g.beginPath(); g.arc(cx, cy, 72, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#cc0000'; g.beginPath(); g.arc(cx, cy, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#cc0000'; g.font = '800 150px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('TARGET', 300, 136);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let floorTex = null;
function floorTexture() {
  if (floorTex) return floorTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const k = (i * 7 + j * 3) % 5, v = 236 - k * 3; g.fillStyle = `rgb(${v},${v - 1},${v - 4})`; g.fillRect(i * 64, j * 64, 64, 64);
    g.fillStyle = 'rgba(120,118,112,0.35)'; g.fillRect(i * 64, j * 64, 64, 1.5); g.fillRect(i * 64, j * 64, 1.5, 64);
  }
  floorTex = new THREE.CanvasTexture(c); floorTex.colorSpace = THREE.SRGBColorSpace; floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.anisotropy = 8;
  return floorTex;
}

// ------------------------------------------------------------------ products on the shelves: baked
// Every product shown in a store is copied from one template per thing (made once) into one mesh per material, so a
// whole store's thousands of products draw in a handful of calls. Only turns about y and even scaling are used.
const TPL = new Map();
function template(key, make) {
  if (TPL.has(key)) return TPL.get(key);
  const obj = make(); obj.updateMatrixWorld(true);
  const byMat = new Map(), box = new THREE.Box3().setFromObject(obj);
  obj.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
    if (!byMat.has(m.material)) byMat.set(m.material, []); byMat.get(m.material).push(g);
  });
  const parts = [];
  for (const [mat, gs] of byMat) {
    const cat = (name, sz) => { if (!gs.every((g) => g.attributes[name])) return null; let n = 0; for (const g of gs) n += g.attributes[name].count; const a = new Float32Array(n * sz); let o = 0; for (const g of gs) { const at = g.attributes[name]; for (let i = 0; i < at.count; i++) for (let c = 0; c < sz; c++) a[o++] = at.array[i * at.itemSize + c]; } return a; };
    parts.push({ mat, pos: cat('position', 3), nor: cat('normal', 3), col: cat('color', 3), uv: cat('uv', 2) });
    for (const g of gs) g.dispose();
  }
  const t = { parts, w: box.max.x - box.min.x, h: box.max.y - box.min.y, d: box.max.z - box.min.z };
  TPL.set(key, t); return t;
}
function bakery() {
  const byMat = new Map();
  const put = (t, x, y, z, ry, k = 1) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const p of t.parts) { if (!byMat.has(p.mat)) byMat.set(p.mat, []); byMat.get(p.mat).push({ p, x, y, z, c, s, k }); }
  };
  const finish = (group) => {
    for (const [mat, list] of byMat) {
      let n = 0; for (const e of list) n += e.p.pos.length / 3;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), hasCol = list.every((e) => e.p.col), hasUv = list.every((e) => e.p.uv);
      const col = hasCol ? new Float32Array(n * 3) : null, uv = hasUv ? new Float32Array(n * 2) : null;
      let o = 0, ou = 0;
      for (const { p, x, y, z, c, s, k } of list) {
        const P = p.pos, N = p.nor;
        for (let i = 0; i < P.length; i += 3) {
          const px = P[i] * k, py = P[i + 1] * k, pz = P[i + 2] * k;
          pos[o + i] = x + px * c + pz * s; pos[o + i + 1] = y + py; pos[o + i + 2] = z - px * s + pz * c;
          nor[o + i] = N[i] * c + N[i + 2] * s; nor[o + i + 1] = N[i + 1]; nor[o + i + 2] = -N[i] * s + N[i + 2] * c;
        }
        if (col) col.set(p.col, o);
        if (uv) { uv.set(p.uv, ou); ou += p.uv.length; }
        o += P.length;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uv) geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.castShadow = false; m.receiveShadow = true; group.add(m);
    }
    byMat.clear();
  };
  return { put, finish };
}
const heroOf = (x) => template('h:' + x.id, () => makeOf(x)());
const stockTplOf = (x) => template('s:' + x.id, () => stockOf(x)());

// ------------------------------------------------------------------ a shopping cart (1.0 m long, basket top at 1.0 m)
function cartParts(handle, x = 0, y = 0, z = 0, ry = 0) {
  const W = 0x9aa1aa, P = [], c = Math.cos(ry), s = Math.sin(ry);
  const add = (geo, color, lx, ly, lz) => P.push({ geo, color, x: x + lx * c + lz * s, y: y + ly, z: z - lx * s + lz * c, ry });
  for (const sx of [-0.24, 0.24]) for (const sz of [-0.4, 0.36]) { add(CY(0.05, 0.05, 0.03, 10), 0x2b2f36, sx, 0.06, sz); }
  for (const sx of [-0.22, 0.22]) add(B(0.03, 0.03, 0.9), W, sx, 0.13, -0.02);
  add(B(0.48, 0.02, 0.8), W, 0, 0.62, 0.0);                                                  // basket floor
  for (const sx of [-0.26, 0.26]) add(B(0.015, 0.38, 0.82), W, sx, 0.81, 0.0);                // sides (wire, seen as one grey sheet)
  add(B(0.54, 0.38, 0.015), W, 0, 0.81, 0.41); add(B(0.5, 0.36, 0.015), W, 0, 0.8, -0.41);   // front, back
  for (const sx of [-0.25, 0.25]) add(B(0.025, 0.6, 0.025), W, sx, 0.4, -0.42);              // back legs
  add(B(0.58, 0.04, 0.04), handle, 0, 1.03, -0.5);                                           // the handle
  for (const sx of [-0.25, 0.25]) add(B(0.02, 0.06, 0.1), W, sx, 1.0, -0.45);
  add(B(0.5, 0.015, 0.012), handle, 0, 1.0, 0.42);                                           // a coloured rim
  return P;
}

// ------------------------------------------------------------------ one store
function buildBigBox(scene, sp) {
  const { gx, gz, ry, G, W, D, H, def } = sp, cs = Math.cos(ry), sn = Math.sin(ry);
  const Wd = (x, z) => [gx + x * cs + z * sn, gz - x * sn + z * cs];
  const root = new THREE.Group(); root.position.set(gx, G, gz); root.rotation.y = ry; scene.add(root);
  const detail = new THREE.Group(); root.add(detail); detail.visible = false;
  const LK = LOOKS[sp.brand], rng = mulberry32(LK.seed);
  const parts = [], glass = [], lights = [], ceil = [], foot = [];
  const P = (geo, color, x, y, z, r = 0) => parts.push({ geo, color, x, y, z, ry: r });
  const box = (w, h, d, color, x, y, z) => parts.push({ geo: B(w, h, d), color, x, y, z });
  const block = (x, z, hx, hz, top, name) => { const [wx, wz] = Wd(x, z); addBlocker(wx, wz, ry, hx, hz, G + top); if (name) foot.push([name, x - hx, z - hz, x + hx, z + hz]); };
  const isW = sp.brand === 'walmart', isT = sp.brand === 'target', BRAND = LK.brand, ACC = LK.acc, CSS = LK.css;
  const WALL = LK.wall, WALL2 = LK.wall2;
  const amenities = [], labels = { item: null, till: null };
  const [cxW, czW] = Wd(D / 2, 0), where = { def, x: cxW, z: czW, r: Math.max(W, D) / 2 + 4 };

  // ---- the car park in front: asphalt, white bay lines, islands with lamps, cart corrals, parked cars ----
  const L = sp.lot;
  {
    const quad = (x0, z0, x1, z1, kind, lift, tint) => {
      const pts = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => Wd(x, z)), tile = GROUND_TILE[kind];
      const c = new THREE.Color(tint), pos = [], uv = [], col = [];
      for (const [wx, wz] of pts) { pos.push(wx, G + lift, wz); uv.push(wx / tile, wz / tile); col.push(c.r, c.g, c.b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals();
      const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; scene.add(m);
    };
    quad(L.x0, L.z0, L.x1, L.z1, 'asphalt', 0.07, 0x5d6066);
    quad(-6, -W / 2 - 1, 0, W / 2 + 1, 'paving', 0.2, 0xc9c4ba);                                       // the sidewalk along the front
    box(0.25, 0.2, W + 2, 0xa8a49c, -6, 0.1, 0);                                                       // its kerb
    // double rows of 2.7 x 5.5 m bays every 17 m (a 6 m drive between), the aisles running along z; a walk kept clear
    // from each door; a cart corral and lamp posts on the line between the two rows of a double row
    const bays = [], dbl = [];
    for (let x = -9.5; x - 11 >= L.x0 - 0.5; x -= 17) dbl.push(x - 5.5);
    const r2 = mulberry32(LK.seed2);
    dbl.forEach((xm, i) => {
      const cz = L.z0 + (L.z1 - L.z0) * (i % 2 ? 0.68 : 0.32);
      for (const sd of [-1, 1]) for (let z = L.z0 + 3; z + 2.7 <= L.z1 - 3; z += 2.7) {
        const zc = z + 1.35; box(5.5, 0.012, 0.1, 0xf2f2ee, xm + sd * 2.75, 0.08, z);
        if (sp.entrances.some((e) => Math.abs(zc - e) < 4.2) || Math.abs(zc - cz) < 2.2) continue;
        bays.push({ x: xm + sd * 2.75, z: zc, flip: r2() < 0.5 });
      }
      for (const z of [L.z0 + 1.2, L.z1 - 1.2]) { box(11, 0.18, 1.6, 0xa8a49c, xm, 0.09, z); box(10.6, 0.05, 1.2, 0x4f7d3a, xm, 0.2, z); }
      for (let z = L.z0 + 12; z < L.z1 - 6; z += 26) {                                                   // lamp posts down the middle
        if (Math.abs(z - cz) < 3) continue;
        P(CY(0.09, 0.13, 9.5, 10), 0x5b6068, xm, 4.75, z); box(1.8, 0.14, 0.4, 0x5b6068, xm, 9.5, z); for (const s of [-1, 1]) box(0.6, 0.12, 0.35, 0xfff6e0, xm + s * 0.75, 9.4, z);
        for (const s of [-1, 1]) { const [qx, qz] = Wd(xm + s * 0.75, z); addLamp(qx, G + 9.3, qz, { ground: G + 0.1 }); }
        block(xm, z, 0.18, 0.18, 9.5, 'lamp post');
      }
      for (const s of [-1, 1]) box(4.2, 0.05, 0.05, 0x8a8f96, xm, 0.95, cz + s * 0.8);
      for (const s of [-1, 1]) for (const e of [-2.1, 2.1]) P(CY(0.04, 0.04, 1.0, 8), 0x8a8f96, xm + e, 0.5, cz + s * 0.8);
      box(0.06, 1.7, 1.7, BRAND, xm - 2.1, 1.0, cz);
      sign(detail, 'CART RETURN', CSS, '#ffffff', 1.5, 0.4, xm - 2.16, 1.3, cz, -Math.PI / 2, { px: 512 });
      for (let k = 0; k < 4; k++) parts.push(...cartParts(BRAND, xm + 1.2 - k * 0.32, 0.0, cz, -Math.PI / 2));
      block(xm, cz, 2.2, 0.9, 1.1, 'cart corral');
    });
    // parked cars: about two in three bays taken, nose in or backed in
    const types = ['sedan', 'suv', 'pickup', 'electric', 'coupe', 'van'], fleets = new Map();
    for (const b of bays) {
      if (r2() > 0.62) continue;
      const t = types[Math.floor(r2() * types.length)], [wx, wz] = Wd(b.x, b.z);
      if (!fleets.has(t)) fleets.set(t, []);
      fleets.get(t).push({ x: wx, y: G + 0.08, z: wz, yaw: ry + Math.PI / 2 + (b.flip ? Math.PI : 0) + (r2() - 0.5) * 0.06, color: ROADCAR_COLORS[Math.floor(r2() * ROADCAR_COLORS.length)] });
      block(b.x, b.z, 2.4, 0.95, 1.5, 'parked car');
    }
    for (const [t, list] of fleets) scene.add(roadCarFleet(t, list));
  }

  // ---- the building: walls with the entrance gaps, parapet, roof, the sign ----
  const T = 0.35, ENT = 3.2;                                                                             // wall thickness, half door gap
  {
    // front wall in pieces between the entrances
    const gaps = sp.entrances.map((z) => [z - ENT, z + ENT]).sort((a, b) => a[0] - b[0]);
    let z = -W / 2;
    for (const [a, b] of [...gaps, [W / 2, W / 2]]) {
      if (a - z > 0.1) { box(T, H, a - z, WALL, T / 2, H / 2, (z + a) / 2); block(T / 2, (z + a) / 2, T / 2 + 0.05, (a - z) / 2, H); }
      z = b;
    }
    for (const [a, b] of gaps) box(T, H - 4.6, b - a, WALL, T / 2, 4.6 + (H - 4.6) / 2, (a + b) / 2);   // over the doors
    box(T, H, W, WALL, D - T / 2, H / 2, 0); block(D - T / 2, 0, T / 2 + 0.05, W / 2, H);
    for (const s of [-1, 1]) { box(D, H, T, WALL, D / 2, H / 2, s * (W / 2 - T / 2)); block(D / 2, s * (W / 2 - T / 2), D / 2, T / 2 + 0.05, H); }
    // a darker plinth and the coloured band along the top, all round
    box(0.06, 1.0, W, WALL2, -0.03, 0.5, 0); box(0.06, 0.9, W, BRAND, -0.03, H - 0.9, 0);
    for (const s of [-1, 1]) { box(D, 1.0, 0.06, WALL2, D / 2, 0.5, s * (W / 2 + 0.03)); box(D, 0.9, 0.06, BRAND, D / 2, H - 0.9, s * (W / 2 + 0.03)); }
    box(0.06, 1.0, W, WALL2, D + 0.03, 0.5, 0);
    // the roof (flat, with rooftop units), and the raised parapet with the sign over the middle of the front
    box(D + 0.4, 0.5, W + 0.4, 0x7d8085, D / 2, H + 0.25, 0);
    for (let i = 0; i < 6; i++) { const ux = 8 + (i % 3) * 13, uz = -W / 4 + Math.floor(i / 3) * W / 2; box(3, 1.4, 2.2, 0xb9bdc2, ux, H + 1.2, uz); box(1.2, 0.2, 1.2, 0x5b6068, ux, H + 2.0, uz); }
    const pw = LK.pw;
    box(1.2, 3.2, pw, WALL, -0.4, H + 1.4, 0); box(1.25, 0.3, pw + 0.1, WALL2, -0.4, H + 3.05, 0);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.8, pw * 0.2), new THREE.MeshBasicMaterial({ map: logoTex(sp.brand), toneMapped: false, transparent: sp.brand === 'homedepot', alphaTest: 0.5 }));
    logo.position.set(-1.02, H + 1.5, 0); logo.rotation.y = -Math.PI / 2; root.add(logo);
    if (sp.brand === 'homedepot') { logo.geometry = new THREE.PlaneGeometry(28, 7); logo.position.y = H - 0.6; }   // the orange square, 7 m
    // entrance vestibules: glass boxes 4 m out from the wall with a canopy, the doors open at the front
    for (const ez of sp.entrances) {
      for (const s of [-1, 1]) { glass.push({ geo: B(4, 3.4, 0.05), color: 0xffffff, x: -2, y: FLOOR + 1.7, z: ez + s * 3.2 }); box(4, 0.12, 0.14, 0x3a3d42, -2, FLOOR + 3.45, ez + s * 3.2); block(-2, ez + s * 3.2, 2, 0.12, 3.6, 'vestibule glass'); }
      for (const s of [-1, 1]) for (const zz of [ez + s * 1.6, ez + s * 3.2]) box(0.14, 3.5, 0.14, 0x3a3d42, -4, FLOOR + 1.75, zz);
      for (const s of [-1, 1]) glass.push({ geo: B(0.05, 3.3, 1.5), color: 0xffffff, x: -4, y: FLOOR + 1.7, z: ez + s * 2.4 });
      for (const s of [-1, 1]) block(-4, ez + s * 2.4, 0.1, 0.8, 3.6);
      box(6, 0.4, 7.4, BRAND, -3.5, FLOOR + 3.75, ez); box(4.2, FLOOR, 6.4, 0xb9b6ae, -2, FLOOR / 2, ez);
      const [vx, vz] = Wd(-2, ez); addWalkable(vx, vz, ry, 2.1, 3.2, G + FLOOR);
      sign(root, LK.ent(ez), CSS, '#ffffff', 4.6, 0.5, -6.52, FLOOR + 3.75, ez, -Math.PI / 2, { lit: true, px: 1024 });
      foot.push(['vestibule area', -4, ez - 3.2, 0, ez + 3.2]);
      if (isT) for (let k = -3; k <= 3; k++) { if (Math.abs(k) < 2) continue; P(new THREE.SphereGeometry(0.42, 18, 12), 0xcc0000, -6.8, 0.42, ez + k * 1.6); const [bx, bz] = Wd(-6.8, ez + k * 1.6); addBlocker(bx, bz, 0, 0.42, 0.42, G + 0.84); }   // the red concrete balls
    }
    if (isW) {                                                                                           // the orange Pickup tower and bays sign
      sign(root, 'Pickup', '#f28c28', '#ffffff', 3.2, 0.8, -0.05, 3.2, W / 2 - 8, -Math.PI / 2, { lit: true, px: 512, sub: 'park in an orange bay' });
    }
    // floor, walkable; the room
    box(D, FLOOR, W, 0xd9d6cf, D / 2, FLOOR / 2, 0);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.6, W - 0.6), new THREE.MeshBasicMaterial({ map: floorTexture(), color: 0xf0eee8 }));
    fl.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? (W - 0.6) : (D - 0.6)) / 2.4; });
    fl.rotation.x = -Math.PI / 2; fl.position.set(D / 2, FLOOR + 0.005, 0); root.add(fl);
    const [fx, fz] = Wd(D / 2, 0);
    addWalkable(fx, fz, ry, D / 2, W / 2, G + FLOOR);
    addInterior(fx, fz, ry, D / 2 - 0.2, W / 2 - 0.2, G + FLOOR, G + H);
    foot.push(['store', 0, -W / 2, D, W / 2]);
    // ceiling: white, light strips every 4 m; the walls inside evenly lit
    ceil.push({ geo: B(D - 0.8, 0.04, W - 0.8), color: 0xf4f4f2, x: D / 2, y: H - 0.04, z: 0 });
    for (let z = -W / 2 + 3; z < W / 2 - 2; z += 4) for (let x = 3; x < D - 2; x += 6) lights.push({ geo: B(4.2, 0.06, 0.3), color: 0xfffaf0, x: x + 2, y: H - 0.09, z });
    for (const s of [-1, 1]) ceil.push({ geo: B(D - 0.8, H - 0.2, 0.03), color: 0xebe8e2, x: D / 2, y: H / 2, z: s * (W / 2 - T - 0.02) });
    ceil.push({ geo: B(0.03, H - 0.2, W - 0.8), color: 0xebe8e2, x: D - T - 0.02, y: H / 2, z: 0 });
    ceil.push({ geo: B(0.03, H - 0.2, W - 0.8), color: 0xebe8e2, x: T + 0.02, y: H / 2, z: 0 });
    // a coloured band round the walls inside with the store's departments named on it
    for (const s of [-1, 1]) lights.push({ geo: B(D - 1, 0.6, 0.02), color: BRAND, x: D / 2, y: H - 1.2, z: s * (W / 2 - T - 0.05) });
    lights.push({ geo: B(0.02, 0.6, W - 1), color: BRAND, x: D - T - 0.05, y: H - 1.2, z: 0 });
  }

  // ---- the front: checkout lanes, customer service, carts by the doors ----
  const lanes = [];
  {
    const zs = Math.min(...sp.entrances) + 7, ze = (sp.entrances.length > 1 ? Math.max(...sp.entrances) - 7 : W / 2 - 9);
    let n = 0;
    for (let z = zs; z + 2 <= ze; z += 3.4) {
      n++;
      const cz = z;                                                       // counter centre (z); the lane to pass through is at cz + 1.5
      box(3.4, 0.9, 0.8, 0x3a3d42, 5.8, 0.45 + FLOOR, cz); box(3.42, 0.04, 0.82, 0x17181b, 5.8, 0.92 + FLOOR, cz);   // counter and belt
      box(3.3, 0.5, 0.02, BRAND, 5.8, 0.55 + FLOOR, cz + 0.41);
      box(0.5, 1.15, 0.5, 0x5b6068, 4.0, 0.58 + FLOOR, cz - 0.7);                                       // the till stand behind
      box(0.38, 0.28, 0.04, 0x23262a, 4.0, 1.35 + FLOOR, cz - 0.55); lights.push({ geo: B(0.32, 0.22, 0.01), color: 0x9fe6ff, x: 4.0, y: 1.35 + FLOOR, z: cz - 0.525 });
      P(new THREE.SphereGeometry(0.05, 12, 8), 0xc8ccd0, 4.25, 1.0 + FLOOR, cz + 0.2); box(0.12, 0.03, 0.12, 0x17181b, 4.25, 0.95 + FLOOR, cz + 0.2);   // the Phone Pay pad
      box(1.0, 0.85, 0.6, 0x8a8f96, 3.4, 0.43 + FLOOR, cz + 0.05);                                         // bagging stand
      for (let k = 0; k < 3; k++) box(0.02, 0.3, 0.3, 0xf2f2ee, 3.1 + k * 0.3, 1.05 + FLOOR, cz + 0.05);    // bags hanging
      P(CY(0.04, 0.04, 2.4, 8), 0x5b6068, 7.4, 1.2 + FLOOR, cz - 0.3);                                     // the lane light pole and its number
      box(0.5, 0.5, 0.5, 0xffffff, 7.4, 2.65 + FLOOR, cz - 0.3);
      sign(detail, String(n), CSS, '#ffffff', 0.44, 0.44, 7.13, 2.65 + FLOOR, cz - 0.3, -Math.PI / 2, { lit: true, px: 256 });
      block(5.0, cz - 0.3, 2.5, 0.75, 1.2, 'checkout ' + n);
      const [tx, tz] = Wd(3.6, cz + 1.4);
      const lane = { n, z: cz, till: { x: tx, z: tz } };
      lanes.push(lane);
      amenities.push({ x: tx, z: tz, y: G + FLOOR, r: 1.5, kind: 'shoptill', lane: n, get label() { return labels.till ? labels.till(def) + ` (lane ${n})` : `🧾 Press E — pay at lane ${n}`; }, use: (c) => c.shop.checkout(def, where) });
    }
    // customer service desk in the corner by the last door
    const sz = W / 2 - 2.9, sl = sp.entrances.length > 1 ? 3.6 : 5;
    box(2.6, 1.05, sl, 0xf4f2ee, 3.5, 0.52 + FLOOR, sz - sl / 2 + 1.8); box(2.7, 0.05, sl + 0.1, 0x2b2f36, 3.5, 1.07 + FLOOR, sz - sl / 2 + 1.8); block(3.5, sz - sl / 2 + 1.8, 1.35, sl / 2 + 0.05, 1.2, 'service desk');
    sign(detail, 'Customer Service', CSS, '#ffffff', 3.4, 0.55, 2.15, 3.2, sz - sl / 2 + 1.8, -Math.PI / 2, { lit: true, px: 1024 });
    // carts in rows inside the doors
    for (const ez of sp.entrances) for (let r = 0; r < 2; r++) { const z0 = ez + (ez < 0 ? 4.4 : -4.4) + (ez < 0 ? r : -r) * 0.75; for (let k = 0; k < 6; k++) parts.push(...cartParts(BRAND, 1.2 + k * 0.32, FLOOR, z0, -Math.PI / 2)); block(2.0, z0, 1.1, 0.35, 1.1, 'carts'); }
    // the Starbucks counter at Red Store, the McCafé-style snack bar at Big Mart: a counter and a menu board
    const cz2 = sp.entrances.length > 1 ? 0 : -W / 2 + 4.5;
    if (isT) {
      box(5, 1.05, 1.2, 0x1e3932, 7.5, 0.52 + FLOOR, cz2); box(5.1, 0.05, 1.3, 0x2b2f36, 7.5, 1.07 + FLOOR, cz2); block(7.5, cz2, 2.55, 0.65, 1.2, 'Starbucks counter');
      sign(detail, 'STARBUCKS', '#00704a', '#ffffff', 4, 0.7, 7.5, 3.2, cz2 - 0.62, Math.PI, { lit: true, px: 1024, sub: 'coffee · frappuccino · cake pops' });
    }
  }

  // ---- the aisles ----
  // A run is shelving along a line: a: start, d: along, n: toward the shopper, len, kind 'shelf' | 'cooler' | 'table' |
  // 'platform'; its things are laid out in facings `pitch` wide, cycling through the list to fill the run.
  const GX0 = 13, GX1 = D - 7.5, GL = GX1 - GX0, SHELF_Y = [0.18, 0.58, 0.98, 1.38, 1.78];
  const runs = [], aisleSigns = [];
  const depts = sp.depts.map((d) => ({ ...d, list: d.items.filter((x) => !(x.wide || x.look === 'tv')) }));
  const big = sp.depts.flatMap((d) => d.items.filter((x) => x.wide || x.look === 'tv').map((x) => ({ x, d })));
  const produce = depts.filter((d) => d.kind === 'produce'), shelved = depts.filter((d) => d.kind !== 'produce' && d.list.length);
  const zG0 = -W / 2 + 5, nG = Math.floor((W - 9.6) / 3.4) + 1;
  const gzs = Array.from({ length: nG }, (_, i) => zG0 + i * 3.4);
  // produce: tables in the first gondola places; the rest: gondolas, each side its own run
  const sides = [];
  gzs.forEach((z, i) => { if (i < produce.length) return; for (const s of [-1, 1]) sides.push({ z, s, g: i }); });
  // sides shared out to the departments by how many things each has (at least one aisle: two facing sides)
  const total = shelved.reduce((a, d) => a + d.list.length, 0);
  let left = sides.length; const share = shelved.map((d) => { const k = Math.max(2, Math.round(d.list.length / total * sides.length / 2) * 2); return k; });
  let sum = share.reduce((a, b) => a + b, 0); while (sum > left) { const i = share.indexOf(Math.max(...share)); share[i] -= 2; sum -= 2; } while (sum < left) { const i = share.indexOf(Math.min(...share)); share[i] += Math.min(2, left - sum); sum = share.reduce((a, b) => a + b, 0); }
  // the first side of the first gondola faces the side aisle; keep each department's sides facing each other where it can
  let si = 0;
  shelved.forEach((d, k) => { for (let j = 0; j < share[k] && si < sides.length; j++, si++) sides[si].dept = d; });
  // each gondola: base, spine, shelves both sides, end caps
  gzs.forEach((z, i) => {
    const xc = (GX0 + GX1) / 2;
    if (i < produce.length) {                                                                            // a produce table: angled crates on a long table
      box(GL, 0.75, 1.6, 0x6e4a2f, xc, 0.38 + FLOOR, z); box(GL + 0.04, 0.06, 1.64, 0x8a5a32, xc, 0.78 + FLOOR, z);
      for (const s of [-1, 1]) runs.push({ ax: GX0, az: z + s * 0.8, dx: 1, dz: 0, nx: 0, nz: s, len: GL, kind: 'table', items: produce[i].list, dept: produce[i] });
      block(xc, z, GL / 2, 0.82, 0.95, 'produce table');
      return;
    }
    box(GL, 0.12, 1.3, 0xb9bdc2, xc, 0.06 + FLOOR, z);                                                   // base
    box(GL, 2.0, 0.06, 0xdfe2e6, xc, 1.0 + FLOOR, z);                                                    // spine (pegboard back)
    for (const s of [-1, 1]) for (const y of SHELF_Y.slice(1)) box(GL, 0.03, 0.55, 0xf4f4f2, xc, y + FLOOR, z + s * 0.33);
    for (const s of [-1, 1]) for (const y of SHELF_Y.slice(1)) box(GL, 0.05, 0.012, 0xffffff, xc, y - 0.01 + FLOOR, z + s * 0.61);   // price strips
    box(GL, 0.05, 1.3, BRAND, xc, 2.03 + FLOOR, z);                                                      // a coloured cap along the top
    box(0.7, 1.7, 1.3, 0xf4f4f2, GX1 + 0.35, 0.85 + FLOOR, z); box(0.72, 0.1, 1.32, BRAND, GX1 + 0.35, 1.75 + FLOOR, z);   // the back end cap: a plain display
    box(0.06, 2.0, 1.3, 0xdfe2e6, GX0 - 0.08, 1.0 + FLOOR, z); for (const s of [-1, 1]) box(0.66, 2.0, 0.04, 0xf4f4f2, GX0 - 0.4, 1.0 + FLOOR, z + s * 0.63);   // the front end cap: open shelves
    for (const y of [0.3, 0.98, 1.66]) box(0.62, 0.03, 1.24, 0xf4f4f2, GX0 - 0.4, y + FLOOR, z); box(0.72, 0.18, 1.32, BRAND, GX0 - 0.4, 2.06 + FLOOR, z);
    block(xc, z, GL / 2 + 0.7, 0.65, 2.1, 'gondola ' + (i + 1));
    for (const s of [-1, 1]) { const sd = sides.find((q) => q.g === i && q.s === s); if (sd && sd.dept) runs.push({ ax: GX0, az: z + s * 0.65, dx: 1, dz: 0, nx: 0, nz: s, len: GL, kind: 'shelf', items: sd.dept.list, dept: sd.dept }); }
    // the end cap at the front (toward the checkouts): the department's first things
    const dd = (sides.find((q) => q.g === i && q.s === -1) || sides.find((q) => q.g === i) || {}).dept;
    if (dd) runs.push({ ax: GX0 - 0.7, az: z - 0.6, dx: 0, dz: 1, nx: -1, nz: 0, len: 1.2, kind: 'cap', items: dd.list.slice(i % Math.max(1, dd.list.length - 1)), dept: dd });
  });
  // aisle signs: a lit blade over the front end of each aisle, numbered, naming what is down it
  for (let i = 0; i + 1 < gzs.length; i++) {
    const z = (gzs[i] + gzs[i + 1]) / 2, a = sides.find((q) => q.g === i && q.s === 1), b = sides.find((q) => q.g === i + 1 && q.s === -1);
    const names = [...new Set([a && a.dept && a.dept.name, b && b.dept && b.dept.name, i < produce.length || i + 1 < produce.length ? 'Produce' : null].filter(Boolean))];
    aisleSigns.push({ n: i + 1, z, names });
    box(0.06, 0.9, 1.6, 0x2b2f36, GX0 + 0.5, 3.6, z); for (const s of [-1, 1]) P(CY(0.01, 0.01, H - 4.1, 4), 0x5b6068, GX0 + 0.5, 4.05 + (H - 4.1) / 2, z + s * 0.6);
    sign(detail, String(i + 1), CSS, '#ffffff', 1.5, 0.4, GX0 + 0.46, 3.85, z, -Math.PI / 2, { lit: true, px: 256 });
    sign(detail, names.join(' · ') || ' ', '#ffffff', '#17181b', 1.5, 0.4, GX0 + 0.46, 3.42, z, -Math.PI / 2, { lit: true, px: 512 });
    sign(detail, String(i + 1), CSS, '#ffffff', 1.5, 0.4, GX0 + 0.54, 3.85, z, Math.PI / 2, { lit: true, px: 256 });   // (and on its back, seen from down the aisle)
    sign(detail, names.join(' · ') || ' ', '#ffffff', '#17181b', 1.5, 0.4, GX0 + 0.54, 3.42, z, Math.PI / 2, { lit: true, px: 512 });
  }
  // the department banners hung high over the middle of each department's aisles
  for (const d of [...produce, ...shelved]) {
    const zz = d.kind === 'produce' ? [gzs[produce.indexOf(d)]] : sides.filter((q) => q.dept === d).map((q) => q.z + q.s * 1.7);
    if (!zz.length) continue;
    const z = (Math.min(...zz) + Math.max(...zz)) / 2, hexc = '#' + d.col.toString(16).padStart(6, '0');
    for (const r of [0, Math.PI]) sign(detail, d.name, hexc, '#ffffff', Math.min(7, d.name.length * 0.42 + 1.4), 0.9, (GX0 + GX1) / 2 + (r ? 0.03 : -0.03), H - 1.9, z, r - Math.PI / 2, { lit: true, px: 1024 });
    P(CY(0.01, 0.01, 1.4, 4), 0x5b6068, (GX0 + GX1) / 2, H - 0.75, z);
  }
  // the back wall: glass-door coolers with the groceries and drinks; the big things on a platform along one side
  {
    const food = depts.filter((d) => /Grocery|Drinks|Snacks/.test(d.name) && d.list.length).flatMap((d) => d.list.map((x) => ({ x, d })));
    const zA = -W / 2 + 2.5, zB = W / 2 - 2.5;
    box(0.9, 2.3, zB - zA, 0xdfe2e6, D - T - 0.5, 1.15 + FLOOR, (zA + zB) / 2); block(D - T - 0.5, (zA + zB) / 2, 0.5, (zB - zA) / 2, 2.4, 'coolers');
    for (const y of SHELF_Y.slice(1)) box(0.7, 0.03, zB - zA, 0xf4f4f2, D - T - 0.55, y + FLOOR, (zA + zB) / 2);
    lights.push({ geo: B(0.05, 0.05, zB - zA), color: 0xeaf6ff, x: D - T - 0.95, y: 2.25 + FLOOR, z: (zA + zB) / 2 });
    for (let z = zA; z < zB - 0.2; z += 1.25) { glass.push({ geo: B(0.04, 2.0, 1.2), color: 0xffffff, x: D - T - 1.0, y: 1.15 + FLOOR, z: z + 0.62 }); box(0.06, 2.1, 0.05, 0x3a3d42, D - T - 1.0, 1.15 + FLOOR, z); box(0.08, 0.5, 0.03, 0x9aa1aa, D - T - 1.04, 1.2 + FLOOR, z + 1.1); }
    sign(detail, LK.cool, '#ffffff', CSS, 8, 0.8, D - T - 0.06, H - 2.0, 0, -Math.PI / 2, { lit: true, px: 1024 });
    if (food.length) runs.push({ ax: D - T - 1.05, az: zA, dx: 0, dz: 1, nx: -1, nz: 0, len: zB - zA, kind: 'cooler', items: food.map((q) => q.x), pitch: 1.25 });
    // the platform along the -z wall
    const x0 = GX0 + 1, x1 = GX1 - 1;
    box(x1 - x0, 0.3, 1.4, 0x3a3d42, (x0 + x1) / 2, 0.15 + FLOOR, -W / 2 + T + 0.8); box(x1 - x0, 0.03, 1.42, BRAND, (x0 + x1) / 2, 0.31 + FLOOR, -W / 2 + T + 0.8);
    block((x0 + x1) / 2, -W / 2 + T + 0.8, (x1 - x0) / 2, 0.72, 0.6, 'big things platform');
    if (big.length) runs.push({ ax: x0, az: -W / 2 + T + 1.5, dx: 1, dz: 0, nx: 0, nz: 1, len: x1 - x0, kind: 'platform', items: big.map((q) => q.x), pitch: Math.min(2.4, (x1 - x0) / big.length) });
    sign(detail, LK.big, '#ffffff', CSS, 5, 0.8, (x0 + x1) / 2, H - 2.0, -W / 2 + T + 0.06, 0, { lit: true, px: 1024 });
  }

  // ---- the things on the shelves (made the first time you come near: products, cashiers, shoppers) ----
  let built = false;
  const crowd = [];
  function fill() {
    built = true;
    const bk = bakery();
    for (const r of runs) {
      const ry2 = Math.atan2(r.nx, r.nz), items = r.items;
      const pitch = r.pitch || (r.kind === 'table' ? r.len / items.length : r.kind === 'cap' ? 1.2 : Math.max(1.25, r.len / Math.ceil(r.len / 1.35)));
      const n = Math.max(1, Math.floor(r.len / pitch + 1e-6));
      for (let i = 0; i < n; i++) {
        const x = items[(i + Math.abs(Math.floor(r.az * 7 + r.ax))) % items.length];
        const side = x.look === 'ship' || x.look === 'gt3';                                              // models stand side-on along the shelf
        const a = (i + 0.5) * (r.len / n), px = r.ax + r.dx * a, pz = r.az + r.dz * a;
        const hero = heroOf(x), st = x.stockO ? stockTplOf(x) : hero;
        const heavy = x.look === 'gt3' || x.look === 'ship' || x.look === 'bike' || x.look === 'tv' || x.look === 'roadmodel';
        const fw = r.len / n;
        const across = (t, y, inset, maxN) => {                                                           // copies side by side across the facing
          const w = Math.max(0.04, side && t === hero ? t.d : t.w), rr = ry2 + (side && t === hero ? Math.PI / 2 : 0);
          const k = Math.max(1, Math.min(maxN, Math.floor((fw * 0.86) / (w + 0.03))));
          for (let j = 0; j < k; j++) { const o = (j - (k - 1) / 2) * (w + 0.03); bk.put(t, px + r.dx * o - r.nx * inset, y, pz + r.dz * o - r.nz * inset, rr); }
        };
        if (r.kind === 'shelf' || r.kind === 'cooler') {
          across(hero, SHELF_Y[2] + 0.015 + FLOOR, 0.16, heavy ? 1 : 3);
          for (const y of [SHELF_Y[0], SHELF_Y[1], SHELF_Y[3], SHELF_Y[4]]) if (st.h < 0.39 || y === SHELF_Y[4] || y === SHELF_Y[0]) across(st, y + 0.015 + FLOOR + (y === SHELF_Y[0] ? 0.1 : 0), 0.18, 4);
        } else if (r.kind === 'table') across(hero, 0.81 + FLOOR, 0.35, 3);
        else if (r.kind === 'cap') { across(hero, 1.66 + FLOOR + 0.015, 0.32, heavy ? 1 : 3); across(st, 0.98 + FLOOR + 0.015, 0.32, 3); across(st, 0.3 + FLOOR + 0.015, 0.32, 3); }
        else if (r.kind === 'platform') bk.put(hero, px, 0.32 + FLOOR, pz - r.nz * 0.7, x.look === 'bike' ? ry2 + Math.PI / 2 : ry2);
        // the place to press E: in the aisle in front of the facing
        const ax = px + r.nx * (r.kind === 'platform' ? 0.45 : 0.55), az = pz + r.nz * (r.kind === 'platform' ? 0.45 : 0.55), [wx, wz] = Wd(ax, az);
        amenities.push({ x: wx, z: wz, y: G + FLOOR, r: Math.min(0.95, fw * 0.62), kind: 'shopitem', item: x, get label() { return labels.item ? labels.item(x, null) : `🛒 Press E — ${x.name}`; }, use: (c) => c.shop.add(x, def, where) });
      }
    }
    bk.finish(detail);
    // the cashiers at the lanes, a greeter at each door; shoppers with carts in the aisles (one merged crowd)
    const vest = LK.vest;
    const staff = (x, z, face) => { const rig = makeRig(); dressRig(rig, { shirt: vest, pants: LK.pants, skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 4)], shoes: 0x1c1c20, shortSleeve: true }); rig.root.scale.setScalar(0.63); const h = new THREE.Group(); h.add(rig.root); h.position.set(x, FLOOR, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0); detail.add(h); };
    lanes.forEach((l, i) => { if (i % 2 === 0 || lanes.length < 5) staff(4.0, l.z - 1.25, 0); });
    for (const ez of sp.entrances) staff(1.4, ez + (ez < 0 ? 2.2 : -2.2), -Math.PI / 2);
    const cp = [];
    const shopper = (x, z, face, withCart) => {
      const look = { shirt: [0xd94f3d, 0x2f6fb5, 0xf2c12e, 0x2e9e4f, 0xf4f4f4, 0x7a3fb0, 0xf28c28, 0x5b6068][Math.floor(rng() * 8)], pants: [0x2b2b30, 0x35415c, 0x5b4632, 0x3a5a8a][Math.floor(rng() * 4)], skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 4)], long: rng() < 0.3 };
      const g = mergeParts(personParts(look, 'stand')); g.rotateY(face); g.translate(x, FLOOR, z); crowd.push(g);
      if (withCart) cp.push(...cartParts(BRAND, x + Math.sin(face) * 0.9, FLOOR, z + Math.cos(face) * 0.9, face));
    };
    for (let i = 0; i + 1 < gzs.length; i += 2) { const z = (gzs[i] + gzs[i + 1]) / 2 + (rng() - 0.5) * 0.4, x = GX0 + 3 + rng() * (GL - 6); shopper(x, z, rng() < 0.5 ? Math.PI / 2 : -Math.PI / 2, rng() < 0.6); }
    lanes.forEach((l, i) => { if (i % 3 === 1) shopper(6.6, l.z + 1.5, -Math.PI / 2, true); });
    for (let i = 0; i < 5; i++) shopper(10 + rng() * 1.6, -W / 2 + 8 + rng() * (W - 16), rng() * 6.28, rng() < 0.5);
    if (crowd.length) { const m = new THREE.Mesh(mergeColored(crowd), PART_MAT); m.castShadow = true; detail.add(m); }
    if (cp.length) { const m = new THREE.Mesh(mergeParts(cp), PART_MAT); detail.add(m); }
  }

  // ---- merge the structure ----
  { const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  if (glass.length) { const m = new THREE.Mesh(mergeParts(glass), GLASS_MAT); m.renderOrder = 2; m.userData.noAO = true; root.add(m); }
  if (lights.length) root.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  if (ceil.length) root.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));

  const [px, pz] = Wd(-8, sp.entrances[0]);
  return {
    sp, root, detail, amenities, lanes, runs, aisleSigns, foot, where,
    place: { name: sp.place, x: px, z: pz, kind: 'town', always: true },
    center: { x: cxW, z: czW },
    get built() { return built; },
    update(x, z) {
      const d = Math.hypot(x - cxW, z - czW);
      if (!built && d < BUILD_R) fill();
      detail.visible = built && d < SHOW_R;
    },
    labels,
    facings: () => amenities.filter((a) => a.kind === 'shopitem').length,
  };
}

// ------------------------------------------------------------------ both stores
export function buildBigBoxStores(scene) {
  const keys = Object.keys(BIGBOX_SITES);
  const stores = keys.map((k) => buildBigBox(scene, BIGBOX_SITES[k]));
  const labels = { item: null, till: null };
  for (const s of stores) { s.labels.item = (x, st) => (labels.item ? labels.item(x, st) : null); s.labels.till = (d) => (labels.till ? labels.till(d) : null); }
  return {
    stores, byId: Object.fromEntries(stores.map((s, i) => [keys[i], s])),     // by site: walmart, target, homedepot, walmart_sa, …
    places: stores.map((s) => s.place),
    near: (x, z) => { for (const s of stores) if (Math.hypot(x - s.center.x, z - s.center.z) < 70) return s.amenities; return []; },
    update(dt, x, z) { for (const s of stores) s.update(x, z); },
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    // footprints that overlap (in each store's frame; ' area' names may hold others)
    checkClear() {
      const bad = [];
      for (const s of stores) {
        const f = s.foot.filter((q) => q[0] !== 'store' && !q[0].endsWith(' area'));
        for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
          const a = f[i], b = f[j];
          if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4]) bad.push(`${s.sp.place}: ${a[0]} / ${b[0]}`);
        }
      }
      return bad;
    },
  };
}
