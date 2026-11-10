// durango.js — Durango & Silverton: one mountain line, steam, diesel, and the night repair train.
import * as THREE from 'three';
import { DS_POINTS, DS_YARD_LOOP, DS_SHED_A, DS_SHED_B } from './route.js';
import { OpenTrack, TrackTable, buildTrackMeshes } from './track.js';
import { Train } from './train.js';
import { heightAt, addBlocker, resolveBlockers } from './world.js';

const CRUISE = 9;
const MAINT = 18;
const DWELL = 300;
const BUFFER = 300;

function sideOffset(ax, az, bx, bz, dist) {
  const dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1;
  return { x: (-dz / L) * dist, z: (dx / L) * dist };
}

export function buildDsTracks() {
  const table = new OpenTrack(DS_POINTS, 4096);
  const n = DS_POINTS.length;
  const a = DS_POINTS[n - 3], b = DS_POINTS[n - 2];
  const off = sideOffset(a[0], a[2], b[0], b[2], 9);
  const siding = new OpenTrack([
    [a[0] + off.x, a[1], a[2] + off.z],
    [b[0] + off.x, b[1], b[2] + off.z],
  ], 128, true);
  const tail = DS_POINTS[n - 1];
  const prev = DS_POINTS[n - 2];
  const dx = tail[0] - prev[0], dz = tail[2] - prev[2];
  const L = Math.hypot(dx, dz) || 1;
  const tx = dx / L, tz = dz / L;
  const wye = new OpenTrack([
    [tail[0], tail[1], tail[2]],
    [tail[0] + tx * 40 + (-tz) * 80, tail[1], tail[2] + tz * 40 + tx * 80],
    [prev[0] + (-tz) * 14, prev[1], prev[2] + tx * 14],
  ], 96, true);
  const loop = new TrackTable(DS_YARD_LOOP, 2048);
  const sheds = [
    new OpenTrack(DS_SHED_A, 256, true),
    new OpenTrack(DS_SHED_B, 256, true),
  ];
  return { table, siding, wye, loop, sheds };
}

function box(w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function falls(scene, x, z, h, big) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const cliff = box(big ? 16 : 7, h, 3, 0x6a6e72, 0, h / 2, -2);
  const water = box(big ? 4 : 1.6, h * 0.92, 0.4, 0xf4fbff, 0, h * 0.45, 0.2);
  water.material.emissive = new THREE.Color(0x9ecfff);
  water.material.emissiveIntensity = 0.35;
  const pool = box(big ? 14 : 6, 0.3, big ? 8 : 4, 0x7eb6d6, 0, 0.2, 3);
  g.add(cliff, water, pool);
  scene.add(g);
  return g;
}

function people(scene, x, z, yaw) {
  const y = heightAt(x, z);
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Group();
    p.add(box(0.45, 0.7, 0.3, i % 2 ? 0x2a4a7a : 0x8a3030, 0, 1.15, 0));
    p.add(box(0.32, 0.32, 0.32, 0xf0c49a, 0, 1.65, 0));
    p.position.set((i - 1.5) * 1.1, 0, 0);
    g.add(p);
  }
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  scene.add(g);
}

function trail(scene, pts) {
  const trees = [];
  const geo = new THREE.ConeGeometry(1.1, 4.2, 6);
  const mat = new THREE.MeshLambertMaterial({ color: 0x1d4a28 });
  const trunk = new THREE.CylinderGeometry(0.18, 0.22, 1.4, 5);
  const tmat = new THREE.MeshLambertMaterial({ color: 0x5a3a22 });
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q[0] - p[0], dz = q[1] - p[1];
    const L = Math.hypot(dx, dz) || 1;
    const px = -dz / L, pz = dx / L;
    const y = heightAt(p[0], p[1]);
    for (const s of [-1, 1]) {
      const tree = new THREE.Mesh(geo, mat);
      tree.position.set(p[0] + px * 1.7 * s, y + 2.4, p[1] + pz * 1.7 * s);
      scene.add(tree);
      const tr = new THREE.Mesh(trunk, tmat);
      tr.position.set(tree.position.x, y + 0.7, tree.position.z);
      scene.add(tr);
      addBlocker(tree.position.x, tree.position.z, 0, 0.7, 0.7, y + 4);
    }
    trees.push(p);
  }
  return pts;
}

function vehicleMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'atv') {
    g.add(box(1.15, 0.45, 1.9, 0xd2a31a, 0, 0.7, 0));
    g.add(box(0.7, 0.35, 0.5, 0x222, 0, 1.05, 0.3));
    g.add(box(0.35, 0.35, 0.2, 0x111, 0.62, 0.4, 0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, -0.62, 0.4, 0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, 0.62, 0.4, -0.7));
    g.add(box(0.35, 0.35, 0.2, 0x111, -0.62, 0.4, -0.7));
  } else if (kind === 'crane') {
    g.add(box(2.2, 0.8, 4.2, 0xf2c12e, 0, 0.9, 0));
    g.add(box(0.3, 3.2, 0.3, 0x333, 0, 2.6, -1.2));
    g.add(box(0.25, 0.25, 3.4, 0x555, 0, 4.1, 0.2));
  } else {
    g.add(box(2.4, 0.9, 3.4, 0xe07a12, 0, 0.9, 0));
    g.add(box(2.5, 0.7, 0.5, 0x333, 0, 0.7, 1.8));
  }
  return g;
}

function flatcar(load) {
  const group = new THREE.Group();
  group.add(box(2.6, 0.35, 11, 0x333, 0, 1.0, 0));
  if (load) {
    load.position.set(0, 1.5, 0);
    group.add(load);
  }
  return { group, wheels: [], length: 12, bogieSpacing: 8, topY: 2.2, load };
}

// 1880s Durango yard. Open ground, a loop to turn, and a fence.
// The sheds are the only part in the hill, and they are tunnels.
function yardFrame() {
  const p0 = DS_POINTS[0], p1 = DS_POINTS[1];
  const dx = p1[0] - p0[0], dz = p1[2] - p0[2];
  const L = Math.hypot(dx, dz) || 1;
  const fx = dx / L, fz = dz / L;
  const sx = -fz, sz = fx;
  const ox = -fx, oz = -fz;
  const rail = { x: -4281.4, z: -1055.2 };
  const y0 = heightAt(rail.x, rail.z);
  const at = (across, out) => ({
    x: rail.x + sx * across + ox * out,
    z: rail.z + sz * across + oz * out,
  });
  const yaw = Math.atan2(ox, oz);
  return { at, yaw, y0 };
}

function labelSign(text, w, h, bg) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg || '#6b2a22';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f4e7cf';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 108);
  ctx.fillStyle = '#f4e7cf';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: bg || 0x6b2a22 });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  return mesh;
}

function cozyYard(scene) {
  const { at, yaw, y0 } = yardFrame();

  function wood(w, h, d, color, across, out, y, extraYaw) {
    const p = at(across, out);
    const m = box(w, h, d, color, 0, 0, 0);
    const g = new THREE.Group();
    g.add(m);
    g.position.set(p.x, y0 + y, p.z);
    g.rotation.y = yaw + (extraYaw || 0);
    scene.add(g);
    return g;
  }
  function glow(w, h, d, color, across, out, y) {
    const p = at(across, out);
    const m = box(w, h, d, color, 0, 0, 0);
    m.material.emissive = new THREE.Color(color);
    m.material.emissiveIntensity = 0.45;
    const g = new THREE.Group();
    g.add(m);
    g.position.set(p.x, y0 + y, p.z);
    g.rotation.y = yaw;
    scene.add(g);
  }

  const WOOD = 0x8d5a3a, CREAM = 0xf4e7cf, ROOF = 0x7a3030, PORCH = 0x6b4630;
  const wallBlock = (across, out, halfAcross, halfOut) => {
    const p = at(across, out);
    addBlocker(p.x, p.z, yaw, halfAcross, halfOut, y0 + 4.4);
  };

  // platform beside the loop, on the open side of the rails
  wood(26, 0.28, 3.4, 0xc4a574, 0, 5.2, 0.2);
  // depot you walk through — door on the porch and door to the platform
  wood(6, 4.6, 0.35, WOOD, -5, 8.2, 2.4);
  wood(6, 4.6, 0.35, WOOD, 5, 8.2, 2.4);
  wallBlock(-5, 8.2, 3, 0.25);
  wallBlock(5, 8.2, 3, 0.25);
  wood(0.35, 4.6, 7, WOOD, -7.8, 11.6, 2.4);
  wood(0.35, 4.6, 7, WOOD, 7.8, 11.6, 2.4);
  wallBlock(-7.8, 11.6, 0.25, 3.5);
  wallBlock(7.8, 11.6, 0.25, 3.5);
  wood(6, 4.6, 0.35, WOOD, -5, 15.2, 2.4);
  wood(6, 4.6, 0.35, WOOD, 5, 15.2, 2.4);
  wallBlock(-5, 15.2, 3, 0.25);
  wallBlock(5, 15.2, 3, 0.25);
  wood(16.6, 0.35, 8.2, ROOF, 0, 11.6, 5.0);
  wood(10, 0.18, 2.4, PORCH, 0, 16.6, 3.2);
  glow(1.4, 1.5, 0.08, 0xffe1a8, -3.2, 15.4, 2.6);
  glow(1.4, 1.5, 0.08, 0xffe1a8, 3.2, 15.4, 2.6);
  glow(1.2, 1.3, 0.08, 0xffe1a8, -4, 8.4, 2.5);
  glow(1.2, 1.3, 0.08, 0xffe1a8, 4, 8.4, 2.5);
  wood(3.2, 0.12, 0.8, CREAM, 0, 17.2, 3.6);
  // benches and flowers on the porch
  wood(1.6, 0.4, 0.45, PORCH, -5.5, 16.4, 0.45);
  wood(1.6, 0.4, 0.45, PORCH, 5.5, 16.4, 0.45);
  wood(0.8, 0.35, 0.8, 0x2f6b3a, -6.4, 17.4, 0.25);
  wood(0.5, 0.35, 0.5, 0xc45a5a, -6.4, 17.4, 0.55);
  wood(0.8, 0.35, 0.8, 0x2f6b3a, 6.4, 17.4, 0.25);
  wood(0.5, 0.35, 0.5, 0xf2d06b, 6.4, 17.4, 0.55);

  // canopy, sign, and lamps so the depot reads like the real one
  wood(22, 0.16, 3.5, ROOF, 0, 5.5, 3.4);
  for (const a of [-10, -3.4, 3.4, 10]) wood(0.22, 3.15, 0.22, PORCH, a, 6.85, 1.55);
  wood(1.5, 1.1, 0.28, CREAM, 0, 7.85, 2.35);
  glow(1.15, 0.8, 0.08, 0xffe1a8, 0, 7.68, 2.4);
  const depotSign = labelSign('DURANGO', 6.4, 1.2, '#6b2a22');
  const signAt = at(0, 18.3);
  const signG = new THREE.Group();
  signG.add(depotSign);
  signG.position.set(signAt.x, y0 + 4.2, signAt.z);
  signG.rotation.y = yaw;
  scene.add(signG);
  wood(0.72, 0.72, 0.1, CREAM, 0, 15.05, 5.25);
  for (const a of [-12, 12]) {
    wood(0.16, 3.1, 0.16, 0x3a3a3e, a, 4.5, 1.55);
    glow(0.4, 0.18, 0.4, 0xffe1a8, a, 4.5, 3.2);
  }

  // museum — left of the depot
  wood(8, 3.6, 0.3, WOOD, -14, 10, 1.9);
  wallBlock(-14, 10, 4, 0.22);
  wood(0.3, 3.6, 6, WOOD, -18, 13, 1.9);
  wood(0.3, 3.6, 6, WOOD, -10.2, 13, 1.9);
  wallBlock(-18, 13, 0.22, 3);
  wallBlock(-10.2, 13, 0.22, 3);
  wood(3, 3.6, 0.3, WOOD, -16.4, 16, 1.9);
  wood(3, 3.6, 0.3, WOOD, -11.8, 16, 1.9);
  wallBlock(-16.4, 16, 1.5, 0.22);
  wallBlock(-11.8, 16, 1.5, 0.22);
  wood(8.4, 0.28, 6.6, 0x5c4030, -14, 13, 3.7);
  glow(1.1, 1.2, 0.08, 0xffe1a8, -15.2, 16.2, 2.1);
  glow(1.1, 1.2, 0.08, 0xffe1a8, -12.6, 16.2, 2.1);
  wood(1.4, 0.9, 0.5, 0xdfd2b2, -14, 12.2, 0.7);
  wood(0.7, 0.5, 0.08, 0xf6c211, -14, 12.5, 1.15);

  // car shop — right of the depot. Quiet 1880s work, not a factory.
  wood(8, 3.4, 0.3, 0x6e4a32, 14, 10, 1.8);
  wallBlock(14, 10, 4, 0.22);
  wood(0.3, 3.4, 6, 0x6e4a32, 10.2, 13, 1.8);
  wood(0.3, 3.4, 6, 0x6e4a32, 17.8, 13, 1.8);
  wallBlock(10.2, 13, 0.22, 3);
  wallBlock(17.8, 13, 0.22, 3);
  wood(3, 3.4, 0.3, 0x6e4a32, 12, 16, 1.8);
  wood(3, 3.4, 0.3, 0x6e4a32, 16.2, 16, 1.8);
  wallBlock(12, 16, 1.5, 0.22);
  wallBlock(16.2, 16, 1.5, 0.22);
  wood(8.4, 0.28, 6.6, 0x4a3428, 14, 13, 3.5);
  glow(0.35, 0.7, 0.35, 0xffc56b, 14, 12.4, 1.5);
  wood(2.2, 0.7, 0.7, PORCH, 14, 11.4, 0.7);
  wood(0.9, 0.9, 0.15, 0x222, 15.4, 11.6, 0.9);

  // old cars in the grass, inside the fence, off the live loop
  const carSpot = [
    { a: -16, o: 20.2, yaw: 0.15, kind: 'coach' },
    { a: 16, o: 20.2, yaw: -0.2, kind: 'box' },
    { a: 20, o: 12, yaw: 0.05, kind: 'caboose' },
  ];
  for (const c of carSpot) {
    const p = at(c.a, c.o);
    const g = new THREE.Group();
    const body = c.kind === 'caboose' ? 0x8a3030 : (c.kind === 'box' ? 0x6b4a32 : 0xc4a574);
    g.add(box(2.4, 2.1, 7.2, body, 0, 1.5, 0));
    g.add(box(2.5, 0.2, 7.6, ROOF, 0, 2.6, 0));
    if (c.kind === 'caboose') g.add(box(1.2, 0.7, 1.2, 0x5a2020, 0, 3.1, 0));
    g.add(box(0.3, 0.3, 0.2, 0x222, 1.05, 0.35, 2.4));
    g.add(box(0.3, 0.3, 0.2, 0x222, -1.05, 0.35, 2.4));
    g.add(box(0.3, 0.3, 0.2, 0x222, 1.05, 0.35, -2.4));
    g.add(box(0.3, 0.3, 0.2, 0x222, -1.05, 0.35, -2.4));
    g.position.set(p.x, y0, p.z);
    g.rotation.y = yaw + c.yaw;
    scene.add(g);
  }

  people(scene, at(0, 5.2).x, at(0, 5.2).z, yaw);

  // picket fence on the open side. The loop stays outside it.
  // Doors: the station front, and a gate beside it.
  function fenceRun(across0, out0, across1, out1, gapA, gapB) {
    const a = at(across0, out0), b = at(across1, out1);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const yawW = Math.atan2(b.x - a.x, b.z - a.z);
    const panels = [];
    if (gapA == null) panels.push([0, len]);
    else {
      if (gapA > 0.4) panels.push([0, gapA]);
      if (len - gapB > 0.4) panels.push([gapB, len]);
    }
    for (const [s0, s1] of panels) {
      const mid = (s0 + s1) / 2;
      const cx = a.x + (b.x - a.x) * (mid / len);
      const cz = a.z + (b.z - a.z) * (mid / len);
      const half = (s1 - s0) / 2;
      const railM = box(0.12, 0.9, s1 - s0, CREAM, 0, 0, 0);
      const g = new THREE.Group();
      g.add(railM);
      g.position.set(cx, y0 + 0.7, cz);
      g.rotation.y = yawW;
      scene.add(g);
      addBlocker(cx, cz, yawW, 0.35, half, y0 + 1.6);
    }
  }
  // front, with the station door and a gate beside it
  fenceRun(-24, 26, -2.2, 26);
  fenceRun(2.2, 26, 7.2, 26);
  fenceRun(10.2, 26, 24, 26);
  // track side, clear of the rails. The nearest rail is 2.8 m away.
  fenceRun(-24, 2.8, 24, 2.8);
  fenceRun(-24, 2.8, -24, 26);
  fenceRun(24, 2.8, 24, 26);

  const museum = at(-14, 13);
  const shop = at(14, 13);
  return { museum, shop };
}

// Main Avenue, just outside the station gate. The bus loops the city.
function buildDurangoTown(scene, frame, ctx) {
  const { at, yaw } = frame;
  const { player, setMode, toast } = ctx;
  const BRICKS = [0x8d4536, 0xa86a45, 0x6d5344, 0x7e3b3b, 0x5e6a72, 0xc4a882];

  function put(w, h, d, color, across, out, lift) {
    const p = at(across, out);
    const y = heightAt(p.x, p.z);
    const g = new THREE.Group();
    g.add(box(w, h, d, color, 0, h / 2 + (lift || 0), 0));
    g.position.set(p.x, y, p.z);
    g.rotation.y = yaw;
    scene.add(g);
    return { g, p, y };
  }
  function slab(w, d, color, across, out, thick) {
    const p = at(across, out);
    const y = heightAt(p.x, p.z);
    const m = box(w, thick || 0.12, d, color, 0, 0, 0);
    const g = new THREE.Group();
    g.add(m);
    g.position.set(p.x, y + 0.07, p.z);
    g.rotation.y = yaw;
    scene.add(g);
  }
  function block(across, out, w, d, h) {
    const p = at(across, out);
    addBlocker(p.x, p.z, yaw, w / 2, d / 2, heightAt(p.x, p.z) + h);
  }

  // streets
  slab(8.6, 152, 0x5c5854, 0, 112);          // Main Avenue
  slab(6.6, 148, 0x5c5854, 24, 114);         // side street
  slab(28, 8, 0x5c5854, 12, 186);            // turn by the hotel
  slab(28, 12, 0x5c5854, 12, 42);            // turn by the station
  slab(2.4, 152, 0xd9d0c2, -7.5, 112);       // sidewalks
  slab(2.4, 152, 0xd9d0c2, 7.5, 112);
  slab(3.2, 10, 0xd9d0c2, 0, 34);            // walk out of the station

  const shopOuts = [70, 86, 102, 118, 134, 150, 166];
  const names = ['GENERAL STORE', 'CAFE', 'BOOKS', 'BAKERY', 'DRY GOODS', 'MARKET', 'POST'];
  shopOuts.forEach((out, i) => {
    for (const side of [-1, 1]) {
      const across = side * 15;
      const color = BRICKS[(i + (side > 0 ? 2 : 0)) % BRICKS.length];
      const h = 6.2 + (i % 3) * 0.45;
      const b = put(7.2, h, 12.4, color, across, out, 0);
      b.g.add(box(7.6, 0.35, 12.8, 0x4a3428, 0, h + 0.15, 0));
      const face = -side;
      for (const z of [-3.2, 3.2]) {
        const shopWin = box(0.1, 1.7, 2.4, 0xf6e7b8, face * 3.65, 1.55, z);
        shopWin.material.emissive = new THREE.Color(0xffe1a8);
        shopWin.material.emissiveIntensity = 0.28;
        b.g.add(shopWin);
        const up = box(0.1, 1.15, 1.5, 0xd7ecf7, face * 3.65, h - 1.35, z);
        up.material.emissive = new THREE.Color(0xffe1a8);
        up.material.emissiveIntensity = 0.18;
        b.g.add(up);
      }
      if (i % 2 === 0) {
        const sign = labelSign(names[i], 3.4, 0.62, '#5c3a28');
        sign.position.set(face * 3.75, h * 0.62, 0);
        sign.rotation.y = face > 0 ? Math.PI / 2 : -Math.PI / 2;
        b.g.add(sign);
      }
      block(across, out, 7.2, 12.4, h);
    }
  });

  // hotel at the end of Main, like the big brick hotels downtown
  {
    const h = 11;
    const b = put(16, h, 12, 0x7a3030, 0, 200, 0);
    b.g.add(box(16.4, 0.4, 12.4, 0x4a2424, 0, h + 0.15, 0));
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.25, 14, 8),
      new THREE.MeshLambertMaterial({ color: 0x6a2828 }),
    );
    tower.position.set(-6, 7, 3);
    tower.castShadow = true;
    b.g.add(tower);
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(2.5, 2.2, 8),
      new THREE.MeshLambertMaterial({ color: 0x3e3a38 }),
    );
    cap.position.set(-6, 15, 3);
    b.g.add(cap);
    for (const x of [-4.2, 0, 4.2]) {
      const win = box(1.5, 1.45, 0.1, 0xffe1a8, x, 2.3, 6.08);
      win.material.emissive = new THREE.Color(0xffe1a8);
      win.material.emissiveIntensity = 0.3;
      b.g.add(win);
      const up = box(1.3, 1.2, 0.1, 0xffe1a8, x, 6.4, 6.08);
      up.material.emissive = new THREE.Color(0xffe1a8);
      up.material.emissiveIntensity = 0.22;
      b.g.add(up);
    }
    const sign = labelSign('HOTEL', 4.2, 0.8, '#6b2a22');
    sign.position.set(0, 8.2, 6.15);
    b.g.add(sign);
    block(0, 200, 16, 12, h);
  }

  // houses on the back streets
  for (const out of [62, 90, 118, 146, 168]) {
    const h = 3.5;
    const b = put(6.2, h, 6.4, out % 3 ? 0xd8c9a8 : 0xc4b49a, -30, out, 0);
    b.g.add(box(6.8, 0.28, 7, 0x6e3a32, 0, h + 0.3, 0));
    b.g.add(box(1.1, 1.8, 0.12, 0x5b4632, 0, 0.9, 3.25));
    block(-30, out, 6.2, 6.4, h);
  }
  for (const out of [64, 98, 174]) {
    const h = 3.4;
    const b = put(6, h, 6.2, 0xb7c4a4, 40, out, 0);
    b.g.add(box(6.5, 0.28, 6.8, 0x5c4030, 0, h + 0.25, 0));
    block(40, out, 6, 6.2, h);
  }

  // park and a bit of the river
  slab(14, 20, 0x3e7a45, 36, 140, 0.08);
  slab(6, 140, 0x3d7ea8, -43, 120, 0.2);
  slab(8, 3.4, 0x8d6a45, -43, 108, 0.35);
  for (const [a, o] of [[32, 134], [40, 146], [34, 150], [39, 132]]) {
    const p = at(a, o);
    const y = heightAt(p.x, p.z);
    const tree = new THREE.Mesh(
      new THREE.ConeGeometry(1.3, 4.4, 6),
      new THREE.MeshLambertMaterial({ color: 0x1d4a28 }),
    );
    tree.position.set(p.x, y + 2.6, p.z);
    scene.add(tree);
    addBlocker(p.x, p.z, 0, 0.6, 0.6, y + 3);
  }
  const parkSign = labelSign('ANIMAS PARK', 3.6, 0.7, '#2f5a34');
  const pp = at(31, 140);
  const pg = new THREE.Group();
  pg.add(parkSign);
  pg.position.set(pp.x, heightAt(pp.x, pp.z) + 2.2, pp.z);
  pg.rotation.y = yaw + Math.PI / 2;
  scene.add(pg);

  for (const out of [50, 86, 122, 158]) {
    for (const a of [-6.2, 6.2]) {
      put(0.16, 3.2, 0.16, 0x3a3a3e, a, out, 0);
      const p = at(a, out);
      const lamp = box(0.42, 0.16, 0.42, 0xffe1a8, 0, 0, 0);
      lamp.material.emissive = new THREE.Color(0xffe1a8);
      lamp.material.emissiveIntensity = 0.55;
      const g = new THREE.Group();
      g.add(lamp);
      g.position.set(p.x, heightAt(p.x, p.z) + 3.25, p.z);
      scene.add(g);
    }
  }

  people(scene, at(-6, 48).x, at(-6, 48).z, yaw);
  people(scene, at(6, 100).x, at(6, 100).z, yaw);
  people(scene, at(-6, 170).x, at(-6, 170).z, yaw + 0.4);

  const LOOP = [
    [0, 40], [0, 78], [0, 116], [0, 156], [0, 178],
    [10, 186], [24, 178], [24, 140], [24, 96], [24, 56], [12, 42], [0, 40],
  ];
  const world = LOOP.map(([a, o]) => at(a, o));
  const cum = [0];
  for (let i = 1; i < world.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(world[i].x - world[i - 1].x, world[i].z - world[i - 1].z));
  }
  const total = cum[cum.length - 1] || 1;
  const stops = [
    { name: 'the station', s: cum[0] },
    { name: 'Main Avenue', s: cum[2] },
    { name: 'the hotel', s: cum[4] },
    { name: 'the park', s: cum[7] },
  ];
  for (const st of stops) {
    const i = LOOP.findIndex((_, n) => cum[n] === st.s);
    const side = st.name === 'the park' ? 5.2 : 6.6;
    const signAcross = LOOP[i][0] + (st.name === 'Main Avenue' ? -side : side);
    put(0.12, 2.2, 0.12, 0x333333, signAcross, LOOP[i][1], 0);
    const sp = at(signAcross, LOOP[i][1]);
    const sg = new THREE.Group();
    const sign = labelSign('BUS', 1.3, 0.45, '#8e2424');
    sg.add(sign);
    sg.position.set(sp.x, heightAt(sp.x, sp.z) + 2.15, sp.z);
    sg.rotation.y = yaw;
    scene.add(sg);
  }

  const bus = new THREE.Group();
  bus.add(box(2.35, 1.45, 6.6, 0xf3ead2, 0, 1.55, 0));
  bus.add(box(2.42, 0.28, 6.65, 0x8e2424, 0, 1.32, 0));
  bus.add(box(2.2, 0.14, 6.3, 0xf7f1e4, 0, 2.32, 0));
  for (const z of [-1.8, 0.1, 1.8]) {
    for (const x of [-1.2, 1.2]) {
      const w = box(0.08, 0.55, 1.05, 0xc5e4f5, x, 1.85, z);
      w.material.emissive = new THREE.Color(0x9fd4ee);
      w.material.emissiveIntensity = 0.22;
      bus.add(w);
    }
  }
  const cab = box(1.9, 0.7, 0.08, 0xc5e4f5, 0, 1.85, 3.28);
  cab.material.emissive = new THREE.Color(0x9fd4ee);
  cab.material.emissiveIntensity = 0.2;
  bus.add(cab);
  for (const z of [-2.15, 2.15]) {
    for (const x of [-1.05, 1.05]) bus.add(box(0.42, 0.42, 0.26, 0x222222, x, 0.36, z));
  }
  scene.add(bus);

  let dist = 0;
  let pause = 6;
  let armed = false;
  let holdName = 'the station';
  let riding = false;

  function gap(a, b) {
    const d = Math.abs(a - b) % total;
    return Math.min(d, total - d);
  }
  function nearestStop(s) {
    let best = stops[0], bd = Infinity;
    for (const st of stops) {
      const d = gap(s, st.s);
      if (d < bd) { bd = d; best = st; }
    }
    return { stop: best, d: bd };
  }
  function place(s) {
    let d = ((s % total) + total) % total;
    let i = 0;
    while (i < world.length - 2 && d > cum[i + 1]) i++;
    const seg = cum[i + 1] - cum[i] || 1;
    const t = Math.min(1, (d - cum[i]) / seg);
    const a = world[i], b = world[i + 1];
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    bus.position.set(x, heightAt(x, z), z);
    bus.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }
  function board() {
    bus.add(player.group);
    player.group.position.set(0.42, 1.05, -0.3);
    player.group.rotation.set(0, 0, 0);
    player.legL.rotation.x = -1.5;
    player.legR.rotation.x = -1.5;
    player.armL.rotation.x = -0.4;
    player.armR.rotation.x = -0.4;
    player.group.visible = true;
    riding = true;
    setMode('bus');
    toast('Durango bus. It goes through town and back to the station. Press E at a stop to hop off.');
  }
  function hop() {
    if (!riding) return;
    if (pause <= 0) {
      toast('Wait for a stop. The bus stops at the station, Main Avenue, the hotel, and the park.');
      return;
    }
    const side = new THREE.Vector3(5.2, 0, 0.4);
    bus.localToWorld(side);
    bus.remove(player.group);
    scene.add(player.group);
    player.legL.rotation.x = 0;
    player.legR.rotation.x = 0;
    player.armL.rotation.x = 0;
    player.armR.rotation.x = 0;
    player.spawn(side.x, side.z);
    riding = false;
    setMode('walk');
    toast(`Hopped off at ${holdName}.`);
  }
  place(0);
  const spawn = at(0, 36);

  return {
    spawn,
    update(dt) {
      if (pause > 0) {
        pause -= dt;
        place(dist);
        return;
      }
      dist = (dist + 6.5 * dt) % total;
      const near = nearestStop(dist);
      if (near.d < 2.4 && armed) {
        dist = near.stop.s;
        pause = 6;
        holdName = near.stop.name;
        armed = false;
      } else if (near.d > 14) armed = true;
      place(dist);
    },
    scan(x, z) {
      if (riding || pause <= 0) return null;
      const d = Math.hypot(bus.position.x - x, bus.position.z - z);
      if (d > 6.4) return null;
      return { d, label: 'Press E — ride the Durango bus', go: board };
    },
    hop,
    prompt() {
      if (pause > 0) return `Press E — hop off at ${holdName}`;
      return 'Riding the Durango bus. Hop off at the next stop.';
    },
  };
}

export function startDurango(ctx) {
  const { scene, tracks, trains, makeSteam, makeDiesel, toast, nightness, setMode, player } = ctx;
  const { table, siding, wye, loop, sheds } = tracks;
  scene.add(buildTrackMeshes(table, { closed: false }));
  scene.add(buildTrackMeshes(siding, { closed: false }));
  scene.add(buildTrackMeshes(wye, { closed: false }));
  scene.add(buildTrackMeshes(loop, { closed: true }));
  for (const shed of sheds) scene.add(buildTrackMeshes(shed, { closed: false }));
  const yard = cozyYard(scene);
  const town = buildDurangoTown(scene, yardFrame(), { player, setMode, toast });

  const sSilver = table.closestS(-13400, -4100);
  const sRock = table.closestS(-7300, -2350);
  const sCasc = table.closestS(-9700, -2300);
  const sNeed = table.closestS(-11800, -3200);
  const stops = [
    { name: 'Durango', s: 80 },
    { name: 'Rockwood', s: sRock },
    { name: 'Cascade', s: sCasc },
    { name: 'Needleton', s: sNeed },
    { name: 'Silverton', s: sSilver },
  ];

  falls(scene, -8100, -2520, 16, false);
  falls(scene, -9680, -2260, 34, true);
  falls(scene, -11120, -2900, 14, false);

  const pRock = new THREE.Vector3();
  const pNeed = new THREE.Vector3();
  table.posAt(sRock, pRock);
  table.posAt(sNeed, pNeed);
  people(scene, pRock.x + 8, pRock.z, 0.4);
  people(scene, pNeed.x + 8, pNeed.z, 1.2);
  const trailA = trailPath(pRock.x, pRock.z, 0.8);
  const trailB = trailPath(pNeed.x, pNeed.z, 2.1);
  const trails = [trail(scene, trailA), trail(scene, trailB)];

  function spawn(name, cars, track, s, def) {
    const train = new Train(name, track, cars, s, { maxSpeed: 16 });
    train.addToScene(scene);
    const entry = {
      train, controller: null, permanent: true,
      def: { id: def.id, name, desc: def.desc, color: def.color, cruise: CRUISE },
      dsAi: true,
    };
    trains.push(entry);
    return entry;
  }

  const sStation = loop.closestS(-4281.4, -1055.2);
  const steam = spawn('Durango & Silverton', makeSteam(), loop, sStation, {
    id: 'durango', desc: 'Steam to Silverton', color: '#2b2b2e',
  });
  const diesel = spawn('Rio Grande Diesel', makeDiesel(), siding, siding.L * 0.55, {
    id: 'dsdiesel', desc: 'Yellow and silver', color: '#f6c211',
  });
  const atv = vehicleMesh('atv');
  const crane = vehicleMesh('crane');
  const dozer = vehicleMesh('dozer');
  const maintCars = makeDiesel();
  const flats = [flatcar(atv), flatcar(crane), flatcar(dozer)];
  const maint = spawn('Durango Repair', [...maintCars, ...flats], sheds[0], 80, {
    id: 'dsmaint', desc: 'Clears the line at night', color: '#f2c12e',
  });
  spawn('Yard Steam', makeSteam(), sheds[1], 80, {
    id: 'dsyard1', desc: 'Waiting in the Durango yard', color: '#2b2b2e',
  });
  spawn('Yard Diesel', makeDiesel(), sheds[0], 130, {
    id: 'dsyard2', desc: 'Waiting in the Durango yard', color: '#f6c211',
  });

  const gear = [
    { id: 'atv', mesh: atv, home: flats[0], loose: false, yaw: 0 },
    { id: 'crane', mesh: crane, home: flats[1], loose: false, yaw: 0 },
    { id: 'dozer', mesh: dozer, home: flats[2], loose: false, yaw: 0 },
  ];

  let step = 0;
  let timer = 0;
  let hold = 0;
  let nextUp = 0;
  let nextDown = 0;
  let leftSilver = 0;
  let summonS = 0;
  let wantSummon = false;
  let driving = null;
  let trailToast = 0;
  const plan = [
    'maintClear', 'steamUp', 'steamDwell', 'steamWye', 'runDown',
    'dieselUp', 'maintClear', 'steamUp', 'steamDwell', 'steamWye', 'runDown',
    'rest',
  ];

  function put(entry, track, s, v) {
    entry.train.track = track;
    if (track.open) {
      entry.train.sFront = Math.max(entry.train.length + 8, Math.min(track.L - 12, s));
    } else {
      const len = track.L || 1;
      entry.train.sFront = ((s % len) + len) % len;
    }
    entry.train.v = v;
    entry.train.throttleNotch = 0;
    entry.train.place();
  }
  function leadsUp(train) {
    return train.cars.findIndex((c) => c.isLoco) === 0 && !train.flipped;
  }
  function turnAround(train) {
    train.cars.reverse();
    train.carOffsets = [];
    let off = 0;
    let total = 0;
    for (const c of train.cars) {
      train.carOffsets.push(off + c.length / 2);
      off += c.length + 1;
      total += c.length + 1;
    }
    train.length = total - 1;
    train.flipped = !train.flipped;
    if (!train._locoBound) {
      Object.defineProperty(train, 'loco', {
        configurable: true,
        get() { return this.cars.find((c) => c.isLoco) || this.cars[0]; },
      });
      train._locoBound = true;
    }
    train.place();
  }
  function face(entry, dir) {
    const up = leadsUp(entry.train);
    if (dir > 0 && !up) turnAround(entry.train);
    if (dir < 0 && up) turnAround(entry.train);
  }
  function move(entry, target, speed, dt) {
    const tr = entry.train;
    const d = target - tr.sFront;
    if (Math.abs(d) < 3) { tr.v = 0; tr.update(dt); return true; }
    const dir = Math.sign(d);
    face(entry, dir);
    let gap = 1e9;
    for (const e of trains) {
      if (e === entry || e.train.track !== tr.track) continue;
      const g = dir > 0 ? e.train.sRear - tr.sFront : tr.sRear - e.train.sFront;
      if (g > 0 && g < gap) gap = g;
    }
    if (gap < 48) { tr.v = 0; tr.update(dt); return false; }
    tr.throttleNotch = 0;
    tr.v = dir * Math.min(speed, Math.max(2, Math.abs(d) * 0.12));
    tr.update(dt);
    return false;
  }
  function moveLoop(entry, target, speed, dt) {
    const tr = entry.train;
    const len = tr.track.L;
    let d = target - tr.sFront;
    d = ((d % len) + len) % len;
    if (d < 4) { tr.v = 0; tr.update(dt); return true; }
    tr.throttleNotch = 0;
    tr.v = Math.min(speed, Math.max(2.2, d * 0.12));
    tr.update(dt);
    return false;
  }
  function rollToStation(entry, dt) {
    const tr = entry.train;
    if (tr.track !== loop) {
      tr.track = loop;
      tr.sFront = (sStation + 28) % loop.L;
      tr.v = 0;
      tr.throttleNotch = 0;
      tr.place();
      return false;
    }
    return moveLoop(entry, sStation, 7, dt);
  }
  function parkMaint() {
    put(maint, sheds[0], 80, 0);
  }
  function mainClear(except) {
    for (const e of [steam, diesel, maint]) {
      if (e === except) continue;
      if (e.train.track === table) return false;
    }
    return true;
  }
  function where(entry) {
    const tr = entry.train;
    if (tr.track === siding) return 'parked at Silverton';
    if (tr.track === loop) {
      return Math.abs(tr.v) < 0.4 ? 'at the Durango station' : 'turning on the yard loop';
    }
    if (tr.track === table) {
      if (Math.abs(tr.v) < 0.4) return 'stopped on the line';
      return tr.v >= 0 ? 'going up to Silverton' : 'coming down to Durango';
    }
    return 'in the Durango yard';
  }

  function tick(dt) {
    const phase = plan[step] || 'rest';
    const st = steam.train;
    const di = diesel.train;
    const mt = maint.train;
    if (phase === 'rest' && wantSummon) {
      // one extra clear after the day's trips, then sit again
      if (mt.track !== table) {
        if (!mainClear(maint)) return;
        put(maint, table, mt.length + 60, 0);
        return;
      }
      if (summonS > 80 && Math.abs(mt.sFront - summonS) > 30) {
        move(maint, summonS, MAINT, dt);
        return;
      }
      if (summonS > 80) {
        summonS = 0;
        toast('Repair train is here. Tree trimming, not for real. Press E to unload.');
      }
      if (!mt._back) {
        if (move(maint, sSilver - 40, MAINT, dt)) mt._back = true;
      } else if (move(maint, mt.length + 60, MAINT, dt)) {
        mt._back = false;
        wantSummon = false;
        parkMaint();
      }
      return;
    }
    if (phase === 'maintClear') {
      if (mt.track !== table) {
        if (!mainClear(maint)) return;
        put(maint, table, mt.length + 60, 0);
        return;
      }
      if (wantSummon && summonS > 80 && Math.abs(mt.sFront - summonS) > 30) {
        move(maint, summonS, MAINT, dt);
        return;
      }
      if (wantSummon && summonS > 80) {
        summonS = 0;
        wantSummon = false;
        toast('Repair train is here. Tree trimming, not for real. Press E to unload.');
      }
      if (!mt._back) {
        if (move(maint, sSilver - 40, MAINT, dt)) mt._back = true;
      } else if (move(maint, mt.length + 60, MAINT, dt)) {
        mt._back = false;
        parkMaint();
        step++;
      }
    } else if (phase === 'steamUp') {
      if (hold > 0) { st.v = 0; st.update(dt); hold -= dt; return; }
      if (!mainClear(steam)) return;
      if (st.track !== table) { put(steam, table, st.length + 80, 0); return; }
      const ups = [sRock, sCasc, sNeed, sSilver];
      const target = ups[Math.min(nextUp, ups.length - 1)];
      if (move(steam, target, CRUISE, dt)) {
        if (nextUp >= ups.length - 1) { nextUp = 0; step++; timer = DWELL; }
        else { nextUp++; hold = 25; }
      }
    } else if (phase === 'steamDwell') {
      st.v = 0; st.update(dt);
      timer -= dt;
      if (timer <= 0) step++;
    } else if (phase === 'steamWye') {
      if (st.sFront < table.L - 50) move(steam, table.L - 40, 5, dt);
      else {
        st.v = 0;
        face(steam, -1);
        leftSilver = 0;
        nextDown = 0;
        hold = 0;
        step++;
        toast('Steam is turned on the wye. It backs down to Durango.');
      }
    } else if (phase === 'runDown') {
      leftSilver += dt;
      if (hold > 0 && st.track === table) { st.v = 0; st.update(dt); hold -= dt; return; }
      const downs = [sNeed, sCasc, sRock];
      if (st.track === table) {
        const stop = downs[nextDown];
        if (stop && st.sFront > stop + 8) {
          if (move(steam, stop, CRUISE, dt)) { nextDown++; hold = 25; }
        } else if (move(steam, st.length + 70, CRUISE, dt)) st._toYard = true;
      } else if (st._toYard) {
        if (rollToStation(steam, dt)) st._toYard = false;
      }
      if (leftSilver >= BUFFER && di.track === siding) {
        put(diesel, table, Math.max(di.length + 40, sSilver - 25), 0);
        face(diesel, -1);
      }
      if (di.track === table) {
        if (move(diesel, di.length + 70, CRUISE, dt)) put(diesel, sheds[1], 130, 0);
      }
      if (st.track === loop && !st._toYard && di.track === sheds[1]) step++;
    } else if (phase === 'dieselUp') {
      if (!mainClear(diesel)) return;
      if (di.track !== table) { put(diesel, table, di.length + 70, 0); return; }
      if (move(diesel, sSilver - 16, CRUISE, dt)) {
        put(diesel, siding, siding.L * 0.55, 0);
        step++;
      }
    }
  }

  function onTrail(x, z, id) {
    for (const pts of trails) {
      for (const p of pts) {
        if (Math.hypot(p[0] - x, p[1] - z) < 3.2) return id === 'atv';
      }
    }
    return true;
  }

  return {
    table,
    stops,
    get driving() { return driving; },
    update(dt) { tick(dt); town.update(dt); },
    rows() {
      const phase = plan[step] || 'rest';
      const note = phase === 'rest'
        ? 'Both trains are done for today. Two trips each. Tap D to close.'
        : 'They take turns so they never meet head-on. Tap D to close.';
      return {
        phase,
        steam: where(steam),
        diesel: where(diesel),
        note,
      };
    },
    summon() {
      if (nightness() < 0.45) {
        toast('The repair train only comes at night. It is for tree trimming, not for real.');
        return;
      }
      const pos = new THREE.Vector3();
      player.worldPos(pos);
      summonS = table.closestS(pos.x, pos.z);
      wantSummon = true;
      const phase = plan[step] || 'rest';
      if (phase === 'rest') {
        toast('Repair train is coming. Tree trimming, not for real.');
      } else if (phase === 'maintClear') {
        toast('Repair train is already out. It will stop by you.');
      } else {
        toast('The line has a train on it. The repair train comes after the diesel and before the steam.');
      }
    },
    scan(x, z) {
      let best = null;
      const keep = (d, act) => {
        if (d == null || !act) return;
        if (!best || d < best.d) best = { d, label: act.label, go: act.go };
      };
      const bus = town.scan(x, z);
      if (bus) keep(bus.d, bus);
      if (Math.abs(maint.train.v) < 0.4) {
        const p = maint.train.loco.group.position;
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < 14) {
          keep(d, {
            label: 'Press E — unload the repair truck, crane, and bulldozer',
            go: () => {
              for (const g of gear) {
                if (g.loose) continue;
                g.home.group.remove(g.mesh);
                scene.add(g.mesh);
                const lp = maint.train.loco.group.position;
                g.mesh.position.set(lp.x + 8 + gear.indexOf(g) * 4, heightAt(lp.x, lp.z), lp.z + 6);
                g.loose = true;
              }
              toast('Unloaded. The 4-wheeler can use the hiking trails. The crane and bulldozer stay off them.');
            },
          });
        }
      }
      const atv = gear[0];
      if (atv.loose) {
        const d = Math.hypot(atv.mesh.position.x - x, atv.mesh.position.z - z);
        if (d < 4) {
          keep(d, {
            label: 'Press E — drive the repair truck',
            go: () => { driving = 'atv'; setMode('atv'); player.group.visible = false; },
          });
        }
      }
      const md = Math.hypot(yard.museum.x - x, yard.museum.z - z);
      if (md < 5) {
        keep(md, {
          label: 'Press E — look around the museum',
          go: () => toast('A quiet little museum. Wooden cars, old lamps, and the ride up to Silverton. The porch is a good place to wait.', 7000),
        });
      }
      const sd = Math.hypot(yard.shop.x - x, yard.shop.z - z);
      if (sd < 5) {
        keep(sd, {
          label: 'Press E — take the shop tour',
          go: () => toast('The car shop is slow work. They mend wheels and lamps by hand. Walk through, then go out by the station.', 7000),
        });
      }
      return best;
    },
    townSpawn() { return town.spawn; },
    hopBus() { town.hop(); },
    busPrompt() { return town.prompt(); },
    spots: yard,
    drive(dt, keys, camFwd) {
      const at = gear[0];
      if (!at.loose) { driving = null; return; }
      let turn = 0, gas = 0;
      if (keys.has('KeyA')) turn += 1;
      if (keys.has('KeyD')) turn -= 1;
      if (keys.has('KeyW')) gas += 1;
      if (keys.has('KeyS')) gas -= 1;
      at.yaw += turn * dt * 1.6;
      const sp = gas * 12 * dt;
      const nx = at.mesh.position.x + Math.sin(at.yaw) * sp;
      const nz = at.mesh.position.z + Math.cos(at.yaw) * sp;
      if (!onTrail(nx, nz, 'atv') && onTrail(at.mesh.position.x, at.mesh.position.z, 'atv')) {
        toast('Only the repair truck can use the trail.');
        return at.yaw;
      }
      at.mesh.position.x = nx;
      at.mesh.position.z = nz;
      at.mesh.position.y = heightAt(nx, nz);
      at.mesh.rotation.y = at.yaw;
      const pos = at.mesh.position;
      resolveBlockers(pos, 0.45);
      return at.yaw;
    },
    hopOff() {
      driving = null;
      const at = gear[0];
      player.group.visible = true;
      player.spawn(at.mesh.position.x + 2, at.mesh.position.z + 2);
      setMode('walk');
    },
    focus(out) {
      const at = gear[0];
      return out.set(at.mesh.position.x, at.mesh.position.y + 1.2, at.mesh.position.z);
    },
    blockIfNeeded(id, x, z, back) {
      if (!onTrail(x, z, id)) {
        back();
        const now = performance.now();
        if (now - trailToast > 4000) {
          trailToast = now;
          toast('That trail is for walking, or the Durango repair truck.');
        }
      }
    },
  };
}

function trailPath(x, z, seed) {
  const pts = [];
  let px = x + 10, pz = z + 6;
  let ang = seed;
  for (let i = 0; i < 70; i++) {
    ang += Math.sin(i * 0.35 + seed) * 0.35;
    px += Math.cos(ang) * 8;
    pz += Math.sin(ang) * 8;
    pts.push([px, pz]);
  }
  return pts;
}
