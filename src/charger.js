// charger.js — the Siemens Charger (ALC-42), National Passenger's long-distance diesel.
//
// Built to the real locomotive's shape, squeezed to the game's train size the same
// way every other engine here is: 71.5 ft long, 10 ft wide and 14.4 ft tall in life,
// 14 m × 2.62 m × 3.92 m here. What makes a Charger a Charger:
//   · a rounded nose (round from above, and rolling over into the roof at the top)
//     with a raked two-pane windshield that wraps a little round the corners
//   · rounded shoulders where the sides meet the roof
//   · a tall headlight housing in the middle of the nose, ditch lights low on the pilot
//   · flat sides with long screened air intakes high up
//   · two big radiator fans at the back of the roof
// Paint is the "Phase VII" scheme the real ones wear: blue, with a red top to the
// nose and cab and a midnight-blue sweep at the rear, each split off by a white arc.
// It carries a road number (309, the first one painted this way) but no lettering
// and no logo.
import * as THREE from 'three';
import { addRealBogie, couplerParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides } from './coachkit.js';
import { noseShell, smoothRows, bodyShell, numberBoard } from './dieselkit.js';

// (the four paint colours can be swapped for one build: buildCharger({ colors, key, decor, number }) — see the bottom)
const STOCK = { BLUE: 0x0d4c86, MIDNIGHT: 0x0a1a2d, RED: 0xcf1b2d, WHITE: 0xf1f3f5 };
let { BLUE, MIDNIGHT, RED, WHITE } = STOCK, NUMBER = '309', DECOR = null;
const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, GLASS = 0x0a1118, LAMP = 0xfff6cc;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// --- size (metres, rail top = 0, +z = front) ---
const ZR = -7.0;            // rear end
const ZC = 5.0;             // where the flat sides stop and the nose begins
const HW = 1.31;            // half width
const Y_SILL = 0.92, Y_SIDE0 = 1.05, Y_SIDE1 = 3.40, Y_ROOF = 3.92;

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);

// ---------- the painted sides (one picture per side, so the number reads right on both) ----------
// The side picture is painted later (coachkit's latePair), after buildCharger has put the stock paint back, so the
// spec keeps this train's own paint, number and decoration and puts them back in place while it paints.
const sidesFor = (key) => withPaint(sidesSpec(key));
function withPaint(spec) {
  const own = { BLUE, MIDNIGHT, RED, WHITE, NUMBER, DECOR }, draw = spec.paint;
  spec.paint = (...a) => {
    const was = { BLUE, MIDNIGHT, RED, WHITE, NUMBER, DECOR };
    ({ BLUE, MIDNIGHT, RED, WHITE, NUMBER, DECOR } = own);
    try { return draw(...a); } finally { ({ BLUE, MIDNIGHT, RED, WHITE, NUMBER, DECOR } = was); }
  };
  return spec;
}
const sidesSpec = (key) => ({
  key: 'charger-alc42' + key, z0: ZR, z1: ZC, y0: Y_SIDE0, y1: Y_SIDE1, px: 2048, noLining: true,
  paint(g, { X, Y, M, W, H, rect }) {
    g.fillStyle = hex(BLUE); g.fillRect(0, 0, W, H);
    // midnight-blue sweep over the lower rear, with its white arc
    const rear = () => { g.beginPath(); g.moveTo(X(0.1), Y(Y_SIDE0)); g.quadraticCurveTo(X(-4.9), Y(Y_SIDE0 + 0.05), X(ZR), Y(3.02)); };
    rear(); g.lineTo(X(ZR), Y(Y_SIDE0)); g.closePath(); g.fillStyle = hex(MIDNIGHT); g.fill();
    rear(); g.strokeStyle = hex(WHITE); g.lineWidth = 15; g.stroke();
    // red over the cab, with its white arc (it carries on round the nose at the same height)
    const cab = () => { g.beginPath(); g.moveTo(X(ZC), Y(2.39)); g.quadraticCurveTo(X(3.5), Y(2.46), X(2.15), Y(Y_SIDE1)); };
    cab(); g.lineTo(X(ZC), Y(Y_SIDE1)); g.closePath(); g.fillStyle = hex(RED); g.fill();
    cab(); g.strokeStyle = hex(WHITE); g.lineWidth = 15; g.stroke();

    // long screened air intakes high on the side
    const grille = (z0, z1, y0, y1) => {
      const [x, y, w, h] = rect(z0, z1, y0, y1);
      g.fillStyle = '#12161c'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(120,132,146,0.34)'; g.lineWidth = 1;
      for (let yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      g.strokeStyle = 'rgba(120,132,146,0.22)';
      for (let xx = x + 8; xx < x + w; xx += 8) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
      g.strokeStyle = '#3a424d'; g.lineWidth = 4; g.strokeRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
      for (let k = 1; k < 3; k++) { const xx = x + (w * k) / 3; g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
    };
    grille(-6.25, -3.75, 2.52, 3.22);
    grille(-3.45, -0.95, 2.52, 3.22);
    grille(-0.65, 1.55, 2.52, 3.22);
    grille(-6.1, -4.9, 1.75, 2.3);

    // access doors and panel seams along the lower body
    g.strokeStyle = 'rgba(0,0,0,0.34)'; g.lineWidth = 2;
    for (const z of [-5.6, -4.2, -2.8, -1.4, 0, 1.4]) g.strokeRect(...rect(z, z + 1.3, 1.22, 2.32));
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (const z of [-5.6, -4.2, -2.8, -1.4, 0, 1.4]) { const [x, y] = rect(z + 1.12, z + 1.2, 1.7, 1.78); g.fillRect(x, y, 0.07 * M, 0.07 * M); }
    for (const z of [-6.6, 2.05, 2.95]) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }

    // cab door (with its window) and the cab side window
    const glass = (z0, z1, y0, y1) => {
      const [x, y, w, h] = rect(z0, z1, y0, y1);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#31475c'); gr.addColorStop(0.5, '#0f1a26'); gr.addColorStop(1, '#070c12');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.strokeStyle = '#05080c'; g.lineWidth = 5; g.strokeRect(x, y, w, h);
      g.strokeStyle = 'rgba(190,200,210,0.5)'; g.lineWidth = 1.5; g.strokeRect(x - 3, y - 3, w + 6, h + 6);
    };
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(...rect(3.02, 3.74, 1.08, 3.16));
    glass(3.16, 3.6, 2.56, 3.02);
    g.fillStyle = '#cfd4da'; { const [x, y] = rect(3.6, 3.68, 2.02, 2.1); g.fillRect(x, y, 0.07 * M, 0.2 * M); }
    glass(3.98, 4.74, 2.54, 3.06);
    { const [x, y, w, h] = rect(3.98, 4.74, 2.54, 3.06); g.strokeStyle = '#05080c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke(); }

    // road number under the cab window, and again near the back
    g.fillStyle = hex(WHITE); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'italic 800 62px "Helvetica Neue", Arial, sans-serif';
    g.fillText(NUMBER, X(4.36), Y(1.98));
    g.font = 'italic 800 40px "Helvetica Neue", Arial, sans-serif';
    g.fillText(NUMBER, X(-6.3), Y(1.42));

    // reflective marks along the sill
    g.fillStyle = hex(WHITE);
    for (let z = -6.6; z < 4.8; z += 1.05) { const [x, y] = rect(z, z + 0.32, 1.1, 1.15); g.fillRect(x, y, 0.32 * M, 0.05 * M / 1.0 + 4); }

    // road dirt: darker toward the bottom, a few faint rain streaks
    const dirt = g.createLinearGradient(0, Y(1.75), 0, Y(Y_SIDE0));
    dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.26)');
    g.fillStyle = dirt; g.fillRect(0, Y(1.75), W, Y(Y_SIDE0) - Y(1.75));
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W, h = 60 + rnd() * 200;
      g.fillStyle = `rgba(8,10,12,${0.02 + rnd() * 0.035})`;
      g.fillRect(x, 0, 2 + rnd() * 5, h);
    }
    if (DECOR) DECOR(g, { X, Y, M, W, H, rect });      // a special train's own decoration, painted over the top
  },
});

// ---------- shapes ----------
// the body's cross-section above the flat sides (shoulder and roof), half of it: [x, y]
// (a quarter of an ellipse, in ten steps, so it reads as a curve and not as a bevel)
const ROOF_FLAT = 0.74;     // half width of the flat middle of the roof
const SHOULDER = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 10) * Math.PI / 2;
  return [ROOF_FLAT + (HW - ROOF_FLAT) * Math.cos(a), Y_SIDE1 + (Y_ROOF - Y_SIDE1) * Math.sin(a)];
});
const halfWidthAt = (y) => {
  if (y <= Y_SIDE1) return HW;
  for (let i = 1; i < SHOULDER.length; i++) {
    const a = SHOULDER[i - 1], b = SHOULDER[i];
    if (y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
  }
  return SHOULDER[SHOULDER.length - 1][0];
};

// The nose: rows going up, each a rounded-off front (see dieselkit.js). A few key
// heights say how far forward it reaches (L) and how round it is seen from above
// (n: 2 is a half circle, bigger is squarer); smoothRows() draws the curve through them.
// From the side: a chin that tucks under, a full belly, a straight raked windshield,
// then a brow that rolls over into the roof.
const NOSE_KEYS = [
  { y: 0.92, L: 1.52, n: 3.1 }, { y: 1.07, L: 1.72, n: 3.0 }, { y: 1.30, L: 1.88, n: 2.9 }, { y: 1.65, L: 1.97, n: 2.8 },
  { y: 2.00, L: 1.95, n: 2.7 }, { y: 2.34, L: 1.84, n: 2.6 }, { y: 2.50, L: 1.74, n: 2.55 },
  { y: 2.80, L: 1.51, n: 2.5 }, { y: 3.12, L: 1.265, n: 2.5 }, { y: 3.42, L: 1.035, n: 2.5 },
  { y: 3.62, L: 0.84, n: 2.55 }, { y: 3.78, L: 0.60, n: 2.6 }, { y: 3.88, L: 0.34, n: 2.7 }, { y: Y_ROOF, L: 0.10, n: 2.8 },
];
const NOSE_ROWS = smoothRows(NOSE_KEYS, [
  0.92, 0.99, 1.07, 1.18, 1.30, 1.47, 1.65, 1.83, 2.00, 2.17, 2.34, 2.44, 2.50, 2.65, 2.80, 2.96, 3.12, 3.27, 3.42,
  3.52, 3.62, 3.70, 3.78, 3.83, 3.88, 3.905, Y_ROOF,
]);
const NOSE_COLS = 36;                                                 // 5 degrees a patch
const nosePaint = (y, th) => {
  if (y < 1.07) return IRON;                                          // the anticlimber over the plough
  if (y < 2.34) return BLUE;
  if (y < 2.44) return WHITE;
  if (y > 2.5 && y < 3.42 && th < 55) return GLASS;                   // the windshield (its post is added after)
  return RED;
};

// o (all optional): colors { BLUE, MIDNIGHT, RED, WHITE } to repaint it, key (a name for that paint, so its side
// picture is kept apart), decor(g, helpers) to paint more on the sides, number.
export function buildCharger(o = {}) {
  ({ BLUE, MIDNIGHT, RED, WHITE } = { ...STOCK, ...(o.colors || {}) }); NUMBER = o.number || '309'; DECOR = o.decor || null;
  try { return build(o); } finally { ({ BLUE, MIDNIGHT, RED, WHITE } = STOCK); NUMBER = '309'; DECOR = null; }
}
function build(o) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  addPaintedSides(group, sidesFor(o.key ? '-' + o.key : ''), HW);
  bodyShell(parts, { zr: ZR, zc: ZC, halfW: HW, ySide0: Y_SIDE0, ySill: Y_SILL, shoulder: SHOULDER, roof: MIDNIGHT, sill: IRON, rear: MIDNIGHT, B });
  const nose = noseShell(parts, { rows: NOSE_ROWS, cols: NOSE_COLS, zc: ZC, halfWidthAt, paint: nosePaint, lid: RED, yRoof: Y_ROOF });
  const zAt = nose.zAt;

  // --- rear end: door, walkway plate, marker and back-up lights, cable sockets ---
  parts.push({ geo: B(0.86, 2.05, 0.05), color: 0x122944, y: 2.12, z: ZR - 0.03 });
  parts.push({ geo: B(0.42, 0.5, 0.06), color: GLASS, y: 2.62, z: ZR - 0.04 });
  parts.push({ geo: B(1.3, 0.06, 0.4), color: IRON2, y: Y_SILL + 0.14, z: ZR - 0.2 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.07, 0.05, 12), color: 0xb3261e, x: s * 0.92, y: 3.2, z: ZR - 0.03, rx: Math.PI / 2 });
    parts.push({ geo: C(0.08, 0.05, 12), color: LAMP, x: s * 0.6, y: 3.45, z: ZR - 0.03, rx: Math.PI / 2 });
    grabParts(parts, s * 0.56, 2.1, ZR - 0.07, 1.5);
  }

  // --- nose furniture ---
  // headlight housing: a tall dark panel on the centre line with two lamps one above the other
  parts.push({ geo: B(0.5, 0.86, 0.1), color: 0x0c0e11, y: 1.86, z: zAt(1.86) - 0.02 });
  parts.push({ geo: B(0.56, 0.92, 0.04), color: STEEL, y: 1.86, z: zAt(1.86) - 0.06 });
  for (const y of [1.66, 2.06]) {
    parts.push({ geo: C(0.15, 0.05, 20), color: 0x2a2d31, y, z: zAt(1.86) + 0.035, rx: Math.PI / 2 });
    parts.push({ geo: C(0.125, 0.06, 20), color: LAMP, y, z: zAt(1.86) + 0.045, rx: Math.PI / 2 });
  }
  for (const s of [-1, 1]) {
    // ditch lights low on the nose, red markers beside them
    const zx = zAt(1.24, 0.78);
    parts.push({ geo: B(0.3, 0.26, 0.1), color: 0x0c0e11, x: s * 0.78, y: 1.24, z: zx - 0.01, ry: s * 0.22 });
    parts.push({ geo: C(0.095, 0.06, 16), color: LAMP, x: s * 0.78, y: 1.24, z: zx + 0.05, rx: Math.PI / 2 });
    parts.push({ geo: C(0.05, 0.05, 12), color: 0xb3261e, x: s * 1.0, y: 1.24, z: zAt(1.24, 1.0) + 0.02, rx: Math.PI / 2 });
    // wipers, one per pane
    parts.push({ geo: B(0.025, 0.62, 0.025), color: 0x0b0c0e, x: s * 0.36, y: 2.82, z: zAt(2.82, 0.36) + 0.03, rz: s * 0.5, rx: -0.42 });
    // grab irons up the nose corners and mirrors by the cab windows
    grabParts(parts, s * 1.2, 1.9, zAt(1.9, 1.2) + 0.03, 1.1);
    parts.push({ geo: B(0.06, 0.3, 0.2), color: 0x15171a, x: s * 1.4, y: 2.86, z: ZC - 0.1 });
    parts.push({ geo: C(0.015, 0.14, 6), color: STEEL, x: s * 1.35, y: 2.86, z: ZC - 0.1, rz: Math.PI / 2 });
    // cab door hand rails and the step well below
    grabParts(parts, s * (HW + 0.045), 2.1, 2.96, 1.75);
    grabParts(parts, s * (HW + 0.045), 2.1, 3.8, 1.75);
    stepParts(parts, s, 1.24, 1.0, 3.38, 3);
  }
  // the post between the two windshield panes, and a gasket along the bottom edge
  parts.push({ geo: B(0.09, 1.2, 0.07), color: RED, y: 2.97, z: (zAt(2.5) + zAt(3.42)) / 2 + 0.015, rx: -Math.atan2(zAt(2.5) - zAt(3.42), 0.92) });
  parts.push({ geo: B(0.9, 0.045, 0.05), color: 0x07090b, y: 2.5, z: zAt(2.5) + 0.01 });
  // pilot: a snow plough under the nose
  {
    const sh = new THREE.Shape();
    sh.moveTo(-1.28, 0); sh.lineTo(1.28, 0); sh.lineTo(1.12, -0.62); sh.lineTo(-1.12, -0.62); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false });
    parts.push({ geo: g, color: 0x15171a, y: 0.92, z: ZC + 1.62, rx: -0.42 });
    parts.push({ geo: B(2.5, 0.18, 0.5), color: IRON, y: 0.84, z: ZC + 1.5 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.1, 0.5, 0.9), color: IRON2, x: s * 1.14, y: 0.62, z: ZC + 1.3 });
  }

  // --- roof ---
  parts.push({ geo: B(1.4, 0.16, 1.5), color: 0x9aa1a8, y: Y_ROOF + 0.06, z: 3.7 });               // cab air conditioner
  parts.push({ geo: B(1.2, 0.05, 1.3), color: 0x6d737a, y: Y_ROOF + 0.15, z: 3.7 });
  hornParts(parts, 0.42, Y_ROOF + 0.02, 2.5);
  parts.push({ geo: C(0.13, 0.07, 14), color: 0xe8eaee, x: -0.45, y: Y_ROOF + 0.03, z: 2.3 });       // satellite and radio aerials
  parts.push({ geo: C(0.02, 0.4, 6), color: 0x15171a, x: -0.5, y: Y_ROOF + 0.2, z: 1.6 });
  parts.push({ geo: B(1.6, 0.1, 5.4), color: 0x162538, y: Y_ROOF + 0.03, z: -0.6 });                 // long hatch over the engine
  for (const z of [1.0, -0.6, -2.2]) parts.push({ geo: B(1.62, 0.12, 0.05), color: 0x0c1420, y: Y_ROOF + 0.04, z });
  parts.push({ geo: B(0.9, 0.2, 0.9), color: 0x2a2d31, y: Y_ROOF + 0.1, z: -1.5 });                  // exhaust
  parts.push({ geo: B(0.7, 0.04, 0.7), color: 0x060708, y: Y_ROOF + 0.205, z: -1.5 });
  parts.push({ geo: B(1.7, 0.2, 3.3), color: 0x1b2a3d, y: Y_ROOF + 0.07, z: -5.1 });                 // radiator section
  roofFanParts(parts, 0, Y_ROOF + 0.16, -4.35, 0.72);
  roofFanParts(parts, 0, Y_ROOF + 0.16, -5.85, 0.72);
  for (const s of [-1, 1]) for (const z of [-6.6, -3.0, 0.6, 4.6]) parts.push({ geo: B(0.12, 0.08, 0.2), color: STEEL, x: s * 1.0, y: Y_ROOF - 0.1, z });   // lifting lugs

  // --- under the floor: fuel tank, air tanks, battery box, pipes ---
  parts.push({ geo: B(2.3, 0.62, 3.9), color: 0x15171a, y: 0.6, z: 0 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.31, 3.9, 16), color: 0x15171a, x: s * 0.86, y: 0.6, z: 0, rx: Math.PI / 2 });
    parts.push({ geo: C(0.07, 0.07, 10), color: 0xb3261e, x: s * 1.17, y: 0.78, z: 0.9, rz: Math.PI / 2 });      // fuel filler
    parts.push({ geo: B(0.04, 0.3, 0.12), color: 0xd9dde2, x: s * 1.17, y: 0.6, z: 0.4 });                        // sight glass
    parts.push({ geo: C(0.17, 1.5, 12), color: IRON2, x: s * 0.84, y: 0.62, z: -2.9, rx: Math.PI / 2 });          // air tanks
    parts.push({ geo: B(0.5, 0.5, 0.9), color: IRON, x: s * 0.94, y: 0.62, z: 2.75 });                            // battery / equipment boxes
    parts.push({ geo: C(0.03, 3.0, 6), color: STEEL, x: s * 1.2, y: 0.9, z: -1.2, rx: Math.PI / 2 });             // pipe runs
  }
  couplerParts(parts, ZC + 1.72, 1, { y: 0.92 });
  couplerParts(parts, ZR - 0.02, -1, { y: 0.92, hep: true });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  // number boards in the brow, either side of the centre line, lying on the surface
  for (const sd of [-1, 1]) {
    const { p, n } = nose.normalAt(3.62, sd * 0.6);
    const b = numberBoard(NUMBER);
    b.position.copy(p).addScaledVector(n, 0.012);
    b.lookAt(p.clone().addScaledVector(n, 1));
    group.add(b);
  }

  addRealBogie(group, wheels, 4.2, 0.46, { heavy: true, wheelbase: 2.05 });
  addRealBogie(group, wheels, -4.2, 0.46, { heavy: true, wheelbase: 2.05 });
  return {
    group, wheels, length: 14.6, bogieSpacing: 8.4, topY: Y_ROOF,
    stack: new THREE.Vector3(0, Y_ROOF + 0.25, -1.5), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.75, 5.4),
  };
}
