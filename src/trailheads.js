// trailheads.js — make the six secret spur lines easy to FIND and WALK to:
// a painted arrow signpost at every spur junction, a meandering dirt path
// beside the first stretch of each spur, a cozy rest spot (bench, barrel,
// glowing lantern), and weathered treasure-map noticeboards at three stations
// that hint where to go looking. Signposts become teleport destinations once
// the player has walked near them (wired up elsewhere).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { heightAt } from './world.js';
import { ROUTE_POINTS } from './route.js';

const WOOD = 0x6b4f2e;
const WOOD_DARK = 0x4a3526;
const PLANK = 0x9a7748;
const IRON = 0x3f3530;
const SANDY = [0xd2b486, 0xc8a878, 0xdcc094];

// fun paint color per spur (board + arrow tip + post cap)
const SPUR_PAINT = {
  oldmine: 0xa8502a, mine: 0xa8502a, // rust
  salt: 0xf2efe6,                    // white
  austin: 0x2a9d9f,                  // teal
  dock: 0x1f3a6e,                    // navy
  f1: 0xd23227,                      // red
  sixflags: 0x7a3fa8,                // purple
};

// treasure-map noticeboards: where they stand + a point to face (the platform)
const NOTICEBOARDS = [
  { pos: [1664, -176], face: [1650, -150], seed: 7001 }, // Bandera Junction platform end
  { pos: [262, -288], face: [250, -270], seed: 7002 },   // Cactus Flats
  { pos: [-586, 252], face: [-600, 270], seed: 7003 },   // Rio Verde
];

// shared lamp-glow geometry/material — never created in loops
const LAMP_GEO = new THREE.BoxGeometry(0.3, 0.36, 0.3);
const LAMP_MAT = new THREE.MeshLambertMaterial({ color: 0xffd98a, emissive: 0xb97c1e, flatShading: true });

function staticMesh(parts) {
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function seedFromId(id) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

// --- junction geometry: figure out the friendly (non-track) side ------------
// The junction sits at an exact main-line control point, so the main line
// leaves it along two rays. Anything we plant must dodge those rays AND the
// spur's own first segment.
function junctionRays(jx, jz) {
  const i = ROUTE_POINTS.findIndex((p) => p[0] === jx && p[2] === jz);
  if (i < 0) return [];
  const n = ROUTE_POINTS.length, out = [];
  for (const k of [(i + 1) % n, (i - 1 + n) % n]) {
    const dx = ROUTE_POINTS[k][0] - jx, dz = ROUTE_POINTS[k][2] - jz;
    const l = Math.hypot(dx, dz) || 1;
    out.push({ x: dx / l, z: dz / l });
  }
  return out;
}

// distance from a point to a track segment [ax, az, bx, bz]
function segDist(px, pz, [ax, az, bx, bz]) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// distance from a point (relative to the junction) to the nearest track ray
function rayClear(px, pz, rays) {
  let best = Infinity;
  for (const m of rays) {
    const proj = px * m.x + pz * m.z;
    const c = proj <= 0 ? Math.hypot(px, pz) : Math.abs(px * m.z - pz * m.x);
    if (c < best) best = c;
  }
  return best;
}

// which perpendicular side of the spur keeps the walking path clear of the
// main line — test a few sample points along the would-be path on both sides
function pickSide(d, rays, def) {
  const cands = [{ x: d.z, z: -d.x }, { x: -d.z, z: d.x }];
  if (!rays.length) {
    // no main-line info: walk on the outside of the spur's first bend
    const p1 = def.points[1] || def.points[0];
    const rx = p1[0] - def.junction[0], rz = p1[2] - def.junction[1];
    for (const s of cands) if (s.x * rx + s.z * rz < 0) return s;
    return cands[0];
  }
  let best = cands[0], bestScore = -1;
  for (const s of cands) {
    let sc = Infinity;
    for (const t of [10, 26, 44]) {
      sc = Math.min(sc, rayClear(d.x * t + s.x * 8.4, d.z * t + s.z * 8.4, rays));
    }
    if (sc > bestScore) { bestScore = sc; best = s; }
  }
  return best;
}

// best direction for the signpost, 6m out: maximize clearance from every
// track ray, with a gentle pull toward the walking-path side
function pickSignDir(d, s, rays) {
  const all = rays.concat([d]);
  let best = { x: -d.x, z: -d.z }, bestScore = -Infinity;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const u = { x: Math.cos(a), z: Math.sin(a) };
    const score = Math.min(rayClear(u.x * 6, u.z * 6, all), 7) + 1.2 * (u.x * s.x + u.z * s.z);
    if (score > bestScore) { bestScore = score; best = u; }
  }
  return best;
}

// --- canvas-textured boards ---------------------------------------------------
function boardMesh(w, h, thick, sideColor, drawFn, cw, ch) {
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  drawFn(canvas.getContext('2d'), cw, ch);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const side = new THREE.MeshLambertMaterial({ color: sideColor });
  const face = new THREE.MeshLambertMaterial({ map: tex });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), [side, side, side, side, face, face]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function boardTextColor(paint) {
  const c = new THREE.Color(paint);
  return (0.299 * c.r + 0.587 * c.g + 0.114 * c.b) > 0.55 ? '#4a3526' : '#fff6e0';
}

function drawArrowFace(name, paint, textCol) {
  const bg = '#' + paint.toString(16).padStart(6, '0');
  return (ctx, W, H) => {
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = textCol; ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.globalAlpha = 1;
    ctx.fillStyle = textCol;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const text = name.toUpperCase();
    let size = 40;
    ctx.font = 'bold 40px Georgia, serif';
    while (size > 14 && ctx.measureText(text).width > W - 48) {
      size -= 2;
      ctx.font = `bold ${size}px Georgia, serif`;
    }
    ctx.fillText(text, W / 2, H / 2 + 2);
  };
}

function drawSecretFace() {
  return (ctx, W, H) => {
    ctx.fillStyle = '#8a6f52'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#5c4a34'; ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SECRET LINE', W / 2, H / 2 + 1);
  };
}

// a tiny painted treasure-map doodle: parchment, mountains, river, trees,
// a dashed trail and a big red X
function drawMapFace(rng) {
  return (ctx, W, H) => {
    ctx.fillStyle = '#d9c69c'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 7; i++) { // weather stains
      ctx.fillStyle = 'rgba(120,95,55,0.12)';
      ctx.beginPath();
      ctx.ellipse(rng() * W, rng() * H, 12 + rng() * 26, 8 + rng() * 18, rng() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4f2e'; ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.strokeStyle = '#7a6248'; ctx.lineWidth = 3; // mountains
    for (const mx of [54, 88, 196]) {
      const my = 42 + rng() * 14, sz = 11 + rng() * 8;
      ctx.beginPath();
      ctx.moveTo(mx - sz, my + sz); ctx.lineTo(mx, my - sz); ctx.lineTo(mx + sz, my + sz);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5a86b8'; ctx.lineWidth = 3; // the river
    ctx.beginPath();
    ctx.moveTo(10, 28); ctx.bezierCurveTo(70, 16, 150, 42, W - 12, 24);
    ctx.stroke();
    for (const [tx, ty] of [[40, 116], [176, 64], [118, 94]]) { // trees
      ctx.fillStyle = '#4e7a3a';
      ctx.beginPath(); ctx.arc(tx, ty, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6b4f2e'; ctx.fillRect(tx - 1.5, ty + 6, 3, 6);
    }
    ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 3; // dashed trail
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(16, H - 16);
    ctx.bezierCurveTo(W * 0.3, H - 44, W * 0.55, H - 10, W - 58, H - 52);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#b3262e'; ctx.lineWidth = 7; ctx.lineCap = 'round'; // X marks the spot
    ctx.beginPath();
    ctx.moveTo(W - 70, H - 64); ctx.lineTo(W - 46, H - 40);
    ctx.moveTo(W - 46, H - 64); ctx.lineTo(W - 70, H - 40);
    ctx.stroke();
    ctx.fillStyle = '#4a3526';
    ctx.font = 'italic bold 19px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('SECRET LINES', W / 2, H - 9);
  };
}

// --- the three station noticeboards ------------------------------------------
function buildNoticeboards(scene) {
  for (const nb of NOTICEBOARDS) {
    const [x, z] = nb.pos;
    const g = heightAt(x, z);
    const yaw = Math.atan2(nb.face[0] - x, nb.face[1] - z); // face the platform
    const ax = Math.cos(yaw), az = -Math.sin(yaw); // board's local +X in world
    const posts = staticMesh([
      { geo: new THREE.BoxGeometry(0.16, 2.1, 0.16), color: WOOD_DARK, x: x + ax, y: g + 1.05, z: z + az },
      { geo: new THREE.BoxGeometry(0.16, 2.1, 0.16), color: WOOD_DARK, x: x - ax, y: g + 1.05, z: z - az },
      { geo: new THREE.BoxGeometry(2.3, 0.14, 0.12), color: WOOD, x, y: g + 0.85, z, ry: yaw },
    ]);
    const board = boardMesh(2.6, 1.7, 0.1, WOOD_DARK, drawMapFace(mulberry32(nb.seed)), 256, 170);
    board.rotation.order = 'YXZ';
    board.rotation.y = yaw;
    board.rotation.x = -0.32; // weathered lean-back
    board.position.set(x, g + 2.05, z);
    scene.add(posts, board);
  }
}

// --- main entry ----------------------------------------------------------------
// spurDefs: [{ id, name, junction:[x,z], points:[[x,y,z]...] }] from route.js SPURS
export function buildTrailheads(scene, spurDefs) {
  const trailheads = [];
  for (const def of spurDefs) {
    if (!def.points || !def.points.length) continue;
    const [jx, jz] = def.junction;
    const ddx = def.points[0][0] - jx, ddz = def.points[0][2] - jz;
    const dl = Math.hypot(ddx, ddz) || 1;
    const d = { x: ddx / dl, z: ddz / dl };       // spur's first-segment direction
    const rays = junctionRays(jx, jz);
    const s = pickSide(d, rays, def);             // walking-path side of the spur
    const u = pickSignDir(d, s, rays);            // signpost direction from junction
    const q = { x: u.z, z: -u.x };                // across the signpost direction
    const paint = SPUR_PAINT[def.id] !== undefined ? SPUR_PAINT[def.id] : 0xc9a23f;
    const rng = mulberry32(seedFromId(def.id));
    const group = new THREE.Group();
    const parts = [];

    // 1. signpost: wooden post, painted cap, pointed arrow tip (diamond)
    const sx = jx + u.x * 6, sz = jz + u.z * 6;
    const gy = heightAt(sx, sz);
    const boardYaw = Math.atan2(-d.z, d.x); // board's local +X points along the spur
    parts.push(
      { geo: new THREE.BoxGeometry(0.5, 0.22, 0.5), color: WOOD_DARK, x: sx, y: gy + 0.11, z: sz },
      { geo: new THREE.BoxGeometry(0.18, 3.1, 0.18), color: WOOD, x: sx, y: gy + 1.55, z: sz },
      { geo: new THREE.BoxGeometry(0.28, 0.14, 0.28), color: paint, x: sx, y: gy + 3.17, z: sz },
      { geo: new THREE.BoxGeometry(0.56, 0.56, 0.13), color: paint, x: sx + d.x * 2.7, y: gy + 2.45, z: sz + d.z * 2.7, ry: boardYaw, rz: Math.PI / 4 },
    );
    const textCol = boardTextColor(paint);
    const arrow = boardMesh(3.0, 0.78, 0.12, paint, drawArrowFace(def.name, paint, textCol), 384, 88);
    arrow.position.set(sx + d.x * 1.2, gy + 2.45, sz + d.z * 1.2);
    arrow.rotation.y = boardYaw;
    const secret = boardMesh(2.0, 0.5, 0.1, 0x8a6f52, drawSecretFace(), 256, 64);
    secret.position.set(sx + d.x * 0.72, gy + 1.66, sz + d.z * 0.72);
    secret.rotation.y = boardYaw;
    group.add(arrow, secret);

    // 3. rest spot: bench, barrel, lantern post — clustered just past the sign
    const restYaw = Math.atan2(-q.z, q.x);
    const bx = sx + u.x * 2.3 + q.x * 0.7, bz = sz + u.z * 2.3 + q.z * 0.7;
    const bg = heightAt(bx, bz);
    parts.push(
      { geo: new THREE.BoxGeometry(0.3, 0.52, 0.42), color: WOOD_DARK, x: bx + q.x * 0.72, y: bg + 0.26, z: bz + q.z * 0.72, ry: restYaw },
      { geo: new THREE.BoxGeometry(0.3, 0.52, 0.42), color: WOOD_DARK, x: bx - q.x * 0.72, y: bg + 0.26, z: bz - q.z * 0.72, ry: restYaw },
      { geo: new THREE.BoxGeometry(1.9, 0.12, 0.55), color: PLANK, x: bx, y: bg + 0.58, z: bz, ry: restYaw },
    );
    const ax2 = sx + u.x * 1.3 - q.x * 1.7, az2 = sz + u.z * 1.3 - q.z * 1.7;
    const ag = heightAt(ax2, az2);
    parts.push(
      { geo: new THREE.CylinderGeometry(0.36, 0.4, 0.92, 10), color: 0x7a5230, x: ax2, y: ag + 0.46, z: az2 },
      { geo: new THREE.CylinderGeometry(0.405, 0.405, 0.07, 10), color: 0x3f342a, x: ax2, y: ag + 0.24, z: az2 },
      { geo: new THREE.CylinderGeometry(0.405, 0.405, 0.07, 10), color: 0x3f342a, x: ax2, y: ag + 0.66, z: az2 },
      { geo: new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), color: 0x5c3f24, x: ax2, y: ag + 0.94, z: az2 },
    );
    const lx = sx + u.x * 0.9 + q.x * 2.0, lz = sz + u.z * 0.9 + q.z * 2.0;
    const lg = heightAt(lx, lz);
    parts.push(
      { geo: new THREE.CylinderGeometry(0.06, 0.09, 2.5, 6), color: IRON, x: lx, y: lg + 1.25, z: lz },
      { geo: new THREE.BoxGeometry(0.62, 0.09, 0.12), color: IRON, x: lx + q.x * 0.26, y: lg + 2.52, z: lz + q.z * 0.26, ry: restYaw },
      { geo: new THREE.BoxGeometry(0.42, 0.07, 0.42), color: IRON, x: lx + q.x * 0.48, y: lg + 2.6, z: lz + q.z * 0.48 },
    );
    const glow = new THREE.Mesh(LAMP_GEO, LAMP_MAT);
    glow.position.set(lx + q.x * 0.48, lg + 2.36, lz + q.z * 0.48);
    glow.castShadow = true;
    group.add(glow);

    // 2. dirt path: 13 round-ish gravel patches meandering ~80m along the spur,
    // offset 7.3–9.5m sideways from the spur centerline. Every rail leg of this
    // spur (out, return, rejoin) is checked: the dock spur's return leg crosses
    // the walking corridor, so a patch that would land within 7m of any rail is
    // skipped and the path simply continues on the far side of the crossing.
    const spurSegs = [];
    {
      let pv = [jx, 0, jz];
      const tail = def.joinPoint ? [[def.joinPoint[0], 0, def.joinPoint[1]]] : [];
      for (const p of def.points.concat(def.returnPoints || [], tail)) {
        spurSegs.push([pv[0], pv[2], p[0], p[2]]);
        pv = p;
      }
    }
    const phase = rng() * Math.PI * 2;
    for (let slot = 0, placed = 0; placed < 13 && slot < 17; slot++) {
      const t = 10 + slot * 5.8 + (rng() - 0.5) * 1.6;
      const lat = 8.4 + Math.sin(slot * 0.85 + phase) * 0.85 + (rng() - 0.5) * 0.5;
      const px = jx + d.x * t + s.x * lat;
      const pz = jz + d.z * t + s.z * lat;
      let clear = Infinity;
      for (const sg of spurSegs) clear = Math.min(clear, segDist(px, pz, sg));
      if (clear < 7) continue; // rails cross the path here — leave a gap
      const r = 1.1 + rng() * 0.55;
      parts.push({
        geo: new THREE.CylinderGeometry(r * 0.82, r, 0.12, 9),
        color: SANDY[placed % 3],
        x: px, y: heightAt(px, pz) + 0.05, z: pz,
        ry: rng() * Math.PI, sz: 0.78 + rng() * 0.35,
      });
      placed++;
    }

    group.add(staticMesh(parts));
    scene.add(group);

    // 4. teleport destination entry
    trailheads.push({ id: def.id, name: def.name, x: sx, z: sz });
  }

  buildNoticeboards(scene);
  return { trailheads };
}
