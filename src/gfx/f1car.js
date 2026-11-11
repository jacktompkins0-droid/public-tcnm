// gfx/f1car.js — one open-wheel grand prix car of today's kind, used everywhere the game shows one
// (COTA, the Vegas race, the show car, the cars on the carrier train).
// Real size and proportions (5.5 m long, 2 m wide, 3.6 m wheelbase, 0.95 m tall): a long floor, a slim nose over a
// multi-element front wing, a cockpit with a halo, an airbox and tapering engine cover, sidepods that sweep down
// to the floor, pushrod suspension, a rear wing with a beam wing below it, wheel covers.
// The paint is the game's own: every team has a base colour, an accent and one of three layouts. No real team's
// design, name or badge is used.
//   buildF1Car({ base, accent, style, number, wheels }) -> THREE.Group, front toward +z, y = 0 at the road
//   F1_WHEELS  [x, radius, z, width] of the four wheels;  f1WheelGeometry()  a unit wheel (scale x by width, y/z by radius)
import * as THREE from 'three';

const CARB = 0x16171a, DARK = 0x0b0c0e;
export const F1_PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.22, side: THREE.DoubleSide });
export const F1_WHEELS = [[-0.83, 0.36, 1.75, 0.31], [0.83, 0.36, 1.75, 0.31], [-0.79, 0.36, -1.85, 0.4], [0.79, 0.36, -1.85, 0.4]];

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);

// gathers pieces into one geometry, each with its own colours
export class Bake {
  constructor() { this.pos = []; this.nor = []; this.col = []; }
  add(geo, color, m) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (m) g.applyMatrix4(m);
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color ? g.attributes.color.array : null;
    if (!C) _c.set(color);
    for (let i = 0; i < P.length; i += 3) { this.pos.push(P[i], P[i + 1], P[i + 2]); this.nor.push(N[i], N[i + 1], N[i + 2]); if (C) this.col.push(C[i], C[i + 1], C[i + 2]); else this.col.push(_c.r, _c.g, _c.b); }
    g.dispose(); if (g !== geo) geo.dispose();
  }
  box(w, h, d, color, x, y, z, rx = 0, ry = 0, rz = 0) { _e.set(rx, ry, rz); _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _one); this.add(new THREE.BoxGeometry(w, h, d), color, _m); }
  // a round bar from a to b
  rod(a, b, r, color, seg = 6) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
    _q.setFromUnitVectors(_up, d.normalize());
    _m.compose(_v.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _one);
    this.add(new THREE.CylinderGeometry(r, r, len, seg), color, _m);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

// a smooth body through cross-sections along the car. Each station: [z, halfWidth, halfHeight, yCentre, roundness, xCentre]
// (roundness 2 = an ellipse, more = squarer). paint(x, y, z, a) gives the colour at a point (a: 0 at the side, PI/2 on top).
export function loft(stationsIn, paint, { seg = 18, capFront = null, capBack = null } = {}) {
  // slices no longer than 9 cm, so the paint's edges fall where they should
  const stations = [];
  for (let i = 0; i < stationsIn.length - 1; i++) {
    const a = stationsIn[i], b = stationsIn[i + 1], m = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 0.09));
    for (let k = 0; k < m; k++) { const t = k / m; stations.push([0, 1, 2, 3, 4, 5].map((j) => (a[j] ?? (j === 4 ? 2.4 : 0)) + ((b[j] ?? (j === 4 ? 2.4 : 0)) - (a[j] ?? (j === 4 ? 2.4 : 0))) * t)); }
  }
  stations.push(stationsIn[stationsIn.length - 1]);
  const pos = [], col = [], idx = [], n = stations.length;
  const pt = (st, k) => {
    const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / (st[4] || 2.4);
    return [(st[5] || 0) + st[1] * Math.sign(c) * Math.pow(Math.abs(c), p), st[3] + st[2] * Math.sign(s) * Math.pow(Math.abs(s), p), st[0], a];
  };
  for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) {
    const q = pt(stations[i], k);
    pos.push(q[0], q[1], q[2]);
    _c.set(paint(q[0], q[1], q[2], q[3])); col.push(_c.r, _c.g, _c.b);
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  for (const [cap, i] of [[capFront, 0], [capBack, n - 1]]) {
    if (cap == null) continue;
    const st = stations[i], c0 = pos.length / 3;
    pos.push(st[5] || 0, st[3], st[0]); _c.set(cap); col.push(_c.r, _c.g, _c.b);
    for (let k = 0; k <= seg; k++) { const q = pt(st, k); pos.push(q[0], q[1], q[2]); col.push(_c.r, _c.g, _c.b); }
    for (let k = 0; k < seg; k++) idx.push(c0, c0 + 1 + k, c0 + 2 + k);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // smooth to the light, but each little face one flat colour (so two colours meet on a clean line, not a blur)
  const f = g.toNonIndexed(), P = f.attributes.position.array, C = f.attributes.color.array, body = n > 1 ? (n - 1) * seg * 6 : 0;
  for (let t = 0; t < body; t += 6) {                               // (the two triangles of each little panel together)
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 6; k++) { x += P[(t + k) * 3]; y += P[(t + k) * 3 + 1]; z += P[(t + k) * 3 + 2]; }
    x /= 6; y /= 6; z /= 6;
    const st = stations[Math.min(n - 1, Math.floor(t / (seg * 6)))], a = Math.atan2((y - st[3]) / (st[2] || 1), (x - (st[5] || 0)) / (st[1] || 1));
    _c.set(paint(x, y, z, a < 0 ? a + Math.PI * 2 : a));
    for (let k = 0; k < 6; k++) { C[(t + k) * 3] = _c.r; C[(t + k) * 3 + 1] = _c.g; C[(t + k) * 3 + 2] = _c.b; }
  }
  g.dispose();
  return f;
}

const lighten = (hex, k) => { _c.set(hex); const w = k > 0 ? 1 : 0, t = Math.abs(k); return new THREE.Color(_c.r + (w - _c.r) * t, _c.g + (w - _c.g) * t, _c.b + (w - _c.b) * t).getHex(); };

// the three paint layouts. Each says what colour a point of the bodywork is.
function livery(style, base, accent) {
  const pin = lighten(accent, 0.25);
  if (style === 1) {            // a broad stripe from nose to tail over the top, repeated along the sidepod tops
    return {
      spine: (x, y, z, a) => (Math.abs(a - Math.PI / 2) < 0.42 ? accent : Math.abs(a - Math.PI / 2) < 0.5 ? pin : base),
      airbox: (x, y, z, a) => (Math.abs(a - Math.PI / 2) < 0.7 ? accent : base),
      pod: (x, y, z, a) => (a > 0.9 && a < 2.2 ? accent : base),
      endplate: base, flap: accent, cover: accent, mirror: accent, noseTip: accent,
    };
  }
  if (style === 2) {            // the colours meet on a slant: base in front and below, accent sweeping up to the tail
    const cut = (y, z) => z < 0.25 - (y - 0.3) * 2.6;
    return {
      spine: (x, y, z) => (cut(y, z) && z < 0.5 ? accent : base),
      airbox: () => accent,
      pod: (x, y, z) => (cut(y, z - 0.25) ? accent : base),
      endplate: accent, flap: base, cover: base, mirror: base, noseTip: base,
    };
  }
  return {                       // the engine cover, airbox and wing ends in the accent; a band round the nose
    spine: (x, y, z, a) => (z < -0.62 && a > 0.25 && a < Math.PI - 0.25 ? accent : z > 2.05 && z < 2.3 ? accent : base),
    airbox: () => accent,
    pod: (x, y, z, a) => (z < -0.9 && a > 0.5 && a < 2.6 ? accent : base),
    endplate: accent, flap: base, cover: accent, mirror: base, noseTip: base,
  };
}

const _numTex = new Map();
function numberTexture(n, fg) {
  const key = n + '|' + fg;
  if (_numTex.has(key)) return _numTex.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  g.font = 'italic 900 84px "Arial Black", "Segoe UI", Verdana, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.strokeText(String(n), 64, 52);
  g.fillStyle = fg; g.fillText(String(n), 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  _numTex.set(key, t);
  return t;
}

let _wheelGeo = null;
export function f1WheelGeometry() {
  if (_wheelGeo) return _wheelGeo;
  const b = new Bake(), rot = new THREE.Matrix4().makeRotationZ(Math.PI / 2);
  const tyre = new THREE.CylinderGeometry(1, 1, 1, 22); b.add(tyre, 0x121212, rot);
  for (const sx of [-1, 1]) {                                        // shoulder rounding and the cover on each face
    const sh = new THREE.CylinderGeometry(0.93, 1, 0.06, 22); b.add(sh, 0x151515, new THREE.Matrix4().makeRotationZ(sx * Math.PI / 2).setPosition(sx * 0.53, 0, 0));
    const cover = new THREE.CylinderGeometry(0.62, 0.62, 0.03, 22); b.add(cover, 0x2a2c30, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(sx * 0.57, 0, 0));
    const nut = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8); b.add(nut, 0x9a9da2, new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(sx * 0.6, 0, 0));
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; _m.makeRotationX(a).setPosition(sx * 0.59, Math.sin(a) * 0.36, Math.cos(a) * 0.36); b.add(new THREE.BoxGeometry(0.02, 0.07, 0.3), 0x8c9096, _m.clone()); }
  }
  _wheelGeo = b.geometry();
  return _wheelGeo;
}
// the coloured ring on each sidewall that shows which tyres a car is on (same scaling as the wheel)
let _stripeGeo = null;
export function f1StripeGeometry() {
  if (_stripeGeo) return _stripeGeo;
  const b = new Bake();
  for (const sx of [-1, 1]) b.add(new THREE.RingGeometry(0.77, 0.86, 28), 0xffffff, new THREE.Matrix4().makeRotationY(sx * Math.PI / 2).setPosition(sx * 0.564, 0, 0));
  _stripeGeo = b.geometry();
  return _stripeGeo;
}
const WHEEL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });

const _bodyCache = new Map();
function bodyGeometry(base, accent, style, helmet) {
  const key = [base, accent, style, helmet].join('|');
  if (_bodyCache.has(key)) return _bodyCache.get(key);
  const L = livery(style, base, accent), b = new Bake();
  // floor, plank, the raised edges of the floor, the diffuser
  b.box(1.46, 0.03, 3.5, CARB, 0, 0.075, -0.3);
  b.box(1.74, 0.025, 1.9, CARB, 0, 0.085, -0.75);
  b.box(0.46, 0.03, 1.3, CARB, 0, 0.075, 1.6);
  b.box(0.3, 0.02, 2.6, 0x3a2f24, 0, 0.05, -0.2);
  for (const s of [-1, 1]) { b.box(0.02, 0.1, 1.5, CARB, s * 0.87, 0.13, -0.85); b.box(0.02, 0.16, 0.5, CARB, s * 0.56, 0.16, 0.86, 0, s * 0.32, 0); b.box(0.02, 0.12, 0.36, CARB, s * 0.68, 0.14, 0.7, 0, s * 0.45, 0); }
  b.box(1.02, 0.03, 0.6, CARB, 0, 0.21, -2.3, -0.38); for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) b.box(0.015, 0.2, 0.56, CARB, x, 0.17, -2.3, -0.38);
  // nose, tub and gearbox: one smooth body
  b.add(loft([[2.74, 0.055, 0.04, 0.235, 2.2], [2.5, 0.09, 0.06, 0.27, 2.3], [2.1, 0.135, 0.09, 0.325, 2.5], [1.75, 0.185, 0.125, 0.385, 2.7], [1.15, 0.265, 0.185, 0.45, 2.9], [0.6, 0.325, 0.23, 0.49, 3.1], [-0.3, 0.335, 0.255, 0.5, 3.1], [-0.95, 0.27, 0.235, 0.5, 2.8], [-1.65, 0.165, 0.165, 0.455, 2.5], [-2.2, 0.075, 0.08, 0.4, 2.2]],
    (x, y, z, a) => (z > 2.55 ? L.noseTip : L.spine(x, y, z, a)), { seg: 20, capFront: L.noseTip, capBack: CARB }));
  // the cockpit opening, the padding round the driver's head, the helmet
  b.add(loft([[0.52, 0.2, 0.012, 0.724, 2.6], [0.2, 0.235, 0.012, 0.735, 2.8], [-0.24, 0.225, 0.012, 0.75, 2.6]], () => DARK, { seg: 14, capFront: DARK, capBack: DARK }));
  b.box(0.42, 0.11, 0.3, 0x1c1d20, 0, 0.79, -0.33); for (const s of [-1, 1]) b.box(0.07, 0.09, 0.5, 0x1c1d20, s * 0.2, 0.775, -0.02);
  { const h = new THREE.SphereGeometry(0.135, 14, 10); b.add(h, helmet, new THREE.Matrix4().makeTranslation(0, 0.845, -0.06)); b.box(0.19, 0.05, 0.06, 0x0e0f12, 0, 0.855, 0.06, -0.25); }
  b.box(0.3, 0.02, 0.14, DARK, 0, 0.71, 0.42, -0.5);                                              // the wheel and its screen
  // the roll hoop and airbox, tapering back into the engine cover; its intake
  b.add(loft([[-0.27, 0.125, 0.15, 0.865, 2.3], [-0.62, 0.12, 0.165, 0.81, 2.4], [-1.2, 0.075, 0.14, 0.69, 2.4], [-1.75, 0.035, 0.095, 0.59, 2.2], [-2.15, 0.012, 0.05, 0.5, 2]], L.airbox, { seg: 14, capFront: DARK }));
  b.box(0.018, 0.2, 0.75, L.cover, 0, 0.74, -1.72, -0.16);                                         // the fin on the engine cover
  b.box(0.05, 0.06, 0.18, CARB, 0, 1.035, -0.42); b.box(0.2, 0.012, 0.05, CARB, 0, 1.065, -0.42);    // the camera on top
  // sidepods: a tall inlet behind the front wheel, sweeping down and in to the floor
  for (const s of [-1, 1]) {
    b.add(loft([[0.66, 0.2, 0.165, 0.455, 3.2, s * 0.6], [0.2, 0.25, 0.19, 0.44, 3.2, s * 0.615], [-0.5, 0.25, 0.175, 0.405, 3, s * 0.585], [-1.1, 0.19, 0.125, 0.335, 2.8, s * 0.48], [-1.6, 0.11, 0.075, 0.275, 2.5, s * 0.36], [-1.95, 0.05, 0.04, 0.24, 2.2, s * 0.27]],
      L.pod, { seg: 16, capFront: DARK }));
    b.box(0.16, 0.06, 0.05, L.mirror, s * 0.56, 0.69, 0.5); b.rod([s * 0.34, 0.62, 0.5], [s * 0.5, 0.685, 0.5], 0.012, CARB);
    // suspension: two wishbones and a pushrod at each corner, the driveshafts
    const fx = s * 0.74, rx = s * 0.7;
    for (const [bx, by, bz, hx, hy, hz] of [[0.2, 0.5, 2.0, fx, 0.47, 1.75], [0.24, 0.5, 1.42, fx, 0.47, 1.75], [0.17, 0.3, 2.0, fx, 0.25, 1.75], [0.2, 0.29, 1.45, fx, 0.25, 1.75], [0.2, 0.53, 1.75, fx, 0.27, 1.75],
      [0.15, 0.5, -1.55, rx, 0.47, -1.85], [0.1, 0.46, -2.12, rx, 0.47, -1.85], [0.15, 0.27, -1.5, rx, 0.25, -1.85], [0.1, 0.27, -2.12, rx, 0.25, -1.85], [0.12, 0.3, -1.85, rx, 0.43, -1.85]])
      b.rod([s * bx, by, bz], [hx, hy, hz], 0.016, CARB);
    b.rod([s * 0.12, 0.36, -1.85], [rx, 0.36, -1.85], 0.028, 0x2a2b2e);
    b.box(0.09, 0.36, 0.4, CARB, s * 0.71, 0.36, 1.75); b.box(0.09, 0.34, 0.34, CARB, s * 0.66, 0.36, -1.85);       // brake ducts
    // front wing: three flaps stepping up toward the endplate
    for (let k = 0; k < 3; k++) b.box(0.74, 0.018, 0.17, k === 2 ? L.flap : CARB, s * 0.56, 0.135 + k * 0.05, 2.38 - k * 0.13, -0.3 - k * 0.14, 0, -s * 0.03);
    b.box(0.02, 0.25, 0.52, L.endplate, s * 0.955, 0.185, 2.36); b.box(0.1, 0.02, 0.3, L.endplate, s * 0.92, 0.3, 2.3);
    b.box(0.022, 0.1, 0.3, CARB, s * 0.1, 0.17, 2.5);
    // rear wing endplates
    b.box(0.022, 0.6, 0.6, L.endplate, s * 0.505, 0.63, -2.36); b.box(0.022, 0.2, 0.3, L.endplate, s * 0.505, 0.26, -2.26);
  }
  b.box(1.9, 0.022, 0.4, CARB, 0, 0.1, 2.47);                                                       // front wing main plane
  b.box(1.0, 0.035, 0.36, CARB, 0, 0.8, -2.34, 0.2); b.box(1.0, 0.028, 0.2, L.flap === base ? accent : L.flap, 0, 0.895, -2.47, 0.55);   // rear wing and its flap
  b.box(0.92, 0.025, 0.2, CARB, 0, 0.43, -2.3, 0.3);                                                  // beam wing
  b.rod([0, 0.5, -2.1], [0, 0.8, -2.3], 0.03, CARB);                                                  // the wing's mount
  b.box(0.09, 0.1, 0.03, 0xd11a1a, 0, 0.33, -2.52);                                                   // rain light
  // the halo: a hoop round the cockpit on a central pillar
  { const R = 0.33, cy = 0.9, cz = 0.02, P = []; for (let i = 0; i <= 12; i++) { const a = (-0.62 + 1.24 * i / 12) * Math.PI; P.push([Math.sin(a) * R * 0.95, cy - 0.05 * (1 - Math.cos(a)) / 2, cz + Math.cos(a) * R * 1.15]); }
    for (let i = 0; i < 12; i++) b.rod(P[i], P[i + 1], 0.03, CARB, 8);
    b.rod(P[6], [0, 0.71, 0.66], 0.028, CARB, 8); b.rod(P[0], [-0.3, 0.76, -0.34], 0.03, CARB, 8); b.rod(P[12], [0.3, 0.76, -0.34], 0.03, CARB, 8); }
  b.rod([0, 0.68, 1.0], [0, 0.86, 1.0], 0.006, CARB, 4);                                              // an aerial on the nose
  const g = b.geometry();
  _bodyCache.set(key, g);
  return g;
}

export function buildF1Car({ base = 0xc8102e, accent = 0xf4f4f4, style = 0, number = null, wheels = false, helmet = null } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(bodyGeometry(base, accent, style, helmet ?? accent), F1_PAINT);
  body.castShadow = true;
  group.add(body);
  if (number != null && typeof document !== 'undefined') {
    _c.set(base); const lum = 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b;
    const tex = numberTexture(number, lum > 0.5 ? '#111111' : '#ffffff');
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const nose = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.225), mat); nose.rotation.set(-Math.PI / 2 + 0.11, 0, 0); nose.position.set(0, 0.588, 1.5); group.add(nose);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.33), mat); m.rotation.y = s * Math.PI / 2; m.position.set(s * 0.52, 0.66, -2.36); group.add(m); }
  }
  if (wheels) {
    group.userData.wheels = [];
    const sm = new THREE.MeshBasicMaterial({ color: typeof wheels === 'number' ? wheels : 0xe8322b, side: THREE.DoubleSide });
    for (const [x, r, z, w] of F1_WHEELS) { const m = new THREE.Mesh(f1WheelGeometry(), WHEEL_MAT); m.scale.set(w, r, r); m.position.set(x, r, z); m.castShadow = true; m.add(new THREE.Mesh(f1StripeGeometry(), sm)); group.add(m); group.userData.wheels.push(m); }
  }
  return group;
}
