// jackmansion.js — Jack's Mansion, on the level top above the Durango & Silverton between Durango and Rockwood.
//
// Part 1 (this file so far): Jack's Station on the line (every passenger train stops there: dsops.js jackStop),
// the long stair up the mountainside, the house (one floor, glass, red and white), the pool terrace, the golden
// train behind the house, the helipad and the treehouse.
// Still to come: the little railway, the airfield and its subway, the red minivan and its road, and the live
// screens in the work room.
//
// The colours are the game's own red-and-white scheme. No real team's or driver's design is copied.
//
// Floors: the engine stands you on the HIGHEST walkable under you, so nothing walkable is stacked.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker } from './world.js';
import { DS_POINTS } from './route.js';
import { buildCharger } from './charger.js';
import { buildSuperliner } from './superliner.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s);

const RED = 0xd3101c, RED_D = 0x9c0c15, WHITE = 0xf6f6f2, OFFW = 0xe4e4de, DARK = 0x1c1e22, STEEL = 0x8a9097;
const CONC = 0xc9c9c4, CONC_D = 0xa5a5a0, WOOD = 0xb98a5a, WOOD_D = 0x7a5a3a, GRASSY = 0x5c8a4a, BLACK = 0x0e0f11;
const GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0xcfeaf6, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
const WATER_MAT = new THREE.MeshLambertMaterial({ color: 0x3fb7e6, transparent: true, opacity: 0.62, depthWrite: false });
const GOLD_MAT = new THREE.MeshPhongMaterial({ color: 0xe0aa22, specular: 0xfff0a8, shininess: 90, emissive: 0x3a2600 });
const GOLD_D_MAT = new THREE.MeshPhongMaterial({ color: 0x8a6410, specular: 0xffe08a, shininess: 60 });

export const JACK_HOUSE = { x: -6500, z: -1990 };

function textTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function buildJackMansion(scene, rail) {
  const root = new THREE.Group(); root.name = 'jack-mansion'; scene.add(root);
  const M = (parts, mat = PART_MAT) => { const m = new THREE.Mesh(mergeParts(parts), mat); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const plain = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };

  // ============================== Jack's Station ==============================
  const p0 = rail.at(rail.jackS), td = rail.dirAt(rail.jackS);
  const TX = td.x, TZ = td.z, NX = TZ, NZ = -TX;         // t: up the line; n: toward the house
  const side = (JACK_HOUSE.x - p0[0]) * NX + (JACK_HOUSE.z - p0[2]) * NZ > 0 ? 1 : -1;
  const nx = NX * side, nz = NZ * side, RY = Math.atan2(-TZ, TX);
  const W = (u, v) => [p0[0] + TX * u + nx * v, p0[2] + TZ * u + nz * v];
  const TY = p0[1], PY = TY + 0.5;                       // platform top
  const PL = 58, EDGE = 1.75, PD = 9;                    // platform length, edge from the track middle, depth
  {
    const parts = [];
    const box = (u, v, y, w, h, d, color) => { const [x, z] = W(u, v); parts.push({ geo: BX(w, h, d), color, x, y, z, ry: RY }); };
    box(0, EDGE + PD / 2, PY - 0.9, PL, 1.8, PD, CONC);                       // the platform
    box(0, EDGE + 0.3, PY + 0.011, PL, 0.02, 0.6, RED);                       // the red edge line
    box(0, EDGE + 0.75, PY + 0.011, PL, 0.02, 0.18, WHITE);
    // the shelter: a thin white roof on red posts, a glass back
    const CL = 30, CV = EDGE + 4.6;
    box(0, CV, PY + 3.7, CL + 2, 0.22, 6.4, WHITE);
    box(0, CV, PY + 3.52, CL + 2.2, 0.16, 6.6, RED);
    for (let u = -CL / 2; u <= CL / 2 + 0.1; u += 6) for (const v of [CV - 2.4, CV + 2.4]) box(u, v, PY + 1.76, 0.22, 3.52, 0.22, RED);
    for (const u of [-9, 9]) {                                                // benches
      box(u, CV + 1.6, PY + 0.45, 3.2, 0.1, 0.6, WOOD); box(u, CV + 1.86, PY + 0.8, 3.2, 0.5, 0.08, WOOD);
      for (const du of [-1.4, 1.4]) box(u + du, CV + 1.6, PY + 0.22, 0.08, 0.44, 0.5, DARK);
    }
    for (const u of [-26, -13, 13, 26]) { box(u, EDGE + PD - 0.6, PY + 2.2, 0.14, 4.4, 0.14, DARK); box(u, EDGE + PD - 1.0, PY + 4.4, 0.3, 0.12, 1.0, DARK); }
    M(parts);
    const [gx, gz] = W(0, CV + 2.4);
    plain(BX(CL, 2.6, 0.06), GLASS_MAT, gx, PY + 1.9, gz, RY);
    const sign = textTex(1024, 160, (g, w, h) => {
      g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
      g.font = 'bold 96px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("JACK'S STATION", w / 2, h / 2 + 4);
    });
    const signMat = new THREE.MeshBasicMaterial({ map: sign });
    for (const u of [-20, 20]) {
      const [sx, sz] = W(u, EDGE + PD - 0.5);
      plain(new THREE.PlaneGeometry(8, 1.25), signMat, sx + nx * 0.04, PY + 2.9, sz + nz * 0.04, Math.atan2(nx, nz));
      plain(new THREE.PlaneGeometry(8, 1.25), signMat, sx - nx * 0.04, PY + 2.9, sz - nz * 0.04, Math.atan2(-nx, -nz));
      M([{ geo: BX(0.16, 2.3, 0.16), color: DARK, x: sx - TX * 3.6, y: PY + 1.15, z: sz - TZ * 3.6 }, { geo: BX(0.16, 2.3, 0.16), color: DARK, x: sx + TX * 3.6, y: PY + 1.15, z: sz + TZ * 3.6 }]);
    }
    const [cx, cz] = W(0, EDGE + PD / 2);
    addWalkable(cx, cz, RY, PL / 2, PD / 2, PY);
  }

  // ============================== the stair up the mountain ==============================
  const FY = 90.35;                                      // the house floor
  const GY = 90.05;                                      // paths on the level top
  const STAIR_V0 = EDGE + PD, STAIR_RUN = 50, STAIR_W = 5;
  {
    const N = 90, run = STAIR_RUN / N, rise = (GY - PY) / N, parts = [];
    for (let i = 0; i < N; i++) {
      const v = STAIR_V0 + (i + 0.5) * run, y = PY + (i + 1) * rise, [x, z] = W(0, v);
      const base = Math.min(heightAt(x, z), y) - 1.2;
      const landing = i % 30 === 29;
      parts.push({ geo: BX(STAIR_W, y - base, run + 0.02), color: landing ? WHITE : i % 2 ? CONC : CONC_D, x, y: (y + base) / 2, z, ry: RY });
      for (const s of [-1, 1]) {                         // low side walls, red on top
        const [wx, wz] = W(s * (STAIR_W / 2 + 0.2), v);
        parts.push({ geo: BX(0.4, y - base + 0.9, run + 0.02), color: WHITE, x: wx, y: (y + 0.9 + base) / 2, z: wz, ry: RY });
        parts.push({ geo: BX(0.44, 0.1, run + 0.02), color: RED, x: wx, y: y + 0.95, z: wz, ry: RY });
      }
      addWalkable(x, z, RY, STAIR_W / 2, run / 2 + 0.05, y);
    }
    M(parts);
    for (const s of [-1, 1]) { const [bx, bz] = W(s * (STAIR_W / 2 + 0.2), STAIR_V0 + STAIR_RUN / 2); addBlocker(bx, bz, RY, 0.25, STAIR_RUN / 2, GY + 1.0); }
  }
  const [topX, topZ] = W(0, STAIR_V0 + STAIR_RUN);

  // ============================== the house ==============================
  const HX = JACK_HOUSE.x, HZ = JACK_HOUSE.z;
  const X0 = HX - 25, X1 = HX + 25, ZF = HZ - 13, ZB = HZ + 13;   // ZF: the front (toward the station), ZB: the back
  const WH = 4.4, RYF = FY + WH;
  const solid = [], glow = [];
  const B = (x, y, z, w, h, d, color, list = solid) => list.push({ geo: BX(w, h, d), color, x, y, z });
  function wall(x0, z0, x1, z1, opt = {}) {
    const T = 0.3, h = opt.h || WH, horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = Math.hypot(x1 - x0, z1 - z0);
    const mx0 = (x0 + x1) / 2, mz0 = (z0 + z1) / 2, segs = [];
    let a = -len / 2;
    for (const [gc, gw] of (opt.gaps || []).slice().sort((p, q) => p[0] - q[0])) { if (gc - gw / 2 > a) segs.push([a, gc - gw / 2]); a = gc + gw / 2; }
    if (a < len / 2) segs.push([a, len / 2]);
    for (const [s0, s1] of segs) {
      const off = (s0 + s1) / 2, sl = s1 - s0, mx = horiz ? mx0 + off : mx0, mz = horiz ? mz0 : mz0 + off, gw = horiz ? sl : T, gd = horiz ? T : sl;
      if (opt.glass) {
        plain(BX(gw, h - 0.5, gd), GLASS_MAT, mx, FY + 0.25 + (h - 0.5) / 2, mz);
        B(mx, FY + 0.125, mz, gw, 0.25, gd, WHITE);                           // sill
        const n = Math.max(1, Math.round(sl / 3));
        for (let i = 0; i <= n; i++) { const o = -sl / 2 + (sl * i) / n; B(horiz ? mx + o : mx, FY + h / 2, horiz ? mz : mz + o, 0.12, h, 0.12, DARK); }
      } else B(mx, FY + h / 2, mz, gw, h, gd, opt.color != null ? opt.color : WHITE);
      addBlocker(mx, mz, 0, gw / 2 + 0.05, gd / 2 + 0.05, FY + h);
    }
    for (const [gc, gw] of opt.gaps || []) {                                   // the head over each doorway
      const mx = horiz ? mx0 + gc : mx0, mz = horiz ? mz0 : mz0 + gc;
      B(mx, FY + h - 0.5, mz, horiz ? gw : T, 1.0, horiz ? T : gw, opt.glass ? DARK : opt.color != null ? opt.color : WHITE);
    }
  }
  // ground under and around: a slab, and the front walk from the stair
  B(HX, FY - 1.5, HZ, 50.6, 3.0, 26.6, CONC);
  B(HX + 33, FY - 0.6, HZ - 3, 15.6, 1.2, 20.6, CONC);                          // the garage's slab
  addWalkable(HX, HZ, 0, 25.3, 13.3, FY);
  addWalkable(HX + 33, HZ - 3, 0, 7.8, 10.3, FY);
  {
    const z0 = topZ - 0.4, z1 = ZF - 0.2, mz = (z0 + z1) / 2, len = z1 - z0;
    B(topX, GY - 0.75, mz, 6, 1.5, len, CONC); B(topX - 2.7, GY + 0.012, mz, 0.3, 0.02, len, RED); B(topX + 2.7, GY + 0.012, mz, 0.3, 0.02, len, RED);
    addWalkable(topX, mz, 0, 3, len / 2, GY);
    for (let i = 0; i < 2; i++) { const z = z1 - 0.9 + i * 0.45; B(topX, GY + 0.1 * (i + 1) - 0.4, z, 6, 0.8, 0.5, WHITE); addWalkable(topX, z, 0, 3, 0.26, GY + 0.1 * (i + 1)); }
    // the drive from the garage round to the front walk (the minivan's road will meet it)
    const gx = HX + 33, gz0 = topZ + 6, gz1 = HZ - 13.3;
    B(gx, GY - 0.75, (gz0 + gz1) / 2, 7, 1.5, gz1 - gz0, CONC_D); addWalkable(gx, (gz0 + gz1) / 2, 0, 3.5, (gz1 - gz0) / 2, GY);
    B((topX + 3 + gx) / 2, GY - 0.75, gz0 + 3.5, gx - topX - 3 + 3.5, 1.5, 7, CONC_D); addWalkable((topX + 3 + gx) / 2, gz0 + 3.5, 0, (gx - topX - 3 + 3.5) / 2, 3.5, GY);
  }
  // outside walls: glass front and back, white ends
  wall(X0, ZF, X1, ZF, { glass: true, gaps: [[topX - HX, 4]] });
  wall(X0, ZB, X1, ZB, { glass: true, gaps: [[0, 6]] });
  wall(X0, ZF, X0, ZB); wall(X1, ZF, X1, ZB, { gaps: [[-6, 2.4]] });            // (a door through to the garage)
  // inside walls: the hall in the middle, two rooms each side
  wall(HX - 9, ZF, HX - 9, ZB, { gaps: [[-6.5, 2.6], [6.5, 2.6]] });
  wall(HX + 9, ZF, HX + 9, ZB, { gaps: [[-6.5, 2.6], [6.5, 2.6]] });
  wall(X0, HZ, HX - 9, HZ, { color: RED }); wall(HX + 9, HZ, X1, HZ, { color: RED });
  // the garage: white box, open to the front
  { const gx0 = HX + 26, gx1 = HX + 40, gz0 = HZ - 13, gz1 = HZ + 7;
    wall(gx1, gz0, gx1, gz1); wall(gx0, gz1, gx1, gz1); wall(gx0, gz0, gx0, HZ - 7.4); wall(gx0, HZ - 4.6, gx0, gz1);
    wall(gx0, gz0, gx1, gz0, { gaps: [[0, 9]], color: WHITE });
    B(HX + 33, RYF + 0.2, HZ - 3, 15.2, 0.4, 21.2, WHITE); B(HX + 33, RYF - 0.05, HZ - 3, 15.5, 0.3, 21.5, RED);
    B(HX + 25.5, FY + WH / 2, HZ - 6, 1.3, WH, 2.6, WHITE); B(HX + 25.5, RYF + 0.1, HZ - 6, 1.3, 0.3, 3.2, WHITE);   // the short link to the house
    for (let i = 0; i < 3; i++) B(HX + 33, FY + 0.012, HZ - 9 + i * 5.5, 12, 0.02, 0.25, RED);
  }
  // the roof: a wide white slab with a red edge, and a red upper band with a white stripe over the hall
  B(HX, RYF + 0.25, HZ, 56, 0.5, 31, WHITE);
  B(HX, RYF - 0.1, HZ, 56.4, 0.3, 31.4, RED);
  B(HX, RYF + 1.5, HZ, 20, 2.0, 22, RED); B(HX, RYF + 1.5, HZ, 20.1, 0.5, 22.1, WHITE); B(HX, RYF + 2.6, HZ, 22, 0.25, 24, WHITE);
  B(HX, RYF + 2.9, HZ - 4, 1.2, 0.5, 14, RED);                                  // a fin on top
  for (const x of [X0 - 2, X1 + 2]) for (const z of [ZF - 1.6, ZB + 1.6]) B(x, FY + WH / 2 - 0.3, z, 0.35, WH + 0.6, 0.35, RED);
  // floors
  B(HX, FY + 0.012, HZ, 17.6, 0.02, 25.6, 0xe9e6df);                            // hall: pale stone
  B(HX, FY + 0.02, HZ, 6, 0.02, 25.6, RED); B(HX, FY + 0.028, HZ, 1.2, 0.02, 25.6, WHITE);   // the red runner, a white line down it
  B(HX - 17, FY + 0.012, HZ - 6.5, 15.6, 0.02, 12.6, 0x3f6b4a);                 // train room: green
  B(HX - 17, FY + 0.012, HZ + 6.5, 15.6, 0.02, 12.6, 0x2a2d33);                 // work room: dark
  B(HX + 17, FY + 0.012, HZ - 6.5, 15.6, 0.02, 12.6, 0x31343b);                 // game room
  B(HX + 17, FY + 0.012, HZ + 6.5, 15.6, 0.02, 12.6, WOOD);                     // bedroom: wood
  // an evenly lit ceiling (the roof's own underside is in shadow and reads as dark red)
  B(HX, RYF - 0.3, HZ, 49.7, 0.06, 25.7, 0xd6d4ce, glow); B(HX + 33, RYF - 0.3, HZ - 3, 13.7, 0.06, 19.7, 0xd6d4ce, glow);
  // ceiling lights
  for (let x = -20; x <= 20; x += 8) for (const z of [-6.5, 6.5]) B(HX + x, RYF - 0.36, HZ + z, 2.4, 0.06, 0.5, 0xfffbea, glow);

  // ---- the hall ----
  for (const s of [-1, 1]) {
    B(HX + s * 6.3, FY + 0.45, HZ + 3, 1.6, 0.5, 6, WHITE); B(HX + s * 7.0, FY + 0.95, HZ + 3, 0.4, 0.9, 6, RED);
    addBlocker(HX + s * 6.5, HZ + 3, 0, 1.0, 3, FY + 1.2);
    B(HX + s * 7.6, FY + 1.1, HZ - 8, 0.8, 2.2, 0.8, DARK); B(HX + s * 7.6, FY + 2.5, HZ - 8, 1.4, 0.9, 1.4, GRASSY);   // planters
  }
  B(HX + 4.2, FY + 0.35, HZ + 3, 1.4, 0.12, 2.6, DARK);                          // low table (one side so the way through is clear)

  // ---- the train room (front left): a big model railway on a table, shelves of models ----
  const trainTable = { x: HX - 17, z: HZ - 6.5, y: FY + 1.0 };
  {
    const { x, z, y } = trainTable;
    B(x, y - 0.5, z, 10, 1.0, 7, WOOD_D); B(x, y + 0.02, z, 10.2, 0.06, 7.2, 0x4f8a52);
    addBlocker(x, z, 0, 5.1, 3.6, y + 0.4);
    B(x - 2.5, y + 0.45, z + 1.2, 2.6, 0.8, 2.0, 0x8a8f86); B(x - 2.5, y + 1.0, z + 1.2, 1.4, 0.5, 1.0, WHITE);          // a mountain with snow
    B(x + 3, y + 0.2, z - 1.8, 1.0, 0.3, 0.5, RED_D); B(x + 3, y + 0.42, z - 1.8, 1.1, 0.14, 0.6, DARK);                  // a little station
    for (let i = 0; i < 5; i++) { B(X0 + 0.5, FY + 1.0 + i * 0.55, HZ - 6.5, 0.5, 0.05, 9, WOOD);                        // shelves on the end wall
      for (let k = 0; k < 6; k++) B(X0 + 0.5, FY + 1.13 + i * 0.55, HZ - 10.3 + k * 1.5, 0.22, 0.2, 1.0, [RED, DARK, 0x2b6fd6, 0xe0aa22, 0x3d7a4a, WHITE][(i + k) % 6]); }
  }
  // ---- the work room (back left): desks, the big line map, the wall of screens (they come alive in a later part) ----
  const screens = [];
  {
    const x = HX - 17, z = HZ + 6.5;
    for (const dx of [-4, 0, 4]) { B(x + dx, FY + 0.74, z + 1.5, 3.2, 0.08, 1.3, WHITE); B(x + dx, FY + 0.37, z + 1.5, 3.0, 0.74, 0.1, DARK); B(x + dx, FY + 1.05, z + 1.9, 1.3, 0.55, 0.06, BLACK); B(x + dx, FY + 0.5, z + 0.4, 0.7, 1.0, 0.7, RED); addBlocker(x + dx, z + 1.5, 0, 1.6, 0.7, FY + 1.2); }
    // screens on the red wall (the room's front side)
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) {
      const sx = x - 5.6 + c * 2.8, sy = FY + 1.5 + r * 1.5, sz = HZ + 0.22;
      B(sx, sy, sz - 0.03, 2.6, 1.36, 0.06, BLACK);
      screens.push({ x: sx, y: sy, z: sz + 0.012 });
    }
    // the D&S line map on the end wall
    const tex = textTex(1024, 512, (g, w, h) => {
      g.fillStyle = '#10151c'; g.fillRect(0, 0, w, h);
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of DS_POINTS) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[2]); d = Math.max(d, p[2]); }
      const k = Math.min((w - 120) / (b - a), (h - 150) / (d - c)), px = (p) => w - 60 - (p[0] - a) * k, py = (p) => 95 + (p[2] - c) * k;   // (west on the left)
      g.strokeStyle = '#f6f6f2'; g.lineWidth = 5; g.beginPath(); DS_POINTS.forEach((p, i) => (i ? g.lineTo(w - px(p) + 0, py(p)) : g.moveTo(w - px(p), py(p)))); g.stroke();
      g.font = 'bold 30px Arial'; g.fillStyle = '#ff3b47'; g.fillText('DURANGO & SILVERTON — THE WHOLE LINE', 30, 46);
      g.font = 'bold 22px Arial';
      const mark = (x, z, name, col) => { const X = w - px([x, 0, z]), Y = py([x, 0, z]); g.fillStyle = col; g.beginPath(); g.arc(X, Y, 9, 0, 7); g.fill(); g.fillStyle = '#f6f6f2'; g.fillText(name, Math.min(X - 30, w - 190), Y + 36); };
      mark(-4380, -980, 'Durango', '#f6f6f2'); mark(p0[0], p0[2], "Jack's Station", '#ff3b47'); mark(-7300, -2350, 'Rockwood', '#f6f6f2');
      mark(-9925, -2382, 'Cascade', '#f6f6f2'); mark(-11700, -3180, 'Needleton', '#f6f6f2'); mark(-13400, -4100, 'Silverton', '#f6f6f2');
    });
    const m = plain(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshBasicMaterial({ map: tex }), X0 + 0.17, FY + 2.4, z, Math.PI / 2);
    m.userData.map = true;
    B(X0 + 0.14, FY + 2.4, z, 0.04, 4.7, 9.2, DARK);
  }
  // ---- the game room (front right): the arcade machine, a pool table, a racing seat ----
  const arcadePoint = { x: HX + 22.5, z: HZ - 9.5 };
  {
    const x = HX + 17, z = HZ - 6.5;
    B(arcadePoint.x + 1.3, FY + 1.0, arcadePoint.z, 0.9, 2.0, 1.0, RED); B(arcadePoint.x + 0.86, FY + 1.45, arcadePoint.z, 0.06, 0.6, 0.7, 0x102a4a, glow); B(arcadePoint.x + 0.8, FY + 0.95, arcadePoint.z, 0.4, 0.1, 0.8, DARK);
    addBlocker(arcadePoint.x + 1.3, arcadePoint.z, 0, 0.5, 0.6, FY + 2);
    B(x - 1, FY + 0.8, z, 4.4, 0.2, 2.4, 0x1f7a3a); B(x - 1, FY + 0.86, z, 4.7, 0.12, 2.7, WOOD_D); B(x - 1, FY + 0.9, z, 4.4, 0.06, 2.4, 0x23904a);
    for (const dx of [-2, 2]) for (const dz of [-1, 1]) B(x - 1 + dx, FY + 0.35, z + dz, 0.2, 0.7, 0.2, WOOD_D);
    addBlocker(x - 1, z, 0, 2.4, 1.4, FY + 1.0);
    B(x + 5, FY + 0.35, z + 4, 1.0, 0.5, 2.2, RED); B(x + 5, FY + 0.9, z + 4.9, 0.9, 1.0, 0.25, WHITE); B(x + 5, FY + 1.3, z + 2.6, 1.8, 1.0, 0.08, BLACK); B(x + 5, FY + 1.3, z + 2.65, 1.6, 0.85, 0.02, 0x16324f, glow);
    addBlocker(x + 5, z + 4, 0, 0.6, 1.2, FY + 1.0);
  }
  // ---- the bedroom (back right) ----
  {
    const x = HX + 17, z = HZ + 6.5;
    B(x + 4.5, FY + 0.3, z, 2.4, 0.6, 3.2, WHITE); B(x + 4.2, FY + 0.68, z, 1.9, 0.2, 3.0, RED); B(x + 4.2, FY + 0.8, z, 0.3, 0.06, 3.0, WHITE);
    B(x + 5.3, FY + 0.76, z, 0.6, 0.22, 2.4, OFFW); B(x + 5.75, FY + 0.9, z, 0.14, 1.8, 3.4, DARK);
    addBlocker(x + 4.6, z, 0, 1.3, 1.7, FY + 1.0);
    for (const dz of [-2.4, 2.4]) { B(x + 5.3, FY + 0.3, z + dz, 0.7, 0.6, 0.7, DARK); B(x + 5.3, FY + 0.85, z + dz, 0.25, 0.5, 0.25, 0xfff0c0, glow); }
    B(x - 3, FY + 1.2, HZ + 0.6, 6, 2.4, 0.7, WHITE); B(x - 3, FY + 1.2, HZ + 0.97, 0.06, 2.3, 0.02, DARK); addBlocker(x - 3, HZ + 0.6, 0, 3, 0.5, FY + 2.4);   // wardrobe
    B(x - 2, FY + 0.02, z + 1, 5, 0.02, 3.6, 0xf0ece4);                         // rug
  }

  // ============================== behind the house: the pool terrace ==============================
  const TZ0 = ZB + 0.3, TZ1 = ZB + 17;                                        // terrace depth
  const pool = { x: HX, z: ZB + 9, hw: 12, hd: 4.5 };
  {
    const midZ = (TZ0 + TZ1) / 2, dz = (TZ1 - TZ0) / 2;
    // deck all round the pool (the pool itself is not walkable ground: you wade in it)
    const deck = (cx, cz, hw, hd) => { B(cx, FY - 1.5, cz, hw * 2, 3.0, hd * 2, OFFW); addWalkable(cx, cz, 0, hw, hd, FY); };
    deck(HX, (TZ0 + pool.z - pool.hd) / 2, 27, (pool.z - pool.hd - TZ0) / 2);
    deck(HX, (TZ1 + pool.z + pool.hd) / 2, 27, (TZ1 - pool.z - pool.hd) / 2);
    deck(HX - (27 + pool.hw) / 2, pool.z, (27 - pool.hw) / 2, pool.hd);
    deck(HX + (27 + pool.hw) / 2, pool.z, (27 - pool.hw) / 2, pool.hd);
    // the pool: a white basin with red lane lines, a red rim, a slide, loungers
    B(pool.x, FY - 1.15, pool.z, pool.hw * 2, 0.1, pool.hd * 2, WHITE);
    for (let i = -1; i <= 1; i++) B(pool.x, FY - 1.09, pool.z + i * 2.6, pool.hw * 2 - 1, 0.02, 0.3, RED);
    B(pool.x, FY - 1.09, pool.z, 5.2, 0.022, 5.2, RED); B(pool.x, FY - 1.085, pool.z, 4.2, 0.022, 4.2, WHITE); B(pool.x, FY - 1.08, pool.z, 1.0, 0.022, 4.2, RED);   // a red-and-white square in the middle
    for (const [cx, cz, w, d] of [[0, -pool.hd, pool.hw * 2 + 0.6, 0.3], [0, pool.hd, pool.hw * 2 + 0.6, 0.3], [-pool.hw, 0, 0.3, pool.hd * 2], [pool.hw, 0, 0.3, pool.hd * 2]]) B(pool.x + cx, FY + 0.03, pool.z + cz, w, 0.08, d, RED);
    plain(BX(pool.hw * 2, 0.9, pool.hd * 2), WATER_MAT, pool.x, FY - 0.6, pool.z);
    addWalkable(pool.x, pool.z, 0, pool.hw, pool.hd, FY - 1.1);
    // the slide at the east end
    { const sx = pool.x + pool.hw + 3.2, sz = pool.z;
      B(sx + 1.2, FY + 1.5, sz, 0.9, 3.0, 0.9, WHITE); B(sx + 1.2, FY + 3.05, sz, 1.6, 0.1, 1.6, RED);
      const g = BX(4.6, 0.12, 1.1); g.rotateZ(0.56); solid.push({ geo: g, color: RED, x: sx - 0.9, y: FY + 1.75, z: sz });
      for (const s of [-0.6, 0.6]) { const r = BX(4.6, 0.3, 0.08); r.rotateZ(0.56); solid.push({ geo: r, color: WHITE, x: sx - 0.9, y: FY + 1.92, z: sz + s }); }
      addBlocker(sx + 1.2, sz, 0, 0.6, 0.6, FY + 3); }
    for (let i = 0; i < 5; i++) { const lx = HX - 10 + i * 5, lz = TZ1 - 2.2;
      B(lx, FY + 0.3, lz, 0.8, 0.12, 2.0, WHITE); B(lx, FY + 0.55, lz + 0.8, 0.8, 0.5, 0.12, i % 2 ? RED : WHITE); B(lx, FY + 0.15, lz, 0.7, 0.3, 1.6, DARK); }
    for (const s of [-1, 1]) { B(HX + s * 20, FY + 1.3, TZ1 - 2.2, 0.1, 2.6, 0.1, DARK); solid.push({ geo: CYL(0.1, 1.9, 0.6, 10), color: s > 0 ? RED : WHITE, x: HX + s * 20, y: FY + 2.7, z: TZ1 - 2.2 }); }
    // a low glass rail along the back edge, open in the middle to the golden train
    for (const s of [-1, 1]) { plain(BX(22, 1.0, 0.06), GLASS_MAT, HX + s * 16, FY + 0.5, TZ1); addBlocker(HX + s * 16, TZ1, 0, 11, 0.15, FY + 1.0); }
  }

  // ============================== the golden train ==============================
  // a streamlined diesel and two double-deck coaches, all in gold, on a short display track. Just to look at.
  {
    const gz = TZ1 + 13, gy = heightAt(HX, gz), by = Math.max(gy, GY) + 0.5;
    B(HX, by - 2.0, gz, 66, 4.0, 7, 0x2a2c30); B(HX, by + 0.02, gz, 66.4, 0.06, 7.4, WHITE); B(HX, by + 0.06, gz, 64, 0.04, 5, 0x55504a);
    addWalkable(HX, gz, 0, 33.2, 3.7, by + 0.05);
    for (const s of [-0.72, 0.72]) B(HX, by + 0.16, gz + s, 64, 0.14, 0.1, 0x9a9da2);
    for (let x = -31; x <= 31; x += 1.4) B(HX + x, by + 0.09, gz, 0.26, 0.08, 2.4, 0x3a2f26);
    // the real engine and coach models, every part turned to gold
    const cars = [buildCharger(), buildSuperliner(), buildSuperliner()], tot = cars.reduce((n, c) => n + (c.length || 20) + 0.8, -0.8);
    let x = tot / 2;
    for (const car of cars) {
      const L = car.length || 20;
      car.group.traverse((o) => { if (o.isMesh) { o.material = o.material && o.material.transparent ? GOLD_D_MAT : GOLD_MAT; o.castShadow = true; } });
      car.group.rotation.y = Math.PI / 2; car.group.position.set(HX + x - L / 2, by + 0.23, gz);
      root.add(car.group); x -= L + 0.8;
    }
    addBlocker(HX, gz, 0, tot / 2 + 0.5, 1.6, by + 5.5);
    for (const s of [-1, 1]) for (let x = -30; x <= 30; x += 12) { B(HX + x, by + 0.35, gz + s * 3.3, 0.5, 0.6, 0.5, DARK); B(HX + x, by + 0.7, gz + s * 3.3, 0.3, 0.12, 0.3, 0xfff0c0, glow); }
    // steps from the terrace
    B(HX, (FY + by) / 2 - 1.5, (TZ1 + gz - 3.7) / 2, 6, Math.abs(FY - by) + 3.2, gz - 3.7 - TZ1, OFFW);
    addWalkable(HX, (TZ1 + gz - 3.7) / 2, 0, 3, (gz - 3.7 - TZ1) / 2 + 0.1, Math.max(FY, by + 0.05));
  }

  // ============================== the helipad (west) ==============================
  const helipad = { x: HX - 52, z: HZ + 2, y: 0 };
  {
    const y = Math.max(heightAt(helipad.x, helipad.z), heightAt(helipad.x - 9, helipad.z), heightAt(helipad.x + 9, helipad.z), heightAt(helipad.x, helipad.z + 9), heightAt(helipad.x, helipad.z - 9)) + 0.25;
    helipad.y = y;
    solid.push({ geo: CYL(11, 11.4, 1.6, 40), color: CONC_D, x: helipad.x, y: y - 0.8, z: helipad.z });
    solid.push({ geo: CYL(10.2, 10.2, 0.04, 40), color: RED, x: helipad.x, y: y + 0.02, z: helipad.z });
    solid.push({ geo: CYL(9.4, 9.4, 0.04, 40), color: WHITE, x: helipad.x, y: y + 0.03, z: helipad.z });
    solid.push({ geo: CYL(8.6, 8.6, 0.04, 40), color: 0x3a3d42, x: helipad.x, y: y + 0.04, z: helipad.z });
    for (const s of [-1, 1]) B(helipad.x + s * 2.2, y + 0.07, helipad.z, 1.0, 0.03, 7, WHITE);
    B(helipad.x, y + 0.07, helipad.z, 4.4, 0.03, 1.0, WHITE);
    addWalkable(helipad.x, helipad.z, 0, 8, 8, y + 0.05); addWalkable(helipad.x, helipad.z, Math.PI / 4, 8, 8, y + 0.05);
    const px0 = helipad.x + 10, px1 = X0 - 0.3;                                 // a path to the house's end
    B((px0 + px1) / 2, GY - 0.75, helipad.z, px1 - px0, 1.5, 3, CONC); addWalkable((px0 + px1) / 2, helipad.z, 0, (px1 - px0) / 2 + 0.6, 1.5, GY);
  }

  // ============================== the treehouse (east, behind the garage) ==============================
  const treehouse = { x: HX + 50, z: HZ + 22 };
  {
    const { x, z } = treehouse, y = heightAt(x, z), top = y + 6;
    solid.push({ geo: CYL(0.9, 1.3, 7.5, 10), color: 0x6a4a2e, x, y: y + 3.6, z });
    for (const [dx, dz, r] of [[0, 0, 5.2], [3, 1.5, 3.4], [-2.6, 2.2, 3.6], [0.5, -3, 3.3]]) solid.push({ geo: new THREE.IcosahedronGeometry(r, 1), color: dx ? 0x3f7a3a : 0x4a8a44, x: x + dx, y: top + 5.5 + (dx ? -0.8 : 0.6), z: z + dz });
    B(x, top - 0.15, z, 7, 0.3, 7, WOOD); addWalkable(x, z, 0, 3.5, 3.5, top);
    B(x + 0.8, top + 1.3, z + 0.8, 4.4, 2.6, 4.4, WOOD_D); B(x + 0.8, top + 2.75, z + 0.8, 5.2, 0.3, 5.2, RED); B(x + 0.8, top + 3.0, z + 0.8, 3.6, 0.25, 3.6, WHITE);
    B(x - 1.42, top + 1.0, z + 0.4, 0.05, 1.9, 1.1, DARK); B(x + 0.8, top + 1.6, z - 1.42, 1.4, 1.0, 0.05, 0xbfe6f4);
    addBlocker(x + 0.8, z + 0.8, 0, 2.2, 2.2, top + 3);
    for (const [a, b, w, d] of [[0, -3.4, 7, 0.1], [-3.4, 1.2, 0.1, 4.6], [3.4, 0, 0.1, 7], [0, 3.4, 7, 0.1]]) { B(x + a, top + 0.55, z + b, w, 0.08, d, RED); addBlocker(x + a, z + b, 0, w / 2 + 0.05, d / 2 + 0.05, top + 1); }
    // the stair up: from the west, along the south edge
    const N = 17, run = 0.55, rise = 6 / N;
    for (let i = 0; i < N; i++) { const sx = x - 3.5 - (N - i - 0.5) * run, sy = y + (i + 1) * rise; B(sx, sy - 0.1, z - 2.2, run + 0.02, 0.2, 2.0, WOOD); addWalkable(sx, z - 2.2, 0, run / 2 + 0.05, 1.0, sy); }
    B(x - 3.5 - N * run / 2, y + 3, z - 3.25, N * run, 0.1, 0.1, WOOD_D);
  }

  M(solid);
  const gm = new THREE.Mesh(mergeParts(glow), new THREE.MeshBasicMaterial({ vertexColors: true })); root.add(gm);

  // the far-off look: hide the lot when nobody is near
  function update(dt, px, pz) {
    const near = (px - HX) * (px - HX) + (pz - (HZ - 30)) * (pz - (HZ - 30)) < 1500 * 1500;
    if (root.visible !== near) root.visible = near;
  }

  return {
    root, update, arcadePoint, screens, trainTable, helipad, treehouse, pool,
    floorY: FY, groundY: GY,
    station: { x: p0[0] + nx * (EDGE + 3), z: p0[2] + nz * (EDGE + 3), y: PY },
    door: { x: topX, z: ZF - 2, y: GY },
    garage: { x: HX + 33, z: HZ - 3, y: FY },
  };
}
