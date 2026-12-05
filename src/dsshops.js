// dsshops.js — the Durango & Silverton's own shops (the owner, 5 Dec 2026): a clothing store and a train store in
// Durango, and the same two in Silverton. Each is a false-front store you walk into (gfx/oldwest.js walkInStore), with
// its things on wooden shelves down both side walls, a counter and a clerk at the back. E at a thing puts it in your
// cart and E at the counter pays, through the same cart and checkout as every other shop in the game (shop.js).
//
//   Durango    ANIMAS OUTFITTERS      tees, a hoodie, caps, a cowboy hat, a sun hat (all can be worn)
//              D&S DEPOT STORE        die-cast engines and cars (HO, 1:87), the store's own historical models in
//                                     G scale (1:20.3) and N scale (1:160), gifts; a model of the whole line in HOn3
//                                     on a table in the middle, with two trains running round it
//   Silverton  SILVERTON CLOTHING CO. the same kind of things, Silverton's own
//              SILVERTON TRAIN STORE  more die-cast, other historical G and N scale models, and the line in N scale
//
// The models are the game's own engines and cars (steamer.js, woodcoach.js, goose.js, freightcars.js) made small and
// baked (storeextras.js bake), on a length of 3 ft gauge track and a wooden base. The G and N scale ones are the
// railroad as it was when it was the Denver & Rio Grande Western's ("RIO GRANDE" on the tender), and the Rio Grande
// Southern's Galloping Goose; they are sold only here.
//
// The shells (walls, roof, shelves, counter) are built with each town; what is in them (the models, the clerk, the
// layouts) is built the first time you come near, and only drawn when you are close.
//
//   buildDsShops(scene, rail, env) -> { sites, scan(x, z), update(dt, viewer), setNight(k), shops }
//   env = { heightAt, addBlocker, addWalkable, addInterior, durango: the town's frame { at(across, out), yaw }, shop }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import * as K from './gfx/oldwest.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { SHOP_ITEMS, makeOf, addLook } from './shop.js';
import { bake } from './storeextras.js';
import { buildK36, buildK36Tender, buildK28, buildK28Tender, buildK37, buildK37Tender, buildSteamTender } from './steamer.js';
import { buildDSCoach } from './woodcoach.js';
import { buildGoose } from './goose.js';
import { buildBoxcar, buildGondola, buildCaboose } from './freightcars.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const { Site } = K;
const BUILD_R = 140, SHOW_R = 60;

// ================================================================== the models
const IRON = 0x1b1c1f, DSL = 'DURANGO & SILVERTON', RIO = 'RIO GRANDE';
const engine = (cls, n) => (cls === 28 ? buildK28(n) : cls === 37 ? buildK37(n) : buildK36(n));
function tenderOf(cls, n, letter) {
  if (letter === DSL) return cls === 28 ? buildK28Tender(n) : cls === 37 ? buildK37Tender(n) : buildK36Tender(n);
  const t = { 28: { length: 6.4, bogieSpacing: 3.8, height: 2.7 }, 36: { length: 7, bogieSpacing: 4.2, height: 2.85 }, 37: { length: 7.8, bogieSpacing: 4.8, height: 3.0, load: 'oil' } }[cls];
  return buildSteamTender({ ...t, color: IRON, load: t.load || 'coal', lettering: letter, number: n, numberColor: '#e6c84c', archbar: true });
}
const CONSISTS = {
  k28: (o) => [engine(28, o.number), tenderOf(28, o.number, o.letter)],
  k36: (o) => [engine(36, o.number), tenderOf(36, o.number, o.letter)],
  k37: (o) => [engine(37, o.number), tenderOf(37, o.number, o.letter)],
  coach: () => [buildDSCoach()],
  goose: () => [buildGoose()],
  caboose: () => [buildCaboose(0xa8322a)],
  silverton: (o) => [engine(28, o.number), tenderOf(28, o.number, o.letter), buildDSCoach(), buildDSCoach(), buildDSCoach()],
  freight: (o) => [engine(28, o.number), tenderOf(28, o.number, o.letter), buildBoxcar(0x6b3526), buildGondola(0x4a3328), buildCaboose(0xa8322a)],
};
// cars of a train lined up nose to +z, rail tops at y = 0; returns { group, length }
function lineUp(cars, gap = 0.55) {
  const g = new THREE.Group();
  let total = -gap; for (const c of cars) total += c.length + gap;
  let z = total / 2;
  for (const c of cars) { c.group.position.set(0, 0, z - c.length / 2); g.add(c.group); z -= c.length + gap; }
  return { group: g, length: total, cars };
}
// A model: the train on a length of 3 ft gauge track, ballast and ties, on a wooden base with a brass plate; its own
// real size divided by o.scale, the base's underside at y = 0, nose to +z. o = { kind, number, letter, scale }
export function dsModel(o) {
  const t = lineUp(CONSISTS[o.kind](o)), L = t.length + 1.6, s = o.scale, parts = [];
  parts.push({ geo: B(3.0, 0.3, L), color: 0x7c7568, y: -0.33 });                                                 // ballast
  for (let i = 0; i < Math.floor(L / 0.6); i++) parts.push({ geo: B(2.1, 0.16, 0.22), color: 0x4a3a2c, y: -0.1, z: -L / 2 + 0.3 + i * 0.6 });
  for (const sd of [-1, 1]) parts.push({ geo: B(0.07, 0.14, L), color: 0x8b8378, x: sd * 0.492, y: -0.07 });       // 3 ft gauge
  const bh = 0.018 * s, bw = 3.2 + 0.03 * s, bl = L + 0.03 * s;
  parts.push({ geo: B(bw, bh, bl), color: 0x4e3524, y: -0.48 - bh / 2 });                                          // the base
  parts.push({ geo: B(bw + 0.004 * s, 0.004 * s, bl + 0.004 * s), color: 0x2e2016, y: -0.48 - bh + 0.002 * s });
  parts.push({ geo: B(0.002 * s, 0.009 * s, Math.min(bl * 0.4, 0.07 * s)), color: 0xc9a646, x: bw / 2 + 0.001 * s, y: -0.48 - bh / 2 });   // brass plate
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); t.group.add(m);
  const g = new THREE.Group(); g.add(t.group); g.scale.setScalar(1 / s); g.position.y = (0.48 + bh) / s;
  const outer = new THREE.Group(); outer.add(g);
  return bake(outer);
}
addLook('dsmodel', (c, a, o) => () => dsModel(o));

// ================================================================== what the shops sell
const it = (name, emoji, price, look, c, a, sub, extra = {}) => ({ name, emoji, price, look, c, a, sub, ...extra });
const model = (name, price, sub, o, wide) => it(name, '🚂', price, 'dsmodel', 0x1b1c1f, 0xe6c84c, sub, { o, wide });
const HO = 87, G = 20.3, N = 160;
const STORES = {
  durango_clothes: {
    id: 'ds_durango_clothes', name: 'ANIMAS OUTFITTERS', sub: 'D&S CLOTHING CO.', col: 0x5a3a26, fg: '#f3ecd8', clerk: 0x7a2a20, kind: 'clothes',
    blurb: 'Durango & Silverton clothes: tees, a hoodie, caps and hats. You can wear them all.',
    items: [
      it('Durango & Silverton Tee', '👕', 20, 'shirt', 0x1b1c1f, 0xd9a520, 'Black, with the railroad\'s name in gold'),
      it('Engine 481 Tee', '👕', 20, 'shirt', 0x8a2a20, 0xe6c84c, 'The everyday K-36, on a red tee'),
      it('Animas Canyon Tee', '👕', 18, 'shirt', 0x2f5d74, 0xf3ecd8, 'The river and the High Line'),
      it('Durango Tee', '👕', 18, 'shirt', 0xd9911e, 0x1b1c1f, 'Coach yellow'),
      it('Narrow Gauge Hoodie', '🧥', 30, 'shirt', 0x3a3f46, 0xd9a520, 'Warm for the open-air car'),
      it('D&S Engineer\'s Cap', '🧢', 15, 'cap', 0x34507a, 0xf3ecd8, 'Blue and white, like the crews wear'),
      it('D&S Logo Cap', '🧢', 15, 'cap', 0x1b1c1f, 0xd9a520, 'Black with a gold badge'),
      it('Durango Cowboy Hat', '🤠', 35, 'cowboy', 0x6e4a2f, 0x17181b, 'Brown felt, a black band'),
      it('Trail Sun Hat', '👒', 14, 'bucket', 0xb9a77a, 0x5a3a26, 'For the hike from Needleton'),
    ],
  },
  durango_trains: {
    id: 'ds_durango_trains', name: 'D&S DEPOT STORE', sub: 'MODELS · DIE-CAST · GIFTS', col: 0x7a2a20, fg: '#f3ecd8', clerk: 0x2c3442, kind: 'trains', layout: HO,
    blurb: 'Die-cast engines, models you can only get here, and gifts. The whole line runs on the table in the middle.',
    items: [
      model('K-36 No. 481 · Die-cast (HO 1:87)', 30, 'Die-cast · the everyday engine', { kind: 'k36', number: '481', letter: DSL, scale: HO }),
      model('K-28 No. 473 · Die-cast (HO 1:87)', 30, 'Die-cast · the smallest of the three', { kind: 'k28', number: '473', letter: DSL, scale: HO }),
      model('K-37 No. 493 · Die-cast (HO 1:87)', 32, 'Die-cast · the biggest', { kind: 'k37', number: '493', letter: DSL, scale: HO }),
      model('D&S Yellow Coach · Die-cast (HO 1:87)', 18, 'Die-cast · coach 330', { kind: 'coach', scale: HO }),
      model('G Scale · Rio Grande K-36 No. 480 (1925)', 240, 'Only sold here · G scale 1:20.3 · as built for the Denver & Rio Grande Western', { kind: 'k36', number: '480', letter: RIO, scale: G }, true),
      model('G Scale · Rio Grande K-28 No. 478 (1923)', 220, 'Only sold here · G scale 1:20.3 · the engines that pulled "The Silverton"', { kind: 'k28', number: '478', letter: RIO, scale: G }, true),
      model('N Scale · "The Silverton" (1950s)', 90, 'Only sold here · N scale 1:160 · K-28 No. 476 and three coaches', { kind: 'silverton', number: '476', letter: RIO, scale: N }),
      model('N Scale · Rio Grande K-37 No. 497 (1928)', 70, 'Only sold here · N scale 1:160', { kind: 'k37', number: '497', letter: RIO, scale: N }),
      it('Animas Canyon Map Poster', '🗺️', 8, 'poster', 0x2f5d74, 0xe6c84c, 'Durango to Silverton, every mile'),
      it('Story of the D&S (book)', '📘', 12, 'book', 0x7a2a20, 0xe6c84c, 'From 1882 to today'),
      it('D&S Coffee Mug', '☕', 9, 'mug', 0x1b1c1f, 0xd9a520, 'Enamel, like the crews\' cups'),
      it('Engineer Bear', '🧸', 14, 'plush', 0x8a6a4a, 0x17181b, 'In a striped cap'),
      it('Durango Train Whistle', '🎵', 6, 'toy', 0xd9a520, 0x1b1c1f, 'Wooden, three notes'),
    ],
  },
  silverton_clothes: {
    id: 'ds_silverton_clothes', name: 'SILVERTON CLOTHING CO.', sub: 'SHIRTS · HATS · HOODIES', col: 0x2e5a3a, fg: '#f3ecd8', clerk: 0x2e5a3a, kind: 'clothes',
    blurb: 'Silverton clothes for the cold up here: tees, flannel, a hoodie, hats. You can wear them all.',
    items: [
      it('Silverton 9,318 ft Tee', '👕', 20, 'shirt', 0x2e7d46, 0xf3ecd8, 'How high the town stands'),
      it('Silverton Tee', '👕', 18, 'shirt', 0xf3ecd8, 0x8a2a20, 'Cream, with red'),
      it('Miner\'s Flannel Shirt', '👕', 24, 'shirt', 0x9c2a22, 0x1b1c1f, 'Red and black check'),
      it('High Line Tee', '👕', 20, 'shirt', 0x5b7a9a, 0xf3ecd8, 'The ledge above the river'),
      it('Galloping Goose Tee', '👕', 20, 'shirt', 0xc9cdd2, 0xb3261e, 'The Rio Grande Southern\'s railbus'),
      it('Mountain Hoodie', '🧥', 30, 'shirt', 0x46503a, 0xf3ecd8, 'For snow in July'),
      it('Silverton Cap', '🧢', 15, 'cap', 0x8a2a20, 0xf3ecd8, 'Red with a cream badge'),
      it('Miner\'s Felt Hat', '🤠', 32, 'cowboy', 0x3a2a1c, 0x17181b, 'Dark brown, like the miners wore'),
      it('Silverton Snow Hat', '👒', 14, 'bucket', 0x2f5d74, 0xf3ecd8, 'A bucket hat, blue'),
    ],
  },
  silverton_trains: {
    id: 'ds_silverton_trains', name: 'SILVERTON TRAIN STORE', sub: 'MODELS · DIE-CAST · GIFTS', col: 0x34404e, fg: '#f3ecd8', clerk: 0x5a3a26, kind: 'trains', layout: N,
    blurb: 'Die-cast, models you can only get in Silverton, and gifts. The line in N scale is on the table.',
    items: [
      model('K-36 No. 486 · Die-cast (HO 1:87)', 30, 'Die-cast · the spare engine', { kind: 'k36', number: '486', letter: DSL, scale: HO }),
      model('Galloping Goose No. 5 · Die-cast (HO 1:87)', 26, 'Die-cast · the Rio Grande Southern\'s railbus', { kind: 'goose', scale: HO }),
      model('Rio Grande Caboose · Die-cast (HO 1:87)', 16, 'Die-cast · red caboose', { kind: 'caboose', scale: HO }),
      model('G Scale · Galloping Goose No. 5 (1933)', 200, 'Only sold in Silverton · G scale 1:20.3', { kind: 'goose', scale: G }, true),
      model('G Scale · Rio Grande K-37 No. 493 (1928)', 250, 'Only sold in Silverton · G scale 1:20.3 · rebuilt from a standard-gauge engine', { kind: 'k37', number: '493', letter: RIO, scale: G }, true),
      model('N Scale · Rio Grande K-36 No. 482 (1925)', 70, 'Only sold in Silverton · N scale 1:160', { kind: 'k36', number: '482', letter: RIO, scale: N }),
      model('N Scale · Silverton Mixed Freight (1940s)', 95, 'Only sold in Silverton · N scale 1:160 · K-28 No. 475, boxcar, gondola, caboose', { kind: 'freight', number: '475', letter: RIO, scale: N }),
      it('Mining Town Postcards', '✉️', 4, 'card', 0x8a7a5a, 0xe6c84c, 'Silverton in the 1880s'),
      it('Hard Rock Mining (book)', '📗', 12, 'book', 0x46503a, 0xe6c84c, 'How the mines worked'),
      it('Silverton Burro', '🫏', 14, 'plush', 0x8a8478, 0x17181b, 'Soft grey burro'),
      it('Silverton Mug', '☕', 9, 'mug', 0x2e5a3a, 0xf3ecd8, 'Green enamel'),
      it('Gold Pan Kit', '🥇', 10, 'bucket', 0x5a5348, 0xd9b13b, 'Try your luck at the river (pretend gold)'),
    ],
  },
};
for (const st of Object.values(STORES)) for (const x of st.items) {
  x.id = 'shop_' + st.id + '_' + x.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  x.store = st.id;
  SHOP_ITEMS[x.id] = x;               // (main.js puts every SHOP_ITEMS thing in the item catalogue, so it can be held, kept and worn)
}
export const DS_STORES = STORES;

// ================================================================== the model railway of the line (HOn3 or N)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const texCache = new Map();
function canvasTex(key, w, h, draw, repeat) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) t.wrapS = THREE.RepeatWrapping;
  texCache.set(key, t); return t;
}
// a closed path sampled every `step`: at(s) -> { x, z, yaw }
function loopPath(pts, step) {
  const P = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) P.push({ x: a.x + (b.x - a.x) * j / k, z: a.z + (b.z - a.z) * j / k });
  }
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const total = S[S.length - 1] + Math.hypot(P[0].x - P[P.length - 1].x, P[0].z - P[P.length - 1].z);
  const at = (s, out = {}) => {
    s = ((s % total) + total) % total;
    let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m] <= s) lo = m; else hi = m - 1; }
    const j = (lo + 1) % P.length, seg = (j === 0 ? total : S[j]) - S[lo], t = seg > 1e-9 ? (s - S[lo]) / seg : 0, a = P[lo], b = P[j];
    out.x = a.x + (b.x - a.x) * t; out.z = a.z + (b.z - a.z) * t; out.yaw = Math.atan2(b.x - a.x, b.z - a.z); return out;
  };
  return { P, S, total, at };
}
// a flat ribbon along the path between side offsets o0..o1 at height y; uv u = distance / uLen
function ribbon(path, o0, o1, y, uLen) {
  const pos = [], uv = [], idx = [], P = path.P, n = P.length;
  for (let i = 0; i <= n; i++) {
    const p = P[i % n], q = P[(i + 1) % n], r = P[(i - 1 + n) % n], dx = q.x - r.x, dz = q.z - r.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, s = i < n ? path.S[i] : path.total;
    pos.push(p.x + nx * o0, y, p.z + nz * o0, p.x + nx * o1, y, p.z + nz * o1); uv.push(s / uLen, 0, s / uLen, 1);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); const nA = g.attributes.normal; let up = 0; for (let i = 0; i < nA.count; i++) up += nA.getY(i);
  if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// The line on a table hx by hz (half sizes; x across, z along), scale 1/k: the track is a long loop. Durango's depot
// and yard on the near straight at the -z end, the climb up the Animas canyon along the near straight with the river
// in its gorge beside it, the High Line ledge, Silverton's street round the +z end, and the San Juan peaks, snow on
// their tops, along the middle. Two trains run round the same way, half a lap apart, so they never meet.
function buildLineLayout(hx, hz, k) {
  const L = new THREE.Group(), parts = [], rnd = mulberry32(1882 + k), K1 = 1 / k;
  const P = (geo, color, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => parts.push({ geo, color, x, y, z, ry, sx, sy, sz });
  const R = hx - 0.22 * Math.min(1, hx / 1.5), A = hz - R - 0.12, BED = 0.05;
  const path = loopPath((() => { const pts = [], seg = 40;
    for (let i = 0; i < seg; i++) { const a = -Math.PI / 2 + i / seg * Math.PI; pts.push({ x: R * Math.sin(a) * -1, z: A + R * Math.cos(a) }); }
    for (let i = 0; i < seg; i++) { const a = Math.PI / 2 + i / seg * Math.PI; pts.push({ x: R * Math.sin(a) * -1, z: -A + R * Math.cos(a) }); }
    return pts; })(), 0.01);
  // ---- the ground: one height field. A ridge of peaks down the middle; the track's own bed; the river's gorge outside the near straight
  const NX = 56, NZ = Math.round(56 * hz / hx);
  const riverX = -R - 0.16 * Math.min(1, hx / 1.5);                         // the river runs outside the near (-x) straight
  const H = (x, z) => {
    let h = BED;
    const inside = Math.max(0, R - 0.12 - Math.abs(x)) / Math.max(0.01, R);
    const along = Math.abs(z) < A ? 1 : Math.max(0, 1 - (Math.abs(z) - A) / (R * 0.8));
    const peaks = 0.55 * hx / 1.5 * (0.45 + 0.4 * smooth(-hz, hz, z) + 0.25 * Math.sin(z * 11 / hz + 1.3) * Math.sin(z * 4.3 / hz + 0.4)) * (0.8 + 0.2 * Math.sin(x * 9 + z * 5));
    h += peaks * smooth(0, 0.7, inside) * along;
    const d = Math.abs(Math.abs(x) - R);                                     // the track's bed, both straights (and the ends: see below)
    let tr = Math.abs(z) <= A ? d : Math.abs(Math.hypot(x, Math.abs(z) - A) - R);
    h = BED + (h - BED) * smooth(0.04, 0.14, tr);
    const rv = Math.abs(x - riverX);                                         // the gorge
    if (rv < 0.09 && Math.abs(z) < A + 0.1) h = Math.min(h, BED - 0.035 * (1 - smooth(0.03, 0.09, rv)) * smooth(-A - 0.1, -A + 0.3, z) * (1 - smooth(A - 0.3, A + 0.1, z)));
    h *= smooth(0, 0.05, Math.min(hx - Math.abs(x), hz - Math.abs(z)) + 0.02);
    return Math.max(0.006, h);
  };
  {
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = -hx + 2 * hx * i / NX, z = -hz + 2 * hz * j / NZ, h = H(x, z), n = 0.5 + 0.5 * Math.sin(x * 37 + z * 23);
      pos.push(x, h, z);
      const top = 0.55 * hx / 1.5;
      if (h > top * 0.62 + 0.05 * n) c.setHex(0xf0f3f6); else if (h > top * 0.32) c.setHex(n > 0.5 ? 0x7d756a : 0x8a8276); else if (h > BED + 0.01) c.setHex(n > 0.4 ? 0x3f6131 : 0x4b6e36); else if (h < BED - 0.01) c.setHex(0x8d8573); else c.setHex(n > 0.5 ? 0x6b8a42 : 0x759548);
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, PART_MAT); m.receiveShadow = true; L.add(m);
  }
  // the river in its gorge, and the falls where it comes in at the Silverton end
  {
    const pts = []; for (let i = 0; i <= 40; i++) { const z = -A + 0.25 + (2 * A - 0.5) * i / 40; pts.push({ x: riverX + 0.02 * Math.sin(z * 7 / hz * 3), z }); }
    const back = pts.slice().reverse().map((p) => ({ x: p.x + 0.0001, z: p.z }));
    void back;
    const g = new THREE.BufferGeometry(), pos = [], idx = [];
    pts.forEach((p, i) => { pos.push(p.x - 0.045, BED - 0.026, p.z, p.x + 0.045, BED - 0.026, p.z); if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const w = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2f6a78, roughness: 0.1, metalness: 0.25, side: THREE.DoubleSide })); L.add(w);
  }
  // ---- the track: ballast with ties drawn on it, and two rails (3 ft gauge)
  const tieTex = canvasTex('ds-ties', 512, 32, (g, w, h) => {
    g.fillStyle = '#7a7266'; g.fillRect(0, 0, w, h); const r = mulberry32(3);
    for (let i = 0; i < 2400; i++) { const v = 90 + r() * 70 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 16; i++) { g.fillStyle = '#4a3a2c'; g.fillRect(i * 32 + 6, 5, 14, h - 10); }
  }, true);
  const half = 1.6 * K1, gauge = 0.914 * K1;
  { const m = new THREE.Mesh(ribbon(path, -half, half, BED + 0.002, 16 * 0.6 * K1), new THREE.MeshStandardMaterial({ map: tieTex, roughness: 0.95 })); L.add(m); }
  for (const sd of [-1, 1]) { const g = ribbon(path, sd * gauge / 2 - Math.max(0.0012, 0.07 * K1), sd * gauge / 2 + Math.max(0.0012, 0.07 * K1), BED + 0.002 + Math.max(0.002, 0.15 * K1), 1); g.deleteAttribute('uv'); parts.push({ geo: g, color: 0x9a9286 }); }
  // ---- Durango: the depot and its platform on the near straight, the water tank, the town's blocks behind
  const near = -R, sk = K1 * 1.0;
  const bld = (x, z, w, d, h, wall, roof, ry = 0) => { P(B(w, h, d), wall, x, BED + h / 2, z, ry); P(new THREE.CylinderGeometry(0.0005, w * 0.62, h * 0.4, 4, 1), roof, x, BED + h + h * 0.2, z, ry + Math.PI / 4, 1, 1, d / w); };
  bld(near - 9 * sk, -A + 0.35, 7 * sk, 30 * sk, 5.5 * sk, 0xd2a437, 0x5a3a26);                                  // the depot
  P(B(3 * sk, 0.004, 60 * sk), 0xb8b2a6, near - 3.4 * sk, BED + 0.004, -A + 0.35);                                  // its platform
  P(new THREE.CylinderGeometry(2.4 * sk, 2.4 * sk, 4 * sk, 14), 0x6b4a32, near + 7 * sk, BED + 6 * sk, -A + 0.9);     // the water tank on its legs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P(B(0.3 * sk, 4 * sk, 0.3 * sk), 0x5a3a26, near + 7 * sk + sx * 1.6 * sk, BED + 2 * sk, -A + 0.9 + sz * 1.6 * sk);
  const TOWN = [0xa4543e, 0x94503e, 0xd2c49a, 0x8d4a3a, 0xc9a465, 0x6e8a9a];
  for (let i = 0; i < 9; i++) { const z = -A - R * 0.2 + (i % 5) * 14 * sk, x = near - (20 + (i / 5 | 0) * 16) * sk; if (x < -hx + 0.03) continue; bld(x, z, 10 * sk, 12 * sk, (6 + (i % 3) * 3) * sk, TOWN[i % TOWN.length], 0x4a3f36); }
  // ---- Silverton: the depot, a street of false fronts round the far end, the mine on the slope
  bld(-R + 9 * sk, A + 0.05, 7 * sk, 22 * sk, 5 * sk, 0xc9a465, 0x5b3d2a);
  for (let i = 0; i < 10; i++) { const a = -0.9 + i * 0.2, x = Math.sin(a) * (R + 0.16), z = A + Math.cos(a) * (R + 0.16); if (Math.abs(x) > hx - 0.04 || z > hz - 0.03) continue; bld(x, z, 8 * sk, 12 * sk, (6 + (i % 2) * 3.2) * sk, [0x9a6a4a, 0x6f7f6a, 0xb8a888, 0x8a3f30, 0x5f6a72][i % 5], 0x5e5248, -a); }
  { const x = R * 0.25, z = A + R * 0.25, h = H(x, z); P(B(4 * sk, 9 * sk, 4 * sk), 0x5e452c, x, h + 4.5 * sk, z); P(B(14 * sk, 6 * sk, 8 * sk), 0x7a6a56, x - 0.06, h - 1 * sk, z - 0.05); }
  // ---- the High Line: a stone wall holding up the ledge where the near straight is highest above the river
  for (let i = 0; i < 30; i++) { const z = A * 0.1 + i * (A * 0.5) / 30; P(B(0.012, 0.035, (A * 0.5) / 30 + 0.002), 0x8a8276, near - half - 0.006, BED - 0.016, z); }
  // ---- trees: pines on the lower slopes, golden aspens in a few groves
  for (let i = 0; i < Math.round(240 * hx * hz / 3); i++) {
    const x = -hx + 0.05 + rnd() * (2 * hx - 0.1), z = -hz + 0.05 + rnd() * (2 * hz - 0.1), h = H(x, z);
    const tr = Math.abs(z) <= A ? Math.abs(Math.abs(x) - R) : Math.abs(Math.hypot(x, Math.abs(z) - A) - R);
    if (tr < 0.07 || h > 0.55 * hx / 1.5 * 0.4 || Math.abs(x - riverX) < 0.07) continue;
    if (x < near - 0.06 && z < -A + R * 0.6) continue;                         // Durango's town
    const s = (0.7 + rnd() * 0.7) * (k > 120 ? 0.55 : 1), aspen = rnd() < 0.22;
    if (aspen) { P(B(0.003 * s, 0.05 * s, 0.003 * s), 0xe9e4d8, x, h + 0.025 * s, z); P(new THREE.IcosahedronGeometry(0.022 * s, 0), rnd() < 0.5 ? 0xe2b43a : 0xd49a2a, x, h + 0.06 * s, z, rnd() * 3, 1, 1.3, 1); }
    else P(new THREE.ConeGeometry(0.02 * s, 0.075 * s, 6), rnd() < 0.5 ? 0x2b4a2a : 0x355a32, x, h + 0.037 * s, z);
  }
  const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT); mesh.castShadow = true; mesh.receiveShadow = true; L.add(mesh);
  // ---- the two trains: the game's own models made small, baked
  const consist = (cars) => cars.map((c) => { const g = new THREE.Group(); g.add(c.group); g.scale.setScalar(K1); const w = new THREE.Group(); w.add(bake(g)); L.add(w); return { obj: w, len: c.length * K1, bs: (c.bogieSpacing || c.length * 0.7) * K1 }; });
  const trains = [
    { s: 0, cars: consist([buildK36('481'), buildK36Tender('481'), buildDSCoach(), buildDSCoach(), buildDSCoach(), buildDSCoach()]) },
    { s: path.total / 2, cars: consist([buildK28('473'), buildK28Tender('473'), buildBoxcar(0x6b3526), buildGondola(0x4a3328), buildCaboose(0xa8322a)]) },
  ];
  const a = {}, b = {}, y = BED + 0.002 + Math.max(0.002, 0.15 * K1) * 1.02;
  const place = (tr) => { let s = tr.s; for (const c of tr.cars) { const sc = s - c.len / 2; path.at(sc + c.bs / 2, a); path.at(sc - c.bs / 2, b); c.obj.position.set((a.x + b.x) / 2, y, (a.z + b.z) / 2); c.obj.rotation.y = Math.atan2(a.x - b.x, a.z - b.z); s -= c.len + 0.5 * K1; } };
  trains.forEach(place);
  const v = k > 120 ? 0.05 : 0.09;                                            // (about 30 km/h at the scale)
  return { group: L, update(dt) { for (const tr of trains) { tr.s += v * Math.min(dt, 0.1); place(tr); } } };
}

// ================================================================== the shops
// a frame for a building w x d at (x, z) facing (dx, dz), high enough to clear the ground under all of it, on stone
function standOn(S, heightAt, x, z, dx, dz, w, d, meshAt = heightAt) {
  const yaw = Math.atan2(dx, dz), c = Math.cos(yaw), s = Math.sin(yaw);
  let y = -1e9;
  // the highest ground anywhere under it and its porch, as worked out and as drawn (the drawn ground is a 9 m grid)
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 10; j++) {
    const lx = -w / 2 - 0.3 + (w + 0.6) * i / 8, lz = -d / 2 - 0.3 + (d + 3.2) * j / 10, wx = x + lx * c + lz * s, wz = z - lx * s + lz * c;
    y = Math.max(y, heightAt(wx, wz), meshAt(wx, wz));
  }
  const F = Site.frame(x, y + 0.06, z, yaw);
  S.box(F, 0, -0.75, 0, w + 0.14, 1.5, d + 0.14, 0xffffff, 0, 'stone');
  return F;
}

const OLD_LOOK = (rng, shirt) => ({ shirt, pants: [0x3b3a3a, 0x4a3b2c, 0x2f3a4a][rng() * 3 | 0], skin: [0xf0c8a0, 0xe0b184, 0xd9a066, 0xa9744f][rng() * 4 | 0], hatStyle: rng() < 0.5 ? 'cowboy' : 'cap', hatColor: [0x3a2a1c, 0x5a4632, 0x222a36][rng() * 3 | 0], hair: 0x3a2a1c, shoes: 0x2a1f18, shortSleeve: false });
const VISITOR = (rng) => (rng() < 0.55
  ? { shirt: [0x2f5d74, 0xc8102e, 0x2e7d46, 0xd9a520, 0x5a2f8f, 0xe8e2d4][rng() * 6 | 0], pants: [0x2f3a4a, 0x3b3a3a, 0x8a7a5a][rng() * 3 | 0], skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][rng() * 4 | 0], hatStyle: rng() < 0.4 ? 'cap' : 'none', hatColor: 0x1b1c1f, hair: [0x2a1a10, 0x6b3a1e, 0xc48a3a][rng() * 3 | 0], shoes: 0x2a2a30, shortSleeve: true }
  : { shirt: [0x7a3a5a, 0x4a5a7a, 0xd96a4a, 0x3f5f4f][rng() * 4 | 0], pants: 0x2f3a4a, skin: [0xf0c8a0, 0xe0b184, 0xc68a5a][rng() * 3 | 0], hatStyle: 'longhair', hatColor: 0x6b3a1e, hair: [0x2a1a10, 0x6b3a1e, 0xc48a3a][rng() * 3 | 0], shoes: 0x2a2a30, shortSleeve: true });

// Fit out one store inside its shell (in the frame F; the room is info.inner, the floor at info.FL, the door at +z):
// shelves down both side walls, the counter at the back, a table in the middle. Static wood goes into the Site now;
// returns what is built later (products, people, the layout) and where the prompts are.
function fitOut(S, F, info, def) {
  const { x0, x1, z0, z1 } = info.inner, FL = info.FL, rng = mulberry32(def.id.length * 977 + def.items.length);
  const WOOD = 0x7a5a3a, TOPW = 0x5e452c;
  // ---- the counter across the back, a cash register on it, the railroad's sign on the wall behind
  const cz = z0 + 1.75, cw = Math.min(4.2, (x1 - x0) - 4.4);
  S.box(F, 0, FL + 0.5, cz, cw, 1.0, 0.7, WOOD, 0, 'in:paint'); S.box(F, 0, FL + 1.02, cz, cw + 0.08, 0.05, 0.78, TOPW, 0, 'in:paint');
  for (let i = 0; i < 4; i++) S.box(F, -cw / 2 + cw * (i + 0.5) / 4, FL + 0.5, cz + 0.355, cw / 4 - 0.12, 0.7, 0.01, 0x6a4c32, 0, 'in:paint');
  S.box(F, cw / 2 - 0.55, FL + 1.24, cz, 0.46, 0.38, 0.4, 0xb08d3a, 0, 'in:paint'); S.box(F, cw / 2 - 0.55, FL + 1.5, cz - 0.08, 0.4, 0.16, 0.06, 0xc9a646, 0, 'in:paint');
  S.box(F, -cw / 2 + 0.5, FL + 1.12, cz, 0.5, 0.15, 0.35, 0x3a2a1c, 0, 'in:paint');                                   // a ledger
  S.blocker(F, 0, (z0 + cz + 0.35) / 2, cw / 2 + 0.05, (cz + 0.35 - z0) / 2, FL + 1.1);
  const signW = Math.min(x1 - x0 - 1.2, 6.5);
  S.front(F, -signW / 2, FL + 2.0, signW / 2, FL + 3.1, z0 + 0.03, (g, W, H) => {
    g.fillStyle = K.rgb(0x2a211a); g.fillRect(0, 0, W, H); g.fillStyle = K.rgb(def.col); g.fillRect(6, 6, W - 12, H - 12);
    K.paintLetters(g, def.name, W / 2, H * 0.4, W - 40, H * 0.4, '#f3ecd8');
    K.paintLetters(g, 'DURANGO & SILVERTON NARROW GAUGE RAILROAD', W / 2, H * 0.78, W - 40, H * 0.17, '#e6c84c');
  }, 0.75, 'dsshop-wall|' + def.id);
  // ---- shelves down both side walls: a cabinet, its top where the things stand, two shelves of stock above
  const slots = [], zA = z0 + 3.0, zB = z1 - 1.3;
  let side = 1, z = zA;
  const wide = (x) => (x.look === 'dsmodel' ? (x.wide ? 1.25 : x.o.scale === 160 ? 0.55 : 0.6) : 0.72);
  for (const item of def.items) {
    const wdt = wide(item);
    if (z + wdt > zB && side > 0) { side = -1; z = zA; }
    slots.push({ item, side, z: z + wdt / 2, w: wdt }); z += wdt + 0.08;
  }
  for (const sd of [1, -1]) {
    const mine = slots.filter((s) => s.side === sd); if (!mine.length) continue;
    const za = zA - 0.1, zb = Math.max(...mine.map((s) => s.z + s.w / 2)) + 0.1, zc = (za + zb) / 2, len = zb - za, xw = sd > 0 ? x1 : x0;
    S.box(F, xw - sd * 0.32, FL + 0.45, zc, 0.62, 0.9, len, WOOD, 0, 'in:paint'); S.box(F, xw - sd * 0.34, FL + 0.92, zc, 0.68, 0.04, len + 0.04, TOPW, 0, 'in:paint');
    S.box(F, xw - sd * 0.64, FL + 0.08, zc, 0.04, 0.16, len, 0x3a2a1c, 0, 'in:paint');
    for (const y of [1.62, 2.24]) { S.box(F, xw - sd * 0.18, FL + y, zc, 0.36, 0.04, len, TOPW, 0, 'in:paint'); for (let q = za + 0.2; q < zb - 0.15; q += 0.34 + rng() * 0.2) { const h = 0.16 + rng() * 0.2; S.box(F, xw - sd * 0.18, FL + y + 0.02 + h / 2, q, 0.26, h, 0.22, [0xd9a520, 0x7a2a20, 0x2f5d74, 0xe8e2d4, 0x2e5a3a, 0x5a3a26][rng() * 6 | 0], 0, 'in:paint'); } }
    for (const q of [za, zb]) S.box(F, xw - sd * 0.2, FL + 1.9, q, 0.4, 1.0, 0.05, WOOD, 0, 'in:paint');
    S.blocker(F, xw - sd * 0.34, zc, 0.36, len / 2, FL + 1.0);
  }
  // ---- the middle: a round table of folded tees and a hat stand (clothes), or the layout's table (trains)
  let table = null;
  if (def.layout) {
    const tz0 = z0 + 3.4, tz1 = z1 - 2.6, hzT = (tz1 - tz0) / 2, hxT = Math.min(1.5, (x1 - x0) / 2 - 2.5), tzc = (tz0 + tz1) / 2;
    S.box(F, 0, FL + 0.45, tzc, hxT * 2 + 0.06, 0.9, hzT * 2 + 0.06, 0x1d2a22, 0, 'in:paint');
    for (const sx of [-1, 1]) S.box(F, sx * (hxT + 0.04), FL + 0.86, tzc, 0.02, 0.12, hzT * 2 + 0.1, 0xd9b13b, 0, 'in:paint');
    S.blocker(F, 0, tzc, hxT + 0.08, hzT + 0.08, FL + 1.3);
    table = { hx: hxT - 0.04, hz: hzT - 0.04, z: tzc, y: FL + 0.9 };
  } else {
    const tzc = (z0 + z1) / 2 + 0.6, HX = 2.0;
    S.tube(F, 0, FL, tzc, 0.25, 0.2, 0.75, WOOD, 14, 'in:paint'); S.tube(F, 0, FL + 0.75, tzc, 1.1, 1.1, 0.06, TOPW, 24, 'in:paint');
    S.blocker(F, 0, tzc, 1.0, 1.0, FL + 0.9);
    S.tube(F, HX, FL, tzc + 2.6, 0.25, 0.25, 0.04, 0x3a2a1c, 12, 'in:paint'); S.box(F, HX, FL + 0.9, tzc + 2.6, 0.05, 1.8, 0.05, 0x3a2a1c, 0, 'in:paint');
    for (let i = 0; i < 3; i++) S.box(F, HX, FL + 1.3 + i * 0.25, tzc + 2.6, 0.5, 0.03, 0.03, 0x3a2a1c, i * 1.05, 'in:paint');
    table = { round: true, z: tzc, y: FL + 0.81, hatX: HX };
  }
  // ---- the price rail: every price on one strip along each cabinet's front
  return { slots, table, counter: { z: cz } };
}

export function buildDsShops(scene, rail, env) {
  const { heightAt } = env;
  const shops = [], sites = [];
  const place = (S, def, x, z, fdx, fdz, w, d, o = {}) => {
    const F = standOn(S, heightAt, x, z, fdx, fdz, w, d, env.meshHeightAt);
    const info = K.walkInStore(S, F, { w, d, h: o.h ?? 4.2, floors: o.floors ?? 1, sign: def.name, sub: def.sub, pal: o.pal, seed: def.items.length * 13 + w, top: o.top, door: 2.4 });
    const fit = fitOut(S, F, info, def);
    const c = Math.cos(F.yaw), s = Math.sin(F.yaw), W = (lx, lz) => [F.x + lx * c + lz * s, F.z - lx * s + lz * c];
    env.addInterior(F.x, F.z, F.yaw, w / 2 - 0.15, d / 2 - 0.15, F.y + info.FL, F.y + info.H);
    const shop = { def, F, W, info, fit, w, d, built: null, where: { def, x: F.x, z: F.z, r: Math.max(w, d) / 2 + 6 } };
    shops.push(shop);
    return shop;
  };
  // ---- Durango: on the side street (24 m across from Main Avenue's middle), fronts toward it, between the houses
  {
    const S = new Site(), T = env.durango, f = { x: T.at(-1, 0).x - T.at(0, 0).x, z: T.at(-1, 0).z - T.at(0, 0).z };   // facing: toward -across (the street)
    const put = (def, out, w, d, o) => { const p = T.at(30.2 + d / 2, out); return place(S, def, p.x, p.z, f.x, f.z, w, d, o); };
    put(STORES.durango_clothes, 81, 11, 12, { pal: { body: 0x6f7f6a, trim: 0xe6dfd0, accent: 0x5a3a26 } });
    put(STORES.durango_trains, 117, 14, 16, { floors: 2, top: 'step', pal: { body: 0xd2a437, trim: 0x5a3a26, accent: 0x7a2a20 } });
    // a plank sidewalk along their fronts, so the porches meet the street
    { const a = T.at(27.5, 73), b = T.at(27.5, 126), F = Site.frame((a.x + b.x) / 2, 0, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z)); void F; }
    sites.push(S.build(scene, env.addBlocker, env.addWalkable));
  }
  // ---- Silverton: on the north side of the main street, in the gap between the Miners Hall and the Opera House
  {
    const S = new Site(), Sv = rail.place.silverton, dS = Sv.street;
    const put = (def, x, w, d, o) => { const [px, pz] = Sv.town(x, 98.4 + d / 2); return place(S, def, px, pz, -dS.x, -dS.z, w, d, o); };
    put(STORES.silverton_clothes, -60, 11, 12, { pal: { body: 0x7a5a48, trim: 0xe0d6c2, accent: 0x2e5a3a } });
    put(STORES.silverton_trains, -45, 14, 15, { floors: 2, pal: { body: 0x8a9aa8, trim: 0xf0ebe0, accent: 0x34404e } });
    sites.push(S.build(scene, env.addBlocker, env.addWalkable));
  }

  // ---- what is in them, built the first time you come near
  function build(shop) {
    const { F, fit, def, info } = shop, g = new THREE.Group(); g.position.set(F.x, F.y, F.z); g.rotation.y = F.yaw; scene.add(g);
    const show = new THREE.Group(), FL = info.FL, { x0, x1 } = info.inner;
    for (const sl of fit.slots) {
      const xw = sl.side > 0 ? x1 : x0, obj = makeOf(sl.item)(), train = sl.item.look === 'dsmodel';
      obj.position.set(xw - sl.side * 0.34, FL + 0.94, sl.z); obj.rotation.y = train ? 0 : -sl.side * Math.PI / 2;
      show.add(obj);
    }
    // the folded tees on the round table, the hats on the stand
    if (fit.table && fit.table.round) {
      const tees = def.items.filter((x) => x.look === 'shirt'), hats = def.items.filter((x) => x.look !== 'shirt');
      tees.forEach((x, i) => { const a = i / tees.length * Math.PI * 2; for (let k = 0; k < 2; k++) { const o = makeOf(x)(); o.rotation.set(-Math.PI / 2, 0, a); o.position.set(Math.sin(a) * 0.7, fit.table.y + 0.03 + k * 0.05, fit.table.z + Math.cos(a) * 0.7); show.add(o); } });
      hats.slice(0, 3).forEach((x, i) => { const o = makeOf(x)(); o.position.set(fit.table.hatX, FL + 1.3 + i * 0.25 + 0.02, fit.table.z + 2.6); o.rotation.y = i * 1.05; show.add(o); });
    }
    show.updateMatrixWorld(true);
    const baked = bake(show); g.add(baked);
    // the price rails
    for (const sd of [1, -1]) {
      const mine = fit.slots.filter((s) => s.side === sd); if (!mine.length) continue;
      const za = Math.min(...mine.map((s) => s.z - s.w / 2)), zb = Math.max(...mine.map((s) => s.z + s.w / 2)), len = zb - za;
      const c = document.createElement('canvas'); c.width = 2048; c.height = 48; const q = c.getContext('2d');
      q.fillStyle = '#f3ecd8'; q.fillRect(0, 0, 2048, 48); q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = 'bold 30px Georgia, serif';
      for (const s of mine) { const u = (sd > 0 ? (s.z - za) : (zb - s.z)) / len * 2048; q.fillStyle = s.item.price ? '#2a211a' : '#9c2a22'; q.fillText(s.item.price ? s.item.price + ' coins' : 'FREE', u, 26, (s.w / len) * 2048 - 6); q.fillStyle = '#b08d3a'; q.fillRect(u + (s.w / len) * 1024, 4, 2, 40); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.1), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
      const xw = sd > 0 ? x1 : x0; m.position.set(xw - sd * 0.675, FL + 0.8, (za + zb) / 2); m.rotation.y = -sd * Math.PI / 2; g.add(m);
    }
    // the clerk behind the counter, two visitors looking about
    const rng = mulberry32(def.id.length * 31);
    const person = (look, x, z, face) => { const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(0.63); const h = new THREE.Group(); h.add(rig.root); h.position.set(x, FL, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0); h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.add(h); return h; };
    person(OLD_LOOK(rng, def.clerk), 0.4, fit.counter.z - 0.85, 0);
    const vz = (info.inner.z0 + info.inner.z1) / 2;
    person(VISITOR(rng), x1 - 1.6, vz - 1.2, Math.PI / 2 + 0.3);
    person(VISITOR(rng), x0 + 1.7, vz + 1.5, -Math.PI / 2 - 0.2);
    let layout = null;
    if (def.layout && fit.table && !fit.table.round) {
      layout = buildLineLayout(fit.table.hx, fit.table.hz, def.layout);
      layout.group.position.set(0, fit.table.y, fit.table.z); g.add(layout.group);
      const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const q = c.getContext('2d');
      q.fillStyle = '#1d2a22'; q.fillRect(0, 0, 1024, 96); q.textAlign = 'center'; q.textBaseline = 'middle';
      q.fillStyle = '#e6c84c'; q.font = 'bold 40px Georgia, serif'; q.fillText('DURANGO  ·  ANIMAS CANYON  ·  SILVERTON', 512, 36);
      q.fillStyle = '#f3ecd8'; q.font = 'bold 24px Georgia, serif'; q.fillText(def.layout === HO ? 'THE WHOLE LINE IN HOn3 · 1:87 · TWO TRAINS RUNNING' : 'THE WHOLE LINE IN N SCALE · 1:160 · TWO TRAINS RUNNING', 512, 74);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      for (const sd of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.4, fit.table.hz * 1.6), 0.225), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(sd * (fit.table.hx + 0.08), fit.table.y - 0.32, fit.table.z); m.rotation.y = sd * Math.PI / 2; g.add(m); }
    }
    shop.built = { g, layout };
  }

  const near = (shop, x, z) => Math.hypot(shop.F.x - x, shop.F.z - z);
  return {
    sites, shops, stores: STORES,
    update(dt, viewer) {
      let builtOne = false;
      for (const shop of shops) {
        const d = near(shop, viewer.x, viewer.z);
        if (!shop.built) { if (!builtOne && d < BUILD_R) { build(shop); builtOne = true; } else continue; }
        const vis = d < SHOW_R;
        if (shop.built.g.visible !== vis) shop.built.g.visible = vis;
        if (vis && shop.built.layout) shop.built.layout.update(dt);
      }
    },
    setNight(k) { for (const S of sites) S.setNight(k); },
    // the E prompt for the thing in front of you, or the counter: { d, label, go }
    scan(x, z, labels = {}) {
      let best = null;
      for (const shop of shops) {
        if (near(shop, x, z) > shop.where.r) continue;
        const { W, fit, def, info } = shop;
        for (const sl of fit.slots) {
          const xw = sl.side > 0 ? info.inner.x1 : info.inner.x0, [px, pz] = W(xw - sl.side * 1.25, sl.z), d = Math.hypot(px - x, pz - z);
          if (d < Math.min(0.95, sl.w * 0.75) && (!best || d < best.d)) best = { d, label: labels.item ? labels.item(sl.item, shop) : `🛒 Press E — ${sl.item.name}`, go: () => env.shop && env.shop.add(sl.item, def, shop.where) };
        }
        const [tx, tz] = W(0, fit.counter.z + 1.0), d = Math.hypot(tx - x, tz - z);
        if (d < 1.7 && (!best || d < best.d)) best = { d, label: labels.till ? labels.till(def) : `🧾 Press E — ${def.name}`, go: () => env.shop && env.shop.checkout(def, shop.where) };
      }
      return best;
    },
  };
}
