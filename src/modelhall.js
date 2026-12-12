// modelhall.js — the working model railway and model airport in the MODEL RAILROAD SHOP room of the four mainland big
// airports (Austin, San Antonio, Telluride, Aspen). Galveston Island has its two layouts beside the Concourse B shops
// (storeextras.js); these four are each a different place, and the trains and jets on them are the ones the airport's
// own train shop and aeroplane shop sell (shop.js HUB_STORES), so you can see them running before you buy.
//
//   AUSTIN       train: Texas Hill Country. The Colorado River under two steel truss bridges, the Capitol and downtown,
//                a little grand prix circuit with its red tower and three cars racing. Daylight and Volt Motors Car Train.
//                air:   Capitol City model airport: the river and the skyline behind it, a hot-air balloon drifting.
//   SAN ANTONIO  train: South Texas brush country. The Alamo, the River Walk with tour boats going round, a windmill
//                turning, a red mesa with the tunnel. Desert Runner and H-E-B Grocery Express.
//                air:   Alamo model airport: desert, a cargo apron with a freighter, the tall tower with its top pod.
//   TELLURIDE    train: narrow gauge in the San Juans. The line climbs onto a curved wooden trestle over a creek, a
//                snowy peak with the tunnel, a waterfall, a mine, a Victorian town. Durango & Silverton and the
//                Galloping Goose.
//                air:   a short runway on top of a mesa with cliffs all round, mountains behind; a turboprop and a
//                regional jet fly off the edge.
//   ASPEN        train: winter. Deep snow, a gondola running up the mountain, skiers coming down, skaters on the
//                pond, chalets. Aspen Ski Express and the Glacier Express.
//                air:   a snowy valley airport: snowbanks, private jets at the FBO, snowplows on the road.
//
// buildModelHall(hubId, room, host) -> null for other hubs, else { title, sub, spots, update(dt, viewer) }
//   room: the shop's floor in the terminal frame { x0, x1, z0, z1 } (terminal.js MR); the train table stands against the
//   x0 wall, the airport table against the x1 wall, a 12 m walk between them, the 1/8 steam engines along the back.
//   host: { detail (the terminal's near-only group), block(x, z, hw, hl, top), FLOOR }
// On each table the layout has its own frame L: x across the table (-x is the side you stand at), z along it, y up
// from the table top. Model scales: trains 1:48 (O), jets 1:150; the landmarks are smaller (forced perspective).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { sign } from './terminal.js';
import { bake, samplePath, strip, canvasTex, ballastTex, runwayTex, storeHooks } from './storeextras.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';
import { buildLightPlane } from './gfx/lightplane.js';
import { buildRoadCar } from './gfx/roadcar.js';
import { buildF1Car } from './gfx/f1car.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildBoxcar, buildCaboose } from './freightcars.js';
import { jetLivery, jetTypeOf } from './collectmodels.js';
import { SHOP_ITEMS } from './shop.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SPH = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
const ICO = (r) => new THREE.IcosahedronGeometry(r, 0);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HALF = Math.PI / 2;
const CAB = 0x1d2a22;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const WATER_MAT = new THREE.MeshStandardMaterial({ color: 0x2f6a7e, roughness: 0.08, metalness: 0.35 });
const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0x9cc7df, roughness: 0.05, metalness: 0.2 });
const PEOPLE = [0xc8102e, 0x1f4d7a, 0xf2c12e, 0x2e7d46, 0x5a2f8f, 0xe8e2d4, 0x17181b, 0xff7a00];

// ================================================================== the table (cabinet, glass guard, backdrop, valance, sign)
// rect in the terminal frame; face -1: you stand on the x0 side, +1: on the x1 side.
function makeTable(host, rect, face, o) {
  const { x0, x1, z0, z1 } = rect, F = host.FLOOR;
  const xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
  const G = new THREE.Group(); G.position.set(xc, 0, zc); G.rotation.y = face < 0 ? 0 : Math.PI; host.detail.add(G);
  const parts = [], glass = [], glow = [];
  const box = (w, h, d, color, x, y, z) => parts.push({ geo: B(w, h, d), color, x, y, z });
  const cx = 0.15, hx = (x1 - x0) / 2 - 0.45, hz = (z1 - z0) / 2 - 0.5, top = F + 0.95;
  const toFrame = (lx, lz) => (face < 0 ? [xc + lx, zc + lz] : [xc - lx, zc - lz]);
  box(hx * 2 + 0.06, 0.9, hz * 2 + 0.06, CAB, cx, F + 0.45, 0);                                    // the cabinet
  box(0.02, 0.18, hz * 2 + 0.08, o.trim, cx - hx - 0.04, top - 0.12, 0);                         // fascia trim
  for (const s of [-1, 1]) box(hx * 2 + 0.1, 0.03, 0.04, o.trim, cx, top - 0.12, s * (hz + 0.04));
  box(0.05, 0.05, hz * 2 + 0.1, 0x9aa1aa, cx - hx - 0.06, F + 0.1, 0);                            // kick plate
  for (const [gx, gz, w, d] of [[cx - hx - 0.03, 0, 0.02, hz * 2 + 0.06], [cx, -hz - 0.03, hx * 2 + 0.06, 0.02], [cx, hz + 0.03, hx * 2 + 0.06, 0.02]]) {
    glass.push({ geo: B(w, 0.28, d), color: 0xffffff, x: gx, y: top + 0.14, z: gz });            // a low glass guard and its cap rail
    box(Math.max(w, 0.04), 0.02, Math.max(d, 0.04), 0x9aa1aa, gx, top + 0.29, gz);
  }
  const [bx, bz] = toFrame(cx, 0);
  host.block(bx, bz, hx + 0.08, hz + 0.08, top + 0.3);
  // the backdrop, painted for the place
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(hz * 2 + 0.06, 1.5), new THREE.MeshBasicMaterial({ map: backdrop(o.backdrop), toneMapped: false }));
  bd.position.set(cx + hx + 0.02, top + 0.75, 0); bd.rotation.y = -HALF; G.add(bd);
  box(0.04, 1.55, hz * 2 + 0.1, CAB, cx + hx + 0.06, top + 0.75, 0);
  // a valance with lights over the front, and the name on it
  box(0.5, 0.5, hz * 2 + 0.3, CAB, cx - hx + 0.05, F + 3.15, 0);
  for (let z = -hz + 0.6; z < hz; z += 1.6) glow.push({ geo: B(0.3, 0.03, 0.9), color: 0xfff3dc, x: cx - hx + 0.15, y: F + 2.89, z });
  for (const s of [-1, 1]) box(0.06, 1.75, 0.06, 0x2b2f36, cx - hx + 0.05, F + 1.4 + 0.875, s * (hz + 0.1));
  sign(G, o.name, '#1d2a22', o.fg, Math.min(hz * 1.6, o.name.length * 0.24 + 1), 0.46, cx - hx - 0.205, F + 3.15, 0, -HALF, { lit: true, px: 2048, sub: o.sub });
  const L = new THREE.Group(); L.position.set(cx, top, 0); G.add(L);
  const finish = () => {
    const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; G.add(m);
    const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; G.add(gm);
    G.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
  };
  const [sx, sz] = toFrame(cx - hx - 0.9, 0);
  return { G, L, hx, hz, top, finish, spotAt: { x: sx, z: sz } };
}

// ================================================================== painted backdrops
function backdrop(kind) {
  return canvasTex('mh-bd|' + kind, 4096, 512, (g, w, h) => {
    const desert = kind.startsWith('desert'), winter = kind.startsWith('winter'), peaks = kind.startsWith('peaks') || winter;
    const sky = g.createLinearGradient(0, 0, 0, h);
    if (desert) { sky.addColorStop(0, '#5f9fd6'); sky.addColorStop(0.7, '#d7e6ef'); sky.addColorStop(1, '#f2e2c4'); }
    else if (winter) { sky.addColorStop(0, '#7fa9cf'); sky.addColorStop(0.75, '#dde8f0'); sky.addColorStop(1, '#f2f5f8'); }
    else { sky.addColorStop(0, '#6fa6d8'); sky.addColorStop(0.75, '#cfe3f1'); sky.addColorStop(1, '#e9f1f4'); }
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const rnd = mulberry32(kind.length * 97 + kind.charCodeAt(0));
    for (let i = 0; i < (desert ? 7 : 14); i++) { const x = rnd() * w, y = 30 + rnd() * 120, r = 25 + rnd() * 45; g.fillStyle = 'rgba(255,255,255,.72)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + k * r * 0.7, y + Math.sin(k * 2.1) * 8, r, r * 0.42, 0, 0, Math.PI * 2); g.fill(); } }
    const ridge = (base, amp, step, col, seed, lo = 3, hi = 2) => {
      const r2 = mulberry32(seed), path = new Path2D(); path.moveTo(0, h); let y = base;
      for (let x = 0; x <= w; x += step) { y += (r2() - 0.5) * amp; y = Math.max(base - amp * lo, Math.min(base + amp * hi, y)); path.lineTo(x, y); }
      path.lineTo(w, h); path.closePath(); g.fillStyle = col; g.fill(path); return path;
    };
    if (peaks) {                                                     // jagged mountains with snow on the tops
      for (const [base, amp, col, seed, snow] of [[230, 70, '#8ea3b8', 5, 290], [300, 60, '#6f7f8c', 6, 330], [380, 34, winter ? '#9aa8b4' : '#4f6a45', 8, winter ? 420 : 999]]) {
        const p = ridge(base, amp, 40, col, seed);
        g.save(); g.clip(p); g.fillStyle = '#f4f7fa'; g.beginPath(); g.moveTo(0, 0);
        const r3 = mulberry32(seed + 50); for (let x = 0; x <= w; x += 60) g.lineTo(x, snow + (r3() - 0.5) * 50); g.lineTo(w, 0); g.fill(); g.restore();
      }
      g.fillStyle = winter ? '#33503a' : '#2f4a2c';
      for (let i = 0; i < 600; i++) { const x = rnd() * w, y = 420 + rnd() * 90, s = 6 + rnd() * 10; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x - s * 0.6, y); g.lineTo(x + s * 0.6, y); g.fill(); }
      if (winter) { g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 6; i++) { const x = 600 + i * 520 + rnd() * 100; g.beginPath(); g.moveTo(x, 300); g.lineTo(x + 30, 300); g.lineTo(x + 120, 440); g.lineTo(x + 60, 440); g.fill(); } }
    } else if (desert) {                                              // mesas: flat tops and steep sides
      ridge(400, 6, 30, '#c9b28e', 3);
      const r2 = mulberry32(9);
      for (let i = 0; i < 9; i++) {
        const x = r2() * w, mw = 200 + r2() * 400, top = 260 + r2() * 90;
        g.fillStyle = i % 2 ? '#b56a43' : '#a85d3a'; g.beginPath(); g.moveTo(x - 40, 440); g.lineTo(x, top); g.lineTo(x + mw, top); g.lineTo(x + mw + 50, 440); g.fill();
        g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect(x, top + 16, mw, 8); g.fillRect(x, top + 40, mw, 5);
      }
      ridge(450, 5, 30, '#c7a26c', 4);
      g.fillStyle = '#6d7a48'; for (let i = 0; i < 500; i++) { g.beginPath(); g.ellipse(rnd() * w, 455 + rnd() * 50, 4 + rnd() * 6, 3, 0, 0, Math.PI * 2); g.fill(); }
    } else {                                                          // Texas Hill Country
      ridge(330, 18, 24, '#9db6c4', 5); ridge(380, 14, 24, '#7f9a6a', 6); ridge(430, 10, 24, '#6a8448', 8);
      g.fillStyle = '#3f5a2a'; for (let i = 0; i < 700; i++) { g.beginPath(); g.ellipse(rnd() * w, 430 + rnd() * 70, 8 + rnd() * 10, 5 + rnd() * 4, 0, 0, Math.PI * 2); g.fill(); }
    }
    if (kind.endsWith('city')) {                                       // a skyline (and, for Austin, the Capitol dome)
      const r2 = mulberry32(21);
      for (let i = 0; i < 46; i++) { const x = 1500 + r2() * 1300, bw = 30 + r2() * 60, bh = 50 + r2() * (i % 5 ? 140 : 230); g.fillStyle = ['#7f93a6', '#8ea0b2', '#6e8296'][i % 3]; g.fillRect(x, 430 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,.25)'; for (let y = 430 - bh + 8; y < 425; y += 10) g.fillRect(x + 4, y, bw - 8, 2); }
      if (kind.startsWith('hill')) { g.fillStyle = '#d8b9a6'; g.fillRect(1180, 380, 220, 50); g.beginPath(); g.arc(1290, 380, 46, Math.PI, 0); g.fill(); g.fillRect(1284, 300, 12, 40); }
    }
  });
}

// ================================================================== little shared pieces
function terrainMesh(x0, x1, z0, z1, NX, NZ, H, col) {
  const pos = [], cols = [], idx = [], c = new THREE.Color();
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = x0 + (x1 - x0) * i / NX, z = z0 + (z1 - z0) * j / NZ, h = H(x, z);
    pos.push(x, h, z); col(x, z, h, c); cols.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, PART_MAT); m.receiveShadow = true; m.castShadow = true; return m;
}
// Chaikin rounding of a closed or open polyline (x, z, and any other numbers carried along)
function chaikin(pts, closed, it = 3) {
  let p = pts;
  for (let k = 0; k < it; k++) {
    const q = [], n = p.length;
    if (!closed) q.push(p[0]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = p[i], b = p[(i + 1) % n];
      for (const t of [0.25, 0.75]) { const o = {}; for (const key of Object.keys(a)) o[key] = a[key] + (b[key] - a[key]) * t; q.push(o); }
    }
    if (!closed) q.push(p[n - 1]);
    p = q;
  }
  return p;
}
// a rail along a path that may climb: top and both sides (parts for mergeParts)
function rails(path, off, w, h, y) {
  const top = strip(path, off - w / 2, off + w / 2, y + h); top.deleteAttribute('uv');
  const side = (o) => {
    const pos = [], idx = [], P = path.P, n = P.length;
    for (let i = 0; i < n + (path.closed ? 1 : 0); i++) {
      const p = P[i % n], q = P[(i + 1) % n], r = P[(i - 1 + n) % n], dx = q.x - r.x, dz = q.z - r.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      pos.push(p.x + nx * o, y + p.y, p.z + nz * o, p.x + nx * o, y + h + p.y, p.z + nz * o);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  return [top, side(off - w / 2), side(off + w / 2)];
}
let _ballastMat = null;
const ballastMat = () => _ballastMat || (_ballastMat = new THREE.MeshStandardMaterial({ map: ballastTex(), roughness: 0.95 }));
function water(L, path, w, y = 0.0035) { const m = new THREE.Mesh(strip(path, -w / 2, w / 2, y), WATER_MAT); m.receiveShadow = true; L.add(m); return m; }
// a stadium loop of half-straight A and radius r: front straight (x = -r) runs +z; yOf(x, z) lifts it
function stadium(r, A, yOf = null, seg = 64) {
  const pts = [];
  for (let i = 0; i <= seg; i++) { const a = -HALF + (i / seg) * Math.PI; pts.push({ x: r * Math.sin(a), z: A + r * Math.cos(a) }); }
  for (let i = 0; i <= seg; i++) { const a = HALF + (i / seg) * Math.PI; pts.push({ x: r * Math.sin(a), z: -A + r * Math.cos(a) }); }
  if (yOf) for (const p of pts) p.y = yOf(p.x, p.z);
  return samplePath(pts, true, 0.02);
}
// distance from a point to a stadium line { r, A }
const lineDist = (ln, x, z) => (Math.abs(z) <= ln.A ? Math.abs(Math.abs(x) - ln.r) : Math.abs(Math.hypot(x, Math.abs(z) - ln.A) - ln.r));

// the scene builder every layout uses: P() collects parts, keep-out rectangles and lines for scattering scenery
function scene(seed) {
  const parts = [], rects = [], lines = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => parts.push({ geo, color, x, y, z, ry, rx, rz, sx, sy, sz });
  const keep = (x0, x1, z0, z1) => rects.push([x0, x1, z0, z1]);
  const free = (x, z, m = 0.05, lineGap = 0.1) => !rects.some(([a, b, c, d]) => x > a - m && x < b + m && z > c - m && z < d + m) && !lines.some((ln) => lineDist(ln, x, z) < lineGap);
  return { P, parts, rects, lines, keep, free, rnd: mulberry32(seed) };
}
// trees and people (1:48 unless said)
const oak = (S, x, y, z, s) => { S.P(CY(0.006 * s, 0.009 * s, 0.05 * s, 6), 0x5a4030, x, y + 0.025 * s, z); S.P(ICO(0.06 * s), [0x3f5a2a, 0x4a6a2e, 0x55702f][(x * 97 | 0) & 1 ? 1 : 0], x, y + 0.075 * s, z, x * 7, 0, 0, 1.25, 0.7, 1.15); };
const pine = (S, x, y, z, s, snow = false) => { S.P(CY(0.004 * s, 0.006 * s, 0.03 * s, 5), 0x4a3426, x, y + 0.015 * s, z); S.P(new THREE.ConeGeometry(0.04 * s, 0.15 * s, 7), (x * 53 | 0) & 1 ? 0x2f4f2a : 0x2a4a30, x, y + 0.1 * s, z); if (snow) S.P(new THREE.ConeGeometry(0.022 * s, 0.06 * s, 7), 0xf4f7fa, x, y + 0.155 * s, z); };
const aspenTree = (S, x, y, z, s, gold) => { S.P(CY(0.003 * s, 0.004 * s, 0.12 * s, 5), 0xe9e6dc, x, y + 0.06 * s, z); if (gold != null) S.P(ICO(0.035 * s), gold ? 0xe8b923 : 0x6f9a3a, x, y + 0.12 * s, z, x * 5, 0, 0, 0.9, 1.4, 0.9); };
const person = (S, x, y, z, c) => { S.P(CY(0.006, 0.007, 0.026, 6), c, x, y + 0.013, z); S.P(SPH(0.005, 6, 4), 0xe0b184, x, y + 0.031, z); };
// a tunnel mountain over the +z end of the loops (the Galveston layout's, with its colours and size as options)
function tunnelMountain(L, S, o) {
  const { hx, hz, A } = o, rs = o.lines.map((l) => l.r), z0 = A - 0.7, zP = A - 0.05;
  const H = (x, z) => {
    let h = o.peak * Math.exp(-((x - 0.2) ** 2) / 2.2 - ((z - (A + 0.9)) ** 2) / 1.1) + o.peak * 0.37 * Math.exp(-((x + 1.0) ** 2) / 0.4 - ((z - (A + 0.4)) ** 2) / 0.6);
    h += 0.04 * Math.sin(x * 7.1 + z * 3.3) + 0.03 * Math.sin(x * 13 - z * 9);
    if (o.flat) h = Math.min(h * 1.5, o.flat + 0.01 * Math.sin(x * 9 + z * 5));                     // a mesa: cut flat on top
    h *= smooth(z0, A - 0.12, z);
    for (const r of rs) for (const sx of [-1, 1]) { const d = Math.abs(x - sx * r); if (z < zP) h = Math.min(h, 0.012 + Math.max(0, d - 0.05) * 1.6); }
    h *= smooth(0, 0.18, Math.min(x + hx, hx - x, hz - z));
    return Math.max(0, h);
  };
  L.add(terrainMesh(-hx, hx, z0, hz, 44, 30, H, (x, z, h, c) => {
    const n = 0.5 + 0.5 * Math.sin(x * 41 + z * 23);
    if (o.col) o.col(h, n, c);
    else if (h > o.snow) c.setHex(0xeef0f2); else if (h > 0.3) c.setHex(n > 0.5 ? 0x7d756a : 0x6b6459); else if (h > 0.02) c.setHex(n > 0.4 ? 0x4f6b31 : 0x5a7738); else c.setHex(o.ground);
  }));
  for (const ln of o.lines) for (const sx of [-1, 1]) {                         // stone portals
    const x = sx * ln.r, w = ln.w || 0.085;
    S.P(B(w + 0.115, 0.2, 0.03), o.portal, x, 0.1, zP + 0.015);
    S.P(B(w, 0.11, 0.032), 0x0b0c0e, x, 0.055, zP + 0.014);
    S.P(new THREE.CylinderGeometry(w / 2, w / 2, 0.032, 16, 1, false, 0, Math.PI), 0x0b0c0e, x, 0.11, zP + 0.014, 0, HALF, -HALF);
    S.P(B(w + 0.135, 0.02, 0.04), o.portalCap || o.portal, x, 0.2, zP + 0.015);
  }
  for (let k = 0; k < (o.trees ?? 70); k++) {
    const x = -hx + 0.2 + S.rnd() * (hx * 2 - 0.4), z = A - 0.3 + S.rnd() * (hz - A + 0.1), h = H(x, z);
    if (h < 0.03 || h > (o.treeLine ?? 0.55)) continue;
    if (rs.some((r) => Math.abs(Math.abs(x) - r) < 0.08) && z < zP + 0.1) continue;
    if (o.treeOk && !o.treeOk(x, z)) continue;
    const s = 0.7 + S.rnd() * 0.6;
    if (o.tree) o.tree(x, h, z, s); else pine(S, x, h - 0.01, z, s, !!o.snowTrees);
  }
  S.keep(-hx, hx, A - 0.75, hz);
  return H;
}

// ================================================================== trains on a layout
function trainCars(L, id, n, K, fallback) {
  const mk = storeHooks().trainMake;
  let cars = null; try { cars = mk ? mk(id) : null; } catch (e) { cars = null; }
  if (!cars || !cars.length) cars = fallback();
  return cars.slice(0, n).map((car) => {
    const g = new THREE.Group(); g.add(car.group); g.scale.setScalar(K);
    const w = new THREE.Group(); w.rotation.order = 'YXZ'; w.add(bake(g)); L.add(w);
    return { obj: w, len: car.length * K, bs: (car.bogieSpacing || car.length * 0.7) * K };
  });
}
const FALLBACK = () => [buildRoadDiesel({ color: 0xf2c12e, accent: 0x17181b, number: '48' }), buildBoxcar(0x7a3b2e), buildCaboose(0xb3261e)];
function runTrains(trains) {
  const a = {}, b = {};
  const place = (tr) => {
    let s = tr.s;
    for (const c of tr.cars) {
      const sc = s - tr.dir * c.len / 2, f = sc + tr.dir * c.bs / 2, r = sc - tr.dir * c.bs / 2;
      tr.path.at(f, a); tr.path.at(r, b);
      c.obj.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.0085, (a.z + b.z) / 2);
      c.obj.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
      c.obj.rotation.x = -Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z));
      s -= tr.dir * (c.len + 0.6 / 48);
    }
  };
  for (const tr of trains) place(tr);
  let shown = true;
  return (dt, near) => {
    if (near !== shown) { shown = near; for (const tr of trains) for (const c of tr.cars) c.obj.visible = near; }
    if (!near) return;
    for (const tr of trains) { tr.s += tr.dir * tr.v * Math.min(dt, 0.1); place(tr); }
  };
}

// ================================================================== a model railway, from a theme
// th: { name, sub, fg, trim, backdrop, ground, patches, lines: [{ r, gauge, tie, yOf, train, cars, v, dir }],
//       mountain (options for tunnelMountain or null), build(ctx) -> update(dt) | null, station: { z, line } }
function railLayout(host, rect, face, th) {
  const T = makeTable(host, rect, face, th), { L, hx, hz } = T, K = 1 / 48;
  const S = scene(th.seed || 48), P = S.P, R1 = 1.8, A = hz - R1 - 0.3;
  P(B(hx * 2, 0.03, hz * 2), th.ground, 0, -0.015, 0);
  for (let k = 0; k < 70; k++) P(B(0.2 + S.rnd() * 0.5, 0.002, 0.2 + S.rnd() * 0.5), th.patches[k % th.patches.length], -hx + 0.3 + S.rnd() * (hx * 2 - 0.6), 0.001, -hz + 0.3 + S.rnd() * (hz * 2 - 0.6), S.rnd() * 3);
  const lines = th.lines.map((ln) => ({ ...ln, A, path: stadium(ln.r, A, ln.yOf || null) }));
  for (const ln of lines) {
    S.lines.push({ r: ln.r, A });
    const g = strip(ln.path, -ln.tie - 0.012, ln.tie + 0.012, 0.004, 1), m = new THREE.Mesh(g, ballastMat()); m.receiveShadow = true; L.add(m);
    for (const s of [-1, 1]) for (const rg of rails(ln.path, s * ln.gauge / 2, 0.003, 0.0045, 0.0045)) S.parts.push({ geo: rg, color: 0x8b8378 });
  }
  P(B(0.01, 0.002, 0.01), 0x000000, 0, -1, 0);
  const ctx = { T, L, S, P, hx, hz, A, R1, K, lines };
  if (th.mountain) ctx.H = tunnelMountain(L, S, { hx, hz, A, lines: lines.map((l) => ({ r: l.r, w: l.portalW })), ...th.mountain });
  // the station: a platform along the inner line's front straight, a depot, lamps and people waiting
  if (th.station) {
    const ln = lines[th.station.line ?? lines.length - 1], stZ = th.station.z, stX = -ln.r + 0.12, st = th.station;
    P(B(0.1, 0.025, 1.3), 0xb8b2a6, stX, 0.0125, stZ); P(B(0.006, 0.026, 1.3), 0xf2c12e, stX - 0.045, 0.013, stZ);
    P(B(0.13, 0.08, 0.36), st.wall || 0xc9a77a, stX + 0.14, 0.04, stZ); P(new THREE.CylinderGeometry(0.001, 0.13, 0.05, 4), st.roof || 0x5a3a2c, stX + 0.14, 0.105, stZ, Math.PI / 4, 0, 0, 1, 1, 2.9);
    P(B(0.2, 0.006, 0.6), st.roof || 0x5a3a2c, stX + 0.02, 0.085, stZ);
    for (const dz of [-0.28, 0, 0.28]) P(B(0.006, 0.06, 0.006), 0x2b2f36, stX + 0.02, 0.055, stZ + dz);
    for (let k = 0; k < 12; k++) person(S, stX - 0.02 + S.rnd() * 0.05, 0.025, stZ - 0.55 + S.rnd() * 1.1, PEOPLE[k % PEOPLE.length]);
    S.keep(stX - 0.06, stX + 0.22, stZ - 0.66, stZ + 0.66);
  }
  const anim = th.build ? th.build(ctx) : null;
  // trees in what is left, of the theme's kind
  for (let k = 0; k < (th.trees ?? 140); k++) {
    const x = -hx + 0.1 + S.rnd() * (hx * 2 - 0.2), z = -hz + 0.12 + S.rnd() * (hz * 2 - 0.24);
    if (!S.free(x, z, 0.04, 0.1)) continue;
    th.tree(S, x, z, 0.7 + S.rnd() * 0.7);
  }
  const m = new THREE.Mesh(mergeParts(S.parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; L.add(m);
  T.finish();
  const trains = lines.map((ln, i) => ({ path: ln.path, s: i ? ln.path.total / 2 - 1.5 : ln.path.total - 4.2, v: ln.v, dir: ln.dir, cars: trainCars(L, ln.train, ln.cars, K, FALLBACK) }));
  const move = runTrains(trains);
  return {
    spot: { ...T.spotAt, r: 3.2, label: th.label, use: (c) => c.toast(th.toast, 6500) }, group: T.G, trains,
    update(dt, near) { L.visible = near; move(dt, near); if (near && anim) anim(dt); },
  };
}

// ================================================================== a model airport, from a theme
const liveryNamed = (name) => {
  const item = Object.values(SHOP_ITEMS).find((x) => x.look === 'plane' && x.name === name + ' Model Jet');
  return item ? jetLivery(item) : { name, body: 0xf2efe6, belly: 0xc9ccd2, cheat: 0x1f4d7a, tail: 0x1f4d7a, label: '', emblem: '', fg: '#ffffff' };
};
const jetNamed = (name, type) => buildJetliner(type ? (JET_TYPES.find((t) => t.typeName === type) || JET_TYPES[0]).spec : jetTypeOf(name), liveryNamed(name));
// th: { name, sub, fg, trim, backdrop, ground, patches, Y0 (height of the airfield), rwInset, rwL, gates: [names],
//       flyers: [() => Object3D at real size], ground(ctx) for the land (else flat), build(ctx) -> update(dt) }
function airLayout(host, rect, face, th) {
  const T = makeTable(host, rect, face, th), { L, hx, hz } = T, K = 1 / 150;
  const S = scene(th.seed || 150), P = S.P, Y = th.Y0 || 0;
  const rwX = -hx + (th.rwInset || 0.42), rwW = 45 * K * 1.6, rwL = th.rwL || hz * 2 - 0.7;
  const twX = rwX + 0.32, twW = 23 * K * 1.6;
  const apX0 = twX + twW / 2 + 0.03, apX1 = apX0 + 1.05, apZ0 = th.apZ ? th.apZ[0] : -3.6, apZ1 = th.apZ ? th.apZ[1] : 3.6, tX = apX1 + 0.22;
  const ctx = { T, L, S, P, hx, hz, K, Y, rwX, rwW, rwL, twX, apX0, apX1, apZ0, apZ1, tX };
  if (th.land) th.land(ctx); else {
    P(B(hx * 2, 0.03, hz * 2), th.ground, 0, -0.015, 0);
    for (let k = 0; k < 40; k++) P(B(0.3 + S.rnd() * 0.6, 0.002, 0.3 + S.rnd() * 0.6), th.patches[k % th.patches.length], -hx + S.rnd() * hx * 2, 0.001, -hz + S.rnd() * hz * 2, S.rnd() * 3);
  }
  // runway, shoulders, approach lights, taxiway and links
  P(B(rwW + 0.06, 0.004, rwL + 0.08), th.shoulder || 0x8a8a7e, rwX, Y + 0.002, 0);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(rwL, rwW), new THREE.MeshStandardMaterial({ map: runwayTex(), roughness: 0.85 }));
  rw.rotation.set(-HALF, 0, HALF); rw.position.set(rwX, Y + 0.0045, 0); rw.receiveShadow = true; L.add(rw);
  for (const e of [-1, 1]) for (let k = 1; k <= (th.approach ?? 5); k++) P(B(0.008, 0.008, 0.008), 0xfff4c8, rwX, Y + 0.006, e * (rwL / 2 + k * 0.05));
  P(B(twW, 0.004, rwL - 0.4), 0x55575c, twX, Y + 0.0025, 0); P(B(0.003, 0.0045, rwL - 0.4), 0xf2c12e, twX, Y + 0.0035, 0);
  for (const z of [-rwL / 2 + 0.25, -1.2, 1.6, rwL / 2 - 0.25]) { P(B(twX - rwX, 0.004, twW), 0x55575c, (rwX + twX) / 2, Y + 0.0028, z); P(B(twX - rwX, 0.0045, 0.003), 0xf2c12e, (rwX + twX) / 2, Y + 0.0036, z); }
  // the apron and the terminal with its jet bridges, the jets at the gates
  P(B(apX1 - apX0, 0.004, apZ1 - apZ0), 0x9a9b97, (apX0 + apX1) / 2, Y + 0.003, (apZ0 + apZ1) / 2);
  P(B(0.32, 0.0045, apZ1 - apZ0 + 0.4), 0x55575c, apX0, Y + 0.0031, (apZ0 + apZ1) / 2);
  const tz = (apZ0 + apZ1) / 2, tl = apZ1 - apZ0 - 0.2;
  P(B(0.42, 0.1, tl), th.terminal || 0xe6e4de, tX, Y + 0.05, tz); P(B(0.44, 0.012, tl + 0.02), th.terminalRoof || 0x8a8f96, tX, Y + 0.106, tz);
  P(B(0.006, 0.05, tl - 0.1), 0x2e4a5e, tX - 0.212, Y + 0.06, tz);
  for (let z = apZ0; z <= apZ1; z += 0.5) P(B(0.004, 0.1, 0.006), 0x8a8f96, tX - 0.214, Y + 0.05, z);
  const jetsG = new THREE.Group(), n = th.gates.length, gap = (apZ1 - apZ0 - 0.6) / n;
  th.gates.forEach(([name, type], k) => {
    const z = apZ0 + 0.3 + gap * (k + 0.4);
    P(B(0.18, 0.016, 0.022), 0xd8dbe0, tX - 0.3, Y + 0.032, z + 0.08, 0.2); P(B(0.006, 0.026, 0.006), 0x8a8f96, tX - 0.37, Y + 0.013, z + 0.1);
    P(B(0.003, 0.0045, 0.5), 0xf2c12e, tX - 0.62, Y + 0.0036, z);
    const jet = jetNamed(name, type), L2 = (type ? (JET_TYPES.find((t) => t.typeName === type) || JET_TYPES[0]).spec : jetTypeOf(name)).L;
    jet.scale.setScalar(K); jet.position.set(tX - 0.32 - L2 * K / 2 - 0.02, Y + 0.0045, z); jet.rotation.y = -HALF; jetsG.add(jet);
    P(B(0.022, 0.012, 0.012), 0xf2c12e, tX - 0.42, Y + 0.01, z - 0.2); P(B(0.02, 0.01, 0.03), 0x8a8f96, tX - 0.42, Y + 0.009, z - 0.24);
  });
  L.add(bake(jetsG));
  const towZ = th.towerZ ?? apZ0 - 0.45;
  P(CY(0.03, 0.04, 0.38, 14), 0xdfe2e6, tX + 0.1, Y + 0.19, towZ); P(CY(0.07, 0.05, 0.06, 16), 0x2e4a5e, tX + 0.1, Y + 0.41, towZ); P(CY(0.075, 0.075, 0.01, 16), 0xe6e4de, tX + 0.1, Y + 0.445, towZ);
  P(SPH(0.012), 0xf4f4f4, tX + 0.1, Y + 0.46, towZ);
  S.keep(rwX - rwW / 2 - 0.12, tX + 0.3, -rwL / 2 - 0.1, rwL / 2 + 0.1);
  if (th.windsock !== false) { P(CY(0.002, 0.002, 0.08, 6), 0xdfe2e6, rwX - rwW / 2 - 0.06, Y + 0.04, 2.6); P(new THREE.ConeGeometry(0.008, 0.035, 10, 1, true), 0xff7a00, rwX - rwW / 2 - 0.06 + 0.016, Y + 0.078, 2.6, 0, 0, HALF); }
  const anim = th.build ? th.build(ctx) : null;
  const m = new THREE.Mesh(mergeParts(S.parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; L.add(m);
  T.finish();
  // ---- the two that fly: taxi out, take off toward +z, round over the back, back along the backdrop, land ----
  const yAir = Y + (th.yAir || 0.9), zA = rwL / 2, zB = -rwL / 2;
  const route = [
    { x: twX, y: Y, z: 1.6, v: 0.12 }, { x: twX, y: Y, z: zB + 0.45, v: 0.12 }, { x: rwX + 0.02, y: Y, z: zB + 0.25, v: 0.08 },
    { x: rwX, y: Y, z: zB + 0.35, v: 0.1 }, { x: rwX, y: Y, z: zB + 3.2, v: 0.9 }, { x: rwX, y: Y + 0.03, z: zB + 5.0, v: 1.0 }, { x: rwX + 0.05, y: Y + 0.3, z: zA - 1.6, v: 1.0 },
    { x: rwX + 0.5, y: yAir * 0.85, z: zA + 0.4, v: 0.95 }, { x: 0.3, y: yAir, z: zA + 1.1, v: 0.9 }, { x: hx - 0.25, y: yAir, z: zA + 0.2, v: 0.9 },
    { x: hx - 0.2, y: yAir + 0.05, z: zA - 2.2, v: 0.9 }, { x: hx - 0.2, y: yAir + 0.05, z: zB + 2.2, v: 0.9 },
    { x: hx - 0.3, y: yAir, z: zB - 0.3, v: 0.85 }, { x: 0.2, y: yAir * 0.9, z: zB - 1.1, v: 0.8 }, { x: rwX - 0.3, y: Y + (yAir - Y) * 0.6, z: zB - 0.6, v: 0.75 },
    { x: rwX - 0.02, y: Y + 0.38, z: zB + 1.0, v: 0.7 }, { x: rwX, y: Y + 0.05, z: zB + 3.0, v: 0.62 }, { x: rwX, y: Y, z: zB + 3.7, v: 0.55 },
    { x: rwX, y: Y, z: 0.9, v: 0.2 }, { x: rwX + 0.05, y: Y, z: 1.45, v: 0.1 }, { x: twX - 0.03, y: Y, z: 1.6, v: 0.1 },
  ];
  const pts = chaikin(route, true, 3);
  const fine = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), k = Math.max(1, Math.ceil(d / 0.02)); for (let j = 0; j < k; j++) { const t = j / k; fine.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, z: p.z + (q.z - p.z) * t, v: p.v + (q.v - p.v) * t }); } }
  const tA = [0]; for (let i = 1; i <= fine.length; i++) { const p = fine[i - 1], q = fine[i % fine.length], d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); tA.push(tA[i - 1] + d / Math.max(0.05, (p.v + q.v) / 2)); }
  const loopT = tA[fine.length], N = fine.length;
  const poseAt = (t, out) => {
    t = ((t % loopT) + loopT) % loopT; let lo = 0, hi = N - 1; while (lo < hi) { const m2 = (lo + hi + 1) >> 1; if (tA[m2] <= t) lo = m2; else hi = m2 - 1; }
    const p = fine[lo], q = fine[(lo + 1) % N], u = (t - tA[lo]) / Math.max(1e-6, tA[lo + 1] - tA[lo]);
    out.x = p.x + (q.x - p.x) * u; out.y = p.y + (q.y - p.y) * u; out.z = p.z + (q.z - p.z) * u;
    out.yaw = Math.atan2(q.x - p.x, q.z - p.z); out.pitch = -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z) || 1e-6);
    const a1 = fine[(lo + 3) % N], a2 = fine[(lo + 6) % N], b1 = fine[(lo - 3 + N) % N], b2 = fine[(lo - 6 + N) % N];
    let dy = Math.atan2(a2.x - a1.x, a2.z - a1.z) - Math.atan2(b1.x - b2.x, b1.z - b2.z); while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    out.bank = out.y > Y + 0.05 ? Math.max(-0.5, Math.min(0.5, -dy * 2.2)) : 0;
    return out;
  };
  const flyers = th.flyers.map((mk, k) => {
    const g = new THREE.Group(); const o = mk(); o.scale.multiplyScalar(K); g.add(o);
    const w = new THREE.Group(); w.rotation.order = 'YXZ'; w.add(bake(g)); L.add(w);
    return { obj: w, t: k * loopT / th.flyers.length };
  });
  const q = {};
  const pose = () => { for (const f of flyers) { poseAt(f.t, q); f.obj.position.set(q.x, q.y + 0.0045, q.z); f.obj.rotation.set(q.pitch, q.yaw, q.bank); } };
  pose();
  let shown = true;
  return {
    spot: { ...T.spotAt, r: 3.2, label: th.label, use: (c) => c.toast(th.toast, 6500) }, group: T.G, flyers,
    update(dt, near) {
      L.visible = near;
      if (near !== shown) { shown = near; for (const f of flyers) f.obj.visible = near; }
      if (!near) return;
      for (const f of flyers) f.t += Math.min(dt, 0.1);
      pose(); if (anim) anim(dt);
    },
  };
}

// ================================================================== landmark pieces
// a through-truss bridge along z over [z0, z1], centred on x, w wide (outside to outside), h high
function trussBridge(S, x, z0, z1, w, h, col) {
  const P = S.P, len = z1 - z0, zc = (z0 + z1) / 2, panels = Math.max(4, Math.round(len / 0.07)), pl = len / panels;
  P(B(w, 0.008, len), 0x4a4f57, x, -0.001, zc);
  for (const s of [-1, 1]) {
    const sx = x + s * w / 2;
    P(B(0.008, 0.01, len), col, sx, 0.01, zc); P(B(0.008, 0.008, len - pl * 2), col, sx, h, zc);
    for (let i = 0; i <= panels; i++) {
      const z = z0 + i * pl, top = i > 0 && i < panels;
      if (top) P(B(0.005, h, 0.005), col, sx, h / 2, z);
      if (i < panels) {                                                     // diagonals, the end posts sloped
        const ang = Math.atan2(pl, h), dl = Math.hypot(pl, h);
        P(B(0.004, dl, 0.004), col, sx, h / 2, z + pl / 2, 0, (i < panels / 2 ? 1 : -1) * ang);
      }
    }
  }
  for (let i = 1; i < panels; i += 2) P(B(w, 0.005, 0.005), col, x, h, z0 + i * pl);                   // top bracing
  for (const z of [z0 + pl, z1 - pl]) P(B(w, 0.02, 0.005), col, x, h - 0.01, z);
  for (const z of [z0, z1]) P(B(w + 0.03, 0.04, 0.05), 0xa39a8a, x, -0.02, z);                          // stone abutments
}
// a gabled house (w across x, d along z); roof a 4-sided pyramid squashed to a ridge
function house(S, x, y, z, w, d, h, wall, roof, ry = 0, snow = false) {
  S.P(B(w, h, d), wall, x, y + h / 2, z, ry);
  S.P(new THREE.CylinderGeometry(0.001, w * 0.72, h * 0.6, 4, 1), snow ? 0xf2f5f8 : roof, x, y + h + h * 0.3, z, ry + Math.PI / 4, 0, 0, 1, 1, d / w);
  for (let k = 0; k < 2; k++) S.P(B(w * 0.2, h * 0.22, 0.003), snow ? 0xffd77a : 0x23303c, x - w * 0.22 + k * w * 0.44, y + h * 0.58, z - d / 2 - 0.002, ry);
}
// a glass tower (forced perspective, about 1:250)
function tower(S, x, z, w, d, h, tint) {
  S.P(B(w, h, d), tint, x, h / 2, z);
  for (let y = 0.03; y < h - 0.01; y += 0.03) S.P(B(w + 0.002, 0.004, d + 0.002), 0xc9d3dc, x, y, z);
  S.P(B(w * 0.6, 0.02, d * 0.6), 0x4a4f57, x, h + 0.01, z);
}

// ================================================================== THE FOUR PLACES
const AUSTIN_RAIL = {
  name: 'CAPITOL LIMITED MODEL RAILROAD', sub: 'O SCALE 1:48 · HILL COUNTRY LINE · TWO TRAINS RUNNING', fg: '#f0e6c8', trim: 0xd9b13b, backdrop: 'hill-city', seed: 512,
  ground: 0x7d8c45, patches: [0x748540, 0x87964c, 0x6f7f3d, 0x95a058],
  lines: [{ r: 1.8, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'daylight', cars: 4, v: 0.42, dir: 1 }, { r: 1.69, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'tesla', cars: 4, v: 0.3, dir: -1 }],
  station: { z: -1.7, wall: 0xd8c3a0, roof: 0x7a3a2a },
  label: '🚂 Capitol Limited model railroad: the Hill Country in O scale. Press E.',
  toast: '🚂 The Daylight and the Volt Motors Car Train run all day: over the Colorado River on two steel bridges, past the Capitol and round the little race track. Both are for sale in the CAPITOL LIMITED train shop past security.',
  tree: (S, x, z, s) => oak(S, x, 0, z, s),
  build(c) {
    const { S, P, L, hx, A } = c;
    // the Colorado River right across the table, and a truss bridge carrying both lines over it on each side
    const zR = 0.5, path = samplePath([{ x: -hx, z: zR - 0.1 }, { x: -1.0, z: zR + 0.05 }, { x: 0, z: zR - 0.08 }, { x: 1.0, z: zR + 0.06 }, { x: hx, z: zR }], false, 0.02);
    P(B(hx * 2, 0.002, 0.56), 0xb39a70, 0, 0.0008, zR); water(L, path, 0.42);
    for (const sx of [-1, 1]) trussBridge(S, sx * 1.745, zR - 0.34, zR + 0.34, 0.24, 0.125, 0x5c6f7d);
    S.keep(-hx, hx, zR - 0.32, zR + 0.32);
    // the Capitol (pink granite, the dome and its lantern) at the head of Congress Avenue, downtown round it
    const cx = 0.25, cz = -3.6, PINK = 0xd9ab95;
    P(B(0.7, 0.003, 1.2), 0x6f9a3a, cx, 0.002, cz);                                  // the grounds
    P(B(0.04, 0.0035, 3.3), 0x55575c, cx - 0.5, 0.002, cz + 1.75);                    // Congress Avenue to the river
    P(B(0.28, 0.13, 0.95), PINK, cx, 0.065, cz); P(B(0.36, 0.16, 0.3), PINK, cx, 0.08, cz);      // wings and centre block
    P(B(0.29, 0.01, 0.96), 0x8a7a70, cx, 0.135, cz); P(B(0.37, 0.01, 0.31), 0x8a7a70, cx, 0.165, cz);
    for (let k = 0; k < 8; k++) P(B(0.004, 0.06, 0.18), 0x2b3440, cx - 0.141, 0.07, cz - 0.42 + k * 0.12);   // windows
    P(new THREE.CylinderGeometry(0.001, 0.12, 0.05, 3, 1), PINK, cx - 0.2, 0.19, cz, 0, 0, HALF);          // portico
    for (let k = 0; k < 4; k++) P(CY(0.006, 0.006, 0.13, 8), 0xe9d6c8, cx - 0.21, 0.065, cz - 0.06 + k * 0.04);
    P(CY(0.085, 0.085, 0.07, 24), PINK, cx, 0.2, cz); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; P(CY(0.004, 0.004, 0.06, 6), 0xf0e2d8, cx + Math.cos(a) * 0.09, 0.2, cz + Math.sin(a) * 0.09); }
    P(new THREE.SphereGeometry(0.085, 24, 12, 0, Math.PI * 2, 0, HALF), 0xe3c6b6, cx, 0.235, cz, 0, 0, 0, 1, 1.25, 1);
    P(CY(0.016, 0.02, 0.05, 12), 0xf0e2d8, cx, 0.36, cz); P(SPH(0.012), 0xd9b13b, cx, 0.395, cz);
    const TINT = [0x5f7f99, 0x7a8fa3, 0x6a8296, 0x8fa4b4];
    [[0.9, -4.6, 0.16, 0.5], [1.1, -3.9, 0.14, 0.38], [0.95, -2.9, 0.18, 0.62], [1.15, -2.2, 0.13, 0.33], [0.85, -1.7, 0.15, 0.45], [-0.6, -4.5, 0.14, 0.3], [-0.75, -2.6, 0.17, 0.42], [-0.55, -1.6, 0.12, 0.28], [-0.9, -3.7, 0.12, 0.24]]
      .forEach(([x, z, w, h], k) => tower(S, x, z, w, w * 1.1, h, TINT[k % 4]));
    S.keep(-1.05, 1.3, -4.9, -1.35);
    // the circuit at the +z end inside the loops: a twisting track, red and white kerbs, the red tower, a grandstand
    const circ = samplePath(chaikin([{ x: -1.2, z: 1.3 }, { x: -1.2, z: 3.8 }, { x: -0.8, z: 4.4 }, { x: -0.2, z: 4.0 }, { x: 0.3, z: 4.8 }, { x: 1.15, z: 4.4 }, { x: 1.2, z: 2.9 }, { x: 0.6, z: 2.4 }, { x: 0.9, z: 1.5 }, { x: 0.4, z: 1.2 }], true, 3), true, 0.01);
    const asphalt = new THREE.Mesh(strip(circ, -0.055, 0.055, 0.003), new THREE.MeshStandardMaterial({ color: 0x3b3d41, roughness: 0.9 })); asphalt.receiveShadow = true; L.add(asphalt);
    for (const s of [-1, 1]) { const kerb = new THREE.Mesh(strip(circ, s * 0.055, s * 0.065, 0.0032, 0.04), new THREE.MeshStandardMaterial({ map: kerbTex(), roughness: 0.8 })); L.add(kerb); }
    P(B(0.11, 0.0036, 0.012), 0xf2f2f2, -1.2, 0.003, 2.2);                          // start line
    P(B(0.12, 0.06, 0.9), 0x9aa1aa, -1.36, 0.03, 2.4); for (let k = 0; k < 5; k++) P(B(0.02, 0.012, 0.88), PEOPLE[k], -1.38 + k * 0.024, 0.065 + k * 0.012, 2.4);   // grandstand
    P(B(0.14, 0.006, 0.95), 0xf4f4f4, -1.37, 0.14, 2.4);
    const tx = 0.15, tzz = 3.2;                                                     // the tower: a red veil of curved legs round a lift shaft
    P(CY(0.012, 0.016, 0.42, 12), 0xdedede, tx, 0.21, tzz); P(CY(0.06, 0.05, 0.02, 20), 0x2e4a5e, tx, 0.41, tzz); P(CY(0.065, 0.065, 0.008, 20), 0xdedede, tx, 0.425, tzz);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; for (let j = 0; j < 4; j++) { const y = 0.05 + j * 0.1, r = 0.1 - j * 0.02; P(B(0.005, 0.105, 0.005), 0xc8102e, tx + Math.cos(a) * r, y, tzz + Math.sin(a) * r, 0, Math.sin(a) * 0.2, -Math.cos(a) * 0.2); } }
    S.keep(-1.45, 1.3, 1.05, 5.0);
    const cars = [[0xdc0000, 16], [0xff8000, 4], [0x00a19b, 63]].map(([col, num]) => {
      const car = buildF1Car({ base: col, accent: 0xffffff, number: num }), g = new THREE.Group(); car.scale.setScalar(1 / 48); g.add(car);
      const w = new THREE.Group(); w.add(bake(g)); L.add(w); return w;
    });
    const q = {}; let t = 0;
    return (dt) => { t += Math.min(dt, 0.1); cars.forEach((w, k) => { circ.at(t * 0.55 + k * circ.total / 3, q); w.position.set(q.x, 0.004, q.z); w.rotation.y = q.yaw; }); };
  },
};
const kerbTex = () => canvasTex('mh-kerb', 64, 8, (g) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#f2f2f2' : '#c8102e'; g.fillRect(i * 16, 0, 16, 8); } }, true);

const SA_RAIL = {
  name: 'ALAMO DEPOT MODEL RAILROAD', sub: 'O SCALE 1:48 · SOUTH TEXAS LINE · TWO TRAINS RUNNING', fg: '#ffe2b8', trim: 0xd9811a, backdrop: 'desert', seed: 210,
  ground: 0xc4a06a, patches: [0xb8925a, 0xd2b27a, 0xbfa070, 0xa99a62],
  lines: [{ r: 1.8, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'runner', cars: 4, v: 0.4, dir: 1 }, { r: 1.69, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'heb', cars: 5, v: 0.3, dir: -1 }],
  station: { z: 1.4, wall: 0xeadcc0, roof: 0xa84a2c },
  mountain: { peak: 0.95, flat: 0.5, snow: 9, portal: 0xc9a27a, portalCap: 0xa84a2c, ground: 0xc4a06a, trees: 0,
    col: (h, n, c) => { if (h > 0.48) c.setHex(n > 0.5 ? 0x9a8a5a : 0x8a7a4e); else if (h > 0.03) c.setHex([0xb5653a, 0xc9814e, 0xa85a34, 0xbd7448][Math.floor(h * 22) % 4]); else c.setHex(0xc4a06a); } },
  label: '🚂 Alamo Depot model railroad: South Texas in O scale. Press E.',
  toast: '🚂 The Desert Runner and the H-E-B Grocery Express run past the Alamo, the River Walk boats and through the mesa. Both are for sale in the ALAMO DEPOT train shop past security.',
  trees: 160,
  tree: (S, x, z, s) => {                                                         // brush country: prickly pear, yucca, mesquite
    const k = S.rnd();
    if (k < 0.4) { for (let i = 0; i < 4; i++) S.P(SPH(0.018 * s, 8, 6), 0x5f8a3a, x + (i % 2 - 0.5) * 0.02 * s, 0.015 * s + (i > 1 ? 0.025 * s : 0), z + (i - 1.5) * 0.008 * s, i, 0, 0.4, 1, 1.2, 0.35); }
    else if (k < 0.65) { S.P(CY(0.003, 0.004, 0.05 * s, 5), 0x6a5a40, x, 0.025 * s, z); S.P(ICO(0.022 * s), 0x7a8a4a, x, 0.06 * s, z, 0, 0, 0, 1, 1.4, 1); }
    else { S.P(CY(0.004 * s, 0.006 * s, 0.05 * s, 5), 0x5a4030, x, 0.025 * s, z); S.P(ICO(0.05 * s), 0x6f7f3a, x, 0.07 * s, z, x * 3, 0, 0, 1.3, 0.55, 1.2); }
  },
  build(c) {
    const { S, P, L } = c;
    // the Alamo: the church's front with its curved parapet, the long barrack, the plaza
    const ax = 0.15, az = -3.9, W = 0.375, LIME = 0xd9c9a3;
    P(B(1.1, 0.003, 1.4), 0xd6c9a8, ax - 0.15, 0.002, az + 0.2);
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, 0.17); sh.lineTo(0.1, 0.17);
    sh.bezierCurveTo(0.085, 0.17, 0.08, 0.215, 0.05, 0.215); sh.lineTo(-0.05, 0.215); sh.bezierCurveTo(-0.08, 0.215, -0.085, 0.17, -0.1, 0.17); sh.lineTo(-W / 2, 0.17); sh.closePath();
    const fac = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false }); fac.rotateY(-HALF);
    P(fac, LIME, ax - 0.27, 0, az); P(B(0.55, 0.165, W - 0.02), 0xcfbf98, ax, 0.0825, az);
    P(B(0.004, 0.1, 0.07), 0x3a2a1c, ax - 0.307, 0.05, az); P(CY(0.035, 0.035, 0.004, 16, 1, false, 0, Math.PI), 0x3a2a1c, ax - 0.307, 0.1, az, 0, 0, HALF);
    for (const s of [-1, 1]) for (const dz of [0.055, 0.09]) P(CY(0.006, 0.006, 0.1, 8), 0xe6d8b6, ax - 0.312, 0.05, az + s * dz);
    for (const s of [-1, 1]) P(B(0.006, 0.04, 0.025), 0x6a5a40, ax - 0.31, 0.13, az + s * 0.072);
    P(B(0.12, 0.1, 0.6), 0xcdbd96, ax - 0.55, 0.05, az + 0.55); P(B(0.13, 0.008, 0.61), 0x9a8a6a, ax - 0.55, 0.104, az + 0.55);   // long barrack
    for (let k = 0; k < 8; k++) person(S, ax - 0.5 + S.rnd() * 0.15, 0.003, az - 0.4 + S.rnd() * 0.5, PEOPLE[k]);
    S.keep(ax - 0.7, ax + 0.35, az - 0.5, az + 0.9);
    // the River Walk: a loop of river round an island of hotels, stone banks, umbrellas, cypress trees, tour boats going round
    const rv = samplePath(chaikin([{ x: -1.1, z: -1.9 }, { x: -0.2, z: -2.3 }, { x: 0.9, z: -1.9 }, { x: 1.2, z: -0.9 }, { x: 0.6, z: 0.0 }, { x: -0.3, z: -0.3 }, { x: -1.2, z: -0.8 }], true, 3), true, 0.02);
    water(L, rv, 0.13);
    for (const s of [-1, 1]) { const bank = new THREE.Mesh(strip(rv, s * 0.065, s * 0.1, 0.005), new THREE.MeshStandardMaterial({ color: 0xc9b48c, roughness: 0.9 })); bank.receiveShadow = true; L.add(bank); }
    const q = {};
    for (let k = 0; k < 26; k++) {
      rv.at(k / 26 * rv.total, q); const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw), side = k % 2 ? 1 : -1;
      if (k % 3) P(new THREE.ConeGeometry(0.035, 0.02, 10), PEOPLE[k % PEOPLE.length], q.x + nx * side * 0.14, 0.05, q.z + nz * side * 0.14);
      else { P(CY(0.004, 0.005, 0.04, 5), 0x5a4030, q.x + nx * side * 0.13, 0.02, q.z + nz * side * 0.13); P(new THREE.ConeGeometry(0.03, 0.14, 8), 0x3f5a2e, q.x + nx * side * 0.13, 0.1, q.z + nz * side * 0.13); }
    }
    [[0.15, -1.2, 0.2, 0.24, 0.18], [-0.45, -1.15, 0.16, 0.2, 0.12], [0.55, -1.0, 0.14, 0.18, 0.1]].forEach(([x, z, w, d, h], k) => { P(B(w, h, d), [0xd9b48c, 0xe6d8b6, 0xc98a62][k], x, h / 2, z); P(B(w + 0.01, 0.01, d + 0.01), 0x8a5a3a, x, h + 0.005, z); });
    S.keep(-1.4, 1.42, -2.5, 0.2);
    const boats = [0, 1, 2].map((k) => { const parts = [{ geo: B(0.04, 0.012, 0.13), color: 0x2e7d46, y: 0.006 }, { geo: B(0.042, 0.004, 0.11), color: 0xf2efe6, y: 0.04 }, ...[-0.045, 0.045].flatMap((z) => [-1, 1].map((s) => ({ geo: B(0.002, 0.026, 0.002), color: 0x2b2f36, x: s * 0.018, y: 0.025, z })))];
      for (let i = 0; i < 6; i++) parts.push({ geo: SPH(0.005, 6, 4), color: 0xe0b184, x: (i % 2 - 0.5) * 0.02, y: 0.022, z: -0.04 + (i >> 1) * 0.035 });
      const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; L.add(m); return { m, s: k * rv.total / 3 }; });
    // the windmill pumping into its tank, longhorns at the trough, a ranch house
    const wx = -0.75, wz = 2.7;
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) P(B(0.004, 0.28, 0.004), 0x8a8f96, wx + a * 0.025, 0.14, wz + b * 0.025, 0, b * 0.08, -a * 0.08);
    P(B(0.02, 0.02, 0.01), 0x6a6f76, wx, 0.285, wz); P(B(0.004, 0.05, 0.09), 0xc8102e, wx + 0.035, 0.29, wz);          // head and tail vane
    const rotor = new THREE.Group(); rotor.position.set(wx - 0.015, 0.285, wz); L.add(rotor);
    const bl = new THREE.Mesh(mergeParts(Array.from({ length: 14 }, (_, k) => { const a = k / 14 * Math.PI * 2; return { geo: B(0.002, 0.034, 0.014), color: 0xdfe2e6, y: Math.cos(a) * 0.024, z: Math.sin(a) * 0.024, rx: a }; })), PART_MAT);
    rotor.add(bl);
    P(CY(0.06, 0.06, 0.05, 20), 0x8a8f96, wx + 0.15, 0.025, wz + 0.05); P(B(0.18, 0.015, 0.03), 0x8a8f96, wx + 0.05, 0.008, wz - 0.12);
    for (let k = 0; k < 5; k++) { const x = wx + 0.0 + k * 0.035, z = wz - 0.16 - (k % 2) * 0.03, col = [0x8a5a3a, 0xe8e2d4, 0x5a3a2a][k % 3];
      P(B(0.012, 0.014, 0.034), col, x, 0.02, z); P(B(0.01, 0.01, 0.012), col, x, 0.026, z - 0.022); P(B(0.03, 0.002, 0.002), 0xe8e2d4, x, 0.03, z - 0.026);
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) P(B(0.003, 0.014, 0.003), col, x + a * 0.004, 0.007, z + b * 0.012); }
    house(S, wx + 0.55, 0, wz + 0.2, 0.2, 0.16, 0.08, 0xeadcc0, 0x8a3a2a);
    S.keep(wx - 0.12, wx + 0.7, wz - 0.25, wz + 0.35);
    return (dt) => { bl.rotation.x += dt * 2.2; for (const b of boats) { b.s += dt * 0.12; rv.at(b.s, q); b.m.position.set(q.x, 0.0015, q.z); b.m.rotation.y = q.yaw; } };
  },
};

// Telluride: the outer line climbs at the -z end onto a curved trestle; the inner line (the Goose) stays down
const TELL_GH = 0.2;
const TELL_RAIL = {
  name: 'NARROW GAUGE MODEL RAILROAD', sub: 'On3 · 1:48 · SAN JUAN LINE · TRESTLE AND TUNNEL', fg: '#f6e7c1', trim: 0xa0522d, backdrop: 'peaks', seed: 3,
  ground: 0x5f7a3c, patches: [0x56703a, 0x6a8444, 0x4f6a36, 0x7a8a4a],
  lines: [
    { r: 1.8, gauge: 0.9144 / 48, tie: 0.9 / 48, portalW: 0.07, train: 'durango', cars: 4, v: 0.3, dir: 1, yOf: (x, z) => TELL_GH * smooth(-1.4, -5.0, z) },
    { r: 1.2, gauge: 0.9144 / 48, tie: 0.9 / 48, portalW: 0.07, train: 'goose', cars: 1, v: 0.24, dir: -1 },
  ],
  station: { z: 0.9, line: 1, wall: 0xb5651d, roof: 0x3a3f46 },
  mountain: { peak: 1.05, snow: 0.52, portal: 0x8a8276, ground: 0x5f7a3c, trees: 90, treeLine: 0.48 },
  label: '🚂 Narrow Gauge model railroad: the San Juan mountains in On3. Press E.',
  toast: '🚂 The Durango & Silverton climbs onto the big curved trestle and through the mountain; the Galloping Goose runs the inside line to town. Both are for sale in the NARROW GAUGE train shop past security.',
  trees: 170,
  tree: (S, x, z, s) => (S.rnd() < 0.55 ? pine(S, x, 0, z, s) : aspenTree(S, x, 0, z, s, (x * 31 | 0) % 3 !== 0)),
  build(c) {
    const { S, P, L, hx, hz, lines } = c;
    // the trestle: a timber bent every few centimetres wherever the outer line is off the ground
    const out = lines[0].path, q = {};
    for (let s = 0; s < out.total; s += 0.085) {
      out.at(s, q); if (q.y < 0.02) continue;
      const nx = Math.cos(q.yaw), nz = -Math.sin(q.yaw), h = q.y;
      for (const o of [-0.03, 0, 0.03]) P(B(0.005, h, 0.005), 0x6e5236, q.x + nx * o, h / 2, q.z + nz * o, q.yaw, 0, o * 2.2);
      P(B(0.08, 0.006, 0.008), 0x5a4030, q.x, h - 0.003, q.z, q.yaw);
      if (h > 0.08) { const dl = Math.hypot(0.06, h * 0.5); for (const sgn of [-1, 1]) P(B(dl, 0.003, 0.003), 0x5a4030, q.x, h * 0.45, q.z, q.yaw, 0, sgn * Math.atan2(h * 0.5, 0.06)); }
    }
    for (let s = 0; s < out.total; s += 0.04) { out.at(s, q); if (q.y < 0.02) continue; P(B(0.035, 0.004, 0.01), 0x4a3a2c, q.x, q.y - 0.004, q.z, q.yaw); }   // the deck
    // the creek in the gorge under it, from the back of the table to the front
    const ck = samplePath([{ x: hx, z: -6.5 }, { x: 0.6, z: -6.2 }, { x: -0.4, z: -6.6 }, { x: -1.3, z: -6.25 }, { x: -hx, z: -6.5 }], false, 0.02);
    water(L, ck, 0.09);
    for (let k = 0; k < 40; k++) { ck.at(S.rnd() * ck.total, q); const x = q.x + (S.rnd() - 0.5) * 0.18, z = q.z + (S.rnd() - 0.5) * 0.18; if (lineDist({ r: 1.2, A: c.A }, x, z) < 0.07) continue; P(ICO(0.012 + S.rnd() * 0.015), 0x8a8580, x, 0.006, z, S.rnd() * 3); }
    S.keep(-hx, hx, -hz, -5.9);
    // Bridal Veil: a cliff against the backdrop, a waterfall down it, the little power house on top
    const fz = 2.6, cx0 = hx - 0.45;
    const CH = (x, z) => { const bump = smooth(fz - 1.0, fz - 0.55, z) * smooth(fz + 1.0, fz + 0.55, z); const face = smooth(hx - 0.31, hx - 0.26, x); return Math.max(0, (0.06 * smooth(cx0, cx0 + 0.1, x) + 0.5 * face) * bump + 0.04 * Math.sin(z * 31 + x * 17) * face * bump); };
    L.add(terrainMesh(cx0, hx, fz - 1.05, fz + 1.05, 16, 34, CH, (x, z, h, cc) => cc.setHex(h > 0.5 ? 0x5f7a3c : (Math.sin(z * 53 + h * 40) > 0 ? 0x6b6459 : 0x7d756a))));
    house(S, hx - 0.12, CH(hx - 0.12, fz + 0.2), fz + 0.2, 0.08, 0.1, 0.05, 0xe9e6de, 0x8a3a2a);              // the power house on top
    for (let k = 0; k < 8; k++) { const z = fz - 0.5 + k * 0.14; if (Math.abs(z - fz) < 0.08) continue; pine(S, hx - 0.15, CH(hx - 0.15, z) - 0.005, z, 0.6); }
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.54), new THREE.MeshBasicMaterial({ map: fallTex(), transparent: true, toneMapped: false }));
    fall.position.set(hx - 0.3, 0.29, fz); fall.rotation.y = -HALF; L.add(fall);
    P(CY(0.08, 0.08, 0.004, 20), 0x2f6a7e, hx - 0.38, 0.003, fz, 0, 0, 0, 1, 1, 0.8);
    S.keep(hx - 0.48, hx, fz - 1.0, fz + 1.0);
    // the mine: a timber headframe and its wheel, an ore bin, tailings, ore cars on a spur
    const mx = 0.8, mz = 3.2;
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) P(B(0.006, 0.26, 0.006), 0x5a4030, mx + a * 0.03, 0.13, mz + b * 0.03, 0, b * 0.06, -a * 0.06);
    P(new THREE.TorusGeometry(0.025, 0.003, 6, 18), 0x2b2f36, mx, 0.26, mz); P(B(0.12, 0.14, 0.1), 0x7a5a3a, mx - 0.12, 0.07, mz + 0.1); P(new THREE.ConeGeometry(0.12, 0.08, 10), 0x8a7f72, mx + 0.15, 0.04, mz - 0.08);
    for (let k = 0; k < 3; k++) P(B(0.022, 0.018, 0.03), 0x4a4f57, mx - 0.2, 0.012, mz - 0.1 + k * 0.035);
    S.keep(mx - 0.3, mx + 0.3, mz - 0.25, mz + 0.25);
    // Telluride: Victorian houses in all colours along the main street, false-front shops, the brick courthouse
    P(B(0.08, 0.004, 3.4), 0x6e6a62, 0, 0.002, -2.0);
    const COLS = [0xc0392b, 0x2e7d46, 0x2a5bd7, 0xf2c12e, 0x8e44ad, 0xe67e22, 0x16a085, 0xe8dcc4];
    for (let k = 0; k < 22; k++) {
      const side = k % 2 ? 1 : -1, z = -3.5 + (k >> 1) * 0.29, x = side * (0.15 + (k % 4 > 1 ? 0.4 : 0));
      if (Math.abs(x) > 0.95) continue;
      if (k === 6) { P(B(0.2, 0.17, 0.22), 0x8e4a35, x, 0.085, z); P(B(0.05, 0.1, 0.05), 0x8e4a35, x, 0.22, z); P(new THREE.ConeGeometry(0.04, 0.06, 4), 0x3a3f46, x, 0.3, z, Math.PI / 4); continue; }
      if (k % 4 < 2) { const h = 0.09 + S.rnd() * 0.05; P(B(0.14, h, 0.18), COLS[k % COLS.length], x, h / 2, z); P(B(0.005, h + 0.03, 0.18), COLS[(k + 3) % COLS.length], x - side * 0.072, (h + 0.03) / 2, z); }
      else house(S, x, 0, z, 0.13, 0.16, 0.08 + S.rnd() * 0.03, COLS[k % COLS.length], 0x3a3f46, 0);
    }
    for (let k = 0; k < 10; k++) person(S, (S.rnd() - 0.5) * 0.06, 0.004, -3.5 + S.rnd() * 3, PEOPLE[k % PEOPLE.length]);
    S.keep(-0.95, 0.95, -3.7, -0.3);
    let u = 0;
    return (dt) => { u = (u + dt * 0.6) % 1; fall.material.map.offset.y = -u; };
  },
};
const fallTex = () => { const t = canvasTex('mh-fall', 32, 256, (g, w, h) => { const r = mulberry32(5); g.clearRect(0, 0, w, h); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 8 + r() * 30); } }); t.wrapT = THREE.RepeatWrapping; return t; };

const ASPEN_RAIL = {
  name: 'SNOWMASS STATION MODEL RAILROAD', sub: 'O SCALE 1:48 · SKI LINE · GONDOLA RUNNING', fg: '#dff4ff', trim: 0x9fd8f0, backdrop: 'winter', seed: 81,
  ground: 0xeef2f6, patches: [0xe4eaf0, 0xf6f8fa, 0xdfe6ee, 0xe9eef3],
  lines: [{ r: 1.8, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'skitrain', cars: 4, v: 0.38, dir: 1 }, { r: 1.69, gauge: 1.435 / 48, tie: 1.3 / 48, train: 'glacierexpress', cars: 4, v: 0.3, dir: -1 }],
  station: { z: -0.4, wall: 0x8a5a32, roof: 0xf2f5f8 },
  mountain: { peak: 1.0, snow: 0.0, portal: 0x7d756a, ground: 0xeef2f6, trees: 110, treeLine: 0.7, snowTrees: true, treeOk: (x) => Math.abs(x - 0.2) > 0.14 && Math.abs(x + 0.55) > 0.1,
    col: (h, n, c) => c.setHex(h > 0.8 && n > 0.6 ? 0x8a8580 : h > 0.05 ? (h > 0.45 ? 0xf6f8fa : 0xe9eef3) : 0xeef2f6) },
  label: '🚂 Snowmass Station model railroad: a ski town in the snow, O scale. Press E.',
  toast: '🚂 The Aspen Ski Express and the Glacier Express run through the snow; the gondola runs up the mountain and the skaters go round the pond. Both trains are for sale in the SNOWMASS STATION train shop past security.',
  trees: 150,
  tree: (S, x, z, s) => pine(S, x, 0, z, s, true),
  build(c) {
    const { S, P, L, H } = c;
    // the gondola: a base station in the village, cable over three towers to the top of the mountain, cabins going round
    const b0 = { x: 0.2, z: 1.4 }, b1 = { x: 0.2, z: 5.9 }, NS = 24, cab = [];
    for (let i = 0; i <= NS; i++) { const t = i / NS, x = b0.x + (b1.x - b0.x) * t, z = b0.z + (b1.z - b0.z) * t; cab.push({ x, z, g: H(x, z) }); }
    const yTop = cab[NS].g + 0.08, yBot = 0.13;
    for (let i = 0; i <= NS; i++) cab[i].y = Math.max(yBot + (yTop - yBot) * (i / NS), cab[i].g + 0.09);
    for (const [st, y] of [[b0, 0], [b1, cab[NS].g]]) { P(B(0.16, 0.09, 0.14), 0x6e4a2f, st.x, y + 0.045, st.z); P(B(0.18, 0.012, 0.16), 0xf2f5f8, st.x, y + 0.1, st.z); P(CY(0.05, 0.05, 0.01, 18), 0x2b2f36, st.x, y + 0.12, st.z); }
    for (const i of [6, 12, 18]) { const p = cab[i]; P(B(0.008, p.y - p.g, 0.008), 0x6a6f76, p.x, p.g + (p.y - p.g) / 2, p.z); P(B(0.08, 0.006, 0.008), 0x6a6f76, p.x, p.y + 0.004, p.z); }
    for (const s of [-1, 1]) { const ln = samplePath(cab.map((p) => ({ x: p.x + s * 0.035, y: p.y, z: p.z })), false, 0.05); for (const g of rails(ln, 0, 0.0016, 0.0016, 0)) S.parts.push({ geo: g, color: 0x2b2f36 }); }
    const upPath = samplePath(cab.map((p) => ({ x: p.x - 0.035, y: p.y, z: p.z })), false, 0.02), downLen = upPath.total;
    const cabins = []; for (let k = 0; k < 10; k++) {
      const m = new THREE.Mesh(mergeParts([{ geo: B(0.028, 0.03, 0.03), color: [0xc8102e, 0xf2c12e][k % 2], y: -0.035 }, { geo: B(0.03, 0.012, 0.028), color: 0x9fd8f0, y: -0.03 }, { geo: B(0.002, 0.03, 0.002), color: 0x2b2f36, y: -0.012 }]), PART_MAT);
      L.add(m); cabins.push({ m, u: k / 10 });
    }
    S.keep(0.06, 0.34, 1.25, 5.0); S.keep(-0.72, -0.38, 1.9, 5.7);
    // the village at the -z end: chalets with snow on the roofs, a church, the Christmas tree, snowmen, the skating pond
    for (let k = 0; k < 16; k++) { const x = -1.2 + (k % 4) * 0.4 + (k % 4 > 1 ? 0.35 : 0), z = -4.7 + (k >> 2) * 0.55; if (Math.abs(x) > 1.4) continue; house(S, x, 0, z, 0.15 + S.rnd() * 0.05, 0.18, 0.09 + S.rnd() * 0.04, [0x8a5a32, 0x6e4a2f, 0x9a6a3a, 0xe8dcc4][k % 4], 0, 0, true); }
    P(B(0.14, 0.12, 0.22), 0xe9e6de, -0.25, 0.06, -2.4); P(B(0.05, 0.22, 0.05), 0xe9e6de, -0.25, 0.11, -2.55); P(new THREE.ConeGeometry(0.04, 0.1, 4), 0xf4f7fa, -0.25, 0.27, -2.55, Math.PI / 4);
    P(new THREE.ConeGeometry(0.06, 0.2, 9), 0x2a4a30, 0.0, 0.1, -2.1); for (let k = 0; k < 9; k++) P(SPH(0.006, 6, 4), [0xc8102e, 0xf2c12e, 0x2a5bd7][k % 3], Math.cos(k * 2.1) * 0.035, 0.04 + k * 0.016, -2.1 + Math.sin(k * 2.1) * 0.035);
    P(SPH(0.008, 6, 4), 0xf2c12e, 0, 0.205, -2.1);
    for (const [x, z] of [[0.6, -2.0], [-0.8, -1.6], [1.0, -0.3]]) { P(SPH(0.018, 10, 8), 0xffffff, x, 0.018, z); P(SPH(0.013, 10, 8), 0xffffff, x, 0.045, z); P(CY(0.008, 0.008, 0.014, 10), 0x17181b, x, 0.064, z); P(new THREE.ConeGeometry(0.002, 0.012, 6), 0xff7a00, x - 0.013, 0.047, z, 0, 0, HALF); }
    const pond = { x: 0.6, z: -1.0, r: 0.38 };
    const ice = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 40), ICE_MAT); ice.rotation.x = -HALF; ice.position.set(pond.x, 0.002, pond.z); L.add(ice);
    S.keep(-1.45, 1.4, -5.0, -1.8); S.keep(pond.x - pond.r - 0.05, pond.x + pond.r + 0.05, pond.z - pond.r - 0.05, pond.z + pond.r + 0.05);
    const skaters = []; for (let k = 0; k < 7; k++) { const m = new THREE.Mesh(mergeParts([{ geo: CY(0.006, 0.007, 0.026, 6), color: PEOPLE[k], y: 0.013 }, { geo: SPH(0.005, 6, 4), color: 0xe0b184, y: 0.031 }, { geo: CY(0.0055, 0.0055, 0.006, 6), color: [0xc8102e, 0xffffff][k % 2], y: 0.037 }]), PART_MAT); L.add(m); skaters.push({ m, a: k / 7 * Math.PI * 2, r: 0.12 + (k % 3) * 0.08 }); }
    // two skiers coming down the run beside the gondola, back up on it (out of sight at the top)
    const run = []; for (let i = 0; i <= 30; i++) { const t = i / 30, z = 5.6 - t * 3.6, x = -0.55 + Math.sin(t * 18) * 0.12; run.push({ x, z, y: H(x, z) }); }
    const runP = samplePath(run, false, 0.02);
    const skiers = [0, 1].map((k) => { const m = new THREE.Mesh(mergeParts([{ geo: CY(0.006, 0.007, 0.024, 6), color: [0x1f4d7a, 0xff7a00][k], y: 0.012, rx: 0.3 }, { geo: SPH(0.005, 6, 4), color: 0xe0b184, y: 0.028 }, { geo: B(0.004, 0.002, 0.05), color: 0x17181b, x: -0.004, y: 0.001 }, { geo: B(0.004, 0.002, 0.05), color: 0x17181b, x: 0.004, y: 0.001 }]), PART_MAT); L.add(m); return { m, s: k * runP.total / 2 }; });
    const q = {};
    return (dt) => {
      for (const c2 of cabins) {
        c2.u = (c2.u + dt * 0.03) % 1;
        const up = c2.u < 0.5, s = (up ? c2.u * 2 : (1 - c2.u) * 2) * downLen; upPath.at(s, q);
        c2.m.position.set(q.x + (up ? 0 : 0.07), q.y, q.z); c2.m.rotation.y = 0;
      }
      for (const k of skaters) { k.a += dt * 0.9 / (k.r * 6); k.m.position.set(pond.x + Math.cos(k.a) * k.r, 0.003, pond.z + Math.sin(k.a) * k.r); k.m.rotation.y = -k.a; }
      for (const k of skiers) { k.s = (k.s + dt * 0.25) % runP.total; runP.at(k.s, q); k.m.position.set(q.x, q.y + 0.004, q.z); k.m.rotation.y = q.yaw; }
    };
  },
};

// ---- the four model airports ----
const AUSTIN_AIR = {
  name: 'CAPITOL CITY MODEL AIRPORT', sub: 'SCALE 1:150 · WATCH THEM TAKE OFF', fg: '#ffd23b', trim: 0x5a2f8f, backdrop: 'hill-city', seed: 77,
  ground: 0x7d8c45, patches: [0x748540, 0x87964c, 0x95a058],
  gates: [['Jack Air'], ['Bluebird Air'], ['Sunliner'], ['Capitol Air'], ['Hill Country Air'], ['Candy Air']],
  flyers: [() => jetNamed('Capitol Air'), () => jetNamed('Jack Air')],
  label: '✈ Capitol City model airport, 1:150. Press E.',
  toast: '✈ Capitol Air and Jack Air fly a circuit all day, and a hot-air balloon drifts over the river. All the model jets are for sale in the JETWAY MODELS shop past security.',
  build(c) {
    const { S, P, L, hx, hz, tX } = c;
    // the river and the downtown towers behind the airport, a bridge across, the Capitol dome among them
    const rx = tX + 0.55, path = samplePath([{ x: rx, z: -hz }, { x: rx + 0.1, z: -2 }, { x: rx - 0.05, z: 2 }, { x: rx + 0.08, z: hz }], false, 0.02);
    water(L, path, 0.3); P(B(0.36, 0.002, hz * 2), 0xb39a70, rx + 0.02, 0.0008, 0);
    P(B(0.4, 0.008, 0.06), 0xa39a8a, rx, 0.012, -0.5);
    const TINT = [0x5f7f99, 0x7a8fa3, 0x6a8296];
    for (let k = 0; k < 14; k++) { const x = rx + 0.4 + (k % 3) * 0.28 + S.rnd() * 0.05, z = -3.2 + (k / 3 | 0) * 0.75 + S.rnd() * 0.2; if (x > hx - 0.45) continue; tower(S, x, z, 0.1 + S.rnd() * 0.08, 0.1 + S.rnd() * 0.08, 0.22 + S.rnd() * 0.45, TINT[k % 3]); }
    P(B(0.14, 0.06, 0.26), 0xd9ab95, rx + 0.5, 0.03, 2.4); P(new THREE.SphereGeometry(0.05, 20, 10, 0, Math.PI * 2, 0, HALF), 0xe3c6b6, rx + 0.5, 0.06, 2.4, 0, 0, 0, 1, 1.3, 1); P(SPH(0.01), 0xd9b13b, rx + 0.5, 0.13, 2.4);
    for (let k = 0; k < 70; k++) { const x = -hx + 0.1 + S.rnd() * (hx * 2 - 0.2), z = -hz + 0.1 + S.rnd() * (hz * 2 - 0.2); if (!S.free(x, z, 0.05, 0) || (x > rx - 0.2 && x < hx - 0.4 && Math.abs(z) < 4)) continue; oak(S, x, 0, z, 0.6 + S.rnd() * 0.4); }
    // a hot-air balloon in stripes, drifting along over the river
    const bp = []; for (let k = 0; k < 8; k++) bp.push({ geo: new THREE.SphereGeometry(0.07, 4, 12, k / 8 * Math.PI * 2, Math.PI / 4), color: [0xc8102e, 0xf2c12e, 0x2a5bd7, 0xffffff][k % 4], sy: 1.2 });
    bp.push({ geo: new THREE.ConeGeometry(0.045, 0.06, 12), color: 0xc8102e, y: -0.085, rx: Math.PI }, { geo: B(0.025, 0.02, 0.025), color: 0x8a6a4a, y: -0.13 });
    const balloon = new THREE.Mesh(mergeParts(bp), PART_MAT); balloon.castShadow = true; L.add(balloon);
    let t = 0;
    return (dt) => { t += dt; balloon.position.set(rx + 0.2, 0.62 + Math.sin(t * 0.4) * 0.05, Math.sin(t * 0.05) * 3.5); balloon.rotation.y = t * 0.05; };
  },
};
const SA_AIR = {
  name: 'ALAMO MODEL AIRPORT', sub: 'SCALE 1:150 · PASSENGERS AND CARGO', fg: '#ffe2b8', trim: 0xd9811a, backdrop: 'desert-city', seed: 31,
  ground: 0xc4a06a, patches: [0xb8925a, 0xd2b27a, 0xa99a62], shoulder: 0xb4a684, terminal: 0xeadcc0, terminalRoof: 0xa84a2c,
  gates: [['Cactus Jet'], ['Rio Grande Air'], ['Mesa Wings'], ['Alamo Air'], ['Lone Star Air']], apZ: [-3.6, 2.4],
  flyers: [() => jetNamed('Rio Grande Air'), () => jetNamed('Cactus Jet')],
  label: '✈ Alamo model airport, 1:150. Press E.',
  toast: '✈ Rio Grande Air and Cactus Jet fly a circuit all day over the desert; a cargo freighter is loading at the far end. The model jets are for sale in the JETWAY MODELS shop past security.',
  build(c) {
    const { S, P, L, hx, hz, tX, apX0, apX1, K } = c;
    // the cargo apron at +z with a freighter, its container dollies and the cargo shed
    P(B(apX1 - apX0, 0.004, 1.6), 0x9a9b97, (apX0 + apX1) / 2, 0.003, 3.6);
    const fr = buildJetliner(JET_TYPES.find((t) => t.typeName === 'Cargo Freighter').spec, liveryNamed('Alamo Air')), g = new THREE.Group();
    fr.scale.setScalar(K); fr.rotation.y = -HALF; fr.position.set(apX0 + 0.55, 0.0045, 3.6); g.add(fr); L.add(bake(g));
    for (let k = 0; k < 6; k++) { P(B(0.02, 0.006, 0.02), 0x4a4f57, apX1 - 0.15, 0.006, 3.0 + k * 0.05); P(B(0.018, 0.016, 0.018), [0xc0392b, 0x2e6da4, 0xd9811a][k % 3], apX1 - 0.15, 0.017, 3.0 + k * 0.05); }
    P(B(0.4, 0.12, 0.8), 0xbfc4ca, tX, 0.06, 3.7); P(B(0.42, 0.01, 0.82), 0x8a8f96, tX, 0.125, 3.7);
    // mesas along the back, the tall tower with its top pod, brush everywhere
    L.add(terrainMesh(hx - 0.9, hx, -hz, hz, 10, 60, (x, z) => Math.max(0, Math.min(0.3, (0.18 + 0.15 * Math.sin(z * 0.9) + 0.1 * Math.sin(z * 2.3)) * smooth(hx - 0.9, hx - 0.45, x) * 1.8)),
      (x, z, h, cc) => cc.setHex(h > 0.28 ? 0x9a8a5a : h > 0.02 ? [0xb5653a, 0xc9814e, 0xa85a34][Math.floor(h * 30) % 3] : 0xc4a06a)));
    const ox = tX + 0.6, oz = -1.0;
    P(CY(0.012, 0.022, 0.62, 12), 0xe6e4de, ox, 0.31, oz); P(CY(0.05, 0.045, 0.05, 20), 0x7a5a3a, ox, 0.6, oz); P(CY(0.055, 0.055, 0.008, 20), 0xe6e4de, ox, 0.63, oz); P(CY(0.003, 0.003, 0.08, 6), 0xdfe2e6, ox, 0.67, oz);
    for (let k = 0; k < 120; k++) { const x = -hx + 0.1 + S.rnd() * (hx * 2 - 1.1), z = -hz + 0.1 + S.rnd() * (hz * 2 - 0.2); if (!S.free(x, z, 0.04, 0) || (Math.abs(x - ox) < 0.08 && Math.abs(z - oz) < 0.08)) continue; SA_RAIL.tree(S, x, z, 0.7 + S.rnd() * 0.5); }
    return null;
  },
};
const TELL_AIR = {
  name: 'MESA TOP MODEL AIRPORT', sub: 'SCALE 1:150 · A RUNWAY ON TOP OF A MESA', fg: '#f6e7c1', trim: 0xa0522d, backdrop: 'peaks', seed: 9,
  Y0: 0.3, rwInset: 0.9, rwL: 10.6, apZ: [-3.0, 2.6], towerZ: -3.4, approach: 0, yAir: 0.8,
  gates: [['Peak Express', 'Turboprop Airliner'], ['Rocky Mountain Jet', 'Regional Jet'], ['Blue Pink Racing Air', 'Regional Jet'], ['Silver Arrow', 'Regional Jet']],
  flyers: [() => jetNamed('Peak Express', 'Turboprop Airliner'), () => jetNamed('Rocky Mountain Jet', 'Regional Jet')],
  label: '✈ Mesa Top model airport, 1:150: a runway on a mesa. Press E.',
  toast: '✈ The runway is on top of a mesa with cliffs all round, like the real mountain airport. Peak Express and Rocky Mountain Jet take off over the edge. The model jets are for sale in the JETWAY MODELS shop past security.',
  land(c) {
    const { L, S, P, hx, hz, rwX, rwL, Y } = c;
    const edge = rwX - 0.32, zEnd = rwL / 2 + 0.25;
    const H = (x, z) => {
      const mesa = Y * smooth(edge - 0.18, edge, x) * smooth(zEnd + 0.22, zEnd, Math.abs(z));
      const peaks = 0.75 * smooth(hx - 1.1, hx - 0.1, x) * (0.55 + 0.45 * Math.sin(z * 0.8 + 1)) + 0.03 * Math.sin(x * 11 + z * 7);
      return Math.max(0, Math.max(mesa + (x > edge ? 0 : 0.01 * Math.sin(z * 9)), peaks * smooth(hx - 1.1, hx - 0.6, x)));
    };
    L.add(terrainMesh(-hx, hx, -hz, hz, 46, 120, H, (x, z, h, cc) => {
      const n = 0.5 + 0.5 * Math.sin(x * 41 + z * 23), onTop = Math.abs(h - Y) < 0.01 && x > edge - 0.02;
      if (h > 0.62) cc.setHex(0xeef0f2); else if (onTop) cc.setHex(n > 0.5 ? 0x6a8444 : 0x5f7a3c); else if (h > 0.04 && x < hx - 1.0) cc.setHex(n > 0.5 ? 0x8a6a52 : 0x7a5a44); else if (h > 0.35) cc.setHex(0x6b6459); else cc.setHex(n > 0.5 ? 0x5f7a3c : 0x56703a);
    }));
    const rv = samplePath([{ x: -hx + 0.1, z: -hz }, { x: -hx + 0.14, z: -2 }, { x: -hx + 0.09, z: 2 }, { x: -hx + 0.12, z: hz }], false, 0.02); water(L, rv, 0.07, 0.004);
    for (let k = 0; k < 16; k++) house(S, -hx + 0.27 + (k % 2) * 0.1, 0, -hz + 0.25 + (k >> 1) * 0.12, 0.07, 0.08, 0.05, [0xc0392b, 0x2e7d46, 0x2a5bd7, 0xf2c12e][k % 4], 0x3a3f46);
    for (let k = 0; k < 140; k++) { const x = -hx + 0.1 + S.rnd() * (hx * 2 - 0.2), z = -hz + 0.1 + S.rnd() * (hz * 2 - 0.2), h = H(x, z); if (h > 0.6 || (x > edge - 0.2 && x < hx - 0.9 && Math.abs(z) < zEnd + 0.25)) continue; if (S.rnd() < 0.6) pine(S, x, h - 0.005, z, 0.5 + S.rnd() * 0.3); else aspenTree(S, x, h - 0.005, z, 0.5 + S.rnd() * 0.3, true); }
    c.H = H;
  },
  build(c) {
    const { P, tX, Y } = c;
    house(c.S, tX + 0.35, Y, 3.4, 0.3, 0.4, 0.1, 0xb5651d, 0x3a3f46);   // the hangar
    P(B(0.25, 0.004, 1.6), 0x4b4d52, tX + 0.55, Y + 0.003, 0);
    return null;
  },
};
const ASPEN_AIR = {
  name: 'SNOW VALLEY MODEL AIRPORT', sub: 'SCALE 1:150 · SKI JETS AND SNOWPLOWS', fg: '#dff4ff', trim: 0x9fd8f0, backdrop: 'winter', seed: 12,
  ground: 0xeef2f6, patches: [0xe4eaf0, 0xf6f8fa, 0xdfe6ee], shoulder: 0xe6ebf0, terminal: 0x8a5a32, terminalRoof: 0xf2f5f8, apZ: [-1.6, 3.6], rwL: 11.4,
  gates: [['Ski Jet'], ['Blue Pink Racing Air'], ['Peak Express', 'Regional Jet'], ['Candy Air'], ['Jack Air']],
  flyers: [() => jetNamed('Ski Jet'), () => buildLightPlane({ type: 'jet', color: 0xffffff, accent: 0xe6002b }).group],
  label: '✈ Snow Valley model airport, 1:150. Press E.',
  toast: '✈ Ski Jet and a private jet fly in and out over the snow while the plows keep the road clear. The model jets are for sale in the JETWAY MODELS shop past security.',
  build(c) {
    const { S, P, L, hx, hz, tX, apX0, apX1, rwX, rwW, rwL, K } = c;
    for (const s of [-1, 1]) P(B(0.03, 0.012, rwL), 0xf6f8fa, rwX + s * (rwW / 2 + 0.06), 0.006, 0);                      // snowbanks
    // the FBO apron at -z with private jets in rows
    P(B(apX1 - apX0, 0.004, 1.6), 0x9a9b97, (apX0 + apX1) / 2, 0.003, -2.7);
    const pj = new THREE.Group();
    [[0xffffff, 0x1f4d7a], [0x17181b, 0xd9b13b], [0xffffff, 0xe6002b], [0xc9ced4, 0x2a5bd7], [0xffffff, 0x2e7d46], [0xf2c12e, 0x17181b]].forEach(([col, acc], k) => {
      const p = buildLightPlane({ type: 'jet', color: col, accent: acc }).group; p.scale.setScalar(K); p.rotation.y = -HALF; p.position.set(apX0 + 0.25 + (k % 2) * 0.4, 0.0045, -3.3 + (k >> 1) * 0.4); pj.add(p);
    });
    L.add(bake(pj));
    P(B(0.4, 0.13, 0.9), 0x6e4a2f, tX, 0.065, -2.7); P(B(0.42, 0.012, 0.92), 0xf2f5f8, tX, 0.135, -2.7);
    // the road behind the terminal, two snowplows going up and down it, piles of snow
    const roadX = tX + 0.45;
    P(B(0.14, 0.004, hz * 2 - 0.4), 0x55575c, roadX, 0.003, 0);
    for (let k = 0; k < 12; k++) P(SPH(0.03, 8, 6), 0xf4f7fa, roadX + 0.11, 0.005, -hz + 0.6 + k * 1.15, 0, 0, 0, 1.6, 0.6, 1.3);
    const plows = [-1, 1].map((s) => {
      const t = buildRoadCar({ type: 'truck', color: 0xff7a00, static: true }), g = new THREE.Group(); t.scale.setScalar(K); g.add(t);
      const w = new THREE.Group(); w.add(bake(g)); w.add(new THREE.Mesh(B(0.02, 0.008, 0.004), new THREE.MeshLambertMaterial({ color: 0xf2c12e })));
      w.children[1].position.set(0, 0.006, 0.04); L.add(w); return { w, s, lane: s * 0.035 };
    });
    // mountains at both ends, pines with snow
    for (const e of [-1, 1]) L.add(terrainMesh(-hx, hx, e < 0 ? -hz : hz - 1.0, e < 0 ? -hz + 1.0 : hz, 30, 12, (x, z) => Math.max(0, 0.6 * smooth(hz - 1.0, hz - 0.1, Math.abs(z)) * (0.7 + 0.3 * Math.sin(x * 2 + e)) * smooth(-hx, -hx + 0.4, x) + 0.02 * Math.sin(x * 13 + z * 7) - 0.01),
      (x, z, h, cc) => cc.setHex(h > 0.05 ? (Math.sin(x * 31 + z * 17) > 0.7 ? 0x8a8580 : 0xf4f7fa) : 0xeef2f6)));
    for (let k = 0; k < 120; k++) { const x = -hx + 0.1 + S.rnd() * (hx * 2 - 0.2), z = -hz + 0.1 + S.rnd() * (hz * 2 - 0.2); if (!S.free(x, z, 0.05, 0) || Math.abs(x - roadX) < 0.18 || Math.abs(z) > hz - 0.9) continue; pine(S, x, 0, z, 0.6 + S.rnd() * 0.4, true); }
    let t = 0; const L2 = hz - 0.4;
    return (dt) => { t += dt; for (const p of plows) { const u = ((t * 0.08 / L2 + (p.s > 0 ? 0.5 : 0)) % 2), z = (u < 1 ? -L2 + u * 2 * L2 : L2 - (u - 1) * 2 * L2) * 0.97; p.w.position.set(roadX + (u < 1 ? -0.035 : 0.035), 0.004, z); p.w.rotation.y = u < 1 ? 0 : Math.PI; } };
  },
};

const HALLS = {
  hub_austin: { rail: AUSTIN_RAIL, air: AUSTIN_AIR },
  hub_sa: { rail: SA_RAIL, air: SA_AIR },
  hub_telluride: { rail: TELL_RAIL, air: TELL_AIR },
  hub_aspen: { rail: ASPEN_RAIL, air: ASPEN_AIR },
};
export const MODEL_HALL_HUBS = Object.keys(HALLS);

export function buildModelHall(hubId, room, host) {
  const H = HALLS[hubId]; if (!H) return null;
  const z0 = room.z0 + 1.3, z1 = room.z0 + 16.6;
  const rail = railLayout(host, { x0: room.x0 + 0.3, x1: room.x0 + 5.85, z0, z1 }, 1, H.rail);
  const air = airLayout(host, { x0: room.x1 - 5.85, x1: room.x1 - 0.3, z0, z1 }, -1, H.air);
  const cx = (room.x0 + room.x1) / 2, cz = (room.z0 + room.z1) / 2;
  return {
    title: 'MODEL TRAINS & PLANES', sub: '1/8 STEAM  ·  WORKING RAILROAD  ·  WORKING AIRPORT',
    spots: [rail.spot, air.spot], rail, air,
    // viewer: where you are in the airport's frame. The layouts (about 250,000 triangles with the trains) are drawn and
    // move only while you are within 45 m of the room; from further off you see the empty cabinets through the glass.
    update(dt, viewer) {
      const near = !viewer || Math.hypot(viewer.x - cx, viewer.z - cz) < 45;
      rail.update(dt, near); air.update(dt, near);
    },
  };
}

// one working model airport on its own, for a room that is not an airport's model shop (the Turn 15 Paddock at TX Speedway,
// cota-paddock3.js). rect { x0, x1, z0, z1 } in the host's frame (about 5.6 m across x and up to 15.3 m along z);
// face -1: you stand on the x0 side, +1: on the x1 side. host: { detail, block(x, z, hx, hz, top), FLOOR }.
// -> { spot, group, update(dt, near) }
export function buildModelAirport(hubId, rect, host, face = -1) {
  const H = HALLS[hubId]; if (!H) return null;
  return airLayout(host, rect, face, H.air);
}
