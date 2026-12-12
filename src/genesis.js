// genesis.js — the GE Genesis (P42DC), the engine on the front of most National Passenger
// long-distance trains for thirty years.
//
// Real one: 69 ft long, 10 ft wide, 14 ft 4 in tall. What makes a Genesis a Genesis:
//   · it is all flat plates and sharp creases, no curves anywhere
//   · the front goes straight up from the pilot to about half way, then there is a
//     crease and one flat face leans back all the way to the roof; the twin
//     headlights and the two windshield panes are in that leaning face
//   · the corners of the nose and the corners of the roof are cut off at an angle
//   · slab sides that run right up to the nose, with the cab window's front edge
//     leaning back along the same line
//   · a row of screened air intakes right under the roof line, a big fuel tank
// Paint is "Phase V", the scheme it wore longest: silver-grey with a broad blue band
// low on the body (its lower edge waves), a thin red line along the sill and a dark
// roof. It carries a road number but no lettering and no logo.
import * as THREE from 'three';
import { addRealBogie, couplerParts, roofFanParts, grabParts, hornParts, stepParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides } from './coachkit.js';
import { facetNose, bodyShell, numberBoard } from './dieselkit.js';

const SILVER = 0xb9bec5, BLUE = 0x12336b, RED = 0xc8102e, ROOF = 0x363b42;
const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, GLASS = 0x0a1118, LAMP = 0xfff6cc;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');

const ZR = -6.7, HW = 1.28;
const ZN = 5.0;               // the roof and its cut-off corners run this far forward as one section
const Z_FRONT = 6.6;          // the upright front plate
const CUT = 0.3;              // how much is cut off each corner of the nose (across and back)
const Y_SILL = 0.92, Y_SIDE0 = 1.05, Y_SIDE1 = 3.06, Y_ROOF = 3.82;
const Y_CREASE = 2.08;        // straight up to here, leaning back above
const RAKE = (Z_FRONT - CUT - ZN - 0.02) / (Y_ROOF - Y_CREASE);       // metres back for each metre up
const zFace = (y) => (y <= Y_CREASE ? Z_FRONT : Z_FRONT - (y - Y_CREASE) * RAKE);
const Z1 = Z_FRONT - CUT;     // the flat sides run to here (above the crease they are cut along the lean)
const NUMBER = '82';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);

// the roof corners are cut off at an angle
const SHOULDER = [[HW, Y_SIDE1], [1.25, 3.2], [0.96, 3.74], [0.82, Y_ROOF]];
const halfWidthAt = (y) => {
  if (y < Y_SIDE0) return HW - 0.06 * (Y_SIDE0 - y) / (Y_SIDE0 - Y_SILL);      // the sill tucks in a little
  if (y <= Y_SIDE1) return HW;
  for (let i = 1; i < SHOULDER.length; i++) {
    const a = SHOULDER[i - 1], b = SHOULDER[i];
    if (y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
  }
  return SHOULDER[SHOULDER.length - 1][0];
};

const SIDES = {
  key: 'genesis-p42b', z0: ZR, z1: Z1, y0: Y_SIDE0, y1: Y_SIDE1, px: 2048, noLining: true,
  paint(g, { X, Y, M, W, H, rect }) {
    g.fillStyle = hex(SILVER); g.fillRect(0, 0, W, H);
    // the blue band: straight along the top, a slow wave along the bottom
    g.fillStyle = hex(BLUE);
    g.beginPath();
    g.moveTo(X(Z1), Y(Y_CREASE)); g.lineTo(X(ZR), Y(Y_CREASE)); g.lineTo(X(ZR), Y(1.3));
    g.bezierCurveTo(X(-4.2), Y(1.18), X(-2.2), Y(1.62), X(0), Y(1.56));
    g.bezierCurveTo(X(2.0), Y(1.5), X(3.2), Y(1.2), X(4.3), Y(1.2));
    g.lineTo(X(Z1), Y(1.2));
    g.closePath(); g.fill();
    g.fillStyle = hex(RED); g.fillRect(...rect(ZR, Z1, 1.07, 1.13));
    g.fillStyle = hex(ROOF); g.fillRect(...rect(ZR, Z1, 2.98, Y_SIDE1));

    // screened air intakes under the roof line, louvres lower down
    const grille = (z0, z1, y0, y1) => {
      const [x, y, w, h] = rect(z0, z1, y0, y1);
      g.fillStyle = '#15191e'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(130,140,152,0.33)'; g.lineWidth = 1;
      for (let yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      for (let xx = x + 8; xx < x + w; xx += 8) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
      g.strokeStyle = '#4a515b'; g.lineWidth = 4; g.strokeRect(x, y, w, h);
    };
    for (const z of [-6.1, -4.75, -3.4, -2.05, -0.7]) grille(z, z + 1.2, 2.42, 2.92);
    const louvre = (z0, z1, y0, y1) => {
      const [x, y, w, h] = rect(z0, z1, y0, y1);
      g.fillStyle = '#8b9199'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 2;
      for (let yy = y + 5; yy < y + h; yy += 7) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.strokeRect(x, y, w, h);
    };
    louvre(0.9, 1.9, 2.42, 2.9);
    // access doors and seams
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
    for (const z of [-5.9, -4.6, -3.3, -2.0, -0.7, 0.6, 1.9]) g.strokeRect(...rect(z, z + 1.2, 1.2, 2.34));
    g.fillStyle = 'rgba(40,44,50,0.8)';
    for (const z of [-5.9, -4.6, -3.3, -2.0, -0.7, 0.6, 1.9]) { const [x, y] = rect(z + 1.02, z + 1.1, 1.72, 1.8); g.fillRect(x, y, 0.07 * M, 0.07 * M); }
    for (const z of [-6.4, 3.3, 4.45]) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }

    // cab door and cab window
    const glass = (z0, z1, y0, y1) => {
      const [x, y, w, h] = rect(z0, z1, y0, y1);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#34495d'); gr.addColorStop(0.5, '#101b27'); gr.addColorStop(1, '#070c12');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.strokeStyle = '#05080c'; g.lineWidth = 5; g.strokeRect(x, y, w, h);
    };
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3; g.strokeRect(...rect(3.55, 4.23, 1.08, 2.92));
    glass(3.69, 4.09, 2.36, 2.8);
    g.fillStyle = '#e3e6ea'; { const [x, y] = rect(4.11, 4.18, 1.9, 1.98); g.fillRect(x, y, 0.06 * M, 0.2 * M); }
    // the cab window: its front edge leans back along the same line as the windshield
    {
      const yb = 2.34, yt = 2.86, back = 4.85, lean = (y) => zFace(y) - CUT - 0.24;
      const path = () => { g.beginPath(); g.moveTo(X(back), Y(yb)); g.lineTo(X(lean(yb)), Y(yb)); g.lineTo(X(lean(yt)), Y(yt)); g.lineTo(X(back), Y(yt)); g.closePath(); };
      const gr = g.createLinearGradient(0, Y(yt), 0, Y(yb));
      gr.addColorStop(0, '#34495d'); gr.addColorStop(0.5, '#101b27'); gr.addColorStop(1, '#070c12');
      path(); g.fillStyle = gr; g.fill();
      g.strokeStyle = '#05080c'; g.lineWidth = 5; g.stroke();
      // the sliding pane's upright
      g.lineWidth = 3; g.beginPath(); g.moveTo(X(5.3), Y(yb)); g.lineTo(X(5.3), Y(yt)); g.stroke();
    }

    // road number in blue on the silver, under the cab window, and small at the back
    g.fillStyle = hex(BLUE); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 40px "Helvetica Neue", Arial, sans-serif';
    g.fillText(NUMBER, X(5.3), Y(2.21));
    g.fillStyle = '#f1f3f5'; g.font = '800 40px "Helvetica Neue", Arial, sans-serif';
    g.fillText(NUMBER, X(-6.0), Y(1.72));

    // road dirt
    const dirt = g.createLinearGradient(0, Y(1.7), 0, Y(Y_SIDE0));
    dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.28)');
    g.fillStyle = dirt; g.fillRect(0, Y(1.7), W, Y(Y_SIDE0) - Y(1.7));
    let seed = 23;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 50; i++) {
      const x = rnd() * W, h = 50 + rnd() * 220;
      g.fillStyle = `rgba(30,32,36,${0.03 + rnd() * 0.05})`;
      g.fillRect(x, Y(2.98), 2 + rnd() * 5, h);
    }

    // above the crease the side stops where the leaning corner plate begins: cut that corner away
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    const e = X(Z1) > X(ZR) ? 4 : -4;                                   // a little past the edge of the picture
    g.beginPath();
    g.moveTo(X(zFace(Y_CREASE) - CUT), Y(Y_CREASE));
    g.lineTo(X(Z1) + e, Y(Y_CREASE));
    g.lineTo(X(Z1) + e, Y(Y_SIDE1) - 4);
    g.lineTo(X(zFace(Y_SIDE1) - CUT), Y(Y_SIDE1) - 4);
    g.lineTo(X(zFace(Y_SIDE1) - CUT), Y(Y_SIDE1));
    g.closePath(); g.fill();
    g.restore();
  },
};

// The nose, in flat plates (facetNose in dieselkit.js). At each height the outline is:
// the front plate (its middle part is glass at windshield height, with a narrow frame
// beside it), the cut-off corner, and — above the flat sides and below them — a plate
// running back to the body.
const noseRow = (y, withSide) => {
  const w = halfWidthAt(y), zf = zFace(y);
  return { y, pts: [[0, zf], [w - CUT - 0.09, zf], [w - CUT, zf], [w, zf - CUT], [w, withSide ? ZN : zf - CUT]] };
};
const NOSE_ROWS = [
  noseRow(Y_SILL, true), noseRow(Y_SIDE0, true), noseRow(Y_SIDE0, false),
  noseRow(1.07, false), noseRow(1.13, false), noseRow(1.2, false), noseRow(Y_CREASE, false),
  noseRow(2.2, false), noseRow(2.48, false), noseRow(2.62, false), noseRow(2.98, false), noseRow(Y_SIDE1, false),
  noseRow(Y_SIDE1, true), noseRow(3.2, true), noseRow(3.4, true), noseRow(3.48, true), noseRow(3.74, true), noseRow(Y_ROOF, true),
];
const nosePaint = (y, r, k) => {
  if (y < Y_SIDE0) return IRON;                         // the sill and the beam over the pilot
  if (k === 3) return y > Y_SIDE1 ? ROOF : null;        // (the painted sides cover the rest)
  if (y < 1.07) return IRON;
  if (y < 1.13) return RED;
  if (y < 1.2) return SILVER;
  if (y < Y_CREASE) return BLUE;
  if (k === 0 && y > 2.62 && y < 3.4) return GLASS;     // the windshield (its post is added after)
  if (y > 3.48) return ROOF;
  return SILVER;
};

export function buildGenesis() {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  addPaintedSides(group, SIDES, HW);
  bodyShell(parts, { zr: ZR, zc: ZN, halfW: HW, ySide0: Y_SIDE0, ySill: Y_SILL, shoulder: SHOULDER, roof: ROOF, sill: IRON, rear: SILVER, B, flat: true });
  const nose = facetNose(parts, { rows: NOSE_ROWS, paint: nosePaint, lid: ROOF, zBack: ZN });
  const zAt = nose.zAt;
  const slope = Math.atan(RAKE);                                // how far the upper face leans back
  parts.push({ geo: B(HW * 2 - 0.4, 0.1, Z_FRONT - ZN - 0.1), color: IRON, y: Y_SILL - 0.02, z: (ZN + Z_FRONT - 0.1) / 2 });   // floor under the cab

  // --- the face: windshield post and gasket, twin headlights, ditch lights ---
  const yW0 = 2.62, yW1 = 3.4, postLen = (yW1 - yW0) / Math.cos(slope);
  parts.push({ geo: B(0.13, postLen, 0.06), color: SILVER, y: (yW0 + yW1) / 2, z: zFace((yW0 + yW1) / 2) + 0.012, rx: -slope });
  parts.push({ geo: B(1.78, 0.045, 0.05), color: 0x07090b, y: yW0 + 0.01, z: zFace(yW0 + 0.01) + 0.01 });
  parts.push({ geo: B(0.74, 0.3, 0.06), color: 0x0c0e11, y: 2.34, z: zFace(2.34) + 0.005, rx: -slope });
  parts.push({ geo: B(0.8, 0.36, 0.03), color: STEEL, y: 2.34, z: zFace(2.34) - 0.008, rx: -slope });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.105, 0.06, 18), color: LAMP, x: s * 0.17, y: 2.34, z: zFace(2.34) + 0.04, rx: Math.PI / 2 - slope });
    const zx = zAt(1.3, 0.8);
    parts.push({ geo: B(0.28, 0.24, 0.1), color: 0x0c0e11, x: s * 0.8, y: 1.3, z: zx - 0.01 });
    parts.push({ geo: C(0.09, 0.06, 16), color: LAMP, x: s * 0.8, y: 1.3, z: zx + 0.05, rx: Math.PI / 2 });
    parts.push({ geo: C(0.045, 0.05, 12), color: 0xb3261e, x: s * 0.8, y: 1.62, z: zx + 0.03, rx: Math.PI / 2 });
    parts.push({ geo: B(0.025, 0.58, 0.025), color: 0x0b0c0e, x: s * 0.42, y: 2.9, z: zFace(2.9) + 0.03, rz: s * 0.5, rx: -slope });   // wipers
    // grab irons on the cut-off corners
    parts.push({ geo: C(0.016, 0.9, 6), color: STEEL, x: s * (HW - CUT / 2 + 0.03), y: 1.6, z: Z_FRONT - CUT / 2 + 0.03 });
    // cab door hand rails and steps
    grabParts(parts, s * (HW + 0.045), 2.0, 3.49, 1.7);
    grabParts(parts, s * (HW + 0.045), 2.0, 4.29, 1.7);
    stepParts(parts, s, 1.22, 1.0, 3.89, 3);
  }
  // pilot: a deep beam with a plough under it
  {
    const sh = new THREE.Shape();
    sh.moveTo(-1.26, 0); sh.lineTo(1.26, 0); sh.lineTo(1.1, -0.6); sh.lineTo(-1.1, -0.6); sh.closePath();
    parts.push({ geo: new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }), color: 0x15171a, y: 0.92, z: Z_FRONT - 0.16, rx: -0.4 });
    parts.push({ geo: B(2.48, 0.18, 0.5), color: IRON, y: 0.84, z: Z_FRONT - 0.3 });
  }

  // --- back wall: door, marker and back-up lights ---
  parts.push({ geo: B(0.84, 2.0, 0.05), color: 0x9aa0a8, y: 2.1, z: ZR - 0.03 });
  parts.push({ geo: B(0.4, 0.46, 0.06), color: GLASS, y: 2.6, z: ZR - 0.04 });
  parts.push({ geo: B(1.3, 0.06, 0.4), color: IRON2, y: Y_SILL + 0.14, z: ZR - 0.2 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.07, 0.05, 12), color: 0xb3261e, x: s * 0.92, y: 2.9, z: ZR - 0.03, rx: Math.PI / 2 });
    parts.push({ geo: C(0.08, 0.05, 12), color: LAMP, x: s * 0.2, y: 3.3, z: ZR - 0.03, rx: Math.PI / 2 });
    grabParts(parts, s * 0.56, 2.05, ZR - 0.07, 1.5);
  }

  // --- roof ---
  parts.push({ geo: B(1.3, 0.14, 1.2), color: 0x7d838c, y: Y_ROOF + 0.05, z: 3.9 });                 // cab air conditioner
  hornParts(parts, 0.36, Y_ROOF + 0.02, 2.9);
  parts.push({ geo: C(0.02, 0.42, 6), color: 0x15171a, x: -0.4, y: Y_ROOF + 0.2, z: 2.5 });
  parts.push({ geo: B(1.5, 0.08, 4.4), color: 0x2c3138, y: Y_ROOF + 0.02, z: -0.4 });                 // hatches over the engine
  for (const z of [1.0, -0.4, -1.8]) parts.push({ geo: B(1.52, 0.1, 0.05), color: 0x1a1d22, y: Y_ROOF + 0.03, z });
  parts.push({ geo: B(0.8, 0.26, 1.1), color: 0x26292e, y: Y_ROOF + 0.12, z: -2.0 });                 // exhaust stack
  parts.push({ geo: B(0.6, 0.04, 0.9), color: 0x060708, y: Y_ROOF + 0.255, z: -2.0 });
  parts.push({ geo: B(1.56, 0.16, 3.0), color: 0x2c3138, y: Y_ROOF + 0.06, z: -4.9 });                // radiator section
  roofFanParts(parts, 0, Y_ROOF + 0.13, -4.0, 0.6);
  roofFanParts(parts, 0, Y_ROOF + 0.13, -5.3, 0.6);
  roofFanParts(parts, 0, Y_ROOF + 0.13, -6.2, 0.36);

  // --- under the floor: the big fuel tank, air tanks, boxes ---
  parts.push({ geo: B(2.3, 0.64, 4.3), color: 0x15171a, y: 0.6, z: 0 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.32, 4.3, 16), color: 0x15171a, x: s * 0.86, y: 0.6, z: 0, rx: Math.PI / 2 });
    parts.push({ geo: C(0.07, 0.07, 10), color: 0xb3261e, x: s * 1.18, y: 0.8, z: 1.0, rz: Math.PI / 2 });
    parts.push({ geo: B(0.04, 0.3, 0.12), color: 0xd9dde2, x: s * 1.18, y: 0.6, z: 0.5 });
    parts.push({ geo: C(0.16, 1.2, 12), color: IRON2, x: s * 0.84, y: 0.62, z: -3.0, rx: Math.PI / 2 });
    parts.push({ geo: B(0.5, 0.5, 0.8), color: IRON, x: s * 0.94, y: 0.62, z: 2.9 });
  }
  couplerParts(parts, Z_FRONT - 0.06, 1, { y: 0.92 });
  couplerParts(parts, ZR - 0.02, -1, { y: 0.92, hep: true });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  // number boards in the corners of the brow
  for (const sd of [-1, 1]) {
    const { p, n } = nose.normalAt(3.6, sd * 0.44);
    const b = numberBoard(NUMBER, 0.34, 0.17);
    b.position.copy(p).addScaledVector(n, 0.012);
    b.lookAt(p.clone().addScaledVector(n, 1));
    group.add(b);
  }

  addRealBogie(group, wheels, 4.3, 0.47, { heavy: true, wheelbase: 2.0 });
  addRealBogie(group, wheels, -4.3, 0.47, { heavy: true, wheelbase: 2.0 });
  return {
    group, wheels, length: 14.0, bogieSpacing: 8.6, topY: Y_ROOF,
    stack: new THREE.Vector3(0, Y_ROOF + 0.3, -2.0), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.95, 5.3),
  };
}
