// roaddiesel.js — the freight road diesel, a "hood unit" like the EMD GP38 and SD40
// families: a narrow engine hood on a wide frame with a walkway and handrails down
// both sides, the cab near the front with a short hood ahead of it, radiator fans
// at the back of the roof, a fuel tank slung between the trucks.
//   cab: 'standard'  a low short hood in front of a flat-faced cab
//   cab: 'wide'      the full-width nose of a modern "safety cab"
//   axles: 4 or 6    two- or three-axle trucks
// Any colours can be asked for (the body, and an accent for the sill, the hood stripe
// and the handrails), so one builder makes every freight railroad's engine in the
// game. Road number only: no lettering, no logo.
import * as THREE from 'three';
import { addRealBogie, couplerParts, roofFanParts, hornParts } from './gfx/trainkit.js';
import { TRAIN_MAT } from './gfx/materials.js';
import { mergeParts } from './util.js';
import { addPaintedSides, sweepGeo } from './coachkit.js';
import { numberBoard } from './dieselkit.js';

const IRON = 0x202226, IRON2 = 0x2c2f33, STEEL = 0x8a9098, GLASS = 0x0a1118, LAMP = 0xfff6cc;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

const FW = 1.31;                         // half width of the frame and walkway
const HH = 0.94;                         // half width of the hoods
const CW = 1.3;                          // half width of the cab
const Y_DECK = 1.27;                     // top of the walkway
const Y_HOOD = 3.22, Y_HOODTOP = 3.6;    // long hood: flat side to here, then the rounded top
const Y_CAB = 3.5, Y_CABTOP = 3.92;
const Y_NOSE = 2.42, Y_NOSETOP = 2.64;   // the short hood of a standard cab

const WHISK = 2.0;                       // height of the thin line on a "whisker" engine
const HOOD_TOP = [[HH, Y_HOOD], [HH - 0.03, 3.36], [HH - 0.14, 3.5], [HH - 0.34, 3.575], [0.42, Y_HOODTOP]];
const CAB_TOP = [[CW, Y_CAB], [CW - 0.04, 3.66], [CW - 0.2, 3.8], [CW - 0.5, 3.885], [0.42, Y_CABTOP]];
const NOSE_TOP = [[HH, Y_NOSE], [HH - 0.08, 2.56], [HH - 0.3, Y_NOSETOP]];
const both = (half) => [...half, ...half.slice().reverse().map(([x, y]) => [-x, y])];
// a flat end wall with the outline of `top` (from the deck up), facing +z (e = 1) or -z
function endWall(top, halfW, e, z, color, parts) {
  const sh = new THREE.Shape();
  [[-halfW, Y_DECK], [halfW, Y_DECK], ...both(top)].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  const g = new THREE.ShapeGeometry(sh);
  if (e < 0) g.rotateY(Math.PI);
  parts.push({ geo: g, color, z });
}

// The gold-and-silver paint with four black stripes: silver from the walkway up to FOUR_Y, four thin black
// lines above it, gold above those, and a black line along the roof edge.
const FOUR_Y = 1.88, FOUR_GAP = 0.085, FOUR_H = 0.04, FOUR_INK = 0x17181b;
function fourStripes(g, rect, z0, z1, silver, yTop) {
  g.fillStyle = hex(silver); g.fillRect(...rect(z0, z1, Y_DECK, FOUR_Y));
  g.fillStyle = hex(FOUR_INK);
  for (let i = 0; i < 4; i++) g.fillRect(...rect(z0, z1, FOUR_Y + i * FOUR_GAP, FOUR_Y + i * FOUR_GAP + FOUR_H));
  g.fillRect(...rect(z0, z1, yTop - 0.045, yTop + 0.02));
}
// the same paint as strips of metal on a flat wall: across x at depth z (ax = 'x'), or along z at x (ax = 'z')
function fourParts(parts, ax, at, lo, hi, silver) {
  const len = hi - lo, mid = (lo + hi) / 2;
  const strip = (y0, y1, color, lift) => parts.push(ax === 'x'
    ? { geo: B(len, y1 - y0, 0.02), color, x: mid, y: (y0 + y1) / 2, z: at + lift }
    : { geo: B(0.02, y1 - y0, len), color, x: at + lift, y: (y0 + y1) / 2, z: mid });
  const out = Math.sign(at) || 1;
  strip(Y_DECK + 0.01, FOUR_Y, silver, out * 0.004);
  for (let i = 0; i < 4; i++) strip(FOUR_Y + i * FOUR_GAP, FOUR_Y + i * FOUR_GAP + FOUR_H, FOUR_INK, out * 0.006);
}

// ---------- the painted sides (one set of pictures for each colour scheme) ----------
function hoodSpec(o, zR, zCR) {
  const { color, accent, number, stripe, whisker, top, four, amtrak } = o;
  return {
    key: ['road-hood2', color, accent, stripe, whisker, four, amtrak, top && top.color, zR, number].join('|'), z0: zR, z1: zCR, y0: Y_DECK, y1: Y_HOOD, px: 2048, noLining: true,
    paint(g, { X, Y, M, W, H, rect }) {
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      if (top) {                                                   // the top of the hood in a second colour, a thin line under it
        g.fillStyle = hex(top.color); g.fillRect(...rect(zR, zCR, top.y, Y_HOOD + 0.02));
        g.fillStyle = hex(accent); g.fillRect(...rect(zR, zCR, top.y - 0.05, top.y));
      }
      if (stripe) { g.fillStyle = hex(accent); g.fillRect(...rect(zR, zCR, 1.74, 2.04)); }
      if (amtrak) {
        g.fillStyle = '#f4f6f8'; g.fillRect(...rect(zR, zCR, 2.08, 2.34));
        g.fillStyle = '#d0121c'; g.fillRect(...rect(zR, zCR, 1.80, 2.05));
        g.fillStyle = '#f4f6f8'; g.fillRect(...rect(zR, zCR, 1.36, 1.48));
        g.fillStyle = '#f4f6f8'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 150px "Helvetica Neue", Arial, sans-serif';
        g.fillText('AMTRAK', X((zR + zCR) / 2 + 0.6), Y(2.62));
      }
      if (whisker) { g.fillStyle = hex(accent); g.fillRect(...rect(zR, zCR, WHISK - 0.06, WHISK + 0.06)); }      // one thin line the length of the hood
      if (four) fourStripes(g, rect, zR, zCR, accent, Y_HOOD);
      // radiator intake grilles at the back, high up
      const grille = (z0, z1, y0, y1) => {
        const [x, y, w, h] = rect(z0, z1, y0, y1);
        g.fillStyle = '#12161c'; g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(130,140,152,0.35)'; g.lineWidth = 1;
        for (let yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
        for (let xx = x + 7; xx < x + w; xx += 7) { g.beginPath(); g.moveTo(xx, y); g.lineTo(xx, y + h); g.stroke(); }
        g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
      };
      grille(zR + 0.25, zR + 2.35, 2.3, 3.12);
      // air intake for the engine, just behind the cab
      grille(zCR - 1.75, zCR - 0.35, 2.62, 3.12);
      // the tall engine-room doors, each with two latches
      g.strokeStyle = 'rgba(0,0,0,0.42)'; g.lineWidth = 2;
      const d0 = zR + 2.55, d1 = zCR - 1.9, n = Math.max(3, Math.round((d1 - d0) / 0.62)), dw = (d1 - d0) / n;
      for (let i = 0; i < n; i++) {
        const z = d0 + i * dw;
        g.strokeRect(...rect(z, z + dw, Y_DECK + 0.08, 3.08));
        g.fillStyle = 'rgba(225,228,232,0.85)';
        for (const yy of [1.7, 2.7]) { const [x, y] = rect(z + dw * 0.12, z + dw * 0.22, yy, yy + 0.1); g.fillRect(x, y, 0.05 * M, 0.1 * M); }
      }
      // low doors under the air intake, a seam at each end
      g.strokeRect(...rect(zCR - 1.75, zCR - 1.05, Y_DECK + 0.08, 2.5));
      g.strokeRect(...rect(zCR - 1.05, zCR - 0.35, Y_DECK + 0.08, 2.5));
      // hinges down one edge of every tall door, louvres low on every other one
      for (let i = 0; i < n; i++) {
        const z = d0 + i * dw;
        g.fillStyle = 'rgba(0,0,0,0.5)';
        for (const yy of [1.55, 2.2, 2.9]) { const [x, y] = rect(z + dw * 0.9, z + dw * 0.97, yy, yy + 0.12); g.fillRect(x, y, 0.045 * M, 0.12 * M); }
        if (i % 2 === 0) {
          g.fillStyle = 'rgba(0,0,0,0.38)';
          for (let k = 0; k < 6; k++) g.fillRect(...rect(z + dw * 0.3, z + dw * 0.8, 1.42 + k * 0.045, 1.445 + k * 0.045));
        }
      }
      // little warning plates: white with a red top, and a yellow one by the electrical cabinet
      const plate = (z, y, w, h, top, body) => {
        const [x, yy, ww, hh] = rect(z, z + w, y, y + h);
        g.fillStyle = body; g.fillRect(x, yy, ww, hh);
        g.fillStyle = top; g.fillRect(x, yy, ww, hh * 0.38);
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1; g.strokeRect(x, yy, ww, hh);
      };
      plate(zCR - 1.62, 2.34, 0.2, 0.13, '#c62828', '#f4f4f0');
      plate(zCR - 0.92, 1.95, 0.16, 0.16, '#f2c417', '#f2c417');
      plate(d0 + dw * 0.35, 2.86, 0.18, 0.12, '#c62828', '#f4f4f0');
      plate(zR + 2.42, 1.5, 0.14, 0.1, '#f2c417', '#f4f4f0');
      // rain streaks under the grilles
      g.strokeStyle = 'rgba(20,18,16,0.16)'; g.lineWidth = 2;
      for (let x = X(zR + 0.35); x < X(zR + 2.3); x += 17) { g.beginPath(); g.moveTo(x, Y(2.3)); g.lineTo(x, Y(2.3 - 0.25 - ((x * 7) % 5) * 0.08)); g.stroke(); }
      // road number, small, near the back (an engine with a cab-side plate carries it there instead)
      if (!whisker && !four && !amtrak) {
        g.fillStyle = hex(stripe ? color : accent); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '800 34px "Helvetica Neue", Arial, sans-serif';
        g.fillText(number, X(zR + 1.3), Y(1.89));
      }
      // soot round the exhaust, road dirt along the bottom
      const soot = g.createRadialGradient(X(zCR - 2.9), 0, 4, X(zCR - 2.9), 0, 1.7 * M);
      soot.addColorStop(0, 'rgba(10,10,12,0.42)'); soot.addColorStop(1, 'rgba(10,10,12,0)');
      g.fillStyle = soot; g.fillRect(0, 0, W, H);
      const dirt = g.createLinearGradient(0, Y(1.75), 0, Y(Y_DECK));
      dirt.addColorStop(0, 'rgba(26,22,16,0)'); dirt.addColorStop(1, 'rgba(26,22,16,0.3)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.75), W, Y(Y_DECK) - Y(1.75));
    },
  };
}
function cabSpec(o, zCR, zCF) {
  const { color, accent, number, stripe, whisker, four, amtrak } = o;
  return {
    key: ['road-cab2', color, accent, stripe, whisker, four, amtrak, number].join('|'), z0: zCR, z1: zCF, y0: Y_DECK, y1: Y_CAB, px: 512, noLining: true,
    paint(g, { X, Y, M, W, H, rect }) {
      g.fillStyle = hex(color); g.fillRect(0, 0, W, H);
      if (stripe) { g.fillStyle = hex(accent); g.fillRect(...rect(zCR, zCF, 1.74, 2.04)); }
      if (amtrak) {
        g.fillStyle = '#f4f6f8'; g.fillRect(...rect(zCR, zCF, 2.08, 2.34));
        g.fillStyle = '#d0121c'; g.fillRect(...rect(zCR, zCF, 1.80, 2.05));
        g.fillStyle = '#f4f6f8'; g.fillRect(...rect(zCR, zCF, 1.36, 1.48));
      }
      if (four) fourStripes(g, rect, zCR, zCF, accent, Y_CAB);
      // the sliding side window: two panes in a bright frame
      const [x, y, w, h] = rect(zCR + 0.5, zCF - 0.42, 2.6, 3.2);
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#34495d'); gr.addColorStop(0.5, '#101b27'); gr.addColorStop(1, '#070c12');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.strokeStyle = '#c9ced4'; g.lineWidth = 5; g.strokeRect(x, y, w, h);
      g.lineWidth = 3; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.stroke();
      // road number under the window: painted on, or (whisker engines) on a cast plate with a bright rim
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (whisker) {
        const [px, py, pw, ph] = rect((zCR + zCF) / 2 - 0.56, (zCR + zCF) / 2 + 0.56, 1.9, 2.3);
        g.fillStyle = '#5e1114'; g.fillRect(px, py, pw, ph);
        g.strokeStyle = '#d9b44a'; g.lineWidth = 5; g.strokeRect(px + 3, py + 3, pw - 6, ph - 6);
        g.fillStyle = '#e6c35a'; g.font = '800 54px "Helvetica Neue", Arial, sans-serif';
        g.fillText(number, px + pw / 2, py + ph / 2 + 3, pw - 22);
      } else if (!amtrak) {
        g.fillStyle = four ? '#17181b' : hex(stripe ? color : accent);
        g.font = '800 62px "Helvetica Neue", Arial, sans-serif';
        g.fillText(number, X((zCR + zCF) / 2), Y(four ? 2.4 : stripe ? 1.89 : 2.2));
      } else {
        g.fillStyle = '#f4f6f8';
        g.font = '800 70px "Helvetica Neue", Arial, sans-serif';
        g.fillText(number, X((zCR + zCF) / 2), Y(2.52));
      }
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
      // maker's plate low on the cab, a small plate by the door edge
      { const [x, y, w, h] = rect(zCR + 0.22, zCR + 0.5, 1.42, 1.56); g.fillStyle = '#b9bec5'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1; g.strokeRect(x, y, w, h); }
      { const [x, y, w, h] = rect(zCF - 0.3, zCF - 0.14, 2.3, 2.42); g.fillStyle = '#f4f4f0'; g.fillRect(x, y, w, h); g.fillStyle = '#c62828'; g.fillRect(x, y, w, h * 0.4); }
      const dirt = g.createLinearGradient(0, Y(1.75), 0, Y(Y_DECK));
      dirt.addColorStop(0, 'rgba(26,22,16,0)'); dirt.addColorStop(1, 'rgba(26,22,16,0.3)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.75), W, Y(Y_DECK) - Y(1.75));
    },
  };
}

// the National Passenger arrow: three white swooshes, the same mark as on the pictures
let _amtrakArrow = null;
function amtrakArrowMesh() {
  if (!_amtrakArrow) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 160);
    g.strokeStyle = '#f6f7f9'; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const y = 28 + i * 40;
      g.beginPath(); g.moveTo(28, y + 34); g.quadraticCurveTo(130, y - 18, 228, y + 6); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    _amtrakArrow = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.58), _amtrakArrow);
  return m;
}
// white over red, bent into a shallow V on a flat nose
function amtrakNoseV(parts, z, halfW) {
  const run = halfW * 0.9, drop = 0.34, len = Math.hypot(run, drop), ang = Math.atan2(drop, run);
  for (const s of [-1, 1]) {
    parts.push({ geo: B(len, 0.18, 0.025), color: 0xf4f6f8, x: s * run / 2, y: 2.28 - drop / 2, z, rz: s * ang });
    parts.push({ geo: B(len, 0.13, 0.025), color: 0xd0121c, x: s * run / 2, y: 2.06 - drop / 2, z: z + 0.004, rz: s * ang });
  }
}

// o: { length = 12, bogieSpacing = 8, color, accent, stripe = true, cab = 'standard', axles = 4, number }
export function buildRoadDiesel(o = {}) {
  const L = o.length || 12, half = L / 2;
  const color = o.color ?? 0x1d3f8f, accent = o.accent ?? 0xf2c12e;
  const whisker = o.stripe === 'whisker', four = o.stripe === 'four', stripe = o.stripe !== false && !whisker && !four, wide = o.cab === 'wide', six = o.axles === 6;
  const ge = o.style === 'ge';                           // the plainer export engine: one big radiator fan, no ditch lights or number boards
  const railC = o.rail ?? accent, sillC = o.sill ?? accent, beamC = o.beam ?? color;
  const number = o.number || '2012';
  const roofC = o.roof ?? mix(color, 0x1a1c20, 0.35);
  const modern = o.style === 'modern';                   // today's heavy six-axle engine: flared radiator at the back, long trucks
  const zN = half - 0.78, zR = -half + 0.78;             // front of the nose, back of the long hood
  const endCab = o.cab === 'end';                         // a yard switcher: the cab at the very end, no short hood
  const zCF = zN - (endCab ? 0.02 : 1.62), zCR = zCF - 2.0;                // front and back walls of the cab
  const scheme = { color, accent, number, stripe, whisker, four, top: o.top, amtrak: !!o.amtrak };
  const group = new THREE.Group();
  const wheels = [];
  const parts = [];
  const inside = new THREE.Vector3(0, 2.3, 0);

  // --- frame, walkway, sill stripe ---
  parts.push({ geo: B(FW * 2, 0.3, L - 0.5), color: IRON, y: Y_DECK - 0.15 });
  for (const s of [-1, 1]) parts.push({ geo: B(0.04, 0.2, L - 0.5), color: sillC, x: s * (FW + 0.005), y: Y_DECK - 0.14 });
  parts.push({ geo: B(FW * 2 - 0.02, 0.03, L - 0.52), color: 0x3a3d42, y: Y_DECK + 0.005 });

  // --- the long hood: painted sides, rounded top, back wall ---
  addPaintedSides(group, hoodSpec(scheme, zR, zCR), HH);
  parts.push({ geo: sweepGeo(both(HOOD_TOP), zR, zCR, inside), color: roofC });
  endWall(HOOD_TOP, HH, -1, zR, color, parts);
  // back of the hood: twin headlight, number boards' frame, class lights, a grab iron
  parts.push({ geo: B(0.3, 0.52, 0.06), color: 0x0c0e11, y: 3.0, z: zR - 0.03 });
  for (const y of [2.88, 3.12]) parts.push({ geo: C(0.09, 0.06, 14), color: LAMP, y, z: zR - 0.05, rx: Math.PI / 2 });
  for (const s of [-1, 1]) parts.push({ geo: C(0.05, 0.05, 10), color: 0xb3261e, x: s * 0.72, y: 3.0, z: zR - 0.03, rx: Math.PI / 2 });
  // on the hood roof: three radiator fans at the back, the dynamic-brake housing with its fan,
  // the exhaust stack, the air-filter hatch behind the cab
  if (ge) {
    roofFanParts(parts, 0, Y_HOODTOP + 0.02, zR + 1.25, 0.62);                                     // one big radiator fan at the back
    for (let i = 0; i < 4; i++) parts.push({ geo: B(HH * 2 - 0.5, 0.05, 0.62), color: roofC, y: Y_HOODTOP + 0.02, z: zR + 2.9 + i * 0.82 });   // engine hatches
  } else if (modern) {
    // the radiator at the back spreads out past the hood on both sides ("wings"), with the intake screens
    // on its sloping undersides and two big fans on top
    const wl = 2.9, zw = zR + wl / 2 - 0.05, yw = Y_HOODTOP - 0.03, out = FW + 0.02;
    parts.push({ geo: B(out * 2, 0.18, wl), color: roofC, y: yw, z: zw });
    for (const s of [-1, 1]) {
      const run = out - HH, rise = 0.52, len = Math.hypot(run, rise);
      parts.push({ geo: B(len, 0.05, wl - 0.1), color: 0x14181d, x: s * (HH + run / 2), y: yw - 0.09 - rise / 2, z: zw, rz: s * Math.atan2(rise, run) });
      for (let k = 0; k <= 6; k++) parts.push({ geo: B(len + 0.02, 0.075, 0.035), color: 0x343a42, x: s * (HH + run / 2), y: yw - 0.09 - rise / 2, z: zw - wl / 2 + 0.1 + k * (wl - 0.2) / 6, rz: s * Math.atan2(rise, run) });
      for (const e of [-1, 1]) parts.push({ geo: B(run, rise * 0.55, 0.05), color: roofC, x: s * (HH + run / 2 + 0.04), y: yw - 0.2, z: zw + e * (wl / 2 - 0.03), rz: s * 0.5 });
    }
    for (const k of [0.78, 2.05]) roofFanParts(parts, 0, yw + 0.1, zR + k, 0.56);
    // the engine's air box and hatches ahead of it
    parts.push({ geo: B(HH * 2 + 0.1, 0.3, 1.5), color: roofC, y: Y_HOODTOP - 0.08, z: zCR - 1.2 });
    for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.2, 1.3), color: 0x12161c, x: s * (HH + 0.055), y: Y_HOODTOP - 0.08, z: zCR - 1.2 });
    for (let i = 0; i < 4; i++) parts.push({ geo: B(HH * 2 - 0.5, 0.05, 0.7), color: roofC, y: Y_HOODTOP + 0.02, z: zR + 3.6 + i * 0.9 });
  } else {
    for (let i = 0; i < 3; i++) roofFanParts(parts, 0, Y_HOODTOP + 0.02, zR + 0.62 + i * 0.86, 0.4);
    const zDB = (zR + zCR) / 2 + 0.2;
    parts.push({ geo: B(HH * 2 + 0.16, 0.34, 1.5), color: roofC, y: Y_HOODTOP - 0.1, z: zDB });
    for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.22, 1.2), color: 0x12161c, x: s * (HH + 0.085), y: Y_HOODTOP - 0.1, z: zDB });
    roofFanParts(parts, 0, Y_HOODTOP + 0.09, zDB, 0.46);
  }
  parts.push({ geo: B(0.5, 0.2, 0.26), color: 0x26292e, y: Y_HOODTOP + 0.08, z: zCR - 2.9 });
  parts.push({ geo: B(0.4, 0.03, 0.18), color: 0x060708, y: Y_HOODTOP + 0.185, z: zCR - 2.9 });
  parts.push({ geo: B(HH * 2 - 0.3, 0.12, 1.2), color: roofC, y: Y_HOODTOP + 0.02, z: zCR - 1.05 });

  // --- the cab ---
  addPaintedSides(group, cabSpec(scheme, zCR, zCF), CW);
  parts.push({ geo: sweepGeo(both(CAB_TOP), zCR - 0.1, zCF + 0.1, inside), color: roofC });
  endWall(CAB_TOP, CW, 1, zCF, color, parts);
  endWall(CAB_TOP, CW, -1, zCR, color, parts);
  for (const s of [-1, 1]) {
    parts.push({ geo: B(0.3, 0.03, 0.9), color: roofC, x: s * (CW + 0.13), y: 3.27, z: (zCF + zCR) / 2 });            // sunshades
    // back wall: a window each side, over the walkway doors
    parts.push({ geo: B(0.5, 0.6, 0.05), color: GLASS, x: s * 0.96, y: 3.0, z: zCR - 0.02 });
    parts.push({ geo: B(0.56, 1.7, 0.03), color: mix(color, 0x000000, 0.18), x: s * 0.96, y: 2.14, z: zCR - 0.012 });
  }
  hornParts(parts, 0.3, Y_CABTOP - 0.03, (zCF + zCR) / 2 + 0.2);
  if (!ge) {
    parts.push({ geo: B(0.9, 0.12, 0.7), color: 0x8a9098, y: Y_CABTOP + 0.03, z: zCR + 0.5 });                         // air conditioner
    parts.push({ geo: C(0.015, 0.5, 6), color: 0x15171a, x: -0.4, y: Y_CABTOP + 0.22, z: zCF - 0.5 });                  // radio aerial
  }

  if (wide) {
    // a full-width nose with a sloping top; two big windshields above it
    const sh = new THREE.Shape();
    [[zCF, Y_DECK], [zN, Y_DECK], [zN, 2.28], [zN - 0.2, 2.5], [zCF, 2.92]].forEach(([z, y], i) => (i ? sh.lineTo(z, y) : sh.moveTo(z, y)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: CW * 2, bevelEnabled: false });
    g.rotateY(-Math.PI / 2); g.translate(CW, 0, 0);
    parts.push({ geo: g, color });
    if (stripe) parts.push({ geo: B(CW * 2 + 0.02, 0.3, 0.03), color: accent, y: 1.89, z: zN + 0.005 });
    for (const s of [-1, 1]) {
      if (stripe) parts.push({ geo: B(0.03, 0.3, zN - zCF), color: accent, x: s * (CW + 0.005), y: 1.89, z: (zN + zCF) / 2 });
      parts.push({ geo: B(1.02, 0.56, 0.05), color: GLASS, x: s * 0.6, y: 3.2, z: zCF + 0.025 });                     // windshields
      parts.push({ geo: C(0.085, 0.06, 14), color: LAMP, x: s * 0.13, y: 2.1, z: zN + 0.03, rx: Math.PI / 2 });       // headlight in the nose
    }
    parts.push({ geo: B(0.6, 0.3, 0.05), color: 0x0c0e11, y: 2.1, z: zN + 0.01 });
    parts.push({ geo: B(0.62, 1.5, 0.03), color: mix(color, 0x000000, 0.2), x: 0, y: 2.05, z: zN + 0.012 });           // nose door (outline shade)
    if (o.amtrak) amtrakNoseV(parts, zN + 0.02, CW);
  } else {
    // the short hood, and the cab's front wall above it: two windshields, a door each side
    parts.push({ geo: sweepGeo([[HH, Y_DECK], ...both(NOSE_TOP), [-HH, Y_DECK]], zCF, zN, inside), color });
    endWallNose(parts, zN, color);
    if (stripe) {
      parts.push({ geo: B(HH * 2 + 0.02, 0.3, 0.03), color: accent, y: 1.89, z: zN + 0.005 });
      for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.3, zN - zCF), color: accent, x: s * (HH + 0.005), y: 1.89, z: (zN + zCF) / 2 });
    }
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.66, 0.56, 0.05), color: GLASS, x: s * 0.4, y: 3.02, z: zCF + 0.025 });                    // windshields
      parts.push({ geo: B(0.44, 1.9, 0.03), color: mix(color, 0x000000, 0.18), x: s * 1.05, y: 2.24, z: zCF + 0.012 }); // walkway doors
      parts.push({ geo: B(0.3, 0.4, 0.05), color: GLASS, x: s * 1.05, y: 2.9, z: zCF + 0.025 });
    }
    if (!whisker) parts.push({ geo: C(0.2, 0.03, 16), color: 0x15171a, x: 0.5, y: 2.1, z: zN + 0.03, rx: Math.PI / 2 });   // hand-brake wheel
    if (!endCab) for (const s of [-1, 1]) parts.push({ geo: B(0.24, 0.05, 0.3), color: STEEL, x: s * 0.5, y: Y_NOSETOP + 0.01, z: zN - 0.4 });   // sand hatches
    if (o.amtrak && endCab) amtrakNoseV(parts, zN + 0.02, HH);
  }
  if (four) {
    // silver and the four lines carried round the back of the hood, the cab's end walls and the short hood
    fourParts(parts, 'x', zR, -HH, HH, accent);
    parts.push({ geo: B(CW * 2, FOUR_Y - Y_DECK, 0.016), color: accent, y: (FOUR_Y + Y_DECK) / 2, z: zCR - 0.004 });
    parts.push({ geo: B(CW * 2, FOUR_Y - Y_DECK, 0.016), color: accent, y: (FOUR_Y + Y_DECK) / 2, z: zCF + 0.004 });
    for (let i = 0; i < 4; i++) for (const [z, e] of [[zCR, -1], [zCF, 1]]) parts.push({ geo: B(CW * 2, FOUR_H, 0.02), color: FOUR_INK, y: FOUR_Y + i * FOUR_GAP + FOUR_H / 2, z: z + e * 0.005 });
    if (!wide) {
      fourParts(parts, 'x', zN, -HH, HH, accent);
      for (const sd of [-1, 1]) fourParts(parts, 'z', sd * HH, zCF, zN, accent);
    }
  }
  if (whisker) {
    // the thin line runs along the short hood too, and dips to a V on each end
    const run = HH, drop = WHISK - (Y_DECK + 0.22), len = Math.hypot(run, drop), ang = Math.atan2(drop, run);
    for (const s of [-1, 1]) {
      if (!wide) parts.push({ geo: B(0.03, 0.12, zN - zCF), color: accent, x: s * (HH + 0.005), y: WHISK, z: (zN + zCF) / 2 });
      parts.push({ geo: B(len, 0.12, 0.03), color: accent, x: s * run / 2, y: WHISK - drop / 2, z: zN + 0.012, rz: s * ang });
      parts.push({ geo: B(len, 0.12, 0.03), color: accent, x: s * run / 2, y: WHISK - drop / 2, z: zR - 0.012, rz: s * ang });
    }
  }
  // headlight between the number boards, over the windshields
  parts.push({ geo: B(0.24, 0.3, 0.06), color: 0x0c0e11, y: 3.62, z: zCF + 0.03 });
  for (const y of [3.56, 3.68]) parts.push({ geo: C(0.055, 0.06, 12), color: LAMP, y, z: zCF + 0.05, rx: Math.PI / 2 });

  // --- handrails down both sides, steps and railings at the ends ---
  const rail = (z0, z1) => {
    const n = Math.max(1, Math.round((z1 - z0) / 1.3));
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.035, 0.035, z1 - z0), color: railC, x: s * (FW - 0.03), y: Y_DECK + 0.95, z: (z0 + z1) / 2 });
      for (let i = 0; i <= n; i++) parts.push({ geo: B(0.035, 0.95, 0.035), color: railC, x: s * (FW - 0.03), y: Y_DECK + 0.475, z: z0 + (z1 - z0) * i / n });
    }
  };
  rail(-half + 0.42, zCR - 0.1);
  rail(zCF + 0.1, half - 0.42);
  for (const e of [-1, 1]) {
    const ze = e * (half - 0.2);
    parts.push({ geo: B(FW * 2, 0.86, 0.1), color: beamC, y: 0.84, z: ze });                                           // end plate
    if (!whisker) parts.push({ geo: B(FW * 2 + 0.02, 0.16, 0.11), color: four ? FOUR_INK : accent, y: 1.05, z: ze });
    if (o.pilot === 'bars') {
      // a cowcatcher of bare steel bars under each end
      for (let i = -5; i <= 5; i++) parts.push({ geo: B(0.06, 0.62, 0.05), color: 0x9a9fa6, x: i * 0.21, y: 0.5, z: ze + e * 0.22, rx: -e * 0.5 });
      for (const [y, dz] of [[0.26, 0.36], [0.74, 0.09]]) parts.push({ geo: B(2.3, 0.06, 0.06), color: 0x9a9fa6, y, z: ze + e * dz });
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.42, 0.04, 0.32), color: STEEL, x: s * (FW - 0.2), y: Y_DECK - 0.3 - i * 0.27, z: e * (half - 0.5) });
      parts.push({ geo: B(0.04, 0.84, 0.3), color: IRON2, x: s * (FW - 0.42), y: 0.82, z: e * (half - 0.5) });        // step well side
      parts.push({ geo: B(0.035, 0.95, 0.035), color: railC, x: s * 0.45, y: Y_DECK + 0.475, z: e * (half - 0.3) });
      parts.push({ geo: B(FW - 0.45, 0.035, 0.035), color: railC, x: s * (FW + 0.45) / 2, y: Y_DECK + 0.95, z: e * (half - 0.3) });
      parts.push({ geo: C(0.035, 0.5, 6), color: IRON, x: s * 0.5, y: 0.62, z: e * (half - 0.06), rx: 0.5 * e });       // air hoses
      if (e > 0 && !ge) {
        parts.push({ geo: B(0.24, 0.2, 0.08), color: 0x0c0e11, x: s * 0.78, y: 1.24, z: ze + 0.05 });                 // ditch lights
        parts.push({ geo: C(0.075, 0.06, 12), color: LAMP, x: s * 0.78, y: 1.24, z: ze + 0.09, rx: Math.PI / 2 });
      }
    }
    couplerParts(parts, e * (half - 0.16), e, { y: 0.92 });
  }
  if (o.pilot !== 'bars') {
    // a snow plough under the front
    const sh = new THREE.Shape();
    sh.moveTo(-1.24, 0); sh.lineTo(1.24, 0); sh.lineTo(1.08, -0.5); sh.lineTo(-1.08, -0.5); sh.closePath();
    parts.push({ geo: new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), color: 0x15171a, y: 0.78, z: half - 0.1, rx: -0.4 });
  }

  // --- the small things that make it look real ---
  const DARK = 0x15171a, yEnd = Y_DECK + 0.475;
  // windshield wipers, mirrors, an armrest under each side window
  for (const s of [-1, 1]) {
    const wx = wide ? 0.52 : 0.36, wy = wide ? 3.14 : 2.96;
    parts.push({ geo: B(0.03, 0.42, 0.025), color: DARK, x: s * wx, y: wy, z: zCF + 0.065, rz: s * 0.4 });
    parts.push({ geo: B(0.05, 0.05, 0.04), color: DARK, x: s * (wx + 0.08), y: wy - 0.2, z: zCF + 0.06 });
    parts.push({ geo: B(0.26, 0.03, 0.03), color: DARK, x: s * (CW + 0.13), y: 3.1, z: zCF - 0.2 });                   // mirror arm
    parts.push({ geo: B(0.04, 0.32, 0.2), color: 0x2c2f33, x: s * (CW + 0.27), y: 3.02, z: zCF - 0.2 });               // mirror
    parts.push({ geo: B(0.012, 0.28, 0.17), color: 0xaeb6bf, x: s * (CW + 0.27), y: 3.02, z: zCF - 0.215 });
    parts.push({ geo: B(0.09, 0.05, 0.8), color: 0x2c2f33, x: s * (CW + 0.04), y: 2.56, z: (zCF + zCR) / 2 });         // armrest
    // grab irons up the corners of the cab and beside its doors
    for (const zz of [zCR + 0.06, zCF - 0.06]) parts.push({ geo: C(0.02, 1.3, 6), color: railC, x: s * (CW + 0.045), y: 2.25, z: zz });
    // walkway: lighter tread strip, and the pipe run tucked under the sill
    parts.push({ geo: B(0.34, 0.012, L - 1.3), color: 0x4c5056, x: s * (FW - 0.2), y: Y_DECK + 0.024 });
    parts.push({ geo: C(0.022, L - 3.2, 6), color: 0x3a3e44, x: s * (FW - 0.07), y: Y_DECK - 0.36, rx: Math.PI / 2 });
    parts.push({ geo: C(0.016, L - 4.4, 6), color: 0x5a5f66, x: s * (FW - 0.13), y: Y_DECK - 0.42, rx: Math.PI / 2 });
    // sand filler caps high on the hood at both ends
    parts.push({ geo: C(0.07, 0.05, 10), color: 0x8a9098, x: s * (HH + 0.01), y: 2.95, z: zR + 0.16, rz: Math.PI / 2 });
    // bright reflective marks along the sill, as the rules ask of today's engines (not on the old export engine)
    if (!ge) {
      const bright = (((sillC >> 16) & 255) > 190 && ((sillC >> 8) & 255) > 150) ? 0xf2f4f5 : 0xf6e23c;
      for (let zz = -half + 1.0; zz < half - 0.9; zz += 0.92) parts.push({ geo: B(0.02, 0.09, 0.4), color: bright, x: s * (FW + 0.028), y: Y_DECK - 0.14, z: zz });
    }
  }
  // rungs up the back of the long hood, lifting eyes on its roof, the exhaust silencer
  for (let y = 1.6; y < 3.3; y += 0.34) parts.push({ geo: B(0.42, 0.03, 0.03), color: railC, x: -0.5, y, z: zR - 0.045 });
  for (const zz of [zR + 0.3, zCR - 0.45]) for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.1, 0.14), color: 0x3a3e44, x: s * 0.6, y: Y_HOODTOP - 0.02, z: zz });
  if (!ge) parts.push({ geo: B(0.66, 0.16, 1.0), color: 0x2a2d32, y: Y_HOODTOP + 0.06, z: zCR - 2.9 });
  // on the cab roof of today's engines: a satellite dome and two aerials on a ground plane
  if (!ge) {
    parts.push({ geo: new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color: 0xeceff1, x: 0.38, y: Y_CABTOP - 0.03, z: zCF - 0.75, sy: 0.7 });
    parts.push({ geo: B(0.5, 0.02, 0.4), color: 0x8a9098, x: -0.4, y: Y_CABTOP - 0.0, z: zCF - 0.8 });
    parts.push({ geo: new THREE.CylinderGeometry(0.015, 0.06, 0.22, 8), color: DARK, x: -0.5, y: Y_CABTOP + 0.11, z: zCF - 0.9 });
    parts.push({ geo: new THREE.CylinderGeometry(0.015, 0.05, 0.16, 8), color: 0xeceff1, x: -0.3, y: Y_CABTOP + 0.08, z: zCF - 0.7 });
  }
  // each end: the three air hoses either side of the coupler, a chain across the gap in the railing,
  // the ribbed plate over the coupler, yellow edges on the steps
  for (const e of [-1, 1]) {
    const ze = e * (half - 0.2);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        parts.push({ geo: C(0.028, 0.46, 6), color: DARK, x: s * (0.66 + k * 0.13), y: 0.72, z: ze + e * 0.14, rx: e * 0.55 });
        parts.push({ geo: B(0.06, 0.05, 0.08), color: [0xc62828, 0xf2c417, 0xe8eaed][k], x: s * (0.66 + k * 0.13), y: 0.93, z: ze + e * 0.07 });   // coloured hose ends
      }
      for (let i = 0; i < 3; i++) parts.push({ geo: B(0.42, 0.045, 0.035), color: 0xf2c417, x: s * (FW - 0.2), y: Y_DECK - 0.3 - i * 0.27 + 0.005, z: e * (half - 0.5) + e * 0.16 });
      parts.push({ geo: C(0.02, 1.0, 6), color: railC, x: s * (FW - 0.03), y: yEnd - 0.1, z: e * (half - 0.66) });                                 // tall grab by the steps
    }
    parts.push({ geo: B(0.9, 0.022, 0.022), color: 0xb9bec5, y: Y_DECK + 0.62, z: e * (half - 0.3) });                                            // chain
    parts.push({ geo: B(0.84, 0.03, 0.3), color: 0x4c5056, y: Y_DECK + 0.03, z: e * (half - 0.13) });                                             // drop step
    for (let k = 0; k < 4; k++) parts.push({ geo: B(1.5, 0.035, 0.05), color: 0x101214, y: 1.14 + k * 0.045, z: ze + e * (0.07 + k * 0.012) });   // anti-climber ribs
    parts.push({ geo: B(0.2, 0.16, 0.06), color: 0x2a2d32, x: -0.95, y: 1.02, z: ze + e * 0.06 });                                                // jumper-cable socket
    parts.push({ geo: C(0.045, 0.03, 8), color: 0xb9bec5, x: -0.95, y: 1.02, z: ze + e * 0.09, rx: Math.PI / 2 });
  }
  // --- under the frame: fuel tank, air tanks, a bell ---
  const wb = o.wheelbase || (six ? 3.3 : 2.3);
  const tz = (o.bogieSpacing || 8) / 2, tank = tz * 2 - (six ? wb + 1.1 : 3.5);
  parts.push({ geo: B(2.0, 0.6, tank), color: IRON, y: 0.6 });
  for (const s of [-1, 1]) {
    parts.push({ geo: C(0.3, tank, 16), color: IRON, x: s * 0.86, y: 0.6, rx: Math.PI / 2 });
    parts.push({ geo: C(0.07, 0.06, 10), color: 0xb3261e, x: s * 1.17, y: 0.78, z: tank * 0.3, rz: Math.PI / 2 });      // fuel filler
    parts.push({ geo: C(0.13, tank * 0.8, 10), color: IRON2, x: s * 1.02, y: 1.02, rx: Math.PI / 2 });                  // air reservoirs
  }
  parts.push({ geo: C(0.13, 0.2, 12), color: 0xb9982f, x: 0.5, y: 0.98, z: -tank / 2 - 0.3 });                           // bell
  for (const s of [-1, 1]) {
    for (const k of [-0.32, 0.32]) parts.push({ geo: C(0.315, 0.07, 16), color: 0x2c2f33, x: s * 0.86, y: 0.6, z: tank * k, rx: Math.PI / 2 });   // tank straps
    parts.push({ geo: B(0.02, 0.26, 0.07), color: 0xe8eaed, x: s * 1.165, y: 0.62, z: -tank * 0.18 });                                           // fuel sight glass
    parts.push({ geo: B(0.3, 0.34, 0.5), color: 0x26292e, x: s * 0.95, y: 0.86, z: tank / 2 + 0.36 });                                           // battery / air-dryer boxes by the tank
    parts.push({ geo: C(0.09, 0.3, 10), color: 0x3a3e44, x: s * 0.98, y: 0.8, z: -tank / 2 - 0.3 });                                             // air filter
  }

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body);
  if (!ge) for (const sd of [-1, 1]) {
    const b = numberBoard(number, 0.4, 0.2);
    b.position.set(sd * 0.5, 3.62, zCF + 0.035);
    group.add(b);
  }
  if (o.amtrak) {
    const mark = amtrakArrowMesh();
    mark.position.set(0, wide ? 2.58 : 2.32, wide ? zN - 0.22 : zN + 0.05);
    group.add(mark);
  }
  const truck = { heavy: true, wheelbase: wb, axles: six ? 3 : 2 };
  addRealBogie(group, wheels, tz, 0.45, truck);
  addRealBogie(group, wheels, -tz, 0.45, truck);
  return {
    group, wheels, length: L, bogieSpacing: tz * 2, topY: Y_HOODTOP,
    stack: new THREE.Vector3(0, Y_HOODTOP + 0.3, zCR - 2.9), smokeType: 'diesel', isLoco: true,
    cabPos: new THREE.Vector3(0, 3.1, (zCF + zCR) / 2 + 0.3),
  };
}
// the front of the short hood
function endWallNose(parts, z, color) {
  const sh = new THREE.Shape();
  [[-HH, Y_DECK], [HH, Y_DECK], ...both(NOSE_TOP)].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  parts.push({ geo: new THREE.ShapeGeometry(sh), color, z });
}

// South African Railways Class 33-400 (a GE U20C of 1968-70): a six-axle hood unit with a low short
// hood, in the "red and whisker" paint: deep Gulf Red, one thin yellow line along the hood that dips
// to a V on each end, bright red buffer beams, bare steel cowcatchers. Number on a cab-side plate.
export const buildClass33 = (number = '33-401') => buildRoadDiesel({
  length: 13, bogieSpacing: 8, axles: 6, cab: 'standard', style: 'ge', stripe: 'whisker', pilot: 'bars',
  color: 0x8e1b20, accent: 0xf2c417, rail: 0x8e1b20, sill: 0x8e1b20, beam: 0xd4201c, number,
});

// Today's heavy freight engine: six axles (twelve wheels), a wide safety cab, the radiator flared out
// at the back. Yellow with a grey top and roof and a red line along the sill, as on the engines that
// pull the long container trains across Texas. Road number only.
export const buildHeavyDiesel = (number = '2620') => buildRoadDiesel({
  length: 15.4, bogieSpacing: 10.4, axles: 6, wheelbase: 3.7, cab: 'wide', style: 'modern', stripe: false,
  color: 0xf2b417, accent: 0xc8102e, sill: 0xc8102e, roof: 0x6f757b, top: { color: 0x6f757b, y: 3.02 }, rail: 0xe6e8ea, number,
});

// The Durango & Silverton's road diesel: a six-axle narrow-gauge hood unit with a low short hood (the
// railroad runs four Alco DL-535E engines that came from the White Pass & Yukon). Painted here in the
// old Rio Grande gold and silver with four black stripes, a silver roof and a snow plough. Number only.
export const buildDsDiesel = (number = '101') => buildRoadDiesel({
  length: 14, bogieSpacing: 8.8, axles: 6, cab: 'standard', style: 'ge', stripe: 'four',
  color: 0xf2a41c, accent: 0xc6cad0, roof: 0xb9bdc3, rail: 0x1b1c1f, sill: 0x1b1c1f, number,
});

// The racing team's own yard engine: a four-axle end-cab switcher in the team's racing red and white,
// number 16 like the red car. The game's own paint; no railroad name on it.
export const buildScuderiaSwitcher = (number = '16') => buildRoadDiesel({
  length: 11, bogieSpacing: 6.8, cab: 'end', style: 'ge', color: 0xb8121c, accent: 0xf2f2f2, roof: 0xf2f2f2, rail: 0xf2f2f2, sill: 0xf2f2f2, beam: 0xb8121c, number,
});
