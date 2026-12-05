// storeextras.js — the things beside the airport stores that are not shelves: the huge model railway next to the train
// shop, the model airport next to the aeroplane shop, and the RC car track next to the RC shop.
//
// Each one fills a whole shop bay ({ x0: the open front, x1: the back wall, z0, z1 }, in the building's frame, the same
// bays buildStore() uses) and returns { update(dt, near, viewer), spots: [{ x, z, r, label, use(ctx) }], avoid }.
//
//   buildTrainLayout(bay, host)   a 15 m O-scale (1:48) railway: two tracks round a stadium loop, a tunnel through a
//                                 mountain, a town with a station, farms, a lake, a level crossing; the trains are the
//                                 game's own train models (Super Chief, a freight) made small
//   buildPlaneLayout(bay, host)   a 1:150 airport: runway with real markings, taxiway, terminal with gates and parked
//                                 jets (the game's own airliner model); two jets taxi, take off, fly round and land
//   buildRcTrack(bay, host)       a carpet RC track with barriers, a start gantry and three 1:10 cars racing round.
//                                 Press E at the driver's stand to drive one yourself (W/S, A/D, E to stop)
//   setStoreHooks({ owns, toast })  main.js hands over what it knows (what you own, how to show a message)
//
// host: { group, P(geo, color, x, y, z, ry, rx, rz), box(w, h, d, color, x, y, z, ry), block(x, z, hw, hl, top), lights, ceil, glass }
// One unit is one metre. A model's size is the real size divided by its scale.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { sign } from './terminal.js';
import { buildFUnitIn, buildCoachIn } from './superchief.js';
import { buildRoadDiesel } from './roaddiesel.js';
import { buildBoxcar, buildTankCar, buildGondola, buildCaboose } from './freightcars.js';
import { buildJetliner, JET_TYPES } from './gfx/airliner.js';
import { buildRoadCar } from './gfx/roadcar.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const FLOOR = 0.3;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

let hooks = { owns: () => false, toast: () => {} };
export function setStoreHooks(h) { hooks = { ...hooks, ...h }; }
export const storeHooks = () => hooks;     // (modelhall.js: trainMake(id) -> the real train's cars, from main.js's ROSTER)

// ------------------------------------------------------------------ baking a built model into a few meshes
// A train car or an aeroplane from the game's builders is dozens of meshes. Small, they are baked: every mesh with the
// same material becomes one mesh (a 4-car train goes from ~150 draw calls to ~8).
export function bake(obj) {
  obj.updateMatrixWorld(true);
  const byMat = new Map(), out = new THREE.Group();
  const add = (mat, g) => { if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(g); };
  obj.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh) return;
    let vis = true; for (let p = m; p; p = p.parent) if (!p.visible) vis = false;
    if (!vis) return;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    if (Array.isArray(m.material)) {
      if (!g.groups.length) { add(m.material[0], g); return; }
      for (const gr of g.groups) {
        const sub = new THREE.BufferGeometry();
        for (const [nm, a] of Object.entries(g.attributes)) sub.setAttribute(nm, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize));
        add(m.material[gr.materialIndex], sub);
      }
      g.dispose();
    } else add(m.material, g);
  });
  for (const [mat, geos] of byMat) {
    const names = Object.keys(geos[0].attributes).filter((n) => geos.every((g) => g.attributes[n] && g.attributes[n].itemSize === geos[0].attributes[n].itemSize));
    let nV = 0; for (const g of geos) nV += g.attributes.position.count;
    const geo = new THREE.BufferGeometry();
    for (const nm of names) {
      const sz = geos[0].attributes[nm].itemSize, arr = new Float32Array(nV * sz); let o = 0;
      for (const g of geos) { const a = g.attributes[nm]; if (a.isInterleavedBufferAttribute) { for (let i = 0; i < a.count; i++) for (let c = 0; c < sz; c++) arr[o++] = a.getComponent ? a.getComponent(i, c) : a.array[i * a.data.stride + a.offset + c]; } else { arr.set(a.array.subarray(0, a.count * sz), o); o += a.count * sz; } }
      geo.setAttribute(nm, new THREE.BufferAttribute(arr, sz));
    }
    for (const g of geos) g.dispose();
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = false; mesh.receiveShadow = false; out.add(mesh);
  }
  return out;
}

// ------------------------------------------------------------------ paths
// A closed or open path sampled every `step` metres: at(s) gives { x, y, z, yaw } (yaw: the heading, 0 = +z).
export function samplePath(pts, closed, step = 0.02) {
  const P = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b.x - a.x, (b.y || 0) - (a.y || 0), b.z - a.z), k = Math.max(1, Math.ceil(L / step));
    for (let j = 0; j < k; j++) { const t = j / k; P.push({ x: a.x + (b.x - a.x) * t, y: (a.y || 0) + ((b.y || 0) - (a.y || 0)) * t, z: a.z + (b.z - a.z) * t }); }
  }
  if (!closed) P.push({ ...pts[n - 1], y: pts[n - 1].y || 0 });
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  const total = closed ? S[S.length - 1] + Math.hypot(P[0].x - P[P.length - 1].x, P[0].z - P[P.length - 1].z) : S[S.length - 1];
  const idx = (s) => { if (closed) s = ((s % total) + total) % total; else s = Math.max(0, Math.min(total, s)); let lo = 0, hi = P.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m] <= s) lo = m; else hi = m - 1; } return [lo, s]; };
  const at = (s, out = {}) => {
    const [i, ss] = idx(s), j = closed ? (i + 1) % P.length : Math.min(i + 1, P.length - 1);
    const seg = (j === 0 ? total : S[j]) - S[i], t = seg > 1e-9 ? (ss - S[i]) / seg : 0, a = P[i], b = P[j];
    out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t;
    out.yaw = Math.atan2(b.x - a.x, b.z - a.z);
    return out;
  };
  return { P, S, total, at, closed };
}
// a rounded rectangle (half sizes hx across, hz along, corner radius r), counter-clockwise seen from above, starting mid-front
export function roundRect(hx, hz, r, seg = 24) {
  const pts = [], c = [[hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI], [hx - r, -hz + r, Math.PI * 1.5]];
  for (const [cx, cz, a0] of c) for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * Math.PI / 2; pts.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a) }); }
  return pts;
}
// a flat strip along a path between side offsets o0 and o1 (positive = left of travel), at height y, uv u = distance / uLen
export function strip(path, o0, o1, y, uLen = 1) {
  const pos = [], uv = [], idx = [], P = path.P, n = P.length;
  for (let i = 0; i < n + (path.closed ? 1 : 0); i++) {
    const p = P[i % n], q = P[Math.min(i % n + 1, n - 1)], r = P[Math.max(i % n - 1, 0)];
    let dx = q.x - r.x, dz = q.z - r.z; if (path.closed) { const q2 = P[(i + 1) % n], r2 = P[(i - 1 + n) % n]; dx = q2.x - r2.x; dz = q2.z - r2.z; }
    const L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, s = i < n ? path.S[i] : path.total;
    pos.push(p.x + nx * o0, y + (p.y || 0), p.z + nz * o0, p.x + nx * o1, y + (p.y || 0), p.z + nz * o1); uv.push(s / uLen, 0, s / uLen, 1);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // (wound for an upward normal whichever way the path turns)
  g.computeVertexNormals(); const nA = g.attributes.normal; let up = 0; for (let i = 0; i < nA.count; i++) up += nA.getY(i);
  if (up < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
  return g;
}
// a rail: a thin bar along a path, top and both sides, as parts for mergeParts (colour baked)
export function railGeo(path, off, w, h, y) {
  const g1 = strip(path, off - w / 2, off + w / 2, y + h), side = (o) => {
    const pos = [], idx = [], P = path.P, n = P.length;
    for (let i = 0; i < n + (path.closed ? 1 : 0); i++) {
      const p = P[i % n], q = P[(i + 1) % n], r = P[(i - 1 + n) % n], dx = q.x - r.x, dz = q.z - r.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      pos.push(p.x + nx * o, y, p.z + nz * o, p.x + nx * o, y + h, p.z + nz * o);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  g1.deleteAttribute('uv');
  return [g1, side(off - w / 2), side(off + w / 2)];
}

// ------------------------------------------------------------------ textures drawn once
const texCache = new Map();
export function canvasTex(key, w, h, draw, repeat = false) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; }
  texCache.set(key, t); return t;
}
// the ballast and ties of O-scale track: 1 m of it, ties 2.6 m long at 0.6 m spacing (real), so 1/48
export const ballastTex = () => canvasTex('ballast', 1024, 64, (g, w, h) => {
  const rnd = mulberry32(7);
  g.fillStyle = '#7c7568'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 90 + rnd() * 80 | 0; g.fillStyle = `rgb(${v},${v - 6},${v - 14})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  const n = Math.round(1 / (0.6 / 48)), pitch = w / n;                      // 80 ties a metre
  for (let i = 0; i < n; i++) { const x = i * pitch + pitch * 0.2; g.fillStyle = i % 3 ? '#4a3a2c' : '#55432f'; g.fillRect(x, h * 0.12, pitch * 0.42, h * 0.76); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + pitch * 0.38, h * 0.12, pitch * 0.06, h * 0.76); }
}, true);
const backdropTex = (kind) => canvasTex('backdrop|' + kind, 4096, 512, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#6fa6d8'); sky.addColorStop(0.75, '#cfe3f1'); sky.addColorStop(1, '#e9f1f4');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const rnd = mulberry32(kind === 'air' ? 31 : 17);
  for (let i = 0; i < 16; i++) { const x = rnd() * w, y = 40 + rnd() * 140, r = 30 + rnd() * 50; g.fillStyle = 'rgba(255,255,255,.75)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + k * r * 0.7, y + Math.sin(k * 2.1) * 8, r, r * 0.45, 0, 0, Math.PI * 2); g.fill(); } }
  const ridge = (base, amp, col, seed) => { const r2 = mulberry32(seed); g.fillStyle = col; g.beginPath(); g.moveTo(0, h); let y = base; for (let x = 0; x <= w; x += 16) { y += (r2() - 0.5) * amp; y = Math.max(base - amp * 3, Math.min(base + amp * 2, y)); g.lineTo(x, y); } g.lineTo(w, h); g.fill(); };
  if (kind === 'air') { ridge(400, 8, '#9db6c4', 3); ridge(440, 6, '#7f9a74', 4);
    g.fillStyle = '#8aa0b0'; for (let i = 0; i < 40; i++) { const x = 1200 + rnd() * 1700, bw = 30 + rnd() * 60, bh = 40 + rnd() * 160; g.fillRect(x, 440 - bh, bw, bh); }
  } else { ridge(300, 30, '#8fa7bd', 5); ridge(360, 22, '#6f8f8c', 6); ridge(420, 12, '#5f7f4a', 8); }
});
export const runwayTex = () => canvasTex('runway', 4096, 128, (g, w, h) => {       // 3,000 m x 45 m at 1:150 is drawn on the strip
  g.fillStyle = '#3b3d41'; g.fillRect(0, 0, w, h);
  const rnd = mulberry32(11); for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(rnd() * w, rnd() * h, 3, 2); }
  g.fillStyle = '#f2f2f2';
  g.fillRect(0, 6, w, 3); g.fillRect(0, h - 9, w, 3);                       // edge lines
  for (let x = 220; x < w - 220; x += 70) g.fillRect(x, h / 2 - 2, 38, 4);  // centreline dashes
  for (const e of [0, 1]) {
    const x0 = e ? w - 70 : 12;
    for (let k = 0; k < 8; k++) g.fillRect(x0, 14 + k * 13.5 - (k > 3 ? -6 : 0), 56, 7);      // the "piano keys"
    g.save(); g.translate(e ? w - 120 : 120, h / 2); g.rotate(e ? -Math.PI / 2 : Math.PI / 2); g.font = 'bold 44px Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e ? '09' : '27', 0, 0); g.restore();
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) g.fillRect(e ? w - 220 - k * 70 : 180 + k * 70, h / 2 + s * 30 - 4, 40, 8);   // touchdown zone bars
    for (const s of [-1, 1]) g.fillRect(e ? w - 500 : 440, h / 2 + s * 28 - 8, 60, 16);                                                // aiming point
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 0; i < 30; i++) g.fillRect(300 + rnd() * 600, h / 2 - 20 + rnd() * 40, 80, 3);         // tyre marks
});

// ------------------------------------------------------------------ the table a layout stands on
// In the bay's frame: the walkway is toward -x. Returns { L (a group at the table top's centre), hx, hz, top }.
function layoutTable(bay, host, o) {
  const { x0, x1, z0, z1 } = bay, { box, block, lights, glass, group } = host;
  const xc = (x0 + x1) / 2 + 0.15, zc = (z0 + z1) / 2, hx = (x1 - x0) / 2 - 0.45, hz = (z1 - z0) / 2 - 0.5, top = FLOOR + 0.95;
  box(hx * 2 + 0.06, 0.9, hz * 2 + 0.06, 0x1d2a22, xc, FLOOR + 0.45, zc);                         // the cabinet (dark green, like a museum case)
  box(0.02, 0.18, hz * 2 + 0.08, o.trim, xc - hx - 0.04, top - 0.12, zc);                          // fascia trim
  box(hx * 2 + 0.1, 0.03, 0.04, o.trim, xc, top - 0.12, zc - hz - 0.04); box(hx * 2 + 0.1, 0.03, 0.04, o.trim, xc, top - 0.12, zc + hz + 0.04);
  box(0.05, 0.05, hz * 2 + 0.1, 0x9aa1aa, xc - hx - 0.06, FLOOR + 0.1, zc);                         // kick plate
  // a low glass guard round the front and the ends, so hands stay off; a steel cap rail on it
  for (const [gx, gz, w, d] of [[xc - hx - 0.03, zc, 0.02, hz * 2 + 0.06], [xc, zc - hz - 0.03, hx * 2 + 0.06, 0.02], [xc, zc + hz + 0.03, hx * 2 + 0.06, 0.02]]) {
    glass.push({ geo: B(w, 0.28, d), color: 0xffffff, x: gx, y: top + 0.14, z: gz });
    box(Math.max(w, 0.04), 0.02, Math.max(d, 0.04), 0x9aa1aa, gx, top + 0.29, gz);
  }
  block(xc, zc, hx + 0.08, hz + 0.08, top + 0.3);
  // the backdrop: a painted sky and far hills along the back, and its ends
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(hz * 2 + 0.06, 1.5), new THREE.MeshBasicMaterial({ map: backdropTex(o.backdrop), toneMapped: false }));
  bd.position.set(xc + hx + 0.02, top + 0.75, zc); bd.rotation.y = -Math.PI / 2; (group.userData.detail || group).add(bd);
  box(0.04, 1.55, hz * 2 + 0.1, 0x1d2a22, xc + hx + 0.06, top + 0.75, zc);
  // a valance with lights over the front, and the name on it
  box(0.5, 0.5, hz * 2 + 0.3, 0x1d2a22, xc - hx + 0.05, FLOOR + 3.15, zc);
  for (let z = zc - hz + 0.6; z < zc + hz; z += 1.6) lights.push({ geo: B(0.3, 0.03, 0.9), color: 0xfff3dc, x: xc - hx + 0.15, y: FLOOR + 2.96, z });
  for (const s of [-1, 1]) box(0.06, 3.15 - 1.4, 0.06, 0x2b2f36, xc - hx + 0.05, FLOOR + 1.4 + (3.15 - 1.4) / 2, zc + s * (hz + 0.1));
  sign(group, o.name, '#1d2a22', o.fg, Math.min(hz * 1.6, o.name.length * 0.24 + 1), 0.46, xc - hx - 0.205, FLOOR + 3.15, zc, -Math.PI / 2, { lit: true, px: 2048, sub: o.sub });
  const L = new THREE.Group(); L.position.set(xc, top, zc); (group.userData.detail || group).add(L);
  return { L, hx, hz, top, xc, zc };
}
// lights that only the layout uses, so the little things read in the hall's flat light
function layoutLights(L, hz) {
  const hemi = new THREE.HemisphereLight(0xfff6e6, 0x3a4a30, 0.0);   // (kept off: the hall lights it; here for the night)
  void hemi; void L; void hz;
}

// ------------------------------------------------------------------ THE MODEL RAILWAY (O scale, 1:48)
export function buildTrainLayout(bay, host) {
  const K = 1 / 48;
  const T = layoutTable(bay, host, { name: 'WHISTLE STOP MODEL RAILROAD', sub: 'O SCALE · 1:48 · TWO TRAINS RUNNING', fg: '#f0e6c8', trim: 0xd9b13b, backdrop: 'rail' });
  const { L, hx, hz } = T, rnd = mulberry32(48);
  const parts = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => parts.push({ geo, color, x, y, z, ry, rx, rz, sx, sy, sz });
  // ground: grass, with patches of field colour
  P(B(hx * 2, 0.03, hz * 2), 0x6b8a42, 0, -0.015, 0);
  for (let k = 0; k < 70; k++) P(B(0.2 + rnd() * 0.5, 0.002, 0.2 + rnd() * 0.5), [0x62803c, 0x77964a, 0x6f8e40, 0x5d7a3a][k % 4], -hx + 0.3 + rnd() * (hx * 2 - 0.6), 0.001, -hz + 0.3 + rnd() * (hz * 2 - 0.6), rnd() * 3);
  const R1 = Math.min(1.8, hx - 0.25), R2 = R1 - 0.11, A = hz - R1 - 0.3;           // the two track centre lines: a stadium, half-straight A
  const stadium = (r) => { const pts = []; const seg = 64;
    for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + (i / seg) * Math.PI; pts.push({ x: r * Math.sin(a), z: A + r * Math.cos(a) }); }
    for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 + (i / seg) * Math.PI; pts.push({ x: r * Math.sin(a), z: -A + r * Math.cos(a) }); }
    return pts; };
  const outer = samplePath(stadium(R1), true, 0.02), inner = samplePath(stadium(R2), true, 0.02);
  // track: ballast with ties (one textured strip), then the two rails of each line
  const gauge = 1.435 * K, tieHalf = 1.3 * K;
  const ballastMat = new THREE.MeshStandardMaterial({ map: ballastTex(), roughness: 0.95 });
  for (const path of [outer, inner]) {
    const g = strip(path, -tieHalf - 0.012, tieHalf + 0.012, 0.004, 1); const m = new THREE.Mesh(g, ballastMat); m.receiveShadow = true; L.add(m);
    for (const s of [-1, 1]) for (const rg of railGeo(path, s * gauge / 2, 0.003, 0.0045, 0.0045)) parts.push({ geo: rg, color: 0x8b8378 });
  }
  P(B(0.01, 0.002, 0.01), 0x000000, 0, -1, 0);                                       // (keeps mergeParts happy if a list is short)
  // ---- the mountain over the right-hand curve, with a tunnel mouth on each line, and a cutting leading in ----
  const zP = A - 0.05;                                                                // the portals stand on the straights here
  {
    const z0 = A - 0.7, z1 = hz, x0 = -hx, x1 = hx, NX = 44, NZ = 30;
    const H = (x, z) => {
      let h = 0.95 * Math.exp(-((x - 0.2) ** 2) / 2.2 - ((z - (A + 0.9)) ** 2) / 1.1) + 0.35 * Math.exp(-((x + 1.0) ** 2) / 0.4 - ((z - (A + 0.4)) ** 2) / 0.6);
      h += 0.04 * Math.sin(x * 7.1 + z * 3.3) + 0.03 * Math.sin(x * 13 - z * 9);
      h *= smooth(z0, A - 0.12, z);                                                   // rises steeply to the tunnel mouths
      for (const r of [R1, R2]) for (const sx of [-1, 1]) { const d = Math.abs(x - sx * r); if (z < zP) h = Math.min(h, 0.012 + Math.max(0, d - 0.05) * 1.6); }   // the cutting
      h *= smooth(0, 0.18, Math.min(x - x0, x1 - x, z1 - z));                         // down to the table's edges
      return Math.max(0, h);
    };
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = x0 + (x1 - x0) * i / NX, z = z0 + (z1 - z0) * j / NZ, h = H(x, z);
      pos.push(x, h, z);
      const n = 0.5 + 0.5 * Math.sin(x * 41 + z * 23);
      if (h > 0.62) c.setHex(0xeef0f2); else if (h > 0.3) c.setHex(n > 0.5 ? 0x7d756a : 0x6b6459); else if (h > 0.02) c.setHex(n > 0.4 ? 0x4f6b31 : 0x5a7738); else c.setHex(0x6b8a42);
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, d = a + NX + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, PART_MAT); m.receiveShadow = true; m.castShadow = true; L.add(m);
    // stone portals: a face with an arched dark mouth, on each line at each side
    for (const r of [R1, R2]) for (const sx of [-1, 1]) {
      const x = sx * r;
      P(B(0.2, 0.2, 0.03), 0x8a8276, x, 0.1, zP + 0.015);
      P(B(0.085, 0.11, 0.032), 0x0b0c0e, x, 0.055, zP + 0.014);
      P(CY(0.0425, 0.0425, 0.032, 16, 1, false, 0, Math.PI), 0x0b0c0e, x, 0.11, zP + 0.014, 0, Math.PI / 2, -Math.PI / 2);
      P(B(0.22, 0.02, 0.04), 0x9a9286, x, 0.2, zP + 0.015);
    }
    // pines on the slopes
    for (let k = 0; k < 70; k++) {
      const x = x0 + 0.2 + rnd() * (x1 - x0 - 0.4), z = A - 0.3 + rnd() * (hz - A + 0.1), h = H(x, z);
      if (h < 0.03 || h > 0.55) continue;
      if ([R1, R2].some((r) => Math.abs(Math.abs(x) - r) < 0.08) && z < zP + 0.1) continue;
      const s = 0.7 + rnd() * 0.6; P(new THREE.ConeGeometry(0.045 * s, 0.16 * s, 7), rnd() < 0.5 ? 0x2f4f2a : 0x3a5a30, x, h + 0.08 * s, z);
    }
  }
  // ---- the town at the left end, inside the loop: streets, houses, brick blocks, a church, the station ----
  const townZ0 = -A + 0.2, townZ1 = -A + 3.1;
  P(B(0.08, 0.004, townZ1 - townZ0), 0x55575c, -0.6, 0.002, (townZ0 + townZ1) / 2);   // main street
  P(B(0.08, 0.004, townZ1 - townZ0), 0x55575c, 0.55, 0.002, (townZ0 + townZ1) / 2);
  for (const z of [townZ0 + 0.6, townZ0 + 1.7, townZ0 + 2.6]) P(B(1.6, 0.004, 0.07), 0x55575c, 0, 0.002, z);
  const house = (x, z, w, d, h, wall, roof, ry = 0) => {
    P(B(w, h, d), wall, x, h / 2, z, ry);
    const rg = new THREE.CylinderGeometry(0.001, w * 0.62, h * 0.55, 4, 1); P(rg, roof, x, h + h * 0.27, z, ry + Math.PI / 4, 0, 0, 1, 1, d / w);
    for (let k = 0; k < 3; k++) P(B(w * 0.18, h * 0.22, 0.004), 0x23303c, x - w * 0.3 + k * w * 0.3, h * 0.6, z - d / 2 - 0.002, ry);   // windows
  };
  const WALLS = [0xe8dcc4, 0xc9b28a, 0xd6d0c4, 0xb9c4c9, 0xe4c9a8, 0xa9b89a], ROOFS = [0x5a3a2c, 0x3a3f46, 0x7a4a32, 0x46503a];
  for (let k = 0; k < 18; k++) {
    const col = k % 3, row = (k / 3) | 0, x = -1.15 + col * 0.42 + (col > 0 ? 0.14 : 0) + (col > 1 ? 0.3 : 0), z = townZ0 + 0.18 + row * 0.47;
    if (z > townZ1 - 0.1) continue;
    if (col === 1 && row === 2) {                                                      // the church: nave and steeple
      P(B(0.16, 0.13, 0.3), 0xe9e6de, x, 0.065, z); P(new THREE.CylinderGeometry(0.001, 0.12, 0.08, 4), 0x46503a, x, 0.17, z, Math.PI / 4, 0, 0, 1, 1, 1.9);
      P(B(0.08, 0.26, 0.08), 0xe9e6de, x, 0.13, z - 0.18); P(new THREE.ConeGeometry(0.06, 0.16, 4), 0x46503a, x, 0.34, z - 0.18, Math.PI / 4);
      continue;
    }
    if (col === 2 && row < 2) {                                                        // brick blocks of shops, three storeys
      const h = 0.2 + rnd() * 0.1; P(B(0.3, h, 0.34), [0x8e4a35, 0x7a4030, 0x9c5a3c][row], x, h / 2, z);
      for (let f = 0; f < 3; f++) for (let w = 0; w < 4; w++) P(B(0.04, 0.035, 0.004), 0x1c2630, x - 0.11 + w * 0.073, 0.05 + f * 0.065, z - 0.172);
      P(B(0.31, 0.012, 0.35), 0x3a3f46, x, h + 0.006, z); P(B(0.3, 0.02, 0.02), [0x1f4d7a, 0xc8102e, 0x2e7d46][row], x, 0.045, z - 0.18);
      continue;
    }
    house(x, z, 0.16 + rnd() * 0.06, 0.18 + rnd() * 0.06, 0.08 + rnd() * 0.05, WALLS[k % WALLS.length], ROOFS[k % ROOFS.length]);
  }
  // the station on the inner side of the front straight: a platform along the inner line, a depot, lamps, people
  const stZ = -A + 1.6, stX = -R2 + 0.12;
  P(B(0.1, 0.025, 1.3), 0xb8b2a6, stX, 0.0125, stZ); P(B(0.006, 0.026, 1.3), 0xf2c12e, stX - 0.045, 0.013, stZ);
  P(B(0.13, 0.08, 0.36), 0xc9a77a, stX + 0.14, 0.04, stZ); P(new THREE.CylinderGeometry(0.001, 0.13, 0.05, 4), 0x5a3a2c, stX + 0.14, 0.105, stZ, Math.PI / 4, 0, 0, 1, 1, 2.9);
  P(B(0.2, 0.006, 0.6), 0x5a3a2c, stX + 0.02, 0.085, stZ);                           // the platform canopy
  for (const dz of [-0.28, 0, 0.28]) P(B(0.006, 0.06, 0.006), 0x2b2f36, stX + 0.02, 0.055, stZ + dz);
  for (const dz of [-0.55, 0.55]) { P(B(0.003, 0.08, 0.003), 0x2b2f36, stX + 0.03, 0.065, stZ + dz); P(B(0.01, 0.008, 0.01), 0xfff3c8, stX + 0.03, 0.105, stZ + dz); }
  const PEOPLE = [0xc8102e, 0x1f4d7a, 0xf2c12e, 0x2e7d46, 0x5a2f8f, 0xe8e2d4, 0x17181b];
  for (let k = 0; k < 14; k++) { const z = stZ - 0.55 + rnd() * 1.1, x = stX - 0.02 + rnd() * 0.05, c = PEOPLE[k % PEOPLE.length]; P(CY(0.006, 0.007, 0.026, 6), c, x, 0.038, z); P(new THREE.SphereGeometry(0.005, 6, 4), 0xe0b184, x, 0.056, z); }
  // the farm country in the middle: fields, a barn and silo, a lake, rows of trees, a road with a level crossing
  const FIELDS = [0x8a9a3a, 0xb9a34a, 0x6f8a32, 0xa88b52, 0x7e9a42];
  for (let k = 0; k < 6; k++) { const z = -A + 3.4 + k * 0.62; if (z > A - 1.1) break; P(B(0.95, 0.004, 0.56), FIELDS[k % FIELDS.length], 0.55, 0.003, z); for (let r = 0; r < 9; r++) P(B(0.9, 0.003, 0.012), 0x55602a, 0.55, 0.006, z - 0.24 + r * 0.06); }
  const barnZ = -A + 4.6;
  P(B(0.22, 0.14, 0.3), 0x9c2a22, -0.35, 0.07, barnZ); P(new THREE.CylinderGeometry(0.001, 0.17, 0.08, 4), 0x46484c, -0.35, 0.18, barnZ, Math.PI / 4, 0, 0, 1, 1, 1.4);
  P(CY(0.05, 0.05, 0.3, 14), 0xc9ced4, -0.13, 0.15, barnZ - 0.1); P(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xb9bec5, -0.13, 0.3, barnZ - 0.1);
  // the lake (a dark glossy disc with a sandy shore)
  const lakeZ = A - 2.0;
  P(CY(0.62, 0.62, 0.006, 32), 0xc9b890, -0.15, 0.003, lakeZ, 0, 0, 0, 1, 1, 0.75);
  const lake = new THREE.Mesh(new THREE.CircleGeometry(0.56, 40), new THREE.MeshStandardMaterial({ color: 0x2f5d74, roughness: 0.08, metalness: 0.3 }));
  lake.rotation.x = -Math.PI / 2; lake.scale.set(1, 0.75, 1); lake.position.set(-0.15, 0.0075, lakeZ); L.add(lake);
  P(B(0.03, 0.006, 0.25), 0x8a6a4a, -0.6, 0.009, lakeZ + 0.1);                       // a jetty, and a rowing boat
  P(B(0.035, 0.012, 0.09), 0xc8102e, -0.5, 0.013, lakeZ + 0.22, 0.4);
  // the road from the front of the table, over both lines on a level crossing, to the farm
  const rdZ = -A + 3.25;
  P(B(hx - 0.02, 0.004, 0.09), 0x4b4d52, -hx / 2 - 0.01, 0.003, rdZ); P(B(hx * 0.9, 0.004, 0.09), 0x4b4d52, hx * 0.45 - 0.1, 0.003, rdZ);
  for (let x = -hx + 0.1; x < hx - 0.2; x += 0.12) if (Math.abs(Math.abs(x) - R1) > 0.18) P(B(0.05, 0.0045, 0.004), 0xf2f2f2, x, 0.0055, rdZ);
  for (const sx of [-1, 1]) {                                                          // crossings: planks between the rails, crossbucks, gates
    for (const r of [R1, R2]) P(B(0.07, 0.006, 0.1), 0x6e5a44, sx * r, 0.0075, rdZ);
    const xo = sx * (R1 + (sx < 0 ? -1 : 1) * 0.09);
    for (const dz of [-1, 1]) {
      const x = sx < 0 ? -R1 - 0.09 : R2 - 0.09, xx = dz < 0 ? x : (sx < 0 ? -R2 + 0.09 : R1 + 0.09);
      P(B(0.004, 0.08, 0.004), 0xe9e9e9, xx, 0.04, rdZ + dz * 0.065);
      P(B(0.004, 0.012, 0.05), 0xf2f2f2, xx, 0.07, rdZ + dz * 0.065, 0, 0.6); P(B(0.004, 0.012, 0.05), 0xf2f2f2, xx, 0.07, rdZ + dz * 0.065, 0, -0.6);
      P(new THREE.SphereGeometry(0.005, 6, 4), 0xd61c1c, xx, 0.055, rdZ + dz * 0.065 - 0.006);
      P(B(0.003, 0.004, 0.1), 0xf2f2f2, xx, 0.03, rdZ + dz * 0.03);                    // the gate arm, raised
    }
    void xo;
  }
  // trees: along the back, in clumps round the farms and the town
  for (let k = 0; k < 160; k++) {
    const x = -hx + 0.1 + rnd() * (hx * 2 - 0.2), z = -hz + 0.12 + rnd() * (A - 0.9 + hz);
    if ([R1, R2].some((r) => Math.abs(Math.abs(x) - r) < 0.1) && Math.abs(z) < A + 0.05) continue;   // off the track
    if (Math.abs(z) > A && Math.hypot(Math.abs(x), Math.abs(z) - A) > R2 - 0.1 && Math.hypot(Math.abs(x), Math.abs(z) - A) < R1 + 0.1) continue;
    if (z > townZ0 - 0.1 && z < townZ1 && x > -1.35 && x < 1.0) continue;                // the town
    if (z > -A + 3.1 && z < A - 1.0 && x > 0.0 && x < 1.1) continue;                     // the fields
    if (Math.hypot(x + 0.15, (z - lakeZ) / 0.75) < 0.66) continue;
    if (Math.abs(z - rdZ) < 0.1) continue;
    if (z > A - 0.75) continue;                                                           // (the mountain has its own)
    const s = 0.7 + rnd() * 0.7, kind = rnd();
    P(CY(0.006 * s, 0.008 * s, 0.05 * s, 5), 0x5a4030, x, 0.025 * s, z);
    if (kind < 0.55) P(new THREE.IcosahedronGeometry(0.05 * s, 0), [0x3f6a2a, 0x4f7a32, 0x5a8238][k % 3], x, 0.085 * s, z, rnd() * 3, 0, 0, 1, 1.15, 1);
    else P(new THREE.ConeGeometry(0.04 * s, 0.14 * s, 7), 0x2f5a2a, x, 0.11 * s, z);
  }
  // parked cars in the town and at the station (the game's own road cars, at 1:48)
  const carsG = new THREE.Group();
  [['sedan', 0xb3161c, -0.6, townZ0 + 0.3, 0], ['electric', 0xe9e9e6, -0.6, townZ0 + 0.95, Math.PI], ['pickup', 0x2d5fa8, 0.55, townZ0 + 1.25, 0], ['suv', 0x23324a, 0.55, townZ0 + 2.2, Math.PI],
    ['taxi', 0xf2c12e, stX + 0.3, stZ - 0.3, Math.PI / 2], ['coupe', 0x2b6b3a, -1.1, rdZ, Math.PI / 2]].forEach(([type, color, x, z, yaw]) => {
    const c = buildRoadCar({ type, color, static: true }); c.scale.setScalar(K); c.position.set(x, 0.004, z); c.rotation.y = yaw; carsG.add(c);
  });
  const bakedCars = bake(carsG); L.add(bakedCars);
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; L.add(m);
  // ---- the trains: the game's own models at 1:48, baked ----
  const trainOf = (makers) => makers.map((mk) => {
    const car = mk(); const g = new THREE.Group(); g.add(car.group); g.scale.setScalar(K);
    const b = bake(g); const w = new THREE.Group(); w.add(b); L.add(w);
    return { obj: w, len: car.length * K, bs: (car.bogieSpacing || car.length * 0.7) * K };
  });
  const trains = [
    { path: outer, s: outer.total - 4.2, v: 0.42, dir: 1, cars: trainOf([() => buildFUnitIn({ body: 0xc9ced4, accent: 0xb3261e, number: '19' }), () => buildCoachIn({ body: 0xc9ced4 }), () => buildCoachIn({ body: 0xc9ced4, dome: true }), () => buildCoachIn({ body: 0xc9ced4 })]) },
    { path: inner, s: inner.total / 2 - 1.5, v: 0.3, dir: -1, cars: trainOf([() => buildRoadDiesel({ color: 0xf2c12e, accent: 0x17181b, number: '4412' }), () => buildBoxcar(0x7a3b2e), () => buildTankCar(0x1b1d21), () => buildGondola(0x3d4a5c), () => buildBoxcar(0x2e5a7a), () => buildCaboose(0xb3261e)]) },
  ];
  const a = {}, b = {};
  const place = (tr) => {
    let s = tr.s;
    for (const c of tr.cars) {
      const sc = s - tr.dir * c.len / 2, f = sc + tr.dir * c.bs / 2, r = sc - tr.dir * c.bs / 2;
      tr.path.at(f, a); tr.path.at(r, b);
      c.obj.position.set((a.x + b.x) / 2, 0.009, (a.z + b.z) / 2);
      c.obj.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
      s -= tr.dir * (c.len + 0.6 * K);
    }
  };
  for (const tr of trains) place(tr);
  let shown = true;
  return {
    trains,
    avoid: [[bay.x0, bay.x1, bay.z0, bay.z1]], view: { x: T.xc, z: T.zc, y: T.top, hx: T.hx, hz: T.hz },
    spots: [{ x: T.xc - T.hx - 0.9, z: T.zc, r: 3.2, label: '🚂 The Whistle Stop model railroad: O scale, 1:48. The trains are in the shop next door.', use: (ctx) => ctx.toast('🚂 Two trains run all day: the Super Chief on the outside line and a freight on the inside, through the tunnel and past the town. The real ones are for sale in the train shop next door.', 6000) }],
    update(dt, near, viewer) {
      const want = near;
      if (want !== shown) { shown = want; for (const tr of trains) for (const c of tr.cars) c.obj.visible = want; }
      if (!want) return;
      for (const tr of trains) { tr.s += tr.dir * tr.v * Math.min(dt, 0.1); place(tr); }
    },
  };
}

// ------------------------------------------------------------------ THE MODEL AIRPORT (1:150)
const MINI_LIVERIES = [
  { name: 'TCNM Airways', body: 0xf2efe6, belly: 0xc9ccd2, cheat: 0x1f4d7a, tail: 0x1f4d7a, label: 'TCNM', emblem: '✈', fg: '#f0e6c8' },
  { name: 'Jack Air', body: 0xf6f7f9, belly: 0xd0d3d8, cheat: 0xd93b2f, tail: 0xd93b2f, label: 'JACK', emblem: '★', fg: '#ffffff' },
  { name: 'Lone Star Air', body: 0xf6f7f9, belly: 0xb8c0cc, cheat: 0x14315e, tail: 0x14315e, label: '', emblem: '★', fg: '#ffffff' },
  { name: 'Sunliner', body: 0xf8f5ee, belly: 0xd8d2c4, cheat: 0xf2932e, tail: 0xf2932e, label: 'SUN', emblem: '☀', fg: '#3a2a12' },
  { name: 'Gulf Streamer', body: 0xf0faf8, belly: 0xc8d8d4, cheat: 0x20a090, tail: 0x20a090, label: 'GULF', emblem: '~', fg: '#ffffff' },
  { name: 'Silver Arrow', body: 0xc8ccd2, belly: 0xa9aeb6, cheat: 0xc0202e, tail: 0xc0202e, label: 'ARROW', emblem: '➤', fg: '#ffffff' },
];
const jetType = (name) => (JET_TYPES.find((t) => t.typeName === name) || JET_TYPES[0]).spec;
export function buildPlaneLayout(bay, host) {
  const K = 1 / 150;
  const T = layoutTable(bay, host, { name: 'JETWAY MODEL AIRPORT', sub: 'SCALE 1:150 · WATCH THEM TAKE OFF', fg: '#9fe6ff', trim: 0x2a5bd7, backdrop: 'air' });
  const { L, hx, hz } = T, rnd = mulberry32(150);
  const parts = [];
  const P = (geo, color, x, y, z, ry = 0, rx = 0, rz = 0) => parts.push({ geo, color, x, y, z, ry, rx, rz });
  P(B(hx * 2, 0.03, hz * 2), 0x6f8a45, 0, -0.015, 0);                                       // grass
  for (let k = 0; k < 40; k++) P(B(0.3 + rnd() * 0.6, 0.002, 0.3 + rnd() * 0.6), rnd() < 0.5 ? 0x66803f : 0x789450, -hx + rnd() * hx * 2, 0.001, -hz + rnd() * hz * 2, rnd() * 3);
  // the runway along the front, its shoulders, and the approach lights at each end
  const rwX = -hx + 0.42, rwW = 45 * K * 1.6, rwL = hz * 2 - 0.7;
  P(B(rwW + 0.06, 0.004, rwL + 0.08), 0x8a8a7e, rwX, 0.002, 0);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(rwL, rwW), new THREE.MeshStandardMaterial({ map: runwayTex(), roughness: 0.85 }));
  rw.rotation.set(-Math.PI / 2, 0, Math.PI / 2); rw.position.set(rwX, 0.0045, 0); rw.receiveShadow = true; L.add(rw);
  for (const e of [-1, 1]) for (let k = 1; k <= 5; k++) { P(B(0.008, 0.008, 0.008), 0xfff4c8, rwX, 0.006, e * (rwL / 2 + k * 0.05)); }
  // the parallel taxiway and its links, with the yellow centre line
  const twX = rwX + 0.32, twW = 23 * K * 1.6;
  P(B(twW, 0.004, rwL - 0.4), 0x55575c, twX, 0.0025, 0); P(B(0.003, 0.0045, rwL - 0.4), 0xf2c12e, twX, 0.0035, 0);
  for (const z of [-rwL / 2 + 0.25, -1.2, 1.6, rwL / 2 - 0.25]) { P(B(twX - rwX, 0.004, twW), 0x55575c, (rwX + twX) / 2, 0.0028, z); P(B(twX - rwX, 0.0045, 0.003), 0xf2c12e, (rwX + twX) / 2, 0.0036, z); }
  // the apron and the terminal: a long low building with a glass front, jet bridges to six gates, the tower
  const apX0 = twX + twW / 2 + 0.03, apX1 = apX0 + 1.05, apZ0 = -3.6, apZ1 = 3.6;
  P(B(apX1 - apX0, 0.004, apZ1 - apZ0), 0x9a9b97, (apX0 + apX1) / 2, 0.003, (apZ0 + apZ1) / 2);
  P(B(0.32, 0.0045, apZ1 - apZ0 + 0.4), 0x55575c, apX0 - 0.0, 0.0031, 0);
  const tX = apX1 + 0.22;
  P(B(0.42, 0.1, apZ1 - apZ0 - 0.2), 0xe6e4de, tX, 0.05, 0); P(B(0.44, 0.012, apZ1 - apZ0 - 0.18), 0x8a8f96, tX, 0.106, 0);
  P(B(0.006, 0.05, apZ1 - apZ0 - 0.3), 0x2e4a5e, tX - 0.212, 0.06, 0);                     // glass front
  for (let z = apZ0; z <= apZ1; z += 0.5) P(B(0.004, 0.1, 0.006), 0x8a8f96, tX - 0.214, 0.05, z);
  const gates = [-3.0, -1.9, -0.8, 0.3, 1.4, 2.5];
  const jetsG = new THREE.Group();
  const types = ['Airliner', 'Widebody', 'Airliner', 'Jumbo', 'Regional Jet', 'Airliner'];
  gates.forEach((z, k) => {
    P(B(0.18, 0.016, 0.022), 0xd8dbe0, tX - 0.3, 0.032, z + 0.08, 0.2);                    // the jet bridge, and its leg
    P(B(0.006, 0.026, 0.006), 0x8a8f96, tX - 0.37, 0.013, z + 0.1);
    P(B(0.003, 0.0045, 0.5), 0xf2c12e, tX - 0.62, 0.0036, z);                                // lead-in line
    const spec = jetType(types[k]), jet = buildJetliner(spec, MINI_LIVERIES[k % MINI_LIVERIES.length]);
    jet.scale.setScalar(K); jet.position.set(tX - 0.32 - spec.L * K / 2 - 0.02, 0.0045, z); jet.rotation.y = -Math.PI / 2; jetsG.add(jet);
    P(B(0.022, 0.012, 0.012), 0xf2c12e, tX - 0.42, 0.01, z - 0.2);                          // a tug, and a cart of bags
    P(B(0.02, 0.01, 0.03), 0x8a8f96, tX - 0.42, 0.009, z - 0.24);
  });
  L.add(bake(jetsG));
  P(CY(0.03, 0.04, 0.38, 14), 0xdfe2e6, tX + 0.1, 0.19, apZ0 - 0.45); P(CY(0.07, 0.05, 0.06, 16), 0x2e4a5e, tX + 0.1, 0.41, apZ0 - 0.45); P(CY(0.075, 0.075, 0.01, 16), 0xe6e4de, tX + 0.1, 0.445, apZ0 - 0.45);   // tower
  P(new THREE.SphereGeometry(0.012, 10, 8), 0xf4f4f4, tX + 0.1, 0.46, apZ0 - 0.45);
  // the hangar and the cargo shed at the far end, the car park and the road in behind the terminal
  P(B(0.5, 0.16, 0.6), 0xc9cdd2, tX - 0.1, 0.08, apZ1 + 0.75); P(CY(0.3, 0.3, 0.6, 18, 1, false, 0, Math.PI), 0xb9bec5, tX - 0.1, 0.16, apZ1 + 0.75, 0, Math.PI / 2, Math.PI / 2);
  P(B(0.004, 0.13, 0.5), 0x3a3f46, tX - 0.352, 0.07, apZ1 + 0.75);
  P(B(0.32, 0.004, apZ1 - apZ0), 0x4b4d52, hx - 0.25, 0.003, 0);
  for (let k = 0; k < 40; k++) P(B(0.03, 0.012, 0.014), [0xb3161c, 0xe9e9e6, 0x1d1f24, 0x2d5fa8, 0x8a8f96][k % 5], hx - 0.3 + (k % 2) * 0.1, 0.009, -3.3 + (k >> 1) * 0.33);
  // trees and the airport fence along the back
  for (let k = 0; k < 90; k++) {
    const x = hx - 0.06 - rnd() * 0.12, z = -hz + 0.1 + rnd() * (hz * 2 - 0.2), s = 0.6 + rnd() * 0.6;
    if (Math.abs(z) < apZ1 + 1.1 && x < hx - 0.1) continue;
    P(new THREE.IcosahedronGeometry(0.035 * s, 0), [0x3f6a2a, 0x4f7a32][k % 2], x, 0.04 * s, z);
  }
  for (let z = -hz + 0.1; z < hz - 0.05; z += 0.1) P(B(0.002, 0.016, 0.002), 0x8a8f96, rwX - rwW / 2 - 0.1, 0.008, z);
  P(B(0.001, 0.012, hz * 2 - 0.2), 0x9aa1aa, rwX - rwW / 2 - 0.1, 0.01, 0);
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; L.add(m);

  // ---- the two jets that fly: taxi out, take off to the +z end, turn over the back, fly back, turn, land, taxi in ----
  // A closed path with a speed at every point; both jets follow it half a circuit apart in time, so they never meet.
  const yAir = 0.95, zA = rwL / 2, zB = -rwL / 2;
  const route = [
    { x: twX, y: 0, z: 1.6, v: 0.12 }, { x: twX, y: 0, z: zB + 0.45, v: 0.12 }, { x: rwX + 0.02, y: 0, z: zB + 0.25, v: 0.08 },                       // taxi out to the hold
    { x: rwX, y: 0, z: zB + 0.35, v: 0.1 }, { x: rwX, y: 0, z: zB + 3.2, v: 0.9 }, { x: rwX, y: 0.03, z: zB + 5.0, v: 1.0 }, { x: rwX + 0.05, y: 0.3, z: zA - 1.6, v: 1.0 },   // roll, rotate, climb
    { x: rwX + 0.5, y: yAir * 0.8, z: zA + 0.4, v: 0.95 }, { x: 0.3, y: yAir, z: zA + 1.1, v: 0.9 }, { x: hx - 0.25, y: yAir, z: zA + 0.2, v: 0.9 },   // the turn at the +z end (over the table's end)
    { x: hx - 0.2, y: yAir + 0.05, z: zA - 2.2, v: 0.9 }, { x: hx - 0.2, y: yAir + 0.05, z: zB + 2.2, v: 0.9 },                                       // back along the backdrop
    { x: hx - 0.3, y: yAir, z: zB - 0.3, v: 0.85 }, { x: 0.2, y: yAir * 0.85, z: zB - 1.1, v: 0.8 }, { x: rwX - 0.3, y: yAir * 0.6, z: zB - 0.6, v: 0.75 },   // the turn at the -z end
    { x: rwX - 0.02, y: 0.38, z: zB + 1.0, v: 0.7 }, { x: rwX, y: 0.05, z: zB + 3.0, v: 0.62 }, { x: rwX, y: 0, z: zB + 3.7, v: 0.55 },              // final approach, flare, touch down
    { x: rwX, y: 0, z: 0.9, v: 0.2 }, { x: rwX + 0.05, y: 0, z: 1.45, v: 0.1 }, { x: twX - 0.03, y: 0, z: 1.6, v: 0.1 },                              // roll out and turn off
  ];
  // round the corners (Chaikin, three times) and carry the speeds along
  let pts = route;
  for (let it = 0; it < 3; it++) { const q = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], n = pts[(i + 1) % pts.length]; for (const t of [0.25, 0.75]) q.push({ x: p.x + (n.x - p.x) * t, y: p.y + (n.y - p.y) * t, z: p.z + (n.z - p.z) * t, v: p.v + (n.v - p.v) * t }); } pts = q; }
  const fine = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], n = pts[(i + 1) % pts.length], d = Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z), k = Math.max(1, Math.ceil(d / 0.02)); for (let j = 0; j < k; j++) { const t = j / k; fine.push({ x: p.x + (n.x - p.x) * t, y: p.y + (n.y - p.y) * t, z: p.z + (n.z - p.z) * t, v: p.v + (n.v - p.v) * t }); } }
  const tA = [0]; for (let i = 1; i <= fine.length; i++) { const p = fine[i - 1], n = fine[i % fine.length], d = Math.hypot(n.x - p.x, n.y - p.y, n.z - p.z); tA.push(tA[i - 1] + d / Math.max(0.05, (p.v + n.v) / 2)); }
  const loopT = tA[fine.length];
  const poseAt = (t, out) => {
    t = ((t % loopT) + loopT) % loopT; let lo = 0, hi = fine.length - 1; while (lo < hi) { const m2 = (lo + hi + 1) >> 1; if (tA[m2] <= t) lo = m2; else hi = m2 - 1; }
    const p = fine[lo], n = fine[(lo + 1) % fine.length], u = (t - tA[lo]) / Math.max(1e-6, tA[lo + 1] - tA[lo]);
    out.x = p.x + (n.x - p.x) * u; out.y = p.y + (n.y - p.y) * u; out.z = p.z + (n.z - p.z) * u;
    const n2 = fine[(lo + 6) % fine.length], p2 = fine[(lo - 6 + fine.length) % fine.length];
    out.yaw = Math.atan2(n.x - p.x, n.z - p.z); out.pitch = -Math.atan2(n.y - p.y, Math.hypot(n.x - p.x, n.z - p.z) || 1e-6);
    const y1 = Math.atan2(n2.x - fine[(lo + 3) % fine.length].x, n2.z - fine[(lo + 3) % fine.length].z), y0 = Math.atan2(fine[(lo - 3 + fine.length) % fine.length].x - p2.x, fine[(lo - 3 + fine.length) % fine.length].z - p2.z);
    let dy = y1 - y0; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    out.bank = out.y > 0.05 ? Math.max(-0.5, Math.min(0.5, -dy * 2.2)) : 0;
    return out;
  };
  const flyers = [0, 1].map((k) => {
    const spec = jetType(k ? 'Airliner' : 'Widebody'), jet = buildJetliner(spec, MINI_LIVERIES[k ? 1 : 0]);
    const g = new THREE.Group(); jet.scale.setScalar(K); g.add(jet); const b = bake(g);
    const w = new THREE.Group(); w.rotation.order = 'YXZ'; w.add(b); L.add(w);
    return { obj: w, t: k * loopT / 2 };
  });
  const q = {};
  const poseJets = () => { for (const f of flyers) { poseAt(f.t, q); f.obj.position.set(q.x, q.y + 0.0045, q.z); f.obj.rotation.set(q.pitch, q.yaw, q.bank); } };
  poseJets();
  let shown = true;
  return {
    avoid: [[bay.x0, bay.x1, bay.z0, bay.z1]], view: { x: T.xc, z: T.zc, y: T.top, hx: T.hx, hz: T.hz },
    spots: [{ x: T.xc - T.hx - 0.9, z: T.zc, r: 3.2, label: '✈ Jetway model airport, 1:150. Watch the jets take off and land.', use: (ctx) => ctx.toast('✈ Two jets fly a circuit all day: taxi out, take off, round over the back, and land. The model jets are for sale in the aeroplane shop next door.', 6000) }],
    update(dt, near, viewer) {
      const want = near;
      if (want !== shown) { shown = want; for (const f of flyers) f.obj.visible = want; }
      if (!want) return;
      for (const f of flyers) f.t += Math.min(dt, 0.1);
      poseJets();
    },
  };
}

// ------------------------------------------------------------------ THE RC TRACK (1:10 cars)
const RC_TYPES = [['coupe', 0x2a5bd7], ['pickup', 0x2e9e4f], ['super', 0xdc0000], ['roadster', 0xf2c12e]];
export function buildRcTrack(bay, host) {
  const K = 1 / 10;
  const { x0, x1, z0, z1 } = bay, { box, block, lights, glass, group } = host;
  const xc = (x0 + x1) / 2 + 0.1, zc = (z0 + z1) / 2, hx = (x1 - x0) / 2 - 0.3, hz = (z1 - z0) / 2 - 0.4;
  const detail = group.userData.detail || group;
  const parts = [];
  const P = (geo, color, x, y, z, ry = 0) => parts.push({ geo, color, x, y, z, ry });
  // the carpet floor and a raised edge, the barriers
  box(hx * 2, 0.04, hz * 2, 0x2b3a4a, xc, FLOOR + 0.02, zc);
  // the track: a rounded oval with a chicane in the back straight. Centre line, 1.1 m wide.
  const W = 1.15, cx = xc + 0.15;
  const raw = roundRect(hx - W / 2 - 0.15, hz - W / 2 - 0.15, 1.15, 16).map((p) => ({ x: cx + p.x, z: zc + p.z }));
  // the chicane: push the middle of the back straight in, as an S
  for (const p of raw) { const u = (p.z - zc) / (hz * 0.6); if (p.x > cx + 0.2 && Math.abs(u) < 1) p.x -= 0.55 * Math.exp(-u * u * 4) * Math.cos(u * Math.PI * 0.5); }
  const path = samplePath(raw, true, 0.05);
  const surf = strip(path, -W / 2, W / 2, FLOOR + 0.045, 1);
  const trackM = new THREE.Mesh(surf, new THREE.MeshStandardMaterial({ map: canvasTex('rccarpet', 256, 64, (g, w, h) => {
    g.fillStyle = '#4a4f57'; g.fillRect(0, 0, w, h); const r = mulberry32(3); for (let i = 0; i < 1500; i++) { const v = 60 + r() * 40 | 0; g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 2, w, 3); g.fillRect(0, h - 5, w, 3);
  }, true), roughness: 0.95 }));
  detail.add(trackM);
  // kerbs: red and white blocks along both edges
  for (let s = 0; s < path.total; s += 0.2) {
    const a = path.at(s), k = Math.floor(s / 0.2) % 2;
    for (const sd of [-1, 1]) P(B(0.08, 0.025, 0.2), k ? 0xd61c1c : 0xf4f4f4, a.x + Math.cos(a.yaw) * sd * (W / 2 + 0.04), FLOOR + 0.055, a.z - Math.sin(a.yaw) * sd * (W / 2 + 0.04), a.yaw);
  }
  // the infield: grass mat with a line of tyre stacks; the outer wall: white boards, blue along the top
  const inner = roundRect(hx - W - 0.35, hz - W - 0.35, 0.6, 8).map((p) => ({ x: cx + p.x, z: zc + p.z }));
  { const sh = new THREE.Shape(inner.map((p) => new THREE.Vector2(p.x - cx, -(p.z - zc)))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(cx, FLOOR + 0.043, zc); detail.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 1 }))); }
  for (let z = zc - hz + W + 0.9; z < zc + hz - W - 0.8; z += 0.5) {
    const x = cx - 0.1;
    for (let k = 0; k < 3; k++) P(CY(0.12, 0.12, 0.06, 14), 0x17181b, x, FLOOR + 0.07 + k * 0.065, z);
    P(CY(0.121, 0.121, 0.02, 14), k(z), x, FLOOR + 0.2, z);
  }
  function k(z) { return Math.round(z * 2) % 2 ? 0xd61c1c : 0xf4f4f4; }
  for (const [bx, bz, w, d] of [[xc + hx, zc, 0.05, hz * 2], [xc, zc - hz, hx * 2, 0.05], [xc, zc + hz, hx * 2, 0.05]]) { P(B(w, 0.28, d), 0xf4f4f4, bx, FLOOR + 0.14, bz); P(B(w + 0.01, 0.05, d + 0.01), 0x1f4d7a, bx, FLOOR + 0.3, bz); }
  // the front: a clear fence (the walkway is in front of it) with posts
  glass.push({ geo: B(0.02, 0.9, hz * 2), color: 0xffffff, x: xc - hx, y: FLOOR + 0.45, z: zc });
  for (let z = zc - hz; z <= zc + hz + 0.01; z += 2) P(B(0.05, 0.95, 0.05), 0x2b2f36, xc - hx, FLOOR + 0.475, z);
  P(B(0.06, 0.04, hz * 2 + 0.05), 0x2b2f36, xc - hx, FLOOR + 0.94, zc);
  block(xc - hx, zc, 0.06, hz, FLOOR + 1.0); block(xc + 0.1, zc, hx - 0.1, hz, FLOOR + 1.0);
  // the start gantry over the front straight, with five red lights
  const s0 = path.at(0);
  for (const sd of [-1, 1]) P(B(0.05, 0.75, 0.05), 0x2b2f36, s0.x + Math.cos(s0.yaw) * sd * (W / 2 + 0.12), FLOOR + 0.42, s0.z - Math.sin(s0.yaw) * sd * (W / 2 + 0.12));
  P(B(W + 0.3, 0.12, 0.06), 0x17181b, s0.x, FLOOR + 0.82, s0.z, s0.yaw + Math.PI / 2);
  const startLights = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3a0a0a })); m.position.set(s0.x + Math.sin(s0.yaw + Math.PI / 2) * 0 + Math.cos(s0.yaw) * (i - 2) * 0.09, FLOOR + 0.82, s0.z - Math.sin(s0.yaw) * (i - 2) * 0.09 - 0.035); detail.add(m); startLights.push(m); }
  const chq = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.12), new THREE.MeshStandardMaterial({ map: canvasTex('chequer', 128, 16, (g, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * 8, j * 8, 8, 8); } }) }));
  chq.rotation.set(-Math.PI / 2, 0, s0.yaw + Math.PI / 2); chq.position.set(s0.x, FLOOR + 0.047, s0.z); detail.add(chq);
  // the driver's stand on the walkway side, in the middle, with a sign
  const standX = xc - hx - 0.75, standZ = zc;
  P(B(0.9, 0.12, 1.6), 0x2b2f36, standX + 0.1, FLOOR + 0.06, standZ); P(B(0.05, 1.0, 0.05), 0x9aa1aa, standX - 0.3, FLOOR + 0.5, standZ - 0.75); P(B(0.05, 1.0, 0.05), 0x9aa1aa, standX - 0.3, FLOOR + 0.5, standZ + 0.75);
  sign(group, 'DRIVE AN RC CAR', '#ff7a00', '#17181b', 1.6, 0.36, standX - 0.3, FLOOR + 1.2, standZ, -Math.PI / 2, { lit: true, px: 1024, sub: 'press E at the stand' });
  // a screen with the lap times, on the back wall
  const scrC = document.createElement('canvas'); scrC.width = 512; scrC.height = 192; const scrTex = new THREE.CanvasTexture(scrC); scrTex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.675), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false })); scr.position.set(xc + hx - 0.02, FLOOR + 1.6, zc); scr.rotation.y = -Math.PI / 2; detail.add(scr);
  box(0.06, 0.75, 1.9, 0x17181b, xc + hx + 0.01, FLOOR + 1.6, zc);
  lights.push({ geo: B(0.3, 0.03, hz * 1.6), color: 0xfff3dc, x: xc, y: FLOOR + 3.5, z: zc });
  const m = new THREE.Mesh(mergeParts(parts), PART_MAT); m.castShadow = true; m.receiveShadow = true; detail.add(m);

  // ---- the cars ----
  const mkCar = (type, color) => { const c = buildRoadCar({ type, color, static: true }); const g = new THREE.Group(); c.scale.setScalar(K); g.add(c); const b = bake(g); const w = new THREE.Group(); w.add(b); detail.add(w); return w; };
  const ai = RC_TYPES.slice(0, 3).map(([type, color], i) => ({ obj: mkCar(type, color), s: i * path.total / 3, lane: [-0.3, 0, 0.3][i], vmax: [3.4, 3.0, 3.7][i], v: 0 }));
  const curv = (s) => { const a = path.at(s - 0.4), b = path.at(s + 0.4); let d = b.yaw - a.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d) / 0.8; };
  const tmp = {};
  const placeAi = (c) => { path.at(c.s, tmp); c.obj.position.set(tmp.x + Math.cos(tmp.yaw) * c.lane, FLOOR + 0.046, tmp.z - Math.sin(tmp.yaw) * c.lane); c.obj.rotation.y = tmp.yaw; };
  for (const c of ai) placeAi(c);
  // you: a car of your own, the RC car you bought if you have one
  let me = null, driving = false, keysDown = new Set(), lap = { t: 0, best: null, last: null, n: 0, prog: 0 }, startT = 0;
  const nearestS = (x, z, guess) => { let best = guess, bd = 1e9; for (let s = guess - 1.5; s <= guess + 1.5; s += 0.05) { path.at(s, tmp); const d = (tmp.x - x) ** 2 + (tmp.z - z) ** 2; if (d < bd) { bd = d; best = s; } } return ((best % path.total) + path.total) % path.total; };
  const drawScreen = () => {
    const g = scrC.getContext('2d'); g.fillStyle = '#0b0f14'; g.fillRect(0, 0, 512, 192);
    g.fillStyle = '#ff7a00'; g.font = 'bold 34px "Segoe UI", Verdana, sans-serif'; g.fillText('RC RACEWAY', 20, 46);
    g.fillStyle = '#ffffff'; g.font = 'bold 28px "Segoe UI", Verdana, sans-serif';
    g.fillText(driving ? `LAP ${lap.n + 1}   ${lap.t.toFixed(1)} s` : 'PRESS E AT THE STAND', 20, 100);
    g.fillStyle = '#9fe6ff'; g.fillText(`LAST ${lap.last ? lap.last.toFixed(2) : '--'}   BEST ${lap.best ? lap.best.toFixed(2) : '--'}`, 20, 150);
    scrTex.needsUpdate = true;
  };
  try { lap.best = +(localStorage.getItem('tcnm_rc_best') || 0) || null; } catch (e) { /* none */ }
  drawScreen();
  const onKey = (e) => {
    if (!driving) return;
    const down = e.type === 'keydown';
    if (down && (e.code === 'KeyE' || e.code === 'Escape') && !e.repeat) { stop(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) { if (down) keysDown.add(e.code); else keysDown.delete(e.code); e.preventDefault(); if (down) e.stopImmediatePropagation(); }
  };
  window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', onKey, true);
  function start(ctx) {
    if (driving) return;
    let pick = RC_TYPES[3];
    for (const [type, color] of RC_TYPES) void type, void color;
    const owned = ['RC Rally Car', 'RC Drift Car', 'RC Buggy', 'RC Police Car', 'RC Formula Car', 'RC Monster Truck', 'RC Stadium Truck', 'RC Rock Crawler'].find((n) => hooks.owns('shop_rc_' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_')));
    const OWN = { 'RC Rally Car': ['coupe', 0x2a5bd7], 'RC Drift Car': ['super', 0xdc0000], 'RC Buggy': ['roadster', 0xf2c12e], 'RC Police Car': ['police', 0x17181b], 'RC Formula Car': ['super', 0xc8ccd0], 'RC Monster Truck': ['pickup', 0x2e9e4f], 'RC Stadium Truck': ['pickup', 0xff7a00], 'RC Rock Crawler': ['suv', 0x6e4a2f] };
    if (owned) pick = OWN[owned];
    if (me) { detail.remove(me.obj); }
    me = { obj: mkCar(pick[0], pick[1]), x: 0, z: 0, yaw: 0, v: 0, s: 0 };
    path.at(path.total - 1.2, tmp); me.x = tmp.x; me.z = tmp.z; me.yaw = tmp.yaw; me.s = path.total - 1.2;
    driving = true; keysDown.clear(); lap.t = 0; lap.n = 0; lap.prog = 0; startT = 2.5;
    (ctx && ctx.toast ? ctx.toast : hooks.toast)(`🏎 You are driving ${owned ? 'your ' + owned : 'the yellow RC buggy'}! W/S gas and brake, A/D steer. E to stop.`, 6000);
  }
  function stop() { driving = false; keysDown.clear(); if (me) { detail.remove(me.obj); me = null; } for (const l of startLights) l.material.color.setHex(0x3a0a0a); drawScreen(); hooks.toast('🏎 You put the RC car down.', 2500); }
  let shown = true, scrT = 0;
  return {
    avoid: [[bay.x0, bay.x1, bay.z0, bay.z1]], view: { x: xc, z: zc, y: FLOOR, hx, hz },
    spots: [{ x: standX, z: standZ, r: 1.8, get label() { return driving ? '🏎 Driving: W/S gas and brake, A/D steer, E to stop' : '🏎 Press E — drive an RC car round the track'; }, use: (ctx) => start(ctx) }],
    get driving() { return driving; },
    stop,
    update(dt, near, viewer) {
      const want = near && (!viewer || Math.hypot(viewer.x - xc, viewer.z - zc) < 50);
      if (!want && driving) stop();
      if (want !== shown) { shown = want; for (const c of ai) c.obj.visible = want; }
      if (!want) return;
      dt = Math.min(dt, 0.05);
      for (const c of ai) { const vt = c.vmax * (1 - Math.min(0.55, curv(c.s) * 0.5)); c.v += Math.sign(vt - c.v) * Math.min(Math.abs(vt - c.v), 4 * dt); c.s += c.v * dt; placeAi(c); }
      if (driving && me) {
        if (startT > 0) { startT -= dt; const lit = Math.min(5, Math.floor((2.5 - startT) / 0.4) + 1); startLights.forEach((l, i) => l.material.color.setHex(startT > 0 && i < lit ? 0xff1a1a : 0x3a0a0a)); }
        const go = startT <= 0, gas = go && (keysDown.has('KeyW') || keysDown.has('ArrowUp')), brk = keysDown.has('KeyS') || keysDown.has('ArrowDown') || keysDown.has('Space');
        const steer = (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0) - (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0);
        if (gas) me.v += 7 * dt; else if (brk) me.v -= (me.v > 0 ? 12 : 3) * dt; else me.v -= Math.sign(me.v) * Math.min(Math.abs(me.v), 2.5 * dt);
        me.v = Math.max(-1.5, Math.min(5.5, me.v));
        me.yaw += steer * Math.min(1, Math.abs(me.v) / 1.2) * 2.6 * dt * Math.sign(me.v || 1);
        me.x += Math.sin(me.yaw) * me.v * dt; me.z += Math.cos(me.yaw) * me.v * dt;
        // the barriers: stay within the track's width, losing speed when you hit one
        const ns = nearestS(me.x, me.z, me.s), dS = ns - me.s; me.s = ns;
        path.at(ns, tmp); const nx = Math.cos(tmp.yaw), nz = -Math.sin(tmp.yaw), off = (me.x - tmp.x) * nx + (me.z - tmp.z) * nz, lim = W / 2 - 0.12;
        if (Math.abs(off) > lim) { const o2 = Math.sign(off) * lim; me.x = tmp.x + nx * o2; me.z = tmp.z + nz * o2; me.v *= 0.6; }
        for (const c of ai) { const dx = me.x - c.obj.position.x, dz = me.z - c.obj.position.z, d = Math.hypot(dx, dz); if (d < 0.36 && d > 1e-4) { me.x += dx / d * (0.36 - d); me.z += dz / d * (0.36 - d); me.v *= 0.85; } }
        me.obj.position.set(me.x, FLOOR + 0.046, me.z); me.obj.rotation.y = me.yaw;
        // laps: progress round the loop, a lap when it passes a whole circuit
        let d = dS; if (d > path.total / 2) d -= path.total; if (d < -path.total / 2) d += path.total;
        if (go) { lap.t += dt; lap.prog += d; }
        if (lap.prog >= path.total) {
          lap.prog -= path.total; lap.n++; lap.last = lap.t; const best = !lap.best || lap.t < lap.best; if (best) { lap.best = lap.t; try { localStorage.setItem('tcnm_rc_best', String(lap.best)); } catch (e) { /* this visit */ } }
          hooks.toast(`🏁 Lap ${lap.n}: ${lap.t.toFixed(2)} s${best ? ' — your best!' : ''}`, 3000); lap.t = 0;
        }
        scrT += dt; if (scrT > 0.25) { scrT = 0; drawScreen(); }
      }
    },
  };
}
void layoutLights;
