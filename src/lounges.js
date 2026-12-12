// lounges.js — the airport's exclusive lounges and the train playground, built into every big terminal (terminal.js).
//
// In the terminal's own frame (metres; +x toward the landside, z along the building; terminal.js has the layout):
//   LOUNGE LEVEL  a mezzanine 5.2 m above the airside concourse, along the security wall (x SX-16..SX, z -168..-92).
//                 A grand stair comes up from the concourse at its north end onto an open gallery with a glass
//                 balustrade; off the gallery are a reception and three glass-walled lounges:
//                   · the SKY LOUNGE, sponsored by a grand prix team, for travellers with 2,500 coins;
//                   · the PADDOCK CLUB of the airport's own team (its show car inside), for 25,000 coins;
//                   · the TEN-HOUR CLUB, for the Ten-Hour Railroader badge (10 hours played).
//                 The promo code BONO or the All-Lounge Pass (loungepass.js; sold at the reception desk) opens all three.
//                 Each has a bar (free drinks), a cabinet of free team merchandise, armchairs, a race on the big screen.
//                 The doors slide open for you once you have shown you may go in; from inside they always open.
//   PLAYGROUND    on the concourse floor south of it (x AX+22..SX, z -234..-174), fenced: a spiral tube slide down from
//                 the lounge gallery, a walk-through tunnel in a little rocky mountain, a painted track on the soft floor,
//                 and a real narrow-gauge steam engine, tender and wooden coach on display that you walk through.
// All the static parts are merged (one mesh, one glass, one lights); signs, people, doors and the moving bits are in `detail`.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { CHAR_MAT } from './gfx/human.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildWoodCoach } from './woodcoach.js';
import { buildK28, buildK28Tender } from './steamer.js';
import { INTERIOR_MAT } from './gfx/materials.js';
import { TEAMS, T_RACING, DRIVERS } from './cotarace.js';
import { LOUNGE_DRINKS, LOUNGE_ITEMS, teamSlug } from './loungeitems.js';
import { allLoungeAccess, accessWords, ALL_LOUNGE_PASS, ALL_LOUNGE_PASS_PRICE } from './loungepass.js';
import { SHOP_ITEMS } from './shop.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 18) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const LIGHT_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const CEIL_MAT = new THREE.MeshBasicMaterial({ color: 0xc9c7c0 });          // ceilings evenly lit, as in terminal.js
const fmt = (n) => n.toLocaleString('en-US');

// the team that sponsors each airport's Sky Lounge (the Paddock Club is the airport's own team: bigairports.js HUB_TEAMS)
const PARTNER = { Rosso Racing: 'Blue Team', 'T Racing': 'British Green', Papaya Racing: 'American Racing', Silver Arrow: 'Blue Pink Racing', 'Blue Bull Racing': 'Luxury American' };
const teamByName = (n) => (n === T_RACING.name ? T_RACING : TEAMS.find((t) => t.name === n)) || null;

// a parts list in its own frame (front +z, floor y = 0) baked and put down at x, y, z turned by yaw
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function placeParts(out, list, x, y, z, yaw = 0) {
  for (const p of list) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    _e.set(p.rx || 0, p.ry || 0, p.rz || 0); _q.setFromEuler(_e);
    _m.compose(_p.set(p.x || 0, p.y || 0, p.z || 0), _q, _s.set(p.sx || 1, p.sy || 1, p.sz || 1));
    g.applyMatrix4(_m);
    out.push({ geo: g, color: p.color, x, y, z, ry: yaw });
  }
}

// ---------------------------------------------------------------- furniture (real sizes; front +z, floor at 0)
export function armchair(c, leg = 0x2b2d31) {     // 0.86 wide, seat at 0.46, arms 0.62, back 0.86
  return [
    { geo: B(0.86, 0.22, 0.8), color: c, y: 0.19 },                           // base
    { geo: B(0.62, 0.14, 0.62), color: c, y: 0.39, z: 0.06 },                // seat cushion (top 0.46)
    { geo: B(0.12, 0.34, 0.8), color: c, x: -0.37, y: 0.45 }, { geo: B(0.12, 0.34, 0.8), color: c, x: 0.37, y: 0.45 },   // arms (top 0.62)
    { geo: B(0.86, 0.56, 0.16), color: c, y: 0.58, z: -0.32, rx: -0.12 },     // back
    { geo: B(0.58, 0.32, 0.1), color: c, y: 0.62, z: -0.22, rx: -0.14 },      // back cushion
    ...[[-0.36, -0.33], [0.36, -0.33], [-0.36, 0.33], [0.36, 0.33]].map(([x, z]) => ({ geo: CYL(0.025, 0.02, 0.08, 10), color: leg, x, y: 0.04, z })),
  ];
}
export function sofa(c, w = 2.1) {
  const p = [{ geo: B(w, 0.22, 0.86), color: c, y: 0.19 }, { geo: B(w, 0.56, 0.16), color: c, y: 0.58, z: -0.35, rx: -0.12 }];
  for (const s of [-1, 1]) p.push({ geo: B(0.14, 0.34, 0.86), color: c, x: s * (w / 2 - 0.07), y: 0.45 });
  const n = Math.round((w - 0.28) / 0.62), cw = (w - 0.28) / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.14 + cw * (i + 0.5); p.push({ geo: B(cw - 0.02, 0.14, 0.66), color: c, x, y: 0.39, z: 0.06 }, { geo: B(cw - 0.04, 0.32, 0.1), color: c, x, y: 0.62, z: -0.25, rx: -0.14 }); }
  return p;
}
export function coffeeTable(top = 0x2b2d31, leg = 0xc9ced4) {
  return [{ geo: CYL(0.42, 0.42, 0.04, 28), color: top, y: 0.44 }, { geo: CYL(0.04, 0.04, 0.4, 12), color: leg, y: 0.22 }, { geo: CYL(0.26, 0.28, 0.03, 24), color: leg, y: 0.015 }];
}
export function stool(seat, metal = 0xc9ced4) {
  return [{ geo: CYL(0.2, 0.18, 0.08, 20), color: seat, y: 0.74 }, { geo: CYL(0.03, 0.03, 0.7, 10), color: metal, y: 0.37 }, { geo: CYL(0.2, 0.22, 0.03, 20), color: metal, y: 0.015 },
    { geo: new THREE.TorusGeometry(0.17, 0.012, 6, 20), color: metal, y: 0.3, rx: HALF }];
}
export function plant(pot = 0x8a8f96) {
  return [{ geo: CYL(0.3, 0.24, 0.6, 20), color: pot, y: 0.3 }, { geo: CYL(0.28, 0.28, 0.02, 20), color: 0x3a2a1e, y: 0.59 },
    { geo: new THREE.IcosahedronGeometry(0.5, 1), color: 0x3f7d3a, y: 1.15, sy: 1.2 }, { geo: new THREE.IcosahedronGeometry(0.34, 1), color: 0x4f8f46, x: 0.18, y: 1.55, z: 0.1 },
    { geo: CYL(0.03, 0.04, 0.6, 8), color: 0x5b4632, y: 0.85 }];
}
export function bench(w = 1.8, seat = 0xb8875a, metal = 0x4a4f57) {     // a park bench, seat 0.45 high
  const p = [];
  for (let k = 0; k < 3; k++) p.push({ geo: B(w, 0.035, 0.12), color: seat, y: 0.45, z: -0.16 + k * 0.15 });
  for (let k = 0; k < 2; k++) p.push({ geo: B(w, 0.1, 0.03), color: seat, y: 0.62 + k * 0.14, z: -0.3, rx: -0.2 });
  for (const s of [-1, 1]) { p.push({ geo: B(0.05, 0.45, 0.5), color: metal, x: s * (w / 2 - 0.15), y: 0.225 }); p.push({ geo: B(0.05, 0.5, 0.05), color: metal, x: s * (w / 2 - 0.15), y: 0.7, z: -0.3, rx: -0.2 }); }
  return p;
}

// ---------------------------------------------------------------- drawn pictures
const texCache = new Map();
export function canvasTex(key, w, h, draw) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache.set(key, t); return t;
}
const hexs = (c) => '#' + c.toString(16).padStart(6, '0');
// the race on the lounge screens: a track map with the cars on it and the timing tower down the side
export function raceTex(seed) {
  return canvasTex('race|' + seed, 1024, 576, (g, W, H) => {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0d1626'); bg.addColorStop(1, '#16253d'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // the circuit, as a closed wiggly loop
    const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; const r = 1 + 0.22 * Math.sin(a * 3 + seed) + 0.12 * Math.cos(a * 5 + seed * 2); pts.push([640 + Math.cos(a) * 250 * r, 300 + Math.sin(a) * 170 * r]); }
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const [w, c] of [[26, '#3a4658'], [16, '#59667a']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(pts[0][0] - 14, pts[0][1]); g.lineTo(pts[0][0] + 14, pts[0][1]); g.stroke();
    const order = [...TEAMS].sort((a, b) => ((a.name.length * 7 + seed * 13) % 11) - ((b.name.length * 7 + seed * 13) % 11));
    order.slice(0, 10).forEach((t, i) => { const [x, y] = pts[(i * 5 + seed * 3) % 64]; g.fillStyle = hexs(t.c[0]); g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); });
    // the timing tower
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(24, 24, 250, 528);
    g.fillStyle = '#e10600'; g.fillRect(24, 24, 250, 44); g.fillStyle = '#fff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText('LAP ' + (31 + seed) + ' / 56', 40, 46);
    order.slice(0, 10).forEach((t, i) => {
      const y = 92 + i * 46; const d = t.drivers[(seed + i) % 2];
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)'; g.fillRect(24, y - 21, 250, 42);
      g.fillStyle = '#fff'; g.font = 'bold 24px "Segoe UI", Verdana, sans-serif'; g.fillText(String(i + 1), 38, y);
      g.fillStyle = hexs(t.c[0]); g.fillRect(70, y - 14, 6, 28);
      g.fillStyle = '#fff'; g.fillText(d[1], 86, y);
      g.fillStyle = '#c9d3e3'; g.font = '22px "Segoe UI", Verdana, sans-serif'; g.fillText(i ? '+' + (i * 1.7 + (seed % 3) * 0.4).toFixed(1) : 'LEADER', 170, y);
    });
    g.fillStyle = '#e10600'; g.fillRect(W - 150, 30, 120, 40); g.fillStyle = '#fff'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText('● LIVE', W - 136, 50);
  });
}
export function plaqueTex(lines, bg, fg, accent) {
  return canvasTex('plaque|' + lines.join('|') + bg + fg, 1024, 640, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { const big = i === 0; g.fillStyle = big ? accent : fg; g.font = (big ? 'bold 64px ' : '40px ') + '"Segoe UI", Verdana, sans-serif'; g.fillText(l, W / 2, big ? 90 : 160 + (i - 1) * 64); });
  });
}

// ---------------------------------------------------------------- a swept half-pipe (the slide's trough)
// path: points [x, y, z]; r: inner radius; makes the inside and the outside of a U-shaped trough, open at the top
export function trough(path, r, t, segs = 16) {
  const inner = [], outer = [], N = path.length;
  const up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3();
  const ring = (k, rad, out) => {
    const a = path[Math.max(0, k - 1)], b = path[Math.min(N - 1, k + 1)];
    T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); S.crossVectors(T, up).normalize(); U.crossVectors(S, T).normalize();
    for (let i = 0; i <= segs; i++) { const f = Math.PI * i / segs; const c = Math.cos(f), s = Math.sin(f); out.push(path[k][0] + S.x * rad * c - U.x * rad * s * 1.0, path[k][1] + S.y * rad * c - U.y * rad * s, path[k][2] + S.z * rad * c - U.z * rad * s); }
  };
  const build = (rad, flip) => {
    const pos = []; for (let k = 0; k < N; k++) ring(k, rad, pos);
    const idx = [];
    for (let k = 0; k < N - 1; k++) for (let i = 0; i < segs; i++) { const a = k * (segs + 1) + i, b = a + 1, c = a + segs + 1, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return { inside: build(r, true), outside: build(r + t, false) };
}

// ================================================================ the lounge level and the playground
// o: { group, detail, AX, SX, FLOOR, city, team, sign, personParts, mergeColored, blockers, interiors, spots }
export function buildLounges(o) {
  const { group, detail, AX, SX, FLOOR, sign, personParts, mergeColored, blockers, interiors, spots } = o;
  const parts = [], glass = [], lights = [], ceil = [], avoid = [], folk = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const pane = (w, h, d, x, y, z) => glass.push({ geo: B(w, h, d), color: 0xffffff, x, y, z });
  const lamp = (w, h, d, color, x, y, z) => lights.push({ geo: B(w, h, d), color, x, y, z });
  // a solid thing: x0..x1, z0..z1, from bot to top (both terminal-local heights; bot null = down to the ground)
  const solid = (x0, x1, z0, z1, top, bot = null) => { const b = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, top }; if (bot != null) b.bot = bot; blockers.push(b); return b; };
  const floorZone = (x0, x1, z0, z1, floorY, ceilY) => interiors.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, floorY, ceilY });
  const person = (x, y, z, yaw, look, pose = 'stand', scale = 1) => {
    const g = mergeParts(personParts(look, pose));
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(scale, scale, scale)));
    folk.push(g);
  };
  const LOOK = (i) => ({ shirt: [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe0e0e0, 0x1d2738, 0xff6fb5][i % 8], pants: [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a][i % 4],
    skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][(i * 3) % 4], hair: [0x2b1d14, 0x5a3a22, 0xd9b26a, 0x111111][(i * 5) % 4], long: i % 3 === 1 });
  const STAFF = { shirt: 0x1d2738, pants: 0x1d2738, skin: 0xc68a5a, hair: 0x111111 };

  // ---------------------------------------------------------------- the lounge level
  const LY = FLOOR + 5.2, SLAB = 0.45, CH = 3.6;               // its floor, the slab under it, the rooms' height
  const X0 = SX - 16, X1 = SX - 0.3, GX = X0 + 3.5;            // deck edge, the security wall side, the line of the lounge fronts
  const ZN = -92, ZS = -168, ZL = ZS - 1.8;                    // north and south ends; the slide's landing reaches ZL
  const WHITE = 0xf1f0ec, STEEL = 0x4a4f57, CHROME = 0xc9ced4, WOOD = 0xb8875a, STONE = 0xd8d4cc;
  // the slab, its white edge, the ceiling under it with downlights, a strip of light along the edge
  box(X1 - X0, SLAB, ZN - ZS, 0xdedbd4, (X0 + X1) / 2, LY - SLAB / 2, (ZN + ZS) / 2);
  box(GX - X0, SLAB, ZS - ZL, 0xdedbd4, (X0 + GX) / 2, LY - SLAB / 2, (ZS + ZL) / 2);
  box(0.12, 0.7, ZN - ZL, WHITE, X0 - 0.06, LY - 0.3, (ZN + ZL) / 2);                      // fascia on the open side
  box(GX - X0, 0.7, 0.12, WHITE, (X0 + GX) / 2, LY - 0.3, ZL - 0.06);
  lamp(0.06, 0.05, ZN - ZL - 0.4, 0xfff4dc, X0 - 0.12, LY - 0.62, (ZN + ZL) / 2);
  for (let z = ZS + 3; z < ZN - 1; z += 4) for (let x = X0 + 2; x < X1 - 1; x += 4) lights.push({ geo: CYL(0.18, 0.18, 0.02, 16), color: 0xfff4dc, x, y: LY - SLAB - 0.02, z });
  ceil.push({ geo: B(X1 - X0 - 0.1, 0.01, ZN - ZS - 0.1), color: 0xffffff, x: (X0 + X1) / 2, y: LY - SLAB - 0.006, z: (ZN + ZS) / 2 }, { geo: B(GX - X0 - 0.1, 0.01, ZS - ZL - 0.1), color: 0xffffff, x: (X0 + GX) / 2, y: LY - SLAB - 0.006, z: (ZS + ZL) / 2 });
  box(X1 - X0, 0.02, ZN - ZS, 0xb39672, (X0 + X1) / 2, LY + 0.01, (ZN + ZS) / 2);               // oak floor up there
  box(GX - X0, 0.02, ZS - ZL, 0xb39672, (X0 + GX) / 2, LY + 0.01, (ZS + ZL) / 2);
  floorZone(X0, X1, ZS, ZN, LY, LY + CH + 0.4);
  floorZone(X0, GX, ZL, ZS + 0.01, LY, LY + CH + 0.4);
  // columns: round steel, one row on the open side, one by the security wall
  for (const z of [-98, -110, -122, -134, -146, -158, -167]) for (const x of [X0 + 0.5, X1 - 0.45]) {
    P(CYL(0.24, 0.24, LY - SLAB - FLOOR, 20), WHITE, x, (LY - SLAB + FLOOR) / 2, z); P(CYL(0.34, 0.34, 0.12, 20), 0xcfccc5, x, FLOOR + 0.06, z);
    solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3, LY - SLAB); avoid.push([x - 0.45, x + 0.45, z - 0.45, z + 0.45]);
  }
  // the glass balustrade round the open edges (1.1 m, a steel handrail on top)
  const rail = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    glass.push({ geo: B(0.025, 1.0, L), color: 0xffffff, x: cx, y: LY + 0.55, z: cz, ry });
    P(B(0.07, 0.05, L), CHROME, cx, LY + 1.1, cz, ry); P(B(0.05, 0.06, L), STEEL, cx, LY + 0.04, cz, ry);
    for (let k = 0; k <= Math.floor(L / 1.5); k++) { const t = k / Math.max(1, Math.floor(L / 1.5)); P(B(0.05, 1.08, 0.05), STEEL, x0 + (x1 - x0) * t, LY + 0.54, z0 + (z1 - z0) * t); }
    const hw = Math.abs(x1 - x0) / 2 + 0.06, hl = Math.abs(z1 - z0) / 2 + 0.06;
    blockers.push({ x: cx, z: cz, hw, hl, top: LY + 1.15, bot: LY - 0.3 });
  };
  const SLIDE_X = X0 + 1.75;                     // the slide starts in the middle of the gallery's end
  rail(X0 + 0.04, ZN, X0 + 0.04, ZL + 0.04);      // the long open side (the stair joins it at the north end, off the edge)
  rail(X0 + 0.04, ZL + 0.04, SLIDE_X - 0.55, ZL + 0.04); rail(SLIDE_X + 0.55, ZL + 0.04, GX, ZL + 0.04);
  rail(GX, ZN - 0.04, X1, ZN - 0.04);             // the reception's open north edge

  // ---- the grand stair: 30 risers of 17 cm and treads of 32 cm, from the concourse up to the north end of the gallery ----
  const NST = 30, RISE = (LY - FLOOR) / NST, TREAD = 0.32, SZ0 = ZN + NST * TREAD;   // SZ0 = the foot of the stair
  for (let k = 0; k < NST; k++) {
    const top = FLOOR + (k + 1) * RISE, z1 = SZ0 - k * TREAD, z0 = z1 - TREAD;
    box(GX - X0 - 0.1, top - FLOOR, TREAD, STONE, (X0 + GX) / 2, (top + FLOOR) / 2, (z0 + z1) / 2);
    box(GX - X0 - 0.12, 0.02, 0.05, 0x5b6470, (X0 + GX) / 2, top + 0.005, z1 - 0.03);          // the dark nosing
    floorZone(X0 + 0.06, GX - 0.06, z0, z1, top, top + 3);
  }
  {
    const slope = (LY - FLOOR) / (SZ0 - ZN), L = Math.hypot(SZ0 - ZN, LY - FLOOR), mid = (SZ0 + ZN) / 2, ym = (LY + FLOOR) / 2, rx = Math.atan(slope);
    for (const x of [X0 + 0.02, GX - 0.02]) {
      P(B(0.1, 0.42, L), WHITE, x, ym + 0.02, mid, 0, rx);                                         // the stringer
      glass.push({ geo: B(0.025, 0.95, L), color: 0xffffff, x, y: ym + 0.65, z: mid, rx });         // the glass
      P(B(0.07, 0.05, L + 0.3), CHROME, x, ym + 1.12, mid, 0, rx);                                  // the handrail
      solid(x - 0.12, x + 0.12, ZN, SZ0, LY + 1.1);
    }
    box(GX - X0, 0.04, 1.2, 0x5b6470, (X0 + GX) / 2, FLOOR + 0.02, SZ0 + 0.7);                     // a mat at the foot
    solid(X0, GX, ZN - 0.25, ZN + 0.05, FLOOR + 3.0);                                              // the back of the stair, under the deck
    avoid.push([X0 - 0.4, GX + 0.4, ZN - 0.4, SZ0 + 0.3]);
  }
  sign(group, 'LOUNGES  ·  SLIDE  ↑', '#1d2738', '#f2c12e', 3.4, 0.6, (X0 + GX) / 2, FLOOR + 3.0, SZ0 + 0.35, 0, { lit: true });
  box(0.1, 3.3, 0.1, STEEL, X0 + 0.25, FLOOR + 1.65, SZ0 + 0.3); box(0.1, 3.3, 0.1, STEEL, GX - 0.25, FLOOR + 1.65, SZ0 + 0.3);
  sign(group, 'LOUNGE LEVEL', '#1d2738', '#ffffff', 5, 0.7, X0 - 0.14, LY - 0.3, -96, -HALF, { lit: true, sub: 'Sky Lounge · Paddock Club · Ten-Hour Club · Slide' });

  // ---- the lounges ----
  const team = teamByName(o.team && o.team.name) || { ...TEAMS[1] };
  const partner = teamByName(PARTNER[team.name] || 'Blue Team');
  const LOUNGES = [
    { id: 'sky', z0: -122, z1: -100, name: `${partner.name.toUpperCase()} SKY LOUNGE`, sub: 'Lounge pass: 2,500 coins', coins: 2500, team: partner,
      carpet: 0x3d4a5c, wall: 0xb8875a, chair: partner.c[0] === 0xf2f2f2 ? 0x2b2d31 : partner.c[0], chair2: 0x9aa1aa, merch: ['cap_' + teamSlug(partner.name), 'minicar_' + teamSlug(partner.name)] },
    { id: 'paddock', z0: -146, z1: -122, name: `${team.name.toUpperCase()} PADDOCK CLUB`, sub: 'Lounge pass: 25,000 coins', coins: 25000, team, showCar: true,
      carpet: 0x2b2d31, wall: 0x3a3d42, chair: team.c[0], chair2: 0x1d1e22, merch: ['cap_' + teamSlug(team.name), 'minicar_' + teamSlug(team.name)] },
    { id: 'tenhour', z0: -168, z1: -146, name: 'TEN-HOUR CLUB', sub: 'Ten-Hour Railroader badge only', badge: 'play-10h', team: T_RACING,
      carpet: 0x1f3b2c, wall: 0x5a3a24, chair: 0x7a4428, chair2: 0x5a301c, merch: ['helmet_16', 'cap_' + teamSlug(T_RACING.name)], layout: true },
  ];
  const doors = [];
  // the reception between the stair and the first lounge (z -100..-92): open to the gallery
  {
    const z0 = -100, z1 = ZN;
    box(X1 - GX, 0.015, z1 - z0, 0x6b5a48, (GX + X1) / 2, LY + 0.028, (z0 + z1) / 2);                  // a rug
    // the desk, facing the gallery
    const dx = GX + 5.2, dz = -96.2;
    box(0.9, 1.08, 3.6, 0xe8e6e1, dx, LY + 0.54, dz); box(0.95, 0.05, 3.65, 0x2b2f36, dx, LY + 1.1, dz); box(0.06, 0.5, 3.4, WOOD, dx - 0.47, LY + 0.5, dz);
    box(0.06, 0.32, 0.5, 0x10161c, dx + 0.1, LY + 1.32, dz - 0.8);
    solid(dx - 0.5, dx + 0.5, dz - 1.85, dz + 1.85, LY + 1.1, LY - 0.3);
    person(dx + 0.75, LY, dz + 0.4, -HALF, { ...STAFF, shirt: 0x1f4d7a, skin: 0xe0b184, hair: 0x5a3a22, long: true });
    spots.amenities.push({ x: dx - 1.2, z: dz, y: LY, r: 1.8, kind: 'loungepass', label: `🎫 Press E — the All-Lounge Pass (${fmt(ALL_LOUNGE_PASS_PRICE)} coins): every lounge, every airport`, use: (ctx) => sellPass(ctx) });
    // the board of lounges on the back wall
    const tex = plaqueTex(['THE LOUNGES', `${partner.name} Sky Lounge  ·  2,500 coins`, `${team.name} Paddock Club  ·  25,000 coins`, 'Ten-Hour Club  ·  Ten-Hour Railroader badge', 'A promo code or an All-Lounge Pass opens all three'], '#13233f', '#e8eef7', '#f2c12e');
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.0), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); bm.position.set(X1 - 0.12, LY + 2.0, -96); bm.rotation.y = -HALF; detail.add(bm);
    box(0.1, 3.2, 5.0, 0x2b2f36, X1 - 0.06, LY + 2.0, -96);
    placeParts(parts, plant(), GX + 0.8, LY, -93.0); solid(GX + 0.4, GX + 1.2, -93.4, -92.6, LY + 1.6, LY - 0.3);
    placeParts(parts, sofa(0x2b2d31, 2.1), GX + 2.4, LY, -99.3, 0); solid(GX + 1.3, GX + 3.5, -99.8, -98.8, LY + 0.9, LY - 0.3);
  }
  for (const L of LOUNGES) furnish(L);
  // the walls between the rooms (and the reception's south side is the first lounge's wall)
  for (const z of [-100, -122, -146, ZS]) {
    box(X1 - GX, CH, 0.2, 0xe8e6e1, (GX + X1) / 2, LY + CH / 2, z);
    solid(GX, X1, z - 0.15, z + 0.15, LY + CH, LY - 0.3);
  }
  // the rooms' ceiling and the roof over them
  box(X1 - GX, 0.3, -100 - ZS, 0xe9e7e2, (GX + X1) / 2, LY + CH + 0.15, (-100 + ZS) / 2);
  ceil.push({ geo: B(X1 - GX - 0.1, 0.01, -100 - ZS - 0.1), color: 0xffffff, x: (GX + X1) / 2, y: LY + CH - 0.004, z: (-100 + ZS) / 2 });
  box(X1 - GX + 0.3, 0.6, -100 - ZS + 0.3, 0xdedbd4, (GX + X1) / 2, LY + CH + 0.6, (-100 + ZS) / 2);
  // the back wall: glass over the check-in hall, with a frosted band
  for (let z = ZS; z < -100 - 0.01; z += 1.5) { const z1 = Math.min(-100, z + 1.5); pane(0.03, CH, z1 - z, X1, LY + CH / 2, (z + z1) / 2); box(0.08, CH, 0.08, STEEL, X1, LY + CH / 2, z); }
  box(0.035, 0.5, -100 - ZS, 0xeef2f4, X1 - 0.02, LY + 1.25, (-100 + ZS) / 2);
  solid(X1 - 0.1, X1 + 0.25, ZS, -92, LY + CH, LY - 0.3);
  // the reception's back wall (solid, it carries the board)
  box(0.15, CH, 8, 0xe8e6e1, X1 + 0.02, LY + CH / 2, -96);

  // one lounge: its glass front with a sliding door onto the gallery, a feature wall, the bar, the merchandise, the seats
  function furnish(L) {
    const z0 = L.z0, z1 = L.z1, zc = (z0 + z1) / 2, len = z1 - z0, doorZ = z1 - 3.2;
    const U = (u) => GX + u;                          // across the room, from the gallery front (u = 0) to the back (u = 12.2)
    box(X1 - GX, 0.015, len - 0.2, L.carpet, (GX + X1) / 2, LY + 0.028, zc);
    // ceiling light panels and downlights
    for (let z = z0 + 2.5; z < z1 - 1; z += 4) { lamp(1.2, 0.02, 1.2, 0xfff4dc, U(3.2), LY + CH - 0.01, z); lamp(1.2, 0.02, 1.2, 0xfff4dc, U(8.4), LY + CH - 0.01, z); }
    // the glass front on the gallery: mullions every 1.5 m, a frosted band, a gap for the door (2 m)
    for (let z = z0; z < z1 - 0.01; z += 1.5) {
      const za = z, zb = Math.min(z1, z + 1.5);
      const cut0 = doorZ - 1.0, cut1 = doorZ + 1.0;
      if (zb <= cut0 || za >= cut1) { pane(0.03, CH, zb - za, GX, LY + CH / 2, (za + zb) / 2); box(0.035, 0.32, zb - za, 0xeef2f4, GX - 0.02, LY + 1.3, (za + zb) / 2); }
      else { if (za < cut0) pane(0.03, CH, cut0 - za, GX, LY + CH / 2, (za + cut0) / 2); if (zb > cut1) pane(0.03, CH, zb - cut1, GX, LY + CH / 2, (cut1 + zb) / 2); }
      box(0.08, CH, 0.08, STEEL, GX, LY + CH / 2, z);
    }
    pane(0.03, CH - 2.4, 2.0, GX, LY + 2.4 + (CH - 2.4) / 2, doorZ);                                  // glass over the door
    box(0.12, 0.1, 2.1, STEEL, GX, LY + 2.4, doorZ); for (const s of [-1, 1]) box(0.12, 2.4, 0.1, STEEL, GX, LY + 1.2, doorZ + s * 1.03);
    box(0.24, 0.9, len, L.team.c[0] === 0xf4f4f4 ? 0x1d1e22 : 0x1d2738, GX - 0.12, LY + CH + 0.1, zc);                       // the fascia that carries the name
    sign(group, L.name, '#1d2738', '#f2c12e', Math.min(len - 2, 13), 0.7, GX - 0.25, LY + CH + 0.1, zc, -HALF, { lit: true });
    sign(group, L.sub, '#10161c', '#ffffff', 1.9, 0.42, GX - 0.07, LY + 1.75, doorZ - 1.7, -HALF, { lit: true });
    solid(GX - 0.1, GX + 0.1, z0, doorZ - 1.3, LY + CH, LY - 0.3);                                     // (stopping 0.3 m short of the door's
    solid(GX - 0.1, GX + 0.1, doorZ + 1.3, z1, LY + CH, LY - 0.3);                                     //  edges: you are narrower than 0.55 m)
    const doorBlock = solid(GX - 0.12, GX + 0.12, doorZ - 1.3, doorZ + 1.3, LY + 2.4, LY - 0.3);
    // the two sliding glass leaves
    const leaves = [-1, 1].map((s) => {
      const g = new THREE.Group();
      const f = []; for (const [w, h, d, y, z] of [[0.05, 2.36, 0.05, 1.18, -0.475], [0.05, 2.36, 0.05, 1.18, 0.475], [0.05, 0.06, 1.0, 2.33, 0], [0.05, 0.1, 1.0, 0.05, 0]]) f.push({ geo: B(w, h, d), color: 0x6b7280, y, z });
      f.push({ geo: B(0.04, 0.6, 0.03), color: CHROME, x: -0.05, y: 1.1, z: -s * 0.4 });
      g.add(new THREE.Mesh(mergeParts(f), PART_MAT)); const gl = new THREE.Mesh(B(0.02, 2.24, 0.92), GLASS_MAT); gl.position.y = 1.18; gl.renderOrder = 2; g.add(gl);
      g.position.set(GX, LY, doorZ + s * 0.5); detail.add(g); return { g, s };
    });
    const room = { x0: GX, x1: X1, z0, z1 };
    doors.push({ L, z: doorZ, leaves, block: doorBlock, room, open: 0, pass: false });
    spots.amenities.push({ x: GX - 1.3, z: doorZ, y: LY, r: 1.9, kind: 'lounge', label: `🛋️ Press E — ${L.badge ? 'show your Ten-Hour Railroader badge' : 'show your coins'} (or promo / All-Lounge Pass) at the ${L.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}`,
      use: (ctx) => tryDoor(L.id, ctx) });

    // the bar: a counter across the back half, the back bar against the glass, stools in front, the bartender
    const barZ = z0 + len * 0.62, bU = 9.4;
    box(0.75, 1.02, 5.4, L.wall, U(bU), LY + 0.51, barZ); box(0.86, 0.05, 5.5, 0x1d1e22, U(bU), LY + 1.05, barZ);
    lamp(0.04, 0.04, 5.3, 0xffd9a0, U(bU) - 0.4, LY + 0.12, barZ);
    box(0.5, 1.0, 5.6, 0x2b2d31, U(11.6), LY + 0.5, barZ); box(0.55, 0.04, 5.6, 0xc9ced4, U(11.6), LY + 1.02, barZ);
    for (let k = 0; k < 12; k++) { const bz = barZ - 2.5 + k * 0.45; P(CYL(0.045, 0.05, 0.3, 14), [0xf6e58d, 0xf39c12, 0xc0392b, 0x2e7d46, 0x5b3a24, 0xff6fb5][k % 6], U(11.6), LY + 1.19, bz); P(CYL(0.02, 0.02, 0.07, 8), 0xeeeeee, U(11.6), LY + 1.38, bz); }
    box(0.6, 1.9, 0.7, 0xdfe3e7, U(11.55), LY + 0.95, barZ - 3.3); lamp(0.03, 1.5, 0.55, 0xd8f4ff, U(11.24), LY + 1.0, barZ - 3.3);         // the fridge of juices
    box(0.5, 0.45, 0.4, 0x2b2f36, U(11.6), LY + 1.27, barZ + 2.2); box(0.08, 0.1, 0.1, CHROME, U(11.3), LY + 1.2, barZ + 2.2);               // the coffee machine
    solid(U(bU) - 0.4, U(bU) + 0.4, barZ - 2.75, barZ + 2.75, LY + 1.08, LY - 0.3); solid(U(11.3), X1, barZ - 3.7, barZ + 2.9, LY + 1.95, LY - 0.3);
    for (let k = 0; k < 6; k++) placeParts(parts, stool(L.chair), U(bU) - 0.85, LY, barZ - 2.2 + k * 0.88);
    solid(U(bU) - 1.08, U(bU) - 0.62, barZ - 2.45, barZ + 2.45, LY + 0.8, LY - 0.3);
    person(U(10.55), LY, barZ - 0.6, -HALF, { ...STAFF, shirt: 0xf4f4f4, pants: 0x1d1e22 });
    spots.amenities.push({ x: U(bU) - 1.5, z: barZ, y: LY, r: 2.2, kind: 'loungebar', label: '🥤 Press E — the bar: a free drink (lemonade, hot chocolate, juice, cola, milkshake)', use: (ctx) => bar(ctx) });

    // the merchandise: a lit glass cabinet on the south wall with caps, model cars and a helmet; a team flag above
    const mU = 6.2, mZ = z0 + 0.55;
    box(3.4, 0.9, 0.6, 0x1d1e22, U(mU), LY + 0.45, mZ); pane(3.4, 0.9, 0.6, U(mU), LY + 1.35, mZ); box(3.42, 0.04, 0.62, 0x1d1e22, U(mU), LY + 1.82, mZ);
    lamp(3.3, 0.02, 0.5, 0xffffff, U(mU), LY + 1.79, mZ);
    solid(U(mU) - 1.75, U(mU) + 1.75, mZ - 0.35, mZ + 0.35, LY + 1.85, LY - 0.3);
    for (const id of L.merch) {
      const spec = LOUNGE_ITEMS[id]; if (!spec) continue;
      const isCar = id.startsWith('minicar'), isCap = id.startsWith('cap'), xs = isCar ? [U(mU) + 0.8] : isCap ? [U(mU) - 1.2, U(mU) - 0.6] : [U(mU) + 0.2];
      for (const x of xs) { const m = spec.make(); m.position.set(x, LY + 0.92, mZ); m.rotation.y = isCar ? 0.6 : 0; if (isCap) m.scale.setScalar(1.6); detail.add(m); }
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.2), new THREE.MeshLambertMaterial({ map: canvasTex('flag|' + L.team.name, 512, 200, (g, W, H) => {
      g.fillStyle = hexs(L.team.c[0]); g.fillRect(0, 0, W, H); g.fillStyle = hexs(L.team.c[1]); g.fillRect(0, H * 0.72, W, H * 0.12);
      g.fillStyle = L.team.c[0] === 0xf4f4f4 || L.team.c[0] === 0xf2f2f2 || L.team.c[0] === 0xc8ccd0 || L.team.c[0] === 0xc4c9cf || L.team.c[0] === 0xb9bfc7 ? '#17181b' : '#ffffff';
      g.font = 'italic 900 82px "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(L.team.name.toUpperCase(), W / 2, H * 0.4);
    }) }));
    flag.position.set(U(mU), LY + 2.75, z0 + 0.12); detail.add(flag);
    spots.amenities.push({ x: U(mU), z: mZ + 1.4, y: LY, r: 1.8, kind: 'loungemerch', label: `🏁 Press E — free ${L.team.name} merchandise from the cabinet`, use: (ctx) => merch(L, ctx) });

    // the big screen with the race on, on the north wall, a sofa and two armchairs in front of it
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: raceTex(Math.abs(Math.round(z0)) % 7), toneMapped: false }));
    tv.position.set(U(5.4), LY + 1.9, z1 - 0.2); tv.rotation.y = Math.PI; detail.add(tv);
    box(3.32, 1.92, 0.08, 0x10161c, U(5.4), LY + 1.9, z1 - 0.14);
    box(3.0, 0.45, 0.45, L.wall, U(5.4), LY + 0.225, z1 - 0.35); solid(U(3.9), U(6.9), z1 - 0.6, z1, LY + 0.5, LY - 0.3);
    placeParts(parts, sofa(L.chair, 2.2), U(5.4), LY, z1 - 3.6, Math.PI); solid(U(4.25), U(6.55), z1 - 4.1, z1 - 3.1, LY + 0.9, LY - 0.3);
    placeParts(parts, coffeeTable(), U(5.4), LY, z1 - 2.5); solid(U(5.0), U(5.8), z1 - 2.9, z1 - 2.1, LY + 0.5, LY - 0.3);
    // pairs of armchairs with a table between them along the glass front (you look out over the concourse)
    const pairs = [];
    for (let z = z0 + 3.0; z < z1 - 5.0; z += 4.2) pairs.push(z);
    pairs.forEach((pz, i) => {
      placeParts(parts, armchair(i % 2 ? L.chair2 : L.chair), U(1.9), LY, pz - 1.0, 0);
      placeParts(parts, armchair(i % 2 ? L.chair2 : L.chair), U(1.9), LY, pz + 1.0, Math.PI);
      placeParts(parts, coffeeTable(), U(1.9), LY, pz);
      solid(U(1.4), U(2.4), pz - 1.45, pz + 1.45, LY + 0.9, LY - 0.3);
      if (i % 2 === 0) person(U(1.9), LY, pz - 1.02, 0, LOOK(i * 3 + z0 | 0), 'sit');                        // a traveller in the chair, sat right in it
      if (i === 1) person(U(1.9), LY, pz + 1.02, Math.PI, LOOK(i * 5 + 2), 'sit');
      P(CYL(0.04, 0.035, 0.12, 12), 0xdfe8ec, U(1.95), LY + 0.52, pz + 0.12); P(CYL(0.034, 0.03, 0.08, 12), [0xf6e58d, 0x5b3a24, 0xf39c12][i % 3], U(1.95), LY + 0.5, pz + 0.12);   // a drink on the table
    });
    placeParts(parts, plant(), U(0.7), LY, z0 + 0.9); placeParts(parts, plant(), U(0.7), LY, z1 - 0.9);
    solid(U(0.3), U(1.1), z0 + 0.5, z0 + 1.3, LY + 1.6, LY - 0.3); solid(U(0.3), U(1.1), z1 - 1.3, z1 - 0.5, LY + 1.6, LY - 0.3);

    // the middle of the room: the team's show car (Paddock Club), a model railway (Ten-Hour Club), or more seats
    const mz = z0 + len * 0.36;
    if (L.showCar) {
      P(CYL(1.6, 1.7, 0.2, 40), 0x1d1e22, U(5.6), LY + 0.1, mz, 0, 0, 0); P(B(2.6, 0.04, 6.4), L.team.c[0], U(5.6), LY + 0.22, mz);
      P(B(2.4, 0.18, 6.2), 0x2b2d31, U(5.6), LY + 0.11, mz);
      const car = buildF1Car({ base: L.team.c[0], accent: L.team.c[1], style: L.team.style, helmet: L.team.helmet, number: o.team.number || 16, wheels: 0xe8322b });
      car.position.set(U(5.6), LY + 0.24, mz); detail.add(car);
      for (const s of [-1, 1]) for (const e of [-1, 1]) { P(CYL(0.04, 0.04, 0.9, 10), CHROME, U(5.6) + s * 1.6, LY + 0.45, mz + e * 3.4); P(CYL(0.15, 0.15, 0.03, 16), CHROME, U(5.6) + s * 1.6, LY + 0.015, mz + e * 3.4); }
      for (const s of [-1, 1]) P(B(0.03, 0.05, 6.8), 0x8a0000, U(5.6) + s * 1.6, LY + 0.86, mz); for (const e of [-1, 1]) P(B(3.2, 0.05, 0.03), 0x8a0000, U(5.6), LY + 0.86, mz + e * 3.4);
      solid(U(5.6) - 1.7, U(5.6) + 1.7, mz - 3.5, mz + 3.5, LY + 1.1, LY - 0.3);
      person(U(7.6), LY, mz + 1.2, -HALF + 0.3, LOOK(6));
    } else if (L.layout) {
      // a model railway on a walnut table: hills, a station, and a little train going round (update)
      const tx = U(5.6);
      box(2.6, 0.9, 5.0, 0x4a2e1c, tx, LY + 0.45, mz); box(2.5, 0.06, 4.9, 0x3f6b35, tx, LY + 0.93, mz);
      for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, x = tx + Math.cos(a) * 0.9, z = mz + Math.sin(a) * 2.0, ry = Math.atan2(-Math.sin(a) * 0.9, Math.cos(a) * 2.0); P(B(0.18, 0.015, 0.05), 0x5a4030, x, LY + 0.965, z, ry + HALF); }
      for (const off of [-0.045, 0.045]) for (let i = 0; i < 96; i++) { const a0 = i / 96 * Math.PI * 2, a1 = (i + 1) / 96 * Math.PI * 2; const x0 = tx + Math.cos(a0) * (0.9 + off), z0e = mz + Math.sin(a0) * (2.0 + off), x1 = tx + Math.cos(a1) * (0.9 + off), z1e = mz + Math.sin(a1) * (2.0 + off); const l = Math.hypot(x1 - x0, z1e - z0e); P(B(0.012, 0.014, l + 0.002), 0xb9bec5, (x0 + x1) / 2, LY + 0.98, (z0e + z1e) / 2, Math.atan2(x1 - x0, z1e - z0e)); }
      P(new THREE.ConeGeometry(0.5, 0.6, 7), 0x6a7a5a, tx - 0.15, LY + 1.26, mz + 0.4); P(new THREE.ConeGeometry(0.35, 0.42, 7), 0x5a6a4a, tx + 0.2, LY + 1.17, mz - 0.6);
      box(0.3, 0.16, 0.6, 0xd9c9a4, tx + 0.62, LY + 1.04, mz); box(0.34, 0.03, 0.66, 0x8a3a24, tx + 0.62, LY + 1.13, mz);
      solid(tx - 1.35, tx + 1.35, mz - 2.55, mz + 2.55, LY + 1.0, LY - 0.3);
      const train = new THREE.Group(); detail.add(train);
      const loco = new THREE.Mesh(mergeParts([
        { geo: CYL(0.035, 0.035, 0.16, 16), color: 0x17181b, y: 0.06, z: 0.03, rx: HALF }, { geo: CYL(0.012, 0.01, 0.05, 10), color: 0x17181b, y: 0.11, z: 0.09 },
        { geo: B(0.08, 0.08, 0.07), color: 0x2a5b2e, y: 0.07, z: -0.07 }, { geo: B(0.09, 0.01, 0.08), color: 0x17181b, y: 0.115, z: -0.07 }, { geo: B(0.08, 0.02, 0.24), color: 0x8a0000, y: 0.02 },
      ]), PART_MAT);
      const coach = () => new THREE.Mesh(mergeParts([{ geo: B(0.075, 0.07, 0.2), color: 0xb8121c, y: 0.055 }, { geo: B(0.08, 0.012, 0.21), color: 0x2b2d31, y: 0.096 }, { geo: B(0.077, 0.02, 0.17), color: 0xf2e6c4, y: 0.07 }]), PART_MAT);
      const cars = [loco, coach(), coach()]; cars.forEach((c) => train.add(c));
      L.train = { cars, tx, tz: mz, y: LY + 0.985, t: 0 };
      // the gold plaque on the wall
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshLambertMaterial({ map: plaqueTex(['TEN-HOUR CLUB', 'For railroaders who have', 'played ten hours.', 'Thank you for riding.'], '#3a2414', '#f1e6c8', '#d9b23c') }));
      pl.position.set(X1 - 0.18, LY + 2.0, z0 + len * 0.35); pl.rotation.y = -HALF; detail.add(pl);
    } else {
      placeParts(parts, sofa(L.chair2, 2.4), U(6.2), LY, mz - 0.9, 0); placeParts(parts, sofa(L.chair2, 2.4), U(6.2), LY, mz + 1.5, Math.PI);
      placeParts(parts, coffeeTable(0x6b4a2c), U(6.2), LY, mz + 0.3);
      solid(U(4.95), U(7.45), mz - 1.4, mz + 2.0, LY + 0.9, LY - 0.3);
      person(U(5.7), LY, mz - 0.95, 0, LOOK(4), 'sit'); person(U(6.8), LY, mz + 1.55, Math.PI, LOOK(7), 'sit');
    }
    // the feature wall: wood panels on the room's north wall either side of the screen
    for (const s of [-1, 1]) box(2.4, CH - 0.4, 0.06, L.wall, U(5.4) + s * 3.1, LY + (CH - 0.4) / 2 + 0.1, z1 - 0.13);
  }

  // ---- the door rules ----
  let playerRef = null;
  function tryDoor(id, ctx) {
    playerRef = ctx.player || playerRef;
    const d = doors.find((q) => q.L.id === id), L = d.L;
    const tn = L.team.name, nice = L.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(tn.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()), tn);   // ("Papaya Racing", not "Mclaren")
    // BONO or the All-Lounge Pass opens every lounge, badge or no badge (the owner, 5 Dec 2026)
    const why = allLoungeAccess(ctx.owns);
    if (why) { d.pass = true; ctx.toast(`🎫 "Welcome to the ${nice}." You show ${accessWords(why)} and the doors slide open. Drinks and ${L.team.name} merchandise are free inside.`, 6500); return; }
    if (L.badge) {
      if (ctx.hasBadge && ctx.hasBadge(L.badge)) { d.pass = true; ctx.toast('🏆 "Welcome to the Ten-Hour Club." The doors slide open. Free drinks at the bar, a gold #16 helmet in the cabinet.', 6500); }
      else ctx.toast('🏆 The Ten-Hour Club is for Ten-Hour Railroaders (play for 10 hours: press I to see how far you are), or anyone with an All-Lounge Pass (reception desk) or the promo code.', 7500);
      return;
    }
    const have = ctx.coins ? ctx.coins() : 0;
    if (have >= L.coins) { d.pass = true; ctx.toast(`🛋️ "Welcome to the ${nice}." You show your ${fmt(have)} coins and the doors slide open. Drinks and ${L.team.name} merchandise are free inside.`, 6500); }
    else ctx.toast(`🛋️ This lounge is for travellers with ${fmt(L.coins)} coins or more (you have ${fmt(have)}; nothing is taken), or anyone with an All-Lounge Pass from the reception desk or the promo code.`, 7000);
  }
  // the reception desk sells the All-Lounge Pass, through the same cart and checkout as the shops (free with BONO)
  const DESK = { id: 'lounge_desk', name: 'LOUNGE RECEPTION', blurb: 'The All-Lounge Pass opens every lounge at every airport.' };
  function sellPass(ctx) {
    playerRef = ctx.player || playerRef;
    const why = allLoungeAccess(ctx.owns);
    if (why) { ctx.toast(`🎫 "You are all set: ${accessWords(why)} opens every lounge at every airport. Enjoy!"`, 5000); return; }
    const item = SHOP_ITEMS[ALL_LOUNGE_PASS];
    if (!item || !ctx.shop) { ctx.toast('🎫 The All-Lounge Pass is sold at the Card Desk.', 4000); return; }
    const p = playerRef && playerRef.group ? playerRef.group.position : null;
    const where = p ? { x: p.x, z: p.z, r: 8 } : null;
    ctx.shop.add(item, DESK, where); ctx.shop.checkout(DESK, where);
  }
  let drinkNext = 0;
  function bar(ctx) {
    playerRef = ctx.player || playerRef;
    const id = LOUNGE_DRINKS[drinkNext % LOUNGE_DRINKS.length]; drinkNext++;
    ctx.give(id);
    ctx.toast(`${LOUNGE_ITEMS[id].emoji} "Here you are: a ${LOUNGE_ITEMS[id].name.toLowerCase()}, on the house." It is in your backpack. Press E again for a different drink.`, 5500);
  }
  function merch(L, ctx) {
    playerRef = ctx.player || playerRef;
    const id = L.merch.find((m) => !(ctx.owns && ctx.owns(m)));
    if (!id) { ctx.toast(`🏁 You already have the ${L.team.name} merchandise from this lounge. It is in your backpack.`, 4500); return; }
    ctx.give(id);
    ctx.toast(`${LOUNGE_ITEMS[id].emoji} The ${LOUNGE_ITEMS[id].name}, free! It is in your backpack.${L.merch.some((m) => m !== id && !(ctx.owns && ctx.owns(m))) ? ' Press E again for the next one.' : ''}`, 6000);
  }

  // ---------------------------------------------------------------- the spiral slide, from the gallery's end down to the playground
  const SR = 1.6, TURNS = 2, SC = { x: SLIDE_X + SR, z: ZL - 0.25 };
  const slidePath = [];
  {
    // a short chute off the landing heading south, two turns of the spiral (each pass 2.6 m under the one before),
    // ending where it began on plan, then a straight run-out south into the playground
    const y0 = LY + 0.45, y1 = FLOOR + 0.5;
    slidePath.push([SLIDE_X, y0 + 0.08, ZL + 0.45]);
    const n = 160;
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = t * TURNS * Math.PI * 2;
      slidePath.push([SC.x - Math.cos(a) * SR, y0 - (y0 - y1) * t, SC.z - Math.sin(a) * SR]);
    }
    const last = slidePath[slidePath.length - 1];
    for (let k = 1; k <= 8; k++) slidePath.push([last[0], y1 - 0.16 * Math.sin(k / 8 * HALF), last[2] - k * 0.45]);
  }
  {
    const tr = trough(slidePath, 0.42, 0.05, 16);
    parts.push({ geo: tr.inside, color: 0xf2c12e }, { geo: tr.outside, color: 0xd4141e });
    P(CYL(0.16, 0.16, LY + 1.6 - FLOOR, 20), 0xe8e6e1, SC.x, (LY + 1.6 + FLOOR) / 2, SC.z);
    P(new THREE.ConeGeometry(1.1, 0.7, 24), 0xd4141e, SC.x, LY + 1.95, SC.z); P(CYL(0.05, 0.05, 0.5, 10), STEEL, SC.x, LY + 1.5, SC.z);
    for (let i = 6; i < slidePath.length - 6; i += 8) { const [x, y, z] = slidePath[i]; const dx = x - SC.x, dz = z - SC.z, l = Math.hypot(dx, dz); P(B(0.06, 0.06, l - 0.15), STEEL, SC.x + dx * 0.5, y - 0.48, SC.z + dz * 0.5, Math.atan2(dx, dz)); }
    const end = slidePath[slidePath.length - 1]; P(B(0.08, end[1] - FLOOR, 0.08), STEEL, end[0], (end[1] + FLOOR) / 2 - 0.4, end[2] + 0.3);
    solid(SC.x - SR - 0.5, SC.x + SR + 0.5, SC.z - SR - 0.5, SC.z + SR + 0.5, FLOOR + 2.4);
    avoid.push([SC.x - SR - 0.8, SC.x + SR + 0.8, SC.z - SR - 0.8, SC.z + SR + 0.8]);
  }
  const slideMount = new THREE.Object3D(); group.add(slideMount);
  const slideRide = { name: 'Spiral Slide', emoji: '🛝', board: { x: 0, z: 0 }, mounts: [slideMount], seat: { x: 0, y: -0.72, z: 0 }, camDist: 5, justArrived: false };
  const slideLen = []; { let acc = 0; slideLen.push(0); for (let i = 1; i < slidePath.length; i++) { const a = slidePath[i - 1], b = slidePath[i]; acc += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); slideLen.push(acc); } }
  let slideS = -1;
  const slideAt = (s) => {
    let i = 1; while (i < slideLen.length - 1 && slideLen[i] < s) i++;
    const a = slidePath[i - 1], b = slidePath[i], f = Math.max(0, Math.min(1, (s - slideLen[i - 1]) / Math.max(1e-6, slideLen[i] - slideLen[i - 1])));
    slideMount.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 0.36, a[2] + (b[2] - a[2]) * f);
    slideMount.rotation.set(0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0);
  };
  slideAt(0);
  const _w = new THREE.Vector3();
  spots.amenities.push({ x: SLIDE_X, z: ZL + 0.9, y: LY, r: 1.6, kind: 'slide', label: '🛝 Press E — go down the spiral slide to the train playground', use: (ctx) => {
    playerRef = ctx.player || playerRef;
    const end = slidePath[slidePath.length - 1];
    group.updateMatrixWorld(true); _w.set(end[0], FLOOR, end[2] - 1.0); group.localToWorld(_w);
    slideRide.board = { x: _w.x, z: _w.z - 2, y: _w.y };       // (main.js puts you at board.z + 2 when you get off)
    slideS = 0; slideRide.justArrived = false; slideAt(0);
    ctx.boardRide(slideRide);
  } });

  // ---------------------------------------------------------------- the train playground
  const PX0 = AX + 22, PX1 = SX - 0.5, PZ0 = -234, PZ1 = ZL - 2.6;   // (PZ1 = -172.4: the slide's run-out crosses the fence into it)
  {
    // the soft floor: blue, with a green border and a painted oval of track
    box(PX1 - PX0, 0.04, PZ1 - PZ0, 0x2f7fbf, (PX0 + PX1) / 2, FLOOR + 0.02, (PZ0 + PZ1) / 2);
    for (const [x0, x1, z0, z1] of [[PX0, PX1, PZ0, PZ0 + 0.8], [PX0, PX1, PZ1 - 0.8, PZ1], [PX0, PX0 + 0.8, PZ0, PZ1]]) box(x1 - x0, 0.045, z1 - z0, 0x3e9e4f, (x0 + x1) / 2, FLOOR + 0.023, (z0 + z1) / 2);
    const OX = PX0 + 7.5, OZ = -214, RA = 5.0, RB = 12.0;
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2, x = OX + Math.cos(a) * RA, z = OZ + Math.sin(a) * RB, ry = Math.atan2(-Math.sin(a) * RA, Math.cos(a) * RB); P(B(2.0, 0.012, 0.22), 0xf2c12e, x, FLOOR + 0.046, z, ry + HALF); }
    for (const off of [-0.6, 0.6]) for (let i = 0; i < 120; i++) { const a0 = i / 120 * Math.PI * 2, a1 = (i + 1) / 120 * Math.PI * 2; const x0 = OX + Math.cos(a0) * (RA + off), z0 = OZ + Math.sin(a0) * (RB + off), x1 = OX + Math.cos(a1) * (RA + off), z1 = OZ + Math.sin(a1) * (RB + off); P(B(0.1, 0.014, Math.hypot(x1 - x0, z1 - z0) + 0.01), 0xffffff, (x0 + x1) / 2, FLOOR + 0.05, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0)); }
    // the fence: steel posts, a top rail and mesh panels, 1.0 m; two gates on the concourse side, a gap for the slide
    const fence = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, n = Math.max(1, Math.round(L / 2));
      P(B(0.06, 0.06, L), 0xf2c12e, cx, FLOOR + 1.0, cz, ry); P(B(0.04, 0.04, L), 0xf2c12e, cx, FLOOR + 0.12, cz, ry);
      glass.push({ geo: B(0.02, 0.84, L), color: 0xffffff, x: cx, y: FLOOR + 0.56, z: cz, ry });
      for (let k = 0; k <= n; k++) P(CYL(0.04, 0.04, 1.04, 10), 0x2b5b8f, x0 + (x1 - x0) * k / n, FLOOR + 0.52, z0 + (z1 - z0) * k / n);
      solid(Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05, FLOOR + 1.05);
    };
    const G1 = -205, G2 = -180.5, SLX = slidePath[slidePath.length - 1][0];
    fence(PX0, PZ0, PX0, G1 - 1.2); fence(PX0, G1 + 1.2, PX0, G2 - 1.2); fence(PX0, G2 + 1.2, PX0, PZ1);
    fence(PX0, PZ1, SLX - 0.9, PZ1); fence(SLX + 0.9, PZ1, PX1, PZ1);
    fence(PX0, PZ0, PX1, PZ0);
    for (const gz of [G1, G2]) for (const s of [-1, 1]) P(CYL(0.08, 0.08, gz === G1 ? 3.2 : 1.3, 14), 0xd4141e, PX0, FLOOR + (gz === G1 ? 1.6 : 0.65), gz + s * 1.25);
    box(0.25, 0.9, 2.9, 0xd4141e, PX0, FLOOR + 3.0, G1);
    sign(group, 'TRAIN PLAYGROUND', '#d4141e', '#ffffff', 2.7, 0.7, PX0 - 0.14, FLOOR + 3.0, G1, -HALF, { lit: true });
    sign(group, 'TRAIN PLAYGROUND', '#d4141e', '#ffffff', 2.7, 0.7, PX0 + 0.14, FLOOR + 3.0, G1, HALF, { lit: true });
    avoid.push([PX0 - 0.5, PX1 + 0.5, PZ0 - 0.5, PZ1 + 0.5]);
    // a soft landing mat at the bottom of the slide
    box(2.4, 0.12, 2.6, 0xd4141e, SLX, FLOOR + 0.06, PZ1 - 1.6);
    // benches for the grown-ups along the fence, and somebody on two of them
    for (const [z, who] of [[-224, 1], [-213, 0], [-196, 2]]) {
      placeParts(parts, bench(), PX0 + 1.1, FLOOR, z, HALF); solid(PX0 + 0.75, PX0 + 1.45, z - 0.95, z + 0.95, FLOOR + 0.8);
      if (who) person(PX0 + 1.12, FLOOR, z - 0.3, HALF, LOOK(who * 11), 'sit');
    }
    // children playing: at the tunnel, by the slide's mat, on the painted track
    person(OX + RA - 0.2, FLOOR, OZ + 3, Math.PI, LOOK(9), 'stand', 0.62);
    person(OX - RA + 0.4, FLOOR, OZ - 5, 0, LOOK(14), 'stand', 0.58);
    person(SLX + 1.6, FLOOR, PZ1 - 2.8, -2.6, LOOK(5), 'stand', 0.6);
  }
  // ---- the tunnel: a walk-through bore in a small rocky mountain with stone portals ----
  {
    const TX = PX0 + 7.5, TZ = -188.5, TL = 6.0, R = 1.25, WALL = 0.7;          // the bore: 2.5 m wide, 1.95 m high in the middle
    const shell = [];
    for (let i = 0; i < 18; i++) {       // the barrel of the arch
      const a0 = Math.PI * i / 18, a1 = Math.PI * (i + 1) / 18, am = (a0 + a1) / 2, w = R * (a1 - a0) + 0.02;
      shell.push({ geo: B(w, 0.25, TL), color: 0x8a8378, x: TX + Math.cos(am) * (R + 0.125), y: FLOOR + WALL + Math.sin(am) * (R + 0.125), z: TZ, rz: am + HALF });
    }
    for (const s of [-1, 1]) shell.push({ geo: B(0.25, WALL, TL), color: 0x8a8378, x: TX + s * (R + 0.125), y: FLOOR + WALL / 2, z: TZ });
    parts.push(...shell);
    lamp(0.1, 0.05, TL - 0.6, 0xffd9a0, TX, FLOOR + WALL + R - 0.03, TZ);
    for (const e of [-1, 1]) {           // a stone portal at each end: the face wall and the ring of arch stones
      const z = TZ + e * (TL / 2 + 0.12);
      for (const s of [-1, 1]) box(0.9, WALL + R + 0.4, 0.3, 0xb3a996, TX + s * (R + 0.6), FLOOR + (WALL + R + 0.4) / 2, z);
      box(2 * R + 2.1, 0.45, 0.3, 0xb3a996, TX, FLOOR + WALL + R + 0.45, z);
      for (let i = 0; i < 11; i++) { const a = Math.PI * (i + 0.5) / 11; P(B(0.5, 0.36, 0.34), i === 5 ? 0xc9b99a : 0xb0a593, TX + Math.cos(a) * (R + 0.2), FLOOR + WALL + Math.sin(a) * (R + 0.2), z + e * 0.02, 0, 0, a + HALF); }
      P(B(2 * R + 2.3, 0.12, 0.42), 0x7d756a, TX, FLOOR + WALL + R + 0.72, z);
    }
    // the mountain over it: a heap of rocks round the barrel and down its sides, grass and three little pines on top
    const rnd = mulberry32(4242), ROCK = [0x8f877a, 0x9a9184, 0x7f786c, 0xa39b8c];
    for (let i = 0; i < 46; i++) {
      const a = Math.PI * (i % 12 + rnd()) / 12, r = 0.55 + rnd() * 0.55, d = R + 0.3 + r * 0.75, z = TZ + (rnd() - 0.5) * (TL - 1.0);
      P(new THREE.IcosahedronGeometry(r, 0), ROCK[i % 4], TX + Math.cos(a) * d, FLOOR + WALL + Math.sin(a) * d * 0.95, z, rnd() * 6, rnd() * 6, 0);
    }
    for (const s2 of [-1, 1]) for (let k = 0; k < 4; k++) { const r = 0.8 + rnd() * 0.4; P(new THREE.IcosahedronGeometry(r, 0), ROCK[k % 4], TX + s2 * (R + 0.4 + r), FLOOR + r * 0.6, TZ - TL / 2 + 0.9 + k * (TL - 1.8) / 3, rnd() * 6, rnd() * 6, 0); }
    for (let i = 0; i < 7; i++) P(new THREE.SphereGeometry(0.9 + rnd() * 0.4, 12, 8, 0, Math.PI * 2, 0, HALF), 0x5f8a3e, TX + (rnd() - 0.5) * 2.4, FLOOR + WALL + R + 0.9, TZ + (rnd() - 0.5) * (TL - 2.2), 0, 0, 0);
    for (const [dx, dz] of [[-0.6, 0.4], [0.7, -0.5], [0.1, 1.4]]) { P(new THREE.ConeGeometry(0.4, 1.4, 10), 0x2e5a2a, TX + dx, FLOOR + 4.1, TZ + dz); P(CYL(0.06, 0.08, 0.4, 8), 0x5b4632, TX + dx, FLOOR + 3.3, TZ + dz); }
    // a little track through it, on the floor
    for (const s of [-1, 1]) box(0.06, 0.04, TL + 3, 0x9aa1aa, TX + s * 0.36, FLOOR + 0.06, TZ);
    for (let z = TZ - TL / 2 - 1.4; z < TZ + TL / 2 + 1.5; z += 0.6) box(1.0, 0.03, 0.16, 0x6b4f2a, TX, FLOOR + 0.045, z);
    // collision: the two sides of the mountain (the bore between them is the way through), its roof is too high to climb
    solid(TX + R - 0.25 + 0.55, TX + 4.6, TZ - TL / 2 - 0.3, TZ + TL / 2 + 0.3, FLOOR + 4.0);
    solid(TX - 4.6, TX - R + 0.25 - 0.55, TZ - TL / 2 - 0.3, TZ + TL / 2 + 0.3, FLOOR + 4.0);
    floorZone(TX - R, TX + R, TZ - TL / 2 - 0.3, TZ + TL / 2 + 0.3, FLOOR + 0.05, FLOOR + WALL + R);
    person(TX + 0.3, FLOOR, TZ - TL / 2 - 1.2, Math.PI, LOOK(12), 'stand', 0.6);
  }
  // ---- the display train: a narrow-gauge steam engine, its tender and a wooden coach you walk through ----
  const display = { group: new THREE.Group() }; detail.add(display.group);
  {
    const CX = SX - 4.4, RAIL = FLOOR + 0.45, ZT0 = PZ0 + 1.2;            // the line of the rails; the rail top; the south end of the train
    const coach = buildWoodCoach({ length: 14, bogieSpacing: 9.6, color: 0xd9a520, roof: 0x2a2c30, number: '257', legend: 'DURANGO & SILVERTON' });
    const tender = buildK28Tender('478'), engine = buildK28('478');
    const cz = ZT0 + coach.length / 2, tz = ZT0 + coach.length + 0.15 + tender.length / 2, ez = ZT0 + coach.length + tender.length + 0.3 + engine.length / 2;
    for (const [car, z] of [[coach, cz], [tender, tz], [engine, ez]]) { car.group.position.set(CX, RAIL, z); display.group.add(car.group); car.group.traverse((m) => { if (m.isMesh) m.castShadow = true; }); }
    const ZT1 = ez + engine.length / 2;
    // the coach is a museum car now: its own seats come out, one row of seats goes back on the east side, pictures on the west
    coach.group.children.forEach((m) => { if (m.isMesh && m.material === INTERIOR_MAT) m.visible = false; });
    const CF = 1.22, CC = 3.08, cin = [], zb = coach.length / 2 - 1.05, zp = coach.length / 2 - 0.3;
    cin.push({ geo: B(2.4, 0.05, zb * 2 - 0.1), color: 0x6e4a30, y: CF - 0.02 }, { geo: B(1.2, 0.04, zb * 2 - 0.1), color: 0xd9c9a4, y: 3.64 });
    for (const s of [-1, 1]) cin.push({ geo: B(0.64, 0.04, zb * 2 - 0.1), color: 0xd9c9a4, x: s * 0.92, y: CC + 0.02 });
    for (const e of [-1, 1]) for (const s of [-1, 1]) cin.push({ geo: B(0.86, CC - CF, 0.04), color: 0xb98f5e, x: s * 0.77, y: (CC + CF) / 2, z: e * (zb - 0.05) });
    for (const e of [-1, 1]) cin.push({ geo: B(0.68, CC - CF - 1.86, 0.04), color: 0xb98f5e, y: (CC + CF + 1.86) / 2, z: e * (zb - 0.05) });
    for (let z = -zb + 1.1; z < zb - 0.9; z += 1.05) { cin.push({ geo: B(0.84, 0.1, 0.42), color: 0x8a2f24, x: 0.78, y: CF + 0.44, z }, { geo: B(0.84, 0.44, 0.07), color: 0x8a6242, x: 0.78, y: CF + 0.7, z: z - 0.2 }, { geo: B(0.07, 0.44, 0.4), color: 0x2a2d31, x: 0.36, y: CF + 0.22, z }); }
    for (let z = -zb + 1.5; z < zb - 1; z += 2.2) cin.push({ geo: B(0.04, 0.6, 0.9), color: 0x3a2a1e, x: -1.17, y: CF + 1.45, z }, { geo: B(0.045, 0.5, 0.8), color: [0xd9c9a4, 0xb8cfe0, 0xe0c9a4][Math.abs(Math.round(z)) % 3], x: -1.165, y: CF + 1.45, z });
    for (let z = -zb + 1.0; z < zb; z += 2.6) cin.push({ geo: CYL(0.08, 0.06, 0.12, 14), color: 0xffe2a0, y: 3.55, z });
    const inMesh = new THREE.Mesh(mergeParts(cin), INTERIOR_MAT); coach.group.add(inMesh);
    // the pictures: the line's story in four drawn frames
    for (let k = 0; k < 4; k++) {
      const z = -zb + 1.5 + k * 2.2; if (z > zb - 1) break;
      const t = canvasTex('dsframe|' + k, 256, 200, (g, W, H) => { g.fillStyle = ['#d9c9a4', '#b8cfe0', '#e0c9a4', '#cfd9c0'][k]; g.fillRect(0, 0, W, H); g.fillStyle = '#3a2a1e'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center';
        g.fillText(['DURANGO', 'THE ANIMAS', 'SILVERTON', 'SINCE 1882'][k], W / 2, 40); g.strokeStyle = '#3a2a1e'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 170); for (let x = 20; x <= 236; x += 12) g.lineTo(x, 120 + Math.sin(x * 0.05 + k) * 30 - (k === 2 ? 20 : 0)); g.stroke(); g.fillRect(90, 130, 70, 22); g.beginPath(); g.arc(105, 156, 9, 0, 7); g.arc(145, 156, 9, 0, 7); g.fill(); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.42), new THREE.MeshLambertMaterial({ map: t })); m.position.set(-1.14, CF + 1.45, z); m.rotation.y = HALF; coach.group.add(m);
    }
    // the rails, ties and ballast on a low plinth, a buffer stop at each end
    box(3.4, 0.2, ZT1 - ZT0 + 1.6, 0x8a8f96, CX, FLOOR + 0.1, (ZT0 + ZT1) / 2);
    box(3.0, 0.08, ZT1 - ZT0 + 1.2, 0x9a8f7c, CX, FLOOR + 0.22, (ZT0 + ZT1) / 2);
    for (let z = ZT0 - 0.4; z < ZT1 + 0.5; z += 0.6) box(2.4, 0.12, 0.22, 0x4a3a2a, CX, FLOOR + 0.3, z);
    for (const s of [-1, 1]) box(0.08, 0.14, ZT1 - ZT0 + 1.1, 0x5a5148, CX + s * 0.72, RAIL - 0.07, (ZT0 + ZT1) / 2);
    for (const e of [-1, 1]) { const z = e < 0 ? ZT0 - 0.55 : ZT1 + 0.55; box(2.2, 0.8, 0.3, 0x5e452c, CX, RAIL + 0.4, z); box(2.3, 0.12, 0.34, 0xd4141e, CX, RAIL + 0.6, z); }
    // footprints of the engine and tender (you look at them), the coach's floor box (you walk in it)
    solid(CX - 1.6, CX + 1.6, ZT0 + coach.length + 0.05, ZT1 + 0.7, RAIL + 4.2);
    solid(CX - 1.6, CX + 1.6, ZT0 - 0.7, ZT0 + 0.0, RAIL + 4.2);
    const CFY = RAIL + CF;
    solid(CX - 1.3, CX + 1.3, cz - zb + 0.3, cz + zb - 0.3, CFY - 0.05);                          // the body, up to the floor
    solid(CX + 1.3, SX - 0.3, ZT0 - 0.7, ZT1 + 0.7, FLOOR + 3.0);                                  // the gap behind the train
    // inside the coach: the walls, the row of seats, the end walls round the doorways, the platform rails and ends
    floorZone(CX - 1.2, CX + 1.2, cz - zp, cz + zp, CFY, RAIL + CC + 0.3);
    for (const s of [-1, 1]) solid(s < 0 ? CX - 1.65 : CX + 1.47, s < 0 ? CX - 1.47 : CX + 1.65, cz - zb + 0.35, cz + zb - 0.35, CFY + 2.0, CFY - 0.1);   // (to the end walls' blockers, so the end platforms stay free)
    solid(CX + 0.66, CX + 1.3, cz - zb + 0.5, cz + zb - 0.5, CFY + 0.9, CFY - 0.1);
    for (const e of [-1, 1]) {
      const wz = cz + e * (zb - 0.35);
      for (const s of [-1, 1]) solid(s < 0 ? CX - 1.6 : CX + 0.64, s < 0 ? CX - 0.64 : CX + 1.6, wz - 0.05, wz + 0.05, CFY + 2.2, CFY - 0.1);
      const ez2 = cz + e * (zp + 0.38);
      solid(CX - 1.4, CX + 1.4, Math.min(ez2, ez2 + e * 0.15), Math.max(ez2, ez2 + e * 0.15), CFY + 1.0, CFY - 0.2);
      const pz0 = cz + e * zb, pz1 = cz + e * zp;
      solid(CX + 1.49, CX + 1.7, Math.min(pz0, pz1), Math.max(pz0, pz1), CFY + 1.0, CFY - 0.2);        // the east-side steps are chained off
      // the west-side steps of the car, down to the boarding platform
      floorZone(CX - 1.62, CX - 1.32, Math.min(pz0, pz1) + 0.02, Math.max(pz0, pz1) - 0.02, RAIL + 0.79, RAIL + 3);
      floorZone(CX - 1.32, CX - 1.15, Math.min(pz0, pz1) + 0.02, Math.max(pz0, pz1) - 0.02, RAIL + 1.05, RAIL + 3);
    }
    // the boarding platform along the coach, with steps down to the floor in its middle
    const BP0 = CX - 4.6, BP1 = CX - 1.62, BPY = RAIL + 0.52, bz0 = ZT0 - 0.2, bz1 = ZT0 + coach.length + 0.1;
    box(BP1 - BP0, BPY - FLOOR, bz1 - bz0, 0x6b5440, (BP0 + BP1) / 2, (BPY + FLOOR) / 2, (bz0 + bz1) / 2);
    for (let z = bz0 + 0.15; z < bz1; z += 0.16) box(BP1 - BP0, 0.012, 0.13, 0x8a6a48, (BP0 + BP1) / 2, BPY + 0.006, z);
    box(0.08, 0.05, bz1 - bz0, 0xf2c12e, BP1 - 0.05, BPY + 0.03, (bz0 + bz1) / 2);                 // the yellow edge line
    const stepZ = cz, NS = 4, sr = (BPY - FLOOR) / NS;
    for (let k = 0; k < NS - 1; k++) { const top = FLOOR + (k + 1) * sr, xa = BP0 - (NS - 1 - k) * 0.3, xb = xa + 0.3; box(0.3, top - FLOOR, 2.4, 0x6b5440, (xa + xb) / 2, (top + FLOOR) / 2, stepZ); floorZone(xa, xb, stepZ - 1.15, stepZ + 1.15, top, top + 3); }
    floorZone(BP0, BP1, bz0, bz1, BPY, BPY + 3);
    solid(BP0 + 0.6, BP1, bz0, bz1, BPY);                                                           // the platform's block (you stand on top; its
    //  open side is held by the railing, so the block stops short of the steps you come up)
    // its railing on the open side, with a gap at the steps; the ends closed
    const prail = (z0, z1) => { const L = z1 - z0; P(B(0.05, 0.05, L), STEEL, BP0 + 0.05, BPY + 1.0, (z0 + z1) / 2); P(B(0.04, 0.04, L), STEEL, BP0 + 0.05, BPY + 0.5, (z0 + z1) / 2); for (let z = z0; z <= z1 + 0.01; z += 1.5) P(B(0.05, 1.0, 0.05), STEEL, BP0 + 0.05, BPY + 0.5, Math.min(z, z1)); solid(BP0 - 0.1, BP0 + 0.15, z0, z1, BPY + 1.05, BPY - 0.2); };
    prail(bz0, stepZ - 1.25); prail(stepZ + 1.25, bz1);
    for (const z of [bz0, bz1]) { P(B(BP1 - BP0, 0.05, 0.05), STEEL, (BP0 + BP1) / 2, BPY + 1.0, z); solid(BP0, BP1 - 0.6, z - 0.12, z + 0.12, BPY + 1.05, BPY - 0.2); }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.0), new THREE.MeshLambertMaterial({ map: plaqueTex(['No. 478', 'A narrow-gauge steam engine', 'and coach 257 of the', 'Durango & Silverton. Walk through!'], '#1d2738', '#e8eef7', '#f2c12e') }));
    board.position.set(BP0 - 1.6, FLOOR + 1.4, stepZ + 2.4); board.rotation.y = -HALF; detail.add(board);
    P(B(0.08, 1.0, 0.08), STEEL, BP0 - 1.6, FLOOR + 0.5, stepZ + 1.5); P(B(0.08, 1.0, 0.08), STEEL, BP0 - 1.6, FLOOR + 0.5, stepZ + 3.3);
    solid(BP0 - 1.75, BP0 - 1.45, stepZ + 1.35, stepZ + 3.45, FLOOR + 1.9);
    display.zone = { CX, cz, zb, zp, CFY, BPY, BP0, stepZ };
  }

  // ---------------------------------------------------------------- one mesh each, and the people
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm);
  group.add(new THREE.Mesh(mergeParts(lights), LIGHT_MAT));
  group.add(new THREE.Mesh(mergeParts(ceil), CEIL_MAT));
  if (folk.length) { const fm = new THREE.Mesh(mergeColored(folk), CHAR_MAT); fm.castShadow = true; detail.add(fm); }

  // ---------------------------------------------------------------- moving things: doors, the slide, the model railway
  const _v = new THREE.Vector3();
  function update(dt) {
    let me = null;
    const pl = playerRef || (typeof window !== 'undefined' && window.TCNM && window.TCNM.player);
    if (pl && pl.group) { playerRef = pl; pl.group.getWorldPosition(_v); group.worldToLocal(_v); me = _v; }
    for (const d of doors) {
      const inside = me && me.x > d.room.x0 - 0.1 && me.x < d.room.x1 && me.z > d.room.z0 && me.z < d.room.z1 && me.y > LY - 1;
      const near = me && Math.abs(me.x - GX) < 3.0 && Math.abs(me.z - d.z) < 2.0 && Math.abs(me.y - LY) < 2;
      const want = near && (d.pass || inside);
      d.open = Math.max(0, Math.min(1, d.open + (want ? 1.6 : -1.1) * dt));
      for (const lf of d.leaves) lf.g.position.z = d.z + lf.s * (0.5 + d.open * 0.95);
      if (d.block.ref) { if (d.block.ref.__top == null) d.block.ref.__top = d.block.ref.topY; d.block.ref.topY = d.open > 0.75 ? -1e9 : d.block.ref.__top; }
    }
    if (slideS >= 0) {
      slideS += dt * Math.min(6.5, 2.5 + slideS * 0.6);
      if (slideS >= slideLen[slideLen.length - 1]) { slideS = -1; slideRide.justArrived = true; slideAt(0); }
      else slideAt(slideS);
    }
    for (const L of LOUNGES) if (L.train) {
      const T = L.train; T.t = (T.t + dt * 0.06) % 1;
      T.cars.forEach((c, k) => { const a = (T.t - k * 0.04) * Math.PI * 2; c.position.set(T.tx + Math.cos(a) * 0.9, T.y, T.tz + Math.sin(a) * 2.0); c.rotation.y = Math.atan2(-Math.sin(a) * 0.9, Math.cos(a) * 2.0); });
    }
  }
  return { update, avoid, doors, slide: { ride: slideRide, path: slidePath, get s() { return slideS; } }, LY, deck: { X0, X1, GX, ZN, ZS }, display, playground: { PX0, PX1, PZ0, PZ1 } };
}
