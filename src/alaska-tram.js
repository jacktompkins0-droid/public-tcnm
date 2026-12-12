// alaska-tram.js — the Anchorage streetcar: a little city tram on First Avenue, behind the depot.
//
// One double-ended car shuttles along 250 m of single track set into the far lane of First Avenue (the lane away
// from the depot), between three kerb stops: Ship Creek, Depot and Downtown. The rails lie flush in the asphalt,
// a contact wire hangs over them from bracket poles on the pavement, and where the two side streets come out
// onto the avenue the track is crossed on the level: a yellow box on the road and a warning sign each side.
// It is nowhere near the railway (72 m from the main line) and no road crosses it anywhere else.
//
// The car is built from the shared kit like the Frontier Railroad's coaches (alaska-stock.js): painted sides with
// real window openings (coachkit.js), trucks and couplers from gfx/trainkit.js. It is 0.85 of real size like
// the rest of the stock: 12.4 m long, 2.24 m wide, 3.1 m to the roof, the wire 4.8 m over the rails.
// It runs as one of the game's own trains (a Train on a route table that is not drawn or graded as railway),
// so it is solid, culled when far, and can be ridden like any other car.
//
// LAZY AND CULLED: buildAlaskaTram() makes an empty group. The line and the car are built the first time the
// camera comes within BUILD_R of it and hidden (and stopped) beyond HIDE_R. alaska-boot.js fetches this file
// only inside Alaska (BUILDOUT.cityTram).

import * as THREE from 'three';
import { OpenTrack, TrackTable } from './track.js';
import { Train } from './train.js';
import { addRealBogie, couplerParts, underbodyParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { addLamp } from './gfx/nightlights.js';
import { mergeParts, PART_MAT } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

const BUILD_R = 1500, HIDE_R = 1700;
const BLUE = 0x12305f, YELLOW = 0xf6c21c, CREAM = 0xefe6cf, ROOF = 0x9aa1a8, IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x9aa0a8;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg);
const _p = new THREE.Vector3(), _t = new THREE.Vector3();

// a flat plate through four corners (given anticlockwise as seen from outside)
function quad(a, b, c, d) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}
// a straight bar between two points
function bar(parts, a, b, t, color, w = t) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length(), m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), 'XYZ');
  parts.push({ geo: B(w, len, t), color, x: m.x, y: m.y, z: m.z, rx: e.x, ry: e.y, rz: e.z });
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ====================================================================== the car
const HW = 1.12, ZS = 5.3, ZN = 6.05, Y0 = 0.42, Y1 = 2.82, FLOOR = 0.78, ROOF_Y = 3.08, TRUCK = 3.6, NOSE_HW = 0.74;
const SHOULDER = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * Math.PI / 2; return [0.62 + (HW - 0.62) * Math.cos(a), Y1 + (ROOF_Y - Y1) * Math.sin(a)]; });
const mirror = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
const DOORS = [-3.55, 3.55], WINDOWS = [[-2.55, -1.45], [-1.2, -0.1], [0.1, 1.2], [1.45, 2.55]], END_WIN = [[-5.1, -4.5], [4.5, 5.1]];

function sideSpec(num) {
  return {
    key: 'anchorage-tram|' + num, z0: -ZS, z1: ZS, y0: Y0, y1: Y1, px: 2048, lining: '#e6e0d2',
    paint(g, api) {
      const { X, Y, M, W, H, rect } = api;
      g.fillStyle = hex(CREAM); g.fillRect(0, 0, W, H);
      g.fillStyle = hex(BLUE); g.fillRect(...rect(-ZS, ZS, Y0, 1.42));                 // the lower body
      g.fillStyle = hex(YELLOW); g.fillRect(...rect(-ZS, ZS, 1.42, 1.56));             // the band under the windows
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(...rect(-ZS, ZS, 1.4, 1.42)); g.fillRect(...rect(-ZS, ZS, 1.56, 1.575));
      g.fillStyle = hex(BLUE); g.fillRect(...rect(-ZS, ZS, 2.6, Y1));                  // the letterboard
      g.fillStyle = hex(YELLOW); g.fillRect(...rect(-ZS, ZS, 2.585, 2.6));
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `800 ${Math.round(0.15 * M)}px "Helvetica Neue", Arial, sans-serif`;
      g.fillText('A N C H O R A G E     S T R E E T C A R', X(0), Y(2.71));
      g.font = `900 ${Math.round(0.34 * M)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
      g.fillText(num, X(0), Y(1.0));                                                    // the fleet number, low in the middle
      g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1.5;                            // panel seams
      for (const z of [-4.35, -2.75, -1.32, 0, 1.32, 2.75, 4.35]) { g.beginPath(); g.moveTo(X(z), Y(1.4)); g.lineTo(X(z), Y(Y0)); g.stroke(); }
      for (const [a, b] of WINDOWS) api.window(a, b, 1.7, 2.5, 0.1);
      for (const [a, b] of END_WIN) api.window(a, b, 1.7, 2.5, 0.08);
      for (const d of DOORS) {                                                          // double doors: two glazed leaves, a step plate
        g.fillStyle = hex(0x1b2a44); g.fillRect(...rect(d - 0.7, d + 0.7, Y0 + 0.02, 2.56));
        g.fillStyle = '#b9bec5'; g.fillRect(...rect(d - 0.7, d + 0.7, Y0 + 0.02, Y0 + 0.1));
        g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 3; g.strokeRect(...rect(d - 0.7, d + 0.7, Y0 + 0.02, 2.56));
        g.beginPath(); g.moveTo(X(d), Y(Y0 + 0.02)); g.lineTo(X(d), Y(2.56)); g.stroke();
        for (const s of [-1, 1]) { api.window(d + s * 0.36 - 0.26, d + s * 0.36 + 0.26, 1.02, 2.44, 0.06); g.fillStyle = '#d8dce0'; g.fillRect(...rect(d + s * 0.07 - 0.015, d + s * 0.07 + 0.015, 1.25, 1.75)); }
        g.fillStyle = hex(YELLOW); g.fillRect(...rect(d - 0.7, d + 0.7, Y0 + 0.1, Y0 + 0.14));
      }
      const dirt = g.createLinearGradient(0, Y(Y0 + 0.45), 0, Y(Y0));
      dirt.addColorStop(0, 'rgba(34,30,24,0)'); dirt.addColorStop(1, 'rgba(34,30,24,0.3)');
      g.fillStyle = dirt; g.fillRect(0, Y(Y0 + 0.45), W, Y(Y0) - Y(Y0 + 0.45));
    },
  };
}

// the lit sign over each windscreen: amber letters on black
const signs = new Map();
function signMat(text) {
  let m = signs.get(text);
  if (!m) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = '#0a0a0a'; g.fillRect(0, 0, 256, 48);
    g.fillStyle = '#ffb21c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 30px "Helvetica Neue", Arial, sans-serif'; g.fillText(text, 128, 26, 244);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    m = new THREE.MeshBasicMaterial({ map: t });
    signs.set(text, m);
  }
  return m;
}
// the saloon's ceiling lights, and the inside of the car they light (both follow the game's night)
const SALOON_MAT = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffecc0, emissiveIntensity: 0.25 });
let TRAM_INNER = null;
// the lit windows seen from the street at night: a warm pane just inside the glass, clear by day
const TRAM_GLOW = new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
const LAMP_MAT = new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe9b8, emissiveIntensity: 1.4 });
const TAIL_MAT = new THREE.MeshStandardMaterial({ color: 0x5a0a08, emissive: 0xff2a18, emissiveIntensity: 0.9 });

// A double-ended streetcar. Front is +z; the +z end's sign reads `north`, the other end's `south`.
export function buildAnchorageTram(num = '907', north = 'DOWNTOWN', south = 'SHIP CREEK') {
  const group = new THREE.Group(), wheels = [], parts = [], inner = [], glass = [], lamps = [], tails = [], seats = [];
  const inside = V(0, 2, 0);
  // roof, with a raised deck down the middle carrying the resistor boxes and the pantograph
  parts.push({ geo: sweepGeo(mirror(SHOULDER), -ZS, ZS, inside), color: ROOF });
  parts.push({ geo: B(1.0, 0.16, 5.6), color: 0x7f868d, y: ROOF_Y + 0.07, z: -1.4 });
  for (const z of [-3.6, -2.5]) parts.push({ geo: B(0.9, 0.24, 0.9), color: 0x5d646b, y: ROOF_Y + 0.26, z });
  for (let z = -ZS + 0.5; z <= ZS - 0.4; z += 1.3) parts.push({ geo: B(1.3, 0.02, 0.04), color: 0x7c838a, y: ROOF_Y + 0.002, z });
  // frame, skirts between the trucks, floor and ceiling
  parts.push({ geo: B(HW * 2 - 0.08, 0.2, ZS * 2), color: IRON, y: Y0 + 0.08 });
  for (const s of [-1, 1]) parts.push({ geo: B(0.04, 0.3, TRUCK * 2 - 2.4), color: 0x0e2548, x: s * (HW - 0.03), y: Y0 - 0.12 });
  inner.push({ geo: B(HW * 2 - 0.1, 0.05, ZS * 2 - 0.1), color: 0x4a4d52, y: FLOOR - 0.02 });
  inner.push({ geo: B(1.7, 0.04, ZS * 2 - 0.1), color: 0xeeeae0, y: 2.78 });
  for (const s of [-1, 1]) inner.push({ geo: B(0.16, 0.03, ZS * 2 - 1.4), color: 0xfff2bf, x: s * 0.4, y: 2.755 });
  // seats: pairs across the aisle between the doors, a bench along each side beyond them; grab poles at the doors
  for (let z = -2.3; z <= 2.31; z += 0.92) for (const s of [-1, 1]) {
    const x = s * 0.72;
    inner.push({ geo: B(0.72, 0.1, 0.44), color: 0x2a5a8a, x, y: FLOOR + 0.42, z });
    inner.push({ geo: B(0.72, 0.5, 0.08), color: 0x234b74, x, y: FLOOR + 0.72, z: z - 0.24 });
    inner.push({ geo: B(0.66, 0.4, 0.4), color: 0x3a3f47, x, y: FLOOR + 0.2, z });
    seats.push({ x, z });
  }
  for (const d of DOORS) for (const s of [-1, 1]) inner.push({ geo: C(0.02, 1.9, 8), color: 0xd9b23c, x: s * 0.42, y: FLOOR + 0.95, z: d + (d > 0 ? -0.85 : 0.85) });
  // the two ends: a three-sided cab that narrows to the front, glazed from the waist to the letterboard
  for (const e of [-1, 1]) {
    const P = (x, y, z) => [x * e, y, z * e];           // (turning the +z end about the upright axis gives the other end)
    const wall = (xa, za, xb, zb, y0, y1, color, list = parts) => list.push({ geo: quad(P(xa, y0, za), P(xb, y0, zb), P(xb, y1, zb), P(xa, y1, za)), color });
    // from the right-hand corner round the front to the left-hand corner
    const run = [[HW, ZS], [NOSE_HW, ZN], [-NOSE_HW, ZN], [-HW, ZS]];
    for (let i = 0; i < 3; i++) {
      const [xa, za] = run[i], [xb, zb] = run[i + 1];
      wall(xa, za, xb, zb, Y0, 1.42, BLUE);
      wall(xa, za, xb, zb, 1.42, 1.56, YELLOW);
      wall(xa, za, xb, zb, 1.56, 1.66, CREAM);
      wall(xa, za, xb, zb, 2.52, Y1, BLUE);
      // the glass, and a frame post at each of its corners
      const k = 0.985;
      glass.push({ geo: quad(P(xa * k, 1.66, za * k + (1 - k) * ZS), P(xb * k, 1.66, zb * k + (1 - k) * ZS), P(xb * k, 2.52, zb * k + (1 - k) * ZS), P(xa * k, 2.52, za * k + (1 - k) * ZS)), color: 0xffffff });
      parts.push({ geo: B(0.07, 0.9, 0.07), color: CREAM, x: xa * e, y: 2.09, z: za * e });
    }
    parts.push({ geo: B(0.07, 0.9, 0.07), color: CREAM, x: -HW * e, y: 2.09, z: ZS * e });
    // the cab's roof (a flat cap following the plan) and its floor
    const cap = new THREE.Shape(); run.forEach(([x, z], i) => (i ? cap.lineTo(x, -z + ZS) : cap.moveTo(x, -z + ZS)));
    const capGeo = new THREE.ShapeGeometry(cap); capGeo.rotateX(-Math.PI / 2);          // (x, y) -> (x, 0, -y): back to z = ZS - (-(z) + ZS)… see below
    if (e < 0) capGeo.rotateY(Math.PI);
    parts.push({ geo: capGeo, color: ROOF, y: Y1 + 0.01, z: e * ZS });
    const fl = capGeo.clone(); inner.push({ geo: fl, color: 0x4a4d52, y: FLOOR - 0.01, z: e * ZS });
    const under = capGeo.clone(); under.rotateZ(Math.PI); parts.push({ geo: under, color: IRON, y: Y0, z: e * ZS });
    // bumper, coupler pocket, headlight, tail lights, the sign box over the windscreen, a wiper, the driver's desk
    parts.push({ geo: B(NOSE_HW * 2 + 0.24, 0.16, 0.14), color: 0x8f959c, y: 0.62, z: e * (ZN + 0.06) });
    couplerParts(parts, e * (ZN - 0.06), e, { y: 0.52 });
    lamps.push({ geo: C(0.11, 0.05, 16).rotateX(Math.PI / 2), color: 0xffffff, y: 1.2, z: e * (ZN + 0.025) });
    for (const s of [-1, 1]) tails.push({ geo: B(0.14, 0.07, 0.03), color: 0xffffff, x: s * 0.52, y: 0.98, z: e * (ZN + 0.015) });
    parts.push({ geo: B(1.16, 0.25, 0.1), color: 0x15161a, y: 2.67, z: e * (ZN + 0.02) });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.2), signMat(e > 0 ? north : south));
    sign.position.set(0, 2.67, e * (ZN + 0.075)); if (e < 0) sign.rotation.y = Math.PI;
    group.add(sign);
    parts.push({ geo: B(0.02, 0.5, 0.02), color: IRON, x: 0.2 * e, y: 1.95, z: e * (ZN + 0.02), rz: 0.5 });
    inner.push({ geo: B(1.3, 0.3, 0.4), color: 0x2b2f35, y: 1.38, z: e * (ZN - 0.36) });
    inner.push({ geo: B(0.5, 0.5, 0.45), color: 0x234b74, x: -0.2 * e, y: FLOOR + 0.3, z: e * (ZS - 0.1) });
    // the bulkhead between cab and saloon (its doorway is open)
    for (const s of [-1, 1]) inner.push({ geo: B(0.5, 2.0, 0.04), color: 0xe6e0d2, x: s * 0.84, y: FLOOR + 1.0, z: e * (ZS - 0.42) });
  }
  // the pantograph: a base frame on insulators, a lower arm up to the knee, an upper arm back to the head, the contact strip
  {
    const z0 = 1.6, yb = ROOF_Y + 0.2;
    for (const sx of [-0.4, 0.4]) for (const dz of [-0.5, 0.5]) parts.push({ geo: C(0.045, 0.14, 8), color: 0x7a3b2e, x: sx, y: ROOF_Y + 0.08, z: z0 + dz });
    for (const sx of [-0.4, 0.4]) parts.push({ geo: B(0.05, 0.05, 1.1), color: IRON2, x: sx, y: yb, z: z0 });
    for (const dz of [-0.5, 0.5]) parts.push({ geo: B(0.85, 0.05, 0.05), color: IRON2, y: yb, z: z0 + dz });
    const knee = V(0, yb + 0.78, z0 + 0.85), foot = V(0, yb, z0 - 0.45), head = V(0, 4.68, z0 - 0.1);
    bar(parts, foot, knee, 0.06, 0xb3261e, 0.09);
    bar(parts, V(0, yb, z0 + 0.1), V(0, yb + 0.5, z0 + 0.55), 0.03, IRON2);              // the thrust rod
    for (const sx of [-0.22, 0.22]) bar(parts, knee, V(sx, head.y, head.z), 0.035, 0xb3261e);
    parts.push({ geo: B(1.3, 0.035, 0.06), color: 0x2a2c30, y: head.y + 0.03, z: head.z - 0.12 });
    parts.push({ geo: B(1.3, 0.035, 0.06), color: 0x2a2c30, y: head.y + 0.03, z: head.z + 0.12 });
    for (const s of [-1, 1]) for (const dz of [-0.12, 0.12]) bar(parts, V(s * 0.65, head.y + 0.03, head.z + dz), V(s * 0.8, head.y - 0.1, head.z + dz), 0.03, 0x2a2c30);   // the horns
    for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.03, 0.3), color: IRON2, x: s * 0.22, y: head.y, z: head.z });
  }
  underbodyParts(parts, { y: 0.4, z0: -1.9, z1: 1.9, w: 1.9 });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  if (!TRAM_INNER) { TRAM_INNER = INTERIOR_MAT.clone(); TRAM_INNER.emissive = new THREE.Color(0x6a563a); TRAM_INNER.emissiveIntensity = 0; }
  group.add(body, new THREE.Mesh(mergeParts(inner), TRAM_INNER), new THREE.Mesh(mergeParts(glass), COACH_GLASS));
  group.add(new THREE.Mesh(mergeParts([-0.42, 0.42].map((x) => ({ geo: B(0.16, 0.03, ZS * 2 - 0.8), color: 0xffffff, x, y: Y1 - 0.06 }))), SALOON_MAT));
  const panes = new THREE.Mesh(mergeParts([-1, 1].map((sd) => ({ geo: B(0.01, 1.02, ZS * 2 - 0.5), color: 0xffffff, x: sd * (HW - 0.09), y: 1.86 }))), TRAM_GLOW);
  panes.name = 'tram-night-windows'; panes.visible = false;
  group.add(panes);
  group.add(new THREE.Mesh(mergeParts(lamps), LAMP_MAT), new THREE.Mesh(mergeParts(tails), TAIL_MAT));
  addPaintedSides(group, sideSpec(num), HW);
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.02, 1.5, ZS * 2 - 0.2), color: 0xffffff, x: s * (HW - 0.03), y: 1.76 }))), COACH_GLASS));
  addRealBogie(group, wheels, TRUCK, 0.3, { wheelbase: 1.6 });
  addRealBogie(group, wheels, -TRUCK, 0.3, { wheelbase: 1.6 });
  return {
    group, wheels, length: ZN * 2 + 0.3, bogieSpacing: TRUCK * 2, topY: ROOF_Y + 0.1, kind: 'passenger', isLoco: true, wire: 4.74,
    seat: { x: 0.72, y: FLOOR + 0.42, z: 0.46 },
    interior: { floorY: FLOOR, halfW: 0.3, zMin: -ZS + 0.3, zMax: ZS - 0.3, seats, eye: 1.5, ceilY: 2.74 },
  };
}

// ====================================================================== the line
// Measured from Anchorage station like the town (alaska-towns.js): `al` metres along the railway (north
// positive), `out` metres to the depot's side of it. First Avenue is the strip out 65 to 74; its far lane's
// middle is out 71.75, which is also one of the lines the road surface is draped along, so the rails and the
// asphalt take their heights from the same points.
export const TRAM_LINE = {
  out: 71.75, end: 126,                                          // the track's middle; the rails run al −126 … +126
  stops: [{ id: 'shipcreek', name: 'SHIP CREEK', al: -112 }, { id: 'depot', name: 'DEPOT', al: 0 }, { id: 'downtown', name: 'DOWNTOWN', al: 112 }],
  crossings: [-45, 44.5], crossHalf: 4,                          // the side streets that come out onto the avenue (alaska-towns.js)
  kerb: 74.3, kerbW: 2.6, stopHalf: 8,
  speed: 6.5, dwell: 14, turn: 22,
};
const STEP = 2.5;                                                 // the road is draped on a 2.5 m grid along the line (from al −175)

// env: { parent, tracks, scene, trains, addBlocker, addWalkable, groundAt, groundTop }
// Returns { group, update(dt, viewer), setNight(k), buildNow(), stats(), line, state() }.
export function buildAlaskaTram(env) {
  const group = new THREE.Group();
  group.name = 'alaska-tram';
  env.parent.add(group);
  const a = env.tracks.at.anchorage, side = a.side || 1, T = a.table, L = TRAM_LINE;
  const pt = (al, out) => {
    const s = a.s + al;
    T.posAt(s, _p); T.tanAt(s, _t);
    const l = Math.hypot(_t.x, _t.z) || 1, tx = _t.x / l, tz = _t.z / l, nx = tz * side, nz = -tx * side;
    return { x: _p.x + nx * out, z: _p.z + nz * out, tx, tz, nx, nz, yaw: Math.atan2(tx, tz) };
  };
  const mid = pt(0, L.out);
  let built = null, night = 0;

  function build() {
    const t0 = performance.now(), g = new THREE.Group();
    g.name = 'alaska-tram-line';
    // the road's own height along the track: its drape grid, straight lines between
    const road = (al, out = L.out) => { const q = pt(al, out); return env.groundAt(q.x, q.z) + 0.12; };
    const als = []; for (let al = -175; al <= 175.01; al += STEP) if (al >= -L.end - STEP && al <= L.end + STEP) als.push(al);
    const hs = als.map((al) => road(al));
    const roadAt = (al) => { const f = (al - als[0]) / STEP, i = Math.max(0, Math.min(als.length - 2, Math.floor(f))), k = f - i; return hs[i] + (hs[i + 1] - hs[i]) * k; };
    const parts = [], lit = [], panes = [];
    // a strip lying on the road between two points of the line: `w` wide, its middle `off` to the side of the track, `lift` above the asphalt
    const strip = (al0, al1, off, w, lift, color, list = parts) => {
      const n = Math.max(1, Math.round((al1 - al0) / STEP));
      for (let i = 0; i < n; i++) {
        const u0 = al0 + (al1 - al0) * i / n, u1 = al0 + (al1 - al0) * (i + 1) / n, A = pt(u0, L.out + off), Bq = pt(u1, L.out + off);
        const ya = roadAt(u0) + lift, yb = roadAt(u1) + lift, hx = A.nx * w / 2, hz = A.nz * w / 2;
        // (wound so that it faces up, whichever way the line runs)
        const up = hz * (Bq.x - A.x) - hx * (Bq.z - A.z) > 0;
        list.push({ geo: up ? quad([A.x - hx, ya, A.z - hz], [A.x + hx, ya, A.z + hz], [Bq.x + hx, yb, Bq.z + hz], [Bq.x - hx, yb, Bq.z - hz])
          : quad([A.x + hx, ya, A.z + hz], [A.x - hx, ya, A.z - hz], [Bq.x - hx, yb, Bq.z - hz], [Bq.x + hx, yb, Bq.z + hz]), color });
      }
    };
    // a box standing on the road at a point of the line, turned to lie along it
    const post = (geo, color, al, off, y, extra = {}, list = parts) => { const q = pt(al, L.out + off); list.push({ geo, color, x: q.x, y: roadAt(al) + y, z: q.z, ry: q.yaw + (extra.ry || 0), rx: extra.rx || 0, rz: extra.rz || 0 }); return q; };
    // --- the track: a strip of setts between and beside the rails, the two rails flush in it, the groove beside each
    strip(-L.end, L.end, 0, 2.3, 0.025, 0x3b3b3a);         // (each layer at least 7 mm over the one under it: closer, the two flicker)
    for (const s of [-1, 1]) { strip(-L.end, L.end, s * 0.45, 0.07, 0.056, 0xa9aeb4); strip(-L.end, L.end, s * 0.37, 0.05, 0.048, 0x161616); }
    for (let al = -L.end + 1; al < L.end; al += 5) strip(al, al + 0.06, 0, 2.3, 0.032, 0x2a2a2a);          // joints across the setts
    for (const e of [-1, 1]) {                                                                                // a stop block at each end
      post(B(1.9, 0.5, 0.35), 0x3a3d42, e * (L.end - 0.2), 0, 0.25);
      post(B(1.9, 0.12, 0.37), YELLOW, e * (L.end - 0.2), 0, 0.5);
      env.addBlocker(pt(e * (L.end - 0.2), L.out).x, pt(e * (L.end - 0.2), L.out).z, mid.yaw, 0.95, 0.3, roadAt(e * L.end) + 0.6);
    }
    // --- where the side streets cross: a yellow box on the road, a warning sign facing each way the cars come
    for (const c of L.crossings) {
      for (const e of [-1, 1]) strip(c + e * L.crossHalf - 0.1, c + e * L.crossHalf + 0.1, 0, 3.4, 0.04, YELLOW);
      for (const s of [-1, 1]) strip(c - L.crossHalf, c + L.crossHalf, s * 1.6, 0.14, 0.04, YELLOW);
      for (let k = -3; k <= 3; k += 1.5) strip(c + k - 0.07, c + k + 0.07, 0, 3.2, 0.04, YELLOW);
      for (const e of [-1, 1]) {
        const off = 3.4, al = c + e * (L.crossHalf + 0.9);
        post(C(0.045, 2.5, 8), STEEL, al, off, 1.25);
        post(B(0.62, 0.62, 0.03), YELLOW, al, off, 2.25, { rz: Math.PI / 4, ry: Math.PI / 2 });
        post(B(0.36, 0.2, 0.035), 0x1a1a1a, al, off, 2.25, { ry: Math.PI / 2 });                             // the tram's outline on it
        post(B(0.5, 0.2, 0.03), 0xe9e9e6, al, off, 1.72, { ry: Math.PI / 2 });
        env.addBlocker(pt(al, L.out + off).x, pt(al, L.out + off).z, mid.yaw, 0.1, 0.1, roadAt(al) + 2.6);
      }
    }
    // --- the stops: a raised kerb on the pavement, a glass shelter with a bench, the stop's name, a lamp
    const signs2 = [];
    for (const st of L.stops) {
      const kmid = L.kerb - L.out + L.kerbW / 2;
      strip(st.al - L.stopHalf, st.al + L.stopHalf, kmid, L.kerbW, 0.3, 0x8f8c84);
      strip(st.al - L.stopHalf, st.al + L.stopHalf, L.kerb - L.out + 0.12, 0.24, 0.318, 0xd8c23a);          // the yellow edge
      for (const e of [-1, 1]) {                                                                              // the kerb's faces
        const A = pt(st.al + e * L.stopHalf, L.kerb), Bq = pt(st.al + e * L.stopHalf, L.kerb + L.kerbW), y = roadAt(st.al + e * L.stopHalf);
        parts.push({ geo: e > 0 ? quad([A.x, y - 0.3, A.z], [Bq.x, y - 0.3, Bq.z], [Bq.x, y + 0.3, Bq.z], [A.x, y + 0.3, A.z]) : quad([Bq.x, y - 0.3, Bq.z], [A.x, y - 0.3, A.z], [A.x, y + 0.3, A.z], [Bq.x, y + 0.3, Bq.z]), color: 0x7d7a73 });
      }
      for (let u = st.al - L.stopHalf; u < st.al + L.stopHalf - 0.01; u += STEP) {
        const u1 = Math.min(st.al + L.stopHalf, u + STEP);
        for (const [o, flip] of [[L.kerb, false], [L.kerb + L.kerbW, true]]) {
          const A = pt(u, o), Bq = pt(u1, o), ya = roadAt(u), yb = roadAt(u1);
          parts.push({ geo: flip ? quad([A.x, ya - 0.3, A.z], [Bq.x, yb - 0.3, Bq.z], [Bq.x, yb + 0.3, Bq.z], [A.x, ya + 0.3, A.z]) : quad([Bq.x, yb - 0.3, Bq.z], [A.x, ya - 0.3, A.z], [A.x, ya + 0.3, A.z], [Bq.x, yb + 0.3, Bq.z]), color: 0x7d7a73 });
        }
      }
      { const q = pt(st.al, L.kerb + L.kerbW / 2); env.addWalkable(q.x, q.z, mid.yaw, L.kerbW / 2, L.stopHalf, roadAt(st.al) + 0.3); }
      // the shelter: four posts, a roof, glass back and ends, a bench
      const sa = st.al + (st.al > 0 ? -1 : st.al < 0 ? 1 : 0) * 1.5, so = L.kerb - L.out + L.kerbW - 0.55;
      for (const dz of [-2, 2]) for (const dx of [0, -1.1]) post(B(0.07, 2.35, 0.07), 0x2a3140, sa + dz, so + dx, 0.3 + 1.175);
      post(B(1.5, 0.07, 4.5), 0x2a3140, sa, so - 0.55, 0.3 + 2.38);
      post(B(1.3, 0.03, 4.3), 0xcfd6dc, sa, so - 0.55, 0.3 + 2.43);
      post(B(0.03, 1.7, 3.9), 0xbfe0ee, sa, so + 0.02, 0.3 + 1.2, {}, panes);
      for (const dz of [-2, 2]) post(B(1.05, 1.7, 0.03), 0xbfe0ee, sa + dz, so - 0.55, 0.3 + 1.2, {}, panes);
      post(B(0.36, 0.06, 2.6), 0x6b4a2e, sa, so - 0.25, 0.3 + 0.46);
      for (const dz of [-1.1, 1.1]) post(B(0.3, 0.44, 0.06), 0x2a3140, sa + dz, so - 0.25, 0.3 + 0.22);
      { const q = pt(sa, L.kerb + L.kerbW - 0.5); env.addBlocker(q.x, q.z, mid.yaw, 0.12, 2.1, roadAt(sa) + 2.7); }
      // the stop's flag: a post with the name on a blue board, both faces
      const fa = st.al + (st.al >= 0 ? 1 : -1) * 4.2, fq = pt(fa, L.kerb + 0.45);
      post(C(0.04, 2.7, 8), STEEL, fa, L.kerb - L.out + 0.45, 0.3 + 1.35);
      for (const face of [0, Math.PI]) signs2.push({ x: fq.x, y: roadAt(fa) + 0.3 + 2.45, z: fq.z, yaw: mid.yaw + face, text: st.name });
      // a lamp over the kerb
      const la = st.al + (st.al >= 0 ? 1 : -1) * 6.4, lq = pt(la, L.kerb + L.kerbW - 0.3), ly = roadAt(la) + 0.3;
      post(C(0.06, 4.6, 8), 0x2a3140, la, L.kerb - L.out + L.kerbW - 0.3, 0.3 + 2.3);
      post(B(0.1, 0.08, 1.3), 0x2a3140, la, L.kerb - L.out + L.kerbW - 0.3 - 0.6, 0.3 + 4.56, { ry: Math.PI / 2 });
      post(B(0.3, 0.1, 0.5), 0xfff3c4, la, L.kerb - L.out + L.kerbW - 1.4, 0.3 + 4.5, { ry: Math.PI / 2 }, lit);
      { const q = pt(la, L.kerb + L.kerbW - 1.4); addLamp(q.x, ly + 4.4, q.z, { floor: ly, radius: 11, power: 1.1, color: 0xffe2b0 }); }
      env.addBlocker(lq.x, lq.z, mid.yaw, 0.1, 0.1, ly + 4.7);
    }
    // --- the wire: bracket poles on the pavement every 28 m (clear of the side streets), the contact wire from arm to arm
    const WIRE = 4.78, poles = [];
    for (let al = -L.end; al <= L.end + 0.01; al += 28) poles.push(L.crossings.some((c) => Math.abs(al - c) < L.crossHalf + 1.5) ? al + 6 : al);
    for (const al of poles) {
      const off = L.kerb - L.out + 0.22;
      post(C(0.09, 6.2, 10), 0x39424d, al, off, 3.1);
      post(C(0.13, 0.5, 10), 0x2a3140, al, off, 0.25);
      post(B(0.06, 0.06, off + 0.25), 0x39424d, al, off / 2 - 0.12, WIRE + 0.5, { ry: Math.PI / 2 });       // the arm out over the track
      bar(parts, V(pt(al, L.kerb + 0.22).x, roadAt(al) + 6.0, pt(al, L.kerb + 0.22).z), V(pt(al, L.out).x, roadAt(al) + WIRE + 0.53, pt(al, L.out).z), 0.02, 0x39424d);   // its stay
      post(C(0.03, 0.42, 6), 0x7a3b2e, al, 0, WIRE + 0.27);                                                 // the insulator the wire hangs from
      env.addBlocker(pt(al, L.kerb + 0.22).x, pt(al, L.kerb + 0.22).z, mid.yaw, 0.14, 0.14, roadAt(al) + 6.2);
    }
    for (let i = 0; i + 1 < poles.length; i++) {
      const A = pt(poles[i], L.out), Bq = pt(poles[i + 1], L.out);
      bar(parts, V(A.x, roadAt(poles[i]) + WIRE + 0.06, A.z), V(Bq.x, roadAt(poles[i + 1]) + WIRE + 0.06, Bq.z), 0.025, 0x2b2b2b);
    }
    const mesh = new THREE.Mesh(mergeParts(parts), PART_MAT);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'alaska-tram-street';
    const glow = new THREE.Mesh(mergeParts(lit), new THREE.MeshStandardMaterial({ color: 0xfff3c4, roughness: 0.4, emissive: 0xffe2b0, emissiveIntensity: 0 }));
    glow.name = 'alaska-tram-lamps';
    const glass = new THREE.Mesh(mergeParts(panes), COACH_GLASS);
    glass.name = 'alaska-tram-shelters';
    g.add(mesh, glow, glass);
    // the stop names (one small picture per name, shared by its two faces)
    for (const s of signs2) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const x = c.getContext('2d');
      x.fillStyle = hex(BLUE); x.fillRect(0, 0, 256, 64); x.strokeStyle = hex(YELLOW); x.lineWidth = 4; x.strokeRect(3, 3, 250, 58);
      x.fillStyle = hex(YELLOW); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 30px "Helvetica Neue", Arial, sans-serif'; x.fillText(s.text, 128, 34, 236);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.34), new THREE.MeshBasicMaterial({ map: tx }));
      m.position.set(s.x + Math.sin(s.yaw) * 0.03, s.y, s.z + Math.cos(s.yaw) * 0.03); m.rotation.y = s.yaw;
      g.add(m);
    }
    // --- the route the car runs on: not a railway track (nothing is drawn or graded for it)
    const line = { x: [], y: [], z: [] };
    for (let al = -L.end + 1.2; al <= L.end - 1.2 + 0.001; al += 1.25) { const q = pt(al, L.out); line.x.push(q.x); line.y.push(roadAt(al) + 0.066); line.z.push(q.z); }
    const table = new OpenTrack([], Math.max(64, Math.ceil((L.end * 2 - 2.4) / 1.25)), false, { polyline: line });
    TrackTable.allOpen.pop();
    table.name = 'anchorage-tram'; table.__alaskaRoute = true;
    const sOf = (al) => al + L.end - 1.2;                                    // metres along the route of a point of the line
    const car = buildAnchorageTram();
    const train = new Train('Anchorage Streetcar', table, [car], sOf(L.stops[0].al) + car.length / 2, { maxSpeed: 9 });
    train.addToScene(env.scene);
    const entry = { train, controller: null, permanent: true, dsAi: true, alaska: true, def: { id: 'anchorage-tram', name: 'Anchorage Streetcar', desc: 'Ship Creek – Depot – Downtown', color: '#f6c21c', cruise: L.speed } };
    env.trains.push(entry);
    group.add(g);
    const tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); };
    built = {
      g, glow, table, train, car, entry, sOf,
      // the shuttle: at a stop for `wait` seconds, then on to the next one
      at: 0, dir: 1, wait: 6, moving: false,
      stats: { tris: tris(g), carTris: tris(car.group), ms: Math.round(performance.now() - t0), poles: poles.length },
    };
    setNight(night);
  }

  function run(dt) {
    const b = built, tr = b.train;
    if (b.held) return;
    if (!b.moving) {
      b.wait -= dt;
      if (b.wait > 0) return;
      if (b.at + b.dir < 0 || b.at + b.dir >= L.stops.length) b.dir = -b.dir;
      b.at += b.dir; b.moving = true;
    }
    const target = b.sOf(L.stops[b.at].al) + b.car.length / 2, d = (target - tr.sFront) * b.dir;
    if (d <= 0.03) {
      tr.sFront = target; tr.v = 0; tr.place();
      b.moving = false;
      b.wait = (b.at === 0 || b.at === L.stops.length - 1) ? L.turn : L.dwell;
      return;
    }
    const want = Math.min(L.speed, Math.sqrt(2 * 0.7 * d) + 0.15);
    let v = Math.min(want, Math.abs(tr.v) + 0.6 * dt);
    if (v * dt > d) v = d / dt;
    tr.v = v * b.dir;
    tr.update(dt);
  }

  function setNight(k) {
    night = k;
    if (built) built.glow.material.emissiveIntensity = 1.6 * k;
    SALOON_MAT.emissiveIntensity = 0.25 + 1.5 * k;
    if (TRAM_INNER) TRAM_INNER.emissiveIntensity = 0.75 * k;
    TRAM_GLOW.opacity = 0.62 * k;
    if (built) { const w = built.car.group.getObjectByName('tram-night-windows'); if (w) w.visible = k > 0.03; }
  }

  const api = {
    group, line: L, sites: [],
    update(dt, viewer) {
      const d2 = (mid.x - viewer.x) * (mid.x - viewer.x) + (mid.z - viewer.z) * (mid.z - viewer.z);
      if (!built) { if (d2 < BUILD_R * BUILD_R) build(); return; }
      const show = d2 < HIDE_R * HIDE_R;
      if (built.g.visible !== show) { built.g.visible = show; for (const c of built.train.cars) c.group.visible = show; }
      if (show) run(Math.min(dt, 0.25));
    },
    setNight,
    buildNow() { if (!built) build(); },
    stats() { return built ? built.stats : null; },
    // (tests and pictures) stand the car at a stop (its id) or at a point of the line (metres from the depot);
    // hold() with nothing lets it run again
    hold(where) {
      if (!built) build();
      const b = built;
      if (where == null) { b.held = false; return; }
      const i = L.stops.findIndex((q) => q.id === where), al = i >= 0 ? L.stops[i].al : +where;
      if (i >= 0) b.at = i;
      b.held = true; b.moving = false; b.wait = L.dwell;
      b.train.sFront = b.sOf(al) + b.car.length / 2; b.train.v = 0; b.train.place();
    },
    // (tests) where the car is, and how far the line is from the railway
    state() {
      if (!built) return null;
      const p = built.car.group.position, s = T.closestS(p.x, p.z); T.posAt(s, _p);
      return { at: L.stops[built.at].id, moving: built.moving, v: built.train.v, s: built.train.sFront, x: p.x, y: p.y, z: p.z, fromMain: Math.hypot(p.x - _p.x, p.z - _p.z), road: env.groundAt(p.x, p.z) + 0.12 };
    },
  };
  return api;
}
