// gfx/trolley.js — an airline galley trolley (a full-size "ATLAS" cart, the kind the crew push down the aisle):
// 0.30 m wide, 0.81 m long, 1.03 m tall, brushed aluminium with the airline's colour on the end panels, four castors
// with a brake pedal, a recessed handle at each end, and the top laid out for a snack round: a basket of snacks,
// juice and water bottles, a stack of cups and a tray of cookies.
//
//   buildGalleyCart({ color, accent, mat }) -> THREE.Mesh   origin on the floor at the middle, long side along z
//
// Used by inflight.js (the snack-and-show round on long flights). One merged mesh, about 3,000 triangles.
import * as THREE from 'three';
import { mergeParts, PART_MAT } from '../util.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
export const CART = { w: 0.302, d: 0.81, h: 1.03 };

export function buildGalleyCart({ color = 0x1f4d7a, accent = 0xd9b13b, mat = PART_MAT } = {}) {
  const { w, d, h } = CART, alu = 0xb9bec4, dk = 0x5d636b, P = [];
  const p = (geo, c, x, y, z, o = {}) => P.push({ geo, color: c, x, y, z, ...o });
  const y0 = 0.1;                                                  // the box sits on its castors
  const bh = h - y0;
  p(B(w, bh, d - 0.04), alu, 0, y0 + bh / 2, 0);                   // the body
  for (const s of [-1, 1]) {
    p(B(w + 0.004, bh - 0.04, 0.02), color, 0, y0 + bh / 2, s * (d / 2 - 0.01));                    // the end panels, in the airline's colour
    p(B(w * 0.7, 0.035, 0.03), dk, 0, h - 0.09, s * (d / 2 + 0.005));                                // the handle recess
    p(B(w * 0.62, 0.014, 0.012), 0xe8eaec, 0, h - 0.09, s * (d / 2 + 0.024));                        // the handle bar
    p(B(0.05, 0.08, 0.012), 0x2a2d31, w * 0.3, y0 + bh * 0.55, s * (d / 2 + 0.008));                  // the latch
    p(B(w * 0.85, 0.022, 0.01), accent, 0, y0 + bh * 0.82, s * (d / 2 + 0.006));                      // the stripe
    p(B(w * 0.6, 0.05, 0.04), 0xd02020, 0, 0.055, s * (d / 2 - 0.05));                              // the brake pedal (red)
    for (const sx of [-1, 1]) {                                                                        // castors: fork and wheel
      p(B(0.03, 0.05, 0.04), dk, sx * (w / 2 - 0.04), 0.085, s * (d / 2 - 0.08));
      p(CY(0.04, 0.04, 0.022, 16), 0x1b1d20, sx * (w / 2 - 0.04), 0.04, s * (d / 2 - 0.08), { rz: HALF });
    }
  }
  for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) p(B(0.004, 0.006, d - 0.1), 0x9da3aa, sx * (w / 2 + 0.002), y0 + 0.12 + k * 0.13, 0);   // the ribs down the sides
  p(B(w + 0.02, 0.02, d + 0.01), 0xd9dce0, 0, h - 0.01, 0);       // the top tray rim
  // on top: a wicker basket of snacks, bottles, a stack of cups, cookies
  p(B(0.24, 0.07, 0.26), 0xa8783e, 0, h + 0.035, -0.2);
  const snack = [0xe8463a, 0x2f9e44, 0xf2c12e, 0x1f6fd1, 0xff8c1a];
  for (let i = 0; i < 6; i++) p(B(0.07, 0.1, 0.02), snack[i % 5], -0.07 + (i % 3) * 0.07, h + 0.09, -0.27 + Math.floor(i / 3) * 0.1, { rx: -0.25 });
  const bottle = (x, z, c, cap) => { p(CY(0.035, 0.035, 0.2, 16), c, x, h + 0.1, z); p(CY(0.014, 0.034, 0.05, 16), c, x, h + 0.225, z); p(CY(0.016, 0.016, 0.02, 12), cap, x, h + 0.26, z); p(CY(0.0355, 0.0355, 0.07, 16), 0xffffff, x, h + 0.1, z); };
  bottle(-0.08, 0.06, 0xf59e0b, 0x1f6fd1);                         // orange juice
  bottle(0.0, 0.06, 0xd8e6c0, 0x2f9e44);                           // apple juice
  bottle(0.08, 0.06, 0xbfe3ff, 0x1f6fd1);                          // water
  p(CY(0.04, 0.032, 0.18, 16), 0xf4f4f4, -0.06, h + 0.09, 0.27);   // a stack of paper cups
  p(B(0.12, 0.015, 0.14), 0xe8eaec, 0.06, h + 0.008, 0.25);        // a tray of cookies
  for (let i = 0; i < 4; i++) p(CY(0.025, 0.025, 0.012, 16), 0xb07a3a, 0.035 + (i % 2) * 0.05, h + 0.022, 0.22 + Math.floor(i / 2) * 0.06);
  const m = new THREE.Mesh(mergeParts(P), mat);
  m.castShadow = true;
  return m;
}
