// amazonsites.js — the Amazon buildings (the owner, 9 Dec 2026): the two big fulfillment centers, SAT1 south-east of New
// Braunfels and LAS1 by Las Vegas, where the sellers' trucks bring their stock; and the smaller delivery stations near the
// towns, DAU1 north of Target Austin and DSA1 in the San Antonio retail park, "where the Amazon vans live".
//
// A fulfillment center is a 13 m high steel hall (gfx/shed.js) at a real size for one (150 x 66 m: the real SAT1 is far
// bigger, about 250 x 150), light grey with a navy fascia and Amazon's light-blue band, the smile sign on its ends and its
// long north wall, dock doors down both long sides: the sellers' trucks back in on one side (inbound), Amazon's own
// trailers on the other (outbound). A car park for the people who work there, lamps, and a truck road out (route.js
// SUPPLY_ROADS amazon_*). A delivery station is a smaller hall with a roller door per loading bay and a lot of parked
// Amazon vans in rows: by day most of them are out on their rounds, at night they are all home.
//
//   const fx = buildAmazonSites(scene, { heightAt, now })   now(): game hours (supplyFx.now)
//   fx.update(dt, x, z)   fx.near(x, z) -> amenities   fx.state()   fx.checkClear() -> [] when nothing overlaps
// Every place stands on its own level pad (route.js FIELD_LEVELS amazon_*; DSA1 on 'saretail').
import * as THREE from 'three';
import { addBlocker, meshHeightAt } from './world.js';
import { mergeParts, PART_MAT } from './util.js';
import { buildShed } from './gfx/shed.js';
import { groundMaterial, GROUND_TILE } from './gfx/city.js';
import { roadCarFleet, ROADCAR_COLORS } from './gfx/roadcar.js';
import { buildSemi, AMAZON_RIG } from './gfx/semitruck.js';
import { amazonVanFleet } from './gfx/amazonvan.js';
import { amazonSignTexture, AMZ } from './gfx/amazonmark.js';
import { FCS, STATIONS, SELLERS } from './amazonrules.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const WALL = 0xd6dade, NAVY = 0x232f3e, BLUE = 0x1399ff, CONC = 0xa9aaa6;
const LINE = 0xe9e9e2;
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// where each place stands: the hall (centre, size), its yards, what else is in its rectangle
export const AMAZON_SITES = {
  sat1: { kind: 'fc', G: 7.5, rect: [872, 1232, 1068, 1368], hall: { x: 979, z: 1300, w: 150, d: 66 }, eave: 13, park: 'west', seed: 31 },
  las1: { kind: 'fc', G: 29, rect: [-10338, 1872, -10167, 1993], hall: { x: -10252, z: 1932, w: 140, d: 54 }, eave: 13, park: 'west', seed: 37 },
  dau1: { kind: 'ds', G: 2.2, rect: [1754, 94, 1838, 164], hall: { x: 1812, z: 107, w: 48, d: 24 }, eave: 8, lot: { x0: 1758, x1: 1836, rows: [133, 157] }, drive: { x0: 1744, x1: 1758, z: 145 }, seed: 41 },
  dsa1: { kind: 'ds', G: 11, rect: [598, 1396, 680, 1492], hall: { x: 630, z: 1478, w: 44, d: 22, back: true }, eave: 8, lot: { x0: 600, x1: 678, rows: [1414, 1446] }, drive: { z0: 1383, z1: 1396, x: 640 }, seed: 43 },
};

// a flat patch of ground material over a rectangle, laid on the drawn ground (the ground materials are tinted by vertex
// colour and tiled in world space)
function patch(x0, z0, x1, z1, kind, lift, tint) {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 8)), nz = Math.max(1, Math.ceil((z1 - z0) / 8)), tile = GROUND_TILE[kind] || 6;
  const pos = [], uv = [], idx = [], col = [], c = new THREE.Color(tint);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = x0 + (x1 - x0) * i / nx, z = z0 + (z1 - z0) * j / nz;
    pos.push(x, meshHeightAt(x, z) + lift, z); uv.push(x / tile, z / tile); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, cc = a + nx + 1, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, groundMaterial(kind)); m.receiveShadow = true; return m;
}
const _signMat = new Map();
function signMesh(opts, w, h) {
  const t = amazonSignTexture(opts);
  if (!_signMat.has(t)) _signMat.set(t, new THREE.MeshLambertMaterial({ map: t }));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), _signMat.get(t));
}

export function buildAmazonSites(scene, { now = () => 0 } = {}) {
  const foot = [], built = {}, places = [];
  const block = (name, cx, cz, hw, hl, top, bot) => { addBlocker(cx, cz, 0, hw, hl, top, bot); foot.push({ name, x0: cx - hw, z0: cz - hl, x1: cx + hw, z1: cz + hl }); };

  // ---------------------------------------------------------------- a fulfillment center
  function buildFC(id) {
    const S = AMAZON_SITES[id], F = FCS[id], { G } = S, H = S.hall, hw = H.w / 2, hd = H.d / 2, rng = mulberry(S.seed);
    const root = new THREE.Group(); scene.add(root);
    const [rx0, rz0, rx1, rz1] = S.rect;
    root.add(patch(rx0, rz0, rx1, rz1, 'asphalt', 0.05, 0x5a5d62));
    // the hall: dock doors every 12 m down both long sides, a glass entrance in the west end, a roller door in the east end
    const docks = []; for (let u = -hw + 9; u <= hw - 9; u += 12) docks.push(u);
    const shed = buildShed({ w: H.w, d: H.d, eave: S.eave, roof: 'flat', wall: WALL, trim: NAVY, roofColor: 0xa4aab0, seed: S.seed, plinth: 0.7,
      windows: { sill: 9.6, h: 1.6 },
      doors: [...docks.map((u) => ({ side: 'front', at: u, w: 3.0, h: 3.2, kind: 'dock' })), ...docks.map((u) => ({ side: 'back', at: u, w: 3.0, h: 3.2, kind: 'dock' })),
        { side: 'left', at: 0, w: 6, h: 3.2, kind: 'glass' }, { side: 'right', at: 0, w: 5, h: 5, kind: 'roller' }] });
    shed.group.position.set(H.x, G, H.z); root.add(shed.group);
    // Amazon's light-blue band under the fascia, all the way round; rooftop units
    const P = [];
    const band = S.eave - 1.25;
    P.push({ geo: B(H.w + 0.5, 0.7, 0.12), color: BLUE, x: H.x, y: G + band, z: H.z + hd + 0.2 }, { geo: B(H.w + 0.5, 0.7, 0.12), color: BLUE, x: H.x, y: G + band, z: H.z - hd - 0.2 },
      { geo: B(0.12, 0.7, H.d + 0.5), color: BLUE, x: H.x - hw - 0.2, y: G + band, z: H.z }, { geo: B(0.12, 0.7, H.d + 0.5), color: BLUE, x: H.x + hw + 0.2, y: G + band, z: H.z });
    for (let k = 0; k < 10; k++) { const x = H.x - hw + 12 + rng() * (H.w - 24), z = H.z - hd + 8 + rng() * (H.d - 16); P.push({ geo: B(3.2, 1.6, 2.2), color: 0xc4c8cc, x, y: G + S.eave + 0.85, z }, { geo: CY(0.6, 0.6, 0.3, 18), color: 0x6c7279, x, y: G + S.eave + 1.8, z }); }
    root.add(new THREE.Mesh(mergeParts(P), PART_MAT));
    // the signs: the smile and the site's code on both ends and the long north wall
    const big = signMesh({ text: F.code, sub: `${F.city} Fulfillment Center`, bg: '#ffffff', fg: AMZ.ink }, 26, 6.5);
    big.position.set(H.x - hw - 0.25, G + S.eave - 4.6, H.z); big.rotation.y = -Math.PI / 2; root.add(big);
    const big2 = big.clone(); big2.position.set(H.x + hw + 0.25, G + S.eave - 4.6, H.z); big2.rotation.y = Math.PI / 2; root.add(big2);
    const north = signMesh({}, 34, 8.5); north.position.set(H.x, G + S.eave - 4.8, H.z - hd - 0.25); north.rotation.y = Math.PI; root.add(north);
    block('hall', H.x, H.z, hw + 0.3, hd + 1.6, G + S.eave + 2.4);
    // the trucks at the docks: Amazon's own trailers on the north side, the sellers' on the south. Rig: the kingpin at
    // 15.45 m from the wall (the trailer's back on the dock's bumpers), the tractor pointing away.
    const sellers = Object.entries(SELLERS).filter(([, s]) => s.fcs[id] != null);
    const rigs = [];
    const park = (u, side, spec) => {
      const r = buildSemi({ ...spec, fixed: true, lod: true });
      const k = H.z + side * (hd + 15.45);
      r.group.position.set(H.x + u, G + 0.07, k); r.group.rotation.y = side > 0 ? 0 : Math.PI; root.add(r.group);
      const zf = k + side * r.front, zb = H.z + side * (hd + 1.7);
      block('truck', H.x + u, (zf + zb) / 2, 1.35, Math.abs(zf - zb) / 2, G + 4.3); rigs.push(r);
    };
    docks.forEach((u, i) => { if (i % 3 !== 1) park(u, -1, AMAZON_RIG); });
    const LIV = { railworks: ['LONE STAR RAIL', '#1c3d82'], lego: ['LEGO', '#d01012'], helmets: ['GRID HELMETS', '#17181b'], tesla: ['TESLA', '#e82127'], caps: ['PIT LANE HATS', '#1f4e79'],
      posters: ['GRAND PRIX PRINTS', '#2e7d5b'], junior: ['PADDOCK DIECAST', '#8c2f24'], office: ['AMAZON BASICS', '#232f3e'], hotwheels: ['HOT WHEELS', '#ff6a00'] };
    sellers.forEach(([sid], i) => { const [text, col] = LIV[sid] || ['FREIGHT', '#333333']; park(docks[Math.floor((i + 0.5) * docks.length / sellers.length)], 1, { kind: i % 2 ? 'diesel' : 'tesla', trailer: 'van', color: i % 2 ? [0x1f4e79, 0x8c1c1c, 0x2b6b3a][i % 3] : 0xf1f2f3, accent: 0xf2f2f2, livery: { color: 0xf4f4f2, text, fg: col, stripe: col } }); });
    // the car park west of the hall, by the glass entrance: two rows of cars nose to nose, the lines, lamps
    const cars = [], lines = [], lamps = [];
    const px0 = rx0 + 3, px1 = H.x - hw - 5, pz0 = S.rect[1] + (id === 'sat1' ? 32 : 6), pz1 = rz1 - 4;
    const rowX = [px0 + 3, px0 + 9.2];
    if (px1 > px0 + 12) for (let z = pz0 + 2; z <= pz1 - 2; z += 2.7) for (const [k, x] of rowX.entries()) {
      lines.push({ geo: B(5.4, 0.02, 0.12), color: LINE, x, y: meshHeightAt(x, z - 1.35) + 0.08, z: z - 1.35 });
      if (rng() < 0.72 && Math.abs(z - H.z) > 6) cars.push({ x, y: G + 0.06, z, yaw: k ? -Math.PI / 2 : Math.PI / 2, color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] });
    }
    if (px1 > px0 + 12) {
      const types = ['sedan', 'suv', 'pickup', 'electric'];
      for (const [t, list] of types.map((t, i) => [t, cars.filter((_, j) => j % types.length === i)])) if (list.length) root.add(roadCarFleet(t, list));
      for (const x of rowX) block('cars', x, (pz0 + pz1) / 2, 2.6, (pz1 - pz0) / 2, G + 2.2);
      for (let z = pz0 + 10; z < pz1; z += 30) lamps.push([px0 + 6.1, z]);
    }
    // yard lamps along both yards
    for (let u = -hw + 20; u <= hw - 20; u += 40) { lamps.push([H.x + u + 6, rz0 + 3]); lamps.push([H.x + u + 6, rz1 - 3]); }
    const LP = [];
    for (const [x, z] of lamps) { LP.push({ geo: CY(0.11, 0.15, 9, 10), color: 0x5b6068, x, y: G + 4.5, z }, { geo: B(0.5, 0.2, 1.1), color: 0x2b2f34, x, y: G + 9.05, z }, { geo: B(0.42, 0.04, 0.9), color: 0xfff6d8, x, y: G + 8.93, z }); block('lamp', x, z, 0.2, 0.2, G + 9.2); }
    if (lines.length || LP.length) root.add(new THREE.Mesh(mergeParts([...lines, ...LP]), PART_MAT));
    return { root, rigs };
  }

  // ---------------------------------------------------------------- a delivery station
  function buildDS(id) {
    const S = AMAZON_SITES[id], St = STATIONS[id], { G } = S, H = S.hall, hw = H.w / 2, hd = H.d / 2, rng = mulberry(S.seed);
    const root = new THREE.Group(); scene.add(root);
    const [rx0, rz0, rx1, rz1] = S.rect;
    root.add(patch(rx0, rz0, rx1, rz1, 'asphalt', 0.05, 0x5a5d62));
    if (S.drive.x0 != null) root.add(patch(S.drive.x0, S.drive.z - 5, S.drive.x1, S.drive.z + 5, 'asphalt', 0.04, 0x55585d));
    else root.add(patch(S.drive.x - 5, S.drive.z0, S.drive.x + 5, S.drive.z1, 'asphalt', 0.04, 0x55585d));
    // the hall: a roller door per loading bay on the lot side, a glass door at one end
    const face = H.back ? 'back' : 'front', bays = []; for (let u = -hw + 6; u <= hw - 6; u += 6) bays.push(u);
    const shed = buildShed({ w: H.w, d: H.d, eave: S.eave, roof: 'flat', wall: WALL, trim: NAVY, roofColor: 0xa4aab0, seed: S.seed, plinth: 0.35, windows: { sill: 5.4, h: 1.2 },
      doors: [...bays.map((u) => ({ side: face, at: u, w: 3.4, h: 3.4, kind: 'roller' })), { side: 'right', at: 0, w: 2.4, h: 2.6, kind: 'glass' }] });
    shed.group.position.set(H.x, G, H.z); root.add(shed.group);
    const P = [];
    const sideZ = H.back ? -1 : 1;
    P.push({ geo: B(H.w + 0.5, 0.5, 0.12), color: BLUE, x: H.x, y: G + S.eave - 1.05, z: H.z + sideZ * (hd + 0.2) });
    // the lot: van bays with their lines and a charger post at the head of each (the vans are electric)
    const vans = [], spots = [];
    for (const [r, zc] of S.lot.rows.entries()) for (let x = S.lot.x0 + 2; x <= S.lot.x1 - 2; x += 3.1) {
      const yaw = r ? 0 : Math.PI, head = zc + (r ? 3.3 : -3.3);
      spots.push({ x, z: zc, yaw });
      P.push({ geo: B(0.1, 0.02, 5.8), color: LINE, x: x - 1.55, y: meshHeightAt(x, zc) + 0.08, z: zc });
      P.push({ geo: B(0.22, 1.3, 0.18), color: 0x2b2f34, x, y: G + 0.65, z: head + (r ? 0.3 : -0.3) }, { geo: B(0.16, 0.22, 0.03), color: 0x7fe0ff, x, y: G + 1.15, z: head + (r ? 0.2 : -0.2) });
    }
    for (const zc of S.lot.rows) block('vans', (S.lot.x0 + S.lot.x1) / 2, zc, (S.lot.x1 - S.lot.x0) / 2, 3.6, G + 2.6);
    // a few cars for the drivers and the sorters, by the glass door
    const cx = H.x + hw + 4.5, cars = [];
    for (let k = 0; k < 4; k++) cars.push({ x: cx, y: G + 0.06, z: H.z - 6 + k * 3.2, yaw: Math.PI / 2, color: ROADCAR_COLORS[Math.floor(rng() * ROADCAR_COLORS.length)] });
    if (cx + 3 < rx1) { root.add(roadCarFleet('sedan', cars)); block('cars', cx, H.z - 1.2, 2.5, 6.5, G + 2); }
    for (const [x, z] of [[S.lot.x0 + 1, (S.lot.rows[0] + S.lot.rows[1]) / 2], [S.lot.x1 - 1, (S.lot.rows[0] + S.lot.rows[1]) / 2]]) {
      P.push({ geo: CY(0.1, 0.14, 7, 10), color: 0x5b6068, x, y: G + 3.5, z }, { geo: B(0.45, 0.18, 0.9), color: 0x2b2f34, x, y: G + 7.05, z }); block('lamp', x, z, 0.2, 0.2, G + 7.2);
    }
    root.add(new THREE.Mesh(mergeParts(P), PART_MAT));
    const sg = signMesh({ text: St.code, sub: `${St.city} Delivery Station`, bg: '#ffffff', fg: AMZ.ink }, 14, 3.5);
    sg.position.set(H.x, G + S.eave - 3.2, H.z + sideZ * (hd + 0.25)); sg.rotation.y = H.back ? Math.PI : 0; root.add(sg);
    block('hall', H.x, H.z, hw + 0.3, hd + 0.4, G + S.eave + 1);
    return { root, spots, fleet: null, home: -1 };
  }

  // the places for the G list are known from the start; each site's buildings, trucks and cars are made only when you
  // first come within BUILD_R of it, and hidden again past SHOW_R (they are a long way from most of the game, and making
  // all four at load added ~200 shapes and their pictures to a game that is already near the memory a browser tab gets)
  for (const id of Object.keys(FCS)) { const H = AMAZON_SITES[id].hall, F = FCS[id]; places.push({ id, name: `${F.name} · ${F.city}`, x: H.x - H.w / 2 - 14, z: H.z, kind: 'fc' }); }
  for (const id of Object.keys(STATIONS)) { const H = AMAZON_SITES[id].hall, St = STATIONS[id], sideZ = H.back ? -1 : 1; places.push({ id, name: `${St.name} · ${St.city}`, x: H.x, z: H.z + sideZ * (H.d / 2 + 8), kind: 'ds' }); }
  const BUILD_R = 1400, SHOW_R = 2000;
  const ensure = (id) => built[id] || (built[id] = FCS[id] ? buildFC(id) : buildDS(id));
  function nearSites(px, pz) {
    for (const id of Object.keys(AMAZON_SITES)) {
      const H = AMAZON_SITES[id].hall, d = Math.hypot(px - H.x, pz - H.z);
      if (d < BUILD_R) ensure(id);
      if (built[id]) built[id].root.visible = d < SHOW_R;
    }
  }

  // how many vans are home at game hour h: all of them at night, a third by day (the rest are out on their rounds)
  const homeAt = (h, n, seed) => { const day = h >= 8 && h < 20; const r = mulberry(seed + Math.floor(h * 2))(); return day ? Math.round(n * (0.25 + r * 0.15)) : h >= 7 && h < 8 || h >= 20 && h < 21 ? Math.round(n * (0.6 + r * 0.2)) : n; };
  let tick = 0;
  function update(dt, px, pz) {
    if ((tick -= dt) > 0) return; tick = 1;
    nearSites(px, pz);
    const T = now(), h = ((T % 24) + 24) % 24;
    for (const id of Object.keys(STATIONS)) {
      const D = built[id], S = AMAZON_SITES[id], H = S.hall;
      if (!D) continue;
      if (Math.hypot(px - H.x, pz - H.z) > 900) { if (D.fleet) { D.root.remove(D.fleet); D.fleet.traverse((m) => { if (m.isInstancedMesh) m.dispose(); }); D.fleet = null; D.home = -1; } continue; }
      const n = homeAt(h, D.spots.length, S.seed);
      if (n === D.home) continue;
      if (D.fleet) { D.root.remove(D.fleet); D.fleet.traverse((m) => { if (m.isInstancedMesh) m.dispose(); }); }
      const pick = D.spots.map((s, i) => [s, mulberry(S.seed * 97 + i)()]).sort((a, b) => a[1] - b[1]).slice(0, n).map(([s]) => ({ x: s.x, y: S.G + 0.06, z: s.z, yaw: s.yaw }));
      D.fleet = pick.length ? amazonVanFleet(pick) : null; if (D.fleet) D.root.add(D.fleet); D.home = n;
    }
  }
  function near() { return []; }
  function state() { return Object.fromEntries(Object.entries(built).map(([id, D]) => [id, { vansHome: D.home, spots: D.spots ? D.spots.length : 0, rigs: D.rigs ? D.rigs.length : 0 }])); }
  // nothing of ours inside anything else of ours
  function checkClear() {
    for (const id of Object.keys(AMAZON_SITES)) ensure(id);    // (all of them, to check)
    const out = [];
    for (let i = 0; i < foot.length; i++) for (let j = i + 1; j < foot.length; j++) { const a = foot[i], b = foot[j]; if (a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1) out.push(`${a.name} (${a.x0.toFixed(0)},${a.z0.toFixed(0)}) overlaps ${b.name}`); }
    return out;
  }
  return { update, near, state, checkClear, places, sites: AMAZON_SITES, built };
}
