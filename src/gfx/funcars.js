// gfx/funcars.js — the two vehicles that are not road cars or grand prix cars:
//   buildKartModel(color, number)   a racing kart (tube frame, bucket seat, nose cone, steering fairing with its
//                                   number, side pods, engine and chain beside the seat, slick tyres on tiny rims).
//                                   The karting hall's karts are 1.7 times life size (its track was laid out for
//                                   that), so everything here is built at real size and scaled once.
//   buildMonsterTruck(style)        a monster truck: a Ford F-150 body (gfx/roadcar.js) riding high on a tube
//                                   chassis, solid axles on four links, coil-over shocks, and four giant tyres with
//                                   chevron tread on deep rims. Returns { group, wheels } (the wheels turn).
// Front is +z, y = 0 at the ground; wheels turn about x.
import * as THREE from 'three';
import { Bake } from './f1car.js';
import { buildRoadCar, ROADCAR_TRIM } from './roadcar.js';
import { pixRuns } from './pixfont.js';

const PI = Math.PI, RUBBER = 0x1b1b1d, STEEL = 0x8d9096, CHROME = 0xc9ccd2, DARK = 0x16181b;
const rotZ = new THREE.Matrix4().makeRotationZ(-PI / 2);
const lathe = (b, pts, color, seg) => b.add(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg), color, rotZ);
const mir = (pts) => pts.map(([r, x]) => [r, -x]).reverse();
const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

// ---- the kart ----
const K = 1.7;
let _kartWheel = null;
function kartWheel() {
  if (_kartWheel) return _kartWheel;
  const b = new Bake();
  lathe(b, [[0.46, -0.48], [0.56, -0.5], [0.86, -0.5], [0.97, -0.42], [1, -0.28], [1, 0.28], [0.97, 0.42], [0.86, 0.5], [0.56, 0.5], [0.46, 0.48]], RUBBER, 18);
  for (const f of [(p) => p, mir]) { lathe(b, f([[0.46, 0.48], [0.42, 0.3], [0.16, 0.22], [0, 0.22]]), 0xd0d3d8, 18); lathe(b, f([[0.14, 0.22], [0.12, 0.34], [0, 0.34]]), 0x55585d, 10); }
  _kartWheel = b.geometry();
  return _kartWheel;
}
const _kartBody = new Map();
export function buildKartModel(color = 0xd11f24, number = null) {
  const g = new THREE.Group(), key = color + '|' + number;
  if (!_kartBody.has(key)) {
    const b = new Bake(), TUBE = 0x2a2c30, WHITE = 0xf0f0ea;
    // frame: two rails, cross tubes, the floor tray, bumpers
    for (const s of [-1, 1]) { b.rod([s * 0.2, 0.07, -0.6], [s * 0.24, 0.07, 0.2], 0.016, TUBE, 6); b.rod([s * 0.24, 0.07, 0.2], [s * 0.3, 0.09, 0.62], 0.016, TUBE, 6); b.rod([s * 0.3, 0.09, 0.62], [s * 0.42, 0.11, 0.56], 0.014, TUBE, 6); }
    for (const z of [-0.6, -0.3, 0.2, 0.62]) b.rod([-0.26, 0.07, z], [0.26, 0.07, z], 0.016, TUBE, 6);
    b.box(0.44, 0.008, 0.52, 0xb4b7bc, 0, 0.06, 0.38);
    b.rod([-0.5, 0.14, -0.55], [0.5, 0.14, -0.55], 0.02, STEEL, 8);                                  // rear axle
    b.add(new THREE.CapsuleGeometry(0.045, 0.98, 4, 10), DARK, mat4(0, 0.15, -0.8, 0, 0, PI / 2));  // rear bumper
    for (const s of [-1, 1]) b.rod([s * 0.2, 0.08, -0.6], [s * 0.3, 0.15, -0.8], 0.012, TUBE, 5);
    // bodywork: nose cone, the steering fairing with the number, side pods
    b.add(new THREE.SphereGeometry(1, 16, 10), color, mat4(0, 0.13, 0.86, 0, 0, 0, 0.4, 0.075, 0.17));
    b.add(new THREE.SphereGeometry(1, 14, 10), color, mat4(0, 0.4, 0.52, -0.5, 0, 0, 0.15, 0.17, 0.04));
    b.box(0.17, 0.15, 0.006, WHITE, 0, 0.415, 0.557, -0.5);
    if (number != null) { const R = pixRuns(String(number)), px = 0.016, w = R.w * px; for (const [c0, c1, r] of R.list) b.box((c1 - c0) * px, px, 0.004, DARK, (c0 + c1) / 2 * px - w / 2, 0.415 + (3 - r) * px * Math.cos(0.5), 0.562 + (3 - r) * px * Math.sin(0.5) * -1 + 0.004, -0.5); }
    for (const s of [-1, 1]) { b.add(new THREE.CapsuleGeometry(0.075, 0.52, 6, 12), color, mat4(s * 0.56, 0.14, -0.02, PI / 2, 0, 0, 1.25, 1, 1)); b.rod([s * 0.24, 0.08, 0.1], [s * 0.5, 0.12, 0.1], 0.012, TUBE, 5); b.rod([s * 0.22, 0.08, -0.25], [s * 0.5, 0.12, -0.2], 0.012, TUBE, 5); }
    // seat: a moulded bucket, leaning back
    b.add(new THREE.SphereGeometry(1, 14, 10), 0x1c1d20, mat4(0, 0.13, -0.2, 0, 0, 0, 0.19, 0.045, 0.2));
    b.add(new THREE.SphereGeometry(1, 14, 10), 0x1c1d20, mat4(0, 0.33, -0.38, -0.3, 0, 0, 0.19, 0.24, 0.04));
    for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(1, 10, 8), 0x1c1d20, mat4(s * 0.19, 0.2, -0.26, 0, 0, 0, 0.03, 0.1, 0.16));
    // steering: column, wheel
    b.rod([0, 0.1, 0.5], [0, 0.46, 0.2], 0.012, STEEL, 6);
    b.add(new THREE.TorusGeometry(0.13, 0.014, 6, 18), DARK, mat4(0, 0.47, 0.19, -0.7));
    b.box(0.22, 0.02, 0.03, DARK, 0, 0.47, 0.19, -0.7);
    // pedals, fuel tank between the legs
    for (const s of [-1, 1]) b.box(0.05, 0.1, 0.01, STEEL, s * 0.12, 0.12, 0.6, 0.4);
    b.box(0.2, 0.1, 0.16, 0xe8e6da, 0, 0.13, 0.28);
    // engine beside the seat: crankcase, finned cylinder, air box, exhaust, the chain guard
    b.box(0.2, 0.16, 0.2, 0x55585d, 0.34, 0.16, -0.36); for (let k = 0; k < 5; k++) b.box(0.15, 0.012, 0.15, 0x2a2c30, 0.34, 0.26 + k * 0.022, -0.36);
    b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 10), 0x202226, mat4(0.34, 0.24, -0.16, PI / 2));
    b.rod([0.4, 0.2, -0.46], [0.42, 0.24, -0.82], 0.035, CHROME, 8);
    b.box(0.02, 0.1, 0.3, color, 0.22, 0.17, -0.45);
    b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14), STEEL, mat4(-0.36, 0.14, -0.55, 0, 0, PI / 2));   // brake disc
    for (const s of [-1, 1]) { b.rod([s * 0.3, 0.09, 0.56], [s * 0.42, 0.13, 0.52], 0.012, STEEL, 5); }
    const geo = b.geometry(); geo.scale(K, K, K);
    _kartBody.set(key, geo);
  }
  const body = new THREE.Mesh(_kartBody.get(key), ROADCAR_TRIM); body.castShadow = true; g.add(body);
  const wheels = [];
  for (const [x, r, z, w] of [[-0.5, 0.13, 0.52, 0.13], [0.5, 0.13, 0.52, 0.13], [-0.52, 0.14, -0.55, 0.21], [0.52, 0.14, -0.55, 0.21]]) {
    const m = new THREE.Mesh(kartWheel(), ROADCAR_TRIM); m.scale.set(w * K, r * K, r * K); m.position.set(x * K, r * K, z * K); m.castShadow = true; g.add(m); wheels.push(m);
  }
  g.userData.wheels = wheels;
  return g;
}

// ---- the monster truck ----
let _bigWheel = null;
function bigWheel() {
  if (_bigWheel) return _bigWheel;
  const b = new Bake(), R = 0.5;
  lathe(b, [[R, -0.5], [R + 0.1, -0.53], [0.84, -0.52], [0.95, -0.42], [0.975, -0.26], [0.975, 0.26], [0.95, 0.42], [0.84, 0.52], [R + 0.1, 0.53], [R, 0.5]], RUBBER, 24);
  // chevron tread: two rows of slanted lugs
  for (let k = 0; k < 18; k++) for (const s of [-1, 1]) {
    const a = (k + (s > 0 ? 0 : 0.5)) / 18 * PI * 2;
    b.add(new THREE.BoxGeometry(0.5, 0.12, 0.07), 0x111113, new THREE.Matrix4().makeRotationX(a).multiply(mat4(s * 0.24, 0, 0.985, 0, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(s * 0.5)));
  }
  for (const f of [(p) => p, mir]) {
    lathe(b, f([[R, 0.5], [R - 0.04, 0.44], [R - 0.08, 0.16], [0.16, 0.1], [0.14, 0.2], [0, 0.2]]), 0xd0d3d8, 24);
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2, sx = f === mir ? -1 : 1; b.box(0.05, 0.05, 0.05, STEEL, sx * 0.13, Math.sin(a) * 0.26, Math.cos(a) * 0.26); }
  }
  _bigWheel = b.geometry();
  return _bigWheel;
}
// style: { body, accent, emblem };  the wheels stand at x ±1.85, z ±2.2, 1.5 m radius (the arena's own scale)
export function buildMonsterTruck(style) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const WR = 1.5, WX = 1.85, WZ = 2.2, S = 1.12, LIFT = 1.95;
  // the body: an F-150 shell without its own wheels, lifted
  const shell = buildRoadCar({ type: 'pickup', color: style.body, stripe: style.accent, cabin: false });
  for (const w of shell.userData.wheels) shell.remove(w);
  shell.scale.setScalar(S); shell.position.y = LIFT;
  g.add(shell);
  const b = new Bake(), TUBE = style.accent, yC = LIFT + 0.42;
  // chassis: two rails and a cage of tubes under the body
  for (const s of [-1, 1]) {
    b.rod([s * 0.55, yC, -2.5], [s * 0.55, yC, 2.5], 0.07, TUBE, 8); b.rod([s * 0.55, yC - 0.55, -1.5], [s * 0.55, yC - 0.55, 1.5], 0.06, TUBE, 8);
    for (const z of [-1.5, 0, 1.5]) b.rod([s * 0.55, yC - 0.55, z], [s * 0.55, yC, z + (z ? Math.sign(z) * 0.5 : 0)], 0.05, TUBE, 6);
    b.rod([s * 0.55, yC - 0.55, -1.5], [s * 0.55, yC, 0], 0.045, TUBE, 6); b.rod([s * 0.55, yC - 0.55, 1.5], [s * 0.55, yC, 0], 0.045, TUBE, 6);
  }
  for (const z of [-2.5, -1.5, 0, 1.5, 2.5]) b.rod([-0.55, yC, z], [0.55, yC, z], 0.06, TUBE, 6);
  b.box(0.9, 0.5, 1.1, 0x55585d, 0, yC - 0.2, 0.5); b.box(0.5, 0.3, 0.7, 0x3a3d42, 0, yC - 0.25, -0.5);       // engine, transmission
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.rod([s * 0.4, yC - 0.05, 0.15 + k * 0.22], [s * 0.75, yC + 0.15, 0.05 + k * 0.22], 0.04, CHROME, 6);   // headers
  // axles on four links, the steering rams, two coil-over shocks at each wheel, the driveshafts
  for (const z of [WZ, -WZ]) {
    const zi = z > 0 ? 1 : -1;
    b.rod([-WX + 0.5, WR, z], [WX - 0.5, WR, z], 0.16, 0x3a3d42, 10);
    b.add(new THREE.SphereGeometry(0.42, 12, 10), 0x3a3d42, mat4(0, WR, z));
    b.rod([0, WR, z - zi * 0.3], [0, yC - 0.3, zi * 0.6], 0.06, STEEL, 6);
    for (const s of [-1, 1]) {
      b.rod([s * 0.9, WR + 0.2, z], [s * 0.55, yC - 0.5, zi * 0.3], 0.05, TUBE, 6); b.rod([s * 0.9, WR - 0.2, z], [s * 0.55, yC - 0.55, zi * 0.5], 0.05, TUBE, 6);
      for (const dz of [-0.28, 0.28]) {
        const a = [s * 1.0, WR + 0.1, z + dz], c = [s * 0.62, yC + 0.5, z + dz - zi * 0.2];
        b.rod(a, c, 0.05, 0x26282c, 8); b.rod(a, [a[0] + (c[0] - a[0]) * 0.6, a[1] + (c[1] - a[1]) * 0.6, a[2] + (c[2] - a[2]) * 0.6], 0.085, 0xf2c12e, 8);
      }
      b.rod([s * 0.3, WR + 0.25, z + zi * 0.3], [s * 1.1, WR + 0.25, z + zi * 0.3], 0.04, CHROME, 6);
    }
  }
  // a tube bumper each end, the fuel cell
  for (const z of [2.9, -2.9]) { b.rod([-0.8, yC, z], [0.8, yC, z], 0.06, TUBE, 6); for (const s of [-1, 1]) b.rod([s * 0.55, yC, z > 0 ? 2.5 : -2.5], [s * 0.8, yC, z], 0.06, TUBE, 6); }
  b.box(0.8, 0.4, 0.5, 0x202226, 0, yC + 0.2, -1.9);
  // the emblem on each door
  for (const s of [-1, 1]) b.box(0.02, 0.6, 0.6, style.emblem, s * (1.01 * S + 0.012), LIFT + 0.86 * S, 0.45 * S, PI / 4);
  const frame = new THREE.Mesh(b.geometry(), ROADCAR_TRIM); frame.castShadow = true; g.add(frame);
  const wheels = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const wm = new THREE.Mesh(bigWheel(), ROADCAR_TRIM);
    wm.scale.set(1.25, WR, WR); wm.castShadow = true; wm.position.set(sx * WX, WR, sz * WZ);
    g.add(wm); wheels.push(wm);
  }
  return { group: g, wheels };
}
