// legoland.js — LEGOLAND Houston: a brick theme park on the open land between Union Station's line and downtown
// (asked for by the owner, 5 Dec 2026: "a Legoland in Houston with many Brick Blocks-themed items and a Brick Blocks train running
// around it", and sets you build at a table, pressing E for each instruction step).
//
// The park is a rectangle x 2388..2520, z 1370..1500 (132 x 130 m), levelled at 2.8 m (route.js FIELD_LEVELS
// 'legoland'). It is 40 m or more from the railway west of it, 20 m from downtown's first avenue east of it, 45 m
// from the glass mansion on the shore to the south, and nothing else stands inside it.
//
//   the gate          east side, on the line of downtown's middle street (z 1406): a brick arch with the LEGOLAND sign
//   Brick Blocks EXPRESS      a 600 mm gauge park railway all the way round inside the fence (463 m), a brick-built engine and
//                     four open cars, stopping at Brick Junction by the gate; E on the platform to ride (E to get off)
//   BUILD & PLAY      a hall with ten build tables: sit at one with E and build its set, E for each instruction step
//                     (legosets.js). A booklet panel shows the step, the parts and a picture of the model so far.
//   THE BIG SHOP      the park's Brick Blocks store (shop.js buildStore): every set from the tables, and park things
//   MINILAND          Houston in bricks: the skyline, Union Station, the Space Center rocket, TX Speedway's tower, the
//                     Galveston pier, with a little train going round
//   giant models      a giant minifigure, a Texas Longhorn, a giraffe, a T. rex, all brick-built
//   DRIVING SCHOOL    little brick cars driving round a small road with traffic lights
//   DUPLO PLAYGROUND  giant DUPLO bricks to climb, a slide, sand pit
//
// Everything is built in world x / z (the park is square to the axes). Footprints are kept in a list and checked
// against each other and the train's track (checkClear()); `TCNM.legolandFx` is the test hook.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, meshHeightAt, addBlocker, addWalkable, addInterior } from './world.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { brickKit, BRICK as C, PLATE, legolandLogoTex } from './gfx/brick.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { broadleafGeometry, TREE_MAT } from './gfx/trees.js';
import { addLamp } from './gfx/nightlights.js';
import { sign, personParts, mergeColored } from './terminal.js';
import { buildStore, SHOP_ITEMS } from './shop.js';
import { snapshot, pictureSlot } from './storeplay.js';
import { LEGO_BUILD_SETS } from './legosets.js';

export const LEGOLAND = { x0: 2388, x1: 2520, z0: 1370, z1: 1500, y: 2.8 };
const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = LEGOLAND;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const gy = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z));
const FLOOR = 0.3;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xd3d1ca });
const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
const HAIR = [0x1a1a1e, 0x6b3a1e, 0xd8b36a, 0x3a2a1c];

// ------------------------------------------------------------------ the train's loop: a rounded rectangle 5 m in from the fence
const TR = { x0: X0 + 5, x1: X1 - 5, z0: Z0 + 5, z1: Z1 - 5, r: 12 };
const LOOP_PTS = (() => {
  const p = [], { x0, x1, z0, z1, r } = TR;
  const arc = (cx, cz, a0) => { for (let k = 1; k <= 16; k++) { const a = a0 + (Math.PI / 2) * k / 16; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  p.push([x1, z0 + r]); p.push([x1, z1 - r]); arc(x1 - r, z1 - r, 0);         // south down the east side (past the gate and the station)
  p.push([x0 + r, z1]); arc(x0 + r, z1 - r, Math.PI / 2);                     // west along the south side
  p.push([x0, z0 + r]); arc(x0 + r, z0 + r, Math.PI);                         // north up the west side
  p.push([x1 - r, z0]); arc(x1 - r, z0 + r, Math.PI * 1.5);                   // east along the north side, back to the start
  return p;
})();
const CUM = [0]; for (let i = 1; i < LOOP_PTS.length; i++) CUM.push(CUM[i - 1] + Math.hypot(LOOP_PTS[i][0] - LOOP_PTS[i - 1][0], LOOP_PTS[i][1] - LOOP_PTS[i - 1][1]));
const LOOP = CUM[CUM.length - 1];
function loopAt(s, out = {}) {
  s = ((s % LOOP) + LOOP) % LOOP; let i = 1; while (i < CUM.length - 1 && CUM[i] < s) i++;
  const t = (s - CUM[i - 1]) / Math.max(1e-6, CUM[i] - CUM[i - 1]), a = LOOP_PTS[i - 1], b = LOOP_PTS[i];
  out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return out;
}
const GATE_Z = 1406;                                   // the gate and the main street, on the line of downtown's middle street
const CROSS_S = GATE_Z - (TR.z0 + TR.r);               // where the main street crosses the line
const STOP_S = 1445 - (TR.z0 + TR.r);                  // where the engine's nose stops at Brick Junction

// a patch of ground (a grid of small faces, so it follows the land), as houstoncity.js lays its streets
const TINT = { asphalt: 0x55585e, paving: 0xd9cdb4, lawn: 0x5da046, gravel: 0xb5a888 };
function patch(x0, z0, x1, z1, kind, lift, tint) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 6)), nz = Math.max(1, Math.ceil((z1 - z0) / 6)), tile = GROUND_TILE[kind] || 6;
  const pos = [], uv = [], idx = [], col = [], c = new THREE.Color(tint ?? TINT[kind] ?? 0xffffff);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, gy(x, z) + lift, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true;
  return m;
}
function words(text, bg, fg, w, h, { px = 1024, font = 'bold', sub = null } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  let size = Math.round(c.height * (sub ? 0.46 : 0.62)); const f = (s) => `${font} ${s}px "Segoe UI", Verdana, sans-serif`; g.font = f(size);
  while (g.measureText(text).width > c.width * 0.9 && size > 10) { size -= 3; g.font = f(size); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, sub ? c.height * 0.38 : c.height / 2);
  if (sub) { g.font = f(Math.round(c.height * 0.2)); g.fillText(sub, c.width / 2, c.height * 0.78); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const plane = (tex, w, h, x, y, z, ry, lit = false) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshLambertMaterial({ map: tex }));
  m.position.set(x, y, z); m.rotation.y = ry; return m;
};

// ------------------------------------------------------------------ the park's own Brick Blocks store
const LL_STORE_ID = 'legoland_shop';
const boxArts = [];                                     // box art waiting for its picture of the built model
function boxArtTex(set) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 320;
  const paint = (pic) => {
    const g = c.getContext('2d'), col = '#' + set.colors[0].toString(16).padStart(6, '0');
    const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, set.big ? '#1b1d22' : '#2a74c9'); gr.addColorStop(1, set.big ? '#05070c' : '#0b3a78');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 320);
    g.fillStyle = col; g.globalAlpha = 0.4; g.fillRect(0, 250, 512, 70); g.globalAlpha = 1;
    if (pic) g.drawImage(pic, 150, 40, 350, 270);
    g.fillStyle = '#ffd500'; g.fillRect(14, 14, 92, 92); g.fillStyle = '#d01012'; g.fillRect(18, 18, 84, 84);
    g.fillStyle = '#ffffff'; g.font = 'italic 900 30px "Arial Black", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = '#000'; g.lineWidth = 4; g.strokeText('Brick Blocks', 60, 61); g.fillText('Brick Blocks', 60, 61);
    g.textAlign = 'left'; g.fillStyle = '#ffd500'; g.font = 'italic 900 30px "Segoe UI", Verdana, sans-serif'; g.fillText(set.line.toUpperCase(), 122, 36);
    g.fillStyle = '#ffffff'; g.font = 'bold 19px "Segoe UI", Verdana, sans-serif'; g.fillText(set.name, 122, 70);
    g.font = 'bold 15px "Segoe UI", Verdana, sans-serif'; g.fillText(`LEGOLAND Houston exclusive · ${set.steps.length} steps`, 122, 94);
    g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText(String(set.num), 16, 298);
    g.textAlign = 'right'; g.font = 'bold 20px "Segoe UI", Verdana, sans-serif'; g.fillText(set.age, 496, 298);
  };
  paint(null);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  boxArts.push({ set, t, paint });
  return t;
}
const artCache = new Map();
const setItem = (set) => ({
  id: 'legoland_set_' + set.id, store: LL_STORE_ID, name: `Brick Blocks ${set.line} ${set.num} · ${set.name}`, emoji: '🧱', price: set.big ? 60 : set.steps.length > 6 ? 25 : 15,
  look: 'legoset', c: set.colors[0], a: set.colors[1], sub: `LEGOLAND Houston exclusive · ${set.steps.length} steps · ages ${set.age}`,
  o: { w: set.big ? 0.48 : 0.3, h: set.big ? 0.3 : 0.19, d: set.big ? 0.1 : 0.065, art: () => { if (!artCache.has(set.id)) artCache.set(set.id, boxArtTex(set)); return artCache.get(set.id); } },
});
const teeTex = () => legolandLogoTex('HOUSTON');
const extra = (slug, name, emoji, price, look, c, a, o) => ({ id: 'legoland_' + slug, store: LL_STORE_ID, name, emoji, price, look, c, a, o, sub: 'LEGOLAND Houston' });
export const LEGOLAND_STORE = {
  id: LL_STORE_ID, name: 'THE BIG SHOP · LEGOLAND', col: 0xe3000b, fg: '#ffffff', clerk: 0xffd500,
  blurb: 'Every set from the Build & Play tables, and LEGOLAND Houston things to take home.',
  items: [
    ...LEGO_BUILD_SETS.map(setItem),
    extra('tee', 'LEGOLAND Houston Tee', '👕', 12, 'tee', 0xffd500, 0xe3000b, { print: teeTex }),
    extra('cap', 'LEGOLAND Cap', '🧢', 10, 'cap', 0xe3000b, 0xffd500),
    extra('storage_brick', 'Giant Red Storage Brick', '🧱', 20, 'box', 0xe3000b, 0xffd500),
    extra('train_model', 'Brick Blocks Express Engine Model', '🚂', 18, 'loco', 0xe3000b, 0x1b2a34),
    extra('giraffe', 'Brick Giraffe Plush', '🦒', 9, 'plush', 0xf2cd37, 0x583927),
    extra('ideas_book', 'Build & Play Ideas Book', '📘', 8, 'book', 0x0055bf, 0xffd500),
    extra('bottle', 'LEGOLAND Water Bottle', '🧴', 7, 'bottle', 0x0055bf, 0xffd500),
    extra('minifig_keyring', 'Minifigure Keyring', '🔑', 4, 'toy', 0xf2cd37, 0xe3000b),
    extra('poster', 'LEGOLAND Houston Poster', '🖼️', 6, 'poster', 0xe3000b, 0xffd500),
  ],
};
// the store's things join every other shop item (backpack, holding them, the checkout) as soon as this file loads
for (const x of LEGOLAND_STORE.items) SHOP_ITEMS[x.id] = x;

// ------------------------------------------------------------------ a walk-in building, like cotafans.js's shells: origin
// at the middle of its open front on the ground, x runs in, z across; `ry` turns it in the world.
function site(root, gx, gz, ry) {
  const gyy = LEGOLAND.y;
  const group = new THREE.Group(); group.position.set(gx, gyy, gz); group.rotation.y = ry; root.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const c = Math.cos(ry), s = Math.sin(ry);
  const W = (x, z) => [gx + x * c + z * s, gz - x * s + z * c];
  const parts = [], glass = [], lights = [], ceil = [];
  const P = (geo, color, x, y, z, ryy = 0) => parts.push({ geo, color, x, y, z, ry: ryy });
  const box = (w, h, d, color, x, y, z) => parts.push({ geo: B(w, h, d), color, x, y, z });
  const block = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addBlocker(wx, wz, ry, hx, hz, gyy + top); };
  const walk = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addWalkable(wx, wz, ry, hx, hz, gyy + top); };
  const room = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addInterior(wx, wz, ry, hx, hz, gyy + FLOOR, gyy + top); };
  const finish = () => {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
    if (glass.length) { const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm); }
    if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
    if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
  };
  return { group, detail, gy: gyy, ry, W, parts, glass, lights, ceil, P, box, block, walk, room, finish };
}
// floor, three walls, a roof out over the front as a canopy, a fascia with the name, glass each side of the door.
// The walls are Brick Blocks-style: courses of coloured bricks with studs along the top of the fascia.
function shell(S, o) {
  const { w, d, h } = o, door = o.door ?? 7, side = (w - door) / 2;
  S.box(d + 1.2, FLOOR, w, 0xe9e4d8, d / 2 - 0.6, FLOOR / 2, 0);
  S.room(d / 2, 0, d / 2, w / 2 - 0.3, FLOOR + h);
  S.walk(d / 2 - 0.6, 0, (d + 1.2) / 2, w / 2, FLOOR);
  const course = 0.6, cols = o.bricks;
  for (let k = 0; k * course < h; k++) {
    const hh = Math.min(course, h - k * course), yy = FLOOR + k * course + hh / 2, col = cols[k % cols.length];
    S.box(0.3, hh - 0.02, w, col, d + 0.15, yy, 0);
    for (const sd of [-1, 1]) S.box(d + 0.3, hh - 0.02, 0.3, col, d / 2, yy, sd * (w / 2 - 0.15));
  }
  S.block(d + 0.15, 0, 0.2, w / 2, FLOOR + h);
  for (const sd of [-1, 1]) S.block(d / 2, sd * (w / 2 - 0.15), d / 2 + 0.15, 0.2, FLOOR + h);
  S.box(d + 2.4, 0.45, w + 0.6, 0x2b2d31, d / 2 - 1.0, FLOOR + h + 0.22, 0);
  S.box(0.5, 1.6, w + 0.6, o.trim, -0.25, FLOOR + h - 0.2, 0);
  for (let z = -w / 2; z < w / 2 - 0.2; z += 0.8) S.P(CY(0.24, 0.24, 0.17, 14), o.trim, -0.25, FLOOR + h + 0.68, z + 0.4);   // studs along the top of the fascia
  sign(S.group, o.name, o.bg, o.fg, Math.min(w - 1, o.name.length * 0.85 + 2), 1.15, -0.52, FLOOR + h - 0.2, 0, -Math.PI / 2, { lit: true, px: 2048 });
  for (const sd of [-1, 1]) {
    const zc = sd * (door / 2 + side / 2);
    S.glass.push({ geo: B(0.05, h - 1.0, side - 0.3), color: 0xffffff, x: 0.15, y: FLOOR + (h - 1.0) / 2, z: zc });
    S.box(0.22, 0.3, side, 0x8a8f96, 0.12, FLOOR + 0.15, zc);
    for (let k = 0; k <= Math.round(side / 3); k++) S.box(0.14, h - 0.95, 0.14, 0x3a3d42, 0.12, FLOOR + (h - 0.95) / 2, sd * door / 2 + sd * k * (side - 0.15) / Math.round(side / 3));
    S.block(0.15, zc, 0.15, side / 2, FLOOR + h);
  }
  S.box(0.2, 0.25, door + 0.2, 0x3a3d42, 0.12, FLOOR + h - 1.05, 0);
  S.ceil.push({ geo: B(d - 0.2, 0.04, w - 0.7), color: 0xffffff, x: d / 2, y: FLOOR + h - 0.02, z: 0 });
  for (let z = -w / 2 + 2; z < w / 2 - 1; z += 3) S.lights.push({ geo: B(d - 1.5, 0.05, 0.2), color: 0xfff6e0, x: d / 2, y: FLOOR + h - 0.06, z });
  for (const sd of [-1, 1]) S.ceil.push({ geo: B(d - 0.4, h - 0.2, 0.03), color: 0xffffff, x: d / 2, y: FLOOR + h / 2, z: sd * (w / 2 - 0.32) });
}

// A person, standing (or sitting on a seat `sit` metres up) in a group's frame. Staff you meet face to face are full
// rigs (gfx/human.js); everybody else is the low-poly merged crowd (terminal.js personParts), one mesh per group,
// made by flushCrowds() at the end. scale 0.63 is an adult (1.75 m).
const crowds = new Map();
function person(parent, look, x, y, z, face, scale = 0.63, sit = null, rigged = false) {
  if (!rigged) {
    const k = scale / 0.63, g = mergeParts(personParts({ shirt: look.shirt, pants: look.pants, skin: look.skin, hair: look.hair ?? 0x3a2a1c, long: !!look.dress }, sit != null ? 'sit' : 'stand'));
    g.scale(k, k, k); g.rotateY(face); g.translate(x, y + (sit != null ? sit - 0.48 * k : 0), z);
    if (!crowds.has(parent)) crowds.set(parent, []); crowds.get(parent).push(g);
    return null;
  }
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, y, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  if (sit != null) {
    for (const l of [rig.legL, rig.legR]) { l.rotation.x = -1.45; l.userData.knee.rotation.x = 1.45; }
    rig.armL.rotation.x = rig.armR.rotation.x = -0.35;
    rig.root.position.y = sit - 1.385 * scale;            // the hips on the seat
  }
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); parent.add(h); return rig;
}
function flushCrowds() {
  for (const [parent, geos] of crowds) { const m = new THREE.Mesh(mergeColored(geos), PART_MAT); m.castShadow = true; parent.add(m); }
  crowds.clear();
}
const looks = (rng, kid = false) => ({ shirt: [C.red, C.blue, C.yellow, C.green, 0xf2f2f2, C.orange, C.azure, C.pink][Math.floor(rng() * 8)], pants: [0x2b2b30, 0x35415c, 0x5b4632, 0x3a5a8a][Math.floor(rng() * 4)], skin: SKIN[Math.floor(rng() * 4)], hair: HAIR[Math.floor(rng() * 4)], shoes: 0x2b2b30, hatStyle: rng() < 0.25 ? 'cap' : 'none', hatColor: rng() < 0.5 ? C.red : C.yellow, shortSleeve: true, dress: !kid && rng() < 0.15 });

// ================================================================== the park
export function buildLegoland(scene) {
  const root = new THREE.Group(); scene.add(root);
  const detail = new THREE.Group(); root.add(detail);      // small things, hidden when you are far away
  const rng = mulberry32(0x1e60);
  const G = LEGOLAND.y;
  const parts = [], P = (geo, color, x, y, z, ry = 0, rx = 0) => parts.push({ geo, color, x, y, z, ry, rx });
  const foot = [];                                         // footprints [name, x0, z0, x1, z1] for checkClear()
  const fp = (name, x0, z0, x1, z1) => foot.push([name, x0, z0, x1, z1]);       // (a name ending in ' area' is a zone: things may stand inside it)
  const amenities = [], labels = { item: null, till: null };
  const env = { toast: null, exitRide: null, getRide: null };
  const big = [];                                          // brick kits at giant sizes, built at the end into one group each
  const kitAt = (unit, x, y, z, ry = 0, o) => { const K = brickKit(unit, o); big.push({ K, x, y, z, ry }); return K; };

  // ---- the ground: a tended lawn over the whole park, paths, the plaza at the gate ----
  root.add(patch(X0, Z0, X1, Z1, 'lawn', 0.05));
  const path = (x0, z0, x1, z1, tint) => root.add(patch(x0, z0, x1, z1, 'paving', 0.08, tint));
  path(X0 + 10, GATE_Z - 4, X1 + 21.5, GATE_Z + 4);                    // the main street, from downtown's sidewalk to the west end
  path(2450, GATE_Z + 4, 2456, Z1 - 11);                                // north-south path
  path(2456, 1442, X1 - 11, 1446);                                     // east-west path between the playground and the driving school
  path(X0 + 11, 1468, 2450, 1472);                                     // path south of Miniland
  path(2462, 1398, 2508, 1402);                                        // the forecourt in front of the hall and the shop
  path(X1 - 10.4, 1416, X1 - 6.8, 1450, 0xc9c1ad);                     // walk to the station platform

  // ---- the fence: a low wall of coloured bricks round the park, gaps for the gate ----
  {
    const K = kitAt(0.4, 0, G, 0, 0, { maxStuds: 4000 });               // giant 1 × 4 bricks: 1.6 m long, 0.4 m thick, 0.48 m tall
    const cols = [C.red, C.yellow, C.blue, C.green];
    const run = (ax, a0, a1, fixed, gapA, gapB) => {
      for (let a = a0, i = 0; a < a1 - 0.01; a += 1.6, i++) {
        const b = Math.min(a1, a + 1.6); if (gapA != null && b > gapA && a < gapB) continue;
        const len = (b - a) / 0.4;
        if (ax === 'x') K.brick(a / 0.4, fixed / 0.4 - 0.5, 0, len, 1, 3, cols[i % 4]); else K.brick(fixed / 0.4 - 0.5, a / 0.4, 0, 1, len, 3, cols[i % 4]);
      }
    };
    run('x', X0, X1, Z0); run('x', X0, X1, Z1); run('z', Z0, Z1, X0); run('z', Z0, Z1, X1, GATE_Z - 5, GATE_Z + 5);
    // blockers along each wall (0.48 m tall: you cannot step over it), and the gate's gap
    addBlocker((X0 + X1) / 2, Z0, 0, (X1 - X0) / 2, 0.25, G + 1.0); addBlocker((X0 + X1) / 2, Z1, 0, (X1 - X0) / 2, 0.25, G + 1.0);
    addBlocker(X0, (Z0 + Z1) / 2, 0, 0.25, (Z1 - Z0) / 2, G + 1.0);
    addBlocker(X1, (Z0 + GATE_Z - 5) / 2, 0, 0.25, (GATE_Z - 5 - Z0) / 2, G + 1.0); addBlocker(X1, (GATE_Z + 5 + Z1) / 2, 0, 0.25, (Z1 - GATE_Z - 5) / 2, G + 1.0);
  }

  // ---- the gate: two towers of giant bricks and an arch with the LEGOLAND sign ----
  {
    const gx = X1, K = kitAt(0.4, gx, G, GATE_Z, 0, { maxStuds: 64 });
    const tower = [C.red, C.yellow, C.blue, C.red, C.green, C.yellow, C.blue, C.red, C.yellow, C.green, C.red, C.blue, C.yellow, C.red, C.green, C.blue, C.red];   // 17 giant bricks: 8.2 m
    for (const sd of [-1, 1]) {
      const z0 = sd < 0 ? -12.5 : 7.5;                                  // in studs of 0.4 m: each tower 2 m square, 5 m from the middle
      tower.forEach((col, k) => K.brick(-2.5 + (k % 2 ? 0.25 : 0), z0 + (k % 2 ? -0.25 : 0), k * 3, 5, 5, 3, col));
      addBlocker(gx, GATE_Z + sd * 6, 0, 1.1, 1.1, G + 8.4);
      fp('gate tower', gx - 1.1, GATE_Z + sd * 6 - 1.1, gx + 1.1, GATE_Z + sd * 6 + 1.1);
    }
    K.brick(-2, -13, 51, 4, 26, 3, C.yellow);                            // the beam across the top (8.2 m up)
    const logo = plane(legolandLogoTex('HOUSTON'), 7.4, 4.6, gx + 0.22, G + 5.8, GATE_Z, Math.PI / 2);
    const logoB = plane(legolandLogoTex('HOUSTON'), 7.4, 4.6, gx - 0.22, G + 5.8, GATE_Z, -Math.PI / 2);
    detail.add(logo, logoB);
    P(B(0.4, 4.8, 7.8), 0xf4f4f4, gx, G + 5.8, GATE_Z);                  // the sign board hangs under the beam (3.4 m clear below it)
    // welcome flags and two greeters in park shirts
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const fz = GATE_Z + sd * (8.5 + k * 3); P(CY(0.05, 0.06, 6, 8), 0xdddddd, gx + 2.2, G + 3, fz); P(B(0.04, 1.4, 2.0), [C.red, C.yellow, C.blue][k], gx + 2.2, G + 5.2, fz + 1.0); }
    person(detail, { shirt: C.yellow, pants: 0x2b2b30, skin: SKIN[1], hair: HAIR[0], shoes: 0x2b2b30, hatStyle: 'cap', hatColor: C.red }, gx + 1.6, G, GATE_Z - 3.6, Math.PI / 2, 0.63, null, true);
    person(detail, { shirt: C.yellow, pants: 0x2b2b30, skin: SKIN[3], hair: HAIR[3], shoes: 0x2b2b30 }, gx + 1.6, G, GATE_Z + 3.8, Math.PI / 2, 0.63, null, true);
    // the park map by the gate (inside, facing the gate)
    // the park map, inside past the crossing, on the corner of the forecourt (facing the gate)
    detail.add(plane(parkMapTex(), 4.2, 3.0, 2509.62, G + 2.2, 1399, Math.PI / 2));
    P(B(0.2, 3.4, 4.5), 0x2b2d31, 2509.5, G + 2.0, 1399); addBlocker(2509.5, 1399, 0, 0.2, 2.3, G + 3.7);
    fp('map board', 2509.3, 1396.7, 2509.7, 1401.3);
  }

  // ---- the Brick Blocks Express: track, the crossing at the gate, Brick Junction, the train ----
  const train = buildTrain(root, detail, P, fp, amenities, env);

  // ---- BUILD & PLAY hall and THE BIG SHOP, side by side on the north side, fronts on the forecourt ----
  const hall = site(root, 2496, 1398, Math.PI / 2);                    // front at z 1398, 20 m across (x 2486..2506), 16 m deep
  shell(hall, { w: 20, d: 16, h: 5, bricks: [C.yellow, C.red, C.blue, C.green], trim: C.red, name: 'BUILD & PLAY', bg: '#e3000b', fg: '#ffffff', door: 8 });
  fp('build & play hall', 2486, 1382, 2506, 1398);
  const tables = buildTables(hall, amenities, env);
  hall.finish();
  const shopS = site(root, 2476, 1398, Math.PI / 2);                   // x 2468..2484
  shell(shopS, { w: 16, d: 16, h: 5, bricks: [C.red, C.yellow], trim: C.yellow, name: 'THE BIG SHOP', bg: '#ffd500', fg: '#e3000b', door: 7 });
  fp('the big shop', 2468, 1382, 2484, 1398);
  {
    const st = buildStore(LEGOLAND_STORE, { x0: 16 - 6.2, x1: 16, z0: -8 + 0.35, z1: 8 - 0.35 }, { group: shopS.group, P: shopS.P, box: shopS.box, block: shopS.block, lights: shopS.lights, ceil: shopS.ceil, glass: shopS.glass });
    const [cx, cz] = shopS.W(st.center.x, st.center.z), where = { def: LEGOLAND_STORE, x: cx, z: cz, r: 16 };
    for (const pr of st.products) { const [x, z] = shopS.W(pr.x, pr.z); amenities.push({ x, z, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return labels.item ? labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, LEGOLAND_STORE, where) }); }
    const [tx, tz] = shopS.W(st.till.x, st.till.z);
    amenities.push({ x: tx, z: tz, r: 1.7, kind: 'shoptill', store: st, get label() { return labels.till ? labels.till(LEGOLAND_STORE) : `🧾 Press E — ${LEGOLAND_STORE.name}`; }, use: (c) => c.shop.checkout(LEGOLAND_STORE, where) });
    // a giant brick tower in the shop's window bay, and bins of loose bricks in the middle (pick-a-brick wall)
    const K = brickKit(0.1, { maxStuds: 200 });
    for (let k = 0; k < 6; k++) K.brick(-2, -2, k * 3, 4, 4, 3, [C.red, C.yellow, C.blue, C.green, C.orange, C.white][k]);
    const kg = K.build(); kg.position.set(2.2, FLOOR, -5); shopS.detail.add(kg); shopS.block(2.2, -5, 0.3, 0.3, FLOOR + 1.8);
    shopS.box(1.2, 1.0, 4.0, 0xf4f4f4, 5.5, FLOOR + 0.5, 1.5); shopS.block(5.5, 1.5, 0.65, 2.05, FLOOR + 1.1);
    for (let i = 0; i < 6; i++) shopS.box(0.5, 0.12, 0.55, [C.red, C.yellow, C.blue, C.green, C.orange, C.lime][i], 5.5 + (i % 2 ? 0.28 : -0.28), FLOOR + 1.03, 1.5 - 1.4 + Math.floor(i / 2) * 1.4);
    shopS.finish();
  }

  // ---- MINILAND: Houston in bricks ----
  const mini = buildMiniland(root, detail, P, fp, kitAt);

  // ---- giant brick models ----
  {
    // a giant minifigure waving at the plaza (3 m tall)
    const fx = 2460, fz = 1414.5;
    const K = kitAt(0.72, fx, G, fz, 0, { maxStuds: 0 });
    K.figure(0, 0, 0, { torso: C.red, legs: C.blue, hands: C.yellow, hat: C.red }, Math.PI / 2 + 0.3);
    addBlocker(fx, fz, 0, 1.1, 0.9, G + 3.1); fp('giant minifigure', fx - 1.1, fz - 0.9, fx + 1.1, fz + 0.9);
    // a Texas Longhorn (2.6 m to its back, 5.4 m from horn to horn)
    longhorn(kitAt(0.2, 2438, G, 1390.5, 0, { maxStuds: 30 }));
    addBlocker(2438, 1390.5, 0, 3.0, 2.0, G + 3.4); fp('brick longhorn', 2435, 1388.5, 2441, 1392.5);
    // a giraffe (5 m tall)
    giraffe(kitAt(0.16, 2414, G, 1390, 0.4, { maxStuds: 30 }));
    addBlocker(2414, 1390, 0.4, 1.0, 1.9, G + 5.0); fp('brick giraffe', 2411.5, 1386.5, 2416.5, 1393.5);
    // a T. rex (4 m tall), in the south-west corner
    trex(kitAt(0.3, 2421, G, 1482, Math.PI / 2, { maxStuds: 30 }));           // 5 m tall, 11 m nose to tail, along the path
    addBlocker(2421, 1482, 0, 6.2, 1.3, G + 5.2); fp('brick t. rex', 2414.8, 1480.7, 2427.2, 1483.3);
    // a giant astronaut minifigure beside the north-south path
    const K2 = kitAt(0.6, 2461, G, 1478, 0, { maxStuds: 0 });
    K2.figure(0, 0, 0, { torso: C.white, legs: C.white, hands: C.white, helmet: C.white }, -Math.PI / 2);
    addBlocker(2461, 1478, 0, 0.9, 0.8, G + 2.6); fp('giant astronaut', 2460, 1477, 2462, 1479);
    for (const [x, z, t] of [[2438, 1395.4, 'TEXAS LONGHORN · 61,000 BRICKS'], [2414, 1395.4, 'GIRAFFE · 48,000 BRICKS'], [2424, 1477.8, 'T. REX · 180,000 BRICKS']]) {
      P(B(1.4, 0.7, 0.08), 0x2b2d31, x, G + 0.7, z, 0); P(B(0.08, 0.7, 0.08), 0x2b2d31, x, G + 0.35, z);
      detail.add(plane(words(t, '#2b2d31', '#ffd500', 1.36, 0.6, { px: 512 }), 1.36, 0.6, x, G + 0.7, z + (z > 1440 ? -0.05 : 0.05), z > 1440 ? Math.PI : 0));
    }
  }

  // ---- DUPLO playground and the driving school ----
  playground(root, detail, P, fp, kitAt, rng, amenities);
  const school = drivingSchool(root, detail, P, fp, kitAt);

  // ---- trees, lamps, benches, flower beds, park visitors ----
  {
    const spots = [[2400, 1380], [2426, 1382], [2448, 1382], [2400, 1414], [2447.8, 1413.5], [2400, 1474], [2446, 1488], [2466, 1488], [2508, 1490],
      [2510, 1412], [2459, 1440], [2459, 1460], [2398.6, 1452], [2430, 1397.3], [2482, 1413], [2413, 1380], [2462, 1384], [2398.6, 1430], [2434, 1488], [2410, 1490.5],
      [2480, 1490], [2507, 1470], [2507, 1456], [2463, 1447.6], [2440, 1476], [2456, 1390], [2409, 1396.5]];
    const geo = broadleafGeometry(77, { height: 3.0, spread: 2.8 });
    const im = new THREE.InstancedMesh(geo, TREE_MAT, spots.length); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    spots.forEach(([x, z], i) => { const k = 0.85 + rng() * 0.3; e.set(0, rng() * 6.28, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, G, z), q, new THREE.Vector3(k, k, k)); im.setMatrixAt(i, m4); addBlocker(x, z, 0, 0.35, 0.35, G + 3); fp('tree', x - 0.5, z - 0.5, x + 0.5, z + 0.5); });
    im.castShadow = true; root.add(im);
    // giant 2×4 bricks left about the lawns like toys (each 2 m long), singly and in little stacks
    { const KB = kitAt(0.5, 0, G + 0.05, 0, 0, { maxStuds: 16 }), cols = [C.red, C.yellow, C.blue, C.green, C.orange, C.lime, C.white];
      [[2424, 1390, 0, 2], [2450, 1396, 1, 1], [2402, 1411.5, 0, 1], [2436, 1482, 1, 3], [2446, 1478, 0, 1], [2505.5, 1447, 1, 2], [2463, 1489.5, 0, 2], [2494, 1490.5, 0, 1], [2432, 1487.5, 1, 2], [2511, 1458, 1, 1]].forEach(([x, z, turn, n], i) => {
        for (let k = 0; k < n; k++) { const w = turn ? 2 : 4, d = turn ? 4 : 2, off = k % 2 ? 1 : 0; KB.brick(Math.round(x / 0.5) + (turn ? 0 : off), Math.round(z / 0.5) + (turn ? off : 0), k * 3, w, d, 3, cols[(i + k) % 7]); }
        const hw = turn ? 0.5 : 1.25, hd = turn ? 1.25 : 0.5, bx = Math.round(x / 0.5) * 0.5 + (turn ? 0.5 : 1.25), bz = Math.round(z / 0.5) * 0.5 + (turn ? 1.25 : 0.5);
        addBlocker(bx, bz, 0, hw + 0.05, hd + 0.05, G + n * 0.6); fp('giant brick', bx - hw, bz - hd, bx + hw, bz + hd);
      }); }
    // brick flowers (1.2 m tall) in beds along the paths
    { const KF = kitAt(0.1, 0, G + 0.05, 0, 0, { maxStuds: 0 }), petals = [C.red, C.yellow, C.pink, C.orange, C.white, C.purple];
      const frng = mulberry32(0xf10);
      for (const [bx, bz, n, ax] of [[2402, 1399.6, 10, 'x'], [2418, 1399.6, 8, 'x'], [2441, 1399.6, 6, 'x'], [2406, 1412.4, 9, 'x'], [2420, 1412.4, 12, 'x'], [2448.6, 1446, 10, 'z'], [2457.4, 1462, 10, 'z'], [2462, 1412.3, 12, 'x'], [2404, 1473.5, 14, 'x']]) {
        for (let i = 0; i < n; i++) { const x = Math.round((bx + (ax === 'x' ? i * 1.1 : 0)) / 0.1), z = Math.round((bz + (ax === 'z' ? i * 1.1 : 0)) / 0.1), h = 16 + Math.floor(frng() * 12), c = petals[Math.floor(frng() * 6)];
          KF.round(x, z, 0, 0.5, h, C.green, { studs: false, seg: 8 }); KF.tile(x - 2, z - 0.5, h * 0.5, 4, 1, 1, C.green); KF.round(x, z, h, 2.2, 3, c, { studs: false, seg: 10 }); KF.round(x, z, h + 3, 1, 2, C.yellow, { studs: false, seg: 10 }); }
      } }
    // lamps along the main street and the north-south path, benches between them
    for (const [x, z] of [[2404, 1401], [2420, 1401], [2436, 1401], [2448, 1411], [2468, 1411], [2484, 1411], [2500, 1411], [2449, 1430], [2457, 1450], [2449, 1470], [2457, 1486]]) {
      P(CY(0.07, 0.1, 4.2, 10), 0x1f3a6b, x, G + 2.1, z); P(new THREE.SphereGeometry(0.26, 14, 10), 0xfff1c4, x, G + 4.35, z); P(CY(0.3, 0.3, 0.08, 14), C.red, x, G + 4.6, z);
      addLamp(x, G + 4.3, z, { ground: G + 0.08 }); addBlocker(x, z, 0, 0.12, 0.12, G + 4.4);
    }
    for (const [x, z, ry] of [[2412, 1401.2, 0], [2428, 1401.2, 0], [2476, 1410.8, Math.PI], [2492, 1410.8, Math.PI], [2449.2, 1440, Math.PI / 2], [2456.8, 1460, -Math.PI / 2], [2449.2, 1480, Math.PI / 2]]) {
      const c = Math.cos(ry), s = Math.sin(ry), L = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      for (const [lx, lz, w, h, d, yy, col] of [[0, 0, 1.6, 0.06, 0.42, 0.45, C.red], [0, -0.22, 1.6, 0.42, 0.06, 0.72, C.red], [-0.7, 0, 0.08, 0.45, 0.4, 0.22, 0x2b2d31], [0.7, 0, 0.08, 0.45, 0.4, 0.22, 0x2b2d31]]) { const [px, pz] = L(lx, lz); P(B(w, h, d), col, px, G + yy, pz, ry); }
      addBlocker(x, z, ry, 0.82, 0.28, G + 0.5);
    }
    // a bed of flowers in pots along the south side of the main street inside the gate
    for (let i = 0; i < 18; i++) {
      const fx = 2494 + (i % 9) * 1.6 - 6, fz = GATE_Z + 5.9 + Math.floor(i / 9) * 0.7;
      P(CY(0.18, 0.12, 0.3, 8), [C.red, C.yellow, C.pink, C.orange][i % 4], fx, G + 0.3, fz); P(CY(0.03, 0.03, 0.2, 5), 0x2e7d32, fx, G + 0.12, fz);
    }
    // visitors walking about (standing, as if looking) and sitting on the benches
    const spotsP = [[2470, 1404.5, 1.2], [2471, 1407.5, -1.4], [2440, 1404, 2.6], [2441.2, 1405, -2.2], [2453, 1425, 0], [2453.5, 1455, 3.1], [2480, 1444, -1.6], [2430, 1470, 0.5], [2505.5, 1405, 1.6], [2489, 1400.5, 3.14], [2432, 1398.2, 0.1], [2416, 1398, 0.2]];
    spotsP.forEach(([x, z, f], i) => { const kid = i % 3 === 1; person(detail, looks(rng, kid), x, G + 0.08, z, f, kid ? 0.42 : 0.62); fp('visitor', x - 0.3, z - 0.3, x + 0.3, z + 0.3); });
    person(detail, looks(rng), 2412, G, 1401.6, Math.PI, 0.62, 0.48); person(detail, looks(rng, true), 2476.5, G, 1410.4, 0, 0.42, 0.48);
  }

  flushCrowds();
  for (const k of big) { const g = k.K.build(); g.position.set(k.x, k.y, k.z); g.rotation.y = k.ry; root.add(g); }
  const sm = new THREE.Mesh(mergeParts(parts), PART_MAT); sm.castShadow = true; sm.receiveShadow = true; root.add(sm);

  // ---- every frame ----
  let artPumped = 0;
  function update(dt, px, pz) {
    const near = Math.hypot(px - (X0 + X1) / 2, pz - (Z0 + Z1) / 2) < 700;
    detail.visible = near;
    train.update(dt);
    mini.update(dt);
    if (near) { school.update(dt); tables.update(dt, px, pz); }
    if (artPumped < boxArts.length && Math.hypot(px - (X0 + X1) / 2, pz - (Z0 + Z1) / 2) < 250 && pictureSlot()) {   // (only close by, and not every frame)              // one box picture a frame, once the game can draw pictures
      const a = boxArts[artPumped];
      const m = modelOf(a.set, a.set.steps.length);
      const pic = snapshot(m, 360, 270, { yaw: 0.75, pitch: 0.4 });
      if (pic) { a.paint(pic); a.t.needsUpdate = true; artPumped++; }
    }
  }
  function checkClear() {
    const bad = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) {
      const a = foot[i], b = foot[j];
      const zone = (p, q) => / area$/.test(p[0]) && !/ area$/.test(q[0]) && q[1] >= p[1] && q[3] <= p[3] && q[2] >= p[2] && q[4] <= p[4];   // wholly inside a zone is fine
      if (a[1] < b[3] && b[1] < a[3] && a[2] < b[4] && b[2] < a[4] && !zone(a, b) && !zone(b, a)) bad.push(`${a[0]} × ${b[0]}`);
    }
    // nothing within 2.6 m of the train's line (its cars are 1.6 m wide), except the station's own platform
    for (const f of foot) {
      if (f[0] === 'platform' || f[0] === 'crossing') continue;
      for (let s = 0; s < LOOP; s += 1) { const q = loopAt(s); const dx = Math.max(f[1] - q.x, 0, q.x - f[3]), dz = Math.max(f[2] - q.z, 0, q.z - f[4]); if (Math.hypot(dx, dz) < 2.6) { bad.push(`${f[0]} too near the line at s ${s}`); break; } }
      if (f[1] < X0 + 0.3 || f[3] > X1 + 3 || f[2] < Z0 + 0.3 || f[4] > Z1 - 0.3) bad.push(`${f[0]} outside the park`);
    }
    return bad;
  }
  return {
    group: root, update, amenities, labels, env, train, tables, mini, school, checkClear, foot, LOOP,
    near: (x, z) => (Math.abs(x - (X0 + X1) / 2) < 120 && Math.abs(z - (Z0 + Z1) / 2) < 120 ? amenities : []),
    setShopLabels(item, till) { labels.item = item; labels.till = till; },
    places: [{ name: 'LEGOLAND Houston', x: X1 - 6, z: GATE_Z, kind: 'town' }],
  };
}

// ------------------------------------------------------------------ the park map board at the gate
function parkMapTex() {
  const W = 1024, H = 732, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#ffd500'; g.fillRect(0, 0, W, H); g.fillStyle = '#7cc35a'; g.fillRect(30, 110, W - 60, H - 140);
  g.fillStyle = '#e3000b'; g.font = 'italic 900 64px "Arial Black", "Segoe UI", sans-serif'; g.textAlign = 'center'; g.fillText('LEGOLAND HOUSTON · PARK MAP', W / 2, 78);
  // the map: north up, the gate on the right (east)
  const sx = (x) => 30 + (x - X0) / (X1 - X0) * (W - 60), sz = (z) => 110 + (z - Z0) / (Z1 - Z0) * (H - 140);
  g.strokeStyle = '#5b3a1e'; g.lineWidth = 9; g.setLineDash([16, 8]); g.beginPath(); LOOP_PTS.forEach(([x, z], i) => (i ? g.lineTo(sx(x), sz(z)) : g.moveTo(sx(x), sz(z)))); g.closePath(); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#e8dcc2'; g.fillRect(sx(X0 + 10), sz(GATE_Z - 4), sx(X1) - sx(X0 + 10), sz(GATE_Z + 4) - sz(GATE_Z - 4)); g.fillRect(sx(2450), sz(GATE_Z), sx(2456) - sx(2450), sz(Z1 - 11) - sz(GATE_Z));
  const area = (x0, z0, x1, z1, col, t) => { g.fillStyle = col; g.fillRect(sx(x0), sz(z0), sx(x1) - sx(x0), sz(z1) - sz(z0)); g.fillStyle = '#ffffff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.strokeStyle = '#000'; g.lineWidth = 4; const cx = (sx(x0) + sx(x1)) / 2, cz = (sz(z0) + sz(z1)) / 2; t.split('\n').forEach((l, i) => { g.strokeText(l, cx, cz + i * 28); g.fillText(l, cx, cz + i * 28); }); };
  area(2486, 1382, 2506, 1398, '#e3000b', 'BUILD &\nPLAY');
  area(2468, 1382, 2484, 1398, '#c79a00', 'BIG\nSHOP');
  area(2400, 1416, 2446, 1466, '#2a74c9', 'MINILAND\nHOUSTON');
  area(2462, 1416, 2488, 1438, '#2e9e4f', 'DUPLO\nPLAY');
  area(2491, 1416, 2504, 1436, '#b0562a', 'BRICK\nCAFÉ');
  area(2466, 1450, 2504, 1486, '#55585e', 'DRIVING\nSCHOOL');
  area(2508.5, 1418, 2511.5, 1448, '#5b3a1e', '');
  g.fillStyle = '#17181b'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif';
  g.textAlign = 'right'; g.fillText('🚂 BRICK JUNCTION', sx(2507), sz(1452)); g.fillText('GATE ▶', W - 40, sz(GATE_Z) + 8);
  g.textAlign = 'left'; g.fillText('🦒 🐂', sx(2410), sz(1395)); g.fillText('🦖', sx(2418), sz(1484));
  g.fillStyle = '#e3000b'; g.beginPath(); g.arc(sx(2510.5), sz(1399), 13, 0, 6.3); g.fill(); g.fillStyle = '#17181b'; g.textAlign = 'right'; g.fillText('YOU ARE HERE', sx(2510.5) - 4, sz(1399) - 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ------------------------------------------------------------------ the Brick Blocks Express
// 600 mm gauge (as most park railways). A brick-built engine (a little steam engine the way Brick Blocks builds one) and four
// open cars with roofs, 23 m in all. 4 m/s round the loop (about two minutes a lap), 15 s at Brick Junction.
function buildTrain(root, detail, P, fp, amenities, env) {
  const G = LEGOLAND.y, GAUGE = 0.6;
  // the track: sleepers every 0.6 m, two rails, ballast
  {
    const q = {};
    for (let s = 0; s < LOOP; s += 0.6) { loopAt(s, q); P(B(1.1, 0.08, 0.18), 0x6b4a2c, q.x, G + 0.1, q.z, q.yaw); }
    for (let s = 0; s < LOOP; s += 2) { loopAt(s + 1, q); for (const e of [-GAUGE / 2, GAUGE / 2]) P(B(0.05, 0.08, 2.05), 0x8b8f96, q.x + Math.cos(q.yaw) * e, G + 0.18, q.z - Math.sin(q.yaw) * e, q.yaw); }
    const ballast = [];
    for (let s = 0; s < LOOP; s += 3) { loopAt(s + 1.5, q); ballast.push({ geo: B(1.7, 0.06, 3.05), color: 0x9c9284, x: q.x, y: G + 0.06, z: q.z, ry: q.yaw }); }
    const bm = new THREE.Mesh(mergeParts(ballast), PART_MAT); bm.receiveShadow = true; root.add(bm);
  }
  // the crossing at the gate: boards between the rails, crossbucks and flashing lights each side
  const lamps = [];
  {
    const q = loopAt(CROSS_S);
    P(B(8, 0.1, 1.8), 0x8a6a46, q.x, G + 0.17, q.z, Math.PI / 2);
    for (const sd of [-1, 1]) {
      const x = q.x + sd * 2.0, z = GATE_Z + sd * 4.6;
      P(CY(0.06, 0.06, 2.6, 10), 0xf4f4f4, x, G + 1.3, z);
      for (const r of [0.6, -0.6]) P(B(0.04, 0.18, 1.2), 0xf4f4f4, x + sd * 0.08, G + 2.45, z, 0, r);       // the crossbuck
      for (const dz of [-0.24, 0.24]) { const L = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), new THREE.MeshBasicMaterial({ color: 0x3a0a0a })); L.position.set(x + sd * 0.07, G + 1.95, z + dz); L.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; detail.add(L); lamps.push(L); }
      P(B(0.12, 0.3, 0.75), 0x17181b, x, G + 1.95, z);
      addBlocker(x, z, 0, 0.12, 0.12, G + 2.6);
      fp('crossing', x - 0.2, z - 0.2, x + 0.2, z + 0.2);
    }
  }
  // Brick Junction: the platform on the inside of the line, a canopy of brick columns, the name board
  {
    const x0 = TR.x1 - 4.6, x1 = TR.x1 - 1.25, z0 = 1418, z1 = 1448, h = 0.5;
    P(B(x1 - x0, h, z1 - z0), 0xb9b4aa, (x0 + x1) / 2, G + h / 2, (z0 + z1) / 2); P(B(0.3, 0.02, z1 - z0), 0xf2cd37, x1 - 0.15, G + h + 0.01, (z0 + z1) / 2);
    addWalkable((x0 + x1) / 2, (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, G + h);
    for (const z of [z0 + 0.3, z1 - 0.3]) P(B(x1 - x0, h, 0.6), 0xb9b4aa, (x0 + x1) / 2, G + h / 2, z);            // (the ends slope down: ramps)
    fp('platform', x0, z0, x1, z1);
    for (const z of [z0 + 2, z0 + 10, z0 + 20, z1 - 2]) { const k2 = brickKit(0.25, { maxStuds: 10 }); for (let k = 0; k < 6; k++) k2.brick(-1, -1, k * 3, 2, 2, 3, [C.red, C.yellow, C.blue][k % 3]); const g = k2.build(); g.position.set(x0 + 0.6, G + h, z); root.add(g); addBlocker(x0 + 0.6, z, 0, 0.3, 0.3, G + h + 2.3); }
    const roof = brickKit(0.5, { maxStuds: 2000 }); roof.brick(-4, -31, 0, 8, 62, 1.5, C.red); const rg = roof.build(); rg.position.set(x0 + 1.6, G + h + 2.25, (z0 + z1) / 2); root.add(rg);
    for (const sd of [-1, 1]) detail.add(plane(words('BRICK JUNCTION', '#e3000b', '#ffffff', 5, 0.8, { px: 1024, font: '900', sub: 'Brick Blocks EXPRESS · ALL ABOARD!' }), 5, 0.8, x0 + 1.6 + sd * 2.05, G + h + 2.7, (z0 + z1) / 2, sd * Math.PI / 2));
  }

  // the engine and cars, from bricks (unit 0.125 m: a stud every 12.5 cm; the cars are 1.5 m wide)
  const U = 0.125, Pl = U * PLATE;
  const cars = [];
  const loco = () => {
    const K = brickKit(U, { maxStuds: 500 });
    K.brick(-6, -20, 10, 12, 40, 3, C.black);
    for (const z of [12, 2, -8]) for (const sd of [-1, 1]) K.wheel(sd * 2.7, z, 5, 2, 0.6, C.black, C.red);
    K.tile(-6.15, -20, 10.5, 0.3, 40, 1.5, C.yellow); K.tile(5.85, -20, 10.5, 0.3, 40, 1.5, C.yellow);
    K.tube(0, 24.25, -5, 21, 4.5, C.red); for (const z of [2, 10]) K.tube(0, 24.25, z, 0.6, 4.65, C.black);
    K.tube(0, 24.25, 16, 3, 4.7, C.black); K.tile(-1, 19, 22, 2, 0.6, 4, C.yellow);
    K.round(0, 16.5, 34, 1.6, 14, C.black, { top: 2.2 }); K.round(0, 6, 34, 2, 5, C.yellow, { top: 1.2 });
    K.slope(-5, 20, 6, 10, 2, 4, C.yellow, '-z');
    K.brick(-6, -6, 13, 12, 1, 24, C.red); K.tile(-4.5, -6.1, 27, 3, 1.2, 6, C.trans); K.tile(1.5, -6.1, 27, 3, 1.2, 6, C.trans);
    K.brick(-6, -19, 13, 1, 13, 12, C.red); K.brick(5, -19, 13, 1, 13, 12, C.red); K.brick(-5, -19, 13, 10, 1, 12, C.red);
    for (const [x, z] of [[-6, -19], [5, -19]]) K.brick(x, z, 25, 1, 1, 12, C.red);
    K.brick(-7, -20, 37, 14, 15, 2, C.black);
    K.tile(-5, -21, 10.5, 10, 1, 2, C.red); K.tile(-5, 20, 10.5, 10, 1, 2, C.red);
    const g = K.build();
    const drv = new THREE.Group(); g.add(drv); person(drv, { shirt: C.blue, pants: 0x2b2b30, skin: SKIN[0], hair: HAIR[1], shoes: 0x2b2b30, hatStyle: 'cap', hatColor: C.blue }, 0, 0, -12 * U, 0, 0.62, 13 * Pl + 0.42);
    return { g, len: 5.2 };
  };
  const coach = (col, i) => {
    const K = brickKit(U, { maxStuds: 600 });
    K.brick(-6, -17, 8, 12, 34, 2, C.dgray);
    for (const z of [11, -11]) for (const sd of [-1, 1]) K.wheel(sd * 2.7, z, 4, 1.6, 0.6, C.black, C.lgray);
    K.tile(-6, -17, 10, 12, 34, 1, C.tan);
    K.brick(-6, -17, 11, 1, 34, 9, col); K.brick(5, -17, 11, 1, 34, 9, col); K.brick(-5, -17, 11, 10, 1, 9, col); K.brick(-5, 16, 11, 10, 1, 9, col);
    for (const z of [-11, 0, 11]) { K.brick(-5, z - 1.2, 11, 10, 2.4, 9, C.white); K.tile(-5, z - 1.8, 20, 10, 0.6, 9, C.white); }
    for (const [x, z] of [[-5.5, -16.5], [5.5, -16.5], [-5.5, 16.5], [5.5, 16.5]]) K.round(x, z, 20, 0.35, 24, C.lgray, { studs: false });
    K.brick(-6.5, -17.5, 44, 13, 35, 2, [C.white, C.yellow, C.white, C.yellow][i]);
    const g = K.build();
    const seats = [];
    for (const z of [-11, 0, 11]) { const m = new THREE.Group(); m.position.set(-0.32, 0, z * U); g.add(m); seats.push(m); }
    return { g, len: 4.4, seats };
  };
  const set = [loco(), ...[C.red, C.blue, C.yellow, C.green].map(coach)];
  const rng = mulberry32(0x7a1);
  set.forEach((c, i) => {
    c.g.traverse((o) => { if (o.isMesh) o.__noCull = true; });
    root.add(c.g); cars.push(c);
    if (i > 0) for (let k = 0; k < 3; k++) if (rng() < 0.55) { const kid = rng() < 0.5; person(c.g, looks(rng, kid), (rng() < 0.5 ? 0.32 : -0.32), 0, [-11, 0, 11][k] * U + 0.05, 0, kid ? 0.42 : 0.6, 20 * Pl); }
  });
  const mounts = set.slice(1).flatMap((c) => c.seats);
  // the ride: E on the platform while the train stands there
  const ride = { name: 'Brick Blocks Express', emoji: '🚂', board: { x: TR.x1 - 3, y: G + 0.5, z: 1433 }, mounts, seat: { x: 0, y: 20 * Pl - 0.76, z: 0 }, camDist: 9 };
  const st = { s: STOP_S, run: 0, v: 0, dwell: 15, aboard: false };
  amenities.push({
    x: TR.x1 - 3, z: 1433, r: 9, y: G + 0.5, kind: 'legoexpress',
    get label() { return st.dwell > 0 ? '🚂 Press E — ride the Brick Blocks Express round LEGOLAND' : '🚂 Brick Blocks Express: wait here, the train comes round every two minutes'; },
    use: (c) => { if (st.dwell > 0) { c.boardRide(ride); c.toast('🚂 All aboard the Brick Blocks Express! Once round the park. Press E to get off.', 6000); } else c.toast('🚂 The train is out on the line. It stops here every two minutes.', 4000); },
  });
  const f = {}, r = {};
  const place = () => {
    let off = 0;
    for (const c of cars) {
      const sc = st.s - off - c.len / 2;
      loopAt(sc + c.len * 0.32, f); loopAt(sc - c.len * 0.32, r);
      c.g.position.set((f.x + r.x) / 2, LEGOLAND.y + 0.22, (f.z + r.z) / 2); c.g.rotation.y = Math.atan2(f.x - r.x, f.z - r.z);
      off += c.len + 0.35;
    }
  };
  place();
  let flash = 0;
  const lampOn = new THREE.Color(0xff2a1a), lampOff = new THREE.Color(0x3a0a0a);
  function update(dt) {
    if (st.dwell > 0) { st.dwell -= dt; st.v = 0; }
    else {
      const d = LOOP - st.run;                          // metres left of this lap (a whole lap, stop to stop)
      const vMax = Math.min(4, Math.max(0.5, Math.sqrt(2 * 0.6 * Math.max(0, d - 0.2))));
      st.v = st.v < vMax ? Math.min(vMax, st.v + 0.5 * dt) : Math.max(vMax, st.v - 1.0 * dt);
      const mv = Math.min(d, st.v * dt); st.s += mv; st.run += mv;
      if (LOOP - st.run < 0.3) { st.s = STOP_S; st.run = 0; st.v = 0; st.dwell = 15; const rd = env.getRide && env.getRide(); if (rd === ride && env.toast) env.toast('🚂 Brick Junction! Press E to get off, or stay on for another lap.', 5000); }
      if (st.s >= LOOP) st.s -= LOOP;
    }
    place();
    // the crossing's lights flash while the train is within 25 m of it, or over it
    let near = false; const tail = st.s - 24;
    for (let k = 0; k <= 4; k++) { const s = tail + (24 + 25) * k / 4; let d = CROSS_S - s; d = ((d % LOOP) + LOOP) % LOOP; if (d < 25) near = true; }
    flash += dt;
    lamps.forEach((L, i) => L.material.color.copy(near && ((Math.floor(flash * 2.2) + (i >> 1)) % 2) ? lampOn : lampOff));
  }
  return { update, ride, cars, state: st, get info() { return { s: +st.s.toFixed(1), v: +st.v.toFixed(2), dwell: +st.dwell.toFixed(1), loop: +LOOP.toFixed(0) }; }, skip(s) { st.s = ((s % LOOP) + LOOP) % LOOP; st.run = ((st.s - STOP_S) % LOOP + LOOP) % LOOP; st.dwell = 0; place(); } };
}

// ------------------------------------------------------------------ the build tables (the hall's frame: x in from the front)
const BUILT_KEY = 'tcnm_legoland_built';
const loadBuilt = () => { try { return JSON.parse(localStorage.getItem(BUILT_KEY) || '{}'); } catch (e) { return {}; } };
const saveBuilt = (b) => { try { localStorage.setItem(BUILT_KEY, JSON.stringify(b)); } catch (e) { /* this visit only */ } };

// a set's model as far as step n: one group per step (each step's own bricks), on the table's top at y 0, centred
export function modelOf(set, n, logs = null) {
  const g = new THREE.Group(), steps = [];
  set.steps.forEach((st, i) => {
    const K = brickKit(set.unit, { maxStuds: 900 }), log = [];
    const proxy = new Proxy(K, { get: (t, p) => (typeof t[p] === 'function' && p !== 'build' ? (...a) => { log.push([p, a]); t[p](...a); return proxy; } : t[p]) });
    st.put(proxy);
    const sg = K.build(); sg.visible = i < n; g.add(sg); steps.push(sg); if (logs) logs.push(log);
  });
  // centre it: the finished model's footprint on the middle of the table, its lowest brick on the top
  const box = new THREE.Box3(); for (const s of steps) { s.updateMatrixWorld(true); s.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone(); if (o.isInstancedMesh) bb.expandByScalar(set.unit * 0.5); box.union(bb); } }); }
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  for (const s of steps) { s.position.set(-cx, -box.min.y, -cz); s.userData.y0 = -box.min.y; }
  g.userData.steps = steps; g.userData.size = box.getSize(new THREE.Vector3());
  return g;
}
const LABEL = (p, a) => {
  if (p === 'wheel') return ['wheel', a[5] ?? C.black];
  if (p === 'figure') return ['minifigure', (a[3] || {}).torso ?? C.red];
  if (p === 'round') return [`round ${Math.round(a[3] * 2)}×${Math.round(a[3] * 2)}`, a[5]];
  if (p === 'tube') return ['round tube', a[5]];
  const w = Math.max(1, Math.round(a[3])), d = Math.max(1, Math.round(a[4])), h = a[5];
  const kind = p === 'slope' ? 'slope' : h <= 1 ? (p === 'tile' ? 'tile' : 'plate') : h === 3 ? 'brick' : `${Math.round(h / 3 * 10) / 10}-high brick`;
  return [`${Math.min(w, d)}×${Math.max(w, d)} ${kind}`, a[6]];
};
function buildTables(S, amenities, env) {
  // ten tables in two rows of five, each with a stool on the side nearer the door (you face the back wall)
  const rows = [11.5, 6], cols = [-7.6, -3.8, 0, 3.8, 7.6];
  const tables = [], built = loadBuilt();
  const TH = 0.74;                                             // table top, a real table's height
  LEGO_BUILD_SETS.forEach((set, i) => {
    const x = rows[Math.floor(i / 5)], z = cols[i % 5] + 0.3;
    // the table: a white top with a green baseplate on it, four legs, a tub of bricks
    S.box(1.4, 0.06, 2.2, 0xf4f4f4, x, FLOOR + TH - 0.03, z); for (const [lx, lz] of [[-0.6, -1.0], [0.6, -1.0], [-0.6, 1.0], [0.6, 1.0]]) S.box(0.07, TH - 0.06, 0.07, 0x9aa0a8, x + lx, FLOOR + (TH - 0.06) / 2, z + lz);
    S.box(0.56, 0.008, 0.56, C.green, x + 0.05, FLOOR + TH + 0.004, z - 0.3);        // a 48 × 48 baseplate under the model (not the big sets': they bring their own)
    S.box(0.34, 0.14, 0.26, set.colors[0], x + 0.35, FLOOR + TH + 0.07, z + 0.7);           // a tub of the set's bricks
    S.block(x, z, 0.72, 1.12, FLOOR + TH);
    // the stool, on the door side
    S.P(CY(0.2, 0.2, 0.06, 18), C.red, x - 1.0, FLOOR + 0.48, z - 0.3); S.P(CY(0.04, 0.04, 0.45, 8), 0x9aa0a8, x - 1.0, FLOOR + 0.225, z - 0.3);
    // the set's number and name on a little card on the table's far edge
    const card = plane(words(`${set.num} · ${set.name}`, '#ffd500', '#e3000b', 1.0, 0.16, { px: 512 }), 1.0, 0.16, x + 0.64, FLOOR + TH + 0.1, z, -Math.PI / 2);
    card.rotation.x = 0; S.detail.add(card);
    const model = new THREE.Group(); model.position.set(x + 0.05, FLOOR + TH + 0.009, z - 0.3); model.rotation.y = -Math.PI / 2; S.detail.add(model);
    const stool = new THREE.Group(); stool.position.set(x - 1.0, FLOOR + 0.51, z - 0.3); stool.rotation.y = Math.PI / 2; S.group.add(stool);
    const [wx, wz] = S.W(x - 1.0, z - 0.3);
    const t = { set, x, z, wx, wz, model, stool, step: built[set.id] ? set.steps.length : 0, done: !!built[set.id], m: null, drop: 0 };
    t.ride = { name: 'build table', emoji: '🧱', board: { x: wx, z: wz - 0.8 }, mounts: [stool], seat: { x: 0, y: -0.74, z: -0.05 }, camDist: 1.9 };
    tables.push(t);
    amenities.push({ x: wx, z: wz, r: 1.1, y: S.gy, kind: 'legobuild',
      get label() { return t.done ? `🧱 Press E — build the ${set.name} again (${set.steps.length} steps)` : t.step ? `🧱 Press E — carry on building the ${set.name} (step ${t.step + 1} of ${set.steps.length})` : `🧱 Press E — sit down and build: Brick Blocks ${set.line} ${set.name} (${set.steps.length} steps)`; },
      use: (c) => startBuild(t, c) });
  });
  // the shelf of finished models along the back wall: MY BUILDS
  S.box(0.5, 0.05, 16, 0xf4f4f4, 15.4, FLOOR + 1.3, 0); S.box(0.5, 0.05, 16, 0xf4f4f4, 15.4, FLOOR + 1.9, 0);
  sign(S.group, 'MY BUILDS · finished sets go on show here', '#0055bf', '#ffffff', 6.5, 0.5, 15.6, FLOOR + 3.0, 0, -Math.PI / 2, { lit: true, px: 1024 });
  const shelfSpots = LEGO_BUILD_SETS.map((s, i) => ({ x: 15.4, y: FLOOR + (i < 5 ? 1.33 : 1.93), z: -6.4 + (i % 5) * 3.2 }));
  // a staff member, and children building at two of the tables
  person(S.detail, { shirt: C.yellow, pants: 0x2b2b30, skin: SKIN[2], hair: HAIR[0], shoes: 0x2b2b30, hatStyle: 'cap', hatColor: C.red }, 2.0, FLOOR, 7, -Math.PI / 2, 0.62, null, true);
  person(S.detail, { shirt: C.green, pants: 0x35415c, skin: SKIN[0], hair: HAIR[2], shoes: 0x2b2b30 }, 13.6, FLOOR, 1.6, Math.PI * 0.75, 0.42);
  person(S.detail, { shirt: C.orange, pants: 0x35415c, skin: SKIN[3], hair: HAIR[0], shoes: 0x2b2b30 }, 8.6, FLOOR, -5.6, Math.PI * 0.6, 0.42);

  // ---- building: sit down, E for each step ----
  let cur = null, panel = null, keyFn = null;
  const shown = (t) => {                                       // the model on the table, built as far as t.step (made when first needed)
    if (!t.m) { t.m = modelOf(t.set, t.step); t.model.add(t.m); }
    t.m.userData.steps.forEach((s, i) => { s.visible = i < t.step; });
  };
  const onShelf = new Map();
  const showOnShelf = (t) => {                                 // a finished set also goes on the MY BUILDS shelf
    if (onShelf.has(t.set.id)) return;
    const i = LEGO_BUILD_SETS.indexOf(t.set), sp = shelfSpots[i], m = modelOf(t.set, t.set.steps.length);
    const k = Math.min(1, 0.5 / Math.max(m.userData.size.x, m.userData.size.z)); m.scale.setScalar(k);
    m.position.set(sp.x, sp.y, sp.z); m.rotation.y = -Math.PI / 2 + 0.5; S.detail.add(m); onShelf.set(t.set.id, m);
  };
  function startBuild(t, c) {
    if (cur) return;
    if (t.done) { t.step = 0; t.done = false; }
    cur = { t, c, logs: [], pic: null };
    shown(t);
    c.boardRide(t.ride);
    // the booklet: the step, the parts, a picture of the model so far (drawn from a second copy of the model)
    cur.pic = modelOf(t.set, t.step, cur.logs);
    panel = document.createElement('div');
    panel.style.cssText = 'position:fixed;right:16px;bottom:16px;width:380px;z-index:10001;background:#fffdf4;color:#17181b;border:4px solid #ffd500;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.45);font-family:"Segoe UI",Verdana,sans-serif;overflow:hidden';
    for (const ev of ['pointerdown', 'mousedown', 'wheel', 'touchstart']) panel.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(panel);
    keyFn = (e) => {
      if (!cur) return;
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) next(); }
      else if (e.code === 'Escape' || e.code === 'KeyQ') { e.stopImmediatePropagation(); e.preventDefault(); leave(); }
    };
    window.addEventListener('keydown', keyFn, true);
    c.toast(`🧱 Brick Blocks ${t.set.line} ${t.set.name}: ${t.set.steps.length} steps. Press E for each step, Esc to stand up.`, 6000);
    draw();
  }
  function next() {
    const t = cur.t, set = t.set;
    if (t.step >= set.steps.length) { leave(); return; }
    t.step++; shown(t); t.drop = 0.3; t.m.userData.steps[t.step - 1].position.y += 0.05; t.dropStep = t.step - 1;
    if (t.step === set.steps.length) {
      t.done = true; const b = loadBuilt(), first = !b[set.id]; b[set.id] = 1; saveBuilt(b); showOnShelf(t);
      const coins = set.big ? 25 : 10;
      if (first && cur.c.addCoins) cur.c.addCoins(coins);
      cur.c.toast(first ? `🎉 You built the ${set.name}! +${coins}🪙. It is on the MY BUILDS shelf now.` : `🎉 Built it again: the ${set.name}!`, 6000);
    }
    draw();
  }
  function leave() {
    if (!cur) return;
    const c = cur.c; cur = null;
    window.removeEventListener('keydown', keyFn, true); keyFn = null;
    if (panel) { panel.remove(); panel = null; }
    if (env.exitRide && env.getRide && env.getRide()) env.exitRide();
    void c;
  }
  function draw() {
    if (!panel || !cur) return;
    const t = cur.t, set = t.set, n = t.step, N = set.steps.length, done = n >= N;
    cur.pic.userData.steps.forEach((s, i) => { s.visible = i < Math.max(1, n); });
    const cv = snapshot(cur.pic, 360, 240, { yaw: 0.75, pitch: 0.42, fill: 0.8 });
    // the parts for the NEXT step (what you are about to add), grouped by kind and colour
    const list = done ? [] : (() => { const m = new Map(); for (const [p, a] of cur.logs[n]) { const [lab, col] = LABEL(p, a); const k = lab + '|' + col; m.set(k, { lab, col, n: (m.get(k)?.n || 0) + 1 }); } return [...m.values()]; })();
    const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
    panel.innerHTML = `
      <div style="background:#e3000b;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center">
        <b style="font-size:15px">Brick Blocks ${set.line} ${set.num}</b><span style="background:#ffd500;color:#e3000b;font-weight:900;border-radius:6px;padding:2px 8px">${done ? 'DONE!' : `STEP ${n + 1} / ${N}`}</span></div>
      <div style="padding:8px 12px 4px;font-weight:800;font-size:16px">${set.name}</div>
      <div data-pic style="margin:0 12px;height:240px;border-radius:8px;background:linear-gradient(#e9f3ff,#c9dcf2);display:flex;align-items:center;justify-content:center;overflow:hidden">${n === 0 ? '<div style="opacity:.6;font-weight:700">Open the bags… let\'s build!</div>' : ''}</div>
      <div style="padding:8px 12px;font-size:15px;min-height:40px"><b>${done ? '🎉 Finished! Well built.' : set.steps[n].say}</b></div>
      ${done ? '' : `<div style="padding:0 12px 6px;display:flex;flex-wrap:wrap;gap:6px">${list.map((q) => `<span style="display:inline-flex;align-items:center;gap:5px;border:2px solid #ddd;border-radius:6px;padding:2px 6px;font-size:12px;background:#fff"><i style="display:inline-block;width:16px;height:12px;border-radius:2px;background:${hex(q.col)};border:1px solid #0003"></i>${q.n}× ${q.lab}</span>`).join('')}</div>`}
      <div style="display:flex;gap:8px;padding:8px 12px 12px">
        <button data-next style="flex:1;padding:9px;border:0;border-radius:8px;background:#ffd500;color:#17181b;font-weight:900;font-size:15px;cursor:pointer">${done ? 'Stand up (E)' : n === 0 ? 'Start building (E)' : 'Next step (E)'}</button>
        <button data-leave style="padding:9px 12px;border:0;border-radius:8px;background:#ddd;font-weight:700;cursor:pointer">Leave (Esc)</button></div>`;
    if (cv && n > 0) { cv.style.cssText = 'width:360px;height:240px'; panel.querySelector('[data-pic]').appendChild(cv); }
    panel.querySelector('[data-next]').onclick = () => next();
    panel.querySelector('[data-leave]').onclick = () => leave();
  }
  // the finished sets from earlier visits are made when you first come near the hall
  let madeDone = false;
  function update(dt, px, pz) {
    if (!madeDone && Math.hypot(px - S.group.position.x, pz - S.group.position.z) < 40) { madeDone = true; for (const t of tables) if (t.done) { shown(t); showOnShelf(t); } }
    if (cur && env.getRide && env.getRide() !== cur.t.ride) leave();         // (got up some other way)
    for (const t of tables) if (t.drop > 0 && t.m) { const s = t.m.userData.steps[t.dropStep]; const k = Math.min(1, dt / t.drop); s.position.y -= (s.position.y - s.userData.y0) * k; t.drop -= dt; if (t.drop <= 0) s.position.y = s.userData.y0; }
  }
  return { tables, update, get building() { return cur ? { set: cur.t.set.id, step: cur.t.step } : null; }, next: () => cur && next(), leave: () => leave(), start: (i, c) => startBuild(tables[i], c), showOnShelf };
}

// ------------------------------------------------------------------ MINILAND (x 2400..2446, z 1416..1466)
function buildMiniland(root, detail, P, fp, kitAt) {
  const G = LEGOLAND.y, x0 = 2401, x1 = 2446, z0 = 1416, z1 = 1465;
  root.add(patch(x0, z0, x1, z1, 'lawn', 0.07, 0x4f9a3c));
  // a low brick kerb round it (knee high) with an opening on the path side (east)
  const K = kitAt(0.1, 0, G, 0, 0, { maxStuds: 0 });
  const kerb = (ax, a0, a1, f) => { for (let a = a0; a < a1 - 0.01; a += 1.2) { const b = Math.min(a1, a + 1.2); if (ax === 'z' && f === x1 && b > 1436 && a < 1444) continue; if (ax === 'x') K.brick(a / 0.1, f / 0.1 - 1, 0, (b - a) / 0.1, 2, 9, C.dgray, { studs: false }); else K.brick(f / 0.1 - 1, a / 0.1, 0, 2, (b - a) / 0.1, 9, C.dgray, { studs: false }); } };
  kerb('x', x0, x1, z0); kerb('x', x0, x1, z1); kerb('z', z0, z1, x0); kerb('z', z0, z1, x1);
  addBlocker((x0 + x1) / 2, z0, 0, (x1 - x0) / 2, 0.12, G + 0.6); addBlocker((x0 + x1) / 2, z1, 0, (x1 - x0) / 2, 0.12, G + 0.6); addBlocker(x0, (z0 + z1) / 2, 0, 0.12, (z1 - z0) / 2, G + 0.6);
  addBlocker(x1, (z0 + 1436) / 2, 0, 0.12, (1436 - z0) / 2, G + 0.6); addBlocker(x1, (1444 + z1) / 2, 0, 0.12, (z1 - 1444) / 2, G + 0.6);
  fp('miniland area', x0, z0, x1, z1);
  // a gravel walk inside, round the models
  for (const [a, b, c, d] of [[x0 + 1, 1438, x1, 1442], [x0 + 1, z0 + 1, x0 + 3, z1 - 1], [x0 + 1, z0 + 1, x1 - 1, z0 + 3], [x0 + 1, z1 - 3, x1 - 1, z1 - 1]]) root.add(patch(a, b, c, d, 'gravel', 0.09));
  detail.add(plane(words('MINILAND HOUSTON', '#2a74c9', '#ffffff', 4, 0.7, { px: 1024, font: '900', sub: 'built from 1.2 million bricks' }), 4, 0.7, x1 + 0.2, G + 1.3, 1446.6, Math.PI / 2));
  P(B(0.1, 1.3, 0.1), 0x2b2d31, x1 + 0.15, G + 0.65, 1445); P(B(0.1, 1.3, 0.1), 0x2b2d31, x1 + 0.15, G + 0.65, 1448.2);
  // models: each in its own kit, unit 0.1 m (a stud every 10 cm), so the towers stand 3 to 6 m and you look up at them
  const u = 0.1, R = (x, z, name, w, d) => { fp(name, x, z, x + w * u, z + d * u); addBlocker(x + w * u / 2, z + d * u / 2, 0, w * u / 2, d * u / 2, G + 1.2); return kitAt(u, x, G + 0.07, z, 0, { maxStuds: 36 }); };
  // downtown Houston: glass towers in bands of glass and stone on a street grid (11 x 6 m)
  {
    const k = R(2408, 1423, 'mini downtown', 110, 60);
    const tw = [[4, 4, 16, 14, 78, C.dblue], [26, 4, 14, 12, 60, C.lgray], [46, 4, 16, 16, 102, C.azure], [68, 4, 14, 14, 54, C.tan], [88, 4, 16, 14, 84, C.sand],
      [4, 38, 14, 16, 48, C.tan], [24, 38, 18, 16, 126, C.black], [48, 38, 14, 14, 72, C.sand], [68, 38, 16, 16, 90, C.dblue], [90, 38, 14, 14, 42, C.lgray]];
    k.tile(0, 0, 0, 110, 60, 1, C.dgray); k.tile(0, 26, 1, 110, 6, 0.3, C.black); for (let x = 2; x < 108; x += 6) k.tile(x, 28.7, 1.3, 3, 0.6, 0.2, C.yellow);
    for (const [x, z, w, d, h, col] of tw) { for (let y = 1; y < h; y += 6) { k.tile(x, z, y, w, d, 4, col); k.tile(x + 0.25, z + 0.25, y + 4, w - 0.5, d - 0.5, 2, C.trans); } k.brick(x + 2, z + 2, h + 1, w - 4, d - 4, 3, C.lgray); }
    for (let i = 0; i < 9; i++) { k.round(6 + i * 12, 24, 1, 0.3, 6, C.brown, { studs: false }); k.round(6 + i * 12, 24, 7, 1.4, 5, C.green, { top: 0.4, studs: false }); }
  }
  // the dome stadium
  {
    const k = R(2409.5, 1431, 'mini stadium', 50, 50);
    k.tile(0, 0, 0, 50, 50, 1, C.dgray); k.round(25, 25, 1, 22, 16, C.lgray, { studs: false, seg: 32 }); k.round(25, 25, 17, 22, 14, C.white, { top: 6, studs: false, seg: 32 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.tile(25 + Math.cos(a) * 22.2 - 0.5, 25 + Math.sin(a) * 22.2 - 0.5, 1, 1, 1, 16, C.blue); }
  }
  // the Space Center rocket on its pad (a Saturn V at about 1:18: 6 m tall), with the launch tower
  {
    const k = R(2423, 1425.5, 'mini rocket', 40, 30);
    k.tile(0, 0, 0, 40, 30, 2, C.lgray); k.tile(0, 0, 2, 40, 1, 0.3, C.yellow); k.tile(0, 29, 2, 40, 1, 0.3, C.yellow);
    const cx = 15, cz = 15;
    k.round(cx, cz, 2, 5, 60, C.white, { studs: false }); k.round(cx, cz, 62, 5, 4, C.black, { studs: false }); k.round(cx, cz, 66, 4.2, 40, C.white, { studs: false });
    k.round(cx, cz, 106, 3.4, 26, C.white, { studs: false }); k.round(cx, cz, 132, 3.4, 8, C.lgray, { top: 1.2, studs: false }); k.round(cx, cz, 140, 0.5, 14, C.red, { studs: false });
    for (const [x, z] of [[-6, -1], [5, -1], [-1, -6], [-1, 5]]) k.tile(cx + x, cz + z, 2, 1, 2, 18, C.black);
    for (let y = 2; y < 128; y += 9) k.brick(27, 13, y, 4, 4, 9, y % 2 ? C.red : C.dred, { studs: false });
    for (const y of [40, 80, 118]) k.tile(19, 14.5, y, 8, 1, 1, C.lgray);
    k.tile(24, 2, 1.2, 12, 6, 12, C.white); k.tile(24, 2, 13.2, 12, 6, 1, C.blue);                     // the launch control building
  }
  // the San Jacinto Monument: a tall stone column with a star on top, and its long pool
  {
    const k = R(2431, 1430.5, 'mini monument', 80, 24);
    k.tile(0, 0, 0, 80, 24, 1, C.green); k.tile(22, 8, 1, 56, 8, 0.4, C.azure); k.tile(2, 2, 1, 18, 20, 4, C.tan);
    k.tile(7, 7, 5, 8, 10, 6, C.tan); let w = 6; for (let y = 11; y < 110; y += 11) { k.tile(11 - w / 2, 12 - w / 2, y, w, w, 11, C.tan); w = Math.max(2.4, w - 0.4); }
    k.round(11, 12, 110, 1.6, 3, C.white, { studs: false }); k.round(11, 12, 113, 2.2, 5, C.white, { top: 0.3, studs: false, seg: 5 });
  }
  // Union Station with its clock tower
  {
    const k = R(2408, 1444.5, 'mini union station', 70, 34);
    k.tile(0, 0, 0, 70, 34, 1, C.lgray); for (let y = 1; y < 19; y += 3) k.brick(6, 6, y, 58, 18, 3, C.tan, { studs: false });
    for (let x = 10; x < 60; x += 8) { k.tile(x, 23.8, 5, 4, 0.4, 9, C.trans); k.round(x - 2, 25.5, 1, 0.7, 18, C.white, { studs: false }); }
    k.slope(5, 5, 19, 60, 10, 8, C.red, '+z'); k.slope(5, 15, 19, 60, 10, 8, C.red, '-z');
    k.brick(29, 9, 19, 12, 12, 36, C.tan); k.round(35, 15, 55, 6.5, 12, C.sand, { top: 1, studs: false }); k.round(35, 21.2, 44, 3, 0.6, C.white, { studs: false });
  }
  // the Port of Houston: a container ship at the wharf under a crane
  {
    const k = R(2408, 1451.5, 'mini port', 80, 40);
    k.tile(0, 0, 0, 80, 26, 1, C.azure); k.tile(0, 26, 0, 80, 14, 3, C.lgray);
    k.tile(8, 6, 1, 60, 12, 6, C.dblue); k.tile(6, 8, 1, 2, 8, 6, C.dblue); k.tile(68, 8, 1, 3, 8, 5, C.dblue); k.tile(8, 6, 7, 60, 12, 1, C.dred);
    const cc = [C.red, C.blue, C.orange, C.green, C.yellow, C.white];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) for (let l = 0; l < 2 + ((i + j) % 2); l++) k.brick(20 + i * 7, 7 + j * 5.5, 8 + l * 6, 6, 4.5, 6, cc[(i + j * 2 + l) % 6], { studs: false });
    k.tile(10, 8, 8, 7, 8, 14, C.white); k.tile(11, 9, 22, 5, 6, 4, C.white); k.round(13.5, 12, 26, 1, 6, C.dred, { studs: false });
    for (const x of [34, 46]) { k.tile(x, 28, 3, 2, 2, 50, C.orange); k.tile(x, 36, 3, 2, 2, 50, C.orange); } k.tile(33, 4, 53, 16, 36, 3, C.orange); k.tile(39, 12, 40, 3, 3, 13, C.black);
    for (let i = 0; i < 5; i++) k.brick(56 + (i % 3) * 7, 28 + Math.floor(i / 3) * 5.5, 3, 6, 4.5, 6, cc[i], { studs: false });
  }
  // TX Speedway's Observation Tower: the red tubes of the veil round a white core, beside a strip of track with cars on it
  {
    const k = R(2419, 1444.5, 'mini cota tower', 46, 36);
    k.tile(0, 0, 0, 46, 36, 1, C.green); k.tile(0, 24, 1, 46, 9, 0.4, C.dgray); for (let x = 1; x < 44; x += 4) { k.tile(x, 23.4, 1, 2, 0.6, 0.6, x % 8 < 4 ? C.red : C.white); k.tile(x, 33, 1, 2, 0.6, 0.6, x % 8 < 4 ? C.white : C.red); }
    [[8, C.red], [18, C.silver], [27, C.orange], [37, C.dblue]].forEach(([x, c], i) => { k.tile(x, 26 + (i % 2) * 3, 1.6, 5, 1.6, 1.2, c); for (const dx of [0.4, 3.8]) for (const dz of [-0.5, 1.6]) k.tile(x + dx, 26 + (i % 2) * 3 + dz, 1.4, 0.9, 0.5, 1.4, C.black); });
    const cx = 14, cz = 11;
    k.tile(cx - 6, cz - 6, 1, 12, 12, 2, C.lgray); k.round(cx, cz, 3, 1.2, 104, C.white, { studs: false });
    for (let i = 0; i < 17; i++) { const a = i / 17 * Math.PI * 2; k.round(cx + Math.cos(a) * 3.6, cz + Math.sin(a) * 3.6, 3, 0.32, 96 - (i % 4) * 6, C.red, { studs: false, seg: 8 }); }
    k.round(cx, cz, 107, 4.2, 4, C.white, { studs: false });
    k.tile(26, 4, 1, 16, 10, 14, C.lgray); k.tile(25, 3, 15, 18, 12, 1, C.red);                         // a grandstand
  }
  // Galveston: the beach and the sea, the Pleasure Pier with its wheel
  {
    const k = R(2425, 1451.5, 'mini galveston', 90, 56);
    k.tile(0, 36, 0, 90, 20, 2, C.tan); k.tile(0, 0, 0, 90, 36, 1, C.azure);
    for (let x = 30; x < 62; x += 6) for (const z of [8, 30]) k.round(x, z, 1, 0.5, 9, C.brown, { studs: false });
    k.tile(28, 4, 10, 34, 34, 1, C.rbrown);
    const wx = 45, wz = 12;                                                                             // the wheel, across the pier
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; k.tile(wx + Math.cos(a) * 9 - 0.6, wz, 36 + Math.sin(a) * 22.5 - 1.5, 1.2, 1.2, 3, [C.red, C.yellow, C.blue, C.green][i % 4]); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI; k.parts.push({ geo: new THREE.BoxGeometry(18 * u, 0.02, 0.02), color: C.white, x: wx * u, y: 36 * u * PLATE, z: (wz + 0.6) * u, rz: a }); }
    k.tile(wx - 3, wz - 2, 11, 1, 1, 25, C.white); k.tile(wx + 2, wz - 2, 11, 1, 1, 25, C.white); k.tile(wx - 3, wz + 2.4, 11, 1, 1, 25, C.white); k.tile(wx + 2, wz + 2.4, 11, 1, 1, 25, C.white);
    k.tile(32, 26, 11, 10, 8, 9, C.red); k.tile(31, 25, 20, 12, 10, 1, C.white); k.tile(48, 28, 11, 8, 6, 7, C.yellow);
    for (let i = 0; i < 7; i++) { k.round(6 + i * 12, 46, 2, 0.2, 7, C.white, { studs: false }); k.round(6 + i * 12, 46, 9, 2.4, 2, [C.red, C.yellow, C.blue][i % 3], { top: 0.2, studs: false }); }
  }
  // Hobby Airport: a runway, a little terminal and a jet
  {
    const k = R(2430, 1421.8, 'mini airport', 100, 26);
    k.tile(0, 0, 0, 100, 26, 1, C.green); k.tile(2, 3, 1, 96, 7, 0.3, C.dgray); for (let x = 6; x < 96; x += 8) k.tile(x, 6.2, 1.3, 4, 0.6, 0.2, C.white);
    k.tile(60, 14, 1, 30, 9, 8, C.white); k.tile(60, 14, 9, 30, 9, 1, C.blue); k.round(94, 18, 1, 1.2, 18, C.lgray, { studs: false }); k.round(94, 18, 19, 2.2, 4, C.trans, { studs: false });
    k.tube(22, 9, 12, 16, 1.5, C.white, 14); k.tile(13, 18, 8.2, 18, 4, 0.8, C.white); k.tile(21.4, 12, 11, 1.2, 3, 7, C.red); k.tile(18.5, 12.4, 9.5, 7, 2, 0.6, C.white);
  }
  // a little brick train going round Miniland on its own oval (0.6 m from the kerb)
  const ox0 = x0 + 4.5, ox1 = x1 - 3, oz0 = z0 + 4.5, oz1 = z1 - 4.5, orr = 4;
  const pts = []; { const arc = (cx, cz, a0) => { for (let k = 1; k <= 10; k++) { const a = a0 + Math.PI / 2 * k / 10; pts.push([cx + Math.cos(a) * orr, cz + Math.sin(a) * orr]); } };
    pts.push([ox1, oz0 + orr]); pts.push([ox1, oz1 - orr]); arc(ox1 - orr, oz1 - orr, 0); pts.push([ox0 + orr, oz1]); arc(ox0 + orr, oz1 - orr, Math.PI / 2); pts.push([ox0, oz0 + orr]); arc(ox0 + orr, oz0 + orr, Math.PI); pts.push([ox1 - orr, oz0]); arc(ox1 - orr, oz0 + orr, Math.PI * 1.5); }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = cum[cum.length - 1];
  const at = (s, o) => { s = ((s % L) + L) % L; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return o; };
  { const q = {}; for (let s = 0; s < L; s += 0.4) { at(s, q); P(B(0.5, 0.03, 0.1), 0x6b4a2c, q.x, G + 0.1, q.z, q.yaw); }
    for (let s = 0; s < L; s += 1) { at(s + 0.5, q); for (const e of [-0.16, 0.16]) P(B(0.03, 0.03, 1.03), 0x8b8f96, q.x + Math.cos(q.yaw) * e, G + 0.125, q.z - Math.sin(q.yaw) * e, q.yaw); } }
  // (the models stand clear of the little line: the downtown block's east edge is 1.2 m inside its west side)
  const mt = [];
  for (let i = 0; i < 5; i++) {
    const k = brickKit(0.1, { maxStuds: 40 });
    if (i === 0) { k.brick(-2, -6, 1, 4, 12, 2, C.black); k.brick(-2, -6, 3, 4, 4, 6, C.red); k.tube(0, 6, -2, 8, 1.8, C.red); k.round(0, 4.5, 9, 0.6, 4, C.black, { studs: false }); }
    else { k.brick(-2, -5, 1, 4, 10, 2, C.black); k.brick(-2, -5, 3, 4, 10, 5, [C.blue, C.yellow, C.green, C.orange][i - 1]); }
    for (const z of [-3.5, 3.5]) for (const s of [-1, 1]) k.wheel(s * 1.6, z, 1.2, 0.6, 0.3);
    const g = k.build(); g.traverse((o) => { if (o.isMesh) o.__noCull = true; }); detail.add(g); mt.push(g);
  }
  let s = 0; const q = {}, r = {};
  function update(dt) {
    s += dt * 1.5;
    mt.forEach((g, i) => { const c = s - i * 1.32; at(c + 0.35, q); at(c - 0.35, r); g.position.set((q.x + r.x) / 2, G + 0.14, (q.z + r.z) / 2); g.rotation.y = Math.atan2(q.x - r.x, q.z - r.z); });
  }
  update(0);
  return { update };
}

// ------------------------------------------------------------------ giant brick animals (unit 0.16 m bricks)
function longhorn(K) {
  const col = C.rbrown;
  for (const x of [-5, 3]) for (const z of [-2, 1]) { K.brick(x, z, 0, 2, 2, 2, C.black); K.brick(x, z, 2, 2, 2, 22, col); }
  K.brick(-6, -3, 24, 12, 6, 15, col); K.tile(-2, -3.05, 27, 4, 0.2, 8, C.white); K.tile(-1, 2.85, 28, 3, 0.2, 7, C.white);
  K.brick(6, -2, 30, 3, 4, 9, col); K.brick(9, -1.5, 27, 3, 3, 10, col); K.tile(12, -1, 27, 0.4, 2, 3, C.tan);
  K.tile(9.5, -8.5, 37, 1, 7, 2, C.white); K.tile(9.5, 1.5, 37, 1, 7, 2, C.white); K.tile(9.5, -9.5, 39, 1, 1, 4, C.white); K.tile(9.5, 8.5, 39, 1, 1, 4, C.white);
  K.tile(11.9, -1.2, 33, 0.3, 0.5, 2, C.black); K.tile(11.9, 0.7, 33, 0.3, 0.5, 2, C.black);
  K.tile(-7, -0.5, 26, 1, 1, 12, col); K.brick(-7.5, -0.6, 22, 1.2, 1.2, 4, C.black);
}
function giraffe(K) {
  const y = C.yellow, b = C.brown;
  for (const x of [-2, 1]) for (const z of [-4, 2]) K.brick(x, z, 0, 1.5, 1.5, 30, y);
  K.brick(-2.5, -4.5, 30, 5, 9, 12, y); for (const [x, z] of [[-2.6, -3], [-2.6, 1], [1.6, -1.5], [1.6, 2.5], [-1, -4.6]]) K.tile(x, z, 34, 1, 1.6, 4, b);
  for (let k = 0; k < 6; k++) K.brick(-1, 3 + k * 0.5, 40 + k * 6, 2, 2, 6, k % 2 ? y : C.orange);
  K.brick(-1.5, 6, 76, 3, 5, 5, y); K.round(-0.8, 7.5, 81, 0.3, 4, b, { studs: false }); K.round(0.8, 7.5, 81, 0.3, 4, b, { studs: false });
  K.tile(-1.6, 9.5, 78, 0.2, 0.5, 1, C.black); K.tile(1.4, 9.5, 78, 0.2, 0.5, 1, C.black);
}
function trex(K) {
  const g = C.green, d = C.dgreen;
  for (const x of [-3, 1.5]) { K.brick(x, -1, 0, 2.5, 3.5, 2, d); K.brick(x, -0.5, 2, 2, 2, 14, g); K.brick(x - 0.2, -1.5, 16, 2.4, 4, 9, g); }
  K.brick(-3, -6, 22, 6, 12, 10, g); K.brick(-2.5, -11, 24, 5, 5, 6, g); K.brick(-1.5, -16, 22, 3, 5, 4, g); K.brick(-1, -20, 21, 2, 4, 3, d);
  K.brick(-2, 6, 30, 4, 3, 8, g); K.brick(-2.5, 8, 36, 5, 7, 6, g); K.brick(-2.3, 9, 33, 4.6, 6, 3, d);
  for (let k = 0; k < 5; k++) K.tile(-1.6 + k * 0.8, 14.6, 34.8, 0.3, 0.3, 1.5, C.white);
  K.tile(-2.6, 11, 40, 0.2, 1, 1, C.black); K.tile(2.4, 11, 40, 0.2, 1, 1, C.black);
  K.brick(-3.6, 5, 27, 1, 2, 4, g); K.brick(2.6, 5, 27, 1, 2, 4, g);
  for (let k = 0; k < 6; k++) K.tile(-0.5, -10 + k * 3, 32 + (k > 2 ? 2 : 0), 1, 1, 3, C.orange);
}

// ------------------------------------------------------------------ DUPLO playground (x 2462..2498, z 1416..1440)
function playground(root, detail, P, fp, kitAt, rng, amenities) {
  const G = LEGOLAND.y, x0 = 2462, x1 = 2488, z0 = 1416, z1 = 1438;
  root.add(patch(x0, z0, x1, z1, 'paving', 0.09, 0x3f8fd0));                 // soft blue play floor
  root.add(patch(x0 + 17, z0 + 2, x0 + 24, z0 + 9, 'gravel', 0.11, 0xe8d49a));  // sand pit
  fp('duplo playground area', x0, z0, x1, z1);
  detail.add(plane(words('DUPLO PLAYGROUND', '#2e9e4f', '#ffffff', 4, 0.6, { px: 1024, font: '900' }), 4, 0.6, (x0 + x1) / 2, G + 3.4, z0 + 0.05, 0));
  P(B(4.2, 0.8, 0.1), 0x2e9e4f, (x0 + x1) / 2, G + 3.4, z0 - 0.02); P(B(0.12, 3.4, 0.12), 0x2b2d31, (x0 + x1) / 2 - 2, G + 1.7, z0); P(B(0.12, 3.4, 0.12), 0x2b2d31, (x0 + x1) / 2 + 2, G + 1.7, z0);
  addBlocker((x0 + x1) / 2 - 2, z0, 0, 0.1, 0.1, G + 3.4); addBlocker((x0 + x1) / 2 + 2, z0, 0, 0.1, 0.1, G + 3.4);
  // giant DUPLO bricks (each 2x4 is 1.28 x 0.64 m: ten times a real one): two towers and a wall to climb, loose bricks
  const K = kitAt(0.32, x0, G + 0.1, z0, 0, { maxStuds: 200 });
  const cols = [C.red, C.yellow, C.blue, C.green, C.orange, C.lime];
  for (let k = 0; k < 4; k++) K.brick(10, 6 + (k % 2), k * 3, 4, 2, 3, cols[k]);                // a tower (1.6 m)
  for (let k = 0; k < 3; k++) K.brick(18 + (k % 2), 14, k * 3, 2, 4, 3, cols[k + 2]);
  for (let i = 0; i < 6; i++) K.brick(4 + i * 4.2, 24, 0, 4, 2, 3, cols[i]);                       // a low wall of bricks to walk along
  for (let i = 0; i < 5; i++) K.brick(30 + (i % 2) * 2.5, 30 + i * 3, 0, 2, 2, 3, cols[(i + 3) % 6]);   // (in the far corner)
  addBlocker(x0 + 12 * 0.32 + 0, z0 + 7 * 0.32, 0, 0.75, 0.45, G + 1.3); addBlocker(x0 + 19.5 * 0.32, z0 + 16 * 0.32, 0, 0.45, 0.75, G + 1.0);
  addWalkable(x0 + (4 + 25.2 / 2) * 0.32 + 0.6, z0 + 25 * 0.32, 0, 25.2 * 0.32 / 2 + 0.6, 0.32, G + 1.06);
  for (let i = 0; i < 5; i++) addBlocker(x0 + (31 + (i % 2) * 2.5) * 0.32, z0 + (31 + i * 3) * 0.32, 0, 0.35, 0.35, G + 1.06);
  // a giant DUPLO engine and wagon to sit in
  K.brick(46, 36, 0, 6, 10, 2, C.blue); K.brick(46, 36, 2, 6, 4, 6, C.red); K.brick(46, 36, 8, 6, 4, 1, C.yellow); K.brick(47, 41, 2, 4, 5, 4, C.green); K.round(49, 44, 6, 1, 4, C.red);
  K.brick(46, 48, 0, 6, 8, 2, C.blue); K.brick(46, 48, 2, 1, 8, 3, C.yellow); K.brick(51, 48, 2, 1, 8, 3, C.yellow); K.brick(47, 55, 2, 4, 1, 3, C.yellow);
  for (const z of [38, 44, 50, 54]) for (const sx of [45.5, 52.5]) K.wheel(sx, z, 2.2, 1.6, 0.8, C.black, C.yellow);
  addBlocker(x0 + 49 * 0.32, z0 + 41 * 0.32, 0, 1.0, 1.65, G + 1.3); addBlocker(x0 + 49 * 0.32, z0 + 52 * 0.32, 0, 1.0, 1.3, G + 0.6);
  // BRICK CAFÉ beside the playground: a kiosk of bricks with a counter, umbrella tables, people having a snack
  {
    const cx = 2497, cz = 1420.5, KC = kitAt(0.25, cx, G + 0.08, cz, 0, { maxStuds: 400 });
    for (let k = 0; k < 4; k++) { KC.brick(-12, -6, k * 3, 24, 1, 3, k % 2 ? C.yellow : C.red); KC.brick(-12, -5, k * 3, 1, 10, 3, k % 2 ? C.red : C.yellow); KC.brick(11, -5, k * 3, 1, 10, 3, k % 2 ? C.red : C.yellow); }
    for (let k = 0; k < 4; k++) KC.brick(-11, 4, k * 3, 22, 1, 3, C.white, { studs: k === 3 });                   // the counter (1.2 m)
    for (let k = 4; k < 9; k++) { KC.brick(-12, -6, k * 3, 24, 1, 3, k % 2 ? C.yellow : C.red); for (const x of [-12, 11]) KC.brick(x, -5, k * 3, 1, 1, 3, C.red); for (const x of [-12, 11]) KC.brick(x, 4, k * 3, 1, 1, 3, C.red); }
    KC.brick(-13, -7, 27, 26, 14, 3, C.red);
    fp('brick café', cx - 3.3, cz - 1.8, cx + 3.3, cz + 1.8); addBlocker(cx, cz - 1.4, 0, 3.1, 0.2, G + 2.9); addBlocker(cx - 2.9, cz, 0, 0.2, 1.5, G + 2.9); addBlocker(cx + 2.9, cz, 0, 0.2, 1.5, G + 2.9); addBlocker(cx, cz + 1.12, 0, 2.9, 0.2, G + 1.3);
    detail.add(plane(words('BRICK CAFÉ', '#ffffff', '#e3000b', 4.4, 0.6, { px: 1024, font: '900', sub: 'ice lollies · lemonade · brick-shaped waffles' }), 4.4, 0.6, cx, G + 2.55, cz + 1.4, 0));
    P(B(4.6, 0.75, 0.08), 0xffffff, cx, G + 2.55, cz + 1.34);
    person(detail, { shirt: C.yellow, pants: 0x2b2b30, skin: SKIN[1], hair: HAIR[1], shoes: 0x2b2b30, hatStyle: 'cap', hatColor: C.red }, cx - 0.6, G + 0.08, cz + 0.2, 0, 0.62, null);
    for (const [tx, tz, c] of [[2493, 1428, C.red], [2499.5, 1427, C.blue], [2496, 1433.5, C.yellow], [2502, 1432.5, C.green]]) {
      P(CY(0.55, 0.55, 0.05, 20), 0xf4f4f4, tx, G + 0.74, tz); P(CY(0.04, 0.04, 2.3, 8), 0x9aa0a8, tx, G + 1.15, tz); P(new THREE.ConeGeometry(1.5, 0.5, 16), c, tx, G + 2.5, tz);
      for (const a of [0.6, 2.7, 4.6]) P(CY(0.18, 0.18, 0.05, 14), c, tx + Math.cos(a) * 0.95, G + 0.46, tz + Math.sin(a) * 0.95), P(CY(0.03, 0.03, 0.44, 6), 0x9aa0a8, tx + Math.cos(a) * 0.95, G + 0.22, tz + Math.sin(a) * 0.95);
      addBlocker(tx, tz, 0, 0.5, 0.5, G + 0.8); fp('café table', tx - 1.2, tz - 1.2, tx + 1.2, tz + 1.2);
      person(detail, looks(rng, c === C.blue), tx + Math.cos(0.6) * 0.95, G, tz + Math.sin(0.6) * 0.95, Math.atan2(-Math.cos(0.6), -Math.sin(0.6)), c === C.blue ? 0.42 : 0.62, 0.48);
    }
    let lollies = 0;
    amenities.push({ x: cx, z: cz + 2.0, r: 1.6, kind: 'legocafe', label: '🍦 Press E — Brick Café: a brick-shaped ice lolly (free with your park visit)',
      use: (c) => { const f = ['strawberry red', 'lemon yellow', 'blueberry blue', 'lime green'][lollies++ % 4]; c.toast(`🍦 "Here you go!" A ${f} ice lolly shaped like a 2×4 brick. Yum!`, 4500); } });
  }
  // a play tower with a red tube slide: a deck on four posts, a ladder, a roof of bricks
  const tx = x0 + 6, tz = z0 + 16;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P(CY(0.08, 0.08, 2.8, 10), C.yellow, tx + dx, G + 1.4, tz + dz); addBlocker(tx + dx, tz + dz, 0, 0.1, 0.1, G + 2.8); }
  P(B(2.2, 0.12, 2.2), C.blue, tx, G + 1.5, tz); P(B(2.4, 0.3, 2.4), C.red, tx, G + 2.95, tz); P(new THREE.ConeGeometry(1.8, 1.0, 4), C.red, tx, G + 3.6, tz, Math.PI / 4);
  for (let k = 0; k < 5; k++) P(B(0.6, 0.05, 0.05), 0xdddddd, tx - 1.3, G + 0.3 * (k + 1), tz);
  P(B(0.05, 1.6, 0.05), 0xdddddd, tx - 1.3, G + 0.8, tz - 0.3); P(B(0.05, 1.6, 0.05), 0xdddddd, tx - 1.3, G + 0.8, tz + 0.3);
  { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 3.2, 18, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: C.red, side: THREE.DoubleSide, roughness: 0.4 }));
    sl.rotation.set(0, 0, 0); sl.rotation.x = Math.PI / 2 + 0.45; sl.rotation.z = Math.PI; sl.position.set(tx, G + 0.85, tz + 2.5); root.add(sl); }
  addBlocker(tx, tz + 2.5, 0, 0.45, 1.4, G + 1.0);
  fp('play tower', tx - 1.5, tz - 1.2, tx + 1.2, tz + 4);
  // children playing, parents on a bench watching
  const kids = [[x0 + 8.5, z0 + 21], [x0 + 19, z0 + 5], [x0 + 21.5, z0 + 7], [x0 + 12, z0 + 12], [x0 + 21, z0 + 12.5], [x0 + 3, z0 + 4]];
  kids.forEach(([x, z], i) => person(detail, looks(rng, true), x, G + 0.1, z, i * 1.7, 0.4 + (i % 3) * 0.03));
  for (const [x, z] of [[x0 + 24.6, z0 + 13]]) { P(B(1.6, 0.06, 0.42), C.red, x, G + 0.45, z, Math.PI / 2); P(B(0.06, 0.42, 1.6), C.red, x + 0.22, G + 0.72, z); addBlocker(x, z, 0, 0.28, 0.82, G + 0.5); person(detail, looks(rng), x, G, z - 0.4, -Math.PI / 2, 0.62, 0.48); }
}

// ------------------------------------------------------------------ DRIVING SCHOOL (x 2466..2504, z 1450..1486)
function drivingSchool(root, detail, P, fp, kitAt) {
  const G = LEGOLAND.y, x0 = 2468, x1 = 2502, z0 = 1452, z1 = 1484, w = 3.2, r = 6;
  fp('driving school area', x0 - 1, z0 - 1, x1 + 1, z1 + 1);
  // the road: an oval of asphalt with white edge lines and a centre dash, a lawn in the middle
  const cx0 = x0 + w / 2, cx1 = x1 - w / 2, cz0 = z0 + w / 2, cz1 = z1 - w / 2;
  root.add(patch(x0, z0, x1, z1, 'asphalt', 0.09));
  root.add(patch(x0 + w, z0 + w, x1 - w, z1 - w, 'lawn', 0.1, 0x63a84d));
  const pts = []; { const arc = (cx, cz, a0) => { for (let k = 1; k <= 10; k++) { const a = a0 + Math.PI / 2 * k / 10; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
    pts.push([cx1, cz0 + r]); pts.push([cx1, cz1 - r]); arc(cx1 - r, cz1 - r, 0); pts.push([cx0 + r, cz1]); arc(cx0 + r, cz1 - r, Math.PI / 2); pts.push([cx0, cz0 + r]); arc(cx0 + r, cz0 + r, Math.PI); pts.push([cx1 - r, cz0]); arc(cx1 - r, cz0 + r, Math.PI * 1.5); }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = cum[cum.length - 1];
  const at = (s, o) => { s = ((s % L) + L) % L; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i]; o.x = a[0] + (b[0] - a[0]) * t; o.z = a[1] + (b[1] - a[1]) * t; o.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return o; };
  { const q = {}; for (let s = 0; s < L; s += 2) { at(s, q); if (Math.floor(s / 2) % 2) P(B(0.12, 0.02, 1.0), 0xf4f4f4, q.x, G + 0.12, q.z, q.yaw); } }
  // a crossing with a traffic light, a STOP sign, a little gas station of bricks
  P(CY(0.05, 0.05, 2.4, 8), 0x2b2d31, x1 + 0.4, G + 1.2, 1468); P(B(0.3, 0.8, 0.3), 0x17181b, x1 + 0.4, G + 2.5, 1468);
  const tl = []; [[0xff2a1a, 2.75], [0xffc21a, 2.5], [0x2ad14a, 2.25]].forEach(([c, y]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.08, 14), new THREE.MeshBasicMaterial({ color: 0x222222 })); m.position.set(x1 + 0.24, G + y, 1468); m.rotation.y = -Math.PI / 2; detail.add(m); tl.push([m, c]); });
  addBlocker(x1 + 0.4, 1468, 0, 0.15, 0.15, G + 2.9);
  const K = kitAt(0.2, x0 + 15, G + 0.1, z0 + 14, 0, { maxStuds: 120 });                 // the gas station
  K.brick(0, 0, 0, 14, 8, 12, C.white); K.brick(-1, -1, 12, 16, 16, 2, C.red); for (const x of [3, 10]) { K.round(x, 12, 0, 0.6, 8, C.red, { studs: false }); K.round(x - 2.5, 14, 0, 0.4, 12, C.lgray, { studs: false }); }
  addBlocker(x0 + 15 + 1.4, z0 + 14 + 0.8, 0, 1.4, 0.8, G + 2.5);
  // a little brick town in the middle: houses, a fire station, trees
  { const T2 = kitAt(0.2, x0 + 5, G + 0.1, z0 + 5, 0, { maxStuds: 80 });
    const house = (x, z, c, rc) => { T2.brick(x, z, 0, 10, 8, 12, c); T2.tile(x + 4, z + 7.9, 0, 2, 0.3, 8, C.rbrown); T2.tile(x + 1, z + 7.9, 5, 2, 0.3, 4, C.trans); T2.tile(x + 7, z + 7.9, 5, 2, 0.3, 4, C.trans); T2.slope(x - 0.5, z - 0.5, 12, 11, 4.5, 8, rc, '+z'); T2.slope(x - 0.5, z + 4, 12, 11, 4.5, 8, rc, '-z'); addBlocker(x0 + 5 + (x + 5) * 0.2, z0 + 5 + (z + 4) * 0.2, 0, 1.05, 0.85, G + 2.2); };
    house(4, 6, C.yellow, C.red); house(22, 4, C.white, C.blue); house(40, 8, C.azure, C.dgray); house(6, 80, C.tan, C.dred); house(26, 84, C.pink, C.dgray); house(84, 6, C.lime, C.red); house(88, 82, C.orange, C.blue);
    for (const [x, z] of [[62, 10], [70, 14], [10, 60], [56, 88], [100, 50], [8, 34]]) { T2.round(x, z, 0, 0.6, 8, C.brown, { studs: false }); T2.round(x, z, 8, 3, 8, C.green, { top: 1.2, studs: false }); T2.round(x, z, 16, 1.8, 5, C.green, { top: 0.4, studs: false }); addBlocker(x0 + 5 + x * 0.2, z0 + 5 + z * 0.2, 0, 0.25, 0.25, G + 2); }
  }
  detail.add(plane(words('DRIVING SCHOOL', '#55585e', '#ffd500', 4, 0.6, { px: 1024, font: '900', sub: 'get your LEGOLAND licence!' }), 4, 0.6, x0 - 0.9, G + 1.6, (z0 + z1) / 2, -Math.PI / 2));
  P(B(0.08, 0.8, 4.2), 0x55585e, x0 - 0.85, G + 1.6, (z0 + z1) / 2); P(B(0.1, 1.6, 0.1), 0x2b2d31, x0 - 0.85, G + 0.8, (z0 + z1) / 2 - 1.8); P(B(0.1, 1.6, 0.1), 0x2b2d31, x0 - 0.85, G + 0.8, (z0 + z1) / 2 + 1.8);
  addBlocker(x0 - 0.85, (z0 + z1) / 2, 0, 0.1, 2.1, G + 2.0);
  // the cars: little brick cars with a child at the wheel, 6 of them going round at walking pace
  const cars = [], cols = [C.red, C.blue, C.yellow, C.green, C.orange, C.azure];
  const crng = mulberry32(0xd71);
  for (let i = 0; i < 6; i++) {
    const k = brickKit(0.1, { maxStuds: 120 });
    k.brick(-5, -8, 2, 10, 16, 2, C.dgray); for (const z of [-5, 5]) for (const s of [-1, 1]) k.wheel(s * 5.4, z, 2.6, 1.7, 1.0);
    k.brick(-5, -8, 4, 10, 16, 3, cols[i]); k.brick(-5, 3, 7, 10, 5, 2, cols[i]); k.tile(-4, 7.6, 5, 8, 0.5, 2, C.yellow);
    k.tile(-4.5, -8, 7, 1, 7, 6, cols[i]); k.tile(3.5, -8, 7, 1, 7, 6, cols[i]); k.tile(-4.5, -8.4, 7, 9, 1, 6, cols[i]);
    k.round(0, 1.5, 7, 1.2, 1, C.black, { studs: false });
    const g = k.build(); detail.add(g);
    person(g, looks(crng, true), 0, 0, -0.25, 0, 0.36, 0.3);
    cars.push({ g, s: i * L / 6, v: 1.6 + (i % 3) * 0.15 });
  }
  const q = {}, rr = {};
  let t = 0;
  function update(dt) {
    t += dt; const ph = t % 20;
    tl.forEach(([m, c], i) => m.material.color.setHex((i === 0 && ph < 8) || (i === 1 && ph >= 8 && ph < 10) || (i === 2 && ph >= 10) ? c : 0x222222));
    cars.sort((a, b) => a.s - b.s);
    cars.forEach((c, i) => {
      const ahead = cars[(i + 1) % cars.length]; let gap = ahead.s - c.s; if (gap <= 0) gap += L;
      const v = gap < 3.5 ? 0 : c.v * Math.min(1, (gap - 3.5) / 2);
      c.s = (c.s + v * dt) % L;
      at(c.s + 0.5, q); at(c.s - 0.5, rr); c.g.position.set((q.x + rr.x) / 2, G + 0.1, (q.z + rr.z) / 2); c.g.rotation.y = Math.atan2(q.x - rr.x, q.z - rr.z);
    });
  }
  update(0);
  return { update, cars };
}
