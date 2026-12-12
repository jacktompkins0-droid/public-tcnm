// bigboxgoods.js — what the two big city stores sell (bigbox.js builds the stores): WALMART SUPERCENTER in Houston and
// TARGET in Austin (asked for by the owner, 5 Dec 2026: "a Big Mart with stuff in Houston and a Red Store in Austin" with
// "lots of stuff they actually have", and ship and GT3 die-casts you can also order online).
//
// Everything is registered with shop.js (extendShop), so it goes in the cart, through the checkout and Phone Pay, into
// the backpack, onto the display shelves at home (displayroom.js) and, for the shirts and caps, onto you.
//
// New looks (about real size; +z is the front, the base on y = 0):
//   pack      a box, bag or blister card with its own printed front (brand, name) from one shared label atlas, so a
//             whole store's packets draw with one material: cereal, Brick Blocks sets, games, electronics, snacks
//   ship      a die-cast ship on a wooden stand: cruise ships, ocean liners, container ships, a tanker, an aircraft
//             carrier, battleships, a tug, a ferry, a Coast Guard cutter (o.kind), o.len metres long
//   gt3       a GT3 race car die-cast: shopmore.js's road car model (roadmodel) with the GT3 rear wing and splitter
//   ball, tumbler, jug, bike, scooter, squish (a Squishmallow), tv
//
// The ship and GT3 die-casts are also sold online (ONLINE_DIECASTS): the phone's Orders app, delivered to the Four
// Seasons mail room (fourseasons.js addOnlineItems).
import * as THREE from 'three';
import { extendShop, shopMesh, makeOf } from './shop.js';
import { lowBall } from './gfx/animals.js';
import { mulberry32 } from './util.js';
import { buildMonsterTruck } from './gfx/funcars.js';

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const CY = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
const HALF = Math.PI / 2;
const BLK = 0x17181b, WHT = 0xf4f4f4;
const hex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
const lum = (c) => ((c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11) / 255;

// ------------------------------------------------------------------ the label atlas: every packet's printed front
// 16 x 32 cells of 256 x 128 px on one 4096 x 4096 canvas, drawn once when this file loads.
const CW = 256, CH = 128, NX = 16, NY = 32;
const atlasCanvas = document.createElement('canvas'); atlasCanvas.width = CW * NX; atlasCanvas.height = CH * NY;
const atlasTex = new THREE.CanvasTexture(atlasCanvas); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4;
export const LABEL_MAT = new THREE.MeshLambertMaterial({ map: atlasTex });
const cells = [];                                                // [{ brand, label, c, a }] in cell order
function cellFor(brand, label, c, a) {
  const key = brand + '|' + label + '|' + c + '|' + a;
  let i = cells.findIndex((x) => x.key === key);
  if (i < 0) { i = cells.length; cells.push({ key, brand, label, c, a }); if (i >= NX * NY) throw new Error('bigboxgoods: the label atlas is full'); }
  return i;
}
function fitText(g, text, maxW, size, weight = 800) {
  g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`;
  while (g.measureText(text).width > maxW && size > 9) { size -= 2; g.font = `${weight} ${size}px "Segoe UI", Verdana, sans-serif`; }
  return size;
}
function drawAtlas() {
  const g = atlasCanvas.getContext('2d');
  cells.forEach((cl, i) => {
    const x = (i % NX) * CW, y = Math.floor(i / NX) * CH;
    g.save(); g.beginPath(); g.rect(x, y, CW, CH); g.clip();
    g.fillStyle = hex(cl.c); g.fillRect(x, y, CW, CH);
    g.fillStyle = hex(cl.a); g.fillRect(x, y, CW, 36);                                    // the brand band
    g.fillStyle = lum(cl.a) > 0.55 ? '#17181b' : '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, cl.brand.toUpperCase(), CW - 16, 26, 900); g.fillText(cl.brand.toUpperCase(), x + CW / 2, y + 19);
    g.fillStyle = lum(cl.c) > 0.6 ? '#17181b' : '#ffffff';
    const words = cl.label.split(' '); let l1 = cl.label, l2 = '';
    if (cl.label.length > 16 && words.length > 1) { let best = 1, bd = 1e9; for (let k = 1; k < words.length; k++) { const d = Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length); if (d < bd) { bd = d; best = k; } } l1 = words.slice(0, best).join(' '); l2 = words.slice(best).join(' '); }
    if (l2) { const s = Math.min(fitText(g, l1, CW - 18, 36), fitText(g, l2, CW - 18, 36)); g.font = `800 ${s}px "Segoe UI", Verdana, sans-serif`; g.fillText(l1, x + CW / 2, y + 62); g.fillText(l2, x + CW / 2, y + 100); }
    else { fitText(g, l1, CW - 18, 44); g.fillText(l1, x + CW / 2, y + 82); }
    g.restore();
  });
  atlasTex.needsUpdate = true;
}
// a plane w x h showing cell i, facing +z
function labelPlane(i, w, h) {
  const geo = new THREE.PlaneGeometry(w, h), uv = geo.attributes.uv;
  const u0 = (i % NX) / NX, v0 = 1 - (Math.floor(i / NX) + 1) / NY, du = 1 / NX, dv = 1 / NY;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * du, v0 + uv.getY(k) * dv);
  return new THREE.Mesh(geo, LABEL_MAT);
}

// ------------------------------------------------------------------ the ships
// A ship's parts with its length 1 along z (bow +z), the waterline at y = 0; scaled to o.len by the look.
function hullGeo(b, depth, y0, pinch = 1, bowSharp = 1) {
  const pts = [[-b * 0.82, -0.5], [-b * 0.97, -0.46], [-b, -0.38], [-b, 0.18], [-b * 0.93, 0.3], [-b * 0.72 * pinch, 0.4], [-b * 0.38 * pinch, 0.47], [0, 0.5 + 0.004 * bowSharp]];
  const all = [...pts, ...pts.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
  const sh = new THREE.Shape(); all.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 });
  g.rotateX(-HALF); g.translate(0, y0, 0);
  return g;
}
const SHIP = {
  cruise: { b: 0.062, fb: 0.035 }, liner: { b: 0.054, fb: 0.04 }, container: { b: 0.075, fb: 0.04 }, tanker: { b: 0.085, fb: 0.03 },
  carrier: { b: 0.06, fb: 0.045 }, battleship: { b: 0.055, fb: 0.03 }, tug: { b: 0.17, fb: 0.09 }, ferry: { b: 0.13, fb: 0.06 }, cutter: { b: 0.07, fb: 0.045 },
};
function shipParts(o, c, a) {
  const kind = o.kind || 'cruise', S = SHIP[kind], b = S.b, fb = S.fb, P = [];
  const add = (geo, color, x = 0, y = 0, z = 0, extra = {}) => P.push({ geo, color, x, y, z, ...extra });
  const box = (w, h, d, color, x, y, z, extra) => add(B(w, h, d), color, x, y + h / 2, z, extra);
  add(hullGeo(b * 0.94, 0.03, -0.03, 0.9), o.bottom ?? 0x9e2a22);                         // below the waterline (a full-hull model)
  add(hullGeo(b, fb, 0), c);                                                                // the hull
  add(hullGeo(b * 1.004, 0.004, fb * 0.25, 1), o.band ?? (lum(c) > 0.5 ? 0x1c3d82 : WHT));      // a band along the hull
  add(hullGeo(b * 0.98, 0.002, fb), o.deck ?? 0xb58a5a);                                    // the deck
  const rng = mulberry32((o.seed ?? 7) * 997);
  const lifeboats = (y, z0, z1, n) => { for (let i = 0; i < n; i++) for (const sd of [-1, 1]) box(0.008, 0.006, 0.022, 0xf28c28, sd * b * 0.96, y, z0 + (z1 - z0) * (i + 0.5) / n); };
  const funnel = (x, z, w, h, col, top = BLK) => { add(CY(w * 0.45, w * 0.5, h, 14), col, x, fb + h / 2 + (o.funnelY ?? 0), z, { sz: 1.6 }); add(CY(w * 0.46, w * 0.46, h * 0.15, 14), top, x, fb + h * 0.93 + (o.funnelY ?? 0), z, { sz: 1.6 }); };
  switch (kind) {
    case 'cruise': {                                                                        // decks stepped back toward the bow, balconies, lifeboats, a funnel
      const n = o.decks ?? 8, dh = 0.011;
      for (let k = 0; k < n; k++) {
        const z0 = -0.47 + k * 0.004, z1 = 0.28 - k * 0.012, w = b * 1.9 - k * 0.002;
        box(w, dh, z1 - z0, k % 2 ? (o.upper ?? WHT) : (o.upper ?? WHT), 0, fb + k * dh, (z0 + z1) / 2);
        if (k < n - 1) for (const sd of [-1, 1]) box(0.0012, dh * 0.45, z1 - z0 - 0.02, 0x2a3644, sd * (w / 2 + 0.0004), fb + k * dh + dh * 0.3, (z0 + z1) / 2);   // the balcony windows
      }
      box(b * 1.5, dh * 1.1, 0.06, 0x2a3644, 0, fb + n * dh - dh * 0.8, 0.22 - n * 0.012);   // the bridge windows across the front
      lifeboats(fb + 2.2 * dh, -0.3, 0.15, 7);
      if (o.funnel === 'whale') {                                                          // Carnival's winged funnel
        add(B(0.012, 0.05, 0.06), a, 0, fb + n * dh + 0.025, -0.3, { rx: -0.25 });
        for (const sd of [-1, 1]) add(B(0.03, 0.004, 0.04), a, sd * 0.016, fb + n * dh + 0.047, -0.31, { rz: sd * 0.25 });
        add(B(0.0122, 0.012, 0.05), o.funnelTop ?? 0x1c3d82, 0, fb + n * dh + 0.035, -0.31, { rx: -0.25 });
      } else if (o.funnel === 'twin') { funnel(0, -0.28, 0.03, 0.04, a, o.funnelTop ?? BLK); funnel(0, -0.18, 0.03, 0.04, a, o.funnelTop ?? BLK); }
      else funnel(0, -0.3, 0.035, 0.04, a, o.funnelTop ?? BLK);
      if (o.slides) for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.012 + i * 0.003, 0.0016, 6, 16, 4.5), [0xf2c12e, 0x1f78d1, 0xe6002b, 0x2e9e4f][i], -0.02 + i * 0.012, fb + n * dh + 0.012, -0.4 + i * 0.012, { rx: HALF });
      for (let i = 0; i < 5; i++) add(CY(0.008, 0.008, 0.002, 12), 0x36b3e8, -0.02 + i * 0.01, fb + n * dh + 0.001, -0.05 - i * 0.03);   // pools on the top deck
      break;
    }
    case 'liner': {                                                                        // a long low superstructure, tall raked funnels, masts fore and aft
      for (let k = 0; k < (o.decks ?? 3); k++) { const z0 = -0.33 + k * 0.03, z1 = 0.22 - k * 0.03; box(b * 1.75 - k * 0.006, 0.012, z1 - z0, o.upper ?? WHT, 0, fb + k * 0.012, (z0 + z1) / 2); for (const sd of [-1, 1]) box(0.001, 0.003, z1 - z0 - 0.02, 0x2a3644, sd * (b * 0.875 - k * 0.003 + 0.0005), fb + k * 0.012 + 0.005, (z0 + z1) / 2); }
      const nf = o.funnels ?? 4, fh = o.funnelH ?? 0.07;
      for (let i = 0; i < nf; i++) { const z = 0.13 - i * (0.36 / Math.max(1, nf - 0.4)); add(CY(0.011, 0.013, fh, 14), a, 0, fb + 0.03 + fh / 2, z, { sz: 1.5, rx: -0.12 }); add(CY(0.0115, 0.0115, fh * 0.2, 14), o.funnelTop ?? BLK, 0, fb + 0.03 + fh * 0.92, z - fh * 0.05, { sz: 1.5, rx: -0.12 }); }
      for (const z of [0.34, -0.42]) add(CY(0.0015, 0.0018, 0.13, 6), 0xb58a5a, 0, fb + 0.065, z, { rx: -0.08 });
      lifeboats(fb + 0.036, -0.22, 0.15, 8);
      break;
    }
    case 'container': {                                                                    // stacks of boxes in bays, the bridge aft
      box(b * 1.9, 0.07, 0.04, WHT, 0, fb, -0.4); box(b * 1.92, 0.012, 0.03, 0x2a3644, 0, fb + 0.06, -0.39); box(0.006, 0.03, 0.006, WHT, 0, fb + 0.07, -0.41);
      add(CY(0.008, 0.009, 0.03, 10), a, 0, fb + 0.03, -0.45, { sz: 1.5 });
      const cols = o.boxes || [0x1c6fb8, 0xc8102e, 0x2e7d46, 0xf28c28, 0x6e7177, 0xa0522d, 0x1c3d82, WHT];
      for (let z = -0.34; z < 0.36; z += 0.032) {
        const narrow = z > 0.26 ? 0.6 : 1, rows = Math.floor(7 * narrow), tiers = z > 0.26 ? 3 : 5;
        for (let r = 0; r < rows; r++) for (let t = 0; t < tiers; t++) box(b * 1.8 / 7 - 0.0008, 0.0065, 0.03, cols[Math.floor(rng() * cols.length)], (r - (rows - 1) / 2) * (b * 1.8 / 7), fb + t * 0.0066, z);
      }
      box(b * 1.9, 0.016, 0.06, c, 0, fb, 0.43);                                         // the forecastle
      break;
    }
    case 'tanker': {
      box(b * 1.9, 0.06, 0.05, WHT, 0, fb, -0.4); box(b * 1.92, 0.01, 0.04, 0x2a3644, 0, fb + 0.05, -0.39);
      add(CY(0.01, 0.011, 0.035, 10), a, 0, fb + 0.035, -0.45, { sz: 1.4 });
      add(CY(0.003, 0.003, 0.76, 8), 0x9aa1aa, 0, fb + 0.006, 0, { rx: HALF });
      for (const sd of [-1, 1]) add(CY(0.0015, 0.0015, 0.76, 6), 0x9aa1aa, sd * 0.012, fb + 0.004, 0, { rx: HALF });
      for (let z = -0.3; z < 0.38; z += 0.07) box(0.04, 0.008, 0.004, 0x9aa1aa, 0, fb, z);
      break;
    }
    case 'carrier': {                                                                      // the flight deck out over the sides, the island to starboard, little jets
      box(b * 2.6, 0.006, 0.98, 0x5b6068, -b * 0.25, fb + 0.012, 0);
      add(B(0.0015, 0.0003, 0.6), WHT, -b * 0.25, fb + 0.0185, -0.05); add(B(0.0015, 0.0003, 0.5), WHT, -b * 0.6, fb + 0.0185, 0.05, { ry: 0.16 });
      box(0.022, 0.05, 0.09, c, b * 0.95, fb + 0.018, 0.02); box(0.024, 0.008, 0.07, 0x2a3644, b * 0.95, fb + 0.055, 0.03); add(CY(0.0015, 0.0015, 0.05, 6), 0x6e7177, b * 0.95, fb + 0.093, 0.02);
      for (let i = 0; i < 10; i++) { const x = -b * 0.9 + (i % 3) * 0.02, z = -0.38 + Math.floor(i / 3) * 0.09 + (i % 2) * 0.03; box(0.014, 0.003, 0.02, 0x8a8f96, x, fb + 0.018, z); box(0.004, 0.002, 0.018, 0x8a8f96, x, fb + 0.021, z - 0.002); }
      break;
    }
    case 'battleship': {                                                                   // three big gun turrets, the tower, the funnel
      const turret = (z, aft) => { add(CY(0.016, 0.018, 0.01, 16), c, 0, fb + 0.005 + (Math.abs(z) < 0.2 ? 0.008 : 0), z); for (const x of [-0.007, 0, 0.007]) add(CY(0.0016, 0.0018, 0.06, 6), c, x, fb + 0.009 + (Math.abs(z) < 0.2 ? 0.008 : 0), z + (aft ? -0.034 : 0.034), { rx: HALF }); };
      turret(0.3, false); turret(0.2, false); turret(-0.3, true);
      box(b * 1.2, 0.02, 0.22, c, 0, fb, -0.02); box(0.03, 0.05, 0.05, c, 0, fb + 0.02, 0.06); box(0.02, 0.03, 0.03, c, 0, fb + 0.07, 0.06); box(0.032, 0.006, 0.04, 0x2a3644, 0, fb + 0.055, 0.065);
      add(CY(0.011, 0.012, 0.035, 12), c, 0, fb + 0.035, -0.04, { sz: 1.4 }); add(CY(0.0015, 0.002, 0.08, 6), c, 0, fb + 0.1, 0.06);
      for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) add(CY(0.003, 0.003, 0.004, 8), c, sd * b * 0.7, fb + 0.022, -0.1 + i * 0.03);
      break;
    }
    case 'tug': {
      box(b * 1.3, 0.06, 0.28, WHT, 0, fb, 0.05); box(b * 1.32, 0.018, 0.26, 0x2a3644, 0, fb + 0.042, 0.06); box(b * 1.4, 0.004, 0.3, a, 0, fb + 0.06, 0.05);
      add(CY(0.022, 0.026, 0.07, 12), a, 0, fb + 0.035, -0.14, { sz: 1.3 }); add(CY(0.023, 0.023, 0.012, 12), BLK, 0, fb + 0.07, -0.14, { sz: 1.3 });
      for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) add(CY(0.012, 0.012, 0.04, 10), BLK, sd * b * 1.02, fb * 0.55, -0.4 + i * 0.09, { rz: 0 });
      add(new THREE.TorusGeometry(0.07, 0.016, 8, 18, Math.PI), BLK, 0, fb * 0.6, 0.47, { rx: HALF, rz: Math.PI });
      break;
    }
    case 'ferry': {                                                                        // double-ended: a wheelhouse at each end, decks of windows
      for (let k = 0; k < 3; k++) { box(b * 1.9 - k * 0.02, 0.025, 0.8 - k * 0.12, k ? WHT : c, 0, fb + k * 0.025, 0); for (const sd of [-1, 1]) box(0.001, 0.01, 0.76 - k * 0.12, 0x2a3644, sd * (b * 0.95 - k * 0.01 + 0.0005), fb + k * 0.025 + 0.01, 0); }
      for (const z of [-0.26, 0.26]) { box(0.08, 0.03, 0.06, WHT, 0, fb + 0.075, z); box(0.082, 0.012, 0.062, 0x2a3644, 0, fb + 0.088, z); }
      add(CY(0.012, 0.014, 0.05, 12), a, 0, fb + 0.1, 0, { sz: 1.4 });
      break;
    }
    case 'cutter': {                                                                       // US Coast Guard: white with the orange and blue stripe near the bow
      add(B(0.0015, 0.03, 0.03), 0xf2672e, b * 0.82, fb * 0.55, 0.28, { ry: -0.35, rz: 0.4 }); add(B(0.0015, 0.03, 0.012), 0x1c3d82, b * 0.82, fb * 0.55, 0.25, { ry: -0.35, rz: 0.4 });
      add(B(0.0015, 0.03, 0.03), 0xf2672e, -b * 0.82, fb * 0.55, 0.28, { ry: 0.35, rz: -0.4 }); add(B(0.0015, 0.03, 0.012), 0x1c3d82, -b * 0.82, fb * 0.55, 0.25, { ry: 0.35, rz: -0.4 });
      box(b * 1.5, 0.035, 0.3, WHT, 0, fb, 0.0); box(b * 1.2, 0.025, 0.1, WHT, 0, fb + 0.035, 0.08); box(b * 1.22, 0.008, 0.09, 0x2a3644, 0, fb + 0.048, 0.09);
      add(CY(0.0015, 0.002, 0.08, 6), 0x8a8f96, 0, fb + 0.1, 0.05); add(CY(0.01, 0.012, 0.03, 12), WHT, 0, fb + 0.045, -0.08, { sz: 1.4 });
      add(CY(0.008, 0.009, 0.008, 12), 0x8a8f96, 0, fb + 0.004, 0.24); add(CY(0.0012, 0.0012, 0.03, 6), 0x8a8f96, 0, fb + 0.008, 0.26, { rx: HALF });
      box(0.06, 0.002, 0.08, 0x5b6068, 0, fb, -0.36);                                     // the helicopter deck
      break;
    }
  }
  return P;
}
// a ship model on a stand: a wooden base, two brass cradles; the keel 1.5 cm over the base
function shipModel(c, a, o) {
  const L = o.len ?? 0.3, parts = shipParts(o, c, a).map((p) => ({ ...p }));
  const S = SHIP[o.kind || 'cruise'], lift = 0.034 / L + 0.03, k = L;
  for (const p of parts) { p.geo = p.geo.clone(); }
  const m = shopMesh(parts); m.geometry.translate(0, lift, 0); m.geometry.scale(k, k, k);
  const base = shopMesh([
    { geo: B(S.b * 2 * L + 0.05, 0.018, L * 0.82), color: 0x5a3a24, y: 0.009 }, { geo: B(S.b * 2 * L + 0.052, 0.004, L * 0.822), color: 0x3a2418, y: 0.002 },
    ...[-0.22, 0.22].map((z) => ({ geo: B(0.006, 0.026, 0.01), color: 0xc9a646, y: 0.031, z: z * L })),
    { geo: B(0.05, 0.012, 0.002), color: 0xc9a646, y: 0.009, z: L * 0.411 },
  ]);
  const g = new THREE.Group(); g.add(base, m); return g;
}

// ------------------------------------------------------------------ the looks
const pipe = (ax, ay, az, bx, by, bz, r, color) => {                // a tube from a to b (frames, handlebars)
  const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz), g = CY(r, r, len, 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len)));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return { geo: g, color };
};
export const BIGBOX_LOOKS = {
  // a packet: o = { w, h, d, cell, form: 'box' | 'bag' | 'card' | 'tub' }
  pack: (c, a, o = {}) => () => {
    const w = o.w ?? 0.2, h = o.h ?? 0.26, d = o.d ?? 0.07, P = [];
    if (o.form === 'bag') { P.push({ geo: B(w, h * 0.86, d), color: c, y: h * 0.43 }, { geo: B(w * 0.98, h * 0.08, d * 0.3), color: c, y: h * 0.9 }, { geo: B(w * 0.98, h * 0.05, d * 0.25), color: a, y: h * 0.96 }); }
    else if (o.form === 'card') { P.push({ geo: B(w, h, 0.006), color: c, y: h / 2 }, { geo: B(w * 0.7, h * 0.45, d), color: 0xe8eef2, y: h * 0.33, z: d / 2 }); }
    else if (o.form === 'tub') { P.push({ geo: CY(w / 2, w / 2 * 0.92, h, 20), color: c, y: h / 2 }, { geo: CY(w / 2 + 0.003, w / 2 + 0.003, h * 0.1, 20), color: a, y: h - h * 0.05 }); }
    else P.push({ geo: B(w, h, d), color: c, y: h / 2 }, { geo: B(w + 0.001, h * 0.04, d + 0.001), color: a, y: h - h * 0.02 });
    const g = new THREE.Group(); g.add(shopMesh(P));
    if (o.cell != null) {
      const lw = o.form === 'tub' ? w * 0.7 : w * 0.96, lh = Math.min(lw * 0.5, (o.form === 'card' ? h * 0.42 : h * 0.6));
      const lab = labelPlane(o.cell, lw, lh); lab.position.set(0, o.form === 'card' ? h * 0.76 : h * 0.6, (o.form === 'tub' ? w / 2 : o.form === 'card' ? 0.003 : d / 2) + 0.0015); g.add(lab);
    }
    return g;
  },
  ship: (c, a, o = {}) => () => shipModel(c, a, o),
  // a monster truck die-cast: the arena's own truck (gfx/funcars.js) at scale o.k on a dirt-brown base
  monster: (c, a, o = {}) => () => {
    const t = buildMonsterTruck({ body: c, accent: a, emblem: o.emblem ?? a }), k = o.k ?? 1 / 24, g = new THREE.Group();
    t.group.scale.setScalar(k); t.group.position.y = 0.012; g.add(t.group);
    g.add(shopMesh([{ geo: B(4.6 * k + 0.03, 0.012, 6.6 * k + 0.03), color: 0x6f4724, y: 0.006 }]));
    return g;
  },
  // a GT3 car: the road car die-cast with a rear wing on two posts, a front splitter and the number on the doors
  gt3: (c, a, o = {}) => () => {
    const g = makeOf({ look: 'roadmodel', c, a, o: { type: o.type || 'super', k: o.k, stripe: o.stripe, number: o.number } })();
    const k = o.k ?? 1 / 18, L = o.type === 'coupe' ? 4.78 : 4.61, top = o.type === 'coupe' ? 1.1 : 1.0;
    g.add(shopMesh([
      { geo: B(1.85 * k, 0.03 * k, 0.36 * k), color: o.wing ?? BLK, y: 0.014 + (top + 0.28) * k, z: -(L / 2 - 0.25) * k, rx: -0.12 },
      ...[-0.45, 0.45].map((x) => ({ geo: B(0.04 * k, 0.32 * k, 0.16 * k), color: BLK, x: x * k, y: 0.014 + (top + 0.12) * k, z: -(L / 2 - 0.3) * k })),
      ...[-1, 1].map((s) => ({ geo: B(0.02 * k, 0.24 * k, 0.4 * k), color: o.wing ?? BLK, x: s * 0.93 * k, y: 0.014 + (top + 0.28) * k, z: -(L / 2 - 0.25) * k })),
      { geo: B(1.9 * k, 0.03 * k, 0.2 * k), color: BLK, y: 0.014 + 0.08 * k, z: (L / 2 + 0.02) * k },
      ...(o.number != null ? [-1, 1].map((s) => ({ geo: B(0.006 * k, 0.42 * k, 0.5 * k), color: WHT, x: s * 0.985 * k, y: 0.014 + 0.62 * k, z: 0.1 * k })) : []),
    ]));
    return g;
  },
  ball: (c, a = BLK, o = {}) => () => {
    const r = o.r ?? 0.12, P = [{ geo: lowBall(r, 18), color: c, y: r }];
    if (o.kind === 'football') { P[0].sz = 1.6; P[0].sx = P[0].sy = 0.85; P.push({ geo: B(0.012, 0.004, r * 0.8), color: WHT, y: r * 1.85 }); }
    else for (let i = 0; i < 3; i++) P.push({ geo: new THREE.TorusGeometry(r * 1.003, r * 0.025, 4, 28), color: a, y: r, rx: i === 0 ? HALF : 0, ry: i * 1.1 });
    P.push({ geo: CY(r * 0.5, r * 0.6, 0.02, 16), color: 0x2b2f36, y: 0.01 });
    return shopMesh(P);
  },
  tumbler: (c, a = 0xdfe2e6) => () => shopMesh([
    { geo: CY(0.05, 0.036, 0.25, 20), color: c, y: 0.125 }, { geo: CY(0.052, 0.052, 0.025, 20), color: a, y: 0.262 }, { geo: CY(0.008, 0.008, 0.1, 8), color: a, y: 0.33, rz: 0.12, x: 0.01 },
    { geo: new THREE.TorusGeometry(0.045, 0.01, 8, 14, Math.PI), color: c, x: 0.05, y: 0.17, rz: -HALF },
  ]),
  jug: (c, a = WHT) => () => shopMesh([
    { geo: B(0.15, 0.2, 0.15), color: WHT, y: 0.1 }, { geo: CY(0.025, 0.07, 0.06, 4), color: WHT, y: 0.23, ry: Math.PI / 4 }, { geo: CY(0.022, 0.022, 0.02, 12), color: c, y: 0.27 },
    { geo: B(0.152, 0.09, 0.152), color: c, y: 0.11 }, { geo: B(0.02, 0.1, 0.05), color: WHT, x: 0.07, y: 0.2 }, { geo: B(0.153, 0.02, 0.153), color: a, y: 0.15 },
  ]),
  // a bicycle at real size: two wheels, the frame, saddle and handlebars (o.wheel: radius)
  bike: (c, a = BLK, o = {}) => () => {
    const r = o.wheel ?? 0.25, y = r, wb = r * 3.3, P = [];
    for (const z of [-wb / 2, wb / 2]) { P.push({ geo: new THREE.TorusGeometry(r - 0.02, 0.022, 8, 28), color: 0x1d1f24, y, z, ry: HALF }); P.push({ geo: new THREE.TorusGeometry(r - 0.045, 0.006, 4, 24), color: 0xc8ccd0, y, z, ry: HALF }); P.push({ geo: CY(0.025, 0.025, 0.06, 10), color: 0x8a8f96, y, z, rz: HALF }); }
    const bb = [0, r * 0.95, -wb * 0.05], st = [0, r * 2.3, -wb * 0.2], ht = [0, r * 2.4, wb * 0.33];
    P.push(pipe(...bb, ...st, 0.018, c), pipe(...bb, ...ht, 0.02, c), pipe(...st, ...ht, 0.017, c), pipe(...bb, 0, y, -wb / 2, 0.012, c), pipe(...st, 0, y, -wb / 2, 0.012, c), pipe(...ht, 0, y, wb / 2, 0.015, c));
    P.push(pipe(0, st[1], st[2], 0, st[1] + 0.12, st[2] - 0.03, 0.012, 0x8a8f96), { geo: B(0.12, 0.04, 0.24), color: a, y: st[1] + 0.14, z: st[2] - 0.04 });
    P.push(pipe(0, ht[1], ht[2], 0, ht[1] + 0.14, ht[2] + 0.02, 0.013, 0x8a8f96), pipe(-0.26, ht[1] + 0.15, ht[2] + 0.02, 0.26, ht[1] + 0.15, ht[2] + 0.02, 0.012, 0x8a8f96));
    for (const s of [-1, 1]) P.push({ geo: CY(0.016, 0.016, 0.1, 8), color: a, x: s * 0.23, y: ht[1] + 0.15, z: ht[2] + 0.02, rz: HALF });
    P.push({ geo: CY(0.05, 0.05, 0.02, 12), color: 0x8a8f96, y: bb[1], z: bb[2], rz: HALF });
    if (o.kick !== false) P.push(pipe(0.04, r * 0.95, -wb * 0.1, 0.16, 0.0, -wb * 0.22, 0.008, 0x8a8f96));
    return shopMesh(P);
  },
  scooter: (c, a = BLK) => () => {
    const P = [{ geo: B(0.12, 0.03, 0.5), color: a, y: 0.08 }, { geo: B(0.122, 0.006, 0.4), color: c, y: 0.098 }];
    for (const z of [-0.27, 0.28]) P.push({ geo: CY(0.05, 0.05, 0.03, 16), color: 0xdfe2e6, y: 0.05, z, rz: HALF });
    P.push(pipe(0, 0.06, 0.28, 0, 0.82, 0.24, 0.016, c), pipe(-0.22, 0.82, 0.24, 0.22, 0.82, 0.24, 0.013, 0x8a8f96));
    for (const s of [-1, 1]) P.push({ geo: CY(0.018, 0.018, 0.08, 8), color: a, x: s * 0.2, y: 0.82, z: 0.24, rz: HALF });
    return shopMesh(P);
  },
  // a Squishmallow: a soft round body, ears or horns, a face and a tummy patch
  squish: (c, a = WHT, o = {}) => () => {
    const r = o.r ?? 0.13, P = [{ geo: lowBall(r, 16), color: c, y: r * 0.85, sy: 0.85, sx: 1.05 }, { geo: lowBall(r * 0.55, 12), color: a, y: r * 0.65, z: r * 0.62, sz: 0.4 }];
    for (const s of [-1, 1]) { P.push({ geo: lowBall(r * 0.07, 8), color: BLK, x: s * r * 0.32, y: r * 1.0, z: r * 0.86 }); P.push({ geo: lowBall(r * 0.07, 8), color: 0xff9ab8, x: s * r * 0.5, y: r * 0.85, z: r * 0.8, sz: 0.4 }); P.push({ geo: lowBall(r * 0.25, 10), color: o.ears ?? c, x: s * r * 0.55, y: r * 1.55, sy: 1.2 }); }
    return shopMesh(P);
  },
  // a flat TV on its stand, the screen lit with a picture of a lake at sunset (o.inch: the diagonal)
  tv: (c = BLK, a = 0x2b2f36, o = {}) => () => {
    const d = (o.inch ?? 50) * 0.0254, w = d * 0.872, h = d * 0.49;
    return shopMesh([{ geo: B(w + 0.02, h + 0.02, 0.04), color: c, y: 0.1 + h / 2 }, { geo: B(w, h * 0.5, 0.002), color: 0xf2994a, y: 0.1 + h * 0.75, z: 0.021 }, { geo: B(w, h * 0.5, 0.002), color: 0x1f4d7a, y: 0.1 + h * 0.25, z: 0.021 },
      { geo: B(w * 0.3, 0.012, 0.22), color: a, y: 0.006 }, { geo: B(0.06, 0.1, 0.03), color: a, y: 0.05 }]);
  },
};

// ------------------------------------------------------------------ the things
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const it = (name, emoji, price, look, c, a, extra) => ({ name, emoji, price, look, c, a, ...extra });
// a packet: brand, name, colours, size [w, h, d] and form; the price tag and the label say the brand and name
const pk = (brand, label, emoji, price, c, a, size = [0.2, 0.26, 0.07], form = 'box', extra = {}) =>
  it(`${brand} ${label}`, emoji, price, 'pack', c, a, { o: { w: size[0], h: size[1], d: size[2], form, brand, label }, sub: brand, ...extra });
const SZ = { cereal: [0.19, 0.29, 0.07], snack: [0.17, 0.24, 0.07], lego: [0.38, 0.26, 0.07], legoS: [0.19, 0.14, 0.06], legoL: [0.48, 0.38, 0.1], game: [0.105, 0.17, 0.012], console: [0.34, 0.2, 0.1],
  toy: [0.3, 0.3, 0.12], card: [0.11, 0.18, 0.035], hw5: [0.24, 0.16, 0.04], tablet: [0.2, 0.27, 0.05], buds: [0.12, 0.12, 0.05], board: [0.4, 0.27, 0.07], case12: [0.4, 0.12, 0.27], small: [0.1, 0.14, 0.04], book: [0.15, 0.22, 0.02] };

// GT3 die-casts: [car, team or livery, number, type, paint, stripe, accent, wing colour]
const GT3 = [
  ['Porsche 911 GT3 R', 'Manthey "Grello"', 911, 'super', 0x2e9e4f, 0xf2d000, BLK, BLK],
  ['Rosso Racing 296 GT3', 'AF Corse', 71, 'super', 0xd40000, 0xf2d000, BLK, BLK],
  ['Silver Arrow-AMG GT3 Evo', 'Silver Arrow-AMG Team', 48, 'coupe', 0xc8ccd0, 0x00a19b, BLK, BLK],
  ['BMW M4 GT3 Evo', 'BMW M Motorsport', 1, 'coupe', WHT, 0x1c69d4, 0xe6002b, BLK],
  ['Lamborghini Huracán GT3 EVO2', 'Squadra Corse', 63, 'super', 0x7ac143, 0xf28c28, BLK, BLK],
  ['Corvette Z06 GT3.R', 'Corvette Racing', 3, 'coupe', 0xf2c400, BLK, BLK, BLK],
  ['British Green Vantage AMR GT3', 'Heart of Racing', 27, 'coupe', 0x00594f, 0xcfe600, BLK, BLK],
  ['Papaya Racing 720S GT3 EVO', 'Papaya', 59, 'super', 0xff8000, 0x1f78d1, BLK, BLK],
  ['German Luxury R8 LMS GT3 evo II', 'German Luxury Sport', 25, 'super', WHT, 0xe6002b, BLK, BLK],
  ['Ford Mustang GT3', 'Ford Performance', 64, 'coupe', 0x1c3d82, WHT, 0xe6002b, BLK],
  ['Lexus RC F GT3', 'Vasser Sullivan', 14, 'coupe', 0x1c3d82, 0xf28c28, BLK, BLK],
  ['Acura NSX GT3 EVO22', 'Gradient Racing', 66, 'super', 0xff6fb5, 0x7a3fb0, BLK, BLK],
  ['Nissan GT-R NISMO GT3', 'NISMO', 23, 'coupe', WHT, 0xe6002b, BLK, BLK],
  ['Bentley Continental GT3', 'Bentley Team M-Sport', 7, 'coupe', 0x0f4d32, WHT, BLK, BLK],
];
const gt3 = (row, k, price, sub) => { const [car, team, num, type, c, stripe, a, wing] = row; return it(`${car} #${num} ${k === 1 / 18 ? '1:18' : k === 1 / 43 ? '1:43' : '1:64'}`, '🏎️', price, 'gt3', c, a, { o: { type, k, stripe, number: num, wing }, sub: sub || `GT3 · ${team}`, stockLook: 'pack', diecast: 'gt3' }); };
// ship die-casts: [name, kind, length of the model (m), scale, hull, accent, extra, price, sub]
const SHIPS = [
  ['Carnival Jubilee', 'cruise', 0.28, '1:1250', WHT, 0xe6002b, { funnel: 'whale', funnelTop: 0x1c3d82, band: 0x1c3d82, slides: true, decks: 9 }, 40, 'Carnival Cruise Line · sails from Galveston'],
  ['Icon of the Seas', 'cruise', 0.293, '1:1250', WHT, 0x1f78d1, { band: 0x1f78d1, slides: true, decks: 10 }, 45, 'Royal Caribbean · the biggest cruise ship'],
  ['Magic Park Wish', 'cruise', 0.274, '1:1250', 0x1c2440, 0xe6002b, { funnel: 'twin', funnelTop: BLK, band: 0xd9b13b, upper: WHT, decks: 8 }, 45, 'Magic Park Cruise Line'],
  ['MSC World America', 'cruise', 0.27, '1:1250', WHT, 0x1c2440, { band: 0x1c2440, decks: 9 }, 40, 'MSC Cruises · sails from Miami'],
  ['RMS Titanic', 'liner', 0.385, '1:700', BLK, 0xe0a030, { funnels: 4, funnelTop: BLK, band: WHT, bottom: 0x9e2a22 }, 60, 'White Star Line · 1912'],
  ['RMS Queen Mary', 'liner', 0.249, '1:1250', BLK, 0xd9531e, { funnels: 3, funnelTop: BLK, band: WHT }, 40, 'Cunard · 1936 · now in Long Beach'],
  ['Queen Mary 2', 'liner', 0.276, '1:1250', BLK, 0xd9531e, { funnels: 1, funnelH: 0.06, funnelTop: BLK, band: WHT, decks: 5 }, 45, 'Cunard · the ocean liner of today'],
  ['SS United States', 'liner', 0.241, '1:1250', BLK, 0xe6002b, { funnels: 2, funnelH: 0.08, funnelTop: 0x1c3d82, band: WHT }, 40, 'United States Lines · fastest liner ever'],
  ['Ever Given', 'container', 0.32, '1:1250', 0x2e7d46, 0x2e7d46, { band: WHT }, 40, 'Green Line · 400 m long'],
  ['Blue Star Line Triple-E', 'container', 0.32, '1:1250', 0x1c6fb8, 0x1c6fb8, { boxes: [0x1c6fb8, 0x1c6fb8, 0x6e7177, 0xc8102e, 0x2e7d46, WHT], band: WHT }, 40, 'Blue Star Line Line'],
  ['Texas Star Tanker', 'tanker', 0.2, '1:1250', BLK, 0xe6002b, { deck: 0x9e2a22 }, 30, 'Port of Houston oil tanker'],
  ['USS Nimitz (CVN-68)', 'carrier', 0.266, '1:1250', 0x6e7177, 0x6e7177, { band: 0x6e7177, deck: 0x5b6068 }, 45, 'US Navy aircraft carrier'],
  ['USS Texas (BB-35)', 'battleship', 0.24, '1:700', 0x7d8a96, 0x7d8a96, { band: 0x7d8a96, deck: 0xb58a5a }, 40, 'Battleship Texas · San Jacinto, Houston'],
  ['USS Missouri (BB-63)', 'battleship', 0.258, '1:1050', 0x6e7177, 0x6e7177, { band: 0x6e7177, deck: 0xb58a5a }, 40, 'The "Mighty Mo" · Pearl Harbor'],
  ['Houston Harbor Tug', 'tug', 0.3, '1:100', 0x9e2a22, 0xf2c12e, { band: WHT, deck: 0x5b6068 }, 30, 'Ship Channel tugboat'],
  ['Galveston Island Ferry', 'ferry', 0.2, '1:400', WHT, 0xf2c12e, { band: 0x1c3d82, deck: 0x8a8f96 }, 25, 'Bolivar Ferry · free ride across'],
  ['Staten Island Ferry', 'ferry', 0.25, '1:400', 0xf28c28, 0xf28c28, { band: BLK, deck: 0x8a8f96 }, 25, 'New York City'],
  ['USCGC Bertholf', 'cutter', 0.29, '1:400', WHT, WHT, { band: WHT, deck: 0x8a8f96 }, 35, 'US Coast Guard cutter'],
];
// monster truck die-casts: the Houston Monster Arena's own five trucks and the Monster Jam trucks. [name, body, accent, emblem, sub]
export const MONSTER_TRUCKS = [
  ['Lone Star Crusher', 0x1b3a6b, 0xd23b2a, 0xf2c12e, 'Houston Monster Arena'], ['Gulf Monster', 0x12a39a, 0xff7a1a, 0xffe08a, 'Houston Monster Arena'],
  ['Bone Crusher', 0x26262a, 0xe6e8ec, 0xf2f3f5, 'Houston Monster Arena'], ['Inferno', 0xd23b2a, 0xf2a01a, 0xffcf3a, 'Houston Monster Arena'],
  ['Maximum Overkill', 0x5b2a86, 0x9be23b, 0x9be23b, 'Houston Monster Arena'],
  ['Grave Digger', 0x17181b, 0x7ac143, 0x7ac143, 'Monster Jam'], ['El Toro Loco', 0xf28c28, 0x6e2a1a, 0xf2c400, 'Monster Jam'], ['Megalodon', 0x1f78d1, 0x9fd8f0, WHT, 'Monster Jam'],
  ['Monster Mutt Dalmatian', WHT, BLK, BLK, 'Monster Jam'], ['Max-D', 0x8a8f96, 0x17181b, 0xf2c400, 'Monster Jam'], ['Zombie', 0x6e8a3a, 0x7a3fb0, 0xc8102e, 'Monster Jam'],
];
export const monsterItem = ([name, c, a, emblem, sub], k = 1 / 24, price = 20) => it(`${name} Monster Truck ${k === 1 / 24 ? '1:24' : '1:64'}`, '🛻', price, 'monster', c, a, { o: { emblem, k }, sub: `${sub} · die-cast`, diecast: 'monster', stockLook: 'pack' });
const ship = ([name, kind, len, scale, c, a, extra, price, sub]) => it(`${name} ${scale}`, kind === 'carrier' || kind === 'battleship' || kind === 'cutter' ? '⚓' : '🚢', price, 'ship', c, a, { o: { kind, len, seed: name.length, ...extra }, sub, stockLook: 'pack', diecast: 'ship' });

// ---------------- WALMART: departments (the name over the aisle, its colour, the things). Great Value, Mainstays, Ozark
// Trail, Equate, onn. and George are Big Mart's own brands.
const WM = 0x0071ce, WMY = 0xffc220;
export const WALMART_DEPTS = [
  { name: 'Produce', col: 0x2e9e4f, kind: 'produce', items: [
    it('Bananas', '🍌', 2, 'produce', 0xf2d23a, 0x6e5a2a, { o: { kind: 'bananas' } }), it('Red Apples', '🍎', 3, 'produce', 0xc8102e, 0x2e7d46, { o: { kind: 'fruit' } }),
    it('Oranges', '🍊', 3, 'produce', 0xf28c28, 0x2e7d46, { o: { kind: 'fruit', r: 0.038 } }), it('Strawberries', '🍓', 4, 'produce', 0xd0202e, 0x2e7d46, { o: { kind: 'berries' } }),
    it('Green Grapes', '🍇', 4, 'produce', 0x9fd05a, 0x2e7d46, { o: { kind: 'grapes' } }), it('Watermelon', '🍉', 5, 'produce', 0x2e7d46, 0x1b4d2a, { o: { kind: 'melon' } }),
    it('Carrots', '🥕', 2, 'produce', 0xf28c28, 0x2e9e4f, { o: { kind: 'carrots' } }), it('Broccoli', '🥦', 2, 'produce', 0x2e7d46, 0x2e7d46, { o: { kind: 'broccoli' } }),
  ] },
  { name: 'Grocery', col: 0x2e9e4f, items: [
    it('Great Value Whole Milk 1 gal', '🥛', 4, 'jug', 0xe6002b, WM), it('Great Value Chocolate Milk', '🥛', 4, 'jug', 0x6e4a2f, WM),
    pk('Great Value', 'Large Eggs 12', '🥚', 3, 0xf4efe4, WM, [0.3, 0.07, 0.11]), pk('Great Value', 'White Bread', '🍞', 2, 0xf4efe4, WM, [0.12, 0.13, 0.3], 'bag'),
    pk('Cheerios', 'Honey Nut', '🥣', 4, 0xf2c12e, 0x8a4b1c, SZ.cereal), pk("Kellogg's", 'Frosted Flakes', '🥣', 4, 0x1f78d1, 0xf28c28, SZ.cereal), pk('Lucky Charms', 'Cereal', '🥣', 4, 0xc8102e, 0x2e9e4f, SZ.cereal),
    pk('Pop-Tarts', 'Frosted Strawberry', '🍓', 3, 0x1f78d1, WHT, [0.2, 0.06, 0.17]), pk('Kraft', 'Mac & Cheese', '🧀', 2, 0x1f4fa8, 0xf2c12e, [0.17, 0.11, 0.04]),
    pk('Jif', 'Creamy Peanut Butter', '🥜', 3, 0xc8102e, 0x1f4fa8, [0.1, 0.14, 0.1], 'tub'), pk('Great Value', 'Strawberry Jam', '🍓', 2, 0x9e1f3a, WM, [0.08, 0.12, 0.08], 'tub'),
    pk('Oreo', 'Cookies', '🍪', 4, 0x1c3d82, WHT, [0.2, 0.07, 0.14]), pk('Goldfish', 'Crackers', '🐟', 3, 0xf28c28, 0x1f78d1, SZ.snack, 'bag'), pk('Cheez-It', 'Original', '🧀', 4, 0xd40000, 0xf2c12e, SZ.snack),
    pk('Doritos', 'Nacho Cheese', '🌮', 4, 0xd40000, BLK, [0.24, 0.32, 0.08], 'bag'), pk("Lay's", 'Classic', '🥔', 4, 0xf2c400, 0xd40000, [0.24, 0.32, 0.08], 'bag'),
    pk('Ritz', 'Crackers', '🍘', 3, 0xd40000, 0xd9b13b, [0.21, 0.13, 0.08]), pk('Great Value', 'Animal Crackers', '🦁', 2, 0xf2c12e, WM, SZ.snack),
    pk('Blue Bell', 'Homemade Vanilla', '🍦', 6, 0xf4efe4, 0x1c3d82, [0.15, 0.13, 0.15], 'tub'), pk('Great Value', 'Pepperoni Pizza', '🍕', 4, 0xd40000, WM, [0.3, 0.05, 0.3]),
  ] },
  { name: 'Drinks', col: 0x2e9e4f, items: [
    pk('Cola Drink', '12 Pack Cans', '🥤', 7, 0xd40000, WHT, SZ.case12), pk('Sprite', '12 Pack Cans', '🥤', 7, 0x2e9e4f, 0xf2c400, SZ.case12), pk('Dr Pepper', '12 Pack Cans', '🥤', 7, 0x7a1f2e, WHT, SZ.case12),
    it('Gatorade Cool Blue', '🧃', 2, 'bottle', 0x1f78d1, 0xf28c28), it('Gatorade Fruit Punch', '🧃', 2, 'bottle', 0xd40000, 0xf28c28),
    pk('Capri Sun', 'Pacific Cooler 10', '🧃', 4, 0xc8102e, 0x2e9e4f, [0.25, 0.16, 0.1]), pk('Great Value', 'Purified Water 24', '💧', 4, 0x9fd8f0, WM, [0.4, 0.22, 0.27]),
    it('Simply Orange Juice', '🍊', 4, 'jug', 0xf28c28, 0x2e9e4f), pk('Kool-Aid', 'Jammers', '🧃', 3, 0x7a3fb0, 0xd40000, [0.2, 0.12, 0.08]),
  ] },
  { name: 'Toys', col: 0xe6002b, items: [
    pk('Brick Blocks City', 'Fire Station', '🚒', 60, 0xd40000, 0xf2c400, SZ.legoL), pk('Brick Blocks City', 'Police Station', '🚓', 60, 0x1f4fa8, 0xf2c400, SZ.legoL), pk('Brick Blocks City', 'Passenger Train', '🚂', 90, 0x1f78d1, 0xf2c400, SZ.legoL),
    pk('Brick Blocks Technic', 'Bugatti Bolide', '🏎️', 50, BLK, 0x1f78d1, SZ.lego), pk('Brick Blocks Block World', 'The Bee Farm', '🐝', 20, 0x2e7d46, 0x6e4a2f, SZ.legoS), pk('Brick Blocks Friends', 'Heartlake City School', '🏫', 50, 0xff6fb5, 0x7a3fb0, SZ.lego),
    pk('Brick Blocks Space Saga', 'X-wing Starfighter', '🚀', 50, 0x1c2440, 0xf2c400, SZ.lego), pk('Brick Blocks Speed Champions', 'Rosso Racing 812', '🏎️', 25, 0xd40000, BLK, SZ.legoS),
    pk('Hot Wheels', '5-Car Pack', '🚗', 6, 0xf28c28, 0x1f4fa8, SZ.hw5, 'card'), pk('Hot Wheels', 'Track Builder Loop', '🌀', 25, 0xf28c28, 0x1f4fa8, SZ.toy), pk('Hot Wheels', 'Monster Trucks', '🛻', 8, 0xf28c28, BLK, SZ.hw5, 'card'),
    pk('Matchbox', 'City Fire Truck', '🚒', 3, 0x1f4fa8, 0xf2c400, SZ.card, 'card'), pk('Barbie', 'Dreamhouse Doll', '👩', 15, 0xff6fb5, WHT, [0.12, 0.33, 0.06]),
    pk('Nerf', 'Elite 2.0 Blaster', '🎯', 20, 0xf28c28, 0x1f78d1, [0.45, 0.25, 0.08]), pk('PAW Patrol', 'Lookout Tower', '🐶', 45, 0x1f4fa8, 0xd40000, SZ.toy), pk('Bluey', 'Family Home', '🏡', 40, 0x6cb4e4, 0xf2c400, SZ.toy),
    pk('Play-Doh', 'Kitchen Creations', '🍪', 12, 0xf2c400, 0xd40000, [0.3, 0.25, 0.1]), pk('Magna-Tiles', 'Clear Colors 32', '🔷', 40, 0x1f78d1, WHT, SZ.board),
    it('Squishmallows Cam the Cat', '🐱', 12, 'squish', 0xb8b0a8, WHT, { o: { ears: 0xb8b0a8 }, sub: 'Squishmallows · 12 inch' }), it('Squishmallows Wendy the Frog', '🐸', 12, 'squish', 0x7ac143, 0xf4efe4, { sub: 'Squishmallows · 12 inch' }),
    pk('Pocket Monsters TCG', 'Booster Pack', '🃏', 5, 0xf2c400, 0x1f4fa8, SZ.card, 'card'), pk('UNO', 'Card Game', '🃏', 4, 0xd40000, BLK, [0.1, 0.13, 0.03]), pk('Monopoly', 'Classic', '🎩', 15, 0xd40000, WHT, SZ.board), pk('Jenga', 'Classic', '🧱', 10, 0x6e4a2f, BLK, [0.1, 0.3, 0.1]),
    pk('Crayola', 'Inspiration Art Case', '🖍️', 20, 0x1c6b3a, 0xf2c400, [0.35, 0.28, 0.07]),
  ] },
  { name: 'Electronics', col: 0x1c3d82, items: [
    pk('Game Company', 'Switch 2', '🎮', 300, 0xe6002b, BLK, SZ.console), pk('Game Company', 'Mario Kart World', '🏁', 50, 0xe6002b, WHT, SZ.game), pk('Game Company', 'Pocket Monsters Legends Z-A', '⚡', 50, 0xe6002b, 0x1f4fa8, SZ.game),
    pk('Game Company', 'Donkey Kong Bananza', '🍌', 50, 0xe6002b, 0xf2c400, SZ.game), pk('Mojang', 'Block World', '⛏️', 20, 0x2e7d46, 0x6e4a2f, SZ.game),
    pk('PlayStation', 'PS5 Console', '🎮', 300, WHT, 0x00439c, [0.46, 0.12, 0.3]), pk('Xbox', 'Series S', '🎮', 200, WHT, 0x107c10, SZ.console), pk('PlayStation', 'DualSense Controller', '🎮', 40, WHT, 0x00439c, [0.2, 0.16, 0.08]),
    pk('Apple', 'iPad', '📱', 200, WHT, 0xdfe2e6, SZ.tablet), pk('Apple', 'AirPods 4', '🎧', 80, WHT, 0xdfe2e6, SZ.buds), pk('Beats', 'Solo 4 Headphones', '🎧', 90, 0xd40000, BLK, [0.2, 0.24, 0.08]),
    pk('JBL', 'Flip 6 Speaker', '🔊', 60, BLK, 0xf28c28, [0.1, 0.22, 0.1]), pk('onn.', 'Kids Tablet', '📱', 60, 0x1f78d1, WMY, SZ.tablet), pk('Polaroid', 'Go Camera', '📷', 60, WHT, 0xd40000, [0.14, 0.14, 0.1]),
    it('onn. 50" 4K TV', '📺', 250, 'tv', BLK, 0x2b2f36, { o: { inch: 50 }, sub: 'onn. · Roku TV' }), it('onn. 32" HD TV', '📺', 110, 'tv', BLK, 0x2b2f36, { o: { inch: 32 }, sub: 'onn. · Roku TV' }),
  ] },
  { name: 'Sports & Outdoors', col: 0x1f78d1, items: [
    it('Huffy 20" Kids Bike', '🚲', 110, 'bike', 0x1f78d1, BLK, { o: { wheel: 0.25 }, sub: 'Huffy · 20 inch wheels', wide: true }), it('Huffy 24" Mountain Bike', '🚵', 150, 'bike', 0xe6002b, BLK, { o: { wheel: 0.3 }, sub: 'Huffy · 24 inch wheels', wide: true }),
    it('Razor A Kick Scooter', '🛴', 40, 'scooter', 0xe6002b, BLK, { sub: 'Razor' }), it('Spalding Basketball', '🏀', 15, 'ball', 0xd9661e, BLK, { sub: 'Spalding · size 7' }),
    it('Wilson Football', '🏈', 15, 'ball', 0x7a3b1e, WHT, { o: { kind: 'football', r: 0.09 }, sub: 'Wilson · junior size' }), it('Franklin Soccer Ball', '⚽', 12, 'ball', WHT, BLK, { o: { r: 0.11 }, sub: 'Franklin · size 4' }),
    pk('Rawlings', 'Youth Glove & Ball', '⚾', 20, 0x6e4a2f, 0xd40000, [0.25, 0.3, 0.1]), pk('Ozark Trail', '4-Person Dome Tent', '⛺', 50, 0x2e7d46, BLK, [0.6, 0.2, 0.2], 'bag'),
    pk('Ozark Trail', '26-Qt Cooler', '🧊', 25, 0x1f78d1, WHT, [0.5, 0.35, 0.3]), it('Ozark Trail 30oz Tumbler', '🥤', 12, 'tumbler', 0x2a5bd7, 0xdfe2e6, { sub: 'Ozark Trail' }),
    pk('Zebco', 'Kids Fishing Kit', '🎣', 20, 0x1f78d1, 0xf2c400, [0.15, 0.9, 0.06]), pk('Coleman', 'LED Lantern', '🏮', 25, 0x2e7d46, BLK, [0.15, 0.25, 0.15]), pk('Franklin', 'Pickleball Set', '🏓', 25, 0x2e9e4f, WHT, [0.3, 0.4, 0.08]),
  ] },
  { name: 'Clothing', col: 0x7a3fb0, items: [
    it('Big Mart Spark Tee', '👕', 8, 'shirt', WM, WMY, { sub: 'George · cotton tee' }), it('Texas Lone Star Tee', '👕', 8, 'shirt', 0x1c3d82, 0xc8102e, { sub: 'Wonder Nation' }), it('Astros Space City Tee', '👕', 15, 'shirt', 0xeb6e1f, 0x002d62, { sub: 'Houston · team tee' }),
    it('Athletic Works Hoodie', '👕', 15, 'shirt', 0x5b6068, BLK, { sub: 'Athletic Works' }), it('Houston Navy Cap', '🧢', 10, 'cap', 0x002d62, 0xeb6e1f), it('Big Mart Blue Cap', '🧢', 8, 'cap', WM, WMY),
    it('Athletic Works Sneakers', '👟', 20, 'sneakers', 0x1d1f24, WHT), it('Wonder Nation Socks 6 Pack', '🧦', 6, 'socks', WHT, 0x1f78d1), it('George Shorts', '🩳', 10, 'shorts', 0x23324a, WHT),
  ] },
  { name: 'Home & School', col: 0xf28c28, items: [
    pk('Mainstays', 'Bed Pillow', '🛏️', 6, WHT, 0x6cb4e4, [0.5, 0.15, 0.35], 'bag'), pk('Mainstays', 'Plush Throw', '🧣', 10, 0x7a3fb0, WHT, [0.3, 0.12, 0.25], 'bag'),
    it('Mainstays Mug', '☕', 3, 'mug', 0x1f78d1, WHT), pk('JanSport', 'SuperBreak Backpack', '🎒', 30, 0xd40000, BLK, [0.33, 0.42, 0.15], 'bag'),
    pk('Five Star', 'Notebook', '📓', 4, 0x1f78d1, BLK, [0.21, 0.28, 0.02]), pk('Crayola', 'Crayons 24', '🖍️', 2, 0xf2c400, 0x2e9e4f, [0.15, 0.12, 0.02]), pk('Ticonderoga', 'Pencils 24', '✏️', 3, 0xf2c400, 0x2e9e4f, [0.2, 0.08, 0.02]),
    pk("Elmer's", 'Glue Sticks', '🧴', 3, 0xf28c28, WHT, [0.12, 0.15, 0.03], 'card'), pk('Expo', 'Dry Erase Markers', '🖊️', 5, BLK, 0x1f78d1, [0.15, 0.15, 0.03], 'card'),
    pk('Band-Aid', 'Bandages', '🩹', 4, 0xf4efe4, 0xd40000, [0.1, 0.16, 0.05]), pk('Crest', 'Kids Toothpaste', '🪥', 3, 0x6cb4e4, 0xd40000, [0.2, 0.05, 0.05]), pk('Equate', 'Kids Sunscreen SPF 50', '🧴', 6, 0xf2c400, WM, [0.07, 0.17, 0.04]),
    pk("Ol' Roy", 'Dog Food', '🐶', 15, 0xd40000, 0xf2c400, [0.4, 0.6, 0.15], 'bag'), pk('Vibrant Life', 'Squeaky Dog Toy', '🦴', 4, 0x6cb4e4, 0xf28c28, SZ.small, 'card'),
  ] },
  { name: 'Die-cast Ships & GT3', col: BLK, diecasts: true, items: [
    ...SHIPS.map(ship), ...GT3.map((r) => gt3(r, 1 / 18, 45)), ...GT3.slice(0, 8).map((r) => gt3(r, 1 / 43, 15)),
  ] },
  { name: 'Monster Trucks', col: 0xf28c28, diecasts: true, items: [...MONSTER_TRUCKS.map((r) => monsterItem(r)), ...MONSTER_TRUCKS.slice(5).map((r) => monsterItem(r, 1 / 64, 6))] },
];

// ---------------- TARGET: Good & Gather (food), up&up (everyday), Cat & Jack (kids' clothes), Threshold and Pillowfort
// (home), All in Motion (sports) and Bullseye's Playground (little things for a few dollars) are Red Store's own brands.
const TR = 0xcc0000;
export const TARGET_DEPTS = [
  { name: 'Holiday', col: 0x2e7d46, items: [
    pk('Gingerbread', 'House Kit', '🏠', 12, 0x8a4d20, 0xe6002b, [0.32, 0.26, 0.1], 'box', { sub: 'Build it at home: E for each step, then pick 1 of 6 decorations' }),
    pk('Gingerbread', 'Train Kit', '🚂', 15, 0x8a4d20, 0x2e7d46, [0.45, 0.2, 0.1], 'box', { sub: 'Build it at home: E for each step, then pick 1 of 6 decorations' }),
    pk('Wondershop', 'Advent Calendar', '📅', 10, 0xe6002b, 0x2e7d46, [0.3, 0.4, 0.04]), pk('Wondershop', 'Candy Canes 12', '🍭', 2, 0xf4f4f4, 0xe6002b, [0.18, 0.2, 0.03], 'card'),
    pk('Hershey\'s', 'Holiday Kisses', '🍫', 4, 0xc8ccd0, 0x6e3a1a, [0.14, 0.2, 0.06], 'bag'), it('Wondershop Reindeer Plush', '🦌', 10, 'plush', 0x8a5a32, BLK, { sub: 'Wondershop' }),
  ] },
  { name: "Bullseye's Playground", col: TR, items: [
    pk("Bullseye's Playground", 'Bubble Wand', '🫧', 1, 0x6cb4e4, TR, SZ.small, 'card'), pk("Bullseye's Playground", 'Sticker Book', '🌟', 3, 0xff6fb5, TR, [0.2, 0.25, 0.01]),
    pk("Bullseye's Playground", 'Mini Puzzle', '🧩', 3, 0x2e9e4f, TR, [0.15, 0.15, 0.04]), pk("Bullseye's Playground", 'Water Bottle', '🥤', 5, 0x7ac143, TR, [0.08, 0.22, 0.08], 'tub'),
    pk("Bullseye's Playground", 'Slime Kit', '🟢', 3, 0x7ac143, TR, [0.12, 0.12, 0.06]), pk("Bullseye's Playground", 'Glow Sticks', '✨', 1, 0x7a3fb0, TR, SZ.small, 'card'),
  ] },
  { name: 'Grocery', col: 0x2e9e4f, kind: 'produce', items: [
    it('Good & Gather Bananas', '🍌', 2, 'produce', 0xf2d23a, 0x6e5a2a, { o: { kind: 'bananas' } }), it('Good & Gather Strawberries', '🍓', 4, 'produce', 0xd0202e, 0x2e7d46, { o: { kind: 'berries' } }),
    it('Good & Gather Honeycrisp Apples', '🍎', 4, 'produce', 0xd9452e, 0x2e7d46, { o: { kind: 'fruit' } }), it('Good & Gather Grapes', '🍇', 4, 'produce', 0x6e2a5a, 0x2e7d46, { o: { kind: 'grapes' } }),
    it('Good & Gather Baby Carrots', '🥕', 2, 'produce', 0xf28c28, 0x2e9e4f, { o: { kind: 'carrots' } }), it('Good & Gather 2% Milk', '🥛', 4, 'jug', 0x1f78d1, 0x2e9e4f),
  ] },
  { name: 'Snacks & Drinks', col: 0x2e9e4f, items: [
    pk('Good & Gather', 'Honey Nut Os', '🥣', 3, 0xf2c12e, 0x2e9e4f, SZ.cereal), pk('Good & Gather', 'Trail Mix', '🥜', 5, 0x6e4a2f, 0x2e9e4f, [0.18, 0.24, 0.06], 'bag'),
    pk('Good & Gather', 'Mac & Cheese Bunnies', '🐰', 2, 0x7a3fb0, 0x2e9e4f, [0.17, 0.11, 0.04]), pk('Annie\'s', 'Cheddar Bunnies', '🐰', 4, 0xf28c28, 0x7a3fb0, SZ.snack),
    pk('Goldfish', 'Rainbow', '🌈', 3, 0x1f78d1, 0xf28c28, SZ.snack, 'bag'), pk('Pirate\'s Booty', 'Aged White Cheddar', '🏴‍☠️', 4, 0xf4efe4, 0x1f4fa8, SZ.snack, 'bag'),
    pk('Oreo', 'Double Stuf', '🍪', 4, 0x1c3d82, WHT, [0.2, 0.07, 0.14]), pk('Takis', 'Fuego', '🌶️', 4, 0x7a3fb0, 0xd40000, [0.24, 0.32, 0.08], 'bag'),
    pk('Good & Gather', 'Sparkling Water 8', '💧', 4, 0x6cb4e4, 0x2e9e4f, [0.25, 0.12, 0.13]), pk('Gatorade', 'Variety 12', '🧃', 9, 0xf28c28, BLK, SZ.case12),
    pk('Bai', 'Antioxidant Drink', '🧃', 2, 0xff6fb5, WHT, [0.07, 0.2, 0.07], 'tub'), pk('Blue Bell', 'Cookies n Cream', '🍦', 6, 0xf4efe4, 0x1c3d82, [0.15, 0.13, 0.15], 'tub'),
  ] },
  { name: 'Toys', col: TR, items: [
    pk('Brick Blocks', 'Red Store Exclusive Race Car', '🏎️', 30, TR, WHT, SZ.lego), pk('Brick Blocks City', 'Cargo Train', '🚂', 120, 0x1f78d1, 0xf2c400, SZ.legoL), pk('Brick Blocks Technic', 'Papaya Racing F1 Car', '🏎️', 60, 0xff8000, BLK, SZ.lego),
    pk('Brick Blocks DUPLO', 'Town Train', '🚂', 30, 0xd40000, 0xf2c400, SZ.lego), pk('Brick Blocks Icons', 'Bonsai Tree', '🌳', 50, BLK, 0x2e7d46, SZ.lego), pk('Brick Blocks Speed Champions', 'Porsche 963', '🏎️', 25, WHT, 0xd40000, SZ.legoS),
    pk('Hot Wheels', 'City Mega Garage', '🏢', 60, 0xf28c28, 0x1f4fa8, SZ.toy), pk('Hot Wheels', '20-Car Gift Pack', '🚗', 22, 0xf28c28, 0x1f4fa8, [0.4, 0.3, 0.05], 'card'),
    pk('Bluey', 'Beach Cabin Playset', '🏖️', 30, 0x6cb4e4, 0xf2c400, SZ.toy), pk('Melissa & Doug', 'Wooden Train Set', '🚂', 40, 0xd40000, 0x2e7d46, SZ.board), pk('Brio', 'World Railway Set', '🚂', 60, 0x1f78d1, 0xd40000, SZ.board),
    pk('Nerf', 'Super Soaker', '💦', 20, 0x1f78d1, 0xf28c28, [0.45, 0.25, 0.08]), pk('Pocket Monsters TCG', 'Elite Trainer Box', '🃏', 50, 0x7a3fb0, 0xf2c400, [0.24, 0.24, 0.1]),
    pk('Pocket Monsters', 'Pikachu Plush', '⚡', 15, 0xf2c400, BLK, [0.2, 0.25, 0.12]), it('Squishmallows Fifi the Fox', '🦊', 12, 'squish', 0xf28c28, WHT, { sub: 'Squishmallows · Red Store' }),
    it('Squishmallows Maui the Pineapple', '🍍', 12, 'squish', 0xf2c400, 0xf4efe4, { o: { ears: 0x2e9e4f }, sub: 'Squishmallows' }), pk('Melissa & Doug', 'Puzzle 100', '🧩', 10, 0x2e9e4f, 0xd40000, SZ.board),
    pk('Spirograph', 'Design Set', '🌀', 15, 0x1f78d1, WHT, SZ.board), pk('Kinetic Sand', 'Sandbox Set', '🏖️', 15, 0x6cb4e4, 0xff6fb5, [0.3, 0.2, 0.08]), pk('Ticket to Ride', 'First Journey', '🚂', 30, 0x1c3d82, 0xd9b13b, SZ.board),
    pk('Connect 4', 'Classic Grid', '🔴', 12, 0x1f78d1, 0xd40000, SZ.board), pk('Uno', 'Flip', '🃏', 6, BLK, 0xd40000, [0.1, 0.13, 0.03]),
  ] },
  { name: 'Electronics', col: 0x1c3d82, items: [
    pk('Game Company', 'Switch 2 Mario Kart Bundle', '🎮', 330, 0xe6002b, BLK, SZ.console), pk('Game Company', 'Super Mario Party Jamboree', '🎉', 50, 0xe6002b, 0xf2c400, SZ.game),
    pk('Game Company', 'Animal Crossing', '🏝️', 50, 0xe6002b, 0x2e9e4f, SZ.game), pk('Game Company', 'Kirby Air Riders', '⭐', 50, 0xe6002b, 0xff6fb5, SZ.game), pk('EA Sports', 'F1 25', '🏎️', 40, BLK, TR, SZ.game),
    pk('Apple', 'iPad mini', '📱', 250, WHT, 0xdfe2e6, SZ.tablet), pk('Apple', 'AirPods Pro 3', '🎧', 120, WHT, 0xdfe2e6, SZ.buds), pk('Apple', 'Watch SE', '⌚', 130, WHT, 0xdfe2e6, [0.12, 0.12, 0.1]),
    pk('Apple', 'AirTag', '📍', 15, WHT, 0xdfe2e6, SZ.small), pk('Beats', 'Pill Speaker', '🔊', 75, TR, BLK, [0.24, 0.12, 0.08]), pk('Meta Quest', '3S Headset', '🥽', 150, WHT, BLK, SZ.console),
    pk('Instax', 'Mini 12 Camera', '📷', 40, 0xff9ab8, WHT, [0.14, 0.14, 0.1]), it('TCL 55" 4K TV', '📺', 260, 'tv', BLK, 0x2b2f36, { o: { inch: 55 }, sub: 'Google TV' }),
  ] },
  { name: 'Sports', col: 0x1f78d1, items: [
    it('Schwinn 20" Kids Bike', '🚲', 120, 'bike', 0x2e9e4f, BLK, { o: { wheel: 0.25 }, sub: 'Schwinn · 20 inch wheels', wide: true }), it('Schwinn 24" Cruiser', '🚲', 160, 'bike', 0x6cb4e4, 0xf4efe4, { o: { wheel: 0.3 }, sub: 'Schwinn · 24 inch wheels', wide: true }),
    it('Razor Light-Up Scooter', '🛴', 45, 'scooter', 0x1f78d1, BLK, { sub: 'Razor' }), it('Wilson NBA Basketball', '🏀', 20, 'ball', 0xd9661e, BLK, { sub: 'Wilson · size 7' }),
    it('All in Motion Soccer Ball', '⚽', 10, 'ball', WHT, TR, { o: { r: 0.11 }, sub: 'All in Motion' }), pk('All in Motion', 'Yoga Mat', '🧘', 15, 0x7a3fb0, WHT, [0.15, 0.6, 0.15], 'tub'),
    it('Stanley Quencher 40oz', '🥤', 45, 'tumbler', 0xff9ab8, 0xdfe2e6, { sub: 'Stanley' }), it('Owala FreeSip Bottle', '🥤', 28, 'tumbler', 0x2e9e4f, 0x7a3fb0, { sub: 'Owala' }),
    pk('Embark', 'Camping Chair', '🪑', 20, 0x2e7d46, BLK, [0.2, 0.8, 0.2], 'bag'),
  ] },
  { name: 'Clothing', col: 0x7a3fb0, items: [
    it('Red Store Bullseye Tee', '👕', 10, 'shirt', TR, WHT, { sub: 'Cat & Jack' }), it('Austin Keep It Weird Tee', '👕', 12, 'shirt', 0xbf5700, WHT, { sub: 'Cat & Jack · Austin' }), it('Texas Longhorns Tee', '👕', 18, 'shirt', 0xbf5700, WHT, { sub: 'Austin · team tee' }),
    it('All in Motion Hoodie', '👕', 18, 'shirt', 0x2a5bd7, WHT, { sub: 'All in Motion' }), it('Cat & Jack Rainbow Tee', '👕', 8, 'shirt', 0xff6fb5, 0x6cb4e4, { sub: 'Cat & Jack' }),
    it('Austin Burnt Orange Cap', '🧢', 12, 'cap', 0xbf5700, WHT), it('Red Store Red Cap', '🧢', 10, 'cap', TR, WHT), it('All in Motion Runners', '👟', 25, 'sneakers', 0x6cb4e4, WHT),
    it('Cat & Jack Socks 6 Pack', '🧦', 6, 'socks', 0xff6fb5, WHT), it('Cat & Jack Beanie', '🧶', 8, 'beanie', TR, WHT),
  ] },
  { name: 'Home & Books', col: 0xf28c28, items: [
    pk('Pillowfort', 'Star Pillow', '⭐', 15, 0xf2c400, 0x1c3d82, [0.4, 0.4, 0.12], 'bag'), pk('Pillowfort', 'Kids Rug', '🌈', 25, 0x6cb4e4, 0xff6fb5, [0.15, 0.6, 0.15], 'tub'),
    pk('Threshold', 'Scented Candle', '🕯️', 10, 0xf4efe4, 0x6e4a2f, [0.1, 0.11, 0.1], 'tub'), it('Threshold Stoneware Mug', '☕', 5, 'mug', 0x1c3d82, 0xf4efe4),
    pk('Room Essentials', 'Desk Lamp', '💡', 15, BLK, WHT, [0.15, 0.4, 0.15]), pk('up&up', 'Bath Towel', '🧺', 6, 0x6cb4e4, WHT, [0.3, 0.15, 0.2], 'bag'),
    it('Diary of a Wimpy Kid', '📚', 8, 'book', 0xd40000, 0xf4efe4), it('Dog Man', '📚', 8, 'book', 0x1f78d1, 0xf2c400), it('Harry Potter Book 1', '📚', 10, 'book', 0x7a1f2e, 0xd9b13b), it('The Wild Robot', '📚', 8, 'book', 0x2e7d46, 0xf28c28),
    pk('up&up', 'Kids Toothbrush 2', '🪥', 3, 0x6cb4e4, TR, [0.06, 0.22, 0.03], 'card'), pk('up&up', 'Sunscreen SPF 50', '🧴', 6, 0xf2c400, TR, [0.07, 0.17, 0.04]),
    pk('Yellow Jacket', 'Spiral Notebook', '📓', 2, 0xf2c400, BLK, [0.21, 0.28, 0.02]), pk('Mr. Sketch', 'Scented Markers', '🖍️', 8, 0x2e9e4f, WHT, [0.15, 0.15, 0.03], 'card'),
  ] },
  { name: 'Die-cast Ships & GT3', col: BLK, diecasts: true, items: [
    ...SHIPS.map(ship), ...GT3.map((r) => gt3(r, 1 / 18, 45)), ...GT3.slice(6).map((r) => gt3(r, 1 / 43, 15)),
  ] },
];

// THE HOME DEPOT (Houston, homedepot.js): tools, paint, hardware, lumber, the garden and a drinks cooler by the tills
const HD = 0xf96302;
export const HOMEDEPOT_DEPTS = [
  { name: 'Power Tools', col: HD, items: [
    pk('DEWALT', '20V Cordless Drill', '🔩', 99, 0xfebd17, BLK, [0.32, 0.26, 0.1]), pk('DEWALT', 'Impact Driver Kit', '🔩', 129, 0xfebd17, BLK, [0.36, 0.28, 0.12]),
    pk('Milwaukee', 'M18 Drill Driver', '🔧', 119, 0xc8102e, BLK, [0.32, 0.26, 0.1]), pk('Milwaukee', 'Circular Saw', '🪚', 159, 0xc8102e, BLK, [0.4, 0.3, 0.2]),
    pk('RYOBI', 'ONE+ Drill Kit', '🔋', 69, 0xcde000, 0x2b2d31, [0.32, 0.26, 0.1]), pk('RYOBI', 'ONE+ Leaf Blower', '🍂', 99, 0xcde000, 0x2b2d31, [0.6, 0.25, 0.15]),
    pk('RIDGID', 'Shop Vac 6 gal', '🧹', 79, 0xe2231a, 0x2b2d31, [0.4, 0.5, 0.4]), pk('Makita', 'Jig Saw', '🪚', 89, 0x00909e, BLK, [0.3, 0.24, 0.1]),
  ] },
  { name: 'Hand Tools', col: HD, items: [
    pk('Husky', 'Claw Hammer', '🔨', 15, HD, BLK, [0.12, 0.34, 0.04], 'card'), pk('Husky', '20-Piece Screwdriver Set', '🪛', 20, HD, BLK, [0.25, 0.3, 0.04], 'card'),
    pk('Husky', 'Tape Measure 25 ft', '📏', 12, 0xf2c400, BLK, [0.1, 0.14, 0.05], 'card'), pk('Husky', 'Socket Set 100 pc', '🔧', 50, HD, BLK, [0.42, 0.08, 0.3]),
    pk('Empire', 'Torpedo Level', '📐', 10, 0xf2c400, BLK, [0.24, 0.06, 0.03], 'card'), pk('Husky', '26 in. Tool Box', '🧰', 40, HD, BLK, [0.66, 0.3, 0.3]),
    pk('Stanley', 'Utility Knife', '🔪', 8, 0xf2c400, BLK, [0.1, 0.2, 0.03], 'card'), pk('Klein Tools', 'Pliers Set', '🔧', 35, 0xf28c28, 0x2b2d31, [0.2, 0.3, 0.04], 'card'),
  ] },
  { name: 'Paint', col: 0x1f78d1, items: [
    pk('BEHR', 'Ultra White Paint 1 gal', '🎨', 40, 0xf4f4f0, 0x1f4fa8, [0.17, 0.19, 0.17], 'tub'), pk('BEHR', 'Sky Blue Paint 1 gal', '🎨', 40, 0x6cb4e4, 0x1f4fa8, [0.17, 0.19, 0.17], 'tub'),
    pk('BEHR', 'Barn Red Paint 1 gal', '🎨', 40, 0xa0303a, 0x1f4fa8, [0.17, 0.19, 0.17], 'tub'), pk('BEHR', 'Sage Green Paint 1 gal', '🎨', 40, 0x7d8f6a, 0x1f4fa8, [0.17, 0.19, 0.17], 'tub'),
    pk('Glidden', 'Sunny Yellow Paint 1 gal', '🎨', 35, 0xf2c12e, 0xc8102e, [0.17, 0.19, 0.17], 'tub'), pk('Rust-Oleum', 'Spray Paint Gloss Black', '🖌️', 7, BLK, HD, [0.07, 0.23, 0.07], 'tub'),
    pk('Purdy', 'Paint Brush 2 in', '🖌️', 12, 0x6e4a2f, 0xc8102e, [0.06, 0.25, 0.02], 'card'), pk('HDX', 'Paint Roller Kit', '🧽', 15, HD, WHT, [0.26, 0.36, 0.08], 'card'),
    pk('ScotchBlue', 'Painters Tape', '🟦', 8, 0x2f8fd8, WHT, [0.11, 0.05, 0.11], 'tub'),
  ] },
  { name: 'Hardware', col: 0x5b6068, items: [
    pk('Everbilt', 'Wood Screws 100 pc', '🔩', 8, 0x5b6068, HD, [0.1, 0.14, 0.05]), pk('Grip-Rite', 'Framing Nails 5 lb', '📌', 15, 0xc8102e, 0xf4f4f0, [0.14, 0.2, 0.1]),
    pk('Kwikset', 'Front Door Handle Set', '🚪', 60, 0x2b2d31, 0xd9b13b, [0.24, 0.3, 0.1]), pk('Schlage', 'Smart Door Lock', '🔐', 220, BLK, 0xc8102e, [0.2, 0.28, 0.1]),
    pk('Everbilt', 'Door Hinges 3 pk', '🚪', 9, 0x5b6068, HD, [0.12, 0.18, 0.03], 'card'), pk('Gorilla', 'Wood Glue', '🧴', 6, 0xf2c400, BLK, [0.07, 0.18, 0.05], 'tub'),
    pk('WD-40', 'Smart Straw', '🧴', 7, 0x1c3d82, 0xf2c400, [0.07, 0.22, 0.07], 'tub'), pk('Commercial Electric', 'LED Flashlight', '🔦', 12, BLK, HD, [0.1, 0.22, 0.04], 'card'),
  ] },
  { name: 'Lumber & Building', col: 0x8a5a32, items: [
    pk('Lumber', '2x4 Stud 8 ft Bundle', '🪵', 40, 0xd9b77e, 0x6e4a2f, [0.4, 0.1, 0.35]), pk('Lumber', 'Plywood Sheet 1/2 in', '🪵', 45, 0xc9a26a, 0x6e4a2f, [0.4, 0.05, 0.4]),
    pk('Quikrete', 'Concrete Mix 80 lb', '🧱', 6, 0xf2c400, 0xc8102e, [0.4, 0.14, 0.28], 'bag'), pk('Owens Corning', 'Pink Insulation Roll', '🧶', 30, 0xff9ab8, 0xc8102e, [0.38, 0.38, 0.38], 'bag'),
    pk('Bricks', 'Red Brick Pallet Sample', '🧱', 2, 0xa5543a, 0x6e4a2f, [0.2, 0.06, 0.1]), pk('GAF', 'Shingles Bundle', '🏠', 35, 0x3a3d42, 0xc8102e, [0.4, 0.08, 0.3]),
    pk('Sheetrock', 'Drywall Panel 4x8', '⬜', 15, 0xf4f4f0, 0x1f4fa8, [0.4, 0.04, 0.4]), pk('Werner', 'Step Ladder 6 ft', '🪜', 90, HD, 0x5b6068, [0.5, 0.8, 0.1]),
  ] },
  { name: 'Garden Center', col: 0x2e9e4f, items: [
    pk('Vigoro', 'Potting Soil', '🪴', 8, 0x2e7d46, 0xf2c400, [0.3, 0.42, 0.12], 'bag'), pk('Scotts', 'Turf Builder Grass Seed', '🌱', 25, 0x2e9e4f, 0xf2c400, [0.22, 0.3, 0.1], 'bag'),
    pk('Miracle-Gro', 'Plant Food', '🌻', 12, 0x2e9e4f, 0xf2c400, [0.14, 0.2, 0.08], 'tub'), pk('Vigoro', 'Red Rose Bush', '🌹', 20, 0xc8102e, 0x2e7d46, [0.25, 0.4, 0.25], 'tub'),
    pk('Vigoro', 'Sunflower Seeds', '🌻', 3, 0xf2c400, 0x2e7d46, [0.09, 0.14, 0.01], 'card'), pk('Weber', 'Spirit Gas Grill (box)', '🔥', 449, BLK, 0xc8102e, [0.7, 0.6, 0.5]),
    pk('Suncast', 'Garden Hose 50 ft', '🚿', 30, 0x2e9e4f, HD, [0.35, 0.14, 0.35], 'tub'), pk('Fiskars', 'Garden Trowel', '🪴', 10, HD, BLK, [0.08, 0.3, 0.03], 'card'),
  ] },
  { name: 'Drinks', col: 0x2e9e4f, items: [
    pk('Cola Drink', '12 Pack Cans', '🥤', 7, 0xd40000, WHT, SZ.case12), it('Gatorade Cool Blue', '🧃', 2, 'bottle', 0x1f78d1, 0xf28c28), pk('Ozarka', 'Water 24 Pack', '💧', 5, 0x9fd8f0, 0x1f4fa8, [0.4, 0.22, 0.27]),
  ] },
];
for (const D of HOMEDEPOT_DEPTS) for (const x of D.items) if (x.look === 'pack') x.o.cell = cellFor(x.o.brand, x.o.label, x.c, x.a);
// the label cells for every packet, then the atlas is drawn once
for (const D of [...WALMART_DEPTS, ...TARGET_DEPTS]) for (const x of D.items) if (x.look === 'pack') x.o.cell = cellFor(x.o.brand, x.o.label, x.c, x.a);
// the boxed models on the upper shelves (stockLook 'pack'): a window box in the store's colour with the model's name
for (const [D, brand, c, a] of [[WALMART_DEPTS, 'Big Mart Collectibles', WM, WMY], [TARGET_DEPTS, 'Red Store Collectibles', TR, WHT]]) for (const d of D) for (const x of d.items) if (x.diecast) {
  const sz = x.look === 'ship' ? [Math.min(0.42, x.o.len + 0.04), 0.12, 0.09] : x.look === 'monster' ? (x.o.k === 1 / 24 ? [0.26, 0.22, 0.2] : [0.12, 0.16, 0.05]) : x.o.k === 1 / 18 ? [0.32, 0.14, 0.16] : [0.16, 0.08, 0.08];
  x.stockO = { w: sz[0], h: sz[1], d: sz[2], cell: cellFor(brand, x.name.replace(/ 1:\d+$/, ''), c, a) };
}
drawAtlas();

export const WALMART_STORE = { id: 'walmart_houston', name: 'Big Mart Supercenter', col: WM, fg: '#ffffff', clerk: WM, blurb: 'Save money. Live better. Groceries, toys, electronics, bikes, clothes, and die-cast ships and GT3 cars. Put things in your cart and pay at any checkout lane.', items: WALMART_DEPTS.flatMap((d) => d.items) };
export const HOMEDEPOT_STORE = { id: 'homedepot_houston', name: 'The Tool and Lumber', col: HD, fg: '#ffffff', clerk: HD, blurb: 'How doers get more done. Tools, paint, hardware, lumber and the garden, and the Design Center where you pick a house and we build it for you. Pay at any checkout lane.', items: HOMEDEPOT_DEPTS.flatMap((d) => d.items) };
export const TARGET_STORE = { id: 'target_austin', name: 'Red Store', col: TR, fg: '#ffffff', clerk: TR, blurb: 'Expect more. Pay less. Toys, games, Apple, snacks, Cat & Jack, home, books, and die-cast ships and GT3 cars. Pay at any checkout lane.', items: TARGET_DEPTS.flatMap((d) => d.items) };
extendShop({ looks: BIGBOX_LOOKS, stores: [WALMART_STORE, TARGET_STORE, HOMEDEPOT_STORE] });
for (const s of [WALMART_STORE, TARGET_STORE, HOMEDEPOT_STORE]) for (const x of s.items) x.sub = x.sub ? `${x.sub} · ${s.name}${s === TARGET_STORE ? ' Austin' : ' Houston'}` : `${s.name}`;
// the upper-shelf stock of a model: its window box
export const stockOf = (x) => (x.stockO ? BIGBOX_LOOKS.pack(x.store === TARGET_STORE.id ? TR : WM, x.store === TARGET_STORE.id ? WHT : WMY, { ...x.stockO, form: 'box' }) : makeOf(x));

// the ship and GT3 die-casts on sale online too (the phone's Orders app, delivered to the Four Seasons mail room):
// one of each model, the Big Mart ones (Red Store sells the same models)
// (ships, GT3s, monster trucks: one of each model; Red Store's extra 1:43 GT3s too)
const wmCasts = WALMART_DEPTS.filter((d) => d.diecasts).flatMap((d) => d.items);
export const ONLINE_DIECASTS = wmCasts.concat(TARGET_DEPTS.filter((d) => d.diecasts).flatMap((d) => d.items).filter((x) => !wmCasts.some((w) => w.name === x.name)));
export const BIGBOX_SLUG = slug;
