// gfx/cabin.js — the inside of an airliner you can walk around in: wall lining with real window openings (you look out
// through them at the wing and the sky), overhead bins, rows of seats in the airline's colours, business class at the
// front on the bigger types, a galley and a toilet by the front door, the flight-deck door, a rear galley, and the other
// passengers in their seats.
//
//   buildCabin(c, opts) -> { group, plan, setDoorOpen(open), setLavOpen(t) }
//
// c is the aeroplane's own measure, group.userData.cabin from buildJetliner (gfx/airliner.js): its fuselage stations,
// door positions, window line and wing box, so the cabin fits the body it is in, at real size. Front is +z, the plane's
// left (the boarding side, seats A, B, C) is +x, like the aeroplane. Everything here is built when you step aboard
// and dropped when you leave (planecabin.js); nothing of it is drawn from outside.
//
// plan is the walkable layout in the same frame: floorY, the solid blocks (seat rows, galleys, toilet walls), every
// seat with its label and class, the boarding door, the toilet. planecabin.js walks the player through it.
import * as THREE from 'three';
import { mergeParts } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SP = (r, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const HALF = Math.PI / 2;

// ---- materials: the cabin is lit from inside (its own glow, so it is never a black tube at night or in shade) ----
let MAT = null, LMAT = null, TMAT = null;
function cabinMat() {
  if (MAT) return MAT;
  MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 });
  MAT.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.34;');
  };
  MAT.customProgramCacheKey = () => 'tcnm-cabin-glow';
  return MAT;
}
function lightMat() { return LMAT || (LMAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); }
// row numbers and signs, drawn once into one picture
function textMat() {
  if (TMAT) return TMAT;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e7e2'; g.fillRect(0, 0, 1024, 1024);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let k = 0; k < 64; k++) {
    const x = (k % 8) * 128, y = Math.floor(k / 8) * 128;
    if (k < 70 && k < 62) { g.fillStyle = '#2a2f38'; g.font = 'bold 74px "Segoe UI", Verdana, sans-serif'; g.fillText(String(k + 1), x + 64, y + 66); }
    else if (k === 62) { g.fillStyle = '#c0182b'; g.fillRect(x, y, 128, 128); g.fillStyle = '#ffffff'; g.font = 'bold 54px "Segoe UI", Verdana, sans-serif'; g.fillText('EXIT', x + 64, y + 66); }
    else { g.fillStyle = '#1d2738'; g.fillRect(x, y, 128, 128); g.fillStyle = '#6fe08a'; g.font = 'bold 40px "Segoe UI", Verdana, sans-serif'; g.fillText('VACANT', x + 64, y + 66); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  TMAT = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  return TMAT;
}

const LINING = 0xeceae5, DADO = 0xd6d3cc, CEIL = 0xf3f2ee, BEZEL = 0xf6f5f1, REVEAL = 0xdcd9d2;
const BIN = 0xe7e5df, SEAM = 0x9b9890, PSU = 0xcfccc4, FRAME = 0x5b6068, SHELL = 0xc9c7c2, STEEL = 0xb6bbc1;
const CARPET = 0x3e4b63, RUNNER = 0x2c3547, VINYL = 0x8f8b84;
const SKIN = [0xf0c8a0, 0xe0b184, 0xd9a066, 0xc68a5a, 0xa9744f, 0x8d5a3b];
const SHIRT = [0x2563c9, 0xc0392b, 0x2e7d46, 0xf2c12e, 0x8e44ad, 0xe6e4de, 0x1d2738, 0xff6fb5, 0xe67e22, 0x3f8f8c, 0x6b7280, 0x7a2e2e, 0x4e9fdd];
const PANTS = [0x35415c, 0x2b2b30, 0x5b4632, 0x46587a, 0x6d6a60, 0x1f2a3a, 0x8a7a5a];
const HAIR = [0x1a1a1e, 0x3a2a1c, 0x6b3a1e, 0xd8b36a, 0x8b4513, 0x9a9a9a];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

// seats across, by body width: groups of seats between the aisles, seat width (armrest to armrest), aisle width
function seatPlan(c) {
  const R = c.R;
  if (R < 1.6) return { eco: { groups: [2, 2], w: 0.45, aisle: 0.46, pitch: 0.79 }, biz: null };
  if (R < 2.2) return { eco: { groups: [3, 3], w: 0.455, aisle: 0.5, pitch: 0.79 }, biz: { groups: [2, 2], w: 0.6, aisle: 0.6, pitch: 0.97, rows: 4 } };
  if (R < 2.7) return { eco: { groups: [2, 3, 2], w: 0.47, aisle: 0.5, pitch: 0.81 }, biz: { groups: [1, 2, 1], w: 0.74, aisle: 0.6, pitch: 1.3, rows: 4 } };
  if (R < 3.1) return { eco: { groups: [3, 3, 3], w: 0.46, aisle: 0.5, pitch: 0.81 }, biz: { groups: [1, 2, 1], w: 0.8, aisle: 0.66, pitch: 1.35, rows: 5 } };
  return { eco: { groups: [3, 4, 3], w: 0.46, aisle: 0.5, pitch: 0.81 }, biz: { groups: [2, 2, 2], w: 0.68, aisle: 0.6, pitch: 1.25, rows: 5 } };
}
// x of each seat and of each aisle for a seat plan (A is the +x window seat)
function across(sp) {
  const n = sp.groups.reduce((a, b) => a + b, 0), W = n * sp.w + (sp.groups.length - 1) * sp.aisle;
  const seats = [], aisles = [], blocks = [];
  let x = W / 2;
  sp.groups.forEach((g, gi) => {
    const x0 = x;
    for (let k = 0; k < g; k++) { seats.push({ x: x - sp.w / 2, g: gi, window: (gi === 0 && k === 0) || (gi === sp.groups.length - 1 && k === g - 1), aisleSide: (k === 0 && gi > 0) || (k === g - 1 && gi < sp.groups.length - 1) }); x -= sp.w; }
    blocks.push({ x0: x, x1: x0 });
    if (gi < sp.groups.length - 1) { aisles.push(x - sp.aisle / 2); x -= sp.aisle; }
  });
  return { seats, aisles, blocks, W };
}
const LETTERS = 'ABCDEFGHJK';

// ------------------------------------------------------------------------------------------------ the layout
export function cabinPlan(c, opts = {}) {
  const { R, cy, zS, zA, noseLen, tailLen, dh, dw } = c;
  const st = c.st.slice().sort((a, b) => a.z - b.z);
  const at = (z, k) => { if (z <= st[0].z) return st[0][k]; for (let i = 1; i < st.length; i++) if (z <= st[i].z) { const t = (z - st[i - 1].z) / (st[i].z - st[i - 1].z); return st[i - 1][k] + (st[i][k] - st[i - 1][k]) * t; } return st[st.length - 1][k]; };
  const rl = (z) => at(z, 'r') - 0.09, yc = (z) => at(z, 'y');
  const floorY = cy + R * 0.12 - dh / 2;
  const hwAt = (z, h) => { const r = rl(z), d = floorY + h - yc(z); return d >= r ? 0 : Math.sqrt(r * r - d * d); };   // half width of the lining h above the floor
  const door0 = c.doors[0], door1 = c.doors[1];
  const zFront = zS + noseLen * 0.22, zRear = Math.min(zA + 0.6, door1 - 1.7);
  const hwF = hwAt(0, 0.05);
  const P = { floorY, zFront, zRear, door0, door1, hwF, hwAt, rl, yc, solids: [], seats: [], rows: [], freighter: !!c.spec.freighter, R, dw, dh };
  P.eyeStand = 1.62; P.eyeSit = 1.16;
  const solid = (x0, x1, z0, z1, tag) => P.solids.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), tag });

  // the front: toilet (right, -x), galley (left, +x) against the flight-deck bulkhead, the cross-aisle at the door
  const zF0 = door0 + 0.62;
  const lavD = Math.min(1.1, zFront - zF0 - 0.05);
  const lavX1 = -0.52, lavX0 = Math.max(-hwAt(zF0 + lavD / 2, 1.0) + 0.02, lavX1 - 1.05);
  P.lav = { x0: lavX0, x1: lavX1, z0: zF0, z1: zF0 + lavD, doorZ: zF0 + lavD / 2, doorW: Math.min(0.62, lavD - 0.3) };
  const L = P.lav, t = 0.06;
  solid(L.x0, L.x1, L.z0 - t, L.z0, 'lavwall'); solid(L.x0, L.x1, L.z1, L.z1 + t, 'lavwall');
  solid(L.x1, L.x1 + t, L.z0 - t, L.doorZ - L.doorW / 2, 'lavwall'); solid(L.x1, L.x1 + t, L.doorZ + L.doorW / 2, L.z1 + t, 'lavwall');
  solid(L.x1, L.x1 + t, L.doorZ - L.doorW / 2, L.doorZ + L.doorW / 2, 'lavdoor');
  solid(L.x0 - 0.02, L.x0 + 0.42, L.z0, L.z0 + 0.5, 'toilet');                                 // the toilet itself, against the outer wall
  P.toiletSpot = { x: (L.x0 + L.x1) / 2 + 0.08, z: L.z0 + 0.72 };
  P.galley = { x0: 0.55, x1: hwAt(zFront - 0.4, 1.0) + 0.05, z0: zFront - 0.78, z1: zFront };
  solid(P.galley.x0, P.galley.x1, P.galley.z0, zFront + 0.3);
  if (L.x0 > -hwF + 0.4) solid(-hwF - 0.1, L.x0, L.z1 + t, zFront + 0.3);                             // a stowage closet beside a wide toilet
  P.flightDeck = { x: 0, z: zFront };
  solid(-hwF - 0.2, -(hwF - 0.42) + 0.22, door0 - 0.2, door0 + 0.3, 'crew');                                 // the cabin crew at the doors
  solid(-0.3 - 0.22, -0.3 + 0.22, zRear + 0.78, zRear + 0.78 + 0.6, 'crew');
  P.frontDoor = { z: door0, x: hwAt(door0, 0.9), side: 1 };

  // the seats
  const plan = opts.freighter || P.freighter ? null : seatPlan(c);
  P.business = !!(plan && plan.biz && opts.business !== false);
  let z = door0 - 0.62, row = 1;
  const addRows = (sp, cls, zEnd, maxRows) => {
    const A = across(sp), first = z;
    let n = 0;
    while (z - sp.pitch > zEnd && n < maxRows) {
      const z0 = z - sp.pitch + 0.06;                                         // seat back (its rear) of this row
      const r = { n: row, cls, z0, z1: z, pitch: sp.pitch, sp, seats: [] };
      A.seats.forEach((s, k) => { const seat = { row: row, letter: LETTERS[k], label: row + LETTERS[k], cls, x: s.x, z0, w: sp.w, window: s.window, aisle: s.aisleSide, g: s.g }; r.seats.push(seat); P.seats.push(seat); });
      P.rows.push(r);
      z -= sp.pitch; row++; n++; if (row === 13) row++;                       // (no row 13, like most airlines)
    }
    for (const b of A.blocks) solid(b.x0 - 0.03, b.x1 + 0.03, z + 0.02, first - 0.05, 'seats');
    return { first, last: z, A };
  };
  if (plan) {
    if (P.business) {
      const b = addRows(plan.biz, 'business', -1e9, plan.biz.rows);
      P.divider = { z: b.last - 0.06, A: b.A, sp: plan.biz };
      z = b.last - 0.14;
      for (const bl of across(plan.eco).blocks) solid(bl.x0, bl.x1, P.divider.z - 0.05, P.divider.z + 0.05, 'divider');
    }
    P.eco = addRows(plan.eco, 'economy', door1 + 0.62, 99);
    P.bizSection = P.business ? { z0: P.divider.z, z1: door0 - 0.62, sp: plan.biz } : null;
    P.ecoSection = { z0: P.eco.last, z1: P.business ? P.divider.z : door0 - 0.62, sp: plan.eco };
  } else {
    // a freighter: rows of cargo containers either side of a walkway
    P.cargo = [];
    for (let zz = door0 - 1.2; zz - 1.6 > door1 + 0.6; zz -= 1.62) { P.cargo.push(zz - 0.8); solid(0.45, hwF, zz - 1.58, zz - 0.02, 'uld'); solid(-hwF, -0.45, zz - 1.58, zz - 0.02, 'uld'); }
  }
  // the rear galley right across the back
  P.rearGalley = { z0: zRear, z1: zRear + 0.78 };
  solid(-hwF - 0.1, hwF + 0.1, zRear - 0.3, zRear + 0.78, 'galley');
  P.bounds = { zMin: zRear + 0.78, zMax: zFront };
  return P;
}

// ------------------------------------------------------------------------------------------------ geometry helpers
// colour a geometry (non-indexed, every vertex) and keep it for one merge
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
function joinColored(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}

// the wall lining: a tube just inside the skin, from the floor on one side over the ceiling to the floor on the other,
// with a real opening at every window and at the front left door. Faces point in.
function liningGeo(c, P, wins) {
  const { floorY, zFront, zRear, door0, rl, yc } = P;
  const halfZ = 0.125, halfY = 0.18;
  // z breaks: the ends, every window's edges, the door's edges, and no piece longer than 0.45 m
  let zb = [zRear, zFront, door0 - c.dw / 2 - 0.02, door0 + c.dw / 2 + 0.02];
  for (const w of wins) zb.push(w.z - halfZ, w.z + halfZ);
  zb = zb.filter((v) => v >= zRear && v <= zFront).sort((a, b) => a - b);
  const zs = [];
  for (const v of zb) { if (zs.length && v - zs[zs.length - 1] < 0.004) continue; if (zs.length) { const a = zs[zs.length - 1], n = Math.ceil((v - a) / 0.45); for (let k = 1; k < n; k++) zs.push(a + (v - a) * k / n); } zs.push(v); }
  const isWin = (za, zb2) => wins.some((w) => za >= w.z - halfZ - 1e-3 && zb2 <= w.z + halfZ + 1e-3);
  const isDoor = (za, zb2) => za >= door0 - c.dw / 2 - 0.03 && zb2 <= door0 + c.dw / 2 + 0.03;
  const doorTop = floorY + c.dh;
  const ring = (z) => {
    const r = rl(z), y0 = yc(z), as = (y) => Math.asin(Math.max(-0.999, Math.min(0.999, (y - y0) / r)));
    const aF = as(floorY), wLo = as(c.winY - halfY), wHi = as(c.winY + halfY), aD = as(doorTop);
    const left = [aF, (aF + wLo) / 2, wLo, wHi, aD, wHi + (HALF - wHi) * 0.6, wHi + (HALF - wHi) * 0.8].sort((a, b) => a - b);
    const A = [...left, HALF, ...left.slice().reverse().map((a) => Math.PI - a)];
    return { r, y0, A, wLo, wHi, aD };
  };
  const pos = [], nor = [], col = [], cc = new THREE.Color();
  const put = (x, y, z, nx, ny, color) => { pos.push(x, y, z); nor.push(nx, ny, 0); cc.set(color); col.push(cc.r, cc.g, cc.b); };
  const shade = (a) => (a < 0.02 + (Math.asin(Math.max(-1, (c.winY - halfY - yc(0)) / rl(0)))) || a > Math.PI - (Math.asin(Math.max(-1, (c.winY - halfY - yc(0)) / rl(0)))) ? DADO : a > 1.15 && a < Math.PI - 1.15 ? CEIL : LINING);
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i], zb2 = zs[i + 1], R0 = ring(za), R1 = ring(zb2), win = isWin(za, zb2), door = isDoor(za, zb2);
    for (let j = 0; j < R0.A.length - 1; j++) {
      const am = (R0.A[j] + R0.A[j + 1]) / 2;
      if (win && ((am > R0.wLo && am < R0.wHi) || (am > Math.PI - R0.wHi && am < Math.PI - R0.wLo))) continue;   // a window
      if (door && am < R0.aD && am < HALF) continue;                                                         // the front left door
      const p = [[R0, j, za], [R1, j, zb2], [R1, j + 1, zb2], [R0, j + 1, za]];
      const V = p.map(([Rg, k, zz]) => { const a = Rg.A[k]; return [Math.cos(a) * Rg.r, Rg.y0 + Math.sin(a) * Rg.r, zz, -Math.cos(a), -Math.sin(a)]; });
      const color = shade(am);
      for (const k of [0, 1, 2, 0, 2, 3]) put(V[k][0], V[k][1], V[k][2], V[k][3], V[k][4], color);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // which way round: make the first face look in
  return g;
}

// lay a flat shape (u along z, v up the wall) onto the lining at (zc, height yc0) on side sd (+1 left, -1 right), pushed in by inset
function bend(geo, P, zc, ycAbs, sd, inset) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const p = g.attributes.position, n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i), z = zc + u, r = P.rl(z) - inset, y0 = P.yc(z);
    const a = Math.asin(Math.max(-0.999, Math.min(0.999, (ycAbs - y0) / r))) + v / r;
    p.setXYZ(i, sd * Math.cos(a) * r, y0 + Math.sin(a) * r, z);
    n[i * 3] = -sd * Math.cos(a); n[i * 3 + 1] = -Math.sin(a); n[i * 3 + 2] = 0;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  if (sd < 0) { const idx = []; for (let i = 0; i < p.count; i += 3) idx.push(i, i + 2, i + 1); const g2 = g.clone(); g2.setIndex(idx); const out = g2.toNonIndexed(); g.dispose(); return out; }
  return g;
}

// ------------------------------------------------------------------------------------------------ seats and people
function seatParts(parts, s, P, colors) {
  const f = P.floorY, biz = s.cls === 'business', w = s.w, z0 = s.z0, x = s.x;
  const cw = w - (biz ? 0.2 : 0.07);
  if (!biz) {
    for (const o of [-1, 1]) parts.push({ geo: B(0.04, 0.3, 0.05), color: FRAME, x: x + o * (cw / 2 - 0.05), y: f + 0.15, z: z0 + 0.38 }, { geo: B(0.04, 0.05, 0.5), color: FRAME, x: x + o * (cw / 2 - 0.05), y: f + 0.03, z: z0 + 0.28 });
    parts.push({ geo: B(cw, 0.06, 0.48), color: FRAME, x, y: f + 0.31, z: z0 + 0.28 });                                        // pan
    parts.push({ geo: B(cw, 0.11, 0.47), color: colors.seat, x, y: f + 0.39, z: z0 + 0.3, rx: -0.06 });                          // cushion
    parts.push({ geo: B(cw, 0.7, 0.1), color: colors.seat, x, y: f + 0.8, z: z0 + 0.06, rx: -0.2 });                             // back
    parts.push({ geo: B(cw - 0.02, 0.66, 0.035), color: SHELL, x, y: f + 0.79, z: z0 - 0.01, rx: -0.2 });                       // its shell
    parts.push({ geo: B(cw - 0.06, 0.2, 0.012), color: colors.cover, x, y: f + 1.03, z: z0 + 0.06, rx: -0.2 });               // headrest cover
    parts.push({ geo: B(0.2, 0.13, 0.012), color: 0x121821, x, y: f + 0.92, z: z0 - 0.06, rx: -0.2 });                         // the screen in the back of it
    parts.push({ geo: B(cw - 0.1, 0.02, 0.24), color: SHELL, x, y: f + 0.7, z: z0 - 0.17, rx: -0.2 });                         // tray table, stowed (seen edge on)
    for (const o of [-1, 1]) parts.push({ geo: B(0.05, 0.05, 0.4), color: 0x4a4f57, x: x + o * (w / 2 - 0.018), y: f + 0.6, z: z0 + 0.26 }, { geo: B(0.035, 0.24, 0.05), color: FRAME, x: x + o * (w / 2 - 0.018), y: f + 0.46, z: z0 + 0.1 });
  } else {
    // a wide business seat in a shell with side consoles
    parts.push({ geo: B(cw, 0.14, 0.6), color: colors.biz, x, y: f + 0.42, z: z0 + 0.42 });
    parts.push({ geo: B(cw, 0.9, 0.14), color: colors.biz, x, y: f + 0.88, z: z0 + 0.12, rx: -0.18 });
    parts.push({ geo: B(cw - 0.1, 0.22, 0.02), color: colors.cover, x, y: f + 1.22, z: z0 + 0.13, rx: -0.18 });
    parts.push({ geo: B(cw + 0.04, 1.05, 0.05), color: colors.shell, x, y: f + 0.62, z: z0 - 0.02 });                          // the shell behind
    parts.push({ geo: B(cw * 0.9, 0.34, 0.4), color: colors.shell, x, y: f + 0.17, z: z0 + 0.9 });                             // footrest / leg rest
    for (const o of [-1, 1]) {
      parts.push({ geo: B(0.1, 0.62, 0.8), color: colors.shell, x: x + o * (w / 2 - 0.05), y: f + 0.31, z: z0 + 0.42 });     // console
      parts.push({ geo: B(0.11, 0.03, 0.8), color: 0x3a3127, x: x + o * (w / 2 - 0.05), y: f + 0.63, z: z0 + 0.42 });         // its wood top
    }
    parts.push({ geo: B(0.34, 0.22, 0.02), color: 0x0f141c, x, y: f + 0.98, z: z0 - 0.055 });                                 // the screen for the seat behind
  }
}
// eyes, brows, nose and mouth on a head facing +z (zf = the front of the face)
function faceParts(parts, x, hy, zf, skin) {
  for (const o of [-1, 1]) {
    parts.push({ geo: B(0.034, 0.024, 0.012), color: 0xf4f1ea, x: x + o * 0.038, y: hy + 0.018, z: zf - 0.004 });
    parts.push({ geo: B(0.016, 0.018, 0.01), color: 0x1c140e, x: x + o * 0.038, y: hy + 0.018, z: zf + 0.003 });
    parts.push({ geo: B(0.04, 0.009, 0.01), color: 0x3a2a1c, x: x + o * 0.04, y: hy + 0.048, z: zf - 0.006, rz: o * -0.12 });
  }
  parts.push({ geo: B(0.024, 0.045, 0.03), color: mix(skin, 0x000000, 0.08), x, y: hy - 0.01, z: zf - 0.002 });
  parts.push({ geo: B(0.042, 0.009, 0.01), color: 0x8a3f38, x, y: hy - 0.05, z: zf - 0.012 });
}
// a passenger sitting in seat s (facing +z): hips in the seat, thighs on the cushion, feet on the floor
function personParts(parts, s, P, r) {
  const f = P.floorY, x = s.x, z0 = s.z0, biz = s.cls === 'business';
  const skin = SKIN[Math.floor(r() * SKIN.length)], shirt = SHIRT[Math.floor(r() * SHIRT.length)], pants = PANTS[Math.floor(r() * PANTS.length)], hair = HAIR[Math.floor(r() * HAIR.length)];
  const sy = f + (biz ? 0.5 : 0.46), hz = z0 + (biz ? 0.24 : 0.2);         // seat top, hip
  for (const o of [-1, 1]) {
    parts.push({ geo: CY(0.075, 0.066, 0.44, 7), color: pants, x: x + o * 0.1, y: sy + 0.04, z: hz + 0.22, rx: HALF });             // thigh
    parts.push({ geo: CY(0.06, 0.052, 0.42, 7), color: pants, x: x + o * 0.1, y: f + 0.24, z: hz + 0.46, rx: 0.12 });                // shin
    parts.push({ geo: B(0.1, 0.07, 0.24), color: 0x2b2b30, x: x + o * 0.1, y: f + 0.035, z: hz + 0.53 });                            // shoe
    parts.push({ geo: CY(0.05, 0.045, 0.3, 7), color: shirt, x: x + o * 0.2, y: sy + 0.38, z: hz + 0.02, rx: 0.2 });                  // upper arm
    parts.push({ geo: CY(0.042, 0.038, 0.27, 7), color: skin, x: x + o * 0.17, y: sy + 0.2, z: hz + 0.17, rx: 1.3 });                // forearm on the lap
    parts.push({ geo: SP(0.045, 5, 3), color: skin, x: x + o * 0.15, y: sy + 0.17, z: hz + 0.32 });                                  // hand
  }
  parts.push({ geo: CY(0.16, 0.15, 0.16, 8), color: pants, x, y: sy + 0.06, z: hz, sz: 0.72 });                                       // hips
  parts.push({ geo: CY(0.185, 0.155, 0.5, 8), color: shirt, x, y: sy + 0.34, z: hz - 0.03, sz: 0.62, rx: -0.12 });                     // body, leaning back a little
  for (const o of [-1, 1]) parts.push({ geo: SP(0.075, 5, 3), color: shirt, x: x + o * 0.18, y: sy + 0.55, z: hz - 0.06, sy: 0.85 });
  const hy = sy + 0.78, hzz = hz - 0.07;
  parts.push({ geo: CY(0.05, 0.055, 0.12, 7), color: skin, x, y: hy - 0.15, z: hzz });
  parts.push({ geo: SP(0.11, 10, 7), color: skin, x, y: hy, z: hzz, sx: 0.92, sy: 1.1 });
  faceParts(parts, x, hy, hzz + 0.1, skin);
  parts.push({ geo: new THREE.SphereGeometry(0.118, 10, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), color: hair, x, y: hy + 0.015, z: hzz - 0.012, rx: -0.35 });
  if (r() < 0.35) parts.push({ geo: CY(0.085, 0.07, 0.28, 7), color: hair, x, y: hy - 0.14, z: hzz - 0.075, sz: 0.6 });               // long hair
}
// a cabin attendant standing (facing dir: +1 toward the nose, -1 aft)
function crewParts(parts, x, z, dir, P, colors) {
  const f = P.floorY, uni = colors.uniform, skin = SKIN[(Math.abs(Math.round(z * 7)) % SKIN.length)];
  for (const o of [-1, 1]) { parts.push({ geo: CY(0.07, 0.06, 0.82, 7), color: 0x1d2230, x: x + o * 0.09, y: f + 0.45, z }); parts.push({ geo: B(0.09, 0.07, 0.23), color: 0x111111, x: x + o * 0.09, y: f + 0.035, z: z + dir * 0.04 }); }
  parts.push({ geo: CY(0.19, 0.16, 0.58, 8), color: uni, x, y: f + 1.15, z, sz: 0.62 });
  parts.push({ geo: CY(0.17, 0.16, 0.2, 8), color: 0x1d2230, x, y: f + 0.86, z, sz: 0.7 });
  for (const o of [-1, 1]) { parts.push({ geo: CY(0.05, 0.044, 0.55, 7), color: uni, x: x + o * 0.235, y: f + 1.12, z }); parts.push({ geo: SP(0.047, 6, 4), color: skin, x: x + o * 0.24, y: f + 0.83, z }); }
  parts.push({ geo: B(0.24, 0.035, 0.02), color: colors.accent, x, y: f + 1.38, z: z + dir * 0.1 });                                   // scarf
  parts.push({ geo: CY(0.05, 0.055, 0.1, 7), color: skin, x, y: f + 1.47, z });
  parts.push({ geo: SP(0.11, 12, 9), color: skin, x, y: f + 1.62, z, sx: 0.92, sy: 1.1 });
  if (dir > 0) faceParts(parts, x, f + 1.62, z + 0.1, skin);
  else { const fp = []; faceParts(fp, 0, 0, 0.1, skin); for (const q of fp) parts.push({ ...q, x: x + q.x, y: f + 1.62 + q.y, z: z - q.z, ry: Math.PI }); }
  parts.push({ geo: new THREE.SphereGeometry(0.118, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), color: 0x2a1d14, x, y: f + 1.635, z: z - dir * 0.012, rx: -dir * 0.35 });
  parts.push({ geo: SP(0.07, 6, 5), color: 0x2a1d14, x, y: f + 1.6, z: z - dir * 0.12 });                                              // bun
}

// ------------------------------------------------------------------------------------------------ the whole cabin
export function buildCabin(c, opts = {}) {
  const P = cabinPlan(c, opts);
  const r = rng(opts.seed || 7);
  const { floorY: f, zFront, zRear, hwF, door0, door1 } = P;
  const colors = {
    seat: mix(c.cheat, 0x252c3a, 0.55), cover: 0xe9eaec, biz: mix(c.cheat, 0x3a2f28, 0.72), shell: 0xd9d4c8,
    uniform: mix(c.cheat, 0x1d2738, 0.25), accent: c.tail,
  };
  const parts = [], lights = [], geos = [], texts = [];
  const box = (w, h, d, color, x, y, z, o = {}) => parts.push({ geo: B(w, h, d), color, x, y, z, ...o });
  const lamp = (w, h, d, color, x, y, z, o = {}) => lights.push({ geo: B(w, h, d), color, x, y, z, ...o });

  // windows: the same row the outside has, less those at the doors
  const wins = [];
  if (!P.freighter) for (let z = c.win0; z < c.win1; z += c.winPitch) if (z > zRear + 0.2 && z < zFront - 0.2 && Math.abs(z - door0) > 0.7 && Math.abs(z - door1) > 0.7) wins.push({ z });
  geos.push(liningGeo(c, P, wins));
  // each window: the reveal through to the skin, a bezel with round corners, and its blind part way down
  {
    const sh = new THREE.Shape(); const ow = 0.165, oh = 0.225; sh.moveTo(-ow, -oh); sh.lineTo(ow, -oh); sh.lineTo(ow, oh); sh.lineTo(-ow, oh); sh.lineTo(-ow, -oh);
    const hole = new THREE.Path(), iw = 0.115, ih = 0.165, cr = 0.07;
    hole.moveTo(-iw + cr, -ih); hole.lineTo(iw - cr, -ih); hole.quadraticCurveTo(iw, -ih, iw, -ih + cr); hole.lineTo(iw, ih - cr); hole.quadraticCurveTo(iw, ih, iw - cr, ih); hole.lineTo(-iw + cr, ih); hole.quadraticCurveTo(-iw, ih, -iw, ih - cr); hole.lineTo(-iw, -ih + cr); hole.quadraticCurveTo(-iw, -ih, -iw + cr, -ih);
    sh.holes.push(hole);
    const bezel = new THREE.ShapeGeometry(sh, 4);
    for (const w of wins) for (const sd of [-1, 1]) {
      geos.push(colored(bend(bezel, P, w.z, c.winY, sd, 0.006), BEZEL));
      // the reveal: four faces from the lining opening out to the skin
      const rIn = P.rl(w.z), rOut = P.rl(w.z) + 0.085, y0 = P.yc(w.z);
      const pt = (rr, dz, dy) => { const a = Math.asin(Math.max(-0.999, Math.min(0.999, (c.winY + dy - y0) / rr))); return [sd * Math.cos(a) * rr, y0 + Math.sin(a) * rr, w.z + dz]; };
      const quad = (a, b, cc, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...cc, ...a, ...cc, ...d], 3)); g.computeVertexNormals(); return g; };
      const dzI = 0.125, dyI = 0.18, dzO = 0.115, dyO = 0.165;
      const I = [pt(rIn, -dzI, -dyI), pt(rIn, dzI, -dyI), pt(rIn, dzI, dyI), pt(rIn, -dzI, dyI)];
      const O = [pt(rOut, -dzO, -dyO), pt(rOut, dzO, -dyO), pt(rOut, dzO, dyO), pt(rOut, -dzO, dyO)];
      for (let k = 0; k < 4; k++) {
        const k2 = (k + 1) % 4;
        const g = sd > 0 ? quad(I[k], O[k], O[k2], I[k2]) : quad(I[k], I[k2], O[k2], O[k]);
        geos.push(colored(g, REVEAL));
      }
      // the blind, pulled part way down on some windows
      const down = r() < 0.4 ? 0.05 + r() * 0.5 : 0;
      if (down > 0) {
        const hgt = 0.33 * down, g = new THREE.PlaneGeometry(0.23, hgt); g.translate(0, 0.165 - hgt / 2, 0);
        geos.push(colored(bend(g, P, w.z, c.winY, sd, -0.07), 0xe4e1da));
      }
    }
  }

  // the floor: carpet, a darker runner down each aisle, vinyl in the galleys and at the doors
  box(hwF * 2 + 0.2, 0.06, zFront - zRear, CARPET, 0, f - 0.03, (zFront + zRear) / 2);
  const ecoA = P.ecoSection ? across(P.ecoSection.sp) : null;
  if (ecoA) for (const ax of ecoA.aisles) box(0.42, 0.006, P.ecoSection.z1 - P.ecoSection.z0, RUNNER, ax, f + 0.004, (P.ecoSection.z0 + P.ecoSection.z1) / 2);
  for (const dz of [door0, door1]) box(hwF * 2, 0.008, 1.22, VINYL, 0, f + 0.005, dz);
  box(hwF * 2, 0.008, zFront - door0 - 0.6, VINYL, 0, f + 0.005, (zFront + door0 + 0.6) / 2);

  // the bulkheads: the flight deck (front) and the rear pressure bulkhead, closing the tube
  for (const [zz, dir] of [[zFront, -1], [zRear, 1]]) {
    const g = new THREE.CircleGeometry(P.rl(zz) + 0.02, 40); if (dir < 0) g.rotateY(Math.PI); g.translate(0, P.yc(zz), zz);
    geos.push(colored(g, 0xe2dfd8));
  }
  // the flight-deck door, its peephole and keypad
  box(0.86, 1.98, 0.05, 0x9aa0a8, 0, f + 0.99, zFront - 0.03); box(0.92, 0.04, 0.06, 0x6d727a, 0, f + 2.0, zFront - 0.03);
  box(0.03, 0.03, 0.02, 0x15181d, 0, f + 1.6, zFront - 0.06); box(0.03, 0.2, 0.04, 0x2a2d33, 0.33, f + 1.0, zFront - 0.07);
  box(0.09, 0.13, 0.02, 0x2a2d33, -0.6, f + 1.3, zFront - 0.06); lamp(0.05, 0.05, 0.01, 0x55e07a, -0.6, f + 1.34, zFront - 0.072);

  // front galley: carts under a worktop, ovens and lockers above, lights
  {
    const G = P.galley, gx = (G.x0 + G.x1) / 2, gw = G.x1 - G.x0, gz = G.z0;
    box(gw, 1.02, 0.76, 0xcfd2d6, gx, f + 0.51, (G.z0 + G.z1) / 2 + 0.02);
    for (let k = 0; k < Math.floor(gw / 0.32); k++) { const xx = G.x0 + 0.18 + k * 0.32; box(0.3, 0.98, 0.015, 0xaeb3b9, xx, f + 0.5, gz - 0.005); box(0.08, 0.03, 0.02, 0x2a2d33, xx, f + 0.9, gz - 0.015); }
    box(gw, 0.04, 0.8, STEEL, gx, f + 1.04, (G.z0 + G.z1) / 2);
    box(gw, 0.62, 0.42, 0xd7dadd, gx, f + 1.75, G.z1 - 0.22);
    for (let k = 0; k < Math.floor(gw / 0.36); k++) { const xx = G.x0 + 0.2 + k * 0.36; box(0.3, 0.26, 0.015, 0x2b2f36, xx, f + 1.82, G.z1 - 0.44); lamp(0.04, 0.02, 0.005, 0x60d070, xx + 0.1, f + 1.66, G.z1 - 0.445); }
    box(0.22, 0.3, 0.25, 0x30343c, gx - gw / 2 + 0.2, f + 1.21, G.z1 - 0.2);                                       // coffee maker
    lamp(gw - 0.1, 0.02, 0.06, 0xfff4dc, gx, f + 1.43, G.z1 - 0.43);
    if (P.lav.x0 > -hwF + 0.4) box(P.lav.x0 + hwF, 1.95, zFront - P.lav.z1, 0xdcd9d2, (P.lav.x0 - hwF) / 2, f + 0.98, (zFront + P.lav.z1) / 2);
  }
  // the toilet: walls, the toilet, a basin and mirror, a light; its door is its own mesh (it slides open)
  {
    const L = P.lav, lw = L.x1 - L.x0, lx = (L.x0 + L.x1) / 2, H = 1.98, WALL = 0xdedbd3;
    box(lw + 0.06, H, 0.05, WALL, lx, f + H / 2, L.z0 - 0.03); box(lw + 0.06, H, 0.05, WALL, lx, f + H / 2, L.z1 + 0.03);
    const dz0 = L.doorZ - L.doorW / 2, dz1 = L.doorZ + L.doorW / 2;
    box(0.05, H, dz0 - L.z0 + 0.05, WALL, L.x1 + 0.03, f + H / 2, (dz0 + L.z0 - 0.05) / 2); box(0.05, H, L.z1 + 0.05 - dz1, WALL, L.x1 + 0.03, f + H / 2, (dz1 + L.z1 + 0.05) / 2);
    box(0.05, 0.2, L.doorW, WALL, L.x1 + 0.03, f + H - 0.1, L.doorZ);
    box(lw + 0.06, 0.04, L.z1 - L.z0 + 0.06, 0xf0efea, lx, f + H, (L.z0 + L.z1) / 2);                                  // its ceiling
    box(lw, 0.005, L.z1 - L.z0, 0x9aa3ad, lx, f + 0.006, (L.z0 + L.z1) / 2);                                       // grey floor
    // the toilet: a steel bowl on a pedestal, seat and lid, against the outer wall
    const tx = L.x0 + 0.24, tz = L.z0 + 0.26;
    box(0.36, 0.38, 0.4, 0xe9e8e4, tx, f + 0.19, tz);
    parts.push({ geo: CY(0.19, 0.17, 0.07, 18), color: 0xf6f6f4, x: tx, y: f + 0.41, z: tz + 0.03, sz: 1.15 });
    parts.push({ geo: CY(0.19, 0.19, 0.025, 18), color: 0xfafaf8, x: tx, y: f + 0.62, z: tz - 0.13, rx: -1.35, sz: 1.15 });    // lid up
    box(0.3, 0.42, 0.1, 0xe9e8e4, tx, f + 0.6, L.z0 + 0.04);                                                       // the tank behind
    box(0.1, 0.03, 0.05, STEEL, tx, f + 0.83, L.z0 + 0.06);                                                         // flush button
    // basin and mirror on the front wall
    const bx = lx + 0.05, bz = L.z1 - 0.2;
    box(Math.min(0.55, lw - 0.1), 0.06, 0.36, 0xe9e8e4, bx, f + 0.86, bz);
    parts.push({ geo: CY(0.12, 0.08, 0.06, 16), color: STEEL, x: bx, y: f + 0.88, z: bz });
    box(0.03, 0.1, 0.03, STEEL, bx, f + 0.95, bz + 0.14);
    box(Math.min(0.5, lw - 0.12), 0.5, 0.01, 0xb8c6d2, bx, f + 1.4, L.z1 - 0.005);
    lamp(Math.min(0.5, lw - 0.12), 0.04, 0.02, 0xfff6e0, bx, f + 1.7, L.z1 - 0.02);
    box(0.25, 0.2, 0.08, 0xd2d0ca, L.x0 + 0.15, f + 1.2, L.z1 - 0.1);                                            // towels
    // the VACANT sign by the door
    texts.push({ cell: 63, w: 0.16, h: 0.16, x: L.x1 + 0.058, y: f + 1.62, z: dz1 + 0.12, ry: HALF });
  }

  // seats, rows and the people in them
  const mySeat = opts.mySeat || null;
  for (const s of P.seats) {
    seatParts(parts, s, P, colors);
    const fill = s.cls === 'business' ? 0.6 : 0.78;
    s.taken = !(mySeat && s.label === mySeat) && r() < fill;
    if (s.taken) personParts(parts, s, P, r);
  }
  // overhead bins with the service panel under them, a cove light over them, and the row numbers on their edges
  const binsFor = (sec) => {
    if (!sec) return;
    const A = across(sec.sp), z0 = sec.z0 + 0.03, z1 = sec.z1 - 0.03, zm = (z0 + z1) / 2, len = z1 - z0;
    const top = Math.min(2.1, P.yc(zm) + P.rl(zm) - f - 0.14), lo = top - 0.42;
    for (const sd of [-1, 1]) {
      const outer = A.blocks[sd > 0 ? 0 : A.blocks.length - 1], xIn = sd > 0 ? outer.x0 + 0.28 : outer.x1 - 0.28;
      const xWall = sd * (P.hwAt(zm, lo) + 0.03);
      const w = Math.abs(xWall - xIn), cx = (xWall + xIn) / 2;
      box(w, top - lo, len, BIN, cx, f + (lo + top) / 2, zm);
      box(0.012, 0.03, len, 0x7c7a74, xIn - sd * 0.006, f + lo + 0.1, zm);                                        // the latch line
      for (let zz = z0 + 1.6; zz < z1 - 0.3; zz += 1.6) box(0.02, top - lo, 0.012, SEAM, xIn - sd * 0.005, f + (lo + top) / 2, zz);
      box(w - 0.05, 0.03, len, PSU, cx + sd * 0.02, f + lo - 0.015, zm);                                         // service panel
      lamp(0.03, 0.012, len, 0xfff2d6, xIn + sd * 0.04, f + top + 0.02, zm);                                     // the cove light washing the ceiling
      for (const row of P.rows) {
        if (row.z0 < sec.z0 - 0.01 || row.z1 > sec.z1 + 0.01) continue;
        const rz = row.z0 + 0.3;
        if (row.n <= 62) texts.push({ cell: row.n - 1, w: 0.11, h: 0.11, x: xIn - sd * 0.008, y: f + lo + 0.27, z: rz, ry: -sd * HALF });
        for (const s of row.seats.filter((q) => q.g === (sd > 0 ? 0 : A.blocks.length - 1))) lamp(0.05, 0.008, 0.05, 0xfffbe8, s.x, f + lo - 0.034, rz + 0.05);   // reading lights
      }
    }
    if (A.blocks.length === 3) {                                                                                // the middle bins of a twin-aisle cabin
      const b = A.blocks[1], cw = b.x1 - b.x0 - 0.4;
      box(cw, 0.42, len, BIN, (b.x0 + b.x1) / 2, f + top - 0.11, zm);
      for (const o of [-1, 1]) box(0.012, 0.03, len, 0x7c7a74, (b.x0 + b.x1) / 2 + o * cw / 2, f + top - 0.22, zm);
      box(cw - 0.06, 0.03, len, PSU, (b.x0 + b.x1) / 2, f + top - 0.335, zm);
      lamp(cw * 0.6, 0.012, len, 0xfff2d6, (b.x0 + b.x1) / 2, f + top + 0.11, zm);
    }
  };
  binsFor(P.bizSection); binsFor(P.ecoSection);
  // the class divider: a low wall each side of the aisle and the curtain, tied back
  if (P.divider) {
    const A = across(P.ecoSection.sp);
    for (const b of A.blocks) {
      box(b.x1 - b.x0, 1.32, 0.05, 0xcfcbc3, (b.x0 + b.x1) / 2, f + 0.66, P.divider.z);
      box(b.x1 - b.x0, 0.03, 0.08, 0x8a857c, (b.x0 + b.x1) / 2, f + 1.33, P.divider.z);
    }
    for (const ax of A.aisles) {
      box(0.5, 0.03, 0.03, STEEL, ax, f + 2.0, P.divider.z);                                                    // the curtain rail
      for (const o of [-1, 1]) for (let k = 0; k < 3; k++) box(0.05, 1.86 - k * 0.03, 0.035, mix(colors.uniform, 0x000000, k * 0.12), ax + o * (0.2 - k * 0.035), f + 1.06, P.divider.z + (k % 2) * 0.02);   // gathered folds
    }
  }
  // the wing box under the floor comes up near the walls over the wing: a low riser covers it
  if (!c.high && c.wingTop + 0.1 > f) {
    const hgt = c.wingTop + 0.1 - f, zb = c.wingZ + 0.1, za = c.wingZ - c.chord - 0.1;
    for (const sd of [-1, 1]) box(hwF - c.rootX + 0.12, hgt, zb - za, DADO, sd * (c.rootX - 0.05 + (hwF - c.rootX + 0.12) / 2), f + hgt / 2, (za + zb) / 2);
  }
  // the rear galley, right across the back
  {
    const G = P.rearGalley, gz = (G.z0 + G.z1) / 2, gw = hwF * 2;
    box(gw, 1.02, G.z1 - G.z0, 0xcfd2d6, 0, f + 0.51, gz);
    for (let xx = -hwF + 0.3; xx < hwF - 0.2; xx += 0.32) box(0.3, 0.98, 0.015, 0xaeb3b9, xx, f + 0.5, G.z1 + 0.005);
    box(gw, 0.04, G.z1 - G.z0 + 0.04, STEEL, 0, f + 1.04, gz);
    box(gw, 0.7, 0.4, 0xd7dadd, 0, f + 1.72, G.z0 + 0.2);
    lamp(gw * 0.8, 0.02, 0.05, 0xfff4dc, 0, f + 1.36, G.z0 + 0.42);
  }
  // freighter: the containers, netting rails, a roller floor
  if (P.cargo) for (const cz of P.cargo) for (const sd of [-1, 1]) {
    const w = hwF - 0.5, h = Math.min(2.4, P.yc(cz) + P.rl(cz) * 0.7 - f);
    box(w, h, 1.53, 0xb9bdc2, sd * (0.48 + w / 2), f + h / 2, cz);
    box(w + 0.02, 0.06, 1.55, 0x7c8187, sd * (0.48 + w / 2), f + 0.03, cz);
    for (const o of [-1, 1]) box(0.04, h, 0.04, 0x8b9096, sd * 0.47, f + h / 2, cz + o * 0.74);
  }
  // the doors from inside: a panel with its window, handle and the red arming bar. The front left one opens.
  const doorPanel = (sd, dz) => {
    const out = [], a = Math.asin((f + c.dh / 2 - P.yc(dz)) / P.rl(dz)), x = sd * (Math.cos(a) * P.rl(dz) - 0.03), y = f + c.dh / 2;
    const rz = sd > 0 ? a : -a;
    out.push({ geo: B(0.05, c.dh + 0.06, c.dw + 0.1), color: 0xd8d5ce, x, y, z: dz, rz });
    out.push({ geo: B(0.04, 0.24, 0.17), color: 0x1e2630, x: x - sd * 0.02, y: y + c.dh * 0.22, z: dz, rz });
    out.push({ geo: B(0.06, 0.05, 0.4), color: STEEL, x: x - sd * 0.04, y: y + 0.05, z: dz, rz });
    out.push({ geo: B(0.05, 0.04, c.dw * 0.7), color: 0xc0182b, x: x - sd * 0.035, y: y - c.dh * 0.32, z: dz, rz });
    return out;
  };
  for (const [sd, dz] of [[-1, door0], [1, door1], [-1, door1]]) parts.push(...doorPanel(sd, dz));
  // EXIT signs over every door
  for (const dz of [door0, door1]) for (const sd of [-1, 1]) texts.push({ cell: 62, w: 0.24, h: 0.12, x: sd * (P.hwAt(dz, c.dh + 0.12) - 0.04), y: f + c.dh + 0.14, z: dz, ry: -sd * HALF });
  // ceiling lights down the middle of the front entry
  lamp(0.5, 0.012, 0.5, 0xfff6e4, 0, P.yc(door0) + P.rl(door0) - 0.07, door0);
  // the crew: one by the front galley, one at the back
  crewParts(parts, -(hwF - 0.42), door0 + 0.05, -1, P, colors);                                       // (by the door opposite, out of the way)
  crewParts(parts, -0.3, P.rearGalley.z1 + 0.35, 1, P, colors);

  // ---- put it together: one mesh for the cabin, one for the lights, one for the signs ----
  geos.push(mergeParts(parts));
  const group = new THREE.Group(); group.name = 'cabin';
  const mesh = new THREE.Mesh(joinColored(geos), cabinMat()); mesh.userData.noAO = true; mesh.raycast = () => {}; group.add(mesh);
  if (lights.length) { const lm = new THREE.Mesh(mergeParts(lights), lightMat()); lm.userData.noAO = true; group.add(lm); }
  if (texts.length) {
    const pos = [], uv = [];
    for (const t of texts) {
      const g = new THREE.PlaneGeometry(t.w, t.h); g.rotateY(t.ry || 0); g.translate(t.x, t.y, t.z);
      const u0 = (t.cell % 8) / 8, v0 = 1 - (Math.floor(t.cell / 8) + 1) / 8, q = g.toNonIndexed(), uu = q.attributes.uv;
      for (let i = 0; i < uu.count; i++) uu.setXY(i, u0 + uu.getX(i) / 8, v0 + uu.getY(i) / 8);
      pos.push(...q.attributes.position.array); uv.push(...uu.array); g.dispose(); q.dispose();
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.computeVertexNormals();
    const tm = new THREE.Mesh(tg, textMat()); tm.userData.noAO = true; group.add(tm);
  }
  // the front left door (shown when it is shut) and the toilet door (slides into the wall to open)
  const fd = new THREE.Mesh(mergeParts(doorPanel(1, door0)), cabinMat()); group.add(fd);
  const L = P.lav;
  const ld = new THREE.Mesh(mergeParts([{ geo: B(0.025, 1.78, L.doorW), color: 0xd2cec6, y: 0.89 }, { geo: B(0.04, 0.03, 0.12), color: STEEL, x: 0.02, y: 0.95, z: L.doorW / 2 - 0.08 }]), cabinMat());
  ld.position.set(L.x1 + 0.03, f, L.doorZ); group.add(ld);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });

  return {
    group, plan: P,
    setDoorOpen(open) { fd.visible = !open; },
    setLavOpen(k) { ld.position.z = L.doorZ - Math.max(0, Math.min(1, k)) * (L.doorW - 0.06); },
  };
}
