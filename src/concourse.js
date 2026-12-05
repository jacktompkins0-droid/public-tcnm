// concourse.js — a satellite concourse: a long glass gate hall standing out on the apron, reached from the main
// terminal by the Skyway (skyway.js). Gates and jet bridges down one side (the taxiway side), a walkway and
// shop fronts down the other, lounges with rows of seats, gate desks, and a taller block in the middle where
// the Skyway station stands.
//
//   buildConcourse({ X0, X1, ZL, gates: [{ z, label, wide }], coreZ: [z0, z1], name, city })
//     -> { group, blockers, walkables, spots: { gateDoors, amenities }, bridges, shopBays, update }
// In the airport's own frame, like terminal.js: X0 is the gate face (jet bridges go out toward -x), X1 the back.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { sign, between } from './terminal.js';
import { buildStore } from './shop.js';
import { buildTrainLayout, buildPlaneLayout, buildRcTrack } from './storeextras.js';
import { buildConcourseCrowd } from './terminalcrowd.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3;
const WHITE = 0xf1f0ec, DSTEEL = 0x4a4f57, CHROME = 0xc9ced4, BLACK = 0x17181b;
const TERRAZZO = 0xd8d4cc, CARPET = 0x4d6a5a, SEAT = 0x2c5f8f, SEAT2 = 0x24486b;
const GLASS_MAT = new THREE.MeshPhysicalMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.28, roughness: 0.06, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });

export function buildConcourse(o) {
  const { X0, X1, ZL, gates, coreZ = [-13.4, 13.4], name = 'CONCOURSE B' } = o;
  const group = new THREE.Group();
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;
  const rng = mulberry32(o.seed || 23);
  const parts = [], glass = [], lights = [], dark = [], ceil = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  const box = (w, h, d, color, x, y, z, ry = 0) => P(B(w, h, d), color, x, y, z, ry);
  const blockers = [], walkables = [], spots = { gateDoors: [], amenities: [] };
  const block = (x, z, hw, hl, top = FLOOR + 3) => blockers.push({ x, z, hw, hl, top });
  const len = 2 * ZL, mid = (X0 + X1) / 2, W = X1 - X0;
  const RH = (x) => 8.6 + 1.5 * Math.sin(Math.PI * (x - X0 + 4) / (W + 8));           // a low white vault

  // ---- floor: terrazzo, a darker walkway band down the back, carpet in the lounges ----
  box(W + 0.6, 0.3, len + 0.6, TERRAZZO, mid, 0.15, 0);
  walkables.push({ x: mid, z: 0, hw: W / 2 + 0.3, hl: ZL + 0.3, top: FLOOR });
  box(5.5, 0.012, len - 2, 0xbdb8ae, X1 - 6.2, FLOOR + 0.004, 0);
  for (let z = -ZL + 6; z < ZL; z += 12) box(W, 0.012, 0.22, 0xb7b2a8, mid, FLOOR + 0.006, z);
  for (const g of gates) box(12.5, 0.02, g.wide ? 40 : 30, CARPET, X0 + 7.2, FLOOR + 0.008, g.z);

  // ---- roof (left open over the Skyway block, which has its own) ----
  const roofRuns = [[-ZL - 4, coreZ[0]], [coreZ[1], ZL + 4]];
  for (let x = X0 - 4; x < X1 + 4 - 0.01; x += 2.5) {
    const x1 = Math.min(X1 + 4, x + 2.5), y0 = RH(x), y1 = RH(x1), L = Math.hypot(x1 - x, y1 - y0), rz = Math.atan2(y1 - y0, x1 - x);
    const overCore = x1 > X1 - 12.6;                                                 // the back 12 m of the building is the Skyway block
    for (const [z0, z1] of overCore ? roofRuns : [[-ZL - 4, ZL + 4]]) {
      P(B(L + 0.05, 0.5, z1 - z0), 0xeae8e2, (x + x1) / 2, (y0 + y1) / 2 + 0.25, (z0 + z1) / 2, 0, 0, rz);
      ceil.push({ geo: B(L + 0.05, 0.04, z1 - z0 - 0.3), color: 0xffffff, x: (x + x1) / 2, y: (y0 + y1) / 2 - 0.02, z: (z0 + z1) / 2, rz });
    }
  }
  box(0.5, 0.8, len + 8, 0xc9c6bf, X0 - 4, RH(X0 - 4) - 0.1, 0); for (const [z0, z1] of roofRuns) box(0.5, 0.8, z1 - z0, 0xc9c6bf, X1 + 4, RH(X1 + 4) - 0.1, (z0 + z1) / 2);
  for (const fx of [0.3, 0.7]) { const x = X0 + W * fx; lights.push({ geo: B(0.45, 0.06, len - 10), color: 0xffffff, x, y: RH(x) - 0.04, z: 0 }); }
  // columns down the middle, clear of the lounges' walkway
  for (let z = -ZL + 18; z < ZL; z += 24) {
    if (z > coreZ[0] - 4 && z < coreZ[1] + 4) continue;
    P(CYL(0.36, 0.42, RH(X0 + 14) - FLOOR, 16), WHITE, X0 + 14, (RH(X0 + 14) + FLOOR) / 2, z); block(X0 + 14, z, 0.5, 0.5, FLOOR + 8);
  }

  // ---- glass walls ----
  const pane = (x, z0, z1, y0, y1) => glass.push({ geo: B(0.05, y1 - y0, z1 - z0), color: 0xffffff, x, y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
  const facade = (x, openings, side) => {
    let z = -ZL; const cuts = [...openings].sort((a, b) => a[0] - b[0]);
    for (const [c0, c1, ch] of [...cuts, [ZL, ZL, 0]]) {
      if (c0 > z) { pane(x, z, c0, FLOOR, RH(x) - 0.1); block(x, (z + c0) / 2, 0.35, (c0 - z) / 2, RH(x)); }
      if (ch > 0) { pane(x, c0, c1, FLOOR + ch, RH(x) - 0.1); box(0.22, 0.18, c1 - c0, DSTEEL, x, FLOOR + ch, (c0 + c1) / 2); }   // ch < 0: no wall at all there
      z = Math.max(z, c1);
    }
    for (let zz = -ZL; zz <= ZL + 0.01; zz += 3) box(0.14, RH(x) - FLOOR, 0.1, DSTEEL, x + side * 0.03, (RH(x) + FLOOR) / 2, zz);
    for (const y of [FLOOR + 3.3, FLOOR + 6.6]) box(0.14, 0.08, len, DSTEEL, x + side * 0.03, y, 0);
    box(0.3, 0.5, len, DSTEEL, x, FLOOR + 0.25, 0);
  };
  const doorOf = (g) => g.z - 8;
  facade(X0, gates.map((g) => [doorOf(g) - 1.6, doorOf(g) + 1.6, 2.9]), -1);
  // the back wall: glass, except where the Skyway block stands (it has its own walls there)
  facade(X1, [[coreZ[0], coreZ[1], -1]], 1);
  for (const zs of [-1, 1]) {
    box(W, 3.6, 0.4, 0xbdb7ac, mid, FLOOR + 1.8, zs * ZL);
    glass.push({ geo: B(W, 5, 0.05), color: 0xffffff, x: mid, y: FLOOR + 6.1, z: zs * ZL });
    block(mid, zs * ZL, W / 2, 0.4, FLOOR + 10);
    sign(group, name, '#1d2738', '#ffffff', 9, 1.3, mid, FLOOR + 2.2, zs * (ZL + 0.22), zs > 0 ? 0 : Math.PI, { lit: true, sub: o.city || '' });
  }

  // ---- gate lounges: rows of seats facing the windows, the gate desk, the signs ----
  gates.forEach((g, gi) => {
    const gz = g.z, dz = doorOf(g), half = g.wide ? 18 : 13;
    for (const [z0, z1] of [[gz - half, dz - 2.6], [dz + 2.6 + 7.4, gz + half]]) {
      if (z1 - z0 < 2) continue;
      for (let r = 0; r < 2; r++) {
        const x = X0 + 5 + r * 3.0, n = Math.floor((z1 - z0) / 0.62);
        box(0.08, 0.06, z1 - z0, DSTEEL, x + 0.1, FLOOR + 0.25, (z0 + z1) / 2);
        for (const zz of [z0 + 0.4, z1 - 0.4]) box(0.5, 0.25, 0.08, DSTEEL, x + 0.1, FLOOR + 0.13, zz);
        for (let k = 0; k < n; k++) {
          const z = z0 + 0.31 + k * 0.62, c = k % 7 === 3 ? SEAT2 : SEAT;
          box(0.55, 0.08, 0.5, c, x, FLOOR + 0.46, z); box(0.08, 0.5, 0.5, c, x + 0.27, FLOOR + 0.74, z);
          box(0.5, 0.05, 0.04, DSTEEL, x, FLOOR + 0.62, z + 0.29);
        }
        block(x + 0.05, (z0 + z1) / 2, 0.35, (z1 - z0) / 2, FLOOR + 1.0);
      }
    }
    box(1.2, 1.05, 3.2, 0xe8e6e1, X0 + 3.2, FLOOR + 0.53, dz + 4.2); box(1.25, 0.05, 3.25, 0x2b2f36, X0 + 3.2, FLOOR + 1.08, dz + 4.2);
    box(0.1, 2.6, 0.1, DSTEEL, X0 + 3.2, FLOOR + 2.4, dz + 5.6); box(0.08, 1.2, 2.0, 0x10161c, X0 + 3.25, FLOOR + 3.9, dz + 5.6);
    sign(group, 'GATE ' + g.label, '#10161c', '#ffd23b', 1.9, 0.9, X0 + 3.31, FLOOR + 4.05, dz + 5.6, Math.PI / 2, { lit: true });
    sign(group, 'GATE ' + g.label, '#f2c12e', '#1d2738', 3.0, 0.9, X0 + 0.25, FLOOR + 3.5, dz, Math.PI / 2, { lit: true });
    block(X0 + 3.2, dz + 4.2, 0.6, 1.6, FLOOR + 1.1);
    spots.gateDoors.push({ x: X0 + 1.6, z: dz, label: g.label });
    sign(group, g.label, '#f2c12e', '#1d2738', 1.9, 1.5, X0 + 11, FLOOR + 6.2, gz, Math.PI / 2, { lit: true, px: 256 });
    sign(group, g.label, '#f2c12e', '#1d2738', 1.9, 1.5, X0 + 11, FLOOR + 6.2, gz, -Math.PI / 2, { lit: true, px: 256 });
    box(0.06, 1.6, 0.06, DSTEEL, X0 + 11, FLOOR + 7.8, gz);
    box(1.3, 0.65, 1.3, 0x8a8f96, X0 + 12.6, FLOOR + 0.33, gz - half - 2.5); P(new THREE.IcosahedronGeometry(0.85, 1), 0x3f7d3a, X0 + 12.6, FLOOR + 1.4, gz - half - 2.5);
    block(X0 + 12.6, gz - half - 2.5, 0.7, 0.7, FLOOR + 2);
  });

  // ---- jet bridges on the gate face (the same bridge as the main terminal's) ----
  const bridges = [];
  for (const g of gates) {
    const gz = g.z, dz = doorOf(g), rx = X0 - 14, cabX = X0 - 31.5, cabZ = gz - 4.0, yIn = FLOOR, yRot = 1.6, yCab = 3.0;
    between(parts, [X0, yIn + 1.6, dz], [rx + 2, yRot + 1.6, dz], 3.0, 3.0, 0xd8dbe0);
    between(dark, [X0 - 0.5, yIn + 1.6, dz], [rx + 2.2, yRot + 1.6, dz], 2.2, 2.4, 0xffffff);
    P(CYL(2.3, 2.3, 3.2, 20), 0xc9cdd2, rx, yRot + 1.6, dz);
    P(CYL(0.45, 0.6, yRot, 12), 0x8a8f96, rx, yRot / 2, dz);
    between(parts, [rx - 1.6, yRot + 1.6, dz + 0.4], [cabX + 2.4, yCab + 1.6, cabZ - 0.6], 3.2, 3.2, 0xdfe2e6);
    between(parts, [rx - 8, yRot + 1.75, dz + 1.4], [cabX + 1.2, yCab + 1.55, cabZ - 0.2], 3.0, 2.9, 0xc9cdd2);
    box(3.4, 3.0, 2.8, 0xb9bec5, cabX, yCab + 1.6, cabZ); box(3.0, 2.6, 0.6, 0x2b2f36, cabX, yCab + 1.6, cabZ + 1.5);
    const legX = cabX + 4.5, legZ = cabZ - 1.0;
    for (const s of [-1, 1]) box(0.35, yCab + 0.2, 0.35, 0x8a8f96, legX, (yCab + 0.2) / 2, legZ + s * 1.0);
    box(0.6, 0.5, 2.6, 0xf2c12e, legX, 0.55, legZ); for (const s of [-1, 1]) P(CYL(0.42, 0.42, 0.35, 14), BLACK, legX, 0.42, legZ + s * 1.1, 0, 0, Math.PI / 2);
    sign(group, 'GATE ' + g.label, '#f2c12e', '#1d2738', 2.2, 0.7, rx + 7, yRot + 3.5, dz - 1.52, Math.PI, {});
    for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6; walkables.push({ x: X0 - (X0 - rx - 2) * t, z: dz, hw: (X0 - rx - 2) / 12 + 0.05, hl: 1.2, top: yIn + (yRot - 0.0) * t }); }
    for (const s of [-1, 1]) block(X0 - (X0 - rx) / 2, dz + s * 1.5, (X0 - rx) / 2, 0.15, yRot + 3.5);
    bridges.push({ gz, cab: { x: cabX, z: cabZ } });
    const bx = X0 - 20, bz = gz + 9;                                         // a tug and a cart of bags
    box(1.4, 1.0, 2.4, 0xf2c12e, bx, 0.6, bz); box(1.2, 0.6, 1.0, 0x2b2f36, bx, 1.3, bz - 0.4);
    box(1.5, 0.15, 2.8, DSTEEL, bx, 0.6, bz + 3.4); box(1.5, 1.2, 0.08, 0x8a8f96, bx, 1.2, bz + 3.4 - 1.36);
    for (let n = 0; n < 4; n++) box(0.55, 0.4, 0.75, [0xc0392b, 0x2e6da4, 0x46603a, 0x6b4f2a][n % 4], bx - 0.35 + (n % 2) * 0.7, 0.9 + Math.floor(n / 2) * 0.42, bz + 3.4);
  }

  // ---- along the back: bays for shops (the shop fronts are added by whoever fills them), benches between ----
  const shopBays = [];
  for (let z = -ZL + 14; z < ZL - 14; z += 20) {
    if (z + 16 > coreZ[0] - 2 && z < coreZ[1] + 2) continue;
    shopBays.push({ z0: z, z1: z + 16, x0: X1 - 3.6, x1: X1 - 0.3 });
  }
  // a store in each bay while there are stores to place (o.stores), nearest the Skyway first; planters in the rest
  const stores = [];
  const byNear = shopBays.map((bay, i) => ({ bay, i, d: Math.abs((bay.z0 + bay.z1) / 2) })).sort((p, q) => p.d - q.d || p.i - q.i);
  const taken = new Set();
  // the train shop, the aeroplane shop and the RC shop each get the bay beside them for their model layout or track (storeextras.js)
  const extras = [], host = { group, P, box, block, lights, ceil, glass };
  const extraFor = (def) => (def.trains ? buildTrainLayout : /^planes/.test(def.id) ? buildPlaneLayout : def.id === 'rc' ? buildRcTrack : null);
  (o.stores || []).forEach((def) => {
    const slot = byNear.find((s) => !taken.has(s.i)); if (!slot) return;
    taken.add(slot.i);
    stores.push(buildStore(def, { x0: X1 - 5.4, x1: X1, z0: slot.bay.z0, z1: slot.bay.z1 }, host));
    const fn = extraFor(def); if (!fn) return;
    const zc = (slot.bay.z0 + slot.bay.z1) / 2;
    const nb = shopBays.map((bay, i) => ({ bay, i })).filter((p) => !taken.has(p.i)).sort((p, q) => Math.abs((p.bay.z0 + p.bay.z1) / 2 - zc) - Math.abs((q.bay.z0 + q.bay.z1) / 2 - zc))[0];
    if (!nb) return;
    taken.add(nb.i);
    extras.push(fn({ x0: X1 - 5.4, x1: X1, z0: nb.bay.z0, z1: nb.bay.z1 }, host));
  });
  for (const [bi, bay] of shopBays.entries()) {                              // (no shop here: a planter wall and a bench)
    if (taken.has(bi)) continue;
    const zc = (bay.z0 + bay.z1) / 2;
    box(1.0, 0.7, 10, 0x8a8f96, X1 - 1.4, FLOOR + 0.35, zc); block(X1 - 1.4, zc, 0.6, 5.1, FLOOR + 1.6);
    for (let k = -2; k <= 2; k++) P(new THREE.IcosahedronGeometry(0.7 + rng() * 0.2, 1), 0x3f7d3a, X1 - 1.4, FLOOR + 1.25, zc + k * 2.1);
    box(0.5, 0.08, 6, 0xb8875a, X1 - 3.0, FLOOR + 0.46, zc); for (const s of [-1, 1]) box(0.4, 0.45, 0.1, DSTEEL, X1 - 3.0, FLOOR + 0.23, zc + s * 2.6);
    block(X1 - 3.0, zc, 0.3, 3.0, FLOOR + 0.9);
  }
  // direction signs hung down the walkway
  for (const z of [-ZL * 0.62, ZL * 0.62]) {
    box(0.06, 2.2, 0.06, DSTEEL, X1 - 6.2, RH(X1 - 6.2) - 1.2, z);
    const lo = gates.filter((g) => g.z < 0).map((g) => g.label), hi = gates.filter((g) => g.z > 0).map((g) => g.label);
    const txt = `← ${lo[0]}–${lo[lo.length - 1]}    SKYWAY · MAIN TERMINAL    ${hi[0]}–${hi[hi.length - 1]} →`;
    sign(group, txt, '#1d2738', '#ffd23b', 9, 0.8, X1 - 6.2, FLOOR + 4.6, z, Math.PI / 2, { lit: true, px: 2048 });
    sign(group, txt.replace('←', '«').replace('→', '←').replace('«', '→').split('    ').reverse().join('    '), '#1d2738', '#ffd23b', 9, 0.8, X1 - 6.2, FLOOR + 4.6, z, -Math.PI / 2, { lit: true, px: 2048 });
  }

  // ---- merge ----
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; group.add(m);
  const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT); gm.renderOrder = 2; gm.userData.noAO = true; group.add(gm);
  group.add(new THREE.Mesh(mergeParts(lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  group.add(new THREE.Mesh(mergeParts(ceil), new THREE.MeshBasicMaterial({ color: 0xc9c7c0 })));
  if (dark.length) group.add(new THREE.Mesh(mergeParts(dark), new THREE.MeshBasicMaterial({ color: 0x2b2f36, side: THREE.BackSide })));

  // the people at the gates (terminalcrowd.js): they come and go with the hour, and with the aeroplanes
  const avoid = [];
  for (const [bi, bay] of shopBays.entries()) if (taken.has(bi)) avoid.push([X1 - 5.5, X1, bay.z0, bay.z1]);         // the open-fronted stores
  const crowd = buildConcourseCrowd({ parent: detail, floor: FLOOR, seed: (o.seed || 23) * 13 + 3, X0, X1, ZL, gates, blockers, avoid, gateBase: o.gateBase || 0 });
  // ctx: { viewer { x, z } in the airport's frame, clock, planes, hubId } (bigairports.js)
  function update(dt, near = true, ctx = null) { detail.visible = near; crowd.update(dt, near, ctx); for (const x of extras) x.update(dt, near, ctx && ctx.viewer); }
  return { group, blockers, walkables, spots, bridges, shopBays, stores, extras, update, crowd };
}
