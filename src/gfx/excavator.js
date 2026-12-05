// gfx/excavator.js — the shared hydraulic excavator (a 20-tonne class crawler digger, like the ones every railway
// track gang and building site uses). One model for the whole game: construction.js's diggable one and the Alaska
// track gangs (alaska-works.js) both get it through construction.js buildExcavator().
//
// It moves the way the old one did, so the code that drives it is unchanged:
//   root.userData = { kind, house, boom, stick, bucket, load, cab, cabSeat, rest, pose() }
//   house  turns about y (slew), its origin 1.3 m above the ground (on the swing ring)
//   boom   pivots about x at house (0.6, 0.6, 1.4); its tip, where the stick hangs, is 3.6 m along its +z
//   stick  pivots at the boom tip; the bucket hangs 2.4 m along it
//   bucket pivots at the end of the stick; `load` (a heap of earth) shows in it when it is full
// The hydraulic rams (two boom rams, the stick ram, the bucket ram with its links) re-aim themselves every frame
// from where the parts are, so they always join the parts they push; pose() does it at once (for a picture).
//
// Sizes: tracks 4.4 m long, 3.6 m over the shoes, 0.8 m tall; the house 2.6 m wide with a rounded counterweight;
// the cab 1.0 m wide, its roof 3.2 m above the ground. Front is +z. All of it rests on y = 0.
import * as THREE from 'three';
import { mergeParts } from '../util.js';

const YEL = 0xf2b21a, YEL_DK = 0xcf9510, BLACK = 0x1d1e21, STEEL = 0x55595f, RUBBER = 0x242428, GLASS = 0x2b4652,
  CHROME = 0xc8ccd0, SPOIL = 0x6b5434, TOOTH = 0x6a5a2a, GREY = 0x8b9097;

// flat faces for the plates and boxes, smooth for the round things; both coloured by vertex, shared by every excavator
const FLAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.62, metalness: 0.08 });
const SMOOTH = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
const GLASS_MAT = new THREE.MeshStandardMaterial({ color: GLASS, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.82 });

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, seg = 16) => new THREE.CylinderGeometry(r0, r1, h, seg);
// a shape drawn in (z, y) — a side view, front to the right — made into a solid `w` thick across x, centred on x = 0
function side(pts, w, bevel = 0) {
  const s = new THREE.Shape();
  pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 12 });
  g.translate(0, 0, -w / 2);
  g.rotateY(-Math.PI / 2);         // extruded along x; the drawing's x becomes z
  return g;
}
// a shape drawn in plan (x, z), made into a slab `h` tall from y = 0
function plan(shape, h) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 16 });
  g.rotateX(Math.PI / 2); g.translate(0, h, 0);     // (the drawing's y becomes z, the depth runs down from h)
  return g;
}
// a rounded-end strip (a crawler track seen from the side): length L, height H, as a Shape in (z, y), y from 0
function stadium(L, H, inset = 0) {
  const r = H / 2 - inset, s = new THREE.Shape(), z0 = -L / 2 + H / 2, z1 = L / 2 - H / 2, y = H / 2;
  s.moveTo(z0, y - r); s.lineTo(z1, y - r); s.absarc(z1, y, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(z0, y + r); s.absarc(z0, y, r, Math.PI / 2, Math.PI * 1.5, false);
  return s;
}
function mesh(parts, mat, shadow = true) {
  const m = new THREE.Mesh(mergeParts(parts), mat);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ the undercarriage
function undercarriage() {
  const flat = [], smooth = [];
  const TL = 4.4, TH = 0.82, SHOE = 0.9;
  for (const sx of [-1.3, 1.3]) {
    // the track: a band of steel shoes round the frame (an outer stadium with the inner one cut out)
    const band = stadium(TL, TH), hole = stadium(TL - 0.16, TH, 0.09);
    band.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(band, { depth: SHOE, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, -SHOE / 2); g.rotateY(-Math.PI / 2);
    flat.push({ geo: g, color: RUBBER, x: sx });
    // the grousers: a bar across every shoe, top and bottom runs
    for (let z = -TL / 2 + TH / 2; z <= TL / 2 - TH / 2 + 1e-6; z += 0.2) for (const y of [0.02, TH - 0.02]) flat.push({ geo: box(SHOE, 0.05, 0.06), color: 0x18181b, x: sx, y, z });
    // the track frame inside the band, the idler at the front, the sprocket at the back, rollers along the bottom
    const frame = new THREE.ExtrudeGeometry(stadium(TL - 0.5, TH - 0.26), { depth: SHOE * 0.62, bevelEnabled: false, curveSegments: 10 });
    frame.translate(0, 0.13, -SHOE * 0.31); frame.rotateY(-Math.PI / 2);
    flat.push({ geo: frame, color: BLACK, x: sx });
    const inner = Math.sign(sx);
    for (const [z, r] of [[TL / 2 - TH / 2, 0.31], [-TL / 2 + TH / 2, 0.33]]) {
      smooth.push({ geo: cyl(r, r, SHOE * 0.7, 20), color: STEEL, x: sx, y: TH / 2, z, rz: Math.PI / 2 });
      smooth.push({ geo: cyl(r * 0.45, r * 0.45, SHOE * 0.74, 14), color: GREY, x: sx, y: TH / 2, z, rz: Math.PI / 2 });
    }
    for (const t of [-0.30, -0.1, 0.1, 0.3]) smooth.push({ geo: cyl(0.12, 0.12, SHOE * 0.66, 12), color: STEEL, x: sx, y: 0.21, z: t * (TL - 1.2) * 1.4, rz: Math.PI / 2 });
    // the sprocket's drive motor, on the inside at the back
    smooth.push({ geo: cyl(0.22, 0.22, 0.3, 14), color: BLACK, x: sx - inner * 0.55, y: TH / 2, z: -TL / 2 + TH / 2, rz: Math.PI / 2 });
  }
  // the car body between the tracks, and the swing ring on it
  const cb = new THREE.Shape(); [[-0.95, -1.35], [0.95, -1.35], [1.15, -0.9], [1.15, 0.9], [0.95, 1.35], [-0.95, 1.35], [-1.15, 0.9], [-1.15, -0.9]].forEach(([x, z], i) => (i ? cb.lineTo(x, z) : cb.moveTo(x, z)));
  flat.push({ geo: plan(cb, 0.42), color: BLACK, y: 0.52 });
  for (const sx of [-0.95, 0.95]) flat.push({ geo: box(0.5, 0.36, 3.2), color: BLACK, x: sx, y: 0.6 });
  smooth.push({ geo: cyl(1.02, 1.02, 0.36, 28), color: 0x2c2d31, y: 1.12 });
  const g = new THREE.Group();
  g.add(mesh(flat, FLAT), mesh(smooth, SMOOTH));
  return g;
}

// ------------------------------------------------------------------ the house: deck, counterweight, engine, cab
function house() {
  const flat = [], smooth = [], g = new THREE.Group();
  g.position.set(0, 1.3, 0);
  // the deck in plan: straight sides, square front, the back rounded on the tail-swing radius
  const W = 1.3, FZ = 1.25, RZ = -1.2, R = 1.35;
  const deck = new THREE.Shape();
  deck.moveTo(-W, FZ); deck.lineTo(W, FZ); deck.lineTo(W, RZ);
  deck.absarc(0, RZ + 0.62, R, -Math.asin(W / R) - 0 + 0, -Math.PI + Math.asin(W / R), true);
  deck.lineTo(-W, FZ);
  // (the arc runs from (W, …) round the back to (-W, …)); the frame plate under everything
  flat.push({ geo: plan(deck, 0.22), color: BLACK, y: 0.0 });
  // the counterweight: the back of the deck, 0.95 m of cast iron, rounded, with a dark lower band
  const cw = new THREE.Shape();
  cw.moveTo(W, -0.75); cw.lineTo(W, RZ);
  cw.absarc(0, RZ + 0.62, R, -Math.asin(W / R), -Math.PI + Math.asin(W / R), true);
  cw.lineTo(-W, -0.75); cw.lineTo(W, -0.75);
  smooth.push({ geo: plan(cw, 0.68), color: YEL, y: 0.5 });
  smooth.push({ geo: plan(cw, 0.3), color: 0x2a2b2e, y: 0.2 });
  // the engine hood: right side and middle, behind the boom foot; a sloping top, louvres, the exhaust and the rails
  flat.push({ geo: side([[-0.8, 0], [0.35, 0], [0.35, 0.78], [0.05, 0.98], [-0.8, 0.98]], 2.5), color: YEL, x: 0.03, y: 0.22 });
  for (let i = 0; i < 6; i++) flat.push({ geo: box(0.02, 0.05, 0.7), color: 0x2a2b2e, x: 1.285, y: 0.55 + i * 0.075, z: -0.35 });
  for (let i = 0; i < 5; i++) flat.push({ geo: box(0.9, 0.02, 0.06), color: 0x2a2b2e, x: 0.55, y: 1.21, z: -0.6 + i * 0.11 });
  smooth.push({ geo: cyl(0.06, 0.06, 0.55, 10), color: BLACK, x: 0.25, y: 1.45, z: -0.45 }, { geo: cyl(0.075, 0.075, 0.08, 10), color: CHROME, x: 0.25, y: 1.73, z: -0.45 });
  for (const [x0, z0, x1, z1] of [[1.15, -0.75, 1.15, 0.3], [-0.05, -0.75, 1.15, -0.75]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
    smooth.push({ geo: cyl(0.022, 0.022, len, 6), color: YEL_DK, x: (x0 + x1) / 2, y: 1.62, z: (z0 + z1) / 2, rx: Math.PI / 2, ry: a, });
    for (const [x, z] of [[x0, z0], [x1, z1]]) smooth.push({ geo: cyl(0.022, 0.022, 0.42, 6), color: YEL_DK, x, y: 1.41, z });
  }
  // the right front: a tool box beside the boom foot, a step and a grab handle
  flat.push({ geo: box(0.38, 0.5, 0.85), color: YEL, x: 1.1, y: 0.47, z: 0.78 });
  flat.push({ geo: box(0.4, 0.04, 0.3), color: BLACK, x: 1.1, y: 0.25, z: 1.15 });
  // the boom foot: two cheek plates either side of the boom pivot
  for (const dx of [-0.27, 0.27]) flat.push({ geo: side([[0.6, 0.15], [1.65, 0.15], [1.62, 0.85], [1.25, 0.95], [0.6, 0.6]], 0.06), color: YEL_DK, x: 0.6 + dx, y: 0.0 });
  // the cab: left front. A steel frame, glass all round, the roof, the door handle, the wiper, a work light
  const C = { x: -0.72, z0: -0.25, z1: 1.2, y0: 0.22, y1: 1.92, w: 1.0 };
  const prof = [[C.z0, C.y0], [C.z1, C.y0], [C.z1, 0.75], [C.z1 - 0.18, C.y1 - 0.04], [C.z1 - 0.32, C.y1], [C.z0, C.y1]];
  flat.push({ geo: side(prof, C.w), color: 0x3a3c40, x: C.x });
  flat.push({ geo: side([[C.z0 - 0.04, C.y1], [C.z1 - 0.28, C.y1], [C.z1 - 0.3, C.y1 + 0.07], [C.z0 - 0.04, C.y1 + 0.07]], C.w + 0.06), color: YEL, x: C.x });
  flat.push({ geo: box(C.w + 0.02, 0.5, C.z1 - C.z0 + 0.02), color: YEL, x: C.x, y: C.y0 + 0.25, z: (C.z0 + C.z1) / 2 });
  // glass: both sides, the back, the windscreen (in two: the lower pane and the tall one that slides up)
  const glass = [];
  for (const sx of [-1, 1]) glass.push({ geo: side([[C.z0 + 0.08, 0.8], [C.z1 - 0.06, 0.8], [C.z1 - 0.2, C.y1 - 0.08], [C.z1 - 0.32, C.y1 - 0.06], [C.z0 + 0.08, C.y1 - 0.06]], 0.02), color: 0xffffff, x: C.x + sx * (C.w / 2 + 0.005) });
  glass.push({ geo: box(C.w - 0.14, C.y1 - 0.86, 0.02), color: 0xffffff, x: C.x, y: (0.8 + C.y1 - 0.06) / 2, z: C.z0 - 0.005 });
  { const a = Math.atan2(0.18, C.y1 - 0.04 - 0.75), h = Math.hypot(0.18, C.y1 - 0.04 - 0.75);
    glass.push({ geo: box(C.w - 0.12, h - 0.06, 0.02), color: 0xffffff, x: C.x, y: (0.75 + C.y1 - 0.04) / 2, z: C.z1 - 0.09 + 0.012, rx: -a });
    glass.push({ geo: box(C.w - 0.12, 0.4, 0.02), color: 0xffffff, x: C.x, y: 0.52, z: C.z1 + 0.012 }); }
  const gm = new THREE.Mesh(mergeParts(glass), GLASS_MAT);
  for (const sx of [-1, 1]) flat.push({ geo: box(0.05, 0.05, 0.25), color: CHROME, x: C.x - 0.5 * sx - 0.03 * sx, y: 1.02, z: 0.15 });
  flat.push({ geo: box(0.02, 0.62, 0.025), color: BLACK, x: C.x + 0.15, y: 1.25, z: C.z1 - 0.07, rx: -0.15 });
  smooth.push({ geo: cyl(0.07, 0.09, 0.08, 12), color: CHROME, x: C.x + 0.38, y: C.y1 + 0.12, z: C.z1 - 0.4, rx: Math.PI / 2 });
  // the seat and the operator's controls, seen through the glass
  flat.push({ geo: box(0.5, 0.1, 0.5), color: 0x2b2b30, x: C.x, y: 0.7, z: 0.45 }, { geo: box(0.5, 0.6, 0.1), color: 0x2b2b30, x: C.x, y: 1.0, z: 0.18 });
  for (const sx of [-1, 1]) flat.push({ geo: box(0.14, 0.3, 0.4), color: 0x2b2b30, x: C.x + sx * 0.34, y: 0.7, z: 0.6 }, { geo: cyl(0.02, 0.02, 0.2, 6), color: BLACK, x: C.x + sx * 0.34, y: 0.95, z: 0.72 });
  // the company's mirror on the left front corner
  flat.push({ geo: box(0.03, 0.3, 0.6), color: BLACK, x: C.x - 0.53, y: 1.55, z: C.z1 - 0.1 }, { geo: box(0.02, 0.22, 0.32), color: 0x9fb4c0, x: C.x - 0.55, y: 1.6, z: C.z1 - 0.05 });
  g.add(mesh(flat, FLAT), mesh(smooth, SMOOTH), gm);
  gm.castShadow = false;
  return g;
}

// ------------------------------------------------------------------ the arm
// The boom is the classic bent ("banana") one: a box section that rises from its foot, bends, and comes down to the
// stick pivot, deepest at the bend. Its centre line runs from (0, 0, 0) to (0, 0, 3.6).
function boomMesh() {
  const flat = [], smooth = [];
  const top = [], bot = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, z = 3.6 * t, hump = 0.62 * Math.sin(Math.PI * Math.pow(t, 0.85)), d = 0.26 + 0.2 * Math.sin(Math.PI * t) - 0.06 * t;
    top.push([z, hump + d]); bot.push([z, hump - d - 0.02]);
  }
  bot.reverse();
  flat.push({ geo: side([...top, ...bot], 0.44), color: YEL });
  // a darker top plate, the pins at each end, the lugs the rams push on
  flat.push({ geo: side(top.map(([z, y]) => [z, y + 0.03]).concat(top.slice().reverse().map(([z, y]) => [z, y - 0.03])), 0.3), color: YEL_DK });
  for (const z of [0, 3.6]) smooth.push({ geo: cyl(0.1, 0.1, 0.56, 14), color: CHROME, z, rz: Math.PI / 2 }, { geo: cyl(0.17, 0.17, 0.46, 18), color: YEL, z, rz: Math.PI / 2 });
  for (const dx of [-0.16, 0.16]) flat.push({ geo: side([[1.35, 0.22], [1.85, 0.22], [1.75, -0.32], [1.45, -0.32]], 0.05), color: YEL_DK, x: dx });
  flat.push({ geo: side([[1.0, 0.9], [1.6, 0.98], [1.6, 1.2], [1.2, 1.1]], 0.12), color: YEL_DK });
  const m = new THREE.Group(); m.add(mesh(flat, FLAT), mesh(smooth, SMOOTH));
  return m;
}
// the stick: a straight box section, deeper at the top, with the tail its ram pushes on behind the pivot
function stickMesh() {
  const flat = [], smooth = [];
  flat.push({ geo: side([[-0.55, 0.42], [-0.3, 0.5], [0.4, 0.3], [2.4, 0.16], [2.4, -0.16], [0.4, -0.28], [-0.2, -0.22], [-0.6, 0.15]], 0.34), color: YEL });
  for (const z of [0, 2.4]) smooth.push({ geo: cyl(0.09, 0.09, 0.48, 14), color: CHROME, z, rz: Math.PI / 2 });
  for (const dx of [-0.14, 0.14]) flat.push({ geo: side([[0.0, 0.3], [0.45, 0.28], [0.4, 0.48], [0.1, 0.5]], 0.04), color: YEL_DK, x: dx });
  const m = new THREE.Group(); m.add(mesh(flat, FLAT), mesh(smooth, SMOOTH));
  return m;
}
// the bucket: a curved shell between two side plates, a cutting edge and five teeth, the ears it hangs by
function bucketMesh() {
  const flat = [], W = 0.95;
  // its side outline: from the hinge, back and down round the curve to the lip (bucket-local, hanging under the pivot)
  const curve = [];
  for (let i = 0; i <= 14; i++) {
    const a = -0.35 + i / 14 * 2.35, r = 0.5 + 0.06 * i / 14;
    curve.push([0.22 + Math.sin(a) * r * 0.9, -0.32 - Math.cos(a) * r * 0.62 + 0.02]);
  }
  const lip = curve[curve.length - 1];
  for (const sx of [-1, 1]) flat.push({ geo: side([[-0.05, 0.05], [0.12, 0.08], ...curve, [lip[0] - 0.05, lip[1] + 0.15], [0.05, -0.05]], 0.035), color: YEL_DK, x: sx * (W / 2 - 0.02) });
  // the shell: a strip along the curve, W wide
  const pts = curve.map(([z, y]) => new THREE.Vector2(z, y)), sh = new THREE.Shape();
  pts.forEach((p, i) => (i ? sh.lineTo(p.x, p.y) : sh.moveTo(p.x, p.y)));
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i], c = new THREE.Vector2(0.22, -0.3), d = p.clone().sub(c).normalize(); sh.lineTo(p.x - d.x * 0.045, p.y - d.y * 0.045); }
  const shell = new THREE.ExtrudeGeometry(sh, { depth: W - 0.06, bevelEnabled: false }); shell.translate(0, 0, -(W - 0.06) / 2); shell.rotateY(-Math.PI / 2);
  flat.push({ geo: shell, color: YEL_DK });
  // the cutting edge and the teeth, pointing on from the lip
  const dir = Math.atan2(lip[1] - curve[curve.length - 3][1], lip[0] - curve[curve.length - 3][0]);
  flat.push({ geo: box(W - 0.02, 0.05, 0.12), color: STEEL, y: lip[1], z: lip[0], rx: -dir });
  for (let i = 0; i < 5; i++) {
    const tg = cyl(0.0, 0.055, 0.2, 4); tg.rotateY(Math.PI / 4); tg.rotateX(Math.PI / 2);
    flat.push({ geo: tg, color: TOOTH, x: (i - 2) * 0.2, y: lip[1] + Math.sin(dir) * 0.12, z: lip[0] + Math.cos(dir) * 0.12, rx: -dir });
  }
  // the ears (where the stick and the link pin on)
  for (const dx of [-0.14, 0.14]) flat.push({ geo: side([[-0.12, 0.1], [0.42, 0.1], [0.4, -0.2], [-0.1, -0.2]], 0.04), color: YEL_DK, x: dx });
  const m = new THREE.Group(); m.add(mesh(flat, FLAT));
  return m;
}

// ------------------------------------------------------------------ hydraulic rams
// A ram from point a of part pa to point b of part pb: a barrel from a, a chrome rod from b, overlapping in the
// middle. Both are children of pa; they aim themselves whenever they are about to be drawn.
const _v = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
function ram(list, pa, a, pb, b, rB = 0.085, rR = 0.045) {
  const barrelGeo = cyl(rB, rB, 1, 14); barrelGeo.translate(0, 0.5, 0); barrelGeo.rotateX(Math.PI / 2);
  const rodGeo = cyl(rR, rR, 1, 10); rodGeo.translate(0, -0.5, 0); rodGeo.rotateX(Math.PI / 2);
  const capGeo = cyl(rB * 1.15, rB * 1.15, 0.12, 14); capGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(mergeParts([{ geo: barrelGeo, color: YEL }, { geo: capGeo, color: YEL_DK, z: 0.06 }]), SMOOTH);
  const rod = new THREE.Mesh(mergeParts([{ geo: rodGeo, color: CHROME }]), SMOOTH);
  const A = new THREE.Vector3(...a), Bp = new THREE.Vector3(...b);
  for (const m of [barrel, rod]) { m.castShadow = true; m.frustumCulled = false; pa.add(m); }
  let frame = -1;
  const aim = (renderer) => {
    const f = renderer && renderer.info ? renderer.info.render.frame : -2;
    if (f === frame && f !== -2) return;
    frame = f;
    pb.updateWorldMatrix(true, false); pa.updateWorldMatrix(true, false);
    _v.copy(Bp); pb.localToWorld(_v); pa.worldToLocal(_v);
    const d = _v.clone().sub(A), L = Math.max(0.2, d.length());
    d.divideScalar(L);
    barrel.position.copy(A); barrel.quaternion.setFromUnitVectors(_z, d); barrel.scale.set(1, 1, L * 0.62);
    rod.position.copy(_v); rod.quaternion.copy(barrel.quaternion); rod.scale.set(1, 1, L * 0.55);
    barrel.updateMatrixWorld(); rod.updateMatrixWorld();
  };
  barrel.onBeforeRender = aim; rod.onBeforeRender = aim;
  list.push(aim);
}

export function buildExcavatorModel() {
  const root = new THREE.Group();
  root.name = 'excavator';
  root.add(undercarriage());
  const H = house();
  root.add(H);
  const boom = new THREE.Group(); boom.position.set(0.6, 0.6, 1.4); boom.rotation.x = -0.55; boom.add(boomMesh()); H.add(boom);
  const stick = new THREE.Group(); stick.position.set(0, 0, 3.6); stick.rotation.x = 1.15; stick.add(stickMesh()); boom.add(stick);
  const bucket = new THREE.Group(); bucket.position.set(0, 0, 2.4); bucket.rotation.x = 0.7; bucket.add(bucketMesh()); stick.add(bucket);
  // a heap of earth in the bucket after a scoop (shown by whoever drives it)
  const lg = new THREE.SphereGeometry(0.42, 12, 8); lg.scale(1.05, 0.55, 0.75);
  const load = new THREE.Mesh(mergeParts([{ geo: lg, color: SPOIL, y: -0.3, z: 0.3 }]), FLAT);
  load.visible = false; load.castShadow = true; bucket.add(load);
  // the rams: two boom rams from the house to the boom's belly, the stick ram along the top of the boom, the bucket
  // ram along the top of the stick to the bucket's link
  const aims = [];
  for (const dx of [-0.22, 0.22]) ram(aims, H, [0.6 + dx, 0.32, 1.05], boom, [dx * 0.75, -0.28, 1.6]);
  ram(aims, boom, [0, 1.12, 1.4], stick, [0, 0.45, -0.45], 0.09, 0.05);
  ram(aims, stick, [0, 0.42, 0.35], bucket, [0, 0.12, -0.08], 0.075, 0.04);
  // the bucket's links (a short dog bone from the stick and the bucket's own link), drawn once: they ride with the bucket
  { const L = new THREE.Mesh(mergeParts([{ geo: box(0.05, 0.08, 0.36), color: YEL_DK, x: 0.1, y: 0.1, z: -0.2, rx: 0.5 }, { geo: box(0.05, 0.08, 0.36), color: YEL_DK, x: -0.1, y: 0.1, z: -0.2, rx: 0.5 }]), FLAT); bucket.add(L); }
  const pose = () => { root.updateMatrixWorld(true); for (const f of aims) f(null); };
  pose();
  root.userData = {
    kind: 'excavator', name: 'the excavator', operated: false,
    house: H, boom, stick, bucket, load, cab: H, cabSeat: [-0.72, 0.5, 0.45],
    rest: { boom: -0.55, stick: 1.15, bucket: 0.7 }, pose,
  };
  root.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return root;
}
