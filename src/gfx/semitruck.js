// gfx/semitruck.js — 18-wheelers: a TESLA SEMI and a classic long-nose DIESEL tractor, and the trailers they pull
// (the owner, 9 Dec 2026: "Volt Motors to now have trucks that the bigger companies use to get their material around ...
// gas trucks for some items ... the trucks should look like what you think of when you hear that word").
//
// Real sizes. Volt Motors Semi: a day cab 2.6 m wide and 4.0 m tall, one smooth bullet from the bumper up over the
// windscreen to the roof, the glass wrapped round a middle seat, no grille, thin lamps, skirts over three axles.
// The diesel is the American long-nose (a Heavy Truck 389 in shape): a long square hood behind an upright chrome grille,
// round lamps on separate wings, a narrow cab with a split screen and a visor, a tall sleeper, twin chrome stacks, air
// cleaners, polished tanks and a chrome bumper. Trailers are 53 ft (16.15 m long, 2.6 m wide, 4.1 m high): a dry van,
// a reefer (the cooling unit on its nose) or a skeleton chassis carrying a 40 ft container.
//
//   buildSemi({ kind: 'tesla' | 'diesel', color, accent, trailer: 'van' | 'reefer' | 'container' | null,
//               livery: { color, text, fg, bg, stripe, art }, lod, fixed })   art: 'Rosso Racing' = the Rosso Racing truck (FERRARI_RIG), 'alpine' = the Blue Pink Racing truck (ALPINE_RIG)
//     -> { group, tractor, trailer, wheels, hitch, axle, length, setBend(a), place(at, s) }
//   group: front toward +z, y = 0 at the road, the ORIGIN IS THE KINGPIN (where the trailer pivots on the tractor).
//   tractor, trailer: the two parts, both children of group; setBend(a) turns the trailer about the kingpin (radians).
//   place(at, s): at(s) -> { x, y, z } on a path; puts the kingpin at s, the tractor's nose along the path ahead and
//                 the trailer's wheels on the path behind (so it cuts corners as a real one does).
//   wheels: every wheel mesh (turn them with rotation.x); fixed: true merges them (parked trucks); lod: a lighter body.
//   hitch: kingpin to the steer axle (m); axle: kingpin back to the middle of the trailer's axles (m).
// Look at them in dev/lab.html?m=semi&v=q|side|front|rear|top (&k=tesla,diesel &t=van|reefer|container).
import * as THREE from 'three';
import { drawAmazonMark, AMZ } from './amazonmark.js';
import { Bake } from './f1car.js';
import { ROADCAR_PAINT, ROADCAR_TRIM } from './roadcar.js';

const CHROME_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.16, envMapIntensity: 1.4 });
const LAMP_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const BODY_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.1 });     // trailer sides (painted sheet, not car gloss)
const GLASS = 0x10161d, BLK = 0x17181b, RUB = 0x1f2022, CHR = 0xd9dce0, AMBER = 0xffa51e, RED = 0xff2a18, HEAD = 0xfdfbf0, STEEL = 0x8b9097, GREY = 0x55595f;
const WR = 0.52;                 // a truck tyre: 1.04 m across (295/75 R22.5)
const _m = new THREE.Matrix4();
const cyl = (r, len, seg = 18) => new THREE.CylinderGeometry(r, r, len, seg);
const along = (b, r, len, color, x, y, z, seg) => b.add(cyl(r, len, seg), color, _m.makeRotationX(Math.PI / 2).setPosition(x, y, z));     // a cylinder lying along z
const across = (b, r, len, color, x, y, z, seg) => b.add(cyl(r, len, seg), color, _m.makeRotationZ(Math.PI / 2).setPosition(x, y, z));    // lying along x
const upright = (b, r, len, color, x, y, z, seg) => b.add(cyl(r, len, seg), color, _m.makeTranslation(x, y, z));

// ------------------------------------------------------------------ a smooth body through cross-sections
// As loft() in f1car.js (stations [z, halfW, halfH, yCentre, squareness, xCentre]; paint(x, y, z, u) gives each little panel
// one flat colour; u is how far round the section it is: 0 at the +x side, 0.25 over the top, 0.5 at the -x side) but the points are spaced EVENLY round each section. On a squarish section f1car's loft crowds its
// points into the corners, which leaves panels half a metre tall on a truck's flat sides and a saw-tooth edge wherever
// two colours meet. Sections are cut every 6 cm along z.
const _col = new THREE.Color();
function ring(st, seg) {
  const N = 240, p = 2 / (st[4] || 2.4), pts = [], cum = [0];
  for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pts.push([(st[5] || 0) + st[1] * Math.sign(c) * Math.pow(Math.abs(c), p), st[3] + st[2] * Math.sign(s) * Math.pow(Math.abs(s), p)]); if (k) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); }
  const out = [], L = cum[N] || 1; let j = 0;
  for (let k = 0; k <= seg; k++) { const d = k / seg * L; while (j < N - 1 && cum[j + 1] < d) j++; const t = (d - cum[j]) / ((cum[j + 1] - cum[j]) || 1); out.push([pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t]); }
  return out;
}
function loft(stationsIn, paint, { seg = 18, capFront = null, capBack = null, step = 0.06 } = {}) {
  const D = [0, 0, 0, 0, 2.4, 0], stations = [];
  for (let i = 0; i < stationsIn.length - 1; i++) { const a = stationsIn[i], b = stationsIn[i + 1], m = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / step)); for (let k = 0; k < m; k++) { const t = k / m; stations.push(D.map((d, j) => (a[j] ?? d) + ((b[j] ?? d) - (a[j] ?? d)) * t)); } }
  stations.push(D.map((d, j) => stationsIn[stationsIn.length - 1][j] ?? d));
  const n = stations.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) for (const [x, y] of ring(stations[i], seg)) pos.push(x, y, stations[i][0]);
  // sections run from the back to the front or the other way: wind the faces so they look outward either way
  const fwd = stations[n - 1][0] > stations[0][0];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * (seg + 1) + k, b = a + seg + 1; if (fwd) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const caps = [];
  for (const [cap, i, front] of [[capFront, fwd ? n - 1 : 0, true], [capBack, fwd ? 0 : n - 1, false]]) {
    if (cap == null) continue;
    const st = stations[i], c0 = pos.length / 3, r = ring(st, seg);
    pos.push(st[5] || 0, st[3], st[0]); for (const [x, y] of r) pos.push(x, y, st[0]);
    for (let k = 0; k < seg; k++) { if (front) idx.push(c0, c0 + 1 + k, c0 + 2 + k); else idx.push(c0, c0 + 2 + k, c0 + 1 + k); }
    caps.push([idx.length - seg * 3, cap]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const f = g.toNonIndexed(), P = f.attributes.position.array, C = new Float32Array(P.length), body = (n - 1) * seg * 6;
  for (let t = 0; t < body; t += 6) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 6; k++) { x += P[(t + k) * 3]; y += P[(t + k) * 3 + 1]; z += P[(t + k) * 3 + 2]; }
    _col.set(paint(x / 6, y / 6, z / 6, ((t / 6) % seg + 0.5) / seg));
    for (let k = 0; k < 6; k++) { C[(t + k) * 3] = _col.r; C[(t + k) * 3 + 1] = _col.g; C[(t + k) * 3 + 2] = _col.b; }
  }
  for (const [at, cap] of caps) { _col.set(cap); for (let v = at; v < at + seg * 3; v++) { C[v * 3] = _col.r; C[v * 3 + 1] = _col.g; C[v * 3 + 2] = _col.b; } }
  f.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.dispose();
  return f;
}

// ------------------------------------------------------------------ wheels
// one wheel as a lathe about x: side +1 faces +x. style: 'steer' (the hub stands out), 'dual' (two tyres, the hub deep in),
// 'cover' (Volt Motors's smooth aero disc). Made at radius WR.
const _wheels = new Map();
function wheelGeo(style, side, lod) {
  const key = style + side + (lod ? 'l' : '');
  if (_wheels.has(key)) return _wheels.get(key);
  const b = new Bake(), SEG = lod ? 10 : 22, rot = new THREE.Matrix4().makeRotationZ(-Math.PI / 2);
  const lathe = (pts, color) => b.add(new THREE.LatheGeometry((side > 0 ? pts : pts.map(([r, x]) => [r, -x]).reverse()).map(([r, x]) => new THREE.Vector2(r, x)), SEG), color, rot);
  const tyre = (x0, x1) => lathe([[0.3, x0], [0.47, x0], [WR - 0.02, x0 + 0.03], [WR, x0 + 0.07], [WR, x1 - 0.07], [WR - 0.02, x1 - 0.03], [0.47, x1], [0.3, x1]], RUB);
  const rim = style === 'cover' ? 0xc8ccd1 : 0xe4e6e8;
  if (style === 'dual') {
    tyre(-0.31, -0.02); tyre(0.02, 0.31);
    lathe([[0.3, 0.3], [0.27, 0.2], [0.2, 0.06], [0.12, 0.05], [0.1, 0.12], [0, 0.12]], rim);          // the dished outer wheel, hub deep inside
    lathe([[0, -0.3], [0.3, -0.3]], BLK);
  } else {
    tyre(-0.15, 0.15);
    if (style === 'cover') lathe([[0.3, 0.14], [0.29, 0.155], [0.1, 0.17], [0, 0.17]], rim);            // a smooth aero cover
    else lathe([[0.3, 0.14], [0.27, 0.1], [0.22, 0.09], [0.17, 0.16], [0.11, 0.21], [0.06, 0.22], [0, 0.22]], rim);   // the steer hub stands proud
    lathe([[0, -0.15], [0.3, -0.15]], BLK);
    if (!lod && style === 'steer') for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; b.box(0.03, 0.03, 0.03, 0xb9bcc1, side * 0.115, Math.cos(a) * 0.2, Math.sin(a) * 0.2); }
  }
  const g = b.geometry(); _wheels.set(key, g); return g;
}
// axles: [[z, style]]; track: where the tyre's middle is from the truck's middle
function addWheels(host, list, axles, track, lod, fixedBake) {
  for (const [z, style] of axles) for (const s of [1, -1]) {
    const x = s * (style === 'dual' ? track - 0.14 : track);
    if (fixedBake) { fixedBake.add(wheelGeo(style, s, lod).clone(), 0, _m.makeTranslation(x, WR, z)); continue; }
    const w = new THREE.Mesh(wheelGeo(style, s, lod), ROADCAR_TRIM); w.position.set(x, WR, z); w.castShadow = true; host.add(w); list.push(w);
  }
}
const mesh = (bake, mat, shadow = true) => { const m = new THREE.Mesh(bake.geometry ? bake.geometry() : bake, mat); m.castShadow = shadow; m.receiveShadow = true; return m; };
const inDisc = (z, y, cz, r) => (z - cz) * (z - cz) + (y - WR) * (y - WR) < r * r;

// ------------------------------------------------------------------ the Volt Motors Semi (built about its own middle; KING is the kingpin)
const TESLA = { king: -2.55, steer: 2.3, drive: [-1.9, -3.2], front: 3.5, rear: -3.95 };
function teslaTractor(color, accent, lod, fixed) {
  const g = new THREE.Group(), trim = new Bake(), lamps = new Bake(), wheels = [];
  const seg = lod ? 28 : 72, HW = 1.29;
  // the cab: one bullet from the bumper up over the screen to the roof. Stations [z, halfW, halfH, yCentre, squareness]
  const cab = [[-0.75, HW, 1.79, 2.21, 5.5], [0.3, HW, 1.79, 2.21, 5.5], [1.0, HW - 0.01, 1.66, 2.08, 5.2], [1.8, HW - 0.03, 1.36, 1.8, 4.8], [2.5, HW - 0.06, 1.02, 1.47, 4.4],
    [3.0, HW - 0.12, 0.74, 1.2, 4], [3.3, HW - 0.24, 0.52, 1.0, 3.6], [3.5, HW - 0.5, 0.3, 0.84, 3]];
  const paintCab = (x, y, z, u) => {
    const ax = Math.abs(x);
    if (y < 0.62) return BLK;
    if (z > 3.05 && y < 0.92 && ax < 0.7) return 0x24262a;                                           // the low air intake in the nose                                                                         // the black skirt and bumper lip
    // the glass, cut along the body's own lines so its edges are clean: from just under the belt on one side, over the
    // top, to the other side. Ahead of the driver that is the screen; behind, the roof is paint and only the sides are glass.
    const side = u > 0.985 || u < 0.092 || (u > 0.408 && u < 0.515), over = u >= 0.092 && u <= 0.408;
    if (z > 0.2 && z < 2.82 && (side || (over && z > 1.12))) return ax > 1.0 && z > 1.0 && z < 1.12 ? BLK : GLASS;
    if (accent != null && y > 1.42 && y < 1.5 && z < 2.7) return accent;
    return color;
  };
  g.add(mesh(loft(cab, paintCab, { seg, capBack: color, capFront: BLK }), ROADCAR_PAINT));
  // the back half: fairings over the drive wheels, a low deck between them with the fifth wheel
  const tail = [[-0.75, HW, 0.5, 1.02, 7], [-3.75, HW, 0.5, 1.02, 7], [TESLA.rear, HW - 0.04, 0.44, 1.0, 6]];
  const paintTail = (x, y, z) => {
    if (y < 0.66) return BLK;
    for (const dz of TESLA.drive) if (Math.abs(x) > 0.9 && inDisc(z, y, dz, 0.61) && y < 1.1) return BLK;
    if (Math.abs(x) < 0.95 && y > 1.4) return GREY;                                                   // the deck plate
    return color;
  };
  g.add(mesh(loft(tail, paintTail, { seg: lod ? 12 : 20, capBack: BLK }), ROADCAR_PAINT));
  // the cab's back wall fairing: the two side wings that close the gap to the trailer, and the roof lip
  for (const s of [1, -1]) trim.box(0.06, 2.3, 0.5, color, s * (HW - 0.03), 2.75, -0.98);
  trim.box(2.5, 0.06, 0.5, color, 0, 3.96, -0.98);
  // fifth wheel, air lines, steps
  across(trim, 0.42, 0.06, BLK, 0, 1.56, TESLA.king, 20); trim.box(0.9, 0.05, 1.0, BLK, 0, 1.54, TESLA.king);
  trim.box(0.5, 0.9, 0.08, BLK, 0, 2.0, -0.8);
  for (const s of [1, -1]) { trim.box(0.05, 0.03, 0.5, STEEL, s * (HW + 0.01), 0.72, 1.15); trim.box(0.05, 0.03, 0.5, STEEL, s * (HW + 0.01), 1.1, 1.15); }
  // the front wheel arch: a black lip standing just off the body
  for (const sd of [1, -1]) trim.add(new THREE.RingGeometry(0.55, 0.68, 28, 1, 0, Math.PI), BLK, _m.makeRotationY(sd * Math.PI / 2).setPosition(sd * 1.243, WR, TESLA.steer));
  // camera wings in place of mirrors
  for (const s of [1, -1]) { trim.box(0.34, 0.05, 0.1, BLK, s * (HW + 0.12), 2.9, 1.55); trim.box(0.08, 0.14, 0.2, BLK, s * (HW + 0.3), 2.9, 1.55); }
  // lamps: a thin white blade each side of the nose, amber markers on the roof edge, red blades at the back
  for (const s of [1, -1]) {
    lamps.box(0.46, 0.05, 0.05, HEAD, s * 0.62, 1.2, 3.31, 0.32, s * 0.5, 0);
    lamps.box(0.2, 0.035, 0.05, HEAD, s * 0.7, 1.11, 3.33, 0.32, s * 0.5, 0);
    lamps.box(0.04, 0.5, 0.05, RED, s * (HW - 0.12), 1.0, TESLA.rear - 0.01);
    lamps.box(0.03, 0.05, 0.16, AMBER, s * (HW + 0.002), 1.3, 0.2); lamps.box(0.03, 0.05, 0.16, AMBER, s * (HW + 0.002), 1.3, -3.0);
  }
  for (let k = -2; k <= 2; k++) lamps.box(0.1, 0.03, 0.04, AMBER, k * 0.32, 3.99, 0.25);
  const fb = fixed ? trim : null;
  addWheels(g, wheels, [[TESLA.steer, 'cover'], ...TESLA.drive.map((z) => [z, 'dual'])], 1.06, lod, fb);
  g.add(mesh(trim, ROADCAR_TRIM), mesh(lamps, LAMP_MAT, false));
  return { g, wheels, T: TESLA };
}

// ------------------------------------------------------------------ the long-nose diesel
const DIESEL = { king: -3.25, steer: 2.75, drive: [-2.6, -3.9], front: 3.8, rear: -4.55 };
function dieselTractor(color, accent, lod, fixed) {
  const g = new THREE.Group(), trim = new Bake(), chrome = new Bake(), lamps = new Bake(), wheels = [];
  const seg = lod ? 12 : 22, stripe = accent ?? 0xf2f2f2;
  // the hood: long and square, a little narrower at the grille
  const paintHood = (x, y, z) => (Math.abs(y - 1.62) < 0.045 && Math.abs(x) > 0.5 ? stripe : y > 2.0 && Math.abs(x) < 0.035 && z < 3.3 ? CHR : color);   // a bright strip down the middle of the top
  g.add(mesh(loft([[1.15, 0.66, 0.56, 1.56, 7], [2.4, 0.63, 0.55, 1.55, 7], [3.42, 0.58, 0.53, 1.53, 7], [3.5, 0.56, 0.52, 1.52, 7]], paintHood, { seg, capFront: BLK }), ROADCAR_PAINT));
  // the grille: an upright chrome surround, dark behind, fine bars
  chrome.box(1.12, 1.06, 0.07, CHR, 0, 1.53, 3.52); trim.box(0.96, 0.9, 0.02, 0x0c0d0f, 0, 1.53, 3.565);
  for (let k = -5; k <= 5; k++) chrome.box(0.022, 0.9, 0.02, CHR, k * 0.085, 1.53, 3.575);
  chrome.box(0.3, 0.07, 0.03, 0xb3121b, 0, 2.1, 3.56);                                              // the red badge on the crown
  // the wings over the steer wheels: an arch each side, with the round lamps standing on them
  for (const s of [1, -1]) {
    const wing = []; for (let k = 0; k <= 8; k++) { const t = k / 8, z = DIESEL.steer - 0.86 + t * 1.72, yy = WR + Math.sqrt(Math.max(0.02, 0.72 * 0.72 - (z - DIESEL.steer) * (z - DIESEL.steer))) * 0.98; wing.push([z, 0.27, 0.05, yy + 0.02, 5, s * 1.0]); }
    g.add(mesh(loft(wing, () => color, { seg: lod ? 8 : 12, capFront: color, capBack: color }), ROADCAR_PAINT));
    trim.box(0.5, 0.36, 0.05, color, s * 0.86, 1.02, 1.9);                                           // the wing's back skirt
    along(chrome, 0.14, 0.24, CHR, s * 0.86, 1.43, 3.42, 16); lamps.add(cyl(0.115, 0.02, 16), HEAD, _m.makeRotationX(Math.PI / 2).setPosition(s * 0.86, 1.43, 3.545));
    chrome.box(0.06, 0.2, 0.06, CHR, s * 0.86, 1.25, 3.42);
    lamps.box(0.1, 0.06, 0.03, AMBER, s * 1.05, 1.22, 3.5);
    // the air cleaner beside the hood, the stack behind the cab, the tank and steps under the door
    upright(chrome, 0.2, 0.62, CHR, s * 0.9, 1.92, 1.42, 18); upright(chrome, 0.21, 0.04, 0x9ea2a8, s * 0.9, 2.25, 1.42, 18);
    upright(chrome, 0.085, 2.5, CHR, s * 1.2, 2.9, -0.42, 14); upright(chrome, 0.13, 1.0, 0xb9bcc1, s * 1.2, 2.0, -0.42, 14);   // stack and its heat shield
    chrome.add(cyl(0.085, 0.3, 14), CHR, _m.makeRotationX(-0.5).setPosition(s * 1.2, 4.24, -0.5));  // the turned-out tip
    along(chrome, 0.33, 1.45, CHR, s * 0.92, 0.8, 0.45, 20);
    for (const z of [-0.1, 0.45, 1.0]) along(trim, 0.335, 0.05, 0x8d9096, s * 0.92, 0.8, z, 20);     // tank straps
    trim.box(0.3, 0.03, 0.5, STEEL, s * 1.14, 0.62, 0.9); trim.box(0.3, 0.03, 0.5, STEEL, s * 1.14, 1.0, 0.9);
    // mirrors on long arms, the air horn, the cab's marker lamps
    trim.box(0.04, 0.5, 0.04, CHR, s * 1.3, 2.35, 1.1); chrome.box(0.05, 0.42, 0.2, CHR, s * 1.42, 2.4, 1.1); trim.box(0.3, 0.03, 0.03, CHR, s * 1.22, 2.6, 1.1); trim.box(0.3, 0.03, 0.03, CHR, s * 1.22, 2.15, 1.1);
    along(chrome, 0.04, 0.6, CHR, s * 0.5, 3.07, 0.6, 10); along(chrome, 0.08, 0.1, CHR, s * 0.5, 3.07, 0.93, 12);
    lamps.box(0.04, 0.5, 0.05, RED, s * 0.5, 1.05, DIESEL.rear + 0.0); trim.box(0.62, 0.7, 0.03, BLK, s * 0.92, 0.55, DIESEL.rear + 0.2);   // tail lamp bar, mudflap
    chrome.box(0.5, 0.06, 0.02, CHR, s * 0.92, 0.3, DIESEL.rear + 0.185);
  }
  // the chrome bumper, tow hooks, the frame
  chrome.box(2.5, 0.36, 0.12, CHR, 0, 0.66, 3.74); for (const s of [1, -1]) chrome.box(0.3, 0.36, 0.3, CHR, s * 1.14, 0.66, 3.62, 0, s * 0.5, 0);
  for (const s of [1, -1]) trim.box(0.12, 0.28, 8.1, 0x1b1c1f, s * 0.43, 0.9, -0.5);
  // the cab: narrow, upright, a split screen under a visor
  const paintCab = (x, y, z) => {
    if (Math.abs(x) > 0.9 && y > 2.0 && y < 2.68 && z > 0.05 && z < 0.95) return GLASS;              // the door glass
    if (Math.abs(x) > 0.9 && z > 0.02 && z < 0.06 && y < 2.75) return BLK;                           // the door's back edge
    if (Math.abs(y - 1.62) < 0.045) return stripe;
    return color;
  };
  g.add(mesh(loft([[-0.4, 1.1, 1.0, 2.0, 6], [1.0, 1.1, 1.0, 2.0, 6], [1.15, 1.08, 0.98, 2.0, 6]], paintCab, { seg, capFront: color, capBack: color }), ROADCAR_PAINT));
  for (const s of [1, -1]) trim.box(0.92, 0.6, 0.03, GLASS, s * 0.5, 2.36, 1.16);                    // the two flat panes of the screen
  trim.box(0.06, 0.62, 0.035, color, 0, 2.36, 1.165);
  chrome.box(2.2, 0.05, 0.42, CHR, 0, 2.78, 1.3, 0.35, 0, 0);                                        // the visor
  for (let k = -2; k <= 2; k++) lamps.box(0.09, 0.05, 0.07, AMBER, k * 0.42, 3.03, 1.02);
  chrome.box(0.16, 0.05, 0.05, CHR, 1.12, 1.85, 0.5); chrome.box(0.16, 0.05, 0.05, CHR, -1.12, 1.85, 0.5);   // door handles
  // the sleeper: taller and wider than the cab, a small window, a roof fairing sloped up from the cab
  const paintSl = (x, y, z) => (Math.abs(x) > 1.0 && y > 2.5 && y < 2.9 && z > -1.5 && z < -1.0 ? GLASS : Math.abs(y - 1.62) < 0.045 ? stripe : y < 1.08 ? BLK : color);
  g.add(mesh(loft([[-2.25, 1.22, 1.4, 2.4, 6], [-0.75, 1.22, 1.4, 2.4, 6], [-0.42, 1.2, 1.3, 2.3, 6]], paintSl, { seg, capFront: color, capBack: color }), ROADCAR_PAINT));
  // fifth wheel and the deck plate over the drive axles
  across(trim, 0.45, 0.07, BLK, 0, 1.22, DIESEL.king, 20); trim.box(1.0, 0.08, 1.1, BLK, 0, 1.14, DIESEL.king); trim.box(0.9, 0.03, 1.2, STEEL, 0, 1.06, -2.5);
  const fb = fixed ? trim : null;
  addWheels(g, wheels, [[DIESEL.steer, 'steer'], ...DIESEL.drive.map((z) => [z, 'dual'])], 1.04, lod, fb);
  g.add(mesh(trim, ROADCAR_TRIM), mesh(chrome, CHROME_MAT), mesh(lamps, LAMP_MAT, false));
  return { g, wheels, T: DIESEL };
}

// ------------------------------------------------------------------ trailers (origin: the kingpin, on the road; the trailer runs back along -z)
const TRL = { nose: 1.0, len: 16.15, hw: 1.3, deck: 1.32, top: 4.1, axles: [-11.2, -12.5], legs: -2.4 };
const _tex = new Map();
// the livery's words, drawn once per livery: a wide picture for the trailer's side
// a Formula 1 car seen from the side, drawn on a canvas: nose to the left (to the right when flip), wheels standing on
// the line y, w pixels long. Metres inside (the car is 5.6 m long), so every part keeps its real proportion.
export function drawF1Side(g, x, y, w, { flip = false, body = '#dc0000', dark = '#16171a', trim = '#ffffff', number = '16' } = {}) {
  const s = w / 5.6;
  g.save(); g.translate(flip ? x + w : x, y); g.scale(flip ? -s : s, -s); g.lineJoin = 'round'; g.lineCap = 'round';
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.closePath(); g.fillStyle = fill; g.fill(); };
  // the floor and the plank, the front wing (three flaps and its end plate), the rear wing
  poly([[1.35, 0.06], [4.95, 0.06], [5.05, 0.2], [1.5, 0.16]], dark);
  poly([[0.0, 0.07], [0.62, 0.07], [0.62, 0.13], [0.0, 0.13]], dark);
  poly([[0.02, 0.13], [0.5, 0.13], [0.56, 0.3], [0.3, 0.33], [0.02, 0.2]], body);
  g.strokeStyle = dark; g.lineWidth = 0.03; for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(0.1 + k * 0.1, 0.16 + k * 0.03); g.lineTo(0.52, 0.2 + k * 0.035); g.stroke(); }
  poly([[4.78, 0.42], [5.5, 0.42], [5.5, 1.0], [4.72, 1.0], [4.86, 0.7]], body);
  poly([[4.74, 0.93], [5.5, 0.93], [5.5, 1.0], [4.72, 1.0]], dark); poly([[4.95, 0.47], [5.42, 0.47], [5.42, 0.55], [4.95, 0.55]], dark);
  poly([[4.6, 0.3], [4.95, 0.3], [5.0, 0.48], [4.7, 0.5]], dark);
  // the body: nose, the cockpit's rim, the air box over the driver's head, the engine cover falling to the tail
  poly([[0.14, 0.2], [0.16, 0.28], [1.2, 0.5], [1.9, 0.63], [2.12, 0.6], [2.2, 0.55], [2.72, 0.55], [2.8, 0.76], [2.92, 0.99], [3.12, 1.0], [3.5, 0.84], [4.3, 0.56], [4.95, 0.44], [4.95, 0.2], [4.8, 0.15], [1.7, 0.15], [1.25, 0.22], [0.6, 0.2]], body);
  poly([[2.93, 0.9], [3.1, 0.9], [3.1, 0.99], [2.93, 0.98]], dark);                                              // the air intake
  poly([[3.2, 0.96], [4.5, 0.6], [4.5, 0.53], [3.5, 0.84]], body);                                               // the engine cover's fin
  // the side pod: its inlet, a lighter top edge, the under-cut
  poly([[2.35, 0.2], [2.38, 0.56], [3.3, 0.6], [4.4, 0.36], [4.5, 0.2]], body);
  poly([[2.3, 0.3], [2.42, 0.3], [2.46, 0.56], [2.34, 0.56]], dark);
  g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 0.025; g.beginPath(); g.moveTo(2.46, 0.3); g.quadraticCurveTo(3.4, 0.32, 4.5, 0.22); g.stroke();
  g.strokeStyle = trim; g.lineWidth = 0.05; g.beginPath(); g.moveTo(1.3, 0.44); g.lineTo(1.95, 0.56); g.stroke(); g.beginPath(); g.moveTo(3.3, 0.72); g.lineTo(4.4, 0.47); g.stroke();
  // the driver's helmet and the halo over it, the mirror, a camera on the air box
  g.fillStyle = '#ffd400'; g.beginPath(); g.arc(2.47, 0.68, 0.135, 0, Math.PI * 2); g.fill(); poly([[2.34, 0.66], [2.47, 0.66], [2.47, 0.73], [2.36, 0.73]], dark);
  g.strokeStyle = dark; g.lineWidth = 0.06; g.beginPath(); g.moveTo(1.95, 0.63); g.quadraticCurveTo(2.3, 0.9, 2.86, 0.84); g.stroke();
  poly([[2.16, 0.66], [2.3, 0.66], [2.3, 0.74], [2.16, 0.74]], body); poly([[3.0, 1.0], [3.14, 1.0], [3.14, 1.05], [3.0, 1.05]], dark);
  poly([[1.55, 0.36], [1.85, 0.36], [1.85, 0.5], [1.55, 0.46]], '#ffd400');                                       // a yellow badge on the nose
  // the wheels: tyre, a yellow band on its wall, the wheel cover
  for (const wx of [1.02, 4.42]) {
    g.fillStyle = '#101113'; g.beginPath(); g.arc(wx, 0.36, 0.36, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffd400'; g.lineWidth = 0.03; g.beginPath(); g.arc(wx, 0.36, 0.285, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#2b2d31'; g.beginPath(); g.arc(wx, 0.36, 0.22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8d9299'; g.beginPath(); g.arc(wx, 0.36, 0.05, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  if (number) { g.save(); g.fillStyle = trim; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(s * 0.26)}px "Arial Black", Verdana, sans-serif`; g.fillText(number, flip ? x + w - 3.85 * s : x + 3.85 * s, y - 0.4 * s); g.restore(); }
}
// the Rosso Racing 18-wheeler's side: the name in white on red, and the red Formula 1 car on a white panel (the owner, 9 Dec
// 2026: "a special Rosso Racing 18 wheeler with a picture of the Rosso Racing F-1 car on the side"). The car's nose points to the
// truck's front on both sides (flip).
function ferrariSide(g, L) {
  const X = (v) => (L.flip ? 2048 - v : v), red = L.bg || '#dc0000';
  g.fillStyle = red; g.fillRect(0, 0, 2048, 512);
  g.fillStyle = '#ffffff'; g.beginPath(); for (const [px, py] of [[70, 36], [1420, 36], [1330, 452], [20, 452]]) g.lineTo(X(px), py); g.closePath(); g.fill();
  g.fillStyle = '#ffd400'; g.fillRect(0, 474, 2048, 14); g.fillStyle = '#111214'; g.fillRect(0, 488, 2048, 24);
  drawF1Side(g, L.flip ? 2048 - 80 - 1240 : 80, 420, 1240, { flip: !!L.flip, body: red });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffd400'; g.font = 'italic 700 74px "Segoe UI", Verdana, sans-serif'; g.fillText('racing team', X(1725), 120);
  g.fillStyle = '#ffffff'; g.font = '900 132px "Arial Black", "Segoe UI", Verdana, sans-serif'; g.fillText('Rosso Racing', X(1725), 240);
  g.font = '700 40px "Segoe UI", Verdana, sans-serif'; g.fillText(L.sub || 'RACE TEAM LOGISTICS', X(1725), 370);
}
// the Blue Pink Racing 18-wheeler's side (the owner, 11 Dec 2026: the Blue Pink Racing Warehouse "works just like the Rosso Racing warehouse"): deep
// blue, a band of white snowy peaks along the bottom edged in pink, the blue Blue Pink Racing car on a white panel, the name in white
function alpineSide(g, L) {
  const X = (v) => (L.flip ? 2048 - v : v), navy = L.bg || '#0b1f45';
  g.fillStyle = navy; g.fillRect(0, 0, 2048, 512);
  // the mountains: white peaks with a pink edge along the bottom of the box
  const peaks = (y0, amp, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 2048; x += 128) g.lineTo(x, y0 - (Math.floor(x / 128) % 2 ? amp : 0)); g.lineTo(2048, 512); g.closePath(); g.fill(); };
  peaks(470, 70, '#ff87bc'); peaks(482, 64, '#f6f8fc'); g.fillStyle = '#0090ff'; g.fillRect(0, 496, 2048, 16);
  g.fillStyle = '#f6f8fc'; g.beginPath(); for (const [px, py] of [[70, 36], [1420, 36], [1350, 400], [30, 400]]) g.lineTo(X(px), py); g.closePath(); g.fill();
  g.fillStyle = '#ff87bc'; g.beginPath(); for (const [px, py] of [[1420, 36], [1446, 36], [1376, 400], [1350, 400]]) g.lineTo(X(px), py); g.closePath(); g.fill();
  drawF1Side(g, L.flip ? 2048 - 80 - 1240 : 80, 380, 1240, { flip: !!L.flip, body: '#0090ff', dark: '#0b1f45', trim: '#ff87bc', number: '10' });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ff87bc'; g.font = 'italic 700 64px "Segoe UI", Verdana, sans-serif'; g.fillText('BWT', X(1725), 110);
  g.fillStyle = '#ffffff'; g.font = 'italic 900 140px "Arial Black", "Segoe UI", Verdana, sans-serif'; g.fillText('ALPINE', X(1725), 225);
  g.font = '700 38px "Segoe UI", Verdana, sans-serif'; g.fillText(L.sub || 'F1 TEAM LOGISTICS', X(1725), 340);
}
export const AMAZON_RIG = { kind: 'tesla', color: 0xf1f2f3, trailer: 'van', livery: { color: 0xf4f5f6, bg: '#f4f5f6', text: 'amazon', art: 'amazon' } };
export const ALPINE_RIG = { kind: 'diesel', color: 0x0090ff, accent: 0x0b1f45, trailer: 'van', livery: { color: 0x0b1f45, bg: '#0b1f45', text: 'ALPINE', fg: '#ffffff', art: 'alpine', sub: 'ASPEN WAREHOUSE' } };
export const FERRARI_RIG = { kind: 'diesel', color: 0xdc0000, accent: 0x1a1b1e, trailer: 'van', livery: { color: 0xdc0000, bg: '#dc0000', text: 'Rosso Racing', fg: '#ffffff', art: 'Rosso Racing', sub: 'SAN ANTONIO WAREHOUSE' } };
function liveryTex(L) {
  const key = [L.text, L.fg, L.bg, L.stripe, L.sub, L.art, L.flip ? 1 : 0].join('|');
  if (_tex.has(key)) return _tex.get(key);
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d');
  if (L.art === 'amazon') {                                  // an River Shop trailer: white, the smile and "prime", a blue band (amazonmark.js)
    g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, 2048, 512); g.fillStyle = AMZ.prime; g.fillRect(0, 440, 2048, 40);
    drawAmazonMark(g, 740, 250, 1100, { color: AMZ.ink, prime: true });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; _tex.set(key, t); return t;
  }
  if (L.art === 'alpine') { alpineSide(g, L); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; _tex.set(key, t); return t; }
  if (L.art === 'Rosso Racing') { ferrariSide(g, L); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; _tex.set(key, t); return t; }
  g.fillStyle = L.bg || '#ffffff'; g.fillRect(0, 0, 2048, 512);
  if (L.stripe) { g.fillStyle = L.stripe; g.fillRect(0, 430, 2048, 46); }
  g.textBaseline = 'middle'; g.textAlign = 'center';
  let size = 250; g.font = `900 ${size}px "Arial Black", "Segoe UI", Verdana, sans-serif`;
  const parts = Array.isArray(L.text) ? L.text : [[L.text, L.fg || '#111']];
  const whole = parts.map((p) => p[0]).join('');
  while (g.measureText(whole).width > 1800 && size > 60) { size -= 10; g.font = `900 ${size}px "Arial Black", "Segoe UI", Verdana, sans-serif`; }
  let x = 1024 - g.measureText(whole).width / 2; g.textAlign = 'left';
  for (const [t, col] of parts) { g.fillStyle = col; g.fillText(t, x, L.sub ? 200 : 230); x += g.measureText(t).width; }
  if (L.sub) { g.fillStyle = L.subFg || '#333'; g.textAlign = 'center'; g.font = '700 70px "Segoe UI", Verdana, sans-serif'; g.fillText(L.sub, 1024, 370); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  _tex.set(key, t); return t;
}
const _signMat = new Map();
function liveryPlane(L, w, h) {
  const tex = liveryTex(L);
  if (!_signMat.has(tex)) _signMat.set(tex, new THREE.MeshLambertMaterial({ map: tex }));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), _signMat.get(tex));
}
function buildTrailer(kind, L, lod, fixed) {
  const g = new THREE.Group(), body = new Bake(), trim = new Bake(), lamps = new Bake(), wheels = [];
  const { nose, len, hw, deck, top } = TRL, z1 = nose, z0 = nose - len, zc = (z0 + z1) / 2, col = L.color ?? 0xf4f4f2;
  // frame, landing legs, the sliding axle set, mud flaps, the under-ride bar
  for (const s of [1, -1]) trim.box(0.14, 0.3, len - 0.5, 0x1b1c1f, s * 0.5, deck - 0.2, zc);
  for (const s of [1, -1]) { trim.box(0.12, 0.85, 0.12, 0x2a2c30, s * 0.72, deck - 0.75, TRL.legs); trim.box(0.3, 0.04, 0.3, 0x2a2c30, s * 0.72, deck - 1.19, TRL.legs); }
  trim.box(1.5, 0.06, 0.06, 0x2a2c30, 0, deck - 0.7, TRL.legs);
  across(trim, 0.05, 0.3, STEEL, 0, deck - 0.34, 0, 12);                                             // the kingpin
  trim.box(2.3, 0.1, 0.1, 0x1b1c1f, 0, 0.56, z0 + 0.1); for (const s of [1, -1]) trim.box(0.1, 0.62, 0.1, 0x1b1c1f, s * 0.8, 0.86, z0 + 0.1);
  for (const s of [1, -1]) trim.box(0.62, 0.62, 0.03, BLK, s * 0.92, 0.5, TRL.axles[1] - 0.72);
  addWheels(g, wheels, TRL.axles.map((z) => [z, 'dual']), 1.04, lod, fixed ? trim : null);
  for (const z of TRL.axles) across(trim, 0.07, 1.6, 0x1b1c1f, 0, WR, z, 8);
  if (kind === 'container') {
    // a skeleton chassis with a 40 ft box (12.19 x 2.44 x 2.59 m) locked on it: corrugated sides, corner castings, door bars
    const CL = 12.19, cw = 1.22, ch = 2.59, cz1 = -0.6, cz0 = cz1 - CL, y0 = deck, cc = (cz0 + cz1) / 2;
    trim.box(2.4, 0.12, len - 3.2, 0x1b1c1f, 0, deck - 0.06, zc - 1.2);
    body.box(cw * 2 - 0.06, ch, CL - 0.06, col, 0, y0 + ch / 2, cc);
    const ribs = lod ? 20 : 44;
    for (let k = 0; k < ribs; k++) { const z = cz0 + 0.3 + (k + 0.5) * (CL - 0.6) / ribs; for (const s of [1, -1]) body.box(0.05, ch - 0.3, (CL - 0.6) / ribs * 0.5, col, s * (cw - 0.02), y0 + ch / 2, z); }
    if (!lod) for (let k = 0; k < 9; k++) body.box(0.2, ch - 0.3, 0.04, col, -1.0 + k * 0.25, y0 + ch / 2, cz1 - 0.01);
    for (const sx of [1, -1]) for (const sz of [cz0 + 0.09, cz1 - 0.09]) for (const yy of [y0 + 0.06, y0 + ch - 0.06]) trim.box(0.18, 0.12, 0.18, 0x2f3236, sx * (cw - 0.07), yy, sz);
    for (const sx of [1, -1]) { trim.box(0.08, ch, 0.08, 0x2f3236, sx * (cw - 0.04), y0 + ch / 2, cz0 + 0.04); trim.box(0.08, ch, 0.08, 0x2f3236, sx * (cw - 0.04), y0 + ch / 2, cz1 - 0.04); trim.box(0.08, 0.08, CL, 0x2f3236, sx * (cw - 0.04), y0 + ch - 0.04, cc); trim.box(0.08, 0.1, CL, 0x2f3236, sx * (cw - 0.04), y0 + 0.05, cc); }
    for (const x of [-0.75, -0.3, 0.3, 0.75]) { trim.box(0.035, ch - 0.25, 0.035, 0xc9ccd1, x, y0 + ch / 2, cz0 - 0.02); trim.box(0.14, 0.05, 0.05, 0xc9ccd1, x, y0 + 1.1, cz0 - 0.04); }
    trim.box(0.02, ch - 0.1, 0.02, BLK, 0, y0 + ch / 2, cz0 - 0.012);
    if (L.text) for (const s of [1, -1]) { const p = liveryPlane({ ...L, bg: L.bg || '#' + new THREE.Color(col).getHexString() }, 5.2, 1.3); p.position.set(s * (cw + 0.012), y0 + ch * 0.62, cc + 1.5 * 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
    for (const s of [1, -1]) { lamps.box(0.3, 0.1, 0.03, RED, s * 0.9, deck - 0.3, z0 - 0.0); lamps.box(0.03, 0.05, 0.12, AMBER, s * 1.21, deck - 0.05, 0.5); }
  } else {
    // the box: smooth sides between a top and bottom rail, rivet posts, rounded front corners, swing doors with lock rods
    body.box(hw * 2, top - deck, len, col, 0, (top + deck) / 2, zc);
    for (const s of [1, -1]) { trim.box(0.03, 0.12, len, 0xc4c8cd, s * (hw + 0.005), top - 0.06, zc); trim.box(0.03, 0.16, len, 0xc4c8cd, s * (hw + 0.005), deck + 0.08, zc); }
    if (!lod) for (let k = 1; k < 26; k++) for (const s of [1, -1]) body.box(0.012, top - deck - 0.3, 0.05, 0xdfe2e5, s * (hw + 0.004), (top + deck) / 2, z0 + k * len / 26);
    for (const s of [1, -1]) trim.box(0.1, top - deck, 0.1, 0xc4c8cd, s * (hw - 0.04), (top + deck) / 2, z1 - 0.03);
    trim.box(hw * 2, 0.1, 0.06, 0xc4c8cd, 0, top - 0.05, z1 + 0.0);
    // the back: a steel frame, two doors, four lock rods with handles, hinges
    trim.box(hw * 2 + 0.02, 0.14, 0.08, 0x9a9ea4, 0, top - 0.07, z0 - 0.0); trim.box(hw * 2 + 0.02, 0.2, 0.1, 0x9a9ea4, 0, deck + 0.02, z0 - 0.0);
    for (const s of [1, -1]) trim.box(0.1, top - deck, 0.08, 0x9a9ea4, s * (hw - 0.05), (top + deck) / 2, z0);
    trim.box(0.025, top - deck - 0.3, 0.02, 0x3a3d42, 0, (top + deck) / 2, z0 - 0.045);
    for (const x of [-0.85, -0.3, 0.3, 0.85]) { trim.box(0.04, top - deck - 0.25, 0.04, 0xb9bcc1, x, (top + deck) / 2, z0 - 0.06); trim.box(0.2, 0.05, 0.05, 0xb9bcc1, x + (x < 0 ? 0.08 : -0.08), deck + 1.05, z0 - 0.08); }
    for (const s of [1, -1]) for (const y of [deck + 0.4, deck + 1.4, deck + 2.3]) trim.box(0.14, 0.07, 0.04, 0x8d9096, s * (hw - 0.14), y, z0 - 0.05);
    // lamps: five red along the top of the back, tail lamps in the bar, amber markers along the sides
    for (let k = -2; k <= 2; k++) lamps.box(0.1, 0.05, 0.03, RED, k * 0.16, top - 0.07, z0 - 0.045);
    for (const s of [1, -1]) { lamps.box(0.36, 0.11, 0.03, RED, s * 0.85, deck + 0.02, z0 - 0.055); lamps.box(0.1, 0.05, 0.03, RED, s * 1.2, top - 0.07, z0 - 0.045); }
    for (const s of [1, -1]) for (const z of [z1 - 0.3, zc, z0 + 0.3]) lamps.box(0.03, 0.05, 0.14, z === z0 + 0.3 ? RED : AMBER, s * (hw + 0.012), deck + 0.08, z);
    for (let k = -2; k <= 2; k++) lamps.box(0.1, 0.05, 0.03, AMBER, k * 0.16, top - 0.05, z1 + 0.035);
    // the reflective red and white tape along the bottom rail
    if (!lod) for (let k = 0; k < 32; k++) for (const s of [1, -1]) body.box(0.008, 0.05, len / 32 * 0.5, k % 2 ? 0xe9e9e6 : 0xc4161c, s * (hw + 0.022), deck + 0.08, z0 + (k + 0.5) * len / 32);
    if (kind === 'reefer') {                                                                          // the cooling unit on the nose, its fuel tank under the floor
      body.box(1.9, 2.0, 0.5, 0xeef0f1, 0, deck + 1.75, z1 + 0.25); trim.box(1.5, 0.5, 0.03, 0x2a2c30, 0, deck + 1.2, z1 + 0.51);
      for (let k = 0; k < 6; k++) trim.box(1.5, 0.03, 0.03, 0x8d9096, 0, deck + 1.9 + k * 0.12, z1 + 0.51);
      along(trim, 0.28, 1.1, 0xc9ccd1, -0.75, deck - 0.5, -6.0, 16);
    }
    if (L.text) for (const s of [1, -1]) { const p = liveryPlane({ ...L, bg: L.bg || '#' + new THREE.Color(col).getHexString(), flip: !!L.art && s > 0 }, L.art ? 10.0 : 9.2, L.art ? 2.5 : 2.3); p.position.set(s * (hw + 0.03), deck + 1.5, zc + 0.6); p.rotation.y = s * Math.PI / 2; g.add(p); }
  }
  g.add(mesh(body, BODY_MAT), mesh(trim, ROADCAR_TRIM), mesh(lamps, LAMP_MAT, false));
  return { g, wheels };
}

// ------------------------------------------------------------------ the whole rig
export const SEMI_KINDS = ['tesla', 'diesel'], TRAILER_KINDS = ['van', 'reefer', 'container'];
export function buildSemi({ kind = 'tesla', color = kind === 'tesla' ? 0xf1f2f3 : 0x8c1c1c, accent = null, trailer = 'van', livery = {}, lod = false, fixed = false } = {}) {
  const group = new THREE.Group();
  const T = kind === 'diesel' ? dieselTractor(color, accent, lod, fixed) : teslaTractor(color, accent, lod, fixed);
  const tractor = new THREE.Group(); T.g.position.z = -T.T.king; tractor.add(T.g); group.add(tractor);
  const wheels = [...T.wheels];
  let trl = null;
  if (trailer) { const R = buildTrailer(trailer, livery, lod, fixed); trl = R.g; group.add(trl); wheels.push(...R.wheels); }
  const hitch = T.T.steer - T.T.king, axle = -(TRL.axles[0] + TRL.axles[1]) / 2;
  const setBend = (a) => { if (trl) trl.rotation.y = a; };
  // put the rig on a path: at(s) -> { x, y, z }. The kingpin rides the path; the nose looks ahead, the trailer's wheels follow.
  function place(at, s) {
    const k = at(s), f = at(s + hitch), b = at(s - axle);
    group.position.set(k.x, k.y, k.z);
    const yaw = Math.atan2(f.x - k.x, f.z - k.z), back = Math.atan2(k.x - b.x, k.z - b.z);
    group.rotation.y = yaw;
    let bend = back - yaw; while (bend > Math.PI) bend -= 2 * Math.PI; while (bend < -Math.PI) bend += 2 * Math.PI;
    setBend(Math.max(-1.3, Math.min(1.3, bend)));
  }
  return { group, tractor, trailer: trl, wheels, hitch, axle, kind, length: T.T.front - T.T.king + (trailer ? TRL.len - TRL.nose : -T.T.rear + T.T.king), front: T.T.front - T.T.king, rear: trailer ? TRL.nose - TRL.len : T.T.rear - T.T.king, setBend, place };
}
