// collectionmansion.js — Jack's Collection Mansion: a second house on the level top beside Jack's Mansion (Durango),
// only for showing and keeping everything you buy.
//
// Asked for on 5 Dec 2026: "also make a mansion just for the stuff i buy and storing it, it can be by durango mansion".
// It stands 200 m east of Jack's Mansion, on its own levelled pad (route.js FLAT_PADS, -6300, -2025, y 93.5), modern
// like Jack's house (white, red and light blue, a glass front), well back from the canyon and the D&S tracks.
//
// One floor, 64 x 44 m. Walk in through the glass front on the west side:
//   Lobby        the sorting stand: E there empties your backpack and sends each thing to its own room
//                (displayroom.js addSorter): posters and paintings to the Picture Gallery, cars, trains, planes and
//                model kits to the Garage Hall, helmets, trophies and racing parts to the Trophy Room, clothes to the
//                Wardrobe, food and drink to the Storage Vault, the rest to the Toy & Book Room. When a room is full
//                the rest goes to the Storage Vault.
//   Picture Gallery  a 52 m gallery, three rows of wall space on both long walls (plus the lobby walls)
//   Trophy Room, Toy & Book Room, Wardrobe   shelves round the walls and glass-topped islands
//   Garage Hall  40 x 20 m: deep shelves for model trains along the back, long islands for diecast cars
//   Storage Vault  tall steel racks; it has its own stand, which puts everything in storage
// The life-size grand prix cars live next door in the F1 Hall (f1delivery.js / f1lift.js), which a car lift serves
// from Jack's road in the canyon.
//
// Each room is a display room (displayroom.js): X looks at a thing, E takes it back to the backpack.
// Test hooks: TCNM.collectionMansion (rooms, door, sorter), TCNM.displayFx.byId['cm_garage'] ...
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, meshHeightAt, addWalkable, addBlocker, addInterior } from './world.js';
import { shelfUnit, islandUnit, kioskParts, addDisplayRoom, addSorter, fillOrder, wallRun } from './displayroom.js';
import { SHOP_ITEMS } from './shop.js';
import { buildHelmet, HELMET_DROP } from './jackmansion.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const LBLUE = 0x7fd0f5, RED = 0xd3101c, WHITE = 0xf6f6f2, OFFW = 0xe4e4de, DARK = 0x1c1e22, CONC = 0xc9c9c4, STEEL = 0x8a9097;
const GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0xcfeaf6, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });

// where it is (world x, z; the floor's height). The F1 Hall stands north of it (f1delivery.js F1_SITES.garages.vault).
export const COLLECTION_MANSION = { x: -6300, z: -2025, floor: 93.85, pad: 93.5, halfW: 32, halfD: 22 };

// what goes where (by the shop item's look; a train you bought is a train)
const VEH = new Set(['car', 'loco', 'plane', 'f1', 'roadmodel', 'dsmodel', 'shuttle', 'legoset']);
const TROPHY = new Set(['helmet', 'drhelmet', 'trophy', 'f1wheel', 'pitboard', 'fwing', 'tyre', 'photo', 'flag']);
const WEAR = new Set(['shirt', 'tee', 'cap', 'f1cap', 'beanie', 'bucket', 'cowboy', 'batterycowboy', 'shades', 'socks', 'shorts', 'sneakers', 'jacket', 'hoodie']);
const PANTRY = new Set(['bag', 'can', 'bottle', 'produce', 'mug', 'cup', 'cone']);
const lookOf = (id) => { const x = SHOP_ITEMS[id]; return x ? x.look || '' : ''; };
export const SORT = {
  vehicle: (id) => { const x = SHOP_ITEMS[id]; return !!x && (VEH.has(x.look) || !!x.train); },
  trophy: (id) => TROPHY.has(lookOf(id)),
  wear: (id) => { const l = lookOf(id); return WEAR.has(l) || /jacket|hoodie|coat|wear/.test(l); },
  pantry: (id) => PANTRY.has(lookOf(id)),
};

function textTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const plate = (title, sub, w = 1024, h = 200) => textTex(w, h, (g) => {
  g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, h - 16, w, 16); g.fillStyle = '#7fd0f5'; g.fillRect(0, h - 26, w, 10);
  g.fillStyle = '#1c1e22'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = sub ? 92 : 110; g.font = `bold ${size}px Arial`; while (g.measureText(title).width > w * 0.92 && size > 20) { size -= 4; g.font = `bold ${size}px Arial`; }
  g.fillText(title, w / 2, sub ? h * 0.36 : h * 0.45);
  if (sub) { g.font = '38px Arial'; g.fillStyle = '#4a4d52'; g.fillText(sub, w / 2, h * 0.7); }
});

// a strip laid on the drawn ground (a path), points [[x, z], ...], halfW wide; one mesh, vertex coloured
export function drapeStrip(points, halfW, color, lift = 0.05) {
  const pos = [], col = [], idx = [], c = new THREE.Color(color);
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  pts.push(points[points.length - 1]);
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l, nz = dx / l;
    for (const s of [-1, 1]) { const x = p[0] + nx * halfW * s, z = p[1] + nz * halfW * s; pos.push(x, meshHeightAt(x, z) + lift, z); col.push(c.r, c.g, c.b); }
    if (i) { const q = (i - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, PART_MAT); m.receiveShadow = true;
  return m;
}

export function buildCollectionMansion(scene) {
  const root = new THREE.Group(); root.name = 'collection-mansion'; scene.add(root);
  const VX = COLLECTION_MANSION.x, VZ = COLLECTION_MANSION.z, FY = COLLECTION_MANSION.floor;
  const HW = COLLECTION_MANSION.halfW, HD = COLLECTION_MANSION.halfD, WH = 4.6, RY = FY + WH;
  const solid = [], glow = [];
  const B = (lx, y, lz, w, h, d, color, list = solid, ry = 0) => list.push({ geo: BX(w, h, d), color, x: VX + lx, y, z: VZ + lz, ry });
  const plain = (geo, mat, lx, y, lz, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(VX + lx, y, VZ + lz); m.rotation.y = ry; root.add(m); return m; };
  const block = (lx, lz, hw, hd, top) => addBlocker(VX + lx, VZ + lz, 0, hw, hd, top);

  // ---- the slab, the floor, the roof ----
  B(0, FY - 1.5, 0, 2 * HW + 0.6, 3.0, 2 * HD + 0.6, CONC);
  addWalkable(VX, VZ, 0, HW + 0.3, HD + 0.3, FY);
  addInterior(VX, VZ, 0, HW - 0.2, HD - 0.2, FY, FY + WH);
  B(0, RY + 0.25, 0, 2 * HW + 4, 0.5, 2 * HD + 4, WHITE);
  B(0, RY - 0.1, 0, 2 * HW + 4.4, 0.3, 2 * HD + 4.4, RED);
  B(0, RY + 0.52, 0, 2 * HW + 4, 0.04, 3.2, WHITE); B(0, RY + 0.54, 0, 2 * HW + 4, 0.04, 2.0, RED);   // Jack's stripe over the roof
  for (const s of [-1.3, 1.3]) B(0, RY + 0.56, s, 2 * HW + 4, 0.04, 0.3, LBLUE);
  for (let i = 0; i < 34; i++) for (const zz of [-HD - 2, HD + 2]) B(-HW - 2 + i * 2 + 1, RY + 0.28, zz, 2, 0.46, 0.06, i % 2 ? RED : WHITE);
  B(0, RY - 0.3, 0, 2 * HW - 0.4, 0.06, 2 * HD - 0.4, 0xd6d4ce);                                   // the ceiling
  for (const x of [-HW - 2, HW + 2]) for (const z of [-HD - 2, HD + 2]) B(x, FY + WH / 2 - 0.3, z, 0.4, WH + 0.6, 0.4, RED);   // red corner posts
  // floors: pale stone in the lobby and gallery, polished grey in the garage, wood in the rooms
  const floor = (x0, x1, z0, z1, color) => B((x0 + x1) / 2, FY + 0.012, (z0 + z1) / 2, x1 - x0 - 0.2, 0.02, z1 - z0 - 0.2, color);
  floor(-HW, -20, -HD, HD, 0xe9e6df); floor(-20, HW, -HD, -12, 0xeeebe4);
  floor(-20, 0, -12, 2, 0x8f6b4a); floor(0, 16, -12, 2, 0xb98a5a); floor(16, HW, -12, 2, 0xc9a77a);
  floor(-20, 20, 2, HD, 0x7d8187); floor(20, HW, 2, HD, 0x9a9da2);
  B(-26, FY + 0.02, 0, 3.0, 0.02, 2 * HD - 1, RED); B(-26, FY + 0.028, 0, 0.6, 0.02, 2 * HD - 1, WHITE);   // the lobby runner
  for (const z of [7, 17]) { B(0, FY + 0.024, z - 2.4, 38, 0.02, 0.14, RED); B(0, FY + 0.024, z + 2.4, 38, 0.02, 0.14, RED); }    // garage lane lines
  // ceiling lights
  for (let x = -28; x <= 28; x += 7) for (const z of [-17, -5, 7, 17]) B(x, RY - 0.36, z, 2.6, 0.06, 0.5, 0xfffbea, glow);

  // ---- walls: wall(x0, z0, x1, z1, { gaps: [[centre (along, from the start), width]], glass, color, h }) ----
  function wall(x0, z0, x1, z1, opt = {}) {
    const horiz = Math.abs(z1 - z0) < 0.01, L = horiz ? x1 - x0 : z1 - z0, T = opt.t || 0.25, h = opt.h || WH;
    const gaps = (opt.gaps || []).map(([c, w]) => [c - w / 2, c + w / 2]).sort((a, b) => a[0] - b[0]);
    const runs = []; let a = 0;
    for (const [g0, g1] of gaps) { if (g0 > a) runs.push([a, g0]); a = g1; }
    if (a < L) runs.push([a, L]);
    for (const [r0, r1] of runs) {
      const m = (r0 + r1) / 2, len = r1 - r0, mx = horiz ? x0 + m : x0, mz = horiz ? z0 : z0 + m, gw = horiz ? len : T, gd = horiz ? T : len;
      if (opt.glass) {
        plain(BX(gw, h - 0.5, gd), GLASS_MAT, mx, FY + 0.25 + (h - 0.5) / 2, mz);
        B(mx, FY + 0.125, mz, gw, 0.25, gd, WHITE);
        const n = Math.max(1, Math.round(len / 2.4));
        for (let i = 0; i <= n; i++) { const o = -len / 2 + (len * i) / n; B(horiz ? mx + o : mx, FY + h / 2, horiz ? mz : mz + o, 0.12, h, 0.12, DARK); }
      } else B(mx, FY + h / 2, mz, gw, h, gd, opt.color != null ? opt.color : WHITE);
      block(mx, mz, gw / 2 + 0.05, gd / 2 + 0.05, FY + h);
    }
    for (const [g0, g1] of gaps) {                                              // a lintel over each doorway
      const m = (g0 + g1) / 2, mx = horiz ? x0 + m : x0, mz = horiz ? z0 : z0 + m;
      B(mx, FY + h - 0.5, mz, horiz ? g1 - g0 : T, 1.0, horiz ? T : g1 - g0, opt.glass ? DARK : WHITE);
      if (!opt.glass) B(mx, FY + h - 1.03, mz, horiz ? g1 - g0 : T + 0.06, 0.06, horiz ? T + 0.06 : g1 - g0, RED);
    }
  }
  const DOOR = 2.6;
  // outside: glass on the west (the front), white elsewhere with a band of high windows
  wall(-HW, -HD, -HW, HD, { glass: true, gaps: [[HD, 4.2]], t: 0.2 });
  wall(-HW, -HD, HW, -HD, { t: 0.3, h: 3.5 }); wall(-HW, HD, HW, HD, { t: 0.3, h: 3.5 }); wall(HW, -HD, HW, HD, { t: 0.3, h: 3.5 });
  for (const [z, s] of [[-HD, -1], [HD, 1]]) { plain(BX(2 * HW, 0.8, 0.3), GLASS_MAT, 0, FY + 3.9, z); B(0, FY + 4.4, z, 2 * HW, 0.3, 0.3, WHITE); for (let x = -HW + 4; x < HW; x += 4) B(x, FY + 3.9, z, 0.1, 0.8, 0.32, DARK); B(0, FY + 0.45, z + s * 0.17, 2 * HW, 0.9, 0.06, RED); B(0, FY + 0.95, z + s * 0.17, 2 * HW, 0.1, 0.06, LBLUE); }
  plain(BX(0.3, 0.8, 2 * HD), GLASS_MAT, HW, FY + 3.9, 0); B(HW, FY + 4.4, 0, 0.3, 0.3, 2 * HD, WHITE); for (let z = -HD + 4; z < HD; z += 4) B(HW, FY + 3.9, z, 0.32, 0.8, 0.1, DARK); B(HW + 0.17, FY + 0.45, 0, 0.06, 0.9, 2 * HD, RED); B(HW + 0.17, FY + 0.95, 0, 0.06, 0.1, 2 * HD, LBLUE);
  // inside: the lobby's east wall, the gallery's south wall, the garage's north wall, the room walls
  wall(-20, -HD, -20, HD, { gaps: [[5, DOOR], [20.5, DOOR], [34, DOOR]] });       // lobby -> gallery (z -17), trophy (z -1.5), garage (z 12)
  wall(-20, -12, HW, -12, { gaps: [[10, DOOR], [28, DOOR], [44, DOOR]] });        // gallery <-> trophy (x -10), toys (x 8), wardrobe (x 24)
  wall(-20, 2, HW, 2, { gaps: [[10, DOOR], [28, DOOR], [46, DOOR]] });            // middle rooms <-> garage (x -10, 8), wardrobe -> storage (x 26)
  wall(0, -12, 0, 2, { gaps: [[10.5, DOOR]] }); wall(16, -12, 16, 2, { gaps: [[10.5, DOOR]] });   // between the middle rooms (z -1.5)
  wall(20, 2, 20, HD, { gaps: [[10, DOOR]] });                                    // garage -> storage (z 12)

  // ---- the entrance: the path from Jack's Mansion, a forecourt, the name, automatic doors ----
  root.add(drapeStrip([[-6500, -2016], [-6420, -2020], [-6345, -2025], [VX - HW - 0.3, VZ]], 1.6, 0xd9d5cc));
  root.add(drapeStrip([[VX - HW - 9, VZ], [VX - HW - 0.3, VZ]], 4.5, 0xcfcac0, 0.06));
  { const tex = textTex(2048, 256, (g, w, h) => {
      g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, 0, w, 22); g.fillRect(0, h - 22, w, 22);
      g.fillStyle = '#7fd0f5'; g.fillRect(0, 22, w, 10); g.fillRect(0, h - 32, w, 10);
      g.fillStyle = '#d3101c'; g.font = 'bold 120px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("JACK'S COLLECTION MANSION", w / 2, h / 2 + 6);
    });
    const m = plain(new THREE.PlaneGeometry(22, 2.75), new THREE.MeshBasicMaterial({ map: tex }), -HW - 2.25, RY + 1.9, 0, -Math.PI / 2);
    void m;
    B(-HW - 2.18, RY + 1.9, 0, 0.1, 3.0, 22.4, DARK);
    for (const z of [-9, 9]) B(-HW - 2.18, RY + 0.7, z, 0.2, 1.0, 0.2, DARK);
  }
  const doors = [];
  {
    const DOOR_GLASS = new THREE.MeshLambertMaterial({ color: 0xbfe2f2, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    const frame = new THREE.MeshLambertMaterial({ color: DARK }), bar = new THREE.MeshLambertMaterial({ color: RED });
    const H = WH - 1.05, w = 2.1;
    const leaf = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(BX(0.05, H, w), DOOR_GLASS));
      for (const [fh, fw, fy, fz] of [[0.1, w, H / 2 - 0.05, 0], [0.14, w, -H / 2 + 0.07, 0], [H, 0.1, 0, -w / 2 + 0.05], [H, 0.1, 0, w / 2 - 0.05]]) { const m = new THREE.Mesh(BX(0.08, fh, fw), frame); m.position.set(0, fy, fz); g.add(m); }
      g.add(new THREE.Mesh(BX(0.12, 0.9, 0.05), bar)); g.traverse((o) => { if (o.isMesh) o.userData.noCull = true; }); root.add(g); return g; };
    const L = leaf(), R = leaf(), x = VX - HW - 0.12;
    L.position.set(x, FY + H / 2 + 0.02, VZ - w / 2); R.position.set(x, FY + H / 2 + 0.02, VZ + w / 2);
    B(-HW - 0.12, FY + H + 0.1, 0, 0.3, 0.12, 4.8, DARK); B(-HW - 0.3, FY + H + 0.1, 0, 0.06, 0.05, 0.5, LBLUE, glow);
    doors.push({ L, R, x, z: VZ, w, open: 0 });
  }

  // ---- shelves: shelfUnit along a wall, between doorways ----
  const runsAll = {};
  const shelfCol = { frame: RED, shelf: WHITE, back: 0xe9e6df, glow: 0xdff4ff };
  const woodCol = { frame: 0x7a5a3a, shelf: 0xf3ead8, back: 0xe6dcc6, glow: 0xfff1d0 };
  const steelCol = { frame: 0xe06a1a, shelf: 0xa9aeb4, back: 0x7d8187, glow: 0xeef6ff };
  const tall = [0.32, 0.82, 1.32, 1.82, 2.32], low = [0.42, 0.98, 1.5];
  // along a wall: side 'N' (on the room's north wall, faces south), 'S', 'W', 'E'; a, b: the run along the wall
  function wallUnit(room, side, line, a, b, o = {}) {
    if (b - a < 1.2) return;
    const len = b - a, mid = (a + b) / 2, d = o.depth || 0.42, H = o.height || 2.85, rows = o.rows || tall, cols = o.colors || shelfCol;
    let x, z, yaw, bx, bz, hw, hd;
    if (side === 'N') { x = mid; z = line + 0.14; yaw = 0; bx = mid; bz = line + 0.14 + d / 2; hw = len / 2; hd = d / 2; }
    if (side === 'S') { x = mid; z = line - 0.14; yaw = Math.PI; bx = mid; bz = line - 0.14 - d / 2; hw = len / 2; hd = d / 2; }
    if (side === 'W') { x = line + 0.14; z = mid; yaw = Math.PI / 2; bx = line + 0.14 + d / 2; bz = mid; hw = d / 2; hd = len / 2; }
    if (side === 'E') { x = line - 0.14; z = mid; yaw = -Math.PI / 2; bx = line - 0.14 - d / 2; bz = mid; hw = d / 2; hd = len / 2; }
    const runs = shelfUnit(solid, glow, { x: VX + x, z: VZ + z, y: FY, yaw, width: len, depth: d, rows, height: H, colors: cols });
    block(bx, bz, hw + 0.02, hd + 0.02, FY + H);
    (runsAll[room] = runsAll[room] || []).push(...runs);
  }
  function island(room, lx, lz, width, alongZ, o = {}) {
    const H = o.height || 1.75;
    const runs = islandUnit(solid, glow, { x: VX + lx, z: VZ + lz, y: FY, yaw: alongZ ? Math.PI / 2 : 0, width, rows: o.rows || low, height: H, colors: o.colors || shelfCol, depth: o.depth });
    const d = (o.depth || 0.42) + 0.08;
    if (alongZ) block(lx, lz, d, width / 2 + 0.03, FY + H); else block(lx, lz, width / 2 + 0.03, d, FY + H);
    (runsAll[room] = runsAll[room] || []).push(...runs);
  }
  const M = 0.55;                // keep clear of the corners
  // Trophy Room: x -20..0, z -12..2 (doors: west z -1.5, east z -1.5, north x -10, south x -10)
  wallUnit('trophy', 'N', -12, -20 + M, -10 - DOOR / 2 - 0.2); wallUnit('trophy', 'N', -12, -10 + DOOR / 2 + 0.2, 0 - M);
  wallUnit('trophy', 'S', 2, -20 + M, -10 - DOOR / 2 - 0.2); wallUnit('trophy', 'S', 2, -10 + DOOR / 2 + 0.2, 0 - M);
  wallUnit('trophy', 'W', -20, -12 + M + 0.45, -1.5 - DOOR / 2 - 0.2); wallUnit('trophy', 'E', 0, -12 + M + 0.45, -1.5 - DOOR / 2 - 0.2);
  island('trophy', -15, -7.2, 6, false); island('trophy', -5, -7.2, 6, false);
  // Toy & Book Room: x 0..16 (doors: west/east z -1.5, north/south x 8)
  wallUnit('toys', 'N', -12, 0 + M, 8 - DOOR / 2 - 0.2, { colors: woodCol }); wallUnit('toys', 'N', -12, 8 + DOOR / 2 + 0.2, 16 - M, { colors: woodCol });
  wallUnit('toys', 'S', 2, 0 + M, 8 - DOOR / 2 - 0.2, { colors: woodCol }); wallUnit('toys', 'S', 2, 8 + DOOR / 2 + 0.2, 16 - M, { colors: woodCol });
  wallUnit('toys', 'W', 0, -12 + M + 0.45, -1.5 - DOOR / 2 - 0.2, { colors: woodCol }); wallUnit('toys', 'E', 16, -12 + M + 0.45, -1.5 - DOOR / 2 - 0.2, { colors: woodCol });
  island('toys', 3.9, -7.2, 4.4, false, { colors: woodCol }); island('toys', 12.1, -7.2, 4.4, false, { colors: woodCol });
  // Wardrobe: x 16..32 (doors: west z -1.5, north x 24, south x 26)
  wallUnit('wear', 'N', -12, 16 + M, 24 - DOOR / 2 - 0.2, { colors: woodCol }); wallUnit('wear', 'N', -12, 24 + DOOR / 2 + 0.2, HW - M - 0.6, { colors: woodCol });
  wallUnit('wear', 'S', 2, 16 + M, 26 - DOOR / 2 - 0.2, { colors: woodCol }); wallUnit('wear', 'S', 2, 26 + DOOR / 2 + 0.2, HW - M - 0.6, { colors: woodCol });
  wallUnit('wear', 'E', HW - 0.15, -12 + M, 2 - M, { colors: woodCol }); wallUnit('wear', 'W', 16, -12 + M + 0.45, -1.5 - DOOR / 2 - 0.2, { colors: woodCol });
  island('wear', 19.9, -7.2, 3.6, false, { colors: woodCol }); island('wear', 27.6, -7.2, 3.0, false, { colors: woodCol });
  // Garage Hall: x -20..20, z 2..22 (doors: north x -10 and 8, west z 12, east z 12): deep train shelves along the back
  wallUnit('garage', 'S', HD - 0.15, -20 + M + 0.6, 20 - M - 0.6, { depth: 0.62, rows: [0.34, 0.86, 1.38, 1.9, 2.42], height: 2.95 });
  wallUnit('garage', 'N', 2, -20 + M, -10 - DOOR / 2 - 0.2); wallUnit('garage', 'N', 2, -10 + DOOR / 2 + 0.2, 8 - DOOR / 2 - 0.2); wallUnit('garage', 'N', 2, 8 + DOOR / 2 + 0.2, 20 - M);
  wallUnit('garage', 'W', -20, 2 + M + 0.45, 12 - DOOR / 2 - 0.2); wallUnit('garage', 'W', -20, 12 + DOOR / 2 + 0.2, HD - M - 0.75);
  wallUnit('garage', 'E', 20, 2 + M + 0.45, 12 - DOOR / 2 - 0.2); wallUnit('garage', 'E', 20, 12 + DOOR / 2 + 0.2, HD - M - 0.75);
  for (const z of [7, 17]) for (const x of [-9, 9]) island('garage', x, z, 15, false, { depth: 0.5 });
  // Storage Vault: x 20..32, z 2..22 (doors: west z 12, north x 26): steel racks
  const rack = { colors: steelCol, rows: [0.3, 0.8, 1.3, 1.8, 2.3], height: 2.85 };
  wallUnit('storage', 'E', HW - 0.15, 2 + M, HD - M, rack);
  wallUnit('storage', 'S', HD - 0.15, 20 + M + 0.45, HW - M - 0.9, rack);
  wallUnit('storage', 'W', 20, 2 + M + 1.9, 12 - DOOR / 2 - 0.2, rack); wallUnit('storage', 'W', 20, 12 + DOOR / 2 + 0.2, HD - M - 0.5, rack);
  island('storage', 23.6, 7.3, 5.0, true, { ...rack, height: 2.85 }); island('storage', 23.6, 17.0, 5.6, true, { ...rack, height: 2.85 });
  island('storage', 28.4, 9.6, 9.0, true, { ...rack, height: 2.85 });

  // ---- the gallery walls: three rows of wall space ----
  const bands = (list, side, line, a, b) => {
    if (b - a < 1) return;
    const len = b - a, mid = (a + b) / 2;
    for (const y of [0.5, 1.5, 2.5]) {
      if (side === 'N') list.push(wallRun({ x: VX + mid, z: VZ + line + 0.16, y: FY + y, yaw: 0, len, h: 0.9 }));
      if (side === 'S') list.push(wallRun({ x: VX + mid, z: VZ + line - 0.14, y: FY + y, yaw: Math.PI, len, h: 0.9 }));
      if (side === 'W') list.push(wallRun({ x: VX + line + 0.14, z: VZ + mid, y: FY + y, yaw: Math.PI / 2, len, h: 0.9 }));
      if (side === 'E') list.push(wallRun({ x: VX + line - 0.16, z: VZ + mid, y: FY + y, yaw: -Math.PI / 2, len, h: 0.9 }));
    }
  };
  const galleryWalls = [];
  bands(galleryWalls, 'N', -HD, -19.6, HW - 0.4);
  bands(galleryWalls, 'S', -12, -19.6, -10 - DOOR / 2 - 0.3); bands(galleryWalls, 'S', -12, -10 + DOOR / 2 + 0.3, 8 - DOOR / 2 - 0.3);
  bands(galleryWalls, 'S', -12, 8 + DOOR / 2 + 0.3, 24 - DOOR / 2 - 0.3); bands(galleryWalls, 'S', -12, 24 + DOOR / 2 + 0.3, HW - 0.4);
  bands(galleryWalls, 'E', HW - 0.15, -HD + 0.4, -12.4);
  // the lobby's east wall, between its doorways
  bands(galleryWalls, 'E', -20, -12.4 + 0.3, -1.5 - DOOR / 2 - 0.3); bands(galleryWalls, 'E', -20, -1.5 + DOOR / 2 + 0.3, 12 - DOOR / 2 - 0.3);
  // a red rail along the top of the gallery walls and benches down the middle
  B(6, FY + 3.55, -HD + 0.2, 2 * HW - 26, 0.06, 0.08, RED); B(6, FY + 3.55, -12.2, 2 * HW - 26, 0.06, 0.08, RED);
  for (const x of [-6, 6, 18]) { B(x, FY + 0.45, -17, 4.2, 0.1, 1.0, WHITE); B(x, FY + 0.2, -17, 3.8, 0.4, 0.7, DARK); block(x, -17, 2.1, 0.5, FY + 0.5); }

  // ---- the lobby: the sorting stand, the directory, the helmet, the name plates over the doorways ----
  const kiosk = { x: VX - 27.5, z: VZ + 3.2, y: FY, yaw: -Math.PI / 2 };
  kioskParts(solid, glow, kiosk, { body: WHITE, top: RED, glow: LBLUE }); block(-27.5, 3.2, 0.3, 0.4, FY + 1.1);
  B(-27.5, FY + 0.01, 3.2, 3.4, 0.02, 3.4, LBLUE);
  { const h = buildHelmet(0.6); h.position.set(VX - 26, FY + 1.445 + 0.6 * HELMET_DROP, VZ - 9); h.rotation.y = -Math.PI * 0.6; root.add(h);
    B(-26, FY + 0.7, -9, 1.0, 1.4, 1.0, WHITE); B(-26, FY + 1.42, -9, 1.1, 0.05, 1.1, RED); block(-26, -9, 0.55, 0.55, FY + 2.6); }
  const dir = textTex(1024, 768, (g, w, h) => {
    g.fillStyle = '#1c1e22'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, 0, w, 18); g.fillStyle = '#7fd0f5'; g.fillRect(0, 18, w, 6);
    g.fillStyle = '#f6f6f2'; g.font = 'bold 64px Arial'; g.textAlign = 'left'; g.fillText("JACK'S COLLECTION MANSION", 40, 100);
    g.font = '40px Arial'; g.fillStyle = '#7fd0f5'; g.fillText('Press E at the stand: everything finds its room.', 40, 160);
    const rows = [['🖼️', 'Picture Gallery', 'posters and paintings'], ['🏆', 'Trophy Room', 'helmets, trophies, racing parts'], ['🧸', 'Toy & Book Room', 'toys, books, animals and more'],
      ['👕', 'Wardrobe', 'shirts, caps, jackets'], ['🚂', 'Garage Hall', 'model trains, cars, planes, kits'], ['📦', 'Storage Vault', 'food, drink, and the rest'], ['🏎️', 'F1 Hall (outside)', 'your life-size grand prix cars']];
    rows.forEach(([e, n, d], i) => { const y = 240 + i * 72; g.font = '44px Arial'; g.fillStyle = '#fff'; g.fillText(e, 40, y); g.font = 'bold 42px Arial'; g.fillText(n, 110, y); g.font = '32px Arial'; g.fillStyle = '#b8bcc4'; g.fillText(d, 520, y); });
  });
  plain(new THREE.PlaneGeometry(3.6, 2.7), new THREE.MeshBasicMaterial({ map: dir }), -20.16, FY + 1.9, 16.8, -Math.PI / 2);
  B(-20.1, FY + 1.9, 16.8, 0.06, 2.9, 3.8, DARK);
  const plates = [
    ['PICTURE GALLERY', -20.15, -17, -Math.PI / 2], ['TROPHY ROOM', -20.15, -1.5, -Math.PI / 2], ['GARAGE HALL', -20.15, 12, -Math.PI / 2],
    ['TOY & BOOK ROOM', 8, -11.86, 0], ['WARDROBE', 24, -11.86, 0], ['TROPHY ROOM', -10, -11.86, 0],
    ['STORAGE VAULT', 19.85, 12, -Math.PI / 2], ['STORAGE VAULT', 26, 1.86, Math.PI], ['TOY & BOOK ROOM', 8, 2.14, 0], ['TROPHY ROOM', -10, 2.14, 0],
  ];
  for (const [t, x, z, ry] of plates) plain(new THREE.PlaneGeometry(2.4, 0.46), new THREE.MeshBasicMaterial({ map: plate(t, null, 1024, 196) }), x + Math.sin(ry) * 0.01, FY + WH - 0.75, z + Math.cos(ry) * 0.01, ry);
  // the storage vault's own stand: everything into storage
  const vaultKiosk = { x: VX + 21.7, z: VZ + 3.4, y: FY, yaw: Math.PI / 2 };
  kioskParts(solid, glow, vaultKiosk, { body: 0x7d8187, top: 0xe06a1a, glow: LBLUE }); block(21.7, 3.4, 0.3, 0.4, FY + 1.1);

  // ---- outside: lawn edging, planters, lamps along the front ----
  for (const z of [-14, 14]) { B(-HW - 5, FY - 0.1, z, 2.2, 1.0, 2.2, WHITE); solid.push({ geo: new THREE.IcosahedronGeometry(1.0, 1), color: 0x3f7a3a, x: VX - HW - 5, y: FY + 0.9, z: VZ + z }); block(-HW - 5, z, 1.1, 1.1, FY + 1.6); }
  for (const z of [-6, 6]) { B(-HW - 8, FY + 0.6, z, 0.14, 2.6, 0.14, DARK); B(-HW - 8, FY + 1.95, z, 0.4, 0.12, 0.4, DARK); B(-HW - 8, FY + 1.86, z, 0.3, 0.05, 0.3, 0xfff3cf, glow); }

  const sm = new THREE.Mesh(mergeParts(solid), PART_MAT); sm.castShadow = true; sm.receiveShadow = true; root.add(sm);
  root.add(new THREE.Mesh(mergeParts(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // ---- the rooms ----
  const C = (lx, lz) => ({ x: VX + lx, z: VZ + lz });
  const rooms = [
    { id: 'cm_gallery', name: 'Picture Gallery', slots: [], walls: galleryWalls, center: C(0, -10), radius: 34 },
    { id: 'cm_trophy', name: 'Trophy Room', slots: fillOrder(runsAll.trophy), center: C(-10, -5), radius: 14 },
    { id: 'cm_toys', name: 'Toy & Book Room', slots: fillOrder(runsAll.toys), center: C(8, -5), radius: 12 },
    { id: 'cm_wear', name: 'Wardrobe', slots: fillOrder(runsAll.wear), center: C(24, -5), radius: 12 },
    { id: 'cm_garage', name: 'Garage Hall', slots: fillOrder(runsAll.garage, null, [1, 2, 0, 3, 4]), center: C(0, 12), radius: 24 },
    { id: 'cm_storage', name: 'Storage Vault', slots: fillOrder(runsAll.storage, null, [1, 0, 2, 3, 4]), kiosk: vaultKiosk, center: C(26, 12), radius: 14 },
  ];
  for (const r of rooms) addDisplayRoom(r);
  const sorter = {
    id: 'cm_sort', name: "Jack's Collection Mansion", kiosk,
    rules: [
      { room: 'cm_gallery', accept: (id, hangs) => hangs },
      { room: 'cm_garage', accept: SORT.vehicle },
      { room: 'cm_trophy', accept: SORT.trophy },
      { room: 'cm_wear', accept: SORT.wear },
      { room: 'cm_storage', accept: SORT.pantry },
      { room: 'cm_toys', accept: () => true },
    ],
    fallback: ['cm_storage', 'cm_toys', 'cm_trophy', 'cm_garage'],
  };
  addSorter(sorter);

  // far away: hidden; near: the doors open as you walk up
  function update(dt, px, pz) {
    const near = (px - VX) * (px - VX) + (pz - VZ) * (pz - VZ) < 1500 * 1500;
    if (root.visible !== near) root.visible = near;
    if (!near) return;
    for (const d of doors) {
      const want = Math.hypot(px - d.x, pz - d.z) < 5.2 ? 1 : 0;
      if (d.open === want) continue;
      d.open += Math.max(-dt * 2.2, Math.min(dt * 2.2, want - d.open));
      d.L.position.z = d.z - d.w / 2 - d.open * (d.w - 0.08); d.R.position.z = d.z + d.w / 2 + d.open * (d.w - 0.08);
    }
  }
  // a door gap is blocked by nothing (the leaves slide away), so walking in works whether they are open or not
  void heightAt;
  return { root, update, rooms, sorter, doors, kiosk, vaultKiosk, floorY: FY, door: { x: VX - HW - 4, z: VZ, y: FY }, center: { x: VX, z: VZ } };
}
