// airisland.js — Galveston Island International stands on its own island in the open Gulf (route.js AIR_ISLAND,
// raised out of the sea bed by world.js). This file builds what joins it to the mainland, and the island's trim:
//   · the FERRY: a pier off Galveston's seawall, a pier off the island's north shore, and the Island Pelican, a
//     double-ended ferry that really sails between them (about 45 s each way; you board with E at the pier head);
//   · the AIRPORT SUBWAY: a station on Houston's bay shore and one in front of the terminal, joined by a tunnel
//     that dives under Galveston Bay, Galveston Island and the Gulf (you ride at the front window);
//   · the arrival plaza between the terminal's curb road, the subway station and the ferry promenade, with signs;
//   · palms, rock groynes and a welcome sign.
// buildAirIsland(scene) -> { amenities, rides, update(dt, viewer, riding), ferry, subway }
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt, addWalkable, addBlocker, addTerrainHole } from './world.js';
import { PUBLIC_AIRPORTS, SITES, AIR_ISLAND, airIslandDist } from './route.js';
import { sign } from './terminal.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
const SEA_Y = SITES.galvgulf.waterY;
const WHITE = 0xf2f1ec, RED = 0xc8102e, LBLUE = 0x7fd0f5, NAVY = 0x16324f, TIMBER = 0x9a7b55, TIMBER_D = 0x6f5638, CONC = 0xc9c4b8;
const SUB_GREEN = 0x2e5e4e, TILE = 0xecebe4, STEELC = 0x8d949b;

// where things are (world metres). The ferry piers run north-south; pier.z0 is the shore end, pier.z1 the head.
export const FERRY_PIERS = [
  { name: 'Galveston', to: 'the airport island', x: 2632, z0: 1974, z1: 2052, y: 2.6 },
  { name: 'Galveston Island International', to: 'Galveston', x: 2850, z0: 2512, z1: 2414, y: 3.25 },
];
export const SUBWAY_ENDS = [
  { name: 'Houston', x: 2704, z: 1492 },
  { name: 'Galveston Island International', x: 2890, z: 2590 },
];

function mesh(parts, mat = PART_MAT, shadow = true) {
  const m = new THREE.Mesh(mergeParts(parts), mat);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.3, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
const SMOOTH_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// a sign you can read from both sides
function sign2(group, text, bg, fg, w, h, x, y, z, ry, o) {
  sign(group, text, bg, fg, w, h, x, y, z, ry, o);
  sign(group, text, bg, fg, w, h, x, y, z, ry + Math.PI, o);
}

// ====================================================================================================== palms
// one palm, about 8 m: a leaning ringed trunk and a crown of drooping fronds (instanced round the island)
function palmGeometry() {
  const parts = [];
  let px = 0, py = 0;
  const SEG = 7, H = 1.05;
  for (let i = 0; i < SEG; i++) {
    const t = i / SEG, tilt = 0.05 + 0.2 * t, r0 = 0.25 - 0.1 * t, r1 = 0.25 - 0.1 * (t + 1 / SEG);
    parts.push({ geo: CYL(r1, r0, H * 1.04, 9), color: i % 2 ? 0x8f7450 : 0x9c8059, x: px + Math.sin(tilt) * H / 2, y: py + Math.cos(tilt) * H / 2, rz: -tilt });
    px += Math.sin(tilt) * H; py += Math.cos(tilt) * H;
  }
  parts.push({ geo: new THREE.SphereGeometry(0.34, 8, 6), color: 0x6c5a3a, x: px, y: py, sy: 0.8 });
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * Math.PI * 2 + (k % 2) * 0.2, up = k % 2 ? 0.42 : 0.12, col = k % 3 === 0 ? 0x2f7a35 : k % 3 === 1 ? 0x3c8c3c : 0x4a9a44;
    let fx = 0, fy = 0;                                        // along the frond, and its height above the crown
    for (let j = 0; j < 4; j++) {
      const pitch = up - j * 0.42, L = 1.0 - j * 0.08, w = [0.5, 0.62, 0.5, 0.26][j];
      const mx = fx + Math.cos(pitch) * L / 2, my = fy + Math.sin(pitch) * L / 2;
      // a frond segment: a thin blade lying along the direction a, pitched up or down
      const g = BX(L * 1.05, 0.03, w); g.rotateZ(pitch); g.translate(mx, my, 0); g.rotateY(-a);
      parts.push({ geo: g, color: col, x: px, y: py + 0.15 });
      fx += Math.cos(pitch) * L; fy += Math.sin(pitch) * L;
    }
  }
  for (const [dx, dz] of [[0.22, 0.05], [-0.15, 0.2], [-0.05, -0.24]]) parts.push({ geo: new THREE.SphereGeometry(0.15, 7, 5), color: 0x5b4632, x: px + dx, y: py - 0.18, z: dz });
  return mergeParts(parts);
}

// ====================================================================================================== piers
// a timber pier 5 m wide from the shore out to a wide head, with rails, lamps, a shelter and a sign over its gate
function buildPier(scene, P, signText, subText) {
  const parts = [], glow = [], g = new THREE.Group(); g.name = 'ferry-pier';
  const dir = Math.sign(P.z1 - P.z0), len = Math.abs(P.z1 - P.z0), mid = (P.z0 + P.z1) / 2, y = P.y, x = P.x;
  const HEAD = 11, HW = 5.5;                                   // the head: 11 m long, 11 m wide
  const hz = P.z1 - dir * HEAD / 2;
  parts.push({ geo: BX(5, 0.3, len - HEAD), color: TIMBER, x, y: y - 0.15, z: mid - dir * HEAD / 2 });
  parts.push({ geo: BX(HW * 2, 0.3, HEAD), color: TIMBER, x, y: y - 0.15, z: hz });
  for (let k = 1; k < (len - HEAD) / 2.4; k++) parts.push({ geo: BX(5, 0.02, 0.06), color: TIMBER_D, x, y: y + 0.006, z: P.z0 + dir * k * 2.4 });
  for (let k = 0; k <= HEAD / 2.2; k++) parts.push({ geo: BX(HW * 2, 0.02, 0.06), color: TIMBER_D, x, y: y + 0.006, z: P.z1 - dir * k * 2.2 });
  for (const sx of [-1, 1]) parts.push({ geo: BX(0.3, 0.45, len - HEAD), color: TIMBER_D, x: x + sx * 2.1, y: y - 0.5, z: mid - dir * HEAD / 2 });
  // piles: a pair every 8 m, driven into the bed; four more under the head
  const pile = (px, pz) => { const bed = Math.min(heightAt(px, pz), y - 1) - 1.6, h = y - 0.3 - bed; parts.push({ geo: CYL(0.26, 0.3, h, 9), color: 0x5c4a36, x: px, y: bed + h / 2, z: pz }); };
  for (let d = 3; d < len - HEAD; d += 8) { const pz = P.z0 + dir * d; for (const sx of [-1, 1]) pile(x + sx * 2.1, pz); parts.push({ geo: BX(5.2, 0.3, 0.3), color: TIMBER_D, x, y: y - 0.45, z: pz }); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pile(x + sx * (HW - 0.9), hz + sz * (HEAD / 2 - 1));
  // rails: both sides of the walk, round the head, with a gap 3.4 m wide at the seaward edge for the gangway
  const rail = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4)), ry = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) parts.push({ geo: BX(0.1, 1.05, 0.1), color: WHITE, x: ax + (bx - ax) * k / n, y: y + 0.52, z: az + (bz - az) * k / n });
    for (const h of [1.05, 0.55]) parts.push({ geo: BX(0.07, 0.07, L), color: WHITE, x: (ax + bx) / 2, y: y + h, z: (az + bz) / 2, ry });
    addBlocker((ax + bx) / 2, (az + bz) / 2, ry, 0.12, L / 2, y + 1.05, y - 0.6);
  };
  const zs = P.z0 + dir * 0.4, zn = P.z1 - dir * HEAD, ze = P.z1 - dir * 0.15;
  for (const sx of [-1, 1]) { rail(x + sx * 2.42, zs, x + sx * 2.42, zn); rail(x + sx * 2.42, zn, x + sx * (HW - 0.1), zn); rail(x + sx * (HW - 0.1), zn, x + sx * (HW - 0.1), ze); rail(x + sx * (HW - 0.1), ze, x + sx * 1.7, ze); }
  // lamps down one side
  for (let d = 8; d < len - HEAD + 4; d += 18) {
    const pz = P.z0 + dir * d;
    parts.push({ geo: CYL(0.07, 0.09, 4.2, 8), color: 0x3d4650, x: x - 2.42, y: y + 2.1, z: pz }, { geo: BX(0.7, 0.08, 0.1), color: 0x3d4650, x: x - 2.1, y: y + 4.15, z: pz });
    glow.push({ geo: BX(0.5, 0.1, 0.24), color: 0xfff1c4, x: x - 1.9, y: y + 4.08, z: pz });
  }
  // the waiting shelter on the head: four posts, a pitched roof, a bench, a lifebuoy
  { const cx = x - 3.1, cz = hz;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ geo: BX(0.14, 2.7, 0.14), color: WHITE, x: cx + sx * 1.5, y: y + 1.35, z: cz + sz * 3.2 });
    parts.push({ geo: BX(3.8, 0.14, 7.4), color: RED, x: cx, y: y + 2.8, z: cz, rz: 0.1 }, { geo: BX(3.84, 0.06, 7.44), color: WHITE, x: cx, y: y + 2.7, z: cz, rz: 0.1 });
    parts.push({ geo: BX(0.5, 0.08, 5), color: TIMBER, x: cx - 0.9, y: y + 0.48, z: cz }, { geo: BX(0.08, 0.5, 5), color: TIMBER, x: cx - 1.18, y: y + 0.8, z: cz });
    for (const sz of [-2, 0, 2]) parts.push({ geo: BX(0.4, 0.46, 0.08), color: 0x3d4650, x: cx - 0.95, y: y + 0.23, z: cz + sz });
    const ring = new THREE.TorusGeometry(0.34, 0.09, 8, 18); ring.rotateY(Math.PI / 2);
    parts.push({ geo: ring, color: 0xf07818, x: cx - 1.42, y: y + 1.5, z: cz + 3.2 });
    addBlocker(cx - 1.05, cz, 0, 0.35, 2.6, y + 0.9, y - 0.6);
  }
  // bollards at the seaward edge, either side of the gangway
  for (const sx of [-1, 1]) parts.push({ geo: CYL(0.16, 0.2, 0.55, 10), color: 0x22262b, x: x + sx * 2.3, y: y + 0.27, z: P.z1 - dir * 0.6 });
  // the gate at the shore end: two posts and a sign board across
  { const gz = P.z0 + dir * 1.2;
    for (const sx of [-1, 1]) parts.push({ geo: BX(0.24, 4.6, 0.24), color: NAVY, x: x + sx * 3.1, y: y + 2.3, z: gz });
    parts.push({ geo: BX(6.6, 1.5, 0.16), color: NAVY, x, y: y + 4.1, z: gz });
    for (const s of [-1, 1]) sign(g, signText, '#16324f', '#ffffff', 6.3, 1.25, x, y + 4.1, gz + s * 0.09, s > 0 ? 0 : Math.PI, { lit: true, sub: subText });
  }
  g.add(mesh(parts)); g.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
  scene.add(g);
  addWalkable(x, mid - dir * HEAD / 2, 0, 2.5, (len - HEAD) / 2 + 0.3, y);
  addWalkable(x, hz, 0, HW, HEAD / 2, y);
  return { board: { x, z: P.z1 - dir * 4.2 - 2, y }, spot: { x, z: P.z1 - dir * 3.5 }, y };
}

// ====================================================================================================== the ferry
// The Island Pelican: 27 m, double-ended (it never turns round), a ramp at each end. Local +z is the island end.
const BOAT_HL = 13.2;                                          // half its length
function buildFerryBoat() {
  const boat = new THREE.Group(); boat.name = 'island-ferry'; boat.rotation.order = 'YXZ';
  // ---- the hull: lofted along its length, smooth, in bands of colour ----
  {
    const N = 26, half = (z) => 2.35 + 2.15 * (1 - Math.pow(Math.abs(z) / BOAT_HL, 3));
    // profile across one side: [fraction of the half beam + metres, height above the waterline]
    const prof = [[0, 0, -1.15], [0.72, 0, -1.05], [1, 0, -0.3], [1, 0.05, 0.25], [1, 0.1, 1.2], [1, 0.12, 1.55], [1, 0.12, 2.35], [1, -0.02, 2.35], [1, -0.02, 1.5]];
    const cols = [0x6e1d1d, 0x6e1d1d, RED, WHITE, LBLUE, WHITE, 0xdad8d0, 0xe6e4dc];
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (const side of [-1, 1]) for (let s = 0; s < prof.length - 1; s++) {
      const base = pos.length / 3; c.setHex(cols[s]);
      for (let i = 0; i <= N; i++) {
        const z = -BOAT_HL + (2 * BOAT_HL) * i / N, b = half(z);
        for (const q of [prof[s], prof[s + 1]]) { pos.push(side * (q[0] * b + q[1]), q[2], z); col.push(c.r, c.g, c.b); }
        if (i) { const a = base + (i - 1) * 2; if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
    }
    // the deck, and a flat plate closing each end
    { const base = pos.length / 3; c.setHex(0x59645f);
      for (let i = 0; i <= N; i++) { const z = -BOAT_HL + (2 * BOAT_HL) * i / N, b = half(z); pos.push(-b, 1.5, z, b, 1.5, z); col.push(c.r, c.g, c.b, c.r, c.g, c.b); if (i) { const a = base + (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide })); hull.castShadow = true; hull.receiveShadow = true; boat.add(hull);
  }
  const P = [], glass = [], glow = [];
  const b0 = 2.35;                                             // half beam at the ends
  for (const s of [-1, 1]) {
    P.push({ geo: BX(b0 * 2 + 0.24, 2.6, 0.2), color: 0x6e1d1d, y: -0.05, z: s * BOAT_HL, sy: 0.9 });            // the end plate below the deck
    for (const sx of [-1, 1]) P.push({ geo: BX(0.5, 0.9, 0.2), color: WHITE, x: sx * (b0 - 0.13), y: 1.92, z: s * BOAT_HL });   // bulwark returns either side of the ramp
  }
  // ---- the passenger cabin amidships ----
  P.push({ geo: BX(5.4, 2.5, 10.4), color: WHITE, y: 2.75 });
  P.push({ geo: BX(5.46, 0.22, 10.46), color: LBLUE, y: 1.72 });
  for (const sx of [-1, 1]) {
    glass.push({ geo: BX(0.06, 0.95, 8.6), color: 0x1d2c3a, x: sx * 2.71, y: 3.05 });
    for (let z = -4.3; z <= 4.31; z += 1.075) P.push({ geo: BX(0.1, 0.99, 0.09), color: WHITE, x: sx * 2.72, y: 3.05, z });
    const ring = new THREE.TorusGeometry(0.3, 0.085, 8, 18); ring.rotateY(Math.PI / 2);
    for (const z of [-4.8, 4.8]) P.push({ geo: ring, color: 0xf07818, x: sx * 2.78, y: 2.45, z });
    for (const z of [-7.5, -2.5, 2.5, 7.5]) { const t = new THREE.TorusGeometry(0.33, 0.14, 8, 14); t.rotateY(Math.PI / 2); P.push({ geo: t, color: 0x17181b, x: sx * 4.55, y: 0.75, z, sz: 1 }); }   // tyre fenders
  }
  for (const s of [-1, 1]) {
    glass.push({ geo: BX(3.6, 0.95, 0.06), color: 0x1d2c3a, y: 3.05, z: s * 5.21 });
    P.push({ geo: BX(1.1, 2.05, 0.08), color: 0xdfe6ea, x: 1.9, y: 2.55, z: s * 5.22 }, { geo: BX(0.7, 0.7, 0.03), color: 0x1d2c3a, x: 1.9, y: 3.05, z: s * 5.27 });   // a door at each end
  }
  // ---- the upper deck, its rail, the wheelhouse, funnel and mast ----
  P.push({ geo: BX(7.0, 0.16, 12.6), color: 0xe6e4dc, y: 4.08 }, { geo: BX(7.06, 0.1, 12.66), color: RED, y: 3.98 });
  for (const sx of [-1, 1]) { for (let z = -6.2; z <= 6.21; z += 1.55) P.push({ geo: BX(0.06, 0.95, 0.06), color: WHITE, x: sx * 3.42, y: 4.63, z }); for (const h of [5.1, 4.65]) P.push({ geo: BX(0.05, 0.05, 12.4), color: WHITE, x: sx * 3.42, y: h }); }
  for (const s of [-1, 1]) { for (let x = -3.42; x <= 3.43; x += 1.14) P.push({ geo: BX(0.06, 0.95, 0.06), color: WHITE, x, y: 4.63, z: s * 6.2 }); for (const h of [5.1, 4.65]) P.push({ geo: BX(6.84, 0.05, 0.05), color: WHITE, y: h, z: s * 6.2 }); }
  P.push({ geo: BX(3.6, 2.1, 3.6), color: WHITE, y: 5.2 });
  glass.push({ geo: BX(3.66, 0.85, 3.2), color: 0x1d2c3a, y: 5.55 }, { geo: BX(3.2, 0.85, 3.66), color: 0x1d2c3a, y: 5.55 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push({ geo: BX(0.22, 2.1, 0.22), color: WHITE, x: sx * 1.72, y: 5.2, z: sz * 1.72 });
  P.push({ geo: BX(4.4, 0.14, 4.4), color: 0xe6e4dc, y: 6.32 }, { geo: BX(4.44, 0.08, 4.44), color: LBLUE, y: 6.23 });
  P.push({ geo: CYL(0.05, 0.07, 3.0, 8), color: 0xd8d8d8, y: 7.9 }, { geo: BX(1.5, 0.05, 0.05), color: 0xd8d8d8, y: 8.6 }, { geo: BX(1.3, 0.12, 0.2), color: 0xf4f4f4, y: 6.75, z: 0.9 });
  glow.push({ geo: new THREE.SphereGeometry(0.11, 8, 6), color: 0xffffff, y: 9.45 }, { geo: new THREE.SphereGeometry(0.09, 8, 6), color: 0x38e060, x: 2.1, y: 6.5 }, { geo: new THREE.SphereGeometry(0.09, 8, 6), color: 0xff3020, x: -2.1, y: 6.5 });
  for (const s of [-1, 1]) {
    const f = CYL(0.55, 0.62, 1.9, 16);
    P.push({ geo: f, color: WHITE, y: 5.1, z: s * 4.3, sz: 1.5 }, { geo: CYL(0.57, 0.57, 0.5, 16), color: RED, y: 5.55, z: s * 4.3, sz: 1.5 }, { geo: CYL(0.5, 0.56, 0.3, 16), color: 0x1c2026, y: 6.15, z: s * 4.3, sz: 1.5 });
    glow.push({ geo: BX(0.5, 0.2, 0.08), color: 0xfff1c4, x: 0, y: 3.86, z: s * 6.36 });
  }
  // ---- the open ends of the main deck: benches, bulwark caps ----
  for (const s of [-1, 1]) for (const sx of [-1, 1]) for (const r of [0, 1]) {
    const z = s * (6.7 + r * 1.7), x = sx * 1.45;
    P.push({ geo: BX(1.9, 0.08, 0.5), color: TIMBER, x, y: 1.96, z }, { geo: BX(1.9, 0.5, 0.07), color: TIMBER, x, y: 2.28, z: z - s * 0.27, rx: s * 0.12 });
    for (const e of [-0.8, 0.8]) P.push({ geo: BX(0.07, 0.45, 0.45), color: 0x3d4650, x: x + e, y: 1.73, z });
  }
  boat.add(mesh(P));
  const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, metalness: 0.6 })); boat.add(gm);
  boat.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
  // ---- name boards and a flag ----
  for (const sx of [-1, 1]) sign(boat, 'GALVESTON ISLAND FERRY', '#16324f', '#ffffff', 5.2, 0.52, sx * 2.745, 3.78, 0, sx * Math.PI / 2, { px: 512 });
  for (const s of [-1, 1]) sign(boat, 'ISLAND PELICAN', '#f2f1ec', '#16324f', 2.6, 0.36, -0.6, 3.72, s * 5.235, s > 0 ? 0 : Math.PI, { px: 512 });
  { const fl = mesh([{ geo: BX(0.03, 0.62, 0.34), color: 0x1f3f8f, y: 9.0, z: 0.2 }, { geo: BX(0.03, 0.31, 0.62), color: 0xf4f4f4, y: 9.155, z: 0.68 }, { geo: BX(0.03, 0.31, 0.62), color: RED, y: 8.845, z: 0.68 }], PART_MAT, false); boat.add(fl); }
  // ---- the two ramps (down at the end that is against a pier) ----
  const ramps = [-1, 1].map((s) => {
    const r = new THREE.Group(); r.position.set(0, 1.52, s * (BOAT_HL - 0.1));
    r.add(mesh([{ geo: BX(3.3, 0.1, 2.4), color: 0x4b5258, z: s * 1.2 }, { geo: BX(3.3, 0.04, 0.5), color: 0xe2b93b, y: 0.06, z: s * 2.15 },
      { geo: BX(0.08, 0.45, 2.4), color: 0xe2b93b, x: 1.65, y: 0.25, z: s * 1.2 }, { geo: BX(0.08, 0.45, 2.4), color: 0xe2b93b, x: -1.65, y: 0.25, z: s * 1.2 }]));
    boat.add(r); return { g: r, s };
  });
  // ---- the wake: two fans of foam on the water at whichever end is astern ----
  const wake = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
  wake.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1.6, 0, 0, 1.6, 0, 0, 5.5, 0, 26, -1.6, 0, 0, 5.5, 0, 26, -5.5, 0, 26], 3));
  wake.position.y = 0.06; wake.visible = false; wake.renderOrder = 3; boat.add(wake);
  const seat = new THREE.Object3D(); seat.position.set(1.45, 2.0, 8.45); boat.add(seat);                    // the forward bench on the island end
  boat.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; } });
  return { boat, ramps, wake, seat };
}

function buildFerry(scene, piers) {
  const { boat, ramps, wake, seat } = buildFerryBoat();
  scene.add(boat);
  // the course: straight out from each pier head, an S-bend between them (a cubic that leaves and arrives due south)
  const A = { x: FERRY_PIERS[0].x, z: FERRY_PIERS[0].z1 + 1.4 + BOAT_HL }, B = { x: FERRY_PIERS[1].x, z: FERRY_PIERS[1].z1 - 1.4 - BOAT_HL }, M = 300;
  const N = 240, pts = [], cum = [0];
  for (let i = 0; i <= N; i++) {
    const t = i / N, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
    pts.push([A.x + (B.x - A.x) * h01, h00 * A.z + h10 * M + h01 * B.z + h11 * M]);
    if (i) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const L = cum[N];
  const at = (s, out) => {
    let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const f = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
    out.x = pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f; out.z = pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f;
    out.yaw = Math.atan2(pts[hi][0] - pts[lo][0], pts[hi][1] - pts[lo][1]);
    return out;
  };
  const DWELL = 22, VMAX = 11.5, ACC = 0.9;
  const st = { at: 0, to: 0, phase: 'dwell', t: DWELL, v: 0 };
  let s = 0, time = 0, hurry = false;
  const q = { x: 0, z: 0, yaw: 0 };
  const ride = {
    name: 'Galveston Island Ferry', emoji: '⛴', mounts: [seat], seat: { x: 0, y: 0, z: 0 }, camDist: 30, justArrived: false,
    get board() { return piers[st.phase === 'dwell' ? st.at : st.to].board; },
  };
  function place() {
    at(s, q);
    const moving = st.phase === 'run' ? Math.min(1, st.v / 4) : 0;
    boat.position.set(q.x, SEA_Y + Math.sin(time * 0.9) * 0.05, q.z);
    boat.rotation.y = q.yaw; boat.rotation.z = Math.sin(time * 0.7) * 0.012; boat.rotation.x = Math.sin(time * 0.55 + 1) * 0.006;
    for (const r of ramps) { const down = st.phase === 'dwell' && (r.s < 0 ? st.at === 0 : st.at === 1); const want = down ? r.s * 0.14 : -r.s * 0.75; r.g.rotation.x += (want - r.g.rotation.x) * 0.06; }
    wake.visible = moving > 0.1;
    if (wake.visible) { const astern = st.to === 1 ? -1 : 1; wake.position.z = astern * (BOAT_HL - 0.5); wake.scale.set(1, 1, astern * (0.3 + 0.7 * moving)); wake.material.opacity = 0.16 + 0.24 * moving; }
  }
  place();
  for (const r of ramps) r.g.rotation.x = (r.s < 0) ? r.s * 0.14 : -r.s * 0.75;
  function update(dt, waitingAt, aboard) {
    time += dt;
    if (st.phase === 'dwell') {
      // someone is standing at the other pier, or has just sat down aboard: do not keep them waiting the whole dwell
      if ((waitingAt === 1 - st.at || aboard) && st.t > 5) st.t = 5;
      st.t -= dt;
      if (st.t <= 0) { st.phase = 'run'; st.to = 1 - st.at; st.v = 0; }
    } else {
      const goal = st.to === 1 ? L : 0, left = Math.abs(goal - s);
      const vmax = Math.min(VMAX, Math.sqrt(2 * ACC * 0.7 * Math.max(left, 0.01)) + 0.3);
      st.v = vmax > st.v ? Math.min(vmax, st.v + ACC * dt) : vmax;
      s += Math.sign(goal - s) * Math.min(left, st.v * dt);
      if (Math.abs(goal - s) < 0.03) { s = goal; st.at = st.to; st.phase = 'dwell'; st.t = DWELL; st.v = 0; ride.justArrived = true; }
    }
    place();
  }
  const eta = (k) => {                                          // seconds until the boat is at pier k (0 when it is there)
    if (st.phase === 'dwell') return st.at === k ? 0 : Math.ceil(st.t + L / VMAX + 16);
    const left = st.to === 1 ? L - s : s;
    return Math.ceil(left / Math.max(3, VMAX * 0.8)) + (st.to === k ? 4 : DWELL + L / VMAX + 16);
  };
  return {
    boat, ride, update, eta, length: L,
    docked: (k) => st.phase === 'dwell' && st.at === k,
    get state() { return { at: st.at, to: st.to, phase: st.phase, wait: Math.max(0, st.t), s, v: st.v }; },
    // (tests) put the boat a few metres short of pier k, still running
    skipTo(k) { st.phase = 'run'; st.to = k; s = k ? L - 6 : 6; st.v = 1; place(); },
    posAt: (ss) => at(ss, { x: 0, z: 0, yaw: 0 }),
  };
}

// ====================================================================================================== the subway
// Under the sea in a tube 6.2 m across. You ride at the front window of a two-ended steel car.
function buildSubway(scene) {
  const A = SUBWAY_ENDS[0], B = SUBWAY_ENDS[1];
  const L = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, nx = dz, nz = -dx;
  const YAW = Math.atan2(dx, dz);
  const ga = heightAt(A.x, A.z), gb = heightAt(B.x, B.z);
  const ya = ga + 0.05, yb = gb + 0.05, DEEP = -24;            // rail level at each station, and under the sea
  const PLAT = 0.6;                                             // the platform stands this far above the rails
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const RAMP0 = 9, RAMP1 = 130;
  const railY = (s) => (s < L / 2 ? ya + (DEEP - ya) * sm(RAMP0, RAMP1, s) : yb + (DEEP - yb) * sm(RAMP0, RAMP1, L - s));
  const P = (s, off = 0) => [A.x + dx * s + nx * off, A.z + dz * s + nz * off];
  const root = new THREE.Group(); root.name = 'airport-subway'; scene.add(root);

  // ---- the tunnel, drawn from the inside: concrete rings under the land, a glass tube with the sea outside under the water ----
  {
    const concrete = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#3b3f44'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${0.015 + (i % 4) * 0.01})`; g.fillRect((i * 37) % w, (i * 91) % h, 30 + (i * 13) % 40, 2); }
      g.fillStyle = '#23262a'; g.fillRect(0, 0, w, 10); g.fillStyle = '#5a6068'; g.fillRect(0, 10, w, 3);        // a ring joint every repeat
      g.fillStyle = '#fff3d0'; g.fillRect(50, 96, 12, 64); g.fillRect(194, 96, 12, 64);                             // a lamp each side
      g.fillStyle = '#16181b'; g.fillRect(86, 0, 5, h); g.fillRect(95, 0, 3, h); g.fillRect(160, 0, 5, h);          // cables
      g.fillStyle = '#7fd0f5'; g.fillRect(126, 0, 4, h);                                                            // a light blue line along the crown
      g.fillStyle = '#c8102e'; g.fillRect(22, 0, 4, h); g.fillRect(230, 0, 4, h);
    });
    const sea = canvasTex(512, 1024, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);            // across the tube: floor · wall · crown · wall · floor
      gr.addColorStop(0, '#062437'); gr.addColorStop(0.22, '#0b4a6e'); gr.addColorStop(0.5, '#3fb4d8'); gr.addColorStop(0.78, '#0b4a6e'); gr.addColorStop(1, '#062437');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const rnd = mulberry32(77);
      for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(190,240,255,${0.05 + rnd() * 0.1})`; g.lineWidth = 3 + rnd() * 10; const x = w * (0.34 + rnd() * 0.32); g.beginPath(); g.moveTo(x, rnd() * h); g.lineTo(x + (rnd() - 0.5) * 120, rnd() * h); g.stroke(); }   // light coming down
      const fish = (x, y, s, col, d) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 9 * s, 22 * s, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x, y - d * 18 * s); g.lineTo(x - 10 * s, y - d * 36 * s); g.lineTo(x + 10 * s, y - d * 36 * s); g.fill(); g.fillStyle = '#0a1a24'; g.beginPath(); g.arc(x + 3 * s, y + d * 13 * s, 2 * s, 0, 7); g.fill(); };
      for (let i = 0; i < 110; i++) { const side = rnd() < 0.5 ? 0.12 + rnd() * 0.26 : 0.62 + rnd() * 0.26; fish(side * w, rnd() * h, 0.22 + rnd() * 0.4, ['#e0a04a', '#c9d2d8', '#d8c85a', '#8fc8e0', '#d07a6a', '#aab4bc'][i % 6], rnd() < 0.5 ? 1 : -1); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.3})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, 7); g.fill(); }   // bubbles
      for (let i = 0; i < 14; i++) { const x = (i % 2 ? 0.03 : 0.9) * w + rnd() * 30; g.strokeStyle = '#1f6a4a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, rnd() * h); g.bezierCurveTo(x + 20, 0, x - 20, 0, x + 10, 0); g.stroke(); }
      g.fillStyle = '#c9d2d8'; for (let y = 0; y < h; y += 128) { g.fillRect(0, y, w, 12); g.fillStyle = '#8a959d'; g.fillRect(0, y + 12, w, 3); g.fillStyle = '#c9d2d8'; }   // steel ribs holding the glass
      g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); g.fillRect(w / 2 - 5, 0, 10, h);
    });
    concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping; sea.wrapS = sea.wrapT = THREE.RepeatWrapping;
    // which stretches are under open water (by the sea bed along the line)
    const R = 3.1, SIDES = 24, STEP = 3, n = Math.floor((L - 16) / STEP);
    const wet = (s) => { const [x, z] = P(s); return heightAt(x, z) < -2.2 && railY(s) < DEEP + 4; };
    const runs = []; let cur = null;
    for (let i = 0; i <= n; i++) { const w = wet(8 + i * STEP); if (!cur || cur.w !== w) { if (cur) cur.i1 = i; cur = { w, i0: i, i1: n }; runs.push(cur); } }
    for (const run of runs) {
      const pos = [], uv = [], idx = [];
      for (let i = run.i0; i <= run.i1; i++) {
        const s = 8 + i * STEP, [cx, cz] = P(s), cy = railY(s) + 1.75, row = i - run.i0;
        for (let k = 0; k <= SIDES; k++) { const a = (k / SIDES) * Math.PI * 2 + Math.PI; pos.push(cx + nx * Math.sin(a) * R, cy + Math.cos(a) * R, cz + nz * Math.sin(a) * R); uv.push(k / SIDES, run.w ? s / 30 : i / 2); }
        if (row) for (let k = 0; k < SIDES; k++) { const a0 = (row - 1) * (SIDES + 1) + k, b0 = row * (SIDES + 1) + k; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: run.w ? sea : concrete, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.userData.noCull = true; root.add(m);
    }
    // the track bed and the two rails
    const fl = [], fi = [];
    for (let i = 0; i <= n; i++) { const s = 8 + i * STEP, y = railY(s) - 0.04; for (const o of [-2.25, 2.25]) { const [x, z] = P(s, o); fl.push(x, y, z); } if (i) { const a0 = (i - 1) * 2; fi.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); } }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fl, 3)); fg.setIndex(fi);
    const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0x17191c, side: THREE.DoubleSide })); fm.frustumCulled = false; fm.userData.noCull = true; root.add(fm);
    for (const o of [-0.75, 0.75]) { const rl = [], ri = [];
      for (let i = 0; i <= n + 6; i++) { const s = Math.min(L + 6, -6 + i * STEP), y = railY(Math.max(0, Math.min(L, s))) + 0.02; for (const w of [-0.06, 0.06]) { const [x, z] = P(s, o + w); rl.push(x, y, z); } if (i) { const a0 = (i - 1) * 2; ri.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); } }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rl, 3)); rg.setIndex(ri);
      const rm = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xb9c0c6, side: THREE.DoubleSide })); rm.frustumCulled = false; rm.userData.noCull = true; root.add(rm); }
  }

  // ---- a station at each end. Built in its own frame: +z along the line into the tunnel, +x across to the platform side ----
  const stations = [];
  for (const end of [0, 1]) {
    const E = end ? B : A, other = end ? A : B, fy = end ? yb : ya, gy = end ? gb : ga, PY = fy + PLAT;
    const ux = end ? -dx : dx, uz = end ? -dz : dz, vx = uz, vz = -ux, RY = Math.atan2(ux, uz);
    const Wd = (b, a) => [E.x + vx * b + ux * a, E.z + vz * b + uz * a];             // (across, along) -> world
    const g = new THREE.Group(); g.position.set(E.x, 0, E.z); g.rotation.y = RY; root.add(g);
    const S = [], glow = [], glass = [];
    const box = (w, h, d, color, x, y, z, list = S) => list.push({ geo: BX(w, h, d), color, x, y, z });
    const wall = (w, d, x, z, h, color = TILE, y0 = gy) => { box(w, h, d, color, x, y0 + h / 2, z); const [wx, wz] = Wd(x, z); addBlocker(wx, wz, RY, w / 2 + 0.05, d / 2 + 0.05, y0 + h); };
    const HS0 = -8, HS1 = 8, X0 = -2.4, X1 = 7.2, WH = 4.7, cx = (X0 + X1) / 2, cw = X1 - X0, cl = HS1 - HS0;
    // floor: the track pit at ground level, the platform beside it
    box(cw + 0.6, 0.5, cl + 0.6, 0x4a4d52, cx, gy - 0.22, 0);
    box(X1 - 1.62, PLAT + 0.3, cl, 0xbfc2c4, (X1 + 1.62) / 2, fy + (PLAT - 0.3) / 2 + 0.0, 0);
    box(0.5, 0.02, cl, 0xe8c832, 1.62 + 0.25, PY + 0.011, 0);                                         // the yellow strip at the platform edge
    for (let z = HS0 + 0.6; z < HS1; z += 0.7) box(2.5, 0.14, 0.24, 0x5a4a3a, 0, fy - 0.1, z);         // ties under the rails in the hall
    { const [wx, wz] = Wd((X1 + 1.62) / 2, 0); addWalkable(wx, wz, RY, (X1 - 1.62) / 2, cl / 2, PY); }
    // walls: far side, platform side (with a window band), the back with the way in, the front either side of the tunnel mouth
    wall(0.4, cl, X0, 0, WH);
    wall(0.4, cl, X1, 0, 1.5); box(0.4, 1.3, cl, TILE, X1, gy + WH - 0.65, 0);
    for (let z = HS0; z <= HS1 + 0.01; z += 3.2) box(0.42, WH, 0.3, TILE, X1, gy + WH / 2, z);
    box(0.06, WH - 2.8, cl, 0xffffff, X1, gy + 1.5 + (WH - 2.8) / 2, 0, glass);
    { const [wx, wz] = Wd(X1, 0); addBlocker(wx, wz, RY, 0.25, cl / 2, gy + WH); }
    const DX0 = 3.0, DX1 = 6.4;                                                                        // the doorway, in the back wall beside the car's bay
    wall(DX0 - X0, 0.4, (X0 + DX0) / 2, HS0, WH); wall(X1 - DX1, 0.4, (DX1 + X1) / 2, HS0, WH);
    box(DX1 - DX0, WH - 3.4, 0.4, TILE, (DX0 + DX1) / 2, gy + 3.4 + (WH - 3.4) / 2, HS0);
    wall(X1 - 2.3, 0.4, (X1 + 2.3) / 2, HS1, WH); box(4.7, WH - 4.35, 0.4, TILE, 0, gy + 4.35 + (WH - 4.35) / 2 - 0.0, HS1);
    wall(0.3, 0.4, X0 + 0.05, HS1, WH);
    // the band of green tile and the name tablets
    for (const [w, d, x, z] of [[0.05, cl, X0 + 0.22, 0], [X1 - 2.3, 0.05, (X1 + 2.3) / 2, HS1 - 0.22]]) box(w, 0.3, d, SUB_GREEN, x, gy + 2.9, z);
    for (const z of [-4.5, 3.5]) sign(g, end ? 'AIRPORT' : 'HOUSTON', '#1c3f35', '#ffffff', 3.4, 0.62, X0 + 0.23, gy + 2.3, z, Math.PI / 2, { px: 512 });
    // platform screen: glass along the edge with a gap at each of the car's two doors (you board with E)
    for (const [z0, z1] of [[HS0, -3.9], [-2.3, 2.3], [3.9, HS1]]) { box(0.08, 2.2, z1 - z0, 0xffffff, 1.62, PY + 1.1, (z0 + z1) / 2, glass); box(0.1, 0.1, z1 - z0, STEELC, 1.62, PY + 2.25, (z0 + z1) / 2); }
    for (const z of [-3.9, -2.3, 2.3, 3.9]) box(0.12, 2.3, 0.12, STEELC, 1.62, PY + 1.15, z);
    { const [wx, wz] = Wd(1.62, 0); addBlocker(wx, wz, RY, 0.12, cl / 2, PY + 2.2); }
    // two steel columns, a bench, the roof, the lit ceiling
    for (const z of [-3.2, 3.2]) { box(0.26, WH - PLAT - 0.1, 0.26, SUB_GREEN, 4.4, PY + (WH - PLAT - 0.1) / 2, z); const [wx, wz] = Wd(4.4, z); addBlocker(wx, wz, RY, 0.2, 0.2, gy + WH); }
    box(0.5, 0.08, 3.4, TIMBER, X1 - 0.6, PY + 0.48, 2.5); box(0.08, 0.5, 3.4, TIMBER, X1 - 0.34, PY + 0.8, 2.5); for (const z of [1.1, 2.5, 3.9]) box(0.42, 0.46, 0.08, 0x3d4650, X1 - 0.62, PY + 0.23, z);
    box(cw + 1.6, 0.3, cl + 1.6, 0xdedcd4, cx, gy + WH + 0.15, 0); for (const sz of [-1, 1]) { box(cw + 1.8, 0.5, 0.5, SUB_GREEN, cx, gy + WH - 0.22, sz * (cl / 2 + 0.65)); box(0.5, 0.5, cl + 1.8, SUB_GREEN, cx + sz * (cw / 2 + 0.65), gy + WH - 0.22, 0); }
    box(cw - 0.5, 0.05, cl - 0.5, 0xf4f1e6, cx, gy + WH - 0.05, 0, glow);
    // the hanging sign over the platform, the way in outside: steps, a canopy, two green lamp posts, the sign
    sign2(g, `AIRPORT SUBWAY  ·  to ${end ? 'Houston' : 'the airport'}`, '#111214', '#ffffff', 5.2, 0.6, 4.4, PY + 2.75, 0, Math.PI / 2, { lit: true, px: 1024 });
    const steps = 3, sh = (PY - gy) / steps;                                                          // a landing at platform height, two steps down to the ground
    for (let k = 0; k < steps; k++) {
      const top = PY - k * sh, z = HS0 - 0.45 - k * 0.45;
      box(DX1 - DX0 + 1.2, top - gy + 0.2, 0.45, 0xb9b6ae, (DX0 + DX1) / 2, (top + gy - 0.2) / 2, z);
      const [wx, wz] = Wd((DX0 + DX1) / 2, z); addWalkable(wx, wz, RY, (DX1 - DX0) / 2 + 0.6, 0.23, top);
    }
    { const [wx, wz] = Wd((DX0 + DX1) / 2, HS0); addWalkable(wx, wz, RY, (DX1 - DX0) / 2, 0.25, PY); }
    box(DX1 - DX0 + 2.4, 0.16, 3.0, SUB_GREEN, (DX0 + DX1) / 2, gy + 3.55, HS0 - 1.5);
    for (const sx of [DX0 - 0.9, DX1 + 0.9]) {
      box(0.16, 3.55, 0.16, SUB_GREEN, sx, gy + 1.78, HS0 - 2.8);
      S.push({ geo: CYL(0.07, 0.09, 3.1, 8), color: SUB_GREEN, x: sx + (sx < 4 ? -1.1 : 1.1), y: gy + 1.55, z: HS0 - 3.3 });
      glow.push({ geo: new THREE.SphereGeometry(0.3, 12, 9), color: 0x7be09a, x: sx + (sx < 4 ? -1.1 : 1.1), y: gy + 3.3, z: HS0 - 3.3 });
    }
    sign(g, 'SUBWAY', '#111214', '#ffffff', 5.6, 1.15, (DX0 + DX1) / 2, gy + 4.25, HS0 - 0.23, Math.PI, { lit: true, sub: end ? 'to Houston · under the sea · 45 seconds' : 'to Galveston Island International Airport · 45 seconds' });
    sign(g, end ? 'AIRPORT SUBWAY to HOUSTON' : 'AIRPORT SUBWAY', '#111214', '#ffffff', 5.0, 0.55, (DX0 + DX1) / 2, gy + 3.2, HS0 - 3.02, Math.PI, { lit: true, px: 1024 });
    // the ramp house: the long low building over the part of the tunnel that is not yet under the ground
    { const R0 = HS1 + 0.2, R1 = 50, rm = (R0 + R1) / 2, rl = R1 - R0;
      box(7.6, 4.4, rl, 0xd6d3ca, 0, gy + 2.2, rm); box(8.0, 0.3, rl + 0.4, 0xdedcd4, 0, gy + 4.55, rm); box(7.7, 0.5, rl + 0.1, SUB_GREEN, 0, gy + 3.7, rm);
      for (let z = R0 + 3; z < R1; z += 6) for (const sx of [-3.82, 3.82]) box(0.1, 1.0, 2.4, 0x26303a, sx, gy + 2.5, z);
      const [wx, wz] = Wd(0, rm); addBlocker(wx, wz, RY, 3.9, rl / 2, gy + 4.4);
      const [hx, hz] = Wd(0, rm + 2); addTerrainHole(hx, fy - 2, hz, RY, 3.6, 7, rl / 2 - 1.5); }
    g.add(mesh(S)); g.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
    const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; g.add(gm);
    const [bx, bz] = Wd(3.6, end ? 1.2 : -1.2), [sx2, sz2] = Wd(3.4, 0), [ox, oz] = Wd((DX0 + DX1) / 2, HS0 - 3.2);
    stations.push({ name: E.name, other: other.name, board: { x: bx, z: bz - 2, y: PY }, spot: { x: sx2, z: sz2, y: PY }, door: { x: ox, z: oz }, y: PY, g });
  }

  // ---- the car: stainless steel, a light blue band and a red line, a cab window at each end ----
  const car = new THREE.Group(); car.rotation.order = 'YXZ';
  {
    const CL = 11.2, HWd = 1.45, F = 0.55, TOP = 3.35, hull = [], inside = [], glow = [], glass = [];
    const b = (w, h, d, color, x, y, z, list = hull) => list.push({ geo: BX(w, h, d), color, x, y, z });
    b(2.9, 0.16, CL, 0x5b6269, 0, F - 0.08, 0);                                                         // floor plate
    for (const sx of [-1, 1]) {
      b(0.08, 0.95, CL, 0xc9ced3, sx * HWd, F + 0.47, 0); b(0.08, 0.55, CL, 0xc9ced3, sx * HWd, TOP - 0.52, 0);          // side: below and above the windows
      for (let k = 0; k < 5; k++) b(0.1, 0.03, CL, 0xa9b0b6, sx * (HWd + 0.01), F + 0.12 + k * 0.16, 0);           // corrugations
      b(0.1, 0.2, CL, LBLUE, sx * (HWd + 0.012), F + 0.93, 0); b(0.1, 0.05, CL, RED, sx * (HWd + 0.014), F + 0.76, 0);
      for (const z of [-5.5, -3.9, -2.3, -0.75, 0.75, 2.3, 3.9, 5.5]) b(0.09, 1.3, 0.3, 0xc9ced3, sx * HWd, F + 1.6, z);  // window posts and door edges
      b(0.04, 1.3, CL - 0.3, 0x1a2630, sx * (HWd - 0.01), F + 1.6, 0, glass);
      for (const z of [-3.1, 3.1]) b(0.1, 0.95, 1.5, 0xb4bbc1, sx * (HWd + 0.012), F + 0.48, z);                     // the doors' lower panels
    }
    { const roof = new THREE.CylinderGeometry(HWd + 0.04, HWd + 0.04, CL, 20, 1, false, -Math.PI / 2, Math.PI); roof.rotateX(Math.PI / 2); roof.scale(1, 0.26, 1);
      hull.push({ geo: roof, color: 0xb9c0c6, y: TOP - 0.25 }); }
    for (const z of [-3.2, 3.2]) b(1.5, 0.22, 2.2, 0x9aa1a8, 0, TOP + 0.16, z);
    for (const s of [-1, 1]) {                                                                           // the ends: a black mask, the cab window, lights
      b(2.9, 0.95, 0.08, 0x1a1c1f, 0, F + 0.47, s * CL / 2); b(2.9, 0.5, 0.08, 0x1a1c1f, 0, TOP - 0.5, s * CL / 2);
      for (const sx of [-1, 1]) b(0.32, 1.4, 0.08, 0x1a1c1f, sx * 1.3, F + 1.6, s * CL / 2);
      for (const sx of [-1, 1]) { b(0.3, 0.16, 0.05, 0xfff6d8, sx * 0.95, F + 0.42, s * (CL / 2 + 0.05), glow); b(0.16, 0.12, 0.05, 0xff2a1a, sx * 1.25, F + 0.72, s * (CL / 2 + 0.05), glow); }
      b(0.5, 0.36, 0.05, LBLUE, -0.9, TOP - 0.5, s * (CL / 2 + 0.05), glow);
      b(2.6, 0.2, 0.5, 0x2a2d31, 0, F - 0.25, s * (CL / 2 + 0.15));                                      // coupler beam
    }
    // running gear
    for (const z of [-3.6, 3.6]) { b(2.0, 0.3, 2.6, 0x26292d, 0, 0.3, z); for (const dz2 of [-0.9, 0.9]) for (const sx of [-1, 1]) { const w = CYL(0.36, 0.36, 0.14, 16); w.rotateZ(Math.PI / 2); hull.push({ geo: w, color: 0x3a3e43, x: sx * 0.75, y: 0.36, z: z + dz2 }); } }
    b(2.2, 0.35, 3.2, 0x2f3338, 0, 0.32, 0);
    // inside: floor, long benches, poles, a lit ceiling
    b(2.76, 0.03, CL - 0.2, 0x3a3d42, 0, F + 0.02, 0, inside);
    for (const sx of [-1, 1]) for (const [z0, z1] of [[-5.3, -3.95], [-2.25, 2.25], [3.95, 5.3]]) {
      if (z1 > 4 && sx > 0) continue;                                                                    // (no bench by the front window: that is where you sit and look out)
      b(0.5, 0.1, z1 - z0, 0xe98b2a, sx * 1.13, F + 0.46, (z0 + z1) / 2, inside); b(0.1, 0.45, z1 - z0, 0xf0b23a, sx * 1.36, F + 0.72, (z0 + z1) / 2, inside);
    }
    for (const z of [-3.1, -0.75, 0.75, 3.1]) inside.push({ geo: CYL(0.025, 0.025, 2.3, 8), color: 0xd9dde0, x: 0, y: F + 1.2, z });
    b(2.6, 0.04, CL - 0.3, 0xdfe2e4, 0, TOP - 0.3, 0, inside);
    car.add(mesh(hull)); car.add(new THREE.Mesh(mergeParts(inside), GLOW_MAT)); car.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));
    const lamp = new THREE.Mesh(BX(0.5, 0.03, CL - 1.4), new THREE.MeshBasicMaterial({ color: 0xfff8e6, toneMapped: false })); lamp.position.y = TOP - 0.34; car.add(lamp);
    const gm = new THREE.Mesh(mergeParts(glass), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.55 })); gm.renderOrder = 2; car.add(gm);
    for (const s of [-1, 1]) sign(car, 'A', '#7fd0f5', '#10202c', 0.42, 0.3, -0.9, TOP - 0.5, s * (CL / 2 + 0.08), s > 0 ? 0 : Math.PI, { lit: true, px: 128 });
    for (const sx of [-1, 1]) sign(car, 'AIRPORT SUBWAY', '#c9ced3', '#16324f', 2.2, 0.2, sx * (HWd + 0.03), TOP - 0.52, 0, sx * Math.PI / 2, { px: 512 });
    car.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; o.frustumCulled = false; } });
  }
  scene.add(car);

  // ---- running it ----
  const VMAX = 32, ACC = 4.5;
  let s = 0, v = 0, goal = 0, state = 'idle', facing = 1, wait = 0;
  const ride = { name: 'Airport Subway', emoji: '🚇', board: stations[0].board, mounts: [car], seat: { x: 0.9, y: 0.6, z: 3.6 }, camDist: 4, eye: new THREE.Vector3(0.75, 2.15, 4.35), justArrived: false };
  function place() {
    const [x, z] = P(s), y = railY(s), y2 = railY(Math.min(L, s + 0.5)) - railY(Math.max(0, s - 0.5));
    car.position.set(x, y, z); car.rotation.y = facing > 0 ? YAW : YAW + Math.PI; car.rotation.x = -Math.atan2(y2, 1) * facing;
  }
  place();
  const api = {
    root, car, ride, stations, length: L, railY,
    get at() { return state === 'idle' ? (s < L / 2 ? 0 : 1) : -1; },
    get moving() { return state !== 'idle'; },
    get s() { return s; },
    eta() { return state === 'idle' ? 0 : Math.ceil(wait + Math.abs(goal - s) / (VMAX * 0.8) + 3); },
    go(toEnd, delay = 1.5) { if (state !== 'idle') return false; const gl = toEnd ? L : 0; if (Math.abs(gl - s) < 1) return false; goal = gl; facing = gl > s ? 1 : -1; wait = delay; state = 'wait'; ride.justArrived = false; place(); return true; },
    update(dt) {
      if (state === 'wait') { wait -= dt; if (wait <= 0) state = 'run'; return; }
      if (state !== 'run') return;
      const left = Math.abs(goal - s), want = Math.min(VMAX, Math.sqrt(2 * ACC * 0.8 * left) + 0.25);
      v = want > v ? Math.min(want, v + ACC * dt) : want;
      const step = Math.min(left, v * dt); s += facing * step;
      if (left - step < 0.02) { s = goal; v = 0; state = 'idle'; ride.justArrived = true; ride.board = stations[goal > 0 ? 1 : 0].board; }
      place();
    },
  };
  return api;
}

// ====================================================================================================== the island's trim
function buildPlaza(scene, piers, subway) {
  const hub = PUBLIC_AIRPORTS.find((h) => h.id === 'hub_houston');
  const gy = heightAt(hub.x, hub.z), c = Math.cos(hub.yaw), sn = Math.sin(hub.yaw);
  const W = (lx, lz) => [hub.x + lx * c + lz * sn, hub.z - lx * sn + lz * c];
  const g = new THREE.Group(); g.name = 'airport-island-plaza'; g.position.set(hub.x, gy, hub.z); g.rotation.y = hub.yaw; scene.add(g);
  const S = [], glow = [];
  const box = (w, h, d, color, x, y, z, list = S) => list.push({ geo: BX(w, h, d), color, x, y, z });
  const CURB = 517.6, PX = -150;                              // the far edge of the curb road; the ferry promenade's line (local z)
  // the two crossings over the curb road, the arrival plaza beyond it, the promenade to the ferry pier
  for (const lz of [-150, -96]) for (let x = 503.2; x < 517; x += 1.1) box(0.55, 0.02, 3.6, 0xf1f1ec, x, 0.115, lz);
  box(30, 0.08, 78, CONC, CURB + 15, 0.04, -123); box(30.6, 0.05, 78.6, 0x9d998e, CURB + 15, 0.02, -123);
  const pierRoot = hub.z - FERRY_PIERS[1].z0;                 // the island pier's shore end, as a local x
  box(pierRoot - CURB - 30 + 0.6, 0.08, 6, CONC, (CURB + 30 + pierRoot) / 2, 0.04, PX); box(pierRoot - CURB - 30 + 0.6, 0.05, 6.6, 0x9d998e, (CURB + 30 + pierRoot) / 2, 0.02, PX);
  for (let x = CURB + 34; x < pierRoot; x += 4) box(0.08, 0.012, 6, 0xaaa699, x, 0.085, PX);
  // lamps and benches along the promenade
  for (let x = CURB + 36; x < pierRoot - 4; x += 20) {
    for (const s of [-1, 1]) { S.push({ geo: CYL(0.07, 0.1, 4.6, 8), color: 0x3d4650, x, y: 2.3, z: PX + s * 3.6 }); box(0.12, 0.08, 0.9, 0x3d4650, x, 4.6, PX + s * 3.25); box(0.2, 0.08, 0.5, 0xfff1c4, x, 4.52, PX + s * 3.0, glow); }
    box(1.9, 0.08, 0.5, TIMBER, x + 10, 0.5, PX + 3.6); box(1.9, 0.5, 0.07, TIMBER, x + 10, 0.82, PX + 3.86); for (const e of [-0.8, 0.8]) box(0.07, 0.46, 0.45, 0x3d4650, x + 10 + e, 0.25, PX + 3.6);
  }
  // ---- signs. Overhead boards where you step off the crossings; a totem by each of the terminal's five doors ----
  const post = (x, z, h, col = NAVY, r = 0.11) => S.push({ geo: CYL(r, r, h, 10), color: col, x, y: h / 2, z });
  const board = (x, z, wdt, text, sub, ry) => { for (const s of [-1, 1]) post(x + s * Math.sin(ry) * 0 + (Math.abs(Math.cos(ry)) > 0.5 ? s * (wdt / 2 + 0.15) : 0), z + (Math.abs(Math.cos(ry)) > 0.5 ? 0 : s * (wdt / 2 + 0.15)), 5.3);
    const bw = Math.abs(Math.cos(ry)) > 0.5; box(bw ? wdt + 0.5 : 0.14, 1.7, bw ? 0.14 : wdt + 0.5, NAVY, x, 4.4, z);
    for (const s of [-1, 1]) sign(g, text, '#16324f', '#ffffff', wdt, 1.45, x + (bw ? 0 : s * 0.08), 4.4, z + (bw ? s * 0.08 : 0), ry + (s > 0 ? 0 : Math.PI), { lit: true, sub }); };
  // (in this frame +x is away from the terminal, toward the ferry; a board across the way you walk faces ±x: ry = ±π/2)
  board(CURB + 31, PX, 7.6, 'FERRY to GALVESTON', 'straight on, 120 m · sails every two minutes', Math.PI / 2);
  board(CURB + 3.5, -113, 7.6, 'SUBWAY to HOUSTON', 'under the sea · 45 seconds', Math.PI / 2);
  board(pierRoot - 9, PX, 7.6, 'GALVESTON ISLAND INTERNATIONAL', 'Terminal straight on · Subway to Houston on the left', Math.PI / 2);
  for (const ez of [-150, -96, 44, 100, 156]) {
    const tz = ez + 5.2, x = 494 + 6.9;
    box(0.3, 3.3, 1.9, NAVY, x, 1.65, tz);
    const left = ez > -123;                                   // from this door the plaza is to your left (toward -z) or straight ahead
    for (const s of [-1, 1]) {
      sign(g, 'TO THE MAINLAND', '#16324f', '#ffd23b', 1.8, 0.42, x + s * 0.16, 2.95, tz, s * Math.PI / 2, { lit: true, px: 512 });
      sign(g, 'FERRY · Galveston', '#f2f1ec', '#16324f', 1.8, 0.5, x + s * 0.16, 2.4, tz, s * Math.PI / 2, { lit: true, px: 512 });
      sign(g, 'SUBWAY · Houston', '#f2f1ec', '#16324f', 1.8, 0.5, x + s * 0.16, 1.85, tz, s * Math.PI / 2, { lit: true, px: 512 });
      sign(g, ez === -150 ? 'cross the road here' : ez === -96 ? 'cross the road here' : left ? `${Math.round(ez + 123)} m along the kerb, this way` : 'this way', '#16324f', '#ffffff', 1.8, 0.34, x + s * 0.16, 1.36, tz, s * Math.PI / 2, { px: 512 });
    }
  }
  g.add(mesh(S)); g.add(new THREE.Mesh(mergeParts(glow), GLOW_MAT));

  // ---- palms: along the promenade, round the plaza, and in clumps along the shore (kept off the runway's ends) ----
  const rng = mulberry32(0x15A1D), spots = [];
  for (let x = CURB + 40; x < pierRoot - 2; x += 13) for (const s of [-1, 1]) spots.push(W(x, PX + s * 6.2));
  for (let z = -200; z <= 200; z += 28) if (Math.abs(z + 123) > 46) spots.push(W(CURB + 9 + (rng() - 0.5) * 3, z + (rng() - 0.5) * 6));
  const I = AIR_ISLAND, icx = (I.x0 + I.x1) / 2, icz = (I.z0 + I.z1) / 2;
  const shore = (ang, lvl) => {                               // the point on the ray from the island's middle where the ground is at height lvl
    const dx = Math.cos(ang), dz = Math.sin(ang); let a = 200, b = 900;
    for (let k = 0; k < 22; k++) { const m = (a + b) / 2; if (heightAt(icx + dx * m, icz + dz * m) > lvl) a = m; else b = m; }
    return [icx + dx * a, icz + dz * a, dx, dz];
  };
  for (let k = 0; k < 44; k++) {
    const ang = (k / 44) * Math.PI * 2 + rng() * 0.08, [x, z] = shore(ang, 2.2);
    if (Math.abs(z - hub.z) < 190) continue;                 // the runway's ends: aeroplanes come in low over the beach there
    if (Math.abs(x - FERRY_PIERS[1].x) < 14 && z < hub.z) continue;
    const n = 1 + Math.floor(rng() * 3);
    for (let j = 0; j < n; j++) { const px = x + (rng() - 0.5) * 16 - Math.cos(ang) * (6 + rng() * 10), pz = z + (rng() - 0.5) * 16 - Math.sin(ang) * (6 + rng() * 10); if (airIslandDist(px, pz) < -20 && heightAt(px, pz) > 1.6) spots.push([px, pz]); }
  }
  const palmGeo = palmGeometry(), palms = new THREE.InstancedMesh(palmGeo, PART_MAT, spots.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach(([x, z], i) => { const s = 0.85 + rng() * 0.5; e.set(0, rng() * Math.PI * 2, 0); q.setFromEuler(e); v3.set(x, heightAt(x, z) - 0.1, z); sc.set(s, s * (0.9 + rng() * 0.25), s); m4.compose(v3, q, sc); palms.setMatrixAt(i, m4); });
  palms.instanceMatrix.needsUpdate = true; palms.computeBoundingSphere(); palms.castShadow = true; palms.name = 'airport-island-palms'; scene.add(palms);

  // ---- rock groynes: lines of boulders from the top of the beach out into the water, and loose rocks at the waterline ----
  const rocks = [];
  const rock = (x, z, r, sink = 0.35) => { const gg = new THREE.DodecahedronGeometry(r, 0); rocks.push({ geo: gg, color: [0x7d7a74, 0x8a867e, 0x6f6c67, 0x94908a][Math.floor(rng() * 4)], x, y: Math.max(heightAt(x, z), SEA_Y - 0.4) + r * (1 - sink) - r * 0.5, z, rx: rng() * 3, ry: rng() * 3, rz: rng() * 3, sy: 0.7 + rng() * 0.3 }); };
  for (let k = 0; k < 14; k++) {
    const ang = (k / 14) * Math.PI * 2 + 0.21, [x0, z0, dx, dz] = shore(ang, 1.4), [x1, z1] = shore(ang, -2.6);
    if (Math.abs(x0 - FERRY_PIERS[1].x) < 60 && z0 < hub.z) continue;                                 // not across the ferry's way in
    const Lg = Math.hypot(x1 - x0, z1 - z0), n = Math.round(Lg / 1.9);
    for (let j = 0; j <= n; j++) for (const o of [-1.1, 1.1]) rock(x0 + (x1 - x0) * j / n - dz * (o + (rng() - 0.5)), z0 + (z1 - z0) * j / n + dx * (o + (rng() - 0.5)), 1.0 + rng() * 0.9);
  }
  for (let k = 0; k < 70; k++) { const [x, z] = shore(rng() * Math.PI * 2, -0.6 + rng() * 1.4); if (Math.abs(x - FERRY_PIERS[1].x) < 25 && z < hub.z) continue; rock(x + (rng() - 0.5) * 4, z + (rng() - 0.5) * 4, 0.45 + rng() * 0.8, 0.5); }
  const rm = mesh(rocks); rm.name = 'airport-island-rocks'; scene.add(rm);
  return { group: g, palms: spots.length };
}

// the Galveston end: a finger sign on the seawall near the station, and the Houston end: a sign at the street
function buildMainlandSigns(scene, subway) {
  const g = new THREE.Group(); g.name = 'airport-links-signs'; scene.add(g);
  const S = [];
  // on Galveston's seawall promenade, opposite the station (x 2760): the pier is 128 m west
  for (const [x, text, sub] of [[2760, 'AIRPORT FERRY', '← 130 m along the seawall'], [2540, 'AIRPORT FERRY', '90 m along the seawall →']]) {
    S.push({ geo: CYL(0.08, 0.08, 3.4, 8), color: NAVY, x, y: 2.6 + 1.7, z: 1973.4 });
    sign2(g, text, '#16324f', '#ffffff', 2.8, 0.9, x, 2.6 + 3.0, 1973.4, 0, { lit: true, sub });
  }
  // Houston: a totem where the footway to the station leaves the street
  const st = subway.stations[0], y = heightAt(2704, 1470);
  S.push({ geo: BX(0.3, 3.4, 2.2), color: 0x111214, x: 2700, y: y + 1.7, z: 1470.5, ry: Math.PI / 2 });
  for (const s of [-1, 1]) sign(g, 'AIRPORT SUBWAY', '#111214', '#ffffff', 2.1, 0.8, 2700, y + 2.6, 1470.5 + s * 0.16, s > 0 ? 0 : Math.PI, { lit: true, sub: 'to Galveston Island International' });
  // a paved footway from the street to the station's steps
  const L = Math.hypot(st.door.x - 2704, st.door.z - 1468), ry = Math.atan2(st.door.x - 2704, st.door.z - 1468);
  S.push({ geo: BX(4.2, 0.08, L), color: CONC, x: (2704 + st.door.x) / 2, y: y + 0.04, z: (1468 + st.door.z) / 2, ry });
  g.add(mesh(S));
}

// ====================================================================================================== public entry
export function buildAirIsland(scene) {
  const piers = [
    buildPier(scene, FERRY_PIERS[0], 'FERRY to the AIRPORT', 'Galveston Island International · sails every two minutes'),
    buildPier(scene, FERRY_PIERS[1], 'FERRY to GALVESTON', 'the mainland side · sails every two minutes'),
  ];
  const ferry = buildFerry(scene, piers);
  const subway = buildSubway(scene);
  const plaza = buildPlaza(scene, piers, subway);
  buildMainlandSigns(scene, subway);

  const amenities = [];
  // the ferry: E at either pier head
  FERRY_PIERS.forEach((P, k) => {
    amenities.push({
      x: piers[k].spot.x, z: piers[k].spot.z, r: 7.5, y: P.y, kind: 'islandferry',
      get label() {
        const st = ferry.state;
        if (ferry.docked(k)) return `⛴ Press E — board the ferry to ${P.to} (leaves in ${Math.max(1, Math.ceil(st.wait))} s)`;
        return `⛴ The ferry to ${P.to} is ${st.phase === 'run' && st.to === k ? 'coming in' : 'on the other side'} — here in about ${ferry.eta(k)} s`;
      },
      use: (ctx) => { if (ferry.docked(k)) ctx.boardRide(ferry.ride); else ctx.toast(`⛴ The ferry is not in yet. It will be here in about ${ferry.eta(k)} seconds.`, 4000); },
    });
  });
  // the subway: E on either platform
  subway.stations.forEach((st, k) => {
    amenities.push({
      x: st.spot.x, z: st.spot.z, r: 6.5, y: st.y, kind: 'airportsubway',
      get label() {
        if (subway.moving) return `🚇 The subway train is on its way (about ${subway.eta()} s)`;
        return subway.at === k ? `🚇 Press E — ride the Airport Subway to ${st.other} (under the sea, 45 s)` : '🚇 Press E — call the subway train';
      },
      use: (ctx) => {
        if (subway.moving) { ctx.toast('🚇 The train is on its way.', 2500); return; }
        if (subway.at === k) { ctx.boardRide(subway.ride); subway.go(1 - k, 2.2); } else { subway.go(k, 0.5); ctx.toast('🚇 The train is on its way. It takes about 45 seconds.', 3500); }
      },
    });
  });

  const rides = [ferry.ride, subway.ride];
  function update(dt, viewer, riding) {
    let waitingAt = -1;
    if (viewer) FERRY_PIERS.forEach((P, k) => { if (Math.hypot(viewer.x - P.x, viewer.z - P.z1) < 26) waitingAt = k; });
    ferry.update(dt, waitingAt, riding === ferry.ride);
    subway.update(dt);
  }
  return { amenities, rides, update, ferry, subway, piers, plaza };
}
