// durango.js — Durango & Silverton: one mountain line, steam, diesel, and the night repair train.
import * as THREE from 'three';
import { DS_POINTS } from './route.js';
import { buildTrackMeshes, RAIL_HALF } from './track.js';
import { Train } from './train.js';
import { createDsOps } from './dsops.js';
import { createSpeeders, TURNTABLE_R, STALL_FROM, STALL_TO } from './dsspeeders.js';
import { buildDsTowns } from './dstowns.js';
import * as K from './gfx/oldwest.js';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { makeWaterMaterial, riverFlowMaterial, addRiverFlow } from './gfx/water.js';
import { heightAt, meshHeightAt, addBlocker, addWalkable, resolveBlockers, addInterior, addTerrainHole, railsNear, BLOCKERS, wayDist, dsMeadow, dsWetAt } from './world.js';
import { buildDsWildlife } from './dswildlife.js';
import { buildDsViews } from './dsviews.js';
import { JACK_HOUSE } from './jackmansion.js';
import { buildDsMineRide } from './dsmine.js';
import { buildDsShops } from './dsshops.js';

const CRUISE = 11.5;

function sideOffset(ax, az, bx, bz, dist) {
  const dx = bx - ax, dz = bz - az;
  const L = Math.hypot(dx, dz) || 1;
  return { x: (-dz / L) * dist, z: (dx / L) * dist };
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

function treeSpotFree(x, z) {
  if (railsNear(x, z, 3.4).length) return false;
  for (const b of BLOCKERS) {
    const dx = x - b.cx, dz = z - b.cz;
    if (Math.abs(dx * b.cos - dz * b.sin) <= b.halfW + 1 && Math.abs(dx * b.sin + dz * b.cos) <= b.halfL + 1) return false;
  }
  return true;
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
      // (5 Dec 2026) a trail tree never stands on a track or inside a building: it steps further out, or is left out
      const off = [1.7, 3.6, 5.5].find((o) => treeSpotFree(p[0] + px * o * s, p[1] + pz * o * s));
      if (off === undefined) continue;
      const tree = new THREE.Mesh(geo, mat);
      tree.position.set(p[0] + px * off * s, y + 2.4, p[1] + pz * off * s);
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

// a place to build in: `out` is one way along the ground, `across` is at right angles to it
function frameAt(origin, ox, oz) {
  const sx = oz, sz = -ox;
  return {
    at: (across, out) => ({ x: origin.x + sx * across + ox * out, z: origin.z + sz * across + oz * out }),
    yaw: Math.atan2(ox, oz), y0: heightAt(origin.x, origin.z),
  };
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

// what: { depot: 'NAME' } builds a depot with its platform, canopy and fence; { yard: true } the museum,
// car shop and old cars that stand by the yard.
function cozyYard(scene, frame, what = { depot: 'DURANGO', yard: true }) {
  const { at, yaw, y0 } = frame;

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

  if (what.depot) {
  // platform beside the track, long enough for the whole train
  wood(76, 0.28, 3.4, 0xc4a574, 0, 4.4, 0.2);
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
  const depotSign = labelSign(what.depot, 6.4, 1.2, '#6b2a22');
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

  people(scene, at(0, 4.6).x, at(0, 4.6).z, yaw);
  }
  if (what.yard) {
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

  }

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
  if (what.depot) {
    // front, with the station door and a gate beside it; the track side is open so you can reach the train
    fenceRun(-24, 26, -2.2, 26);
    fenceRun(2.2, 26, 7.2, 26);
    fenceRun(10.2, 26, 24, 26);
    fenceRun(-24, 7.2, -24, 26);
    fenceRun(24, 7.2, 24, 26);
  }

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
  slab(12.8, 152, 0x8f7f69, 0, 112);         // Main Avenue: packed earth
  slab(6.6, 148, 0x8f7f69, 24, 114);         // side street
  slab(28, 8, 0x8f7f69, 12, 186);            // turn by the hotel
  slab(28, 12, 0x8f7f69, 12, 42);            // turn by the station
  slab(2.4, 152, 0xb5a488, -7.5, 112);       // plank sidewalks
  slab(2.4, 152, 0xb5a488, 7.5, 112);
  slab(3.2, 10, 0xb5a488, 0, 34);            // walk out of the station

  // ---- the buildings: brick blocks and false-front stores along Main Avenue, the big brick hotel at its end, houses
  // on the back streets. All from the old-west kit (gfx/oldwest.js), gathered into one Site. ----
  const TS = new K.Site();
  const TF = (across, out, face) => {                // a frame at a spot in the town, its front turned toward +across (1) or -across (-1), or up the avenue (0)
    const p = at(across, out);
    return K.Site.frame(p.x, heightAt(p.x, p.z) + 0.06, p.z, yaw + (face === 0 ? Math.PI : face > 0 ? Math.PI / 2 : -Math.PI / 2));
  };
  const footing = (F, w, d) => TS.box(F, 0, -0.75, 0, w + 0.14, 1.5, d + 0.14, 0xffffff, 0, 'stone');
  const names = [['GENERAL STORE', 'HARDWARE'], ['CAFE', 'DRUGS'], ['BOOKS', 'CLOTHING'], ['BAKERY', 'BANK'], ['DRY GOODS', 'NEWSPAPER'], ['MARKET', 'BARBER'], ['POST OFFICE', 'SALOON']];
  const bricks = [0xa4543e, 0x94503e, 0xad5e44, 0x8d4a3a, 0x9a4e3c, 0xa35540];
  [70, 86, 102, 118, 134, 150, 166].forEach((out, i) => {
    for (const side of [-1, 1]) {
      const w = 12.6, d = 9, k = i * 2 + (side > 0 ? 1 : 0);
      const F = TF(side * (11.2 + d / 2), out, -side);
      footing(F, w, d);
      if (k % 3 === 2) K.store(TS, F, { w, d, floors: 2, sign: names[i][side > 0 ? 1 : 0], pal: K.PALETTES[k % K.PALETTES.length], seed: 60 + k, balcony: k % 2 === 0, top: k % 4 === 2 ? 'step' : 'flat' });
      else K.brickBlock(TS, F, { w, d, floors: 2 + (k % 5 === 0 ? 1 : 0), sign: names[i][side > 0 ? 1 : 0], seed: 60 + k, pal: { body: bricks[k % bricks.length], trim: 0xddd3c0, accent: [0x2f3a33, 0x34404e, 0x4a2a22][k % 3] } });
    }
  });
  // the big hotel at the head of the avenue: red brick, white trim, three floors
  { const F = TF(0, 200 + 2, 0); footing(F, 18, 13); K.brickBlock(TS, F, { w: 18, d: 13, floors: 3, sign: 'HOTEL', shop: 'DINING ROOM · PARLOR', seed: 99, pal: { body: 0x9c3b30, trim: 0xf0ebe0, accent: 0x2f3a33 } }); }
  // houses on the back streets
  // (these stood at -30, with their porches on the rails, which run 25 m west of the avenue: now across the line from the town, facing it)
  [62, 90, 118, 146, 168].forEach((out, i) => { const F = TF(-41, out, 1); footing(F, 5.6, 7); K.cabin(TS, F, { w: 5.6, d: 7, kind: 'clap', pal: K.PALETTES[(i + 1) % K.PALETTES.length], seed: 70 + i, porch: true, h: 2.8 }); });
  [64, 98, 174].forEach((out, i) => { const F = TF(40, out, -1); footing(F, 5.4, 6.6); K.cabin(TS, F, { w: 5.4, d: 6.6, kind: i % 2 ? 'batten' : 'clap', pal: K.PALETTES[(i + 4) % K.PALETTES.length], seed: 80 + i, porch: i !== 1, h: 2.8 }); });
  // street lamps, hitching rails, a wagon or two
  for (const out of [50, 86, 122, 158]) for (const a of [-6.4, 6.4]) { const p = at(a, out); K.lampPost(TS, K.Site.frame(p.x, heightAt(p.x, p.z), p.z, 0), 0, 0); }
  for (const [a, o] of [[-9.4, 74], [9.4, 106], [-9.4, 138], [9.4, 162]]) { const p = at(a, o); K.hitchRail(TS, K.Site.frame(p.x, heightAt(p.x, p.z), p.z, yaw), 0, 0, 3.4); }
  for (const [a, o, kind] of [[2.6, 92, 'flat'], [-2.4, 148, 'ore']]) { const p = at(a, o); K.wagon(TS, K.Site.frame(p.x, heightAt(p.x, p.z), p.z, yaw), kind); }
  TS.build(scene, addBlocker, addWalkable);
  ctx.sites.push(TS);

  // park
  slab(14, 20, 0x3e7a45, 36, 140, 0.08);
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

  // people on the avenue (drawn with the rest of the railroad's people)
  for (const [a, o, turn, pose] of [[-7.6, 48, 1.5, 'stand'], [-7.2, 49.2, -1.2, 'talk'], [7.6, 100, -1.6, 'stand'], [7.4, 118, -1.5, 'hips'], [-7.5, 134, 1.6, 'stand'], [-7.7, 170, 1.4, 'stand'], [-7.1, 171, -1.8, 'talk'], [7.6, 152, -1.4, 'stand'], [1.5, 194, 3.1, 'stand']]) {
    const p = at(a, o);
    ctx.folk.push({ x: p.x, z: p.z, yaw: yaw + turn, pose });
  }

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

// The river beside the line (dsriver.js says where; world.js has cut its bed): the water itself, the pool and
// the lake, the great waterfall with its spray, the stream that feeds it, and boulders along the banks.
function buildDsRiverFx(scene, rv) {
  const water = makeWaterMaterial({ color: 0x2b6a70, opacity: 0.88, side: THREE.DoubleSide, scale: 2.4, strength: 0.85, flow: 2.6 });
  const ribbon = (pts, halfW, dy = 0) => {
    const n = pts.length, pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), idx = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let rx = b[2] - a[2], rz = -(b[0] - a[0]);
      const l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l;
      const p = pts[i], o = i * 6;
      pos[o] = p[0] - rx * halfW; pos[o + 1] = p[1] + dy; pos[o + 2] = p[2] - rz * halfW;
      pos[o + 3] = p[0] + rx * halfW; pos[o + 4] = p[1] + dy; pos[o + 5] = p[2] + rz * halfW;
      nor[o + 1] = nor[o + 4] = 1;
      if (i < n - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(addRiverFlow(g), riverFlowMaterial(water));   // ripples run downstream, faster where it is steep
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const disc = (p, r) => {
    const g = new THREE.CircleGeometry(r, 40);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, water);
    m.position.set(p.x, p.y, p.z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // the river is drawn in stretches, so only the ones near you are on screen
  for (let i = 0; i < rv.pts.length - 1; i += 60) ribbon(rv.pts.slice(i, i + 61), rv.halfW + 0.8);
  disc(rv.pool, rv.pool.r + 2.5);
  disc(rv.lake, rv.lake.r + 2.5);
  ribbon(rv.upper, 4.2);
  const tarn = rv.upper[rv.upper.length - 1];
  disc({ x: tarn[0], y: tarn[1], z: tarn[2] }, 9);

  // --- the fall: two sheets of streaked white water sliding down a curve from the lip to the pool ---
  const F = rv.falls;
  const streaks = (seed, dens) => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 512;
    const g = c.getContext('2d'), rng = mulberry32(seed);
    g.clearRect(0, 0, 128, 512);
    for (let k = 0; k < dens; k++) {
      const x = rng() * 128, w = 1.5 + rng() * 7, y = rng() * 512, len = 60 + rng() * 260, a = 0.25 + rng() * 0.6;
      const gr = g.createLinearGradient(0, y, 0, y + len);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.3, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      for (const yy of [y, y - 512]) g.fillRect(x, yy, w, len);       // wraps top to bottom
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const sheet = (tex, width, lift, opacity) => {
    const g = new THREE.PlaneGeometry(width, 1, 8, 28), pos = g.attributes.position;
    const sx = -F.nz, sz = F.nx;                                      // across the fall
    const run = Math.hypot(F.top[0] - F.foot[0], F.top[2] - F.foot[2]);
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), t = 0.5 - pos.getY(i);                   // t: 0 at the lip, 1 at the pool
      const out = run * Math.sqrt(t) + lift * Math.sin(Math.PI * t), bulge = 0.6 * Math.cos(u / width * Math.PI);
      pos.setXYZ(i, F.top[0] - F.nx * (out + bulge) + sx * u * (1 + 0.25 * t), F.top[1] - F.h * t, F.top[2] - F.nz * (out + bulge) + sz * u * (1 + 0.25 * t));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, emissive: 0x9fb4c0, emissiveIntensity: 0.18 }));
    m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  const texA = streaks(11, 150), texB = streaks(29, 70);
  texA.repeat.set(2, 1.6); texB.repeat.set(1, 1.1);
  // behind the streaks, the body of the water: pale and solid enough to hide the rock
  const body = sheet(texA, F.w * 0.86, 0, 0.5);
  body.material = new THREE.MeshLambertMaterial({ color: 0xdfeaf0, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
  body.renderOrder = 2;
  sheet(texA, F.w, 0.4, 0.95);
  sheet(texB, F.w * 1.1, 1.1, 0.8);
  // spray where it lands: soft white puffs that swell and drift, and a ring of foam on the pool
  const puffTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const puffs = [];
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, opacity: 0.4, depthWrite: false, color: 0xf4f8fb }));
    sp.userData = { ph: i * 0.7, r: 3 + (i % 3) * 3.5, a: i * 2.4 };
    scene.add(sp); puffs.push(sp);
  }
  const foam = new THREE.Mesh(new THREE.RingGeometry(2, 11, 28), new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, opacity: 0.5, depthWrite: false, color: 0xf2f6f8 }));
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(F.foot[0], F.foot[1] + 0.06, F.foot[2]);
  foam.renderOrder = 2;
  scene.add(foam);
  // boulders: in the pool's edge, along both banks, and at the lip
  {
    const rng = mulberry32(77), spots = [];
    for (let i = 0; i < 26; i++) { const a = rng() * Math.PI * 2, r = rv.pool.r + 1 + rng() * 5; spots.push([rv.pool.x + Math.cos(a) * r, rv.pool.z + Math.sin(a) * r, 0.8 + rng() * 1.8]); }
    for (let i = 8; i < rv.pts.length - 4; i += 5 + Math.floor(rng() * 7)) {
      const a = rv.pts[i - 1], b = rv.pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sgn = rng() < 0.5 ? -1 : 1, off = (rv.halfW + rng() * 4 - 1.5) * sgn;
      spots.push([rv.pts[i][0] + (b[2] - a[2]) / l * off, rv.pts[i][2] - (b[0] - a[0]) / l * off, 0.5 + rng() * 1.3]);
    }
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a857b, roughness: 0.95, flatShading: true }), spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach(([x, z, r], i) => { e.set(rng() * 3, rng() * 3, rng() * 3); q.setFromEuler(e); v.set(x, heightAt(x, z) + r * 0.25, z); sc.set(r * (0.8 + rng() * 0.5), r * (0.55 + rng() * 0.3), r * (0.8 + rng() * 0.5)); m4.compose(v, q, sc); inst.setMatrixAt(i, m4); });
    inst.castShadow = true; inst.receiveShadow = true;
    inst.computeBoundingSphere();
    inst.frustumCulled = false;
    scene.add(inst);
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      texA.offset.y = (t * 0.55) % 1; texB.offset.y = (t * 0.8) % 1;
      for (const sp of puffs) {
        const u = sp.userData, k = (t * 0.22 + u.ph) % 1;
        sp.position.set(F.foot[0] + Math.cos(u.a + t * 0.1) * u.r * (0.5 + k), F.foot[1] + 1.5 + k * 13, F.foot[2] + Math.sin(u.a + t * 0.1) * u.r * (0.5 + k));
        const s = 9 + k * 16; sp.scale.set(s, s, 1);
        sp.material.opacity = 0.42 * (1 - k) * Math.min(1, k * 6);
      }
      const f = 1 + 0.08 * Math.sin(t * 2.1); foam.scale.set(f, f, 1);
    },
  };
}

// The track cars' place at each end of the line: a very small turntable (pushed round by hand) at the end
// of their spur, and a fan of stub tracks for the cars to stand on. Returns the deck, which turns.
function speederDepot(scene, T) {
  const C = T.C, y = C[1], parts = [];
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const IRON = 0x5a4a3e, TIE = 0x4b3a2c, GRAVEL = 0x8d867a, CONC = 0x9d998e;
  // a gravel apron under it all, a little out from the line
  parts.push({ geo: new THREE.CylinderGeometry(STALL_TO + 1.4, STALL_TO + 2.0, 0.12, 30), color: GRAVEL, x: C[0] + T.ox * 2.4, y: y - 0.3, z: C[2] + T.oz * 2.4 });
  // the pit: a dark floor and a concrete rim
  parts.push({ geo: new THREE.CylinderGeometry(TURNTABLE_R + 0.05, TURNTABLE_R + 0.05, 0.05, 28), color: 0x37332f, x: C[0], y: y - 0.36, z: C[2] });
  parts.push({ geo: new THREE.RingGeometry(TURNTABLE_R + 0.04, TURNTABLE_R + 0.34, 32), color: CONC, x: C[0], y: y - 0.16, z: C[2], rx: -Math.PI / 2 });
  // the stubs: two rails on seven ties, and a timber stop at the end
  const len = STALL_TO - STALL_FROM, mid = (STALL_FROM + STALL_TO) / 2;
  for (const st of T.stalls) {
    const cx = C[0] + st.dx * mid, cz = C[2] + st.dz * mid, px = st.dz, pz = -st.dx;
    for (const sgn of [-1, 1]) parts.push({ geo: B(0.066, 0.15, len), color: IRON, x: cx + px * RAIL_HALF * sgn, y: y - 0.075, z: cz + pz * RAIL_HALF * sgn, ry: st.yaw });
    for (let k = 0; k < 7; k++) { const r = STALL_FROM + 0.3 + k * (len - 0.6) / 6; parts.push({ geo: B(1.5, 0.14, 0.2), color: TIE, x: C[0] + st.dx * r, y: y - 0.21, z: C[2] + st.dz * r, ry: st.yaw }); }
    parts.push({ geo: B(1.3, 0.32, 0.22), color: 0x6b5236, x: C[0] + st.dx * (STALL_TO + 0.1), y: y + 0.0, z: C[2] + st.dz * (STALL_TO + 0.1), ry: st.yaw });
  }
  const fixed = new THREE.Mesh(mergeParts(parts), PART_MAT);
  fixed.receiveShadow = true;
  scene.add(fixed);
  // the deck: planks between two rails on a centre pivot, with a push bar at each end
  const dp = [];
  dp.push({ geo: B(1.7, 0.1, TURNTABLE_R * 2 - 0.12), color: 0x6e563c, y: -0.2 });
  for (const sgn of [-1, 1]) dp.push({ geo: B(0.066, 0.15, TURNTABLE_R * 2 - 0.08), color: IRON, x: RAIL_HALF * sgn, y: -0.075 });
  for (const sgn of [-1, 1]) dp.push({ geo: B(0.2, 0.16, TURNTABLE_R * 2 - 0.12), color: 0x4a443f, x: 0.86 * sgn, y: -0.2 });
  dp.push({ geo: new THREE.CylinderGeometry(0.3, 0.36, 0.2, 12), color: 0x3d3a37, y: -0.32 });
  for (const sgn of [-1, 1]) dp.push({ geo: new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), color: 0x2f2c29, x: 1.5, y: 0.5, z: (TURNTABLE_R - 0.3) * sgn, rz: Math.PI / 2 - 0.5 * 1 });
  const deck = new THREE.Mesh(mergeParts(dp), PART_MAT);
  deck.position.set(C[0], y, C[2]);
  deck.rotation.y = T.deck;
  deck.castShadow = true;
  scene.add(deck);
  return deck;
}

export function startDurango(ctx) {
  const { scene, rail, lay, trains, make, toast, nightness, skyMode, toDawn, dayCycle, setMode, player, river } = ctx;
  for (const t of Object.values(lay)) scene.add(buildTrackMeshes(t, { closed: false }));
  // The old yard buildings stay beside the loop. Durango's depot stands at the platform on the single line,
  // on the side away from the loop, and the town runs up the line from it. Silverton's stands in the street.
  const yard = cozyYard(scene, yardFrame(), { yard: true });
  const D = rail.place.durango, S = rail.place.silverton;
  const depots = {};
  {
    let ox = D.up.z, oz = -D.up.x;                                      // at right angles to the line…
    if (ox * (D.centre.x - D.sw.x) + oz * (D.centre.z - D.sw.z) > 0) { ox = -ox; oz = -oz; }   // …on the side away from the loop
    depots.durango = { f: frameAt(D.plat, ox, oz), ox, oz, plat: D.plat, up: D.up };
    const o = { x: S.streetFrom.x + S.street.x * 105, z: S.streetFrom.z + S.street.z * 105 };   // beside street track 1, on its left
    depots.silverton = { f: frameAt(o, -S.streetRight.x, -S.streetRight.z), ox: -S.streetRight.x, oz: -S.streetRight.z, plat: o, up: { x: -S.street.x, z: -S.street.z } };
  }
  // the depots, the engine shed, the halts and all of Silverton are built from the old-west kit (dstowns.js)
  const townFrame = (() => {
    const d = depots.durango;
    // Main Avenue runs up the line; the track is 23 m to its west, the depot at its foot
    const o = { x: d.plat.x + d.ox * 23 - d.up.x * 12, z: d.plat.z + d.oz * 23 - d.up.z * 12 };
    return frameAt(o, d.up.x, d.up.z);
  })();
  const townSites = [], townFolk = [];
  const town = buildDurangoTown(scene, townFrame, { player, setMode, toast, sites: townSites, folk: townFolk });
  // the depots, the engine shed, the halts and all of Silverton are built from the same kit (dstowns.js)
  const towns = buildDsTowns(scene, rail, { heightAt, meshHeightAt, addBlocker, addWalkable, folk: townFolk });
  for (const ts of townSites) towns.sites.push(ts);
  // the old mine at Silverton, and the little train you ride round it
  const mine = buildDsMineRide(scene, rail, { heightAt, meshHeightAt, addBlocker, addWalkable, addInterior, addTerrainHole });
  // the clothing stores and train stores in both towns (dsshops.js); they sell through main.js's cart (ctx.shop)
  const shopsFx = buildDsShops(scene, rail, { heightAt, meshHeightAt, addBlocker, addWalkable, addInterior, durango: townFrame, shop: ctx.shop });
  const _viewer = new THREE.Vector3();
  // the views (overlooks, aspen groves, wildflowers: dsviews.js) and the animals (dswildlife.js). Both ask the same
  // questions of the land; `blocked` is every blocker in the mountains kept in a 16 m grid so the asking is cheap.
  const land = (() => {
    const CELL = 16, grid = new Map();
    let seen = 0;
    const sync = () => {
      if (BLOCKERS.length < seen) { grid.clear(); seen = 0; }
      for (; seen < BLOCKERS.length; seen++) {
        const b = BLOCKERS[seen];
        if (!(b.cx < -4200 && b.cx > -15000)) continue;
        const R = Math.hypot(b.halfW, b.halfL), i0 = Math.floor((b.cx - R) / CELL), i1 = Math.floor((b.cx + R) / CELL), j0 = Math.floor((b.cz - R) / CELL), j1 = Math.floor((b.cz + R) / CELL);
        if ((i1 - i0) * (j1 - j0) > 400) continue;                       // (nothing that big is a thing to walk round)
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 8192 + j; let c = grid.get(k); if (!c) grid.set(k, c = []); c.push(b); }
      }
    };
    const blocked = (x, z, pad = 0) => {
      sync();
      const i0 = Math.floor((x - pad) / CELL), i1 = Math.floor((x + pad) / CELL), j0 = Math.floor((z - pad) / CELL), j1 = Math.floor((z + pad) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const c = grid.get(i * 8192 + j);
        if (c) for (const b of c) { const dx = x - b.cx, dz = z - b.cz, lx = dx * b.cos - dz * b.sin, lz = dx * b.sin + dz * b.cos; if (Math.abs(lx) < b.halfW + pad && Math.abs(lz) < b.halfL + pad) return true; }
      }
      return false;
    };
    return { heightAt, groundAt: meshHeightAt, addBlocker, addWalkable, wayDist, meadow: dsMeadow, wet: dsWetAt, blocked };
  })();
  const jackKeep = [{ x: JACK_HOUSE.x, z: JACK_HOUSE.z - 60, r: 470 }];      // Jack's Mansion, its station, railway and gardens
  const viewsFx = buildDsViews(scene, rail, { ...land, toast, avoid: jackKeep });
  const wildFx = buildDsWildlife({ ...land, parent: scene, rail, keepOut: [...jackKeep, ...viewsFx.keepOut] });

  const riverFx = river ? buildDsRiverFx(scene, river) : null;
  // a few people and a hiking trail at two of the halts, on the side away from the passing track
  const beside = (id, ahead, left) => { const h = rail.place[id], q = rail.at(h.s + ahead), d = rail.dirAt(h.s + ahead); return { x: q[0] + d.z * left, z: q[2] - d.x * left }; };
  const pRock = beside('rockwood', 40, 9), pNeed = beside('needleton', 40, 9);
  const trails = [trail(scene, trailPath(pRock.x, pRock.z, 0.8)), trail(scene, trailPath(pNeed.x, pNeed.z, 2.1))];

  // the repair gear rides on three flat cars behind a second little switcher, kept on yard track 5
  const atv = vehicleMesh('atv'), crane = vehicleMesh('crane'), dozer = vehicleMesh('dozer');
  const flats = [flatcar(atv), flatcar(crane), flatcar(dozer)];
  const gear = [
    { id: 'atv', mesh: atv, home: flats[0], loose: false, yaw: 0 },
    { id: 'crane', mesh: crane, home: flats[1], loose: false, yaw: 0 },
    { id: 'dozer', mesh: dozer, home: flats[2], loose: false, yaw: 0 },
  ];

  // --- the railroad itself: every train, the switchers, the dispatcher (dsops.js) ---
  const ops = createDsOps({
    rail, cruise: CRUISE,
    sky: () => ({ night: nightness(), mode: skyMode ? skyMode() : 'auto', toDawn: toDawn ? toDawn() : null, cycle: dayCycle }),
    spawn(name, cars, track, s, blocks) {
      const train = new Train(name, track, cars, s, { maxSpeed: 16 });
      train.addToScene(scene);
      const entry = {
        train, controller: null, permanent: true, dsAi: true, dsStill: blocks.every((b) => b.kind === 'car' || b.kind === 'rake' || b.kind === 'display'),
        def: { id: 'ds-' + blocks[0].id, name, desc: 'Durango & Silverton', color: '#f2c12e', cruise: CRUISE },
      };
      trains.push(entry);
      return entry;
    },
    unspawn(entry) { const i = trains.indexOf(entry); if (i >= 0) trains.splice(i, 1); },
    make: { ...make, repair: () => [...make.switcher('7'), ...flats] },
    warn: (t) => console.warn('[Durango & Silverton]', t),
  });
  const maintEntry = () => (ops.blocks.RPR ? ops.blocks.RPR.unit.entry : null);
  // the one-man track cars that run a minute ahead of and behind every train (dsspeeders.js)
  const speeders = make.speeder ? createSpeeders({ rail, ops, make: (kind, i) => { const car = make.speeder(kind, i); scene.add(car.group); return car; } }) : null;
  const decks = speeders ? { durango: speederDepot(scene, speeders.term.durango), silverton: speederDepot(scene, speeders.term.silverton) } : {};
  const _sl = new THREE.Vector3();
  function runSpeeders(dt) {
    if (!speeders) return;
    speeders.tick(dt);
    for (const k in decks) decks[k].rotation.y = speeders.term[k].deck;
    for (const sp of speeders.list) {                                 // their wheels turn as far as they have rolled
      const p = sp.car.group.position;
      if (!sp._last) { sp._last = p.clone(); continue; }
      const d = Math.hypot(p.x - sp._last.x, p.z - sp._last.z);
      sp._last.copy(p);
      if (d > 1e-4 && d < 3) for (const w of sp.car.wheels) w.mesh.rotation.x += d / (w.r || 0.2);
    }
  }

  let driving = null;
  let trailToast = 0;
  const Name = (place) => (place === 'durango' ? 'Durango' : 'Silverton');
  const mins = (sec) => (sec < 45 ? 'under a minute' : Math.round(sec / 60) + ' min');
  const far = (m) => (m < 950 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km');
  const services = () => Object.values(ops.svc).filter((t) => t.engine && ops.blocks[t.engine] && ops.blocks[t.engine].unit && (t.active || t.madeUp || t.go || t.ready || t.id === 'steam' || t.id === 'diesel' || t.id === 'freight'));
  const nose = (t) => ops.blocks[t.engine].cars[0].group.position;
  const lineFor = (t) => { const go = ops.leavesIn(t); return t.where + (go != null ? (go > 0 ? ', leaves in ' + mins(go) : ', leaving') : ''); };

  // --- boards that say where the trains are, with an arrow that points at the nearest one ---
  const boards = [];
  function makeBoard(x, z, yaw, home) {
    const y = heightAt(x, z);
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 448;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const face = new THREE.MeshBasicMaterial({ map: tex });
    const wood = new THREE.MeshLambertMaterial({ color: 0x4a3024 });
    const g = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.0, 0.14), [wood, wood, wood, wood, face, face]);
    panel.position.y = 2.6;
    panel.castShadow = true;
    g.add(panel);
    for (const sx of [-2.1, 2.1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.7, 0.16), wood); post.position.set(sx, 1.85, 0); post.castShadow = true; g.add(post); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.12, 0.6), new THREE.MeshLambertMaterial({ color: 0x7a3030 }));
    roof.position.y = 3.72;
    g.add(roof);
    const arrow = new THREE.Group();
    const yel = new THREE.MeshLambertMaterial({ color: 0xf2c417, emissive: 0x3a2c00 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 1.5), yel);
    shaft.position.z = 0.1;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.7, 4), yel);
    head.rotation.x = Math.PI / 2; head.position.z = 1.15;
    arrow.add(shaft, head);
    arrow.position.y = 4.35;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), wood);
    mast.position.y = 4.05;
    g.add(arrow, mast);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    scene.add(g);
    addBlocker(x, z, yaw, 2.3, 0.25, y + 3.8);
    const b = { x, z, y, g, arrow, canvas, tex, home, last: '' };
    boards.push(b);
    return b;
  }
  function drawBoard(b) {
    const rows = services().slice(0, 4).map((t) => [t.name.toUpperCase() + (t.engineName ? '  (' + t.engineName + ')' : ''), lineFor(t).toUpperCase() + '  ·  ' + far(Math.hypot(nose(t).x - b.x, nose(t).z - b.z))]);
    const key = rows.map((r) => r.join('|')).join('|');
    if (key === b.last) return;
    b.last = key;
    const c = b.canvas.getContext('2d');
    c.fillStyle = '#2b1b14'; c.fillRect(0, 0, 1024, 448);
    c.strokeStyle = '#f4e7cf'; c.lineWidth = 8; c.strokeRect(10, 10, 1004, 428);
    c.fillStyle = '#f2c417'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 54px Georgia, serif';
    c.fillText('WHERE ARE THE TRAINS?', 512, 58);
    c.fillStyle = '#f4e7cf'; c.fillRect(40, 96, 944, 4);
    const step = rows.length > 3 ? 84 : rows.length > 2 ? 112 : 150, big = rows.length > 3 ? 32 : 40, small = rows.length > 3 ? 25 : 30;
    rows.forEach(([name, text], i) => {
      const y0 = (rows.length > 3 ? 126 : 136) + i * step;
      c.textAlign = 'left';
      c.fillStyle = '#f2c417'; c.font = `bold ${big}px Georgia, serif`;
      c.fillText(name, 44, y0, 936);
      c.fillStyle = '#f4e7cf'; c.font = `bold ${small}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(text, 44, y0 + (rows.length > 3 ? 36 : 48), 936);
    });
    b.tex.needsUpdate = true;
  }
  for (const [place, d] of Object.entries(depots)) {
    const gate = d.f.at(5.6, 27.6), plat = d.f.at(-15, 5.0);
    makeBoard(gate.x, gate.z, d.f.yaw, Name(place));                      // outside the depot gate, facing the street
    makeBoard(plat.x, plat.z, d.f.yaw + Math.PI / 2, Name(place));        // on the platform
  }
  let boardT = 0, arrowT = 0;
  const _pp = new THREE.Vector3();
  function updateBoards(dt) {
    boardT -= dt; arrowT -= dt;
    if (arrowT > 0) return;
    arrowT = 0.25;
    player.worldPos(_pp);
    const text = boardT <= 0;
    if (text) boardT = 1.5;
    for (const b of boards) {
      if (Math.hypot(_pp.x - b.x, _pp.z - b.z) > 700) continue;
      let best = null, bd = 1e9;
      for (const t of services()) {
        const q = nose(t), d = Math.hypot(q.x - b.x, q.z - b.z);
        if (d > 60 && d < bd) { bd = d; best = q; }
      }
      b.arrow.visible = !!best;
      if (best) b.arrow.rotation.y = Math.atan2(best.x - b.x, best.z - b.z) - b.g.rotation.y;
      if (text) drawBoard(b);
    }
  }
  for (const b of boards) drawBoard(b);

  function onTrail(x, z, id) {
    for (const pts of trails) {
      for (const q of pts) {
        if (Math.hypot(q[0] - x, q[1] - z) < 3.2) return id === 'atv';
      }
    }
    return true;
  }

  return {
    table: lay.main,
    ops,
    get driving() { return driving; },
    update(dt) { const step = Math.min(dt, 0.1); ops.tick(step); runSpeeders(step); updateBoards(dt); town.update(dt); if (riverFx) riverFx.update(dt); towns.setNight(nightness()); shopsFx.setNight(nightness()); mine.update(step); player.worldPos(_viewer); shopsFx.update(dt, _viewer); viewsFx.setNight(nightness()); viewsFx.update(dt, _viewer); wildFx.update(dt, _viewer); },
    mine,
    towns,
    shops: shopsFx, views: viewsFx, wildlife: wildFx,
    speeders,
    // for tests: where each train is in its day
    state() { const o = { now: Math.round(ops.now), phase: ops.phase, yard: ops.yardBusy, units: ops.units.size }; for (const t of services()) o[t.id] = t.where; return o; },
    // for tests: run the railroad fast. `sky(seconds)` moves the game's clock on with it, so day and night keep step
    skip(sec, sky) { for (let i = 0; i < sec * 4; i++) { if (sky && i % 8 === 0) sky(2); ops.tick(0.25); if (speeders) speeders.tick(0.25); } },
    // everything the yard office board shows: the trains, the yardmaster's work, what stands on which track, the radio
    rows() {
      const inv = ops.inventory(), stood = (k) => (inv[k] || []).join(', ');
      const dTrack = (k) => ({ name: k[0] === 'k' ? 'Yard track ' + k.slice(1) : k === 'e4' ? 'Switcher track' : 'Engine house stall ' + k.slice(1), has: stood('d-' + k) });
      const clock = (t) => { const m = Math.max(0, Math.round((ops.now - t) / 60)); return m < 1 ? 'just now' : m + ' min ago'; };
      return {
        phase: ops.phase, day: ops.dayNo, night: ops.nightNo,
        trains: services().map((t) => ({ name: t.name + (t.engineName ? ' (' + t.engineName + ')' : ''), text: lineFor(t) })),
        yardNow: ops.yardBusy, yardNext: ops.yardJobs.map((j) => j.text),
        durango: [...['k1', 'k2', 'k3', 'k4', 'k5'].map(dTrack), ...['e1', 'e2', 'e3', 'e4'].map(dTrack), { name: 'Yard lead and loop', has: stood('d-loop') }],
        halts: rail.HALTS.map((h) => ({ name: h.name + ' siding', has: stood(h.id + '-spur') })),
        silverton: [{ name: 'Freight track 1', has: stood('s-f1') }, { name: 'Freight track 2', has: stood('s-f2') }, { name: 'Extra siding', has: stood('s-f3') }],
        radio: ops.radio.slice(-7).reverse().map((l) => ({ who: l.who, text: l.text, when: clock(l.t) })),
        notes: ops.notes.slice(-5).reverse().map((l) => ({ text: l.text, when: clock(l.t) })),
        asked: ops.asked(),
      };
    },
    ask(what) { return ops.ask(what); },
    summon() {
      toast('The repair train is kept on track 5 of the Durango yard. Walk over to it to unload the truck, crane and bulldozer.');
    },
    scan(x, z) {
      let best = null;
      const keep = (d, act) => {
        if (d == null || !act) return;
        if (!best || d < best.d) best = { d, label: act.label, go: act.go };
      };
      const bus = town.scan(x, z);
      if (bus) keep(bus.d, bus);
      { const sh = shopsFx.scan(x, z, ctx.shopLabels); if (sh) keep(sh.d, sh); }
      { const v = viewsFx.scan(x, z); if (v) keep(v.d, v); }
      { const d = mine.near(x, z); if (d != null && d < 4.5 && ctx.boardRide) keep(d, { label: '⛏ Press E — ride the little train through the old mine', go: () => { ctx.boardRide(mine.ride); mine.depart(4); } }); }
      for (const b of boards) {
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < 7) keep(d + 3, {
          label: 'Press E — where are the trains?',
          go: () => toast(services().map((t) => t.name + ': ' + lineFor(t)).join('.  ') + '.', 9000),
        });
      }
      const me = maintEntry();
      if (me && Math.abs(me.train.v) < 0.4) {
        const q = me.train.loco.group.position;
        const d = Math.hypot(q.x - x, q.z - z);
        if (d < 14) {
          keep(d, {
            label: 'Press E — unload the repair truck, crane, and bulldozer',
            go: () => {
              for (const g of gear) {
                if (g.loose) continue;
                g.home.group.remove(g.mesh);
                scene.add(g.mesh);
                g.mesh.position.set(q.x + 8 + gear.indexOf(g) * 4, heightAt(q.x, q.z), q.z + 6);
                g.loose = true;
              }
              toast('Unloaded. The 4-wheeler can use the hiking trails. The crane and bulldozer stay off them.');
            },
          });
        }
      }
      const at0 = gear[0];
      if (at0.loose) {
        const d = Math.hypot(at0.mesh.position.x - x, at0.mesh.position.z - z);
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
    drive(dt, keys) {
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
        const t = performance.now();
        if (t - trailToast > 4000) {
          trailToast = t;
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
