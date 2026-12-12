// cotapark.js — more to do at the Texas Speedway (the owner's brief, 5 Dec 2026, item 12): the big lawn
// behind the main grandstand, which was empty, is now TX Speedway Park.
//
//   GRAND PLAZA      a paved walk the length of the back of the main grandstand (a -446..24, n -63..-82): trees,
//                    lamps, benches, signposts, a big map of the park and the circuit, people to talk to
//   TX Speedway KARTING     a 735 m outdoor kart track (a -425..-239, n -99..-256) with its own pit building and desk:
//                    E at the desk and you drive (karting.js, the same game as New Braunfels Speedway: free laps,
//                    R for a 3-lap race against the house karts; win it for the TX Speedway Karting Trophy)
//   TX Speedway WHEEL       a 40 m observation wheel with 18 glass cabins (gfx/ferriswheel.js) at a -140, n -180: E on the
//                    platform and you ride round, the whole circuit below you; picnic lawn round it
//   TX Speedway PASSPORT    seven stamp posts round the circuit (the fan zone gate, the tower and its deck, the podium, the
//                    plaza, the karting, the wheel): collect them all for the Passport Medal and 100 coins
//
// Everything is placed in the straight's own measure (cotalayout.js at(a, n)), on the levelled ground there
// (flatAt: trackY(a) - 0.06), well away from the circuit (the karting's tyre walls are 66 m from the track edge),
// the pit lane, the grandstand, the Observation Tower's plaza (a 42..118) and the fan zone (a 135..480).
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from './util.js';
import { addBlocker, addWalkable } from './world.js';
import { at as A, trackY, yawAlong, STRAIGHT } from './cotalayout.js';
import { buildKartTrack, makeCenterline } from './karting.js';
import { buildFerrisWheel } from './gfx/ferriswheel.js';
import { buildShed } from './gfx/shed.js';
import { broadleafGeometry, TREE_MAT } from './gfx/trees.js';
import { makeRig, dressRig, settleHuman, animateHuman } from './gfx/human.js';
import { sign } from './terminal.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const YAW = yawAlong();                                   // a frame turned this way has +z along the straight (+a)
const FACE_N = Math.atan2(STRAIGHT.uz, -STRAIGHT.ux);     // ... this way, +z points across it, toward the circuit (+n)
const ALONG_X = YAW - Math.PI / 2;                        // ... this way, +x runs along the straight (+a)
const aOf = (x, z) => (x - STRAIGHT.ox) * STRAIGHT.ux + (z - STRAIGHT.oz) * STRAIGHT.uz;
const gyA = (a) => trackY(a) - 0.06;                      // the levelled ground (cotalayout.js flatAt)
const gyXZ = (x, z) => gyA(aOf(x, z));

// a paved strip that follows the ground's gentle climb along the straight (a part for mergeParts, which colours it)
function paveGeo(a0, a1, n0, n1, lift = 0.05, step = 10) {
  const na = Math.max(1, Math.ceil((a1 - a0) / step)), v = [], idx = [];
  for (let i = 0; i <= na; i++) {
    const a = a0 + (a1 - a0) * i / na;
    for (const n of [n0, n1]) { const [x, z] = A(a, n); v.push(x, gyA(a) + lift, z); }
  }
  for (let i = 0; i < na; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  g.computeVertexNormals(); if (g.attributes.normal.array[1] < 0) { g.setIndex(idx.map((_, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
  return g;
}

// a park lamp (4.5 m pole, arm, lantern), a bench (1.8 m, wooden slats on cast legs) and a litter bin, each one
// geometry, drawn as many times as needed with one InstancedMesh
function lampGeo() {
  return mergeParts([
    { geo: CY(0.16, 0.2, 0.5, 12), color: 0x2b2d31, y: 0.25 }, { geo: CY(0.07, 0.09, 4.4, 12), color: 0x2b2d31, y: 2.45 },
    { geo: B(0.08, 0.08, 0.9), color: 0x2b2d31, y: 4.55, z: 0.4 }, { geo: CY(0.22, 0.12, 0.35, 12), color: 0x2b2d31, y: 4.45, z: 0.82 },
    { geo: CY(0.17, 0.17, 0.08, 12), color: 0xfff3d0, y: 4.25, z: 0.82 },
  ]);
}
function benchGeo() {
  const p = [];
  for (const x of [-0.75, 0.75]) p.push({ geo: B(0.08, 0.45, 0.5), color: 0x2b2d31, x, y: 0.225 }, { geo: B(0.08, 0.45, 0.08), color: 0x2b2d31, x, y: 0.67, z: -0.22, rx: -0.2 });
  for (let k = 0; k < 3; k++) p.push({ geo: B(1.8, 0.05, 0.12), color: 0x9b6b3f, y: 0.47, z: -0.17 + k * 0.17 });
  for (let k = 0; k < 2; k++) p.push({ geo: B(1.8, 0.11, 0.04), color: 0x9b6b3f, y: 0.66 + k * 0.17, z: -0.26 - k * 0.035, rx: -0.2 });
  return mergeParts(p);
}
function binGeo() { return mergeParts([{ geo: CY(0.28, 0.25, 0.9, 16), color: 0x2f4f3a, y: 0.45 }, { geo: CY(0.3, 0.3, 0.06, 16), color: 0x1d2a22, y: 0.92 }]); }
function picnicGeo() {
  const p = [{ geo: B(1.9, 0.05, 0.8), color: 0x9b6b3f, y: 0.76 }];
  for (const z of [-0.65, 0.65]) p.push({ geo: B(1.9, 0.05, 0.3), color: 0x9b6b3f, y: 0.45, z });
  for (const x of [-0.75, 0.75]) for (const s of [-1, 1]) p.push({ geo: B(0.07, 0.95, 0.07), color: 0x6e5034, x, y: 0.4, z: s * 0.32, rx: s * 0.75 });
  return mergeParts(p);
}
function instanced(geo, list, mat = PART_MAT, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach(([x, y, z, ry], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere();
  return m;
}

// the map board on the plaza: the straight, the grandstand, the park, the tower, the fan zone and the paddock, drawn
// in the same measure the park is built in (a across the board, n up it), with big friendly labels
function mapTexture() {
  const W = 1536, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H;
  // (drawn turned round, the way you see the park when you stand on the plaza and look at the board: away from the
  // track is up, and the fan zone is on the left)
  const g = c.getContext('2d'), X = (a) => W - 60 - (a + 470) / 1010 * (W - 120), Y = (n) => 120 + (n + 290) / 420 * (H - 170);
  g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, W, 96);
  g.fillStyle = '#fff'; g.font = 'bold 58px "Segoe UI", Verdana, sans-serif'; g.textBaseline = 'middle'; g.fillText('TX Speedway PARK  ·  YOU ARE HERE', 40, 50);
  const R = (a0, a1, n0, n1, col) => { g.fillStyle = col; g.fillRect(Math.min(X(a0), X(a1)), Math.min(Y(n0), Y(n1)), Math.abs(X(a1) - X(a0)), Math.abs(Y(n0) - Y(n1))); };
  const label = (t, a, n, col = '#1b2230', size = 30) => { g.fillStyle = col; g.font = `bold ${size}px "Segoe UI", Verdana, sans-serif`; g.textAlign = 'center'; g.fillText(t, X(a), Y(n)); g.textAlign = 'left'; };
  R(-470, 540, -16, 16, '#3a3d44'); label('MAIN STRAIGHT · START LINE', 30, 0, '#fff', 26);
  R(-480, 0, 44, 64, '#9aa0a8'); label('GARAGES', -240, 54, '#fff', 24);
  R(-480, 60, 66, 120, '#d8dde3'); label('PADDOCK · PODIUM · GABICO', -150, 96, '#1b2230', 26);
  R(-440, 20, -32, -59, '#7a818b'); label('MAIN GRANDSTAND', -210, -46, '#fff', 28);
  R(-446, 24, -63, -82, '#cfc7b6'); label('GRAND PLAZA', -110, -73, '#1b2230', 22);
  R(-425, -239, -99, -256, '#2f6a3a'); label('TX Speedway KARTING', -332, -176, '#fff', 34);
  label('TX Speedway WHEEL', -140, -205, '#1b2230', 34);
  g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X(-140), Y(-180), 30, 0, Math.PI * 2); g.lineWidth = 8; g.strokeStyle = '#c8102e'; g.stroke();
  g.beginPath(); g.arc(X(80), Y(-175), 46, 0, Math.PI * 2); g.fillStyle = '#d9d3c4'; g.fill(); label('TOWER', 80, -230, '#1b2230', 30);
  R(135, 480, -92, -232, '#e8dfcc'); label('FAN ZONE · SHOPS · SIMS', 308, -165, '#1b2230', 32);
  label('◀ STATION', 470, -255, '#1b2230', 26);
  // you are here
  g.fillStyle = '#c8102e'; g.beginPath(); g.arc(X(-200), Y(-72), 16, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
  g.fillStyle = '#1b2230'; g.font = 'bold 26px "Segoe UI", Verdana, sans-serif'; g.fillText('TX Speedway PASSPORT: find the 7 stamp posts and win the Passport Medal!', 40, H - 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// the seven stamps, in the order a visitor coming from the station meets them
export const PASSPORT = [
  { id: 'gate', name: 'Fan Zone Gate' }, { id: 'tower', name: 'Observation Tower' }, { id: 'deck', name: 'Tower Deck, 70 m up' },
  { id: 'podium', name: 'Paddock Podium' }, { id: 'plaza', name: 'Grand Plaza' }, { id: 'kart', name: 'TX Speedway Karting' }, { id: 'wheel', name: 'TX Speedway Wheel' },
];
const PASS_KEY = 'tcnm_cota_passport';
function loadPass() { try { return new Set(JSON.parse(localStorage.getItem(PASS_KEY) || '[]')); } catch (e) { return new Set(); } }
function savePass(s) { try { localStorage.setItem(PASS_KEY, JSON.stringify([...s])); } catch (e) { /* this visit only */ } }

// o: { amenities, footprints, tower: cotacircuit's tower { x, z, y, deckY, face } }
export function buildCotaPark(root, o) {
  const group = new THREE.Group(); root.add(group);
  const detail = new THREE.Group(); group.add(detail); group.userData.detail = detail;     // (signs: sign() puts them here)
  const { amenities, footprints } = o;
  const rng = mulberry32(5150);
  const parts = [], pave = [];
  const PA = (geo, color, a, n, y, ry = YAW, extra = {}) => { const [x, z] = A(a, n); parts.push({ geo, color, x, y: gyA(a) + y, z, ry, ...extra }); };
  const lamps = [], benches = [], bins = [], tables = [], trees = [];
  const at = (a, n, lift = 0) => { const [x, z] = A(a, n); return [x, gyA(a) + lift, z]; };

  // ================= the Grand Plaza, behind the main grandstand =================
  const PL = { a0: -446, a1: 24, n0: -82, n1: -63 };
  pave.push({ geo: paveGeo(PL.a0, PL.a1, PL.n0, PL.n1, 0.05), color: 0xbdb5a5 });
  for (let a = PL.a0 + 10; a < PL.a1; a += 10) pave.push({ geo: paveGeo(a - 0.15, a + 0.15, PL.n0, PL.n1, 0.055, 1), color: 0xa39b8b });      // joints
  for (const n of [PL.n0, PL.n1]) pave.push({ geo: paveGeo(PL.a0, PL.a1, n - 0.3, n + 0.3, 0.07), color: 0x8d8a82 });                     // kerbs
  for (let a = PL.a0 + 14; a < PL.a1 - 6; a += 24) {
    lamps.push([...at(a, PL.n1 - 1.2), FACE_N + Math.PI]);
    if (Math.abs(a + 330) > 26 && Math.abs(a + 200) > 8) { trees.push([...at(a + 12, PL.n0 + 2.2), rng() * 6.28, 0.9 + rng() * 0.3]); benches.push([...at(a + 6, PL.n0 + 1.2), FACE_N]); }
    bins.push([...at(a + 1.2, PL.n1 - 1.2), 0]);
  }
  footprints.push([(PL.a0 + PL.a1) / 2, (PL.n0 + PL.n1) / 2, (PL.a1 - PL.a0) / 2, (PL.n1 - PL.n0) / 2 - 1, 'plaza']);
  // the map board, facing the plaza, with the first stamp beside it
  {
    const a = -200, n = PL.n0 + 0.8;
    for (const da of [-3.3, 3.3]) PA(CY(0.09, 0.09, 3.6, 12), 0x2b2d31, a + da, n, 1.8);
    PA(B(0.16, 3.4, 6.9), 0x2b2d31, a, n - 0.12, 2.3);
    const [x, z] = A(a, n + 0.02), m = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.3), new THREE.MeshLambertMaterial({ map: mapTexture() }));
    m.position.set(x, gyA(a) + 2.3, z); m.rotation.y = FACE_N; detail.add(m);
    const [bx, bz] = A(a, n); addBlocker(bx, bz, YAW, 0.3, 3.5, gyA(a) + 4.1);
  }

  // signposts: where everything is, at both ends of the plaza and in the middle
  const post = (a, n, rows) => {
    PA(CY(0.1, 0.1, 4.6, 12), 0x2b2d31, a, n, 2.3);
    rows.forEach(([text, dir, bg], k) => {
      const [x, z] = A(a + dir * 1.35, n), y = gyA(a) + 4.1 - k * 0.62;
      parts.push({ geo: B(0.08, 0.5, 2.7), color: 0x2b2d31, x, y, z, ry: YAW });
      for (const s of [1, -1]) { const [sx, sz] = A(a + dir * 1.35, n + s * 0.05); sign(group, (dir > 0 ? '' : '◀ ') + text + (dir > 0 ? ' ▶' : ''), bg, '#ffffff', 2.6, 0.44, sx, y, sz, s > 0 ? FACE_N : FACE_N + Math.PI, { px: 1024 }); }
    });
    const [bx, bz] = A(a, n); addBlocker(bx, bz, 0, 0.2, 0.2, gyA(a) + 4.6);
  };
  post(-20, PL.n1 - 3, [['TOWER · FAN ZONE', 1, '#1b2a6b'], ['TX Speedway WHEEL', -1, '#c8102e'], ['KARTING', -1, '#2f6a3a']]);
  post(-252, PL.n1 - 3, [['TX Speedway KARTING', -1, '#2f6a3a'], ['TX Speedway WHEEL', 1, '#c8102e'], ['TOWER · FAN ZONE', 1, '#1b2a6b']]);
  post(-430, PL.n1 - 3, [['TX Speedway KARTING', 1, '#2f6a3a'], ['TOWER · FAN ZONE', 1, '#1b2a6b']]);

  // ================= TX Speedway Karting =================
  // the track, drawn in (u, v) = (a + 330, n + 177): a fast main straight past the pit building, a long right-hander,
  // an S through the middle, the back straight and the long sweep home. 735 m; the closest two parts of it are 30 m
  // apart (centre to centre) and the tightest bend is 23 m round, so the tyre walls (6.6 m out) never meet.
  const KU = [[-60, 68], [0, 70], [45, 67], [72, 56], [84, 36], [80, 14], [62, 4], [38, 6], [20, 16], [2, 20], [-14, 10], [-16, -12], [0, -28], [30, -30], [60, -36], [82, -52], [78, -68], [50, -72], [0, -70], [-45, -66], [-78, -56], [-88, -30], [-86, 10], [-84, 45]];
  const kTrack = makeCenterline(KU.map(([u, v]) => A(u - 330, v - 177)));
  const KB = { a0: -428, a1: -236, n0: -259, n1: -98 };                // the compound inside its fence
  const deskAt = A(-330, PL.n0 + 1.2), exitAt = A(-330, PL.n0 + 4);
  const kartVenue = { name: 'TX Speedway Karting', track: kTrack, y: (x, z) => gyXZ(x, z) + 0.08, box: null, roof: null,
    exit: { x: exitAt[0], z: exitAt[1] }, bestKey: 'tcnm_kart_best_cota', thanks: '🏁 Thanks for driving TX Speedway Karting!',
    colors: [0xc8102e, 0x1b2a6b, 0xf4f4f4, 0xf2c12e, 0x16a34a], onFinish: null };
  const kart = buildKartTrack(group, kartVenue);
  // run-off: a band of gravel under the tyre walls, so the track does not sit on bare lawn
  for (let i = 0; i < kTrack.m; i += 2) {
    const p = kTrack.P[i], q = kTrack.P[(i + 2) % kTrack.m], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    parts.push({ geo: B(15.4, 0.06, len + 0.8), color: 0xa89d86, x: (p[0] + q[0]) / 2, y: gyXZ(p[0], p[1]) + 0.025, z: (p[1] + q[1]) / 2, ry: Math.atan2(q[0] - p[0], q[1] - p[1]) });
  }
  // the fence round the compound: posts, a top rail and see-through mesh, and a blocker on each side
  {
    const fence = [], mesh = [], H = 1.8;
    const side = (a0, n0, a1, n1) => {
      const L = Math.hypot(a1 - a0, n1 - n0), k = Math.ceil(L / 3);
      for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k, n = n0 + (n1 - n0) * i / k, [x, z] = A(a, n); fence.push({ geo: CY(0.04, 0.04, H, 8), color: 0x8d939a, x, y: gyA(a) + H / 2, z }); }
      const [x, z] = A((a0 + a1) / 2, (n0 + n1) / 2), ry = a0 === a1 ? FACE_N : YAW, y = gyA((a0 + a1) / 2);
      fence.push({ geo: B(0.05, 0.05, L), color: 0x8d939a, x, y: y + H, z, ry });
      mesh.push({ geo: B(0.02, H - 0.1, L), color: 0x9aa0a8, x, y: y + H / 2, z, ry });
      addBlocker(x, z, ry, 0.15, L / 2, y + H);
    };
    side(KB.a0, KB.n1, KB.a1, KB.n1); side(KB.a0, KB.n0, KB.a1, KB.n0); side(KB.a0, KB.n0, KB.a0, KB.n1); side(KB.a1, KB.n0, KB.a1, KB.n1);
    group.add(Object.assign(new THREE.Mesh(mergeParts(fence), PART_MAT), { castShadow: true }));
    const fm = new THREE.Mesh(mergeParts(mesh), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })); group.add(fm);
    footprints.push([(KB.a0 + KB.a1) / 2, (KB.n0 + KB.n1) / 2, (KB.a1 - KB.a0) / 2, (KB.n1 - KB.n0) / 2, 'karting']);
  }
  // the pit building between the plaza and the main straight: front (glass doors, the desk under the canopy) to the
  // plaza, roller doors at the back onto the karts' pit lane
  {
    const a = -330, nF = PL.n0 - 2.2, d = 11, w = 40;
    const shed = buildShed({ w, d, eave: 5.2, roof: 'flat', wall: 0xf1f1ee, trim: 0xc8102e, seed: 12,
      doors: [{ side: 'front', at: 0, w: 5, h: 2.7, kind: 'glass' }, ...[-12, -4, 4, 12].map((at) => ({ side: 'back', at, w: 4.5, h: 3.2, kind: 'roller' }))],
      windows: { sill: 1.0, h: 1.6 } });
    const [x, z] = A(a, nF - d / 2); shed.group.position.set(x, gyA(a), z); shed.group.rotation.y = FACE_N; group.add(shed.group);
    sign(group, 'TX Speedway KARTING', '#c8102e', '#ffffff', 16, 1.6, ...(([sx, sz]) => [sx, gyA(a) + 4.3, sz])(A(a - 7, nF + 0.55)), FACE_N, { lit: true, px: 1536 });
    sign(group, 'DRIVE A KART ROUND OUR OWN TRACK', '#16181c', '#f2c12e', 9, 0.6, ...(([sx, sz]) => [sx, gyA(a) + 3.15, sz])(A(a + 10, nF + 0.55)), FACE_N, { px: 1536 });
    const [bx, bz] = A(a, nF - d / 2); addBlocker(bx, bz, YAW, d / 2 + 0.1, w / 2 + 0.1, gyA(a) + 5.8);
    footprints.push([a, nF - d / 2, w / 2 + 0.3, d / 2 + 0.3, 'kart building']);
    // the desk out front under a canopy: a counter, a timing screen, a helmet rack
    PA(B(0.9, 1.05, 4.2), 0x2b2d31, a, nF + 1.2 + 0.45, 0.525, YAW);
    PA(B(1.0, 0.06, 4.4), 0xc8102e, a, nF + 1.2 + 0.45, 1.08, YAW);
    for (const da of [-3.2, 3.2]) PA(CY(0.07, 0.07, 3.0, 10), 0x2b2d31, a + da, nF + 3.6, 1.5);
    PA(B(4.2, 0.12, 7.4), 0x2b2d31, a, nF + 2.0, 3.05, YAW);
    for (let k = 0; k < 6; k++) PA(new THREE.SphereGeometry(0.15, 16, 10), [0xc8102e, 0x1b2a6b, 0xf4f4f4][k % 3], a + 4.2 + (k % 3) * 0.4, nF + 0.6, 1.0 + Math.floor(k / 3) * 0.4, 0, { sy: 1.1 });
    PA(B(0.3, 0.9, 1.3), 0x2b2d31, a + 4.6, nF + 0.6, 0.45, YAW);
    const [cx, cz] = A(a, nF + 1.65); addBlocker(cx, cz, YAW, 0.45, 2.1, gyA(a) + 1.1);
  }

  // ================= the TX Speedway Wheel, its lawn and paths =================
  const WA = -140, WN = -180;
  const fw = buildFerrisWheel({ radius: 19, cabins: 18, rim: 0xc8102e, cabin: [0xf4f4f4, 0xc8102e, 0x1b2a6b] });
  { const [x, z] = A(WA, WN); fw.group.position.set(x, gyA(WA), z); fw.group.rotation.y = ALONG_X; group.add(fw.group); }
  footprints.push([WA, WN, fw.footprint.hx, fw.footprint.hz, 'TX Speedway Wheel']);
  // (the wheel's own frame: x along +a, z toward -n)
  const WP = (lx, lz) => A(WA + lx, WN - lz);
  { const [x, z] = WP(0, 0); addWalkable(x, z, YAW, fw.platform.hz, fw.platform.hx, gyA(WA) + fw.boardY); addBlocker(x, z, YAW, fw.platform.hz, fw.platform.hx, gyA(WA) + fw.boardY - 0.25); }
  for (let k = 0; k < 6; k++) { const [x, z] = WP(3.4 + 0.16 + (5 - k) * 0.32, 0); addWalkable(x, z, YAW, 1.5, 0.16, gyA(WA) + fw.boardY * (k + 1) / 7); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [x, z] = WP(sx * 11.8, sz * 4.7); addBlocker(x, z, YAW, 1.3, 1.7, gyA(WA) + 4); }
  // paths: from the plaza down to the wheel's steps, and round to the picnic lawn
  pave.push({ geo: paveGeo(WA + 16, WA + 20, WN + 3, PL.n0, 0.05, 6), color: 0xbdb5a5 });
  pave.push({ geo: paveGeo(WA + 5.2, WA + 20, WN - 2, WN + 3, 0.05, 4), color: 0xbdb5a5 });
  // the sign over the queue
  for (const dn of [-3.2, 3.2]) PA(CY(0.09, 0.09, 4.2, 12), 0x2b2d31, WA + 9.5, WN + dn, 2.1);
  PA(B(7.0, 1.1, 0.2), 0xc8102e, WA + 9.5, WN, 4.3, YAW);
  for (const s of [1, -1]) { const [x, z] = A(WA + 9.5 + s * 0.11, WN); sign(group, 'TX Speedway WHEEL', '#c8102e', '#ffffff', 6.6, 0.95, x, gyA(WA) + 4.3, z, s > 0 ? YAW : YAW + Math.PI, { lit: true, px: 1024 }); }
  // the lawn round it: trees, picnic tables, benches facing the wheel
  for (let k = 0; k < 14; k++) {
    const t = k / 14 * Math.PI * 2 + 0.2, r = 46 + rng() * 10, a = WA + Math.cos(t) * r, n = WN + Math.sin(t) * r * 0.9;
    if (n > PL.n0 - 6 || n < -262 || a < -222 || a > -24) continue;
    if (Math.abs(a - (WA + 18)) < 7 && n > WN) continue;                        // (not on the path)
    trees.push([...at(a, n), rng() * 6.28, 1.0 + rng() * 0.35]);
  }
  for (let k = 0; k < 10; k++) {
    const a = WA - 52 + (k % 5) * 9, n = WN - 26 - Math.floor(k / 5) * 10;
    tables.push([...at(a, n), YAW + (k % 2) * 0.3]);
  }
  for (let k = 0; k < 6; k++) { const a = WA + 30 + (k % 3) * 9, n = WN + 22 - Math.floor(k / 3) * 44; tables.push([...at(a, n), YAW + 0.2 * k]); }
  footprints.push([WA - 34, WN - 31, 22, 10, 'picnic lawn']);

  // ================= people to talk to =================
  const staff = [];
  const person = (a, n, face, look, name, team, lines) => {
    const rig = makeRig(); dressRig(rig, { shoes: 0x1d1d1d, ...look });
    const g = new THREE.Group(); g.add(rig.root); rig.root.scale.setScalar(0.66);       // real size (the game's rig is drawn large)
    const [x, z] = A(a, n); g.position.set(x, gyA(a), z); g.rotation.y = face; g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    settleHuman(rig, 1); detail.add(g);
    staff.push({ x, z, name, team, lines, i: 0 });
  };
  person(-330, PL.n0 - 1.1, FACE_N + Math.PI, { shirt: 0xc8102e, pants: 0x1d1e22, skin: 0xe0b184, hatStyle: 'cap', hatColor: 0x16181c, hair: 0x3a2a1c }, 'Maya', 'TX Speedway Karting', [
    'Welcome to TX Speedway Karting! Press E at the desk and you are in a kart. W to go, S to brake, A and D to steer.',
    'Press R when you are driving to race our three house karts over three laps. Win and you get the TX Speedway Karting Trophy!',
    'The track is 735 metres. A really good lap is under 55 seconds. Stay off the tyre walls: they slow you right down!',
    'Our karts do about 30 miles an hour. The real cars on the big track do over 200!',
  ]);
  person(WA + 7.5, WN - 2.5, YAW, { shirt: 0x1b2a6b, pants: 0x3b4a6b, skin: 0xc68a5a, hatStyle: 'none', hair: 0x1a1a1e }, 'Sam', 'TX Speedway Wheel', [
    'Hop on! Walk up the steps and press E. One turn takes about two and a half minutes.',
    'From the top you can see the whole circuit, all twenty turns, and the tower over by the fan zone.',
    'The wheel is 40 metres tall. That is about as tall as a 13-storey building!',
  ]);
  person(-194.6, PL.n0 + 1.6, FACE_N, { shirt: 0xf2c12e, pants: 0x2b2f38, skin: 0xf0c8a0, hatStyle: 'cap', hatColor: 0xc8102e, hair: 0x6b3a1e }, 'Jo', 'TX Speedway guide', [
    'Have you got your TX Speedway Passport? There are seven stamp posts. Find them all for the Passport Medal!',
    'Stamps are at the fan zone gate, the tower and the top of the tower, the podium in the paddock, here, the karting and the wheel.',
    'The fan zone has the Brick Blocks store, the sims and GABICO ice cream is in the paddock. Over the red footbridge!',
  ]);

  // visitors strolling up and down the plaza and out to the wheel (seeded: the same people every visit)
  const strollers = [];
  {
    const SH = [0xc8102e, 0x1b2a6b, 0xf2c12e, 0x16a34a, 0xff8000, 0xffffff, 0x0ea5e9, 0x6b3fa0], SK = [0xf0c8a0, 0xe0b184, 0xc68a5a, 0x8d5a3b];
    const routes = [
      [[-430, -70], [10, -70]], [[10, -76], [-430, -76]], [[-260, -68], [-40, -68]], [[-122, -84], [-122, -175], [-124, -179], [-122, -84], [-60, -74]],
      [[-300, -78], [-150, -72]],
    ];                                                                      // (five: each rig is about 15,000 triangles)
    routes.forEach((route, i) => {
      const rig = makeRig(); dressRig(rig, { shirt: SH[i % SH.length], pants: [0x2b2f38, 0x3b4a6b, 0x6b5a48, 0xd9c9a8][i % 4], skin: SK[(i * 3) % 4], hatStyle: i % 3 === 0 ? 'cap' : 'none', hatColor: SH[(i + 3) % SH.length], hair: [0x3a2a1c, 0x1a1a1e, 0x6b3a1e, 0xc9a05a][i % 4], shoes: 0x1d1d1d, dress: i === 2 });
      const g = new THREE.Group(); g.add(rig.root); rig.root.scale.setScalar(i === 4 ? 0.5 : 0.64); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); detail.add(g);
      const pts = route.map(([a, n]) => A(a, n)), w = { rig, g, pts, k: 1, x: pts[0][0], z: pts[0][1], yaw: 0, wait: rng() * 4 };
      // start part way along the walk
      const f = rng(); w.x += (pts[1][0] - pts[0][0]) * f; w.z += (pts[1][1] - pts[0][1]) * f;
      strollers.push(w);
    });
  }

  // ================= the TX Speedway Passport =================
  const pass = loadPass();
  const stampPost = (id, x, z, y, face) => {
    const k = PASSPORT.findIndex((p) => p.id === id), P = PASSPORT[k];
    const c = Math.cos(face), s = Math.sin(face), L = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    parts.push({ geo: CY(0.32, 0.38, 1.0, 20), color: 0x1b2a6b, x, y: y + 0.5, z }, { geo: CY(0.36, 0.36, 0.1, 20), color: 0xc8102e, x, y: y + 1.05, z },
      { geo: CY(0.1, 0.12, 0.18, 14), color: 0x2b2d31, x, y: y + 1.19, z }, { geo: CY(0.16, 0.16, 0.08, 16), color: 0x2b2d31, x, y: y + 1.32, z },
      { geo: B(0.06, 1.3, 0.06), color: 0x2b2d31, ...(([px, pz]) => ({ x: px, z: pz }))(L(0, -0.3)), y: y + 1.6, ry: face });
    const [sx, sz] = L(0, -0.27);
    sign(group, `STAMP ${k + 1} OF 7`, '#1b2a6b', '#ffffff', 1.3, 0.62, sx, y + 2.1, sz, face, { px: 512, sub: P.name.toUpperCase() });
    addBlocker(x, z, 0, 0.4, 0.4, y + 1.3);
    amenities.push({ x, z, y, r: 1.9, kind: 'passport', get label() { return pass.has(id) ? `📘 ${P.name}: stamped (${pass.size} of 7)` : `📘 Press E — stamp your TX Speedway Passport (${P.name})`; },
      use: (ctx) => {
        if (pass.has(id)) { ctx.toast(`📘 You already have the ${P.name} stamp. ${pass.size} of 7${pass.size < 7 ? ': ' + PASSPORT.filter((p) => !pass.has(p.id)).map((p) => p.name).join(', ') + ' to go.' : '. All done!'}`, 5000); return; }
        pass.add(id); savePass(pass);
        if (pass.size === 7) { ctx.addCoins(100); ctx.give('cota_prize_passport'); ctx.toast('📘 STAMP 7 OF 7! Your TX Speedway Passport is full: the Passport Medal and 100 🪙 are yours!', 8000); return; }
        ctx.toast(`📘 Stamp! ${P.name} (${pass.size} of 7). ${pass.size === 1 ? 'Find all seven posts round TX Speedway for the Passport Medal.' : 'Still to find: ' + PASSPORT.filter((p) => !pass.has(p.id)).map((p) => p.name).join(', ') + '.'}`, 6000);
      } });
  };
  { const [x, z] = A(487, -172); stampPost('gate', x, z, gyA(487), YAW); footprints.push([487, -172, 1, 1, 'stamp']); }
  { const T = o.tower, fx = Math.sin(T.face), fz = Math.cos(T.face), x = T.x + fx * 11 + fz * 4, z = T.z + fz * 11 - fx * 4; stampPost('tower', x, z, T.y, T.face); }
  { const T = o.tower, fx = Math.sin(T.face), fz = Math.cos(T.face), x = T.x - fx * 6.2, z = T.z - fz * 6.2; stampPost('deck', x, z, T.deckY, T.face); }
  { const [x, z] = A(66.5, 71.5); stampPost('podium', x, z, gyA(66.5), FACE_N); footprints.push([66.5, 71.5, 1, 1, 'stamp']); }
  { const [x, z] = A(-205, PL.n0 + 1.0); stampPost('plaza', x, z, gyA(-205), FACE_N); }
  { const [x, z] = A(-324, PL.n0 + 1.0); stampPost('kart', x, z, gyA(-324), FACE_N); }
  { const [x, z] = A(WA + 23, WN + 6); stampPost('wheel', x, z, gyA(WA), ALONG_X - Math.PI / 2); }

  // the desk and the wheel's boarding prompt
  amenities.push({ x: fw.group.position.x, z: fw.group.position.z, y: gyA(WA) + fw.boardY, r: 3.4, kind: 'ride',
    label: '🎡 Press E — ride the TX Speedway Wheel (40 m up, the whole circuit below you)', use: (ctx) => ctx.boardRide(ride) });
  const [boardX, boardZ] = WP(8.6, 0);
  const ride = { name: 'TX Speedway Wheel', emoji: '🎡', mounts: fw.mounts, seat: { x: 0, y: fw.seatY, z: 0.3 }, board: { x: boardX, z: boardZ - 2 }, camDist: 30 };

  // ================= draw it =================
  group.add(Object.assign(new THREE.Mesh(mergeParts(parts), PART_MAT), { castShadow: true, receiveShadow: true }));
  { const m = new THREE.Mesh(mergeParts(pave), PART_MAT); m.receiveShadow = true; group.add(m); }
  group.add(instanced(lampGeo(), lamps), instanced(benchGeo(), benches), instanced(binGeo(), bins), instanced(picnicGeo(), tables));
  { const tg = broadleafGeometry(31, { height: 3.6, spread: 3.6 }), m = new THREE.InstancedMesh(tg, TREE_MAT, trees.length), ob = new THREE.Object3D();
    trees.forEach(([x, y, z, ry, s], i) => { ob.position.set(x, y - 0.1, z); ob.rotation.set(0, ry, 0); ob.scale.setScalar(s); ob.updateMatrix(); m.setMatrixAt(i, ob.matrix); });
    m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
    for (const [x, , z] of trees) addBlocker(x, z, 0, 0.35, 0.35, gyXZ(x, z) + 3); }
  for (const [x, , z] of lamps) addBlocker(x, z, 0, 0.18, 0.18, gyXZ(x, z) + 4.6);
  for (const [x, , z] of tables) addBlocker(x, z, 0, 0.9, 0.9, gyXZ(x, z) + 0.8);

  return {
    group, kart, kartVenue, wheel: fw, ride, staff, passport: pass,
    kartDesk: { x: deskAt[0], z: deskAt[1] },
    update(dt, near) {
      if (!near) return;
      fw.update(dt); kart.update(dt);
      for (const w of strollers) {
        const [tx, tz] = w.pts[w.k], dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
        let speed = 0;
        if (d < 0.3) { w.k = (w.k + 1) % w.pts.length; w.wait = 2 + rng() * 5; }
        else if (w.wait > 0) w.wait -= dt;
        else { speed = 1.25; w.x += dx / d * Math.min(d, speed * dt); w.z += dz / d * Math.min(d, speed * dt); w.yaw = Math.atan2(dx, dz); }
        w.g.position.set(w.x, gyXZ(w.x, w.z) + 0.05, w.z); w.g.rotation.y = w.yaw;
        if (speed > 0) animateHuman(w.rig, { speed, onGround: true }, dt); else settleHuman(w.rig, dt);
      }
    },
  };
}
