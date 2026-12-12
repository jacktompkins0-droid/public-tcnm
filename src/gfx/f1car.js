// gfx/f1car.js — every open-wheel grand prix car in the game from one builder: this season's (the 2026 rules: a
// shorter, narrower car, a simpler front wing, a three-element rear wing with no beam wing, the halo, 18 inch wheels
// under covers) in each real team's colours, and the classics, each in the shape of its own time:
//   e61  the 1961 "cigar": a slim round body, the engine behind the driver, wire wheels, no wings (Rosso Racing 156)
//   e75  the mid-70s wedge: a broad nose wing, a tall airbox, huge rear tyres (Rosso Racing 312T)
//   e82  the ground-effect turbo car: the driver far forward, long side pods (Rosso Racing 126C2)
//   e85  the mid-80s turbo car: needle nose, low engine cover, a big rear wing (Toleman TG184, Lotus 97T and 99T)
//   e88  1988 to 1991: longer, lower; with or without an airbox (Papaya Racing MP4/4, MP4/5B, MP4/6, Rosso Racing 641)
//   e95  the early and mid 90s: low or raised nose, tall airbox (Blue Team FW14B, FW16, Benetton B195, Rosso Racing 412 T2, Jordan 191)
//   e00  the 2000s V10 and V8 cars: narrow track, grooved tyres, a high nose on pylons, winglets (Rosso Racing F2004 ..., Renault R25, Papaya Racing MP4-23)
//   e09  2009 to 2016: a front wing as wide as the car, a tall narrow rear wing (Brawn BGP 001, Blue Bull Racing RB9, Rosso Racing F138, Silver Arrow W05)
//   e17  2017 to 2021: wide cars and tyres, swept wings, a shark fin, then the halo (Rosso Racing SF70H, SF90, Silver Arrow W11)
//   e22  2022 to 2025: ground effect floors, 18 inch wheels (Rosso Racing SF-23, SF-25, Blue Bull Racing RB19, Papaya Racing MCL38)
//   r26  2026
//   buildF1Car({ base, accent, style, number, wheels, helmet, model, team, code }) -> THREE.Group, front toward +z, y = 0 at the road
//     model: a classic's key (F1_MODELS); team: a 2026 team's name (found from base and accent if left out);
//     wheels: true or a tyre-band colour = four wheels that turn (userData.wheels); 'fixed' = wheels in the body mesh
//   F1_WHEELS  [x, radius, z, width] of the 2026 car's wheels;  f1WheelGeometry()  a unit wheel (scale x by width, y/z by radius)
import * as THREE from 'three';
import { helmetParts } from './helmet.js';
import { TEAMS } from '../cotarace.js';

const CARB = 0x16171a, DARK = 0x0b0c0e, ALU = 0xb9bfc7;
export const F1_PAINT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.22, side: THREE.DoubleSide });
export const F1_WHEELS = [[-0.81, 0.36, 1.7, 0.28], [0.81, 0.36, 1.7, 0.28], [-0.76, 0.36, -1.7, 0.375], [0.76, 0.36, -1.7, 0.375]];

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0);

// gathers pieces into one geometry, each with its own colours
export class Bake {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.parts = {}; }
  // name the vertices added between mark(name) and mark(name, true) (so a part can come off later: breakF1Car)
  mark(name, end = false) { const v = this.pos.length / 3; if (!end) this.parts[name] = [v, v]; else if (this.parts[name]) this.parts[name][1] = v; }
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
    g.userData.parts = this.parts;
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
const lumOf = (hex) => { _c.set(hex); return 0.2126 * _c.r + 0.7152 * _c.g + 0.0722 * _c.b; };
const PI = Math.PI, onTop = (a, w) => Math.abs(a - PI / 2) < w, lower = (a) => a > PI + 0.25 && a < 2 * PI - 0.25;

// ---- paint ----
// A livery says what colour each part is: a colour, or a function of the place (x, y, z, a) on a lofted part.
//   body (nose, tub, tail), airbox (and engine cover), pod, fwMain / fwFlap / fwEnd, rwMain / rwFlap / rwEnd (and rwBand, a
//   stripe on the rear wing's end plates), mirror, halo, fin, tip (the nose tip), wheel (rim), cam (the camera on top)
const lv = (base, o = {}) => ({ base, body: base, airbox: base, pod: base, fwMain: CARB, fwFlap: base, fwEnd: base, rwMain: CARB, rwFlap: base, rwEnd: base, rwBand: null, mirror: base, halo: CARB, fin: base, tip: null, cam: 0x111214, wheel: 0x1b1c1f, ...o });
// the three layouts of the game's own teams (any two colours)
function styleLivery(style, base, accent) {
  const pin = lighten(accent, 0.25);
  if (style === 1) return lv(base, {            // a broad stripe from nose to tail over the top, repeated along the side pod tops
    body: (x, y, z, a) => (onTop(a, 0.42) ? accent : onTop(a, 0.5) ? pin : base), airbox: (x, y, z, a) => (onTop(a, 0.7) ? accent : base),
    pod: (x, y, z, a) => (a > 0.9 && a < 2.2 ? accent : base), fwFlap: accent, rwFlap: accent, fin: accent, mirror: accent, tip: accent });
  if (style === 2) {                             // the colours meet on a slant: base in front and below, accent sweeping up to the tail
    const cut = (y, z) => z < 0.25 - (y - 0.3) * 2.6;
    return lv(base, { body: (x, y, z) => (cut(y, z) && z < 0.5 ? accent : base), airbox: accent, pod: (x, y, z) => (cut(y, z - 0.25) ? accent : base), fwEnd: accent, rwEnd: accent, rwFlap: accent });
  }
  return lv(base, {                              // the engine cover, airbox and wing ends in the accent; a band round the nose
    body: (x, y, z, a) => (z < -0.62 && a > 0.25 && a < PI - 0.25 ? accent : z > 2.0 && z < 2.25 ? accent : base), airbox: accent,
    pod: (x, y, z, a) => (z < -0.9 && a > 0.5 && a < 2.6 ? accent : base), fwEnd: accent, rwEnd: accent, rwFlap: accent, fin: accent });
}
const RED = 0xdc0000, WHT = 0xf4f4f4, BLK = 0x15171a, PAPAYA = 0xff8000, NAVY = 0x1e2a5a, TEAL = 0x00a19b, SILVER = 0xc8ccd0, YEL = 0xffcc00;
// this season's cars, as they really are painted
const LIVERY_2026 = {
  // papaya with black along the lower sides and the back of the engine cover
  Papaya Racing: lv(PAPAYA, { body: (x, y, z) => (z < -1.25 ? BLK : PAPAYA), airbox: (x, y, z) => (z < -1.3 ? BLK : PAPAYA), pod: (x, y, z, a) => (y < 0.33 || z < -1.2 ? BLK : PAPAYA), fwFlap: PAPAYA, fwEnd: PAPAYA, rwFlap: PAPAYA, rwEnd: BLK, rwBand: PAPAYA, halo: PAPAYA, mirror: BLK }),
  // gloss red, white round the cockpit and over the airbox
  Rosso Racing: lv(RED, { body: (x, y, z, a) => (z > -0.45 && z < 0.75 && onTop(a, 0.95) && y > 0.55 ? WHT : RED), airbox: (x, y, z) => (z > -1.05 ? WHT : RED), fwFlap: RED, fwEnd: RED, rwFlap: RED, rwEnd: RED, rwBand: WHT, halo: WHT, mirror: RED, fwMain: RED }),
  // gloss blue, the yellow nose, the red on the engine cover
  'Blue Bull Racing': lv(0x1b2f7a, { tip: YEL, body: (x, y, z, a) => (z > 1.75 && onTop(a, 0.6) ? YEL : 0x1b2f7a), airbox: (x, y, z) => (z < -0.75 && z > -1.5 ? 0xdb0a40 : 0x1b2f7a), pod: (x, y, z, a) => (z < -0.1 && z > -0.9 && a > 0.3 && a < 1.3 ? YEL : 0x1b2f7a), fwEnd: 0x1b2f7a, fwFlap: 0x1b2f7a, rwFlap: 0xdb0a40, rwEnd: 0x1b2f7a, rwBand: 0xdb0a40, halo: 0x1b2f7a }),
  // silver in front running to black behind, a teal line between
  Silver Arrow: lv(SILVER, { body: (x, y, z) => { const d = z + (y - 0.4) * 0.8; return d > 0.3 ? SILVER : d > 0.18 ? TEAL : BLK; }, airbox: (x, y, z, a) => (onTop(a, 0.35) ? SILVER : BLK), pod: (x, y, z) => { const d = z + (y - 0.4) * 0.8; return d > 0.2 ? SILVER : d > 0.08 ? TEAL : BLK; }, fwFlap: SILVER, fwEnd: TEAL, rwFlap: TEAL, rwEnd: BLK, rwBand: TEAL, halo: BLK, mirror: BLK }),
  // racing green, a touch of lime
  'British Green': lv(0x00594f, { fwFlap: 0x00594f, fwEnd: 0x00594f, rwFlap: 0x00594f, rwEnd: 0x00594f, rwBand: 0xcedc00, mirror: 0xcedc00, halo: 0x00594f, pod: (x, y, z, a) => (y < 0.3 ? BLK : 0x00594f) }),
  // blue, white on the side pods, a lighter blue round the airbox
  Blue Team: lv(0x0a3fb5, { airbox: (x, y, z) => (z > -0.9 ? 0x3d8bff : 0x0a3fb5), pod: (x, y, z, a) => (a > 0.4 && a < 2.2 && z > -1.0 ? WHT : y < 0.3 ? BLK : 0x0a3fb5), fwFlap: 0x0a3fb5, fwEnd: WHT, rwFlap: WHT, rwEnd: 0x0a3fb5, halo: 0x0a3fb5 }),
  // blue in front, pink behind
  Blue Pink Racing: lv(0x0090ff, { body: (x, y, z) => (z < -0.9 ? 0xff87bc : 0x0090ff), airbox: (x, y, z) => (z < -0.7 ? 0xff87bc : 0x0090ff), pod: (x, y, z) => (z + (y - 0.3) * 1.5 < -0.5 ? 0xff87bc : 0x0090ff), fwFlap: 0xff87bc, fwEnd: 0x0090ff, rwFlap: 0xff87bc, rwEnd: 0xff87bc, halo: 0x0090ff, mirror: 0xff87bc }),
  // white, black below and behind, red on the engine cover
  American Racing: lv(WHT, { body: (x, y, z, a) => (z < -1.2 || (lower(a) && z < 1.0) ? BLK : WHT), airbox: (x, y, z) => (z < -0.55 ? 0xe6002b : WHT), pod: (x, y, z, a) => (y < 0.33 ? BLK : z < -0.9 ? 0xe6002b : WHT), fwFlap: WHT, fwEnd: 0xe6002b, rwFlap: 0xe6002b, rwEnd: BLK, rwBand: WHT, halo: BLK, mirror: 0xe6002b }),
  // white with blue
  'Junior Bull': lv(WHT, { tip: 0x1634cb, airbox: (x, y, z, a) => (onTop(a, 0.6) ? 0x1634cb : WHT), pod: (x, y, z, a) => (z < -0.9 ? 0x1634cb : WHT), fwFlap: WHT, fwEnd: 0x1634cb, rwFlap: 0x1634cb, rwEnd: WHT, rwBand: 0x1634cb, halo: 0x1634cb, mirror: 0x1634cb }),
  // titanium silver in front, bare black behind, red on the engine cover and trim
  German Luxury: lv(ALU, { body: (x, y, z) => (z + (y - 0.4) * 1.2 < -0.35 ? BLK : ALU), airbox: (x, y, z) => (z > -1.1 ? 0xf50537 : BLK), pod: (x, y, z) => (z + (y - 0.3) * 1.2 < -0.2 ? BLK : ALU), fwFlap: ALU, fwEnd: 0xf50537, rwFlap: 0xf50537, rwEnd: BLK, halo: 0xf50537, mirror: 0xf50537 }),
  // two-sided: black on one side, white on the other, bright metal trim
  Luxury American: lv(BLK, { body: (x) => (x > 0 ? BLK : WHT), airbox: (x) => (x > 0 ? BLK : WHT), pod: (x) => (x > 0 ? BLK : WHT), fwFlap: SILVER, fwEnd: SILVER, rwFlap: SILVER, rwEnd: BLK, rwBand: SILVER, halo: BLK, mirror: SILVER, split: true }),
};
// [three letters, helmet, yellow camera?] by race number (2026)
const DRIVER_2026 = {
  1: ['NOR', 0xd9e021, 1], 81: ['PIA', 0xffa51e, 0], 16: ['LEC', 0xdc0000, 0], 44: ['HAM', 0xf2e94e, 1], 3: ['VER', 0xf2f2f2, 0], 6: ['HAD', 0xf2c800, 1], 63: ['RUS', 0x1f55c8, 0], 12: ['ANT', 0x2d6be0, 1],
  14: ['ALO', 0x1f78d1, 1], 18: ['STR', 0x15171a, 0], 23: ['ALB', 0xf2f2f2, 0], 55: ['SAI', 0xd4141e, 1], 10: ['GAS', 0x1f55c8, 0], 43: ['COL', 0x8fc6f5, 1], 31: ['OCO', 0xd4141e, 0], 87: ['BEA', 0x1f55c8, 1],
  30: ['LAW', 0xff6fb5, 1], 41: ['LIN', 0x1634cb, 0], 27: ['HUL', 0xf2f2f2, 0], 5: ['BOR', 0xf2f2f2, 1], 11: ['PER', 0xf2c800, 0], 77: ['BOT', 0x15171a, 1],
};
const TEAM_OF = new Map(TEAMS.map((t) => [t.c[0] + '|' + t.c[1], t.name]));

// ---- the shapes of each time ----
// wheels: [x, radius, z, width] front left, front right, rear left, rear right;  body / airbox / cover / pods: loft stations
// cockpit: [zFront, zBack, halfWidth, y];  head: [y, z];  fw / rw: the wings (see wings());  susp: [bodyX, yUpper, yLower] front, rear
const W4 = (xf, rf, zf, wf, xr, rr, zr, wr) => [[-xf, rf, zf, wf], [xf, rf, zf, wf], [-xr, rr, zr, wr], [xr, rr, zr, wr]];
// the long body of a car from 2000 on: nose tip at zN and height yN, tail at zT
const modernBody = (zN, yN, zT, k = 1) => {
  const up = (t) => yN + (0.45 - yN) * Math.pow(t, 0.7);
  return [[zN, 0.055, 0.04, up(0), 2.2], [zN - 0.24, 0.09, 0.06, up(0.14), 2.3], [zN - 0.64, 0.135, 0.09, up(0.36), 2.5], [zN - 1.0, 0.185 * k, 0.125, up(0.56), 2.7], [zN - 1.6, 0.265 * k, 0.185, up(0.86), 2.9], [0.6, 0.325 * k, 0.23, 0.49, 3.1],
    [-0.3, 0.335 * k, 0.255, 0.5, 3.1], [zT + 1.25, 0.27 * k, 0.235, 0.5, 2.8], [zT + 0.55, 0.165, 0.165, 0.455, 2.5], [zT, 0.075, 0.08, 0.4, 2.2]];
};
const modernAirbox = (zT) => [[-0.27, 0.125, 0.15, 0.865, 2.3], [-0.62, 0.12, 0.165, 0.81, 2.4], [zT + 0.95, 0.075, 0.14, 0.69, 2.4], [zT + 0.4, 0.035, 0.095, 0.59, 2.2], [zT, 0.012, 0.05, 0.5, 2]];
const modernPods = (zT, k = 1) => [[0.66, 0.2 * k, 0.165, 0.455, 3.2, 0.6 * k], [0.2, 0.25 * k, 0.19, 0.44, 3.2, 0.615 * k], [-0.5, 0.25 * k, 0.175, 0.405, 3, 0.585 * k], [zT + 0.85, 0.19 * k, 0.125, 0.335, 2.8, 0.48 * k], [zT + 0.35, 0.11, 0.075, 0.275, 2.5, 0.36 * k], [zT, 0.05, 0.04, 0.24, 2.2, 0.27]];
const MODERN = { cockpit: [0.52, -0.24, 0.235, 0.735], head: [0.845, -0.06], padding: true, mirror: [0.56, 0.69, 0.5], rain: true, tyre: 'slick' };
const ERAS = {
  r26: { ...MODERN, wheels: F1_WHEELS, rim: 'cover', band: true, body: modernBody(2.62, 0.2, -2.05), airbox: modernAirbox(-2.0), pods: modernPods(-1.82), halo: true, cam: [1.035, -0.42], fin: [-1.55, 0.7, 0.74, 0.2],
    floor: [[1.46, 0.03, 3.3, 0, 0.075, -0.3], [1.7, 0.025, 1.8, 0, 0.085, -0.7], [0.44, 0.03, 1.2, 0, 0.075, 1.5], [0.3, 0.02, 2.5, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [1.0, 0.2, -2.12, 5], boards: [[0.6, 0.95, 0.3], [0.72, 0.8, 0.42]],
    fw: { z: 2.34, y: 0.1, span: 1.8, chord: 0.42, flaps: 2, ep: [0.2, 0.46], foot: true }, rw: { z: -2.22, top: 0.9, span: 1.0, chord: 0.58, n: 3, ep: [0.93, 0.33, 0.62], post: 2 },
    susp: [[0.2, 0.5, 0.29], [0.13, 0.48, 0.27]], ducts: true, num: { nose: [0.59, 1.45, 0.12, 0.3], side: [0.515, 0.66, -2.22, 0.42] } },
  e22: { ...MODERN, wheels: W4(0.83, 0.36, 1.8, 0.305, 0.79, 0.36, -1.8, 0.405), rim: 'cover', band: true, body: modernBody(2.76, 0.235, -2.2), airbox: modernAirbox(-2.15), pods: modernPods(-1.95), halo: true, cam: [1.035, -0.42], fin: [-1.7, 0.75, 0.74, 0.2],
    floor: [[1.46, 0.03, 3.5, 0, 0.075, -0.3], [1.74, 0.025, 1.9, 0, 0.085, -0.75], [0.46, 0.03, 1.3, 0, 0.075, 1.6], [0.3, 0.02, 2.6, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [1.02, 0.21, -2.3, 5], boards: [[0.56, 0.86, 0.32], [0.68, 0.7, 0.45]], arches: true,
    fw: { z: 2.4, y: 0.1, span: 1.92, chord: 0.5, flaps: 3, ep: [0.25, 0.52] }, rw: { z: -2.36, top: 0.9, span: 1.0, chord: 0.56, n: 2, ep: [0.93, 0.33, 0.6], beam: 0.43, post: 1 },
    susp: [[0.2, 0.5, 0.29], [0.13, 0.48, 0.27]], ducts: true, num: { nose: [0.59, 1.55, 0.11, 0.3], side: [0.515, 0.66, -2.36, 0.42] } },
  e17: { ...MODERN, wheels: W4(0.83, 0.335, 1.8, 0.305, 0.78, 0.335, -1.8, 0.405), rim: 'm13', band: true, body: modernBody(2.72, 0.3, -2.2), airbox: modernAirbox(-2.15), pods: modernPods(-1.95), cam: [1.035, -0.42],
    floor: [[1.4, 0.03, 3.4, 0, 0.075, -0.4], [1.6, 0.025, 1.6, 0, 0.085, -0.95], [0.46, 0.03, 1.1, 0, 0.075, 1.5], [0.3, 0.02, 2.6, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [1.05, 0.22, -2.28, 7], boards: [[0.5, 1.0, 0.34], [0.6, 0.86, 0.5], [0.7, 0.72, 0.3], [0.78, 0.6, 0.4]],
    fw: { z: 2.5, y: 0.09, span: 1.8, chord: 0.55, flaps: 3, ep: [0.24, 0.5], sweep: 0.22, pylon: 0.27, cascade: true }, rw: { z: -2.4, top: 0.8, span: 0.95, chord: 0.5, n: 2, ep: [0.83, 0.28, 0.62], beam: 0.4, post: 2, lean: 0.3 },
    susp: [[0.2, 0.5, 0.29], [0.13, 0.48, 0.27]], ducts: true, num: { nose: [0.6, 1.5, 0.1, 0.28], side: [0.49, 0.6, -2.4, 0.36] } },
  e09: { ...MODERN, wheels: W4(0.75, 0.33, 1.6, 0.3, 0.71, 0.33, -1.6, 0.37), rim: 'm13', band: true, body: modernBody(2.5, 0.5, -2.0, 0.92), airbox: modernAirbox(-1.95), pods: modernPods(-1.75, 0.92), cam: [1.035, -0.42],
    floor: [[1.3, 0.03, 3.1, 0, 0.075, -0.4], [0.42, 0.03, 1.0, 0, 0.075, 1.35], [0.3, 0.02, 2.4, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [0.95, 0.2, -2.05, 5], boards: [[0.48, 0.8, 0.3]],
    fw: { z: 2.36, y: 0.08, span: 1.8, chord: 0.5, flaps: 2, ep: [0.24, 0.5], pylon: 0.46, gap: 0.25 }, rw: { z: -2.12, top: 0.95, span: 0.75, chord: 0.36, n: 2, ep: [0.97, 0.3, 0.42], beam: 0.42, post: 2 },
    susp: [[0.18, 0.5, 0.29], [0.13, 0.48, 0.27]], ducts: true, num: { nose: [0.6, 1.4, 0.03, 0.28], side: [0.39, 0.74, -2.12, 0.32] } },
  e00: { ...MODERN, wheels: W4(0.75, 0.33, 1.52, 0.3, 0.71, 0.33, -1.52, 0.36), rim: 'bbs', tyre: 'groove', body: modernBody(2.42, 0.36, -1.95, 0.92), airbox: modernAirbox(-1.9), pods: modernPods(-1.7, 0.9), cam: [1.035, -0.42],
    floor: [[1.3, 0.03, 3.0, 0, 0.075, -0.4], [0.42, 0.03, 1.0, 0, 0.075, 1.3], [0.3, 0.02, 2.3, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [0.95, 0.2, -2.0, 5], boards: [[0.44, 1.0, 0.5], [0.52, 0.82, 0.34]], winglets: true,
    fw: { z: 2.2, y: 0.13, span: 1.4, chord: 0.46, flaps: 2, ep: [0.22, 0.5], pylon: 0.34, spoon: true }, rw: { z: -2.05, top: 0.82, span: 1.0, chord: 0.42, n: 3, ep: [0.85, 0.3, 0.5], beam: 0.42, post: 1 },
    susp: [[0.18, 0.5, 0.29], [0.13, 0.48, 0.27]], ducts: true, num: { nose: [0.55, 1.5, 0.08, 0.26], side: [0.515, 0.6, -2.05, 0.36] } },
  e95: { wheels: W4(0.85, 0.315, 1.45, 0.29, 0.8, 0.33, -1.45, 0.38), rim: 'mag', tyre: 'slick', rain: true,
    body: [[2.3, 0.06, 0.045, 0.2, 2.2], [1.95, 0.12, 0.09, 0.27, 2.4], [1.45, 0.2, 0.15, 0.35, 2.6], [0.9, 0.28, 0.2, 0.41, 2.8], [0.3, 0.32, 0.24, 0.45, 3], [-0.4, 0.33, 0.26, 0.47, 3], [-1.1, 0.27, 0.23, 0.46, 2.8], [-1.7, 0.16, 0.16, 0.43, 2.5], [-2.05, 0.08, 0.08, 0.4, 2.2]],
    cockpit: [0.55, -0.12, 0.24, 0.7], head: [0.83, 0.08], mirror: [0.42, 0.7, 0.62],
    airbox: [[-0.18, 0.14, 0.18, 0.86, 2.3], [-0.62, 0.14, 0.2, 0.8, 2.4], [-1.25, 0.09, 0.15, 0.66, 2.4], [-1.9, 0.04, 0.08, 0.52, 2.2]],
    pods: [[0.5, 0.22, 0.165, 0.3, 3.2, 0.58], [-0.1, 0.27, 0.185, 0.31, 3.2, 0.63], [-0.9, 0.25, 0.16, 0.3, 3, 0.58], [-1.5, 0.13, 0.1, 0.28, 2.5, 0.42]],
    floor: [[1.4, 0.03, 3.0, 0, 0.07, -0.5]], diffuser: [1.0, 0.2, -1.82, 5],
    fw: { z: 2.08, y: 0.11, span: 1.4, chord: 0.46, flaps: 2, ep: [0.26, 0.52], gap: 0.12 }, rw: { z: -2.05, top: 0.95, span: 1.0, chord: 0.5, n: 3, ep: [0.98, 0.3, 0.56], post: 1, low: 0.5 },
    susp: [[0.2, 0.46, 0.25], [0.14, 0.46, 0.25]], num: { nose: [0.42, 1.55, 0.14, 0.26], side: [0.515, 0.66, -2.05, 0.4] } },
  e88: { wheels: W4(0.89, 0.3, 1.44, 0.29, 0.82, 0.33, -1.44, 0.42), rim: 'mag', tyre: 'slick',
    body: [[2.35, 0.06, 0.04, 0.19, 2.2], [1.95, 0.13, 0.085, 0.25, 2.4], [1.44, 0.2, 0.14, 0.32, 2.6], [0.9, 0.28, 0.19, 0.37, 2.8], [0.3, 0.33, 0.22, 0.4, 3], [-0.5, 0.34, 0.24, 0.42, 3], [-1.2, 0.29, 0.22, 0.42, 2.8], [-1.8, 0.17, 0.15, 0.4, 2.5], [-2.1, 0.09, 0.08, 0.38, 2.2]],
    cockpit: [0.6, -0.1, 0.24, 0.62], head: [0.78, 0.1], mirror: [0.4, 0.64, 0.66], hoop: [0.96, -0.14, 0.16],
    cover: [[-0.12, 0.22, 0.1, 0.62, 2.8], [-0.8, 0.22, 0.1, 0.6, 2.8], [-1.5, 0.15, 0.08, 0.54, 2.6], [-2.0, 0.07, 0.05, 0.46, 2.3]],
    pods: [[0.55, 0.24, 0.14, 0.26, 3.2, 0.6], [-0.2, 0.3, 0.155, 0.27, 3.2, 0.66], [-1.0, 0.3, 0.15, 0.27, 3, 0.64], [-1.55, 0.2, 0.1, 0.26, 2.6, 0.52]],
    floor: [[1.5, 0.03, 3.0, 0, 0.07, -0.5]], diffuser: [1.1, 0.2, -1.82, 5],
    fw: { z: 2.1, y: 0.12, span: 1.4, chord: 0.44, flaps: 1, ep: [0.24, 0.5], gap: 0.1 }, rw: { z: -2.02, top: 1.0, span: 1.0, chord: 0.55, n: 3, ep: [1.02, 0.34, 0.62], post: 1, low: 0.52 },
    susp: [[0.2, 0.42, 0.22], [0.14, 0.44, 0.24]], num: { nose: [0.4, 1.5, 0.13, 0.26], side: [0.515, 0.7, -2.02, 0.42] } },
  e75: { wheels: W4(0.72, 0.27, 1.26, 0.25, 0.8, 0.33, -1.26, 0.46), rim: 'mag', tyre: 'slick',
    body: [[2.0, 0.3, 0.045, 0.2, 3.2], [1.7, 0.33, 0.1, 0.25, 3.2], [1.2, 0.36, 0.16, 0.31, 3.2], [0.5, 0.42, 0.21, 0.36, 3.2], [-0.2, 0.45, 0.24, 0.39, 3.2], [-0.9, 0.4, 0.21, 0.39, 3], [-1.45, 0.25, 0.16, 0.39, 2.6]],
    cockpit: [0.5, -0.15, 0.25, 0.62], head: [0.8, 0.0], mirror: [0.5, 0.72, 0.42], screen: true,
    airbox: [[-0.12, 0.16, 0.2, 0.98, 2.5], [-0.45, 0.2, 0.27, 0.9, 2.5], [-0.95, 0.2, 0.25, 0.75, 2.5], [-1.45, 0.13, 0.15, 0.58, 2.3]],
    pods: [[0.25, 0.17, 0.15, 0.28, 3.2, 0.66], [-0.3, 0.2, 0.16, 0.29, 3.2, 0.7], [-0.85, 0.18, 0.15, 0.29, 3, 0.66]],
    fw: { z: 2.08, y: 0.27, span: 1.36, chord: 0.36, flaps: 0, ep: [0.16, 0.38], blade: true }, rw: { z: -2.0, top: 0.86, span: 1.1, chord: 0.42, n: 2, ep: [0.9, 0.52, 0.5], post: 1 },
    susp: [[0.3, 0.4, 0.2], [0.16, 0.46, 0.2]], engine: 'flat12', num: { nose: [0.3, 1.55, 0.2, 0.26], side: [0.21, 0.82, -0.6, 0.3], roundel: true, sidePart: 'airbox' } },
  e61: { wheels: W4(0.6, 0.33, 1.15, 0.14, 0.6, 0.345, -1.15, 0.18), rim: 'wire', tyre: 'tread',
    body: [[1.8, 0.17, 0.11, 0.4, 2.2], [1.55, 0.27, 0.17, 0.42, 2.3], [1.1, 0.33, 0.24, 0.45, 2.4], [0.4, 0.37, 0.28, 0.47, 2.4], [-0.3, 0.37, 0.3, 0.49, 2.4], [-0.9, 0.33, 0.27, 0.5, 2.3], [-1.4, 0.25, 0.2, 0.5, 2.2], [-1.78, 0.12, 0.1, 0.48, 2]],
    cockpit: [0.3, -0.35, 0.25, 0.75], head: [0.9, -0.14], screen: true, hoop: [1.0, -0.44, 0.17],
    susp: [[0.3, 0.52, 0.3], [0.3, 0.55, 0.3]], engine: 'v6', nostrils: true, num: { nose: [0.59, 1.2, 0.1, 0.3], side: [0.375, 0.5, 0.75, 0.32], roundel: true, sidePart: 'body' } },
};
// the ground-effect turbo car and the mid-80s turbo car are the 1988 car with the driver further forward
ERAS.e85 = { ...ERAS.e88, wheels: W4(0.88, 0.3, 1.36, 0.29, 0.81, 0.33, -1.36, 0.42), cockpit: [0.8, 0.1, 0.24, 0.63], head: [0.79, 0.3], mirror: [0.4, 0.66, 0.86], hoop: [0.98, 0.04, 0.16],
  body: [[2.25, 0.07, 0.04, 0.2, 2.2], [1.9, 0.14, 0.09, 0.26, 2.4], [1.36, 0.22, 0.15, 0.33, 2.6], [0.8, 0.29, 0.2, 0.38, 2.8], [0.1, 0.33, 0.23, 0.41, 3], [-0.6, 0.33, 0.25, 0.43, 3], [-1.3, 0.28, 0.22, 0.42, 2.8], [-1.95, 0.16, 0.13, 0.4, 2.5]],
  cover: [[0.06, 0.22, 0.11, 0.64, 2.8], [-0.7, 0.23, 0.11, 0.62, 2.8], [-1.4, 0.16, 0.09, 0.56, 2.6], [-1.9, 0.08, 0.05, 0.48, 2.3]],
  pods: [[0.6, 0.25, 0.15, 0.27, 3.4, 0.62], [-0.2, 0.3, 0.16, 0.28, 3.4, 0.67], [-1.0, 0.3, 0.155, 0.28, 3.2, 0.64], [-1.45, 0.2, 0.1, 0.27, 2.6, 0.52]],
  fw: { z: 2.0, y: 0.12, span: 1.4, chord: 0.42, flaps: 1, ep: [0.22, 0.48], gap: 0.1 }, rw: { z: -1.95, top: 0.98, span: 1.0, chord: 0.55, n: 3, ep: [1.0, 0.34, 0.62], post: 1, low: 0.52 },
  num: { nose: [0.4, 1.45, 0.13, 0.26], side: [0.515, 0.68, -1.95, 0.42] } };
ERAS.e82 = { ...ERAS.e88, wheels: W4(0.78, 0.3, 1.33, 0.3, 0.76, 0.33, -1.33, 0.42), cockpit: [1.05, 0.35, 0.24, 0.6], head: [0.77, 0.55], mirror: [0.42, 0.64, 1.1], hoop: [0.95, 0.28, 0.17],
  body: [[2.05, 0.15, 0.05, 0.2, 2.6], [1.6, 0.25, 0.13, 0.28, 2.8], [1.0, 0.31, 0.19, 0.35, 3], [0.4, 0.34, 0.22, 0.38, 3], [-0.4, 0.36, 0.24, 0.4, 3], [-1.2, 0.34, 0.23, 0.41, 3], [-1.9, 0.2, 0.15, 0.39, 2.6]],
  cover: [[0.3, 0.26, 0.1, 0.62, 3], [-0.6, 0.28, 0.11, 0.62, 3], [-1.4, 0.2, 0.09, 0.57, 2.8], [-1.9, 0.1, 0.05, 0.5, 2.4]],
  pods: [[1.0, 0.22, 0.13, 0.25, 3.6, 0.56], [0.3, 0.3, 0.15, 0.26, 3.6, 0.63], [-0.6, 0.31, 0.15, 0.26, 3.6, 0.64], [-1.2, 0.26, 0.13, 0.26, 3.2, 0.58]],
  fw: { z: 2.08, y: 0.22, span: 1.4, chord: 0.34, flaps: 0, ep: [0.16, 0.36], blade: true }, rw: { z: -1.98, top: 0.9, span: 1.0, chord: 0.5, n: 2, ep: [0.93, 0.4, 0.55], post: 1 },
  num: { nose: [0.36, 1.5, 0.12, 0.26], side: [0.515, 0.66, -1.98, 0.4] } };

// the junior single-seaters on the F1 support bill (2024-on Dallara F2, 2025-on Dallara F3): the 2022 F1 car's shape
// made smaller. F2: 5.22 m long, 1.9 m wide, 3.135 m wheelbase, 18-inch wheels, a short rear wing on one pillar.
// F3: 4.97 m, 1.885 m wide, 2.9 m wheelbase, 13-inch wheels on deep tyres, a big roll-hoop air intake, a twin-pillar wing.
ERAS.f2 = { ...ERAS.e22, wheels: W4(0.8, 0.34, 1.57, 0.29, 0.765, 0.34, -1.57, 0.37), body: modernBody(2.6, 0.24, -2.05), airbox: modernAirbox(-2.0), pods: modernPods(-1.8, 0.94),
  floor: [[1.4, 0.03, 3.3, 0, 0.075, -0.3], [1.66, 0.025, 1.7, 0, 0.085, -0.7], [0.44, 0.03, 1.2, 0, 0.075, 1.45], [0.3, 0.02, 2.4, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [0.98, 0.2, -2.15, 5],
  boards: [[0.54, 0.8, 0.3]], fw: { z: 2.25, y: 0.1, span: 1.78, chord: 0.46, flaps: 2, ep: [0.24, 0.5] }, rw: { z: -2.2, top: 0.88, span: 0.92, chord: 0.5, n: 2, ep: [0.9, 0.34, 0.56], beam: 0.42, post: 1 },
  fin: null, cam: [1.02, -0.4], num: { nose: [0.56, 1.4, 0.11, 0.28], side: [0.46, 0.64, -2.2, 0.38] } };
ERAS.f3 = { ...ERAS.e22, wheels: W4(0.79, 0.3, 1.45, 0.27, 0.755, 0.31, -1.45, 0.34), rim: 'm13', body: modernBody(2.42, 0.27, -1.95, 0.92), airbox: [[-0.22, 0.13, 0.17, 0.9, 2.3], [-0.6, 0.13, 0.18, 0.84, 2.4], [-1.1, 0.08, 0.14, 0.7, 2.4], [-1.6, 0.04, 0.08, 0.56, 2.2], [-1.9, 0.012, 0.04, 0.5, 2]],
  pods: modernPods(-1.7, 0.88), floor: [[1.3, 0.03, 3.1, 0, 0.075, -0.3], [0.42, 0.03, 1.1, 0, 0.075, 1.35], [0.3, 0.02, 2.3, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [0.95, 0.2, -2.05, 5], boards: [], arches: false,
  fw: { z: 2.12, y: 0.1, span: 1.7, chord: 0.44, flaps: 2, ep: [0.22, 0.46] }, rw: { z: -2.08, top: 0.9, span: 0.9, chord: 0.46, n: 2, ep: [0.92, 0.36, 0.52], post: 2 },
  fin: null, cam: [1.05, -0.35], num: { nose: [0.55, 1.3, 0.1, 0.26], side: [0.455, 0.66, -2.08, 0.36] } };

// FIA Formula 4 (the 2022-on Tatuus T-421, the first step up from karting): 4.54 m long, 1.75 m wide, a 2.75 m wheelbase,
// 13-inch wheels on narrow tyres, a halo, a small single-pillar wing and a plain front wing. The F3 car's shape, smaller.
ERAS.f4 = { ...ERAS.f3, wheels: W4(0.74, 0.29, 1.32, 0.2, 0.72, 0.295, -1.43, 0.25), body: modernBody(2.15, 0.27, -1.8, 0.86),
  airbox: [[-0.22, 0.11, 0.15, 0.86, 2.3], [-0.6, 0.11, 0.15, 0.8, 2.4], [-1.05, 0.07, 0.12, 0.67, 2.4], [-1.5, 0.035, 0.07, 0.54, 2.2], [-1.75, 0.012, 0.035, 0.48, 2]],
  pods: modernPods(-1.55, 0.8), floor: [[1.2, 0.03, 2.8, 0, 0.075, -0.3], [0.38, 0.03, 0.9, 0, 0.075, 1.2], [0.28, 0.02, 2.1, 0, 0.05, -0.2, 0x3a2f24]], diffuser: [0.86, 0.17, -1.88, 4],
  fw: { z: 1.92, y: 0.1, span: 1.55, chord: 0.36, flaps: 1, ep: [0.2, 0.4] }, rw: { z: -1.9, top: 0.86, span: 0.82, chord: 0.38, n: 2, ep: [0.88, 0.3, 0.42], post: 1 },
  cam: [0.98, -0.32], num: { nose: [0.5, 1.15, 0.1, 0.24], side: [0.42, 0.62, -1.9, 0.32] } };

// ---- wheels of each time: a unit wheel (radius 1, width 1), the same on both faces ----
const RIMS = {
  cover: { R: 0.64 }, m13: { R: 0.5, n: 10 }, bbs: { R: 0.5, n: 14 }, mag: { R: 0.52, n: 4 }, wire: { R: 0.62, n: 16 },
};
const _wheelGeo = new Map();
export function f1WheelGeometry(rim = 'cover', tyre = 'slick', rimCol = 0x1b1c1f, lod = false) {
  const key = rim + tyre + rimCol + lod;
  if (_wheelGeo.has(key)) return _wheelGeo.get(key);
  const b = new Bake(), rot = new THREE.Matrix4().makeRotationZ(-PI / 2), W = RIMS[rim] || RIMS.cover, R = W.R, SEG = lod ? 12 : 18;
  const lathe = (pts, color) => b.add(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), SEG), color, rot);
  const mir = (pts) => pts.map(([r, x]) => [r, -x]).reverse();
  const both = (pts, color) => { lathe(pts, color); lathe(mir(pts), color); };
  lathe(tyre === 'tread' ? [[R, -0.42], [R + 0.1, -0.5], [0.86, -0.5], [0.96, -0.38], [1, -0.18], [1, 0.18], [0.96, 0.38], [0.86, 0.5], [R + 0.1, 0.5], [R, 0.42]]
    : [[R, -0.47], [R + 0.05, -0.5], [0.9, -0.5], [0.975, -0.44], [1, -0.3], [1, 0.3], [0.975, 0.44], [0.9, 0.5], [R + 0.05, 0.5], [R, 0.47]], 0x141414);
  if (tyre === 'groove') for (const x of [-0.27, -0.09, 0.09, 0.27]) lathe([[1.002, x - 0.03], [1.002, x + 0.03]], 0x050505);
  if (tyre === 'tread') for (const x of [-0.2, -0.07, 0.07, 0.2]) lathe([[1.003, x - 0.02], [1.003, x + 0.02]], 0x050505);
  const spoke = (a, rc, x, bw, bl, bt, color, sx) => b.add(new THREE.BoxGeometry(bt, bw, bl), color, new THREE.Matrix4().makeRotationX(a).setPosition(sx * x, -Math.sin(a) * rc, Math.cos(a) * rc));
  if (rim === 'cover') {
    both([[R, 0.47], [R - 0.03, 0.5], [0.3, 0.53], [0.12, 0.53], [0.1, 0.57], [0, 0.57]], 0x1d1e21);
    both([[R - 0.1, 0.503], [R - 0.16, 0.506]], 0x3a3c40);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) spoke(k / 3 * PI * 2, 0.36, 0.525, 0.07, 0.3, 0.02, 0x8c9096, sx);
  } else {
    const D = rim === 'wire' ? 0.2 : 0.14, lip = rim === 'wire' ? 0xd0d3d8 : rimCol;
    both([[R, 0.47], [R - 0.04, 0.45], [R - 0.07, D]], lip);
    both([[R - 0.07, D], [0, D]], rim === 'wire' ? 0x2a2b2e : 0x0e0f10);
    const len = R - 0.2, rc = 0.12 + len / 2;
    for (const sx of [-1, 1]) {
      if (rim === 'wire') for (let k = 0; k < W.n; k++) { const a = k / W.n * PI * 2; b.rod([sx * 0.4, -Math.sin(a) * 0.1, Math.cos(a) * 0.1], [sx * 0.3, -Math.sin(a + 0.5) * (R - 0.06), Math.cos(a + 0.5) * (R - 0.06)], 0.012, 0xd0d3d8, 4); b.rod([sx * 0.4, -Math.sin(a) * 0.1, Math.cos(a) * 0.1], [sx * 0.3, -Math.sin(a - 0.5) * (R - 0.06), Math.cos(a - 0.5) * (R - 0.06)], 0.012, 0xd0d3d8, 4); }
      else for (let k = 0; k < W.n; k++) spoke(k / W.n * PI * 2, rc, 0.3, W.n === 4 ? 0.17 : 0.05, len, 0.06, rimCol, sx);
    }
    both([[0.16, D], [0.16, 0.4], [0.1, 0.46], [0, 0.46]], rim === 'wire' ? 0xd0d3d8 : 0x8c9096);
    if (rim === 'wire') for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) spoke(k / 3 * PI * 2, 0.14, 0.44, 0.06, 0.2, 0.03, 0xd0d3d8, sx);
  }
  const g = b.geometry();
  _wheelGeo.set(key, g);
  return g;
}
// the coloured ring on each sidewall that shows which tyres a car is on (same scaling as the wheel)
let _stripeGeo = null;
export function f1StripeGeometry() {
  if (_stripeGeo) return _stripeGeo;
  const b = new Bake();
  for (const sx of [-1, 1]) b.add(new THREE.RingGeometry(0.8, 0.88, 28), 0xffffff, new THREE.Matrix4().makeRotationY(sx * PI / 2).setPosition(sx * 0.506, 0, 0));
  _stripeGeo = b.geometry();
  return _stripeGeo;
}
const WHEEL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.05 });

// ---- the classics: [era, year, paint, changes to the era's shape] ----
const FER = 0xd40000, MARL = 0xe8351e, GOLD = 0xd9b13b, CAMEL = 0xf2c12e, ROTH = 0x1c2f6b;
const marlboro = (airbox) => lv(WHT, { body: (x, y, z) => (z < 0.55 - (y - 0.3) * 1.6 ? MARL : WHT), airbox: MARL, pod: (x, y, z, a) => (z < 0.0 || (a > 0.5 && a < 2.6 && z < 0.3) ? MARL : WHT), fwMain: WHT, fwFlap: WHT, fwEnd: MARL, rwMain: MARL, rwFlap: MARL, rwEnd: MARL, rwBand: WHT, mirror: MARL, wheel: 0x1b1c1f, airboxOn: airbox });
const ferrari00 = (o = {}) => lv(RED, { airbox: (x, y, z, a) => (z > -0.95 && y > 0.7 && !onTop(a, 0.3) ? WHT : RED), fwMain: RED, fwFlap: RED, fwEnd: RED, rwMain: RED, rwFlap: WHT, rwEnd: RED, wheel: 0x2b2b2d, halo: RED, ...o });
export const F1_MODELS = {
  // Rosso Racing
  f2004: { era: 'e00', lv: ferrari00() }, f2002: { era: 'e00', lv: ferrari00() }, f1_2000: { era: 'e00', lv: ferrari00({ rwEnd: WHT, rwBand: RED }), e: { winglets: false } },
  f2007: { era: 'e00', lv: ferrari00({ fwFlap: WHT, rwEnd: RED, rwBand: WHT }), e: { rim: 'cover07', bridge: true } },
  sf23: { era: 'e22', lv: lv(RED, { body: (x, y, z, a) => (lower(a) && z < 1.2 ? BLK : RED), pod: (x, y, z) => (y < 0.31 ? BLK : RED), fwFlap: RED, fwEnd: BLK, rwFlap: RED, rwEnd: RED, rwBand: BLK, halo: BLK, fwMain: BLK }) },
  sf25: { era: 'e22', lv: lv(RED, { airbox: (x, y, z, a) => (z > -1.0 && !onTop(a, 0.3) ? WHT : RED), fwFlap: RED, fwEnd: RED, rwFlap: WHT, rwEnd: RED, halo: RED, fwMain: RED }) },
  sf90: { era: 'e17', lv: lv(0xe0261a, { pod: (x, y, z) => (y < 0.31 ? BLK : 0xe0261a), fwFlap: 0xe0261a, fwEnd: BLK, rwFlap: BLK, rwEnd: BLK, rwBand: 0xe0261a, halo: BLK, fin: BLK }), e: { halo: true } },
  sf70h: { era: 'e17', lv: lv(RED, { fwFlap: WHT, fwEnd: RED, rwFlap: WHT, rwEnd: RED, rwBand: WHT, fin: WHT, airbox: (x, y, z, a) => (z < -1.0 && y > 0.62 ? WHT : RED) }), e: { fin: [-1.65, 1.1, 0.78, 0.42], twing: true } },
  f138: { era: 'e09', lv: lv(RED, { body: (x, y, z, a) => (lower(a) && z < 1.0 ? BLK : RED), pod: (x, y, z) => (y < 0.3 ? BLK : RED), fwFlap: RED, fwEnd: WHT, rwFlap: WHT, rwEnd: WHT, rwBand: RED, fwMain: BLK }) },
  '412t2': { era: 'e95', lv: lv(0xc8102e, { fwMain: BLK, fwFlap: BLK, fwEnd: 0xc8102e, rwMain: BLK, rwFlap: BLK, rwEnd: BLK, rwBand: WHT, wheel: 0x1b1c1f }), e: { rw: { ...ERAS.e95.rw, top: 0.82, ep: [0.85, 0.3, 0.56] } } },
  641: { era: 'e88', lv: lv(0xc8102e, { fwMain: BLK, fwFlap: BLK, fwEnd: BLK, rwMain: BLK, rwFlap: BLK, rwEnd: BLK, wheel: 0x1b1c1f }), airbox: true },
  '126c2': { era: 'e82', lv: lv(0xc8102e, { fwMain: ALU, fwEnd: ALU, rwMain: ALU, rwFlap: BLK, rwEnd: ALU, pod: (x, y, z, a) => (a > 0.6 && a < 2.5 && z < 0.6 && z > -0.9 ? BLK : 0xc8102e), wheel: 0xc9a23a }) },
  '312t': { era: 'e75', lv: lv(0xc8102e, { body: (x, y, z, a) => (y > 0.47 && z < 0.9 && z > -0.5 && onTop(a, 1.0) ? WHT : 0xc8102e), airbox: (x, y, z, a) => (y > 0.92 && z > -0.5 ? (Math.abs(x) < 0.05 ? 0x1f9a4a : WHT) : y > 0.6 ? WHT : 0xc8102e), fwMain: ALU, fwEnd: ALU, rwMain: ALU, rwFlap: ALU, rwEnd: WHT, wheel: 0xc9a23a }) },
  156: { era: 'e61', lv: lv(0xc8102e, { wheel: 0xd0d3d8 }) },
  // Ayrton Senna's cars (and their sisters)
  mp4_4: { era: 'e88', lv: marlboro() }, mp4_5b: { era: 'e88', lv: marlboro(), airbox: true }, mp4_6: { era: 'e88', lv: marlboro(), airbox: true },
  '97t': { era: 'e85', lv: lv(0x111214, { body: (x, y, z, a) => (a < 0.17 || a > 2 * PI - 0.17 || Math.abs(a - PI) < 0.17 ? GOLD : 0x111214), pod: (x, y, z, a) => (a > 0.5 && a < 0.82) || (a > PI - 0.82 && a < PI - 0.5) ? GOLD : 0x111214, fwMain: 0x111214, fwFlap: 0x111214, fwEnd: 0x111214, rwMain: 0x111214, rwFlap: 0x111214, rwEnd: 0x111214, rwBand: GOLD, wheel: 0xc9a23a, numCol: '#e8c14a' }), e: { rwTwin: true } },
  '99t': { era: 'e85', lv: lv(CAMEL, { fwMain: CAMEL, fwFlap: CAMEL, fwEnd: CAMEL, rwMain: CAMEL, rwFlap: CAMEL, rwEnd: CAMEL, rwBand: 0x1c3d82, wheel: 0x1b1c1f, numCol: '#1c3d82' }) },
  tg184: { era: 'e85', lv: lv(WHT, { body: (x, y, z, a) => (lower(a) || (a > 5.6 || a < 0.1) || Math.abs(a - PI) < 0.1 ? 0x1c3d82 : Math.abs(a - 0.25) < 0.12 || Math.abs(a - PI + 0.25) < 0.12 ? 0xd4141e : WHT), pod: (x, y, z, a) => (a > 0.5 && a < 2.6 ? WHT : 0x1c3d82), airbox: (x, y, z, a) => (onTop(a, 0.9) ? WHT : 0x1c3d82), fwMain: WHT, fwFlap: WHT, fwEnd: 0x1c3d82, rwMain: WHT, rwFlap: WHT, rwEnd: WHT, rwBand: 0x1c3d82, wheel: 0xf0f0f0 }), e: { rwTwin: true } },
  fw16: { era: 'e95', lv: lv(WHT, { body: (x, y, z, a) => (a > 0.42 && a < PI - 0.42 ? ROTH : a > 0.3 && a < PI - 0.3 ? GOLD : a > 0.2 && a < PI - 0.2 ? 0xc8102e : WHT), airbox: ROTH, pod: (x, y, z, a) => (a > 0.75 && a < PI - 0.75 ? ROTH : a > 0.55 && a < PI - 0.55 ? GOLD : WHT), fwMain: WHT, fwFlap: WHT, fwEnd: ROTH, rwMain: ROTH, rwFlap: WHT, rwEnd: ROTH, rwBand: GOLD, wheel: 0x1b1c1f }), e: { body: 'mid' } },
  fw14b: { era: 'e95', lv: lv(WHT, { body: (x, y, z, a) => (a > 0.5 && a < PI - 0.5 ? 0x1f3fa8 : z > 0.35 ? CAMEL : WHT), airbox: (x, y, z) => (z > -0.75 ? CAMEL : 0x1f3fa8), pod: (x, y, z, a) => (y < 0.2 ? 0xc8102e : WHT), fwMain: WHT, fwFlap: WHT, fwEnd: 0x1f3fa8, rwMain: 0x1f3fa8, rwFlap: WHT, rwEnd: 0x1f3fa8, rwBand: WHT, wheel: 0x1b1c1f, numCol: '#e8322b', roundel: true }), e: { wheels: W4(0.86, 0.315, 1.46, 0.29, 0.8, 0.33, -1.46, 0.42) } },
  bgp001: { era: 'e09', lv: lv(WHT, { body: (x, y, z, a) => (Math.abs(a - 0.5) < 0.16 || Math.abs(a - PI + 0.5) < 0.16 ? 0xd7f000 : Math.abs(a - 0.25) < 0.09 || Math.abs(a - PI + 0.25) < 0.09 ? BLK : WHT), airbox: (x, y, z, a) => (z < -1.0 && !onTop(a, 0.4) ? 0xd7f000 : WHT), pod: (x, y, z, a) => (Math.abs(a - 0.3) < 0.16 || Math.abs(a - PI + 0.3) < 0.16 ? 0xd7f000 : WHT), fwMain: WHT, fwFlap: WHT, fwEnd: WHT, rwMain: WHT, rwFlap: WHT, rwEnd: WHT, rwBand: 0xd7f000 }), e: { noseY: 0.4 } },
  // Blue Card Cash App RB: the 2024 Junior Bull 01 (white in front, Blue Card blue behind), the 2026 Junior Bull 03, and the game's own
  // special liveries sold only in the Junior Bull Fan Zone (cota-sponsor-zones.js): gold Blue Card, Cash App green, Blue Bull Racing can
  vcarb01: { era: 'e22', lv: lv(WHT, { tip: 0x1634cb, body: (x, y, z, a) => (z < 0.2 && !onTop(a, 0.5) ? 0x1634cb : WHT), airbox: (x, y, z) => (z < -1.1 ? 0x1634cb : WHT), pod: (x, y, z, a) => (onTop(a, 0.5) ? WHT : 0x1634cb), fwFlap: WHT, fwEnd: 0x1634cb, rwFlap: 0x1634cb, rwEnd: 0x1634cb, rwBand: WHT, halo: 0x1634cb, mirror: 0x1634cb }) },
  vcarb03: { era: 'r26', lv: LIVERY_2026['Junior Bull'] },
  vcarbgold: { era: 'r26', lv: lv(0xd4a62a, { tip: 0x1a1f71, body: (x, y, z, a) => (lower(a) ? 0x1a1f71 : 0xd4a62a), airbox: (x, y, z, a) => (onTop(a, 0.35) ? 0x1a1f71 : 0xd4a62a), pod: (x, y, z) => (z < -1.0 ? 0x1a1f71 : 0xd4a62a), fwFlap: 0xd4a62a, fwEnd: 0x1a1f71, rwFlap: 0x1a1f71, rwEnd: 0xd4a62a, rwBand: 0x1a1f71, halo: 0x1a1f71, mirror: 0xd4a62a, fin: 0x1a1f71 }) },
  cashapp: { era: 'r26', lv: lv(0x00d64f, { tip: 0x111214, body: (x, y, z, a) => (lower(a) ? 0x111214 : 0x00d64f), airbox: (x, y, z, a) => (onTop(a, 0.4) ? WHT : 0x111214), pod: (x, y, z) => (z < -0.9 ? 0x111214 : 0x00d64f), fwFlap: 0x00d64f, fwEnd: 0x111214, rwFlap: 0x111214, rwEnd: 0x00d64f, rwBand: WHT, halo: 0x111214, mirror: 0x00d64f }) },
  redbullcan: { era: 'r26', lv: lv(0xc9ced6, { tip: 0xdb0a40, body: (x, y, z) => (Math.floor((z + 3) * 2.2) % 2 ? 0x1e3c8c : 0xc9ced6), airbox: (x, y, z, a) => (onTop(a, 0.4) ? 0xffc906 : 0x1e3c8c), pod: (x, y, z) => (Math.floor((z + 3) * 2.2) % 2 ? 0x1e3c8c : 0xc9ced6), fwFlap: 0xc9ced6, fwEnd: 0xdb0a40, rwFlap: 0xdb0a40, rwEnd: 0x1e3c8c, rwBand: 0xffc906, halo: 0x1e3c8c, mirror: 0xdb0a40 }) },
  // the Blue Pink Racing A526 in the game's own ALPINE PEAKS special livery (designed for the game, not copied from a real car; the
  // Blue Pink Racing Hospitality Suite at TX Speedway shows it, cota-alpinesuite.js, and the Alpines race in it one race weekend in ten):
  // snow white on top, the team's blue rising from below in a jagged line of mountain peaks edged in pink, pink wing flaps,
  // nose tip and halo
  alpinepeaks: { era: 'r26', lv: (() => {
    const SNOW = 0xf6f8fc, BLU = 0x0090ff, PNK = 0xff87bc, NVY = 0x0b1f45;
    const tri = (t) => 1 - 2 * Math.abs(t - Math.floor(t) - 0.5);                      // 0..1..0 every unit
    const ridge = (z, y0) => y0 + 0.17 * tri(z * 0.95 + 0.3);                          // the peaks: one every ~1.05 m
    const paint = (y0) => (x, y, z, a) => (lower(a) && y < y0 + 0.05 ? NVY : y < ridge(z, y0) ? BLU : y < ridge(z, y0) + 0.035 ? PNK : SNOW);
    return lv(SNOW, { tip: PNK, body: paint(0.33), pod: paint(0.2), airbox: (x, y, z, a) => (onTop(a, 0.28) ? BLU : SNOW), fwMain: NVY, fwFlap: PNK, fwEnd: BLU,
      rwMain: NVY, rwFlap: PNK, rwEnd: SNOW, rwBand: BLU, halo: PNK, mirror: BLU, fin: BLU, numCol: '#0b1f45' });
  })() },
  rb19: { era: 'e22', lv: lv(NAVY, { tip: YEL, body: (x, y, z, a) => (z > 1.85 && onTop(a, 0.6) ? YEL : NAVY), airbox: (x, y, z) => (z < -0.75 && z > -1.6 ? 0xdb0a40 : NAVY), pod: (x, y, z, a) => (z < -0.1 && z > -0.9 && a > 0.3 && a < 1.3 ? YEL : NAVY), fwEnd: NAVY, fwFlap: NAVY, rwFlap: 0xdb0a40, rwEnd: NAVY, rwBand: 0xdb0a40, halo: NAVY }) },
  rb9: { era: 'e09', lv: lv(NAVY, { tip: YEL, body: (x, y, z, a) => (z > 1.7 && onTop(a, 0.6) ? YEL : NAVY), airbox: (x, y, z) => (z < -0.75 && z > -1.5 ? 0xdb0a40 : NAVY), pod: (x, y, z, a) => (z < 0.3 && z > -1.0 && a > 0.2 && a < PI - 0.2 ? 0x7a3fb0 : NAVY), fwEnd: NAVY, fwFlap: NAVY, rwFlap: NAVY, rwEnd: 0x7a3fb0, fwMain: NAVY }) },
  w11: { era: 'e17', lv: lv(BLK, { body: (x, y, z, a) => (Math.abs(a - 0.35) < 0.1 || Math.abs(a - PI + 0.35) < 0.1 ? TEAL : BLK), airbox: (x, y, z, a) => (z < -1.1 && !onTop(a, 0.5) ? SILVER : BLK), pod: (x, y, z, a) => (Math.abs(a - 0.5) < 0.12 || Math.abs(a - PI + 0.5) < 0.12 ? TEAL : BLK), fwFlap: BLK, fwEnd: TEAL, rwFlap: BLK, rwEnd: BLK, rwBand: TEAL, halo: BLK, fin: BLK }), e: { halo: true } },
  w05: { era: 'e09', lv: lv(SILVER, { body: (x, y, z, a) => (lower(a) && z < 0.8 ? BLK : SILVER), airbox: (x, y, z, a) => (Math.abs(a - 0.4) < 0.2 || Math.abs(a - PI + 0.4) < 0.2 ? TEAL : SILVER), pod: (x, y, z, a) => (y < 0.3 ? BLK : Math.abs(a - 0.45) < 0.14 || Math.abs(a - PI + 0.45) < 0.14 ? TEAL : SILVER), fwMain: BLK, fwFlap: SILVER, fwEnd: SILVER, rwFlap: SILVER, rwEnd: SILVER, rwBand: TEAL }), e: { noseY: 0.2, fwSpan: 1.65 } },
  mp4_23: { era: 'e00', lv: lv(SILVER, { body: (x, y, z, a) => (z > 1.9 ? MARL : SILVER), airbox: (x, y, z, a) => (y > 0.66 && z < -0.5 ? MARL : SILVER), pod: (x, y, z, a) => (z < -0.9 && a > 0.4 && a < 2.7 ? MARL : SILVER), fwMain: SILVER, fwFlap: SILVER, fwEnd: MARL, rwMain: SILVER, rwFlap: MARL, rwEnd: SILVER, rwBand: MARL, wheel: 0x2b2b2d }), e: { bridge: true, horns: true } },
  mcl38: { era: 'e22', lv: lv(PAPAYA, { body: (x, y, z) => (z < -1.35 ? BLK : PAPAYA), airbox: (x, y, z) => (z < -1.4 ? BLK : PAPAYA), pod: (x, y, z, a) => (y < 0.33 || z < -1.3 ? BLK : PAPAYA), fwFlap: PAPAYA, fwEnd: PAPAYA, rwFlap: PAPAYA, rwEnd: BLK, rwBand: PAPAYA, halo: PAPAYA, mirror: BLK }) },
  r25: { era: 'e00', lv: lv(CAMEL, { body: (x, y, z, a) => (a > 0.35 && a < PI - 0.35 ? 0x6ec6ee : a > 0.2 && a < PI - 0.2 ? 0x1c3d82 : CAMEL), airbox: (x, y, z, a) => (z > -0.9 ? 0x6ec6ee : 0x1c3d82), pod: (x, y, z, a) => (a > 0.6 && a < PI - 0.6 ? 0x6ec6ee : CAMEL), fwMain: WHT, fwFlap: WHT, fwEnd: 0x1c3d82, rwMain: 0x1c3d82, rwFlap: WHT, rwEnd: 0x1c3d82, rwBand: CAMEL, wheel: 0x2b2b2d }) },
  b195: { era: 'e95', lv: lv(0x1f5fd6, { body: (x, y, z, a) => (a > 0.4 && a < PI - 0.4 ? 0x7fd0f0 : lower(a) ? WHT : 0x1f5fd6), airbox: (x, y, z) => (z > -0.8 ? 0x7fd0f0 : 0x1f5fd6), pod: (x, y, z, a) => (a > 0.7 && a < PI - 0.7 ? 0x7fd0f0 : 0x1f5fd6), fwMain: WHT, fwFlap: WHT, fwEnd: 0x1f5fd6, rwMain: 0x1f5fd6, rwFlap: WHT, rwEnd: 0x1f5fd6, rwBand: 0x7fd0f0, wheel: 0x1b1c1f }), e: { body: 'high', rw: { ...ERAS.e95.rw, top: 0.82, ep: [0.85, 0.3, 0.56] } } },
  j191: { era: 'e95', lv: lv(0x1f9a4a, { body: (x, y, z, a) => (z < -1.0 || (lower(a) && z > 1.2) ? 0x1f5fd6 : 0x1f9a4a), airbox: (x, y, z) => (z < -1.0 ? 0x1f5fd6 : 0x1f9a4a), fwMain: 0x1f9a4a, fwFlap: 0x1f9a4a, fwEnd: 0x1f5fd6, rwMain: 0x1f5fd6, rwFlap: 0x1f5fd6, rwEnd: 0x1f5fd6, rwBand: WHT, wheel: 0x1b1c1f }), e: { wheels: W4(0.86, 0.315, 1.45, 0.29, 0.8, 0.33, -1.45, 0.42), body: 'mid' } },
};
F1_MODELS.mp4_4p = F1_MODELS.mp4_4;
// the era's shape with one model's changes
function shapeOf(model) {
  const M = F1_MODELS[model], E = { ...ERAS[M.era], ...(M.e || {}) };
  if (M.airbox) { E.airbox = [[-0.16, 0.13, 0.17, 0.86, 2.3], [-0.6, 0.14, 0.19, 0.8, 2.4], [-1.25, 0.1, 0.15, 0.66, 2.4], [-1.95, 0.05, 0.08, 0.5, 2.2]]; E.hoop = null; }
  if (E.body === 'high' || E.body === 'mid') {            // the raised nose of the mid 90s
    const h = E.body === 'high' ? 0.4 : 0.3;
    E.body = ERAS.e95.body.map((s, i) => (i < 3 ? [s[0], s[1], s[2], [h, h + 0.02, Math.max(0.35, h + 0.01)][i], s[4]] : s));
    E.fw = { ...E.fw, pylon: h - 0.03 };
  }
  if (E.noseY != null) { E.body = modernBody(2.5, E.noseY, -2.0, 0.92); E.fw = { ...E.fw, pylon: E.noseY > 0.3 ? E.noseY - 0.04 : null, gap: E.noseY > 0.3 ? 0.25 : 0.1 }; }
  if (E.fwSpan) E.fw = { ...E.fw, span: E.fwSpan };
  return E;
}

// ---- building one ----
function carGeometry(E, Lv, helmet, fixed, band, lod = false) {
  const b = new Bake(), Q = lod ? 0.45 : 1, sg = (n) => Math.max(6, Math.round(n * Q));
  const c = (part, x = 0, y = 0, z = 0, a = PI / 2) => { const f = Lv[part]; return typeof f === 'function' ? f(x, y, z, a) : f; };
  const pf = (part) => (x, y, z, a) => c(part, x, y, z, a);
  const FWH = E.wheels[1], RWH = E.wheels[3], zf = FWH[2], zr = RWH[2], zN = E.body[0][0], zT = E.body[E.body.length - 1][0];
  // floor, plank, diffuser, the boards behind the front wheels
  for (const [w, h, d, x, y, z, col] of E.floor || []) b.box(w, h, d, col ?? CARB, x, y, z);
  if (E.diffuser) { const [w, y, z, n] = E.diffuser; b.box(w, 0.03, 0.6, CARB, 0, y, z, -0.38); for (let k = 0; k < n; k++) b.box(0.015, 0.2, 0.56, CARB, -w / 2 + w * k / (n - 1), y - 0.04, z, -0.38); }
  if (!lod) for (const [x, z, len] of E.boards || []) for (const s of [-1, 1]) b.box(0.016, 0.2 + len * 0.2, len, CARB, s * x, 0.17 + len * 0.1, z, 0, s * 0.3, 0);
  // nose, tub and tail: one smooth body
  const tipLen = E.tipLen ?? 0.22;
  b.add(loft(E.body, (x, y, z, a) => (Lv.tip != null && z > zN - tipLen ? Lv.tip : c('body', x, y, z, a)), { seg: sg(20), capFront: Lv.tip ?? c('body', 0, E.body[0][3], zN), capBack: CARB }));
  if (E.nostrils) for (const s of [-1, 1]) { const o = new THREE.CircleGeometry(1, 12); b.add(o, DARK, new THREE.Matrix4().makeScale(0.062, 0.05, 1).setPosition(s * 0.078, E.body[0][3], zN + 0.004)); }
  // the cockpit opening, the driver's helmet, the wheel
  const K = E.cockpit, [hy, hz] = E.head;
  b.add(loft([[K[0], K[2] * 0.85, 0.012, K[3] - 0.012, 2.6], [(K[0] + K[1]) / 2, K[2], 0.012, K[3], 2.8], [K[1], K[2] * 0.95, 0.012, K[3] + 0.012, 2.6]], () => DARK, { seg: sg(14), capFront: DARK, capBack: DARK }));
  { const m = new THREE.Matrix4().makeTranslation(0, hy + 0.015, hz); for (const p of helmetParts({ r: 0.15, color: helmet, detail: 'xlo', pivot: false, vent: false, brow: lod ? null : 0xf2f2f2 })) b.add(p.geo, p.color, m); }   // (gfx/helmet.js)
  b.box(0.3, 0.02, 0.14, DARK, 0, K[3] - 0.02, K[0] - 0.1, -0.5);
  if (E.padding) { b.box(0.42, 0.11, 0.3, 0x1c1d20, 0, 0.79, -0.33); for (const s of [-1, 1]) b.box(0.07, 0.09, 0.5, 0x1c1d20, s * 0.2, 0.775, -0.02); }
  else { b.box(0.2, 0.2, 0.1, 0x1c1d20, 0, hy - 0.06, hz - 0.2); b.box(0.36, 0.1, 0.22, 0x202226, 0, hy - 0.22, hz - 0.02); }   // headrest, shoulders
  if (E.screen) for (let i = -4; i <= 4; i++) { const a = i / 4 * 1.25, r = K[2] + 0.02; b.box(0.085, 0.15, 0.008, 0x9db3c2, Math.sin(a) * r, K[3] + 0.07, K[0] - 0.1 + Math.cos(a) * 0.2, -0.5, a, 0); }
  if (E.hoop) { const [y, z, w] = E.hoop, y0 = K[3] - 0.02; b.rod([-w, y0, z], [-w * 0.6, y, z], 0.02, ALU, 6); b.rod([-w * 0.6, y, z], [w * 0.6, y, z], 0.02, ALU, 6); b.rod([w * 0.6, y, z], [w, y0, z], 0.02, ALU, 6); for (const s of [-1, 1]) b.rod([s * w * 0.6, y, z], [s * w * 0.5, y0 - 0.05, z - 0.5], 0.015, ALU, 5); }
  // airbox or low engine cover, the fin, the camera
  if (E.airbox) b.add(loft(E.airbox, pf('airbox'), { seg: sg(14), capFront: DARK }));
  else if (E.cover) b.add(loft(E.cover, pf('airbox'), { seg: sg(14), capFront: 0x1c1d20, capBack: CARB }));
  if (E.fin) { const [z, len, y, h] = E.fin; b.box(0.018, h, len, c('fin'), 0, y, z, -0.16); }
  if (E.cam) { b.box(0.05, 0.06, 0.18, c('cam'), 0, E.cam[0], E.cam[1]); b.box(0.2, 0.012, 0.05, c('cam'), 0, E.cam[0] + 0.03, E.cam[1]); }
  if (E.horns) for (const s of [-1, 1]) b.box(0.3, 0.012, 0.1, c('airbox', 0, 0.9, -0.4), s * 0.24, 0.93, -0.4, 0, 0, s * 0.5);
  if (E.twing) { b.box(0.5, 0.012, 0.07, CARB, 0, 0.84, -1.98); b.box(0.5, 0.012, 0.07, CARB, 0, 0.78, -1.98); for (const s of [-1, 1]) b.box(0.012, 0.09, 0.08, CARB, s * 0.25, 0.81, -1.98); b.rod([0, 0.55, -1.9], [0, 0.78, -1.98], 0.012, CARB, 4); }
  // side pods, mirrors
  if (E.pods) for (const s of [-1, 1]) b.add(loft(E.pods.map((st) => [st[0], st[1], st[2], st[3], st[4], s * st[5]]), pf('pod'), { seg: sg(16), capFront: DARK, capBack: CARB }));
  if (E.winglets) for (const s of [-1, 1]) { b.box(0.07, 0.2, 0.2, c('pod', s * 0.6, 0.6, -0.5, 1.2), s * 0.62, 0.62, -0.55); b.box(0.26, 0.012, 0.16, c('pod', s * 0.6, 0.6, -0.9, 1.2), s * 0.66, 0.56, -0.95, 0.15); b.box(0.012, 0.12, 0.18, c('pod', s * 0.6, 0.6, -0.9, 1.2), s * 0.79, 0.6, -0.95); }
  if (E.mirror) { const [x, y, z] = E.mirror; for (const s of [-1, 1]) { b.box(0.15, 0.06, 0.05, c('mirror'), s * x, y, z); b.rod([s * (x - 0.2), y - 0.07, z], [s * (x - 0.05), y, z], 0.012, CARB); } }
  // suspension: two wishbones and a pushrod at each corner, the driveshafts, the brake ducts
  const SUS = E.susp || [[0.2, 0.46, 0.25], [0.14, 0.46, 0.25]], SC = E.rim === 'wire' || E.engine ? ALU : CARB;
  if (!lod) for (const s of [-1, 1]) for (const [k, WH, za] of [[0, FWH, zf], [1, RWH, zr]]) {
    const [bx, yU, yL] = SUS[k], hub = WH[0] - WH[3] / 2 - 0.03, r = WH[1], sp = k ? 0.3 : 0.28;
    for (const dz of [sp, -sp]) { b.rod([s * bx, yU, za + dz], [s * hub, r + 0.11, za], 0.016, SC); b.rod([s * bx * 0.9, yL, za + dz], [s * hub, r - 0.11, za], 0.016, SC); }
    b.rod([s * bx, yU + 0.03, za], [s * hub, r - 0.09, za], 0.016, SC);
    if (k) b.rod([s * 0.12, r, za], [s * hub, r, za], 0.028, 0x2a2b2e);
    if (E.ducts) b.box(0.09, r, k ? 0.34 : 0.4, CARB, s * (hub - 0.03), r, za);
  }
  // front wing
  b.mark('fw');
  if (E.fw) {
    const F = E.fw, gap = F.gap ?? 0.1, half = F.span / 2;
    if (F.blade) {                                             // one broad plane across the nose, small end plates
      b.box(F.span, 0.03, F.chord, c('fwMain'), 0, F.y, F.z, -0.08); for (const s of [-1, 1]) b.box(0.015, F.ep[0], F.ep[1], c('fwEnd'), s * half, F.y + 0.02, F.z);
    } else {
      b.box(F.span, 0.022, F.chord * 0.9, c('fwMain'), 0, F.y, F.z + 0.04);
      if (F.spoon) b.box(0.5, 0.022, F.chord * 0.9, c('fwMain'), 0, F.y - 0.035, F.z + 0.04);
      const fw = half - gap - 0.02;
      for (const s of [-1, 1]) {
        for (let k = 0; k < F.flaps; k++) b.box(fw, 0.018, F.chord * 0.4, c('fwFlap'), s * (gap + fw / 2), F.y + 0.045 + k * 0.05, F.z - F.chord * 0.2 - k * 0.11 - (F.sweep || 0) * 0.5, -0.3 - k * 0.14, s * -(F.sweep || 0), -s * 0.03);
        b.box(0.02, F.ep[0], F.ep[1], c('fwEnd'), s * half, F.y + F.ep[0] / 2 - 0.03, F.z - 0.02 - (F.sweep || 0) * 0.6);
        if (F.foot) b.box(0.1, 0.018, F.ep[1] * 0.7, c('fwEnd'), s * (half + 0.03), F.y - 0.02, F.z - 0.02);
        if (F.cascade) { b.box(0.3, 0.014, 0.16, c('fwFlap'), s * (half - 0.2), F.y + 0.27, F.z - 0.3, -0.3); b.box(0.014, 0.16, 0.16, c('fwEnd'), s * (half - 0.35), F.y + 0.2, F.z - 0.3); }
        if (F.pylon) b.box(0.016, F.pylon - F.y + 0.03, 0.26, CARB, s * 0.085, (F.pylon + F.y) / 2, F.z + 0.04);
        else b.box(0.022, 0.1, 0.3, CARB, s * 0.1, F.y + 0.07, F.z + 0.12);
      }
    }
  }
  b.mark('fw', true);
  if (E.bridge) { b.box(1.3, 0.014, 0.14, c('fwFlap'), 0, 0.5, zN - 0.5); for (const s of [-1, 1]) b.box(0.014, 0.28, 0.14, c('fwFlap'), s * 0.65, 0.37, zN - 0.48, 0.2); }
  if (E.arches) for (const s of [-1, 1]) b.box(0.03, 0.02, 0.5, CARB, s * (FWH[0] - FWH[3] / 2 - 0.02), FWH[1] * 2 + 0.03, zf - 0.05, 0.25);
  // rear wing
  b.mark('rw');
  if (E.rw) {
    const Rw = E.rw, half = Rw.span / 2;
    for (let k = 0; k < Rw.n; k++) { const t = Rw.n > 1 ? k / (Rw.n - 1) : 0; b.box(Rw.span, k ? 0.026 : 0.035, Rw.chord * (k ? 0.36 : 0.62), k === Rw.n - 1 && Rw.n > 1 ? c('rwFlap') : c('rwMain'), 0, Rw.top - 0.11 * (1 - t) - (Rw.n > 1 ? 0 : 0.0), Rw.z + 0.1 - 0.22 * t, 0.2 + 0.42 * t); }
    for (const s of [-1, 1]) {
      b.box(0.022, Rw.ep[0] - Rw.ep[1], Rw.ep[2], c('rwEnd'), s * (half + 0.005), (Rw.ep[0] + Rw.ep[1]) / 2, Rw.z, Rw.lean || 0);
      if (Lv.rwBand != null) b.box(0.026, 0.09, Rw.ep[2] * 0.9, Lv.rwBand, s * (half + 0.005), Rw.ep[1] + 0.1, Rw.z, Rw.lean || 0);
    }
    if (Rw.beam) b.box(Rw.span * 0.92, 0.025, 0.2, CARB, 0, Rw.beam, Rw.z + 0.06, 0.3);
    if (Rw.low) b.box(Rw.span, 0.03, 0.3, c('rwMain'), 0, Rw.low, Rw.z + 0.04, 0.25);
    const yB = E.body[E.body.length - 1][3] + 0.05;
    if (Rw.post === 1) b.rod([0, yB, Rw.z + 0.3], [0, Rw.top - 0.13, Rw.z + 0.08], 0.03, CARB); else if (Rw.post === 2) for (const s of [-1, 1]) b.rod([s * 0.07, yB, Rw.z + 0.32], [s * 0.07, Rw.top - 0.1, Rw.z + 0.12], 0.02, CARB);
    if (E.rwTwin) { b.box(Rw.span, 0.03, 0.26, c('rwMain'), 0, Rw.top - 0.08, Rw.z + 0.62, 0.3); for (const s of [-1, 1]) b.box(0.02, 0.26, 0.34, c('rwEnd'), s * half, Rw.top - 0.14, Rw.z + 0.62); }
    if (E.rain) b.box(0.09, 0.1, 0.03, 0xd11a1a, 0, 0.33, zT - 0.12);
  }
  b.mark('rw', true);
  // the engine out in the open on the old cars
  if (E.engine === 'v6') {
    for (const s of [-1, 1]) { b.rod([s * 0.2, 0.42, -0.9], [s * 0.26, 0.5, -1.45], 0.035, 0x8a8f96, 8); b.rod([s * 0.26, 0.5, -1.45], [s * 0.2, 0.56, -2.02], 0.04, 0x8a8f96, 8); b.rod([s * 0.2, 0.56, -1.98], [s * 0.2, 0.563, -2.03], 0.03, DARK, 8); }
    b.box(0.34, 0.03, 0.5, 0x2a2b2e, 0, 0.775, -0.85, -0.08);                     // the mesh over the carburettors
    b.box(0.22, 0.2, 0.3, 0x55585d, 0, 0.36, -1.5);                               // gearbox
  }
  if (E.engine === 'flat12') {
    b.box(0.6, 0.22, 0.5, 0x55585d, 0, 0.36, -1.55); b.box(0.24, 0.22, 0.42, 0x6a6d72, 0, 0.36, -1.95);
    for (const s of [-1, 1]) for (const dx of [0.12, 0.24]) { b.rod([s * dx, 0.3, -1.5], [s * dx, 0.34, -2.2], 0.03, 0xd8d8d0, 8); }
    b.box(0.5, 0.05, 0.1, ALU, 0, 0.52, -1.9);
  }
  // the halo: a hoop round the cockpit on a central pillar
  if (E.halo) { const R = 0.33, cy = 0.9, cz = 0.02, P = [], hc = c('halo'); for (let i = 0; i <= 12; i++) { const a = (-0.62 + 1.24 * i / 12) * PI; P.push([Math.sin(a) * R * 0.95, cy - 0.05 * (1 - Math.cos(a)) / 2, cz + Math.cos(a) * R * 1.15]); }
    for (let i = 0; i < 12; i += lod ? 2 : 1) b.rod(P[i], P[lod ? Math.min(12, i + 2) : i + 1], 0.03, hc, lod ? 5 : 8);
    b.rod(P[6], [0, 0.71, 0.66], 0.028, hc, 8); b.rod(P[0], [-0.3, 0.76, -0.34], 0.03, hc, 8); b.rod(P[12], [0.3, 0.76, -0.34], 0.03, hc, 8); }
  if (E.padding) b.rod([0, 0.68, 1.0], [0, 0.86, 1.0], 0.006, CARB, 4);                                 // an aerial on the nose
  // wheels in the same mesh (a model that never moves)
  if (fixed) {
    const wg = f1WheelGeometry(E.rim === 'cover07' ? 'cover' : E.rim, E.tyre, Lv.wheel, true), sgS = E.band && band != null ? f1StripeGeometry() : null;
    for (const [x, r, z, w] of E.wheels) { const m = new THREE.Matrix4().makeScale(w, r, r).setPosition(x, r, z); b.add(wg.clone(), 0, m); if (sgS) { const s2 = sgS.clone(); s2.deleteAttribute('color'); b.add(s2, band, m); } }
  }
  return b.geometry();
}

// the race number, drawn once per number and colours: the left half is for the nose, the right half (with the driver's
// three letters under the number) for the sides, each in the colour that shows on the paint under it
const _numTex = new Map();
function numberTexture(n, fgNose, fgSide, code, roundel) {
  const key = [n, fgNose, fgSide, code, roundel].join('|');
  if (_numTex.has(key)) return _numTex.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x0, fg, cd] of [[0, fgNose, null], [128, fgSide, code]]) {
    if (roundel) { g.fillStyle = '#f4f4f0'; g.beginPath(); g.arc(x0 + 64, 50, 48, 0, PI * 2); g.fill(); }
    g.font = (roundel ? '900 ' : 'italic 900 ') + (String(n).length > 1 ? 74 : 84) + 'px "Arial Black", "Segoe UI", Verdana, sans-serif';
    if (!roundel) { g.lineWidth = 6; g.strokeStyle = fg === '#111111' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.55)'; g.strokeText(String(n), x0 + 61, 52); }
    g.fillStyle = roundel ? '#15171a' : fg; g.fillText(String(n), x0 + 61, 52);
    if (cd) { g.font = '900 30px "Arial Black", "Segoe UI", Verdana, sans-serif'; g.lineWidth = 4; g.strokeStyle = fg === '#111111' ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.55)'; g.strokeText(cd, x0 + 64, 112); g.fillStyle = fg; g.fillText(cd, x0 + 64, 112); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  _numTex.set(key, t);
  return t;
}
// the three number panels of a car as one mesh: on the nose and on each side
function numberMesh(E, tex) {
  const N = E.num, pos = [], uv = [], idx = [];
  const quad = (cx, cy, cz, ux, uy, uz, vx, vy, vz, w, h, u0, v0) => {
    const i = pos.length / 3;
    for (const [a, bq] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(cx + ux * a * w / 2 + vx * bq * h / 2, cy + uy * a * w / 2 + vy * bq * h / 2, cz + uz * a * w / 2 + vz * bq * h / 2); uv.push(u0 + (a + 1) / 4, bq < 0 ? v0 : 1); }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const [ny, nz, tilt, ns] = N.nose, ct = Math.cos(tilt), st = Math.sin(tilt);
  quad(0, ny, nz, 1, 0, 0, 0, st, -ct, ns, ns * 0.75, 0, 0.25);                      // lying on the nose, its top toward the driver
  const [sx, sy, sz, ss] = N.side;
  quad(sx + 0.012, sy, sz, 0, 0, -1, 0, 1, 0, ss, ss, 0.5, 0); quad(-sx - 0.012, sy, sz, 0, 0, 1, 0, 1, 0, ss, ss, 0.5, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}

const _bodyCache = new Map();
export function buildF1Car({ base = 0xc8102e, accent = 0xf4f4f4, style = 0, number = null, wheels = false, helmet = null, model = null, team = null, code = null, era = null, lod = false } = {}) {
  const group = new THREE.Group();
  let E, Lv, key;
  if (era && ERAS[era]) { E = ERAS[era]; Lv = styleLivery(style, base, accent); key = ['e', era, base, accent, style].join('|'); }      // (the junior cars: era 'f2', 'f3' or 'f4')
  else if (model && F1_MODELS[model]) { E = shapeOf(model); Lv = F1_MODELS[model].lv; key = 'm:' + model; }
  else {
    team = team ?? TEAM_OF.get(base + '|' + accent);
    E = ERAS.r26; Lv = (team && LIVERY_2026[team]) || styleLivery(style, base, accent); key = team && LIVERY_2026[team] ? 't:' + team : [base, accent, style].join('|');
    const d = team && LIVERY_2026[team] && number != null ? DRIVER_2026[number] : null;
    if (d) { code = code ?? d[0]; helmet = d[1]; Lv = { ...Lv, cam: d[2] ? 0xf2d21a : 0x111214 }; key += d[2]; }
  }
  helmet = helmet ?? accent;
  const fixed = wheels === 'fixed', band = fixed ? 0xe8322b : null;
  key += '|' + helmet + (fixed ? 'F' : '') + (lod ? 'L' : '');
  if (!_bodyCache.has(key)) _bodyCache.set(key, carGeometry(E, Lv, helmet, fixed, band, lod));
  const body = new THREE.Mesh(_bodyCache.get(key), F1_PAINT);
  body.castShadow = true;
  group.add(body);
  group.userData.era = E; group.userData.wheelSpots = E.wheels;
  if (number != null && typeof document !== 'undefined') {
    const [ny, nz] = E.num.nose, at = typeof Lv.body === 'function' ? Lv.body(0, ny, nz, PI / 2) : Lv.body;
    const ink = (hex) => (lumOf(hex) > 0.45 ? '#111111' : '#ffffff');
    const fgN = Lv.numCol ?? ink(Lv.tip != null && nz > E.body[0][0] - 0.22 ? Lv.tip : at);
    const sidePart = E.num.sidePart ?? 'rwEnd', sAt = typeof Lv[sidePart] === 'function' ? Lv[sidePart](E.num.side[0], E.num.side[1], E.num.side[2], 0.3) : Lv[sidePart];
    group.add(numberMesh(E, numberTexture(number, fgN, Lv.numCol ?? ink(sAt), code, E.num.roundel || Lv.roundel)));
  }
  if (wheels && !fixed) {
    group.userData.wheels = [];
    const sm = E.band ? new THREE.MeshBasicMaterial({ color: typeof wheels === 'number' ? wheels : 0xe8322b, side: THREE.DoubleSide }) : null;
    const wg = f1WheelGeometry(E.rim === 'cover07' ? 'cover' : E.rim, E.tyre, Lv.wheel);
    for (const [x, r, z, w] of E.wheels) { const m = new THREE.Mesh(wg, WHEEL_MAT); m.scale.set(w, r, r); m.position.set(x, r, z); m.castShadow = true; if (sm) m.add(new THREE.Mesh(f1StripeGeometry(), sm)); group.add(m); group.userData.wheels.push(m); }
  }
  return group;
}

// a car that has lost its front wing and / or rear wing in a tap or a crash (cotarace.js c.lost): those parts are folded
// away on the car's own copy of its body (the shared body is untouched); lost = null puts the car back as it was
export function breakF1Car(group, lost) {
  const body = group.children.find((m) => m.isMesh && m.geometry && m.geometry.userData.parts);
  if (!body) return;
  const key = lost ? (lost.fw ? 'f' : '') + (lost.rw ? 'r' : '') : '';
  if ((group.userData.broken || '') === key) return;
  group.userData.broken = key;
  if (!group.userData.wholeGeo) group.userData.wholeGeo = body.geometry;
  const whole = group.userData.wholeGeo;
  if (!key) { if (body.geometry !== whole) { body.geometry.dispose(); body.geometry = whole; } return; }
  const g = body.geometry === whole ? whole.clone() : body.geometry;
  g.userData.parts = whole.userData.parts;
  const P = g.attributes.position, W = whole.attributes.position.array;
  P.array.set(W);
  for (const [name, on] of [['fw', lost.fw], ['rw', lost.rw]]) {
    const r = whole.userData.parts[name]; if (!on || !r) continue;
    for (let v = r[0]; v < r[1]; v++) { P.array[v * 3] = 0; P.array[v * 3 + 1] = 0.3; P.array[v * 3 + 2] = 0; }   // (folded to a point inside the car)
  }
  P.needsUpdate = true; body.geometry = g;
}
