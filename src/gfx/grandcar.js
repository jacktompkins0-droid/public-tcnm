// gfx/grandcar.js — one builder for the cars of the great named expresses: the steel
// heavyweight saloon of the 1920s and 30s (sleeping car, dining car, bar car, parlour car,
// baggage van), the smooth streamlined car of the late 30s with a round observation end,
// and the modern panorama car with glass running up into the roof.
//
// A car is a painted side picture (two colours, gold lining, a letterboard, the car's name
// and a crest), a turned roof with ventilators,
// vestibule ends with a pleated corridor connection, buffers and screw coupling or a knuckle
// coupler, steam-age trucks, brake gear and battery boxes under the floor, and a furnished
// inside you can walk through and see from the platform: berths made up for the night, tables
// laid for dinner with a lamp on each, a bar with a piano, armchairs.
//
// buildGrandCar(o):
//   kind     'sleeper' | 'diner' | 'bar' | 'parlour' | 'kitchen' | 'baggage' | 'observation' | 'panorama'
//   length, bogieSpacing
//   roof     'elliptical' | 'arc' | 'glass'
//   tail     'round'  the rear is a round observation end (no corridor connection there)
//   euro     true: side buffers, screw couplings, leaf-sprung trucks
//   doors    false: no side doors at the ends
//   livery   { lower, upper, roof, lining, ink, wood, seat, curtain, boards: true (matchboard lower panels),
//              flutes: true, skirt: colour, stripe: [[colour, y0, y1], …], under }
//   legend   words on the letterboard above the windows;  name  the car's own name on the lower side
//   number   small figures at the car ends;  crest: false leaves the crest off, 'wl' / 'pullman' draw the real companies' crests
//            (simplified), anything else the game's lone star in a laurel ring;  sub  small words either side of the crest
import * as THREE from 'three';
import { addRealBogie, couplerParts, underbodyParts, diaphragmParts, roofVentParts, bufferParts, screwCouplingParts, grabParts, stepParts, markerLampParts } from './trainkit.js';
import { TRAIN_MAT, INTERIOR_MAT, COACH_GLASS } from './materials.js';
import { mergeParts } from '../util.js';
import { addPaintedSides, sweepGeo } from '../coachkit.js';

const IRON = 0x202226, IRON2 = 0x2c2f33, BRASS = 0xb9982f, LAMP = 0xfff2bf, GLASS = 0x0a1118, WHITE = 0xf2efe6;
const HW = 1.42, Y0 = 1.05, Y1 = 3.18, FL = 1.25, CEIL = 3.14, TOP = 3.96;
const FUR_NEAR = 75;          // metres: beyond this a car's furniture is not drawn
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (r, h, seg = 10) => new THREE.CylinderGeometry(r, r, h, seg);
const CT = (r0, r1, h, seg = 10) => new THREE.CylinderGeometry(r0, r1, h, seg);
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0').slice(-6);
const mix = (a, b, t) => {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255, br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
};

// the game's own crest: a lone star in a laurel ring under a small crown of three points
export function drawCrest(g, cx, cy, R, gold = '#d9b23c', field = null, kind = 'star') {
  g.save();
  g.translate(cx, cy);
  if (kind === 'wl' || kind === 'pullman') {
    // simplified drawings of the two real crests: the sleeping-car company's crowned "WL" monogram in an oval between
    // two lions (drawn here as two rearing shapes), and the parlour-car company's arms (a quartered shield, crest and scroll)
    g.strokeStyle = gold; g.fillStyle = gold; g.lineWidth = Math.max(1.2, R * 0.06);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (kind === 'wl') {
      g.beginPath(); g.ellipse(0, 0, R * 0.62, R * 0.8, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.ellipse(0, 0, R * 0.52, R * 0.7, 0, 0, Math.PI * 2); g.stroke();
      g.font = `italic 700 ${Math.round(R * 0.78)}px Georgia, "Times New Roman", serif`;
      g.fillText('W', -R * 0.1, -R * 0.06); g.fillText('L', R * 0.16, R * 0.12);
      for (const s of [-1, 1]) {                                  // the lions either side
        g.save(); g.scale(s, 1);
        g.beginPath(); g.ellipse(R * 0.95, R * 0.1, R * 0.16, R * 0.5, -0.25, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(R * 0.84, -R * 0.5, R * 0.17, R * 0.16, 0, 0, Math.PI * 2); g.fill();
        g.lineWidth = R * 0.08;
        g.beginPath(); g.moveTo(R * 0.9, -R * 0.1); g.lineTo(R * 0.64, -R * 0.2); g.moveTo(R * 0.95, R * 0.2); g.lineTo(R * 0.66, R * 0.3);
        g.moveTo(R * 1.08, R * 0.5); g.quadraticCurveTo(R * 1.4, R * 0.3, R * 1.25, -R * 0.2); g.stroke();
        g.restore();
      }
      g.beginPath(); g.moveTo(-R * 0.3, -R * 0.84); g.lineTo(-R * 0.34, -R * 1.12); g.lineTo(-R * 0.16, -R * 0.98); g.lineTo(0, -R * 1.2); g.lineTo(R * 0.16, -R * 0.98); g.lineTo(R * 0.34, -R * 1.12); g.lineTo(R * 0.3, -R * 0.84); g.closePath(); g.fill();
    } else {
      g.beginPath(); g.moveTo(-R * 0.5, -R * 0.5); g.lineTo(R * 0.5, -R * 0.5); g.lineTo(R * 0.5, R * 0.1); g.quadraticCurveTo(R * 0.45, R * 0.55, 0, R * 0.75); g.quadraticCurveTo(-R * 0.45, R * 0.55, -R * 0.5, R * 0.1); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, -R * 0.5); g.lineTo(0, R * 0.75); g.moveTo(-R * 0.5, R * 0.05); g.lineTo(R * 0.5, R * 0.05); g.stroke();
      g.fillRect(-R * 0.42, -R * 0.42, R * 0.34, R * 0.38); g.fillRect(R * 0.08, R * 0.13, R * 0.3, R * 0.3);
      g.beginPath(); g.ellipse(0, -R * 0.78, R * 0.22, R * 0.16, 0, 0, Math.PI * 2); g.fill();          // crest above the shield
      g.fillRect(-R * 0.3, -R * 0.62, R * 0.6, R * 0.07);
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * R * 0.78, -R * 0.05, R * 0.14, R * 0.5, s * 0.2, 0, Math.PI * 2); g.fill(); }   // supporters
      g.beginPath(); g.moveTo(-R * 0.8, R * 0.85); g.quadraticCurveTo(0, R * 1.15, R * 0.8, R * 0.85); g.lineTo(R * 0.8, R * 1.0); g.quadraticCurveTo(0, R * 1.3, -R * 0.8, R * 1.0); g.closePath(); g.stroke();   // motto scroll
    }
    g.restore();
    return;
  }
  if (field) { g.fillStyle = field; g.beginPath(); g.ellipse(0, 0, R * 0.8, R * 0.8, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = gold; g.fillStyle = gold; g.lineWidth = Math.max(1.5, R * 0.07);
  g.beginPath(); g.ellipse(0, 0, R * 0.82, R * 0.82, 0, 0, Math.PI * 2); g.stroke();
  // laurel leaves round the ring, open at the top
  for (let i = 0; i < 18; i++) {
    const a = Math.PI / 2 + (i < 9 ? 1 : -1) * (0.25 + (i % 9) * 0.3);
    g.save(); g.translate(Math.cos(a) * R, Math.sin(a) * R); g.rotate(a + (i < 9 ? 1.0 : -1.0));
    g.beginPath(); g.ellipse(0, 0, R * 0.17, R * 0.065, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * 0.24 : R * 0.58; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-R * 0.3, -R * 0.98); g.lineTo(-R * 0.3, -R * 1.22); g.lineTo(-R * 0.15, -R * 1.08); g.lineTo(0, -R * 1.3); g.lineTo(R * 0.15, -R * 1.08); g.lineTo(R * 0.3, -R * 1.22); g.lineTo(R * 0.3, -R * 0.98); g.closePath(); g.fill();
  g.restore();
}

// where the windows go, per kind: [centre z, width, y0, y1, corner radius]
function windowPlan(kind, za, zb2, pano) {
  const out = [], span = zb2 - za;
  const row = (n, w, y0 = 2.08, y1 = 2.9, r = 0.07, a = za, b = zb2) => { for (let i = 0; i < n; i++) out.push([a + (b - a) * (i + 0.5) / n, w, y0, y1, r]); };
  if (kind === 'sleeper') {
    const n = Math.max(4, Math.round(span / 1.5));
    for (let i = 0; i < n; i++) { const c = za + span * (i + 0.5) / n; out.push([c - 0.33, 0.5, 2.1, 2.9, 0.05], [c + 0.33, 0.5, 2.1, 2.9, 0.05]); }
  } else if (kind === 'diner' || kind === 'bar' || kind === 'observation') row(Math.max(4, Math.round(span / 1.62)), 1.16);
  else if (kind === 'parlour' || kind === 'kitchen') {
    // big saloon windows, and the oval lavatory window at each end
    const a = za + 0.75, b = zb2 - 0.75;
    row(Math.max(3, Math.round((b - a) / 1.62)), 1.16, 2.08, 2.9, 0.07, a, b);
    out.push([za + 0.3, 0.42, 2.2, 2.86, 0.21], [zb2 - 0.3, 0.42, 2.2, 2.86, 0.21]);
  } else if (kind === 'baggage') { out.push([za + 0.6, 0.5, 2.3, 2.86, 0.05], [zb2 - 0.6, 0.5, 2.3, 2.86, 0.05]); }
  else if (kind === 'panorama') row(Math.max(4, Math.round(span / 1.9)), 1.6, 1.98, pano, 0.1);
  else row(Math.max(4, Math.round(span / 1.3)), 0.9);
  return out;
}

function sideSpec(o, zb, wins, doorZ, zRound) {
  const V = o.livery, kind = o.kind;
  const lower = V.lower, upper = V.upper ?? V.lower, gold = V.lining || '#d9b23c', ink = V.ink || gold;
  const y1 = o.roof === 'glass' ? 3.02 : Y1;
  return {
    key: ['grand', kind, o.length, lower, upper, gold, o.legend, o.name, o.number, o.crest, o.sub, o.roof, o.tail, V.boards, V.flutes, JSON.stringify(V.stripe || 0), doorZ.join()].join('|'),
    z0: -zb, z1: zb, y0: Y0, y1, px: 2048, lining: V.panel || '#8a5a36',
    cut: zRound != null ? (g, { rect }) => { g.fillRect(...rect(-zb - 0.1, zRound, Y0 - 0.1, y1 + 0.1)); } : null,
    paint(g, { X, Y, M, W, H, rect, window }) {
      const waist = 1.98, board = 2.98;
      g.fillStyle = hex(lower); g.fillRect(0, 0, W, H);
      g.fillStyle = hex(upper); g.fillRect(...rect(-zb, zb, waist, board));
      if (V.letterboard != null) { g.fillStyle = hex(V.letterboard); g.fillRect(...rect(-zb, zb, board, y1)); }
      for (const [c, a, b] of V.stripe || []) { g.fillStyle = hex(c); g.fillRect(...rect(-zb, zb, a, b)); }
      if (V.boards) {                                             // matchboard panelling below the waist
        g.strokeStyle = 'rgba(0,0,0,0.2)'; g.lineWidth = 1.2;
        for (let z = -zb; z < zb; z += 0.085) { g.beginPath(); g.moveTo(X(z), Y(waist - 0.04)); g.lineTo(X(z), Y(Y0)); g.stroke(); }
      }
      if (V.flutes) {                                             // fluted panels below the windows
        const [x, y, w, h] = rect(-zb, zb, Y0 + 0.05, waist - 0.14);
        for (let yy = y; yy < y + h; yy += 7) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x, yy, w, 2.2); g.fillStyle = 'rgba(10,14,20,0.25)'; g.fillRect(x, yy + 4, w, 2.2); }
      }
      // riveted panel joints
      g.strokeStyle = 'rgba(0,0,0,0.14)'; g.lineWidth = 1.5;
      if (!V.boards && !V.flutes) for (let z = -zb + 0.8; z < zb; z += 1.6) { g.beginPath(); g.moveTo(X(z), Y(waist)); g.lineTo(X(z), Y(Y0)); g.stroke(); }
      // gold lining: waist rail, letterboard, sill, and a fine line framing the lower panels
      if (!V.plain) {
        g.fillStyle = gold;
        for (const y of [waist - 0.012, board - 0.012, Y0 + 0.07, y1 - 0.045]) g.fillRect(...rect(-zb, zb, y, y + 0.024));
        g.strokeStyle = gold; g.lineWidth = 1.6;
        const a = -zb + (doorZ.includes(-1) ? 1.02 : 0.14), b = zb - (doorZ.includes(1) ? 1.02 : 0.14);
        g.strokeRect(...rect(a, b, Y0 + 0.16, waist - 0.1));
      }
      // doors at the ends: a panelled door with its window, handle and kick plate
      for (const e of doorZ) {
        const c = e * (zb - 0.55);
        g.fillStyle = hex(mix(lower, 0x000000, 0.1)); g.fillRect(...rect(c - 0.36, c + 0.36, Y0 + 0.02, board + 0.04));
        g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2.5; g.strokeRect(...rect(c - 0.36, c + 0.36, Y0 + 0.02, board + 0.04));
        g.strokeStyle = gold; g.lineWidth = 1.2; g.strokeRect(...rect(c - 0.27, c + 0.27, Y0 + 0.2, waist - 0.08));
        g.fillStyle = '#c9a53a'; g.fillRect(...rect(c + 0.22, c + 0.3, 2.0, 2.05)); g.fillRect(...rect(c - 0.34, c + 0.34, Y0 + 0.03, Y0 + 0.12));
        window(c - 0.22, c + 0.22, 2.12, 2.86, 0.05);
      }
      if (kind === 'baggage') {
        // two pairs of sliding luggage doors
        for (const c of [-zb * 0.42, zb * 0.42]) {
          g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2.5; g.strokeRect(...rect(c - 0.85, c + 0.85, Y0 + 0.02, board));
          g.beginPath(); g.moveTo(X(c), Y(Y0 + 0.02)); g.lineTo(X(c), Y(board)); g.stroke();
          g.fillStyle = '#c9a53a'; for (const k of [-0.08, 0.08]) g.fillRect(...rect(c + k - 0.015, c + k + 0.015, 1.9, 2.1));
          for (const k of [-0.42, 0.42]) window(c + k - 0.2, c + k + 0.2, 2.3, 2.8, 0.04);
        }
      }
      // lettering
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
      if (o.legend) {
        const txt = o.legend.split('').join(' ');
        g.font = `600 ${Math.round(0.13 * M)}px Georgia, "Times New Roman", serif`;
        g.fillText(txt, X(0), Y((board + y1) / 2 - 0.005), (zb * 2 - 2.4) * M);
      }
      const midY = (Y0 + waist) / 2 + 0.03;
      if (o.name) {
        // the car's name in an oval-ended panel, a crest either side of it
        const half = Math.min(zb - 1.6, 0.34 + o.name.length * 0.085);
        g.strokeStyle = V.plain ? 'rgba(0,0,0,0)' : gold; g.lineWidth = 1.6;
        const [x, y, w, h] = rect(-half, half, midY - 0.17, midY + 0.17);
        g.beginPath(); g.moveTo(x + h / 2, y); g.lineTo(x + w - h / 2, y); g.arc(x + w - h / 2, y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2); g.lineTo(x + h / 2, y + h); g.arc(x + h / 2, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5); g.stroke();
        g.font = `600 ${Math.round(0.19 * M)}px Georgia, "Times New Roman", serif`;
        g.fillText(o.name.split('').join(' '), X(0), Y(midY - 0.01), (half * 2 - 0.3) * M);
        if (o.crest !== false) for (const s of [-1, 1]) drawCrest(g, X(s * (half + (zb - half) * 0.42)), Y(midY + 0.02), 0.2 * M, gold, null, o.crest || 'star');
      } else if (o.crest !== false) drawCrest(g, X(0), Y(midY + 0.02), 0.24 * M, gold, null, o.crest || 'star');
      if (o.sub) { g.font = `600 ${Math.round(0.1 * M)}px Georgia, "Times New Roman", serif`; for (const s of [-1, 1]) g.fillText(o.sub.split('').join('\u200a'), X(s * zb * 0.5), Y(midY)); }
      if (o.number) {
        g.font = `600 ${Math.round(0.11 * M)}px Georgia, "Times New Roman", serif`;
        for (const s of [-1, 1]) g.fillText(o.number, X(s * (zb - (doorZ.includes(s) ? 1.5 : 0.6))), Y(Y0 + 0.3));
      }
      for (const [c, w, a, b, r] of wins) {
        if (zRound != null && c - w / 2 < zRound + 0.1) continue;
        if (!V.plain) { g.strokeStyle = gold; g.lineWidth = 1.2; g.strokeRect(...rect(c - w / 2 - 0.06, c + w / 2 + 0.06, a - 0.06, Math.min(b + 0.06, y1 - 0.02))); }
        window(c - w / 2, c + w / 2, a, Math.min(b, y1 - 0.03), r);
      }
      const dirt = g.createLinearGradient(0, Y(1.5), 0, Y(Y0));
      dirt.addColorStop(0, 'rgba(30,26,20,0)'); dirt.addColorStop(1, 'rgba(30,26,20,0.24)');
      g.fillStyle = dirt; g.fillRect(0, Y(1.5), W, Y(Y0) - Y(1.5));
    },
  };
}

// ---- furniture (inner parts, INTERIOR_MAT) ----
function tableLamp(inner, x, y, z, shade = LAMP) {
  inner.push({ geo: C(0.045, 0.02, 8), color: BRASS, x, y: y + 0.01, z });
  inner.push({ geo: C(0.012, 0.2, 6), color: BRASS, x, y: y + 0.11, z });
  inner.push({ geo: CT(0.045, 0.085, 0.1, 8), color: shade, x, y: y + 0.25, z });
}
function armchair(inner, seats, x, z, ry, color, wood) {
  const s = Math.sin(ry), c = Math.cos(ry);
  inner.push({ geo: B(0.56, 0.2, 0.54), color, x, y: FL + 0.36, z, ry });
  inner.push({ geo: B(0.56, 0.52, 0.12), color: mix(color, 0x000000, 0.15), x: x - s * 0.23, y: FL + 0.7, z: z - c * 0.23, ry });
  for (const k of [-1, 1]) inner.push({ geo: B(0.08, 0.3, 0.5), color: mix(color, 0x000000, 0.08), x: x + c * k * 0.28, y: FL + 0.52, z: z - s * k * 0.28, ry });
  inner.push({ geo: B(0.5, 0.24, 0.48), color: wood, x, y: FL + 0.14, z, ry });
  seats.push({ x, z });
}
function diningTable(inner, seats, x, z, wide, V) {
  const w = wide ? 0.86 : 0.5, side = Math.sign(x);
  inner.push({ geo: B(w, 0.03, 0.74), color: WHITE, x, y: FL + 0.76, z });                              // the cloth
  inner.push({ geo: B(w + 0.01, 0.16, 0.75), color: 0xe6e2d8, x, y: FL + 0.67, z });
  inner.push({ geo: B(0.08, 0.6, 0.08), color: V.wood, x: x - side * w * 0.2, y: FL + 0.3, z });
  tableLamp(inner, x + side * (w / 2 - 0.1), FL + 0.775, z, V.shade ?? LAMP);
  for (const e of [-1, 1]) {
    for (const k of wide ? [-0.2, 0.22] : [0]) {
      const cx = x + k;
      inner.push({ geo: C(0.1, 0.012, 10), color: 0xfbfaf4, x: cx, y: FL + 0.782, z: z + e * 0.2 });      // plate
      inner.push({ geo: C(0.028, 0.1, 6), color: 0xcfe6f2, x: cx + 0.13, y: FL + 0.83, z: z + e * 0.08 }); // glass
      inner.push({ geo: B(0.42, 0.08, 0.4), color: V.seat, x: cx, y: FL + 0.46, z: z + e * 0.62 });        // chair
      inner.push({ geo: B(0.42, 0.5, 0.06), color: mix(V.seat, 0x000000, 0.18), x: cx, y: FL + 0.74, z: z + e * 0.82 });
      inner.push({ geo: B(0.36, 0.42, 0.34), color: V.wood, x: cx, y: FL + 0.21, z: z + e * 0.62 });
      seats.push({ x: cx, z: z + e * 0.62 });
    }
  }
}
function partition(inner, z, V, door = 0.36) {
  for (const s of [-1, 1]) inner.push({ geo: B(HW - 0.08 - door, CEIL - FL, 0.05), color: V.wood, x: s * (HW - 0.04 + door) / 2, y: (CEIL + FL) / 2, z });
  inner.push({ geo: B(door * 2, 0.24, 0.05), color: V.wood, y: CEIL - 0.12, z });
  for (const s of [-1, 1]) inner.push({ geo: B(0.03, CEIL - FL - 0.24, 0.07), color: BRASS, x: s * door, y: (CEIL + FL) / 2 - 0.12, z });
}

const FIT = {
  sleeper(inner, seats, za, zb2, V) {
    // compartments either side of the aisle, each with its berth made up, the upper berth folded to the wall,
    // a wash stand in the corner and a reading lamp by the window
    const n = Math.max(4, Math.round((zb2 - za) / 1.5)), p = (zb2 - za) / n;
    for (let i = 0; i <= n; i++) partition(inner, za + i * p, V);
    for (let i = 0; i < n; i++) {
      const z = za + (i + 0.5) * p;
      for (const s of [-1, 1]) {
        const x = s * (HW - 0.52);
        inner.push({ geo: B(0.8, 0.3, p - 0.16), color: V.wood, x, y: FL + 0.2, z });
        inner.push({ geo: B(0.78, 0.1, p - 0.2), color: WHITE, x, y: FL + 0.4, z });                               // sheets
        inner.push({ geo: B(0.8, 0.06, (p - 0.2) * 0.62), color: V.seat, x, y: FL + 0.47, z: z - (p - 0.2) * 0.19 });   // blanket turned down
        inner.push({ geo: B(0.5, 0.1, 0.3), color: 0xfbfaf4, x, y: FL + 0.5, z: z + p / 2 - 0.3 });                // pillow
        inner.push({ geo: B(0.1, 0.5, p - 0.2), color: mix(V.wood, 0x000000, 0.15), x: s * (HW - 0.16), y: FL + 1.62, z, rz: s * 0.25 });   // upper berth, folded
        inner.push({ geo: B(0.04, CEIL - FL - 0.3, p - 0.1), color: V.wood, x: s * 0.4, y: FL + 0.2 + (CEIL - FL - 0.3) / 2 - 0.2, z: z - p * 0.0, sy: 0.4 });     // low aisle screen
        inner.push({ geo: B(0.03, 1.5, 0.5), color: V.curtain, x: s * 0.4, y: FL + 1.35, z: z + p / 2 - 0.32 });    // aisle curtain, drawn back
        tableLamp(inner, s * (HW - 0.2), FL + 0.86, z + p / 2 - 0.2, V.shade ?? LAMP);
        inner.push({ geo: B(0.2, 0.03, 0.26), color: V.wood, x: s * (HW - 0.2), y: FL + 0.85, z: z + p / 2 - 0.2 });
        seats.push({ x, z, bed: true });
      }
    }
  },
  diner(inner, seats, za, zb2, V) {
    // tables for four on one side and for two on the other, laid for dinner; the pantry at one end
    const zk = zb2 - 1.5;
    partition(inner, zk, V);
    inner.push({ geo: B(0.7, 0.95, 1.3), color: 0xb9bec6, x: -(HW - 0.42), y: FL + 0.47, z: zk + 0.75 });
    inner.push({ geo: B(0.74, 0.04, 1.34), color: V.wood, x: -(HW - 0.42), y: FL + 0.96, z: zk + 0.75 });
    inner.push({ geo: B(0.5, 1.7, 0.6), color: V.wood, x: HW - 0.32, y: FL + 0.85, z: zk + 0.5 });
    const n = Math.max(3, Math.floor((zk - za - 0.2) / 1.9)), p = (zk - za) / n;
    for (let i = 0; i < n; i++) {
      const z = za + (i + 0.5) * p;
      diningTable(inner, seats, HW - 0.5, z, true, V);
      diningTable(inner, seats, -(HW - 0.32), z, false, V);
    }
  },
  bar(inner, seats, za, zb2, V) {
    // a bar along one side with stools and bottles behind it, a piano, armchairs and lamp tables
    const zc = zb2 - 2.2;
    inner.push({ geo: B(0.5, 1.05, 3.2), color: V.wood, x: -(HW - 0.62), y: FL + 0.52, z: zc });
    inner.push({ geo: B(0.6, 0.05, 3.3), color: mix(V.wood, 0x000000, 0.35), x: -(HW - 0.62), y: FL + 1.07, z: zc });
    inner.push({ geo: C(0.02, 3.2, 6), color: BRASS, x: -(HW - 0.92), y: FL + 0.22, z: zc, rx: Math.PI / 2 });       // foot rail
    inner.push({ geo: B(0.16, 0.04, 3.0), color: V.wood, x: -(HW - 0.14), y: FL + 1.45, z: zc });                   // bottle shelf
    for (let i = 0; i < 12; i++) inner.push({ geo: C(0.035, 0.24, 6), color: [0x2f6b3a, 0x8a4a1e, 0xd8d2c0, 0x5a1e22][i % 4], x: -(HW - 0.14), y: FL + 1.59, z: zc - 1.3 + i * 0.24 });
    for (let i = 0; i < 4; i++) {
      const z = zc - 1.1 + i * 0.75;
      inner.push({ geo: C(0.16, 0.06, 10), color: V.seat, x: -(HW - 1.1), y: FL + 0.72, z });
      inner.push({ geo: C(0.03, 0.7, 6), color: BRASS, x: -(HW - 1.1), y: FL + 0.36, z });
      seats.push({ x: -(HW - 1.1), z });
    }
    // the piano against the other wall
    inner.push({ geo: B(0.6, 1.0, 1.4), color: 0x14110f, x: HW - 0.38, y: FL + 0.5, z: zc + 0.4 });
    inner.push({ geo: B(0.28, 0.06, 1.2), color: 0xf2efe6, x: HW - 0.78, y: FL + 0.72, z: zc + 0.4 });
    inner.push({ geo: B(0.34, 0.08, 0.6), color: V.seat, x: HW - 1.14, y: FL + 0.46, z: zc + 0.4 });
    inner.push({ geo: B(0.3, 0.4, 0.5), color: 0x14110f, x: HW - 1.14, y: FL + 0.2, z: zc + 0.4 });
    const n = Math.max(2, Math.floor((zc - 1.8 - za) / 1.6)), p = (zc - 1.8 - za) / n;
    for (let i = 0; i < n; i++) {
      const z = za + (i + 0.5) * p;
      for (const s of [-1, 1]) {
        armchair(inner, seats, s * (HW - 0.42), z - 0.42, 0, V.seat, V.wood);
        armchair(inner, seats, s * (HW - 0.42), z + 0.42, Math.PI, V.seat2 ?? V.seat, V.wood);
        inner.push({ geo: C(0.2, 0.03, 12), color: V.wood, x: s * (HW - 0.22), y: FL + 0.62, z });
        inner.push({ geo: C(0.03, 0.6, 6), color: BRASS, x: s * (HW - 0.22), y: FL + 0.3, z });
        tableLamp(inner, s * (HW - 0.22), FL + 0.635, z, V.shade ?? LAMP);
      }
    }
  },
  parlour(inner, seats, za, zb2, V) {
    // an armchair at every window on each side, a table and lamp between each facing pair
    const a = za + 0.9, b = zb2 - 0.9;
    partition(inner, za + 0.62, V); partition(inner, zb2 - 0.62, V);
    const n = Math.max(3, Math.round((b - a) / 1.62)), p = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const z = a + (i + 0.5) * p;
      for (const s of [-1, 1]) {
        armchair(inner, seats, s * (HW - 0.5), z - 0.45, 0, V.seat, V.wood);
        armchair(inner, seats, s * (HW - 0.5), z + 0.45, Math.PI, V.seat, V.wood);
        inner.push({ geo: B(0.42, 0.03, 0.5), color: V.wood, x: s * (HW - 0.26), y: FL + 0.7, z });
        inner.push({ geo: B(0.4, 0.012, 0.3), color: WHITE, x: s * (HW - 0.26), y: FL + 0.72, z });
        tableLamp(inner, s * (HW - 0.14), FL + 0.72, z, V.shade ?? LAMP);
      }
    }
  },
  kitchen(inner, seats, za, zb2, V) {
    // half kitchen (range, sink, shelves behind a partition), half parlour
    const zk = za + (zb2 - za) * 0.38;
    partition(inner, zk, V);
    inner.push({ geo: B(0.7, 0.95, zk - za - 0.3), color: 0xb9bec6, x: HW - 0.42, y: FL + 0.47, z: (za + zk) / 2 });
    inner.push({ geo: B(0.6, 0.5, 0.9), color: 0x1a1b1e, x: HW - 0.42, y: FL + 1.2, z: (za + zk) / 2 });
    inner.push({ geo: B(0.3, 1.8, zk - za - 0.5), color: V.wood, x: -(HW - 0.2), y: FL + 0.9, z: (za + zk) / 2 });
    FIT.parlour(inner, seats, zk - 0.6, zb2, V);
  },
  baggage(inner, seats, za, zb2, V) {
    // trunks, cases and mail sacks; the guard's desk and stool
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 14; i++) {
      const w = 0.5 + rnd() * 0.5, h = 0.3 + rnd() * 0.4, d = 0.6 + rnd() * 0.5, s = i % 2 ? 1 : -1;
      const z = za + 0.8 + (i >> 1) * ((zb2 - za - 3.2) / 7) + rnd() * 0.2;
      inner.push({ geo: B(w, h, d), color: [0x6e4a30, 0x3a2a20, 0x7a2630, 0x2f4f85, 0x8a6a3a][i % 5], x: s * (HW - 0.2 - w / 2), y: FL + h / 2, z });
      inner.push({ geo: B(w + 0.02, 0.03, 0.06), color: BRASS, x: s * (HW - 0.2 - w / 2), y: FL + h * 0.7, z });
      if (i % 3 === 0) inner.push({ geo: B(w * 0.8, h * 0.7, d * 0.8), color: [0x8a6a3a, 0x3a2a20][i % 2], x: s * (HW - 0.2 - w / 2), y: FL + h + h * 0.35, z });
    }
    inner.push({ geo: B(0.6, 0.05, 0.9), color: V.wood, x: HW - 0.36, y: FL + 0.78, z: zb2 - 0.9 });
    inner.push({ geo: B(0.36, 0.5, 0.36), color: V.wood, x: HW - 0.9, y: FL + 0.25, z: zb2 - 0.9 });
    tableLamp(inner, HW - 0.2, FL + 0.8, zb2 - 0.6);
    seats.push({ x: HW - 0.9, z: zb2 - 0.9 });
  },
  observation(inner, seats, za, zb2, V, zRound) {
    // lounge chairs turned to the windows, a writing desk, and a ring of seats in the round end
    const a = zRound != null ? zRound + 0.2 : za;
    const n = Math.max(3, Math.floor((zb2 - a) / 1.3)), p = (zb2 - a) / n;
    for (let i = 0; i < n; i++) {
      const z = a + (i + 0.5) * p;
      for (const s of [-1, 1]) {
        armchair(inner, seats, s * (HW - 0.55), z, -s * 1.1, i % 2 ? V.seat : (V.seat2 ?? V.seat), V.wood);
        if (i % 2 === 0) { inner.push({ geo: C(0.17, 0.03, 10), color: V.wood, x: s * (HW - 0.2), y: FL + 0.6, z: z + p / 2 }); tableLamp(inner, s * (HW - 0.2), FL + 0.615, z + p / 2, V.shade ?? LAMP); }
      }
    }
    if (zRound != null) for (let i = 0; i < 5; i++) {
      const an = (i - 2) * 0.6, x = Math.sin(an) * 0.78, z = zRound - 0.1 - Math.cos(an) * 0.62;
      armchair(inner, seats, x, z, an + Math.PI, V.seat2 ?? V.seat, V.wood);
    }
  },
  panorama(inner, seats, za, zb2, V) {
    // pairs of seats facing across a table on one side, single seats on the other, all under the glass
    const n = Math.max(3, Math.floor((zb2 - za) / 1.9)), p = (zb2 - za) / n;
    for (let i = 0; i < n; i++) {
      const z = za + (i + 0.5) * p;
      for (const [x, w] of [[HW - 0.56, 0.92], [-(HW - 0.36), 0.52]]) {
        inner.push({ geo: B(w * 0.8, 0.04, 0.6), color: V.wood, x, y: FL + 0.72, z });
        inner.push({ geo: B(0.08, 0.7, 0.08), color: 0x8f959c, x, y: FL + 0.35, z });
        for (const e of [-1, 1]) {
          inner.push({ geo: B(w, 0.14, 0.46), color: V.seat, x, y: FL + 0.42, z: z + e * 0.62 });
          inner.push({ geo: B(w, 0.7, 0.1), color: mix(V.seat, 0x000000, 0.15), x, y: FL + 0.8, z: z + e * 0.84, rx: e * 0.1 });
          inner.push({ geo: B(w * 0.8, 0.14, 0.1), color: WHITE, x, y: FL + 1.12, z: z + e * 0.8 });
          inner.push({ geo: B(w - 0.1, 0.3, 0.4), color: 0x3a3f47, x, y: FL + 0.2, z: z + e * 0.62 });
          seats.push({ x, z: z + e * 0.62 });
        }
      }
    }
  },
};

export function buildGrandCar(o) {
  const group = new THREE.Group();
  const wheels = [], parts = [], inner = [], fur = [], seats = [];
  const L = o.length || 15, zb = L / 2 - 0.12;
  const V = { wood: 0x6e4a30, seat: 0x7a2630, curtain: 0x7a2630, roof: 0x4a4d52, ...(o.livery || {}) };
  const kind = o.kind || 'parlour', glassRoof = o.roof === 'glass', arc = o.roof === 'arc';
  const round = o.tail === 'round', zRound = round ? -zb + HW : null;
  const eave = glassRoof ? 3.02 : Y1;
  const doorZ = o.doors === false || kind === 'baggage' ? [] : round ? [1] : (o.doors || [-1, 1]);
  const za = -zb + (doorZ.includes(-1) ? 1.05 : 0.3), zb2 = zb - (doorZ.includes(1) ? 1.05 : 0.3);
  const wins = windowPlan(kind, round ? zRound + 0.2 : za, zb2, eave - 0.06);
  const inside = new THREE.Vector3(0, 2.2, 0);
  addPaintedSides(group, sideSpec({ ...o, kind, livery: V, length: L }, zb, wins, doorZ, zRound), HW, 0.07);

  // --- roof ---
  const zr0 = round ? zRound : -zb - 0.05, zr1 = zb + 0.05;
  const flat = arc ? 0.35 : 0.55, top = arc ? TOP - 0.1 : TOP;
  const shoulder = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI / 2; return [flat + (HW + 0.02 - flat) * Math.cos(a), eave + (top - eave) * Math.sin(a)]; });
  const full = [...shoulder, ...shoulder.slice().reverse().map(([x, y]) => [-x, y])];
  if (glassRoof) {
    // glass from the top of the side up to a solid strip along the middle, with ribs between the panes
    const gl = [];
    for (const s of [-1, 1]) {
      const curve = shoulder.filter(([x]) => x >= 0.62).map(([x, y]) => [s * x, y]);
      curve.push([s * 0.62, top - 0.02]);
      gl.push({ geo: sweepGeo(curve, za, zb2, inside), color: 0xffffff });
      for (const [c, w] of wins) for (const k of [-1, 1]) parts.push({ geo: sweepGeo(curve.map(([x, y]) => [x * 1.006, y + 0.006]), c + k * (w / 2 + 0.07) - 0.07, c + k * (w / 2 + 0.07) + 0.07, inside), color: V.roof });
      parts.push({ geo: sweepGeo(shoulder.map(([x, y]) => [s * x, y]), -zb - 0.05, za, inside), color: V.roof });
      parts.push({ geo: sweepGeo(shoulder.map(([x, y]) => [s * x, y]), zb2, zb + 0.05, inside), color: V.roof });
    }
    group.add(new THREE.Mesh(mergeParts(gl), COACH_GLASS));
    parts.push({ geo: sweepGeo([[0.64, top - 0.03], [0.4, top], [-0.4, top], [-0.64, top - 0.03]], -zb - 0.05, zb + 0.05, inside), color: V.roof });
    for (const z of [-L * 0.25, L * 0.25]) { parts.push({ geo: B(1.1, 0.14, 2.2), color: 0xaab0b7, y: top + 0.05, z }); parts.push({ geo: B(0.9, 0.03, 1.8), color: 0x555a61, y: top + 0.13, z }); }
  } else {
    parts.push({ geo: sweepGeo(full, zr0, zr1, inside), color: V.roof });
    if (!arc) {
      // rain strips, a row of ventilators each side, and the lamp vents down the middle
      for (const s of [-1, 1]) parts.push({ geo: B(0.03, 0.03, zr1 - zr0 - 0.6), color: mix(V.roof, 0x000000, 0.25), x: s * (HW - 0.2), y: eave + 0.33, z: (zr0 + zr1) / 2 });
      const zs = []; for (let z = zr0 + 1.2; z < zr1 - 0.8; z += 1.55) zs.push(z);
      for (const s of [-1, 1]) roofVentParts(parts, { y: top - 0.13, zs, x: s * 0.72, color: mix(V.roof, 0x000000, 0.3) });
      if (kind === 'diner' || kind === 'kitchen') {
        const zk = kind === 'diner' ? zb2 - 0.8 : za + 0.9;
        parts.push({ geo: C(0.09, 0.3, 10), color: IRON2, x: 0.3, y: top + 0.12, z: zk }); parts.push({ geo: CT(0.14, 0.09, 0.06, 10), color: IRON2, x: 0.3, y: top + 0.29, z: zk });   // range chimney
        parts.push({ geo: B(0.5, 0.1, 0.7), color: IRON2, x: -0.25, y: top + 0.03, z: zk });
      }
    } else for (let z = zr0 + 2; z < zr1 - 1; z += 3.2) roofVentParts(parts, { y: top - 0.02, zs: [z], kind: 'box', color: mix(V.roof, 0x000000, 0.2) });
  }

  // --- floor, ceiling, frame ---
  const under = V.under ?? IRON;
  parts.push({ geo: B(HW * 2 - 0.08, 0.22, zb * 2 - (round ? HW : 0)), color: under, y: Y0 - 0.09, z: round ? HW / 2 : 0 });
  inner.push({ geo: B(HW * 2 - 0.16, 0.05, zb * 2 - 0.1 - (round ? HW : 0)), color: V.carpet ?? 0x5a2630, y: FL - 0.02, z: round ? HW / 2 : 0 });
  if (!glassRoof) {
    inner.push({ geo: B(HW * 2 - 0.5, 0.04, zb * 2 - 0.1 - (round ? HW : 0)), color: 0xe9e2d0, y: CEIL + 0.02, z: round ? HW / 2 : 0 });
    for (const s of [-1, 1]) inner.push({ geo: B(0.3, 0.04, zb * 2 - 0.1 - (round ? HW : 0)), color: 0xe9e2d0, x: s * (HW - 0.2), y: CEIL - 0.06, z: round ? HW / 2 : 0, rz: s * 0.5 });
    for (let z = (round ? zRound : -zb) + 1.2; z < zb - 0.8; z += 2.1) {                                // ceiling lamps
      inner.push({ geo: C(0.12, 0.05, 10), color: LAMP, y: CEIL - 0.02, z });
      inner.push({ geo: C(0.14, 0.02, 10), color: BRASS, y: CEIL + 0.005, z });
    }
  } else inner.push({ geo: B(1.2, 0.04, zb * 2 - 0.2), color: 0xe9e2d0, y: top - 0.08 });
  // window reveals: a sill and head between the outer skin and the lining, and curtains tied back each side
  for (const [c, w, a, b] of wins) {
    if (round && c - w / 2 < zRound + 0.1) continue;
    for (const s of [-1, 1]) {
      inner.push({ geo: B(0.1, 0.03, w + 0.06), color: V.wood, x: s * (HW - 0.045), y: a - 0.01, z: c });
      if (!glassRoof) {
        inner.push({ geo: B(0.1, 0.03, w + 0.06), color: V.wood, x: s * (HW - 0.045), y: Math.min(b, eave - 0.03) + 0.01, z: c });
        if (w > 0.45 && kind !== 'baggage') for (const k of [-1, 1]) inner.push({ geo: B(0.04, b - a + 0.06, 0.11), color: V.curtain, x: s * (HW - 0.1), y: (a + b) / 2, z: c + k * (w / 2 - 0.03) });
      }
    }
  }
  // glass in the window band
  {
    const gz0 = round ? zRound : -zb + 0.1, gz1 = zb - 0.1, gy0 = glassRoof ? 1.96 : 2.06, gy1 = glassRoof ? eave : 2.92;
    group.add(new THREE.Mesh(mergeParts([1, -1].map((s) => ({ geo: B(0.02, gy1 - gy0, gz1 - gz0), color: 0xffffff, x: s * (HW - 0.035), y: (gy0 + gy1) / 2, z: (gz0 + gz1) / 2 }))), COACH_GLASS));
  }

  // --- ends ---
  const reach = 0.61;
  for (const e of round ? [1] : [-1, 1]) {
    const sh = new THREE.Shape();
    [[-HW, Y0], [HW, Y0], ...full].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    const door = new THREE.Path();
    door.moveTo(-0.4, FL); door.lineTo(-0.4, FL + 1.86); door.lineTo(0.4, FL + 1.86); door.lineTo(0.4, FL); door.closePath();
    sh.holes.push(door);
    const cap = new THREE.ShapeGeometry(sh);
    if (e < 0) cap.rotateY(Math.PI);
    parts.push({ geo: cap, color: V.end ?? mix(V.lower, 0x000000, 0.15), z: e * zb });
    const back = cap.clone(); back.rotateY(Math.PI);
    inner.push({ geo: back, color: V.wood, z: e * (zb - 0.03) });
    diaphragmParts(parts, e * zb, e, { floor: FL, w: 0.9, h: 1.86, reach });
    for (const s of [-1, 1]) {
      parts.push({ geo: B(0.05, 0.5, 0.04), color: GLASS, x: s * 0.86, y: 2.5, z: e * (zb + 0.012) });                       // end windows
      markerLampParts(parts, s * (HW - 0.22), 2.95, e * (zb + 0.09), e, 0xb3261e, IRON);                                      // tail lamp irons
      grabParts(parts, s * (HW + 0.02), 2.0, e * (zb - 0.03), 1.3, BRASS);
    }
    if (o.euro) { bufferParts(parts, e * zb, e, { reach: 0.6 }); screwCouplingParts(parts, e * zb, e, { y: 0.98 }); }
    else couplerParts(parts, e * (L / 2 - 0.02), e, { y: 0.9 });
  }
  for (const e of doorZ) for (const s of [-1, 1]) {
    const c = e * (zb - 0.55);
    for (const k of [-0.42, 0.42]) grabParts(parts, s * (HW + 0.045), 2.0, c + k, 1.5, BRASS);
    stepParts(parts, s, HW - 0.16, Y0, c, 2);
  }
  let tailTop = top;
  if (round) {
    // the round end: a half drum of panels with tall windows right round it, under a half dome
    const zc = zRound, R = HW, N = 14;
    for (let i = 0; i < N; i++) {
      const a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N, am = (a0 + a1) / 2, w = 2 * R * Math.sin(Math.PI / N / 2) + 0.01;
      const x = Math.cos(am) * R * Math.cos(Math.PI / N / 2), z = zc - Math.sin(am) * R * Math.cos(Math.PI / N / 2), ry = am + Math.PI / 2;
      const post = i === 0 || i === N - 1 || i % 3 === 0;
      const bands = [[V.lower, Y0, 1.98], [post ? (V.upper ?? V.lower) : GLASS, 1.98 + (post ? 0 : 0.1), 2.92], [V.upper ?? V.lower, 2.92, 2.98], [V.letterboard ?? V.lower, 2.98, eave]];
      if (!post) bands.push([V.upper ?? V.lower, 1.98, 2.08]);
      for (const [c0, y0, y1] of V.stripe || []) bands.push([c0, y0, y1, 0.012]);
      for (const [c0, y0, y1, lift] of bands) parts.push({ geo: B(w, y1 - y0, 0.04 + (lift || 0) * 2), color: c0, x, y: (y0 + y1) / 2, z, ry });
      inner.push({ geo: B(w, 1.98 - FL, 0.03), color: V.wood, x: x * 0.97, y: (1.98 + FL) / 2, z: zc + (z - zc) * 0.97, ry });
    }
    const prof = shoulder.map(([x, y]) => new THREE.Vector2(x, y));
    prof.push(new THREE.Vector2(0.001, top));
    const dome = new THREE.LatheGeometry(prof, 18, Math.PI / 2, Math.PI);
    parts.push({ geo: dome, color: V.roof, z: zc });
    parts.push({ geo: C(R - 0.02, 0.2, 28), color: under, y: Y0 - 0.08, z: zc });
    inner.push({ geo: C(R - 0.1, 0.05, 24), color: V.carpet ?? 0x5a2630, y: FL - 0.02, z: zc });
    inner.push({ geo: C(R - 0.3, 0.04, 24), color: 0xe9e2d0, y: CEIL + 0.02, z: zc });
    // the lit sign on the tail, red markers either side, a grab rail
    parts.push({ geo: C(0.36, 0.07, 24), color: IRON2, y: 1.58, z: -zb - 0.03, rx: Math.PI / 2 });
    parts.push({ geo: C(0.31, 0.08, 24), color: LAMP, y: 1.58, z: -zb - 0.04, rx: Math.PI / 2 });
    parts.push({ geo: B(0.5, 0.09, 0.03), color: V.sign ?? 0x7a1f1a, y: 1.58, z: -zb - 0.085 });
    for (const s of [-1, 1]) markerLampParts(parts, s * 0.95, 2.98, -zb + 0.32, -1, 0xb3261e, IRON);
    couplerParts(parts, -(L / 2 - 0.02), -1, { y: 0.9 });
    tailTop = top;
  }

  // --- under the floor ---
  const tz = (o.bogieSpacing || L - 4.6) / 2;
  if (V.skirt != null) {
    for (const s of [-1, 1]) parts.push({ geo: B(0.05, 0.5, tz * 2 - 2.6), color: V.skirt, x: s * (HW - 0.03), y: 0.76 });
    underbodyParts(parts, { y: 0.58, z0: -tz + 1.7, z1: tz - 1.7, w: 2.2 });
  } else {
    underbodyParts(parts, { y: 0.6, z0: -tz + 1.6, z1: tz - 1.6, w: 2.3 });
    if (!glassRoof) for (const s of [-1, 1]) {
      // truss rods on queen posts, and the dynamo slung by one truck
      const h = 0.4, half = tz - 1.3, run = half - 1.1, an = Math.atan2(h, run), l = Math.hypot(h, run);
      parts.push({ geo: B(0.04, 0.04, 2.2), color: IRON, x: s * 1.05, y: Y0 - 0.2 - h });
      for (const e of [-1, 1]) {
        parts.push({ geo: B(0.04, 0.04, l), color: IRON, x: s * 1.05, y: Y0 - 0.2 - h / 2, z: e * (1.1 + run / 2), rx: -e * an });
        parts.push({ geo: B(0.07, h, 0.07), color: IRON2, x: s * 1.05, y: Y0 - 0.2 - h / 2, z: e * 1.1 });
      }
    }
    parts.push({ geo: C(0.17, 0.4, 12), color: IRON2, x: 0.5, y: 0.66, z: tz - 1.75, rz: Math.PI / 2 });
  }

  // --- inside ---
  (FIT[kind] || FIT.parlour)(fur, seats, round ? zRound : za, zb2, { shade: LAMP, ...V }, zRound);

  const body = new THREE.Mesh(mergeParts(parts), TRAIN_MAT);
  body.castShadow = true;
  group.add(body, new THREE.Mesh(mergeParts(inner), INTERIOR_MAT));
  // the furniture is its own mesh, drawn only when the camera is near enough to see it through the windows
  const furniture = new THREE.Mesh(mergeParts(fur), INTERIOR_MAT);
  furniture.name = 'furniture';
  group.add(furniture);
  body.onBeforeRender = (r, sc, cam) => {
    const m = body.matrixWorld.elements, c = cam.position;
    furniture.visible = (m[12] - c.x) ** 2 + (m[13] - c.y) ** 2 + (m[14] - c.z) ** 2 < FUR_NEAR * FUR_NEAR;
  };
  const bog = glassRoof ? {} : { style: 'heritage', wheelbase: 2.1, leaf: !!o.euro };
  addRealBogie(group, wheels, tz, 0.42, bog);
  addRealBogie(group, wheels, -tz, 0.42, bog);
  const seat0 = seats[0] || { x: 0, z: 0 };
  return {
    group, wheels, length: L, bogieSpacing: tz * 2, topY: tailTop,
    seat: { x: seat0.x, y: FL + 0.45, z: seat0.z },
    interior: { floorY: FL, halfW: 0.3, zMin: (round ? zRound - 0.4 : -zb + 0.3), zMax: zb - 0.3, seats, gangway: true, eye: 1.5, ceilY: CEIL },
  };
}
