// gfx/cargoship.js — a coastal cargo ship (a feeder of about 62 m) for the Galveston cargo dock.
//
//   buildCargoShip({ hull, accent, name, kind: 'container' | 'bulk', seed, length, beam })
//     -> { group, length, beam, deckY, bridgeY, hold: [z0, z1] }
//
// Local frame: y = 0 is the waterline, the bow points +z, +x is starboard. The hull is one smooth shell (a fine raked
// bow that flares out to the deck, a parallel middle body, a rounded stern with a flat transom), painted in bands: red
// boot topping at the water, the owner's colour above, a white sheer line. Aft stands the accommodation block with the
// bridge across its top, the funnel in the owner's colour, a free-fall lifeboat on its ramp over the stern. Forward of it
// the cargo: container stacks ('container') or hatch covers with two deck cranes ('bulk'). The name is on both bows and
// across the stern.
import * as THREE from 'three';
import { mergeParts, PART_MAT, mulberry32 } from '../util.js';
import { sign } from '../terminal.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HULL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.15, side: THREE.DoubleSide });
const css = (n) => '#' + n.toString(16).padStart(6, '0');
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const BOXES = [0x2d6dbb, 0xc0392b, 0x27845e, 0xd9d9d6, 0xb8742d, 0x53428a, 0xf2c12e, 0x1f7a8c, 0x8c2f24];

export function buildCargoShip(o = {}) {
  const L = o.length || 62, beam = o.beam || 12.4, hb = beam / 2, D = 8.4, KEEL = -1.6, RAKE = 3.2, kind = o.kind || 'container';
  const HULL = o.hull ?? 0x1f4e79, ACC = o.accent ?? 0xf2f2ee, rnd = mulberry32((o.seed || 1) * 7919 + 13);
  const group = new THREE.Group();
  // ---- the shell ----
  // plan-form: 1 through the middle body, a fine bow, a rounded stern that ends in a transom 0.78 of the beam wide
  const plan = (t) => (t > 0.5 ? Math.pow(Math.max(0, 1 - Math.pow((t - 0.5) / 0.5, 1.9)), 0.62) : t < -0.72 ? 0.78 + 0.22 * Math.sqrt(Math.max(0, 1 - Math.pow((-t - 0.72) / 0.28, 2))) : 1);
  const at = (u, y) => {
    const t = -1 + 2 * u, y01 = (y - KEEL) / (D - KEEL), bow = smooth(0.25, 1, t), stern = smooth(0.6, 1, -t);
    const zEnd = L / 2 + RAKE * (y01 - 0.5), z = t < 0 ? t * L / 2 : t * zEnd;
    // the sides fall in toward the keel at the ends (the bow's flare, the stern's tuck) and a little amidships (the bilge)
    const tuck = 1 - (1 - y01) * (0.5 * bow + 0.42 * stern) - 0.16 * Math.pow(1 - y01, 3);
    return [hb * plan(t) * Math.max(0, tuck), y, z];
  };
  const NU = 56, rows = [[KEEL, 0.75, 0x8c2a22], [0.75, D - 0.5, HULL], [D - 0.5, D, 0xf1f1ee]];
  // the forecastle and the poop stand one deck above the main deck
  const FC0 = 0.84, FCH = 2.2, PP1 = 0.26;
  const pos = [], col = [], c = new THREE.Color();
  const quad = (a, b, d2, e, color) => { c.set(color); for (const p of [a, b, d2, a, d2, e]) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); } };
  for (const s of [1, -1]) {
    const P = (u, y) => { const p = at(u, y); return [s * p[0], p[1], p[2]]; };
    for (const [y0, y1, color] of rows) { const steps = y1 - y0 > 3 ? 4 : 1; for (let k = 0; k < steps; k++) { const a0 = y0 + (y1 - y0) * k / steps, a1 = y0 + (y1 - y0) * (k + 1) / steps; for (let i = 0; i < NU; i++) quad(P(i / NU, a0), P((i + 1) / NU, a0), P((i + 1) / NU, a1), P(i / NU, a1), color); } }
    // bulwarks of the forecastle and the poop: straight up from the sheer
    for (let i = 0; i < NU; i++) { const u0 = i / NU, u1 = (i + 1) / NU; if (u0 >= FC0 || u1 <= PP1) { const a = P(u0, D), b = P(u1, D); quad(a, b, [b[0], D + FCH, b[2]], [a[0], D + FCH, a[2]], HULL); } }
  }
  // transom, the decks (main, forecastle, poop), the bottom
  { const a = at(0, KEEL), b = at(0, D); quad([-a[0], KEEL, a[2]], [a[0], KEEL, a[2]], [b[0], D + FCH, b[2]], [-b[0], D + FCH, b[2]], HULL); }
  for (let i = 0; i < NU; i++) {
    const u0 = i / NU, u1 = (i + 1) / NU, a = at(u0, D), b = at(u1, D), up = u0 >= FC0 || u1 <= PP1 ? FCH - 0.9 : 0;
    quad([-a[0], D + up, a[2]], [a[0], D + up, a[2]], [b[0], D + up, b[2]], [-b[0], D + up, b[2]], up ? 0x7d3b34 : 0x6e3a33);
    const k0 = at(u0, KEEL), k1 = at(u1, KEEL); quad([-k0[0], KEEL, k0[2]], [k0[0], KEEL, k0[2]], [k1[0], KEEL, k1[2]], [-k1[0], KEEL, k1[2]], 0x8c2a22);
  }
  // the steps in the deck at the break of the forecastle and of the poop
  for (const u of [FC0, PP1]) { const i = Math.round(u * NU) / NU, a = at(i, D); quad([-a[0], D, a[2]], [a[0], D, a[2]], [a[0], D + FCH - 0.9, a[2]], [-a[0], D + FCH - 0.9, a[2]], 0xe9e7e0); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); hg.computeVertexNormals();
  const hullMesh = new THREE.Mesh(hg, HULL_MAT); hullMesh.castShadow = true; group.add(hullMesh);

  // ---- everything on deck ----
  const P = [], add = (geo, color, x, y, z, r = {}) => P.push({ geo, color, x, y, z, ...r });
  const zPP = -L / 2 + PP1 * L, zFC = -L / 2 + FC0 * L, PD = D + FCH - 0.9;          // poop break, forecastle break, their deck level
  // the accommodation block on the poop: four decks, the bridge on top with wings, windows as dark bands
  const hz = zPP - 6.4, HW = hb * 0.8;
  for (let k = 0; k < 4; k++) { const w = HW * 2 - k * 0.5, d = 9.6 - k * 0.5; add(B(w, 2.6, d), 0xf3f2ee, 0, PD + 1.3 + k * 2.6, hz - k * 0.2); add(B(w + 0.04, 0.75, d - 2.2), 0x1c2733, 0, PD + 1.7 + k * 2.6, hz - k * 0.2 + 0.4); add(B(w + 0.3, 0.12, d + 0.3), 0xd7d5cf, 0, PD + 2.62 + k * 2.6, hz - k * 0.2); }
  const BY = PD + 10.4;
  add(B(HW * 2 - 1.6, 2.5, 5.2), 0xf3f2ee, 0, BY + 1.25, hz + 0.9); add(B(HW * 2 - 1.5, 1.0, 5.3), 0x16222e, 0, BY + 1.6, hz + 0.95);
  add(B(beam + 1.6, 0.16, 3.0), 0xd7d5cf, 0, BY + 0.05, hz + 1.6);                                           // bridge wings
  for (const s of [1, -1]) { add(B(0.06, 1.0, 3.0), 0xf3f2ee, s * (hb + 0.8), BY + 0.55, hz + 1.6); add(B(1.6, 1.0, 0.06), 0xf3f2ee, s * (hb + 0.02), BY + 0.55, hz + 3.1); }
  add(B(HW * 2 - 1.2, 0.2, 5.8), 0xd7d5cf, 0, BY + 2.6, hz + 0.9);
  // mast with the radar and the lights, the funnel in the owner's colours
  add(CY(0.14, 0.2, 5.2, 10), 0xf3f2ee, 0, BY + 5.3, hz + 1.6); add(B(2.6, 0.12, 0.12), 0xf3f2ee, 0, BY + 6.4, hz + 1.6); add(B(1.9, 0.14, 0.3), 0xf3f2ee, 0, BY + 7.2, hz + 1.6); add(CY(0.3, 0.3, 0.35, 12), 0xf3f2ee, 0, BY + 3.0, hz + 2.6);
  add(CY(1.15, 1.35, 4.6, 20), HULL, 0, BY + 2.3, hz - 3.3, { rx: -0.1 }); add(CY(1.17, 1.24, 0.9, 20), ACC, 0, BY + 3.1, hz - 3.38, { rx: -0.1 }); add(CY(1.0, 1.16, 0.5, 20), 0x16181b, 0, BY + 4.75, hz - 3.55, { rx: -0.1 });
  // the free-fall lifeboat on its ramp over the stern, life rafts, the stern rail
  add(B(1.3, 0.2, 8.5), 0x8a8f96, 0, PD + 3.3, -L / 2 + 3.6, { rx: 0.42 }); add(CY(1.05, 1.05, 6.2, 16), 0xf26a1b, 0, PD + 4.3, -L / 2 + 3.5, { rx: Math.PI / 2 + 0.42 });
  for (const s of [1, -1]) for (let k = 0; k < 2; k++) add(CY(0.36, 0.36, 1.2, 12), 0xf5f5f2, s * (HW + 0.3), PD + 0.75, hz - 2 + k * 1.6, { rx: Math.PI / 2 });
  // rails along the main deck's edge, the forecastle's gear: windlass, bollards, the foremast
  const rail = (u0, u1, y) => { for (let i = Math.round(u0 * NU); i < Math.round(u1 * NU); i++) { const a = at(i / NU, D), b = at((i + 1) / NU, D), len = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = Math.atan2(b[0] - a[0], b[2] - a[2]); for (const s of [1, -1]) { add(B(0.05, 0.05, len + 0.02), 0xe9e9e6, s * ((a[0] + b[0]) / 2 - 0.12), y + 1.05, (a[2] + b[2]) / 2, { ry: s * ry }); if (i % 2 === 0) add(B(0.05, 1.05, 0.05), 0xe9e9e6, s * (a[0] - 0.12), y + 0.52, a[2]); } } };
  rail(PP1, FC0, D);
  add(B(2.6, 0.9, 1.4), 0x3a4048, 0, PD + 0.45, zFC + 3.4); for (const s of [1, -1]) { add(CY(0.5, 0.5, 0.7, 14), 0x2b3036, s * 1.0, PD + 0.75, zFC + 3.4, { rz: Math.PI / 2 }); add(CY(0.16, 0.2, 0.5, 10), 0x2b3036, s * 1.6, PD + 0.25, zFC + 6.2); add(CY(0.16, 0.2, 0.5, 10), 0x2b3036, s * 2.4, PD + 0.25, zFC + 1.2); }
  add(CY(0.12, 0.18, 5.5, 10), 0xf3f2ee, 0, PD + 2.75, zFC + 5.2); add(B(1.6, 0.1, 0.1), 0xf3f2ee, 0, PD + 4.6, zFC + 5.2);
  // the cargo between the poop and the forecastle
  const z0 = zPP + 1.6, z1 = zFC - 1.6, span = z1 - z0;
  if (kind === 'container') {
    // containers 6.06 x 2.44 x 2.59 m, four across, lashed on the hatch covers in bays
    add(B(beam - 2.2, 0.9, span), 0x5b3a34, 0, D + 0.45, (z0 + z1) / 2);
    const bays = Math.floor(span / 6.5), across = Math.floor((beam - 2.0) / 2.55), x00 = -(across - 1) * 2.55 / 2;
    for (let b = 0; b < bays; b++) for (let a = 0; a < across; a++) { const tiers = 2 + Math.floor(rnd() * 2.2) - (b === bays - 1 ? 1 : 0); for (let t = 0; t < tiers; t++) add(B(2.44, 2.55, 6.06), BOXES[Math.floor(rnd() * BOXES.length)], x00 + a * 2.55, D + 0.9 + 1.3 + t * 2.6, z0 + 3.3 + b * (span - 6.6) / Math.max(1, bays - 1)); }
  } else {
    // three holds under folding hatch covers, coamings, two deck cranes on pedestals between them
    const n = 3, hl = span / n - 3.2;
    for (let k = 0; k < n; k++) { const zc = z0 + (k + 0.5) * span / n; add(B(beam - 3.2, 1.3, hl), 0x6e3a33, 0, D + 0.65, zc); for (let j = 0; j < 4; j++) add(B(beam - 3.0, 0.3, hl / 4 - 0.12), j % 2 ? 0x8f9499 : 0x9da2a7, 0, D + 1.45, zc - hl / 2 + (j + 0.5) * hl / 4); }
    for (let k = 1; k < n; k++) { const zc = z0 + k * span / n; add(CY(0.9, 1.05, 5.0, 16), 0xf2c12e, 0, D + 2.5, zc); add(B(2.4, 2.2, 2.6), 0xf2c12e, 0, D + 6.1, zc); add(B(2.42, 0.8, 1.2), 0x1c2733, 0, D + 6.4, zc + 0.8);
      add(B(0.7, 0.7, 13), 0xf2c12e, 0, D + 9.6, zc + 6.0, { rx: -0.42 }); add(CY(0.03, 0.03, 4.4, 6), 0x2b2f34, 0, D + 9.9, zc + 11.9); add(B(0.5, 0.6, 0.5), 0x2b2f34, 0, D + 7.5, zc + 11.9); }
  }
  // anchors in their pockets
  for (const s of [1, -1]) { const a = at(0.93, D - 1.4); add(B(0.2, 1.3, 0.9), 0x23262b, s * (a[0] + 0.08), D - 1.6, a[2], { ry: s * -0.5 }); }
  const m = new THREE.Mesh(mergeParts(P), PART_MAT); m.castShadow = true; group.add(m);
  // the name: both bows, and across the stern with the home port
  if (o.name) {
    const nm = o.name.toUpperCase(), w = Math.min(9, 0.62 * nm.length), fg = '#ffffff', bg = css(HULL);
    // on the forecastle's upright bulwark, turned to lie along the bow's curve
    { const a = at(0.875, D), b = at(0.915, D), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz), nx = dz / len, nz = -dx / len, mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      for (const s of [1, -1]) sign(group, nm, bg, fg, Math.min(w, len * 1.9), 0.95, s * (mx + nx * 0.07), D + FCH * 0.52, mz + nz * 0.07, Math.atan2(s * nx, nz), { px: 1024 }); }
    const t = at(0, D - 0.6); sign(group, nm, bg, fg, Math.min(7, w), 0.8, 0, D + 0.3, t[2] - 0.05, Math.PI, { px: 1024 }); sign(group, 'GALVESTON', bg, fg, 3.2, 0.5, 0, D - 0.6, t[2] - 0.05, Math.PI, { px: 512 });
  }
  return { group, length: L, beam, deckY: D, bridgeY: BY, hold: [z0, z1] };
}
