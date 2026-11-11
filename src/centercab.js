// centercab.js — the little centre-cab yard switcher (a GE 44/50-ton industrial engine): the cab
// in the middle, a low sloping hood over an engine at each end, a walkway and handrails all the
// way round, footboards across both ends for the switchman. The Durango & Silverton's yard and
// shop switcher is one of these: No. 1, a 50-ton engine of 1957, painted black since 2018.
// Road number only: no lettering, no logo.
import * as THREE from 'three';
import { addRealBogie, couplerParts, hornParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';

const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, GLASS = 0x0a1118, LAMP = 0xfff6cc;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

const FW = 1.34;                          // half width of the frame, the walkway and the cab
const HH = 0.84;                          // half width of the hoods
const Y_DECK = 1.2;                       // top of the walkway
const Y_SIDE = 2.26;                      // the hoods' flat sides stop here; the sloping top sits on them
const Y_HOOD_CAB = 2.84, Y_HOOD_END = 2.5;
const Y_CAB = 3.26, Y_CABTOP = 3.58;
const CAB_TOP = [[FW + 0.07, Y_CAB], [FW - 0.02, 3.4], [FW - 0.3, 3.51], [0.5, Y_CABTOP]];
const both = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];

// one hood's painted side. cab: the end against the cab, out: the radiator end.
function hoodSide(o, cab, out) {
  const { color, accent } = o;
  const z0 = Math.min(cab, out), z1 = Math.max(cab, out), e = Math.sign(out - cab);
  return {
    key: ['cc-hood', color, accent, z0, z1].join('|'), z0, z1, y0: Y_DECK, y1: Y_SIDE, px: 1024, noLining: true,
    paint(g, { Y, M, W, H, rect }) {
      const R = (a, b, y0, y1) => rect(Math.min(cab + e * a, cab + e * b), Math.max(cab + e * a, cab + e * b), y0, y1);   // a, b: metres out from the cab
      const len = Math.abs(out - cab);
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      g.fillStyle = hex(accent); g.fillRect(...R(0, len, Y_DECK + 0.1, Y_DECK + 0.16));                 // one thin line low along the hood
      // the engine doors: tall panels with a latch each, louvres low in every other one
      const d0 = 0.14, d1 = len - 0.62, n = 4, dw = (d1 - d0) / n;
      for (let i = 0; i < n; i++) {
        const a = d0 + i * dw;
        g.strokeStyle = 'rgba(160,168,178,0.34)'; g.lineWidth = 2; g.strokeRect(...R(a + 0.02, a + dw - 0.02, Y_DECK + 0.22, Y_SIDE - 0.05));
        g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.strokeRect(...R(a + 0.035, a + dw - 0.035, Y_DECK + 0.235, Y_SIDE - 0.065));
        g.fillStyle = 'rgba(228,231,235,0.9)'; g.fillRect(...R(a + dw * 0.42, a + dw * 0.58, 1.78, 1.83));        // latch handle
        g.fillStyle = 'rgba(150,156,164,0.75)';
        for (const yy of [1.5, 2.08]) g.fillRect(...R(a + 0.02, a + 0.07, yy, yy + 0.1));                          // hinges
        if (i % 2 === 0) {
          g.fillStyle = 'rgba(0,0,0,0.55)';
          for (let k = 0; k < 6; k++) g.fillRect(...R(a + dw * 0.2, a + dw * 0.8, 1.94 + k * 0.045, 1.965 + k * 0.045));
          g.fillStyle = 'rgba(150,158,168,0.3)';
          for (let k = 0; k < 6; k++) g.fillRect(...R(a + dw * 0.2, a + dw * 0.8, 1.965 + k * 0.045, 1.972 + k * 0.045));
        }
      }
      // the radiator's side grille at the outer end
      { const [x, y, w, h] = R(len - 0.56, len - 0.06, 1.48, Y_SIDE - 0.08);
        g.fillStyle = '#0d1014'; g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(140,150,162,0.4)'; g.lineWidth = 1;
        for (let yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
        g.strokeStyle = 'rgba(170,178,188,0.5)'; g.lineWidth = 2; g.strokeRect(x, y, w, h); }
      // a small warning plate, soot under the stack, road dirt along the bottom
      { const [x, y, w, h] = R(0.2, 0.36, 2.08, 2.18); g.fillStyle = '#f4f4f0'; g.fillRect(x, y, w, h); g.fillStyle = '#c62828'; g.fillRect(x, y, w, h * 0.4); }
      const dirt = g.createLinearGradient(0, Y(1.62), 0, Y(Y_DECK));
      dirt.addColorStop(0, 'rgba(96,84,66,0)'); dirt.addColorStop(1, 'rgba(96,84,66,0.26)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.62), W, Y(Y_DECK) - Y(1.62));
      void M; void H;
    },
  };
}
function cabSide(o, zC) {
  const { color, accent, number } = o;
  return {
    key: ['cc-cab', color, accent, number].join('|'), z0: -zC, z1: zC, y0: Y_DECK, y1: Y_CAB, px: 512, noLining: true,
    paint(g, { X, Y, W, H, rect }) {
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      g.fillStyle = hex(accent); g.fillRect(...rect(-zC, zC, Y_DECK + 0.1, Y_DECK + 0.16));
      // two sliding windows in bright frames, a rain gutter over them
      for (const zc of [-0.5, 0.5]) {
        const [x, y, w, h] = rect(zc - 0.4, zc + 0.4, 2.42, 3.06);
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, '#3b5066'); gr.addColorStop(0.5, '#121d29'); gr.addColorStop(1, '#070c12');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.strokeStyle = '#c9ced4'; g.lineWidth = 5; g.strokeRect(x, y, w, h);
      }
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(...rect(-zC + 0.06, zC - 0.06, 3.12, 3.15));
      // the road number, big, under the windows
      g.fillStyle = hex(accent); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 96px "Helvetica Neue", Arial, sans-serif';
      g.fillText(number, X(0), Y(1.92));
      // maker's plate, rivets down the corners
      { const [x, y, w, h] = rect(-0.14, 0.14, 1.42, 1.54); g.fillStyle = '#b9bec5'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 1; g.strokeRect(x, y, w, h); }
      g.fillStyle = 'rgba(190,196,204,0.5)';
      for (let yy = 1.36; yy < 3.2; yy += 0.16) for (const zz of [-zC + 0.05, zC - 0.05]) { const [x, y] = rect(zz - 0.012, zz + 0.012, yy, yy + 0.024); g.fillRect(x, y, 3, 3); }
      const dirt = g.createLinearGradient(0, Y(1.62), 0, Y(Y_DECK));
      dirt.addColorStop(0, 'rgba(96,84,66,0)'); dirt.addColorStop(1, 'rgba(96,84,66,0.26)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.62), W, Y(Y_DECK) - Y(1.62));
      void H;
    },
  };
}

// o: { number = '1', color = black, accent = yellow, roof, length = 9.6 }
export function buildCenterCab(o = {}) {
  const L = o.length || 9.6, half = L / 2;
  const color = o.color ?? 0x17181b, accent = o.accent ?? 0xf2c417, roofC = o.roof ?? mix(color, 0x3a3e44, 0.5);
  const number = o.number || '1';
  const zC = 1.12;                                    // half length of the cab
  const zH = half - 0.72;                             // the radiator end of each hood
  const scheme = { color, accent, number };
  const group = new THREE.Group();
  const wheels = [], parts = [];
  const inside = new THREE.Vector3(0, 2.2, 0);
  const DARK = 0x15171a;

  // --- frame, walkway, sill ---
  parts.push({ geo: B(FW * 2, 0.3, L - 0.3), color: IRON, y: Y_DECK - 0.15 });
  parts.push({ geo: B(FW * 2 - 0.02, 0.03, L - 0.34), color: 0x3a3d42, y: Y_DECK + 0.005 });
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.04, 0.16, L - 0.3), color: accent, x: s * (FW + 0.005), y: Y_DECK - 0.1 });
    parts.push({ geo: B(0.3, 0.012, L - 1.2), color: 0x4c5056, x: s * (FW - 0.22), y: Y_DECK + 0.024 });           // tread strip
  }

  // --- the two hoods ---
  for (const e of [-1, 1]) {
    addPaintedSides(group, hoodSide(scheme, e * zC, e * zH), HH);
    // the sloping top: tallest against the cab, falling to the radiator
    const sh = new THREE.Shape();
    [[zC, Y_SIDE], [zH, Y_SIDE], [zH, Y_HOOD_END], [zH - 0.5, Y_HOOD_END + 0.06], [zC, Y_HOOD_CAB]].forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const cap = new THREE.ExtrudeGeometry(sh, { depth: HH * 2, bevelEnabled: false });
    cap.rotateY(-Math.PI / 2); cap.translate(HH, 0, 0);
    if (e < 0) cap.rotateY(Math.PI);
    parts.push({ geo: cap, color });
    // eased top edges
    const slope = Math.atan2(Y_HOOD_CAB - Y_HOOD_END - 0.06, zH - 0.5 - zC), run = Math.hypot(zH - 0.5 - zC, Y_HOOD_CAB - Y_HOOD_END - 0.06);
    for (const s of [-1, 1]) parts.push({ geo: C(0.045, run, 8), color, x: s * (HH - 0.04), y: (Y_HOOD_CAB + Y_HOOD_END + 0.06) / 2 - 0.04, z: e * (zC + zH - 0.5) / 2, rx: Math.PI / 2 + e * slope });
    // radiator face: the wall, a framed grille of slats, the headlight above
    const zf = e * zH;
    parts.push({ geo: B(HH * 2, Y_HOOD_END - Y_DECK, 0.05), color, y: (Y_HOOD_END + Y_DECK) / 2, z: zf });
    parts.push({ geo: B(HH * 2 - 0.3, 0.86, 0.04), color: 0x0c0e11, y: 1.86, z: zf + e * 0.02 });
    for (let k = 0; k < 9; k++) parts.push({ geo: B(HH * 2 - 0.36, 0.035, 0.03), color: 0x4a4f57, y: 1.5 + k * 0.09, z: zf + e * 0.045, rx: e * 0.5 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.04, 0.9, 0.05), color: accent, x: s * (HH - 0.13), y: 1.86, z: zf + e * 0.035 });
    for (const y of [1.41, 2.31]) parts.push({ geo: B(HH * 2 - 0.22, 0.04, 0.05), color: accent, y, z: zf + e * 0.035 });
    parts.push({ geo: B(0.34, 0.3, 0.3), color: DARK, y: Y_HOOD_END + 0.17, z: zf - e * 0.12 });                 // headlight housing
    parts.push({ geo: C(0.105, 0.05, 16), color: LAMP, y: Y_HOOD_END + 0.17, z: zf + e * 0.04, rx: Math.PI / 2 });
    parts.push({ geo: C(0.125, 0.03, 16), color: 0xb9bec5, y: Y_HOOD_END + 0.17, z: zf + e * 0.025, rx: Math.PI / 2 });
    // on top: the exhaust stack by the cab, a filler cap, two lifting eyes, hatch seams
    const yAt = (z) => Y_HOOD_CAB - (Y_HOOD_CAB - Y_HOOD_END - 0.06) * (Math.abs(z) - zC) / (zH - 0.5 - zC);
    parts.push({ geo: C(0.085, 0.42, 12), color: 0x3b3f45, x: e * 0.3, y: yAt(zC + 0.55) + 0.2, z: e * (zC + 0.55) });
    parts.push({ geo: C(0.1, 0.04, 12), color: 0x25282c, x: e * 0.3, y: yAt(zC + 0.55) + 0.42, z: e * (zC + 0.55) });
    parts.push({ geo: C(0.07, 0.08, 10), color: 0xb3261e, x: -e * 0.4, y: yAt(zH - 0.7) + 0.04, z: e * (zH - 0.7) });
    for (const zz of [zC + 0.3, zH - 0.9]) for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.1, 0.14), color: 0x3a3e44, x: s * (HH - 0.2), y: yAt(zz) + 0.04, z: e * zz });
    for (const zz of [zC + 1.1, zC + 1.85]) parts.push({ geo: B(HH * 2 - 0.2, 0.02, 0.03), color: 0x0c0e11, y: yAt(zz) + 0.012, z: e * zz, rx: -e * slope });
    // handrail along the walkway beside the hood, from the cab to the end platform
    for (const s of [-1, 1]) {
      const r0 = zC + 0.12, r1 = half - 0.42, n = 3;
      parts.push({ geo: C(0.02, r1 - r0, 6), color: accent, x: s * (FW - 0.04), y: Y_DECK + 0.94, z: e * (r0 + r1) / 2, rx: Math.PI / 2 });
      for (let i = 0; i <= n; i++) parts.push({ geo: C(0.02, 0.94, 6), color: accent, x: s * (FW - 0.04), y: Y_DECK + 0.47, z: e * (r0 + (r1 - r0) * i / n) });
    }
  }
  // the bell, on the front hood
  parts.push({ geo: B(0.05, 0.3, 0.05), color: IRON2, x: -0.45, y: Y_HOOD_CAB + 0.06, z: zC + 0.42 });
  parts.push({ geo: new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), color: 0xb9982f, x: -0.32, y: Y_HOOD_CAB + 0.1, z: zC + 0.42 });
  parts.push({ geo: B(0.2, 0.03, 0.03), color: IRON2, x: -0.38, y: Y_HOOD_CAB + 0.2, z: zC + 0.42 });

  // --- the cab ---
  addPaintedSides(group, cabSide(scheme, zC), FW);
  parts.push({ geo: sweepGeo(both(CAB_TOP), -zC - 0.2, zC + 0.2, inside), color: roofC });
  for (const e of [-1, 1]) {
    // end wall up to the curve of the roof
    const sh = new THREE.Shape();
    [[-FW, Y_DECK], [FW, Y_DECK], ...both(CAB_TOP.map(([x, y]) => [Math.min(x, FW), y]))].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const wall = new THREE.ShapeGeometry(sh);
    if (e < 0) wall.rotateY(Math.PI);
    parts.push({ geo: wall, color, z: e * zC });
    // windows over the hood, a narrow one beside it, the door beside it on the other side
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.66, 0.34, 0.05), color: GLASS, x: s * 0.36, y: 3.03, z: e * (zC + 0.012) });
      parts.push({ geo: B(0.7, 0.03, 0.03), color: 0xc9ced4, x: s * 0.36, y: 3.215, z: e * (zC + 0.03) });
      parts.push({ geo: B(0.7, 0.03, 0.03), color: 0xc9ced4, x: s * 0.36, y: 2.845, z: e * (zC + 0.03) });
      parts.push({ geo: B(0.03, 0.36, 0.025), color: DARK, x: s * 0.34, y: 3.0, z: e * (zC + 0.05), rz: s * 0.35 });          // wiper
    }
    const door = e;                                   // the doors are at opposite corners
    parts.push({ geo: B(0.44, 1.9, 0.04), color: mix(color, 0x3a3e44, 0.35), x: door * 1.09, y: 2.17, z: e * (zC + 0.012) });
    parts.push({ geo: B(0.3, 0.5, 0.05), color: GLASS, x: door * 1.09, y: 2.82, z: e * (zC + 0.02) });
    parts.push({ geo: B(0.03, 0.12, 0.06), color: 0xc9ced4, x: door * 0.93, y: 2.2, z: e * (zC + 0.05) });                    // door handle
    parts.push({ geo: B(0.34, 0.66, 0.05), color: GLASS, x: -door * 1.09, y: 2.74, z: e * (zC + 0.012) });
    parts.push({ geo: C(0.02, 1.1, 6), color: accent, x: door * (FW - 0.04), y: 2.2, z: e * (zC + 0.09) });                   // grab iron by the door
    // roof overhang shades the end windows
    parts.push({ geo: B(FW * 2 - 0.3, 0.03, 0.16), color: roofC, y: 3.27, z: e * (zC + 0.1) });
  }
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.24, 0.03, 1.5), color: roofC, x: s * (FW + 0.1), y: 3.18, z: 0 });                                  // sunshade over the side windows
    parts.push({ geo: B(0.08, 0.05, 0.7), color: IRON2, x: s * (FW + 0.03), y: 2.4, z: 0 });                                  // armrest
    parts.push({ geo: B(0.22, 0.03, 0.03), color: DARK, x: s * (FW + 0.11), y: 3.0, z: s * (zC - 0.06) });                   // mirror arm
    parts.push({ geo: B(0.04, 0.3, 0.18), color: IRON2, x: s * (FW + 0.22), y: 2.92, z: s * (zC - 0.06) });
    // battery boxes hung on the frame under the cab
    parts.push({ geo: B(0.36, 0.46, 1.5), color: 0x25282d, x: s * (FW - 0.2), y: 0.9, z: 0 });
    for (const zz of [-0.4, 0.4]) parts.push({ geo: B(0.02, 0.36, 0.6), color: 0x3a3e44, x: s * (FW - 0.01), y: 0.9, z: zz });
  }
  hornParts(parts, 0.32, Y_CABTOP - 0.03, 0.2);
  // amber beacon and a radio aerial on the cab roof
  parts.push({ geo: C(0.09, 0.05, 12), color: IRON2, x: -0.3, y: Y_CABTOP + 0.0, z: -0.25 });
  parts.push({ geo: new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xf29a1c, x: -0.3, y: Y_CABTOP + 0.02, z: -0.25, sy: 1.25 });
  parts.push({ geo: C(0.012, 0.5, 6), color: DARK, x: 0.45, y: Y_CABTOP + 0.2, z: -0.6 });

  // --- both ends: beam in warning stripes, footboards, steps, railing, coupler ---
  for (const e of [-1, 1]) {
    const ze = e * (half - 0.1);
    parts.push({ geo: B(FW * 2, 0.62, 0.14), color: DARK, y: 0.86, z: ze });
    for (let k = -3; k <= 3; k++) if (Math.abs(k) > 0) parts.push({ geo: B(0.17, 0.54, 0.02), color: accent, x: k * 0.38 + (k > 0 ? -0.06 : 0.06), y: 0.86, z: ze + e * 0.075, rz: (k > 0 ? -1 : 1) * 0.5 });
    for (const s of [-1, 1]) {
      // footboard and its hangers, the corner step, the end railing
      parts.push({ geo: B(0.92, 0.05, 0.3), color: IRON2, x: s * 0.82, y: 0.34, z: ze + e * 0.2 });
      parts.push({ geo: B(0.92, 0.02, 0.05), color: accent, x: s * 0.82, y: 0.372, z: ze + e * 0.33 });
      for (const xx of [0.42, 1.22]) parts.push({ geo: B(0.05, 0.3, 0.05), color: IRON2, x: s * xx, y: 0.48, z: ze + e * 0.09 });
      for (let i = 0; i < 2; i++) parts.push({ geo: B(0.05, 0.04, 0.4), color: STEEL, x: s * (FW + 0.02), y: Y_DECK - 0.42 - i * 0.3, z: e * (half - 0.48) });
      for (const dz of [-0.2, 0.2]) parts.push({ geo: B(0.04, 0.66, 0.04), color: IRON2, x: s * (FW + 0.02), y: Y_DECK - 0.46, z: e * (half - 0.48) + dz });
      parts.push({ geo: C(0.02, 0.94, 6), color: accent, x: s * 0.42, y: Y_DECK + 0.47, z: e * (half - 0.24) });
      parts.push({ geo: C(0.02, 0.94, 6), color: accent, x: s * (FW - 0.04), y: Y_DECK + 0.47, z: e * (half - 0.24) });
      parts.push({ geo: C(0.02, FW - 0.46, 6), color: accent, x: s * (FW + 0.38) / 2, y: Y_DECK + 0.94, z: e * (half - 0.24), rz: Math.PI / 2 });
      parts.push({ geo: C(0.02, 0.2, 6), color: accent, x: s * (FW - 0.04), y: Y_DECK + 0.94, z: e * (half - 0.33), rx: Math.PI / 2 });
      parts.push({ geo: C(0.028, 0.46, 6), color: DARK, x: s * 0.62, y: 0.7, z: ze + e * 0.16, rx: e * 0.55 });                // air hose
    }
    parts.push({ geo: B(0.84, 0.022, 0.022), color: 0xb9bec5, y: Y_DECK + 0.6, z: e * (half - 0.24) });                       // chain across the gap
    parts.push({ geo: B(1.9, 0.03, 0.03), color: 0x8a9098, y: 1.16, z: ze + e * 0.1 });                                       // uncoupling bar
    couplerParts(parts, e * (half - 0.16), e, { y: 0.92 });
  }

  // --- under the frame: fuel tank between the trucks, air tanks either side ---
  parts.push({ geo: B(1.7, 0.5, 1.5), color: IRON, y: 0.62 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.25, 1.5, 14), color: IRON, x: s * 0.8, y: 0.62, rx: Math.PI / 2 });
    parts.push({ geo: C(0.06, 0.06, 10), color: 0xb3261e, x: s * 1.04, y: 0.8, z: 0.4, rz: Math.PI / 2 });
    parts.push({ geo: C(0.02, L - 3.4, 6), color: 0x3a3e44, x: s * (FW - 0.5), y: Y_DECK - 0.36, rx: Math.PI / 2 });           // air pipe
  }

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  const tz = 2.55, truck = { heavy: true, wheelbase: 1.9, axles: 2 };
  addRealBogie(group, wheels, tz, 0.42, truck);
  addRealBogie(group, wheels, -tz, 0.42, truck);
  return {
    group, wheels, length: L, bogieSpacing: tz * 2, topY: Y_CABTOP,
    stack: new THREE.Vector3(0.3, Y_HOOD_CAB + 0.5, zC + 0.55), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 2.9, 0),
  };
}

// The Durango yard switcher, as the railroad's own No. 1 looks today: black, yellow rails and number.
export const buildDurangoSwitcher = (number = '1') => buildCenterCab({ number, color: 0x17181b, accent: 0xf2c417 });
