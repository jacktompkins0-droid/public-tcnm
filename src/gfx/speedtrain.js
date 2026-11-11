// gfx/speedtrain.js — the smooth bodies of the high-speed sets and the electric engine.
// One cross-section (a rounded car body) is swept along the car; on the leading car it narrows and drops
// into a long nose. The paint is laid by band (skirt, stripe, window band, roof), so the lines flow down
// the nose the way they do on the real trains. The game's own colours, no lettering.
import * as THREE from 'three';
import { Bake, F1_PAINT } from './f1car.js';
import { addRealBogie } from './trainkit.js';

// half the cross-section, from the bottom centre up the right side to the top centre: [x, y]
const ROWS = [[0, 0.75], [1.25, 0.75], [1.40, 0.9], [1.45, 1.15], [1.45, 1.95], [1.45, 2.2], [1.45, 2.45], [1.44, 3.05], [1.40, 3.4], [1.28, 3.66], [1.0, 3.8], [0.55, 3.87], [0, 3.9]];
const FLOOR = 0, SKIRT = 1, LOW = 3, STRIPE = 4, MID = 5, WIN = 6, HIGH = 7, EAVE = 8, ROOF = 9;   // band numbers (a band runs from one row to the next)
const BASE = 0.75;
const _c = new THREE.Color();

// zs: where the slices are; shape(z) -> [width scale, height scale, lift]; paint(band, z) -> colour
function shell(zs, shape, paint, capBack, capFront) {
  const ring = [];
  for (let i = 0; i < ROWS.length; i++) ring.push([ROWS[i][0], ROWS[i][1]]);
  for (let i = ROWS.length - 2; i >= 1; i--) ring.push([-ROWS[i][0], ROWS[i][1]]);
  const R = ring.length, n = zs.length;
  const P = new Float32Array(n * R * 3);
  for (let i = 0; i < n; i++) {
    const [sx, sy, lift] = shape(zs[i]);
    for (let k = 0; k < R; k++) { const o = (i * R + k) * 3; P[o] = ring[k][0] * sx; P[o + 1] = BASE + (ring[k][1] - BASE) * sy + lift; P[o + 2] = zs[i]; }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < R; k++) {
    const a = i * R + k, b = i * R + (k + 1) % R, c = a + R, d = b + R;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const f = g.toNonIndexed();
  const C = new Float32Array(f.attributes.position.count * 3);
  let t = 0;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < R; k++) {
    _c.set(paint(k < ROWS.length - 1 ? k : R - 1 - k, (zs[i] + zs[i + 1]) / 2));
    for (let v = 0; v < 6; v++) { C[t++] = _c.r; C[t++] = _c.g; C[t++] = _c.b; }
  }
  f.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.dispose();
  const bake = new Bake();
  bake.add(f, 0);
  // flat ends
  for (const [i, col, dir] of [[0, capBack, -1], [n - 1, capFront, 1]]) {
    if (col == null) continue;
    const [sx, sy, lift] = shape(zs[i]);
    const w = 1.45 * sx * 2, h = (3.9 - BASE) * sy;
    bake.box(w * 0.94, h * 0.9, 0.04, col, 0, BASE + lift + h * 0.47, zs[i] + dir * 0.0);
  }
  return bake;
}

const uniq = (a) => [...new Set(a.map((v) => Math.round(v * 1000) / 1000))].sort((x, y) => x - y);

// o: { length, bogieSpacing, body, stripe, skirt, roof, glass, nose: { len, drop, pw, minW } | null, windows, doors, pantograph }
function buildSpeed(o) {
  const L = o.length, half = L / 2;
  const body = o.body, stripe = o.stripe, skirt = o.skirt ?? 0x2a2f36, roof = o.roof ?? body, glass = o.glass ?? 0x0e1319, lamp = o.tail ? 0xd11f1f : 0xfff3c4;
  const N = o.nose;
  const z0 = -half + 0.12, z1 = half - (N ? 0.1 : 0.12), zN = N ? z1 - N.len : z1;
  const shape = (z) => {
    if (!N || z <= zN) return [1, 1, 0];
    const t = Math.min(1, (z - zN) / N.len);
    let sx = N.minW + (1 - N.minW) * Math.sqrt(Math.max(0, 1 - t * t * t)), sy = 1 - N.drop * Math.pow(t, N.pw), lift = 0.12 * t * t * t;
    if (N.round) {                                  // a blunt nose is rounded off over its last part
      const u = Math.max(0, (t - (1 - N.round)) / N.round), k = Math.sqrt(1 - u * u * 0.94);
      sx *= k; sy *= 0.3 + 0.7 * k; lift += (1 - k) * 0.42;
    }
    return [sx, sy, lift];
  };
  // windows: a dark band along the side, broken at the doors
  const w0 = z0 + 0.75, w1 = zN - (N ? 0.9 : 0.75);
  const doors = o.doors ?? [];
  const winAt = (z) => {
    if (o.windows === false || z < w0 || z > w1) return false;
    for (const d of doors) if (Math.abs(z - d) < 0.72) return Math.abs(z - d) < 0.2;
    return true;
  };
  const zs = [z0, z1, zN, w0, w1];
  for (const d of doors) zs.push(d - 0.72, d - 0.2, d + 0.2, d + 0.72, d - 0.5, d + 0.5);
  for (let z = z0; z < zN; z += 1.5) zs.push(z);
  if (N) for (let k = 0; k <= 40; k++) zs.push(zN + N.len * k / 40);
  const tOf = (z) => (N && z > zN ? (z - zN) / N.len : -1);
  const [gA, gB] = N ? N.glass ?? [0.2, 0.45] : [0, 0];
  const paint = (band, z) => {
    const t = tOf(z);
    if (band === FLOOR) return 0x1b1d21;
    if (band === SKIRT || band === SKIRT + 1) return skirt;
    if (band === STRIPE) return stripe;
    if (t >= 0) {                                   // on the nose
      if (band >= EAVE && t > gA && t < gB) return glass;                       // the windscreen, over the top
      if (band === HIGH && t > gA + 0.03 && t < gB - 0.02) return glass;
      if (band === MID && t > (N.lamp ?? 0.6) && t < (N.lamp ?? 0.6) + 0.07) return lamp;   // headlight slits
      return body;
    }
    if (band === WIN) return winAt(z) ? glass : body;
    if (band >= ROOF) return roof;
    if (doors.some((d) => Math.abs(Math.abs(z - d) - 0.61) < 0.12) && band >= LOW && band <= HIGH) return o.doorLine ?? body;
    return body;
  };
  const bake = shell(uniq(zs.filter((z) => z >= z0 && z <= z1)), shape, paint, 0x15171a, N ? body : 0x15171a);
  const group = new THREE.Group(), wheels = [];
  const tz = o.bogieSpacing / 2;
  // under the floor: equipment boxes between the trucks, covers beside them
  bake.box(2.5, 0.5, o.bogieSpacing - 3.6, 0x22252a, 0, 0.52, 0);
  for (const s of [-1, 1]) for (const z of [-1.6, 0, 1.6]) bake.box(0.04, 0.34, 1.2, 0x34383e, s * 1.26, 0.52, z);
  // roof gear: low air-conditioning covers on a car; a pantograph on an engine that takes its power from the wire
  if (!N) for (const z of [-half * 0.5, half * 0.5]) { bake.box(1.5, 0.16, 2.6, 0xaab0b7, 0, 3.95, z); bake.box(1.2, 0.03, 2.2, 0x555a61, 0, 4.04, z); }
  let topY = 3.9;
  if (o.pantograph != null) {
    const pz = o.pantograph, G = 0x3a3e44;
    bake.box(1.2, 0.1, 1.5, G, 0, 3.93, pz);
    for (const s of [-1, 1]) bake.rod([s * 0.45, 3.98, pz], [s * 0.45, 4.06, pz], 0.05, 0x9a5a2a, 8);
    bake.rod([0, 4.05, pz - 0.6], [0, 4.5, pz + 0.3], 0.035, G);
    bake.rod([0, 4.5, pz + 0.3], [0, 4.95, pz - 0.35], 0.03, G);
    bake.box(1.7, 0.04, 0.3, 0x24272b, 0, 4.97, pz - 0.35);
    topY = 5.0;
  }
  // the joint to the next car
  bake.box(2.0, 2.5, 0.2, 0x1b1d21, 0, 2.3, -half + 0.08);
  if (!N) bake.box(2.0, 2.5, 0.2, 0x1b1d21, 0, 2.3, half - 0.08);
  const mesh = new THREE.Mesh(bake.geometry(), F1_PAINT);
  mesh.castShadow = true;
  group.add(mesh);
  addRealBogie(group, wheels, tz, 0.42);
  addRealBogie(group, wheels, -tz, 0.42);
  if (o.tail) {                                     // the last car of a set: the same nose, facing back, red lamps
    const turned = new THREE.Group();
    group.rotation.y = Math.PI;
    turned.add(group);
    return { group: turned, wheels, length: L, bogieSpacing: o.bogieSpacing, topY };
  }
  const car = { group, wheels, length: L, bogieSpacing: o.bogieSpacing, topY };
  if (N) Object.assign(car, { smokeType: 'diesel', isLoco: true, cabPos: new THREE.Vector3(0, 3.0, zN + N.len * 0.22) });   // electric: no stack, never smokes
  return car;
}

// the leading car of a high-speed set: a long drooping nose
export const buildSpeedLead = (o) => buildSpeed({ length: 14.5, bogieSpacing: 9, doors: [-5.6], ...o, nose: { len: 6.6, drop: 0.9, pw: 1.5, minW: 0.12, ...(o.nose || {}) } });
export const buildSpeedTail = (o) => buildSpeedLead({ ...o, tail: true });
export const buildSpeedCar = (o) => buildSpeed({ length: 13.5, bogieSpacing: 8.6, doors: [-5.4, 5.4], ...o, nose: null });
// a modern electric engine: a short raked nose, no side windows, a pantograph on the roof
export const buildSpeedElectric = (o) => buildSpeed({ length: 12.5, bogieSpacing: 8.4, windows: false, pantograph: -2.6, ...o, nose: { len: 3.4, drop: 0.36, pw: 1.3, minW: 0.7, round: 0.34, glass: [0.1, 0.5], lamp: 0.72, ...(o.nose || {}) } });
