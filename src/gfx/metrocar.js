// gfx/metrocar.js — a modern driverless metro / airport people-mover car, after the rubber-tyred shuttles that run
// between terminals and the automatic metros of Copenhagen and Vancouver: a flat-sided body with a gently rounded
// roof, a raked nose at BOTH ends with one big wrap-round windscreen (there is no driver, so the first seat is
// yours), two pairs of sliding doors a side, wide windows, a bright lit inside with perch seats, poles and
// handrails, and route maps over the doors.
// Real size: 12.4 m over the noses, 2.86 m wide, roof 3.56 m above the rail, floor 1.0 m (level with the platform).
//
//   buildMetroCar({ body, band, stripe, name, dest: ['AIRPORT', 'HOUSTON'], key })
//     body   paint of the body (default white)          band    the low colour band (light blue)
//     stripe the thin line over it (red)                 name    lettering on the sides
//     dest   what the lit sign over each windscreen says ([+z end, -z end]); also the two ends of the route map inside
//     note   a line over the route map inside
//     ends   [front, back]: 'nose' (a driverless glass nose) or 'flat' (an end wall with a gangway, for the middle of a
//            longer train). Default ['nose', 'nose'], a single car that runs either way.
//   -> { group, wheels, length, bogieSpacing, topY, floorY, seat, eye, setDirection(dir) }
// Front is +z, rail top is y = 0 (the rule for every car builder). setDirection(+1 | -1) puts the white lights at
// that end and the red ones at the other. Shapes are made once and shared; pictures once per livery key.
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts } from './trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './materials.js';
import { mergeParts } from '../util.js';
import { addPaintedSides, sweepGeo } from '../coachkit.js';

const HW = 1.43, ZB = 5.3, NOSE = 0.9, SILL = 0.7, FLOOR = 1.0, EAVE = 3.08, TOP = 3.56;
const DOORS = [-2.55, 2.55], DW = 0.7;                               // door centres along the car, half width of a pair
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const css = (c) => '#' + c.toString(16).padStart(6, '0');
// the roof, from the top of the flat side up to the middle (half section)
const ROOF = [[HW, EAVE], [1.4, 3.2], [1.33, 3.31], [1.2, 3.41], [0.98, 3.49], [0.62, 3.54], [0, TOP]];
// the skirt, from the bottom of the flat side in and down
const SKIRT = [[HW, SILL], [1.4, 0.56], [1.3, 0.48]];
// the whole half section, bottom to top
const HALF = [...SKIRT.slice().reverse(), ...ROOF];
const halfW = (y) => {                                                // half width of the body at height y
  if (y <= HALF[0][1]) return HALF[0][0];
  for (let i = 1; i < HALF.length; i++) {
    const [x0, y0] = HALF[i - 1], [x1, y1] = HALF[i];
    if (y <= y1) return y1 === y0 ? x1 : x0 + (x1 - x0) * (y - y0) / (y1 - y0);
  }
  return 0;
};
// how far the nose reaches beyond the body at height y (raked windscreen: the bottom reaches furthest)
const reach = (y) => {
  if (y < 1.55) return NOSE;
  const t = Math.min(1, (y - 1.55) / (TOP - 1.55));
  return NOSE * (1 - 0.72 * t * t * (3 - 2 * t));
};
const narrow = (t) => 1 - 0.13 * Math.pow(t, 1.7);                   // the nose draws in toward the front

function brushed(g, w, h, base = '#eef0f1') {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < h; i += 3) { g.fillStyle = `rgba(${i % 9 ? 255 : 120},${i % 9 ? 255 : 130},${i % 9 ? 255 : 140},0.03)`; g.fillRect(0, i, w, 1); }
}
function bands(g, Yf, w, o) {                                          // the livery's colour bands, the same on sides and nose
  g.fillStyle = '#2a2f36'; g.fillRect(0, Yf(SILL + 0.18), w, Yf(SILL) - Yf(SILL + 0.18));
  g.fillStyle = css(o.band); g.fillRect(0, Yf(1.32), w, Yf(0.92) - Yf(1.32));
  g.fillStyle = css(o.stripe); g.fillRect(0, Yf(1.42), w, Yf(1.37) - Yf(1.42));
  g.fillStyle = css(o.band); g.fillRect(0, Yf(EAVE), w, Yf(EAVE - 0.1) - Yf(EAVE));
}

function sideSpec(o) {
  return {
    key: 'metro-' + o.key, z0: -ZB, z1: ZB, y0: SILL, y1: EAVE, px: 2048, lining: '#e8ebee',
    paint(g, api) {
      const { rect, W, H, M, Y } = api;
      brushed(g, W, H, css(o.body));
      bands(g, Y, W, o);
      // the window band: one long black surround, the windows in it, the doors breaking it
      const segs = [[-ZB + 0.25, DOORS[0] - DW - 0.12], [DOORS[0] + DW + 0.12, DOORS[1] - DW - 0.12], [DOORS[1] + DW + 0.12, ZB - 0.25]];
      for (const [a, b] of segs) {
        g.fillStyle = '#101318'; g.fillRect(...rect(a, b, 1.62, 2.86));
        const n = Math.max(1, Math.round((b - a) / 1.5)), w = (b - a) / n;
        for (let k = 0; k < n; k++) api.window(a + k * w + 0.06, a + (k + 1) * w - 0.06, 1.7, 2.78, 0.1);
      }
      for (const z of DOORS) {
        g.fillStyle = '#d9dde1'; g.fillRect(...rect(z - DW, z + DW, FLOOR - 0.02, 2.95));
        g.strokeStyle = '#3a3f46'; g.lineWidth = 3; g.strokeRect(...rect(z - DW, z + DW, FLOOR - 0.02, 2.95));
        g.fillStyle = '#20242a'; g.fillRect(...rect(z - 0.012, z + 0.012, FLOOR, 2.95));
        g.fillStyle = css(o.band); g.fillRect(...rect(z - DW, z + DW, 2.97, 3.02));
        for (const s of [-1, 1]) { const a = z + s * 0.1, b = z + s * (DW - 0.1); api.window(Math.min(a, b), Math.max(a, b), 1.4, 2.78, 0.08); }
        // the green "doors open" lamp over each pair
        g.fillStyle = '#1b2b20'; g.beginPath(); g.arc(...rect(z - 0.05, z + 0.05, 3.0, 3.0).slice(0, 2), 0.05 * M, 0, 7); g.fill();
      }
      // the name, a small logo, the car number
      g.fillStyle = css(o.text); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `bold ${Math.round(0.2 * M)}px Helvetica, Arial, sans-serif`;
      const [nx, ny, nw, nh] = rect(DOORS[0] + DW + 0.3, DOORS[1] - DW - 0.3, 1.0, 1.3);
      g.fillStyle = css(o.text); g.fillText(o.name, nx + nw / 2, ny + nh / 2 + 0.03 * M);
      g.font = `bold ${Math.round(0.11 * M)}px Helvetica, Arial, sans-serif`; g.fillStyle = '#41464d';
      const [cx, cy] = rect(-ZB + 0.4, -ZB + 0.9, 1.45, 1.55); g.fillText(o.number, cx + 0.25 * M, cy);
      // a little dirt along the bottom
      const gr = g.createLinearGradient(0, Y(SILL + 0.5), 0, Y(SILL)); gr.addColorStop(0, 'rgba(60,50,40,0)'); gr.addColorStop(1, 'rgba(60,50,40,0.18)');
      g.fillStyle = gr; g.fillRect(0, Y(SILL + 0.5), W, Y(SILL) - Y(SILL + 0.5));
    },
  };
}

// ---- the nose: a loft from the body's section out to a raked face, and the face itself (with the windscreen) ----
const RINGS = 6;
let NOSE_GEO = null;
function noseGeometry() {
  if (NOSE_GEO) return NOSE_GEO;
  // loft (the short body-coloured sides of the nose): rings of the full section, t = 0 at the body end, 1 at the face
  const ring = [...HALF.map(([x, y]) => [x, y]), ...HALF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const pos = [], uv = [], idx = [];
  for (let r = 0; r <= RINGS; r++) {
    const t = r / RINGS;
    for (const [x, y] of ring) { pos.push(x * narrow(t), y, ZB + reach(y) * t); uv.push(t, (y - SILL) / (TOP - SILL)); }
    if (r) for (let k = 0; k + 1 < ring.length; k++) { const a = (r - 1) * ring.length + k, b = r * ring.length + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const loft = new THREE.BufferGeometry();
  loft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); loft.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); loft.setIndex(idx);
  loft.computeVertexNormals();
  // face: a grid over the end section, pushed out by reach(y) and bowed a little in plan
  const fp = [], fu = [], fi = [], ROWS = 22, COLS = 18;
  for (let j = 0; j <= ROWS; j++) {
    const y = SILL + (TOP - SILL) * j / ROWS, w = halfW(y) * narrow(1);
    for (let i = 0; i <= COLS; i++) {
      const u = -1 + 2 * i / COLS, x = u * w;
      fp.push(x, y, ZB + reach(y) + 0.1 * (1 - u * u) * Math.min(1, (TOP - y) / 1.2));
      fu.push((x + HW) / (2 * HW), (y - SILL) / (TOP - SILL));
      if (i && j) { const a = (j - 1) * (COLS + 1) + i - 1, b = j * (COLS + 1) + i - 1; fi.push(a, a + 1, b, a + 1, b + 1, b); }
    }
  }
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); face.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); face.setIndex(fi);
  face.computeVertexNormals();
  // the windscreen glass: the same face, set 4 cm in
  const glass = face.clone(); { const p = glass.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.04); }
  NOSE_GEO = { loft, face, glass };
  return NOSE_GEO;
}
// the windscreen opening, in face UV (x across -HW..HW, y height): used by the picture and by the cut-out
const WS = { y0: 1.62, y1: 3.28, inset: 0.16 };

const noseMats = new Map();
function noseMaterials(o) {
  if (noseMats.has(o.key)) return noseMats.get(o.key);
  const PX = 512, W = PX, H = Math.round(PX * (TOP - SILL) / (2 * HW));
  const X = (x) => (x + HW) / (2 * HW) * W, Y = (y) => H - (y - SILL) / (TOP - SILL) * H, M = W / (2 * HW);
  const face = (dest) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    brushed(g, W, H, css(o.body)); bands(g, Y, W, o);
    // the windscreen: a rounded opening that follows the face's narrowing outline
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath();
    for (let k = 0; k <= 24; k++) { const y = WS.y0 + (WS.y1 - WS.y0) * k / 24, w = halfW(y) * narrow(1) - WS.inset; const px = X(-w), py = Y(y); k ? g.lineTo(px, py) : g.moveTo(px, py); }
    for (let k = 24; k >= 0; k--) { const y = WS.y0 + (WS.y1 - WS.y0) * k / 24, w = halfW(y) * narrow(1) - WS.inset; g.lineTo(X(w), Y(y)); }
    g.closePath(); g.fill(); g.restore();
    // the black frame round it
    g.strokeStyle = '#0c0e11'; g.lineWidth = 0.07 * M; g.beginPath();
    for (let k = 0; k <= 24; k++) { const y = WS.y0 + (WS.y1 - WS.y0) * k / 24, w = halfW(y) * narrow(1) - WS.inset + 0.03; k ? g.lineTo(X(-w), Y(y)) : g.moveTo(X(-w), Y(y)); }
    for (let k = 24; k >= 0; k--) { const y = WS.y0 + (WS.y1 - WS.y0) * k / 24, w = halfW(y) * narrow(1) - WS.inset + 0.03; g.lineTo(X(w), Y(y)); }
    g.closePath(); g.stroke();
    // lamp clusters (drawn dark; the lit lenses are separate meshes so they can swap ends) and the coupler cover
    for (const s of [-1, 1]) { g.fillStyle = '#16191d'; g.beginPath(); g.roundRect(X(Math.min(s * 0.56, s * 1.16)), Y(1.25), 0.6 * M, 0.1 * M, 0.04 * M); g.fill(); }
    g.fillStyle = '#1e2227'; g.fillRect(X(-0.45), Y(0.86), 0.9 * M, 0.1 * M);
    // the lit destination sign is a separate mesh; the number under the screen
    g.fillStyle = '#ffffff'; g.font = `bold ${Math.round(0.12 * M)}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(o.number, X(0), Y(1.48));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshPhysicalMaterial({ map: t, alphaTest: 0.5, roughness: 0.38, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
    m.envMapIntensity = 1.1;
    return m;
  };
  const lc = document.createElement('canvas'); lc.width = 64; lc.height = H; const lg = lc.getContext('2d');
  brushed(lg, 64, H, css(o.body)); bands(lg, Y, 64, o);
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const loft = new THREE.MeshPhysicalMaterial({ map: lt, roughness: 0.38, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  loft.envMapIntensity = 1.1;
  const out = { face: face(), loft };
  noseMats.set(o.key, out);
  return out;
}
const destTex = new Map();
function destMaterial(text) {
  if (destTex.has(text)) return destTex.get(text);
  const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d');
  g.fillStyle = '#050607'; g.fillRect(0, 0, 512, 96);
  g.fillStyle = '#ffb21e'; g.font = 'bold 58px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50);
  g.fillStyle = 'rgba(0,0,0,0.45)'; for (let x = 0; x < 512; x += 4) g.fillRect(x, 0, 1, 96); for (let y = 0; y < 96; y += 4) g.fillRect(0, y, 512, 1);   // the LED dots
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  destTex.set(text, m);
  return m;
}
const mapMats = new Map();
function routeMapMaterial(o) {                                          // the lit route strip over each door, inside
  if (mapMats.has(o.key)) return mapMats.get(o.key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 512, 64);
  g.fillStyle = css(o.band); g.fillRect(40, 28, 432, 8);
  for (const [x, t] of [[40, o.dest[1]], [472, o.dest[0]]]) { g.fillStyle = '#fff'; g.strokeStyle = css(o.stripe); g.lineWidth = 5; g.beginPath(); g.arc(x, 32, 11, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1b2733'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.textAlign = x < 100 ? 'left' : 'right'; g.fillText(t, x < 100 ? x + 18 : x - 18, 56); }
  g.fillStyle = '#1b2733'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillText(o.note || '', 256, 18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  mapMats.set(o.key, m);
  return m;
}

let SHAPES = null;
function shapes() {
  if (SHAPES) return SHAPES;
  const inside = new THREE.Vector3(0, 2.2, 0);
  const roofRing = [...ROOF, ...ROOF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
  const skirtRing = [...SKIRT.slice().reverse()];
  const body = [
    { geo: sweepGeo(roofRing, -ZB, ZB, inside), color: 0xe4e7ea },
    { geo: sweepGeo(skirtRing, -ZB, ZB, inside), color: 0x2a2f36 }, { geo: sweepGeo(skirtRing.map(([x, y]) => [-x, y]), -ZB, ZB, inside), color: 0x2a2f36 },
    { geo: B(2.6, 0.12, ZB * 2), color: 0x30343a, y: 0.5 },                                          // under-floor plate
  ];
  for (const z of [-3.2, 3.2]) {                                                                     // roof equipment pods, faired in
    body.push({ geo: B(1.6, 0.16, 2.2), color: 0xd3d7db, y: TOP + 0.05, z });
    for (let k = -3; k <= 3; k++) body.push({ geo: B(1.4, 0.025, 0.1), color: 0x8a9096, y: TOP + 0.14, z: z + k * 0.28 });
  }
  underbodyParts(body, { y: 0.42, z0: -1.6, z1: 1.6, w: 2.1 });
  for (const e of [-1, 1]) couplerParts(body, e * (ZB + 0.55), e, { y: 0.66 });
  // ---- inside: floor, ceiling with two light strips, perch seats, poles, handrails ----
  const ceil = ROOF.map(([x, y]) => [x - 0.08, y - 0.08]).filter(([, y]) => y < 3.46);
  const inner = [
    { geo: B(2.74, 0.04, ZB * 2 + 0.3), color: 0x51565d, y: FLOOR + 0.02 },
    { geo: sweepGeo([...ceil, ...ceil.slice().reverse().map(([x, y]) => [-x, y])], -ZB - 0.1, ZB + 0.1, new THREE.Vector3(0, 1.5, 0)), color: 0xf1f2f0 },
    { geo: B(2.2, 0.05, ZB * 2 + 0.2), color: 0xf6f6f2, y: 3.36 },
  ];
  const glow = [];
  for (const s of [-1, 1]) glow.push({ geo: B(0.16, 0.03, ZB * 2 - 0.4), color: 0xfff6e2, x: s * 0.72, y: 3.33 });
  const seats = [];
  const seatRow = (z0, z1, sx) => {                                                                  // a padded bench with a shell back
    const len = z1 - z0, zc = (z0 + z1) / 2;
    inner.push({ geo: B(0.48, 0.09, len), color: o_seat, x: sx * 1.1, y: FLOOR + 0.45, z: zc });
    inner.push({ geo: B(0.08, 0.5, len), color: o_seat, x: sx * 1.33, y: FLOOR + 0.78, z: zc, rz: sx * 0.1 });
    inner.push({ geo: B(0.42, 0.36, len - 0.1), color: 0x9aa0a6, x: sx * 1.13, y: FLOOR + 0.22, z: zc });
    for (let z = z0 + 0.28; z < z1; z += 0.5) seats.push({ x: sx * 1.08, z, yaw: sx > 0 ? -Math.PI / 2 : Math.PI / 2 });
  };
  for (const sx of [-1, 1]) { seatRow(-1.6, 1.6, sx); seatRow(-4.6, -3.45, sx); seatRow(3.45, 4.6, sx); }
  for (const z of DOORS) for (const e of [-1, 1]) inner.push({ geo: C(0.022, 2.25, 10), color: 0xe1e4e7, x: 0, y: FLOOR + 1.12, z: z + e * 0.95 });     // poles between the doors
  for (const s of [-1, 1]) inner.push({ geo: C(0.018, ZB * 2 - 0.8, 10), color: 0xe1e4e7, x: s * 0.66, y: 3.0, rx: Math.PI / 2 });                         // the handrails overhead
  for (const z of [-ZB + 0.15, ZB - 0.15]) for (const s of [-1, 1]) inner.push({ geo: B(0.1, 1.5, 0.1), color: 0xc9ced3, x: s * 1.3, y: FLOOR + 1.3, z });   // the windscreen pillars, inside
  for (const e of [-1, 1]) inner.push({ geo: B(2.5, 0.06, 0.5), color: 0x3a3f45, y: FLOOR + 0.55, z: e * (ZB + 0.05) });                                     // the ledge under the windscreen
  const glass = [];
  for (const s of [-1, 1]) glass.push({ geo: B(0.03, 1.2, ZB * 2 - 0.4), color: 0xffffff, x: s * (HW - 0.025), y: 2.24 });
  SHAPES = { body: mergeParts(body), inner: mergeParts(inner), glow: mergeParts(glow), glass: mergeParts(glass), seats };
  return SHAPES;
}
const o_seat = 0x23538f;
const GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const LAMP_ON = { white: new THREE.MeshBasicMaterial({ color: 0xfff4d6, toneMapped: false }), red: new THREE.MeshBasicMaterial({ color: 0xff2a1c, toneMapped: false }) };
const LAMP_OFF = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.2, metalness: 0.4 });
const WS_GLASS = new THREE.MeshPhysicalMaterial({ color: 0x31475a, metalness: 0.15, roughness: 0.04, transparent: true, opacity: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide, depthWrite: false });
WS_GLASS.envMapIntensity = 1.8;

// a flat end with a gangway: the end wall (painted), and rubber bellows reaching to the next car's
const flatMats = new Map();
let FLAT_GEO = null;
function flatEnd(o) {
  if (!FLAT_GEO) {
    const sh = new THREE.Shape(), ring = [...HALF.map(([x, y]) => [x, y]), ...HALF.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    ring.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const wall = new THREE.ShapeGeometry(sh); const p = wall.attributes.position, uv = wall.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + HW) / (2 * HW), (p.getY(i) - SILL) / (TOP - SILL));
    wall.translate(0, 0, ZB);
    const bel = new THREE.BoxGeometry(1.5, 2.4, NOSE); bel.translate(0, FLOOR + 1.15, ZB + NOSE / 2);
    FLAT_GEO = { wall, bel };
  }
  let m = flatMats.get(o.key);
  if (!m) {
    const W = 256, H = Math.round(W * (TOP - SILL) / (2 * HW)), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const X = (x) => (x + HW) / (2 * HW) * W, Y = (y) => H - (y - SILL) / (TOP - SILL) * H;
    brushed(g, W, H, css(o.body)); bands(g, Y, W, o);
    g.fillStyle = '#1b1e22'; g.fillRect(X(-0.55), Y(FLOOR + 2.0), X(0.55) - X(-0.55), Y(FLOOR) - Y(FLOOR + 2.0));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.7, side: THREE.DoubleSide });
    flatMats.set(o.key, m);
  }
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(FLAT_GEO.wall, m), new THREE.Mesh(FLAT_GEO.bel, BELLOWS_MAT));
  return grp;
}
const BELLOWS_MAT = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.9 });

export function buildMetroCar(opts = {}) {
  const o = { body: 0xf4f5f3, band: 0x7fd0f5, stripe: 0xc8102e, text: 0x16324f, name: 'AIRPORT SUBWAY', number: '01', dest: ['AIRPORT', 'HOUSTON'], ...opts };
  o.key = o.key || [o.body, o.band, o.stripe, o.name, o.number, o.dest.join('/')].join('-');
  const group = new THREE.Group(), wheels = [];
  const S = shapes(), N = noseGeometry(), NM = noseMaterials(o);
  const body = new THREE.Mesh(S.body, TRAIN_MAT); body.castShadow = true; body.receiveShadow = true;
  group.add(body, new THREE.Mesh(S.inner, INTERIOR_MAT), new THREE.Mesh(S.glow, GLOW_MAT));
  addPaintedSides(group, sideSpec(o), HW);
  const sg = new THREE.Mesh(S.glass, COACH_GLASS); sg.renderOrder = 2; group.add(sg);
  const lamps = { '1': [], '-1': [] };
  const ends = o.ends || ['nose', 'nose'];
  for (const e of [-1, 1]) {
    const end = new THREE.Group(); if (e < 0) end.rotation.y = Math.PI; group.add(end);
    if (ends[e > 0 ? 0 : 1] === 'flat') { end.add(flatEnd(o)); lamps[e] = []; continue; }
    const loft = new THREE.Mesh(N.loft, NM.loft), face = new THREE.Mesh(N.face, NM.face), ws = new THREE.Mesh(N.glass, WS_GLASS);
    loft.castShadow = face.castShadow = true; ws.renderOrder = 3; ws.userData.noAO = true;
    end.add(loft, face, ws);
    // the lit destination sign behind the top of the windscreen, and the lamp lenses
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.24), destMaterial(o.dest[e > 0 ? 0 : 1]));
    d.position.set(0, WS.y1 - 0.2, ZB + reach(WS.y1 - 0.2) - 0.12); d.rotation.x = -0.5; end.add(d);
    for (const s of [-1, 1]) {
      const zAt = (x) => { const u = x / (halfW(1.2) * narrow(1)); return ZB + reach(1.2) + 0.1 * (1 - u * u) + 0.012; };
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.05), LAMP_OFF), r = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.05), LAMP_OFF);
      w.position.set(s * 0.96, 1.2, zAt(0.96)); r.position.set(s * 0.68, 1.2, zAt(0.68));
      end.add(w, r);
      lamps[e].push({ w, r });
    }
  }
  { const geo = new THREE.PlaneGeometry(1.1, 0.14), mat = routeMapMaterial(o);
    for (const z of DOORS) for (const sx of [-1, 1]) { const m = new THREE.Mesh(geo, mat); m.position.set(sx * (HW - 0.08), FLOOR + 1.99, z); m.rotation.y = -sx * Math.PI / 2; group.add(m); } }
  addRealBogie(group, wheels, 3.6, 0.36);
  addRealBogie(group, wheels, -3.6, 0.36);
  const setDirection = (dir) => {
    for (const e of [-1, 1]) for (const { w, r } of lamps[e]) { w.material = e === dir ? LAMP_ON.white : LAMP_OFF; r.material = e === dir ? LAMP_OFF : LAMP_ON.red; }
  };
  setDirection(1);
  return {
    group, wheels, length: (ZB + NOSE) * 2, bogieSpacing: 7.2, topY: TOP + 0.2, floorY: FLOOR,
    seat: { x: 0.95, y: FLOOR + 0.45, z: ZB - 0.6 },
    eye: new THREE.Vector3(0.55, FLOOR + 1.28, ZB - 0.05),      // standing at the front window, a little right of the middle
    interior: { floorY: FLOOR + 0.04, halfW: 0.6, zMin: -ZB + 0.3, zMax: ZB - 0.3, seats: S.seats, eye: 1.55, ceilY: 3.3 },
    setDirection,
  };
}
