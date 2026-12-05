// jackmansion.js — Jack's Mansion, on the level top above the Durango & Silverton between Durango and Rockwood.
//
// Part 1 (this file so far): Jack's Station on the line (every passenger train stops there: dsops.js jackStop),
// the long stair up the mountainside, the house (one floor, glass, red and white), the pool terrace, the golden
// train behind the house, the helipad and the treehouse.
// Still to come: the little railway, the airfield and its subway, the red minivan and its road, and the live
// screens in the work room.
//
// The colours are Jack's own: red, white and light blue. No real team's or driver's design is copied.
//
// Floors: the engine stands you on the HIGHEST walkable under you, so nothing walkable is stacked.
import * as THREE from 'three';
import { buildTubeTunnel } from './gfx/tubetunnel.js';
import { mergeParts, PART_MAT } from './util.js';
import { heightAt, addWalkable, addBlocker, addTerrainHole } from './world.js';
import { DS_POINTS, AIRPORTS } from './route.js';
import { buildCharger } from './charger.js';
import { buildSuperliner } from './superliner.js';
import { buildF1Car } from './gfx/f1car.js';
import { shelfUnit, islandUnit, kioskParts, addDisplayRoom, fillOrder, wallRun } from './displayroom.js';

const BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CYL = (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s);

const LBLUE = 0x7fd0f5, RED = 0xd3101c, RED_D = 0x9c0c15, WHITE = 0xf6f6f2, OFFW = 0xe4e4de, DARK = 0x1c1e22, STEEL = 0x8a9097;
const CONC = 0xc9c9c4, CONC_D = 0xa5a5a0, WOOD = 0xb98a5a, WOOD_D = 0x7a5a3a, GRASSY = 0x5c8a4a, BLACK = 0x0e0f11;
const GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0xcfeaf6, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide });
const WATER_MAT = new THREE.MeshLambertMaterial({ color: 0x3fb7e6, transparent: true, opacity: 0.62, depthWrite: false });
const GOLD_MAT = new THREE.MeshPhongMaterial({ color: 0xe0aa22, specular: 0xfff0a8, shininess: 90, emissive: 0x3a2600 });
const GOLD_D_MAT = new THREE.MeshPhongMaterial({ color: 0x8a6410, specular: 0xffe08a, shininess: 60 });

export const JACK_HOUSE = { x: -6500, z: -1990 };

function textTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}


// A racing helmet as a statue, r metres across. The game's own paint in Jack's colours (red, white, light blue):
// red shell, a white stripe over the top between two light blue lines, a white band round the base, a dark visor,
// Jack's number 16 on the sides. No real design, name or logo.
const HELMET_MAT = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 80 });
const VISOR_MAT = new THREE.MeshPhongMaterial({ color: 0x0c0e12, specular: 0xbfd8ff, shininess: 140 });
export function buildHelmet(r = 1) {
  const g = new THREE.Group();
  const shell = new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, Math.PI * 0.8).toNonIndexed();
  const pa = shell.attributes.position, col = new Float32Array(pa.count * 3), c = new THREE.Color();
  for (let i = 0, n = 3; i < pa.count; i += n) {                // one flat colour per little four-sided panel: colours meet on clean lines
    n = i < 64 * 3 ? 3 : 6;                                     // (the top row is single triangles, the rest are pairs)
    let x = 0, y = 0, z = 0; for (let k = 0; k < n; k++) { x += pa.getX(i + k) / n; y += pa.getY(i + k) / n; z += pa.getZ(i + k) / n; }
    const ax = Math.abs(x);
    let hex = 0xd3101c;
    if (y < -0.62) hex = 0xf6f6f2;                              // the white base band
    else if (y < -0.56) hex = 0x7fd0f5;
    else if (ax < 0.17) hex = 0xf6f6f2;                         // the stripe over the top
    else if (ax < 0.235) hex = 0x7fd0f5;                       // light blue either side of it
    else if (y > -0.5 && y < -0.2 && z < 0.3) hex = Math.floor((Math.atan2(z, x) + Math.PI) * 9) % 2 ? 0xf6f6f2 : 0xd3101c;   // red and white blocks round the back
    else if (y > 0.34 && y < 0.42 && ax > 0.235) hex = 0x7fd0f5; // a thin light blue ring high on each side
    c.setHex(hex);
    for (let k = 0; k < n; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
  }
  shell.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const sm = new THREE.Mesh(shell, HELMET_MAT); sm.scale.set(0.92, 0.98, 1.1); sm.castShadow = true; g.add(sm);
  // the visor: a dark band across the front
  const visor = new THREE.SphereGeometry(1.012, 40, 12, Math.PI * 0.5 - 1.25, 2.5, Math.PI * 0.43, Math.PI * 0.19);
  const vm = new THREE.Mesh(visor, VISOR_MAT); vm.scale.set(0.92, 0.98, 1.1); vm.rotation.y = -Math.PI / 2 + Math.PI / 2; g.add(vm);
  // the chin bar's vents, the visor pivots, a small fin at the back
  const bits = [];
  for (const s of [-1, 1]) {
    bits.push({ geo: CYL(0.09, 0.09, 0.06, 16), color: 0xf6f6f2, x: s * 0.9, y: 0.02, z: 0.28, rz: Math.PI / 2 });
    bits.push({ geo: BX(0.16, 0.05, 0.03), color: 0x16181c, x: s * 0.2, y: -0.47, z: 1.03 });
  }
  bits.push({ geo: BX(0.5, 0.05, 0.36), color: 0x7fd0f5, y: 0.42, z: -0.98, rx: -0.5 });
  bits.push({ geo: BX(0.06, 0.2, 0.3), color: 0xd3101c, y: 0.33, z: -0.98, rx: -0.5 });
  const bm = new THREE.Mesh(mergeParts(bits), PART_MAT); g.add(bm);
  // Jack's number in a white disc on each side
  if (!buildHelmet.numMat) buildHelmet.numMat = new THREE.MeshBasicMaterial({ map: textTex(256, 256, (q, w) => {
    q.fillStyle = '#7fd0f5'; q.fillRect(0, 0, w, w); q.fillStyle = '#f6f6f2'; q.beginPath(); q.arc(w / 2, w / 2, w * 0.44, 0, 7); q.fill();
    q.fillStyle = '#d3101c'; q.font = 'bold 150px Arial'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('16', w / 2, w / 2 + 8);
  }) });
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), buildHelmet.numMat); d.position.set(s * 0.915, 0.06, -0.3); d.rotation.y = s * Math.PI / 2; g.add(d); }
  g.scale.setScalar(r);
  return g;
}

// ============================== the Jack Line: the private subway, mansion <-> airfield ==============================
// One luxurious car in a tunnel that dives from a hall beside the house, runs deep under the railway and comes up
// in a hall beside the airfield's terminal. You ride it looking out of the front (an "eye" ride, like the mine train).
const GOLD = 0xd4a83a, MARBLE = 0x17171b, MARBLE_L = 0x2a2a31, VELVET = 0x8f0d18;
export function buildJackSubway(scene) {
  const ap = AIRPORTS.find((a) => a.id === 'jack');
  if (!ap) return null;
  const A = { x: JACK_HOUSE.x + 64, z: JACK_HOUSE.z - 6 }, B = { x: ap.x - 100, z: ap.z + 95 };   // the two stations (car's middle)
  const L = Math.hypot(B.x - A.x, B.z - A.z), dx = (B.x - A.x) / L, dz = (B.z - A.z) / L, nx = dz, nz = -dx;
  const YAW = Math.atan2(dx, dz);                                  // a model whose front is +z faces along the line
  const ya = heightAt(A.x, A.z) + 0.45, yb = heightAt(B.x, B.z) + 0.45, DEEP = Math.min(ya, yb) - 34;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const RAMP0 = 9, RAMP1 = 105;
  const railY = (s) => (s < L / 2 ? ya + (DEEP - ya) * sm(RAMP0, RAMP1, s) : yb + (DEEP - yb) * sm(RAMP0, RAMP1, L - s));
  const P = (s, off = 0) => [A.x + dx * s + nx * off, A.z + dz * s + nz * off];
  const root = new THREE.Group(); root.name = 'jack-subway'; scene.add(root);
  const solid = [], glow = [];
  const box = (s, off, y, w, h, d, color, list = solid) => { const [x, z] = P(s, off); list.push({ geo: BX(w, h, d), color, x, y, z, ry: YAW }); };

  // ---- the tunnel (gfx/tubetunnel.js): a dark lining with gold ring joints, warm lamps, a walkway, gold rails on real sleepers ----
  const tunnel = buildTubeTunnel({ P, railY, s0: 8, s1: L - 8, style: 'gold', R: 3.1, ceilAt: (s) => (s < 50 ? ya + 4.5 : s > L - 50 ? yb + 4.5 : 1e9) });
  root.add(tunnel.group);
  // the gold rails through the two halls, where the tunnel's own track does not reach
  for (const [sa, sb] of [[-4, 8], [L - 8, L + 4]]) for (const o of [-0.7175, 0.7175]) {
    const len = sb - sa, [x, z] = P((sa + sb) / 2, o);
    solid.push({ geo: BX(0.072, 0.16, len), color: GOLD, x, y: railY(Math.max(0, Math.min(L, (sa + sb) / 2))) - 0.06, z, ry: YAW });
  }

  // ---- a station at each end: a black-and-gold hall, the car's bay, and the long ramp house the tunnel dives under ----
  const signTex = (to) => textTex(1024, 192, (g, w, h) => {
    g.fillStyle = '#17171b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d4a83a'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#d4a83a'; g.font = 'bold 84px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('THE JACK LINE', w / 2, 72);
    g.fillStyle = '#f6f6f2'; g.font = '44px Georgia'; g.fillText(to, w / 2, 148);
  });
  const stations = [];
  for (const end of [0, 1]) {
    const S = (s) => (end ? L - s : s), dir = end ? -1 : 1, fy = end ? yb : ya;
    // the hall: 13 m along the line (from 9 m behind the car's middle to 4 m ahead), 15 m wide; you come in from the side
    const HS0 = -9, HS1 = 4, HW = 7.5, WHh = 5.2, mid = (HS0 + HS1) / 2;
    box(S(mid), 0, fy - 0.9, 15.6, 1.8, HS1 - HS0 + 0.6, MARBLE_L);
    { const [x, z] = P(S(mid), 0); addWalkable(x, z, YAW, HW + 0.3, (HS1 - HS0) / 2 + 0.3, fy); }
    box(S(mid), dir * 3.6, fy + 0.012, 5.6, 0.02, HS1 - HS0 - 1, VELVET); box(S(mid), dir * 3.6, fy + 0.02, 5.0, 0.02, HS1 - HS0 - 1.6, 0xb5121f);   // the red carpet (on the door side)
    for (const o of [0.9, 6.3]) box(S(mid), dir * o, fy + 0.024, 0.14, 0.02, HS1 - HS0 - 1, GOLD);
    // walls: the back, the far side, and the door side with a wide doorway
    const wallAt = (s, off, w, d, h = WHh, col = MARBLE) => { box(S(s), off, fy + h / 2, w, h, d, col); const [x, z] = P(S(s), off); addBlocker(x, z, YAW, w / 2 + 0.05, d / 2 + 0.05, fy + h); };
    wallAt(HS0, 0, 15.6, 0.5);                                                    // back wall (behind the car)
    wallAt(mid, -dir * HW, 0.5, HS1 - HS0);                                       // far side
    wallAt(HS0 + 2, dir * HW, 0.5, 4); wallAt(HS1 - 1.5, dir * HW, 0.5, 3);       // door side: a 6 m doorway between
    box(S(mid + 0.25), dir * HW, fy + WHh - 0.5, 0.5, 1.0, 6, MARBLE);
    wallAt(HS1, dir * 5, 5.4, 0.5); wallAt(HS1, -dir * 5.4, 4.6, 0.5);            // the front, either side of the tunnel mouth
    box(S(HS1), -dir * 0.4, fy + WHh - 0.5, 5.2, 1.0, 0.5, MARBLE);
    // gold trim: door frame, skirting, the tunnel mouth's arch
    for (const ds of [mid - 2.75, mid + 3.25]) box(S(ds), dir * HW, fy + 2.1, 0.62, 4.2, 0.25, GOLD);
    box(S(mid + 0.25), dir * HW, fy + 4.3, 0.62, 0.25, 6.2, GOLD);
    for (const o of [-3.1, 2.3]) box(S(HS1), -dir * 0.4 + o, fy + 2.1, 0.25, 4.2, 0.62, GOLD);
    box(S(HS1), -dir * 0.4, fy + 4.3, 5.6, 0.25, 0.62, GOLD);
    // roof: white with a red edge and a light blue line (the house's colours), a gold cap
    box(S(mid), 0, fy + WHh + 0.2, 17, 0.4, HS1 - HS0 + 2, WHITE); box(S(mid), 0, fy + WHh - 0.06, 17.3, 0.2, HS1 - HS0 + 2.3, RED); box(S(mid), 0, fy + WHh + 0.42, 15, 0.06, 1.0, LBLUE);
    // a lit ceiling, a chandelier, two gold pillars, a velvet bench
    box(S(mid), 0, fy + WHh - 0.2, 14.6, 0.06, HS1 - HS0 - 0.6, 0x3a3630, glow);
    { const [x, z] = P(S(mid), dir * 3.6);
      for (const [r, y] of [[1.5, 4.1], [1.05, 3.75], [0.6, 3.4]]) { const t = new THREE.TorusGeometry(r, 0.06, 8, 28); t.rotateX(Math.PI / 2); solid.push({ geo: t, color: GOLD, x, y: fy + y, z }); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; glow.push({ geo: BX(0.12, 0.2, 0.12), color: 0xfff1c8, x: x + Math.cos(a) * r, y: fy + y - 0.16, z: z + Math.sin(a) * r }); } }
      solid.push({ geo: CYL(0.03, 0.03, 1.1, 6), color: GOLD, x, y: fy + 4.6, z }); }
    for (const ds of [HS0 + 1.2, HS1 - 1.2]) { const [x, z] = P(S(ds), dir * 1.9); solid.push({ geo: CYL(0.28, 0.28, WHh - 0.3, 18), color: GOLD, x, y: fy + (WHh - 0.3) / 2, z }); addBlocker(x, z, 0, 0.3, 0.3, fy + WHh); }
    box(S(HS0 + 0.9), dir * 4.6, fy + 0.3, 3.4, 0.6, 0.8, VELVET); box(S(HS0 + 0.55), dir * 4.6, fy + 0.85, 3.4, 0.6, 0.2, VELVET); box(S(HS0 + 0.9), dir * 4.6, fy + 0.03, 3.6, 0.06, 1.0, GOLD);
    // the platform edge beside the car: a gold line and a low glass screen with a gap at the car's door
    box(S(mid), dir * 1.72, fy + 0.03, 0.12, 0.04, HS1 - HS0 - 1, GOLD);
    // the sign over the doorway, outside and inside
    { const mat = new THREE.MeshBasicMaterial({ map: signTex(end ? 'to the Mansion' : 'to the Airfield') });
      for (const o of [HW + 0.27, HW - 0.27]) { const [x, z] = P(S(mid + 0.25), dir * o); const m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.98), mat); m.position.set(x, fy + WHh - 0.5, z); m.rotation.y = Math.atan2(nx * dir * (o > HW ? 1 : -1), nz * dir * (o > HW ? 1 : -1)); root.add(m); } }
    // the ramp house: a long low black-and-gold building over the part of the tunnel that is not yet under the ground
    { const R0 = HS1 + 0.25, R1 = 48, rm = (R0 + R1) / 2, rl = R1 - R0;
      box(S(rm), -dir * 0.4, fy + 2.3, 8.4, 4.6, rl, MARBLE); box(S(rm), -dir * 0.4, fy + 4.7, 9, 0.3, rl + 0.4, WHITE); box(S(rm), -dir * 0.4, fy + 4.5, 9.2, 0.16, rl + 0.6, RED);
      for (let q = R0 + 3; q < R1; q += 6) for (const o of [-4.25, 4.25]) { box(S(q), -dir * 0.4 + o, fy + 2.3, 0.12, 4.6, 0.5, GOLD); box(S(q + 3), -dir * 0.4 + o, fy + 2.6, 0.1, 1.4, 2.2, 0xfff1c8, glow); }
      const [x, z] = P(S(rm), -dir * 0.4); addBlocker(x, z, YAW, 4.3, rl / 2, fy + 4.6);
      const [hx, hz] = P(S(rm + 2), 0); addTerrainHole(hx, fy - 2, hz, YAW, 3.6, 7, rl / 2 - 1.5); }
    const [bx, bz] = P(S(mid + 1), dir * 3.6), [ox, oz] = P(S(mid + 0.25), dir * (HW + 3));
    stations.push({ x: bx, z: bz, y: fy, out: { x: ox, z: oz } });
  }
  const sm0 = new THREE.Mesh(mergeParts(solid), PART_MAT); sm0.castShadow = true; sm0.receiveShadow = true; root.add(sm0);
  root.add(new THREE.Mesh(mergeParts(glow), new THREE.MeshBasicMaterial({ vertexColors: true })));

  // ---- the car: a short round-nosed capsule, red with a white band and a light blue line, gold inside ----
  const car = new THREE.Group(); car.rotation.order = 'YXZ';
  {
    const CL = 8.4, CR = 1.5, hull = [], inside = [];
    const tube = new THREE.CylinderGeometry(CR, CR, CL - 2.4, 28, 1, true); tube.rotateX(Math.PI / 2);
    const tp = tube.toNonIndexed(), pa = tp.attributes.position, col = new Float32Array(pa.count * 3), c = new THREE.Color();
    for (let i = 0; i < pa.count; i += 6) { let y = 0; for (let k = 0; k < 6; k++) y += pa.getY(i + k) / 6;
      c.setHex(y > 0.95 ? 0xf6f6f2 : y > 0.75 ? 0x7fd0f5 : y > -0.2 ? 0xd3101c : y > -0.45 ? 0xf6f6f2 : y > -0.6 ? 0x7fd0f5 : 0xd3101c);
      for (let k = 0; k < 6; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; } }
    tp.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const hm = new THREE.Mesh(tp, new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, specular: 0xffffff, shininess: 70 })); hm.position.y = 1.72; car.add(hm);
    for (const s of [-1, 1]) {                                     // glass noses, a gold ring where each joins the body
      const nose = new THREE.SphereGeometry(CR, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); nose.rotateX(s * Math.PI / 2); nose.scale(1, 1, 0.8);
      const nm = new THREE.Mesh(nose, new THREE.MeshPhongMaterial({ color: 0xbfe6f4, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, specular: 0xffffff, shininess: 120 })); nm.position.set(0, 1.72, s * (CL / 2 - 1.2)); car.add(nm);
      const ring = new THREE.TorusGeometry(CR + 0.02, 0.07, 8, 32); hull.push({ geo: ring, color: GOLD, y: 1.72, z: s * (CL / 2 - 1.2) });
      inside.push({ geo: BX(1.5, 0.5, 0.5), color: MARBLE, y: 0.85, z: s * 2.7 }); inside.push({ geo: BX(1.5, 0.05, 0.54), color: GOLD, y: 1.12, z: s * 2.7 });   // a little console under each window
      hull.push({ geo: BX(0.5, 0.12, 0.1), color: 0xfff1c8, y: 0.9, z: s * (CL / 2 - 0.05) });
    }
    inside.push({ geo: BX(2.3, 0.1, CL - 2.4), color: 0x241014, y: 0.52 });                                                        // floor
    inside.push({ geo: BX(0.7, 0.02, CL - 2.6), color: VELVET, y: 0.58 });
    for (const s of [-1, 1]) { inside.push({ geo: BX(0.5, 0.45, 3.6), color: VELVET, x: s * 0.95, y: 0.8 }); inside.push({ geo: BX(0.14, 0.7, 3.6), color: VELVET, x: s * 1.2, y: 1.3 }); inside.push({ geo: BX(0.52, 0.05, 3.7), color: GOLD, x: s * 0.95, y: 0.57 });
      const rail = CYL(0.025, 0.025, CL - 3, 8); rail.rotateX(Math.PI / 2); inside.push({ geo: rail, color: GOLD, x: s * 0.55, y: 2.75 }); }
    hull.push({ geo: BX(1.9, 0.35, CL - 1.6), color: MARBLE, y: 0.3 });                                                            // the skirt and the running gear under it
    for (const z of [-2.4, 2.4]) for (const s of [-1, 1]) { const w = CYL(0.3, 0.3, 0.12, 16); w.rotateZ(Math.PI / 2); hull.push({ geo: w, color: GOLD, x: s * 0.75, y: 0.3, z }); }
    car.add(new THREE.Mesh(mergeParts(hull), PART_MAT));
    const im = new THREE.Mesh(mergeParts(inside), new THREE.MeshBasicMaterial({ vertexColors: true })); car.add(im);                // (evenly lit: there is no sun down there)
    const lamp = new THREE.Mesh(BX(0.5, 0.04, CL - 3.4), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); lamp.position.y = 3.12; car.add(lamp);
    car.traverse((o) => { if (o.isMesh) { o.userData.noCull = true; o.__noCull = true; o.frustumCulled = false; } });
  }
  scene.add(car);

  // ---- running it ----
  const VMAX = 30, ACC = 5;
  let s = 0, v = 0, goal = 0, state = 'idle', facing = 1, wait = 0;       // goal: 0 = the mansion end, L = the airfield end
  const ride = { name: 'Jack Line', emoji: '🚇', board: { x: stations[0].out.x, z: stations[0].out.z }, mounts: [car], seat: { x: 0, y: 0.6, z: 0 }, camDist: 4, eye: new THREE.Vector3(0, 1.75, 1.3) };
  function place() {
    const [x, z] = P(s), y = railY(s), y2 = railY(Math.min(L, s + 0.5)) - railY(Math.max(0, s - 0.5));
    car.position.set(x, y, z); car.rotation.y = facing > 0 ? YAW : YAW + Math.PI; car.rotation.x = -Math.atan2(y2, 1) * facing;
  }
  place();
  const api = {
    root, car, ride, stations, length: L, arrived: false, railY, P,
    get at() { return state === 'idle' ? (s < L / 2 ? 0 : 1) : -1; },           // which station the car is standing at (-1: on its way)
    get moving() { return state !== 'idle'; },
    // send the car to the other end (or call it to this one)
    go(toEnd, delay = 1.5) { if (state !== 'idle') return false; const g = toEnd ? L : 0; if (Math.abs(g - s) < 1) return false; goal = g; facing = g > s ? 1 : -1; wait = delay; state = 'wait'; api.arrived = false; place(); return true; },
    update(dt) {
      if (state === 'wait') { wait -= dt; if (wait <= 0) state = 'run'; return; }
      if (state !== 'run') return;
      const left = Math.abs(goal - s), want = Math.min(VMAX, Math.sqrt(2 * ACC * 0.8 * left) + 0.25);
      v = want > v ? Math.min(want, v + ACC * dt) : want;
      const step = Math.min(left, v * dt); s += facing * step;
      if (left - step < 0.02) { s = goal; v = 0; state = 'idle'; api.arrived = true; const st = stations[goal > 0 ? 1 : 0]; ride.board.x = st.out.x; ride.board.z = st.out.z; }
      place();
    },
  };
  return api;
}

export function buildJackMansion(scene, rail) {
  const root = new THREE.Group(); root.name = 'jack-mansion'; scene.add(root);
  const M = (parts, mat = PART_MAT) => { const m = new THREE.Mesh(mergeParts(parts), mat); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const plain = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m; };

  // ============================== Jack's Station ==============================
  const p0 = rail.at(rail.jackS), td = rail.dirAt(rail.jackS);
  const TX = td.x, TZ = td.z, NX = TZ, NZ = -TX;         // t: up the line; n: toward the house
  const side = (JACK_HOUSE.x - p0[0]) * NX + (JACK_HOUSE.z - p0[2]) * NZ > 0 ? 1 : -1;
  const nx = NX * side, nz = NZ * side, RY = Math.atan2(-TZ, TX);
  const W = (u, v) => [p0[0] + TX * u + nx * v, p0[2] + TZ * u + nz * v];
  const TY = p0[1], PY = TY + 0.5;                       // platform top
  const PL = 58, EDGE = 1.75, PD = 9;                    // platform length, edge from the track middle, depth
  {
    const parts = [];
    const box = (u, v, y, w, h, d, color) => { const [x, z] = W(u, v); parts.push({ geo: BX(w, h, d), color, x, y, z, ry: RY }); };
    box(0, EDGE + PD / 2, PY - 0.9, PL, 1.8, PD, CONC);                       // the platform
    box(0, EDGE + 0.3, PY + 0.011, PL, 0.02, 0.6, RED);                       // the red edge line
    box(0, EDGE + 0.75, PY + 0.011, PL, 0.02, 0.18, WHITE);
    // the shelter: a thin white roof on red posts, a glass back
    const CL = 30, CV = EDGE + 4.6;
    box(0, CV, PY + 3.7, CL + 2, 0.22, 6.4, WHITE);
    box(0, CV, PY + 3.52, CL + 2.2, 0.16, 6.6, RED);
    for (let u = -CL / 2; u <= CL / 2 + 0.1; u += 6) for (const v of [CV - 2.4, CV + 2.4]) box(u, v, PY + 1.76, 0.22, 3.52, 0.22, RED);
    for (const u of [-9, 9]) {                                                // benches
      box(u, CV + 1.6, PY + 0.45, 3.2, 0.1, 0.6, WOOD); box(u, CV + 1.86, PY + 0.8, 3.2, 0.5, 0.08, WOOD);
      for (const du of [-1.4, 1.4]) box(u + du, CV + 1.6, PY + 0.22, 0.08, 0.44, 0.5, DARK);
    }
    for (const u of [-26, -13, 13, 26]) { box(u, EDGE + PD - 0.6, PY + 2.2, 0.14, 4.4, 0.14, DARK); box(u, EDGE + PD - 1.0, PY + 4.4, 0.3, 0.12, 1.0, DARK); }
    M(parts);
    const [gx, gz] = W(0, CV + 2.4);
    plain(BX(CL, 2.6, 0.06), GLASS_MAT, gx, PY + 1.9, gz, RY);
    const sign = textTex(1024, 160, (g, w, h) => {
      g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
      g.font = 'bold 96px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("JACK'S STATION", w / 2, h / 2 + 4);
    });
    const signMat = new THREE.MeshBasicMaterial({ map: sign });
    for (const u of [-20, 20]) {
      const [sx, sz] = W(u, EDGE + PD - 0.5);
      plain(new THREE.PlaneGeometry(8, 1.25), signMat, sx + nx * 0.04, PY + 2.9, sz + nz * 0.04, Math.atan2(nx, nz));
      plain(new THREE.PlaneGeometry(8, 1.25), signMat, sx - nx * 0.04, PY + 2.9, sz - nz * 0.04, Math.atan2(-nx, -nz));
      M([{ geo: BX(0.16, 2.3, 0.16), color: DARK, x: sx - TX * 3.6, y: PY + 1.15, z: sz - TZ * 3.6 }, { geo: BX(0.16, 2.3, 0.16), color: DARK, x: sx + TX * 3.6, y: PY + 1.15, z: sz + TZ * 3.6 }]);
    }
    const [cx, cz] = W(0, EDGE + PD / 2);
    addWalkable(cx, cz, RY, PL / 2, PD / 2, PY);
  }

  // ============================== the stair up the mountain ==============================
  const FY = 90.35;                                      // the house floor
  const GY = 90.05;                                      // paths on the level top
  const STAIR_V0 = EDGE + PD, STAIR_RUN = 50, STAIR_W = 5;
  {
    const N = 90, run = STAIR_RUN / N, rise = (GY - PY) / N, parts = [];
    for (let i = 0; i < N; i++) {
      const v = STAIR_V0 + (i + 0.5) * run, y = PY + (i + 1) * rise, [x, z] = W(0, v);
      const base = Math.min(heightAt(x, z), y) - 1.2;
      const landing = i % 30 === 29;
      parts.push({ geo: BX(STAIR_W, y - base, run + 0.02), color: landing ? WHITE : i % 2 ? CONC : CONC_D, x, y: (y + base) / 2, z, ry: RY });
      for (const s of [-1, 1]) {                         // low side walls, red on top
        const [wx, wz] = W(s * (STAIR_W / 2 + 0.2), v);
        parts.push({ geo: BX(0.4, y - base + 0.9, run + 0.02), color: WHITE, x: wx, y: (y + 0.9 + base) / 2, z: wz, ry: RY });
        parts.push({ geo: BX(0.44, 0.1, run + 0.02), color: RED, x: wx, y: y + 0.95, z: wz, ry: RY });
      }
      addWalkable(x, z, RY, STAIR_W / 2, run / 2 + 0.05, y);
    }
    M(parts);
    for (const s of [-1, 1]) { const [bx, bz] = W(s * (STAIR_W / 2 + 0.2), STAIR_V0 + STAIR_RUN / 2); addBlocker(bx, bz, RY, 0.25, STAIR_RUN / 2, GY + 1.0); }
  }
  const [topX, topZ] = W(0, STAIR_V0 + STAIR_RUN);

  // ============================== the house ==============================
  const HX = JACK_HOUSE.x, HZ = JACK_HOUSE.z;
  const X0 = HX - 25, X1 = HX + 25, ZF = HZ - 13, ZB = HZ + 13;   // ZF: the front (toward the station), ZB: the back
  const WH = 4.4, RYF = FY + WH;
  const solid = [], glow = [];
  const B = (x, y, z, w, h, d, color, list = solid) => list.push({ geo: BX(w, h, d), color, x, y, z });
  function wall(x0, z0, x1, z1, opt = {}) {
    const T = 0.3, h = opt.h || WH, horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0), len = Math.hypot(x1 - x0, z1 - z0);
    const mx0 = (x0 + x1) / 2, mz0 = (z0 + z1) / 2, segs = [];
    let a = -len / 2;
    for (const [gc, gw] of (opt.gaps || []).slice().sort((p, q) => p[0] - q[0])) { if (gc - gw / 2 > a) segs.push([a, gc - gw / 2]); a = gc + gw / 2; }
    if (a < len / 2) segs.push([a, len / 2]);
    for (const [s0, s1] of segs) {
      const off = (s0 + s1) / 2, sl = s1 - s0, mx = horiz ? mx0 + off : mx0, mz = horiz ? mz0 : mz0 + off, gw = horiz ? sl : T, gd = horiz ? T : sl;
      if (opt.glass) {
        plain(BX(gw, h - 0.5, gd), GLASS_MAT, mx, FY + 0.25 + (h - 0.5) / 2, mz);
        B(mx, FY + 0.125, mz, gw, 0.25, gd, WHITE);                           // sill
        const n = Math.max(1, Math.round(sl / 3));
        for (let i = 0; i <= n; i++) { const o = -sl / 2 + (sl * i) / n; B(horiz ? mx + o : mx, FY + h / 2, horiz ? mz : mz + o, 0.12, h, 0.12, DARK); }
      } else B(mx, FY + h / 2, mz, gw, h, gd, opt.color != null ? opt.color : WHITE);
      addBlocker(mx, mz, 0, gw / 2 + 0.05, gd / 2 + 0.05, FY + h);
    }
    for (const [gc, gw] of opt.gaps || []) {                                   // the head over each doorway
      const mx = horiz ? mx0 + gc : mx0, mz = horiz ? mz0 : mz0 + gc;
      B(mx, FY + h - 0.5, mz, horiz ? gw : T, 1.0, horiz ? T : gw, opt.glass ? DARK : opt.color != null ? opt.color : WHITE);
    }
  }
  // ground under and around: a slab, and the front walk from the stair
  B(HX, FY - 1.5, HZ, 50.6, 3.0, 26.6, CONC);
  B(HX + 33, FY - 0.6, HZ - 3, 15.6, 1.2, 20.6, CONC);                          // the garage's slab
  addWalkable(HX, HZ, 0, 25.3, 13.3, FY);
  addWalkable(HX + 33, HZ - 3, 0, 7.8, 10.3, FY);
  {
    const z0 = topZ - 0.4, z1 = ZF - 0.2, mz = (z0 + z1) / 2, len = z1 - z0;
    B(topX, GY - 0.75, mz, 6, 1.5, len, CONC); B(topX - 2.7, GY + 0.012, mz, 0.3, 0.02, len, RED); B(topX + 2.7, GY + 0.012, mz, 0.3, 0.02, len, RED);
    addWalkable(topX, mz, 0, 3, len / 2, GY);
    for (let i = 0; i < 2; i++) { const z = z1 - 0.9 + i * 0.45; B(topX, GY + 0.1 * (i + 1) - 0.4, z, 6, 0.8, 0.5, WHITE); addWalkable(topX, z, 0, 3, 0.26, GY + 0.1 * (i + 1)); }
    // the drive from the garage round to the front walk (the minivan's road will meet it)
    const gx = HX + 33, gz0 = topZ + 6, gz1 = HZ - 13.3;
    B(gx, GY - 0.75, (gz0 + gz1) / 2, 7, 1.5, gz1 - gz0, CONC_D); addWalkable(gx, (gz0 + gz1) / 2, 0, 3.5, (gz1 - gz0) / 2, GY);
    B((topX + 3 + gx) / 2, GY - 0.75, gz0 + 3.5, gx - topX - 3 + 3.5, 1.5, 7, CONC_D); addWalkable((topX + 3 + gx) / 2, gz0 + 3.5, 0, (gx - topX - 3 + 3.5) / 2, 3.5, GY);
  }
  // outside walls: glass front and back, white ends
  wall(X0, ZF, X1, ZF, { glass: true, gaps: [[topX - HX, 4]] });
  wall(X0, ZB, X1, ZB, { glass: true, gaps: [[0, 6]] });
  wall(X0, ZF, X0, ZB); wall(X1, ZF, X1, ZB, { gaps: [[-6, 2.4]] });            // (a door through to the garage)
  // inside walls: the hall in the middle, two rooms each side
  wall(HX - 9, ZF, HX - 9, ZB, { gaps: [[-6.5, 2.6], [6.5, 2.6]] });
  wall(HX + 9, ZF, HX + 9, ZB, { gaps: [[-6.5, 2.6], [6.5, 2.6]] });
  wall(X0, HZ, HX - 9, HZ, { color: RED }); wall(HX + 9, HZ, X1, HZ, { color: RED });
  // the garage: white box, open to the front
  { const gx0 = HX + 26, gx1 = HX + 40, gz0 = HZ - 13, gz1 = HZ + 7;
    wall(gx1, gz0, gx1, gz1); wall(gx0, gz1, gx1, gz1); wall(gx0, gz0, gx0, HZ - 7.4); wall(gx0, HZ - 4.6, gx0, gz1);
    wall(gx0, gz0, gx1, gz0, { gaps: [[0, 9]], color: WHITE });
    B(HX + 33, RYF + 0.2, HZ - 3, 15.2, 0.4, 21.2, WHITE); B(HX + 33, RYF - 0.05, HZ - 3, 15.5, 0.3, 21.5, RED);
    B(HX + 25.5, FY + WH / 2, HZ - 6, 1.3, WH, 2.6, WHITE); B(HX + 25.5, RYF + 0.1, HZ - 6, 1.3, 0.3, 3.2, WHITE);   // the short link to the house
    for (let i = 0; i < 3; i++) B(HX + 33, FY + 0.012, HZ - 9 + i * 5.5, 12, 0.02, 0.25, RED);
  }
  // the roof: a wide white slab with a red edge, and a red upper band with a white stripe over the hall
  B(HX, RYF + 0.25, HZ, 56, 0.5, 31, WHITE);
  B(HX, RYF - 0.1, HZ, 56.4, 0.3, 31.4, RED);
  B(HX, RYF + 1.5, HZ, 20, 2.0, 22, RED); B(HX, RYF + 1.5, HZ, 20.1, 0.5, 22.1, WHITE); B(HX, RYF + 2.6, HZ, 22, 0.25, 24, WHITE);
  B(HX, RYF + 2.9, HZ - 4, 1.2, 0.5, 14, RED);                                  // a fin on top
  for (const x of [X0 - 2, X1 + 2]) for (const z of [ZF - 1.6, ZB + 1.6]) B(x, FY + WH / 2 - 0.3, z, 0.35, WH + 0.6, 0.35, RED);
  // floors
  B(HX, FY + 0.012, HZ, 17.6, 0.02, 25.6, 0xe9e6df);                            // hall: pale stone
  B(HX, FY + 0.02, HZ, 6, 0.02, 25.6, RED); B(HX, FY + 0.028, HZ, 1.2, 0.02, 25.6, WHITE);   // the red runner, a white line down it
  B(HX - 17, FY + 0.012, HZ - 6.5, 15.6, 0.02, 12.6, 0x3f6b4a);                 // train room: green
  B(HX - 17, FY + 0.012, HZ + 6.5, 15.6, 0.02, 12.6, 0x2a2d33);                 // work room: dark
  B(HX + 17, FY + 0.012, HZ - 6.5, 15.6, 0.02, 12.6, 0x31343b);                 // game room
  B(HX + 17, FY + 0.012, HZ + 6.5, 15.6, 0.02, 12.6, WOOD);                     // bedroom: wood
  // an evenly lit ceiling (the roof's own underside is in shadow and reads as dark red)
  B(HX, RYF - 0.3, HZ, 49.7, 0.06, 25.7, 0xd6d4ce, glow); B(HX + 33, RYF - 0.3, HZ - 3, 13.7, 0.06, 19.7, 0xd6d4ce, glow);
  // ceiling lights
  for (let x = -20; x <= 20; x += 8) for (const z of [-6.5, 6.5]) B(HX + x, RYF - 0.36, HZ + z, 2.4, 0.06, 0.5, 0xfffbea, glow);

  // ---- the hall ----
  for (const s of [-1, 1]) {
    B(HX + s * 6.3, FY + 0.45, HZ + 3, 1.6, 0.5, 6, WHITE); B(HX + s * 7.0, FY + 0.95, HZ + 3, 0.4, 0.9, 6, RED);
    addBlocker(HX + s * 6.5, HZ + 3, 0, 1.0, 3, FY + 1.2);
    B(HX + s * 7.6, FY + 1.1, HZ - 8, 0.8, 2.2, 0.8, DARK); B(HX + s * 7.6, FY + 2.5, HZ - 8, 1.4, 0.9, 1.4, GRASSY);   // planters
  }
  B(HX + 4.2, FY + 0.35, HZ + 3, 1.4, 0.12, 2.6, DARK);                          // low table (one side so the way through is clear)

  // ---- the train room (front left): a big model railway on a table, shelves of models ----
  const trainTable = { x: HX - 17, z: HZ - 6.5, y: FY + 1.0 };
  {
    const { x, z, y } = trainTable;
    B(x, y - 0.5, z, 10, 1.0, 7, WOOD_D); B(x, y + 0.02, z, 10.2, 0.06, 7.2, 0x4f8a52);
    addBlocker(x, z, 0, 5.1, 3.6, y + 0.4);
    B(x - 2.5, y + 0.45, z + 1.2, 2.6, 0.8, 2.0, 0x8a8f86); B(x - 2.5, y + 1.0, z + 1.2, 1.4, 0.5, 1.0, WHITE);          // a mountain with snow
    B(x + 3, y + 0.2, z - 1.8, 1.0, 0.3, 0.5, RED_D); B(x + 3, y + 0.42, z - 1.8, 1.1, 0.14, 0.6, DARK);                  // a little station
    for (let i = 0; i < 5; i++) { B(X0 + 0.5, FY + 1.0 + i * 0.55, HZ - 6.5, 0.5, 0.05, 9, WOOD);                        // shelves on the end wall
      for (let k = 0; k < 6; k++) B(X0 + 0.5, FY + 1.13 + i * 0.55, HZ - 10.3 + k * 1.5, 0.22, 0.2, 1.0, [RED, DARK, 0x2b6fd6, 0xe0aa22, 0x3d7a4a, WHITE][(i + k) % 6]); }
  }
  // ---- the work room (back left): desks, the big line map, the wall of screens (they come alive in a later part) ----
  const screens = [];
  {
    const x = HX - 17, z = HZ + 6.5;
    for (const dx of [-4, 0, 4]) { B(x + dx, FY + 0.74, z + 1.5, 3.2, 0.08, 1.3, WHITE); B(x + dx, FY + 0.37, z + 1.5, 3.0, 0.74, 0.1, DARK); B(x + dx, FY + 1.05, z + 1.9, 1.3, 0.55, 0.06, BLACK); B(x + dx, FY + 0.5, z + 0.4, 0.7, 1.0, 0.7, RED); addBlocker(x + dx, z + 1.5, 0, 1.6, 0.7, FY + 1.2); }
    // screens on the red wall (the room's front side)
    for (let r = 0; r < 2; r++) for (let c = 0; c < 6; c++) {
      const sx = x - 6.25 + c * 2.5, sy = FY + 1.5 + r * 1.5, sz = HZ + 0.22;
      B(sx, sy, sz - 0.03, 2.36, 1.3, 0.06, BLACK);
      screens.push({ x: sx, y: sy, z: sz + 0.012 });
    }
    // (the maps, the radio, the schedule and the live pictures on these walls are made in jackwork.js)
  }
  // ---- the game room (front right): the arcade machine, a pool table, a racing seat ----
  const arcadePoint = { x: HX + 22.5, z: HZ - 9.5 };
  {
    const x = HX + 17, z = HZ - 6.5;
    B(arcadePoint.x + 1.3, FY + 1.0, arcadePoint.z, 0.9, 2.0, 1.0, RED); B(arcadePoint.x + 0.86, FY + 1.45, arcadePoint.z, 0.06, 0.6, 0.7, 0x102a4a, glow); B(arcadePoint.x + 0.8, FY + 0.95, arcadePoint.z, 0.4, 0.1, 0.8, DARK);
    addBlocker(arcadePoint.x + 1.3, arcadePoint.z, 0, 0.5, 0.6, FY + 2);
    B(x - 1, FY + 0.8, z, 4.4, 0.2, 2.4, 0x1f7a3a); B(x - 1, FY + 0.86, z, 4.7, 0.12, 2.7, WOOD_D); B(x - 1, FY + 0.9, z, 4.4, 0.06, 2.4, 0x23904a);
    for (const dx of [-2, 2]) for (const dz of [-1, 1]) B(x - 1 + dx, FY + 0.35, z + dz, 0.2, 0.7, 0.2, WOOD_D);
    addBlocker(x - 1, z, 0, 2.4, 1.4, FY + 1.0);
    B(x + 5, FY + 0.35, z + 4, 1.0, 0.5, 2.2, RED); B(x + 5, FY + 0.9, z + 4.9, 0.9, 1.0, 0.25, WHITE); B(x + 5, FY + 1.3, z + 2.6, 1.8, 1.0, 0.08, BLACK); B(x + 5, FY + 1.3, z + 2.65, 1.6, 0.85, 0.02, 0x16324f, glow);
    addBlocker(x + 5, z + 4, 0, 0.6, 1.2, FY + 1.0);
  }
  // ---- the bedroom (back right) ----
  {
    const x = HX + 17, z = HZ + 6.5;
    B(x + 4.5, FY + 0.3, z, 2.4, 0.6, 3.2, WHITE); B(x + 4.2, FY + 0.68, z, 1.9, 0.2, 3.0, RED); B(x + 4.2, FY + 0.8, z, 0.3, 0.06, 3.0, WHITE);
    B(x + 5.3, FY + 0.76, z, 0.6, 0.22, 2.4, OFFW); B(x + 5.75, FY + 0.9, z, 0.14, 1.8, 3.4, DARK);
    addBlocker(x + 4.6, z, 0, 1.3, 1.7, FY + 1.0);
    for (const dz of [-2.4, 2.4]) { B(x + 5.3, FY + 0.3, z + dz, 0.7, 0.6, 0.7, DARK); B(x + 5.3, FY + 0.85, z + dz, 0.25, 0.5, 0.25, 0xfff0c0, glow); }
    B(x - 3, FY + 1.2, HZ + 0.6, 6, 2.4, 0.7, WHITE); B(x - 3, FY + 1.2, HZ + 0.97, 0.06, 2.3, 0.02, DARK); addBlocker(x - 3, HZ + 0.6, 0, 3, 0.5, FY + 2.4);   // wardrobe
    B(x - 2, FY + 0.02, z + 1, 5, 0.02, 3.6, 0xf0ece4);                         // rug
  }

  // ============================== behind the house: the pool terrace ==============================
  const TZ0 = ZB + 0.3, TZ1 = ZB + 17;                                        // terrace depth
  const pool = { x: HX, z: ZB + 9, hw: 12, hd: 4.5 };
  {
    const midZ = (TZ0 + TZ1) / 2, dz = (TZ1 - TZ0) / 2;
    // deck all round the pool (the pool itself is not walkable ground: you wade in it)
    const deck = (cx, cz, hw, hd) => { B(cx, FY - 1.5, cz, hw * 2, 3.0, hd * 2, OFFW); addWalkable(cx, cz, 0, hw, hd, FY); };
    deck(HX, (TZ0 + pool.z - pool.hd) / 2, 27, (pool.z - pool.hd - TZ0) / 2);
    deck(HX, (TZ1 + pool.z + pool.hd) / 2, 27, (TZ1 - pool.z - pool.hd) / 2);
    deck(HX - (27 + pool.hw) / 2, pool.z, (27 - pool.hw) / 2, pool.hd);
    deck(HX + (27 + pool.hw) / 2, pool.z, (27 - pool.hw) / 2, pool.hd);
    // the pool: a white basin with red lane lines, a red rim, a slide, loungers
    B(pool.x, FY - 1.15, pool.z, pool.hw * 2, 0.1, pool.hd * 2, WHITE);
    for (let i = -1; i <= 1; i++) B(pool.x, FY - 1.09, pool.z + i * 2.6, pool.hw * 2 - 1, 0.02, 0.3, RED);
    B(pool.x, FY - 1.09, pool.z, 5.2, 0.022, 5.2, RED); B(pool.x, FY - 1.085, pool.z, 4.2, 0.022, 4.2, WHITE); B(pool.x, FY - 1.08, pool.z, 1.0, 0.022, 4.2, RED);   // a red-and-white square in the middle
    for (const [cx, cz, w, d] of [[0, -pool.hd, pool.hw * 2 + 0.6, 0.3], [0, pool.hd, pool.hw * 2 + 0.6, 0.3], [-pool.hw, 0, 0.3, pool.hd * 2], [pool.hw, 0, 0.3, pool.hd * 2]]) B(pool.x + cx, FY + 0.03, pool.z + cz, w, 0.08, d, RED);
    plain(BX(pool.hw * 2, 0.9, pool.hd * 2), WATER_MAT, pool.x, FY - 0.6, pool.z);
    addWalkable(pool.x, pool.z, 0, pool.hw, pool.hd, FY - 1.1);
    // the slide at the east end
    { const sx = pool.x + pool.hw + 3.2, sz = pool.z;
      B(sx + 1.2, FY + 1.5, sz, 0.9, 3.0, 0.9, WHITE); B(sx + 1.2, FY + 3.05, sz, 1.6, 0.1, 1.6, RED);
      const g = BX(4.6, 0.12, 1.1); g.rotateZ(0.56); solid.push({ geo: g, color: RED, x: sx - 0.9, y: FY + 1.75, z: sz });
      for (const s of [-0.6, 0.6]) { const r = BX(4.6, 0.3, 0.08); r.rotateZ(0.56); solid.push({ geo: r, color: WHITE, x: sx - 0.9, y: FY + 1.92, z: sz + s }); }
      addBlocker(sx + 1.2, sz, 0, 0.6, 0.6, FY + 3); }
    for (let i = 0; i < 5; i++) { const lx = HX - 10 + i * 5, lz = TZ1 - 2.2;
      B(lx, FY + 0.3, lz, 0.8, 0.12, 2.0, WHITE); B(lx, FY + 0.55, lz + 0.8, 0.8, 0.5, 0.12, i % 2 ? RED : WHITE); B(lx, FY + 0.15, lz, 0.7, 0.3, 1.6, DARK); }
    for (const s of [-1, 1]) { B(HX + s * 20, FY + 1.3, TZ1 - 2.2, 0.1, 2.6, 0.1, DARK); solid.push({ geo: CYL(0.1, 1.9, 0.6, 10), color: s > 0 ? RED : WHITE, x: HX + s * 20, y: FY + 2.7, z: TZ1 - 2.2 }); }
    // a low glass rail along the back edge, open in the middle to the golden train
    for (const s of [-1, 1]) { plain(BX(22, 1.0, 0.06), GLASS_MAT, HX + s * 16, FY + 0.5, TZ1); addBlocker(HX + s * 16, TZ1, 0, 11, 0.15, FY + 1.0); }
  }

  // ============================== the golden train ==============================
  // a streamlined diesel and two double-deck coaches, all in gold, on a short display track. Just to look at.
  {
    const gz = TZ1 + 13, gy = heightAt(HX, gz), by = Math.max(gy, GY) + 0.5;
    B(HX, by - 2.0, gz, 66, 4.0, 7, 0x2a2c30); B(HX, by + 0.02, gz, 66.4, 0.06, 7.4, WHITE); B(HX, by + 0.06, gz, 64, 0.04, 5, 0x55504a);
    addWalkable(HX, gz, 0, 33.2, 3.7, by + 0.05);
    for (const s of [-0.72, 0.72]) B(HX, by + 0.16, gz + s, 64, 0.14, 0.1, 0x9a9da2);
    for (let x = -31; x <= 31; x += 1.4) B(HX + x, by + 0.09, gz, 0.26, 0.08, 2.4, 0x3a2f26);
    // the real engine and coach models, every part turned to gold
    const cars = [buildCharger(), buildSuperliner(), buildSuperliner()], tot = cars.reduce((n, c) => n + (c.length || 20) + 0.8, -0.8);
    let x = tot / 2;
    for (const car of cars) {
      const L = car.length || 20;
      car.group.traverse((o) => { if (o.isMesh) { o.material = o.material && o.material.transparent ? GOLD_D_MAT : GOLD_MAT; o.castShadow = true; } });
      car.group.rotation.y = Math.PI / 2; car.group.position.set(HX + x - L / 2, by + 0.23, gz);
      root.add(car.group); x -= L + 0.8;
    }
    addBlocker(HX, gz, 0, tot / 2 + 0.5, 1.6, by + 5.5);
    for (const s of [-1, 1]) for (let x = -30; x <= 30; x += 12) { B(HX + x, by + 0.35, gz + s * 3.3, 0.5, 0.6, 0.5, DARK); B(HX + x, by + 0.7, gz + s * 3.3, 0.3, 0.12, 0.3, 0xfff0c0, glow); }
    // steps from the terrace
    B(HX, (FY + by) / 2 - 1.5, (TZ1 + gz - 3.7) / 2, 6, Math.abs(FY - by) + 3.2, gz - 3.7 - TZ1, OFFW);
    addWalkable(HX, (TZ1 + gz - 3.7) / 2, 0, 3, (gz - 3.7 - TZ1) / 2 + 0.1, Math.max(FY, by + 0.05));
  }

  // ============================== the helipad (west) ==============================
  const helipad = { x: HX - 52, z: HZ + 2, y: 0 };
  {
    const y = Math.max(heightAt(helipad.x, helipad.z), heightAt(helipad.x - 9, helipad.z), heightAt(helipad.x + 9, helipad.z), heightAt(helipad.x, helipad.z + 9), heightAt(helipad.x, helipad.z - 9)) + 0.25;
    helipad.y = y;
    solid.push({ geo: CYL(11, 11.4, 1.6, 40), color: CONC_D, x: helipad.x, y: y - 0.8, z: helipad.z });
    solid.push({ geo: CYL(10.2, 10.2, 0.04, 40), color: RED, x: helipad.x, y: y + 0.02, z: helipad.z });
    solid.push({ geo: CYL(9.4, 9.4, 0.04, 40), color: WHITE, x: helipad.x, y: y + 0.03, z: helipad.z });
    solid.push({ geo: CYL(8.6, 8.6, 0.04, 40), color: 0x3a3d42, x: helipad.x, y: y + 0.04, z: helipad.z });
    for (const s of [-1, 1]) B(helipad.x + s * 2.2, y + 0.07, helipad.z, 1.0, 0.03, 7, WHITE);
    B(helipad.x, y + 0.07, helipad.z, 4.4, 0.03, 1.0, WHITE);
    addWalkable(helipad.x, helipad.z, 0, 8, 8, y + 0.05); addWalkable(helipad.x, helipad.z, Math.PI / 4, 8, 8, y + 0.05);
    const px0 = helipad.x + 10, px1 = X0 - 0.3;                                 // a path to the house's end
    B((px0 + px1) / 2, GY - 0.75, helipad.z, px1 - px0, 1.5, 3, CONC); addWalkable((px0 + px1) / 2, helipad.z, 0, (px1 - px0) / 2 + 0.6, 1.5, GY);
  }

  // ============================== the treehouse (east, behind the garage) ==============================
  const treehouse = { x: HX + 50, z: HZ + 22 };
  {
    const { x, z } = treehouse, y = heightAt(x, z), top = y + 6;
    solid.push({ geo: CYL(0.9, 1.3, 7.5, 10), color: 0x6a4a2e, x, y: y + 3.6, z });
    for (const [dx, dz, r] of [[0, 0, 5.2], [3, 1.5, 3.4], [-2.6, 2.2, 3.6], [0.5, -3, 3.3]]) solid.push({ geo: new THREE.IcosahedronGeometry(r, 1), color: dx ? 0x3f7a3a : 0x4a8a44, x: x + dx, y: top + 5.5 + (dx ? -0.8 : 0.6), z: z + dz });
    B(x, top - 0.15, z, 7, 0.3, 7, WOOD); addWalkable(x, z, 0, 3.5, 3.5, top);
    B(x + 0.8, top + 1.3, z + 0.8, 4.4, 2.6, 4.4, WOOD_D); B(x + 0.8, top + 2.75, z + 0.8, 5.2, 0.3, 5.2, RED); B(x + 0.8, top + 3.0, z + 0.8, 3.6, 0.25, 3.6, WHITE);
    B(x - 1.42, top + 1.0, z + 0.4, 0.05, 1.9, 1.1, DARK); B(x + 0.8, top + 1.6, z - 1.42, 1.4, 1.0, 0.05, 0xbfe6f4);
    addBlocker(x + 0.8, z + 0.8, 0, 2.2, 2.2, top + 3);
    for (const [a, b, w, d] of [[0, -3.4, 7, 0.1], [-3.4, 1.2, 0.1, 4.6], [3.4, 0, 0.1, 7], [0, 3.4, 7, 0.1]]) { B(x + a, top + 0.55, z + b, w, 0.08, d, RED); addBlocker(x + a, z + b, 0, w / 2 + 0.05, d / 2 + 0.05, top + 1); }
    // the stair up: from the west, along the south edge
    const N = 17, run = 0.55, rise = 6 / N;
    for (let i = 0; i < N; i++) { const sx = x - 3.5 - (N - i - 0.5) * run, sy = y + (i + 1) * rise; B(sx, sy - 0.1, z - 2.2, run + 0.02, 0.2, 2.0, WOOD); addWalkable(sx, z - 2.2, 0, run / 2 + 0.05, 1.0, sy); }
    B(x - 3.5 - N * run / 2, y + 3, z - 3.25, N * run, 0.1, 0.1, WOOD_D);
  }

  // ---- more of the helmet look on the house: the stripe runs over the whole roof and down the front walk ----
  B(HX, RYF + 0.52, HZ, 5, 0.04, 31, RED); B(HX, RYF + 0.54, HZ, 3.2, 0.04, 31, WHITE);
  for (const sx of [-1.9, 1.9]) B(HX + sx, RYF + 0.56, HZ, 0.3, 0.04, 31, LBLUE);
  B(HX, RYF + 2.75, HZ, 3.2, 0.06, 24, WHITE); for (const sx of [-1.9, 1.9]) B(HX + sx, RYF + 2.76, HZ, 0.3, 0.06, 24, LBLUE);
  for (let i = 0; i < 28; i++) for (const zz of [ZF - 2.5, ZB + 2.5]) B(HX - 27 + i * 2 + 1, RYF + 0.28, zz, 2, 0.46, 0.06, i % 2 ? RED : WHITE);   // red and white blocks along the roof edge
  { const z0 = topZ - 0.4, z1 = ZF - 1.2; B(topX, GY + 0.014, (z0 + z1) / 2, 1.6, 0.02, z1 - z0, WHITE); for (const sx of [-0.95, 0.95]) B(topX + sx, GY + 0.016, (z0 + z1) / 2, 0.15, 0.02, z1 - z0, LBLUE); }
  // a helmet on a stand in the hall
  { const h = buildHelmet(0.55); h.position.set(HX - 4.2, FY + 1.75, HZ - 3); h.rotation.y = Math.PI * 0.8; root.add(h);
    B(HX - 4.2, FY + 0.6, HZ - 3, 0.9, 1.2, 0.9, WHITE); B(HX - 4.2, FY + 1.22, HZ - 3, 1.0, 0.05, 1.0, RED); addBlocker(HX - 4.2, HZ - 3, 0, 0.5, 0.5, FY + 2.3); }

  // ============================== the collection room (west of the pool terrace) ==============================
  // A glass-and-white wing for everything Jack has bought: shelves down the west and south walls, two islands in the
  // middle, and the unpack stand by the door (press E: the backpack empties onto the shelves, displayroom.js).
  // Joined to the pool terrace's west edge by a short glass link. Keeps clear of the helipad (its pad ends at z HZ+13.4).
  const collection = (() => {
    const WX0 = HX - 51, WX1 = HX - 29, WZ0 = HZ + 15, WZ1 = HZ + 33, cx = (WX0 + WX1) / 2, cz = (WZ0 + WZ1) / 2, DZ = HZ + 22;
    const roof = [];
    B(cx, FY - 1.5, cz, WX1 - WX0 + 0.6, 3.0, WZ1 - WZ0 + 0.6, CONC);
    addWalkable(cx, cz, 0, (WX1 - WX0) / 2 + 0.3, (WZ1 - WZ0) / 2 + 0.3, FY);
    wall(WX0, WZ0, WX1, WZ0, { glass: true });                                   // north: glass, looking at the helipad
    wall(WX0, WZ1, WX1, WZ1);                                                    // south: white, shelves on it
    wall(WX0, WZ0, WX0, WZ1);                                                    // west: white, shelves on it
    wall(WX1, WZ0, WX1, WZ1, { glass: true, gaps: [[DZ - cz, 3]] });             // east: glass, the door to the terrace
    for (const x of [WX0 - 0.4, WX1 + 0.4]) for (const z of [WZ0 - 0.4, WZ1 + 0.4]) B(x, FY + WH / 2 - 0.3, z, 0.35, WH + 0.6, 0.35, RED);
    // the link to the terrace: a floor, a roof, glass sides
    { const lx0 = WX1 - 0.2, lx1 = HX - 26.8, lm = (lx0 + lx1) / 2, ll = lx1 - lx0;
      B(lm, FY - 1.5, DZ, ll, 3.0, 4.2, CONC); addWalkable(lm, DZ, 0, ll / 2 + 0.2, 2.0, FY);
      B(lm, FY + 0.012, DZ, ll, 0.02, 3.0, RED);
      roof.push({ geo: BX(ll + 0.4, 0.3, 4.6), color: WHITE, x: lm, y: RYF - 0.1, z: DZ }); roof.push({ geo: BX(ll + 0.6, 0.12, 4.8), color: RED, x: lm, y: RYF - 0.3, z: DZ });
      for (const s of [-1, 1]) { plain(BX(ll, WH - 0.5, 0.06), GLASS_MAT, lm, FY + 0.25 + (WH - 0.5) / 2, DZ + s * 2.0); B(lm, FY + 0.125, DZ + s * 2.0, ll, 0.25, 0.12, WHITE); addBlocker(lm, DZ + s * 2.0, 0, ll / 2, 0.1, FY + WH); } }
    // roof: white with a red edge, the helmet stripe in light blue (no shadow: the room is lit as if by a skylight)
    roof.push({ geo: BX(WX1 - WX0 + 1.2, 0.5, WZ1 - WZ0 + 1.2), color: WHITE, x: cx, y: RYF + 0.25, z: cz });
    roof.push({ geo: BX(WX1 - WX0 + 1.6, 0.3, WZ1 - WZ0 + 1.6), color: RED, x: cx, y: RYF - 0.1, z: cz });
    roof.push({ geo: BX(WX1 - WX0 + 1.2, 0.04, 2.4), color: RED, x: cx, y: RYF + 0.52, z: cz }); roof.push({ geo: BX(WX1 - WX0 + 1.2, 0.04, 1.4), color: WHITE, x: cx, y: RYF + 0.54, z: cz });
    for (const s of [-0.85, 0.85]) roof.push({ geo: BX(WX1 - WX0 + 1.2, 0.04, 0.22), color: LBLUE, x: cx, y: RYF + 0.56, z: cz + s });
    B(cx, RYF - 0.3, cz, WX1 - WX0 - 0.4, 0.06, WZ1 - WZ0 - 0.4, 0xd6d4ce, glow);
    for (let x = WX0 + 3; x < WX1 - 1; x += 4) for (const z of [WZ0 + 4, cz + 1, WZ1 - 4]) B(x, RYF - 0.36, z, 2.4, 0.06, 0.5, 0xfffbea, glow);
    // floor: pale stone, a red runner from the door with a white line, the number 16 in the middle of the way in
    B(cx, FY + 0.012, cz, WX1 - WX0 - 0.3, 0.02, WZ1 - WZ0 - 0.3, 0xeeebe4);
    B((WX0 + 6 + WX1) / 2, FY + 0.02, DZ - 3.6, WX1 - WX0 - 6.2, 0.02, 1.8, RED); B((WX0 + 6 + WX1) / 2, FY + 0.026, DZ - 3.6, WX1 - WX0 - 6.2, 0.02, 0.3, WHITE);
    if (buildHelmet.numMat) { const d = plain(new THREE.CircleGeometry(1.1, 40), buildHelmet.numMat, cx - 4, FY + 0.042, DZ - 3.6); d.rotation.x = -Math.PI / 2; }
    // the shelves: red frames, white boards, a light blue light under each board
    const shelfCol = { frame: RED, shelf: WHITE, back: OFFW, glow: 0xcfeefe };
    const tall = [0.32, 0.82, 1.32, 1.82, 2.32], low = [0.32, 0.82, 1.32];
    const west = shelfUnit(solid, glow, { x: WX0 + 0.18, z: cz - 0.4, y: FY, yaw: Math.PI / 2, width: WZ1 - WZ0 - 1.6, rows: tall, height: 2.9, colors: shelfCol });
    addBlocker(WX0 + 0.42, cz - 0.4, 0, 0.21, (WZ1 - WZ0 - 1.6) / 2, FY + 2.9);
    const south = shelfUnit(solid, glow, { x: cx, z: WZ1 - 0.18, y: FY, yaw: Math.PI, width: WX1 - WX0 - 2, rows: tall, height: 2.9, colors: shelfCol });
    addBlocker(cx, WZ1 - 0.42, 0, (WX1 - WX0 - 2) / 2, 0.21, FY + 2.9);
    const islands = [];
    for (const iz of [HZ + 21, HZ + 27]) { islands.push(...islandUnit(solid, glow, { x: cx + 1, z: iz, y: FY, yaw: 0, width: 12, rows: low, height: 1.75, colors: shelfCol })); addBlocker(cx + 1, iz, 0, 6.05, 0.5, FY + 1.75); }
    // fill order: the islands first, one face at a time starting with the one you see from the door, eye height first; then the walls
    const iu = [...new Set(islands.map((r) => r.unit))];                         // [north island: south face, north face, south island: ...]
    const slots = fillOrder([...islands, ...west, ...south], [iu[1], iu[0], iu[3], iu[2], west[0].unit, south[0].unit]);
    // more shelves (Dec 2026): a low cabinet under the north glass (kept low so the helipad view stays) and a third island
    // running north-south between the west wall and the two islands. Their runs go on the END of the list, so what is
    // already on show keeps its place and new things carry on onto them.
    const lowN = shelfUnit(solid, glow, { x: HX - 42.3, z: WZ0 + 0.18, y: FY, yaw: 0, width: 15, rows: [0.32, 0.82], height: 1.15, colors: shelfCol });
    addBlocker(HX - 42.3, WZ0 + 0.42, 0, 7.5, 0.21, FY + 1.15);
    const islandW = islandUnit(solid, glow, { x: HX - 47.7, z: HZ + 24, y: FY, yaw: Math.PI / 2, width: 12, rows: low, height: 1.75, colors: shelfCol });
    addBlocker(HX - 47.7, HZ + 24, 0, 0.5, 6.05, FY + 1.75);
    const wu = [...new Set(islandW.map((r) => r.unit))];
    slots.push(...fillOrder([...islandW, ...lowN], [wu[0], wu[1], lowN[0].unit], [1, 2, 0]));
    // posters and paintings: a white gallery wall inside the east glass (south of the door), two rows; then high on the
    // west wall above the shelves, each side of the room's name
    const gz0 = HZ + 24.5, gz1 = HZ + 31.9, gzc = (gz0 + gz1) / 2, gx = WX1 - 0.3;
    B(gx, FY + 1.3, gzc, 0.12, 2.6, gz1 - gz0, WHITE); B(gx, FY + 2.63, gzc, 0.2, 0.06, gz1 - gz0 + 0.1, RED); B(gx, FY + 0.06, gzc, 0.2, 0.12, gz1 - gz0 + 0.1, RED);
    addBlocker(gx, gzc, 0, 0.12, (gz1 - gz0) / 2, FY + 2.66);
    const walls = [wallRun({ x: gx - 0.06, z: gzc, y: FY + 1.45, yaw: -Math.PI / 2, len: gz1 - gz0, h: 0.9 }), wallRun({ x: gx - 0.06, z: gzc, y: FY + 0.45, yaw: -Math.PI / 2, len: gz1 - gz0, h: 0.9 }),
      wallRun({ x: WX0 + 0.18, z: HZ + 17.6, y: FY + 3.05, yaw: Math.PI / 2, len: 4.0, h: 0.9 }), wallRun({ x: WX0 + 0.18, z: HZ + 30.1, y: FY + 3.05, yaw: Math.PI / 2, len: 5.0, h: 0.9 })];
    // the unpack stand, just in from the door
    const kiosk = { x: WX1 - 2.2, z: DZ - 3.6, y: FY, yaw: Math.PI / 2 };
    kioskParts(solid, glow, kiosk, { body: WHITE, top: RED, glow: LBLUE }); addBlocker(kiosk.x, kiosk.z, 0, 0.3, 0.4, FY + 1.1);
    // the room's name over the door, outside and in
    { const tex = textTex(1024, 192, (g, w, h) => { g.fillStyle = '#f6f6f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d3101c'; g.fillRect(0, 0, w, 20); g.fillRect(0, h - 20, w, 20);
        g.fillStyle = '#7fd0f5'; g.fillRect(0, 20, w, 8); g.fillRect(0, h - 28, w, 8); g.fillStyle = '#d3101c'; g.font = 'bold 88px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText("JACK'S COLLECTION", w / 2, h / 2 + 4); });
      const mat = new THREE.MeshBasicMaterial({ map: tex });
      plain(new THREE.PlaneGeometry(5.6, 1.05), mat, WX1 + 0.2, FY + WH - 0.55, DZ, Math.PI / 2);
      plain(new THREE.PlaneGeometry(7.5, 1.4), mat, WX0 + 0.21, FY + 3.6, cz - 0.4, Math.PI / 2); }
    const rm = new THREE.Mesh(mergeParts(roof), PART_MAT); rm.receiveShadow = true; rm.castShadow = false; root.add(rm);
    addDisplayRoom({ id: 'jack_mansion', name: "Jack's Collection", slots, walls, kiosk, center: { x: cx, z: cz }, radius: 16,
      cardWall: { x: cx, y: FY + 3.0, z: WZ1 - 0.17, yaw: Math.PI, h: 1.0, cols: 24, rows: 2, maxW: WX1 - WX0 - 3 } });   // kept Turbo Attacks cards over the south shelves
    return { x0: WX0, x1: WX1, z0: WZ0, z1: WZ1, kiosk, door: { x: WX1 + 1.5, z: DZ }, shelfMetres: slots.reduce((n, r) => n + r.len, 0) };
  })();

  // ============================== the helmet statue at Jack's airfield ==============================
  const ap = AIRPORTS.find((a) => a.id === 'jack');
  let statue = null;
  if (ap) {
    const c = Math.cos(ap.yaw), sn = Math.sin(ap.yaw), lx = 48, lz = -81;       // beside the apron, by the welcome board
    const x = ap.x + lx * c + lz * sn, z = ap.z - lx * sn + lz * c, y = heightAt(x, z);
    const grp = new THREE.Group(); scene.add(grp);
    const parts = [];
    parts.push({ geo: CYL(5.2, 5.6, 0.5, 40), color: CONC, x, y: y + 0.25, z });
    parts.push({ geo: CYL(4.6, 4.6, 0.12, 40), color: RED, x, y: y + 0.56, z });
    parts.push({ geo: CYL(2.2, 2.6, 2.2, 32), color: WHITE, x, y: y + 1.6, z });
    parts.push({ geo: CYL(2.25, 2.25, 0.3, 32), color: RED, x, y: y + 2.3, z });
    parts.push({ geo: CYL(2.3, 2.3, 0.12, 32), color: LBLUE, x, y: y + 2.76, z });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push({ geo: CYL(0.16, 0.2, 0.5, 10), color: DARK, x: x + Math.cos(a) * 4.9, y: y + 0.75, z: z + Math.sin(a) * 4.9 }); glow.push({ geo: BX(0.22, 0.1, 0.22), color: 0xfff0c0, x: x + Math.cos(a) * 4.9, y: y + 1.03, z: z + Math.sin(a) * 4.9 }); }
    const pm = new THREE.Mesh(mergeParts(parts), PART_MAT); pm.castShadow = true; pm.receiveShadow = true; grp.add(pm);
    const h = buildHelmet(3.4); h.position.set(x, y + 2.82 + 3.4 * 0.79, z);
    h.rotation.y = Math.atan2(ap.x + 72 * c - x, ap.z - 72 * sn - z);           // looks at the gate
    grp.add(h);
    addBlocker(x, z, 0, 3.4, 3.4, y + 9); addWalkable(x, z, 0, 3.9, 3.9, y + 0.6); addWalkable(x, z, Math.PI / 4, 3.9, 3.9, y + 0.6);
    statue = { x, z, y, helmet: h };
  }

  // ============================== the golden grand prix car, in front of the house ==============================
  // On a slowly turning stand on the front lawn, nose up on a ramp as if leaping, every part gold, with a ring of
  // light under it and a spotlight post at each corner.
  let goldCar = null;
  {
    const cx = HX - 14, cz = ZF - 13, gy = Math.max(heightAt(cx, cz), GY - 0.05);
    solid.push({ geo: CYL(4.6, 5.0, 0.5, 44), color: CONC, x: cx, y: gy + 0.25, z: cz });
    solid.push({ geo: CYL(4.3, 4.3, 0.06, 44), color: RED, x: cx, y: gy + 0.53, z: cz });
    solid.push({ geo: CYL(3.9, 3.9, 0.07, 44), color: WHITE, x: cx, y: gy + 0.54, z: cz });
    solid.push({ geo: CYL(3.5, 3.5, 0.08, 44), color: LBLUE, x: cx, y: gy + 0.55, z: cz });
    addWalkable(cx, cz, 0, 3.4, 3.4, gy + 0.5); addBlocker(cx, cz, 0, 2.0, 2.0, gy + 2.6);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2, px = cx + Math.cos(a) * 4.5, pz = cz + Math.sin(a) * 4.5; solid.push({ geo: CYL(0.07, 0.09, 1.3, 10), color: DARK, x: px, y: gy + 1.1, z: pz }); solid.push({ geo: BX(0.3, 0.2, 0.3), color: DARK, x: px, y: gy + 1.8, z: pz }); glow.push({ geo: BX(0.22, 0.06, 0.22), color: 0xfff3cf, x: px, y: gy + 1.69, z: pz }); }
    const spin = new THREE.Group(); spin.position.set(cx, gy + 0.6, cz); root.add(spin);
    const turn = new THREE.Mesh(CYL(3.0, 3.1, 0.22, 44), new THREE.MeshPhongMaterial({ color: 0x15171b, specular: 0xffffff, shininess: 120 })); turn.position.y = 0.11; spin.add(turn);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(3.02, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: 0x7fd0f5 })); halo.rotation.x = Math.PI / 2; halo.position.y = 0.24; spin.add(halo);
    const ramp = new THREE.Mesh(BX(1.2, 0.12, 4.6), GOLD_D_MAT); ramp.position.set(0, 0.75, 0); ramp.rotation.x = -0.2; spin.add(ramp);
    for (const z of [-1.4, 1.5]) { const post = new THREE.Mesh(BX(0.5, z < 0 ? 0.36 : 0.95, 0.5), GOLD_D_MAT); post.position.set(0, z < 0 ? 0.4 : 0.7, z); spin.add(post); }
    const car = buildF1Car({ base: 0xe0aa22, accent: 0xfff0a8, style: 0, wheels: 0xe0aa22 });
    car.traverse((o) => { if (o.isMesh) { o.material = o.material && o.material.transparent ? GOLD_D_MAT : GOLD_MAT; o.castShadow = true; } });
    car.scale.setScalar(1.25); car.position.set(0, 0.92, -0.1); car.rotation.x = -0.2;
    spin.add(car);
    spin.traverse((o) => { if (o.isMesh) o.userData.noCull = true; });
    goldCar = { spin, x: cx, z: cz };
  }

  // ============================== automatic doors ==============================
  // Glass doors at the front and the back that slide apart as someone walks up and close again behind them.
  const doors = [];
  {
    const DOOR_GLASS = new THREE.MeshLambertMaterial({ color: 0xbfe2f2, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    const frame = new THREE.MeshLambertMaterial({ color: DARK });
    const leaf = (w, h) => { const g = new THREE.Group(); const pane = new THREE.Mesh(BX(w, h, 0.05), DOOR_GLASS); g.add(pane);
      for (const [fw, fh, fx, fy] of [[w, 0.1, 0, h / 2 - 0.05], [w, 0.14, 0, -h / 2 + 0.07], [0.1, h, -w / 2 + 0.05, 0], [0.1, h, w / 2 - 0.05, 0]]) { const m = new THREE.Mesh(BX(fw, fh, 0.08), frame); m.position.set(fx, fy, 0); g.add(m); }
      const bar = new THREE.Mesh(BX(0.05, 0.9, 0.12), new THREE.MeshLambertMaterial({ color: RED })); g.add(bar); g.traverse((o) => { if (o.isMesh) o.userData.noCull = true; }); root.add(g); return g; };
    const H = WH - 1.05;
    for (const [cx, z, gap, dz] of [[topX, ZF, 4, -0.1], [HX, ZB, 6, 0.1]]) {
      const w = gap / 2, L = leaf(w, H), R = leaf(w, H);
      L.position.set(cx - w / 2, FY + H / 2 + 0.02, z + dz); R.position.set(cx + w / 2, FY + H / 2 + 0.02, z + dz); R.children[R.children.length - 1].position.x = -w / 2 + 0.14; L.children[L.children.length - 1].position.x = w / 2 - 0.14;
      solid.push({ geo: BX(gap + 0.6, 0.12, 0.3), color: DARK, x: cx, y: FY + H + 0.1, z: z + dz });                 // the track over the doorway
      glow.push({ geo: BX(0.5, 0.05, 0.06), color: 0x7fd0f5, x: cx, y: FY + H + 0.1, z: z + dz * 2.6 });               // the sensor light
      doors.push({ L, R, cx, z, w, open: 0 });
    }
  }

  M(solid);
  const gm = new THREE.Mesh(mergeParts(glow), new THREE.MeshBasicMaterial({ vertexColors: true })); root.add(gm);

  // the far-off look: hide the lot when nobody is near
  function update(dt, px, pz) {
    const near = (px - HX) * (px - HX) + (pz - (HZ - 30)) * (pz - (HZ - 30)) < 1500 * 1500;
    if (root.visible !== near) root.visible = near;
    if (near && goldCar) goldCar.spin.rotation.y += dt * 0.35;
    if (near) for (const d of doors) { const want = Math.hypot(px - d.cx, pz - d.z) < 5.2 ? 1 : 0; if (d.open !== want) { d.open += Math.max(-dt * 2.2, Math.min(dt * 2.2, want - d.open)); d.L.position.x = d.cx - d.w / 2 - d.open * (d.w - 0.08); d.R.position.x = d.cx + d.w / 2 + d.open * (d.w - 0.08); } }
  }

  return {
    root, update, statue, goldCar, doors, arcadePoint, screens, trainTable, helipad, treehouse, pool, collection,
    floorY: FY, groundY: GY,
    station: { x: p0[0] + nx * (EDGE + 3), z: p0[2] + nz * (EDGE + 3), y: PY },
    door: { x: topX, z: ZF - 2, y: GY },
    garage: { x: HX + 33, z: HZ - 3, y: FY },
  };
}
