// superchief.js — the Santa Fe Super Chief: an EMD F7 in the red "Warbonnet" paint,
// fluted stainless-steel coaches and the round-ended observation car.
//
// Real F7: 50 ft 8 in long, 10 ft 8 in wide, 15 ft tall. What makes it an F-unit:
//   · the "bulldog" nose: a round snout low down, two flat windshield panes above it
//     with a wide post between them, one big headlight in the top of the snout
//   · a roof that is one smooth arc from side to side
//   · round porthole windows in the engine-room sides, a stainless grille under the roof
//   · four radiator fans in a row on the roof
// The Warbonnet: red nose and cab, the red sweeping down behind the cab door and
// trailing back along the roof line, edged in yellow with black pinstripes, on a
// silver body with fluted stainless panels. It carries a road number but no
// lettering and no emblem (the old model had a railroad's emblem on the nose).
import * as THREE from 'three';
import { addRealBogie, couplerParts, roofFanParts, grabParts, hornParts, stepParts, underbodyParts, diaphragmParts, roofVentParts } from './gfx/trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';
import { noseShell, smoothRows, bodyShell, numberBoard } from './dieselkit.js';

const RED = 0xc8102e, YELLOW = 0xf2c12e, SILVER = 0xc3c8ce, STEEL = 0xbcc1c7, STEEL_DK = 0x9aa0a8, BLACK = 0x15171a;
const IRON = 0x202226, IRON2 = 0x2c2f33, GLASS = 0x0a1118, LAMP = 0xfff6cc;
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);

// =============================== the F7 ===============================
const ZR = -6.4, ZC = 4.2, HW = 1.33;
const Y_SILL = 0.95, Y_SIDE0 = 1.05, Y_SIDE1 = 3.3, Y_ROOF = 3.98;
const NUMBER = '37';
// the roof: one arc from the top of the side to the centre line
const F_SHOULDER = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 10) * Math.PI / 2;
  return [0.3 + (HW - 0.3) * Math.cos(a), Y_SIDE1 + (Y_ROOF - Y_SIDE1) * Math.sin(a)];
});
const fHalfWidth = (y) => {
  if (y <= Y_SIDE1) return HW;
  for (let i = 1; i < F_SHOULDER.length; i++) {
    const a = F_SHOULDER[i - 1], b = F_SHOULDER[i];
    if (y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
  }
  return F_SHOULDER[F_SHOULDER.length - 1][0];
};
// where the red ends on the side: down behind the cab door, back along the roof line
const bonnet = (g, X, Y) => {
  g.beginPath();
  g.moveTo(X(ZC), Y(Y_SIDE0));
  g.lineTo(X(1.55), Y(Y_SIDE0));
  g.bezierCurveTo(X(1.0), Y(1.9), X(0.2), Y(2.75), X(-1.4), Y(2.98));
  g.bezierCurveTo(X(-2.6), Y(3.12), X(-3.8), Y(3.2), X(-4.6), Y(Y_SIDE1));
};
const F_SIDES = {
  key: 'f7-warbonnet', z0: ZR, z1: ZC, y0: Y_SIDE0, y1: Y_SIDE1, px: 2048, noLining: true,
  paint(g, { X, Y, M, W, H, rect, window }) {
    g.fillStyle = hex(SILVER); g.fillRect(0, 0, W, H);
    // fluted stainless panels along the lower body
    {
      const [x, y, w, h] = rect(ZR, 1.4, 1.2, 2.02);
      for (let yy = y; yy < y + h; yy += 8) {
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, yy, w, 2.5);
        g.fillStyle = 'rgba(20,26,34,0.24)'; g.fillRect(x, yy + 4.5, w, 2.5);
      }
    }
    // the stainless grille under the roof line
    {
      const [x, y, w, h] = rect(ZR + 0.25, 1.9, 2.92, 3.24);
      g.fillStyle = '#8f959c'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.5;
      for (let yy = y + 3; yy < y + h; yy += 5) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
      g.strokeStyle = 'rgba(20,26,34,0.5)'; g.lineWidth = 2;
      for (let xx = x; xx <= x + w + 1; xx += 0.52 * M) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
    }
    // louvres between the portholes, access doors, seams
    {
      const [x, y, w, h] = rect(-2.85, -1.75, 2.12, 2.62);
      g.fillStyle = '#a4a9b0'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(20,26,34,0.55)'; g.lineWidth = 2;
      for (let xx = x + 5; xx < x + w; xx += 7) { g.beginPath(); g.moveTo(xx, y + 3); g.lineTo(xx, y + h - 3); g.stroke(); }
      g.strokeRect(x, y, w, h);
    }
    g.strokeStyle = 'rgba(20,26,34,0.3)'; g.lineWidth = 2;
    for (const z of [-5.6, -4.5, -0.6, 0.5]) g.strokeRect(...rect(z, z + 1.0, 1.22, 2.8));
    for (const z of [-6.1, 1.5]) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }

    // the Warbonnet: red, with a yellow edge and black pinstripes
    bonnet(g, X, Y); g.lineTo(X(ZC), Y(Y_SIDE1)); g.closePath(); g.fillStyle = hex(RED); g.fill();
    bonnet(g, X, Y); g.strokeStyle = '#0b0c0e'; g.lineWidth = 0.15 * M; g.stroke();
    bonnet(g, X, Y); g.strokeStyle = hex(YELLOW); g.lineWidth = 0.1 * M; g.stroke();
    // red line along the sill, yellow and black above it
    g.fillStyle = '#0b0c0e'; g.fillRect(...rect(ZR, 1.55, 1.05, 1.2));
    g.fillStyle = hex(YELLOW); g.fillRect(...rect(ZR, 1.55, 1.07, 1.18));
    g.fillStyle = hex(RED); g.fillRect(...rect(ZR, 1.55, 1.05, 1.13));

    // cab door and its window, the cab side window
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(...rect(2.42, 3.08, 1.1, 3.12));
    g.fillStyle = '#e3e6ea'; { const [x, y] = rect(2.5, 2.56, 1.95, 2.1); g.fillRect(x, y, 0.06 * M, 0.18 * M); }
    window(2.55, 2.95, 2.5, 3.0, 0.06);
    window(3.24, 4.0, 2.5, 3.02, 0.08);
    // portholes in the engine room
    for (const z of [-1.2, -3.4]) window(z - 0.27, z + 0.27, 2.1, 2.64, 0.27);

    // road number, small, near the back
    g.fillStyle = '#0b0c0e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 38px "Helvetica Neue", Arial, sans-serif';
    g.fillText(NUMBER, X(-5.75), Y(2.5));

    // road dirt
    const dirt = g.createLinearGradient(0, Y(1.8), 0, Y(Y_SIDE0));
    dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.26)');
    g.fillStyle = dirt; g.fillRect(0, Y(1.8), W, Y(Y_SIDE0) - Y(1.8));
  },
};
// the bulldog nose, from the bottom of the pilot up (see dieselkit.js)
const F_KEYS = [
  { y: 0.36, L: 1.7, n: 2.7 }, { y: 0.66, L: 1.98, n: 2.6 }, { y: 0.95, L: 2.12, n: 2.55 }, { y: 1.3, L: 2.26, n: 2.45 },
  { y: 1.7, L: 2.3, n: 2.35 }, { y: 2.05, L: 2.24, n: 2.3 }, { y: 2.34, L: 2.04, n: 2.3 }, { y: 2.56, L: 1.72, n: 2.35 },
  { y: 2.7, L: 1.38, n: 2.45 }, { y: 2.76, L: 1.24, n: 2.5 },
  { y: 3.0, L: 1.03, n: 2.55 }, { y: 3.24, L: 0.82, n: 2.6 }, { y: 3.48, L: 0.61, n: 2.7 },
  { y: 3.7, L: 0.42, n: 2.8 }, { y: 3.88, L: 0.2, n: 2.9 }, { y: Y_ROOF, L: 0.04, n: 3.0 },
];
const F_ROWS = smoothRows(F_KEYS, [
  0.36, 0.5, 0.66, 0.8, 0.95, 1.05, 1.2, 1.24, 1.36, 1.4, 1.55, 1.7, 1.88, 2.05, 2.2, 2.34, 2.46, 2.56, 2.64, 2.7, 2.76,
  2.88, 3.0, 3.12, 3.24, 3.36, 3.48, 3.6, 3.7, 3.8, 3.88, 3.94, Y_ROOF,
]);
// The Texas Special: all red, fluted stainless along the lower side, a silver line above it
const T_SIDES = {
  key: 'f7-texas-special', z0: ZR, z1: ZC, y0: Y_SIDE0, y1: Y_SIDE1, px: 2048, noLining: true,
  paint(g, { X, Y, M, W, H, rect, window }) {
    g.fillStyle = hex(RED); g.fillRect(0, 0, W, H);
    {
      const [x, y, w, h] = rect(ZR, ZC, 1.2, 2.02);
      g.fillStyle = hex(STEEL); g.fillRect(x, y, w, h);
      for (let yy = y; yy < y + h; yy += 8) {
        g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, yy, w, 2.5);
        g.fillStyle = 'rgba(20,26,34,0.24)'; g.fillRect(x, yy + 4.5, w, 2.5);
      }
    }
    g.fillStyle = hex(SILVER); g.fillRect(...rect(ZR, ZC, 2.06, 2.13));
    {
      const [x, y, w, h] = rect(ZR + 0.25, 1.9, 2.92, 3.24);
      g.fillStyle = '#8f959c'; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.5;
      for (let yy = y + 3; yy < y + h; yy += 5) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    }
    g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(...rect(2.42, 3.08, 1.1, 3.12));
    window(2.55, 2.95, 2.5, 3.0, 0.06);
    window(3.24, 4.0, 2.5, 3.02, 0.08);
    for (const z of [-1.2, -3.4]) window(z - 0.27, z + 0.27, 2.24, 2.78, 0.27);
    g.fillStyle = hex(SILVER); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 38px "Helvetica Neue", Arial, sans-serif';
    g.fillText('2005', X(-5.6), Y(2.5));
    const dirt = g.createLinearGradient(0, Y(1.8), 0, Y(Y_SIDE0));
    dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.26)');
    g.fillStyle = dirt; g.fillRect(0, Y(1.8), W, Y(Y_SIDE0) - Y(1.8));
  },
};
const tNosePaint = (y, th) => {
  if (y > 1.24 && y < 1.36) return SILVER;
  if (y > 2.76 && y < 3.48 && th > 7 && th < 50) return GLASS;
  return RED;
};
const F_SCHEMES = {
  warbonnet: { sides: F_SIDES, nose: (y, th) => fNosePaint(y, th), roofRear: 0x6b7078, number: NUMBER, rear: SILVER, herald: 'santafe' },
  texas: { sides: T_SIDES, nose: tNosePaint, roofRear: 0x9e1626, number: '2005', rear: RED },
};
const fNosePaint = (y, th) => {
  if (y > 1.2 && y < 1.24) return BLACK;
  if (y > 1.24 && y < 1.36) return YELLOW;                // the yellow band round the nose
  if (y > 1.36 && y < 1.4) return BLACK;
  if (y > 2.76 && y < 3.48 && th > 7 && th < 50) return GLASS;   // two panes, a wide post between them
  return RED;
};

// The Santa Fe's nose emblem: a yellow band swelling to an oval, edged in black, with the cross in a circle and the name.
let _herald = null;
function heraldMat(kind) {
  if (_herald) return _herald;
  const c = document.createElement('canvas'); c.width = 512; c.height = 192;
  const g = c.getContext('2d'), W = 512, H = 192, cy = H / 2;
  const band = (inset, color) => {
    g.fillStyle = color; g.beginPath();
    g.moveTo(0, cy - 18 + inset); g.lineTo(96, cy - 18 + inset);
    g.bezierCurveTo(150, cy - 20 + inset, 170, 8 + inset, W / 2, 8 + inset);
    g.bezierCurveTo(W - 170, 8 + inset, W - 150, cy - 20 + inset, W - 96, cy - 18 + inset); g.lineTo(W, cy - 18 + inset);
    g.lineTo(W, cy + 18 - inset); g.lineTo(W - 96, cy + 18 - inset);
    g.bezierCurveTo(W - 150, cy + 20 - inset, W - 170, H - 8 - inset, W / 2, H - 8 - inset);
    g.bezierCurveTo(170, H - 8 - inset, 150, cy + 20 - inset, 96, cy + 18 - inset); g.lineTo(0, cy + 18 - inset); g.closePath(); g.fill();
  };
  band(0, '#15171a'); band(6, '#f2c12e');
  // the cross in its circle, the name across it
  g.strokeStyle = '#15171a'; g.lineWidth = 7; g.beginPath(); g.arc(W / 2, cy, 62, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#15171a'; g.fillRect(W / 2 - 13, cy - 60, 26, 120); g.fillRect(W / 2 - 60, cy - 15, 120, 30);
  g.fillStyle = '#f2c12e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 23px Georgia, "Times New Roman", serif';
  g.fillText('Santa Fe', W / 2, cy + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (_herald = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 }));
}
export const buildWarbonnet = () => buildFUnit('warbonnet');
export const buildTexasSpecialLoco = () => buildFUnit('texas');
function buildFUnit(schemeName) {
  const SC = typeof schemeName === 'string' ? F_SCHEMES[schemeName] : schemeName;
  const CABC = SC.cab ?? RED;                                 // the colour over the cab and round the windshield
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  addPaintedSides(group, SC.sides, HW);
  // roof: red over the cab, weathered silver behind
  const inside = new THREE.Vector3(0, 2.2, 0);
  const full = [...F_SHOULDER, ...F_SHOULDER.slice().reverse().map(([x, y]) => [-x, y])];
  const ZCAB = 1.3;                                           // the red roof starts here
  bodyShell(parts, { zr: ZR, zc: ZCAB, halfW: HW, ySide0: Y_SIDE0, ySill: Y_SILL, shoulder: F_SHOULDER, roof: SC.roofRear, sill: IRON, rear: SC.rear, B });
  parts.push({ geo: sweepGeo(full, ZCAB, ZC, inside), color: CABC });
  for (const s of [1, -1]) parts.push({ geo: sweepGeo([[s * HW, Y_SIDE0], [s * (HW - 0.06), Y_SILL], [s * (HW - 0.26), Y_SILL - 0.04]], ZCAB, ZC + 0.05, inside), color: IRON });
  parts.push({ geo: B(HW * 2 - 0.4, 0.1, ZC - ZCAB), color: IRON, y: Y_SILL - 0.02, z: (ZC + ZCAB) / 2 });
  const nose = noseShell(parts, { rows: F_ROWS, cols: 36, zc: ZC, halfWidthAt: fHalfWidth, paint: SC.nose, lid: CABC, yRoof: Y_ROOF });
  const zAt = nose.zAt;

  // --- nose: the big headlight, number boards, windshield post, grab irons, coupler door ---
  {
    const { p, n } = nose.normalAt(2.42, 0);
    const tilt = Math.atan2(n.y, n.z);
    // a chrome bezel standing a little proud of the nose, the lens set back inside it
    parts.push({ geo: new THREE.CylinderGeometry(0.26, 0.29, 0.14, 24, 1, true), color: 0x9aa0a8, x: 0, y: p.y, z: p.z + 0.02, rx: Math.PI / 2 - tilt });
    parts.push({ geo: new THREE.RingGeometry(0.2, 0.26, 24), color: 0xaeb4bb, x: 0, y: p.y + 0.07 * Math.sin(tilt), z: p.z + 0.02 + 0.07 * Math.cos(tilt), rx: -tilt });
    parts.push({ geo: C(0.2, 0.1, 22), color: LAMP, x: 0, y: p.y, z: p.z + 0.03, rx: Math.PI / 2 - tilt });
  }
  parts.push({ geo: B(0.3, 0.9, 0.06), color: CABC, y: 3.12, z: (zAt(2.76) + zAt(3.48)) / 2 + 0.01, rx: -Math.atan2(zAt(2.76) - zAt(3.48), 0.72) });   // the post
  for (const s of [-1, 1]) {
    grabParts(parts, s * 0.5, 1.75, zAt(1.75, 0.5) + 0.03, 0.9);
    parts.push({ geo: B(0.03, 0.5, 0.03), color: 0x0b0c0e, x: s * 0.52, y: 3.0, z: zAt(3.0, 0.52) + 0.03, rz: s * 0.4, rx: -0.7 });   // wipers
    // classification lamps high on the nose corners
    parts.push({ geo: C(0.06, 0.06, 12), color: 0xe8eaee, x: s * 0.98, y: 2.56, z: zAt(2.56, 0.98) + 0.02, rx: Math.PI / 2 });
    // cab door hand rails and steps
    grabParts(parts, s * (HW + 0.045), 2.1, 2.36, 1.8);
    grabParts(parts, s * (HW + 0.045), 2.1, 3.14, 1.8);
    stepParts(parts, s, 1.26, 1.02, 2.75, 3);
  }
  parts.push({ geo: B(0.34, 0.3, 0.3), color: IRON, y: 0.9, z: zAt(0.9) + 0.02 });                      // coupler pocket in the pilot
  if (SC.herald) {
    // the railroad's emblem on the nose (the "cigar band"): a drawn picture laid on the curve of the nose
    const [y0, y1, xw] = [0.98, 1.62, 0.86], NX = 12, NY = 5, pos = [], uv = [], idx = [];
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const x = -xw + 2 * xw * i / NX, y = y0 + (y1 - y0) * j / NY, { p, n } = nose.normalAt(y, x);
      pos.push(p.x + n.x * 0.014, p.y + n.y * 0.014, p.z + n.z * 0.014); uv.push(i / NX, j / NY);
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, heraldMat(SC.herald));
    m.renderOrder = 1;
    group.add(m);
  }

  // dark inside, so the cab windows and portholes are not see-through
  parts.push({ geo: B(HW * 2 - 0.16, 2.1, ZC - ZR - 0.3), color: 0x101317, y: 2.2, z: (ZC + ZR) / 2 });

  // --- back wall: door, lights ---
  parts.push({ geo: B(0.84, 2.0, 0.05), color: 0x9aa0a8, y: 2.1, z: ZR - 0.03 });
  parts.push({ geo: B(0.4, 0.46, 0.06), color: GLASS, y: 2.6, z: ZR - 0.04 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.07, 0.05, 12), color: 0xb3261e, x: s * 0.95, y: 3.0, z: ZR - 0.03, rx: Math.PI / 2 });

  // --- roof: four radiator fans, the dynamic brake fan, exhaust stacks, horns, steam vents ---
  for (const z of [1.6, 0.5, -2.9, -4.0]) roofFanParts(parts, 0, Y_ROOF + 0.02, z, 0.44);
  roofFanParts(parts, 0, Y_ROOF + 0.02, -1.2, 0.56);
  for (const z of [-0.35, -2.05]) { parts.push({ geo: B(0.5, 0.14, 0.26), color: 0x2a2d31, y: Y_ROOF + 0.05, z }); parts.push({ geo: B(0.4, 0.03, 0.18), color: 0x060708, y: Y_ROOF + 0.125, z }); }
  hornParts(parts, 0.32, Y_ROOF - 0.03, 2.9);
  hornParts(parts, -0.32, Y_ROOF - 0.03, 2.9);
  parts.push({ geo: C(0.16, 0.2, 12), color: 0x8a9098, x: 0.3, y: Y_ROOF + 0.06, z: -5.5 });           // steam generator stack
  parts.push({ geo: B(0.5, 0.1, 0.5), color: 0x7d838c, x: -0.3, y: Y_ROOF + 0.02, z: -5.6 });

  // --- under the floor: skirts, fuel and water tanks, battery boxes ---
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.05, 0.42, 5.0), color: 0x8f959c, x: s * (HW - 0.04), y: 0.78, z: -0.9 });    // skirt between the trucks
    parts.push({ geo: C(0.3, 3.4, 16), color: IRON, x: s * 0.8, y: 0.62, z: -0.9, rx: Math.PI / 2 });
    parts.push({ geo: B(0.5, 0.45, 0.8), color: IRON2, x: s * 0.9, y: 0.66, z: 1.7 });
  }
  parts.push({ geo: B(2.2, 0.56, 3.4), color: IRON, y: 0.62, z: -0.9 });
  couplerParts(parts, ZC + 2.18, 1, { y: 0.92 });
  couplerParts(parts, ZR - 0.02, -1, { y: 0.92, hep: true });

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);

  // number boards: angled out on the corners of the nose top
  for (const sd of [-1, 1]) {
    const { p, n } = nose.normalAt(2.62, sd * 0.78);
    const b = numberBoard(SC.number, 0.34, 0.2);
    b.position.copy(p).addScaledVector(n, 0.02);
    b.lookAt(p.clone().addScaledVector(n, 1));
    group.add(b);
  }

  addRealBogie(group, wheels, 4.3, 0.45, { heavy: true, wheelbase: 2.3 });
  addRealBogie(group, wheels, -4.3, 0.45, { heavy: true, wheelbase: 2.3 });
  return {
    group, wheels, length: 13, bogieSpacing: 8.6, topY: Y_ROOF,
    stack: new THREE.Vector3(0, Y_ROOF + 0.2, -0.35), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.12, 4.55),
  };
}

// =============================== the cars ===============================
// Fluted stainless-steel streamlined cars: ribbed below the windows and over the roof,
// a smooth window band, skirts between the trucks.
const CZ = 5.8, CHW = 1.3, C_SIDE0 = 1.0, C_SIDE1 = 3.24, C_ROOF = 3.7, C_FLOOR = 1.2, C_CEIL = 3.16;
const C_SHOULDER = Array.from({ length: 9 }, (_, i) => {
  const a = (i / 8) * Math.PI / 2;
  return [0.55 + (CHW - 0.55) * Math.cos(a), C_SIDE1 + (C_ROOF - C_SIDE1) * Math.sin(a)];
});
// scheme: { bands: [[color, y0, y1], …] } paints smooth sides in bands (no fluting);
//         { band: color } keeps the fluted steel and paints the window band
function carSides(key, { windows, door, num, round, scheme = {} }) {
  return {
    key, z0: -CZ, z1: CZ, y0: C_SIDE0, y1: C_SIDE1, px: 2048, lining: '#d8d2c6',
    cut: round ? (g, { rect }) => { g.fillRect(...rect(-CZ - 0.1, round, C_SIDE0 - 0.1, C_SIDE1 + 0.1)); } : null,
    paint(g, { X, Y, M, W, H, rect, window }) {
      if (scheme.bands) {
        for (const [c, y0, y1] of scheme.bands) { g.fillStyle = hex(c); g.fillRect(...rect(-CZ, CZ, y0, y1)); }
        g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1.5;
        for (let z = -CZ + 0.9; z < CZ; z += 1.45) { g.beginPath(); g.moveTo(X(z), 0); g.lineTo(X(z), H); g.stroke(); }
        if (door) {
          g.strokeStyle = 'rgba(10,14,20,0.6)'; g.lineWidth = 3; g.strokeRect(...rect(door - 0.36, door + 0.36, C_SIDE0 + 0.02, 3.0));
          window(door - 0.2, door + 0.2, 2.2, 2.82, 0.05);
        }
        g.fillStyle = scheme.ink || '#f1f3f5'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 26px "Helvetica Neue", Arial, sans-serif';
        g.fillText(num, X(0), Y(3.13));
        for (const [a, b] of windows) window(a, b, 2.16, 2.9, 0.12);
        const dirt0 = g.createLinearGradient(0, Y(1.5), 0, Y(C_SIDE0));
        dirt0.addColorStop(0, 'rgba(30,26,20,0)'); dirt0.addColorStop(1, 'rgba(30,26,20,0.28)');
        g.fillStyle = dirt0; g.fillRect(0, Y(1.5), W, Y(C_SIDE0) - Y(1.5));
        return;
      }
      const steel = g.createLinearGradient(0, 0, 0, H);
      steel.addColorStop(0, '#c9ced4'); steel.addColorStop(0.6, '#bcc1c7'); steel.addColorStop(1, '#a6abb2');
      g.fillStyle = steel; g.fillRect(0, 0, W, H);
      if (scheme.band != null) { g.fillStyle = hex(scheme.band); g.fillRect(...rect(-CZ, CZ, 2.06, 3.06)); }
      const ribs = (y0, y1) => {
        const [x, y, w, h] = rect(-CZ, CZ, y0, y1);
        for (let yy = y; yy < y + h; yy += 8) {
          g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, yy, w, 2.5);
          g.fillStyle = 'rgba(20,26,34,0.26)'; g.fillRect(x, yy + 4.5, w, 2.5);
        }
      };
      ribs(C_SIDE0 + 0.02, 2.0);
      ribs(3.06, C_SIDE1);
      g.strokeStyle = 'rgba(20,26,34,0.2)'; g.lineWidth = 1.5;
      for (let z = -CZ + 0.9; z < CZ; z += 1.45) { g.beginPath(); g.moveTo(X(z), Y(3.06)); g.lineTo(X(z), Y(2.0)); g.stroke(); }
      // a thin red line under the windows, the car number in the middle of the smooth band below it
      g.fillStyle = hex(RED); g.fillRect(...rect(-CZ, CZ, 2.02, 2.06));
      if (door) {
        g.fillStyle = '#b3b8be'; g.fillRect(...rect(door - 0.36, door + 0.36, C_SIDE0 + 0.02, 3.0));
        g.strokeStyle = 'rgba(10,14,20,0.7)'; g.lineWidth = 3; g.strokeRect(...rect(door - 0.36, door + 0.36, C_SIDE0 + 0.02, 3.0));
        window(door - 0.2, door + 0.2, 2.2, 2.82, 0.05);
      }
      g.fillStyle = scheme.band != null ? '#f1f3f5' : '#20242a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 26px "Helvetica Neue", Arial, sans-serif';
      g.fillText(num, X(0), Y(scheme.band != null ? 2.99 : 3.15));
      for (const [a, b] of windows) window(a, b, 2.16, 2.9, 0.12);
      const dirt = g.createLinearGradient(0, Y(1.5), 0, Y(C_SIDE0));
      dirt.addColorStop(0, 'rgba(30,26,20,0)'); dirt.addColorStop(1, 'rgba(30,26,20,0.28)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.5), W, Y(C_SIDE0) - Y(1.5));
    },
  };
}
const COACH_WINDOWS = Array.from({ length: 6 }, (_, i) => { const c = -3.9 + i * 1.5; return [c - 0.6, c + 0.6]; });
const COACH_SIDES = carSides('chief-coach', { windows: COACH_WINDOWS, door: 5.05, num: '3151' });
const OBS_ROUND = -3.7;                                    // behind this the observation car is round
const OBS_WINDOWS = Array.from({ length: 5 }, (_, i) => { const c = -2.7 + i * 1.5; return [c - 0.6, c + 0.6]; });
const OBS_SIDES = carSides('chief-obs', { windows: OBS_WINDOWS, door: 5.05, num: '3246', round: OBS_ROUND });

// what both cars share: roof, floor, ceiling, end walls, skirts, trucks
function carShell(group, parts, inner, { z0 = -CZ, roundEnd = false, roof = STEEL, skirt = STEEL_DK, end = STEEL_DK }) {
  const inside = new THREE.Vector3(0, 2.2, 0);
  const full = [...C_SHOULDER, ...C_SHOULDER.slice().reverse().map(([x, y]) => [-x, y])];
  parts.push({ geo: sweepGeo(full, z0, CZ, inside), color: roof });
  if (roof === STEEL) for (let z = z0 + 0.3; z <= CZ - 0.2; z += 0.5) parts.push({ geo: B(1.16, 0.02, 0.05), color: STEEL_DK, y: C_ROOF + 0.004, z });   // roof ribs
  parts.push({ geo: B(CHW * 2 - 0.1, 0.24, CZ - z0), color: IRON, y: C_SIDE0 - 0.1, z: (CZ + z0) / 2 });                               // frame
  for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.4, 5.4), color: skirt, x: s * (CHW - 0.04), y: 0.8, z: 0 });                   // skirts
  inner.push({ geo: B(CHW * 2 - 0.1, 0.05, CZ - z0 - 0.1), color: 0x5a4a42, y: C_FLOOR - 0.02, z: (CZ + z0) / 2 });                   // carpet
  inner.push({ geo: B(2.0, 0.04, CZ - z0 - 0.1), color: 0xe6e2d6, y: C_CEIL + 0.02, z: (CZ + z0) / 2 });                              // ceiling
  for (const s of [-1, 1]) {
    inner.push({ geo: sweepGeo([[s * (CHW - 0.05), C_SIDE1 - 0.14], [s * (CHW - 0.08), C_SIDE1 - 0.02], [s * 1.1, C_CEIL - 0.02], [s * 0.98, C_CEIL]], z0 + 0.05, CZ - 0.05, new THREE.Vector3(s * 6, 3, 0)), color: 0xe6e2d6 });
    inner.push({ geo: B(0.22, 0.03, CZ - z0 - 0.8), color: 0xfff2bf, x: s * 0.45, y: C_CEIL - 0.005, z: (CZ + z0) / 2 });             // lights
  }
  // end walls with the doorway, and the diaphragm
  for (const e of roundEnd ? [1] : [-1, 1]) {
    const sh = new THREE.Shape();
    const outline = [[-CHW, C_SIDE0], [CHW, C_SIDE0], ...C_SHOULDER, ...C_SHOULDER.slice().reverse().map(([x, y]) => [-x, y])];
    outline.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const door = new THREE.Path();
    door.moveTo(-0.4, C_FLOOR); door.lineTo(-0.4, C_FLOOR + 1.84); door.lineTo(0.4, C_FLOOR + 1.84); door.lineTo(0.4, C_FLOOR); door.closePath();
    sh.holes.push(door);
    const cap = new THREE.ShapeGeometry(sh);
    if (e < 0) cap.rotateY(Math.PI);
    parts.push({ geo: cap, color: end, z: e * CZ });
    const back = cap.clone(); back.rotateY(Math.PI);
    inner.push({ geo: back, color: 0xd8d2c6, z: e * (CZ - 0.03) });
    diaphragmParts(parts, e * CZ, e, { floor: C_FLOOR, w: 0.9, h: 1.86, reach: 0.69 });      // bellows that meet the next car's
  }
  roofVentParts(parts, { y: C_ROOF - 0.03, zs: [-4.3, 4.3].filter((z) => z > z0 + 1), kind: 'box', color: 0x8f959c });      // low ventilators at the car ends, clear of a dome
  underbodyParts(parts, { y: 0.56, z0: -2.5, z1: 2.5, w: 2.2 });
  for (const e of roundEnd ? [1] : [-1, 1]) couplerParts(parts, e * (CZ - 0.02), e, { y: 0.9, hep: true });
}
function seatRows(inner, seats, zs, color = 0x7a2630, dark = 0x64202a) {
  for (const z of zs) for (const s of [-1, 1]) {
    const x = s * 0.78;
    inner.push({ geo: B(0.9, 0.14, 0.5), color, x, y: C_FLOOR + 0.42, z });
    inner.push({ geo: B(0.9, 0.3, 0.46), color: 0x3a3f47, x, y: C_FLOOR + 0.2, z });
    inner.push({ geo: B(0.9, 0.6, 0.11), color: dark, x, y: C_FLOOR + 0.76, z: z - 0.27, rx: -0.14 });
    for (const k of [-0.23, 0.23]) inner.push({ geo: B(0.34, 0.16, 0.12), color: 0xe8e2d2, x: x + k, y: C_FLOOR + 1.08, z: z - 0.32, rx: -0.14 });
    seats.push({ x, z });
  }
}

// The same streamlined coach in other railroads' paint.
const DAY = [[0xc8102e, C_SIDE0, 2.06], [0xf37021, 2.06, 3.0], [0xc8102e, 3.0, C_SIDE1]];
const TXS_SIDES = carSides('txs-coach', { windows: COACH_WINDOWS, door: 5.05, num: '1201', scheme: { band: RED } });
const DAY_SIDES = carSides('day-coach', { windows: COACH_WINDOWS, door: 5.05, num: '2457', scheme: { bands: DAY } });
export const buildStreamliner = () => streamCoach(COACH_SIDES, {}, 0x7a2630, 0x64202a);                       // silver, to match the Warbonnet
export const buildTexasSpecialCoach = () => streamCoach(TXS_SIDES, {}, 0x2f4f85, 0x243f6c);
export const buildDaylightCoach = () => streamCoach(DAY_SIDES, { roof: 0x15171a, skirt: 0xc8102e, end: 0xc8102e }, 0x8a5a2a, 0x70481f);
function streamCoach(sides, shell, seat, seatDark) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [], inner = [], seats = [];
  carShell(group, parts, inner, shell);
  seatRows(inner, seats, [-4.2, -3.0, -1.8, -0.6, 0.6, 1.8, 3.0], seat, seatDark);
  for (const s of [-1, 1]) inner.push({ geo: B(0.36, 0.04, 8.6), color: 0xb9bec6, x: s * 1.02, y: 3.0, z: -0.6 });   // luggage racks
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  addPaintedSides(group, sides, CHW);
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.78, 9.6), color: 0xffffff, x: s * (CHW - 0.025), y: 2.53, z: -0.15 }))), COACH_GLASS));
  addRealBogie(group, wheels, 4.2, 0.4, { style: 'heritage', wheelbase: 1.9 });
  addRealBogie(group, wheels, -4.2, 0.4, { style: 'heritage', wheelbase: 1.9 });
  return {
    group, wheels, length: 12, bogieSpacing: 8.4, topY: C_ROOF,
    seat: { x: 0.78, y: C_FLOOR + 0.42, z: 4.4 },
    interior: { floorY: C_FLOOR, halfW: 0.3, zMin: -5.4, zMax: 5.4, seats, gangway: true, eye: 1.5, ceilY: C_CEIL },
  };
}

// round-end observation car — the Super Chief's tail, with a lit sign on the back
const DAY_OBS_SIDES = carSides('day-obs', { windows: OBS_WINDOWS, door: 5.05, num: '2954', round: OBS_ROUND, scheme: { bands: DAY } });
export const buildChiefObservation = () => streamObs(OBS_SIDES, {}, (y) => (y > 2.02 && y < 2.06 ? RED : STEEL));
export const buildDaylightObs = () => streamObs(DAY_OBS_SIDES, { roof: 0x15171a, skirt: 0xc8102e, end: 0xc8102e }, (y) => (y > 3.24 ? 0x15171a : y > 2.06 && y < 3.0 ? 0xf37021 : 0xc8102e));
function streamObs(sides, shell, tailColor) {
  const group = new THREE.Group();
  const wheels = [];
  const parts = [], inner = [], seats = [];
  carShell(group, parts, inner, { z0: OBS_ROUND, roundEnd: true, ...shell });
  // the round end: built like a nose (pointing forward), then turned round to the back
  const tail = [];
  const cHalf = (y) => {
    if (y <= C_SIDE1) return CHW;
    for (let i = 1; i < C_SHOULDER.length; i++) {
      const a = C_SHOULDER[i - 1], b = C_SHOULDER[i];
      if (y <= b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]);
    }
    return C_SHOULDER[C_SHOULDER.length - 1][0];
  };
  const R = CZ + OBS_ROUND;                                  // how far the round end reaches (2.1 m)
  const rows = smoothRows([
    { y: 0.9, L: R - 0.12, n: 2.2 }, { y: 1.1, L: R, n: 2.2 }, { y: 2.9, L: R, n: 2.2 }, { y: 3.2, L: R - 0.06, n: 2.2 },
    { y: 3.45, L: R - 0.4, n: 2.3 }, { y: 3.62, L: R - 1.0, n: 2.4 }, { y: C_ROOF, L: 0.3, n: 2.6 },
  ], [0.9, 1.0, 1.1, 2.02, 2.06, 2.16, 2.9, 3.06, 3.2, 3.33, 3.45, 3.55, 3.62, 3.67, C_ROOF]);
  noseShell(tail, {
    rows, cols: 36, zc: -OBS_ROUND, halfWidthAt: cHalf, lid: shell.roof != null ? shell.roof : STEEL, yRoof: C_ROOF,
    paint: (y, th, r, k) => {
      if (y < 1.1) return IRON;
      if (y > 2.16 && y < 2.9 && !(k % 6 === 0 || k % 6 === 5)) return GLASS;            // tall windows all the way round
      return tailColor(y);
    },
  });
  for (const t of tail) parts.push({ ...t, ry: Math.PI });
  // the same shape again just inside it, facing inward, so the round end has walls from the inside
  const lining = [];
  noseShell(lining, {
    rows: rows.map((r) => ({ y: r.y, L: Math.max(0.05, r.L - 0.05), n: r.n, w: cHalf(r.y) - 0.05 })), cols: 36, zc: -OBS_ROUND, halfWidthAt: cHalf, yRoof: C_ROOF,
    paint: (y, th, r, k) => (y > 2.16 && y < 2.9 && !(k % 6 === 0 || k % 6 === 5) ? null : (y < C_FLOOR ? null : 0xd8d2c6)),
  });
  for (const t of lining) {
    const ix = t.geo.index.array;
    for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; }
    t.geo.computeVertexNormals();
    inner.push({ ...t, ry: Math.PI });
  }
  // the lit sign on the back, marker lights, a grab rail
  parts.push({ geo: C(0.34, 0.06, 24), color: 0x2a2d31, y: 1.62, z: -CZ - 0.02, rx: Math.PI / 2 });
  parts.push({ geo: C(0.29, 0.07, 24), color: LAMP, y: 1.62, z: -CZ - 0.03, rx: Math.PI / 2 });
  parts.push({ geo: B(0.4, 0.07, 0.08), color: RED, y: 1.62, z: -CZ - 0.05 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.06, 0.06, 12), color: 0xb3261e, x: s * 0.86, y: 3.14, z: -CZ + 0.42, rx: Math.PI / 2 });
  couplerParts(parts, -CZ - 0.02, -1, { y: 0.9 });
  // inside: seats forward, lounge chairs facing out in the round end
  seatRows(inner, seats, [-0.6, 0.6, 1.8, 3.0, 4.2]);
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.62, x = Math.sin(a) * 0.72, z = OBS_ROUND - 0.5 - Math.cos(a) * 0.55;
    inner.push({ geo: B(0.5, 0.14, 0.5), color: 0x2f6f73, x, y: C_FLOOR + 0.42, z, ry: a });
    inner.push({ geo: B(0.5, 0.5, 0.1), color: 0x265a5e, x: x - Math.sin(a) * 0.25, y: C_FLOOR + 0.7, z: z + Math.cos(a) * 0.25, ry: a });
    seats.push({ x, z });
  }
  inner.push({ geo: C(1.2, 0.05, 28), color: 0x5a4a42, y: C_FLOOR - 0.02, z: OBS_ROUND - 0.45, sz: 1.25 });          // carpet in the round end
  inner.push({ geo: C(1.0, 0.04, 28), color: 0xe6e2d6, y: C_CEIL + 0.02, z: OBS_ROUND - 0.3, sz: 1.3 });
  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  addPaintedSides(group, sides, CHW);
  group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.03, 0.78, 8.2), color: 0xffffff, x: s * (CHW - 0.025), y: 2.53, z: 0.5 }))), COACH_GLASS));
  addRealBogie(group, wheels, 4.2, 0.4, { style: 'heritage', wheelbase: 1.9 });
  addRealBogie(group, wheels, -4.2, 0.4, { style: 'heritage', wheelbase: 1.9 });
  return {
    group, wheels, length: 12, bogieSpacing: 8.4, topY: C_ROOF,
    seat: { x: 0.78, y: C_FLOOR + 0.42, z: 4.4 },
    interior: { floorY: C_FLOOR, halfW: 0.3, zMin: -5.2, zMax: 5.4, seats, gangway: true, eye: 1.5, ceilY: C_CEIL },
  };
}

// =============================== any train's own colours ===============================
// The themed trains get the same real shapes: this F-unit, coach and dome car in whatever two
// colours the train is painted. Numbers only.
const mixc = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};
const lumc = (c) => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255;
const own = new Map();
export function buildFUnitIn({ body = 0x3a5dae, accent = 0xf2c12e, number = '101' } = {}) {
  const key = ['f', body, accent, number].join('|');
  if (!own.has(key)) {
    const dark = mixc(body, 0x000000, 0.35);
    const sides = {
      key: 'f7-own-' + key, z0: ZR, z1: ZC, y0: Y_SIDE0, y1: Y_SIDE1, px: 2048, noLining: true,
      paint(g, { X, Y, M, W, H, rect, window }) {
        g.fillStyle = hex(body); g.fillRect(0, 0, W, H);
        // a broad band of the second colour along the lower side, a thin line above it
        g.fillStyle = hex(accent); g.fillRect(...rect(ZR, ZC, 1.3, 1.9)); g.fillRect(...rect(ZR, ZC, 2.0, 2.07));
        {
          const [x, y, w, h] = rect(ZR + 0.25, 1.9, 2.92, 3.24);                 // the grille under the roof line
          g.fillStyle = '#8f959c'; g.fillRect(x, y, w, h);
          g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.5;
          for (let yy = y + 3; yy < y + h; yy += 5) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
          g.strokeStyle = 'rgba(20,26,34,0.5)'; g.lineWidth = 2;
          for (let xx = x; xx <= x + w + 1; xx += 0.52 * M) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
        }
        g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 2;
        for (const z of [-5.6, -4.5, -0.6, 0.5]) g.strokeRect(...rect(z, z + 1.0, 1.22, 2.8));
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; g.strokeRect(...rect(2.42, 3.08, 1.1, 3.12));
        g.fillStyle = '#e3e6ea'; { const [x, y] = rect(2.5, 2.56, 1.95, 2.1); g.fillRect(x, y, 0.06 * M, 0.18 * M); }
        window(2.55, 2.95, 2.5, 3.0, 0.06);
        window(3.24, 4.0, 2.5, 3.02, 0.08);
        for (const z of [-1.2, -3.4]) window(z - 0.27, z + 0.27, 2.24, 2.78, 0.27);
        g.fillStyle = lumc(body) > 0.6 ? '#1a1c20' : '#f1f3f5'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 38px "Helvetica Neue", Arial, sans-serif';
        g.fillText(number, X(-5.6), Y(2.5));
        const dirt = g.createLinearGradient(0, Y(1.8), 0, Y(Y_SIDE0));
        dirt.addColorStop(0, 'rgba(20,16,12,0)'); dirt.addColorStop(1, 'rgba(20,16,12,0.26)');
        g.fillStyle = dirt; g.fillRect(0, Y(1.8), W, Y(Y_SIDE0) - Y(1.8));
      },
    };
    const nose = (y, th) => {
      if ((y > 1.3 && y < 1.9) || (y > 2.0 && y < 2.07)) return accent;
      if (y > 2.76 && y < 3.48 && th > 7 && th < 50) return GLASS;
      return body;
    };
    own.set(key, { sides, nose, roofRear: dark, number, rear: body, cab: body });
  }
  return buildFUnit(own.get(key));
}
// glass dome over the middle of a coach roof: curved panes between bright ribs, a seat deck under it
const DOME_WINDOWS = [[-5.0, -3.9], [-3.6, -2.5], [2.5, 3.6], [3.9, 5.0]].filter(([a]) => a < 4.4);
function addDome(group) {
  const z0 = -2.3, z1 = 2.3, w = 1.02, h = 0.78, y0 = C_ROOF - 0.16;
  const arch = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [w * Math.cos(a), y0 + h * Math.sin(a)]; });
  const inside = new THREE.Vector3(0, y0, 0);
  const glass = [{ geo: sweepGeo(arch, z0, z1, inside), color: 0xffffff }];
  for (const e of [-1, 1]) {                                   // the sloped glass ends
    const sh = new THREE.Shape();
    arch.forEach(([x, y], i) => (i ? sh.lineTo(x, y - y0) : sh.moveTo(x, y - y0)));
    const g = new THREE.ShapeGeometry(sh);
    if (e < 0) g.rotateY(Math.PI);
    glass.push({ geo: g, color: 0xffffff, y: y0, z: e * (z1 + 0.0) });
  }
  group.add(new THREE.Mesh(mergeParts(glass), COACH_GLASS));
  const parts = [];
  for (let z = z0; z <= z1 + 0.01; z += 0.92) parts.push({ geo: sweepGeo(arch.map(([x, y]) => [x * 1.012, y0 + (y - y0) * 1.012]), z - 0.03, z + 0.03, inside), color: 0xc3c8ce });
  for (const s of [-1, 1]) parts.push({ geo: B(0.06, 0.08, z1 - z0 + 0.1), color: 0xc3c8ce, x: s * w, y: y0 + 0.03 });
  parts.push({ geo: B(0.05, 0.05, z1 - z0), color: 0xc3c8ce, y: y0 + h + 0.01 });
  parts.push({ geo: B(w * 2 - 0.1, 0.06, z1 - z0 - 0.1), color: 0x5a4a42, y: y0 + 0.02 });                 // the dome's floor
  for (let z = z0 + 0.5; z < z1 - 0.2; z += 0.86) for (const s of [-1, 1]) {
    parts.push({ geo: B(0.7, 0.1, 0.42), color: 0x7a2630, x: s * 0.5, y: y0 + 0.22, z });
    parts.push({ geo: B(0.7, 0.4, 0.09), color: 0x64202a, x: s * 0.5, y: y0 + 0.42, z: z - 0.22, rx: -0.12 });
  }
  const m = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  group.add(m);
}
export function buildCoachIn({ body = 0xe8e2d4, stripe = null, roof = 0x55555c, dome = false } = {}) {
  const key = ['c', body, stripe, dome].join('|');
  if (!own.has(key)) {
    const bands = [[body, C_SIDE0, C_SIDE1]];
    if (stripe != null) bands.push([stripe, 1.5, 1.74]);
    own.set(key, carSides('own-' + key, { windows: COACH_WINDOWS, door: 5.05, num: String(101 + (own.size * 37) % 880), scheme: { bands, ink: lumc(body) > 0.6 ? '#1a1c20' : '#f1f3f5' } }));
  }
  const seat = mixc(stripe ?? body, 0x30303a, 0.45);
  const car = streamCoach(own.get(key), { roof, skirt: mixc(body, 0x000000, 0.3), end: mixc(body, 0x000000, 0.12) }, seat, mixc(seat, 0x000000, 0.2));
  if (dome) { addDome(car.group); car.topY = C_ROOF + 0.65; }
  return car;
}
