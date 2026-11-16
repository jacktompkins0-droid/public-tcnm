// houstoncity.js — downtown Houston as a real city: a street grid with kerbs, sidewalks, crossings, lamps
// and trees; towers and brick blocks standing on the lots and facing the streets; a red street tram
// that runs a loop round downtown and stops at four places (ride it with E); and the T Racing fan zone
// (Houston's own grand prix team, silver and red: the game's own, see cotarace.js TEAMS).
//
// Laid out in plain x / z: avenues run north-south at AV, streets run east-west at ST. Everything is
// draped on the ground as it is (the land rises about 3 m across downtown).
import * as THREE from 'three';
import { buildTower, buildBlock, groundMaterial, GROUND_TILE } from './gfx/city.js';
import { buildSpeedElectric, buildSpeedCar } from './gfx/speedtrain.js';
import { buildF1Car } from './gfx/f1car.js';
import { makeRig, dressRig } from './gfx/human.js';
import { TEAMS } from './cotarace.js';
import { addLamp } from './gfx/nightlights.js';
import { mergeParts, PART_MAT, mulberry32, clamp } from './util.js';
import { heightAt, meshHeightAt, addBlocker } from './world.js';

export const HOUSTON_GRID = { avenues: [2552, 2628, 2704, 2780, 2856], streets: [1350, 1406, 1462], roadHalf: 4, walk: 3 };
const { avenues: AV, streets: ST, roadHalf: RH, walk: SW } = HOUSTON_GRID;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const gy = (x, z) => Math.max(heightAt(x, z), meshHeightAt(x, z));

// a patch of street, sidewalk or plaza laid on the ground (a grid of small faces so it follows the land)
const TINT = { asphalt: 0x62656b, paving: 0xbdb9b0, lawn: 0x5f9a4c, gravel: 0x9a958c };
function patch(x0, z0, x1, z1, kind, lift, tint) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 8)), nz = Math.max(1, Math.ceil((z1 - z0) / 8)), tile = GROUND_TILE[kind] || 6;
  const pos = [], uv = [], idx = [], col = [], c = new THREE.Color(tint ?? TINT[kind] ?? 0xffffff);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, gy(x, z) + lift, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));     // the ground materials are tinted by vertex colour
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true;
  return m;
}
function wordsSign(text, bg, fg, w, h, x, y, z, yaw, lit = false) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  let size = Math.round(c.height * 0.62); g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`;
  while (g.measureText(text).width > c.width * 0.9 && size > 10) { size -= 4; g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2 + size * 0.04);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  m.position.set(x, y, z); m.rotation.y = yaw;
  return m;
}

export function buildHoustonDowntown(scene) {
  const group = new THREE.Group(); scene.add(group);
  const rng = mulberry32(0x7ac1);
  const parts = [];                                   // small coloured things, merged at the end
  const P = (geo, color, x, y, z, ry = 0) => parts.push({ geo, color, x, y, z, ry });
  const X0 = AV[0], X1 = AV[AV.length - 1], Z0 = ST[0], Z1 = ST[ST.length - 1], OUT = RH + SW;

  // ---- streets and sidewalks ----
  group.add(patch(X0 - OUT - 4, Z0 - OUT - 4, X1 + OUT + 4, Z1 + OUT + 4, 'paving', 0.06));     // sidewalks and lots: one paved sheet
  for (const z of ST) group.add(patch(X0 - RH, z - RH, X1 + RH, z + RH, 'asphalt', 0.12));
  for (const x of AV) group.add(patch(x - RH, Z0 - RH, x + RH, Z1 + RH, 'asphalt', 0.13));
  // kerbs, centre dashes, crossings
  for (const z of ST) for (let x = X0 - RH; x < X1 + RH; x += 6) {
    const cx = x + 3, nearAv = AV.some((a) => Math.abs(a - cx) < RH + 5);
    if (!nearAv) { for (const s of [-1, 1]) P(B(6, 0.16, 0.28), 0xb9b6ae, cx, gy(cx, z + s * RH) + 0.14, z + s * (RH + 0.14)); if (Math.round(x / 6) % 2 === 0) P(B(1.8, 0.02, 0.16), 0xe7c63e, cx, gy(cx, z) + 0.14, z); }
  }
  for (const x of AV) for (let z = Z0 - RH; z < Z1 + RH; z += 6) {
    const cz = z + 3, nearSt = ST.some((a) => Math.abs(a - cz) < RH + 5);
    if (!nearSt) { for (const s of [-1, 1]) P(B(0.28, 0.16, 6), 0xb9b6ae, x + s * (RH + 0.14), gy(x + s * RH, cz) + 0.14, cz); if (Math.round(z / 6) % 2 === 0) P(B(0.16, 0.02, 1.8), 0xe7c63e, x, gy(x, cz) + 0.15, cz); }
  }
  for (const x of AV) for (const z of ST) for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) {
    P(B(0.5, 0.02, 2.6), 0xe9e9e4, x + k * 1.05, gy(x, z) + 0.16, z + s * (RH + 2.2));          // crossings over the avenue's mouth
    P(B(2.6, 0.02, 0.5), 0xe9e9e4, x + s * (RH + 2.2), gy(x, z) + 0.16, z + k * 1.05);
  }
  // street lamps and trees along the sidewalks
  for (const z of ST) for (let x = X0 + 14; x < X1; x += 19) for (const s of [-1, 1]) {
    if (AV.some((a) => Math.abs(a - x) < 12)) continue;
    const lz = z + s * (RH + 1.0), y = gy(x, lz);
    if (Math.round(x / 19) % 2) { P(new THREE.CylinderGeometry(0.07, 0.1, 6.2, 8), 0x2c2f33, x, y + 3.1, lz); P(B(0.1, 0.1, 1.6), 0x2c2f33, x, y + 6.15, lz - s * 0.8); P(B(0.34, 0.12, 0.6), 0xfff1c4, x, y + 6.05, lz - s * 1.5); addLamp(x, y + 6.0, lz - s * 1.5, { ground: y + 0.16 }); }
    else { P(new THREE.CylinderGeometry(0.13, 0.17, 2.6, 8), 0x6b4a2c, x, y + 1.3, lz + s * 1.2); P(new THREE.IcosahedronGeometry(1.7, 1), 0x3f7d3a, x, y + 3.9, lz + s * 1.2); P(B(1.4, 0.06, 1.4), 0x4a4d52, x, y + 0.1, lz + s * 1.2); }
  }

  // ---- the lots: towers and brick blocks facing the streets; one block is the fan zone ----
  const FAN = { i: 1, j: 1 };                        // which block (column, row)
  const tints = [0xcfe2f0, 0xe9eef2, 0xf4e8d4, 0x9fb8cc, 0xd6e6dc, 0xfff2de];
  let n = 0;
  for (let i = 0; i < AV.length - 1; i++) for (let j = 0; j < ST.length - 1; j++) {
    if (i === FAN.i && j === FAN.j) continue;
    const bx0 = AV[i] + OUT + 1, bx1 = AV[i + 1] - OUT - 1, bz0 = ST[j] + OUT + 1, bz1 = ST[j + 1] - OUT - 1;
    const lots = 3, lw = (bx1 - bx0) / lots;
    for (let k = 0; k < lots; k++) {
      const cx = bx0 + lw * (k + 0.5), cz = (bz0 + bz1) / 2;
      const mid = 1 - Math.hypot(cx - 2704, cz - 1406) / 190;
      const w = lw - 2.2, d = (bz1 - bz0) - (rng() < 0.4 ? 8 : 1);
      const tall = rng() < 0.72;
      const h = tall ? 34 + clamp(mid, 0, 1) * 90 * (0.55 + rng() * 0.45) + rng() * 16 : 12 + rng() * 9;
      const b = tall
        ? buildTower({ w, d, h, style: rng() < 0.6 ? 'glass' : 'office', tint: tints[n % tints.length], variant: n % 3, crown: ['flat', 'step', 'slab', 'spire'][Math.floor(rng() * 4)], seed: 7100 + n })
        : buildBlock({ w, d, h, style: 'brick', tint: [0xffffff, 0xf0d9c8, 0xe6e0d4][n % 3], variant: n % 3, seed: 7300 + n });
      const y = Math.min(gy(cx - w / 2, cz - d / 2), gy(cx + w / 2, cz + d / 2), gy(cx, cz));
      b.position.set(cx, y, cz); group.add(b);
      addBlocker(cx, cz, 0, w / 2 + 0.3, d / 2 + 0.3, y + (b.userData.height || h));
      n++;
    }
  }

  // ---- the red tram: a loop round downtown in the inner lane, four stops ----
  const R = 10, tx0 = X0 + 2, tx1 = X1 - 2, tz0 = Z0 + 2, tz1 = Z1 - 2, pts = [];
  const arc = (cx, cz, a0) => { for (let k = 0; k <= 8; k++) { const a = a0 + (Math.PI / 2) * k / 8; pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
  // east along the north street, south down the east avenue, west along the south street, north up the west avenue
  pts.push([tx0 + R, tz0]); pts.push([tx1 - R, tz0]); arc(tx1 - R, tz0 + R, -Math.PI / 2);
  pts.push([tx1, tz1 - R]); arc(tx1 - R, tz1 - R, 0);
  pts.push([tx0 + R, tz1]); arc(tx0 + R, tz1 - R, Math.PI / 2);
  pts.push([tx0, tz0 + R]); arc(tx0 + R, tz0 + R, Math.PI);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const LOOP = cum[cum.length - 1];
  const at = (s, out) => {
    s = ((s % LOOP) + LOOP) % LOOP; let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i];
    out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return out;
  };
  // rails set in the street, and the wire poles
  { const q = {}; for (let s = 0; s < LOOP; s += 2) { at(s + 1, q); for (const e of [-0.72, 0.72]) P(B(0.09, 0.03, 2.05), 0x3a3d42, q.x - Math.cos(q.yaw) * e, gy(q.x, q.z) + 0.15, q.z + Math.sin(q.yaw) * e, q.yaw); }
    for (let s = 12; s < LOOP; s += 38) { at(s, q); const px = q.x - Math.cos(q.yaw) * 4.6, pz = q.z + Math.sin(q.yaw) * 4.6, y = gy(px, pz); P(new THREE.CylinderGeometry(0.09, 0.12, 6.4, 8), 0x3a3d42, px, y + 3.2, pz); P(B(4.8, 0.07, 0.07), 0x3a3d42, (px + q.x) / 2, y + 6.1, (pz + q.z) / 2, q.yaw); } }
  const sOf = (x, z) => { let best = 0, bd = Infinity; const q = {}; for (let s = 0; s < LOOP; s += 2) { at(s, q); const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = s; } } return best; };
  const fx0 = AV[FAN.i] + OUT, fx1 = AV[FAN.i + 1] - OUT, fz0 = ST[FAN.j] + OUT, fz1 = ST[FAN.j + 1] - OUT, fcx = (fx0 + fx1) / 2, fcz = (fz0 + fz1) / 2;
  const stops = [
    { name: 'Main Street', s: sOf(2666, tz0) },
    { name: 'East Side', s: sOf(tx1, 1378) },
    { name: 'T Racing Fan Zone', s: sOf(fcx, tz1) },
    { name: 'Union Station Side', s: sOf(tx0, 1434) },
  ].sort((a, b) => a.s - b.s);
  { const q = {}; stops.forEach((st, n) => { at(st.s, q);
      const ax = Math.sin(q.yaw), az = Math.cos(q.yaw), rx = -Math.cos(q.yaw), rz = Math.sin(q.yaw);       // along the track; out to the kerb side
      const W = (da, dr) => [q.x + ax * da + rx * dr, q.z + az * da + rz * dr];
      const [kx, kz] = W(0, 3.6), y = gy(kx, kz) + 0.1;
      P(B(2.6, 0.34, 22), 0xa9a69f, kx, y + 0.17, kz, q.yaw); P(B(0.3, 0.36, 22), 0xe7c63e, ...((p) => [p[0], y + 0.18, p[1]])(W(0, 2.42)), q.yaw);   // platform and its yellow edge
      for (const e of [-1, 1]) { const [px, pz] = W(e * 12.4, 3.6); const r = { geo: B(2.6, 0.06, 2.9), color: 0x9a978f, x: px, y: y + 0.17, z: pz, ry: q.yaw, rx: e * 0.118 }; parts.push(r); }   // ramps at both ends
      for (const da of [-4.2, 4.2]) for (const dr of [3.0, 4.6]) { const [px, pz] = W(da, dr); P(B(0.1, 2.5, 0.1), 0x3a3d42, px, y + 1.59, pz); }
      { const [px, pz] = W(0, 3.8); P(B(2.3, 0.1, 9.2), [0x1a9b8f, 0xc8102e, 0x1a9b8f, 0xc8102e][n % 4], px, y + 2.9, pz, q.yaw); const [bx, bz] = W(0, 4.62); P(B(0.05, 1.7, 8.4), 0x9fc4d8, bx, y + 1.5, bz, q.yaw); const [cx, cz] = W(0, 4.1); P(B(0.5, 0.08, 3.4), 0x7a6a56, cx, y + 0.82, cz, q.yaw); for (const d of [-1.4, 1.4]) { const [lx, lz] = W(d, 4.1); P(B(0.4, 0.46, 0.08), 0x3a3d42, lx, y + 0.57, lz, q.yaw); } }
      { const [px, pz] = W(7.6, 4.3); P(B(0.12, 3.0, 0.12), 0x2c2f33, px, y + 1.84, pz); const board = wordsSign(`NEXT TRAM · ${stops[(n + 1) % stops.length].name.toUpperCase()}`, '#10161c', '#7fe3a1', 3.4, 0.9, px, y + 3.0, pz, q.yaw - Math.PI / 2, true); group.add(board); }
      { const [px, pz] = W(0, 3.8); group.add(wordsSign(st.name.toUpperCase(), '#f2f2f2', '#1b1d21', 5.0, 0.5, px - rx * 1.2, y + 3.2, pz - rz * 1.2, q.yaw - Math.PI / 2, false)); }
      if (n === 0) { const [px, pz] = W(-8.2, 4.0); P(B(2.2, 2.5, 2.6), 0xf1ede2, px, y + 1.59, pz, q.yaw); P(B(2.8, 0.14, 3.4), 0x1a9b8f, px, y + 2.93, pz, q.yaw); const [wx, wz] = W(-8.2, 2.86); P(B(0.06, 0.9, 1.6), 0x1b2a38, wx, y + 1.8, wz, q.yaw); P(B(0.5, 0.08, 1.8), 0x7a6a56, wx, y + 1.3, wz, q.yaw); }   // the ticket kiosk
      st.x = kx; st.z = kz; }); }

  // a modern low-floor streetcar in three jointed sections, red with a white line and dark glass (the game's own design)
  const TP = { body: 0xc8102e, stripe: 0xf2f2f2, skirt: 0x23262b, roof: 0x3a3d42, windows: true }, SC = 0.86;
  const NOSE = { len: 2.6, drop: 0.34, pw: 1.3, minW: 0.72, round: 0.42, glass: [0.08, 0.6], lamp: 0.78 };
  const sections = [
    { car: buildSpeedElectric({ ...TP, length: 9, bogieSpacing: 4.6, doors: [-1.9], pantograph: null, nose: NOSE }), off: 6.78 },
    { car: buildSpeedCar({ ...TP, length: 6.5, bogieSpacing: 4.0, doors: [0], pantograph: 0 }), off: 0 },
    { car: buildSpeedElectric({ ...TP, length: 9, bogieSpacing: 4.6, doors: [-1.9], pantograph: null, nose: NOSE, tail: true }), off: -6.78 },
  ];
  const tram = new THREE.Group(); group.add(tram);            // (the middle section; the seat rides on it)
  for (const sc of sections) { sc.g = new THREE.Group(); sc.car.group.scale.setScalar(SC); sc.g.add(sc.car.group); sc.g.traverse((o) => { if (o.isMesh) o.__noCull = true; }); group.add(sc.g); }
  { const bell = []; for (const o of [3.42, -3.42]) bell.push({ geo: B(2.0, 2.5, 0.5), color: 0x1b1d21, y: 1.95, z: o }); const m2 = new THREE.Mesh(mergeParts(bell), PART_MAT); tram.add(m2); }   // the joints between sections
  const seat = new THREE.Group(); tram.add(seat);
  const ride = { name: 'Houston tram', emoji: '🚋', board: { x: 0, z: 0 }, mounts: [seat], seat: { x: 0.5, y: 1.1, z: 0.4 }, camDist: 19 };
  const TR = { s: stops[0].s, v: 0, dwell: 8, next: 1, at: 0, f: {}, r: {} };
  const placeTram = () => {
    for (const sc of sections) {
      at(TR.s + sc.off + 2, TR.f); at(TR.s + sc.off - 2, TR.r);
      const x = (TR.f.x + TR.r.x) / 2, z = (TR.f.z + TR.r.z) / 2, yaw = Math.atan2(TR.f.x - TR.r.x, TR.f.z - TR.r.z);
      sc.g.position.set(x, (gy(TR.f.x, TR.f.z) + gy(TR.r.x, TR.r.z)) / 2 + 0.14, z); sc.g.rotation.y = yaw;
      if (!sc.off) { tram.position.copy(sc.g.position); tram.rotation.y = yaw; ride.board.x = x - Math.cos(yaw) * 4.8; ride.board.z = z + Math.sin(yaw) * 4.8 - 2; }
    }
  };
  placeTram();

  // ---- the T Racing fan zone ----
  const tm = TEAMS.find((t) => t.name === 'T Racing') || TEAMS[TEAMS.length - 1], SIL = tm.c[0], RED = tm.c[1];
  const fy = gy(fcx, fcz) + 0.1;
  group.add(patch(fx0, fz0, fx1, fz1, 'paving', 0.09, 0x8f8c88));
  { // the show car on a round stand in the middle
    const car = buildF1Car({ base: SIL, accent: RED, style: tm.style, helmet: tm.helmet, number: 22, wheels: 0xe8322b });
    car.position.set(fcx, fy + 0.55, fcz); car.rotation.y = -0.7; group.add(car);
    P(new THREE.CylinderGeometry(4.3, 4.5, 0.55, 40), 0x24272b, fcx, fy + 0.27, fcz); P(new THREE.CylinderGeometry(4.34, 4.34, 0.08, 40), RED, fcx, fy + 0.5, fcz);
    addBlocker(fcx, fcz, 0, 3.4, 3.4, fy + 1.6);
    // the gate on the street side (north) and on the tram side (south)
    for (const [gz, yaw] of [[fz0 + 1.2, Math.PI], [fz1 - 1.2, 0]]) {
      for (const s of [-1, 1]) P(B(1.0, 7, 1.0), RED, fcx + s * 9, fy + 3.5, gz);
      P(B(19, 1.9, 0.8), SIL, fcx, fy + 7.4, gz);
      group.add(wordsSign('T RACING', '#d4141e', '#ffffff', 15, 1.5, fcx, fy + 7.4, gz + (yaw ? -0.42 : 0.42), yaw, false));
      for (const s of [-1, 1]) addBlocker(fcx + s * 9, gz, 0, 0.7, 0.7, fy + 7);
    }
    // the big screen at the west end, the shop tent at the east end, the team stand, the winners' steps
    P(B(0.5, 6.2, 12.4), 0x16181c, fx0 + 3, fy + 4.6, fcz); for (const dz of [-5, 5]) P(B(0.5, 3, 0.5), 0x2c2f33, fx0 + 3, fy + 1.5, fcz + dz);
    group.add(wordsSign('T RACING · HOUSTON', '#101216', '#f2f2f2', 11.6, 5.4, fx0 + 3.28, fy + 4.6, fcz, Math.PI / 2, true));
    addBlocker(fx0 + 3, fcz, 0, 0.6, 6.3, fy + 7.7);
    P(B(9, 3, 7), RED, fx1 - 7, fy + 1.5, fcz - 9); P(new THREE.ConeGeometry(6.6, 2.6, 4), 0xf2f2f2, fx1 - 7, fy + 4.3, fcz - 9, Math.PI / 4); P(B(8, 1.0, 0.5), 0xf4f4f4, fx1 - 7, fy + 0.5, fcz - 5.2);
    group.add(wordsSign('TEAM SHOP', '#f2f2f2', '#d4141e', 6, 0.7, fx1 - 7, fy + 2.6, fcz - 5.45, 0, false));
    addBlocker(fx1 - 7, fcz - 9, 0, 4.6, 3.6, fy + 3);
    P(B(7, 2.8, 4), SIL, fx1 - 8, fy + 1.4, fcz + 10); P(B(7.4, 0.3, 4.6), RED, fx1 - 8, fy + 3.0, fcz + 10); P(B(6.6, 1.0, 0.4), 0xf4f4f4, fx1 - 8, fy + 0.5, fcz + 7.7);
    addBlocker(fx1 - 8, fcz + 10, 0, 3.6, 2.2, fy + 3);
    for (const [dx, h, c] of [[0, 1.0, 0xf2c12e], [-2.2, 0.7, 0xc9cdd2], [2.2, 0.45, 0xb9773a]]) P(B(2.1, h, 2.0), c, fx0 + 16 + dx, fy + h / 2, fz1 - 6);
    // flag poles round the edge, silver and red by turns; planters; strings of pennants
    for (let k = 0; k < 10; k++) { const x = fx0 + 6 + k * (fx1 - fx0 - 12) / 9; for (const [z, s] of [[fz0 + 2.6, 1], [fz1 - 2.6, -1]]) { if (Math.abs(x - fcx) < 10) continue; P(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), 0xdddddd, x, fy + 3, z); P(B(1.5, 2.2, 0.05), k % 2 ? RED : SIL, x + 0.8, fy + 4.8, z); } }
    for (let k = 0; k < 26; k++) { const t = k / 25, x = fx0 + 8 + t * (fx1 - fx0 - 16); P(B(0.5, 0.5, 0.03), k % 2 ? RED : 0xf2f2f2, x, fy + 6.2 - Math.sin(t * Math.PI) * 1.3, fcz - 3.2); P(B(0.5, 0.5, 0.03), k % 2 ? 0xf2f2f2 : RED, x, fy + 6.2 - Math.sin(t * Math.PI) * 1.3, fcz + 3.2); }
    // fans: a few people looking at the car, at the shop, at the screen
    const looks = [[RED, 0x2b2b30], [0xf2f2f2, 0x35415c], [SIL, 0x1d1d1d], [RED, 0x35415c], [0x2563c9, 0x2b2b30], [0xf2f2f2, 0x5b4632], [RED, 0x1d1d1d], [0x3f7a35, 0x35415c]];
    const spots = [[fcx + 6.5, fcz + 1.5], [fcx - 6, fcz - 2.5], [fcx + 1.5, fcz + 6.6], [fcx - 2, fcz - 6.8], [fx1 - 7.5, fcz - 3.8], [fx1 - 5.5, fcz - 3.9], [fx0 + 9, fcz + 2], [fx0 + 10.5, fcz - 3]];
    spots.forEach(([x, z], i) => {
      const rig = makeRig(); dressRig(rig, { shirt: looks[i][0], pants: looks[i][1], skin: [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b][i % 4], shoes: 0x2b2b30, hatStyle: i % 3 ? 'none' : 'cap', hatColor: RED, hair: [0x1a1a1e, 0x6b3a1e, 0xd8b36a][i % 3] });
      const h = new THREE.Group(); rig.root.scale.setScalar(0.62 + (i % 4) * 0.02); h.add(rig.root);
      const tgt = i < 4 ? [fcx, fcz] : i < 6 ? [fx1 - 7, fcz - 9] : [fx0 + 3, fcz];
      h.position.set(x, gy(x, z) + 0.1, z); h.rotation.y = Math.atan2(tgt[0] - x, tgt[1] - z);
      h.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      group.add(h);
    });
  }

  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);

  function update(dt, aboard) {
    const tgt = stops[TR.next];
    if (TR.dwell > 0) { TR.dwell -= dt; TR.v = 0; }
    else {
      let d = tgt.s - TR.s; if (d < -1) d += LOOP;
      const vMax = Math.min(9, Math.max(0.6, Math.sqrt(2 * 1.1 * Math.max(0, d - 0.3))));
      TR.v = TR.v < vMax ? Math.min(vMax, TR.v + 0.9 * dt) : Math.max(vMax, TR.v - 1.6 * dt);
      TR.s += Math.min(d, TR.v * dt);
      if (d < 0.4) { TR.s = tgt.s; TR.v = 0; TR.dwell = 12; TR.at = TR.next; TR.next = (TR.next + 1) % stops.length; if (aboard && env.toast) env.toast(`🚋 ${tgt.name}. Next stop: ${stops[TR.next].name}. Press E to get off.`, 5000); }
      if (TR.s >= LOOP) TR.s -= LOOP;
    }
    placeTram();
  }
  const env = { toast: null };
  return {
    update, ride, tram, sections, stops, group, env,
    get standing() { return TR.dwell > 0 ? { x: tram.position.x, z: tram.position.z, name: stops[TR.at].name, next: stops[TR.next].name } : null; },
    get info() { return { s: +TR.s.toFixed(1), v: +TR.v.toFixed(1), dwell: +TR.dwell.toFixed(1), at: stops[TR.at].name, next: stops[TR.next].name, loop: +LOOP.toFixed(0) }; },
    skipTo(i) { TR.s = stops[i % stops.length].s; TR.v = 0; TR.dwell = 12; TR.at = i % stops.length; TR.next = (i + 1) % stops.length; placeTram(); },
    fanZone: { x: fcx, z: fcz },
    shop: { x: fx1 - 7, z: fcz - 4.2, suit: SIL, trim: RED },          // the team shop counter: helmet and race suit for your character
    places: [{ name: 'T Racing Fan Zone', x: fcx, z: fz1 - 4, kind: 'town' }],
  };
}
