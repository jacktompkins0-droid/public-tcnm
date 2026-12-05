// gfx/subwaycar.js — a New York subway car, after the R142 that runs on the numbered lines: a plain stainless
// steel body, three pairs of sliding doors a side, wide windows in black surrounds, a flat front with a black
// mask, two windscreens and the storm door between them, the line's bullet lit in the corner, benches along
// the walls inside, poles by the doors.
// Sizes follow the game's other cars (they are built a little under life size to suit its narrow track):
// 12.6 m body, 2.5 m wide, floor 1.15 m and roof 3.52 m above the rail; doors 1.2 m wide.
//   buildSubwayCar142({ cab, stripe })   cab: the leading car (driver's cab at +z). stripe: the line's colour.
// The body shapes are made once and shared by every car; the pictures (sides, front) once per colour.
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts } from './trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './materials.js';
import { mergeParts } from '../util.js';
import { addPaintedSides, sweepGeo } from '../coachkit.js';

const HW = 1.25, Z = 6.3, FLOOR = 1.15, SILL = 0.95, EAVE = 3.05, TOP = 3.52;
const DOORS = [-4.1, 0, 4.1], DW = 0.6;
const BAYS = [[-3.35, -0.85], [0.85, 3.35]];
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 8) => new THREE.CylinderGeometry(r, r, h, seg);
const BULLET = { 0xee352e: '1', 0xff6319: 'D', 0x00933c: '4', 0xb933ad: '7', 0x0039a6: 'A', 0xfccc0a: 'N' };
const css = (c) => '#' + c.toString(16).padStart(6, '0');
const ROOF_PROFILE = [[HW, EAVE], [1.2, 3.24], [1.04, 3.4], [0.7, 3.49], [0, TOP]];

function steel(g, x, y, w, h) {
  g.fillStyle = '#b3b8be'; g.fillRect(x, y, w, h);
  for (let i = 0; i < h; i += 2) { g.fillStyle = `rgba(${i % 6 ? 255 : 60},${i % 6 ? 255 : 60},${i % 6 ? 255 : 70},0.035)`; g.fillRect(x, y + i, w, 1); }
}
function sides(stripe, cab) {
  return {
    key: 'r142-' + stripe + (cab ? 'c' : 'm'), z0: -Z, z1: Z, y0: SILL, y1: EAVE, px: 2048, lining: '#dfe2e4',
    paint(g, api) {
      const { rect, W, H, M } = api;
      steel(g, 0, 0, W, H);
      g.fillStyle = '#8b9096'; g.fillRect(...rect(-Z, Z, SILL, FLOOR - 0.03));                   // side sill
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(...rect(-Z, Z, 1.86, 1.875));                 // belt rail
      g.fillStyle = css(stripe); g.fillRect(...rect(-Z, Z, 2.93, 3.0));                          // the line's colour under the roof
      g.fillStyle = '#6f747a'; g.fillRect(...rect(-Z, Z, 3.0, EAVE));
      for (const [a, b] of BAYS) {                                                               // window bands in black surrounds
        g.fillStyle = '#15171a'; g.fillRect(...rect(a - 0.07, b + 0.07, 1.9, 2.86));
        const m = (a + b) / 2;
        api.window(a, m - 0.04, 1.97, 2.79, 0.07); api.window(m + 0.04, b, 1.97, 2.79, 0.07);
      }
      for (const e of [-1, 1]) {                                                                 // end bays: a window, or the cab door and its window
        if (cab && e > 0) {
          g.strokeStyle = '#34373c'; g.lineWidth = 2; g.strokeRect(...rect(4.95, 5.62, FLOOR, 2.95));
          g.fillStyle = '#15171a'; g.fillRect(...rect(5.02, 5.55, 1.98, 2.82)); api.window(5.07, 5.5, 2.03, 2.77, 0.05);
          g.fillStyle = '#15171a'; g.fillRect(...rect(5.72, 6.2, 1.98, 2.82));
        } else {
          g.fillStyle = '#15171a'; g.fillRect(...rect(e * 4.93, e * 5.82, 1.9, 2.86)); api.window(Math.min(e * 5.0, e * 5.75), Math.max(e * 5.0, e * 5.75), 1.97, 2.79, 0.07);
        }
      }
      for (const z of DOORS) {                                                                   // doors: two leaves, a window in each
        g.fillStyle = '#c0c5ca'; g.fillRect(...rect(z - DW, z + DW, FLOOR, 2.92));
        g.strokeStyle = '#2f3236'; g.lineWidth = 2.5; g.strokeRect(...rect(z - DW, z + DW, FLOOR, 2.92));
        g.fillStyle = '#1b1d20'; g.fillRect(...rect(z - 0.012, z + 0.012, FLOOR, 2.92));
        g.fillStyle = '#d7b02a'; g.fillRect(...rect(z - DW, z + DW, FLOOR, FLOOR + 0.04));        // yellow threshold
        for (const s of [-1, 1]) { const a = z + s * 0.09, b = z + s * (DW - 0.1); api.window(Math.min(a, b), Math.max(a, b), 2.0, 2.78, 0.06); }
      }
      // number, the blue M, a flag
      g.fillStyle = '#1c1e22'; g.font = `bold ${Math.round(0.2 * M)}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const [nx, ny] = rect(-5.6, -5.0, 1.42, 1.66); g.fillText('7' + (211 + (stripe % 577)), nx + 0.3 * M, ny + 0.12 * M);
      const [mx, my, mw] = rect(-2.3, -1.9, 1.35, 1.75); g.fillStyle = '#0039a6'; g.beginPath(); g.arc(mx + mw / 2, my + mw / 2, mw / 2, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = `bold ${Math.round(0.24 * M)}px Helvetica, Arial, sans-serif`; g.fillText('M', mx + mw / 2, my + mw / 2 + 1);
      const [fx, fy, fw, fh] = rect(1.9, 2.3, 1.42, 1.66); g.fillStyle = '#b22234'; g.fillRect(fx, fy, fw, fh); g.fillStyle = '#fff'; for (let i = 1; i < 6; i += 2) g.fillRect(fx, fy + fh * i / 7, fw, fh / 7); g.fillStyle = '#3c3b6e'; g.fillRect(fx, fy, fw * 0.42, fh * 0.55);
    },
  };
}

const endMats = new Map();
function endMaterial(stripe, cab) {
  const key = cab ? 'c' + stripe : 'm';
  if (endMats.has(key)) return endMats.get(key);
  const W = 512, H = 524, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), X = (x) => (x + HW) / (2 * HW) * W, Y = (y) => H - (y - SILL) / (TOP - SILL) * H, M = W / (2 * HW);
  const R = (x0, x1, y0, y1) => [X(x0), Y(y1), X(x1) - X(x0), Y(y0) - Y(y1)];
  steel(g, 0, 0, W, H);
  if (cab) {
    g.fillStyle = '#121316'; g.fillRect(...R(-HW, HW, 1.82, TOP));                              // the black mask
    g.fillStyle = '#243240'; for (const s of [-1, 1]) g.fillRect(...R(Math.min(s * 0.42, s * 1.1), Math.max(s * 0.42, s * 1.1), 2.05, 2.9));   // windscreens
    g.strokeStyle = '#3b3e44'; g.lineWidth = 3; g.strokeRect(...R(-0.36, 0.36, FLOOR, 3.0));    // storm door
    g.fillStyle = '#243240'; g.fillRect(...R(-0.26, 0.26, 2.05, 2.9));
    g.fillStyle = '#0a0a0b'; g.fillRect(...R(-0.62, 0.3, 3.04, 3.3));                           // destination sign
    g.fillStyle = '#ffb000'; g.font = `bold ${Math.round(0.17 * M)}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TIMES SQ', X(-0.16), Y(3.17));
    g.fillStyle = css(stripe); g.beginPath(); g.arc(X(0.72), Y(3.16), 0.15 * M, 0, 7); g.fill();  // the bullet
    g.fillStyle = '#fff'; g.font = `bold ${Math.round(0.22 * M)}px Helvetica, Arial, sans-serif`; g.fillText(BULLET[stripe] || 'S', X(0.72), Y(3.15));
    for (const s of [-1, 1]) {                                                                  // headlights and red markers
      g.fillStyle = '#2a2c30'; g.fillRect(...R(Math.min(s * 0.55, s * 1.08), Math.max(s * 0.55, s * 1.08), 1.3, 1.58));
      g.fillStyle = '#fff7da'; g.beginPath(); g.arc(X(s * 0.95), Y(1.44), 0.085 * M, 0, 7); g.fill();
      g.fillStyle = '#d0201c'; g.beginPath(); g.arc(X(s * 0.7), Y(1.44), 0.07 * M, 0, 7); g.fill();
    }
  } else {
    g.strokeStyle = '#3b3e44'; g.lineWidth = 3; g.strokeRect(...R(-0.4, 0.4, FLOOR, 3.0));      // the door between cars
    g.fillStyle = '#1c2630'; g.fillRect(...R(-0.27, 0.27, 2.0, 2.85));
    g.fillStyle = '#15171a'; for (const s of [-1, 1]) g.fillRect(...R(Math.min(s * 0.55, s * 1.05), Math.max(s * 0.55, s * 1.05), 2.0, 2.8));
  }
  g.fillStyle = '#5c6066'; for (const y of [0.98, 1.04, 1.1]) g.fillRect(...R(-HW, HW, y, y + 0.03));   // anti-climber ribs
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  endMats.set(key, m);
  return m;
}
let END_GEO = null;
function endGeo() {
  if (END_GEO) return END_GEO;
  const sh = new THREE.Shape();
  const pts = [[-HW, SILL], [HW, SILL], ...ROOF_PROFILE, ...ROOF_PROFILE.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  END_GEO = new THREE.ShapeGeometry(sh);
  const p = END_GEO.attributes.position, uv = END_GEO.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + HW) / (2 * HW), (p.getY(i) - SILL) / (TOP - SILL));
  return END_GEO;
}

const shapes = new Map();
function carShapes(cab) {
  if (shapes.has(cab)) return shapes.get(cab);
  const inside = new THREE.Vector3(0, 2.2, 0);
  const parts = [
    { geo: B(2.5, 0.2, Z * 2), color: 0x34373c, y: 1.03 },                                       // floor and frame
    { geo: sweepGeo([...ROOF_PROFILE, ...ROOF_PROFILE.slice(0, -1).reverse().map(([x, y]) => [-x, y])], -Z, Z, inside), color: 0x9da3a9 },
  ];
  for (const z of [-2.7, 2.7]) {                                                                 // the air-conditioning units in the roof
    parts.push({ geo: B(1.5, 0.1, 2.9), color: 0x7f858b, y: TOP + 0.03, z });
    for (let k = -3; k <= 3; k++) parts.push({ geo: B(1.3, 0.03, 0.12), color: 0x4a4e53, y: TOP + 0.09, z: z + k * 0.36 });
  }
  underbodyParts(parts, { y: 0.56, z0: -2.5, z1: 2.5, w: 2.2 });
  for (const e of [-1, 1]) {
    couplerParts(parts, e * Z, e, { y: 0.82 });
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.14, 0.1, 1.0), color: 0x7a5a3a, x: s * 1.2, y: 0.3, z: e * 4.3 });    // third-rail shoe beam
      parts.push({ geo: B(0.2, 0.05, 0.3), color: 0x2a2c30, x: s * 1.32, y: 0.2, z: e * 4.3 });   // the shoe
      parts.push({ geo: C(0.02, 1.3, 6), color: 0xc9cdd2, x: s * 0.5, y: 2.1, z: e * (Z + 0.03) });   // grab irons by the end door
    }
    parts.push({ geo: B(2.3, 0.12, 0.16), color: 0x4c5056, y: SILL + 0.06, z: e * (Z + 0.06) }); // anti-climber
  }
  // ---- inside ----
  const inner = [
    { geo: B(2.36, 0.05, Z * 2 - 0.2), color: 0x4b4e54, y: FLOOR + 0.02 },
    { geo: B(2.2, 0.05, Z * 2 - 0.2), color: 0xe9e8e2, y: 3.02 },
  ];
  const seats = [];
  const bench = (z0, z1) => {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    for (const s of [-1, 1]) {
      inner.push({ geo: B(0.46, 0.07, len), color: 0x2c63a8, x: s * 0.97, y: 1.6, z: zc });
      inner.push({ geo: B(0.07, 0.42, len), color: 0x2c63a8, x: s * 1.17, y: 1.86, z: zc });
      inner.push({ geo: B(0.4, 0.38, len - 0.1), color: 0x8f949a, x: s * 1.0, y: 1.38, z: zc });
      for (let z = z0 + 0.3; z < z1; z += 0.55) seats.push({ x: s * 0.97, z, yaw: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
    }
  };
  for (const [a, b] of BAYS) bench(a, b);
  bench(-5.9, -4.85); if (!cab) bench(4.85, 5.9);
  for (const z of DOORS) for (const e of [-1, 1]) for (const s of [-1, 1]) inner.push({ geo: C(0.02, 1.85, 6), color: 0xd5d9dd, x: s * 0.72, y: 2.1, z: z + e * 0.72 });   // poles by the doors
  for (const s of [-1, 1]) inner.push({ geo: C(0.018, Z * 2 - 1.2, 6), color: 0xd5d9dd, x: s * 0.62, y: 2.88, rx: Math.PI / 2 });                                        // the bar overhead
  for (let z = -5.4; z <= 5.4; z += 1.2) inner.push({ geo: B(1.1, 0.04, 0.7), color: 0xfffbe6, y: 2.99, z });                                                             // lights
  if (cab) { for (const s of [-1, 1]) inner.push({ geo: B(0.8, 1.86, 0.06), color: 0xbfc4c9, x: s * 0.78, y: 2.1, z: 4.86 }); inner.push({ geo: B(0.76, 1.86, 0.05), color: 0x8f949a, y: 2.1, z: 4.88 }); }
  const glass = [];
  for (const s of [-1, 1]) glass.push({ geo: B(0.03, 0.95, Z * 2 - 0.4), color: 0xffffff, x: s * (HW - 0.025), y: 2.4 });
  const out = { body: mergeParts(parts), inner: mergeParts(inner), glass: mergeParts(glass), seats };
  shapes.set(cab, out);
  return out;
}

export function buildSubwayCar142({ cab = false, stripe = 0xee352e } = {}) {
  const group = new THREE.Group(), wheels = [];
  const S = carShapes(!!cab);
  const body = new THREE.Mesh(S.body, TRAIN_MAT); body.castShadow = true;
  group.add(body, new THREE.Mesh(S.inner, INTERIOR_MAT));
  addPaintedSides(group, sides(stripe, !!cab), HW);
  group.add(new THREE.Mesh(S.glass, COACH_GLASS));
  for (const e of [-1, 1]) {
    const end = new THREE.Mesh(endGeo(), endMaterial(stripe, cab && e > 0));
    end.position.z = e * (Z + 0.005); if (e < 0) end.rotation.y = Math.PI;
    end.castShadow = true;
    group.add(end);
  }
  addRealBogie(group, wheels, 4.3, 0.42);
  addRealBogie(group, wheels, -4.3, 0.42);
  const ret = {
    group, wheels, length: 13.0, bogieSpacing: 8.6, topY: TOP,
    seat: { x: 0.97, y: 1.2, z: 2.2 },
    interior: { floorY: FLOOR + 0.045, halfW: 0.5, zMin: -5.9, zMax: cab ? 4.6 : 5.9, seats: S.seats, gangway: true, eye: 1.5, ceilY: 3.0 },
  };
  if (cab) { ret.isLoco = true; ret.cabPos = new THREE.Vector3(0, 2.55, 5.5); }
  return ret;
}
