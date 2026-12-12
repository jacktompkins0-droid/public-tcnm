// cotafans.js — more to do at the Texas Speedway (the owner, 5 Dec 2026): a row of proper buildings along
// the south edge of the fan zone, and two shops in the paddock.
//
//   fan zone row (a 145..300, front at n -237, facing into the fan zone):
//     Brick Blocks STORE · F1 2027     the 2027 Brick Blocks Formula 1 sets on the shelf, a brick-built car, build tables
//     TX Speedway OFFICIAL STORE      tees that say TX Speedway with the cars on them (worn as soon as they are paid for), caps…
//     F1 SIM CENTRE            twelve rigs with three screens each: E at a seat for a lap of TX Speedway (cotagames.js)
//     PIT STOP SIM             a pit garage with a car on its marks and its crew: E for the wheel-gun game
//   paddock (a 8..46, front at n 91, facing the paddock street), behind the podium, past the last motorhome:
//     HELMET REPLICAS          Pierre Driver Three's and Isack Hadjar's helmets, 1:5, 1:2 and full size
//     GABICO                   Gabi Bortoleto's and Nico Hulkenberg's ice cream, in German Luxury's silver and red
//
// Every shop is shop.js's buildStore (shelf, prices, till, clerk) at the back of a walk-in building, and sells
// through the same cart and checkout as the airports. Every building is built in its own frame (x: in from the
// open front, z: across it), so its walls, glass, floor, blockers and prompts are all worked out from one place.
// Nothing here is near the circuit: the closest wall is 230 m from the track's edge.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { addBlocker, addWalkable, addInterior } from './world.js';
import { at as A, trackY, yawAlong } from './cotalayout.js';
import { buildStore, productBaker, makeOf, COTA_FAN_STORES, COTA_TEES } from './shop.js';
import { sign } from './terminal.js';
import { makeRig, dressRig, animateHuman } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { cotaTeeTex } from './gfx/f1art.js';
import { TEAMS } from './cotarace.js';
import { simLap, pitStopSim } from './cotagames.js';
import { buildTeamRails } from './teamwear.js';

const muralTex = new THREE.TextureLoader().load(new URL('../assets/cota/train-mural.jpg', import.meta.url).href);
muralTex.colorSpace = THREE.SRGBColorSpace;
muralTex.anisotropy = 8;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();
export const FLOOR = 0.3;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xd3d1ca });
const FLOOR_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a3a3a });   // (lit from inside: a floor in the roof's shade otherwise goes olive)

// a building's frame: origin at the middle of its open front, at ground level; x runs in, z across.
// facing: +1 = the front looks toward +n (into the fan zone from the south), -1 = toward -n (onto the paddock street)
export function site(root, a, nFront, facing) {
  const [gx, gz] = A(a, nFront);
  return siteXY(root, gx, trackY(a) - 0.06, gz, facing > 0 ? YAW + Math.PI : YAW);
}
// the same frame anywhere: origin (gx, gy, gz) at the middle of the open front, turned ry (x runs in along (cos ry, -sin ry))
export function siteXY(root, gx, gy, gz, ry) {
  const group = new THREE.Group(); group.position.set(gx, gy, gz); group.rotation.y = ry; root.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const c = Math.cos(ry), s = Math.sin(ry);
  const W = (x, z) => [gx + x * c + z * s, gz - x * s + z * c];
  const parts = [], glass = [], lights = [], ceil = [], floor = [];
  const P = (geo, color, x, y, z, ryy = 0) => parts.push({ geo, color, x, y, z, ry: ryy });
  const box = (w, h, d, color, x, y, z) => parts.push({ geo: B(w, h, d), color, x, y, z });
  // bot: a blocker that starts this high (a roof deck's rail is not a wall on the floor below); under: a floor you only
  // stand on when your feet are at least this high (a roof deck is not the ground for someone on the floor below it)
  const block = (x, z, hx, hz, top, bot) => { const [wx, wz] = W(x, z); return addBlocker(wx, wz, ry, hx, hz, gy + top, bot == null ? -Infinity : gy + bot); };
  const walk = (x, z, hx, hz, top, under) => { const [wx, wz] = W(x, z); addWalkable(wx, wz, ry, hx, hz, gy + top, under == null ? null : gy + under); };
  const finish = () => {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
    if (glass.length) { const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm); }
    if (lights.length) group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
    if (ceil.length) group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
    if (floor.length) { const fm = new THREE.Mesh(mergeParts(floor), FLOOR_MAT); fm.receiveShadow = true; group.add(fm); }
  };
  const room = (x, z, hx, hz, top) => { const [wx, wz] = W(x, z); addInterior(wx, wz, ry, hx, hz, gy + FLOOR, gy + top); };
  return { group, detail, gy, ry, W, parts, glass, lights, ceil, floor, P, box, block, walk, room, finish };
}

// the shell of a shop: floor, three walls, a flat roof with a canopy over the front, a fascia with the name, glass
// either side of a wide open entrance. o: { w (across), d (deep), h (inside height), wall, trim, name, bg, fg, door }
export function shell(S, o) {
  const { w, d, h } = o, door = o.door ?? 7, side = (w - door) / 2;
  S.floor.push({ geo: B(d + 1.2, FLOOR, w), color: o.floor ?? 0xdcd8d0, x: d / 2 - 0.6, y: FLOOR / 2, z: 0 });   // floor slab, a step up from the paving
  S.room(d / 2, 0, d / 2, w / 2 - 0.3, FLOOR + h);                                                   // a room: the camera stays inside it
  S.walk(d / 2 - 0.6, 0, (d + 1.2) / 2, w / 2, FLOOR);
  S.box(0.3, h, w, o.wall, d + 0.15, FLOOR + h / 2, 0); S.block(d + 0.15, 0, 0.2, w / 2, FLOOR + h);   // back wall
  for (const sd of [-1, 1]) { S.box(d + 0.3, h, 0.3, o.wall, d / 2, FLOOR + h / 2, sd * (w / 2 - 0.15)); S.block(d / 2, sd * (w / 2 - 0.15), d / 2 + 0.15, 0.2, FLOOR + h); }
  S.box(d + 2.4, 0.45, w + 0.6, 0x2b2d31, d / 2 - 1.0, FLOOR + h + 0.22, 0);                        // roof, out over the front as a canopy
  S.box(0.5, 1.5, w + 0.6, o.trim, -0.25, FLOOR + h - 0.2, 0);                                     // fascia
  sign(S.group, o.name, o.bg, o.fg, Math.min(w - 1, o.name.length * 0.9 + 2), 1.1, -0.52, FLOOR + h - 0.2, 0, -Math.PI / 2, { lit: true, px: 2048 });
  for (const sd of [-1, 1]) {                                                                       // shop windows each side of the door
    const zc = sd * (door / 2 + side / 2);
    S.glass.push({ geo: B(0.05, h - 1.0, side - 0.3), color: 0xffffff, x: 0.15, y: FLOOR + (h - 1.0) / 2, z: zc });
    S.box(0.22, 0.3, side, 0x8a8f96, 0.12, FLOOR + 0.15, zc);                                        // window sill
    for (let k = 0; k <= Math.round(side / 3); k++) S.box(0.14, h - 0.95, 0.14, 0x3a3d42, 0.12, FLOOR + (h - 0.95) / 2, sd * door / 2 + sd * k * (side - 0.15) / Math.round(side / 3));
    S.block(0.15, zc, 0.15, side / 2, FLOOR + h);
  }
  S.box(0.2, 0.25, door + 0.2, 0x3a3d42, 0.12, FLOOR + h - 1.05, 0);                                // over the door
  S.ceil.push({ geo: B(d - 0.2, 0.04, w - 0.7), color: 0xffffff, x: d / 2, y: FLOOR + h - 0.02, z: 0 });
  for (let z = -w / 2 + 2; z < w / 2 - 1; z += 3) S.lights.push({ geo: B(d - 1.5, 0.05, 0.2), color: 0xfff6e0, x: d / 2, y: FLOOR + h - 0.06, z });
  for (const sd of [-1, 1]) S.ceil.push({ geo: B(d - 0.4, h - 0.2, 0.03), color: 0xffffff, x: d / 2, y: FLOOR + h / 2, z: sd * (w / 2 - 0.32) });   // evenly lit side walls
}

// the store at the back: shop.js's shelf, till and clerk in a bay 6 m deep; amenities in world coordinates
export function storeAtBack(S, def, w, d, ctx) {
  const st = buildStore(def, { x0: d - 6.2, x1: d, z0: -w / 2 + 0.35, z1: w / 2 - 0.35 }, { group: S.group, P: S.P, box: S.box, block: S.block, lights: S.lights, ceil: S.ceil, glass: S.glass });
  const [cx, cz] = S.W(st.center.x, st.center.z), where = { def, x: cx, z: cz, r: Math.max(w, d) / 2 + 8 };
  for (const pr of st.products) {
    const [x, z] = S.W(pr.x, pr.z);
    ctx.amenities.push({ x, z, r: 0.95, kind: 'shopitem', item: pr.item, store: st, get label() { return ctx.labels.item ? ctx.labels.item(pr.item, st) : `🛒 Press E — ${pr.item.name}`; }, use: (c) => c.shop.add(pr.item, def, where) });
  }
  const [tx, tz] = S.W(st.till.x, st.till.z);
  ctx.amenities.push({ x: tx, z: tz, r: 1.7, kind: 'shoptill', store: st, get label() { return ctx.labels.till ? ctx.labels.till(def) : `🧾 Press E — ${def.name}`; }, use: (c) => c.shop.checkout(def, where) });
  return st;
}

// the two rails of team jackets and hoodies (teamwear.js) in front of a store's shelf, at x, selling through its till
export function teamRails(S, st, x, ctx) {
  const { spots } = buildTeamRails(S, { x, face: 1, floor: FLOOR });
  const [cx, cz] = S.W(st.center.x, st.center.z), where = { def: st.def, x: cx, z: cz, r: st.half + 8 };
  for (const sp of spots) {
    const [wx, wz] = S.W(sp.x, sp.z), item = sp.item;
    ctx.amenities.push({ x: wx, z: wz, r: 0.6, kind: 'shopitem', item, store: st, get label() { return ctx.labels.item ? ctx.labels.item(item, st) : `🛒 Press E — ${item.name}`; }, use: (c) => c.shop.add(item, st.def, where) });
  }
}
export const person = (S, look, x, z, face, scale = 0.64) => {
  const rig = makeRig(); dressRig(rig, look); rig.root.scale.setScalar(scale);
  const h = new THREE.Group(); h.add(rig.root); h.position.set(x, FLOOR, z); h.rotation.y = face; animateHuman(rig, { speed: 0 }, 0);
  h.traverse((m) => { if (m.isMesh) m.castShadow = true; }); S.detail.add(h); return rig;
};
export const SKIN = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];

// small shared pieces for a building frame (cotasupport.js's fan village, cota-turn15.js): a sign on two posts facing out,
// an open-sided gable tent (floor, posts, roof, valance; front at x 0, d deep, w across), a chair, a stack of tyres
export const poleSign = (S, text, bg, fg, w, h, x, z, top) => {           // a sign on two posts, facing the road
  for (const sd of [-1, 1]) S.box(0.12, top, 0.12, 0x3a3d42, x + 0.08, top / 2, z + sd * (w / 2 - 0.2));
  S.box(0.08, h + 0.16, w + 0.12, 0x2b2d31, x + 0.08, top - h / 2, z);
  sign(S.group, text, bg, fg, w, h, x + 0.02, top - h / 2, z, -Math.PI / 2, { lit: true });
};
export const tent = (S, w, d, col, val) => {                              // an open-sided gable tent: floor, posts, two roof slopes, valance
  S.floor.push({ geo: B(d, 0.12, w), color: 0xe6e3dc, x: d / 2, y: 0.06, z: 0 });
  for (let x = 0; x <= d + 0.01; x += d / 2) for (const sd of [-1, 1]) S.box(0.12, 3.0, 0.12, 0xe8e8e8, x, 1.5, sd * (w / 2 - 0.1));
  for (const sd of [-1, 1]) S.parts.push({ geo: B(d + 0.6, 0.08, w / 2 + 0.5), color: col, x: d / 2, y: 3.0 + w * 0.12, z: sd * w / 4, rx: sd * 0.44 });
  S.box(0.06, 0.55, w + 0.2, val, -0.3, 2.75, 0);
  for (const sd of [-1, 1]) S.box(d + 0.6, 0.55, 0.06, val, d / 2, 2.75, sd * (w / 2 + 0.1));
};
export const chair = (S, x, z, face, col = 0x2b2d31) => {
  const c = Math.cos(face), sn = Math.sin(face);
  S.box(0.46, 0.06, 0.46, col, x, 0.46, z);
  S.parts.push({ geo: B(0.46, 0.5, 0.05), color: col, x: x - sn * 0.2, y: 0.74, z: z - c * 0.2, ry: face });
  for (const [a, b] of [[-0.2, -0.2], [-0.2, 0.2], [0.2, -0.2], [0.2, 0.2]]) S.box(0.04, 0.44, 0.04, 0x8a8f96, x + a, 0.22, z + b);
};
export const tyres = (S, x, z, n, col = 0x17181b) => { for (let k = 0; k < n; k++) { S.parts.push({ geo: CY(0.36, 0.36, 0.3, 22), color: col, x, y: 0.15 + k * 0.31, z }); S.parts.push({ geo: CY(0.22, 0.22, 0.31, 16), color: 0xc8ccd0, x, y: 0.15 + k * 0.31, z }); } };

// ---------------------------------------------------------------- a brick-built car, life size: Brick Blocks's own kind of
// show piece, so here bricks are the right material. Studs on every top face. Nose to +z.
function brickCar(S, x, y, z, base, accent) {
  const parts = S.parts, stud = CY(0.12, 0.12, 0.08, 12);
  const brick = (w, h, d, col, bx, by, bz, studs = true) => {
    parts.push({ geo: B(w, h, d), color: col, x: x + bx, y: y + by, z: z + bz });
    if (studs) for (let i = 0; i < Math.floor(w / 0.4); i++) for (let k = 0; k < Math.floor(d / 0.4); k++) parts.push({ geo: stud, color: col, x: x + bx - w / 2 + 0.2 + i * 0.4, y: y + by + h / 2 + 0.04, z: z + bz - d / 2 + 0.2 + k * 0.4 });
  };
  brick(1.6, 0.16, 4.8, 0x2b2d31, 0, 0.12, 0, false);                     // floor
  brick(0.8, 0.4, 3.2, base, 0, 0.4, 0.2);                                // tub
  for (const sd of [-1, 1]) brick(0.4, 0.4, 1.6, base, sd * 0.6, 0.36, -0.4);   // sidepods
  brick(0.4, 0.24, 1.6, base, 0, 0.32, 2.4); brick(0.4, 0.2, 0.4, accent, 0, 0.3, 3.2);   // nose
  brick(2.0, 0.08, 0.4, accent, 0, 0.16, 3.2);                            // front wing
  brick(0.8, 0.6, 0.8, base, 0, 0.9, -0.8);                               // airbox
  brick(0.4, 0.24, 0.8, accent, 0, 0.72, 0.4, false);                     // cockpit rim
  parts.push({ geo: new THREE.SphereGeometry(0.2, 16, 12), color: 0xf2c12e, x, y: y + 0.84, z: z + 0.45 });   // the driver's helmet
  parts.push({ geo: new THREE.TorusGeometry(0.34, 0.05, 8, 20, Math.PI), color: 0x17181b, x, y: y + 0.78, z: z + 0.55, ry: Math.PI / 2 });   // halo
  brick(1.6, 0.08, 0.4, accent, 0, 1.3, -2.2); for (const sd of [-1, 1]) brick(0.08, 0.7, 0.6, 0x17181b, sd * 0.8, 1.0, -2.2, false);   // rear wing
  for (const [wx, wz, r] of [[0.95, 1.9, 0.36], [0.95, -1.7, 0.4]]) for (const sd of [-1, 1]) {   // wheels: tyre, rim, a hub stud
    parts.push({ geo: CY(r, r, 0.42, 22), color: 0x17181b, x: x + sd * wx, y: y + r, z: z + wz, rz: Math.PI / 2 });
    parts.push({ geo: CY(r * 0.6, r * 0.6, 0.44, 18), color: 0xa9adb3, x: x + sd * wx, y: y + r, z: z + wz, rz: Math.PI / 2 });
  }
}

// ---------------------------------------------------------------- a sim rig: base, bucket seat, wheel, pedals, three
// screens wrapped round the driver; facing +x
let SIM_TEX = null;
function simTex() {
  if (SIM_TEX) return SIM_TEX;
  SIM_TEX = [0, 1, 2].map((v) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 80); sky.addColorStop(0, '#4f8fd6'); sky.addColorStop(1, '#cde0f0'); g.fillStyle = sky; g.fillRect(0, 0, 512, 80);
    g.fillStyle = '#7f9d5a'; g.fillRect(0, 80, 512, 80);
    const bend = [-90, 0, 90][v];
    g.fillStyle = '#3a3b40'; g.beginPath(); g.moveTo(40, 160); g.lineTo(472, 160); g.lineTo(260 + bend, 80); g.lineTo(252 + bend, 80); g.closePath(); g.fill();
    g.fillStyle = '#d0021b'; g.fillRect(36, 150, 30, 10); g.fillRect(446, 150, 30, 10);
    g.fillStyle = '#ffffff'; g.font = 'bold 16px "Segoe UI", sans-serif'; g.fillText('TX Speedway · LAP 1', 12, 22); g.fillText(['1:41.204', '1:38.877', '1:39.652'][v], 420, 22);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  });
  return SIM_TEX;
}
export function simRig(S, x, z, k) {
  const P = (geo, col, px, py, pz, rx = 0, ry = 0, rz = 0) => S.parts.push({ geo, color: col, x: x + px, y: FLOOR + py, z: z + pz, rx, ry, rz });
  P(B(2.0, 0.08, 0.9), 0x2b2d31, 0.2, 0.04, 0);                                   // base frame
  P(B(0.62, 0.12, 0.56), 0x17181b, -0.35, 0.28, 0); P(B(0.12, 0.7, 0.56), 0x17181b, -0.7, 0.58, 0, 0, 0, 0.35);   // bucket seat and its back
  for (const sd of [-1, 1]) P(B(0.6, 0.18, 0.08), 0xc8102e, -0.4, 0.38, sd * 0.28);   // seat bolsters
  P(B(0.08, 0.6, 0.08), 0x3a3d42, 0.45, 0.35, 0, 0, 0, -0.3);                      // wheel column
  P(new THREE.TorusGeometry(0.15, 0.025, 8, 20), 0x17181b, 0.35, 0.68, 0, 0, Math.PI / 2, 0);   // wheel
  P(B(0.03, 0.08, 0.12), 0x26d07c, 0.34, 0.7, 0);
  P(B(0.25, 0.12, 0.4), 0x3a3d42, 0.95, 0.12, 0); for (const pz of [-0.1, 0.1]) P(B(0.05, 0.18, 0.08), 0x8a8f96, 0.9, 0.24, pz, 0, 0, 0.4);   // pedals
  P(B(0.1, 1.2, 0.1), 0x2b2d31, 1.25, 0.6, 0);                                       // screen stand
  const mats = simTex();
  [[-0.62, 0.55], [0, 0], [0.62, -0.55]].forEach(([dz, rot], i) => {               // three screens: middle one straight ahead, the others angled in
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), mats[(i + k) % 3]);
    m.position.set(x + 1.2 - Math.abs(dz) * 0.35, FLOOR + 1.05, z + dz); m.rotation.y = -Math.PI / 2 + rot; S.detail.add(m);
    S.parts.push({ geo: B(0.04, 0.4, 0.66), color: 0x111214, x: x + 1.225 - Math.abs(dz) * 0.35, y: FLOOR + 1.05, z: z + dz, ry: rot });
  });
  S.block(x + 0.2, z, 1.0, 0.45, FLOOR + 0.6);
}

export function buildCotaFans(root, ctx) {
  const out = { buildings: [], footprints: [] };
  const say = (S, name, a, n, w, d, facing) => { out.buildings.push({ name, a, n: n - facing * d / 2, halfA: w / 2, halfN: d / 2 }); ctx.footprints && ctx.footprints.push([a, n - facing * d / 2, w / 2 + 0.5, d / 2 + 0.5]); };
  const FRONT = -237;
  // the paving in front of the row, from the fan zone's red edge to the shop fronts
  {
    const p = []; for (let a = 143; a < 302; a += 10) { const [x, z] = A(a + 5, (FRONT - 1.5 + -232) / 2); p.push({ geo: B(6.5, 0.06, 10.02), color: (a / 10) % 2 ? 0xb3ab9b : 0xaea694, x, y: trackY(a + 5) + 0.0, z, ry: YAW }); }
    const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.receiveShadow = true; root.add(m);
  }

  // stained-glass American train mural (public, visible without paddock pass)
  {
    const a = 340, n = -220, w = 16, h = 6;
    const [x, z] = A(a, n);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, w), PART_MAT);
    wall.position.set(x, trackY(a) + h / 2, z); wall.rotation.y = YAW; wall.material = new THREE.MeshStandardMaterial({ color: 0x2b2d31 });
    root.add(wall);
    addBlocker(x, z, YAW, 0.2, w / 2, trackY(a) + h);
    const mural = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, h - 0.2), new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.4 }));
    mural.position.set(x + Math.sin(YAW) * 0.16, trackY(a) + h / 2, z + Math.cos(YAW) * 0.16); mural.rotation.y = YAW;
    root.add(mural);
    sign(root, 'AMERICAN TRAIN MURAL', '#17181b', '#f2c12e', 10, 0.5, x - Math.sin(YAW) * 0.1, trackY(a) + h - 0.4, z - Math.cos(YAW) * 0.1, YAW + Math.PI, { lit: true });
  }

  // ======================================================== Brick Blocks STORE · F1 2027
  {
    const a = 160, w = 28, d = 15, S = site(root, a, FRONT, 1);
    shell(S, { w, d, h: 5.0, wall: 0xf2efe6, trim: 0xffd500, name: 'Brick Blocks STORE', bg: '#d01012', fg: '#ffffff', floor: 0xe6e1d6 });
    sign(S.group, 'FORMULA 1 · THE 2027 SETS ARE HERE', '#ffd500', '#d01012', 9, 0.6, -0.52, FLOOR + 4.15, 0, -Math.PI / 2, { lit: true, px: 2048 });
    storeAtBack(S, COTA_FAN_STORES.lego, w, d, ctx);
    // the life-size brick car in the middle of the floor, on a low plinth with its name plate
    S.box(2.6, 0.2, 6.2, 0x17181b, 5.2, FLOOR + 0.1, 0); S.block(5.2, 0, 1.3, 3.1, FLOOR + 1.6);
    brickCar(S, 5.2, FLOOR + 0.2, 0, 0xff8000, 0x17181b);
    sign(S.group, 'BUILT FROM Brick Blocks BRICKS · LIFE SIZE', '#17181b', '#ffd500', 2.4, 0.3, 3.88, FLOOR + 0.15, 0, -Math.PI / 2, { lit: true, px: 1024 });
    // build tables with brick tubs, and two walls of sets either side
    for (const sd of [-1, 1]) {
      const zc = sd * 9.5;
      S.box(1.6, 0.7, 3.4, 0xffd500, 4.6, FLOOR + 0.35, zc); S.box(1.7, 0.05, 3.5, 0xf4f4f4, 4.6, FLOOR + 0.72, zc); S.block(4.6, zc, 0.85, 1.75, FLOOR + 0.8);
      for (let k = 0; k < 10; k++) S.box(0.16, 0.1, 0.32, [0xd01012, 0xffd500, 0x0055bf, 0x237841, 0xf4f4f4][k % 5], 4.2 + (k % 3) * 0.35, FLOOR + 0.8, zc - 1.4 + k * 0.3);
      for (const dz of [-1.2, 1.2]) S.box(0.4, 0.42, 0.4, 0x0055bf, 3.2, FLOOR + 0.21, zc + dz);   // stools
    }
    // the front windows: a stack of the Speed Champions boxes each side
    const baker = productBaker(S.detail);
    COTA_FAN_STORES.lego.items.slice(0, 11).forEach((item, i) => { const sd = i % 2 ? 1 : -1, k = i >> 1; baker.show(makeOf(item)(), 0.9, FLOOR + 0.45 + (k % 3) * 0.55, sd * (6 + Math.floor(k / 3) * 2.2), -Math.PI / 2, 3.2); });
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) S.box(0.9, 0.05, 6, 0xf4f4f4, 0.9, FLOOR + 0.42 + k * 0.55, sd * 8.2);
    baker.finish();
    person(S, { shirt: 0xd01012, pants: 0x232a3a, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 6.8, 2.8, -Math.PI / 2);
    person(S, { shirt: 0xff8000, pants: 0x35415c, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 3.6, -1.9, Math.PI * 0.2, 0.52);
    S.finish(); say(S, 'Brick Blocks STORE', a, FRONT, w, d, 1);
  }

  // ======================================================== TX Speedway OFFICIAL STORE
  {
    const a = 193, w = 26, d = 14, S = site(root, a, FRONT, 1);
    shell(S, { w, d, h: 5.0, wall: 0x1d1e22, trim: 0xc8102e, name: 'TX Speedway OFFICIAL STORE', bg: '#c8102e', fg: '#ffffff', floor: 0x8f9298 });
    sign(S.group, 'ONLY AT THE CIRCUIT · TEES WITH THE CARS ON THEM', '#17181b', '#ffffff', 10, 0.55, -0.52, FLOOR + 4.15, 0, -Math.PI / 2, { lit: true, px: 2048 });
    const st = storeAtBack(S, COTA_FAN_STORES.official, w, d, ctx);
    teamRails(S, st, 7.0, ctx);                                   // the teams' jackets and hoodies (teamwear.js)
    // big prints of four of the tees on the side walls, framed
    COTA_TEES.slice(0, 4).forEach((tee, i) => {
      const t = TEAMS[i], sd = i % 2 ? 1 : -1, x = 2.4 + (i >> 1) * 3.4;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.75), new THREE.MeshBasicMaterial({ map: cotaTeeTex({ name: t.name, car: t.car, c: t.c, helmet: t.helmet, number: t.drivers[0][2], shirt: tee.shirt }), toneMapped: false }));
      m.position.set(x, FLOOR + 2.6, sd * (w / 2 - 0.36)); m.rotation.y = sd > 0 ? Math.PI : 0; S.detail.add(m);
      S.box(3.0, 1.95, 0.05, 0x111214, x, FLOOR + 2.6, sd * (w / 2 - 0.33));
    });
    // two mannequins in the window wearing tees, and a table of folded ones
    for (const sd of [-1, 1]) {
      const tee = COTA_TEES[sd > 0 ? 1 : 0];
      const rig = person(S, { shirt: tee.shirt, pants: 0x2b2f38, skin: 0xd9d9d9, hair: 0xd9d9d9, shoes: 0x2b2b30 }, 1.1, sd * 8.5, -Math.PI / 2, 0.66);
      const chest = rig.chest; if (chest) {                       // the print on the chest, placed as main.js places the player's
        const bb = new THREE.Box3(); for (const m of chest.children) if (m.isMesh && m.userData.part) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone(); b.min.add(m.position); b.max.add(m.position); bb.union(b); }
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshLambertMaterial({ map: tee.o.print() }));
        m.position.set(0, bb.isEmpty() ? 0.1 : bb.min.y + (bb.max.y - bb.min.y) * 0.62, bb.isEmpty() ? 0.16 : bb.max.z + 0.012); chest.add(m); }
      S.box(0.7, 0.12, 0.7, 0x2b2d31, 1.1, FLOOR + 0.06, sd * 8.5);
    }
    S.box(2.2, 0.85, 4, 0x6b4a2f, 4.6, FLOOR + 0.425, 0); S.block(4.6, 0, 1.1, 2, FLOOR + 0.9);
    const baker = productBaker(S.detail);
    const off = COTA_FAN_STORES.official.items, extra = off.slice(COTA_TEES.length);
    for (let i = 0; i < 10; i++) baker.show(makeOf(extra[i % 4])(), 4.25 + (i % 2) * 0.7, FLOOR + 0.86, -1.6 + (i >> 1) * 0.8, -Math.PI / 2, 1.2);
    baker.finish();
    S.finish(); say(S, 'TX Speedway OFFICIAL STORE', a, FRONT, w, d, 1);
  }

  // ======================================================== F1 SIM CENTRE
  {
    const a = 228, w = 30, d = 15, S = site(root, a, FRONT, 1);
    shell(S, { w, d, h: 5.4, wall: 0x4a4d55, trim: 0x141416, name: 'F1 SIM CENTRE', bg: '#141416', fg: '#c9a227', floor: 0x55585f, door: 10 });
    sign(S.group, 'ONE LAP OF TX Speedway · BEAT POLE FOR THE TROPHY', '#c9a227', '#141416', 9, 0.55, -0.52, FLOOR + 4.55, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the leaderboard over the back wall
    const lb = document.createElement('canvas'); lb.width = 1024; lb.height = 320; const tex = new THREE.CanvasTexture(lb); tex.colorSpace = THREE.SRGBColorSpace;
    const drawBoard = () => {
      const g = lb.getContext('2d'); g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 1024, 320); g.fillStyle = '#c9a227'; g.font = 'bold 48px "Segoe UI", sans-serif'; g.fillText('FASTEST LAPS · TX Speedway', 36, 64);
      let best = 0; try { best = +(localStorage.getItem('tcnm_cota_sim_best') || 0); } catch (e) { /* none */ }
      const rows = [['VER', 94.6], ['NOR', 94.9], ['LEC', 95.2], ['YOU', best || null]].sort((p, q) => (p[1] ?? 1e9) - (q[1] ?? 1e9));
      g.font = 'bold 38px "Segoe UI", sans-serif'; rows.forEach(([who, t], i) => { g.fillStyle = who === 'YOU' ? '#26d07c' : '#ffffff'; g.fillText(`${i + 1}.  ${who}`, 60, 130 + i * 52); g.fillText(t ? `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}` : '—', 640, 130 + i * 52); });
      tex.needsUpdate = true;
    };
    drawBoard();
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.8), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(d - 0.05, FLOOR + 3.7, 0); scr.rotation.y = -Math.PI / 2; S.detail.add(scr);
    S.box(0.1, 3.0, 9.2, 0x0b0c0e, d - 0.02, FLOOR + 3.7, 0);
    // twelve rigs in two rows, facing the back wall
    let k = 0;
    for (const x of [4.0, 9.0]) for (let i = 0; i < 6; i++) {
      const z = -11.25 + i * 4.5; simRig(S, x, z, k);
      const id = ++k, [wx, wz] = S.W(x - 1.0, z);
      ctx.amenities.push({ x: wx, z: wz, r: 1.2, kind: 'simrig', label: `🏎️ Press E — sit in sim rig ${id}: one flying lap of TX Speedway`, use: (c) => { simLap(c, `Sim rig ${id}`); setTimeout(drawBoard, 500); c._fansBoard = drawBoard; } });
    }
    // two people racing, two watching
    person(S, { shirt: 0x141416, pants: 0x232a3a, skin: SKIN[0], hair: 0x6b3a1e, shoes: 0x1c1c20 }, 2.2, 5.6, Math.PI / 2);
    person(S, { shirt: 0xc8102e, pants: 0x35415c, skin: SKIN[3], hair: 0x1a1a1e, shoes: 0x2b2b30 }, 7.0, -3.6, Math.PI / 2);
    S.box(1.0, 1.0, 3.0, 0x141416, 1.6, FLOOR + 0.5, -12.5); S.box(1.05, 0.05, 3.05, 0xc9a227, 1.6, FLOOR + 1.02, -12.5); S.block(1.6, -12.5, 0.5, 1.5, FLOOR + 1.1);   // the desk
    sign(S.group, 'SIM DESK', '#141416', '#c9a227', 1.6, 0.36, 1.07, FLOOR + 0.6, -12.5, -Math.PI / 2, { lit: true, px: 512 });
    person(S, { shirt: 0xc9a227, pants: 0x141416, skin: SKIN[1], hair: 0x3a2a1c, shoes: 0x1c1c20 }, 2.6, -12.5, -Math.PI / 2);
    S.finish(); say(S, 'F1 SIM CENTRE', a, FRONT, w, d, 1);
    out.drawBoard = drawBoard;
  }

  // ======================================================== PIT STOP SIM: a pit garage with a car on its marks
  {
    const a = 268, w = 30, d = 16, S = site(root, a, FRONT, 1);
    shell(S, { w, d, h: 5.6, wall: 0xe8e8ea, trim: 0xc8102e, name: 'PIT STOP SIM', bg: '#c8102e', fg: '#ffffff', floor: 0x8a8d94, door: 16 });
    sign(S.group, 'YOU ARE THE WHEEL GUNS · UNDER 3.5 SECONDS WINS', '#17181b', '#ffffff', 10, 0.55, -0.52, FLOOR + 4.75, 0, -Math.PI / 2, { lit: true, px: 2048 });
    // the pit box painted on the floor: the yellow box lines and the four wheel marks
    for (const [x, z, ww, dd] of [[3.2, 0, 0.12, 7.2], [10.4, 0, 0.12, 7.2], [6.8, -3.6, 7.2, 0.12], [6.8, 3.6, 7.2, 0.12]]) S.box(ww, 0.02, dd, 0xf2c12e, x, FLOOR + 0.01, z);
    for (const [x, z] of [[5.8, 1.9], [7.8, 1.9], [5.8, -1.9], [7.8, -1.9]]) S.box(0.7, 0.021, 0.08, 0xffffff, x + 0.95, FLOOR + 0.011, z);
    // the car, side-on to the front so you see the whole stop, nose toward -z
    const car = buildF1Car({ base: 0xc8102e, accent: 0xf4f4f4, style: 0, number: 26, helmet: 0xf2c12e, wheels: 'fixed' });
    car.position.set(6.8, FLOOR + 0.12, 0); car.rotation.y = Math.PI; S.detail.add(car);
    S.block(6.8, 0, 1.0, 2.9, FLOOR + 1.2);
    // front and rear jacks under the car
    for (const z of [-3.1, 3.1]) { S.box(0.3, 0.25, 0.9, 0xf2c12e, 6.8, FLOOR + 0.12, z); S.box(0.06, 0.06, 1.6, 0x2b2d31, 6.8, FLOOR + 0.5, z + Math.sign(z) * 1.0); }
    // the crew: a gunner, a tyre-off and a tyre-on at each wheel, both jack men, the lollipop
    const crew = [[5.0, -1.9], [5.0, 1.9], [8.6, -1.9], [8.6, 1.9], [4.6, -2.6], [4.6, 2.6], [9.0, -2.6], [9.0, 2.6], [6.8, -4.3], [6.8, 4.3], [3.6, -4.6]];
    crew.forEach(([x, z], i) => person(S, { shirt: i % 3 ? 0xc8102e : 0x17181b, pants: 0x17181b, skin: SKIN[i % 4], hair: 0x1a1a1e, shoes: 0x17181b, hatStyle: 'cap', hatColor: 0xc8102e, shortSleeve: false }, x, z, Math.atan2(6.8 - x, -z), 0.63));
    // gantry over the box with the release lights, tyre stacks in their blankets along the back wall, a timing screen
    for (const sd of [-1, 1]) S.box(0.2, 4.2, 0.2, 0x3a3d42, 3.0, FLOOR + 2.1, sd * 5.2);
    S.box(0.25, 0.25, 10.6, 0x3a3d42, 3.0, FLOOR + 4.2, 0);
    S.lights.push({ geo: B(0.1, 0.35, 0.35), color: 0x2bd46a, x: 2.85, y: FLOOR + 3.85, z: -0.4 }, { geo: B(0.1, 0.35, 0.35), color: 0xe8322b, x: 2.85, y: FLOOR + 3.85, z: 0.4 });
    for (let k = 0; k < 8; k++) { const z = -12 + k * 3.4; if (Math.abs(z) < 4.5) continue; for (let j = 0; j < 4; j++) { S.P(CY(0.34, 0.34, 0.36, 22), j % 2 ? 0x17181b : 0xc8102e, d - 1.1, FLOOR + 0.18 + j * 0.37, z); } S.block(d - 1.1, z, 0.4, 0.4, FLOOR + 1.5); }
    const tm = sign(S.group, 'PIT STOP · BEST TODAY 2.04 s', '#0b0c0e', '#26d07c', 4.6, 1.0, d - 0.06, FLOOR + 3.6, 0, -Math.PI / 2, { lit: true, px: 1024 }); tm.renderOrder = 1;
    const [px, pz] = S.W(2.3, 0);
    ctx.amenities.push({ x: px, z: pz, r: 2.4, kind: 'pitsim', label: '🔧 Press E — Pit Stop Sim: change all four tyres in under 3.5 seconds', use: (c) => pitStopSim(c) });
    S.finish(); say(S, 'PIT STOP SIM', a, FRONT, w, d, 1);
  }

  // ======================================================== PADDOCK: HELMET REPLICAS and GABICO ICE CREAM
  const PFRONT = 91;
  { const p = []; for (let a = 8; a < 46; a += 4) { const [x, z] = A(a + 2, 89.4); p.push({ geo: B(3.4, 0.06, 4.02), color: 0xb9bbbf, x, y: trackY(a + 2) + 0.0, z, ry: YAW }); }
    const m = new THREE.Mesh(mergeParts(p), PART_MAT); m.receiveShadow = true; root.add(m); }
  {
    const a = 17, w = 16, d = 11, S = site(root, a, PFRONT, -1);
    shell(S, { w, d, h: 4.4, wall: 0x17181b, trim: 0x17181b, name: 'HELMET REPLICAS', bg: '#17181b', fg: '#f5d000', floor: 0x3a3d42, door: 5 });
    sign(S.group, 'PIERRE GASLY 10 · ISACK HADJAR 6', '#f5d000', '#17181b', 6, 0.5, -0.52, FLOOR + 3.55, 0, -Math.PI / 2, { lit: true, px: 2048 });
    storeAtBack(S, COTA_FAN_STORES.helmets, w, d, ctx);
    // a glass case each side with the full-size helmet in it, lit, with the driver's name
    const items = COTA_FAN_STORES.helmets.items, baker = productBaker(S.detail);
    [[-4.2, items[2], 'PIERRE GASLY · ALPINE · 10'], [4.2, items[5], 'ISACK HADJAR · RED BULL · 6']].forEach(([z, item, label]) => {
      S.box(1.0, 1.05, 1.0, 0x111214, 2.6, FLOOR + 0.525, z); S.box(1.02, 0.04, 1.02, 0xd9b13b, 2.6, FLOOR + 1.07, z);
      S.glass.push({ geo: B(0.9, 0.8, 0.9), color: 0xffffff, x: 2.6, y: FLOOR + 1.5, z });
      S.lights.push({ geo: B(0.6, 0.03, 0.6), color: 0xfff6e0, x: 2.6, y: FLOOR + 1.89, z });
      baker.show(makeOf(item)(), 2.6, FLOOR + 1.1, z, -Math.PI / 2, 1);
      sign(S.group, label, '#111214', '#f5d000', 0.95, 0.16, 2.08, FLOOR + 0.8, z, -Math.PI / 2, { lit: true, px: 1024 });
      S.block(2.6, z, 0.5, 0.5, FLOOR + 1.9);
    });
    S.box(1.0, 0.9, 2.6, 0x111214, 3.6, FLOOR + 0.45, 0); S.box(1.05, 0.04, 2.65, 0xd9b13b, 3.6, FLOOR + 0.92, 0); S.block(3.6, 0, 0.5, 1.3, FLOOR + 1.0);   // a table of the minis
    [0, 1, 3, 4].forEach((j, i) => { for (let r = 0; r < 2; r++) baker.show(makeOf(items[j])(), 3.4 + r * 0.42, FLOOR + 0.94, -0.95 + i * 0.63, -Math.PI / 2, 1); });
    baker.finish();
    S.finish(); say(S, 'HELMET REPLICAS', a, PFRONT, w, d, -1);
  }
  {
    const a = 37, w = 14, d = 10, S = site(root, a, PFRONT, -1);
    shell(S, { w, d, h: 4.2, wall: 0xf2f3f5, trim: 0xb9bfc7, name: 'GABICO', bg: '#17181b', fg: '#f50537', floor: 0xe9eaec, door: 5 });
    sign(S.group, 'GABI 5 · NICO 27 · ICE CREAM', '#f50537', '#ffffff', 5.2, 0.5, -0.52, FLOOR + 3.35, 0, -Math.PI / 2, { lit: true, px: 2048 });
    storeAtBack(S, COTA_FAN_STORES.gelato, w, d, ctx);
    // the gelato counter down the left wall: a glass case with the tubs
    S.box(3.0, 0.95, 0.9, 0xb9bfc7, 2.2, FLOOR + 0.475, -5.6); S.block(2.2, -5.6, 1.5, 0.45, FLOOR + 1.3);
    S.glass.push({ geo: B(2.9, 0.35, 0.7), color: 0xffffff, x: 2.2, y: FLOOR + 1.13, z: -5.55 });
    const tubs = [0x4b1d4f, 0x4a2a18, 0xf5c518, 0x3a1a1a, 0xe8c98a, 0xf6edd3, 0xf50537, 0xbfe8d0, 0xf2d27a, 0x7a4a2a];
    tubs.forEach((c, i) => S.box(0.42, 0.1, 0.3, c, 1.05 + (i >> 1) * 0.62, FLOOR + 0.98, -5.6 + ((i % 2) - 0.5) * 0.34));
    sign(S.group, 'GABI\'S · NICO\'S · SORBETS', '#17181b', '#f50537', 2.6, 0.3, 2.3, FLOOR + 0.6, -5.13, 0, { lit: true, px: 1024 });
    person(S, { shirt: 0xb9bfc7, pants: 0x17181b, skin: SKIN[2], hair: 0x1a1a1e, shoes: 0x1c1c20, hatStyle: 'cap', hatColor: 0xf50537 }, 2.0, -6.5, 0);
    // tables and parasols out on the paddock street
    for (const z of [-4.5, 0, 4.5]) {
      const x = -3.2;
      S.P(CY(0.4, 0.4, 0.04, 22), 0xf4f4f4, x, 0.74, z); S.P(CY(0.04, 0.04, 0.72, 10), 0x8a8f96, x, 0.37, z);
      S.P(CY(0.025, 0.025, 2.3, 8), 0xdddddd, x, 1.15, z); S.P(new THREE.ConeGeometry(1.3, 0.45, 16), [0xf50537, 0xb9bfc7, 0xf50537][Math.round(z / 4.5) + 1], x, 2.35, z);
      for (const dz of [-0.65, 0.65]) S.P(CY(0.18, 0.18, 0.45, 14), 0x17181b, x, 0.225, z + dz);
      S.block(x, z, 0.45, 0.45, 0.8);
    }
    S.finish(); say(S, 'GABICO', a, PFRONT, w, d, -1);
  }
  return out;
}
